import { consultarLugares } from '../models/lugares.js';
import { consultarFavoritos, guardarFavorito } from '../models/favoritos.js';
import { fotoLugar } from '../models/fotos.js';
import { vistaLugares } from '../views/lugares.js';
import { crearVistaMapa } from '../views/mapa.js';
import { iniciarAportes } from './aportes.js';

export function iniciarExplorador(cliente, abrirCuenta) {
  let lugares = [];
  let filtros = { nombre: '', categoria: '', ruido: '', orden: 'nombre', soloFavoritos: false };
  let usuarioId;
  let versionFavoritos = 0;
  let cargandoFavoritos = false;
  let favoritos = new Set();
  const pendientes = new Set();
  const porNombre = new Intl.Collator('en', { sensitivity: 'base' });
  vistaLugares.mostrarEstado('Loading places…');
  const mapa = crearVistaMapa(
    vistaLugares.marcarSeleccion,
    (id, consulta) => aportes.abrir(id, consulta),
    (lugar) => fotoLugar(cliente, lugar),
  );
  const aportes = iniciarAportes({
    cliente, mapa, abrirCuenta, buscarLugar: (id) => lugares.find((lugar) => lugar.id === id), refrescar,
    favoritos: {
      estado: (id) => ({ guardado: favoritos.has(id), ocupado: cargandoFavoritos || pendientes.has(id) }),
      alternar: alternarFavorito,
    },
  });

  async function refrescar() {
    try {
      lugares = await consultarLugares(cliente);
      actualizarResultados();
      return true;
    } catch {
      vistaLugares.mostrarEstado('Could not load places. Reload the page to try again.', true);
      return false;
    }
  }

  function actualizarResultados() {
    const { nombre, categoria, ruido, orden, soloFavoritos } = filtros;
    const consulta = normalizar(nombre.trim());
    const resultados = lugares.filter((lugar) => (
      (!consulta || normalizar(`${lugar.nombre} ${lugar.direccion ?? ''}`).includes(consulta))
      && (!categoria || lugar.categoria === categoria)
      && (!ruido || lugar.ruido === ruido)
      && (!soloFavoritos || favoritos.has(lugar.id))
    ));
    resultados.sort((primero, segundo) => {
      const nombres = porNombre.compare(primero.nombre, segundo.nombre);
      const diferencia = primero.decibelesMostrados - segundo.decibelesMostrados;
      if (orden === 'ascendente') return diferencia || nombres;
      if (orden === 'descendente') return -diferencia || nombres;
      return nombres;
    });

    mapa.mostrar(resultados);
    vistaLugares.mostrar(resultados, mapa.enfocar);
  }

  async function alternarFavorito(id) {
    if (!usuarioId || cargandoFavoritos || pendientes.has(id)) return;
    const version = versionFavoritos;
    const guardar = !favoritos.has(id);
    pendientes.add(id);
    aportes.actualizarFavorito();
    try {
      await guardarFavorito(cliente, usuarioId, id, guardar);
      if (version !== versionFavoritos) return;
      if (guardar) favoritos.add(id);
      else favoritos.delete(id);
      if (filtros.soloFavoritos) actualizarResultados();
      vistaLugares.mostrarFiltroFavoritos(true, true);
    } finally {
      if (version === versionFavoritos) {
        pendientes.delete(id);
        aportes.actualizarFavorito();
      }
    }
  }

  async function cambiarFavoritos(id) {
    if (id === usuarioId) return;
    const version = ++versionFavoritos;
    usuarioId = id;
    favoritos = new Set();
    pendientes.clear();
    cargandoFavoritos = Boolean(id);
    vistaLugares.mostrarFiltroFavoritos(false, false);
    if (filtros.soloFavoritos) {
      filtros.soloFavoritos = false;
      actualizarResultados();
    }
    aportes.actualizarFavorito();
    if (!id) return;

    try {
      const guardados = await consultarFavoritos(cliente, id);
      if (version !== versionFavoritos) return;
      favoritos = guardados;
      vistaLugares.mostrarFiltroFavoritos(true, true);
    } catch {
      // A failed favorites request leaves the public map available.
    } finally {
      if (version === versionFavoritos) {
        cargandoFavoritos = false;
        aportes.actualizarFavorito();
      }
    }
  }

  refrescar().then((cargado) => {
    if (!cargado) return;
    vistaLugares.habilitarFiltros((criterios) => {
      filtros = criterios;
      actualizarResultados();
    });
    const consulta = new URLSearchParams(window.location.search);
    const id = consulta.get('place');
    if (!id) return;
    if (!lugares.some((lugar) => lugar.id === id)) {
      vistaLugares.mostrarEstado('This place is no longer available.', true);
    } else if (consulta.get('view') === 'details') {
      aportes.abrir(id);
    } else {
      void mapa.enfocar(id);
    }
  });
  return {
    cambiarSesion(usuario) {
      aportes.cambiarSesion(usuario);
      void cambiarFavoritos(usuario?.id);
    },
  };
}

function normalizar(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}
