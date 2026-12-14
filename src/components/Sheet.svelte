<script>
  import { fly, fade, scale } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import Icon from './Icon.svelte';

  let { title, onclose, children, wide = false } = $props();

  let dragY = $state(0);
  let dragging = $state(false);
  let startY = 0;

  function down(e) {
    // Let taps on buttons (the close X) reach them; capturing here would swallow the click.
    if (wide || e.target.closest('button')) return;
    dragging = true;
    startY = e.clientY;
  }
  function move(e) {
    if (!dragging) return;
    dragY = Math.max(0, e.clientY - startY);
    // Capture only once it's a real drag, so the gesture survives leaving the handle.
    if (dragY > 4 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
  }
  function up() {
    if (!dragging) return;
    dragging = false;
    if (dragY > 110) onclose();
    dragY = 0;
  }
  function key(e) {
    if (e.key === 'Escape') onclose();
  }

  // Bottom sheet on phones, centered dialog on desktop.
  const enter = (node) =>
    wide
      ? scale(node, { start: 0.96, duration: 200, easing: cubicOut })
      : fly(node, { y: 600, duration: 380, easing: cubicOut, opacity: 1 });

  $effect(() => {
    const y = window.scrollY;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      window.scrollTo(0, y);
    };
  });
</script>

<svelte:window onkeydown={key} />

<div class="backdrop" transition:fade={{ duration: 220 }} onclick={onclose} role="presentation"></div>
<div class="wrap" class:wide>
  <div
    class="sheet"
    role="dialog"
    aria-modal="true"
    aria-label={title}
    transition:enter
    style:transform={dragY ? `translateY(${dragY}px)` : null}
    style:transition={dragging ? 'none' : 'transform .3s cubic-bezier(.32,.72,0,1)'}
  >
    <div class="grab" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
      <span class="handle"></span>
      <div class="head">
        <h2>{title}</h2>
        <button class="x" onclick={onclose} aria-label="Cerrar" title="Cerrar (Esc)"><Icon name="close" size={20} /></button>
      </div>
    </div>
    <div class="body">
      {@render children()}
    </div>
  </div>
</div>

<style>
  .backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.38); z-index: 50; }
  .wrap { position: fixed; inset: 0; z-index: 51; display: flex; align-items: flex-end; justify-content: center; pointer-events: none; }
  .sheet {
    pointer-events: auto; width: 100%; max-width: 560px;
    max-height: 92dvh; display: flex; flex-direction: column;
    background: var(--card); border-radius: 26px 26px 0 0;
    box-shadow: 0 -10px 40px rgba(0, 0, 0, 0.18);
  }
  .grab { touch-action: none; padding: 8px 20px 4px; cursor: grab; }
  .handle { display: block; width: 38px; height: 5px; border-radius: 99px; background: var(--base); margin: 0 auto 10px; }
  .head { display: flex; align-items: center; justify-content: space-between; }
  h2 { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; }
  .x { position: relative; width: 34px; height: 34px; border-radius: 50%; background: var(--card-2); display: grid; place-items: center; color: var(--ink-2); transition: background .15s, color .15s; }
  .x::after { content: ''; position: absolute; inset: -5px; }
  .body { --sheet-pad: 20px; overflow-y: auto; padding: 4px var(--sheet-pad) calc(20px + var(--safe-b)); overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }

  .wrap.wide { align-items: center; padding: 32px; }
  .wide .sheet { max-width: 520px; max-height: min(88vh, 860px); border-radius: 24px; box-shadow: 0 24px 80px rgba(0, 0, 0, 0.3); }
  .wide .grab { cursor: default; padding: 22px 24px 6px; }
  .wide .handle { display: none; }
  .wide .body { --sheet-pad: 24px; padding: 4px var(--sheet-pad) 24px; }
  /* With a pinned save bar, the bar supplies the bottom spacing so it can sit flush with the edge. */
  .body:has(:global(.save-bar)) { padding-bottom: 0; }
  .wide .x:hover { background: var(--line); color: var(--ink); }
</style>
