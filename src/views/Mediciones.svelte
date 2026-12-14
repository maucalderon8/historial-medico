<script>
  import { db, openSheet } from '../lib/db.svelte.js';
  import { SCHEMAS, MEDICIONES, medLabel } from '../lib/schemas.js';
  import { dateShort } from '../lib/format.js';
  import Item from '../components/Item.svelte';
  import LineChart from '../components/LineChart.svelte';
  import Icon from '../components/Icon.svelte';

  // Shown on Inicio: the chart for one type and its last few readings.
  const s = SCHEMAS.mediciones;
  let all = $state(false);
  const types = $derived([...new Set(db.mediciones.map((m) => m.tipo))].sort((a, b) => Object.keys(MEDICIONES).indexOf(a) - Object.keys(MEDICIONES).indexOf(b)));
  let tipo = $state('');
  const cur = $derived(types.includes(tipo) ? tipo : types[0]);
  const list = $derived(db.mediciones.filter((m) => m.tipo === cur).sort(s.sort));
  const num = (v) => String(v).split('/').map((x) => parseFloat(x.replace(',', '.')));
  const points = $derived(list.slice(0, 40).reverse().map((m) => { const [a, b] = num(m.valor); return { d: m.fecha, a, b }; }).filter((p) => Number.isFinite(p.a)));
  const lastTwo = $derived(points.slice(-2));
  const delta = $derived(lastTwo.length === 2 ? lastTwo[1].a - lastTwo[0].a : null);
</script>

{#if !db.mediciones.length}
  <button class="card quiet" onclick={() => openSheet('mediciones')}>
    <span class="big"><Icon name="mediciones" size={22} /></span>
    <span><b>Lleva el control de tus números</b><small>Peso, presión, glucosa, oxigenación… toca para anotar la primera.</small></span>
  </button>
{:else}
  <div class="chips">
    {#each types as t (t)}
      <button class="chip" class:sel={t === cur} onclick={() => (tipo = t)}><Icon name={MEDICIONES[t]?.icon || 'ruler'} size={16} />{MEDICIONES[t]?.label}</button>
    {/each}
  </div>

  <div class="card chart">
    <span class="eyebrow">{MEDICIONES[cur]?.label} · última</span>
    <div class="hero md num">{list[0].valor} <small>{MEDICIONES[cur]?.unit}</small></div>
    <span class="sub">
      {dateShort(list[0].fecha)}
      {#if delta !== null && delta !== 0}· <b class="delta"><Icon name={delta > 0 ? 'arrow-up' : 'arrow-down'} size={14} />{Math.abs(Math.round(delta * 10) / 10)}</b> vs. anterior{/if}
    </span>
    {#if points.length >= 2}<div class="plot"><LineChart {points} /></div>{/if}
  </div>

  <div class="list-card hist">
    {#each all ? list : list.slice(0, 3) as m (m.id)}
      <Item r={s.row(m)} onclick={() => openSheet('detail', m, { kind: 'mediciones' })} />
    {/each}
    {#if list.length > 3}
      <button class="all" onclick={() => (all = !all)}>{all ? 'Ver menos' : `Ver las ${list.length}`}</button>
    {/if}
  </div>
{/if}

<style>
  .chips { margin: 0 -2px 14px; }
  .chip.sel { background: var(--accent); color: var(--on-accent); box-shadow: none; }
  .chart .hero small { font-size: 16px; color: var(--muted); font-weight: 600; }
  .chart .sub b { font-weight: 700; }
  .plot { margin-top: 16px; }
  .hist { margin-top: 10px; }
  .all { width: 100%; padding: 12px; font-size: 14px; font-weight: 600; color: var(--ink-2); border-top: 1px solid var(--ring); }
  .quiet { display: flex !important; align-items: center; gap: 14px; width: 100%; text-align: left; }
  .quiet .big { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; flex: none; color: var(--accent); background: var(--accent-soft); }
  .delta { display: inline-flex; align-items: center; gap: 2px; vertical-align: -2px; }
  .quiet b { display: block; font-size: 15px; }
  .quiet small { font-size: 13px; color: var(--muted); }
</style>
