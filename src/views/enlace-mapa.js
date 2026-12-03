export function mostrarEnlaceDireccion(contenedor, lugar, direccion = lugar.direccion) {
  let enlace = contenedor.querySelector('a');
  if (!enlace) {
    enlace = document.createElement('a');
    enlace.className = 'map-address-link';
    enlace.target = '_blank';
    enlace.rel = 'noopener noreferrer';
    contenedor.replaceChildren(enlace);
  }

  const coordenadas = `${lugar.latitud},${lugar.longitud}`;
  enlace.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordenadas)}`;
  enlace.textContent = direccion || 'Open location in Google Maps';
}
