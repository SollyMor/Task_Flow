type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

/** Бесплатный tier: llama-3.1-8b-instant — до ~1M токенов/день (см. console.groq.com/docs/rate-limits). */
export function canUseGroq() {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

export async function groqChat(
  messages: ChatMessage[],
  options?: { timeoutMs?: number; maxTokens?: number },
) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) throw new Error("Groq не настроен");

  const model =
    process.env.GROQ_MODEL?.trim() || "llama-3.1-8b-instant";
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? Number(process.env.GROQ_TIMEOUT_MS ?? 25_000);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: options?.maxTokens ?? 220,
        temperature: 0.7,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Groq ${response.status}: ${text.slice(0, 200)}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = String(data.choices?.[0]?.message?.content ?? "").trim();
    if (!content) throw new Error("Пустой ответ модели");
    return content;
  } finally {
    clearTimeout(timer);
  }
}