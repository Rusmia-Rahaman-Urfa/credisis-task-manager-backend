import * as taskService from '../services/task.service.js';
import ApiError from '../utils/ApiError.js';
import catchAsync from '../utils/catchAsync.js';
import sendResponse from '../utils/sendResponse.js';

const ALLOWED_TASK_FIELDS = [
    'title',
    'description',
    'state',
    'priority',
    'due_date',
];

export const createTask = catchAsync(async (req, res) => {
    const body = req.body || {};

    if (typeof body.title !== 'string' || !body.title.trim()) {
        throw new ApiError(400, 'Title is required and must be a non-empty string');
    }

    if (body.description !== undefined && typeof body.description !== 'string') {
        throw new ApiError(400, 'Description must be a string');
    }

    const task = await taskService.createTask(req.body, req.user._id);

    return sendResponse(res, {
        statusCode: 201,
        message: 'Task created successfully',
        data: task,
    });
});

export const getAllTasks = catchAsync(async (req, res) => {
    const tasks = await taskService.getTasksForUser(req.user._id, req.query);

    return sendResponse(res, {
        statusCode: 200,
        message: 'Tasks fetched successfully',
        data: tasks,
    });
});

export const getTaskById = catchAsync(async (req, res) => {
    const task = await taskService.getTaskById(req.params.id, req.user._id);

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
    const body = req.body || {};
    const hasAllowedField = ALLOWED_TASK_FIELDS.some(
        (field) => body[field] !== undefined
    );

    if (!hasAllowedField) {
        throw new ApiError(400, 'Nothing to update');
    }

    const task = await taskService.updateTaskForUser(
        req.params.id,
        req.user._id,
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
    const task = await taskService.deleteTaskForUser(req.params.id, req.user._id);

    if (!task) {
        throw new ApiError(404, 'Task not found');
    }

    return sendResponse(res, {
        statusCode: 200,
        message: 'Task deleted successfully',
        data: null,
    });
});