// 기준값은 전부 여기에. 코드에 숫자를 흩어 놓지 않는다.
export const CONFIG = {
  room: 'g28',              // ?room=이름 으로 바꿈. 같은 방 이름끼리만 연결
  transport: 'mqtt',        // 기본 전송. 'mqtt' = 중계 서버를 거쳐 폰 → 노트북. ?tx=local|mqtt 로 바꿈
  devTransport: 'local',    // npm run dev 일 때 기본. 'local' = 같은 브라우저 안 BroadcastChannel
  mqttUrl: 'wss://broker.hivemq.com:8884/mqtt', // 개발용 공개 브로커(가입·비밀번호 없음, 누구나 볼 수 있음). 시연 날엔 주소만 바꾼다
  mqttReconnectMs: 2000,    // 중계 서버가 끊겼을 때 다시 연결을 시도하는 간격
  publishHz: 10,            // 폰 → 화면 상태 전송 횟수(초당)
  staleMs: 2000,            // 이 시간 동안 메시지가 없으면 화면에 "연결 확인 중"
  smoothMaxMs: 400,         // 화면이 메시지 사이를 이어 그리는 최대 시간(이보다 오래 안 오면 멈춤)
  logMaxRows: 50000,        // loop_log 를 폰에 쌓아 두는 최대 줄 수(0.5초에 한 줄, 약 7시간)
  logSaveMs: 30000,         // loop_log 를 폰 안(localStorage)에 적어 두는 간격
  logKeep: 5,               // 폰 안에 남겨 두는 실행 수(오래된 것부터 지움)
  tickMs: 50,           // 폰이 게임 시간을 흘리는 간격
  bleRetryMs: 2000,         // 카드 리더가 끊겼을 때 다시 연결을 시도하는 간격
  phoneRenderMs: 250,       // 폰 상태 글자를 고치는 간격
};

export function roomFromUrl(search) {
  return new URLSearchParams(search).get('room') || CONFIG.room;
}

// 전송 방식: ?tx= 가 있으면 그것, 없으면 개발 서버에서는 devTransport, 배포본에서는 transport
export function transportFromUrl(search, isDev = false) {
  const tx = new URLSearchParams(search).get('tx');
  if (tx === 'local' || tx === 'mqtt') return tx;
  return isDev ? CONFIG.devTransport : CONFIG.transport;
}
