// 측정 앱의 판단 루프. 게임(phone/main.js)과 같은 모듈을 같은 순서로 부른다. 판단 코드는 여기 없다(전부 src/core/).
//   센서 샘플마다  : normalizeSample → counters → gate.observe → 최근 2초 창에 넣기            (main.js onSample)
//   judgeMs 마다   : cueOf → features → predict → gate.judge → 인정된 만큼만 게임에 → logRow   (main.js 판단)
//   tickMs 마다    : 모은 aim → tick                                                           (main.js 게임 시간)
// 화면·시계·네트워크를 쓰지 않는다. 시각은 전부 인자로 받는다(같은 입력이면 같은 줄).
// 모델이 없거나 이 코드와 안 맞으면 만들지 못한다: 규칙만으로 잰 숫자가 섞이면 안 된다. ?gate=rule 같은 우회도 없다.
import { GATE, createGate, logRow } from '../core/gate.js';
import { initial, reduce, cueOf, percent } from '../core/game.js';
import { createCounters } from '../core/counters.js';
import { normalizeSample } from '../core/device.js';
import { features, FEATURE_NAMES, FEATURE_CFG } from '../core/features.js';
import { predict, checkModel } from '../core/forest.js';
import { kindOf, trialSession } from '../core/trials.js';
import { CARD_OF } from './plan.js';

export const TICK_MAX_DT = 250; // main.js 의 Math.min(250, now - lastTick)

// 모델을 쓸 수 없는 이유(쓸 수 있으면 null)
export function modelProblem(model) {
  if (!model) return '모델 파일(model.json)을 불러오지 못했어요';
  return checkModel(model, FEATURE_NAMES);
}
export const modelNote = (m) => `${m.classes.length}클래스 · ${String(m.meta?.trainedAt ?? '').slice(0, 10)}`;

export function createRunner({ model, platform = 'android', base }) {
  const bad = modelProblem(model);
  if (bad) throw new Error(`모델 없이는 측정하지 않아요: ${bad}`);
  const gate = createGate({ ...GATE, model: 'require' });
  const counters = createCounters();
  const recent = [];      // 최근 windowMs 의 샘플(모델 입력)
  let game = initial();
  let tOffset = null;     // 폰 시계 − 센서 시각. 첫 샘플에서 한 번
  let aim = 0;
  let lastTick = null;
  let trial = null;       // { n, kind, exhibit, person, session, startAt }
  let lines = [];
  const dispatch = (ev) => { game = reduce(game, ev); };

  return {
    // 센서 값 하나. now = 폰 시계(performance.now). 돌려주는 값: 이번 샘플에서 센 것과 맞춘 샘플
    sample(raw, now) {
      const s = normalizeSample(raw, platform);
      if (tOffset == null) tOffset = now - s.t_ms;
      const c = counters(s);
      gate.observe(s.t_ms + tOffset, c);
      recent.push(s);
      while (recent.length && s.t_ms - recent[0].t_ms > FEATURE_CFG.windowMs) recent.shift();
      aim += c.turn;
      return { c, sample: s };
    },
    // 게임 시간. 영차영차 게이지는 여기서 오른다
    tick(now) {
      if (aim) { dispatch({ type: 'aim', deg: aim }); aim = 0; }
      dispatch({ type: 'tick', dt: lastTick == null ? 0 : Math.min(TICK_MAX_DT, now - lastTick) });
      lastTick = now;
    },
    // 판단 1회. wallMs = 로그의 t_ms(앱을 연 뒤 지난 시간), clock = proc_ms 를 재는 시계
    judge(now, wallMs, clock = () => now) {
      const cue = cueOf(game);
      const x = features(recent);
      const pred = x ? predict(model, x) : null;
      const j = gate.judge(now, cue, pred);
      if (j.credited > 0) {
        if (cue === 'pump') for (let i = 0; i < j.credited; i++) dispatch({ type: 'pump' });
        else dispatch({ type: 'rotate', deg: j.credited });
      }
      let ended = null;
      let elapsed = null;
      if (trial) {
        lines.push(logRow({ t: wallMs, session: trial.session, exhibit: game.scene, state: game.phase, j, progress: percent(game) / 100, procMs: clock() - now, ble: 'off' }));
        // 시험 끝: 완주 시험은 그 전시가 끝나거나 제한 시간이 지나면, 나머지는 정해진 시간이 지나면
        const k = kindOf(trial.kind);
        elapsed = now - trial.startAt;
        if (k.expect === 'complete' && game.scene === trial.exhibit && game.phase === 'done') ended = '완주';
        else if (elapsed >= (k.durationMs ?? k.maxMs)) ended = k.expect === 'complete' ? '제한 시간' : '시간 끝';
      }
      return { j, pred, ended, elapsed };
    },
    // 시험 시작: 매번 같은 처음 상태에서 그 전시의 카드를 넣는다(main.js startTrial)
    start(t, now) {
      game = reduce(initial(), { type: 'card', n: CARD_OF[t.exhibit] });
      trial = { ...t, session: trialSession(base, t), startAt: now };
      lines = [];
      return trial;
    },
    // 시험 끝(자동이든 끊었든): 그 시험의 줄을 돌려주고 처음 상태로
    stop() {
      const out = { trial, lines };
      trial = null; lines = []; game = initial();
      return out;
    },
    // ?sim=1 전용: 문지기를 거치지 않고 곧바로 인정(main.js 의 sim 버튼과 같다). 흐름만 볼 때
    simPump() { dispatch({ type: 'pump' }); },
    simSpin(deg) { dispatch({ type: 'rotate', deg: Math.abs(deg) }); dispatch({ type: 'aim', deg }); },
    get game() { return game; },
    get trial() { return trial; },
    get lines() { return lines; },
    get percent() { return percent(game); },
  };
}
