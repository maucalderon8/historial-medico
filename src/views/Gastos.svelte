<script>
  // Health spending: consultas (cost on the cita), estudios (cost on the estudio) and gastos (medicinas and others).
  import { ui, openSheet } from '../lib/db.svelte.js';
  import { allGastos, money, CAT_GASTO, tintOf } from '../lib/schemas.js';
  import { dateShort, monthLabel } from '../lib/format.js';
  import Item from '../components/Item.svelte';
  import Icon from '../components/Icon.svelte';

  const all = $derived(allGastos());
  const years = $derived([...new Set([ui.today.slice(0, 4), ...all.map((g) => g.fecha.slice(0, 4)).filter(Boolean)])].sort().reverse());
  let year = $state(ui.today.slice(0, 4));
  let cat = $state('');
  const inYear = $derived(all.filter((g) => g.fecha.startsWith(year)));
  const list = $derived(cat ? inYear.filter((g) => g.cat === cat) : inYear);
  const total = $derived(inYear.reduce((s, g) => s + g.monto, 0));
  const thisMonth = $derived(all.filter((g) => g.fecha.startsWith(ui.today.slice(0, 7))).reduce((s, g) => s + g.monto, 0));
  const byCat = $derived(Object.keys(CAT_GASTO).map((k) => [k, inYear.filter((g) => g.cat === k).reduce((s, g) => s + g.monto, 0)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]));
  const months = $derived(Array.from({ length: 12 }, (_, i) => {
    const m = `${year}-${String(i + 1).padStart(2, '0')}`;
    return { m, v: inYear.filter((g) => g.fecha.startsWith(m)).reduce((s, g) => s + g.monto, 0) };
  }));
  const maxM = $derived(Math.max(1, ...months.map((x) => x.v)));
  const groups = $derived.by(() => {
    const out = [];
    for (const g of list) {
      const label = g.fecha ? monthLabel(g.fecha) : 'Sin fecha';
      const last = out.at(-1);
      if (last?.label === label) { last.items.push(g); last.sum += g.monto; } else out.push({ label, items: [g], sum: g.monto });
    }
    return out;
  });
  const MES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
</script>

{#if years.length > 1}
  <div class="chips years">
    {#each years as y (y)}<button class="chip" class:sel={y === year} onclick={() => (year = y)}>{y}</button>{/each}
  </div>
{/if}

<div class="dash-grid">
  <div class="col">
    <div class="card sum">
      <span class="eyebrow">Gasto en salud {year}</span>
      <div class="hero md num">{money(total) || '$0'}</div>
      {#if year === ui.today.slice(0, 4)}<span class="sub">Este mes: <b>{money(thisMonth) || '$0'}</b></span>{/if}
      <div class="bars" aria-label="Gasto por mes">
        {#each months as x, i (x.m)}
          <span class="bar" title="{monthLabel(x.m + '-01')}: {money(x.v)}"><i style:height="{(x.v / maxM) * 100}%" class:cur={x.m === ui.today.slice(0, 7)}></i><small>{MES[i]}</small></span>
        {/each}
      </div>
    </div>

    {#if byCat.length}
      <div class="card cats">
        {#each byCat as [k, v] (k)}
          <button class="cat" class:sel={cat === k} onclick={() => (cat = cat === k ? '' : k)}>
            <span class="ci"><Icon name={CAT_GASTO[k][0]} size={17} /></span>
            <span class="cl"><b>{CAT_GASTO[k][1]}</b><span class="track"><i style:width="{(v / total) * 100}%"></i></span></span>
            <span class="cv num">{money(v)}<small>{Math.round((v / total) * 100)}%</small></span>
          </button>
        {/each}
      </div>
    {/if}
    <p class="note">Incluye el costo que anotas en citas y estudios, y las compras de medicinas. En una medicina, usa “Registrar compra” cada vez que la compres.</p>
  </div>

  <div class="col">
    {#if !list.length}
      <div class="empty">
        <div class="big"><Icon name="wallet" size={30} /></div>
        <b>Sin gastos en {year}{cat ? ` de ${CAT_GASTO[cat][1].toLowerCase()}` : ''}</b>
        <button class="pill dark add" onclick={() => openSheet('gastos')}><Icon name="plus" size={18} />Nuevo gasto</button>
      </div>
    {:else}
      {#if cat}<button class="chip sel clear" onclick={() => (cat = '')}>{CAT_GASTO[cat][1]} <Icon name="x" size={14} /></button>{/if}
      {#each groups as g (g.label)}
        <h2 class="section-title">{g.label}<small>{money(g.sum)}</small></h2>
        <div class="list-card">
          {#each g.items as x (x.kind + x.it.id)}
            <Item r={{ icon: CAT_GASTO[x.cat][0], tint: tintOf(x.doctor), title: x.title, sub: [CAT_GASTO[x.cat][1], dateShort(x.fecha)].filter(Boolean).join(' · '), side: money(x.monto) }} onclick={() => openSheet('detail', x.it, { kind: x.kind })} />
          {/each}
        </div>
      {/each}
    {/if}
  </div>
</div>

<style>
  .years { margin-bottom: 12px; }
  .chip.sel { background: var(--accent); color: var(--on-accent); box-shadow: none; }
  .sum .sub b { font-weight: 700; }
  .bars { display: grid; grid-template-columns: repeat(12, 1fr); gap: 6px; height: 110px; margin-top: 18px; align-items: end; }
  .bar { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 4px; }
  .bar i { width: 100%; max-width: 22px; min-height: 3px; border-radius: 6px 6px 3px 3px; background: color-mix(in srgb, var(--accent) 35%, var(--card-2)); }
  .bar i.cur { background: var(--accent); }
  .bar small { font-size: 10.5px; color: var(--muted); font-weight: 600; }
  .cats { padding: 6px 0 !important; }
  .cat { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 18px; text-align: left; }
  .cat + .cat { border-top: 1px solid var(--line); }
  .cat.sel { background: var(--card-2); }
  .ci { width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center; flex: none; color: var(--accent); background: var(--accent-soft); }
  .cl { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .cl b { font-size: 14.5px; }
  .track { height: 6px; border-radius: 99px; background: var(--card-2); overflow: hidden; }
  .track i { display: block; height: 100%; border-radius: 99px; background: var(--accent); }
  .cv { display: flex; flex-direction: column; align-items: flex-end; font-weight: 700; font-size: 15px; flex: none; }
  .cv small { font-size: 11.5px; color: var(--muted); font-weight: 600; }
  .note { font-size: 13px; color: var(--muted); margin: 12px 4px; }
  .clear { display: inline-flex; align-items: center; gap: 4px; margin: 4px 0 0; }
  .add { margin-top: 16px; }
</style>
