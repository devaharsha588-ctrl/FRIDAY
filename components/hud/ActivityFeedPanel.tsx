"use client";

import { AlertTriangle, CheckCircle2, CircleDot, XCircle } from "lucide-react";
import PanelTitle from "@/components/hud/PanelTitle";
import type { ActivityEvent } from "@/store/friday-store";
import { useFridayStore } from "@/store/friday-store";

const eventTone: Record<ActivityEvent["kind"], { color: string; icon: typeof CircleDot }> = {
  error: { color: "#f87171", icon: XCircle },
  info: { color: "#20d6c7", icon: CircleDot },
  success: { color: "#34d399", icon: CheckCircle2 },
  warning: { color: "#fbbf24", icon: AlertTriangle },
};

function eventTime(createdAt: string) {
  return createdAt.includes("T") ? createdAt.slice(11, 19) : createdAt;
}

export default function ActivityFeedPanel() {
  const activityEvents = useFridayStore((state) => state.activityEvents);

  return (
    <section className="hud-panel activity-feed-panel min-h-0 rounded-lg p-4">
      <PanelTitle title="Activity Feed" value={`${activityEvents.length}/100`} />
      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto pr-1 friday-scrollbar">
        <div className="space-y-2">
          {activityEvents.map((event) => {
            const tone = eventTone[event.kind];
            const Icon = tone.icon;

            return (
              <article
                key={event.id}
                className="grid grid-cols-[22px_1fr] gap-2 border-b border-[rgba(232,213,255,0.07)] pb-2 last:border-b-0 last:pb-0"
              >
                <span
                  className="mt-0.5 grid size-5 place-items-center rounded border"
                  style={{ borderColor: `${tone.color}55`, color: tone.color }}
                >
                  <Icon size={12} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-[#f8efe3]">
                      {event.label}
                    </span>
                    <time className="shrink-0 text-[9px] font-bold tracking-[0.14em] text-[rgba(232,213,255,0.42)]">
                      {eventTime(event.createdAt)}
                    </time>
                  </div>
                  {event.detail ? (
                    <p className="mt-0.5 line-clamp-2 text-[10px] font-medium leading-snug text-[rgba(232,213,255,0.58)]">
                      {event.detail}
                    </p>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
