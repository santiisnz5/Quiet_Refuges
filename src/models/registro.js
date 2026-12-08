export const departamentos = ['Beni', 'Chuquisaca', 'Cochabamba', 'La Paz', 'Oruro', 'Pando', 'Potosí', 'Santa Cruz', 'Tarija'];
export const longitudMinimaContrasena = 8;

export function fechaActualBolivia() {
  const fecha = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const partes = fecha.formatToParts(new Date());
  return ['year', 'month', 'day'].map((tipo) => partes.find(({ type }) => type === tipo).value).join('-');
}

function nombreValido(valor) {
  return valor.length <= 60 && /\p{L}/u.test(valor) && /^[\p{L}\p{M} .'’-]+$/u.test(valor);
}

export function erroresPerfil({ nombre, apellido, nacimiento, departamento }, hoy = fechaActualBolivia()) {
  const errores = {};
  if (!nombreValido(nombre)) errores.nombre = 'Enter a valid first name using letters.';
  if (!nombreValido(apellido)) errores.apellido = 'Enter a valid last name using letters.';
  const fecha = new Date(`${nacimiento}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nacimiento) || nacimiento.startsWith('0000') || nacimiento > hoy
      || Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== nacimiento) {
    errores.nacimiento = 'Enter a valid date of birth that is today or earlier.';
  }
  if (!departamentos.includes(departamento)) errores.departamento = 'Select a department in Bolivia.';
  return errores;
}

export function erroresRegistro({ correo, contrasena, ...perfil }, hoy = fechaActualBolivia()) {
  const errores = erroresPerfil(perfil, hoy);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) errores.correo = 'Enter a valid email address.';
  if (contrasena.length < longitudMinimaContrasena || !contrasena.trim()) {
    errores.contrasena = `Enter a password with at least ${longitudMinimaContrasena} characters.`;
  }
  return errores;
}
