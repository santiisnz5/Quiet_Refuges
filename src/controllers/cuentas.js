const mensajesDeError = {
  email_not_confirmed: 'Confirm your email before signing in.',
  invalid_credentials: 'Check your email and password.',
  over_email_send_rate_limit: 'Wait a few minutes before requesting another email.',
  over_request_rate_limit: 'Wait a few minutes before trying again.',
  otp_expired: 'This code is invalid or expired. Try again or request a new code.',
  weak_password: 'Choose a stronger password.',
};

export function iniciarControladorCuentas(modelo, vista, alCambiarSesion) {
  let registro = false;
  let correoPendiente = '';
  vista.mostrarEstado('Checking your session…');

  modelo.observarSesion((evento, usuario) => {
    vista.mostrarSesion(usuario);
    if (usuario && correoPendiente) volverAlAcceso();
    alCambiarSesion(usuario);
    if (usuario && ['INITIAL_SESSION', 'SIGNED_IN', 'USER_UPDATED'].includes(evento)) {
      queueMicrotask(() => redirigirAdministrador(usuario));
    }
    if (evento === 'INITIAL_SESSION') {
      vista.mostrarEstado('');
    }
  });

  vista.alCambiarModo(() => {
    registro = !registro;
    vista.mostrarModo(registro);
    vista.mostrarEstado('');
  });

  vista.alEnviar((datos) => ejecutar(
    () => registro ? modelo.registrar(datos) : modelo.iniciarSesion(datos.correo, datos.contrasena),
    (resultado) => {
      if (registro && !resultado.session) {
        correoPendiente = datos.correo;
        vista.mostrarConfirmacion(correoPendiente);
        return 'Check your inbox to finish creating your account.';
      }
      volverAlAcceso();
      return 'Signed in.';
    },
    (error) => {
      if (registro || error.code !== 'email_not_confirmed') return;
      correoPendiente = datos.correo;
      vista.mostrarConfirmacion(correoPendiente);
      return 'Verify your email to finish signing in.';
    },
  ));

  vista.alConfirmarCodigo((codigo) => {
    if (!correoPendiente) return;
    return ejecutar(() => modelo.confirmarCorreo(correoPendiente, codigo), (datos) => {
      volverAlAcceso();
      return datos.session ? 'Email verified. You are signed in.' : 'Email verified. Sign in to continue.';
    });
  });

  vista.alReenviarCodigo(() => {
    if (!correoPendiente) return;
    return ejecutar(() => modelo.reenviarCodigo(correoPendiente), () => {
      if (correoPendiente) vista.mostrarConfirmacion(correoPendiente);
      return 'Check your inbox for the latest verification email.';
    });
  });

  vista.alCancelarCodigo(() => {
    volverAlAcceso();
    vista.mostrarEstado('');
    vista.enfocarCorreo();
  });

  vista.alCerrarSesion(() => ejecutar(modelo.cerrarSesion, () => 'Signed out.'));

  function volverAlAcceso() {
    correoPendiente = '';
    registro = false;
    vista.mostrarModo(false);
  }

  async function redirigirAdministrador(usuario) {
    const destino = `${import.meta.env.BASE_URL}admin/`;
    if (window.location.pathname === destino || window.location.pathname === destino.slice(0, -1)) return;
    try {
      const { data: esAdmin } = await modelo.comprobarAdministrador();
      if (esAdmin) window.location.assign(destino);
    } catch {
      // Keep regular account access available if the role check cannot run.
    }
  }

  async function ejecutar(operacion, mensajeDeExito, recuperarError) {
    vista.ocupar(true);
    vista.mostrarEstado('Please wait…');
    try {
      const { data, error } = await operacion();
      if (error) {
        const recuperado = recuperarError?.(error);
        vista.mostrarEstado(recuperado ?? mensajesDeError[error.code] ?? 'Could not complete the request. Try again.', !recuperado);
      } else {
        vista.mostrarEstado(mensajeDeExito(data));
      }
    } catch {
      vista.mostrarEstado('Could not connect to Supabase. Try again.', true);
    } finally {
      vista.ocupar(false);
    }
  }
}
