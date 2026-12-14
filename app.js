/* Mi Historial Médico — app sin servidor. Los datos viven sólo en este navegador
   (localStorage + IndexedDB para archivos). Usa "Respaldo" en Perfil para exportar. */
'use strict';

// ---------- Utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoDate();
const parseDate = (s) => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const daysUntil = (s) => { const d = parseDate(s); if (!d) return null; return Math.round((d - parseDate(today())) / 86400000); };
const fmtDate = (s, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) => {
  const d = parseDate(s); return d ? d.toLocaleDateString('es-MX', opts) : '';
};
const fmtShort = (s) => fmtDate(s, { day: 'numeric', month: 'short' });
const fmtTime = (t) => {
  if (!t) return ''; const [h, m] = t.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
};
const relDays = (s) => {
  const n = daysUntil(s); if (n === null) return '';
  if (n === 0) return 'hoy'; if (n === 1) return 'mañana'; if (n === -1) return 'ayer';
  return n > 0 ? `en ${n} días` : `hace ${-n} días`;
};
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}
function download(name, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- Almacenamiento ----------
const KEY = 'historial-medico-v1';
const COLLECTIONS = ['citas', 'doctores', 'estudios', 'medicamentos', 'archivos', 'recordatorios', 'habitos', 'mediciones', 'sintomas'];
let DB = load();
function load() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { d = {}; }
  COLLECTIONS.forEach((c) => { if (!Array.isArray(d[c])) d[c] = []; });
  if (!d.perfil) d.perfil = {};
  return d;
}
function save() { localStorage.setItem(KEY, JSON.stringify(DB)); }

// IndexedDB para archivos (recetas, análisis, fotos, PDFs)
const idb = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('historial-medico-files', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const t = db.transaction('files', mode); const st = t.objectStore('files');
      const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error);
    });
  },
  put(id, val) { return this.tx('readwrite', (s) => s.put(val, id)); },
  get(id) { return this.tx('readonly', (s) => s.get(id)); },
  del(id) { return this.tx('readwrite', (s) => s.delete(id)); },
  async all() {
    const db = await this.open();
    return new Promise((res) => {
      const out = {}; const t = db.transaction('files'); const c = t.objectStore('files').openCursor();
      c.onsuccess = () => { const cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } };
      t.oncomplete = () => res(out);
    });
  },
};
async function openFile(id) {
  const f = await idb.get(id);
  if (!f) return toast('No se encontró el archivo');
  const url = URL.createObjectURL(f.blob);
  const w = window.open(url, '_blank');
  if (!w) download(f.name, f.blob);
}

// ---------- Catálogos ----------
const doctorName = (id) => { const d = DB.doctores.find((x) => x.id === id); return d ? d.nombre : ''; };
const doctorOptions = () => [['', '— Sin doctor —'], ...DB.doctores.map((d) => [d.id, `${d.nombre}${d.especialidad ? ' · ' + d.especialidad : ''}`])];
const MEDICION_TIPOS = {
  peso: { label: 'Peso', unit: 'kg' },
  presion: { label: 'Presión arterial', unit: 'mmHg', hint: 'Ej. 120/80' },
  glucosa: { label: 'Glucosa', unit: 'mg/dL' },
  pulso: { label: 'Frecuencia cardiaca', unit: 'lpm' },
  temperatura: { label: 'Temperatura', unit: '°C' },
  oxigeno: { label: 'Oxigenación', unit: '%' },
  colesterol: { label: 'Colesterol', unit: 'mg/dL' },
  otro: { label: 'Otro', unit: '' },
};

/* Definición de cada pestaña. fields: [name, label, type, extra]
   tipos: text, textarea, date, time, number, select, doctor, check, file, tel, email */
