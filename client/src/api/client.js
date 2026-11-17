import axios from 'axios';

/**
 * Single Axios instance for the whole app.
 *
 * - Attaches the JWT to every request (Authorization: Bearer …)
 * - Normalises every failure into an ApiError with a readable message and
 *   optional field-level `details`, so components never parse raw responses.
 * - Notifies the auth layer when the server says the session is invalid (401).
 */
export const TOKEN_KEY = 'studysync.token';

export class ApiError extends Error {
  constructor(message, { status = 0, details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const baseURL = `${import.meta.env.VITE_API_URL || ''}/api`;

export const http = axios.create({ baseURL, timeout: 20000 });

let unauthorizedHandler = null;
/** AuthContext registers a callback here so a 401 logs the user out. */
export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function toApiError(error) {
  if (error instanceof ApiError) return error;

  if (error.response) {
    const { status, data } = error.response;
    // A 5xx without our JSON error body comes from a proxy or gateway (Render
    // restarting, the Vite dev proxy with the API stopped), not from the API.
    if (status >= 500 && !data?.error) {
      return new ApiError('The server is unavailable right now. Try again in a minute.', { status });
    }
    const base = data?.error?.message || `Request failed (${status})`;
    // Server errors carry a request id that matches the API log line; showing
    // it lets a user report a problem we can actually find (docs/DEBUGGING.md).
    const requestId = data?.error?.requestId;
    const message = requestId ? `${base} (ref ${requestId})` : base;
    return new ApiError(message, { status, details: data?.error?.details || null });
  }

  if (error.code === 'ECONNABORTED') {
    return new ApiError('The server took too long to respond. It may be waking up — try again.');
  }
  return new ApiError('Cannot reach the server. Check your connection and try again.');
}

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = toApiError(error);
    const isAuthCall = error.config?.url?.startsWith('/auth/login') ||
      error.config?.url?.startsWith('/auth/register');
    if (apiError.status === 401 && !isAuthCall && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(apiError);
  }
);
