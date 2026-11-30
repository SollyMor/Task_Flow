"use client";

import { useState } from "react";
import { smallButtonClassName } from "@/lib/ui";

const cardClassName =
  "flex min-h-0 w-full flex-1 flex-col rounded-[6px] border-2 border-[#F8F6E7] bg-[#222222]/95 px-4 py-4 text-[#F8F6E7] shadow-[4px_4px_0_0_#49644E]";

export default function GoalSupportPanel() {
  const [loading, setLoading] = useState(false);
  const [support, setSupport] = useState("");
  const [nextStep, setNextStep] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function requestSupport() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/ai/goal-support", { method: "POST" });
      const json = await response.json();
      if (!response.ok) {
        setError(String(json.error ?? "Ошибка"));
        return;
      }
      setSupport(String(json.support ?? ""));
      setNextStep(json.nextStep ? String(json.nextStep) : null);
      if (json.source === "fallback") {
        setError(
          "Ollama недоступна (NetBird/VPN). Показан запасной текст — ответ всё равно ниже.",
        );
      } else {
        setError("");
      }
    } catch {
      setError("Сеть или Ollama недоступны");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-3">
      <button
        type="button"
        disabled={loading}
        onClick={() => void requestSupport()}
        className={`${smallButtonClassName} w-full border-2 py-2 text-sm shadow-[3px_3px_0_0_#49644E] disabled:opacity-50`}
      >
        {loading ? "Думаю…" : "Получить поддержку"}
      </button>

      <div className={cardClassName}>
        <p className="font-amatic mb-2 shrink-0 text-3xl text-[#49644E]">Поддержка</p>
        {error ? (
          <p className="font-zen text-sm text-red-300">{error}</p>
        ) : support ? (
          <p className="font-zen flex-1 overflow-y-auto text-sm leading-relaxed">
            {support}
          </p>
        ) : (
          <p className="font-zen text-sm text-[#F8F6E7]/50">
            Нажми кнопку — подскажу, что уже получается.
          </p>
        )}
      </div>

      <div className={cardClassName}>
        <p className="font-amatic mb-2 shrink-0 text-3xl text-[#49644E]">
          Следующий шаг
        </p>
        {nextStep ? (
          <p className="font-zen flex-1 overflow-y-auto text-sm leading-relaxed">
            {nextStep}
          </p>
        ) : (
          <p className="font-zen text-sm text-[#F8F6E7]/50">
            Только предложение — решать тебе.
          </p>
        )}
      </div>
    </div>
  );
}