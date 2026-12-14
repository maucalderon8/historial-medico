<script>
  import { db, openSheet } from '../lib/db.svelte.js';
  import { PERFIL_FIELDS } from '../lib/schemas.js';
  import { dateLong, age } from '../lib/format.js';
  import Icon from '../components/Icon.svelte';
  import Mediciones from './Mediciones.svelte';
  import MisAnalisis from '../components/MisAnalisis.svelte';

  const p = $derived(db.perfil);
  const filled = $derived(PERFIL_FIELDS.filter((f) => p[f.k]));
  const key = $derived([
    ['droplet', 'Sangre', p.sangre],
    ['cake', 'Edad', p.nacimiento ? `${age(p.nacimiento)} años` : ''],
    ['ruler', 'Estatura', p.estatura ? `${p.estatura} cm` : '']
  ].filter(([, , v]) => v));
  const rest = $derived(filled.filter((f) => !['nombre', 'nacimiento', 'sangre', 'estatura', 'alergias', 'emergencia', 'condiciones'].includes(f.k)));
</script>

<div class="dash-grid">
  <div class="col">
    <div class="card id">
      <span class="av">{(p.nombre || '?').split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>
      <div class="nm">
        <h2>{p.nombre || 'Tu nombre'}</h2>
        {#if p.nacimiento}<span class="sub">{dateLong(p.nacimiento)}</span>{/if}
      </div>
      <button class="pill" onclick={() => openSheet('perfil')}><Icon name="edit" size={16} />Editar</button>
    </div>

    {#if key.length}
      <div class="keys">
        {#each key as [e, l, v]}<div class="card k"><span class="ki"><Icon name={e} size={18} /></span><b>{v}</b><small>{l}</small></div>{/each}
      </div>
    {/if}

    <div class="card alert" class:emptyish={!p.alergias}>
      <span class="eyebrow"><Icon name="alert" size={15} />Alergias</span>
      <p>{p.alergias || 'Sin registrar. Es lo primero que te preguntará cualquier doctor.'}</p>
    </div>
    <div class="card dx" class:emptyish={!p.condiciones}>
      <span class="eyebrow"><Icon name="heart" size={15} />Diagnósticos y enfermedades crónicas</span>
      {#if p.condiciones}
        <ul>{#each p.condiciones.split('\n').map((x) => x.trim()).filter(Boolean) as d}<li>{d}</li>{/each}</ul>
      {:else}
        <p>Sin registrar. <button class="link" onclick={() => openSheet('perfil')}>Agregar</button></p>
      {/if}
    </div>
    <div class="card">
      <span class="eyebrow"><Icon name="lifebuoy" size={15} />Contacto de emergencia</span>
      <p>{p.emergencia || 'Sin registrar'}</p>
    </div>
  </div>

  <div class="col">
    {#if rest.length}
      <dl class="card">
        {#each rest as f (f.k)}<div><dt>{f.label}</dt><dd>{f.k === 'nacimiento' ? dateLong(p[f.k]) : p[f.k]}</dd></div>{/each}
      </dl>
    {:else}
      <div class="card hint">
        <p>Completa tu ficha: condiciones, cirugías, antecedentes familiares, vacunas y seguro médico. Así tendrás todo a la mano en una emergencia o con un doctor nuevo.</p>
        <button class="pill dark" onclick={() => openSheet('perfil')}><Icon name="edit" size={16} />Completar ficha</button>
      </div>
    {/if}

    <h2 class="section-title">Peso <button class="more" onclick={() => openSheet('mediciones')}>+ Registrar</button></h2>
    <Mediciones />

    <button class="card resumen" onclick={() => openSheet('resumen')}>
      <Icon name="print" size={22} />
      <span><b>Resumen para el doctor</b><small>Tu ficha, medicamentos y peso en una hoja para imprimir o mandar en PDF.</small></span>
      <Icon name="right" size={18} />
    </button>
  </div>
</div>

<section class="analisis">
  <h2 class="section-title">Mis análisis <button class="more" onclick={() => openSheet('estudios', null, { preset: { estado: 'realizado' } })}>+ Agregar estudio</button></h2>
  <MisAnalisis />
</section>

<style>
  .analisis { margin-top: 22px; }
  .id { display: flex; align-items: center; gap: 14px; }
  .av { width: 58px; height: 58px; border-radius: 50%; background: var(--accent); color: var(--on-accent); display: grid; place-items: center; font-size: 20px; font-weight: 700; flex: none; }
  .nm { flex: 1; min-width: 0; }
  .nm h2 { font-size: 21px; font-weight: 700; letter-spacing: -0.02em; }
  .keys { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 10px; margin: 14px 0; }
  .k { margin: 0 !important; padding: 14px; display: flex; flex-direction: column; }
  .ki { width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center; color: var(--accent); background: var(--accent-soft); }
  .k b { font-size: 20px; font-weight: 700; margin-top: 10px; }
  .k small { font-size: 12px; color: var(--muted); }
  .card p { margin-top: 6px; white-space: pre-wrap; font-size: 15.5px; }
  .alert { background: color-mix(in srgb, var(--bad) 9%, var(--card)); }
  .alert p { font-weight: 600; }
  .dx ul { margin: 8px 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 6px; }
  .dx li { font-size: 14.5px; font-weight: 600; padding: 6px 12px; border-radius: 99px; background: var(--accent-soft); color: color-mix(in srgb, var(--accent) 70%, var(--ink)); }
  .dx.emptyish p { color: var(--muted); }
  .link { color: var(--accent); font-weight: 700; }
  .alert.emptyish p { font-weight: 400; color: var(--muted); }
  dl { margin: 0; padding: 4px 18px !important; }
  dl div { padding: 12px 0; }
  dl div + div { box-shadow: inset 0 1px 0 var(--line); }
  dt { font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; }
  dd { margin: 3px 0 0; white-space: pre-wrap; }
  .hint p { margin: 0 0 14px; color: var(--ink-2); }
  .more { font-size: 14px; font-weight: 700; color: var(--accent); text-transform: none; letter-spacing: 0; }
  .resumen { display: flex; align-items: center; gap: 14px; width: 100%; text-align: left; }
  .resumen span { flex: 1; display: flex; flex-direction: column; }
  .resumen small { color: var(--muted); font-size: 13px; }
</style>
