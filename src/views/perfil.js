import { validarFoto } from '../models/fotos.js';
import { departamentos, erroresPerfil, fechaActualBolivia } from '../models/registro.js';
import { mostrarEnlaceDireccion } from './enlace-mapa.js';

const formulario = document.querySelector('#formulario-perfil');
const nombre = document.querySelector('#perfil-nombre');
const apellido = document.querySelector('#perfil-apellido');
const nacimiento = document.querySelector('#perfil-nacimiento');
const departamento = document.querySelector('#perfil-departamento');
const foto = document.querySelector('#perfil-foto');
const quitarFoto = document.querySelector('#perfil-quitar-foto');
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
const editorReporte = document.querySelector('#editar-reporte-perfil');
const formularioReporte = document.querySelector('#formulario-reporte-perfil');
const estadoReporte = document.querySelector('#estado-reporte-perfil');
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
let quitarAvatar = false;
let reporteActivo;
let acciones;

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

function agregarTarjeta(lista, { lugar, lectura, categoria, observadoEn, descripcion, controles }) {
  const ficha = plantilla.content.firstElementChild.cloneNode(true);
  const titulo = lugar?.nombre ?? 'Place unavailable';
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
  ficha.querySelector('.activity-card-actions').append(...controles);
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

function actualizarFoto() {
  mostrarFoto(vistaPrevia || (quitarAvatar ? '' : avatar));
  quitarFoto.hidden = !vistaPrevia && !avatar;
  quitarFoto.textContent = vistaPrevia ? 'Discard photo preview'
    : quitarAvatar ? 'Keep current photo' : 'Remove photo';
}

function limpiarVistaPrevia() {
  if (vistaPrevia) URL.revokeObjectURL(vistaPrevia);
  vistaPrevia = undefined;
}

imagen.addEventListener('error', () => mostrarFoto(''));

function boton(texto, accion, clase = 'outline') {
  const control = document.createElement('button');
  control.type = 'button';
  control.className = `button ${clase}`;
  control.textContent = texto;
  control.addEventListener('click', accion);
  return control;
}

function enlaceLugar(lugar, ficha) {
  const destino = new URL(import.meta.env.BASE_URL, window.location.origin);
  destino.searchParams.set('place', lugar.id);
  if (ficha) destino.searchParams.set('view', 'details');
  destino.hash = 'explorar';
  const enlace = document.createElement('a');
  enlace.href = destino.href;
  enlace.className = 'button outline';
  enlace.textContent = ficha ? 'View place details' : 'View on map';
  return enlace;
}

function abrirEditorReporte(reporte) {
  reporteActivo = reporte;
  formularioReporte.reset();
  estadoReporte.textContent = '';
  estadoReporte.classList.remove('error');
  document.querySelector('#reporte-perfil-lugar').textContent = reporte.lugar?.nombre ?? 'Place unavailable';
  formularioReporte.elements.comentario.value = reporte.comentario ?? '';
  formularioReporte.elements.decibeles_dba.value = reporte.decibeles_dba ?? '';
  editorReporte.showModal();
}

export const vistaPerfil = {
  preparar({ guardar, cargarMas, guardarReporte, eliminarReporte, quitarGuardado }) {
    acciones = { guardarReporte, eliminarReporte, quitarGuardado };
    nacimiento.max = fechaActualBolivia();
    for (const opcion of departamentos) departamento.add(new Option(opcion, opcion));
    for (const campo of [nombre, apellido, nacimiento, departamento]) {
      campo.addEventListener('input', () => campo.setCustomValidity(''));
      campo.addEventListener('change', () => campo.setCustomValidity(''));
    }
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
      actualizarFoto();
    });
    quitarFoto.addEventListener('click', () => {
      if (vistaPrevia) {
        limpiarVistaPrevia();
        foto.value = '';
      } else {
        quitarAvatar = !quitarAvatar;
      }
      actualizarFoto();
      this.estado(quitarAvatar ? 'Save your profile to remove the photo.' : '');
    });
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      const datos = Object.fromEntries(new FormData(formulario));
      datos.nombre = datos.nombre.trim();
      datos.apellido = datos.apellido.trim();
      for (const [campo, mensaje] of Object.entries(erroresPerfil(datos))) {
        formulario.elements.namedItem(campo).setCustomValidity(mensaje);
      }
      if (!formulario.reportValidity()) return;
      guardar({ ...datos, foto: foto.files[0], quitarAvatar });
    });
    formularioReporte.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      if (!reporteActivo || !formularioReporte.reportValidity()) return;
      const reporte = reporteActivo;
      const { comentario, decibeles_dba } = formularioReporte.elements;
      const datos = { comentario: comentario.value.trim() || null, decibeles_dba: decibeles_dba.valueAsNumber };
      for (const control of formularioReporte.elements) control.disabled = true;
      estadoReporte.textContent = 'Saving report…';
      estadoReporte.classList.remove('error');
      try {
        await acciones.guardarReporte(reporte, datos);
        if (reporteActivo === reporte) editorReporte.close();
      } catch (error) {
        if (reporteActivo !== reporte) return;
        estadoReporte.textContent = error.message;
        estadoReporte.classList.add('error');
      } finally {
        for (const control of formularioReporte.elements) control.disabled = false;
      }
    });
    for (const [indice, tipo] of tipos.entries()) {
      const { tab, mas } = paneles[tipo];
      mas.addEventListener('click', () => cargarMas(tipo));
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

  mostrar(perfil, correo = '') {
    limpiarVistaPrevia();
    formulario.reset();
    for (const campo of [nombre, apellido, nacimiento, departamento]) {
      campo.setCustomValidity('');
      campo.value = perfil?.[campo.name] ?? '';
    }
    const nombreCompleto = [perfil?.nombre, perfil?.apellido].filter(Boolean).join(' ');
    nombreVisible.textContent = nombreCompleto || 'Your profile';
    iniciales.textContent = [perfil?.nombre, perfil?.apellido].filter(Boolean)
      .map((parte) => [...parte][0] ?? '').join('').toUpperCase()
      || correo.slice(0, 1).toUpperCase() || 'Q';
    avatar = perfil?.avatar ?? '';
    quitarAvatar = false;
    actualizarFoto();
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
    reporteActivo = undefined;
    if (editorReporte.open) editorReporte.close();
    for (const tipo of tipos) this.limpiarActividad(tipo);
    activarPanel('reportes');
  },

  limpiarActividad(tipo) {
    const { lista } = paneles[tipo];
    for (const contenedor of lista.querySelectorAll('.activity-card-map')) {
      observador.unobserve(contenedor);
      mapas.get(contenedor)?.remove();
      mapas.delete(contenedor);
    }
    lista.replaceChildren();
  },

  ocuparActividad(tipo, ocupado, desactualizado = false) {
    const { lista, mas } = paneles[tipo];
    lista.setAttribute('aria-busy', String(ocupado));
    mas.disabled = ocupado;
    for (const control of lista.querySelectorAll('button')) control.disabled = ocupado || desactualizado;
  },

  estadoActividad(tipo, mensaje, { error = false, quedan = false, cargando = false } = {}) {
    const { estado: aviso, mas } = paneles[tipo];
    aviso.textContent = mensaje;
    aviso.classList.toggle('error', error);
    mas.hidden = !quedan && !error;
    mas.disabled = cargando;
    mas.textContent = error ? 'Try again' : tipo === 'reportes' ? 'Show more reports' : 'Show more places';
  },

  errorDeActividad(tipo, mensaje) {
    const { estado: aviso } = paneles[tipo];
    aviso.textContent = mensaje;
    aviso.classList.add('error');
  },

  agregarReportes(reportes) {
    for (const reporte of reportes) {
      agregarTarjeta(paneles.reportes.lista, {
        lugar: reporte.lugar,
        lectura: reporte.decibeles_dba != null ? `${numero.format(reporte.decibeles_dba)} dBA`
          : reporte.tranquilidad != null ? `Rating ${reporte.tranquilidad}/5` : '',
        observadoEn: reporte.observado_en,
        descripcion: reporte.comentario || 'No comment added.',
        controles: [
          ...(reporte.lugar ? [enlaceLugar(reporte.lugar, true)] : []),
          boton('Edit report', () => abrirEditorReporte(reporte)),
          boton('Delete report', () => {
            if (window.confirm('Permanently delete this noise report? Its community confirmations will also be removed.')) {
              void acciones.eliminarReporte(reporte);
            }
          }, 'outline danger'),
        ],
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
        controles: [
          enlaceLugar(lugar, false),
          boton('Remove from saved', () => acciones.quitarGuardado(lugar)),
        ],
      });
    }
  },
};
