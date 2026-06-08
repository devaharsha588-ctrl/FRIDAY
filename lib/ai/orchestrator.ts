import { getAllProviderConfigs, getProviderConfig } from "@/lib/ai/config";
import { AnthropicProvider } from "@/lib/ai/anthropic";
import { DeepSeekProvider } from "@/lib/ai/deepseek";
import { GeminiProvider } from "@/lib/ai/gemini";
import { GrokProvider } from "@/lib/ai/grok";
import { OllamaProvider, resolveDesktopQwenModel } from "@/lib/ai/ollama";
import { OpenAIProvider } from "@/lib/ai/openai";
import { failoverOrderFor, routeModel } from "@/lib/ai/router";
import type { GenerateRequest, GenerateResult, ProviderAttemptLog, ProviderId } from "@/lib/ai/types";
import { messagesFor } from "@/lib/ai/providers/base";
import { sanitizeProviderError, type AIProvider, type AIProviderOptions } from "@/lib/ai/provider";
import { desktopOllamaBaseUrl, desktopQwenModel } from "@/lib/ai/runtime";

const providers: Record<ProviderId, AIProvider> = {
  claude: new AnthropicProvider(),
  deepseek: new DeepSeekProvider(),
  gemini: new GeminiProvider(),
  grok: new GrokProvider(),
  ollama: new OllamaProvider(),
  openai: new OpenAIProvider(),
};

function providerUnavailableReason(failedProviders: ProviderAttemptLog[]) {
  return failedProviders.length > 0
    ? "Primary AI unavailable. Routing through backup systems."
    : "";
}

function finalFallbackText(attempts: ProviderAttemptLog[]) {
  const failures = attempts
    .filter((attempt) => attempt.status === "error" || attempt.status === "unavailable")
    .map((attempt) => `${attempt.provider}: ${attempt.message}`)
    .join(" | ");

  return failures
    ? `Provider chain failed. ${failures}`
    : "Provider chain failed. No provider produced a response.";
}

function logProviderAttempt(attempts: ProviderAttemptLog[], attempt: Omit<ProviderAttemptLog, "timestamp">) {
  const entry = {
    ...attempt,
    message: sanitizeProviderError(attempt.message),
    timestamp: new Date().toISOString(),
  };

  attempts.push(entry);

  const logPayload = {
    durationMs: entry.durationMs,
    message: entry.message,
    model: entry.model,
    provider: entry.provider,
    status: entry.status,
  };

  if (entry.status === "error" || entry.status === "unavailable") {
    console.error("[FRIDAY AI]", logPayload);
  } else {
    console.info("[FRIDAY AI]", logPayload);
  }
}

function compactFailureSummary(attempts: ProviderAttemptLog[]) {
  return attempts
    .filter((attempt) => attempt.status === "error" || attempt.status === "unavailable")
    .map((attempt) => `${attempt.provider}: ${attempt.message}`)
    .join(" | ");
}

function isDesktopMode(request: GenerateRequest) {
  return request.runtime === "electron";
}

function routeForRequest(request: GenerateRequest) {
  if (isDesktopMode(request)) {
    return {
      intent: "private" as const,
      preferredProvider: "ollama" as const,
      reason: "QWEN LOCAL - DESKTOP MODE",
    };
  }

  return routeModel(request.query);
}

function failoverOrderForRequest(
  request: GenerateRequest,
  preferredProvider: ProviderId,
  desktopQwenResolvedModel?: string,
) {
  if (isDesktopMode(request)) {
    return desktopQwenResolvedModel
      ? (["ollama", "claude", "openai", "gemini"] satisfies ProviderId[])
      : (["claude", "openai", "gemini"] satisfies ProviderId[]);
  }

  return failoverOrderFor(preferredProvider);
}

function optionsForProvider(
  request: GenerateRequest,
  providerId: ProviderId,
  options: AIProviderOptions,
  desktopQwenResolvedModel?: string,
): AIProviderOptions {
  if (isDesktopMode(request) && providerId === "ollama" && desktopQwenResolvedModel) {
    return {
      ...options,
      baseUrlOverride: desktopOllamaBaseUrl,
      modelOverride: desktopQwenResolvedModel,
    };
  }

  return options;
}

