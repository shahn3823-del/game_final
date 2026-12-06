import { describe, it, expect } from 'vitest';
import { COUNT, createCounters } from '../src/core/counters.js';
import { GATE, createGate, LOG_COLUMNS, logRow } from '../src/core/gate.js';
import { initial, reduce, cueOf, GAME } from '../src/core/game.js';
import { viewFor } from '../src/screen/scenes-view.js';

const HZ = 60;
// 가짜 센서: ms 동안, 시각 t(ms)에서의 앞뒤 가속과 회전 속도를 함수로 준다
function* samples(ms, { accel = () => 0, rot = () => 0, t0 = 0 } = {}) {
  for (let t = 0; t < ms; t += 1000 / HZ) {
    yield { t_ms: t0 + t, ax_g: accel(t), ay_g: 0, az_g: 9.8, ax: 0, ay: 0, az: 0, rot_alpha: 0, rot_beta: 0, rot_gamma: rot(t), interval_ms: 16 };
  }
}
const pumping = (t) => 1.5 * Math.sin(2 * Math.PI * t / 1000); // 1초에 한 번 왕복 = 방향 전환 2번
const total = (ms, opt) => { const c = createCounters(); let p = 0; let d = 0; for (const s of samples(ms, opt)) { const o = c(s); p += o.pumps; d += o.deg; } return [p, d]; };

describe('동작 세기', () => {
  it('앞뒤 10왕복이면 영차 18~22번', () => {
    const [pumps] = total(10000, { accel: pumping });
    expect(pumps).toBeGreaterThanOrEqual(18);
    expect(pumps).toBeLessThanOrEqual(22);
  });
  it('가만히 30초면 전부 0 (작은 떨림 포함)', () => {
    const [pumps, deg] = total(30000, { accel: (t) => 0.1 * Math.sin(t / 37), rot: (t) => 5 * Math.sin(t / 53) });
    expect([pumps, deg]).toEqual([0, 0]);
  });
  it('기울어져 있어도(평균이 0이 아니어도) 센다', () => {
    const [pumps] = total(10000, { accel: (t) => 2 + pumping(t) });
    expect(pumps).toBeGreaterThanOrEqual(17);
  });
  it('180°/s 로 2바퀴 돌면 회전량 약 720° (650~790)', () => {
    const [, deg] = total(4000, { rot: () => 180 });
    expect(deg).toBeGreaterThan(650);
    expect(deg).toBeLessThan(790);
  });
  it('방향을 가리지 않고, 20°/s 보다 느린 회전은 더하지 않는다', () => {
    expect(total(4000, { rot: () => -180 })[1]).toBeGreaterThan(650);
    expect(total(4000, { rot: () => COUNT.rotMinDps - 5 })[1]).toBe(0);
  });
});

// 센서를 넣으면서 0.5초마다 판단한다. 판단 결과를 모아 돌려준다
function run(gate, counters, ms, opt, cue, model) {
  const out = [];
  let nextJudge = (opt.t0 ?? 0) + GATE.judgeMs;
  for (const s of samples(ms, opt)) {
    gate.observe(s.t_ms, counters(s));
    if (s.t_ms >= nextJudge) { out.push(gate.judge(s.t_ms, cue, typeof model === 'function' ? model(s.t_ms) : model)); nextJudge += GATE.judgeMs; }
  }
  return out;
}
const sum = (js, k) => js.reduce((a, j) => a + j[k], 0);

