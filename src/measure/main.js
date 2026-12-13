// 측정 앱(/measure/): ACDT Step 4 의 시험 30회 + 무인 60분을 폰 하나로, 화면에 나오는 대로만 누르면 끝나게 한다.
// 게임과 따로 있는 측정 도구다. 판단은 게임이 쓰는 모듈(src/core/)을 고치지 않고 그대로 불러 쓴다(runner.js).
// 여기에는 시험 절차(순서·안내·자동 종료 표시)와 로그 저장·업로드만 있다. 조원 이름은 쓰지 않는다(P번호만).
import '../styles/base.css';
import './measure.css';
import { startMotion, motionSupported } from '../phone/sensors/motion.js';
import { keepAwake } from '../phone/wakelock.js';
import { platformOf, normalizeSample } from '../core/device.js';
import { GATE } from '../core/gate.js';
import { GAME } from '../core/game.js';
import { kindOf, parseLog, trialStats } from '../core/trials.js';
import { CONFIG } from '../shared/config.js';
import { STATION_NAME } from '../shared/stations.js';
import { DEFAULTS, cleanUp, labelOf } from '../record/setup.js';
import { PEOPLE, KIND_SHORT, MOTION, tName, tTo, guideOf, newProgress, currentTrial, complete, redoLast, cut, doneOf, resumeText } from './plan.js';
import { HEAD, okName, baseOf, logFileName, cutFileName, testFileName, notesFileName, allFileName, simName, isSimName, logCsv, TEST_TEXT, notesCsv, resultText, soakText } from './files.js';
import { createRunner, modelProblem, modelNote } from './runner.js';
import { putFile, delFile, allFiles, setKv, getKv } from './store.js';

// 기준값은 여기에
const CFG = {
  minHz: 30,            // 센서가 이보다 느리면 시작하지 않는다
  flatMin: 7,           // 평평하게 눕혔다고 볼 az_g(맞춘 값). phone/main.js 와 같다
  renderMs: 250,        // 화면 글자를 고치는 간격
  countFrom: 3,         // 시작 전 3·2·1
  cutArmMs: 3000,       // [시험 끊기]는 이 시간 안에 두 번 눌러야 끊긴다
  holdMs: 3000,         // 무인 60분은 이만큼 길게 눌러야 끊긴다
  soakSaveMs: 300000,   // 무인 60분: 5분마다 지금까지의 줄을 폰에 저장
};

const params = new URLSearchParams(location.search);
const sim = params.get('sim') === '1'; // 센서 없이 흐름만. 올리지 않고, 파일 이름에 sim_ 이 붙는다
const platform = ['ios', 'android'].includes(params.get('device')) ? params.get('device') : platformOf(navigator.userAgent, navigator.maxTouchPoints);
const startedAt = Date.now();
const openBase = baseOf(new Date(startedAt));
const UP = cleanUp(DEFAULTS.up);
const KEY = sim ? 'progress_sim' : 'progress';
const fname = (name) => (sim ? simName(name) : name);

const st = {
  sensor: motionSupported() ? 'off' : 'none', n: 0, hz: 0, flat: null,
  awake: false, awakeDrops: 0,
  modelOk: false, modelText: '불러오는 중…',
  drive: 'none',        // none | busy | ok | fail | skip
  judge: null, degBuzz: 0, cutArmedAt: 0, count: 0, msg: '',
};
let model = null;
let runner = null;       // [시작]을 누르면 만든다. 그 뒤로 센서·판단·게임 시간이 계속 돈다(게임과 같다)
let progress = null;     // 진행 상태(plan.js)
let saved = null;        // 지난번에 하다 만 진행 상태(이어 할지 물어본다)
let screen = 'prep';
let last = null;         // 결과 화면에 보일 것 { recIdx, why, mode: 'done' | 'cut' }
let soakTimer = null;
let retrying = false;
let audio = null;
const files = new Map(); // 이름 → 폰 안에 둔 파일(IndexedDB 와 같은 내용)
const busy = new Set();  // 올리는 중인 파일 이름(같은 파일을 두 번 보내지 않게)

