import { http } from './client';

/** /api/courses (SSS-3) */
export const coursesApi = {
  list: () => http.get('/courses').then((r) => r.data.courses),
  create: (course) => http.post('/courses', course).then((r) => r.data.course),
  update: (id, changes) => http.patch(`/courses/${id}`, changes).then((r) => r.data.course),
  remove: (id) => http.delete(`/courses/${id}`),
};
