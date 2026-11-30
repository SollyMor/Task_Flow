"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import type { GoalDto } from "@/lib/goals";
import { notifyTasksChanged } from "@/lib/client-events";
import {
  inputClassName,
  modalBackdropClassName,
  modalCardClassName,
  smallButtonClassName,
} from "@/lib/ui";
import { TASK_THEMES } from "@/lib/themes";
import { toDateKey } from "@/lib/tasks";

type AllTask = {
  id: string;
  title: string;
  completed: boolean;
};

const goalCardClassName =
  "flex min-h-[220px] flex-col rounded-[6px] border-2 border-[#F8F6E7] bg-[#191919] p-5 shadow-[4px_4px_0_0_#49644E]";

function CheckRow({
  label,
  done,
  onToggle,
}: {
  label: string;
  done: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="flex items-start gap-3 py-1.5">
      <button
        type="button"
        onClick={onToggle}
        className={`font-zen mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border-2 border-[#F8F6E7] text-sm ${
          done ? "bg-[#49644E] text-[#F8F6E7]" : "bg-transparent text-transparent"
        }`}
        aria-label={done ? "Снять отметку" : "Отметить выполненным"}
      >
        V
      </button>
      <span
        className={`font-zen text-base leading-snug ${
          done ? "text-[#F8F6E7]/45 line-through" : "text-[#F8F6E7]"
        }`}
      >
        {label}
      </span>
    </li>
  );
}

