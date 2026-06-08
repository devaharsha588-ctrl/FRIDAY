import { getProviderConfig } from "@/lib/ai/config";
import type { AIMessage } from "@/lib/ai/types";
import {
  collectStream,
  envValue,
  fetchWithRetry,
  providerHttpError,
  type AIProvider,
  type AIProviderOptions,
} from "@/lib/ai/provider";
import { desktopOllamaBaseUrl, desktopQwenModel } from "@/lib/ai/runtime";

interface OllamaTagsResponse {
  models?: Array<{ model?: string; name?: string }>;
}

function ollamaBaseUrl() {
  return envValue("OLLAMA_BASE_URL") || "http://localhost:11434";
}

function baseUrlForOptions(options?: AIProviderOptions) {
  return options?.baseUrlOverride || ollamaBaseUrl();
}

function modelForOptions(configModel: string, options?: AIProviderOptions) {
  return options?.modelOverride || configModel;
}

function modelName(model: { model?: string; name?: string }) {
  return model.name || model.model || "";
}

export async function resolveDesktopQwenModel() {
  const response = await fetch(`${desktopOllamaBaseUrl}/api/tags`);

  if (!response.ok) {
    return undefined;
  }

  const data = (await response.json()) as OllamaTagsResponse;
  const names = data.models?.map(modelName).filter(Boolean) ?? [];

  return (
    names.find((name) => name === desktopQwenModel) ??
    names.find((name) => /^qwen3(?::|$)/i.test(name))
  );
}

function contentFromOllamaLine(line: string) {
  if (!line.trim()) {
    return "";
  }

  try {
    const data = JSON.parse(line) as {
      message?: { content?: string };
      response?: string;
    };

    return data.message?.content ?? data.response ?? "";
  } catch {
    return "";
  }
}

function ollamaTimeoutError(error: unknown, timeoutMs: number, baseUrl: string, model: string) {
  if (error instanceof Error && error.name === "AbortError") {
    return new Error(
      `ollama stream timed out after ${timeoutMs}ms at ${baseUrl}. Check that model "${model}" is loaded and responding.`,
    );
  }

  return error instanceof Error ? error : new Error("ollama stream failed.");
}

export class OllamaProvider implements AIProvider {
  name = "ollama" as const;
  label = "Ollama";

  getConfig() {
    return getProviderConfig("ollama");
  }

  async available() {
    try {
      const response = await fetch(`${ollamaBaseUrl()}/api/tags`);

      return response.ok;
    } catch {
      return false;
    }
  }

  async availableForDesktopQwen() {
    try {
      return Boolean(await resolveDesktopQwenModel());
    } catch {
      return false;
    }
  }

  async chat(messages: AIMessage[], options?: AIProviderOptions) {
    const text = await collectStream(this.stream(messages, options));
    const config = this.getConfig();

    return {
      provider: this.name,
      model: modelForOptions(config.model, options),
      text,
    };
  }

  async *stream(messages: AIMessage[], options?: AIProviderOptions) {
    const config = this.getConfig();
    const baseUrl = baseUrlForOptions(options);
    const model = modelForOptions(config.model, options);
    const timeoutMs = options?.timeoutMs ?? 60_000;
    let response: Response;

    try {
      response = await fetchWithRetry(
        `${baseUrl}/api/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            keep_alive: "30m",
            messages,
            model,
            options: {
              num_ctx: 4096,
              num_predict: options?.maxTokens ?? 900,
              temperature: options?.temperature ?? 0.35,
            },
            stream: true,
          }),
          signal: options?.signal,
        },
        { retries: 0, timeoutMs },
      );
    } catch (error) {
      throw ollamaTimeoutError(error, timeoutMs, baseUrl, model);
    }

    if (!response.ok) {
      throw await providerHttpError(this.name, response, "stream");
    }

    if (!response.body) {
      throw new Error("ollama stream failed: response body was empty.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";

    while (true) {
      const { value, done } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split(/\r?\n/);
      pending = lines.pop() ?? "";

      for (const line of lines) {
        const content = contentFromOllamaLine(line);

        if (content) {
          yield content;
        }
      }

      if (done) {
        break;
      }
    }

    const finalContent = contentFromOllamaLine(pending);

    if (finalContent) {
      yield finalContent;
    }
  }
}
