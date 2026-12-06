import { describe, it, expect, vi, afterAll } from 'vitest';
import { makeState, parseState, PROTOCOL_VERSION } from '../src/core/protocol.js';
import { CARD_MAP, lookupCard } from '../src/phone/ble/cards.js';
import { STATION_OF_CARD } from '../src/shared/stations.js';
import { createTransport } from '../src/shared/transport/index.js';
import { transportFromUrl } from '../src/shared/config.js';
import { initial } from '../src/core/game.js';

// 가짜 중계 서버: 같은 서버에 붙은 클라이언트끼리 토픽이 같으면 전달한다
function fakeBroker() {
  const clients = new Set();
  const connect = (url, opts) => {
    const handlers = {};
    const c = {
      url, opts, topics: new Set(), online: false,
      on(ev, fn) { handlers[ev] = fn; return c; },
      emit(ev, ...a) { handlers[ev]?.(...a); },
      subscribe(t) { c.topics.add(t); },
      publish(t, text) {
        const bytes = new TextEncoder().encode(text);
        clients.forEach((o) => { if (o.online && o.topics.has(t)) o.emit('message', t, bytes); });
      },
      end() { c.online = false; clients.delete(c); },
      up() { c.online = true; c.emit('connect'); },
      down() { c.online = false; c.topics.clear(); c.emit('close'); },
    };
    clients.add(c);
    return c;
  };
  return { connect, clients };
}

// 가짜 HM-10: 줄을 20바이트씩 끊어서 보낸다
function fakeBluetooth() {
  let notify = null;
  const listeners = {};
  const chr = { startNotifications: async () => {}, addEventListener: (_t, fn) => { notify = fn; } };
  const dev = {
    gatt: {
      connected: true,
      connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => chr }) }),
      disconnect() {},
    },
    addEventListener: (t, fn) => { listeners[t] = fn; },
  };
  const send = (text) => {
    const bytes = new TextEncoder().encode(text);
    for (let i = 0; i < bytes.length; i += 20) {
      const part = bytes.slice(i, i + 20);
      notify({ target: { value: new DataView(part.buffer) } });
    }
  };
  return { bluetooth: { requestDevice: async () => dev }, send, listeners };
}

describe('카드 리더 (rfid_module.js)', async () => {
  const fake = fakeBluetooth();
  vi.stubGlobal('navigator', { bluetooth: fake.bluetooth });
  const { RFID } = await import('../src/phone/ble/rfid_module.js');
  const uids = [];
  const states = [];
  RFID.onUid((u) => uids.push(u));
  RFID.onState((s) => states.push(s));
  await RFID.connect();
  afterAll(() => vi.unstubAllGlobals());

  it('연결되면 connected 를 알린다', () => {
    expect(RFID.supported).toBe(true);
    expect(states).toEqual(['connected']);
  });

  it('카드 3장의 줄을 받아 UID 를 넘긴다', () => {
    uids.length = 0;
    fake.send('UID: A1 3C 4E 07\r\nUID: 75 07 43 07\r\nUID: D9 35 49 07\r\n');
    expect(uids).toEqual(['A1 3C 4E 07', '75 07 43 07', 'D9 35 49 07']);
  });

  it('20바이트로 끊긴 7바이트 UID 줄(27바이트)도 한 줄로 모은다', () => {
    uids.length = 0;
    fake.send('UID: 04 A1 B2 C3 D4 E5 F6\r\n');
    expect(uids).toEqual(['04 A1 B2 C3 D4 E5 F6']);
  });

  it('UID 줄이 아닌 것은 버리고, 소문자는 대문자로 바꾼다', () => {
    uids.length = 0;
    fake.send('OK\r\nhello\r\nUID: a1 3c 4e 07\r\n');
    expect(uids).toEqual(['A1 3C 4E 07']);
  });

  it('끊기면 disconnected 를 알린다', () => {
    fake.listeners.gattserverdisconnected();
    expect(states.at(-1)).toBe('disconnected');
  });
});

describe('카드 표', () => {
  it('확정된 UID 3개가 1·2·3번이고, 1 영차영차 · 2 똥버스 · 3 물이퐁퐁', () => {
    expect(CARD_MAP).toEqual({ 'A1 3C 4E 07': 1, '75 07 43 07': 2, 'D9 35 49 07': 3 });
    expect(STATION_OF_CARD).toEqual({ 1: 'yeongcha', 2: 'bus', 3: 'water' });
  });
  it('등록 안 된 카드는 0번', () => {
    expect(lookupCard('00 11 22 33')).toEqual({ uid: '00 11 22 33', n: 0 });
  });
});

