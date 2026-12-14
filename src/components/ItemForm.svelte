<script>
  import { saveItem, removeItem, closeSheet, toast, openSheet, fileShared } from '../lib/db.svelte.js';
  import { SCHEMAS } from '../lib/schemas.js';
  import { addFile } from '../lib/files.js';
  import Form from './Form.svelte';

  let { kind, item = null, preset = {}, back = null } = $props();
  const s = SCHEMAS[kind];
  const base = { ...(item ? {} : s.defaults?.() || {}), ...(item || {}), ...preset };
  const values = s.load ? s.load(base) : base;

  async function save(v, file) {
    if (file) {
      try {
        Object.assign(v, await addFile(file, fileShared(item?.fileId, kind, item?.id) ? null : item?.fileId));
      } catch {
        toast('No se pudo guardar el archivo');
        return;
      }
    }
    for (const k of Object.keys(v)) if (typeof v[k] === 'string') v[k] = v[k].trim();
    s.beforeSave?.(v);
    const req = s.fields.find((f) => f.req && !v[f.k]);
    if (req) return toast(`Falta: ${req.label}`);
    const id = saveItem(kind, v);
    toast(item ? 'Cambios guardados' : 'Guardado');
    // After adding a doctor, offer to book right away.
    // Doctor added from another form (e.g. a new cita): go back to it with the doctor chosen.
    if (back) {
      const p = { ...back.preset, [back.key]: id };
      for (const f of SCHEMAS[back.kind].fields) if (f.follows === back.key) delete p[f.k];
      toast('Doctor guardado');
      return openSheet(back.kind, back.item, { preset: p });
    }
    if (!item && kind === 'doctores') toast('Doctor guardado', { label: 'Agendar cita', run: () => openSheet('citas', null, { preset: { doctor: id } }) });
    // After adding a medicina with its receta, offer to add another one from the same receta.
    if (!item && kind === 'medicamentos' && v.fileId) toast('Guardado', { label: 'Otra de esta receta', run: () => openSheet('medicamentos', null, { preset: s.mismaReceta(v) }) });
    closeSheet();
  }
  function del() {
    if (!confirm(`¿Eliminar "${s.title(item)}"?`)) return;
    removeItem(kind, item.id);
    closeSheet();
  }
</script>

<Form fields={s.fields} {values} onsave={save} ondelete={item?.id ? del : null} saveLabel={item ? 'Guardar cambios' : 'Guardar'}
  onnewdoctor={kind === 'doctores' ? null : (vals, key) => openSheet('doctores', null, { back: { kind, item, preset: vals, key } })} />
