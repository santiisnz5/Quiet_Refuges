import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

export async function crearMapaGoogle(contenedor, { centroInicial, alElegir, alSeleccionar, ficha }, clave) {
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim() || 'DEMO_MAP_ID';
  const authFailureAnterior = window.gm_authFailure;
  let temporizador;
  const fallo = new Promise((_, rechazar) => {
    window.gm_authFailure = () => rechazar(new Error('Google Maps authentication failed.'));
    temporizador = window.setTimeout(() => rechazar(new Error('Google Maps timed out.')), 12000);
  });

  try {
    setOptions({ key: clave, v: 'weekly', language: 'en' });
    const [{ Map: GoogleMap, InfoWindow }, { AdvancedMarkerElement }, { LatLngBounds }] = await Promise.race([
      Promise.all([importLibrary('maps'), importLibrary('marker'), importLibrary('core')]),
      fallo,
    ]);
    const mapa = new GoogleMap(contenedor, {
      center: centroInicial,
      zoom: 13,
      mapId,
      gestureHandling: 'cooperative',
      clickableIcons: false,
      mapTypeControl: false,
      streetViewControl: false,
    });

    await Promise.race([
      new Promise((resolver) => {
        const escucha = mapa.addListener('tilesloaded', () => {
          escucha.remove();
          resolver();
        });
      }),
      fallo,
    ]);
    return conectarMapa(mapa, InfoWindow, AdvancedMarkerElement, LatLngBounds, { alElegir, alSeleccionar, ficha });
  } finally {
    window.clearTimeout(temporizador);
    if (authFailureAnterior) window.gm_authFailure = authFailureAnterior;
    else delete window.gm_authFailure;
  }
}

function conectarMapa(mapa, InfoWindow, AdvancedMarkerElement, LatLngBounds, { alElegir, alSeleccionar, ficha }) {
  const marcadores = new Map();
  const ventana = new InfoWindow();
  let seleccionado;
  ventana.addListener('close', () => {
    seleccionado?.classList.remove('is-selected');
    seleccionado = null;
    alSeleccionar(null);
  });
  mapa.addListener('click', ({ latLng }) => {
    ventana.close();
    alElegir(coordenadas(latLng));
  });

  function abrirFicha(marcador, lugar) {
    ventana.setContent(ficha(lugar));
    ventana.open({ map: mapa, anchor: marcador, shouldFocus: false });
    seleccionado?.classList.remove('is-selected');
    seleccionado = marcador;
    marcador.classList.add('is-selected');
    alSeleccionar(lugar.id);
  }

  return {
    centro: () => coordenadas(mapa.getCenter()),
    cerrarFicha: () => ventana.close(),
    modoSeleccion: (activo) => mapa.setOptions({ draggableCursor: activo ? 'crosshair' : 'grab' }),

    mostrar(lugares) {
      ventana.close();
      for (const { marcador } of marcadores.values()) marcador.map = null;
      marcadores.clear();

      const limites = new LatLngBounds();
      for (const lugar of lugares) {
        const posicion = { lat: lugar.latitud, lng: lugar.longitud };
        const marcador = new AdvancedMarkerElement({
          map: mapa, position: posicion, title: lugar.nombre, gmpClickable: true,
        });
        const icono = document.createElement('span');
        icono.className = `pin ${lugar.ruido}`;
        icono.setAttribute('aria-hidden', 'true');
        marcador.classList.add('map-marker');
        marcador.append(icono);
        marcador.addEventListener('gmp-click', () => abrirFicha(marcador, lugar));
        marcadores.set(lugar.id, { marcador, lugar, posicion });
        limites.extend(posicion);
      }

      if (lugares.length === 1) {
        mapa.setCenter(limites.getCenter());
        mapa.setZoom(15);
      } else if (lugares.length > 1) {
        mapa.fitBounds(limites, 40);
      }
    },

    enfocar(id) {
      const seleccion = marcadores.get(id);
      if (!seleccion) return;
      mapa.setCenter(seleccion.posicion);
      mapa.setZoom(Math.max(mapa.getZoom() ?? 15, 15));
      abrirFicha(seleccion.marcador, seleccion.lugar);
    },
  };
}

function coordenadas(punto) {
  return punto ? { latitud: punto.lat(), longitud: punto.lng() } : null;
}
