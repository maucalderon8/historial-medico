<script>
  import { sync, login, logout, syncNow } from '../lib/sync.svelte.js';
  import { toast, closeSheet } from '../lib/db.svelte.js';
  import Icon from './Icon.svelte';

  /** full: rendered as the app's sign-in screen instead of inside Ajustes. */
  let { full = false } = $props();
  let password = $state('');
  let busy = $state(false);

  const STATUS = {
    idle: ['var(--good)', 'Sincronizado'],
    syncing: ['var(--warn)', 'Sincronizando…'],
    offline: ['var(--muted)', 'Sin conexión: se sube al reconectar'],
    error: ['var(--bad)', 'Error al sincronizar']
  };
  const st = $derived(STATUS[sync.status] || STATUS.idle);

  function ago(t) {
    if (!t) return '';
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return 'hace un momento';
    if (s < 3600) return `hace ${Math.round(s / 60)} min`;
    return `hace ${Math.round(s / 3600)} h`;
  }

  async function submit(e) {
    e.preventDefault();
    if (!password) return toast('Escribe tu contraseña');
    busy = true;
    try {
      await login(password);
      password = '';
    } catch (err) {
      toast(navigator.onLine ? err.message : 'Necesitas conexión a internet');
    } finally {
      busy = false;
    }
  }

  async function out() {
    if (!confirm('¿Cerrar sesión en este dispositivo?\n\nPor privacidad se borrarán los datos de este dispositivo. Siguen guardados en tu nube.')) return;
    busy = true;
    try {
      let ok = await logout();
      if (!ok) {
        if (!confirm('Hay cambios que aún no se suben a la nube (¿sin conexión?). Si cierras sesión ahora se perderán.\n\n¿Cerrar sesión de todos modos?')) return;
        ok = await logout({ force: true });
      }
      closeSheet();
      toast('Sesión cerrada');
    } finally {
      busy = false;
    }
  }
</script>

{#if !full}<h3>Nube</h3>{/if}

{#if sync.loggedIn}
  <div class="box">
    <div class="who">
      <span class="avatar"><Icon name="cloud" size={22} /></span>
      <div>
        <b>Tu nube privada</b>
        <span class="state"><i class="status-dot" style:background={st[0]}></i>{st[1]}{sync.status === 'idle' && sync.last ? ` · ${ago(sync.last)}` : ''}</span>
      </div>
    </div>
    {#if sync.status === 'error'}<p class="err">{sync.error}</p>{/if}
    {#if !sync.files}<p class="err">Los archivos se guardan solo en este dispositivo: falta conectar Vercel Blob al proyecto.</p>{/if}
    <div class="row2">
      <button class="btn ghost" onclick={syncNow} disabled={sync.status === 'syncing'}>Sincronizar ahora</button>
      <button class="btn ghost" onclick={out} disabled={busy}>Cerrar sesión</button>
    </div>
  </div>
{:else}
  <form class="box" onsubmit={submit}>
    <input class="input" type="password" bind:value={password} placeholder="Contraseña de la app" autocomplete="current-password" />
    <button class="btn primary" disabled={busy}>{busy ? 'Un momento…' : 'Entrar'}</button>
  </form>
{/if}

<style>
  h3 { font-size: 13px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; margin: 8px 2px 6px; }
  .box { display: grid; gap: 10px; background: var(--card-2); padding: 14px; border-radius: 16px; }
  .box .input { background: var(--card); }
  .who { display: flex; align-items: center; gap: 12px; }
  .who div { display: flex; flex-direction: column; min-width: 0; }
  .avatar { width: 40px; height: 40px; border-radius: 50%; background: var(--card); display: grid; place-items: center; color: var(--accent); flex: none; }
  .state { font-size: 13px; color: var(--ink-2); display: inline-flex; align-items: center; gap: 6px; }
  .err { font-size: 12px; color: var(--bad-ink); word-break: break-word; }
  .row2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
  .row2 .btn { height: 44px; font-size: 15px; background: var(--card); }
</style>
