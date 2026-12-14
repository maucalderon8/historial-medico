// Public (token-protected) calendar feed: GET /api/calendar?t=TOKEN → text/calendar.
import { buildFeed, tokenOk } from './_lib/calendar.js';

export async function GET(req) {
  const t = new URL(req.url).searchParams.get('t');
  if (!(await tokenOk(t))) return new Response('Enlace no válido', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(await buildFeed(), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="mi-salud.ics"',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex'
    }
  });
}
