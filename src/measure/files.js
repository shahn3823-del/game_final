// 측정 앱의 파일 이름과 CSV 만들기. 계산만 한다.
// 시험 로그는 phone 의 loop_log 와 완전히 같은 열(LOG_COLUMNS)이고, 시험 하나 = 파일 하나.
import { LOG_COLUMNS } from '../core/gate.js';

export const HEAD = LOG_COLUMNS.join(',');

// 업로드를 받는 Apps Script(tools/drive-upload.gs)가 받는 이름: 하이픈·점 없이 80자까지
export const UPLOAD_NAME_RE = /^[0-9A-Za-z가-힣_]{1,80}\.csv$/;
export const okName = (name) => UPLOAD_NAME_RE.test(name);

// 앱을 연 시각 → session 의 앞부분(phone/main.js 의 session 과 같은 식)
export const baseOf = (date) => date.toISOString().replace(/[-:]/g, '').slice(0, 15);

// loop-stats 는 logs/loop_log*.csv 만 읽는다. 끊은 시험·연결 시험·메모·sim 은 그 이름으로 시작하지 않게 한다
export const logFileName = (session) => `loop_log_${session}.csv`;        // 끝까지 간 시험
export const cutFileName = (session) => `loopcut_${session}.csv`;         // 끊은 시험(통계에 넣지 않는다)
export const testFileName = (base) => `looptest_${base}.csv`;             // 준비 화면의 연결 시험
const tail = (person) => (person ? `_${person}` : '');                    // 각자 폰으로 할 때는 사람 번호를 붙인다
export const notesFileName = (base, person) => `loop_notes_${base}${tail(person)}.csv`;   // 메모
export const allFileName = (base, person) => `loop_log_all_${base}${tail(person)}.csv`;   // 비상용: 폰에 한 파일로 내려받기
export const simName = (name) => `sim_${name}`;                           // ?sim=1 로 만든 것(올리지 않는다)
export const isSimName = (name) => name.startsWith('sim_');

export const logCsv = (lines) => `${HEAD}\n${lines.join('\n')}\n`;
export const TEST_TEXT = 't_ms,note\n0,measure_upload_test\n';

// 결과 화면 한 줄(phone/main.js endTrial 과 같은 숫자). r = trialStats 의 결과
const sec = (ms) => (ms == null ? '-' : `${(ms / 1000).toFixed(1)}초`);
const pct = (v) => (v == null ? '-' : `${Math.round(v * 100)}%`);
export function resultText(r) {
  if (r.expect === 'complete') {
    return `${r.completed ? `완주 ${sec(r.completeMs)}` : `완주 못 함(${pct(r.finalProgress)})`} · 첫 인정 ${sec(r.actual.firstCreditMs)} · 놓침 ${pct(r.actual.missRate)}`;
  }
  return `잘못 인정 ${r.actual.creditCycles}번 (규칙만이면 ${r.rule.creditCycles}번)`;
}
// 무인 60분에 덧붙이는 줄
export function soakText({ startPct, endPct, charging, wakeDrops, r }) {
  const b = (v) => (v == null || v === '' ? '?' : `${v}%`);
  return `배터리 ${b(startPct)}→${b(endPct)} · ${charging == null ? '충전 모름' : charging ? '충전 중' : '충전 안 함'} · 화면 켜 두기 끊김 ${wakeDrops}번`
    + (r ? ` · 가동 ${pct(r.ratio)} · 기록 끊김 ${r.gaps}번 · ${resultText(r)}` : '');
}

// ── 메모 파일. Apps Script 가 't_ms,' 로 시작하는 것만 받으므로 첫 열이 t_ms
export const NOTE_COLUMNS = ['t_ms', 'session', 'trial', 'person', 'kind', 'exhibit', 'result', 'upload', 'note'];
const clean = (v) => String(v ?? '').replace(/[,\r\n"]+/g, ' ').replace(/\s+/g, ' ').trim();
// records = 진행 상태의 records, upOf = 파일 이름 → 업로드 상태
export function notesCsv(records, upOf = () => '') {
  const rows = records.map((r) => [Math.round(r.t ?? 0), r.session, `T${String(r.n).padStart(2, '0')}`, r.person, r.kind, r.exhibit, r.result, r.file ? upOf(r.file) : 'none', r.note].map(clean).join(','));
  return `${NOTE_COLUMNS.join(',')}\n${rows.join('\n')}${rows.length ? '\n' : ''}`;
}
