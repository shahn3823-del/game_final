// 이 노트북이 맡은 전시에서 보여 줄 상태를 고른다(그리기만, 진행 계산이 아님).
// 다른 전시를 하는 동안에는 대기 화면(idle), 이미 끝낸 전시면 완료 화면(done).
import { energyCount } from '../core/game.js';

export function viewFor(station, s) {
  if (station === 'all' || s.scene === station) return s;
  if (station === 'bus') return { ...s, scene: 'bus', phase: energyCount(s) === 2 ? 'ready' : 'wait', toast: null };
  return { ...s, scene: station, phase: s.energy[station] ? 'done' : 'idle', toast: null, hint: false };
}
