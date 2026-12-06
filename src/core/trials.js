// 측정 모드(ACDT C5): 시험 종류, loop_log 의 session 칸에 적는 시험 표시, 로그에서 통계 내기.
// 화면·시계·파일을 쓰지 않는다. 폰(시험 끝난 뒤 한 줄 결과)과 npm run loop-stats 가 같은 계산을 쓴다.
//
// 로그 형식은 그대로다(gate.js 의 LOG_COLUMNS). 시험 중에는 session 칸만 길어진다:
//   평소         20261209T101500
//   시험 중      20261209T101500_T03_small_water_P2     (T번호 _ 종류 _ 전시 _ 사람)
//
// 여기서 내는 숫자는 전부 로그 줄에서 센 것이다. 로그에 없는 것은 재지 못한다:
//   - "아이가 실제로 움직이기 시작한 때"는 로그에 없다. 지연은 (1) 시험 시작 신호부터 첫 인정까지,
//     (2) 센서가 동작을 처음 센 때부터 첫 인정까지 두 가지로 낸다.
//   - 놓침률은 "센 것 중 인정하지 않은 비율"이다. 센서가 아예 못 센 동작은 들어 있지 않다.

// 시험 30회 = 6명 × 5종류(RUBRICS 3장 C5). soak 는 무인 연속 가동 60분.
export const TRIALS = {
  judgeMs: 500, // 판단 간격(gate.js 의 GATE.judgeMs 와 같아야 한다). 가동률의 분모
  gapMs: 2000,  // 로그 줄 사이가 이보다 길면 "끊김"으로 센다
  kinds: [
    { id: 'normal', name: '보통 동작으로 완주', expect: 'complete', maxMs: 180000 },
    { id: 'small', name: '작고 느린 동작으로 완주', expect: 'complete', maxMs: 240000 },
    { id: 'still', name: '가만히 60초', expect: 'nothing', durationMs: 60000 },
    { id: 'move', name: '누가 밀어서 이동 30초', expect: 'nothing', durationMs: 30000 },
    { id: 'other', name: '다른 동작 30초', expect: 'nothing', durationMs: 30000 },
    { id: 'soak', name: '무인 연속 가동 60분', expect: 'nothing', durationMs: 3600000 },
  ],
  exhibits: ['yeongcha', 'water'],
};

export const kindOf = (id) => TRIALS.kinds.find((k) => k.id === id) ?? null;

const pad2 = (n) => String(n).padStart(2, '0');

// loop_log 의 session 칸
export function trialSession(base, { n, kind, exhibit, person }) {
  return `${base}_T${pad2(n)}_${kind}_${exhibit}_${person}`;
}

const TRIAL_RE = /^(.*)_T(\d+)_([a-z]+)_([a-z]+)_(P\d+)$/;
export function parseSession(session) {
  const m = TRIAL_RE.exec(String(session ?? ''));
  if (!m) return { base: String(session ?? ''), trial: null };
  return { base: m[1], trial: { n: Number(m[2]), kind: m[3], exhibit: m[4], person: m[5] } };
}

// CSV 글자 → 줄(숫자 칸은 숫자로). 머리줄이 없는 조각을 이어 붙인 파일도 읽는다(머리줄과 같은 줄은 건너뜀)
const NUMERIC = ['t_ms', 'model_p', 'gate_model', 'gate_rule', 'events_detected', 'events_credited', 'events_credited_rule', 'progress', 'proc_ms'];
export function parseLog(text) {
  const lines = String(text).split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!lines.length) return [];
  const head = lines[0].split(',');
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (lines[i] === lines[0]) continue;
    const cells = lines[i].split(',');
    const r = {};
    head.forEach((h, k) => { r[h] = NUMERIC.includes(h) ? (cells[k] === '' || cells[k] == null ? null : Number(cells[k])) : (cells[k] ?? ''); });
    if (r.t_ms == null || Number.isNaN(r.t_ms)) continue;
    rows.push(r);
  }
  return rows;
}

const sum = (rows, k) => rows.reduce((a, r) => a + (r[k] ?? 0), 0);
export function quantile(values, q) {
  const v = values.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const pos = (v.length - 1) * q;
  const lo = Math.floor(pos); const hi = Math.ceil(pos);
  return v[lo] + (v[hi] - v[lo]) * (pos - lo);
}

// 줄 묶음의 가동: 판단이 judgeMs 마다 빠짐없이 기록됐나
function uptime(rows, cfg) {
  const durationMs = rows[rows.length - 1].t_ms - rows[0].t_ms + cfg.judgeMs;
  let gaps = 0; let maxGapMs = 0;
  for (let i = 1; i < rows.length; i++) {
    const d = rows[i].t_ms - rows[i - 1].t_ms;
    if (d > maxGapMs) maxGapMs = d;
    if (d > cfg.gapMs) gaps += 1;
  }
  const expected = Math.max(1, Math.round(durationMs / cfg.judgeMs));
  return { durationMs, cycles: rows.length, expected, ratio: Math.min(1, rows.length / expected), gaps, maxGapMs };
}

