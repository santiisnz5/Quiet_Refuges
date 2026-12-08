import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.2';

const url = Deno.env.get('SUPABASE_URL')!;
const publicKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const secretKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const categories = ['parque', 'plaza', 'biblioteca', 'cafeteria'];
const departments = ['Beni', 'Chuquisaca', 'Cochabamba', 'La Paz', 'Oruro', 'Pando', 'Potosí', 'Santa Cruz', 'Tarija'];

type Payload = {
  action?: string;
  id?: string;
  email?: string;
  nombre?: string;
  apellido?: string;
  nacimiento?: string;
  departamento?: string;
  suspendido?: boolean;
  lugar_id?: string;
  nombre_lugar?: string;
  categoria?: string;
  latitud?: number;
  longitud?: number;
  direccion?: string;
  horario?: string;
  descripcion?: string;
  foto_path?: string;
  decibeles_dba?: number;
  comentario?: string;
  observado_en?: string;
};

class RequestError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function assertText(value: unknown, field: string, min: number, max: number): string {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new RequestError(`Check the ${field} field.`);
  }
  return value.trim();
}

function assertNumber(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new RequestError(`Check the ${field} field.`);
  }
  return value;
}

function assertBirthDate(value: unknown): string {
  const date = assertText(value, 'date of birth', 10, 10);
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)
    || !Number.isFinite(parsed.getTime())
    || parsed.toISOString().slice(0, 10) !== date
    || parsed.getTime() >= Date.now()) {
    throw new RequestError('Choose a valid date of birth in the past.');
  }
  return date;
}

function assertDepartment(value: unknown): string {
  if (typeof value !== 'string' || !departments.includes(value)) {
    throw new RequestError('Choose a valid department.');
  }
  return value;
}

function failIfError(error: { message: string } | null): void {
  if (error) throw new RequestError(error.message, 400);
}

async function listAllUsers(admin: SupabaseClient) {
  const users = [];
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    failIfError(error);
    users.push(...data.users);
    if (data.users.length < 1000) return users;
  }
  throw new RequestError('The user list exceeds the supported size.', 413);
}

async function listRecords(admin: SupabaseClient, table: string) {
  const records = [];
  for (let offset = 0; offset < 100000; offset += 1000) {
    const { data, error } = await admin.from(table).select('*')
      .order('created_at', { ascending: false }).range(offset, offset + 999);
    failIfError(error);
    records.push(...data);
    if (data.length < 1000) return records;
  }
  throw new RequestError('The record list exceeds the supported size.', 413);
}

async function listEverything(admin: SupabaseClient) {
  const [users, places, reports] = await Promise.all([
    listAllUsers(admin),
    listRecords(admin, 'lugares'),
    listRecords(admin, 'reportes'),
  ]);
  const placesById = new Map(places.map((place) => [place.id, place.nombre]));
  for (const report of reports) report.lugar = { nombre: placesById.get(report.lugar_id) || 'Unknown place' };
  const adminIds = new Set(await roles(admin, users.map(({ id }) => id)));
  return {
    users: users.map(({ id, email, created_at, last_sign_in_at, banned_until, user_metadata }) => ({
      id, email, created_at, last_sign_in_at, banned_until, user_metadata, is_admin: adminIds.has(id),
    })),
    places,
    reports,
  };
}

async function roles(admin: SupabaseClient, ids: string[]) {
  if (!ids.length) return [];
  const { data, error } = await admin.from('admin_users').select('user_id').in('user_id', ids);
  failIfError(error);
  return data.map(({ user_id }) => user_id);
}

