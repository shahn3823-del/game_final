# 데이터

녹화 CSV는 `data/raw/`에 넣는다. 이 폴더는 저장소에 올라가지 않는다(`.gitignore`).

- 파일 이름: `MMDD_장소_사람_동작_방식_NN.csv` (`/record/` 화면이 붙여 주는 이름 그대로. 바꾸지 않는다)
- 사람은 `P1`~`P6`. 이름·학번을 쓰지 않는다
- 학습·평가에는 `mix` 방식 파일만 쓴다. `onoff` 파일은 넣어 두되 학습에는 쓰지 않는다

## 순서

```
npm run qa                    # 품질 검사 → out/qa.md
npm run train -- --test P6    # 처음 한 번: 시험용 사람을 정하고 학습 (data/split.json 에 남음)
npm run train                 # 그다음부터
npm run evaluate              # 시험용 사람의 데이터를 연다. 한 번만 (data/TEST_OPENED.json 에 남음)
```

- `train`은 시험용 사람의 데이터를 쓰지 않는다. 한 사람씩 빼는 교차검증으로 후보를 고르고 `public/model/model.json`, `out/train_report.md`, `model/model_card.md`를 쓴다
- `evaluate`는 모델과 규칙 기준선(`baseline/rules.js`)을 같은 창에서 비교해 `out/test_report.md`를 쓴다. 다시 돌리려면 `--again`이 필요하고 횟수가 보고서에 남는다
- 시험용 사람은 녹화 전에 정하고 바꾸지 않는다. 기준값·특징을 고칠 때는 시험용을 뺀 데이터만 본다
- `public/model/model.json`이 있으면 폰(`/phone/`)의 문지기가 모델을 쓴다. `/phone/?gate=rule`은 규칙만
