import rawMuscles from '../../data/raw/mesh_mapping.json';
import rawBones from '../../data/raw/bone_mapping.json';
import type {
  CameraTargetSpec,
  RegionId,
  SideCode,
  StructureRecord,
} from './types';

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
    match: /pectoralis major/i,
    groupKey: 'pectoralis_major',
    nameZh: '胸大肌',
    nameJa: '大胸筋',
    region: 'torso_core',
    layer: 'superficial',
    originText: '锁骨内侧半（锁骨部）、胸骨与第 1–6 肋软骨（胸肋部）、腹直肌鞘前层（腹部）',
    insertionText: '肱骨大结节嵴（结节间沟外侧唇）',
    originBonePatterns: [
      'clavicle',
      'body of sternum',
      'manubrium',
      'first rib',
      'second rib',
      'third rib',
      'fourth rib',
      'fifth rib',
      'sixth rib',
    ],
    insertionBonePatterns: ['humerus'],
    actionsText: '肩关节水平内收、内旋；锁骨部协助肩关节前屈，胸肋部协助伸展',
    innervation: '胸外侧神经（C5–C7）与胸内侧神经（C8–T1）',
    studyNote: 'BodyExplorer 拆分为锁骨部、胸肋部与腹部三束，可分别查看不同纤维走向的力学差异。',
    camera: { position: [0.24, 1.32, 0.78], target: [0, 1.28, 0.04] },
  },
  {
    match: /pectoralis minor/i,
    groupKey: 'pectoralis_minor',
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
    match: /deltoid/i,
    groupKey: 'deltoid',
    nameZh: '三角肌',
    nameJa: '三角筋',
    region: 'shoulder_arm',
    layer: 'superficial',
    originText: '锁骨外侧 1/3（前束/锁骨部）、肩峰外侧缘（中束/肩峰部）、肩胛冈下唇（后束/肩胛冈部）',
    insertionText: '肱骨外侧面三角肌粗隆',
    originBonePatterns: ['clavicle', 'scapula'],
    insertionBonePatterns: ['humerus'],
    actionsText: '前束：肩前屈与内旋；中束：肩外展（15°–90°主动力）；后束：肩后伸与外旋',
    innervation: '腋神经（C5–C6）',
    studyNote: '覆盖肩关节的三大纤维束已独立拆模，是肩关节屈曲/外展图版的核心结构。',
    camera: { position: [0.58, 1.36, 0.62], target: [0.16, 1.32, 0] },
  },
  {
    match: /trapezius/i,
    groupKey: 'trapezius',
    nameZh: '斜方肌',
    nameJa: '僧帽筋',
    region: 'torso_core',
    layer: 'superficial',
    originText: '枕外隆突、项韧带、C7–T12 棘突（分为降部/上束、横部/中束、升部/下束）',
    insertionText: '锁骨外侧 1/3、肩峰及肩胛冈上唇',
    originBonePatterns: ['occipital bone', 'thoracic vertebra', 'seventh cervical vertebra'],
    insertionBonePatterns: ['clavicle', 'scapula'],
    actionsText: '上束上提并上回旋肩胛；中束后缩肩胛；下束下压并协同上回旋肩胛',
    innervation: '副神经（CN XI）运动支及 C3–C4 本体感觉支',
    studyNote: '模型已拆分为上束（降部）、中束（横部）和下束（升部），便于理解肩胛骨力偶平衡。',
    camera: { position: [0.22, 1.38, -0.84], target: [0, 1.32, 0] },
  },
  {
    match: /latissimus dorsi/i,
    groupKey: 'latissimus_dorsi',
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
    match: /biceps brachii/i,
    groupKey: 'biceps_brachii',
    nameZh: '肱二头肌',
    nameJa: '上腕二頭筋',
    region: 'shoulder_arm',
    layer: 'superficial',
    originText: '长头：肩胛骨盂上结节；短头：肩胛骨喙突尖',
    insertionText: '桡骨粗隆及前臂筋膜（肱二头肌腱膜）',
    originBonePatterns: ['scapula'],
    insertionBonePatterns: ['radius'],
    actionsText: '强力旋后前臂、屈曲肘关节，并协助肩关节前屈',
    innervation: '肌皮神经（C5–C6）',
    studyNote: 'AnatoBase 制作过程页示例（frame 001→006 上腕二頭筋・回外）：当肘屈 90° 时是前臂最强的旋后肌。',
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
    match: /triceps brachii/i,
    groupKey: 'triceps_brachii',
    nameZh: '肱三头肌',
    nameJa: '上腕三頭筋',
    region: 'shoulder_arm',
    layer: 'superficial',
    originText: '长头：肩胛骨盂下结节；外侧头：肱骨背面桡神经沟上方；内侧头：桡神经沟下方',
    insertionText: '尺骨鹰嘴',
    originBonePatterns: ['scapula', 'humerus'],
    insertionBonePatterns: ['ulna'],
    actionsText: '伸展肘关节（全部三头）；长头同时协助肩关节后伸与内收',
    innervation: '桡神经（C6–C8）',
    studyNote: '模型精确拆分了长头、外侧头、内侧头三块独立网格。',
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
    match: /pronator teres|pronator quadratus/i,
    groupKey: 'pronators',
    nameZh: '旋前肌（旋前圆肌/方肌）',
    nameJa: '円回内筋・方形回内筋',
    region: 'shoulder_arm',
    layer: 'deep',
    originText: '肱骨内上髁与尺骨冠突（旋前圆肌）；尺骨远端前内面（旋前方肌）',
    insertionText: '桡骨外侧面中部与远端前表面',
    originBonePatterns: ['humerus', 'ulna'],
    insertionBonePatterns: ['radius'],
    actionsText: '前臂旋前（掌心转向后/下），旋前圆肌辅助屈肘',
    innervation: '正中神经（C6–T1）',
    studyNote: '与肱二头肌/旋后肌互为拮抗肌。',
  },
  {
    match: /rectus abdominis/i,
    groupKey: 'rectus_abdominis',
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
    match: /iliocostalis|longissimus|spinalis/i,
    groupKey: 'erector_spinae',
    nameZh: '竖脊肌群（髂肋/最长/棘肌）',
    nameJa: '脊柱起立筋',
    region: 'torso_core',
    layer: 'deep',
    originText: '骶骨背面、髂嵴后部、腰椎与胸椎棘突及横突',
    insertionText: '各段肋骨角、胸颈椎横突/棘突及颞骨乳突',
    originBonePatterns: ['hip bone', 'lumbar vertebra', 'thoracic vertebra'],
    insertionBonePatterns: ['rib', 'thoracic vertebra', 'cervical vertebra'],
    actionsText: '双侧收缩强力伸展脊柱并抗重力维持直立；单侧收缩同侧侧屈',
    innervation: '脊神经后支',
    studyNote: '由外向内依次为髂肋肌、最长肌、棘肌三纵列，贯穿腰胸颈全段。',
    camera: { position: [0.24, 1.18, -0.88], target: [0, 1.15, 0] },
  },
  {
    match: /quadratus lumborum/i,
    groupKey: 'quadratus_lumborum',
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
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['femur'],
    actionsText: '屈曲髋关节，并在站立时前倾骨盆',
    innervation: '股神经（L2–L3）',
    studyNote: '铺满骨盆内壁髂窝，与腰大肌汇合止于股骨小转子。',
  },
  {
    match: /gluteus maximus/i,
    groupKey: 'gluteus_maximus',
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
    originBonePatterns: ['hip bone'],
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
    groupKey: 'rectus_femoris',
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
    match: /vastus lateralis|vastus medialis|vastus intermedius/i,
    groupKey: 'vastus_group',
    nameZh: '股外侧/内侧/中间肌',
    nameJa: '外側・内側・中間広筋',
    region: 'thigh_knee',
    layer: 'superficial',
    originText: '股骨大转子、粗线内外侧唇及股骨干前外侧面',
    insertionText: '髌骨各缘及经髌韧带止于胫骨粗隆',
    originBonePatterns: ['femur'],
    insertionBonePatterns: ['patella', 'tibia'],
    actionsText: '单关节强力伸展膝关节；股内侧斜肌 (VMO) 负责终末伸膝髌骨内侧轨迹稳定',
    innervation: '股神经（L2–L4）',
    studyNote: '与股直肌共同组成股四头肌；股中间肌位于股直肌深面。',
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
    match: /biceps femoris/i,
    groupKey: 'biceps_femoris',
    nameZh: '股二头肌',
    nameJa: '大腿二頭筋',
    region: 'thigh_knee',
    layer: 'superficial',
    originText: '长头：坐骨结节；短头：股骨粗线外侧唇下半',
    insertionText: '腓骨头外侧面',
    originBonePatterns: ['hip bone', 'femur'],
    insertionBonePatterns: ['fibula'],
    actionsText: '屈曲膝关节并外旋小腿；长头强力伸展髋关节',
    innervation: '长头：坐骨神经胫神经部；短头：腓总神经部',
    studyNote: '腘绳肌外侧成员，屈膝时在膝后外侧可触摸到其清晰粗大肌腱。',
    camera: { position: [0.38, 0.68, -0.84], target: [0, 0.64, 0] },
  },
  {
    match: /semitendinosus|semimembranosus/i,
    groupKey: 'medial_hamstrings',
    nameZh: '半腱肌 / 半膜肌',
    nameJa: '半腱様筋・半膜様筋',
    region: 'thigh_knee',
    layer: 'superficial',
    originText: '坐骨结节',
    insertionText: '胫骨近端内侧面（半腱肌入鹅足，半膜肌止于胫骨内侧髁后部）',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['tibia'],
    actionsText: '伸展髋关节、屈曲膝关节并在屈膝位内旋小腿',
    innervation: '坐骨神经胫神经部（L5–S2）',
    studyNote: '组成内侧腘绳肌群，与外侧股二头肌平衡控制胫骨旋转。',
  },
  {
    match: /adductor (longus|brevis|magnus|minimus)|gracilis|pectineus/i,
    groupKey: 'hip_adductors',
    nameZh: '髋内收肌群（长/短/大内收肌、股薄肌、耻骨肌）',
    nameJa: '内転筋群',
    region: 'thigh_knee',
    layer: 'deep',
    originText: '耻骨支、坐骨支及坐骨结节',
    insertionText: '股骨粗线内侧唇、内收肌结节及胫骨鹅足（股薄肌）',
    originBonePatterns: ['hip bone'],
    insertionBonePatterns: ['femur', 'tibia'],
    actionsText: '内收髋关节、稳定步态骨盆；大内收肌后束协同强力伸髋',
    innervation: '闭孔神经（L2–L4），大内收肌后部含坐骨神经支',
    studyNote: '内收肌不仅负责夹腿，更是单腿支撑与深蹲底部稳定骨盆的重要肌群。',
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
    match: /fibularis/i,
    groupKey: 'fibularis',
    nameZh: '腓骨长/短/第三肌',
    nameJa: '長・短腓骨筋',
    region: 'leg_foot',
    layer: 'superficial',
    originText: '腓骨头及腓骨外侧面',
    insertionText: '第 1 跖骨底/内侧楔骨（长肌）及第 5 跖骨粗隆（短肌）',
    originBonePatterns: ['fibula'],
    insertionBonePatterns: ['first metatarsal', 'fifth metatarsal'],
    actionsText: '足外翻与辅助踝跖屈，动态稳定外踝防内翻扭伤',
    innervation: '腓浅神经（L5–S1）',
    studyNote: '沿小腿外侧下行绕过外踝后方，与胫骨前肌共同构成足底「马镫悬吊」。',
  },
];

