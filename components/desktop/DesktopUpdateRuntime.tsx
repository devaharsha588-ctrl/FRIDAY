"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Download, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFridayStore } from "@/store/friday-store";

type UpdateNoticeKind = "available" | "downloaded" | "downloading" | "error";

interface UpdateNotice {
  detail?: string;
  kind: UpdateNoticeKind;
  message: string;
  percent?: number;
}

function activityKindForEvent(event: FridayUpdateEvent) {
  if (event.type === "error") {
    return "error" as const;
  }

  if (event.type === "update-downloaded" || event.type === "installing-update") {
    return "success" as const;
  }

  if (
    event.type === "download-progress" ||
    event.type === "download-started" ||
    event.type === "update-available"
  ) {
    return "warning" as const;
  }

  return "info" as const;
}

function activityLabelForEvent(event: FridayUpdateEvent) {
  if (event.activity) {
    return event.activity;
  }

  const labels: Record<FridayUpdateEventType, string> = {
    "checking-for-update": "Checking for updates",
    "download-progress": "Downloading update",
    "download-started": "Download started",
    error: "Update failed",
    "installing-update": "Installing update",
    "update-available": "Update available",
    "update-downloaded": "Update downloaded",
    "update-not-available": "No update available",
    "update-settings-changed": "Update settings changed",
  };

  return labels[event.type];
}

function detailForEvent(event: FridayUpdateEvent) {
  const progress = event.percent !== undefined ? ` ${event.percent}%` : "";
  const error = event.error ? ` Error: ${event.error}` : "";

  return `${event.message}${progress}${error}`.trim();
}

function notificationForEvent(event: FridayUpdateEvent): UpdateNotice | null {
  if (event.type === "update-available") {
    return {
      detail: event.version ? `Version ${event.version}` : undefined,
      kind: "available",
      message: event.version
        ? `Boss, FRIDAY v${event.version} is available.`
        : "Boss, a new FRIDAY version is available.",
    };
  }

  if (event.type === "download-started" || event.type === "download-progress") {
    return {
      detail: event.percent !== undefined ? `${event.percent}% downloaded` : "Downloading in background",
      kind: "downloading",
      message: "Downloading FRIDAY update.",
      percent: event.percent,
    };
  }

  if (event.type === "update-downloaded") {
    return {
      detail: event.autoInstallInMs
        ? "Automatic install is armed."
        : event.version
          ? `Version ${event.version}`
          : undefined,
      kind: "downloaded",
      message: "Restart now to install.",
    };
  }

  if (event.type === "error") {
    return {
      detail: event.error,
      kind: "error",
      message: event.message || "FRIDAY update failed.",
    };
  }

  return null;
}

export default function DesktopUpdateRuntime() {
  const addActivityEvent = useFridayStore((state) => state.addActivityEvent);
  const [notice, setNotice] = useState<UpdateNotice | null>(null);
  const seenEvents = useRef(new Set<string>());

  const handleEvent = useCallback(
    (event: FridayUpdateEvent) => {
      const key = event.id ?? `${event.type}-${event.checkedAt}-${event.percent ?? ""}-${event.version ?? ""}`;

      if (seenEvents.current.has(key)) {
        return;
      }

      seenEvents.current.add(key);
      addActivityEvent(activityLabelForEvent(event), detailForEvent(event), activityKindForEvent(event));

      const nextNotice = notificationForEvent(event);

      if (nextNotice) {
        setNotice(nextNotice);
      }
    },
    [addActivityEvent],
  );

  useEffect(() => {
    const desktop = window.fridayDesktop;

    if (!desktop?.onUpdateEvent) {
      return undefined;
    }

    void desktop.getUpdateSettings?.().then((settings) => {
      const events = settings?.status.events ?? [];
      events.slice().reverse().forEach(handleEvent);
    });

    return desktop.onUpdateEvent(handleEvent);
  }, [handleEvent]);

  const dismiss = useCallback(async () => {
    await window.fridayDesktop?.postponeUpdate?.();
    setNotice(null);
  }, []);

  const updateNow = useCallback(async () => {
    if (notice?.kind === "downloaded") {
      await window.fridayDesktop?.installUpdate?.();
      return;
    }

    await window.fridayDesktop?.downloadUpdate?.();
    setNotice((current) =>
      current
        ? {
            ...current,
            detail: "Downloading in background",
            kind: "downloading",
            message: "Downloading FRIDAY update.",
          }
        : current,
    );
  }, [notice?.kind]);

  return (
    <AnimatePresence>
      {notice ? (
        <motion.aside
          className="fixed bottom-4 right-4 z-[100] w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-lg border border-[rgba(232,213,255,0.16)] bg-[rgba(8,6,18,0.92)] p-4 shadow-[0_24px_70px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md"
          initial={{ opacity: 0, scale: 0.96, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 18 }}
          role="status"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#f8efe3]">
                FRIDAY Update
              </div>
              <p className="mt-2 text-sm font-semibold leading-snug text-[#e8d5ff]">
                {notice.message}
              </p>
              {notice.detail ? (
                <p className="mt-1 text-xs font-medium text-[rgba(232,213,255,0.62)]">
                  {notice.detail}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              className="electron-no-drag grid size-8 shrink-0 place-items-center rounded-md border border-[rgba(232,213,255,0.12)] text-[rgba(232,213,255,0.7)]"
              onClick={dismiss}
              aria-label="Dismiss update notification"
            >
              <X size={15} />
            </button>
          </div>

          {notice.kind === "downloading" ? (
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[rgba(255,255,255,0.08)]">
              <motion.div
                className="h-full rounded-full bg-[#34d399]"
                animate={{ width: `${notice.percent ?? 18}%` }}
                transition={{ duration: 0.28 }}
              />
            </div>
          ) : null}

          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              className="metal-button electron-no-drag inline-flex h-9 items-center gap-2 rounded-md px-3 text-[10px] font-bold uppercase tracking-[0.18em]"
              onClick={dismiss}
            >
              Later
            </button>
            {notice.kind === "available" || notice.kind === "downloaded" ? (
              <button
                type="button"
                className="metal-button electron-no-drag inline-flex h-9 items-center gap-2 rounded-md px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#d9fff2]"
                onClick={updateNow}
              >
                {notice.kind === "downloaded" ? <RotateCcw size={14} /> : <Download size={14} />}
                {notice.kind === "downloaded" ? "Install Update Now" : "Update Now"}
              </button>
            ) : null}
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