const app = document.getElementById('app');
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* 진동이 없는 기기 */ } };
const save = () => setKv(KEY, progress).catch(() => { st.msg = '진행 상태를 폰에 저장하지 못했어요'; });
const keep = (item) => { files.set(item.name, item); return putFile(item).catch(() => { st.msg = `폰 안 저장 실패: ${item.name}`; }); };
function beep(hz = 880, sec = 0.15) {
  if (!audio) return;
  try {
    const o = audio.createOscillator(); const g = audio.createGain();
    o.frequency.value = hz; g.gain.setValueAtTime(0.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + sec);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + sec + 0.01);
  } catch { /* 소리 없이 진동만 */ }
}
// 화면에만 이름을 보인다(녹화 화면과 같은 이름표). 파일 이름·CSV 에는 P번호만 남는다
const who = (person) => labelOf(person, DEFAULTS.names);
const titleOf = (t) => `${tName(t.n)} · ${who(t.person)} · ${KIND_SHORT[t.kind]}`;
const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// ── 모델(phone/main.js 와 같게 불러온다). 통과하지 못하면 시작할 수 없다
fetch(`${import.meta.env.BASE_URL}model/model.json`)
  .then((r) => (r.ok ? r.json() : null))
  .catch(() => null)
  .then((m) => {
    const bad = modelProblem(m);
    if (bad) { st.modelText = bad; return; }
    model = m; st.modelOk = true; st.modelText = modelNote(m);
  });

// ── 센서(버튼 클릭 안에서만 허용 요청)
function onSample(raw) {
  st.n += 1; st.sensor = 'on';
  if (!runner) { st.flat = normalizeSample(raw, platform).az_g; return; }
  const { c, sample } = runner.sample(raw, performance.now());
  st.flat = sample.az_g;
  // 동작이 읽힌 순간의 진동(게임과 같다). 시험 중에만
  if (!runner.trial) return;
  if (c.pumps) buzz(30);
  st.degBuzz += c.deg;
  if (st.degBuzz >= GAME.jetDeg) { st.degBuzz -= GAME.jetDeg; buzz(30); }
}
async function allowSensor() {
  try {
    await startMotion(onSample);
    if (st.sensor !== 'on') st.sensor = 'waiting';
    keepAwake((on) => { if (st.awake && !on) st.awakeDrops += 1; st.awake = on; });
    st.msg = '';
  } catch (err) { st.msg = err.message; }
}
setInterval(() => { st.hz = st.n; st.n = 0; }, 1000);

// ── 판단과 게임 시간(게임과 같은 간격). 판단은 runner.js → src/core/
setInterval(() => {
  if (!runner) return;
  const t0 = performance.now();
  const r = runner.judge(t0, Date.now() - startedAt, () => performance.now());
  st.judge = r.j;
  if (r.ended) finishTrial(r.ended);
}, GATE.judgeMs);
setInterval(() => { runner?.tick(performance.now()); }, CONFIG.tickMs);

// ── 드라이브 업로드: 이미 배포된 Apps Script 로 CSV 한 개(record/main.js 와 같은 방식)
async function post(name, text) {
  try {
    const res = await fetch(UP, { method: 'POST', body: JSON.stringify({ name, text }) });
    return Boolean((await res.json()).ok);
  } catch { return false; }
}
async function upload(item) {
  if (sim || isSimName(item.name)) { item.up = 'sim'; await keep(item); return false; }
  if (!UP || !okName(item.name) || busy.has(item.name)) return false;
  busy.add(item.name);
  item.up = 'wait';
  item.up = (await post(item.name, item.text)) ? 'ok' : 'fail';
  busy.delete(item.name);
  await keep(item);
  return item.up === 'ok';
}
async function driveTest() {
  if (st.drive === 'busy') return;
  st.drive = 'busy';
  st.drive = (await post(testFileName(openBase), TEST_TEXT)) ? 'ok' : 'fail';
  if (screen === 'prep') render();
}
// 메모 파일: 진행 상태에서 통째로 다시 만든다. 내용이 그대로고 이미 올라갔으면 다시 보내지 않는다
function syncNotes() {
  if (!progress?.records.length) return null;
  const name = fname(notesFileName(progress.base, progress.person));
  const text = notesCsv(progress.records, (f) => files.get(f)?.up ?? '');
  const old = files.get(name);
  if (old && old.text === text && (old.up === 'ok' || old.up === 'sim')) return null;
  const item = { name, text, savedAt: Date.now(), up: 'wait', kind: 'notes' };
  return keep(item).then(() => upload(item));
}
const mine = () => [...files.values()].filter((f) => isSimName(f.name) === sim && f.kind !== 'test' && f.up !== 'part');
const pending = () => mine().filter((f) => f.kind !== 'notes' && f.up !== 'ok' && f.up !== 'sim' && !busy.has(f.name));
async function retryAll() {
  if (retrying) return;
  retrying = true; render();
  for (const item of pending()) { await upload(item); if (screen === 'end') render(); }
  await syncNotes();
  retrying = false;
  if (screen === 'end') render();
}
function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
// 비상용: 끝까지 간 시험을 한 파일로(loop-stats 는 이어 붙인 파일도 읽는다) + 메모
function downloadAll() {
  const body = progress.records.filter((r) => r.state === 'ok' && files.has(r.file))
    .map((r) => files.get(r.file).text.split('\n').slice(1).join('\n').trim()).filter(Boolean);
  download(fname(allFileName(progress.base, progress.person)), `${HEAD}\n${body.join('\n')}\n`);
  setTimeout(() => download(fname(notesFileName(progress.base, progress.person)), notesCsv(progress.records, (f) => files.get(f)?.up ?? '')), 700);
}

