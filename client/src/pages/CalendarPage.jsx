import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import PlanSettingsModal from '../features/plan/PlanSettingsModal';
import { PlanWarnings } from '../features/plan/TodayPlan';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCourses } from '../hooks/useCourses';
import { useTasks } from '../hooks/useTasks';
import { usePlan } from '../hooks/usePlan';
import { addDays, startOfWeek } from '../utils/dates';
import { buildWeek, planDaysFor, weekRangeLabel, weekSummary } from '../utils/calendar';
import { PLAN_STRATEGIES } from '../utils/constants';
import { formatHours, plural } from '../utils/tasks';

const timeLabel = (iso) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** One day column: header, load bar, deadlines, then study blocks. */
function DayColumn({ day, courseById }) {
  const load = day.capacityHours ? Math.min(100, (day.plannedHours / day.capacityHours) * 100) : 0;
  const heading = day.date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <li
      className={`cal-day ${day.isToday ? 'is-today' : ''} ${day.isPast ? 'is-past' : ''}`}
      aria-label={`${heading}${day.isToday ? ', today' : ''}`}
    >
      <div className="cal-day-head">
        <span>
          {day.isToday ? 'Today' : day.date.toLocaleDateString(undefined, { weekday: 'short' })}
        </span>
        <strong>{day.date.getDate()}</strong>
      </div>

      {!day.isPast && (
        <div
          className="cal-load"
          title={`${formatHours(day.plannedHours)} of ${formatHours(day.capacityHours)} planned`}
        >
          <span className="progress" aria-hidden="true">
            <span style={{ width: `${load}%` }} />
          </span>
          <small>
            {formatHours(day.plannedHours)} / {formatHours(day.capacityHours)}
          </small>
        </div>
      )}

      {day.due.length > 0 && (
        <ul className="cal-due" aria-label="Due">
          {day.due.map((task) => (
            <li
              key={task.id}
              className={task.completed ? 'is-done' : ''}
              style={{ '--c': courseById[task.courseId]?.color }}
            >
              <Icon name="alert" size={13} />
              <span>
                <strong>{task.title}</strong> due {timeLabel(task.dueDate)}
                {task.completed && <span className="visually-hidden"> (done)</span>}
              </span>
            </li>
          ))}
        </ul>
      )}

      {day.blocks.length > 0 ? (
        <ul className="cal-blocks" aria-label="Study blocks">
          {day.blocks.map((block) => (
            <li key={block.taskId} style={{ '--c': courseById[block.courseId]?.color }}>
              <span className="cal-block-title">{block.title}</span>
              <span className="cal-block-meta">
                {formatHours(block.hours)} · {courseById[block.courseId]?.name}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        !day.isPast && day.due.length === 0 && <p className="cal-free">Free</p>
      )}
    </li>
  );
}

/**
 * Weekly calendar (SSS-6): Monday–Sunday view of the study plan with every
 * deadline on its day. Browse weeks with the arrows; the plan is recomputed
 * from today, so the future weeks reflect the work still to do.
 */
export default function CalendarPage() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const [weekStart, setWeekStart] = useState(() => startOfWeek());
  const [showSettings, setShowSettings] = useState(false);
  const [planVersion, setPlanVersion] = useState(0);

  const { courses } = useCourses();
  const { tasks, loading: tasksLoading } = useTasks();
  const {
    plan,
    loading: planLoading,
    error,
  } = usePlan({
    days: planDaysFor(weekStart),
    refreshKey: planVersion,
  });

  const courseById = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c])), [courses]);
  const week = useMemo(() => buildWeek({ weekStart, plan, tasks }), [weekStart, plan, tasks]);
  const summary = weekSummary(week);
  const isThisWeek = weekStart.getTime() === startOfWeek().getTime();
  const strategy = PLAN_STRATEGIES.find((s) => s.value === plan?.strategy)?.label;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Calendar</h1>
          <p>
            {weekRangeLabel(weekStart)} · {formatHours(summary.plannedHours)} of study planned,{' '}
            {plural(summary.dueCount, 'deadline')}
          </p>
        </div>
        <Button variant="secondary" onClick={() => setShowSettings(true)}>
          <Icon name="settings" size={18} />
          Plan settings
        </Button>
      </header>

      <div className="cal-toolbar">
        <div className="cal-nav" role="group" aria-label="Change week">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setWeekStart((w) => addDays(w, -7))}
            aria-label="Previous week"
          >
            <Icon name="chevronLeft" />
          </button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setWeekStart(startOfWeek())}
            disabled={isThisWeek}
          >
            This week
          </Button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setWeekStart((w) => addDays(w, 7))}
            aria-label="Next week"
          >
            <Icon name="chevronRight" />
          </button>
        </div>
        {strategy && (
          <p className="muted cal-strategy">
            {strategy} · up to {formatHours(plan.hoursPerDay)} a day
          </p>
        )}
      </div>

      {error && (
        <p className="alert alert-error" role="alert">
          {error.message}
        </p>
      )}
      {plan && <PlanWarnings warnings={plan.warnings} />}

      {(planLoading || tasksLoading) && !plan ? (
        <p className="muted">Loading your week…</p>
      ) : (
        <ol className="cal-week" aria-label={`Week of ${weekRangeLabel(weekStart)}`}>
          {week.map((day) => (
            <DayColumn key={day.key} day={day} courseById={courseById} />
          ))}
        </ol>
      )}

      {courses.length === 0 && !tasksLoading && (
        <p className="muted cal-hint">
          Nothing to plan yet. <Link to="/courses">Add a course</Link> and some tasks to fill your
          week.
        </p>
      )}

      {showSettings && (
        <PlanSettingsModal
          user={user}
          onSave={async (changes) => {
            await updateProfile(changes);
            setPlanVersion((v) => v + 1);
            toast.success('Plan settings saved');
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
