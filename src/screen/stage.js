// 무대는 1920×1080 고정 좌표. 창 크기에 맞춰 비율을 유지한 채 늘리거나 줄인다.
export const STAGE_W = 1920;
export const STAGE_H = 1080;

export function stageScale(winW, winH) {
  return Math.min(winW / STAGE_W, winH / STAGE_H);
}

export function fitStage(el, win = window) {
  const apply = () => el.style.setProperty('--stage-scale', stageScale(win.innerWidth, win.innerHeight));
  apply();
  win.addEventListener('resize', apply);
}