async function providerAvailableForRequest(
  request: GenerateRequest,
  providerId: ProviderId,
  provider: AIProvider,
  desktopQwenResolvedModel?: string,
) {
  if (isDesktopMode(request) && providerId === "ollama") {
    return Boolean(desktopQwenResolvedModel) || (await (provider as OllamaProvider).availableForDesktopQwen());
  }

  return provider.available();
}

async function firstChunk(stream: AsyncIterable<string>) {
  const iterator = stream[Symbol.asyncIterator]();
  const first = await iterator.next();

  if (first.done || !first.value) {
    throw new Error("Provider returned an empty stream.");
  }

  return {
    first,
    async *replay() {
      if (!first.done && first.value) {
        yield first.value;
      }

      while (true) {
        const next = await iterator.next();

        if (next.done) {
          break;
        }

        if (next.value) {
          yield next.value;
        }
      }
    },
  };
}

export function getProvider(id: ProviderId) {
  return providers[id];
}

export function getProviderStatus(activeProvider?: ProviderId) {
  return getAllProviderConfigs().map((config) =>
    activeProvider && config.id === activeProvider
      ? {
          ...config,
          status: "active" as const,
        }
      : config,
  );
}

export async function generateWithFriday(request: GenerateRequest): Promise<
  GenerateResult & {
    fallbackUsed: boolean;
    preferredProvider: ProviderId;
    routeReason: string;
  }
> {
  const route = routeForRequest(request);
  const messages = messagesFor(request);
  const attempts: ProviderAttemptLog[] = [];
  const desktopQwenResolvedModel = isDesktopMode(request)
    ? await resolveDesktopQwenModel().catch(() => undefined)
    : undefined;

  for (const providerId of failoverOrderForRequest(request, route.preferredProvider, desktopQwenResolvedModel)) {
    const provider = getProvider(providerId);
    const config = provider.getConfig();
    const model =
      isDesktopMode(request) && providerId === "ollama"
        ? desktopQwenResolvedModel ?? desktopQwenModel
        : config.model;
    const startedAt = Date.now();

    logProviderAttempt(attempts, {
      model,
      message:
        isDesktopMode(request) && providerId === "ollama"
          ? "Qwen Selected for Electron desktop mode."
          : `Provider selected for ${route.reason}.`,
      provider: providerId,
      status: "selected",
    });

    try {
      if (!(await providerAvailableForRequest(request, providerId, provider, desktopQwenResolvedModel))) {
        logProviderAttempt(attempts, {
          durationMs: Date.now() - startedAt,
          model,
          message: "Provider is not available for this request.",
          provider: providerId,
          status: "unavailable",
        });
        continue;
      }

      logProviderAttempt(attempts, {
        model,
        message: "Request sent.",
        provider: providerId,
        status: "request_sent",
      });

      const result = await provider.chat(
        messages,
        optionsForProvider(
          request,
          providerId,
          {
            maxTokens: 900,
            timeoutMs: providerId === "ollama" ? 60_000 : 45_000,
          },
          desktopQwenResolvedModel,
        ),
      );
      if (!result.text.trim()) {
        throw new Error("Provider returned an empty response.");
      }

      const fallbackUsed = providerId !== route.preferredProvider;
      const failoverReason = providerUnavailableReason(attempts);

      logProviderAttempt(attempts, {
        durationMs: Date.now() - startedAt,
        model: result.model,
        message: `Response received (${result.text.length} chars).`,
        provider: providerId,
        status: "response_received",
      });

      return {
        ...result,
        attempts,
        fallbackUsed,
        preferredProvider: route.preferredProvider,
        routeReason: [route.reason, fallbackUsed ? failoverReason : ""].filter(Boolean).join(" "),
      };
    } catch (error) {
      logProviderAttempt(attempts, {
        durationMs: Date.now() - startedAt,
        model,
        message: sanitizeProviderError(error),
        provider: providerId,
        status: "error",
      });
    }
  }

  const error = compactFailureSummary(attempts);

  return {
    attempts,
    error,
    fallbackUsed: true,
    model: isDesktopMode(request)
      ? desktopQwenResolvedModel ?? desktopQwenModel
      : getProviderConfig("ollama").model,
    preferredProvider: route.preferredProvider,
    provider: "ollama",
    routeReason: [route.reason, providerUnavailableReason(attempts)].filter(Boolean).join(" "),
    text: finalFallbackText(attempts),
  };
}

