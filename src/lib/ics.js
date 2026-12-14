// Calendar files (.ics): opening one on the phone adds the event, with alarms, to its calendar.
import { pad } from './format.js';

const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
const FREQ = { diario: 'DAILY', semanal: 'WEEKLY', mensual: 'MONTHLY', anual: 'YEARLY' };

/** alarms: minutes before the start, e.g. [1440, 120]. */
export function downloadIcs({ id, title, date, time, minutes = 60, location = '', notes = '', alarms = [0], repeat = '' }) {
  const d = date.replace(/-/g, '');
  const [h, m] = (time || '09:00').split(':').map(Number);
  const end = new Date(2000, 0, 1, h, m + minutes);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi Salud//ES', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${id}@mi-salud`, `DTSTAMP:${stamp}`,
    `DTSTART:${d}T${pad(h)}${pad(m)}00`, `DTEND:${d}T${pad(end.getHours())}${pad(end.getMinutes())}00`,
    `SUMMARY:${esc(title)}`
  ];
  if (location) lines.push(`LOCATION:${esc(location)}`);
  if (notes) lines.push(`DESCRIPTION:${esc(notes)}`);
  if (FREQ[repeat]) lines.push(`RRULE:FREQ=${FREQ[repeat]}`);
  for (const a of alarms) lines.push('BEGIN:VALARM', `TRIGGER:-PT${a}M`, 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'END:VALARM');
  lines.push('END:VEVENT', 'END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'evento'}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
