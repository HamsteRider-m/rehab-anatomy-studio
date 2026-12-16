import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import {
  ANATOMY_CATALOG,
  BONE_COUNT,
  COMPENSATION_CASES,
  JOINT_GROUP_META,
  MOTION_LIBRARY,
  MUSCLE_COUNT,
  POSTURE_PATTERNS,
  REGION_META,
  getDisplayTitle,
  getStructure,
  type CompensationCase,
  type JointGroupId,
  type LangCode,
  type MotionEntry,
  type PosturePattern,
  type RegionId,
  type SidebarTab,
  type StructureRecord,
} from '../modules/anatomy-engine';
import { MINERAL_PALETTE } from '../modules/anatomy-engine/musclePartitioning';

interface SidebarProps {
  collapsed: boolean;
  onClose: () => void;
  lang: LangCode;
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  selectedMeshName: string | null;
  onSelectStructure: (meshName: string) => void;
  activeMotionId: string | null;
  onSelectMotion: (motion: MotionEntry) => void;
  activePostureId: string | null;
  onSelectPosture: (pattern: PosturePattern) => void;
  activeCompId: string | null;
  onSelectComp: (comp: CompensationCase) => void;
  pinCount: number;
  pinDropMode: boolean;
  onOpenSymptomLocator: () => void;
  bookmarks: string[];
  notes: Record<string, string>;
}

const REGION_ORDER: RegionId[] = [
  'head_neck',
  'torso_core',
  'shoulder_arm',
  'pelvis_hip',
  'thigh_knee',
  'leg_foot',
];

const JOINT_ORDER: JointGroupId[] = [
  'head_jaw_neck',
  'scapula',
  'shoulder',
  'elbow_forearm',
  'wrist_hand',
  'trunk_spine',
  'pelvis',
  'hip',
  'knee',
  'ankle_foot',
];

