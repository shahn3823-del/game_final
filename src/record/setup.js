// 녹화 화면의 조 설정: 자동 업로드 주소와 사람 이름. 계산만 한다(저장·화면은 main.js).
// 둘 다 저장소에 적지 않는다(공개 저장소라서). 설정 링크의 # 뒤에 담아 조 채팅방으로만 돌리고, 폰의 브라우저 안에 기억한다.
// # 뒤는 서버로 전송되지 않는다.

// 업로드는 구글 Apps Script 웹 앱으로만 보낸다(남이 만든 링크로 다른 곳에 데이터가 가지 않게)
export const UPLOAD_PREFIX = 'https://script.google.com/macros/s/';

// 기본 설정(12/7 사용자 결정): 링크 없이 사이트만 열어도 이름과 자동 업로드가 되게 여기에 적는다.
// 이름은 녹화 화면의 표시에만 쓴다. 파일 이름·CSV·보고서에는 P번호만 남는다.
// 업로드 주소를 아는 사람은 조 폴더에 CSV를 올릴 수 있다(읽거나 지울 수는 없다). 문제가 생기면 Apps Script 배포를 새로 하고 이 값을 바꾼다.
export const DEFAULTS = {
  up: 'https://script.google.com/macros/s/AKfycbyC99iBaRwYm-AE-8zxQkjAc2-RMBPyL9WZX-XOr_09nwLfj9coOWfnyDA2oyZkNXX2/exec',
  names: ['안상현', '이준우', '이지우', '이창수', '신예림', '임준호'],
};

// 기본값 ← 이 폰에 저장된 값 ← 설정 링크. 비어 있는 값은 덮어쓰지 않는다.
// 이름이 앞 층보다 짧으면 모자란 자리는 앞 층 것을 남긴다(예전 5명짜리 링크·저장값이 6번째 사람을 지우지 않게)
export function mergeSetup(...layers) {
  const out = { up: '', names: [] };
  for (const l of layers) {
    if (l?.up) out.up = l.up;
    if (l?.names?.length) out.names = [...l.names, ...out.names.slice(l.names.length)];
  }
  return out;
}

export const cleanUp = (url) => { const u = String(url ?? '').trim(); return u.startsWith(UPLOAD_PREFIX) ? u : ''; };
export const cleanNames = (names) => (Array.isArray(names) ? names : String(names ?? '').split(','))
  .map((n) => String(n).trim().replace(/[<>&"']/g, '').slice(0, 12)).filter(Boolean).slice(0, 6);

// '#up=...&names=a,b' → { up, names } (없는 것은 undefined)
export function parseSetup(hash) {
  const p = new URLSearchParams(String(hash ?? '').replace(/^#/, ''));
  const out = {};
  if (p.has('up')) out.up = cleanUp(p.get('up'));
  if (p.has('names')) out.names = cleanNames(p.get('names'));
  return out;
}

export function setupHash({ up, names }) {
  const p = new URLSearchParams();
  if (up) p.set('up', up);
  if (names?.length) p.set('names', names.join(','));
  const s = p.toString();
  return s ? `#${s}` : '';
}

// 화면에 보이는 이름. 파일 이름에는 P번호만 쓴다
export const labelOf = (person, names) => { const n = names?.[Number(person.slice(1)) - 1]; return n ? `${n} (${person})` : person; };
