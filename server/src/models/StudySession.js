const mongoose = require('mongoose');

/**
 * studySessions collection (SSS-8): one completed focus period.
 * Logged minutes count toward a task's estimate, so the study plan only
 * schedules the time that is still left, and they feed the progress charts
 * (SSS-10). courseId is copied from the task so stats need no join.
 */
const studySessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
    startedAt: { type: Date, required: true },
    minutes: { type: Number, required: true, min: 1, max: 240 },
  },
  { timestamps: true }
);

// Stats and the plan always read "my sessions", usually for a date range
studySessionSchema.index({ userId: 1, startedAt: -1 });

module.exports = mongoose.models.StudySession || mongoose.model('StudySession', studySessionSchema);
