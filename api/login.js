import { safeEqual, authConfigured, sessionCookie, json } from './_lib/auth.js';
import { db } from './_lib/db.js';

const MAX_FAILURES = 10;
const WINDOW = '15 minutes';

export async function POST(req) {
  if (!authConfigured()) return json({ error: 'Falta configurar APP_PASSWORD y SESSION_SECRET en Vercel.' }, 500);
  const { password = '' } = await req.json().catch(() => ({}));
  const q = await db();
  const [{ n }] = await q(`select count(*)::int as n from salud_login_failures where at > now() - interval '${WINDOW}'`);
  if (n >= MAX_FAILURES) return json({ error: 'Demasiados intentos. Espera 15 minutos.' }, 429);
  if (!safeEqual(password, process.env.APP_PASSWORD)) {
    await q('insert into salud_login_failures default values');
    await q(`delete from salud_login_failures where at < now() - interval '1 day'`);
    await new Promise((r) => setTimeout(r, 600));
    return json({ error: 'Contraseña incorrecta' }, 401);
  }
  await q('delete from salud_login_failures');
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(req) });
}
