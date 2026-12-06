// npm run qa : data/raw 의 녹화 파일을 검사해 out/qa.md 에 적는다
import { runQa, PATHS } from './lib/pipeline.js';

const r = runQa();
console.log(`파일 ${r.files}개 중 ${r.ok}개 통과 → ${PATHS.outDir}/qa.md`);
for (const x of r.records.filter((q) => !q.ok)) console.log(`  제외 ${x.file}: ${x.reasons.join(', ')}`);