const TIER1_QUICK_JUMPS: Array<{ label: string; meshName: string; swatch: string }> = [
  { label: '胸大肌', meshName: 'clavicular part of right pectoralis major', swatch: MINERAL_PALETTE.bengara },
  { label: '斜方肌', meshName: 'descending part of right trapezius', swatch: MINERAL_PALETTE.ainezumi },
  { label: '三角肌', meshName: 'clavicular part of right deltoid', swatch: MINERAL_PALETTE.bengara },
  { label: '背阔肌', meshName: 'upper thoracic part of right latissimus dorsi', swatch: MINERAL_PALETTE.yanagi },
  { label: '前锯肌', meshName: 'upper part of right serratus anterior', swatch: MINERAL_PALETTE.asagi },
  { label: '肩袖肌群', meshName: 'right supraspinatus', swatch: MINERAL_PALETTE.karecha },
  { label: '腹壁肌群', meshName: 'right rectus abdominis', swatch: MINERAL_PALETTE.bengara },
  { label: '竖脊肌', meshName: 'right iliocostalis thoracis', swatch: MINERAL_PALETTE.choji },
  { label: '髂腰肌', meshName: 'right psoas major', swatch: MINERAL_PALETTE.shion },
  { label: '臀大肌', meshName: 'upper part of right gluteus maximus', swatch: MINERAL_PALETTE.bengara },
  { label: '臀中肌', meshName: 'anterior part of right gluteus medius', swatch: MINERAL_PALETTE.ainezumi },
  { label: '髋深外旋', meshName: 'right piriformis', swatch: MINERAL_PALETTE.tohaku },
  { label: '股四头肌', meshName: 'right rectus femoris', swatch: MINERAL_PALETTE.bengara },
  { label: '腘绳肌', meshName: 'long head of right biceps femoris', swatch: MINERAL_PALETTE.yanagi },
  { label: '小腿足弓', meshName: 'medial head of right gastrocnemius', swatch: MINERAL_PALETTE.ainezumi },
  { label: '骶骨', meshName: 'sacrum', swatch: '#D4CCC0' },
  { label: '尾骨', meshName: 'coccyx', swatch: '#D4CCC0' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onClose,
  lang,
  activeTab,
  onTabChange,
  selectedMeshName,
  onSelectStructure,
  activeMotionId,
  onSelectMotion,
  activePostureId,
  onSelectPosture,
  activeCompId,
  onSelectComp,
  pinCount,
  pinDropMode,
  onOpenSymptomLocator,
  bookmarks,
  notes,
}) => {
  const [openRegions, setOpenRegions] = useState<Record<string, boolean>>({
    head_neck: false,
    torso_core: true,
    shoulder_arm: true,
    pelvis_hip: true,
    thigh_knee: false,
    leg_foot: false,
  });

  const [openJoints, setOpenJoints] = useState<Record<string, boolean>>({
    head_jaw_neck: true,
    scapula: true,
    shoulder: true,
    elbow_forearm: false,
    wrist_hand: false,
    trunk_spine: true,
    pelvis: true,
    hip: true,
    knee: true,
    ankle_foot: false,
  });

  const [showAllInRegion, setShowAllInRegion] = useState<Record<string, boolean>>({});
  const [kindFilter, setKindFilter] = useState<'all' | 'muscle' | 'bone'>('all');

  const regionGroups = useMemo(() => {
    const map: Record<RegionId, { curated: StructureRecord[]; all: StructureRecord[] }> = {
      head_neck: { curated: [], all: [] },
      torso_core: { curated: [], all: [] },
      shoulder_arm: { curated: [], all: [] },
      pelvis_hip: { curated: [], all: [] },
      thigh_knee: { curated: [], all: [] },
      leg_foot: { curated: [], all: [] },
    };

    const seenCuratedGroup = new Set<string>();
    for (const item of ANATOMY_CATALOG) {
      if (kindFilter !== 'all' && item.kind !== kindFilter) continue;
      map[item.region].all.push(item);
      if (item.curated) {
        const dedupeKey = `${item.kind}:${item.groupKey}`;
        if (item.side !== 'left' && !seenCuratedGroup.has(dedupeKey)) {
          seenCuratedGroup.add(dedupeKey);
          map[item.region].curated.push(item);
        }
      }
    }
    return map;
  }, [kindFilter]);

  const motionsByJoint = useMemo(() => {
    const map: Record<JointGroupId, MotionEntry[]> = {
      head_jaw_neck: [],
      scapula: [],
      shoulder: [],
      elbow_forearm: [],
      wrist_hand: [],
      trunk_spine: [],
      pelvis: [],
      hip: [],
      knee: [],
      ankle_foot: [],
    };
    for (const m of MOTION_LIBRARY) {
      map[m.jointGroup].push(m);
    }
    return map;
  }, []);

  const toggleRegion = (id: RegionId) =>
    setOpenRegions((prev) => ({ ...prev, [id]: !prev[id] }));

  const toggleJoint = (id: JointGroupId) =>
    setOpenJoints((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <>
      {!collapsed && (
        <div
          className="index-drawer-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="图鉴目录">
        <div className="sidebar-drawer-header">
          <span className="sidebar-drawer-title">图鉴目录</span>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="收起目录"
            title="收起目录"
          >
            <X size={15} />
          </button>
        </div>

        <div className="sidebar-nav-tabs">
          <button
            type="button"
            className={`nav-mode-btn ${activeTab === 'anatomy' && !pinDropMode ? 'active' : ''}`}
            onClick={() => onTabChange('anatomy')}
          >
            图谱
          </button>
          <button
            type="button"
            className={`nav-mode-btn ${activeTab === 'motions' ? 'active' : ''}`}
            onClick={() => onTabChange('motions')}
          >
            动作 ({MOTION_LIBRARY.length})
          </button>
          <button
            type="button"
            className={`nav-mode-btn ${activeTab === 'posture' ? 'active' : ''}`}
            onClick={() => onTabChange('posture')}
          >
            体态 ({POSTURE_PATTERNS.length})
          </button>
          <button
            type="button"
            className={`nav-mode-btn ${activeTab === 'compensation' ? 'active' : ''}`}
            onClick={() => onTabChange('compensation')}
          >
            代偿 ({COMPENSATION_CASES.length})
          </button>
          <button
            type="button"
            className={`nav-mode-btn ${pinDropMode ? 'active' : ''}`}
            onClick={onOpenSymptomLocator}
          >
            症状 ({pinCount})
          </button>
          <button
            type="button"
            className={`nav-mode-btn ${activeTab === 'saved' ? 'active' : ''}`}
            onClick={() => onTabChange('saved')}
          >
            收藏 ({bookmarks.length})
          </button>
        </div>

        <div className="sidebar-scroll">
          {activeTab === 'anatomy' && (
            <>
              <div className="sidebar-quick-block">
                <h3 className="sidebar-quick-heading">十五大核心肌群与骶尾骨速览</h3>
                <div className="quick-jump-grid">
                  {TIER1_QUICK_JUMPS.map((item) => {
                    const isCurrent = selectedMeshName === item.meshName;
                    return (
                      <button
                        type="button"
                        key={item.meshName}
                        className={`quick-jump-link ${isCurrent ? 'active' : ''}`}
                        onClick={() => {
                          onSelectStructure(item.meshName);
                          onClose();
                        }}
                      >
                        <span
                          className="mineral-swatch-sm"
                          style={{ background: item.swatch }}
                        />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sidebar-filter-row" role="group" aria-label="结构筛选">
                {(['all', 'muscle', 'bone'] as const).map((k) => (
                  <button
                    type="button"
                    key={k}
                    className={`sidebar-filter-btn ${kindFilter === k ? 'active' : ''}`}
                    onClick={() => setKindFilter(k)}
                  >
                    {k === 'all' ? '全部' : k === 'muscle' ? '肌肉' : '骨骼'}
                  </button>
                ))}
              </div>

              {REGION_ORDER.map((regId) => {
                const meta = REGION_META[regId];
                const group = regionGroups[regId];
                const isOpen = Boolean(openRegions[regId]);
                const showAll = Boolean(showAllInRegion[regId]);
                const items = showAll ? group.all : group.curated;

                return (
                  <div className="sidebar-section" key={regId}>
                    <button
                      type="button"
                      className="accordion-header"
                      onClick={() => toggleRegion(regId)}
                    >
                      <span className="accordion-title-wrap">
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        <span>{lang === 'ja' ? meta.ja : lang === 'en' ? meta.en : meta.zh}</span>
                      </span>
                      <span className="accordion-count">{group.all.length}</span>
                    </button>

                    {isOpen && (
                      <ul className="tree-list">
                        {items.map((item) => {
                          const isSel = selectedMeshName === item.meshName;
                          return (
                            <li key={item.meshName}>
                              <button
                                type="button"
                                className={`tree-item-btn ${
                                  isSel ? (item.kind === 'bone' ? 'selected-bone' : 'selected') : ''
                                }`}
                                onClick={() => {
                                  onSelectStructure(item.meshName);
                                  onClose();
                                }}
                                title={`${item.nameZh} (${item.nameEn})`}
                              >
                                <span className="tree-item-label">{getDisplayTitle(item, lang)}</span>
                                <span className="tree-sub-meta">
                                  {item.kind === 'bone' ? '骨' : item.layer === 'deep' ? '深' : '浅'}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                        {group.all.length > group.curated.length && (
                          <li>
                            <button
                              type="button"
                              className="tree-item-btn"
                              style={{ color: 'var(--ras-ink-secondary)' }}
                              onClick={() =>
                                setShowAllInRegion((prev) => ({ ...prev, [regId]: !prev[regId] }))
                              }
                            >
                              {showAll
                                ? '收起至重点结构'
                                : `展开该区全部 ${group.all.length} 项…`}
                            </button>
                          </li>
                        )}
                      </ul>
                    )}
                  </div>
                );
              })}
            </>
          )}

          {activeTab === 'motions' && (
            <>
              <div className="sidebar-lead-note">
                覆盖全身 10 大关节共 {MOTION_LIBRARY.length} 组运动解剖，附 3D 关节力矩矢量箭头与 2D 折纸示意图联动。
              </div>
              {JOINT_ORDER.map((jid) => {
                const meta = JOINT_GROUP_META[jid];
                const list = motionsByJoint[jid];
                const isOpen = Boolean(openJoints[jid]);
                return (
                  <div className="sidebar-section" key={jid}>
                    <button
                      type="button"
                      className="accordion-header"
                      onClick={() => toggleJoint(jid)}
                    >
                      <span className="accordion-title-wrap">
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        <span>{lang === 'ja' ? meta.ja : lang === 'en' ? meta.en : meta.zh}</span>
                      </span>
                      <span className="accordion-count">{list.length}</span>
                    </button>
                    {isOpen && (
                      <ul className="tree-list">
                        {list.map((m) => (
                          <li key={m.id}>
                            <button
                              type="button"
                              className={`tree-item-btn ${activeMotionId === m.id ? 'selected' : ''}`}
                              onClick={() => {
                                onSelectMotion(m);
                                onClose();
                              }}
                            >
                              <span className="tree-item-label">
                                {lang === 'ja' ? m.titleJa : lang === 'en' ? m.titleEn : m.titleZh}
                              </span>
                              <span className="tree-sub-meta">{m.agonistPatterns.length}主</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </>
          )}

          {activeTab === 'posture' && (
            <div>
              <div className="sidebar-lead-note">
                弁柄红示过紧缩短肌，蓝鼠色示拉长薄弱肌，枯茶色示受压偏移骨骼。
              </div>
              {POSTURE_PATTERNS.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  className={`monograph-list-card ${activePostureId === p.id ? 'selected' : ''}`}
                  onClick={() => {
                    onSelectPosture(p);
                    onClose();
                  }}
                >
                  <div className="monograph-list-title">{p.titleZh}</div>
                  <div className="monograph-list-meta">
                    {REGION_META[p.region].zh} · {p.tags.slice(0, 2).join(' / ')}
                  </div>
                </button>
              ))}
            </div>
          )}

          {activeTab === 'compensation' && (
            <div>
              <div className="sidebar-lead-note">
                支持一键切换「理想募集 ↔ 代偿抢工现场」，直观对照主导肌与代偿肌力学走向。
              </div>
              {COMPENSATION_CASES.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  className={`monograph-list-card ${activeCompId === c.id ? 'selected' : ''}`}
                  onClick={() => {
                    onSelectComp(c);
                    onClose();
                  }}
                >
                  <div className="monograph-list-title">{c.titleZh}</div>
                  <div className="monograph-list-meta">
                    {REGION_META[c.region].zh} · {c.triggerAction}
                  </div>
                </button>
              ))}
            </div>
          )}

          {activeTab === 'saved' && (
            <div>
              <div className="sidebar-quick-heading">已收藏结构 ({bookmarks.length})</div>
              {bookmarks.length === 0 ? (
                <div className="empty-state">
                  暂未收藏任何结构，点击右侧图版页眉收藏按钮即可离线保存。
                </div>
              ) : (
                <ul className="tree-list" style={{ borderLeft: 'none', paddingLeft: 0 }}>
                  {bookmarks.map((meshName) => {
                    const rec = getStructure(meshName);
                    if (!rec) return null;
                    return (
                      <li key={meshName}>
                        <button
                          type="button"
                          className={`tree-item-btn ${selectedMeshName === meshName ? 'selected' : ''}`}
                          onClick={() => {
                            onSelectStructure(meshName);
                            onClose();
                          }}
                        >
                          <span className="tree-item-label">{getDisplayTitle(rec, lang)}</span>
                          <span className="tree-sub-meta">
                            {notes[meshName] ? '有笔记' : rec.kind === 'bone' ? '骨' : '肌'}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {(activeTab === 'dictionary' || activeTab === 'quiz') && (
            <div className="empty-state">
              {activeTab === 'dictionary' ? (
                <>
                  <div style={{ fontWeight: 600, color: 'var(--ras-ink-primary)', marginBottom: 6 }}>
                    全量 {ANATOMY_CATALOG.length} 结构解剖词典
                  </div>
                  <div>
                    展示全部 {MUSCLE_COUNT} 项肌肉与 {BONE_COUNT} 项骨骼及 FMA 编码，一键跳转 3D 定位。
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontWeight: 600, color: 'var(--ras-ink-primary)', marginBottom: 6 }}>
                    3D 视觉定位测验
                  </div>
                  <div>旋转 3D 模型识别高亮肌肉，离线记录掌握度。</div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="sidebar-footer">
          <span>肌 {MUSCLE_COUNT}</span>
          <span>骨 {BONE_COUNT}</span>
          <span>动作 {MOTION_LIBRARY.length}</span>
        </div>
      </aside>
    </>
  );
};
