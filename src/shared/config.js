// 기준값은 전부 여기에. 코드에 숫자를 흩어 놓지 않는다.
export const CONFIG = {
  room: 'g28',              // ?room=이름 으로 바꿈. 같은 방 이름끼리만 연결
  transport: 'local',       // 'local' = 같은 브라우저 안 BroadcastChannel. 'mqtt' 는 중계 서버를 정한 뒤 추가
  publishHz: 10,            // 폰 → 화면 상태 전송 횟수(초당)
  staleMs: 2000,            // 이 시간 동안 메시지가 없으면 화면에 "연결 확인 중"
  bleRetryMs: 2000,         // 카드 리더가 끊겼을 때 다시 연결을 시도하는 간격
  phoneRenderMs: 250,       // 폰 상태 글자를 고치는 간격
};

export function roomFromUrl(search) {
  return new URLSearchParams(search).get('room') || CONFIG.room;
}
