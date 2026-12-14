<script>
  import { fade, fly } from 'svelte/transition';
  import { ui, setTab, openSheet, closeSheet, runToastAction } from './lib/db.svelte.js';
  import { SCHEMAS } from './lib/schemas.js';
  import { sync } from './lib/sync.svelte.js';
  import Icon from './components/Icon.svelte';
  import Sheet from './components/Sheet.svelte';
  import ItemForm from './components/ItemForm.svelte';
  import Detail from './components/Detail.svelte';
  import Settings from './components/Settings.svelte';
  import PerfilForm from './components/PerfilForm.svelte';
  import Resumen from './components/Resumen.svelte';
  import AuthScreen from './components/AuthScreen.svelte';
  import Inicio from './views/Inicio.svelte';
  import Lista from './views/Lista.svelte';
  import Perfil from './views/Perfil.svelte';
  import Mas from './views/Mas.svelte';
  import Gastos from './views/Gastos.svelte';

  const sec = (id, hint, tint, view = Lista) => ({ id, label: SCHEMAS[id].label, icon: SCHEMAS[id].icon, add: id, view, hint, tint });
  const TABS = [
    { id: 'inicio', label: 'Inicio', icon: 'inicio', add: 'citas', view: Inicio },
    sec('citas', 'Agenda con tus doctores', 'var(--c0)'),
    sec('estudios', 'Por hacer y resultados', 'var(--c2)'),
    sec('medicamentos', 'Lo que tomas y recetas', 'var(--c1)'),
    sec('doctores', 'Contacto y próximas citas', 'var(--c6)'),
    sec('archivos', 'Estudios y recetas', 'var(--c3)'),
    sec('gastos', 'Consultas, estudios y medicinas', 'var(--c5)', Gastos),
    { id: 'perfil', label: 'Mi perfil', icon: 'perfil', add: null, view: Perfil, hint: 'Alergias, sangre, emergencia', tint: 'var(--ink-2)' }
  ];
  // Phones: four sections in the bottom bar, the rest under "Más".
  const BOTTOM = ['inicio', 'citas', 'estudios', 'medicamentos'];
  const MAS = { id: 'mas', label: 'Más', icon: 'mas', add: null, view: Mas };
  const moreSections = TABS.filter((t) => !BOTTOM.includes(t.id));

  const SHEET_TITLES = { settings: 'Ajustes', perfil: 'Mi perfil médico', resumen: 'Resumen médico' };

  const tab = $derived(ui.tab === 'mas' ? (ui.wide ? TABS[0] : MAS) : TABS.find((t) => t.id === ui.tab) || TABS[0]);
  const inMore = $derived(!BOTTOM.includes(tab.id));
  const sheetTitle = $derived.by(() => {
    const sh = ui.sheet;
    if (!sh) return '';
    if (SHEET_TITLES[sh.type]) return SHEET_TITLES[sh.type];
    if (sh.type === 'detail') return SCHEMAS[sh.kind].label;
    const s = SCHEMAS[sh.type];
    return sh.item ? `Editar ${s.one}` : s.new;
  });
  const gate = $derived(!sync.ready ? 'loading' : !sync.cloud ? 'app' : !sync.loggedIn ? 'auth' : sync.linking ? 'linking' : 'app');
  let dir = $state(1);

  function go(id) {
    if (id === ui.tab) return window.scrollTo({ top: 0, behavior: 'smooth' });
    const order = [...TABS.map((t) => t.id), 'mas'];
    dir = order.indexOf(id) > order.indexOf(ui.tab) ? 1 : -1;
    setTab(id);
    window.scrollTo(0, 0);
  }

  function key(e) {
    if (gate !== 'app' || ui.sheet || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    if (k === 'n' && tab.add) {
      e.preventDefault();
      openSheet(tab.add);
    } else if (/^[1-9]$/.test(k) && TABS[+k - 1]) go(TABS[+k - 1].id);
  }
</script>

<svelte:window onkeydown={key} />

{#if gate === 'auth'}
  <AuthScreen />
{:else if gate !== 'app'}
  <AuthScreen loading message={gate === 'linking' ? 'Cargando tus datos…' : ''} />
{:else}
  <nav class="tabs" aria-label="Secciones">
    <div class="brand">
      <img src="/icon.svg" alt="" width="30" height="30" />
      <b>Mi Salud</b>
    </div>
    {#each TABS as t, i (t.id)}
      <button class="side-only" class:on={t.id === tab.id} onclick={() => go(t.id)} title={i < 9 ? `${t.label} (${i + 1})` : t.label}>
        <Icon name={t.icon} size={20} /><span>{t.label}</span>
      </button>
    {/each}
    {#each BOTTOM as id (id)}
      {@const t = TABS.find((x) => x.id === id)}
      <button class="bottom-only" class:on={t.id === tab.id} onclick={() => go(t.id)}>
        <Icon name={t.icon} size={24} /><span>{t.label}</span>
      </button>
    {/each}
    <button class="bottom-only" class:on={inMore} onclick={() => go('mas')}>
      <Icon name="mas" size={24} /><span>Más</span>
    </button>
    <div class="side-foot">
      <button onclick={() => openSheet('settings')}><Icon name="gear" size={20} /><span>Ajustes</span></button>
      <p class="kbd">Atajos: <kbd>N</kbd> nuevo · <kbd>1</kbd>–<kbd>7</kbd> secciones</p>
    </div>
  </nav>

  <div class="shell">
    <header class="top">
      <div class="row">
        {#if inMore && tab.id !== 'mas'}
          <button class="back" onclick={() => go('mas')}><Icon name="left" size={18} />Más</button>
        {/if}
        <h1>{tab.label}</h1>
        {#if sync.cloud && sync.loggedIn}
          <span class="sync" title={sync.status === 'error' ? sync.error : ''}><i class="status-dot" style:background={sync.status === 'idle' ? 'var(--good)' : sync.status === 'error' ? 'var(--bad)' : sync.status === 'syncing' ? 'var(--warn)' : 'var(--muted)'}></i></span>
        {/if}
        {#if tab.add}<button class="head-add" onclick={() => openSheet(tab.add)}><Icon name="plus" size={18} />{SCHEMAS[tab.add].new}<kbd>N</kbd></button>{/if}
        <button class="icon-btn" onclick={() => openSheet('settings')} aria-label="Ajustes"><Icon name="gear" size={21} /></button>
      </div>
    </header>

    <main>
      {#key `${tab.id}|${ui.today}`}
        <div in:fly={{ x: 24 * dir, duration: 260, opacity: 0 }}>
          {#if tab.view === Lista}
            <Lista kind={tab.id} />
          {:else if tab.view === Mas}
            <Mas sections={moreSections} />
          {:else}
            <tab.view />
          {/if}
        </div>
      {/key}
    </main>
  </div>

  {#if tab.add}
    <button class="fab" onclick={() => openSheet(tab.add)} aria-label={SCHEMAS[tab.add].new} transition:fade={{ duration: 150 }}>
      <Icon name="plus" size={ui.wide ? 22 : 28} />
      {#if ui.wide}<span>{SCHEMAS[tab.add].new}</span><kbd>N</kbd>{/if}
    </button>
  {/if}

  {#if ui.sheet}
    <Sheet title={sheetTitle} onclose={closeSheet} wide={ui.wide}>
      {#key ui.sheet}
        {#if ui.sheet.type === 'detail'}
          <Detail item={ui.sheet.item} kind={ui.sheet.kind} />
        {:else if ui.sheet.type === 'settings'}
          <Settings />
        {:else if ui.sheet.type === 'perfil'}
          <PerfilForm />
        {:else if ui.sheet.type === 'resumen'}
          <Resumen />
        {:else}
          <ItemForm kind={ui.sheet.type} item={ui.sheet.item} preset={ui.sheet.preset} back={ui.sheet.back} />
        {/if}
      {/key}
    </Sheet>
  {/if}
{/if}

{#if ui.toast}
  {#key ui.toast.id}
    <div class="toast" class:act={ui.toast.action} role="status" in:fly={{ y: -20, duration: 250 }} out:fade={{ duration: 200 }}>
      <span>{ui.toast.msg}</span>
      {#if ui.toast.action}<button onclick={runToastAction}>{ui.toast.action.label}</button>{/if}
    </div>
  {/key}
{/if}

<style>
  /* ── Mobile (default) ─────────────────────────────── */
  .top {
    position: sticky; top: 0; z-index: 20;
    padding: calc(var(--safe-t) + 14px) var(--gutter) 10px;
    background: var(--bar-bg);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    backdrop-filter: saturate(180%) blur(20px);
  }
  .row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .back { flex-basis: 100%; display: flex; align-items: center; gap: 2px; height: 26px; margin-left: -6px; font-size: 15px; font-weight: 600; color: var(--ink-2); }
  h1 { flex: 1; font-size: 32px; font-weight: 800; letter-spacing: -0.03em; }
  .sync { display: grid; place-items: center; width: 20px; }
  .head-add { display: none; }
  .icon-btn { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; color: var(--ink-2); background: var(--card); box-shadow: 0 0 0 1px var(--ring); }

  main {
    overflow-x: clip;
    padding: 8px var(--gutter) calc(var(--tabbar) + var(--safe-b) + 96px);
    max-width: 560px; margin: 0 auto;
  }

  .fab {
    position: fixed; z-index: 30;
    right: calc(20px + env(safe-area-inset-right, 0px)); bottom: calc(var(--tabbar) + var(--safe-b) + 18px);
    width: 60px; height: 60px; border-radius: 50%;
    background: var(--accent); color: var(--on-accent);
    display: grid; place-items: center;
    box-shadow: 0 10px 28px -6px color-mix(in srgb, var(--accent) 55%, transparent);
    transition: transform 0.15s var(--ease), box-shadow .15s;
  }
  .fab:active { transform: scale(0.9); }

  .tabs {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 40;
    display: grid; grid-template-columns: repeat(5, minmax(0, 1fr));
    height: calc(var(--tabbar) + var(--safe-b)); padding-bottom: var(--safe-b);
    background: var(--bar-bg);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    backdrop-filter: saturate(180%) blur(20px);
    box-shadow: 0 -1px 0 var(--ring);
  }
  .tabs::after {
    content: ''; position: absolute; left: 0; right: 0; top: 100%; height: 120px;
    background: var(--bar-bg);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    backdrop-filter: saturate(180%) blur(20px);
  }
  .tabs > button { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; color: var(--muted); transition: color 0.2s, background .15s; }
  .tabs > button span { font-size: 10.5px; font-weight: 600; letter-spacing: 0.01em; }
  .tabs > button.on { color: var(--accent); }
  .brand, .side-foot, .side-only { display: none !important; }

  .toast {
    position: fixed; z-index: 60; left: 0; right: 0; margin: 0 auto; width: max-content; max-width: calc(100% - 32px);
    top: calc(var(--safe-t) + 12px);
    background: var(--accent); color: var(--on-accent);
    padding: 11px 18px; border-radius: 999px; font-weight: 600; font-size: 14px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2); white-space: nowrap;
    display: flex; align-items: center; gap: 12px;
  }
  .toast span { overflow: hidden; text-overflow: ellipsis; }
  .toast.act { padding-right: 6px; }
  .toast button { height: 32px; padding: 0 14px; border-radius: 999px; font-weight: 700; font-size: 14px; color: var(--on-accent); background: color-mix(in srgb, var(--on-accent) 22%, transparent); flex: none; }

  kbd { font: 600 11px var(--font); padding: 1px 5px; border-radius: 5px; background: var(--card-2); box-shadow: 0 0 0 1px var(--ring); color: var(--ink-2); }

  /* ── Desktop ──────────────────────────────────────── */
  @media (min-width: 1000px) {
    .tabs::after { display: none; }
    .tabs {
      top: 0; right: auto; width: var(--sidebar);
      height: auto; padding: 22px 14px; gap: 2px;
      display: flex; flex-direction: column; overflow-y: auto;
      box-shadow: 1px 0 0 var(--ring);
      background: var(--card);
      -webkit-backdrop-filter: none; backdrop-filter: none;
    }
    .brand { display: flex !important; align-items: center; gap: 10px; padding: 0 10px 22px; font-size: 18px; letter-spacing: -0.02em; }
    .brand img { border-radius: 8px; }
    .side-only { display: flex !important; }
    .bottom-only { display: none !important; }
    .tabs > button, .side-foot button {
      flex-direction: row; justify-content: flex-start; gap: 12px; flex: none;
      height: 40px; padding: 0 12px; border-radius: 11px; color: var(--ink-2); width: 100%;
    }
    .tabs > button span, .side-foot button span { font-size: 14.5px; font-weight: 600; letter-spacing: 0; }
    .tabs > button:hover, .side-foot button:hover { background: var(--card-2); color: var(--ink); }
    .tabs > button.on { background: var(--accent-soft); color: var(--accent); }
    .side-foot { display: block !important; margin-top: auto; padding-top: 16px; }
    .side-foot button { display: flex; align-items: center; }
    .kbd { font-size: 11.5px; color: var(--muted); padding: 12px 12px 0; line-height: 2; }

    .shell { margin-left: var(--sidebar); }
    .top { padding: 22px 40px 14px; }
    .row { max-width: var(--content); margin: 0 auto; }
    .back, .icon-btn { display: none; }
    h1 { font-size: 30px; }
    main { max-width: var(--content); padding: 12px 40px 120px; }

    .fab { display: none !important; }
    .head-add {
      display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 14px 0 12px; border-radius: 999px;
      background: var(--accent); color: var(--on-accent); font-weight: 600; font-size: 14.5px;
      box-shadow: 0 6px 18px -6px color-mix(in srgb, var(--accent) 60%, transparent); transition: transform .12s var(--ease), opacity .15s;
    }
    .head-add:hover { opacity: .9; }
    .head-add:active { transform: scale(.97); }
    .head-add kbd { background: color-mix(in srgb, var(--on-accent) 18%, transparent); color: var(--on-accent); box-shadow: none; }
    .fab {
      bottom: 28px; right: 28px; width: auto; height: 52px; padding: 0 20px 0 16px; border-radius: 999px;
      display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 15px;
    }
    .fab:hover { transform: translateY(-2px); box-shadow: 0 14px 32px -6px color-mix(in srgb, var(--accent) 65%, transparent); }
    .fab kbd { background: color-mix(in srgb, var(--on-accent) 16%, transparent); color: var(--on-accent); box-shadow: none; }
    .toast { top: 20px; }
  }

  /* Printing the summary: only the sheet's content, at full length. */
  @media print {
    .tabs, .shell, .fab, .toast { display: none !important; }
    :global(body) { overflow: visible !important; }
    :global(.backdrop), :global(.grab) { display: none !important; }
    :global(.wrap), :global(.sheet), :global(.sheet .body) { position: static !important; max-height: none !important; overflow: visible !important; box-shadow: none !important; transform: none !important; background: #fff !important; padding: 0 !important; }
  }
</style>
