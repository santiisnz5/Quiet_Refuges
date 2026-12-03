import './styles.css';
import './styles-account.css';
import { crearClienteSupabase } from './config/supabase.js';
import { iniciarControladorCuentas } from './controllers/cuentas.js';
import { crearModeloCuentas } from './models/cuentas.js';
import { validarFoto } from './models/fotos.js';
import { consultarLugaresGuardados } from './models/lugares.js';
import { guardarPerfil, leerPerfil } from './models/perfil.js';
import { consultarReportesPropios } from './models/reportes.js';
import { vistaCuentas } from './views/cuentas.js';
import { vistaPerfil } from './views/perfil.js';
import './views/carrusel-cuenta.js';

function iniciarPerfil(cliente) {
  let usuario;
  let version = 0;
  const actividad = {
    reportes: {
      consultar: consultarReportesPropios, agregar: vistaPerfil.agregarReportes,
      carga: 'Loading your reports…', vacio: 'You haven’t submitted any noise reports yet.', fallo: 'Could not load your reports.',
      total: 0, cargando: false,
    },
    guardados: {
      consultar: consultarLugaresGuardados, agregar: vistaPerfil.agregarGuardados,
      carga: 'Loading saved places…', vacio: 'You haven’t saved any places yet.', fallo: 'Could not load saved places.',
      total: 0, cargando: false,
    },
  };

  async function cargarActividad(tipo) {
    const lista = actividad[tipo];
    if (!usuario || lista.cargando) return;
    const sesion = version;
    lista.cargando = true;
    vistaPerfil.estadoActividad(tipo, lista.carga, { quedan: lista.total > 0, cargando: true });
    try {
      const { items, quedan } = await lista.consultar(cliente, usuario.id, lista.total);
      if (sesion !== version) return;
      lista.agregar(items);
      lista.total += items.length;
      vistaPerfil.estadoActividad(tipo, lista.total ? '' : lista.vacio, { quedan });
    } catch {
      if (sesion === version) vistaPerfil.estadoActividad(tipo, lista.fallo, { error: true });
    } finally {
      if (sesion === version) lista.cargando = false;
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

  vistaPerfil.preparar(guardar, cargarActividad, validarFoto);
  iniciarControladorCuentas(crearModeloCuentas(cliente), vistaCuentas, (sesion) => {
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
      vistaPerfil.estadoActividad(tipo, sesion ? lista.carga : '');
    }
    vistaPerfil.mostrar(sesion ? leerPerfil(cliente, sesion) : { nombre: '', nacimiento: '', avatar: '' }, sesion?.email);

    if (sesion) setTimeout(() => {
      if (inicio !== version) return;
      void cargarActividad('reportes');
      void cargarActividad('guardados');
    }, 0);
  });
}

try {
  const cliente = crearClienteSupabase();
  if (cliente) iniciarPerfil(cliente);
  else vistaCuentas.mostrarEstado('Connect Supabase in .env.local to use your profile.', true);
} catch {
  vistaCuentas.mostrarEstado('Could not initialize your account. Check the Supabase configuration.', true);
}
