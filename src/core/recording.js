// 학습용 녹화의 계산 부분. 화면·시계를 직접 쓰지 않는다.
// CSV 열은 확정 형식 그대로: t_ms, ax_g, ay_g, az_g, ax, ay, az, rot_alpha, rot_beta, rot_gamma, interval_ms
// 센서 값은 바꾸지 않는다. t_ms 만 "녹화 첫 샘플부터 지난 시간"으로 적는다.

export const RECORD = {
  durationMs: 60000,   // 파일 1개 길이
  countdownMs: 3000,   // 시작 전 준비 시간
  // 12/7 사용자 결정: 각자 폰이라 품질이 고르지 않다. "아예 못 쓰는 것"만 빼도록 기준을 낮췄다
  //   (전: 45Hz, 끊김 2번, 0.95). 녹화 화면·학습 도구·드라이브 스크립트(tools/drive-upload.gs)가 같은 값을 쓴다.
  minHz: 30,           // 이보다 느리면 제외
  gapMs: 200,          // 이보다 긴 끊김을 센다
  maxGaps: 10,         // 끊김이 이보다 많으면 제외
  minFillRatio: 0.9,   // 녹화 길이가 durationMs 의 이 비율(54초)보다 짧으면 제외
};

export const COLUMNS = ['t_ms', 'ax_g', 'ay_g', 'az_g', 'ax', 'ay', 'az', 'rot_alpha', 'rot_beta', 'rot_gamma', 'interval_ms'];

// 학습 클래스(DEVICES_AND_TRAINING 6.1, 7.2). 12/7: 게임이 2개(영차영차 = 앞뒤, 물이퐁퐁 = 좌우)라서
// "제자리 한 바퀴 돌기(spin)"를 뺐다. 게임 동작 2개 + 게임이 조용해야 하는 동작 2개
export const CLASSES = [
  { id: 'pump', name: '앞뒤로 영차영차', how: '20~30cm 앞뒤로 왕복' },
  { id: 'dance', name: '좌우로 왔다 갔다', how: '제자리에서 왼쪽·오른쪽으로 번갈아 돌리기(한 바퀴 돌지 않는다)' },
  { id: 'move', name: '그냥 이동', how: '누가 밀거나 스스로 평소처럼 이동' },
  { id: 'still', name: '가만히', how: '앉아서 가만히(말하기·손짓은 해도 됨)' },
];

// 녹화 방식. 구간마다 화면에 띄울 지시가 다르다
export const STYLES = [
  { id: 'seq', name: '4동작 한 번에 (15초씩, 1분)', seq: true },
  { id: 'mix', name: '한 동작만 · 20초씩 3가지', segments: [[20000, '보통으로'], [20000, '빠르고 크게'], [20000, '작고 어설프게']] },
  { id: 'onoff', name: '한 동작만 · 3초 하고 2초 쉬기', cycle: [[3000, '해요'], [2000, '쉬어요']] },
];

// 4동작 한 번에(seq): 파일 하나(60초)에 네 동작을 15초씩. 한 칸 = 준비 2초 + 동작 13초.
// CSV 형식은 그대로다(라벨 열이 없다). 그래서 "어느 시간에 무슨 동작이었나"는 파일 이름만으로 다시 계산할 수 있어야 한다:
//   - 파일 이름의 동작 칸은 'all', 방식 칸은 'seq'
//   - 동작 순서는 파일 번호 NN 으로 정한다(1번 pump 부터, 2번 dance 부터 …). 네 파일이면 모든 동작이 모든 자리에 한 번씩 온다
//     (항상 같은 순서면 "앞 동작의 여운·피로"가 특정 동작에만 묻는다)
//   - 세기도 파일 번호로: 1~4번 보통, 5~8번 빠르고 크게, 9~12번 작고 어설프게
// 라벨로 쓰는 시간은 동작 구간에서 앞 labelSkipMs(지시를 보고 움직이기 시작하는 시간)와 뒤 labelTailMs 를 뺀 부분만이다.
export const SEQ = {
  cls: 'all',
  readyMs: 2000,
  doMs: 13000,
  labelSkipMs: 1000,
  labelTailMs: 250,
  intensities: ['보통으로', '빠르고 크게', '작고 어설프게'],
};

// 파일 번호 n(1부터) → 세기, 동작 순서, 구간들. 녹화 화면과 학습 도구가 이 함수 하나를 같이 쓴다
export function seqPlan(n, cfg = SEQ) {
  const k = CLASSES.length;
  const i = Math.max(1, Math.floor(n) || 1) - 1;
  const order = CLASSES.map((_c, j) => CLASSES[(i + j) % k].id);
  const slot = cfg.readyMs + cfg.doMs;
  const segments = order.map((cls, j) => {
    const doFrom = j * slot + cfg.readyMs;
    const doTo = (j + 1) * slot;
    return { cls, readyFrom: j * slot, doFrom, doTo, labelFrom: doFrom + cfg.labelSkipMs, labelTo: doTo - cfg.labelTailMs };
  });
  return { intensity: cfg.intensities[Math.floor(i / k) % cfg.intensities.length], order, segments, totalMs: k * slot };
}

