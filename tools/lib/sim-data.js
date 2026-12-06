// 연습용 가짜 녹화 만들기. 실제 사람·의자에서 잰 값이 아니다. 도구(qa → train → evaluate)가 끝까지 도는지 미리 보는 데만 쓴다.
// 가짜임을 숨기지 않는다: 장소 칸이 항상 SIM 이고(…_SIM_P1_all_seq_01.csv), sim/ 폴더에만 쓴다(data/raw 에 넣지 않는다).
// 여기서 나온 성능 숫자는 보고서·발표에 쓰지 않는다.
//
// 사람이 한 것처럼 보이게 넣은 것: 사람마다 다른 세기·빠르기·거치 기울기·반응 시간, 박자와 세기의 흔들림,
// 지시가 바뀐 뒤 늦게 시작하고 늦게 멈추는 것, 준비 구간의 어정쩡한 움직임, 센서 잡음과 샘플 간격의 흔들림, 가끔 빠지는 샘플.
import { SEQ, seqPlan, fileName, toCsv } from '../../src/core/recording.js';
import { rng } from './forest-train.js';

export const SIM = {
  place: 'SIM',
  people: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'],
  filesPerPerson: 15,     // 순서 5가지 × 세기 3가지
  iosPeople: ['P5'],      // 이 사람은 아이폰으로 녹화한 것처럼(가속도 부호 반대) 만든다
  hz: 60,
  g: 9.81,
  seed: 2026,
};

// 세기(파일 번호로 정해지는 지시)에 따른 배율
const INTENSITY = {
  보통으로: { amp: 1, tempo: 1, wobble: 1 },
  '빠르고 크게': { amp: 1.45, tempo: 1.3, wobble: 1.1 },
  '작고 어설프게': { amp: 0.5, tempo: 0.8, wobble: 2.2 },
};

function tools(seed) {
  const rand = rng(seed);
  const gauss = () => { let u = 0; while (u === 0) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); };
  // 천천히 떠다니는 값(평균 0, 크기 sigma, 시간 척도 tau 초)
  const drift = (sigma, tau) => { let x = sigma * gauss(); return (dt) => { x += -x * dt / tau + sigma * Math.sqrt(2 * dt / tau) * gauss(); return x; }; };
  return { rand, gauss, drift, between: (a, b) => a + (b - a) * rand() };
}

// 사람마다 고정된 버릇
export function profile(person, cfg = SIM) {
  const k = Number(person.slice(1));
  const { between, rand } = tools(cfg.seed * 100 + k);
  return {
    person,
    ios: cfg.iosPeople.includes(person),
    amp: between(0.75, 1.3), tempo: between(0.85, 1.2),
    pitch: between(-4, 4) * Math.PI / 180, roll: between(-3, 3) * Math.PI / 180, // 거치 기울기
    accNoise: between(0.03, 0.07), gyroNoise: between(0.4, 1.1),
    react: between(250, 650),   // 지시를 보고 움직이기 시작하는 시간(ms)
    stop: between(150, 450),    // 지시가 끝난 뒤 멈추는 시간(ms)
    spinDir: rand() < 0.5 ? -1 : 1,
    seat: between(0.8, 1.3),    // 의자·바닥의 덜컹거림
  };
}

