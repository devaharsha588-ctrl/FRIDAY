import { loadLocalEnv } from "@/lib/env/load-local-env";
import type { ProviderConfig, ProviderId, ProviderStatus } from "@/lib/ai/types";
import { desktopQwenModel } from "@/lib/ai/runtime";

export interface ProviderEnvSpec {
  id: ProviderId;
  label: string;
  model: string;
  keyName?: string;
}

export function getProviderEnvSpecs(options: { desktopMode?: boolean } = {}): ProviderEnvSpec[] {
  loadLocalEnv();

  return [
    {
      id: "openai",
      label: "OpenAI",
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      keyName: "OPENAI_API_KEY",
    },
    {
      id: "claude",
      label: "Claude",
      model: process.env.CLAUDE_MODEL || "claude-3-5-sonnet-latest",
      keyName: "ANTHROPIC_API_KEY",
    },
    {
      id: "gemini",
      label: "Gemini",
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      keyName: "GOOGLE_API_KEY",
    },
    {
      id: "deepseek",
      label: "DeepSeek",
      model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
      keyName: "DEEPSEEK_API_KEY",
    },
    {
      id: "grok",
      label: "Grok",
      model: process.env.GROK_MODEL || "grok-4.3-latest",
      keyName: "GROK_API_KEY",
    },
    {
      id: "ollama",
      label: "Qwen Local",
      model: options.desktopMode ? desktopQwenModel : process.env.OLLAMA_MODEL || "friday-v2",
    },
  ];
}

function hasEnvKey(name?: string) {
  return Boolean(name && process.env[name]?.trim());
}

function statusFor(spec: ProviderEnvSpec): ProviderStatus {
  if (spec.id === "ollama") {
    return "active";
  }

  return hasEnvKey(spec.keyName) ? "online" : "missing";
}

export interface StartupEnvironmentValidation {
  checkedAt: string;
  providers: ProviderConfig[];
}

export function validateStartupEnvironment(options: { desktopMode?: boolean } = {}): StartupEnvironmentValidation {
  return {
    checkedAt: new Date().toISOString(),
    providers: getProviderEnvSpecs(options).map((spec) => {
      const status = statusFor(spec);

      return {
        enabled: status === "active" || status === "online",
        id: spec.id,
        label: spec.label,
        model: spec.model,
        status,
      };
    }),
  };
}
