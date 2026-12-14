<script>
  import { snapshot, replaceAll, resetLocal, recordCount, closeSheet, toast, KINDS, openSheet } from '../lib/db.svelte.js';
  import { todayStr } from '../lib/format.js';
  import { sync } from '../lib/sync.svelte.js';
  import { exportFiles, importFiles, clearFiles } from '../lib/files.js';
  import { canNotify, notifyOn, askNotify } from '../lib/notify.js';
  import Account from './Account.svelte';
  import CalendarLink from './CalendarLink.svelte';
  import { getTheme, setTheme } from '../lib/theme.js';

  let theme = $state(getTheme());
  $effect(() => setTheme(theme));

  const standalone = typeof window !== 'undefined' && (window.navigator.standalone || matchMedia('(display-mode: standalone)').matches);
  let notif = $state(notifyOn());
  let busy = $state(false);

  async function exportData() {
    busy = true;
    try {
      const data = snapshot();
      const ids = KINDS.flatMap((k) => data[k].map((r) => r.fileId).filter(Boolean));
      const files = await exportFiles(ids);
      const blob = new Blob([JSON.stringify({ app: 'mi-salud', version: 2, data, files })], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `mi-salud-${todayStr()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('Respaldo descargado');
    } finally {
      busy = false;
    }
  }

  async function importData(e) {
    const f = e.currentTarget.files?.[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      // Also accepts backups of the first version (historial-medico).
      const data = j.app === 'mi-salud' ? j.data : j.app === 'historial-medico' ? j.data : null;
      if (!data) throw new Error();
      if (!confirm(`Se reemplazarán los datos actuales${sync.loggedIn ? ' (aquí y en tu cuenta)' : ''} con los del respaldo. ¿Continuar?`)) return;
      busy = true;
      await importFiles(j.files);
      replaceAll(data);
      toast('Respaldo restaurado');
      closeSheet();
    } catch {
      toast('Ese archivo no es un respaldo válido');
    } finally {
      busy = false;
    }
  }

  async function enableNotif() {
    const r = await askNotify();
    notif = r === 'granted';
    toast(r === 'granted' ? 'Notificaciones activadas' : r === 'unsupported' ? 'Instala la app en tu pantalla de inicio para recibir avisos' : 'Permiso denegado');
  }

  async function wipe() {
    if (!confirm(`¿Borrar TODOS tus datos${sync.loggedIn ? ', también en tu cuenta' : ''}? No se puede deshacer.`) || !confirm('¿Seguro? Descarga un respaldo antes si lo necesitas.')) return;
    replaceAll({});
    if (!sync.loggedIn) {
      resetLocal();
      await clearFiles();
    }
    toast('Datos borrados');
    closeSheet();
  }
</script>

{#if sync.cloud}<Account />{/if}
{#if sync.cloud && sync.loggedIn}<CalendarLink />{/if}

<h3>Apariencia</h3>
<div class="seg theme">
  {#each [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']] as [k, l] (k)}
    <button class:on={theme === k} onclick={() => (theme = k)}>{l}</button>
  {/each}
</div>
<p class="note">Automático sigue el modo claro u oscuro de tu celular.</p>

<h3>Avisos</h3>
<div class="list">
  <button onclick={enableNotif} disabled={notif || !canNotify()}>
    Notificaciones<span>{notif ? 'Activadas' : canNotify() ? 'Activar' : 'No disponibles aquí'}</span>
  </button>
</div>
<p class="note">Te avisa de citas (un día antes y el mismo día), y pendientes con fecha mientras la app está abierta o instalada. Para avisos garantizados conecta tu calendario.</p>

<h3>Tus datos</h3>
<p class="note">{sync.loggedIn ? `${recordCount()} registros, guardados aquí y respaldados en tu cuenta.` : `Se guardan solo en este dispositivo (${recordCount()} registros). Descarga un respaldo de vez en cuando.`}</p>
<div class="list">
  <button onclick={() => openSheet('resumen')}>Resumen para el doctor<span>imprimir o PDF</span></button>
  <button onclick={exportData} disabled={busy}>Descargar respaldo<span>{busy ? 'preparando…' : '.json con archivos'}</span></button>
  <label>Restaurar respaldo<span>.json</span><input type="file" accept="application/json,.json" onchange={importData} hidden /></label>
  <button class="danger" onclick={wipe}>Borrar todos los datos</button>
</div>

{#if !standalone}
  <h3>Instalar como app</h3>
  <ol class="steps">
    <li><b>iPhone:</b> abre esta página en Safari → <b>Compartir</b> → <b>Agregar a inicio</b>.</li>
    <li><b>Android:</b> en Chrome → menú <b>⋮</b> → <b>Instalar app</b>.</li>
  </ol>
{/if}

<style>
  h3 { font-size: 13px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; margin: 28px 2px 6px; }
  h3:first-child { margin-top: 8px; }
  .note { font-size: 13px; color: var(--muted); margin: 8px 2px 10px; }
  .list { border-radius: 16px; overflow: hidden; background: var(--card-2); }
  .list > * { display: flex; justify-content: space-between; align-items: center; width: 100%; height: 52px; padding: 0 16px; font-size: 16px; font-weight: 500; cursor: pointer; text-align: left; }
  .list > * + * { box-shadow: inset 0 1px 0 var(--line); }
  .list span { color: var(--muted); font-size: 13px; }
  .list .danger { color: var(--bad-ink); }
  .list button:disabled { cursor: default; }
  .steps { margin: 0; padding: 12px 16px 12px 34px; background: var(--card-2); border-radius: 16px; line-height: 1.8; font-size: 15px; }
</style>
