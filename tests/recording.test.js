import { describe, it, expect } from 'vitest';
import { RECORD, COLUMNS, CLASSES, fileName, cueAt, toCsv, qa } from '../src/core/recording.js';

// 가짜 녹화: hz 로 ms 동안, t0 는 페이지가 켜진 뒤 지난 시간처럼 큰 값
function fake(ms, hz = 60, t0 = 123456.7) {
  const out = [];
  for (let t = 0; t <= ms; t += 1000 / hz) {
    out.push({ t_ms: t0 + t, ax_g: 0.1, ay_g: -0.2, az_g: 9.81, ax: 0.1, ay: -0.2, az: 0, rot_alpha: 1, rot_beta: 2, rot_gamma: 3, interval_ms: 16 });
  }
  return out;
}

describe('녹화 파일', () => {
  it('열은 확정 형식 그대로', () => {
    expect(COLUMNS.join(', ')).toBe('t_ms, ax_g, ay_g, az_g, ax, ay, az, rot_alpha, rot_beta, rot_gamma, interval_ms');
  });

  it('클래스는 pump · dance · move · still (한 바퀴 돌기는 뺌)', () => {
    expect(CLASSES.map((c) => c.id)).toEqual(['pump', 'dance', 'move', 'still']);
  });

  it('파일 이름: MMDD_장소_사람_동작_방식_NN.csv', () => {
    expect(fileName({ month: 12, day: 6, place: 'lab', person: 'P3', cls: 'pump', style: 'mix', n: 2 })).toBe('1206_lab_P3_pump_mix_02.csv');
    expect(fileName({ month: 1, day: 5, place: ' 3층 복도_a ', person: 'P1', cls: 'dance', style: 'onoff', n: 11 })).toBe('0105_3층복도a_P1_dance_onoff_11.csv');
    expect(fileName({ month: 1, day: 5, place: '', person: 'P1', cls: 'still', style: 'mix', n: 1 })).toBe('0105_x_P1_still_mix_01.csv');
  });

  it('CSV: 머리줄 + 샘플마다 한 줄, t_ms 는 첫 샘플부터, 나머지 값은 그대로', () => {
    const s = fake(100);
    s[1].ax = null; // 센서가 값을 안 준 칸은 비워 둔다
    const lines = toCsv(s).trim().split('\n');
    expect(lines[0]).toBe(COLUMNS.join(','));
    expect(lines.length).toBe(s.length + 1);
    expect(lines[1]).toBe('0,0.1,-0.2,9.81,0.1,-0.2,0,1,2,3,16');
    expect(lines[2].split(',')[0]).toBe('16.7');
    expect(lines[2].split(',')[4]).toBe('');
  });
});

describe('구간 지시', () => {
  it('mix: 20초씩 보통 → 빠르고 크게 → 작고 어설프게', () => {
    expect(cueAt('mix', 0)).toEqual({ index: 0, text: '보통으로' });
    expect(cueAt('mix', 19999).index).toBe(0);
    expect(cueAt('mix', 20000)).toEqual({ index: 1, text: '빠르고 크게' });
    expect(cueAt('mix', 45000)).toEqual({ index: 2, text: '작고 어설프게' });
    expect(cueAt('mix', 60500).index).toBe(2);
  });
  it('onoff: 3초 하고 2초 쉬기 반복', () => {
    expect(cueAt('onoff', 0).text).toBe('해요');
    expect(cueAt('onoff', 3000).text).toBe('쉬어요');
    expect(cueAt('onoff', 5000)).toEqual({ index: 2, text: '해요' });
    expect(cueAt('onoff', 58500).text).toBe('쉬어요');
  });
});

describe('품질 검사', () => {
  it('60초 · 60Hz 는 통과', () => {
    const r = qa(fake(RECORD.durationMs));
    expect(r.ok).toBe(true);
    expect(Math.round(r.hz)).toBe(60);
    expect(r.gaps).toBe(0);
  });
  it('기준(RECORD.minHz)보다 느리면 제외, 조금 빠르면 통과', () => {
    const r = qa(fake(RECORD.durationMs, RECORD.minHz - 5));
    expect(r.ok).toBe(false);
    expect(r.reasons.join()).toContain('샘플링');
    expect(qa(fake(RECORD.durationMs, RECORD.minHz + 5)).ok).toBe(true);
  });
  it('200ms 넘는 끊김이 RECORD.maxGaps 번까지는 통과, 넘으면 제외', () => {
    const cut = (s, at) => s.filter((x) => { const t = x.t_ms - s[0].t_ms; return !(t > at && t < at + 300); });
    let s = fake(RECORD.durationMs);
    for (let i = 0; i < RECORD.maxGaps; i++) s = cut(s, 2000 + i * 2000);
    expect(qa(s).gaps).toBe(RECORD.maxGaps);
    expect(qa(s).ok).toBe(true);
    s = cut(s, 2000 + RECORD.maxGaps * 2000);
    expect(qa(s).gaps).toBe(RECORD.maxGaps + 1);
    expect(qa(s).ok).toBe(false);
  });
  it('짧은 녹화, 빈 녹화, 회전 값이 없는 녹화는 제외', () => {
    expect(qa(fake(30000)).ok).toBe(false);
    expect(qa([]).ok).toBe(false);
    const s = fake(RECORD.durationMs).map((x) => ({ ...x, rot_alpha: null, rot_beta: null, rot_gamma: null }));
    expect(qa(s).reasons).toContain('회전 값이 없어요');
  });
});
