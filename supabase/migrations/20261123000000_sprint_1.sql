begin;

create table public.lugares (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 120),
  categoria text not null check (categoria in ('parque', 'cafeteria', 'biblioteca', 'plaza')),
  latitud double precision not null check (latitud between -90 and 90),
  longitud double precision not null check (longitud between -180 and 180),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.reportes (
  id uuid primary key default gen_random_uuid(),
  lugar_id uuid not null references public.lugares(id) on delete restrict,
  observado_en timestamptz not null default now(),
  tranquilidad smallint check (tranquilidad between 1 and 5),
  decibeles_dba numeric(5, 2) check (decibeles_dba between 0 and 200),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (tranquilidad is not null or decibeles_dba is not null)
);

create index lugares_created_by_idx on public.lugares (created_by);
create index reportes_lugar_observado_idx on public.reportes (lugar_id, observado_en desc);
create index reportes_created_by_idx on public.reportes (created_by);

alter table public.lugares enable row level security;
alter table public.reportes enable row level security;

revoke all on public.lugares, public.reportes from public, anon, authenticated;
grant select on public.lugares, public.reportes to anon, authenticated;
grant insert (nombre, categoria, latitud, longitud),
  update (nombre, categoria, latitud, longitud), delete
  on public.lugares to authenticated;
grant insert (lugar_id, observado_en, tranquilidad, decibeles_dba),
  update (observado_en, tranquilidad, decibeles_dba), delete
  on public.reportes to authenticated;

create policy "Consultar lugares"
  on public.lugares for select to anon, authenticated using (true);
create policy "Registrar lugar propio"
  on public.lugares for insert to authenticated with check ((select auth.uid()) = created_by);
create policy "Editar lugar propio"
  on public.lugares for update to authenticated
  using ((select auth.uid()) = created_by)
  with check ((select auth.uid()) = created_by);
create policy "Eliminar lugar propio"
  on public.lugares for delete to authenticated using ((select auth.uid()) = created_by);

create policy "Consultar reportes"
  on public.reportes for select to anon, authenticated using (true);
create policy "Registrar reporte propio"
  on public.reportes for insert to authenticated with check ((select auth.uid()) = created_by);
create policy "Editar reporte propio"
  on public.reportes for update to authenticated
  using ((select auth.uid()) = created_by)
  with check ((select auth.uid()) = created_by);
create policy "Eliminar reporte propio"
  on public.reportes for delete to authenticated using ((select auth.uid()) = created_by);

commit;
