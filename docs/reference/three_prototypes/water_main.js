// 물이퐁퐁 3D 밭 물주기 시제품 (새로 만든 그림, 외부 모델 없음)
import * as THREE from 'three';

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fd0f2);
scene.fog = new THREE.Fog(0xbfe3f5, 70, 220);
const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 500);
camera.position.set(0, 7.2, 15.5); camera.lookAt(0, 2.2, -14);

scene.add(new THREE.HemisphereLight(0xffffff, 0xb08a6a, 1.5));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(-18, 30, 16); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, far: 120 }); sun.shadow.bias = -0.0006;
scene.add(sun);

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 1, ...o });

// ---------- 밭 ----------
function soilTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#a9694f' : '#8f5541'; g.fillRect(i * 32, 0, 32, 64); }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < .5 ? 60 : 255},${rnd() < .5 ? 30 : 220},${rnd() < .5 ? 20 : 190},.06)`; g.fillRect(rnd() * 512, rnd() * 64, 3, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 1); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const field = new THREE.Mesh(new THREE.PlaneGeometry(80, 56), std(0xffffff, { map: soilTexture() }));
field.rotation.x = -Math.PI / 2; field.position.set(0, 0, -12); field.receiveShadow = true; scene.add(field);
const grass = new THREE.Mesh(new THREE.PlaneGeometry(500, 300), std(0xa9d08a)); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -.05, -100); scene.add(grass);
// 언덕, 나무, 풍력발전기
for (const [x, z, r, c] of [[-60, -110, 60, 0x9cc77f], [30, -130, 80, 0x8fbe76], [110, -105, 55, 0xa6cf88], [-140, -125, 70, 0x93c27a]]) {
  const h = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), std(c)); h.scale.y = .22; h.position.set(x, -3, z); scene.add(h); }
const leaf = [0x5fb257, 0x4c9f4c, 0xe0b93f].map(c => std(c, { flatShading: true }));
function tree(x, z, s, m) { const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(.3, .45, 4, 8), std(0x9a5b3c)); t.position.y = 2; g.add(t);
  for (const [dx, dy, r] of [[0, 5.2, 2.2], [-1.6, 4.4, 1.5], [1.7, 4.6, 1.6], [0, 6.6, 1.4]]) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leaf[m]); l.position.set(dx, dy, 0); g.add(l); }
  g.scale.setScalar(s); g.position.set(x, 0, z); scene.add(g); }
tree(-20, -46, 1.5, 0); tree(22, -50, 1.5, 2); tree(-44, -60, 1.2, 1); tree(40, -64, 1.1, 0);
const blades = [];
for (const [x, z] of [[34, -80], [41, -86]]) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.25, .4, 16, 8), std(0xf5f5f0)); p.position.set(x, 8, z); scene.add(p);
  const hub = new THREE.Group(); hub.position.set(x, 16, z + .5);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.5, 6, .1), std(0xffffff)); b.position.y = 3; const a = new THREE.Group(); a.rotation.z = i * Math.PI * 2 / 3; a.add(b); hub.add(a); }
  scene.add(hub); blades.push(hub);
}
for (const [x, y, z, s] of [[-50, 40, -150, 1], [20, 46, -160, 1.3], [80, 38, -140, .9]]) for (const [dx, r] of [[0, 7], [7, 5], [-7, 5]]) {
  const c = new THREE.Mesh(new THREE.SphereGeometry(r * s, 14, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); c.scale.y = .4; c.position.set(x + dx * s, y, z); scene.add(c); }

// ---------- 바구니 ----------
const basket = new THREE.Group();
function wicker() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#e3b85a'; g.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 16) for (let x = (y / 16 % 2) * 16; x < 256; x += 32) { g.fillStyle = '#c9972f'; g.fillRect(x, y, 16, 14); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, 16, 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1); t.colorSpace = THREE.SRGBColorSpace; return t; }
const bowl = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0xffffff, { map: wicker(), side: THREE.DoubleSide }));
bowl.scale.set(1.25, .7, .8); basket.add(bowl);
const rim = new THREE.Mesh(new THREE.TorusGeometry(5, .32, 10, 40), std(0xd9a53c)); rim.rotation.x = Math.PI / 2; rim.scale.set(1.25, .8, 1); basket.add(rim);
basket.position.set(0, 5.2, -34); basket.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(basket);