// ── 시험 흐름
function nextScreen() {
  const t = currentTrial(progress);
  if (!t) return 'end';
  if (t.kind === 'soak') return progress.videoSeen ? 'soak' : 'video';
  return progress.seated === t.person ? 'card' : 'seat';
}
function go(name) {
  screen = name;
  // 메모 파일은 30회가 끝났을 때와 전부 끝났을 때 올린다(바뀔 때마다 올리면 드라이브에 _dup 파일이 쌓인다)
  if (name === 'video' || (name === 'end' && progress && !currentTrial(progress))) syncNotes()?.then(() => { if (screen === 'end') render(); });
  render();
}
function countdown() {
  st.count = CFG.countFrom;
  go('count');
  beep(660);
  const timer = setInterval(() => {
    st.count -= 1;
    if (st.count > 0) { beep(660); render(); return; }
    clearInterval(timer);
    startTrial();
  }, 1000);
}
function startTrial() {
  const t = currentTrial(progress);
  const tr = runner.start({ n: t.n, kind: t.kind, exhibit: t.exhibit, person: t.person }, performance.now());
  progress = { ...progress, running: { n: t.n, planN: t.planN, person: t.person, kind: t.kind, exhibit: t.exhibit, session: tr.session } };
  save();
  st.cutArmedAt = 0; st.degBuzz = 0; st.judge = null;
  beep(880, 0.3); buzz([200, 80, 200]); // 시작 신호: 진동 두 번(게임의 측정 줄과 같다)
  if (t.kind === 'soak') {
    st.awakeDrops = 0;
    // 새로고침·꺼짐에 대비해 5분마다 지금까지의 줄을 폰에 둔다(끝까지 가면 지운다)
    soakTimer = setInterval(() => {
      if (runner.trial) keep({ name: fname(cutFileName(tr.session)), text: logCsv(runner.lines), savedAt: Date.now(), up: 'part', kind: 'cut' });
    }, CFG.soakSaveMs);
  }
  go('run');
}
const recOf = (trial, extra) => ({ n: trial.n, planN: progress.running?.planN ?? trial.n, person: trial.person, kind: trial.kind, exhibit: trial.exhibit, session: trial.session, note: '', t: Date.now() - startedAt, ...extra });
async function batteryNow() {
  try { const b = await navigator.getBattery?.(); return b ? { pct: Math.round(b.level * 100), charging: b.charging } : null; } catch { return null; }
}
function soakResult(endPct, r) {
  const s = progress.soak ?? {};
  return soakText({ startPct: s.startPct, endPct, charging: s.charging, wakeDrops: s.wakeDrops ?? 0, r });
}
function finishTrial(why) {
  const { trial, lines } = runner.stop();
  clearInterval(soakTimer); soakTimer = null;
  const rows = parseLog(logCsv(lines));
  const r = rows.length ? trialStats(rows) : null;
  const name = fname(logFileName(trial.session));
  const item = { name, text: logCsv(lines), savedAt: Date.now(), up: 'wait', kind: 'log' };
  let result = r ? resultText(r) : '기록 없음';
  if (trial.kind === 'soak') {
    progress = { ...progress, soak: { ...progress.soak, wakeDrops: st.awakeDrops, stats: r && { ratio: r.ratio, gaps: r.gaps, expect: r.expect, actual: { creditCycles: r.actual.creditCycles }, rule: { creditCycles: r.rule.creditCycles } } } };
    result = soakResult(null, r);
    const part = fname(cutFileName(trial.session));
    files.delete(part); delFile(part).catch(() => {});
    batteryNow().then((b) => { if (b) setSoakEnd(b.pct); });
  }
  progress = complete(progress, recOf(trial, { file: name, result }));
  last = { recIdx: progress.records.length - 1, why, mode: 'done' };
  save();
  buzz(400); beep(520, 0.4);
  keep(item).then(() => upload(item));
  go('result');
}
// 무인 60분의 끝 배터리(자동으로 못 읽으면 결과 화면에서 손으로 넣는다)
function setSoakEnd(pct) {
  const i = progress.records.findIndex((r) => r.kind === 'soak' && r.state === 'ok');
  if (i < 0) return;
  const records = [...progress.records];
  records[i] = { ...records[i], result: soakResult(pct, progress.soak?.stats) };
  progress = { ...progress, soak: { ...progress.soak, endPct: pct }, records };
  save();
  if (screen === 'result') render();
}
function cutTrial() {
  const { trial, lines } = runner.stop();
  clearInterval(soakTimer); soakTimer = null;
  let file = null;
  if (lines.length) {
    file = fname(cutFileName(trial.session)); // loop_log 로 시작하지 않는다: 끊은 시험은 통계에 넣지 않는다
    const item = { name: file, text: logCsv(lines), savedAt: Date.now(), up: 'wait', kind: 'cut' };
    keep(item).then(() => upload(item));
  }
  progress = cut(progress, recOf(trial, { file }));
  last = { recIdx: progress.records.length - 1, why: '끊음', mode: 'cut' };
  save();
  buzz(400);
  go('result');
}
// 지난번에 시험 도중 새로고침·꺼짐이 있었으면: 한 줄 남기고 새 번호로 다시
function settleInterrupted(p) {
  if (!p.running) return p;
  const part = files.get(fname(cutFileName(p.running.session)));
  if (part && part.up === 'part') { part.up = 'fail'; keep(part); }
  return cut(p, { ...p.running, file: part ? part.name : null, note: '', t: Date.now() - startedAt }, '끊김(새로고침·꺼짐)');
}

