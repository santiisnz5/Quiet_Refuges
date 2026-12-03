const tamanoPagina = 20;

export async function consultarReportesPropios(cliente, usuarioId, desde) {
  const { data, error } = await cliente.from('reportes')
    .select('*, lugar:lugares(id, nombre, direccion, latitud, longitud)')
    .eq('created_by', usuarioId)
    .order('observado_en', { ascending: false })
    .order('id', { ascending: false })
    .range(desde, desde + tamanoPagina);

  if (error) throw new Error('Could not load your reports.');
  return { items: data.slice(0, tamanoPagina), quedan: data.length > tamanoPagina };
}

export async function consultarReportes(cliente, lugarId, desde) {
  const { data, error } = await cliente.from('reportes')
    .select()
    .eq('lugar_id', lugarId)
    .order('observado_en', { ascending: false })
    .order('id', { ascending: false })
    .range(desde, desde + tamanoPagina);

  if (error) throw new Error('Could not load reports.');
  const reportes = data.slice(0, tamanoPagina);
  let validacionesNoDisponibles = false;
  if (reportes[0]?.revision) {
    try {
      const resumen = await consultarValidaciones(cliente, reportes.map(({ id }) => id));
      for (const reporte of reportes) {
        const validacion = resumen.get(reporte.id);
        if (validacion?.revision === reporte.revision) reporte.validacion = validacion;
      }
    } catch {
      validacionesNoDisponibles = true;
    }
  }
  return { reportes, quedan: data.length > tamanoPagina, validacionesNoDisponibles };
}

export async function consultarValidaciones(cliente, ids) {
  const { data, error } = await cliente.rpc('resumen_validaciones', { p_reportes: ids });
  if (error) throw new Error('Could not load community confirmations.');
  return new Map(data.map((resumen) => [resumen.reporte_id, resumen]));
}

export async function validarReporte(cliente, reporte) {
  const { error } = await cliente.rpc('validar_reporte', {
    p_reporte: reporte.id,
    p_revision: reporte.validacion.revision,
    p_confirmado: !reporte.validacion.confirmado,
  });
  if (error?.code === 'P0002') throw new Error('This report has changed. Reopen it to see the latest version.');
  if (error) throw new Error('Could not update your confirmation. Try again.');
}

export async function guardarReporte(cliente, lugarId, reporteId, datos) {
  const tabla = cliente.from('reportes');
  const escritura = reporteId
    ? tabla.update(datos).eq('id', reporteId).eq('lugar_id', lugarId)
    : tabla.insert({ ...datos, lugar_id: lugarId });
  const { data, error } = await escritura.select('id').maybeSingle();
  if (Object.hasOwn(datos, 'comentario') && ['PGRST204', '42703'].includes(error?.code)) {
    throw new Error('Comments require the latest database update.');
  }
  if (error || !data) throw new Error('Could not save the report. Check that the place is still available.');
}

export async function borrarReporte(cliente, lugarId, reporteId) {
  const { data, error } = await cliente.from('reportes').delete()
    .eq('id', reporteId).eq('lugar_id', lugarId).select('id').maybeSingle();
  if (error || !data) throw new Error('Could not delete the report.');
}