const SCHEMAS = {
  citas: {
    label: 'Citas', icon: '📅', one: 'cita',
    fields: [
      ['doctor', 'Doctor', 'doctor'],
      ['fecha', 'Fecha', 'date', { req: true, half: 1 }], ['hora', 'Hora', 'time', { half: 2 }],
      ['motivo', 'Motivo', 'text', { ph: 'Revisión, seguimiento, resultados…' }],
      ['lugar', 'Lugar', 'text', { ph: 'Consultorio, hospital, telemedicina' }],
      ['estado', 'Estado', 'select', { opts: [['pendiente', 'Pendiente'], ['confirmada', 'Confirmada'], ['realizada', 'Realizada'], ['cancelada', 'Cancelada']] }],
      ['preguntas', 'Preguntas para el doctor', 'textarea', { ph: 'Lo que no quiero olvidar preguntar' }],
      ['notas', 'Notas / indicaciones recibidas', 'textarea'],
      ['costo', 'Costo', 'number', { half: 1 }],
    ],
    defaults: () => ({ fecha: today(), estado: 'pendiente' }),
    filters: [['proximas', 'Próximas'], ['pasadas', 'Pasadas'], ['todas', 'Todas']],
    filter: (it, f) => f === 'todas' ? true : f === 'proximas'
      ? it.fecha >= today() && !['realizada', 'cancelada'].includes(it.estado)
      : it.fecha < today() || ['realizada', 'cancelada'].includes(it.estado),
    sort: (a, b, f) => (f === 'proximas' ? 1 : -1) * ((a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''))),
    title: (it) => doctorName(it.doctor) || it.motivo || 'Cita',
    card: (it) => {
      const st = { pendiente: 'warn', confirmada: 'info', realizada: 'ok', cancelada: 'bad' }[it.estado] || '';
      return `<div class="meta">📆 ${fmtDate(it.fecha)} ${it.hora ? '· ' + fmtTime(it.hora) : ''} <span class="badge ${st}">${esc(it.estado || '')}</span> ${it.estado !== 'realizada' && it.estado !== 'cancelada' ? `<span class="badge">${relDays(it.fecha)}</span>` : ''}</div>
        ${doctorName(it.doctor) && it.motivo ? `<div>${esc(it.motivo)}</div>` : ''}
        ${it.lugar ? `<div class="meta">📍 ${esc(it.lugar)}</div>` : ''}
        ${it.preguntas ? `<div class="notes"><b>Preguntas:</b>\n${esc(it.preguntas)}</div>` : ''}
        ${it.notas ? `<div class="notes"><b>Notas:</b> ${esc(it.notas)}</div>` : ''}`;
    },
    extra: (it) => `<button class="btn small" data-act="ics" data-id="${it.id}">📲 A mi calendario</button>
      ${it.estado !== 'realizada' ? `<button class="btn small" data-act="citaHecha" data-id="${it.id}">✔️ Realizada</button>` : ''}`,
  },
  doctores: {
    label: 'Doctores', icon: '👩‍⚕️', one: 'doctor',
    fields: [
      ['nombre', 'Nombre', 'text', { req: true, ph: 'Dr(a). …' }],
      ['especialidad', 'Especialidad', 'text', { ph: 'Cardiología, endocrinología…' }],
      ['telefono', 'Teléfono', 'tel', { half: 1 }], ['whatsapp', 'WhatsApp', 'tel', { half: 2 }],
      ['email', 'Correo', 'email'],
      ['direccion', 'Dirección del consultorio', 'text'],
      ['horario', 'Horario de atención', 'text', { ph: 'L-V 9 a 14 h' }],
      ['asistente', 'Asistente / recepción', 'text'],
      ['notas', 'Notas', 'textarea'],
    ],
    sort: (a, b) => a.nombre.localeCompare(b.nombre),
    title: (it) => it.nombre,
    card: (it) => {
      const next = DB.citas.filter((c) => c.doctor === it.id && c.fecha >= today() && !['realizada', 'cancelada'].includes(c.estado)).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
      const pend = DB.estudios.filter((e) => e.doctor === it.id && !['realizado', 'entregado'].includes(e.estado)).length;
      return `${it.especialidad ? `<div class="meta">${esc(it.especialidad)}</div>` : ''}
        <div>${next ? `<span class="badge info">Próxima cita: ${fmtShort(next.fecha)} ${fmtTime(next.hora)}</span>` : '<span class="badge">Sin cita próxima</span>'}
        ${pend ? `<span class="badge warn">${pend} estudio(s) pendiente(s)</span>` : ''}</div>
        ${it.telefono ? `<div class="meta">📞 ${esc(it.telefono)}</div>` : ''}
        ${it.direccion ? `<div class="meta">📍 ${esc(it.direccion)}</div>` : ''}
        ${it.horario ? `<div class="meta">🕘 ${esc(it.horario)}</div>` : ''}
        ${it.asistente ? `<div class="meta">🧑‍💼 ${esc(it.asistente)}</div>` : ''}
        ${it.notas ? `<div class="notes">${esc(it.notas)}</div>` : ''}`;
    },
    extra: (it) => [
      it.telefono && `<a class="btn small" href="tel:${esc(it.telefono.replace(/\s/g, ''))}">📞 Llamar</a>`,
      (it.whatsapp || it.telefono) && `<a class="btn small" target="_blank" rel="noopener" href="https://wa.me/${esc((it.whatsapp || it.telefono).replace(/\D/g, ''))}">💬 WhatsApp</a>`,
      it.direccion && `<a class="btn small" target="_blank" rel="noopener" href="https://maps.google.com/?q=${encodeURIComponent(it.direccion)}">🗺️ Mapa</a>`,
      `<button class="btn small" data-act="citaDoctor" data-id="${it.id}">➕ Cita</button>`,
    ].filter(Boolean).join(''),
  },
  estudios: {
    label: 'Estudios', icon: '🧪', one: 'estudio',
    fields: [
      ['nombre', 'Estudio', 'text', { req: true, ph: 'Química sanguínea, ultrasonido…' }],
      ['doctor', 'Lo pidió', 'doctor'],
      ['estado', 'Estado', 'select', { opts: [['pendiente', 'Por hacer'], ['agendado', 'Agendado'], ['realizado', 'Realizado (esperando resultados)'], ['entregado', 'Resultados listos']] }],
      ['limite', 'Hacerlo antes de', 'date', { half: 1 }], ['fecha', 'Fecha agendada / realizada', 'date', { half: 2 }],
      ['laboratorio', 'Laboratorio / lugar', 'text'],
      ['preparacion', 'Preparación', 'text', { ph: 'Ayuno de 8 h, vejiga llena…' }],
      ['resultados', 'Resultados / valores importantes', 'textarea'],
      ['file', 'Adjuntar resultado (PDF o foto)', 'file'],
    ],
    defaults: () => ({ estado: 'pendiente' }),
    filters: [['pend', 'Pendientes'], ['hechos', 'Realizados'], ['todos', 'Todos']],
    filter: (it, f) => f === 'todos' ? true : f === 'pend' ? ['pendiente', 'agendado'].includes(it.estado) : ['realizado', 'entregado'].includes(it.estado),
    sort: (a, b) => (a.limite || a.fecha || '9999').localeCompare(b.limite || b.fecha || '9999'),
    title: (it) => it.nombre,
    card: (it) => {
      const st = { pendiente: ['warn', 'Por hacer'], agendado: ['info', 'Agendado'], realizado: ['', 'Esperando resultados'], entregado: ['ok', 'Resultados listos'] }[it.estado] || ['', ''];
      const n = daysUntil(it.limite); const late = it.limite && ['pendiente', 'agendado'].includes(it.estado) && n < 0;
      return `<div><span class="badge ${st[0]}">${st[1]}</span> ${late ? '<span class="badge bad">Vencido</span>' : ''}</div>
        ${doctorName(it.doctor) ? `<div class="meta">Pedido por ${esc(doctorName(it.doctor))}</div>` : ''}
        ${it.limite ? `<div class="meta">⏳ Antes de ${fmtDate(it.limite)} (${relDays(it.limite)})</div>` : ''}
        ${it.fecha ? `<div class="meta">📆 ${fmtDate(it.fecha)}</div>` : ''}
        ${it.laboratorio ? `<div class="meta">🏥 ${esc(it.laboratorio)}</div>` : ''}
        ${it.preparacion ? `<div class="meta">⚠️ ${esc(it.preparacion)}</div>` : ''}
        ${it.resultados ? `<div class="notes">${esc(it.resultados)}</div>` : ''}`;
    },
    extra: (it) => it.estado === 'pendiente' ? `<button class="btn small" data-act="estAgendar" data-id="${it.id}">📆 Agendar</button>` : '',
  },
  medicamentos: {
    label: 'Medicamentos', icon: '💊', one: 'medicamento',
    fields: [
      ['nombre', 'Medicamento', 'text', { req: true }],
      ['dosis', 'Dosis', 'text', { half: 1, ph: '500 mg, 1 tableta' }], ['frecuencia', 'Frecuencia', 'text', { half: 2, ph: 'Cada 8 h' }],
      ['horario', 'Horarios', 'text', { ph: '8:00, 16:00, 24:00' }],
      ['doctor', 'Recetado por', 'doctor'],
      ['inicio', 'Inicio', 'date', { half: 1 }], ['fin', 'Termina (vacío si es permanente)', 'date', { half: 2 }],
      ['resurtir', 'Resurtir / comprar antes de', 'date'],
      ['para', 'Para qué es', 'text'],
      ['activo', 'Lo estoy tomando actualmente', 'check'],
      ['notas', 'Indicaciones', 'textarea', { ph: 'Con alimentos, no mezclar con…' }],
      ['file', 'Foto o PDF de la receta', 'file'],
    ],
    defaults: () => ({ activo: true, inicio: today() }),
    filters: [['activos', 'Activos'], ['todos', 'Todos']],
    filter: (it, f) => f === 'todos' || it.activo,
    sort: (a, b) => (b.activo - a.activo) || a.nombre.localeCompare(b.nombre),
    title: (it) => it.nombre,
    card: (it) => {
      const r = daysUntil(it.resurtir);
      return `<div>${it.activo ? '<span class="badge ok">Activo</span>' : '<span class="badge">Suspendido</span>'}
          ${it.activo && it.resurtir && r <= 5 ? `<span class="badge ${r < 0 ? 'bad' : 'warn'}">Resurtir ${relDays(it.resurtir)}</span>` : ''}</div>
        <div>${esc([it.dosis, it.frecuencia].filter(Boolean).join(' · '))}</div>
        ${it.horario ? `<div class="meta">⏰ ${esc(it.horario)}</div>` : ''}
        ${it.para ? `<div class="meta">🎯 ${esc(it.para)}</div>` : ''}
        ${doctorName(it.doctor) ? `<div class="meta">Recetó: ${esc(doctorName(it.doctor))}</div>` : ''}
        ${it.fin ? `<div class="meta">Hasta ${fmtDate(it.fin)}</div>` : ''}
        ${it.notas ? `<div class="notes">${esc(it.notas)}</div>` : ''}`;
    },
  },
  archivos: {
    label: 'Recetas y análisis', icon: '📁', one: 'documento',
    fields: [
      ['titulo', 'Título', 'text', { req: true, ph: 'Biometría hemática, receta Dr. X…' }],
      ['tipo', 'Tipo', 'select', { opts: [['analisis', 'Análisis de laboratorio'], ['receta', 'Receta'], ['imagen', 'Imagen (rayos X, ultrasonido…)'], ['informe', 'Informe / diagnóstico'], ['factura', 'Factura / seguro'], ['otro', 'Otro']] }],
      ['fecha', 'Fecha', 'date', { half: 1 }], ['doctor', 'Doctor', 'doctor', { half: 2 }],
      ['file', 'Archivo (PDF o foto)', 'file'],
      ['notas', 'Notas', 'textarea'],
    ],
    defaults: () => ({ fecha: today(), tipo: 'analisis' }),
    filters: [['todos', 'Todos'], ['analisis', 'Análisis'], ['receta', 'Recetas'], ['imagen', 'Imágenes'], ['informe', 'Informes']],
    filter: (it, f) => f === 'todos' || it.tipo === f,
    sort: (a, b) => (b.fecha || '').localeCompare(a.fecha || ''),
    title: (it) => it.titulo,
    card: (it) => {
      const lbl = { analisis: '🧪 Análisis', receta: '📝 Receta', imagen: '🩻 Imagen', informe: '📄 Informe', factura: '🧾 Factura', otro: '📎 Otro' }[it.tipo] || '';
      return `<div class="meta">${lbl} · ${fmtDate(it.fecha)}</div>
        ${doctorName(it.doctor) ? `<div class="meta">${esc(doctorName(it.doctor))}</div>` : ''}
        ${it.notas ? `<div class="notes">${esc(it.notas)}</div>` : ''}`;
    },
  },
  recordatorios: {
    label: 'Recordatorios', icon: '🔔', one: 'recordatorio',
    fields: [
      ['titulo', '¿Qué hay que recordar?', 'text', { req: true, ph: 'Llamar para agendar, recoger resultados…' }],
      ['fecha', 'Fecha', 'date', { req: true, half: 1 }], ['hora', 'Hora', 'time', { half: 2 }],
      ['repetir', 'Repetir', 'select', { opts: [['', 'No se repite'], ['diario', 'Diario'], ['semanal', 'Semanal'], ['mensual', 'Mensual'], ['anual', 'Anual']] }],
      ['notas', 'Notas', 'textarea'],
    ],
    defaults: () => ({ fecha: today() }),
    filters: [['pend', 'Pendientes'], ['hechos', 'Hechos']],
    filter: (it, f) => f === 'pend' ? !it.hecho : !!it.hecho,
    sort: (a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')),
    title: (it) => it.titulo,
    card: (it) => {
      const n = daysUntil(it.fecha);
      return `<div class="meta">🔔 ${fmtDate(it.fecha)} ${it.hora ? '· ' + fmtTime(it.hora) : ''}
          ${!it.hecho ? `<span class="badge ${n < 0 ? 'bad' : n === 0 ? 'warn' : ''}">${relDays(it.fecha)}</span>` : ''}
          ${it.repetir ? `<span class="badge info">🔁 ${esc(it.repetir)}</span>` : ''}</div>
        ${it.notas ? `<div class="notes">${esc(it.notas)}</div>` : ''}`;
    },
    extra: (it) => `${!it.hecho ? `<button class="btn small" data-act="recHecho" data-id="${it.id}">✔️ Hecho</button>` : ''}
      <button class="btn small" data-act="ics" data-id="${it.id}">📲 A mi calendario</button>`,
  },
  habitos: {
    label: 'Hábitos', icon: '🌱', one: 'hábito',
    fields: [
      ['nombre', 'Hábito', 'text', { req: true, ph: 'Caminar 30 min, tomar 2 L de agua…' }],
      ['momento', 'Momento del día', 'select', { opts: [['', 'Cualquier momento'], ['mañana', 'Mañana'], ['tarde', 'Tarde'], ['noche', 'Noche']] }],
      ['notas', 'Notas / por qué', 'textarea'],
    ],
    sort: (a, b) => a.nombre.localeCompare(b.nombre),
    title: (it) => it.nombre,
    card: (it) => {
      const log = it.log || {}; const days = [];
      for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(isoDate(d)); }
      return `<div class="meta">${it.momento ? esc(it.momento) + ' · ' : ''}🔥 Racha: ${streak(it)} día(s)</div>
        <div class="week">${days.map((d) => `<button class="day ${log[d] ? 'on' : ''}" data-act="habit" data-id="${it.id}" data-day="${d}">
          ${parseDate(d).toLocaleDateString('es-MX', { weekday: 'narrow' })}<b>${parseDate(d).getDate()}</b></button>`).join('')}</div>
        ${it.notas ? `<div class="notes">${esc(it.notas)}</div>` : ''}`;
    },
  },
  mediciones: {
    label: 'Mediciones', icon: '📈', one: 'medición',
    fields: [
      ['tipo', 'Tipo', 'select', { opts: Object.entries(MEDICION_TIPOS).map(([k, v]) => [k, `${v.label}${v.unit ? ' (' + v.unit + ')' : ''}`]) }],
      ['valor', 'Valor', 'text', { req: true, ph: 'Ej. 72.5 o 120/80', half: 1 }], ['fecha', 'Fecha', 'date', { half: 2 }],
      ['hora', 'Hora', 'time', { half: 1 }], ['nombre', 'Nombre (si es "Otro")', 'text', { half: 2 }],
      ['notas', 'Notas', 'text', { ph: 'En ayunas, después de ejercicio…' }],
    ],
    defaults: () => { const d = new Date(); return { tipo: 'peso', fecha: today(), hora: `${pad(d.getHours())}:${pad(d.getMinutes())}` }; },
    filters: [['todos', 'Todas'], ...Object.entries(MEDICION_TIPOS).map(([k, v]) => [k, v.label])],
    filter: (it, f) => f === 'todos' || it.tipo === f,
    sort: (a, b) => (b.fecha + (b.hora || '')).localeCompare(a.fecha + (a.hora || '')),
    title: (it) => `${it.tipo === 'otro' && it.nombre ? it.nombre : MEDICION_TIPOS[it.tipo]?.label || it.tipo}: ${it.valor} ${MEDICION_TIPOS[it.tipo]?.unit || ''}`,
    card: (it) => `<div class="meta">${fmtDate(it.fecha)} ${it.hora ? '· ' + fmtTime(it.hora) : ''}</div>${it.notas ? `<div class="notes">${esc(it.notas)}</div>` : ''}`,
    compact: true,
  },
  sintomas: {
    label: 'Síntomas', icon: '📝', one: 'síntoma',
    fields: [
      ['sintoma', 'Síntoma o malestar', 'text', { req: true, ph: 'Dolor de cabeza, mareo…' }],
      ['fecha', 'Fecha', 'date', { half: 1 }], ['hora', 'Hora', 'time', { half: 2 }],
      ['intensidad', 'Intensidad (1–10)', 'number', { min: 1, max: 10, half: 1 }], ['duracion', 'Duración', 'text', { half: 2, ph: '2 horas' }],
      ['detonante', 'Posible causa / qué estaba haciendo', 'text'],
      ['notas', 'Notas (qué tomé, cómo me sentí)', 'textarea'],
    ],
    defaults: () => ({ fecha: today(), intensidad: 5 }),
    sort: (a, b) => (b.fecha + (b.hora || '')).localeCompare(a.fecha + (a.hora || '')),
    title: (it) => it.sintoma,
    card: (it) => {
      const n = Number(it.intensidad) || 0;
      return `<div class="meta">${fmtDate(it.fecha)} ${it.hora ? '· ' + fmtTime(it.hora) : ''} <span class="badge ${n >= 7 ? 'bad' : n >= 4 ? 'warn' : 'ok'}">Intensidad ${n}/10</span></div>
        ${it.duracion ? `<div class="meta">⏱️ ${esc(it.duracion)}</div>` : ''}
        ${it.detonante ? `<div class="meta">🔎 ${esc(it.detonante)}</div>` : ''}
        ${it.notas ? `<div class="notes">${esc(it.notas)}</div>` : ''}`;
    },
  },
};