// ── 화면
const UP_TEXT = { wait: '⏳ 드라이브에 올리는 중', ok: '✓ 드라이브에 올라감', fail: '✗ 올리기 실패 (폰에 저장됨. 끝 화면에서 다시 올려요)', sim: '(sim) 올리지 않음', part: '폰에만 저장' };
const UP_SHORT = { wait: '⏳ 기다림', ok: '✓ 올라감', fail: '✗ 실패', sim: '(sim)', part: '폰에만' };
const checks = () => ({
  model: st.modelOk,
  sensor: sim || (st.sensor === 'on' && st.hz >= CFG.minHz && (st.flat ?? 0) > CFG.flatMin),
  awake: sim || st.awake,
  drive: sim || st.drive === 'ok' || st.drive === 'skip',
});
const SCREENS = {
  prep() {
    app.innerHTML = `
      <h1>측정 준비${sim ? ' <small>(sim: 센서 없이 흐름만, 올리지 않음)</small>' : ''}</h1>
      <button id="b-sensor" class="big">센서 허용</button>
      <ul class="checks">
        <li id="c-model"><b>모델</b><span></span></li>
        <li id="c-sensor"><b>센서</b><span></span></li>
        <li id="c-awake"><b>화면 켜 두기</b><span></span></li>
        <li id="c-drive"><b>드라이브 연결</b><span></span><button id="b-drive">연결 시험</button><button id="b-skip" class="small" hidden>연결 없이 시작 (폰에 저장)</button></li>
      </ul>
      ${saved ? `<div class="box"><p>${esc(resumeText(saved, who))}</p><div class="row"><button id="b-resume" class="go">이어서</button><button id="b-fresh" class="small">처음부터</button></div></div>`
    : runner ? '' : `<div class="box"><p>누구 폰인가요? 자기 이름을 눌러요 (자기 몫만 해요)</p><div class="people">${PEOPLE.map((p) => `<button data-p="${p}" class="${progress?.person === p ? 'go' : 'small'}">${esc(who(p))}</button>`).join('')}</div></div>`}
      <button id="b-start" class="big go" disabled>시작</button>
      <button id="b-files" class="small">파일·올리기 상태</button>
      <p class="msg" id="msg"></p>`;
    $('b-sensor').onclick = allowSensor;
    $('b-drive').onclick = driveTest;
    $('b-skip').onclick = () => { st.drive = 'skip'; };
    if (saved) {
      $('b-resume').onclick = () => { progress = settleInterrupted(saved); saved = null; save(); render(); };
      $('b-fresh').onclick = () => {
        if (!confirm('처음(T01)부터 다시 할까요? 이미 올린 파일은 그대로 남아요.')) return;
        settleInterrupted(saved); progress = null; saved = null; save(); render();
      };
    }
    // 이름을 고르면 그 사람 몫(5개, P1 은 무인 60분까지)만 차례에 넣는다. 시작 전에는 다시 고를 수 있다
    app.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { progress = newProgress(openBase, b.dataset.p); save(); render(); }; });
    $('b-start').onclick = () => {
      try { audio ??= new AudioContext(); audio.resume(); } catch { /* 소리 없이 */ }
      try { runner ??= createRunner({ model, platform, base: progress.base }); } catch (err) { st.msg = err.message; return; }
      go(nextScreen());
    };
    $('b-files').onclick = () => go('end');
  },
  seat() {
    const t = currentTrial(progress);
    const before = progress.seated && progress.seated !== t.person ? `${who(progress.seated)} 끝! 수고했어요. ` : '';
    app.innerHTML = `
      <p class="who">${esc(before)}</p>
      <h1 class="huge">${esc(who(t.person))} 차례예요.<br>휠체어에 앉아 주세요</h1>
      <p class="who">${esc(who(t.person))} · 5개 중 ${doneOf(progress, t.person)}개 끝</p>
      <button id="b-seat" class="big go">앉았어요</button>
      <button id="b-files" class="small">파일·올리기 상태</button>`;
    $('b-seat').onclick = () => { progress = { ...progress, seated: t.person }; save(); go('card'); };
    $('b-files').onclick = () => go('end');
  },
  card() {
    const t = currentTrial(progress);
    const g = guideOf(t);
    app.innerHTML = `
      <div class="band ${t.exhibit}">${STATION_NAME[t.exhibit]} · ${MOTION[t.exhibit]}</div>
      <p class="who">${esc(who(t.person))} · 5개 중 ${doneOf(progress, t.person)}개 끝${progress.redo ? ` · ${tName(t.planN)} 다시 하는 중` : ''}</p>
      <h1>${titleOf(t)}</h1>
      <p class="todo">${esc(g.todo)}</p>
      <p class="expect">${esc(g.expect)} · ${esc(g.limit)}</p>
      <button id="b-go" class="big go">시험 시작</button>
      <button id="b-files" class="small">파일·올리기 상태</button>`;
    $('b-go').onclick = countdown;
    $('b-files').onclick = () => go('end');
  },
  count() {
    const t = currentTrial(progress);
    app.innerHTML = `<div class="band ${t.exhibit}">${titleOf(t)}</div><h1 class="count">${st.count}</h1><p class="who">진동 두 번이 오면 시작</p>`;
  },
  run() {
    const t = runner.trial;
    if (!t) return;
    if (t.kind === 'soak') {
      app.innerHTML = `
        <div class="band ${t.exhibit}">${titleOf(t)} · 건드리지 마세요</div>
        <h1 class="count" id="r-time"></h1>
        <p class="who" id="r-awake"></p>
        <p class="who" id="r-judge"></p>
        <button id="b-hold" class="small">끊으려면 3초 동안 길게 누르기</button>`;
      let hold = null;
      const b = $('b-hold');
      const off = () => { clearTimeout(hold); hold = null; if (b.isConnected) b.textContent = '끊으려면 3초 동안 길게 누르기'; };
      b.onpointerdown = () => { b.textContent = '계속 누르고 있어요…'; hold = setTimeout(() => { if (runner.trial) cutTrial(); }, CFG.holdMs); };
      b.onpointerup = off; b.onpointerleave = off; b.onpointercancel = off;
      b.oncontextmenu = (e) => e.preventDefault();
      return;
    }
    app.innerHTML = `
      <div class="band ${t.exhibit}">${titleOf(t)} · ${STATION_NAME[t.exhibit]}</div>
      <div class="gauge" id="r-gauge"><i></i><b id="r-pct">0%</b></div>
      <div class="row spread"><p class="time" id="r-time"></p><p class="judge" id="r-judge"></p></div>
      <p class="todo small">${esc(guideOf(t).todo)}</p>
      ${sim ? '<div class="row"><button id="sim-pump" class="small">(sim) 영차 1번</button><button id="sim-spin" class="small">(sim) 좌우 90°</button></div>' : ''}
      <button id="b-cut" class="small tiny">시험 끊기</button>`;
    $('b-cut').onclick = () => {
      const now = performance.now();
      if (st.cutArmedAt && now - st.cutArmedAt < CFG.cutArmMs) { cutTrial(); return; }
      st.cutArmedAt = now;
    };
    if (sim) {
      $('sim-pump').onclick = () => runner.simPump();
      $('sim-spin').onclick = () => runner.simSpin(90);
    }
  },
  result() {
    const rec = progress.records[last.recIdx];
    const next = currentTrial(progress);
    const cutMode = last.mode === 'cut';
    const soakEnd = rec.kind === 'soak' && !cutMode && progress.soak?.endPct == null;
    app.innerHTML = `
      <div class="band ${rec.exhibit}">${titleOf(rec)} · ${cutMode ? '끊었어요' : `끝 (${esc(last.why)})`}</div>
      <h1 class="result">${esc(rec.result)}</h1>
      <p class="who">${cutMode ? '끊은 기록도 메모에 남아요. 통계에는 넣지 않아요' : '그대로 저장했어요'}</p>
      <p class="up" id="u-state"></p>
      ${soakEnd ? '<label class="row">끝 배터리 % <input id="soak-end" type="number" min="0" max="100" inputmode="numeric"></label>' : ''}
      <textarea id="memo" rows="2" placeholder="${cutMode ? '끊은 이유 (안 써도 돼요)' : '이상했던 점 (안 써도 돼요)'}">${esc(rec.note)}</textarea>
      <button id="b-next" class="big go">${cutMode ? `${tTo(next.n)} 다시 하기` : next ? '다음 시험' : '끝 화면으로'}</button>
      ${cutMode ? '' : '<button id="b-redo" class="small tiny">잘못 시작했어요 → 다시 하기</button>'}`;
    const memo = () => {
      const records = [...progress.records];
      records[last.recIdx] = { ...records[last.recIdx], note: $('memo').value };
      progress = { ...progress, records };
      save();
    };
    $('memo').onchange = memo;
    if (soakEnd) $('soak-end').onchange = (e) => { if (e.target.value !== '') setSoakEnd(Number(e.target.value)); };
    $('b-next').onclick = () => { memo(); go(nextScreen()); };
    if (!cutMode) $('b-redo').onclick = () => {
      if (!confirm(`${tName(rec.n)} 기록을 무효로 하고 ${tTo(progress.retryN)} 다시 할까요?`)) return;
      memo(); progress = redoLast(progress); save(); go(nextScreen());
    };
  },
  video() {
    app.innerHTML = `
      <h1>시험 끝! 이제 1분 영상</h1>
      <p class="todo small">영상과 무인 60분은 조에서 한 번만 해요 (이 폰 담당). 영상은 이 앱이 아니라 원래 폰 화면에서 찍어요 (편집 없이 한 번에).</p>
      <ol class="steps">
        <li>0–6초: 가만히</li>
        <li>6–14초: 앞뒤로 3~4번 (게이지 절반에서 멈춤)</li>
        <li>14–28초: 좌우로 왔다갔다 (화면에 "안 함")</li>
        <li>28초~: 다시 앞뒤로 100%까지, 그리고 5초 더</li>
      </ol>
      <a class="btn" href="../phone/?demo=1&fast=1">영상 찍으러 가기 (폰 화면)</a>
      <p class="who">다 찍고 이 주소(/measure/)로 돌아와 [이어서]를 누르면 여기로 와요.</p>
      <button id="b-video" class="big go">영상 다 찍었어요 → 무인 60분</button>
      <button id="b-files" class="small">파일·올리기 상태</button>`;
    $('b-video').onclick = () => { progress = { ...progress, videoSeen: true }; save(); go('soak'); };
    $('b-files').onclick = () => go('end');
  },
  soak() {
    const t = currentTrial(progress);
    app.innerHTML = `
      <div class="band ${t.exhibit}">${titleOf(t)}</div>
      <p class="todo">충전기를 꽂고, 폰을 평평하게 둔 채 60분 동안 아무도 건드리지 않아요.</p>
      <p class="expect">화면은 켜진 채로 둬요. 다른 앱으로 가거나 화면을 끄면 기록이 끊겨요.</p>
      <div class="box">
        <p id="bat">배터리 읽는 중…</p>
        <label class="row" id="bat-in" hidden>시작 배터리 % <input id="bat-pct" type="number" min="0" max="100" inputmode="numeric">
          <span><input id="bat-chg" type="checkbox" checked> 충전 중</span></label>
      </div>
      <button id="b-go" class="big go">무인 60분 시작</button>
      <button id="b-files" class="small">파일·올리기 상태</button>`;
    let auto = null;
    batteryNow().then((b) => {
      if (!$('bat')) return;
      auto = b;
      if (b) $('bat').textContent = `배터리 ${b.pct}% · ${b.charging ? '충전 중' : '충전 안 함 (충전기를 꽂아 주세요)'}`;
      else { $('bat').textContent = '배터리를 자동으로 못 읽어요. 직접 적어 주세요.'; $('bat-in').hidden = false; }
    });
    $('b-go').onclick = async () => {
      const b = (await batteryNow()) ?? auto;
      const typed = $('bat-pct')?.value;
      progress = { ...progress, soak: b ? { startPct: b.pct, charging: b.charging } : { startPct: typed === '' ? null : Number(typed), charging: $('bat-chg').checked } };
      save();
      countdown();
    };
    $('b-files').onclick = () => go('end');
  },
  end() {
    const list = mine();
    const logs = list.filter((f) => f.kind === 'log');
    const left = currentTrial(progress ?? saved ?? newProgress(openBase));
    const wait = pending().length;
    app.innerHTML = `
      <h1>${left ? '파일·올리기 상태' : '전부 끝! 수고했어요'}</h1>
      <p class="who">시험 파일 ${logs.length}개 중 ${logs.filter((f) => f.up === 'ok').length}개 올라감${wait ? ` · 안 올라간 것 ${wait}개` : ''}</p>
      <div class="filelist"><table>${list.map((f) => `<tr class="${f.up}"><td>${esc(f.name)}</td><td>${busy.has(f.name) ? '⏳ 올리는 중' : UP_SHORT[f.up] ?? '-'}</td></tr>`).join('') || '<tr><td>아직 파일이 없어요</td></tr>'}</table></div>
      <button id="b-retry" class="big"${retrying || sim || !wait ? ' disabled' : ''}>${retrying ? '올리는 중…' : '안 올라간 것 다시 올리기'}</button>
      <button id="b-dl" class="small"${progress?.records.length ? '' : ' disabled'}>전부 이 폰에 내려받기 (올리기가 안 될 때)</button>
      ${left ? '<button id="b-back" class="small">← 돌아가기</button>' : ''}`;
    $('b-retry').onclick = retryAll;
    $('b-dl').onclick = downloadAll;
    if (left) $('b-back').onclick = () => go(runner && progress ? nextScreen() : 'prep');
  },
};
function render() { SCREENS[screen](); refresh(); }

