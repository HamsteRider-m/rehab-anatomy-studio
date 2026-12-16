/**
 * Decoupled 3D Anatomy & Kinesiology Engine Contracts
 * Designed for standalone use and zero-refactor embedding into the Rehab Learning Site.
 */

export type LangCode = 'zh' | 'en' | 'ja';

export type RegionId =
  | 'head_neck'
  | 'torso_core'
  | 'shoulder_arm'
  | 'pelvis_hip'
  | 'thigh_knee'
  | 'leg_foot';

export type StructureKind = 'muscle' | 'bone';
export type DepthLayer = 'superficial' | 'deep' | 'bone';
export type SideCode = 'left' | 'right' | 'midline';

export type ColorMode = 'anatobase' | 'natural' | 'xray';
export type PoseMode = 'rest' | 'elevated';
export type LayerFilter = 'all' | 'deep' | 'bones_only';

export type SidebarTab =
  | 'anatomy'
  | 'motions'
  | 'posture'
  | 'compensation'
  | 'dictionary'
  | 'quiz'
  | 'saved';

export interface CameraTargetSpec {
  position: [number, number, number];
  target: [number, number, number];
}

export interface VectorArrowSpec {
  id: string;
  kind: 'arc' | 'linear';
  /** Anchor point in normalized standing meters (stature = 1.72m, feet y = 0, facing +Z) */
  origin: [number, number, number];
  /** For 'linear': end point; for 'arc': unit rotation axis [ax, ay, az] */
  axisOrEnd: [number, number, number];
  /** For 'arc': start radial vector (length = radius in meters) */
  startRadial?: [number, number, number];
  /** For 'arc': sweep angle in degrees (positive = right-hand rule around axis) */
  sweepDeg?: number;
  /** Semantic color role */
  tone: 'primary' | 'accent' | 'warning';
  label?: string;
}

export interface StructureRecord {
  meshName: string;
  kind: StructureKind;
  /** Standard ontology anchor (FMA) for future cross-atlas integration */
  conceptId: string;
  fmaId: string;
  bpId: string;
  isTendon: boolean;
  side: SideCode;
  region: RegionId;
  layer: DepthLayer;
  nameZh: string;
  nameEn: string;
  nameJa: string;
  groupKey: string;
  curated: boolean;
  originText?: string;
  insertionText?: string;
  originBonePatterns?: string[];
  insertionBonePatterns?: string[];
  actionsText?: string;
  innervation?: string;
  studyNote?: string;
  bundleColorHex?: string;
  bundleLabelZh?: string;
  bundleOrder?: number;
  partitionSourceMesh?: string;
  schematicId?: string;
  stretchCue?: string;
  clinicalNote?: string;
  camera?: CameraTargetSpec;
}

export type JointGroupId =
  | 'head_jaw_neck'
  | 'scapula'
  | 'shoulder'
  | 'elbow_forearm'
  | 'wrist_hand'
  | 'trunk_spine'
  | 'pelvis'
  | 'hip'
  | 'knee'
  | 'ankle_foot';

export interface MotionEntry {
  id: string;
  jointGroup: JointGroupId;
  titleZh: string;
  titleEn: string;
  titleJa: string;
  planeText: string;
  romText: string;
  summaryZh: string;
  summaryEn: string;
  agonistPatterns: string[];
  synergistPatterns: string[];
  antagonistPatterns: string[];
  bonePatterns: string[];
  camera: CameraTargetSpec;
  recommendedLayer?: LayerFilter;
  arrows?: VectorArrowSpec[];
  keywords?: string[];
}

export interface PosturePattern {
  id: string;
  titleZh: string;
  titleEn: string;
  region: RegionId;
  tags: string[];
  summaryZh: string;
  /** Tight / Overactive / Shortened muscles -> Point Red (#bb5d5d) */
  tightPatterns: string[];
  /** Weak / Inhibited / Lengthened muscles -> Sub-Point Blue (#5d7dbb) */
  weakPatterns: string[];
  /** Stressed or misaligned bones/joints -> Amber (#c9a55d) */
  stressedBonePatterns: string[];
  releaseCue: string;
  activateCue: string;
  safetyNote?: string;
  camera: CameraTargetSpec;
  recommendedLayer?: LayerFilter;
  arrows: VectorArrowSpec[];
  symptomKeywords: string[];
}

export interface CompensationCase {
  id: string;
  titleZh: string;
  titleEn: string;
  region: RegionId;
  triggerAction: string;
  summaryZh: string;
  /** Intended prime movers that SHOULD fire (shown in Ideal mode as Red) */
  intendedPatterns: string[];
  /** Supporting stabilizers (shown in Ideal mode as Blue) */
  stabilizerPatterns: string[];
  /** Hijacking compensator muscles (shown in Compensation mode as Amber/Warning) */
  hijackerPatterns: string[];
  /** Overloaded bones/joints in compensation mode */
  overloadedBonePatterns: string[];
  idealMechanism: string;
  compensationMechanism: string;
  correctionCues: string[];
  safetyNote?: string;
  camera: CameraTargetSpec;
  recommendedLayer?: LayerFilter;
  idealArrows: VectorArrowSpec[];
  compensationArrows: VectorArrowSpec[];
  symptomKeywords: string[];
}

export interface HighlightSet {
  primaryMuscles: Set<string>;
  subMuscles: Set<string>;
  antagonistMuscles: Set<string>;
  primaryBones: Set<string>;
  subBones: Set<string>;
  warningBones: Set<string>;
  bundleColors?: Map<string, string>;
  selectedBundleMesh?: string | null;
}

export interface LegendSpec {
  primaryLabel: string;
  subLabel: string;
  warningLabel?: string;
}

export interface SavedState {
  bookmarks: string[];
  notes: Record<string, string>;
  quizCorrect: number;
  quizTotal: number;
}
