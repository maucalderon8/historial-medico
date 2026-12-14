<script>
  // Read-only view of one record with its quick actions.
  import { byId, openSheet, closeSheet, removeItem } from '../lib/db.svelte.js';
  import { SCHEMAS } from '../lib/schemas.js';
  import { openFile } from '../lib/files.js';
  import Icon from './Icon.svelte';
  import DoctorHistorial from './DoctorHistorial.svelte';

  let { item, kind } = $props();
  const s = SCHEMAS[kind];
  // Live record, so quick actions (e.g. "Confirmada") show their effect right away.
  const it = $derived(byId(kind, item.id) || item);
  const r = $derived(s.row(it));
  const lines = $derived(s.detail(it).filter(([, val]) => val));
  const acts = $derived(s.actions(it).filter(Boolean));

  function run(a) {
    a.run();
    // Actions that open another sheet replace this one; the rest keep it open.
  }
  function del() {
    if (!confirm(`¿Eliminar "${s.title(it)}"?`)) return;
    removeItem(kind, it.id);
    closeSheet();
  }
</script>

<div class="head" style:--t={r.tint}>
  {#if r.date}
    <span class="ico cal"><small>{new Date(r.date + 'T00:00').toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')}</small><b>{+r.date.slice(8)}</b></span>
  {:else}
    <span class="ico">{#if r.initials}{r.initials}{:else}<Icon name={r.icon || s.icon} size={26} />{/if}</span>
  {/if}
  <div>
    <h3>{r.title}</h3>
    {#if r.badge?.[0]}<span class="badge {r.badge[1]}">{r.badge[0]}</span>{/if}
  </div>
</div>

{#if acts.length}
  <div class="actions acts">
    {#each acts as a}
      {#if a.href}
        <a class="pill" href={a.href} target={a.href.startsWith('http') ? '_blank' : undefined} rel="noopener"><Icon name={a.icon} size={17} />{a.label}</a>
      {:else}
        <button class="pill" onclick={() => run(a)}><Icon name={a.icon} size={17} />{a.label}</button>
      {/if}
    {/each}
  </div>
{/if}

{#if it.fileId}
  <button class="file" onclick={() => openFile(it.fileId, it.fileName)}>
    <span class="fi"><Icon name="file" size={22} /></span>
    <span class="fn"><b>{it.fileName || 'Archivo'}</b><small>Toca para abrir</small></span>
    <Icon name="right" size={18} />
  </button>
{/if}

{#if lines.length}
  <dl>
    {#each lines as [label, val]}
      <div><dt>{label}</dt><dd>{val}</dd></div>
    {/each}
  </dl>
{/if}

{#if kind === 'doctores'}<DoctorHistorial id={it.id} />{/if}

<div class="save-bar two">
  <button class="btn ghost" onclick={() => openSheet(kind, it)}><Icon name="edit" size={18} />Editar</button>
  <button class="btn ghost danger-ghost" onclick={del} aria-label="Eliminar"><Icon name="trash" size={18} /></button>
</div>

<style>
  .head { display: flex; align-items: center; gap: 14px; margin: 6px 0 16px; }
  .ico { width: 54px; height: 54px; border-radius: 16px; display: grid; place-items: center; font-size: 20px; font-weight: 700; color: color-mix(in srgb, var(--t) 85%, var(--ink)); background: color-mix(in srgb, var(--t) 16%, var(--card)); flex: none; }
  .cal { display: flex; flex-direction: column; line-height: 1; gap: 2px; box-shadow: inset 4px 0 0 var(--t); }
  .cal small { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; }
  .cal b { font-size: 22px; color: var(--ink); }
  h3 { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; margin-bottom: 4px; }
  .acts { margin-bottom: 16px; }
  .file { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 14px; border-radius: 16px; background: var(--card-2); box-shadow: 0 0 0 1px var(--ring); text-align: left; margin-bottom: 16px; }
  .fi { width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; background: var(--card); color: var(--c0); }
  .fn { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .fn b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fn small { color: var(--muted); font-size: 12.5px; }
  dl { margin: 0; background: var(--card-2); border-radius: 16px; overflow: hidden; }
  dl div { padding: 11px 14px; }
  dl div + div { box-shadow: inset 0 1px 0 var(--line); }
  dt { font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
  dd { margin: 3px 0 0; font-size: 15.5px; white-space: pre-wrap; word-break: break-word; }
  .two { display: grid; grid-template-columns: 1fr 60px; gap: 10px; }
  .danger-ghost { color: var(--bad-ink); }
</style>
