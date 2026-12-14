import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Cloud sync is available only when the build has Supabase credentials. */
export const enabled = !!(url && key);
export const supabase = enabled ? createClient(url, key) : null;

export const TABLE = 'salud_records';
export const BUCKET = 'salud-archivos';
