import { getProviderConfig } from "@/lib/ai/config";
import type { AIProviderAdapter, GenerateRequest, GenerateResult } from "@/lib/ai/types";
import { assertEnabled, messagesFor } from "@/lib/ai/providers/base";

export class GrokProvider implements AIProviderAdapter {
  id = "grok" as const;
  label = "Grok";

  getConfig() {
    return getProviderConfig("grok");
  }

  async generate(request: GenerateRequest): Promise<GenerateResult> {
    const config = this.getConfig();
    assertEnabled(config.enabled, this.label);

    const response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROK_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages: messagesFor(request),
      }),
    });

    if (!response.ok) {
      throw new Error(`Grok request failed with ${response.status}.`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    return {
      provider: "grok",
      model: config.model,
      text: data.choices?.[0]?.message?.content ?? "",
    };
  }
}
