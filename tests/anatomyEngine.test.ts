import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  ANATOMY_CATALOG,
  BONE_COUNT,
  COMPENSATION_CASES,
  MINERAL_PALETTE,
  MOTION_LIBRARY,
  MUSCLE_COUNT,
  POSTURE_PATTERNS,
  applyProceduralSubregionColors,
  auditPatternCoverage,
  getAttachmentBonesForMuscle,
  getMirrorMeshName,
  getMultiBundleHighlightMap,
  getPhysicalSplitDefinitions,
  getPrimarySideAttachmentBones,
  getProceduralSubregionLegend,
  getReverseLinksForStructure,
  getSplitShaderSpec,
  getStructure,
  getSubregionShaderSpec,
  hasProceduralSubregions,
  isDuplicateMeshName,
  resolveCanonicalMeshName,
  resolveSplitBundleAtLocalPoint,
  searchAllAnatomy,
  splitMonolithicMuscleGeometry,
} from '../src/modules/anatomy-engine';

function triangleAt(x: number, y: number, z: number): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    x, y, z,
    x + 0.0001, y, z,
    x, y + 0.0001, z,
  ], 3));
  return geometry;
}

describe('Anatomy catalog, duplicate filtering, and canonical mesh resolution', () => {
  it('loads 464 muscles/tendons and 200 unique bones, including sacrum and coccyx', () => {
    expect(MUSCLE_COUNT).toBe(464);
    expect(BONE_COUNT).toBe(200);
    expect(ANATOMY_CATALOG.length).toBe(664);
    expect(ANATOMY_CATALOG.every((x) => x.conceptId.length > 0)).toBe(true);
    expect(ANATOMY_CATALOG.some((x) => isDuplicateMeshName(x.meshName))).toBe(false);
    expect(new Set(ANATOMY_CATALOG.map((x) => x.meshName)).size).toBe(ANATOMY_CATALOG.length);
    expect(getStructure('sacrum')).toMatchObject({ nameZh: '骶骨', nameJa: '仙骨', curated: true });
    expect(getStructure('coccyx')).toMatchObject({ nameZh: '尾骨', nameJa: '尾骨', curated: true });
  });

  it('resolves Three.js GLTFLoader underscore-sanitized names back to canonical names', () => {
    expect(resolveCanonicalMeshName('clavicular_part_of_right_pectoralis_major')).toBe(
      'clavicular part of right pectoralis major',
    );
    expect(getStructure('anterior part of left gluteus medius')).not.toBeNull();
    expect(resolveCanonicalMeshName('left_gluteus_medius')).toBe('anterior part of left gluteus medius');
    expect(resolveCanonicalMeshName('body_of_sternum')).toBe('body of sternum');
  });

  it('supports bilateral mirroring and side-prioritized origin/insertion attachments', () => {
    expect(getMirrorMeshName('left piriformis')).toBe('right piriformis');
    expect(getMirrorMeshName('anterior part of left gluteus medius')).toBe('right gluteus medius');
    expect(getMirrorMeshName('manubrium')).toBeNull();

    const pec = getStructure('clavicular part of right pectoralis major')!;
    const bones = getAttachmentBonesForMuscle(pec, true);
    expect(bones.originBones).toEqual(['right clavicle', 'left clavicle']);
    expect(bones.insertionBones).toEqual(['right humerus', 'left humerus']);
    expect(pec.originBonePatterns).toEqual(['clavicle']);
    expect(bones.originBones.some((b) => b.includes('eleventh rib'))).toBe(false);

    const primary = getPrimarySideAttachmentBones(pec);
    expect(primary.originBones).toEqual(['right clavicle']);
    expect(primary.insertionBones).toEqual(['right humerus']);
  });
});

