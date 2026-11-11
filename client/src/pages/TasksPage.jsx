import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import TaskRow from '../features/tasks/TaskRow';
import TaskFormModal from '../features/tasks/TaskFormModal';
import { useCourses } from '../hooks/useCourses';
import { useTasks } from '../hooks/useTasks';
import { useToast } from '../context/ToastContext';
import { dueStatus } from '../utils/dates';
import { formatHours, plural } from '../utils/tasks';

const STATUS_OPTIONS = [
  { value: 'open', label: 'To do' },
  { value: 'completed', label: 'Done' },
  { value: 'all', label: 'All' },
];

/** Splits open tasks into the groups students think in. */
function groupOpenTasks(tasks) {
  const groups = [
    { key: 'overdue', title: 'Overdue', items: [] },
    { key: 'week', title: 'Next 7 days', items: [] },
    { key: 'later', title: 'Later', items: [] },
  ];
  for (const task of tasks) {
    const status = dueStatus(task.dueDate);
    if (status === 'overdue') groups[0].items.push(task);
    else if (status === 'later') groups[2].items.push(task);
    else groups[1].items.push(task);
  }
  return groups.filter((g) => g.items.length > 0);
}

/** SSS-4: add, edit, complete and delete tasks, filtered by course and status. */
export default function TasksPage() {
  const [params, setParams] = useSearchParams();
  const courseId = params.get('course') || '';
  const status = STATUS_OPTIONS.some((o) => o.value === params.get('status'))
    ? params.get('status')
    : 'open';

  const { courses, loading: coursesLoading } = useCourses();
  const { tasks, loading, error, reload, createTask, updateTask, toggleComplete, deleteTask } =
    useTasks({ courseId, status });
  const toast = useToast();

  const [editing, setEditing] = useState(null); // null | 'new' | task
  const [deleting, setDeleting] = useState(null);

  const courseById = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c])), [courses]);
  const hoursShown = tasks.reduce((sum, t) => sum + (t.completed ? 0 : Number(t.estimatedHours)), 0);

  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  async function handleSave(data) {
    if (editing === 'new') {
      await createTask(data);
      toast.success('Task added');
    } else {
      await updateTask(editing.id, data);
      toast.success('Task saved');
    }
  }

  async function handleToggle(task) {
    try {
      const updated = await toggleComplete(task);
      toast.success(updated.completed ? `Marked "${task.title}" done` : `Moved "${task.title}" back to to-do`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDelete() {
    try {
      await deleteTask(deleting.id);
      toast.success('Task deleted');
    } catch (err) {
      toast.error(err.message);
      throw err;
    }
  }

  const noCourses = !coursesLoading && courses.length === 0;
  const groups = status === 'open' ? groupOpenTasks(tasks) : [{ key: 'all', title: null, items: tasks }];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Tasks</h1>
          <p>
            {status === 'open' && tasks.length > 0
              ? `${plural(tasks.length, 'task')} to do, about ${formatHours(hoursShown)} of work.`
              : 'Assignments, exams, projects and readings, soonest first.'}
          </p>
        </div>
        {!noCourses && (
          <Button onClick={() => setEditing('new')}>
            <Icon name="plus" size={18} />
            Add task
          </Button>
        )}
      </header>

      {noCourses ? (
        <EmptyState
          title="Add a course first"
          action={
            <Link to="/courses" className="btn btn-primary">
              Go to courses
            </Link>
          }
        >
          Every task belongs to a course. Add the classes you are taking, then come back to add deadlines.
        </EmptyState>
      ) : (
        <>
          <div className="filters" role="toolbar" aria-label="Task filters">
            <div className="filter-group" role="group" aria-label="Filter by course">
              <button
                type="button"
                className="filter-chip"
                aria-pressed={!courseId}
                onClick={() => setFilter('course', '')}
              >
                All courses
              </button>
              {courses.map((course) => (
                <button
                  key={course.id}
                  type="button"
                  className="filter-chip"
                  style={{ '--c': course.color }}
                  aria-pressed={courseId === course.id}
                  onClick={() => setFilter('course', course.id)}
                >
                  <span className="filter-dot" aria-hidden="true" />
                  {course.name}
                </button>
              ))}
            </div>
            <div className="status-tabs" role="group" aria-label="Filter by status">
              {STATUS_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={status === option.value}
                  onClick={() => setFilter('status', option.value === 'open' ? '' : option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error.message}{' '}
              <button type="button" className="link-btn" onClick={reload}>
                Try again
              </button>
            </div>
          )}

          {loading && <p className="muted">Loading tasks…</p>}

          {!loading && !error && tasks.length === 0 && (
            <EmptyState
              title={status === 'completed' ? 'Nothing finished yet' : 'Nothing to do here'}
              action={
                status !== 'completed' && (
                  <Button onClick={() => setEditing('new')}>
                    <Icon name="plus" size={18} />
                    Add a task
                  </Button>
                )
              }
            >
              {status === 'completed'
                ? 'Tick a task when you finish it and it will show up here.'
                : 'Add your next assignment or exam with its due date and how long it will take.'}
            </EmptyState>
          )}

          {!loading &&
            groups.map((group) => (
              <section key={group.key} className="task-group" aria-label={group.title || 'Tasks'}>
                {group.title && (
                  <h2 className={`task-group-title is-${group.key}`}>
                    {group.title}
                    <span>{group.items.length}</span>
                  </h2>
                )}
                <ul className="task-list">
                  {group.items.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      course={courseById[task.courseId]}
                      onToggle={handleToggle}
                      onEdit={setEditing}
                      onDelete={setDeleting}
                    />
                  ))}
                </ul>
              </section>
            ))}
        </>
      )}

      {editing && (
        <TaskFormModal
          task={editing === 'new' ? null : editing}
          courses={courses}
          defaultCourseId={courseId}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this task?"
          message={`"${deleting.title}" will be removed from your list.`}
          confirmLabel="Delete task"
          onConfirm={handleDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
