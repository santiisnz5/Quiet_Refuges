import { buscarDireccion } from '../models/direcciones.js';
import { mostrarEnlaceDireccion } from './enlace-mapa.js';

export function crearVistaMapa(alSeleccionar, alAbrir, obtenerFoto) {
  const contenedor = document.querySelector('#mapa-lugares');
  const estado = document.querySelector('#estado-mapa');
  const seleccionMapa = document.querySelector('#seleccion-mapa');
  const usarCentro = document.querySelector('#usar-centro');
  const clave = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
  const centroInicial = { lat: -16.5, lng: -68.13 };
  let alElegir = null;
  let mapa;
  let carga;
  let lugares = [];

  function mostrarEstado(mensaje) {
    estado.textContent = mensaje;
    estado.hidden = !mensaje;
  }

  function espacioMapa(proveedor) {
    const espacio = document.createElement('div');
    espacio.className = 'map-provider';
    espacio.dataset.provider = proveedor;
    contenedor.replaceChildren(espacio);
    return espacio;
  }

  async function cargar() {
    mostrarEstado('Loading map…');
    const opciones = {
      centroInicial,
      alElegir: elegir,
      alSeleccionar,
      ficha: (lugar) => crearFicha(lugar, obtenerFoto(lugar), (consulta) => alAbrir(lugar.id, consulta)),
    };
    let aviso = '';

    if (clave) {
      try {
        const { crearMapaGoogle } = await import('./mapa-google.js');
        mapa = await crearMapaGoogle(espacioMapa('google'), opciones, clave);
        mostrarEstado('');
      } catch {
        aviso = 'Google Maps could not load. Showing OpenStreetMap.';
      }
    }

    if (!mapa) {
      const { crearMapaLeaflet } = await import('./mapa-leaflet.js');
      mapa = crearMapaLeaflet(espacioMapa('openstreetmap'), opciones, (cargado) => {
        mostrarEstado(cargado ? aviso : 'The base map is unavailable. You can still browse the list of places.');
      });
    }

    usarCentro.disabled = false;
    mapa.modoSeleccion?.(Boolean(alElegir));
    mapa.mostrar(lugares);
  }

  function inicializar() {
    carga ??= cargar().catch(() => mostrarEstado('The map is unavailable. You can still browse the list of places.'));
    return carga;
  }

  const observador = new IntersectionObserver(([entrada]) => {
    if (entrada.isIntersecting) {
      observador.disconnect();
      void inicializar();
    }
  }, { rootMargin: '160px' });
  observador.observe(contenedor);

  function cancelarSeleccion() {
    alElegir = null;
    seleccionMapa.hidden = true;
    contenedor.classList.remove('seleccionando');
    mapa?.modoSeleccion?.(false);
  }

  function elegir(punto) {
    if (!alElegir || !punto) return;
    const accion = alElegir;
    cancelarSeleccion();
    accion(punto);
  }

  document.querySelector('#cancelar-ubicacion').addEventListener('click', cancelarSeleccion);
  usarCentro.addEventListener('click', () => elegir(mapa?.centro()));

  return {
    seleccionarPunto(accion) {
      alElegir = accion;
      mapa?.cerrarFicha();
      mapa?.modoSeleccion?.(true);
      usarCentro.disabled = !mapa;
      contenedor.classList.add('seleccionando');
      seleccionMapa.hidden = false;
      seleccionMapa.scrollIntoView({ block: 'nearest' });
      seleccionMapa.querySelector('button:enabled').focus({ preventScroll: true });
      void inicializar();
    },

    cancelarSeleccion,

    mostrar(resultados) {
      lugares = resultados;
      mapa?.mostrar(resultados);
    },

    async enfocar(id) {
      if (window.matchMedia('(max-width: 48rem)').matches) {
        contenedor.scrollIntoView({ block: 'center' });
      }
      await inicializar();
      if (!alElegir) mapa?.enfocar(id);
    },
  };
}

function crearFicha(lugar, foto, abrir) {
  const ficha = document.createElement('div');
  const nombre = document.createElement('strong');
  const detalle = document.createElement('span');
  const direccion = document.createElement('span');
  const boton = document.createElement('button');
  ficha.className = 'map-popup';
  if (foto) {
    const imagen = document.createElement('img');
    imagen.className = 'map-popup-photo';
    imagen.alt = foto.alt;
    imagen.decoding = 'async';
    imagen.addEventListener('error', () => imagen.remove(), { once: true });
    imagen.src = foto.url;
    ficha.append(imagen);
  }
  nombre.textContent = lugar.nombre;
  detalle.textContent = `${lugar.categoriaNombre} · ${lugar.ruidoResumen} · ${lugar.resumenReportes}`;
  direccion.setAttribute('role', 'status');
  mostrarEnlaceDireccion(direccion, lugar);
  const consulta = buscarDireccion(lugar);
  void consulta.then((encontrada) => {
    mostrarEnlaceDireccion(direccion, lugar, encontrada || lugar.direccion);
  });
  boton.type = 'button';
  boton.className = 'button outline';
  boton.textContent = 'View details';
  boton.addEventListener('click', () => abrir(consulta));
  ficha.append(nombre, detalle, direccion, boton);
  return ficha;
}
