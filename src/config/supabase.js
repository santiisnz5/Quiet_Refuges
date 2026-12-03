import { createClient } from '@supabase/supabase-js';

export function crearClienteSupabase() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !clave) {
    return null;
  }

  if (!clave.startsWith('sb_publishable_')) {
    throw new Error('Use the Supabase publishable key.');
  }

  return createClient(url, clave);
}
