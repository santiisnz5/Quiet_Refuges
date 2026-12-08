import './styles.css';
import { crearClienteSupabase } from './config/supabase.js';
import { iniciarControladorCuentas } from './controllers/cuentas.js';
import { iniciarExplorador } from './controllers/lugares.js';
import { crearModeloCuentas } from './models/cuentas.js';
import { vistaCuentas } from './views/cuentas.js';
import { vistaLugares } from './views/lugares.js';
import { iniciarNavegacion, marcarSesionEnNavegacion } from './views/navegacion.js';

const dialogoCuenta = document.querySelector('#dialogo-cuenta');
const abrirCuenta = () => { if (!dialogoCuenta.open) dialogoCuenta.showModal(); };

function iniciar() {
  let cliente;
  try {
    cliente = crearClienteSupabase();
  } catch {
    vistaLugares.mostrarEstado('Check the project URL and publishable key in .env.local.', true);
    vistaCuentas.mostrarEstado('The Supabase configuration is invalid.', true);
    return;
  }

  if (!cliente) {
    vistaLugares.mostrarEstado('Configure Supabase in .env.local to load places.');
    vistaCuentas.mostrarEstado('Connect Supabase to create an account or sign in.');
    return;
  }

  const explorador = iniciarExplorador(cliente, abrirCuenta);
  iniciarControladorCuentas(crearModeloCuentas(cliente), vistaCuentas, (usuario) => {
    marcarSesionEnNavegacion(usuario);
    explorador.cambiarSesion(usuario);
  });
}

const tipoConfirmacion = new URLSearchParams(window.location.hash.slice(1)).get('type');
if (tipoConfirmacion === 'recovery' || tipoConfirmacion === 'email_change') {
  const pagina = tipoConfirmacion === 'recovery' ? 'account/reset/' : 'account/';
  window.location.replace(`${import.meta.env.BASE_URL}${pagina}${window.location.hash}`);
} else {
  iniciarNavegacion();
  iniciar();
}
