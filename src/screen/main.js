// 노트북 화면 = 그리기만. 진행을 스스로 계산하지 않는다.
// M1: 폰이 보낸 상태를 글자로 보여 준다. 장면은 M3에서.
import '../styles/base.css';
import { preloadAll } from './assets.js';
import { fitStage } from './stage.js';
import { createTransport } from '../shared/transport/index.js';
import { parseState } from '../core/protocol.js';
import { CONFIG, roomFromUrl, transportFromUrl } from '../shared/config.js';
import { STATION_OF_CARD, STATION_NAME } from '../shared/stations.js';

const params = new URLSearchParams(location.search);
const station = params.get('station') in STATION_NAME ? params.get('station') : 'all';
const room = roomFromUrl(location.search);

const stage = document.getElementById('stage');
fitStage(stage);
stage.innerHTML = `
  <div class="center">
    <div class="title">${STATION_NAME[station]}</div>
    <div class="sub" id="m-card">카드를 기다리는 중</div>
    <div class="mono" id="m-motion">센서 값 없음</div>
    <div class="mono" id="m-link">폰 연결을 기다리는 중</div>
    <div class="mono" id="m-tx"></div>
    <div class="mono" id="m-assets">그림을 불러오는 중…</div>
  </div>
  <div class="corner" id="m-stale" hidden>연결 확인 중</div>
`;
const $ = (id) => document.getElementById(id);

preloadAll().then((list) => { $('m-assets').textContent = `그림 ${list.length}장 준비됨`; });

let lastAt = 0;
let received = 0;
let lost = 0;
let lastSeq = null;
const f = (v) => (v == null ? '-' : v.toFixed(1));

const txKind = transportFromUrl(location.search, import.meta.env.DEV);
const TX_TEXT = { connecting: '연결 중', connected: '연결됨', disconnected: '끊김, 다시 연결 중' };
const transport = createTransport({ kind: txKind, room, mqttUrl: CONFIG.mqttUrl, mqttReconnectMs: CONFIG.mqttReconnectMs });
transport.onStatus((s) => { $('m-tx').textContent = `전송 ${txKind} · ${TX_TEXT[s] ?? s} · 방 ${room}`; });
transport.subscribe('state', (raw) => {
  const s = parseState(raw);
  if (!s) return;
  if (lastSeq !== null && s.seq > lastSeq + 1) lost += s.seq - lastSeq - 1;
  lastSeq = s.seq; lastAt = Date.now(); received += 1;

  const c = s.card;
  $('m-card').textContent = !c ? '카드를 기다리는 중'
    : c.n ? `카드 ${c.n}번 · ${STATION_NAME[STATION_OF_CARD[c.n]]} · ${c.uid} · ${c.count}번째`
    : `등록 안 된 카드 · ${c.uid} · ${c.count}번째`;
  const m = s.motion;
  $('m-motion').textContent = !m ? '센서 값 없음'
    : `가속 ${f(m.ax_g)} ${f(m.ay_g)} ${f(m.az_g)} · 회전 ${f(m.rot_alpha)} ${f(m.rot_beta)} ${f(m.rot_gamma)} · ${s.link.sensorHz}Hz`;
  $('m-link').textContent = `받은 번호 ${s.seq} · 받은 수 ${received} · 빠진 수 ${lost} · 카드 리더 ${s.link.ble} · 끊긴 횟수 ${s.link.bleDrops ?? 0}`;
});

// 한동안 메시지가 없으면 구석에 작게 알리고 화면은 그대로 둔다
setInterval(() => {
  $('m-stale').hidden = !(lastAt && Date.now() - lastAt > CONFIG.staleMs);
}, 500);
