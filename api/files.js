// Streams a private file to the signed-in session, or deletes files.
import { get, del } from '@vercel/blob';
import { isLoggedIn, json, unauthorized } from './_lib/auth.js';

const valid = (id) => typeof id === 'string' && /^[a-z0-9]{6,40}$/.test(id);

export async function GET(req) {
  if (!isLoggedIn(req)) return unauthorized();
  const id = new URL(req.url).searchParams.get('id');
  if (!valid(id)) return json({ error: 'id inválido' }, 400);
  try {
    const res = await get(`salud/${id}`, { access: 'private' });
    if (!res || res.statusCode !== 200 || !res.stream) return json({ error: 'not found' }, 404);
    return new Response(res.stream, {
      headers: { 'content-type': res.blob.contentType || 'application/octet-stream', 'cache-control': 'private, no-store' }
    });
  } catch {
    return json({ error: 'not found' }, 404);
  }
}

export async function DELETE(req) {
  if (!isLoggedIn(req)) return unauthorized();
  const { ids = [] } = await req.json().catch(() => ({}));
  const paths = ids.filter(valid).map((id) => `salud/${id}`);
  if (paths.length) await del(paths).catch(() => {});
  return json({ ok: true });
}
