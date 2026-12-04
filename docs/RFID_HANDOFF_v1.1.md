# G28 리니: RFID · 블루투스 연결 인수인계서

- 버전: v1.1 (2026-12-01) — 실제 카드 3장 수신 확인, 카드 → 1·2·3번 게임 확정
- 이전: v1.0 (2026-12-01)
- 읽는 사람: RFID를 리니 게임 웹앱에 연결할 조원과 그 조원의 Claude
- 같은 내용의 PDF: `G28_RFID_블루투스_인수인계.pdf` (배선가이드 3쪽 부록 포함). 파일 묶음: `G28_RFID_인수인계.zip` (RFID_BLE_Test.ino, rfid_ble_test.html, rfid_module.js, 배선가이드 PDF, 인수인계 PDF). 둘 다 사용자가 조원에게 전달.

## 0. Claude에게: 먼저 읽을 것

1. `G28_데이터수집_앱개발_인수인계.md`, `imu-data-collection-decisions.md`의 확정 사항이 우선이다. 특히 6.5절: 센서 읽기 모듈 분리, 블루투스 코드가 IMU 값(중력 포함 가속도, rotationRate 원래 값, event.timeStamp)을 건드리지 않는다.
2. 카드 읽기 → 블루투스 → 휴대폰 웹앱 수신은 **12/1에 실제로 확인**했다. 게임 앱 연결, 장시간 전원 유지는 아직이다(8장). 확인하지 않은 것은 "미확인"이라고 적는다.
3. 게임 앱을 고칠 때는 기존 파일을 먼저 읽고, 무엇을 왜 바꾸는지 사용자에게 먼저 보여 준다.
4. 블루투스 통신 형식(4장)과 카드 → 게임 번호 표(3.5장)는 확정이다. 바꾸려면 사용자에게 먼저 제안한다.

## 1. 한 줄 요약

아두이노 UNO + RC522로 RFID 카드 UID를 읽어 HM-10(BLE)으로 휴대폰 웹앱에 실시간 전송하는 부분까지 만들었고, **12/1 실제 카드 3장으로 휴대폰 수신까지 확인**했다. 카드 3장 = **1번·2번·3번 게임**(3.5장). 다음 단계: 게임 웹앱에서 UID를 받아 해당 번호 게임으로 연결. 각 게임의 내용은 게임 담당이 정한다.

구성: RC522 →(SPI, 레벨 변환 경유)→ Arduino UNO →(UART 9600, D2/D3)→ HM-10 ~(BLE, FFE0/FFE1)~ 안드로이드 크롬 웹앱(게임 + 내장 IMU).

## 2. 부품 (디바이스마트)

| 부품 | 상품 | 사양(판매 페이지 기준) |
| --- | --- | --- |
| RFID | RFID-RC522 [SZH-EK040] (no=1279308) | MFRC522, ISO14443A 13.56MHz, 카드·키링 포함, 3.3V |
| 블루투스 | HM-10 BLE 4.0 [SZH-EK108] (no=1384572) | UART, 2.5~3.3V 최대 50mA. 판매처 답변: I/O 5V 이하 가능, 전원 3.3V 권장. 6핀 브레이크아웃 |
| 레벨 변환 | 5V-3V 4채널 [VLT-VC004] (no=15959355) | HV1 HV2 HV GND HV3 HV4 / LV1 LV2 LV GND LV3 LV4 |

OEM 호환품이라 칩이 바뀔 수 있음. RC522 버전 0x88(호환 칩)도 정상일 수 있음.

## 3. 배선

| 우노 | 경유 | 대상 |
| --- | --- | --- |
| D10 | HV1→LV1 | RC522 SDA |
| D13 | HV2→LV2 | RC522 SCK |
| D11 | HV3→LV3 | RC522 MOSI |
| D9 | HV4→LV4 | RC522 RST |
| D12 | 직결 | RC522 MISO |
| D2 | 직결 | HM-10 TXD |
| D3 | 직결 | HM-10 RXD |
| 5V | — | 레벨 변환 HV (5V는 여기만) |
| 3.3V | — | 레벨 변환 LV, RC522 3.3V, HM-10 VCC |
| GND | — | 전부 공통 |

