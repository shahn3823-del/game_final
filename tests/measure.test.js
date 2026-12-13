// 측정 앱(/measure/)의 계산 부분. 센서 값은 여기서 만든 가짜다(실제 성능과 무관하다. 보고에 쓰지 않는다).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { LOG_COLUMNS } from '../src/core/gate.js';
import { GAME } from '../src/core/game.js';
import { parseLog, trialStats, parseSession, loopStats } from '../src/core/trials.js';
import { PLAN, PEOPLE, KINDS, RETRY_FROM, queueOf, retryFrom, guideOf, newProgress, currentTrial, complete, redoLast, cut, doneOf, resumeText } from '../src/measure/plan.js';
import { HEAD, okName, baseOf, logFileName, cutFileName, testFileName, notesFileName, allFileName, simName, logCsv, TEST_TEXT, NOTE_COLUMNS, notesCsv, resultText, soakText } from '../src/measure/files.js';
import { createRunner, modelProblem, modelNote } from '../src/measure/runner.js';

const BASE = '20261214T101500';
const model = JSON.parse(fs.readFileSync(new URL('../public/model/model.json', import.meta.url), 'utf8'));

describe('시험 순서표', () => {
  it('30회 + 무인 60분, 번호는 사람×5 + 종류 + 1', () => {
    expect(PLAN.length).toBe(31);
    expect(PLAN.map((t) => t.n)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    PLAN.slice(0, 30).forEach((t, i) => {
      expect(t.person).toBe(PEOPLE[Math.floor(i / 5)]);
      expect(t.kind).toBe(KINDS[i % 5]);
    });
    expect(PLAN[30]).toEqual({ n: 31, person: 'P1', kind: 'soak', exhibit: 'yeongcha' });
  });
  it('전시 배정이 계획서 3장 표와 같다', () => {
    const odd = ['yeongcha', 'water', 'yeongcha', 'water', 'yeongcha'];   // P1 P3 P5
    const even = ['water', 'yeongcha', 'water', 'yeongcha', 'water'];     // P2 P4 P6
    for (let p = 0; p < 6; p++) expect(PLAN.slice(p * 5, p * 5 + 5).map((t) => t.exhibit)).toEqual(p % 2 === 0 ? odd : even);
    // 전시마다 15회씩
    expect(PLAN.slice(0, 30).filter((t) => t.exhibit === 'yeongcha').length).toBe(15);
  });
  it('안내 문구: 전시의 동작이 들어가고, 다른 동작 시험은 반대 동작을 시킨다', () => {
    expect(guideOf({ kind: 'normal', exhibit: 'yeongcha' }).todo).toContain('앞뒤로 흔들기');
    expect(guideOf({ kind: 'normal', exhibit: 'water' }).todo).toContain('좌우로 왔다갔다');
    expect(guideOf({ kind: 'other', exhibit: 'yeongcha' }).todo).toContain('좌우로 왔다갔다');
    expect(guideOf({ kind: 'other', exhibit: 'water' }).todo).toContain('앞뒤로 흔들기');
    for (const t of PLAN) expect(guideOf(t).todo.length).toBeGreaterThan(5);
  });
});

describe('진행 상태', () => {
  const rec = (t, extra = {}) => ({ ...t, session: `${BASE}_x`, file: 'f.csv', result: '결과', note: '', t: 1, ...extra });
  it('차례로 나아가고 사람별로 센다', () => {
    let p = newProgress(BASE);
    expect(currentTrial(p)).toMatchObject({ n: 1, planN: 1, person: 'P1', kind: 'normal' });
    for (let i = 0; i < 7; i++) p = complete(p, rec(currentTrial(p)));
    expect(currentTrial(p)).toMatchObject({ n: 8, person: 'P2', kind: 'still' });
    expect(doneOf(p, 'P1')).toBe(5);
    expect(doneOf(p, 'P2')).toBe(2);
    expect(resumeText(p)).toBe('P2의 3번째(T08)부터 이어서 할까요?');
  });
  it('다시 하기는 T41부터 차례로. 같은 번호를 다시 쓰지 않는다', () => {
    let p = newProgress(BASE);
    p = complete(p, rec(currentTrial(p)));              // T01 끝
    p = redoLast(p);                                     // T01 무효 → T41
    expect(p.records[0]).toMatchObject({ state: 'void', result: '결과 · 무효 → T41로 다시' });
    expect(currentTrial(p)).toMatchObject({ n: RETRY_FROM, planN: 1, kind: 'normal', exhibit: 'yeongcha' });
    p = cut(p, rec(currentTrial(p)));                    // T41 을 끊음 → T42
    expect(p.records[1]).toMatchObject({ n: 41, state: 'void', result: '끊음 → T42로 다시' });
    expect(currentTrial(p)).toMatchObject({ n: 42, planN: 1 });
    p = complete(p, rec(currentTrial(p)));               // T42 끝 → 다음은 T02
    expect(currentTrial(p)).toMatchObject({ n: 2, planN: 2 });
    p = cut(p, rec(currentTrial(p)));                    // T02 끊음 → T43
    expect(currentTrial(p)).toMatchObject({ n: 43, planN: 2 });
    expect(p.records[3].result).toBe('끊음 → T43으로 다시');
    expect(doneOf(p, 'P1')).toBe(1);
    const used = p.records.map((r) => r.n);
    expect(new Set(used).size).toBe(used.length);
  });
  it('각자 폰: 고른 사람의 5개만 하고, 다시 하는 번호는 사람마다 따로(P1 T41~, P3 T61~)', () => {
    let p = newProgress(BASE, 'P3');
    expect(p.queue).toEqual([11, 12, 13, 14, 15]);
    expect(currentTrial(p)).toMatchObject({ n: 11, person: 'P3', kind: 'normal', exhibit: 'yeongcha' });
    p = cut(p, rec(currentTrial(p)));
    expect(currentTrial(p)).toMatchObject({ n: 61, planN: 11 });
    for (let i = 0; i < 5; i++) p = complete(p, rec(currentTrial(p)));
    expect(currentTrial(p)).toBe(null);
    expect(doneOf(p, 'P3')).toBe(5);
    expect(redoLast(p).idx).toBe(4);
    // P1 은 5개 뒤에 무인 60분
    expect(newProgress(BASE, 'P1').queue).toEqual([1, 2, 3, 4, 5, 31]);
    expect(PEOPLE.map(retryFrom)).toEqual([41, 51, 61, 71, 81, 91]);
    expect(PEOPLE.flatMap(queueOf).sort((a, b) => a - b)).toEqual(queueOf(null));
    expect(resumeText(newProgress(BASE, 'P6'), (x) => `이름 (${x})`)).toBe('이름 (P6)의 1번째(T26)부터 이어서 할까요?');
    expect(okName(notesFileName(BASE, 'P3'))).toBe(true);
    expect(notesFileName(BASE, 'P3')).toBe(`loop_notes_${BASE}_P3.csv`);
    expect(allFileName(BASE, 'P3').startsWith('loop_log')).toBe(true);
  });
  it('다 끝나면 null', () => {
    let p = newProgress(BASE);
    for (let i = 0; i < 31; i++) p = complete(p, rec(currentTrial(p)));
    expect(currentTrial(p)).toBe(null);
    expect(redoLast(p).idx).toBe(30); // 무인 60분도 다시 할 수 있다
  });
});

describe('파일 이름과 CSV', () => {
  it('앱을 연 시각 → 15자', () => {
    expect(baseOf(new Date('2026-12-14T10:15:00.123Z'))).toBe(BASE);
  });
  it('모든 시험의 파일 이름이 Apps Script 정규식과 loop_log* 를 통과한다(T41~ 포함)', () => {
    let p = newProgress(BASE);
    const runner = createRunner({ model, base: BASE });
    for (const t of [...PLAN, { ...PLAN[6], n: 41 }, { ...PLAN[30], n: 99 }]) {
      const s = runner.start(t, 0).session;
      runner.stop();
      const name = logFileName(s);
      expect(okName(name)).toBe(true);
      expect(name.startsWith('loop_log')).toBe(true);
      expect(name).not.toMatch(/[-.](?!csv$)/);
      expect(name.length).toBeLessThanOrEqual(80);
      expect(parseSession(s).trial).toEqual({ n: t.n, kind: t.kind, exhibit: t.exhibit, person: t.person });
      expect(okName(cutFileName(s))).toBe(true);
      expect(okName(simName(name))).toBe(true);
    }
    expect(logFileName(`${BASE}_T03_still_yeongcha_P1`)).toBe('loop_log_20261214T101500_T03_still_yeongcha_P1.csv');
    expect(p.base).toBe(BASE);
  });
  it('끊은 시험·연결 시험·메모·sim 은 loop-stats 가 읽는 이름(loop_log*)이 아니다. 메모는 Apps Script 는 통과한다', () => {
    for (const n of [cutFileName('s'), testFileName(BASE), notesFileName(BASE), simName(logFileName('s'))]) {
      expect(okName(n)).toBe(true);
      expect(n.startsWith('loop_log')).toBe(false);
    }
    expect(allFileName(BASE).startsWith('loop_log')).toBe(true);
    expect(TEST_TEXT.startsWith('t_ms,')).toBe(true);
  });
  it('메모 CSV: t_ms 로 시작하고, 쉼표·줄바꿈·따옴표가 섞인 메모도 열 수가 안 깨진다', () => {
    const records = [
      { n: 7, person: 'P2', kind: 'small', exhibit: 'yeongcha', session: `${BASE}_T07_small_yeongcha_P2`, file: 'a.csv', result: '끊음 → T41로 다시', note: '폰이 떨어짐, 다시\n붙임 "테이프"', t: 1234.6 },
      { n: 41, person: 'P2', kind: 'small', exhibit: 'yeongcha', session: `${BASE}_T41_small_yeongcha_P2`, file: 'b.csv', result: '완주 42.0초 · 첫 인정 1.5초 · 놓침 8%', note: '', t: 99999 },
      { n: 31, person: 'P1', kind: 'soak', exhibit: 'yeongcha', session: 's', file: null, result: '배터리 82%→64% · 충전 중 · 화면 켜 두기 끊김 0번', note: undefined, t: 5 },
    ];
    const text = notesCsv(records, (f) => (f === 'a.csv' ? 'ok' : 'fail'));
    expect(text.startsWith('t_ms,')).toBe(true);
    const lines = text.trim().split('\n');
    expect(lines.length).toBe(4);
    expect(lines[0]).toBe(NOTE_COLUMNS.join(','));
    for (const l of lines) expect(l.split(',').length).toBe(NOTE_COLUMNS.length);
    expect(lines[1]).toBe(`1235,${BASE}_T07_small_yeongcha_P2,T07,P2,small,yeongcha,끊음 → T41로 다시,ok,폰이 떨어짐 다시 붙임 테이프`);
    expect(lines[3].split(',')[7]).toBe('none');
    expect(notesCsv([]).startsWith('t_ms,')).toBe(true);
  });
});

// ── 판단 루프. 가짜 센서: 60Hz, 평평하게 눕힌 폰, 앞뒤로 1초에 한 번 흔듦
function fake(tMs, swing) {
  const w = swing ? Math.sin(2 * Math.PI * tMs / 1000) : 0;
  return { t_ms: tMs, ax_g: 2.5 * w, ay_g: 0.05, az_g: 9.8, ax: 2.5 * w, ay: 0, az: 0, rot_alpha: 0.2, rot_beta: 0.1 * w, rot_gamma: 0.3, interval_ms: 16.7 };
}
// 폰 시계 = 센서 시각 + 5000. 50ms 마다 tick, 500ms 마다 judge. 돌려주는 값: 끝난 까닭과 그때까지의 줄
function drive(runner, trial, { maxMs, swing = false, sim = null }) {
  const OFF = 5000;
  let nextS = 0; let ended = null;
  // 시작 전 3초: 센서는 이미 돌고 있다
  for (let now = OFF; now < OFF + 3000; now += 50) {
    for (; nextS + OFF <= now; nextS += 1000 / 60) runner.sample(fake(nextS, swing), nextS + OFF);
    runner.tick(now);
    if ((now - OFF) % 500 === 0) runner.judge(now, now);
  }
  const start = OFF + 3000;
  runner.start(trial, start);
  for (let now = start + 50; now <= start + maxMs && !ended; now += 50) {
    for (; nextS + OFF <= now; nextS += 1000 / 60) runner.sample(fake(nextS, swing), nextS + OFF);
    runner.tick(now);
    if ((now - start) % 500 === 0) {
      sim?.(runner);
      ended = runner.judge(now, now - 1000).ended;
    }
  }
  return { ended, ...runner.stop() };
}

describe('판단 루프', () => {
  it('모델이 없거나 이 코드와 안 맞으면 시작을 거부한다', () => {
    expect(() => createRunner({ model: null, base: BASE })).toThrow('모델');
    expect(() => createRunner({ model: { ...model, featureNames: model.featureNames.slice(1) }, base: BASE })).toThrow('모델');
    expect(modelProblem(null)).toBeTruthy();
    expect(modelProblem(model)).toBe(null);
    expect(modelNote(model)).toMatch(/^4클래스 · \d{4}-\d{2}-\d{2}$/);
  });

  it('가만히 60초: 60초 뒤 스스로 끝나고, 줄의 열이 LOG_COLUMNS 와 같고, trialStats 가 읽는다', () => {
    const t = PLAN[2]; // T03 still yeongcha P1
    const out = drive(createRunner({ model, base: BASE }), t, { maxMs: 90000 });
    expect(out.ended).toBe('시간 끝');
    expect(out.lines.length).toBe(120);
    expect(HEAD).toBe(LOG_COLUMNS.join(','));
    for (const l of out.lines) expect(l.split(',').length).toBe(LOG_COLUMNS.length);
    const rows = parseLog(logCsv(out.lines));
    expect(rows.length).toBe(120);
    expect(rows[0]).toMatchObject({ session: `${BASE}_T03_still_yeongcha_P1`, exhibit: 'yeongcha', cue: 'pump', ble: 'off' });
    expect(rows.every((r) => r.model_label !== '')).toBe(true); // 모델이 매번 판단했다
    const r = trialStats(rows);
    expect(r).toMatchObject({ n: 3, kind: 'still', person: 'P1', expect: 'nothing', cycles: 120, expected: 120, ratio: 1, gaps: 0, modelUsed: true });
    expect(r.actual.creditCycles).toBe(0); // 가만히 있는 가짜 값에는 센 것이 없다
    expect(resultText(r)).toBe('잘못 인정 0번 (규칙만이면 0번)');
    // loop-stats 가 시험 1회로 잡는다
    expect(loopStats(rows).count).toEqual({ total: 1, positive: 0, negative: 1, soak: 0 });
  });

  it('같은 입력이면 같은 줄', () => {
    const t = PLAN[0];
    const a = drive(createRunner({ model, base: BASE }), t, { maxMs: 20000, swing: true });
    const b = drive(createRunner({ model, base: BASE }), t, { maxMs: 20000, swing: true });
    expect(a.lines.length).toBeGreaterThan(0);
    expect(a.lines).toEqual(b.lines);
    expect(a.ended).toBe(b.ended);
    // 센 것은 로그에 남는다(인정 여부는 모델이 정한다. 가짜 값이라 여기서는 따지지 않는다)
    expect(parseLog(logCsv(a.lines)).reduce((s, r) => s + r.events_detected, 0)).toBeGreaterThan(5);
  });

  it('완주 시험: 전시가 끝나면 스스로 끝난다(게임 목표값은 그대로. fast 를 쓰지 않는다)', () => {
    expect(GAME.driveGoal).toBe(18000);
    const out = drive(createRunner({ model, base: BASE }), PLAN[0], { maxMs: 180000, sim: (r) => { r.simPump(); r.simPump(); } });
    expect(out.ended).toBe('완주');
    const r = trialStats(parseLog(logCsv(out.lines)));
    expect(r).toMatchObject({ kind: 'normal', expect: 'complete', completed: true, finalProgress: 1 });
    expect(resultText(r)).toMatch(/^완주 \d+\.\d초 · 첫 인정 .+ · 놓침 .+$/);
  });

  it('완주 시험: 아무것도 인정되지 않으면 제한 시간(3분)에 끝난다', () => {
    const out = drive(createRunner({ model, base: BASE }), PLAN[5], { maxMs: 200000 }); // T06 normal water P2
    expect(out.ended).toBe('제한 시간');
    expect(out.lines.length).toBe(360);
    const r = trialStats(parseLog(logCsv(out.lines)));
    expect(r.completed).toBe(false);
    expect(resultText(r)).toBe('완주 못 함(0%) · 첫 인정 - · 놓침 -');
  });

  it('시험마다 같은 처음 상태에서 시작한다', () => {
    const runner = createRunner({ model, base: BASE });
    drive(runner, PLAN[0], { maxMs: 5000, sim: (r) => r.simPump() });
    expect(runner.game.scene).toBe('bus'); // 끝나면 처음으로
    runner.start(PLAN[1], 0);              // T02 small water
    expect(runner.game).toMatchObject({ scene: 'water', phase: 'guide', energy: { yeongcha: false, water: false } });
    expect(runner.percent).toBe(0);
  });

  it('무인 60분에 덧붙이는 줄', () => {
    expect(soakText({ startPct: 82, endPct: 64, charging: true, wakeDrops: 0 })).toBe('배터리 82%→64% · 충전 중 · 화면 켜 두기 끊김 0번');
    expect(soakText({ startPct: null, endPct: '', charging: null, wakeDrops: 2 })).toBe('배터리 ?→? · 충전 모름 · 화면 켜 두기 끊김 2번');
  });
});
