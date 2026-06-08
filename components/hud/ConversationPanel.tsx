"use client";

import { memo, useMemo } from "react";
import { Bot, UserRound } from "lucide-react";
import { useFridayStore } from "@/store/friday-store";

function formatTime(value: string) {
  try {
    const date = new Date(value);
    const hours = String(date.getUTCHours()).padStart(2, "0");
    const minutes = String(date.getUTCMinutes()).padStart(2, "0");

    return `${hours}:${minutes}`;
  } catch {
    return "--:--";
  }
}

function ConversationPanel() {
  const conversation = useFridayStore((state) => state.conversation);
  const entries = useMemo(() => conversation.slice(0, 15).reverse(), [conversation]);

  return (
    <section className="hud-panel conversation-panel chat-panel flex rounded-lg p-3">
      <div className="relative z-10 mb-2 flex items-center justify-between gap-3 border-b border-[rgba(232,213,255,0.08)] pb-2">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#f4eaff]">
            Conversation
          </div>
          <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[rgba(232,213,255,0.48)]">
            Live FRIDAY exchange
          </div>
        </div>
        <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[rgba(232,213,255,0.58)]">
          {entries.length}/15
        </div>
      </div>

      <div className="relative z-10 grid min-h-0 flex-1 content-start gap-1 overflow-y-auto pr-1 friday-scrollbar">
        {entries.map((entry) => {
          const friday = entry.role === "friday";

          return (
            <article
              key={entry.id}
              className={`grid grid-cols-[22px_1fr_auto] items-start gap-2 rounded-md border px-2 py-1 ${
                friday
                  ? "border-[rgba(192,132,252,0.13)] bg-[rgba(124,58,237,0.065)]"
                  : "border-[rgba(96,165,250,0.12)] bg-[rgba(96,165,250,0.045)]"
              }`}
            >
              <div
                className={`grid size-[22px] place-items-center rounded-md border ${
                  friday
                    ? "border-[rgba(192,132,252,0.24)] text-[#d8b4fe]"
                    : "border-[rgba(96,165,250,0.24)] text-[#93c5fd]"
                }`}
                aria-hidden="true"
              >
                {friday ? <Bot size={12} /> : <UserRound size={12} />}
              </div>
              <div className="min-w-0">
                <p className="whitespace-pre-wrap break-words text-[11px] font-medium leading-[1.12] text-[rgba(244,234,255,0.9)]">
                  <span className="mr-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[rgba(232,213,255,0.48)]">
                    {friday ? "FRIDAY" : "DEVA"}
                  </span>
                  {entry.content}
                </p>
              </div>
              <time className="pt-0.5 text-[8px] font-semibold text-[rgba(232,213,255,0.42)]">
                {formatTime(entry.createdAt)}
              </time>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default memo(ConversationPanel);
