<script>
  import { db, ui, openSheet, setTab, doctorOf, patchItem } from '../lib/db.svelte.js';
  import { agenda, CITA_ACTIVA, EST_PEND, tintOf, completeReminder, citaIcs, celOf, telHref, waHref, SCHEMAS } from '../lib/schemas.js';
  import { todayStr, dateLong, dayLabel, daysTo, rel, time12, dateShort } from '../lib/format.js';
  import Icon from '../components/Icon.svelte';
  import Mediciones from './Mediciones.svelte';

  const t = $derived(ui.today);
  const citas = $derived(db.citas.filter((c) => CITA_ACTIVA(c) && c.fecha >= t).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''))));
  const next = $derived(citas[0]);
  const nextDoc = $derived(next && doctorOf(next.doctor));
  const estudios = $derived(db.estudios.filter(EST_PEND).sort((a, b) => (a.limite || a.fecha || '9999').localeCompare(b.limite || b.fecha || '9999')));
  const vencidos = $derived(estudios.filter((e) => e.estado === 'pendiente' && e.limite && daysTo(e.limite) < 0).length);
  const meds = $derived(db.medicamentos.filter((m) => m.activo && !(m.fin && m.fin < t)));
  const resurtir = $derived(meds.filter((m) => m.resurtir && daysTo(m.resurtir) <= 5));
  const pasadas = $derived(db.citas.filter((c) => CITA_ACTIVA(c) && c.fecha < t));
  const items = $derived(agenda(14).filter((a) => !(a.kind === 'citas' && a.it.id === next?.id)));
  const days = $derived.by(() => {
    const g = [];
    for (const a of items) {
      const last = g[g.length - 1];
      if (last?.date === a.date) last.items.push(a);
      else g.push({ date: a.date, items: [a] });
    }
    return g;
  });

  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const first = $derived(db.perfil.nombre?.split(' ')[0]);
  const empty = $derived(!db.doctores.length && !db.citas.length && !db.estudios.length);

  // Pendientes: to-dos with or without a date. Overdue and dated first.
  const P = SCHEMAS.recordatorios;
  const pend = $derived(db.recordatorios.filter((r) => !r.hecho).sort(P.sort));
  const hechos = $derived(db.recordatorios.filter((r) => r.hecho).sort((a, b) => (b.updated || '').localeCompare(a.updated || '')));
  let verHechos = $state(false);
  const openAgenda = (a) => openSheet('detail', a.it, { kind: a.kind });
</script>

<p class="hello">{hello}{first ? `, ${first}` : ''} <span>{dateLong(t)}</span></p>

