// 폰 → 노트북 전송: MQTT over WSS (mqtt.js). 중계 서버를 거쳐 다른 기기로 간다.
// 토픽: ddongbus/<방>/<topic>. 상태는 QoS 0, 끊긴 동안의 것은 쌓지 않고 버린다(늘 최신 상태만 의미가 있다).
// 끊기면 mqtt.js 가 reconnectMs 간격으로 스스로 다시 붙는다.
// 중계 서버 비밀번호는 코드에 쓰지 않는다. 공개 브로커는 누구나 볼 수 있으니 카드 번호·센서 값 말고는 보내지 않는다.

const loadMqtt = () => import('mqtt').then((m) => m.default?.connect ?? m.connect);

export function createMqttTransport({ room, url, reconnectMs, connect = null }) {
  const prefix = `ddongbus/${room}/`;
  const subs = new Map(); // topic → Set<fn>
  const statusFns = new Set();
  let status = 'connecting';
  let client = null;
  let closed = false;

  const setStatus = (s) => { status = s; statusFns.forEach((fn) => fn(s)); };

  const ready = Promise.resolve(connect ?? loadMqtt()).then((connectFn) => {
    if (closed) return;
    client = connectFn(url, {
      clientId: `ddongbus_${Math.random().toString(16).slice(2, 10)}`,
      clean: true,
      reconnectPeriod: reconnectMs,
      queueQoSZero: false,
    });
    client.on('connect', () => {
      setStatus('connected');
      // 다시 붙을 때마다 구독을 다시 건다(clean 세션)
      subs.forEach((_set, topic) => client.subscribe(prefix + topic, { qos: 0 }));
    });
    client.on('reconnect', () => setStatus('connecting'));
    client.on('close', () => { if (!closed) setStatus('disconnected'); });
    client.on('error', () => {}); // 오류 뒤에는 close → 다시 연결로 이어진다
    client.on('message', (fullTopic, bytes) => {
      if (!fullTopic.startsWith(prefix)) return;
      let payload;
      try { payload = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
      subs.get(fullTopic.slice(prefix.length))?.forEach((fn) => fn(payload));
    });
  }).catch(() => setStatus('disconnected'));

  return {
    ready,
    publish(topic, payload) {
      if (!client || status !== 'connected') return; // 끊긴 동안은 버린다
      client.publish(prefix + topic, JSON.stringify(payload), { qos: 0 });
    },
    subscribe(topic, fn) {
      if (!subs.has(topic)) {
        subs.set(topic, new Set());
        if (client && status === 'connected') client.subscribe(prefix + topic, { qos: 0 });
      }
      subs.get(topic).add(fn);
      return () => subs.get(topic).delete(fn);
    },
    onStatus(fn) { statusFns.add(fn); fn(status); return () => statusFns.delete(fn); },
    close() { closed = true; client?.end(true); },
  };
}
