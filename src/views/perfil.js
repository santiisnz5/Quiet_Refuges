import { nombreLugar } from '../models/lugares.js';
import { mostrarEnlaceDireccion } from './enlace-mapa.js';

const formulario = document.querySelector('#formulario-perfil');
const nombre = document.querySelector('#perfil-nombre');
const nacimiento = document.querySelector('#perfil-nacimiento');
const foto = document.querySelector('#perfil-foto');
const imagen = document.querySelector('#perfil-avatar');
const iniciales = document.querySelector('#perfil-iniciales');
const nombreVisible = document.querySelector('#profile-title');
const estado = document.querySelector('#estado-perfil');
const tipos = ['reportes', 'guardados'];
const paneles = Object.fromEntries(tipos.map((tipo) => [tipo, {
  tab: document.querySelector(`#tab-${tipo}`),
  panel: document.querySelector(`#panel-${tipo}`),
  estado: document.querySelector(`#estado-mis-${tipo}`),
  lista: document.querySelector(`#mis-${tipo}`),
  mas: document.querySelector(`#mas-mis-${tipo}`),
}]));
const plantilla = document.querySelector('#plantilla-actividad');
const fecha = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
const numero = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const mapas = new Map();
const ubicaciones = new WeakMap();
const observador = new IntersectionObserver((entradas) => {
  for (const { isIntersecting, target } of entradas) {
    if (!isIntersecting) continue;
    observador.unobserve(target);
    const lugar = ubicaciones.get(target);
    void import('./mapa-leaflet.js').then(({ crearMapaMini }) => {
      if (!target.isConnected) return;
      if (!target.offsetWidth) observador.observe(target);
      else mapas.set(target, crearMapaMini(target, lugar));
    }).catch(() => { target.hidden = true; });
  }
}, { rootMargin: '120px' });

let avatar = '';
let vistaPrevia;

function activarPanel(tipo) {
  for (const [clave, { tab, panel }] of Object.entries(paneles)) {
    const activo = clave === tipo;
    tab.setAttribute('aria-selected', String(activo));
    tab.tabIndex = activo ? 0 : -1;
    panel.hidden = !activo;
  }
  for (const [contenedor, mapa] of mapas) {
    if (paneles[tipo].panel.contains(contenedor)) mapa.invalidateSize({ pan: false });
  }
}

function agregarTarjeta(lista, { lugar, lectura, categoria, observadoEn, descripcion }) {
  const ficha = plantilla.content.firstElementChild.cloneNode(true);
  const titulo = lugar ? nombreLugar(lugar) : 'Place unavailable';
  ficha.querySelector('h3').textContent = titulo;
  for (const [selector, valor] of [
    ['.activity-card-reading', lectura], ['.activity-card-category', categoria], ['.activity-card-description', descripcion],
  ]) {
    if (!valor) continue;
    const elemento = ficha.querySelector(selector);
    elemento.textContent = valor;
    elemento.hidden = false;
  }
  if (observadoEn) {
    const momento = ficha.querySelector('time');
    momento.dateTime = observadoEn;
    momento.textContent = fecha.format(new Date(observadoEn));
    momento.hidden = false;
  }
  lista.append(ficha);
  if (!lugar) return;

  const ubicacion = ficha.querySelector('.activity-card-location');
  mostrarEnlaceDireccion(ubicacion, lugar);
  ubicacion.hidden = false;
  const mapa = ficha.querySelector('.activity-card-map');
  mapa.setAttribute('role', 'group');
  mapa.setAttribute('aria-label', `Map preview for ${titulo}`);
  mapa.hidden = false;
  ubicaciones.set(mapa, lugar);
  observador.observe(mapa);
}

function mostrarFoto(url) {
  imagen.hidden = !url;
  iniciales.hidden = Boolean(url);
  if (url) imagen.src = url;
  else imagen.removeAttribute('src');
}

function limpiarVistaPrevia() {
  if (vistaPrevia) URL.revokeObjectURL(vistaPrevia);
  vistaPrevia = undefined;
}

