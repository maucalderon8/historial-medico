<script>
  // Generic section: search, filter, grouped list. Tapping a row opens its detail.
  import { db, openSheet, patchItem, doctorName } from '../lib/db.svelte.js';
  import { SCHEMAS, completeReminder } from '../lib/schemas.js';
  import { norm } from '../lib/format.js';
  import Item from '../components/Item.svelte';
  import Icon from '../components/Icon.svelte';
  import LabValores from '../components/LabValores.svelte';

  let { kind } = $props();
  const s = $derived(SCHEMAS[kind]);
  const FKEY = `salud.v1.filter.${kind}`;
  let filter = $state(sessionStorage.getItem(FKEY) || s.filters?.[0].id);
  let q = $state('');
  let doc = $state('');
  $effect(() => sessionStorage.setItem(FKEY, filter || ''));

  const f = $derived(s.filters?.find((x) => x.id === filter) || s.filters?.[0]);
  const showDoc = $derived(db.doctores.length > 1 && s.fields.some((x) => x.type === 'doctor'));
  const all = $derived(s.items ? s.items() : db[kind]);
  const items = $derived.by(() => {
    let list = all.filter((it) => !f || f.fn(it));
    if (doc) list = list.filter((it) => it.doctor === doc);
    if (q.trim()) {
      const n = norm(q);
      list = list.filter((it) => norm(JSON.stringify(it) + ' ' + doctorName(it.doctor)).includes(n));
    }
    return list.sort((a, b) => s.sort(a, b, filter));
  });
  const groups = $derived.by(() => {
    if (!s.group) return [{ label: '', items }];
    const out = [];
    for (const it of items) {
      const label = s.group(it);
      const last = out[out.length - 1];
      if (last?.label === label) last.items.push(it);
      else out.push({ label, items: [it] });
    }
    return out;
  });
  const counts = $derived(Object.fromEntries((s.filters || []).map((x) => [x.id, all.filter(x.fn).length])));

  function check(it) {
    if (kind === 'recordatorios') it.hecho ? patchItem(kind, it.id, { hecho: false }) : completeReminder(it);
  }
</script>

<div class="tools">
  {#if s.filters}
    <div class="seg" class:four={s.filters.length > 3}>
      {#each s.filters as x (x.id)}
        <button class:on={x.id === filter} onclick={() => (filter = x.id)}>{x.label}{#if counts[x.id] && x.id !== 'todos' && x.id !== 'todas'}<small>{counts[x.id]}</small>{/if}</button>
      {/each}
    </div>
  {/if}
  {#if (all.length > 5 || q) && !f?.view}
    <label class="search"><Icon name="search" size={18} /><input type="search" bind:value={q} placeholder="Buscar en {s.label.toLowerCase()}" /></label>
  {/if}
  {#if showDoc && !f?.view}
    <div class="chips">
      <button class="chip" class:sel={!doc} onclick={() => (doc = '')}>Todos</button>
      {#each db.doctores as d (d.id)}
        <button class="chip" class:sel={doc === d.id} onclick={() => (doc = doc === d.id ? '' : d.id)}>
          <i class="status-dot" style:background="var(--c{d.color ?? 0})"></i>{d.nombre}
        </button>
      {/each}
    </div>
  {/if}
</div>

{#if f?.view === 'valores'}
  <LabValores />
{:else if !items.length}
  <div class="empty">
    <div class="big"><Icon name={s.icon} size={30} /></div>
    {#if q || doc}
      <b>Sin resultados</b>Prueba con otra búsqueda.
    {:else if all.length}
      <b>Nada por aquí</b>{f?.label ? `No hay ${s.label.toLowerCase()} en “${f.label}”.` : ''}
    {:else}
      <b>Aún no tienes {s.label.toLowerCase()}</b>
      <button class="pill dark add" onclick={() => openSheet(kind)}><Icon name="plus" size={18} />{s.new}</button>
    {/if}
  </div>
{:else}
  {#each groups as g (g.label)}
    {#if g.label}<h2 class="section-title">{g.label}<small>{g.items.length}</small></h2>{/if}
    <div class="list-card" class:first={!g.label}>
      {#each g.items as it ((it._kind || kind) + it.id)}
        <Item r={s.row(it)} onclick={() => openSheet('detail', it, { kind: it._kind || kind })} oncheck={() => check(it)} />
      {/each}
    </div>
  {/each}
{/if}

<style>
  .tools { display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px; }
  .seg button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
  .seg.four button { font-size: 14px; padding-left: 4px; padding-right: 4px; gap: 4px; }
  .seg small { font-size: 11.5px; font-weight: 700; min-width: 20px; height: 18px; padding: 0 5px; border-radius: 99px; background: var(--card-2); color: var(--muted); display: inline-grid; place-items: center; }
  .seg button.on small { background: var(--accent); color: var(--on-accent); }
  .search { display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 14px; border-radius: 14px; background: var(--card); box-shadow: 0 0 0 1px var(--ring); color: var(--muted); }
  .search input { flex: 1; border: 0; outline: 0; background: none; font-size: 16px; color: var(--ink); }
  .chips { margin: 0 -2px; }
  .chip.sel { background: var(--accent); color: var(--on-accent); box-shadow: none; }
  .list-card.first { margin-top: 4px; }
  .add { margin-top: 16px; }
</style>
