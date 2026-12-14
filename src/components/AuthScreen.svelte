<script>
  import { fade } from 'svelte/transition';
  import Account from './Account.svelte';

  let { loading = false, message = '' } = $props();
</script>

<div class="screen" in:fade={{ duration: 200 }}>
  <div class="inner">
    <img src="/icon.svg" alt="" width="64" height="64" class="logo" class:pulse={loading} />
    {#if loading}
      {#if message}<p class="msg">{message}</p>{/if}
    {:else}
      <h1>Mi Salud</h1>
      <p class="tag">Tus citas, doctores, estudios y medicamentos en un solo lugar. Inicia sesión para empezar.</p>
      <div class="form"><Account full /></div>
      <p class="fine">Tu información médica es privada: solo tú puedes verla, desde cualquier dispositivo donde inicies sesión.</p>
    {/if}
  </div>
</div>

<style>
  .screen { min-height: 100lvh; display: grid; place-items: center; padding: calc(var(--safe-t) + 24px) 20px calc(var(--safe-b) + 24px); }
  .inner { width: 100%; max-width: 400px; text-align: center; }
  .logo { border-radius: 16px; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25); }
  .pulse { animation: pulse 1.4s ease-in-out infinite; }
  @keyframes pulse { 50% { transform: scale(0.94); opacity: .7; } }
  .msg { margin-top: 16px; color: var(--muted); font-size: 14px; }
  h1 { font-size: 32px; font-weight: 800; letter-spacing: -0.035em; margin-top: 18px; }
  .tag { color: var(--ink-2); margin: 6px auto 24px; max-width: 320px; }
  .form { text-align: left; }
  .form :global(.box) { background: var(--card); box-shadow: var(--shadow), 0 0 0 1px var(--ring); }
  .form :global(.box .input) { background: var(--card-2); }
  .form :global(.seg) { background: var(--card-2); }
  .fine { font-size: 12.5px; color: var(--muted); margin-top: 18px; }
</style>
