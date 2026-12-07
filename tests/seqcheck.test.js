import { describe, it, expect } from 'vitest';
import { seqCheck, SEQCHECK } from '../src/core/seqcheck.js';
import { seqPlan, SEQ } from '../src/core/recording.js';

// 60Hz 로 구간마다 지시한 동작을 흉내 낸 샘플. amp 로 구간별 세기를 바꾼다.
function make(n, amp = {}) {
  const plan = seqPlan(n);
  const out = [];
  const total = plan.segments.length * (SEQ.readyMs + SEQ.doMs);
  for (let t = 0; t <= total; t += 1000 / 60) {
    const seg = plan.segments.find((s) => t >= s.labelFrom - SEQ.labelSkipMs - SEQ.readyMs && t < s.labelTo + SEQ.labelTailMs);
    const s = { t_ms: t, ax_g: 0, ay_g: 0, az_g: 9.8, rot_gamma: 0 };
    const k = amp[seg?.cls] ?? 1;
    const w = 2 * Math.PI * t / 1000;
    if (seg?.cls === 'pump') s.ax_g = 2 * k * Math.sin(w);            // 1초에 한 번 왕복
    if (seg?.cls === 'dance') s.rot_gamma = 90 * k * Math.sin(w / 2); // 좌우 번갈아
    if (seg?.cls === 'move') { s.ax_g = 0.8 * k * Math.sin(w * 3.1); s.ay_g = 0.6 * k * Math.sin(w * 2.3); }
    if (seg?.cls === 'still') s.ax_g = (amp.stillNoise ?? 0) * Math.sin(w * 2);
    out.push(s);
  }
  return out;
}
const item = (r, cls) => r.items.find((it) => it.cls === cls);

describe('녹화 직후 동작 확인', () => {
  it('제대로 한 녹화는 통과', () => {
    const r = seqCheck(make(1), 1);
    expect(r.items).toHaveLength(4);
    expect(r.ok).toBe(true);
  });
  it('영차영차가 작으면 걸린다', () => {
    const r = seqCheck(make(1, { pump: 0.2 }), 1);
    expect(r.ok).toBe(false);
    expect(item(r, 'pump').ok).toBe(false);
    expect(item(r, 'dance').ok).toBe(true);
  });
  it('좌우가 작거나 한쪽으로만 돌면 걸린다', () => {
    expect(item(seqCheck(make(2, { dance: 0.3 }), 2), 'dance').ok).toBe(false);
    const oneWay = make(2).map((s) => ({ ...s, rot_gamma: Math.abs(s.rot_gamma) }));
    expect(item(seqCheck(oneWay, 2), 'dance').text).toContain('한쪽');
  });
  it('가만히 구간이 흔들리면 걸린다', () => {
    expect(item(seqCheck(make(3, { stillNoise: 1 }), 3), 'still').ok).toBe(false);
  });
  it('그냥 이동은 안 움직여도 경고만', () => {
    const r = seqCheck(make(1, { move: 0 }), 1);
    expect(item(r, 'move').warn).toBe(true);
    expect(r.ok).toBe(true);
  });
  it('"작고 어설프게" 파일은 기준이 절반', () => {
    const n = 9;
    expect(seqPlan(n).intensity).toBe(SEQCHECK.smallIntensity);
    expect(item(seqCheck(make(n, { pump: 0.4 }), n), 'pump').ok).toBe(true);
    expect(item(seqCheck(make(1, { pump: 0.4 }), 1), 'pump').ok).toBe(false);
  });
  it('빈 입력은 통과가 아니다', () => {
    expect(seqCheck([], 1).ok).toBe(false);
  });
});
