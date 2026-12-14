<script>
  import { db, ui, openSheet, setTab, doctorOf, patchItem } from '../lib/db.svelte.js';
  import { CITA_ACTIVA, tintOf, completeReminder, SCHEMAS, horasDe, cadaLabel } from '../lib/schemas.js';
  import { rel, time12, nowTime } from '../lib/format.js';
  import Icon from '../components/Icon.svelte';
  import GlobalSearch from '../components/GlobalSearch.svelte';

  let q = $state('');

  const t = $derived(ui.today);
  const citas = $derived(db.citas.filter((c) => CITA_ACTIVA(c) && c.fecha >= t).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''))));
  // Same-size rows: today's citas first (highlighted), then up to 4 in total.
  const hoy = $derived(citas.filter((c) => c.fecha === t));
  const despues = $derived(citas.filter((c) => c.fecha !== t).slice(0, Math.max(0, 4 - hoy.length)));
  const shown = $derived(hoy.length + despues.length);

  // Medicinas I'm taking, with today's dose times; the next dose is highlighted.
  const ahora = $derived((ui.today, nowTime()));
  const meds = $derived(
    db.medicamentos
      .filter((m) => m.activo && !(m.fin && m.fin < t) && !(m.inicio && m.inicio > t))
      .map((m) => {
        const horas = horasDe(m).length ? horasDe(m) : m.hora ? [m.hora] : [];
        return { m, horas, prox: [...horas].sort().find((h) => h >= ahora) };
      })
      .sort((a, b) => (a.prox || a.horas[0] || '99').localeCompare(b.prox || b.horas[0] || '99') || a.m.nombre.localeCompare(b.m.nombre))
  );

  // Pendientes: to-dos with or without a date. Overdue and dated first.
  const P = SCHEMAS.recordatorios;
  const pend = $derived(db.recordatorios.filter((r) => !r.hecho).sort(P.sort));
  const hechos = $derived(db.recordatorios.filter((r) => r.hecho).sort((a, b) => (b.updated || '').localeCompare(a.updated || '')));
  let verHechos = $state(false);
</script>

<div class="search-wrap"><GlobalSearch bind:q /></div>

