const base = import.meta.env.BASE_URL;
const sections = {
  users: { title: 'Users', description: 'Manage accounts, profile details and access.', create: 'Invite user', empty: 'No registered users match your search.' },
  places: { title: 'Places', description: 'Review and update the locations in Quiet Refuges.', create: 'Add place', empty: 'No places match your search.' },
  reports: { title: 'Noise reports', description: 'Manage dBA ratings and community reports.', create: 'Add report', empty: 'No reports match your search.' },
};
const departments = ['Beni', 'Chuquisaca', 'Cochabamba', 'La Paz', 'Oruro', 'Pando', 'Potosí', 'Santa Cruz', 'Tarija'];
const categoryNames = { parque: 'Park', plaza: 'Public square', biblioteca: 'Library', cafeteria: 'Café' };
const formContainer = document.querySelector('#admin-form-fields');
const dialog = document.querySelector('#admin-editor');
const form = document.querySelector('#admin-form');
const state = { section: 'users', records: { users: [], places: [], reports: [] }, create: null, edit: null, remove: null };

function fechaLocal(value) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function field(label, name, type = 'text', attributes = {}) {
  const wrap = document.createElement('div');
  wrap.className = attributes.wide ? 'admin-field admin-field-wide' : 'admin-field';
  const controlLabel = document.createElement('label');
  controlLabel.htmlFor = `admin-field-${name}`;
  controlLabel.textContent = label;
  const control = type === 'textarea' ? document.createElement('textarea')
    : type === 'select' ? document.createElement('select') : document.createElement('input');
  control.id = `admin-field-${name}`;
  control.name = name;
  control.required = Boolean(attributes.required);
  if (type !== 'textarea' && type !== 'select') control.type = type;
  if (attributes.min !== undefined) control.min = attributes.min;
  if (attributes.max !== undefined) {
    if (['number', 'date', 'datetime-local'].includes(type)) control.max = attributes.max;
    else control.maxLength = Number(attributes.max);
  }
  if (attributes.step !== undefined) control.step = attributes.step;
  if (attributes.placeholder) control.placeholder = attributes.placeholder;
  if (attributes.autocomplete) control.autocomplete = attributes.autocomplete;
  if (attributes.disabled) control.disabled = true;
  if (type === 'select') {
    for (const [value, text] of attributes.options) control.add(new Option(text, value));
  }
  wrap.append(controlLabel, control);
  if (attributes.hint) {
    const hint = document.createElement('span');
    hint.className = 'admin-field-hint';
    hint.textContent = attributes.hint;
    wrap.append(hint);
  }
  formContainer.append(wrap);
  return control;
}

function checkbox(label, name) {
  const wrap = document.createElement('label');
  wrap.className = 'admin-checkbox';
  const control = document.createElement('input');
  control.type = 'checkbox';
  control.name = name;
  const text = document.createElement('span');
  text.textContent = label;
  wrap.append(control, text);
  formContainer.append(wrap);
  return control;
}

