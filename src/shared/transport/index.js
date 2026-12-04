// 폰 → 화면 전송은 이 모듈 뒤에 숨긴다. 나머지 코드는 어느 경로인지 모른다.
// 공통 모양: { publish(topic, obj), subscribe(topic, fn), onStatus(fn), close() }
// 상태: 'connecting' | 'connected' | 'disconnected'
// 토픽: 'state'(폰 → 화면), 'cmd'(화면 → 폰, 조원용).
import { createLocalTransport } from './local.js';
import { createMqttTransport } from './mqtt.js';

export function createTransport({ kind, room, mqttUrl, mqttReconnectMs, connect }) {
  if (kind === 'local') return createLocalTransport(room);
  if (kind === 'mqtt') return createMqttTransport({ room, url: mqttUrl, reconnectMs: mqttReconnectMs, connect });
  throw new Error(`모르는 전송 방식: ${kind}`);
}
