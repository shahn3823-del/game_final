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
- [x] (12/7) 모인 녹화 한꺼번에 내보내기: [저장]하면 내려받기와 함께 이 폰의 브라우저 안(IndexedDB, `src/record/store.js`)에도 쌓인다. [드라이브로 보내기 (공유)]는 폰의 공유 창으로 CSV 전부를 넘기고, [전부 다시 내려받기], [보낸 뒤 비우기]가 있다. 자동으로 어디에도 올리지 않는다 — 노트북 크롬에서 목록 불러오기·비우기만 확인. **공유 창으로 드라이브에 올라가는지는 실제 폰에서 미확인**(노트북 크롬에는 파일 공유가 없어 못 봄)
- [x] 녹화 화면: 사람 P1~P6 · 동작 5개(`pump` `spin` `dance` `move` `still`) · 방식(`mix` 20초씩 3가지 / `onoff` 3초 하고 2초 쉬기), 60초, 확정 CSV 형식, 품질 검사(45Hz 미만·200ms 끊김 3회 이상·짧은 녹화 제외), 파일 이름 `MMDD_장소_사람_동작_방식_NN.csv` — 시험 10개. 실제 폰에서는 미확인
- [x] (12/6) **5동작 한 번에 녹화(`seq`)**: 한 파일 60초에 다섯 동작을 12초씩(준비 2초 + 동작 10초). CSV 형식은 그대로, 순서·세기는 파일 번호로 정해져 학습 도구가 구간별 라벨을 다시 계산한다(`seqPlan`, 규칙은 `data/README.md`). 기본 방식이 `seq`로 바뀜 — 시험 10개 추가(전체 98개), 노트북 크롬 `?sim=1`로 60초 끝까지 확인. 실제 폰에서는 미확인
- [x] (12/6) **거치 확인 창**(`/record/` 맨 위): 평평(수평계) · 앞으로 밀기 · 오른쪽으로 돌기. 계산은 `src/core/placement.js`. 부호 가정 2개는 실제 폰에서 미확인
- [x] (12/6) 학습 도구가 `seq` 파일을 읽고, 읽을 때 아이폰·갤럭시 차이를 폰과 같은 함수로 맞춘다(`tools/lib/dataset.js`). **다른 곳에서 고친 학습 코드가 있으면 이 파일과 합칠 때 확인할 것**
- [사람] 녹화 전에: 주 지표 선언을 Slack에, 시험용 1명 정하기, 홈룸 교수 확인
- [사람] 6명 × `seq` 15파일(순서 5가지 × 세기 3가지 = 90파일, 동작마다 창 210개/사람) + 1명당 `onoff` 2파일. 폰은 시연 거치 자세 그대로, 매번 거치 확인 통과 뒤 녹화. 날짜·장소를 나눠 2세션 이상(C2 "여러 세션")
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

## 12/6 손본 것 (시험 88개 통과, 실제 기기는 `DEVICE_CHECKLIST.md` "12/6 고친 것")
- [x] 물이퐁퐁: 물줄기가 도는 방향을 따라 돌고(`w.aim`, 오른쪽 +), 회전이 인정되는 동안 계속 나온다(`w.spray`, `GAME.sprayHoldMs`). 방향은 진행이 아니라 그림용이라 문지기를 거치지 않는다
- [x] 폰 계기판 가로 배치(눕힌 폰, 윗부분 왼쪽). 세로로 알고 있으면 통째로 90° 돌림. `?flip=1`
- [x] 아이폰·갤럭시 센서 차이: `src/core/device.js`(가속도 부호, interval 단위). 폰은 세기·특징에 넣기 직전에 맞춘다. 녹화 CSV는 받은 값 그대로
- [ ] **학습 쪽 연결(다른 곳에서 고치는 중이라 손대지 않음)**: 녹화 파일을 특징으로 바꾸기 전에 `normalizeSamples(samples)`(`src/core/device.js`)를 한 번 부른다. 안 하면 아이폰 녹화와 폰의 실제 입력이 어긋난다
- [x] 영차영차 최적화: 창문을 벽 무늬 한 장으로, 땅·길은 작게 그려 늘림, 건물 겹침 순서를 거리순으로 다시 매김(깜빡임 원인), 멀리서 서서히 나타남, 바뀐 값만 다시 그림
- [x] 똥버스: 찬 칸을 지붕 판 점선 원에 맞춤(그림에서 잰 좌표), 버스·판·칸이 한 덩어리로 숨쉼
## M4 실제 동작

