import { canUseGroq, groqChat } from "@/lib/groq";
import { canUseOllama, ollamaChat } from "@/lib/ollama";

export type CoachChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

/** Есть облачная (Groq) или локальная (Ollama) модель. */
export function canUseCoachModel() {
  return canUseGroq() || canUseOllama();
}

/**
 * ИИ-помощник: на Vercel — Groq (если задан GROQ_API_KEY), локально — Ollama по OLLAMA_BASE_URL.
 */
export async function coachChat(
  messages: CoachChatMessage[],
  options?: { timeoutMs?: number },
) {
  if (canUseGroq()) {
    return groqChat(messages, options);
  }
  if (canUseOllama()) {
    return ollamaChat(messages, options);
  }
  throw new Error("Модель не настроена");
}