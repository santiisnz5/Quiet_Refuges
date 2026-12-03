import { admiteHorario, guardarLugar, retirarLugar } from '../models/lugares.js';
import { consultarReportes, guardarReporte, borrarReporte, consultarValidaciones, validarReporte } from '../models/reportes.js';
import { fotoLugar } from '../models/fotos.js';
import { buscarDireccion } from '../models/direcciones.js';
import { formularioLugar, formularioReporte, mostrarDireccionFormulario, mostrarFormularioLugar, mostrarFormularioReporte, vistaDetalle } from '../views/aportes.js';

export function iniciarAportes({ cliente, mapa, abrirCuenta, buscarLugar, refrescar, favoritos }) {
  const agregar = document.querySelector('#agregar-lugar');
  const estado = document.querySelector('#estado-aporte');
  let usuario = null;
  let lugarActivo = null;
  let direccionActiva;
  let edicionLugar;
  let edicionReporte;
  let reportes = [];
  let quedan = false;
  let version = 0;
  let eliminando = false;

  agregar.disabled = false;
  agregar.addEventListener('click', () => conCuenta(() => {
    estado.textContent = '';
    mapa.seleccionarPunto((punto) => abrirFormularioLugar(null, punto));
  }));

  function conCuenta(accion) {
    if (usuario) accion();
    else abrirCuenta();
  }

  function abrir(id, consulta) {
    const lugar = buscarLugar(id);
    if (!lugar) return;
    lugarActivo = lugar;
    reportes = [];
    quedan = false;
    const direccion = consulta ?? buscarDireccion(lugar);
    direccionActiva = direccion;
    vistaDetalle.estadoFavorito();
    mostrarDetalle();
    vistaDetalle.mostrarDireccion(lugar);
    void direccion.then((encontrada) => {
      if (lugarActivo === lugar && direccionActiva === direccion) vistaDetalle.mostrarDireccion(lugar, encontrada || lugar.direccion);
    });
    cargarReportes(true);
  }

  function abrirFormularioLugar(lugar, punto = null, direccion = buscarDireccion(punto ?? lugar)) {
    const borrador = { lugar, punto, direccion };
    edicionLugar = borrador;
    mostrarDireccionFormulario(lugar?.direccion || undefined);
    mostrarFormularioLugar(lugar);
    void direccion.then((encontrada) => {
      if (edicionLugar === borrador) mostrarDireccionFormulario(encontrada || lugar?.direccion || null);
    });
  }

  function abrirEdicionReporte(reporte) {
    conCuenta(() => {
      edicionReporte = { lugar: lugarActivo, reporte };
      mostrarFormularioReporte(lugarActivo, reporte);
    });
  }

  function mostrarDetalle() {
    const lugar = lugarActivo;
    const propio = Boolean(usuario && usuario.id === lugar.created_by);
    vistaDetalle.mostrar(lugar, fotoLugar(cliente, lugar), {
      nuevoReporte: () => abrirEdicionReporte(null),
      favorito: () => alternarFavorito(lugar),
      editar: propio ? () => abrirFormularioLugar(lugar, null, direccionActiva) : null,
      eliminar: () => eliminarLugar(lugar),
    });
    actualizarFavorito();
  }

  function actualizarFavorito() {
    if (lugarActivo) vistaDetalle.mostrarFavorito(favoritos.estado(lugarActivo.id));
  }

  function alternarFavorito(lugar) {
    conCuenta(async () => {
      const cuenta = usuario.id;
      vistaDetalle.estadoFavorito();
      try {
        await favoritos.alternar(lugar.id);
        if (lugarActivo === lugar && usuario?.id === cuenta) {
          vistaDetalle.estadoFavorito(favoritos.estado(lugar.id).guardado ? 'Place saved.' : 'Place removed from saved places.');
        }
      } catch (error) {
        if (lugarActivo === lugar && usuario?.id === cuenta) vistaDetalle.estadoFavorito(error.message, true);
      }
    });
  }

  function mostrarReportes() {
    vistaDetalle.mostrarReportes(reportes, quedan, usuario, {
      editar: abrirEdicionReporte,
      eliminar: eliminarReporte,
      confirmar: alternarConfirmacion,
    });
  }

  function alternarConfirmacion(reporte, boton) {
    conCuenta(async () => {
      const cuenta = usuario.id;
      const lugar = lugarActivo;
      boton.disabled = true;
      try {
        await validarReporte(cliente, reporte);
        const resumen = await consultarValidaciones(cliente, [reporte.id]);
        if (lugarActivo !== lugar || usuario?.id !== cuenta) return;
        const validacion = resumen.get(reporte.id);
        if (validacion?.revision !== reporte.revision) {
          await cargarReportes(true);
          return;
        }
        reporte.validacion = validacion;
        mostrarReportes();
      } catch (error) {
        if (lugarActivo === lugar && usuario?.id === cuenta) vistaDetalle.mostrarEstado(error.message, true);
      } finally {
        boton.disabled = false;
      }
    });
  }

  async function cargarReportes(reiniciar) {
    const orden = ++version;
    vistaDetalle.prepararCarga(reiniciar);
    vistaDetalle.mostrarEstado('Loading reports…');
    try {
      const resultado = await consultarReportes(cliente, lugarActivo.id, reiniciar ? 0 : reportes.length);
      if (orden !== version) return;
      reportes = reiniciar ? resultado.reportes : [...reportes, ...resultado.reportes];
      quedan = resultado.quedan;
      mostrarReportes();
      if (resultado.validacionesNoDisponibles) vistaDetalle.mostrarEstado('Community confirmations are temporarily unavailable.', true);
    } catch (error) {
      if (orden === version) {
        mostrarReportes();
        vistaDetalle.mostrarEstado(error.message, true);
      }
    }
  }

  vistaDetalle.alVerMas(() => cargarReportes(false));
  vistaDetalle.alCerrar(() => {
    lugarActivo = null;
    direccionActiva = null;
    version++;
  });

  formularioLugar.alGuardar((campos) => {
    const { lugar, punto, direccion } = edicionLugar;
    const categoria = campos.get('categoria');
    const datos = {
      ...punto,
      nombre: campos.get('nombre').trim(),
      categoria,
      horario: admiteHorario(categoria) ? campos.get('horario').trim() || null : null,
      descripcion: campos.get('descripcion').trim() || null,
    };
    const foto = campos.get('foto');
    const autor = usuario;
    guardar(formularioLugar, lugar ? 'Place updated.' : 'Place added to the map.', async () => {
      const encontrada = await direccion;
      if (usuario?.id !== autor.id) throw new Error('Sign in again before saving.');
      if (encontrada && encontrada !== lugar?.direccion) datos.direccion = encontrada;
      return guardarLugar(cliente, autor, lugar, datos, foto?.size ? foto : null, campos.has('quitarFoto'));
    });
  });

  formularioReporte.alGuardar((campos) => {
    const { lugar, reporte } = edicionReporte;
    const comentario = campos.get('comentario').trim();
    const datos = { decibeles_dba: Number(campos.get('decibeles_dba')) };
    if (comentario || reporte?.comentario) datos.comentario = comentario || null;
    guardar(formularioReporte, reporte ? 'Report updated.' : 'Report saved.', async () => {
      await guardarReporte(cliente, lugar.id, reporte?.id, datos);
      return lugar.id;
    });
  });

  async function guardar(formulario, mensaje, operacion) {
    if (!usuario) {
      formulario.mostrarEstado('Sign in again before saving.', true);
      return;
    }
    formulario.ocupar(true);
    formulario.mostrarEstado('Saving…');
    let id;
    try {
      id = await operacion();
    } catch (error) {
      formulario.mostrarEstado(error.message, true);
      return;
    } finally {
      formulario.ocupar(false);
    }
    formulario.cerrar();
    await aplicarCambio(mensaje, id);
  }

  async function aplicarCambio(mensaje, id) {
    estado.textContent = mensaje;
    const actualizado = await refrescar();
    if (id && actualizado && lugarActivo?.id === id) abrir(id);
    if (id && !lugarActivo && actualizado) mapa.enfocar(id);
  }

  async function eliminarLugar(lugar) {
    if (eliminando || !window.confirm(`Remove “${lugar.nombre}” from the map? Its reports will also be hidden.`)) return;
    eliminando = true;
    try {
      await retirarLugar(cliente, lugar.id);
      if (lugarActivo?.id === lugar.id) {
        lugarActivo = null;
        vistaDetalle.cerrar();
      }
      await aplicarCambio('Place removed from the map.');
    } catch (error) {
      vistaDetalle.mostrarEstado(error.message, true);
    } finally {
      eliminando = false;
    }
  }

  async function eliminarReporte(reporte) {
    if (eliminando || !window.confirm('Delete this noise report?')) return;
    const id = lugarActivo.id;
    eliminando = true;
    try {
      await borrarReporte(cliente, id, reporte.id);
      await aplicarCambio('Report deleted.', id);
    } catch (error) {
      vistaDetalle.mostrarEstado(error.message, true);
    } finally {
      eliminando = false;
    }
  }

  return {
    abrir,
    actualizarFavorito,
    cambiarSesion(nuevaSesion) {
      const cambio = nuevaSesion?.id !== usuario?.id;
      usuario = nuevaSesion;
      if (!usuario) mapa.cancelarSeleccion();
      if (lugarActivo && cambio) {
        vistaDetalle.estadoFavorito();
        mostrarDetalle();
        void cargarReportes(true);
      }
    },
  };
}
