// 랜덤 포레스트 추론(폰에서 돈다). 모델은 tools/train.js 가 만든 model.json.
// 모델 모양: { classes: [...], featureNames: [...], windowMs, hopMs, trees: [{ f:[], t:[], l:[], r:[], v:[[...]] }] }
//   마디 i: f[i] >= 0 이면 x[f[i]] <= t[i] 일 때 l[i], 아니면 r[i] 로. f[i] === -1 이면 잎이고 v[i] 가 클래스별 비율.
// 라벨 이름은 코드에 적지 않고 모델에서 읽는다.

export function predictProba(model, x) {
  const n = model.classes.length;
  const sum = new Array(n).fill(0);
  for (const tree of model.trees) {
    let i = 0;
    while (tree.f[i] >= 0) i = x[tree.f[i]] <= tree.t[i] ? tree.l[i] : tree.r[i];
    const v = tree.v[i];
    for (let k = 0; k < n; k++) sum[k] += v[k];
  }
  return sum.map((s) => s / model.trees.length);
}

// 가장 높은 클래스와 그 확률, 그리고 클래스별 확률
export function predict(model, x) {
  const p = predictProba(model, x);
  let best = 0;
  for (let k = 1; k < p.length; k++) if (p[k] > p[best]) best = k;
  return { label: model.classes[best], p: p[best], probs: p };
}

// 모델이 이 코드와 맞는지(특징 개수·이름)
export function checkModel(model, featureNames) {
  if (!model || !Array.isArray(model.classes) || !Array.isArray(model.trees) || !model.trees.length) return '모델 모양이 달라요';
  if (!Array.isArray(model.featureNames) || model.featureNames.join() !== featureNames.join()) return '모델의 특징이 이 코드와 달라요(다시 학습 필요)';
  return null;
}
