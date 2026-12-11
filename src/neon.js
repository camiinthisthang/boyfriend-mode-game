import { createRealtimeClient } from '@neon/realtime/client';

// Browser side of the Neon backend: save/load games, tick missions, and watch ticks live with Neon Realtime.
const RT_URL = import.meta.env.VITE_NEON_REALTIME_URL || 'wss://ep-wandering-smoke-bdxgpnzg.rt.c-8.us-east-2.aws.neon.tech/';
const post = (path, data) => fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });

export async function saveGame(cfg) {
  const r = await post('/api/game', { cfg }); if (!r.ok) throw new Error('save ' + r.status);
  return (await r.json()).id;
}
export async function loadGame(id) {
  const r = await fetch(`/api/game?id=${encodeURIComponent(id)}`); if (!r.ok) throw new Error('load ' + r.status);
  return r.json();
}
export const tick = (id, idx, done) => post('/api/progress', { id, idx, done }).then((r) => r.ok).catch(() => false);

export function watchProgress(id, onRows, onStatus) {
  const client = createRealtimeClient({ url: RT_URL });
  const seal = async () => { const r = await post('/api/progress-live', { id }); if (!r.ok) throw new Error('seal ' + r.status); return r.json(); };
  let sub = null, timer = 0, stopped = false;
  const renewLater = (exp) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try { const next = await seal(); await sub.renew(next); renewLater(next.expiresAt); } catch { renewLater(Date.now() + 11000); }
    }, Math.max(0, exp - Date.now() - 10000));
  };
  seal().then((sealed) => {
    if (stopped) return;
    sub = client.subscribe(sealed);
    sub.onChange((snap) => { onStatus?.(snap.status); if (snap.data) onRows([...snap.data]); });
    renewLater(sealed.expiresAt);
  }).catch(() => onStatus?.('error'));
  return () => { stopped = true; clearTimeout(timer); try { sub?.unsubscribe?.(); } catch { /* closed */ } };
}
