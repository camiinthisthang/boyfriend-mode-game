// His side: a GTA-style map of her real city. He walks/drives to each real place to read the mission, then does it IRL.
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { readGame, buildMissions, DEFAULT_CITY } from './game.js';
import { metersBetween, fmtDist, directionsUrl } from './places.js';
import { makeCard, shareCard } from './card.js';
import { showEnd } from './setup.js';

const GAME = readGame();
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const touch = matchMedia('(pointer: coarse)').matches;
const M_PER_DEG = 111320;
const missions = buildMissions(GAME);
const start = GAME.city || missions.find((m) => m.place)?.place || DEFAULT_CITY;
const cityName = GAME.city?.n || '';

// Missions without a real place have no pin; he opens them from the mission list.
const onMap = (i) => !!missions[i].place;

const storeKey = `gtabf-${GAME.key}`;
let done = (() => { try { const d = JSON.parse(localStorage.getItem(storeKey) || '[]'); return missions.map((_, i) => !!d[i]); } catch { return missions.map(() => false); } })();
const save = () => { try { localStorage.setItem(storeKey, JSON.stringify(done)); } catch { /* private mode */ } };

const P = { la: start.la, lo: start.lo, heading: 0, speed: 0, car: false };
const keys = new Set(); const joy = { x: 0, y: 0 }; let boostBtn = false;
let overview = false, gps = -1, near = -1, modal = -1, started = false;
const seen = new Set();

