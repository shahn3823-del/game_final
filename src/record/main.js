// 학습용 녹화 화면(조원용). 게임과 같은 센서 모듈로 읽어 확정된 CSV 형식으로 저장한다.
// 파일은 폰의 내려받기 폴더에 저장된다. 저장소에는 올리지 않는다(.gitignore 의 *.csv).
// 블루투스는 쓰지 않는다.
import '../styles/base.css';
import './record.css';
import { startMotion, motionSupported } from '../phone/sensors/motion.js';
import { keepAwake } from '../phone/wakelock.js';
import { RECORD, CLASSES, STYLES, PEOPLE, fileName, cueAt, toCsv, qa } from '../core/recording.js';

const KEY = 'ddongbus:record';
const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
const pick = { place: saved.place ?? 'lab', person: saved.person ?? 'P1', cls: saved.cls ?? 'pump', style: saved.style ?? 'mix' };
const counts = saved.counts ?? {}; // "P1_pump_mix" → 저장한 개수
const persist = () => localStorage.setItem(KEY, JSON.stringify({ ...pick, counts }));

const opts = (list, cur) => list.map((o) => `<option value="${o.id ?? o}"${(o.id ?? o) === cur ? ' selected' : ''}>${o.id ? `${o.id} · ${o.name}` : o}</option>`).join('');

document.getElementById('app').innerHTML = `
  <h1>학습용 녹화</h1>
  <div class="setup" id="form">
    <label>장소 <input id="f-place" value="${pick.place}" maxlength="12" autocomplete="off"></label>
    <label>사람 <select id="f-person">${opts(PEOPLE, pick.person)}</select></label>
    <label>동작 <select id="f-cls">${opts(CLASSES, pick.cls)}</select></label>
    <label>방식 <select id="f-style">${opts(STYLES, pick.style)}</select></label>
    <p class="how" id="how"></p>
    <p class="file" id="file"></p>
    <button id="btn-sensor">센서 허용</button>
    <button id="btn-start" disabled>녹화 시작 (60초)</button>
  </div>
  <div class="run" id="run" hidden>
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
  <p class="note" id="msg"></p>
`;
const $ = (id) => document.getElementById(id);
const say = (t) => { $('msg').textContent = t; };

const st = { sensor: false, hz: 0, tick: 0, last: null, awake: false, mode: 'idle', samples: [], startAt: 0, cueIndex: -1 };

const key = () => `${pick.person}_${pick.cls}_${pick.style}`;
const nextName = () => {
  const d = new Date();
  return (sim ? 'SIM_' : '') + fileName({ month: d.getMonth() + 1, day: d.getDate(), ...pick, n: (counts[key()] ?? 0) + 1 });
};

function drawForm() {
  const c = CLASSES.find((x) => x.id === pick.cls);
  const s = STYLES.find((x) => x.id === pick.style);
  $('how').textContent = `${c.name}: ${c.how}. 방식: ${s.name}.`;
  $('file').textContent = nextName();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  $('s-count').textContent = `${total}개 (이 폰 기준)`;
  $('tally').innerHTML = `<tr><th></th>${CLASSES.map((x) => `<th>${x.id}</th>`).join('')}</tr>${PEOPLE.map((p) => `<tr><th>${p}</th>${CLASSES.map((x) => {
    const mix = counts[`${p}_${x.id}_mix`] ?? 0;
    const onoff = counts[`${p}_${x.id}_onoff`] ?? 0;
    return `<td>${mix}${onoff ? `+${onoff}` : ''}</td>`;
  }).join('')}</tr>`).join('')}`;
}
[['f-place', 'place'], ['f-person', 'person'], ['f-cls', 'cls'], ['f-style', 'style']].forEach(([id, k]) => {
  $(id).addEventListener('change', () => { pick[k] = $(id).value; persist(); drawForm(); });
});

function show(mode) {
  st.mode = mode;
  $('form').hidden = mode !== 'idle';
  $('run').hidden = mode !== 'countdown' && mode !== 'recording';
  $('done').hidden = mode !== 'done';
}

