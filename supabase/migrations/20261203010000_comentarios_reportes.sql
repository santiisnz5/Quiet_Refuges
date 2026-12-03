begin;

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

notify pgrst, 'reload schema';
commit;
