import { admiteHorario } from '../models/lugares.js';
import { fotosCochabamba, horariosOficialesCochabamba } from '../data/fotos-cochabamba.js';
import { mostrarEnlaceDireccion } from './enlace-mapa.js';

const detalle = document.querySelector('#dialogo-lugar');
const lista = document.querySelector('#detalle-reportes');
const estadoDetalle = document.querySelector('#estado-detalle');
const masReportes = document.querySelector('#mas-reportes');
const fotoDetalle = document.querySelector('#detalle-foto');
const creditosFotos = document.querySelector('#creditos-fotos');
const categoriaLugar = document.querySelector('#lugar-categoria');
const campoHorario = document.querySelector('#campo-lugar-horario');
const numero = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

function actualizarHorario() {
  campoHorario.hidden = !admiteHorario(categoriaLugar.value);
}

categoriaLugar.addEventListener('change', actualizarHorario);
fotoDetalle.addEventListener('error', () => { fotoDetalle.hidden = true; });

for (const foto of Object.values(fotosCochabamba)) {
  const item = document.createElement('li');
  const fuente = document.createElement('a');
  fuente.href = foto.fuente;
  fuente.textContent = foto.titulo;
  item.append(fuente, ` · ${foto.autor}`);
  if (foto.urlLicencia) {
    const licencia = document.createElement('a');
    licencia.href = foto.urlLicencia;
    licencia.textContent = foto.licencia;
    item.append(' · ', licencia);
  }
  if (foto.optimizada) item.append(' · Resized for the web');
  creditosFotos.append(item);
}
creditosFotos.closest('details').hidden = !creditosFotos.childElementCount;

export const vistaDetalle = {
  mostrar(lugar, foto, acciones) {
    document.querySelector('#detalle-nombre').textContent = lugar.nombre;
    document.querySelector('#detalle-resumen').textContent = `${lugar.categoriaNombre} · ${lugar.ruidoResumen}`;
    fotoDetalle.hidden = !foto;
    if (foto) {
      fotoDetalle.src = foto.url;
      fotoDetalle.alt = foto.alt;
    } else {
      fotoDetalle.removeAttribute('src');
    }
    const datos = document.querySelector('#detalle-datos');
    datos.replaceChildren();
    const horario = admiteHorario(lugar.categoria) ? lugar.horario : null;
    const horarioOficial = horariosOficialesCochabamba[lugar.id];
    for (const [titulo, contenido] of [['Opening hours', horario], ['Description', lugar.descripcion]]) {
      if (!contenido) continue;
      const clave = document.createElement('dt');
      const valor = document.createElement('dd');
      clave.textContent = titulo;
      valor.textContent = contenido;
      if (titulo === 'Opening hours' && horarioOficial?.horario === horario) {
        const fuente = document.createElement('a');
        fuente.href = horarioOficial.fuente;
        fuente.textContent = 'Official hours';
        valor.append(' · ', fuente);
      }
      datos.append(clave, valor);
    }
    const controles = document.querySelector('#detalle-acciones');
    const favorito = boton('Save place', acciones.favorito);
    favorito.id = 'detalle-favorito';
    controles.replaceChildren(boton('Add a report', acciones.nuevoReporte, 'primary'), favorito);
    if (acciones.editar) {
      controles.append(boton('Edit place', acciones.editar), boton('Remove place', acciones.eliminar, 'outline danger'));
    }
    if (!detalle.open) detalle.showModal();
  },

  mostrarFavorito({ guardado, ocupado }) {
    const favorito = document.querySelector('#detalle-favorito');
    favorito.textContent = guardado ? 'Saved place' : 'Save place';
    favorito.setAttribute('aria-label', 'Save place');
    favorito.setAttribute('aria-pressed', String(guardado));
    favorito.disabled = ocupado;
  },

  estadoFavorito(mensaje = '', error = false) {
    const estado = document.querySelector('#estado-favorito');
    estado.textContent = mensaje;
    estado.classList.toggle('error', error);
  },

  mostrarDireccion(lugar, direccion) {
    mostrarEnlaceDireccion(document.querySelector('#detalle-direccion'), lugar, direccion);
  },

  mostrarReportes(reportes, quedan, usuario, acciones) {
    lista.replaceChildren();
    for (const reporte of reportes) {
      const item = document.createElement('li');
      const resumen = document.createElement('strong');
      resumen.textContent = reporte.decibeles_dba === null
        ? 'No dBA measurement'
        : `${numero.format(reporte.decibeles_dba)} dBA`;
      item.append(resumen);
      if (reporte.comentario) {
        const comentario = document.createElement('p');
        comentario.className = 'report-comment';
        comentario.textContent = reporte.comentario;
        item.append(comentario);
      }
      const propio = usuario && usuario.id === reporte.created_by;
      if (reporte.validacion) {
        const { confirmaciones } = reporte.validacion;
        const comunidad = document.createElement('span');
        comunidad.textContent = confirmaciones === 1 ? '1 community confirmation' : `${confirmaciones} community confirmations`;
        item.append(comunidad);
      }
      if (propio || reporte.validacion) {
        const controles = document.createElement('div');
        controles.className = 'action-row';
        if (propio) {
          controles.append(
            boton('Edit report', () => acciones.editar(reporte)),
            boton('Delete report', () => acciones.eliminar(reporte), 'outline danger'),
          );
        } else {
          const confirmar = boton(reporte.validacion.confirmado ? 'Confirmed' : 'Confirm report', () => acciones.confirmar(reporte, confirmar));
          confirmar.setAttribute('aria-label', 'Confirm report');
          confirmar.setAttribute('aria-pressed', String(reporte.validacion.confirmado));
          controles.append(confirmar);
        }
        item.append(controles);
      }
      lista.append(item);
    }
    masReportes.hidden = !quedan;
    masReportes.disabled = false;
    estadoDetalle.textContent = reportes.length ? '' : 'No reports yet.';
    estadoDetalle.classList.remove('error');
  },

  mostrarEstado(mensaje, error = false) {
    estadoDetalle.textContent = mensaje;
    estadoDetalle.classList.toggle('error', error);
  },

  prepararCarga(reiniciar) {
    if (reiniciar) lista.replaceChildren();
    masReportes.disabled = true;
  },

  alVerMas(accion) { masReportes.addEventListener('click', accion); },
  alCerrar(accion) { detalle.addEventListener('close', accion); },
  cerrar() { detalle.close(); },
};