// 파일 하나(60초)의 샘플. n = 파일 번호(순서와 세기를 정한다)
export function simFile(person, n, cfg = SIM) {
  const p = profile(person, cfg);
  const { rand, gauss, drift, between } = tools(cfg.seed * 10000 + Number(person.slice(1)) * 100 + n);
  const plan = seqPlan(n);
  const it = INTENSITY[plan.intensity];
  const day = between(0.9, 1.1); // 그날의 컨디션

  // 구간마다: 실제로 움직인 시간(늦게 시작, 늦게 멈춤), 그 구간의 세기·빠르기
  const segs = plan.segments.map((s) => ({
    cls: s.cls,
    from: s.doFrom + Math.max(80, p.react + 150 * gauss()),
    to: s.doTo + Math.max(50, p.stop + 120 * gauss()),
    amp: p.amp * it.amp * day * between(0.85, 1.15),
    tempo: p.tempo * it.tempo * between(0.9, 1.1),
    dir: rand() < 0.8 ? p.spinDir : -p.spinDir,
    phase: 2 * Math.PI * rand(),
  }));
  const env = (s, t) => Math.max(0, Math.min(1, (t - s.from) / 400, (s.to - t) / 300)); // 서서히 시작하고 서서히 멈춘다

  const wAmp = drift(0.12 * it.wobble, 2.5); const wTempo = drift(0.08 * it.wobble, 3);
  const dSpin = drift(0.12, 1.5); const dYaw = drift(9, 2.5); const dFwd = drift(0.5, 1.8);
  const fid = [drift(0.05, 0.6), drift(0.05, 0.6), drift(0.03, 0.6)];
  const gBias = [0.3 * gauss(), 0.3 * gauss(), 0.3 * gauss()];
  let fidgetUntil = -1; let fidgetAmp = 0;

  const out = [];
  const step = 1000 / cfg.hz;
  let t = 0; let prev = 0;
  while (t <= 60000 + step) {
    const dt = Math.max(0.001, (t - prev) / 1000); prev = t;
    const a = 1 + wAmp(dt); const f = 1 + wTempo(dt);
    let lx = 0; let ly = 0; let lz = 0; let ga = 0; let gb = 0; let gg = 0; let busy = 0;
    for (const s of segs) {
      const e = env(s, t);
      if (e <= 0) continue;
      busy = Math.max(busy, e);
      const A = e * s.amp * a;
      if (s.cls === 'pump') {
        s.phase += 2 * Math.PI * 0.95 * s.tempo * f * dt;
        lx += A * (1.9 * Math.sin(s.phase) + 0.45 * Math.sin(2 * s.phase + 0.6));
        lz += A * 0.22 * Math.sin(2 * s.phase + 1.1);
        gb += A * 7 * Math.sin(s.phase + 1.0);
        gg += A * 3 * dYaw(dt) / 9;
      } else if (s.cls === 'spin') {
        s.phase += 2 * Math.PI * 1.1 * s.tempo * f * dt; // 바퀴를 미는 박자
        const w = A * (95 * (1 + dSpin(dt)) + 16 * Math.sin(s.phase));
        gg += s.dir * w;
        ly += -s.dir * 0.004 * w + A * 0.15 * Math.sin(s.phase);
        lx += A * 0.25 * Math.sin(s.phase + 0.8);
      } else if (s.cls === 'dance') {
        s.phase += 2 * Math.PI * 1.05 * s.tempo * f * dt;
        gg += A * (125 * Math.sin(s.phase) + 22 * Math.sin(2 * s.phase + 0.4));
        ly += A * 0.55 * Math.sin(s.phase + 0.5);
        lx += A * 0.2 * Math.sin(2 * s.phase);
        ga += A * 4 * Math.sin(s.phase + 0.3);
      } else if (s.cls === 'move') {
        s.phase += 2 * Math.PI * 0.35 * s.tempo * f * dt;
        lx += A * (0.55 * Math.sin(s.phase) + dFwd(dt)) + e * p.seat * 0.45 * gauss();
        ly += e * p.seat * 0.4 * gauss();
        lz += e * p.seat * 0.55 * gauss();
        gg += A * dYaw(dt);
        ga += e * 3 * gauss(); gb += e * 3 * gauss();
      }
      // still 은 따로 더하는 것이 없다(아래의 잔움직임만)
    }
    // 잔움직임: 가만히 있거나 준비 구간일 때 가끔 자세를 고쳐 앉는다
    if (t > fidgetUntil && rand() < 0.0025) { fidgetUntil = t + between(250, 700); fidgetAmp = between(0.15, 0.5); }
    const fz = t < fidgetUntil ? fidgetAmp * (1 - busy) : 0;
    lx += fid[0](dt) * (1 + 6 * fz); ly += fid[1](dt) * (1 + 6 * fz); lz += fid[2](dt) * (1 + 4 * fz);
    gg += 6 * fz * gauss(); ga += 4 * fz * gauss(); gb += 4 * fz * gauss();

    // 중력: 거치 기울기 + 앞뒤로 밀 때 의자가 살짝 끄덕이는 것
    const pitch = p.pitch + 0.004 * lx; const roll = p.roll + 0.003 * ly;
    const grav = [cfg.g * Math.sin(pitch), cfg.g * Math.sin(roll), cfg.g * Math.cos(pitch) * Math.cos(roll)];
    const lin = [lx + p.accNoise * gauss(), ly + p.accNoise * gauss(), lz + p.accNoise * gauss()];
    const sign = p.ios ? -1 : 1; // 아이폰은 가속도 부호가 반대(받은 값 그대로 적는다)
    const r4 = (v) => Math.round(v * 10000) / 10000;
    // 가끔 샘플이 하나 빠진다(끊김으로 세어질 만큼 길지는 않다)
    if (!(rand() < 0.002 && out.length > 5)) {
      out.push({
        t_ms: t,
        ax_g: r4(sign * (lin[0] + grav[0])), ay_g: r4(sign * (lin[1] + grav[1])), az_g: r4(sign * (lin[2] + grav[2])),
        ax: r4(sign * lin[0]), ay: r4(sign * lin[1]), az: r4(sign * lin[2]),
        rot_alpha: r4(ga + gBias[0] + p.gyroNoise * gauss()), rot_beta: r4(gb + gBias[1] + p.gyroNoise * gauss()), rot_gamma: r4(gg + gBias[2] + p.gyroNoise * gauss()),
        interval_ms: r4(step),
      });
    }
    t += step + 0.6 * gauss(); // 샘플 간격이 조금씩 흔들린다
  }
  return out;
}

// 전부 만들어 돌려준다: [{ name, csv }]. 날짜는 인자로 받는다(시계를 쓰지 않는다)
export function simDataset({ month, day }, cfg = SIM) {
  const files = [];
  for (const person of cfg.people) {
    for (let n = 1; n <= cfg.filesPerPerson; n++) {
      files.push({ name: fileName({ month, day, place: cfg.place, person, cls: SEQ.cls, style: 'seq', n }), csv: toCsv(simFile(person, n, cfg)) });
    }
  }
  return files;
}
