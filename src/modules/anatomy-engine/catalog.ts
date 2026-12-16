import rawMuscles from '../../data/raw/mesh_mapping.json';
import rawBones from '../../data/raw/bone_mapping.json';
import type {
  CameraTargetSpec,
  RegionId,
  SideCode,
  StructureRecord,
} from './types';
import { getPhysicalSplitDefinitions, isDuplicateMeshName, MINERAL_PALETTE } from './musclePartitioning';

interface RawMuscleJson {
  name: string;
  originalName?: string;
  fmaId: string;
  bpId: string;
  isTendon?: boolean;
  source?: string;
}

interface RawBoneJson {
  name: string;
  originalName?: string;
  fmaId: string;
  bpId: string;
}

interface CuratedMuscleProfile {
  match: RegExp;
  groupKey: string;
  nameZh: string;
  nameJa: string;
  region: RegionId;
  layer: 'superficial' | 'deep';
  originText: string;
  insertionText: string;
  originBonePatterns: string[];
  insertionBonePatterns: string[];
  actionsText: string;
  innervation: string;
  studyNote: string;
  bundleColorHex?: string;
  bundleLabelZh?: string;
  bundleOrder?: number;
  schematicId?: string;
  fmaId?: string;
  isTendon?: boolean;
  useFullNameZh?: boolean;
  camera?: CameraTargetSpec;
}

export const REGION_META: Record<
  RegionId,
  { zh: string; en: string; ja: string; camera: CameraTargetSpec }
> = {
  head_neck: {
    zh: '头颈与颌面',
    en: 'Head & Neck',
    ja: '頭頸部',
    camera: { position: [0.36, 1.56, 0.56], target: [0, 1.52, 0] },
  },
  torso_core: {
    zh: '躯干与核心',
    en: 'Torso & Core',
    ja: '体幹・胸部・背部',
    camera: { position: [0.22, 1.24, 0.92], target: [0, 1.18, 0] },
  },
  shoulder_arm: {
    zh: '肩部与上肢',
    en: 'Shoulder & Upper Limb',
    ja: '肩・上肢',
    camera: { position: [0.68, 1.32, 0.88], target: [0.16, 1.22, 0] },
  },
  pelvis_hip: {
    zh: '骨盆与髋关节',
    en: 'Pelvis & Hip',
    ja: '骨盤・股関節',
    camera: { position: [0.58, 0.96, 0.82], target: [0, 0.86, 0] },
  },
  thigh_knee: {
    zh: '大腿与膝关节',
    en: 'Thigh & Knee',
    ja: '大腿・膝',
    camera: { position: [0.45, 0.68, 0.96], target: [0, 0.62, 0] },
  },
  leg_foot: {
    zh: '小腿与踝足',
    en: 'Lower Leg & Foot',
    ja: '下腿・足部',
    camera: { position: [0.46, 0.34, 0.88], target: [0, 0.28, 0] },
  },
};

