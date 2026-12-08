import './styles.css';
import './styles-account.css';
import { crearClienteSupabase } from './config/supabase.js';
import { crearModeloCuentas } from './models/cuentas.js';
import { errorAlCambiarContrasena, prepararContrasenas } from './views/contrasenas.js';

const solicitud = document.querySelector('#formulario-recuperacion');
const cambio = document.querySelector('#formulario-reiniciar-contrasena');
const aviso = document.querySelector('#recovery-status');
const validarContrasenas = prepararContrasenas(cambio);
const retorno = new URLSearchParams(window.location.hash.slice(1));

function estado(mensaje, error = false) {
  aviso.textContent = mensaje;
  aviso.classList.toggle('error', error);
}

async function enviar(formulario, operacion) {
  const datos = Object.fromEntries(new FormData(formulario));
  for (const campo of formulario.elements) campo.disabled = true;
  formulario.setAttribute('aria-busy', 'true');
  estado('Please wait…');
  try {
    await operacion(datos);
  } catch (error) {
    estado(error.message, true);
  } finally {
    for (const campo of formulario.elements) campo.disabled = false;
    formulario.removeAttribute('aria-busy');
  }
}

function iniciar(modelo) {
  let recuperando = false;
  let completado = false;
  modelo.observarSesion((evento, usuario) => {
    if (evento === 'PASSWORD_RECOVERY' && usuario) {
      recuperando = true;
      solicitud.hidden = true;
      cambio.hidden = false;
      estado('Enter a new password for your account.');
      cambio.elements.nueva.focus();
    }
    if (evento === 'INITIAL_SESSION' && !recuperando) {
      solicitud.hidden = false;
      estado(retorno.has('access_token') || retorno.has('error_code')
        ? 'This link could not be verified. Request a new reset link.' : '', retorno.size > 0);
    }
    if (evento === 'SIGNED_OUT' && recuperando && !completado) {
      recuperando = false;
      cambio.reset();
      cambio.hidden = true;
      solicitud.hidden = false;
      estado('Your recovery session expired. Request a new link.', true);
    }
  });
  solicitud.addEventListener('submit', (evento) => {
    evento.preventDefault();
    void enviar(solicitud, async ({ correo }) => {
      const { error } = await modelo.solicitarRecuperacion(correo.trim());
      if (error && error.status !== 422) {
        throw new Error(error.status === 429
          ? 'Wait a few minutes before requesting another link.' : 'Could not send the reset link. Try again.');
      }
      estado('If this address is registered, check your inbox for a password reset link.');
    });
  });
  cambio.addEventListener('submit', (evento) => {
    evento.preventDefault();
    validarContrasenas();
    if (!recuperando || !cambio.reportValidity()) return;
    void enviar(cambio, async ({ nueva }) => {
      const { error } = await modelo.cambiarContrasena(nueva);
      if (error) throw new Error(errorAlCambiarContrasena(error));
      completado = true;
      recuperando = false;
      cambio.reset();
      cambio.hidden = true;
      await modelo.cerrarSesion();
      estado('Password updated. You can now sign in with your new password.');
    });
  });
}

try {
  const cliente = crearClienteSupabase();
  if (!cliente) throw new Error();
  iniciar(crearModeloCuentas(cliente));
} catch {
  estado('Password reset is currently unavailable.', true);
}
