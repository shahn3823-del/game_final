// 폰 → 화면 상태 메시지 규격. 순수 계산: 화면·시계·네트워크를 쓰지 않는다(시각은 인자로).
// v2: 게임 상태(game)를 통째로 싣는다. 화면은 이것을 그대로 그린다.
export const PROTOCOL_VERSION = 2;

// game: src/core/game.js 의 상태(장면, 단계, 진행도, 에너지 …)
// card: { uid, n, count } | null   (n = 0 이면 등록 안 된 카드, count = 지금까지 읽은 카드 수)
// link: { ble: 'off'|'connected'|'disconnected', sensorHz: number, bleDrops: number, gate: 'open'|'closed' }
export function makeState({ seq, t, game, card = null, link }) {
  return { v: PROTOCOL_VERSION, seq, t, game, card, link };
}

// 받은 것이 규격에 맞으면 그대로, 아니면 null.
export function parseState(msg) {
  if (!msg || typeof msg !== 'object') return null;
  if (msg.v !== PROTOCOL_VERSION) return null;
  if (!Number.isInteger(msg.seq) || typeof msg.t !== 'number') return null;
  if (!msg.link || typeof msg.link !== 'object') return null;
  if (msg.card !== null && (typeof msg.card?.uid !== 'string' || !Number.isInteger(msg.card?.n))) return null;
  const g = msg.game;
  if (!g || typeof g.scene !== 'string' || typeof g.phase !== 'string' || !g.energy || !g.y || !g.w) return null;
  return msg;
}