const CURATED_MUSCLE_PROFILES: CuratedMuscleProfile[] = [
  {
    match: /sternocleidomastoid/i,
    groupKey: 'sternocleidomastoid',
    schematicId: 'sternocleidomastoid',
    nameZh: '胸锁乳突肌',
    nameJa: '胸鎖乳突筋',
    region: 'head_neck',
    layer: 'superficial',
    originText: '胸骨柄前表面、锁骨内侧 1/3 上缘',
    insertionText: '颞骨乳突外侧面、枕骨上项线外侧部',
    originBonePatterns: ['manubrium', 'clavicle'],
    insertionBonePatterns: ['temporal bone', 'occipital bone'],
    actionsText: '单侧收缩：同侧侧屈、对侧回旋；双侧收缩：屈颈、辅助深吸气',
    innervation: '副神经（CN XI）及 C2–C3 脊神经前支',
    studyNote: '头颈部最具标志性的表面轮廓肌；AnatoBase 颈部侧屈与回旋图版的核心主角肌。',
    camera: { position: [0.34, 1.54, 0.52], target: [0, 1.5, 0.02] },
  },
  {
    match: /masseter/i,
    groupKey: 'masseter',
    schematicId: 'masseter',
    fmaId: 'FMA49049',
    nameZh: '咬肌',
    nameJa: '咬筋',
    region: 'head_neck',
    layer: 'superficial',
    originText: '颧弓下缘及内侧面（分浅部与深部）',
    insertionText: '下颌角外侧面及下颌支下半部（咬肌粗隆）',
    originBonePatterns: ['zygomatic bone', 'temporal bone'],
    insertionBonePatterns: ['mandible'],
    actionsText: '强力上提下颌骨（闭口咀嚼），浅部辅助下颌前伸',
    innervation: '三叉神经下颌支（CN V3）咬肌神经',
    studyNote: 'BodyExplorer 精确区分了左右咬肌浅部与深部，可直接对照颞下颌关节咬合力学。',
    camera: { position: [0.36, 1.58, 0.34], target: [0, 1.57, 0.04] },
  },
  {
    match: /temporalis/i,
    groupKey: 'temporalis',
    schematicId: 'temporalis',
    fmaId: 'FMA49006',
    nameZh: '颞肌',
    nameJa: '側頭筋',
    region: 'head_neck',
    layer: 'deep',
    originText: '颞窝骨面（顶骨、颞骨、额骨、蝶骨大翼）及颞筋膜深面',
    insertionText: '下颌骨冠突尖端与内侧面、下颌支前缘',
    originBonePatterns: ['temporal bone', 'parietal bone'],
    insertionBonePatterns: ['mandible'],
    actionsText: '上提下颌骨（前中束），后拉下颌骨（后束）',
    innervation: '三叉神经下颌支（CN V3）颞深神经',
    studyNote: '扇形肌纤维走向决定其前部垂直提颌、后部水平后缩下颌的双重力学方向。',
    camera: { position: [0.38, 1.62, 0.28], target: [0, 1.6, 0.02] },
  },
  {
    match: /scalenus/i,
    groupKey: 'scalenus',
    nameZh: '斜角肌群',
    nameJa: '斜角筋',
    region: 'head_neck',
    layer: 'deep',
    originText: '颈椎 C2–C7 横突前/后结节',
    insertionText: '第 1 肋骨斜角肌结节（前/中斜角肌）及第 2 肋骨外侧面（后斜角肌）',
    originBonePatterns: ['cervical vertebra'],
    insertionBonePatterns: ['first rib', 'second rib'],
    actionsText: '同侧侧屈颈椎、辅助屈颈，固定颈椎时上提第 1–2 肋辅助吸气',
    innervation: '颈神经前支（C3–C8）',
    studyNote: '位于胸锁乳突肌深层，是颈部侧屈的重要深层协同肌；切换「仅深层」可清晰观察。',
  },
  {
    match: /splenius/i,
    groupKey: 'splenius',
    nameZh: '夹肌（头/颈夹肌）',
    nameJa: '板状筋',
    region: 'head_neck',
    layer: 'deep',
    originText: '项韧带及 C7–T6 棘突',
    insertionText: '颞骨乳突、枕骨上项线外侧（头夹肌）及 C1–C3 横突（颈夹肌）',
    originBonePatterns: ['thoracic vertebra', 'seventh cervical vertebra'],
    insertionBonePatterns: ['temporal bone', 'occipital bone', 'atlas', 'axis'],
    actionsText: '双侧收缩后伸头颈；单侧收缩使头颈向同侧侧屈并向同侧回旋',
    innervation: '颈神经后支（C3–C8）',
    studyNote: '在颈部回旋时与对侧胸锁乳突肌形成力学偶联，共同完成精准转向。',
  },
  {
    match: /clavicular part of (left|right) pectoralis major/i,
    groupKey: 'pectoralis_major',
    schematicId: 'pectoralis_major',
    nameZh: '胸大肌（锁骨部）',
    nameJa: '大胸筋（鎖骨部）',
    region: 'torso_core',
    layer: 'superficial',
    originText: '锁骨内侧半前缘',
    insertionText: '肱骨大结节嵴（结节间沟外侧唇）',
    originBonePatterns: ['clavicle'],
    insertionBonePatterns: ['humerus'],
    actionsText: '肩关节前屈、水平内收与内旋',
    innervation: '胸外侧神经（C5–C7）',
    studyNote: '锁骨部仅起于锁骨，纤维斜向外下汇入胸大肌腱。',
    bundleColorHex: MINERAL_PALETTE.bengara,
    bundleLabelZh: '锁骨部',
    bundleOrder: 0,
    camera: { position: [0.24, 1.32, 0.78], target: [0, 1.28, 0.04] },
  },
  {
    match: /sternocostal part of (left|right) pectoralis major/i,
    groupKey: 'pectoralis_major',
    schematicId: 'pectoralis_major',
    nameZh: '胸大肌（胸肋部）',
    nameJa: '大胸筋（胸肋部）',
    region: 'torso_core',
    layer: 'superficial',
    originText: '胸骨柄与胸骨体前面、第 1–6 肋软骨',
    insertionText: '肱骨大结节嵴（结节间沟外侧唇）',
    originBonePatterns: ['body of sternum', 'manubrium', 'first rib', 'second rib', 'third rib', 'fourth rib', 'fifth rib', 'sixth rib'],
    insertionBonePatterns: ['humerus'],
    actionsText: '肩关节内收、水平内收与内旋，并从屈曲位辅助伸展',
    innervation: '胸外侧神经（C5–C7）与胸内侧神经（C8–T1）',
    studyNote: '胸肋部构成胸大肌主要肌腹，起于胸骨与上六肋软骨。',
    bundleColorHex: MINERAL_PALETTE.ainezumi,
    bundleLabelZh: '胸肋部',
    bundleOrder: 1,
    camera: { position: [0.24, 1.32, 0.78], target: [0, 1.28, 0.04] },
  },
  {
    match: /abdominal part of (left|right) pectoralis major/i,
    groupKey: 'pectoralis_major',
    schematicId: 'pectoralis_major',
    nameZh: '胸大肌（腹部）',
    nameJa: '大胸筋（腹部）',
    region: 'torso_core',
    layer: 'superficial',
    originText: '第 5–7 肋软骨邻近的腹直肌鞘前层',
    insertionText: '肱骨大结节嵴（结节间沟外侧唇）',
    originBonePatterns: ['fifth rib', 'sixth rib', 'seventh rib'],
    insertionBonePatterns: ['humerus'],
    actionsText: '辅助肩关节内收、内旋，并从屈曲位伸展肩关节',
    innervation: '胸内侧神经（C8–T1）',
    studyNote: '最下方的腹部分束，以第 5–7 肋区为骨性定位。',
    bundleColorHex: MINERAL_PALETTE.yanagi,
    bundleLabelZh: '腹部',
    bundleOrder: 2,
    camera: { position: [0.24, 1.32, 0.78], target: [0, 1.28, 0.04] },
  },
  {
    match: /pectoralis minor/i,
    groupKey: 'pectoralis_minor',
    schematicId: 'pectoralis_minor',
    nameZh: '胸小肌',
    nameJa: '小胸筋',
    region: 'torso_core',
    layer: 'deep',
    originText: '第 3–5 肋骨前外侧面',
    insertionText: '肩胛骨喙突内侧缘',
    originBonePatterns: ['third rib', 'fourth rib', 'fifth rib'],
    insertionBonePatterns: ['scapula'],
    actionsText: '前引、下压并前倾肩胛骨；固定肩胛时提肋助吸气',
    innervation: '胸内侧神经（C8–T1）',
    studyNote: '位于胸大肌深面，紧张过短常导致圆肩与肩胛骨前倾。',
  },
  {
    match: /clavicular part of (left|right) deltoid/i,
    groupKey: 'deltoid',
    schematicId: 'deltoid',
    nameZh: '三角肌（锁骨前束）',
    nameJa: '三角筋（鎖骨部）',
    region: 'shoulder_arm', layer: 'superficial',
    originText: '锁骨外侧 1/3 前缘', insertionText: '肱骨三角肌粗隆',
    originBonePatterns: ['clavicle'], insertionBonePatterns: ['humerus'],
    actionsText: '肩关节前屈、内旋并辅助水平内收', innervation: '腋神经（C5–C6）',
    studyNote: '前束仅以锁骨为起点。', bundleColorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '前束', bundleOrder: 0,
    camera: { position: [0.58, 1.36, 0.62], target: [0.16, 1.32, 0] },
  },
  {
    match: /acromial part of (left|right) deltoid/i,
    groupKey: 'deltoid', schematicId: 'deltoid',
    nameZh: '三角肌（肩峰中束）', nameJa: '三角筋（肩峰部）',
    region: 'shoulder_arm', layer: 'superficial',
    originText: '肩胛骨肩峰外侧缘与上表面', insertionText: '肱骨三角肌粗隆',
    originBonePatterns: ['scapula'], insertionBonePatterns: ['humerus'],
    actionsText: '肩关节外展主力，稳定肱骨头', innervation: '腋神经（C5–C6）',
    studyNote: '中束起于肩峰，是多羽状外展动力束。', bundleColorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '中束', bundleOrder: 1,
    camera: { position: [0.58, 1.36, 0.62], target: [0.16, 1.32, 0] },
  },
  {
    match: /spinal part of (left|right) deltoid/i,
    groupKey: 'deltoid', schematicId: 'deltoid',
    nameZh: '三角肌（肩胛冈后束）', nameJa: '三角筋（棘下線部）',
    region: 'shoulder_arm', layer: 'superficial',
    originText: '肩胛冈下唇', insertionText: '肱骨三角肌粗隆',
    originBonePatterns: ['scapula'], insertionBonePatterns: ['humerus'],
    actionsText: '肩关节伸展、外旋并辅助水平外展', innervation: '腋神经（C5–C6）',
    studyNote: '后束起于肩胛冈，控制肩后侧方向。', bundleColorHex: MINERAL_PALETTE.yanagi, bundleLabelZh: '后束', bundleOrder: 2,
    camera: { position: [0.58, 1.36, -0.62], target: [0.16, 1.32, 0] },
  },
  {
    match: /descending part of (left|right) trapezius/i,
    groupKey: 'trapezius', schematicId: 'trapezius',
    nameZh: '斜方肌（降部/上束）', nameJa: '僧帽筋（下行部）',
    region: 'torso_core', layer: 'superficial',
    originText: '枕外隆突、上项线内侧部、项韧带与 C7 棘突', insertionText: '锁骨外侧 1/3 后缘与肩胛骨肩峰',
    originBonePatterns: ['occipital bone', 'seventh cervical vertebra'], insertionBonePatterns: ['clavicle', 'scapula'],
    actionsText: '上提肩胛骨并协同上回旋', innervation: '副神经（CN XI）及 C3–C4 本体感觉支',
    studyNote: '降部从枕颈区域走向锁骨与肩峰。', bundleColorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '上束/降部', bundleOrder: 0,
    camera: { position: [0.22, 1.38, -0.84], target: [0, 1.32, 0] },
  },
  {
    match: /transverse part of (left|right) trapezius/i,
    groupKey: 'trapezius', schematicId: 'trapezius',
    nameZh: '斜方肌（横部/中束）', nameJa: '僧帽筋（横行部）',
    region: 'torso_core', layer: 'superficial',
    originText: 'T1–T4 棘突及棘上韧带', insertionText: '肩胛骨肩峰内侧缘与肩胛冈上唇',
    originBonePatterns: ['first thoracic vertebra', 'second thoracic vertebra', 'third thoracic vertebra', 'fourth thoracic vertebra'], insertionBonePatterns: ['scapula'],
    actionsText: '后缩并稳定肩胛骨', innervation: '副神经（CN XI）及 C3–C4 本体感觉支',
    studyNote: '横部纤维近似水平，仅对应上胸椎至肩胛骨。', bundleColorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '中束/横部', bundleOrder: 1,
    camera: { position: [0.22, 1.38, -0.84], target: [0, 1.32, 0] },
  },
  {
    match: /ascending part of (left|right) trapezius/i,
    groupKey: 'trapezius', schematicId: 'trapezius',
    nameZh: '斜方肌（升部/下束）', nameJa: '僧帽筋（上行部）',
    region: 'torso_core', layer: 'superficial',
    originText: 'T4–T12 棘突及棘上韧带', insertionText: '肩胛冈内侧端及肩胛冈结节',
    originBonePatterns: ['thoracic vertebra'], insertionBonePatterns: ['scapula'],
    actionsText: '下压肩胛骨，并与上束及前锯肌协同上回旋', innervation: '副神经（CN XI）及 C3–C4 本体感觉支',
    studyNote: '升部仅连接胸椎与肩胛骨，不起于枕骨，也不止于锁骨。', bundleColorHex: MINERAL_PALETTE.yanagi, bundleLabelZh: '下束/升部', bundleOrder: 2,
    camera: { position: [0.22, 1.38, -0.84], target: [0, 1.32, 0] },
  },
  {
    match: /latissimus dorsi/i,
    groupKey: 'latissimus_dorsi',
    schematicId: 'latissimus_dorsi',
    fmaId: 'FMA13398',
    nameZh: '背阔肌',
    nameJa: '広背筋',
    region: 'torso_core',
    layer: 'superficial',
    originText: 'T7–L5 棘突、胸腰筋膜、髂嵴后部及下 3–4 肋骨',
    insertionText: '肱骨结节间沟底（小结节嵴）',
    originBonePatterns: ['thoracic vertebra', 'lumbar vertebra', 'hip bone'],
    insertionBonePatterns: ['humerus'],
    actionsText: '肩关节伸展、内收、内旋；固定上肢时上提躯干',
    innervation: '胸背神经（C6–C8）',
    studyNote: '背部面积最大的扇形浅层肌，肌腱在腋后壁扭转 180° 止于肱骨前方。',
    camera: { position: [0.35, 1.24, -0.88], target: [0, 1.18, 0] },
  },
  {
    match: /supraspinatus/i,
    groupKey: 'supraspinatus',
    nameZh: '冈上肌',
    nameJa: '棘上筋',
    region: 'shoulder_arm',
    layer: 'deep',
    originText: '肩胛骨冈上窝内侧 2/3',
    insertionText: '肱骨大结节上部',
    originBonePatterns: ['scapula'],
    insertionBonePatterns: ['humerus'],
    actionsText: '启动肩关节外展（0°–15°）并将肱骨头稳定压入关节盂',
    innervation: '肩胛上神经（C5–C6）',
    studyNote: '肩袖肌群（Rotator Cuff）成员之一，穿过肩峰下间隙，外展启动时最先发力。',
  },
  {
    match: /infraspinatus/i,
    groupKey: 'infraspinatus',
    nameZh: '冈下肌',
    nameJa: '棘下筋',
    region: 'shoulder_arm',
    layer: 'deep',
    originText: '肩胛骨冈下窝内侧 2/3',
    insertionText: '肱骨大结节中部',
    originBonePatterns: ['scapula'],
    insertionBonePatterns: ['humerus'],
    actionsText: '肩关节外旋主动力肌，同时稳定肱骨头后方',
    innervation: '肩胛上神经（C5–C6）',
    studyNote: '肩关节最强的外旋肩袖肌，与小圆肌共同对抗胸大肌/肩胛下肌的内旋拉力。',
  },
  {
    match: /teres minor/i,
    groupKey: 'teres_minor',
    nameZh: '小圆肌',
    nameJa: '小円筋',
    region: 'shoulder_arm',
    layer: 'deep',
    originText: '肩胛骨外侧缘上 2/3 背面',
    insertionText: '肱骨大结节下部',
    originBonePatterns: ['scapula'],
    insertionBonePatterns: ['humerus'],
    actionsText: '肩关节外旋与微弱内收，稳定盂肱关节',
    innervation: '腋神经（C5–C6）',
    studyNote: '与冈下肌紧密相邻，同属后方肩袖外旋稳定器。',
  },
  {
    match: /teres major/i,
    groupKey: 'teres_major',
    nameZh: '大圆肌',
    nameJa: '大円筋',
    region: 'shoulder_arm',
    layer: 'superficial',
    originText: '肩胛骨下角背面',
    insertionText: '肱骨小结节嵴',
    originBonePatterns: ['scapula'],
    insertionBonePatterns: ['humerus'],
    actionsText: '肩关节内收、内旋、后伸（背阔肌的小助手）',
    innervation: '肩胛下神经下支（C5–C6）',
    studyNote: '虽不属肩袖，但与背阔肌止点并行，常在后侧腋壁形成明显肌肉隆起。',
  },
  {
    match: /subscapularis/i,
    groupKey: 'subscapularis',
    nameZh: '肩胛下肌',
    nameJa: '肩甲下筋',
    region: 'shoulder_arm',
    layer: 'deep',
    originText: '肩胛骨前方肩胛下窝',
    insertionText: '肱骨小结节',
    originBonePatterns: ['scapula'],
    insertionBonePatterns: ['humerus'],
    actionsText: '肩关节强力内旋，防止肱骨头向前半脱位',
    innervation: '肩胛下神经上、下支（C5–C6）',
    studyNote: '位于肩胛骨与胸廓之间的深层前肩袖肌，开启「X 光」或「仅深层」可透视观察。',
  },
  {
    match: /serratus anterior/i,
    groupKey: 'serratus_anterior',
    schematicId: 'serratus_anterior',
    nameZh: '前锯肌',
    nameJa: '前鋸筋',
    region: 'torso_core',
    layer: 'superficial',
    originText: '第 1–9 肋骨外侧面（呈锯齿状）',
    insertionText: '肩胛骨内侧缘前表面及下角',
    originBonePatterns: ['rib'],
    insertionBonePatterns: ['scapula'],
    actionsText: '前引肩胛骨、使其紧贴胸壁（防翼状肩胛），并协同斜方肌完成肩胛上回旋',
    innervation: '胸长神经（C5–C7）',
    studyNote: '推举与拳击发力链的关键肌肉，与腹外斜肌在侧胸壁形成经典锯齿咬合纹理。',
  },
  {
    match: /rhomboid/i,
    groupKey: 'rhomboid',
    nameZh: '菱形肌（大/小菱形肌）',
    nameJa: '菱形筋',
    region: 'torso_core',
    layer: 'deep',
    originText: 'C7–T5 棘突及棘上韧带',
    insertionText: '肩胛骨内侧缘（肩胛冈至下角）',
    originBonePatterns: ['seventh cervical vertebra', 'thoracic vertebra'],
    insertionBonePatterns: ['scapula'],
    actionsText: '后缩、上提并下回旋肩胛骨',
    innervation: '肩胛背神经（C4–C5）',
    studyNote: '位于斜方肌中束深层，负责将肩胛骨拉向脊柱中线。',
  },
  {
    match: /levator scapulae/i,
    groupKey: 'levator_scapulae',
    nameZh: '肩胛提肌',
    nameJa: '肩甲挙筋',
    region: 'head_neck',
    layer: 'deep',
    originText: '颈椎 C1–C4 横突后结节',
    insertionText: '肩胛骨上角及内侧缘上部',
    originBonePatterns: ['atlas', 'axis', 'cervical vertebra'],
    insertionBonePatterns: ['scapula'],
    actionsText: '上提并下回旋肩胛骨；固定肩胛时辅助颈部同侧侧屈',
    innervation: 'C3–C4 颈神经及肩胛背神经（C5）',
    studyNote: '久坐耸肩人群最易紧张酸痛的深层颈肩连接肌。',
  },
  {
    match: /long head of (left|right) biceps brachii/i,
    groupKey: 'biceps_brachii', schematicId: 'biceps_brachii',
    nameZh: '肱二头肌（长头）', nameJa: '上腕二頭筋（長頭）',
    region: 'shoulder_arm', layer: 'superficial',
    originText: '肩胛骨盂上结节及盂唇', insertionText: '桡骨粗隆及前臂筋膜',
    originBonePatterns: ['scapula'], insertionBonePatterns: ['radius'],
    actionsText: '前臂旋后、屈肘，并稳定肱骨头及辅助肩前屈', innervation: '肌皮神经（C5–C6）',
    studyNote: '长头腱跨越肩关节并穿过结节间沟。', bundleColorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '长头', bundleOrder: 0,
    camera: { position: [0.64, 1.18, 0.56], target: [0.22, 1.12, 0] },
  },
  {
    match: /short head of (left|right) biceps brachii/i,
    groupKey: 'biceps_brachii', schematicId: 'biceps_brachii',
    nameZh: '肱二头肌（短头）', nameJa: '上腕二頭筋（短頭）',
    region: 'shoulder_arm', layer: 'superficial',
    originText: '肩胛骨喙突尖', insertionText: '桡骨粗隆及前臂筋膜',
    originBonePatterns: ['scapula'], insertionBonePatterns: ['radius'],
    actionsText: '前臂旋后、屈肘，并辅助肩前屈与内收', innervation: '肌皮神经（C5–C6）',
    studyNote: '短头与喙肱肌共同起于喙突。', bundleColorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '短头', bundleOrder: 1,
    camera: { position: [0.64, 1.18, 0.56], target: [0.22, 1.12, 0] },
  },
  {
    match: /\bbrachialis\b/i,
    groupKey: 'brachialis',
    nameZh: '肱肌',
    nameJa: '上腕筋',
    region: 'shoulder_arm',
    layer: 'deep',
    originText: '肱骨体下半前表面',
    insertionText: '尺骨粗隆及冠突',
    originBonePatterns: ['humerus'],
    insertionBonePatterns: ['ulna'],
    actionsText: '纯粹且强力的肘关节屈肌（不受前臂旋前/旋后体位影响）',
    innervation: '肌皮神经（C5–C6）及桡神经小分支',
    studyNote: '垫在肱二头肌深面，因止于尺骨而非桡骨，无论掌心朝上还是朝下均全力屈肘。',
  },
  {
    match: /brachioradialis/i,
    groupKey: 'brachioradialis',
    nameZh: '肱桡肌',
    nameJa: '腕橈骨筋',
    region: 'shoulder_arm',
    layer: 'superficial',
    originText: '肱骨外侧髁上嵴上 2/3',
    insertionText: '桡骨茎突外侧面',
    originBonePatterns: ['humerus'],
    insertionBonePatterns: ['radius'],
    actionsText: '前臂中立位（锤式）屈肘最强，并使前臂回归中立位',
    innervation: '桡神经（C5–C6）',
    studyNote: '横跨肘外侧形成流畅的上臂-前臂过渡轮廓。',
  },
  {
    match: /long head of (left|right) triceps brachii/i,
    groupKey: 'triceps_brachii', schematicId: 'triceps_brachii',
    nameZh: '肱三头肌（长头）', nameJa: '上腕三頭筋（長頭）',
    region: 'shoulder_arm', layer: 'superficial',
    originText: '肩胛骨盂下结节', insertionText: '尺骨鹰嘴',
    originBonePatterns: ['scapula'], insertionBonePatterns: ['ulna'],
    actionsText: '伸肘，并协助肩关节伸展与内收', innervation: '桡神经（C6–C8）',
    studyNote: '长头仅以肩胛骨为起点，是三头中唯一跨肩关节者。', bundleColorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '长头', bundleOrder: 0,
    camera: { position: [0.64, 1.18, -0.58], target: [0.22, 1.12, 0] },
  },
  {
    match: /lateral head of (left|right) triceps brachii/i,
    groupKey: 'triceps_brachii', schematicId: 'triceps_brachii',
    nameZh: '肱三头肌（外侧头）', nameJa: '上腕三頭筋（外側頭）',
    region: 'shoulder_arm', layer: 'superficial',
    originText: '肱骨背面桡神经沟上方及外侧肌间隔', insertionText: '尺骨鹰嘴',
    originBonePatterns: ['humerus'], insertionBonePatterns: ['ulna'],
    actionsText: '强力伸展肘关节', innervation: '桡神经（C6–C8）',
    studyNote: '外侧头仅起于肱骨。', bundleColorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '外侧头', bundleOrder: 1,
    camera: { position: [0.64, 1.18, -0.58], target: [0.22, 1.12, 0] },
  },
  {
    match: /medial head of (left|right) triceps brachii/i,
    groupKey: 'triceps_brachii', schematicId: 'triceps_brachii',
    nameZh: '肱三头肌（内侧头）', nameJa: '上腕三頭筋（内側頭）',
    region: 'shoulder_arm', layer: 'deep',
    originText: '肱骨背面桡神经沟下方及内外侧肌间隔', insertionText: '尺骨鹰嘴',
    originBonePatterns: ['humerus'], insertionBonePatterns: ['ulna'],
    actionsText: '各肘角下持续伸展肘关节', innervation: '桡神经（C7–C8）',
    studyNote: '内侧头位置较深，仅起于肱骨。', bundleColorHex: MINERAL_PALETTE.yanagi, bundleLabelZh: '内侧头', bundleOrder: 2,
    camera: { position: [0.64, 1.18, -0.58], target: [0.22, 1.12, 0] },
  },
  {
    match: /supinator/i,
    groupKey: 'supinator',
    nameZh: '旋后肌',
    nameJa: '回外筋',
    region: 'shoulder_arm',
    layer: 'deep',
    originText: '肱骨外上髁、尺骨旋后肌嵴',
    insertionText: '桡骨上 1/3 外侧及前表面',
    originBonePatterns: ['humerus', 'ulna'],
    insertionBonePatterns: ['radius'],
    actionsText: '在伸肘或低负荷状态下主导前臂旋后',
    innervation: '桡神经深支（骨间后神经 C6–C7）',
    studyNote: '环绕桡骨近端，与肱二头肌分工负责不同肘角下的前臂旋后。',
  },
  {
    match: /pronator teres/i,
    groupKey: 'pronators', schematicId: 'pronators',
    nameZh: '旋前圆肌', nameJa: '円回内筋',
    region: 'shoulder_arm', layer: 'superficial',
    originText: '肱骨内上髁及尺骨冠突', insertionText: '桡骨中段外侧面旋前肌粗隆',
    originBonePatterns: ['humerus', 'ulna'], insertionBonePatterns: ['radius'],
    actionsText: '前臂旋前并辅助屈肘', innervation: '正中神经（C6–C7）',
    studyNote: '肱骨头与尺骨头共同汇入止于桡骨的肌腹。',
  },
  {
    match: /pronator quadratus/i,
    groupKey: 'pronators', schematicId: 'pronators',
    nameZh: '旋前方肌', nameJa: '方形回内筋',
    region: 'shoulder_arm', layer: 'deep',
    originText: '尺骨远端前内面', insertionText: '桡骨远端前外侧面',
    originBonePatterns: ['ulna'], insertionBonePatterns: ['radius'],
    actionsText: '前臂旋前并维持远端桡尺骨稳定', innervation: '正中神经骨间前支（C7–C8）',
    studyNote: '仅连接尺骨与桡骨，不起于肱骨，也不辅助屈肘。',
  },
  {
    match: /rectus abdominis/i,
    groupKey: 'rectus_abdominis',
    schematicId: 'rectus_abdominis',
    fmaId: 'FMA15537',
    nameZh: '腹直肌',
    nameJa: '腹直筋',
    region: 'torso_core',
    layer: 'superficial',
    originText: '耻骨联合与耻骨嵴',
    insertionText: '第 5–7 肋软骨及胸骨剑突',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['xiphoid process', 'fifth rib', 'sixth rib', 'seventh rib'],
    actionsText: '屈曲脊柱（胸腰段）、骨盆后倾、维持腹内压',
    innervation: '第 7–12 胸神经前支（T7–T12）',
    studyNote: '位于腹白线两侧，腱划将其分割为多节肌腹。',
    camera: { position: [0.18, 1.08, 0.86], target: [0, 1.06, 0.04] },
  },
  {
    match: /external oblique/i,
    groupKey: 'external_oblique',
    nameZh: '腹外斜肌',
    nameJa: '外腹斜筋',
    region: 'torso_core',
    layer: 'superficial',
    originText: '第 5–12 肋骨外侧面',
    insertionText: '髂嵴前半、腹白线及腹股沟韧带',
    originBonePatterns: ['rib'],
    insertionBonePatterns: ['hip bone'],
    actionsText: '双侧收缩屈曲躯干；单侧收缩同侧侧屈、向对侧旋转躯干',
    innervation: '下 6 对胸神经（T7–T12）',
    studyNote: '肌纤维如「插兜」方向自外上斜向内下，与对侧腹内斜肌形成旋转动力链。',
  },
  {
    match: /internal oblique/i,
    groupKey: 'internal_oblique',
    schematicId: 'internal_oblique',
    fmaId: 'FMA15539',
    nameZh: '腹内斜肌',
    nameJa: '内腹斜筋',
    region: 'torso_core',
    layer: 'deep',
    originText: '胸腰筋膜、髂嵴前 2/3、腹股沟韧带外侧部',
    insertionText: '下 3–4 肋骨下缘及腹白线',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['tenth rib', 'eleventh rib', 'twelfth rib'],
    actionsText: '双侧收缩屈曲躯干；单侧收缩同侧侧屈并向同侧旋转躯干',
    innervation: 'T7–T12 及髂腹下/髂腹股沟神经（L1）',
    studyNote: '位于腹外斜肌深层，纤维走向与腹外斜肌垂直交叉。',
  },
  {
    match: /transversus abdominis/i,
    groupKey: 'transversus_abdominis',
    schematicId: 'transversus_abdominis',
    fmaId: 'FMA15540',
    nameZh: '腹横肌',
    nameJa: '腹横筋',
    region: 'torso_core',
    layer: 'deep',
    originText: '第 7–12 肋软骨内面、胸腰筋膜、髂嵴内唇',
    insertionText: '腹白线及耻骨嵴',
    originBonePatterns: ['rib', 'hip bone'],
    insertionBonePatterns: ['hip bone'],
    actionsText: '环状收紧腹壁、提高腹内压，是腰椎最深层的天然护腰稳定肌',
    innervation: 'T7–L1 神经前支',
    studyNote: '最深层腹壁肌，呼气核心启动时优先收缩稳定腰盆。',
  },
  {
    match: /iliocostalis|longissimus|\bspinalis\b/i,
    groupKey: 'erector_spinae',
    schematicId: 'erector_spinae',
    nameZh: '竖脊肌群（髂肋/最长/棘肌）',
    nameJa: '脊柱起立筋',
    region: 'torso_core',
    layer: 'deep',
    originText: '骶骨背面、髂嵴后部、腰椎与胸椎棘突及横突',
    insertionText: '各段肋骨角、胸颈椎横突/棘突及颞骨乳突',
    originBonePatterns: ['hip bone', 'sacrum', 'lumbar vertebra', 'thoracic vertebra'],
    insertionBonePatterns: ['rib', 'thoracic vertebra', 'cervical vertebra'],
    actionsText: '双侧收缩强力伸展脊柱并抗重力维持直立；单侧收缩同侧侧屈',
    innervation: '脊神经后支',
    studyNote: '由外向内依次为髂肋肌、最长肌、棘肌三纵列，贯穿腰胸颈全段。',
    camera: { position: [0.24, 1.18, -0.88], target: [0, 1.15, 0] },
  },
  {
    match: /quadratus lumborum/i,
    groupKey: 'quadratus_lumborum',
    schematicId: 'quadratus_lumborum',
    fmaId: 'FMA15542',
    nameZh: '腰方肌',
    nameJa: '腰方形筋',
    region: 'torso_core',
    layer: 'deep',
    originText: '髂嵴后内唇与髂腰韧带',
    insertionText: '第 12 肋骨下缘及 L1–L4 腰椎横突',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['twelfth rib', 'lumbar vertebra'],
    actionsText: '单侧收缩侧屈腰椎或提髋；双侧收缩辅助伸展腰椎并固定第 12 肋',
    innervation: 'T12–L3 脊神经前支',
    studyNote: '连接骨盆与最下肋骨的关键深层侧腰稳定肌，左右失衡常伴骨盆高低倾。',
  },
  {
    match: /psoas major/i,
    groupKey: 'psoas_major',
    nameZh: '腰大肌',
    nameJa: '大腰筋',
    region: 'pelvis_hip',
    layer: 'deep',
    originText: 'T12–L5 椎体侧面、椎间盘及腰椎横突',
    insertionText: '股骨小转子（与髂肌合为髂腰肌腱）',
    originBonePatterns: ['lumbar vertebra', 'twelfth thoracic vertebra'],
    insertionBonePatterns: ['femur'],
    actionsText: '强力屈曲髋关节、轻微外旋股骨；下肢固定时前屈腰椎或增加腰椎前凸',
    innervation: '腰丛 L1–L3 前支',
    studyNote: '唯一直接跨越腰椎前侧与髋关节的深层核心屈髋肌，与髂肌共同构成髂腰肌。',
    camera: { position: [0.42, 0.96, 0.72], target: [0, 0.92, 0] },
  },
  {
    match: /iliacus/i,
    groupKey: 'iliacus',
    nameZh: '髂肌',
    nameJa: '腸骨筋',
    region: 'pelvis_hip',
    layer: 'deep',
    originText: '髂骨内面髂窝上 2/3 及骶骨翼',
    insertionText: '股骨小转子',
    originBonePatterns: ['hip bone', 'sacrum'],
    insertionBonePatterns: ['femur'],
    actionsText: '屈曲髋关节，并在站立时前倾骨盆',
    innervation: '股神经（L2–L3）',
    studyNote: '铺满骨盆内壁髂窝，与腰大肌汇合止于股骨小转子。',
  },
  {
    match: /gluteus maximus/i,
    groupKey: 'gluteus_maximus',
    schematicId: 'gluteus_maximus',
    nameZh: '臀大肌',
    nameJa: '大殿筋',
    region: 'pelvis_hip',
    layer: 'superficial',
    originText: '髂骨臀后线后方、骶骨与尾骨背面、骶结节韧带',
    insertionText: '股骨臀肌粗隆（深部）及髂胫束（浅部 3/4）',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['femur'],
    actionsText: '强力伸展髋关节与外旋股骨；上束辅助外展，下束辅助内收',
    innervation: '臀下神经（L5–S2）',
    studyNote: '人体体积最厚重的强力伸髋推进肌；隐藏臀大肌即可直视深层臀中/小肌与外旋六肌。',
    camera: { position: [0.42, 0.92, -0.78], target: [0, 0.86, 0] },
  },
  {
    match: /gluteus medius/i,
    groupKey: 'gluteus_medius',
    schematicId: 'gluteus_medius',
    nameZh: '臀中肌',
    nameJa: '中殿筋',
    region: 'pelvis_hip',
    layer: 'deep',
    originText: '髂骨外面臀前线与臀后线之间',
    insertionText: '股骨大转子外侧面',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['femur'],
    actionsText: '外展髋关节、单腿站立时水平稳定骨盆；前束内旋、后束外旋',
    innervation: '臀上神经（L4–S1）',
    studyNote: '步行与单腿支撑期防止对侧骨盆下坠的核心稳定肌。',
    camera: { position: [0.68, 0.94, -0.26], target: [0, 0.88, 0] },
  },
  {
    match: /gluteus minimus/i,
    groupKey: 'gluteus_minimus',
    nameZh: '臀小肌',
    nameJa: '小殿筋',
    region: 'pelvis_hip',
    layer: 'deep',
    originText: '髂骨外面臀前线与臀下线之间',
    insertionText: '股骨大转子前表面',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['femur'],
    actionsText: '外展并内旋髋关节，深层稳定股骨头于髋臼内',
    innervation: '臀上神经（L4–S1）',
    studyNote: '完全隐藏在臀中肌深面，是髋关节囊前方的重要动态稳定器。',
  },
  {
    match: /tensor fasciae latae/i,
    groupKey: 'tfl',
    isTendon: false,
    nameZh: '阔筋膜张肌 (TFL)',
    nameJa: '大腿筋膜張筋',
    region: 'pelvis_hip',
    layer: 'superficial',
    originText: '髂前上棘 (ASIS) 外唇及髂嵴前段',
    insertionText: '经髂胫束 (ITB) 止于胫骨外侧髁 Gerdy 结节',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['tibia'],
    actionsText: '屈髋、髋外展、髋内旋，并绷紧髂胫束稳定膝外侧',
    innervation: '臀上神经（L4–S1）',
    studyNote: '当臀中肌力量不足时常过度代偿紧张，引发髋前外侧或大转子区不适。',
    camera: { position: [0.64, 0.92, 0.42], target: [0, 0.85, 0] },
  },
  {
    match: /piriformis/i,
    groupKey: 'piriformis',
    nameZh: '梨状肌',
    nameJa: '梨状筋',
    region: 'pelvis_hip',
    layer: 'deep',
    originText: '骶骨前表面（S2–S4 骶前孔外侧）',
    insertionText: '穿坐骨大孔止于股骨大转子上缘',
    originBonePatterns: ['sacrum'],
    insertionBonePatterns: ['femur'],
    actionsText: '伸髋位外旋股骨；屈髋 >60° 时转为外展与辅助内旋',
    innervation: '梨状肌神经（S1–S2）',
    studyNote: '深层外旋六肌最上方的解剖路标，坐骨神经通常从其下缘穿出。',
    camera: { position: [0.32, 0.88, -0.68], target: [0, 0.84, 0] },
  },
  {
    match: /obturator internus|obturator externus/i,
    groupKey: 'obturator',
    nameZh: '闭孔内/外肌',
    nameJa: '内閉鎖筋・外閉鎖筋',
    region: 'pelvis_hip',
    layer: 'deep',
    originText: '闭孔膜内/外侧面及闭孔骨缘',
    insertionText: '股骨大转子内侧面转子窝',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['femur'],
    actionsText: '外旋并深层稳定股骨头，屈髋位协助外展',
    innervation: '闭孔内肌神经（L5–S2）/ 闭孔神经（L3–L4）',
    studyNote: '髋深层外旋肌群核心成员，负责精细控制股骨头在髋臼中的轴向居中。',
  },
  {
    match: /quadratus femoris/i,
    groupKey: 'quadratus_femoris',
    nameZh: '股方肌',
    nameJa: '大腿方形筋',
    region: 'pelvis_hip',
    layer: 'deep',
    originText: '坐骨结节外侧缘',
    insertionText: '股骨转子间嵴方形结节',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['femur'],
    actionsText: '强力外旋髋关节并辅助内收，防止深屈髋时股骨头后移',
    innervation: '股方肌神经（L4–S1）',
    studyNote: '位于坐骨结节与股骨小转子之间，是深层外旋六肌最下方的一块方形短肌。',
  },
  {
    match: /rectus femoris/i,
    groupKey: 'quadriceps', schematicId: 'quadriceps',
    bundleColorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '股直肌', bundleOrder: 0,
    nameZh: '股直肌',
    nameJa: '大腿直筋',
    region: 'thigh_knee',
    layer: 'superficial',
    originText: '直头：髂前下棘 (AIIS)；反折头：髋臼上缘',
    insertionText: '经股四头肌腱、髌骨及髌韧带止于胫骨粗隆',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['patella', 'tibia'],
    actionsText: '双关节肌：伸展膝关节 + 屈曲髋关节',
    innervation: '股神经（L2–L4）',
    studyNote: '股四头肌中唯一跨髋关节的肌头，在踢腿与快跑抬腿中同步发力。',
    camera: { position: [0.36, 0.72, 0.86], target: [0, 0.66, 0] },
  },
  {
    match: /^(left|right) vastus lateralis$/i,
    groupKey: 'quadriceps', schematicId: 'quadriceps',
    nameZh: '股外侧肌', nameJa: '外側広筋', region: 'thigh_knee', layer: 'superficial',
    originText: '股骨大转子、臀肌粗隆与粗线外侧唇', insertionText: '髌骨外侧缘，经髌韧带止于胫骨粗隆',
    originBonePatterns: ['femur'], insertionBonePatterns: ['patella', 'tibia'], actionsText: '强力伸膝并稳定髌骨外侧轨迹',
    innervation: '股神经（L2–L4）', studyNote: '股四头肌外侧浅层成员。',
    bundleColorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '股外侧肌', bundleOrder: 1,
  },
  {
    match: /^(left|right) vastus medialis$/i,
    groupKey: 'quadriceps', schematicId: 'quadriceps', useFullNameZh: true,
    nameZh: '股内侧肌', nameJa: '内側広筋', region: 'thigh_knee', layer: 'superficial',
    originText: '股骨转子间线、粗线内侧唇与内侧肌间隔', insertionText: '髌骨内侧缘，经髌韧带止于胫骨粗隆',
    originBonePatterns: ['femur'], insertionBonePatterns: ['patella', 'tibia'], actionsText: '伸膝；下部斜纤维维持终末伸膝时髌骨内侧轨迹',
    innervation: '股神经（L2–L4）', studyNote: '股四头肌内侧浅层成员。',
    bundleColorHex: MINERAL_PALETTE.yanagi, bundleLabelZh: '股内侧肌', bundleOrder: 2,
  },
  {
    match: /^(left|right) vastus intermedius$/i,
    groupKey: 'quadriceps', schematicId: 'quadriceps', useFullNameZh: true,
    nameZh: '股中间肌', nameJa: '中間広筋', region: 'thigh_knee', layer: 'deep',
    originText: '股骨干上 2/3 前外侧面', insertionText: '髌骨底，经髌韧带止于胫骨粗隆',
    originBonePatterns: ['femur'], insertionBonePatterns: ['patella', 'tibia'], actionsText: '强力伸展膝关节',
    innervation: '股神经（L2–L4）', studyNote: '位于股直肌深面，是股四头肌的深层成员。',
    bundleColorHex: MINERAL_PALETTE.karecha, bundleLabelZh: '股中间肌', bundleOrder: 3,
  },
  {
    match: /sartorius/i,
    groupKey: 'sartorius',
    nameZh: '缝匠肌',
    nameJa: '縫工筋',
    region: 'thigh_knee',
    layer: 'superficial',
    originText: '髂前上棘 (ASIS)',
    insertionText: '胫骨近端内侧面（鹅足腱）',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['tibia'],
    actionsText: '协同屈髋、外展、外旋并屈膝（经典盘腿动作）',
    innervation: '股神经（L2–L3）',
    studyNote: '人体最长的带状肌肉，斜跨大腿前侧，构成股三角外侧界。',
  },
  {
    match: /long head of (left|right) biceps femoris/i,
    groupKey: 'hamstrings', schematicId: 'hamstrings',
    nameZh: '股二头肌（长头）', nameJa: '大腿二頭筋（長頭）', region: 'thigh_knee', layer: 'superficial',
    originText: '坐骨结节', insertionText: '腓骨头外侧面',
    originBonePatterns: ['hip bone'], insertionBonePatterns: ['fibula'], actionsText: '伸髋、屈膝，并在屈膝位外旋小腿',
    innervation: '坐骨神经胫神经部（L5–S2）', studyNote: '跨髋与膝的外侧腘绳肌长头。',
    bundleColorHex: MINERAL_PALETTE.bengara, bundleLabelZh: '股二头肌长头', bundleOrder: 0,
    camera: { position: [0.38, 0.68, -0.84], target: [0, 0.64, 0] },
  },
  {
    match: /short head of (left|right) biceps femoris/i,
    groupKey: 'hamstrings', schematicId: 'hamstrings',
    nameZh: '股二头肌（短头）', nameJa: '大腿二頭筋（短頭）', region: 'thigh_knee', layer: 'superficial',
    originText: '股骨粗线外侧唇下半与外侧肌间隔', insertionText: '腓骨头外侧面',
    originBonePatterns: ['femur'], insertionBonePatterns: ['fibula'], actionsText: '屈膝并在屈膝位外旋小腿，不直接伸髋',
    innervation: '腓总神经（L5–S2）', studyNote: '短头仅起于股骨，不跨髋关节。',
    bundleColorHex: MINERAL_PALETTE.karecha, bundleLabelZh: '股二头肌短头', bundleOrder: 1,
    camera: { position: [0.38, 0.68, -0.84], target: [0, 0.64, 0] },
  },
  {
    match: /^(left|right) semitendinosus$/i,
    groupKey: 'hamstrings', schematicId: 'hamstrings', useFullNameZh: true,
    nameZh: '半腱肌', nameJa: '半腱様筋', region: 'thigh_knee', layer: 'superficial',
    originText: '坐骨结节', insertionText: '胫骨近端内侧面（鹅足腱）',
    originBonePatterns: ['hip bone'], insertionBonePatterns: ['tibia'], actionsText: '伸髋、屈膝并在屈膝位内旋小腿',
    innervation: '坐骨神经胫神经部（L5–S2）', studyNote: '内侧腘绳肌，以细长远端肌腱为特征。',
    bundleColorHex: MINERAL_PALETTE.ainezumi, bundleLabelZh: '半腱肌', bundleOrder: 2,
  },
  {
    match: /^(left|right) semimembranosus$/i,
    groupKey: 'hamstrings', schematicId: 'hamstrings', useFullNameZh: true,
    nameZh: '半膜肌', nameJa: '半膜様筋', region: 'thigh_knee', layer: 'deep',
    originText: '坐骨结节', insertionText: '胫骨内侧髁后部',
    originBonePatterns: ['hip bone'], insertionBonePatterns: ['tibia'], actionsText: '伸髋、屈膝并在屈膝位内旋小腿',
    innervation: '坐骨神经胫神经部（L5–S2）', studyNote: '内侧腘绳肌，近端肌腱宽而扁平。',
    bundleColorHex: MINERAL_PALETTE.yanagi, bundleLabelZh: '半膜肌', bundleOrder: 3,
  },
  {
    match: /^(left|right) adductor longus$/i,
    groupKey: 'hip_adductors', schematicId: 'hip_adductors', nameZh: '长收肌', nameJa: '長内転筋', region: 'thigh_knee', layer: 'superficial',
    originText: '耻骨体与耻骨上支交界处', insertionText: '股骨粗线内侧唇中 1/3', originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'],
    actionsText: '内收髋关节并辅助屈髋', innervation: '闭孔神经前支（L2–L4）', studyNote: '内收肌群浅层成员。', bundleColorHex: MINERAL_PALETTE.bengara,
  },
  {
    match: /^(left|right) pectineus$/i,
    groupKey: 'hip_adductors', schematicId: 'hip_adductors', nameZh: '耻骨肌', nameJa: '恥骨筋', region: 'thigh_knee', layer: 'superficial',
    originText: '耻骨梳与耻骨上支', insertionText: '股骨小转子至粗线之间的耻骨肌线', originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'],
    actionsText: '内收并屈曲髋关节', innervation: '股神经（L2–L3），可含闭孔神经支', studyNote: '构成股三角底部的浅层肌。', bundleColorHex: MINERAL_PALETTE.karecha,
  },
  {
    match: /^(left|right) gracilis$/i,
    groupKey: 'hip_adductors', schematicId: 'hip_adductors', nameZh: '股薄肌', nameJa: '薄筋', region: 'thigh_knee', layer: 'superficial',
    originText: '耻骨下支与坐骨支交界', insertionText: '胫骨近端内侧面（鹅足腱）', originBonePatterns: ['hip bone'], insertionBonePatterns: ['tibia'],
    actionsText: '内收髋关节、屈膝并辅助小腿内旋', innervation: '闭孔神经前支（L2–L3）', studyNote: '本组唯一止于胫骨、跨越膝关节的成员。', bundleColorHex: MINERAL_PALETTE.asagi,
  },
  {
    match: /^(left|right) adductor brevis$/i,
    groupKey: 'hip_adductors', schematicId: 'hip_adductors', nameZh: '短收肌', nameJa: '短内転筋', region: 'thigh_knee', layer: 'deep',
    originText: '耻骨体与耻骨下支', insertionText: '股骨耻骨肌线与粗线内侧唇近端', originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'],
    actionsText: '内收并辅助屈曲髋关节', innervation: '闭孔神经（L2–L4）', studyNote: '位于长收肌深面，止于股骨。', bundleColorHex: MINERAL_PALETTE.yanagi,
  },
  {
    match: /^(left|right) adductor magnus$/i,
    groupKey: 'hip_adductors', schematicId: 'hip_adductors', nameZh: '大收肌', nameJa: '大内転筋', region: 'thigh_knee', layer: 'deep',
    originText: '耻骨下支、坐骨支与坐骨结节', insertionText: '股骨粗线内侧唇与内收肌结节', originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'],
    actionsText: '内收髋关节；后部腘绳样肌束强力伸髋', innervation: '闭孔神经与坐骨神经胫神经部（L2–L4）', studyNote: '兼具前侧内收部与后侧伸髋部，均止于股骨。', bundleColorHex: MINERAL_PALETTE.shion,
  },
  {
    match: /^(left|right) adductor minimus$/i,
    groupKey: 'hip_adductors', schematicId: 'hip_adductors', nameZh: '小收肌', nameJa: '小内転筋', region: 'thigh_knee', layer: 'deep',
    originText: '耻骨下支与坐骨支', insertionText: '股骨粗线内侧唇近端', originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'],
    actionsText: '内收并辅助外旋髋关节', innervation: '闭孔神经（L2–L4）', studyNote: '常视为大收肌上部的独立深层分束，止于股骨。', bundleColorHex: MINERAL_PALETTE.tohaku,
  },
  {
    match: /popliteus/i,
    groupKey: 'popliteus',
    nameZh: '腘肌',
    nameJa: '膝窩筋',
    region: 'thigh_knee',
    layer: 'deep',
    originText: '股骨外侧髁外侧面及外侧半月板后角',
    insertionText: '胫骨近端背面比目鱼肌线以上三角区',
    originBonePatterns: ['femur'],
    insertionBonePatterns: ['tibia'],
    actionsText: '解锁完全伸直的膝关节（闭链外旋股骨 / 开链内旋胫骨）并保护外侧半月板',
    innervation: '胫神经（L4–S1）',
    studyNote: '藏于膝后腘窝最深层的「解锁之钥」，隐藏腓肠肌后清晰可见。',
    camera: { position: [0.24, 0.5, -0.62], target: [0, 0.48, 0] },
  },
  {
    match: /gastrocnemius/i,
    groupKey: 'gastrocnemius',
    nameZh: '腓肠肌（内/外侧头）',
    nameJa: '腓腹筋',
    region: 'leg_foot',
    layer: 'superficial',
    originText: '股骨内侧髁与外侧髁后上方',
    insertionText: '经跟腱止于跟骨结节后表面',
    originBonePatterns: ['femur'],
    insertionBonePatterns: ['calcaneus'],
    actionsText: '强力踝关节跖屈（直膝蹬伸最强）并辅助屈膝',
    innervation: '胫神经（S1–S2）',
    studyNote: '跨膝与踝的双关节爆发力肌，模型精确区分了内侧头与外侧头。',
    camera: { position: [0.36, 0.36, -0.78], target: [0, 0.32, 0] },
  },
  {
    match: /soleus/i,
    groupKey: 'soleus',
    nameZh: '比目鱼肌',
    nameJa: 'ヒラメ筋',
    region: 'leg_foot',
    layer: 'deep',
    originText: '腓骨头背面、腓骨干上 1/3 及胫骨比目鱼肌线',
    insertionText: '经跟腱止于跟骨结节',
    originBonePatterns: ['fibula', 'tibia'],
    insertionBonePatterns: ['calcaneus'],
    actionsText: '单关节踝跖屈（屈膝位提踵与耐力跑/站立抗重力主力）',
    innervation: '胫神经（S1–S2）',
    studyNote: '位于腓肠肌深面，慢肌纤维占比高，是人体站立与步行的耐力引擎。',
  },
  {
    match: /tibialis anterior/i,
    groupKey: 'tibialis_anterior',
    nameZh: '胫骨前肌',
    nameJa: '前脛骨筋',
    region: 'leg_foot',
    layer: 'superficial',
    originText: '胫骨外侧髁及胫骨干上 2/3 外侧面、骨间膜',
    insertionText: '内侧楔骨及第 1 跖骨底内下面',
    originBonePatterns: ['tibia'],
    insertionBonePatterns: ['first metatarsal', 'medial cuneiform'],
    actionsText: '踝关节背屈（勾脚尖）与足内翻，步行落地时离心缓冲防拍地',
    innervation: '腓深神经（L4–L5）',
    studyNote: '紧贴胫骨前嵴外侧，是小腿前群最易辨识的肌肉。',
    camera: { position: [0.34, 0.34, 0.78], target: [0, 0.28, 0] },
  },
  {
    match: /^(left|right) fibularis longus$/i,
    groupKey: 'fibularis', schematicId: 'fibularis', nameZh: '腓骨长肌', nameJa: '長腓骨筋', region: 'leg_foot', layer: 'superficial',
    originText: '腓骨头与腓骨干近端外侧面', insertionText: '第 1 跖骨底与内侧楔骨',
    originBonePatterns: ['fibula'], insertionBonePatterns: ['first metatarsal', 'medial cuneiform'], actionsText: '踝关节跖屈与足外翻，支持足横弓',
    innervation: '腓浅神经（L5–S1）', studyNote: '肌腱斜跨足底，止于第 1 跖骨与内侧楔骨。',
  },
  {
    match: /^(left|right) fibularis brevis$/i,
    groupKey: 'fibularis', schematicId: 'fibularis', nameZh: '腓骨短肌', nameJa: '短腓骨筋', region: 'leg_foot', layer: 'deep',
    originText: '腓骨干远端 2/3 外侧面', insertionText: '第 5 跖骨粗隆',
    originBonePatterns: ['fibula'], insertionBonePatterns: ['fifth metatarsal'], actionsText: '踝关节跖屈与足外翻',
    innervation: '腓浅神经（L5–S1）', studyNote: '止于第 5 跖骨粗隆，可稳定足外侧缘。',
  },
  {
    match: /^(left|right) fibularis tertius$/i,
    groupKey: 'fibularis', schematicId: 'fibularis', nameZh: '第三腓骨肌', nameJa: '第三腓骨筋', region: 'leg_foot', layer: 'superficial',
    originText: '腓骨远端前面与骨间膜', insertionText: '第 5 跖骨底背面',
    originBonePatterns: ['fibula'], insertionBonePatterns: ['fifth metatarsal'], actionsText: '踝关节背屈与足外翻',
    innervation: '腓深神经（L5–S1）', studyNote: '属于小腿前群，执行背屈而非跖屈。',
  },
];