// ---------- 작물 ----------
const G = { stalk: std(0x4f9f45), leafA: std(0x5fb257, { flatShading: true }), leafB: std(0x3f8f55, { flatShading: true }), cob: std(0xf2cf4a), tassel: std(0xe6c36a), head: std(0xcfe9a8, { flatShading: true }), pump: std(0xf08a2e, { flatShading: true }) };
function corn() { const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 3.6, 6), G.stalk); s.position.y = 1.8; g.add(s);
  for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(.2, 1.5, 4), i % 2 ? G.leafA : G.leafB); l.scale.z = .25; const d = i % 2 ? 1 : -1;
    l.position.set(d * .55, .7 + i * .45, 0); l.rotation.z = -d * 1.05; g.add(l); }
  const c = new THREE.Mesh(new THREE.CapsuleGeometry(.16, .5, 4, 8), G.cob); c.position.set(.2, 2, .12); c.rotation.z = -.25; g.add(c);
  const t = new THREE.Mesh(new THREE.ConeGeometry(.12, .7, 5), G.tassel); t.position.y = 3.9; g.add(t); return g; }
function cabbage() { const g = new THREE.Group();
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const l = new THREE.Mesh(new THREE.SphereGeometry(.62, 7, 5), i % 2 ? G.leafA : G.leafB); l.scale.set(1, .22, .7);
    l.position.set(Math.cos(a) * .62, .2, Math.sin(a) * .62); l.rotation.y = -a; l.rotation.z = .35; g.add(l); }
  const h = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), G.head); h.position.y = .5; g.add(h); return g; }
function pumpkin() { const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const l = new THREE.Mesh(new THREE.SphereGeometry(.5, 7, 5), i % 2 ? G.leafA : G.leafB); l.scale.set(1, .15, .8); l.position.set(Math.cos(a) * .7, .12, Math.sin(a) * .7); g.add(l); }
  const p = new THREE.Mesh(new THREE.SphereGeometry(.55, 10, 8), G.pump); p.scale.y = .72; p.position.y = .42; g.add(p);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .25, 6), G.stalk); st.position.y = .9; g.add(st); return g; }
const LANES = [{ x: -10.5, make: corn, cols: [-2.4, -.8, .8, 2.4] }, { x: 0, make: cabbage, cols: [-2.6, 0, 2.6] }, { x: 10.5, make: pumpkin, cols: [-2.6, 0, 2.6] }];
const plants = [[], [], []];
LANES.forEach((L, k) => { for (let r = 0; r < 9; r++) for (const c of L.cols) { const p = L.make(); p.position.set(L.x + c + (rnd() - .5) * .3, 0, 6 - r * 3.4); p.rotation.y = rnd() * 6;
  p.traverse(o => { if (o.isMesh) o.castShadow = true; }); p.userData.home = p.position.clone(); scene.add(p); plants[k].push(p); } });

// ---------- 분사구와 물줄기 ----------
const noz = [];
for (const L of LANES) { const g = new THREE.Group();
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, 3.2, 12), std(0x8fc3e8, { roughness: .4, metalness: .3 })); pipe.position.y = 1.6; g.add(pipe);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .25, 12), std(0xc9d6de, { metalness: .4, roughness: .4 })); ring.position.y = 3.2; g.add(ring);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(.2, .32, 1.1, 12), std(0x8a5a40)); head.position.set(0, 3.8, -.25); head.rotation.x = -.45; g.add(head);
  g.position.set(L.x * .78, 0, 10.2); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); noz.push(g); }
