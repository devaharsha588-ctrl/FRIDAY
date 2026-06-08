import { getProviderConfig } from "@/lib/ai/config";
import type { AIProviderAdapter, GenerateRequest, GenerateResult } from "@/lib/ai/types";
import { assertEnabled, messagesFor, textFromMessages } from "@/lib/ai/providers/base";

export class GeminiProvider implements AIProviderAdapter {
  id = "gemini" as const;
  label = "Gemini";

  getConfig() {
    return getProviderConfig("gemini");
  }

  async generate(request: GenerateRequest): Promise<GenerateResult> {
    const config = this.getConfig();
    assertEnabled(config.enabled, this.label);

    const url = new URL(
      `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent`,
    );
    url.searchParams.set("key", process.env.GOOGLE_API_KEY ?? "");

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: textFromMessages(messagesFor(request)) }],
          },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini request failed with ${response.status}.`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    return {
      provider: "gemini",
      model: config.model,
      text:
        data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text)
          .filter(Boolean)
          .join("\n") ?? "",
    };
  }
}