export async function streamWithFriday(
  request: GenerateRequest,
  options: AIProviderOptions = {},
): Promise<{
  fallbackUsed: boolean;
  model: string;
  preferredProvider: ProviderId;
  provider: ProviderId;
  routeReason: string;
  attempts: ProviderAttemptLog[];
  error?: string;
  stream: AsyncIterable<string>;
}> {
  const route = routeForRequest(request);
  const messages = messagesFor(request);
  const attempts: ProviderAttemptLog[] = [];
  const desktopQwenResolvedModel = isDesktopMode(request)
    ? await resolveDesktopQwenModel().catch(() => undefined)
    : undefined;

  for (const providerId of failoverOrderForRequest(request, route.preferredProvider, desktopQwenResolvedModel)) {
    const provider = getProvider(providerId);
    const config = provider.getConfig();
    const model =
      isDesktopMode(request) && providerId === "ollama"
        ? desktopQwenResolvedModel ?? desktopQwenModel
        : config.model;
    const startedAt = Date.now();

    logProviderAttempt(attempts, {
      model,
      message:
        isDesktopMode(request) && providerId === "ollama"
          ? "Qwen Selected for Electron desktop mode."
          : `Provider selected for ${route.reason}.`,
      provider: providerId,
      status: "selected",
    });

    try {
      if (!(await providerAvailableForRequest(request, providerId, provider, desktopQwenResolvedModel))) {
        logProviderAttempt(attempts, {
          durationMs: Date.now() - startedAt,
          model,
          message: "Provider is not available for this request.",
          provider: providerId,
          status: "unavailable",
        });
        continue;
      }

      logProviderAttempt(attempts, {
        model,
        message: "Request sent.",
        provider: providerId,
        status: "request_sent",
      });

      const providerTimeoutMs =
        providerId === "ollama" ? Math.max(options.timeoutMs ?? 0, 60_000) : options.timeoutMs;
      const candidateStream = provider.stream(
        messages,
        optionsForProvider(
          request,
          providerId,
          {
            maxTokens: options.maxTokens ?? 900,
            signal: options.signal,
            temperature: options.temperature,
            timeoutMs: providerTimeoutMs ?? 30_000,
          },
          desktopQwenResolvedModel,
        ),
      );
      const replayable = await firstChunk(candidateStream);
      const fallbackUsed = providerId !== route.preferredProvider;
      const failoverReason = providerUnavailableReason(attempts);

      logProviderAttempt(attempts, {
        durationMs: Date.now() - startedAt,
        model,
        message: "Response received (stream opened).",
        provider: providerId,
        status: "response_received",
      });

      return {
        attempts,
        fallbackUsed,
        model,
        preferredProvider: route.preferredProvider,
        provider: providerId,
        routeReason: [route.reason, fallbackUsed ? failoverReason : ""]
          .filter(Boolean)
          .join(" "),
        stream: replayable.replay(),
      };
    } catch (error) {
      logProviderAttempt(attempts, {
        durationMs: Date.now() - startedAt,
        model,
        message: sanitizeProviderError(error),
        provider: providerId,
        status: "error",
      });
    }
  }

  const error = compactFailureSummary(attempts);

  return {
    attempts,
    error,
    fallbackUsed: true,
    model: isDesktopMode(request)
      ? desktopQwenResolvedModel ?? desktopQwenModel
      : getProviderConfig("ollama").model,
    preferredProvider: route.preferredProvider,
    provider: "ollama",
    routeReason: [route.reason, providerUnavailableReason(attempts)].filter(Boolean).join(" "),
    stream: (async function* fallbackStream() {
      yield finalFallbackText(attempts);
    })(),
  };
}
