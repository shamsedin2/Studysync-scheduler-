import { http } from './client';
import { dayContext } from '../utils/dates';

/** /api/plan (SSS-5). Sends the browser's local date + offset so "today" is the student's today. */
export const planApi = {
  /** @param {{ days?: number, strategy?: string }} options */
  get: ({ days = 7, strategy } = {}) =>
    http
      .get('/plan', { params: { ...dayContext(), days, ...(strategy ? { strategy } : {}) } })
      .then((r) => r.data.plan),
  strategies: () => http.get('/plan/strategies').then((r) => r.data.strategies),
};
