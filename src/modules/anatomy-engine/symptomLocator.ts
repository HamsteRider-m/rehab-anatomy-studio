/**
 * Consolidated 3D Symptom & Anatomy Locator Module
 * Features:
 *  - 3D surface raycast anchors with FMA conceptId contract
 *  - Strict separation of felt site vs suspected anatomical structure
 *  - Quick pinning of pain / clicking / tightness / numbness with trigger context
 *  - Structured HPI phrasing & PGHD Markdown export with non-diagnostic disclaimer
 */

import type { SideCode } from './types';
import { getStructure } from './catalog';

export const ATLAS_VERSION = 'bodyexplorer-bp3d-za-v1';

export type SymptomType = 'pain' | 'clicking' | 'tightness' | 'numbness';
export type ConfidenceLevel = 'rough_area' | 'likely_structure' | 'palpated_clear';

export const SYMPTOM_TYPE_META: Record<
  SymptomType,
  { labelZh: string; colorHex: string; clinicalTerm: string }
> = {
  pain: { labelZh: '疼痛 / 刺痛', colorHex: '#bb5d5d', clinicalTerm: '局部痛感 (Pain)' },
  clicking: { labelZh: '弹响 / 卡顿', colorHex: '#c9a55d', clinicalTerm: '机械弹响/卡涩 (Snapping/Clicking)' },
  tightness: { labelZh: '紧绷 / 酸胀', colorHex: '#5d7dbb', clinicalTerm: '肌张力增高/酸紧 (Tightness)' },
  numbness: { labelZh: '发麻 / 放射感', colorHex: '#8b5dbb', clinicalTerm: '感觉异常/放射麻感 (Paresthesia)' },
};

export const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  rough_area: '大致体感区域（不强选单肌）',
  likely_structure: '疑似相邻深/浅层结构',
  palpated_clear: '触诊边界较清晰',
};

export const CLINICAL_DISCLAIMER =
  '说明：本记录基于开源通用三维解剖模型（BodyExplorer / BodyParts3D + Z-Anatomy）辅助个人体感位置与自述整理，不构成个体化医学诊断或临床处方；如出现进行性肌力下降、持续放射麻木或红旗症状请及时线下就医。';

export interface SymptomPin {
  id: string;
  createdAt: string;
  atlasVersion: string;
  /** Stable anatomical concept ID (FMA) for cross-atlas & sex-specific crosswalk */
  conceptId: string;
  meshName: string;
  laterality: SideCode;
  /** World-normalized 3D anchor coordinates on the standing 1.72m body */
  anchorPosition: [number, number, number];
  /** Felt-site colloquial description ("我感觉在哪") — strictly separated from anatomy guess */
  feltLocation: string;
  symptomType: SymptomType;
  /** NRS 0-10 intensity */
  intensity: number;
  triggerDirection: string;
  confidence: ConfidenceLevel;
  note: string;
}

export function createSymptomPin(input: {
  meshName: string;
  anchorPosition: [number, number, number];
  feltLocation?: string;
  symptomType: SymptomType;
  intensity: number;
  triggerDirection: string;
  confidence: ConfidenceLevel;
  note?: string;
}): SymptomPin {
  const rec = getStructure(input.meshName);
  const clampedIntensity = Math.min(10, Math.max(0, Math.round(input.intensity)));
  return {
    id: `pin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    atlasVersion: ATLAS_VERSION,
    conceptId: rec?.conceptId || rec?.fmaId || `mesh:${input.meshName}`,
    meshName: input.meshName,
    laterality: rec?.side ?? 'midline',
    anchorPosition: [
      Number(input.anchorPosition[0].toFixed(4)),
      Number(input.anchorPosition[1].toFixed(4)),
      Number(input.anchorPosition[2].toFixed(4)),
    ],
    feltLocation: (input.feltLocation?.trim() || rec?.nameZh || input.meshName),
    symptomType: input.symptomType,
    intensity: clampedIntensity,
    triggerDirection: input.triggerDirection.trim() || '静息 / 日常活动',
    confidence: input.confidence,
    note: input.note?.trim() || '',
  };
}

/**
 * Translate a SymptomPin into concise structured clinical HPI phrasing
 * while keeping felt location strictly separated from suspected anatomical structure.
 */
export function translatePinToHpiLine(pin: SymptomPin): string {
  const rec = getStructure(pin.meshName);
  const sideZh = pin.laterality === 'left' ? '左侧' : pin.laterality === 'right' ? '右侧' : '中线';
  const meta = SYMPTOM_TYPE_META[pin.symptomType];
  const structLabel = rec ? `${rec.nameZh} (${rec.nameEn}, ${rec.fmaId || '—'})` : pin.meshName;
  return `[${sideZh}] 体感位置：${pin.feltLocation}｜表现：${meta.clinicalTerm}（NRS ${pin.intensity}/10）｜诱发/方向：${pin.triggerDirection}｜模型相邻参考结构：${structLabel}（${CONFIDENCE_LABELS[pin.confidence]}）`;
}

export function exportSymptomSummaryMarkdown(pins: SymptomPin[], backgroundNote = ''): string {
  const lines: string[] = [
    '# 3D 解剖定位与症状自述摘要（PGHD）',
    '',
    `- 生成时间：${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    `- 坐标底座：\`${ATLAS_VERSION}\`（开源 BodyExplorer 467 肌肉 + 201 骨骼）`,
    `- 标记总数：${pins.length} 条`,
    '',
  ];

  if (backgroundNote.trim()) {
    lines.push('## 既有评估与背景（用户自填）', '', backgroundNote.trim(), '');
  }

  lines.push('## 分部位结构化记录', '');
  if (pins.length === 0) {
    lines.push('（当前暂无 3D 表面标点记录）', '');
  } else {
    pins.forEach((pin, idx) => {
      lines.push(`### ${idx + 1}. ${pin.feltLocation}（${SYMPTOM_TYPE_META[pin.symptomType].labelZh} · ${pin.intensity}/10）`);
      lines.push(`- **HPI 结构化转译**：${translatePinToHpiLine(pin)}`);
      lines.push(
        `- **空间锚点**：\`[${pin.anchorPosition.join(', ')}]\` · \`${pin.conceptId}\` · 记录于 ${pin.createdAt.slice(0, 10)}`,
      );
      if (pin.note) {
        lines.push(`- **补充体感备注**：${pin.note}`);
      }
      lines.push('');
    });
  }

  lines.push('---', '', `> ${CLINICAL_DISCLAIMER}`);
  return lines.join('\n');
}

export function parseSymptomPinsBackup(rawJson: string): SymptomPin[] {
  const parsed = JSON.parse(rawJson);
  const arr = Array.isArray(parsed) ? parsed : parsed?.pins;
  if (!Array.isArray(arr)) {
    throw new Error('无效的备份 JSON：缺少 pins 数组');
  }
  return arr
    .filter(
      (item): item is SymptomPin =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.meshName === 'string' &&
        Array.isArray(item.anchorPosition) &&
        item.anchorPosition.length === 3 &&
        typeof item.symptomType === 'string',
    )
    .map((item) => ({
      ...item,
      intensity: Math.min(10, Math.max(0, Number(item.intensity) || 0)),
    }));
}
