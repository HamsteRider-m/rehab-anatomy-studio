import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ANATOMY_CATALOG,
  COMPENSATION_CASES,
  MOTION_LIBRARY,
  POSTURE_PATTERNS,
  getReverseLinksForStructure,
  getStructure,
  matchMeshesByPatterns,
} from '../src/modules/anatomy-engine';
import {
  BIOMECHANICS_SCHEMATICS_2D,
  TIER1_SCHEMATIC_IDS,
  resolveBundleMeshName,
} from '../src/modules/anatomy-engine/data/schematics2d';

interface GltfJson {
  nodes?: Array<{ name?: string; mesh?: number }>;
  meshes?: Array<{
    name?: string;
    primitives?: Array<{ attributes?: { POSITION?: number } }>;
  }>;
  accessors?: Array<{
    min?: number[];
    max?: number[];
  }>;
}

function parseGlbJson(filePath: string): GltfJson {
  const buf = fs.readFileSync(filePath);
  const magic = buf.toString('utf8', 0, 4);
  if (magic !== 'glTF') {
    throw new Error(`Invalid GLB header in ${filePath}`);
  }
  const chunk0Length = buf.readUInt32LE(12);
  const chunk0Type = buf.toString('utf8', 16, 20);
  if (chunk0Type !== 'JSON') {
    throw new Error(`Expected JSON chunk in ${filePath}, got ${chunk0Type}`);
  }
  const jsonStr = buf.toString('utf8', 20, 20 + chunk0Length);
  return JSON.parse(jsonStr) as GltfJson;
}

function extractMeshXCentroids(gltf: GltfJson): Map<string, number> {
  const out = new Map<string, number>();
  const meshes = gltf.meshes ?? [];
  const accessors = gltf.accessors ?? [];

  for (const node of gltf.nodes ?? []) {
    if (typeof node.mesh !== 'number') continue;
    const mesh = meshes[node.mesh];
    if (!mesh) continue;
    const rawName = (node.name ?? mesh.name ?? '').trim();
    if (!rawName) continue;
    const normalized = rawName.toLowerCase().replace(/_/g, ' ');

    let minX = Infinity;
    let maxX = -Infinity;
    for (const prim of mesh.primitives ?? []) {
      const posIdx = prim.attributes?.POSITION;
      if (typeof posIdx !== 'number') continue;
      const acc = accessors[posIdx];
      if (!acc?.min || !acc?.max) continue;
      minX = Math.min(minX, acc.min[0]);
      maxX = Math.max(maxX, acc.max[0]);
    }
    if (Number.isFinite(minX) && Number.isFinite(maxX)) {
      out.set(normalized, (minX + maxX) / 2);
    }
  }
  return out;
}

function extractAllMeshNames(gltf: GltfJson): Set<string> {
  const names = new Set<string>();
  for (const node of gltf.nodes ?? []) {
    if (node.name) names.add(node.name.trim().toLowerCase().replace(/_/g, ' '));
  }
  for (const mesh of gltf.meshes ?? []) {
    if (mesh.name) names.add(mesh.name.trim().toLowerCase().replace(/_/g, ' '));
  }
  return names;
}

const MODELS_DIR = path.resolve(process.cwd(), 'public', 'models');
const ANATOMY_GLB_PATH = path.join(MODELS_DIR, 'anatomy.glb');
const SACRUM_GLB_PATH = path.join(MODELS_DIR, 'sacrum_coccyx.glb');

describe('GLB assets, sacrum/coccyx integrity, and duplicate filtering', () => {
  it('verifies sacrum (FMA16202) and coccyx (FMA20225) exist in sacrum_coccyx.glb and ANATOMY_CATALOG', () => {
    expect(fs.existsSync(SACRUM_GLB_PATH)).toBe(true);
    const gltf = parseGlbJson(SACRUM_GLB_PATH);
    const meshNames = extractAllMeshNames(gltf);

    expect(meshNames.has('sacrum')).toBe(true);
    expect(meshNames.has('coccyx')).toBe(true);

    const sacrum = getStructure('sacrum');
    const coccyx = getStructure('coccyx');
    expect(sacrum).not.toBeNull();
    expect(coccyx).not.toBeNull();
    expect(sacrum?.fmaId).toBe('FMA16202');
    expect(coccyx?.fmaId).toBe('FMA20225');
  });

  it('guarantees zero duplicate Blender /(d+)$/ meshes in ANATOMY_CATALOG', () => {
    const duplicates = ANATOMY_CATALOG.filter((item) => /\(\d+\)$/.test(item.meshName.trim()));
    expect(duplicates).toEqual([]);
  });
});

