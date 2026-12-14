<script>
  import { db, openSheet } from '../lib/db.svelte.js';
  import { SCHEMAS, MEDICIONES, medLabel } from '../lib/schemas.js';
  import { dateShort } from '../lib/format.js';
  import Item from '../components/Item.svelte';
  import LineChart from '../components/LineChart.svelte';
  import Icon from '../components/Icon.svelte';

  const s = SCHEMAS.mediciones;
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
  <div class="empty">
    <div class="big">📈</div>
    <b>Lleva el control de tus números</b>
    Peso, presión, glucosa, oxigenación… y mira cómo cambian.
    <button class="pill dark add" onclick={() => openSheet('mediciones')}><Icon name="plus" size={18} />Nueva medición</button>
  </div>
{:else}
  <div class="chips">
    {#each types as t (t)}
      <button class="chip" class:sel={t === cur} onclick={() => (tipo = t)}>{MEDICIONES[t]?.emoji} {MEDICIONES[t]?.label}</button>
    {/each}
  </div>

  <div class="card chart">
    <span class="eyebrow">{MEDICIONES[cur]?.label} · última</span>
    <div class="hero md num">{list[0].valor} <small>{MEDICIONES[cur]?.unit}</small></div>
    <span class="sub">
      {dateShort(list[0].fecha)}
      {#if delta !== null && delta !== 0}· <b class:up={delta > 0}>{delta > 0 ? '▲' : '▼'} {Math.abs(Math.round(delta * 10) / 10)}</b> vs. anterior{/if}
    </span>
    {#if points.length >= 2}<div class="plot"><LineChart {points} /></div>{/if}
  </div>

  <h2 class="section-title">Historial<small>{list.length}</small></h2>
  <div class="list-card">
    {#each list as m (m.id)}
      <Item r={s.row(m)} onclick={() => openSheet('detail', m, { kind: 'mediciones' })} />
    {/each}
  </div>
{/if}

<style>
  .chips { margin: 0 -2px 14px; }
  .chip.sel { background: var(--accent); color: var(--on-accent); box-shadow: none; }
  .chart .hero small { font-size: 16px; color: var(--muted); font-weight: 600; }
  .chart .sub b { font-weight: 700; }
  .plot { margin-top: 16px; }
  .add { margin-top: 16px; }
</style>
