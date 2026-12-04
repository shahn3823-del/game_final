// 같은 브라우저(같은 기기, 같은 주소)의 창끼리만 통하는 전송. 개발·시험용.
// 폰에서 노트북으로는 가지 않는다. 그건 MQTT 전송이 맡는다.
export function createLocalTransport(room) {
  const ch = new BroadcastChannel(`ddongbus:${room}`);
  const subs = new Map(); // topic → Set<fn>
  ch.onmessage = (e) => {
    const { topic, payload } = e.data ?? {};
    subs.get(topic)?.forEach((fn) => fn(payload));
  };
  return {
    publish(topic, payload) { ch.postMessage({ topic, payload }); },
    subscribe(topic, fn) {
      if (!subs.has(topic)) subs.set(topic, new Set());
      subs.get(topic).add(fn);
      return () => subs.get(topic).delete(fn);
    },
    onStatus(fn) { fn('connected'); return () => {}; },
    close() { ch.close(); },
  };
}
