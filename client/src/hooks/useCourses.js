import { useCallback, useEffect, useState } from 'react';
import { coursesApi } from '../api/coursesApi';

/**
 * Loads the user's courses and exposes CRUD actions that keep local state in
 * sync with the server. Components get { courses, loading, error } and never
 * call the API directly — the hook is the frontend's data-access layer.
 */
export function useCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCourses(await coursesApi.list());
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const sortByName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name));

  const createCourse = useCallback(async (data) => {
    const course = await coursesApi.create(data);
    setCourses((list) => sortByName([...list, course]));
    return course;
  }, []);

  const updateCourse = useCallback(async (id, changes) => {
    const course = await coursesApi.update(id, changes);
    setCourses((list) => sortByName(list.map((c) => (c.id === id ? course : c))));
    return course;
  }, []);

  const deleteCourse = useCallback(async (id) => {
    await coursesApi.remove(id);
    setCourses((list) => list.filter((c) => c.id !== id));
  }, []);

  return { courses, loading, error, reload, createCourse, updateCourse, deleteCourse };
}
