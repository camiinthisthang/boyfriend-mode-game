import { PRESET_LIST, PRESETS, b64e, customMission, buildMissions } from './game.js';
import { makeCard, shareCard } from './card.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function showSetup() {
  document.getElementById('splash')?.classList.add('hidden');
  document.body.classList.add('in-setup');
  const el = document.createElement('div');
  el.className = 'setup';
  el.innerHTML = `
    <div class="setup-card">
      <div class="setup-kicker">PLAYER 2 HAS ENTERED THE CHAT</div>
      <h1>GTA <span>BOYFRIEND</span></h1>
      <p class="setup-sub">He's too busy playing GTA? Give him missions he has to do in real life. He gets a map to walk around and read them, plus a mission card you can post.</p>
      <div class="setup-row">
        <label>Your name<input id="s-her" maxlength="24" placeholder="Bella" /></label>
        <label>His name<input id="s-him" maxlength="24" placeholder="Jake" /></label>
      </div>
      <div class="setup-label">Add missions <span class="hint">tap ideas or write your own</span></div>
      <div class="chips" id="s-chips">${PRESET_LIST.map(([id, t]) => `<button class="chip" data-id="${id}">${esc(t)}</button>`).join('')}</div>
      <div class="setup-row custom"><input id="s-custom" maxlength="80" placeholder="Write your own: e.g. Bring me a Crumbl cookie" /><button id="s-add">Add</button></div>
      <div class="setup-label">His missions <span class="hint">tap a mission to edit it</span></div>
      <div class="mlist" id="s-list"></div>
      <label class="full">Message when he finishes<textarea id="s-msg" maxlength="240" rows="2" placeholder="Okay fine, you can go back to your game now. Love you."></textarea></label>
      <button class="setup-go" id="s-go">CREATE HIS MISSIONS</button>
      <div class="setup-out hidden" id="s-out">
        <img id="s-cardimg" class="setup-cardimg" alt="Mission card" />
        <button class="setup-dl" id="s-dl">Download mission card</button>
        <div class="setup-label">Send him this link</div>
        <div class="setup-link"><input id="s-link" readonly /><button id="s-copy">Copy</button></div>
        <a id="s-play" class="setup-play" href="#">Preview his map →</a>
      </div>
    </div>`;
  document.body.appendChild(el);
  const $ = (id) => el.querySelector('#' + id);
  const MAX = 8;
  const fromPreset = (id) => ({ p: id, t: PRESETS[id].t, a: PRESETS[id].a, g: PRESETS[id].g });
  const list = [];
  const syncChips = () => el.querySelectorAll('#s-chips .chip').forEach((c) => c.classList.toggle('on', list.some((m) => m.p === c.dataset.id)));
  const field = (i, k, label, v, n, area) => `<label>${label}${area ? `<textarea data-i="${i}" data-k="${k}" maxlength="${n}" rows="2">${esc(v)}</textarea>` : `<input data-i="${i}" data-k="${k}" maxlength="${n}" value="${esc(v)}" />`}</label>`;
  const render = (open = -1) => {
    $('s-list').innerHTML = list.length ? list.map((m, i) => `
      <details class="mcard"${i === open ? ' open' : ''} data-i="${i}">
        <summary><span class="mnum">${i + 1}</span><span class="mtitle">${esc(m.t)}</span><span class="medit">EDIT</span></summary>
        <div class="mbody">
          ${field(i, 't', 'Mission name', m.t, 40)}
          ${field(i, 'g', 'What he has to do (in real life)', m.g, 80)}
          ${field(i, 'a', 'What you say to him', m.a, 240, true)}
          <div class="mbtns"><button data-i="${i}" data-act="up"${i ? '' : ' disabled'}>Move up</button><button data-i="${i}" data-act="del" class="mdel">Remove</button></div>
        </div>
      </details>`).join('') : '<p class="mempty">No missions yet. Tap an idea above or write your own.</p>';
    syncChips();
  };
  render();
  $('s-chips').addEventListener('click', (e) => {
    const c = e.target.closest('.chip'); if (!c) return;
    const j = list.findIndex((m) => m.p === c.dataset.id);
    if (j >= 0) list.splice(j, 1);
    else if (list.length < MAX) list.push(fromPreset(c.dataset.id));
    render();
  });
  $('s-list').addEventListener('input', (e) => {
    const t = e.target, m = list[t.dataset.i]; if (!m) return;
    m[t.dataset.k] = t.value;
    if (t.dataset.k === 't') t.closest('details').querySelector('.mtitle').textContent = t.value || 'Mission';
  });
  $('s-list').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    e.preventDefault();
    const i = +b.dataset.i;
    if (b.dataset.act === 'del') { list.splice(i, 1); render(); }
    else if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; render(i - 1); }
  });
  const add = () => {
    const v = $('s-custom').value.trim();
    if (!v) return;
    if (list.length >= MAX) { $('s-add').textContent = 'Max 8'; return; }
    list.push(customMission(v)); $('s-custom').value = '';
    render(list.length - 1);
  };
  $('s-add').onclick = add;
  $('s-custom').addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  let blob = null, cfg = null;
  $('s-go').onclick = async () => {
    if (!list.length) { $('s-go').textContent = 'ADD AT LEAST ONE MISSION'; return; }
    const m = list.slice(0, MAX).map(({ p, t, a, g }) => (p ? { p, t, a, g } : { t, a, g }));
    cfg = { h: $('s-her').value.trim() || 'Your girlfriend', b: $('s-him').value.trim() || 'Babe', m, x: $('s-msg').value.trim() };
    const url = `${location.origin}${location.pathname}?g=${b64e(cfg)}`;
    $('s-link').value = url; $('s-play').href = url;
    $('s-out').classList.remove('hidden');
    $('s-go').textContent = 'UPDATE';
    blob = await makeCard({ her: cfg.h, him: cfg.b }, buildMissions({ missions: m }));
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
    <div class="end-btns"><button id="e-card">Share mission card</button><button id="e-back">Keep walking</button><a href="${location.pathname}">Make your own</a></div>`;
  document.body.appendChild(el);
  el.querySelector('#e-back').onclick = () => el.remove();
  el.querySelector('#e-card').onclick = () => onCard?.();
}
