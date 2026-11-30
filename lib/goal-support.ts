import { getTheme } from "@/lib/themes";
import { formatDateTitle, toDateKey } from "@/lib/tasks";
import type { GoalDto } from "@/lib/goals";

export type GoalCoachPayload = {
  goals: GoalDto[];
  upcomingTasks: Array<{
    title: string;
    endDate: string;
    completed: boolean;
    theme: string;
  }>;
};

export function buildGoalSupportPrompt(payload: GoalCoachPayload) {
  const today = formatDateTitle(toDateKey());

  const goalsBlock =
    payload.goals.length === 0
      ? "— целей пока нет"
      : payload.goals
          .map((goal) => {
            const tasks = goal.tasks
              .map(
                (task) =>
                  `  • ${task.title}${task.completed ? " [сделано]" : ""} до ${task.endDate}`,
              )
              .join("\n");
            const target = goal.targetDate
              ? ` срок ${goal.targetDate}`
              : "";
            return `- «${goal.title}» (${goal.progress}%${target})\n${tasks || "  (задач нет)"}`;
          })
          .join("\n");

  const upcomingBlock =
    payload.upcomingTasks.length === 0
      ? "— на ближайшие дни пусто"
      : payload.upcomingTasks
          .map(
            (task) =>
              `- ${task.title} (${task.theme}), срок ${task.endDate}${task.completed ? ", готово" : ""}`,
          )
          .join("\n");

  return `Сегодня ${today}. Ты коуч TaskFlow. Пользователь сам управляет задачами — ты НЕ создаёшь и не переносишь их.
Верни ТОЛЬКО JSON: {"support":"...","nextStep":"..."}

support — до 180 символов: тёплое сообщение с отсылкой к уже сделанному в целях.
nextStep — до 140 символов: мягкое предложение следующего действия (можно отказаться).

Цели и прогресс:
${goalsBlock}

Ближайшие задачи (расписание/дедлайны):
${upcomingBlock}`;
}

export function formatUpcomingTasks(
  tasks: Array<{
    title: string;
    endDate: string;
    completed: boolean;
    themeId: string;
  }>,
  limit = 12,
) {
  return tasks.slice(0, limit).map((task) => ({
    title: task.title,
    endDate: task.endDate,
    completed: task.completed,
    theme: getTheme(task.themeId).label,
  }));
}

export function parseGoalSupportJson(text: string) {
  const trimmed = text.trim();
  const tryParse = (raw: string) => {
    const parsed = JSON.parse(raw) as {
      support?: unknown;
      nextStep?: unknown;
      advice?: unknown;
    };
    const support = String(parsed.support ?? "").trim();
    const nextStep = String(parsed.nextStep ?? parsed.advice ?? "").trim();
    if (!support) return null;
    return { support, nextStep };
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