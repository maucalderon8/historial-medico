// Single-user access with APP_PASSWORD; the session is an HMAC-signed, HttpOnly cookie.
import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'salud_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET debe tener al menos 32 caracteres');
  return s;
};
const sign = (v) => createHmac('sha256', secret()).update(v).digest('base64url');

export const authConfigured = () => !!process.env.APP_PASSWORD && (process.env.SESSION_SECRET || '').length >= 32;

function readCookie(req) {
  const raw = req.headers.get('cookie') || '';
  const m = raw.split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  return m ? decodeURIComponent(m.slice(COOKIE.length + 1)) : '';
}

export function isLoggedIn(req) {
  if (!authConfigured()) return false;
  const [exp, mac] = readCookie(req).split('.');
  if (!exp || !mac || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(mac, sign(exp));
}

const secure = (req) => new URL(req.url).protocol === 'https:';

export function sessionCookie(req) {
  const exp = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  return `${COOKIE}=${exp}.${sign(exp)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${secure(req) ? '; Secure' : ''}`;
}
export const clearCookie = (req) => `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(req) ? '; Secure' : ''}`;

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

export const unauthorized = () => json({ error: 'unauthorized' }, 401);
