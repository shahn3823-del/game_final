// 녹화 CSV 읽기 → 품질 검사 → 2초 창 → 특징과 라벨. 학습·평가가 같이 쓴다.
// 라벨은 파일 이름의 동작(MMDD_장소_사람_동작_방식_NN.csv)에서만 온다.
import fs from 'node:fs';
import path from 'node:path';
import { qa, CLASSES, COLUMNS } from '../../src/core/recording.js';
import { features, FEATURE_CFG } from '../../src/core/features.js';
import { countFile, ruleLabel } from '../../baseline/rules.js';

export const DATA = {
  trimStartMs: 1000,   // 파일 앞 1초는 쓰지 않는다(시작 버튼 누른 직후)
  trimEndMs: 59000,    // 파일 뒤 1초도 쓰지 않는다
  trainStyle: 'mix',   // 학습·평가에 쓰는 녹화 방식. onoff 는 쉬는 구간이 섞여 있어 뺀다
};

export const CLASS_IDS = CLASSES.map((c) => c.id);

const NAME = /^(\d{4})_([^_]+)_(P\d+)_([a-z]+)_([a-z]+)_(\d+)\.csv$/;

export function parseName(file) {
  const m = NAME.exec(file);
  if (!m) return null;
  return { date: m[1], place: m[2], person: m[3], cls: m[4], style: m[5], n: Number(m[6]) };
}

export function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!lines.length) return { error: '빈 파일' };
  const head = lines[0].split(',').map((h) => h.trim());
  const missing = COLUMNS.filter((c) => !head.includes(c));
  if (missing.length) return { error: `열이 없어요: ${missing.join(' ')}` };
  const samples = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(',');
    const s = {};
    for (let k = 0; k < head.length; k++) {
      const c = (cells[k] ?? '').trim();
      s[head[k]] = c === '' ? null : Number(c);
    }
    if (s.t_ms == null || Number.isNaN(s.t_ms)) continue;
    samples.push(s);
  }
  return { samples };
}

// 폴더의 CSV 전부. 이름이 규칙과 다르거나 품질 검사에 걸린 파일은 ok=false 와 이유를 단다
export function loadDir(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.csv')).sort().map((file) => {
    const meta = parseName(file);
    if (!meta) return { file, meta: null, ok: false, reasons: ['파일 이름이 규칙과 달라요'] };
    const parsed = parseCsv(fs.readFileSync(path.join(dir, file), 'utf8'));
    if (parsed.error) return { file, meta, ok: false, reasons: [parsed.error] };
    const q = qa(parsed.samples);
    const reasons = [...q.reasons];
    if (!CLASS_IDS.includes(meta.cls)) reasons.push(`모르는 동작: ${meta.cls}`);
    return { file, meta, samples: parsed.samples, qa: q, ok: reasons.length === 0, reasons };
  });
}

// 파일 하나 → 창들. 모델 특징(x)과 규칙 기준선의 판단(rule)을 같은 창에서 만든다
export function windowsOf(samples, cfg = FEATURE_CFG, data = DATA) {
  const counted = countFile(samples);
  const out = [];
  let i0 = 0; let i1 = 0;
  for (let t = data.trimStartMs; t + cfg.windowMs <= data.trimEndMs; t += cfg.hopMs) {
    while (i0 < samples.length && samples[i0].t_ms < t) i0 += 1;
    while (i1 < samples.length && samples[i1].t_ms < t + cfg.windowMs) i1 += 1;
    const x = features(samples.slice(i0, i1), cfg);
    if (x) out.push({ t, x, rule: ruleLabel(counted, i0, i1) });
  }
  return out;
}

// 쓸 수 있는 파일들 → 줄(창 하나가 한 줄): { x, y, rule, person, file }
export function buildRows(records) {
  const rows = [];
  for (const r of records) {
    if (!r.ok || r.meta.style !== DATA.trainStyle) continue;
    const y = CLASS_IDS.indexOf(r.meta.cls);
    for (const w of windowsOf(r.samples)) rows.push({ x: w.x, y, rule: CLASS_IDS.indexOf(w.rule), person: r.meta.person, file: r.file });
  }
  return rows;
}
