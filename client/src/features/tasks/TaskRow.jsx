import { useState } from 'react';
import Icon from '../../components/ui/Icon';
import { dueLabel, dueStatus, formatDueDate } from '../../utils/dates';
import { formatHours } from '../../utils/tasks';

const PRIORITY_LABEL = { high: 'High priority', medium: 'Medium priority', low: 'Low priority' };

const URGENCY_CHIP = {
  overdue: 'chip-overdue',
  today: 'chip-overdue',
  soon: 'chip-soon',
};

/**
 * One task in a list. The left spine carries the course colour; the
 * checkbox marks it complete (SSS-4). Edit/delete are optional so the same
 * row can be used read-only on the dashboard.
 */
export default function TaskRow({ task, course, onToggle, onEdit, onDelete, compact = false }) {
  // Optimistic UI: the box ticks immediately, and reverts if the request fails
  const [pendingValue, setPendingValue] = useState(null);
  const checked = pendingValue ?? task.completed;
  const status = task.completed ? 'done' : dueStatus(task.dueDate);
  const chipClass = task.completed ? 'chip-done' : URGENCY_CHIP[status] || '';

  async function handleToggle() {
    setPendingValue(!task.completed);
    try {
      await onToggle(task);
    } finally {
      setPendingValue(null);
    }
  }

  return (
    <li
      className={`task-row ${task.completed ? 'is-done' : ''} ${compact ? 'is-compact' : ''}`}
      style={{ '--c': course?.color || 'var(--ink-soft)' }}
    >
      <label className="task-check">
        <input
          type="checkbox"
          checked={checked}
          onChange={handleToggle}
          disabled={pendingValue !== null}
          aria-label={`Mark "${task.title}" as ${task.completed ? 'not done' : 'done'}`}
        />
        <span aria-hidden="true">
          <Icon name="check" size={14} strokeWidth={3} />
        </span>
      </label>

      <div className="task-main">
        <p className="task-title">{task.title}</p>
        <div className="task-meta">
          <span className="chip chip-dot" style={{ '--c': course?.color }}>
            {course?.name || 'Unknown course'}
          </span>
          <span className="task-type">{task.type}</span>
          {!compact && <span className={`chip chip-${task.priority}`}>{PRIORITY_LABEL[task.priority]}</span>}
        </div>
      </div>

      <div className="task-when">
        <span className={`chip ${chipClass}`}>
          {task.completed ? 'Done' : dueLabel(task.dueDate)}
        </span>
        <time dateTime={task.dueDate}>{formatDueDate(task.dueDate)}</time>
      </div>

      <div className="task-hours" title="Estimated hours">
        <Icon name="clock" size={16} />
        {formatHours(task.estimatedHours)}
      </div>

      {(onEdit || onDelete) && (
        <div className="task-actions">
          {onEdit && (
            <button type="button" className="icon-btn" onClick={() => onEdit(task)} aria-label={`Edit "${task.title}"`}>
              <Icon name="edit" size={18} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="icon-btn danger"
              onClick={() => onDelete(task)}
              aria-label={`Delete "${task.title}"`}
            >
              <Icon name="trash" size={18} />
            </button>
          )}
        </div>
      )}
    </li>
  );
}
