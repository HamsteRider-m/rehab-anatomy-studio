"""
Export sculpted Z-Anatomy (CC BY-SA 4.0) meshes into compact GLB bundles.

Run headless with Blender 4.2:

    blender -b <Z-Anatomy Startup.blend> --python scripts/export-zanatomy-glb.py -- --out-dir public/models

Outputs (world meters: +X = left, -X = right, -Y = anterior, +Y = posterior, +Z = superior):
    anatomy.glb         - sculpted muscles / tendons / aponeuroses
    skeleton.glb        - bones + costal cartilages
    sacrum_coccyx.glb   - sacrum + coccyx only

Every exported mesh carries a per-vertex BYTE_COLOR POINT attribute named "Col" (exported as COLOR_0):
    R = tendonWeight in [0, 1]
    G = cavityAO     in [0.52, 1]
    B = 0, A = 1
"""

import json
import os
import re
import sys

import bmesh
import bpy

# --------------------------------------------------------------------------- CLI / constants

MATERIAL_NAME = "placeholder"

# BYTE_COLOR attributes are stored sRGB-encoded by Blender. Flip this flag if the
# exporter writes sRGB-encoded bytes instead of linear floats into COLOR_0.
VERTEX_COLOR_SRGB_COMPENSATE = False

SKELETAL_COLLECTION = "1: Skeletal system"
MUSCULAR_COLLECTION = "4: Muscular system"

# Only plain meshes and the left/right pairs are exported; every other Blender
# suffix (.j/.g/.t/.i/.o/.e/.ol/.or/.el/.er) is an annotation or insertion helper.
ALLOWED_SUFFIXES = ("", "l", "r")

MUSCLE_CATALOG_JSON = os.path.join("src", "data", "raw", "mesh_mapping.json")
BONE_CATALOG_JSON = os.path.join("src", "data", "raw", "bone_mapping.json")


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out_dir = None
    report_path = None
    i = 0
    while i < len(argv):
        arg = argv[i]
        if arg == "--out-dir" and i + 1 < len(argv):
            out_dir = argv[i + 1]
            i += 2
            continue
        if arg.startswith("--out-dir="):
            out_dir = arg.split("=", 1)[1]
            i += 1
            continue
        if arg == "--report" and i + 1 < len(argv):
            report_path = argv[i + 1]
            i += 2
            continue
        if arg.startswith("--report="):
            report_path = arg.split("=", 1)[1]
            i += 1
            continue
        i += 1
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    if not out_dir:
        out_dir = os.path.join(repo_root, "public", "models")
    return os.path.abspath(out_dir), (os.path.abspath(report_path) if report_path else None), repo_root


def load_catalog_names(repo_root, relative_path):
    path = os.path.join(repo_root, relative_path)
    if not os.path.exists(path):
        return set()
    with open(path, "r", encoding="utf-8") as handle:
        data = json.load(handle)
    return set(str(item.get("name", "")).strip().lower() for item in data if item.get("name"))


# --------------------------------------------------------------------------- naming

ORDINALS = [
    "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth",
    "ninth", "tenth", "eleventh", "twelfth",
]

FINGER_NAMES = {
    "hand": {
        "first": "thumb", "second": "index finger", "third": "middle finger",
        "fourth": "ring finger", "fifth": "little finger",
    },
    "foot": {
        "first": "big toe", "second": "second toe", "third": "third toe",
        "fourth": "fourth toe", "fifth": "little toe",
    },
}

VERTEBRA_MAP = {}
for _i, _o in enumerate(ORDINALS[:7], start=1):
    VERTEBRA_MAP["vertebra c%d" % _i] = "%s cervical vertebra" % _o
for _i, _o in enumerate(ORDINALS[:12], start=1):
    VERTEBRA_MAP["vertebra t%d" % _i] = "%s thoracic vertebra" % _o
for _i, _o in enumerate(ORDINALS[:5], start=1):
    VERTEBRA_MAP["vertebra l%d" % _i] = "%s lumbar vertebra" % _o

