"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { Minus, Settings, Square, X } from "lucide-react";
import StatusDots from "@/components/status/StatusDots";
import type { ProviderId } from "@/lib/ai/types";
import { useFridayStore } from "@/store/friday-store";

const providerLabels: Record<ProviderId, string> = {
  claude: "Claude Active",
  deepseek: "DeepSeek Active",
  gemini: "Gemini Active",
  grok: "Grok Active",
  ollama: "Ollama Active",
  openai: "OpenAI Active",
};

function WindowButton({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="electron-no-drag grid size-8 place-items-center rounded-md border border-[rgba(192,132,252,0.12)] bg-[rgba(255,255,255,0.025)] text-[rgba(232,213,255,0.75)] transition hover:border-[rgba(240,171,252,0.36)] hover:text-[#e8d5ff]"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {icon}
    </button>
  );
}

function MasterMuteButton() {
  const voiceEnabled = useFridayStore((state) => state.voiceEnabled);
  const setVoiceEnabled = useFridayStore((state) => state.setVoiceEnabled);
  const tooltip = voiceEnabled ? "FRIDAY Voice Active" : "FRIDAY Voice Muted";

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.key.toLowerCase() !== "m") {
        return;
      }

      event.preventDefault();
      setVoiceEnabled(!useFridayStore.getState().voiceEnabled);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setVoiceEnabled]);

  return (
    <button
      type="button"
      aria-label={tooltip}
      aria-pressed={!voiceEnabled}
      title={tooltip}
      onClick={() => setVoiceEnabled(!voiceEnabled)}
      className={`electron-no-drag group inline-flex h-10 items-center gap-2 rounded-md border px-3 text-xs font-bold uppercase tracking-[0.18em] shadow-[inset_0_1px_0_rgba(255,255,255,0.11),0_10px_24px_rgba(0,0,0,0.22)] backdrop-blur-md transition duration-300 hover:-translate-y-px ${
        voiceEnabled
          ? "border-[rgba(52,211,153,0.24)] bg-[rgba(52,211,153,0.075)] text-[#b7f7dc] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_0_24px_rgba(52,211,153,0.22)]"
          : "border-[rgba(248,113,113,0.3)] bg-[rgba(248,113,113,0.09)] text-[#fecaca] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_0_24px_rgba(248,113,113,0.22)]"
      }`}
    >
      <span className="text-base leading-none" aria-hidden="true">
        {voiceEnabled ? "🔊" : "🔇"}
      </span>
      <span
        className={`size-2 rounded-full transition ${
          voiceEnabled
            ? "bg-[#34d399] shadow-[0_0_12px_rgba(52,211,153,0.8)]"
            : "bg-[#f87171] shadow-[0_0_12px_rgba(248,113,113,0.78)]"
        }`}
        aria-hidden="true"
      />
      <span className="hidden lg:inline">{voiceEnabled ? "Voice" : "Muted"}</span>
    </button>
  );
}

export default function Header({ onSettings }: { onSettings?: () => void }) {
  const activeProvider = useFridayStore((state) => state.activeProvider);

  return (
    <header className="electron-drag relative z-30 flex h-[72px] items-center justify-between border-b border-[rgba(192,132,252,0.08)] px-4 shadow-[0_16px_40px_rgba(0,0,0,0.24)] sm:px-6">
      <div>
        <div className="font-[var(--font-cinzel)] text-[18px] font-bold tracking-[0.22em] text-transparent [background:linear-gradient(90deg,#c084fc,#818cf8,#f0abfc)] [-webkit-background-clip:text] sm:text-[22px] sm:tracking-[0.27em]">
          FRIDAY
        </div>
        <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.3em] text-[rgba(232,213,255,0.58)]">
          Personal AI OS
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <StatusDots />
        <MasterMuteButton />
        {onSettings ? (
          <button
            type="button"
            className="electron-no-drag grid size-10 place-items-center rounded-md border border-[rgba(192,132,252,0.18)] bg-[rgba(255,255,255,0.035)] text-[rgba(232,213,255,0.78)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_24px_rgba(0,0,0,0.18)] transition hover:border-[rgba(240,171,252,0.36)] hover:text-[#f4eaff]"
            aria-label="Open FRIDAY settings"
            title="FRIDAY Settings"
            onClick={onSettings}
          >
            <Settings size={17} />
          </button>
        ) : null}
        <div className="hidden text-right sm:block">
          <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#34d399] drop-shadow-[0_0_10px_rgba(52,211,153,0.65)]">
            All Systems Online
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-[0.22em] text-[rgba(232,213,255,0.48)]">
            {providerLabels[activeProvider]}
          </div>
        </div>
        <div className="ml-2 hidden items-center gap-1.5 md:flex">
          <WindowButton
            label="Minimize"
            icon={<Minus size={14} />}
            onClick={() => window.fridayDesktop?.minimize()}
          />
          <WindowButton
            label="Toggle maximize"
            icon={<Square size={12} />}
            onClick={() => window.fridayDesktop?.toggleMaximize()}
          />
          <WindowButton
            label="Close"
            icon={<X size={15} />}
            onClick={() => window.fridayDesktop?.close()}
          />
        </div>
      </div>
    </header>
  );
}
