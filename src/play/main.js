// 터치 체험판: 카드 리더·휠체어 없이 한 화면에서 전체 흐름을 해 본다(디자인·재미·구조 확인용).
// 카드 찍기 = 위의 카드 버튼, 앞뒤 밀기 = 위아래로 쓸기, 회전 = 원 그리기, 앞으로 밀기 = 오른쪽으로 쓸기.
// 실제 판에서는 폰이 판단하고 노트북은 그리기만 한다. 여기서는 그 둘을 한 화면에 겹쳐 놓았다.
import '../styles/base.css';
import './play.css';
import { ASSETS, preloadAll } from '../screen/assets.js';
import { fitStage, STAGE_W, STAGE_H } from '../screen/stage.js';
import { PLAY, initial, reduce, percent, phoneSlots, energyCount, remaining } from './game.js';
import { sound } from './sound.js';

// ?fast=1 이면 짧은 판(장면만 빨리 훑어볼 때)
if (new URLSearchParams(location.search).get('fast') === '1') Object.assign(PLAY, PLAY.fast);

const A = ASSETS;
const stage = document.getElementById('stage');
fitStage(stage);

const ICON = {
  ud: '<svg class="ud" viewBox="0 0 80 80"><path d="M40 6 60 30H48v20h12L40 74 20 50h12V30H20z" fill="#0F4A34"/></svg>',
  sp: '<svg class="sp" viewBox="0 0 80 80"><path d="M40 12a28 28 0 1 0 28 28" fill="none" stroke="#0F4A34" stroke-width="10" stroke-linecap="round"/><path d="M52 4 72 14 54 28z" fill="#0F4A34"/></svg>',
  rt: '<svg class="rt" viewBox="0 0 80 80"><path d="M6 30h38V14l30 26-30 26V50H6z" fill="#0F4A34"/></svg>',
  card: '<svg viewBox="0 0 80 80"><rect x="10" y="18" width="60" height="44" rx="8" fill="#0F4A34"/><circle cx="54" cy="40" r="10" fill="#FFD23F"/></svg>',
};

stage.innerHTML = `
  <div class="scene" id="sc-yeongcha" hidden>
    <img class="full" src="${A.yeongcha.bgSky}" alt="">
    <img id="y-tower" src="${A.yeongcha.towerFar}" alt="">
    <div id="world"></div>
    <div id="y-dash">
      <img src="${A.yeongcha.dashboard}" alt="">
      <div id="y-marker"></div>
      <div id="y-needle"></div><div id="y-hub"></div>
      <div id="y-energy"><span>이 차의 에너지</span><div class="cells"><b></b><b></b><b></b><b></b></div></div>
    </div>
    <div class="scene" id="y-arrive">
      <img class="full" src="${A.yeongcha.bgArrive}" alt="">
      <img id="y-near" src="${A.yeongcha.towerNear}" alt="">
      <img id="y-mini" src="${A.common.minibus}" alt="">
    </div>
  </div>

  <div class="scene" id="sc-water" hidden>
    <img class="full" src="${A.water.bgFarm}" alt="">
    <img class="full" src="${A.water.field}" alt="">
    <img id="w-basket" src="${A.water.basketEmpty}" alt="">
    <div id="w-crops"></div>
    <img id="w-jet" src="${A.water.waterJet}" alt="">
    <img id="w-hose" src="${A.water.hose}" alt="">
    <svg id="w-ring" viewBox="0 0 520 520"><circle cx="260" cy="260" r="230" fill="none" stroke="#FFFDF6" stroke-width="14" stroke-dasharray="40 34" stroke-linecap="round"/></svg>
    <div id="w-fly"></div>
  </div>

  <div class="scene" id="sc-bus">
    <img class="full" src="${A.bus.bgStation}" alt="">
    <div id="b-move">
      <img class="abs" id="b-lines" src="${A.bus.speedLines}" alt="">
      <img class="abs" id="b-bus" src="${A.common.bigbus}" alt="">
      <img class="abs" id="b-gauge" src="${A.bus.roofGaugeEmpty}" alt="">
      <img class="b-slot" style="left:1392px" src="${A.common.energyOrb}" alt="">
      <img class="b-slot" style="left:1488px" src="${A.common.energyOrb}" alt="">
    </div>
    <img class="b-orb gone" style="left:620px" src="${A.common.energyOrb}" alt="">
    <img class="b-orb gone" style="left:820px" src="${A.common.energyOrb}" alt="">
    <div id="b-bolts"></div>
    <img class="abs" id="b-sang" src="${A.sangsang.wave}" alt="">
    <div id="b-bubble"></div>
    <div id="b-end" hidden>
      <h2>오늘 모은 에너지 2개</h2>
      <div class="got">
        <div><img src="${A.common.energyOrb}" alt=""><span>영차영차 · 자동차</span></div>
        <div><img src="${A.common.energyOrb}" alt=""><span>물이퐁퐁 · 채소</span></div>
      </div>
      <h2>끝</h2>
      <button id="again">처음부터 다시</button>
    </div>
  </div>

  <div class="hud">
    <div class="gauge" id="gauge">
      <small>휠체어 폰</small>
      <div class="ring"><b id="g-pct">0%</b></div>
      <div class="slots"><i></i><i></i></div>
      <em id="g-msg"></em>
    </div>
    <div class="cards">
      <span>카드 찍기</span>
      <button data-card="1">1 영차영차</button>
      <button data-card="3">3 물이퐁퐁</button>
      <button data-card="2">2 똥버스</button>
    </div>
    <div class="guide" id="guide"></div>
    <div class="toast" id="toast"></div>
    <div class="won" id="won">
      <h2 id="won-title"></h2>
      <div class="plus"><img src="${A.common.energyOrb}" alt=""><span>에너지 1개 획득!</span></div>
      <p id="won-next"></p>
    </div>
  </div>
`;
const $ = (id) => document.getElementById(id);
const scenes = { yeongcha: $('sc-yeongcha'), water: $('sc-water'), bus: $('sc-bus') };