async function handleRequest(admin: SupabaseClient, actorId: string, payload: Payload) {
  const action = payload.action;
  if (action === 'list') return listEverything(admin);

  if (action === 'create_user') {
    const email = assertText(payload.email, 'email', 3, 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RequestError('Enter a valid email address.');
    const nombre = assertText(payload.nombre, 'first name', 1, 60);
    const apellido = assertText(payload.apellido, 'last name', 1, 60);
    const nacimiento = assertBirthDate(payload.nacimiento);
    const departamento = assertDepartment(payload.departamento);
    const redirectTo = 'https://santiisnz5.github.io/Quiet_Refuges/account/';
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo,
      data: {
        refuges_given_name: nombre,
        refuges_family_name: apellido,
        refuges_name: `${nombre} ${apellido}`,
        refuges_birth_date: nacimiento,
        refuges_department: departamento,
      },
    });
    failIfError(error);
    return { id: data.user.id };
  }

  if (action === 'update_user' || action === 'delete_user') {
    const id = assertText(payload.id, 'user', 36, 36);
    if (!uuidPattern.test(id)) throw new RequestError('Invalid user identifier.');
    const protectedUsers = await roles(admin, [id]);
    if (protectedUsers.length) throw new RequestError('Administrator accounts can only be managed through the protected setup process.', 403);

    if (action === 'delete_user') {
      if (id === actorId) throw new RequestError('Sign in with another administrator account before deleting this account.', 403);
      const { error } = await admin.auth.admin.deleteUser(id);
      failIfError(error);
      return { id };
    }

    const { data: existing, error: readError } = await admin.auth.admin.getUserById(id);
    failIfError(readError);
    if (!existing.user) throw new RequestError('User not found.', 404);
    const nombre = assertText(payload.nombre, 'first name', 1, 60);
    const apellido = assertText(payload.apellido, 'last name', 1, 60);
    const nacimiento = payload.nacimiento
      ? assertBirthDate(payload.nacimiento)
      : existing.user.user_metadata?.refuges_birth_date ?? null;
    const departamento = payload.departamento
      ? assertDepartment(payload.departamento)
      : existing.user.user_metadata?.refuges_department ?? null;
    const userMetadata = {
      ...existing.user.user_metadata,
      refuges_given_name: nombre,
      refuges_family_name: apellido,
      refuges_name: `${nombre} ${apellido}`,
      refuges_birth_date: nacimiento,
      refuges_department: departamento,
    };
    const changes = { user_metadata: userMetadata, ban_duration: payload.suspendido ? '876000h' : 'none' };
    const { error } = await admin.auth.admin.updateUserById(id, changes);
    failIfError(error);
    return { id };
  }

  if (action === 'save_place') {
    const nombre = assertText(payload.nombre_lugar, 'place name', 1, 120);
    if (!categories.includes(payload.categoria ?? '')) throw new RequestError('Choose a valid place category.');
    const latitud = assertNumber(payload.latitud, 'latitude', -90, 90);
    const longitud = assertNumber(payload.longitud, 'longitude', -180, 180);
    const horario = ['biblioteca', 'cafeteria'].includes(payload.categoria!)
      ? (payload.horario ? assertText(payload.horario, 'opening hours', 1, 240) : null)
      : null;
    const data = {
      nombre,
      categoria: payload.categoria,
      latitud,
      longitud,
      direccion: payload.direccion ? assertText(payload.direccion, 'address', 1, 240) : null,
      horario,
      descripcion: payload.descripcion ? assertText(payload.descripcion, 'description', 1, 1200) : null,
      foto_path: payload.foto_path ? assertText(payload.foto_path, 'photo path', 1, 500) : null,
    };
    if (payload.id) {
      if (!uuidPattern.test(payload.id)) throw new RequestError('Invalid place identifier.');
      const { error } = await admin.from('lugares').update(data).eq('id', payload.id);
      failIfError(error);
      return { id: payload.id };
    }
    const { data: created, error } = await admin.from('lugares').insert({ ...data, created_by: actorId }).select('id').single();
    failIfError(error);
    return { id: created.id };
  }

  if (action === 'archive_place' || action === 'restore_place') {
    const id = assertText(payload.id, 'place', 36, 36);
    if (!uuidPattern.test(id)) throw new RequestError('Invalid place identifier.');
    const eliminado_en = action === 'archive_place' ? new Date().toISOString() : null;
    const { error } = await admin.from('lugares').update({ eliminado_en }).eq('id', id);
    failIfError(error);
    return { id };
  }

  if (action === 'save_report') {
    const lugar_id = assertText(payload.lugar_id, 'place', 36, 36);
    if (!uuidPattern.test(lugar_id)) throw new RequestError('Invalid place identifier.');
    const { data: place, error: placeError } = await admin.from('lugares')
      .select('id').eq('id', lugar_id).is('eliminado_en', null).maybeSingle();
    failIfError(placeError);
    if (!place) throw new RequestError('Choose an active place for the report.', 404);
    const decibeles_dba = assertNumber(payload.decibeles_dba, 'dBA level', 0, 200);
    const comentario = typeof payload.comentario === 'string' ? payload.comentario.trim() : '';
    if (comentario.length > 1000) throw new RequestError('Comments can have up to 1,000 characters.');
    const observado_en = assertText(payload.observado_en, 'report date', 10, 40);
    if (!Number.isFinite(Date.parse(observado_en))) throw new RequestError('Choose a valid report date.');
    const data = { lugar_id, decibeles_dba, comentario: comentario || null, observado_en: new Date(observado_en).toISOString() };
    if (payload.id) {
      if (!uuidPattern.test(payload.id)) throw new RequestError('Invalid report identifier.');
      const { error } = await admin.from('reportes').update(data).eq('id', payload.id);
      failIfError(error);
      return { id: payload.id };
    }
    const { data: created, error } = await admin.from('reportes').insert({ ...data, created_by: actorId }).select('id').single();
    failIfError(error);
    return { id: created.id };
  }

  if (action === 'delete_report') {
    const id = assertText(payload.id, 'report', 36, 36);
    if (!uuidPattern.test(id)) throw new RequestError('Invalid report identifier.');
    const { error } = await admin.from('reportes').delete().eq('id', id);
    failIfError(error);
    return { id };
  }

  throw new RequestError('Unknown administrator action.');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed.' }, { status: 405, headers });

  try {
    const authorization = request.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) throw new RequestError('Sign in to continue.', 401);
    const userClient = createClient(url, publicKey, {
      global: { headers: { Authorization: authorization } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) throw new RequestError('Your session has expired. Sign in again.', 401);
    const { data: isAdmin, error: roleError } = await userClient.rpc('es_administrador');
    if (roleError) throw new RequestError('Administrator access is not configured yet.', 503);
    if (!isAdmin) throw new RequestError('This account does not have administrator access.', 403);

    const payload = await request.json() as Payload;
    const admin = createClient(url, secretKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const data = await handleRequest(admin, userData.user.id, payload);
    return Response.json({ data }, { headers });
  } catch (error) {
    const status = error instanceof RequestError ? error.status : 500;
    const message = status === 500 ? 'The administrator request could not be completed.' : (error as Error).message;
    if (status === 500) console.error(error);
    return Response.json({ error: message }, { status, headers });
  }
});
