import './styles.css';
import './styles-admin.css';
import { crearClienteSupabase } from './config/supabase.js';
import { llamarAdmin, esAdministrador } from './models/admin.js';
import { vistaAdmin } from './views/admin.js';
import { iniciarNavegacion } from './views/navegacion.js';

iniciarNavegacion();

const base = import.meta.env.BASE_URL;
let cliente;
let usuario;
let cargando = false;
const datos = { users: [], places: [], reports: [] };

async function abrir() {
  vistaAdmin.estado('Loading administrator panel…');
  if (!cliente) {
    vistaAdmin.estado('Connect Supabase to manage the project.', true);
    return;
  }
  const { data, error } = await cliente.auth.getSession();
  usuario = data.session?.user;
  if (error || !usuario) {
    window.location.replace(`${base}account/`);
    return;
  }

  const { data: admin, error: errorRol } = await esAdministrador(cliente);
  if (errorRol) {
    vistaAdmin.estado('Administrator access is not configured yet. Apply the admin database migration first.', true);
    return;
  }
  if (!admin) {
    vistaAdmin.estado('This account does not have administrator access.', true);
    window.setTimeout(() => window.location.replace(`${base}account/`), 1800);
    return;
  }

  vistaAdmin.identidad(usuario.email);
  vistaAdmin.estado('');
  vistaAdmin.mostrar(true);
  await cargar();
}

async function cargar() {
  if (cargando) return;
  cargando = true;
  vistaAdmin.estadoLista('Loading records…');
  try {
    const registros = await llamarAdmin(cliente, 'list');
    for (const section of Object.keys(datos)) datos[section] = registros[section];
    vistaAdmin.render(datos);
    vistaAdmin.estadoLista('');
  } catch (error) {
    vistaAdmin.estadoLista(error.message, true);
  } finally {
    cargando = false;
  }
}

async function guardar(section, record, isNew) {
  let action;
  if (section === 'users') action = isNew ? 'create_user' : 'update_user';
  else action = 'save_' + (section === 'places' ? 'place' : 'report');
  await llamarAdmin(cliente, action, record);
  await cargar();
}

async function eliminar(section, record) {
  const confirmation = {
    users: `Permanently delete the account for ${record.email}? The user's saved places and confirmations will also be removed.`,
    places: record.eliminado_en ? `Restore “${record.nombre}” to the map?` : `Archive “${record.nombre}” and hide it from the map?`,
    reports: `Permanently delete this ${record.decibeles_dba} dBA report and its community confirmations?`,
  };
  if (!window.confirm(confirmation[section])) return;
  const action = section === 'users' ? 'delete_user'
    : section === 'places' ? (record.eliminado_en ? 'restore_place' : 'archive_place')
      : 'delete_report';
  try {
    vistaAdmin.estadoLista('Saving changes…');
    await llamarAdmin(cliente, action, { id: record.id });
    await cargar();
  } catch (error) {
    vistaAdmin.estadoLista(error.message, true);
  }
}

vistaAdmin.preparar({
  create: (section) => vistaAdmin.abrirEditor(section, null, (record) => guardar(section, record, true)),
  edit: (section, record) => vistaAdmin.abrirEditor(section, record, (fields) => guardar(section, { ...fields, id: record.id }, false)),
  remove: eliminar,
});

document.querySelector('#admin-sign-out').addEventListener('click', async () => {
  const { error } = await cliente?.auth.signOut({ scope: 'local' }) ?? {};
  if (!error) window.location.assign(`${base}account/`);
  else vistaAdmin.estado(error.message, true);
});

try {
  cliente = crearClienteSupabase();
  if (!cliente) vistaAdmin.estado('Connect Supabase to use the administrator panel.', true);
  else {
    cliente.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') window.location.replace(`${base}account/`);
      else if (event === 'TOKEN_REFRESHED') usuario = session?.user;
    });
    void abrir();
  }
} catch {
  vistaAdmin.estado('Could not initialize the administrator panel. Check the Supabase configuration.', true);
}
