const commons = 'https://commons.wikimedia.org/wiki/File:';
const licencias = {
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
};

function foto(archivo, alt, autor, tituloOriginal, licencia, optimizada = false) {
  return {
    url: `${import.meta.env.BASE_URL}images/cochabamba/${archivo}.jpg`,
    alt,
    autor,
    titulo: tituloOriginal.replace(/\.jpg$/i, ''),
    fuente: commons + encodeURIComponent(tituloOriginal.replaceAll(' ', '_')),
    licencia,
    urlLicencia: licencias[licencia],
    optimizada,
  };
}

const typicaEspana = 'https://www.typica.com.bo/espana';
const typicaFidelAnze = 'https://www.typica.com.bo/fiddel-anze';

export const horariosOficialesCochabamba = {
  '00000000-0000-4000-8100-000000000011': {
    horario: '07:30–22:00',
    fuente: typicaEspana,
  },
  '00000000-0000-4000-8100-000000000012': {
    horario: '07:30–22:00',
    fuente: typicaFidelAnze,
  },
  '00000000-0000-4000-8100-000000000013': {
    horario: 'Mon–Fri 08:00–22:00 · Sat 08:30–12:30',
    fuente: 'https://bibliovirtual.unifranz.edu.bo/cgi-bin/koha/opac-library.pl?branchcode=BCBA',
  },
  '00000000-0000-4000-8100-000000000014': {
    horario: 'Mon–Fri 07:00–20:00',
    fuente: 'https://med.umss.edu.bo/biblioteca/',
  },
};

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
  '00000000-0000-4000-8100-000000000007': foto(
    'parque-de-la-familia', 'Illuminated fountains at Parque de la Familia',
    'Gatol fotografia', 'Fuente de Aguas Danzantes del Parque de la Familia, Cochabamba 01.jpg', 'CC BY-SA 2.0', true,
  ),
  '00000000-0000-4000-8100-000000000008': foto(
    'parque-carlos-de-la-torre', 'Jacarandas and the north fountain in Parque Carlos de la Torre',
    '51114u9', 'Jacarandas y Fuente de agua en el Parque Carlos De la Torre, Cochabamba.jpg', 'CC BY-SA 4.0', true,
  ),
  '00000000-0000-4000-8100-000000000009': foto(
    'plaza-de-las-banderas', 'The sculpture at Plaza de las Banderas in Cochabamba',
    'Quique Velasco', 'Plaza de las Banderas de Cochabamba.jpg', 'CC BY-SA 4.0', true,
  ),
  '00000000-0000-4000-8100-000000000010': foto(
    'plaza-del-granado', 'Statues of the bishop and the poet in Plaza del Granado',
    'Tarapecosi', 'Estatuas del obispo y del poeta en la plaza del casco colonial.jpg', 'CC BY-SA 3.0', true,
  ),
  '00000000-0000-4000-8100-000000000011': {
    url: 'https://cdn.prod.website-files.com/67979a51585820c87ec60d07/6a06932adba1027861afe961__SG_7073.avif',
    alt: 'The coffee bar inside TYPICA España in Cochabamba',
    titulo: 'TYPICA España',
    autor: 'Typica',
    fuente: typicaEspana,
  },
  '00000000-0000-4000-8100-000000000012': {
    url: 'https://cdn.prod.website-files.com/67979a51585820c87ec60d07/6a02012796b419388f44f195_unnamed.jpg',
    alt: 'Outdoor seating at TYPICA Fidel Anze in Cochabamba',
    titulo: 'TYPICA Fidel Anze',
    autor: 'Typica',
    fuente: typicaFidelAnze,
  },
  '00000000-0000-4000-8100-000000000013': foto(
    'biblioteca-unifranz', 'Exterior of the UNIFRANZ Cochabamba campus that houses the library',
    'IsmaelMontes', 'Universidad Franz Tamayo - Unifranz Sede Cochabamba.jpg', 'CC BY-SA 4.0', true,
  ),
  '00000000-0000-4000-8100-000000000014': foto(
    'biblioteca-medicina-umss', 'Exterior of the newer UMSS Faculty of Medicine building that houses the library',
    'Trujillosandra', '20180926 134040 Edificio nuevo facultad de medicina Cochabamba.jpg', 'CC BY-SA 4.0', true,
  ),
};
