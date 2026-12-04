// 인수인계서(docs/RFID_HANDOFF_v1.1.md 6장)의 rfid_module.js 그대로. 고치지 않는다.
// 덧붙인 것은 맨 아래 export 한 줄뿐(ES 모듈로 불러오기 위해).
// 카드 표(CARD_MAP)는 ./cards.js 에 있다.
// 이 파일은 센서 모듈(../sensors/motion.js)을 부르지 않고, IMU 값을 건드리지 않는다.
const RFID = (() => {
  const SVC = 0xffe0, CHR = 0xffe1;
  let dev = null, buf = '';
  let onUid = () => {}, onState = () => {};
  async function attach() {
    const server = await dev.gatt.connect();
    const chr = await (await server.getPrimaryService(SVC)).getCharacteristic(CHR);
    await chr.startNotifications();
    chr.addEventListener('characteristicvaluechanged', e => {
      buf += new TextDecoder().decode(e.target.value);
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        const m = line.match(/^UID:\s*([0-9A-F]{2}(?: [0-9A-F]{2})+)$/i);
        if (m) onUid(m[1].toUpperCase());
      }
      if (buf.length > 200) buf = '';
    });
    onState('connected');
  }
  return {
    async connect() {   // 버튼 클릭 안에서 호출
      dev = await navigator.bluetooth.requestDevice({
        filters: [{ services: [SVC] }, { namePrefix: 'HM' }, { namePrefix: 'BT05' }],
        optionalServices: [SVC]
      });
      dev.addEventListener('gattserverdisconnected', () => onState('disconnected'));
      await attach();
    },
    async reconnect() { if (dev) { buf = ''; await attach(); } },
    disconnect() { if (dev && dev.gatt.connected) dev.gatt.disconnect(); },
    onUid(fn) { onUid = fn; },
    onState(fn) { onState = fn; },
    get supported() { return !!navigator.bluetooth; }
  };
})();

export { RFID };
