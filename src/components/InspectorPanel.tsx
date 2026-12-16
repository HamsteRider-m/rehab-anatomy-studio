import React from 'react';
import { Bookmark, BookmarkCheck, EyeOff, Focus, X } from 'lucide-react';
import {
  REGION_META,
  getAttachedMusclesForBone,
  getDisplayTitle,
  getPrimarySideAttachmentBones,
  getReverseLinksForStructure,
  getStructure,
  matchMeshesByPatterns,
  type CompensationCase,
  type LangCode,
  type MotionEntry,
  type PoseMode,
  type PosturePattern,
  type StructureRecord,
} from '../modules/anatomy-engine';
import {
  resolveSchematicForMotion,
  resolveSchematicForStructure,
} from '../modules/anatomy-engine/data/schematics2d';
import { BiomechanicsSchematic2D } from './BiomechanicsSchematic2D';

interface InspectorPanelProps {
  lang: LangCode;
  selectedStructure: StructureRecord | null;
  activeMotion: MotionEntry | null;
  motionPhase: number;
  onMotionPhaseChange: (phase: number) => void;
  poseMode: PoseMode;
  onPoseModeChange: (pose: PoseMode) => void;
  hoveredMeshName: string | null;
  onHoverMesh: (meshName: string | null) => void;
  bundleFocusMode: 'all' | 'single';
  onSelectBundleFromSchematic: (meshName: string | null) => void;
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
  motionPhase,
  onMotionPhaseChange,
  poseMode,
  onPoseModeChange,
  hoveredMeshName,
  onHoverMesh,
  bundleFocusMode,
  onSelectBundleFromSchematic,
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
    const motionSchematic = resolveSchematicForMotion(activeMotion);

