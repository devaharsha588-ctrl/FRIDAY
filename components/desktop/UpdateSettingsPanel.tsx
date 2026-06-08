"use client";

import { DownloadCloud, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import PanelTitle from "@/components/hud/PanelTitle";
import { useFridayStore } from "@/store/friday-store";

export default function UpdateSettingsPanel() {
  const addActivityEvent = useFridayStore((state) => state.addActivityEvent);
  const [settings, setSettings] = useState<FridayUpdateSettings | null>(null);
  const [checking, setChecking] = useState(false);
  const desktopReady = typeof window !== "undefined" && Boolean(window.fridayDesktop?.getUpdateSettings);

  const refreshSettings = useCallback(async () => {
    const response = await window.fridayDesktop?.getUpdateSettings?.();

    if (response) {
      setSettings(response);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const getUpdateSettings = window.fridayDesktop?.getUpdateSettings;

    if (!desktopReady || !getUpdateSettings) {
      return undefined;
    }

    getUpdateSettings().then((response) => {
      if (!cancelled) {
        setSettings(response);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [desktopReady]);

  const toggleAutomaticInstall = useCallback(
    async (automaticallyInstallUpdates: boolean) => {
      const response = await window.fridayDesktop?.setUpdateSettings?.({
        automaticallyInstallUpdates,
      });

      if (response) {
        setSettings(response);
      }
    },
    [],
  );

  const checkNow = useCallback(async () => {
    setChecking(true);
    addActivityEvent("Checking for updates", "Manual GitHub Releases check.", "info");

    try {
      const response = await window.fridayDesktop?.checkForUpdates?.();

      if (response && !response.success) {
        addActivityEvent("Update check failed", response.message, "error");
      }
    } finally {
      setChecking(false);
      void refreshSettings();
    }
  }, [addActivityEvent, refreshSettings]);

  const automaticallyInstallUpdates =
    settings?.settings.automaticallyInstallUpdates ?? true;
  const latestVersion = settings?.latestVersion ?? settings?.status.latestVersion ?? null;
  const updaterConfigReady = settings?.status.updateConfig.some((config) => config.exists) ?? false;

  return (
    <section className="hud-panel rounded-lg p-4">
      <PanelTitle title="About" value={settings?.provider.toUpperCase() ?? "DESKTOP"} />
      <div className="relative z-10 space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-md border border-[rgba(52,211,153,0.18)] bg-[rgba(52,211,153,0.045)] px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <div className="flex items-center gap-2">
            <DownloadCloud size={15} className="text-[#34d399]" />
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#e8d5ff]">
              Automatically install updates
            </span>
          </div>
          <input
            type="checkbox"
            checked={automaticallyInstallUpdates}
            disabled={!desktopReady}
            onChange={(event) => toggleAutomaticInstall(event.target.checked)}
            className="electron-no-drag size-4 accent-[#34d399]"
            aria-label="Automatically install updates"
          />
        </div>

        <div className="rounded-md border border-[rgba(232,213,255,0.1)] bg-[rgba(0,0,0,0.16)] px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[rgba(232,213,255,0.62)]">
          <div className="flex items-center justify-between gap-3">
            <span>Current Version</span>
            <span className="text-[#e8d5ff]">{settings?.currentVersion ?? "web mode"}</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <span>Latest Version</span>
            <span className="text-[#e8d5ff]">{latestVersion ?? "Unknown"}</span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <span>Release Source</span>
            <span className="max-w-[170px] truncate text-right text-[#e8d5ff]">
              {settings?.repository ?? "desktop only"}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <span>Updater Config</span>
            <span className={updaterConfigReady ? "text-[#34d399]" : "text-[#fb7185]"}>
              {settings ? (updaterConfigReady ? "FOUND" : "MISSING") : "Unknown"}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="metal-button electron-no-drag inline-flex h-10 w-full items-center justify-center gap-2 rounded-md px-3 text-[10px] font-bold uppercase tracking-[0.18em]"
          disabled={!desktopReady || checking}
          onClick={checkNow}
        >
          <RefreshCw size={14} className={checking ? "animate-spin" : ""} />
          {checking ? "Checking" : "Check for Updates"}
        </button>
      </div>
    </section>
  );
}
