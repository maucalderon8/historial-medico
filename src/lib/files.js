// Attached files (recetas, análisis, fotos, PDFs). Kept in IndexedDB on the device and,
// with the cloud set up, uploaded to a private Vercel Blob store.
import { uid } from './format.js';
import { toast } from './db.svelte.js';

// Set by the sync layer: true when the server has a Blob store and this device is signed in.
let cloudFiles = false;
export const setCloudFiles = (on) => (cloudFiles = on);

const DB_NAME = 'salud-files';
const PENDING_DEL = 'salud.v1.fileDeletes';
let dbp;
let onFilesChange = () => {};
export const setOnFilesChange = (fn) => (onFilesChange = fn);

function open() {
  dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction('files', mode);
    const req = fn(t.objectStore('files'));
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
  });
}
const idbGet = (id) => tx('readonly', (s) => s.get(id));
const idbPut = (id, v) => tx('readwrite', (s) => s.put(v, id));
const idbDel = (id) => tx('readwrite', (s) => s.delete(id));
async function idbAll() {
  const db = await open();
  return new Promise((res) => {
    const out = {};
    const t = db.transaction('files');
    const c = t.objectStore('files').openCursor();
    c.onsuccess = () => {
      const cur = c.result;
      if (cur) {
        out[cur.key] = cur.value;
        cur.continue();
      }
    };
    t.oncomplete = () => res(out);
  });
}

/** Stores a picked file. Returns { fileId, fileName, fileType }. */
export async function addFile(file, replaceId = null) {
  if (replaceId) await deleteFile(replaceId);
  const id = uid();
  await idbPut(id, { name: file.name, type: file.type, blob: file, uploaded: false });
  onFilesChange();
  return { fileId: id, fileName: file.name, fileType: file.type };
}

export async function deleteFile(id) {
  if (!id) return;
  await idbDel(id).catch(() => {});
  if (cloudFiles) {
    const list = pendingDeletes();
    list.push(id);
    localStorage.setItem(PENDING_DEL, JSON.stringify(list));
    onFilesChange();
  }
}
const pendingDeletes = () => {
  try {
    return JSON.parse(localStorage.getItem(PENDING_DEL) || '[]');
  } catch {
    return [];
  }
};

/** Local copy, or downloads it from the account (and keeps it for offline use). */
export async function getFile(id) {
  const local = await idbGet(id);
  if (local) return local;
  if (!cloudFiles) return null;
  const res = await fetch(`/api/files?id=${encodeURIComponent(id)}`, { credentials: 'same-origin' });
  if (!res.ok) return null;
  const data = await res.blob();
  const f = { name: id, type: data.type, blob: data, uploaded: true };
  await idbPut(id, f);
  return f;
}

export async function openFile(id, name) {
  // Open the tab synchronously (inside the tap) so iOS doesn't block it as a pop-up.
  const w = window.open('', '_blank');
  const f = await getFile(id).catch(() => null);
  if (!f) {
    w?.close();
    return toast(navigator.onLine ? 'No se encontró el archivo' : 'Necesitas conexión para descargar el archivo');
  }
  const url = URL.createObjectURL(f.blob);
  if (w) w.location.href = url;
  else {
    const a = document.createElement('a');
    a.href = url;
    a.download = name || f.name;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Uploads new files and removes deleted ones in the cloud. */
export async function pushFiles() {
  if (!cloudFiles) return;
  const all = await idbAll();
  const pending = Object.entries(all).filter(([, f]) => !f.uploaded);
  if (pending.length) {
    // Straight from the browser to the private Blob store (the server only issues a token).
    const { upload } = await import('@vercel/blob/client');
    for (const [id, f] of pending) {
      await upload(`salud/${id}`, f.blob, { access: 'private', handleUploadUrl: '/api/blob-upload', contentType: f.type || undefined });
      await idbPut(id, { ...f, uploaded: true });
    }
  }
  const dels = pendingDeletes();
  if (dels.length) {
    const res = await fetch('/api/files', { method: 'DELETE', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: dels }) });
    if (!res.ok) throw new Error('No se pudieron borrar archivos en la nube');
    localStorage.removeItem(PENDING_DEL);
  }
}

/** Marks every local file for upload (first sign-in on a device). */
export async function markAllForUpload() {
  const all = await idbAll();
  for (const [id, f] of Object.entries(all)) await idbPut(id, { ...f, uploaded: false });
}

export async function clearFiles() {
  const all = await idbAll();
  for (const id of Object.keys(all)) await idbDel(id);
  localStorage.removeItem(PENDING_DEL);
}

const toDataUrl = (blob) => new Promise((res) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.readAsDataURL(blob);
});

/** For backups: every referenced file as a data URL. */
export async function exportFiles(ids) {
  const out = {};
  for (const id of ids) {
    const f = await getFile(id).catch(() => null);
    if (f) out[id] = { name: f.name, type: f.type, data: await toDataUrl(f.blob) };
  }
  return out;
}

export async function importFiles(files = {}) {
  for (const [id, f] of Object.entries(files)) {
    const blob = await (await fetch(f.data)).blob();
    await idbPut(id, { name: f.name, type: f.type, blob, uploaded: false });
  }
  onFilesChange();
}
