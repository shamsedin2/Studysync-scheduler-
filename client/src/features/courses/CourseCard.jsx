import { Link } from 'react-router-dom';
import Icon from '../../components/ui/Icon';
import { formatHours, plural } from '../../utils/tasks';

/**
 * A course as a notebook: the colour spine on the left identifies the course
 * everywhere else in the app (task rows, dashboard).
 */
export default function CourseCard({ course, stats, onEdit, onDelete }) {
  return (
    <article className="course-card" style={{ '--c': course.color }}>
      <div className="course-card-top">
        <h3>{course.name}</h3>
        <div className="course-card-actions">
          <button type="button" className="icon-btn" onClick={onEdit} aria-label={`Edit ${course.name}`}>
            <Icon name="edit" size={18} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            onClick={onDelete}
            aria-label={`Delete ${course.name}`}
          >
            <Icon name="trash" size={18} />
          </button>
        </div>
      </div>
      <p className="course-card-credits">{plural(course.creditHours, 'credit hour')}</p>

      <dl className="course-card-stats">
        <div>
          <dt>Open tasks</dt>
          <dd>{stats.open}</dd>
        </div>
        <div>
          <dt>Work left</dt>
          <dd>{formatHours(stats.hoursRemaining)}</dd>
        </div>
        <div>
          <dt>Done</dt>
          <dd>{stats.completion}%</dd>
        </div>
      </dl>

      <div
        className="progress"
        role="progressbar"
        aria-label={`${course.name} completion`}
        aria-valuenow={stats.completion}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${stats.completion}%` }} />
      </div>

      <Link className="course-card-link" to={`/tasks?course=${course.id}`}>
        View {plural(stats.total, 'task')}
      </Link>
    </article>
  );
}
