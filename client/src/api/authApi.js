import { http } from './client';

/** Thin wrappers around /api/auth — the UI never builds URLs itself. */
export const authApi = {
  register: (payload) => http.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => http.post('/auth/login', payload).then((r) => r.data),
  me: () => http.get('/auth/me').then((r) => r.data.user),
};
