import { PRESET_LIST, DEFAULT_PICKS, b64e, presets, customDefault, strip, TIMES } from './game.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function showSetup() {
  document.getElementById('splash')?.classList.add('hidden');
  document.body.classList.add('in-setup');
  const el = document.createElement('div');
  el.className = 'setup';
  el.innerHTML = `
    <div class="setup-card">
      <div class="setup-kicker">PLAYER 2 HAS ENTERED THE CHAT</div>
      <h1>BOYFRIEND <span>MODE</span></h1>
      <p class="setup-sub">He's too busy playing GTA? Make him a GTA where the missions are you.</p>
      <div class="setup-row">
        <label>Your name<input id="s-her" maxlength="24" placeholder="Bella" /></label>
        <label>His name<input id="s-him" maxlength="24" placeholder="Jake" /></label>
      </div>
      <div class="setup-label">Pick his missions</div>
      <div class="chips" id="s-chips">${PRESET_LIST.map(([id, t]) => `<button class="chip${DEFAULT_PICKS.includes(id) ? ' on' : ''}" data-id="${id}">${esc(t)}</button>`).join('')}</div>
      <div class="setup-row custom"><input id="s-custom" maxlength="80" placeholder="Write your own: e.g. Bring me a Crumbl cookie" /><button id="s-add">Add</button></div>
      <div class="setup-label">His missions <span class="hint">tap a mission to edit it</span></div>
      <div class="mlist" id="s-list"></div>
      <label class="full">Message when he wins<textarea id="s-msg" maxlength="240" rows="2" placeholder="Okay fine, you can go back to your game now. Love you."></textarea></label>
      <button class="setup-go" id="s-go">MAKE HIS GAME</button>
      <div class="setup-out hidden" id="s-out">
        <div class="setup-label">Send him this link</div>
        <div class="setup-link"><input id="s-link" readonly /><button id="s-copy">Copy</button></div>
        <a id="s-play" class="setup-play" href="#">Preview his game →</a>
      </div>
    </div>`;
  document.body.appendChild(el);
  const $ = (id) => el.querySelector('#' + id);
  const MAX = 8;
  const P = presets('me');
  const fromDef = (d, p) => (d.type === 'quiz'
    ? { p, type: 'quiz', t: d.title, a: d.ask, q: d.question, o: [d.options[d.correct], ...d.options.filter((_, i) => i !== d.correct)] }
    : { p, type: d.type, t: d.title, a: d.ask, g: strip(d.goText), s: d.time });
  const list = DEFAULT_PICKS.map((id) => fromDef(P[id], id));
  const syncChips = () => el.querySelectorAll('#s-chips .chip').forEach((c) => c.classList.toggle('on', list.some((m) => m.p === c.dataset.id)));
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const field = (i, k, label, v, n, area) => `<label>${label}${area ? `<textarea data-i="${i}" data-k="${k}" maxlength="${n}" rows="2">${esc(v)}</textarea>` : `<input data-i="${i}" data-k="${k}" maxlength="${n}" value="${esc(v)}" />`}</label>`;
  const render = (open = -1) => {
    $('s-list').innerHTML = list.length ? list.map((m, i) => `
      <details class="mcard"${i === open ? ' open' : ''} data-i="${i}">
        <summary><span class="mnum">${i + 1}</span><span class="mtitle">${esc(m.t)}</span><span class="mtime">${m.type === 'quiz' ? 'QUESTION' : fmt(m.s)}</span><span class="medit">EDIT</span></summary>
        <div class="mbody">
          ${field(i, 't', 'Mission name', m.t, 40)}
          ${field(i, 'a', 'What you say to him', m.a, 240, true)}
          ${m.type === 'quiz'
            ? `${field(i, 'q', 'Your question', m.q, 160)}${field(i, 'o0', 'Right answer', m.o[0], 60)}${field(i, 'o1', 'Wrong answer', m.o[1] || '', 60)}${field(i, 'o2', 'Wrong answer', m.o[2] || '', 60)}`
            : `${field(i, 'g', 'His objective (shows on screen)', m.g, 80)}<label>Time limit<select data-i="${i}" data-k="s">${TIMES.map((t) => `<option value="${t}"${t === m.s ? ' selected' : ''}>${fmt(t)}</option>`).join('')}</select></label>`}
          <div class="mbtns"><button data-i="${i}" data-act="up"${i ? '' : ' disabled'}>Move up</button><button data-i="${i}" data-act="del" class="mdel">Remove</button></div>
        </div>
      </details>`).join('') : '<p class="mempty">Pick a mission above or write your own.</p>';
    syncChips();
  };
  render();
  $('s-chips').addEventListener('click', (e) => {
    const c = e.target.closest('.chip'); if (!c) return;
    const j = list.findIndex((m) => m.p === c.dataset.id);
    if (j >= 0) list.splice(j, 1);
    else if (list.length < MAX) list.push(fromDef(P[c.dataset.id], c.dataset.id));
    render();
  });
  $('s-list').addEventListener('input', (e) => {
    const t = e.target, m = list[t.dataset.i]; if (!m) return;
    const k = t.dataset.k;
    if (k[0] === 'o' && k.length === 2) m.o[+k[1]] = t.value;
    else m[k] = k === 's' ? Number(t.value) : t.value;
    if (k === 't') t.closest('details').querySelector('.mtitle').textContent = t.value || 'Mission';
    if (k === 's') t.closest('details').querySelector('.mtime').textContent = fmt(Number(t.value));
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
    list.push({ ...fromDef(customDefault(v)), t: v.slice(0, 40) }); $('s-custom').value = '';
    render(list.length - 1);
  };
  $('s-add').onclick = add;
  $('s-custom').addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  $('s-go').onclick = () => {
    const m = list.slice(0, MAX).map(({ type, ...r }) => (type === 'quiz' ? r : { p: r.p, t: r.t, a: r.a, g: r.g, s: r.s }));
    if (!m.length) { $('s-go').textContent = 'PICK AT LEAST ONE MISSION'; return; }
    const g = { h: $('s-her').value.trim() || 'Your girlfriend', b: $('s-him').value.trim() || 'Babe', m, x: $('s-msg').value.trim() };
    const url = `${location.origin}${location.pathname}?g=${b64e(g)}`;
    $('s-link').value = url; $('s-play').href = url;
    $('s-out').classList.remove('hidden');
    $('s-go').textContent = 'UPDATE LINK';
  };
  $('s-copy').onclick = async () => {
    try { await navigator.clipboard.writeText($('s-link').value); } catch { $('s-link').select(); document.execCommand('copy'); }
    $('s-copy').textContent = 'Copied!';
  };
}

export function showEnd(g) {
  if (document.querySelector('.endcard')) return;
  const el = document.createElement('div');
  el.className = 'endcard';
  el.innerHTML = `
    <div class="end-kicker">ALL MISSIONS PASSED</div>
    <h1>BOYFRIEND<br/>OF THE YEAR</h1>
    <div class="end-name">${esc(g.him)}</div>
    ${g.msg ? `<p class="end-msg">"${esc(g.msg)}"<br/><span>— ${esc(g.her)}</span></p>` : ''}
    <p class="end-cta">Screenshot this and send it to ${esc(g.her)}</p>
    <div class="end-btns"><button id="e-back">Keep playing</button><a href="${location.pathname}">Make your own</a></div>`;
  document.body.appendChild(el);
  el.querySelector('#e-back').onclick = () => el.remove();
}