# (pattern, replacement) applied to the lowercase, paren-stripped base name.
BASE_MAP = [
    (r"^external abdominal oblique muscle$", "external oblique"),
    (r"^internal abdominal oblique muscle$", "internal oblique"),
    (r"^(.*) head of pectoralis major muscle$", r"\1 part of pectoralis major"),
    (r"^(.*) part of pectoralis major muscle$", r"\1 part of pectoralis major"),
    (r"^scapular spinal part of deltoid muscle$", "spinal part of deltoid"),
    (r"^superior gemellus muscle$", "gemellus superior"),
    (r"^inferior gemellus muscle$", "gemellus inferior"),
    (r"^longissimus colli muscle$", "longissimus cervicis"),
    (r"^splenius colli muscle$", "splenius cervicis"),
    (r"^iliocostalis colli muscle$", "iliocostalis cervicis"),
    (r"^semispinalis colli muscle$", "semispinalis cervicis"),
    (r"^multifidus colli muscle$", "multifidus cervicis"),
    (r"^interspinales colli muscles$", "set of interspinales cervicis"),
    (r"^interspinales lumborum muscles$", "set of interspinales lumborum"),
    (r"^interspinales thoracis muscles$", "interspinalis thoracis"),
    (r"^rectus anterior capitis muscle$", "rectus capitis anterior"),
    (r"^rectus lateralis capitis muscle$", "rectus capitis lateralis"),
    (r"^rectus posterior major capitis muscle$", "rectus capitis posterior major"),
    (r"^rectus posterior minor capitis muscle$", "rectus capitis posterior minor"),
    (r"^levatores breves costarum$", "set of levatores costarum breves"),
    (r"^levatores longi costarum$", "set of levatores costarum longi"),
    (r"^dorsal interossei muscles of hand$", "set of dorsal interossei of hand"),
    (r"^palmar interossei muscles$", "set of palmar interossei of hand"),
    (r"^lumbrical muscles of hand$", "set of lumbricals of hand"),
    (r"^dorsal parts of lateral intertransversarii lumborum muscles$",
     "lateral lumbar intertransversarius"),
    (r"^ventral parts of lateral intertransversarii lumborum muscles$",
     "medial lumbar intertransversarius"),
    (r"^manubrium of sternum$", "manubrium"),
    (r"^atlas \(c1\)$", "atlas"),
    (r"^axis \(c2\)$", "axis"),
    (r"^ethmoid bone$", "ethmoid"),
    (r"^bucinator$", "buccinator"),
    (r"^navicular bone$", "navicular bone of foot"),
    (r"^sesamoid bones of foot$", "sesamoid bone of foot"),
    (r"^capitate bone$", "capitate"),
    (r"^hamate bone$", "hamate"),
    (r"^lunate bone$", "lunate"),
    (r"^pisiform bone$", "pisiform"),
    (r"^scaphoid bone$", "scaphoid"),
    (r"^trapezium bone$", "trapezium"),
    (r"^trapezoid bone$", "trapezoid"),
    (r"^triquetrum bone$", "triquetrum"),
]

# Excluded from anatomy.glb (matched against the normalized lowercase base name).
MUSCLE_EXCLUDE = [
    r"bursa",
    r"sheath",
    r"retinaculum",
    r"septum",
    r"^palmar aponeurosis",
    r"fascia",
]

PURE_TENDON_BASES = (
    "linea alba",
    "iliotibial tract",
    "calcaneal tendon",
    "inguinal ligament",
)


def strip_outer_parens(text):
    text = text.strip()
    while text.startswith("(") and text.endswith(")"):
        text = text[1:-1].strip()
    return text


def split_side(raw_name):
    name = raw_name.strip()
    if name.endswith(".l"):
        return name[:-2], "left"
    if name.endswith(".r"):
        return name[:-2], "right"
    return name, None


def normalize_base(raw_base):
    base = re.sub(r"\s+", " ", strip_outer_parens(raw_base)).strip().lower()
    match = re.match(
        r"^(proximal|middle|distal) phalanx of (first|second|third|fourth|fifth) finger of (hand|foot)$",
        base,
    )
    if match:
        base = "%s phalanx of %s" % (
            match.group(1), FINGER_NAMES[match.group(3)][match.group(2)])
    for pattern, replacement in BASE_MAP:
        if re.match(pattern, base):
            base = re.sub(pattern, replacement, base)
            break
    if base in VERTEBRA_MAP:
        base = VERTEBRA_MAP[base]
    return base


def base_variants(base):
    out = [base]
    if base.endswith(" muscles"):
        out.append(base[:-len(" muscles")].strip())
    if base.endswith(" muscle"):
        out.append(base[:-len(" muscle")].strip())
    seen, unique = set(), []
    for item in out:
        if item and item not in seen:
            seen.add(item)
            unique.append(item)
    return unique


