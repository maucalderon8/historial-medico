<script>
  import { db, savePerfil, closeSheet, toast } from '../lib/db.svelte.js';
  import { PERFIL_FIELDS } from '../lib/schemas.js';
  import Form from './Form.svelte';

  function save(v) {
    for (const k of Object.keys(v)) if (typeof v[k] === 'string') v[k] = v[k].trim();
    savePerfil(v);
    toast('Perfil guardado');
    closeSheet();
  }
</script>

<Form fields={PERFIL_FIELDS} values={$state.snapshot(db.perfil)} onsave={save} />
