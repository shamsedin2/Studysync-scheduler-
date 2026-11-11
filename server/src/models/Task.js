const mongoose = require('mongoose');

const { TASK_TYPES, PRIORITIES } = require('../constants/task');

/**
 * tasks collection — belongs to a course and a user (SSS-4).
 * In Sprint 2 the scheduling engine will split `estimatedHours` into
 * studySessions before `dueDate`.
 */
const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: [...TASK_TYPES], required: true },
    dueDate: { type: Date, required: true },
    priority: { type: String, enum: [...PRIORITIES], default: 'medium' },
    estimatedHours: { type: Number, required: true, min: 0.5, max: 200 },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// NFR-4: indexes on userId and dueDate (task list is always "my tasks by due date")
taskSchema.index({ userId: 1, dueDate: 1 });
taskSchema.index({ userId: 1, courseId: 1 });

module.exports = mongoose.models.Task || mongoose.model('Task', taskSchema);
