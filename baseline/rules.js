// 비ML 규칙 기준선(5클래스). 모델과 같은 창, 같은 시험 데이터에 돌려 나란히 비교한다(ACDT C3).
// 게임의 동작 세기(src/core/counters.js)를 그대로 쓰고, 그 위에 고정 규칙을 얹는다.
// 기준값은 고정이다. 바꾸려면 시험용을 뺀 데이터만 보고 바꾸고 docs/calibration_log.md 에 적는다.
import { createCounters } from '../src/core/counters.js';

export const BASE = {
  spinMinDps: 40,     // 창의 평균 회전 속도가 이 이상이면 회전류(spin 또는 dance)
  spinDirMin: 0.6,    // 한 방향 비율이 이 이상이면 spin, 아니면 dance
  pumpMinCount: 2,    // 창 안에서 영차가 이만큼 세어지면 pump
  moveAccStd: 0.25,   // 가속 세 축의 흔들림(m/s²)이 이 이상이면 move, 아니면 still
};

// 파일 하나의 샘플 전체에 세기를 한 번 돌려 둔다(창마다 다시 돌리지 않게)
export function countFile(samples) {
  const counters = createCounters();
  return samples.map((s) => ({ ...counters(s), a: [s.ax_g ?? 0, s.ay_g ?? 0, s.az_g ?? 0] }));
}

// counted[i0..i1) 구간의 규칙 판단
export function ruleLabel(counted, i0, i1, cfg = BASE) {
  const n = i1 - i0;
  if (n <= 0) return 'still';
  let rotAbs = 0; let rotSigned = 0; let pumps = 0;
  const sum = [0, 0, 0];
  for (let i = i0; i < i1; i++) {
    rotAbs += Math.abs(counted[i].rot); rotSigned += counted[i].rot; pumps += counted[i].pumps;
    for (let k = 0; k < 3; k++) sum[k] += counted[i].a[k];
  }
  const rotMean = rotAbs / n;
  if (rotMean >= cfg.spinMinDps) return Math.abs(rotSigned) / rotAbs >= cfg.spinDirMin ? 'spin' : 'dance';
  if (pumps >= cfg.pumpMinCount) return 'pump';
  // 세 축의 흔들림을 합친 크기(중력은 평균으로 빠진다)
  let v = 0;
  for (let i = i0; i < i1; i++) for (let k = 0; k < 3; k++) v += (counted[i].a[k] - sum[k] / n) ** 2;
  return Math.sqrt(v / n) >= cfg.moveAccStd ? 'move' : 'still';
}
