"use client";

import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { Network, PanelLeftOpen, PanelRightOpen, X } from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import DesktopUpdateRuntime from "@/components/desktop/DesktopUpdateRuntime";
import UpdateSettingsPanel from "@/components/desktop/UpdateSettingsPanel";
import AgentStatusPanel from "@/components/hud/AgentStatusPanel";
import ActivityFeedPanel from "@/components/hud/ActivityFeedPanel";
import CommandDock from "@/components/hud/CommandDock";
import ConversationPanel from "@/components/hud/ConversationPanel";
import CoreStatusPanel from "@/components/hud/CoreStatusPanel";
import MemoryPanel from "@/components/hud/MemoryPanel";
import OrchestratorPanel from "@/components/hud/OrchestratorPanel";
import ProjectsPanel from "@/components/hud/ProjectsPanel";
import Header from "@/components/layout/Header";
import VoiceControl from "@/components/voice/VoiceControl";
import VoiceDebugPanel from "@/components/voice/VoiceDebugPanel";
import { VoiceRuntimeProvider } from "@/components/voice/VoiceRuntime";
import VoiceSettingsPanel from "@/components/voice/VoiceSettingsPanel";
import type { ProviderConfig } from "@/lib/ai/types";
import { useFridayStore } from "@/store/friday-store";

const IntelligenceOrb = dynamic(() => import("@/components/orb/IntelligenceOrb"), {
  ssr: false,
  loading: () => (
    <div className="grid size-full place-items-center text-xs font-bold uppercase tracking-[0.28em] text-[rgba(232,213,255,0.56)]">
      Core initializing
    </div>
  ),
});

type MobilePanel = "network" | "status" | null;

