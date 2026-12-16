import * as THREE from 'three';
import type { StructureRecord } from './types';

/** Names ending in a Blender-style numeric suffix are duplicate source meshes. */
export function isDuplicateMeshName(name: string): boolean {
  return /\(\d+\)$/.test(name.trim());
}

export const MINERAL_PALETTE = {
  bengara: '#C26F61',
  ainezumi: '#6B849E',
  yanagi: '#76937A',
  karecha: '#B89362',
  shion: '#8B7A96',
  tohaku: '#B87A72',
  asagi: '#6C9292',
  choji: '#9C836B',
  tendon: '#F2ECE0',
} as const;

export interface PhysicalSplitDefinition {
  sourceMeshName: string;
  meshName: string;
  axis: 'y' | 'z';
  min: number;
  max: number;
  colorHex: string;
  bundleLabelZh: string;
  bundleOrder: number;
}

interface SplitTemplate {
  muscle: string;
  axis: 'y' | 'z';
  parts: Array<{
    prefix: string;
    min: number;
    max: number;
    colorHex: string;
    bundleLabelZh: string;
  }>;
}

const PHYSICAL_SPLIT_TEMPLATES: SplitTemplate[] = [
  {
    muscle: 'gluteus medius',
    axis: 'y',
    parts: [
      { prefix: 'anterior part of', min: 0, max: 0.36, colorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '前束（内旋/屈髋）' },
      { prefix: 'middle part of', min: 0.36, max: 0.67, colorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '中束（纯外展）' },
      { prefix: 'posterior part of', min: 0.67, max: 1, colorHex: MINERAL_PALETTE.yanagi, bundleLabelZh: '后束（外旋/稳盆）' },
    ],
  },
  {
    muscle: 'gluteus maximus',
    axis: 'z',
    parts: [
      { prefix: 'upper part of', min: 0.52, max: 1, colorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '上束（入髂胫束/外展）' },
      { prefix: 'lower part of', min: 0, max: 0.52, colorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '下束（入臀肌粗隆/伸髋）' },
    ],
  },
  {
    muscle: 'latissimus dorsi',
    axis: 'z',
    parts: [
      { prefix: 'upper thoracic part of', min: 0.67, max: 1, colorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '上横部（胸椎段）' },
      { prefix: 'lateral costal part of', min: 0.34, max: 0.67, colorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '外侧肋部' },
      { prefix: 'lower thoracolumbar part of', min: 0, max: 0.34, colorHex: MINERAL_PALETTE.yanagi, bundleLabelZh: '下胸腰部' },
    ],
  },
  {
    muscle: 'serratus anterior',
    axis: 'z',
    parts: [
      { prefix: 'upper part of', min: 0.68, max: 1, colorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '上段' },
      { prefix: 'middle part of', min: 0.36, max: 0.68, colorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '中段' },
      { prefix: 'lower part of', min: 0, max: 0.36, colorHex: MINERAL_PALETTE.yanagi, bundleLabelZh: '下段（上回旋主力）' },
    ],
  },
];

export function getPhysicalSplitDefinitions(sourceMeshName: string): PhysicalSplitDefinition[] {
  const normalized = sourceMeshName.trim().toLowerCase().replace(/_/g, ' ');
  const match = /^(left|right) (.+)$/.exec(normalized);
  if (!match) return [];
  const [, side, muscle] = match;
  const template = PHYSICAL_SPLIT_TEMPLATES.find((item) => item.muscle === muscle);
  if (!template) return [];
  return template.parts.map((part, index) => ({
    sourceMeshName: `${side} ${muscle}`,
    meshName: `${part.prefix} ${side} ${muscle}`,
    axis: template.axis,
    min: part.min,
    max: part.max,
    colorHex: part.colorHex,
    bundleLabelZh: part.bundleLabelZh,
    bundleOrder: index,
  }));
}

export interface SplitShaderSpec {
  sourceMeshName: string;
  axis: 'y' | 'z';
  bundles: PhysicalSplitDefinition[];
  cuts: [number, number];
}

export function getSplitShaderSpec(sourceMeshName: string): SplitShaderSpec | null {
  const definitions = getPhysicalSplitDefinitions(sourceMeshName);
  if (definitions.length === 0) return null;
  const bundles = [...definitions].sort((a, b) => a.min - b.min);
  const cuts: [number, number] =
    bundles.length >= 3 ? [bundles[0].max, bundles[1].max] : [bundles[0].max, 2.0];
  return {
    sourceMeshName: bundles[0].sourceMeshName,
    axis: bundles[0].axis,
    bundles,
    cuts,
  };
}

