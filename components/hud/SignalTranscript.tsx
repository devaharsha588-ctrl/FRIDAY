"use client";

import { useFridayStore } from "@/store/friday-store";

export default function SignalTranscript() {
  const conversation = useFridayStore((state) => state.conversation);
  const latest = conversation.slice(0, 3);

  return (
    <section className="hud-panel rounded-lg p-4">
      <div className="relative z-10 space-y-3">
        {latest.map((entry) => (
          <div key={entry.id} className="border-b border-[rgba(192,132,252,0.08)] pb-3 last:border-0 last:pb-0">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.24em] text-[rgba(232,213,255,0.48)]">
              {entry.role === "friday" ? "FRIDAY" : "DEVA"}
            </div>
            <div className="line-clamp-2 text-sm font-medium leading-snug text-[rgba(232,213,255,0.82)]">
              {entry.content}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
