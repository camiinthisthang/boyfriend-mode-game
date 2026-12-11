// His side: a compact GTA-style city. Her real places become labeled stores, in their real directions but squeezed close.
// He runs or steals a car to each one, reads the mission, then does it in real life.
import * as THREE from 'three';
import { readGame, buildMissions, DEFAULT_CITY } from './game.js';
import { directionsUrl } from './places.js';
import { drawIcon } from './icons.js';
import { tick } from './neon.js';
import { makeCard, shareCard } from './card.js';
import { showEnd } from './setup.js';

const GAME = readGame();
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const touch = matchMedia('(pointer: coarse)').matches;
const missions = buildMissions(GAME);
const center = GAME.city || missions.find((m) => m.place)?.place || DEFAULT_CITY;
const cityName = GAME.city?.n || '';
// missions without a real place still get a symbolic spot in the city
const onMap = () => true;
const nameOf = (i) => missions[i].place?.n || missions[i].title;
const addrOf = (i) => missions[i].place?.ad || 'Anywhere · do it IRL';

const storeKey = `gtabf-${GAME.key}`;
const done = (() => { try { const d = JSON.parse(localStorage.getItem(storeKey) || '[]'); return missions.map((_, i) => !!d[i]); } catch { return missions.map(() => false); } })();
for (const r of GAME.progress || []) if (r.idx < done.length) done[r.idx] = !!r.done; // Neon is the source of truth when the game lives there
const save = () => { try { localStorage.setItem(storeKey, JSON.stringify(done)); } catch { /* private mode */ } };

let seed = [...String(GAME.key)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) || 7;
const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

// ---------- layout: real directions, squeezed distances ----------
const B = 44, ROAD = 12, BLK = B - ROAD;
const spots = [];
missions.forEach((m, i) => {
  if (!m.place) { const k = spots.filter((s) => s.sym).length, a = 0.7 + k * 2.4; spots.push({ i, sym: true, x: Math.sin(a) * 70, z: -Math.cos(a) * 70, real: 1e9 + k }); return; }
  let x = (m.place.lo - center.lo) * 111320 * Math.cos(center.la * Math.PI / 180), z = -(m.place.la - center.la) * 111320;
  const r = Math.hypot(x, z), rr = 46 + 30 * Math.log2(1 + r / 400);
  if (r < 1) { x = 0; z = -1; } spots.push({ i, x: (x / (r || 1)) * rr, z: (z / (r || 1)) * rr, real: r });
});
for (let it = 0; it < 40; it++) {
  for (const a of spots) for (const b of spots) {
    if (a === b) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.1;
    if (d < 60) { const p = (60 - d) / 2 / d; a.x -= dx * p; a.z -= dz * p; b.x += dx * p; b.z += dz * p; }
  }
}
const used = new Set(), blockOf = new Map();
spots.sort((a, b) => a.real - b.real).forEach((s) => {
  const bi = Math.floor(s.x / B), bj = Math.floor(s.z / B); let best = null, bd = Infinity;
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
    const k = `${bi + dx},${bj + dz}`; if (used.has(k)) continue;
    const d = Math.hypot((bi + dx + 0.5) * B - s.x, (bj + dz + 0.5) * B - s.z); if (d < bd) { bd = d; best = [bi + dx, bj + dz]; }
  }
  s.bi = best[0]; s.bj = best[1]; used.add(`${s.bi},${s.bj}`); blockOf.set(`${s.bi},${s.bj}`, s);
});
const N = Math.max(4, ...spots.map((s) => Math.max(Math.abs(s.bi), Math.abs(s.bj + 1), Math.abs(s.bi + 1), Math.abs(s.bj)) + 2));
const SPAN = N * B; // land is -SPAN..SPAN on both axes

// ---------- renderer ----------
const host = document.getElementById('map');
const renderer = new THREE.WebGLRenderer({ antialias: !touch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, touch ? 1.25 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !touch; renderer.shadowMap.type = THREE.PCFShadowMap;
host.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const SKY = 0xffc9b8;
scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 140, 420);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.5, 1200);
scene.add(new THREE.HemisphereLight(0xfff1f6, 0x9f8aa8, 1.5));
const sun = new THREE.DirectionalLight(0xffe2c4, 2.2); sun.position.set(60, 90, 40);
sun.castShadow = !touch; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 260 });
scene.add(sun, sun.target);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
function instanced(geo, material, list, shadow = true) {
  const m = new THREE.InstancedMesh(geo, material, list.length || 1); const o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((p, k) => { o.position.set(p.x, p.y || 0, p.z); o.rotation.set(0, p.ry || 0, 0); o.scale.set(p.w || 1, p.h || 1, p.d || 1); o.updateMatrix(); m.setMatrixAt(k, o.matrix); if (p.c !== undefined) m.setColorAt(k, c.set(p.c)); });
  if (!list.length) m.count = 0; m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m;
}
function textTex(lines, w = 512, h = 128, bg = null, fg = '#fff') {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, h * 0.22); x.fill(); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, k) => {
    let s = l.size; x.font = `${l.font || 400} ${s}px ${l.family || 'Anton, Impact, sans-serif'}`;
    while (x.measureText(l.t).width > w - 40 && s > 10) { s -= 2; x.font = `${l.font || 400} ${s}px ${l.family || 'Anton, Impact, sans-serif'}`; }
    if (l.stroke) { x.lineWidth = l.stroke; x.strokeStyle = '#2a1030'; x.strokeText(l.t, w / 2, l.y * h); }
    x.fillStyle = l.c || fg; x.fillText(l.t, w / 2, l.y * h);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- ground ----------
const water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), mat(0x5fcbe0)); water.rotation.x = -Math.PI / 2; water.position.y = -0.6; scene.add(water);
const sand = new THREE.Mesh(new THREE.PlaneGeometry(SPAN * 2 + 50, SPAN * 2 + 50), mat(0xf6dfb8)); sand.rotation.x = -Math.PI / 2; sand.position.y = -0.05; sand.receiveShadow = true; scene.add(sand);
const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(SPAN * 2 + ROAD, SPAN * 2 + ROAD), mat(0x5e5868)); asphalt.rotation.x = -Math.PI / 2; asphalt.position.y = 0.01; asphalt.receiveShadow = true; scene.add(asphalt);

