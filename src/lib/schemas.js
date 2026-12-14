// What each section stores (form fields) and how its records are shown.
import { db, doctorOf, doctorName, patchItem, toast, openSheet } from './db.svelte.js';
import { extractForEstudio } from './extract.js';
import { todayStr, nowTime, daysTo, rel, dateLong, dateMed, dateShort, time12, monthLabel, addDays, parseD, fmtDate } from './format.js';

export const COLORS = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--c7)'];
export const tintOf = (doctorId) => {
  const d = doctorOf(doctorId);
  return d ? COLORS[d.color ?? 0] : 'var(--muted)';
};

const CITA_ACTIVA = (c) => c.estado !== 'realizada' && c.estado !== 'cancelada';
// Estudios are either agendado or hecho; old 'pendiente' counts as agendado and 'entregado' as hecho.
const EST_PEND = (e) => e.estado !== 'realizado' && e.estado !== 'entregado';
const dt = (it) => (it.fecha || '9999') + (it.hora || '');
const join = (...xs) => xs.filter(Boolean).join(' · ');

export const ESPECIALIDADES = [
  'Medicina general', 'Medicina interna', 'Cardiología', 'Endocrinología', 'Gastroenterología', 'Neumología',
  'Nefrología', 'Neurología', 'Psiquiatría', 'Psicología', 'Dermatología', 'Oftalmología', 'Otorrinolaringología',
  'Ginecología', 'Urología', 'Traumatología y ortopedia', 'Reumatología', 'Oncología', 'Hematología',
  'Alergología', 'Infectología', 'Geriatría', 'Pediatría', 'Cirugía general', 'Nutrición', 'Fisioterapia',
  'Odontología', 'Medicina del deporte'
];
// A doctor's offices, one per line of "direccion".
export const dirsOf = (d) => (d?.direccion || '').split('\n').map((x) => x.trim()).filter(Boolean);
export const LUGARES_REMOTOS = ['Videollamada', 'Llamada'];
export const lugaresDe = (doctorId) => [...dirsOf(db.doctores.find((d) => d.id === doctorId)), ...LUGARES_REMOTOS];
export const primerLugar = (doctorId) => dirsOf(db.doctores.find((d) => d.id === doctorId))[0] || '';
export const esDireccion = (l) => !!l && !LUGARES_REMOTOS.includes(l);
export const celOf = (d) => d?.celular || d?.whatsapp || d?.telefono || '';
export const telHref = (d) => `tel:${celOf(d).replace(/[^\d+]/g, '')}`;
export const waHref = (d) => {
  const n = celOf(d).replace(/\D/g, '');
  return `https://wa.me/${(n.length === 10 ? '52' : '') + n}`;
};
export const stars = (n) => `${n} de 5`;

export const MEDICIONES = {
  peso: { label: 'Peso', unit: 'kg', icon: 'scale' },
  presion: { label: 'Presión arterial', unit: 'mmHg', icon: 'gauge', ph: '120/80' },
  glucosa: { label: 'Glucosa', unit: 'mg/dL', icon: 'droplet' },
  pulso: { label: 'Frecuencia cardiaca', unit: 'lpm', icon: 'heart' },
  temperatura: { label: 'Temperatura', unit: '°C', icon: 'thermometer' },
  oxigeno: { label: 'Oxigenación', unit: '%', icon: 'wind' },
  colesterol: { label: 'Colesterol', unit: 'mg/dL', icon: 'flask' },
  otro: { label: 'Otro', unit: '', icon: 'ruler' }
};
export const medLabel = (m) => (m.tipo === 'otro' && m.nombre ? m.nombre : MEDICIONES[m.tipo]?.label || m.tipo);

const ESTADO_CITA = { pendiente: ['Confirmada', 'info'], confirmada: ['Confirmada', 'info'], realizada: ['Realizada', 'good'], cancelada: ['Cancelada', 'bad'] };
const ESTADO_EST = { pendiente: ['Agendado', 'info'], agendado: ['Agendado', 'info'], realizado: ['Hecho', 'good'], entregado: ['Hecho', 'good'] };
const DOC_ESTUDIO = ['analisis', 'imagen', 'informe'];
const docFecha = (a) => (a._kind === 'medicamentos' ? a.inicio : a.fecha) || '';
// Medicinas: "hora de inicio" + "repetir cada N horas".
const CADA_OPTS = [['', 'Sin repetir'], ['4', 'Cada 4 horas'], ['6', 'Cada 6 horas'], ['8', 'Cada 8 horas'], ['12', 'Cada 12 horas'], ['24', 'Cada 24 horas'], ['48', 'Cada 48 horas'], ['72', 'Cada 72 horas']];
export const cadaLabel = (c) => (c ? CADA_OPTS.find(([k]) => k === String(c))?.[1] || `Cada ${c} horas` : '');
// The day's doses, starting at the first time (only when it repeats more than once a day).
export const horasDe = (m) => {
  if (!m.hora || !(+m.cada > 0) || +m.cada >= 24) return [];
  const [h, mi] = m.hora.split(':').map(Number);
  return Array.from({ length: Math.floor(24 / m.cada) }, (_, i) => `${String((h + i * m.cada) % 24).padStart(2, '0')}:${String(mi).padStart(2, '0')}`);
};
export const tomaText = (m) =>
  m.hora || m.cada ? join(cadaLabel(m.cada), m.hora && (m.cada ? `desde ${time12(m.hora)}` : time12(m.hora))) : join(m.frecuencia, m.horario);
