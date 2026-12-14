<script>
  // One row of a list: icon (emoji, initials or checkbox), title, subtitle, and a badge or side text.
  import Icon from './Icon.svelte';
  let { r, onclick, oncheck } = $props();
</script>

<div class="item" class:done={r.done}>
  {#if r.check}
    <button class="chk" class:on={r.checked} onclick={oncheck} aria-label={r.checked ? 'Marcar pendiente' : 'Marcar hecho'}>
      {#if r.checked}<Icon name="check" size={16} />{/if}
    </button>
  {/if}
  <button class="main" {onclick}>
    {#if r.date && !r.check}
      <span class="cal" style:--t={r.tint}>
        <small>{new Date(r.date + 'T00:00').toLocaleDateString('es-MX', { month: 'short' }).replace('.', '')}</small>
        <b>{+r.date.slice(8)}</b>
      </span>
    {:else if r.initials}
      <span class="ico ini" style:--t={r.tint}>{r.initials}</span>
    {:else if r.emoji}
      <span class="ico" style:--t={r.tint}>{r.emoji}</span>
    {/if}
    <span class="mid">
      <span class="t">{r.title}{#if r.clip}<span class="clip"><Icon name="clip" size={14} /></span>{/if}</span>
      {#if r.sub}<span class="s">{r.sub}</span>{/if}
    </span>
    {#if r.badge?.[0]}<span class="badge {r.badge[1]}">{r.badge[0]}</span>
    {:else if r.side}<span class="side"><b class="num">{r.side}</b>{#if r.sideSub}<small>{r.sideSub}</small>{/if}</span>{/if}
  </button>
</div>

<style>
  .item { display: flex; align-items: center; transition: background .12s; }
  .item.done { opacity: .5; }
  .main { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; padding: 11px 16px; text-align: left; }
  .chk + .main { padding-left: 4px; }
  .item:active { background: var(--card-2); }
  @media (hover: hover) and (pointer: fine) { .item:hover { background: var(--card-2); } }
  .chk { flex: none; width: 26px; height: 26px; margin-left: 16px; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--base); display: grid; place-items: center; color: var(--on-accent); transition: background .15s, transform .12s var(--ease); }
  .chk.on { background: var(--good); box-shadow: none; color: #fff; }
  .chk:active { transform: scale(.85); }
  .ico { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; font-size: 19px; background: color-mix(in srgb, var(--t) 16%, var(--card)); flex: none; }
  .ini { font-size: 14px; font-weight: 700; color: var(--t); letter-spacing: .02em; }
  .cal { width: 40px; height: 44px; border-radius: 12px; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; background: color-mix(in srgb, var(--t) 14%, var(--card)); box-shadow: inset 3px 0 0 var(--t); line-height: 1; }
  .cal small { font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--t); letter-spacing: .04em; }
  .cal b { font-size: 18px; font-weight: 700; margin-top: 2px; }
  .mid { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .t { font-weight: 600; font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 5px; }
  .clip { color: var(--muted); display: inline-flex; }
  .s { font-size: 13px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .side { display: flex; flex-direction: column; align-items: flex-end; flex: none; }
  .side b { font-weight: 600; font-size: 15px; white-space: nowrap; }
  .side small { font-size: 11.5px; color: var(--muted); }
  .badge { flex: none; }
</style>
