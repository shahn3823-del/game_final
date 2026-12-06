// npm run labelcheck            이중 확인할 파일을 뽑아 out/labelcheck/ 에 신호 그림과 답안지를 만든다
// npm run labelcheck -- --score 답안지(answers.csv)를 채운 뒤: 일치율 → out/labelcheck/agreement.md
import { runLabelCheck, runLabelScore } from './lib/labelcheck.js';

try {
  if (process.argv.includes('--score')) {
    const s = runLabelScore();
    console.log(`일치 ${s.agree} / ${s.n} (${(s.rate * 100).toFixed(1)}%) → out/labelcheck/agreement.md`);
  } else {
    const r = runLabelCheck();
    console.log(`${r.n}개 뽑음 → ${r.dir}/sheet.md 를 열고 answers.csv 를 채운다(key.json 은 열지 않는다)`);
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