미연결: RC522 IRQ, HM-10 STATE·BRK. 레벨 변환 모듈(풀업 방식)이 SPI 속도를 못 따라가 RC522 버전이 0x00/0xFF로 나오면 RC522 신호 4개를 우노에 직결해 확인(흔히 쓰이나 데이터시트상 5V 허용은 아님).

## 3.5 카드 → 게임 번호 (12/1 확정)

| 카드 UID | 게임 | 읽은 시각 (12/1) |
| --- | --- | --- |
| `A1 3C 4E 07` | 1번 게임 | 16:12:23 |
| `75 07 43 07` | 2번 게임 | 16:12:35 |
| `D9 35 49 07` | 3번 게임 | 16:12:54 |

- 세 카드 모두 4바이트 UID. 게임 앱은 위 문자열(대문자, 공백 구분)과 정확히 비교.
- 테스트 웹앱에서 붙인 이름("1번 게임" 등)은 시험한 휴대폰 브라우저에만 저장됨. 게임 앱에는 CARD_MAP으로 코드에 직접 넣는다.
- 카드에 번호를 적어 두기. 분실 시 새 카드 UID를 테스트 웹앱으로 읽어 표 수정.
- 1·2·3번 게임이 각각 어떤 게임인지는 이 문서에서 정하지 않는다.
- 시험 화면 오른쪽 위 "연결 끊김"은 카드 3장을 읽은 뒤의 상태로, 원인은 기록되지 않음(8.2 보조배터리 꺼짐일 수 있음).

## 4. 블루투스 통신 규격 (약속)

- 아두이노↔HM-10: UART 9600, SoftwareSerial RX=D2, TX=D3
- BLE 서비스/특성: 0xFFE0 / 0xFFE1 (notify + write). 기기 이름 보통 `HMSoft`(호환품 `BT05` 등)
- 메시지: 카드 1장 = 한 줄 `UID: A1 3C 4E 07\r\n` (16진 대문자 2자리, 공백 구분, 4 또는 7바이트)
- HM-10은 20바이트씩 끊어 보냄(7바이트 UID 줄 = 27바이트 → 두 조각). 받는 쪽은 `\n`까지 모아서 처리
- 읽은 뒤 PICC_HaltA + 0.5초 쉼: 계속 대고 있으면 다시 안 읽고, 떼었다 대면 읽는 것이 의도(실제 미확인)
- 폰→아두이노: 지금 안 씀(FFE1 write → 아두이노 bt.read()로 받을 수 있음)

## 5. 아두이노 스케치 `RFID_BLE_Test.ino`

- 라이브러리: MFRC522 (GithubCommunity / miguelbalboa)
- 시작 시 RC522 버전 확인(시리얼 9600), 실패면 RFID 읽기 생략하고 블루투스 중계만
- 안테나 이득 최대(RxGain_max)
- 시리얼 모니터 "line ending 없음"에서 `AT` → `OK`면 HM-10 정상(폰 연결 중엔 AT가 폰으로 감)
- 보조배터리 꺼짐 방지: 5초마다 0.5초 D4 HIGH(KEEP_PERIOD_MS, KEEP_PULSE_MS). 트랜지스터 회로 없으면 효과 없음(해도 없음). 12/1 시험은 이 코드를 넣기 전 버전
- D13은 SCK라 내장 LED로 쓰면 안 됨(초기 스케치 RFID_Test.ino는 이 문제로 폐기)

## 6. 게임 웹앱 연결

조건:
- 안드로이드 크롬 + HTTPS(GitHub Pages)만. 로컬 파일·Claude 아티팩트(샌드박스)에서는 블루투스 막힘. 아이폰 Safari 미지원.
- requestDevice()는 버튼 클릭 이벤트 안에서만. 끊긴 뒤 gatt.connect() 재연결은 클릭 없이 가능.
- 새로고침하면 기기 다시 선택. getDevices() 자동 재연결은 안드로이드 크롬에서 미확인.
- 블루투스 코드는 IMU 센서 모듈과 분리. 시연 폰 = 녹화 폰(확정), 블루투스 켜기.
- 테스트 웹앱 원래 이름이 index.html이라 녹화 앱(rec-v1.1)과 헷갈림 → `rfid_ble_test.html`로 바꿈. 녹화 앱 저장소 index.html을 덮어쓰지 말 것.