// Lab values: common analytes with their usual unit (any other name can be typed).
export const ANALITOS = [
  ['Glucosa', 'mg/dL'], ['Hemoglobina glucosilada (HbA1c)', '%'], ['Colesterol total', 'mg/dL'], ['Colesterol HDL', 'mg/dL'],
  ['Colesterol LDL', 'mg/dL'], ['Triglicéridos', 'mg/dL'], ['Hemoglobina', 'g/dL'], ['Hematocrito', '%'], ['Leucocitos', 'mil/µL'],
  ['Plaquetas', 'mil/µL'], ['Creatinina', 'mg/dL'], ['Urea', 'mg/dL'], ['Ácido úrico', 'mg/dL'], ['TGO (AST)', 'U/L'], ['TGP (ALT)', 'U/L'],
  ['TSH', 'µUI/mL'], ['T4 libre', 'ng/dL'], ['Vitamina D', 'ng/mL'], ['Vitamina B12', 'pg/mL'], ['Ferritina', 'ng/mL'], ['PSA', 'ng/mL']
];
export const unidadDe = (n) => ANALITOS.find(([a]) => a.toLowerCase() === (n || '').trim().toLowerCase())?.[1] || '';
export const valoresText = (vs) => (vs || []).map((x) => `${x.n}: ${x.v}${x.u ? ` ${x.u}` : ''}`).join('\n');

