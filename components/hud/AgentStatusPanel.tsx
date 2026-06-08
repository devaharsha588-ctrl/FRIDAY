"use client";

import { Activity, Cpu, Mic, MonitorCog, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import PanelTitle from "@/components/hud/PanelTitle";
import { useFridayStore } from "@/store/friday-store";

function StatusRow({
  icon,
  label,
  tone = "neutral",
  value,
}: {
  icon: ReactNode;
  label: string;
  tone?: "green" | "neutral" | "red" | "yellow";
  value: string;
}) {
  const color =
    tone === "green"
      ? "#34d399"
      : tone === "red"
        ? "#f87171"
        : tone === "yellow"
          ? "#fbbf24"
          : "rgba(232,213,255,0.7)";

  return (
    <div className="flex items-center justify-between gap-3 border-b border-[rgba(232,213,255,0.08)] py-2 last:border-b-0">
      <div className="flex min-w-0 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-[rgba(232,213,255,0.52)]">
        <span className="shrink-0" style={{ color }}>
          {icon}
        </span>
        <span className="truncate">{label}</span>
      </div>
      <span className="max-w-[118px] truncate text-right text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color }}>
        {value}
      </span>
    </div>
  );
}

function toneForDesktopCheck(status?: FridayDesktopCheckStatus): "green" | "neutral" | "red" | "yellow" {
  if (status === "ONLINE") {
    return "green";
  }

  if (status === "OFFLINE") {
    return "red";
  }

  if (status === "CHECKING") {
    return "yellow";
  }

  return "neutral";
}

export default function AgentStatusPanel() {
  const aiState = useFridayStore((state) => state.aiState);
  const micPermission = useFridayStore((state) => state.micPermission);
  const speechRecognitionActive = useFridayStore((state) => state.speechRecognitionActive);
  const voiceEnabled = useFridayStore((state) => state.voiceEnabled);
  const activeProvider = useFridayStore((state) => state.activeProvider);
  const providerConfigs = useFridayStore((state) => state.providerConfigs);
  const [desktopBridge, setDesktopBridge] = useState(false);
  const [desktopChecks, setDesktopChecks] = useState<FridayDesktopStartupChecks | null>(null);
  const [speakerCheck, setSpeakerCheck] = useState<FridayDesktopStartupChecks["speakers"]>({
    detail: "Waiting for SpeechSynthesis",
    status: "CHECKING",
  });
  const activeConfig = providerConfigs.find((provider) => provider.id === activeProvider);

  useEffect(() => {
    let mounted = true;

    const refreshDesktopChecks = async () => {
      const bridgeReady = Boolean(window.fridayDesktop?.executeAction);

      if (!mounted) {
        return;
      }

      setDesktopBridge(bridgeReady);

      if (!bridgeReady || !window.fridayDesktop?.getStartupChecks) {
        return;
      }

      try {
        const checks = await window.fridayDesktop.getStartupChecks();

        if (mounted) {
          setDesktopChecks(checks);
        }
      } catch {
        if (mounted) {
          setDesktopChecks(null);
        }
      }
    };

    void refreshDesktopChecks();
    const timer = window.setInterval(refreshDesktopChecks, 60_000);

    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const updateSpeakerStatus = () => {
      if (!("speechSynthesis" in window)) {
        setSpeakerCheck({
          detail: "SpeechSynthesis unavailable",
          status: "OFFLINE",
        });
        return;
      }

      const voices = window.speechSynthesis.getVoices();
      const englishVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith("en"));

      setSpeakerCheck({
        detail: englishVoice?.name ?? (voices.length ? voices[0].name : "Voice engine warming"),
        status: voices.length ? "ONLINE" : "CHECKING",
      });
    };

    updateSpeakerStatus();
    window.speechSynthesis?.addEventListener?.("voiceschanged", updateSpeakerStatus);

    return () => {
      window.speechSynthesis?.removeEventListener?.("voiceschanged", updateSpeakerStatus);
    };
  }, []);

  return (
    <section className="hud-panel rounded-lg p-4">
      <PanelTitle title="Agent Status" value={aiState} />
      <div className="relative z-10 rounded-md border border-[rgba(232,213,255,0.1)] bg-[rgba(0,0,0,0.16)] px-3">
        <StatusRow
          icon={<Activity size={13} />}
          label="Provider"
          tone={activeConfig ? "green" : "yellow"}
          value={activeConfig ? activeConfig.label : activeProvider}
        />
        <StatusRow
          icon={<MonitorCog size={13} />}
          label="Desktop IPC"
          tone={desktopBridge ? "green" : "yellow"}
          value={desktopBridge ? "ready" : "web mode"}
        />
        {desktopBridge ? (
          <>
            <StatusRow
              icon={<Cpu size={13} />}
              label="Ollama"
              tone={toneForDesktopCheck(desktopChecks?.ollama.status)}
              value={desktopChecks?.ollama.status ?? "CHECKING"}
            />
            <StatusRow
              icon={<Cpu size={13} />}
              label="Qwen"
              tone={toneForDesktopCheck(desktopChecks?.qwen.status)}
              value={desktopChecks?.qwen.status ?? "CHECKING"}
            />
          </>
        ) : null}
        <StatusRow
          icon={<Mic size={13} />}
          label="Recognition"
          tone={speechRecognitionActive ? "green" : micPermission === "denied" ? "red" : "yellow"}
          value={speechRecognitionActive ? "active" : micPermission}
        />
        <StatusRow
          icon={<Mic size={13} />}
          label="Microphone"
          tone={desktopBridge ? toneForDesktopCheck(desktopChecks?.microphone.status) : micPermission === "denied" ? "red" : "yellow"}
          value={desktopBridge ? desktopChecks?.microphone.status ?? "CHECKING" : micPermission}
        />
        <StatusRow
          icon={<Volume2 size={13} />}
          label="Voice"
          tone={voiceEnabled ? "green" : "red"}
          value={voiceEnabled ? "active" : "muted"}
        />
        <StatusRow
          icon={<Volume2 size={13} />}
          label="Speakers"
          tone={toneForDesktopCheck(speakerCheck.status)}
          value={speakerCheck.status}
        />
      </div>
      <div className="relative z-10 mt-3 truncate rounded-md border border-[rgba(192,132,252,0.1)] bg-[rgba(124,58,237,0.055)] px-3 py-2 text-[11px] font-semibold text-[rgba(232,213,255,0.72)]">
        {desktopChecks?.qwen.detail ?? (activeConfig ? activeConfig.model : "No active model yet")}
      </div>
    </section>
  );
}