export const formularioLugar = crearVistaFormulario('editar-lugar', 'form-lugar', 'estado-form-lugar');
export const formularioReporte = crearVistaFormulario('editar-reporte', 'form-reporte', 'estado-form-reporte');

export function mostrarFormularioLugar(lugar) {
  formularioLugar.abrir(lugar ? 'Edit place' : 'Add a place', {
    nombre: lugar?.nombre,
    categoria: lugar?.categoria,
    horario: lugar?.horario,
    descripcion: lugar?.descripcion,
  });
  actualizarHorario();
  document.querySelector('#opcion-quitar-foto').hidden = !lugar?.foto_path;
}

export function mostrarDireccionFormulario(direccion) {
  document.querySelector('#form-lugar-direccion').textContent = direccion === undefined
    ? 'Looking up the address…'
    : direccion ?? 'No address found. You can save the selected map location.';
}

export function mostrarFormularioReporte(lugar, reporte) {
  document.querySelector('#reporte-lugar-nombre').textContent = lugar.nombre;
  formularioReporte.abrir(reporte ? 'Edit report' : 'Add a noise report', {
    comentario: reporte?.comentario,
    decibeles_dba: reporte ? reporte.decibeles_dba : 40,
  });
}

function crearVistaFormulario(dialogoId, formId, estadoId) {
  const dialogo = document.getElementById(dialogoId);
  const form = document.getElementById(formId);
  const estado = document.getElementById(estadoId);
  const controles = dialogo.querySelectorAll('input, select, textarea, button');
  const enviar = form.querySelector('[type="submit"]');

  dialogo.addEventListener('cancel', (event) => {
    if (enviar.disabled) event.preventDefault();
  });

  return {
    abrir(titulo, valores) {
      form.reset();
      estado.textContent = '';
      dialogo.querySelector('h2').textContent = titulo;
      for (const [campo, valor] of Object.entries(valores)) {
        form.elements.namedItem(campo).value = valor ?? '';
      }
      dialogo.showModal();
      form.elements[0].focus();
    },
    alGuardar(accion) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!enviar.disabled) accion(new FormData(form));
      });
    },
    ocupar(ocupado) {
      for (const control of controles) control.disabled = ocupado;
      form.setAttribute('aria-busy', String(ocupado));
    },
    mostrarEstado(mensaje, error = false) {
      estado.textContent = mensaje;
      estado.classList.toggle('error', error);
    },
    cerrar() { dialogo.close(); },
  };
}

function boton(texto, accion, variante = 'outline') {
  const control = document.createElement('button');
  control.type = 'button';
  control.className = `button ${variante}`;
  control.textContent = texto;
  control.addEventListener('click', accion);
  return control;
}

