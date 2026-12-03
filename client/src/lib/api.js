/**
 * Data access for the whole app. There is no backend for now: requests are answered in the browser
 * by ./local/server.js (content in localStorage, uploaded files in IndexedDB).
 */
import { handle } from './local/server.js';
import { resolveRefs, unresolveRefs } from './local/files.js';
import { ApiError } from './local/util.js';

export { ApiError };

const TOKEN_KEY = 'cms_token';

export const auth = {
  get token() { return localStorage.getItem(TOKEN_KEY); },
  set(token) { token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY); },
};

function abortError() {
  const e = new Error('Aborted'); e.name = 'AbortError'; return e;
}

async function call(method, path, opts) {
  try {
    return resolveRefs(await handle(method, path, { ...opts, token: auth.token }));
  } catch (err) {
    const e = err instanceof ApiError ? err : new ApiError(err?.message || 'Something went wrong', 500);
    if (e.status === 401 && path.startsWith('/admin')) window.dispatchEvent(new Event('cms:unauthorized'));
    throw e;
  }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  if (signal?.aborted) throw abortError();
  const data = await call(method, path, { body: body === undefined ? undefined : unresolveRefs(body) });
  if (signal?.aborted) throw abortError();
  if (method !== 'GET') window.dispatchEvent(new Event('cms:saved'));
  return data;
}

/** File upload (same signature as before; files are processed and stored in the browser). */
export async function uploadFiles(path, files, { onProgress } = {}) {
  onProgress?.(0.1);
  const data = await call('POST', path, { files: Array.from(files) });
  onProgress?.(1);
  window.dispatchEvent(new Event('cms:saved'));
  return data;
}
