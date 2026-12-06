// 센서 창(약 2초) → 특징 48개. 폰의 추론과 노트북의 학습이 이 파일 하나를 같이 쓴다
// (학습과 실제가 어긋나지 않게). 화면·시계를 쓰지 않는다. 샘플 수가 달라도 되게 "초당" 값으로 맞춘다.
// 입력 축과 순서는 녹화 CSV 열 그대로. 폰 자세가 녹화 때와 같아야 한다.

export const FEATURE_CFG = {
  windowMs: 2000,       // 창 길이
  hopMs: 500,           // 창을 옮기는 간격(= 판단 간격)
  minSamples: 72,       // 창에 이보다 적으면 쓰지 않는다(45Hz × 2초의 80%)
  crossAccel: 0.3,      // 가속 방향 전환을 셀 때의 문턱(m/s²)
  crossRot: 15,         // 회전 방향 전환을 셀 때의 문턱(°/s)
};

export const AXES = ['ax_g', 'ay_g', 'az_g', 'rot_alpha', 'rot_beta', 'rot_gamma'];
const PER_AXIS = ['mean', 'std', 'range', 'absmean_c', 'jerk', 'cross_per_s', 'peak_c'];
const EXTRA = ['acc_mag_std', 'gyro_mag_mean', 'gyro_mag_std', 'gamma_dir', 'acc_xy_ratio', 'gyro_gamma_share'];
export const FEATURE_NAMES = [...AXES.flatMap((a) => PER_AXIS.map((f) => `${a}_${f}`)), ...EXTRA];

const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const std = (v, m = mean(v)) => Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);

// 평균을 뺀 신호가 +문턱과 −문턱 사이를 오간 횟수
function crossings(v, m, th) {
  let dir = 0;
  let n = 0;
  for (const x of v) {
    const d = x - m > th ? 1 : x - m < -th ? -1 : dir;
    if (d !== dir) { if (dir !== 0) n += 1; dir = d; }
  }
  return n;
}

// samples: 시간 순서의 샘플(녹화 CSV 열 이름). 돌려주는 값: FEATURE_NAMES 순서의 숫자 배열, 못 만들면 null
export function features(samples, cfg = FEATURE_CFG) {
  if (!samples || samples.length < cfg.minSamples) return null;
  const secs = Math.max(0.001, (samples[samples.length - 1].t_ms - samples[0].t_ms) / 1000);
  const col = {};
  for (const a of AXES) {
    col[a] = samples.map((s) => s[a]);
    if (col[a].some((x) => x == null || Number.isNaN(x))) return null;
  }
  const out = [];
  const stat = {};
  for (const a of AXES) {
    const v = col[a];
    const m = mean(v);
    const sd = std(v, m);
    let min = Infinity; let max = -Infinity; let absC = 0; let jerk = 0; let peak = 0;
    for (let i = 0; i < v.length; i++) {
      if (v[i] < min) min = v[i];
      if (v[i] > max) max = v[i];
      const c = Math.abs(v[i] - m);
      absC += c; if (c > peak) peak = c;
      if (i) jerk += Math.abs(v[i] - v[i - 1]);
    }
    const th = a.startsWith('rot') ? cfg.crossRot : cfg.crossAccel;
    stat[a] = { m, sd };
    out.push(m, sd, max - min, absC / v.length, jerk / secs, crossings(v, m, th) / secs, peak);
  }
  const accMag = samples.map((s) => Math.hypot(s.ax_g, s.ay_g, s.az_g));
  const gyroMag = samples.map((s) => Math.hypot(s.rot_alpha, s.rot_beta, s.rot_gamma));
  const gAbs = mean(col.rot_gamma.map(Math.abs));
  out.push(
    std(accMag),
    mean(gyroMag),
    std(gyroMag),
    gAbs > 1e-6 ? Math.abs(stat.rot_gamma.m) / gAbs : 0,                 // 한 방향으로만 돌면 1, 좌우로 흔들면 0
    stat.ax_g.sd / (stat.ax_g.sd + stat.ay_g.sd + 1e-6),                  // 앞뒤와 좌우 중 어느 쪽 흔들림이 큰가
    stat.rot_gamma.sd / (stat.rot_alpha.sd + stat.rot_beta.sd + stat.rot_gamma.sd + 1e-6),
  );
  return out;
}
