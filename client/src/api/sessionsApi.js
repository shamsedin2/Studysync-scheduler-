import { http } from './client';

/** /api/sessions (SSS-8) */
export const sessionsApi = {
  /** @param {{ from?: string, to?: string, taskId?: string }} filters ISO dates */
  list: (filters = {}) => http.get('/sessions', { params: filters }).then((r) => r.data.sessions),
  /** @param {{ taskId?: string|null, minutes: number, startedAt?: string }} session */
  create: (session) => http.post('/sessions', session).then((r) => r.data.session),
};
