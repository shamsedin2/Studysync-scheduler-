import { http } from './client';
import { dayContext } from '../utils/dates';

/** /api/stats (SSS-10) */
export const statsApi = {
  get: ({ days = 14 } = {}) =>
    http.get('/stats', { params: { ...dayContext(), days } }).then((r) => r.data.stats),
};
