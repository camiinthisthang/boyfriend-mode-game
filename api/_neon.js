import { neon } from '@neondatabase/serverless';
import { createRealtime, rawSql } from '@neon/realtime/server';

// Neon Postgres stores each game; Neon Realtime streams his ticks to her phone live.
export const sql = neon(process.env.DATABASE_URL);
let realtime = null;
export const sealProgress = (id) => {
  realtime ??= createRealtime({ secret: (process.env.NEON_REALTIME_SECRET || '').trim().replace(/^["']|["']$/g, ''), db: 'neondb' });
  return realtime.seal({ query: rawSql('SELECT idx, done, updated_at FROM gtabf_progress WHERE game_id = $1 ORDER BY idx', [id]) });
};
export const body = (req) => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {});
export const validId = (id) => typeof id === 'string' && /^[A-Za-z0-9]{8,16}$/.test(id);
