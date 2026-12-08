import { quitarFoto, subirFoto, urlFoto, validarFoto } from './fotos.js';

function rutaAvatar(usuario) {
  const ruta = usuario.user_metadata?.refuges_avatar;
  const prefijo = `${usuario.id}/avatar/`;
  return typeof ruta === 'string' && ruta.startsWith(prefijo)
    && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(ruta.slice(prefijo.length)) ? ruta : '';
}

export function leerPerfil(cliente, usuario) {
  const datos = usuario.user_metadata;
  const texto = (valor) => typeof valor === 'string' ? valor.trim() : '';
  const nombreCompleto = texto(datos?.refuges_name);
  let nombre = texto(datos?.refuges_given_name);
  let apellido = texto(datos?.refuges_family_name);
  if (nombreCompleto && nombreCompleto !== [nombre, apellido].filter(Boolean).join(' ')) {
    const [primero, ...resto] = nombreCompleto.split(/\s+/);
    nombre = primero;
    apellido = resto.join(' ');
  }
  return {
    nombre,
    apellido,
    nacimiento: texto(datos?.refuges_birth_date),
    departamento: texto(datos?.refuges_department),
    avatar: urlFoto(cliente, rutaAvatar(usuario)),
  };
}

export async function guardarPerfil(cliente, usuario, { nombre, apellido, nacimiento, departamento, foto, quitarAvatar }) {
  validarFoto(foto);
  const { data: actual, error: errorUsuario } = await cliente.auth.getUser();
  if (errorUsuario || actual?.user?.id !== usuario.id) {
    throw new Error('Your session changed. Sign in again to save your profile.');
  }
  const anterior = rutaAvatar(actual.user);
  const nueva = foto ? await subirFoto(cliente, `${usuario.id}/avatar`, foto) : null;
  const { data: sesion, error: errorSesion } = await cliente.auth.getSession();
  if (errorSesion || sesion.session?.user.id !== usuario.id) {
    throw new Error('Your session changed. Sign in again to save your profile.');
  }
  const { data, error } = await cliente.auth.updateUser({ data: {
    refuges_given_name: nombre,
    refuges_family_name: apellido,
    refuges_name: `${nombre} ${apellido}`,
    refuges_birth_date: nacimiento,
    refuges_department: departamento,
    ...((nueva || quitarAvatar) && { refuges_avatar: nueva }),
  } });

  if (error || !data?.user) {
    if (nueva && error?.status >= 400 && error.status < 500) {
      void quitarFoto(cliente, nueva).catch(() => {});
    }
    throw new Error('Could not save your profile. Try again.');
  }
  if ((nueva || quitarAvatar) && anterior) void quitarFoto(cliente, anterior).catch(() => {});
  return data.user;
}
