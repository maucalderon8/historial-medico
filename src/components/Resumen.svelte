<script>
  // Printable summary to take to a consultation.
  import { db, doctorName } from '../lib/db.svelte.js';
  import { PERFIL_FIELDS, MEDICIONES, medLabel, EST_PEND, CITA_ACTIVA, celOf } from '../lib/schemas.js';
  import { todayStr, dateLong, dateShort, daysTo, age, time12 } from '../lib/format.js';
  import Icon from './Icon.svelte';

  const p = db.perfil;
  const perfil = PERFIL_FIELDS.filter((f) => p[f.k]).map((f) => [f.label, f.k === 'nacimiento' ? `${dateLong(p[f.k])} (${age(p[f.k])} años)` : p[f.k]]);
  const meds = db.medicamentos.filter((m) => m.activo && !(m.fin && m.fin < todayStr()));
  const est = db.estudios.filter(EST_PEND);
  const citas = db.citas.filter((c) => CITA_ACTIVA(c) && c.fecha >= todayStr()).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const last = {};
  for (const m of [...db.mediciones].sort((a, b) => (b.fecha + (b.hora || '')).localeCompare(a.fecha + (a.hora || '')))) last[medLabel(m)] ||= m;
  const sint = db.sintomas.filter((s) => daysTo(s.fecha) >= -60).sort((a, b) => b.fecha.localeCompare(a.fecha));
</script>

<button class="btn primary no-print" onclick={() => window.print()}><Icon name="print" size={19} />Imprimir o guardar PDF</button>

<div class="print-area">
  <header>
    <h1>Resumen médico{p.nombre ? ` · ${p.nombre}` : ''}</h1>
    <p>Generado el {dateLong(todayStr())}</p>
  </header>

  <section><h2>Datos generales</h2>
    {#if perfil.length}<table><tbody>{#each perfil as [l, v]}<tr><th>{l}</th><td>{v}</td></tr>{/each}</tbody></table>{:else}<p class="none">Sin datos. Llena tu perfil.</p>{/if}
  </section>

  <section><h2>Medicamentos actuales</h2>
    {#if meds.length}<table><tbody><tr><th>Medicamento</th><th>Dosis</th><th>Frecuencia</th><th>Recetó</th></tr>{#each meds as m}<tr><td>{m.nombre}{m.para ? ` (${m.para})` : ''}</td><td>{m.dosis}</td><td>{m.frecuencia}</td><td>{doctorName(m.doctor)}</td></tr>{/each}</tbody></table>{:else}<p class="none">Ninguno</p>{/if}
  </section>

  <section><h2>Mis doctores</h2>
    {#if db.doctores.length}<table><tbody>{#each db.doctores as d}<tr><td>{d.nombre}</td><td>{d.especialidad}</td><td>{celOf(d)}</td></tr>{/each}</tbody></table>{:else}<p class="none">—</p>{/if}
  </section>

  <section><h2>Próximas citas</h2>
    {#if citas.length}<table><tbody>{#each citas as c}<tr><td>{dateShort(c.fecha)} {time12(c.hora)}</td><td>{doctorName(c.doctor)}</td><td>{c.motivo}</td></tr>{/each}</tbody></table>{:else}<p class="none">Ninguna</p>{/if}
  </section>

  <section><h2>Estudios pendientes</h2>
    {#if est.length}<table><tbody>{#each est as e}<tr><td>{e.nombre}</td><td>{doctorName(e.doctor)}</td><td>{e.limite ? `antes del ${dateShort(e.limite)}` : ''}</td></tr>{/each}</tbody></table>{:else}<p class="none">Ninguno</p>{/if}
  </section>

  <section><h2>Últimas mediciones</h2>
    {#if Object.keys(last).length}<table><tbody>{#each Object.entries(last) as [l, m]}<tr><td>{l}</td><td>{m.valor} {MEDICIONES[m.tipo]?.unit || ''}</td><td>{dateShort(m.fecha)}</td></tr>{/each}</tbody></table>{:else}<p class="none">—</p>{/if}
  </section>

  <section><h2>Síntomas (últimos 60 días)</h2>
    {#if sint.length}<table><tbody>{#each sint as s}<tr><td>{dateShort(s.fecha)}</td><td>{s.sintoma}</td><td>{s.intensidad}/10</td><td>{s.notas}</td></tr>{/each}</tbody></table>{:else}<p class="none">Ninguno</p>{/if}
  </section>
</div>

<style>
  .btn { margin: 4px 0 18px; }
  header h1 { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; }
  header p { color: var(--muted); font-size: 13px; }
  section { margin-top: 18px; }
  h2 { font-size: 12.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); padding-bottom: 6px; border-bottom: 1px solid var(--line); margin-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { text-align: left; padding: 6px 8px 6px 0; vertical-align: top; border-bottom: 1px solid var(--line); white-space: pre-wrap; }
  th { font-weight: 600; color: var(--ink-2); width: 38%; }
  .none { font-size: 14px; color: var(--muted); padding: 6px 0; }
  @media print {
    header h1 { color: #000; }
    h2, header p, th, .none { color: #333; }
    th, td, h2 { border-color: #bbb; }
  }
</style>