// ---------- map ----------
async function loadStyle() {
  const s = await (await fetch('https://tiles.openfreemap.org/styles/liberty')).json();
  const paint = { background: { 'background-color': '#f3e9e1' }, water: { 'fill-color': '#7fcdea' }, park: { 'fill-color': '#bfe3ad' }, landcover_grass: { 'fill-color': '#b5dda0' },
    building: { 'fill-color': '#ecd3dc' }, 'building-3d': { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#f3dde5', 60, '#e4b9cb', 200, '#c99bd6'], 'fill-extrusion-opacity': 0.92 } };
  s.layers.forEach((l) => {
    Object.entries(paint[l.id] || {}).forEach(([k, v]) => { l.paint = { ...(l.paint || {}), [k]: v }; });
    if (/^(road|bridge)_(motorway|trunk_primary)$/.test(l.id)) l.paint['line-color'] = '#ffc7da';
    if (/^(road|bridge)_(secondary_tertiary|link)$/.test(l.id)) l.paint['line-color'] = '#fff1d6';
  });
  return s;
}

const map = new maplibregl.Map({
  container: 'map', style: await loadStyle(), center: [start.lo, start.la], zoom: 17.4, pitch: 60, bearing: 0, maxPitch: 70,
  attributionControl: { compact: true }, interactive: true, dragRotate: false, pitchWithRotate: false, touchPitch: false,
});
const setFollow = (on) => { ['dragPan', 'scrollZoom', 'touchZoomRotate', 'doubleClickZoom', 'keyboard', 'boxZoom'].forEach((h) => map[h][on ? 'disable' : 'enable']()); };
setFollow(true);

// player
const avatar = document.createElement('div');
avatar.className = 'me';
avatar.innerHTML = `<div class="me-tag">${esc(GAME.him)}</div>
  <svg class="me-walk" viewBox="0 0 40 70"><ellipse cx="20" cy="66" rx="13" ry="3.5" fill="rgba(0,0,0,.25)"/><rect class="leg l" x="12" y="44" width="7" height="20" rx="3" fill="#2b2f4a"/><rect class="leg r" x="21" y="44" width="7" height="20" rx="3" fill="#2b2f4a"/><rect x="8" y="22" width="24" height="26" rx="8" fill="#ff5c9a"/><rect x="3" y="24" width="7" height="18" rx="3.5" fill="#ff5c9a"/><rect x="30" y="24" width="7" height="18" rx="3.5" fill="#ff5c9a"/><circle cx="20" cy="13" r="10" fill="#3a2418"/><path d="M10 12a10 10 0 0 1 20 0z" fill="#2a1030"/><rect x="9" y="11" width="22" height="3" rx="1.5" fill="#2a1030"/></svg>
  <svg class="me-car" viewBox="0 0 90 56"><ellipse cx="45" cy="52" rx="40" ry="4" fill="rgba(0,0,0,.25)"/><rect x="10" y="38" width="13" height="14" rx="3" fill="#1b1b22"/><rect x="67" y="38" width="13" height="14" rx="3" fill="#1b1b22"/><path d="M6 30q2-10 14-12l8-12h34l8 12q12 2 14 12v12q0 4-4 4H10q-4 0-4-4z" fill="#ff5c9a"/><path d="M30 8h30l6 10H24z" fill="#2a1030" opacity=".85"/><rect x="10" y="26" width="18" height="6" rx="3" fill="#ff2e4d"/><rect x="62" y="26" width="18" height="6" rx="3" fill="#ff2e4d"/><rect x="36" y="34" width="18" height="6" rx="2" fill="#ffd23f"/><rect x="2" y="16" width="86" height="4" rx="2" fill="#2a1030"/></svg>`;
const me = new maplibregl.Marker({ element: avatar, anchor: 'bottom', pitchAlignment: 'viewport', rotationAlignment: 'viewport' }).setLngLat([P.lo, P.la]).addTo(map);

// mission pins
const pins = missions.map((m, i) => {
  if (!m.place) return null;
  const el = document.createElement('button');
  el.className = 'pin';
  el.innerHTML = `<div class="pin-label">${esc(m.place.n)}</div><div class="pin-head">${i + 1}</div><div class="pin-stick"></div>`;
  el.addEventListener('click', (e) => { e.stopPropagation(); if (i === near) openMission(i); else setGps(i, true); });
  return new maplibregl.Marker({ element: el, anchor: 'bottom', pitchAlignment: 'viewport', rotationAlignment: 'viewport' }).setLngLat([m.place.lo, m.place.la]).addTo(map);
});
const paintPins = () => pins.forEach((p, i) => { if (!p) return; p.getElement().classList.toggle('done', done[i]); p.getElement().classList.toggle('target', i === gps); });

const mpp = (z) => (40075016.686 * Math.cos(start.la * Math.PI / 180)) / (512 * 2 ** z);
const spotsGeo = () => ({ type: 'FeatureCollection', features: missions.flatMap((m, i) => (m.place ? [{ type: 'Feature', properties: { done: done[i] ? 1 : 0 }, geometry: { type: 'Point', coordinates: [m.place.lo, m.place.la] } }] : [])) });
map.on('load', () => {
  map.addSource('spots', { type: 'geojson', data: spotsGeo() });
  map.addLayer({ id: 'spots', type: 'circle', source: 'spots', paint: {
    'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 10, 35 / mpp(10), 20, 35 / mpp(20)],
    'circle-color': ['case', ['==', ['get', 'done'], 1], '#3ccf7a', '#ff5c9a'], 'circle-opacity': 0.22,
    'circle-stroke-color': ['case', ['==', ['get', 'done'], 1], '#3ccf7a', '#ff5c9a'], 'circle-stroke-width': 3, 'circle-pitch-alignment': 'map' } });
  map.addSource('gps', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'gps-casing', type: 'line', source: 'gps', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#2a1030', 'line-width': 11, 'line-opacity': 0.5 } });
  map.addLayer({ id: 'gps', type: 'line', source: 'gps', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#c45bff', 'line-width': 7 } });
  ready();
});

// ---------- GPS route (OSRM, straight line fallback) ----------
let routeFrom = null, routeTok = 0;
async function route() {
  if (gps < 0) { map.getSource('gps')?.setData({ type: 'FeatureCollection', features: [] }); return; }
  const to = missions[gps].place, from = { la: P.la, lo: P.lo }, tok = ++routeTok;
  routeFrom = from;
  const line = (coords) => tok === routeTok && map.getSource('gps')?.setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords } });
  line([[from.lo, from.la], [to.lo, to.la]]);
  try {
    const r = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${from.lo},${from.la};${to.lo},${to.la}?overview=full&geometries=geojson`)).json();
    const c = r.routes?.[0]?.geometry?.coordinates;
    if (c?.length) line([[from.lo, from.la], ...c, [to.lo, to.la]]);
  } catch { /* keep straight line */ }
}
function setGps(i, say) {
  gps = i; paintPins(); renderPanel(); route();
  if (say && i >= 0) toast(`GPS set: ${missions[i].place.n} · ${fmtDist(metersBetween(P, missions[i].place))}`);
}
const nextGps = () => {
  let best = -1, bd = Infinity;
  missions.forEach((m, i) => { if (done[i] || !m.place) return; const d = metersBetween(P, m.place); if (d < bd) { bd = d; best = i; } });
  setGps(best);
};

// ---------- UI ----------
const ui = document.getElementById('ui');
ui.innerHTML = `
  <div class="irl" id="u-panel"><div class="irl-head"><b>MISSIONS · IRL</b><span id="u-count"></span></div><ol id="u-list"></ol><button class="irl-card" id="u-card">Share mission card</button></div>
  <div class="gpschip" id="u-gps"></div>
  <div class="prompt hidden" id="u-prompt"></div>
  <div class="tbtns">
    <button id="u-read" class="tb read hidden">READ<small>${touch ? '' : 'E'}</small></button>
    <button id="u-boost" class="tb">BOOST<small>${touch ? '' : 'SHIFT'}</small></button>
    <button id="u-car" class="tb">CAR<small>${touch ? '' : 'C'}</small></button>
    <button id="u-map" class="tb">MAP<small>${touch ? '' : 'M'}</small></button>
  </div>
  ${touch ? '<div class="joy" id="u-joy"><div class="joy-knob"></div></div>' : '<div class="keys">WASD / arrows to move · Shift boost · C car · M map · E read</div>'}
  <div class="banner hidden" id="u-banner"></div>
  <div class="toast hidden" id="u-toast"></div>
  <div class="mview hidden" id="u-modal"></div>`;
const $ = (id) => document.getElementById(id);
let toastT = 0;
function toast(t, ms = 2600) { const el = $('u-toast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hidden'), ms); }

function renderPanel() {
  $('u-count').textContent = `${done.filter(Boolean).length}/${missions.length}`;
  $('u-list').innerHTML = missions.map((m, i) => `<li data-i="${i}" class="${done[i] ? 'done' : ''}${i === gps ? ' tgt' : ''}"><i>${done[i] ? '✓' : i + 1}</i><span>${esc(m.title)}<em>${esc(m.place ? m.place.n : 'Anywhere · tap to read')}</em></span></li>`).join('');
}
$('u-list').addEventListener('click', (e) => { const li = e.target.closest('li'); if (!li) return; const i = +li.dataset.i; if (onMap(i) && i !== near) setGps(i, true); else openMission(i); });
$('u-panel').querySelector('.irl-head').onclick = () => $('u-panel').classList.toggle('min');
if (touch) $('u-panel').classList.add('min');
const card = async () => { toast('Making your mission card...', 1500); shareCard(await makeCard({ her: GAME.her, him: GAME.him, city: GAME.city }, missions, done), `gta-boyfriend-${GAME.him}`); };
$('u-card').onclick = card;

function openMission(i) {
  const m = missions[i]; if (!m) return;
  modal = i;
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
  done[i] = v; save(); renderPanel(); paintPins(); map.getSource('spots')?.setData(spotsGeo());
  const n = done.filter(Boolean).length;
  if (v) toast(n === missions.length ? 'ALL MISSIONS PASSED' : `MISSION PASSED · ${n}/${missions.length}`, 2400);
  if (v && i === gps) nextGps();
  if (v && n === missions.length) setTimeout(() => showEnd(GAME, card), 900);
}
$('u-modal').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b) { if (e.target.id === 'u-modal') closeMission(); return; }
  const i = modal; closeMission();
  if (b.dataset.a === 'done') setDone(i, true);
  if (b.dataset.a === 'undo') setDone(i, false);
});

const toggleCar = () => { P.car = !P.car; avatar.classList.toggle('driving', P.car); $('u-car').firstChild.textContent = P.car ? 'WALK' : 'CAR'; toast(P.car ? 'You stole a car. She would be proud.' : 'On foot', 1600); };
function toggleOverview() {
  overview = !overview; setFollow(!overview); $('u-map').firstChild.textContent = overview ? 'BACK' : 'MAP';
  if (overview) {
    const b = new maplibregl.LngLatBounds([P.lo, P.la], [P.lo, P.la]); missions.forEach((m) => m.place && b.extend([m.place.lo, m.place.la]));
    map.fitBounds(b, { padding: touch ? 50 : 110, pitch: 0, bearing: 0, maxZoom: 16, duration: 900 });
  } else map.easeTo({ center: [P.lo, P.la], zoom: zoomFor(), pitch: 60, bearing: P.heading, duration: 700 });
}
$('u-car').onclick = toggleCar; $('u-map').onclick = toggleOverview; $('u-read').onclick = () => near >= 0 && openMission(near);
const hold = (el, on) => { el.addEventListener('pointerdown', (e) => { e.preventDefault(); on(true); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => el.addEventListener(t, () => on(false))); };
hold($('u-boost'), (v) => { boostBtn = v; });

addEventListener('keydown', (e) => {
  if (!started) return;
  if (modal >= 0) { if (e.key === 'Escape') closeMission(); if (e.key === 'Enter') $('u-modal').querySelector('.mview-btns button:last-child')?.click(); return; }
  if (document.querySelector('.endcard')) return;
  const k = e.key.toLowerCase(); keys.add(k);
  if (k === 'e' && near >= 0) openMission(near);
  if (k === 'c') toggleCar();
  if (k === 'm') toggleOverview();
  if (k.startsWith('arrow') || k === ' ') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

if (touch) {
  const pad = $('u-joy'), knob = pad.firstElementChild; let id = null;
  const move = (e) => {
    const r = pad.getBoundingClientRect(), R = r.width / 2;
    let x = e.clientX - r.left - R, y = e.clientY - r.top - R; const l = Math.hypot(x, y);
    if (l > R) { x *= R / l; y *= R / l; }
    joy.x = x / R; joy.y = y / R; knob.style.transform = `translate(${x}px, ${y}px)`;
  };
  pad.addEventListener('pointerdown', (e) => { id = e.pointerId; pad.setPointerCapture(id); move(e); });
  pad.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
  const end = () => { id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
}

// ---------- loop ----------
const zoomFor = () => (P.car ? 16.3 - Math.min(0.9, Math.abs(P.speed) / 160) : 17.4);
let last = performance.now(), gpsT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  requestAnimationFrame(frame);
  if (!started || modal >= 0 || document.querySelector('.endcard')) { P.speed = 0; avatar.classList.remove('moving'); return; }
  const k = (a) => a.some((x) => keys.has(x));
  let fwd = (k(['w', 'arrowup']) ? 1 : 0) - (k(['s', 'arrowdown']) ? 1 : 0) - joy.y;
  let turn = (k(['d', 'arrowright']) ? 1 : 0) - (k(['a', 'arrowleft']) ? 1 : 0) + joy.x;
  fwd = Math.max(-1, Math.min(1, fwd)); turn = Math.max(-1, Math.min(1, turn));
  const boost = boostBtn || keys.has('shift');
  const top = P.car ? (boost ? 150 : 75) : (boost ? 32 : 14);
  const target = fwd * top * (fwd < 0 ? 0.5 : 1);
  P.speed += (target - P.speed) * Math.min(1, dt * (P.car ? 1.8 : 6));
  if (Math.abs(P.speed) < 0.05 && !fwd) P.speed = 0;
  const turnRate = P.car ? 95 * Math.min(1, Math.abs(P.speed) / 20 + 0.25) : 150;
  P.heading = (P.heading + turn * turnRate * dt * (P.speed < 0 ? -1 : 1) + 360) % 360;
  const h = P.heading * Math.PI / 180, d = P.speed * dt;
  P.la += (Math.cos(h) * d) / M_PER_DEG;
  P.lo += (Math.sin(h) * d) / (M_PER_DEG * Math.cos(P.la * Math.PI / 180));
  me.setLngLat([P.lo, P.la]);
  avatar.classList.toggle('moving', Math.abs(P.speed) > 0.5);
  if (!overview) map.jumpTo({ center: [P.lo, P.la], bearing: P.heading, zoom: map.getZoom() + (zoomFor() - map.getZoom()) * Math.min(1, dt * 2), pitch: 60 });

  near = -1; let bd = P.car ? 60 : 40;
  missions.forEach((m, i) => { if (!m.place) return; const dd = metersBetween(P, m.place); if (dd < bd) { bd = dd; near = i; } });
  const pr = $('u-prompt');
  if (near >= 0) {
    pr.innerHTML = `<i class="pinic"></i><b>${esc(missions[near].place.n)}</b> · ${touch ? 'Tap READ' : 'Press <kbd>E</kbd>'} for mission ${near + 1}`;
    pr.classList.remove('hidden'); $('u-read').classList.remove('hidden');
    if (!seen.has(near) && !done[near]) { seen.add(near); openMission(near); }
  } else { pr.classList.add('hidden'); $('u-read').classList.add('hidden'); }

  const chip = $('u-gps');
  if (gps >= 0) {
    const t = missions[gps].place, dist = metersBetween(P, t);
    const brg = Math.atan2((t.lo - P.lo) * Math.cos(P.la * Math.PI / 180), t.la - P.la) * 180 / Math.PI;
    chip.innerHTML = `<i style="transform:rotate(${brg - (overview ? 0 : P.heading)}deg)">▲</i><span><b>${esc(t.n)}</b>${fmtDist(dist)}</span>`;
    chip.classList.remove('hidden');
    gpsT += dt;
    if (gpsT > 2 && routeFrom && metersBetween(P, routeFrom) > 250) { gpsT = 0; route(); }
  } else chip.classList.add('hidden');
}
requestAnimationFrame(frame);

function ready() {
  renderPanel(); paintPins(); nextGps();
  const btn = document.getElementById('start'), ld = document.getElementById('loading');
  ld.textContent = ''; btn.disabled = false;
  btn.onclick = () => {
    document.getElementById('splash').classList.add('hidden'); ui.classList.remove('hidden'); started = true;
    const b = $('u-banner'), n = missions.length;
    b.innerHTML = `<b>GTA BOYFRIEND</b><span>${esc(GAME.her)} left you ${n} mission${n > 1 ? 's' : ''}${cityName ? ` in ${esc(cityName)}` : ''}. Follow the purple GPS line. Do them IRL.</span>`;
    b.classList.remove('hidden'); setTimeout(() => b.classList.add('hidden'), 5200);
    if (done.every(Boolean)) setTimeout(() => showEnd(GAME, card), 800);
  };
}
window.__gtabf = { P, missions, get done() { return done.slice(); }, get near() { return near; }, get gps() { return gps; }, map };
