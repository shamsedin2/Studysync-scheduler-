import { http } from './client';

/** /api/tasks (SSS-4) */
export const tasksApi = {
  /** @param {{ courseId?: string, status?: 'all' | 'open' | 'completed' }} filters */
  list: (filters = {}) => {
    const params = {};
    if (filters.courseId) params.courseId = filters.courseId;
    if (filters.status && filters.status !== 'all') params.status = filters.status;
    return http.get('/tasks', { params }).then((r) => r.data.tasks);
  },
  create: (task) => http.post('/tasks', task).then((r) => r.data.task),
  update: (id, changes) => http.patch(`/tasks/${id}`, changes).then((r) => r.data.task),
  setCompleted: (id, completed) =>
    http.patch(`/tasks/${id}/complete`, { completed }).then((r) => r.data.task),
  remove: (id) => http.delete(`/tasks/${id}`),
};
