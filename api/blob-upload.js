// Issues short-lived tokens so the browser uploads files straight to the private Blob store
// (no 4.5 MB function limit). Only for a signed-in session.
import { handleUpload } from '@vercel/blob/client';
import { isLoggedIn, json, unauthorized } from './_lib/auth.js';

const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif'];

export async function POST(req) {
  const body = await req.json().catch(() => null);
  // Vercel's "upload completed" callback carries no cookie; it is signed and checked by handleUpload.
  if (body?.type !== 'blob.upload-completed' && !isLoggedIn(req)) return unauthorized();
  try {
    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname) => {
        if (!/^salud\/[a-z0-9]+$/.test(pathname)) throw new Error('Ruta inválida');
        return { allowedContentTypes: TYPES, maximumSizeInBytes: 25 * 1024 * 1024, addRandomSuffix: false, allowOverwrite: true };
      },
      onUploadCompleted: async () => {}
    });
    return json(result);
  } catch (e) {
    return json({ error: e.message }, 400);
  }
}
