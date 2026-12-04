// 똥버스 충전소: ?scene=charge
import * as THREE from 'three';
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const rbox = (w, h, d, r, m) => { const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .15, bevelThickness: .15, bevelSegments: 3 }); g.translate(0, 0, -d / 2); return new THREE.Mesh(g, m); };

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffd9ec'); gr.addColorStop(1, '#fff6e0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const camera = new THREE.PerspectiveCamera(40, 16 / 9, .1, 400); camera.position.set(2, 6, 34); camera.lookAt(2, 5, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0xd9b8c8, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-14, 26, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 30, bottom: -20 }); scene.add(sun);

// 바닥 (전시장 바닥 + 주행 라인)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 80), lam(0xf3e4d2)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const lane = new THREE.Mesh(new THREE.PlaneGeometry(60, 5), lam(0xe0cdb8)); lane.rotation.x = -Math.PI / 2; lane.position.set(0, .01, 8); scene.add(lane);
for (let i = -6; i < 6; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(2, .3), lam(0xffffff)); d.rotation.x = -Math.PI / 2; d.position.set(i * 5, .02, 8); scene.add(d); }
// 뒷벽 (전시장 벽)
const wall = new THREE.Mesh(new THREE.PlaneGeometry(200, 40), lam(0xffeaf3)); wall.position.set(0, 20, -12); scene.add(wall);

// 큰 똥버스 (측면)
const PINK = lam(0xff8fbf), PINK2 = lam(0xf46aa5), WIN = lam(0xbfe6ff), DARK = lam(0x3a3a48), WHITE = lam(0xffffff);
function bus(scale, x, z, withDecal) { const g = new THREE.Group();
  const body = rbox(20, 7.5, 6, 1.6, PINK); body.position.y = 5; g.add(body);
  const skirt = rbox(20.2, 1.4, 6.2, .5, PINK2); skirt.position.y = 1.9; g.add(skirt);
  const roof = rbox(16, .8, 4.8, .4, PINK2); roof.position.y = 9.2; g.add(roof);
  for (let i = 0; i < 4; i++) { const w = rbox(2.6, 2.4, .2, .4, WIN); w.position.set(-7.4 + i * 3.2, 6.6, 3.2); g.add(w); }
  const front = rbox(2.4, 3.6, .2, .4, WIN); front.position.set(8.5, 6, 3.2); g.add(front);
  const door = rbox(2.2, 4.6, .2, .3, lam(0xffd1e6)); door.position.set(5.0, 4.6, 3.2); g.add(door);
  for (const wx of [-6, 6]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1, 24), DARK); wh.rotation.x = Math.PI / 2; wh.position.set(wx, 1.6, 3); g.add(wh);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 1.05, 16), lam(0xdedede)); hub.rotation.x = Math.PI / 2; hub.position.set(wx, 1.6, 3.02); g.add(hub); }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 8), lam(0xfff3a0)); lamp.position.set(10.05, 3.4, 2.4); g.add(lamp);
  if (withDecal) { const d = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.65), new THREE.MeshBasicMaterial({ transparent: true, map: tex(768, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.font = '800 78px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('바이오가스 똥버스', w / 2, h / 2 + 4); }) }));
    d.position.set(-3, 4.25, 3.25); g.add(d); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.scale.setScalar(scale); g.position.set(x, 0, z); scene.add(g); return g; }
bus(1, -6, -2, true);

// 충전기 (라임)
const ch = new THREE.Group();
const post = rbox(4.2, 9, 2.4, .6, lam(0xc6ec5a)); post.position.y = 4.5; ch.add(post);
const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: tex(512, 512, (c, w, h) => { c.fillStyle = '#20262e'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#c6ec5a'; c.font = '800 54px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('바이오 가스', w / 2, 120); c.fillText('충전 중', w / 2, 190);
  c.fillStyle = '#3a434e'; c.beginPath(); c.roundRect(50, 270, w - 100, 70, 35); c.fill(); c.fillStyle = '#c6ec5a'; c.beginPath(); c.roundRect(50, 270, (w - 100) * .6, 70, 35); c.fill();
  c.fillStyle = '#fff'; c.font = '700 64px "Noto Sans KR",sans-serif'; c.fillText('60%', w / 2, 440); }) }));
scr.position.set(0, 6, 1.36); ch.add(scr);
const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(1.9, 3, .6), new THREE.Vector3(3.6, 1.5, 2.6), new THREE.Vector3(4.4, 2.6, 5.4)]), 30, .22, 8), DARK); ch.add(cable);
const tag = rbox(2.4, 1.4, .3, .3, lam(0xffffff)); tag.position.set(0, 2.4, 1.3); ch.add(tag);
const tagIcon = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ transparent: true, map: tex(256, 128, (c) => { c.fillStyle = '#20262e'; c.font = '700 40px "Noto Sans KR",sans-serif'; c.textAlign = 'center'; c.fillText('여기에 태그', 128, 78); }) }));
tagIcon.position.set(0, 2.4, 1.5); ch.add(tagIcon);
ch.position.set(9, 0, 0); ch.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(ch);

// 미니 똥버스(휠체어) 다가오는 중
bus(.42, 17, 6, false);
// 에너지 구슬 2개가 미니 → 충전기로 이동
const orbM = new THREE.MeshBasicMaterial({ color: 0xffd23a });
for (const [x, y, s] of [[15, 6.5, 1], [12.4, 8.2, .85]]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.7 * s, 24, 16), orbM); o.position.set(x, y, 4); scene.add(o);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.3 * s, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: .35 })); glow.position.copy(o.position); scene.add(glow); }

function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize(); renderer.render(scene, camera);