- [x] (12/7) **ACDT 제출물 틀과 점검 도구**: `docs/declaration.md`, `data/data_sheet.md`, `data/labelling_protocol.md`, `docs/safety_privacy_check.md`, `docs/error_board.md`, `docs/final_report.md`, `device/README.md`, `demo/README.md`, `README.md`(영어). 잰 값이 들어갈 자리는 `[[TODO]]`로 비워 둠. `npm run labelcheck`(라벨 이중 확인: 무작위 10%·최소 12개의 신호 그림 + 답안지 → `--score`로 일치율·κ), `npm run qa`가 `out/manifest.csv`도 씀, `npm run submit-check`(남은 것 목록 → `out/submit_check.md`) — 시험 4개 추가(전체 116개). 12/7 현재 27개 중 3개만 됨: **실제 녹화·학습·30회 시험·60분 가동·실패 기록은 사람이 해야 하고 아직 없음**

- [x] (12/7) **연습용 가짜 데이터 `npm run sim`**: 사람이 한 것처럼 흔들림을 넣은 가짜 녹화 90개(6명 × 15파일, 장소 칸 `SIM`)를 `sim/raw`에 만들고 그 폴더 안에서만 qa → train → evaluate 를 돌린다. `data/`, `out/`, `public/model/model.json`은 건드리지 않고 `sim/`은 커밋하지 않는다. 보고서 맨 위에 "연습용" 문구가 붙는다 — 시험 4개 추가(전체 112개). **도구가 끝까지 도는지 보는 용도. 여기 숫자는 리포트·발표에 쓰지 않는다(실제 성능 숫자는 아직 없음)**
- [사람] 실제 의자에서 기준값 조정, 물이퐁퐁 "회전"이 완전 회전인지 비틀기인지 확정
- [x] (12/6) **측정 모드**: 폰 "조원용 → 측정"에서 시험 종류(5가지 + 무인 60분) · 전시 · 사람을 고르고 시작·끝. 시험 중에는 `loop_log`의 `session` 칸에 `_T03_small_water_P2`가 붙는다(열은 그대로). 기록은 30초마다 폰 안에도 저장 — 노트북 크롬 `?sim=1`로 30초 시험 1회 확인. 실제 폰에서는 미확인
- [x] (12/6) **`npm run loop-stats`**: `logs/loop_log*.csv` → `out/loop_stats.md`, `out/loop_trials.csv`. 완주 시간, 첫 인정 지연(중앙값·95백분위), 놓침률, 분당·시간당 잘못 인정, 가동률, 실제 대 규칙 비교. 계산은 `src/core/trials.js` — 시험 10개 추가(전체 108개). **실제 로그로는 아직 한 번도 안 돌림(숫자 없음)**
- [x] (12/6) `docs/MEASURE.md`(재는 법), `docs/calibration_log.md` · `docs/failure_log.md` 틀
- [사람] **12/9 수업 전**: `docs/MEASURE.md`대로 시험 30회(6명 × 5종류) + 무인 60분 1회 → 로그를 `logs/`에 넣기 → Claude가 `loop-stats`를 돌리고 보고. 실패는 그 자리에서 `failure_log.md`에
- [사람] 모델을 넣은 뒤 실제 의자에서: 요청 동작을 하면 문지기가 "model"로 열리고, 다른 동작·가만히 있을 때는 닫히는지

## M6 시연 준비
- [ ] 비상 통과, 카드 대신 시작, 처음으로(아이 화면엔 숨김)
- [사람] 30분 연속 가동
- [ ] README 빠른 시작