const BONE_ZH_RULES: Array<[RegExp, string, string, RegionId]> = [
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
  if (n.includes('spinalis')) return '（棘肌）';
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

function buildCatalog(): StructureRecord[] {
  const records: StructureRecord[] = [];

  for (const m of rawMuscles as RawMuscleJson[]) {
    const side = detectSide(m.name);
    const curated = CURATED_MUSCLE_PROFILES.find((p) => p.match.test(m.name));
    if (curated) {
      const suffix = partSuffixZh(m.name);
      const baseZh = curated.nameZh.split('（')[0].split(' / ')[0];
      records.push({
        meshName: m.name,
        kind: 'muscle',
        conceptId: m.fmaId || `bp3d:${m.bpId || m.name}`,
        fmaId: m.fmaId || '',
        bpId: m.bpId || '',
        isTendon: Boolean(m.isTendon),
        side,
        region: curated.region,
        layer: m.name.toLowerCase().includes('deep part') ? 'deep' : curated.layer,
        nameZh: `${sidePrefixZh(side)}${baseZh}${suffix}`,
        nameEn: m.name,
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
        camera: curated.camera,
      });
    } else {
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

/** Resolve Three.js GLTFLoader sanitized node names (spaces -> underscores, etc.) back to canonical catalog meshName */
export function resolveCanonicalMeshName(rawName: string): string {
  if (CATALOG_BY_MESH.has(rawName)) return rawName;
  const spaced = rawName.replace(/_/g, ' ');
  if (CATALOG_BY_MESH.has(spaced)) return spaced;
  const strippedSuffix = rawName.replace(/(_\d+|\.\d+)$/, '');
  if (CATALOG_BY_MESH.has(strippedSuffix.replace(/_/g, ' '))) {
    return strippedSuffix.replace(/_/g, ' ');
  }
  const byNorm = CANONICAL_BY_NORMALIZED.get(normalizeMeshLookupKey(rawName));
  if (byNorm) return byNorm;
  const byNormStripped = CANONICAL_BY_NORMALIZED.get(normalizeMeshLookupKey(strippedSuffix));
  if (byNormStripped) return byNormStripped;
  return spaced;
}

export const MUSCLE_COUNT = ANATOMY_CATALOG.filter((x) => x.kind === 'muscle').length;
export const BONE_COUNT = ANATOMY_CATALOG.filter((x) => x.kind === 'bone').length;

export function getStructure(meshName: string | null): StructureRecord | null {
  if (!meshName) return null;
  return CATALOG_BY_MESH.get(meshName) ?? null;
}

export function getMirrorMeshName(meshName: string): string | null {
  let candidate: string | null = null;
  if (/\bleft\b/i.test(meshName)) {
    candidate = meshName.replace(/\bleft\b/i, 'right');
  } else if (/\bright\b/i.test(meshName)) {
    candidate = meshName.replace(/\bright\b/i, 'left');
  }
  if (candidate && CATALOG_BY_MESH.has(candidate)) {
    return candidate;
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

export function getAttachmentBonesForMuscle(
  muscle: StructureRecord,
  bilateral: boolean,
): { originBones: string[]; insertionBones: string[] } {
  const sideFilter = bilateral ? undefined : muscle.side;
  const originBones = matchMeshesByPatterns(
    muscle.originBonePatterns ?? [],
    'bone',
    sideFilter,
  );
  const insertionBones = matchMeshesByPatterns(
    muscle.insertionBonePatterns ?? [],
    'bone',
    sideFilter,
  );
  return { originBones, insertionBones };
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
