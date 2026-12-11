import { sql, body, validId } from './_neon.js';

// He ticks a mission: one upsert, returning the txid so the client can wait for Realtime to catch up.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const { id, idx, done } = body(req);
  if (!validId(id) || !Number.isInteger(idx) || idx < 0 || idx > 7) return res.status(400).json({ error: 'bad input' });
  try {
    const [row] = await sql`INSERT INTO gtabf_progress (game_id, idx, done) SELECT ${id}, ${idx}, ${!!done} WHERE EXISTS (SELECT 1 FROM gtabf_games WHERE id = ${id})
      ON CONFLICT (game_id, idx) DO UPDATE SET done = EXCLUDED.done, updated_at = now() RETURNING pg_current_xact_id()::text AS txid`;
    if (!row) return res.status(404).json({ error: 'not found' });
    res.status(200).json({ txid: row.txid });
  } catch (e) {
    res.status(500).json({ error: 'db error' });
  }
}
