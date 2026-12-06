// 측정 모드와 loop-stats. 로그는 여기서 만든 가짜다(폰이 쓰는 logRow 로 만든다). 실제 성능과 무관하다.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LOG_COLUMNS, logRow } from '../src/core/gate.js';
import { TRIALS, trialSession, parseSession, parseLog, quantile, trialStats, loopStats } from '../src/core/trials.js';
import { runLoopStats, readLogs } from '../tools/lib/loopstats-report.js';

const BASE = '20261209T101500';
// 판단 한 줄. det = 센 수, cred = 실제 인정, rule = 규칙만이면 인정
function row(t, session, { det = 0, cred = 0, rule = 0, progress = 0, state = 'play', ble = 'connected', model = '' } = {}) {
  const j = { cue: 'pump', modelLabel: model, modelP: model ? 0.9 : null, ruleLabel: rule ? 'pump' : 'none', gateModel: cred > 0, gateRule: rule > 0, detected: { pumps: det, deg: 0 }, credited: cred, creditedRule: rule };
  return logRow({ t, session, exhibit: 'yeongcha', state, j, progress, procMs: 0.4, ble });
}
const csv = (lines) => `${LOG_COLUMNS.join(',')}\n${lines.join('\n')}\n`;

// 완주 시험: 2초 뒤부터 센다, 실제는 3초에 첫 인정(규칙은 2.5초), 10초에 완주
function positive(n, person = 'P1') {
  const s = trialSession(BASE, { n, kind: 'normal', exhibit: 'yeongcha', person });
  const out = [];
  for (let i = 0; i <= 20; i++) {
    const t = 100000 * n + i * 500;
    out.push(row(t, s, { det: i >= 4 ? 1 : 0, cred: i >= 6 ? 1 : 0, rule: i >= 5 ? 1 : 0, progress: i / 20, state: i === 20 ? 'done' : 'play' }));
  }
  return out;
}
// 가만히 60초: 실제는 인정 0번, 규칙은 2번
function negative(n, kind = 'still', ms = 60000) {
  const s = trialSession(BASE, { n, kind, exhibit: 'water', person: 'P2' });
  const out = [];
  for (let i = 0; i < ms / 500; i++) out.push(row(100000 * n + i * 500, s, { det: i === 10 || i === 50 ? 1 : 0, rule: i === 10 || i === 50 ? 1 : 0 }));
  return out;
}

describe('시험 표시', () => {
  it('session 칸에 붙이고 다시 읽는다', () => {
    const s = trialSession(BASE, { n: 3, kind: 'small', exhibit: 'water', person: 'P2' });
    expect(s).toBe('20261209T101500_T03_small_water_P2');
    expect(parseSession(s)).toEqual({ base: BASE, trial: { n: 3, kind: 'small', exhibit: 'water', person: 'P2' } });
    expect(parseSession(BASE).trial).toBe(null);
  });
  it('시험 종류는 5가지 + 연속 가동 60분', () => {
    expect(TRIALS.kinds.map((k) => k.id)).toEqual(['normal', 'small', 'still', 'move', 'other', 'soak']);
    expect(TRIALS.kinds.find((k) => k.id === 'soak').durationMs).toBe(60 * 60 * 1000);
  });
});

describe('로그 읽기', () => {
  it('폰이 쓰는 줄을 그대로 읽는다. 머리줄이 다시 나와도 건너뛴다', () => {
    const lines = positive(1);
    const rows = parseLog(`${csv(lines)}${LOG_COLUMNS.join(',')}\n${lines[0]}\n`);
    expect(rows.length).toBe(lines.length + 1);
    expect(rows[6]).toMatchObject({ t_ms: 103000, events_detected: 1, events_credited: 1, events_credited_rule: 1, ble: 'connected' });
  });
  it('분위수', () => {
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantile([1, 2, 3, 4, 5], 0.95)).toBeCloseTo(4.8, 9);
    expect(quantile([null], 0.5)).toBe(null);
  });
});

