// 거치 확인: 폰이 녹화·시연 자세(가로, 평평, 윗부분 왼쪽)로 놓였는지 센서 값으로 본다. 화면·시계를 쓰지 않는다.
// 자세가 다르면 축이 바뀌어 규칙과 모델이 모두 틀어진다(DEVICES_AND_TRAINING 6장). 녹화 전에 매번 확인한다.
// 들어오는 샘플은 기기 차이를 맞춘 것(core/device.js 의 normalizeSample)이어야 한다.
//
// 볼 수 있는 것과 없는 것:
//   - 평평한가: 가만히 있을 때의 중력 방향만으로 안다.
//   - 가로인가, 윗부분이 어느 쪽인가: 눕힌 폰은 중력만으로는 알 수 없다. 의자를 앞으로 한 번 밀어 보고
//     어느 축이 먼저, 어느 방향으로 튀는지로 본다.
//   - 수직축 회전이 rot_gamma 로 들어오는가: 오른쪽으로 돌아 보고 어느 회전 축이 가장 큰지로 본다.
import { COUNT } from './counters.js';

export const PLACE = {
  flatMaxDeg: 15,      // 이보다 많이 기울면 "평평하지 않음"
  looseMaxDeg: 45,     // 녹화 화면의 느슨한 확인(12/7 사용자 결정): 화면이 위를 보고 이 안으로만 누워 있으면 통과
  minHz: 45,           // 녹화 품질 기준과 같다
  testMs: 3000,        // 밀기·돌기 확인 1번의 길이
  baseMs: 400,         // 확인 시작 직후 이 시간의 평균을 "가만히 있을 때"로 본다
  pushMin: 0.6,        // 밀기: 이보다 작으면 "움직임이 작음"(m/s²)
  pushAxisRatio: 1.5,  // 밀기: 앞뒤 축이 좌우 축보다 이 배 이상 커야 가로로 인정
  turnMinDps: 25,      // 돌기: 평균 회전 속도가 이보다 작으면 "움직임이 작음"
  turnAxisShare: 0.6,  // 돌기: rot_gamma 가 세 회전 축 합의 이 비율 이상이어야 인정
  forwardAxis: 'ax_g', // 윗부분이 왼쪽일 때 앞 방향 = 폰의 +x (세기 COUNT.pumpAxis 와 같은 축)
  forwardSign: 1,      // 앞으로 밀기 시작할 때 forwardAxis 가 +로 튄다고 본다. 실제 폰에서 미확인
};

// 중력 방향으로 본 기울기(°). 평평하고 화면이 위면 0, 뒤집히면 180
export function tiltDeg(s) {
  const m = Math.hypot(s.ax_g ?? 0, s.ay_g ?? 0, s.az_g ?? 0);
  if (!(m > 0)) return null;
  return Math.acos(Math.max(-1, Math.min(1, (s.az_g ?? 0) / m))) * 180 / Math.PI;
}

// 지금 자세 한 줄: 평평한지, 어느 쪽으로 기울었는지(수평계 점의 자리, −1…1)
export function level(s, cfg = PLACE) {
  const tilt = tiltDeg(s);
  if (tilt == null) return { ok: false, tilt: null, x: 0, y: 0, text: '센서 값 없음' };
  const g = Math.hypot(s.ax_g, s.ay_g, s.az_g);
  const flipped = tilt > 90;
  const ok = tilt <= cfg.flatMaxDeg;
  return {
    ok, tilt, flipped, x: s.ax_g / g, y: s.ay_g / g,
    text: ok ? `평평 (${tilt.toFixed(0)}°)` : flipped ? '뒤집힘: 화면이 아래이거나 기기 종류가 틀림' : `기울었어요 (${tilt.toFixed(0)}°)`,
  };
}

