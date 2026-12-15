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
import { makeState, parseState } from '../core/protocol.js';
import { GAME, initial, reduce, percent, phoneSlots, energyCount, cueOf } from '../core/game.js';
import { createCounters } from '../core/counters.js';
import { platformOf, normalizeSample } from '../core/device.js';
import { GATE, createGate, LOG_COLUMNS, logRow } from '../core/gate.js';
import { features, FEATURE_NAMES, FEATURE_CFG } from '../core/features.js';
import { predict, checkModel } from '../core/forest.js';
import { TRIALS, kindOf, trialSession, parseLog, trialStats } from '../core/trials.js';
import { CONFIG, roomFromUrl, transportFromUrl } from '../shared/config.js';
import { STATION_OF_CARD, STATION_NAME } from '../shared/stations.js';

const params = new URLSearchParams(location.search);
const sim = params.get('sim') === '1';
// ?demo=1: 촬영용 표시(인식 동작·확신·모델/규칙·지연·출력). 판단(gate)·특징·추론은 그대로, 보여 주기만 한다.
// 이때 진동·소리는 "문지기가 인정한 순간"에만 낸다(인정 전 센 것마다 울리는 진동은 끈다).
// ?fast=1: 짧은 판(영차 약 7번에 100%). 촬영 1분 안에 끝나게
// ?mirror=1: 노트북에서 여는 중계 화면. 폰(?demo=1)이 보낸 게이지·인식·판단·지연을 그대로 그리기만 한다(센서·추론·판단 없음).
const mirror = params.get('mirror') === '1';
const demo = params.get('demo') === '1' || mirror;
if (params.get('fast') === '1') Object.assign(GAME, GAME.fast);
document.body.classList.toggle('demo', demo);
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
  trial: null, trialsDone: 0, // 측정 모드: 지금 하는 시험 { n, kind, exhibit, person, session, startAt, from }
};
// 촬영용(?demo=1) 표시 상태. 판단에는 쓰지 않는다
const dm = { pumpT: null, degT: null, pred: null, inferMs: null, latMs: null, outAt: 0, outN: 0, outTotal: 0, audio: null };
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
    ${demo ? `<div class="demo" id="demo">
      <div class="d-top"><span id="d-clock">00:00.0</span><span id="d-src">-</span></div>
      <div class="d-label"><span id="d-label">-</span><b id="d-pct"></b></div>
      <div class="d-bars" id="d-bars"></div>
      <div class="d-gate" id="d-gate">-</div>
      <div class="d-lat"><span>움직임 → 출력 지연</span><b id="d-lat">-</b><small id="d-infer">-</small></div>
      <div class="d-out" id="d-out">출력 대기</div>
    </div>` : ''}
  </div>
  <details class="staff"${sim ? ' open' : ''}>
    <summary>조원용</summary>
    <div class="simrow">
      <button id="btn-sensor">센서 허용</button><button id="btn-ble">카드 리더 연결</button>
      <button data-card="1">카드 1 영차영차</button><button data-card="3">카드 3 물이퐁퐁</button>
      <button data-card="2">카드 2 똥버스</button><button id="btn-skip">비상 통과</button>
      <button id="btn-reset">처음으로</button><button id="btn-log">기록 내려받기</button>
      ${sim ? '<button id="sim-pump">(sim) 영차 1번</button><button id="sim-spin">(sim) 오른쪽 90°</button><button id="sim-spin-l">(sim) 왼쪽 90°</button>' : ''}
    </div>
    <div class="trial">
      <b>측정</b>
      <select id="t-kind">${TRIALS.kinds.map((k) => `<option value="${k.id}">${k.name}</option>`).join('')}</select>
      <select id="t-exhibit">${TRIALS.exhibits.map((e) => `<option value="${e}">${STATION_NAME[e]}</option>`).join('')}</select>
      <select id="t-person">${['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map((p) => `<option>${p}</option>`).join('')}</select>
      <button id="t-start">시험 시작</button><button id="t-end" disabled>시험 끝</button>
      <button id="btn-log-all">저장된 기록 전부</button>
      <p id="t-info">시험 시작을 누르면 처음으로 돌아가 고른 전시가 시작돼요. 신호(진동)와 함께 동작을 시작해요.</p>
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
  // 촬영용: 마지막으로 센 동작의 센서 시각(폰 시계 기준). 지연 = 이 시각 → 출력
  if (c.pumps) dm.pumpT = sample.t_ms + st.tOffset;
  if (c.deg) dm.degT = sample.t_ms + st.tOffset;
  // 동작이 읽힌 순간의 진동은 문지기와 무관하게 바로(촬영용 ?demo=1 에서는 인정된 순간에만 울린다)
  if (c.pumps && !demo) navigator.vibrate?.(30);
  st.aim += c.turn; // 물줄기 방향(오른쪽 +). 게임 시간마다 모아서 넣는다
  st.degBuzz += c.deg;
  if (st.degBuzz >= GAME.jetDeg) { st.degBuzz -= GAME.jetDeg; if (!demo) navigator.vibrate?.(30); }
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
const HEAD = LOG_COLUMNS.join(',');
function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
$('btn-log').addEventListener('click', () => download(`loop_log_${session}.csv`, `${HEAD}\n${st.log.join('\n')}\n`));

// 기록은 폰 안에도 30초마다 적어 둔다(60분 가동 중에 새로고침·꺼짐이 있어도 그때까지의 줄은 남게). 최근 logKeep 번의 실행만 둔다
const LOG_KEY = 'ddongbus:log:';
function saveLog() {
  try {
    localStorage.setItem(LOG_KEY + session, st.log.join('\n'));
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(LOG_KEY)).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - CONFIG.logKeep))) localStorage.removeItem(k);
  } catch { /* 자리가 모자라면 넘어간다. 화면의 기록은 그대로 있다 */ }
}
setInterval(saveLog, CONFIG.logSaveMs);
$('btn-log-all').addEventListener('click', () => {
  saveLog();
  const keys = Object.keys(localStorage).filter((k) => k.startsWith(LOG_KEY)).sort();
  download(`loop_log_all_${session}.csv`, `${HEAD}\n${keys.map((k) => localStorage.getItem(k)).filter(Boolean).join('\n')}\n`);
});

