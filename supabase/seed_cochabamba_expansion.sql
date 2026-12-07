begin;

-- Curated places. Noise levels come from community reports.
insert into public.lugares (id, nombre, categoria, latitud, longitud, direccion, horario, descripcion)
select lugar.id::uuid, lugar.nombre, lugar.categoria, lugar.latitud, lugar.longitud,
       lugar.direccion, lugar.horario, lugar.descripcion
from (values
  ('00000000-0000-4000-8100-000000000007', 'Parque de la Familia', 'parque',
   -17.38636, -66.16268, 'Avenida Rafael Urquidi (Costanera), Cochabamba', null,
   'A riverside park along the Río Rocha with paths and an illuminated fountain display. The area can get busy during shows.'),
  ('00000000-0000-4000-8100-000000000008', 'Parque Carlos de la Torre', 'parque',
   -17.38841, -66.14640, 'Avenida Aniceto Arce and Calle Colombia, Cochabamba', null,
   'A neighborhood park with jacarandas and fountains near the Nuestra Señora de Fátima church.'),
  ('00000000-0000-4000-8100-000000000009', 'Plaza de las Banderas', 'plaza',
   -17.38200, -66.15990, 'Avenida Ballivián (El Prado), Cochabamba', null,
   'A square at the northern end of El Prado featuring Andrés Gavilano’s sculpture Diversidad en Equilibrio.'),
  ('00000000-0000-4000-8100-000000000010', 'Plaza del Granado', 'plaza',
   -17.39050, -66.15790, 'Calle Baptista and Calle Ecuador, Cochabamba', null,
   'A small square in the historic center beside the Santa Teresa convent.'),
  ('00000000-0000-4000-8100-000000000011', 'TYPICA España', 'cafeteria',
   -17.38597, -66.15803, 'Calle España 661, between Calle La Paz and Calle Reza, Cochabamba', '07:30–22:00',
   'The El Prado branch of TYPICA Café y Tostaduría serves coffee, breakfast and pastries and has a patio.'),
  ('00000000-0000-4000-8100-000000000012', 'TYPICA Fidel Anze', 'cafeteria',
   -17.37156, -66.14883, 'Calle Fidel Anze, between Calle Melchor Urquidi and Calle José Quezada, Cochabamba', '07:30–22:00',
   'A TYPICA Café y Tostaduría branch with a patio, a short walk from Parque Fidel Anze.'),
  ('00000000-0000-4000-8100-000000000013', 'Biblioteca UNIFRANZ Cochabamba', 'biblioteca',
   -17.37495, -66.15843, 'Calle Portales 359 at Avenida Gualberto Villarroel, Cochabamba', 'Mon–Fri 08:00–22:00 · Sat 08:30–12:30',
   'A university library with a reading room. Visitors can consult materials on site by showing a valid Bolivian ID.'),
  ('00000000-0000-4000-8100-000000000014', 'Biblioteca Dr. Julio Rodríguez Rivas (UMSS)', 'biblioteca',
   -17.38760, -66.14914, 'Faculty of Medicine, new building, ground floor, Avenida Aniceto Arce 371, Cochabamba', 'Mon–Fri 07:00–20:00',
   'The UMSS Faculty of Medicine library offers individual and group study areas. On-site borrowing requires student documents.')
) as lugar(id, nombre, categoria, latitud, longitud, direccion, horario, descripcion)
where not exists (
  select 1 from public.lugares as existente
  where lower(existente.nombre) = lower(lugar.nombre) and existente.categoria = lugar.categoria
)
on conflict (id) do nothing;

commit;
