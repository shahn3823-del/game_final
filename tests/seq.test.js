// "5동작 한 번에" 녹화와 거치 확인. 데이터는 여기서 만든 가짜다(실제 성능과 무관).
import { describe, it, expect } from 'vitest';
import { RECORD, CLASSES, SEQ, seqPlan, cueAt, fileName } from '../src/core/recording.js';
import { PLACE, tiltDeg, level, checkPush, checkTurn, tiltSummary } from '../src/core/placement.js';
import { parseName, buildRows, usable, CLASS_IDS } from '../tools/lib/dataset.js';

const IDS = CLASSES.map((c) => c.id);

describe('5동작 한 번에(seq)', () => {
  it('60초에 다섯 동작이 12초씩 들어간다(준비 2초 + 동작 10초)', () => {
    const p = seqPlan(1);
    expect(p.totalMs).toBe(RECORD.durationMs);
    expect(p.order).toEqual(IDS);
    expect(p.segments.map((s) => [s.readyFrom, s.doFrom, s.doTo])).toEqual([[0, 2000, 12000], [12000, 14000, 24000], [24000, 26000, 36000], [36000, 38000, 48000], [48000, 50000, 60000]]);
  });

  it('순서는 파일 번호로 정해지고, 다섯 파일이면 모든 동작이 모든 자리에 한 번씩 온다', () => {
    expect(seqPlan(2).order).toEqual(['spin', 'dance', 'move', 'still', 'pump']);
    expect(seqPlan(6).order).toEqual(seqPlan(1).order);
    for (let slot = 0; slot < 5; slot++) {
      expect([1, 2, 3, 4, 5].map((n) => seqPlan(n).order[slot]).sort()).toEqual([...IDS].sort());
    }
  });

  it('세기는 다섯 파일마다 바뀐다', () => {
    expect([1, 5, 6, 10, 11, 15, 16].map((n) => seqPlan(n).intensity)).toEqual(['보통으로', '보통으로', '빠르고 크게', '빠르고 크게', '작고 어설프게', '작고 어설프게', '보통으로']);
  });

  it('지시: 준비 구간에는 "다음: …", 동작 구간에는 동작 이름', () => {
    expect(cueAt('seq', 0, 1)).toMatchObject({ index: 0, cls: 'pump', ready: true, step: 1, leftMs: 2000 });
    expect(cueAt('seq', 2000, 1)).toMatchObject({ index: 1, cls: 'pump', ready: false, leftMs: 10000 });
    expect(cueAt('seq', 12500, 1)).toMatchObject({ index: 2, cls: 'spin', ready: true });
    expect(cueAt('seq', 59999, 2)).toMatchObject({ cls: 'pump', ready: false, step: 5 });
    expect(cueAt('seq', 60500, 1).cls).toBe('still'); // 끝난 뒤에도 마지막 구간
    expect(cueAt('seq', 0, 1).text).toContain('다음');
  });

  it('파일 이름은 확정 규칙 그대로: 동작 칸 all, 방식 칸 seq', () => {
    const name = fileName({ month: 12, day: 6, place: 'lab', person: 'P2', cls: SEQ.cls, style: 'seq', n: 3 });
    expect(name).toBe('1206_lab_P2_all_seq_03.csv');
    expect(usable(parseName(name))).toBe(true);
    expect(usable(parseName('1206_lab_P2_pump_onoff_01.csv'))).toBe(false);
  });

  it('학습 도구: 구간마다 그 동작의 라벨이 붙고, 준비 구간과 구간 경계에 걸친 창은 없다', () => {
    const n = 2;
    const plan = seqPlan(n);
    // 시간만 있는 가짜 60초(특징이 만들어지게 값은 채운다). rot_gamma 에 "지금 구간 번호"를 넣어 둔다
    const samples = [];
    for (let t = 0; t <= 60000; t += 1000 / 60) {
      const j = Math.min(4, Math.floor(t / 12000));
      samples.push({ t_ms: t, ax_g: 0, ay_g: 0, az_g: 9.8, ax: 0, ay: 0, az: 0, rot_alpha: 0, rot_beta: 0, rot_gamma: j, interval_ms: 16.7 });
    }
    const rows = buildRows([{ file: 'f', ok: true, meta: { person: 'P1', cls: 'all', style: 'seq', n }, samples }]);
    const perClass = CLASS_IDS.map((_c, k) => rows.filter((r) => r.y === k).length);
    // 동작 10초 − 앞 1초 − 뒤 0.25초 = 8.75초 → 2초 창, 0.5초 간격 → 14개씩
    expect(perClass).toEqual([14, 14, 14, 14, 14]);
    // 창의 rot_gamma 평균(특징 36번째 = rot_gamma_mean)이 정확히 그 구간 번호여야 한다(다른 구간이 섞이지 않음)
    const gi = 5 * 7; // AXES 6개 × 7개 중 rot_gamma 의 mean
    for (const r of rows) {
      const slot = plan.order.indexOf(CLASS_IDS[r.y]);
      expect(r.x[gi]).toBeCloseTo(slot, 9);
    }
  });
});

