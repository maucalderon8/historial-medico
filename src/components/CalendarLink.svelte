<script>
  // Subscribe Google Calendar (or Apple/Outlook) to a private feed of citas, estudios and pendientes.
  import { api } from '../lib/sync.svelte.js';
  import { toast } from '../lib/db.svelte.js';
  import Icon from './Icon.svelte';

  let token = $state('');
  let busy = $state(false);
  let err = $state('');

  const https = $derived(token ? `${location.origin}/api/calendar?t=${token}` : '');
  const webcal = $derived(https.replace(/^https?:/, 'webcal:'));
  const google = $derived(`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`);

  $effect(() => {
    api('/api/calendar-link')
      .then((r) => (token = r.token))
      .catch((e) => (err = e.message));
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(https);
      toast('Enlace copiado');
    } catch {
      prompt('Copia este enlace:', https);
    }
  }
  async function renew() {
    if (!confirm('Se creará un enlace nuevo y los calendarios conectados con el anterior dejarán de actualizarse. ¿Continuar?')) return;
    busy = true;
    try {
      token = (await api('/api/calendar-link', { method: 'POST' })).token;
      toast('Enlace nuevo listo. Vuelve a conectar tu calendario.');
    } catch (e) {
      toast(e.message);
    } finally {
      busy = false;
    }
  }
</script>

<h3>Calendario</h3>
{#if err}
  <p class="note">No se pudo preparar el enlace del calendario: {err}</p>
{:else}
  <div class="cal">
    <a class="btn primary" class:off={!token} href={google} target="_blank" rel="noopener"><Icon name="calendar-add" size={19} />Conectar con Google Calendar</a>
    <div class="row2">
      <a class="btn ghost" class:off={!token} href={webcal}><Icon name="calendar" size={18} />iPhone / Mac</a>
      <button class="btn ghost" disabled={!token} onclick={copy}><Icon name="clip" size={18} />Copiar enlace</button>
    </div>
  </div>
  <p class="note">
    Tus citas, estudios agendados, pendientes con fecha y medicinas por resurtir aparecen en un calendario “Mi Salud”.
    Se actualiza solo; Google tarda unas horas en reflejar los cambios. Edita siempre aquí, no en Google.
    Conéctalo desde la computadora: después aparece también en tu celular.
  </p>
  <p class="note">El enlace es privado: quien lo tenga puede ver tu agenda. <button class="link" onclick={renew} disabled={busy}>Generar un enlace nuevo</button> si lo compartiste por error.</p>
{/if}

<style>
  h3 { font-size: 13px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; margin: 28px 2px 8px; }
  .cal { display: flex; flex-direction: column; gap: 10px; }
  .cal .btn { height: 50px; font-size: 15.5px; text-decoration: none; }
  .cal .btn.ghost { color: var(--ink); font-size: 15px; }
  .cal .row2 { margin: 0; }
  .off { pointer-events: none; opacity: .4; }
  .note { font-size: 13px; color: var(--muted); margin: 10px 2px; line-height: 1.5; }
  .link { color: var(--accent); font-weight: 600; text-decoration: underline; text-underline-offset: 2px; font-size: inherit; }
</style>
