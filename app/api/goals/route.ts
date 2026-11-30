import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serializeGoal } from "@/lib/goals";
import { prisma } from "@/lib/prisma";
import { parseDateKey } from "@/lib/tasks";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Нужен вход" }, { status: 401 });
  }

  if (typeof prisma.goal?.findMany !== "function") {
    return NextResponse.json(
      {
        error:
          "База не обновлена. Остановите dev-сервер и выполните: npx prisma generate && npx prisma db push",
      },
      { status: 503 },
    );
  }

  const goals = await prisma.goal.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: "asc" },
    include: {
      links: { include: { task: true } },
    },
  });

  return NextResponse.json({
    goals: goals.map(serializeGoal),
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Нужен вход" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const description = String(body.description ?? "").trim();
    const targetDate = String(body.targetDate ?? "").trim();

    if (!title) {
      return NextResponse.json({ error: "Введите название цели" }, { status: 400 });
    }

    if (targetDate && !parseDateKey(targetDate)) {
      return NextResponse.json({ error: "Некорректный срок" }, { status: 400 });
    }

    const created = await prisma.goal.create({
      data: {
        userId: session.userId,
        title,
        description,
        targetDate,
      },
      include: {
        links: { include: { task: true } },
      },
    });

    return NextResponse.json({ goal: serializeGoal(created) });
  } catch {
    return NextResponse.json({ error: "Не удалось создать цель" }, { status: 500 });
  }
}