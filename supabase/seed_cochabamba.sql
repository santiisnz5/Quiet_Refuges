begin;

-- Real public locations and their addresses.
insert into public.lugares (id, nombre, categoria, latitud, longitud, direccion, descripcion) values
  ('00000000-0000-4000-8100-000000000001', 'Biblioteca Municipal Jesús Lara', 'biblioteca', -17.39188, -66.15581, 'Casa de la Cultura, Avenida Heroínas y Calle 25 de Mayo, Cochabamba', 'Municipal public library in the Casa de la Cultura.'),
  ('00000000-0000-4000-8100-000000000002', 'Jardín Botánico Martín Cárdenas', 'parque', -17.37768, -66.1402, 'Calle Raúl Rivero Torrez, Cochabamba', 'Public botanical garden on the eastern side of Cochabamba.'),
  ('00000000-0000-4000-8100-000000000003', 'Parque Fidel Anze', 'parque', -17.37056, -66.15233, 'Calle Fidel Anze, Queru Queru, Cochabamba', 'Urban green space north of the city center.'),
  ('00000000-0000-4000-8100-000000000004', 'Parque Lincoln', 'parque', -17.37005, -66.16921, 'Calle Lincoln, entre Gabriel René Moreno y Melchor Pérez, Cochabamba', 'Neighborhood park in the northwestern part of the city.'),
  ('00000000-0000-4000-8100-000000000005', 'Plaza Colón', 'plaza', -17.38807, -66.15584, 'Plaza Colón, Centro, Cochabamba', 'Public square in central Cochabamba.'),
  ('00000000-0000-4000-8100-000000000006', 'Plaza 14 de Septiembre', 'plaza', -17.39381, -66.15693, 'Plaza 14 de Septiembre, Centro Histórico, Cochabamba', 'The main square in Cochabamba’s historic center.')
on conflict (id) do nothing;

-- Clear the six values inserted by the earlier demo seed, if present.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'lugares' and column_name = 'decibeles_demo'
  ) then
    update public.lugares as lugar
    set decibeles_demo = null
    from (values
      ('00000000-0000-4000-8100-000000000001'::uuid, 37),
      ('00000000-0000-4000-8100-000000000002'::uuid, 53),
      ('00000000-0000-4000-8100-000000000003'::uuid, 54),
      ('00000000-0000-4000-8100-000000000004'::uuid, 57),
      ('00000000-0000-4000-8100-000000000005'::uuid, 63),
      ('00000000-0000-4000-8100-000000000006'::uuid, 57)
    ) as ejemplo(id, decibeles)
    where lugar.id = ejemplo.id and lugar.decibeles_demo = ejemplo.decibeles;
  end if;
end;
$$;

commit;
