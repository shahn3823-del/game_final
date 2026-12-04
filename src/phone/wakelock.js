// 화면이 꺼지면 센서가 멈춘다. 켜 두고, 탭이 다시 보이면 다시 요청한다.
export async function keepAwake(onChange = () => {}) {
  if (!('wakeLock' in navigator)) { onChange(false); return; }
  const request = async () => {
    try {
      const lock = await navigator.wakeLock.request('screen');
      onChange(true);
      lock.addEventListener('release', () => onChange(false));
    } catch { onChange(false); }
  };
  await request();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') request();
  });
}