// ── 측정 모드(ACDT C5): 시험 종류·전시·사람을 고르고 시작·끝을 표시한다. 시험 중에는 loop_log 의 session 칸에 시험 표시가 붙는다
const TRIAL_N = 'ddongbus:trialN';
const CARD_OF = { yeongcha: 1, water: 3 };
function startTrial() {
  const kind = $('t-kind').value; const exhibit = $('t-exhibit').value; const person = $('t-person').value;
  const n = Number(localStorage.getItem(TRIAL_N) || 0) + 1;
  localStorage.setItem(TRIAL_N, String(n));
  // 매번 같은 처음 상태에서: 처음으로 → 고른 전시 시작(카드 대신)
  dispatch({ type: 'reset' });
  dispatch({ type: 'card', n: CARD_OF[exhibit] });
  st.trial = { n, kind, exhibit, person, session: trialSession(session, { n, kind, exhibit, person }), startAt: performance.now(), from: st.log.length };
  navigator.vibrate?.([200, 80, 200]);
  $('t-start').disabled = true; $('t-end').disabled = false;
}
function endTrial(why) {
  const t = st.trial;
  if (!t) return;
  st.trial = null; st.trialsDone += 1;
  navigator.vibrate?.(400);
  $('t-start').disabled = false; $('t-end').disabled = true;
  const rows = parseLog(`${HEAD}\n${st.log.slice(t.from).join('\n')}`);
  if (!rows.length) { $('t-info').textContent = `T${t.n} 기록이 없어요`; return; }
  const r = trialStats(rows);
  const sec = (ms) => (ms == null ? '-' : `${(ms / 1000).toFixed(1)}초`);
  const body = r.expect === 'complete'
    ? `${r.completed ? `완주 ${sec(r.completeMs)}` : `완주 못 함(${Math.round(r.finalProgress * 100)}%)`} · 첫 인정 ${sec(r.actual.firstCreditMs)} · 놓침 ${r.actual.missRate == null ? '-' : `${Math.round(r.actual.missRate * 100)}%`}`
    : `잘못 인정 ${r.actual.creditCycles}번(규칙만이면 ${r.rule.creditCycles}번) · ${sec(r.durationMs)} · 가동 ${Math.round(r.ratio * 100)}%`;
  $('t-info').textContent = `T${t.n} ${kindOf(t.kind).name} · ${STATION_NAME[t.exhibit]} · ${t.person} → ${body} (${why}) · 이번 실행 ${st.trialsDone}회`;
  saveLog();
}
$('t-start').addEventListener('click', startTrial);
$('t-end').addEventListener('click', () => endTrial('손으로 끝냄'));
// sim: 문지기를 거치지 않고 곧바로 인정한다(노트북에서 흐름만 볼 때)
$('sim-pump')?.addEventListener('click', () => dispatch({ type: 'pump' }));
$('sim-spin')?.addEventListener('click', () => { dispatch({ type: 'rotate', deg: 90 }); dispatch({ type: 'aim', deg: 90 }); });
$('sim-spin-l')?.addEventListener('click', () => { dispatch({ type: 'rotate', deg: 90 }); dispatch({ type: 'aim', deg: -90 }); });