describe('상태 메시지 규격', () => {
  const link = { ble: 'connected', bleDrops: 0, sensorHz: 60, gate: 'closed' };
  const game = initial();
  it('만든 메시지는 JSON 으로 오가도 검사를 통과한다(게임 상태 포함)', () => {
    const s = makeState({ seq: 7, t: 1000, game, card: { uid: 'A1 3C 4E 07', n: 1, count: 1 }, link });
    expect(s.v).toBe(PROTOCOL_VERSION);
    expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('같은 입력이면 같은 결과', () => {
    expect(makeState({ seq: 1, t: 5, game, link })).toEqual(makeState({ seq: 1, t: 5, game, link }));
  });
  it('규격에 안 맞으면 null', () => {
    const v = PROTOCOL_VERSION;
    expect(parseState(null)).toBeNull();
    expect(parseState({ v: 99, seq: 1, t: 1, game, card: null, link })).toBeNull();
    expect(parseState({ v, seq: 'x', t: 1, game, card: null, link })).toBeNull();
    expect(parseState({ v, seq: 1, t: 1, game, card: { uid: 5 }, link })).toBeNull();
    expect(parseState({ v, seq: 1, t: 1, card: null, link })).toBeNull();
  });
});

describe('전송 (mqtt, 가짜 중계 서버)', () => {
  const make = (broker, room) => createTransport({
    kind: 'mqtt', room, mqttUrl: 'wss://example.invalid/mqtt', mqttReconnectMs: 2000, connect: broker.connect,
  });

  it('같은 방끼리만 받고, 토픽은 ddongbus/<방>/state', async () => {
    const broker = fakeBroker();
    const phone = make(broker, 'r1');
    const screen = make(broker, 'r1');
    const other = make(broker, 'r2');
    await Promise.all([phone.ready, screen.ready, other.ready]);
    const got = [];
    const gotOther = [];
    screen.subscribe('state', (m) => got.push(m));
    other.subscribe('state', (m) => gotOther.push(m));
    broker.clients.forEach((c) => c.up());
    phone.publish('state', { seq: 1 });
    expect(got).toEqual([{ seq: 1 }]);
    expect(gotOther).toEqual([]);
    const screenClient = [...broker.clients][1];
    expect([...screenClient.topics]).toEqual(['ddongbus/r1/state']);
    expect(screenClient.opts.reconnectPeriod).toBe(2000);
    expect(screenClient.opts.queueQoSZero).toBe(false);
  });

  it('연결 전과 끊긴 동안 보낸 것은 버리고, 다시 붙으면 구독을 다시 건다', async () => {
    const broker = fakeBroker();
    const phone = make(broker, 'r3');
    const screen = make(broker, 'r3');
    await Promise.all([phone.ready, screen.ready]);
    const [pc, sc] = [...broker.clients];
    const got = [];
    const status = [];
    screen.subscribe('state', (m) => got.push(m));
    screen.onStatus((s) => status.push(s));
    phone.publish('state', { seq: 1 }); // 아직 연결 전
    pc.up(); sc.up();
    phone.publish('state', { seq: 2 });
    sc.down();                          // 화면 쪽이 끊김
    phone.publish('state', { seq: 3 });
    sc.emit('reconnect'); sc.up();      // 다시 붙음
    phone.publish('state', { seq: 4 });
    pc.down();                          // 폰 쪽이 끊김
    phone.publish('state', { seq: 5 });
    expect(got).toEqual([{ seq: 2 }, { seq: 4 }]);
    expect(status).toEqual(['connecting', 'connected', 'disconnected', 'connecting', 'connected']);
  });

  it('JSON 이 아닌 메시지는 버린다', async () => {
    const broker = fakeBroker();
    const screen = make(broker, 'r4');
    await screen.ready;
    const [sc] = [...broker.clients];
    const got = [];
    screen.subscribe('state', (m) => got.push(m));
    sc.up();
    sc.publish('ddongbus/r4/state', 'not json');
    sc.publish('ddongbus/r4/state', '{"seq":9}');
    expect(got).toEqual([{ seq: 9 }]);
  });
});

describe('전송 (local)', () => {
  it('같은 방끼리만 받는다', async () => {
    const phone = createTransport({ kind: 'local', room: 't1' });
    const screen = createTransport({ kind: 'local', room: 't1' });
    const other = createTransport({ kind: 'local', room: 't2' });
    const got = [];
    const gotOther = [];
    screen.subscribe('state', (m) => got.push(m));
    other.subscribe('state', (m) => gotOther.push(m));
    phone.publish('state', { seq: 1 });
    phone.publish('cmd', { type: 'reset' });
    await new Promise((r) => setTimeout(r, 50));
    expect(got).toEqual([{ seq: 1 }]);
    expect(gotOther).toEqual([]);
    [phone, screen, other].forEach((t) => t.close());
  });
  it('전송 방식 고르기: ?tx= 가 먼저, 없으면 개발은 local, 배포는 mqtt', () => {
    expect(transportFromUrl('?tx=local', false)).toBe('local');
    expect(transportFromUrl('?tx=mqtt', true)).toBe('mqtt');
    expect(transportFromUrl('?tx=nope', false)).toBe('mqtt');
    expect(transportFromUrl('', true)).toBe('local');
    expect(transportFromUrl('', false)).toBe('mqtt');
  });
  it('모르는 전송 방식은 오류', () => {
    expect(() => createTransport({ kind: 'nope', room: 'x' })).toThrow();
  });
});
