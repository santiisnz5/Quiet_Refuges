import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function mapaBase() {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  });
}

export function crearMapaMini(contenedor, lugar) {
  const punto = [lugar.latitud, lugar.longitud];
  const mapa = L.map(contenedor, {
    zoomControl: false, dragging: false, keyboard: false, scrollWheelZoom: false,
    doubleClickZoom: false, touchZoom: false, boxZoom: false, fadeAnimation: false,
  }).setView(punto, 16);
  mapa.attributionControl.setPrefix(false);
  mapaBase().addTo(mapa);
  L.marker(punto, {
    interactive: false, keyboard: false,
    icon: L.divIcon({ className: 'map-marker', html: '<span class="pin" aria-hidden="true"></span>',
      iconSize: [28, 28], iconAnchor: [14, 25] }),
  }).addTo(mapa);
  return mapa;
}

export function crearMapaLeaflet(contenedor, { centroInicial, alElegir, alSeleccionar, ficha }, alCargar) {
  const mapa = L.map(contenedor, {
    scrollWheelZoom: false,
    fadeAnimation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  }).setView(centroInicial, 13);
  const capa = L.layerGroup().addTo(mapa);
  const marcadores = new Map();
  const base = mapaBase();

  let mapaBaseCargado = false;
  base.on('tileload', () => { mapaBaseCargado = true; });
  base.on('load', () => alCargar(mapaBaseCargado));
  base.addTo(mapa);
  mapa.on('click', ({ latlng }) => alElegir(coordenadas(latlng)));

  return {
    centro: () => coordenadas(mapa.getCenter()),
    cerrarFicha: () => mapa.closePopup(),

    mostrar(lugares) {
      capa.clearLayers();
      marcadores.clear();

      for (const lugar of lugares) {
        const icono = L.divIcon({
          className: 'map-marker',
          html: `<span class="pin ${lugar.ruido}" aria-hidden="true"></span>`,
          iconSize: [28, 28],
          iconAnchor: [14, 25],
          popupAnchor: [0, -24],
        });
        const marcador = L.marker([lugar.latitud, lugar.longitud], { icon: icono, title: lugar.nombre });
        marcador.bindPopup(() => ficha(lugar));
        marcador.on('popupopen', () => {
          marcador.getElement()?.classList.add('is-selected');
          alSeleccionar(lugar.id);
        });
        marcador.on('popupclose', () => {
          marcador.getElement()?.classList.remove('is-selected');
          alSeleccionar(null);
        });
        marcador.addTo(capa);
        marcador.getElement().setAttribute('aria-label', lugar.nombre);
        marcadores.set(lugar.id, marcador);
      }

      if (marcadores.size) {
        const puntos = [...marcadores.values()].map((marcador) => marcador.getLatLng());
        mapa.fitBounds(puntos, { padding: [40, 40], maxZoom: 15, animate: false });
      }
    },

    enfocar(id) {
      const marcador = marcadores.get(id);
      if (!marcador) return;
      mapa.setView(marcador.getLatLng(), Math.max(mapa.getZoom(), 15), { animate: false });
      marcador.openPopup();
    },
  };
}

function coordenadas(punto) {
  return { latitud: punto.lat, longitud: punto.wrap().lng };
}
