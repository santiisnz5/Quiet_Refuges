export async function llamarAdmin(cliente, action, fields = {}) {
  const { data, error } = await cliente.functions.invoke('admin-api', { body: { action, ...fields } });
  if (error) {
    let message = error.name === 'FunctionsFetchError'
      ? 'Could not reach the admin API. Check your connection and reload.'
      : error.message;
    try {
      const detail = await error.context?.json();
      if (detail?.error) message = detail.error;
    } catch {
      // Keep the SDK message when the function response isn't JSON.
    }
    throw new Error(message || 'The request could not be completed.');
  }
  if (data?.error) throw new Error(data.error);
  if (!data?.data) throw new Error('The admin API returned an empty response.');
  return data.data;
}

export function esAdministrador(cliente) {
  return cliente.rpc('es_administrador');
}
