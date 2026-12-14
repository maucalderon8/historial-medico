// Notifications while the app is open (or installed and in the background on Android).
// For guaranteed alerts the app offers "Agregar a mi calendario" (.ics with alarms).
import { db, doctorName } from './db.svelte.js';
import { todayStr, nowTime, daysTo, time12 } from './format.js';

const SEEN_KEY = 'salud.v1.notified';
const seen = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'));
  } catch {
    return new Set();
  }
};

export const canNotify = () => typeof Notification !== 'undefined';
export const notifyOn = () => canNotify() && Notification.permission === 'granted';
export async function askNotify() {
  if (!canNotify()) return 'unsupported';
  return Notification.requestPermission();
}

async function show(title, body) {
  const reg = await navigator.serviceWorker?.getRegistration?.();
  if (reg) reg.showNotification(title, { body, icon: '/icon-192.png', badge: '/icon-192.png' });
  else new Notification(title, { body, icon: '/icon-192.png' });
}

function check() {
  if (!notifyOn()) return;
  const s = seen();
  const t = todayStr();
  const hm = nowTime();
  const fire = (key, title, body) => {
    if (s.has(key)) return;
    s.add(key);
    show(title, body);
  };
  for (const r of db.recordatorios) {
    if (r.hecho) continue;
    if (r.fecha < t || (r.fecha === t && (r.hora || '09:00') <= hm)) fire(`r:${r.id}:${r.fecha}`, `🔔 ${r.titulo}`, r.notas || 'Recordatorio');
  }
  for (const c of db.citas) {
    if (c.estado === 'realizada' || c.estado === 'cancelada') continue;
    const d = daysTo(c.fecha);
    const who = doctorName(c.doctor) || c.motivo || 'Cita médica';
    if (d === 1 && hm >= '09:00') fire(`c1:${c.id}:${c.fecha}`, '📅 Cita mañana', `${who} · ${time12(c.hora)}`);
    if (d === 0) fire(`c0:${c.id}:${c.fecha}`, '📅 Cita hoy', `${who} · ${time12(c.hora)}`);
  }
  for (const m of db.medicamentos) {
    if (m.activo && m.resurtir && daysTo(m.resurtir) <= 3) fire(`m:${m.id}:${m.resurtir}`, '💊 Resurtir medicamento', `${m.nombre}: ${m.resurtir === t ? 'hoy' : 'en pocos días'}`);
  }
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...s].slice(-400)));
  } catch {}
}

export function startReminders() {
  setTimeout(check, 3000);
  setInterval(check, 60_000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
}
