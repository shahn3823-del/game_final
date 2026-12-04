// 영차영차 3D 도로 주행 시제품 (새로 만든 그림, 외부 모델 없음)
import * as THREE from 'three';

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const SKY = 0x9fd0f5;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(0xcfe6f7, 90, 330);

const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 600);
camera.position.set(2.6, 1.7, 8);
camera.lookAt(0.8, 2.4, -120);

scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c4cc, 1.5));
const sun = new THREE.DirectionalLight(0xfff3df, 2.1);
sun.position.set(-40, 70, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, far: 260 });
sun.shadow.bias = -0.0005;
scene.add(sun); scene.add(sun.target); sun.target.position.set(0, 0, -50);

// ---------- 도로 ----------
function roadTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#7b7f86'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd() < .5 ? 255 : 0},${rnd() < .5 ? 255 : 0},${rnd() < .5 ? 255 : 0},.035)`; g.fillRect(rnd() * 512, rnd() * 512, 2, 2); }
  g.fillStyle = '#f0d24b'; g.fillRect(246, 0, 7, 512); g.fillRect(259, 0, 7, 512); // 노란 중앙선 두 줄
  g.fillStyle = '#f4f4f0';
  for (const x of [124, 384]) g.fillRect(x - 4, 60, 8, 200); // 흰 점선
  g.fillRect(8, 0, 6, 512); g.fillRect(498, 0, 6, 512); // 가장자리 실선
  const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 60); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const ROAD_W = 18, LEN = 480;
const roadTex = roadTexture();
const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, LEN), new THREE.MeshStandardMaterial({ map: roadTex, roughness: .95 }));
road.rotation.x = -Math.PI / 2; road.position.z = -LEN / 2 + 20; road.receiveShadow = true; scene.add(road);

function walkTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#d9d3c6'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#c4bdaf'; g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 160); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const walkMat = new THREE.MeshStandardMaterial({ map: walkTexture(), roughness: 1 });
for (const s of [-1, 1]) {
  const w = new THREE.Mesh(new THREE.BoxGeometry(7, .25, LEN), walkMat);
  w.position.set(s * (ROAD_W / 2 + 3.5), .125, -LEN / 2 + 20); w.receiveShadow = true; scene.add(w);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(.35, .3, LEN), new THREE.MeshStandardMaterial({ color: 0xf1eee6 }));
  curb.position.set(s * (ROAD_W / 2 + .1), .15, -LEN / 2 + 20); scene.add(curb);
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, LEN), new THREE.MeshStandardMaterial({ color: 0xcfc9bb }));
ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.02, -LEN / 2 + 20); scene.add(ground);

// ---------- 건물 ----------
const WALLS = ['#f4d06f', '#f2a48f', '#a8dcc9', '#b9d8f0', '#f6e3ae', '#d6c3ea', '#f7b7a3', '#9fd6e0', '#f3ecdf', '#e8a07a'];
const AWN = ['#4f8fe0', '#e86a8f', '#55b98a', '#f0b23e', '#8d6fd1'];
function facade(wall, floors, cols, shop) {
  const W = 256, H = 64 * floors + 96; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = wall; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, W, 10); // 처마
  const cw = W / cols;
  for (let f = 0; f < floors; f++) for (let k = 0; k < cols; k++) {
    const x = k * cw + cw * .22, y = 18 + f * 64, w = cw * .56, h = 40;
    g.fillStyle = '#ffffff'; g.fillRect(x - 4, y - 4, w + 8, h + 8);
    g.fillStyle = rnd() < .2 ? '#ffe9a8' : '#6f8fa8'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x, y, w, 6); g.fillStyle = '#ffffff'; g.fillRect(x + w / 2 - 2, y, 4, h);
  }
  const y0 = H - 96; g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, y0, W, 6);
  if (shop) { g.fillStyle = '#5b6f7c'; g.fillRect(16, y0 + 30, W - 32, 58); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(16, y0 + 30, W - 32, 10);
    g.fillStyle = shop; g.fillRect(8, y0 + 10, W - 16, 24); g.fillStyle = 'rgba(255,255,255,.5)'; for (let x = 8; x < W - 16; x += 32) g.fillRect(x, y0 + 10, 16, 24); }
  else { g.fillStyle = '#ffffff'; g.fillRect(W / 2 - 26, y0 + 22, 52, 74); g.fillStyle = '#e59a8a'; g.fillRect(W / 2 - 20, y0 + 28, 40, 68); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function building(x, z, side) {
  const floors = 2 + Math.floor(rnd() * 5), w = 9 + rnd() * 7, d = 10 + rnd() * 5, h = floors * 3.2 + 4.2;
  const wall = pick(WALLS), tex = facade(wall, floors, 3 + Math.floor(rnd() * 3), rnd() < .6 ? pick(AWN) : null);
  const plain = new THREE.MeshStandardMaterial({ color: wall, roughness: .9 });
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: .9 });
  // 도로 쪽 면과 앞면에 창문
  const mats = [side < 0 ? face : plain, side < 0 ? plain : face, new THREE.MeshStandardMaterial({ color: 0xe9e4d8 }), plain, face, plain];
  const m = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), mats);
  m.position.set(x + side * d / 2, h / 2 + .25, z - w / 2); m.castShadow = m.receiveShadow = true; scene.add(m);
  return w;
}
for (const side of [-1, 1]) { let z = 22; while (z > -LEN + 40) { z -= building(side * (ROAD_W / 2 + 7), z, side) + (rnd() < .15 ? 6 : .6); } }

