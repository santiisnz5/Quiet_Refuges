import { quitarFoto, subirFoto, validarFoto } from './fotos.js';

const categorias = {
  parque: 'Park',
  cafeteria: 'Café',
  biblioteca: 'Library',
  plaza: 'Public square',
};

const niveles = { bajo: 'Low noise', medio: 'Moderate noise', alto: 'High noise' };
const decibelesIniciales = 39;
const formato = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const nombresDeEjemplo = {
  '00000000-0000-4000-8000-000000000001': ['Biblioteca de ejemplo', 'Sample Library'],
  '00000000-0000-4000-8000-000000000002': ['Parque de ejemplo', 'Sample Park'],
  '00000000-0000-4000-8000-000000000003': ['Plaza de ejemplo', 'Sample Square'],
  '00000000-0000-4000-8000-000000000004': ['Cafetería de ejemplo', 'Sample Café'],
};

export function admiteHorario(categoria) {
  return categoria === 'biblioteca' || categoria === 'cafeteria';
}

export function nombreLugar(lugar) {
  const ejemplo = nombresDeEjemplo[lugar.id];
  return ejemplo?.[0] === lugar.nombre ? ejemplo[1] : lugar.nombre;
}

function consultaLugares(cliente, enlace = '') {
  return cliente.from('lugares')
    .select(`id, nombre, categoria, latitud, longitud, direccion, horario, descripcion, foto_path, created_by,
      reportes(count), mediciones:reportes(decibeles_dba)${enlace}`)
    .not('mediciones.decibeles_dba', 'is', null)
    .order('observado_en', { referencedTable: 'mediciones', ascending: false })
    .order('id', { referencedTable: 'mediciones', ascending: false })
    .limit(10, { referencedTable: 'mediciones' })
    .order('nombre');
}

export async function consultarLugares(cliente) {
  const { data, error } = await consultaLugares(cliente);
  if (error) {
    throw error;
  }

  return data.map(resumirLugar);
}

export async function consultarLugaresGuardados(cliente, usuarioId, desde) {
  const tamanoPagina = 20;
  const { data, error } = await consultaLugares(cliente, ', favoritos!inner(usuario_id)')
    .eq('favoritos.usuario_id', usuarioId)
    .order('id')
    .range(desde, desde + tamanoPagina);

  if (error) throw error;
  return { items: data.slice(0, tamanoPagina).map(resumirLugar), quedan: data.length > tamanoPagina };
}

function resumirLugar(lugar) {
  const mediciones = lugar.mediciones;
  const db = mediciones.length
    ? mediciones.reduce((suma, reporte) => suma + Number(reporte.decibeles_dba), 0) / mediciones.length
    : decibelesIniciales;
  const ruido = db < 50 ? 'bajo' : db < 65 ? 'medio' : 'alto';
  const etiquetaRuido = mediciones.length ? niveles[ruido] : 'Initial value';
  const cantidad = lugar.reportes[0]?.count ?? 0;
  return {
    ...lugar,
    nombre: nombreLugar(lugar),
    ruido,
    decibelesMostrados: db,
    ruidoResumen: `${etiquetaRuido} · ${formato.format(db)} dBA`,
    categoriaNombre: categorias[lugar.categoria],
    resumenReportes: cantidad === 1 ? '1 report' : `${cantidad} reports`,
  };
}

export async function guardarLugar(cliente, usuario, lugar, datos, foto, borrarFoto) {
  if (!datos.nombre) throw new Error('Enter a name for the place.');
  validarFoto(foto);

  const rutaAnterior = lugar?.foto_path ?? null;
  const rutaNueva = foto ? await subirFoto(cliente, usuario.id, foto) : null;
  const cambiaFoto = Boolean(rutaNueva || borrarFoto);
  if (cambiaFoto) datos.foto_path = rutaNueva;

  const tabla = cliente.from('lugares');
  let escritura = lugar ? tabla.update(datos).eq('id', lugar.id) : tabla.insert(datos);
  if (lugar && cambiaFoto) {
    escritura = rutaAnterior ? escritura.eq('foto_path', rutaAnterior) : escritura.is('foto_path', null);
  }
  const { data, error, status } = await escritura.select('id').maybeSingle();

  if (error || !data) {
    if (!error || (status >= 400 && status < 500)) await quitarFoto(cliente, rutaNueva);
    throw new Error('Could not save the place. Reload the page if it was changed in another session.');
  }

  if (cambiaFoto) await quitarFoto(cliente, rutaAnterior);
  return data.id;
}

export async function retirarLugar(cliente, id) {
  const { data, error } = await cliente.rpc('retirar_lugar', { lugar_id: id });
  if (error) throw new Error('Could not remove the place.');
  await quitarFoto(cliente, data);
}

