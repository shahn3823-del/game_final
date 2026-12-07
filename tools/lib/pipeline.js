// qa / train / evaluate 의 몸통. 명령 파일(tools/*.js)은 이것을 부르기만 한다.
// 시험용 사람의 데이터는 evaluate 에서 한 번만 연다(data/TEST_OPENED.json 으로 남긴다).
import fs from 'node:fs';
import path from 'node:path';
import { loadDir, buildRows, CLASS_IDS, DATA } from './dataset.js';
import { trainForest, TRAIN } from './forest-train.js';
import { confusion, scores, bootstrap, BOOT } from './metrics.js';
import { predict, checkModel } from '../../src/core/forest.js';
import { FEATURE_NAMES, FEATURE_CFG } from '../../src/core/features.js';
import { GATE } from '../../src/core/gate.js';
import { BASE } from '../../baseline/rules.js';

export const PATHS = {
  rawDir: 'data/raw',
  splitFile: 'data/split.json',
  openedFile: 'data/TEST_OPENED.json',
  outDir: 'out',
  modelFile: 'public/model/model.json',
  cardFile: 'model/model_card.md',
};

// 교차검증으로 고르는 후보(적게 둔다)
export const GRID = [
  { maxDepth: 6, minLeaf: 10 },
  { maxDepth: 10, minLeaf: 5 },
];

const K = CLASS_IDS.length;
const f3 = (v) => v.toFixed(3);
const writeFile = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
const readJson = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
const uniq = (v) => [...new Set(v)].sort();

