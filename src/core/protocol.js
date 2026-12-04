// 폰 → 화면 상태 메시지 규격. 순수 계산: 화면·시계·네트워크를 쓰지 않는다(시각은 인자로).
// M1 판: 연결 검증에 필요한 것만. 게임 상태(장면, 진행도, 에너지)는 M2에서 더한다.
export const PROTOCOL_VERSION = 1;

// card: { uid, n, count } | null   (n = 0 이면 등록 안 된 카드, count = 지금까지 읽은 카드 수)
// motion: 가장 최근 센서 값 그대로(녹화 CSV 열 이름) | null
// link: { ble: 'off'|'connected'|'disconnected', sensorHz: number, bleDrops: number }
export function makeState({ seq, t, card = null, motion = null, link }) {
  return { v: PROTOCOL_VERSION, seq, t, card, motion, link };
}

// 받은 것이 규격에 맞으면 그대로, 아니면 null.
export function parseState(msg) {
  if (!msg || typeof msg !== 'object') return null;
  if (msg.v !== PROTOCOL_VERSION) return null;
  if (!Number.isInteger(msg.seq) || typeof msg.t !== 'number') return null;
  if (!msg.link || typeof msg.link !== 'object') return null;
  if (msg.card !== null && (typeof msg.card?.uid !== 'string' || !Number.isInteger(msg.card?.n))) return null;
  return msg;
}
