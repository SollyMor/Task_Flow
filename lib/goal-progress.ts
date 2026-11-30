import type { Prisma } from "@prisma/client";

type Db = Prisma.TransactionClient | Prisma.DefaultPrismaClient;

export async function recomputeGoalProgress(db: Db, goalId: string) {
  const links = await db.goalTask.findMany({
    where: { goalId },
    include: { task: { select: { completed: true } } },
  });

  const progress =
    links.length === 0
      ? 0
      : Math.round(
          (links.filter((link) => link.task.completed).length / links.length) *
            100,
        );

  await db.goal.update({
    where: { id: goalId },
    data: { progress },
  });
}

export async function recomputeGoalsForTask(db: Db, taskId: string) {
  const links = await db.goalTask.findMany({
    where: { taskId },
    select: { goalId: true },
  });
  for (const link of links) {
    await recomputeGoalProgress(db, link.goalId);
  }
}