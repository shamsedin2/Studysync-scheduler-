import { describe, expect, it } from 'vitest';
import { createTimer, formatClock, remainingAt, timerReducer } from './timerMachine';

const MIN = 60_000;
const settings = { focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, longBreakEvery: 2 };
const run = (state, ...events) => events.reduce(timerReducer, state);

describe('focus timer state machine (SSS-8)', () => {
  it('starts idle on a full focus period', () => {
    const t = createTimer(settings);
    expect(t).toMatchObject({ phase: 'focus', status: 'idle', remainingMs: 25 * MIN, completedFocus: 0 });
  });

  it('counts down from an absolute end time, so background-tab throttling cannot drift it', () => {
    const t = run(createTimer(settings), { type: 'START', now: 0 });
    expect(t.status).toBe('running');
    expect(remainingAt(t, 10 * MIN)).toBe(15 * MIN);
    expect(remainingAt(t, 99 * MIN)).toBe(0);
  });

  it('pauses and resumes keeping the remaining time', () => {
    const t = run(
      createTimer(settings),
      { type: 'START', now: 0 },
      { type: 'PAUSE', now: 5 * MIN },
      { type: 'RESUME', now: 60 * MIN }
    );
    expect(t.status).toBe('running');
    expect(remainingAt(t, 60 * MIN)).toBe(20 * MIN);
  });

  it('ignores events that are not allowed in the current state', () => {
    const idle = createTimer(settings);
    expect(timerReducer(idle, { type: 'PAUSE', now: 0 })).toBe(idle);
    expect(timerReducer(idle, { type: 'RESUME', now: 0 })).toBe(idle);
    const running = run(idle, { type: 'START', now: 0 });
    expect(timerReducer(running, { type: 'START', now: 1 })).toBe(running);
    expect(timerReducer(running, { type: 'SET_SETTINGS', settings })).toBe(running);
  });

  it('a finished focus period reports its minutes and moves to a short break', () => {
    const t = run(createTimer(settings), { type: 'START', now: 0 }, { type: 'TICK', now: 25 * MIN });
    expect(t).toMatchObject({ phase: 'shortBreak', status: 'idle', completedFocus: 1, remainingMs: 5 * MIN });
    expect(t.finished).toEqual({ minutes: 25, early: false });
  });

  it('a tick before the end changes nothing', () => {
    const running = run(createTimer(settings), { type: 'START', now: 0 });
    expect(timerReducer(running, { type: 'TICK', now: MIN })).toBe(running);
  });

  it('takes a long break after every N focus periods', () => {
    const focusThenBreak = [
      { type: 'START', now: 0 },
      { type: 'TICK', now: 25 * MIN },
      { type: 'START', now: 0 },
      { type: 'TICK', now: 5 * MIN },
    ];
    const t = run(createTimer(settings), ...focusThenBreak, { type: 'START', now: 0 }, { type: 'TICK', now: 25 * MIN });
    expect(t).toMatchObject({ phase: 'longBreak', completedFocus: 2, remainingMs: 15 * MIN });
  });

  it('a break ending does not log anything', () => {
    const onBreak = run(createTimer(settings), { type: 'START', now: 0 }, { type: 'TICK', now: 25 * MIN });
    const back = run(onBreak, { type: 'START', now: 0 }, { type: 'TICK', now: 5 * MIN });
    expect(back).toMatchObject({ phase: 'focus', finished: null });
  });

  it('stopping focus early reports the whole minutes focused', () => {
    const t = run(createTimer(settings), { type: 'START', now: 0 }, { type: 'STOP', now: 12.7 * MIN });
    expect(t).toMatchObject({ phase: 'focus', status: 'idle', remainingMs: 25 * MIN });
    expect(t.finished).toEqual({ minutes: 12, early: true });
  });

  it('stopping in under a minute logs nothing', () => {
    const t = run(createTimer(settings), { type: 'START', now: 0 }, { type: 'STOP', now: 30_000 });
    expect(t.finished).toBeNull();
  });

  it('breaks can be skipped, focus periods cannot', () => {
    const onBreak = run(createTimer(settings), { type: 'START', now: 0 }, { type: 'TICK', now: 25 * MIN });
    expect(timerReducer(onBreak, { type: 'SKIP' }).phase).toBe('focus');
    const focus = createTimer(settings);
    expect(timerReducer(focus, { type: 'SKIP' })).toBe(focus);
  });

  it('reset returns to the start of the current phase', () => {
    const t = run(createTimer(settings), { type: 'START', now: 0 }, { type: 'RESET' });
    expect(t).toMatchObject({ status: 'idle', remainingMs: 25 * MIN, finished: null });
  });

  it('new settings apply while idle and keep the completed count', () => {
    const done = run(createTimer(settings), { type: 'START', now: 0 }, { type: 'TICK', now: 25 * MIN });
    const t = timerReducer(done, { type: 'SET_SETTINGS', settings: { ...settings, focusMinutes: 50 } });
    expect(t).toMatchObject({ phase: 'focus', remainingMs: 50 * MIN, completedFocus: 1 });
  });

  it('formats the clock', () => {
    expect(formatClock(25 * MIN)).toBe('25:00');
    expect(formatClock(61_000)).toBe('01:01');
    expect(formatClock(400)).toBe('00:01');
    expect(formatClock(0)).toBe('00:00');
  });
});
