// Reads the values of a lab result (PDF or photo) with AI, through /api/extract.
import { api, sync } from './sync.svelte.js';
import { getFile } from './files.js';
import { ANALITOS, unidadDe } from './schemas.js';
import { db, patchItem, toast } from './db.svelte.js';

const MAX_PDF = 2.9 * 1024 * 1024; // base64 grows ~4/3; Vercel caps request bodies at 4.5 MB

export const canExtract = () => sync.loggedIn;
export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const toB64 = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });

/** Photos are scaled down to keep the upload small and fast. */
async function shrink(blob) {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
}

/** Returns { nombre, fecha, valores: [{ n, v, u, r }] }. */
export async function extractFrom(blob) {
  if (!canExtract()) throw new Error('Para leer valores con IA, inicia sesión en tu cuenta (Ajustes)');
  if (!navigator.onLine) throw new Error('Necesitas conexión para leer el archivo');
  const type = blob.type || '';
  let body;
  if (type === 'application/pdf') {
    if (blob.size > MAX_PDF) throw new Error('El PDF es muy grande para leerlo (máx. ~3 MB)');
    body = { data: await toB64(blob), type };
  } else if (type.startsWith('image/')) {
    const img = await shrink(blob);
    body = { data: await toB64(img), type: 'image/jpeg' };
  } else throw new Error('Solo se pueden leer PDF o fotos');
  return api('/api/extract', { method: 'POST', body: JSON.stringify({ ...body, analitos: ANALITOS.map(([n]) => n) }) });
}

/** Merges extracted values into existing rows: same analyte is updated, new ones are added. */
export function mergeValores(rows = [], found = []) {
  const out = rows.filter((x) => x.n || x.v).map((x) => ({ ...x }));
  for (const f of found) {
    const row = { n: f.n, v: String(f.v), u: f.u || unidadDe(f.n), r: f.r || '' };
    const i = out.findIndex((x) => norm(x.n) === norm(f.n));
    if (i >= 0) out[i] = { ...out[i], ...row };
    else out.push(row);
  }
  return out;
}

/** For an estudio already saved with a file: reads it and stores the values. */
export async function extractForEstudio(e) {
  try {
    toast('Leyendo el resultado…');
    const f = await getFile(e.fileId);
    if (!f) throw new Error('No se encontró el archivo');
    const r = await extractFrom(f.blob);
    if (!r.valores?.length) return toast('No encontré valores numéricos en el archivo');
    const cur = db.estudios.find((x) => x.id === e.id) || e;
    patchItem('estudios', e.id, {
      valores: mergeValores(cur.valores, r.valores),
      fecha: cur.fecha || r.fecha || undefined,
      estado: 'realizado'
    });
    toast(`Listo: ${r.valores.length} ${r.valores.length === 1 ? 'valor' : 'valores'} guardados`);
  } catch (err) {
    toast(err.message || 'No se pudo leer el archivo');
  }
}