const solids = new Map(); // block key -> AABBs
const addSolid = (bi, bj, x0, z0, x1, z1, h) => { const k = `${bi},${bj}`; if (!solids.has(k)) solids.set(k, []); solids.get(k).push({ x0, z0, x1, z1, h }); };
const walks = [], parks = [], dashes = [], palms = [], low = [], mid = [], tall = [], cars = [];
const PASTEL = [0xffd6e0, 0xffe7c2, 0xd9f2e6, 0xd6e6ff, 0xf0dcff, 0xfff4c9, 0xffffff, 0xc9f0f2, 0xffc6c6];
for (let bi = -N; bi < N; bi++) for (let bj = -N; bj < N; bj++) {
  const cx = (bi + 0.5) * B, cz = (bj + 0.5) * B, k = `${bi},${bj}`;
  if (blockOf.has(k)) { walks.push({ x: cx, z: cz, w: BLK, h: 0.3, d: BLK, y: 0, c: 0xfff0f6 }); continue; }
  const park = Math.abs(bi + 0.5) + Math.abs(bj + 0.5) > 1.5 && rnd() < 0.13;
  walks.push({ x: cx, z: cz, w: BLK, h: 0.3, d: BLK, y: 0, c: 0xe9e1e6 });
  if (park) {
    parks.push({ x: cx, z: cz, w: BLK - 4, h: 0.12, d: BLK - 4, y: 0.3 });
    for (let p = 0; p < 6; p++) palms.push({ x: cx + (rnd() - 0.5) * 22, z: cz + (rnd() - 0.5) * 22, s: 0.8 + rnd() * 0.5 });
    continue;
  }
  const edge = Math.max(Math.abs(bi + 0.5), Math.abs(bj + 0.5)) / N, tower = rnd() < 0.35 - edge * 0.25;
  const lots = tower ? [[0, 0, 22]] : [[-7, -7, 12.5], [7, -7, 12.5], [-7, 7, 12.5], [7, 7, 12.5]];
  for (const [ox, oz, s] of lots) {
    const w = s * (0.85 + rnd() * 0.15), d = s * (0.85 + rnd() * 0.15);
    const h = tower ? 30 + rnd() * 40 * (1 - edge) : 6 + rnd() * (edge > 0.7 ? 8 : 20);
    (h > 30 ? tall : h > 14 ? mid : low).push({ x: cx + ox, z: cz + oz, w, h, d, y: 0.3, c: pick(PASTEL) });
    addSolid(bi, bj, cx + ox - w / 2, cz + oz - d / 2, cx + ox + w / 2, cz + oz + d / 2, h + 0.3);
  }
  if (rnd() < 0.5) palms.push({ x: cx - BLK / 2 + 1.5, z: cz - BLK / 2 + 1.5, s: 1 });
  if (rnd() < 0.5) palms.push({ x: cx + BLK / 2 - 1.5, z: cz + BLK / 2 - 1.5, s: 1 });
}
for (let k = -N; k <= N; k++) for (let s = -N; s < N; s++) for (const f of [0.2, 0.5, 0.8]) {
  dashes.push({ x: k * B, z: (s + 0.5) * B + (f - 0.5) * BLK, w: 0.35, h: 0.03, d: 3, y: 0.02 });
  dashes.push({ x: (s + 0.5) * B + (f - 0.5) * BLK, z: k * B, w: 3, h: 0.03, d: 0.35, y: 0.02 });
}
for (let a = 0; a < 70; a++) { const t = (a / 70) * Math.PI * 2, r = SPAN + 14; palms.push({ x: Math.max(-r, Math.min(r, Math.cos(t) * r * 1.42)), z: Math.max(-r, Math.min(r, Math.sin(t) * r * 1.42)), s: 1 + rnd() * 0.4 }); }
instanced(box, mat(0xffffff), walks, false);
instanced(box, mat(0x9fdc8a), parks, false);
instanced(box, mat(0xfff7e8), dashes, false);

// windows drawn in the shader from world position, so they stay square on any building size
function windowMat() {
  const m = mat(0xffffff);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp4 = vec4(transformed, 1.0); vec3 wn = normal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn = mat3(instanceMatrix) * wn;
        #endif
        vWP = (modelMatrix * wp4).xyz; vWN = normalize(wn);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float side = 1.0 - step(0.5, abs(vWN.y));
        float u = abs(vWN.x) > 0.5 ? vWP.z : vWP.x;
        vec2 g = fract(vec2(u / 3.0, (vWP.y - 0.3) / 3.4));
        float win = step(0.22, g.x) * step(g.x, 0.78) * step(0.3, g.y) * step(g.y, 0.82) * step(2.2, vWP.y) * side;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.62, 0.86), win * 0.8);
