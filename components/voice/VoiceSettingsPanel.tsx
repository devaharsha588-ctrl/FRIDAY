"use client";

import { SlidersHorizontal, Volume2 } from "lucide-react";
import PanelTitle from "@/components/hud/PanelTitle";
import { useFridayStore } from "@/store/friday-store";

function RangeControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[rgba(232,213,255,0.58)]">
        <span>{label}</span>
        <span className="text-[#e8d5ff]">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="electron-no-drag h-1.5 w-full cursor-pointer accent-[#34d399]"
      />
    </label>
  );
}

export default function VoiceSettingsPanel() {
  const voiceEnabled = useFridayStore((state) => state.voiceEnabled);
  const voiceSettings = useFridayStore((state) => state.voiceSettings);
  const availableVoices = useFridayStore((state) => state.availableVoices);
  const setVoiceEnabled = useFridayStore((state) => state.setVoiceEnabled);
  const setVoiceSettings = useFridayStore((state) => state.setVoiceSettings);

  return (
    <section className="hud-panel rounded-lg p-4">
      <PanelTitle title="Voice Settings" value="Conversation" />
      <div className="relative z-10 space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-md border border-[rgba(52,211,153,0.18)] bg-[rgba(52,211,153,0.045)] px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <div className="flex items-center gap-2">
            <Volume2 size={15} className="text-[#34d399]" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#e8d5ff]">
              Voice Enabled
            </span>
          </div>
          <input
            type="checkbox"
            checked={voiceEnabled}
            onChange={(event) => setVoiceEnabled(event.target.checked)}
            className="electron-no-drag size-4 accent-[#34d399]"
            aria-label="Voice Enabled"
          />
        </div>

        <label className="block">
          <div className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[rgba(232,213,255,0.58)]">
            <SlidersHorizontal size={12} />
            Voice Selection
          </div>
          <select
            value={voiceSettings.voiceURI}
            onChange={(event) => setVoiceSettings({ voiceURI: event.target.value })}
            className="electron-no-drag h-10 w-full rounded-md border border-[rgba(192,132,252,0.14)] bg-[#0d0920] px-3 text-xs font-semibold text-[#e8d5ff] outline-none shadow-[inset_0_1px_18px_rgba(0,0,0,0.28)]"
          >
            <option value="">Auto select FRIDAY voice</option>
            {availableVoices.map((voice) => (
              <option key={voice.voiceURI} value={voice.voiceURI}>
                {voice.name} / {voice.lang}
              </option>
            ))}
          </select>
        </label>

        <RangeControl
          label="Speech Rate"
          value={voiceSettings.rate}
          min={0.65}
          max={1.25}
          step={0.01}
          onChange={(rate) => setVoiceSettings({ rate })}
        />
        <RangeControl
          label="Speech Pitch"
          value={voiceSettings.pitch}
          min={0.55}
          max={1.35}
          step={0.01}
          onChange={(pitch) => setVoiceSettings({ pitch })}
        />
        <RangeControl
          label="Speech Volume"
          value={voiceSettings.volume}
          min={0}
          max={1}
          step={0.01}
          onChange={(volume) => setVoiceSettings({ volume })}
        />
        <RangeControl
          label="Clap Sensitivity"
          value={voiceSettings.clapSensitivity}
          min={0.1}
          max={1}
          step={0.01}
          onChange={(clapSensitivity) => setVoiceSettings({ clapSensitivity })}
        />
      </div>
    </section>
  );
}
