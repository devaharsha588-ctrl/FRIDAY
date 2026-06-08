import { getProviderConfig } from "@/lib/ai/config";
import type { AIMessage } from "@/lib/ai/types";
import {
  collectStream,
  envValue,
  fetchWithRetry,
  hasEnvValue,
  providerHttpError,
  readServerSentEvents,
  type AIProvider,
  type AIProviderOptions,
} from "@/lib/ai/provider";

function geminiPayload(messages: AIMessage[], options?: AIProviderOptions) {
  const systemText = messages
    .filter((message) => message.role === "system")
    .map((message) => message.content)
    .join("\n\n");
  const contents = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    }));

  return {
    contents,
    generationConfig: {
      maxOutputTokens: options?.maxTokens ?? 900,
      temperature: options?.temperature ?? 0.35,
    },
    systemInstruction: systemText ? { parts: [{ text: systemText }] } : undefined,
  };
}

function textFromGeminiCandidate(data: {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}) {
  return (
    data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text)
      .filter(Boolean)
      .join("") ?? ""
  );
}

export class GeminiProvider implements AIProvider {
  name = "gemini" as const;
  label = "Gemini";

  getConfig() {
    return getProviderConfig("gemini");
  }

  async available() {
    return hasEnvValue("GOOGLE_API_KEY");
  }

  async chat(messages: AIMessage[], options?: AIProviderOptions) {
    const text = await collectStream(this.stream(messages, options));
    const config = this.getConfig();

    return {
      provider: this.name,
      model: config.model,
      text,
    };
  }

  async *stream(messages: AIMessage[], options?: AIProviderOptions) {
    const config = this.getConfig();
    const url = new URL(
      `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:streamGenerateContent`,
    );
    url.searchParams.set("alt", "sse");
    url.searchParams.set("key", envValue("GOOGLE_API_KEY"));

    const response = await fetchWithRetry(
      url.toString(),
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(geminiPayload(messages, options)),
        signal: options?.signal,
      },
      { retries: 1, timeoutMs: options?.timeoutMs },
    );

    if (!response.ok) {
      throw await providerHttpError(this.name, response, "stream");
    }

    for await (const data of readServerSentEvents(response)) {
      try {
        const text = textFromGeminiCandidate(JSON.parse(data));

        if (text) {
          yield text;
        }
      } catch {
        // Ignore malformed keep-alive events.
      }
    }
  }
}
