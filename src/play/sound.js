// 효과음은 파일 없이 코드(Web Audio)로 만든다. 첫 터치 뒤에만 소리가 난다(브라우저 규칙).
let ctx = null;
let noiseBuf = null;

function tone({ f = 440, to = f, ms = 150, type = 'sine', vol = 0.18, at = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + ms / 1000);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + ms / 1000 + 0.02);
}

function noise({ ms = 400, f = 1800, vol = 0.2 }) {
  if (!ctx) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass'; filt.frequency.setValueAtTime(f, t); filt.frequency.exponentialRampToValueAtTime(f * 2.2, t + ms / 1000);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
  src.connect(filt).connect(g).connect(ctx.destination);
  src.start(t); src.stop(t + ms / 1000 + 0.02);
}

export const sound = {
  unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  },
  tap: () => tone({ f: 520, to: 700, ms: 90, type: 'triangle', vol: 0.12 }),
  nope: () => tone({ f: 330, to: 250, ms: 220, type: 'triangle', vol: 0.14 }),
  engine: (k) => tone({ f: 70 + 90 * k, to: 110 + 140 * k, ms: 220, type: 'sawtooth', vol: 0.12 }),
  splash: () => noise({ ms: 700, f: 1400, vol: 0.16 }),
  grow: () => { tone({ f: 520, to: 780, ms: 160, type: 'triangle' }); tone({ f: 780, to: 1040, ms: 200, type: 'triangle', at: 0.14 }); },
  pop: () => tone({ f: 700, to: 300, ms: 90, type: 'sine', vol: 0.12 }),
  zap: () => tone({ f: 300, to: 1400, ms: 500, type: 'square', vol: 0.06 }),
  ding: () => { tone({ f: 1046, ms: 300, vol: 0.16 }); tone({ f: 1568, ms: 400, vol: 0.1, at: 0.05 }); },
  horn: () => { tone({ f: 311, ms: 260, type: 'square', vol: 0.08 }); tone({ f: 311, ms: 520, type: 'square', vol: 0.08, at: 0.34 }); },
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => tone({ f, ms: 240, type: 'triangle', vol: 0.15, at: i * 0.12 })),
};
