import { useMemo, useState } from 'react';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import CourseCard from '../features/courses/CourseCard';
import CourseFormModal from '../features/courses/CourseFormModal';
import { useCourses } from '../hooks/useCourses';
import { useTasks } from '../hooks/useTasks';
import { useToast } from '../context/ToastContext';
import { courseStats, plural } from '../utils/tasks';

/** SSS-3: create, view, edit and delete courses. */
export default function CoursesPage() {
  const { courses, loading, error, reload, createCourse, updateCourse, deleteCourse } = useCourses();
  const { tasks, reload: reloadTasks } = useTasks();
  const toast = useToast();

  const [editing, setEditing] = useState(null); // null | 'new' | course
  const [deleting, setDeleting] = useState(null);

  const totalCredits = useMemo(
    () => courses.reduce((sum, c) => sum + Number(c.creditHours || 0), 0),
    [courses]
  );

  async function handleSave(data) {
    if (editing === 'new') {
      await createCourse(data);
      toast.success(`Added ${data.name}`);
    } else {
      await updateCourse(editing.id, data);
      toast.success('Course saved');
    }
  }

  async function handleDelete() {
    try {
      await deleteCourse(deleting.id);
      await reloadTasks();
      toast.success(`Deleted ${deleting.name}`);
    } catch (err) {
      toast.error(err.message);
      throw err;
    }
  }

  const deletingTaskCount = deleting ? courseStats(tasks, deleting.id).total : 0;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Courses</h1>
          <p>
            {courses.length > 0
              ? `${plural(courses.length, 'course')} this semester, ${plural(totalCredits, 'credit hour')} in total.`
              : 'Add each class you are taking this semester.'}
          </p>
        </div>
        {courses.length > 0 && (
          <Button onClick={() => setEditing('new')}>
            <Icon name="plus" size={18} />
            Add course
          </Button>
        )}
      </header>

      {loading && <p className="muted">Loading courses…</p>}

      {error && (
        <div className="alert alert-error" role="alert">
          {error.message}{' '}
          <button type="button" className="link-btn" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {!loading && !error && courses.length === 0 && (
        <EmptyState
          title="No courses yet"
          action={
            <Button onClick={() => setEditing('new')}>
              <Icon name="plus" size={18} />
              Add your first course
            </Button>
          }
        >
          Courses keep your tasks organized. Give each one a color so you can spot it at a glance.
        </EmptyState>
      )}

      {courses.length > 0 && (
        <div className="course-grid">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              stats={courseStats(tasks, course.id)}
              onEdit={() => setEditing(course)}
              onDelete={() => setDeleting(course)}
            />
          ))}
        </div>
      )}

      {editing && (
        <CourseFormModal
          course={editing === 'new' ? null : editing}
          usedColors={courses.map((c) => c.color)}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          message={
            deletingTaskCount > 0
              ? `This also removes its ${plural(deletingTaskCount, 'task')}.`
              : 'This course has no tasks.'
          }
          confirmLabel="Delete course"
          onConfirm={handleDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
