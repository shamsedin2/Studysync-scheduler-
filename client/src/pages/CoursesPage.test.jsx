import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import CoursesPage from './CoursesPage';
import { ToastProvider } from '../context/ToastContext';
import { coursesApi } from '../api/coursesApi';
import { tasksApi } from '../api/tasksApi';
import { ApiError } from '../api/client';

/** Integration test for the Courses screen (SSS-3). Only the HTTP layer is mocked. */
vi.mock('../api/coursesApi', () => ({
  coursesApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
}));
vi.mock('../api/tasksApi', () => ({
  tasksApi: { list: vi.fn(), create: vi.fn(), update: vi.fn(), setCompleted: vi.fn(), remove: vi.fn() },
}));

const physics = { id: 'c1', name: 'Physics', color: '#d9503f', creditHours: 4 };
const tasksFor = (courseId, n) =>
  Array.from({ length: n }, (_, i) => ({
    id: `${courseId}-${i}`,
    title: `Task ${i}`,
    courseId,
    priority: 'medium',
    completed: false,
    estimatedHours: 1,
    dueDate: new Date(Date.now() + 86_400_000).toISOString(),
  }));

function renderPage() {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <CoursesPage />
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('CoursesPage (integration)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    tasksApi.list.mockResolvedValue([]);
  });

  it('shows the empty state for a new student', async () => {
    coursesApi.list.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText('No courses yet')).toBeInTheDocument();
  });

  it('lists courses with the total credit hours', async () => {
    coursesApi.list.mockResolvedValue([physics, { ...physics, id: 'c2', name: 'Art', creditHours: 3 }]);
    renderPage();
    expect(await screen.findByText('2 courses this semester, 7 credit hours in total.')).toBeInTheDocument();
  });

  it('adds a course and confirms it', async () => {
    coursesApi.list.mockResolvedValue([]);
    coursesApi.create.mockImplementation(async (data) => ({ id: 'new', ...data }));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Add your first course' }));
    await userEvent.type(within(screen.getByRole('dialog')).getByLabelText(/Course name/), 'Chemistry');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add course' }));

    expect(await screen.findByText('Added Chemistry')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Chemistry' })).toBeInTheDocument();
  });

  it('warns how many tasks go with a course before deleting it', async () => {
    coursesApi.list.mockResolvedValue([physics]);
    tasksApi.list.mockResolvedValueOnce(tasksFor('c1', 3)).mockResolvedValue([]);
    coursesApi.remove.mockResolvedValue();
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Physics' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete Physics?' });
    expect(within(dialog).getByText('This also removes its 3 tasks.')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete course' }));
    expect(coursesApi.remove).toHaveBeenCalledWith('c1');
    expect(await screen.findByText('Deleted Physics')).toBeInTheDocument();
    // The course's tasks were soft-deleted on the server, so the list is reloaded
    expect(tasksApi.list).toHaveBeenCalledTimes(2);
  });

  it('keeps the course and shows the error when deleting fails', async () => {
    coursesApi.list.mockResolvedValue([physics]);
    coursesApi.remove.mockRejectedValue(new ApiError('Cannot reach the server.'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Physics' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete course' }));
    expect(await screen.findByText('Cannot reach the server.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Physics' })).toBeInTheDocument();
  });

  it('edits a course', async () => {
    coursesApi.list.mockResolvedValue([physics]);
    coursesApi.update.mockImplementation(async (id, changes) => ({ ...physics, ...changes }));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Physics' }));
    const name = within(screen.getByRole('dialog')).getByLabelText(/Course name/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Physics II');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Course saved')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Physics II' })).toBeInTheDocument();
  });
});