imagen.addEventListener('error', () => mostrarFoto(''));

export const vistaPerfil = {
  preparar(alGuardar, alCargarMas, validarFoto) {
    const hoy = new Date();
    nacimiento.max = [hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()]
      .map((parte) => String(parte).padStart(2, '0')).join('-');
    foto.addEventListener('change', () => {
      limpiarVistaPrevia();
      try {
        validarFoto(foto.files[0]);
        this.estado('');
        if (foto.files[0]) vistaPrevia = URL.createObjectURL(foto.files[0]);
      } catch (error) {
        foto.value = '';
        this.estado(error.message, true);
      }
      mostrarFoto(vistaPrevia || avatar);
    });
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      alGuardar({ nombre: nombre.value.trim(), nacimiento: nacimiento.value, foto: foto.files[0] });
    });
    for (const [indice, tipo] of tipos.entries()) {
      const { tab, mas } = paneles[tipo];
      mas.addEventListener('click', () => alCargarMas(tipo));
      tab.addEventListener('click', () => activarPanel(tipo));
      tab.addEventListener('keydown', (evento) => {
        const siguiente = {
          ArrowLeft: (indice + tipos.length - 1) % tipos.length,
          ArrowRight: (indice + 1) % tipos.length,
          Home: 0,
          End: tipos.length - 1,
        }[evento.key];
        if (siguiente === undefined) return;
        evento.preventDefault();
        activarPanel(tipos[siguiente]);
        paneles[tipos[siguiente]].tab.focus();
      });
    }
  },

  mostrar({ nombre: guardado, nacimiento: fechaGuardada, avatar: url }, correo = '') {
    limpiarVistaPrevia();
    formulario.reset();
    nombre.value = guardado;
    nacimiento.value = fechaGuardada;
    nombreVisible.textContent = guardado || 'Your profile';
    iniciales.textContent = guardado.split(/\s+/).slice(0, 2).map((parte) => [...parte][0] ?? '').join('').toUpperCase()
      || correo.slice(0, 1).toUpperCase() || 'Q';
    avatar = url;
    mostrarFoto(avatar);
  },

  ocupar(ocupado) {
    for (const control of formulario.elements) control.disabled = ocupado;
    formulario.setAttribute('aria-busy', String(ocupado));
  },

  estado(mensaje, error = false) {
    estado.textContent = mensaje;
    estado.classList.toggle('error', error);
  },

  reiniciarActividad() {
    observador.disconnect();
    for (const mapa of mapas.values()) mapa.remove();
    mapas.clear();
    for (const { lista } of Object.values(paneles)) lista.replaceChildren();
    activarPanel('reportes');
  },

  estadoActividad(tipo, mensaje, { error = false, quedan = false, cargando = false } = {}) {
    const { estado: aviso, mas } = paneles[tipo];
    aviso.textContent = mensaje;
    aviso.classList.toggle('error', error);
    mas.hidden = !quedan && !error;
    mas.disabled = cargando;
    mas.textContent = error ? 'Try again' : tipo === 'reportes' ? 'Show more reports' : 'Show more places';
  },

  agregarReportes(reportes) {
    for (const reporte of reportes) {
      agregarTarjeta(paneles.reportes.lista, {
        lugar: reporte.lugar,
        lectura: reporte.decibeles_dba != null ? `${numero.format(reporte.decibeles_dba)} dBA`
          : reporte.tranquilidad != null ? `Rating ${reporte.tranquilidad}/5` : '',
        observadoEn: reporte.observado_en,
        descripcion: reporte.comentario || 'No comment added.',
      });
    }
  },

  agregarGuardados(lugares) {
    for (const lugar of lugares) {
      agregarTarjeta(paneles.guardados.lista, {
        lugar,
        lectura: lugar.ruidoResumen,
        categoria: `${lugar.categoriaNombre} · ${lugar.resumenReportes}`,
        descripcion: lugar.descripcion,
      });
    }
  },
};
