const commons = 'https://commons.wikimedia.org/wiki/File:';
const licencias = {
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
};

function foto(archivo, alt, autor, tituloOriginal, licencia) {
  return {
    url: `${import.meta.env.BASE_URL}images/cochabamba/${archivo}.jpg`,
    alt,
    autor,
    titulo: tituloOriginal.replace(/\.jpg$/i, ''),
    fuente: commons + encodeURIComponent(tituloOriginal.replaceAll(' ', '_')),
    licencia,
    urlLicencia: licencias[licencia],
  };
}

export const fotosCochabamba = {
  '00000000-0000-4000-8100-000000000001': foto(
    'biblioteca-jesus-lara', 'Entrance to Biblioteca Municipal Jesús Lara',
    'Susu Phisi', 'Ingreso biblioteca Jesús Lara.jpg', 'CC BY-SA 4.0',
  ),
  '00000000-0000-4000-8100-000000000002': foto(
    'jardin-botanico', 'Fountain at the entrance to Jardín Botánico Martín Cárdenas',
    'eduardorudas', 'Fuente en la Entrada del Jardín Botánico Martín Cárdenas de Cochabamba.jpg', 'CC BY 2.0',
  ),
  '00000000-0000-4000-8100-000000000003': foto(
    'parque-fidel-anze', 'View of Parque Fidel Anze in Cochabamba',
    'Parallelepiped09', 'Fidel Anze Cochabamba.jpg', 'CC BY-SA 4.0',
  ),
  '00000000-0000-4000-8100-000000000004': foto(
    'parque-lincoln', 'Aerial view of Parque Lincoln in Cochabamba',
    'Parallelepiped09', 'Parque Lincoln, Cbba.jpg', 'CC BY-SA 4.0',
  ),
  '00000000-0000-4000-8100-000000000005': foto(
    'plaza-colon', 'Central fountain and palms in Plaza Colón',
    'MollySVH', 'Plaza Colón en Cochabamba.jpg', 'CC BY 2.0',
  ),
  '00000000-0000-4000-8100-000000000006': foto(
    'plaza-14-de-septiembre', 'Buildings along Plaza 14 de Septiembre',
    'Yerelitza Vargas Marza', 'Plaza 14 de Septiembre Cochabamba.jpg', 'CC BY-SA 4.0',
  ),
};
