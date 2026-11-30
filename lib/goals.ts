import type { Goal, GoalTask, Task } from "@prisma/client";

export type GoalTaskDto = Pick<
  Task,
  | "id"
  | "title"
  | "description"
  | "completed"
  | "endDate"
  | "startDate"
  | "priority"
  | "themeId"
>;

export type GoalDto = Pick<
  Goal,
  "id" | "title" | "description" | "targetDate" | "progress"
> & {
  tasks: GoalTaskDto[];
};

export function serializeGoal(
  goal: Goal & {
    links: Array<GoalTask & { task: Task }>;
  },
): GoalDto {
  const tasks = [...goal.links]
    .sort((a, b) => a.sortKey - b.sortKey || a.createdAt.getTime() - b.createdAt.getTime())
    .map((link) => ({
      id: link.task.id,
      title: link.task.title,
      description: link.task.description,
      completed: link.task.completed,
      endDate: link.task.endDate,
      startDate: link.task.startDate,
      priority: link.task.priority,
      themeId: link.task.themeId,
    }));

  return {
    id: goal.id,
    title: goal.title,
    description: goal.description,
    targetDate: goal.targetDate,
    progress: goal.progress,
    tasks,
  };
}