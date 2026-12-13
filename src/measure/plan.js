// 측정 앱(/measure/)의 시험 순서표와 진행 상태. 계산만 한다(화면·시계·저장을 쓰지 않는다).
// 사람 P1~P6 × 5종류 = T01~T30, 그다음 무인 60분 T31. 다시 하는 시험은 T41부터 새 번호를 받는다
// (같은 번호를 다시 쓰면 loop-stats 가 같은 session 을 한 시험으로 합쳐 버린다).
import { TRIALS } from '../core/trials.js';

export const PEOPLE = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];
export const KINDS = ['normal', 'small', 'still', 'move', 'other'];
export const RETRY_FROM = 41;
export const CARD_OF = { yeongcha: 1, water: 3 }; // 전시를 시작하는 카드 번호(phone/main.js 의 CARD_OF 와 같다)

// 전시는 사람마다 번갈아: (사람 + 종류) 가 짝수면 영차영차, 홀수면 물이퐁퐁
export const exhibitOf = (personIdx, kindIdx) => TRIALS.exhibits[(personIdx + kindIdx) % 2];

export const PLAN = [
  ...PEOPLE.flatMap((person, p) => KINDS.map((kind, k) => ({ n: p * KINDS.length + k + 1, person, kind, exhibit: exhibitOf(p, k) }))),
  { n: 31, person: 'P1', kind: 'soak', exhibit: 'yeongcha' },
];

export const tName = (n) => `T${String(n).padStart(2, '0')}`;
// "T41로" / "T43으로": 끝 숫자를 읽었을 때 받침이 ㄹ 이 아닌 받침(영·삼·육)이면 "으로"
export const tTo = (n) => `${tName(n)}${[0, 3, 6].includes(n % 10) ? '으로' : '로'}`;

// 화면 문구(쉬운 말, 크게)
export const MOTION = { yeongcha: '앞뒤로 흔들기', water: '좌우로 왔다갔다' };
const WRONG = { yeongcha: 'water', water: 'yeongcha' };
export const KIND_SHORT = { normal: '보통 완주', small: '작고 느리게', still: '가만히 60초', move: '밀려서 이동 30초', other: '다른 동작 30초', soak: '무인 60분' };
const FILLS = '정상: 게이지가 100%까지 참';
const STAYS = '정상: 게이지가 안 오름';
export function guideOf({ kind, exhibit }) {
  const m = MOTION[exhibit];
  switch (kind) {
    case 'normal': return { todo: `진동 두 번이 오면 「${m}」를 평소 세기로 계속. 100% 될 때까지`, expect: FILLS, limit: '완주하면 끝 (길어도 3분)' };
    case 'small': return { todo: `「${m}」를 작고 천천히, 아이가 살살 하듯이`, expect: FILLS, limit: '완주하면 끝 (길어도 4분)' };
    case 'still': return { todo: '가만히 앉아 있기. 말·손짓은 괜찮아요', expect: STAYS, limit: '60초 뒤 자동으로 끝' };
    case 'move': return { todo: '다른 조원이 휠체어를 밀어 평소처럼 이동. 앉은 사람은 동작 안 함', expect: STAYS, limit: '30초 뒤 자동으로 끝' };
    case 'other': return { todo: `일부러 틀린 동작: 「${MOTION[WRONG[exhibit]]}」`, expect: STAYS, limit: '30초 뒤 자동으로 끝' };
    case 'soak': return { todo: '충전기 꽂고 아무도 건드리지 않기', expect: '정상: 60분 동안 끊김 없음', limit: '60분 뒤 자동으로 끝' };
    default: return { todo: '', expect: '', limit: '' };
  }
}

// ── 진행 상태. records 의 한 칸 = 시험 한 번(다시 한 것, 끊은 것 포함)
//   { n, planN, person, kind, exhibit, session, file, result, note, t, state: 'ok' | 'void' }
// 각자 자기 폰으로 자기 몫만 할 때: person 을 주면 그 사람의 시험만 차례에 넣는다(P1 은 5개 + 무인 60분).
// 다시 하는 번호는 사람마다 따로: P1 T41~, P2 T51~, … P6 T91~ (폰이 달라도 번호가 겹치지 않게)
export const queueOf = (person) => PLAN.filter((t) => !person || t.person === person).map((t) => t.n);
export const retryFrom = (person) => RETRY_FROM + Math.max(0, PEOPLE.indexOf(person)) * 10;
export function newProgress(base, person = null) {
  return { base, person, queue: queueOf(person), idx: 0, retryN: retryFrom(person), redo: false, seated: null, videoSeen: false, running: null, records: [] };
}
const planAt = (p, i) => PLAN.find((t) => t.n === (p.queue ?? queueOf(null))[i]) ?? null;

// 지금 할 시험. 다시 하는 중이면 번호만 T41~ 로 바뀐다. 다 끝났으면 null
export function currentTrial(p) {
  const t = planAt(p, p.idx);
  if (!t) return null;
  return { ...t, planN: t.n, n: p.redo ? p.retryN : t.n };
}

// 시험이 끝까지 갔다(결과가 "정상"과 달라도 그대로 기록이다)
export function complete(p, rec) {
  return { ...p, records: [...p.records, { ...rec, state: 'ok' }], idx: p.idx + 1, redo: false, retryN: p.retryN + (p.redo ? 1 : 0), running: null };
}

// 결과 화면에서 "잘못 시작했어요": 방금 끝난 시험을 무효로 하고 같은 칸을 새 번호로 다시
export function redoLast(p) {
  const last = p.records[p.records.length - 1];
  const prev = planAt(p, p.idx - 1);
  if (!last || last.state !== 'ok' || p.redo || !prev || prev.n !== last.planN) return p;
  const records = [...p.records.slice(0, -1), { ...last, state: 'void', result: `${last.result} · 무효 → ${tTo(p.retryN)} 다시` }];
  return { ...p, records, idx: p.idx - 1, redo: true };
}

// 시험을 중간에 끊었다(또는 새로고침으로 끊겼다): 한 줄 남기고 같은 칸을 새 번호로 다시
export function cut(p, rec, why = '끊음') {
  const next = p.retryN + (p.redo ? 1 : 0);
  return { ...p, records: [...p.records, { ...rec, state: 'void', result: `${why} → ${tTo(next)} 다시` }], redo: true, retryN: next, running: null };
}

// 그 사람이 끝낸 시험 수(5개 중)
export const doneOf = (p, person) => p.records.filter((r) => r.state === 'ok' && r.person === person && r.kind !== 'soak').length;

// 이어 하기 안내 한 줄
export function resumeText(p, label = (person) => person) {
  const t = currentTrial(p);
  if (!t) return '시험은 다 끝났어요. 파일 올리기 화면부터 이어서 할까요?';
  if (t.kind === 'soak') return `무인 60분(${tName(t.n)})부터 이어서 할까요?`;
  return `${label(t.person)}의 ${KINDS.indexOf(t.kind) + 1}번째(${tName(t.n)})부터 이어서 할까요?`;
}
