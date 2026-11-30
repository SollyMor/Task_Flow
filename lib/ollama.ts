export function getOllamaConfig() {
  const baseUrl = (
    process.env.OLLAMA_BASE_URL ??
    "http://gpu-n-storage-server.netbird.selfhosted:11434"
  ).replace(/\/$/, "");
  const model = process.env.OLLAMA_MODEL ?? "llama3.2";
  return { baseUrl, model };
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function ollamaChat(
  messages: ChatMessage[],
  options?: { timeoutMs?: number },
) {
  const { baseUrl, model } = getOllamaConfig();
  const controller = new AbortController();
  const timeoutMs =
    options?.timeoutMs ??
    Number(process.env.OLLAMA_TIMEOUT_MS ?? 45_000);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        options: { temperature: 0.7, num_predict: 220 },
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Ollama ${response.status}: ${text.slice(0, 200)}`);
    }

    const data = (await response.json()) as {
      message?: { content?: string };
    };
    const content = String(data.message?.content ?? "").trim();
    if (!content) throw new Error("Пустой ответ Ollama");
    return content;
  } finally {
    clearTimeout(timer);
  }
}