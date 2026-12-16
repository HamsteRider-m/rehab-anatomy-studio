import React, { useMemo, useState } from 'react';
import { CheckCircle2, Compass, RefreshCw, XCircle } from 'lucide-react';
import {
  ANATOMY_CATALOG,
  REGION_META,
  getDisplayTitle,
  type LangCode,
  type RegionId,
  type StructureRecord,
} from '../modules/anatomy-engine';

interface DictionaryOverlayProps {
  lang: LangCode;
  onJumpTo3D: (meshName: string) => void;
}

export const DictionaryOverlay: React.FC<DictionaryOverlayProps> = ({
  lang: _lang,
  onJumpTo3D,
}) => {
  void _lang;
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'all' | 'muscle' | 'bone'>('all');
  const [region, setRegion] = useState<RegionId | 'all'>('all');
  const [onlyCurated, setOnlyCurated] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ANATOMY_CATALOG.filter((item) => {
      if (kind !== 'all' && item.kind !== kind) return false;
      if (region !== 'all' && item.region !== region) return false;
      if (onlyCurated && !item.curated) return false;
      if (!q) return true;
      return (
        item.nameZh.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.nameJa.toLowerCase().includes(q) ||
        item.fmaId.toLowerCase().includes(q) ||
        (item.actionsText?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [query, kind, region, onlyCurated]);

  return (
    <div className="dictionary-overlay">
      <div className="dict-toolbar">
        <span className="dict-title">
          解剖词典（{filtered.length} / {ANATOMY_CATALOG.length}）
        </span>
        <input
          type="text"
          className="folio-input"
          style={{ width: 260 }}
          placeholder="过滤中/英/日文名称、FMA ID 或动作功能…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="folio-select"
          style={{ width: 140 }}
          value={kind}
          onChange={(e) => setKind(e.target.value as 'all' | 'muscle' | 'bone')}
        >
          <option value="all">全部类型</option>
          <option value="muscle">骨骼肌 / 肌腱</option>
          <option value="bone">骨骼</option>
        </select>
        <select
          className="folio-select"
          style={{ width: 150 }}
          value={region}
          onChange={(e) => setRegion(e.target.value as RegionId | 'all')}
        >
          <option value="all">全部部位</option>
          {(Object.keys(REGION_META) as RegionId[]).map((r) => (
            <option key={r} value={r}>
              {REGION_META[r].zh}
            </option>
          ))}
        </select>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={onlyCurated}
            onChange={(e) => setOnlyCurated(e.target.checked)}
          />
          仅显示重点起止点解析结构
        </label>
      </div>

      <div className="dict-table-wrap">
        <table className="dict-table">
          <thead>
            <tr>
              <th>中文名称</th>
              <th>学名 / 日本語</th>
              <th>部位与层级</th>
              <th>FMA 编码</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 250).map((item) => (
              <tr key={item.meshName}>
                <td style={{ fontWeight: 600, fontFamily: 'var(--ras-font-serif)' }}>
                  {item.nameZh}
                </td>
                <td>
                  <div
                    style={{
                      fontFamily: "Georgia, 'Times New Roman', serif",
                      fontStyle: 'italic',
                      color: 'var(--ras-ink-secondary)',
                    }}
                  >
                    {item.nameEn}
                  </div>
                  {item.nameJa !== item.nameEn && (
                    <div style={{ fontSize: 12.5, color: 'var(--ras-ink-muted)' }}>
                      {item.nameJa}
                    </div>
                  )}
                </td>
                <td>
                  {REGION_META[item.region].zh} ·{' '}
                  {item.kind === 'bone' ? '骨骼' : item.layer === 'deep' ? '深层肌' : '浅层肌'}
                </td>
                <td style={{ fontFamily: 'var(--ras-font-mono)', fontSize: 12.5 }}>
                  {item.fmaId || '—'}
                </td>
                <td>
                  <button
                    type="button"
                    className="underline-action-btn"
                    onClick={() => onJumpTo3D(item.meshName)}
                  >
                    <Compass size={13} />
                    3D 定位
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > 250 && (
          <div className="empty-state">
            已展示前 250 条结果，请输入关键词进一步精确筛选（共匹配 {filtered.length} 条）。
          </div>
        )}
      </div>
    </div>
  );
};

interface QuizCardProps {
  lang: LangCode;
  target: StructureRecord;
  options: StructureRecord[];
  pickedMesh: string | null;
  onPick: (meshName: string) => void;
  onNext: () => void;
  correctCount: number;
  totalCount: number;
}

export const QuizFloatingCard: React.FC<QuizCardProps> = ({
  lang,
  target,
  options,
  pickedMesh,
  onPick,
  onNext,
  correctCount,
  totalCount,
}) => {
  const answered = pickedMesh !== null;
  const isCorrect = pickedMesh === target.meshName;
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  return (
    <div className="quiz-floating-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontFamily: 'var(--ras-font-serif)', fontWeight: 700, fontSize: 15 }}>
          3D 视觉定位测验
        </span>
        <span style={{ fontSize: 12.5, color: 'var(--ras-ink-secondary)' }}>
          正确率 {accuracy}% ({correctCount}/{totalCount})
        </span>
      </div>
      <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ras-ink-primary)' }}>
        请识别 3D 模型中重点高亮的解剖结构：
      </div>
      <div style={{ fontSize: 12.5, color: 'var(--ras-ink-secondary)' }}>
        所属区域：{REGION_META[target.region].zh} ·{' '}
        {target.layer === 'deep' ? '深层肌肉（已自动剥离浅层）' : '浅层肌肉'}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {options.map((opt) => {
          let cls = 'quiz-option-btn';
          if (answered) {
            if (opt.meshName === target.meshName) cls += ' correct';
            else if (opt.meshName === pickedMesh) cls += ' wrong';
          }
          return (
            <button
              type="button"
              key={opt.meshName}
              className={cls}
              disabled={answered}
              onClick={() => onPick(opt.meshName)}
            >
              <div style={{ fontWeight: 600 }}>{getDisplayTitle(opt, lang)}</div>
              <div
                style={{
                  fontFamily: "Georgia, 'Times New Roman', serif",
                  fontStyle: 'italic',
                  fontSize: 12.5,
                  color: 'var(--ras-ink-muted)',
                }}
              >
                {opt.nameEn}
              </div>
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 8,
            borderTop: '1px solid var(--ras-rule-hairline)',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 13,
              fontWeight: 600,
              color: isCorrect ? 'var(--ras-pigment-yanagi-back)' : 'var(--ras-pigment-bengara-back)',
            }}
          >
            {isCorrect ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
            {isCorrect ? '回答正确' : `正确答案：${target.nameZh}`}
          </span>
          <button type="button" className="underline-action-btn active" onClick={onNext}>
            <RefreshCw size={13} />
            下一题
          </button>
        </div>
      )}
    </div>
  );
};
