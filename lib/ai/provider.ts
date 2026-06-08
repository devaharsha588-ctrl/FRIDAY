import { loadLocalEnv } from "@/lib/env/load-local-env";
import type { AIMessage, GenerateResult, ProviderConfig, ProviderId } from "@/lib/ai/types";

export interface AIProviderOptions {
  baseUrlOverride?: string;
  maxTokens?: number;
  modelOverride?: string;
  signal?: AbortSignal;
  temperature?: number;
  timeoutMs?: number;
}

export interface AIProvider {
  name: ProviderId;
  label: string;
  available(): Promise<boolean>;
  chat(messages: AIMessage[], options?: AIProviderOptions): Promise<GenerateResult>;
  stream(messages: AIMessage[], options?: AIProviderOptions): AsyncIterable<string>;
  getConfig(): ProviderConfig;
}

export interface OpenAICompatibleRequest {
  apiKey: string;
  endpoint: string;
  messages: AIMessage[];
  model: string;
  options?: AIProviderOptions;
  provider: ProviderId;
}

interface FetchRetryOptions {
  retries?: number;
  timeoutMs?: number;
}

export function envValue(name: string) {
  loadLocalEnv();

  return process.env[name]?.trim() || "";
}

export function hasEnvValue(name: string) {
  return Boolean(envValue(name));
}

export function sanitizeProviderError(error: unknown) {
  const raw =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === "string"
        ? error
        : "Unknown provider error.";

  return raw
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, "[redacted-key]")
    .replace(/xai-[A-Za-z0-9_-]{8,}/g, "[redacted-key]")
    .replace(/AQ\.[A-Za-z0-9_-]{8,}/g, "[redacted-key]")
    .replace(/AIza[A-Za-z0-9_-]{20,}/g, "[redacted-key]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [redacted-key]")
    .slice(0, 900);
}

export async function providerHttpError(provider: ProviderId, response: Response, mode: string) {
  let body = "";

  try {
    const text = await response.text();

    if (text) {
      try {
        const parsed = JSON.parse(text) as {
          error?: { message?: string; type?: string; code?: string };
          message?: string;
        };

        body =
          parsed.error?.message ??
          parsed.error?.type ??
          parsed.error?.code ??
          parsed.message ??
          text;
      } catch {
        body = text;
      }
    }
  } catch {
    body = "";
  }

  const suffix = body ? ` ${sanitizeProviderError(body)}` : "";

  return new Error(`${provider} ${mode} failed with HTTP ${response.status}.${suffix}`);
}

function createBoundedSignal(parentSignal: AbortSignal | undefined, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const abort = () => controller.abort();

  if (parentSignal?.aborted) {
    abort();
  } else {
    parentSignal?.addEventListener("abort", abort, { once: true });
  }

  return {
    signal: controller.signal,
    dispose() {
      clearTimeout(timer);
      parentSignal?.removeEventListener("abort", abort);
    },
  };
}

export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  options: FetchRetryOptions = {},
) {
  const retries = options.retries ?? 1;
  const timeoutMs = options.timeoutMs ?? 45_000;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const bounded = createBoundedSignal(init.signal ?? undefined, timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: bounded.signal,
      });

      if (response.status >= 500 && attempt < retries) {
        lastError = new Error(`HTTP ${response.status}`);
        continue;
      }

      return response;
    } catch (error) {
      lastError = error;

      if (attempt >= retries) {
        throw error;
      }
    } finally {
      bounded.dispose();
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Provider request failed.");
}

export async function* readServerSentEvents(response: Response) {
  if (!response.body) {
    throw new Error("Provider returned an empty stream.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";

  while (true) {
    const { value, done } = await reader.read();
    pending += decoder.decode(value, { stream: !done });

    const events = pending.split(/\r?\n\r?\n/);
    pending = events.pop() ?? "";

    for (const event of events) {
      const data = event
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .join("\n");

      if (data) {
        yield data;
      }
    }

    if (done) {
      break;
    }
  }

  const data = pending
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .join("\n");

  if (data) {
    yield data;
  }
}

export async function* streamOpenAICompatibleResponse(response: Response) {
  for await (const data of readServerSentEvents(response)) {
    if (data === "[DONE]") {
      return;
    }

    try {
      const parsed = JSON.parse(data) as {
        choices?: Array<{ delta?: { content?: string }; text?: string }>;
      };
      const content = parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.text ?? "";

      if (content) {
        yield content;
      }
    } catch {
      // Ignore malformed keep-alive events.
    }
  }
}

export async function collectStream(stream: AsyncIterable<string>) {
  let text = "";

  for await (const chunk of stream) {
    text += chunk;
  }

  return text.trim();
}

export async function openAICompatibleChat({
  apiKey,
  endpoint,
  messages,
  model,
  options,
  provider,
}: OpenAICompatibleRequest): Promise<GenerateResult> {
  const response = await fetchWithRetry(
    endpoint,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        max_tokens: options?.maxTokens ?? 900,
        messages,
        model,
        stream: false,
        temperature: options?.temperature ?? 0.35,
      }),
      signal: options?.signal,
    },
    { retries: 1, timeoutMs: options?.timeoutMs },
  );

  if (!response.ok) {
    throw await providerHttpError(provider, response, "request");
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  return {
    provider,
    model,
    text: data.choices?.[0]?.message?.content?.trim() ?? "",
  };
}

export async function* openAICompatibleStream({
  apiKey,
  endpoint,
  messages,
  model,
  options,
  provider,
}: OpenAICompatibleRequest) {
  const response = await fetchWithRetry(
    endpoint,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        max_tokens: options?.maxTokens ?? 900,
        messages,
        model,
        stream: true,
        temperature: options?.temperature ?? 0.35,
      }),
      signal: options?.signal,
    },
    { retries: 1, timeoutMs: options?.timeoutMs },
  );

  if (!response.ok) {
    throw await providerHttpError(provider, response, "stream");
  }

  yield* streamOpenAICompatibleResponse(response);
}
