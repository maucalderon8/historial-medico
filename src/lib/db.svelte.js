import { uid, todayStr } from './format.js';

const KEY = 'salud.v1';

/** Every list the app keeps. The profile is a single record stored apart. */
export const KINDS = ['citas', 'doctores', 'estudios', 'medicamentos', 'archivos', 'recordatorios', 'habitos', 'mediciones', 'sintomas', 'gastos'];

function fresh() {
  const d = { perfil: {} };
  for (const k of KINDS) d[k] = [];
  return d;
}

function load() {
  const base = fresh();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...base, ...JSON.parse(raw) };
  } catch {}
  return base;
}

function loadTab() {
  try {
    return localStorage.getItem(KEY + '.tab') || 'inicio';
  } catch {
    return 'inicio';
  }
}

export const db = $state(load());

const WIDE_QUERY = '(min-width: 1000px)';
const wideMq = typeof matchMedia !== 'undefined' ? matchMedia(WIDE_QUERY) : null;
export const ui = $state({ tab: loadTab(), sheet: null, toast: null, wide: !!wideMq?.matches, today: todayStr() });
wideMq?.addEventListener('change', (e) => (ui.wide = e.matches));

// A new day changes what is "today", "overdue", etc.
if (typeof document !== 'undefined') {
  const follow = () => ui.today !== todayStr() && (ui.today = todayStr());
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && follow());
  setInterval(follow, 60_000);
}

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify($state.snapshot(db)));
  } catch {
    toast('No se pudo guardar en el dispositivo');
  }
}

// ── Change tracking for cloud sync ────────────────────────────────
// "kind:id" of records changed since the last push; `all` = the whole dataset was replaced.
const DIRTY_KEY = KEY + '.dirty';
function loadDirty() {
  try {
    const d = JSON.parse(localStorage.getItem(DIRTY_KEY) || '{}');
    return { keys: new Set(d.keys || []), all: !!d.all };
  } catch {
    return { keys: new Set(), all: false };
  }
}
export const dirty = loadDirty();
let onChange = () => {};
export const setOnChange = (fn) => (onChange = fn);
export function saveDirty() {
  try {
    localStorage.setItem(DIRTY_KEY, JSON.stringify({ keys: [...dirty.keys], all: dirty.all }));
  } catch {}
}
export function markDirty(kind, id) {
  dirty.keys.add(`${kind}:${id}`);
  saveDirty();
  onChange();
}
function markAllDirty() {
  dirty.all = true;
  dirty.keys.clear();
  saveDirty();
  onChange();
}

// ── Records ───────────────────────────────────────────────────────
export const byId = (kind, id) => (id ? db[kind].find((x) => x.id === id) : null) || null;

/** Creates or updates a record. Returns its id. */
export function saveItem(kind, item) {
  const list = db[kind];
  const i = item.id ? list.findIndex((x) => x.id === item.id) : -1;
  const now = new Date().toISOString();
  if (i >= 0) list[i] = { ...list[i], ...item, updated: now };
  else {
    item = { ...item, id: item.id || uid(), created: now };
    list.push(item);
  }
  persist();
  markDirty(kind, item.id);
  return item.id;
}

export function patchItem(kind, id, changes) {
  const it = byId(kind, id);
  if (!it) return;
  Object.assign(it, changes, { updated: new Date().toISOString() });
  persist();
  markDirty(kind, id);
}

/** Deletes with an "Undo" button on the toast. Attached files go once the undo window closes. */
export function removeItem(kind, id, label = 'Eliminado') {
  const i = db[kind].findIndex((x) => x.id === id);
  if (i < 0) return;
  const [gone] = db[kind].splice(i, 1);
  persist();
  markDirty(kind, id);
  let undone = false;
  toast(label, {
    label: 'Deshacer',
    run: () => {
      undone = true;
      db[kind].splice(Math.min(i, db[kind].length), 0, gone);
      persist();
      markDirty(kind, id);
    }
  });
  if (gone.fileId) setTimeout(() => !undone && !fileShared(gone.fileId) && onFileOrphan(gone.fileId), 6000);
}
/** True when another record (e.g. several medicinas from one receta) still uses the file. */
export const fileShared = (fileId, kind, id) =>
  !!fileId && KINDS.some((k) => db[k].some((r) => r.fileId === fileId && !(k === kind && r.id === id)));
let onFileOrphan = () => {};
export const setOnFileOrphan = (fn) => (onFileOrphan = fn);

export function savePerfil(p) {
  db.perfil = { ...db.perfil, ...p };
  persist();
  markDirty('perfil', 'perfil');
}

export const doctorOf = (id) => byId('doctores', id);
export const doctorName = (id) => doctorOf(id)?.nombre || '';

// ── Whole dataset (sync, backups) ─────────────────────────────────
export function applyData(d) {
  const base = fresh();
  for (const k of KINDS) db[k] = Array.isArray(d[k]) ? d[k] : base[k];
  db.perfil = d.perfil || {};
  persist();
}

export function replaceAll(d) {
  applyData(d);
  markAllDirty();
}

/** Wipes this device (on sign-out). */
export function resetLocal() {
  applyData(fresh());
  dirty.keys.clear();
  dirty.all = false;
  saveDirty();
}

export const snapshot = () => $state.snapshot(db);
export const recordCount = () => KINDS.reduce((a, k) => a + db[k].length, 0);

// ── UI ────────────────────────────────────────────────────────────
export function setTab(t) {
  ui.tab = t;
  try {
    localStorage.setItem(KEY + '.tab', t);
  } catch {}
}

/** type: a form kind ("citas", …) or a special sheet ("settings", "detail", "resumen"). */
export function openSheet(type, item = null, opts = {}) {
  ui.sheet = { type, item, ...opts };
}
export const closeSheet = () => (ui.sheet = null);

let toastTimer;
export function toast(msg, action = null) {
  clearTimeout(toastTimer);
  ui.toast = { msg, action, id: Math.random() };
  toastTimer = setTimeout(() => (ui.toast = null), action ? 5500 : 2400);
}
export function runToastAction() {
  const a = ui.toast?.action;
  ui.toast = null;
  a?.run();
}
