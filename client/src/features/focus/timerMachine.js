/**
 * Pomodoro timer as an explicit state machine (SSS-8).
 *
 * Design pattern: **State**. The timer's behaviour depends on its state, and
 * the rules live in one table (TRANSITIONS) instead of being scattered as
 * if/else checks across button handlers. An event that is not allowed in the
 * current state (such as PAUSE while idle) is simply ignored, so the UI can
 * never put the timer into an impossible state.
 *
 *            START            PAUSE
 *   idle ───────────► running ◄──────► paused
 *    ▲                   │      RESUME    │
 *    │   COMPLETE / SKIP │                │ RESET / STOP
 *    └───────────────────┴────────────────┘
 *
 * Phases cycle focus → short break → focus … with a long break after every
 * `longBreakEvery` focus periods.
 *
 * Time is tracked with an absolute `endsAt` timestamp rather than by counting
 * ticks, so the countdown stays correct even when the browser throttles timers
 * in a background tab. The reducer is pure: callers pass `now`.
 */
export const DEFAULT_SETTINGS = Object.freeze({
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
});

export const PHASE_LABEL = { focus: 'Focus', shortBreak: 'Short break', longBreak: 'Long break' };

const MINUTE = 60_000;

export function phaseDuration(phase, settings) {
  const minutes = {
    focus: settings.focusMinutes,
    shortBreak: settings.shortBreakMinutes,
    longBreak: settings.longBreakMinutes,
  }[phase];
  return minutes * MINUTE;
}

export function createTimer(settings = DEFAULT_SETTINGS) {
  return {
    settings,
    phase: 'focus',
    status: 'idle',
    remainingMs: phaseDuration('focus', settings),
    endsAt: null,
    completedFocus: 0,
    /** Set when a focus period ends (completed or stopped early) so the caller can log it. */
    finished: null,
  };
}

/** Milliseconds left at time `now`. */
export const remainingAt = (state, now) =>
  state.status === 'running' ? Math.max(0, state.endsAt - now) : state.remainingMs;

/** Moves to the next phase, idle and full length. */
function nextPhase(state, completedFocus) {
  let phase = 'focus';
  if (state.phase === 'focus') {
    phase = completedFocus % state.settings.longBreakEvery === 0 ? 'longBreak' : 'shortBreak';
  }
  return {
    ...state,
    phase,
    status: 'idle',
    remainingMs: phaseDuration(phase, state.settings),
    endsAt: null,
    completedFocus,
  };
}

/** Focused minutes so far in the current period (whole minutes). */
const elapsedFocusMinutes = (state, now) =>
  Math.floor((phaseDuration('focus', state.settings) - remainingAt(state, now)) / MINUTE);

/** Allowed events per status. Anything else is ignored. */
const TRANSITIONS = {
  idle: {
    START: (s, { now }) => ({ ...s, status: 'running', endsAt: now + s.remainingMs, finished: null }),
    SKIP: (s) => (s.phase === 'focus' ? s : { ...nextPhase(s, s.completedFocus), finished: null }),
    SET_SETTINGS: (s, { settings }) => ({ ...createTimer(settings), completedFocus: s.completedFocus }),
  },
  running: {
    PAUSE: (s, { now }) => ({ ...s, status: 'paused', remainingMs: remainingAt(s, now), endsAt: null }),
    TICK: (s, { now }) => (remainingAt(s, now) > 0 ? s : TRANSITIONS.running.COMPLETE(s, { now })),
    COMPLETE: (s) => {
      if (s.phase !== 'focus') return { ...nextPhase(s, s.completedFocus), finished: null };
      const completedFocus = s.completedFocus + 1;
      return {
        ...nextPhase(s, completedFocus),
        finished: { minutes: s.settings.focusMinutes, early: false },
      };
    },
    SKIP: (s) => (s.phase === 'focus' ? s : { ...nextPhase(s, s.completedFocus), finished: null }),
    STOP: (s, { now }) => stop(s, now),
    RESET: (s) => reset(s),
  },
  paused: {
    RESUME: (s, { now }) => ({ ...s, status: 'running', endsAt: now + s.remainingMs }),
    STOP: (s, { now }) => stop(s, now),
    RESET: (s) => reset(s),
  },
};

/** Ends a focus period early, reporting the whole minutes actually focused. */
function stop(state, now) {
  if (state.phase !== 'focus') return reset(state);
  const minutes = elapsedFocusMinutes(state, now);
  return { ...reset(state), finished: minutes >= 1 ? { minutes, early: true } : null };
}

function reset(state) {
  return {
    ...state,
    status: 'idle',
    remainingMs: phaseDuration(state.phase, state.settings),
    endsAt: null,
    finished: null,
  };
}

/** React `useReducer` reducer. Events: { type, now?, settings? } */
export function timerReducer(state, event) {
  const handler = TRANSITIONS[state.status][event.type];
  return handler ? handler(state, event) : state;
}

/** 1500000 → "25:00" */
export function formatClock(ms) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
