export const pad = (n) => String(n).padStart(2, '0');
export const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => fmtDate(new Date());
export const nowTime = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const addDays = (s, n) => {
  const d = parseD(s);
  d.setDate(d.getDate() + n);
  return fmtDate(d);
};
export const parseD = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d || 1);
};
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Whole days from today to s (negative = past). */
export const daysTo = (s) => (s ? Math.round((parseD(s) - parseD(todayStr())) / 86400000) : null);

/** "hoy", "mañana", "en 5 días", "hace 3 días" */
export const rel = (s) => {
  const n = daysTo(s);
  if (n === null) return '';
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n === -1) return 'ayer';
  if (n > 0 && n < 7) return `en ${n} días`;
  if (n >= 7 && n < 60) return `en ${Math.round(n / 7)} sem`;
  return n > 0 ? `en ${Math.round(n / 30)} meses` : `hace ${-n} días`;
};

export const dateLong = (s) => (s ? cap(parseD(s).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) : '');
export const dateShort = (s) => (s ? parseD(s).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }).replace('.', '') : '');
export const dateMed = (s) =>
  s ? cap(parseD(s).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')) : '';
export const monthLabel = (s) => cap(parseD(s).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }));
export const time12 = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }).replace(/\s?a\.\s?m\./, ' am').replace(/\s?p\.\s?m\./, ' pm');
};
export const dayLabel = (s) => {
  const n = daysTo(s);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Ayer';
  return dateMed(s);
};
export const age = (s) => {
  if (!s) return null;
  const b = parseD(s);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--;
  return a;
};