export function resolveSplitBundleAtLocalPoint(
  sourceMeshName: string,
  localPoint: THREE.Vector3,
  bbox: THREE.Box3,
): string | null {
  const spec = getSplitShaderSpec(sourceMeshName);
  if (!spec) return null;
  const minVal = bbox.min[spec.axis];
  const maxVal = bbox.max[spec.axis];
  const span = maxVal - minVal;
  const rawT = span > 0 ? (localPoint[spec.axis] - minVal) / span : 0;
  const t = Math.min(1, Math.max(0, rawT));
  if (t < spec.cuts[0]) return spec.bundles[0].meshName;
  if (t < spec.cuts[1]) return spec.bundles[1].meshName;
  return spec.bundles[spec.bundles.length - 1].meshName;
}

/**
 * Split triangles by their centroids in the raw GLB coordinate system.
 * The returned geometries are deliberately non-indexed so no triangle can straddle two bundles.
 */
export function splitMonolithicMuscleGeometry(
  geometry: THREE.BufferGeometry,
  sourceMeshName: string,
): Map<string, THREE.BufferGeometry> {
  const definitions = getPhysicalSplitDefinitions(sourceMeshName);
  const output = new Map<string, THREE.BufferGeometry>();
  const position = geometry.getAttribute('position');
  if (!position || definitions.length === 0) return output;

  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const positions = nonIndexed.getAttribute('position');
  const axis = definitions[0].axis;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < positions.count; i += 1) {
    const value = positions.getComponent(i, axis === 'y' ? 1 : 2);
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  const range = max - min;
  const vertices = definitions.map(() => [] as number[]);

  for (let i = 0; i + 2 < positions.count; i += 3) {
    const centroid =
      (positions.getComponent(i, axis === 'y' ? 1 : 2) +
        positions.getComponent(i + 1, axis === 'y' ? 1 : 2) +
        positions.getComponent(i + 2, axis === 'y' ? 1 : 2)) /
      3;
    const t = range > 0 ? (centroid - min) / range : 0;
    let partIndex = definitions.findIndex((part) => t >= part.min && (t < part.max || (part.max === 1 && t <= 1)));
    if (partIndex < 0) partIndex = t < definitions[0].min ? 0 : definitions.length - 1;
    for (let corner = 0; corner < 3; corner += 1) {
      vertices[partIndex].push(
        positions.getX(i + corner),
        positions.getY(i + corner),
        positions.getZ(i + corner),
      );
    }
  }

  definitions.forEach((definition, index) => {
    if (vertices[index].length === 0) return;
    const part = new THREE.BufferGeometry();
    part.setAttribute('position', new THREE.Float32BufferAttribute(vertices[index], 3));
    part.computeVertexNormals();
    part.computeBoundingBox();
    part.computeBoundingSphere();
    output.set(definition.meshName, part);
  });
  nonIndexed.dispose();
  return output;
}

type SubregionKind =
  | 'rectus_abdominis'
  | 'external_oblique'
  | 'internal_oblique'
  | 'transversus_abdominis'
  | 'adductor_magnus'
  | 'vastus_medialis'
  | 'sternocleidomastoid'
  | 'quadratus_lumborum'
  | 'temporalis'
  | 'subscapularis'
  | 'gluteus_minimus'
  | 'pectoralis_minor';

const SUBREGION_RULES: Array<[RegExp, SubregionKind]> = [
  [/rectus abdominis/i, 'rectus_abdominis'],
  [/external oblique/i, 'external_oblique'],
  [/internal oblique/i, 'internal_oblique'],
  [/transversus abdominis/i, 'transversus_abdominis'],
  [/adductor magnus/i, 'adductor_magnus'],
  [/vastus medialis/i, 'vastus_medialis'],
  [/sternocleidomastoid/i, 'sternocleidomastoid'],
  [/quadratus lumborum/i, 'quadratus_lumborum'],
  [/temporalis/i, 'temporalis'],
  [/subscapularis/i, 'subscapularis'],
  [/gluteus minimus/i, 'gluteus_minimus'],
  [/pectoralis minor/i, 'pectoralis_minor'],
];

