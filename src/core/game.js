// 게임 상태 기계. 화면·시계를 직접 쓰지 않는다(지난 시간은 tick 으로 받는다). 같은 입력이면 같은 결과.
// 여기 들어오는 pump / rotate 는 "이미 인정된" 동작이다. 인정할지 말지는 gate.js 가 정한다
// (터치 체험판은 문지기 없이 곧바로 넣는다).
// 폰이 이 상태를 통째로 화면에 보내고, 화면은 그대로 그린다.
import { STATION_OF_CARD } from '../shared/stations.js';

// 기준값은 전부 여기에
export const GAME = {
  pumpBoost: 260,        // 영차 1번에 오르는 속도(px/초)
  speedMax: 1100,        // 최고 속도
  speedHalfLifeMs: 1200, // 속도가 절반으로 줄어드는 시간
  driveGoal: 18000,      // 남산타워까지 거리(px). 영차 약 40번
  jetDeg: 90,            // 이만큼 돌 때마다 물줄기 1번
  waterGoalDeg: 1800,    // 수확까지 돌린 각도의 합(좌우로 왔다 갔다 한 것을 방향 없이 더한다. 시작값, 실제 의자에서 조정)
  sprayHoldMs: 900,      // 회전이 인정된 뒤 물이 계속 나오는 시간(판단 간격 0.5초보다 길어야 끊기지 않는다)
  pushPumps: 2,          // 똥버스 앞에서 이만큼 밀면 전달 시작
  boltMs: 1200,          // 번개 1개가 날아가는 시간
  departAfterMs: 500,    // 두 칸이 찬 뒤 출발까지
  departMs: 2600,        // 출발 장면 길이
  endResetMs: 30000,     // 끝 화면에서 처음으로 돌아가는 시간
  hintMs: 10000,         // 진행이 없으면 안내가 다시 뜨는 시간
  toastMs: 2600,         // 한 줄 알림이 떠 있는 시간
  touch: { waterGoalDeg: 2880 },                // 터치 체험판에서 덮어쓰는 값(손가락은 빨리 돈다)
  fast: { driveGoal: 3000, waterGoalDeg: 720 }, // ?fast=1 일 때 덮어쓰는 값
};

export function initial() {
  return {
    scene: 'bus', phase: 'wait',
    energy: { yeongcha: false, water: false },
    y: { p: 0, dist: 0, speed: 0, pumps: 0 },
    // aim = 물줄기 방향(°, 오른쪽으로 돌면 +, 누적). 그림용이고 진행이 아니다. spray = 물이 더 나올 시간(ms)
    w: { p: 0, deg: 0, jets: 0, aim: 0, spray: 0 },
    delivered: 0, phaseMs: 0, pushes: 0,
    idleMs: 0, hint: false,
    toast: null, toastId: 0, toastMs: 0,
  };
}

export const energyCount = (s) => Number(s.energy.yeongcha) + Number(s.energy.water);

// 폰 계기판에 보일 %: 지금 장면의 진행도
export function percent(s) {
  if (s.scene === 'yeongcha') return Math.round(s.y.p * 100);
  if (s.scene === 'water') return Math.round(s.w.p * 100);
  if (s.phase === 'deliver' || s.phase === 'depart' || s.phase === 'end') return s.delivered * 50;
  return 0;
}

// 폰 에너지 칸: 전달하면 하나씩 비워진다
export function phoneSlots(s) {
  const gone = s.delivered;
  return [s.energy.yeongcha && gone < 1, s.energy.water && gone < 2];
}

const say = (s, text) => ({ ...s, toast: text, toastId: s.toastId + 1, toastMs: 0 });
const active = (s) => ({ ...s, idleMs: 0, hint: false });
const busy = (s) => s.scene === 'bus' && (s.phase === 'deliver' || s.phase === 'depart');

function onCard(s, n) {
  const station = STATION_OF_CARD[n];
  if (!station) return say(s, '모르는 카드예요');
  if (busy(s)) return s;
  if (station === 'bus') {
    if (s.scene === 'bus' && s.phase === 'end') return s;
    if (energyCount(s) === 2) return active({ ...s, scene: 'bus', phase: 'full', phaseMs: 0, toast: null });
    return say(active({ ...s, scene: 'bus', phase: 'need', phaseMs: 0 }), '에너지를 더 모아 와!');
  }
  if (s.energy[station]) return say(s, '여기는 벌써 했어!');
  const started = station === 'yeongcha' ? s.y.pumps > 0 : s.w.deg > 0;
  return active({ ...s, scene: station, phase: started ? 'play' : 'guide', phaseMs: 0, toast: null });
}

function onPump(s) {
  if (s.scene === 'water' && s.phase !== 'done') return say(s, '여기서는 좌우로 왔다 갔다 해 볼까?');
  // 똥버스 앞에서 미는 것은 전달 시작
  if (s.scene === 'bus' && s.phase === 'full') {
    const pushes = s.pushes + 1;
    return pushes >= GAME.pushPumps ? onPush({ ...s, pushes: 0 }) : active({ ...s, pushes });
  }
  if (s.scene !== 'yeongcha' || s.phase === 'done') return s;
  const speed = Math.min(GAME.speedMax, s.y.speed + GAME.pumpBoost);
  return active({ ...s, phase: 'play', y: { ...s.y, speed, pumps: s.y.pumps + 1 } });
}

