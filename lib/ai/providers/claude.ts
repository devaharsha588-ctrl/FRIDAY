import { getProviderConfig } from "@/lib/ai/config";
import type { AIProviderAdapter, GenerateRequest, GenerateResult } from "@/lib/ai/types";
import { assertEnabled, messagesFor } from "@/lib/ai/providers/base";

export class ClaudeProvider implements AIProviderAdapter {
  id = "claude" as const;
  label = "Claude";

  getConfig() {
    return getProviderConfig("claude");
  }

  async generate(request: GenerateRequest): Promise<GenerateResult> {
    const config = this.getConfig();
    assertEnabled(config.enabled, this.label);

    const messages = messagesFor(request);
    const system = messages.find((message) => message.role === "system")?.content;
    const userMessages = messages.filter((message) => message.role !== "system");

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        system,
        max_tokens: 900,
        messages: userMessages,
      }),
    });

    if (!response.ok) {
      throw new Error(`Claude request failed with ${response.status}.`);
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };

    return {
      provider: "claude",
      model: config.model,
      text: data.content?.map((part) => part.text).filter(Boolean).join("\n") ?? "",
    };
  }
}
