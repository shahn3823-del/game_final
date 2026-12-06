// 폰 = 두뇌 + 계기판. 게임 화면·캐릭터를 넣지 않는다(진행 %, 에너지 2칸, 진동뿐).
// 센서 → 세기(counters) → 문지기(gate) → 게임 상태(game) → 화면 전송. 카드(RFID)는 전시를 시작한다.
// 센서 모듈과 블루투스 모듈은 서로를 모른다. 여기서만 둘을 묶는다.
import '../styles/base.css';
import './phone.css';
import { ASSETS } from '../screen/assets.js';
import { RFID } from './ble/rfid_module.js';
import { lookupCard } from './ble/cards.js';
import { startMotion, motionSupported } from './sensors/motion.js';
import { keepAwake } from './wakelock.js';
import { createTransport } from '../shared/transport/index.js';
import { makeState } from '../core/protocol.js';
import { GAME, initial, reduce, percent, phoneSlots, energyCount, cueOf } from '../core/game.js';
import { createCounters } from '../core/counters.js';
import { platformOf, normalizeSample } from '../core/device.js';
import { GATE, createGate, LOG_COLUMNS, logRow } from '../core/gate.js';
import { features, FEATURE_NAMES, FEATURE_CFG } from '../core/features.js';
import { predict, checkModel } from '../core/forest.js';
import { CONFIG, roomFromUrl, transportFromUrl } from '../shared/config.js';
import { STATION_OF_CARD, STATION_NAME } from '../shared/stations.js';

const params = new URLSearchParams(location.search);
const sim = params.get('sim') === '1';
document.body.classList.toggle('flip', params.get('flip') === '1'); // 폰 윗부분을 오른쪽으로 거치했을 때
const room = roomFromUrl(location.search);
const txKind = transportFromUrl(location.search, import.meta.env.DEV);
const transport = createTransport({ kind: txKind, room, mqttUrl: CONFIG.mqttUrl, mqttReconnectMs: CONFIG.mqttReconnectMs });
const session = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);

const st = {
  tx: 'connecting', seq: 0, sent: 0,
  card: null, cardCount: 0,
  sample: null, samplesThisSecond: 0, sensorHz: 0, sensor: 'off', tOffset: null,
  ble: 'off', bleDrops: 0,
  awake: false, startedAt: Date.now(),
  judge: null, degBuzz: 0, aim: 0, flat: null,
  log: [],
};
// 기기 종류(아이폰과 갤럭시는 가속도 부호가 반대). ?device=ios|android 로 직접 고를 수 있다
const platform = ['ios', 'android'].includes(params.get('device')) ? params.get('device') : platformOf(navigator.userAgent, navigator.maxTouchPoints);
transport.onStatus((s) => { st.tx = s; });

let game = initial();
const dispatch = (ev) => { game = reduce(game, ev); };
const counters = createCounters();
// 모델(public/model/model.json, npm run train 이 만든다)이 있으면 문지기가 모델을 쓴다. 없으면 규칙만.
// ?gate=rule 이면 모델이 있어도 규칙만(시연 중 비상용). 추론은 이 폰에서만 한다.
const gateCfg = { ...GATE };
const gate = createGate(gateCfg);
let model = null;
let modelNote = '없음(규칙만)';
const recent = []; // 최근 windowMs 의 센서 샘플(모델 입력). 값은 그대로 둔다
if (params.get('gate') === 'rule') modelNote = '끔(?gate=rule)';
else {
  fetch(`${import.meta.env.BASE_URL}model/model.json`)
    .then((r) => (r.ok ? r.json() : null))
    .then((m) => {
      if (!m) return;
      const bad = checkModel(m, FEATURE_NAMES);
      if (bad) { modelNote = bad; return; }
      model = m; gateCfg.model = 'require';
      modelNote = `${m.classes.length}클래스 · ${String(m.meta?.trainedAt ?? '').slice(0, 10)}`;
    })
    .catch(() => {});
}

document.getElementById('app').innerHTML = `
  <div class="ring" id="ring"><b id="g-pct">0%</b></div>
  <div class="side">
    <div class="slots"><div class="slot"></div><div class="slot"></div></div>
    <p class="note" id="g-msg"></p>
    <div class="setup">
      <button id="btn-sensor">센서 허용</button>
      <button id="btn-ble">카드 리더 연결</button>
    </div>
  </div>
  <details class="staff"${sim ? ' open' : ''}>
    <summary>조원용</summary>
    <div class="simrow">
      <button data-card="1">카드 1 영차영차</button><button data-card="3">카드 3 물이퐁퐁</button>
      <button data-card="2">카드 2 똥버스</button><button id="btn-skip">비상 통과</button>
      <button id="btn-reset">처음으로</button><button id="btn-log">기록 내려받기</button>
      ${sim ? '<button id="sim-pump">(sim) 영차 1번</button><button id="sim-spin">(sim) 오른쪽 90°</button><button id="sim-spin-l">(sim) 왼쪽 90°</button>' : ''}
    </div>
    <dl class="status">
      <dt>센서</dt><dd id="s-sensor">꺼짐</dd>
      <dt>문지기</dt><dd id="s-gate">-</dd>
      <dt>카드 리더</dt><dd id="s-ble">꺼짐</dd>
      <dt>마지막 카드</dt><dd id="s-card">없음</dd>
      <dt>화면 전송</dt><dd id="s-tx">-</dd>
      <dt>켜진 시간</dt><dd id="s-up">-</dd>
    </dl>
  </details>
  <p class="note small" id="s-msg"></p>
`;
const $ = (id) => document.getElementById(id);
const say = (text) => { $('s-msg').textContent = text; };

