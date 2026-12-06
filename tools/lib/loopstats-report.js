// loop_log CSV 들 → out/loop_stats.md, out/loop_trials.csv (ACDT C5). 계산은 src/core/trials.js 가 한다(폰과 같은 코드).
// 여기 적히는 숫자는 전부 logs/ 의 파일에서 센 것이다. 파일이 없으면 보고서를 만들지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { TRIALS, kindOf, parseLog, loopStats } from '../../src/core/trials.js';

export const LOOP_PATHS = { logDir: 'logs', outDir: 'out' };

const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const sec = (ms) => (ms == null ? '-' : (ms / 1000).toFixed(1));
const pct = (v) => (v == null ? '-' : `${(v * 100).toFixed(1)}%`);
const num = (v, d = 2) => (v == null ? '-' : v.toFixed(d));

// 같은 줄이 두 파일에 들어 있을 수 있다(기록 내려받기 + 저장된 기록 전부). session 과 t_ms 가 같으면 한 번만 센다
export function readLogs(files) {
  const seen = new Set();
  const rows = [];
  for (const f of files) {
    for (const r of parseLog(fs.readFileSync(f, 'utf8'))) {
      const key = `${r.session}|${r.t_ms}`;
      if (seen.has(key)) continue;
      seen.add(key); rows.push(r);
    }
  }
  return rows;
}

