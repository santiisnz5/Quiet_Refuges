-- Quiet Refuges | Refugios de Silencio
-- Instalación en un proyecto nuevo de Supabase desde el SQL Editor.
-- Ejecuta este archivo completo una vez. El SQL crea las tablas y carga el catálogo público.
-- Incluye 15 lugares y 17 reportes, de los cuales 15 son estimados.
-- Los registros importados se desvinculan de las cuentas del proyecto anterior.
-- Las cuentas, favoritos, votos y archivos subidos se migran por separado.
-- El proyecto utiliza Supabase Auth para los perfiles y el depósito fotos-refugios para las imágenes.
-- Vincula la aplicación al proyecto con VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY.
-- Para habilitar el panel, despliega supabase/functions/admin-api/index.ts como admin-api.
-- Tras confirmar la cuenta administradora, usa la consulta comentada al final.

begin;

set local standard_conforming_strings = on;

do $$
begin
  if to_regclass('public.lugares') is not null
     or to_regclass('public.reportes') is not null
     or to_regclass('public.favoritos') is not null
     or to_regclass('public.validaciones_reportes') is not null
     or to_regclass('public.admin_users') is not null then
    raise exception 'Ya existen tablas de Quiet Refuges. Usa este archivo en un proyecto nuevo de Supabase.';
  end if;
end;
$$;

-- Tablas de lugares y reportes, y permisos de autor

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

-- Datos de los lugares y depósito para fotos

alter table public.lugares
  add column direccion text check (char_length(direccion) <= 240),
  add column horario text check (char_length(horario) <= 240),
  add column descripcion text check (char_length(descripcion) <= 1200),
  add column foto_path text,
  add column eliminado_en timestamptz,
  add constraint lugares_foto_del_autor check (
    foto_path is null or created_by is null or split_part(foto_path, '/', 1) = created_by::text
  );

create unique index lugares_foto_path_idx on public.lugares (foto_path) where foto_path is not null;

grant insert (direccion, horario, descripcion, foto_path),
  update (direccion, horario, descripcion, foto_path) on public.lugares to authenticated;
revoke delete on public.lugares from authenticated;
drop policy "Eliminar lugar propio" on public.lugares;

alter policy "Consultar lugares" on public.lugares using (eliminado_en is null);
alter policy "Editar lugar propio" on public.lugares
  using (eliminado_en is null and (select auth.uid()) = created_by);
alter policy "Consultar reportes" on public.reportes
  using (exists (select 1 from public.lugares where id = lugar_id));
alter policy "Registrar reporte propio" on public.reportes
  with check ((select auth.uid()) = created_by and exists (select 1 from public.lugares where id = lugar_id));
alter policy "Editar reporte propio" on public.reportes
  using ((select auth.uid()) = created_by and exists (select 1 from public.lugares where id = lugar_id));

create function public.retirar_lugar(lugar_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  foto text;
begin
  update public.lugares
  set eliminado_en = now()
  where id = lugar_id and created_by = (select auth.uid()) and eliminado_en is null
  returning foto_path into foto;

  if not found then
    raise exception 'Lugar no disponible para retirar' using errcode = 'P0002';
  end if;

  return foto;
end;
$$;

revoke execute on function public.retirar_lugar(uuid) from public, anon;
grant execute on function public.retirar_lugar(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-refugios', 'fotos-refugios', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Subir fotos propias de refugios" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos-refugios' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Consultar fotos propias de refugios" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos-refugios' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Borrar fotos propias sin lugar activo" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'fotos-refugios'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.lugares where foto_path = storage.objects.name)
  );

-- Lugares favoritos y validación comunitaria

create table public.favoritos (
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lugar_id uuid not null references public.lugares(id) on delete cascade,
  primary key (usuario_id, lugar_id)
);

create index favoritos_lugar_id_idx on public.favoritos (lugar_id);
alter table public.favoritos enable row level security;
revoke all on public.favoritos from public, anon, authenticated;
grant select, insert (lugar_id), delete on public.favoritos to authenticated;

