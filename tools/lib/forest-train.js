// 랜덤 포레스트 학습(노트북에서만 돈다). 결과는 src/core/forest.js 가 읽는 모양.
// 씨앗이 같으면 결과가 같다.

export const TRAIN = {
  nTrees: 60,
  maxDepth: 10,
  minLeaf: 5,
  maxSamples: 4000,   // 나무 하나가 뽑아 쓰는 줄 수의 상한
  seed: 28,
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gini = (counts, n) => { let s = 1; for (const c of counts) s -= (c / n) ** 2; return s; };
const r3 = (v) => Math.round(v * 1000) / 1000;

function buildTree(X, y, K, ids, p, rand, importance) {
  const f = []; const t = []; const l = []; const r = []; const v = [];
  const nF = X[0].length;
  const mtry = Math.max(1, Math.round(Math.sqrt(nF)));
  const leaf = (counts, n) => { f.push(-1); t.push(0); l.push(-1); r.push(-1); v.push(counts.map((c) => r3(c / n))); return f.length - 1; };

  function grow(rows, depth) {
    const n = rows.length;
    const counts = new Array(K).fill(0);
    for (const i of rows) counts[y[i]] += 1;
    if (depth >= p.maxDepth || n < 2 * p.minLeaf || counts.some((c) => c === n)) return leaf(counts, n);
    const feats = [];
    while (feats.length < mtry) { const c = Math.floor(rand() * nF); if (!feats.includes(c)) feats.push(c); }
    const parent = gini(counts, n);
    let best = null;
    for (const ft of feats) {
      const sorted = rows.slice().sort((a, b) => X[a][ft] - X[b][ft]);
      const left = new Array(K).fill(0);
      const right = counts.slice();
      for (let k = 0; k < n - 1; k++) {
        const c = y[sorted[k]]; left[c] += 1; right[c] -= 1;
        const nl = k + 1; const nr = n - nl;
        if (nl < p.minLeaf || nr < p.minLeaf) continue;
        const a = X[sorted[k]][ft]; const b = X[sorted[k + 1]][ft];
        if (a === b) continue;
        const g = (nl * gini(left, nl) + nr * gini(right, nr)) / n;
        if (!best || g < best.g) best = { g, ft, thr: Number(((a + b) / 2).toPrecision(7)) };
      }
    }
    if (!best || best.g >= parent - 1e-12) return leaf(counts, n);
    const L = []; const R = [];
    for (const i of rows) (X[i][best.ft] <= best.thr ? L : R).push(i);
    if (!L.length || !R.length) return leaf(counts, n);
    importance[best.ft] += n * (parent - best.g);
    const me = f.length;
    f.push(best.ft); t.push(best.thr); l.push(-1); r.push(-1); v.push(null);
    l[me] = grow(L, depth + 1);
    r[me] = grow(R, depth + 1);
    return me;
  }
  grow(ids, 0);
  return { f, t, l, r, v };
}

// X: 줄마다 특징 배열, y: 줄마다 클래스 번호(0..K-1). 돌려주는 값: { trees, importance }
export function trainForest(X, y, K, params = TRAIN) {
  const p = { ...TRAIN, ...params };
  const rand = rng(p.seed);
  const n = X.length;
  const size = Math.min(n, p.maxSamples);
  const importance = new Array(X[0].length).fill(0);
  const trees = [];
  for (let k = 0; k < p.nTrees; k++) {
    const ids = new Array(size);
    for (let i = 0; i < size; i++) ids[i] = Math.floor(rand() * n);
    trees.push(buildTree(X, y, K, ids, p, rand, importance));
  }
  const total = importance.reduce((a, b) => a + b, 0) || 1;
  return { trees, importance: importance.map((v) => v / total) };
}