describe('거치 확인', () => {
  const flat = { ax_g: 0.2, ay_g: -0.1, az_g: 9.8 };
  it('평평하면 기울기 0 근처, 세우면 90, 뒤집히면 180', () => {
    expect(tiltDeg(flat)).toBeLessThan(2);
    expect(tiltDeg({ ax_g: 9.8, ay_g: 0, az_g: 0 })).toBeCloseTo(90, 5);
    expect(tiltDeg({ ax_g: 0, ay_g: 0, az_g: -9.8 })).toBeCloseTo(180, 5);
    expect(level(flat).ok).toBe(true);
    expect(level({ ax_g: 4, ay_g: 0, az_g: 9 }).ok).toBe(false);
    expect(level({ ax_g: 0, ay_g: 0, az_g: -9.8 }).flipped).toBe(true);
  });

  // 3초: 0.6초 가만히 있다가 한 축으로 밀기(가속했다가 감속)
  const push = (axis, sign) => {
    const out = [];
    for (let t = 0; t <= PLACE.testMs; t += 16) {
      const a = t > 600 && t < 1400 ? sign * 2 * Math.sin((t - 600) / 800 * 2 * Math.PI) : 0;
      out.push({ t_ms: t, ax_g: axis === 'x' ? a : 0, ay_g: axis === 'y' ? a : 0, az_g: 9.8, rot_alpha: 0, rot_beta: 0, rot_gamma: 0 });
    }
    return out;
  };
  it('앞으로 밀기: +x 로 먼저 튀면 통과, −x 면 반대, y 축이면 세로, 약하면 다시', () => {
    expect(checkPush(push('x', 1)).verdict).toBe('ok');
    expect(checkPush(push('x', -1)).verdict).toBe('reversed');
    expect(checkPush(push('y', 1)).verdict).toBe('sideways');
    expect(checkPush(push('x', 0.1)).verdict).toBe('weak');
    expect(checkPush([]).ok).toBe(false);
  });

  const turn = (axis, dps) => Array.from({ length: 180 }, (_v, i) => ({ t_ms: i * 16, ax_g: 0, ay_g: 0, az_g: 9.8, rot_alpha: 0, rot_beta: 0, rot_gamma: 0, [axis]: dps }));
  it('오른쪽으로 돌기: rot_gamma 가 −면 통과(COUNT.turnSign −1), +면 반대, 다른 축이면 축 문제, 느리면 다시', () => {
    expect(checkTurn(turn('rot_gamma', -60)).verdict).toBe('ok');
    expect(checkTurn(turn('rot_gamma', 60)).verdict).toBe('reversed');
    expect(checkTurn(turn('rot_alpha', 60)).verdict).toBe('axis');
    expect(checkTurn(turn('rot_gamma', -5)).verdict).toBe('weak');
  });

  it('녹화 한 파일의 자세 요약', () => {
    const s = tiltSummary([flat, flat, { ax_g: 9.8, ay_g: 0, az_g: 0 }, flat]);
    expect(s.flatRatio).toBe(0.75);
    expect(s.meanTilt).toBeGreaterThan(20);
  });
});
