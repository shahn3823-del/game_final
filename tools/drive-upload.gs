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
    // 같은 이름이 있으면 덮어쓰지 않고 시각을 붙인다(두 폰이 같은 번호로 올릴 수 있다)
    const saved = folder.getFilesByName(name).hasNext() ? name.replace(/\.csv$/, '_dup' + Date.now() + '.csv') : name;
    folder.createFile(saved, text, 'text/csv');
    return out({ ok: true, name: saved });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

function doGet() { return out({ ok: true, hint: 'POST only' }); }

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
