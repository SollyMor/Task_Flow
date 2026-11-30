import { getTheme } from "@/lib/themes";
import {
  formatDateTitle,
  getTasksForDay,
  getWeekDateKeys,
  parseDateKey,
} from "@/lib/tasks";

export const DAY_COACH_ADVICE_THRESHOLD = 3;

export type CoachTask = {
  id: string;
  title: string;
  description: string;
  themeId: string;
  priority: number;
  completed: boolean;
  startDate: string;
  endDate: string;
};

const FALLBACK_SUPPORT = [
  "Ты уже здесь — значит, день точно может сложиться.",
  "Маленький шаг вперёд лучше, чем идеальный план без движения.",
  "Сегодня достаточно сделать главное, остальное подождёт.",
  "Дыши ровно: ты справляешься лучше, чем кажется.",
  "Твой ритм важнее чужих дедлайнов — держись своего.",
] as const;

export function pickFallbackSupport() {
  const index = Math.floor(Math.random() * FALLBACK_SUPPORT.length);
  return FALLBACK_SUPPORT[index];
}

export function taskActiveInWeek(
  task: Pick<CoachTask, "startDate" | "endDate" | "completed">,
  weekKeys: string[],
) {
  if (task.completed) return false;
  const weekStart = weekKeys[0];
  const weekEnd = weekKeys[6];
  return task.endDate >= weekStart && task.startDate <= weekEnd;
}

export function buildCoachContext(dateKey: string, tasks: CoachTask[]) {
  const anchor = parseDateKey(dateKey) ?? new Date();
  const weekKeys = getWeekDateKeys(anchor);
  const { overdue, due } = getTasksForDay(tasks, dateKey);
  const dayTasks = [...overdue, ...due];
  const weekTasks = tasks.filter((task) => taskActiveInWeek(task, weekKeys));

  const themeCounts = new Map<string, number>();
  for (const task of weekTasks) {
    const label = getTheme(task.themeId).label;
    themeCounts.set(label, (themeCounts.get(label) ?? 0) + 1);
  }

  const topThemes = [...themeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([label, count]) => `${label}: ${count}`)
    .join(", ");

  const formatTaskLine = (task: CoachTask, suffix: string) => {
    const theme = getTheme(task.themeId).label;
    const desc = task.description.trim();
    const extra = desc ? ` — ${desc.slice(0, 80)}` : "";
    return `- ${task.title}${extra} [${theme}, важность ${task.priority}]${suffix}`;
  };

  const dayLines = dayTasks.map((task) =>
    formatTaskLine(
      task,
      overdue.includes(task) ? " (просрочено)" : "",
    ),
  );

  const weekLines = weekTasks
    .slice(0, 12)
    .map((task) => formatTaskLine(task, ""));

  return {
    dateTitle: formatDateTitle(dateKey),
    dayCount: dayTasks.length,
    weekCount: weekTasks.length,
    personalized: dayTasks.length >= DAY_COACH_ADVICE_THRESHOLD,
    dayLines,
    weekLines,
    topThemes,
    weekRange: `${weekKeys[0]} … ${weekKeys[6]}`,
  };
}

export function parseCoachJson(text: string) {
  const trimmed = text.trim();
  const tryParse = (raw: string) => {
    const parsed = JSON.parse(raw) as { support?: unknown; advice?: unknown };
    const support = String(parsed.support ?? "").trim();
    const advice = String(parsed.advice ?? "").trim();
    if (!support) return null;
    return { support, advice };
  };

  try {
    return tryParse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return tryParse(match[0]);
    } catch {
      return null;
    }
  }
}

export function buildSupportOnlyPrompt(ctx: ReturnType<typeof buildCoachContext>) {
  return `Ты доброжелательный коуч приложения TaskFlow для студента.
Верни ТОЛЬКО JSON без markdown: {"support":"..."}
support — одна короткая поддерживающая фраза на русском (до 130 символов), без морализаторства и без упоминания ИИ.
День: ${ctx.dateTitle}. Заданий на сегодня: ${ctx.dayCount}.`;
}

export function buildFullCoachPrompt(ctx: ReturnType<typeof buildCoachContext>) {
  const dayBlock =
    ctx.dayLines.length > 0
      ? ctx.dayLines.join("\n")
      : "— заданий на сегодня нет";
  const weekBlock =
    ctx.weekLines.length > 0 ? ctx.weekLines.join("\n") : "— на неделе пусто";

  return `Ты тёплый коуч TaskFlow. Студент видит экран «День».
Верни ТОЛЬКО JSON: {"support":"...","advice":"..."}

support — до 150 символов: отметь нагрузку на неделю/день, предметы из названий задач (физика, математика и т.д.), поддержи («ты справишься», «ты умничка» уместно).
advice — до 120 символов: один практичный совет (отдых, не зацикливаться на оценках, разбить задачи), дружелюбно.

День: ${ctx.dateTitle}
Заданий сегодня: ${ctx.dayCount}
Неделя ${ctx.weekRange}, активных задач: ${ctx.weekCount}
Темы недели: ${ctx.topThemes || "не указаны"}

Сегодня:
${dayBlock}

Неделя (фрагмент):
${weekBlock}`;
}