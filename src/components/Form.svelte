<script>
  // Generic form built from a field list (see lib/schemas.js).
  import { db } from '../lib/db.svelte.js';
  import { COLORS, ANALITOS, unidadDe } from '../lib/schemas.js';
  import Icon from './Icon.svelte';
  import { canExtract, extractFrom, mergeValores } from '../lib/extract.js';
  import { getFile } from '../lib/files.js';

  let { fields, values = {}, onsave, ondelete = null, saveLabel = 'Guardar', onnewdoctor = null } = $props();

  let v = $state({ ...values });
  for (const f of fields) if (f.type === 'valores') v[f.k] = (v[f.k] || []).map((x) => ({ ...x }));
  let file = $state(null);
  let busy = $state(false);
  // 'pick' fields whose user chose "Otra…" and types their own value.
  let other = $state({});
  // Options may depend on other values of the form (e.g. a cita's places come from its doctor).
  const optsOf = (f) => (typeof f.opts === 'function' ? f.opts(v) : f.opts);
  // A field with "follows" resets to its first option when the field it follows changes.
  const followers = fields.filter((f) => f.follows);
  const seen = Object.fromEntries(followers.map((f) => [f.k, v[f.follows]]));
  $effect(() => {
    for (const f of followers) {
      const src = v[f.follows];
      if (src === seen[f.k]) continue;
      seen[f.k] = src;
      other[f.k] = false;
      v[f.k] = f.followDefault ? f.followDefault(v) : optsOf(f)[0] || '';
    }
  });
  // "+ Agregar doctor…" hands what was typed so far to the parent, which opens the doctor form.
  function pickDoctor(e, k) {
    if (e.currentTarget.value !== '__new') return (v[k] = e.currentTarget.value);
    e.currentTarget.value = v[k] ?? '';
    onnewdoctor?.($state.snapshot(v), k);
  }
  function pick(k, val) {
    other[k] = val === '__otra';
    v[k] = val === '__otra' ? '' : val;
  }

  // Fields marked half: 1 and half: 2 sit side by side.
  const rows = $derived.by(() => {
    const out = [];
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (f.half === 1 && fields[i + 1]?.half === 2) out.push([f, fields[++i]]);
      else out.push([f]);
    }
    return out;
  });

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    busy = true;
    try {
      await onsave({ ...v }, file);
    } finally {
      busy = false;
    }
  }
  const pickFile = (e) => {
    file = e.currentTarget.files?.[0] || null;
    // A document's title can come from the file name.
    if (file && fields.some((f) => f.k === 'titulo') && !v.titulo) v.titulo = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    // A lab result is read right away, so its values fill themselves in.
    if (file && extractField && canExtract()) readValues();
  };

  // ── Values read from the attached file with AI ──
  const extractField = fields.find((f) => f.type === 'valores' && f.extract);
  let reading = $state(false);
  let readMsg = $state('');
  async function readValues() {
    if (reading) return;
    reading = true;
    readMsg = '';
    try {
      const blob = file || (await getFile(v.fileId))?.blob;
      if (!blob) throw new Error('No se encontró el archivo');
      const r = await extractFrom(blob);
      if (!r.valores?.length) {
        readMsg = 'No encontré valores numéricos en el archivo.';
        return;
      }
      v[extractField.k] = mergeValores(v[extractField.k], r.valores);
      if (!v.fecha && r.fecha) v.fecha = r.fecha;
      if (!v.nombre && r.nombre) v.nombre = r.nombre;
      if ('estado' in v || fields.some((f) => f.k === 'estado')) v.estado = 'realizado';
      readMsg = `Listo: ${r.valores.length} ${r.valores.length === 1 ? 'valor leído' : 'valores leídos'}. Revísalos antes de guardar.`;
    } catch (err) {
      readMsg = err.message || 'No se pudo leer el archivo';
    } finally {
      reading = false;
    }
  }
</script>

