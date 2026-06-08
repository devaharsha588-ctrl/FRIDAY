import { getProviderConfig } from "@/lib/ai/config";
import type { AIProviderAdapter, GenerateRequest, GenerateResult } from "@/lib/ai/types";
import { assertEnabled, messagesFor, textFromMessages } from "@/lib/ai/providers/base";

export class OpenAIProvider implements AIProviderAdapter {
  id = "openai" as const;
  label = "OpenAI";

  getConfig() {
    return getProviderConfig("openai");
  }

  async generate(request: GenerateRequest): Promise<GenerateResult> {
    const config = this.getConfig();
    assertEnabled(config.enabled, this.label);

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        input: textFromMessages(messagesFor(request)),
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI request failed with ${response.status}.`);
    }

    const data = (await response.json()) as {
      output_text?: string;
      output?: Array<{ content?: Array<{ text?: string }> }>;
    };

    return {
      provider: "openai",
      model: config.model,
      text:
        data.output_text ||
        data.output?.flatMap((item) => item.content ?? []).map((item) => item.text).join("\n") ||
        "",
    };
  }
}
