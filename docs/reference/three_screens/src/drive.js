// 영차영차 착한연료: 도로 주행(?scene=drive) / 남산타워 도착(?scene=arrive)
import * as THREE from 'three';

const Q = new URLSearchParams(location.search);
const SCENE = Q.get('scene') || 'drive';
let seed = 12;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o });
const tex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; };

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.background = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#79b8ee'); gr.addColorStop(.6, '#a9d3f5'); gr.addColorStop(1, '#d6ebfa'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
scene.fog = new THREE.Fog(0xcfe4f4, 120, 420);
const camera = new THREE.PerspectiveCamera(50, 2, .1, 900);
scene.add(new THREE.HemisphereLight(0xffffff, 0xc9c2b6, 1.7));
const sun = new THREE.DirectionalLight(0xfff4e2, 2.2); sun.position.set(-50, 80, 40); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, far: 300 }); sun.shadow.bias = -.0004;
scene.add(sun, sun.target);

// 구름
function cloud(x, y, z, s) { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: .95 });
  for (const [dx, dy, r] of [[0, 0, 9], [10, -1, 7], [-10, -1, 7], [18, -2, 5], [-17, -2, 5], [4, 4, 6]]) { const c = new THREE.Mesh(new THREE.SphereGeometry(r * s, 18, 10), m); c.scale.y = .42; c.position.set(x + dx * s, y + dy * s, z); scene.add(c); } }

// 나무(가는 줄기 + 동글동글 잎)
const leafM = [0x7cc85f, 0x68b852, 0x8fd46b].map(c => std(c));
function tree(x, z, s = 1) { const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(.1, .16, 3.4, 8), std(0x8a5f45)); t.position.y = 1.7; g.add(t);
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(.55 + rnd() * .35, 1), pick(leafM)); l.position.set((rnd() - .5) * 1.8, 3.2 + rnd() * 1.8, (rnd() - .5) * 1.4); g.add(l); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.scale.setScalar(s); g.position.set(x, .2, z); scene.add(g); return g; }
const poleM = std(0x59626b, { metalness: .3, roughness: .5 });
function lamp(x, z, side) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 7, 8), poleM); p.position.set(x, 3.7, z); p.castShadow = true; scene.add(p);
  const a = new THREE.Mesh(new THREE.BoxGeometry(2, .1, .1), poleM); a.position.set(x - side * 1, 7.1, z); scene.add(a);
  const h = new THREE.Mesh(new THREE.BoxGeometry(.9, .14, .35), std(0xe8edf0)); h.position.set(x - side * 2, 7.05, z); scene.add(h); }
function mailbox(x, z) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, 1.1, 14), std(0xd8342c)); b.position.set(x, .75, z); b.castShadow = true; scene.add(b);
  const c = new THREE.Mesh(new THREE.SphereGeometry(.28, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0xd8342c)); c.position.set(x, 1.3, z); scene.add(c); }

if (SCENE === 'drive') buildDrive(); else buildArrive();

