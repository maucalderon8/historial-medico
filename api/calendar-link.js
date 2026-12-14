// The secret token of the calendar feed. GET returns it (creating it once); POST replaces it,
// which stops every calendar that subscribed with the old link.
import { isLoggedIn, json, unauthorized } from './_lib/auth.js';
import { getToken } from './_lib/calendar.js';

export async function GET(req) {
  if (!isLoggedIn(req)) return unauthorized();
  return json({ token: await getToken() });
}

export async function POST(req) {
  if (!isLoggedIn(req)) return unauthorized();
  return json({ token: await getToken({ renew: true }) });
}
