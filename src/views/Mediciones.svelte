<script>
  // Weight only: last value, trend chart and recent entries.
  import { db, openSheet } from '../lib/db.svelte.js';
  import { SCHEMAS } from '../lib/schemas.js';
  import { dateShort } from '../lib/format.js';
  import Item from '../components/Item.svelte';
  import LineChart from '../components/LineChart.svelte';
  import Icon from '../components/Icon.svelte';

  const s = SCHEMAS.mediciones;
  let all = $state(false);
  const list = $derived(db.mediciones.filter((m) => m.tipo === 'peso').sort(s.sort));
  const kg = (v) => parseFloat(String(v).replace(',', '.'));
  const points = $derived(list.slice(0, 40).reverse().map((m) => ({ d: m.fecha, a: kg(m.valor) })).filter((p) => Number.isFinite(p.a)));
  const lastTwo = $derived(points.slice(-2));
  const delta = $derived(lastTwo.length === 2 ? lastTwo[1].a - lastTwo[0].a : null);
</script>

{#if !list.length}
  <button class="card quiet" onclick={() => openSheet('mediciones')}>
    <span class="big"><Icon name="scale" size={22} /></span>
    <span><b>Registra tu peso</b><small>Toca para anotar el primero y ver cómo cambia.</small></span>
  </button>
{:else}
  <div class="card chart">
    <span class="eyebrow">Último registro · {dateShort(list[0].fecha)}</span>
    <div class="hero md num">{list[0].valor} <small>kg</small></div>
    {#if delta !== null && delta !== 0}
      <span class="sub"><b class="delta"><Icon name={delta > 0 ? 'arrow-up' : 'arrow-down'} size={14} />{Math.abs(Math.round(delta * 10) / 10)} kg</b> vs. el anterior</span>
    {/if}
    {#if points.length >= 2}<div class="plot"><LineChart {points} /></div>{/if}
  </div>

  <div class="list-card hist">
    {#each all ? list : list.slice(0, 3) as m (m.id)}
      <Item r={s.row(m)} onclick={() => openSheet('detail', m, { kind: 'mediciones' })} />
    {/each}
    {#if list.length > 3}
      <button class="all" onclick={() => (all = !all)}>{all ? 'Ver menos' : `Ver los ${list.length} registros`}</button>
    {/if}
  </div>
{/if}

<style>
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
