import { NextResponse } from "next/server";
import { pickFallbackNextStep, pickFallbackSupport } from "@/lib/day-coach";
import {
  buildGoalSupportPrompt,
  formatUpcomingTasks,
  parseGoalSupportJson,
} from "@/lib/goal-support";
import { serializeGoal } from "@/lib/goals";
import { getSession } from "@/lib/auth";
import { canUseCoachModel, coachChat } from "@/lib/coach-chat";
import { prisma } from "@/lib/prisma";
import { toDateKey } from "@/lib/tasks";

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Нужен вход" }, { status: 401 });
  }

  const goalsRaw = await prisma.goal.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: "asc" },
    include: { links: { include: { task: true } } },
  });
  const goals = goalsRaw.map(serializeGoal);

  const today = toDateKey();
  const tasks = await prisma.task.findMany({
    where: { userId: session.userId, completed: false, endDate: { gte: today } },
    orderBy: [{ endDate: "asc" }, { priority: "desc" }],
    take: 15,
  });

  const payload = {
    goals,
    upcomingTasks: formatUpcomingTasks(tasks),
  };

  const system = {
    role: "system" as const,
    content: "Отвечай строго JSON на русском.",
  };

  if (canUseCoachModel()) {
    try {
      const raw = await coachChat([
        system,
        { role: "user", content: buildGoalSupportPrompt(payload) },
      ]);
      const parsed = parseGoalSupportJson(raw);
      if (parsed) {
        return NextResponse.json({
          support: parsed.support,
          nextStep: parsed.nextStep || null,
        });
      }
    } catch (error) {
      console.error("[goal-support] coach model", error);
    }
  }

  const doneInGoals = goals
    .flatMap((g) => g.tasks)
    .find((task) => task.completed);
  const nextOpen = tasks[0];

  return NextResponse.json({
    support: doneInGoals
      ? `Ты уже отметил «${doneInGoals.title}» — это реальный шаг к цели.`
      : pickFallbackSupport(),
    nextStep: nextOpen
      ? `Можно взяться за «${nextOpen.title}» — срок ${nextOpen.endDate}.`
      : pickFallbackNextStep(),
  });
}