function onRotate(s, deg) {
  if (s.scene !== 'water' || s.phase === 'done' || !(deg > 0)) return s;
  const total = Math.min(GAME.waterGoalDeg, s.w.deg + deg);
  const p = total / GAME.waterGoalDeg;
  let next = active({ ...s, phase: 'play', w: { ...s.w, deg: total, p, jets: Math.floor(total / GAME.jetDeg), spray: GAME.sprayHoldMs } });
  if (p >= 1) next = { ...next, phase: 'done', phaseMs: 0, energy: { ...next.energy, water: true } };
  return next;
}

// 물줄기 방향만 돌린다(오른쪽 +). 진행·안내 시간은 건드리지 않는다: 인정되지 않은 회전으로는 아무것도 오르지 않는다
function onAim(s, deg) {
  if (s.scene !== 'water' || s.phase === 'done' || !Number.isFinite(deg) || deg === 0) return s;
  return { ...s, w: { ...s.w, aim: s.w.aim + deg } };
}

function onPush(s) {
  if (s.scene !== 'bus' || s.phase !== 'full') return s;
  return active({ ...s, phase: 'deliver', phaseMs: 0, delivered: 0 });
}

function onTick(s, dt) {
  let n = { ...s, phaseMs: s.phaseMs + dt };
  if (n.toast) {
    n.toastMs += dt;
    if (n.toastMs >= GAME.toastMs) n.toast = null;
  }
  // 영차영차: 속도만큼 달리고 서서히 느려진다. 진행은 줄지 않는다
  if (n.scene === 'yeongcha' && n.phase === 'play') {
    const dist = Math.min(GAME.driveGoal, n.y.dist + n.y.speed * dt / 1000);
    const speed = n.y.speed * 0.5 ** (dt / GAME.speedHalfLifeMs);
    n.y = { ...n.y, dist, speed: speed < 1 ? 0 : speed, p: dist / GAME.driveGoal };
    if (n.y.p >= 1) n = { ...n, phase: 'done', phaseMs: 0, y: { ...n.y, speed: 0 }, energy: { ...n.energy, yeongcha: true } };
  }
  if (n.w.spray > 0) n.w = { ...n.w, spray: Math.max(0, n.w.spray - dt) };
  if (n.scene === 'bus') {
    if (n.phase === 'deliver') {
      n.delivered = Math.min(2, Math.floor(n.phaseMs / GAME.boltMs));
      if (n.phaseMs >= GAME.boltMs * 2 + GAME.departAfterMs) n = { ...n, phase: 'depart', phaseMs: 0 };
    } else if (n.phase === 'depart' && n.phaseMs >= GAME.departMs) {
      n = { ...n, phase: 'end', phaseMs: 0 };
    } else if (n.phase === 'end' && n.phaseMs >= GAME.endResetMs) {
      return initial();
    }
  }
  // 10초 동안 진행이 없으면 안내를 다시 띄운다
  const waiting = n.phase === 'guide' || n.phase === 'play' || n.phase === 'full';
  if (waiting) {
    n.idleMs += dt;
    if (n.idleMs >= GAME.hintMs) n.hint = true;
  }
  return n;
}

// 비상 통과(조원용): 지금 하는 것을 끝낸 것으로 친다
function onSkip(s) {
  if (s.scene === 'yeongcha' && s.phase !== 'done') {
    return { ...s, phase: 'done', phaseMs: 0, y: { ...s.y, p: 1, dist: GAME.driveGoal, speed: 0 }, energy: { ...s.energy, yeongcha: true } };
  }
  if (s.scene === 'water' && s.phase !== 'done') {
    return { ...s, phase: 'done', phaseMs: 0, w: { ...s.w, p: 1, deg: GAME.waterGoalDeg, jets: Math.floor(GAME.waterGoalDeg / GAME.jetDeg), spray: 0 }, energy: { ...s.energy, water: true } };
  }
  return onPush(s);
}

// 지금 요청하는 동작(문지기가 무엇을 기다릴지). 없으면 null
export function cueOf(s) {
  if (s.scene === 'yeongcha' && s.phase !== 'done') return 'pump';
  if (s.scene === 'water' && s.phase !== 'done') return 'spin';
  if (s.scene === 'bus' && s.phase === 'full') return 'pump';
  return null;
}

export function reduce(s, ev) {
  switch (ev.type) {
    case 'card': return onCard(s, ev.n);
    case 'pump': return onPump(s);
    case 'rotate': return onRotate(s, ev.deg);
    case 'aim': return onAim(s, ev.deg);
    case 'push': return onPush(s);
    case 'tick': return onTick(s, ev.dt);
    case 'skip': return onSkip(s);
    case 'reset': return initial();
    default: return s;
  }
}

// 아직 안 한 전시(똥버스 화면의 "…도 가 볼까요?")
export function remaining(s) {
  return ['yeongcha', 'water'].filter((k) => !s.energy[k]);
}
