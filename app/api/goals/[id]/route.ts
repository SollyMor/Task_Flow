import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serializeGoal } from "@/lib/goals";
import { prisma } from "@/lib/prisma";
import { parseDateKey } from "@/lib/tasks";

type Params = { params: Promise<{ id: string }> };

async function requireGoal(id: string, userId: string) {
  const goal = await prisma.goal.findFirst({
    where: { id, userId },
    include: { links: { include: { task: true } } },
  });
  return goal;
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Нужен вход" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await requireGoal(id, session.userId);
  if (!existing) {
    return NextResponse.json({ error: "Не найдено" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const data: { title?: string; description?: string; targetDate?: string } = {};

    if (body.title !== undefined) {
      const title = String(body.title).trim();
      if (!title) {
        return NextResponse.json({ error: "Введите название" }, { status: 400 });
      }
      data.title = title;
    }

    if (body.description !== undefined) {
      data.description = String(body.description).trim();
    }

    if (body.targetDate !== undefined) {
      const targetDate = String(body.targetDate).trim();
      if (targetDate && !parseDateKey(targetDate)) {
        return NextResponse.json({ error: "Некорректный срок" }, { status: 400 });
      }
      data.targetDate = targetDate;
    }

    const goal = await prisma.goal.update({
      where: { id },
      data,
      include: { links: { include: { task: true } } },
    });

    return NextResponse.json({ goal: serializeGoal(goal) });
  } catch {
    return NextResponse.json({ error: "Не удалось обновить" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Нужен вход" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await requireGoal(id, session.userId);
  if (!existing) {
    return NextResponse.json({ error: "Не найдено" }, { status: 404 });
  }

  await prisma.goal.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}