// 동작 세기(DEVICES_AND_TRAINING 6.3). 센서 샘플을 하나씩 받아 "영차 몇 번, 몇 도 돌았나"를 센다.
// 화면·시계를 쓰지 않는다. 시각은 샘플의 t_ms. 세기는 항상 돌고, 인정 여부는 gate.js 가 정한다.

// 기준값(시작값, 실제 의자에서 조정)
export const COUNT = {
  pumpAxis: 'ax_g',        // 앞뒤 축(중력 포함 가속도). 추정값, 실제 의자에서 확인(미확인)
  pumpMeanMs: 2000,        // 이 시간의 평균을 뺀다(기울기·중력 제거)
  smoothMs: 200,           // 이동 평균 길이
  pumpThresh: 0.3,         // m/s². +이면 "앞", −이면 "뒤", 사이는 직전 유지
  pumpRefractoryMs: 250,   // 이 시간 안의 반복은 무시
  rotAxis: 'rot_gamma',    // 수직축 회전 속도(°/s)
  rotMinDps: 20,           // 이보다 느린 회전은 더하지 않는다
  turnSign: -1,            // 물줄기 방향용. rot_gamma 가 +일 때 왼쪽 회전(위에서 보아 반시계)이라고 보고 뒤집어 "오른쪽 +"로 만든다. 실제 의자에서 미확인(반대로 돌면 1 로)
  maxDtMs: 100,            // 샘플 간격이 이보다 길면 그 구간의 회전은 더하지 않는다
};

function movingMean(windowMs) {
  const buf = [];
  let sum = 0;
  return (t, v) => {
    buf.push([t, v]); sum += v;
    while (buf.length > 1 && t - buf[0][0] > windowMs) sum -= buf.shift()[1];
    return sum / buf.length;
  };
}

export function createCounters(cfg = COUNT) {
  const longMean = movingMean(cfg.pumpMeanMs);
  const pumpSmooth = movingMean(cfg.smoothMs);
  const rotSmooth = movingMean(cfg.smoothMs);
  let dir = 0;
  let lastPumpT = -Infinity;
  let lastT = null;

  // 샘플 하나 → { pumps: 0|1, deg: 이번 샘플에서 돈 각도(크기), turn: 같은 각도에 방향을 붙인 것(오른쪽 +), rot: 평활한 회전 속도 }
  return function push(sample) {
    const t = sample.t_ms;
    const out = { pumps: 0, deg: 0, turn: 0, rot: 0 };
    const a = sample[cfg.pumpAxis];
    if (a != null) {
      const sm = pumpSmooth(t, a - longMean(t, a));
      const next = sm > cfg.pumpThresh ? 1 : sm < -cfg.pumpThresh ? -1 : dir;
      if (next !== dir) {
        if (dir !== 0 && t - lastPumpT >= cfg.pumpRefractoryMs) { out.pumps = 1; lastPumpT = t; }
        dir = next;
      }
    }
    const r = sample[cfg.rotAxis];
    if (r != null) {
      const sm = rotSmooth(t, r);
      out.rot = sm;
      const dt = lastT == null ? 0 : t - lastT;
      if (Math.abs(sm) >= cfg.rotMinDps && dt > 0 && dt <= cfg.maxDtMs) out.deg = Math.abs(sm) * dt / 1000;
      out.turn = Math.sign(sm) * (cfg.turnSign ?? -1) * out.deg;
    }
    lastT = t;
    return out;
  };
}
