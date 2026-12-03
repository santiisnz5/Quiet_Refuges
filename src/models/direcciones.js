const metrosPorGrado = 111320;
const radioBusquedaKm = 0.15;
const distanciaMaximaReferencia = 45;
const distanciaMaximaNumero = 18;

export async function buscarDireccion({ latitud, longitud }) {
  const url = new URL('https://photon.komoot.io/reverse');
  url.search = new URLSearchParams({
    lat: latitud, lon: longitud, radius: radioBusquedaKm, limit: 12, lang: 'en',
  });
  url.searchParams.append('layer', 'house');
  url.searchParams.append('layer', 'street');

  try {
    const respuesta = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!respuesta.ok) return null;

    const { features } = await respuesta.json();
    return seleccionarDireccion(features ?? [], latitud, longitud);
  } catch {
    return null;
  }
}

function seleccionarDireccion(resultados, latitud, longitud) {
  const metrosLongitud = metrosPorGrado * Math.cos(latitud * Math.PI / 180);
  const candidatos = [];

  for (const { properties: lugar, geometry } of resultados) {
    if (!lugar || geometry?.type !== 'Point') continue;
    const esCalle = lugar.type === 'street';
    const nombre = (esCalle ? lugar.name || lugar.street : lugar.street)?.trim();
    if (!nombre) continue;

    const [lon, lat] = geometry.coordinates;
    const distancia = Math.hypot((lat - latitud) * metrosPorGrado, (lon - longitud) * metrosLongitud);
    if (distancia <= radioBusquedaKm * 1000) candidatos.push({ lugar, nombre, distancia, esCalle });
  }

  candidatos.sort((a, b) => a.distancia - b.distancia);
  // Photon returns point representatives of streets. Close numbered addresses
  // can identify the right street when its representative point is farther away.
  const calle = candidatos.find(({ esCalle }) => esCalle);
  const fachada = candidatos.find(({ lugar, distancia }) => lugar.housenumber && distancia <= distanciaMaximaNumero);
  const referencia = fachada && (!calle || calle.distancia - fachada.distancia >= distanciaMaximaNumero)
    ? fachada
    : calle ?? candidatos.find(({ distancia }) => distancia <= distanciaMaximaReferencia);
  if (!referencia) return null;

  const compararCalles = new Intl.Collator('es', { sensitivity: 'base' });
  const numeros = new Set(candidatos
    .filter(({ nombre, distancia }) => distancia <= distanciaMaximaNumero && compararCalles.compare(nombre, referencia.nombre) === 0)
    .map(({ lugar }) => lugar.housenumber)
    .filter(Boolean));
  const via = numeros.size === 1 ? `${referencia.nombre} ${[...numeros][0]}` : referencia.nombre;
  const { city, state, country } = referencia.lugar;
  return [...new Set([via, city || state, country].filter(Boolean))].join(', ').slice(0, 240);
}
