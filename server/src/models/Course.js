const mongoose = require('mongoose');

/**
 * courses collection — belongs to a user, has many tasks (SSS-3).
 * Courses are soft-deleted (deletedAt) so an accidental delete can be
 * recovered, as planned in the risk analysis ("Data loss" mitigation).
 */
const courseSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    color: { type: String, required: true, match: /^#[0-9a-fA-F]{6}$/ },
    creditHours: { type: Number, required: true, min: 0, max: 12 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// NFR-4: every query is scoped to one user
courseSchema.index({ userId: 1, deletedAt: 1 });

module.exports = mongoose.models.Course || mongoose.model('Course', courseSchema);
