// 노트북 화면 = 그리기만. 폰이 보낸 게임 상태를 그대로 그린다. 진행을 스스로 계산하지 않는다.
// ?station=yeongcha|water|bus 는 그 전시만(다른 전시를 하는 동안엔 대기 화면), all 은 지금 하는 전시를 따라간다.
// ?debug=1 이면 받은 수·빠진 수·연결 상태를 글자로 보여 준다(조원용).
import '../styles/base.css';
import { preloadAll } from './assets.js';
import { fitStage } from './stage.js';
import { createScenes, viewFor } from './scenes.js';
import { createTransport } from '../shared/transport/index.js';
import { parseState } from '../core/protocol.js';
import { initial } from '../core/game.js';
import { CONFIG, roomFromUrl, transportFromUrl } from '../shared/config.js';
import { STATION_NAME } from '../shared/stations.js';

const params = new URLSearchParams(location.search);
const station = params.get('station') in STATION_NAME ? params.get('station') : 'all';
const debug = params.get('debug') === '1';
const room = roomFromUrl(location.search);

const stage = document.getElementById('stage');
fitStage(stage);
const view = createScenes(stage, { mode: 'screen' });

const corner = document.createElement('div');
corner.className = 'corner'; corner.hidden = true;
stage.appendChild(corner);
const dbg = document.createElement('div');
dbg.className = 'debugline'; dbg.hidden = !debug;
stage.appendChild(dbg);

// 소리는 화면을 한 번 눌러야 난다(브라우저 규칙)
let soundOn = false;
addEventListener('pointerdown', () => { view.sound.unlock(); soundOn = true; });
addEventListener('keydown', (e) => { view.sound.unlock(); soundOn = true; if (e.key === 'f') document.documentElement.requestFullscreen?.(); });

let game = initial();   // 폰이 연결되기 전에는 처음 상태(대기 화면)
let msgAt = 0;          // 마지막 메시지를 받은 때
let received = 0;
let lost = 0;
let lastSeq = null;
let link = null;
let tx = 'connecting';

const txKind = transportFromUrl(location.search, import.meta.env.DEV);
const transport = createTransport({ kind: txKind, room, mqttUrl: CONFIG.mqttUrl, mqttReconnectMs: CONFIG.mqttReconnectMs });
transport.onStatus((s) => { tx = s; });
transport.subscribe('state', (raw) => {
  const m = parseState(raw);
  if (!m) return;
  if (lastSeq !== null && m.seq > lastSeq + 1) lost += m.seq - lastSeq - 1;
  if (lastSeq !== null && m.seq < lastSeq) lost = 0; // 폰이 새로 켜짐
  lastSeq = m.seq; msgAt = performance.now(); received += 1;
  game = m.game; link = m.link;
});

const TX_TEXT = { connecting: '연결 중', connected: '연결됨', disconnected: '끊김, 다시 연결 중' };
function frame(now) {
  // 메시지는 초당 publishHz 번 온다. 그 사이의 길은 받은 속도로 이어 그린다(그리기만, 진행 계산이 아님)
  let g = game;
  const since = now - msgAt;
  if (msgAt && g.scene === 'yeongcha' && g.phase === 'play' && since < CONFIG.smoothMaxMs) {
    g = { ...g, y: { ...g.y, dist: g.y.dist + g.y.speed * since / 1000 } };
  }
  view.render(viewFor(station, g));

  const stale = msgAt && since > CONFIG.staleMs;
  const text = !msgAt ? '휠체어 폰을 기다리는 중' : stale ? '연결 확인 중' : !soundOn ? '화면을 한 번 누르면 소리가 나요' : '';
  corner.textContent = text; corner.hidden = !text;
  if (debug) {
    dbg.textContent = `${STATION_NAME[station]} · 전송 ${txKind} ${TX_TEXT[tx] ?? tx} · 방 ${room} · 받은 번호 ${lastSeq ?? '-'} · 받은 수 ${received} · 빠진 수 ${lost}`
      + (link ? ` · 카드 리더 ${link.ble} · 끊긴 횟수 ${link.bleDrops ?? 0} · 센서 ${link.sensorHz}Hz · 문 ${link.gate ?? '-'}` : '');
  }
  requestAnimationFrame(frame);
}
preloadAll().then(() => requestAnimationFrame(frame));
