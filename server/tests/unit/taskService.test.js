const { createTaskService, compareTasks } = require('../../src/services/taskService');
const { InMemoryRepository } = require('../../src/repositories/InMemoryRepository');
const { EventBus, Events } = require('../../src/utils/EventBus');

describe('compareTasks (due-date ordering)', () => {
  const task = (title, dueDate, priority = 'medium') => ({ title, dueDate, priority });

  it('orders by due date first', () => {
    const list = [task('b', '2026-12-02'), task('a', '2026-12-01')];
    expect(list.sort(compareTasks).map((t) => t.title)).toEqual(['a', 'b']);
  });

  it('breaks ties by priority (high → low), then title', () => {
    const d = '2026-12-01';
    const list = [task('z', d, 'low'), task('m', d, 'high'), task('b', d, 'medium'), task('a', d, 'medium')];
    expect(list.sort(compareTasks).map((t) => t.title)).toEqual(['m', 'a', 'b', 'z']);
  });
});

describe('taskService', () => {
  async function setup() {
    const taskRepository = new InMemoryRepository();
    const courseRepository = new InMemoryRepository();
    const eventBus = new EventBus();
    const service = createTaskService({ taskRepository, courseRepository, eventBus });
    const course = await courseRepository.create({ userId: 'u1', name: 'Bio', deletedAt: null });
    return { service, taskRepository, courseRepository, eventBus, course };
  }

  const input = (courseId) => ({
    title: '  Lab report  ',
    courseId,
    type: 'assignment',
    dueDate: '2026-12-01T17:00:00.000Z',
    estimatedHours: 3,
  });

  it('trims the title, converts dueDate to a Date and applies defaults', async () => {
    const { service, course } = await setup();
    const task = await service.create('u1', input(course.id));

    expect(task.title).toBe('Lab report');
    expect(task.dueDate).toBeInstanceOf(Date);
    expect(task).toMatchObject({ priority: 'medium', completed: false, userId: 'u1' });
  });

  it('ignores fields the client must not set (mass-assignment protection)', async () => {
    const { service, course } = await setup();
    const task = await service.create('u1', { ...input(course.id), userId: 'u2', completed: true });
    expect(task.userId).toBe('u1');
    expect(task.completed).toBe(false);
  });

  it('rejects a deleted course', async () => {
    const { service, courseRepository, course } = await setup();
    await courseRepository.updateOne({ id: course.id }, { deletedAt: new Date() });
    await expect(service.create('u1', input(course.id))).rejects.toMatchObject({ statusCode: 422 });
  });

  it('soft-deletes tasks of a deleted course when COURSE_DELETED is published', async () => {
    const { service, eventBus, course } = await setup();
    await service.create('u1', input(course.id));
    await eventBus.publish(Events.COURSE_DELETED, {
      userId: 'u1',
      courseId: course.id,
      deletedAt: new Date(),
    });
    expect(await service.list('u1')).toHaveLength(0);
  });

  it('400 when an update contains no editable fields', async () => {
    const { service, course } = await setup();
    const task = await service.create('u1', input(course.id));
    await expect(service.update('u1', task.id, { foo: 'bar' })).rejects.toMatchObject({
      statusCode: 400,
    });
  });
});