function fieldsFor(section, record = {}, isNew = false) {
  const values = {};
  if (section === 'users') {
    values.email = field('Email address', 'email', 'email', {
      required: true, autocomplete: 'email', disabled: !isNew,
      hint: isNew ? 'An invitation link will be sent to this address.' : 'Change the email address from the account owner’s profile.',
    });
    values.nombre = field('First name', 'nombre', 'text', { required: true, max: 60, autocomplete: 'given-name' });
    values.apellido = field('Last name', 'apellido', 'text', { required: true, max: 60, autocomplete: 'family-name' });
    values.nacimiento = field('Date of birth', 'nacimiento', 'date', { required: isNew, max: new Date().toLocaleDateString('sv-SE', { timeZone: 'America/La_Paz' }) });
    values.departamento = field('Department', 'departamento', 'select', {
      required: isNew,
      options: [['', 'Choose a department'], ...departments.map((name) => [name, name])],
    });
    if (!isNew) values.suspendido = checkbox('Suspend this account', 'suspendido');
  }

  if (section === 'places') {
    values.nombre_lugar = field('Place name', 'nombre_lugar', 'text', { required: true, max: 120 });
    values.categoria = field('Category', 'categoria', 'select', {
      required: true,
      options: [['', 'Choose a category'], ...Object.entries(categoryNames).map(([key, name]) => [key, name])],
    });
    values.direccion = field('Address', 'direccion', 'text', { max: 240, wide: true });
    values.latitud = field('Latitude', 'latitud', 'number', { required: true, min: -90, max: 90, step: 'any' });
    values.longitud = field('Longitude', 'longitud', 'number', { required: true, min: -180, max: 180, step: 'any' });
    values.horario = field('Opening hours', 'horario', 'text', { max: 240, wide: true });
    values.descripcion = field('Description', 'descripcion', 'textarea', { max: 1200, wide: true });
    values.foto_path = field('Photo path in storage', 'foto_path', 'text', { max: 500, wide: true });
    values.categoria.addEventListener('change', () => {
      const showHours = ['biblioteca', 'cafeteria'].includes(values.categoria.value);
      values.horario.closest('.admin-field').hidden = !showHours;
      if (!showHours) values.horario.value = '';
    });
  }

  if (section === 'reports') {
    const options = state.records.places.filter((place) => !place.eliminado_en)
      .map((place) => [place.id, place.nombre]);
    values.lugar_id = field('Place', 'lugar_id', 'select', { required: true, options: [['', 'Choose a place'], ...options] });
    values.decibeles_dba = field('Noise rating (dBA)', 'decibeles_dba', 'number', { required: true, min: 0, max: 200, step: 0.1 });
    values.observado_en = field('Date recorded', 'observado_en', 'datetime-local', { required: true });
    values.comentario = field('Comment', 'comentario', 'textarea', { max: 1000, wide: true });
  }

  for (const [name, control] of Object.entries(values)) {
    if (control instanceof HTMLInputElement && control.type === 'checkbox') {
      control.checked = Boolean(record.suspendido);
    } else {
      const value = record[name];
      if (value === null || value === undefined) continue;
      control.value = name === 'nacimiento' ? (value || '')
        : name === 'observado_en' ? fechaLocal(value)
          : String(value);
    }
  }
  if (section === 'places') values.categoria.dispatchEvent(new Event('change'));
  return values;
}

function cellsFor(section, row) {
  if (section === 'users') {
    const name = row.user_metadata?.refuges_name || `${row.user_metadata?.refuges_given_name ?? ''} ${row.user_metadata?.refuges_family_name ?? ''}`.trim() || '—';
    return [name, row.email || '—', row.user_metadata?.refuges_department || '—', row.is_admin ? 'Administrator' : row.banned_until ? 'Suspended' : 'Active', new Date(row.created_at).toLocaleDateString('en')];
  }
  if (section === 'places') {
    return [row.nombre, categoryNames[row.categoria] || row.categoria, row.direccion || 'Address not set', `${row.latitud}, ${row.longitud}`, row.eliminado_en ? 'Archived' : 'Active'];
  }
  const author = state.records.users.find(({ id }) => id === row.created_by);
  return [row.lugar?.nombre || 'Unknown place', `${row.decibeles_dba ?? '—'} dBA`, row.comentario || '—', author?.email || 'Unknown account', new Date(row.observado_en).toLocaleDateString('en')];
}

function searchableText(section, row) {
  return [
    ...cellsFor(section, row),
    row.id,
    row.lugar_id,
    row.user_metadata?.refuges_given_name,
    row.user_metadata?.refuges_family_name,
    row.descripcion,
    row.foto_path,
  ].filter(Boolean).join(' ').toLocaleLowerCase();
}

function sectionRows() {
  const term = document.querySelector('#admin-search').value.trim().toLocaleLowerCase();
  return state.records[state.section].filter((row) => searchableText(state.section, row).includes(term));
}