function buildDrive() {
  camera.fov = 48; camera.position.set(3, 1.9, 10); camera.lookAt(3, 2.6, -160);
  const LEN = 520, RW = 26;
  const road = tex(512, 512, (g, w, h) => { g.fillStyle = '#8d9196'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${rnd() < .5 ? 255 : 40},${rnd() < .5 ? 255 : 40},${rnd() < .5 ? 255 : 40},.04)`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.fillStyle = '#f0d34a'; g.fillRect(247, 0, 6, h); g.fillRect(259, 0, 6, h);
    g.fillStyle = '#fbfbf7'; for (const x of [128, 384]) g.fillRect(x - 4, 80, 8, 180); g.fillRect(6, 0, 5, h); g.fillRect(w - 11, 0, 5, h); }, [1, 70]);
  const r = new THREE.Mesh(new THREE.PlaneGeometry(RW, LEN), std(0xffffff, { map: road, roughness: .95 })); r.rotation.x = -Math.PI / 2; r.position.z = -LEN / 2 + 20; r.receiveShadow = true; scene.add(r);
  const walk = tex(128, 128, (g, w, h) => { g.fillStyle = '#e4dccb'; g.fillRect(0, 0, w, h); g.strokeStyle = '#cfc6b3'; g.lineWidth = 2; for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [4, 200]);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(8, .25, LEN), std(0xffffff, { map: walk })); w.position.set(s * (RW / 2 + 4), .12, -LEN / 2 + 20); w.receiveShadow = true; scene.add(w);
    const c = new THREE.Mesh(new THREE.BoxGeometry(.35, .3, LEN), std(0xf2efe7)); c.position.set(s * (RW / 2 + .15), .15, -LEN / 2 + 20); scene.add(c); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, LEN), std(0xd9d2c3)); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.02, -LEN / 2 + 20); scene.add(ground);

  // 건물
  const WALL = ['#f3d272', '#f0b2a1', '#b8e0d1', '#c6dcf2', '#f7e7b9', '#dccbee', '#a9dfc0', '#f4f1ea', '#ffd9a8'];
  function facade(wall, floors, cols, opt) { const W = 256, H = 72 * floors + 110; return tex(W, H, (g) => {
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    if (opt.brick) for (let y = 0; y < H; y += 8) for (let x = (y / 8 % 2) * 8; x < W; x += 16) { g.fillStyle = rnd() < .5 ? '#d9764f' : '#e38a63'; g.fillRect(x, y, 15, 7); }
    g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(0, 0, W, 10); const cw = W / cols;
    for (let f = 0; f < floors; f++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 12 + f * 72 + 62, W, 4);
      for (let k = 0; k < cols; k++) { const x = k * cw + cw * .2, y = 18 + f * 72, w = cw * .6, h = 46;
        g.fillStyle = opt.brick ? '#f1efe8' : '#ffffff'; if (opt.arch) { g.beginPath(); g.moveTo(x - 4, y + h + 4); g.lineTo(x - 4, y + 14); g.arc(x + w / 2, y + 14, w / 2 + 4, Math.PI, 0); g.lineTo(x + w + 4, y + h + 4); g.fill(); } else g.fillRect(x - 4, y - 4, w + 8, h + 8);
        g.fillStyle = rnd() < .15 ? '#fff0bd' : '#7b97ad'; if (opt.arch) { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + 14); g.arc(x + w / 2, y + 14, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.fill(); } else g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x, y + 4, w, 5); g.fillStyle = '#f4f4f4'; g.fillRect(x + w / 2 - 2, y, 4, h); } }
    const y0 = H - 110; if (opt.awn) { g.fillStyle = '#4e5d68'; g.fillRect(14, y0 + 40, W - 28, 66); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(14, y0 + 40, W - 28, 10);
      g.fillStyle = opt.awn; g.fillRect(4, y0 + 14, W - 8, 28); g.fillStyle = 'rgba(255,255,255,.55)'; for (let x = 4; x < W - 8; x += 28) g.fillRect(x, y0 + 14, 14, 28); }
    else { g.fillStyle = '#ffffff'; g.fillRect(W / 2 - 26, y0 + 28, 52, 80); g.fillStyle = '#e8a79a'; g.fillRect(W / 2 - 20, y0 + 34, 40, 74); } }); }
  function building(x, z, side, o = {}) { const floors = o.floors || 3 + Math.floor(rnd() * 5), w = o.w || 10 + rnd() * 8, d = 14, h = floors * 3.4 + 5;
    const wall = o.wall || pick(WALL), face = std(0xffffff, { map: facade(wall, floors, o.cols || 3 + Math.floor(rnd() * 2), { brick: o.brick, arch: o.arch, awn: o.awn === undefined ? (rnd() < .55 ? pick(['#4a8fe2', '#ea7fa2', '#5bbd8f', '#f2b443']) : null) : o.awn }) });
    const plain = std(o.brick ? 0xe08560 : new THREE.Color(wall).getHex());
    const mats = [side < 0 ? face : plain, side < 0 ? plain : face, std(0xebe6da), plain, face, plain];
    const m = new THREE.Mesh(new THREE.BoxGeometry(d, h, w), mats); m.position.set(x + side * d / 2, h / 2, z - w / 2); m.castShadow = m.receiveShadow = true; scene.add(m);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(d + .6, .6, w + .6), std(0xf5f2ea)); cap.position.set(m.position.x, h + .3, m.position.z); scene.add(cap); return w; }
  const BX = RW / 2 + 8;
  building(-BX, 26, -1, { floors: 7, w: 20, wall: '#f3d272', awn: '#4a8fe2', cols: 3 });
  building(BX, 26, 1, { floors: 6, w: 22, wall: '#e38a63', brick: true, arch: true, awn: null, cols: 3 });
  for (const side of [-1, 1]) { let z = 4; while (z > -LEN + 60) z -= building(side * BX, z, side) + (rnd() < .12 ? 8 : .5); }
  // 먼 곳 빌딩
  for (let i = 0; i < 18; i++) { const h = 30 + rnd() * 60, w = 10 + rnd() * 12;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), std(0xffffff, { map: facade(pick(['#e9eef4', '#f1e6dc', '#dfe9e6', '#e8e1ef']), Math.round(h / 4), 4, {}) }));
    m.position.set(-110 + i * 13 + (rnd() - .5) * 6, h / 2, -LEN + 20 - rnd() * 60); scene.add(m); }
  // 나무, 가로등, 우체통
  for (const s of [-1, 1]) for (let z = 2; z > -LEN + 80; z -= 19) { tree(s * (RW / 2 + 1.6), z - (s > 0 ? 8 : 0), .95); if (Math.round(z / 19) % 2 === 0) lamp(s * (RW / 2 + .9), z - 11, s); }
  mailbox(-(RW / 2 + 2.4), -10); mailbox(RW / 2 + 2.4, -40); mailbox(-(RW / 2 + 2.4), -70);
  // 버스 정류장
  const st = new THREE.Group(), blue = std(0x3d8fe3, { roughness: .5 });
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 7, 24, 1, true, -Math.PI / 2, Math.PI), blue); roof.rotation.x = -Math.PI / 2; roof.scale.set(1, .45, 1); roof.position.y = 3; roof.material.side = THREE.DoubleSide; st.add(roof);
  for (const z of [-3.3, 3.3]) for (const x of [-1.6, 1.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 3, 8), poleM); p.position.set(x, 1.5, z); st.add(p); }
  const glass = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.2, 6.4), std(0xcfe8f5, { transparent: true, opacity: .55 })); glass.position.set(1.6, 1.4, 0); st.add(glass);
  const ad = new THREE.Mesh(new THREE.BoxGeometry(.2, 2, 1.4), std(0xf3f0e6)); ad.position.set(-1.4, 1.2, -4.1); st.add(ad);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(.7, .14, 3.4), std(0xc68a50)); bench.position.set(.9, .75, .5); st.add(bench);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 3.6, 8), poleM); sp.position.set(-1.9, 1.8, -6); st.add(sp);
  const sign = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, .1, 28), std(0xf2d44a)); sign.rotation.z = Math.PI / 2; sign.position.set(-1.9, 3.6, -6); st.add(sign);
  const sign2 = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .12, 28), std(0x2fa35a)); sign2.rotation.z = Math.PI / 2; sign2.position.set(-1.9, 3.6, -6); st.add(sign2);
  st.traverse(o => { if (o.isMesh) o.castShadow = true; }); st.position.set(RW / 2 + 4.2, .25, -14); scene.add(st);
  cloud(-40, 60, -260, 1.4); cloud(30, 72, -300, 1.9); cloud(110, 58, -240, 1.1);
  document.getElementById('hud').hidden = false;
}

function buildArrive() {
  camera.fov = 44; camera.position.set(0, 7, 95); camera.lookAt(0, 38, -28);
  const plaza = tex(256, 256, (g, w, h) => { g.fillStyle = '#e2cdbb'; g.fillRect(0, 0, w, h); for (let i = 0; i < 600; i++) { g.fillStyle = pick(['#d8bfa9', '#ead8c8', '#cfb39c']); g.fillRect(rnd() * w, rnd() * h, 8, 4); } }, [30, 30]);
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), std(0xffffff, { map: plaza })); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; scene.add(gnd);
  // 남산타워
  const T = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(26, 7, 12), std(0xf3f6f7)); base.position.y = 3.5; T.add(base);
  const winTex = tex(256, 64, (g, w, h) => { g.fillStyle = '#eef2f3'; g.fillRect(0, 0, w, h); for (let x = 6; x < w; x += 22) { g.fillStyle = '#8fdbe6'; g.fillRect(x, 10, 16, 40); } });
  const bandM = std(0xffffff, { map: winTex });
  const band = new THREE.Mesh(new THREE.BoxGeometry(26.1, 4, 12.1), [bandM, bandM, std(0xf3f6f7), std(0xf3f6f7), bandM, bandM]); band.position.y = 3.6; T.add(band);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 52, 24), std(0xf5f5f2)); col.position.y = 33; T.add(col);
  for (const [y, r, h, c] of [[56, 7.5, 2, 0xb9c2c8], [58.5, 8.2, 3, 0x8fdbe6], [61.3, 8, 2.4, 0xd4dadd], [63.5, 6.5, 2.2, 0x8fdbe6], [65.6, 5, 2, 0xbfc7cc], [67.6, 3, 2, 0xe9ecee]]) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), std(c)); d.position.y = y; T.add(d); }
  for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.55 - i * .025, .6 - i * .025, 2.2, 12), std(i % 2 ? 0xffffff : 0xe1372f)); s.position.y = 69.8 + i * 2.2; T.add(s); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(6, .35, 8, 40), std(0xe8b8b8)); ring.rotation.x = Math.PI / 2; ring.position.y = 46; T.add(ring);
  T.traverse(o => { if (o.isMesh) o.castShadow = true; }); T.position.z = -28; scene.add(T);
  // 숲과 광장 소품
  for (let i = 0; i < 160; i++) { const side = rnd() < .5 ? -1 : 1; const t = tree(side * (17 + rnd() * 80), -4 - rnd() * 70, 2.6 + rnd() * 1.6); t.children[0].scale.y = .55; t.children[0].position.y = 1; t.children.slice(1).forEach(c => { c.position.y -= 1.2; c.scale.multiplyScalar(1.5); }); }
  for (const x of [-20, -9, 9, 20]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, .8), std(0xa8673f)); b.position.set(x, .7, 8); b.castShadow = true; scene.add(b); }
  for (const x of [-26, -14, 14, 26]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, 1, 10), std(0xe0372f)); h.position.set(x, .5, 14); scene.add(h); }
  const fence = new THREE.Group(); for (let i = -6; i <= 6; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(.15, 1, .15), std(0xffffff)); p.position.set(i * .9, .5, 0); fence.add(p); }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(11, .12, .12), std(0xffffff)); rail.position.y = .8; fence.add(rail); fence.position.set(0, 0, -12); scene.add(fence);
  const hedge = new THREE.Mesh(new THREE.BoxGeometry(10, .8, 2), std(0x6fb85a)); hedge.position.set(0, .4, -13.5); scene.add(hedge);
  // 시계탑
  const cp = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 7, 8), poleM); cp.position.set(0, 3.5, -16); scene.add(cp);
  const ck = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .2, 24), std(0xffffff)); ck.rotation.x = Math.PI / 2; ck.position.set(0, 7.2, -16); scene.add(ck);
  cloud(-60, 40, -150, 1.3); cloud(70, 30, -140, 1);
  sun.position.set(-40, 90, 60);
  document.getElementById('arrive').hidden = false;
}

function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.render(scene, camera);