    return (
      <aside className="inspector" aria-label="动作解剖图版说明">
        <div className="folio-head">
          <div className="folio-title-wrap">
            <h2 className="folio-h2">
              {lang === 'ja'
                ? activeMotion.titleJa
                : lang === 'en'
                  ? activeMotion.titleEn
                  : activeMotion.titleZh}
            </h2>
            <div className="folio-latin">
              {activeMotion.titleEn}
              {activeMotion.titleJa ? ` · ${activeMotion.titleJa}` : ''}
            </div>
            <div className="folio-meta-line">
              {activeMotion.planeText} · 活动度 {activeMotion.romText}
            </div>
          </div>
          <div className="folio-head-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={onClearMotion}
              title="退出动作模式"
              aria-label="退出动作模式"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="folio-actions-bar">
          <button
            type="button"
            className={`underline-action-btn ${showAntagonists ? 'active' : ''}`}
            onClick={onToggleAntagonists}
          >
            {showAntagonists ? '已叠加拮抗肌' : '叠加显示拮抗肌'}
          </button>
          <button
            type="button"
            className={`underline-action-btn ${isolateSelected ? 'active' : ''}`}
            onClick={onToggleIsolate}
          >
            <Focus size={13} />
            隔离参与肌群
          </button>
        </div>

        <dl className="folio-dl">
          <dt>生物力学</dt>
          <dd>{lang === 'en' ? activeMotion.summaryEn : activeMotion.summaryZh}</dd>

          <dt>主动肌</dt>
          <dd>
            <div className="folio-link-list" style={{ marginTop: 0 }}>
              {agonists.map((name) => {
                const rec = getStructure(name);
                return (
                  <button
                    type="button"
                    key={name}
                    className="folio-inline-link role-primary"
                    onClick={() => onSelectStructure(name)}
                  >
                    {rec ? getDisplayTitle(rec, lang) : name}
                  </button>
                );
              })}
            </div>
          </dd>

          {synergists.length > 0 && (
            <>
              <dt>协同肌</dt>
              <dd>
                <div className="folio-link-list" style={{ marginTop: 0 }}>
                  {synergists.map((name) => {
                    const rec = getStructure(name);
                    return (
                      <button
                        type="button"
                        key={name}
                        className="folio-inline-link role-sub"
                        onClick={() => onSelectStructure(name)}
                      >
                        {rec ? getDisplayTitle(rec, lang) : name}
                      </button>
                    );
                  })}
                </div>
              </dd>
            </>
          )}

          {antagonists.length > 0 && (
            <>
              <dt>拮抗肌</dt>
              <dd>
                <div className="folio-link-list" style={{ marginTop: 0 }}>
                  {antagonists.slice(0, 10).map((name) => {
                    const rec = getStructure(name);
                    return (
                      <button
                        type="button"
                        key={name}
                        className="folio-inline-link role-warn"
                        onClick={() => onSelectStructure(name)}
                      >
                        {rec ? getDisplayTitle(rec, lang) : name}
                      </button>
                    );
                  })}
                </div>
              </dd>
            </>
          )}

          {bones.length > 0 && (
            <>
              <dt>参与骨骼</dt>
              <dd>
                <div className="folio-link-list" style={{ marginTop: 0 }}>
                  {bones.map((name) => {
                    const rec = getStructure(name);
                    return (
                      <button
                        type="button"
                        key={name}
                        className="folio-inline-link"
                        onClick={() => onSelectStructure(name)}
                      >
                        {rec ? getDisplayTitle(rec, lang) : name}
                      </button>
                    );
                  })}
                </div>
              </dd>
            </>
          )}
        </dl>

        {motionSchematic && (
          <div className="folio-schematic-section">
            <BiomechanicsSchematic2D
              schematic={motionSchematic}
              side="right"
              selectedMeshName={null}
              hoveredMeshName={hoveredMeshName}
              motionPhase={motionPhase}
              onPhaseChange={onMotionPhaseChange}
              onSelectBundleMesh={(meshName) => {
                if (meshName) onSelectStructure(meshName);
              }}
              onHoverBundleMesh={onHoverMesh}
            />
          </div>
        )}
      </aside>
    );
  }

  if (!selectedStructure) {
    return (
      <aside className="inspector" aria-label="解剖图版说明">
        <div className="folio-head">
          <div className="folio-title-wrap">
            <h2 className="folio-h2">点击任意肌肉或骨骼开始研读</h2>
            <div className="folio-latin">Rehab Anatomy Studio · Monograph Edition</div>
          </div>
        </div>
        <div className="clinical-note-block">
          <h3 className="clinical-note-title">图鉴工作台说明</h3>
          <p className="clinical-note-text">
            左侧为 3D 和纸解剖舞台，支持多肌束矿物分色、浅深层剥离与双向点击联动；右侧为本结构对应的起止骨骼、2D 力学折纸示意图与运动/体态/代偿反向检索。
          </p>
        </div>
      </aside>
    );
  }

  const isMuscle = selectedStructure.kind === 'muscle';
  const regionMeta = REGION_META[selectedStructure.region];
  const attachmentBones = isMuscle
    ? getPrimarySideAttachmentBones(selectedStructure)
    : { originBones: [], insertionBones: [] };
  const attachedMuscles = !isMuscle ? getAttachedMusclesForBone(selectedStructure) : [];
  const reverseLinks = getReverseLinksForStructure(selectedStructure);
  const schematic = resolveSchematicForStructure(selectedStructure);
  const schematicSide = selectedStructure.side === 'left' ? 'left' : 'right';
  const swatchHex = selectedStructure.bundleColorHex ?? (isMuscle ? '#C26F61' : '#D4CCC0');

  const hasReverseLinks =
    reverseLinks.asAgonistMotions.length > 0 ||
    reverseLinks.asSynergistMotions.length > 0 ||
    reverseLinks.asTightPostures.length > 0 ||
    reverseLinks.asWeakPostures.length > 0 ||
    reverseLinks.asIntendedCompensations.length > 0 ||
    reverseLinks.asHijackerCompensations.length > 0;

  return (
    <aside className="inspector" aria-label="结构图版说明">
      <div className="folio-head">
        <div className="folio-title-wrap">
          <div className="folio-h2-row">
            <span
              className="mineral-swatch-md"
              style={{ background: swatchHex }}
              aria-hidden="true"
            />
            <h2 className="folio-h2">{getDisplayTitle(selectedStructure, lang)}</h2>
          </div>
          <div className="folio-latin">
            {selectedStructure.nameEn}
            {selectedStructure.nameJa && selectedStructure.nameJa !== selectedStructure.nameEn
              ? ` · ${selectedStructure.nameJa}`
              : ''}
          </div>
          <div className="folio-meta-line">
            {regionMeta.zh} ·{' '}
            {selectedStructure.layer === 'bone'
              ? '骨骼层'
              : selectedStructure.layer === 'deep'
                ? '深层肌'
                : '浅层肌'}
            {selectedStructure.fmaId ? ` · ${selectedStructure.fmaId}` : ''}
          </div>
        </div>
        <div className="folio-head-actions">
          <button
            type="button"
            className={`icon-btn ${isBookmarked ? 'active' : ''}`}
            onClick={() => onToggleBookmark(selectedStructure.meshName)}
            title={isBookmarked ? '取消收藏' : '收藏此结构'}
            aria-label={isBookmarked ? '取消收藏' : '收藏此结构'}
          >
            {isBookmarked ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
          </button>
        </div>
      </div>

      <div className="folio-actions-bar">
        <button
          type="button"
          className={`underline-action-btn ${isolateSelected ? 'active' : ''}`}
          onClick={onToggleIsolate}
        >
          <Focus size={13} />
          隔离查看
        </button>
        <button
          type="button"
          className="underline-action-btn"
          onClick={() => onHideMesh(selectedStructure.meshName)}
        >
          <EyeOff size={13} />
          隐藏此结构
        </button>
      </div>

      {/* 2-Column Monograph Definition List */}
      {isMuscle && (
        <dl className="folio-dl">
          {selectedStructure.originText && (
            <>
              <dt>起点</dt>
              <dd>
                <div>{selectedStructure.originText}</div>
                {attachmentBones.originBones.length > 0 && (
                  <div className="folio-link-list">
                    {attachmentBones.originBones.slice(0, 8).map((bName) => {
                      const rec = getStructure(bName);
                      return (
                        <button
                          type="button"
                          key={bName}
                          className="folio-inline-link role-sub"
                          onClick={() => onSelectStructure(bName)}
                        >
                          {rec ? getDisplayTitle(rec, lang) : bName}
                        </button>
                      );
                    })}
                  </div>
                )}
              </dd>
            </>
          )}

          {selectedStructure.insertionText && (
            <>
              <dt>止点</dt>
              <dd>
                <div>{selectedStructure.insertionText}</div>
                {attachmentBones.insertionBones.length > 0 && (
                  <div className="folio-link-list">
                    {attachmentBones.insertionBones.slice(0, 8).map((bName) => {
                      const rec = getStructure(bName);
                      return (
                        <button
                          type="button"
                          key={bName}
                          className="folio-inline-link role-sub"
                          onClick={() => onSelectStructure(bName)}
                        >
                          {rec ? getDisplayTitle(rec, lang) : bName}
                        </button>
                      );
                    })}
                  </div>
                )}
              </dd>
            </>
          )}

          {selectedStructure.actionsText && (
            <>
              <dt>主要功能</dt>
              <dd>{selectedStructure.actionsText}</dd>
            </>
          )}

          {selectedStructure.innervation && (
            <>
              <dt>神经支配</dt>
              <dd>{selectedStructure.innervation}</dd>
            </>
          )}

          {selectedStructure.stretchCue && (
            <>
              <dt>牵伸方位</dt>
              <dd>{selectedStructure.stretchCue}</dd>
            </>
          )}
        </dl>
      )}

      {/* Embedded 2D Biomechanics Schematic (360x210) */}
      {schematic && (
        <div className="folio-schematic-section">
          <BiomechanicsSchematic2D
            schematic={schematic}
            side={schematicSide}
            selectedMeshName={bundleFocusMode === 'single' ? selectedStructure.meshName : null}
            hoveredMeshName={hoveredMeshName}
            motionPhase={poseMode === 'elevated' ? 100 : 0}
            onPhaseChange={(phase) => onPoseModeChange(phase >= 50 ? 'elevated' : 'rest')}
            onSelectBundleMesh={onSelectBundleFromSchematic}
            onHoverBundleMesh={onHoverMesh}
          />
        </div>
      )}

      {/* Clinical & Rehab Note Block */}
      {(selectedStructure.clinicalNote || selectedStructure.studyNote) && (
        <div className="clinical-note-block">
          <h3 className="clinical-note-title">临床与解剖要点</h3>
          {selectedStructure.studyNote && (
            <p className="clinical-note-text">{selectedStructure.studyNote}</p>
          )}
          {selectedStructure.clinicalNote && (
            <p className="clinical-note-text" style={{ marginTop: 6 }}>
              {selectedStructure.clinicalNote}
            </p>
          )}
        </div>
      )}

      {/* Bone: Attached Muscles */}
      {!isMuscle && attachedMuscles.length > 0 && (
        <div className="folio-section">
          <h3 className="folio-section-title">
            <span>附着肌肉</span>
            <span style={{ fontWeight: 400, color: 'var(--ras-ink-muted)', fontSize: 12.5 }}>
              {attachedMuscles.length} 项
            </span>
          </h3>
          <div className="folio-link-list" style={{ marginTop: 0 }}>
            {attachedMuscles.slice(0, 16).map((m) => (
              <button
                type="button"
                key={m.meshName}
                className="folio-inline-link role-primary"
                onClick={() => onSelectStructure(m.meshName)}
              >
                {getDisplayTitle(m, lang)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bidirectional Reverse Lookup Underline Links */}
      {hasReverseLinks && (
        <div className="folio-section">
          <h3 className="folio-section-title">双向反查索引</h3>

          {(reverseLinks.asAgonistMotions.length > 0 ||
            reverseLinks.asSynergistMotions.length > 0) && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12.5, color: 'var(--ras-ink-secondary)', marginBottom: 4 }}>
                参与关节运动
              </div>
              <div className="folio-link-list" style={{ marginTop: 0 }}>
                {reverseLinks.asAgonistMotions.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    className="folio-inline-link role-primary"
                    onClick={() => onSelectMotion(m)}
                    title="作为主动肌参与"
                  >
                    主·{m.titleZh}
                  </button>
                ))}
                {reverseLinks.asSynergistMotions.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    className="folio-inline-link role-sub"
                    onClick={() => onSelectMotion(m)}
                    title="作为协同肌参与"
                  >
                    协·{m.titleZh}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(reverseLinks.asTightPostures.length > 0 || reverseLinks.asWeakPostures.length > 0) && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12.5, color: 'var(--ras-ink-secondary)', marginBottom: 4 }}>
                关联体态失衡
              </div>
              <div className="folio-link-list" style={{ marginTop: 0 }}>
                {reverseLinks.asTightPostures.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    className="folio-inline-link role-primary"
                    onClick={() => onSelectPosture(p)}
                  >
                    易紧·{p.titleZh}
                  </button>
                ))}
                {reverseLinks.asWeakPostures.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    className="folio-inline-link role-sub"
                    onClick={() => onSelectPosture(p)}
                  >
                    易弱·{p.titleZh}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(reverseLinks.asIntendedCompensations.length > 0 ||
            reverseLinks.asHijackerCompensations.length > 0) && (
            <div>
              <div style={{ fontSize: 12.5, color: 'var(--ras-ink-secondary)', marginBottom: 4 }}>
                常见发力代偿
              </div>
              <div className="folio-link-list" style={{ marginTop: 0 }}>
                {reverseLinks.asIntendedCompensations.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    className="folio-inline-link role-sub"
                    onClick={() => onSelectComp(c)}
                  >
                    掉线·{c.titleZh.split('：')[0]}
                  </button>
                ))}
                {reverseLinks.asHijackerCompensations.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    className="folio-inline-link role-warn"
                    onClick={() => onSelectComp(c)}
                  >
                    抢工·{c.titleZh.split('：')[0]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Local Study Note */}
      <div className="folio-section">
        <h3 className="folio-section-title">本地研读笔记</h3>
        <textarea
          className="folio-note-textarea"
          placeholder="记录该结构的触诊体会、动作发力感或康复观察（离线保存到本机）…"
          value={noteText}
          onChange={(e) => onNoteChange(selectedStructure.meshName, e.target.value)}
        />
      </div>
    </aside>
  );
};
