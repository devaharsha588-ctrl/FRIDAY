"use client";

import { motion } from "framer-motion";
import { BrainCircuit, Cpu, RadioTower, Signal } from "lucide-react";
import PanelTitle from "@/components/hud/PanelTitle";
import type { ProviderConfig, ProviderId } from "@/lib/ai/types";
import { useFridayStore } from "@/store/friday-store";

const fallbackProviders: ProviderConfig[] = [
  {
    id: "openai",
    label: "OpenAI",
    model: "gpt-4.1-mini",
    enabled: false,
    status: "offline",
  },
  {
    id: "claude",
    label: "Claude",
    model: "claude-3-5-sonnet-latest",
    enabled: false,
    status: "offline",
  },
  {
    id: "gemini",
    label: "Gemini",
    model: "gemini-2.5-flash",
    enabled: false,
    status: "offline",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    model: "deepseek-chat",
    enabled: false,
    status: "offline",
  },
  {
    id: "grok",
    label: "Grok",
    model: "grok-4.3-latest",
    enabled: false,
    status: "offline",
  },
  {
    id: "ollama",
    label: "Qwen Local",
    model: "friday-v2",
    enabled: true,
    status: "active",
  },
];

const statusColor: Record<ProviderConfig["status"], string> = {
  active: "#c084fc",
  auth_failed: "#fb7185",
  busy: "#fbbf24",
  error: "#f87171",
  missing: "#94a3b8",
  offline: "#f87171",
  online: "#34d399",
  rate_limited: "#fbbf24",
  timeout: "#f87171",
};

const routeLabels: Record<ProviderId, string> = {
  claude: "Coding / Default",
  deepseek: "Technical",
  gemini: "Research",
  grok: "Realtime",
  ollama: "Private / Local",
  openai: "General Cloud",
};

export default function OrchestratorPanel() {
  const providerConfigs = useFridayStore((state) => state.providerConfigs);
  const routedProvider = useFridayStore((state) => state.routedProvider);
  const activeProvider = useFridayStore((state) => state.activeProvider);
  const routeReason = useFridayStore((state) => state.routeReason);
  const aiState = useFridayStore((state) => state.aiState);
  const providers = providerConfigs.length ? providerConfigs : fallbackProviders;
  const activeConfig = providers.find((provider) => provider.id === activeProvider);

  return (
    <section className="hud-panel h-full rounded-lg p-4">
      <PanelTitle title="AI Network" value="60s health checks" />
      <div className="relative z-10 space-y-2.5">
        {providers.map((provider) => {
          const routed = provider.id === routedProvider;
          const busy =
            provider.id === activeProvider &&
            (aiState === "THINKING" || aiState === "SPEAKING" || aiState === "EXECUTING");
          const displayStatus = busy
            ? "BUSY"
            : provider.status.replace("_", " ").toUpperCase();
          const color = busy ? statusColor.busy : statusColor[provider.status];

          return (
            <motion.div
              key={provider.id}
              layout
              className="grid grid-cols-[34px_1fr_auto] items-center gap-3 border-b border-[rgba(192,132,252,0.08)] pb-3 last:border-b-0 last:pb-0"
              animate={{
                opacity: provider.status === "offline" || provider.status === "missing" ? 0.76 : 1,
                x: busy ? 2 : 0,
              }}
              transition={{ duration: 0.34, ease: "easeOut" }}
            >
              <div
                className="grid size-8 place-items-center rounded-md border"
                style={{
                  borderColor: `${color}55`,
                  background: `${color}12`,
                  boxShadow: busy ? `0 0 22px ${color}35, inset 0 1px 0 rgba(255,255,255,0.1)` : undefined,
                }}
              >
                {provider.id === "ollama" ? <Cpu size={15} /> : <BrainCircuit size={15} />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold uppercase tracking-[0.14em]">
                  {provider.label}
                  </span>
                  {routed ? (
                    <RadioTower size={13} className="text-[#f0abfc] drop-shadow-[0_0_8px_rgba(240,171,252,0.7)]" />
                  ) : null}
                </div>
                <div
                  className="mt-0.5 truncate text-[10px] uppercase tracking-[0.14em] text-[rgba(232,213,255,0.5)]"
                  title={provider.reason}
                >
                  {routeLabels[provider.id]} / {provider.latencyMs ? `${provider.latencyMs}ms` : "waiting"}
                </div>
              </div>
              <div
                className="text-[10px] font-bold uppercase tracking-[0.18em]"
                style={{ color }}
              >
                {displayStatus}
              </div>
            </motion.div>
          );
        })}
      </div>
      <div className="relative z-10 mt-4 rounded-md border border-[rgba(232,213,255,0.1)] bg-[rgba(0,0,0,0.16)] p-3">
        <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[rgba(232,213,255,0.55)]">
          <Signal size={12} />
          Active Model
        </div>
        <div className="truncate text-sm font-bold uppercase tracking-[0.16em] text-[#f4eaff]">
          {activeConfig ? `${activeConfig.label} / ${activeConfig.model}` : "Waiting for provider"}
        </div>
        <div className="mt-2 text-[11px] font-medium leading-snug text-[rgba(232,213,255,0.62)]">
          {routeReason}
        </div>
      </div>
    </section>
  );
}
