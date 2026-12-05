import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import TasksPage from './TasksPage';
import { ToastProvider } from '../context/ToastContext';
import { tasksApi } from '../api/tasksApi';
import { coursesApi } from '../api/coursesApi';
import { ApiError } from '../api/client';

/**
 * Integration test for the Tasks screen (SSS-4): the real page, hooks, form,
 * confirm dialog and toasts working together. Only the HTTP layer is mocked.
 */
vi.mock('../api/tasksApi', () => ({
  tasksApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), setCompleted: vi.fn(), remove: vi.fn() },
}));
vi.mock('../api/coursesApi', () => ({
  coursesApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));

const inDays = (d) => new Date(Date.now() + d * 86_400_000).toISOString();
const calculus = { id: 'c1', name: 'Calculus', color: '#d9503f', creditHours: 4 };
const history = { id: 'c2', name: 'History', color: '#1f7fc4', creditHours: 3 };
const makeTask = (id, title, extra = {}) => ({
  id,
  title,
  courseId: 'c1',
  type: 'assignment',
  priority: 'medium',
  estimatedHours: 2,
  notes: '',
  completed: false,
  dueDate: inDays(3),
  ...extra,
});

function renderPage(url = '/tasks') {
  return render(
    <MemoryRouter initialEntries={[url]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <TasksPage />
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('TasksPage (integration)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    coursesApi.list.mockResolvedValue([calculus, history]);
  });

  it('asks for a course first when the student has none', async () => {
    coursesApi.list.mockResolvedValue([]);
    tasksApi.list.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('Add a course first')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to courses' })).toHaveAttribute('href', '/courses');
  });

  it('loads open tasks by default and lists them', async () => {
    tasksApi.list.mockResolvedValue([makeTask('t1', 'Problem set 4')]);
    renderPage();
    expect(await screen.findByText('Problem set 4')).toBeInTheDocument();
    expect(tasksApi.list).toHaveBeenCalledWith({ courseId: '', status: 'open' });
  });

  it('adds a task through the form and confirms with a toast', async () => {
    tasksApi.list.mockResolvedValue([]);
    tasksApi.create.mockImplementation(async (data) => makeTask('new', data.title));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Add task' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Title'), 'Read chapter 5');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add task' }));

    expect(await screen.findByText('Read chapter 5')).toBeInTheDocument();
    expect(screen.getByText('Task added')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('completing a task removes it from "To do" and shows a toast', async () => {
    const task = makeTask('t1', 'Essay draft');
    tasksApi.list.mockResolvedValue([task]);
    tasksApi.setCompleted.mockResolvedValue({ ...task, completed: true });
    renderPage();

    await userEvent.click(await screen.findByRole('checkbox', { name: 'Mark "Essay draft" as done' }));
    expect(await screen.findByText('Marked "Essay draft" done')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Essay draft/ })).not.toBeInTheDocument();
  });

  it('shows an error toast and keeps the task when completing fails', async () => {
    tasksApi.list.mockResolvedValue([makeTask('t1', 'Essay draft')]);
    tasksApi.setCompleted.mockRejectedValue(new ApiError('Cannot reach the server.'));
    renderPage();

    await userEvent.click(await screen.findByRole('checkbox', { name: /Essay draft/ }));
    expect(await screen.findByText('Cannot reach the server.')).toBeInTheDocument();
    expect(screen.getByText('Essay draft')).toBeInTheDocument();
  });

  it('filters by course and by status', async () => {
    tasksApi.list.mockResolvedValue([]);
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'History' }));
    expect(tasksApi.list).toHaveBeenLastCalledWith({ courseId: 'c2', status: 'open' });
    expect(screen.getByRole('button', { name: 'History' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(tasksApi.list).toHaveBeenLastCalledWith({ courseId: 'c2', status: 'completed' });
    expect(await screen.findByText('Nothing finished yet')).toBeInTheDocument();
  });

  it('reads the filters from the URL', async () => {
    tasksApi.list.mockResolvedValue([]);
    renderPage('/tasks?course=c1&status=all');
    await screen.findByRole('button', { name: 'Calculus' });
    expect(tasksApi.list).toHaveBeenCalledWith({ courseId: 'c1', status: 'all' });
  });

  it('deletes a task only after confirming', async () => {
    tasksApi.list.mockResolvedValue([makeTask('t1', 'Old quiz')]);
    tasksApi.remove.mockResolvedValue();
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Delete "Old quiz"' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this task?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(tasksApi.remove).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Delete "Old quiz"' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete task' }));
    expect(tasksApi.remove).toHaveBeenCalledWith('t1');
    expect(await screen.findByText('Task deleted')).toBeInTheDocument();
    expect(screen.queryByText('Old quiz')).not.toBeInTheDocument();
  });

  it('edits a task and shows the new title', async () => {
    const task = makeTask('t1', 'Lab');
    tasksApi.list.mockResolvedValue([task]);
    tasksApi.update.mockImplementation(async (id, changes) => ({ ...task, ...changes }));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Edit "Lab"' }));
    const title = within(screen.getByRole('dialog')).getByLabelText('Title');
    await userEvent.clear(title);
    await userEvent.type(title, 'Lab report');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Lab report')).toBeInTheDocument();
    expect(tasksApi.update).toHaveBeenCalledWith('t1', expect.objectContaining({ title: 'Lab report' }));
  });

  it('shows a load error with a working "Try again"', async () => {
    tasksApi.list
      .mockRejectedValueOnce(new ApiError('The server took too long to respond.'))
      .mockResolvedValueOnce([makeTask('t1', 'Back again')]);
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('The server took too long to respond.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Back again')).toBeInTheDocument();
  });
});
