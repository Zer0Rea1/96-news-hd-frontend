import { createClient } from "@supabase/supabase-js";
import type { Reporter } from "./domain";
export const configured = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
export const supabase = configured
  ? createClient(
      import.meta.env.VITE_SUPABASE_URL!,
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY!,
    )
  : null;

const NFC_TOKEN_KEY = "admin_nfc_token";
const nfcRequiredListeners = new Set<() => void>();

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getNfcToken(): string {
  try {
    return (typeof window !== "undefined" ? window.sessionStorage?.getItem(NFC_TOKEN_KEY) : null) || "";
  } catch {
    return "";
  }
}

export function setNfcToken(token: string) {
  try {
    if (typeof window !== "undefined") window.sessionStorage?.setItem(NFC_TOKEN_KEY, token);
  } catch { /* Ignore restricted sessionStorage environments. */ }
}

export function clearNfcToken() {
  try {
    if (typeof window !== "undefined") window.sessionStorage?.removeItem(NFC_TOKEN_KEY);
  } catch { /* Ignore restricted sessionStorage environments. */ }
}

export function subscribeNfcRequired(listener: () => void): () => void {
  nfcRequiredListeners.add(listener);
  return () => {
    nfcRequiredListeners.delete(listener);
  };
}

export const onNfcRequired = subscribeNfcRequired;

export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { data } = supabase
    ? await supabase.auth.getSession()
    : { data: { session: null } };
  const headers = new Headers(options.headers);
  if (data.session)
    headers.set("Authorization", `Bearer ${data.session.access_token}`);
  const nfcToken = getNfcToken();
  if (nfcToken && !headers.has("X-Admin-Nfc"))
    headers.set("X-Admin-Nfc", nfcToken);
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  const response = await fetch(`/api${path}`, { ...options, headers });
  if (response.status === 401) {
    const hadNfcToken = Boolean(getNfcToken());
    clearNfcToken();
    if (supabase && data.session)
      await supabase.auth.signOut({ scope: "local" });
    if (hadNfcToken) {
      for (const listener of nfcRequiredListeners) listener();
    }
  }
  if (response.status === 204) return undefined as T;
  const body = await response
    .json()
    .catch(() => ({ error: "The server could not be reached." }));
  if (!response.ok)
    throw new ApiError(
      body.error || "Something went wrong. Please try again.",
      response.status,
      typeof body.code === "string" ? body.code : undefined,
    );
  return body;
}
// shortcut: filtering is local; query filters and counts in Postgres for thousands of reporters.
export async function loadReporters(signal?: AbortSignal) {
  const rows: Reporter[] = [];
  let page = 1;
  while (true) {
    const data = await request<{ reporters: Reporter[]; total: number }>(
      `/admin/reporters?page=${page}`, { signal },
    );
    rows.push(...data.reporters);
    if (rows.length >= data.total || !data.reporters.length) return rows;
    page++;
  }
}
