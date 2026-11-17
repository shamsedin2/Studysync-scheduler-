import { Link } from 'react-router-dom';
import Icon from '../../components/ui/Icon';
import EmptyState from '../../components/ui/EmptyState';
import { PLAN_STRATEGIES } from '../../utils/constants';
import { formatHours } from '../../utils/tasks';

const strategyLabel = (id) => PLAN_STRATEGIES.find((s) => s.value === id)?.label || id;

/** Warning banner shared by the dashboard and the calendar (SSS-5). */
export function PlanWarnings({ warnings = [] }) {
  if (warnings.length === 0) return null;
  const overdue = warnings.filter((w) => w.kind === 'overdue');
  const short = warnings.filter((w) => w.kind === 'not-enough-time');
  return (
    <div className="plan-warning" role="status">
      <Icon name="alert" size={18} />
      <div>
        {short.length > 0 && (
          <p>
            <strong>Not enough time before the deadline:</strong>{' '}
            {short.map((w) => `${w.title} (${formatHours(w.shortfallHours)} short)`).join(', ')}. Add study
            hours per day or adjust the estimate.
          </p>
        )}
        {overdue.length > 0 && (
          <p>
            <strong>Overdue:</strong> {overdue.map((w) => w.title).join(', ')}. These come first in your plan.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * "Today's plan" panel (SSS-5): the study blocks the scheduling engine gave
 * today, each linking to the focus timer for that task.
 */
export default function TodayPlan({ plan, loading, error, courseById, onOpenSettings }) {
  const today = plan?.days?.[0];

  return (
    <section className="panel today-plan" aria-labelledby="plan-title">
      <div className="panel-head">
        <div>
          <h2 id="plan-title">Today&apos;s plan</h2>
          {plan && (
            <p className="panel-sub">
              {strategyLabel(plan.strategy)} · up to {formatHours(plan.hoursPerDay)} a day
            </p>
          )}
        </div>
        <div className="panel-head-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenSettings}>
            Settings
          </button>
          <Link to="/calendar" className="btn btn-ghost btn-sm">
            Week
          </Link>
        </div>
      </div>
      <div className="panel-body">
        {loading && !plan && <p className="muted">Planning your day…</p>}
        {error && (
          <p className="alert alert-error" role="alert">
            {error.message}
          </p>
        )}
        {plan && <PlanWarnings warnings={plan.warnings} />}
        {today && today.blocks.length === 0 && (
          <EmptyState title="Nothing planned today">
            {plan.totals.remainingHours === 0
              ? 'All your open work is covered. Enjoy the break.'
              : 'Your remaining work fits on later days.'}
          </EmptyState>
        )}
        {today && today.blocks.length > 0 && (
          <>
            <ul className="plan-blocks">
              {today.blocks.map((block) => (
                <li key={block.taskId} style={{ '--c': courseById[block.courseId]?.color }}>
                  <div className="plan-block-main">
                    <strong>{block.title}</strong>
                    <span>{courseById[block.courseId]?.name || 'Course'}</span>
                  </div>
                  <span className="plan-block-hours">{formatHours(block.hours)}</span>
                  <Link
                    to={`/focus?task=${block.taskId}`}
                    className="btn btn-secondary btn-sm"
                    aria-label={`Start focusing on ${block.title}`}
                  >
                    <Icon name="play" size={14} />
                    Focus
                  </Link>
                </li>
              ))}
            </ul>
            <p className="plan-total">
              {formatHours(today.plannedHours)} planned of {formatHours(today.capacityHours)}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
