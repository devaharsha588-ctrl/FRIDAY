"use client";

import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";
import { useVoiceSystem } from "@/lib/voice/use-voice-system";

type VoiceRuntimeValue = ReturnType<typeof useVoiceSystem>;

const fallbackRuntime: VoiceRuntimeValue = {
  error: "Voice runtime is not mounted.",
  speak: () => undefined,
  startVoice: async () => undefined,
  stopVoice: () => undefined,
  supported: false,
};

const VoiceRuntimeContext = createContext<VoiceRuntimeValue>(fallbackRuntime);

export function VoiceRuntimeProvider({ children }: { children: ReactNode }) {
  const runtime = useVoiceSystem();
  const value = useMemo(
    () => ({
      error: runtime.error,
      speak: runtime.speak,
      startVoice: runtime.startVoice,
      stopVoice: runtime.stopVoice,
      supported: runtime.supported,
    }),
    [runtime.error, runtime.speak, runtime.startVoice, runtime.stopVoice, runtime.supported],
  );

  return <VoiceRuntimeContext.Provider value={value}>{children}</VoiceRuntimeContext.Provider>;
}

export function useVoiceRuntime() {
  return useContext(VoiceRuntimeContext);
}
