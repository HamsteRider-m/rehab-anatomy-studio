import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Focus,
  MapPin,
  ShieldAlert,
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
    <aside className="inspector">
      <div className="inspector-header">
        <div className="inspector-title-group">
          <div className="inspector-kicker">体态解剖对照 · Posture Imbalance</div>
          <h2 className="inspector-title">{pattern.titleZh}</h2>
          <div className="inspector-subtitle">{pattern.titleEn}</div>
        </div>
        <button className="icon-btn" onClick={onClose} title="返回解剖视图">
          <X size={16} />
        </button>
      </div>

      <div className="inspector-body">
        <div className="badge-row">
          {pattern.tags.map((t) => (
            <span key={t} className="tag-pill muscle">
              {t}
            </span>
          ))}
        </div>

        <div className="action-strip">
          <button
            className={`soft-btn ${isolateSelected ? 'active' : ''}`}
            onClick={onToggleIsolate}
          >
            <Focus size={13} />
            隔离失衡肌群
          </button>
        </div>

        {pattern.safetyNote && (
          <div className="coach-safety-callout">
            <div className="coach-safety-head">
              <ShieldAlert size={14} />
              <span>临床与结构护栏</span>
            </div>
            <p className="detail-text" style={{ fontSize: 12.2 }}>
              {pattern.safetyNote}
            </p>
          </div>
        )}

        <div className="detail-card">
          <div className="detail-card-title">失衡机制解析</div>
          <p className="detail-text">{pattern.summaryZh}</p>
        </div>

        <div className="detail-card">
          <div className="detail-card-title">
            <span>过紧 / 缩短肌（暖红 #bb5d5d · 需降张松解）</span>
            <span>{tightMuscles.length}</span>
          </div>
          <p className="detail-text" style={{ fontSize: 12, color: 'var(--ab-ink-light)', marginBottom: 6 }}>
            {pattern.releaseCue}
          </p>
          <div className="chip-list">
            {tightMuscles.slice(0, 12).map((name) => {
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
            <span>拉长 / 薄弱肌（冷蓝 #5d7dbb · 需激活强化）</span>
            <span>{weakMuscles.length}</span>
          </div>
          <p className="detail-text" style={{ fontSize: 12, color: 'var(--ab-ink-light)', marginBottom: 6 }}>
            {pattern.activateCue}
          </p>
          <div className="chip-list">
            {weakMuscles.slice(0, 12).map((name) => {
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

        {stressedBones.length > 0 && (
          <div className="detail-card">
            <div className="detail-card-title">
              <span>受压 / 偏移骨骼关节（琥珀 #c9a55d）</span>
              <span>{stressedBones.length}</span>
            </div>
            <div className="chip-list">
              {stressedBones.map((name) => {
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
      </div>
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
    <aside className="inspector">
      <div className="inspector-header">
        <div className="inspector-title-group">
          <div className="inspector-kicker">代偿解剖专题 · Compensation Audit</div>
          <h2 className="inspector-title">{compCase.titleZh}</h2>
          <div className="inspector-subtitle">常见诱发场景：{compCase.triggerAction}</div>
        </div>
        <button className="icon-btn" onClick={onClose} title="返回解剖视图">
          <X size={16} />
        </button>
      </div>

      <div className="inspector-body">
        {/* 1-Click Ideal vs Compensation 3D Comparison Switch */}
        <div className="comp-mode-switch">
          <button
            className={`comp-mode-btn ${viewMode === 'ideal' ? 'active-ideal' : ''}`}
            onClick={() => onViewModeChange('ideal')}
          >
            <CheckCircle2 size={14} />
            理想募集模式
          </button>
          <button
            className={`comp-mode-btn ${viewMode === 'compensation' ? 'active-comp' : ''}`}
            onClick={() => onViewModeChange('compensation')}
          >
            <AlertTriangle size={14} />
            代偿抢工现场
          </button>
        </div>

        <div className="action-strip">
          <button
            className={`soft-btn ${isolateSelected ? 'active' : ''}`}
            onClick={onToggleIsolate}
          >
            <Focus size={13} />
            隔离相关肌群
          </button>
        </div>

        {compCase.safetyNote && (
          <div className="coach-safety-callout">
            <div className="coach-safety-head">
              <ShieldAlert size={14} />
              <span>安全护栏</span>
            </div>
            <p className="detail-text" style={{ fontSize: 12.2 }}>
              {compCase.safetyNote}
            </p>
          </div>
        )}

        <div className="detail-card">
          <div className="detail-card-title">
            {viewMode === 'ideal' ? '当前 3D 视图：理想发力机制' : '当前 3D 视图：代偿抢工机制'}
          </div>
          <p className="detail-text">
            {viewMode === 'ideal' ? compCase.idealMechanism : compCase.compensationMechanism}
          </p>
        </div>

        <div className="detail-card">
          <div className="detail-card-title">
            <span>应发力主导肌（理想态红标）</span>
            <span>{intended.length}</span>
          </div>
          <div className="chip-list">
            {intended.map((name) => {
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
            <span>抢工代偿肌（代偿态琥珀标）</span>
            <span>{hijackers.length}</span>
          </div>
          <div className="chip-list">
            {hijackers.map((name) => {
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

        {stabilizers.length > 0 && (
          <div className="detail-card">
            <div className="detail-card-title">
              <span>协同稳定肌</span>
              <span>{stabilizers.length}</span>
            </div>
            <div className="chip-list">
              {stabilizers.map((name) => {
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
        )}

        {overloadedBones.length > 0 && (
          <div className="detail-card">
            <div className="detail-card-title">受压骨骼/关节</div>
            <div className="chip-list">
              {overloadedBones.map((name) => {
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

        <div className="detail-card">
          <div className="detail-card-title">现场纠偏清单</div>
          <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.4, lineHeight: 1.6 }}>
            {compCase.correctionCues.map((cue, idx) => (
              <li key={idx}>{cue}</li>
            ))}
          </ul>
        </div>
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

  const handleCopyMd = async () => {
    const md = exportSymptomSummaryMarkdown(pins);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback download
      handleDownloadMd();
    }
  };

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

  return (
    <aside className="inspector">
      <div className="inspector-header">
        <div className="inspector-title-group">
          <div className="inspector-kicker">3D 症状定位板 · Symptom Locator</div>
          <h2 className="inspector-title">表面标点与体感转译</h2>
          <div className="inspector-subtitle">整合数字疼痛人体图 + 解剖定位板</div>
        </div>
      </div>

      <div className="inspector-body">
        <button
          className={`soft-btn ${pinDropMode ? 'active' : ''}`}
          style={{ width: '100%', justifyContent: 'center', padding: '8px 10px', fontWeight: 600 }}
          onClick={onTogglePinDropMode}
        >
          <MapPin size={14} />
          {pinDropMode ? '正在标点模式：请直接点击左侧 3D 人体表面' : '开启 3D 表面点击打点'}
        </button>

        {/* Draft Pin Settings */}
        <div className="detail-card">
          <div className="detail-card-title">新标点预设属性</div>
          <div className="coach-filter-row" style={{ marginBottom: 8 }}>
            {(Object.keys(SYMPTOM_TYPE_META) as SymptomType[]).map((t) => (
              <button
                key={t}
                className={`coach-filter-chip ${draftType === t ? 'active' : ''}`}
                onClick={() => onDraftTypeChange(t)}
              >
                {SYMPTOM_TYPE_META[t].labelZh}
              </button>
            ))}
          </div>

          <div className="slider-row" style={{ marginBottom: 8 }}>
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

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input
              type="text"
              value={draftTrigger}
              onChange={(e) => onDraftTriggerChange(e.target.value)}
              placeholder="触发动作/方向（如：久坐起身、屈髋 80°、下楼梯）"
              style={{
                height: 30,
                padding: '0 8px',
                borderRadius: 'var(--ab-radius-sm)',
                border: '1px solid var(--ab-border)',
                background: 'var(--ab-bg)',
                fontSize: 12,
              }}
            />
            <select
              value={draftConfidence}
              onChange={(e) => onDraftConfidenceChange(e.target.value as ConfidenceLevel)}
              style={{
                height: 30,
                padding: '0 8px',
                borderRadius: 'var(--ab-radius-sm)',
                border: '1px solid var(--ab-border)',
                background: 'var(--ab-bg)',
                fontSize: 12,
              }}
            >
              {(Object.keys(CONFIDENCE_LABELS) as ConfidenceLevel[]).map((c) => (
                <option key={c} value={c}>
                  {CONFIDENCE_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Pin HPI Card */}
        {activePin && (
          <div className="detail-card">
            <div className="detail-card-title">
              <span>选中标点 · HPI 结构化转译</span>
              <button
                className="search-clear-btn"
                onClick={() => onDeletePin(activePin.id)}
                title="删除此标点"
              >
                <Trash2 size={13} />
              </button>
            </div>
            <p className="detail-text" style={{ fontSize: 12.2 }}>
              {translatePinToHpiLine(activePin)}
            </p>
            <div className="action-strip" style={{ marginTop: 8 }}>
              <button
                className="soft-btn"
                onClick={() => onSelectStructure(activePin.meshName)}
              >
                查看该解剖结构详情
              </button>
            </div>
            <textarea
              className="note-textarea"
              style={{ marginTop: 8, minHeight: 56 }}
              placeholder="补充当时体感、持续时间或缓解方式…"
              value={activePin.note}
              onChange={(e) => onUpdatePinNote(activePin.id, e.target.value)}
            />
          </div>
        )}

        {/* Saved Pins List */}
        <div className="detail-card">
          <div className="detail-card-title">
            <span>已标记位置（{pins.length}）</span>
          </div>
          {pins.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--ab-ink-light)' }}>
              点击上方「开启 3D 表面点击打点」，然后在 3D 人体模型任意位置单击即可锚定记录。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {pins.map((p) => (
                <button
                  key={p.id}
                  className={`coach-exercise-card ${activePin?.id === p.id ? 'selected' : ''}`}
                  style={{ marginBottom: 0, padding: '7px 9px' }}
                  onClick={() => onSelectPin(p)}
                >
                  <div className="coach-card-top">
                    <span className="coach-card-title" style={{ fontSize: 12.4 }}>
                      {p.feltLocation}
                    </span>
                    <span
                      className="tag-pill"
                      style={{
                        borderColor: SYMPTOM_TYPE_META[p.symptomType].colorHex,
                        color: SYMPTOM_TYPE_META[p.symptomType].colorHex,
                      }}
                    >
                      {SYMPTOM_TYPE_META[p.symptomType].labelZh.split(' ')[0]} {p.intensity}/10
                    </span>
                  </div>
                  <div className="coach-card-meta">
                    <span>{p.triggerDirection}</span>
                    <span>·</span>
                    <span>{p.conceptId}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* PGHD Export Actions */}
        <div className="action-strip">
          <button className="soft-btn active" onClick={handleCopyMd}>
            <Copy size={13} />
            {copied ? '已复制复诊摘要' : '复制 Markdown 摘要'}
          </button>
          <button className="soft-btn" onClick={handleDownloadMd}>
            <Download size={13} />
            导出 .md
          </button>
        </div>

        <div
          style={{
            fontSize: 11,
            color: 'var(--ab-ink-muted)',
            lineHeight: 1.5,
            padding: '4px 2px',
          }}
        >
          {CLINICAL_DISCLAIMER}
        </div>
      </div>
    </aside>
  );
};
