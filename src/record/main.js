// 학습용 녹화 화면(조원용). 게임과 같은 센서 모듈로 읽어 확정된 CSV 형식으로 저장한다.
// 파일은 폰의 내려받기 폴더에 저장된다. 저장소에는 올리지 않는다(.gitignore 의 *.csv).
// 블루투스는 쓰지 않는다.
// CSV 에는 센서가 준 값을 그대로 적는다. 기기 차이를 맞춘 값(core/device.js)은 "거치 확인"에만 쓴다.
import '../styles/base.css';
import './record.css';
import { startMotion, motionSupported } from '../phone/sensors/motion.js';
import { keepAwake } from '../phone/wakelock.js';
import { RECORD, CLASSES, STYLES, PEOPLE, SEQ, seqPlan, fileName, cueAt, toCsv, qa } from '../core/recording.js';
import { platformOf, normalizeSample } from '../core/device.js';
import { PLACE, level, checkPush, checkTurn, tiltSummary } from '../core/placement.js';
import { putFile, allFiles, clearFiles } from './store.js';
import { parseSetup, setupHash, cleanUp, cleanNames, labelOf, DEFAULTS, mergeSetup } from './setup.js';

// 조 설정(자동 업로드 주소, 사람 이름): 설정 링크의 # 뒤에서 한 번 읽어 이 폰에 기억한다. 저장소에는 적지 않는다
const CFG_KEY = 'ddongbus:record:cfg2'; // cfg2: 기본값(6명)이 생기기 전에 5명짜리 링크로 저장된 설정은 버린다
const cfg = mergeSetup(DEFAULTS, JSON.parse(localStorage.getItem(CFG_KEY) || '{}'), parseSetup(location.hash));
const saveCfg = () => localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
if (location.hash) { saveCfg(); history.replaceState(null, '', location.pathname + location.search); }

const params = new URLSearchParams(location.search);
const platform = ['ios', 'android'].includes(params.get('device')) ? params.get('device') : platformOf(navigator.userAgent, navigator.maxTouchPoints);

const KEY = 'ddongbus:record';
const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
// v2(12/6): 기본 방식이 "5동작 한 번에"로 바뀌었다. 예전에 저장된 방식은 한 번 무시한다(개수는 그대로)
const pick = { place: saved.place ?? 'lab', person: saved.person ?? 'P1', cls: saved.cls ?? 'pump', style: 'seq' }; // 12/7 사용자 결정: 녹화는 "4동작 한 번에"만 한다(다른 방식은 화면에서 뺌)
if (!CLASSES.some((c) => c.id === pick.cls)) pick.cls = CLASSES[0].id; // 없어진 동작(spin)이 저장돼 있던 폰
const counts = saved.counts ?? {}; // "P1_pump_mix" · "P1_all_seq" → 저장한 개수
const persist = () => localStorage.setItem(KEY, JSON.stringify({ v: 2, ...pick, counts }));

const opts = (list, cur) => list.map((o) => `<option value="${o.id ?? o}"${(o.id ?? o) === cur ? ' selected' : ''}>${o.id ? `${o.id} · ${o.name}` : o}</option>`).join('');
const nameOf = (id) => CLASSES.find((c) => c.id === id).name;