export default function GoalsPanel() {
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [allTasks, setAllTasks] = useState<AllTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [taskModalGoalId, setTaskModalGoalId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [goalTitle, setGoalTitle] = useState("");
  const [goalDescription, setGoalDescription] = useState("");
  const [goalTargetDate, setGoalTargetDate] = useState("");

  const [linkMode, setLinkMode] = useState<"new" | "existing">("new");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskEndDate, setTaskEndDate] = useState(() => toDateKey());
  const [existingTaskId, setExistingTaskId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [goalsRes, tasksRes] = await Promise.all([
        fetch("/api/goals"),
        fetch("/api/tasks"),
      ]);

      if (!goalsRes.ok) {
        const text = await goalsRes.text();
        let message = "Не удалось загрузить цели";
        try {
          const parsed = JSON.parse(text) as { error?: string };
          if (parsed.error) message = parsed.error;
        } catch {
          if (text.trim()) message = text.slice(0, 200);
        }
        setError(message);
        setGoals([]);
      } else {
        const goalsJson = (await goalsRes.json()) as { goals?: GoalDto[] };
        setGoals(goalsJson.goals ?? []);
      }

      if (tasksRes.ok) {
        const tasksJson = (await tasksRes.json()) as { tasks?: AllTask[] };
        setAllTasks(tasksJson.tasks ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function replaceGoal(next: GoalDto) {
    setGoals((prev) => {
      const index = prev.findIndex((g) => g.id === next.id);
      if (index < 0) return [...prev, next];
      const copy = [...prev];
      copy[index] = next;
      return copy;
    });
  }

  async function handleCreateGoal(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: goalTitle,
          description: goalDescription,
          targetDate: goalTargetDate,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Ошибка");
        return;
      }
      setGoals((prev) => [...prev, data.goal]);
      setGoalModalOpen(false);
      setGoalTitle("");
      setGoalDescription("");
      setGoalTargetDate("");
    } finally {
      setSaving(false);
    }
  }

  async function toggleTask(taskId: string, completed: boolean) {
    const response = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !completed }),
    });
    const data = await response.json();
    if (!response.ok) return;
    notifyTasksChanged();
    setAllTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: data.task.completed } : t)),
    );
    await load();
  }

  async function handleAddTask(event: FormEvent) {
    event.preventDefault();
    if (!taskModalGoalId) return;
    setSaving(true);
    setError("");
    try {
      const body =
        linkMode === "existing"
          ? { taskId: existingTaskId }
          : {
              task: {
                title: taskTitle,
                endDate: taskEndDate,
                startDate: taskEndDate,
                priority: 2,
                themeId: TASK_THEMES[0].id,
              },
            };

      const response = await fetch(`/api/goals/${taskModalGoalId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Ошибка");
        return;
      }
      replaceGoal(data.goal);
      notifyTasksChanged();
      setTaskModalGoalId(null);
      setTaskTitle("");
      setExistingTaskId("");
      await load();
    } finally {
      setSaving(false);
    }
  }

  function openTaskModal(goalId: string) {
    setTaskModalGoalId(goalId);
    setLinkMode("new");
    setError("");
    setTaskTitle("");
    setTaskEndDate(toDateKey());
    setExistingTaskId("");
  }

  const linkedIds = new Set(
    goals.flatMap((goal) => goal.tasks.map((task) => task.id)),
  );
  const unlinkedTasks = allTasks.filter((task) => !linkedIds.has(task.id));

  return (
    <div className="flex h-full w-full flex-col overflow-hidden px-10 pt-14 pb-8">
      <div className="mb-8 flex items-center gap-4">
        <h1 className="font-amatic text-5xl font-bold tracking-wide text-[#F8F6E7] uppercase">
          Цели
        </h1>
        <button
          type="button"
          onClick={() => {
            setGoalModalOpen(true);
            setError("");
          }}
          className="font-amatic flex h-10 w-10 items-center justify-center rounded-[3px] border-2 border-[#F8F6E7] text-3xl text-[#F8F6E7] shadow-[3px_3px_0_0_#49644E] transition-all hover:translate-x-px hover:translate-y-px hover:shadow-[2px_2px_0_0_#49644E]"
          aria-label="Новая цель"
        >
          +
        </button>
      </div>

      {error && !goalModalOpen && !taskModalGoalId ? (
        <p className="font-zen mb-4 text-sm text-red-400">{error}</p>
      ) : null}

      {loading ? (
        <p className="font-zen text-[#F8F6E7]/60">Загрузка…</p>
      ) : goals.length === 0 ? (
        <p className="font-zen max-w-md text-lg text-[#F8F6E7]/70">
          Создай цель — например «Подготовиться к стажировке» — и привяжи к ней
          задачи из расписания.
        </p>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 overflow-y-auto pr-2 md:grid-cols-2">
          {goals.map((goal) => (
            <article key={goal.id} className={goalCardClassName}>
              <div className="relative mb-3 w-full">
                <h2 className="font-amatic px-8 text-center text-3xl leading-tight text-[#F8F6E7]">
                  {goal.title}
                </h2>
                <span className="font-zen absolute top-0 right-0 text-xs text-[#49644E]">
                  {goal.progress}%
                </span>
              </div>
              {goal.description ? (
                <p className="font-zen mb-3 text-xs text-[#F8F6E7]/55">
                  {goal.description}
                </p>
              ) : null}
              {goal.targetDate ? (
                <p className="font-zen mb-3 text-xs text-[#F8F6E7]/45">
                  Желаемый срок: {goal.targetDate}
                </p>
              ) : null}

              <ul className="min-h-0 flex-1 overflow-y-auto">
                {goal.tasks.map((task) => (
                  <CheckRow
                    key={task.id}
                    label={task.title}
                    done={task.completed}
                    onToggle={() => void toggleTask(task.id, task.completed)}
                  />
                ))}
              </ul>

              <button
                type="button"
                onClick={() => openTaskModal(goal.id)}
                className="font-amatic mt-3 self-start text-2xl text-[#F8F6E7]/80 hover:text-[#F8F6E7]"
                aria-label="Добавить задачу к цели"
              >
                +
              </button>
            </article>
          ))}
        </div>
      )}

      {goalModalOpen ? (
        <div className={modalBackdropClassName} onClick={() => setGoalModalOpen(false)}>
          <form
            className={`${modalCardClassName} max-w-md`}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateGoal}
          >
            <h3 className="font-amatic text-3xl text-[#F8F6E7]">Новая цель</h3>
            <input
              className={inputClassName}
              placeholder="Название"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              required
            />
            <textarea
              className={`${inputClassName} min-h-[80px]`}
              placeholder="Описание (необязательно)"
              value={goalDescription}
              onChange={(e) => setGoalDescription(e.target.value)}
            />
            <input
              type="date"
              className={inputClassName}
              value={goalTargetDate}
              onChange={(e) => setGoalTargetDate(e.target.value)}
            />
            {error ? (
              <p className="font-zen text-sm text-red-400">{error}</p>
            ) : null}
            <ModalActions saving={saving} onCancel={() => setGoalModalOpen(false)} />
          </form>
        </div>
      ) : null}

      {taskModalGoalId ? (
        <div
          className={modalBackdropClassName}
          onClick={() => setTaskModalGoalId(null)}
        >
          <form
            className={`${modalCardClassName} max-w-md`}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddTask}
          >
            <h3 className="font-amatic text-3xl text-[#F8F6E7]">Задача к цели</h3>
            <div className="flex gap-2">
              <button
                type="button"
                className={`${smallButtonClassName} flex-1 ${linkMode === "new" ? "bg-[#49644E]" : ""}`}
                onClick={() => setLinkMode("new")}
              >
                Новая
              </button>
              <button
                type="button"
                className={`${smallButtonClassName} flex-1 ${linkMode === "existing" ? "bg-[#49644E]" : ""}`}
                onClick={() => setLinkMode("existing")}
              >
                Из списка
              </button>
            </div>

            {linkMode === "new" ? (
              <>
                <input
                  className={inputClassName}
                  placeholder="Название задачи"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  required
                />
                <input
                  type="date"
                  className={inputClassName}
                  value={taskEndDate}
                  onChange={(e) => setTaskEndDate(e.target.value)}
                  required
                />
              </>
            ) : (
              <select
                className={inputClassName}
                value={existingTaskId}
                onChange={(e) => setExistingTaskId(e.target.value)}
                required
              >
                <option value="">Выберите задачу</option>
                {unlinkedTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </select>
            )}

            {error ? (
              <p className="font-zen text-sm text-red-400">{error}</p>
            ) : null}
            <ModalActions saving={saving} onCancel={() => setTaskModalGoalId(null)} />
          </form>
        </div>
      ) : null}
    </div>
  );
}

function ModalActions({
  saving,
  onCancel,
}: {
  saving: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="flex gap-2">
      <button type="submit" disabled={saving} className={smallButtonClassName}>
        {saving ? "…" : "Сохранить"}
      </button>
      <button type="button" onClick={onCancel} className={smallButtonClassName}>
        Отмена
      </button>
    </div>
  );
}