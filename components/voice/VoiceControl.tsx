"use client";

import { Mic, MicOff, Radio } from "lucide-react";
import { useVoiceRuntime } from "@/components/voice/VoiceRuntime";
import { useFridayStore } from "@/store/friday-store";
import VoiceWaveform from "@/components/voice/VoiceWaveform";

export default function VoiceControl() {
  const { supported, error, startVoice, stopVoice } = useVoiceRuntime();
  const voiceEnabled = useFridayStore((state) => state.voiceEnabled);
  const listeningEnabled = useFridayStore((state) => state.listeningEnabled);
  const aiState = useFridayStore((state) => state.aiState);
  const conversationMode = useFridayStore((state) => state.conversationMode);
  const lastTranscript = useFridayStore((state) => state.lastTranscript);
  const micPermission = useFridayStore((state) => state.micPermission);

  return (
    <div className="hud-panel rounded-lg px-4 py-3">
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-md border border-[rgba(96,165,250,0.24)] bg-[rgba(96,165,250,0.06)] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_0_22px_rgba(96,165,250,0.16)]">
            <Radio size={18} />
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[rgba(232,213,255,0.62)]">
              Voice Link
            </div>
            <div className="mt-0.5 text-sm font-semibold uppercase tracking-[0.22em] text-[#e8d5ff]">
              {listeningEnabled ? (conversationMode ? "CONVERSATION" : aiState) : supported ? "READY" : "UNAVAILABLE"}
            </div>
            <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[rgba(232,213,255,0.45)]">
              Mic {micPermission} / Voice {voiceEnabled ? "active" : "muted"}
            </div>
          </div>
        </div>

        <VoiceWaveform />

        <button
          type="button"
          className="metal-button electron-no-drag inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-bold uppercase tracking-[0.2em]"
          onClick={listeningEnabled ? stopVoice : startVoice}
          disabled={!supported}
          title={listeningEnabled ? "Stop voice link" : "Start voice link"}
        >
          {listeningEnabled ? <MicOff size={16} /> : <Mic size={16} />}
          {listeningEnabled ? "Stop" : "Enable"}
        </button>
      </div>
      {error ? (
        <div className="relative z-10 mt-2 text-xs font-medium text-[#fbbf24]">{error}</div>
      ) : null}
      {lastTranscript ? (
        <div className="relative z-10 mt-2 truncate text-xs font-medium text-[rgba(232,213,255,0.58)]">
          Heard: {lastTranscript}
        </div>
      ) : null}
    </div>
  );
}
