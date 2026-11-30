import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { recomputeGoalProgress } from "@/lib/goal-progress";
import { serializeGoal } from "@/lib/goals";
import { prisma } from "@/lib/prisma";
import { parseDateKey, toDateKey } from "@/lib/tasks";
import { TASK_THEMES } from "@/lib/themes";

type Params = { params: Promise<{ id: string }> };

async function requireGoal(id: string, userId: string) {
  return prisma.goal.findFirst({ where: { id, userId } });
}

export async function POST(request: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Нужен вход" }, { status: 401 });
  }

  const { id: goalId } = await params;
  const goal = await requireGoal(goalId, session.userId);
  if (!goal) {
    return NextResponse.json({ error: "Цель не найдена" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const taskId = body.taskId ? String(body.taskId).trim() : "";
    const sortKey = Number(body.sortKey ?? 0);

    let linkedTaskId = taskId;

    if (!linkedTaskId && body.task) {
      const title = String(body.task.title ?? "").trim();
      const description = String(body.task.description ?? "").trim();
      const startDate =
        String(body.task.startDate ?? "").trim() || toDateKey();
      const endDate =
        String(body.task.endDate ?? "").trim() || startDate;
      const priority = Number(body.task.priority ?? 1);
      const themeId = String(body.task.themeId ?? TASK_THEMES[0].id);

      if (!title) {
        return NextResponse.json({ error: "Введите задание" }, { status: 400 });
      }
      if (!parseDateKey(startDate) || !parseDateKey(endDate)) {
        return NextResponse.json({ error: "Некорректная дата" }, { status: 400 });
      }
      if (![1, 2, 3].includes(priority)) {
        return NextResponse.json({ error: "Важность 1–3" }, { status: 400 });
      }
      if (!TASK_THEMES.some((theme) => theme.id === themeId)) {
        return NextResponse.json({ error: "Неизвестная тема" }, { status: 400 });
      }

      const created = await prisma.task.create({
        data: {
          userId: session.userId,
          title,
          description,
          startDate,
          endDate,
          priority,
          themeId,
        },
      });
      linkedTaskId = created.id;
    }

    if (!linkedTaskId) {
      return NextResponse.json(
        { error: "Укажите taskId или новую задачу" },
        { status: 400 },
      );
    }

    const task = await prisma.task.findFirst({
      where: { id: linkedTaskId, userId: session.userId },
    });
    if (!task) {
      return NextResponse.json({ error: "Задача не найдена" }, { status: 404 });
    }

    await prisma.goalTask.upsert({
      where: { goalId_taskId: { goalId, taskId: linkedTaskId } },
      create: { goalId, taskId: linkedTaskId, sortKey },
      update: { sortKey },
    });

    await recomputeGoalProgress(prisma, goalId);

    const updated = await prisma.goal.findUniqueOrThrow({
      where: { id: goalId },
      include: { links: { include: { task: true } } },
    });

    return NextResponse.json({ goal: serializeGoal(updated) });
  } catch {
    return NextResponse.json({ error: "Не удалось привязать задачу" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Нужен вход" }, { status: 401 });
  }

  const { id: goalId } = await params;
  const goal = await requireGoal(goalId, session.userId);
  if (!goal) {
    return NextResponse.json({ error: "Цель не найдена" }, { status: 404 });
  }

  const url = new URL(request.url);
  const taskId = url.searchParams.get("taskId")?.trim() ?? "";
  if (!taskId) {
    return NextResponse.json({ error: "Нужен taskId" }, { status: 400 });
  }

  await prisma.goalTask.deleteMany({ where: { goalId, taskId } });
  await recomputeGoalProgress(prisma, goalId);

  const updated = await prisma.goal.findUniqueOrThrow({
    where: { id: goalId },
    include: { links: { include: { task: true } } },
  });

  return NextResponse.json({ goal: serializeGoal(updated) });
}