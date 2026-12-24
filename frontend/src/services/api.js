import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '');

// The access token lives only in memory (never localStorage) to limit XSS exposure.
let accessToken = null;
let onAuthFailure = () => {};
let refreshPromise = null;

export const setAccessToken = (t) => { accessToken = t; };

/**
 * Free hosting (Render) puts the API to sleep when idle; the first request then hangs or fails with
 * no response / a gateway error while it starts (up to about a minute). Those errors mean "waking up",
 * not "your request was wrong".
 */
export function isServerWakingError(error) {
  // The user's own device is offline: that is a connection problem, not a sleeping server.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (error?.response) return [502, 503, 504].includes(error.response.status);
  return ['ECONNABORTED', 'ERR_NETWORK', 'ETIMEDOUT'].includes(error?.code) || error?.message === 'Network Error';
}

// Tiny observable for the server status: 'ok' | 'waking'. The ServerWakeBanner and AuthProvider subscribe.
let serverStatus = 'ok';
const statusListeners = new Set();
export const getServerStatus = () => serverStatus;
export function subscribeServerStatus(fn) {
  statusListeners.add(fn);
  return () => statusListeners.delete(fn);
}
export function reportServerStatus(status) {
  if (status === serverStatus) return;
  serverStatus = status;
  statusListeners.forEach((fn) => fn(status));
}
const noteError = (error) => { if (isServerWakingError(error)) reportServerStatus('waking'); };

/** Pings /health; marks the server ok or still waking. */
export async function checkServerHealth() {
  try {
    await axios.get(`${API_URL}/health`, { timeout: 15000 });
    reportServerStatus('ok');
    return true;
  } catch {
    reportServerStatus('waking');
    return false;
  }
}
export const getAccessToken = () => accessToken;
export const setAuthFailureHandler = (fn) => { onAuthFailure = fn; };

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // send the HttpOnly refresh cookie to /auth endpoints
  timeout: 30000,
  headers: { 'X-Requested-With': 'XMLHttpRequest' }, // CSRF defence header required by the API
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

/** Single-flight refresh: concurrent 401s share one refresh request. */
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_URL}/auth/refresh`, null, { withCredentials: true, headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then((res) => {
        setAccessToken(res.data.data.accessToken);
        return res.data.data;
      })
      .catch((error) => { noteError(error); throw error; })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    noteError(error);
    const original = error.config;
    const status = error.response?.status;
    const isAuthCall = original?.url?.startsWith('/auth/');
    if (status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        await refreshSession();
        return api(original);
      } catch {
        setAccessToken(null);
        onAuthFailure();
      }
    }
    return Promise.reject(error);
  },
);

/** Normalises any API/network error into { message, errors, status }. */
export function parseError(error) {
  if (isServerWakingError(error) && !error?.response?.data?.message) {
    return { message: 'The server is waking up (free hosting sleeps when idle). Please wait a moment and try again.', errors: [], status: error?.response?.status || 0, waking: true };
  }
  if (error?.response?.data) {
    const { message, errors } = error.response.data;
    return { message: message || 'Request failed', errors: errors || [], status: error.response.status };
  }
  if (error?.code === 'ECONNABORTED') return { message: 'The request timed out. Please try again.', errors: [], status: 0 };
  return { message: error?.message === 'Network Error' ? 'Cannot reach the server. Check your connection.' : error?.message || 'Unexpected error', errors: [], status: 0 };
}

/** Strips empty values so they are not sent as query params. */
export function cleanParams(params = {}) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
}

/** Downloads a CSV (or any file) from an authenticated endpoint. */
export async function downloadFile(url, params, fallbackName = 'export.csv') {
  const res = await api.get(url, { params: cleanParams({ ...params, format: 'csv' }), responseType: 'blob' });
  const disposition = res.headers['content-disposition'] || '';
  const name = /filename="?([^"]+)"?/.exec(disposition)?.[1] || fallbackName;
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}
