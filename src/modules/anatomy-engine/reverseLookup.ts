import type {
  CompensationCase,
  MotionEntry,
  PosturePattern,
  StructureRecord,
} from './types';
import { ANATOMY_CATALOG, matchMeshesByPatterns } from './catalog';
import { MOTION_LIBRARY } from './data/motions';
import { POSTURE_PATTERNS } from './data/posturePatterns';
import { COMPENSATION_CASES } from './data/compensationCases';

export interface StructureReverseLinks {
  asAgonistMotions: MotionEntry[];
  asSynergistMotions: MotionEntry[];
  asTightPostures: PosturePattern[];
  asWeakPostures: PosturePattern[];
  asIntendedCompensations: CompensationCase[];
  asHijackerCompensations: CompensationCase[];
}

function matchesAnyPattern(meshName: string, patterns: string[]): boolean {
  const lower = meshName.toLowerCase();
  const baseNoSide = lower.replace(/\b(left|right)\b/g, '').replace(/\s+/g, ' ').trim();
  return patterns.some((p) => {
    const pl = p.toLowerCase();
    const hasLeft = /\bleft\b/i.test(pl);
    const hasRight = /\bright\b/i.test(pl);
    if (hasLeft || hasRight) {
      if (hasLeft && !/\bleft\b/i.test(lower)) return false;
      if (hasRight && !/\bright\b/i.test(lower)) return false;
      return lower.includes(pl);
    }
    const pNoSide = pl.replace(/\b(left|right)\b/g, '').replace(/\s+/g, ' ').trim();
    return lower.includes(pl) || (pNoSide.length >= 5 && baseNoSide.includes(pNoSide));
  });
}

/**
 * Bidirectional reverse lookup from any selected 3D muscle or bone to:
 * - Joint Motions (Agonist vs Synergist)
 * - Posture Imbalance Patterns (Tight vs Weak)
 * - Compensation Cases (Intended vs Hijacker)
 */
export function getReverseLinksForStructure(rec: StructureRecord): StructureReverseLinks {
  const name = rec.meshName;
  if (rec.kind === 'bone') {
    return {
      asAgonistMotions: MOTION_LIBRARY.filter((m) => matchesAnyPattern(name, m.bonePatterns)),
      asSynergistMotions: [],
      asTightPostures: POSTURE_PATTERNS.filter((p) => matchesAnyPattern(name, p.stressedBonePatterns)),
      asWeakPostures: [],
      asIntendedCompensations: COMPENSATION_CASES.filter((c) =>
        matchesAnyPattern(name, c.overloadedBonePatterns),
      ),
      asHijackerCompensations: [],
    };
  }

  return {
    asAgonistMotions: MOTION_LIBRARY.filter((m) => matchesAnyPattern(name, m.agonistPatterns)),
    asSynergistMotions: MOTION_LIBRARY.filter(
      (m) =>
        !matchesAnyPattern(name, m.agonistPatterns) &&
        matchesAnyPattern(name, m.synergistPatterns),
    ),
    asTightPostures: POSTURE_PATTERNS.filter((p) => matchesAnyPattern(name, p.tightPatterns)),
    asWeakPostures: POSTURE_PATTERNS.filter(
      (p) => !matchesAnyPattern(name, p.tightPatterns) && matchesAnyPattern(name, p.weakPatterns),
    ),
    asIntendedCompensations: COMPENSATION_CASES.filter((c) =>
      matchesAnyPattern(name, c.intendedPatterns),
    ),
    asHijackerCompensations: COMPENSATION_CASES.filter((c) =>
      matchesAnyPattern(name, c.hijackerPatterns),
    ),
  };
}

export interface UnifiedSearchResults {
  postures: PosturePattern[];
  compensations: CompensationCase[];
  motions: MotionEntry[];
  structures: StructureRecord[];
}

/**
 * Unified reverse-lookup search across symptom keywords, posture patterns,
 * compensation cases, joint motions, and all 668 anatomical structures.
 */
export function searchAllAnatomy(rawQuery: string): UnifiedSearchResults {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return { postures: [], compensations: [], motions: [], structures: [] };
  }

  const postures = POSTURE_PATTERNS.filter(
    (p) =>
      p.titleZh.toLowerCase().includes(q) ||
      p.titleEn.toLowerCase().includes(q) ||
      p.summaryZh.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q)) ||
      p.symptomKeywords.some((k) => k.toLowerCase().includes(q)),
  ).slice(0, 6);

  const compensations = COMPENSATION_CASES.filter(
    (c) =>
      c.titleZh.toLowerCase().includes(q) ||
      c.titleEn.toLowerCase().includes(q) ||
      c.triggerAction.toLowerCase().includes(q) ||
      c.summaryZh.toLowerCase().includes(q) ||
      c.symptomKeywords.some((k) => k.toLowerCase().includes(q)),
  ).slice(0, 6);

  const motions = MOTION_LIBRARY.filter(
    (m) =>
      m.titleZh.toLowerCase().includes(q) ||
      m.titleEn.toLowerCase().includes(q) ||
      m.titleJa.toLowerCase().includes(q) ||
      m.summaryZh.toLowerCase().includes(q) ||
      (m.keywords?.some((k) => k.toLowerCase().includes(q)) ?? false),
  ).slice(0, 8);

  const structures = ANATOMY_CATALOG.filter(
    (s) =>
      s.nameZh.toLowerCase().includes(q) ||
      s.nameEn.toLowerCase().includes(q) ||
      s.nameJa.toLowerCase().includes(q) ||
      s.fmaId.toLowerCase().includes(q) ||
      (s.actionsText?.toLowerCase().includes(q) ?? false) ||
      (s.studyNote?.toLowerCase().includes(q) ?? false),
  )
    .sort((a, b) => Number(b.curated) - Number(a.curated))
    .slice(0, 10);

  return { postures, compensations, motions, structures };
}

/** Utility for tests & diagnostics: verify every pattern resolves to real GLB meshes */
export function auditPatternCoverage(): {
  motionsWithZeroAgonists: string[];
  posturesWithZeroTight: string[];
  posturesWithZeroWeak: string[];
  compensationsWithZeroIntended: string[];
  compensationsWithZeroHijacker: string[];
} {
  const motionsWithZeroAgonists = MOTION_LIBRARY.filter(
    (m) => matchMeshesByPatterns(m.agonistPatterns, 'muscle').length === 0,
  ).map((m) => m.id);

  const posturesWithZeroTight = POSTURE_PATTERNS.filter(
    (p) => matchMeshesByPatterns(p.tightPatterns, 'muscle').length === 0,
  ).map((p) => p.id);

  const posturesWithZeroWeak = POSTURE_PATTERNS.filter(
    (p) => matchMeshesByPatterns(p.weakPatterns, 'muscle').length === 0,
  ).map((p) => p.id);

  const compensationsWithZeroIntended = COMPENSATION_CASES.filter(
    (c) => matchMeshesByPatterns(c.intendedPatterns, 'muscle').length === 0,
  ).map((c) => c.id);

  const compensationsWithZeroHijacker = COMPENSATION_CASES.filter(
    (c) => matchMeshesByPatterns(c.hijackerPatterns, 'muscle').length === 0,
  ).map((c) => c.id);

  return {
    motionsWithZeroAgonists,
    posturesWithZeroTight,
    posturesWithZeroWeak,
    compensationsWithZeroIntended,
    compensationsWithZeroHijacker,
  };
}
