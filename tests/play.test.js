import { describe, it, expect } from 'vitest';
import { GAME, initial, reduce, percent, phoneSlots, energyCount, remaining } from '../src/core/game.js';

const run = (s, ...evs) => evs.reduce(reduce, s);
const ticks = (s, ms, step = 50) => { for (let t = 0; t < ms; t += step) s = reduce(s, { type: 'tick', dt: step }); return s; };
const card = (n) => ({ type: 'card', n });

// 영차를 0.5초마다 한 번씩 하며 도착까지
function drive(s) {
  s = reduce(s, card(1));
  for (let i = 0; i < 400 && s.phase !== 'done'; i++) s = ticks(reduce(s, { type: 'pump' }), 500);
  return s;
}
function water(s) {
  s = reduce(s, card(3));
  for (let i = 0; i < 400 && s.phase !== 'done'; i++) s = reduce(s, { type: 'rotate', deg: 30 });
  return s;
}

describe('터치 체험판 흐름', () => {
  it('처음은 똥버스 대기 화면, 에너지 0', () => {
    const s = initial();
    expect([s.scene, s.phase, energyCount(s), percent(s)]).toEqual(['bus', 'wait', 0, 0]);
    expect(remaining(s)).toEqual(['yeongcha', 'water']);
  });

  it('영차영차: 안내 → 첫 영차에 시작 → 도착하면 에너지 1', () => {
    let s = reduce(initial(), card(1));
    expect([s.scene, s.phase]).toEqual(['yeongcha', 'guide']);
    s = reduce(s, { type: 'pump' });
    expect(s.phase).toBe('play');
    s = drive(s);
    expect([s.phase, s.energy.yeongcha, percent(s)]).toEqual(['done', true, 100]);
    expect(s.y.pumps).toBeGreaterThan(20);
    expect(s.y.pumps).toBeLessThan(80);
  });

  it('영차를 멈추면 느려질 뿐 진행은 줄지 않는다', () => {
    let s = run(initial(), card(1), { type: 'pump' });
    s = ticks(s, 1000);
    const p1 = s.y.p;
    s = ticks(s, 20000);
    expect(s.y.speed).toBe(0);
    expect(s.y.p).toBeGreaterThanOrEqual(p1);
    expect(s.phase).toBe('play');
  });

  it('물이퐁퐁: 90도마다 물줄기, 다 돌면 수확', () => {
    let s = run(initial(), card(3), { type: 'rotate', deg: 200 });
    expect([s.phase, s.w.jets]).toEqual(['play', 2]);
    s = water(s);
    expect([s.phase, s.energy.water, s.w.jets]).toEqual(['done', true, GAME.waterGoalDeg / GAME.jetDeg]);
  });

  it('다른 동작은 막지 않고 다시 알려 준다', () => {
    const s = run(initial(), card(3), { type: 'pump' });
    expect(s.toast).toBe('여기서는 좌우로 왔다 갔다 해 볼까?');
    expect(s.w.deg).toBe(0);
  });

  it('끝낸 전시 카드를 다시 찍으면 "여기는 벌써 했어!"', () => {
    const s = reduce(drive(initial()), card(1));
    expect(s.toast).toBe('여기는 벌써 했어!');
    expect(s.phase).toBe('done');
  });

  it('에너지가 모자랄 때 똥버스 카드: 더 모아 와 + 남은 전시', () => {
    const s = reduce(drive(initial()), card(2));
    expect([s.scene, s.phase, s.toast]).toEqual(['bus', 'need', '에너지를 더 모아 와!']);
    expect(remaining(s)).toEqual(['water']);
  });

  it('하던 전시를 떠났다 돌아오면 이어서 한다', () => {
    let s = run(initial(), card(3), { type: 'rotate', deg: 500 }, card(2), card(3));
    expect([s.scene, s.phase, s.w.deg]).toEqual(['water', 'play', 500]);
    s = reduce(s, card(1));
    expect([s.scene, s.phase]).toEqual(['yeongcha', 'guide']);
  });

  it('2개 모아 전달: 번개가 하나씩, 폰 칸이 하나씩 비고, 출발 → 끝 → 처음으로', () => {
    let s = reduce(water(drive(initial())), card(2));
    expect([s.phase, energyCount(s)]).toEqual(['full', 2]);
    expect(phoneSlots(s)).toEqual([true, true]);
    s = reduce(s, { type: 'push' });
    expect(s.phase).toBe('deliver');
    s = ticks(s, GAME.boltMs + 50);
    expect([s.delivered, percent(s)]).toEqual([1, 50]);
    expect(phoneSlots(s)).toEqual([false, true]);
    s = reduce(s, card(1)); // 전달 중에는 카드를 무시
    expect(s.scene).toBe('bus');
    s = ticks(s, GAME.boltMs + GAME.departAfterMs);
    expect([s.phase, s.delivered]).toEqual(['depart', 2]);
    expect(phoneSlots(s)).toEqual([false, false]);
    s = ticks(s, GAME.departMs);
    expect(s.phase).toBe('end');
    s = ticks(s, GAME.endResetMs);
    expect([s.scene, s.phase, energyCount(s), s.delivered, s.y.dist, s.w.deg]).toEqual(['bus', 'wait', 0, 0, 0, 0]);
  });

  it('에너지 없이 밀어도 아무 일도 없다', () => {
    const s = run(initial(), card(2), { type: 'push' });
    expect([s.phase, s.delivered]).toEqual(['need', 0]);
  });

  it('10초 동안 진행이 없으면 안내가 다시 뜨고, 움직이면 사라진다', () => {
    let s = run(initial(), card(1), { type: 'pump' });
    s = ticks(s, GAME.hintMs + 100);
    expect(s.hint).toBe(true);
    s = reduce(s, { type: 'pump' });
    expect(s.hint).toBe(false);
  });

  it('같은 입력이면 같은 결과', () => {
    expect(water(drive(initial()))).toEqual(water(drive(initial())));
  });
});
