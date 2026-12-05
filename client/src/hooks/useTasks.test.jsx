import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useTasks } from './useTasks';
import { tasksApi } from '../api/tasksApi';
import { ApiError } from '../api/client';

vi.mock('../api/tasksApi', () => ({
  tasksApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), setCompleted: vi.fn(), remove: vi.fn() },
}));

const task = (id, dueDate, extra = {}) => ({
  id,
  title: `Task ${id}`,
  courseId: 'c1',
  priority: 'medium',
  completed: false,
  dueDate,
  ...extra,
});

describe('useTasks (SSS-4 list state)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('loads tasks for the current filter', async () => {
    tasksApi.list.mockResolvedValue([task('a', '2026-12-01')]);
    const { result } = renderHook(() => useTasks({ courseId: 'c1', status: 'open' }));

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(tasksApi.list).toHaveBeenCalledWith({ courseId: 'c1', status: 'open' });
    expect(result.current.tasks.map((t) => t.id)).toEqual(['a']);
  });

  it('exposes the error when loading fails', async () => {
    tasksApi.list.mockRejectedValue(new ApiError('Cannot reach the server.'));
    const { result } = renderHook(() => useTasks());
    await waitFor(() => expect(result.current.error?.message).toBe('Cannot reach the server.'));
    expect(result.current.tasks).toEqual([]);
  });

  it('keeps the list in due-date order after creating a task', async () => {
    tasksApi.list.mockResolvedValue([task('late', '2026-12-20'), task('mid', '2026-12-10')].reverse());
    tasksApi.create.mockResolvedValue(task('early', '2026-12-01'));
    const { result } = renderHook(() => useTasks());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.createTask({ title: 'early' }));
    expect(result.current.tasks.map((t) => t.id)).toEqual(['early', 'mid', 'late']);
  });

  it('drops a task from the "open" view when it is completed', async () => {
    tasksApi.list.mockResolvedValue([task('a', '2026-12-01'), task('b', '2026-12-02')]);
    tasksApi.setCompleted.mockResolvedValue(task('a', '2026-12-01', { completed: true }));
    const { result } = renderHook(() => useTasks({ status: 'open' }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.toggleComplete(result.current.tasks[0]));
    expect(tasksApi.setCompleted).toHaveBeenCalledWith('a', true);
    expect(result.current.tasks.map((t) => t.id)).toEqual(['b']);
  });

  it('keeps a completed task in the "all" view, updated in place', async () => {
    tasksApi.list.mockResolvedValue([task('a', '2026-12-01')]);
    tasksApi.setCompleted.mockResolvedValue(task('a', '2026-12-01', { completed: true }));
    const { result } = renderHook(() => useTasks());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.toggleComplete(result.current.tasks[0]));
    expect(result.current.tasks).toHaveLength(1);
    expect(result.current.tasks[0].completed).toBe(true);
  });

  it('removes a task that was moved to another course while filtered', async () => {
    tasksApi.list.mockResolvedValue([task('a', '2026-12-01')]);
    tasksApi.update.mockResolvedValue(task('a', '2026-12-01', { courseId: 'c2' }));
    const { result } = renderHook(() => useTasks({ courseId: 'c1' }));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.updateTask('a', { courseId: 'c2' }));
    expect(result.current.tasks).toEqual([]);
  });

  it('deletes a task from the list', async () => {
    tasksApi.list.mockResolvedValue([task('a', '2026-12-01'), task('b', '2026-12-02')]);
    tasksApi.remove.mockResolvedValue();
    const { result } = renderHook(() => useTasks());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.deleteTask('a'));
    expect(result.current.tasks.map((t) => t.id)).toEqual(['b']);
  });

  it('leaves the list unchanged when a save fails', async () => {
    tasksApi.list.mockResolvedValue([task('a', '2026-12-01')]);
    tasksApi.create.mockRejectedValue(new ApiError('Please fix the highlighted fields.', { status: 422 }));
    const { result } = renderHook(() => useTasks());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await expect(act(() => result.current.createTask({}))).rejects.toMatchObject({ status: 422 });
    expect(result.current.tasks.map((t) => t.id)).toEqual(['a']);
  });
});