// Money
export const money = (n) => (n !== '' && n != null && Number.isFinite(+n) ? `$${(+n).toLocaleString('es-MX', { maximumFractionDigits: 2 })}` : '');
const num = (x) => (x === '' || x == null ? '' : String(x).replace(/[$,\s]/g, ''));
export const CAT_GASTO = { consulta: ['citas', 'Consulta'], estudio: ['flask', 'Estudio'], medicina: ['medicamentos', 'Medicina'], otro: ['wallet', 'Otro'] };
/** Every health expense: gastos, plus the cost written on citas and estudios already done (future ones aren't spent yet). */
export function allGastos() {
  const out = [];
  for (const g of db.gastos) out.push({ kind: 'gastos', it: g, fecha: g.fecha || '', cat: g.categoria || 'otro', monto: +g.monto || 0, title: g.concepto, doctor: g.doctor });
  for (const c of db.citas) if (+c.costo > 0 && c.estado !== 'cancelada' && (c.fecha || '') <= todayStr()) out.push({ kind: 'citas', it: c, fecha: c.fecha || '', cat: 'consulta', monto: +c.costo, title: `Consulta${doctorOf(c.doctor) ? ` · ${doctorName(c.doctor)}` : c.motivo ? ` · ${c.motivo}` : ''}`, doctor: c.doctor });
  for (const e of db.estudios) if (+e.costo > 0 && (!EST_PEND(e) || (e.fecha || '') <= todayStr())) out.push({ kind: 'estudios', it: e, fecha: e.fecha || '', cat: 'estudio', monto: +e.costo, title: e.nombre, doctor: e.doctor });
  return out.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

const TIPO_DOC = { analisis: ['flask', 'Análisis'], receta: ['receta', 'Receta'], imagen: ['scan', 'Imagen'], informe: ['file-text', 'Informe'], factura: ['receipt', 'Factura'], otro: ['clip', 'Otro'] };

export function nextDate(s, rep) {
  const d = parseD(s);
  if (rep === 'diario') d.setDate(d.getDate() + 1);
  else if (rep === 'semanal') d.setDate(d.getDate() + 7);
  else if (rep === 'mensual') d.setMonth(d.getMonth() + 1);
  else if (rep === 'anual') d.setFullYear(d.getFullYear() + 1);
  return fmtDate(d);
}
export function completeReminder(r) {
  if (r.repetir) {
    patchItem('recordatorios', r.id, { fecha: nextDate(r.fecha, r.repetir) });
    toast(`Listo · siguiente: ${dateShort(nextDate(r.fecha, r.repetir))}`);
  } else {
    patchItem('recordatorios', r.id, { hecho: true });
    toast('¡Hecho!', { label: 'Deshacer', run: () => patchItem('recordatorios', r.id, { hecho: false }) });
  }
}

export function streak(h) {
  const log = h.log || {};
  let d = todayStr();
  if (!log[d]) d = addDays(d, -1); // today not marked yet doesn't break the streak
  let n = 0;
  while (log[d]) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/* Field: { k, label, type, req, half, ph, opts, hint }
   types: text, textarea, date, time, number, select, seg, doctor, check, file, tel, email, color, range */
export const SCHEMAS = {
  citas: {
    label: 'Citas', one: 'cita', new: 'Nueva cita', icon: 'citas',
    fields: [
      { k: 'doctor', label: 'Doctor', type: 'doctor' },
      { k: 'fecha', label: 'Fecha', type: 'date', req: true, half: 1 },
      { k: 'hora', label: 'Hora', type: 'time', half: 2 },
      { k: 'motivo', label: 'Motivo', type: 'text', ph: 'Revisión, seguimiento, resultados…' },
      { k: 'lugar', label: 'Lugar', type: 'pick', opts: (v) => lugaresDe(v.doctor), follows: 'doctor', followDefault: (v) => primerLugar(v.doctor), otherLabel: 'Otro lugar…', ph: 'Hospital, laboratorio…' },
      { k: 'preguntas', label: 'Preguntas para el doctor', type: 'textarea', ph: 'Lo que no quiero olvidar preguntar' },
      { k: 'notas', label: 'Indicaciones / lo que me dijo', type: 'textarea', ph: 'Diagnóstico, cambios de tratamiento, próximos pasos' },
      { k: 'costo', label: 'Costo', type: 'number', ph: '$', half: 1 },
      { k: 'pagado', label: 'Pagado', type: 'check', half: 2 }
    ],
    defaults: () => ({ fecha: todayStr(), estado: 'confirmada' }),
    load: (c) => ({ ...c, lugar: c.lugar ?? (c.id ? '' : primerLugar(c.doctor)) }),
    // Citas are always confirmed; only "Ya fui" or "Cancelar" change that.
    beforeSave: (v) => { if (!v.estado || v.estado === 'pendiente') v.estado = 'confirmada'; v.costo = num(v.costo); },
    filters: [
      { id: 'prox', label: 'Próximas', fn: (c) => CITA_ACTIVA(c) && c.fecha >= todayStr() },
      { id: 'pasadas', label: 'Pasadas', fn: (c) => !CITA_ACTIVA(c) || c.fecha < todayStr() },
      { id: 'todas', label: 'Todas', fn: () => true }
    ],
    sort: (a, b, f) => (f === 'prox' ? 1 : -1) * dt(a).localeCompare(dt(b)),
    group: (c) => monthLabel(c.fecha),
    title: (c) => doctorName(c.doctor) || c.motivo || 'Cita',
    row: (c) => {
      const [st, tone] = ESTADO_CITA[c.estado] || ['', ''];
      const late = CITA_ACTIVA(c) && c.fecha < todayStr();
      return {
        date: c.fecha, tint: tintOf(c.doctor),
        title: doctorName(c.doctor) || c.motivo || 'Cita',
        sub: join(time12(c.hora), doctorName(c.doctor) ? c.motivo : '', c.lugar),
        side: CITA_ACTIVA(c) && !late ? rel(c.fecha) : '',
        badge: late ? ['¿Se realizó?', 'warn'] : !CITA_ACTIVA(c) ? [st, tone] : null,
        done: c.estado === 'cancelada'
      };
    },
    detail: (c) => [
      ['Fecha', join(dateLong(c.fecha), time12(c.hora))],
      ['Doctor', join(doctorName(c.doctor), doctorOf(c.doctor)?.especialidad)],
      ['Motivo', c.motivo], ['Lugar', c.lugar],
      ['Estado', !CITA_ACTIVA(c) && ESTADO_CITA[c.estado]?.[0]],
      ['Preguntas', c.preguntas], ['Indicaciones', c.notas],
      ['Costo', c.costo ? `$${Number(c.costo).toLocaleString('es-MX')}${c.pagado ? ' · pagado' : ' · pendiente de pago'}` : '']
    ],
    actions: (c) => {
      const doc = doctorOf(c.doctor);
      return [
        CITA_ACTIVA(c) && { icon: 'check', label: 'Ya fui', run: () => { patchItem('citas', c.id, { estado: 'realizada' }); toast('Anota lo que te dijo el doctor en "Editar"'); } },
        celOf(doc) && { icon: 'phone', label: 'Llamar', href: telHref(doc) },
        celOf(doc) && c.lugar === 'Videollamada' && { icon: 'chat', label: 'WhatsApp', href: waHref(doc) },
        esDireccion(c.lugar) && { icon: 'map', label: 'Cómo llegar', href: `https://maps.google.com/?q=${encodeURIComponent(c.lugar)}` },
        CITA_ACTIVA(c) && { icon: 'x', label: 'Cancelar cita', run: () => { patchItem('citas', c.id, { estado: 'cancelada' }); toast('Cita cancelada', { label: 'Deshacer', run: () => patchItem('citas', c.id, { estado: 'confirmada' }) }); } },
        c.estado === 'cancelada' && { icon: 'check', label: 'Reactivar', run: () => patchItem('citas', c.id, { estado: 'confirmada' }) },
        !CITA_ACTIVA(c) && { icon: 'plus', label: 'Agendar seguimiento', run: () => openSheet('citas', null, { preset: { doctor: c.doctor } }) }
      ];
    }
  },

  doctores: {
    label: 'Doctores', one: 'doctor', new: 'Nuevo doctor', icon: 'doctores',
    fields: [
      { k: 'titulo', label: 'Título', type: 'select', half: 1, narrow: true, opts: [['Dr.', 'Dr.'], ['Dra.', 'Dra.'], ['', '—']] },
      { k: 'nombre', label: 'Nombre', type: 'text', req: true, half: 2, ph: 'Ana López' },
      { k: 'especialidad', label: 'Especialidad', type: 'pick', opts: ESPECIALIDADES, ph: 'Escribe la especialidad' },
      { k: 'rating', label: 'Calificación', type: 'stars' },
      { k: 'color', label: 'Color (para reconocer sus citas)', type: 'color' },
      { k: 'celular', label: 'Celular', type: 'tel', half: 1, ph: '55 1234 5678' },
      { k: 'email', label: 'Correo', type: 'email', half: 2 },
      { k: 'direccion', label: 'Consultorios', type: 'textarea', ph: 'Una dirección por renglón', hint: 'Si atiende en varios lugares, escribe cada dirección en su propio renglón.' },
      { k: 'horario', label: 'Horario de atención', type: 'text', ph: 'L–V 9 a 14 h' },
      { k: 'notas', label: 'Notas', type: 'textarea' }
    ],
    defaults: () => ({ color: db.doctores.length % 8, titulo: 'Dr.' }),
    // Older records had separate teléfono and WhatsApp fields: fold them into one celular.
    // The name is stored with its title ("Dra. Ana López"); the form splits it into the dropdown and the name.
    load: (d) => {
      const m = /^(dra?)\.?\s+/i.exec(d.nombre || '');
      return { ...d, celular: celOf(d), titulo: m ? (m[1].toLowerCase() === 'dra' ? 'Dra.' : 'Dr.') : d.id ? '' : d.titulo ?? 'Dr.', nombre: m ? d.nombre.slice(m[0].length) : d.nombre };
    },
    beforeSave: (v) => {
      v.telefono = v.whatsapp = undefined;
      const base = (v.nombre || '').trim().replace(/^dra?\.?\s+/i, '');
      v.nombre = base ? [v.titulo, base].filter(Boolean).join(' ') : '';
      v.titulo = undefined;
    },
    sort: (a, b) => a.nombre.localeCompare(b.nombre),
    title: (d) => d.nombre,
    row: (d) => {
      const next = db.citas.filter((c) => c.doctor === d.id && CITA_ACTIVA(c) && c.fecha >= todayStr()).sort((a, b) => dt(a).localeCompare(dt(b)))[0];
      const pend = db.estudios.filter((e) => e.doctor === d.id && EST_PEND(e)).length;
      return {
        initials: d.nombre.replace(/^(dra?\.?\s+)/i, '').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase(),
        tint: COLORS[d.color ?? 0],
        title: d.nombre,
        rating: d.rating || 0,
        sub: join(d.especialidad, pend && `${pend} estudio${pend > 1 ? 's' : ''} pendiente${pend > 1 ? 's' : ''}`),
        side: next ? dateShort(next.fecha) : '',
        sideSub: next ? 'próxima cita' : 'sin cita'
      };
    },
    detail: (d) => [
      ['Especialidad', d.especialidad], ['Calificación', d.rating && stars(d.rating)], ['Celular', celOf(d)], ['Correo', d.email],
      [dirsOf(d).length > 1 ? 'Consultorios' : 'Consultorio', d.direccion], ['Horario', d.horario], ['Notas', d.notas]
    ],
    actions: (d) => [
      { icon: 'plus', label: 'Agendar cita', run: () => openSheet('citas', null, { preset: { doctor: d.id } }) },
      celOf(d) && { icon: 'phone', label: 'Llamar', href: telHref(d) },
      celOf(d) && { icon: 'chat', label: 'WhatsApp', href: waHref(d) },
      d.email && { icon: 'mail', label: 'Correo', href: `mailto:${d.email}` },
      ...dirsOf(d).map((a, i, all) => ({ icon: 'map', label: all.length > 1 ? `Cómo llegar ${i + 1}` : 'Cómo llegar', href: `https://maps.google.com/?q=${encodeURIComponent(a)}` })),
      { icon: 'flask', label: 'Agregar estudio', run: () => openSheet('estudios', null, { preset: { doctor: d.id } }) }
    ]
  },

  estudios: {
    label: 'Estudios', one: 'estudio', new: 'Nuevo estudio', icon: 'estudios',
    fields: [
      { k: 'nombre', label: 'Estudio', type: 'text', req: true, ph: 'Química sanguínea, ultrasonido…' },
      { k: 'doctor', label: 'Lo pidió', type: 'doctor' },
      { k: 'estado', label: 'Estado', type: 'seg', opts: [['agendado', 'Agendado'], ['realizado', 'Hecho']] },
      { k: 'fecha', label: 'Fecha', type: 'date', half: 1 },
      { k: 'hora', label: 'Hora', type: 'time', half: 2 },
      { k: 'preparacion', label: 'Preparación', type: 'text', ph: 'Ayuno de 8 h, vejiga llena…' },
      { k: 'file', label: 'Resultado (PDF o foto)', type: 'file' },
      { k: 'valores', label: 'Valores del resultado', type: 'valores', extract: true },
      { k: 'resultados', label: 'Notas del resultado', type: 'textarea' },
      { k: 'costo', label: 'Costo', type: 'number', ph: '$', numeric: true }
    ],
    defaults: () => ({ estado: 'agendado' }),
    load: (e) => ({ ...e, estado: EST_PEND(e) ? 'agendado' : 'realizado', valores: (e.valores || []).map((x) => ({ ...x })) }),
    beforeSave: (v) => {
      v.costo = num(v.costo);
      v.valores = (v.valores || []).map((x) => ({ n: (x.n || '').trim(), v: String(x.v ?? '').trim().replace(',', '.'), u: (x.u || '').trim() || unidadDe(x.n), r: (x.r || '').trim() || undefined })).filter((x) => x.n && x.v);
    },
    filters: [
      { id: 'pend', label: 'Agendados', fn: EST_PEND },
      { id: 'hechos', label: 'Hechos', fn: (e) => !EST_PEND(e) },
      { id: 'todos', label: 'Todos', fn: () => true },
      { id: 'valores', label: 'Valores', fn: () => false, view: 'valores' }
    ],
    sort: (a, b, f) => (EST_PEND(a) - EST_PEND(b)) * (f === 'todos' ? -1 : 0) || (EST_PEND(a) ? (a.fecha || '9999').localeCompare(b.fecha || '9999') : (b.fecha || '').localeCompare(a.fecha || '')),
    title: (e) => e.nombre,
    row: (e) => {
      const late = EST_PEND(e) && e.fecha && daysTo(e.fecha) < 0;
      const [st, tone] = ESTADO_EST[e.estado] || ['', ''];
      return {
        icon: 'estudios', tint: tintOf(e.doctor),
        title: e.nombre,
        sub: join(doctorName(e.doctor), EST_PEND(e) && e.fecha ? `${dateMed(e.fecha)} ${time12(e.hora)}`.trim() : e.fecha ? dateShort(e.fecha) : '', EST_PEND(e) && e.preparacion && `Prep.: ${e.preparacion}`),
        badge: late ? ['¿Ya te lo hiciste?', 'warn'] : [st, tone],
        clip: !!e.fileId
      };
    },
    detail: (e) => [
      ['Pedido por', doctorName(e.doctor)], ['Estado', ESTADO_EST[e.estado]?.[0]],
      ['Fecha', join(dateLong(e.fecha), time12(e.hora))],
      ['Preparación', e.preparacion], ['Valores', valoresText(e.valores)], ['Resultados', e.resultados], ['Costo', money(e.costo)]
    ],
    actions: (e) => [
      EST_PEND(e) && !e.fecha && { icon: 'calendar', label: 'Poner fecha', run: () => openSheet('estudios', e) },
      EST_PEND(e) && { icon: 'check', label: 'Ya me lo hice', run: () => patchItem('estudios', e.id, { estado: 'realizado', fecha: e.fecha || todayStr() }) },
      !EST_PEND(e) && !e.fileId && { icon: 'file', label: 'Subir resultado', run: () => openSheet('estudios', e) },
      e.fileId && !e.valores?.length && { icon: 'flask', label: 'Leer valores del archivo', run: () => extractForEstudio(e) }
    ]
  },

  medicamentos: {
    label: 'Medicinas', one: 'medicamento', new: 'Nuevo medicamento', icon: 'medicamentos',
    fields: [
      { k: 'nombre', label: 'Medicamento', type: 'text', req: true, ph: 'Metformina' },
      { k: 'dosis', label: 'Dosis', type: 'text', ph: '500 mg · 1 tableta' },
      { k: 'hora', label: 'Hora de inicio', type: 'time', half: 1 },
      { k: 'cada', label: 'Repetir cada', type: 'select', half: 2, opts: CADA_OPTS },
      { k: 'doctor', label: 'Recetado por', type: 'doctor' },
      { k: 'inicio', label: 'Inicio', type: 'date', half: 1 },
      { k: 'fin', label: 'Termina', type: 'date', half: 2, hint: 'Vacío si es permanente' },
      { k: 'activo', label: 'Lo estoy tomando', type: 'check' },
      { k: 'notas', label: 'Indicaciones', type: 'textarea', ph: 'No mezclar con…, efectos secundarios' },
      { k: 'file', label: 'Foto o PDF de la receta', type: 'file' }
    ],
    defaults: () => ({ activo: true, inicio: todayStr(), cada: '' }),
    // Old records had free text "Cada 12 h"; take the hours from it when possible.
    load: (m) => ({ ...m, cada: m.cada ?? (/(\d+)\s*h/i.exec(m.frecuencia || '')?.[1] || '') }),
    filters: [
      { id: 'activos', label: 'Tomando', fn: (m) => m.activo && !(m.fin && m.fin < todayStr()) },
      { id: 'todos', label: 'Todos', fn: () => true }
    ],
    sort: (a, b) => (b.activo ? 1 : 0) - (a.activo ? 1 : 0) || a.nombre.localeCompare(b.nombre),
    title: (m) => m.nombre,
    row: (m) => {
      const ended = m.fin && m.fin < todayStr();
      return {
        icon: 'medicamentos', tint: tintOf(m.doctor),
        title: m.nombre,
        sub: join(m.dosis, tomaText(m)),
        badge: !m.activo || ended ? ['Suspendido', ''] : null,
        done: !m.activo || ended,
        clip: !!m.fileId
      };
    },
    detail: (m) => [
      ['Dosis', m.dosis], ['Hora de inicio', time12(m.hora)], ['Repetir', cadaLabel(m.cada) || (!m.hora && m.frecuencia)], ['Horarios', horasDe(m).map(time12).join(', ') || (!m.hora && m.horario)],
      ['Recetó', doctorName(m.doctor)], ['Gastado en compras', money(db.gastos.filter((g) => g.med === m.id).reduce((t, g) => t + (+g.monto || 0), 0) || '')], ['Desde', dateLong(m.inicio)], ['Hasta', m.fin ? dateLong(m.fin) : m.activo ? 'Permanente' : ''],
      ['Indicaciones', m.notas]
    ],
    // Preset for another medicina that comes in the same receta (same file, doctor and start).
    mismaReceta: (m) => ({ fileId: m.fileId, fileName: m.fileName, fileType: m.fileType, doctor: m.doctor, inicio: m.inicio }),
    actions: (m) => [
      { icon: 'wallet', label: 'Registrar compra', run: () => openSheet('gastos', null, { preset: { concepto: m.nombre, categoria: 'medicina', doctor: m.doctor, med: m.id } }) },
      m.fileId && { icon: 'plus', label: 'Otra de esta receta', run: () => openSheet('medicamentos', null, { preset: SCHEMAS.medicamentos.mismaReceta(m) }) },
      m.activo && { icon: 'x', label: 'Lo suspendí', run: () => patchItem('medicamentos', m.id, { activo: false, fin: m.fin || todayStr() }) },
      !m.activo && { icon: 'check', label: 'Lo volví a tomar', run: () => patchItem('medicamentos', m.id, { activo: true, fin: '' }) }
    ]
  },

  archivos: {
    label: 'Documentos', one: 'documento', new: 'Nuevo documento', icon: 'archivos',
    fields: [
      { k: 'file', label: 'Archivo (PDF o foto)', type: 'file' },
      { k: 'titulo', label: 'Título', type: 'text', req: true, ph: 'Biometría hemática, receta Dra. López…' },
      { k: 'tipo', label: 'Tipo', type: 'select', opts: Object.entries(TIPO_DOC).map(([k, [, l]]) => [k, l]) },
      { k: 'fecha', label: 'Fecha', type: 'date', half: 1 },
      { k: 'doctor', label: 'Doctor', type: 'doctor', half: 2 },
      { k: 'notas', label: 'Notas', type: 'textarea' }
    ],
    defaults: () => ({ fecha: todayStr(), tipo: 'analisis' }),
    // The list also shows the files attached to estudios (resultados) and medicamentos (recetas).
    items: () => [
      ...db.archivos,
      ...db.estudios.filter((e) => e.fileId).map((e) => ({ ...e, _kind: 'estudios' })),
      ...Object.values(db.medicamentos.reduce((g, m) => (m.fileId && (g[m.fileId] ||= []).push(m), g), {})).map((ms) => ({ ...ms[0], _kind: 'medicamentos', _meds: ms.map((m) => m.nombre) }))
    ],
    filters: [
      { id: 'todos', label: 'Todos', fn: () => true },
      { id: 'estudios', label: 'Estudios', fn: (a) => a._kind === 'estudios' || (!a._kind && DOC_ESTUDIO.includes(a.tipo)) },
      { id: 'recetas', label: 'Recetas', fn: (a) => a._kind === 'medicamentos' || (!a._kind && a.tipo === 'receta') }
    ],
    sort: (a, b) => docFecha(b).localeCompare(docFecha(a)),
    group: (a) => (docFecha(a) ? docFecha(a).slice(0, 4) : 'Sin fecha'),
    title: (a) => a.titulo,
    row: (a) =>
      a._kind === 'estudios' ? { icon: 'flask', tint: tintOf(a.doctor), title: a.nombre, sub: join('Resultado de estudio', dateShort(a.fecha), doctorName(a.doctor)), clip: true }
      : a._kind === 'medicamentos' ? { icon: 'receta', tint: tintOf(a.doctor), title: (a._meds || [a.nombre]).join(', '), sub: join('Receta médica', dateShort(a.inicio), doctorName(a.doctor)), clip: true }
      : {
          icon: TIPO_DOC[a.tipo]?.[0] || 'clip', tint: tintOf(a.doctor),
          title: a.titulo,
          sub: join(TIPO_DOC[a.tipo]?.[1], dateShort(a.fecha), doctorName(a.doctor)),
          clip: !!a.fileId
        },
    detail: (a) => [['Tipo', TIPO_DOC[a.tipo]?.[1]], ['Fecha', dateLong(a.fecha)], ['Doctor', doctorName(a.doctor)], ['Notas', a.notas]],
    actions: () => []
  },

  gastos: {
    label: 'Gastos', one: 'gasto', new: 'Nuevo gasto', icon: 'wallet',
    fields: [
      { k: 'concepto', label: 'Concepto', type: 'text', req: true, ph: 'Metformina, consulta, ultrasonido…' },
      { k: 'monto', label: 'Monto', type: 'number', req: true, ph: '$', numeric: true, half: 1 },
      { k: 'fecha', label: 'Fecha', type: 'date', half: 2 },
      { k: 'categoria', label: 'Tipo', type: 'seg', opts: Object.entries(CAT_GASTO).map(([k, [, l]]) => [k, l]) },
      { k: 'doctor', label: 'Doctor', type: 'doctor' },
      { k: 'notas', label: 'Notas', type: 'textarea', ph: 'Farmacia, factura, reembolso…' }
    ],
    defaults: () => ({ fecha: todayStr(), categoria: 'medicina' }),
    beforeSave: (v) => { v.monto = num(v.monto); },
    sort: (a, b) => (b.fecha || '').localeCompare(a.fecha || ''),
    title: (g) => g.concepto,
    row: (g) => ({ icon: CAT_GASTO[g.categoria]?.[0] || 'wallet', tint: tintOf(g.doctor), title: g.concepto, sub: join(CAT_GASTO[g.categoria]?.[1], dateShort(g.fecha), doctorName(g.doctor)), side: money(g.monto) }),
    detail: (g) => [['Monto', money(g.monto)], ['Tipo', CAT_GASTO[g.categoria]?.[1]], ['Fecha', dateLong(g.fecha)], ['Doctor', doctorName(g.doctor)], ['Medicina', g.med && db.medicamentos.find((m) => m.id === g.med)?.nombre], ['Notas', g.notas]],
    actions: (g) => [
      g.med && db.medicamentos.some((m) => m.id === g.med) && { icon: 'medicamentos', label: 'Ver medicina', run: () => openSheet('detail', db.medicamentos.find((m) => m.id === g.med), { kind: 'medicamentos' }) },
      { icon: 'plus', label: 'Repetir compra', run: () => openSheet('gastos', null, { preset: { concepto: g.concepto, categoria: g.categoria, doctor: g.doctor, med: g.med, monto: g.monto } }) }
    ]
  },

  recordatorios: {
    label: 'Pendientes', one: 'pendiente', new: 'Nuevo pendiente', icon: 'check',
    fields: [
      { k: 'titulo', label: '¿Qué tienes que hacer?', type: 'text', req: true, ph: 'Llamar para agendar, recoger resultados…' },
      { k: 'fecha', label: 'Para cuándo (opcional)', type: 'date', half: 1 },
      { k: 'hora', label: 'Hora', type: 'time', half: 2 },
      { k: 'repetir', label: 'Repetir', type: 'seg', opts: [['', 'No'], ['diario', 'Diario'], ['semanal', 'Semanal'], ['mensual', 'Mensual']] },
      { k: 'notas', label: 'Notas', type: 'textarea' }
    ],
    defaults: () => ({ repetir: '' }),
    beforeSave: (v) => { if (!v.fecha) v.repetir = ''; },
    sort: (a, b) => dt(a).localeCompare(dt(b)),
    title: (r) => r.titulo,
    row: (r) => {
      const n = r.fecha ? daysTo(r.fecha) : 1;
      return {
        check: true, checked: !!r.hecho,
        title: r.titulo,
        sub: join(r.fecha && dateMed(r.fecha), time12(r.hora), r.repetir && `se repite ${r.repetir}`),
        badge: !r.hecho && n <= 0 ? [n < 0 ? 'Atrasado' : 'Hoy', n < 0 ? 'bad' : 'warn'] : null,
        side: !r.hecho && r.fecha && n > 0 ? rel(r.fecha) : '',
        done: r.hecho
      };
    },
    detail: (r) => [['Cuándo', r.fecha && join(dateLong(r.fecha), time12(r.hora))], ['Se repite', r.repetir], ['Notas', r.notas]],
    actions: (r) => [
      !r.hecho && { icon: 'check', label: r.repetir ? 'Hecho (siguiente)' : 'Hecho', run: () => completeReminder(r) },
      r.hecho && { icon: 'left', label: 'Marcar pendiente', run: () => patchItem('recordatorios', r.id, { hecho: false }) },
    ]
  },

  habitos: {
    label: 'Hábitos', one: 'hábito', new: 'Nuevo hábito', icon: 'habitos', emoji: '🌱',
    fields: [
      { k: 'nombre', label: 'Hábito', type: 'text', req: true, ph: 'Caminar 30 min, tomar 2 L de agua…' },
      { k: 'emoji', label: 'Emoji', type: 'text', ph: '🚶', half: 1 },
      { k: 'momento', label: 'Momento', type: 'select', half: 2, opts: [['', 'Cualquiera'], ['mañana', 'Mañana'], ['tarde', 'Tarde'], ['noche', 'Noche']] },
      { k: 'notas', label: 'Por qué lo hago', type: 'textarea' }
    ],
    defaults: () => ({ emoji: '✨' }),
    sort: (a, b) => a.nombre.localeCompare(b.nombre),
    title: (h) => h.nombre
  },

  mediciones: {
    label: 'Peso', one: 'registro de peso', new: 'Registrar peso', icon: 'scale',
    fields: [
      { k: 'valor', label: 'Peso (kg)', type: 'text', req: true, ph: '72.5', numeric: true, half: 1 },
      { k: 'fecha', label: 'Fecha', type: 'date', half: 2 },
      { k: 'notas', label: 'Nota (opcional)', type: 'text', ph: 'En ayunas, después de comer…' }
    ],
    defaults: () => ({ tipo: 'peso', fecha: todayStr() }),
    beforeSave: (v) => { v.tipo = 'peso'; v.valor = (v.valor || '').replace(',', '.'); },
    sort: (a, b) => dt(b).localeCompare(dt(a)),
    title: (m) => `${m.valor} ${MEDICIONES[m.tipo]?.unit || ''}`.trim(),
    row: (m) => ({
      icon: MEDICIONES[m.tipo]?.icon || 'ruler', tint: 'var(--accent)',
      title: `${m.valor} kg`, sub: join(dateMed(m.fecha), m.notas),
      side: ''
    }),
    detail: (m) => [['Peso', `${m.valor} ${MEDICIONES[m.tipo]?.unit || ''}`], ['Fecha', join(dateLong(m.fecha), time12(m.hora))], ['Nota', m.notas]],
    actions: () => []
  },

  sintomas: {
    label: 'Síntomas', one: 'síntoma', new: 'Anotar síntoma', icon: 'sintomas', emoji: '📝',
    fields: [
      { k: 'sintoma', label: '¿Qué sentiste?', type: 'text', req: true, ph: 'Dolor de cabeza, mareo…' },
      { k: 'intensidad', label: 'Intensidad', type: 'range' },
      { k: 'fecha', label: 'Fecha', type: 'date', half: 1 },
      { k: 'hora', label: 'Hora', type: 'time', half: 2 },
      { k: 'duracion', label: 'Duración', type: 'text', ph: '2 horas', half: 1 },
      { k: 'detonante', label: 'Posible causa', type: 'text', half: 2 },
      { k: 'notas', label: 'Notas (qué tomaste, cómo te sentiste)', type: 'textarea' }
    ],
    defaults: () => ({ fecha: todayStr(), hora: nowTime(), intensidad: 5 }),
    sort: (a, b) => dt(b).localeCompare(dt(a)),
    group: (s) => monthLabel(s.fecha),
    title: (s) => s.sintoma,
    row: (s) => {
      const n = Number(s.intensidad) || 0;
      return {
        emoji: n >= 7 ? '🔴' : n >= 4 ? '🟠' : '🟢', tint: n >= 7 ? 'var(--bad)' : n >= 4 ? 'var(--warn)' : 'var(--good)',
        title: s.sintoma, sub: join(dateMed(s.fecha), time12(s.hora), s.duracion),
        side: `${n}/10`
      };
    },
    detail: (s) => [['Intensidad', `${s.intensidad}/10`], ['Cuándo', join(dateLong(s.fecha), time12(s.hora))], ['Duración', s.duracion], ['Posible causa', s.detonante], ['Notas', s.notas]],
    actions: () => []
  }
};

export const PERFIL_FIELDS = [
  { k: 'nombre', label: 'Nombre completo', type: 'text' },
  { k: 'nacimiento', label: 'Fecha de nacimiento', type: 'date', half: 1 },
  { k: 'sangre', label: 'Tipo de sangre', type: 'select', half: 2, opts: [['', '—'], ...['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((x) => [x, x])] },
  { k: 'estatura', label: 'Estatura (cm)', type: 'number', half: 1 },
  { k: 'curp', label: 'CURP / NSS', type: 'text', half: 2 },
  { k: 'alergias', label: 'Alergias', type: 'textarea', ph: 'Medicamentos, alimentos, látex… (o "Ninguna")' },
  { k: 'condiciones', label: 'Diagnósticos y enfermedades crónicas', type: 'textarea', ph: 'Una por renglón: diabetes tipo 2 (2019), hipertensión…' },
  { k: 'cirugias', label: 'Cirugías y hospitalizaciones', type: 'textarea' },
  { k: 'familiares', label: 'Antecedentes familiares', type: 'textarea', ph: 'Diabetes (papá), hipertensión (mamá)…' },
  { k: 'vacunas', label: 'Vacunas', type: 'textarea', ph: 'Influenza 2026, tétanos 2024…' },
  { k: 'seguro', label: 'Seguro médico', type: 'textarea', ph: 'Aseguradora, póliza, teléfono de siniestros' },
  { k: 'emergencia', label: 'Contacto de emergencia', type: 'textarea', ph: 'Nombre, parentesco, teléfono' }
];

/** Everything coming up, merged in one agenda (citas, estudios agendados, recordatorios). */
export function agenda(days = 14) {
  const t = todayStr();
  const until = addDays(t, days);
  const out = [];
  for (const c of db.citas) if (CITA_ACTIVA(c) && c.fecha >= t && c.fecha <= until) out.push({ kind: 'citas', it: c, date: c.fecha, time: c.hora, icon: 'doctores', title: doctorName(c.doctor) || c.motivo || 'Cita', sub: join(doctorOf(c.doctor)?.especialidad, c.motivo), tint: tintOf(c.doctor) });
  for (const e of db.estudios) if (EST_PEND(e) && e.fecha && e.fecha >= t && e.fecha <= until) out.push({ kind: 'estudios', it: e, date: e.fecha, time: e.hora, icon: 'estudios', title: e.nombre, sub: join(e.preparacion && `Prep.: ${e.preparacion}`), tint: tintOf(e.doctor) });
  return out.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
}
export { CITA_ACTIVA, EST_PEND };
