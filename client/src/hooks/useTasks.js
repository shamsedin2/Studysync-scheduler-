import { useCallback, useEffect, useState } from 'react';
import { tasksApi } from '../api/tasksApi';
import { compareTasks } from '../utils/tasks';

/**
 * Loads tasks for the given filters and exposes CRUD actions.
 * After a change, tasks that no longer match the active filter (e.g. a task
 * completed while viewing "Open") drop out of the list, and the list stays in
 * due-date order (SSS-4).
 */
export function useTasks({ courseId = '', status = 'all' } = {}) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTasks(await tasksApi.list({ courseId, status }));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [courseId, status]);

  useEffect(() => {
    reload();
  }, [reload]);

  const matchesFilter = useCallback(
    (task) =>
      (!courseId || task.courseId === courseId) &&
      (status === 'all' || (status === 'open' ? !task.completed : task.completed)),
    [courseId, status]
  );

  const upsert = useCallback(
    (task) =>
      setTasks((list) => {
        const without = list.filter((t) => t.id !== task.id);
        return matchesFilter(task) ? [...without, task].sort(compareTasks) : without;
      }),
    [matchesFilter]
  );

  const createTask = useCallback(
    async (data) => {
      const task = await tasksApi.create(data);
      upsert(task);
      return task;
    },
    [upsert]
  );

  const updateTask = useCallback(
    async (id, changes) => {
      const task = await tasksApi.update(id, changes);
      upsert(task);
      return task;
    },
    [upsert]
  );

  const toggleComplete = useCallback(
    async (task) => {
      const updated = await tasksApi.setCompleted(task.id, !task.completed);
      upsert(updated);
      return updated;
    },
    [upsert]
  );

  const deleteTask = useCallback(async (id) => {
    await tasksApi.remove(id);
    setTasks((list) => list.filter((t) => t.id !== id));
  }, []);

  return { tasks, loading, error, reload, createTask, updateTask, toggleComplete, deleteTask };
}