export function reportMd(s, files, now = new Date()) {
  const kinds = TRIALS.kinds.filter((k) => k.id !== 'soak');
  const perKind = kinds.map((k) => [k.name, s.trials.filter((t) => t.kind === k.id).length, [...new Set(s.trials.filter((t) => t.kind === k.id).map((t) => t.person))].sort().join(' ') || '-']);
  const P = s.positive; const N = s.negative;
  const lines = [
    '# 폐루프 측정 (loop-stats)',
    '',
    `- 만든 시각: ${now.toISOString()}`,
    `- 읽은 파일: ${files.map((f) => `\`${f}\``).join(', ')} · 줄 ${s.rows}개(판단 1회 = 1줄, ${TRIALS.judgeMs}ms 간격)`,
    `- 시험: 전체 ${s.count.total}회 = 완주 시험 ${s.count.positive} + 인정되면 안 되는 시험 ${s.count.negative} + 연속 가동 ${s.count.soak}`,
    `- 문지기: ${s.modelUsed ? '모델(확신 기준) — "실제" 열이 모델, "규칙만" 열이 같은 입력에 함께 돌린 규칙 기준선' : '**규칙만**(모델이 로그에 없음) — "실제"와 "규칙만"이 같은 값이다'}`,
    `- 판단 처리 시간: 중앙값 ${num(s.procMs.median)}ms · 95백분위 ${num(s.procMs.p95)}ms`,
    '',
    '재는 방법과 한계: 지연은 "시험 시작 신호 → 첫 인정"과 "센서가 처음 센 때 → 첫 인정" 두 가지다(아이가 실제로 움직이기 시작한 때는 로그에 없다). 놓침률은 센 것 중 인정하지 않은 비율이고, 센서가 아예 못 센 동작은 들어 있지 않다. 잘못 인정은 인정이 일어난 판단 횟수다.',
    '',
    '## 시험 수 (목표: 6명 × 5종류 = 30회 + 연속 가동 60분 1회)',
    '',
    table(['종류', '횟수', '사람'], perKind),
    '',
    '## 완주 시험 (보통 · 작고 느린 동작)',
    '',
    P.n ? table(['', '실제', '규칙만'], [
      ['완주', `${P.completed} / ${P.n}`, '-'],
      ['완주 시간(초) 중앙값 · 95백분위', `${sec(P.completeMs.median)} · ${sec(P.completeMs.p95)}`, '-'],
      ['시작 신호 → 첫 인정(초) 중앙값 · 95백분위', `${sec(P.actual.firstCredit.median)} · ${sec(P.actual.firstCredit.p95)}`, `${sec(P.rule.firstCredit.median)} · ${sec(P.rule.firstCredit.p95)}`],
      ['처음 센 때 → 첫 인정(초) 중앙값 · 95백분위', `${sec(P.actual.detectToCredit.median)} · ${sec(P.actual.detectToCredit.p95)}`, `${sec(P.rule.detectToCredit.median)} · ${sec(P.rule.detectToCredit.p95)}`],
      ['놓침률(센 것 중 인정 안 함)', pct(P.actual.missRate), pct(P.rule.missRate)],
    ]) : '아직 없음',
    '',
    '## 인정되면 안 되는 시험 (가만히 · 밀려서 이동 · 다른 동작)',
    '',
    N.n ? table(['종류', '횟수', '합계(분)', '잘못 인정: 실제', '분당', '시간당', '잘못 인정: 규칙만', '분당', '시간당'], [
      ...N.byKind.map((k) => [kindOf(k.kind)?.name ?? k.kind, k.n, num(k.actual.minutes, 1), k.actual.cycles, num(k.actual.perMin), num(k.actual.perHour, 1), k.rule.cycles, num(k.rule.perMin), num(k.rule.perHour, 1)]),
      ['합계', N.n, num(N.actual.minutes, 1), N.actual.cycles, num(N.actual.perMin), num(N.actual.perHour, 1), N.rule.cycles, num(N.rule.perMin), num(N.rule.perHour, 1)],
    ]) : '아직 없음',
    '',
    '## 무인 연속 가동',
    '',
    s.soak.length ? table(['시험', '길이(분)', '가동률', '기록된 판단 / 기대', '2초 넘는 끊김', '가장 긴 끊김(초)', '카드 리더 연결', '시간당 잘못 인정: 실제', '규칙만'],
      s.soak.map((k) => [k.session, num(k.durationMs / 60000, 1), pct(k.uptime), `${k.cycles} / ${k.expected}`, k.gaps, sec(k.maxGapMs), pct(k.bleConnected), num(k.actual.perHour, 1), num(k.rule.perHour, 1)])) : '아직 없음',
    '',
    '## 시험별',
    '',
    s.trials.length ? table(['시험', '종류', '전시', '사람', '길이(초)', '가동률', '완주(초)', '첫 인정(초)', '놓침', '인정 판단 수: 실제', '규칙만'],
      s.trials.map((t) => [`T${String(t.n).padStart(2, '0')}`, t.kind, t.exhibit, t.person, sec(t.durationMs), pct(t.ratio), t.expect === 'complete' ? (t.completed ? sec(t.completeMs) : '못 함') : '-', sec(t.actual.firstCreditMs), pct(t.actual.missRate), t.actual.creditCycles, t.rule.creditCycles])) : '시험 표시가 붙은 줄이 없어요. 폰 "조원용 → 측정"에서 시험 시작을 눌러야 합니다.',
    '',
  ];
  return lines.join('\n');
}

export function trialsCsv(s) {
  const head = ['session', 'n', 'kind', 'exhibit', 'person', 'duration_ms', 'cycles', 'expected_cycles', 'uptime', 'gaps', 'max_gap_ms', 'completed', 'complete_ms', 'final_progress', 'model_used',
    'first_credit_ms', 'detect_to_credit_ms', 'miss_rate', 'credit_cycles', 'first_credit_ms_rule', 'detect_to_credit_ms_rule', 'miss_rate_rule', 'credit_cycles_rule'];
  const c = (v) => (v == null ? '' : typeof v === 'number' ? String(Math.round(v * 1000) / 1000) : String(v));
  const rows = s.trials.map((t) => [t.session, t.n, t.kind, t.exhibit, t.person, t.durationMs, t.cycles, t.expected, t.ratio, t.gaps, t.maxGapMs, Number(t.completed), t.completeMs, t.finalProgress, Number(t.modelUsed),
    t.actual.firstCreditMs, t.actual.detectToCreditMs, t.actual.missRate, t.actual.creditCycles, t.rule.firstCreditMs, t.rule.detectToCreditMs, t.rule.missRate, t.rule.creditCycles].map(c).join(','));
  return `${head.join(',')}\n${rows.join('\n')}\n`;
}

export function runLoopStats({ paths = LOOP_PATHS, files = null, now = new Date() } = {}) {
  const list = files ?? (fs.existsSync(paths.logDir) ? fs.readdirSync(paths.logDir).filter((f) => /^loop_log.*\.csv$/i.test(f)).sort().map((f) => path.join(paths.logDir, f)) : []);
  if (!list.length) throw new Error(`${paths.logDir}/ 에 loop_log*.csv 가 없어요. 폰 "조원용 → 기록 내려받기"로 받은 파일을 넣어 주세요.`);
  const rows = readLogs(list);
  const stats = loopStats(rows);
  fs.mkdirSync(paths.outDir, { recursive: true });
  fs.writeFileSync(path.join(paths.outDir, 'loop_stats.md'), reportMd(stats, list, now));
  fs.writeFileSync(path.join(paths.outDir, 'loop_trials.csv'), trialsCsv(stats));
  return { stats, files: list };
}