const N = 1500, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const drops = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xeaf7ff, size: .22, transparent: true, opacity: .9, depthWrite: false })); drops.frustumCulled = false; scene.add(drops);
for (let i = 0; i < N; i++) { pos[i * 3 + 1] = -99; }
let next = 0;
function emit(k, n) { const g = noz[k], L = LANES[k]; for (let j = 0; j < n; j++) { const i = next = (next + 1) % N;
  pos[i * 3] = g.position.x; pos[i * 3 + 1] = 4.3; pos[i * 3 + 2] = g.position.z - .7;
  vel[i * 3] = (L.x - g.position.x) / 1.7 + (rnd() - .5) * 1.6; vel[i * 3 + 1] = 9.5 + rnd() * 2.2; vel[i * 3 + 2] = -9 - rnd() * 5; life[i] = 1; } }
function stepDrops(dt) { for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; vel[i * 3 + 1] -= 12 * dt;
  pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt; if (pos[i * 3 + 1] < .1) { life[i] = 0; pos[i * 3 + 1] = -99; } }
  geo.attributes.position.needsUpdate = true; }

// ---------- 놀이 ----------
const grow = [0, 0, 0]; let aim = 0, va = 0, input = 0, flow = 0, harvested = false, harvestT = 0;
const NEED = 4; // 줄마다 필요한 물(초)
const tip = document.getElementById('tip'), bars = [...document.querySelectorAll('.bar i')];
addEventListener('keydown', e => { if (e.key === 'ArrowLeft') input = -1; else if (e.key === 'ArrowRight') input = 1; });
addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') input = 0; });
addEventListener('pointerdown', e => { input = e.clientX < innerWidth / 2 ? -1 : 1; });
addEventListener('pointerup', () => { input = 0; });
function setGrow() { plants.forEach((arr, k) => { const s = .12 + .88 * Math.min(1, grow[k] / NEED); arr.forEach(p => p.scale.setScalar(s)); bars[k].style.width = Math.min(100, grow[k] / NEED * 100) + '%'; }); }
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const SHOT = new URLSearchParams(location.search).has('shot');
if (SHOT) { grow[0] = NEED; grow[1] = NEED * .8; grow[2] = NEED * .45; for (let s = 0; s < 90; s++) { emit(0, 5); emit(1, 5); emit(2, 5); stepDrops(1 / 60); } }
setGrow();
let last = performance.now();
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now;
  blades.forEach(b => b.rotation.z += dt * .8);
  if (!harvested) {
    va += input * 3.6 * dt; va *= Math.exp(-dt / .5); aim = Math.max(-1, Math.min(1, aim + va * dt));
    flow += (Math.min(1, Math.abs(va) / .5) - flow) * Math.min(1, dt / .12);
    const k = aim < -.33 ? 0 : aim > .33 ? 2 : 1;
    if (SHOT) { emit(0, 5); emit(1, 5); emit(2, 5); }
    else if (flow > .05) { emit(k, Math.ceil(flow * 7)); grow[k] = Math.min(NEED, grow[k] + flow * dt); setGrow(); }
    noz.forEach((g, i) => g.rotation.z = i === k ? -va * .15 : 0);
    if (grow.every(v => v >= NEED)) { harvested = true; tip.textContent = '수확 완료! 남은 잎과 줄기도 함께 모아요'; }
  } else { // 다 자란 채소가 바구니로 날아간다
    harvestT += dt; plants.flat().forEach((p, i) => { const u = Math.max(0, Math.min(1, harvestT * .8 - i * .012)); if (!u) return; const e = u * u * (3 - 2 * u), h = p.userData.home;
      p.position.set(h.x + (basket.position.x + (i % 7 - 3) * .9 - h.x) * e, h.y + (basket.position.y + .6 - h.y) * e + Math.sin(e * Math.PI) * 7, h.z + (basket.position.z - h.z) * e); p.scale.setScalar(1 - .45 * e); }); }
  stepDrops(dt); renderer.render(scene, camera); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