function streak(h) {
  const log = h.log || {}; let n = 0; const d = new Date();
  if (!log[isoDate(d)]) d.setDate(d.getDate() - 1); // la racha no se rompe si hoy aún no lo marcas
  while (log[isoDate(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ---------- Navegación ----------
const TABS = [['inicio', '🏠', 'Inicio'], ...Object.entries(SCHEMAS).map(([k, s]) => [k, s.icon, s.label]), ['perfil', '🪪', 'Mi perfil']];
const state = { tab: 'inicio', filter: {}, q: {} };

function renderTabs() {
  $('#tabs').innerHTML = TABS.map(([k, i, l]) => `<button class="tab ${state.tab === k ? 'active' : ''}" data-tab="${k}" role="tab">${i} ${l}</button>`).join('');
}
function go(tab) {
  state.tab = tab; location.hash = tab; renderTabs(); render();
  const el = $(`.tab[data-tab="${tab}"]`); if (el) el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  window.scrollTo({ top: 0 });
}
function render() {
  const t = state.tab; const main = $('#main');
  document.querySelectorAll('.fab').forEach((f) => f.remove());
  if (t === 'inicio') main.innerHTML = renderHome();
  else if (t === 'perfil') main.innerHTML = renderPerfil();
  else { main.innerHTML = renderList(t); addFab(t); }
}
function addFab(col) {
  const b = document.createElement('button'); b.className = 'fab'; b.textContent = '+'; b.title = 'Agregar';
  b.onclick = () => openForm(col); document.body.appendChild(b);
}

// ---------- Listas ----------
function renderList(col) {
  const s = SCHEMAS[col];
  const f = state.filter[col] ?? (s.filters ? s.filters[0][0] : null);
  const q = (state.q[col] || '').toLowerCase();
  let items = DB[col].filter((it) => !s.filter || s.filter(it, f));
  if (q) items = items.filter((it) => JSON.stringify(it).toLowerCase().includes(q) || doctorName(it.doctor).toLowerCase().includes(q));
  items.sort((a, b) => s.sort ? s.sort(a, b, f) : 0);

  let html = `<div class="section-head"><h2>${s.icon} ${s.label}</h2><button class="btn primary" data-act="new" data-col="${col}">+ Agregar ${s.one}</button></div>`;
  html += `<div class="toolbar"><input type="search" placeholder="Buscar…" value="${esc(state.q[col] || '')}" data-search="${col}">`;
  if (s.filters) {
    if (s.filters.length > 4) html += `<select data-filter-sel="${col}" style="flex:0 1 200px">${s.filters.map(([k, l]) => `<option value="${k}" ${k === f ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    else html += `<div class="seg">${s.filters.map(([k, l]) => `<button class="${k === f ? 'on' : ''}" data-filter="${col}" data-val="${k}">${l}</button>`).join('')}</div>`;
  }
  html += '</div>';
  if (col === 'mediciones' && f !== 'todos') html += chart(items, f);
  if (col === 'citas' && !DB.doctores.length) html += `<p class="note-box">💡 Primero registra a tus doctores en la pestaña <b>Doctores</b> para poder asignarlos a cada cita.</p><br>`;
  if (!items.length) html += `<div class="empty">No hay nada aquí todavía.<br><br><button class="btn primary" data-act="new" data-col="${col}">+ Agregar ${s.one}</button></div>`;
  else html += `<div class="grid">${items.map((it) => cardHTML(col, it)).join('')}</div>`;
  return html;
}
function cardHTML(col, it) {
  const s = SCHEMAS[col];
  const done = (col === 'recordatorios' && it.hecho) || (col === 'citas' && it.estado === 'cancelada');
  return `<article class="card ${done ? 'done' : ''}">
    <h3>${esc(s.title(it))}</h3>
    ${s.card(it)}
    <div class="actions">
      ${it.fileId ? `<button class="btn small" data-act="file" data-file="${it.fileId}">📎 ${esc(it.fileName || 'Ver archivo')}</button>` : ''}
      ${s.extra ? s.extra(it) : ''}
      <button class="btn small" data-act="edit" data-col="${col}" data-id="${it.id}">✏️ Editar</button>
      <button class="btn small danger" data-act="del" data-col="${col}" data-id="${it.id}">🗑️</button>
    </div></article>`;
}

function chart(items, tipo) {
  const pts = items.slice().reverse().map((it) => {
    const parts = String(it.valor).split('/').map((x) => parseFloat(x.replace(',', '.')));
    return { d: it.fecha, a: parts[0], b: parts[1] };
  }).filter((p) => !isNaN(p.a));
  if (pts.length < 2) return '';
  const W = 600, H = 160, P = 28;
  const vals = pts.flatMap((p) => [p.a, p.b].filter((v) => !isNaN(v)));
  let min = Math.min(...vals), max = Math.max(...vals); if (min === max) { min -= 1; max += 1; }
  const x = (i) => P + (i * (W - P * 2)) / (pts.length - 1);
  const y = (v) => H - P + 8 - ((v - min) / (max - min)) * (H - P * 2);
  const line = (k, color) => {
    const ps = pts.map((p, i) => [x(i), p[k]]).filter((q) => !isNaN(q[1]));
    if (ps.length < 2) return '';
    return `<polyline fill="none" stroke="${color}" stroke-width="2.5" points="${ps.map(([xx, v]) => `${xx},${y(v)}`).join(' ')}"/>` +
      ps.map(([xx, v]) => `<circle cx="${xx}" cy="${y(v)}" r="3.5" fill="${color}"><title>${v}</title></circle>`).join('');
  };
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfica de ${MEDICION_TIPOS[tipo].label}">
    <text x="6" y="16" font-size="12" fill="currentColor" opacity=".6">${max}</text>
    <text x="6" y="${H - 6}" font-size="12" fill="currentColor" opacity=".6">${min}</text>
    <text x="${W - 6}" y="16" font-size="12" text-anchor="end" fill="currentColor" opacity=".6">${fmtShort(pts[0].d)} → ${fmtShort(pts[pts.length - 1].d)}</text>
    ${line('a', '#0f766e')}${line('b', '#f59e0b')}</svg>`;
}

// ---------- Inicio ----------
function renderHome() {
  const t = today();
  const citas = DB.citas.filter((c) => c.fecha >= t && !['realizada', 'cancelada'].includes(c.estado)).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
  const est = DB.estudios.filter((e) => ['pendiente', 'agendado'].includes(e.estado)).sort((a, b) => (a.limite || a.fecha || '9999').localeCompare(b.limite || b.fecha || '9999'));
  const recs = DB.recordatorios.filter((r) => !r.hecho && r.fecha <= isoDate(new Date(Date.now() + 2 * 86400000))).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const meds = DB.medicamentos.filter((m) => m.activo);
  const resurtir = meds.filter((m) => m.resurtir && daysUntil(m.resurtir) <= 5);
  const nombre = DB.perfil.nombre ? `, ${esc(DB.perfil.nombre.split(' ')[0])}` : '';
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';

  let h = `<div class="section-head"><h2>${saludo}${nombre} 👋</h2><span class="meta">${fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
  <div class="stat-row">
    <div class="stat" data-go="citas"><b>${citas.length}</b><span>citas próximas</span></div>
    <div class="stat" data-go="estudios"><b>${est.length}</b><span>estudios pendientes</span></div>
    <div class="stat" data-go="medicamentos"><b>${meds.length}</b><span>medicamentos activos</span></div>
    <div class="stat" data-go="recordatorios"><b>${recs.length}</b><span>recordatorios</span></div>
  </div><div class="dash">`;

  h += `<div class="card"><h3>📅 Próximas citas <button class="btn small" data-act="new" data-col="citas">+</button></h3><ul>${citas.slice(0, 5).map((c) =>
    `<li><b>${esc(doctorName(c.doctor) || c.motivo || 'Cita')}</b> <span class="badge ${daysUntil(c.fecha) <= 1 ? 'warn' : ''}">${relDays(c.fecha)}</span>
    <small>${fmtDate(c.fecha)} ${fmtTime(c.hora)} ${c.lugar ? '· ' + esc(c.lugar) : ''}</small></li>`).join('') || '<li class="meta">Sin citas próximas</li>'}</ul></div>`;

  h += `<div class="card"><h3>🧪 Estudios por hacer <button class="btn small" data-act="new" data-col="estudios">+</button></h3><ul>${est.slice(0, 6).map((e) => {
    const late = e.limite && daysUntil(e.limite) < 0;
    return `<li><b>${esc(e.nombre)}</b> ${e.estado === 'agendado' ? '<span class="badge info">agendado</span>' : ''} ${late ? '<span class="badge bad">vencido</span>' : ''}
    <small>${doctorName(e.doctor) ? esc(doctorName(e.doctor)) + ' · ' : ''}${e.estado === 'agendado' && e.fecha ? 'el ' + fmtShort(e.fecha) : e.limite ? 'antes de ' + fmtShort(e.limite) : ''}${e.preparacion ? ' · ⚠️ ' + esc(e.preparacion) : ''}</small></li>`;
  }).join('') || '<li class="meta">¡Nada pendiente! 🎉</li>'}</ul></div>`;

  h += `<div class="card"><h3>🔔 Recordatorios</h3><ul>${recs.map((r) =>
    `<li><label class="check-item"><input type="checkbox" data-act="recHecho" data-id="${r.id}"> <span><b>${esc(r.titulo)}</b>
    <small>${relDays(r.fecha)} ${fmtTime(r.hora)}</small></span></label></li>`).join('') || '<li class="meta">Nada para hoy ni mañana</li>'}</ul></div>`;

  if (DB.habitos.length) h += `<div class="card"><h3>🌱 Hábitos de hoy</h3><ul>${DB.habitos.map((x) =>
    `<li><label class="check-item"><input type="checkbox" data-act="habit" data-id="${x.id}" data-day="${t}" ${(x.log || {})[t] ? 'checked' : ''}>
    <span><b>${esc(x.nombre)}</b><small>🔥 ${streak(x)} día(s) seguidos</small></span></label></li>`).join('')}</ul></div>`;

  h += `<div class="card"><h3>💊 Tomando actualmente</h3><ul>${meds.map((m) =>
    `<li><b>${esc(m.nombre)}</b> ${resurtir.includes(m) ? `<span class="badge warn">resurtir ${relDays(m.resurtir)}</span>` : ''}
    <small>${esc([m.dosis, m.frecuencia, m.horario].filter(Boolean).join(' · '))}</small></li>`).join('') || '<li class="meta">Sin medicamentos activos</li>'}</ul></div>`;

  h += `<div class="card"><h3>⚡ Registro rápido</h3><div class="actions">
    <button class="btn small" data-act="new" data-col="mediciones">📈 Medición</button>
    <button class="btn small" data-act="new" data-col="sintomas">📝 Síntoma</button>
    <button class="btn small" data-act="new" data-col="archivos">📁 Documento</button>
    <button class="btn small" data-act="new" data-col="recordatorios">🔔 Recordatorio</button></div></div>`;
  h += '</div>';

  if (!DB.doctores.length && !DB.citas.length) h += `<br><div class="note-box">👋 <b>Para empezar:</b> 1) llena <a href="#perfil" data-go="perfil">Mi perfil</a> (alergias, tipo de sangre, contacto de emergencia);
    2) registra a tus <a href="#doctores" data-go="doctores">doctores</a>; 3) agrega tus <a href="#citas" data-go="citas">citas</a> y <a href="#estudios" data-go="estudios">estudios</a>.
    <br><br>🔒 Tu información se guarda <b>sólo en este dispositivo</b>. Haz un respaldo de vez en cuando desde <b>Mi perfil → Respaldo</b>.</div>`;
  return h;
}

// ---------- Perfil ----------
const PERFIL_FIELDS = [
  ['nombre', 'Nombre completo', 'text'], ['nacimiento', 'Fecha de nacimiento', 'date', { half: 1 }], ['sangre', 'Tipo de sangre', 'select', { half: 2, opts: [['', '—'], ...['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((x) => [x, x])] }],
  ['estatura', 'Estatura (cm)', 'number', { half: 1 }], ['curp', 'CURP / ID', 'text', { half: 2 }],
  ['alergias', 'Alergias', 'textarea', { ph: 'Medicamentos, alimentos, látex…' }],
  ['condiciones', 'Enfermedades / condiciones crónicas', 'textarea'],
  ['cirugias', 'Cirugías y hospitalizaciones', 'textarea'],
  ['familiares', 'Antecedentes familiares', 'textarea', { ph: 'Diabetes (papá), hipertensión (mamá)…' }],
  ['vacunas', 'Vacunas', 'textarea', { ph: 'Influenza 2025, COVID refuerzo…' }],
  ['seguro', 'Seguro médico (aseguradora, póliza, teléfono)', 'textarea'],
  ['emergencia', 'Contacto de emergencia (nombre, parentesco, teléfono)', 'textarea'],
];
function renderPerfil() {
  const p = DB.perfil;
  const dl = PERFIL_FIELDS.filter(([k]) => p[k]).map(([k, l]) => `<dt>${esc(l.split(' (')[0])}</dt><dd>${esc(k === 'nacimiento' ? `${fmtDate(p[k])} (${edad(p[k])} años)` : p[k])}</dd>`).join('');
  return `<div class="section-head"><h2>🪪 Mi perfil médico</h2><button class="btn primary" data-act="editPerfil">✏️ Editar</button></div>
  <div class="profile-grid">
    <div class="card"><h3>Ficha médica</h3>${dl ? `<dl class="kv">${dl}</dl>` : '<p class="meta">Aún no llenas tu ficha. Es muy útil en emergencias y al llegar con un doctor nuevo.</p>'}</div>
    <div class="card"><h3>🖨️ Resumen para el doctor</h3><p class="meta">Imprime o guarda como PDF un resumen con tu ficha, medicamentos, estudios pendientes y últimas mediciones para llevarlo a consulta.</p>
      <div class="actions"><button class="btn" data-act="print">Generar resumen</button></div></div>
    <div class="card"><h3>💾 Respaldo</h3><p class="meta">Tus datos sólo viven en este navegador. Descarga un respaldo (incluye archivos) y guárdalo en tu Drive o correo. También sirve para pasar tus datos de la computadora al celular.</p>
      <div class="actions"><button class="btn" data-act="export">⬇️ Descargar respaldo</button><button class="btn" data-act="import">⬆️ Restaurar respaldo</button></div>
      <p class="meta">Último respaldo: ${DB.lastBackup ? new Date(DB.lastBackup).toLocaleString('es-MX') : 'nunca'}</p></div>
    <div class="card"><h3>🔔 Notificaciones</h3><p class="meta">Con la app abierta (o instalada) te avisa de recordatorios y citas. Para avisos garantizados usa el botón “📲 A mi calendario” en cada cita.</p>
      <div class="actions"><button class="btn" data-act="notif">${'Notification' in window && Notification.permission === 'granted' ? '✅ Activadas' : 'Activar notificaciones'}</button></div></div>
    <div class="card"><h3>📱 Instalar en el celular</h3><p class="meta"><b>iPhone:</b> abre en Safari → botón Compartir → “Agregar a inicio”.<br><b>Android:</b> en Chrome → menú ⋮ → “Instalar app” o “Agregar a pantalla principal”.</p></div>
    <div class="card"><h3>⚠️ Zona de peligro</h3><p class="meta">Borra todos los datos de este dispositivo.</p><div class="actions"><button class="btn danger" data-act="wipe">Borrar todo</button></div></div>
  </div>`;
}
const edad = (s) => { const b = parseDate(s), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };

// ---------- Formularios ----------
function fieldHTML([name, label, type, o = {}], val) {
  const id = 'f_' + name; const req = o.req ? 'required' : ''; const ph = o.ph ? `placeholder="${esc(o.ph)}"` : '';
  const v = val ?? '';
  let input;
  if (type === 'textarea') input = `<textarea id="${id}" name="${name}" ${ph} ${req}>${esc(v)}</textarea>`;
  else if (type === 'select' || type === 'doctor') {
    const opts = type === 'doctor' ? doctorOptions() : o.opts;
    input = `<select id="${id}" name="${name}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  } else if (type === 'check') return `<label class="check-item"><input type="checkbox" name="${name}" ${v ? 'checked' : ''}> ${esc(label)}</label>`;
  else if (type === 'file') input = `<input id="${id}" type="file" name="${name}" accept="image/*,application/pdf">${val ? `<span class="meta">Actual: ${esc(val)} (elige otro para reemplazarlo)</span>` : ''}`;
  else input = `<input id="${id}" type="${type}" name="${name}" value="${esc(v)}" ${ph} ${req} ${o.min != null ? `min="${o.min}" max="${o.max}"` : ''} ${type === 'number' ? 'step="any"' : ''}>`;
  return `<label class="f" for="${id}">${esc(label)}${input}</label>`;
}
function formBody(fields, item) {
  let html = ''; let i = 0;
  while (i < fields.length) {
    const f = fields[i];
    const val = f[2] === 'file' ? item.fileName : item[f[0]];
    if (f[3]?.half === 1 && fields[i + 1]?.[3]?.half === 2) {
      html += `<div class="row2">${fieldHTML(f, val)}${fieldHTML(fields[i + 1], item[fields[i + 1][0]])}</div>`; i += 2;
    } else { html += fieldHTML(f, val); i++; }
  }
  return html;
}
let dlgHandler = null;
function openDialog(title, body, onSave, saveLabel = 'Guardar') {
  $('#dlgTitle').textContent = title; $('#dlgBody').innerHTML = body; $('#dlgSave').textContent = saveLabel;
  dlgHandler = onSave; const d = $('#dlg'); d.showModal();
  const first = d.querySelector('input:not([type=file]),select,textarea'); if (first && window.innerWidth > 700) first.focus();
}
$('#dlgCancel').onclick = () => $('#dlg').close();
$('#dlgForm').onsubmit = async (e) => {
  e.preventDefault();
  if (dlgHandler) { const ok = await dlgHandler(new FormData(e.target), e.target); if (ok === false) return; }
  $('#dlg').close();
};

function openForm(col, id, preset = {}) {
  const s = SCHEMAS[col];
  const item = id ? DB[col].find((x) => x.id === id) : { ...(s.defaults ? s.defaults() : {}), ...preset };
  openDialog(`${id ? 'Editar' : 'Nueva(o)'} ${s.one}`, formBody(s.fields, item), async (fd, form) => {
    const it = id ? item : { id: uid(), creado: new Date().toISOString() };
    for (const [name, , type] of s.fields) {
      if (type === 'check') it[name] = form.elements[name].checked;
      else if (type === 'file') {
        const file = fd.get(name);
        if (file && file.size) {
          if (it.fileId) await idb.del(it.fileId);
          it.fileId = uid(); it.fileName = file.name;
          await idb.put(it.fileId, { name: file.name, type: file.type, blob: file });
        }
      } else it[name] = (fd.get(name) ?? '').toString().trim();
    }
    if (!id) DB[col].push(it);
    save(); render(); toast('Guardado ✔️');
  });
}
function editPerfil() {
  openDialog('Mi perfil médico', formBody(PERFIL_FIELDS, DB.perfil), (fd) => {
    PERFIL_FIELDS.forEach(([k]) => { DB.perfil[k] = (fd.get(k) || '').toString().trim(); });
    save(); render(); toast('Perfil guardado');
  });
}

// ---------- Acciones ----------
async function remove(col, id) {
  const it = DB[col].find((x) => x.id === id);
  if (!confirm(`¿Eliminar "${SCHEMAS[col].title(it)}"?`)) return;
  if (it.fileId) await idb.del(it.fileId).catch(() => {});
  DB[col] = DB[col].filter((x) => x.id !== id); save(); render(); toast('Eliminado');
}
function toggleHabit(id, day) {
  const h = DB.habitos.find((x) => x.id === id); h.log = h.log || {};
  if (h.log[day]) delete h.log[day]; else h.log[day] = true;
  save(); render();
}
function nextDate(s, rep) {
  const d = parseDate(s);
  if (rep === 'diario') d.setDate(d.getDate() + 1); else if (rep === 'semanal') d.setDate(d.getDate() + 7);
  else if (rep === 'mensual') d.setMonth(d.getMonth() + 1); else if (rep === 'anual') d.setFullYear(d.getFullYear() + 1);
  return isoDate(d);
}
function recHecho(id) {
  const r = DB.recordatorios.find((x) => x.id === id);
  if (r.repetir) { r.fecha = nextDate(r.fecha, r.repetir); delete r.notificado; toast(`Listo. Siguiente: ${fmtShort(r.fecha)}`); }
  else { r.hecho = true; toast('¡Hecho! ✔️'); }
  save(); render();
}
function ics(id) {
  const c = DB.citas.find((x) => x.id === id); const r = DB.recordatorios.find((x) => x.id === id);
  const it = c || r; const dt = it.fecha.replace(/-/g, ''); const hm = (it.hora || '09:00').replace(':', '') + '00';
  const title = c ? `Cita: ${doctorName(c.doctor) || c.motivo || 'médico'}` : r.titulo;
  const desc = c ? [c.motivo, c.preguntas && 'Preguntas: ' + c.preguntas].filter(Boolean).join('\\n') : (r.notas || '');
  const endH = new Date(2000, 0, 1, +hm.slice(0, 2) + 1, +hm.slice(2, 4));
  const rrule = r && r.repetir ? `RRULE:FREQ=${{ diario: 'DAILY', semanal: 'WEEKLY', mensual: 'MONTHLY', anual: 'YEARLY' }[r.repetir]}\r\n` : '';
  const clean = (s) => String(s || '').replace(/[,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const alarms = c ? 'BEGIN:VALARM\r\nTRIGGER:-P1D\r\nACTION:DISPLAY\r\nDESCRIPTION:Cita mañana\r\nEND:VALARM\r\nBEGIN:VALARM\r\nTRIGGER:-PT2H\r\nACTION:DISPLAY\r\nDESCRIPTION:Cita en 2 horas\r\nEND:VALARM\r\n'
    : 'BEGIN:VALARM\r\nTRIGGER:PT0M\r\nACTION:DISPLAY\r\nDESCRIPTION:Recordatorio\r\nEND:VALARM\r\n';
  const body = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Mi Historial Medico//ES\r\nBEGIN:VEVENT\r\nUID:${it.id}@historial-medico\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z\r\n` +
    `DTSTART:${dt}T${hm}\r\nDTEND:${dt}T${pad(endH.getHours())}${pad(endH.getMinutes())}00\r\n${rrule}SUMMARY:${clean(title)}\r\n` +
    `${c && c.lugar ? `LOCATION:${clean(c.lugar)}\r\n` : ''}DESCRIPTION:${clean(desc)}\r\n${alarms}END:VEVENT\r\nEND:VCALENDAR\r\n`;
  download(`${title.replace(/[^\w\sáéíóúñ-]/gi, '').trim() || 'evento'}.ics`, body, 'text/calendar');
  toast('Abre el archivo para agregarlo a tu calendario');
}

async function exportData() {
  const files = await idb.all(); const out = {};
  for (const [k, f] of Object.entries(files)) {
    out[k] = { name: f.name, type: f.type, data: await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f.blob); }) };
  }
  DB.lastBackup = Date.now(); save();
  download(`historial-medico-respaldo-${today()}.json`, JSON.stringify({ app: 'historial-medico', version: 1, data: DB, files: out }), 'application/json');
  render(); toast('Respaldo descargado');
}
function importData() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    try {
      const j = JSON.parse(await inp.files[0].text());
      if (j.app !== 'historial-medico') throw new Error('Archivo no válido');
      if (!confirm('Esto reemplazará los datos actuales de este dispositivo con los del respaldo. ¿Continuar?')) return;
      DB = j.data; COLLECTIONS.forEach((c) => { if (!Array.isArray(DB[c])) DB[c] = []; }); DB.perfil = DB.perfil || {};
      for (const [k, f] of Object.entries(j.files || {})) {
        const blob = await (await fetch(f.data)).blob(); await idb.put(k, { name: f.name, type: f.type, blob });
      }
      save(); render(); toast('Respaldo restaurado ✔️');
    } catch (e) { alert('No se pudo restaurar: ' + e.message); }
  };
  inp.click();
}

