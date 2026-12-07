// 장면 그리기. 게임 상태(src/core/game.js)를 받아 그대로 그린다. 진행을 스스로 계산하지 않는다.
// 노트북 화면(/screen/)과 터치 체험판(/play/)이 같이 쓴다. 자리는 docs/ASSETS.md 의 1920×1080 좌표.
import './scenes.css';
import { ASSETS } from './assets.js';
import { GAME, percent, phoneSlots, energyCount, remaining } from '../core/game.js';
import { sound } from './sound.js';

const A = ASSETS;

const ICON = {
  ud: '<svg class="ud" viewBox="0 0 80 80"><path d="M40 6 60 30H48v20h12L40 74 20 50h12V30H20z" fill="#0F4A34"/></svg>',
  sp: '<svg class="sp" viewBox="0 0 80 80"><path d="M40 12a28 28 0 1 0 28 28" fill="none" stroke="#0F4A34" stroke-width="10" stroke-linecap="round"/><path d="M52 4 72 14 54 28z" fill="#0F4A34"/></svg>',
  rt: '<svg class="rt" viewBox="0 0 80 80"><path d="M6 30h38V14l30 26-30 26V50H6z" fill="#0F4A34"/></svg>',
  lr: '<svg class="lr" viewBox="0 0 80 80"><path d="M4 40 26 20v12h28V20l22 20-22 20V48H26v12z" fill="#0F4A34"/></svg>',
  bolt: '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#FFD23F"/><path d="M46 12 22 46h14l-4 22 26-34H44z" fill="#0F4A34"/></svg>',
  card: '<svg viewBox="0 0 80 80"><rect x="10" y="18" width="60" height="44" rx="8" fill="#0F4A34"/><circle cx="54" cy="40" r="10" fill="#FFD23F"/></svg>',
};

// 안내 한 줄. 터치 체험판과 실제 판은 동작이 달라 문구가 다르다
const GUIDE_TEXT = {
  play: {
    wait: [ICON.card, '위의 카드를 눌러 전시로 가요'],
    yeongcha: [ICON.ud, '화면을 위아래로 쓱쓱 밀어요'],
    water: [ICON.sp, '손가락으로 빙글빙글 원을 그려요'],
    full: [ICON.rt, '오른쪽으로 쭉 밀어서 에너지를 전달해요'],
  },
  screen: {
    idle: [ICON.card, '카드를 찍으면 시작해요'],
    yeongcha: [ICON.ud, '앞뒤로 영차영차 밀고 당겨요'],
    water: [ICON.lr, '좌우로 왔다 갔다 해요'],
    ready: [ICON.card, '에너지 2개 완성! 똥버스 카드를 찍어 주세요'],
    full: [ICON.rt, '앞으로 쭉 밀어서 에너지를 전달해요'],
    deliver: [ICON.bolt, '똥버스에 에너지를 전달하는 중…'],
  },
};
const SHORT = { yeongcha: '영차영차', water: '물이퐁퐁' };
const WON = { yeongcha: '남산타워에 도착!', water: '채소 바구니 완성!' };

export { viewFor } from './scenes-view.js';

