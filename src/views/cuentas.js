import { departamentos, erroresRegistro, fechaActualBolivia, longitudMinimaContrasena } from '../models/registro.js';

const formulario = document.querySelector('#formulario-cuenta');
const formularioCodigo = document.querySelector('#formulario-codigo');
const codigoEmail = document.querySelector('#codigo-email');
const correoVerificacion = document.querySelector('#correo-verificacion');
const reenviar = document.querySelector('#reenviar-codigo');
const cancelar = document.querySelector('#cancelar-codigo');
const camposRegistro = document.querySelector('#campos-registro');
const nacimiento = document.querySelector('#registro-nacimiento');
const departamento = document.querySelector('#registro-departamento');
const contrasena = document.querySelector('#contrasena');
const ayudaContrasena = document.querySelector('#registro-contrasena-ayuda');
const accion = document.querySelector('#accion-cuenta');
const cambiarModo = document.querySelector('#cambiar-modo');
const recuperar = formulario.querySelector('.forgot-password');
const cerrar = document.querySelector('#cerrar-sesion');
const cuentaActiva = document.querySelector('#cuenta-activa');
const correoActivo = document.querySelector('#correo-activo');
const estado = document.querySelector('#estado-cuenta');
const acceso = document.querySelector('#acceso-cuenta');
const encabezado = document.querySelector('#encabezado-cuenta');
const contenedorEstadoAcceso = document.querySelector('#estado-acceso');
const instruccion = document.querySelector('#acceso-instruccion');
const titulo = document.querySelector('#acceso-titulo, #cuenta-titulo');
const tituloInicial = titulo.textContent;
const instruccionInicial = instruccion?.textContent;
const campos = formulario.querySelectorAll('input, select');
const controlesCodigo = formularioCodigo.querySelectorAll('input, button');
let verificando = false;
let sesionActiva = false;
let enfocarCodigo = false;

function actualizarFormularios() {
  formulario.hidden = sesionActiva || verificando;
  formularioCodigo.hidden = sesionActiva || !verificando;
}

for (const opcion of departamentos) departamento.add(new Option(opcion, opcion));
for (const campo of campos) {
  for (const evento of ['input', 'change']) campo.addEventListener(evento, () => campo.setCustomValidity(''));
}

export const vistaCuentas = {
  alEnviar(accionar) {
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      const datos = Object.fromEntries(new FormData(formulario));
      for (const campo of ['nombre', 'apellido', 'correo']) {
        if (campo in datos) datos[campo] = datos[campo].trim();
      }
      if (!camposRegistro.disabled) {
        for (const [campo, mensaje] of Object.entries(erroresRegistro(datos))) {
          formulario.elements.namedItem(campo).setCustomValidity(mensaje);
        }
        if (!formulario.reportValidity()) return;
      }
      accionar(datos);
    });
  },

  alCambiarModo(accionar) {
    cambiarModo.addEventListener('click', accionar);
  },

  alCerrarSesion(accionar) {
    cerrar.addEventListener('click', accionar);
  },

  alConfirmarCodigo(accionar) {
    formularioCodigo.addEventListener('submit', (evento) => {
      evento.preventDefault();
      if (formularioCodigo.reportValidity()) accionar(codigoEmail.value);
    });
  },

  alReenviarCodigo(accionar) {
    reenviar.addEventListener('click', accionar);
  },

  alCancelarCodigo(accionar) {
    cancelar.addEventListener('click', accionar);
  },

  enfocarCorreo() {
    document.querySelector('#correo').focus();
  },

  mostrarConfirmacion(correo) {
    verificando = true;
    enfocarCodigo = true;
    titulo.textContent = 'Verify your email';
    if (instruccion) instruccion.hidden = true;
    correoVerificacion.textContent = correo;
    contrasena.value = '';
    formularioCodigo.reset();
    actualizarFormularios();
  },

  mostrarModo(registro) {
    verificando = false;
    enfocarCodigo = false;
    correoVerificacion.textContent = '';
    formularioCodigo.reset();
    actualizarFormularios();
    camposRegistro.hidden = !registro;
    camposRegistro.disabled = !registro;
    ayudaContrasena.hidden = !registro;
    recuperar.hidden = registro;
    titulo.textContent = registro ? 'Create your account' : tituloInicial;
    if (instruccion) {
      instruccion.hidden = false;
      instruccion.textContent = registro ? 'Add places to the map and share noise reports from your visits.' : instruccionInicial;
    }
    nacimiento.max = fechaActualBolivia();
    accion.textContent = registro ? 'Create account' : 'Sign in';
    cambiarModo.textContent = registro ? 'Back to sign in' : 'Create account';
    contrasena.autocomplete = registro ? 'new-password' : 'current-password';
    contrasena.minLength = registro ? longitudMinimaContrasena : 0;
    if (registro) contrasena.setAttribute('aria-describedby', ayudaContrasena.id);
    else contrasena.removeAttribute('aria-describedby');
    contrasena.value = '';
    for (const campo of campos) campo.setCustomValidity('');
  },

  mostrarSesion(usuario) {
    sesionActiva = Boolean(usuario);
    if (acceso) {
      acceso.hidden = Boolean(usuario);
      encabezado.hidden = !usuario;
      const destino = usuario ? encabezado : contenedorEstadoAcceso;
      if (estado.parentElement !== destino) destino.append(estado);
    }
    actualizarFormularios();
    cuentaActiva.hidden = !usuario;
    correoActivo.textContent = usuario?.email ?? '';
    if (usuario) {
      formulario.reset();
    }
  },

  ocupar(ocupado) {
    for (const control of [...campos, accion, cambiarModo, cerrar, ...controlesCodigo]) {
      control.disabled = ocupado;
    }
    formulario.setAttribute('aria-busy', String(ocupado));
    formularioCodigo.setAttribute('aria-busy', String(ocupado));
    if (!ocupado && enfocarCodigo && !formularioCodigo.hidden) {
      enfocarCodigo = false;
      codigoEmail.focus();
    }
  },

  mostrarEstado(mensaje, error = false) {
    estado.textContent = mensaje;
    estado.classList.toggle('error', error);
  },
};
