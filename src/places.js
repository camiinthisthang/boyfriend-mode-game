// Real places from OpenStreetMap (Nominatim). Searches only run when she presses Search.
const API = 'https://nominatim.openstreetmap.org/search';

async function q(params) {
  const u = new URL(API);
  Object.entries({ format: 'jsonv2', addressdetails: 1, ...params }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { 'Accept-Language': navigator.language || 'en' } });
  if (!r.ok) throw new Error('search failed');
  return r.json();
}

const A = (a) => a || {};
export function shortAddress(r) {
  const a = A(r.address);
  const street = [a.house_number, a.road || a.pedestrian || a.footway].filter(Boolean).join(' ');
  const town = a.city || a.town || a.village || a.suburb || a.county || '';
  return [street, town].filter(Boolean).join(', ') || r.display_name.split(',').slice(1, 3).join(',').trim();
}

export async function searchCity(text) {
  const rs = await q({ q: text, limit: 6, featureType: 'city' }).catch(() => []);
  const list = rs.length ? rs : await q({ q: text, limit: 6 });
  return list.map((r) => {
    const a = A(r.address);
    const name = r.name || a.city || a.town || r.display_name.split(',')[0];
    const region = [a.state, a.country].filter(Boolean).join(', ');
    const bb = (r.boundingbox || []).map(Number);
    return { n: name, region, la: +r.lat, lo: +r.lon, bb };
  });
}

export async function searchPlace(text, city) {
  const pad = 0.12;
  let [s, n, w, e] = city.bb?.length === 4 ? city.bb : [city.la - 0.15, city.la + 0.15, city.lo - 0.15, city.lo + 0.15];
  s = Math.min(s, city.la - pad); n = Math.max(n, city.la + pad); w = Math.min(w, city.lo - pad); e = Math.max(e, city.lo + pad);
  const rs = await q({ q: text, limit: 8, viewbox: `${w},${n},${e},${s}`, bounded: 1 });
  return rs.map((r) => ({ n: (r.name || r.display_name.split(',')[0]).slice(0, 60), ad: shortAddress(r).slice(0, 120), la: +(+r.lat).toFixed(6), lo: +(+r.lon).toFixed(6) }));
}

export const metersBetween = (a, b) => {
  const R = 6371000, r = Math.PI / 180;
  const dLa = (b.la - a.la) * r, dLo = (b.lo - a.lo) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
export const fmtDist = (m) => (m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 9500 ? 1 : 0)} km`);
export const directionsUrl = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p.la},${p.lo}`;
