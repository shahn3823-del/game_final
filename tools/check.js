// npm run check : data/raw 의 녹화가 학습에 쓸 만한지 파일마다 본다. 결과는 out/check.md 와 화면의 짧은 요약.
//   1) 형식: 길이·Hz·끊김(core/recording.js 의 qa, 느슨한 기준). 걸리면 제외
//   2) 중복: 내용이 완전히 같은 파일. 하나만 남긴다
//   3) 사람·폰: 같은 사람에 안드로이드와 아이폰이 섞였는지, 같은 번호가 여러 개인지. 표시만
//   4) 동작: 구간마다 지시한 동작이 실제로 있는지(core/seqcheck.js). 표시만
// 시험용 사람(data/split.json)은 1·2·3 만 본다. 동작(4)은 들여다보지 않는다(잠금).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadDir } from './lib/dataset.js';
import { PATHS } from './lib/pipeline.js';
import { seqCheck } from '../src/core/seqcheck.js';

const raw = PATHS.rawDir ?? 'data/raw';
const outDir = PATHS.outDir ?? 'out';
const split = fs.existsSync('data/split.json') ? JSON.parse(fs.readFileSync('data/split.json', 'utf8')) : {};
const testPerson = split.testPerson ?? null;

const records = loadDir(raw);
const hashOf = (file) => crypto.createHash('sha1').update(fs.readFileSync(path.join(raw, file))).digest('hex');

const seen = new Map();
const rows = records.map((r) => {
  const person = r.meta?.person ?? '?';
  const row = { file: r.file, person, n: r.meta?.n ?? null, platform: r.platform, ok: r.ok, reasons: r.reasons, dupOf: null, motion: null };
  const h = hashOf(r.file);
  if (seen.has(h)) row.dupOf = seen.get(h); else seen.set(h, r.file);
  if (r.ok && !row.dupOf && person !== testPerson && r.meta?.style === 'seq') {
    const c = seqCheck(r.samples, r.meta.n);
    row.motion = c.items.filter((it) => !it.ok).map((it) => it.cls);
  }
  return row;
});

const people = [...new Set(rows.map((r) => r.person))].sort();
const summary = people.map((p) => {
  const mine = rows.filter((r) => r.person === p);
  const good = mine.filter((r) => r.ok && !r.dupOf);
  const plats = {};
  for (const r of good) plats[r.platform] = (plats[r.platform] ?? 0) + 1;
  const numbers = {};
  for (const r of good) numbers[r.n] = (numbers[r.n] ?? 0) + 1;
  const weak = { pump: 0, dance: 0, still: 0 };
  for (const r of good) for (const c of r.motion ?? []) weak[c] = (weak[c] ?? 0) + 1;
  return {
    p, total: mine.length, bad: mine.filter((r) => !r.ok).length, dup: mine.filter((r) => r.dupOf).length, good: good.length,
    plats, sameNumber: Object.values(numbers).filter((v) => v > 1).length,
    clean: p === testPerson ? null : good.filter((r) => r.motion.length === 0).length, weak: p === testPerson ? null : weak,
  };
});

const platText = (o) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(' + ') || '-';
const lines = [
  '# 녹화 파일 점검', '',
  `폴더 \`${raw}\` · 파일 ${rows.length}개 · 시험용 사람 ${testPerson ?? '미정'}(동작은 보지 않음)`, '',
  '| 사람 | 파일 | 형식 제외 | 중복 | 쓸 수 있음 | 폰 | 같은 번호 여러 개 | 동작 모두 뚜렷 | 영차 약함 | 좌우 약함 | 가만히 흔들림 |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...summary.map((s) => `| ${s.p}${s.p === testPerson ? ' (시험용)' : ''} | ${s.total} | ${s.bad} | ${s.dup} | ${s.good} | ${platText(s.plats)} | ${s.sameNumber} | ${s.clean ?? '안 봄'} | ${s.weak?.pump ?? '안 봄'} | ${s.weak?.dance ?? '안 봄'} | ${s.weak?.still ?? '안 봄'} |`),
  '', '## 형식으로 제외', '',
  ...rows.filter((r) => !r.ok).map((r) => `- ${r.file}: ${r.reasons.join(', ')}`),
  '', '## 내용이 같은 중복', '',
  ...rows.filter((r) => r.dupOf).map((r) => `- ${r.file} = ${r.dupOf}`),
  '', '## 파일별', '',
  '| 파일 | 폰 | 결과 | 약한 동작 |', '| --- | --- | --- | --- |',
  ...rows.map((r) => `| ${r.file} | ${r.platform} | ${!r.ok ? '제외' : r.dupOf ? '중복' : '쓸 수 있음'} | ${r.motion == null ? (r.person === testPerson ? '안 봄' : '-') : r.motion.join(' ') || '없음'} |`),
];
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'check.md'), `${lines.join('\n')}\n`);

console.log(`파일 ${rows.length}개 → ${outDir}/check.md`);
console.log('사람  파일 제외 중복 쓸수있음  폰                     같은번호  뚜렷  영차약 좌우약 가만히흔들');
for (const s of summary) {
  console.log([s.p.padEnd(4), String(s.total).padStart(4), String(s.bad).padStart(4), String(s.dup).padStart(4), String(s.good).padStart(6), '  ', platText(s.plats).padEnd(22),
    String(s.sameNumber).padStart(6), String(s.clean ?? '안봄').padStart(6), String(s.weak?.pump ?? '-').padStart(6), String(s.weak?.dance ?? '-').padStart(6), String(s.weak?.still ?? '-').padStart(8)].join(' '));
}
for (const r of rows.filter((x) => !x.ok)) console.log(`  제외 ${r.file}: ${r.reasons.join(', ')}`);
for (const r of rows.filter((x) => x.dupOf)) console.log(`  중복 ${r.file} = ${r.dupOf}`);
