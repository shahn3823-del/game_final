// 라벨 이중 확인(ACDT C2 "일치도"): 통과한 파일 중 무작위 10%(최소 12개)를 뽑아 신호 그림만 보여 준다.
// 그림에는 파일 이름이 없다(A01, A02 …). 두 번째 사람이 그림만 보고 동작을 적고, --score 가 파일 이름에서 온 라벨과 견준다.
// 일치율은 사람이 적은 답에서만 나온다. 이 도구는 답을 만들지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { loadDir, usable, CLASS_IDS, DATA } from './dataset.js';
import { SEQ, seqPlan } from '../../src/core/recording.js';
import { rng } from './forest-train.js';
import { PATHS } from './pipeline.js';

export const CHECK = { fraction: 0.1, min: 12, seed: 1209, dir: 'labelcheck', w: 1200, h: 150 };

const SLOTS = CLASS_IDS;                           // 한 파일의 칸 수 = 동작 수
const SLOT_S = (SEQ.readyMs + SEQ.doMs) / 1000;    // 한 칸의 길이(초)

// 파일 이름에서 온 정답: 칸마다의 동작. 한 동작만 녹화한 파일은 한 칸
export const truthOf = (meta) => (meta.style === DATA.seqStyle ? seqPlan(meta.n).segments.map((s) => s.cls) : [meta.cls]);

