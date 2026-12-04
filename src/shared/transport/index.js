// 폰 → 화면 전송은 이 모듈 뒤에 숨긴다. 나머지 코드는 어느 경로인지 모른다.
// 공통 모양: { publish(topic, obj), subscribe(topic, fn), close() }
// 토픽: 'state'(폰 → 화면), 'cmd'(화면 → 폰, 조원용).
import { createLocalTransport } from './local.js';

export function createTransport({ kind, room }) {
  if (kind === 'local') return createLocalTransport(room);
  // 'mqtt'(MQTT over WSS)는 중계 서버 주소를 정한 뒤 추가한다.
  throw new Error(`모르는 전송 방식: ${kind}`);
}
