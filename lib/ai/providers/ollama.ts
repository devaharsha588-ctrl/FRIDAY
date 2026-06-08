import { getProviderConfig } from "@/lib/ai/config";
import type { AIProviderAdapter, GenerateRequest, GenerateResult } from "@/lib/ai/types";
import { assertEnabled, messagesFor } from "@/lib/ai/providers/base";

export class OllamaProvider implements AIProviderAdapter {
  id = "ollama" as const;
  label = "Qwen Local";

  getConfig() {
    return getProviderConfig("ollama");
  }

  async generate(request: GenerateRequest): Promise<GenerateResult> {
    const config = this.getConfig();
    assertEnabled(config.enabled, this.label);

    const baseUrl = process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434";
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages: messagesFor(request),
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama request failed with ${response.status}.`);
    }

    const data = (await response.json()) as {
      message?: { content?: string };
      response?: string;
    };

    return {
      provider: "ollama",
      model: config.model,
      text:
        data.message?.content?.trim() ||
        data.response?.trim() ||
        "I am online, Deva, but the local model returned an empty signal.",
    };
  }
}
