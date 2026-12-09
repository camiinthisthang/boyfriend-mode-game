// Shareable GTA-style mission card (1080x1350 PNG, Instagram portrait).
const W = 1080, H = 1350;

function wrap(ctx, text, maxW, maxLines) {
  const words = String(text).split(/\s+/); const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '…'); }
  return lines;
}

function fit(ctx, text, font, size, maxW) {
  let s = size;
  do { ctx.font = `${font.replace('$', s)}`; s -= 4; } while (ctx.measureText(text).width > maxW && s > 20);
}

export async function makeCard(g, missions, done = []) {
  try { await Promise.all(['400 80px Anton', '800 30px Inter', '600 30px Inter'].map((f) => document.fonts.load(f))); } catch { /* fallback fonts */ }
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#ff6a9f'); bg.addColorStop(0.55, '#ff4f8f'); bg.addColorStop(1, '#a55cff');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = '#fff';
  for (let x = -H; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 26, 0); ctx.lineTo(x + 26 + H, H); ctx.lineTo(x + H, H); ctx.fill(); }
  ctx.restore();

  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const kick = (g.city ? `REAL-LIFE MISSIONS · ${g.city.n}` : 'REAL-LIFE MISSIONS').toUpperCase();
  ctx.letterSpacing = '5px'; fit(ctx, kick, '800 $px Inter, sans-serif', 26, W - 220);
  const kw = ctx.measureText(kick).width + 56;
  ctx.fillStyle = 'rgba(42,16,48,0.82)'; ctx.beginPath(); ctx.roundRect((W - kw) / 2, 34, kw, 50, 25); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(kick, W / 2 + 2.5, 68); ctx.letterSpacing = '0px';
  ctx.lineJoin = 'round';
  const title = (text, y, size, fill) => {
    fit(ctx, text, '400 $px Anton, Impact, sans-serif', size, W - 100);
    ctx.lineWidth = 14; ctx.strokeStyle = '#2a1030'; ctx.strokeText(text, W / 2, y);
    ctx.fillStyle = fill; ctx.fillText(text, W / 2, y);
  };
  title('GTA BOYFRIEND', 238, 140, '#fff');
  title(`MISSIONS FOR ${g.him.toUpperCase()}`, 322, 60, '#ffd23f');
  ctx.fillStyle = '#fff'; ctx.font = 'italic 600 30px Inter, sans-serif';
  ctx.fillText(`from ${g.her}`, W / 2, 368);

  const top = 400, bottom = 1170, px = 60;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.roundRect(px, top, W - px * 2, bottom - top, 36); ctx.fill();
  const n = Math.max(1, missions.length);
  const rowH = Math.min(150, (bottom - top - 40) / n);
  const big = rowH >= 120;
  missions.forEach((m, i) => {
    const y = top + 20 + i * rowH, cy = y + rowH / 2;
    if (i) { ctx.fillStyle = '#f6dbe8'; ctx.fillRect(px + 30, y, W - px * 2 - 60, 2); }
    ctx.fillStyle = done[i] ? '#3ccf7a' : '#ff5c9a';
    ctx.beginPath(); ctx.arc(px + 62, cy, big ? 30 : 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = `400 ${big ? 34 : 28}px Anton, Impact, sans-serif`;
    ctx.fillText(String(i + 1), px + 62, cy + (big ? 12 : 10));
    ctx.textAlign = 'left';
    const tx = px + 112, tw = W - px * 2 - 112 - 110;
    const pin = m.place ? `@ ${m.place.n}${m.place.ad ? ' · ' + m.place.ad : ''}` : '';
    const fs = big ? 27 : 23, lh = big ? 34 : 29;
    ctx.font = `600 ${fs}px Inter, sans-serif`;
    const lines = big ? [...wrap(ctx, m.task, tw, pin ? 1 : 2), ...(pin ? wrap(ctx, pin, tw, 1) : [])] : wrap(ctx, pin ? `${m.task} · ${pin}` : m.task, tw, 1);
    const th = (big ? 44 : 34) + lines.length * lh;
    let ly = cy - th / 2 + (big ? 40 : 30);
    fit(ctx, m.title.toUpperCase(), '400 $px Anton, Impact, sans-serif', big ? 44 : 34, tw);
    ctx.fillStyle = '#2a1030'; ctx.fillText(m.title.toUpperCase(), tx, ly);
    lines.forEach((l) => { ly += lh; ctx.fillStyle = l.startsWith('@ ') ? '#d6336c' : '#7a5a80'; ctx.font = `${l.startsWith('@ ') ? 800 : 600} ${fs}px Inter, sans-serif`; ctx.fillText(l, tx, ly); });
    const bx = W - px - 90, bs = big ? 50 : 42;
    ctx.lineWidth = 5; ctx.strokeStyle = done[i] ? '#3ccf7a' : '#ffb3d1';
    ctx.beginPath(); ctx.roundRect(bx, cy - bs / 2, bs, bs, 10); ctx.stroke();
    if (done[i]) {
      ctx.fillStyle = '#3ccf7a'; ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.beginPath();
      ctx.moveTo(bx + bs * 0.24, cy + 1); ctx.lineTo(bx + bs * 0.43, cy + bs * 0.2); ctx.lineTo(bx + bs * 0.78, cy - bs * 0.22); ctx.stroke();
    }
  });

  ctx.textAlign = 'center';
  const count = done.filter(Boolean).length;
  title(count >= missions.length && missions.length ? 'ALL MISSIONS PASSED' : 'DO THEM IN REAL LIFE. NO RESPAWNS.', 1248, 50, '#fff');
  ctx.fillStyle = '#fff'; ctx.font = '800 26px Inter, sans-serif';
  ctx.fillText(`${count} / ${missions.length} COMPLETE  ·  ${location.host}`, W / 2, 1300);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

export async function shareCard(blob, name) {
  const file = new File([blob], `${name}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: 'GTA Boyfriend' }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `${name}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