// ── 판단: judgeMs 마다 문지기에 묻고, 인정된 만큼만 게임에 넣는다. 한 번에 loop_log 한 줄
setInterval(() => {
  if (mirror) return; // 중계 화면은 판단하지 않는다
  const t0 = performance.now();
  const cue = cueOf(game);
  // 모델이 있으면 최근 2초로 추론한다. 샘플이 모자라 특징을 못 만들면 null → 문지기가 규칙으로 판단
  const x = model ? features(recent) : null;
  const pred = x ? predict(model, x) : null;
  const tInfer = performance.now();
  const j = gate.judge(t0, cue, pred);
  if (j.credited > 0) {
    if (cue === 'pump') for (let i = 0; i < j.credited; i++) dispatch({ type: 'pump' });
    else dispatch({ type: 'rotate', deg: j.credited });
  }
  st.judge = j;
  if (demo) demoJudge(j, pred, tInfer - t0, cue);
  if (st.log.length < CONFIG.logMaxRows) {
    st.log.push(logRow({ t: Date.now() - st.startedAt, session: st.trial?.session ?? session, exhibit: game.scene, state: game.phase, j, progress: percent(game) / 100, procMs: performance.now() - t0, ble: st.ble }));
  }
  // 시험 끝: 완주 시험은 전시가 끝나거나 제한 시간이 지나면, 나머지는 정해진 시간이 지나면
  if (st.trial) {
    const k = kindOf(st.trial.kind);
    const elapsed = t0 - st.trial.startAt;
    if (k.expect === 'complete' && game.scene === st.trial.exhibit && game.phase === 'done') endTrial('완주');
    else if (elapsed >= (k.durationMs ?? k.maxMs)) endTrial(k.expect === 'complete' ? '제한 시간' : '시간 끝');
    else $('t-info').textContent = `T${st.trial.n} ${k.name} 진행 중 · ${Math.floor(elapsed / 1000)}초${k.durationMs ? ` / ${k.durationMs / 1000}초` : ''}`;
  }
}, GATE.judgeMs);

