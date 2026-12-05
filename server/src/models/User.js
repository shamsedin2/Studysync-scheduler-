const mongoose = require('mongoose');
const { STRATEGY_IDS, DEFAULT_STRATEGY } = require('../services/scheduling/strategies');

/**
 * users collection — one user owns many courses, tasks and study sessions.
 * Fields for later sprints (availableHoursPerDay, remindersEnabled,
 * googleTokens) are defined now so the schema matches the planning document
 * and no migration is needed in Sprint 2/3.
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true, // SSS-1: duplicate emails rejected
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: { type: String, required: true }, // bcrypt hash, never plain text
    availableHoursPerDay: { type: Number, default: 4, min: 1, max: 16 }, // SSS-5 daily study capacity
    planStrategy: { type: String, enum: [...STRATEGY_IDS], default: DEFAULT_STRATEGY }, // SSS-5
    remindersEnabled: { type: Boolean, default: true },
    googleTokens: { type: Object, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
