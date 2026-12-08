export function crearModeloCuentas(cliente) {
  const redireccionCorreo = new URL(import.meta.env.BASE_URL, window.location.origin).href;

  return {
    observarSesion(alCambiar) {
      cliente.auth.onAuthStateChange((evento, sesion) => {
        alCambiar(evento, sesion?.user ?? null);
      });
    },

    registrar({ correo, contrasena, nombre, apellido, nacimiento, departamento }) {
      return cliente.auth.signUp({
        email: correo,
        password: contrasena,
        options: {
          emailRedirectTo: redireccionCorreo,
          data: {
            refuges_given_name: nombre,
            refuges_family_name: apellido,
            refuges_name: `${nombre} ${apellido}`,
            refuges_birth_date: nacimiento,
            refuges_department: departamento,
          },
        },
      });
    },

    iniciarSesion(correo, contrasena) {
      return cliente.auth.signInWithPassword({ email: correo, password: contrasena });
    },

    leerUsuario() {
      return cliente.auth.getUser();
    },

    cambiarCorreo(correo) {
      return cliente.auth.updateUser({ email: correo }, { emailRedirectTo: redireccionCorreo });
    },

    solicitarRecuperacion(correo) {
      return cliente.auth.resetPasswordForEmail(correo, { redirectTo: redireccionCorreo });
    },

    cambiarContrasena(nueva, actual) {
      return cliente.auth.updateUser({ password: nueva, ...(actual && { current_password: actual }) });
    },

    comprobarAdministrador() {
      return cliente.rpc('es_administrador');
    },

    confirmarCorreo(correo, codigo) {
      return cliente.auth.verifyOtp({ email: correo, token: codigo, type: 'email' });
    },

    reenviarCodigo(correo) {
      return cliente.auth.resend({
        email: correo, type: 'signup', options: { emailRedirectTo: redireccionCorreo },
      });
    },

    cerrarSesion() {
      return cliente.auth.signOut({ scope: 'local' });
    },
  };
}
