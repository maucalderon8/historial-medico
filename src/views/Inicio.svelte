<script>
  import { db, ui, openSheet, setTab, doctorOf, patchItem } from '../lib/db.svelte.js';
  import { CITA_ACTIVA, tintOf, completeReminder, celOf, telHref, waHref, SCHEMAS } from '../lib/schemas.js';
  import { dayLabel, dateMed, rel, time12 } from '../lib/format.js';
  import Icon from '../components/Icon.svelte';
  import Mediciones from './Mediciones.svelte';
  import GlobalSearch from '../components/GlobalSearch.svelte';

  let q = $state('');

  const t = $derived(ui.today);
  const citas = $derived(db.citas.filter((c) => CITA_ACTIVA(c) && c.fecha >= t).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || ''))));
  const next = $derived(citas[0]);
  const nextDoc = $derived(next && doctorOf(next.doctor));
  const isToday = $derived(next?.fecha === t);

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
    {#if next}
      <div class="card citas-box" style:--t={tintOf(next.doctor)}>
        <button class="next" onclick={() => openSheet('detail', next, { kind: 'citas' })}>
          {#if isToday}
            <span class="tag today"><i class="dot"></i>Hoy{next.hora ? ` · ${time12(next.hora)}` : ''}</span>
          {:else}
            <span class="tag">Próxima · {rel(next.fecha)}</span>
          {/if}
          <span class="who">{nextDoc?.nombre || next.motivo || 'Cita'}</span>
          {#if nextDoc?.especialidad || (nextDoc && next.motivo)}<span class="sub">{[nextDoc?.especialidad, nextDoc && next.motivo].filter(Boolean).join(' · ')}</span>{/if}
          <span class="when">
            <span><Icon name="calendar" size={17} />{isToday ? dateMed(next.fecha) : dayLabel(next.fecha)}{next.hora ? `, ${time12(next.hora)}` : ''}</span>
            {#if next.lugar}<span><Icon name={next.lugar === 'Videollamada' ? 'chat' : next.lugar === 'Llamada' ? 'phone' : 'map'} size={17} />{next.lugar}</span>{/if}
          </span>
          {#if next.preguntas}<span class="qs"><Icon name="chat" size={15} />{next.preguntas.split('\n').filter(Boolean).length} pregunta(s) para el doctor</span>{/if}
        </button>
        {#if celOf(nextDoc)}
          <div class="under">
            <a class="pill" href={telHref(nextDoc)}><Icon name="phone" size={17} />Llamar</a>
            <a class="pill" href={waHref(nextDoc)} target="_blank" rel="noopener"><Icon name="chat" size={17} />WhatsApp</a>
          </div>
        {:else}<span class="gap"></span>{/if}
        {#if citas.length > 1}
          <div class="later">
            <span class="later-h">Después</span>
            {#each citas.slice(1, 4) as c (c.id)}
              {@const d = doctorOf(c.doctor)}
              <button class="lc" style:--t={tintOf(c.doctor)} onclick={() => openSheet('detail', c, { kind: 'citas' })}>
                <span class="cal"><small>{new Date(c.fecha + 'T00:00').toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')}</small><b>{+c.fecha.slice(8)}</b></span>
                <span class="mt"><b>{d?.nombre || c.motivo || 'Cita'}</b><small>{[time12(c.hora), d?.especialidad, d && c.motivo].filter(Boolean).join(' · ')}</small></span>
                <span class="rel">{rel(c.fecha)}</span>
              </button>
            {/each}
            {#if citas.length > 4}<button class="all" onclick={() => setTab('citas')}>Ver las {citas.length} citas</button>{/if}
          </div>
        {/if}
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

  .citas-box { padding: 0; overflow: hidden; position: relative; background: linear-gradient(150deg, color-mix(in srgb, var(--t) 14%, var(--card)), var(--card) 60%); }
  .citas-box::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: var(--t); }
  .next { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; width: 100%; padding: 20px 20px 4px 24px; text-align: left; }
  .tag { display: inline-flex; align-items: center; gap: 7px; height: 26px; padding: 0 11px; border-radius: 99px; font-size: 12.5px; font-weight: 700; letter-spacing: .02em; background: color-mix(in srgb, var(--t) 16%, var(--card)); color: color-mix(in srgb, var(--t) 75%, var(--ink)); }
  .tag.today { background: var(--t); color: #fff; text-transform: uppercase; letter-spacing: .06em; }
  .tag .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; animation: pulse 1.8s ease-in-out infinite; }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
  @media (prefers-reduced-motion: reduce) { .tag .dot { animation: none; } }
  .later-h { display: block; padding: 10px 24px 0; font-size: 11.5px; font-weight: 700; letter-spacing: .07em; text-transform: uppercase; color: var(--muted); }
  .later-h + .lc { padding-top: 8px; }
  .who { font-size: 24px; font-weight: 800; letter-spacing: -0.025em; line-height: 1.15; margin-top: 2px; }
  .when { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; font-size: 14.5px; font-weight: 600; }
  .when span { display: flex; align-items: flex-start; gap: 8px; }
  .when :global(svg) { color: var(--t); flex: none; margin-top: 1px; }
  .qs { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 13px; color: var(--ink-2); }
  .under { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; padding: 14px 20px 18px 24px; }
  .under .pill { justify-content: center; gap: 6px; padding: 0 6px; min-width: 0; font-size: 14px; white-space: nowrap; background: var(--card); }
  .under .pill :global(svg) { flex: none; }
  .gap { display: block; height: 16px; }
  .later { border-top: 1px solid var(--line); background: var(--card); }
  .lc { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 18px 12px 24px; text-align: left; }
  .lc + .lc { border-top: 1px solid var(--line); }
  .cal { width: 40px; height: 44px; border-radius: 12px; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; background: color-mix(in srgb, var(--t) 14%, var(--card)); }
  .cal small { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: color-mix(in srgb, var(--t) 80%, var(--ink)); }
  .cal b { font-size: 18px; font-weight: 700; margin-top: 2px; }
  .mt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .mt b { font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mt small { font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rel { font-size: 12.5px; font-weight: 600; color: var(--ink-2); white-space: nowrap; flex: none; }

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
  .later .all { padding-left: 24px; }
  button.card { transition: transform .12s var(--ease); }
  button.card:active, .next:active, .lc:active { transform: scale(.99); }
  @media (hover: hover) and (pointer: fine) { .lc:hover, .ag:hover { background: var(--card-2); } button.card:hover { box-shadow: var(--shadow), 0 0 0 1px var(--base); } }
</style>