// ── 영차영차 3D 길과 건물 (docs/reference/drive_3d_demo 그대로)
const world = $('world');
const GY = 800;
const FAR = 6000;
const COLORS = ['#F2C66B', '#E8798B', '#8FCFCB', '#F3E3B0', '#C3A6DD', '#F2C66B', '#8FD1C5', '#EE9C8A'];
const add = (cls, css) => { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, css || {}); world.appendChild(d); return d; };
add('plane'); add('road'); add('centerline');
const dashes = [];
for (let k = 0; k < 14; k++) for (const x of [560, 1340]) dashes.push({ el: add('dash', { left: `${x}px` }), z: k * 450 });
const blds = [];
for (let i = 0; i < 10; i++) for (const side of [-1, 1]) {
  const h = 380 + ((i * 37 + (side > 0 ? 90 : 0)) % 5) * 80;
  const len = 520;
  const el = add('fac', { width: `${len}px`, height: `${h}px`, background: COLORS[(i + (side > 0 ? 3 : 0)) % COLORS.length] });
  const cols = Math.floor(len / 110);
  const rows = Math.floor((h - 60) / 110);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const w = document.createElement('i');
    Object.assign(w.style, { left: `${30 + c * 110}px`, top: `${40 + r * 110}px`, width: '62px', height: '58px' });
    el.appendChild(w);
  }
  const x = side < 0 ? 960 - 820 : 960 + 820;
  Object.assign(el.style, { left: `${side < 0 ? x : x - len}px`, top: `${GY - h}px`, transformOrigin: side < 0 ? '0 100%' : '100% 100%' });
  blds.push({ el, side, z: i * 600 });
}
function drawRoad(off) {
  for (const b of blds) {
    let z = (b.z - off) % FAR; if (z < -700) z += FAR;
    b.el.style.transform = `translateZ(${-z}px) rotateY(${b.side < 0 ? 90 : -90}deg)`;
  }
  for (const d of dashes) {
    let z = (d.z - off) % 6300; if (z < -300) z += 6300;
    d.el.style.transform = `rotateX(-90deg) translateY(${z}px) translateZ(1px)`;
  }
}
// 계기판 지도 위의 길(dashboard.png 안 좌표를 무대 좌표로 옮김)
const MAP = [[385, 270], [455, 205], [530, 228], [605, 140]].map(([x, y]) => [210 + x * 0.78125, 768 + y * 0.78125]);
function mapPoint(p) {
  const lens = MAP.slice(1).map((b, i) => Math.hypot(b[0] - MAP[i][0], b[1] - MAP[i][1]));
  let d = p * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const t = Math.min(1, d / lens[i]);
      return [MAP[i][0] + (MAP[i + 1][0] - MAP[i][0]) * t, MAP[i][1] + (MAP[i + 1][1] - MAP[i][1]) * t];
    }
    d -= lens[i];
  }
  return MAP[0];
}