function render() {
  const section = state.section;
  const info = sections[section];
  document.querySelector('#records-title').textContent = info.title;
  document.querySelector('#records-description').textContent = info.description;
  document.querySelector('#admin-create').textContent = info.create;
  document.querySelector('#records-panel').setAttribute('aria-labelledby', `tab-${section}`);
  document.querySelectorAll('.admin-tab').forEach((tab) => {
    const active = tab.dataset.section === section;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });

  const headings = { users: ['Name', 'Email', 'Department', 'Access', 'Joined'], places: ['Place', 'Category', 'Address', 'Coordinates', 'Status'], reports: ['Place', 'Noise level', 'Comment', 'Author ID', 'Recorded'] }[section];
  const head = document.querySelector('#admin-table-head');
  head.replaceChildren(...headings.map((label) => {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    return cell;
  }), Object.assign(document.createElement('th'), { scope: 'col', textContent: 'Actions' }));

  const body = document.querySelector('#admin-table-body');
  const rows = sectionRows();
  body.replaceChildren(...rows.map((row) => {
    const tr = document.createElement('tr');
    for (const value of cellsFor(section, row)) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.append(td);
    }
    const actions = document.createElement('td');
    actions.className = 'admin-row-actions';
    const edit = actionButton('Edit', 'edit');
    edit.disabled = section === 'users' && row.is_admin;
    if (edit.disabled) edit.title = 'Administrator accounts are managed through the protected role setup.';
    edit.addEventListener('click', () => state.edit(section, row));
    actions.append(edit);
    const remove = actionButton(section === 'places' ? (row.eliminado_en ? 'Restore' : 'Archive') : 'Delete', section === 'places' ? 'archive' : 'delete');
    remove.disabled = section === 'users' && row.is_admin;
    if (remove.disabled) remove.title = 'Administrator accounts are managed through the protected role setup.';
    remove.addEventListener('click', () => state.remove(section, row));
    actions.append(remove);
    tr.append(actions);
    return tr;
  }));
  document.querySelector('#admin-empty').hidden = rows.length > 0;
  document.querySelector('#stat-users').textContent = String(state.records.users.length);
  document.querySelector('#stat-places').textContent = String(state.records.places.filter(({ eliminado_en }) => !eliminado_en).length);
  document.querySelector('#stat-reports').textContent = String(state.records.reports.length);
}

function actionButton(label, type) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `admin-action admin-action-${type}`;
  button.textContent = label;
  return button;
}

function openEditor(section, record, onSave) {
  const isNew = !record;
  document.querySelector('#editor-title').textContent = isNew ? sections[section].create : `Edit ${sections[section].title.toLowerCase().replace(/s$/, '')}`;
  document.querySelector('#editor-status').textContent = '';
  document.querySelector('#editor-status').classList.remove('error');
  document.querySelector('#editor-save').textContent = section === 'users' && isNew ? 'Send invitation' : 'Save changes';
  form.reset();
  formContainer.replaceChildren();
  const values = fieldsFor(section, record || {}, isNew);
  if (section === 'users' && record) {
    values.email.value = record.email || '';
    values.nombre.value = record.user_metadata?.refuges_given_name || '';
    values.apellido.value = record.user_metadata?.refuges_family_name || '';
    values.nacimiento.value = record.user_metadata?.refuges_birth_date || '';
    values.departamento.value = record.user_metadata?.refuges_department || '';
    values.suspendido.checked = Boolean(record.banned_until);
  }
  dialog.showModal();
  values.email?.focus();
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    data.suspendido = Boolean(values.suspendido?.checked);
    if (values.latitud) {
      data.latitud = Number(data.latitud);
      data.longitud = Number(data.longitud);
    }
    if (values.decibeles_dba) data.decibeles_dba = Number(data.decibeles_dba);
    if (values.observado_en) data.observado_en = new Date(data.observado_en).toISOString();
    document.querySelector('#editor-save').disabled = true;
    try {
      await onSave(data);
      dialog.close();
    } catch (error) {
      const status = document.querySelector('#editor-status');
      status.textContent = error.message;
      status.classList.add('error');
    } finally {
      document.querySelector('#editor-save').disabled = false;
    }
  };
}

document.querySelector('#admin-search').addEventListener('input', render);
document.querySelector('#admin-create').addEventListener('click', () => state.create(state.section));
document.querySelectorAll('.admin-tab').forEach((tab) => tab.addEventListener('click', () => {
  state.section = tab.dataset.section;
  document.querySelector('#admin-search').value = '';
  render();
}));
document.querySelector('#editor-close').addEventListener('click', () => dialog.close());
document.querySelector('#editor-cancel').addEventListener('click', () => dialog.close());

export const vistaAdmin = {
  preparar(acciones) { Object.assign(state, acciones); },
  abrirEditor(section, record, onSave) { openEditor(section, record, onSave); },
  identidad(email) { document.querySelector('#admin-identity').textContent = email || ''; },
  mostrar(visible) { document.querySelector('#admin-workspace').hidden = !visible; },
  render(records) { state.records = records; render(); },
  estado(message, error = false) {
    const element = document.querySelector('#admin-status');
    element.textContent = message;
    element.classList.toggle('error', error);
  },
  estadoLista(message, error = false) {
    const element = document.querySelector('#admin-list-status');
    element.textContent = message;
    element.classList.toggle('error', error);
  },
};
