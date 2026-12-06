// 터치 체험판: 카드 리더·휠체어 없이 한 화면에서 전체 흐름을 해 본다(디자인·재미·구조 확인용).
// 카드 찍기 = 위의 카드 버튼, 앞뒤 밀기 = 위아래로 쓸기, 회전 = 원 그리기, 앞으로 밀기 = 오른쪽으로 쓸기.
// 실제 판에서는 폰이 판단하고 노트북은 그리기만 한다. 여기서는 문지기 없이 터치를 곧바로 인정한다.
import '../styles/base.css';
import { preloadAll } from '../screen/assets.js';
import { fitStage, STAGE_W, STAGE_H } from '../screen/stage.js';
import { createScenes } from '../screen/scenes.js';
import { GAME, initial, reduce } from '../core/game.js';

// 터치용 기준값. ?fast=1 이면 짧은 판(장면만 빨리 훑어볼 때)
Object.assign(GAME, GAME.touch);
if (new URLSearchParams(location.search).get('fast') === '1') Object.assign(GAME, GAME.fast);

const stage = document.getElementById('stage');
fitStage(stage);
const view = createScenes(stage, { mode: 'play' });
const { sound } = view;

let s = initial();
const dispatch = (ev) => { s = reduce(s, ev); };

// ── 입력: 카드 버튼
view.all('[data-card]').forEach((b) => b.addEventListener('click', () => {
  sound.unlock(); sound.tap(); dispatch({ type: 'card', n: Number(b.dataset.card) });
}));
view.el('again').addEventListener('click', () => dispatch({ type: 'reset' }));

// ── 입력: 터치(무대 좌표로 바꿔서 본다)
const toStage = (e) => {
  const r = stage.getBoundingClientRect();
  return [(e.clientX - r.left) * STAGE_W / r.width, (e.clientY - r.top) * STAGE_H / r.height];
};
const TOUCH = { pumpStroke: 70, ringCenter: [960, 620], ringDead: 90, pushStroke: 350 };
let ptr = null;
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  sound.unlock();
  const [x, y] = toStage(e);
  ptr = { x, y, x0: x, dir: 0, run: 0, counted: false, pushed: false };
  stage.setPointerCapture?.(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  if (!ptr) return;
  const [x, y] = toStage(e);
  if (s.scene === 'yeongcha') {
    // 한 방향으로 pumpStroke 만큼 쓸면 영차 1번. 방향을 바꿔야 다음 1번
    const dy = y - ptr.y;
    const dir = Math.sign(dy);
    if (dir && dir !== ptr.dir) { ptr.dir = dir; ptr.run = 0; ptr.counted = false; }
    ptr.run += Math.abs(dy);
    if (!ptr.counted && ptr.run >= TOUCH.pumpStroke) { ptr.counted = true; dispatch({ type: 'pump' }); navigator.vibrate?.(30); }
  } else if (s.scene === 'water') {
    // 밭 가운데를 중심으로 손가락이 돈 각도
    const [cx, cy] = TOUCH.ringCenter;
    if (Math.hypot(x - cx, y - cy) > TOUCH.ringDead && Math.hypot(ptr.x - cx, ptr.y - cy) > TOUCH.ringDead) {
      let d = (Math.atan2(y - cy, x - cx) - Math.atan2(ptr.y - cy, ptr.x - cx)) * 180 / Math.PI;
      if (d > 180) d -= 360; if (d < -180) d += 360;
      dispatch({ type: 'rotate', deg: Math.abs(d) });
      dispatch({ type: 'aim', deg: d }); // 시계 방향(오른쪽으로 돌기)이 +. 물줄기가 손가락을 따라 돈다
    }
  } else if (s.scene === 'bus' && !ptr.pushed && x - ptr.x0 >= TOUCH.pushStroke) {
    ptr.pushed = true; dispatch({ type: 'push' });
  }
  ptr.x = x; ptr.y = y;
});
const lift = () => { ptr = null; };
stage.addEventListener('pointerup', lift);
stage.addEventListener('pointercancel', lift);

// ── 입력: 키보드(노트북에서 볼 때)
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  sound.unlock();
  if (['1', '2', '3'].includes(e.key)) dispatch({ type: 'card', n: Number(e.key) });
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') dispatch(s.scene === 'bus' ? { type: 'push' } : { type: 'pump' });
  else if (e.key === 'ArrowLeft') { dispatch({ type: 'rotate', deg: 45 }); dispatch({ type: 'aim', deg: -45 }); }
  else if (e.key === 'ArrowRight') {
    if (s.scene === 'bus') dispatch({ type: 'push' });
    else { dispatch({ type: 'rotate', deg: 45 }); dispatch({ type: 'aim', deg: 45 }); }
  }
});

// ── 돌리기
let last = performance.now();
function loop(now) {
  const dt = Math.min(250, now - last); last = now; // 탭이 가려졌다 돌아와도 한 번에 크게 뛰지 않게
  dispatch({ type: 'tick', dt });
  view.render(s);
  requestAnimationFrame(loop);
}
preloadAll().then(() => { view.render(s); requestAnimationFrame((t) => { last = t; loop(t); }); });