const PHYSICAL_BUNDLE_PROFILES: Record<string, Omit<CuratedMuscleProfile, 'match'>> = {
  'gluteus medius:0': {
    groupKey: 'gluteus_medius', schematicId: 'gluteus_medius', nameZh: '臀中肌（前束）', nameJa: '中殿筋（前線維）',
    region: 'pelvis_hip', layer: 'deep', originText: '髂骨外面臀前线附近', insertionText: '股骨大转子前外侧面',
    originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'], actionsText: '屈髋、髋内旋并辅助外展，单腿站立时稳定骨盆',
    innervation: '臀上神经（L4–S1）', studyNote: '前束纤维偏前方，参与内旋与屈髋。',
  },
  'gluteus medius:1': {
    groupKey: 'gluteus_medius', schematicId: 'gluteus_medius', nameZh: '臀中肌（中束）', nameJa: '中殿筋（中間線維）',
    region: 'pelvis_hip', layer: 'deep', originText: '髂骨外面臀前线与臀后线之间中央部', insertionText: '股骨大转子外侧面',
    originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'], actionsText: '髋关节纯外展及单腿支撑期骨盆水平稳定',
    innervation: '臀上神经（L4–S1）', studyNote: '中束是外展力臂与冠状面稳盆的主力。',
  },
  'gluteus medius:2': {
    groupKey: 'gluteus_medius', schematicId: 'gluteus_medius', nameZh: '臀中肌（后束）', nameJa: '中殿筋（後線維）',
    region: 'pelvis_hip', layer: 'deep', originText: '髂骨外面臀后线附近', insertionText: '股骨大转子后外侧面',
    originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'], actionsText: '髋外旋、辅助伸展与外展，并稳定骨盆',
    innervation: '臀上神经（L4–S1）', studyNote: '后束纤维偏后方，参与外旋和稳盆。',
  },
  'gluteus maximus:0': {
    groupKey: 'gluteus_maximus', schematicId: 'gluteus_maximus', nameZh: '臀大肌（上束）', nameJa: '大殿筋（上部）',
    region: 'pelvis_hip', layer: 'superficial', originText: '髂骨臀后线后方、骶骨背面与胸腰筋膜', insertionText: '髂胫束，经髂胫束止于胫骨外侧髁',
    originBonePatterns: ['hip bone', 'sacrum'], insertionBonePatterns: ['tibia'], actionsText: '髋关节伸展、外旋与外展，经髂胫束稳定膝外侧',
    innervation: '臀下神经（L5–S2）', studyNote: '上部肌束主要汇入髂胫束。',
  },
  'gluteus maximus:1': {
    groupKey: 'gluteus_maximus', schematicId: 'gluteus_maximus', nameZh: '臀大肌（下束）', nameJa: '大殿筋（下部）',
    region: 'pelvis_hip', layer: 'superficial', originText: '骶骨与尾骨背面、骶结节韧带', insertionText: '股骨臀肌粗隆',
    originBonePatterns: ['sacrum', 'coccyx'], insertionBonePatterns: ['femur'], actionsText: '强力伸髋与外旋，尤其用于起立与上坡',
    innervation: '臀下神经（L5–S2）', studyNote: '下部肌束主要止于股骨臀肌粗隆。',
  },
  'latissimus dorsi:0': {
    groupKey: 'latissimus_dorsi', schematicId: 'latissimus_dorsi', nameZh: '背阔肌（上横部）', nameJa: '広背筋（上部）',
    region: 'torso_core', layer: 'superficial', originText: '下位胸椎棘突与棘上韧带', insertionText: '肱骨结节间沟底',
    originBonePatterns: ['thoracic vertebra'], insertionBonePatterns: ['humerus'], actionsText: '肩关节内收、伸展与内旋',
    innervation: '胸背神经（C6–C8）', studyNote: '上部胸椎段纤维较横向地走向腋后壁。',
  },
  'latissimus dorsi:1': {
    groupKey: 'latissimus_dorsi', schematicId: 'latissimus_dorsi', nameZh: '背阔肌（外侧肋部）', nameJa: '広背筋（肋骨部）',
    region: 'torso_core', layer: 'superficial', originText: '下 3–4 肋骨外面，与腹外斜肌交错', insertionText: '肱骨结节间沟底',
    originBonePatterns: ['ninth rib', 'tenth rib', 'eleventh rib', 'twelfth rib'], insertionBonePatterns: ['humerus'], actionsText: '肩关节内收、伸展与内旋',
    innervation: '胸背神经（C6–C8）', studyNote: '外侧肋部来自下位肋骨的肌性起点。',
  },
  'latissimus dorsi:2': {
    groupKey: 'latissimus_dorsi', schematicId: 'latissimus_dorsi', nameZh: '背阔肌（下胸腰部）', nameJa: '広背筋（胸腰部）',
    region: 'torso_core', layer: 'superficial', originText: '胸腰筋膜、腰椎棘突及髂嵴后部', insertionText: '肱骨结节间沟底',
    originBonePatterns: ['thoracic vertebra', 'lumbar vertebra', 'hip bone'], insertionBonePatterns: ['humerus'], actionsText: '肩关节伸展、内收与内旋；固定上肢时牵引躯干',
    innervation: '胸背神经（C6–C8）', studyNote: '下部胸腰与髂嵴纤维形成广阔的下方起点。',
  },
  'serratus anterior:0': {
    groupKey: 'serratus_anterior', schematicId: 'serratus_anterior', nameZh: '前锯肌（上段）', nameJa: '前鋸筋（上部）',
    region: 'torso_core', layer: 'superficial', originText: '第 1–2 肋骨外侧面', insertionText: '肩胛骨内侧缘上角附近前表面',
    originBonePatterns: ['first rib', 'second rib'], insertionBonePatterns: ['scapula'], actionsText: '前引并稳定肩胛骨，辅助肩胛上回旋',
    innervation: '胸长神经（C5–C7）', studyNote: '上段锯齿对应上位肋骨。',
  },
  'serratus anterior:1': {
    groupKey: 'serratus_anterior', schematicId: 'serratus_anterior', nameZh: '前锯肌（中段）', nameJa: '前鋸筋（中部）',
    region: 'torso_core', layer: 'superficial', originText: '第 3–5 肋骨外侧面', insertionText: '肩胛骨内侧缘前表面',
    originBonePatterns: ['third rib', 'fourth rib', 'fifth rib'], insertionBonePatterns: ['scapula'], actionsText: '前引肩胛并使其紧贴胸壁',
    innervation: '胸长神经（C5–C7）', studyNote: '中段维持肩胛内侧缘与胸壁贴合。',
  },
  'serratus anterior:2': {
    groupKey: 'serratus_anterior', schematicId: 'serratus_anterior', nameZh: '前锯肌（下段）', nameJa: '前鋸筋（下部）',
    region: 'torso_core', layer: 'superficial', originText: '第 6–9 肋骨外侧面', insertionText: '肩胛骨下角前表面',
    originBonePatterns: ['sixth rib', 'seventh rib', 'eighth rib', 'ninth rib'], insertionBonePatterns: ['scapula'], actionsText: '牵引肩胛下角向前外侧，是肩胛上回旋主力',
    innervation: '胸长神经（C5–C7）', studyNote: '下段汇聚至肩胛下角，构成上回旋力偶的重要部分。',
  },
};

