// GTA Boyfriend: her missions live entirely in the share link (?g=...). He does them in real life.
export const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

export function readGame() {
  const raw = new URLSearchParams(location.search).get('g');
  if (!raw) return null;
  try { const d = b64d(raw); return { key: raw.slice(-40), her: String(d.h || 'Your girlfriend').slice(0, 24), him: String(d.b || 'Babe').slice(0, 24), missions: (d.m || []).slice(0, 8), msg: String(d.x || '').slice(0, 240) }; }
  catch { return null; }
}

export const PRESETS = {
  boba: { t: 'Boba Run', a: 'Babe. I need boba. Taro, oat milk, 50% sugar, extra pearls.', g: 'Bring her taro boba (oat milk, 50% sugar)', label: 'Boba run' },
  flowers: { t: 'Just Because', a: 'Do you know what day it is? ...It is a normal day. Bring me flowers anyway.', g: 'Buy her flowers for no reason', label: 'Flowers, just because' },
  bags: { t: 'Hold My Bags', a: 'We are going to the mall. You are holding the bags. All of them.', g: 'Hold her shopping bags the whole trip', label: 'Hold my shopping bags' },
  outfit: { t: 'The Question', a: 'Okay, be honest. Does this outfit look good?', g: 'Tell her she looks amazing. Mean it.', label: '"Does this look good?"' },
  tacos: { t: '2AM Tacos', a: 'I am not hungry. ...Okay, get me three al pastor tacos. Do not eat any on the way.', g: 'Late-night tacos. Zero bites on the way.', label: '2am taco run' },
  sunset: { t: 'Golden Hour', a: 'The light is PERFECT right now. Take my picture. Then take 30 more.', g: 'Take her golden hour pics until one is perfect', label: 'Golden hour photoshoot' },
  fav: { t: 'The Test', a: 'Quick question. No pressure. Who is your favorite person?', g: 'Tell her she is your favorite person', label: '"Who is your favorite?"' },
  date: { t: 'Date Night', a: 'You are planning our next date. Not me. You.', g: 'Plan a date night: reservation, outfit, the works', label: 'Plan a date night' },
  nophone: { t: 'Controller Down', a: 'One hour. No GTA. No phone. Just us.', g: 'One hour with her. No controller, no phone.', label: 'One hour, no controller' },
  massage: { t: 'Spa Day', a: 'My back hurts. You know what to do.', g: 'Give her a 10 minute back massage', label: 'Back massage' },
};
export const PRESET_LIST = Object.entries(PRESETS).map(([id, p]) => [id, p.label]);

const SPOTS = [[-38, 0, 38], [62, 0, 13], [-20, 0, 100], [30, 0, -80], [-22, 0, -58], [100, 1.6, 16], [35, 0, -5], [100, 4.2, -10]];
const clip = (v, n, d) => { const t = String(v ?? '').trim().slice(0, n); return t || d; };
export const strip = (h) => String(h).replace(/<[^>]*>/g, '');

export function customMission(text) {
  return { t: clip(text, 40, 'Special Request'), a: `I need you to do something for me: ${clip(text, 160, 'a surprise')}.`, g: clip(text, 80, 'A surprise') };
}

// Accepts current {p,t,a,g} objects plus older links (preset ID strings, {c} custom, quiz {q,o}).
export function buildMissions(g) {
  return g.missions.map((m, i) => {
    const base = PRESETS[typeof m === 'string' ? m : m?.p] || customMission(m?.c || m?.g || m?.t || (typeof m === 'string' ? m : ''));
    const o = m && typeof m === 'object' ? m : {};
    return { title: clip(o.t, 40, base.t), ask: clip(o.a, 240, base.a), task: clip(strip(o.g || ''), 80, base.g), at: SPOTS[i % SPOTS.length] };
  });
}
