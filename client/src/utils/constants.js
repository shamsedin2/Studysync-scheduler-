/** Course colour palette — each passes 3:1 contrast against white for the colour spine. */
export const COURSE_COLORS = [
  { value: '#4f63d8', name: 'Indigo' },
  { value: '#0e9384', name: 'Teal' },
  { value: '#d9503f', name: 'Coral' },
  { value: '#c47f00', name: 'Amber' },
  { value: '#8a4fd8', name: 'Violet' },
  { value: '#1f7fc4', name: 'Sky' },
  { value: '#c23f7a', name: 'Magenta' },
  { value: '#4c8a2f', name: 'Moss' },
];

export const TASK_TYPES = [
  { value: 'assignment', label: 'Assignment' },
  { value: 'exam', label: 'Exam' },
  { value: 'project', label: 'Project' },
  { value: 'reading', label: 'Reading' },
];

export const PRIORITIES = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

/** Study-plan strategies (SSS-5). Ids match the API's Strategy objects. */
export const PLAN_STRATEGIES = [
  {
    value: 'balanced',
    label: 'Balanced',
    description: 'A little of each task every day, spread evenly until it is due.',
  },
  {
    value: 'deadline',
    label: 'Deadline first',
    description: 'Finish whatever is due soonest before starting the next thing.',
  },
  {
    value: 'priority',
    label: 'Priority first',
    description: 'High-priority work gets your hours first, then by due date.',
  },
];