def sided_variants(base, side):
    result = []
    for variant in base_variants(base):
        if side:
            result.append("%s %s" % (side, variant))
            match = re.match(r"^(.*\bof) (.+)$", variant)
            if match:
                result.append("%s %s %s" % (match.group(1), side, match.group(2)))
            result.append("%s of %s" % (variant, side))
        result.append(variant)
    seen, unique = set(), []
    for item in result:
        if item not in seen:
            seen.add(item)
            unique.append(item)
    return unique


def keep_muscle(raw_name):
    base = normalize_base(split_side(raw_name)[0])
    if "tensor fasciae latae" in base:
        return True
    for pattern in MUSCLE_EXCLUDE:
        if re.search(pattern, base):
            return False
    return True


def assign_unique_names(jobs, catalog_by_kind, report_path):
    """Prefer canonical ANATOMY_CATALOG names, then fall back to the next free variant."""
    jobs.sort(key=lambda item: (-len(item[2][0]), item[0].name))
    taken = set()
    assigned = []
    for source, kind, candidates in jobs:
        catalog = catalog_by_kind.get(kind, set())
        chosen = None
        for candidate in candidates:
            if candidate in catalog and candidate not in taken:
                chosen = candidate
                break
        if chosen is None:
            for candidate in candidates:
                if candidate not in taken:
                    chosen = candidate
                    break
        if chosen is None:
            raise RuntimeError("Unable to assign a unique name for %s" % source.name)
        taken.add(chosen)
        assigned.append((source, kind, chosen))
    if report_path:
        with open(report_path, "w", encoding="utf-8") as handle:
            for source, kind, canonical in assigned:
                handle.write("%s\t%s\t%s\n" % (kind, source.name, canonical))
    return assigned


# --------------------------------------------------------------------------- color bake


def linear_to_srgb(value):
    value = min(1.0, max(0.0, value))
    if value <= 0.0031308:
        return value * 12.92
    return 1.055 * (value ** (1.0 / 2.4)) - 0.055


def encode_color(value):
    return linear_to_srgb(value) if VERTEX_COLOR_SRGB_COMPENSATE else value


def face_is_tendon(material_name):
    if not material_name:
        return False
    low = material_name.lower()
    return ("tendon" in low) or ("ligament" in low) or ("aponeurosis" in low)


def face_is_cartilage(material_name):
    return bool(material_name) and "cartilage" in material_name.lower()