// 앞으로 한 번 밀기(samples = 확인 시간 동안의 샘플). 어느 축이, 어느 방향으로 먼저 튀었나
export function checkPush(samples, cfg = PLACE) {
  if (samples.length < 10) return { ok: false, verdict: 'weak', text: '센서 값이 모자라요' };
  const t0 = samples[0].t_ms;
  const base = samples.filter((s) => s.t_ms - t0 <= cfg.baseMs);
  const mean = (k) => base.reduce((a, s) => a + (s[k] ?? 0), 0) / base.length;
  const bx = mean('ax_g'); const by = mean('ay_g');
  let peakX = 0; let peakY = 0; let firstSign = 0;
  for (const s of samples) {
    const x = (s.ax_g ?? 0) - bx; const y = (s.ay_g ?? 0) - by;
    if (Math.abs(x) > Math.abs(peakX)) peakX = x;
    if (Math.abs(y) > Math.abs(peakY)) peakY = y;
    const f = cfg.forwardAxis === 'ax_g' ? x : y;
    if (!firstSign && Math.abs(f) >= cfg.pushMin) firstSign = Math.sign(f);
  }
  const fwd = Math.abs(cfg.forwardAxis === 'ax_g' ? peakX : peakY);
  const side = Math.abs(cfg.forwardAxis === 'ax_g' ? peakY : peakX);
  const out = { peakX, peakY, firstSign };
  if (Math.max(fwd, side) < cfg.pushMin) return { ...out, ok: false, verdict: 'weak', text: '움직임이 작아요. 조금 더 세게 한 번 밀어 주세요' };
  if (fwd < side * cfg.pushAxisRatio) return { ...out, ok: false, verdict: 'sideways', text: '앞뒤가 아니라 좌우 축이 움직였어요. 폰이 세로로 놓였는지 보세요' };
  if (firstSign !== cfg.forwardSign) return { ...out, ok: false, verdict: 'reversed', text: '앞뒤가 반대로 읽혀요. 폰 윗부분이 오른쪽을 향했는지 보세요(왼쪽이 맞음)' };
  return { ...out, ok: true, verdict: 'ok', text: '가로 · 윗부분 왼쪽' };
}

// 오른쪽으로 돌기. 수직축 회전이 rot_gamma 로 들어오고 방향이 맞는가
export function checkTurn(samples, cfg = PLACE, count = COUNT) {
  if (samples.length < 10) return { ok: false, verdict: 'weak', text: '센서 값이 모자라요' };
  const abs = { rot_alpha: 0, rot_beta: 0, rot_gamma: 0 };
  let signed = 0;
  for (const s of samples) {
    for (const k of Object.keys(abs)) abs[k] += Math.abs(s[k] ?? 0);
    signed += s[count.rotAxis] ?? 0;
  }
  const n = samples.length;
  const total = abs.rot_alpha + abs.rot_beta + abs.rot_gamma;
  const share = total > 0 ? abs[count.rotAxis] / total : 0;
  const meanDps = abs[count.rotAxis] / n;
  const right = Math.sign(signed) * count.turnSign > 0;
  const out = { share, meanDps, right };
  if (total / n < cfg.turnMinDps) return { ...out, ok: false, verdict: 'weak', text: '움직임이 작아요. 오른쪽으로 반 바퀴쯤 돌아 주세요' };
  if (share < cfg.turnAxisShare) return { ...out, ok: false, verdict: 'axis', text: `회전이 ${count.rotAxis} 가 아닌 축으로 읽혀요. 폰이 평평한지 보세요` };
  if (!right) return { ...out, ok: false, verdict: 'reversed', text: '왼쪽으로 돈 것으로 읽혀요. 오른쪽으로 돌았다면 폰이 뒤집혔거나 방향 설정(COUNT.turnSign)이 반대예요' };
  return { ...out, ok: true, verdict: 'ok', text: `수직축 회전 = ${count.rotAxis}` };
}

// 녹화 한 파일 동안의 자세 요약(결과 화면에 보여 준다): 평균 기울기와 평평했던 비율
export function tiltSummary(samples, cfg = PLACE) {
  let sum = 0; let n = 0; let flat = 0;
  for (const s of samples) {
    const t = tiltDeg(s);
    if (t == null) continue;
    sum += t; n += 1; if (t <= cfg.flatMaxDeg) flat += 1;
  }
  return n ? { meanTilt: sum / n, flatRatio: flat / n } : { meanTilt: null, flatRatio: 0 };
}
