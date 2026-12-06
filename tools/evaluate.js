// npm run evaluate : 시험용 사람의 데이터를 열어 모델과 규칙 기준선을 비교한다. 한 번만.
import { runEvaluate, PATHS } from './lib/pipeline.js';

try {
  const r = runEvaluate({ again: process.argv.includes('--again') });
  console.log(`시험 macro F1: 모델 ${r.model.macroF1.toFixed(3)} · 규칙 기준선 ${r.rule.macroF1.toFixed(3)}`);
  console.log(`모델 − 규칙 95% 구간: ${r.boot.diff.lo.toFixed(3)} ~ ${r.boot.diff.hi.toFixed(3)} (연 횟수 ${r.runs})`);
  console.log(`→ ${PATHS.outDir}/test_report.md`);
} catch (err) { console.error(err.message); process.exit(1); }
