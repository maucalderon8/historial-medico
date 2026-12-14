import { isLoggedIn, authConfigured, json } from './_lib/auth.js';
import { dbConfigured } from './_lib/db.js';

/** What the app needs to know at start: is the cloud set up, and is this device signed in. */
export function GET(req) {
  return json({
    cloud: dbConfigured(),
    auth: authConfigured(),
    files: !!process.env.BLOB_READ_WRITE_TOKEN,
    loggedIn: isLoggedIn(req)
  });
}
