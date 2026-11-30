import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  buildCoachContext,
  buildFullCoachPrompt,
  buildSupportOnlyPrompt,
  parseCoachJson,
  pickFallbackSupport,
} from "@/lib/day-coach";
import { ollamaChat } from "@/lib/ollama";
import { prisma } from "@/lib/prisma";
import { parseDateKey } from "@/lib/tasks";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Нужен вход" }, { status: 401 });
  }

  let dateKey: string;
  try {
    const body = await request.json();
    dateKey = String(body.dateKey ?? "").trim();
  } catch {
    return NextResponse.json({ error: "Некорректное тело запроса" }, { status: 400 });
  }

  if (!parseDateKey(dateKey)) {
    return NextResponse.json({ error: "Некорректная дата" }, { status: 400 });
  }

  const tasks = await prisma.task.findMany({
    where: { userId: session.userId },
    select: {
      id: true,
      title: true,
      description: true,
      themeId: true,
      priority: true,
      completed: true,
      startDate: true,
      endDate: true,
    },
  });

  const ctx = buildCoachContext(dateKey, tasks);

  const system = {
    role: "system" as const,
    content:
      "Ты отвечаешь строго в формате JSON на русском языке. Без пояснений вне JSON.",
  };

  try {
    if (ctx.personalized) {
      const raw = await ollamaChat([
        system,
        { role: "user", content: buildFullCoachPrompt(ctx) },
      ]);
      const parsed = parseCoachJson(raw);
      if (parsed) {
        return NextResponse.json({
          support: parsed.support,
          advice: parsed.advice || null,
          personalized: true,
          source: "ollama",
        });
      }
    } else {
      const raw = await ollamaChat([
        system,
        { role: "user", content: buildSupportOnlyPrompt(ctx) },
      ]);
      const parsed = parseCoachJson(raw);
      if (parsed) {
        return NextResponse.json({
          support: parsed.support,
          advice: null,
          personalized: false,
          source: "ollama",
        });
      }
    }
  } catch (error) {
    console.error("[day-coach] ollama error", error);
  }

  return NextResponse.json({
    support: pickFallbackSupport(),
    advice: ctx.personalized
      ? "Разбей крупные задачи на куски по 25 минут — так легче не выгореть."
      : null,
    personalized: ctx.personalized,
    source: "fallback",
  });
}