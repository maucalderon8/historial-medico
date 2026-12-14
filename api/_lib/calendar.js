// Calendar subscription feed: a secret link that Google Calendar, Apple Calendar or Outlook
// subscribe to. The token lives in salud_settings and can be replaced to revoke old links.
import { randomBytes } from 'node:crypto';
import { db } from './db.js';
import { safeEqual } from './auth.js';

export async function getToken({ renew = false } = {}) {
  const q = await db();
  if (!renew) {
    const [row] = await q(`select value from salud_settings where key = 'calendar_token'`);
    if (row) return row.value;
  }
  const token = randomBytes(24).toString('base64url');
  await q(
    `insert into salud_settings (key, value) values ('calendar_token', $1)
     on conflict (key) do update set value = excluded.value`,
    [token]
  );
  return token;
}

export async function tokenOk(t) {
  if (!t) return false;
  const q = await db();
  const [row] = await q(`select value from salud_settings where key = 'calendar_token'`);
  return !!row && safeEqual(t, row.value);
}

const FREQ = { diario: 'DAILY', semanal: 'WEEKLY', mensual: 'MONTHLY', anual: 'YEARLY' };
const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => '\\' + m).replace(/\r?\n/g, '\\n');
const join = (...xs) => xs.filter(Boolean).join(' · ');
const day = (d) => d.replace(/-/g, '');
const nextDay = (d) => {
  const x = new Date(d + 'T12:00:00Z');
  x.setUTCDate(x.getUTCDate() + 1);
  return x.toISOString().slice(0, 10).replace(/-/g, '');
};
const local = (d, t, plusMin = 0) => {
  const [h, m] = t.split(':').map(Number);
  const x = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), h, m + plusMin));
  return `${x.getUTCFullYear()}${pad(x.getUTCMonth() + 1)}${pad(x.getUTCDate())}T${pad(x.getUTCHours())}${pad(x.getUTCMinutes())}00`;
};
// RFC 5545: lines longer than 75 octets continue on the next line after a space.
const fold = (line) => {
  const out = [];
  let cur = '';
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 74) {
      out.push(cur);
      cur = ' ' + ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n');
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

function event({ uid, stamp, date, time, minutes = 60, title, location, notes, repeat }) {
  const l = ['BEGIN:VEVENT', `UID:${uid}@mi-salud`, `DTSTAMP:${stamp}`];
  if (TIME.test(time || '')) l.push(`DTSTART:${local(date, time)}`, `DTEND:${local(date, time, minutes)}`);
  else l.push(`DTSTART;VALUE=DATE:${day(date)}`, `DTEND;VALUE=DATE:${nextDay(date)}`, 'TRANSP:TRANSPARENT');
  l.push(`SUMMARY:${esc(title)}`);
  if (location) l.push(`LOCATION:${esc(location)}`);
  if (notes) l.push(`DESCRIPTION:${esc(notes)}`);
  if (FREQ[repeat]) l.push(`RRULE:FREQ=${FREQ[repeat]}`);
  l.push('END:VEVENT');
  return l;
}

export async function buildFeed() {
  const q = await db();
  const rows = await q(`select kind, id, data, updated_at from salud_records where kind in ('citas','doctores','estudios','recordatorios','medicamentos')`);
  const by = (k) => rows.filter((r) => r.kind === k);
  const docs = new Map(by('doctores').map((r) => [r.id, r.data]));
  const stampOf = (r) => new Date(r.updated_at).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const EST_CITA = { pendiente: 'Por confirmar', confirmada: 'Confirmada', realizada: 'Realizada' };
  const ev = [];

  for (const r of by('citas')) {
    const c = r.data;
    if (c.estado === 'cancelada' || !DATE.test(c.fecha || '')) continue;
    const d = docs.get(c.doctor);
    ev.push(...event({
      uid: `cita-${r.id}`, stamp: stampOf(r), date: c.fecha, time: c.hora, minutes: 60,
      title: `Cita: ${d?.nombre || c.motivo || 'médico'}`,
      location: c.lugar || d?.direccion,
      notes: [join(d?.especialidad, c.motivo), EST_CITA[c.estado] && `Estado: ${EST_CITA[c.estado]}`, c.preguntas && `Preguntas:\n${c.preguntas}`].filter(Boolean).join('\n')
    }));
  }
  for (const r of by('estudios')) {
    const e = r.data;
    if (e.estado === 'pendiente' || !DATE.test(e.fecha || '')) continue;
    ev.push(...event({
      uid: `estudio-${r.id}`, stamp: stampOf(r), date: e.fecha, time: e.hora, minutes: 45,
      title: `Estudio: ${e.nombre}`, location: e.laboratorio,
      notes: [docs.get(e.doctor)?.nombre && `Lo pidió: ${docs.get(e.doctor).nombre}`, e.preparacion && `Preparación: ${e.preparacion}`].filter(Boolean).join('\n')
    }));
  }
  for (const r of by('recordatorios')) {
    const p = r.data;
    if (p.hecho || !DATE.test(p.fecha || '')) continue;
    ev.push(...event({ uid: `pendiente-${r.id}`, stamp: stampOf(r), date: p.fecha, time: p.hora, minutes: 15, title: p.titulo, notes: p.notas, repeat: p.repetir }));
  }
  for (const r of by('medicamentos')) {
    const m = r.data;
    if (!m.activo || !DATE.test(m.resurtir || '')) continue;
    ev.push(...event({ uid: `resurtir-${r.id}`, stamp: stampOf(r), date: m.resurtir, title: `Resurtir: ${m.nombre}`, notes: join(m.dosis, m.frecuencia) }));
  }

  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi Salud//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Mi Salud', 'X-WR-TIMEZONE:America/Mexico_City',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    ...ev, 'END:VCALENDAR'
  ].map(fold).join('\r\n') + '\r\n';
}