// 시험 하나(같은 session 의 줄들). which = 'events_credited'(실제 문지기) | 'events_credited_rule'(규칙만 썼다면)
function side(rows, which, t0) {
  const first = rows.find((r) => (r[which] ?? 0) > 0);
  const firstDetect = rows.find((r) => (r.events_detected ?? 0) > 0);
  const detected = sum(rows, 'events_detected');
  const credited = sum(rows, which);
  return {
    credited,
    creditCycles: rows.filter((r) => (r[which] ?? 0) > 0).length,
    firstCreditMs: first ? first.t_ms - t0 : null,                                            // 시험 시작 신호 → 첫 인정
    detectToCreditMs: first && firstDetect ? Math.max(0, first.t_ms - firstDetect.t_ms) : null, // 처음 센 때 → 첫 인정
    missRate: detected > 0 ? Math.max(0, 1 - credited / detected) : null,                      // 센 것 중 인정 안 한 비율
  };
}

export function trialStats(rows, cfg = TRIALS) {
  const { trial } = parseSession(rows[0].session);
  const kind = kindOf(trial?.kind);
  const t0 = rows[0].t_ms;
  const up = uptime(rows, cfg);
  const done = rows.find((r) => r.state === 'done' || (r.progress ?? 0) >= 1);
  return {
    session: rows[0].session, ...trial, expect: kind?.expect ?? 'unknown',
    ...up,
    completed: Boolean(done),
    completeMs: done ? done.t_ms - t0 : null,
    finalProgress: Math.max(...rows.map((r) => r.progress ?? 0)),
    modelUsed: rows.some((r) => r.model_label),
    bleConnected: rows.filter((r) => r.ble === 'connected').length / rows.length,
    actual: side(rows, 'events_credited', t0),
    rule: side(rows, 'events_credited_rule', t0),
  };
}

// 로그 전체 → 시험별 + 묶음별 통계
export function loopStats(rows, cfg = TRIALS) {
  const bySession = new Map();
  for (const r of rows) {
    if (!bySession.has(r.session)) bySession.set(r.session, []);
    bySession.get(r.session).push(r);
  }
  const trials = [];
  for (const [session, rs] of bySession) {
    if (!parseSession(session).trial) continue;
    rs.sort((a, b) => a.t_ms - b.t_ms);
    trials.push(trialStats(rs, cfg));
  }
  trials.sort((a, b) => (a.session < b.session ? -1 : 1));

  const pos = trials.filter((t) => t.expect === 'complete');
  const neg = trials.filter((t) => t.expect === 'nothing' && t.kind !== 'soak');
  const soak = trials.filter((t) => t.kind === 'soak');
  const lat = (list, who, k) => { const v = list.map((t) => t[who][k]); return { median: quantile(v, 0.5), p95: quantile(v, 0.95), n: v.filter((x) => x != null).length }; };
  const falseRate = (list, who) => {
    const min = list.reduce((a, t) => a + t.durationMs, 0) / 60000;
    const cycles = list.reduce((a, t) => a + t[who].creditCycles, 0);
    return { minutes: min, cycles, perMin: min > 0 ? cycles / min : null, perHour: min > 0 ? cycles / min * 60 : null, trialsWithAny: list.filter((t) => t[who].creditCycles > 0).length };
  };
  const missAll = (list, who, rowsOf) => {
    let det = 0; let cred = 0;
    for (const t of list) for (const r of rowsOf(t.session)) { det += r.events_detected ?? 0; cred += r[who] ?? 0; }
    return det > 0 ? Math.max(0, 1 - cred / det) : null;
  };
  const rowsOf = (s) => bySession.get(s);
  const both = (fn) => ({ actual: fn('actual', 'events_credited'), rule: fn('rule', 'events_credited_rule') });

  return {
    rows: rows.length,
    trials,
    count: { total: trials.length, positive: pos.length, negative: neg.length, soak: soak.length },
    modelUsed: trials.some((t) => t.modelUsed),
    positive: {
      n: pos.length,
      completed: pos.filter((t) => t.completed).length,
      completeMs: { median: quantile(pos.map((t) => t.completeMs), 0.5), p95: quantile(pos.map((t) => t.completeMs), 0.95) },
      ...both((who, col) => ({ firstCredit: lat(pos, who, 'firstCreditMs'), detectToCredit: lat(pos, who, 'detectToCreditMs'), missRate: missAll(pos, col, rowsOf) })),
    },
    negative: {
      n: neg.length,
      byKind: [...new Set(neg.map((t) => t.kind))].map((k) => ({ kind: k, n: neg.filter((t) => t.kind === k).length, ...both((who) => falseRate(neg.filter((t) => t.kind === k), who)) })),
      ...both((who) => falseRate(neg, who)),
    },
    soak: soak.map((t) => ({
      session: t.session, durationMs: t.durationMs, uptime: t.ratio, cycles: t.cycles, expected: t.expected, gaps: t.gaps, maxGapMs: t.maxGapMs,
      bleConnected: t.bleConnected, ...both((who) => falseRate([t], who)),
    })),
    procMs: { median: quantile(rows.map((r) => r.proc_ms), 0.5), p95: quantile(rows.map((r) => r.proc_ms), 0.95) },
    uptimeAll: trials.length ? trials.reduce((a, t) => a + t.cycles, 0) / trials.reduce((a, t) => a + t.expected, 0) : null,
  };
}