// ── 물이퐁퐁 작물 45포기 (ASSETS 3장 식 그대로)
const crops = [];
const ROWS = [['corn', (t) => 760 - 460 * t], ['cabbage', () => 960], ['flower', (t) => 1160 + 460 * t]];
for (let r = 0; r < 5; r++) {
  const u = (r + 1) / 5.6;
  const y = 470 + 530 * u * u;
  const s = 0.25 + 0.9 * u * u;
  for (const [kind, cx] of ROWS) for (let k = -1; k <= 1; k++) {
    const el = document.createElement('img');
    el.className = 'crop'; el.alt = '';
    Object.assign(el.style, { left: `${cx(u * u) + k * 130 * s}px`, top: `${y}px`, width: `${300 * s}px`, zIndex: r });
    $('w-crops').appendChild(el);
    crops.push({ el, kind, x: cx(u * u) + k * 130 * s, y, s, r });
  }
}
let cropStage = -1;
function drawCrops(p) {
  const st = p < 1 / 3 ? 0 : p < 2 / 3 ? 1 : 2;
  if (st === cropStage) return;
  const grew = cropStage >= 0 && st > cropStage;
  cropStage = st;
  for (const c of crops) {
    c.el.src = A.water.crops[c.kind][st];
    if (grew) { c.el.classList.remove('pop'); void c.el.offsetWidth; c.el.classList.add('pop'); }
  }
  if (grew) sound.grow();
}
function harvest() {
  const picks = crops.filter((c) => c.r >= 2 && c.kind !== 'flower').filter((_c, i) => i % 2 === 0).slice(0, 6);
  picks.forEach((c, i) => {
    const el = document.createElement('img');
    el.className = 'fly'; el.alt = '';
    el.src = c.kind === 'corn' ? A.water.flyCorn : A.water.flyCabbage;
    $('w-fly').appendChild(el);
    const x0 = c.x; const y0 = c.y - 120 * c.s;
    el.animate([
      { left: `${x0}px`, top: `${y0}px`, rotate: '0deg', scale: 1 },
      { left: `${(x0 + 960) / 2}px`, top: '90px', rotate: '200deg', scale: 0.9, offset: 0.55 },
      { left: '960px', top: '230px', rotate: '360deg', scale: 0.5 },
    ], { duration: 800, delay: i * 200, easing: 'ease-in-out', fill: 'both' }).onfinish = () => { el.remove(); sound.pop(); };
  });
  setTimeout(() => { $('w-basket').src = A.water.basketFull; }, 800 + picks.length * 200);
}

// ── 똥버스 번개
const SLOT_X = [1392, 1488];
const ORB_X = [620, 820];
function flyBolt(i) {
  const el = document.createElement('img');
  el.className = 'bolt'; el.alt = ''; el.src = A.common.bolt;
  $('b-bolts').appendChild(el);
  el.animate([
    { left: `${ORB_X[i]}px`, top: '465px', rotate: '-20deg' },
    { left: `${(ORB_X[i] + SLOT_X[i]) / 2}px`, top: '150px', rotate: '10deg', offset: 0.5 },
    { left: `${SLOT_X[i]}px`, top: '358px', rotate: '30deg' },
  ], { duration: PLAY.boltMs, easing: 'ease-in-out', fill: 'both' }).onfinish = () => el.remove();
  document.querySelectorAll('.b-orb')[i].classList.add('gone');
  sound.zap();
}

// ── 상태와 그리기
let s = initial();
let prev = null;
const dispatch = (ev) => { s = reduce(s, ev); };

