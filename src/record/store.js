// 저장한 녹화 CSV를 이 폰의 브라우저 안(IndexedDB)에 보관한다. 나중에 한꺼번에 드라이브로 보내거나 다시 받기 위해서.
// 어디로도 자동으로 보내지 않는다. 내용은 저장할 때의 CSV 글자 그대로.
const DB = 'ddongbus-record';
const STORE = 'files';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'name' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function run(mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req?.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}

export const putFile = (name, text) => run('readwrite', (s) => s.put({ name, text, savedAt: Date.now() }));
export const allFiles = () => run('readonly', (s) => s.getAll()).then((list) => (list ?? []).sort((a, b) => a.savedAt - b.savedAt));
export const clearFiles = () => run('readwrite', (s) => s.clear());