export const PEOPLE = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

const pad2 = (n) => String(n).padStart(2, '0');

// 파일 이름: MMDD_장소_사람_동작_방식_NN.csv
export function fileName({ month, day, place, person, cls, style, n }) {
  const safePlace = String(place || '').trim().replace(/[^0-9A-Za-z가-힣]/g, '') || 'x';
  return `${pad2(month)}${pad2(day)}_${safePlace}_${person}_${cls}_${style}_${pad2(n)}.csv`;
}

// 지금 구간의 지시와 구간 번호. seq 는 파일 번호 n 이 있어야 순서를 안다
export function cueAt(styleId, elapsedMs, n = 1) {
  const style = STYLES.find((s) => s.id === styleId);
  if (!style) return { index: 0, text: '' };
  if (style.seq) {
    const plan = seqPlan(n);
    const j = Math.min(plan.segments.length - 1, Math.max(0, Math.floor(elapsedMs / (SEQ.readyMs + SEQ.doMs))));
    const seg = plan.segments[j];
    const ready = elapsedMs < seg.doFrom;
    const c = CLASSES.find((x) => x.id === seg.cls);
    return {
      index: j * 2 + (ready ? 0 : 1), text: ready ? `다음: ${c.name}` : c.name, cls: seg.cls, ready, step: j + 1,
      leftMs: Math.max(0, (ready ? seg.doFrom : seg.doTo) - elapsedMs),
    };
  }
  if (style.segments) {
    let t = elapsedMs;
    for (let i = 0; i < style.segments.length; i++) {
      if (t < style.segments[i][0] || i === style.segments.length - 1) return { index: i, text: style.segments[i][1] };
      t -= style.segments[i][0];
    }
  }
  const total = style.cycle.reduce((a, [ms]) => a + ms, 0);
  const round = Math.floor(elapsedMs / total);
  let t = elapsedMs % total;
  for (let i = 0; i < style.cycle.length; i++) {
    if (t < style.cycle[i][0]) return { index: round * style.cycle.length + i, text: style.cycle[i][1] };
    t -= style.cycle[i][0];
  }
  return { index: 0, text: '' };
}

const cell = (v) => (v == null || Number.isNaN(v) ? '' : String(v));

export function toCsv(samples) {
  if (!samples.length) return `${COLUMNS.join(',')}\n`;
  const t0 = samples[0].t_ms;
  const lines = samples.map((s) => COLUMNS.map((c) => (c === 't_ms' ? cell(Math.round((s.t_ms - t0) * 10) / 10) : cell(s[c]))).join(','));
  return `${COLUMNS.join(',')}\n${lines.join('\n')}\n`;
}

// 품질 검사: 길이, 샘플링 속도, 긴 끊김
export function qa(samples, cfg = RECORD) {
  const n = samples.length;
  if (n < 2) return { ok: false, n, durationMs: 0, hz: 0, gaps: 0, maxGapMs: 0, reasons: ['샘플이 없어요'] };
  const durationMs = samples[n - 1].t_ms - samples[0].t_ms;
  let gaps = 0;
  let maxGapMs = 0;
  for (let i = 1; i < n; i++) {
    const d = samples[i].t_ms - samples[i - 1].t_ms;
    if (d > maxGapMs) maxGapMs = d;
    if (d > cfg.gapMs) gaps += 1;
  }
  const hz = durationMs > 0 ? (n - 1) / (durationMs / 1000) : 0;
  const reasons = [];
  if (durationMs < cfg.durationMs * cfg.minFillRatio) reasons.push(`길이가 짧아요(${Math.round(durationMs / 1000)}초)`);
  if (hz < cfg.minHz) reasons.push(`샘플링이 느려요(${hz.toFixed(1)}Hz < ${cfg.minHz}Hz)`);
  if (gaps > cfg.maxGaps) reasons.push(`${cfg.gapMs}ms 넘는 끊김이 ${gaps}번`);
  const noGyro = samples.every((s) => s.rot_gamma == null);
  const noAccel = samples.every((s) => s.ax_g == null);
  if (noGyro) reasons.push('회전 값이 없어요');
  if (noAccel) reasons.push('가속도 값이 없어요');
  return { ok: reasons.length === 0, n, durationMs, hz, gaps, maxGapMs, reasons };
}
