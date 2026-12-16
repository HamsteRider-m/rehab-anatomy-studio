import { describe, expect, it } from 'vitest';
import {
  ANATOMY_CATALOG,
  BONE_COUNT,
  COMPENSATION_CASES,
  MOTION_LIBRARY,
  MUSCLE_COUNT,
  POSTURE_PATTERNS,
  auditPatternCoverage,
  getAttachmentBonesForMuscle,
  getMirrorMeshName,
  getReverseLinksForStructure,
  getStructure,
  resolveCanonicalMeshName,
  searchAllAnatomy,
} from '../src/modules/anatomy-engine';

describe('BodyExplorer 668-structure catalog & canonical mesh resolution', () => {
  it('loads all 467 muscles/tendons and 201 bones with FMA conceptIds', () => {
    expect(MUSCLE_COUNT).toBe(467);
    expect(BONE_COUNT).toBe(201);
    expect(ANATOMY_CATALOG.length).toBe(668);
    expect(ANATOMY_CATALOG.every((x) => x.conceptId.length > 0)).toBe(true);
  });

  it('resolves Three.js GLTFLoader underscore-sanitized names back to canonical names', () => {
    expect(resolveCanonicalMeshName('clavicular_part_of_right_pectoralis_major')).toBe(
      'clavicular part of right pectoralis major',
    );
    expect(resolveCanonicalMeshName('left_gluteus_medius')).toBe('left gluteus medius');
    expect(resolveCanonicalMeshName('body_of_sternum')).toBe('body of sternum');
  });

  it('supports bilateral mirroring and origin/insertion bone attachments', () => {
    expect(getMirrorMeshName('left piriformis')).toBe('right piriformis');
    expect(getMirrorMeshName('manubrium')).toBeNull();

    const pec = getStructure('clavicular part of right pectoralis major');
    expect(pec).not.toBeNull();
    const bones = getAttachmentBonesForMuscle(pec!, false);
    expect(bones.originBones).toContain('right clavicle');
    expect(bones.insertionBones).toContain('right humerus');
    expect(bones.originBones.some((b) => b.includes('eleventh rib'))).toBe(false);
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
    expect(COMPENSATION_CASES.every((c) => c.idealArrows.length > 0 && c.compensationArrows.length > 0)).toBe(
      true,
    );
  });

  it('supports bidirectional reverse lookup from muscle and symptom keywords', () => {
    const gluteMed = getStructure('left gluteus medius')!;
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
