import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Layers,
  MapPin,
  Scale,
} from 'lucide-react';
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

interface SidebarProps {
  collapsed: boolean;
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

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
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
    head_neck: true,
    torso_core: true,
    shoulder_arm: false,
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
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-nav-tabs">
        <button
          className={`nav-mode-btn ${activeTab === 'anatomy' ? 'active' : ''}`}
          onClick={() => onTabChange('anatomy')}
        >
          <Layers size={14} />
          解剖资料集
        </button>
        <button
          className={`nav-mode-btn ${activeTab === 'motions' ? 'active' : ''}`}
          onClick={() => onTabChange('motions')}
        >
          <Activity size={14} />
          动作解剖 ({MOTION_LIBRARY.length})
        </button>
        <button
          className={`nav-mode-btn ${activeTab === 'posture' ? 'active' : ''}`}
          onClick={() => onTabChange('posture')}
        >
          <Scale size={14} />
          体态解剖 ({POSTURE_PATTERNS.length})
        </button>
        <button
          className={`nav-mode-btn ${activeTab === 'compensation' ? 'active' : ''}`}
          onClick={() => onTabChange('compensation')}
        >
          <AlertTriangle size={14} />
          代偿专题 ({COMPENSATION_CASES.length})
        </button>
        <button
          className={`nav-mode-btn ${pinDropMode ? 'active' : ''}`}
          onClick={onOpenSymptomLocator}
          style={{ gridColumn: 'span 2' }}
        >
          <MapPin size={14} />
          3D 症状定位板（弹响/紧绷/发麻/痛点）
          <span style={{ marginLeft: 'auto', fontSize: 11, opacity: 0.78 }}>{pinCount}</span>
        </button>
        <button
          className={`nav-mode-btn ${activeTab === 'dictionary' ? 'active' : ''}`}
          onClick={() => onTabChange('dictionary')}
        >
          <BookOpen size={14} />
          解剖词典
        </button>
        <button
          className={`nav-mode-btn ${activeTab === 'quiz' ? 'active' : ''}`}
          onClick={() => onTabChange('quiz')}
        >
          <GraduationCap size={14} />
          3D 测验
        </button>
        <button
          className={`nav-mode-btn ${activeTab === 'saved' ? 'active' : ''}`}
          onClick={() => onTabChange('saved')}
          style={{ gridColumn: 'span 2' }}
        >
          <Bookmark size={14} />
          我的收藏与笔记
          <span style={{ marginLeft: 'auto', fontSize: 11, opacity: 0.75 }}>{bookmarks.length}</span>
        </button>
      </div>