document.getElementById('app').innerHTML = `
  <h1>학습용 녹화</h1>
  <details class="place" id="place" open>
    <summary>거치 확인 <b id="p-badge">확인 전</b></summary>
    <p class="how">폰은 <b>가로로 눕히고, 화면이 위, 카메라(폰 윗부분)가 오른쪽</b>. 모두 같은 방향으로 놓아요. 아래는 뒤집히지 않았는지만 봐요.</p>
    <div class="levelrow">
      <div class="level" id="p-level"><i id="p-dot"></i></div>
      <ul class="checks">
        <li id="c-flat"><b>화면이 위</b><span>센서 허용을 누르면 보여요</span></li>
        <li id="c-push" hidden><b>2 앞뒤</b><span>아직 안 함</span></li>
        <li id="c-turn" hidden><b>3 회전</b><span>아직 안 함</span></li>
      </ul>
    </div>
    <div class="simrow" hidden>
      <button id="btn-push" disabled>2 앞으로 한 번 밀기 (3초)</button>
      <button id="btn-turn" disabled>3 오른쪽으로 돌기 (3초)</button>
    </div>
    <p class="live" id="p-live"></p>
  </details>
  <div class="setup" id="form">
    <label>장소 <input id="f-place" value="${pick.place}" maxlength="12" autocomplete="off"></label>
    <label>사람 <select id="f-person"></select></label>
    <label hidden>방식 <select id="f-style">${opts(STYLES.filter((s) => s.seq), pick.style)}</select></label>
    <label id="l-cls">동작 <select id="f-cls">${opts(CLASSES, pick.cls)}</select></label>
    <p class="how" id="how"></p>
    <p class="file" id="file"></p>
    <button id="btn-sensor">센서 허용</button>
    <button id="btn-start" disabled>녹화 시작 (60초)</button>
  </div>
  <div class="run" id="run" hidden>
    <div class="step" id="step"></div>
    <div class="cue" id="cue"></div>
    <div class="left" id="left"></div>
    <div class="live" id="live"></div>
    <button id="btn-stop">그만 (버림)</button>
  </div>
  <div class="setup" id="done" hidden>
    <p class="result" id="result"></p>
    <button id="btn-save">저장</button>
    <button id="btn-drop">버리기</button>
  </div>
  <dl class="status">
    <dt>센서</dt><dd id="s-sensor">꺼짐</dd>
    <dt>저장한 파일</dt><dd id="s-count"></dd>
  </dl>
  <table class="tally" id="tally"></table>
  <div class="setup" id="box">
    <p class="how"><b>이 폰에 모인 녹화: <span id="b-count">0</span>개</b> · <span id="b-up"></span><br>저장할 때마다 여기에도 쌓여요.</p>
    <button id="btn-retry">안 올라간 것 다시 올리기</button>
    <button id="btn-share">드라이브로 보내기 (공유)</button>
    <button id="btn-again">전부 다시 내려받기</button>
    <button id="btn-clear">보낸 뒤 비우기</button>
    <p class="file" id="b-list"></p>
    <details class="place" id="cfg">
      <summary>조 설정 <b id="cfg-badge"></b></summary>
      <p class="how">한 사람이 넣고 [설정 링크 복사]로 조 채팅방에 올리면, 그 링크로 연 폰은 같은 설정이 돼요. 공개된 곳에는 올리지 마세요.</p>
      <label>이름(P1부터, 쉼표로) <input id="cfg-names" autocomplete="off" placeholder="예: 가나, 다라, 마바"></label>
      <label>자동 업로드 주소 <input id="cfg-up" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <button id="btn-cfg">설정 저장</button>
      <button id="btn-link">설정 링크 복사</button>
    </details>
  </div>
  <p class="note" id="msg"></p>
`;
const $ = (id) => document.getElementById(id);
const say = (t) => { $('msg').textContent = t; };

const st = {
  sensor: false, hz: 0, tick: 0, last: null, norm: null, awake: false, mode: 'idle', samples: [], startAt: 0, cueIndex: -1, n: 1,
  test: null, // 밀기·돌기 확인 중: { kind, until, samples }
  place: { flat: false, push: null, turn: null },
};

const isSeq = () => pick.style === 'seq';
const clsForName = () => (isSeq() ? SEQ.cls : pick.cls);
const key = () => `${pick.person}_${clsForName()}_${pick.style}`;
const nextN = () => (counts[key()] ?? 0) + 1;
const nextName = () => {
  const d = new Date();
  return (sim ? 'SIM_' : '') + fileName({ month: d.getMonth() + 1, day: d.getDate(), ...pick, cls: clsForName(), n: nextN() });
};

// 이름을 넣었으면 그 수만큼만 보인다. 파일 이름에는 P번호만 쓴다(이름을 데이터에 남기지 않는다)
const people = () => (cfg.names.length ? PEOPLE.slice(0, cfg.names.length) : PEOPLE);
function drawPeople() {
  if (!people().includes(pick.person)) pick.person = 'P1';
  $('f-person').innerHTML = people().map((p) => `<option value="${p}"${p === pick.person ? ' selected' : ''}>${labelOf(p, cfg.names)}</option>`).join('');
}

