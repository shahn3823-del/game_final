// 발로콩콩 물이퐁퐁: 물주기(?scene=play) / 수확(?scene=harvest)
import * as THREE from 'three';

const SCENE = new URLSearchParams(location.search).get('scene') || 'play';
let seed = 21;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; };

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4aa3e0'); gr.addColorStop(.7, '#9fd2f0'); gr.addColorStop(1, '#cde8f6'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
scene.fog = new THREE.Fog(0xc9e2ee, 80, 260);
const camera = new THREE.PerspectiveCamera(46, 16 / 9, .1, 600);
camera.position.set(0, 8.5, 18); camera.lookAt(0, 3.2, -20);
scene.add(new THREE.HemisphereLight(0xffffff, 0xb08a6a, 1.6));
const sun = new THREE.DirectionalLight(0xfff3dc, 1.9); sun.position.set(-20, 34, 18); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, far: 140 }); sun.shadow.bias = -.0006; scene.add(sun);

// 밭고랑
const soil = tex(1024, 64, (g, w, h) => { for (let i = 0; i < 32; i++) { const gr = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0); gr.addColorStop(0, '#9b5a43'); gr.addColorStop(.5, '#b9765a'); gr.addColorStop(1, '#9b5a43'); g.fillStyle = gr; g.fillRect(i * 32, 0, 32, h); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${rnd() < .5 ? 70 : 230},${rnd() < .5 ? 40 : 190},${rnd() < .5 ? 30 : 160},.07)`; g.fillRect(rnd() * w, rnd() * h, 3, 2); } }, [1.6, 1]);
const field = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), lam(0xffffff, { map: soil })); field.rotation.x = -Math.PI / 2; field.position.set(0, 0, -18); field.receiveShadow = true; scene.add(field);
const meadow = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), lam(0xa9be97)); meadow.rotation.x = -Math.PI / 2; meadow.position.set(0, -.05, -170); scene.add(meadow);
for (let i = 0; i < 60; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(.25, .5, 4), lam(0x8fb07a)); t.position.set((rnd() - .5) * 90, .2, -54 - rnd() * 5); scene.add(t); }
// 언덕
for (const [x, z, r, c] of [[-70, -120, 70, 0x8ea887], [10, -150, 95, 0x7f9b7b], [100, -125, 70, 0x92ab8b], [-150, -140, 80, 0x86a281], [40, -110, 50, 0x9db694]]) {
  const h = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 20), lam(c)); h.scale.y = .2; h.position.set(x, -2, z); scene.add(h); }
// 구름
for (const [x, y, z, s] of [[-60, 46, -180, 1], [-5, 52, -200, .7], [70, 50, -190, .9], [120, 58, -210, .8]]) for (const [dx, r] of [[0, 7], [8, 5], [-8, 5]]) {
  const c = new THREE.Mesh(new THREE.SphereGeometry(r * s, 16, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); c.scale.y = .38; c.position.set(x + dx * s, y, z); scene.add(c); }
// 나무 (넓적한 우산 모양)
function tree(x, z, s, col) { const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(.35, .55, 5, 8), lam(0x9a4f35)); t.position.y = 2.5; g.add(t);
  for (const [dx, dy, r] of [[0, 5.6, 2.4], [-2.2, 5, 1.8], [2.3, 5.2, 1.9], [-1, 6.6, 1.7], [1.2, 6.5, 1.6], [0, 4.6, 1.6]]) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), lam(col)); l.scale.y = .6; l.position.set(dx, dy, (rnd() - .5)); g.add(l); }
  g.scale.setScalar(s); g.position.set(x, 0, z); scene.add(g); }
tree(-15, -62, 1.4, 0x82b85f); tree(19, -60, 1.25, 0xd7c048); tree(25, -70, .5, 0xc9d4c2); tree(28, -71, .45, 0xc9d4c2);
// 풍력발전기
for (const [x, z] of [[36, -90], [41, -95]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.25, .4, 18, 8), lam(0xffffff)); p.position.set(x, 9, z); scene.add(p);
  const hub = new THREE.Group(); hub.position.set(x, 18, z + .4); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.4, 6.5, .1), lam(0xffffff)); b.position.y = 3.2; const a = new THREE.Group(); a.rotation.z = i * 2.094 + .3; a.add(b); hub.add(a); } scene.add(hub); }

// 바구니(공중에 떠 있음)
const wick = tex(512, 128, (g, w, h) => { g.fillStyle = '#e8c06a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) for (let x = (y / 10 % 2) * 10; x < w; x += 20) { g.fillStyle = '#c99a3c'; g.fillRect(x, y, 10, 9); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, y, 10, 2); } }, [5, 1]);
const basket = new THREE.Group();
const bowl = new THREE.Mesh(new THREE.SphereGeometry(5, 40, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam(0xffffff, { map: wick, side: THREE.DoubleSide })); bowl.scale.set(1.5, .62, .75); basket.add(bowl);
const rim = new THREE.Mesh(new THREE.TorusGeometry(5, .35, 10, 48), lam(0xdcae4f)); rim.rotation.x = Math.PI / 2; rim.scale.set(1.5, .75, 1); basket.add(rim);
for (const s of [-1, 1]) { const hd = new THREE.Mesh(new THREE.TorusGeometry(1.1, .3, 8, 20, Math.PI), lam(0xdcae4f)); hd.position.set(s * 7.6, .2, 0); hd.rotation.z = s * .6; basket.add(hd); }
basket.position.set(-1, 9.6, -40); scene.add(basket);

// 작물
const M = { stalk: lam(0x6db94a), leafA: lam(0x4fa44a), leafB: lam(0x7fc65a), cob: lam(0xf0cf4a), tassel: lam(0xe8cf78), cabL: lam(0x4aa784), cabL2: lam(0x6bbf98), head: lam(0xcde8a6), sprout: lam(0x8cc25a) };
function corn(k = 1) { const g = new THREE.Group(); const H = 4.2 * k;
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, H, 6), M.stalk); s.position.y = H / 2; g.add(s);
  for (let i = 0; i < 7; i++) { const d = i % 2 ? 1 : -1; const l = new THREE.Mesh(new THREE.PlaneGeometry(.22, 1.6 * k), i % 3 ? M.leafA : M.leafB); l.material.side = THREE.DoubleSide;
    l.position.set(d * .55 * k, (.6 + i * .5) * k, 0); l.rotation.z = -d * 1.0; l.rotation.y = rnd(); g.add(l); }
  if (k > .7) { for (const y of [1.9, 2.5]) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .42, 4, 8), M.cob); c.position.set(.18, y * k, .1); c.rotation.z = -.35; g.add(c); }
    for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.015, .03, .8, 4), M.tassel); t.position.set((rnd() - .5) * .3, H + .3, (rnd() - .5) * .3); t.rotation.z = (rnd() - .5) * .8; g.add(t); } }
  return g; }
function cabbage(k = 1) { const g = new THREE.Group();
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + ring * .4, R = (ring ? .55 : .95) * k;
    const l = new THREE.Mesh(new THREE.SphereGeometry(.62 * k, 10, 6), ring ? M.cabL2 : M.cabL); l.scale.set(1, .16, .75); l.position.set(Math.cos(a) * R, (.18 + ring * .22) * k, Math.sin(a) * R); l.rotation.y = -a; l.rotation.z = .4 + ring * .3; g.add(l); }
  if (k > .6) { const h = new THREE.Mesh(new THREE.SphereGeometry(.55 * k, 16, 12), M.head); h.position.y = .6 * k; h.scale.y = .9; g.add(h); }
  return g; }
function sprout(k = 1) { const g = new THREE.Group(); const H = 1.6 * k;
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, H, 5), M.sprout); s.position.y = H / 2; g.add(s);
  for (let i = 0; i < 5; i++) { const d = i % 2 ? 1 : -1; const l = new THREE.Mesh(new THREE.SphereGeometry(.22 * k, 8, 6), M.sprout); l.scale.set(1.4, .2, .7); l.position.set(d * .2 * k, (.3 + i * .28) * k, 0); l.rotation.z = -d * .5; g.add(l); }
  return g; }
const harvest = SCENE === 'harvest';
function place(make, xs, rows, z0, dz, scale) { for (let r = 0; r < rows; r++) for (const x of xs) { const p = make(scale); p.position.set(x + (rnd() - .5) * .25, 0, z0 - r * dz + (rnd() - .5) * .3); p.rotation.y = rnd() * 6; p.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(p); } }
place(corn, [-15, -13.5, -12, -10.5, -9, -7.5, -6], 16, 8, 2.6, 1);
place(cabbage, [-2.6, 1.2, 5], 13, 9, 3.2, 1.15);
place(harvest ? sprout : (k) => sprout(.35), [9.5, 12, 14.5, 17, 19.5], 12, 8, 3.4, harvest ? 1 : 1);

// 분사구
const pipeM = new THREE.MeshStandardMaterial({ color: 0x9cc9e8, metalness: .45, roughness: .3 });
const nozzles = [[-6.5, 5], [0, 6], [7, 5]];
for (const [x, z] of nozzles) { const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, 4, 16), pipeM); p.position.y = 2; g.add(p);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .25, 16), new THREE.MeshStandardMaterial({ color: 0xb8c4cc, metalness: .5, roughness: .3 })); ring.position.y = 4; g.add(ring);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(.2, .3, 1.4, 12), lam(0x7a4a32)); head.position.set(0, 4.7, -.2); head.rotation.x = -.35; head.rotation.z = -x * .02; g.add(head);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .3, 12), lam(0x5e3826)); tip.position.set(0, 5.35, -.45); tip.rotation.x = -.35; g.add(tip);
  g.position.set(x, 0, z); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); }

// 물줄기 (입자 포물선)
const pts = [];
function jet(x0, z0, x1, z1, up, n) { for (let i = 0; i < n; i++) { const t = Math.pow(rnd(), .8), sp = .15 + t * 1.1;
  const x = x0 + (x1 - x0) * t + (rnd() - .5) * sp, z = z0 + (z1 - z0) * t + (rnd() - .5) * sp, y = 5.5 + up * 4 * t * (1 - t) - 5.2 * t * t + (rnd() - .5) * sp * .7;
  pts.push(x, y, z); } }
if (harvest) { jet(-6.5, 4.5, -9, -6, 4, 6000); jet(0, 5.5, 1, -12, 5, 6000); jet(7, 4.5, 13, -5, 4, 6000); }
else { jet(-6.5, 4.5, -10, -8, 4.5, 6000); jet(0, 5.5, 0, -14, 5.5, 6000); jet(7, 4.5, 12, -7, 4.5, 6000); }
const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
const dot = tex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(235,248,255,.8)'); gr.addColorStop(1, 'rgba(235,248,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
scene.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: .16, map: dot, transparent: true, depthWrite: false, color: 0xf2fbff })));

// 수확: 날아가는 옥수수와 양배추
if (harvest) {
  const cob = new THREE.Group(); const c = new THREE.Mesh(new THREE.CapsuleGeometry(.6, 2, 6, 12), M.cob); cob.add(c);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(.8, 10, 6), M.leafB); h.scale.set(.5, 1.6, .3); h.position.set(s * .5, -.6, 0); h.rotation.z = s * .4; cob.add(h); }
  cob.position.set(-8, 15.5, -38); cob.rotation.z = .7; scene.add(cob);
  const cab = cabbage(2.2); cab.position.set(-2.5, 14.5, -38); cab.rotation.x = .6; scene.add(cab);
}
document.getElementById(harvest ? 'harvest' : 'play').hidden = false;

function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize(); renderer.render(scene, camera);
