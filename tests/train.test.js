// 학습·평가 도구 시험. 데이터는 전부 여기서 만든 가짜(임시 폴더)라서 실제 성능과는 무관하다.
import { describe, it, expect, beforeAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { features, FEATURE_NAMES, FEATURE_CFG } from '../src/core/features.js';
import { predict, predictProba, checkModel } from '../src/core/forest.js';
import { toCsv, fileName } from '../src/core/recording.js';
import { ruleLabel, countFile } from '../baseline/rules.js';
import { parseName, parseCsv, windowsOf, CLASS_IDS } from '../tools/lib/dataset.js';
import { trainForest, rng } from '../tools/lib/forest-train.js';
import { confusion, scores, bootstrap } from '../tools/lib/metrics.js';
import { runQa, runTrain, runEvaluate } from '../tools/lib/pipeline.js';

// 가짜 동작 60초(60Hz). 사람마다 세기·빠르기를 조금 다르게
function fake(cls, seed, ms = 60000) {
  const rand = rng(seed);
  const noise = (s) => (rand() - 0.5) * 2 * s;
  const amp = 0.8 + rand() * 0.6;
  const hz = 0.8 + rand() * 0.5;
  const out = [];
  for (let t = 0; t <= ms; t += 1000 / 60) {
    const w = 2 * Math.PI * hz * (t / 1000);
    const s = { t_ms: t, ax_g: noise(0.05), ay_g: noise(0.05), az_g: 9.8 + noise(0.05), ax: 0, ay: 0, az: 0, rot_alpha: noise(1), rot_beta: noise(1), rot_gamma: noise(1), interval_ms: 16.7 };
    if (cls === 'pump') s.ax_g += 2 * amp * Math.sin(w);
    if (cls === 'spin') s.rot_gamma += 90 * amp;
    if (cls === 'dance') s.rot_gamma += 110 * amp * Math.sin(w);
    if (cls === 'move') { s.ax_g += noise(1.2 * amp); s.ay_g += noise(1.2 * amp); s.rot_gamma += noise(12); }
    out.push(s);
  }
  return out;
}

describe('특징', () => {
  it('48개이고 이름과 개수가 맞는다', () => {
    const x = features(fake('pump', 1, 2000));
    expect(FEATURE_NAMES.length).toBe(48);
    expect(x.length).toBe(48);
    expect(x.every(Number.isFinite)).toBe(true);
  });
  it('샘플이 모자라거나 값이 비면 null', () => {
    expect(features(fake('pump', 1, 500))).toBe(null);
    const s = fake('pump', 1, 2000); s[10].rot_gamma = null;
    expect(features(s)).toBe(null);
  });
  it('한 방향 회전은 gamma_dir 가 1 근처, 좌우 흔들기는 0 근처', () => {
    const i = FEATURE_NAMES.indexOf('gamma_dir');
    expect(features(fake('spin', 2, 2000))[i]).toBeGreaterThan(0.9);
    expect(features(fake('dance', 2, 4000).slice(0, 200))[i]).toBeLessThan(0.5);
  });
});

describe('포레스트', () => {
  const X = []; const y = [];
  const rand = rng(5);
  for (let i = 0; i < 300; i++) { const a = rand(); const b = rand(); X.push([a, b]); y.push(a > 0.5 ? 1 : 0); }
  it('씨앗이 같으면 같은 모델', () => {
    const a = trainForest(X, y, 2, { nTrees: 5, seed: 3 });
    const b = trainForest(X, y, 2, { nTrees: 5, seed: 3 });
    expect(JSON.stringify(a.trees)).toBe(JSON.stringify(b.trees));
  });
  it('쉬운 문제를 맞히고 확률의 합은 1', () => {
    const f = trainForest(X, y, 2, { nTrees: 15, maxDepth: 4 });
    const model = { classes: ['a', 'b'], trees: f.trees };
    expect(predict(model, [0.9, 0.2]).label).toBe('b');
    expect(predict(model, [0.1, 0.8]).label).toBe('a');
    expect(predictProba(model, [0.3, 0.3]).reduce((s, v) => s + v, 0)).toBeCloseTo(1, 2);
    expect(f.importance[0]).toBeGreaterThan(f.importance[1]);
  });
  it('특징 이름이 다르면 모델을 받지 않는다', () => {
    expect(checkModel({ classes: ['a'], trees: [{}], featureNames: ['x'] }, FEATURE_NAMES)).toMatch(/다시 학습/);
    expect(checkModel(null, FEATURE_NAMES)).toBeTruthy();
  });
});

describe('지표', () => {
  it('macro F1', () => {
    const s = scores(confusion([0, 0, 1, 1], [0, 1, 1, 1], 2));
    expect(s.accuracy).toBe(0.75);
    expect(s.perClass[0].f1).toBeCloseTo(2 / 3);
    expect(s.perClass[1].f1).toBeCloseTo(0.8);
    expect(s.macroF1).toBeCloseTo((2 / 3 + 0.8) / 2);
  });
  it('부트스트랩은 파일 단위이고 씨앗이 같으면 같다', () => {
    const rows = [];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 20; i++) rows.push({ file: `f${f}`, y: f % 2, model: f % 2, rule: f === 0 ? 1 : f % 2 });
    const a = bootstrap(rows, 2, { n: 200, seed: 1 });
    expect(a.files).toBe(6);
    expect(a.model.lo).toBe(1);
    expect(a.diff.hi).toBeGreaterThanOrEqual(a.diff.lo);
    expect(bootstrap(rows, 2, { n: 200, seed: 1 })).toEqual(a);
  });
});

