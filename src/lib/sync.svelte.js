// Cloud sync with Supabase (same approach as Finanzas): every record is a row of
// salud_records, protected by row-level security so each person only sees their own.
import { supabase, enabled, TABLE } from './supabase.js';
import { db, dirty, saveDirty, setOnChange, setOnFileOrphan, applyData, resetLocal, snapshot, recordCount, openSheet, KINDS } from './db.svelte.js';
import { pushFiles, markAllForUpload, clearFiles, deleteFile, setOnFilesChange } from './files.js';

export { enabled };

const LINK_KEY = 'salud.v1.syncUser';
const PAGE = 1000;

export const sync = $state({ user: null, status: 'idle', last: null, error: '', recovery: false, ready: !enabled, linking: false });

const linkedUser = () => {
  try {
    return localStorage.getItem(LINK_KEY);
  } catch {
    return null;
  }
};
const setLinkedUser = (id) => {
  try {
    id ? localStorage.setItem(LINK_KEY, id) : localStorage.removeItem(LINK_KEY);
  } catch {}
};

// ── Auth (email + password, everything inside the app) ────────────
const redirectTo = () => location.origin;

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
/** Returns true when the account still needs its email confirmed. */
export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo() } });
  if (error) throw error;
  if (data.user && !data.user.identities?.length) throw new Error('User already registered');
  return !data.session;
}
export async function resendConfirmation(email) {
  const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectTo() } });
  if (error) throw error;
}
export async function sendPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectTo() });
  if (error) throw error;
}
export async function setNewPassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
  sync.recovery = false;
}

export const hasPending = () => dirty.all || dirty.keys.size > 0;

/** Signs out and wipes this device. Pending changes are uploaded first unless `force`. */
export async function signOut({ force = false } = {}) {
  if (!force) {
    await syncNow();
    if (hasPending()) return false;
  }
  await supabase.auth.signOut({ scope: 'local' });
  setLinkedUser(null);
  resetLocal();
  await clearFiles();
  return true;
}

// ── Rows ──────────────────────────────────────────────────────────
function rowFor(uid, kind, id) {
  if (kind === 'perfil') return { user_id: uid, kind, id: 'perfil', data: snapshot().perfil };
  const rec = db[kind]?.find((r) => r.id === id);
  return rec ? { user_id: uid, kind, id, data: $state.snapshot(rec) } : null;
}
function allRows(uid) {
  const d = snapshot();
  const rows = [{ user_id: uid, kind: 'perfil', id: 'perfil', data: d.perfil }];
  for (const kind of KINDS) for (const r of d[kind]) rows.push({ user_id: uid, kind, id: r.id, data: r });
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

async function fetchAll() {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(TABLE).select('kind,id,data').order('kind').order('id').range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

async function upsertRows(rows) {
  const now = new Date().toISOString();
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500).map((r) => ({ ...r, updated_at: now }));
    const { error } = await supabase.from(TABLE).upsert(chunk, { onConflict: 'user_id,kind,id' });
    if (error) throw error;
  }
}

async function push(uid) {
  await pushFiles(uid);
  if (dirty.all) {
    const { error } = await supabase.from(TABLE).delete().eq('user_id', uid);
    if (error) throw error;
    await upsertRows(allRows(uid));
    dirty.all = false;
    saveDirty();
  }
  const keys = [...dirty.keys];
  if (!keys.length) return;
  const puts = [];
  const dels = {};
  for (const k of keys) {
    const [kind, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
    const row = rowFor(uid, kind, id);
    if (row) puts.push(row);
    else (dels[kind] ||= []).push(id);
  }
  await upsertRows(puts);
  for (const [kind, ids] of Object.entries(dels)) {
    const { error } = await supabase.from(TABLE).delete().eq('kind', kind).in('id', ids);
    if (error) throw error;
  }
  for (const k of keys) dirty.keys.delete(k);
  saveDirty();
}

async function pull() {
  const rows = await fetchAll();
  if (hasPending()) return false; // edits made while downloading win; retry next round
  applyData(rowsToData(rows));
  return true;
}

let running = null;
let again = false;

export function syncNow() {
  if (!enabled || !sync.user) return Promise.resolve();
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
        await push(sync.user.id);
        if (!(await pull())) again = true;
      } while (again);
      sync.status = 'idle';
      sync.error = '';
      sync.last = Date.now();
    } catch (e) {
      sync.status = navigator.onLine ? 'error' : 'offline';
      sync.error = /relation .* does not exist|could not find the table/i.test(e?.message || '')
        ? 'Falta crear la tabla: corre supabase/schema.sql en el SQL Editor de Supabase.'
        : /bucket not found/i.test(e?.message || '')
          ? 'Falta crear el espacio de archivos: corre supabase/schema.sql en Supabase.'
          : e?.message || String(e);
    }
  })().finally(() => (running = null));
  return running;
}

let timer;
function schedule(ms = 1200) {
  clearTimeout(timer);
  timer = setTimeout(syncNow, ms);
}

/** First sign-in on this device: combine with the cloud or take only the cloud copy. */
async function linkDevice(uid) {
  const cloud = rowsToData(await fetchAll());
  const cloudCount = KINDS.reduce((a, k) => a + cloud[k].length, 0) + (Object.keys(cloud.perfil).length ? 1 : 0);
  const localCount = recordCount();

  if (!cloudCount) {
    dirty.all = true;
    await markAllForUpload();
  } else if (!localCount || !confirm(
    `Tu cuenta ya tiene datos guardados.\n\nAceptar: combinarlos con los ${localCount} registros de este dispositivo.\nCancelar: usar solo los de la nube.`
  )) {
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
  setLinkedUser(uid);
}

async function onSignedIn(user) {
  if (linkedUser() !== user.id) {
    sync.status = 'syncing';
    sync.linking = true;
    try {
      await linkDevice(user.id);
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

export function initSync() {
  setOnFileOrphan((id) => deleteFile(id));
  if (!enabled) return;
  setOnChange(() => sync.user && schedule());
  setOnFilesChange(() => sync.user && schedule());
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      sync.recovery = true;
      setTimeout(() => openSheet('settings'), 0);
    }
    const user = session?.user;
    if (user && (!sync.user || sync.user.id !== user.id)) {
      sync.user = { id: user.id, email: user.email };
      setTimeout(() => onSignedIn(user), 0);
    } else if (!user) {
      sync.user = null;
      sync.status = 'idle';
    }
    sync.ready = true;
  });
  window.addEventListener('online', () => schedule(300));
  window.addEventListener('offline', () => sync.user && (sync.status = 'offline'));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && schedule(300));
}
