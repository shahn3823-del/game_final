// 드라이브 폴더의 녹화를 data/raw 로 받는다. 색인(_index.csv) 하나를 받아서 아직 없는 파일만 받는다.
// 사용: npm run sync
// 색인 파일의 ID 는 data/drive.local.json 에 둔다(커밋하지 않는다): { "indexId": "..." }
// 색인은 드라이브 스크립트(tools/drive-upload.gs)가 녹화 화면이 현황을 물을 때마다 새로 쓴다.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const RAW = path.join(ROOT, 'data', 'raw');
const CFG = path.join(ROOT, 'data', 'drive.local.json');
const url = (id) => `https://drive.google.com/uc?export=download&id=${id}`;
const NAME = /^[0-9A-Za-z가-힣_]{1,80}\.csv$/;

async function get(id) {
  const res = await fetch(url(id));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

if (!fs.existsSync(CFG)) { console.error('data/drive.local.json 이 없어요. { "indexId": "<_index.csv 의 드라이브 ID>" }'); process.exit(1); }
const { indexId } = JSON.parse(fs.readFileSync(CFG, 'utf8'));
const index = (await get(indexId)).trim().split('\n').slice(1).map((l) => l.split(',')).filter((r) => r.length >= 2 && NAME.test(r[0]));
fs.mkdirSync(RAW, { recursive: true });

let got = 0; const failed = [];
for (const [name, id] of index) {
  const file = path.join(RAW, name);
  if (fs.existsSync(file)) continue;
  try {
    const text = await get(id);
    if (!text.startsWith('t_ms,')) throw new Error('CSV 가 아님');
    fs.writeFileSync(file, text);
    got += 1;
  } catch (err) { failed.push(`${name}: ${err.message}`); }
}
const inDrive = new Set(index.map((r) => r[0]));
const localOnly = fs.readdirSync(RAW).filter((f) => f.endsWith('.csv') && !inDrive.has(f));
console.log(`드라이브 ${index.length}개 · 새로 받음 ${got}개 · 실패 ${failed.length}개 · 이 PC 에만 있음 ${localOnly.length}개`);
for (const f of failed) console.log(`  실패 ${f}`);
// --prune: 드라이브에서 지워진(휴지통 포함) 파일을 이 PC 에서도 지운다. 드라이브가 기준이다
const prune = process.argv.includes('--prune');
for (const f of localOnly) {
  if (prune) fs.unlinkSync(path.join(RAW, f));
  console.log(`  이 PC 에만: ${f} (드라이브에서 지워졌거나 휴지통)${prune ? ' → 지움' : ''}`);
}
