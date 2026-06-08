import type { ProviderConfig, ProviderId } from "@/lib/ai/types";
import { validateStartupEnvironment } from "@/lib/ai/startup-validation";

export function getProviderConfig(id: ProviderId): ProviderConfig {
  return validateStartupEnvironment().providers.find((provider) => provider.id === id) ?? {
    enabled: false,
    id,
    label: id,
    model: "unknown",
    status: "offline",
  };
}

export function getAllProviderConfigs(): ProviderConfig[] {
  return validateStartupEnvironment().providers;
}