{#if !q.trim()}
<div class="dash-grid">
  <div class="col">
    <h2 class="section-title"><span>Próximas citas <small>{citas.length || ''}</small></span><button class="more" onclick={() => openSheet('citas')}>+ Agregar</button></h2>
    {#if citas.length}
      <div class="card citas-box">
        {#each [['Hoy', hoy], ['Después', despues]] as [label, list] (label)}
          {#if list.length}
            <span class="grp" class:today={label === 'Hoy'}>{#if label === 'Hoy'}<i class="dot"></i>{/if}{label}</span>
            {#each list as c (c.id)}
              {@const d = doctorOf(c.doctor)}
              <button class="lc" class:today={label === 'Hoy'} style:--t={tintOf(c.doctor)} onclick={() => openSheet('detail', c, { kind: 'citas' })}>
                <span class="cal"><small>{new Date(c.fecha + 'T00:00').toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')}</small><b>{+c.fecha.slice(8)}</b></span>
                <span class="mt"><b>{d?.nombre || c.motivo || 'Cita'}</b><small>{[label !== 'Hoy' && time12(c.hora), d?.especialidad, c.lugar].filter(Boolean).join(' · ')}</small></span>
                {#if label === 'Hoy'}<span class="badge today-b">{c.hora ? time12(c.hora) : 'Hoy'}</span>{:else}<span class="rel">{rel(c.fecha)}</span>{/if}
              </button>
            {/each}
          {/if}
        {/each}
        {#if citas.length > shown}<button class="all" onclick={() => setTab('citas')}>Ver las {citas.length} citas</button>{/if}
      </div>
    {:else}
      <button class="card quiet-box" onclick={() => openSheet('citas')}>
        <span class="qi"><Icon name="citas" size={22} /></span>
        <span><b>Sin citas agendadas</b><small>Toca para agregar una</small></span>
      </button>
    {/if}


    {#if meds.length}
      <h2 class="section-title"><span>Medicinas <small>{meds.length}</small></span><button class="more" onclick={() => setTab('medicamentos')}>Ver todas</button></h2>
      <div class="list-card meds">
        {#each meds as { m, horas, prox } (m.id)}
          <button class="md" onclick={() => openSheet('detail', m, { kind: 'medicamentos' })}>
            <span class="mi" style:--t={tintOf(m.doctor)}><Icon name="medicamentos" size={18} /></span>
            <span class="mt"><b>{m.nombre}</b><small>{[m.dosis, +m.cada >= 24 && cadaLabel(m.cada), !horas.length && (m.frecuencia || m.horario)].filter(Boolean).join(' · ') || 'Sin horario'}</small></span>
            {#if horas.length}
              <span class="hrs">{#each horas as h (h)}<i class:next={h === prox}>{time12(h)}</i>{/each}</span>
            {/if}
          </button>
        {/each}
      </div>
    {/if}
  </div>

  <div class="col">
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
  </div>

</div>
{/if}

<style>
  .search-wrap { margin: 4px 0 8px; }
  @media (min-width: 1000px) { .search-wrap { max-width: 640px; } }
  .more { font-size: 14px; font-weight: 700; color: var(--accent); text-transform: none; letter-spacing: 0; }
  .dash-grid > .col:first-child > .section-title:first-child { margin-top: 6px; }

  .citas-box { padding: 4px 0; overflow: hidden; }
  .grp { display: flex; align-items: center; gap: 7px; padding: 10px 18px 2px; font-size: 11.5px; font-weight: 700; letter-spacing: .07em; text-transform: uppercase; color: var(--muted); }
  .grp.today { color: var(--accent); }
  .grp .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; animation: pulse 1.8s ease-in-out infinite; }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
  @media (prefers-reduced-motion: reduce) { .grp .dot { animation: none; } }
  .lc { position: relative; display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 18px; text-align: left; }
  .lc + .lc { border-top: 1px solid var(--line); }
  .lc.today { background: color-mix(in srgb, var(--t) 9%, var(--card)); }
  .lc.today::before { content: ''; position: absolute; left: 0; top: 8px; bottom: 8px; width: 4px; border-radius: 0 4px 4px 0; background: var(--t); }
  .cal { width: 40px; height: 44px; border-radius: 12px; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; background: color-mix(in srgb, var(--t) 14%, var(--card)); }
  .cal small { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: color-mix(in srgb, var(--t) 80%, var(--ink)); }
  .cal b { font-size: 18px; font-weight: 700; margin-top: 2px; }
  .lc.today .cal { background: var(--t); }
  .lc.today .cal small, .lc.today .cal b { color: #fff; }
  .mt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .mt b { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mt small { font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rel { font-size: 12.5px; font-weight: 600; color: var(--ink-2); white-space: nowrap; flex: none; }
  .today-b { flex: none; background: var(--t); color: #fff; }

  .meds { padding: 2px 0; }
  .md { display: flex; align-items: center; gap: 12px; width: 100%; padding: 11px 16px; text-align: left; }
  .md + .md { border-top: 1px solid var(--line); }
  .mi { width: 36px; height: 36px; border-radius: 11px; flex: none; display: grid; place-items: center; color: var(--t); background: color-mix(in srgb, var(--t) 14%, var(--card)); }
  .hrs { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; max-width: 46%; flex: none; }
  .hrs i { font-style: normal; font-size: 12px; font-weight: 600; padding: 3px 8px; border-radius: 99px; background: var(--card-2); color: var(--ink-2); white-space: nowrap; }
  .hrs i.next { background: var(--accent); color: var(--on-accent); }
  .quiet-box { display: flex !important; align-items: center; gap: 14px; width: 100%; text-align: left; }
  .quiet-box b { display: block; font-size: 15px; }
  .quiet-box small { font-size: 13px; color: var(--muted); }
  .qi { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; flex: none; color: var(--accent); background: var(--accent-soft); }

  .todo { padding: 4px 0; }
  .ag { display: flex; align-items: center; gap: 12px; padding: 10px 16px; }
  .ag.none { width: 100%; color: var(--muted); font-size: 14px; text-align: left; }
  .ag.done b { text-decoration: line-through; color: var(--muted); font-weight: 500; }
  .chk { width: 26px; height: 26px; margin: 0 2px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--base); flex: none; transition: background .15s; }
  .chk:active { background: var(--good); }
  .chk.on { background: var(--good); box-shadow: none; color: #fff; display: grid; place-items: center; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; text-align: left; }
  .txt b { font-size: 15px; font-weight: 600; line-height: 1.3; }
  .txt small { font-size: 12.5px; color: var(--muted); margin-top: 1px; }
  .all { width: 100%; padding: 11px 16px; font-size: 13.5px; font-weight: 600; color: var(--ink-2); text-align: left; border-top: 1px solid var(--line); }
  button.card { transition: transform .12s var(--ease); }
  button.card:active, .lc:active { transform: scale(.99); }
  @media (hover: hover) and (pointer: fine) { .md:hover, .lc:hover, .ag:hover { background: var(--card-2); } button.card:hover { box-shadow: var(--shadow), 0 0 0 1px var(--base); } }
</style>