// ── 촬영용(?demo=1): 인정된 순간에만 진동 + 소리, 그리고 지연을 잰다. 판단은 위의 문지기 결과를 그대로 쓴다
const LABEL_KO = { pump: '영차영차 (앞뒤)', dance: '좌우 왔다갔다', move: '그냥 이동', still: '가만히' };
const SHORT_KO = { pump: '영차', dance: '좌우', move: '이동', still: '가만히' };
function beep() {
  const a = dm.audio;
  if (!a) return;
  const o = a.createOscillator(); const g = a.createGain();
  o.frequency.value = 880; g.gain.setValueAtTime(0.25, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.15);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.16);
}
if (demo) {
  // 소리는 사용자가 한 번 누른 뒤에만 낼 수 있다(센서 허용 버튼 등 아무 버튼)
  document.addEventListener('click', () => {
    try { dm.audio ??= new AudioContext(); dm.audio.resume(); } catch { /* 소리 없이 진동만 */ }
  });
}
function demoJudge(j, pred, inferMs, cue) {
  dm.pred = pred; dm.inferMs = pred ? inferMs : null;
  if (j.credited > 0) {
    navigator.vibrate?.(80);
    beep();
    const tOut = performance.now();
    const tIn = cue === 'pump' ? dm.pumpT : dm.degT;
    dm.latMs = tIn == null ? null : tOut - tIn;
    dm.outAt = tOut; dm.outN = cue === 'pump' ? j.credited : Math.round(j.credited);
    dm.outTotal += 1;
  }
}
const SRC_TEXT = {
  model: ['모델', '인정'], low_confidence: ['모델', '안 함'],
  rule: ['규칙', '인정'], rule_closed: ['규칙', '안 함'], no_model_rule: ['규칙(모델 없음)', '인정'], no_model_closed: ['규칙(모델 없음)', '안 함'],
  sensor_gap: ['-', '센서 끊김'], no_cue: ['-', '전시 시작 전'],
};
const DEMO_FLASH_MS = 600; // 출력 표시가 켜져 있는 시간(화면 표시만)
// 촬영용 표시에 쓰는 값 한 묶음. 폰은 이것을 그리고, 같은 것을 'demo' 토픽으로 보내 노트북 중계 화면(?mirror=1)도 똑같이 그린다
function demoSnapshot() {
  const p = dm.pred; const j = st.judge;
  return {
    el: (Date.now() - st.startedAt) / 1000,
    src: model ? `폰 안 랜덤포레스트 ${model.trees.length}그루` : `모델 ${modelNote}`,
    sensor: st.sensor,
    pred: p ? { label: p.label, p: p.p, probs: p.probs } : null,
    classes: model ? model.classes : [],
    judge: j ? { reason: j.reason, cue: j.cue ?? null, open: Boolean(j.open) } : null,
    inferMs: dm.inferMs, latMs: dm.latMs,
    fresh: performance.now() - dm.outAt < DEMO_FLASH_MS, outN: dm.outN, outTotal: dm.outTotal,
  };
}
const mv = { snap: null, at: 0 }; // 중계 화면이 마지막으로 받은 묶음
function renderDemo() {
  const d = mirror ? mv.snap : demoSnapshot();
  if (!d) { $('d-label').textContent = '폰 기다리는 중…'; return; }
  $('d-clock').textContent = `${String(Math.floor(d.el / 60)).padStart(2, '0')}:${(d.el % 60).toFixed(1).padStart(4, '0')}`;
  $('d-src').textContent = d.src;
  const p = d.pred;
  $('d-label').textContent = p ? (LABEL_KO[p.label] ?? p.label) : (d.sensor === 'on' ? '판단 중…' : '센서 허용 필요');
  $('d-pct').textContent = p ? `${Math.round(p.p * 100)}%` : '';
  $('d-bars').innerHTML = p ? d.classes.map((c, k) => `<i class="${c === p.label ? 'top' : ''}"><em style="width:${Math.round(p.probs[k] * 100)}%"></em><span>${SHORT_KO[c] ?? c}</span><u>${Math.round(p.probs[k] * 100)}</u></i>`).join('') : '';
  const j = d.judge;
  const [src, verdict] = j ? (SRC_TEXT[j.reason] ?? [j.reason, '']) : ['-', '-'];
  $('d-gate').textContent = j ? `${src} · ${j.cue === 'pump' ? '영차 기다림' : j.cue === 'spin' ? '좌우 기다림' : '요청 없음'} → ${verdict}` : '-';
  $('d-gate').className = j?.open ? 'd-gate ok' : 'd-gate';
  // 지연은 멀리서 찍어도 읽히게 초 단위 큰 숫자로(값은 그대로 dm.latMs)
  $('d-lat').textContent = d.latMs == null ? '-' : `${(d.latMs / 1000).toFixed(2)}초`;
  $('d-infer').textContent = `폰 안 추론 ${d.inferMs == null ? '-' : `${d.inferMs.toFixed(1)}ms`}`;
  $('d-out').textContent = d.fresh ? `▶ 진동 + 소리 + 게이지 +${d.outN}` : `출력 ${d.outTotal}번`;
  $('d-out').classList.toggle('on', d.fresh);
  document.body.classList.toggle('credit', d.fresh); // 인정된 순간 게이지 원 테두리도 번쩍
}
if (demo) setInterval(renderDemo, 100);
// 중계 화면: 폰이 보낸 게임 상태(게이지)와 촬영용 묶음을 받아 둔다. 값은 모두 폰에서 잰 것이고 여기서는 계산하지 않는다
if (mirror) {
  document.body.classList.add('mirror');
  transport.subscribe('state', (raw) => { const m = parseState(raw); if (m) game = m.game; });
  transport.subscribe('demo', (raw) => { if (raw && typeof raw === 'object') { mv.snap = raw; mv.at = performance.now(); } });
  setInterval(() => {
    const stale = !mv.at || performance.now() - mv.at > CONFIG.staleMs;
    say(`노트북 중계 화면 · 센서·추론·판단은 폰에서, 여기는 폰이 보낸 값을 그리기만 · 방 ${room} · ${stale ? '폰 연결 확인 중' : '폰에서 받는 중'}`);
  }, CONFIG.phoneRenderMs);
}

// ── 게임 시간
let lastTick = performance.now();
setInterval(() => {
  if (mirror) return; // 중계 화면은 게임을 진행하지 않는다
  const now = performance.now();
  if (st.aim) { dispatch({ type: 'aim', deg: st.aim }); st.aim = 0; }
  dispatch({ type: 'tick', dt: Math.min(250, now - lastTick) });
  lastTick = now;
}, CONFIG.tickMs);

// ── 화면 전송: 게임 상태 전체를 일정 간격으로
setInterval(() => {
  if (mirror) return; // 중계 화면은 받기만 한다
  if (demo) transport.publish('demo', demoSnapshot());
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
