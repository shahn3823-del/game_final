// 기기마다 다른 센서 값의 방향·단위를 한 가지(안드로이드 크롬)로 맞춘다. 화면·시계를 쓰지 않는다.
// 센서 모듈(src/phone/sensors/motion.js)과 녹화 CSV 는 받은 값 그대로 둔다. 여기서는 복사본을 만들어
// 세기(counters)·특징(features)에 넣기 직전에만 맞춘다. 학습 쪽도 같은 함수를 부르면 폰과 어긋나지 않는다.
//
// 아는 차이(아이폰 Safari·크롬 = WebKit):
//   1) 가속도 6열(ax_g ay_g az_g ax ay az)의 부호가 안드로이드와 반대다.
//      평평하게 눕힌 폰(화면이 위)에서 az_g 가 안드로이드는 약 +9.8, 아이폰은 약 −9.8.
//   2) interval 을 초(0.0167)로 주는 버전이 있다. 안드로이드는 ms(16.7).
//   회전 속도(rot_*)는 양쪽 모두 °/s 이고 축도 같다고 보고 그대로 둔다.
// 실제 두 폰을 나란히 놓고 확인한 것은 아니다(docs/DEVICE_CHECKLIST.md 에 미확인으로 적음).

export const DEVICE = {
  ios: { accelSign: -1 },
  android: { accelSign: 1 },
  intervalIsSecondsBelow: 1,  // interval 이 이보다 작으면 초 단위로 보고 ms 로 바꾼다
  flatMinG: 5,                // 평평하게 눕혔다고 볼 |az_g| 평균의 최소값(m/s²)
};

const ACCEL = ['ax_g', 'ay_g', 'az_g', 'ax', 'ay', 'az'];

// 브라우저가 알려 주는 이름으로 기기 종류를 고른다. 아이패드는 맥이라고 알려 주므로 터치 수로 가린다
export function platformOf(userAgent = '', maxTouchPoints = 0) {
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'ios';
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return 'ios';
  return 'android';
}

// 녹화 파일처럼 기기 이름을 모를 때: 평평하게 눕힌 폰의 중력 방향으로 고른다. 눕히지 않았으면 'unknown'
export function platformFromSamples(samples, cfg = DEVICE) {
  let sum = 0; let n = 0;
  for (const s of samples) if (s.az_g != null && !Number.isNaN(s.az_g)) { sum += s.az_g; n += 1; }
  if (!n) return 'unknown';
  const m = sum / n;
  if (Math.abs(m) < cfg.flatMinG) return 'unknown';
  return m > 0 ? 'android' : 'ios';
}

// 샘플 하나를 안드로이드 기준으로 맞춘 복사본. 원본은 바꾸지 않는다. 모르는 기기면 그대로
export function normalizeSample(sample, platform, cfg = DEVICE) {
  const sign = cfg[platform]?.accelSign ?? 1;
  const out = { ...sample };
  if (sign !== 1) for (const k of ACCEL) if (out[k] != null) out[k] = sign * out[k];
  if (out.interval_ms != null && out.interval_ms > 0 && out.interval_ms < cfg.intervalIsSecondsBelow) out.interval_ms *= 1000;
  return out;
}

// 녹화 파일 하나(샘플 배열)를 통째로. 기기는 중력 방향으로 고른다
export function normalizeSamples(samples, platform = platformFromSamples(samples), cfg = DEVICE) {
  return samples.map((s) => normalizeSample(s, platform, cfg));
}