function table(head, rows) {
  return [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}
function scoreTable(s) {
  return table(['동작', '정밀도', '재현율', 'F1', '창 수'], s.perClass.map((c, k) => [CLASS_IDS[k], f3(c.precision), f3(c.recall), f3(c.f1), c.support]));
}
function confusionTable(m) {
  return table(['정답 \\ 예측', ...CLASS_IDS], m.map((row, k) => [CLASS_IDS[k], ...row]));
}
function countTable(records) {
  const people = uniq(records.filter((r) => r.meta).map((r) => r.meta.person));
  const mine = (p) => records.filter((r) => r.ok && r.meta.person === p);
  return table(['사람', '여러 동작 한 번에', ...CLASS_IDS], people.map((p) => [p, mine(p).filter((r) => r.meta.style === DATA.seqStyle).length,
    ...CLASS_IDS.map((c) => mine(p).filter((r) => r.meta.cls === c && r.meta.style === DATA.trainStyle).length)]));
}

// ── 품질 검사
export function runQa({ paths = PATHS } = {}) {
  const records = loadDir(paths.rawDir);
  const good = records.filter((r) => r.ok);
  const md = [
    '# 녹화 품질 검사',
    '',
    `폴더 \`${paths.rawDir}\` · 파일 ${records.length}개 · 통과 ${good.length}개 · 제외 ${records.length - good.length}개`,
    '',
    `## 사람 × 동작 (통과한 파일 수. \`${DATA.seqStyle}\` = 한 파일에 모든 동작, 나머지는 \`${DATA.trainStyle}\` 방식)`,
    '',
    countTable(records),
    '',
    '## 파일별',
    '',
    table(['파일', '샘플', 'Hz', '끊김', '결과'], records.map((r) => [r.file, r.qa?.n ?? '-', r.qa ? r.qa.hz.toFixed(1) : '-', r.qa?.gaps ?? '-', r.ok ? '통과' : `제외: ${r.reasons.join(', ')}`])),
    '',
  ].join('\n');
  writeFile(path.join(paths.outDir, 'qa.md'), md);
  // 파일 목록(Data Sheet 의 근거). 세션 = 날짜 + 장소
  writeFile(path.join(paths.outDir, 'manifest.csv'), ['file,date,place,person,class,style,n,platform,samples,hz,gaps,ok,reasons',
    ...records.map((r) => [r.file, r.meta?.date ?? '', r.meta?.place ?? '', r.meta?.person ?? '', r.meta?.cls ?? '', r.meta?.style ?? '', r.meta?.n ?? '',
      r.platform ?? '', r.qa?.n ?? '', r.qa ? r.qa.hz.toFixed(1) : '', r.qa?.gaps ?? '', r.ok ? 1 : 0, r.reasons.join(' / ')].join(','))].join('\n') + '\n');
  return { files: records.length, ok: good.length, records };
}

const fit = (rows, params) => trainForest(rows.map((r) => r.x), rows.map((r) => r.y), K, params);
const asModel = (trees) => ({ classes: CLASS_IDS, trees });

// ── 학습: 시험용 사람을 뺀 데이터로, 한 사람씩 빼는 교차검증으로 후보를 고르고 전체로 다시 학습
export function runTrain({ paths = PATHS, testPerson = null, grid = GRID, params = {}, now = new Date() } = {}) {
  let split = readJson(paths.splitFile);
  if (!split) {
    if (!testPerson) throw new Error(`시험용 사람이 정해지지 않았어요. 처음 한 번만: npm run train -- --test P6  (${paths.splitFile} 에 적어 둡니다)`);
    split = { testPerson, decidedAt: now.toISOString() };
    writeFile(paths.splitFile, `${JSON.stringify(split, null, 2)}\n`);
  } else if (testPerson && testPerson !== split.testPerson) {
    throw new Error(`시험용 사람은 이미 ${split.testPerson} 로 정했어요(${paths.splitFile}). 바꾸지 않습니다.`);
  }

  const all = loadDir(paths.rawDir);
  const records = all.filter((r) => r.meta && r.meta.person !== split.testPerson); // 시험용 사람의 데이터는 여기서 쓰지 않는다
  const rows = buildRows(records);
  const people = uniq(rows.map((r) => r.person));
  if (people.length < 2) throw new Error(`학습용 사람이 ${people.length}명이에요. 한 사람씩 빼는 교차검증에는 2명 이상이 필요해요.`);
  const missing = CLASS_IDS.filter((c, k) => !rows.some((r) => r.y === k));

  const cv = grid.map((g) => {
    const p = { ...TRAIN, ...params, ...g };
    const yT = []; const yP = []; const perPerson = [];
    for (const held of people) {
      const forest = fit(rows.filter((r) => r.person !== held), p);
      const test = rows.filter((r) => r.person === held);
      const pred = test.map((r) => CLASS_IDS.indexOf(predict(asModel(forest.trees), r.x).label));
      perPerson.push({ person: held, macroF1: scores(confusion(test.map((r) => r.y), pred, K)).macroF1 });
      for (let i = 0; i < test.length; i++) { yT.push(test[i].y); yP.push(pred[i]); }
    }
    const m = confusion(yT, yP, K);
    return { params: p, perPerson, matrix: m, scores: scores(m) };
  });
  const best = cv.reduce((a, b) => (b.scores.macroF1 > a.scores.macroF1 ? b : a));
  const ruleMatrix = confusion(rows.map((r) => r.y), rows.map((r) => r.rule), K);
  const rule = scores(ruleMatrix);
  const rulePerPerson = people.map((p) => { const t = rows.filter((r) => r.person === p); return { person: p, macroF1: scores(confusion(t.map((r) => r.y), t.map((r) => r.rule), K)).macroF1 }; });

  const final = fit(rows, best.params);
  const model = {
    classes: CLASS_IDS,
    featureNames: FEATURE_NAMES,
    windowMs: FEATURE_CFG.windowMs,
    hopMs: FEATURE_CFG.hopMs,
    meta: {
      trainedAt: now.toISOString(), params: best.params, testPerson: split.testPerson, trainPeople: people,
      files: uniq(rows.map((r) => r.file)).length, windows: rows.length, cvMacroF1: best.scores.macroF1, cvRuleMacroF1: rule.macroF1,
    },
    trees: final.trees,
  };
  writeFile(paths.modelFile, JSON.stringify(model));

  const top = final.importance.map((v, i) => [FEATURE_NAMES[i], v]).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const excluded = records.filter((r) => !r.ok);
  const md = [
    '# 학습 보고 (시험용 사람은 열지 않음)',
    '',
    `- 학습 시각: ${now.toISOString()}`,
    `- 시험용 사람: ${split.testPerson} (이 보고서의 숫자에는 들어 있지 않음)`,
    `- 학습용 사람: ${people.join(', ')} · 파일 ${model.meta.files}개 · 창 ${rows.length}개 (창 ${FEATURE_CFG.windowMs}ms, 간격 ${FEATURE_CFG.hopMs}ms, \`${DATA.seqStyle}\`·\`${DATA.trainStyle}\` 방식)`,
    `- 제외한 파일: ${excluded.length}개${excluded.length ? ` (${excluded.map((r) => `${r.file}: ${r.reasons.join(', ')}`).join(' / ')})` : ''}`,
    missing.length ? `- **데이터가 없는 동작: ${missing.join(', ')}**` : '- 모든 동작에 데이터 있음',
    '',
    '## 사람 × 동작 (파일 수)',
    '',
    countTable(records),
    '',
    '## 한 사람씩 빼는 교차검증 (macro F1)',
    '',
    table(['후보', ...people.map((p) => `${p} 뺌`), '전체'], [
      ...cv.map((c) => [`깊이 ${c.params.maxDepth}, 잎 ${c.params.minLeaf}, 나무 ${c.params.nTrees}${c === best ? ' ← 선택' : ''}`, ...c.perPerson.map((x) => f3(x.macroF1)), f3(c.scores.macroF1)]),
      ['규칙 기준선(같은 창)', ...rulePerPerson.map((x) => f3(x.macroF1)), f3(rule.macroF1)],
    ]),
    '',
    '## 선택한 모델의 교차검증 결과',
    '',
    scoreTable(best.scores),
    '',
    confusionTable(best.matrix),
    '',
    '## 규칙 기준선 (같은 창)',
    '',
    scoreTable(rule),
    '',
    confusionTable(ruleMatrix),
    '',
    '## 많이 쓰인 특징 10개',
    '',
    table(['특징', '비중'], top.map(([n, v]) => [n, f3(v)])),
    '',
  ].join('\n');
  writeFile(path.join(paths.outDir, 'train_report.md'), md);
  writeFile(path.join(paths.outDir, 'train_report.json'), `${JSON.stringify({ meta: model.meta, cv: cv.map((c) => ({ params: c.params, perPerson: c.perPerson, macroF1: c.scores.macroF1, perClass: c.scores.perClass, matrix: c.matrix })), rule: { macroF1: rule.macroF1, perPerson: rulePerPerson, perClass: rule.perClass, matrix: ruleMatrix }, top }, null, 2)}\n`);
  writeFile(paths.cardFile, [
    '# 모델 카드 (자동 생성: `npm run train`)',
    '',
    `- 하는 일: 휠체어에 거치한 폰의 움직임 2초를 보고 ${CLASS_IDS.length}개 동작(${CLASS_IDS.join(' · ')}) 중 하나로 분류. 게임은 "지금 요청한 동작을 하고 있는가"를 판단하는 데만 쓴다`,
    `- 입력: 중력 포함 가속도 3축 + 회전 속도 3축, 창 ${FEATURE_CFG.windowMs}ms를 ${FEATURE_CFG.hopMs}ms마다. 특징 ${FEATURE_NAMES.length}개(\`src/core/features.js\`)`,
    `- 모델: 랜덤 포레스트(나무 ${best.params.nTrees}, 깊이 ${best.params.maxDepth}, 잎 최소 ${best.params.minLeaf}, 씨앗 ${best.params.seed}). 폰 브라우저에서 추론(\`src/core/forest.js\`)`,
    `- 학습 데이터: ${people.join(', ')} · 파일 ${model.meta.files}개 · 창 ${rows.length}개. 시험용 ${split.testPerson} 은 학습에 쓰지 않음`,
    `- 교차검증(한 사람씩 빼기) macro F1: 모델 ${f3(best.scores.macroF1)} · 규칙 기준선 ${f3(rule.macroF1)} (\`out/train_report.md\`)`,
    '- 시험 결과: `npm run evaluate` 뒤 `out/test_report.md`',
    '- 한계: 조원들의 데이터이고 실제 휠체어 사용 아동의 데이터가 아니다. 폰 거치 자세가 녹화 때와 다르면 맞지 않는다. 바닥·의자가 바뀌면 다시 확인해야 한다',
    `- 안전 장치: 확신이 ${GATE.modelMinP} 미만이면 아무것도 올리지 않는다. 모델이 없거나 결과가 없으면 규칙으로 판단한다(\`src/core/gate.js\`)`,
    '',
  ].join('\n'));
  return { model, cv, best, rule, people, missing };
}

// ── 평가: 시험용 사람의 데이터를 한 번만 연다
export function runEvaluate({ paths = PATHS, again = false, now = new Date() } = {}) {
  const split = readJson(paths.splitFile);
  const model = readJson(paths.modelFile);
  if (!split || !model) throw new Error('먼저 npm run train 을 돌려 주세요.');
  const bad = checkModel(model, FEATURE_NAMES);
  if (bad) throw new Error(bad);
  if (model.meta?.testPerson !== split.testPerson) throw new Error('모델이 지금의 시험용 사람 설정과 달라요. 다시 학습해 주세요.');
  const opened = readJson(paths.openedFile);
  if (opened && !again) throw new Error(`시험용 데이터는 이미 열었어요(${opened.openedAt}). 결과는 ${paths.outDir}/test_report.md. 꼭 다시 돌려야 하면 --again (횟수가 보고서에 남습니다).`);

  const records = loadDir(paths.rawDir).filter((r) => r.meta && r.meta.person === split.testPerson);
  const rows = buildRows(records);
  if (!rows.length) throw new Error(`시험용 사람 ${split.testPerson} 의 쓸 수 있는 파일이 없어요.`);
  const runs = (opened?.runs ?? 0) + 1;
  writeFile(paths.openedFile, `${JSON.stringify({ testPerson: split.testPerson, openedAt: opened?.openedAt ?? now.toISOString(), lastRunAt: now.toISOString(), runs, modelTrainedAt: model.meta.trainedAt }, null, 2)}\n`);

  const preds = rows.map((r) => predict(model, r.x));
  const scored = rows.map((r, i) => ({ file: r.file, y: r.y, rule: r.rule, model: CLASS_IDS.indexOf(preds[i].label), p: preds[i].p }));
  const mModel = confusion(scored.map((r) => r.y), scored.map((r) => r.model), K);
  const mRule = confusion(scored.map((r) => r.y), scored.map((r) => r.rule), K);
  const sModel = scores(mModel); const sRule = scores(mRule);
  const boot = bootstrap(scored, K);
  const sure = scored.filter((r) => r.p >= GATE.modelMinP);
  const sureRight = sure.filter((r) => r.model === r.y).length;
  const ci = (b) => `${f3(b.lo)} ~ ${f3(b.hi)}`;

  const md = [
    '# 시험 보고 (시험용 사람, 학습에 쓰지 않은 데이터)',
    '',
    `- 평가 시각: ${now.toISOString()} · 이 시험 데이터를 연 횟수: ${runs}${runs > 1 ? ' (**1회가 아님**)' : ''}`,
    `- 시험용 사람: ${split.testPerson} · 파일 ${uniq(rows.map((r) => r.file)).length}개 · 창 ${rows.length}개`,
    `- 모델: ${model.meta.trainedAt} 학습 · 학습용 ${model.meta.trainPeople.join(', ')}`,
    `- 규칙 기준선: \`baseline/rules.js\` (기준값 ${JSON.stringify(BASE)})`,
    '',
    '## 주 지표: macro F1',
    '',
    table(['', 'macro F1', `95% 구간(파일 단위 부트스트랩 ${BOOT.n}회)`, '하위 5%', '정확도'], [
      ['모델', f3(sModel.macroF1), ci(boot.model), f3(boot.model.p5), f3(sModel.accuracy)],
      ['규칙 기준선', f3(sRule.macroF1), ci(boot.rule), f3(boot.rule.p5), f3(sRule.accuracy)],
      ['모델 − 규칙', f3(sModel.macroF1 - sRule.macroF1), ci(boot.diff), f3(boot.diff.p5), f3(sModel.accuracy - sRule.accuracy)],
    ]),
    '',
    `시험용 사람이 1명이라 구간은 "이 사람의 파일을 다시 뽑았을 때"의 흔들림이다. 다른 사람으로 바뀔 때의 흔들림은 \`out/train_report.md\`의 사람별 교차검증 값을 본다.`,
    '',
    '## 모델',
    '',
    scoreTable(sModel),
    '',
    confusionTable(mModel),
    '',
    '## 규칙 기준선',
    '',
    scoreTable(sRule),
    '',
    confusionTable(mRule),
    '',
    `## 확신 기준 ${GATE.modelMinP} (게임의 문지기가 쓰는 값)`,
    '',
    `- 기준 이상인 창: ${sure.length} / ${scored.length} (${f3(sure.length / scored.length)})`,
    `- 그중 맞은 창: ${sureRight} / ${sure.length} (${sure.length ? f3(sureRight / sure.length) : '-'})`,
    '',
  ].join('\n');
  writeFile(path.join(paths.outDir, 'test_report.md'), md);
  writeFile(path.join(paths.outDir, 'test_report.json'), `${JSON.stringify({ testPerson: split.testPerson, runs, files: boot.files, windows: rows.length, model: { ...sModel, matrix: mModel }, rule: { ...sRule, matrix: mRule }, bootstrap: boot, confident: { minP: GATE.modelMinP, windows: sure.length, correct: sureRight } }, null, 2)}\n`);
  return { model: sModel, rule: sRule, boot, runs };
}