// ── 센서 (버튼 클릭 안에서만 허용 요청)
function onSample(raw) {
  // 받은 값(raw)은 그대로 두고, 기기 차이를 맞춘 복사본으로 세고 판단한다(core/device.js)
  const sample = normalizeSample(raw, platform);
  st.sample = raw; st.samplesThisSecond += 1; st.sensor = 'on';
  st.flat = sample.az_g; // 가로로 평평하게 눕혔으면 맞춘 뒤 약 +9.8
  // 문지기는 폰 시계(performance.now)로 본다. 센서 시각과의 차이는 첫 샘플에서 한 번 잰다. 센서 값은 그대로
  if (st.tOffset == null) st.tOffset = performance.now() - sample.t_ms;
  const c = counters(sample);
  gate.observe(sample.t_ms + st.tOffset, c);
  recent.push(sample);
  while (recent.length && sample.t_ms - recent[0].t_ms > FEATURE_CFG.windowMs) recent.shift();
  // 동작이 읽힌 순간의 진동은 문지기와 무관하게 바로
  if (c.pumps) navigator.vibrate?.(30);
  st.aim += c.turn; // 물줄기 방향(오른쪽 +). 게임 시간마다 모아서 넣는다
  st.degBuzz += c.deg;
  if (st.degBuzz >= GAME.jetDeg) { st.degBuzz -= GAME.jetDeg; navigator.vibrate?.(30); }
}
$('btn-sensor').addEventListener('click', async () => {
  try {
    await startMotion(onSample);
    if (st.sensor !== 'on') st.sensor = 'waiting';
    keepAwake((on) => { st.awake = on; });
    $('btn-sensor').disabled = true;
  } catch (err) { say(err.message); }
});
if (!motionSupported()) $('btn-sensor').disabled = true;

// ── 카드 리더 (requestDevice 는 버튼 클릭 안에서만)
function onCard(uid) {
  st.cardCount += 1;
  st.card = { ...lookupCard(uid), count: st.cardCount };
  navigator.vibrate?.(60);
  if (st.card.n) dispatch({ type: 'card', n: st.card.n }); // 등록 안 된 카드는 조원용 표에만 보인다
}
RFID.onUid(onCard);

let retryTimer = null;
function retryBle() {
  if (retryTimer) return;
  retryTimer = setTimeout(async () => {
    retryTimer = null;
    try { await RFID.reconnect(); } catch { retryBle(); }
  }, CONFIG.bleRetryMs);
}
RFID.onState((state) => {
  st.ble = state;
  if (state === 'disconnected') { st.bleDrops += 1; retryBle(); } // 게임은 계속한다
});
$('btn-ble').addEventListener('click', async () => {
  if (!RFID.supported) { say('이 브라우저는 블루투스를 못 써요 (안드로이드 크롬 + HTTPS)'); return; }
  try { await RFID.connect(); say(''); $('btn-ble').disabled = true; } catch (err) { say(`카드 리더 연결 실패: ${err.message}`); }
});

