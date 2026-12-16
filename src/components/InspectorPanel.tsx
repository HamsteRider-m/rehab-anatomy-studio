import React from 'react';
import {
  Activity,
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  EyeOff,
  Focus,
  Layers,
  Scale,
  X,
} from 'lucide-react';
import {
  REGION_META,
  getAttachedMusclesForBone,
  getAttachmentBonesForMuscle,
  getDisplayTitle,
  getReverseLinksForStructure,
  getStructure,
  matchMeshesByPatterns,
  type CompensationCase,
  type LangCode,
  type MotionEntry,
  type PosturePattern,
  type StructureRecord,
} from '../modules/anatomy-engine';

interface InspectorPanelProps {
  lang: LangCode;
  selectedStructure: StructureRecord | null;
  activeMotion: MotionEntry | null;
  bilateralSync: boolean;
  isolateSelected: boolean;
  onToggleIsolate: () => void;
  onHideMesh: (meshName: string) => void;
  onSelectStructure: (meshName: string) => void;
  onSelectMotion: (motion: MotionEntry) => void;
  onSelectPosture: (pattern: PosturePattern) => void;
  onSelectComp: (comp: CompensationCase) => void;
  onClearMotion: () => void;
  showAntagonists: boolean;
  onToggleAntagonists: () => void;
  isBookmarked: boolean;
  onToggleBookmark: (meshName: string) => void;
  noteText: string;
  onNoteChange: (meshName: string, text: string) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  lang,
  selectedStructure,
  activeMotion,
  bilateralSync,
  isolateSelected,
  onToggleIsolate,
  onHideMesh,
  onSelectStructure,
  onSelectMotion,
  onSelectPosture,
  onSelectComp,
  onClearMotion,
  showAntagonists,
  onToggleAntagonists,
  isBookmarked,
  onToggleBookmark,
  noteText,
  onNoteChange,
}) => {
  if (activeMotion) {
    const agonists = matchMeshesByPatterns(activeMotion.agonistPatterns, 'muscle');
    const synergists = matchMeshesByPatterns(activeMotion.synergistPatterns, 'muscle');
    const antagonists = matchMeshesByPatterns(activeMotion.antagonistPatterns, 'muscle');
    const bones = matchMeshesByPatterns(activeMotion.bonePatterns, 'bone').slice(0, 14);

    return (
      <aside className="inspector">
        <div className="inspector-header">
          <div className="inspector-title-group">
            <div className="inspector-kicker">动作解剖 · Joint Kinesiology</div>
            <h2 className="inspector-title">
              {lang === 'ja'
                ? activeMotion.titleJa
                : lang === 'en'
                  ? activeMotion.titleEn
                  : activeMotion.titleZh}
            </h2>
            <div className="inspector-subtitle">
              {activeMotion.titleEn} · {activeMotion.titleJa}
            </div>
          </div>
          <button className="icon-btn" onClick={onClearMotion} title="退出动作模式">
            <X size={16} />
          </button>
        </div>

        <div className="inspector-body">
          <div className="badge-row">
            <span className="meta-badge">{activeMotion.planeText}</span>
            <span className="meta-badge">ROM {activeMotion.romText}</span>
          </div>

          <div className="action-strip">
            <button
              className={`soft-btn ${showAntagonists ? 'active' : ''}`}
              onClick={onToggleAntagonists}
            >
              {showAntagonists ? '已显示拮抗肌（琥珀色）' : '叠加显示拮抗肌'}
            </button>
            <button
              className={`soft-btn ${isolateSelected ? 'active' : ''}`}
              onClick={onToggleIsolate}
            >
              <Focus size={13} />
              隔离参与肌群
            </button>
          </div>

          <div className="detail-card">
            <div className="detail-card-title">生物力学机制</div>
            <p className="detail-text">
              {lang === 'en' ? activeMotion.summaryEn : activeMotion.summaryZh}
            </p>
          </div>

          <div className="detail-card">
            <div className="detail-card-title">
              <span>主动肌 Agonists（重点红 #bb5d5d）</span>
              <span>{agonists.length}</span>
            </div>
            <div className="chip-list">
              {agonists.map((name) => {
                const rec = getStructure(name);
                return (
                  <button
                    key={name}
                    className="entity-chip agonist-chip"
                    onClick={() => onSelectStructure(name)}
                  >
                    {rec ? getDisplayTitle(rec, lang) : name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="detail-card">
            <div className="detail-card-title">
              <span>协同肌 Synergists（关联蓝 #5d7dbb）</span>
              <span>{synergists.length}</span>
            </div>
            <div className="chip-list">
              {synergists.map((name) => {
                const rec = getStructure(name);
                return (
                  <button
                    key={name}
                    className="entity-chip bone-chip"
                    onClick={() => onSelectStructure(name)}
                  >
                    {rec ? getDisplayTitle(rec, lang) : name}
                  </button>
                );
              })}
            </div>
          </div>

          {antagonists.length > 0 && (
            <div className="detail-card">
              <div className="detail-card-title">
                <span>拮抗肌 Antagonists</span>
                <span>{antagonists.length}</span>
              </div>
              <div className="chip-list">
                {antagonists.slice(0, 10).map((name) => {
                  const rec = getStructure(name);
                  return (
                    <button
                      key={name}
                      className="entity-chip antagonist-chip"
                      onClick={() => onSelectStructure(name)}
                    >
                      {rec ? getDisplayTitle(rec, lang) : name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {bones.length > 0 && (
            <div className="detail-card">
              <div className="detail-card-title">
                <span>主要参与骨骼</span>
                <span>{bones.length}</span>
              </div>
              <div className="chip-list">
                {bones.map((name) => {
                  const rec = getStructure(name);
                  return (
                    <button
                      key={name}
                      className="entity-chip"
                      onClick={() => onSelectStructure(name)}
                    >
                      {rec ? getDisplayTitle(rec, lang) : name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  if (!selectedStructure) {
    return (
      <aside className="inspector">
        <div className="inspector-header">
          <div className="inspector-title-group">
            <div className="inspector-kicker">Rehab Anatomy Studio · 3D 工作台</div>
            <h2 className="inspector-title">点击任意肌肉或骨骼开始</h2>
            <div className="inspector-subtitle">颜色不是装饰，而是信息。</div>
          </div>
        </div>
        <div className="inspector-body">
          <div className="detail-card">
            <div className="detail-card-title">三大统一解剖能力</div>
            <p className="detail-text">
              <strong>1. AnatoBase 三色解剖</strong>：467 肌肉 + 201 骨骼，灰底 + 红重点 + 蓝关联，支持浅深剥离。
              <br />
              <strong>2. 运动 / 体态 / 代偿解剖</strong>：47 组全关节运动（带 3D 矢量箭头）、10 组体态失衡对照、8 组理想↔代偿一键切换。
              <br />
              <strong>3. 3D 症状定位板</strong>：表面点击打点标记疼痛/弹响/紧绷/发麻，自动转译 HPI 复诊摘要。
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const isMuscle = selectedStructure.kind === 'muscle';
  const regionMeta = REGION_META[selectedStructure.region];
  const attachmentBones = isMuscle
    ? getAttachmentBonesForMuscle(selectedStructure, bilateralSync)
    : { originBones: [], insertionBones: [] };
  const attachedMuscles = !isMuscle ? getAttachedMusclesForBone(selectedStructure) : [];
  const reverseLinks = getReverseLinksForStructure(selectedStructure);

  return (
    <aside className="inspector">
      <div className="inspector-header">
        <div className="inspector-title-group">
          <div className={`inspector-kicker ${isMuscle ? '' : 'bone'}`}>
            {isMuscle ? (selectedStructure.isTendon ? '肌腱 / 筋膜' : '骨骼肌 · Skeletal Muscle') : '骨骼 · Bone'}
          </div>
          <h2 className="inspector-title">{getDisplayTitle(selectedStructure, lang)}</h2>
          <div className="inspector-subtitle">
            {selectedStructure.nameEn}
            {selectedStructure.nameJa && selectedStructure.nameJa !== selectedStructure.nameEn
              ? ` · ${selectedStructure.nameJa}`
              : ''}
          </div>
        </div>
        <button
          className={`icon-btn ${isBookmarked ? 'active' : ''}`}
          onClick={() => onToggleBookmark(selectedStructure.meshName)}
          title={isBookmarked ? '取消收藏' : '收藏此结构'}
        >
          {isBookmarked ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
        </button>
      </div>

      <div className="inspector-body">
        <div className="badge-row">
          <span className="meta-badge">{regionMeta.zh}</span>
          <span className="meta-badge">
            {selectedStructure.layer === 'bone'
              ? '骨骼层'
              : selectedStructure.layer === 'deep'
                ? '深层肌'
                : '浅层肌'}
          </span>
          {selectedStructure.fmaId && <span className="meta-badge">{selectedStructure.fmaId}</span>}
          {selectedStructure.bpId && <span className="meta-badge">{selectedStructure.bpId}</span>}
        </div>

        <div className="action-strip">
          <button
            className={`soft-btn ${isolateSelected ? 'active' : ''}`}
            onClick={onToggleIsolate}
          >
            <Focus size={13} />
            隔离查看
          </button>
          <button
            className="soft-btn"
            onClick={() => onHideMesh(selectedStructure.meshName)}
          >
            <EyeOff size={13} />
            隐藏此结构
          </button>
        </div>

        {isMuscle && selectedStructure.originText && (
          <div className="detail-card">
            <div className="detail-card-title">起点 Origin（附着骨已蓝标）</div>
            <p className="detail-text">{selectedStructure.originText}</p>
            {attachmentBones.originBones.length > 0 && (
              <div className="chip-list">
                {attachmentBones.originBones.slice(0, 8).map((bName) => {
                  const rec = getStructure(bName);
                  return (
                    <button
                      key={bName}
                      className="entity-chip bone-chip"
                      onClick={() => onSelectStructure(bName)}
                    >
                      {rec ? getDisplayTitle(rec, lang) : bName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isMuscle && selectedStructure.insertionText && (
          <div className="detail-card">
            <div className="detail-card-title">止点 Insertion（附着骨已蓝标）</div>
            <p className="detail-text">{selectedStructure.insertionText}</p>
            {attachmentBones.insertionBones.length > 0 && (
              <div className="chip-list">
                {attachmentBones.insertionBones.slice(0, 8).map((bName) => {
                  const rec = getStructure(bName);
                  return (
                    <button
                      key={bName}
                      className="entity-chip bone-chip"
                      onClick={() => onSelectStructure(bName)}
                    >
                      {rec ? getDisplayTitle(rec, lang) : bName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isMuscle && selectedStructure.actionsText && (
          <div className="detail-card">
            <div className="detail-card-title">主要功能与神经支配</div>
            <p className="detail-text">{selectedStructure.actionsText}</p>
            {selectedStructure.innervation && (
              <p className="detail-text" style={{ marginTop: 6, color: 'var(--ab-ink-light)' }}>
                <strong>神经支配：</strong>
                {selectedStructure.innervation}
              </p>
            )}
          </div>
        )}

        {/* Bidirectional Reverse Lookup: Motions */}
        {(reverseLinks.asAgonistMotions.length > 0 || reverseLinks.asSynergistMotions.length > 0) && (
          <div className="detail-card">
            <div className="detail-card-title">
              <span>双向反查 · 参与的关节运动</span>
              <Activity size={13} />
            </div>
            <div className="chip-list">
              {reverseLinks.asAgonistMotions.map((m) => (
                <button
                  key={m.id}
                  className="entity-chip agonist-chip"
                  onClick={() => onSelectMotion(m)}
                  title="作为主动肌参与"
                >
                  [主] {m.titleZh}
                </button>
              ))}
              {reverseLinks.asSynergistMotions.map((m) => (
                <button
                  key={m.id}
                  className="entity-chip bone-chip"
                  onClick={() => onSelectMotion(m)}
                  title="作为协同肌参与"
                >
                  [协] {m.titleZh}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Bidirectional Reverse Lookup: Posture Patterns */}
        {(reverseLinks.asTightPostures.length > 0 || reverseLinks.asWeakPostures.length > 0) && (
          <div className="detail-card">
            <div className="detail-card-title">
              <span>双向反查 · 关联体态失衡</span>
              <Scale size={13} />
            </div>
            <div className="chip-list">
              {reverseLinks.asTightPostures.map((p) => (
                <button
                  key={p.id}
                  className="entity-chip agonist-chip"
                  onClick={() => onSelectPosture(p)}
                >
                  [易紧] {p.titleZh}
                </button>
              ))}
              {reverseLinks.asWeakPostures.map((p) => (
                <button
                  key={p.id}
                  className="entity-chip bone-chip"
                  onClick={() => onSelectPosture(p)}
                >
                  [易弱] {p.titleZh}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Bidirectional Reverse Lookup: Compensation Cases */}
        {(reverseLinks.asIntendedCompensations.length > 0 ||
          reverseLinks.asHijackerCompensations.length > 0) && (
          <div className="detail-card">
            <div className="detail-card-title">
              <span>双向反查 · 常见发力代偿</span>
              <AlertTriangle size={13} />
            </div>
            <div className="chip-list">
              {reverseLinks.asIntendedCompensations.map((c) => (
                <button
                  key={c.id}
                  className="entity-chip bone-chip"
                  onClick={() => onSelectComp(c)}
                >
                  [易掉线] {c.titleZh.split('：')[0]}
                </button>
              ))}
              {reverseLinks.asHijackerCompensations.map((c) => (
                <button
                  key={c.id}
                  className="entity-chip antagonist-chip"
                  onClick={() => onSelectComp(c)}
                >
                  [易抢工] {c.titleZh.split('：')[0]}
                </button>
              ))}
            </div>
          </div>
        )}

        {isMuscle && selectedStructure.studyNote && (
          <div className="detail-card">
            <div className="detail-card-title">
              <span>解剖与形体要点</span>
              <Layers size={13} />
            </div>
            <p className="detail-text">{selectedStructure.studyNote}</p>
          </div>
        )}

        {!isMuscle && attachedMuscles.length > 0 && (
          <div className="detail-card">
            <div className="detail-card-title">
              <span>附着肌肉</span>
              <span>{attachedMuscles.length}</span>
            </div>
            <div className="chip-list">
              {attachedMuscles.slice(0, 14).map((m) => (
                <button
                  key={m.meshName}
                  className="entity-chip agonist-chip"
                  onClick={() => onSelectStructure(m.meshName)}
                >
                  {getDisplayTitle(m, lang)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="detail-card">
          <div className="detail-card-title">我的本地学习笔记</div>
          <textarea
            className="note-textarea"
            placeholder="记录该结构的触诊体会、动作发力感或康复观察（离线保存到本机）…"
            value={noteText}
            onChange={(e) => onNoteChange(selectedStructure.meshName, e.target.value)}
          />
        </div>
      </div>
    </aside>
  );
};
