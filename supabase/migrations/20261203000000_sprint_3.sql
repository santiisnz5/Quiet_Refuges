begin;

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

notify pgrst, 'reload schema';
commit;