const SUBREGION_LEGENDS: Record<SubregionKind, Array<{ labelZh: string; colorHex: string }>> = {
  rectus_abdominis: [
    { labelZh: '腹直肌节段', colorHex: MINERAL_PALETTE.bengara },
    { labelZh: '腱划', colorHex: MINERAL_PALETTE.tendon },
  ],
  external_oblique: [
    { labelZh: '外侧肌腹', colorHex: MINERAL_PALETTE.karecha },
    { labelZh: '内侧腱膜', colorHex: MINERAL_PALETTE.tendon },
  ],
  internal_oblique: [
    { labelZh: '外侧肌腹', colorHex: MINERAL_PALETTE.yanagi },
    { labelZh: '内侧腱膜', colorHex: MINERAL_PALETTE.tendon },
  ],
  transversus_abdominis: [
    { labelZh: '外侧肌腹', colorHex: MINERAL_PALETTE.asagi },
    { labelZh: '内侧腱膜', colorHex: MINERAL_PALETTE.tendon },
  ],
  adductor_magnus: [
    { labelZh: '前侧内收部', colorHex: MINERAL_PALETTE.bengara },
    { labelZh: '后侧腘绳伸髋部', colorHex: MINERAL_PALETTE.ainezumi },
  ],
  vastus_medialis: [
    { labelZh: '上部长纤维（VML）', colorHex: MINERAL_PALETTE.ainezumi },
    { labelZh: '下部斜纤维（VMO）', colorHex: MINERAL_PALETTE.bengara },
  ],
  sternocleidomastoid: [
    { labelZh: '内侧前方胸骨头', colorHex: MINERAL_PALETTE.bengara },
    { labelZh: '外侧后方锁骨头', colorHex: MINERAL_PALETTE.ainezumi },
  ],
  quadratus_lumborum: [
    { labelZh: '髂肋束', colorHex: MINERAL_PALETTE.karecha },
    { labelZh: '腰肋束', colorHex: MINERAL_PALETTE.ainezumi },
    { labelZh: '近止点肌腱移行', colorHex: MINERAL_PALETTE.tendon },
  ],
  temporalis: [
    { labelZh: '前中提颌纤维', colorHex: MINERAL_PALETTE.bengara },
    { labelZh: '后侧后缩纤维', colorHex: MINERAL_PALETTE.yanagi },
    { labelZh: '冠突肌腱移行', colorHex: MINERAL_PALETTE.tendon },
  ],
  subscapularis: [
    { labelZh: '上部肌腹', colorHex: MINERAL_PALETTE.ainezumi },
    { labelZh: '下部肌腹', colorHex: MINERAL_PALETTE.shion },
    { labelZh: '肱骨止点肌腱移行', colorHex: MINERAL_PALETTE.tendon },
  ],
  gluteus_minimus: [
    { labelZh: '前部内旋纤维', colorHex: MINERAL_PALETTE.bengara },
    { labelZh: '后部稳定纤维', colorHex: MINERAL_PALETTE.shion },
    { labelZh: '大转子肌腱移行', colorHex: MINERAL_PALETTE.tendon },
  ],
  pectoralis_minor: [
    { labelZh: '肋骨起点肌腹', colorHex: MINERAL_PALETTE.karecha },
    { labelZh: '喙突方向汇聚束', colorHex: MINERAL_PALETTE.tohaku },
    { labelZh: '喙突止点肌腱移行', colorHex: MINERAL_PALETTE.tendon },
  ],
};

function getSubregionKind(canonicalName: string): SubregionKind | null {
  return SUBREGION_RULES.find(([pattern]) => pattern.test(canonicalName))?.[1] ?? null;
}

export function hasProceduralSubregions(canonicalName: string): boolean {
  return getSubregionKind(canonicalName) !== null;
}

export interface SubregionShaderSpec {
  kindCode: number;
  colors: [string, string, string];
}