function printSummary() {
  const p = DB.perfil; const t = today();
  const row = (cells) => `<tr>${cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`;
  const meds = DB.medicamentos.filter((m) => m.activo);
  const est = DB.estudios.filter((e) => ['pendiente', 'agendado'].includes(e.estado));
  const lastMeas = {}; DB.mediciones.slice().sort((a, b) => (b.fecha + (b.hora || '')).localeCompare(a.fecha + (a.hora || ''))).forEach((m) => { const k = m.tipo === 'otro' ? m.nombre : m.tipo; if (!lastMeas[k]) lastMeas[k] = m; });
  const sint = DB.sintomas.filter((s) => daysUntil(s.fecha) >= -60).sort((a, b) => b.fecha.localeCompare(a.fecha));
  $('#printArea').innerHTML = `<h1>Resumen médico — ${esc(p.nombre || '')}</h1><p>Generado el ${fmtDate(t)}</p>
    <h2>Datos generales</h2><table>${PERFIL_FIELDS.filter(([k]) => p[k]).map(([k, l]) => row([l, k === 'nacimiento' ? `${fmtDate(p[k])} (${edad(p[k])} años)` : p[k]])).join('') || row(['Sin datos'])}</table>
    <h2>Medicamentos actuales</h2><table>${meds.length ? row(['Medicamento', 'Dosis', 'Frecuencia', 'Recetó', 'Para']) + meds.map((m) => row([m.nombre, m.dosis, m.frecuencia, doctorName(m.doctor), m.para])).join('') : row(['Ninguno'])}</table>
    <h2>Mis doctores</h2><table>${DB.doctores.map((d) => row([d.nombre, d.especialidad, d.telefono])).join('') || row(['—'])}</table>
    <h2>Estudios pendientes</h2><table>${est.map((e) => row([e.nombre, doctorName(e.doctor), e.limite ? 'antes de ' + fmtDate(e.limite) : ''])).join('') || row(['Ninguno'])}</table>
    <h2>Últimas mediciones</h2><table>${Object.values(lastMeas).map((m) => row([m.tipo === 'otro' ? m.nombre : MEDICION_TIPOS[m.tipo]?.label, `${m.valor} ${MEDICION_TIPOS[m.tipo]?.unit || ''}`, fmtDate(m.fecha)])).join('') || row(['—'])}</table>
    <h2>Síntomas (últimos 60 días)</h2><table>${sint.map((s) => row([fmtDate(s.fecha), s.sintoma, `${s.intensidad}/10`, s.notas])).join('') || row(['Ninguno'])}</table>`;
  window.print();
}