create policy "Consultar favoritos propios" on public.favoritos
  for select to authenticated using ((select auth.uid()) = usuario_id);
create policy "Guardar favoritos propios" on public.favoritos
  for insert to authenticated with check (
    (select auth.uid()) = usuario_id and exists (select 1 from public.lugares where id = lugar_id)
  );
create policy "Quitar favoritos propios" on public.favoritos
  for delete to authenticated using ((select auth.uid()) = usuario_id);

alter table public.reportes add column revision bigint not null default 1;

create function public.actualizar_revision_reporte()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.observado_en, new.tranquilidad, new.decibeles_dba)
    is distinct from (old.observado_en, old.tranquilidad, old.decibeles_dba) then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$;

revoke execute on function public.actualizar_revision_reporte() from public, anon, authenticated;
create trigger reporte_actualiza_revision before update on public.reportes
  for each row execute function public.actualizar_revision_reporte();

create table public.validaciones_reportes (
  reporte_id uuid not null references public.reportes(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  revision bigint not null,
  primary key (reporte_id, usuario_id)
);

create index validaciones_usuario_idx on public.validaciones_reportes (usuario_id);
alter table public.validaciones_reportes enable row level security;
revoke all on public.validaciones_reportes from public, anon, authenticated;

create function public.resumen_validaciones(p_reportes uuid[])
returns table (reporte_id uuid, revision bigint, confirmaciones bigint, confirmado boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.revision, count(v.usuario_id),
         coalesce(bool_or(v.usuario_id = (select auth.uid())), false)
  from public.reportes r
  join public.lugares l on l.id = r.lugar_id and l.eliminado_en is null
  left join public.validaciones_reportes v on v.reporte_id = r.id and v.revision = r.revision
  where r.id = any(p_reportes)
  group by r.id, r.revision;
$$;

create function public.validar_reporte(p_reporte uuid, p_revision bigint, p_confirmado boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  votante uuid := auth.uid();
begin
  if votante is null then
    raise exception 'Sign in to confirm a report' using errcode = '42501';
  end if;

  perform 1
  from public.reportes r
  join public.lugares l on l.id = r.lugar_id and l.eliminado_en is null
  where r.id = p_reporte and r.revision = p_revision and r.created_by is distinct from votante
  for share of r, l;

  if not found then
    raise exception 'Report is unavailable or has changed' using errcode = 'P0002';
  end if;

  if p_confirmado then
    insert into public.validaciones_reportes (reporte_id, usuario_id, revision)
    values (p_reporte, votante, p_revision)
    on conflict (reporte_id, usuario_id) do update set revision = excluded.revision;
  else
    delete from public.validaciones_reportes
    where reporte_id = p_reporte and usuario_id = votante;
  end if;
end;
$$;

revoke execute on function public.resumen_validaciones(uuid[]) from public;
grant execute on function public.resumen_validaciones(uuid[]) to anon, authenticated;
revoke execute on function public.validar_reporte(uuid, bigint, boolean) from public, anon;
grant execute on function public.validar_reporte(uuid, bigint, boolean) to authenticated;

-- Comentarios y revisión de reportes

alter table public.reportes
  add column comentario text check (char_length(comentario) <= 1000);

grant insert (comentario), update (comentario) on public.reportes to authenticated;

create function public.actualizar_revision_comentario()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.comentario is distinct from old.comentario and to_jsonb(new) ? 'revision' then
    new.revision := old.revision + 1;
  end if;
  return new;
end;
$$;

revoke execute on function public.actualizar_revision_comentario() from public, anon, authenticated;
create trigger reporte_actualiza_revision_comentario before update of comentario on public.reportes
  for each row execute function public.actualizar_revision_comentario();

-- Acceso al panel de administración

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on public.admin_users from public, anon, authenticated;
grant select, insert, update, delete on public.admin_users to service_role;
grant select, insert, update, delete on public.lugares, public.reportes to service_role;

create function public.es_administrador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = (select auth.uid())
  );
$$;

revoke execute on function public.es_administrador() from public, anon;
grant execute on function public.es_administrador() to authenticated;

-- Catálogo público. Los UUID conservan el vínculo con las imágenes del proyecto web.

insert into public.lugares (id, nombre, categoria, latitud, longitud, direccion, horario, descripcion, created_at, created_by) values
  ('00000000-0000-4000-8100-000000000014', 'Biblioteca Dr. Julio Rodríguez Rivas (UMSS)', 'biblioteca', -17.3876, -66.14914, 'Faculty of Medicine, new building, ground floor, Avenida Aniceto Arce 371, Cochabamba', 'Mon–Fri 07:00–20:00', 'The UMSS Faculty of Medicine library offers individual and group study areas. On-site borrowing requires student documents.', '2026-12-07T03:18:46.31671+00:00', null),
  ('00000000-0000-4000-8100-000000000001', 'Biblioteca Municipal Jesús Lara', 'biblioteca', -17.39188, -66.15581, 'Casa de la Cultura, Avenida Heroínas y Calle 25 de Mayo, Cochabamba', null, 'Municipal public library in the Casa de la Cultura.', '2026-12-03T15:06:06.41693+00:00', null),
  ('00000000-0000-4000-8100-000000000013', 'Biblioteca UNIFRANZ Cochabamba', 'biblioteca', -17.37495, -66.15843, 'Calle Portales 359 at Avenida Gualberto Villarroel, Cochabamba', 'Mon–Fri 08:00–22:00 · Sat 08:30–12:30', 'A university library with a reading room. Visitors can consult materials on site by showing a valid Bolivian ID.', '2026-12-07T03:18:46.31671+00:00', null),
  ('00000000-0000-4000-8100-000000000002', 'Jardín Botánico Martín Cárdenas', 'parque', -17.37768, -66.1402, 'Calle Raúl Rivero Torrez, Cochabamba', null, 'Public botanical garden on the eastern side of Cochabamba.', '2026-12-03T15:06:06.41693+00:00', null),
  ('00000000-0000-4000-8100-000000000008', 'Parque Carlos de la Torre', 'parque', -17.38841, -66.1464, 'Avenida Aniceto Arce and Calle Colombia, Cochabamba', null, 'A neighborhood park with jacarandas and fountains near the Nuestra Señora de Fátima church.', '2026-12-07T03:18:46.31671+00:00', null),
  ('00000000-0000-4000-8100-000000000007', 'Parque de la Familia', 'parque', -17.38636, -66.16268, 'Avenida Rafael Urquidi (Costanera), Cochabamba', null, 'A riverside park along the Río Rocha with paths and an illuminated fountain display. The area can get busy during shows.', '2026-12-07T03:18:46.31671+00:00', null),
  ('00000000-0000-4000-8100-000000000003', 'Parque Fidel Anze', 'parque', -17.37056, -66.15233, 'Calle Fidel Anze, Queru Queru, Cochabamba', null, 'Urban green space north of the city center.', '2026-12-03T15:06:06.41693+00:00', null),
  ('00000000-0000-4000-8100-000000000004', 'Parque Lincoln', 'parque', -17.37005, -66.16921, 'Calle Lincoln, entre Gabriel René Moreno y Melchor Pérez, Cochabamba', null, 'Neighborhood park in the northwestern part of the city.', '2026-12-03T15:06:06.41693+00:00', null),
  ('00000000-0000-4000-8100-000000000006', 'Plaza 14 de Septiembre', 'plaza', -17.39381, -66.15693, 'Plaza 14 de Septiembre, Centro Histórico, Cochabamba', null, 'The main square in Cochabamba’s historic center.', '2026-12-03T15:06:06.41693+00:00', null),
  ('00000000-0000-4000-8100-000000000005', 'Plaza Colón', 'plaza', -17.38807, -66.15584, 'Plaza Colón, Centro, Cochabamba', null, 'Public square in central Cochabamba.', '2026-12-03T15:06:06.41693+00:00', null),
  ('00000000-0000-4000-8100-000000000009', 'Plaza de las Banderas', 'plaza', -17.382, -66.1599, 'Avenida Ballivián (El Prado), Cochabamba', null, 'A square at the northern end of El Prado featuring Andrés Gavilano’s sculpture Diversidad en Equilibrio.', '2026-12-07T03:18:46.31671+00:00', null),
  ('00000000-0000-4000-8100-000000000010', 'Plaza del Granado', 'plaza', -17.3905, -66.1579, 'Calle Baptista and Calle Ecuador, Cochabamba', null, 'A small square in the historic center beside the Santa Teresa convent.', '2026-12-07T03:18:46.31671+00:00', null),
  ('f031149c-cbd1-4552-b9a4-042a38150eae', 'Plaza Sucre', 'plaza', -17.3923466058564, -66.1480901203122, 'Calle José Antonio de Sucre, Cochabamba, Bolivia', null, 'Cerca de la universidad mayor de san Simón, por la facultad de derecho', '2026-12-03T17:14:34.89041+00:00', null),
  ('00000000-0000-4000-8100-000000000011', 'TYPICA España', 'cafeteria', -17.38597, -66.15803, 'Calle España 661, between Calle La Paz and Calle Reza, Cochabamba', '07:30–22:00', 'The El Prado branch of TYPICA Café y Tostaduría serves coffee, breakfast and pastries and has a patio.', '2026-12-07T03:18:46.31671+00:00', null),
  ('00000000-0000-4000-8100-000000000012', 'TYPICA Fidel Anze', 'cafeteria', -17.37156, -66.14883, 'Calle Fidel Anze, between Calle Melchor Urquidi and Calle José Quezada, Cochabamba', '07:30–22:00', 'A TYPICA Café y Tostaduría branch with a patio, a short walk from Parque Fidel Anze.', '2026-12-07T03:18:46.31671+00:00', null);

-- Reportes públicos y estimaciones con sus comentarios originales.

insert into public.reportes (id, lugar_id, observado_en, tranquilidad, decibeles_dba, comentario, revision, created_at, created_by) values
  ('78efcea9-71b0-435f-9a63-000000000001', '00000000-0000-4000-8100-000000000001', '2026-12-08T02:50:35.102621+00:00', null, 43, 'Estimo 43 dBA en la sala de lectura de la Casa de la Cultura. Me imagino un ambiente tranquilo para leer, con algún paso o una pregunta en voz baja de vez en cuando.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('1824c70b-11ff-40f2-9a08-b8bd151e60c4', '00000000-0000-4000-8100-000000000002', '2026-12-03T16:49:43.777897+00:00', null, 20, 'Es un lugar pacifico', 1, '2026-12-03T16:49:43.777897+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000002', '00000000-0000-4000-8100-000000000002', '2026-12-08T02:50:35.102621+00:00', null, 60, 'Estimo 60 dBA en los senderos más concurridos del jardín. Cerca de la entrada podrían mezclarse las conversaciones de quienes pasean con el ruido de la calle.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000003', '00000000-0000-4000-8100-000000000003', '2026-12-08T02:50:35.102621+00:00', null, 60, 'Le pondría 60 dBA a los senderos principales del parque Fidel Anze. Pensé en la gente que camina y conversa, junto con algún auto que pase por las calles de alrededor.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000004', '00000000-0000-4000-8100-000000000004', '2026-12-08T02:50:35.102621+00:00', null, 54, 'Desde una banca dentro del parque Lincoln, 54 dBA me parece razonable. Lo que más se podría oír son las conversaciones cercanas y algún auto que pase de vez en cuando.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000005', '00000000-0000-4000-8100-000000000005', '2026-12-08T02:50:35.102621+00:00', null, 63, 'En una tarde común, le pondría 63 dBA. Al estar en pleno centro, se mezclarían las conversaciones dentro de la plaza y el tránsito de las calles que la rodean.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000006', '00000000-0000-4000-8100-000000000006', '2026-12-08T02:50:35.102621+00:00', null, 65, 'Estimo 65 dBA en una tarde normal en la plaza principal. La gente que cruza la plaza o se detiene a conversar podría mantener un ruido de fondo bastante constante.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000007', '00000000-0000-4000-8100-000000000007', '2026-12-08T02:50:35.102621+00:00', null, 63, 'Estimo 63 dBA en los senderos junto al río, fuera del espectáculo de fuentes. Las conversaciones de las familias y el tránsito de la Costanera todavía podrían hacer que el lugar se sienta bastante animado.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000008', '00000000-0000-4000-8100-000000000008', '2026-12-08T02:50:35.102621+00:00', null, 63, 'Diría 63 dBA del lado de la avenida Aniceto Arce. Cerca de la esquina, el tránsito podría mezclarse con las voces de la gente que está en el parque.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000009', '00000000-0000-4000-8100-000000000009', '2026-12-08T02:50:35.102621+00:00', null, 72, 'Diría 72 dBA del lado de El Prado en un momento de bastante movimiento. El ruido de los vehículos de la avenida Ballivián se podría oír incluso dentro de la plaza, junto con el movimiento de los peatones.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000010', '00000000-0000-4000-8100-000000000010', '2026-12-08T02:50:35.102621+00:00', null, 52, 'Le pondría 52 dBA al sector de la plaza junto al convento de Santa Teresa. Me parece razonable por los pasos, alguna conversación y el paso ocasional de un auto.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000011', '00000000-0000-4000-8100-000000000011', '2026-12-08T02:50:35.102621+00:00', null, 63, 'Desde una mesa del patio, le pondría 63 dBA. Se podrían oír las conversaciones de otras mesas, el ruido de las tazas y algo del tránsito de la calle España.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000012', '00000000-0000-4000-8100-000000000012', '2026-12-08T02:50:35.102621+00:00', null, 70, 'Estimo 70 dBA cuando la cafetería está concurrida. Varias mesas conversando al mismo tiempo, el molino de café y las tazas en la barra podrían subir bastante el ruido.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000013', '00000000-0000-4000-8100-000000000013', '2026-12-08T02:50:35.102621+00:00', null, 48, 'Le pondría 48 dBA a la sala de lectura de la UNIFRANZ. La gente que entra y sale, las sillas al moverse y alguna consulta por un libro sumarían un poco de ruido en una sala generalmente tranquila.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('8fb76ece-7202-4663-91c4-d6748ad2ef08', '00000000-0000-4000-8100-000000000013', '2026-12-08T03:00:19.937483+00:00', null, 33, 'Es un ambiente muy agradable, la atencion igual es muy buena', 1, '2026-12-08T03:00:19.937483+00:00', null),
  ('78efcea9-71b0-435f-9a63-000000000014', '00000000-0000-4000-8100-000000000014', '2026-12-08T02:50:35.102621+00:00', null, 50, 'Para la biblioteca de Medicina, diría 50 dBA. Quienes estudian por su cuenta suelen aportar poco ruido, aunque cerca de los grupos de estudio se podrían oír conversaciones en voz baja.', 3, '2026-12-08T02:50:35.102621+00:00', null),
  ('78efcea9-71b0-435f-9a63-042a38150eae', 'f031149c-cbd1-4552-b9a4-042a38150eae', '2026-12-08T02:50:35.102621+00:00', null, 58, 'Estimo 58 dBA cerca de la Facultad de Derecho de la UMSS. Las conversaciones de los estudiantes que pasan o se quedan a charlar se sumarían al ruido de los vehículos en la calle Sucre.', 3, '2026-12-08T02:50:35.102621+00:00', null);

notify pgrst, 'reload schema';
commit;

-- Asignar el rol desde el SQL Editor después de crear y confirmar esa cuenta.
-- Sustituye el correo de ejemplo y ejecuta el siguiente bloque por separado.
-- insert into public.admin_users (user_id)
-- select id
-- from auth.users
-- where lower(email) = lower('ADMIN_EMAIL_HERE')
--   and email_confirmed_at is not null
-- on conflict (user_id) do nothing;
