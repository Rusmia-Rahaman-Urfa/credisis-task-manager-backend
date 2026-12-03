import * as taskService from '../services/task.service';
import ApiError from '../utils/ApiError';
import catchAsync from '../utils/catchAsync';
import sendResponse from '../utils/sendResponse';

const ALLOWED_TASK_FIELDS = [
  'title',
  'description',
  'state',
  'priority',
  'due_date',
] as const;

export const createTask = catchAsync(async (req, res) => {
  const task = await taskService.createTask(req.body, req.user!._id);

  return sendResponse(res, {
    statusCode: 201,
    message: 'Task created successfully',
    data: task,
  });
});

export const getAllTasks = catchAsync(async (req, res) => {
  const tasks = await taskService.getTasksForUser(
    req.user!._id,
    req.query as taskService.TaskQuery
  );

  return sendResponse(res, {
    statusCode: 200,
    message: 'Tasks fetched successfully',
    data: tasks,
  });
});

export const getTaskById = catchAsync(async (req, res) => {
  const task = await taskService.getTaskById(
    String(req.params.id),
    req.user!._id
  );

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  return sendResponse(res, {
    statusCode: 200,
    message: 'Task fetched successfully',
    data: task,
  });
});

export const updateTask = catchAsync(async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const hasAllowedField = ALLOWED_TASK_FIELDS.some(
    (field) => body[field] !== undefined
  );

  if (!hasAllowedField) {
    throw new ApiError(400, 'Nothing to update');
  }

  const task = await taskService.updateTaskForUser(
    String(req.params.id),
    req.user!._id,
    body
  );

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  return sendResponse(res, {
    statusCode: 200,
    message: 'Task updated successfully',
    data: task,
  });
});

export const deleteTask = catchAsync(async (req, res) => {
  const task = await taskService.deleteTaskForUser(
    String(req.params.id),
    req.user!._id
  );

  if (!task) {
    throw new ApiError(404, 'Task not found');
  }

  return sendResponse(res, {
    statusCode: 200,
    message: 'Task deleted successfully',
    data: null,
  });
});
