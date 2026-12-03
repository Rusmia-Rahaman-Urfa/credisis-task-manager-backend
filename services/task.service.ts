import type { Types } from 'mongoose';
import Task, {
  type ITask,
  type TaskDocument,
  type TaskPriority,
  type TaskState,
} from '../models/task.schema';

const ALLOWED_TASK_FIELDS = [
  'title',
  'description',
  'state',
  'priority',
  'due_date',
] as const;

type AllowedTaskField = (typeof ALLOWED_TASK_FIELDS)[number];
type TaskPayload = Partial<Pick<ITask, AllowedTaskField>>;

export interface TaskQuery {
  state?: TaskState;
  priority?: TaskPriority;
}

const pickAllowedFields = (body: Record<string, unknown>): TaskPayload => {
  if (!body || typeof body !== 'object') {
    return {};
  }

  const picked: Record<string, unknown> = {};

  for (const field of ALLOWED_TASK_FIELDS) {
    if (body[field] !== undefined) {
      picked[field] = body[field];
    }
  }

  return picked as TaskPayload;
};

export const createTask = async (
  body: Record<string, unknown>,
  userId: Types.ObjectId
): Promise<TaskDocument> => {
  const allowedData = pickAllowedFields(body);

  const task = await Task.create({
    ...allowedData,
    created_by: userId,
  });

  return task;
};

export const getTasksForUser = async (
  userId: Types.ObjectId,
  query: TaskQuery = {}
): Promise<TaskDocument[]> => {
  const filter: {
    created_by: Types.ObjectId;
    state?: TaskState;
    priority?: TaskPriority;
  } = { created_by: userId };

  if (query.state) {
    filter.state = query.state;
  }

  if (query.priority) {
    filter.priority = query.priority;
  }

  const tasks = await Task.find(filter).sort({ createdAt: -1 });
  return tasks;
};

export const getTaskById = async (
  taskId: string,
  userId: Types.ObjectId
): Promise<TaskDocument | null> => {
  const task = await Task.findOne({ _id: taskId, created_by: userId });
  return task;
};

export const updateTaskForUser = async (
  taskId: string,
  userId: Types.ObjectId,
  body: Record<string, unknown>
): Promise<TaskDocument | null> => {
  const allowedUpdates = pickAllowedFields(body);

  const task = await Task.findOneAndUpdate(
    { _id: taskId, created_by: userId },
    allowedUpdates,
    { new: true, runValidators: true }
  );

  return task;
};

export const deleteTaskForUser = async (
  taskId: string,
  userId: Types.ObjectId
): Promise<TaskDocument | null> => {
  const task = await Task.findOneAndDelete({
    _id: taskId,
    created_by: userId,
  });

  return task;
};
