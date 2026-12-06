// 학습용 녹화의 계산 부분. 화면·시계를 직접 쓰지 않는다.
// CSV 열은 확정 형식 그대로: t_ms, ax_g, ay_g, az_g, ax, ay, az, rot_alpha, rot_beta, rot_gamma, interval_ms
// 센서 값은 바꾸지 않는다. t_ms 만 "녹화 첫 샘플부터 지난 시간"으로 적는다.

export const RECORD = {
  durationMs: 60000,   // 파일 1개 길이
  countdownMs: 3000,   // 시작 전 준비 시간
  minHz: 45,           // 이보다 느리면 제외
  gapMs: 200,          // 이보다 긴 끊김을 센다
  maxGaps: 2,          // 끊김이 이보다 많으면(3회 이상) 제외
  minFillRatio: 0.95,  // 녹화 길이가 durationMs 의 이 비율보다 짧으면 제외
};

export const COLUMNS = ['t_ms', 'ax_g', 'ay_g', 'az_g', 'ax', 'ay', 'az', 'rot_alpha', 'rot_beta', 'rot_gamma', 'interval_ms'];

// 학습 클래스(DEVICES_AND_TRAINING 6.1, 7.2)
export const CLASSES = [
  { id: 'pump', name: '앞뒤로 밀고 당기기', how: '20~30cm 앞뒤로 왕복' },
  { id: 'spin', name: '제자리 빙글 돌기', how: '제자리에서 한 방향으로 돌기(파일 사이에 쉬기)' },
  { id: 'dance', name: '좌우로 흔들기', how: '제자리에서 좌우로 비틀기' },
  { id: 'move', name: '그냥 이동', how: '누가 밀거나 스스로 평소처럼 이동' },
  { id: 'still', name: '가만히', how: '앉아서 가만히(말하기·손짓은 해도 됨)' },
];

// 녹화 방식. 구간마다 화면에 띄울 지시가 다르다
export const STYLES = [
  { id: 'mix', name: '20초씩 3가지', segments: [[20000, '보통으로'], [20000, '빠르고 크게'], [20000, '작고 어설프게']] },
  { id: 'onoff', name: '3초 하고 2초 쉬기', cycle: [[3000, '해요'], [2000, '쉬어요']] },
];

export const PEOPLE = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'];

const pad2 = (n) => String(n).padStart(2, '0');

// 파일 이름: MMDD_장소_사람_동작_방식_NN.csv
export function fileName({ month, day, place, person, cls, style, n }) {
  const safePlace = String(place || '').trim().replace(/[^0-9A-Za-z가-힣]/g, '') || 'x';
  return `${pad2(month)}${pad2(day)}_${safePlace}_${person}_${cls}_${style}_${pad2(n)}.csv`;
}

// 지금 구간의 지시와 구간 번호
export function cueAt(styleId, elapsedMs) {
  const style = STYLES.find((s) => s.id === styleId);
  if (!style) return { index: 0, text: '' };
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
