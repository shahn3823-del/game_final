// devicemotion 읽기. 값을 바꾸지 않고 그대로 넘긴다(중력 포함 가속도, rotationRate, event.timeStamp).
// 이름은 녹화 CSV 열과 같다. 블루투스 모듈(../ble/)을 부르지 않는다.
export function motionSupported() {
  return typeof DeviceMotionEvent !== 'undefined';
}

// 버튼 클릭 안에서 부른다. 돌려주는 함수를 부르면 멈춘다.
export async function startMotion(onSample) {
  if (!motionSupported()) throw new Error('이 브라우저에는 움직임 센서가 없어요');
  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    const r = await DeviceMotionEvent.requestPermission();
    if (r !== 'granted') throw new Error('센서 허용이 거절됐어요');
  }
  const handler = (e) => {
    const g = e.accelerationIncludingGravity, a = e.acceleration, r = e.rotationRate;
    onSample({
      t_ms: e.timeStamp,
      ax_g: g?.x ?? null, ay_g: g?.y ?? null, az_g: g?.z ?? null,
      ax: a?.x ?? null, ay: a?.y ?? null, az: a?.z ?? null,
      rot_alpha: r?.alpha ?? null, rot_beta: r?.beta ?? null, rot_gamma: r?.gamma ?? null,
      interval_ms: e.interval,
    });
  };
  window.addEventListener('devicemotion', handler);
  return () => window.removeEventListener('devicemotion', handler);
}
