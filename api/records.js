// Every record of the app is one row: (kind, id) → data (jsonb). The profile is kind "perfil".
import { isLoggedIn, json, unauthorized } from './_lib/auth.js';
import { db } from './_lib/db.js';

const KINDS = new Set(['perfil', 'citas', 'doctores', 'estudios', 'medicamentos', 'archivos', 'recordatorios', 'habitos', 'mediciones', 'sintomas', 'gastos']);

export async function GET(req) {
  if (!isLoggedIn(req)) return unauthorized();
  const q = await db();
  const rows = await q('select kind, id, data from salud_records order by kind, id');
  return json({ rows });
}

/** Body: { upserts: [{kind,id,data}], deletes: [{kind,id}], replaceAll?: true } */
export async function POST(req) {
  if (!isLoggedIn(req)) return unauthorized();
  const body = await req.json().catch(() => null);
  if (!body) return json({ error: 'JSON inválido' }, 400);
  const ok = (r) => r && KINDS.has(r.kind) && typeof r.id === 'string' && r.id.length < 100;
  const upserts = (body.upserts || []).filter((r) => ok(r) && r.data && typeof r.data === 'object');
  const deletes = (body.deletes || []).filter(ok).map(({ kind, id }) => ({ kind, id }));
  const q = await db();
  if (body.replaceAll) await q('delete from salud_records');
  for (let i = 0; i < upserts.length; i += 500) {
    await q(
      `insert into salud_records (kind, id, data, updated_at)
       select x.kind, x.id, x.data, now() from jsonb_to_recordset($1::jsonb) as x(kind text, id text, data jsonb)
       on conflict (kind, id) do update set data = excluded.data, updated_at = now()`,
      [JSON.stringify(upserts.slice(i, i + 500))]
    );
  }
  if (deletes.length) {
    await q(
      `delete from salud_records r using jsonb_to_recordset($1::jsonb) as x(kind text, id text)
       where r.kind = x.kind and r.id = x.id`,
      [JSON.stringify(deletes)]
    );
  }
  return json({ ok: true, upserts: upserts.length, deletes: deletes.length });
}