export function pick(records, cfg = CHECK) {
  const pool = records.filter((r) => r.ok && usable(r.meta));
  const rand = rng(cfg.seed);
  const order = pool.map((r) => [rand(), r]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const n = Math.min(pool.length, Math.max(cfg.min, Math.ceil(pool.length * cfg.fraction)));
  return order.slice(0, n).map((r, i) => ({ id: `A${String(i + 1).padStart(2, '0')}`, file: r.file, truth: truthOf(r.meta), samples: r.samples }));
}

function panel(samples, key, y0, cfg, label) {
  const tMax = 60000;
  const vals = samples.map((s) => s[key] ?? 0);
  const m = Math.max(1e-6, ...vals.map(Math.abs));
  const pts = samples.map((s, i) => `${(s.t_ms / tMax * cfg.w).toFixed(1)},${(y0 + cfg.h / 2 - vals[i] / m * (cfg.h / 2 - 6)).toFixed(1)}`).join(' ');
  return `<text x="4" y="${y0 + 14}" font-size="13" fill="#333">${label} (±${m.toFixed(1)})</text>`
    + `<line x1="0" x2="${cfg.w}" y1="${y0 + cfg.h / 2}" y2="${y0 + cfg.h / 2}" stroke="#ccc"/>`
    + `<polyline fill="none" stroke="#1a56a8" stroke-width="1" points="${pts}"/>`;
}

export function plotSvg(item, cfg = CHECK) {
  const H = cfg.h * 3 + 30;
  const starts = SLOTS.map((_c, k) => k * SLOT_S); // 칸이 시작하는 초
  const grid = starts.slice(1).map((s) => `<line x1="${s / 60 * cfg.w}" x2="${s / 60 * cfg.w}" y1="0" y2="${H}" stroke="#999" stroke-dasharray="4 4"/>`).join('');
  const ticks = starts.map((s) => `<text x="${s / 60 * cfg.w + 4}" y="${H - 8}" font-size="13" fill="#333">${s}s</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cfg.w} ${H}" width="${cfg.w}" height="${H}"><rect width="100%" height="100%" fill="#fff"/>${grid}`
    + panel(item.samples, 'ax', 0, cfg, '앞뒤 가속도 ax')
    + panel(item.samples, 'ay', cfg.h, cfg, '좌우 가속도 ay')
    + panel(item.samples, 'rot_gamma', cfg.h * 2, cfg, '회전 rot_gamma')
    + `${ticks}<text x="${cfg.w - 60}" y="16" font-size="16" font-weight="bold">${item.id}</text></svg>`;
}

export function runLabelCheck({ paths = PATHS, cfg = CHECK } = {}) {
  const dir = path.join(paths.outDir, cfg.dir);
  const items = pick(loadDir(paths.rawDir), cfg);
  if (!items.length) throw new Error(`${paths.rawDir} 에 통과한 녹화가 없어요. 먼저 npm run qa`);
  fs.mkdirSync(dir, { recursive: true });
  for (const it of items) fs.writeFileSync(path.join(dir, `${it.id}.svg`), plotSvg(it, cfg));
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify(Object.fromEntries(items.map((it) => [it.id, { file: it.file, truth: it.truth }])), null, 2));
  const answers = path.join(dir, 'answers.csv');
  if (!fs.existsSync(answers)) fs.writeFileSync(answers, [`id,${SLOTS.map((_c, k) => `slot${k + 1}`).join(',')}`, ...items.map((it) => `${it.id}${','.repeat(SLOTS.length)}`)].join('\n') + '\n');
  fs.writeFileSync(path.join(dir, 'sheet.md'), [
    '# 라벨 이중 확인',
    '',
    `녹화한 사람이 아닌 조원이 한다. \`key.json\`은 열지 않는다. 그림(세로 점선 = ${SLOT_S}초 칸)만 보고 칸마다 동작을 \`answers.csv\`에 적는다: ${CLASS_IDS.join(' / ')}. 모르겠으면 \`?\`. 한 동작만 녹화한 파일은 slot1만 적는다.`,
    '',
    '다 적었으면 `npm run labelcheck -- --score` → `agreement.md`.',
    '',
    ...items.map((it) => `## ${it.id}\n\n![${it.id}](${it.id}.svg)\n`),
  ].join('\n'));
  return { dir, n: items.length };
}

// answers.csv 를 정답과 견준다. 빈칸은 세지 않고 '?' 는 틀린 것으로 센다
export function score(key, answersCsv) {
  const rows = [];
  for (const line of answersCsv.split(/\r?\n/).slice(1)) {
    const [id, ...slots] = line.split(',').map((c) => c.trim().toLowerCase());
    const k = key[id?.toUpperCase()];
    if (!k) continue;
    k.truth.forEach((truth, i) => { if (slots[i]) rows.push({ id: id.toUpperCase(), slot: i + 1, truth, answer: slots[i], same: slots[i] === truth }); });
  }
  const agree = rows.filter((r) => r.same).length;
  // 우연 일치를 뺀 값(Cohen kappa)
  const n = rows.length;
  const pe = n ? CLASS_IDS.reduce((a, c) => a + (rows.filter((r) => r.truth === c).length / n) * (rows.filter((r) => r.answer === c).length / n), 0) : 0;
  return { rows, n, agree, rate: n ? agree / n : null, kappa: n && pe < 1 ? (agree / n - pe) / (1 - pe) : null, files: new Set(rows.map((r) => r.id)).size };
}

export function runLabelScore({ paths = PATHS, cfg = CHECK } = {}) {
  const dir = path.join(paths.outDir, cfg.dir);
  const key = JSON.parse(fs.readFileSync(path.join(dir, 'key.json'), 'utf8'));
  const s = score(key, fs.readFileSync(path.join(dir, 'answers.csv'), 'utf8'));
  if (!s.n) throw new Error('answers.csv 에 적힌 답이 없어요');
  const miss = s.rows.filter((r) => !r.same);
  fs.writeFileSync(path.join(dir, 'agreement.md'), [
    '# 라벨 일치도',
    '',
    `- 확인한 파일 ${s.files}개 · 칸 ${s.n}개 · 일치 ${s.agree}개 · 일치율 ${(s.rate * 100).toFixed(1)}% · Cohen κ ${s.kappa == null ? '-' : s.kappa.toFixed(3)}`,
    '- 정답 = 파일 이름(녹화 때의 지시)에서 온 라벨, 답 = 두 번째 사람이 신호 그림만 보고 적은 것',
    '',
    miss.length ? '## 다른 칸\n\n| 그림 | 파일 | 칸 | 라벨 | 답 |\n| --- | --- | --- | --- | --- |\n' + miss.map((r) => `| ${r.id} | ${key[r.id].file} | ${r.slot} | ${r.truth} | ${r.answer} |`).join('\n') : '다른 칸 없음.',
    '',
  ].join('\n'));
  return s;
}
