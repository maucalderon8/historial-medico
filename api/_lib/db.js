// Neon Postgres (Vercel Marketplace). DATABASE_URL comes from the Neon integration.
// For local development without Neon, LOCAL_DB=1 uses an in-process PGlite database.
let ready;

async function connect() {
  if (process.env.DATABASE_URL) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(process.env.DATABASE_URL);
    return (text, params = []) => sql.query(text, params);
  }
  if (process.env.LOCAL_DB) {
    const { PGlite } = await import('@electric-sql/pglite');
    const pg = new PGlite(process.env.LOCAL_DB === '1' ? undefined : process.env.LOCAL_DB);
    return async (text, params = []) => (await pg.query(text, params)).rows;
  }
  return null;
}

export const dbConfigured = () => !!(process.env.DATABASE_URL || process.env.LOCAL_DB);

/** Returns q(text, params) → rows, with the tables created on first use. */
export function db() {
  ready ||= (async () => {
    const q = await connect();
    if (!q) throw new Error('Base de datos no conectada');
    await q(`create table if not exists salud_records (
      kind text not null, id text not null, data jsonb not null,
      updated_at timestamptz not null default now(), primary key (kind, id))`);
    await q(`create table if not exists salud_login_failures (at timestamptz not null default now())`);
    await q(`create table if not exists salud_settings (key text primary key, value text not null)`);
    return q;
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}
