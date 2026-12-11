import { sealProgress, body, validId } from './_neon.js';

// Seals the live query for one game. The browser subscribes to it on Neon Realtime.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  res.setHeader('Cache-Control', 'no-store');
  const { id } = body(req);
  if (!validId(id)) return res.status(400).json({ error: 'bad id' });
  try { res.status(200).json(await sealProgress(id)); }
  catch (e) { res.status(500).json({ error: 'seal failed' }); }
}