describe('Physical muscle partitioning and mineral subregion colors', () => {
  it('defines and physically splits every core muscle into independent triangle geometry', () => {
    const expected = {
      'left gluteus medius': ['anterior', 'middle', 'posterior'],
      'left gluteus maximus': ['upper', 'lower'],
      'left latissimus dorsi': ['upper thoracic', 'lateral costal', 'lower thoracolumbar'],
      'left serratus anterior': ['upper', 'middle', 'lower'],
    } as const;
    for (const [source, labels] of Object.entries(expected)) {
      const definitions = getPhysicalSplitDefinitions(source);
      expect(definitions).toHaveLength(labels.length);
      const positions: number[] = [];
      definitions.forEach((definition, index) => {
        expect(labels.some((label) => definition.meshName.startsWith(label))).toBe(true);
        const t = [0.1, 0.5, 0.8][index] ?? 0.1;
        const triangle = triangleAt(0, t, t);
        positions.push(...Array.from(triangle.getAttribute('position').array));
        triangle.dispose();
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      const parts = splitMonolithicMuscleGeometry(geometry, source);
      expect([...parts.keys()], source).toEqual(definitions.map((definition) => definition.meshName));
      for (const definition of definitions) {
        const part = parts.get(definition.meshName)!;
        expect(part.getAttribute('position').count).toBe(3);
        expect(part.getAttribute('normal').count).toBe(3);
        expect(part.index).toBeNull();
        const record = getStructure(definition.meshName)!;
        expect(record).toMatchObject({
          partitionSourceMesh: source,
          bundleColorHex: definition.colorHex,
          bundleLabelZh: definition.bundleLabelZh,
          bundleOrder: definition.bundleOrder,
          schematicId: record.groupKey,
        });
        part.dispose();
      }
      geometry.dispose();
    }
    expect(splitMonolithicMuscleGeometry(triangleAt(0, 0, 0), 'left soleus').size).toBe(0);
  });

  it('writes clean procedural vertex colors and functional legends', () => {
    for (const name of [
      'rectus abdominis', 'external oblique', 'internal oblique', 'transversus abdominis',
      'adductor magnus', 'vastus medialis', 'sternocleidomastoid', 'quadratus lumborum',
      'temporalis', 'subscapularis', 'gluteus minimus', 'pectoralis minor',
    ]) {
      expect(hasProceduralSubregions(name)).toBe(true);
      expect(getProceduralSubregionLegend(name).length).toBeGreaterThanOrEqual(2);
      const geometry = triangleAt(0, 0, 0);
      expect(applyProceduralSubregionColors(geometry, name)).toBe(true);
      const colors = geometry.getAttribute('color');
      expect(colors).toBeInstanceOf(THREE.Float32BufferAttribute);
      expect(colors.count).toBe(3);
      geometry.dispose();
    }
    expect(hasProceduralSubregions('left soleus')).toBe(false);
    expect(applyProceduralSubregionColors(triangleAt(0, 0, 0), 'left soleus')).toBe(false);
  });

  it('builds one-sided or bilateral multi-bundle highlight maps for all 11 groups', () => {
    const groups = [
      'pectoralis_major', 'trapezius', 'deltoid', 'triceps_brachii', 'biceps_brachii',
      'quadriceps', 'hamstrings', 'gluteus_medius', 'gluteus_maximus',
      'latissimus_dorsi', 'serratus_anterior',
    ];
    for (const groupKey of groups) {
      const record = ANATOMY_CATALOG.find((item) => item.groupKey === groupKey && item.side === 'left')!;
      const unilateral = getMultiBundleHighlightMap(ANATOMY_CATALOG, record, false);
      const bilateral = getMultiBundleHighlightMap(ANATOMY_CATALOG, record, true);
      expect(unilateral.size).toBeGreaterThan(0);
      expect(bilateral.size).toBe(unilateral.size * 2);
      expect([...unilateral.keys()].every((name) => name.includes('left'))).toBe(true);
    }
  });

  it('provides ascending-sorted Option A split shader specs and local-point bundle routing', () => {
    for (const side of ['left', 'right'] as const) {
      const gMax = getSplitShaderSpec(`${side} gluteus maximus`)!;
      expect(gMax).not.toBeNull();
      expect(gMax.axis).toBe('z');
      expect(gMax.cuts).toEqual([0.52, 2.0]);
      expect(gMax.bundles.map((b) => [b.meshName, b.min, b.max])).toEqual([
        [`lower part of ${side} gluteus maximus`, 0, 0.52],
        [`upper part of ${side} gluteus maximus`, 0.52, 1],
      ]);

      const gMed = getSplitShaderSpec(`${side} gluteus medius`)!;
      expect(gMed).not.toBeNull();
      expect(gMed.axis).toBe('y');
      expect(gMed.cuts).toEqual([0.36, 0.67]);
      expect(gMed.bundles.map((b) => b.meshName)).toEqual([
        `anterior part of ${side} gluteus medius`,
        `middle part of ${side} gluteus medius`,
        `posterior part of ${side} gluteus medius`,
      ]);

      const lat = getSplitShaderSpec(`${side} latissimus dorsi`)!;
      expect(lat).not.toBeNull();
      expect(lat.axis).toBe('z');
      expect(lat.cuts).toEqual([0.34, 0.67]);
      expect(lat.bundles.map((b) => b.meshName)).toEqual([
        `lower thoracolumbar part of ${side} latissimus dorsi`,
        `lateral costal part of ${side} latissimus dorsi`,
        `upper thoracic part of ${side} latissimus dorsi`,
      ]);

      const serratus = getSplitShaderSpec(`${side} serratus anterior`)!;
      expect(serratus).not.toBeNull();
      expect(serratus.axis).toBe('z');
      expect(serratus.cuts).toEqual([0.36, 0.68]);
      expect(serratus.bundles.map((b) => b.meshName)).toEqual([
        `lower part of ${side} serratus anterior`,
        `middle part of ${side} serratus anterior`,
        `upper part of ${side} serratus anterior`,
      ]);
    }

    expect(getSplitShaderSpec('left soleus')).toBeNull();

    const bbox = new THREE.Box3(new THREE.Vector3(-50, 100, 200), new THREE.Vector3(50, 200, 400));
    expect(resolveSplitBundleAtLocalPoint('left gluteus medius', new THREE.Vector3(0, 115, 300), bbox)).toBe(
      'anterior part of left gluteus medius',
    );
    expect(resolveSplitBundleAtLocalPoint('left gluteus medius', new THREE.Vector3(0, 150, 300), bbox)).toBe(
      'middle part of left gluteus medius',
    );
    expect(resolveSplitBundleAtLocalPoint('left gluteus medius', new THREE.Vector3(0, 185, 300), bbox)).toBe(
      'posterior part of left gluteus medius',
    );

    expect(resolveSplitBundleAtLocalPoint('left gluteus maximus', new THREE.Vector3(0, 150, 240), bbox)).toBe(
      'lower part of left gluteus maximus',
    );
    expect(resolveSplitBundleAtLocalPoint('left gluteus maximus', new THREE.Vector3(0, 150, 360), bbox)).toBe(
      'upper part of left gluteus maximus',
    );
    expect(resolveSplitBundleAtLocalPoint('left soleus', new THREE.Vector3(0, 150, 300), bbox)).toBeNull();
  });

  it('maps all 12 procedural subregion muscles to Option A shader kind codes and mineral colors', () => {
    const expectedCodes: Array<[string, number]> = [
      ['left rectus abdominis', 2],
      ['left external oblique', 3],
      ['right internal oblique', 3],
      ['left transversus abdominis', 3],
      ['left adductor magnus', 4],
      ['right vastus medialis', 5],
      ['left sternocleidomastoid', 6],
      ['right quadratus lumborum', 7],
      ['left temporalis', 8],
      ['right subscapularis', 9],
      ['left gluteus minimus', 10],
      ['right pectoralis minor', 11],
    ];

    for (const [name, expectedCode] of expectedCodes) {
      const spec = getSubregionShaderSpec(name);
      expect(spec, name).not.toBeNull();
      expect(spec!.kindCode).toBe(expectedCode);
      expect(spec!.colors).toHaveLength(3);
      for (const hex of spec!.colors) {
        expect(hex).toMatch(/^#[0-9A-F]{6}$/i);
      }
      const legendColors = getProceduralSubregionLegend(name).map((item) => item.colorHex);
      for (const lc of legendColors) {
        expect(spec!.colors).toContain(lc);
      }
    }

    expect(getSubregionShaderSpec('left soleus')).toBeNull();
  });
});

describe('Curated per-head and per-muscle anatomical integrity', () => {
  it('keeps pectoral, trapezius, deltoid, biceps, and triceps attachments specific', () => {
    expect(getStructure('ascending part of left trapezius')).toMatchObject({
      originBonePatterns: ['thoracic vertebra'], insertionBonePatterns: ['scapula'], bundleColorHex: MINERAL_PALETTE.yanagi,
    });
    expect(getStructure('clavicular part of left deltoid')?.originBonePatterns).toEqual(['clavicle']);
    expect(getStructure('long head of left triceps brachii')?.originBonePatterns).toEqual(['scapula']);
    expect(getStructure('lateral head of left triceps brachii')?.originBonePatterns).toEqual(['humerus']);
    expect(getStructure('medial head of left triceps brachii')?.originBonePatterns).toEqual(['humerus']);
    expect(getStructure('short head of left biceps brachii')?.bundleColorHex).toBe(MINERAL_PALETTE.ainezumi);
  });

  it('separates quadriceps and hamstrings with clean labels and correct layers', () => {
    expect(getStructure('left vastus medialis')).toMatchObject({ nameZh: '左股内侧肌', layer: 'superficial', groupKey: 'quadriceps' });
    expect(getStructure('left vastus intermedius')).toMatchObject({ nameZh: '左股中间肌', layer: 'deep', groupKey: 'quadriceps' });
    expect(getStructure('left semitendinosus')?.nameZh).toBe('左半腱肌');
    expect(getStructure('left semimembranosus')?.nameZh).toBe('左半膜肌');
    expect(getStructure('short head of left biceps femoris')).toMatchObject({
      originBonePatterns: ['femur'], insertionBonePatterns: ['fibula'], bundleColorHex: MINERAL_PALETTE.karecha,
    });
  });

  it('keeps adductor insertions, fibularis actions, and pronator origins distinct', () => {
    expect(getStructure('left gracilis')?.insertionBonePatterns).toEqual(['tibia']);
    expect(getStructure('left gracilis')?.layer).toBe('superficial');
    for (const name of ['adductor longus', 'pectineus', 'adductor brevis', 'adductor magnus', 'adductor minimus']) {
      const record = getStructure(`left ${name}`)!;
      expect(record.insertionBonePatterns).toEqual(['femur']);
      expect(record.layer).toBe(/longus|pectineus/.test(name) ? 'superficial' : 'deep');
    }
    expect(getStructure('left fibularis longus')?.insertionBonePatterns).toEqual(['first metatarsal', 'medial cuneiform']);
    expect(getStructure('left fibularis tertius')?.actionsText).toContain('背屈');
    expect(getStructure('left fibularis tertius')?.actionsText).not.toContain('跖屈');
    expect(getStructure('left pronator quadratus')?.originBonePatterns).toEqual(['ulna']);
    expect(getStructure('left pronator quadratus')?.actionsText).not.toContain('屈肘');
  });

  it('separates spinalis from semispinalis and backfills ontology and tendon metadata', () => {
    expect(getStructure('left spinalis thoracis')?.groupKey).toBe('erector_spinae');
    expect(getStructure('left semispinalis capitis')).toMatchObject({ groupKey: 'semispinalis', layer: 'deep', nameZh: '左半棘肌（头半棘肌）' });
    expect(getStructure('left interspinalis thoracis')?.groupKey).not.toBe('erector_spinae');
    expect(getStructure('left multifidus')).toBeNull();
    expect(getStructure('left multifidus lumborum')).toMatchObject({ groupKey: 'multifidus', layer: 'deep', schematicId: 'erector_spinae' });
    expect(getStructure('left multifidus lumborum')?.fmaId).not.toBe('');
    expect(getStructure('left multifidus lumborum')?.originBonePatterns).toContain('sacrum');
    for (const name of ['latissimus dorsi', 'rectus abdominis', 'internal oblique', 'transversus abdominis', 'quadratus lumborum', 'temporalis', 'iliotibial tract']) {
      expect(getStructure(`left ${name}`)?.fmaId).not.toBe('');
    }
    expect(getStructure('left superficial part of masseter')?.fmaId).not.toBe('');
    expect(getStructure('left tensor fasciae latae')?.isTendon).toBe(false);
    for (const [mesh, nameZh, schematicId] of [
      ['left gemellus superior', '左上孖肌', 'hip_deep_rotators'],
      ['left gemellus inferior', '左下孖肌', 'hip_deep_rotators'],
      ['left tibialis posterior', '左胫骨后肌', 'calf_arch'],
      ['left calcaneal tendon', '左跟腱', 'calf_arch'],
    ] as const) {
      expect(getStructure(mesh)).toMatchObject({ nameZh, schematicId, curated: true });
    }
  });

  it('connects sacral origins and assigns schematic IDs to Tier-1 muscle groups', () => {
    expect(getStructure('lower part of left gluteus maximus')?.originBonePatterns).toEqual(['sacrum', 'coccyx']);
    for (const name of ['piriformis', 'spinalis thoracis', 'iliacus']) {
      expect(getStructure(`left ${name}`)?.originBonePatterns).toContain('sacrum');
    }
    const tierOne = [
      'pectoralis_major', 'deltoid', 'trapezius', 'latissimus_dorsi', 'rectus_abdominis',
      'gluteus_medius', 'gluteus_maximus', 'quadriceps', 'hamstrings', 'biceps_brachii',
      'triceps_brachii', 'serratus_anterior', 'hip_adductors', 'fibularis', 'pronators',
    ];
    expect(tierOne.every((group) => ANATOMY_CATALOG.filter((item) => item.groupKey === group).every((item) => Boolean(item.schematicId)))).toBe(true);
  });
});

describe('P0 Kinesiology data integrity (47 motions, 10 postures, 8 compensations)', () => {
  it('verifies every motion, posture pattern, and compensation case matches real GLB meshes', () => {
    expect(MOTION_LIBRARY.length).toBeGreaterThanOrEqual(45);
    expect(POSTURE_PATTERNS.length).toBe(10);
    expect(COMPENSATION_CASES.length).toBe(8);

    const audit = auditPatternCoverage();
    expect(audit.motionsWithZeroAgonists).toEqual([]);
    expect(audit.posturesWithZeroTight).toEqual([]);
    expect(audit.posturesWithZeroWeak).toEqual([]);
    expect(audit.compensationsWithZeroIntended).toEqual([]);
    expect(audit.compensationsWithZeroHijacker).toEqual([]);
  });

  it('provides 3D vector arrows on motions, postures, and compensation cases', () => {
    expect(MOTION_LIBRARY.every((m) => (m.arrows?.length ?? 0) > 0)).toBe(true);
    expect(POSTURE_PATTERNS.every((p) => p.arrows.length > 0)).toBe(true);
    expect(COMPENSATION_CASES.every((c) => c.idealArrows.length > 0 && c.compensationArrows.length > 0)).toBe(true);
  });

  it('supports bidirectional reverse lookup from muscle and symptom keywords', () => {
    const gluteMed = getStructure('anterior part of left gluteus medius')!;
    const links = getReverseLinksForStructure(gluteMed);
    expect(links.asAgonistMotions.some((m) => m.id === 'hip-abduction')).toBe(true);
    expect(links.asWeakPostures.some((p) => p.id === 'knee-valgus-hip-ir')).toBe(true);
    expect(links.asIntendedCompensations.some((c) => c.id === 'hip-abduction-tfl-hijack')).toBe(true);

    const symptomHits = searchAllAnatomy('骨盆前倾');
    expect(symptomHits.postures.some((p) => p.id === 'anterior-pelvic-tilt')).toBe(true);

    const tflHits = searchAllAnatomy('TFL代偿');
    expect(tflHits.compensations.some((c) => c.id === 'hip-abduction-tfl-hijack')).toBe(true);
  });
});