const SUBREGION_SHADER_SPECS: Record<SubregionKind, SubregionShaderSpec> = {
  rectus_abdominis: {
    kindCode: 2,
    colors: [MINERAL_PALETTE.bengara, MINERAL_PALETTE.tendon, MINERAL_PALETTE.tendon],
  },
  external_oblique: {
    kindCode: 3,
    colors: [MINERAL_PALETTE.karecha, MINERAL_PALETTE.tendon, MINERAL_PALETTE.tendon],
  },
  internal_oblique: {
    kindCode: 3,
    colors: [MINERAL_PALETTE.yanagi, MINERAL_PALETTE.tendon, MINERAL_PALETTE.tendon],
  },
  transversus_abdominis: {
    kindCode: 3,
    colors: [MINERAL_PALETTE.asagi, MINERAL_PALETTE.tendon, MINERAL_PALETTE.tendon],
  },
  adductor_magnus: {
    kindCode: 4,
    colors: [MINERAL_PALETTE.bengara, MINERAL_PALETTE.ainezumi, MINERAL_PALETTE.tendon],
  },
  vastus_medialis: {
    kindCode: 5,
    colors: [MINERAL_PALETTE.bengara, MINERAL_PALETTE.ainezumi, MINERAL_PALETTE.tendon],
  },
  sternocleidomastoid: {
    kindCode: 6,
    colors: [MINERAL_PALETTE.bengara, MINERAL_PALETTE.ainezumi, MINERAL_PALETTE.tendon],
  },
  quadratus_lumborum: {
    kindCode: 7,
    colors: [MINERAL_PALETTE.karecha, MINERAL_PALETTE.ainezumi, MINERAL_PALETTE.tendon],
  },
  temporalis: {
    kindCode: 8,
    colors: [MINERAL_PALETTE.bengara, MINERAL_PALETTE.yanagi, MINERAL_PALETTE.tendon],
  },
  subscapularis: {
    kindCode: 9,
    colors: [MINERAL_PALETTE.shion, MINERAL_PALETTE.ainezumi, MINERAL_PALETTE.tendon],
  },
  gluteus_minimus: {
    kindCode: 10,
    colors: [MINERAL_PALETTE.bengara, MINERAL_PALETTE.shion, MINERAL_PALETTE.tendon],
  },
  pectoralis_minor: {
    kindCode: 11,
    colors: [MINERAL_PALETTE.karecha, MINERAL_PALETTE.tohaku, MINERAL_PALETTE.tendon],
  },
};

export function getSubregionShaderSpec(canonicalName: string): SubregionShaderSpec | null {
  const kind = getSubregionKind(canonicalName);
  if (!kind) return null;
  const spec = SUBREGION_SHADER_SPECS[kind];
  return {
    kindCode: spec.kindCode,
    colors: [...spec.colors] as [string, string, string],
  };
}

export function getProceduralSubregionLegend(
  canonicalName: string,
): Array<{ labelZh: string; colorHex: string }> {
  const kind = getSubregionKind(canonicalName);
  return kind ? SUBREGION_LEGENDS[kind].map((entry) => ({ ...entry })) : [];
}

function normalized(value: number, min: number, max: number): number {
  return max > min ? (value - min) / (max - min) : 0;
}

