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

## 학습용 녹화 (`/record/`, 12/6 추가)
- [x] 녹화 화면: 사람 P1~P6 · 동작 5개(`pump` `spin` `dance` `move` `still`) · 방식(`mix` 20초씩 3가지 / `onoff` 3초 하고 2초 쉬기), 60초, 확정 CSV 형식, 품질 검사(45Hz 미만·200ms 끊김 3회 이상·짧은 녹화 제외), 파일 이름 `MMDD_장소_사람_동작_방식_NN.csv` — 시험 10개. 실제 폰에서는 미확인
- [사람] 녹화 전에: 주 지표 선언을 Slack에, 시험용 1명 정하기, 홈룸 교수 확인
- [사람] 6명 × 5동작 × 3파일(최소 90파일) + 1명당 `onoff` 2파일. 폰은 시연 거치 자세 그대로
- [x] 학습·평가 도구(12/6): `npm run qa` · `npm run train -- --test P번호` · `npm run evaluate`(순서는 `data/README.md`). 2초 창·0.5초 간격, 특징 48개(`src/core/features.js`, 폰과 같은 코드), 랜덤 포레스트(`tools/lib/forest-train.js`, 추론 `src/core/forest.js`), 한 사람씩 빼는 교차검증, 시험용 1회 열기(`data/TEST_OPENED.json`), 파일 단위 부트스트랩 1000회, 규칙 기준선 5클래스(`baseline/rules.js`) — 시험 81개 통과. **가짜 데이터로만 돌려 봤다. 실제 녹화로는 아직 한 번도 안 돌림(성능 숫자 없음)**
- [x] 폰 연결: `public/model/model.json`이 있으면 문지기가 모델을 쓴다(`gate.model = require`), 없으면 규칙만. `?gate=rule`은 규칙만. 모델이 없는 상태로 노트북 크롬에서 폰 화면이 뜨는 것만 확인(12/6). 모델이 있는 상태는 미확인
- [사람] 녹화한 CSV를 `data/raw/`에 넣기 → Claude가 qa · train · evaluate를 돌리고 결과 보고
- [ ] 문서: 주 지표 선언, data_sheet, calibration_log, failure_log(데이터가 온 뒤)

## M2 판단 (`src/core/`)
- [x] 세기(영차·회전량 `counters.js`), 문지기(`gate.js`: 규칙, 0.5초 판단, 3초 소급, fail-safe, 규칙 섀도, `loop_log` 줄), 상태 기계(`game.js`), 메시지 규격 v2(게임 상태 포함) — 시험 65개 통과(12/6). 기준값은 전부 시작값이고 실제 의자에서는 미확인
- [x] 폰 없이 전체 흐름: `/phone/?sim=1`의 조원용 버튼(카드 대신 시작, (sim) 영차·회전, 비상 통과) + `/screen/` — 노트북 크롬 두 탭에서 시작 → 영차영차 → 물이퐁퐁 → 똥버스 전달 → 끝 확인(12/6)
- "앞으로 밀기"는 따로 세지 않는다. 똥버스 앞(에너지 2개)에서는 영차 2번이 인정되면 전달 시작(`GAME.pushPumps`)
- [ ] 앞뒤 축(`COUNT.pumpAxis = ax_g`)은 추정. 실제 의자에서 확인

## M3 화면 (`docs/ASSETS.md` 대로)
- [x] 무대: 1920×1080 고정 좌표, 화면 크기에 맞춰 비율 유지 확대·축소
- [x] 영차영차 대기 · 안내 · 주행(CSS 3D 건물·길) · 도착 — `src/screen/scenes.js`. 대기 화면도 3D 길 그대로(정지 그림 `road.png`는 안 씀)
- [x] 물이퐁퐁 대기 · 안내 · 자람(작물 3단계, 물줄기 1.2초) · 수확
- [x] 똥버스 대기 · 에너지 2개 완성 · 전달 · 출발 · 에너지 부족 · 끝, 상상이 5포즈. "에너지 2개 완성"은 따로 화면을 두지 않고 똥버스 장면 위에 안내로
- [x] 폰: % 원, 에너지 2칸, "똥버스에게 가자!", 조원용 접이식 칸
- [x] 노트북마다 `?station=yeongcha|water|bus`: 자기 전시가 아닐 때는 대기(끝낸 전시는 완료) 화면. `all`은 지금 전시를 따라감. `?debug=1`은 연결 상태 한 줄. `f` 키는 전체 화면
- [ ] `paper_screens/` 와 나란히 스크린샷 비교, 양배추 줄 겹침 조정

## M4 실제 동작
- [사람] 실제 의자에서 기준값 조정, 물이퐁퐁 "회전"이 완전 회전인지 비틀기인지 확정
- [ ] 측정 모드, `loop-stats`(모델 연결과 `loop_log`는 위 "학습용 녹화"·M2에서 함)
- [사람] 모델을 넣은 뒤 실제 의자에서: 요청 동작을 하면 문지기가 "model"로 열리고, 다른 동작·가만히 있을 때는 닫히는지

## M6 시연 준비
- [ ] 비상 통과, 카드 대신 시작, 처음으로(아이 화면엔 숨김)
- [사람] 30분 연속 가동
- [ ] README 빠른 시작