// ── 센서 (버튼 클릭 안에서만 허용 요청). 게임과 같은 모듈
// ?sim=1: 센서가 없는 노트북에서 화면만 확인할 때. 가짜 값이고 파일 이름 앞에 SIM_ 이 붙어 학습에서 빠진다
const sim = new URLSearchParams(location.search).get('sim') === '1';
async function startSim(onSample) {
  const t0 = performance.now();
  setInterval(() => {
    const t = performance.now();
    const w = Math.sin((t - t0) / 300);
    onSample({ t_ms: t, ax_g: w, ay_g: 0, az_g: 9.8, ax: w, ay: 0, az: 0, rot_alpha: 0, rot_beta: 0, rot_gamma: 30 * w, interval_ms: 16 });
  }, 1000 / 60);
}

$('btn-sensor').addEventListener('click', async () => {
  try {
    await (sim ? startSim : startMotion)((sample) => {
      st.sensor = true; st.tick += 1; st.last = sample;
      if (st.mode === 'recording') st.samples.push(sample);
    });
    keepAwake((on) => { st.awake = on; });
    $('btn-sensor').disabled = true;
    $('btn-start').disabled = false;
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

// ── 녹화
$('btn-start').addEventListener('click', () => {
  if (!st.sensor) { say('센서 값이 아직 안 와요. 폰을 조금 움직여 보세요'); return; }
  st.samples = []; st.cueIndex = -1; st.startAt = performance.now() + RECORD.countdownMs;
  show('countdown'); beep(660);
});
$('btn-stop').addEventListener('click', () => { st.samples = []; show('idle'); say('버렸어요'); });

function finish() {
  show('done');
  beep(1320, 300); navigator.vibrate?.([200, 100, 200]);
  const r = qa(st.samples);
  $('result').innerHTML = `${r.ok ? '좋아요' : '<b>다시 녹화하세요</b>'}: ${(r.durationMs / 1000).toFixed(1)}초 · ${r.n}샘플 · ${r.hz.toFixed(1)}Hz · 끊김 ${r.gaps}번(가장 긴 ${Math.round(r.maxGapMs)}ms)${r.reasons.length ? `<br>${r.reasons.join(' · ')}` : ''}`;
  $('btn-save').disabled = !r.ok;
}

$('btn-save').addEventListener('click', () => {
  const name = nextName();
  const url = URL.createObjectURL(new Blob([toCsv(st.samples)], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  counts[key()] = (counts[key()] ?? 0) + 1;
  persist(); st.samples = []; show('idle'); drawForm();
  say(`저장: ${name}`);
});
$('btn-drop').addEventListener('click', () => { st.samples = []; show('idle'); say('버렸어요'); });

// ── 화면 고치기
const f = (v) => (v == null ? '-' : v.toFixed(1));
function frame() {
  const now = performance.now();
  if (st.mode === 'countdown') {
    const left = st.startAt - now;
    $('cue').textContent = '준비';
    $('left').textContent = Math.max(1, Math.ceil(left / 1000));
    if (left <= 0) { st.mode = 'recording'; st.samples = []; beep(990, 200); navigator.vibrate?.(150); }
  } else if (st.mode === 'recording') {
    const elapsed = now - st.startAt;
    const cue = cueAt(pick.style, elapsed);
    if (cue.index !== st.cueIndex) {
      if (st.cueIndex >= 0) { beep(880); navigator.vibrate?.(80); }
      st.cueIndex = cue.index;
    }
    $('cue').textContent = cue.text;
    $('left').textContent = Math.max(0, Math.ceil((RECORD.durationMs - elapsed) / 1000));
    if (elapsed >= RECORD.durationMs) finish();
  }
  const s = st.last;
  const line = !st.sensor ? ($('btn-sensor').disabled && motionSupported() ? '허용됨, 값 기다리는 중' : '꺼짐')
    : `${st.hz}Hz · 가속 ${f(s.ax_g)} ${f(s.ay_g)} ${f(s.az_g)} · 회전 ${f(s.rot_alpha)} ${f(s.rot_beta)} ${f(s.rot_gamma)}${st.awake ? '' : ' · 화면 켜 두기 안 됨'}`;
  $('s-sensor').textContent = line;
  $('live').textContent = st.mode === 'recording' ? `${st.samples.length}샘플 · ${st.hz}Hz` : '';
  requestAnimationFrame(frame);
}

// 녹화 중에 화면이 가려지면 센서가 끊긴다
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' && (st.mode === 'recording' || st.mode === 'countdown')) {
    st.samples = []; show('idle'); say('화면이 가려져서 녹화를 버렸어요. 다시 해 주세요');
  }
});

drawForm();
requestAnimationFrame(frame);
