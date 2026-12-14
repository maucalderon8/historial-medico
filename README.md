# 🩺 Mi Salud · Historial médico

PWA mobile-first (Svelte 5 + Vite, el mismo stack que Finanzas) con API en Vercel Functions para llevar mi historial médico: citas con varios doctores, estudios pendientes, medicamentos, recetas y análisis.

```bash
npm install
npm run dev      # desarrollo (accesible desde el celular en la misma red)
npm run build    # genera dist/
```

## Secciones
**Inicio** (próxima cita, agenda de 14 días, estudios vencidos, medicinas por resurtir, hábitos de hoy) · **Citas** · **Doctores** · **Estudios** · **Medicinas** · **Documentos** (recetas, análisis, imágenes) · **Recordatorios** · **Hábitos** · **Mediciones** (con gráfica) · **Síntomas** · **Mi perfil** (alergias, sangre, emergencia) · **Resumen para el doctor** (imprimir / PDF).

Cada doctor tiene un color, así sus citas y estudios se distinguen de un vistazo; las listas se pueden filtrar por doctor. Las citas se agregan al calendario del celular con alarmas (un día y dos horas antes).

## Datos y nube (Vercel)
La app es *offline-first*: todo se guarda en el dispositivo y se sincroniza con su propia API en Vercel (`/api`), igual que bitacora-salud:

- **Neon Postgres** (Vercel Marketplace) guarda los registros en la tabla `salud_records` (se crea sola).
- **Vercel Blob privado** guarda recetas, análisis y fotos; se suben directo desde el navegador con un token de corta duración y solo se leen a través de `/api/files` con sesión.
- **APP_PASSWORD** protege la app (con bloqueo de 15 min tras 10 intentos fallidos) y **SESSION_SECRET** firma la cookie de sesión (30 días).

Variables en Vercel → Settings → Environment Variables: `DATABASE_URL` (la pone Neon), `BLOB_READ_WRITE_TOKEN` (la pone Blob), `APP_PASSWORD` y `SESSION_SECRET` (32+ caracteres). Sin base de datos conectada, la app funciona solo en el dispositivo.

Desarrollo local sin Neon: `LOCAL_DB=1 APP_PASSWORD=… SESSION_SECRET=… npm run dev` (base de datos en memoria).

**Publicación:** cada push a `main` se publica automáticamente en Vercel.

**Instalar en iPhone:** abre la URL en Safari → Compartir → *Agregar a inicio*.