      <div className="sidebar-scroll">
        {activeTab === 'anatomy' && (
          <>
            <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
              {(['all', 'muscle', 'bone'] as const).map((k) => (
                <button
                  key={k}
                  className={`soft-btn ${kindFilter === k ? 'active' : ''}`}
                  style={{ flex: 1, justifyContent: 'center', padding: '4px 6px', fontSize: 11.5 }}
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
                  <button className="accordion-header" onClick={() => toggleRegion(regId)}>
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
                              className={`tree-item-btn ${
                                isSel ? (item.kind === 'bone' ? 'selected-bone' : 'selected') : ''
                              }`}
                              onClick={() => onSelectStructure(item.meshName)}
                              title={`${item.nameZh} (${item.nameEn})`}
                            >
                              <span className="tree-item-label">{getDisplayTitle(item, lang)}</span>
                              <span className="tree-sub-badge">
                                {item.kind === 'bone' ? '骨' : item.layer === 'deep' ? '深层' : '浅层'}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                      {group.all.length > group.curated.length && (
                        <li>
                          <button
                            className="tree-item-btn"
                            style={{ color: 'var(--ab-accent)', fontSize: 11.5 }}
                            onClick={() =>
                              setShowAllInRegion((prev) => ({ ...prev, [regId]: !prev[regId] }))
                            }
                          >
                            {showAll
                              ? '收起至核心重点结构'
                              : `展开该区全部 ${group.all.length} 项网格…`}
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
            <div style={{ fontSize: 11.5, color: 'var(--ab-ink-light)', padding: '2px 4px 10px', lineHeight: 1.5 }}>
              覆盖全身 10 大关节共 <strong>{MOTION_LIBRARY.length}</strong> 组运动解剖，附 3D 关节旋转/力矩矢量箭头与收缩募集条。
            </div>
            {JOINT_ORDER.map((jid) => {
              const meta = JOINT_GROUP_META[jid];
              const list = motionsByJoint[jid];
              const isOpen = Boolean(openJoints[jid]);
              return (
                <div className="sidebar-section" key={jid}>
                  <button className="accordion-header" onClick={() => toggleJoint(jid)}>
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
                            className={`tree-item-btn ${activeMotionId === m.id ? 'selected' : ''}`}
                            onClick={() => onSelectMotion(m)}
                          >
                            <span className="tree-item-label">
                              {lang === 'ja' ? m.titleJa : lang === 'en' ? m.titleEn : m.titleZh}
                            </span>
                            <span className="tree-sub-badge">{m.agonistPatterns.length}主</span>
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
            <div style={{ fontSize: 11.5, color: 'var(--ab-ink-light)', padding: '2px 4px 10px', lineHeight: 1.5 }}>
              暖红 <strong>#bb5d5d</strong> = 过紧/缩短肌；冷蓝 <strong>#5d7dbb</strong> = 拉长/薄弱肌；琥珀 <strong>#c9a55d</strong> = 受压偏移骨骼。
            </div>
            {POSTURE_PATTERNS.map((p) => (
              <button
                key={p.id}
                className={`coach-exercise-card ${activePostureId === p.id ? 'selected' : ''}`}
                onClick={() => onSelectPosture(p)}
              >
                <div className="coach-card-top">
                  <span className="coach-card-title">{p.titleZh}</span>
                </div>
                <div className="coach-card-meta">
                  <span>{REGION_META[p.region].zh}</span>
                  <span>·</span>
                  <span>{p.tags.slice(0, 2).join(' / ')}</span>
                </div>
              </button>
            ))}
          </div>
        )}

        {activeTab === 'compensation' && (
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--ab-ink-light)', padding: '2px 4px 10px', lineHeight: 1.5 }}>
              支持一键切换 <strong>「理想募集 ↔ 代偿抢工现场」</strong>，在 3D 视图直观看清谁掉线、谁抢工。
            </div>
            {COMPENSATION_CASES.map((c) => (
              <button
                key={c.id}
                className={`coach-exercise-card ${activeCompId === c.id ? 'selected' : ''}`}
                onClick={() => onSelectComp(c)}
              >
                <div className="coach-card-top">
                  <span className="coach-card-title">{c.titleZh}</span>
                </div>
                <div className="coach-card-meta">
                  <span>{REGION_META[c.region].zh}</span>
                  <span>·</span>
                  <span>{c.triggerAction}</span>
                </div>
              </button>
            ))}
          </div>
        )}

        {activeTab === 'saved' && (
          <div>
            <div className="search-group-label">已收藏结构 ({bookmarks.length})</div>
            {bookmarks.length === 0 ? (
              <div className="empty-state">暂未收藏任何结构，点击右侧详情卡收藏按钮即可离线保存。</div>
            ) : (
              <ul className="tree-list" style={{ borderLeft: 'none', paddingLeft: 0 }}>
                {bookmarks.map((meshName) => {
                  const rec = getStructure(meshName);
                  if (!rec) return null;
                  return (
                    <li key={meshName}>
                      <button
                        className={`tree-item-btn ${selectedMeshName === meshName ? 'selected' : ''}`}
                        onClick={() => onSelectStructure(meshName)}
                      >
                        <span className="tree-item-label">{getDisplayTitle(rec, lang)}</span>
                        <span className="tree-sub-badge">{notes[meshName] ? '有笔记' : rec.kind === 'bone' ? '骨' : '肌'}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {(activeTab === 'dictionary' || activeTab === 'quiz') && (
          <div className="empty-state" style={{ textAlign: 'left', padding: '12px 6px' }}>
            {activeTab === 'dictionary' ? (
              <>
                <div style={{ fontWeight: 600, color: 'var(--ab-ink)', marginBottom: 6 }}>
                  全量 668 结构解剖词典
                </div>
                <div>
                  展示全部 <strong>{MUSCLE_COUNT}</strong> 肌肉与 <strong>{BONE_COUNT}</strong> 骨骼及 FMA 编码，一键跳转 3D 定位。
                </div>
              </>
            ) : (
              <>
                <div style={{ fontWeight: 600, color: 'var(--ab-ink)', marginBottom: 6 }}>
                  3D 视觉定位测验
                </div>
                <div>旋转 3D 模型识别重点色高亮肌肉，离线记录掌握度。</div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="sidebar-footer">
        <span>肌 {MUSCLE_COUNT}</span>
        <span>·</span>
        <span>骨 {BONE_COUNT}</span>
        <span>·</span>
        <span>动作 {MOTION_LIBRARY.length}</span>
      </div>
    </aside>
  );
};
