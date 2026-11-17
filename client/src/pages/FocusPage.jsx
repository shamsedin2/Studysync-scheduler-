import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import { useToast } from '../context/ToastContext';
import { useCourses } from '../hooks/useCourses';
import { useTasks } from '../hooks/useTasks';
import { useSessions } from '../hooks/useSessions';
import {
  DEFAULT_SETTINGS,
  PHASE_LABEL,
  createTimer,
  formatClock,
  phaseDuration,
  remainingAt,
  timerReducer,
} from '../features/focus/timerMachine';
import { dueLabel } from '../utils/dates';
import { formatMinutes, plural } from '../utils/tasks';

const SETTINGS_KEY = 'studysync.focusSettings';
const FOCUS_OPTIONS = [15, 25, 30, 45, 50];
const BREAK_OPTIONS = [5, 10, 15];

/** Timer lengths are a per-device preference, so localStorage is enough. */
function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    return saved ? { ...DEFAULT_SETTINGS, ...saved } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Private browsing or storage full: the timer still works with the values in memory
  }
}

/** Short chime when a period ends. Silently skipped if audio is unavailable. */
function chime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.8);
  } catch {
    // Audio is a nice-to-have
  }
}

/** Circular progress ring around the clock. */
function Ring({ fraction, phase }) {
  const r = 120;
  const circumference = 2 * Math.PI * r;
  return (
    <svg className={`focus-ring is-${phase}`} viewBox="0 0 280 280" aria-hidden="true">
      <circle cx="140" cy="140" r={r} className="focus-ring-track" />
      <circle
        cx="140"
        cy="140"
        r={r}
        className="focus-ring-fill"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - fraction)}
      />
    </svg>
  );
}

/**
 * Focus timer (SSS-8): Pomodoro-style focus periods and breaks. Each finished
 * (or stopped-early) focus period is logged against the chosen task, which
 * lowers the hours the study plan still schedules for it.
 */
