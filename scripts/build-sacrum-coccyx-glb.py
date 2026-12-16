"""
Convert official DBCLS BodyParts3D Sacrum STL (FJ6484 / FMA16202, CC BY-SA 2.1 Japan)
into public/models/sacrum_coccyx.glb containing two clean, individually selectable meshes:
  - sacrum (FMA16202, superior to the anatomical sacrococcygeal waist Z >= 813.0 mm)
  - coccyx (FMA20225, inferior sacrococcygeal segment Z < 813.0 mm)

Coordinates remain in native BodyParts3D millimeter space (X=left+, Y=ant-, Z=up+)
so they align to the sub-millimeter with public/models/skeleton.glb and anatomy.glb.
"""
import json
import math
import os
import struct
import sys

SACROCOCCYGEAL_Z_MM = 813.0


def load_binary_stl(path):
    with open(path, 'rb') as f:
        f.read(80)
        ntri = struct.unpack('<I', f.read(4))[0]
        tris = []
        for _ in range(ntri):
            d = struct.unpack('<12fH', f.read(50))
            v0 = (d[3], d[4], d[5])
            v1 = (d[6], d[7], d[8])
            v2 = (d[9], d[10], d[11])
            tris.append((v0, v1, v2))
    return tris


def build_indexed_mesh(tris):
    vmap = {}
    positions = []
    indices = []
    normals_acc = []

    def get_vid(p):
        key = (round(p[0], 3), round(p[1], 3), round(p[2], 3))
        idx = vmap.get(key)
        if idx is None:
            idx = len(positions)
            vmap[key] = idx
            positions.append(p)
            normals_acc.append([0.0, 0.0, 0.0])
        return idx

    for v0, v1, v2 in tris:
        i0, i1, i2 = get_vid(v0), get_vid(v1), get_vid(v2)
        if i0 == i1 or i1 == i2 or i2 == i0:
            continue
        indices.extend([i0, i1, i2])
        ux, uy, uz = v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]
        vx, vy, vz = v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]
        nx = uy * vz - uz * vy
        ny = uz * vx - ux * vz
        nz = ux * vy - uy * vx
        for idx in (i0, i1, i2):
            normals_acc[idx][0] += nx
            normals_acc[idx][1] += ny
            normals_acc[idx][2] += nz

    normals = []
    for nx, ny, nz in normals_acc:
        ln = math.sqrt(nx * nx + ny * ny + nz * nz)
        if ln > 1e-9:
            normals.append((nx / ln, ny / ln, nz / ln))
        else:
            normals.append((0.0, 1.0, 0.0))

    return positions, normals, indices


def pack_glb(named_meshes, out_path):
    bin_chunks = []
    buffer_views = []
    accessors = []
    meshes = []
    nodes = []
    offset = 0

    def append_bytes(data: bytes, target: int):
        nonlocal offset
        pad = (4 - (len(data) % 4)) % 4
        padded = data + (b'\x00' * pad)
        bv_idx = len(buffer_views)
        buffer_views.append({
            'buffer': 0,
            'byteOffset': offset,
            'byteLength': len(data),
            'target': target,
        })
        bin_chunks.append(padded)
        offset += len(padded)
        return bv_idx

    for name, (positions, normals, indices) in named_meshes:
        pos_bytes = b''.join(struct.pack('<3f', *p) for p in positions)
        norm_bytes = b''.join(struct.pack('<3f', *n) for n in normals)
        idx_bytes = b''.join(struct.pack('<I', i) for i in indices)

        mn = [min(p[a] for p in positions) for a in range(3)]
        mx = [max(p[a] for p in positions) for a in range(3)]

        bv_pos = append_bytes(pos_bytes, 34962)
        bv_norm = append_bytes(norm_bytes, 34962)
        bv_idx = append_bytes(idx_bytes, 34963)

        acc_pos = len(accessors)
        accessors.append({
            'bufferView': bv_pos,
            'componentType': 5126,
            'count': len(positions),
            'type': 'VEC3',
            'min': mn,
            'max': mx,
        })
        acc_norm = len(accessors)
        accessors.append({
            'bufferView': bv_norm,
            'componentType': 5126,
            'count': len(normals),
            'type': 'VEC3',
        })
        acc_idx = len(accessors)
        accessors.append({
            'bufferView': bv_idx,
            'componentType': 5125,
            'count': len(indices),
            'type': 'SCALAR',
        })

        mesh_idx = len(meshes)
        meshes.append({
            'name': name,
            'primitives': [{
                'attributes': {'POSITION': acc_pos, 'NORMAL': acc_norm},
                'indices': acc_idx,
                'mode': 4,
            }],
        })
        nodes.append({'name': name, 'mesh': mesh_idx})

    bin_blob = b''.join(bin_chunks)
    gltf = {
        'asset': {
            'version': '2.0',
            'generator': 'rehab-anatomy-studio/scripts/build-sacrum-coccyx-glb.py (BodyParts3D CC BY-SA 2.1 Japan)',
        },
        'scene': 0,
        'scenes': [{'nodes': list(range(len(nodes)))}],
        'nodes': nodes,
        'meshes': meshes,
        'accessors': accessors,
        'bufferViews': buffer_views,
        'buffers': [{'byteLength': len(bin_blob)}],
    }

    json_bytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    json_pad = (4 - (len(json_bytes) % 4)) % 4
    json_bytes += b' ' * json_pad

    bin_pad = (4 - (len(bin_blob) % 4)) % 4
    bin_blob += b'\x00' * bin_pad

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, 'wb') as out:
        out.write(struct.pack('<4sII', b'glTF', 2, total_len))
        out.write(struct.pack('<I4s', len(json_bytes), b'JSON'))
        out.write(json_bytes)
        out.write(struct.pack('<I4s', len(bin_blob), b'BIN\x00'))
        out.write(bin_blob)

    print(f'Wrote {out_path} ({total_len:,} bytes)')
    for name, (pos, _, idx) in named_meshes:
        print(f'  - {name}: {len(pos)} verts, {len(idx)//3} tris')


def main():
    if len(sys.argv) < 3:
        print('Usage: python build-sacrum-coccyx-glb.py <input_FJ6484_Sacrum.stl> <output.glb>')
        sys.exit(1)
    tris = load_binary_stl(sys.argv[1])
    sacrum_tris = []
    coccyx_tris = []
    for tri in tris:
        cz = (tri[0][2] + tri[1][2] + tri[2][2]) / 3.0
        if cz >= SACROCOCCYGEAL_Z_MM:
            sacrum_tris.append(tri)
        else:
            coccyx_tris.append(tri)
    pack_glb(
        [
            ('sacrum', build_indexed_mesh(sacrum_tris)),
            ('coccyx', build_indexed_mesh(coccyx_tris)),
        ],
        sys.argv[2],
    )


if __name__ == '__main__':
    main()
