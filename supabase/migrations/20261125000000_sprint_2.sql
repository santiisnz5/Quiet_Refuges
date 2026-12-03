begin;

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

notify pgrst, 'reload schema';
commit;