{#if empty}
  <div class="card welcome">
    <p class="big"><Icon name="doctores" size={26} /></p>
    <h2>Bienvenido a tu historial médico</h2>
    <p class="sub">Tres pasos para empezar:</p>
    <ol>
      <li><button onclick={() => openSheet('perfil')}>Llena tu perfil</button> — alergias, tipo de sangre, contacto de emergencia.</li>
      <li><button onclick={() => openSheet('doctores')}>Agrega a tus doctores</button> — cada uno con su color.</li>
      <li><button onclick={() => openSheet('citas')}>Registra tus citas</button> y los estudios que te pidieron.</li>
    </ol>
  </div>
{/if}

<div class="dash-grid">
  <div class="col">
    {#if next}
      <button class="card next" style:--t={tintOf(next.doctor)} onclick={() => openSheet('detail', next, { kind: 'citas' })}>
        <span class="eyebrow">Próxima cita · <b>{rel(next.fecha)}</b></span>
        <span class="who">{nextDoc?.nombre || next.motivo || 'Cita'}</span>
        <span class="sub">{[nextDoc?.especialidad, nextDoc && next.motivo].filter(Boolean).join(' · ')}</span>
        <span class="when">
          <span><Icon name="calendar" size={17} />{dayLabel(next.fecha)}{next.hora ? `, ${time12(next.hora)}` : ''}</span>
          {#if next.lugar || nextDoc?.direccion}<span><Icon name="map" size={17} />{next.lugar || nextDoc.direccion}</span>{/if}
        </span>
        {#if next.preguntas}<span class="qs"><Icon name="chat" size={15} />{next.preguntas.split('\n').filter(Boolean).length} pregunta(s) para el doctor</span>{/if}
      </button>
      <div class="actions under">
        <button class="pill" onclick={() => citaIcs(next)}><Icon name="calendar-add" size={17} />Calendario</button>
        {#if celOf(nextDoc)}<a class="pill" href={telHref(nextDoc)}><Icon name="phone" size={17} />Llamar</a><a class="pill" href={waHref(nextDoc)} target="_blank" rel="noopener"><Icon name="chat" size={17} />WhatsApp</a>{/if}
      </div>
    {:else if !empty}
      <button class="card next none" onclick={() => openSheet('citas')}>
        <span class="eyebrow">Próxima cita</span>
        <span class="who">Sin citas agendadas</span>
        <span class="sub">Toca para agregar una</span>
      </button>
    {/if}

    <div class="stats">
      <button class="card stat" onclick={() => setTab('citas')}><b class="num">{citas.length}</b><span>citas próximas</span></button>
      <button class="card stat" class:alert={vencidos} onclick={() => setTab('estudios')}><b class="num">{estudios.length}</b><span>{vencidos ? `estudios · ${vencidos} vencido${vencidos > 1 ? 's' : ''}` : 'estudios pendientes'}</span></button>
      <button class="card stat" class:alert={resurtir.length} onclick={() => setTab('medicamentos')}><b class="num">{meds.length}</b><span>{resurtir.length ? `medicinas · ${resurtir.length} por resurtir` : 'medicinas activas'}</span></button>
    </div>

    {#if pasadas.length}
      <button class="card nudge" onclick={() => setTab('citas')}>
        <Icon name="alert" size={20} />
        <span><b>{pasadas.length} cita{pasadas.length > 1 ? 's' : ''} pasada{pasadas.length > 1 ? 's' : ''} sin marcar.</b> ¿Fuiste? Anota lo que te dijo el doctor.</span>
      </button>
    {/if}

    <h2 class="section-title"><span>Pendientes <small>{pend.length || ''}</small></span><button class="more" onclick={() => openSheet('recordatorios')}>+ Agregar</button></h2>
    <div class="list-card todo">
      {#each pend as r (r.id)}
        {@const row = P.row(r)}
        <div class="ag">
          <button class="chk" onclick={() => completeReminder(r)} aria-label="Marcar hecho"></button>
          <button class="txt" onclick={() => openSheet('detail', r, { kind: 'recordatorios' })}>
            <b>{r.titulo}</b>
            {#if row.sub || row.side}<small>{[row.sub, row.side].filter(Boolean).join(' · ')}</small>{/if}
          </button>
          {#if row.badge}<span class="badge {row.badge[1]}">{row.badge[0]}</span>{/if}
        </div>
      {:else}
        <button class="ag none" onclick={() => openSheet('recordatorios')}>Nada pendiente. Toca para anotar algo por hacer.</button>
      {/each}
      {#if hechos.length}
        <button class="all" onclick={() => (verHechos = !verHechos)}>{verHechos ? 'Ocultar hechos' : `Ver hechos (${hechos.length})`}</button>
        {#if verHechos}
          {#each hechos.slice(0, 20) as r (r.id)}
            <div class="ag done">
              <button class="chk on" onclick={() => patchItem('recordatorios', r.id, { hecho: false })} aria-label="Marcar pendiente"><Icon name="check" size={15} /></button>
              <button class="txt" onclick={() => openSheet('detail', r, { kind: 'recordatorios' })}><b>{r.titulo}</b></button>
            </div>
          {/each}
        {/if}
      {/if}
    </div>

    <h2 class="section-title">Próximos 14 días <small>{items.length ? '' : 'nada agendado'}</small></h2>
    {#if days.length}
      <div class="list-card agenda">
        {#each days as d (d.date)}
          <div class="day">
            <span class="dl">{dayLabel(d.date)}</span>
            {#each d.items as a (a.kind + a.it.id)}
              <div class="ag" style:--t={a.tint}>
                <span class="dot"><Icon name={a.icon} size={17} /></span>
                <button class="txt" onclick={() => openAgenda(a)}>
                  <b>{a.title}</b>
                  <small>{[time12(a.time), a.sub].filter(Boolean).join(' · ')}</small>
                </button>
                {#if a.late}<span class="badge bad">atrasado</span>{/if}
              </div>
            {/each}
          </div>
        {/each}
      </div>
    {:else}
      <div class="card quiet">Sin citas ni estudios en las próximas dos semanas.</div>
    {/if}
  </div>

  <div class="col">
    {#if estudios.length}
      <h2 class="section-title">Estudios por hacer <button class="more" onclick={() => setTab('estudios')}>Ver todos</button></h2>
      <div class="list-card">
        {#each estudios.slice(0, 4) as e (e.id)}
          <button class="mini" onclick={() => openSheet('detail', e, { kind: 'estudios' })} style:--t={tintOf(e.doctor)}>
            <span class="bar"></span>
            <span class="mt"><b>{e.nombre}</b><small>{[doctorOf(e.doctor)?.nombre, e.estado === 'agendado' && e.fecha ? `agendado ${dateShort(e.fecha)}` : e.limite ? `antes del ${dateShort(e.limite)}` : '', e.preparacion && `Prep.: ${e.preparacion}`].filter(Boolean).join(' · ')}</small></span>
            {#if e.estado === 'pendiente' && e.limite && daysTo(e.limite) < 0}<span class="badge bad">Vencido</span>
            {:else if e.estado === 'agendado'}<span class="badge info">Agendado</span>{/if}
          </button>
        {/each}
      </div>
    {/if}

    <h2 class="section-title">Mediciones <button class="more" onclick={() => openSheet('mediciones')}>+ Agregar</button></h2>
    <Mediciones />

    {#if meds.length}
      <h2 class="section-title">Tomando actualmente <button class="more" onclick={() => setTab('medicamentos')}>Ver</button></h2>
      <div class="list-card">
        {#each meds as m (m.id)}
          <button class="mini" onclick={() => openSheet('detail', m, { kind: 'medicamentos' })} style:--t={tintOf(m.doctor)}>
            <span class="pi"><Icon name="medicamentos" size={18} /></span>
            <span class="mt"><b>{m.nombre}</b><small>{[m.dosis, m.frecuencia, m.horario].filter(Boolean).join(' · ')}</small></span>
            {#if resurtir.includes(m)}<span class="badge warn">Resurtir {rel(m.resurtir)}</span>{/if}
          </button>
        {/each}
      </div>
    {/if}

    <h2 class="section-title">Registro rápido</h2>
    <div class="quick">
      {#each [['citas', 'citas', 'Cita', 'var(--c0)'], ['mediciones', 'mediciones', 'Medición', 'var(--c2)'], ['archivos', 'archivos', 'Documento', 'var(--c3)'], ['recordatorios', 'check', 'Pendiente', 'var(--c6)']] as [k, ic, l, c]}
        <button class="card q" style:--t={c} onclick={() => openSheet(k)}><span><Icon name={ic} size={21} /></span>{l}</button>
      {/each}
    </div>
  </div>
</div>

<style>
  .hello { font-size: 16px; font-weight: 700; color: var(--ink); margin: 2px 4px 14px; display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; }
  .hello span { font-weight: 500; font-size: 13.5px; color: var(--muted); }
  button.card { display: block; width: 100%; text-align: left; transition: transform .12s var(--ease); }
  button.card:active { transform: scale(.985); }

  .welcome { margin-bottom: 14px; }
  .welcome .big { width: 52px; height: 52px; border-radius: 16px; display: grid; place-items: center; color: var(--accent); background: var(--accent-soft); }
  .welcome h2 { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; margin: 6px 0 4px; }
  .welcome ol { margin: 10px 0 0; padding-left: 20px; line-height: 1.6; color: var(--ink-2); }
  .welcome ol button { font-weight: 700; color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }

  .next { text-align: left; align-items: flex-start; position: relative; overflow: hidden; display: flex !important; flex-direction: column; gap: 4px; padding: 20px 20px 18px; background: linear-gradient(135deg, color-mix(in srgb, var(--t) 18%, var(--card)), var(--card) 70%); }
  .next::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: var(--t); }
  .next .eyebrow b { color: var(--t); font-weight: 700; }
  .next.none::before { background: var(--base); }
  .who { font-size: 26px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.15; margin-top: 2px; }
  .when { display: flex; flex-direction: column; gap: 6px; margin-top: 12px; font-size: 14.5px; font-weight: 600; }
  .when span { display: flex; align-items: center; gap: 8px; }
  .when :global(svg) { color: var(--t); flex: none; }
  .qs { display: flex; align-items: center; gap: 6px; margin-top: 12px; font-size: 13px; color: var(--ink-2); }
  .under { margin: 10px 0 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
  .under .pill { justify-content: center; gap: 6px; padding: 0 6px; min-width: 0; font-size: 14px; white-space: nowrap; }
  .under .pill :global(svg) { flex: none; }

  .stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-top: 14px; }
  .stat { padding: 14px 14px 13px; margin: 0 !important; display: flex !important; flex-direction: column; justify-content: flex-start; }
  .stat b { display: block; font-size: 30px; font-weight: 700; letter-spacing: -0.03em; line-height: 1.1; }
  .stat span { font-size: 12px; color: var(--muted); font-weight: 500; line-height: 1.25; display: block; margin-top: 2px; }
  .stat.alert b { color: var(--bad-ink); }

  .nudge { display: flex !important; gap: 12px; align-items: center; margin-top: 14px; padding: 14px 16px; background: color-mix(in srgb, var(--warn) 14%, var(--card)); font-size: 14px; }
  .nudge :global(svg) { color: color-mix(in srgb, var(--warn) 60%, var(--ink)); flex: none; }

  .more { font-size: 14px; font-weight: 700; color: var(--accent); text-transform: none; letter-spacing: 0; }
  .agenda .day { padding: 10px 0 6px; }
  .dl { display: block; padding: 0 16px 4px; font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
  .ag { display: flex; align-items: center; gap: 12px; padding: 7px 16px; }
  .dot { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; color: color-mix(in srgb, var(--t) 85%, var(--ink)); background: color-mix(in srgb, var(--t) 14%, var(--card)); flex: none; }
  .chk { width: 26px; height: 26px; margin: 0 4px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--base); flex: none; transition: background .15s; }
  .chk:active { background: var(--good); }
  .chk.on { background: var(--good); box-shadow: none; color: #fff; display: grid; place-items: center; }
  .todo { padding: 6px 0; }
  .todo .ag { padding: 9px 16px; }
  .ag.none { width: 100%; color: var(--muted); font-size: 14px; text-align: left; }
  .ag.done b { text-decoration: line-through; color: var(--muted); font-weight: 500; }
  .all { width: 100%; padding: 10px 16px 6px; font-size: 13.5px; font-weight: 600; color: var(--ink-2); text-align: left; border-top: 1px solid var(--ring); margin-top: 4px; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; text-align: left; }
  .txt b { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .txt small { font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .quiet { color: var(--muted); font-size: 14px; text-align: center; }

  .mini { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 16px; text-align: left; }
  .mini:active { background: var(--card-2); }
  .bar { width: 4px; align-self: stretch; border-radius: 4px; background: var(--t); flex: none; }
  .pi { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; flex: none; color: color-mix(in srgb, var(--t) 85%, var(--ink)); background: color-mix(in srgb, var(--t) 14%, var(--card)); }
  .mt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .mt b { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mt small { font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }


  .quick { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .q { display: flex !important; flex-direction: column; align-items: center; gap: 4px; padding: 14px 6px; margin: 0 !important; font-size: 12.5px; font-weight: 600; text-align: center !important; }
  .q span { width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; color: color-mix(in srgb, var(--t) 80%, var(--ink)); background: color-mix(in srgb, var(--t) 15%, var(--card)); margin-bottom: 4px; }
  @media (hover: hover) and (pointer: fine) { button.card:hover { box-shadow: var(--shadow), 0 0 0 1px var(--base); } .mini:hover { background: var(--card-2); } }
</style>
