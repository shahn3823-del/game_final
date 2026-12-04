# 할 일 (Claude Code가 단계마다 갱신)

상태: `[ ]` 안 함 · `[~]` 하는 중 · `[x]` 끝(시험 통과) · `[사람]` 실제 기기로 사람이 확인

## M0 뼈대
- [x] Vite 프로젝트(`package.json`, `vite.config.js`의 `base`를 저장소 이름에 맞춤), `index.html` → `/phone/`, `/screen/` 링크 — `npm run build` 통과(12/4)
- [x] `public/img/`(이미 있음), `src/screen/assets.js`(이미 있음) 연결, `preloadAll()` — 시험이 그림 43개 경로가 실제 파일인지 확인
- [x] Jua 글꼴(`public/fonts/`, SIL OFL), 종이 결 덮개 CSS(`docs/reference/paper_screens/screens_source.html`의 `.screen::after`) — `src/styles/base.css`
- [x] Vitest 시험(`tests/smoke.test.js`, 2개 통과)
- [x] GitHub Pages 배포(`.github/workflows/deploy.yml`) — https://shahn3823-del.github.io/game_final/ , 노트북 크롬에서 `/phone/`, `/screen/` 열림 확인(12/4)
- [사람] 폰 크롬에서 `/phone/` 열림

## M1 연결 검증
- [x] 폰 한 페이지: 센서 + 카드 리더(`rfid_module.js`) + 화면 전송(transport) 동시에 — 시험 14개 통과, 노트북 크롬 두 탭에서 가짜 카드(`/phone/?sim=1`)로 확인(12/4). 실제 폰·리더는 미확인
- [x] 전송 `local`(같은 브라우저 안 BroadcastChannel), 끊기면 자동 재연결, 화면의 "연결 확인 중"
- [x] 전송 `mqtt`(폰 → 노트북, mqtt.js 5.17.0). 개발용 공개 브로커 `wss://broker.hivemq.com:8884/mqtt`(`src/shared/config.js`의 `mqttUrl`). 배포본 기본은 `mqtt`, `npm run dev`는 `local`, `?tx=local|mqtt`로 바꿈 — 시험 18개 통과, 노트북 두 탭이 실제 브로커를 거쳐 가짜 카드를 주고받음(12/4). 실제 폰 → 노트북은 미확인
- [ ] 시연 날 쓸 전용 중계 서버 주소 정하기(공개 브로커는 누구나 볼 수 있고 가동 보장이 없음). 비밀번호는 코드에 쓰지 않음
- [사람] 폰에서 `docs/DEVICE_CHECKLIST.md`의 M1 표 확인(센서 + 카드 3장 + 10분)
- [사람] 카드 3장이 노트북 화면에 글자로 뜨고 10분 끊기지 않음(폰 `/phone/`, 노트북 `/screen/?station=all`)

## 터치 체험판 (`/play/`, 12/5 추가: 디자인·재미·구조를 카드 리더 없이 보기)
- [x] 한 화면에서 터치만으로 전체 흐름: 카드 버튼 3개(카드 찍기 대신), 영차영차(위아래 쓸기) · 물이퐁퐁(원 그리기) · 똥버스 전달(오른쪽으로 밀기), 왼쪽 위에 폰 계기판 축소판. 흐름 계산 `src/play/game.js`, 시험 12개(`tests/play.test.js`). 노트북 크롬에서 키보드·마우스로 끝 화면까지 확인(12/5). 폰 터치는 미확인
- 실제 판과 다른 점: 판단(문지기·모델·규칙 섀도)과 `loop_log`가 없다. 터치는 곧바로 인정한다. 기준값(`PLAY`)은 터치용이라 실제 의자 값이 아니다. `?fast=1`은 짧은 판
- [사람] 폰(가로)에서 손가락으로 해 보고 재미·길이·문구 의견 주기

## M2 판단 (`src/core/`)
- [ ] 세기 3종(영차, 회전량, 앞으로 밀기), 문지기(gate), 상태 기계, 메시지 규격, 시험
- [ ] `?sim=1` 키보드로 시작 → 영차영차 → 물이퐁퐁 → 똥버스 전달까지

## M3 화면 (`docs/ASSETS.md` 대로)
- [ ] 무대: 1920×1080 고정 좌표, 화면 크기에 맞춰 비율 유지 확대·축소
- [ ] 영차영차 Y0 대기 · Y1 안내 · Y2 주행(CSS 3D 건물·길, `docs/reference/drive_3d_demo/`) · Y3 도착
- [ ] 물이퐁퐁 W0 · W1 · W2(작물 3단계, 물줄기 1.2초) · W3 수확
- [ ] 똥버스 B0 · B1 · B2 · B3 · B4, 상상이 5포즈
- [ ] 폰 P0~P4 (% 원, 에너지 2칸)
- [ ] `paper_screens/` 와 나란히 스크린샷 비교

## M4 실제 동작
- [사람] 실제 의자에서 기준값 조정, 물이퐁퐁 "회전"이 완전 회전인지 비틀기인지 확정
- [ ] 모델 연결(라벨 확인 전엔 `gate.model = off`), 측정 모드, `loop_log`

## M6 시연 준비
- [ ] 비상 통과, 카드 대신 시작, 처음으로(아이 화면엔 숨김)
- [사람] 30분 연속 가동
- [ ] README 빠른 시작