def bake_color_attribute(mesh, canonical_name, is_bone):
    """Bake R = tendonWeight, G = cavityAO into a per-vertex BYTE_COLOR POINT layer named Col."""
    while "Col" in mesh.color_attributes:
        mesh.color_attributes.remove(mesh.color_attributes["Col"])
    mesh.color_attributes.new("Col", "BYTE_COLOR", "POINT")

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bm.normal_update()

    material_names = [m.name if m else None for m in mesh.materials]
    base = normalize_base(split_side(canonical_name)[0])
    pure_tendon = any(token in base for token in PURE_TENDON_BASES)

    # ---- R: tendonWeight -------------------------------------------------
    tendon = [0.0] * len(bm.verts)
    counts = [0] * len(bm.verts)
    any_cartilage = [False] * len(bm.verts)
    for face in bm.faces:
        mat = material_names[face.material_index] if face.material_index < len(material_names) else None
        flag = 1.0 if face_is_tendon(mat) else 0.0
        cartilage = face_is_cartilage(mat)
        for vert in face.verts:
            tendon[vert.index] += flag
            counts[vert.index] += 1
            if cartilage:
                any_cartilage[vert.index] = True

    for i in range(len(bm.verts)):
        if is_bone:
            tendon[i] = 1.0 if any_cartilage[i] else 0.0
        elif pure_tendon:
            tendon[i] = 1.0
        else:
            tendon[i] = tendon[i] / counts[i] if counts[i] else 0.0

    # External oblique: blend the anterior medial aponeurosis smoothly toward 0.92.
    if (not is_bone) and base.endswith("external oblique"):
        for vert in bm.verts:
            x = abs(vert.co.x)
            if x >= 0.092:
                continue
            if not (vert.co.y < -0.06 and vert.co.z < 1.16):
                continue
            if x <= 0.068:
                weight = 1.0
            else:
                t = (0.092 - x) / (0.092 - 0.068)
                weight = t * t * (3.0 - 2.0 * t)
            idx = vert.index
            tendon[idx] = tendon[idx] * (1.0 - weight) + 0.92 * weight

    # Smooth 1 ring across transition vertices (0.05 < w < 0.95).
    smoothed = list(tendon)
    for vert in bm.verts:
        value = tendon[vert.index]
        if 0.05 < value < 0.95:
            total = value
            n = 1
            for edge in vert.link_edges:
                other = edge.other_vert(vert)
                total += tendon[other.index]
                n += 1
            smoothed[vert.index] = total / n
    tendon = smoothed

    # ---- G: cavityAO -----------------------------------------------------
    ao = [1.0] * len(bm.verts)
    for vert in bm.verts:
        normal = vert.normal
        total = 0.0
        n = 0
        for edge in vert.link_edges:
            other = edge.other_vert(vert)
            delta = other.co - vert.co
            length = delta.length
            if length <= 1e-9:
                continue
            total += normal.dot(delta / length)
            n += 1
        concavity = (total / n) if n else 0.0
        ao[vert.index] = max(0.52, min(1.0, 1.0 - max(0.0, concavity) * 2.2))

    ao_smoothed = list(ao)
    for vert in bm.verts:
        total = ao[vert.index]
        n = 1
        for edge in vert.link_edges:
            other = edge.other_vert(vert)
            total += ao[other.index]
            n += 1
        ao_smoothed[vert.index] = max(0.52, min(1.0, total / n))
    ao = ao_smoothed

    bm.to_mesh(mesh)
    bm.free()

    attribute = mesh.color_attributes.get("Col")
    for i in range(len(mesh.vertices)):
        attribute.data[i].color = (
            encode_color(tendon[i]),
            encode_color(ao[i]),
            encode_color(0.0),
            1.0,
        )

    if "Col" in mesh.color_attributes:
        mesh.color_attributes.active_color = mesh.color_attributes["Col"]
        try:
            mesh.color_attributes.render_color_index = list(mesh.color_attributes.keys()).index("Col")
        except Exception:
            pass


# --------------------------------------------------------------------------- geometry


def decimate_ratio(poly_count, canonical_name, is_bone):
    if is_bone:
        if poly_count > 5000:
            return 0.35
        if poly_count >= 1500:
            return 0.55
        return 1.0
    if "pectoralis major" in canonical_name:
        return 1.0
    if poly_count > 15000:
        return 0.32
    if poly_count >= 6000:
        return 0.42
    if poly_count >= 2500:
        return 0.65
    return 1.0


def shade_smooth(mesh):
    if len(mesh.polygons):
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()


def enable_view_layers():
    wanted = {SKELETAL_COLLECTION, MUSCULAR_COLLECTION}

    def walk(layer_collection):
        if layer_collection.name in wanted:
            layer_collection.exclude = False
            layer_collection.hide_viewport = False
        for child in layer_collection.children:
            walk(child)

    for view_layer in bpy.context.scene.view_layers:
        walk(view_layer.layer_collection)
    for name in wanted:
        collection = bpy.data.collections.get(name)
        if collection is not None:
            collection.hide_viewport = False
            collection.hide_render = False


def collection_objects(name):
    collection = bpy.data.collections.get(name)
    if collection is None:
        raise RuntimeError("Collection not found: %s" % name)
    return list(collection.all_objects)


def build_mesh_object(source, canonical_name, material, is_bone, depsgraph, target_collection):
    evaluated = source.evaluated_get(depsgraph)
    mesh = bpy.data.meshes.new_from_object(
        evaluated, preserve_all_data_layers=True, depsgraph=depsgraph)
    mesh.name = canonical_name

    # Apply transforms so vertex positions are in world meters.
    mesh.transform(source.matrix_world)
    if source.matrix_world.determinant() < 0.0:
        mesh.flip_normals()

    # Keep source material names for the color bake, then swap to one matte material.
    source_material_names = [m.name if m else None for m in mesh.materials]

    bake_color_attribute(mesh, canonical_name, is_bone)
    kept_colors = [tuple(item.color) for item in mesh.color_attributes["Col"].data]

    mesh.materials.clear()
    mesh.materials.append(material)
    for polygon in mesh.polygons:
        polygon.material_index = 0
    shade_smooth(mesh)

    existing = bpy.data.objects.get(canonical_name)
    if existing is not None:
        existing.name = canonical_name + "__source"

    obj = bpy.data.objects.new(canonical_name, mesh)
    target_collection.objects.link(obj)

    ratio = decimate_ratio(len(mesh.polygons), canonical_name, is_bone)
    if ratio < 1.0:
        modifier = obj.modifiers.new("Decimate", "DECIMATE")
        modifier.decimate_type = "COLLAPSE"
        modifier.ratio = ratio
        modifier.use_collapse_triangulate = False

    return obj


