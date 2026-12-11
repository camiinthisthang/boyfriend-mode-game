import { randomBytes } from 'node:crypto';
import { sql, body, validId } from './_neon.js';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const newId = () => [...randomBytes(10)].map((b) => ABC[b % ABC.length]).join('');

// POST {cfg} saves her missions and returns a short id. GET ?id= loads them plus his progress.
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'POST') {
      const cfg = String(body(req).cfg || '');
      if (!/^[A-Za-z0-9_-]{10,12000}$/.test(cfg)) return res.status(400).json({ error: 'bad cfg' });
      const id = newId();
      await sql`INSERT INTO gtabf_games (id, cfg) VALUES (${id}, ${cfg})`;
      return res.status(200).json({ id });
    }
    if (req.method === 'GET') {
      const id = String(req.query?.id || new URL(req.url, 'http://x').searchParams.get('id') || '');
      if (!validId(id)) return res.status(400).json({ error: 'bad id' });
      const [g] = await sql`SELECT cfg FROM gtabf_games WHERE id = ${id}`;
      if (!g) return res.status(404).json({ error: 'not found' });
      const progress = await sql`SELECT idx, done FROM gtabf_progress WHERE game_id = ${id} ORDER BY idx`;
      return res.status(200).json({ cfg: g.cfg, progress });
    }
    res.status(405).end();
  } catch (e) {
    res.status(500).json({ error: 'db error' });
  }
}
