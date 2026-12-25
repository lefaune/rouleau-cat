/** Calls to the PHP API (public/api). Failures are ApiError with a French message ready to show. */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status; // 0: the server could not be reached
  }
}

export async function api(name, body, { keepalive = false } = {}) {
  let res;
  let data = null;
  try {
    res = await fetch(new URL(`api/${name}.php`, document.baseURI), {
      method: body ? 'POST' : 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json', 'X-Miaouleau': '1' } : {},
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
      keepalive,
    });
    data = await res.json();
  } catch {
    throw new ApiError(res && !res.ok ? res.status : 0, 'Le serveur ne répond pas correctement.');
  }
  if (!res.ok) throw new ApiError(res.status, data?.error?.message ?? `Erreur ${res.status}.`);
  return data;
}
