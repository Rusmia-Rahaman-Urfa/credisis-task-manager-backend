export type TaskState = 'pending' | 'in_progress' | 'completed';

export type CompletionTask = {
  state: TaskState;
};

export type TaskModel = {
  findAll(): CompletionTask[];
};

export type TaskCompletionRate = {
  totalTasks: number;
  completedTasks: number;
  incompleteTasks: number;
  completionRate: number;
};

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string } };

export function getTaskCompletionRate(
  model: TaskModel
): ApiResponse<TaskCompletionRate> {
  const tasks = model.findAll();
  const completedTasks = tasks.filter(
    (task) => task.state === 'completed'
  ).length;
  const totalTasks = tasks.length;

  return {
    success: true,
    data: {
      totalTasks,
      completedTasks,
      incompleteTasks: totalTasks - completedTasks,
      completionRate:
        totalTasks === 0
          ? 0
          : Math.round((completedTasks / totalTasks) * 10000) / 100,
    },
  };
}
