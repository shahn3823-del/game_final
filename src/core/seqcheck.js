// "4동작 한 번에" 녹화 직후의 동작 확인: 구간마다 지시한 동작이 실제로 들어 있는지 대강 본다.
// 라벨은 시간으로만 붙으므로, 동작을 안 했거나 너무 작게 한 파일을 저장 전에 걸러 "다시 녹화"를 권하는 용도다.
// 모델 평가와는 무관하다(녹화 규칙의 일부). 화면·시계를 쓰지 않는다. 입력은 기기 차이를 맞춘 샘플(core/device.js).
//
// 기준값은 시작값이다(12/7 실제 녹화 1개와 게임 기준값에서 잡음). 바꾸면 docs/calibration_log.md 에 적는다.
import { seqPlan } from './recording.js';
import { createCounters } from './counters.js';

export const SEQCHECK = {
  pumpAxStd: 0.8,      // 영차영차: 앞뒤 가속(ax_g)의 흔들림이 이 이상(m/s²)
  pumpPerSec: 0.8,     // 영차영차: 초당 방향 전환이 이 이상(왕복 0.4회/초)
  danceRotDps: 40,     // 좌우: 회전 속도 크기의 평균이 이 이상(°/s). 게임 문지기의 spinMinDps 와 같은 값
  danceOneWay: 0.6,    // 좌우: 한 방향 비율이 이보다 크면 "한쪽으로만 돌았다"
  moveAccStd: 0.5,     // 그냥 이동: 가속 세 축의 흔들림이 이 이상이어야 "움직였다"(경고만)
  stillAccStd: 0.3,    // 가만히: 가속 세 축의 흔들림이 이 이하
  stillRotDps: 5,      // 가만히: 회전 속도 크기의 평균이 이 이하
  smallFactor: 0.5,    // "작고 어설프게" 파일은 영차·좌우의 세기 기준을 이만큼만 요구한다
  smallIntensity: '작고 어설프게',
};

const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const std = (v) => { const m = mean(v); return Math.sqrt(mean(v.map((x) => (x - m) ** 2))); };

// samples: 녹화한 샘플(시간 순서). n: 파일 번호. 돌려주는 값: { ok, items: [{ cls, ok, warn, text }] }
export function seqCheck(samples, n, cfg = SEQCHECK) {
  if (!samples?.length) return { ok: false, items: [] };
  const plan = seqPlan(n);
  const k = plan.intensity === cfg.smallIntensity ? cfg.smallFactor : 1;
  const t0 = samples[0].t_ms;
  const counters = createCounters();
  const counted = samples.map((s) => counters(s));
  const items = plan.segments.map((seg) => {
    const idx = [];
    samples.forEach((s, i) => { const t = s.t_ms - t0; if (t >= seg.labelFrom && t < seg.labelTo) idx.push(i); });
    const secs = (seg.labelTo - seg.labelFrom) / 1000;
    const col = (key) => idx.map((i) => samples[i][key] ?? 0);
    const axStd = std(col('ax_g'));
    const accStd = Math.hypot(axStd, std(col('ay_g')), std(col('az_g')));
    const rot = col('rot_gamma');
    const rotAbs = mean(rot.map(Math.abs));
    const oneWay = rotAbs > 1e-6 ? Math.abs(mean(rot)) / rotAbs : 0;
    const perSec = idx.reduce((a, i) => a + counted[i].pumps, 0) / secs;
    const out = { cls: seg.cls, ok: true, warn: false, text: '' };
    const bad = (text) => { out.ok = false; out.text = text; };
    if (!idx.length) bad('샘플이 없어요');
    else if (seg.cls === 'pump') {
      if (axStd < cfg.pumpAxStd * k) bad(`앞뒤 움직임이 작아요(${axStd.toFixed(2)} < ${(cfg.pumpAxStd * k).toFixed(2)}). 더 크게 밀고 당겨요`);
      else if (perSec < cfg.pumpPerSec * k) bad(`너무 느려요(초당 ${perSec.toFixed(1)}번 방향 전환). 1초에 한 번쯤 왕복해요`);
      else out.text = `앞뒤 ${axStd.toFixed(2)} · 초당 ${perSec.toFixed(1)}번`;
    } else if (seg.cls === 'dance') {
      if (rotAbs < cfg.danceRotDps * k) bad(`좌우로 돌리는 게 작아요(${rotAbs.toFixed(0)}°/s < ${(cfg.danceRotDps * k).toFixed(0)}°/s). 더 크게 왔다 갔다 해요`);
      else if (oneWay > cfg.danceOneWay) bad('한쪽으로만 돌았어요. 왼쪽·오른쪽을 번갈아 해요');
      else out.text = `회전 ${rotAbs.toFixed(0)}°/s`;
    } else if (seg.cls === 'still') {
      if (accStd > cfg.stillAccStd || rotAbs > cfg.stillRotDps) bad(`가만히 구간에 움직임이 있어요(흔들림 ${accStd.toFixed(2)}, 회전 ${rotAbs.toFixed(0)}°/s). 폰 고정을 확인하고 바퀴를 움직이지 않아요`);
      else out.text = `흔들림 ${accStd.toFixed(2)}`;
    } else if (seg.cls === 'move') {
      if (accStd < cfg.moveAccStd) { out.warn = true; out.text = `거의 안 움직였어요(흔들림 ${accStd.toFixed(2)}). 2~3m 이상 이동해요`; }
      else out.text = `흔들림 ${accStd.toFixed(2)}`;
    }
    return out;
  });
  return { ok: items.every((it) => it.ok), items };
}
