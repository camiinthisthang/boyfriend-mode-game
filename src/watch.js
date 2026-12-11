// Her live tracker: his mission ticks stream in from Neon Postgres through Neon Realtime.
import { parseGame, buildMissions } from './game.js';
import { loadGame, watchProgress } from './neon.js';
import { drawIcon } from './icons.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const iconCache = new Map();
function iconUrl(kind, col) {
  const k = kind + col; if (iconCache.has(k)) return iconCache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = col; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); drawIcon(x, kind, 32, 32, 17, '#fff', col);
  const u = c.toDataURL(); iconCache.set(k, u); return u;
}

// Renders the mission list into el and keeps it live. Returns a stop function.
export function mountLive(el, id, missions, him) {
  const done = missions.map(() => false); let first = true;
  const render = (status) => {
    const n = done.filter(Boolean).length;
    el.innerHTML = `<div class="live-head"><span class="live-dot ${status === 'live' ? 'on' : ''}"></span>${status === 'live' ? 'LIVE' : 'CONNECTING'} · ${esc(him)} has done ${n}/${missions.length}</div>
      <ol class="live-list">${missions.map((m, i) => `<li class="${done[i] ? 'done' : ''}"><img src="${iconUrl(m.icon, done[i] ? '#7cc9a0' : '#f4a9be')}" alt="" /><span><b>${esc(m.title)}</b><em>${esc(m.place ? m.place.n : 'Anywhere')}</em></span><i>${done[i] ? 'DONE ✓' : 'Waiting'}</i></li>`).join('')}</ol>
      <div class="live-foot">Powered by Neon Postgres + Neon Realtime</div>`;
  };
  let status = 'connecting'; render(status);
  return watchProgress(id, (rows) => {
    const before = done.slice(); done.fill(false);
    for (const r of rows) if (r.idx < done.length) done[r.idx] = !!r.done;
    render(status);
    if (!first) done.forEach((d, i) => { if (d && !before[i]) toastLive(`MISSION PASSED · ${missions[i].title}`); });
    first = false;
  }, (s) => { if (s !== status) { status = s; render(s); } });
}

let tt = 0;
function toastLive(t) {
  let el = document.querySelector('.live-toast'); if (!el) { el = document.createElement('div'); el.className = 'live-toast'; document.body.appendChild(el); }
  el.textContent = t; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 3200);
}

export async function showWatch(id) {
  document.getElementById('splash')?.classList.add('hidden');
  document.body.classList.add('in-setup');
  const el = document.createElement('div'); el.className = 'setup';
  el.innerHTML = `<div class="setup-card"><div class="setup-kicker">LIVE MISSION TRACKER</div><h1>GTA <span>BOYFRIEND</span></h1><p class="setup-sub" id="w-sub">Loading...</p><div id="w-list"></div>
    <div class="setup-label" style="margin-top:16px">His link</div><div class="setup-link"><input id="w-link" readonly /><button id="w-copy">Copy</button></div>
    <a class="setup-play" href="${location.pathname}">Make new missions →</a></div>`;
  document.body.appendChild(el);
  const link = `${location.origin}${location.pathname}?m=${id}`;
  el.querySelector('#w-link').value = link;
  el.querySelector('#w-copy').onclick = async () => { try { await navigator.clipboard.writeText(link); } catch { /* manual copy */ } el.querySelector('#w-copy').textContent = 'Copied!'; };
  try {
    const { cfg } = await loadGame(id); const g = parseGame(cfg); if (!g) throw new Error('bad');
    el.querySelector('#w-sub').textContent = `Keep this page open. When ${g.him} ticks off a mission in his GTA city, it shows up here instantly.`;
    mountLive(el.querySelector('#w-list'), id, buildMissions(g), g.him);
  } catch { el.querySelector('#w-sub').textContent = 'This tracker could not load. Check the link.'; }
}
