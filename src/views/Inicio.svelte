<script>
  import { db, ui, openSheet, setTab, doctorOf, patchItem } from '../lib/db.svelte.js';
  import { CITA_ACTIVA, tintOf, completeReminder, SCHEMAS } from '../lib/schemas.js';
  import { rel, time12 } from '../lib/format.js';
  import Icon from '../components/Icon.svelte';
  import Mediciones from './Mediciones.svelte';
  import GlobalSearch from '../components/GlobalSearch.svelte';

  let q = $state('');

  const t = $derived(ui.today);
  const citas = $derived(db.citas.filter((c) => CITA_ACTIVA(c) && c.fecha >= t).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''))));
  // Same-size rows: today's citas first (highlighted), then up to 4 in total.
  const hoy = $derived(citas.filter((c) => c.fecha === t));
  const despues = $derived(citas.filter((c) => c.fecha !== t).slice(0, Math.max(0, 4 - hoy.length)));
  const shown = $derived(hoy.length + despues.length);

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

  <div class="col">
    <h2 class="section-title">Peso <button class="more" onclick={() => openSheet('mediciones')}>+ Registrar</button></h2>
    <Mediciones />
  </div>
</div>
{/if}

<style>
  .search-wrap { margin: 4px 0 8px; }
  @media (min-width: 1000px) { .search-wrap { max-width: 640px; } }
  .more { font-size: 14px; font-weight: 700; color: var(--accent); text-transform: none; letter-spacing: 0; }
  .dash-grid > .col > .section-title:first-child { margin-top: 6px; }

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
  @media (hover: hover) and (pointer: fine) { .lc:hover, .ag:hover { background: var(--card-2); } button.card:hover { box-shadow: var(--shadow), 0 0 0 1px var(--base); } }
</style>
