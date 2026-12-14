<script>
  // Mi perfil: a table of the latest lab results and one trend chart per analyte.
  import { db, openSheet } from '../lib/db.svelte.js';
  import { dateShort } from '../lib/format.js';
  import { labSeries, fmtLab, flag } from '../lib/lab.js';
  import LineChart from './LineChart.svelte';
  import Icon from './Icon.svelte';

  const COLS = 4;
  const series = $derived(labSeries(db.estudios));
  // The most recent result dates, shown oldest → newest so the table reads like the charts.
  const dates = $derived([...new Set(series.flatMap((s) => s.pts.map((p) => p.d)))].sort().slice(-COLS));
  const cell = (s, d) => s.pts.filter((p) => p.d === d).at(-1);
  const trend = $derived(series.filter((s) => s.pts.length >= 2));
  const outCount = $derived(series.filter((s) => flag(s.pts.at(-1).a, s.pts.at(-1).r || s.ref)).length);
</script>

{#if !series.length}
  <button class="card quiet" onclick={() => openSheet('estudios', null, { preset: { estado: 'realizado' } })}>
    <span class="big"><Icon name="flask" size={22} /></span>
    <span><b>Registra los valores de tus estudios</b><small>Anota en cada estudio sus valores (glucosa, colesterol…) y aquí verás tabla y gráficas de cómo cambian.</small></span>
  </button>
{:else}
  <div class="card tbl-card">
    {#if outCount}<p class="note"><Icon name="alert" size={15} />{outCount === 1 ? '1 valor fuera' : `${outCount} valores fuera`} del rango de referencia en tu último resultado.</p>{/if}
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th class="an">Análisis</th>
            {#each dates as d}<th class="num">{dateShort(d)}</th>{/each}
            <th class="ref">Referencia</th>
          </tr>
        </thead>
        <tbody>
          {#each series as s (s.name)}
            <tr>
              <th class="an">{s.name}{#if s.unit}<small>{s.unit}</small>{/if}</th>
              {#each dates as d}
                {@const p = cell(s, d)}
                {@const fl = p ? flag(p.a, p.r || s.ref) : ''}
                <td class="num" class:out={fl}>
                  {#if p}<button onclick={() => openSheet('detail', p.e, { kind: 'estudios' })}>{fmtLab(p.a)}{#if fl}<i>{fl === 'alto' ? '↑' : '↓'}</i>{/if}</button>{:else}<span class="nil">—</span>{/if}
                </td>
              {/each}
              <td class="ref">{s.ref || '—'}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  {#if trend.length}
    <div class="charts">
      {#each trend as s (s.name)}
        {@const last = s.pts.at(-1)}
        {@const fl = flag(last.a, last.r || s.ref)}
        <div class="card ch">
          <div class="hd">
            <span><b>{s.name}</b><small>{s.pts.length} resultados{s.ref ? ` · Ref. ${s.ref}` : ''}</small></span>
            <b class="num v" class:out={fl}>{fmtLab(last.a)}<small>{s.unit || ''}</small></b>
          </div>
          <LineChart points={s.pts.map((p) => ({ d: p.d, a: p.a }))} />
        </div>
      {/each}
    </div>
  {/if}
{/if}

<style>
  .quiet { display: flex; align-items: center; gap: 14px; width: 100%; text-align: left; }
  .quiet .big { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 14px; background: var(--accent-soft); color: var(--accent); flex: none; }
  .quiet b { display: block; font-size: 15px; }
  .quiet small { display: block; font-size: 13px; color: var(--muted); margin-top: 2px; }
  .tbl-card { padding: 6px 0 !important; overflow: hidden; }
  .note { display: flex; align-items: center; gap: 6px; margin: 8px 18px 6px; font-size: 13px; font-weight: 600; color: var(--bad-ink); }
  .scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { padding: 10px 12px; text-align: right; white-space: nowrap; }
  thead th { font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .03em; }
  tbody tr + tr > * { border-top: 1px solid var(--line); }
  .an { text-align: left; position: sticky; left: 0; background: var(--card); padding-left: 18px; min-width: 130px; white-space: normal; }
  tbody .an { font-weight: 600; }
  .an small { display: block; font-size: 11.5px; color: var(--muted); font-weight: 500; }
  td button { font: inherit; font-weight: 700; color: var(--ink); padding: 2px 4px; border-radius: 6px; }
  td.out button { color: var(--bad-ink); }
  td i { font-style: normal; margin-left: 2px; }
  .nil { color: var(--muted); }
  .ref { color: var(--muted); font-size: 12.5px; padding-right: 18px; }
  .charts { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; margin-top: 14px; }
  .charts .card { margin: 0; }
  .ch .hd { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 6px; }
  .ch .hd span { min-width: 0; }
  .ch .hd b { display: block; font-size: 15px; }
  .ch .hd small { font-size: 12px; color: var(--muted); }
  .ch .v { font-size: 20px; flex: none; }
  .ch .v small { font-size: 12px; color: var(--muted); margin-left: 3px; font-weight: 600; }
  .ch .v.out { color: var(--bad-ink); }
</style>