// ── 조원용: 카드 대신 시작, 비상 통과, 처음으로, 기록
const CARD_UID = { 1: 'A1 3C 4E 07', 2: '75 07 43 07', 3: 'D9 35 49 07' };
document.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => onCard(CARD_UID[b.dataset.card])));
$('btn-skip').addEventListener('click', () => dispatch({ type: 'skip' }));
$('btn-reset').addEventListener('click', () => { if (confirm('처음으로 돌아갈까요?')) dispatch({ type: 'reset' }); });
$('btn-log').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([`${LOG_COLUMNS.join(',')}\n${st.log.join('\n')}\n`], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = `loop_log_${session}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});
// sim: 문지기를 거치지 않고 곧바로 인정한다(노트북에서 흐름만 볼 때)
$('sim-pump')?.addEventListener('click', () => dispatch({ type: 'pump' }));
$('sim-spin')?.addEventListener('click', () => { dispatch({ type: 'rotate', deg: 90 }); dispatch({ type: 'aim', deg: 90 }); });
$('sim-spin-l')?.addEventListener('click', () => { dispatch({ type: 'rotate', deg: 90 }); dispatch({ type: 'aim', deg: -90 }); });

// ── 판단: judgeMs 마다 문지기에 묻고, 인정된 만큼만 게임에 넣는다. 한 번에 loop_log 한 줄
setInterval(() => {
  const t0 = performance.now();
  const cue = cueOf(game);
  // 모델이 있으면 최근 2초로 추론한다. 샘플이 모자라 특징을 못 만들면 null → 문지기가 규칙으로 판단
  const x = model ? features(recent) : null;
  const j = gate.judge(t0, cue, x ? predict(model, x) : null);
  if (j.credited > 0) {
    if (cue === 'pump') for (let i = 0; i < j.credited; i++) dispatch({ type: 'pump' });
    else dispatch({ type: 'rotate', deg: j.credited });
  }
  st.judge = j;
  if (st.log.length < CONFIG.logMaxRows) {
    st.log.push(logRow({ t: Date.now() - st.startedAt, session, exhibit: game.scene, state: game.phase, j, progress: percent(game) / 100, procMs: performance.now() - t0, ble: st.ble }));
  }
}, GATE.judgeMs);

// ── 게임 시간
let lastTick = performance.now();
setInterval(() => {
  const now = performance.now();
  if (st.aim) { dispatch({ type: 'aim', deg: st.aim }); st.aim = 0; }
  dispatch({ type: 'tick', dt: Math.min(250, now - lastTick) });
  lastTick = now;
}, CONFIG.tickMs);

// ── 화면 전송: 게임 상태 전체를 일정 간격으로
setInterval(() => {
  st.seq += 1;
  if (st.tx === 'connected') st.sent += 1;
  transport.publish('state', makeState({
    seq: st.seq, t: Date.now(), game, card: st.card,
    link: { ble: st.ble, bleDrops: st.bleDrops, sensorHz: st.sensorHz, gate: st.judge?.open ? 'open' : 'closed' },
  }));
}, 1000 / CONFIG.publishHz);

setInterval(() => { st.sensorHz = st.samplesThisSecond; st.samplesThisSecond = 0; }, 1000);

// ── 계기판과 상태 글자
const f = (v) => (v == null ? '-' : v.toFixed(1));
const TX_TEXT = { connecting: '연결 중', connected: '연결됨', disconnected: '끊김, 다시 연결 중' };
const BLE_TEXT = { off: '꺼짐', connected: '연결됨', disconnected: '끊김, 다시 연결 중' };
const slotEls = document.querySelectorAll('.slot');
setInterval(() => {
  const pct = percent(game);
  $('g-pct').textContent = `${pct}%`;
  $('ring').style.setProperty('--p', pct);
  const slots = phoneSlots(game);
  slotEls.forEach((el, i) => {
    el.classList.toggle('on', slots[i]);
    el.style.backgroundImage = slots[i] ? `url(${ASSETS.common.energyOrb})` : '';
  });
  const goBus = energyCount(game) === 2 && game.delivered === 0 && game.phase !== 'deliver';
  document.body.classList.toggle('go', goBus);
  $('g-msg').textContent = goBus ? '똥버스에게 가자!' : game.scene === 'bus' ? '' : STATION_NAME[game.scene];

  const s = st.sample;
  $('s-sensor').textContent = st.sensor === 'off' ? '꺼짐'
    : st.sensor === 'waiting' ? '허용됨, 값 기다리는 중'
    : `${platform} · ${Math.abs(st.flat ?? 0) < 7 ? '눕히지 않음' : st.flat > 0 ? '평평' : '뒤집힘(기기 확인)'} · ${st.sensorHz}Hz · 가속${f(s.ax_g)} ${f(s.ay_g)} ${f(s.az_g)} · 회전 ${f(s.rot_alpha)} ${f(s.rot_beta)} ${f(s.rot_gamma)}${st.awake ? '' : ' · 화면 켜 두기 안 됨'}`;
  const j = st.judge;
  $('s-gate').textContent = !j ? '-' : `요청 ${j.cue ?? '없음'} · 규칙 ${j.ruleLabel} · ${j.open ? '열림' : '닫힘'}(${j.reason}) · 모델 ${modelNote}${j.modelLabel ? ` ${j.modelLabel} ${j.modelP.toFixed(2)}` : ''} · 기록 ${st.log.length}줄`;
  $('s-ble').textContent = `${BLE_TEXT[st.ble] ?? st.ble}${st.bleDrops ? ` · 끊긴 횟수 ${st.bleDrops}` : ''}`;
  const c = st.card;
  $('s-card').textContent = !c ? '없음'
    : c.n ? `${c.n}번 ${STATION_NAME[STATION_OF_CARD[c.n]]} (${c.uid}) · ${c.count}번째`
    : `등록 안 된 카드 (${c.uid}) · ${c.count}번째`;
  $('s-tx').textContent = `${txKind} · ${TX_TEXT[st.tx] ?? st.tx} · 방 ${room} · ${st.sent}번 보냄`;
  const up = Math.floor((Date.now() - st.startedAt) / 1000);
  $('s-up').textContent = `${Math.floor(up / 60)}분 ${up % 60}초`;
}, CONFIG.phoneRenderMs);
