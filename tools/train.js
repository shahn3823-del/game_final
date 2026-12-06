// npm run train              : 학습(시험용 사람은 data/split.json 에서 읽음)
// npm run train -- --test P6 : 처음 한 번, 시험용 사람을 정하면서 학습
import { runTrain, PATHS } from './lib/pipeline.js';

const i = process.argv.indexOf('--test');
try {
  const r = runTrain({ testPerson: i > 0 ? process.argv[i + 1] : null });
  console.log(`학습용 ${r.people.join(', ')} · 창 ${r.model.meta.windows}개`);
  console.log(`교차검증 macro F1: 모델 ${r.best.scores.macroF1.toFixed(3)} · 규칙 기준선 ${r.rule.macroF1.toFixed(3)}`);
  if (r.missing.length) console.log(`데이터가 없는 동작: ${r.missing.join(', ')}`);
  console.log(`→ ${PATHS.modelFile}, ${PATHS.outDir}/train_report.md, ${PATHS.cardFile}`);
} catch (err) { console.error(err.message); process.exit(1); }