function drawForm() {
  const s = STYLES.find((x) => x.id === pick.style);
  $('l-cls').hidden = isSeq();
  if (isSeq()) {
    const plan = seqPlan(nextN());
    $('how').innerHTML = `한 번(60초)에 ${CLASSES.length}동작을 ${(SEQ.readyMs + SEQ.doMs) / 1000}초씩: 준비 ${SEQ.readyMs / 1000}초 → 동작 ${SEQ.doMs / 1000}초. 이번 파일은 <b>${plan.intensity}</b>.<br>순서: ${plan.order.map(nameOf).join(' → ')}<br>순서와 세기는 파일 번호로 정해져요(${CLASSES.length}번 녹화하면 모든 동작이 모든 자리에 한 번씩).`;
  } else {
    const c = CLASSES.find((x) => x.id === pick.cls);
    $('how').textContent = `${c.name}: ${c.how}. 방식: ${s.name}.`;
  }
  $('file').textContent = nextName();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  $('s-count').textContent = `${total}개 (이 폰에서)`;
  drawTally();
}
// 전체 현황표: 드라이브에 실제로 올라온 파일을 사람별로 센 것(모든 폰 합계). 못 받아 오면 이 폰에서 센 것을 보여 준다
let board = null; // { people: { P1: { ok, bad } }, at }
function drawTally() {
  // 숫자는 항상 드라이브에서 온다(12/7 사용자 결정). 이 폰에서 센 개수로 대신하지 않는다. 쓸 수 있는 파일만 센다
  const rows = people().map((p) => ({ p, ok: board?.people[p]?.ok })).sort((a, b) => (b.ok ?? 0) - (a.ok ?? 0));
  const head = boardState === 'loading' ? '전체 현황 · 드라이브에서 불러오는 중…'
    : board ? `전체 현황 (드라이브 기준 · ${new Date(board.at).toLocaleTimeString()})`
      : '전체 현황 · 드라이브에서 못 불러왔어요. ↻ 를 눌러요';
  $('tally').innerHTML = `<tr><th colspan="3">${head} <button id="btn-board" type="button">↻</button></th></tr>${rows.map((r, i) => `<tr><td>${board ? i + 1 : ''}</td><th>${labelOf(r.p, cfg.names)}</th><td><b>${r.ok == null ? (board ? '0개' : '–') : `${r.ok}개`}</b></td></tr>`).join('')}`;
  $('btn-board').addEventListener('click', loadBoard);
}
let boardState = 'idle';
async function loadBoard() {
  if (!cfg.up || boardState === 'loading') return;
  boardState = 'loading'; drawTally();
  try {
    const j = await (await fetch(cfg.up)).json();
    if (j.ok && j.people) board = { people: j.people, at: j.at ?? Date.now() };
  } catch { /* 표 머리에 못 불러왔다고 나온다 */ }
  boardState = 'idle'; drawTally();
}
[['f-place', 'place'], ['f-person', 'person'], ['f-cls', 'cls'], ['f-style', 'style']].forEach(([id, k]) => {
  $(id).addEventListener('change', () => { pick[k] = $(id).value; persist(); drawForm(); });
});

function show(mode) {
  st.mode = mode;
  $('form').hidden = mode !== 'idle';
  $('place').hidden = mode !== 'idle';
  $('run').hidden = mode !== 'countdown' && mode !== 'recording';
  $('done').hidden = mode !== 'done';
  $('box').hidden = mode !== 'idle';
}

// ── 센서 (버튼 클릭 안에서만 허용 요청). 게임과 같은 모듈
// ?sim=1: 센서가 없는 노트북에서 화면만 확인할 때. 가짜 값이고 파일 이름 앞에 SIM_ 이 붙어 학습에서 빠진다
const sim = params.get('sim') === '1';
async function startSim(onSample) {
  const t0 = performance.now();
  setInterval(() => {
    const t = performance.now();
    const w = Math.sin((t - t0) / 300);
    // 확인 버튼을 누른 동안에는 그 동작처럼(앞으로 밀기 = +x 로 튐, 오른쪽 돌기 = rot_gamma −)
    const push = st.test?.kind === 'push' && t - st.test.from > 600 ? 2 * Math.sin((t - st.test.from - 600) / 250) : 0;
    const turn = st.test?.kind === 'turn' ? -60 : 30 * w;
    onSample({ t_ms: t, ax_g: (st.test ? 0 : w) + push, ay_g: 0, az_g: 9.8, ax: w, ay: 0, az: 0, rot_alpha: 0, rot_beta: 0, rot_gamma: turn, interval_ms: 16 });
  }, 1000 / 60);
}

