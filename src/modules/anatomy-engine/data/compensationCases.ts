import type { CompensationCase } from '../types';

export const COMPENSATION_CASES: CompensationCase[] = [
  {
    id: 'hip-abduction-tfl-hijack',
    titleZh: '髋外展 / 单腿支撑：阔筋膜张肌 (TFL) 代偿臀中肌',
    titleEn: 'Hip Abduction: TFL Hijacking Gluteus Medius',
    region: 'pelvis_hip',
    triggerAction: '侧卧抬腿、单腿站立、步行支撑期',
    summaryZh:
      '最经典的髋外侧代偿：当臀中肌后束募集不足时，位于髂前上棘下方的阔筋膜张肌 (TFL) 抢先发力把大腿向前上方扯起并带出股骨内旋，长期引发大转子滑囊区发紧与髂胫束摩擦。',
    intendedPatterns: ['left gluteus medius', 'left gluteus minimus'],
    stabilizerPatterns: ['left internal oblique', 'left piriformis'],
    hijackerPatterns: ['left tensor fasciae latae', 'left quadratus lumborum', 'left rectus femoris'],
    overloadedBonePatterns: ['left femur', 'left hip bone'],
    idealMechanism:
      '理想状态：骨盆垂直锁定，臀中肌与臀小肌在略微后伸平面纯粹外展股骨，大转子外侧稳定承力，腰侧与髋前外侧保持柔软。',
    compensationMechanism:
      '代偿现场：臀中肌掉线，腿向前飘且脚尖朝天，TFL 与腰方肌（琥珀色）强势接管，拉紧髂胫束并把骨盆顶向肋骨。',
    correctionCues: [
      '背贴墙参考线，抬腿轨迹略偏身体后方 5°–10°',
      '脚尖保持水平朝前或微朝下，严禁脚尖向上旋开',
      '高度控制在 25°–35°，手按侧腰确认腰方肌未提前折叠',
    ],
    safetyNote: '大转子区若已有滑囊炎或弹响，切勿直接用硬滚轴狂压骨突点，应松解上游 TFL 肌腹。',
    camera: { position: [0.82, 0.92, 0.34], target: [0.05, 0.86, 0] },
    recommendedLayer: 'all',
    idealArrows: [
      {
        id: 'abd-ideal',
        kind: 'arc',
        origin: [0.11, 0.84, 0],
        axisOrEnd: [0, 0, -1],
        startRadial: [0, -0.18, 0],
        sweepDeg: 45,
        tone: 'primary',
        label: '纯冠状面外展',
      },
    ],
    compensationArrows: [
      {
        id: 'abd-comp-fwd',
        kind: 'linear',
        origin: [0.14, 0.82, 0.06],
        axisOrEnd: [0.24, 0.92, 0.18],
        tone: 'warning',
        label: 'TFL 向前上方斜扯',
      },
    ],
    symptomKeywords: ['TFL代偿', '大转子弹响', '髂胫束紧', '髋外侧酸', '臀中肌找不到发力'],
  },
  {
    id: 'hip-extension-lumbar-hijack',
    titleZh: '伸髋发力：腰段竖脊肌与腘绳肌代偿臀大肌',
    titleEn: 'Hip Extension: Lumbar Erectors & Hamstrings Hijacking Glute Max',
    region: 'pelvis_hip',
    triggerAction: '臀桥、硬拉顶髋、后踢腿、上台阶',
    summaryZh:
      '久坐人群伸髋时常见发力顺序错乱：臀大肌延迟激活，腰段竖脊肌抢先收缩造成腰椎过伸顶腰，同时大腿后侧腘绳肌过度发力甚至抽筋。',
    intendedPatterns: ['gluteus maximus'],
    stabilizerPatterns: ['transversus abdominis', 'internal oblique', 'gluteus medius'],
    hijackerPatterns: [
      'iliocostalis lumborum',
      'longissimus thoracis',
      'quadratus lumborum',
      'long head of left biceps femoris',
      'long head of right biceps femoris',
    ],
    overloadedBonePatterns: ['lumbar vertebra', 'sacrum'],
    idealMechanism:
      '理想状态：腹壁先锁定肋骨-骨盆中立位，臀大肌率先主导股骨后伸，腰椎零额外过伸剪切。',
    compensationMechanism:
      '代偿现场：肋骨外翻挺肚子，腰段竖脊肌（琥珀色）拼命反弓把髋顶高，下腰椎后柱小关节承受额外伸展负荷。',
    correctionCues: [
      '起步前先长呼气收拢下肋，做微幅骨盆后倾锁住腰椎',
      '顶峰高度以「肩-髋-膝成直线」为准，严禁继续顶高反弓',
      '脚跟略靠近臀部 3–5 cm 可显著降低腘绳肌抢工',
    ],
    safetyNote: '腰椎保护提示：疲劳状态下应控制伸髋幅度，避免靠大幅度腰椎过伸代偿。',
    camera: { position: [0.76, 0.94, -0.78], target: [0, 0.88, 0] },
    idealArrows: [
      {
        id: 'ext-ideal',
        kind: 'arc',
        origin: [0.11, 0.84, 0],
        axisOrEnd: [1, 0, 0],
        startRadial: [0, -0.18, 0],
        sweepDeg: -40,
        tone: 'primary',
        label: '纯髋关节后伸',
      },
    ],
    compensationArrows: [
      {
        id: 'ext-comp-lumbar',
        kind: 'arc',
        origin: [0.08, 1.02, -0.05],
        axisOrEnd: [1, 0, 0],
        startRadial: [0, 0.14, 0],
        sweepDeg: 55,
        tone: 'warning',
        label: '腰椎过伸代偿反弓',
      },
    ],
    symptomKeywords: ['臀桥腰酸', '练臀腰疼', '竖脊肌代偿', '腘绳肌抽筋', '腰椎过伸'],
  },
  {
    id: 'deep-squat-pelvic-shift',
    titleZh: '深屈髋 / 深蹲：骨盆偏移与髋前侧夹挤代偿',
    titleEn: 'Deep Hip Flexion: Pelvic Shift & Anterior Impingement Compensation',
    region: 'pelvis_hip',
    triggerAction: '深蹲底部、硬拉低位、深屈髋前弯',
    summaryZh:
      '当一侧髋关节屈髋活动度受限时，身体会在深蹲底部自动把骨盆向对侧旋转/偏移绕开卡顿，同时腰方肌与 TFL 紧绷代偿、骨盆后卷（Butt Wink）。',
    intendedPatterns: ['gluteus maximus', 'gluteus medius', 'rectus femoris', 'vastus medialis'],
    stabilizerPatterns: ['transversus abdominis', 'adductor magnus'],
    hijackerPatterns: ['left tensor fasciae latae', 'right quadratus lumborum', 'iliocostalis lumborum'],
    overloadedBonePatterns: ['left hip bone', 'left femur', 'lumbar vertebra', 'sacrum'],
    idealMechanism:
      '理想状态：双髋在各自舒适无夹挤深度内对称屈髋，膝盖追踪第 2–3 脚趾，骨盆保持居中水平无旋转偏移。',
    compensationMechanism:
      '代偿现场：超出当前髋关节舒适活动度后前侧软组织易受挤压，骨盆被迫偏移旋转且下腰卷圆，腰方肌与 TFL 接管稳态。',
    correctionCues: [
      '用坐箱/限位锁定无夹挤安全深度，绝不强求蹲到底',
      '微调站距与脚尖外展 15°–25° 为股骨颈让出前上间隙',
      '下蹲前先呼气稳住胸廓-骨盆堆叠，观察镜中骨盆是否跑偏',
    ],
    safetyNote: '通用关节提示：深屈髋时避免伴随明显髋内旋，若出现前侧卡顿应及时减小下蹲深度。',
    camera: { position: [0.58, 0.86, 0.94], target: [0, 0.82, 0] },
    idealArrows: [
      {
        id: 'sq-ideal',
        kind: 'linear',
        origin: [0, 0.9, 0.14],
        axisOrEnd: [0, 0.72, 0.14],
        tone: 'primary',
        label: '居中垂直下坐',
      },
    ],
    compensationArrows: [
      {
        id: 'sq-comp-shift',
        kind: 'arc',
        origin: [0, 0.86, 0.12],
        axisOrEnd: [0, 1, 0],
        startRadial: [0, 0, 0.2],
        sweepDeg: -58,
        tone: 'warning',
        label: '深蹲骨盆偏斜回旋',
      },
    ],
    symptomKeywords: ['深蹲偏斜', '腹股沟夹挤', '髋前夹挤', '骨盆眨眼', '髋前卡顿'],
  },
  {
    id: 'thoracic-rot-lumbar-shoulder-hijack',
    titleZh: '胸椎旋转：扭腰 + 甩肩代偿胸椎活动度不足',
    titleEn: 'Thoracic Rotation: Lumbar Twist & Shoulder Protraction Hijack',
    region: 'torso_core',
    triggerAction: '坐姿转体、挥拍/转躯、靠墙旋转测试',
    summaryZh:
      '胸椎僵硬时，人会下意识靠骨盆滑动扭腰（拉扯腰椎小关节）或把前侧肩头向内猛扣、脖子硬拧来“凑”出转体角度，真正负责胸椎旋转的腹斜肌斜向链并未有效做功。',
    intendedPatterns: ['left external oblique', 'right internal oblique', 'right longissimus thoracis'],
    stabilizerPatterns: ['transversus abdominis', 'right serratus anterior'],
    hijackerPatterns: [
      'right quadratus lumborum',
      'descending part of right trapezius',
      'right pectoralis minor',
      'right sternocleidomastoid',
    ],
    overloadedBonePatterns: ['lumbar vertebra', 'cervical vertebra'],
    idealMechanism:
      '理想状态：双膝夹砖锁死骨盆，下段肋骨随呼气由左侧腹外斜肌 + 右侧腹内斜肌带动胸廓平稳水平右旋。',
    compensationMechanism:
      '代偿现场：骨盆跟着滑动、同侧腰方肌拧腰，同时上斜方肌/胸小肌与胸锁乳突肌（琥珀色）硬扯肩颈凑幅度。',
    correctionCues: [
      '双膝夹砖并低头看膝盖是否错位，膝一动即停',
      '双手抱胸或轻搭双肩，禁止抱头硬扳颈椎',
      '用慢呼气先收下肋再旋转，幅度以胸骨朝向为准而非视线',
    ],
    camera: { position: [0.54, 1.24, 0.92], target: [0, 1.18, 0] },
    idealArrows: [
      {
        id: 'trot-ideal',
        kind: 'arc',
        origin: [0, 1.22, 0],
        axisOrEnd: [0, 1, 0],
        startRadial: [0, 0, 0.2],
        sweepDeg: 65,
        tone: 'primary',
        label: '纯胸廓水平旋转',
      },
    ],
    compensationArrows: [
      {
        id: 'trot-comp-lumbar',
        kind: 'arc',
        origin: [0, 0.98, 0],
        axisOrEnd: [0, 1, 0],
        startRadial: [0, 0, 0.2],
        sweepDeg: 55,
        tone: 'warning',
        label: '腰椎/骨盆代偿拧转',
      },
    ],
    symptomKeywords: ['转体腰疼', '胸椎转不动', '甩肩代偿', '拧腰'],
  },
  {
    id: 'overhead-shrug-upper-trap-hijack',
    titleZh: '手臂上举 / 拉推：上斜方肌耸肩代偿前锯肌与下斜方肌',
    titleEn: 'Overhead Reach: Upper Trap Shrug Hijacking Serratus & Lower Trap',
    region: 'shoulder_arm',
    triggerAction: '手臂过顶上举、高位下拉、肩推',
    summaryZh:
      '手臂上举过 90° 需要前锯肌与下斜方肌协同让肩胛骨平滑上回旋；一旦二者发力不足，上斜方肌与肩胛提肌便直接把整块肩胛骨垂直耸向耳朵，挤窄肩峰下间隙。',
    intendedPatterns: [
      'right serratus anterior',
      'ascending part of right trapezius',
      'clavicular part of right deltoid',
    ],
    stabilizerPatterns: ['right infraspinatus muscle', 'right supraspinatus'],
    hijackerPatterns: [
      'descending part of right trapezius',
      'right levator scapulae',
      'right pectoralis minor',
    ],
    overloadedBonePatterns: ['right scapula', 'right clavicle', 'right humerus'],
    idealMechanism:
      '理想状态：前锯肌拉动肩胛下角向外前方滑行，下斜方肌下压内侧缘形成上回旋力偶，颈侧保持修长放松。',
    compensationMechanism:
      '代偿现场：上斜方肌与肩胛提肌（琥珀色）垂直上拽耸肩，胸小肌拉前倾，极易诱发肩峰撞击与斜方肌酸僵。',
    correctionCues: [
      '上举前先体会「肩胛下角向前绕肋骨滑动」而非向上提肩',
      '对着镜子确认锁骨与耳朵之间始终留出清晰空隙',
      '先用轻阻靠墙滑壁建立前锯肌发力感，再加负重',
    ],
    camera: { position: [-0.64, 1.38, -0.74], target: [-0.12, 1.32, 0] },
    idealArrows: [
      {
        id: 'scap-up-rot',
        kind: 'arc',
        origin: [-0.12, 1.32, -0.1],
        axisOrEnd: [0, 0, 1],
        startRadial: [0, -0.1, 0],
        sweepDeg: -55,
        tone: 'primary',
        label: '肩胛平滑上回旋',
      },
    ],
    compensationArrows: [
      {
        id: 'scap-shrug-up',
        kind: 'linear',
        origin: [-0.14, 1.38, -0.06],
        axisOrEnd: [-0.14, 1.54, -0.06],
        tone: 'warning',
        label: '垂直耸肩代偿',
      },
    ],
    symptomKeywords: ['耸肩', '斜方肌酸', '举手肩痛', '肩峰撞击', '下拉脖子累'],
  },
  {
    id: 'hip-er-ql-pelvic-tilt-hijack',
    titleZh: '髋外旋抗阻：腰方肌翻盆代偿深层外旋六肌',
    titleEn: 'Hip External Rotation: QL Pelvic Tilt Hijacking Deep Rotators',
    region: 'pelvis_hip',
    triggerAction: '90/90 髋外旋、蚌式开合、盘腿',
    summaryZh:
      '深层外旋六肌（梨状肌、闭孔内/外肌、股方肌）体积小且位置深，在阻力偏大时极易被腰方肌翻盆和 TFL 借力掩盖，看起来脚转了，实际上是整个骨盆向后倒了。',
    intendedPatterns: [
      'left piriformis',
      'left obturator internus',
      'left quadratus femoris',
      'left obturator externus',
      'left gemellus superior',
      'left gemellus inferior',
    ],
    stabilizerPatterns: ['left gluteus medius', 'left internal oblique'],
    hijackerPatterns: ['left quadratus lumborum', 'left tensor fasciae latae'],
    overloadedBonePatterns: ['left hip bone', 'lumbar vertebra', 'sacrum'],
    idealMechanism:
      '理想状态：双侧坐骨与髂前上棘纹丝不动，纯由大转子后深层短肌绕股骨长轴精确外旋股骨头。',
    compensationMechanism:
      '代偿现场：阻力超载后腰方肌与 TFL（琥珀色）把整片骨盆向后外侧掀翻，深层外旋肌几乎零有效刺激。',
    correctionCues: [
      '换用更轻的弹力带，以「骨盆绝对静止」为唯一达标线',
      '双手轻扣双侧 ASIS，一旦察觉骨盆后翻立即停住幅度',
      '切换「剥离浅层」观察梨状肌与股方肌的真实深层走向',
    ],
    camera: { position: [0.46, 0.88, -0.7], target: [0.05, 0.84, 0] },
    recommendedLayer: 'deep',
    idealArrows: [
      {
        id: 'hiper-ideal',
        kind: 'arc',
        origin: [0.1, 0.82, -0.02],
        axisOrEnd: [0, 1, 0],
        startRadial: [0, 0, -0.13],
        sweepDeg: -60,
        tone: 'primary',
        label: '股骨纯轴向外旋',
      },
    ],
    compensationArrows: [
      {
        id: 'hiper-comp-ql',
        kind: 'linear',
        origin: [0.14, 0.94, -0.06],
        axisOrEnd: [0.14, 1.08, -0.06],
        tone: 'warning',
        label: '腰方肌提髋翻盆',
      },
    ],
    symptomKeywords: ['蚌式没感觉', '髋外旋翻盆', '深层外旋肌', '腰方肌代偿'],
  },
  {
    id: 'knee-flex-popliteus-unlock-fail',
    titleZh: '屈膝启动：腘肌失活引发外侧半月板剪切与腓肠肌代偿',
    titleEn: 'Knee Unlocking: Popliteus Inhibition & Lateral Meniscus Shear',
    region: 'thigh_knee',
    triggerAction: '直膝起步屈膝、下楼梯、深蹲起步',
    summaryZh:
      '膝完全伸直时处于旋扣锁定态，起步屈膝必须靠膝后深层腘肌解锁并向后牵拉外侧半月板；腘肌失活或紧张失调时，腓肠肌外侧头与股二头肌硬扯，膝后外侧易感深层隐痛或卡涩。',
    intendedPatterns: ['left popliteus'],
    stabilizerPatterns: ['left semitendinosus', 'left semimembranosus', 'left vastus medialis'],
    hijackerPatterns: [
      'lateral head of left gastrocnemius',
      'long head of left biceps femoris',
      'short head of left biceps femoris',
    ],
    overloadedBonePatterns: ['left femur', 'left tibia', 'left fibula'],
    idealMechanism:
      '理想状态：腘肌柔和启动胫骨内旋（开链）/股骨外旋（闭链）解锁旋扣，同步把外侧半月板后角向后拉离挤压区。',
    compensationMechanism:
      '代偿现场：腓肠肌外侧头与股二头肌（琥珀色）在外侧过度拉扯外旋胫骨，放大膝后外侧张力与卡顿感。',
    correctionCues: [
      '避免站立位长期膝超伸锁死，减轻腘肌持续被动拉扯',
      '坐姿无负重练习轻柔胫骨内旋（脚跟支点、脚尖微向内转）唤醒腘肌',
      '下楼梯时控制膝盖对准第 2 脚趾、避免外旋塌陷',
    ],
    camera: { position: [0.36, 0.52, -0.68], target: [0.06, 0.48, 0] },
    recommendedLayer: 'deep',
    idealArrows: [
      {
        id: 'pop-unlock',
        kind: 'arc',
        origin: [0.09, 0.47, -0.02],
        axisOrEnd: [0, 1, 0],
        startRadial: [0, 0, -0.11],
        sweepDeg: 55,
        tone: 'primary',
        label: '腘肌旋扣解锁方向',
      },
    ],
    compensationArrows: [
      {
        id: 'pop-comp-lat',
        kind: 'linear',
        origin: [0.14, 0.54, -0.06],
        axisOrEnd: [0.14, 0.34, -0.06],
        tone: 'warning',
        label: '外侧肌腱过度拽拉',
      },
    ],
    symptomKeywords: ['膝后窝痛', '腘肌', '下楼膝后紧', '半月板卡顿', '膝解锁'],
  },
  {
    id: 'heel-raise-ankle-inversion-hijack',
    titleZh: '提踵蹬伸：外踝失稳外翻代偿小腿三头肌垂直推蹬',
    titleEn: 'Calf Raise: Lateral Ankle Roll Hijacking Vertical Plantarflexion',
    region: 'leg_foot',
    triggerAction: '单/双脚提踵、跑步扒地推进',
    summaryZh:
      '提踵至高点时如果大脚球压不稳，脚踝容易向外侧倒向小脚趾（踝内翻倾向），腓骨长短肌被迫紧急救火，原本应由腓肠肌 + 比目鱼肌 + 胫骨后肌完成的垂直推蹬效率大跌。',
    intendedPatterns: [
      'lateral head of left gastrocnemius',
      'medial head of left gastrocnemius',
      'left soleus',
    ],
    stabilizerPatterns: ['left tibialis posterior'],
    hijackerPatterns: ['left fibularis longus', 'left fibularis brevis', 'left tibialis anterior'],
    overloadedBonePatterns: ['left calcaneus', 'left talus', 'left fibula'],
    idealMechanism:
      '理想状态：重心垂直穿透第 1–2 跖骨球，小腿三头肌沿跟腱垂直上提跟骨，胫骨后肌锁住内侧纵弓。',
    compensationMechanism:
      '代偿现场：大脚球漂浮离地、踝向外倒，外侧腓骨肌（琥珀色）剧烈代偿紧张且外踝韧带易劳损。',
    correctionCues: [
      '双侧内踝间夹一颗软球做提踵，强迫重心留在第 1–2 跖骨球',
      '放慢节奏：顶峰停 2 秒检查脚跟是否垂直、离心 3 秒落回',
      '屈膝提踵可专项强化深层比目鱼肌耐力',
    ],
    camera: { position: [0.46, 0.34, -0.76], target: [0.06, 0.28, 0] },
    idealArrows: [
      {
        id: 'calf-vert',
        kind: 'linear',
        origin: [0.09, 0.12, -0.08],
        axisOrEnd: [0.09, 0.32, -0.08],
        tone: 'primary',
        label: '垂直跟腱提踵线',
      },
    ],
    compensationArrows: [
      {
        id: 'calf-roll-out',
        kind: 'arc',
        origin: [0.09, 0.14, -0.06],
        axisOrEnd: [0, 0, 1],
        startRadial: [0, -0.08, 0],
        sweepDeg: 60,
        tone: 'warning',
        label: '外踝侧倒翻滚',
      },
    ],
    symptomKeywords: ['提踵歪脚', '崴脚', '外踝酸', '比目鱼肌', '跟腱'],
  },
];

export function getCompensationById(id: string | null): CompensationCase | null {
  if (!id) return null;
  return COMPENSATION_CASES.find((c) => c.id === id) ?? null;
}
