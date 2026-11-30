"use client";

import { TASKS_CHANGED_EVENT } from "@/lib/client-events";
import { useEffect, useRef, useState } from "react";

type CoachResponse = {
  support: string;
  advice: string | null;
  personalized: boolean;
  source?: string;
};

type DayCoachPanelProps = {
  dateKey: string;
};

const cardClassName =
  "flex min-h-0 w-full flex-1 flex-col rounded-[6px] border-2 border-[#F8F6E7] bg-[#222222]/95 px-4 py-4 text-[#F8F6E7] shadow-[4px_4px_0_0_#49644E]";

export default function DayCoachPanel({ dateKey }: DayCoachPanelProps) {
  const [data, setData] = useState<CoachResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const [tasksTick, setTasksTick] = useState(0);

  useEffect(() => {
    const onTasksChanged = () => setTasksTick((value) => value + 1);
    window.addEventListener(TASKS_CHANGED_EVENT, onTasksChanged);
    return () => window.removeEventListener(TASKS_CHANGED_EVENT, onTasksChanged);
  }, []);

  useEffect(() => {
    const id = ++requestId.current;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/ai/day-coach", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dateKey }),
          signal: controller.signal,
        });
        const json = await response.json();
        if (requestId.current !== id) return;
        if (!response.ok) {
          setError(String(json.error ?? "Не удалось получить фразу"));
          setData(null);
          return;
        }
        setData({
          support: String(json.support ?? ""),
          advice: json.advice ? String(json.advice) : null,
          personalized: Boolean(json.personalized),
          source: json.source,
        });
        if (json.source === "fallback") {
          setError(
            "Ollama недоступна (NetBird/VPN). Показан запасной текст — ответ всё равно ниже.",
          );
        } else {
          setError("");
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (requestId.current !== id) return;
        setError("Сеть или Ollama недоступны");
        setData(null);
      } finally {
        if (requestId.current === id) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [dateKey, tasksTick]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-3">
      <div className={cardClassName}>
        <p className="font-amatic mb-3 shrink-0 text-3xl leading-none text-[#49644E]">
          Поддержка
        </p>
        {loading ? (
          <p className="font-zen animate-pulse text-base text-[#F8F6E7]/50">
            Думаю над добрым словом…
          </p>
        ) : error ? (
          <p className="font-zen text-base leading-relaxed text-red-300/90">
            {error}
          </p>
        ) : (
          <p className="font-zen min-h-0 flex-1 overflow-y-auto text-base leading-relaxed">
            {data?.support}
          </p>
        )}
      </div>

      <div className={cardClassName}>
        <p className="font-amatic mb-3 shrink-0 text-3xl leading-none text-[#49644E]">
          Совет
        </p>
        {loading ? (
          <p className="font-zen animate-pulse text-base text-[#F8F6E7]/50">
            Смотрю на твои задачи…
          </p>
        ) : data?.personalized && data.advice ? (
          <p className="font-zen min-h-0 flex-1 overflow-y-auto text-base leading-relaxed">
            {data.advice}
          </p>
        ) : (
          <p className="font-zen flex-1 text-base leading-relaxed text-[#F8F6E7]/55">
            Когда на день будет хотя бы три задания, подскажу что-то по делу.
          </p>
        )}
      </div>
    </div>
  );
}