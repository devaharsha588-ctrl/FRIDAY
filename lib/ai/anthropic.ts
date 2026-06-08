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

const endpoint = "https://api.anthropic.com/v1/messages";

function splitSystem(messages: AIMessage[]) {
  return {
    system: messages
      .filter((message) => message.role === "system")
      .map((message) => message.content)
      .join("\n\n"),
    chatMessages: messages
      .filter((message) => message.role !== "system")
      .map((message) => ({
        role: message.role === "assistant" ? "assistant" : "user",
        content: message.content,
      })),
  };
}

export class AnthropicProvider implements AIProvider {
  name = "claude" as const;
  label = "Claude";

  getConfig() {
    return getProviderConfig("claude");
  }

  async available() {
    return hasEnvValue("ANTHROPIC_API_KEY");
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
    const { system, chatMessages } = splitSystem(messages);
    const response = await fetchWithRetry(
      endpoint,
      {
        method: "POST",
        headers: {
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
          "x-api-key": envValue("ANTHROPIC_API_KEY"),
        },
        body: JSON.stringify({
          max_tokens: options?.maxTokens ?? 900,
          messages: chatMessages,
          model: config.model,
          stream: true,
          system,
          temperature: options?.temperature ?? 0.35,
        }),
        signal: options?.signal,
      },
      { retries: 1, timeoutMs: options?.timeoutMs },
    );

    if (!response.ok) {
      throw await providerHttpError(this.name, response, "stream");
    }

    for await (const data of readServerSentEvents(response)) {
      try {
        const parsed = JSON.parse(data) as {
          delta?: { text?: string; type?: string };
          type?: string;
        };
        const text =
          parsed.type === "content_block_delta" && parsed.delta?.type === "text_delta"
            ? parsed.delta.text
            : "";

        if (text) {
          yield text;
        }
      } catch {
        // Ignore malformed keep-alive events.
      }
    }
  }
}
