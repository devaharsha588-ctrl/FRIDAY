"use client";

import { motion } from "framer-motion";
import { useFridayStore } from "@/store/friday-store";

const bars = Array.from({ length: 8 }, (_, index) => index);

export default function VoiceWaveform() {
  const aiState = useFridayStore((state) => state.aiState);
  const audioLevel = useFridayStore((state) => state.audioLevel);
  const voiceEnabled = useFridayStore((state) => state.voiceEnabled);

  return (
    <div
      className={`flex h-12 items-center justify-center gap-1.5 transition duration-300 ${
        voiceEnabled ? "opacity-100" : "opacity-35 saturate-50"
      }`}
      aria-hidden="true"
    >
      {bars.map((bar) => {
        const reactive = aiState === "LISTENING" || aiState === "SPEAKING";
        const height = reactive
          ? 12 + audioLevel * 34 + Math.sin((bar + 1) * 0.8) * 6
          : 12 + ((bar % 3) + 1) * 3;

        return (
          <motion.span
            key={bar}
            className={`w-1.5 rounded-full ${
              voiceEnabled
                ? "bg-[linear-gradient(180deg,#f0abfc,#60a5fa,#34d399)] shadow-[0_0_14px_rgba(192,132,252,0.5)]"
                : "bg-[linear-gradient(180deg,#fca5a5,#7f1d1d)] shadow-[0_0_8px_rgba(248,113,113,0.2)]"
            }`}
            animate={{ height }}
            transition={{ type: "spring", stiffness: 160, damping: 18 }}
          />
        );
      })}
    </div>
  );
}
