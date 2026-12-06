import { describe, it, expect } from 'vitest';
import { platformOf, platformFromSamples, normalizeSample, normalizeSamples } from '../src/core/device.js';
import { createCounters } from '../src/core/counters.js';
import { GAME, initial, reduce } from '../src/core/game.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
const GALAXY = 'Mozilla/5.0 (Linux; Android 14; SM-S911N) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
const raw = { t_ms: 10, ax_g: 1, ay_g: -2, az_g: -9.8, ax: 0.5, ay: null, az: 0, rot_alpha: 3, rot_beta: 4, rot_gamma: 5, interval_ms: 0.0167 };

describe('기기 차이 맞추기', () => {
  it('브라우저 이름으로 기기를 고른다', () => {
    expect(platformOf(IPHONE, 5)).toBe('ios');
    expect(platformOf(GALAXY, 5)).toBe('android');
    expect(platformOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('ios'); // 아이패드
    expect(platformOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('android');
  });

  it('아이폰은 가속도 6열의 부호를 뒤집고 회전·시각은 그대로 둔다. 원본은 바꾸지 않는다', () => {
    const n = normalizeSample(raw, 'ios');
    expect([n.ax_g, n.ay_g, n.az_g, n.ax, n.ay, n.az]).toEqual([-1, 2, 9.8, -0.5, null, -0]);
    expect([n.rot_alpha, n.rot_beta, n.rot_gamma, n.t_ms]).toEqual([3, 4, 5, 10]);
    expect(n.interval_ms).toBeCloseTo(16.7, 1);
    expect(raw.az_g).toBe(-9.8);
  });

  it('안드로이드와 모르는 기기는 그대로', () => {
    const s = { ...raw, interval_ms: 16.7 };
    expect(normalizeSample(s, 'android')).toEqual(s);
    expect(normalizeSample(s, 'unknown')).toEqual(s);
  });

  it('녹화 파일은 눕힌 폰의 중력 방향으로 기기를 고른다', () => {
    const flat = (g) => Array.from({ length: 50 }, (_v, i) => ({ t_ms: i * 16, az_g: g + 0.1 * Math.sin(i) }));
    expect(platformFromSamples(flat(9.8))).toBe('android');
    expect(platformFromSamples(flat(-9.8))).toBe('ios');
    expect(platformFromSamples(flat(1))).toBe('unknown'); // 세워 둔 폰
    expect(normalizeSamples(flat(-9.8))[0].az_g).toBeGreaterThan(9);
  });
});

describe('물줄기 방향', () => {
  const spin = (dps) => { const c = createCounters(); let turn = 0; let deg = 0; for (let t = 0; t <= 2000; t += 16) { const o = c({ t_ms: t, ax_g: 0, rot_gamma: dps }); turn += o.turn; deg += o.deg; } return [turn, deg]; };

  it('세기는 회전 크기와 함께 방향을 붙인 값을 준다(rot_gamma − 가 오른쪽 +)', () => {
    const [right, degR] = spin(-90);
    const [left, degL] = spin(90);
    expect(right).toBeCloseTo(degR, 5);
    expect(left).toBeCloseTo(-degL, 5);
    expect(degR).toBeGreaterThan(150);
  });

  it('aim 은 물이퐁퐁에서 방향만 돌리고 진행은 올리지 않는다', () => {
    let s = reduce(initial(), { type: 'card', n: 3 });
    s = reduce(s, { type: 'aim', deg: 40 });
    s = reduce(s, { type: 'aim', deg: -100 });
    expect([s.w.aim, s.w.deg, s.w.p, s.phase]).toEqual([-60, 0, 0, 'guide']);
    expect(reduce(initial(), { type: 'aim', deg: 40 }).w.aim).toBe(0); // 다른 장면에서는 무시
  });

  it('회전이 인정되면 물이 나오고, 멈추면 sprayHoldMs 뒤에 그친다', () => {
    let s = reduce(initial(), { type: 'card', n: 3 });
    s = reduce(s, { type: 'rotate', deg: 30 });
    expect(s.w.spray).toBe(GAME.sprayHoldMs);
    s = reduce(s, { type: 'tick', dt: GAME.sprayHoldMs - 100 });
    expect(s.w.spray).toBe(100);
    s = reduce(s, { type: 'tick', dt: 200 });
    expect(s.w.spray).toBe(0);
  });
});
