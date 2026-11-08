import { createClient } from '@supabase/supabase-js';
export const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ? createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) : null;
export async function memberRequest(path, options = {}) {
  const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (data.session) headers.set('Authorization', `Bearer ${data.session.access_token}`);
  const response = await fetch('/api' + path, { ...options, headers });
  const body = await response.json().catch(() => ({ error: 'سرور سے رابطہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔' }));
  if (!response.ok) throw new Error(body.error || 'درخواست مکمل نہیں ہو سکی۔');
  return body;
}
