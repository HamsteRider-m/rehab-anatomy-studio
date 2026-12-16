import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Focus,
  MapPin,
  Trash2,
  X,
} from 'lucide-react';
import {
  CLINICAL_DISCLAIMER,
  CONFIDENCE_LABELS,
  SYMPTOM_TYPE_META,
  exportSymptomSummaryMarkdown,
  getDisplayTitle,
  getStructure,
  matchMeshesByPatterns,
  translatePinToHpiLine,
  type CompensationCase,
  type ConfidenceLevel,
  type LangCode,
  type PosturePattern,
  type SymptomPin,
  type SymptomType,
} from '../modules/anatomy-engine';

interface PostureInspectorProps {
  lang: LangCode;
  pattern: PosturePattern;
  isolateSelected: boolean;
  onToggleIsolate: () => void;
  onSelectStructure: (meshName: string) => void;
  onClose: () => void;
}

export const PostureInspector: React.FC<PostureInspectorProps> = ({
  lang,
  pattern,
  isolateSelected,
  onToggleIsolate,
  onSelectStructure,
  onClose,
}) => {
  const tightMuscles = matchMeshesByPatterns(pattern.tightPatterns, 'muscle');
  const weakMuscles = matchMeshesByPatterns(pattern.weakPatterns, 'muscle');
  const stressedBones = matchMeshesByPatterns(pattern.stressedBonePatterns, 'bone').slice(0, 12);

  return (
    <aside className="inspector" aria-label="体态失衡图版说明">
      <div className="folio-head">
        <div className="folio-title-wrap">
          <h2 className="folio-h2">{pattern.titleZh}</h2>
          <div className="folio-latin">{pattern.titleEn}</div>
          <div className="folio-meta-line">{pattern.tags.join(' · ')}</div>
        </div>
        <div className="folio-head-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            title="返回解剖视图"
            aria-label="返回解剖视图"
          >
            <X size={15} />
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
          隔离失衡肌群
        </button>
      </div>

      {pattern.safetyNote && (
        <div className="clinical-note-block">
          <h3 className="clinical-note-title">临床与结构护栏</h3>
          <p className="clinical-note-text">{pattern.safetyNote}</p>
        </div>
      )}

      <dl className="folio-dl">
        <dt>失衡机制</dt>
        <dd>{pattern.summaryZh}</dd>

        <dt>过紧缩短</dt>
        <dd>
          <div>{pattern.releaseCue}</div>
          <div className="folio-link-list">
            {tightMuscles.slice(0, 12).map((name) => {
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

        <dt>拉长薄弱</dt>
        <dd>
          <div>{pattern.activateCue}</div>
          <div className="folio-link-list">
            {weakMuscles.slice(0, 12).map((name) => {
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

        {stressedBones.length > 0 && (
          <>
            <dt>受压骨骼</dt>
            <dd>
              <div className="folio-link-list" style={{ marginTop: 0 }}>
                {stressedBones.map((name) => {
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
      </dl>
    </aside>
  );
};

interface CompensationInspectorProps {
  lang: LangCode;
  compCase: CompensationCase;
  viewMode: 'ideal' | 'compensation';
  onViewModeChange: (m: 'ideal' | 'compensation') => void;
  isolateSelected: boolean;
  onToggleIsolate: () => void;
  onSelectStructure: (meshName: string) => void;
  onClose: () => void;
}

export const CompensationInspector: React.FC<CompensationInspectorProps> = ({
  lang,
  compCase,
  viewMode,
  onViewModeChange,
  isolateSelected,
  onToggleIsolate,
  onSelectStructure,
  onClose,
}) => {
  const intended = matchMeshesByPatterns(compCase.intendedPatterns, 'muscle');
  const stabilizers = matchMeshesByPatterns(compCase.stabilizerPatterns, 'muscle');
  const hijackers = matchMeshesByPatterns(compCase.hijackerPatterns, 'muscle');
  const overloadedBones = matchMeshesByPatterns(compCase.overloadedBonePatterns, 'bone').slice(0, 10);

  return (
    <aside className="inspector" aria-label="发力代偿图版说明">
      <div className="folio-head">
        <div className="folio-title-wrap">
          <h2 className="folio-h2">{compCase.titleZh}</h2>
          <div className="folio-latin">{compCase.titleEn}</div>
          <div className="folio-meta-line">常见诱发场景：{compCase.triggerAction}</div>
        </div>
        <div className="folio-head-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            title="返回解剖视图"
            aria-label="返回解剖视图"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="comp-mode-switch" role="group" aria-label="募集对照模式">
        <button
          type="button"
          className={`comp-mode-btn ${viewMode === 'ideal' ? 'active-ideal' : ''}`}
          onClick={() => onViewModeChange('ideal')}
        >
          <CheckCircle2 size={14} />
          理想募集模式
        </button>
        <button
          type="button"
          className={`comp-mode-btn ${viewMode === 'compensation' ? 'active-comp' : ''}`}
          onClick={() => onViewModeChange('compensation')}
        >
          <AlertTriangle size={14} />
          代偿抢工现场
        </button>
      </div>

      <div className="folio-actions-bar">
        <button
          type="button"
          className={`underline-action-btn ${isolateSelected ? 'active' : ''}`}
          onClick={onToggleIsolate}
        >
          <Focus size={13} />
          隔离相关肌群
        </button>
      </div>

      {compCase.safetyNote && (
        <div className="clinical-note-block">
          <h3 className="clinical-note-title">安全护栏</h3>
          <p className="clinical-note-text">{compCase.safetyNote}</p>
        </div>
      )}

      <dl className="folio-dl">
        <dt>{viewMode === 'ideal' ? '理想机制' : '代偿机制'}</dt>
        <dd>{viewMode === 'ideal' ? compCase.idealMechanism : compCase.compensationMechanism}</dd>

        <dt>主导肌</dt>
        <dd>
          <div className="folio-link-list" style={{ marginTop: 0 }}>
            {intended.map((name) => {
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

        <dt>代偿肌</dt>
        <dd>
          <div className="folio-link-list" style={{ marginTop: 0 }}>
            {hijackers.map((name) => {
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

        {stabilizers.length > 0 && (
          <>
            <dt>协同稳定</dt>
            <dd>
              <div className="folio-link-list" style={{ marginTop: 0 }}>
                {stabilizers.map((name) => {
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

        {overloadedBones.length > 0 && (
          <>
            <dt>受压骨骼</dt>
            <dd>
              <div className="folio-link-list" style={{ marginTop: 0 }}>
                {overloadedBones.map((name) => {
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

      <div className="folio-section">
        <h3 className="folio-section-title">现场纠偏要点</h3>
        <ul className="folio-list-ul">
          {compCase.correctionCues.map((cue, idx) => (
            <li key={idx}>{cue}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
};

interface SymptomLocatorInspectorProps {
  pins: SymptomPin[];
  activePinId: string | null;
  pinDropMode: boolean;
  onTogglePinDropMode: () => void;
  draftType: SymptomType;
  onDraftTypeChange: (t: SymptomType) => void;
  draftIntensity: number;
  onDraftIntensityChange: (v: number) => void;
  draftTrigger: string;
  onDraftTriggerChange: (v: string) => void;
  draftConfidence: ConfidenceLevel;
  onDraftConfidenceChange: (c: ConfidenceLevel) => void;
  onSelectPin: (pin: SymptomPin) => void;
  onDeletePin: (id: string) => void;
  onUpdatePinNote: (id: string, note: string) => void;
  onSelectStructure: (meshName: string) => void;
}

export const SymptomLocatorInspector: React.FC<SymptomLocatorInspectorProps> = ({
  pins,
  activePinId,
  pinDropMode,
  onTogglePinDropMode,
  draftType,
  onDraftTypeChange,
  draftIntensity,
  onDraftIntensityChange,
  draftTrigger,
  onDraftTriggerChange,
  draftConfidence,
  onDraftConfidenceChange,
  onSelectPin,
  onDeletePin,
  onUpdatePinNote,
  onSelectStructure,
}) => {
  const [copied, setCopied] = useState(false);
  const activePin = pins.find((p) => p.id === activePinId) ?? pins[0] ?? null;

  const handleDownloadMd = () => {
    const md = exportSymptomSummaryMarkdown(pins);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anatomy-symptom-summary-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyMd = async () => {
    const md = exportSymptomSummaryMarkdown(pins);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      handleDownloadMd();
    }
  };

  return (
    <aside className="inspector" aria-label="3D 症状定位板">
      <div className="folio-head">
        <div className="folio-title-wrap">
          <h2 className="folio-h2">表面标点与体感转译</h2>
          <div className="folio-latin">3D Surface Symptom Locator</div>
        </div>
      </div>

      <div className="folio-actions-bar">
        <button
          type="button"
          className={`underline-action-btn ${pinDropMode ? 'active' : ''}`}
          onClick={onTogglePinDropMode}
        >
          <MapPin size={14} />
          {pinDropMode ? '正在标点：请点击左侧 3D 人体表面' : '开启 3D 表面点击打点'}
        </button>
      </div>

      <div className="folio-section">
        <h3 className="folio-section-title">新标点预设属性</h3>
        <div className="symptom-type-row">
          {(Object.keys(SYMPTOM_TYPE_META) as SymptomType[]).map((t) => (
            <button
              type="button"
              key={t}
              className={`symptom-type-btn ${draftType === t ? 'active' : ''}`}
              onClick={() => onDraftTypeChange(t)}
            >
              {SYMPTOM_TYPE_META[t].labelZh}
            </button>
          ))}
        </div>

        <div className="slider-row" style={{ marginBottom: 10 }}>
          <div className="slider-label-row">
            <span>体感强度 (NRS 0–10)</span>
            <strong>{draftIntensity} / 10</strong>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            value={draftIntensity}
            onChange={(e) => onDraftIntensityChange(Number(e.target.value))}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            type="text"
            className="folio-input"
            value={draftTrigger}
            onChange={(e) => onDraftTriggerChange(e.target.value)}
            placeholder="触发动作或方向（如：久坐起身、屈髋 80°、下楼梯）"
          />
          <select
            className="folio-select"
            value={draftConfidence}
            onChange={(e) => onDraftConfidenceChange(e.target.value as ConfidenceLevel)}
          >
            {(Object.keys(CONFIDENCE_LABELS) as ConfidenceLevel[]).map((c) => (
              <option key={c} value={c}>
                {CONFIDENCE_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {activePin && (
        <div className="folio-section">
          <div className="folio-section-title">
            <span>选中标点 · HPI 结构化转译</span>
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onDeletePin(activePin.id)}
              title="删除此标点"
              aria-label="删除此标点"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <p className="folio-body-text">{translatePinToHpiLine(activePin)}</p>
          <div className="folio-actions-bar" style={{ borderBottom: 'none', paddingBottom: 6 }}>
            <button
              type="button"
              className="underline-action-btn"
              onClick={() => onSelectStructure(activePin.meshName)}
            >
              查看该解剖结构详情
            </button>
          </div>
          <textarea
            className="folio-note-textarea"
            style={{ minHeight: 60 }}
            placeholder="补充当时体感、持续时间或缓解方式…"
            value={activePin.note}
            onChange={(e) => onUpdatePinNote(activePin.id, e.target.value)}
          />
        </div>
      )}

      <div className="folio-section">
        <h3 className="folio-section-title">已标记位置 ({pins.length})</h3>
        {pins.length === 0 ? (
          <p className="folio-body-text" style={{ color: 'var(--ras-ink-secondary)' }}>
            点击上方「开启 3D 表面点击打点」，然后在 3D 人体模型任意位置单击即可锚定记录。
          </p>
        ) : (
          <div>
            {pins.map((p) => (
              <button
                type="button"
                key={p.id}
                className={`monograph-list-card ${activePin?.id === p.id ? 'selected' : ''}`}
                onClick={() => onSelectPin(p)}
              >
                <div className="monograph-list-title">
                  {p.feltLocation} · {SYMPTOM_TYPE_META[p.symptomType].labelZh.split(' ')[0]}{' '}
                  {p.intensity}/10
                </div>
                <div className="monograph-list-meta">
                  {p.triggerDirection} · {p.conceptId}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="folio-actions-bar">
        <button type="button" className="underline-action-btn active" onClick={handleCopyMd}>
          <Copy size={13} />
          {copied ? '已复制复诊摘要' : '复制 Markdown 摘要'}
        </button>
        <button type="button" className="underline-action-btn" onClick={handleDownloadMd}>
          <Download size={13} />
          导出 .md
        </button>
      </div>

      <div className="folio-disclaimer">{CLINICAL_DISCLAIMER}</div>
    </aside>
  );
};