export default function FocusPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const { courses } = useCourses();
  const { tasks } = useTasks({ status: 'open' });
  const { today, minutesToday, minutesByTask, logSession } = useSessions();

  const [taskId, setTaskId] = useState(searchParams.get('task') || '');
  const [timer, dispatch] = useReducer(timerReducer, undefined, () => createTimer(loadSettings()));
  const [now, setNow] = useState(() => Date.now());
  const loggedRef = useRef(null);

  const courseById = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c])), [courses]);
  const task = tasks.find((t) => t.id === taskId);
  const course = task ? courseById[task.courseId] : null;
  const remaining = remainingAt(timer, now);
  const total = phaseDuration(timer.phase, timer.settings);
  const running = timer.status === 'running';

  // Drive the countdown while running. The machine works from an absolute end
  // time, so a 250 ms tick is only about how often the screen refreshes.
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      dispatch({ type: 'TICK', now: t });
    }, 250);
    return () => clearInterval(id);
  }, [running]);

  // Show the countdown in the browser tab
  useEffect(() => {
    const original = document.title;
    if (timer.status !== 'idle') document.title = `${formatClock(remaining)} · ${PHASE_LABEL[timer.phase]}`;
    return () => {
      document.title = original;
    };
  }, [remaining, timer.status, timer.phase]);

  // Log a focus period once when the machine reports one finished
  useEffect(() => {
    const finished = timer.finished;
    if (!finished || loggedRef.current === finished) return;
    loggedRef.current = finished;
    if (!finished.early) chime();

    logSession({ taskId: taskId || null, minutes: finished.minutes })
      .then(() =>
        toast.success(`Logged ${formatMinutes(finished.minutes)}${task ? ` on "${task.title}"` : ''}`)
      )
      .catch((err) => toast.error(`Could not save this session: ${err.message}`));
  }, [timer.finished, taskId, task, logSession, toast]);

  const send = (type) => {
    const t = Date.now();
    setNow(t);
    dispatch({ type, now: t });
  };

  function changeSetting(field, value) {
    const settings = { ...timer.settings, [field]: Number(value) };
    saveSettings(settings);
    dispatch({ type: 'SET_SETTINGS', settings });
  }

  const loggedOnTask = task ? minutesByTask[task.id] || 0 : 0;
  const taskProgress = task ? Math.min(100, (loggedOnTask / (task.estimatedHours * 60)) * 100) : 0;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Focus</h1>
          <p>
            Today: {formatMinutes(minutesToday)} focused in {plural(today.length, 'session')}
            {timer.completedFocus > 0 && ` · ${plural(timer.completedFocus, 'period')} this sitting`}
          </p>
        </div>
      </header>

      <div className="focus-grid">
        <section className={`panel focus-card is-${timer.phase}`} aria-labelledby="timer-phase">
          <label className="field-label" htmlFor="focus-task">
            Working on
          </label>
          <select
            id="focus-task"
            className="select"
            value={taskId}
            onChange={(e) => setTaskId(e.target.value)}
            disabled={timer.status !== 'idle'}
          >
            <option value="">General study (no task)</option>
            {courses.map((c) => {
              const own = tasks.filter((t) => t.courseId === c.id);
              if (own.length === 0) return null;
              return (
                <optgroup key={c.id} label={c.name}>
                  {own.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>

          <div className="focus-clock">
            <Ring fraction={total ? 1 - remaining / total : 0} phase={timer.phase} />
            <div className="focus-clock-text">
              <span id="timer-phase" className="focus-phase">
                {PHASE_LABEL[timer.phase]}
              </span>
              <span className="focus-time" role="timer" aria-live="off">
                {formatClock(remaining)}
              </span>
              <span className="focus-status">
                {timer.status === 'paused' ? 'Paused' : running ? 'Running' : 'Ready'}
              </span>
            </div>
          </div>

          <div className="focus-controls">
            {timer.status === 'idle' && (
              <Button onClick={() => send('START')}>
                <Icon name="play" size={18} />
                Start {timer.phase === 'focus' ? 'focus' : 'break'}
              </Button>
            )}
            {running && (
              <Button onClick={() => send('PAUSE')}>
                <Icon name="pause" size={18} />
                Pause
              </Button>
            )}
            {timer.status === 'paused' && (
              <Button onClick={() => send('RESUME')}>
                <Icon name="play" size={18} />
                Resume
              </Button>
            )}
            {timer.status !== 'idle' && timer.phase === 'focus' && (
              <Button variant="secondary" onClick={() => send('STOP')}>
                <Icon name="check" size={18} />
                Finish &amp; log
              </Button>
            )}
            {timer.status !== 'idle' && (
              <Button variant="ghost" onClick={() => send('RESET')}>
                <Icon name="reset" size={18} />
                Reset
              </Button>
            )}
            {timer.phase !== 'focus' && timer.status !== 'paused' && (
              <Button variant="ghost" onClick={() => send('SKIP')}>
                Skip break
              </Button>
            )}
          </div>
        </section>

        <div className="dash-col">
          <section className="panel" aria-labelledby="task-title">
            <div className="panel-head">
              <h2 id="task-title">{task ? task.title : 'General study'}</h2>
            </div>
            <div className="panel-body">
              {task ? (
                <div className="focus-task" style={{ '--c': course?.color }}>
                  <p className="muted">
                    <span className="chip chip-dot">{course?.name}</span> {dueLabel(task.dueDate)}
                  </p>
                  <span
                    className="progress"
                    role="progressbar"
                    aria-label="Time logged against estimate"
                    aria-valuenow={Math.round(taskProgress)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span style={{ width: `${taskProgress}%` }} />
                  </span>
                  <p className="focus-task-hours">
                    {formatMinutes(loggedOnTask)} logged of {formatMinutes(task.estimatedHours * 60)} estimated
                  </p>
                </div>
              ) : (
                <p className="muted">
                  Pick a task to count this time toward it. Logged time comes off what your{' '}
                  <Link to="/calendar">study plan</Link> still schedules.
                </p>
              )}
            </div>
          </section>

          <section className="panel" aria-labelledby="timer-settings-title">
            <div className="panel-head">
              <h2 id="timer-settings-title">Timer</h2>
            </div>
            <div className="panel-body form-row">
              <div className="field">
                <label className="field-label" htmlFor="focus-length">
                  Focus length
                </label>
                <select
                  id="focus-length"
                  className="select"
                  value={timer.settings.focusMinutes}
                  onChange={(e) => changeSetting('focusMinutes', e.target.value)}
                  disabled={timer.status !== 'idle'}
                >
                  {FOCUS_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="break-length">
                  Short break
                </label>
                <select
                  id="break-length"
                  className="select"
                  value={timer.settings.shortBreakMinutes}
                  onChange={(e) => changeSetting('shortBreakMinutes', e.target.value)}
                  disabled={timer.status !== 'idle'}
                >
                  {BREAK_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="panel" aria-labelledby="sessions-title">
            <div className="panel-head">
              <h2 id="sessions-title">Today&apos;s sessions</h2>
            </div>
            <div className="panel-body">
              {today.length === 0 ? (
                <p className="muted">No sessions yet today.</p>
              ) : (
                <ul className="session-list">
                  {today.map((s) => {
                    const t = tasks.find((x) => x.id === s.taskId);
                    return (
                      <li key={s.id} style={{ '--c': courseById[s.courseId]?.color }}>
                        <span>{t?.title || (s.taskId ? 'Completed task' : 'General study')}</span>
                        <time dateTime={s.startedAt}>
                          {new Date(s.startedAt).toLocaleTimeString(undefined, {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </time>
                        <strong>{formatMinutes(s.minutes)}</strong>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
