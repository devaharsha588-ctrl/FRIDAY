"use client";

import { Bug, CheckCircle2, CircleAlert, RadioTower } from "lucide-react";
import PanelTitle from "@/components/hud/PanelTitle";
import ProgressBar from "@/components/hud/ProgressBar";
import { useFridayStore } from "@/store/friday-store";

function DebugRow({
  label,
  value,
  active,
}: {
  label: string;
  value: string;
  active?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[rgba(192,132,252,0.08)] py-2 last:border-b-0">
      <div className="flex min-w-0 items-center gap-2">
        {active ? (
          <CheckCircle2 size={13} className="shrink-0 text-[#34d399]" />
        ) : (
          <CircleAlert size={13} className="shrink-0 text-[rgba(232,213,255,0.42)]" />
        )}
        <span className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-[rgba(232,213,255,0.58)]">
          {label}
        </span>
      </div>
      <span
        className="max-w-[150px] truncate text-right text-[10px] font-bold uppercase tracking-[0.16em]"
        style={{ color: active ? "#34d399" : "rgba(232,213,255,0.58)" }}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}

export default function VoiceDebugPanel() {
  const audioLevel = useFridayStore((state) => state.audioLevel);
  const micPermission = useFridayStore((state) => state.micPermission);
  const clapDetected = useFridayStore((state) => state.clapDetected);
  const wakePhraseDetected = useFridayStore((state) => state.wakePhraseDetected);
  const speechRecognitionActive = useFridayStore((state) => state.speechRecognitionActive);
  const currentVoiceName = useFridayStore((state) => state.currentVoiceName);

  return (
    <section className="hud-panel rounded-lg p-4">
      <PanelTitle title="Voice Debug" value="Diagnostics" />
      <div className="relative z-10 space-y-3">
        <div className="rounded-md border border-[rgba(96,165,250,0.16)] bg-[rgba(96,165,250,0.04)] p-3">
          <div className="mb-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[rgba(232,213,255,0.62)]">
              <RadioTower size={13} />
              Current Volume
            </div>
            <div className="text-[10px] font-bold text-[#e8d5ff]">{audioLevel.toFixed(2)}</div>
          </div>
          <ProgressBar value={audioLevel * 100} color="#34d399" />
        </div>

        <div className="rounded-md border border-[rgba(192,132,252,0.12)] bg-[rgba(0,0,0,0.14)] px-3">
          <DebugRow
            label="Mic Permission"
            value={micPermission}
            active={micPermission === "granted"}
          />
          <DebugRow
            label="Clap Detected"
            value={clapDetected ? "yes" : "no"}
            active={clapDetected}
          />
          <DebugRow
            label="Wake Phrase"
            value={wakePhraseDetected ? "detected" : "waiting"}
            active={wakePhraseDetected}
          />
          <DebugRow
            label="Recognition"
            value={speechRecognitionActive ? "active" : "inactive"}
            active={speechRecognitionActive}
          />
        </div>

        <div className="rounded-md border border-[rgba(52,211,153,0.16)] bg-[rgba(52,211,153,0.045)] px-3 py-2">
          <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[rgba(232,213,255,0.58)]">
            <Bug size={12} />
            Current Voice Name
          </div>
          <div className="truncate text-xs font-semibold text-[#e8d5ff]" title={currentVoiceName}>
            {currentVoiceName || "Waiting for system voices"}
          </div>
        </div>
      </div>
    </section>
  );
}
