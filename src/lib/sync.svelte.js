// Cloud sync with the app's own API on Vercel (Neon Postgres + private Vercel Blob).
// The app is offline-first: everything lives on the device and changes are pushed when
// there is a connection. One password (APP_PASSWORD) protects the data.
import { db, dirty, saveDirty, setOnChange, setOnFileOrphan, applyData, resetLocal, snapshot, recordCount, KINDS } from './db.svelte.js';
import { pushFiles, markAllForUpload, clearFiles, deleteFile, setOnFilesChange, setCloudFiles } from './files.js';

const LINK_KEY = 'salud.v1.linked';

// cloud: the server has a database · auth: APP_PASSWORD is set · files: Blob store connected
export const sync = $state({ ready: false, cloud: false, auth: false, files: false, loggedIn: false, linking: false, status: 'idle', last: null, error: '' });

const linked = () => {
  try {
    return localStorage.getItem(LINK_KEY) === '1';
  } catch {
    return false;
  }
};
const setLinked = (on) => {
  try {
    on ? localStorage.setItem(LINK_KEY, '1') : localStorage.removeItem(LINK_KEY);
  } catch {}
};

export async function api(path, opts = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...opts,
    headers: opts.body ? { 'content-type': 'application/json', ...opts.headers } : opts.headers
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/login') {
    sync.loggedIn = false;
    setCloudFiles(false);
  }
  if (!res.ok) throw Object.assign(new Error(data.error || `Error ${res.status}`), { status: res.status });
  return data;
}

// ── Session ───────────────────────────────────────────────────────
export async function login(password) {
  await api('/api/login', { method: 'POST', body: JSON.stringify({ password }) });
  sync.loggedIn = true;
  setCloudFiles(sync.files);
  await onSignedIn();
}

export const hasPending = () => dirty.all || dirty.keys.size > 0;

/** Closes the session on this device and wipes it. Pending changes are uploaded first unless `force`. */
export async function logout({ force = false } = {}) {
  if (!force) {
    await syncNow();
    if (hasPending()) return false;
  }
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  sync.loggedIn = false;
  setCloudFiles(false);
  setLinked(false);
  resetLocal();
  await clearFiles();
  return true;
}

// ── Push / pull ───────────────────────────────────────────────────
const rowOf = (kind, id) => {
  if (kind === 'perfil') return { kind, id: 'perfil', data: snapshot().perfil };
  const rec = db[kind]?.find((r) => r.id === id);
  return rec ? { kind, id, data: $state.snapshot(rec) } : null;
};
function allRows() {
  const d = snapshot();
  const rows = [{ kind: 'perfil', id: 'perfil', data: d.perfil }];
  for (const kind of KINDS) for (const r of d[kind]) rows.push({ kind, id: r.id, data: r });
  return rows;
}
function rowsToData(rows) {
  const out = { perfil: {} };
  for (const k of KINDS) out[k] = [];
  for (const r of rows) {
    if (r.kind === 'perfil') out.perfil = r.data || {};
    else out[r.kind]?.push(r.data);
  }
  return out;
}
const fetchRows = async () => (await api('/api/records')).rows;

async function push() {
  await pushFiles();
  if (dirty.all) {
    await api('/api/records', { method: 'POST', body: JSON.stringify({ replaceAll: true, upserts: allRows() }) });
    dirty.all = false;
    saveDirty();
  }
  const keys = [...dirty.keys];
  if (!keys.length) return;
  const upserts = [];
  const deletes = [];
  for (const k of keys) {
    const i = k.indexOf(':');
    const kind = k.slice(0, i);
    const id = k.slice(i + 1);
    const row = rowOf(kind, id);
    row ? upserts.push(row) : deletes.push({ kind, id });
  }
  await api('/api/records', { method: 'POST', body: JSON.stringify({ upserts, deletes }) });
  for (const k of keys) dirty.keys.delete(k); // edits made meanwhile stay queued
  saveDirty();
}

async function pull() {
  const rows = await fetchRows();
  if (hasPending()) return false; // edits made while downloading win; retry
  applyData(rowsToData(rows));
  return true;
}

let running = null;
let again = false;

export function syncNow() {
  if (!sync.cloud || !sync.loggedIn) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    if (!navigator.onLine) {
      sync.status = 'offline';
      return;
    }
    sync.status = 'syncing';
    try {
      do {
        again = false;
        await push();
        if (!(await pull())) again = true;
      } while (again);
      sync.status = 'idle';
      sync.error = '';
      sync.last = Date.now();
    } catch (e) {
      sync.status = navigator.onLine ? 'error' : 'offline';
      sync.error = e?.message || String(e);
    }
  })().finally(() => (running = null));
  return running;
}

let timer;
function schedule(ms = 1200) {
  clearTimeout(timer);
  timer = setTimeout(syncNow, ms);
}

/** First sign-in on this device: combine with the cloud copy, or take only the cloud's. */
async function linkDevice() {
  const cloud = rowsToData(await fetchRows());
  const cloudCount = KINDS.reduce((a, k) => a + cloud[k].length, 0) + (Object.keys(cloud.perfil).length ? 1 : 0);
  const localCount = recordCount();
  if (!cloudCount) {
    dirty.all = true;
    await markAllForUpload();
  } else if (!localCount || !confirm(`Tu nube ya tiene datos guardados.\n\nAceptar: combinarlos con los ${localCount} registros de este dispositivo.\nCancelar: usar solo los de la nube.`)) {
    dirty.all = false;
    dirty.keys.clear();
    applyData(cloud);
  } else {
    const local = snapshot();
    const merged = { perfil: { ...local.perfil, ...cloud.perfil } };
    for (const k of KINDS) {
      const ids = new Set(cloud[k].map((r) => r.id));
      merged[k] = [...cloud[k], ...local[k].filter((r) => !ids.has(r.id))];
    }
    applyData(merged);
    dirty.all = true;
    await markAllForUpload();
  }
  saveDirty();
  setLinked(true);
}

async function onSignedIn() {
  if (!linked()) {
    sync.linking = true;
    sync.status = 'syncing';
    try {
      await linkDevice();
    } catch (e) {
      sync.status = 'error';
      sync.error = e?.message || String(e);
      return;
    } finally {
      sync.linking = false;
    }
  }
  await syncNow();
}

/** Call once at startup. */
export async function initSync() {
  setOnFileOrphan((id) => deleteFile(id));
  setOnChange(() => sync.loggedIn && schedule());
  setOnFilesChange(() => sync.loggedIn && schedule());
  window.addEventListener('online', () => schedule(300));
  window.addEventListener('offline', () => sync.loggedIn && (sync.status = 'offline'));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && schedule(300));

  try {
    const s = await api('/api/session');
    Object.assign(sync, { cloud: s.cloud && s.auth, auth: s.auth, files: s.files, loggedIn: s.loggedIn });
    if (s.cloud && !s.auth) sync.error = 'Falta configurar APP_PASSWORD y SESSION_SECRET en Vercel.';
  } catch {
    // Offline (or no API, e.g. plain static hosting): a device that was linked keeps working.
    if (linked()) Object.assign(sync, { cloud: true, auth: true, files: true, loggedIn: true, status: 'offline' });
  }
  setCloudFiles(sync.cloud && sync.files && sync.loggedIn);
  sync.ready = true;
  if (sync.cloud && sync.loggedIn) onSignedIn();
}
