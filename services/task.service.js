import Task from '../models/task.schema.js';

const ALLOWED_TASK_FIELDS = [
  'title',
  'description',
  'state',
  'priority',
  'due_date',
];

const pickAllowedFields = (body) => {
  if (!body || typeof body !== 'object') {
    return {};
  }

  const picked = {};

  for (const field of ALLOWED_TASK_FIELDS) {
    if (body[field] !== undefined) {
      picked[field] = body[field];
    }
  }

  return picked;
};

export const createTask = async (body, userId) => {
  const allowedData = pickAllowedFields(body);

  const task = await Task.create({
    ...allowedData,
    created_by: userId,
  });

  return task;
};

export const getTasksForUser = async (userId, query = {}) => {
  const filter = { created_by: userId };

  if (query.state) {
    filter.state = query.state;
  }

  if (query.priority) {
    filter.priority = query.priority;
  }

  const tasks = await Task.find(filter).sort({ createdAt: -1 });
  return tasks;
};

export const getTaskById = async (taskId, userId) => {
  const task = await Task.findOne({ _id: taskId, created_by: userId });
  return task;
};

export const updateTaskForUser = async (taskId, userId, body) => {
  const allowedUpdates = pickAllowedFields(body);

  const task = await Task.findOneAndUpdate(
    { _id: taskId, created_by: userId },
    allowedUpdates,
    { new: true, runValidators: true }
  );

  return task;
};

export const deleteTaskForUser = async (taskId, userId) => {
  const task = await Task.findOneAndDelete({
    _id: taskId,
    created_by: userId,
  });

  return task;
};