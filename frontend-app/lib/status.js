// The lanes of the board, in display order, with their human-readable labels
export const STATUSES = ['needs-feedback', 'backlog', 'todo', 'in-progress', 'done', 'cancel'];

export const STATUS_LABELS = {
  'needs-feedback': 'Needs Feedback',
  backlog: 'Backlog',
  todo: 'To Do',
  'in-progress': 'In Progress',
  done: 'Done',
  cancel: 'Cancelled',
};

// Unknown or missing statuses are shown in the Backlog lane
export const statusKey = status => (STATUSES.includes(status) ? status : 'backlog');
export const statusLabel = status => STATUS_LABELS[statusKey(status)];
