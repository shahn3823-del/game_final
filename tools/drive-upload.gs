// 녹화 화면(/record/)의 "자동 업로드"를 받는 구글 Apps Script. 이 저장소에서 돌지 않는다.
// 조원 한 명이 자기 구글 계정의 script.google.com 에 붙여 넣고 "웹 앱"으로 배포한다
//   (다음 사용자로 실행: 나 · 액세스 권한: 모든 사용자). 나온 /exec 주소를 녹화 화면의 "조 설정"에 넣는다.
// 폴더 ID 와 /exec 주소는 이 저장소에 적지 않는다(공개 저장소). 주소를 아는 사람은 파일을 올릴 수 있다(읽거나 지울 수는 없다).
const FOLDER_ID = '여기에_드라이브_폴더_ID';
const MAX_CHARS = 3000000; // 60초 녹화 한 개는 약 30만 자

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const name = String(d.name || '');
    const text = String(d.text || '');
    if (!/^[0-9A-Za-z가-힣_]{1,80}\.csv$/.test(name)) return out({ ok: false, error: 'name' });
    if (!text.startsWith('t_ms,') || text.length > MAX_CHARS) return out({ ok: false, error: 'text' });
    const folder = DriveApp.getFolderById(FOLDER_ID);
    // 내용까지 같은 파일이 이미 있으면 다시 만들지 않는다(다시 올리기를 여러 번 눌러도 중복이 생기지 않게)
    if (sameExists(folder, name, text)) return out({ ok: true, name: name, same: true });
    // 같은 이름이 있으면 덮어쓰지 않고 시각을 붙인다(두 폰이 같은 번호로 올릴 수 있다)
    const saved = folder.getFilesByName(name).hasNext() ? name.replace(/\.csv$/, '_dup' + Date.now() + '.csv') : name;
    const file = folder.createFile(saved, text, 'text/csv');
    file.setDescription(usable(text) ? 'ok' : 'bad');
    return out({ ok: true, name: saved });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

// 녹화 화면의 "전체 현황": 사람별로 올라온 파일 수(쓸 수 있는 것 / 못 쓰는 것). 파일 내용은 내보내지 않는다.
// 쓸 수 있는지는 파일 설명에 'ok'/'bad'로 적어 둔다(처음 한 번만 파일을 읽는다).
// 기준은 src/core/recording.js 의 RECORD 와 같은 값(길이, Hz). 끊김 횟수는 여기서 보지 않는다.
const MIN_MS = 54000;
const MIN_HZ = 30;
function doGet() {
  try {
    const folder = DriveApp.getFolderById(FOLDER_ID);
    const it = folder.getFiles();
    const people = {};
    const rows = [];
    while (it.hasNext()) {
      const f = it.next();
      if (f.isTrashed()) continue;
      const m =/^\d{4}_[^_]+_(P\d+)_all_seq_\d+(?:_dup\d+)?\.csv$/.exec(f.getName());
      if (!m) continue;
      let d = f.getDescription();
      if (d !== 'ok' && d !== 'bad') { d = usable(f.getBlob().getDataAsString()) ? 'ok' : 'bad'; f.setDescription(d); }
      const p = people[m[1]] || (people[m[1]] = { ok: 0, bad: 0 });
      p[d] += 1;
      rows.push([f.getName(), f.getId(), f.getSize()].join(','));
    }
    writeIndex(folder, rows);
    return out({ ok: true, people: people, at: Date.now() });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

// 색인: 폴더 안의 _index.csv 에 파일 이름·ID·크기를 적어 둔다. 학습용 PC 가 이 파일 하나만 받아서
// 새로 올라온 녹화를 찾는다(tools/sync.js). ID 는 웹 응답으로 내보내지 않는다.
function writeIndex(folder, rows) {
  const text = 'name,id,size\n' + rows.join('\n') + '\n';
  const it = folder.getFilesByName('_index.csv');
  if (it.hasNext()) it.next().setContent(text); else folder.createFile('_index.csv', text, 'text/csv');
}

// 이름(또는 이름_dup…)이 같고 내용도 같은 파일이 폴더에 있는가
function sameExists(folder, name, text) {
  const base = name.replace(/\.csv$/, '');
  const it = folder.searchFiles('title contains "' + base + '" and trashed = false');
  while (it.hasNext()) {
    const f = it.next();
    const n = f.getName();
    if (n !== name && n.indexOf(base + '_dup') !== 0) continue;
    if (f.getBlob().getDataAsString() === text) return true;
  }
  return false;
}

// 정리용(편집기에서 직접 실행): 이름(_dup 제외)이 같고 내용도 같은 파일은 하나만 남기고 휴지통으로 옮긴다
function trashDups() {
  const it = DriveApp.getFolderById(FOLDER_ID).getFiles();
  const groups = {};
  while (it.hasNext()) {
    const f = it.next();
    if (f.isTrashed()) continue;
    const base = f.getName().replace(/(_dup\d+)?\.csv$/, '');
    (groups[base] || (groups[base] = [])).push(f);
  }
  const names = [];
  Object.keys(groups).forEach(function (base) {
    const list = groups[base];
    if (list.length < 2) return;
    list.sort(function (a, b) { return a.getName().length - b.getName().length; }); // _dup 이 없는 것을 남긴다
    const kept = [];
    list.forEach(function (f) {
      const text = f.getBlob().getDataAsString();
      if (kept.indexOf(text) >= 0) { names.push(f.getName()); f.setTrashed(true); } else kept.push(text);
    });
  });
  Logger.log('trashed ' + names.length + ': ' + names.join(', '));
}

// 정리용(웹에서 부를 수 없다. 편집기에서 직접 실행): 못 쓰는 파일('bad')을 휴지통으로 옮기고 이름을 로그에 남긴다
function trashBad() {
  const it = DriveApp.getFolderById(FOLDER_ID).getFiles();
  const names = [];
  while (it.hasNext()) {
    const f = it.next();
    if (f.isTrashed() || f.getDescription() !== 'bad') continue;
    names.push(f.getName());
    f.setTrashed(true);
  }
  Logger.log('trashed ' + names.length + ': ' + names.join(', '));
}

function usable(text) {
  const lines = text.split('\n');
  let first = null; let last = null; let n = 0;
  for (let i = 1; i < lines.length; i++) {
    const t = parseFloat(lines[i]);
    if (isNaN(t)) continue;
    if (first === null) first = t;
    last = t; n += 1;
  }
  if (n < 2) return false;
  const dur = last - first;
  return dur >= MIN_MS && (n - 1) / (dur / 1000) >= MIN_HZ;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
