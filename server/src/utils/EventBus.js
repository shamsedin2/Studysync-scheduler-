/**
 * Design pattern: **Observer** (publish / subscribe).
 *
 * Services publish domain events ("course.deleted") without knowing who
 * listens. Other services subscribe to react to them. This keeps modules
 * decoupled: CourseService does not import TaskService, yet deleting a course
 * still soft-deletes its tasks.
 *
 * In Sprint 2/3 the same bus will let the Google Calendar sync and reminder
 * job react to task changes without touching the task code.
 *
 * Unlike Node's EventEmitter, `publish` awaits async subscribers, so the HTTP
 * response is only sent after every side-effect has finished (or failed).
 */
class EventBus {
  constructor() {
    this.subscribers = new Map();
  }

  /** Register a handler. Returns a function that unsubscribes it. */
  subscribe(eventName, handler) {
    if (!this.subscribers.has(eventName)) this.subscribers.set(eventName, new Set());
    this.subscribers.get(eventName).add(handler);
    return () => this.subscribers.get(eventName)?.delete(handler);
  }

  /** Notify every subscriber of `eventName` and wait for all of them. */
  async publish(eventName, payload) {
    const handlers = [...(this.subscribers.get(eventName) || [])];
    await Promise.all(handlers.map((handler) => handler(payload)));
  }

  listenerCount(eventName) {
    return this.subscribers.get(eventName)?.size || 0;
  }
}

const Events = Object.freeze({
  COURSE_DELETED: 'course.deleted',
});

module.exports = { EventBus, Events };