// 자주 바뀌는 글자만 고친다
function setCheck(id, ok, text) {
  const li = $(id);
  li.className = ok ? 'ok' : 'bad';
  li.querySelector('span').textContent = text;
}
function refresh() {
  if (screen === 'prep') {
    const ok = checks();
    setCheck('c-model', ok.model, st.modelText);
    const flat = Math.abs(st.flat ?? 0) < CFG.flatMin ? '눕히지 않음 (평평하게 놓아요)' : st.flat > 0 ? '평평' : '뒤집힘 (기기 확인, ?device=ios|android)';
    setCheck('c-sensor', ok.sensor, sim ? '(sim) 쓰지 않음'
      : st.sensor === 'none' ? '이 브라우저에는 움직임 센서가 없어요'
      : st.sensor === 'off' ? '꺼짐 — [센서 허용]을 눌러요'
      : st.sensor === 'waiting' ? '허용됨, 값 기다리는 중'
      : `${platform} · ${st.hz}Hz${st.hz < CFG.minHz ? ` (${CFG.minHz}Hz 이상이어야 해요)` : ''} · ${flat}`);
    setCheck('c-awake', ok.awake, sim ? '(sim) 쓰지 않음' : st.awake ? '켜짐' : st.sensor === 'off' ? '꺼짐 — [센서 허용]을 누르면 켜져요' : '안 됨 (이 탭을 화면에 띄워 두세요)');
    setCheck('c-drive', ok.drive, sim ? '(sim) 올리지 않음'
      : { none: '[연결 시험]을 눌러요', busy: '시험 파일 올리는 중…', ok: '✓ 조 폴더에 올라감', fail: '실패 — 인터넷을 확인하고 다시 눌러요', skip: '연결 없이 진행 (끝나고 다시 올리기)' }[st.drive]);
    $('b-sensor').disabled = sim || st.sensor !== 'off';
    $('b-drive').disabled = sim || st.drive === 'busy' || st.drive === 'ok';
    $('b-skip').hidden = st.drive !== 'fail';
    $('b-start').disabled = !(ok.model && ok.sensor && ok.awake && ok.drive && progress && !saved);
    $('msg').textContent = st.msg || (!progress && !saved ? '먼저 자기 이름을 골라요' : '');
  } else if (screen === 'run' && runner?.trial) {
    const t = runner.trial;
    const k = kindOf(t.kind);
    const elapsed = performance.now() - t.startAt;
    const j = st.judge;
    if (t.kind === 'soak') {
      $('r-time').textContent = `남은 시간 ${clock(k.durationMs - elapsed)}`;
      $('r-awake').textContent = `화면 켜 두기: ${st.awake || sim ? '켜짐' : '꺼짐!'} · 끊김 ${st.awakeDrops}번`;
      $('r-judge').textContent = `기록 ${runner.lines.length}줄 · 게이지 ${runner.percent}% · ${j?.reason === 'sensor_gap' ? '센서 끊김' : j?.open ? '인정' : '안 함'}`;
      return;
    }
    $('r-pct').textContent = `${runner.percent}%`;
    $('r-gauge').style.setProperty('--p', runner.percent);
    $('r-time').textContent = `${Math.floor(elapsed / 1000)}초 / ${k.durationMs ? `${k.durationMs / 1000}초` : `길어도 ${k.maxMs / 60000}분`}`;
    $('r-judge').textContent = !j ? '-' : j.reason === 'sensor_gap' ? '센서 끊김' : j.open ? '인정 ✓' : '안 함';
    $('r-judge').className = `judge${j?.open ? ' ok' : ''}`;
    $('b-cut').textContent = st.cutArmedAt && performance.now() - st.cutArmedAt < CFG.cutArmMs ? '한 번 더 누르면 끊어요' : '시험 끊기';
  } else if (screen === 'result') {
    const f = files.get(progress.records[last.recIdx]?.file);
    $('u-state').textContent = f ? (UP_TEXT[f.up] ?? '') : '기록된 줄이 없어요';
    $('u-state').className = `up ${f?.up ?? ''}`;
  }
}
setInterval(refresh, CFG.renderMs);

// 시험 중에 실수로 나가지 않게
window.addEventListener('beforeunload', (e) => { if (runner?.trial) { e.preventDefault(); e.returnValue = ''; } });

// ── 시작: 폰 안에 둔 파일과 진행 상태를 읽는다
Promise.all([allFiles().catch(() => []), getKv(KEY).catch(() => null)]).then(([list, p]) => {
  for (const f of list) {
    if (f.up === 'wait') f.up = 'fail'; // 올리는 도중에 닫혔다
    files.set(f.name, f);
  }
  if (p && (p.idx > 0 || p.records?.length || p.running)) saved = p;
  render(); // 하던 것이 없으면 이름부터 고른다
});
render();
