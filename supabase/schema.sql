-- Mi Salud: one table holds every record (citas, doctores, estudios, …) and a private
-- Storage bucket holds the attached files. Run this once in Supabase → SQL Editor.
-- It can live in the same Supabase project as Finanzas: it uses its own table and bucket.

create table if not exists public.salud_records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('perfil', 'citas', 'doctores', 'estudios', 'medicamentos', 'archivos', 'recordatorios', 'habitos', 'mediciones', 'sintomas')),
  id         text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);

-- Each person can only see and change their own rows.
alter table public.salud_records enable row level security;

drop policy if exists "Own salud records" on public.salud_records;
create policy "Own salud records" on public.salud_records
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Private bucket for recetas, análisis and other files. Each user writes under <user id>/.
insert into storage.buckets (id, name, public)
values ('salud-archivos', 'salud-archivos', false)
on conflict (id) do nothing;

drop policy if exists "Own salud files" on storage.objects;
create policy "Own salud files" on storage.objects
  for all
  to authenticated
  using (bucket_id = 'salud-archivos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'salud-archivos' and (storage.foldername(name))[1] = (select auth.uid())::text);