describe('문지기 (규칙, gate.model = off)', () => {
  it('기본값은 모델 꺼짐', () => { expect(GATE.model).toBe('off'); });

  it('요청한 동작(영차)을 하면 열리고, 처음 1~2초에 센 것도 소급해서 인정한다', () => {
    const js = run(createGate(), createCounters(), 10000, { accel: pumping }, 'pump');
    expect(js[0].open).toBe(false);          // 시작 직후에는 닫혀 있다
    expect(js.at(-1).open).toBe(true);
    const detected = js.reduce((a, j) => a + j.detected.pumps, 0);
    expect(sum(js, 'credited')).toBeGreaterThanOrEqual(detected - 1);
    expect(js.at(-1).reason).toBe('rule');
  });

  it('가만히 있으면 열리지 않고 아무것도 올리지 않는다', () => {
    const js = run(createGate(), createCounters(), 10000, { accel: (t) => 0.1 * Math.sin(t / 37) }, 'pump');
    expect(js.some((j) => j.open)).toBe(false);
    expect(sum(js, 'credited')).toBe(0);
  });

  it('다른 동작(물이퐁퐁에서 영차)은 인정하지 않는다', () => {
    const js = run(createGate(), createCounters(), 10000, { accel: pumping }, 'spin');
    expect(js.at(-1).ruleLabel).toBe('pump');
    expect(sum(js, 'credited')).toBe(0);
  });

  it('회전을 요청했을 때 돌면 돈 각도만큼 인정한다', () => {
    const js = run(createGate(), createCounters(), 6000, { rot: () => 180 }, 'spin');
    expect(sum(js, 'credited')).toBeGreaterThan(900);
    expect(sum(js, 'credited')).toBeLessThan(1100);
  });

  it('영차를 요청했는데 돌기만 하면 인정하지 않는다', () => {
    const js = run(createGate(), createCounters(), 6000, { rot: () => 180 }, 'pump');
    expect(js.at(-1).ruleLabel).toBe('spin');
    expect(sum(js, 'credited')).toBe(0);
  });

  it('요청이 없으면(대기 화면) 아무것도 올리지 않는다', () => {
    const js = run(createGate(), createCounters(), 6000, { accel: pumping }, null);
    expect(sum(js, 'credited')).toBe(0);
    expect(js.at(-1).reason).toBe('no_cue');
  });

  it('소급은 3초까지만: 그보다 전에 센 것은 버린다', () => {
    const gate = createGate();
    gate.observe(0, { pumps: 1, deg: 0, rot: 0 });
    gate.observe(4000, { pumps: 1, deg: 0, rot: 0 });
    gate.observe(4100, { pumps: 1, deg: 0, rot: 0 });
    const j = gate.judge(4200, 'pump');
    expect(j.open).toBe(true);
    expect(j.credited).toBe(2);
  });
});

describe('fail-safe', () => {
  it('센서가 250ms 넘게 끊기면 대기 줄을 비우고 닫는다', () => {
    const gate = createGate();
    const counters = createCounters();
    run(gate, counters, 5000, { accel: pumping }, 'pump');
    const j = gate.judge(5000 + GATE.sensorGapMs + 100, 'pump');
    expect([j.open, j.credited, j.reason]).toEqual([false, 0, 'sensor_gap']);
    // 다시 들어와도 끊기기 전에 센 것은 인정하지 않는다
    gate.observe(6000, { pumps: 0, deg: 0, rot: 0 });
    expect(gate.judge(6010, 'pump').credited).toBe(0);
  });

  it('센서가 한 번도 안 왔으면 닫힘', () => {
    expect(createGate().judge(1000, 'pump').reason).toBe('sensor_gap');
  });

  it('모델을 쓰기로 했는데 확신이 기준 아래면 닫힘(규칙이 열어도)', () => {
    const cfg = { ...GATE, model: 'require' };
    const js = run(createGate(cfg), createCounters(), 8000, { accel: pumping }, 'pump', { label: 'pump', p: cfg.modelMinP - 0.1 });
    expect(sum(js, 'credited')).toBe(0);
    expect(js.at(-1).reason).toBe('low_confidence');
    expect(js.at(-1).gateRule).toBe(true);           // 규칙 섀도는 열렸다
    expect(sum(js, 'creditedRule')).toBeGreaterThan(10); // 규칙이었다면 인정했을 수
  });

  it('모델이 요청 동작을 확신하면 열림', () => {
    const cfg = { ...GATE, model: 'require' };
    const js = run(createGate(cfg), createCounters(), 8000, { accel: pumping }, 'pump', { label: 'pump', p: 0.9 });
    expect(sum(js, 'credited')).toBeGreaterThan(10);
    expect(js.at(-1).reason).toBe('model');
  });

  it('모델을 쓰기로 했는데 모델이 없으면 규칙으로 판단', () => {
    const cfg = { ...GATE, model: 'require' };
    const js = run(createGate(cfg), createCounters(), 8000, { accel: pumping }, 'pump', null);
    expect(sum(js, 'credited')).toBeGreaterThan(10);
    expect(js.at(-1).reason).toBe('no_model_rule');
  });
});