def make_material():
    material = bpy.data.materials.get(MATERIAL_NAME)
    if material is None:
        material = bpy.data.materials.new(MATERIAL_NAME)
    material.use_nodes = True
    for node in material.node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED":
            node.inputs["Base Color"].default_value = (0.82, 0.80, 0.78, 1.0)
            node.inputs["Roughness"].default_value = 1.0
            node.inputs["Metallic"].default_value = 0.0
            break
    return material


# --------------------------------------------------------------------------- export


def export_glb(objects, path):
    bpy.context.view_layer.update()
    for obj in bpy.context.view_layer.objects:
        obj.select_set(False)
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_yup=False,
        export_apply=True,
        export_normals=True,
        export_texcoords=False,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True,
        export_draco_mesh_compression_enable=False,
        export_animations=False,
        export_skins=False,
        export_morph=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
    )
    print("Wrote %s (%d meshes, %d bytes)" % (
        os.path.basename(path), len(objects), os.path.getsize(path)))


def collect_jobs():
    jobs = []
    for source in collection_objects(MUSCULAR_COLLECTION):
        if source.type != "MESH" or len(source.data.polygons) == 0:
            continue
        suffix = source.name.rsplit(".", 1)[1] if "." in source.name else ""
        if suffix not in ALLOWED_SUFFIXES:
            continue
        if not keep_muscle(source.name):
            continue
        base, side = split_side(source.name)
        jobs.append((source, "muscle", sided_variants(normalize_base(base), side)))

    for source in collection_objects(SKELETAL_COLLECTION):
        if source.type != "MESH" or len(source.data.polygons) == 0:
            continue
        suffix = source.name.rsplit(".", 1)[1] if "." in source.name else ""
        if suffix not in ALLOWED_SUFFIXES:
            continue
        base, side = split_side(source.name)
        jobs.append((source, "bone", sided_variants(normalize_base(base), side)))
    return jobs


def main():
    out_dir, report_path, repo_root = parse_args()
    print("Output directory:", out_dir)

    enable_view_layers()
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()

    catalog_by_kind = {
        "muscle": load_catalog_names(repo_root, MUSCLE_CATALOG_JSON),
        "bone": load_catalog_names(repo_root, BONE_CATALOG_JSON),
    }

    material = make_material()
    export_collection = bpy.data.collections.new("ZAnatomyExport")
    bpy.context.scene.collection.children.link(export_collection)

    assigned = assign_unique_names(collect_jobs(), catalog_by_kind, report_path)

    sacrum_objects = []
    skeleton_objects = []
    muscle_objects = []

    for source, kind, canonical in assigned:
        is_bone = kind == "bone"
        obj = build_mesh_object(source, canonical, material, is_bone, depsgraph, export_collection)
        if not is_bone:
            muscle_objects.append(obj)
        elif canonical in ("sacrum", "coccyx"):
            sacrum_objects.append(obj)
        else:
            skeleton_objects.append(obj)

    for obj in muscle_objects + skeleton_objects + sacrum_objects:
        if re.search(r"\(\d+\)$", obj.name) or re.search(r"\.\d+$", obj.name):
            raise RuntimeError("Non-canonical mesh name produced: %s" % obj.name)

    export_glb(muscle_objects, os.path.join(out_dir, "anatomy.glb"))
    export_glb(skeleton_objects, os.path.join(out_dir, "skeleton.glb"))
    export_glb(sacrum_objects, os.path.join(out_dir, "sacrum_coccyx.glb"))

    print("muscles: %d, bones: %d, sacrum/coccyx: %d" % (
        len(muscle_objects), len(skeleton_objects), len(sacrum_objects)))


if __name__ == "__main__":
    main()
