<script>
  // Search across every section at once. Results are grouped by section; tapping one opens it.
  import { db, openSheet, doctorName } from '../lib/db.svelte.js';
  import { SCHEMAS } from '../lib/schemas.js';
  import { norm, dateLong } from '../lib/format.js';
  import Item from './Item.svelte';
  import Icon from './Icon.svelte';

  let { q = $bindable('') } = $props();
  const KINDS = ['citas', 'doctores', 'estudios', 'medicamentos', 'archivos', 'recordatorios', 'mediciones', 'gastos'];
  const SKIP = new Set(['id', 'fileId', 'created', 'updated', 'color', 'doctor', 'tipo', 'rating', 'activo', 'hecho', 'pagado']);
  let open = $state({});

  const text = (it) =>
    norm(
      Object.entries(it)
        .filter(([k, v]) => !SKIP.has(k) && (typeof v === 'string' || typeof v === 'number'))
        .map(([k, v]) => (/^(fecha|limite|inicio|fin)$/.test(k) && v ? `${v} ${dateLong(v)}` : v))
        .join(' ') + ' ' + doctorName(it.doctor)
    );

  const groups = $derived.by(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return KINDS.map((k) => {
      const s = SCHEMAS[k];
      const items = db[k].filter((it) => {
        const t = text(it);
        return words.every((w) => t.includes(w));
      });
      return { k, s, items: [...items].sort(s.sort) };
    }).filter((g) => g.items.length);
  });
  const total = $derived(groups.reduce((n, g) => n + g.items.length, 0));
</script>

<label class="search">
  <Icon name="search" size={19} />
  <input type="search" bind:value={q} placeholder="Buscar citas, doctores, estudios, medicinas…" enterkeyhint="search" />
  {#if q}<button class="clear" onclick={() => (q = '')} aria-label="Borrar búsqueda"><Icon name="close" size={16} /></button>{/if}
</label>

{#if q.trim()}
  <div class="results">
    {#if !total}
      <div class="card none">Nada coincide con “{q.trim()}”.</div>
    {/if}
    {#each groups as g (g.k)}
      <h2 class="section-title"><span>{g.s.label} <small>{g.items.length}</small></span></h2>
      <div class="list-card">
        {#each open[g.k] ? g.items : g.items.slice(0, 4) as it (it.id)}
          <Item r={g.s.row(it)} onclick={() => openSheet('detail', it, { kind: g.k })} />
        {/each}
        {#if g.items.length > 4}
          <button class="more" onclick={() => (open[g.k] = !open[g.k])}>{open[g.k] ? 'Ver menos' : `Ver ${g.items.length - 4} más`}</button>
        {/if}
      </div>
    {/each}
  </div>
{/if}

<style>
  .search { display: flex; align-items: center; gap: 10px; height: 50px; padding: 0 8px 0 16px; border-radius: 16px; background: var(--card); box-shadow: var(--shadow), 0 0 0 1px var(--ring); color: var(--muted); transition: box-shadow .15s; }
  .search:focus-within { box-shadow: 0 0 0 2px var(--accent); color: var(--accent); }
  .search input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: none; font-size: 16px; color: var(--ink); -webkit-appearance: none; appearance: none; }
  .search input::-webkit-search-cancel-button { display: none; }
  .search input::placeholder { color: var(--muted); }
  .clear { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; color: var(--muted); background: var(--card-2); flex: none; }
  .results { margin-top: 4px; }
  .results .section-title:first-child { margin-top: 22px; }
  .none { margin-top: 16px; color: var(--muted); text-align: center; }
  .more { width: 100%; padding: 12px 16px; font-size: 14px; font-weight: 600; color: var(--ink-2); text-align: left; }
</style>
