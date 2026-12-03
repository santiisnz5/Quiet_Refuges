import { fotosCochabamba } from '../data/fotos-cochabamba.js';

const licenciaCompartida = {
  licencia: 'CC BY-SA 4.0',
  urlLicencia: 'https://creativecommons.org/licenses/by-sa/4.0/',
};
const base = import.meta.env.BASE_URL;
const fotos = [
  {
    ...fotosCochabamba['00000000-0000-4000-8100-000000000002'],
    categoria: 'Parks', titulo: 'Jardín Botánico Martín Cárdenas', ciudad: 'Cochabamba',
  },
  {
    ...fotosCochabamba['00000000-0000-4000-8100-000000000005'],
    categoria: 'Public squares', titulo: 'Plaza Colón', ciudad: 'Cochabamba',
  },
  {
    ...licenciaCompartida,
    categoria: 'Libraries', titulo: 'Biblioteca Municipal Jesús Lara', ciudad: 'Cochabamba',
    url: `${base}images/cochabamba/biblioteca-sala-lectura.jpg`,
    alt: 'Reading tables and shelves inside Biblioteca Municipal Jesús Lara',
    autor: 'Susu Phisi', fuente: 'https://commons.wikimedia.org/wiki/File:Vista_interior_Biblioteca.jpg',
  },
  {
    ...licenciaCompartida,
    categoria: 'Cafés', titulo: 'Café Típica', ciudad: 'La Paz',
    url: `${base}images/cafe-tipica.jpg`, alt: 'Cups of coffee and pastries at Café Típica',
    autor: 'Chelmyart', fuente: 'https://commons.wikimedia.org/wiki/File:Caf%C3%A9_T%C3%ADpica,_La_Paz_Bolivia.jpg',
  },
];

const contenedor = document.querySelector('#carrusel-escenas');
const estado = document.querySelector('#estado-carrusel');

const escenas = fotos.map((foto, indice) => {
  const escena = document.createElement('figure');
  escena.className = 'account-slide';
  escena.hidden = indice !== 0;

  const imagen = document.createElement('img');
  imagen.loading = indice === 0 ? 'eager' : 'lazy';
  imagen.decoding = 'async';
  imagen.src = foto.url;
  imagen.alt = foto.alt;

  const pie = document.createElement('figcaption');
  const categoria = document.createElement('p');
  categoria.className = 'eyebrow';
  categoria.textContent = foto.categoria;
  const titulo = document.createElement('p');
  titulo.className = 'account-slide-title';
  titulo.textContent = foto.titulo;
  const ciudad = document.createElement('p');
  ciudad.textContent = foto.ciudad;

  const credito = document.createElement('p');
  credito.className = 'account-slide-credit';
  const fuente = document.createElement('a');
  fuente.href = foto.fuente;
  fuente.textContent = foto.autor;
  const licencia = document.createElement('a');
  licencia.href = foto.urlLicencia;
  licencia.textContent = foto.licencia;
  credito.append(fuente, ' · ', licencia, ' · Resized and cropped');
  pie.append(categoria, titulo, ciudad, credito);
  escena.append(imagen, pie);
  contenedor.append(escena);
  return escena;
});

let actual = 0;
function avanzar(paso) {
  escenas[actual].hidden = true;
  actual = (actual + paso + escenas.length) % escenas.length;
  escenas[actual].hidden = false;
  const foto = fotos[actual];
  estado.textContent = `${foto.categoria} · ${foto.titulo}, ${foto.ciudad} · ${actual + 1} of ${escenas.length}`;
}

document.querySelector('#foto-anterior').addEventListener('click', () => avanzar(-1));
document.querySelector('#foto-siguiente').addEventListener('click', () => avanzar(1));
contenedor.closest('.account-carousel').addEventListener('keydown', (evento) => {
  if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
  evento.preventDefault();
  avanzar(evento.key === 'ArrowRight' ? 1 : -1);
});
