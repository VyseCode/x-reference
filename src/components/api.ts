export interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  meta?: { nextCursor?: string | null; unreadCount?: number };
  error?: { code: string; message: string; details?: unknown };
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<{ data: T; meta?: ApiEnvelope<T>["meta"]; status: number }> {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const body = (await res.json().catch(() => ({ ok: false, error: { code: "bad_response", message: "Unexpected response" } }))) as ApiEnvelope<T>;
  if (!body.ok) {
    const err = new Error(body.error?.message ?? `Request failed (${res.status})`) as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = body.error?.code;
    throw err;
  }
  return { data: body.data as T, meta: body.meta, status: res.status };
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: "DELETE" }),
};
