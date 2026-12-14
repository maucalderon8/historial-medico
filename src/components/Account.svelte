<script>
  import { sync, signIn, signUp, resendConfirmation, sendPasswordReset, setNewPassword, signOut, syncNow } from '../lib/sync.svelte.js';
  import { toast, closeSheet } from '../lib/db.svelte.js';

  /** full: rendered as the app's sign-in screen instead of inside Ajustes. */
  let { full = false } = $props();

  let mode = $state('login'); // login | signup | confirm
  let email = $state('');
  let password = $state('');
  let newPassword = $state('');
  let busy = $state(false);

  const STATUS = {
    idle: ['var(--good)', 'Sincronizado'],
    syncing: ['var(--warn)', 'Sincronizando…'],
    offline: ['var(--muted)', 'Sin conexión: se sube al reconectar'],
    error: ['var(--bad)', 'Error al sincronizar']
  };
  const st = $derived(STATUS[sync.status] || STATUS.idle);
  const validEmail = $derived(/^\S+@\S+\.\S+$/.test(email.trim()));

  function ago(t) {
    if (!t) return '';
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return 'hace un momento';
    if (s < 3600) return `hace ${Math.round(s / 60)} min`;
    return `hace ${Math.round(s / 3600)} h`;
  }

  function explain(err) {
    const m = err?.message || '';
    if (/invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos';
    if (/email not confirmed/i.test(m)) {
      mode = 'confirm';
      return 'Primero confirma tu correo';
    }
    if (/already registered/i.test(m)) {
      mode = 'login';
      return 'Ya tienes cuenta con ese correo: inicia sesión';
    }
    // Supabase's built-in mailer allows only a few emails per hour for the whole project.
    if (/email rate limit/i.test(m)) return 'Se alcanzó el límite de correos por hora. Intenta más tarde';
    if (/rate limit|security purposes/i.test(m)) return 'Demasiados intentos. Espera un minuto';
    if (/password/i.test(m)) return 'La contraseña no cumple los requisitos (mínimo 8 caracteres)';
    return navigator.onLine ? 'Algo salió mal. Intenta de nuevo' : 'Necesitas conexión a internet';
  }

  async function run(fn) {
    busy = true;
    try {
      await fn();
    } catch (err) {
      toast(explain(err));
    } finally {
      busy = false;
    }
  }

  function submit(e) {
    e.preventDefault();
    if (!validEmail) return toast('Escribe un correo válido');
    if (password.length < 8) return toast('La contraseña debe tener al menos 8 caracteres');
    run(async () => {
      if (mode === 'signup') {
        const needsConfirm = await signUp(email.trim(), password);
        if (needsConfirm) mode = 'confirm';
      } else {
        await signIn(email.trim(), password);
      }
      password = '';
    });
  }

  const forgot = () => {
    if (!validEmail) return toast('Escribe tu correo arriba primero');
    run(async () => {
      await sendPasswordReset(email.trim());
      toast('Te enviamos un enlace para cambiar tu contraseña');
    });
  };
  const resend = () =>
    run(async () => {
      await resendConfirmation(email.trim());
      toast('Correo de confirmación reenviado');
    });

  function saveNewPassword(e) {
    e.preventDefault();
    if (newPassword.length < 8) return toast('Mínimo 8 caracteres');
    run(async () => {
      await setNewPassword(newPassword);
      newPassword = '';
      toast('Contraseña actualizada. Úsala para entrar en la app');
    });
  }

  async function logout() {
    if (!confirm('¿Cerrar sesión?\n\nPor privacidad se borrarán los datos de este dispositivo. Siguen guardados en tu cuenta.')) return;
    busy = true;
    try {
      let ok = await signOut();
      if (!ok) {
        if (!confirm('Hay cambios que aún no se suben a la nube (¿sin conexión?). Si cierras sesión ahora se perderán.\n\n¿Cerrar sesión de todos modos?')) return;
        ok = await signOut({ force: true });
      }
      closeSheet();
      toast('Sesión cerrada');
    } finally {
      busy = false;
    }
  }
</script>

{#if !full}<h3>Cuenta y sincronización</h3>{/if}

{#if sync.recovery}
  <p class="note">Elige tu nueva contraseña.</p>
  <form class="box" onsubmit={saveNewPassword}>
    <input class="input" type="password" bind:value={newPassword} placeholder="Nueva contraseña" autocomplete="new-password" />
    <button class="btn primary" disabled={busy}>Guardar contraseña</button>
  </form>
{:else if sync.user}
  <div class="box">
    <div class="who">
      <span class="avatar">{sync.user.email?.[0]?.toUpperCase()}</span>
      <div>
        <b>{sync.user.email}</b>
        <span class="state"><i class="status-dot" style:background={st[0]}></i>{st[1]}{sync.status === 'idle' && sync.last ? ` · ${ago(sync.last)}` : ''}</span>
      </div>
    </div>
    {#if sync.status === 'error'}<p class="err">{sync.error}</p>{/if}
    <div class="row2">
      <button class="btn ghost" onclick={syncNow} disabled={sync.status === 'syncing'}>Sincronizar ahora</button>
      <button class="btn ghost" onclick={logout} disabled={busy}>Cerrar sesión</button>
    </div>
  </div>
{:else if mode === 'confirm'}
  <div class="box">
    <p class="big">📬 Revisa tu correo</p>
    <p class="note flat">Te enviamos un enlace a <b>{email}</b> para confirmar tu cuenta. Ábrelo (se abrirá en Safari, está bien), y luego vuelve aquí para iniciar sesión.</p>
    <button class="btn primary" onclick={() => (mode = 'login')}>Ya confirmé, iniciar sesión</button>
    <button class="btn danger" onclick={resend} disabled={busy}>Reenviar correo</button>
  </div>
{:else}
  {#if !full}<p class="note">Respalda tus datos en la nube y úsalos en cualquier dispositivo.</p>{/if}
  <div class="seg tabs2">
    <button type="button" class:on={mode === 'login'} onclick={() => (mode = 'login')}>Iniciar sesión</button>
    <button type="button" class:on={mode === 'signup'} onclick={() => (mode = 'signup')}>Crear cuenta</button>
  </div>
  <form class="box" onsubmit={submit}>
    <input class="input" type="email" bind:value={email} placeholder="tu@correo.com" autocomplete="username" autocapitalize="off" inputmode="email" />
    <input
      class="input"
      type="password"
      bind:value={password}
      placeholder={mode === 'signup' ? 'Crea una contraseña (mín. 8)' : 'Contraseña'}
      autocomplete={mode === 'signup' ? 'new-password' : 'current-password'}
    />
    <button class="btn primary" disabled={busy}>
      {busy ? 'Un momento…' : mode === 'signup' ? 'Crear cuenta' : 'Iniciar sesión'}
    </button>
    {#if mode === 'login'}
      <button type="button" class="btn danger link" onclick={forgot} disabled={busy}>¿Olvidaste tu contraseña?</button>
    {/if}
  </form>
{/if}

<style>
  h3 { font-size: 13px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; margin: 8px 2px 6px; }
  .note { font-size: 13px; color: var(--muted); margin: 0 2px 10px; }
  .note.flat { margin: 0; }
  .big { font-size: 17px; font-weight: 700; }
  .box { display: grid; gap: 10px; background: var(--card-2); padding: 14px; border-radius: 16px; }
  .box .input { background: var(--card); }
  .tabs2 { margin-bottom: 10px; }
  .link { color: var(--ink-2); height: 36px; font-size: 14px; }
  .who { display: flex; align-items: center; gap: 12px; }
  .who div { display: flex; flex-direction: column; min-width: 0; }
  .who b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .avatar { width: 40px; height: 40px; border-radius: 50%; background: var(--accent); color: var(--on-accent); display: grid; place-items: center; font-weight: 700; flex: none; }
  .state { font-size: 13px; color: var(--ink-2); display: inline-flex; align-items: center; gap: 6px; }
  .err { font-size: 12px; color: var(--bad-ink); word-break: break-word; }
  .row2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
  .row2 .btn { height: 44px; font-size: 15px; background: var(--card); }
</style>
