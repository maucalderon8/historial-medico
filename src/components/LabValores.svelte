<script>
  // Lab values over time, taken from the "Valores del resultado" of every estudio.
  import { db, openSheet } from '../lib/db.svelte.js';
  import { dateShort } from '../lib/format.js';
  import LineChart from './LineChart.svelte';
  import Icon from './Icon.svelte';

  const key = (n) => n.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const series = $derived.by(() => {
    const by = new Map();
    for (const e of db.estudios) {
      for (const x of e.valores || []) {
        const v = parseFloat(String(x.v).replace(',', '.'));
        if (!x.n || !Number.isFinite(v)) continue;
        const k = key(x.n);
        if (!by.has(k)) by.set(k, { name: x.n, unit: x.u, pts: [] });
        by.get(k).pts.push({ d: e.fecha || (e.updated || '').slice(0, 10), a: v, e });
      }
    }
    return [...by.values()]
      .map((s) => ({ ...s, pts: s.pts.sort((a, b) => a.d.localeCompare(b.d)) }))
      .sort((a, b) => b.pts.at(-1).d.localeCompare(a.pts.at(-1).d) || a.name.localeCompare(b.name));
  });
  let open = $state(null);
  const fmt = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 100) / 100);
</script>

{#if !series.length}
  <div class="empty">
    <div class="big"><Icon name="flask" size={30} /></div>
    <b>Aún no hay valores</b>
    Al registrar un estudio hecho, agrega sus valores (glucosa, colesterol…) en "Valores del resultado" y aquí verás cómo cambian.
  </div>
{:else}
  <div class="list-card">
    {#each series as s (s.name)}
      {@const last = s.pts.at(-1)}
      {@const prev = s.pts.at(-2)}
      {@const delta = prev ? last.a - prev.a : null}
      <button class="row" onclick={() => (open = open === s.name ? null : s.name)}>
        <span class="mt"><b>{s.name}</b><small>{dateShort(last.d)}{s.pts.length > 1 ? ` · ${s.pts.length} resultados` : ''}</small></span>
        <span class="val">
          <b class="num">{fmt(last.a)}<small>{s.unit || ''}</small></b>
          {#if delta}<small class="d"><Icon name={delta > 0 ? 'arrow-up' : 'arrow-down'} size={12} />{fmt(Math.abs(delta))}</small>{/if}
        </span>
      </button>
      {#if open === s.name}
        <div class="open">
          {#if s.pts.length >= 2}<LineChart points={s.pts.map((p) => ({ d: p.d, a: p.a }))} />{/if}
          {#each [...s.pts].reverse() as p, i (i)}
            <button class="h" onclick={() => openSheet('detail', p.e, { kind: 'estudios' })}>
              <span>{dateShort(p.d)} · {p.e.nombre}</span><b class="num">{fmt(p.a)} {s.unit || ''}</b>
            </button>
          {/each}
        </div>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .row { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 18px; text-align: left; }
  .row + .row, .open + .row { border-top: 1px solid var(--line); }
  .mt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .mt b { font-size: 15px; }
  .mt small { font-size: 12.5px; color: var(--muted); }
  .val { display: flex; flex-direction: column; align-items: flex-end; flex: none; }
  .val b { font-size: 17px; }
  .val b small { font-size: 12px; color: var(--muted); font-weight: 600; margin-left: 3px; }
  .d { display: inline-flex; align-items: center; gap: 2px; font-size: 12px; color: var(--ink-2); font-weight: 600; }
  .open { padding: 4px 18px 12px; background: var(--card-2); }
  .h { display: flex; justify-content: space-between; width: 100%; padding: 8px 0; font-size: 13.5px; color: var(--ink-2); text-align: left; }
  .h + .h { border-top: 1px solid var(--line); }
  .h b { color: var(--ink); }
</style>
