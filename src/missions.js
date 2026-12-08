import * as THREE from 'three';
import { textTexture } from './textures.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PINK = '#ff5c9a', GREEN = '#3ccf7a';

// Real-life mission board: every mission is a marker on the map. He reads it here and does it IRL.
export function createMissions({ scene, hud, sfx, cfg }) {
  const list = cfg.missions;
  const store = 'gtabf-' + cfg.key;
  let done = [];
  try { done = JSON.parse(localStorage.getItem(store) || '[]'); } catch { done = []; }
  done = list.map((_, i) => !!done[i]);
  const save = () => { try { localStorage.setItem(store, JSON.stringify(done)); } catch { /* private mode */ } };
  document.getElementById('h-stars')?.classList.add('hidden');

  const panel = document.createElement('div');
  panel.className = 'irl';
  document.getElementById('hud').appendChild(panel);
  const renderPanel = () => {
    const n = done.filter(Boolean).length;
    panel.innerHTML = `<div class="irl-head"><b>MISSIONS · IRL</b><span>${n}/${list.length}</span></div>
      <ol>${list.map((m, i) => `<li class="${done[i] ? 'done' : ''}" data-i="${i}"><i>${done[i] ? '✓' : i + 1}</i>${esc(m.title)}</li>`).join('')}</ol>
      <button class="irl-card">Share mission card</button>`;
  };
  panel.addEventListener('click', (e) => {
    if (e.target.closest('.irl-card')) return cfg.onCard?.(done);
    if (e.target.closest('.irl-head')) return panel.classList.toggle('min');
    const li = e.target.closest('li'); if (li) open(+li.dataset.i);
  });

  const markers = list.map((m, i) => {
    const g = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({ color: PINK, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 40, 16, 1, true), beamMat);
    beam.position.y = 20;
    const ringMat = new THREE.MeshBasicMaterial({ color: PINK, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 2, 40), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(`irl-${i}-${m.title}`, { text: `${i + 1} · ${m.title.toUpperCase()}`, font: '900 92px Inter, sans-serif', color: '#ffffff', bg: PINK }), depthWrite: false }));
    sign.scale.set(7, 1.75, 1); sign.position.y = 4.2;
    g.add(beam, ring, sign);
    g.position.set(m.at[0], m.at[1] || 0, m.at[2]);
    scene.add(g);
    return { g, ring, beamMat, ringMat, sign };
  });
  const paint = (i) => { const c = done[i] ? GREEN : PINK; markers[i].beamMat.color.set(c); markers[i].ringMat.color.set(c); markers[i].beamMat.opacity = done[i] ? 0.1 : 0.22; };
  list.forEach((_, i) => paint(i));
  renderPanel();

  let near = -1, lastNear = -1;
  const allDone = () => list.length && done.every(Boolean);

  function setDone(i, v) {
    done[i] = v; save(); paint(i); renderPanel();
    if (!v) return;
    hud.banner('MISSION PASSED', list[i].title, '#ffd23f', 3200); sfx.mission?.();
    if (allDone()) setTimeout(() => cfg.onAllDone?.(done), 2600);
  }

  const ov = document.createElement('div');
  ov.className = 'mview hidden';
  document.body.appendChild(ov);
  let cur = -1;
  const close = () => { ov.classList.add('hidden'); hud.dialogueOpen = false; cur = -1; };
  function open(i) {
    const m = list[i]; if (!m) return;
    sfx.talk?.(); cur = i; hud.dialogueOpen = true;
    ov.innerHTML = `<div class="mview-card">
      <div class="mview-kicker">MISSION ${i + 1} OF ${list.length} · FROM ${esc(cfg.her.toUpperCase())}</div>
      <h2>${esc(m.title)}</h2>
      <p class="mview-ask">"${esc(m.ask)}"</p>
      <div class="mview-task"><span>YOUR REAL-LIFE TASK</span>${esc(m.task)}</div>
      <div class="mview-btns">${done[i] ? '<button data-a="undo" class="ghost">Not done yet</button><button data-a="x">Close</button>' : '<button data-a="x" class="ghost">Later</button><button data-a="done">I did it in real life ✓</button>'}</div>
    </div>`;
    ov.classList.remove('hidden');
  }
  ov.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) { if (e.target === ov) close(); return; }
    const i = cur; close();
    if (b.dataset.a === 'done') setDone(i, true);
    if (b.dataset.a === 'undo') setDone(i, false);
  });
  addEventListener('keydown', (e) => {
    if (cur < 0) return;
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Enter') { e.stopPropagation(); ov.querySelector('.mview-btns button:last-child')?.click(); }
  }, true);

  return {
    get near() { return near; },
    get done() { return done.slice(); },
    open,
    talk() {
      const n = done.filter(Boolean).length;
      if (allDone()) { cfg.onAllDone?.(done); return true; }
      hud.openDialogue(cfg.her, n ? `${n} down, ${list.length - n} to go. The pink markers have the rest. And no, doing them in GTA does not count.` : `I left you ${list.length} missions around the city. Walk to each pink marker to read it. Then do it. In real life.`,
        [['On it, babe', 'ok'], ['Share my mission card', 'card']], (k) => { hud.closeDialogue(); if (k === 1) cfg.onCard?.(done); });
      return true;
    },
    update(dt, t, player, driving) {
      near = -1; let bd = 3.6;
      markers.forEach((mk, i) => {
        mk.ring.scale.setScalar(1 + Math.sin(t * 4 + i) * 0.12);
        const m = list[i], d = Math.hypot(player.x - m.at[0], player.z - m.at[2]);
        mk.g.children[0].visible = d > 2.6;
        if (d < bd && Math.abs(player.y - (m.at[1] || 0)) < 2.5) { bd = d; near = i; }
      });
      if (near >= 0 && near !== lastNear && !driving) hud.subtitle(cfg.her, list[near].ask, 5000);
      lastNear = near;
    },
    blips() {
      const g = cfg.giver();
      const out = [{ x: g.x, z: g.z, color: PINK, label: '♥', edge: true }];
      list.forEach((m, i) => out.push(done[i] ? { x: m.at[0], z: m.at[2], color: GREEN, shape: 'dot' } : { x: m.at[0], z: m.at[2], color: '#ffd23f', shape: 'diamond', edge: true }));
      return out;
    },
    progress: () => ({ n: done.filter(Boolean).length, total: list.length }),
    skipAll() { list.forEach((_, i) => { done[i] = true; paint(i); }); save(); renderPanel(); cfg.onAllDone?.(done); },
  };
}