function IconButton({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="metal-button electron-no-drag inline-flex h-10 items-center gap-2 rounded-md px-3 text-[10px] font-bold uppercase tracking-[0.16em]"
      onClick={onClick}
      title={label}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function LeftSidebar() {
  return (
    <aside className="relative z-[5] hidden h-full min-h-0 overflow-y-auto p-3 friday-scrollbar min-[1200px]:block">
      <OrchestratorPanel />
    </aside>
  );
}

function RightSidebar() {
  return (
    <aside className="relative z-[5] hidden h-full min-h-0 overflow-y-auto p-3 friday-scrollbar min-[1200px]:grid min-[1200px]:content-start min-[1200px]:gap-3">
      <ProjectsPanel />
      <AgentStatusPanel />
      <ActivityFeedPanel />
    </aside>
  );
}

function CenterCore() {
  const isActivated = useFridayStore((state) => state.isActivated);

  return (
    <section className="friday-center-stack flex h-full min-h-0 flex-col p-3">
      <motion.div
        className="reactor-container"
        animate={{ scale: isActivated ? 1.015 : 1 }}
        transition={{ type: "spring", stiffness: 90, damping: 18 }}
      >
        <div className="reactor-frame">
          <IntelligenceOrb />
        </div>
      </motion.div>

      <ConversationPanel />
      <CommandDock />
    </section>
  );
}

function ResponsivePanelDrawer({
  activePanel,
  onClose,
  onPanelChange,
}: {
  activePanel: MobilePanel;
  onClose: () => void;
  onPanelChange: (panel: MobilePanel) => void;
}) {
  return (
    <AnimatePresence>
      {activePanel ? (
        <motion.div
          className="fixed inset-0 z-[100] bg-[rgba(0,0,0,0.55)] min-[1200px]:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button className="absolute inset-0 cursor-default" type="button" onClick={onClose} aria-label="Close panels" />
          <motion.aside
            className="absolute bottom-0 left-0 right-0 max-h-[78vh] overflow-hidden rounded-t-lg border border-[rgba(232,213,255,0.14)] bg-[#090713] p-3 shadow-[0_-18px_45px_rgba(0,0,0,0.42)] sm:left-auto sm:top-0 sm:h-full sm:max-h-none sm:w-[360px] sm:rounded-l-lg sm:rounded-tr-none"
            initial={{ y: 28, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 28, opacity: 0 }}
            transition={{ duration: 0.24 }}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex min-w-0 gap-2">
                {[
                  ["network", "Network"],
                  ["status", "Status"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`electron-no-drag rounded-md px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] transition ${
                      activePanel === key
                        ? "bg-[rgba(139,92,246,0.2)] text-[#ddd6fe]"
                        : "bg-[rgba(255,255,255,0.04)] text-[rgba(232,213,255,0.62)]"
                    }`}
                    onClick={() => onPanelChange(key as MobilePanel)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="electron-no-drag grid size-9 shrink-0 place-items-center rounded-md border border-[rgba(232,213,255,0.14)]"
                onClick={onClose}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="h-[calc(78vh-76px)] overflow-y-auto pr-1 friday-scrollbar sm:h-[calc(100vh-76px)]">
              {activePanel === "network" ? <OrchestratorPanel /> : null}
              {activePanel === "status" ? (
                <div className="grid gap-3">
                  <ProjectsPanel />
                  <AgentStatusPanel />
                  <ActivityFeedPanel />
                </div>
              ) : null}
            </div>
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function ModalShell({
  children,
  onClose,
  title,
}: {
  children: ReactNode;
  onClose: () => void;
  title: string;
}) {
  return (
    <motion.div
      className="fixed inset-0 z-[100] grid place-items-center bg-[rgba(0,0,0,0.62)] p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <button className="absolute inset-0 cursor-default" type="button" onClick={onClose} aria-label={`Close ${title}`} />
      <motion.div
        className="relative max-h-[84vh] w-full max-w-[920px] overflow-y-auto friday-scrollbar"
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 14 }}
      >
        <button
          type="button"
          className="electron-no-drag absolute right-3 top-3 z-20 grid size-9 place-items-center rounded-md border border-[rgba(232,213,255,0.14)] bg-[rgba(0,0,0,0.28)]"
          onClick={onClose}
          aria-label={`Close ${title}`}
        >
          <X size={16} />
        </button>
        {children}
      </motion.div>
    </motion.div>
  );
}

function SettingsContent() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <CoreStatusPanel />
      <VoiceControl />
      <VoiceSettingsPanel />
      <UpdateSettingsPanel />
      <VoiceDebugPanel />
      <div className="sm:col-span-2">
        <MemoryPanel />
      </div>
    </div>
  );
}

function fridayRuntimeHeaders() {
  return typeof window !== "undefined" && window.fridayDesktop?.runtime?.isElectron
    ? { "X-Friday-Runtime": "electron" }
    : undefined;
}

function FridayShellSurface() {
  const setHudVisible = useFridayStore((state) => state.setHudVisible);
  const hydrateMemories = useFridayStore((state) => state.hydrateMemories);
  const setProviderConfigs = useFridayStore((state) => state.setProviderConfigs);
  const [activePanel, setActivePanel] = useState<MobilePanel>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const refreshProviderStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/status", {
        cache: "no-store",
        headers: fridayRuntimeHeaders(),
      });
      const data = (await response.json()) as {
        providers?: ProviderConfig[];
        startup?: { providers?: ProviderConfig[] };
      };
      const providers = data.providers ?? data.startup?.providers;

      if (providers) {
        setProviderConfigs(providers);
      }
    } catch (error) {
      console.info("[FRIDAY AI]", {
        error: error instanceof Error ? error.message : "Provider health check failed.",
        status: "provider_health_poll_failed",
      });
    }
  }, [setProviderConfigs]);

  useEffect(() => {
    void hydrateMemories();
    setHudVisible(true);
  }, [hydrateMemories, setHudVisible]);

  useEffect(() => {
    void refreshProviderStatus();
    const timer = window.setInterval(() => {
      void refreshProviderStatus();
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [refreshProviderStatus]);

  return (
    <main className="friday-background holographic-floor relative h-screen overflow-hidden">
      <div className="scanline pointer-events-none fixed inset-0 z-0 opacity-[0.028]" />
      <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_center,transparent_0%,transparent_62%,rgba(0,0,0,0.24)_100%)]" />

      <Header onSettings={() => setSettingsOpen(true)} />

      <section className="relative z-10 h-[calc(100vh-72px)] overflow-hidden">
        <div className="grid h-full min-h-0 grid-cols-1 min-[1200px]:grid-cols-[280px_minmax(0,1fr)_280px]">
          <LeftSidebar />
          <CenterCore />
          <RightSidebar />
        </div>

        <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex justify-between min-[1200px]:hidden">
          <div className="pointer-events-auto">
            <IconButton
              icon={<PanelLeftOpen size={15} />}
              label="Network"
              onClick={() => setActivePanel("network")}
            />
          </div>
          <div className="pointer-events-auto">
            <IconButton
              icon={<PanelRightOpen size={15} />}
              label="Status"
              onClick={() => setActivePanel("status")}
            />
          </div>
        </div>
      </section>

      <ResponsivePanelDrawer
        activePanel={activePanel}
        onClose={() => setActivePanel(null)}
        onPanelChange={setActivePanel}
      />

      <AnimatePresence>
        {settingsOpen ? (
          <ModalShell title="FRIDAY Settings" onClose={() => setSettingsOpen(false)}>
            <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[rgba(232,213,255,0.62)]">
              <Network size={14} />
              FRIDAY Settings
            </div>
            <SettingsContent />
          </ModalShell>
        ) : null}
      </AnimatePresence>
      <DesktopUpdateRuntime />
    </main>
  );
}

export default function FridayShell() {
  return (
    <VoiceRuntimeProvider>
      <FridayShellSurface />
    </VoiceRuntimeProvider>
  );
}