describe('데이터 읽기와 규칙 기준선', () => {
  it('파일 이름', () => {
    expect(parseName('1206_교실_P3_spin_mix_02.csv')).toEqual({ date: '1206', place: '교실', person: 'P3', cls: 'spin', style: 'mix', n: 2 });
    expect(parseName('SIM_1206_교실_P3_spin_mix_02.csv')).toBe(null);
    expect(parseName('check.csv')).toBe(null);
  });
  it('녹화 화면이 만든 CSV 를 그대로 읽는다', () => {
    const src = fake('pump', 3, 3000);
    const { samples } = parseCsv(toCsv(src));
    expect(samples.length).toBe(src.length);
    expect(samples[5].ax_g).toBe(src[5].ax_g);
    expect(parseCsv('a,b\n1,2\n').error).toMatch(/열이 없어요/);
  });
  it('창은 1초~59초 안에서 0.5초 간격', () => {
    const w = windowsOf(fake('still', 4));
    expect(w.length).toBe(113);
    expect(w[0].t).toBe(1000);
    expect(w[w.length - 1].t + FEATURE_CFG.windowMs).toBe(59000);
  });
  it('규칙 기준선이 가짜 동작 5개를 가른다', () => {
    for (const cls of CLASS_IDS) {
      const s = fake(cls, 7);
      const counted = countFile(s);
      expect(ruleLabel(counted, 1200, 1320)).toBe(cls);
    }
  });
});

describe('qa → train → evaluate (가짜 데이터)', () => {
  let paths;
  beforeAll(() => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ddong-'));
    paths = { rawDir: path.join(dir, 'raw'), splitFile: path.join(dir, 'split.json'), openedFile: path.join(dir, 'TEST_OPENED.json'), outDir: path.join(dir, 'out'), modelFile: path.join(dir, 'model.json'), cardFile: path.join(dir, 'model_card.md') };
    fs.mkdirSync(paths.rawDir, { recursive: true });
    let seed = 100;
    for (const person of ['P1', 'P2', 'P3']) {
      for (const cls of CLASS_IDS) {
        for (let n = 1; n <= 2; n++) {
          fs.writeFileSync(path.join(paths.rawDir, fileName({ month: 12, day: 6, place: 'lab', person, cls, style: 'mix', n })), toCsv(fake(cls, seed++)));
        }
      }
    }
    fs.writeFileSync(path.join(paths.rawDir, fileName({ month: 12, day: 6, place: 'lab', person: 'P1', cls: 'pump', style: 'mix', n: 9 })), toCsv(fake('pump', 1, 20000))); // 짧은 파일
    fs.writeFileSync(path.join(paths.rawDir, 'memo.csv'), 'x\n1\n');
  }, 60000);

  const small = { params: { nTrees: 8, maxSamples: 800 }, grid: [{ maxDepth: 5, minLeaf: 5 }] };

  it('qa: 짧은 파일과 이름이 다른 파일을 제외한다', () => {
    const r = runQa({ paths });
    expect(r.files).toBe(32);
    expect(r.ok).toBe(30);
    expect(fs.readFileSync(path.join(paths.outDir, 'qa.md'), 'utf8')).toMatch(/길이가 짧아요/);
  }, 60000);

  it('train: 시험용 사람을 정하지 않으면 멈춘다', () => {
    expect(() => runTrain({ paths, ...small })).toThrow(/시험용 사람/);
  });

  it('train: 시험용 사람을 빼고 학습해 모델과 보고서를 쓴다', () => {
    const r = runTrain({ paths, testPerson: 'P3', ...small });
    expect(r.people).toEqual(['P1', 'P2']);
    expect(r.model.meta.files).toBe(20);
    expect(r.best.scores.macroF1).toBeGreaterThan(0.8);
    const saved = JSON.parse(fs.readFileSync(paths.modelFile, 'utf8'));
    expect(checkModel(saved, FEATURE_NAMES)).toBe(null);
    expect(saved.classes).toEqual(CLASS_IDS);
    expect(fs.readFileSync(path.join(paths.outDir, 'train_report.md'), 'utf8')).toMatch(/규칙 기준선/);
    expect(() => runTrain({ paths, testPerson: 'P1', ...small })).toThrow(/이미 P3/);
  }, 120000);

  it('evaluate: 한 번만 열리고, 모델과 규칙 기준선을 같은 창에서 비교한다', () => {
    const r = runEvaluate({ paths });
    expect(r.runs).toBe(1);
    expect(r.model.macroF1).toBeGreaterThan(0.8);
    expect(r.rule.macroF1).toBeGreaterThan(0.5);
    expect(r.boot.files).toBe(10);
    expect(fs.readFileSync(path.join(paths.outDir, 'test_report.md'), 'utf8')).toMatch(/모델 − 규칙/);
    expect(() => runEvaluate({ paths })).toThrow(/이미 열었어요/);
    expect(runEvaluate({ paths, again: true }).runs).toBe(2);
  }, 120000);
});
