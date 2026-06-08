"use client";

import { Activity, ShieldCheck, Zap } from "lucide-react";
import { useFridayStore } from "@/store/friday-store";
import type { ProviderId } from "@/lib/ai/types";

const stateCopy = {
  IDLE: "Neural field stable",
  LISTENING: "Acoustic intake open",
  THINKING: "Inference loop active",
  SPEAKING: "Voice synthesis active",
  EXECUTING: "Desktop action running",
  SUCCESS: "Action completed",
};

const providerModes: Record<ProviderId, string> = {
  claude: "CODING",
  deepseek: "REASON",
  gemini: "RESEARCH",
  grok: "REALTIME",
  ollama: "PRIVATE",
  openai: "GENERAL",
};

export default function CoreStatusPanel() {
  const aiState = useFridayStore((state) => state.aiState);
  const isActivated = useFridayStore((state) => state.isActivated);
  const activeProvider = useFridayStore((state) => state.activeProvider);

  return (
    <section className="hud-panel rounded-lg p-4">
      <div className="relative z-10 grid grid-cols-3 gap-3 text-center">
        <div>
          <Activity className="mx-auto mb-2 text-[#34d399]" size={18} />
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[rgba(232,213,255,0.5)]">
            State
          </div>
          <div className="mt-1 text-sm font-bold uppercase tracking-[0.2em]">{aiState}</div>
        </div>
        <div>
          <Zap className="mx-auto mb-2 text-[#f0abfc]" size={18} />
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[rgba(232,213,255,0.5)]">
            Core
          </div>
          <div className="mt-1 text-sm font-bold uppercase tracking-[0.2em]">
            {isActivated ? "LIVE" : "PRIMED"}
          </div>
        </div>
        <div>
          <ShieldCheck className="mx-auto mb-2 text-[#60a5fa]" size={18} />
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[rgba(232,213,255,0.5)]">
            Mode
          </div>
          <div className="mt-1 text-sm font-bold uppercase tracking-[0.2em]">
            {providerModes[activeProvider]}
          </div>
        </div>
      </div>
      <div className="relative z-10 mt-4 border-t border-[rgba(192,132,252,0.08)] pt-3 text-center text-xs font-medium uppercase tracking-[0.2em] text-[rgba(232,213,255,0.62)]">
        {stateCopy[aiState]}
      </div>
    </section>
  );
}