// 멀리 보이는 높은 건물
for (let i = 0; i < 14; i++) {
  const h = 30 + rnd() * 55, w = 10 + rnd() * 10;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: pick(['#dfe9f2', '#e9dff0', '#f2e6da', '#d6ecec']) }));
  m.position.set(-90 + i * 14 + rnd() * 6, h / 2, -LEN + 10 - rnd() * 40); scene.add(m);
}

// ---------- 가로수, 가로등, 정류장 ----------
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x9a6b4a, roughness: 1 });
const leafMats = [0x63b85a, 0x4fa64f, 0x7cc86a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }));
function tree(x, z) {
  const g = new THREE.Group(), s = .85 + rnd() * .4;
  const t = new THREE.Mesh(new THREE.CylinderGeometry(.14, .2, 2.6, 8), trunkMat); t.position.y = 1.3; g.add(t);
  for (const [dx, dy, r] of [[0, 3.5, 1.35], [-.8, 3, .95], [.8, 3.1, 1], [0, 4.4, .9]]) {
    const l = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), pick(leafMats)); l.position.set(dx, dy, (rnd() - .5) * .6); g.add(l); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(s); g.position.set(x, .25, z); scene.add(g);
}
const poleMat = new THREE.MeshStandardMaterial({ color: 0xa9b6bf, metalness: .2, roughness: .6 });
function lamp(x, z, side) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 6, 8), poleMat); p.position.set(x, 3.25, z); p.castShadow = true; scene.add(p);
  const a = new THREE.Mesh(new THREE.BoxGeometry(1.6, .08, .12), poleMat); a.position.set(x - side * .8, 6.2, z); scene.add(a);
  const h = new THREE.Mesh(new THREE.BoxGeometry(.6, .12, .25), new THREE.MeshStandardMaterial({ color: 0xf4f6f8 })); h.position.set(x - side * 1.5, 6.15, z); scene.add(h);
}
for (const side of [-1, 1]) for (let z = 6; z > -LEN + 60; z -= 17) {
  tree(side * (ROAD_W / 2 + 1.5), z - (side > 0 ? 6 : 0));
  if (Math.round(z / 17) % 2 === 0) lamp(side * (ROAD_W / 2 + .9), z - 9, side);
}
// 버스 정류장 (오른쪽)
(function stop() {
  const g = new THREE.Group(), blue = new THREE.MeshStandardMaterial({ color: 0x3f8fe3, roughness: .6 });
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 6, 20, 1, false, 0, Math.PI), blue); roof.rotation.set(Math.PI / 2, 0, Math.PI / 2); roof.scale.y = 1; roof.position.y = 2.8; g.add(roof);
  for (const z of [-2.8, 2.8]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 2.8, 8), poleMat); p.position.set(-1.2, 1.4, z); g.add(p); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(.08, 2, 5.6), new THREE.MeshStandardMaterial({ color: 0xbfe4f5, transparent: true, opacity: .6 })); back.position.set(1.2, 1.4, 0); g.add(back);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(.6, .12, 3), new THREE.MeshStandardMaterial({ color: 0xc98b4e })); bench.position.set(.6, .7, 0); g.add(bench);
  const sign = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .08, 24), new THREE.MeshStandardMaterial({ color: 0xf2c94c })); sign.rotation.x = Math.PI / 2; sign.position.set(-1.4, 3.4, -4.4); g.add(sign);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3.4, 8), poleMat); sp.position.set(-1.4, 1.7, -4.4); g.add(sp);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.position.set(ROAD_W / 2 + 3.4, .25, -18); scene.add(g);
})();
// 구름
const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
for (const [x, y, z, s] of [[-60, 70, -300, 1.4], [40, 86, -340, 1.8], [120, 64, -280, 1.2], [-150, 90, -330, 1.5]]) {
  for (const [dx, r] of [[0, 9], [9, 7], [-9, 7], [16, 5]]) { const c = new THREE.Mesh(new THREE.SphereGeometry(r * s, 16, 10), cloudMat); c.scale.y = .38; c.position.set(x + dx * s, y, z); scene.add(c); }
}

// ---------- 그리기와 주행 ----------
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let speed = 0, boost = 0, dist = 0; // 위·아래 화살표나 스페이스 = 영차 1번
addEventListener('keydown', e => { if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) { boost = Math.min(1, boost + .22); e.preventDefault(); } });
addEventListener('pointerdown', () => { boost = Math.min(1, boost + .22); });
const needle = document.getElementById('needle'), cells = [...document.querySelectorAll('.cell')];
const Z0 = camera.position.z, GOAL = 330;
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  boost *= Math.exp(-dt / 1.2); speed += (boost * 22 - speed) * Math.min(1, dt / .25);
  dist = Math.min(GOAL, dist + speed * dt);
  camera.position.z = Z0 - dist; camera.position.y = 1.7 + Math.sin(now / 90) * .012 * speed; camera.lookAt(.8, 2.4, camera.position.z - 128);
  sun.position.z = 30 - dist; sun.target.position.z = -50 - dist; // 그림자가 차를 따라온다
  needle.setAttribute('transform', `rotate(${-120 + Math.min(1, speed / 22) * 240} 100 100)`);
  const n = Math.floor(dist / GOAL * 4 + 1e-6); cells.forEach((c, i) => c.classList.toggle('on', i < n));
  renderer.render(scene, camera); requestAnimationFrame(frame);
}
if (new URLSearchParams(location.search).has('shot')) { boost = .55; speed = 12; dist = 40; } // 확인용 정지 장면
requestAnimationFrame(frame);