function getPhysicalBundleProfile(meshName: string): CuratedMuscleProfile | null {
  for (const side of ['left', 'right'] as const) {
    for (const muscle of ['gluteus medius', 'gluteus maximus', 'latissimus dorsi', 'serratus anterior']) {
      const definition = getPhysicalSplitDefinitions(`${side} ${muscle}`).find((item) => item.meshName === meshName);
      if (!definition) continue;
      const base = PHYSICAL_BUNDLE_PROFILES[`${muscle}:${definition.bundleOrder}`];
      return {
        ...base,
        match: new RegExp(`^${meshName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        bundleColorHex: definition.colorHex,
        bundleLabelZh: definition.bundleLabelZh,
        bundleOrder: definition.bundleOrder,
      };
    }
  }
  return null;
}

const ADDITIONAL_CURATED_MUSCLE_PROFILES: CuratedMuscleProfile[] = [
  {
    match: /\bmultifidus\b/i, groupKey: 'multifidus', schematicId: 'erector_spinae', fmaId: 'FMA22828',
    nameZh: '多裂肌', nameJa: '多裂筋', region: 'torso_core', layer: 'deep',
    originText: '骶骨背面、髂嵴后部及腰椎至颈椎乳突/关节突', insertionText: '上方跨越 2–4 个节段的椎骨棘突',
    originBonePatterns: ['sacrum', 'hip bone', 'lumbar vertebra', 'thoracic vertebra'], insertionBonePatterns: ['cervical vertebra', 'thoracic vertebra', 'lumbar vertebra'],
    actionsText: '节段性伸展、抗旋转并稳定脊柱', innervation: '相应节段脊神经后支内侧支', studyNote: '深层节段稳定肌，不归入棘肌匹配。',
  },
  {
    match: /\bsemispinalis\b/i, groupKey: 'semispinalis', schematicId: 'erector_spinae',
    nameZh: '半棘肌', nameJa: '半棘筋', region: 'torso_core', layer: 'deep',
    originText: '下位颈椎与胸椎横突', insertionText: '上位胸椎、颈椎棘突及枕骨',
    originBonePatterns: ['thoracic vertebra', 'cervical vertebra'], insertionBonePatterns: ['thoracic vertebra', 'cervical vertebra', 'occipital bone'],
    actionsText: '伸展头颈与胸段脊柱，并向对侧旋转', innervation: '颈胸脊神经后支', studyNote: '头、颈、胸半棘肌独立展示，不与棘肌混同。',
  },
  {
    match: /\bgemellus superior\b/i, groupKey: 'gemellus_superior', schematicId: 'hip_deep_rotators',
    nameZh: '上孖肌', nameJa: '上双子筋', region: 'pelvis_hip', layer: 'deep',
    originText: '坐骨棘', insertionText: '股骨大转子内侧面', originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'],
    actionsText: '外旋髋关节并在屈髋位辅助外展', innervation: '闭孔内肌神经（L5–S2）', studyNote: '闭孔内肌腱上方的深层外旋肌。',
  },
  {
    match: /\bgemellus inferior\b/i, groupKey: 'gemellus_inferior', schematicId: 'hip_deep_rotators',
    nameZh: '下孖肌', nameJa: '下双子筋', region: 'pelvis_hip', layer: 'deep',
    originText: '坐骨结节上部', insertionText: '股骨大转子内侧面', originBonePatterns: ['hip bone'], insertionBonePatterns: ['femur'],
    actionsText: '外旋髋关节并在屈髋位辅助外展', innervation: '股方肌神经（L4–S1）', studyNote: '闭孔内肌腱下方的深层外旋肌。',
  },
  {
    match: /\btibialis posterior\b/i, groupKey: 'tibialis_posterior', schematicId: 'calf_arch',
    nameZh: '胫骨后肌', nameJa: '後脛骨筋', region: 'leg_foot', layer: 'deep',
    originText: '胫骨与腓骨后面及骨间膜', insertionText: '舟骨粗隆、楔骨及跖骨底',
    originBonePatterns: ['tibia', 'fibula'], insertionBonePatterns: ['navicular', 'cuneiform', 'metatarsal'], actionsText: '足内翻、辅助跖屈并动态支持内侧纵弓',
    innervation: '胫神经（L4–L5）', studyNote: '深层足弓支撑肌。',
  },
  {
    match: /\blongus colli\b/i, groupKey: 'longus_colli', schematicId: 'deep_neck_flexors',
    nameZh: '颈长肌', nameJa: '頸長筋', region: 'head_neck', layer: 'deep',
    originText: 'C5–T3 椎体及 C3–C5 横突', insertionText: '寰椎前结节、C2–C4 椎体及 C5–C6 横突',
    originBonePatterns: ['cervical vertebra', 'thoracic vertebra'], insertionBonePatterns: ['atlas', 'cervical vertebra'], actionsText: '屈颈并辅助同侧侧屈与旋转',
    innervation: 'C2–C6 脊神经前支', studyNote: '包含垂直、上斜与下斜部的深层颈屈肌。',
  },
  {
    match: /\blongus capitis\b/i, groupKey: 'longus_capitis', schematicId: 'deep_neck_flexors',
    nameZh: '头长肌', nameJa: '頭長筋', region: 'head_neck', layer: 'deep',
    originText: 'C3–C6 横突前结节', insertionText: '枕骨基底下面', originBonePatterns: ['cervical vertebra'], insertionBonePatterns: ['occipital bone'],
    actionsText: '屈曲头部与上颈段', innervation: 'C1–C3 脊神经前支', studyNote: '位于颈椎前方的深层头屈肌。',
  },
  {
    match: /\bcoracobrachialis\b/i, groupKey: 'coracobrachialis', schematicId: 'coracobrachialis',
    nameZh: '喙肱肌', nameJa: '烏口腕筋', region: 'shoulder_arm', layer: 'deep',
    originText: '肩胛骨喙突', insertionText: '肱骨干中段内侧面', originBonePatterns: ['scapula'], insertionBonePatterns: ['humerus'],
    actionsText: '肩关节屈曲与内收', innervation: '肌皮神经（C5–C7）', studyNote: '与肱二头肌短头共同起于喙突。',
  },
  {
    match: /\banconeus\b/i, groupKey: 'anconeus', schematicId: 'anconeus',
    nameZh: '肘肌', nameJa: '肘筋', region: 'shoulder_arm', layer: 'superficial',
    originText: '肱骨外上髁', insertionText: '尺骨鹰嘴外侧面与尺骨近端', originBonePatterns: ['humerus'], insertionBonePatterns: ['ulna'],
    actionsText: '辅助伸肘并稳定肘关节', innervation: '桡神经（C7–T1）', studyNote: '肘后外侧的小型三角形肌。',
  },
  {
    match: /^diaphragm$/i, groupKey: 'diaphragm', schematicId: 'diaphragm',
    nameZh: '膈肌', nameJa: '横隔膜', region: 'torso_core', layer: 'deep',
    originText: '剑突、下六肋与上腰椎膈脚', insertionText: '膈肌中心腱', originBonePatterns: ['xiphoid process', 'rib', 'lumbar vertebra'], insertionBonePatterns: [],
    actionsText: '吸气时中心腱下降，增加胸腔容积', innervation: '膈神经（C3–C5）', studyNote: '主要吸气肌。',
  },
  {
    match: /\bcalcaneal tendon\b/i, groupKey: 'calcaneal_tendon', schematicId: 'calf_arch',
    nameZh: '跟腱', nameJa: 'アキレス腱', region: 'leg_foot', layer: 'superficial',
    originText: '腓肠肌与比目鱼肌远端肌腱汇合', insertionText: '跟骨结节后表面', originBonePatterns: [], insertionBonePatterns: ['calcaneus'],
    actionsText: '传递小腿三头肌跖屈力量', innervation: '肌腱本体感受由胫神经相关分支传递', studyNote: '人体最粗大的肌腱。',
  },
  {
    match: /\biliotibial tract\b/i, groupKey: 'iliotibial_tract', schematicId: 'iliotibial_tract', fmaId: 'FMA51048',
    nameZh: '髂胫束', nameJa: '腸脛靱帯', region: 'thigh_knee', layer: 'superficial',
    originText: '髂嵴与阔筋膜，接受臀大肌及阔筋膜张肌纤维', insertionText: '胫骨外侧髁 Gerdy 结节', originBonePatterns: ['hip bone'], insertionBonePatterns: ['tibia'],
    actionsText: '传递髋外展肌张力并稳定膝外侧', innervation: '筋膜本体感觉神经支配', studyNote: '大腿外侧增厚的筋膜带，并非独立肌腹。',
  },
  {
    match: /\bmedial pterygoid\b/i, groupKey: 'medial_pterygoid', schematicId: 'mastication', fmaId: 'FMA49047',
    nameZh: '翼内肌', nameJa: '内側翼突筋', region: 'head_neck', layer: 'deep',
    originText: '蝶骨翼突内侧板与上颌结节', insertionText: '下颌支内面及下颌角', originBonePatterns: ['sphenoid', 'maxilla'], insertionBonePatterns: ['mandible'],
    actionsText: '上提下颌并辅助前伸与侧向运动', innervation: '三叉神经下颌支（CN V3）', studyNote: '与咬肌共同形成下颌悬吊。',
  },
  {
    match: /\blateral pterygoid\b/i, groupKey: 'lateral_pterygoid', schematicId: 'mastication', fmaId: 'FMA49048',
    nameZh: '翼外肌', nameJa: '外側翼突筋', region: 'head_neck', layer: 'deep',
    originText: '蝶骨大翼与翼突外侧板', insertionText: '下颌颈、颞下颌关节囊与关节盘', originBonePatterns: ['sphenoid'], insertionBonePatterns: ['mandible'],
    actionsText: '双侧前伸下颌，单侧侧向运动并辅助张口', innervation: '三叉神经下颌支（CN V3）', studyNote: '上、下头共同控制下颌与关节盘。',
  },
];

CURATED_MUSCLE_PROFILES.push(...ADDITIONAL_CURATED_MUSCLE_PROFILES);

const BONE_ZH_RULES: Array<[RegExp, string, string, RegionId]> = [
  [/^sacrum$/i, '骶骨', '仙骨', 'pelvis_hip'],
  [/^coccyx$/i, '尾骨', '尾骨', 'pelvis_hip'],
  [/^atlas$/i, '寰椎 (C1)', '環椎 (C1)', 'head_neck'],
  [/^axis$/i, '枢椎 (C2)', '軸椎 (C2)', 'head_neck'],
  [/cervical vertebra/i, '颈椎', '頸椎', 'head_neck'],
  [/mandible/i, '下颌骨', '下顎骨', 'head_neck'],
  [/maxilla/i, '上颌骨', '上顎骨', 'head_neck'],
  [/zygomatic/i, '颧骨', '頬骨', 'head_neck'],
  [/temporal bone/i, '颞骨', '側頭骨', 'head_neck'],
  [/occipital/i, '枕骨', '後頭骨', 'head_neck'],
  [/parietal/i, '顶骨', '頭頂骨', 'head_neck'],
  [/frontal bone/i, '额骨', '前頭骨', 'head_neck'],
  [/sphenoid/i, '蝶骨', '蝶形骨', 'head_neck'],
  [/hyoid/i, '舌骨', '舌骨', 'head_neck'],
  [/nasal|lacrimal|ethmoid|vomer|palatine|concha/i, '颅面骨', '顔面骨', 'head_neck'],
  [/clavicle/i, '锁骨', '鎖骨', 'shoulder_arm'],
  [/scapula/i, '肩胛骨', '肩甲骨', 'shoulder_arm'],
  [/humerus/i, '肱骨', '上腕骨', 'shoulder_arm'],
  [/radius/i, '桡骨', '橈骨', 'shoulder_arm'],
  [/ulna/i, '尺骨', '尺骨', 'shoulder_arm'],
  [/manubrium/i, '胸骨柄', '胸骨柄', 'torso_core'],
  [/body of sternum/i, '胸骨体', '胸骨体', 'torso_core'],
  [/xiphoid/i, '剑突', '剣状突起', 'torso_core'],
  [/rib/i, '肋骨', '肋骨', 'torso_core'],
  [/thoracic vertebra/i, '胸椎', '胸椎', 'torso_core'],
  [/lumbar vertebra/i, '腰椎', '腰椎', 'torso_core'],
  [/hip bone/i, '髋骨（髂/坐/耻骨）', '寛骨', 'pelvis_hip'],
  [/sacr|coccy/i, '骶尾骨', '仙骨・尾骨', 'pelvis_hip'],
  [/femur/i, '股骨', '大腿骨', 'thigh_knee'],
  [/patella/i, '髌骨', '膝蓋骨', 'thigh_knee'],
  [/tibia/i, '胫骨', '脛骨', 'leg_foot'],
  [/fibula/i, '腓骨', '腓骨', 'leg_foot'],
  [/calcaneus/i, '跟骨', '踵骨', 'leg_foot'],
  [/talus/i, '距骨', '距骨', 'leg_foot'],
  [/navicular|cuboid|cuneiform|metatarsal|toe/i, '足骨', '足骨', 'leg_foot'],
  [/carpal|metacarpal|scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate|finger|thumb/i, '手骨', '手骨', 'shoulder_arm'],
];

const GENERIC_MUSCLE_TRANSLATIONS: Array<[RegExp, string]> = [
  [/pectoralis major/i, '胸大肌'],
  [/pectoralis minor/i, '胸小肌'],
  [/deltoid/i, '三角肌'],
  [/trapezius/i, '斜方肌'],
  [/biceps brachii/i, '肱二头肌'],
  [/triceps brachii/i, '肱三头肌'],
  [/coracobrachialis/i, '喙肱肌'],
  [/anconeus/i, '肘肌'],
  [/flexor carpi/i, '屈腕肌'],
  [/extensor carpi/i, '伸腕肌'],
  [/flexor digitorum/i, '指屈肌'],
  [/extensor digitorum/i, '指伸肌'],
  [/flexor pollicis/i, '拇屈肌'],
  [/extensor pollicis/i, '拇伸肌'],
  [/abductor pollicis/i, '拇展肌'],
  [/adductor pollicis/i, '拇收肌'],
  [/palmaris longus/i, '掌长肌'],
  [/intercostal/i, '肋间肌'],
  [/diaphragm/i, '膈肌'],
  [/multifidus/i, '多裂肌'],
  [/semispinalis/i, '半棘肌'],
  [/longus colli/i, '颈长肌'],
  [/longus capitis/i, '头长肌'],
  [/sternohyoid|omohyoid|thyrohyoid|mylohyoid|geniohyoid|digastric/i, '舌骨肌群'],
  [/orbicularis oculi/i, '眼轮匝肌'],
  [/orbicularis oris/i, '口轮匝肌'],
  [/frontalis|occipitofrontalis/i, '枕额肌'],
  [/zygomaticus/i, '颧肌'],
  [/buccinator/i, '颊肌'],
  [/platysma/i, '颈阔肌'],
  [/pterygoid/i, '翼肌'],
  [/gemellus/i, '孖肌'],
  [/pectineus/i, '耻骨肌'],
  [/gracilis/i, '股薄肌'],
  [/plantaris/i, '跖肌'],
  [/tibialis posterior/i, '胫骨后肌'],
  [/flexor hallucis/i, '拇长/短屈肌'],
  [/extensor hallucis/i, '拇长/短伸肌'],
  [/lumbrical|interosseous|abductor digiti|flexor digiti/i, '手足内在小肌'],
  [/tendon/i, '肌腱'],
  [/aponeurosis|fascia|retinaculum/i, '腱膜/筋膜'],
];

function detectSide(name: string): SideCode {
  if (/\bleft\b/i.test(name)) return 'left';
  if (/\bright\b/i.test(name)) return 'right';
  return 'midline';
}

function sidePrefixZh(side: SideCode): string {
  if (side === 'left') return '左';
  if (side === 'right') return '右';
  return '';
}

function sidePrefixJa(side: SideCode): string {
  if (side === 'left') return '左';
  if (side === 'right') return '右';
  return '';
}

function partSuffixZh(name: string): string {
  const n = name.toLowerCase();
  if (/semispinalis capitis/.test(n)) return '（头半棘肌）';
  if (/semispinalis cervicis/.test(n)) return '（颈半棘肌）';
  if (/semispinalis thoracis/.test(n)) return '（胸半棘肌）';
  if (/multifidus cervicis/.test(n)) return '（颈部）';
  if (/multifidus thoracis/.test(n)) return '（胸部）';
  if (/multifidus lumborum/.test(n)) return '（腰部）';
  if (/superior head of lateral pterygoid/.test(n)) return '（上头）';
  if (/inferior head of lateral pterygoid/.test(n)) return '（下头）';
  if (/vertical intermediate part.*longus colli/.test(n)) return '（垂直部）';
  if (/superior oblique part.*longus colli/.test(n)) return '（上斜部）';
  if (/inferior oblique part.*longus colli/.test(n)) return '（下斜部）';
  if (/humeral head.*pronator teres/.test(n)) return '（肱骨头）';
  if (/ulnar head.*pronator teres/.test(n)) return '（尺骨头）';
  if (n.includes('clavicular part')) return '（锁骨部）';
  if (n.includes('sternocostal part')) return '（胸肋部）';
  if (n.includes('abdominal part')) return '（腹部）';
  if (n.includes('acromial part')) return '（肩峰中束）';
  if (n.includes('spinal part')) return '（肩胛冈后束）';
  if (n.includes('descending part')) return '（上束/降部）';
  if (n.includes('transverse part')) return '（中束/横部）';
  if (n.includes('ascending part')) return '（下束/升部）';
  if (n.includes('superficial part')) return '（浅部）';
  if (n.includes('deep part')) return '（深部）';
  if (n.includes('long head')) return '（长头）';
  if (n.includes('short head')) return '（短头）';
  if (n.includes('lateral head')) return '（外侧头）';
  if (n.includes('medial head')) return '（内侧头）';
  if (n.includes('vastus lateralis')) return ' — 股外侧肌';
  if (n.includes('vastus medialis')) return ' — 股内侧肌';
  if (n.includes('vastus intermedius')) return ' — 股中间肌';
  if (n.includes('semitendinosus')) return ' — 半腱肌';
  if (n.includes('semimembranosus')) return ' — 半膜肌';
  if (n.includes('adductor longus')) return ' — 长收肌';
  if (n.includes('adductor brevis')) return ' — 短收肌';
  if (n.includes('adductor magnus')) return ' — 大收肌';
  if (n.includes('adductor minimus')) return ' — 小收肌';
  if (n.includes('gracilis')) return ' — 股薄肌';
  if (n.includes('pectineus')) return ' — 耻骨肌';
  if (n.includes('scalenus anterior')) return '（前斜角肌）';
  if (n.includes('scalenus medius')) return '（中斜角肌）';
  if (n.includes('scalenus posterior')) return '（后斜角肌）';
  if (n.includes('splenius capitis')) return '（头夹肌）';
  if (n.includes('splenius cervicis')) return '（颈夹肌）';
  if (n.includes('rhomboid major')) return '（大菱形肌）';
  if (n.includes('rhomboid minor')) return '（小菱形肌）';
  if (n.includes('obturator internus')) return '（闭孔内肌）';
  if (n.includes('obturator externus')) return '（闭孔外肌）';
  if (n.includes('fibularis longus')) return '（腓骨长肌）';
  if (n.includes('fibularis brevis')) return '（腓骨短肌）';
  if (n.includes('fibularis tertius')) return '（第三腓骨肌）';
  if (n.includes('pronator teres')) return '（旋前圆肌）';
  if (n.includes('pronator quadratus')) return '（旋前方肌）';
  if (n.includes('iliocostalis')) return '（髂肋肌）';
  if (n.includes('longissimus')) return '（最长肌）';
  if (/\bspinalis\b/.test(n)) return '（棘肌）';
  return '';
}

function classifyFallbackMuscleRegion(name: string): RegionId {
  const n = name.toLowerCase();
  if (
    /capitis|cervicis|colli|hyoid|gloss|pharyn|laryn|oculi|oris|nasal|auricul|buccin|zygomat|frontal|mental|platysma|pterygoid|mylohyoid|digastric|arytenoid|crico|thyro|staped|palat|orbicular|levator labii|depressor|risorius|procerus|corrugator/.test(
      n,
    )
  ) {
    return 'head_neck';
  }
  if (
    /deltoid|brachii|brachialis|coraco|anconeus|carpi|pollicis|indicis|hand|palmar|pronator|supinator|subscap|supraspin|infraspin|teres|rotator|thenar|hypothenar|ulnar|radial|digitorum.*(hand|profundus|superficialis)|opponens/.test(
      n,
    )
  ) {
    return 'shoulder_arm';
  }
  if (
    /glute|piriform|obturator|gemell|quadratus femoris|psoas|iliacus|pelvi|coccy|perine|anal|sphincter|levator ani|tensor fasciae/.test(
      n,
    )
  ) {
    return 'pelvis_hip';
  }
  if (/femoris|vastus|sartorius|gracilis|pectineus|adductor|semitend|semimemb|popliteus|articularis genus/.test(n)) {
    return 'thigh_knee';
  }
  if (/tibial|fibular|gastrocnem|soleus|plantar|hallucis|foot|pedis|calcane|toe|extensor digitorum longus|flexor digitorum longus|abductor hallucis/.test(n)) {
    return 'leg_foot';
  }
  return 'torso_core';
}

function classifyFallbackDepth(name: string): 'superficial' | 'deep' {
  const n = name.toLowerCase();
  if (/deep|profundus|internus|minimus|minor|interosseous|multifidus|rotatores|interspinal|intertransvers|suboccipital|transversus|longus colli|intercostal|diaphragm|popliteus|soleus|supinator|brachialis/.test(n)) {
    return 'deep';
  }
  return 'superficial';
}

function translateGenericMuscle(name: string, side: SideCode): string {
  for (const [re, zh] of GENERIC_MUSCLE_TRANSLATIONS) {
    if (re.test(name)) {
      return `${sidePrefixZh(side)}${zh}`;
    }
  }
  return `${sidePrefixZh(side)}${name}`;
}

function ordinalZh(name: string): string {
  const map: Record<string, string> = {
    first: '第1',
    second: '第2',
    third: '第3',
    fourth: '第4',
    fifth: '第5',
    sixth: '第6',
    seventh: '第7',
    eighth: '第8',
    ninth: '第9',
    tenth: '第10',
    eleventh: '第11',
    twelfth: '第12',
  };
  for (const [en, zh] of Object.entries(map)) {
    if (new RegExp(`\\b${en}\\b`, 'i').test(name)) return zh;
  }
  return '';
}

function buildMuscleRecord(
  raw: RawMuscleJson,
  meshName: string,
  curated: CuratedMuscleProfile,
  partitionSourceMesh?: string,
): StructureRecord {
  const side = detectSide(meshName);
  const suffix = partSuffixZh(meshName);
  const baseZh = curated.nameZh.split('（')[0].split(' / ')[0];
  const fmaId = raw.fmaId || curated.fmaId || '';
  return {
    meshName,
    kind: 'muscle',
    conceptId: fmaId || `bp3d:${raw.bpId || meshName}`,
    fmaId,
    bpId: raw.bpId || '',
    isTendon: curated.isTendon ?? Boolean(raw.isTendon),
    side,
    region: curated.region,
    layer: meshName.toLowerCase().includes('deep part') ? 'deep' : curated.layer,
    nameZh: `${sidePrefixZh(side)}${curated.useFullNameZh ? curated.nameZh : `${baseZh}${suffix}`}`,
    nameEn: meshName,
    nameJa: `${sidePrefixJa(side)}${curated.nameJa}`,
    groupKey: curated.groupKey,
    curated: true,
    originText: curated.originText,
    insertionText: curated.insertionText,
    originBonePatterns: curated.originBonePatterns,
    insertionBonePatterns: curated.insertionBonePatterns,
    actionsText: curated.actionsText,
    innervation: curated.innervation,
    studyNote: curated.studyNote,
    bundleColorHex: curated.bundleColorHex,
    bundleLabelZh: curated.bundleLabelZh,
    bundleOrder: curated.bundleOrder,
    partitionSourceMesh,
    schematicId: curated.schematicId,
    camera: curated.camera,
  };
}

function buildCatalog(): StructureRecord[] {
  const records: StructureRecord[] = [];

  for (const m of rawMuscles as RawMuscleJson[]) {
    if (isDuplicateMeshName(m.name)) continue;
    const splits = getPhysicalSplitDefinitions(m.name);
    if (splits.length > 0) {
      for (const split of splits) {
        const curated = getPhysicalBundleProfile(split.meshName);
        if (curated) records.push(buildMuscleRecord(m, split.meshName, curated, m.name));
      }
      continue;
    }
    const curated = CURATED_MUSCLE_PROFILES.find((p) => p.match.test(m.name));
    if (curated) {
      records.push(buildMuscleRecord(m, m.name, curated));
    } else {
      const side = detectSide(m.name);
      const region = classifyFallbackMuscleRegion(m.name);
      records.push({
        meshName: m.name,
        kind: 'muscle',
        conceptId: m.fmaId || `bp3d:${m.bpId || m.name}`,
        fmaId: m.fmaId || '',
        bpId: m.bpId || '',
        isTendon: Boolean(m.isTendon),
        side,
        region,
        layer: classifyFallbackDepth(m.name),
        nameZh: translateGenericMuscle(m.name, side),
        nameEn: m.name,
        nameJa: m.name,
        groupKey: m.name.toLowerCase().replace(/\b(left|right)\b/g, '').trim(),
        curated: false,
      });
    }
  }

  for (const b of rawBones as RawBoneJson[]) {
    if (isDuplicateMeshName(b.name)) continue;
    const side = detectSide(b.name);
    const ord = ordinalZh(b.name);
    let nameZh = `${sidePrefixZh(side)}${b.name}`;
    let nameJa = b.name;
    let region: RegionId = 'torso_core';
    let curated = false;

    for (const [re, zh, ja, reg] of BONE_ZH_RULES) {
      if (re.test(b.name)) {
        nameZh = `${sidePrefixZh(side)}${ord}${zh}`;
        nameJa = `${sidePrefixJa(side)}${ja}`;
        region = reg;
        curated = !/phalanx|metacarpal|metatarsal|toe|finger/i.test(b.name);
        break;
      }
    }

    records.push({
      meshName: b.name,
      kind: 'bone',
      conceptId: b.fmaId || `bp3d:${b.bpId || b.name}`,
      fmaId: b.fmaId || '',
      bpId: b.bpId || '',
      isTendon: false,
      side,
      region,
      layer: 'bone',
      nameZh,
      nameEn: b.name,
      nameJa,
      groupKey: b.name.toLowerCase().replace(/\b(left|right)\b/g, '').trim(),
      curated,
    });
  }

  return records;
}

export const ANATOMY_CATALOG: StructureRecord[] = buildCatalog();

export const CATALOG_BY_MESH: Map<string, StructureRecord> = new Map(
  ANATOMY_CATALOG.map((item) => [item.meshName, item]),
);

function normalizeMeshLookupKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\s_().,-]+/g, '')
    .trim();
}

const CANONICAL_BY_NORMALIZED: Map<string, string> = new Map(
  ANATOMY_CATALOG.map((item) => [normalizeMeshLookupKey(item.meshName), item.meshName]),
);

function getSourceRecord(meshName: string): StructureRecord {
  const direct = CATALOG_BY_MESH.get(meshName);
  if (direct) return direct;
  const splits = getPhysicalSplitDefinitions(meshName);
  const firstBundle = splits.find((split) => CATALOG_BY_MESH.has(split.meshName));
  return CATALOG_BY_MESH.get(firstBundle?.meshName ?? '') ?? {
    meshName,
    kind: 'muscle',
    conceptId: `mesh:${meshName}`,
    fmaId: '',
    bpId: '',
    isTendon: false,
    side: detectSide(meshName),
    region: 'torso_core',
    layer: 'superficial',
    nameZh: meshName,
    nameEn: meshName,
    nameJa: meshName,
    groupKey: meshName,
    curated: false,
  };
}

function getMuscleRecord(muscle: StructureRecord): StructureRecord {
  return muscle.curated ? muscle : getSourceRecord(muscle.meshName);
}

/** Resolve Three.js GLTFLoader sanitized node names (spaces -> underscores, etc.) back to canonical catalog meshName */
export function resolveCanonicalMeshName(rawName: string): string {
  if (CATALOG_BY_MESH.has(rawName)) return rawName;
  const spaced = rawName.replace(/_/g, ' ');
  if (CATALOG_BY_MESH.has(spaced)) return spaced;
  const strippedSuffix = rawName.replace(/(_\d+|\.\d+)$/, '');
  if (CATALOG_BY_MESH.has(strippedSuffix.replace(/_/g, ' '))) {
    return strippedSuffix.replace(/_/g, ' ');
  }
  const gastroMatch = /^(medial|lateral) head of (left|right) gastrocnemius$/i.exec(spaced.trim());
  if (gastroMatch) {
    const parent = `${gastroMatch[2].toLowerCase()} gastrocnemius`;
    if (CATALOG_BY_MESH.has(parent)) return parent;
  }
  const byNorm = CANONICAL_BY_NORMALIZED.get(normalizeMeshLookupKey(rawName));
  if (byNorm) return byNorm;
  const byNormStripped = CANONICAL_BY_NORMALIZED.get(normalizeMeshLookupKey(strippedSuffix));
  if (byNormStripped) return byNormStripped;
  const firstBundle = getPhysicalSplitDefinitions(spaced)[0];
  if (firstBundle && CATALOG_BY_MESH.has(firstBundle.meshName)) return firstBundle.meshName;
  return spaced;
}

export const MUSCLE_COUNT = ANATOMY_CATALOG.filter((x) => x.kind === 'muscle').length;
export const BONE_COUNT = ANATOMY_CATALOG.filter((x) => x.kind === 'bone').length;

export function getStructure(meshName: string | null): StructureRecord | null {
  if (!meshName) return null;
  const direct = CATALOG_BY_MESH.get(meshName);
  if (direct) return direct;
  if (meshName.toLowerCase() === 'linea alba') {
    return {
      meshName: 'linea alba',
      fmaId: 'FMA19925',
      conceptId: 'FMA19925',
      bpId: 'ZANAT_LINEA_ALBA',
      kind: 'muscle',
      side: 'midline',
      region: 'torso_core',
      layer: 'superficial',
      nameZh: '腹白线',
      nameEn: 'Linea alba',
      nameJa: '白線',
      groupKey: 'linea_alba',
      curated: false,
      isTendon: true,
    };
  }
  return null;
}

export function getMirrorMeshName(meshName: string): string | null {
  const record = CATALOG_BY_MESH.get(meshName);
  const partitionSourceMesh = record?.partitionSourceMesh;  const side = record?.side ?? detectSide(meshName);
  const candidate = partitionSourceMesh && side !== 'midline'
    ? partitionSourceMesh.replace(/\b(left|right)\b/i, side === 'left' ? 'right' : 'left')
    : null;
  if (candidate && getPhysicalSplitDefinitions(candidate).some((split) => CATALOG_BY_MESH.has(split.meshName))) {
    return candidate;
  }
  let mirroredCandidate: string | null = null;
  if (/\bleft\b/i.test(meshName)) {
    mirroredCandidate = meshName.replace(/\bleft\b/i, 'right');
  } else if (/\bright\b/i.test(meshName)) {
    mirroredCandidate = meshName.replace(/\bright\b/i, 'left');
  }
  if (mirroredCandidate && CATALOG_BY_MESH.has(mirroredCandidate)) {
    return mirroredCandidate;
  }
  return null;
}

export function matchMeshesByPatterns(
  patterns: string[],
  kind: 'muscle' | 'bone',
  preferredSide?: SideCode,
): string[] {
  if (!patterns.length) return [];
  const out = new Set<string>();
  const lowerPatterns = patterns.map((p) => p.toLowerCase());
  for (const item of ANATOMY_CATALOG) {
    if (item.kind !== kind) continue;
    const lowerName = item.meshName.toLowerCase();
    const matched = lowerPatterns.some((pat) => lowerName.includes(pat));
    if (!matched) continue;
    if (
      preferredSide &&
      preferredSide !== 'midline' &&
      item.side !== 'midline' &&
      item.side !== preferredSide
    ) {
      continue;
    }
    out.add(item.meshName);
  }
  return Array.from(out);
}

function sortAttachmentBones(bones: string[], side: SideCode): string[] {
  const rank = (bone: string): number => {
    const boneSide = detectSide(bone);
    if (side !== 'midline' && boneSide === side) return 0;
    if (boneSide === 'midline') return 1;
    return 2;
  };
  return [...bones].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export function getAttachmentBonesForMuscle(
  muscle: StructureRecord,
  bilateral: boolean,
): { originBones: string[]; insertionBones: string[] } {
  const sideFilter = bilateral ? undefined : muscle.side;
  const curated = getMuscleRecord(muscle);
  const originBones = matchMeshesByPatterns(
    curated.originBonePatterns ?? [],
    'bone',
    sideFilter,
  );
  const insertionBones = matchMeshesByPatterns(
    curated.insertionBonePatterns ?? [],
    'bone',
    sideFilter,
  );
  return {
    originBones: sortAttachmentBones(originBones, muscle.side),
    insertionBones: sortAttachmentBones(insertionBones, muscle.side),
  };
}

export function getPrimarySideAttachmentBones(
  muscle: StructureRecord,
): { originBones: string[]; insertionBones: string[] } {
  const onlyPrimarySide = (bones: string[]): string[] => bones.filter((bone) => {
    const boneSide = detectSide(bone);
    return boneSide === 'midline' || boneSide === muscle.side;
  });
  const attachments = getAttachmentBonesForMuscle(muscle, false);
  return {
    originBones: onlyPrimarySide(attachments.originBones),
    insertionBones: onlyPrimarySide(attachments.insertionBones),
  };
}

export function getAttachedMusclesForBone(bone: StructureRecord): StructureRecord[] {
  const boneLower = bone.meshName.toLowerCase();
  const hits: StructureRecord[] = [];
  for (const item of ANATOMY_CATALOG) {
    if (item.kind !== 'muscle' || !item.curated) continue;
    if (
      bone.side !== 'midline' &&
      item.side !== 'midline' &&
      item.side !== bone.side
    ) {
      continue;
    }
    const pats = [
      ...(item.originBonePatterns ?? []),
      ...(item.insertionBonePatterns ?? []),
    ];
    if (pats.some((p) => boneLower.includes(p.toLowerCase()))) {
      hits.push(item);
    }
  }
  return hits;
}

export function getDisplayTitle(item: StructureRecord, lang: 'zh' | 'en' | 'ja'): string {
  if (lang === 'zh') return item.nameZh;
  if (lang === 'ja') return item.nameJa;
  return item.nameEn;
}
