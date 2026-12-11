import { PRESET_LIST, PRESETS, b64e, customMission, buildMissions } from './game.js';
import { searchCity, searchPlace } from './places.js';
import { makeCard, shareCard } from './card.js';
import { saveGame } from './neon.js';
import { mountLive } from './watch.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function showSetup() {
  document.getElementById('splash')?.classList.add('hidden');
  document.body.classList.add('in-setup');
  const el = document.createElement('div');
  el.className = 'setup';
  el.innerHTML = `
    <div class="setup-card">
      <div class="setup-kicker">HE'S BUSY PLAYING GTA? GIVE HIM MISSIONS.</div>
      <h1>GTA <span>BOYFRIEND</span></h1>
      <p class="setup-sub">Pick your city and the real places he has to go. He gets a GTA-style map of your city to find his missions, then does them in real life. You also get a mission card to post.</p>
      <div class="setup-row">
        <label>Your name<input id="s-her" maxlength="24" placeholder="Bella" /></label>
        <label>His name<input id="s-him" maxlength="24" placeholder="Jake" /></label>
      </div>
      <div class="setup-label">Your city</div>
      <div id="s-city"></div>
      <div class="setup-label">Add missions <span class="hint">tap ideas or write your own</span></div>
      <div class="chips" id="s-chips">${PRESET_LIST.map(([id, t]) => `<button class="chip" data-id="${id}">${esc(t)}</button>`).join('')}</div>
      <div class="setup-row custom"><input id="s-custom" maxlength="80" placeholder="Write your own: e.g. Get me a Starbucks" /><button id="s-add">Add</button></div>
      <div class="setup-label">His missions <span class="hint">tap a mission to edit it and pick the place</span></div>
      <div class="mlist" id="s-list"></div>
      <label class="full">Message when he finishes<textarea id="s-msg" maxlength="240" rows="2" placeholder="Okay fine, you can go back to your game now. Love you."></textarea></label>
      <button class="setup-go" id="s-go">CREATE HIS MISSIONS</button>
      <div class="setup-out hidden" id="s-out">
        <img id="s-cardimg" class="setup-cardimg" alt="Mission card" />
        <button class="setup-dl" id="s-dl">Download mission card</button>
        <div class="setup-label">Send him this link</div>
        <div class="setup-link"><input id="s-link" readonly /><button id="s-copy">Copy</button></div>
        <a id="s-play" class="setup-play" href="#">Preview his map →</a>
        <div class="live-box hidden" id="s-live">
          <div class="setup-label">Watch him do them, live <span class="hint">updates the second he ticks one off</span></div>
          <div id="s-livelist"></div>
          <a id="s-watch" class="setup-play" href="#" target="_blank" rel="noopener">Open my live tracker →</a>
        </div>
      </div>
    </div>`;
  document.body.appendChild(el);
  const $ = (id) => el.querySelector('#' + id);
  const MAX = 8;
  const list = [];
  let city = null, cityHits = null, cityMsg = '';
  const hits = new Map(); // mission object -> search results / status text

  const renderCity = () => {
    $('s-city').innerHTML = city
      ? `<div class="place-pick on"><b><i class="pinic"></i>${esc(city.n)}</b><span>${esc(city.region || '')}</span><button data-act="city-change">Change</button></div>`
      : `<div class="setup-row custom place-search"><input id="s-cityq" maxlength="60" placeholder="e.g. Austin, Miami, London" /><button data-act="city-find">Search</button></div>
         ${cityMsg ? `<p class="place-msg">${esc(cityMsg)}</p>` : ''}
         ${cityHits?.length ? `<div class="place-hits">${cityHits.map((c, k) => `<button data-act="city-pick" data-k="${k}"><b>${esc(c.n)}</b><span>${esc(c.region)}</span></button>`).join('')}</div>` : ''}`;
  };
  const findCity = async () => {
    const v = $('s-cityq')?.value.trim(); if (!v) return;
    cityMsg = 'Searching...'; cityHits = null; renderCity(); $('s-cityq').value = v;
    try { cityHits = await searchCity(v); cityMsg = cityHits.length ? '' : 'No city found. Try adding the state or country.'; }
    catch { cityMsg = 'Search failed. Try again in a moment.'; }
    renderCity(); $('s-cityq').value = v;
  };
  $('s-city').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    if (b.dataset.act === 'city-find') findCity();
    if (b.dataset.act === 'city-pick') { city = cityHits[+b.dataset.k]; cityHits = null; cityMsg = ''; renderCity(); render(); }
    if (b.dataset.act === 'city-change') { city = null; renderCity(); }
  });
  $('s-city').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 's-cityq') findCity(); });

  const fromPreset = (id) => ({ p: id, t: PRESETS[id].t, a: PRESETS[id].a, g: PRESETS[id].g, q: PRESETS[id].q, l: null });
  const syncChips = () => el.querySelectorAll('#s-chips .chip').forEach((c) => c.classList.toggle('on', list.some((m) => m.p === c.dataset.id)));
  const field = (i, k, label, v, n, area) => `<label>${label}${area ? `<textarea data-i="${i}" data-k="${k}" maxlength="${n}" rows="2">${esc(v)}</textarea>` : `<input data-i="${i}" data-k="${k}" maxlength="${n}" value="${esc(v)}" />`}</label>`;
  const where = (m, i) => {
    if (m.l) return `<div class="place-pick on"><b><i class="pinic"></i>${esc(m.l.n)}</b><span>${esc(m.l.ad)}</span><button data-i="${i}" data-act="clear">Change</button></div>`;
    if (!city) return '<p class="place-msg">Pick your city above to choose a real place.</p>';
    const h = hits.get(m);
    return `<div class="setup-row custom place-search"><input data-i="${i}" data-k="q" maxlength="60" value="${esc(m.q || '')}" placeholder="e.g. Starbucks, Sephora, tacos" /><button data-i="${i}" data-act="find">Search</button></div>
      ${typeof h === 'string' ? `<p class="place-msg">${esc(h)}</p>` : ''}
      ${Array.isArray(h) && h.length ? `<div class="place-hits">${h.map((p, k) => `<button data-i="${i}" data-k="${k}" data-act="pick"><b>${esc(p.n)}</b><span>${esc(p.ad)}</span></button>`).join('')}</div>` : ''}
      <p class="place-msg">No place needed? Leave it empty. He reads it from his mission list.</p>`;
  };
  const render = (open = -1) => {
    $('s-list').innerHTML = list.length ? list.map((m, i) => `
      <details class="mcard"${i === open ? ' open' : ''} data-i="${i}">
        <summary><span class="mnum">${i + 1}</span><span class="mtitle">${esc(m.t)}</span>${m.l ? '<span class="mpin"><i class="pinic"></i></span>' : ''}<span class="medit">EDIT</span></summary>
        <div class="mbody">
          ${field(i, 't', 'Mission name', m.t, 40)}
          ${field(i, 'g', 'What he has to do (in real life)', m.g, 80)}
          ${field(i, 'a', 'What you say to him', m.a, 240, true)}
          <div class="mwhere"><div class="mwhere-label">Where (real place)</div>${where(m, i)}</div>
          <div class="mbtns"><button data-i="${i}" data-act="up"${i ? '' : ' disabled'}>Move up</button><button data-i="${i}" data-act="del" class="mdel">Remove</button></div>
        </div>
      </details>`).join('') : '<p class="mempty">No missions yet. Tap an idea above or write your own.</p>';
    syncChips();
  };
  renderCity(); render();

  $('s-chips').addEventListener('click', (e) => {
    const c = e.target.closest('.chip'); if (!c) return;
    const j = list.findIndex((m) => m.p === c.dataset.id);
    if (j >= 0) { list.splice(j, 1); render(); }
    else if (list.length < MAX) { list.push(fromPreset(c.dataset.id)); render(list.length - 1); }
  });
  $('s-list').addEventListener('input', (e) => {
    const t = e.target, m = list[t.dataset.i]; if (!m || !t.dataset.k) return;
    m[t.dataset.k] = t.value;
    if (t.dataset.k === 't') t.closest('details').querySelector('.mtitle').textContent = t.value || 'Mission';
  });
  const findPlace = async (i) => {
    const m = list[i]; const v = String(m?.q || '').trim(); if (!m || !v || !city) return;
    hits.set(m, 'Searching...'); render(i);
    try { const r = await searchPlace(v, city); hits.set(m, r.length ? r : `No "${v}" found in ${city.n}. Try another name.`); }
    catch { hits.set(m, 'Search failed. Try again in a moment.'); }
    render(list.indexOf(m));
  };
  $('s-list').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.k === 'q') { e.preventDefault(); findPlace(+e.target.dataset.i); } });
  $('s-list').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    e.preventDefault();
    const i = +b.dataset.i, m = list[i], act = b.dataset.act;
    if (act === 'del') { list.splice(i, 1); render(); }
    else if (act === 'up' && i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; render(i - 1); }
    else if (act === 'find') findPlace(i);
    else if (act === 'pick') { m.l = hits.get(m)[+b.dataset.k]; hits.delete(m); render(i); }
    else if (act === 'clear') { m.l = null; render(i); }
  });
  const add = () => {
    const v = $('s-custom').value.trim();
    if (!v) return;
    if (list.length >= MAX) { $('s-add').textContent = 'Max 8'; return; }
    list.push({ ...customMission(v), q: '', l: null }); $('s-custom').value = '';
    render(list.length - 1);
  };
  $('s-add').onclick = add;
  $('s-custom').addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });

  let blob = null, cfg = null, stopLive = null;
  $('s-go').onclick = async () => {
    if (!list.length) { $('s-go').textContent = 'ADD AT LEAST ONE MISSION'; return; }
    const m = list.slice(0, MAX).map(({ p, t, a, g, l }) => ({ ...(p ? { p } : {}), t, a, g, ...(l ? { l } : {}) }));
    cfg = { h: $('s-her').value.trim() || 'Your girlfriend', b: $('s-him').value.trim() || 'Babe', m, x: $('s-msg').value.trim() };
    if (city) cfg.c = { n: city.n, la: +city.la.toFixed(5), lo: +city.lo.toFixed(5) };
    const raw = b64e(cfg);
    let url = `${location.origin}${location.pathname}?g=${raw}`, id = null;
    $('s-go').textContent = 'SAVING...';
    try { id = await saveGame(raw); url = `${location.origin}${location.pathname}?m=${id}`; } catch { /* no backend: the link carries everything */ }
    $('s-link').value = url; $('s-play').href = url;
    stopLive?.(); stopLive = null; $('s-live').classList.toggle('hidden', !id);
    if (id) { $('s-watch').href = `${location.origin}${location.pathname}?watch=${id}`; stopLive = mountLive($('s-livelist'), id, buildMissions({ missions: m }), cfg.b); }
    $('s-out').classList.remove('hidden');
    $('s-go').textContent = 'UPDATE';
    blob = await makeCard({ her: cfg.h, him: cfg.b, city: cfg.c }, buildMissions({ missions: m }));
    const img = $('s-cardimg');
    if (img.src) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(blob);
    $('s-out').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  $('s-dl').onclick = () => blob && shareCard(blob, `gta-boyfriend-${cfg.b}`);
  $('s-copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('s-link').value); } catch { $('s-link').select(); document.execCommand('copy'); }
    $('s-copy').textContent = 'Copied!';
  };
}

export function showEnd(g, onCard) {
  if (document.querySelector('.endcard')) return;
  const el = document.createElement('div');
  el.className = 'endcard';
  el.innerHTML = `
    <div class="end-kicker">ALL MISSIONS PASSED</div>
    <h1>BOYFRIEND<br/>OF THE YEAR</h1>
    <div class="end-name">${esc(g.him)}</div>
    ${g.msg ? `<p class="end-msg">"${esc(g.msg)}"<br/><span>— ${esc(g.her)}</span></p>` : ''}
    <p class="end-cta">Send ${esc(g.her)} your completed mission card</p>
    <div class="end-btns"><button id="e-card">Share mission card</button><button id="e-back">Keep exploring</button><a href="${location.pathname}">Make your own</a></div>`;
  document.body.appendChild(el);
  el.querySelector('#e-back').onclick = () => el.remove();
  el.querySelector('#e-card').onclick = () => onCard?.();
}
