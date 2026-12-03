import { quitarFoto, subirFoto, urlFoto, validarFoto } from './fotos.js';

function rutaAvatar(usuario) {
  const ruta = usuario.user_metadata?.refuges_avatar;
  const prefijo = `${usuario.id}/avatar/`;
  return typeof ruta === 'string' && ruta.startsWith(prefijo)
    && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(ruta.slice(prefijo.length)) ? ruta : '';
}

export function leerPerfil(cliente, usuario) {
  const datos = usuario.user_metadata;
  return {
    nombre: typeof datos?.refuges_name === 'string' ? datos.refuges_name : '',
    nacimiento: typeof datos?.refuges_birth_date === 'string' ? datos.refuges_birth_date : '',
    avatar: urlFoto(cliente, rutaAvatar(usuario)),
  };
}

export async function guardarPerfil(cliente, usuario, { nombre, nacimiento, foto }) {
  validarFoto(foto);
  const anterior = rutaAvatar(usuario);
  const nueva = foto ? await subirFoto(cliente, `${usuario.id}/avatar`, foto) : '';
  const { data: sesion, error: errorSesion } = await cliente.auth.getSession();
  if (errorSesion || sesion.session?.user.id !== usuario.id) {
    throw new Error('Your session changed. Sign in again to save your profile.');
  }
  const { data, error } = await cliente.auth.updateUser({ data: {
    refuges_name: nombre,
    refuges_birth_date: nacimiento || null,
    ...(nueva && { refuges_avatar: nueva }),
  } });

  if (error || !data?.user) {
    if (nueva && error?.status >= 400 && error.status < 500) {
      void quitarFoto(cliente, nueva).catch(() => {});
    }
    throw new Error('Could not save your profile. Try again.');
  }
  if (nueva && anterior) void quitarFoto(cliente, anterior).catch(() => {});
  return data.user;
}
