<script>
  // Everything with one doctor: upcoming and past citas (with what they said), estudios, recetas, documentos and gastos.
  import { db, ui, openSheet } from '../lib/db.svelte.js';
  import { CITA_ACTIVA, money, allGastos } from '../lib/schemas.js';
  import { dateShort, time12 } from '../lib/format.js';
  import Icon from './Icon.svelte';

  let { id } = $props();
  const t = $derived(ui.today);
  const one = (s) => (s || '').split('\n').find(Boolean) || '';

  const rows = $derived.by(() => {
    const out = [];
    for (const c of db.citas.filter((x) => x.doctor === id)) {
      const st = c.estado === 'cancelada' ? 'Cancelada' : '';
      out.push({ kind: 'citas', it: c, d: c.fecha, icon: 'citas', title: c.motivo ? `Cita · ${c.motivo}` : 'Cita', sub: [time12(c.hora), st, one(c.notas)].filter(Boolean).join(' · '), future: CITA_ACTIVA(c) && c.fecha >= t });
    }
    for (const e of db.estudios.filter((x) => x.doctor === id)) out.push({ kind: 'estudios', it: e, d: e.fecha || '', icon: 'flask', title: e.nombre, sub: e.estado === 'realizado' || e.estado === 'entregado' ? (e.valores?.length ? `${e.valores.length} ${e.valores.length === 1 ? 'valor' : 'valores'}` : 'Hecho') : 'Agendado', future: e.fecha >= t && e.estado !== 'realizado' && e.estado !== 'entregado' });
    for (const m of db.medicamentos.filter((x) => x.doctor === id)) out.push({ kind: 'medicamentos', it: m, d: m.inicio || '', icon: 'receta', title: `Receta · ${m.nombre}`, sub: [m.dosis, m.activo ? 'La tomo' : 'Suspendida'].filter(Boolean).join(' · ') });
    for (const a of db.archivos.filter((x) => x.doctor === id)) out.push({ kind: 'archivos', it: a, d: a.fecha || '', icon: 'file', title: a.titulo, sub: 'Documento' });
    return out.sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  });
  const next = $derived(rows.filter((r) => r.future).reverse());
  const past = $derived(rows.filter((r) => !r.future));
  const gasto = $derived(allGastos().filter((g) => g.doctor === id).reduce((s, g) => s + g.monto, 0));
</script>

{#if rows.length || gasto}
  <div class="hist">
    {#if gasto}<p class="tot">Gastado con este doctor: <b>{money(gasto)}</b></p>{/if}
    {#each [['Próximo', next], ['Historial', past]] as [label, list] (label)}
      {#if list.length}
        <h4>{label}</h4>
        <div class="list">
          {#each list as r (r.kind + r.it.id)}
            <button class="r" onclick={() => openSheet('detail', r.it, { kind: r.kind })}>
              <span class="ic"><Icon name={r.icon} size={17} /></span>
              <span class="mt"><b>{r.title}</b>{#if r.sub}<small>{r.sub}</small>{/if}</span>
              {#if r.d}<span class="dt">{dateShort(r.d)}</span>{/if}
            </button>
          {/each}
        </div>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .hist { margin: 4px 0 18px; }
  .tot { font-size: 14px; color: var(--ink-2); margin: 0 2px 6px; }
  h4 { font-size: 12px; font-weight: 700; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; margin: 14px 2px 6px; }
  .list { border-radius: 16px; overflow: hidden; background: var(--card-2); }
  .r { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 14px; text-align: left; }
  .r + .r { box-shadow: inset 0 1px 0 var(--line); }
  .ic { width: 32px; height: 32px; border-radius: 10px; flex: none; display: grid; place-items: center; color: var(--accent); background: var(--card); }
  .mt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .mt b { font-size: 14.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mt small { font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dt { font-size: 12.5px; color: var(--ink-2); font-weight: 600; flex: none; }
</style>
