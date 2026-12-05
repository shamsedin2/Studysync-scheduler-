import { useCallback, useEffect, useState } from 'react';
import { planApi } from '../api/planApi';

/**
 * Loads the study plan (SSS-5) for the next `days` days.
 * `refreshKey` lets a page ask for a fresh plan after something that changes
 * it (a completed task, new settings, a logged focus session).
 */
export function usePlan({ days = 7, refreshKey = 0 } = {}) {
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPlan(await planApi.get({ days }));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    reload();
  }, [reload, refreshKey]);

  return { plan, loading, error, reload };
}
