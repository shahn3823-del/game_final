// 녹화 화면의 조 설정: 자동 업로드 주소와 사람 이름. 계산만 한다(저장·화면은 main.js).
// 둘 다 저장소에 적지 않는다(공개 저장소라서). 설정 링크의 # 뒤에 담아 조 채팅방으로만 돌리고, 폰의 브라우저 안에 기억한다.
// # 뒤는 서버로 전송되지 않는다.

// 업로드는 구글 Apps Script 웹 앱으로만 보낸다(남이 만든 링크로 다른 곳에 데이터가 가지 않게)
export const UPLOAD_PREFIX = 'https://script.google.com/macros/s/';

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
