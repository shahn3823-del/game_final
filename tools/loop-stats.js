// npm run loop-stats : logs/loop_log*.csv 를 읽어 out/loop_stats.md 와 out/loop_trials.csv 를 쓴다
// 파일을 직접 고르려면: npm run loop-stats -- logs/loop_log_A.csv logs/loop_log_B.csv
import { runLoopStats, LOOP_PATHS } from './lib/loopstats-report.js';

try {
  const args = process.argv.slice(2);
  const { stats, files } = runLoopStats({ files: args.length ? args : null });
  const c = stats.count;
  console.log(`파일 ${files.length}개 · 줄 ${stats.rows}개 · 시험 ${c.total}회(완주 ${c.positive}, 인정되면 안 됨 ${c.negative}, 연속 가동 ${c.soak}) → ${LOOP_PATHS.outDir}/loop_stats.md`);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
