// npm run sim : 연습용 가짜 녹화를 sim/raw 에 만들고, 그 폴더에서만 qa → train → evaluate 를 돌린다.
// 실제 데이터(data/raw), 시험용 잠금(data/TEST_OPENED.json), 폰이 쓰는 모델(public/model/model.json), out/ 은 건드리지 않는다.
// 결과는 전부 sim/ 아래에 쓰고, 보고서 맨 위에 "연습용"이라고 적는다. 이 숫자는 보고서·발표에 쓰지 않는다.
//   npm run sim                 만들고 돌리기(시험용 사람 P6)
//   npm run sim -- --only-data  파일만 만들기
import fs from 'node:fs';
import path from 'node:path';
import { simDataset, SIM } from './lib/sim-data.js';
import { runQa, runTrain, runEvaluate } from './lib/pipeline.js';

const ROOT = 'sim';
const paths = {
  rawDir: path.join(ROOT, 'raw'), splitFile: path.join(ROOT, 'split.json'), openedFile: path.join(ROOT, 'TEST_OPENED.json'),
  outDir: path.join(ROOT, 'out'), modelFile: path.join(ROOT, 'model.json'), cardFile: path.join(ROOT, 'model_card.md'),
};
const BANNER = '> **연습용 가짜 데이터(`npm run sim`)로 만든 보고서다. 실제 사람·의자에서 잰 값이 아니다. 여기 숫자는 리포트·발표에 쓰지 않는다.**\n\n';

try {
  const now = new Date();
  fs.rmSync(ROOT, { recursive: true, force: true });
  fs.mkdirSync(paths.rawDir, { recursive: true });
  const files = simDataset({ month: now.getMonth() + 1, day: now.getDate() });
  for (const f of files) fs.writeFileSync(path.join(paths.rawDir, f.name), f.csv);
  console.log(`가짜 녹화 ${files.length}개 → ${paths.rawDir} (${SIM.people.length}명 × ${SIM.filesPerPerson}파일, ${SIM.iosPeople.join(' ')} 은 아이폰처럼)`);

  if (!process.argv.includes('--only-data')) {
    const q = runQa({ paths });
    console.log(`품질 검사: ${q.files}개 중 ${q.ok}개 통과`);
    const t = runTrain({ paths, testPerson: 'P6', now });
    console.log(`학습: 학습용 ${t.people.join(', ')} · 창 ${t.model.meta.windows}개 · 교차검증 macro F1 모델 ${t.best.scores.macroF1.toFixed(3)} · 규칙 ${t.rule.macroF1.toFixed(3)}`);
    runEvaluate({ paths, now });
    console.log('평가: 시험용 P6 → sim/out/test_report.md');
    for (const f of [...fs.readdirSync(paths.outDir).filter((x) => x.endsWith('.md')).map((x) => path.join(paths.outDir, x)), paths.cardFile]) {
      fs.writeFileSync(f, BANNER + fs.readFileSync(f, 'utf8'));
    }
  }
  console.log('연습용이다. 이 숫자는 리포트·발표에 쓰지 않는다.');
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
