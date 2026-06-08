"use client";

import { DatabaseZap } from "lucide-react";
import { useMemo } from "react";
import PanelTitle from "@/components/hud/PanelTitle";
import { useFridayStore } from "@/store/friday-store";

const categories = ["profile", "project", "goal", "preference", "behavior", "conversation"] as const;

export default function MemoryPanel() {
  const memories = useFridayStore((state) => state.memories);
  const counts = useMemo(
    () =>
      categories.map((category) => ({
        category,
        count: memories.filter((memory) => memory.kind === category).length,
      })),
    [memories],
  );

  return (
    <section className="hud-panel rounded-lg p-4">
      <PanelTitle title="Deva Brain" value={`${memories.length} nodes`} />
      <div className="relative z-10 grid grid-cols-2 gap-2">
        {counts.map(({ category, count }) => (
          <div
            key={category}
            className="rounded-md border border-[rgba(232,213,255,0.1)] bg-[rgba(0,0,0,0.16)] px-2.5 py-2"
          >
            <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[rgba(232,213,255,0.58)]">
              <DatabaseZap size={10} />
              <span className="truncate">{category}</span>
            </div>
            <div className="mt-1 text-lg font-semibold leading-none text-[#f4eaff]">{count}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