`);
  };
  return m;
}
const wm = windowMat();
instanced(box, wm, low); instanced(box, wm, mid); instanced(box, wm, tall);
// roof trims
instanced(box, mat(0xffffff), [...mid, ...tall].map((b) => ({ x: b.x, z: b.z, y: b.y + b.h, w: b.w + 0.6, h: 0.8, d: b.d + 0.6 })), false);

// palms
const trunkG = new THREE.CylinderGeometry(0.22, 0.38, 7, 6); trunkG.translate(0, 3.5, 0);
const leafG = new THREE.ConeGeometry(3.2, 1.6, 7); leafG.translate(0, 7.2, 0);
instanced(trunkG, mat(0xb9895c), palms.map((p) => ({ ...p, w: p.s, h: p.s, d: p.s })));
instanced(leafG, mat(0x3fb36b), palms.map((p) => ({ ...p, w: p.s, h: p.s, d: p.s, ry: p.x })));

// city sign on the north beach, Vinewood style
if (cityName) {
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(110, 22), new THREE.MeshBasicMaterial({ map: textTex([{ t: cityName.toUpperCase(), size: 110, y: 0.55, stroke: 10 }], 1024, 200), transparent: true, fog: false }));
  sign.position.set(0, 16, -SPAN - 30); scene.add(sign);
}

// ---------- mission stores ----------
const STORE = [0xffffff, 0xfff0f6, 0xf6f0ff];
const stores = spots.map((s) => {
  const m = missions[s.i], cx = (s.bi + 0.5) * B, cz = (s.bj + 0.5) * B;
  // storefront faces the city centre so he sees it coming from spawn
  const ax = Math.abs(cx) > Math.abs(cz), dir = ax ? -Math.sign(cx) : -Math.sign(cz) || 1;
  const fx = ax ? dir : 0, fz = ax ? 0 : dir;
  const g = new THREE.Group(); g.position.set(cx, 0.3, cz); g.rotation.y = Math.atan2(fx, fz); scene.add(g);
  const body = new THREE.Mesh(box, mat(STORE[s.i % 3])); body.scale.set(26, 10, 13); body.position.z = -7; body.castShadow = body.receiveShadow = true; g.add(body);
  const awn = new THREE.Mesh(box, mat(s.sym ? 0xc9a7ff : 0xff5c9a)); awn.scale.set(24, 0.6, 3); awn.position.set(0, 4.2, -0.2); g.add(awn);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.6), mat(0x7fb7e6, { emissive: 0x223355 })); glass.position.set(0, 2, -0.45); g.add(glass);
  const signM = new THREE.MeshBasicMaterial({ map: textTex([{ t: nameOf(s.i).toUpperCase(), size: 74, y: 0.55 }], 1024, 160, '#2a1030') });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.4), signM); sign.position.set(0, 7, -0.45); g.add(sign);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.8, 40), new THREE.MeshBasicMaterial({ color: 0xff5c9a, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.05, 7); g.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xff5c9a, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.set(0, 30, 7); g.add(beam);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, fog: false })); tag.scale.set(26, 6.5, 1); tag.position.set(0, 19, -2); tag.renderOrder = 5; g.add(tag);
  for (const p of [-14, 14]) palms.push({ x: cx + p, z: cz + p, s: 1 });
  // solid only the store box (in world space)
  const hw = ax ? 6.5 : 13, hd = ax ? 13 : 6.5, ox = cx - fx * 7, oz = cz - fz * 7;
  addSolid(s.bi, s.bj, ox - hw, oz - hd, ox + hw, oz + hd, 10.3);
  const ringW = new THREE.Vector3(cx + fx * 7, 0, cz + fz * 7);
  return { i: s.i, g, ring, beam, tag, pos: ringW, tagKey: '' };
});
const storeOf = (i) => stores.find((s) => s.i === i);
function tagTex(i, bg) {
  const w = 1024, h = 256, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, h * 0.22); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(h / 2, h / 2, h * 0.34, 0, 7); x.fill(); drawIcon(x, missions[i].icon, h / 2, h / 2, h * 0.2, bg, '#fff');
  const t = `${done[i] ? 'DONE' : i + 1} · ${nameOf(i)}`; let sz = 120; x.font = `400 ${sz}px Anton, Impact, sans-serif`;
  while (x.measureText(t).width > w - h - 40 && sz > 10) { sz -= 2; x.font = `400 ${sz}px Anton, Impact, sans-serif`; }
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, (w + h) / 2 - 10, h / 2);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
function paintStores() {
  stores.forEach((s) => {
    const c = done[s.i] ? 0x3ccf7a : s.i === gps ? 0xc45bff : 0xff5c9a;
    s.ring.material.color.set(c); s.beam.material.color.set(c);
    const key = `${done[s.i]}|${s.i === gps}`; if (key === s.tagKey) return; s.tagKey = key;
    s.tag.material.map?.dispose();
    s.tag.material.map = tagTex(s.i, done[s.i] ? '#2f9e5f' : s.i === gps ? '#8a3ff0' : '#ff5c9a');
    s.tag.material.needsUpdate = true;
  });
}

// ---------- people & cars ----------
function makeGuy() {
  const g = new THREE.Group(), skin = mat(0xc98d6a), shirt = mat(0xff5c9a), pants = mat(0x2d3a5a);
  const part = (w, h, d, m, x, y, z) => { const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); p.position.set(x, y, z); p.castShadow = true; g.add(p); return p; };
  const pivot = (x, y, w, h, m) => { const p = new THREE.Group(); p.position.set(x, y, 0); const s = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), m); s.position.y = -h / 2; s.castShadow = true; p.add(s); g.add(p); return p; };
  const legL = pivot(-0.2, 0.95, 0.3, 0.95, pants), legR = pivot(0.2, 0.95, 0.3, 0.95, pants);
  part(0.75, 0.75, 0.42, shirt, 0, 1.35, 0);
  const armL = pivot(-0.5, 1.68, 0.22, 0.75, skin), armR = pivot(0.5, 1.68, 0.22, 0.75, skin);
  part(0.48, 0.5, 0.48, skin, 0, 2.0, 0);
  part(0.54, 0.16, 0.54, mat(0x2a1030), 0, 2.3, 0); part(0.5, 0.06, 0.3, mat(0x2a1030), 0, 2.25, -0.35);
  return { g, legL, legR, armL, armR };
}
const CAR_COLORS = [0xff5c9a, 0x5cc8ff, 0xffd23f, 0xffffff, 0x9b6bff, 0x3ccf7a, 0xff8a5c, 0x2a1030];
const wheelG = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 12); wheelG.rotateZ(Math.PI / 2);
function makeCar(color) {
  const g = new THREE.Group(), body = mat(color);
  const add = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.scale.set(sx, sy, sz); p.castShadow = true; g.add(p); return p; };
  add(box, body, 0, 0.3, 0, 2.1, 0.75, 4.4);
  add(box, mat(0x223044), 0, 1.05, 0.25, 1.8, 0.62, 2.1);
  add(box, body, 0, 1.67, 0.25, 1.82, 0.08, 2.0);
  for (const [x, z] of [[-1, -1.4], [1, -1.4], [-1, 1.45], [1, 1.45]]) add(wheelG, mat(0x1b1b22), x, 0.42, z);
  add(box, mat(0xfff6c8, { emissive: 0xfff2a0 }), -0.65, 0.55, -2.21, 0.45, 0.22, 0.05); add(box, mat(0xfff6c8, { emissive: 0xfff2a0 }), 0.65, 0.55, -2.21, 0.45, 0.22, 0.05);
  add(box, mat(0xff3355, { emissive: 0x991122 }), -0.7, 0.6, 2.21, 0.4, 0.18, 0.05); add(box, mat(0xff3355, { emissive: 0x991122 }), 0.7, 0.6, 2.21, 0.4, 0.18, 0.05);
  scene.add(g); return g;
}
const guy = makeGuy(); scene.add(guy.g);
const nameTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex([{ t: GAME.him, size: 62, y: 0.52, font: 800, family: 'Inter, sans-serif' }], 512, 112, '#2a1030'), depthTest: false })); nameTag.scale.set(3.4, 0.75, 1); nameTag.renderOrder = 6; scene.add(nameTag);
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 4), new THREE.MeshBasicMaterial({ color: 0xc45bff, depthTest: false })); arrow.geometry.rotateX(-Math.PI / 2); arrow.scale.set(1, 0.3, 1.5); arrow.renderOrder = 7; scene.add(arrow);

const P = { x: 0, z: 0, h: 0, speed: 0, car: null, walkT: 0 };
const dirOf = (h) => [-Math.sin(h), -Math.cos(h)];
// parked cars along curbs, traffic on the right-hand lanes
for (let k = 0; k < 10; k++) {
  const bi = Math.floor(rnd() * 2 * N) - N, bj = Math.floor(rnd() * 2 * N) - N, side = rnd() < 0.5;
  const c = { mesh: makeCar(pick(CAR_COLORS)), x: (bi + 0.5) * B + (side ? 0 : -BLK / 2 - 1.6), z: (bj + 0.5) * B + (side ? -BLK / 2 - 1.6 : 0), h: side ? Math.PI / 2 : 0, speed: 0, mode: 'parked' };
  cars.push(c);
}
cars.push({ mesh: makeCar(0xff5c9a), x: 3, z: 8, h: 0, speed: 0, mode: 'parked' });
const LANE = 3;
for (let k = 0; k < (touch ? 8 : 12); k++) {
  const ax = rnd() < 0.5, line = (Math.floor(rnd() * (2 * N - 1)) - N + 1) * B, along = (rnd() * 2 - 1) * (SPAN - B), d = rnd() < 0.5 ? 1 : -1;
  const c = { mesh: makeCar(pick(CAR_COLORS)), mode: 'traffic', dx: ax ? d : 0, dz: ax ? 0 : d, speed: 11 + rnd() * 4, line };
  c.x = ax ? along : line - d * LANE; c.z = ax ? line + d * LANE : along; c.h = Math.atan2(-c.dx, -c.dz);
  cars.push(c);
}

// ---------- collisions ----------
function collide(o, r) {
  let hit = false; const bi = Math.floor(o.x / B), bj = Math.floor(o.z / B);
  for (let a = bi - 1; a <= bi + 1; a++) for (let b = bj - 1; b <= bj + 1; b++) for (const s of solids.get(`${a},${b}`) || []) {
    const cx = Math.max(s.x0, Math.min(o.x, s.x1)), cz = Math.max(s.z0, Math.min(o.z, s.z1)), dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
    if (d < r) {
      hit = true;
      if (d > 1e-4) { o.x = cx + (dx / d) * r; o.z = cz + (dz / d) * r; }
      else { const m = [o.x - s.x0, s.x1 - o.x, o.z - s.z0, s.z1 - o.z], k = m.indexOf(Math.min(...m)); if (k === 0) o.x = s.x0 - r; else if (k === 1) o.x = s.x1 + r; else if (k === 2) o.z = s.z0 - r; else o.z = s.z1 + r; }
    }
  }
  const L = SPAN + 18; if (Math.abs(o.x) > L || Math.abs(o.z) > L) { hit = true; o.x = Math.max(-L, Math.min(L, o.x)); o.z = Math.max(-L, Math.min(L, o.z)); }
  return hit;
}

// ---------- state ----------
const keys = new Set(); const joy = { x: 0, y: 0 }; let boostBtn = false;
let overview = false, gps = -1, near = -1, nearCar = null, modal = -1, started = false, lastPrompt = '', lastChip = '';
const seen = new Set();
const endOpen = () => !!document.querySelector('.endcard');
const cam = { yaw: 0, pitch: 0.32, drag: null };

function setGps(i, announce) {
  gps = i; renderPanel(); paintStores(); drawMiniBase(); lastChip = '';
  if (announce && i >= 0) toast(`GPS set: ${nameOf(i)}`, 1800);
}
const nextGps = () => {
  let best = -1, bd = Infinity;
  stores.forEach((s) => { if (done[s.i]) return; const d = Math.hypot(s.pos.x - P.x, s.pos.z - P.z); if (d < bd) { bd = d; best = s.i; } });
  setGps(best);
};

// ---------- UI ----------
const ui = document.getElementById('ui');
ui.innerHTML = `
  <div class="irl" id="u-panel"><div class="irl-head"><b>MISSIONS · IRL</b><span id="u-count"></span></div><ol id="u-list"></ol><button class="irl-card" id="u-card">Share mission card</button></div>
  <div class="gpschip hidden" id="u-gps"><i>▲</i><span><b></b><em></em></span></div>
  <canvas class="minimap" id="u-mini" width="320" height="320"></canvas>
  <div class="speedo hidden" id="u-speed"><b>0</b><span>MPH</span></div>
  <div class="prompt hidden" id="u-prompt"></div>
  <div class="tbtns">
    <button id="u-read" class="tb read hidden">READ<small>${touch ? '' : 'E'}</small></button>
    <button id="u-boost" class="tb">${touch ? 'RUN' : 'BOOST'}<small>${touch ? '' : 'SHIFT'}</small></button>
    <button id="u-car" class="tb">CAR<small>${touch ? '' : 'C'}</small></button>
    <button id="u-map" class="tb">MAP<small>${touch ? '' : 'M'}</small></button>
  </div>
  ${touch ? '<div class="joy" id="u-joy"><div class="joy-knob"></div></div>' : '<div class="keys">WASD to move · drag to look · Shift run/boost · C steal a car · E read · M map</div>'}
  <div class="banner hidden" id="u-banner"></div>
  <div class="toast hidden" id="u-toast"></div>
  <div class="mview hidden" id="u-modal"></div>`;
const $ = (id) => document.getElementById(id);
let toastT = 0;
function toast(t, ms = 2600) { const el = $('u-toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hidden'), ms); }

function renderPanel() {
  $('u-count').textContent = `${done.filter(Boolean).length}/${missions.length}`;
  $('u-list').innerHTML = missions.map((m, i) => `<li data-i="${i}" class="${done[i] ? 'done' : ''}${i === gps ? ' tgt' : ''}"><i>${done[i] ? '✓' : i + 1}</i><span>${esc(m.title)}<em>${esc(m.place ? m.place.n : 'Anywhere · on the map')}</em></span></li>`).join('');
}
$('u-list').addEventListener('click', (e) => { const li = e.target.closest('li'); if (!li) return; const i = +li.dataset.i; if (onMap(i) && i !== near && !done[i]) setGps(i, true); else openMission(i); });
$('u-panel').querySelector('.irl-head').onclick = () => $('u-panel').classList.toggle('min');
if (touch) $('u-panel').classList.add('min');
const card = async () => { toast('Making your mission card...', 1500); shareCard(await makeCard({ her: GAME.her, him: GAME.him, city: GAME.city }, missions, done), `gta-boyfriend-${GAME.him}`); };
$('u-card').onclick = card;

function openMission(i) {
  const m = missions[i]; if (!m) return;
  modal = i; keys.clear(); joy.x = joy.y = 0;
  $('u-modal').innerHTML = `<div class="mview-card">
    <div class="mview-kicker">MISSION ${i + 1} OF ${missions.length} · FROM ${esc(GAME.her.toUpperCase())}</div>
    <h2>${esc(m.title)}</h2>
    <p class="mview-ask">"${esc(m.ask)}"</p>
    <div class="mview-task"><span>YOUR REAL-LIFE TASK</span>${esc(m.task)}</div>
    ${!m.place ? '' : `<div class="mview-place"><b><i class="pinic"></i>${esc(m.place.n)}</b><span>${esc(m.place.ad)}</span><a href="${directionsUrl(m.place)}" target="_blank" rel="noopener">Directions IRL ↗</a></div>`}
    <div class="mview-btns">${done[i] ? '<button data-a="undo" class="ghost">Not done yet</button><button data-a="x">Close</button>' : '<button data-a="x" class="ghost">Later</button><button data-a="done">I did it in real life ✓</button>'}</div>
  </div>`;
  $('u-modal').classList.remove('hidden');
}
const closeMission = () => { $('u-modal').classList.add('hidden'); modal = -1; };
function setDone(i, v) {
  done[i] = v; save(); renderPanel(); paintStores(); drawMiniBase();
  if (GAME.id) tick(GAME.id, i, v);
  const n = done.filter(Boolean).length;
  if (v) toast(n === missions.length ? 'ALL MISSIONS PASSED' : `MISSION PASSED · ${n}/${missions.length}`, 2400);
  if (v && i === gps) nextGps(); else paintStores();
  if (v && n === missions.length) setTimeout(() => showEnd(GAME, card), 900);
}
$('u-modal').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b) { if (e.target.id === 'u-modal') closeMission(); return; }
  const i = modal; closeMission();
  if (b.dataset.a === 'done') setDone(i, true);
  if (b.dataset.a === 'undo') setDone(i, false);
});

function toggleCar() {
  if (P.car) {
    const c = P.car, [fx, fz] = dirOf(c.h);
    c.mode = 'parked'; c.speed = 0; P.car = null;
    P.x = c.x + fz * 2.2; P.z = c.z - fx * 2.2; collide(P, 0.5); P.h = c.h; P.speed = 0;
    guy.g.visible = true; $('u-car').firstChild.textContent = 'CAR'; $('u-speed').classList.add('hidden');
    return;
  }
  let c = nearCar;
  if (!c) { // GTA magic: a car shows up for him
    const [fx, fz] = dirOf(P.h); c = { mesh: makeCar(pick(CAR_COLORS)), x: P.x + fx * 3, z: P.z + fz * 3, h: P.h, speed: 0, mode: 'parked' }; collide(c, 1.4); cars.push(c);
    toast('Car delivered. Hop in.', 1500);
  } else toast(c.mode === 'traffic' ? 'Grand theft auto. She would be proud.' : 'You stole a car.', 1700);
  if (c.mode === 'traffic') c.speed = 0; c.mode = 'player'; P.car = c; guy.g.visible = false;
  $('u-car').firstChild.textContent = 'EXIT'; $('u-speed').classList.remove('hidden');
}
function toggleOverview() { overview = !overview; $('u-map').firstChild.textContent = overview ? 'BACK' : 'MAP'; }
$('u-car').onclick = toggleCar; $('u-map').onclick = toggleOverview; $('u-mini').onclick = toggleOverview; $('u-read').onclick = () => near >= 0 && openMission(near);
const hold = (el, on) => { el.addEventListener('pointerdown', (e) => { e.preventDefault(); on(true); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, () => on(false))); };
hold($('u-boost'), (v) => { boostBtn = v; });

addEventListener('keydown', (e) => {
  if (!started) return;
  if (modal >= 0) { if (e.key === 'Escape') closeMission(); if (e.key === 'Enter') $('u-modal').querySelector('.mview-btns button:last-child')?.click(); return; }
  if (endOpen()) return;
  if (e.repeat) { keys.add(e.key.toLowerCase()); return; }
  const k = e.key.toLowerCase(); keys.add(k);
  if (k === 'e') { if (near >= 0) openMission(near); else if (P.car || nearCar) toggleCar(); }
  if (k === 'c' || k === 'f') toggleCar();
  if (k === 'm') toggleOverview();
  if (k.startsWith('arrow') || k === ' ') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
// drag to look around
const cv = renderer.domElement;
cv.addEventListener('pointerdown', (e) => { cam.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => { if (!cam.drag || cam.drag.id !== e.pointerId) return; cam.yaw -= (e.clientX - cam.drag.x) * 0.006; cam.pitch = Math.max(0.12, Math.min(0.9, cam.pitch + (e.clientY - cam.drag.y) * 0.004)); cam.drag.x = e.clientX; cam.drag.y = e.clientY; cam.free = 1.2; });
addEventListener('pointerup', () => { cam.drag = null; });

if (touch) {
  const pad = $('u-joy'), knob = pad.firstElementChild; let id = null;
  const move = (e) => {
    const r = pad.getBoundingClientRect(), R = r.width / 2;
    let x = e.clientX - r.left - R, y = e.clientY - r.top - R; const l = Math.hypot(x, y);
    if (l > R) { x *= R / l; y *= R / l; }
    joy.x = x / R; joy.y = y / R; knob.style.transform = `translate(${x}px, ${y}px)`;
  };
  pad.addEventListener('pointerdown', (e) => { e.stopPropagation(); id = e.pointerId; pad.setPointerCapture(id); move(e); });
  pad.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
  const end = () => { id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
}

// ---------- minimap ----------
const mini = $('u-mini'), mctx = mini.getContext('2d'), base = document.createElement('canvas'); base.width = base.height = 320;
const MS = 320 / (2 * SPAN + 60), mx = (x) => 160 + x * MS, mz = (z) => 160 + z * MS;
function drawMiniBase() {
  const c = base.getContext('2d'); c.fillStyle = '#5fcbe0'; c.fillRect(0, 0, 320, 320);
  c.fillStyle = '#f6dfb8'; c.fillRect(mx(-SPAN - 25), mz(-SPAN - 25), (2 * SPAN + 50) * MS, (2 * SPAN + 50) * MS);
  c.fillStyle = '#6d6677'; c.fillRect(mx(-SPAN - 6), mz(-SPAN - 6), (2 * SPAN + 12) * MS, (2 * SPAN + 12) * MS);
  for (const w of walks) { c.fillStyle = w.c === 0xfff0f6 ? '#ffd0e4' : '#e9e1e6'; c.fillRect(mx(w.x - BLK / 2), mz(w.z - BLK / 2), BLK * MS, BLK * MS); }
  c.fillStyle = '#9fdc8a'; for (const p of parks) c.fillRect(mx(p.x - p.w / 2), mz(p.z - p.d / 2), p.w * MS, p.d * MS);
  c.fillStyle = '#d3c6d6'; for (const b of [...low, ...mid, ...tall]) c.fillRect(mx(b.x - b.w / 2), mz(b.z - b.d / 2), b.w * MS, b.d * MS);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 13px Inter, sans-serif';
  for (const s of stores) {
    const x = mx(s.pos.x), z = mz(s.pos.z), col = done[s.i] ? '#3ccf7a' : s.i === gps ? '#a55cff' : '#ff5c9a';
    c.shadowColor = 'rgba(42,16,48,.35)'; c.shadowBlur = 4; c.fillStyle = col; c.beginPath(); c.arc(x, z, 19, 0, 7); c.fill(); c.shadowBlur = 0;
    c.lineWidth = 3.5; c.strokeStyle = '#fff'; c.stroke(); drawIcon(c, missions[s.i].icon, x, z, 11, '#fff', col);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 15, z - 15, 9, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = col; c.stroke();
    c.fillStyle = col; c.fillText(done[s.i] ? '✓' : String(s.i + 1), x + 15, z - 14.5);
  }
}
function drawMini() {
  mctx.drawImage(base, 0, 0);
  if (gps >= 0) { const s = storeOf(gps); mctx.strokeStyle = '#c45bff'; mctx.lineWidth = 4; mctx.setLineDash([8, 6]); mctx.beginPath(); mctx.moveTo(mx(P.x), mz(P.z)); mctx.lineTo(mx(s.pos.x), mz(s.pos.z)); mctx.stroke(); mctx.setLineDash([]); mctx.beginPath(); mctx.arc(mx(s.pos.x), mz(s.pos.z), 15, 0, 7); mctx.stroke(); }
  const h = P.car ? P.car.h : P.h, x = P.car ? P.car.x : P.x, z = P.car ? P.car.z : P.z;
  mctx.save(); mctx.translate(mx(x), mz(z)); mctx.rotate(-h); mctx.fillStyle = '#fff'; mctx.strokeStyle = '#2a1030'; mctx.lineWidth = 3;
  mctx.beginPath(); mctx.moveTo(0, -12); mctx.lineTo(8, 9); mctx.lineTo(0, 4); mctx.lineTo(-8, 9); mctx.closePath(); mctx.stroke(); mctx.fill(); mctx.restore();
}

// keep the camera out of buildings
function camClip(tx, tz, w) {
  for (let t = 0.12; t <= 1.001; t += 0.08) {
    const x = tx + (w.x - tx) * t, z = tz + (w.z - tz) * t, y = 1.8 + (w.y - 1.8) * t;
    for (const s of solids.get(`${Math.floor(x / B)},${Math.floor(z / B)}`) || []) if (x > s.x0 - 0.8 && x < s.x1 + 0.8 && z > s.z0 - 0.8 && z < s.z1 + 0.8 && y < s.h + 0.6) return Math.max(0.1, t - 0.08);
  }
  return 1;
}

// ---------- loop ----------
const k2 = (a) => a.some((k) => keys.has(k));
let last = performance.now(), miniT = 0, tt = 0;
const camPos = new THREE.Vector3(0, 30, 40), look = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; tt += dt;
  const live = started && modal < 0 && !endOpen() && !overview;
  let fwd = live ? (k2(['w', 'arrowup']) ? 1 : 0) - (k2(['s', 'arrowdown']) ? 1 : 0) - joy.y : 0;
  let side = live ? (k2(['d', 'arrowright']) ? 1 : 0) - (k2(['a', 'arrowleft']) ? 1 : 0) + joy.x : 0;
  fwd = Math.max(-1, Math.min(1, fwd)); side = Math.max(-1, Math.min(1, side));
  const boost = live && (boostBtn || keys.has('shift'));

  if (P.car) {
    const c = P.car, top = boost ? 52 : 30, target = fwd * (fwd < 0 ? 12 : top);
    c.speed += (target - c.speed) * Math.min(1, dt * (fwd ? (boost ? 1.6 : 1.1) : 1.6));
    c.h -= side * dt * 2.3 * Math.min(1, Math.abs(c.speed) / 8) * Math.sign(c.speed || 1);
    const [fx, fz] = dirOf(c.h); c.x += fx * c.speed * dt; c.z += fz * c.speed * dt;
    if (collide(c, 1.5)) c.speed *= 0.6;
    for (const o of cars) if (o !== c) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d < 3.6) { c.x -= (dx / d) * (3.6 - d); c.z -= (dz / d) * (3.6 - d); c.speed *= 0.5; } }
    P.x = c.x; P.z = c.z; P.h = c.h;
    if ((tt * 10 | 0) % 2 === 0) $('u-speed').firstChild.textContent = Math.round(Math.abs(c.speed) * 2.6);
  } else {
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    let mvx = fx * fwd + rx * side, mvz = fz * fwd + rz * side; const l = Math.hypot(mvx, mvz);
    const top = boost ? 15 : 8.5, want = Math.min(1, l) * top;
    P.speed += (want - P.speed) * Math.min(1, dt * 10);
    if (l > 0.05) { mvx /= l; mvz /= l; const th = Math.atan2(-mvx, -mvz); P.h += Math.atan2(Math.sin(th - P.h), Math.cos(th - P.h)) * Math.min(1, dt * 12); }
    if (P.speed > 0.05) { const [dx, dz] = dirOf(P.h); P.x += dx * P.speed * dt; P.z += dz * P.speed * dt; collide(P, 0.6); }
    for (const o of cars) { const dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz); if (d < 2.3) { P.x = o.x + (dx / (d || 1)) * 2.3; P.z = o.z + (dz / (d || 1)) * 2.3; } }
    P.walkT += dt * P.speed * 1.4; const sw = Math.sin(P.walkT) * Math.min(1, P.speed / 6) * 0.9;
    guy.legL.rotation.x = sw; guy.legR.rotation.x = -sw; guy.armL.rotation.x = -sw; guy.armR.rotation.x = sw;
    guy.g.position.set(P.x, 0.3 + Math.abs(Math.sin(P.walkT)) * 0.08 * Math.min(1, P.speed / 6), P.z); guy.g.rotation.y = P.h;
  }

  // traffic
  for (const c of cars) {
    if (c.mode === 'traffic') {
      const [fx, fz] = [c.dx, c.dz]; let blocked = false;
      const ax = P.x - c.x, az = P.z - c.z, ahead = ax * fx + az * fz; if (ahead > 0 && ahead < 8 && Math.abs(ax * fz - az * fx) < 2.4) blocked = true;
      for (const o of cars) if (o !== c && o.mode !== 'traffic') { const bx = o.x - c.x, bz = o.z - c.z, a = bx * fx + bz * fz; if (a > 0 && a < 7 && Math.abs(bx * fz - bz * fx) < 2.4) blocked = true; }
      const v = blocked ? 0 : c.speed, along = c.dx ? c.x : c.z, nxt = along + (c.dx || c.dz) * v * dt;
      const crossed = Math.floor((along + (c.dx || c.dz) * LANE) / B) !== Math.floor((nxt + (c.dx || c.dz) * LANE) / B);
      if (c.dx) c.x = nxt; else c.z = nxt;
      if (crossed) {
        const cross = Math.round((nxt + (c.dx || c.dz) * LANE) / B) * B, out = Math.abs(cross) >= SPAN - 1, r = rnd();
        if (out || r < 0.35) { // turn onto the crossing road, never off the island
          const line = c.line, s = Math.abs(line) >= SPAN - 1 ? -Math.sign(line) : (r < 0.5 ? 1 : -1);
          if (c.dx) { c.dx = 0; c.dz = s; c.x = cross - s * LANE; c.z = line; } else { c.dz = 0; c.dx = s; c.z = cross + s * LANE; c.x = line; }
          c.line = cross;
        }
      }
      const ht = Math.atan2(-c.dx, -c.dz); c.h += Math.atan2(Math.sin(ht - c.h), Math.cos(ht - c.h)) * Math.min(1, dt * 8);
    }
    c.mesh.position.set(c.x, 0.05, c.z); c.mesh.rotation.y = c.h;
  }

  // camera
  const tx = P.x, tz = P.z;
  if (cam.free > 0 && !cam.drag) cam.free -= dt;
  if (!cam.drag && !(cam.free > 0) && (P.car ? Math.abs(P.car.speed) > 1 : P.speed > 1 && fwd >= 0)) cam.yaw += Math.atan2(Math.sin(P.h - cam.yaw), Math.cos(P.h - cam.yaw)) * Math.min(1, dt * (P.car ? 3 : 1.6));
  const dist = P.car ? 13 + Math.abs(P.car.speed) * 0.08 : 9;
  scene.fog.far = overview ? 4000 : 420;
  if (overview) { const H = (SPAN + 40) * 1.75 * Math.max(1, 1.25 / camera.aspect); camPos.lerp(new THREE.Vector3(0, H, H * 0.22), Math.min(1, dt * 3)); look.lerp(new THREE.Vector3(0, 0, 0), Math.min(1, dt * 3)); }
  else {
    const want = new THREE.Vector3(tx + Math.sin(cam.yaw) * dist * Math.cos(cam.pitch), 1.6 + dist * Math.sin(cam.pitch) + (P.car ? 1.5 : 0), tz + Math.cos(cam.yaw) * dist * Math.cos(cam.pitch));
    const f = camClip(tx, tz, want); if (f < 1) { want.x = tx + (want.x - tx) * f; want.z = tz + (want.z - tz) * f; want.y = 1.8 + (want.y - 1.8) * f; }
    camPos.lerp(want, Math.min(1, dt * (f < 1 ? 20 : 8))); look.lerp(new THREE.Vector3(tx, P.car ? 1.6 : 1.8, tz), Math.min(1, dt * 12));
  }
  camera.position.copy(camPos); camera.lookAt(look);
  sun.position.set(tx + 50, 90, tz + 35); sun.target.position.set(tx, 0, tz);
  nameTag.position.set(tx, P.car ? 3.2 : 2.95, tz); nameTag.visible = !overview;

  // stores: pulse, nearest
  const pulse = 1 + Math.sin(tt * 4) * 0.08;
  near = -1; let bd = P.car ? 9 : 6;
  for (const s of stores) { s.ring.scale.set(pulse, pulse, 1); const d = Math.hypot(s.pos.x - tx, s.pos.z - tz); if (d < bd) { bd = d; near = s.i; } const big = overview ? SPAN / 110 : 1; s.tag.scale.set(26 * big, 6.5 * big, 1); s.tag.position.y = overview ? 19 + (stores.indexOf(s) % 3) * 9 * big : 19; }
  nearCar = null;
  if (!P.car) { let cd = 4; for (const c of cars) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < cd) { cd = d; nearCar = c; } } }
  const pr = $('u-prompt'), pk = near >= 0 ? `m${near}` : nearCar ? 'car' : '';
  if (pk !== lastPrompt) {
    lastPrompt = pk;
    if (near >= 0) { pr.innerHTML = `<i class="pinic"></i><b>${esc(nameOf(near))}</b> · ${touch ? 'Tap READ' : 'Press <kbd>E</kbd>'} for mission ${near + 1}`; pr.classList.remove('hidden'); $('u-read').classList.remove('hidden'); }
    else if (nearCar) { pr.innerHTML = `${touch ? 'Tap CAR' : 'Press <kbd>E</kbd>'} to steal this car`; pr.classList.remove('hidden'); $('u-read').classList.add('hidden'); }
    else { pr.classList.add('hidden'); $('u-read').classList.add('hidden'); }
  }
  if (live && near >= 0 && !seen.has(near) && !done[near]) { seen.add(near); if (P.car) P.car.speed *= 0.2; openMission(near); }

  const chip = $('u-gps');
  if (gps >= 0) {
    const s = storeOf(gps), dx = s.pos.x - tx, dz = s.pos.z - tz, d = Math.hypot(dx, dz);
    arrow.visible = !overview && d > 10; arrow.position.set(tx, P.car ? 4.4 : 3.6, tz); arrow.rotation.y = Math.atan2(-dx, -dz);
    chip.firstChild.style.transform = `rotate(${(-Math.atan2(-dx, -dz) + (overview ? 0 : cam.yaw)) * 180 / Math.PI}deg)`;
    const ck = `${gps}`;
    if (ck !== lastChip) { lastChip = ck; chip.querySelector('b').textContent = `${gps + 1}. ${nameOf(gps)}`; chip.querySelector('em').textContent = addrOf(gps) || 'Follow the arrow'; chip.classList.remove('hidden'); }
  } else { arrow.visible = false; if (lastChip !== 'x') { lastChip = 'x'; chip.classList.add('hidden'); } }

  miniT += dt; if (miniT > 0.1) { miniT = 0; drawMini(); }
  renderer.render(scene, camera);
}

function ready() {
  renderPanel(); paintStores(); nextGps(); drawMiniBase();
  if (gps >= 0) { const s = storeOf(gps); P.h = cam.yaw = Math.atan2(-s.pos.x, -s.pos.z); }
  const btn = document.getElementById('start'), ld = document.getElementById('loading');
  ld.textContent = ''; btn.disabled = false;
  btn.onclick = () => {
    document.getElementById('splash').classList.add('hidden'); ui.classList.remove('hidden'); started = true;
    const b = $('u-banner'), n = missions.length;
    b.innerHTML = `<b>${cityName ? esc(cityName.toUpperCase()) : 'GTA BOYFRIEND'}</b><span>${esc(GAME.her)} left you ${n} mission${n > 1 ? 's' : ''}. Follow the purple arrow. Do them IRL.</span>`;
    b.classList.remove('hidden'); setTimeout(() => b.classList.add('hidden'), 5200);
    if (!stores.length) toast('Open your missions from the list', 3000);
    if (done.every(Boolean)) setTimeout(() => showEnd(GAME, card), 800);
  };
}
requestAnimationFrame(frame);
document.fonts?.ready.then(() => { stores.forEach((s) => { s.tagKey = ''; }); paintStores(); });
ready();
window.__gtabf = { P, cam, missions, stores, cars, get done() { return done.slice(); }, get near() { return near; }, get gps() { return gps; }, SPAN };