연결 코드 (`rfid_module.js`, 문법·20바이트 조각 파싱 시험 통과, 게임 앱에는 아직 안 붙임):

```js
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

// 카드 → 게임 번호 (12/1 확정)
const CARD_MAP = {
  'A1 3C 4E 07': 1,   // 1번 게임
  '75 07 43 07': 2,   // 2번 게임
  'D9 35 49 07': 3    // 3번 게임
};
// RFID.onUid(uid => {
//   const n = CARD_MAP[uid];
//   if (n) game.selectGame(n);   // 함수 이름은 게임 앱 구조에 맞춤
//   else showMsg('등록되지 않은 카드: ' + uid);
// });
```

작업 순서 제안: ①② (완료) 폰 수신 확인, 카드 3장 UID 기록 ③ 게임 앱에 모듈 + [RFID 연결] 버튼(CARD_MAP은 채워져 있음), 카드 → 해당 번호 게임으로 넘어가게 연결 ④ 끊김 표시·자동 재연결, 블루투스 없이도 게임 동작 확인.

## 7. 아직 정할 것

- (결정) 카드 3장 = 1·2·3번 게임 선택(3.5장)
- 게임 진행 중 다른 카드를 대면: 바로 바꿀지, 무시할지, 확인받을지
- 등록 안 된 카드를 대면 화면에 무엇을 보여 줄지
- 리더·아두이노·배터리 위치(아이 손 닿는 곳, 폰 IMU에 진동·충격 없는 곳)
- 전원(8.2) 해결 방법
- 같은 카드 연속 인식 시 게임 쪽에서 무시할지

## 8. 현재 상태와 알려진 문제

| 항목 | 상태 |
| --- | --- |
| 부품 사양·핀 | 확인 (판매 페이지, 상품 이미지, 판매처 답변) |
| 연결 코드 줄 나누기 | 확인 (PC Node, 20바이트 조각, 4·7바이트 UID) |
| 카드 읽기 → 블루투스 → 폰 수신 | 확인: 12/1 16:12, 안드로이드 폰 테스트 웹앱에서 카드 3장 UID 수신·이름 표시 |
| 아두이노 스케치 | 확인(위 시험). 단 D4 깨우기 펄스 추가 전 버전. 펄스 추가 버전은 미확인 |
| 배선 방식 | 기록 없음: 시험 때 레벨 변환 경유인지 직결인지, RC522 버전 값 |
| 게임 앱 연결 | 안 함(인수자 작업) |
| 전원 장시간 유지 | 미해결: 보조배터리가 잔량이 있어도 꺼짐(8.2) |

인수자 확인 순서: ① 같은 회로로 카드 3장 다시 읽기 ② 8.2 방법으로 전원 바꿔 10분 이상 유지 ③ 게임 앱에서 카드별 1·2·3번 게임 열림 ④ 끊김 시 자동 재연결·화면 표시.

### 8.2 보조배터리 꺼짐 (미해결)

추정 원인: 저전류 자동 꺼짐. 회로 약 70~90mA로 꺼짐 기준(제품마다, 대략 50~100mA) 근처. 해당 배터리에 저전류 모드 없음(사용자 확인). 트랜지스터 없음.

대안: 남는 포트에 USB 선풍기·LED 같이 꽂기 / 다른 보조배터리 / AA 6개 → DC 잭(또는 AA 3개 → 5V 핀, USB 동시 연결 금지) / 폰 OTG 전원 / 2N2222+1kΩ+33Ω 펄스(스케치 D4 준비됨) / D5·D6·D7·A0·A1·A2에 220Ω(약 100mA, 스케치 미적용). 전원 넣고 일정 시간 뒤 꺼지면 자동 꺼짐, 카드·연결 순간이면 케이블 전압 강하 의심.

### 8.3 기타

- HM-10이 목록에 없음: 다른 기기에 연결돼 있으면 광고 안 함. 위치 권한·블루투스 확인. 안드로이드 설정에서 페어링하지 않고 크롬 선택 창에서 고름.
- AT 무응답: 판매처 게시판에도 사례(일부 불량). TX/RX 엇갈림(HM-10 TXD→D2) 먼저 확인.
- 카드 인식 불량: 안테나에 붙이기, 핀헤더 납땜, 금속 위 피하기.