describe('loop_log', () => {
  it('판단 1번이 한 줄, 열 수가 머리줄과 같다', () => {
    const js = run(createGate(), createCounters(), 3000, { accel: pumping }, 'pump');
    const row = logRow({ t: 1500.4, session: 's1', exhibit: 'yeongcha', state: 'play', j: js.at(-1), progress: 0.125, procMs: 0.3, ble: 'connected' });
    expect(row.split(',').length).toBe(LOG_COLUMNS.length);
    expect(row.startsWith('1500,s1,yeongcha,play,pump,')).toBe(true);
    expect(LOG_COLUMNS).toContain('events_credited_rule');
  });
});

describe('게임과 문지기 잇기', () => {
  it('요청 동작: 영차영차 = pump, 물이퐁퐁 = spin, 똥버스(2개 모음) = pump, 그 밖엔 없음', () => {
    let s = initial();
    expect(cueOf(s)).toBeNull();
    expect(cueOf(reduce(s, { type: 'card', n: 1 }))).toBe('pump');
    expect(cueOf(reduce(s, { type: 'card', n: 3 }))).toBe('spin');
    s = reduce(reduce(s, { type: 'card', n: 1 }), { type: 'skip' });
    s = reduce(reduce(s, { type: 'card', n: 3 }), { type: 'skip' });
    expect(cueOf(s)).toBeNull(); // 완료 화면
    s = reduce(s, { type: 'card', n: 2 });
    expect([s.phase, cueOf(s)]).toEqual(['full', 'pump']);
    for (let i = 0; i < GAME.pushPumps; i++) s = reduce(s, { type: 'pump' });
    expect(s.phase).toBe('deliver');
  });

  it('비상 통과는 지금 전시를 끝낸 것으로 친다', () => {
    const s = reduce(reduce(initial(), { type: 'card', n: 3 }), { type: 'skip' });
    expect([s.phase, s.energy.water, s.w.p]).toEqual(['done', true, 1]);
  });
});

describe('노트북마다 보여 줄 화면', () => {
  const inWater = reduce(reduce(initial(), { type: 'card', n: 3 }), { type: 'rotate', deg: 90 });
  it('all 은 지금 하는 전시를 따라간다', () => {
    expect(viewFor('all', inWater)).toBe(inWater);
  });
  it('자기 전시를 하는 중이면 그대로', () => {
    expect(viewFor('water', inWater)).toBe(inWater);
  });
  it('다른 전시를 하는 동안: 안 한 전시는 대기, 끝낸 전시는 완료, 똥버스는 대기', () => {
    expect(viewFor('yeongcha', inWater).phase).toBe('idle');
    expect(viewFor('bus', inWater).phase).toBe('wait');
    const done = reduce(reduce(inWater, { type: 'skip' }), { type: 'card', n: 1 });
    expect([viewFor('water', done).scene, viewFor('water', done).phase]).toEqual(['water', 'done']);
  });
  it('에너지 2개가 모이면 똥버스 화면은 "가져가 주세요"', () => {
    let s = reduce(reduce(inWater, { type: 'skip' }), { type: 'card', n: 1 });
    s = reduce(s, { type: 'skip' });
    expect(viewFor('bus', s).phase).toBe('ready');
  });
});