const GUIDE = {
  wait: [ICON.card, '위의 카드를 눌러 전시로 가요'],
  yeongcha: [ICON.ud, '화면을 위아래로 쓱쓱 밀어요'],
  water: [ICON.sp, '손가락으로 빙글빙글 원을 그려요'],
  full: [ICON.rt, '오른쪽으로 쭉 밀어서 에너지를 전달해요'],
};
const POSE = {
  wait: ['wave', () => '에너지를 모아 와!'],
  need: ['point', () => `${SHORT[remaining(s)[0]]}${remaining(s).length > 1 ? '부터' : '도'} 가 볼까요?`],
  full: ['cheer', () => '와! 에너지 2개!'],
  deliver: ['watch', () => ''],
  depart: ['thanks', () => '고마워! 똥버스가 다시 달려요'],
  end: ['thanks', () => ''],
};
const SHORT = { yeongcha: '영차영차', water: '물이퐁퐁' };
const WON = { yeongcha: '남산타워에 도착!', water: '채소 바구니 완성!' };

function render() {
  const p = prev;
  const changed = !p || p.scene !== s.scene || p.phase !== s.phase;
  // 처음으로 돌아갔으면 밭과 바구니도 처음으로
  if (p && p.phase === 'end' && s.phase === 'wait') { $('w-basket').src = A.water.basketEmpty; cropStage = -1; }

  if (!p || p.scene !== s.scene) {
    Object.entries(scenes).forEach(([k, el]) => { el.hidden = k !== s.scene; });
  }

  // 영차영차
  if (s.scene === 'yeongcha') {
    drawRoad(s.y.dist);
    $('y-tower').style.height = `${250 + 270 * s.y.p}px`;
    $('y-needle').style.transform = `rotate(${-120 + 240 * (s.y.speed / PLAY.speedMax)}deg)`;
    const [mx, my] = mapPoint(s.y.p);
    Object.assign($('y-marker').style, { left: `${mx}px`, top: `${my}px` });
    document.querySelectorAll('#y-energy .cells b').forEach((b, i) => b.classList.toggle('on', s.y.p * 4 >= i + 1));
    if (p && s.y.pumps > p.y.pumps) {
      const d = $('y-dash'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
      sound.engine(s.y.speed / PLAY.speedMax);
      navigator.vibrate?.(30);
    }
    $('y-arrive').classList.toggle('on', s.phase === 'done');
  }

  // 물이퐁퐁
  if (s.scene === 'water') {
    drawCrops(s.w.p);
    if (p && s.w.jets > p.w.jets) {
      const j = $('w-jet'); j.classList.remove('on'); void j.offsetWidth; j.classList.add('on');
      sound.splash();
      navigator.vibrate?.(30);
    }
    $('w-ring').classList.toggle('on', s.phase === 'guide' || (s.phase === 'play' && s.hint));
    if (changed && s.phase === 'done') harvest();
  }

  // 똥버스
  if (s.scene === 'bus' && (changed || p.delivered !== s.delivered)) {
    const [pose, text] = POSE[s.phase];
    const sang = $('b-sang');
    if (!sang.src.endsWith(A.sangsang[pose])) sang.src = A.sangsang[pose];
    sang.className = `abs ${pose}`;
    const bubble = text();
    $('b-bubble').textContent = bubble;
    $('b-bubble').hidden = !bubble;
    sang.hidden = s.phase === 'end';
    const showOrbs = s.phase === 'full';
    if (changed && showOrbs) document.querySelectorAll('.b-orb').forEach((o) => o.classList.remove('gone'));
    if (changed && !showOrbs && s.phase !== 'deliver') document.querySelectorAll('.b-orb').forEach((o) => o.classList.add('gone'));
    if (changed && s.phase === 'full') sound.fanfare();
    if (changed && s.phase === 'deliver') flyBolt(0);
    if (p && s.delivered > p.delivered) {
      sound.ding();
      navigator.vibrate?.(40);
      if (s.delivered === 1 && s.phase === 'deliver') flyBolt(1);
    }
    document.querySelectorAll('.b-slot').forEach((el, i) => el.classList.toggle('on', s.delivered > i && s.delivered < 2));
    $('b-gauge').src = s.delivered >= 2 ? A.bus.roofGaugeFull : A.bus.roofGaugeEmpty;
    $('b-move').classList.toggle('go', s.phase === 'depart' || s.phase === 'end');
    if (changed && s.phase === 'depart') sound.horn();
    $('b-end').hidden = s.phase !== 'end';
  }

  // 전시 완료 카드
  if (changed) {
    const done = s.phase === 'done';
    $('won').classList.toggle('on', done);
    if (done) {
      $('won-title').textContent = WON[s.scene];
      $('won-next').textContent = energyCount(s) === 2 ? '똥버스에게 가자! (카드 2)' : `다음 전시로 가자! (${SHORT[remaining(s)[0]]})`;
      setTimeout(() => sound.fanfare(), 1600);
    }
  }

  // 안내 한 줄: 시작 때, 그리고 10초 동안 진행이 없을 때
  const key = s.scene === 'bus' ? s.phase : s.scene;
  const showGuide = GUIDE[key] && (s.phase === 'guide' || s.phase === 'wait' || s.phase === 'full' || (s.phase === 'play' && s.hint));
  const g = $('guide');
  if (showGuide && g.dataset.key !== key) { g.dataset.key = key; g.innerHTML = `${GUIDE[key][0]}<span>${GUIDE[key][1]}</span>`; }
  g.classList.toggle('on', Boolean(showGuide) && !s.toast);

  // 한 줄 알림
  if (!p || p.toastId !== s.toastId) { if (s.toast) { $('toast').textContent = s.toast; sound.nope(); } }
  $('toast').classList.toggle('on', Boolean(s.toast));

  // 휠체어 폰(계기판): %와 에너지 2칸만
  const pct = percent(s);
  $('g-pct').textContent = `${pct}%`;
  $('gauge').style.setProperty('--p', pct);
  const slots = phoneSlots(s);
  document.querySelectorAll('.gauge .slots i').forEach((el, i) => {
    el.classList.toggle('on', slots[i]);
    el.style.backgroundImage = slots[i] ? `url(${A.common.energyOrb})` : '';
  });
  const goBus = energyCount(s) === 2 && s.delivered === 0 && s.phase !== 'deliver';
  $('gauge').classList.toggle('go', goBus);
  $('g-msg').textContent = goBus ? '똥버스에게 가자!' : '';

  // 카드 버튼
  document.querySelectorAll('[data-card]').forEach((b) => {
    const st = { 1: 'yeongcha', 2: 'bus', 3: 'water' }[b.dataset.card];
    b.classList.toggle('here', s.scene === st);
    b.classList.toggle('done', Boolean(s.energy[st]));
    b.classList.toggle('next', st === 'bus' && goBus && s.scene !== 'bus');
  });

  prev = s;
}

// ── 입력: 카드 버튼
document.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => {
  sound.unlock(); sound.tap(); dispatch({ type: 'card', n: Number(b.dataset.card) });
}));
$('again').addEventListener('click', () => dispatch({ type: 'reset' }));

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
    if (!ptr.counted && ptr.run >= TOUCH.pumpStroke) { ptr.counted = true; dispatch({ type: 'pump' }); }
  } else if (s.scene === 'water') {
    // 밭 가운데를 중심으로 손가락이 돈 각도
    const [cx, cy] = TOUCH.ringCenter;
    if (Math.hypot(x - cx, y - cy) > TOUCH.ringDead && Math.hypot(ptr.x - cx, ptr.y - cy) > TOUCH.ringDead) {
      let d = (Math.atan2(y - cy, x - cx) - Math.atan2(ptr.y - cy, ptr.x - cx)) * 180 / Math.PI;
      if (d > 180) d -= 360; if (d < -180) d += 360;
      dispatch({ type: 'rotate', deg: Math.abs(d) });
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
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') dispatch({ type: 'pump' });
  else if (e.key === 'ArrowLeft') dispatch({ type: 'rotate', deg: 45 });
  else if (e.key === 'ArrowRight') dispatch(s.scene === 'bus' ? { type: 'push' } : { type: 'rotate', deg: 45 });
});

// ── 돌리기
let last = performance.now();
function loop(now) {
  const dt = Math.min(250, now - last); last = now; // 탭이 가려졌다 돌아와도 한 번에 크게 뛰지 않게
  dispatch({ type: 'tick', dt });
  render();
  requestAnimationFrame(loop);
}
preloadAll().then(() => { render(); requestAnimationFrame((t) => { last = t; loop(t); }); });
