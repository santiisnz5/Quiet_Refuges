import { errorAlCambiarContrasena, prepararContrasenas } from '../views/contrasenas.js';

export function iniciarSeguridadCuenta(modelo) {
  const correoActual = document.querySelector('#correo-activo');
  const correoPendiente = document.querySelector('#correo-pendiente');
  const textoPendiente = document.querySelector('#correo-pendiente-texto');
  const comprobar = document.querySelector('#comprobar-correo-pendiente');
  const formularioCorreo = document.querySelector('#formulario-cambiar-correo');
  const formularioContrasena = document.querySelector('#formulario-cambiar-contrasena');
  const estadoCorreo = document.querySelector('#estado-cambiar-correo');
  const estadoContrasena = document.querySelector('#estado-cambiar-contrasena');
  const validarContrasenas = prepararContrasenas(formularioContrasena);
  let usuario;
  let ocupado = false;
  let version = 0;

  function estado(elemento, mensaje, error = false) {
    elemento.textContent = mensaje;
    elemento.classList.toggle('error', error);
  }

  function mostrarUsuario(actual, siguiente = actual?.new_email) {
    usuario = actual;
    correoActual.textContent = actual?.email ?? '';
    correoPendiente.hidden = !siguiente;
    textoPendiente.textContent = siguiente
      ? `Pending change to ${siguiente}. Follow the confirmation instructions in your email.` : '';
  }

  function ocupar(valor) {
    ocupado = valor;
    comprobar.disabled = valor;
    for (const formulario of [formularioCorreo, formularioContrasena]) {
      for (const campo of formulario.elements) campo.disabled = valor;
      formulario.setAttribute('aria-busy', String(valor));
    }
  }

  async function ejecutar(aviso, operacion) {
    if (!usuario || ocupado) return;
    const sesion = version;
    const vigente = () => version === sesion;
    ocupar(true);
    estado(aviso, 'Please wait…');
    try {
      await operacion(vigente);
    } catch (error) {
      if (vigente()) estado(aviso, error.message, true);
    } finally {
      if (vigente()) ocupar(false);
    }
  }

  formularioCorreo.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const correo = formularioCorreo.elements.correo.value.trim();
    if (correo.toLowerCase() === usuario?.email?.toLowerCase()) {
      estado(estadoCorreo, 'Enter a different email address.', true);
      return;
    }
    void ejecutar(estadoCorreo, async (vigente) => {
      const { data, error } = await modelo.cambiarCorreo(correo);
      if (!vigente()) return;
      if (error) {
        const mensajes = {
          email_exists: 'This email address is already in use.',
          over_email_send_rate_limit: 'Wait a few minutes before requesting another email.',
        };
        throw new Error(mensajes[error.code] ?? 'Could not request the email change. Try again.');
      }
      const actualizado = data.user;
      const confirmado = actualizado.email?.toLowerCase() === correo.toLowerCase();
      mostrarUsuario(actualizado, confirmado ? '' : (actualizado.new_email || correo));
      formularioCorreo.reset();
      estado(estadoCorreo, confirmado ? 'Email address updated.' : 'Check your inboxes to confirm the change.');
    });
  });

  comprobar.addEventListener('click', () => {
    void ejecutar(estadoCorreo, async (vigente) => {
      const correoAnterior = usuario.email;
      const { data, error } = await modelo.leerUsuario();
      if (!vigente()) return;
      if (error || !data.user) throw new Error('Could not check the email change. Try again.');
      mostrarUsuario(data.user);
      estado(estadoCorreo, data.user.new_email ? 'Waiting for confirmation.'
        : data.user.email !== correoAnterior ? 'Email address updated.' : 'No email change is pending.');
    });
  });

  formularioContrasena.addEventListener('submit', (evento) => {
    evento.preventDefault();
    validarContrasenas();
    if (!formularioContrasena.reportValidity()) return;
    const { actual, nueva } = Object.fromEntries(new FormData(formularioContrasena));
    const cuenta = usuario;
    void ejecutar(estadoContrasena, async (vigente) => {
      const { data, error } = await modelo.iniciarSesion(cuenta.email, actual);
      if (!vigente()) return;
      if (error || data.user?.id !== cuenta.id) {
        throw new Error(error?.code === 'invalid_credentials'
          ? 'Check your current password.' : 'Could not verify your current password. Try again.');
      }
      const { error: errorCambio } = await modelo.cambiarContrasena(nueva, actual);
      if (!vigente()) return;
      if (errorCambio) throw new Error(errorAlCambiarContrasena(errorCambio));
      formularioContrasena.reset();
      estado(estadoContrasena, 'Password updated.');
    });
  });

  return {
    cambiarSesion(sesion) {
      if (usuario?.id !== sesion?.id) {
        version++;
        ocupar(false);
        formularioCorreo.reset();
        formularioContrasena.reset();
        validarContrasenas();
        estado(estadoCorreo, '');
        estado(estadoContrasena, '');
      }
      mostrarUsuario(sesion);
    },
  };
}