$('btn-sensor').addEventListener('click', async () => {
  try {
    await (sim ? startSim : startMotion)((sample) => {
      st.sensor = true; st.tick += 1; st.last = sample;
      st.norm = normalizeSample(sample, platform);
      if (st.mode === 'recording') st.samples.push(sample); // 파일에는 받은 값 그대로
      if (st.test) st.test.samples.push(st.norm);
    });
    keepAwake((on) => { st.awake = on; });
    $('btn-sensor').disabled = true;
    $('btn-start').disabled = false;
    $('btn-push').disabled = false;
    $('btn-turn').disabled = false;
    say('');
  } catch (err) { say(err.message); }
});
if (!sim && !motionSupported()) { $('btn-sensor').disabled = true; say('이 브라우저에는 움직임 센서가 없어요'); }
setInterval(() => { st.hz = st.tick; st.tick = 0; }, 1000);

// ── 소리(구간이 바뀔 때 짧게)
let audio = null;
function beep(f = 880, ms = 120) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(); const g = audio.createGain();
    o.frequency.value = f; g.gain.value = 0.15;
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + ms / 1000);
  } catch { /* 소리가 안 나도 녹화는 계속 */ }
}

// ── 거치 확인: 밀기·돌기는 버튼을 누른 뒤 testMs 동안의 값으로 판단한다
function startTest(kind) {
  if (!st.sensor) { say('센서 값이 아직 안 와요'); return; }
  const now = performance.now();
  st.test = { kind, from: now, until: now + PLACE.testMs, samples: [] };
  st.place[kind] = null;
  beep(660);
}
$('btn-push').addEventListener('click', () => startTest('push'));
$('btn-turn').addEventListener('click', () => startTest('turn'));

function mark(id, state, text) {
  const li = $(id);
  li.className = state; // '' | 'ok' | 'bad' | 'busy'
  li.querySelector('span').textContent = text;
}
function drawPlace(now) {
  if (st.test && now >= st.test.until) {
    const r = (st.test.kind === 'push' ? checkPush : checkTurn)(st.test.samples);
    st.place[st.test.kind] = r;
    beep(r.ok ? 1320 : 330, 200); navigator.vibrate?.(r.ok ? 80 : [80, 60, 80]);
    st.test = null;
  }
  if (st.norm) {
    // 12/7 사용자 결정: 느슨하게, 뒤집히지 않았는지만 본다(앞뒤·회전 확인과 Hz 기준은 화면에서 뺌)
    const loose = { ...PLACE, flatMaxDeg: PLACE.looseMaxDeg };
    const lv = level(st.norm, loose);
    st.place.flat = lv.ok;
    mark('c-flat', lv.ok ? 'ok' : 'bad', lv.ok ? `좋아요 (기울기 ${lv.tilt.toFixed(0)}°) · ${platform}` : `${lv.flipped ? '뒤집혔어요. 화면이 위로 오게 놓아요' : `너무 세워졌어요 (${lv.tilt.toFixed(0)}°). 눕혀 주세요`} · ${platform}`);
    // 수평계: 폰이 기운 쪽으로 점이 간다. 화면은 가로로 본다고 치고(윗부분 왼쪽) 폰의 +x 를 화면 위로 그린다
    const k = 46 / Math.sin(loose.flatMaxDeg * Math.PI / 180) / 2;
    const dx = Math.max(-46, Math.min(46, -(lv.y ?? 0) * k));
    const dy = Math.max(-46, Math.min(46, -(lv.x ?? 0) * k));
    $('p-dot').style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    $('p-level').classList.toggle('ok', lv.ok);
  }
  for (const kind of ['push', 'turn']) {
    const id = `c-${kind}`;
    if (st.test?.kind === kind) mark(id, 'busy', kind === 'push' ? `지금 앞으로 한 번 밀어요 … ${Math.ceil((st.test.until - now) / 1000)}` : `지금 오른쪽으로 돌아요 … ${Math.ceil((st.test.until - now) / 1000)}`);
    else if (st.place[kind]) mark(id, st.place[kind].ok ? 'ok' : 'bad', st.place[kind].text);
  }
  const all = Boolean(st.place.flat);
  $('p-badge').textContent = all ? '통과' : st.sensor ? '확인 중' : '확인 전';
  $('p-badge').className = all ? 'ok' : '';
  $('btn-push').disabled = !st.sensor || Boolean(st.test);
  $('btn-turn').disabled = !st.sensor || Boolean(st.test);
  const n = st.norm;
  $('p-live').textContent = n ? `맞춘 값 · 가속 ${f(n.ax_g)} ${f(n.ay_g)} ${f(n.az_g)} · 회전 ${f(n.rot_alpha)} ${f(n.rot_beta)} ${f(n.rot_gamma)}` : '';
  return all;
}