describe('통계', () => {
  it('완주 시험: 완주 시간, 첫 인정 지연(시작 신호부터 / 처음 센 때부터), 놓침률을 실제와 규칙 나란히', () => {
    const t = trialStats(parseLog(csv(positive(1))));
    expect(t).toMatchObject({ kind: 'normal', expect: 'complete', completed: true, completeMs: 10000, cycles: 21, expected: 21, ratio: 1, gaps: 0 });
    expect(t.actual).toMatchObject({ firstCreditMs: 3000, detectToCreditMs: 1000, creditCycles: 15 });
    expect(t.rule).toMatchObject({ firstCreditMs: 2500, detectToCreditMs: 500, creditCycles: 16 });
    expect(t.actual.missRate).toBeCloseTo(2 / 17, 9); // 17번 세고 15번 인정
    expect(t.rule.missRate).toBeCloseTo(1 / 17, 9);
  });

  it('인정되면 안 되는 시험: 잘못 인정을 분당·시간당으로', () => {
    const s = loopStats(parseLog(csv([...negative(1), ...negative(2, 'move', 30000)])));
    expect(s.count).toEqual({ total: 2, positive: 0, negative: 2, soak: 0 });
    expect(s.negative.actual.cycles).toBe(0);
    expect(s.negative.rule.cycles).toBe(4); // still 2번 + move 2번(5초와 25초)
    expect(s.negative.rule.minutes).toBeCloseTo(1.5, 9);
    expect(s.negative.rule.perMin).toBeCloseTo(4 / 1.5, 9);
    expect(s.negative.rule.perHour).toBeCloseTo(160, 9);
    expect(s.negative.byKind.map((k) => [k.kind, k.n])).toEqual([['still', 1], ['move', 1]]);
  });

  it('연속 가동: 줄이 빠지면 가동률이 내려가고 끊김으로 센다', () => {
    const s0 = trialSession(BASE, { n: 9, kind: 'soak', exhibit: 'yeongcha', person: 'P1' });
    const lines = [];
    for (let i = 0; i < 1200; i++) if (i < 400 || i >= 420) lines.push(row(i * 500, s0, { ble: i < 600 ? 'connected' : 'disconnected' })); // 10분, 가운데 10초 빠짐
    const k = loopStats(parseLog(csv(lines))).soak[0];
    expect(k.cycles).toBe(1180);
    expect(k.expected).toBe(1200);
    expect(k.uptime).toBeCloseTo(1180 / 1200, 9);
    expect(k.gaps).toBe(1);
    expect(k.maxGapMs).toBe(10500);
    expect(k.bleConnected).toBeCloseTo(580 / 1180, 9);
    expect(k.actual.perHour).toBe(0);
  });

  it('여러 시험: 완주 수, 지연의 중앙값, 시험 표시가 없는 줄은 시험으로 세지 않는다', () => {
    const s = loopStats(parseLog(csv([...positive(1), ...positive(2, 'P3'), ...negative(3), row(5, BASE)])));
    expect(s.count.total).toBe(3);
    expect(s.positive).toMatchObject({ n: 2, completed: 2 });
    expect(s.positive.completeMs.median).toBe(10000);
    expect(s.positive.actual.firstCredit).toEqual({ median: 3000, p95: 3000, n: 2 });
    expect(s.positive.rule.firstCredit.median).toBe(2500);
    expect(s.modelUsed).toBe(false);
    expect(s.procMs.median).toBeCloseTo(0.4, 9);
  });
});

describe('npm run loop-stats', () => {
  it('logs/ 의 파일을 읽어 보고서와 시험별 CSV 를 쓴다. 같은 줄이 두 파일에 있어도 한 번만 센다', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-'));
    const paths = { logDir: path.join(dir, 'logs'), outDir: path.join(dir, 'out') };
    fs.mkdirSync(paths.logDir);
    fs.writeFileSync(path.join(paths.logDir, 'loop_log_a.csv'), csv([...positive(1), ...negative(2)]));
    fs.writeFileSync(path.join(paths.logDir, 'loop_log_all_b.csv'), csv([...positive(1), ...positive(3, 'P4')]));
    const { stats, files } = runLoopStats({ paths, now: new Date('2026-12-09T00:00:00Z') });
    expect(files.length).toBe(2);
    expect(readLogs(files).length).toBe(21 + 120 + 21);
    expect(stats.count).toEqual({ total: 3, positive: 2, negative: 1, soak: 0 });
    const md = fs.readFileSync(path.join(paths.outDir, 'loop_stats.md'), 'utf8');
    expect(md).toContain('완주 | 2 / 2');
    expect(md).toContain('**규칙만**');
    const out = fs.readFileSync(path.join(paths.outDir, 'loop_trials.csv'), 'utf8').trim().split('\n');
    expect(out.length).toBe(4);
    expect(out[1].split(',').slice(0, 5)).toEqual([`${BASE}_T01_normal_yeongcha_P1`, '1', 'normal', 'yeongcha', 'P1']);
  });
  it('파일이 없으면 보고서를 만들지 않고 알려 준다', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-'));
    expect(() => runLoopStats({ paths: { logDir: path.join(dir, 'logs'), outDir: path.join(dir, 'out') } })).toThrow('loop_log');
    expect(fs.existsSync(path.join(dir, 'out'))).toBe(false);
  });
});
