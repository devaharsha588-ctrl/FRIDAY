import { getProviderEnvSpecs } from "@/lib/ai/startup-validation";
import type { ProviderConfig, ProviderId, ProviderStatus } from "@/lib/ai/types";
import { loadLocalEnv } from "@/lib/env/load-local-env";
import { sanitizeProviderError } from "@/lib/ai/provider";
import { desktopOllamaBaseUrl, desktopQwenModel, type FridayRuntimeContext } from "@/lib/ai/runtime";
import { resolveDesktopQwenModel } from "@/lib/ai/ollama";

const HEALTH_TIMEOUT_MS = 5_000;
const HEALTH_CACHE_MS = 30_000;

const healthCache = new Map<
  string,
  {
    checkedAt: number;
    providers: ProviderConfig[];
  }
>();

function envValue(name?: string) {
  loadLocalEnv();

  return name ? process.env[name]?.trim() ?? "" : "";
}

function ollamaBaseUrl() {
  return envValue("OLLAMA_BASE_URL") || "http://localhost:11434";
}

function ollamaBaseUrlForRuntime(runtime?: FridayRuntimeContext) {
  return runtime?.isElectron ? desktopOllamaBaseUrl : ollamaBaseUrl();
}

function healthEndpoint(provider: ProviderId, runtime?: FridayRuntimeContext) {
  switch (provider) {
    case "claude":
      return "https://api.anthropic.com/v1/models";
    case "deepseek":
      return "https://api.deepseek.com/models";
    case "gemini":
      return "https://generativelanguage.googleapis.com/v1beta/models";
    case "grok":
      return "https://api.x.ai/v1/models";
    case "ollama":
      return `${ollamaBaseUrlForRuntime(runtime)}/api/tags`;
    case "openai":
      return "https://api.openai.com/v1/models";
  }
}

function healthHeaders(provider: ProviderId, key?: string): Record<string, string> {
  switch (provider) {
    case "claude":
      return {
        "anthropic-version": "2023-06-01",
        "x-api-key": key ?? "",
      };
    case "deepseek":
    case "grok":
    case "openai":
      return {
        Authorization: `Bearer ${key ?? ""}`,
      };
    default:
      return {};
  }
}

function statusForHttpStatus(status: number): ProviderStatus {
  if (status === 401 || status === 403) {
    return "auth_failed";
  }

  if (status === 408 || status === 504) {
    return "timeout";
  }

  if (status === 429) {
    return "rate_limited";
  }

  return "error";
}

async function checkedFetch(provider: ProviderId, key?: string, runtime?: FridayRuntimeContext) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
  const startedAt = Date.now();
  const url = new URL(healthEndpoint(provider, runtime));

  if (provider === "gemini" && key) {
    url.searchParams.set("key", key);
  }

  try {
    const response = await fetch(url, {
      headers: healthHeaders(provider, key),
      signal: controller.signal,
    });
    const latencyMs = Date.now() - startedAt;

    if (response.ok) {
      if (provider === "ollama" && runtime?.isElectron) {
        const qwenModel = await resolveDesktopQwenModel();

        return qwenModel
          ? {
              latencyMs,
              model: qwenModel,
              reason:
                qwenModel === desktopQwenModel
                  ? "qwen3:latest found in Ollama /api/tags."
                  : `${qwenModel} found in Ollama /api/tags. qwen3:latest is not installed.`,
              status: "online" as const,
            }
          : {
              latencyMs,
              reason: "No qwen3 model found in Ollama /api/tags.",
              status: "offline" as const,
            };
      }

      return {
        latencyMs,
        status: "online" as const,
      };
    }

    let reason = `HTTP ${response.status}`;

    try {
      const body = await response.text();

      if (body) {
        reason = `${reason}. ${sanitizeProviderError(body)}`;
      }
    } catch {
      // Keep the HTTP status as the diagnostic.
    }

    return {
      latencyMs,
      reason,
      status: statusForHttpStatus(response.status),
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout = error instanceof Error && error.name === "AbortError";

    return {
      latencyMs,
      reason: isTimeout
        ? `Timed out after ${HEALTH_TIMEOUT_MS}ms.`
        : sanitizeProviderError(error),
      status: isTimeout ? ("timeout" as const) : ("offline" as const),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function checkProvider(
  spec: ReturnType<typeof getProviderEnvSpecs>[number],
  runtime?: FridayRuntimeContext,
) {
  const key = envValue(spec.keyName);
  const checkedAt = new Date().toISOString();

  if (spec.keyName && !key) {
    return {
      checkedAt,
      enabled: false,
      id: spec.id,
      label: spec.label,
      model: spec.model,
      reason: `${spec.keyName} is missing.`,
      status: "missing" as const,
    };
  }

  const result = await checkedFetch(spec.id, key, runtime);

  return {
    checkedAt,
    enabled: result.status === "online",
    id: spec.id,
    label: spec.label,
    latencyMs: result.latencyMs,
    model:
      "model" in result && result.model
        ? result.model
        : runtime?.isElectron && spec.id === "ollama"
          ? desktopQwenModel
          : spec.model,
    reason: "reason" in result ? result.reason : undefined,
    status: result.status,
  };
}

export async function getProviderHealthChecks(runtime?: FridayRuntimeContext) {
  const now = Date.now();
  const cacheKey = runtime?.isElectron ? "electron" : "browser";
  const cached = healthCache.get(cacheKey);

  if (cached && now - cached.checkedAt < HEALTH_CACHE_MS) {
    return cached.providers;
  }

  const providers = await Promise.all(
    getProviderEnvSpecs({ desktopMode: runtime?.isElectron }).map((spec) =>
      checkProvider(spec, runtime),
    ),
  );
  healthCache.set(cacheKey, {
    checkedAt: now,
    providers,
  });

  return providers;
}
