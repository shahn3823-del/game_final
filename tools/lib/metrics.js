// 지표: 혼동 행렬, 클래스별 F1, macro F1, 파일 단위 부트스트랩.
import { rng } from './forest-train.js';

export const BOOT = { n: 1000, seed: 28 };

export function confusion(yTrue, yPred, K) {
  const m = Array.from({ length: K }, () => new Array(K).fill(0));
  for (let i = 0; i < yTrue.length; i++) m[yTrue[i]][yPred[i]] += 1;
  return m;
}

// macro F1 은 정답이 한 줄이라도 있는 클래스들의 평균
export function scores(m) {
  const K = m.length;
  let correct = 0; let total = 0;
  const perClass = [];
  for (let k = 0; k < K; k++) {
    const tp = m[k][k];
    let support = 0; let predicted = 0;
    for (let j = 0; j < K; j++) { support += m[k][j]; predicted += m[j][k]; }
    correct += tp; total += support;
    const precision = predicted ? tp / predicted : 0;
    const recall = support ? tp / support : 0;
    const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
    perClass.push({ precision, recall, f1, support });
  }
  const present = perClass.filter((c) => c.support > 0);
  const macroF1 = present.length ? present.reduce((a, c) => a + c.f1, 0) / present.length : 0;
  return { macroF1, accuracy: total ? correct / total : 0, perClass };
}

export const macroF1 = (yTrue, yPred, K) => scores(confusion(yTrue, yPred, K)).macroF1;

const pct = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))];

// rows: { file, y, model, rule }. 창은 서로 겹쳐서 독립이 아니므로 파일을 통째로 다시 뽑는다.
// 동작마다 그 동작의 파일 안에서 뽑는다(어떤 동작이 통째로 빠지지 않게).
export function bootstrap(rows, K, cfg = BOOT) {
  const byFile = new Map();
  for (const r of rows) { if (!byFile.has(r.file)) byFile.set(r.file, []); byFile.get(r.file).push(r); }
  const strata = new Map();
  for (const [file, list] of byFile) { const k = list[0].y; if (!strata.has(k)) strata.set(k, []); strata.get(k).push(file); }
  const rand = rng(cfg.seed);
  const model = []; const rule = []; const diff = [];
  for (let b = 0; b < cfg.n; b++) {
    const yT = []; const yM = []; const yR = [];
    for (const files of strata.values()) {
      for (let i = 0; i < files.length; i++) {
        for (const r of byFile.get(files[Math.floor(rand() * files.length)])) { yT.push(r.y); yM.push(r.model); yR.push(r.rule); }
      }
    }
    const fm = macroF1(yT, yM, K); const fr = macroF1(yT, yR, K);
    model.push(fm); rule.push(fr); diff.push(fm - fr);
  }
  const sum = (v) => { const s = v.slice().sort((a, b) => a - b); return { p5: pct(s, 0.05), lo: pct(s, 0.025), hi: pct(s, 0.975) }; };
  return { n: cfg.n, files: byFile.size, model: sum(model), rule: sum(rule), diff: sum(diff) };
}
