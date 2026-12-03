import { fotosCochabamba } from '../data/fotos-cochabamba.js';

const extensiones = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const bucket = 'fotos-refugios';

export function validarFoto(foto) {
  if (foto && (!extensiones[foto.type] || foto.size > 5 * 1024 * 1024)) {
    throw new Error('Choose a JPG, PNG, or WebP photo up to 5 MB.');
  }
}

export async function subirFoto(cliente, carpeta, foto) {
  const ruta = `${carpeta}/${crypto.randomUUID()}.${extensiones[foto.type]}`;
  const { error } = await cliente.storage.from(bucket).upload(ruta, foto);
  if (error) throw new Error('Could not upload the photo. Try again.');
  return ruta;
}

export async function quitarFoto(cliente, ruta) {
  if (ruta) await cliente.storage.from(bucket).remove([ruta]);
}

export function urlFoto(cliente, ruta) {
  return ruta ? cliente.storage.from(bucket).getPublicUrl(ruta).data.publicUrl : '';
}

export function fotoLugar(cliente, lugar) {
  const url = urlFoto(cliente, lugar.foto_path);
  return url ? { url, alt: `Photo of ${lugar.nombre}` } : fotosCochabamba[lugar.id];
}
