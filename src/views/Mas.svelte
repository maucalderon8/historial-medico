<script>
  // Mobile "More" screen: every section that doesn't fit in the bottom bar.
  import { db, setTab, openSheet } from '../lib/db.svelte.js';
  import { SCHEMAS } from '../lib/schemas.js';
  import Icon from '../components/Icon.svelte';

  let { sections } = $props();
  const count = (id) => (Array.isArray(db[id]) ? db[id].length : null);
</script>

<div class="grid">
  {#each sections as t (t.id)}
    <button class="card tile" onclick={() => setTab(t.id)}>
      <span class="ic" style:--t={t.tint}><Icon name={t.icon} size={22} /></span>
      <b>{t.label}</b>
      <small>{t.hint}{count(t.id) !== null ? ` · ${count(t.id)}` : ''}</small>
    </button>
  {/each}
  <button class="card tile" onclick={() => openSheet('settings')}>
    <span class="ic" style:--t="var(--muted)"><Icon name="gear" size={22} /></span>
    <b>Ajustes</b>
    <small>Cuenta, avisos, respaldo</small>
  </button>
</div>

<style>
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .tile { margin: 0 !important; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; text-align: left; min-height: 118px; transition: transform .12s var(--ease); }
  .tile:active { transform: scale(.97); }
  .ic { width: 42px; height: 42px; border-radius: 13px; display: grid; place-items: center; color: var(--t); background: color-mix(in srgb, var(--t) 14%, var(--card)); margin-bottom: 8px; }
  .tile b { font-size: 16px; }
  .tile small { font-size: 12.5px; color: var(--muted); }
</style>
