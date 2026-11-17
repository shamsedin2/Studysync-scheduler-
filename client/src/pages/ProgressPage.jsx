import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import FocusChart from '../features/progress/FocusChart';
import { statsApi } from '../api/statsApi';
import { formatHours, formatMinutes, plural } from '../utils/tasks';

const RANGES = [
  { days: 14, label: '2 weeks' },
  { days: 30, label: '30 days' },
];

/** Change vs last week, worded and signed. Up is good for both metrics shown. */
function Delta({ current, previous, format }) {
  const diff = current - previous;
  if (previous === 0 && current === 0)
    return <span className="stat-delta">No activity last week</span>;
  if (diff === 0) return <span className="stat-delta">Same as last week</span>;
  const up = diff > 0;
  return (
    <span className={`stat-delta ${up ? 'is-up' : 'is-down'}`}>
      <span aria-hidden="true">{up ? '▲' : '▼'}</span> {format(Math.abs(diff))}{' '}
      {up ? 'more' : 'less'} than last week
    </span>
  );
}

function StatTile({ label, value, children }) {
  return (
    <div className="stat-tile">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {children}
    </div>
  );
}

/**
 * Progress (SSS-10): weekly totals, a focus-time chart and per-course
 * progress, all from /api/stats.
 */
export default function ProgressPage() {
  const [days, setDays] = useState(14);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0); // bumped by "Try again"

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    statsApi
      .get({ days })
      .then((data) => !cancelled && setStats(data))
      .catch((err) => !cancelled && setError(err))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [days, attempt]);

  const t = stats?.totals;
  const maxCourseMinutes = Math.max(1, ...(stats?.courses || []).map((c) => c.focusMinutes));

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Progress</h1>
          <p>
            {t
              ? `${formatMinutes(t.focusMinutesAllTime)} focused in total · ${plural(t.openTasks, 'open task')} left`
              : 'How your studying is going.'}
          </p>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          {error.message}{' '}
          <Button variant="ghost" size="sm" onClick={() => setAttempt((a) => a + 1)}>
            Try again
          </Button>
        </div>
      )}
      {loading && !stats && <p className="muted">Crunching your numbers…</p>}

      {stats && (
        <>
          <section className="stat-row" aria-label="This week">
            <StatTile label="Focus this week" value={formatMinutes(t.focusMinutesThisWeek)}>
              <Delta
                current={t.focusMinutesThisWeek}
                previous={t.focusMinutesLastWeek}
                format={formatMinutes}
              />
            </StatTile>
            <StatTile label="Tasks completed this week" value={t.tasksCompletedThisWeek}>
              <Delta
                current={t.tasksCompletedThisWeek}
                previous={t.tasksCompletedLastWeek}
                format={(n) => plural(n, 'task')}
              />
            </StatTile>
            <StatTile label="Study streak" value={plural(t.streakDays, 'day')}>
              <span className="stat-delta">
                {t.streakDays > 0
                  ? 'Days in a row with focus time'
                  : 'Log a focus session to start one'}
              </span>
            </StatTile>
            <StatTile label="Work left" value={formatHours(t.openHours)}>
              <span className="stat-delta">
                Estimated, across {plural(t.openTasks, 'open task')}
              </span>
            </StatTile>
          </section>

          <section className="panel" aria-labelledby="focus-chart-title">
            <div className="panel-head">
              <div>
                <h2 id="focus-chart-title">Focus time per day</h2>
                <p className="panel-sub">Minutes logged with the focus timer</p>
              </div>
              <div className="status-tabs" role="group" aria-label="Time range">
                {RANGES.map((r) => (
                  <button
                    key={r.days}
                    type="button"
                    aria-pressed={days === r.days}
                    onClick={() => setDays(r.days)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-body">
              {t.focusMinutesAllTime === 0 ? (
                <EmptyState
                  title="No focus time yet"
                  action={
                    <Link to="/focus" className="btn btn-secondary">
                      Start a focus session
                    </Link>
                  }
                >
                  Your daily focus minutes will be charted here.
                </EmptyState>
              ) : (
                <FocusChart daily={stats.daily} />
              )}
            </div>
          </section>

          <section className="panel" aria-labelledby="course-progress-title">
            <div className="panel-head">
              <h2 id="course-progress-title">By course</h2>
            </div>
            <div className="panel-body">
              {stats.courses.length === 0 ? (
                <p className="muted">
                  <Link to="/courses">Add a course</Link> to see progress per course.
                </p>
              ) : (
                <table className="course-table">
                  <thead>
                    <tr>
                      <th scope="col">Course</th>
                      <th scope="col">Tasks done</th>
                      <th scope="col">Focus time (all time)</th>
                      <th scope="col" className="num">
                        Estimated
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.courses.map((c) => {
                      const pct = c.tasksTotal ? Math.round((c.tasksDone / c.tasksTotal) * 100) : 0;
                      return (
                        <tr key={c.courseId} style={{ '--c': c.color }}>
                          <th scope="row">
                            <span className="course-swatch" aria-hidden="true" />
                            {c.name}
                          </th>
                          <td>
                            <div className="inline-bar">
                              <span
                                className="progress"
                                role="progressbar"
                                aria-label={`${c.name} tasks done`}
                                aria-valuenow={pct}
                                aria-valuemin={0}
                                aria-valuemax={100}
                              >
                                <span style={{ width: `${pct}%` }} />
                              </span>
                              <span>
                                {c.tasksDone}/{c.tasksTotal}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="inline-bar">
                              <span className="hbar" aria-hidden="true">
                                <span
                                  style={{ width: `${(c.focusMinutes / maxCourseMinutes) * 100}%` }}
                                />
                              </span>
                              <span>{formatMinutes(c.focusMinutes)}</span>
                            </div>
                          </td>
                          <td className="num" data-label="Estimated">
                            {formatHours(c.estimatedHours)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
