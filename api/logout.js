import { clearCookie, json } from './_lib/auth.js';

export function POST(req) {
  return json({ ok: true }, 200, { 'set-cookie': clearCookie(req) });
}
