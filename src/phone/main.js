// 폰 = 두뇌 + 계기판. 게임 화면·캐릭터를 넣지 않는다.
// M1 연결 검증: 센서 + 카드 리더 + 화면 전송을 한 페이지에서 동시에 돌리고, 상태를 글자로 보여 준다.
// 센서 모듈과 블루투스 모듈은 서로를 모른다. 여기서만 둘을 묶는다.
import '../styles/base.css';
import { RFID } from './ble/rfid_module.js';
import { lookupCard } from './ble/cards.js';
import { startMotion, motionSupported } from './sensors/motion.js';
import { keepAwake } from './wakelock.js';
import { createTransport } from '../shared/transport/index.js';
import { makeState } from '../core/protocol.js';
import { CONFIG, roomFromUrl, transportFromUrl } from '../shared/config.js';
import { STATION_OF_CARD, STATION_NAME } from '../shared/stations.js';

const params = new URLSearchParams(location.search);
const sim = params.get('sim') === '1';
const room = roomFromUrl(location.search);
const txKind = transportFromUrl(location.search, import.meta.env.DEV);
const transport = createTransport({ kind: txKind, room, mqttUrl: CONFIG.mqttUrl, mqttReconnectMs: CONFIG.mqttReconnectMs });

const st = {
  tx: 'connecting',
  seq: 0, sent: 0,
  card: null, cardCount: 0,
  sample: null, sampleCount: 0, samplesThisSecond: 0, sensorHz: 0, sensor: 'off',
  ble: 'off', bleDrops: 0,
  awake: false,
  startedAt: Date.now(),
};
transport.onStatus((s) => { st.tx = s; });

document.getElementById('app').innerHTML = `
  <div class="percent">0%</div>
  <div class="slots"><div class="slot"></div><div class="slot"></div></div>
  <div class="setup">
    <button id="btn-sensor">센서 허용</button>
    <button id="btn-ble">카드 리더 연결</button>
    ${sim ? '<div class="simrow"><button data-sim="A1 3C 4E 07">카드 1</button><button data-sim="75 07 43 07">카드 2</button><button data-sim="D9 35 49 07">카드 3</button><button data-sim="00 11 22 33">모르는 카드</button></div>' : ''}
  </div>
  <dl class="status">
    <dt>센서</dt><dd id="s-sensor">꺼짐</dd>
    <dt>카드 리더</dt><dd id="s-ble">꺼짐</dd>
    <dt>마지막 카드</dt><dd id="s-card">없음</dd>
    <dt>화면 전송</dt><dd id="s-tx">-</dd>
    <dt>켜진 시간</dt><dd id="s-up">-</dd>
  </dl>
  <p class="note" id="s-msg"></p>
`;
const $ = (id) => document.getElementById(id);
const say = (text) => { $('s-msg').textContent = text; };

// ── 센서 (버튼 클릭 안에서만 허용 요청)
$('btn-sensor').addEventListener('click', async () => {
  try {
    await startMotion((sample) => {
      st.sample = sample; st.sampleCount += 1; st.samplesThisSecond += 1; st.sensor = 'on';
    });
    st.sensor = st.sensor === 'on' ? 'on' : 'waiting';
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
  if (state === 'disconnected') { st.bleDrops += 1; retryBle(); }
});

$('btn-ble').addEventListener('click', async () => {
  if (!RFID.supported) { say('이 브라우저는 블루투스를 못 써요 (안드로이드 크롬 + HTTPS)'); return; }
  try { await RFID.connect(); say(''); } catch (err) { say(`카드 리더 연결 실패: ${err.message}`); }
});

// 카드 대신 시작(sim): 실제 리더와 같은 길(onCard)로 들어간다
document.querySelectorAll('[data-sim]').forEach((b) => b.addEventListener('click', () => onCard(b.dataset.sim)));

// ── 화면 전송: 상태 전체를 일정 간격으로
setInterval(() => {
  st.seq += 1;
  if (st.tx === 'connected') st.sent += 1;
  transport.publish('state', makeState({
    seq: st.seq, t: Date.now(), card: st.card, motion: st.sample,
    link: { ble: st.ble, bleDrops: st.bleDrops, sensorHz: st.sensorHz },
  }));
}, 1000 / CONFIG.publishHz);

setInterval(() => { st.sensorHz = st.samplesThisSecond; st.samplesThisSecond = 0; }, 1000);

// ── 상태 글자
const f = (v) => (v == null ? '-' : v.toFixed(1));
const TX_TEXT = { connecting: '연결 중', connected: '연결됨', disconnected: '끊김, 다시 연결 중' };
const BLE_TEXT ={ off: '꺼짐', connected: '연결됨', disconnected: '끊김, 다시 연결 중' };
setInterval(() => {
  const s = st.sample;
  $('s-sensor').textContent = st.sensor === 'off' ? '꺼짐'
    : st.sensor === 'waiting' ? '허용됨, 값 기다리는 중'
    : `${st.sensorHz}Hz · 가속 ${f(s.ax_g)} ${f(s.ay_g)} ${f(s.az_g)} · 회전 ${f(s.rot_alpha)} ${f(s.rot_beta)} ${f(s.rot_gamma)}${st.awake ? '' : ' · 화면 켜 두기 안 됨'}`;
  $('s-ble').textContent = `${BLE_TEXT[st.ble] ?? st.ble}${st.bleDrops ? ` · 끊긴 횟수 ${st.bleDrops}` : ''}`;
  const c = st.card;
  $('s-card').textContent = !c ? '없음'
    : c.n ? `${c.n}번 ${STATION_NAME[STATION_OF_CARD[c.n]]} (${c.uid}) · ${c.count}번째`
    : `등록 안 된 카드 (${c.uid}) · ${c.count}번째`;
  $('s-tx').textContent = `${txKind} · ${TX_TEXT[st.tx] ?? st.tx} · 방 ${room} · ${st.sent}번 보냄`;
  const up = Math.floor((Date.now() - st.startedAt) / 1000);
  $('s-up').textContent = `${Math.floor(up / 60)}분 ${up % 60}초`;
}, CONFIG.phoneRenderMs);
