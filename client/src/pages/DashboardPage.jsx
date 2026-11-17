import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import EmptyState from '../components/ui/EmptyState';
import TaskRow from '../features/tasks/TaskRow';
import CourseFormModal from '../features/courses/CourseFormModal';
import TodayPlan from '../features/plan/TodayPlan';
import PlanSettingsModal from '../features/plan/PlanSettingsModal';
import TaskFormModal from '../features/tasks/TaskFormModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCourses } from '../hooks/useCourses';
import { useTasks } from '../hooks/useTasks';
import { usePlan } from '../hooks/usePlan';
import { dueStatus, greeting, isSameDay, nextDays } from '../utils/dates';
import { courseStats, formatHours, plural } from '../utils/tasks';

/** Seven-day deadline strip; the full week view with study blocks is /calendar (SSS-6). */
function WeekStrip({ tasks, courseById }) {
  const days = nextDays(7);
  return (
    <section className="panel week-strip" aria-labelledby="week-title">
      <div className="panel-head">
        <h2 id="week-title">Due in the next 7 days</h2>
      </div>
      <ol className="week-days">
        {days.map((day, i) => {
          const due = tasks.filter((t) => isSameDay(t.dueDate, day));
          return (
            <li key={day.toISOString()} className={`week-day ${i === 0 ? 'is-today' : ''}`}>
              <div className="week-day-head">
                <span>
                  {i === 0 ? 'Today' : day.toLocaleDateString(undefined, { weekday: 'short' })}
                </span>
                <strong>{day.getDate()}</strong>
              </div>
              {due.length === 0 ? (
                <p className="week-day-free">Free</p>
              ) : (
                <ul className="week-day-items">
                  {due.map((task) => (
                    <li
                      key={task.id}
                      style={{ '--c': courseById[task.courseId]?.color }}
                      title={task.title}
                    >
                      {task.title}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * Landing screen after login (SSS-1/2). Shows what is due, what is next and
 * a per-course summary; courses appear here as required by SSS-3.
 */
export default function DashboardPage() {
  const { user, updateProfile } = useAuth();
  const location = useLocation();
  const toast = useToast();
  const { courses, loading: coursesLoading, createCourse } = useCourses();
  const { tasks, loading: tasksLoading, toggleComplete, createTask } = useTasks();
  const [modal, setModal] = useState(null); // 'course' | 'task' | 'settings' | null
  // Any change to tasks or settings changes the plan, so refetch it
  const [planVersion, setPlanVersion] = useState(0);
  const refreshPlan = () => setPlanVersion((v) => v + 1);
  const planState = usePlan({ days: 7, refreshKey: planVersion });

  const loading = coursesLoading || tasksLoading;
  const courseById = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c])), [courses]);
  const openTasks = tasks.filter((t) => !t.completed);
  const upcoming = openTasks.slice(0, 5);
  const overdue = openTasks.filter((t) => dueStatus(t.dueDate) === 'overdue').length;
  const dueThisWeek = openTasks.filter((t) =>
    ['today', 'soon', 'week'].includes(dueStatus(t.dueDate))
  ).length;
  const hoursLeft = openTasks.reduce((sum, t) => sum + Number(t.estimatedHours), 0);
  const firstName = user?.name?.split(' ')[0] || 'there';

  async function handleToggle(task) {
    try {
      const updated = await toggleComplete(task);
      refreshPlan();
      if (updated.completed) toast.success(`Marked "${task.title}" done`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  function summary() {
    if (openTasks.length === 0)
      return 'You are all caught up. Add your next deadline when you get it.';
    const parts = [
      `${plural(openTasks.length, 'open task')}, about ${formatHours(hoursLeft)} of work`,
    ];
    if (dueThisWeek) parts.push(`${dueThisWeek} due this week`);
    if (overdue) parts.push(`${overdue} overdue`);
    return `${parts.join(', ')}.`;
  }

  if (loading) {
    return (
      <div className="page">
        <p className="muted">Loading your planner…</p>
      </div>
    );
  }

  const isNew = courses.length === 0;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>
            {location.state?.welcome && isNew
              ? `Welcome, ${firstName}`
              : `${greeting()}, ${firstName}`}
          </h1>
          <p>{isNew ? 'Two quick steps and your planner is ready.' : summary()}</p>
        </div>
        {!isNew && (
          <Button onClick={() => setModal('task')}>
            <Icon name="plus" size={18} />
            Add task
          </Button>
        )}
      </header>

      {isNew ? (
        <ol className="onboarding">
          <li>
            <h2>Add your courses</h2>
            <p>One for each class you are taking, with its color and credit hours.</p>
            <Button onClick={() => setModal('course')}>
              <Icon name="plus" size={18} />
              Add a course
            </Button>
          </li>
          <li className="is-locked">
            <h2>Add your deadlines</h2>
            <p>
              Assignments, exams, projects and readings, each with a due date and estimated hours.
            </p>
          </li>
        </ol>
      ) : (
        <div className="dash-grid">
          <WeekStrip tasks={openTasks} courseById={courseById} />

          <div className="dash-col">
            <TodayPlan
              {...planState}
              courseById={courseById}
              onOpenSettings={() => setModal('settings')}
            />

            <section className="panel" aria-labelledby="next-title">
              <div className="panel-head">
                <h2 id="next-title">Up next</h2>
                <Link to="/tasks" className="btn btn-ghost btn-sm">
                  All tasks
                </Link>
              </div>
              <div className="panel-body">
                {upcoming.length === 0 ? (
                  <EmptyState
                    title="No open tasks"
                    action={
                      <Button variant="secondary" onClick={() => setModal('task')}>
                        Add a task
                      </Button>
                    }
                  >
                    Add your next assignment or exam to see it here.
                  </EmptyState>
                ) : (
                  <ul className="task-list">
                    {upcoming.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        course={courseById[task.courseId]}
                        onToggle={handleToggle}
                        compact
                      />
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </div>

          <section className="panel" aria-labelledby="courses-title">
            <div className="panel-head">
              <h2 id="courses-title">Your courses</h2>
              <Link to="/courses" className="btn btn-ghost btn-sm">
                Manage
              </Link>
            </div>
            <ul className="course-summary">
              {courses.map((course) => {
                const stats = courseStats(tasks, course.id);
                return (
                  <li key={course.id} style={{ '--c': course.color }}>
                    <Link to={`/tasks?course=${course.id}`} className="course-summary-link">
                      <span className="course-summary-name">{course.name}</span>
                      <span className="course-summary-meta">
                        {stats.open === 0
                          ? 'Nothing open'
                          : `${plural(stats.open, 'open task')}, ${formatHours(stats.hoursRemaining)}`}
                      </span>
                      <span
                        className="progress"
                        role="progressbar"
                        aria-label={`${course.name} completion`}
                        aria-valuenow={stats.completion}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <span style={{ width: `${stats.completion}%` }} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}

      {modal === 'course' && (
        <CourseFormModal
          usedColors={courses.map((c) => c.color)}
          onSave={async (data) => {
            await createCourse(data);
            toast.success(`Added ${data.name}`);
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'task' && (
        <TaskFormModal
          courses={courses}
          onSave={async (data) => {
            await createTask(data);
            refreshPlan();
            toast.success('Task added');
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'settings' && (
        <PlanSettingsModal
          user={user}
          onSave={async (changes) => {
            await updateProfile(changes);
            refreshPlan();
            toast.success('Plan settings saved');
          }}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