// ── 녹화
$('btn-start').addEventListener('click', () => {
  if (!st.sensor) { say('센서 값이 아직 안 와요. 폰을 조금 움직여 보세요'); return; }
  if (!st.place.flat && !confirm('폰이 뒤집혔거나 너무 세워져 있어요.\n화면이 위, 카메라가 오른쪽으로 눕혀 주세요. 그래도 녹화할까요?')) return;
  st.samples = []; st.cueIndex = -1; st.n = nextN(); st.startAt = performance.now() + RECORD.countdownMs;
  show('countdown'); beep(660);
});
$('btn-stop').addEventListener('click', () => { st.samples = []; show('idle'); say('버렸어요'); });

function finish() {
  show('done');
  beep(1320, 300); navigator.vibrate?.([200, 100, 200]);
  const r = qa(st.samples);
  const norm = st.samples.map((s) => normalizeSample(s, platform));
  const tilt = tiltSummary(norm);
  // 12/7 사용자 결정: 폰마다 값이 다르니 화면에서는 좋다/나쁘다를 말하지 않고 전부 저장하게 한다.
  // 품질 점검(센서 끊김, 동작 확인 core/seqcheck.js)은 학습 전에 tools 쪽에서 한다.
  const flatLine = tilt.meanTilt == null ? '' : `<br>자세: 평균 기울기 ${tilt.meanTilt.toFixed(0)}° · 평평했던 비율 ${(tilt.flatRatio * 100).toFixed(0)}%${tilt.meanTilt > 90 ? ' · <b>뒤집힘</b>' : ''}`;
  const seqLine = isSeq() ? `<br>순서: ${seqPlan(st.n).order.join(' → ')} · ${seqPlan(st.n).intensity}` : '';
  // 쓸 수 있는지만 바로 알려 준다(기준은 core/recording.js 의 RECORD, 느슨함). 못 쓰는 파일은 저장하지 않는다
  const verdict = r.ok
    ? '<div class="check good"><b>쓸 수 있어요 ✓ 저장하세요</b></div>'
    : `<div class="check bad"><b>못 쓰는 파일이에요 ✗ 다시 녹화해요</b><br>${r.reasons.join(' · ')}<br>녹화 중에는 화면을 켜 두고, 절전 모드를 끄고, 다른 앱으로 넘어가지 마세요.</div>`;
  $('result').innerHTML = `${verdict}녹화 끝: ${(r.durationMs / 1000).toFixed(1)}초 · ${r.n}샘플 · ${r.hz.toFixed(1)}Hz · 끊김 ${r.gaps}번(가장 긴 ${Math.round(r.maxGapMs)}ms)${flatLine}${seqLine}<br>동작을 틀렸거나 늦게 시작했으면 버리고 다시 해요(라벨은 시간으로만 붙어요).`;
  $('btn-save').disabled = !r.ok;
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ── 모인 녹화: 저장할 때마다 이 폰의 브라우저 안에도 넣어 두고, 한꺼번에 보내거나 다시 받는다
let box = []; // { name, text, savedAt }
const pending = () => box.filter((x) => x.up !== 'ok');
function drawBox() {
  $('b-count').textContent = box.length;
  $('b-up').textContent = cfg.up ? `드라이브에 올라간 것 ${box.length - pending().length}개` : '자동 업로드 꺼짐(아래 "조 설정")';
  $('b-list').textContent = box.map((x) => `${x.name}${x.up === 'ok' ? ' ✓' : x.up === 'fail' ? ' ✗' : ''}`).join(' · ');
  for (const id of ['btn-share', 'btn-again', 'btn-clear']) $(id).disabled = box.length === 0;
  $('btn-retry').hidden = !cfg.up;
  $('btn-retry').disabled = retrying || pending().length === 0;
  $('cfg-badge').textContent = `${cfg.names.length ? `이름 ${cfg.names.length}명` : '이름 없음'} · 자동 업로드 ${cfg.up ? '켜짐' : '꺼짐'}`;
}

// 자동 업로드: 조 설정의 Apps Script 주소로 CSV 한 개를 보낸다. 그 스크립트가 조 드라이브 폴더에 파일로 넣는다.
// 실패해도 파일은 이 폰에 남아 있어 다시 올릴 수 있다. 글자 그대로 보낸다(text/plain 이라 사전 요청이 없다)
async function upload(item) {
  if (!cfg.up) return false;
  try {
    const res = await fetch(cfg.up, { method: 'POST', body: JSON.stringify({ name: item.name, text: item.text }) });
    const j = await res.json();
    item.up = j.ok ? 'ok' : 'fail';
  } catch { item.up = 'fail'; }
  putFile(item).catch(() => {});
  drawBox();
  if (item.up === 'ok') loadBoard();
  return item.up === 'ok';
}
let retrying = false; // 올리는 중에 다시 누르면 같은 파일이 여러 번 올라간다(12/7 실제로 생김)
$('btn-retry').addEventListener('click', async () => {
  if (retrying) return;
  retrying = true;
  const list = pending();
  let ok = 0;
  try {
    for (const item of list) { say(`올리는 중 ${ok + 1} / ${list.length}`); if (await upload(item)) ok += 1; }
  } finally { retrying = false; drawBox(); }
  say(`${ok} / ${list.length}개 올라갔어요${ok < list.length ? '. 인터넷과 조 설정의 주소를 확인해요' : ''}`);
});

$('cfg-names').value = cfg.names.join(', ');
$('cfg-up').value = cfg.up;
$('btn-cfg').addEventListener('click', () => {
  const raw = $('cfg-up').value.trim();
  cfg.names = cleanNames($('cfg-names').value);
  cfg.up = cleanUp(raw);
  saveCfg(); drawPeople(); persist(); drawForm(); drawBox();
  say(raw && !cfg.up ? '업로드 주소는 https://script.google.com/macros/s/ 로 시작해야 해요' : '설정을 저장했어요');
});
$('btn-link').addEventListener('click', async () => {
  const link = `${location.origin}${location.pathname}${setupHash(cfg)}`;
  try { await navigator.clipboard.writeText(link); say('설정 링크를 복사했어요. 조 채팅방에만 올려요'); } catch { prompt('이 링크를 복사해요', link); }
});
allFiles().then((list) => { box = list; drawBox(); }).catch(() => { $('box').hidden = true; });
drawBox();

$('btn-share').addEventListener('click', async () => {
  const files = box.map((x) => new File([x.text], x.name, { type: 'text/csv' }));
  if (!navigator.canShare?.({ files })) { say('이 브라우저는 파일 공유가 안 돼요. [전부 다시 내려받기]를 쓰세요'); return; }
  try {
    await navigator.share({ files, title: `녹화 ${files.length}개` });
    say(`공유 창으로 ${files.length}개를 넘겼어요. 드라이브에 올라갔는지 확인한 뒤에 비우세요`);
  } catch (err) { if (err.name !== 'AbortError') say(`공유 실패: ${err.message}. [전부 다시 내려받기]를 쓰세요`); }
});
$('btn-again').addEventListener('click', () => {
  box.forEach((x, i) => setTimeout(() => download(x.name, x.text), i * 400)); // 한꺼번에 누르면 브라우저가 막는다
  say(`${box.length}개를 내려받는 중이에요("여러 파일 내려받기"를 물으면 허용)`);
});
$('btn-clear').addEventListener('click', async () => {
  if (!confirm(`이 폰에 모인 녹화 ${box.length}개를 지울까요?\n드라이브에 올라간 것을 확인한 뒤에만 지우세요. 되돌릴 수 없어요.`)) return;
  await clearFiles(); box = []; drawBox(); say('비웠어요(파일 번호는 이어서 올라가요)');
});

$('btn-save').addEventListener('click', () => {
  const name = nextName();
  const text = toCsv(st.samples);
  download(name, text);
  const item = { name, text, savedAt: Date.now() };
  box.push(item); drawBox();
  putFile(item).catch(() => say(`저장: ${name} (폰 안 보관은 실패. 내려받은 파일을 쓰세요)`));
  counts[key()] = (counts[key()] ?? 0) + 1;
  persist(); st.samples = []; show('idle'); drawForm();
  say(cfg.up ? `저장: ${name} · 드라이브에 올리는 중` : `저장: ${name}`);
  if (cfg.up) upload(item).then((ok) => say(ok ? `저장: ${name} · 드라이브에 올라갔어요 ✓` : `저장: ${name} · 드라이브 올리기 실패. 아래 [안 올라간 것 다시 올리기]`));
});
$('btn-drop').addEventListener('click', () => { st.samples = []; show('idle'); say('버렸어요'); });

// ── 화면 고치기
const f = (v) => (v == null ? '-' : v.toFixed(1));
function frame() {
  const now = performance.now();
  if (st.mode === 'idle') drawPlace(now);
  if (st.mode === 'countdown') {
    const left = st.startAt - now;
    $('step').textContent = isSeq() ? `처음: ${nameOf(seqPlan(st.n).order[0])} · ${seqPlan(st.n).intensity}` : '';
    $('cue').textContent = '준비';
    $('left').textContent = Math.max(1, Math.ceil(left / 1000));
    $('run').className = 'run ready';
    if (left <= 0) { st.mode = 'recording'; st.samples = []; beep(990, 200); navigator.vibrate?.(150); }
  } else if (st.mode === 'recording') {
    const elapsed = now - st.startAt;
    const cue = cueAt(pick.style, elapsed, st.n);
    if (cue.index !== st.cueIndex) {
      // seq: 준비 구간은 낮은 소리, 동작 시작은 높은 소리와 진동
      if (st.cueIndex >= 0 || isSeq()) { beep(cue.ready ? 520 : 880, cue.ready ? 120 : 200); navigator.vibrate?.(cue.ready ? 40 : 120); }
      st.cueIndex = cue.index;
    }
    $('cue').textContent = cue.text;
    if (isSeq()) {
      $('step').textContent = `${cue.step} / ${CLASSES.length} · ${seqPlan(st.n).intensity}`;
      $('left').textContent = Math.max(1, Math.ceil(cue.leftMs / 1000));
      $('run').className = cue.ready ? 'run ready' : 'run go';
    } else {
      $('step').textContent = '';
      $('left').textContent = Math.max(0, Math.ceil((RECORD.durationMs - elapsed) / 1000));
      $('run').className = 'run go';
    }
    if (elapsed >= RECORD.durationMs) finish();
  }
  const s = st.last;
  const line = !st.sensor ? ($('btn-sensor').disabled && motionSupported() ? '허용됨, 값 기다리는 중' : '꺼짐')
    : `${platform} · ${st.hz}Hz · 가속 ${f(s.ax_g)} ${f(s.ay_g)} ${f(s.az_g)} · 회전 ${f(s.rot_alpha)} ${f(s.rot_beta)} ${f(s.rot_gamma)}${st.awake ? '' : ' · 화면 켜 두기 안 됨'}`;
  $('s-sensor').textContent = line;
  const total = st.mode === 'recording' ? Math.max(0, Math.ceil((RECORD.durationMs - (now - st.startAt)) / 1000)) : 0;
  $('live').textContent = st.mode === 'recording' ? `${isSeq() ? `전체 ${total}초 남음 · ` : ''}${st.samples.length}샘플 · ${st.hz}Hz` : '';
  requestAnimationFrame(frame);
}

// 녹화 중에 화면이 가려지면 센서가 끊긴다
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' && (st.mode === 'recording' || st.mode === 'countdown')) {
    st.samples = []; show('idle'); say('화면이 가려져서 녹화를 버렸어요. 다시 해 주세요');
  }
});

drawPeople();
drawForm();
loadBoard();
requestAnimationFrame(frame);
