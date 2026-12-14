# 🩺 Mi Salud · Historial médico

PWA mobile-first (Svelte 5 + Vite, el mismo stack que Finanzas) para llevar mi historial médico: citas con varios doctores, estudios pendientes, medicamentos, recetas y análisis.

```bash
npm install
npm run dev      # desarrollo (accesible desde el celular en la misma red)
npm run build    # genera dist/
```

## Secciones
**Inicio** (próxima cita, agenda de 14 días, estudios vencidos, medicinas por resurtir, hábitos de hoy) · **Citas** · **Doctores** · **Estudios** · **Medicinas** · **Documentos** (recetas, análisis, imágenes) · **Recordatorios** · **Hábitos** · **Mediciones** (con gráfica) · **Síntomas** · **Mi perfil** (alergias, sangre, emergencia) · **Resumen para el doctor** (imprimir / PDF).

Cada doctor tiene un color, así sus citas y estudios se distinguen de un vistazo; las listas se pueden filtrar por doctor. Las citas se agregan al calendario del celular con alarmas (un día y dos horas antes).

## Datos y nube (opcional)
Sin configuración, todo se guarda **solo en el dispositivo** (localStorage + IndexedDB para archivos); en Ajustes ⚙️ se descarga y restaura un respaldo.

Para sincronizar entre computadora y celular con cuenta (igual que Finanzas):
1. En Supabase → SQL Editor corre `supabase/schema.sql` (crea la tabla `salud_records` y el bucket privado `salud-archivos`; puede ser el mismo proyecto de Finanzas).
2. En Vercel → Settings → Environment Variables agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (llave *publishable*) y vuelve a publicar.

Con la nube activada la app pide iniciar sesión, y cada persona solo ve sus propios datos (row-level security).

**Publicación:** cada push a `main` se publica automáticamente en Vercel.

**Instalar en iPhone:** abre la URL en Safari → Compartir → *Agregar a inicio*.