async function enableNotif() {
  if (!('Notification' in window)) return alert('Este navegador no soporta notificaciones. En iPhone primero instala la app en tu pantalla de inicio.');
  const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Notificaciones activadas' : 'Permiso denegado'); render();
}
function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (navigator.serviceWorker?.controller) navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, icon: 'icon-192.png' }));
  else new Notification(title, { body, icon: 'icon-192.png' });
}
function checkDue() {
  const now = new Date(); const t = today(); const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`; let changed = false;
  DB.recordatorios.forEach((r) => {
    if (!r.hecho && !r.notificado && (r.fecha < t || (r.fecha === t && (r.hora || '09:00') <= hm))) { notify('🔔 ' + r.titulo, r.notas || 'Recordatorio'); r.notificado = true; changed = true; }
  });
  DB.citas.forEach((c) => {
    if (['realizada', 'cancelada'].includes(c.estado) || c.avisada === c.fecha) return;
    const d = daysUntil(c.fecha);
    if (d === 1 || (d === 0 && (c.hora || '23:59') >= hm)) { notify('📅 Cita ' + relDays(c.fecha), `${doctorName(c.doctor) || c.motivo || ''} ${fmtTime(c.hora)}`); c.avisada = c.fecha; changed = true; }
  });
  if (changed) save();
}

// Delegación de eventos
document.addEventListener('click', (e) => {
  const tab = e.target.closest('[data-tab]'); if (tab) return go(tab.dataset.tab);
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); return go(g.dataset.go); }
  const fb = e.target.closest('[data-filter]'); if (fb) { state.filter[fb.dataset.filter] = fb.dataset.val; return render(); }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const { act, col, id } = b.dataset;
  if (act === 'new') openForm(col);
  else if (act === 'edit') openForm(col, id);
  else if (act === 'del') remove(col, id);
  else if (act === 'file') openFile(b.dataset.file);
  else if (act === 'habit') toggleHabit(id, b.dataset.day);
  else if (act === 'recHecho') recHecho(id);
  else if (act === 'ics') ics(id);
  else if (act === 'citaHecha') { DB.citas.find((x) => x.id === id).estado = 'realizada'; save(); render(); toast('Cita marcada como realizada. ¿Agregas notas? Usa Editar.'); }
  else if (act === 'citaDoctor') openForm('citas', null, { doctor: id });
  else if (act === 'estAgendar') { const es = DB.estudios.find((x) => x.id === id); openForm('estudios', id); setTimeout(() => { $('#f_estado').value = 'agendado'; $('#f_fecha').focus(); }, 50); void es; }
  else if (act === 'editPerfil') editPerfil();
  else if (act === 'export') exportData();
  else if (act === 'import') importData();
  else if (act === 'print') printSummary();
  else if (act === 'notif') enableNotif();
  else if (act === 'wipe') {
    if (confirm('¿Seguro? Se borrarán TODOS tus datos de este dispositivo.') && prompt('Escribe BORRAR para confirmar') === 'BORRAR') {
      localStorage.removeItem(KEY); indexedDB.deleteDatabase('historial-medico-files'); DB = load(); render(); toast('Datos borrados');
    }
  }
});
document.addEventListener('input', (e) => {
  const s = e.target.dataset.search;
  if (s) { state.q[s] = e.target.value; const pos = e.target.selectionStart; render(); const el = $(`[data-search="${s}"]`); el.focus(); el.setSelectionRange(pos, pos); }
});
document.addEventListener('change', (e) => { const s = e.target.dataset.filterSel; if (s) { state.filter[s] = e.target.value; render(); } });
$('#btnPrint').onclick = printSummary;
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== state.tab && TABS.some((t) => t[0] === h)) go(h); });

// Arranque
const h0 = location.hash.slice(1); if (TABS.some((t) => t[0] === h0)) state.tab = h0;
renderTabs(); render();
checkDue(); setInterval(checkDue, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); checkDue(); } });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage?.persist) navigator.storage.persist();