describe('100% GLB X-centroid handedness invariant (right < 0, left > 0)', () => {
  const anatomyGltf = parseGlbJson(ANATOMY_GLB_PATH);
  const centroids = extractMeshXCentroids(anatomyGltf);

  function centroidForCatalogMesh(meshName: string): number | undefined {
    const rec = getStructure(meshName);
    const lookupKey = (rec?.partitionSourceMesh ?? meshName).toLowerCase();
    return centroids.get(lookupKey);
  }

  function detectUnilateralSideFromPatterns(patterns: string[]): 'left' | 'right' | null {
    const matched = matchMeshesByPatterns(patterns, 'muscle');
    const sides = new Set<'left' | 'right'>();
    for (const mesh of matched) {
      const rec = getStructure(mesh);
      if (rec?.side === 'left' || rec?.side === 'right') {
        sides.add(rec.side);
      }
    }
    if (sides.size !== 1) return null;
    return sides.has('right') ? 'right' : 'left';
  }

  it('confirms real anatomy.glb coordinate convention: right muscles have X < 0, left muscles have X > 0', () => {
    const rightPec = centroids.get('clavicular part of right pectoralis major');
    const leftPec = centroids.get('clavicular part of left pectoralis major');
    const rightGlute = centroids.get('right gluteus medius');
    const leftGlute = centroids.get('left gluteus medius');

    expect(rightPec).toBeDefined();
    expect(leftPec).toBeDefined();
    expect(rightGlute).toBeDefined();
    expect(leftGlute).toBeDefined();

    expect(rightPec!).toBeLessThan(0);
    expect(leftPec!).toBeGreaterThan(0);
    expect(rightGlute!).toBeLessThan(0);
    expect(leftGlute!).toBeGreaterThan(0);
  });

  it('ensures every unilateral motion arrow origin[0] matches the GLB X sign of its agonist muscles', () => {
    for (const motion of MOTION_LIBRARY) {
      const unilateralSide = detectUnilateralSideFromPatterns(motion.agonistPatterns);
      if (!unilateralSide) continue;

      const matchedMeshes = matchMeshesByPatterns(motion.agonistPatterns, 'muscle');
      const agonistXs = matchedMeshes
        .map((m) => centroidForCatalogMesh(m))
        .filter((x): x is number => typeof x === 'number' && Math.abs(x) > 0.01);
      expect(agonistXs.length, `motion ${motion.id} should resolve GLB centroids`).toBeGreaterThan(0);

      const meanX = agonistXs.reduce((acc, v) => acc + v, 0) / agonistXs.length;
      const expectedSign = Math.sign(meanX);
      expect(expectedSign, `motion ${motion.id} expected side ${unilateralSide}`).toBe(
        unilateralSide === 'right' ? -1 : 1,
      );

      for (const arrow of motion.arrows ?? []) {
        if (Math.abs(arrow.origin[0]) < 0.01) continue;
        expect(
          Math.sign(arrow.origin[0]),
          `motion ${motion.id} arrow ${arrow.id} origin[0]=${arrow.origin[0]} must match ${unilateralSide} agonist X sign (${expectedSign})`,
        ).toBe(expectedSign);
      }
    }
  });

  it('ensures every unilateral compensation case arrow origin[0] matches the GLB X sign of its intended muscles', () => {
    for (const comp of COMPENSATION_CASES) {
      const unilateralSide = detectUnilateralSideFromPatterns(comp.intendedPatterns);
      if (!unilateralSide) continue;

      const matchedMeshes = matchMeshesByPatterns(comp.intendedPatterns, 'muscle');
      const intendedXs = matchedMeshes
        .map((m) => centroidForCatalogMesh(m))
        .filter((x): x is number => typeof x === 'number' && Math.abs(x) > 0.01);
      expect(intendedXs.length, `comp ${comp.id} should resolve GLB centroids`).toBeGreaterThan(0);

      const meanX = intendedXs.reduce((acc, v) => acc + v, 0) / intendedXs.length;
      const expectedSign = Math.sign(meanX);
      expect(expectedSign, `comp ${comp.id} expected side ${unilateralSide}`).toBe(
        unilateralSide === 'right' ? -1 : 1,
      );

      for (const arrow of [...comp.idealArrows, ...comp.compensationArrows]) {
        if (Math.abs(arrow.origin[0]) < 0.01) continue;
        expect(
          Math.sign(arrow.origin[0]),
          `comp ${comp.id} arrow ${arrow.id} origin[0]=${arrow.origin[0]} must match ${unilateralSide} intended X sign (${expectedSign})`,
        ).toBe(expectedSign);
      }
    }
  });
});

