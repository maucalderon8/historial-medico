<script>
  import { db, ui, openSheet, patchItem } from '../lib/db.svelte.js';
  import { streak } from '../lib/schemas.js';
  import { addDays, parseD } from '../lib/format.js';
  import Icon from '../components/Icon.svelte';

  const week = $derived(Array.from({ length: 7 }, (_, i) => addDays(ui.today, i - 6)));
  const last30 = (h) => Array.from({ length: 30 }, (_, i) => addDays(ui.today, -i)).filter((d) => h.log?.[d]).length;

  function toggle(h, d) {
    const log = { ...(h.log || {}) };
    if (log[d]) delete log[d];
    else log[d] = true;
    patchItem('habitos', h.id, { log });
  }
</script>

{#if !db.habitos.length}
  <div class="empty">
    <div class="big">🌱</div>
    <b>Pequeños hábitos, grandes cambios</b>
    Caminar, tomar agua, dormir 8 horas, medir tu presión…
    <button class="pill dark add" onclick={() => openSheet('habitos')}><Icon name="plus" size={18} />Nuevo hábito</button>
  </div>
{:else}
  <div class="grid">
    {#each db.habitos as h (h.id)}
      <div class="card habit">
        <button class="top" onclick={() => openSheet('habitos', h)}>
          <span class="em">{h.emoji || '✨'}</span>
          <span class="nm"><b>{h.nombre}</b><small>{[h.momento, `${last30(h)}/30 días`].filter(Boolean).join(' · ')}</small></span>
          <span class="st"><b class="num">{streak(h)}</b><small>🔥 racha</small></span>
        </button>
        <div class="week">
          {#each week as d (d)}
            <button class="day" class:on={h.log?.[d]} class:today={d === ui.today} onclick={() => toggle(h, d)} aria-label="Marcar {d}">
              <small>{parseD(d).toLocaleDateString('es-MX', { weekday: 'narrow' })}</small>
              <b>{+d.slice(8)}</b>
            </button>
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/if}

<style>
  .grid { display: grid; gap: 14px; }
  @media (min-width: 1000px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .grid .card { margin: 0; }
  .top { display: flex; align-items: center; gap: 12px; width: 100%; text-align: left; }
  .em { width: 44px; height: 44px; border-radius: 14px; background: var(--card-2); display: grid; place-items: center; font-size: 22px; flex: none; }
  .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .nm b { font-size: 16px; }
  .nm small { font-size: 12.5px; color: var(--muted); text-transform: capitalize; }
  .st { display: flex; flex-direction: column; align-items: flex-end; }
  .st b { font-size: 24px; font-weight: 700; line-height: 1; }
  .st small { font-size: 11px; color: var(--muted); }
  .week { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; margin-top: 14px; }
  .day { height: 54px; border-radius: 14px; background: var(--card-2); display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.1; transition: background .15s, transform .12s var(--ease); }
  .day:active { transform: scale(.9); }
  .day small { font-size: 10.5px; color: var(--muted); font-weight: 700; text-transform: uppercase; }
  .day b { font-size: 16px; }
  .day.today { box-shadow: inset 0 0 0 1.5px var(--ink); }
  .day.on { background: var(--good); color: #fff; }
  .day.on small { color: rgba(255, 255, 255, .8); }
  .add { margin-top: 16px; }
</style>
