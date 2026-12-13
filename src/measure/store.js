// 측정 앱이 이 폰의 브라우저 안(IndexedDB)에 두는 것. record/store.js 를 본떴고 DB 만 따로 쓴다.
//   files : 시험 CSV·메모. item = { name, text, savedAt, up: 'wait' | 'ok' | 'fail' | 'sim' | 'part', kind: 'log' | 'cut' | 'notes' | 'test' }
//   kv    : 진행 상태(어디까지 했나, 메모). 새로고침해도 이어서 하려고
const DB = 'ddongbus-measure';
const FILES = 'files';
const KV = 'kv';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(FILES, { keyPath: 'name' });
      req.result.createObjectStore(KV, { keyPath: 'k' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function run(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => { db.close(); resolve(req?.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}

export const putFile = (item) => run(FILES, 'readwrite', (s) => s.put(item));
export const delFile = (name) => run(FILES, 'readwrite', (s) => s.delete(name));
export const allFiles = () => run(FILES, 'readonly', (s) => s.getAll()).then((list) => (list ?? []).sort((a, b) => a.savedAt - b.savedAt));
export const setKv = (k, v) => run(KV, 'readwrite', (s) => s.put({ k, v }));
export const getKv = (k) => run(KV, 'readonly', (s) => s.get(k)).then((r) => r?.v ?? null);