describe('12 Fixed Anatomical Integrity Assertions', () => {
  it('verifies all 12 curated anatomical fixes', () => {
    // 1. Pectoralis major clavicular origin = clavicle only
    const pecClav = getStructure('clavicular part of right pectoralis major')!;
    expect(pecClav.originBonePatterns).toEqual(['clavicle']);

    // 2. Lower trapezius has no occipital bone or clavicle
    const lowerTrap = getStructure('ascending part of right trapezius')!;
    expect(lowerTrap.originBonePatterns).not.toContain('occipital bone');
    expect(lowerTrap.insertionBonePatterns).not.toContain('clavicle');

    // 3. Lateral head of triceps brachii has no scapula
    const latTri = getStructure('lateral head of right triceps brachii')!;
    expect(latTri.originBonePatterns).not.toContain('scapula');

    // 4. Short head of biceps femoris has no hip bone
    const shortBF = getStructure('short head of right biceps femoris')!;
    expect(shortBF.originBonePatterns).not.toContain('hip bone');

    // 5. Vastus intermedius layer === 'deep'
    expect(getStructure('right vastus intermedius')?.layer).toBe('deep');

    // 6. Right semimembranosus nameZh === '右半膜肌'
    expect(getStructure('right semimembranosus')?.nameZh).toBe('右半膜肌');

    // 7. Adductor longus has no tibia vs gracilis has tibia
    expect(getStructure('left adductor longus')?.insertionBonePatterns).not.toContain('tibia');
    expect(getStructure('left gracilis')?.insertionBonePatterns).toContain('tibia');

    // 8. Fibularis tertius dorsiflexion (背屈), not plantarflexion (跖屈)
    const fibTert = getStructure('left fibularis tertius')!;
    expect(fibTert.actionsText).toContain('背屈');
    expect(fibTert.actionsText).not.toContain('跖屈');

    // 9. Semispinalis is not grouped under erector_spinae
    expect(getStructure('left semispinalis capitis')?.groupKey).not.toBe('erector_spinae');

    // 10. Tensor fasciae latae isTendon === false
    expect(getStructure('left tensor fasciae latae')?.isTendon).toBe(false);

    // 11. hip-deep-external-rotation includes both gemellus superior & gemellus inferior
    const hipER = MOTION_LIBRARY.find((m) => m.id === 'hip-deep-external-rotation')!;
    const hipERMuscles = matchMeshesByPatterns(
      [...hipER.agonistPatterns, ...hipER.synergistPatterns],
      'muscle',
    );
    expect(hipERMuscles.some((m) => m.includes('gemellus superior'))).toBe(true);
    expect(hipERMuscles.some((m) => m.includes('gemellus inferior'))).toBe(true);

    // 12a. flat-foot-pronation-chain arrow mentions 外翻, not 内翻
    const flatFoot = POSTURE_PATTERNS.find((p) => p.id === 'flat-foot-pronation-chain')!;
    const arrowLabels = flatFoot.arrows.map((a) => a.label ?? '').join(' ');
    expect(arrowLabels).toContain('外翻');
    expect(arrowLabels).not.toContain('内翻');

    // 12b. reverseLookup on left adductor longus for pelvic-lateral-tilt-asymmetry is asWeakPostures, not asTightPostures
    const leftAddLongus = getStructure('left adductor longus')!;
    const rev = getReverseLinksForStructure(leftAddLongus);
    expect(rev.asWeakPostures.some((p) => p.id === 'pelvic-lateral-tilt-asymmetry')).toBe(true);
    expect(rev.asTightPostures.some((p) => p.id === 'pelvic-lateral-tilt-asymmetry')).toBe(false);
  });
});

describe('15 Tier-1 2D Schematics bundle meshTemplate resolution', () => {
  it('resolves every bundle meshTemplate for both left and right sides to an actual ANATOMY_CATALOG record', () => {
    expect(TIER1_SCHEMATIC_IDS).toHaveLength(15);

    for (const schematicId of TIER1_SCHEMATIC_IDS) {
      const spec = BIOMECHANICS_SCHEMATICS_2D[schematicId];
      expect(spec, `schematic ${schematicId} must exist`).toBeDefined();
      expect(spec.bundles.length, `schematic ${schematicId} must have bundles`).toBeGreaterThan(0);

      for (const bundle of spec.bundles) {
        for (const side of ['left', 'right'] as const) {
          const resolvedMesh = resolveBundleMeshName(bundle.meshTemplate, side);
          const record = getStructure(resolvedMesh);
          expect(
            record,
            `schematic ${schematicId} bundle ${bundle.id} (${side}) -> "${resolvedMesh}" must exist in ANATOMY_CATALOG`,
          ).not.toBeNull();
        }
      }
    }
  });
});
