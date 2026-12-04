import { describe, it, expect, vi, afterAll } from 'vitest';
import { makeState, parseState, PROTOCOL_VERSION } from '../src/core/protocol.js';
import { CARD_MAP, lookupCard } from '../src/phone/ble/cards.js';
import { STATION_OF_CARD } from '../src/shared/stations.js';
import { createTransport } from '../src/shared/transport/index.js';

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
  const link = { ble: 'connected', bleDrops: 0, sensorHz: 60 };
  it('만든 메시지는 검사를 통과한다', () => {
    const s = makeState({ seq: 7, t: 1000, card: { uid: 'A1 3C 4E 07', n: 1, count: 1 }, link });
    expect(s.v).toBe(PROTOCOL_VERSION);
    expect(parseState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('같은 입력이면 같은 결과', () => {
    expect(makeState({ seq: 1, t: 5, link })).toEqual(makeState({ seq: 1, t: 5, link }));
  });
  it('규격에 안 맞으면 null', () => {
    expect(parseState(null)).toBeNull();
    expect(parseState({ v: 99, seq: 1, t: 1, card: null, link })).toBeNull();
    expect(parseState({ v: 1, seq: 'x', t: 1, card: null, link })).toBeNull();
    expect(parseState({ v: 1, seq: 1, t: 1, card: { uid: 5 }, link })).toBeNull();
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
  it('모르는 전송 방식은 오류', () => {
    expect(() => createTransport({ kind: 'nope', room: 'x' })).toThrow();
  });
});
