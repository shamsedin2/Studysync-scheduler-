import { useCallback, useEffect, useMemo, useState } from 'react';
import { sessionsApi } from '../api/sessionsApi';
import { isSameDay } from '../utils/dates';

/**
 * The student's focus sessions (SSS-8) plus the totals the focus page shows:
 * minutes today and minutes logged per task.
 */
export function useSessions() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSessions(await sessionsApi.list());
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const logSession = useCallback(async (data) => {
    const session = await sessionsApi.create(data);
    setSessions((list) => [session, ...list]);
    return session;
  }, []);

  const today = useMemo(() => sessions.filter((s) => isSameDay(s.startedAt, new Date())), [sessions]);
  const minutesByTask = useMemo(() => {
    const totals = {};
    for (const s of sessions) if (s.taskId) totals[s.taskId] = (totals[s.taskId] || 0) + s.minutes;
    return totals;
  }, [sessions]);

  return {
    sessions,
    today,
    minutesToday: today.reduce((sum, s) => sum + s.minutes, 0),
    minutesByTask,
    loading,
    error,
    reload,
    logSession,
  };
}