<form onsubmit={submit}>
  {#each rows as row}
    <div class:row2={row.length > 1} class:narrow1={row[0].narrow}>
      {#each row as f (f.k)}
        {#if f.type === 'valores'}
          {@const rows = v[f.k]}
          <div class="field">
            <span class="label">{f.label}</span>
            {#if f.extract && (file || v.fileId)}
              <button type="button" class="read" disabled={reading} onclick={readValues}>
                <Icon name="flask" size={17} />{reading ? 'Leyendo el archivo…' : rows.length ? 'Volver a leer del archivo' : 'Leer valores del archivo'}
              </button>
            {/if}
            {#if readMsg}<small class="hint read-msg">{readMsg}</small>{/if}
            {#each rows as x, i (i)}
              <div class="val-row" title={x.r ? `Referencia: ${x.r}` : undefined}>
                <input class="input" list="analitos" placeholder="Glucosa, colesterol…" bind:value={x.n} onchange={() => !x.u && (x.u = unidadDe(x.n))} />
                <input class="input" inputmode="decimal" placeholder="Valor" bind:value={x.v} />
                <input class="input" placeholder="Unidad" bind:value={x.u} />
                <button type="button" class="rm" aria-label="Quitar" onclick={() => rows.splice(i, 1)}><Icon name="x" size={16} /></button>
              </div>
            {/each}
            <button type="button" class="add-val" onclick={() => rows.push({ n: '', v: '', u: '' })}><Icon name="plus" size={16} />Agregar valor</button>
            <small class="hint">{f.extract ? 'Se llenan solos al subir el PDF o foto del resultado. ' : ''}Verás cómo cambian en Mi perfil y en Estudios → Valores.</small>
            <datalist id="analitos">{#each ANALITOS as [n]}<option value={n}></option>{/each}</datalist>
          </div>
        {:else if f.type === 'check'}
          <label class="field check">
            <input type="checkbox" bind:checked={v[f.k]} />
            <span>{f.label}</span>
          </label>
        {:else}
          <label class="field">
            <span class="label">{f.label}{#if f.req}<i> *</i>{/if}</span>
            {#if f.type === 'textarea'}
              <textarea class="input" bind:value={v[f.k]} placeholder={f.ph}></textarea>
            {:else if f.type === 'select'}
              <select class="input" bind:value={v[f.k]}>
                {#each f.opts as [k, l]}<option value={k}>{l}</option>{/each}
              </select>
            {:else if f.type === 'pick'}
              {@const opts = optsOf(f)}
              {@const custom = v[f.k] && !opts.includes(v[f.k])}
              <select class="input" value={other[f.k] || custom ? '__otra' : v[f.k] || ''} onchange={(e) => pick(f.k, e.currentTarget.value)}>
                <option value="">— Elegir —</option>
                {#each opts as o}<option value={o}>{o}</option>{/each}
                <option value="__otra">{f.otherLabel || 'Otra…'}</option>
              </select>
              {#if other[f.k] || custom}
                <input class="input other" bind:value={v[f.k]} placeholder={f.ph} />
              {/if}
            {:else if f.type === 'stars'}
              <div class="stars" role="radiogroup" aria-label={f.label}>
                {#each [1, 2, 3, 4, 5] as n}
                  <button type="button" role="radio" aria-checked={v[f.k] === n} aria-label="{n} de 5" class:on={(v[f.k] || 0) >= n} onclick={() => (v[f.k] = v[f.k] === n ? 0 : n)}><Icon name="star" size={30} fill /></button>
                {/each}
                <small>{v[f.k] ? ['Mala', 'Regular', 'Buena', 'Muy buena', 'Excelente'][v[f.k] - 1] : 'Sin calificar'}</small>
              </div>
            {:else if f.type === 'doctor'}
              <select class="input" value={v[f.k] ?? ''} onchange={(e) => pickDoctor(e, f.k)}>
                <option value="">— Sin doctor —</option>
                {#each db.doctores as d (d.id)}<option value={d.id}>{d.nombre}{d.especialidad ? ` · ${d.especialidad}` : ''}</option>{/each}
                {#if onnewdoctor}<option value="__new">+ Agregar doctor…</option>{/if}
              </select>
              {#if !db.doctores.length && !onnewdoctor}<small class="hint">Agrega a tus doctores en la sección Doctores para elegirlos aquí.</small>{/if}
            {:else if f.type === 'seg'}
              <div class="seg" class:many={f.opts.length > 3}>
                {#each f.opts as [k, l]}<button type="button" class:on={(v[f.k] ?? '') === k} onclick={() => (v[f.k] = k)}>{l}</button>{/each}
              </div>
            {:else if f.type === 'color'}
              <div class="colors">
                {#each COLORS as c, i}
                  <button type="button" class:on={(v[f.k] ?? 0) === i} style:--c={c} onclick={() => (v[f.k] = i)} aria-label="Color {i + 1}"></button>
                {/each}
              </div>
            {:else if f.type === 'range'}
              <div class="range">
                <input type="range" min="1" max="10" bind:value={v[f.k]} />
                <b class="num">{v[f.k]}<small>/10</small></b>
              </div>
            {:else if f.type === 'file'}
              <span class="file">
                <span class="pick"><Icon name={file || v.fileName ? 'clip' : 'plus'} size={17} />{file ? file.name : v.fileName ? v.fileName : 'Elegir PDF o foto'}</span>
                {#if file || v.fileName}<small>Toca para cambiarlo</small>{/if}
                <input type="file" accept="image/*,application/pdf" onchange={pickFile} />
              </span>
            {:else}
              <input
                class="input"
                type={f.type}
                inputmode={f.numeric ? 'decimal' : undefined}
                bind:value={v[f.k]}
                placeholder={f.ph}
                required={f.req}
                step={f.type === 'number' ? 'any' : undefined}
              />
            {/if}
            {#if f.hint}<small class="hint">{f.hint}</small>{/if}
          </label>
        {/if}
      {/each}
    </div>
  {/each}

  <div class="save-bar">
    <button class="btn primary" disabled={busy}>{busy ? 'Guardando…' : saveLabel}</button>
  </div>
  {#if ondelete}<button type="button" class="btn danger del" onclick={ondelete}>Eliminar</button>{/if}
</form>

<style>
  .label i { color: var(--bad-ink); font-style: normal; }
  .hint { display: block; font-size: 12px; color: var(--muted); margin: 6px 2px 0; }
  .check { display: flex; align-items: center; gap: 10px; height: 50px; padding: 0 14px; margin-top: 18px; border-radius: var(--r-sm); background: var(--card-2); font-weight: 600; font-size: 15px; cursor: pointer; }
  .row2 .check { margin-top: 44px; }
  .val-row { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, .8fr) minmax(0, .8fr) 36px; gap: 6px; margin-bottom: 6px; }
  .val-row .input { padding-left: 12px; padding-right: 8px; }
  .read { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 46px; margin-bottom: 8px; border-radius: var(--r-sm); font-size: 15px; font-weight: 700; color: #fff; background: var(--accent); }
  .read:disabled { opacity: .7; }
  .read-msg { margin: -2px 2px 10px; color: var(--ink); }
  .rm { display: grid; place-items: center; color: var(--muted); border-radius: 10px; }
  .add-val { display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 14px; border-radius: 99px; font-size: 14px; font-weight: 600; color: var(--accent); background: var(--accent-soft); }
  .row2.narrow1 { grid-template-columns: 96px minmax(0, 1fr); }
  .check input { width: 22px; height: 22px; accent-color: var(--accent); }
  .seg { grid-auto-columns: minmax(0, 1fr); }
  .seg button { font-size: 13.5px; padding: 0 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  @media (max-width: 480px) { .seg.many { grid-auto-flow: row; grid-template-columns: 1fr 1fr; gap: 3px; } }
  .colors { display: flex; gap: 10px; flex-wrap: wrap; }
  .colors button { width: 34px; height: 34px; border-radius: 50%; background: var(--c); transition: transform .12s var(--ease); }
  .colors button.on { box-shadow: 0 0 0 3px var(--card), 0 0 0 5px var(--c); transform: scale(1.05); }
  .other { margin-top: 8px; }
  .stars { display: flex; align-items: center; gap: 2px; }
  .stars button { display: grid; place-items: center; width: 44px; height: 44px; color: var(--base); transition: transform .12s var(--ease), color .12s; }
  .stars button.on { color: var(--warn); }
  .stars button:active { transform: scale(.88); }
  .stars small { margin-left: 10px; color: var(--muted); font-size: 13px; font-weight: 600; }
  .range { display: flex; align-items: center; gap: 14px; }
  .range input { flex: 1; accent-color: var(--accent); height: 32px; }
  .range b { font-size: 22px; min-width: 52px; text-align: right; }
  .range small { font-size: 13px; color: var(--muted); }
  .file { position: relative; display: flex; flex-direction: column; justify-content: center; min-height: 64px; padding: 10px 14px; border-radius: var(--r-sm); border: 1.5px dashed var(--base); background: var(--card-2); cursor: pointer; }
  .file .pick { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .file small { color: var(--muted); font-size: 12px; }
  .file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
</style>
