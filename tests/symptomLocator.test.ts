import { describe, expect, it } from 'vitest';
import {
  ATLAS_VERSION,
  CLINICAL_DISCLAIMER,
  createSymptomPin,
  exportSymptomSummaryMarkdown,
  parseSymptomPinsBackup,
  translatePinToHpiLine,
} from '../src/modules/anatomy-engine';

describe('Consolidated 3D Symptom Locator', () => {
  it('creates an FMA-anchored symptom pin and clamps NRS intensity to 0-10', () => {
    const pin = createSymptomPin({
      meshName: 'right supraspinatus',
      anchorPosition: [0.15215, 1.38123, -0.04218],
      feltLocation: '右肩前外侧肩峰下方',
      symptomType: 'clicking',
      intensity: 14,
      triggerDirection: '手臂外展过顶 90°–120°',
      confidence: 'likely_structure',
      note: '热身后轻度缓解',
    });

    expect(pin.atlasVersion).toBe(ATLAS_VERSION);
    expect(pin.laterality).toBe('right');
    expect(pin.intensity).toBe(10);
    expect(pin.conceptId).toMatch(/^FMA/);
    expect(pin.anchorPosition).toEqual([0.1522, 1.3812, -0.0422]);
  });

  it('translates pins to structured HPI lines and exports Markdown with clinical disclaimer', () => {
    const pin = createSymptomPin({
      meshName: 'lateral head of left gastrocnemius',
      anchorPosition: [-0.09, 0.36, -0.06],
      feltLocation: '左小腿后外侧上段',
      symptomType: 'tightness',
      intensity: 4,
      triggerDirection: '连续跑跳或站姿提踵',
      confidence: 'rough_area',
    });

    const hpi = translatePinToHpiLine(pin);
    expect(hpi).toContain('[左侧]');
    expect(hpi).toContain('左小腿后外侧上段');
    expect(hpi).toContain('NRS 4/10');
    expect(hpi).toContain('lateral head of left gastrocnemius');

    const md = exportSymptomSummaryMarkdown([pin], '示例备注：本周跑量增加 20%');
    expect(md).toContain('# 3D 解剖定位与症状自述摘要（PGHD）');
    expect(md).toContain('示例备注：本周跑量增加 20%');
    expect(md).toContain(CLINICAL_DISCLAIMER);
  });

  it('validates JSON backup import and rejects invalid payloads', () => {
    const pin = createSymptomPin({
      meshName: 'clavicular part of right pectoralis major',
      anchorPosition: [0.09, 1.35, 0.11],
      symptomType: 'pain',
      intensity: 3,
      triggerDirection: '卧推底部离心阶段',
      confidence: 'palpated_clear',
    });
    const roundtrip = parseSymptomPinsBackup(JSON.stringify({ pins: [pin] }));
    expect(roundtrip).toHaveLength(1);
    expect(roundtrip[0].meshName).toBe('clavicular part of right pectoralis major');

    expect(() => parseSymptomPinsBackup(JSON.stringify({ foo: 'bar' }))).toThrow();
  });
});
