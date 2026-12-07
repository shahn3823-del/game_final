// 저장한 녹화 CSV를 이 폰의 브라우저 안(IndexedDB)에 보관한다. 올리기가 실패했을 때 다시 올리거나 다시 받기 위해서.
// 내용은 저장할 때의 CSV 글자 그대로. item: { name, text, savedAt, up: 'ok' | 'fail' | undefined }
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

export const putFile = (item) => run('readwrite', (s) => s.put(item));
export const allFiles = () => run('readonly', (s) => s.getAll()).then((list) => (list ?? []).sort((a, b) => a.savedAt - b.savedAt));
export const clearFiles = () => run('readwrite', (s) => s.clear());
