export async function consultarFavoritos(cliente, usuarioId) {
  const { data, error } = await cliente.from('favoritos').select('lugar_id').eq('usuario_id', usuarioId);
  if (error) throw new Error('Could not load saved places. Try again.');
  return new Set(data.map(({ lugar_id }) => lugar_id));
}

export async function guardarFavorito(cliente, usuarioId, lugarId, guardar) {
  const tabla = cliente.from('favoritos');
  const { error } = await (guardar
    ? tabla.upsert({ lugar_id: lugarId }, { onConflict: 'usuario_id,lugar_id', ignoreDuplicates: true, defaultToNull: false })
    : tabla.delete().eq('usuario_id', usuarioId).eq('lugar_id', lugarId));
  if (error) throw new Error('Could not update saved places. Try again.');
}
