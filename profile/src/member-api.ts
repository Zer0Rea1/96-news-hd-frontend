import { createClient } from "@supabase/supabase-js";
export const supabase = import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) : null;
export async function memberRequest<T>(path: string): Promise<T> {
  const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
  const response = await fetch(`/api/member${path}`, { headers: data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {} });
  const body = await response.json().catch(() => ({ error: "The server could not be reached." }));
  if (!response.ok) throw new Error(body.error || "Please try again.");
  return body;
}
