// npm run submit-check : ACDT 제출물(docs/RUBRICS.md 3장)이 어디까지 됐는지 파일에서만 보고 센다 → out/submit_check.md
// 있다/없다, 남은 [[TODO]] 개수, 녹화·로그 개수만 본다. 내용이 맞는지는 사람이 본다.
import fs from 'node:fs';
import path from 'node:path';
import { parseName } from './lib/dataset.js';
import { parseLog, parseSession } from '../src/core/trials.js';

const NEED = { people: 6, filesPerPerson: 15, trials: 30, soakMin: 60, failures: 10, doubleCheck: 12 };
const exists = (f) => fs.existsSync(f);
const read = (f) => (exists(f) ? fs.readFileSync(f, 'utf8') : '');
const todos = (f) => (read(f).match(/\[\[TODO/g) || []).length;
const list = (dir, ext) => (exists(dir) ? fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith(ext)) : []);

const rows = [];
const add = (rubric, item, ok, note) => rows.push({ rubric, item, ok, note });
const doc = (rubric, file) => {
  if (!exists(file)) return add(rubric, file, false, '없음');
  const n = todos(file);
  add(rubric, file, n === 0, n ? `채울 칸 ${n}개` : '채움');
};

// C1
doc('C1', 'docs/declaration.md');

// C2 데이터
const raw = list('data/raw', '.csv').map(parseName).filter(Boolean);
const fake = raw.filter((m) => m.place === 'SIM').length;
const real = raw.filter((m) => m.place !== 'SIM' && m.style === 'seq');
const people = [...new Set(real.map((m) => m.person))].sort();
const sessions = new Set(real.map((m) => `${m.date}_${m.place}`)).size;
add('C2', '실제 녹화(data/raw, seq)', people.length >= NEED.people && people.every((p) => real.filter((m) => m.person === p).length >= NEED.filesPerPerson),
  `${real.length}파일 · ${people.length}명(${people.map((p) => `${p} ${real.filter((m) => m.person === p).length}`).join(', ') || '-'}) · 세션 ${sessions}개 · 목표 ${NEED.people}명 × ${NEED.filesPerPerson}`);
add('C2', '여러 세션(날짜·장소)', sessions >= 2, `${sessions}개`);
if (fake) add('C2', '연습용(SIM) 파일이 data/raw 에 없음', false, `${fake}개 섞여 있음. 지운다`);
add('C2', 'out/qa.md, out/manifest.csv', exists('out/qa.md') && exists('out/manifest.csv'), 'npm run qa');
const agree = read('out/labelcheck/agreement.md').match(/확인한 파일 (\d+)개.*일치율 ([\d.]+)%/);
add('C2', '라벨 이중 확인(일치도)', !!agree && Number(agree[1]) >= NEED.doubleCheck, agree ? `${agree[1]}파일 · ${agree[2]}%` : 'npm run labelcheck → 답 적기 → --score');
doc('C2', 'data/data_sheet.md');
doc('C2', 'data/labelling_protocol.md');

// C3 모델 대 기준선
add('C3', 'baseline/rules.js', exists('baseline/rules.js'), '');
add('C3', '시험용 사람 고정(data/split.json)', exists('data/split.json'), exists('data/split.json') ? read('data/split.json').replace(/\s+/g, ' ').slice(0, 80) : 'npm run train -- --test P번호');
add('C3', '모델(public/model/model.json)', exists('public/model/model.json'), 'npm run train');
const opened = exists('data/TEST_OPENED.json') ? JSON.parse(read('data/TEST_OPENED.json')) : null;
const openCount = opened ? (opened.runs ?? '?') : 0;
add('C3', '잠근 시험 1회(out/test_report.md)', exists('out/test_report.md') && !!opened, opened ? `연 횟수 ${openCount}` : 'npm run evaluate');
add('C3', 'model/model_card.md', exists('model/model_card.md'), 'train 이 씀');

// C4
doc('C4', 'README.md');
doc('C4', 'device/README.md');
add('C4', '아두이노 스케치(device/*.ino)', list('device', '.ino').length > 0, '');
add('C4', '기기 내 추론 영상(demo/inference_on_device.mp4)', exists('demo/inference_on_device.mp4'), '60초 이하');

// C5 측정
const seen = new Map();
for (const f of list('logs', '.csv').filter((x) => !x.startsWith('sample_'))) {
  for (const r of parseLog(read(path.join('logs', f)))) {
    const s = parseSession(r.session);
    if (!s || !s.trial) continue;
    const key = `${r.session}`;
    const cur = seen.get(key) || { kind: s.trial.kind, t0: r.t_ms, t1: r.t_ms };
    cur.t0 = Math.min(cur.t0, r.t_ms); cur.t1 = Math.max(cur.t1, r.t_ms);
    seen.set(key, cur);
  }
}
const trials = [...seen.values()];
const staged = trials.filter((t) => t.kind !== 'soak');
const soakMin = Math.max(0, ...trials.filter((t) => t.kind === 'soak').map((t) => (t.t1 - t.t0) / 60000));
add('C5', `단계적 시험 ${NEED.trials}회(logs/)`, staged.length >= NEED.trials, `${staged.length}회`);
add('C5', `무인 연속 가동 ${NEED.soakMin}분`, soakMin >= NEED.soakMin - 0.5, `가장 긴 것 ${soakMin.toFixed(1)}분`);
add('C5', 'out/loop_stats.md', exists('out/loop_stats.md'), 'npm run loop-stats');
const calib = read('docs/calibration_log.md').split('\n').filter((l) => /^\|\s*\d+\s*\|/.test(l) && l.replace(/[|\s\d]/g, '').length > 0).length;
add('C5', '되먹임 기록(docs/calibration_log.md)', calib >= 1, `${calib}건`);

// C6
const fails = read('docs/failure_log.md').split('\n').filter((l) => /^\|\s*\d+\s*\|/.test(l) && l.replace(/[|\s\d]/g, '').length > 0).length;
add('C6', `실패 기록 ${NEED.failures}건 이상`, fails >= NEED.failures, `${fails}건`);
doc('C6', 'docs/safety_privacy_check.md');
doc('C6', 'docs/error_board.md');

// C7, 최종
for (const f of ['demo/demo_video.mp4', 'demo/slides.pdf', 'demo/poster.pdf']) add('C7', f, exists(f), '');
doc('최종', 'docs/final_report.md');

const done = rows.filter((r) => r.ok).length;
const md = ['# ACDT 제출물 점검', '', `${done} / ${rows.length} 됨. 파일이 있는지와 빈칸 수만 본다(내용은 사람이 확인).`, '',
  '| 루브릭 | 항목 | 상태 | 메모 |', '| --- | --- | --- | --- |', ...rows.map((r) => `| ${r.rubric} | ${r.item} | ${r.ok ? '됨' : '**남음**'} | ${r.note} |`), ''].join('\n');
fs.mkdirSync('out', { recursive: true });
fs.writeFileSync('out/submit_check.md', md);
for (const r of rows) console.log(`${r.ok ? '[됨]  ' : '[남음]'} ${r.rubric.padEnd(3)} ${r.item}${r.note ? ' — ' + r.note : ''}`);
console.log(`\n${done} / ${rows.length} → out/submit_check.md`);
