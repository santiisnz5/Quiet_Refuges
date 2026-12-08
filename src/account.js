import './styles.css';
import './styles-account.css';
import { crearClienteSupabase } from './config/supabase.js';
import { iniciarControladorCuentas } from './controllers/cuentas.js';
import { iniciarSeguridadCuenta } from './controllers/seguridad.js';
import { crearModeloCuentas } from './models/cuentas.js';
import { guardarFavorito } from './models/favoritos.js';
import { consultarLugaresGuardados } from './models/lugares.js';
import { guardarPerfil, leerPerfil } from './models/perfil.js';
import { borrarReporte, consultarReportesPropios, guardarReporte } from './models/reportes.js';
import { vistaCuentas } from './views/cuentas.js';
import { vistaPerfil } from './views/perfil.js';
import { iniciarNavegacion, marcarSesionEnNavegacion } from './views/navegacion.js';
import './views/carrusel-cuenta.js';

function iniciarPerfil(cliente) {
  const modeloCuentas = crearModeloCuentas(cliente);
  const seguridad = iniciarSeguridadCuenta(modeloCuentas);
  let usuario;
  let version = 0;
  const actividad = {
    reportes: {
      consultar: consultarReportesPropios, agregar: vistaPerfil.agregarReportes,
      carga: 'Loading your reports…', vacio: 'You haven’t submitted any noise reports yet.', fallo: 'Could not load your reports.',
      total: 0, cargando: false, modificando: false, reiniciar: false,
    },
    guardados: {
      consultar: consultarLugaresGuardados, agregar: vistaPerfil.agregarGuardados,
      carga: 'Loading saved places…', vacio: 'You haven’t saved any places yet.', fallo: 'Could not load saved places.',
      total: 0, cargando: false, modificando: false, reiniciar: false,
    },
  };

  async function cargarActividad(tipo, mensaje = '', actualizando = false) {
    const lista = actividad[tipo];
    if (!usuario || lista.cargando || (lista.modificando && !actualizando)) return;
    const sesion = version;
    const desde = lista.reiniciar ? 0 : lista.total;
    lista.cargando = true;
    vistaPerfil.ocuparActividad(tipo, true);
    vistaPerfil.estadoActividad(tipo, lista.carga, { quedan: lista.total > 0, cargando: true });
    try {
      const { items, quedan } = await lista.consultar(cliente, usuario.id, desde);
      if (sesion !== version) return;
      if (lista.reiniciar) vistaPerfil.limpiarActividad(tipo);
      lista.agregar(items);
      lista.total = desde + items.length;
      lista.reiniciar = false;
      vistaPerfil.estadoActividad(tipo, mensaje || (lista.total ? '' : lista.vacio), { quedan });
    } catch {
      if (sesion === version) {
        vistaPerfil.estadoActividad(tipo, [mensaje, lista.fallo].filter(Boolean).join(' '), { error: true });
      }
    } finally {
      if (sesion === version) {
        lista.cargando = false;
        vistaPerfil.ocuparActividad(tipo, false, lista.reiniciar);
      }
    }
  }

  async function modificarActividad(tipo, operacion, mensaje) {
    const lista = actividad[tipo];
    if (!usuario || lista.modificando || lista.cargando || lista.reiniciar) {
      throw new Error('Wait for your activity to finish loading.');
    }
    const sesion = version;
    lista.modificando = true;
    vistaPerfil.ocuparActividad(tipo, true);
    try {
      await operacion(usuario.id);
      if (sesion !== version) return;
      lista.reiniciar = true;
      await cargarActividad(tipo, mensaje, true);
    } finally {
      if (sesion === version) {
        lista.modificando = false;
        vistaPerfil.ocuparActividad(tipo, false, lista.reiniciar);
      }
    }
  }

  async function quitarDeActividad(tipo, operacion, mensaje) {
    const sesion = version;
    try {
      await modificarActividad(tipo, operacion, mensaje);
    } catch (error) {
      if (sesion === version) vistaPerfil.errorDeActividad(tipo, error.message);
    }
  }

  async function guardar(datos) {
    if (!usuario) return;
    const edicion = version;
    vistaPerfil.ocupar(true);
    vistaPerfil.estado('Saving your profile…');
    try {
      const actualizado = await guardarPerfil(cliente, usuario, datos);
      if (edicion !== version) return;
      usuario = actualizado;
      vistaPerfil.mostrar(leerPerfil(cliente, usuario), usuario.email);
      vistaPerfil.estado('Profile saved.');
    } catch (error) {
      if (edicion === version) vistaPerfil.estado(error.message || 'Could not save your profile.', true);
    } finally {
      if (edicion === version) vistaPerfil.ocupar(false);
    }
  }

  vistaPerfil.preparar({
    guardar,
    cargarMas: cargarActividad,
    guardarReporte: (reporte, datos) => modificarActividad('reportes',
      () => guardarReporte(cliente, reporte.lugar_id, reporte.id, datos), 'Report updated.'),
    eliminarReporte: (reporte) => quitarDeActividad('reportes',
      () => borrarReporte(cliente, reporte.lugar_id, reporte.id), 'Report deleted.'),
    quitarGuardado: (lugar) => quitarDeActividad('guardados',
      (usuarioId) => guardarFavorito(cliente, usuarioId, lugar.id, false), 'Place removed from saved.'),
  });
  iniciarControladorCuentas(modeloCuentas, vistaCuentas, (sesion) => {
    marcarSesionEnNavegacion(sesion);
    seguridad.cambiarSesion(sesion);
    const cambio = usuario?.id !== sesion?.id;
    usuario = sesion;
    if (!cambio) return;
    const inicio = ++version;
    vistaPerfil.ocupar(false);
    vistaPerfil.estado('');
    vistaPerfil.reiniciarActividad();
    for (const [tipo, lista] of Object.entries(actividad)) {
      lista.total = 0;
      lista.cargando = false;
      lista.modificando = false;
      lista.reiniciar = false;
      vistaPerfil.estadoActividad(tipo, sesion ? lista.carga : '');
    }
    vistaPerfil.mostrar(sesion ? leerPerfil(cliente, sesion) : null, sesion?.email);

    if (sesion) setTimeout(() => {
      if (inicio !== version) return;
      void cargarActividad('reportes');
      void cargarActividad('guardados');
    }, 0);
  });
}

iniciarNavegacion();

try {
  const cliente = crearClienteSupabase();
  if (cliente) iniciarPerfil(cliente);
  else vistaCuentas.mostrarEstado('Connect Supabase in .env.local to use your profile.', true);
} catch {
  vistaCuentas.mostrarEstado('Could not initialize your account. Check the Supabase configuration.', true);
}