/** Apply schematic, non-diagnostic functional subregion colors directly to mesh vertices. */
export function applyProceduralSubregionColors(
  geometry: THREE.BufferGeometry,
  canonicalName: string,
): boolean {
  const kind = getSubregionKind(canonicalName);
  const position = geometry.getAttribute('position');
  if (!kind || !position) return false;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box) return false;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  const aponeurosisBelly: Partial<Record<SubregionKind, string>> = {
    external_oblique: MINERAL_PALETTE.karecha,
    internal_oblique: MINERAL_PALETTE.yanagi,
    transversus_abdominis: MINERAL_PALETTE.asagi,
  };

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const tx = normalized(x, box.min.x, box.max.x);
    const ty = normalized(y, box.min.y, box.max.y);
    const tz = normalized(z, box.min.z, box.max.z);
    let hex: string = MINERAL_PALETTE.bengara;
    let modulation = 1;
    let seam = false;

    if (kind === 'rectus_abdominis') {
      hex = [0.34, 0.56, 0.77].some((band) => Math.abs(tz - band) <= 0.025)
        ? MINERAL_PALETTE.tendon
        : MINERAL_PALETTE.bengara;
      seam = [0.34, 0.56, 0.77].some((band) => Math.abs(Math.abs(tz - band) - 0.025) < 0.004);
    } else if (aponeurosisBelly[kind]) {
      const maxAbsX = Math.max(Math.abs(box.min.x), Math.abs(box.max.x));
      const medialRatio = maxAbsX > 0 ? Math.abs(x) / maxAbsX : 0;
      hex = medialRatio <= 0.3
        ? MINERAL_PALETTE.tendon
        : aponeurosisBelly[kind]!;
      seam = Math.abs(medialRatio - 0.3) < 0.01;
      modulation = 0.985 + 0.025 * (0.5 + 0.5 * Math.sin((tz * 9 + tx * 5) * Math.PI));
    } else if (kind === 'adductor_magnus') {
      hex = ty >= 0.52 ? MINERAL_PALETTE.ainezumi : MINERAL_PALETTE.bengara;
      seam = Math.abs(ty - 0.52) < 0.008;
    } else if (kind === 'vastus_medialis') {
      hex = tz >= 0.35 ? MINERAL_PALETTE.ainezumi : MINERAL_PALETTE.bengara;
      seam = Math.abs(tz - 0.35) < 0.008;
    } else if (kind === 'sternocleidomastoid') {
      const maxAbsX = Math.max(Math.abs(box.min.x), Math.abs(box.max.x));
      hex = maxAbsX > 0 && Math.abs(x) / maxAbsX <= 0.48 && ty <= 0.62
        ? MINERAL_PALETTE.bengara
        : MINERAL_PALETTE.ainezumi;
    } else if (kind === 'quadratus_lumborum') {
      hex = tz >= 0.93 ? MINERAL_PALETTE.tendon : tz >= 0.5 ? MINERAL_PALETTE.ainezumi : MINERAL_PALETTE.karecha;
      seam = Math.abs(tz - 0.5) < 0.008 || Math.abs(tz - 0.93) < 0.008;
    } else if (kind === 'temporalis') {
      hex = tz <= 0.1 ? MINERAL_PALETTE.tendon : ty >= 0.5 ? MINERAL_PALETTE.yanagi : MINERAL_PALETTE.bengara;
      seam = Math.abs(ty - 0.5) < 0.008 || Math.abs(tz - 0.1) < 0.008;
    } else if (kind === 'subscapularis') {
      hex = tx >= 0.9 ? MINERAL_PALETTE.tendon : tz >= 0.5 ? MINERAL_PALETTE.ainezumi : MINERAL_PALETTE.shion;
      seam = Math.abs(tx - 0.9) < 0.008 || Math.abs(tz - 0.5) < 0.008;
    } else if (kind === 'gluteus_minimus') {
      hex = tx >= 0.9 ? MINERAL_PALETTE.tendon : ty >= 0.5 ? MINERAL_PALETTE.shion : MINERAL_PALETTE.bengara;
      seam = Math.abs(tx - 0.9) < 0.008 || Math.abs(ty - 0.5) < 0.008;
    } else if (kind === 'pectoralis_minor') {
      hex = tz >= 0.9 ? MINERAL_PALETTE.tendon : tz >= 0.55 ? MINERAL_PALETTE.tohaku : MINERAL_PALETTE.karecha;
      seam = Math.abs(tz - 0.55) < 0.008 || Math.abs(tz - 0.9) < 0.008;
    }

    color.set(hex).multiplyScalar(seam ? modulation * 0.88 : modulation);
    const offset = i * 3;
    colors[offset] = color.r;
    colors[offset + 1] = color.g;
    colors[offset + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.getAttribute('color').needsUpdate = true;
  return true;
}

const HIGHLIGHT_GROUPS = new Set([
  'pectoralis_major',
  'trapezius',
  'deltoid',
  'triceps_brachii',
  'biceps_brachii',
  'quadriceps',
  'hamstrings',
  'gluteus_medius',
  'gluteus_maximus',
  'latissimus_dorsi',
  'serratus_anterior',
]);

export function getMultiBundleHighlightMap(
  catalog: StructureRecord[],
  record: StructureRecord,
  bilateralSync: boolean,
): Map<string, string> {
  const output = new Map<string, string>();
  if (!HIGHLIGHT_GROUPS.has(record.groupKey)) return output;
  const sourceMeshName = record.partitionSourceMesh ?? record.meshName;
  const match = /^(left|right) (.+)$/.exec(sourceMeshName.toLowerCase());
  const definitions = match ? getPhysicalSplitDefinitions(`${match[1]} ${match[2]}`) : [];
  const side = match ? match[1] : record.side;
  for (const item of catalog) {
    if (item.groupKey !== record.groupKey || item.kind !== 'muscle') continue;
    if (!bilateralSync && side !== 'midline' && item.side !== side) continue;
    if (item.bundleColorHex) output.set(item.meshName, item.bundleColorHex);
  }
  if (definitions.length > 0 && output.size === 0) {
    for (const definition of definitions) output.set(definition.meshName, definition.colorHex);
  }
  return output;
}
