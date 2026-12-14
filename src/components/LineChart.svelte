<script>
  // Small trend chart. points: [{ d: 'YYYY-MM-DD', a: number, b?: number }] oldest first.
  import { dateShort } from '../lib/format.js';
  let { points, unit = '' } = $props();

  const W = 600, H = 190, L = 40, R = 12, T = 16, B = 26;
  const vals = $derived(points.flatMap((p) => [p.a, p.b]).filter((x) => Number.isFinite(x)));
  const lo = $derived.by(() => { const m = Math.min(...vals), M = Math.max(...vals); const pad = (M - m || Math.abs(M) * 0.05 || 1) * 0.15; return m - pad; });
  const hi = $derived.by(() => { const m = Math.min(...vals), M = Math.max(...vals); const pad = (M - m || Math.abs(M) * 0.05 || 1) * 0.15; return M + pad; });
  const x = (i) => L + (points.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (points.length - 1));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const path = (k) => points.map((p, i) => [x(i), p[k]]).filter(([, v]) => Number.isFinite(v)).map(([xx, v], i) => `${i ? 'L' : 'M'}${xx.toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = (k) => { const d = path(k); return d ? `${d} L${x(points.length - 1)},${H - B} L${x(0)},${H - B} Z` : ''; };
  const ticks = $derived([lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15]);
  const fmt = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
  const last = $derived(points[points.length - 1]);
  const hasB = $derived(points.some((p) => Number.isFinite(p.b)));
</script>

<svg viewBox="0 0 {W} {H}" role="img" aria-label="Tendencia">
  <defs>
    <linearGradient id="g-a" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".22" /><stop offset="1" stop-color="var(--accent)" stop-opacity="0" /></linearGradient>
  </defs>
  {#each ticks as t}
    <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--grid)" stroke-dasharray="3 5" />
    <text x={L - 8} y={y(t) + 4} text-anchor="end">{fmt(t)}</text>
  {/each}
  {#if !hasB}<path d={area('a')} fill="url(#g-a)" />{/if}
  <path d={path('a')} fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
  {#if hasB}<path d={path('b')} fill="none" stroke="var(--c1)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />{/if}
  {#each points as p, i}
    {#if Number.isFinite(p.a)}<circle cx={x(i)} cy={y(p.a)} r={i === points.length - 1 ? 5 : 3} fill="var(--accent)" stroke="var(--card)" stroke-width="2" />{/if}
    {#if Number.isFinite(p.b)}<circle cx={x(i)} cy={y(p.b)} r={i === points.length - 1 ? 5 : 3} fill="var(--c1)" stroke="var(--card)" stroke-width="2" />{/if}
  {/each}
  <text x={L} y={H - 6}>{dateShort(points[0].d)}</text>
  <text x={W - R} y={H - 6} text-anchor="end">{dateShort(last.d)}</text>
</svg>
{#if unit}<span class="u">{unit}</span>{/if}

<style>
  svg { width: 100%; height: auto; display: block; overflow: visible; }
  text { font-size: 12px; fill: var(--muted); font-family: var(--font); }
  .u { font-size: 12px; color: var(--muted); }
</style>
