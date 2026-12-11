// GTA Boyfriend: her missions live entirely in the share link (?g=...). He does them in real life.
import { iconFor } from './icons.js';

export const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));

export const DEFAULT_CITY = { n: 'Miami', la: 25.7743, lo: -80.1937 };
const num = (v) => (Number.isFinite(+v) ? +v : null);
const clip = (v, n, d) => { const t = String(v ?? '').trim().slice(0, n); return t || d; };
export const strip = (h) => String(h).replace(/<[^>]*>/g, '');

export function readPlace(l) {
  if (!l || typeof l !== 'object') return null;
  const la = num(l.la), lo = num(l.lo);
  if (la === null || lo === null || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  return { n: clip(l.n, 60, 'Mission spot'), ad: clip(l.ad, 120, ''), la, lo };
}

// A game comes from Neon (?m=<id>, loaded by entry.js) or, for older links, straight from ?g=<config>.
let loaded = null;
export const setGame = (g) => { loaded = g; };
export function readGame() {
  if (loaded) return loaded;
  const raw = new URLSearchParams(location.search).get('g');
  return raw ? parseGame(raw) : null;
}
export function parseGame(raw) {
  try {
    const d = b64d(raw);
    return { key: raw.slice(-40), her: clip(d.h, 24, 'Your girlfriend'), him: clip(d.b, 24, 'Babe'), city: readPlace(d.c) || null, missions: (d.m || []).slice(0, 8), msg: clip(d.x, 240, '') };
  } catch { return null; }
}

// q = what to search on the map for this idea (empty = no specific place).
export const PRESETS = {
  coffee: { t: 'Coffee Run', a: 'Babe. I need coffee. You know my order. You DO know my order, right?', g: 'Bring her coffee, her exact order', q: 'Starbucks', label: 'Coffee run' },
  boba: { t: 'Boba Run', a: 'Babe. I need boba. Taro, oat milk, 50% sugar, extra pearls.', g: 'Bring her taro boba (oat milk, 50% sugar)', q: 'bubble tea', label: 'Boba run' },
  flowers: { t: 'Just Because', a: 'Do you know what day it is? ...It is a normal day. Bring me flowers anyway.', g: 'Buy her flowers for no reason', q: 'florist', label: 'Flowers, just because' },
  tacos: { t: '2AM Tacos', a: 'I am not hungry. ...Okay, get me three al pastor tacos. Do not eat any on the way.', g: 'Late-night tacos. Zero bites on the way.', q: 'tacos', label: '2am taco run' },
  sweets: { t: 'Sweet Tooth', a: 'I want something sweet. No, not you. A cookie. A big one.', g: 'Bring her a cookie or dessert', q: 'bakery', label: 'Dessert run' },
  bags: { t: 'Hold My Bags', a: 'We are going to the mall. You are holding the bags. All of them.', g: 'Hold her shopping bags the whole trip', q: 'mall', label: 'Hold my shopping bags' },
  sunset: { t: 'Golden Hour', a: 'The light is PERFECT right now. Take my picture. Then take 30 more.', g: 'Take her golden hour pics until one is perfect', q: 'park', label: 'Golden hour photoshoot' },
  date: { t: 'Date Night', a: 'You are planning our next date. Not me. You.', g: 'Plan a date night: reservation, outfit, the works', q: 'restaurant', label: 'Plan a date night' },
  outfit: { t: 'The Question', a: 'Okay, be honest. Does this outfit look good?', g: 'Tell her she looks amazing. Mean it.', q: '', label: '"Does this look good?"' },
  fav: { t: 'The Test', a: 'Quick question. No pressure. Who is your favorite person?', g: 'Tell her she is your favorite person', q: '', label: '"Who is your favorite?"' },
  nophone: { t: 'Controller Down', a: 'One hour. No GTA. No phone. Just us.', g: 'One hour with her. No controller, no phone.', q: '', label: 'One hour, no controller' },
  massage: { t: 'Spa Day', a: 'My back hurts. You know what to do.', g: 'Give her a 10 minute back massage', q: '', label: 'Back massage' },
};
// Kept in PRESETS so older links still read, but no longer offered as ideas.
const RETIRED = new Set(['sunset', 'date', 'outfit', 'fav', 'nophone', 'massage']);
export const PRESET_LIST = Object.entries(PRESETS).filter(([id]) => !RETIRED.has(id)).map(([id, p]) => [id, p.label]);

export function customMission(text) {
  return { t: clip(text, 40, 'Special Request'), a: `I need you to do something for me: ${clip(text, 160, 'a surprise')}.`, g: clip(text, 80, 'A surprise') };
}

// Accepts current {p,t,a,g,l} objects plus older links (preset ID strings, {c} custom).
export function buildMissions(g) {
  return g.missions.map((m) => {
    const base = PRESETS[typeof m === 'string' ? m : m?.p] || customMission(m?.c || m?.g || m?.t || (typeof m === 'string' ? m : ''));
    const o = m && typeof m === 'object' ? m : {};
    const title = clip(o.t, 40, base.t), task = clip(strip(o.g || ''), 80, base.g), place = readPlace(o.l);
    return { title, ask: clip(o.a, 240, base.a), task, place, icon: iconFor(typeof m === 'string' ? m : m?.p, place?.n, title, task) };
  });
}
