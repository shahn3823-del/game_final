// 문지기: "지금 이 전시의 동작을 하고 있는가"를 judgeMs 마다 판단하고, 그때만 센 것을 인정한다.
// 판단 로직은 이 파일 한 곳에 둔다. 화면·시계를 쓰지 않는다(시각은 인자).
//
// fail-safe 기본값은 "아무것도 올리지 않음":
//   1) 확신이 기준 아래          → 닫힘
//   2) 센서가 sensorGapMs 넘게 끊김 → 대기 줄을 비우고 닫힘
//   3) 모델을 쓰기로 했는데 결과가 없음 → 규칙으로 판단
// 규칙 기준선은 모델과 상관없이 항상 같은 입력에 함께 돌린다(섀도). 둘의 결과를 나란히 돌려준다.

export const GATE = {
  model: 'off',          // 'off' = 규칙만. 'require' = 모델이 요청 동작을 modelMinP 이상으로 볼 때만. 라벨 확인 전에는 off
  modelMinP: 0.6,        // 모델 확신 기준
  // 요청 동작 → 그때 모델이 내야 하는 클래스. 물이퐁퐁의 회전(spin)은 "좌우로 왔다 갔다"(dance)로 한다(12/7 결정, 한 바퀴 돌기는 뺌)
  modelClass: { pump: 'pump', spin: 'dance' },
  judgeMs: 500,          // 판단 간격
  windowMs: 2000,        // 규칙이 보는 최근 구간
  retroMs: 3000,         // 문이 열리면 이 시간 안에 센 것을 소급 인정. 지난 것은 버린다
  sensorGapMs: 250,      // 센서가 이보다 오래 끊기면 닫는다
  // 규칙 기준선(시작값, 실제 의자에서 조정)
  spinMinDps: 40,        // 최근 구간의 평균 회전 속도가 이 이상이면 "spin"
  pumpMinCount: 2,       // 최근 구간에 영차가 이만큼 세어지면 "pump"(회전이 spinMinDps 아래일 때)
};

export function createGate(cfg = GATE) {
  let lastSampleT = null;
  let recent = [];       // 최근 구간: { t, pumps, absRot }
  let queue = [];        // 실제 인정 대기 줄: { t, kind, n }
  let queueRule = [];    // 규칙만 썼다면의 대기 줄(섀도)
  let detected = { pumps: 0, deg: 0 };

  // 센서 샘플마다: counters 의 결과를 넣는다
  function observe(t, { pumps, deg, rot }) {
    lastSampleT = t;
    recent.push({ t, pumps, absRot: Math.abs(rot) });
    if (pumps) { queue.push({ t, kind: 'pump', n: pumps }); queueRule.push({ t, kind: 'pump', n: pumps }); detected.pumps += pumps; }
    if (deg) { queue.push({ t, kind: 'spin', n: deg }); queueRule.push({ t, kind: 'spin', n: deg }); detected.deg += deg; }
  }

  function ruleLabel(t) {
    recent = recent.filter((r) => t - r.t <= cfg.windowMs);
    if (!recent.length) return 'none';
    const rotMean = recent.reduce((a, r) => a + r.absRot, 0) / recent.length;
    const pumpCount = recent.reduce((a, r) => a + r.pumps, 0);
    if (rotMean >= cfg.spinMinDps) return 'spin';
    if (pumpCount >= cfg.pumpMinCount) return 'pump';
    return 'none';
  }

  // 열렸으면 소급 시간 안의 요청 동작을 꺼내 더하고, 아니면 지난 것만 버린다
  function settle(q, t, cue, open) {
    let credited = 0;
    const keep = [];
    for (const e of q) {
      if (t - e.t > cfg.retroMs || e.kind !== cue) continue;
      if (open) credited += e.n; else keep.push(e);
    }
    return [keep, credited];
  }

  // judgeMs 마다: cue = 지금 요청하는 동작('pump' | 'spin' | null), model = { label, p } | null
  function judge(t, cue, model = null) {
    const out = {
      cue, ruleLabel: 'none', modelLabel: model?.label ?? '', modelP: model?.p ?? null,
      gateRule: false, gateModel: false, open: false, reason: '',
      detected, credited: 0, creditedRule: 0,
    };
    detected = { pumps: 0, deg: 0 };

    if (lastSampleT == null || t - lastSampleT > cfg.sensorGapMs) {
      recent = []; queue = []; queueRule = [];
      out.reason = 'sensor_gap';
      return out;
    }
    out.ruleLabel = ruleLabel(t);
    if (!cue) {
      queue = []; queueRule = [];
      out.reason = 'no_cue';
      return out;
    }
    out.gateRule = out.ruleLabel === cue;
    out.gateModel = Boolean(model) && model.label === (cfg.modelClass?.[cue] ?? cue) && model.p >= cfg.modelMinP;
    if (cfg.model === 'off') { out.open = out.gateRule; out.reason = out.open ? 'rule' : 'rule_closed'; }
    else if (!model) { out.open = out.gateRule; out.reason = out.open ? 'no_model_rule' : 'no_model_closed'; }
    else { out.open = out.gateModel; out.reason = out.open ? 'model' : 'low_confidence'; }

    [queue, out.credited] = settle(queue, t, cue, out.open);
    [queueRule, out.creditedRule] = settle(queueRule, t, cue, out.gateRule);
    return out;
  }

  return { observe, judge };
}

// loop_log 한 줄(RUBRICS 3장 C5 의 열)
export const LOG_COLUMNS = ['t_ms', 'session', 'exhibit', 'state', 'cue', 'model_label', 'model_p', 'rule_label', 'gate_model', 'gate_rule',
  'events_detected', 'events_credited', 'events_credited_rule', 'progress', 'proc_ms', 'ble'];

export function logRow({ t, session, exhibit, state, j, progress, procMs, ble }) {
  const n = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v ?? '');
  const det = j.cue === 'spin' ? j.detected.deg : j.detected.pumps;
  return [Math.round(t), session, exhibit, state, j.cue ?? '', j.modelLabel, n(j.modelP), j.ruleLabel, Number(j.gateModel), Number(j.gateRule),
    n(det), n(j.credited), n(j.creditedRule), n(progress), n(procMs), ble].join(',');
}