// mode: 'play' = 터치 체험판(카드 버튼과 폰 축소판을 함께 보여 줌), 'screen' = 노트북 화면
export function createScenes(stage, { mode = 'screen' } = {}) {
  const GUIDE = GUIDE_TEXT[mode];
  stage.classList.add(`mode-${mode}`);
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
      <svg id="w-jet" viewBox="0 0 1920 1080">
        <path id="w-jet-path" pathLength="1" fill="none" stroke="#A6D3EA" stroke-width="46" stroke-linecap="round"/>
        <g id="w-jet-drops" fill="#F6EEDC"><circle cx="-34" cy="-8" r="13"/><circle cx="-6" cy="34" r="17"/><circle cx="36" cy="10" r="15"/></g>
      </svg>
      <img id="w-hose" src="${A.water.hose}" alt="">
      ${mode === 'play'
        ? '<svg id="w-ring" viewBox="0 0 520 520"><circle cx="260" cy="260" r="230" fill="none" stroke="#FFFDF6" stroke-width="14" stroke-dasharray="40 34" stroke-linecap="round"/></svg>'
        : '<svg id="w-ring" class="lr" viewBox="0 0 520 520"><path d="M30 260 150 150v70h220v-70l120 110-120 110v-70H150v70z" fill="#FFFDF6"/></svg>'}
      <div id="w-fly"></div>
    </div>

    <div class="scene" id="sc-bus">
      <img class="full" src="${A.bus.bgStation}" alt="">
      <div id="b-move">
        <img class="abs" id="b-lines" src="${A.bus.speedLines}" alt="">
        <div id="b-body">
          <img class="abs" id="b-bus" src="${A.common.bigbus}" alt="">
          <img class="abs" id="b-gauge" src="${A.bus.roofGaugeEmpty}" alt="">
          <img class="b-slot" style="left:1384px" src="${A.common.energyOrb}" alt="">
          <img class="b-slot" style="left:1497px" src="${A.common.energyOrb}" alt="">
        </div>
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
        ${mode === 'play' ? '<button id="again">처음부터 다시</button>' : ''}
      </div>
    </div>

    <div class="hud">
      ${mode === 'play' ? `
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
      </div>` : `
      <div class="energy" id="energy"><i></i><i></i></div>`}
      <div class="guide" id="guide"></div>
      <div class="toast" id="toast"></div>
      <div class="won" id="won">
        <h2 id="won-title"></h2>
        <div class="plus"><img src="${A.common.energyOrb}" alt=""><span>에너지 1개 획득!</span></div>
        <p id="won-next"></p>
      </div>
    </div>
  `;
  const $ = (id) => stage.querySelector(`#${id}`);
  const all = (sel) => stage.querySelectorAll(sel);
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
  // 창문은 건물마다 요소를 수십 개 만들지 않고 벽의 바탕 무늬 한 장으로 그린다(층 수가 20배쯤 줄어든다)
  const WIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='110' height='110'><rect width='62' height='58' rx='4' fill='%23FFFDF6' fill-opacity='.9'/></svg>")`;
  for (let i = 0; i < 10; i++) for (const side of [-1, 1]) {
    const h = 380 + ((i * 37 + (side > 0 ? 90 : 0)) % 5) * 80;
    const len = 520;
    const el = add('fac', { width: `${len}px`, height: `${h}px`, background: COLORS[(i + (side > 0 ? 3 : 0)) % COLORS.length] });
    const cols = Math.floor(len / 110);
    const rows = Math.floor((h - 60) / 110);
    const w = document.createElement('i');
    Object.assign(w.style, { left: '30px', top: '40px', width: `${cols * 110}px`, height: `${rows * 110}px`, backgroundImage: WIN });
    el.appendChild(w);
    const x = side < 0 ? 960 - 820 : 960 + 820;
    Object.assign(el.style, { left: `${side < 0 ? x : x - len}px`, top: `${GY - h}px`, transformOrigin: side < 0 ? '0 100%' : '100% 100%' });
    blds.push({ el, side, z: i * 600, lap: null, zNow: 0 });
  }
  // 건물은 깊이 정렬이 안 되고 겹치는 순서대로 그려진다. 한 바퀴 돌아 멀리 다시 놓일 때마다 가까운 건물이 위에 오게
  // 순서를 다시 매긴다(안 하면 먼 건물이 가까운 건물 위에 그려져 깜빡이는 것처럼 보인다).
  const FADE = 900; // 멀리 다시 놓인 건물은 이 거리 동안 서서히 나타난다(갑자기 튀어나오지 않게)
  let roadOff = null;
  function drawRoad(off) {
    if (off === roadOff) return; // 서 있을 때는 아무것도 다시 그리지 않는다
    roadOff = off;
    let reorder = false;
    for (const b of blds) {
      const lap = Math.floor((b.z - off + 700) / FAR);
      const z = b.z - off - lap * FAR; // -700 … FAR-700
      if (lap !== b.lap) { b.lap = lap; reorder = true; }
      b.zNow = z;
      b.el.style.transform = `translateZ(${-z.toFixed(1)}px) rotateY(${b.side < 0 ? 90 : -90}deg)`;
      const fade = Math.min(1, (FAR - 700 - z) / FADE);
      if (fade !== b.fade) { b.fade = fade; b.el.style.opacity = fade.toFixed(2); }
    }
    if (reorder) for (const b of blds) b.el.style.zIndex = String(1 + Math.round((FAR - b.zNow) / 100));
    for (const d of dashes) {
      let z = (d.z - off) % 6300; if (z < -300) z += 6300;
      d.el.style.transform = `rotateX(-90deg) translateY(${z.toFixed(1)}px) translateZ(1px)`;
    }
  }
  const yEl = { tower: $('y-tower'), needle: $('y-needle'), marker: $('y-marker'), cells: all('#y-energy .cells b'), cellsOn: -1 };
  const lastPut = new WeakMap();
  function put(el, prop, value) {
    let m = lastPut.get(el);
    if (!m) { m = {}; lastPut.set(el, m); }
    if (m[prop] === value) return;
    m[prop] = value; el.style[prop] = value;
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
  // 양배추 그림은 상자를 꽉 채워서 같은 폭으로 놓으면 옆 포기와 겹쳐 한 덩어리가 된다. 그래서 양배추만 작게 놓는다
  const ROWS = [['corn', (t) => 760 - 460 * t, 1], ['cabbage', () => 960, 0.74], ['flower', (t) => 1160 + 460 * t, 1]];
  for (let r = 0; r < 5; r++) {
    const u = (r + 1) / 5.6;
    const y = 470 + 530 * u * u;
    const sc = 0.25 + 0.9 * u * u;
    for (const [kind, cx, size] of ROWS) for (let k = -1; k <= 1; k++) {
      const el = document.createElement('img');
      el.className = 'crop'; el.alt = '';
      Object.assign(el.style, { left: `${cx(u * u) + k * 130 * sc}px`, top: `${y}px`, width: `${300 * sc * size}px`, zIndex: r });
      $('w-crops').appendChild(el);
      crops.push({ el, kind, x: cx(u * u) + k * 130 * sc, y, s: sc, r });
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
    setTimeout(() => { if (cropStage === 2) $('w-basket').src = A.water.basketFull; }, 800 + picks.length * 200);
  }

  // ── 물줄기: 호스 꼭지에서 솟아 밭에 떨어진다. 떨어지는 자리가 꼭지 둘레를 돈다(위에서 본 원을 비스듬히 본 타원).
  // aim 0° = 왼쪽(water_jet.png 과 같은 모양), 오른쪽으로 돌면 왼쪽 → 먼 쪽 → 오른쪽 → 가까운 쪽
  const JET = { nozzle: [958, 762], top: 60, center: [958, 470], rx: 290, ry: 80, follow: 0.25 };
  const jet = $('w-jet');
  let jetOn = false;
  let aimShown = null;
  let aimDrawn = null;
  function drawJet(s) {
    const on = s.phase === 'play' && s.w.spray > 0;
    if (on !== jetOn) { jetOn = on; jet.classList.toggle('on', on); }
    const aim = s.w.aim ?? 0;
    // 메시지는 초당 10번 온다. 그 사이는 받은 방향 쪽으로 부드럽게 따라간다(그리기만)
    aimShown = aimShown == null || !on || Math.abs(aim - aimShown) < 0.2 ? aim : aimShown + (aim - aimShown) * JET.follow;
    if (aimShown === aimDrawn) return;
    aimDrawn = aimShown;
    const r = aimShown * Math.PI / 180;
    const x = JET.center[0] - JET.rx * Math.cos(r);
    const y = JET.center[1] - JET.ry * Math.sin(r);
    const [nx, ny] = JET.nozzle;
    $('w-jet-path').setAttribute('d', `M${nx} ${ny}C${nx} ${JET.top} ${x.toFixed(1)} ${(JET.top + y - JET.center[1]).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`);
    $('w-jet-drops').setAttribute('transform', `translate(${x.toFixed(1)} ${(y + 30).toFixed(1)})`);
  }

  // ── 똥버스 번개. 칸 자리는 roof_gauge_empty.png 의 점선 원 가운데(그림에서 잰 값: 폭의 31.3%·68.9%, 높이의 48.4%)
  const SLOT_X = [1384, 1497];
  const SLOT_Y = 356;
  const ORB_X = [620, 820];
  function flyBolt(i) {
    const el = document.createElement('img');
    el.className = 'bolt'; el.alt = ''; el.src = A.common.bolt;
    $('b-bolts').appendChild(el);
    el.animate([
      { left: `${ORB_X[i]}px`, top: '465px', rotate: '-20deg' },
      { left: `${(ORB_X[i] + SLOT_X[i]) / 2}px`, top: '150px', rotate: '10deg', offset: 0.5 },
      { left: `${SLOT_X[i]}px`, top: `${SLOT_Y}px`, rotate: '30deg' },
    ], { duration: GAME.boltMs, easing: 'ease-in-out', fill: 'both' }).onfinish = () => el.remove();
    all('.b-orb')[i].classList.add('gone');
    sound.zap();
  }

  const POSE = {
    wait: ['wave', () => '에너지를 모아 와!'],
    need: ['point', (s) => `${SHORT[remaining(s)[0]]}${remaining(s).length > 1 ? '부터' : '도'} 가 볼까요?`],
    ready: ['cheer', () => '와! 에너지 2개!'],
    full: ['cheer', () => '와! 에너지 2개!'],
    deliver: ['watch', () => ''],
    depart: ['thanks', () => '고마워! 똥버스가 다시 달려요'],
    end: ['thanks', () => ''],
  };

  let prev = null;

  function render(s) {
    const p = prev;
    const changed = !p || p.scene !== s.scene || p.phase !== s.phase;
    // 처음으로 돌아갔으면 밭과 바구니도 처음으로
    if (p && s.w.deg === 0 && p.w.deg > 0) { $('w-basket').src = A.water.basketEmpty; cropStage = -1; }

    if (!p || p.scene !== s.scene) {
      Object.entries(scenes).forEach(([k, el]) => { el.hidden = k !== s.scene; });
    }

    // 영차영차
    if (s.scene === 'yeongcha') {
      drawRoad(s.y.dist);
      // 값이 바뀐 것만 고친다(매 프레임 배치를 다시 계산하지 않게)
      put(yEl.tower, 'height', `${Math.round(250 + 270 * s.y.p)}px`);
      put(yEl.needle, 'transform', `rotate(${(-120 + 240 * Math.min(1, s.y.speed / GAME.speedMax)).toFixed(1)}deg)`);
      const [mx, my] = mapPoint(s.y.p);
      put(yEl.marker, 'transform', `translate(${mx.toFixed(1)}px, ${my.toFixed(1)}px)`);
      const cells = Math.min(4, Math.floor(s.y.p * 4));
      if (cells !== yEl.cellsOn) { yEl.cellsOn = cells; yEl.cells.forEach((b, i) => b.classList.toggle('on', cells >= i + 1)); }
      if (p && s.y.pumps > p.y.pumps) {
        const d = $('y-dash'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
        sound.engine(Math.min(1, s.y.speed / GAME.speedMax));
      }
      $('y-arrive').classList.toggle('on', s.phase === 'done');
    }

    // 물이퐁퐁
    if (s.scene === 'water') {
      drawCrops(s.w.p);
      drawJet(s);
      if (p && s.w.jets > p.w.jets) sound.splash();
      $('w-ring').classList.toggle('on', s.phase === 'guide' || (s.phase === 'play' && s.hint));
      if (changed && s.phase === 'done') {
        if (p && p.scene === 'water' && p.phase === 'play') harvest(); else $('w-basket').src = A.water.basketFull;
      }
    }

    // 똥버스
    if (s.scene === 'bus' && (changed || p.delivered !== s.delivered)) {
      const [pose, text] = POSE[s.phase] ?? POSE.wait;
      const sang = $('b-sang');
      if (!sang.src.endsWith(A.sangsang[pose])) sang.src = A.sangsang[pose];
      sang.className = `abs ${pose}`;
      const bubble = text(s);
      $('b-bubble').textContent = bubble;
      $('b-bubble').hidden = !bubble;
      sang.hidden = s.phase === 'end';
      const showOrbs = s.phase === 'full' || s.phase === 'ready';
      if (changed && showOrbs) all('.b-orb').forEach((o) => o.classList.remove('gone'));
      if (changed && !showOrbs && s.phase !== 'deliver') all('.b-orb').forEach((o) => o.classList.add('gone'));
      if (changed && showOrbs && !(p && (p.phase === 'full' || p.phase === 'ready') && p.scene === 'bus')) sound.fanfare();
      if (changed && s.phase === 'deliver') flyBolt(0);
      if (p && s.delivered > p.delivered) {
        sound.ding();
        if (s.delivered === 1 && s.phase === 'deliver') flyBolt(1);
      }
      all('.b-slot').forEach((el, i) => el.classList.toggle('on', s.delivered > i && s.delivered < 2));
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
        if (p) setTimeout(() => sound.fanfare(), 1600);
      }
    }

    // 안내 한 줄: 시작 때, 그리고 10초 동안 진행이 없을 때
    const key = s.scene === 'bus' || s.phase === 'idle' ? s.phase : s.scene;
    const showGuide = GUIDE[key] && (['guide', 'wait', 'full', 'idle', 'ready', 'deliver'].includes(s.phase) || (s.phase === 'play' && s.hint));
    const g = $('guide');
    if (showGuide && g.dataset.key !== key) { g.dataset.key = key; g.innerHTML = `${GUIDE[key][0]}<span>${GUIDE[key][1]}</span>`; }
    g.classList.toggle('on', Boolean(showGuide) && !s.toast);

    // 한 줄 알림
    if (p && p.toastId !== s.toastId && s.toast) sound.nope();
    if (s.toast) $('toast').textContent = s.toast;
    $('toast').classList.toggle('on', Boolean(s.toast));

    const slots = phoneSlots(s);
    const goBus = energyCount(s) === 2 && s.delivered === 0 && s.phase !== 'deliver';
    if (mode === 'play') {
      // 휠체어 폰(계기판) 축소판: %와 에너지 2칸만
      const pct = percent(s);
      $('g-pct').textContent = `${pct}%`;
      $('gauge').style.setProperty('--p', pct);
      all('.gauge .slots i').forEach((el, i) => {
        el.classList.toggle('on', slots[i]);
        el.style.backgroundImage = slots[i] ? `url(${A.common.energyOrb})` : '';
      });
      $('gauge').classList.toggle('go', goBus);
      $('g-msg').textContent = goBus ? '똥버스에게 가자!' : '';
      all('[data-card]').forEach((b) => {
        const st = { 1: 'yeongcha', 2: 'bus', 3: 'water' }[b.dataset.card];
        b.classList.toggle('here', s.scene === st);
        b.classList.toggle('done', Boolean(s.energy[st]));
        b.classList.toggle('next', st === 'bus' && goBus && s.scene !== 'bus');
      });
    } else {
      // 오른쪽 위 에너지 칸
      all('#energy i').forEach((el, i) => {
        el.classList.toggle('on', slots[i]);
        el.style.backgroundImage = slots[i] ? `url(${A.common.energyOrb})` : '';
      });
      $('energy').hidden = s.scene === 'bus' && s.phase === 'end';
    }

    prev = s;
  }

  return { render, sound, el: (id) => $(id), all };
}
