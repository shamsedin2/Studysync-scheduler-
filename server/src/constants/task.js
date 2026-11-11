/**
 * Task enums shared by the model, validators and services so the allowed
 * values are defined in exactly one place.
 */
const TASK_TYPES = Object.freeze(['assignment', 'exam', 'project', 'reading']);
const PRIORITIES = Object.freeze(['low', 'medium', 'high']);
const PRIORITY_RANK = Object.freeze({ high: 0, medium: 1, low: 2 });

module.exports = { TASK_TYPES, PRIORITIES, PRIORITY_RANK };
