"use client";

import { create } from "zustand";
import { detectActionIntent, responseForAction } from "@/lib/actions/action-router";
import { executeFridayAction, hasDesktopActionBridge } from "@/lib/actions/client-actions";
import type {
  AIState,
  ProviderAttemptLog,
  ProviderConfig,
  ProviderId,
  ProviderStatus,
} from "@/lib/ai/types";
import { createMemory, parseMemoryCommand } from "@/lib/memory/commands";
import { loadClientMemories, saveClientMemory } from "@/lib/memory/client-memory";
import { inferBehaviorMemories } from "@/lib/memory/context";
import { topRelevantMemories } from "@/lib/memory/relevance";
import { initialMemories } from "@/lib/memory/seed";
import type { MemoryRecord } from "@/lib/memory/types";
import { routeModel } from "@/lib/routing/ai-router";
import {
  defaultVoiceSettings,
  type FridayVoiceDescriptor,
  type FridayVoiceSettings,
  loadVoiceEnabled,
  loadVoiceSettings,
  saveVoiceEnabled,
  saveVoiceSettings,
} from "@/lib/voice/friday-voice";

export type MicPermissionStatus =
  | "unknown"
  | "prompt"
  | "requesting"
  | "granted"
  | "denied"
  | "unsupported";

export interface ConversationEntry {
  id: string;
  role: "deva" | "friday";
  content: string;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  label: string;
  detail?: string;
  kind: "error" | "info" | "success" | "warning";
  createdAt: string;
}

interface CommandOptions {
  source?: "typed" | "voice";
  onSentence?: (sentence: string) => void;
}

interface FridayStore {
  aiState: AIState;
  isActivated: boolean;
  activationBurst: number;
  hudVisible: boolean;
  audioLevel: number;
  routedProvider: ProviderId;
  activeProvider: ProviderId;
  routeReason: string;
  providerConfigs: ProviderConfig[];
  memories: MemoryRecord[];
  conversation: ConversationEntry[];
  activityEvents: ActivityEvent[];
  lastResponse: string;
  lastTranscript: string;
  commandInput: string;
  voiceEnabled: boolean;
  listeningEnabled: boolean;
  conversationMode: boolean;
  conversationExpiresAt: number | null;
  voiceSettings: FridayVoiceSettings;
  availableVoices: FridayVoiceDescriptor[];
  micPermission: MicPermissionStatus;
  speechRecognitionActive: boolean;
  clapDetected: boolean;
  wakePhraseDetected: boolean;
  currentVoiceName: string;
  setAIState: (state: AIState) => void;
  activateFriday: (options?: { greet?: boolean }) => void;
  deactivateFriday: () => void;
  setHudVisible: (visible: boolean) => void;
  setAudioLevel: (level: number) => void;
  setProviderConfigs: (configs: ProviderConfig[]) => void;
  setAvailableVoices: (voices: FridayVoiceDescriptor[]) => void;
  setVoiceSettings: (settings: Partial<FridayVoiceSettings>) => void;
  setMicPermission: (status: MicPermissionStatus) => void;
  setSpeechRecognitionActive: (active: boolean) => void;
  setClapDetected: (detected: boolean) => void;
  setWakePhraseDetected: (detected: boolean) => void;
  setCurrentVoiceName: (name: string) => void;
  addActivityEvent: (
    label: string,
    detail?: string,
    kind?: ActivityEvent["kind"],
  ) => void;
  hydrateMemories: () => Promise<void>;
  addMemory: (record: MemoryRecord) => Promise<void>;
  setCommandInput: (input: string) => void;
  setVoiceEnabled: (enabled: boolean) => void;
  setListeningEnabled: (enabled: boolean) => void;
  enterConversationMode: (durationMs?: number) => void;
  expireConversationMode: () => void;
  processUserCommand: (input: string, options?: CommandOptions) => Promise<string | undefined>;
  injectFridayResponse: (response: string) => void;
}

const nowEntry = (role: ConversationEntry["role"], content: string): ConversationEntry => ({
  id: `${role}-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
  role,
  content,
  createdAt: new Date().toISOString(),
});

const nowActivity = (
  label: string,
  detail = "",
  kind: ActivityEvent["kind"] = "info",
): ActivityEvent => ({
  id: `activity-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
  label,
  detail,
  kind,
  createdAt: new Date().toISOString(),
});

function appendActivity(state: Pick<FridayStore, "activityEvents">, event: ActivityEvent) {
  return [event, ...state.activityEvents].slice(0, 100);
}

function stateActivityKind(aiState: AIState): ActivityEvent["kind"] {
  if (aiState === "SUCCESS") {
    return "success";
  }

  if (aiState === "EXECUTING" || aiState === "THINKING") {
    return "warning";
  }

  return "info";
}

const greeting =
  "Welcome back, Deva. I am FRIDAY, your personal AI assistant. All systems are operational. How may I assist you?";

const initialGreetingEntry: ConversationEntry = {
  content: greeting,
  createdAt: "2026-06-08T00:00:00.000Z",
  id: "friday-startup-greeting",
  role: "friday",
};

const providerIds: ProviderId[] = ["openai", "claude", "gemini", "deepseek", "grok", "ollama"];

function providerFromHeader(value: string | null): ProviderId | undefined {
  return providerIds.find((provider) => provider === value);
}

function extractSpeakableSegments(buffer: string) {
  const segments: string[] = [];
  let rest = buffer;
  let match = rest.match(/^([\s\S]*?[.!?])(?:\s+|$)/);

  while (match) {
    segments.push(match[1].trim());
    rest = rest.slice(match[0].length);
    match = rest.match(/^([\s\S]*?[.!?])(?:\s+|$)/);
  }

  return { segments, rest };
}

function decodeDiagnosticHeader<T>(value: string | null): T | undefined {
  if (!value) {
    return undefined;
  }

  try {
    return JSON.parse(decodeURIComponent(value)) as T;
  } catch {
    return undefined;
  }
}

function logClientAI(status: string, payload: Record<string, unknown>, error = false) {
  console[error ? "error" : "info"]("[FRIDAY AI]", {
    status,
    ...payload,
  });
}

function isElectronRuntime() {
  return typeof window !== "undefined" && Boolean(window.fridayDesktop?.runtime?.isElectron);
}

function fridayRuntimeHeaders(headers: Record<string, string> = {}) {
  return isElectronRuntime()
    ? {
        ...headers,
        "X-Friday-Runtime": "electron",
      }
    : headers;
}

function isDesktopQwenProvider(config: ProviderConfig) {
  return config.id === "ollama" && /^qwen3(?::|$)/i.test(config.model);
}

function statusFromProviderAttempt(attempt: ProviderAttemptLog): ProviderStatus | undefined {
  if (attempt.status === "response_received") {
    return "online";
  }

  if (attempt.status !== "error" && attempt.status !== "unavailable") {
    return undefined;
  }

  const message = attempt.message.toLowerCase();

  if (message.includes("429") || message.includes("quota") || message.includes("rate limit")) {
    return "rate_limited";
  }

  if (
    message.includes("401") ||
    message.includes("403") ||
    message.includes("api key") ||
    message.includes("auth") ||
    message.includes("permission")
  ) {
    return "auth_failed";
  }

  if (message.includes("timeout") || message.includes("timed out")) {
    return "timeout";
  }

  return attempt.status === "unavailable" ? "offline" : "error";
}

function mergeProviderAttempts(configs: ProviderConfig[], attempts?: ProviderAttemptLog[]) {
  if (!attempts?.length || !configs.length) {
    return configs;
  }

  const latest = new Map<ProviderId, ProviderAttemptLog>();

  attempts.forEach((attempt) => {
    const status = statusFromProviderAttempt(attempt);

    if (status) {
      latest.set(attempt.provider, attempt);
    }
  });

  if (!latest.size) {
    return configs;
  }

  return configs.map((config) => {
    const attempt = latest.get(config.id);
    const status = attempt ? statusFromProviderAttempt(attempt) : undefined;

    if (!attempt || !status) {
      return config;
    }

    return {
      ...config,
      checkedAt: attempt.timestamp,
      enabled: status === "online" || status === "active",
      model: attempt.model || config.model,
      reason: attempt.message,
      status,
    };
  });
}

async function persistMemoryToServer(record: MemoryRecord) {
  try {
    await fetch("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ record }),
    });
  } catch {
    // Local memory is authoritative; server persistence is additive.
  }
}

export const useFridayStore = create<FridayStore>((set, get) => ({
  aiState: "IDLE",
  isActivated: false,
  activationBurst: 0,
  hudVisible: false,
  audioLevel: 0,
  routedProvider: "openai",
  activeProvider: "ollama",
  routeReason: "OPENAI - GENERAL MODE",
  providerConfigs: [],
  memories: initialMemories,
  conversation: [initialGreetingEntry],
  activityEvents: [
    {
      createdAt: "2026-06-08T00:00:00.000Z",
      detail: "Local interface initialized.",
      id: "activity-startup",
      kind: "success",
      label: "FRIDAY online",
    },
  ],
  lastResponse: greeting,
  lastTranscript: "",
  commandInput: "",
  voiceEnabled: true,
  listeningEnabled: false,
  conversationMode: false,
  conversationExpiresAt: null,
  voiceSettings: defaultVoiceSettings,
  availableVoices: [],
  micPermission: "unknown",
  speechRecognitionActive: false,
  clapDetected: false,
  wakePhraseDetected: false,
  currentVoiceName: "",

  setAIState: (aiState) =>
    set((state) => {
      if (state.aiState === aiState) {
        return { aiState };
      }

      return {
        aiState,
        activityEvents: appendActivity(
          state,
          nowActivity("Core state changed", aiState, stateActivityKind(aiState)),
        ),
      };
    }),
  activateFriday: (options) => {
    const shouldGreet = options?.greet ?? true;

    set((state) => ({
      isActivated: true,
      conversationMode: true,
      conversationExpiresAt: Date.now() + 30_000,
      hudVisible: true,
      activationBurst: state.activationBurst + 1,
      activityEvents: appendActivity(
        state,
        nowActivity(
          shouldGreet ? "Wake sequence activated" : "Conversation mode activated",
          shouldGreet ? "Startup greeting queued." : "Listening without greeting replay.",
          "success",
        ),
      ),
      aiState: shouldGreet ? "SPEAKING" : "LISTENING",
      lastResponse: shouldGreet ? greeting : state.lastResponse,
      conversation: shouldGreet
        ? [nowEntry("friday", greeting), ...state.conversation.slice(0, 19)]
        : state.conversation,
    }));

    window.setTimeout(() => {
      if (shouldGreet && get().aiState === "SPEAKING" && get().lastResponse === greeting) {
        const state = get();
        state.setAIState(state.listeningEnabled || state.conversationMode ? "LISTENING" : "IDLE");
      }
    }, 9000);
  },
  deactivateFriday: () =>
    set({
      isActivated: false,
      conversationMode: false,
      conversationExpiresAt: null,
      aiState: "IDLE",
    }),
  setHudVisible: (hudVisible) => set({ hudVisible }),
  setAudioLevel: (audioLevel) => set({ audioLevel }),
  setProviderConfigs: (providerConfigs) =>
    set((state) => {
      const qwen = providerConfigs.find(isDesktopQwenProvider);
      const qwenOnline = qwen?.status === "online" || qwen?.status === "active";
      const previousQwen = state.providerConfigs.find(isDesktopQwenProvider);
      const qwenJustConnected = qwenOnline && previousQwen?.status !== "online" && previousQwen?.status !== "active";

      return {
        activeProvider: qwenOnline ? "ollama" : state.activeProvider,
        activityEvents: qwenJustConnected
          ? appendActivity(
              state,
              nowActivity(
                "Qwen Connected",
                `${qwen.model} is available at 127.0.0.1:11434.`,
                "success",
              ),
            )
          : state.activityEvents,
        providerConfigs,
        routedProvider: qwenOnline ? "ollama" : state.routedProvider,
        routeReason: qwenOnline ? "QWEN LOCAL - DESKTOP MODE" : state.routeReason,
      };
    }),
  setAvailableVoices: (availableVoices) => set({ availableVoices }),
  setVoiceSettings: (settings) => {
    const next = { ...get().voiceSettings, ...settings };
    saveVoiceSettings(next);
    set({ voiceSettings: next });
  },
  setMicPermission: (micPermission) => set({ micPermission }),
  setSpeechRecognitionActive: (speechRecognitionActive) => set({ speechRecognitionActive }),
  setClapDetected: (clapDetected) => set({ clapDetected }),
  setWakePhraseDetected: (wakePhraseDetected) => set({ wakePhraseDetected }),
  setCurrentVoiceName: (currentVoiceName) => set({ currentVoiceName }),
  addActivityEvent: (label, detail = "", kind = "info") =>
    set((state) => ({
      activityEvents: appendActivity(state, nowActivity(label, detail, kind)),
    })),
  hydrateMemories: async () => {
    const memories = await loadClientMemories();
    set({ memories, voiceEnabled: loadVoiceEnabled(), voiceSettings: loadVoiceSettings() });
  },
  addMemory: async (record) => {
    await saveClientMemory(record);
    set((state) => ({
      memories: [record, ...state.memories.filter((memory) => memory.id !== record.id)],
    }));
  },
  setCommandInput: (commandInput) => set({ commandInput }),
  setVoiceEnabled: (voiceEnabled) => {
    saveVoiceEnabled(voiceEnabled);

    if (!voiceEnabled && typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }

    set((state) => ({
      voiceEnabled,
      audioLevel: voiceEnabled ? state.audioLevel : 0,
      activityEvents: appendActivity(
        state,
        nowActivity("Voice output changed", voiceEnabled ? "Voice active." : "Voice muted.", voiceEnabled ? "success" : "warning"),
      ),
      aiState:
        !voiceEnabled && state.aiState === "SPEAKING"
          ? state.listeningEnabled || state.conversationMode
            ? "LISTENING"
            : "IDLE"
          : state.aiState,
    }));
  },
  setListeningEnabled: (listeningEnabled) => set({ listeningEnabled }),
  enterConversationMode: (durationMs = 30_000) =>
    set({
      isActivated: true,
      conversationMode: true,
      conversationExpiresAt: Date.now() + durationMs,
    }),
  expireConversationMode: () =>
    set((state) => ({
      conversationMode: false,
      conversationExpiresAt: null,
      isActivated: false,
      aiState:
        state.aiState === "SPEAKING" ||
        state.aiState === "THINKING" ||
        state.aiState === "EXECUTING"
          ? state.aiState
          : "IDLE",
    })),
  processUserCommand: async (input, options = {}) => {
    const trimmed = input.trim();

    if (!trimmed) {
      return undefined;
    }

    const route = routeModel(trimmed);
    const command = parseMemoryCommand(trimmed);
    const action = detectActionIntent(trimmed, get().memories);
    const routeReason = action ? "ACTION ROUTER / SYSTEM EXECUTION" : route.reason;

    set((state) => ({
      commandInput: "",
      aiState: action ? "EXECUTING" : command.matched ? "SPEAKING" : "THINKING",
      activityEvents: appendActivity(
        state,
        nowActivity(
          action ? "Action command detected" : command.matched ? "Memory command detected" : "AI request routed",
          action ? action.label : command.matched ? command.response ?? "Memory command." : route.reason,
          action ? "warning" : "info",
        ),
      ),
      lastTranscript: trimmed,
      routedProvider: route.preferredProvider,
      activeProvider: state.activeProvider,
      routeReason,
      conversationMode: options.source === "voice" ? true : state.conversationMode,
      conversationExpiresAt: options.source === "voice" ? Date.now() + 30_000 : state.conversationExpiresAt,
      conversation: [nowEntry("deva", trimmed), ...state.conversation.slice(0, 19)],
    }));

    if (command.record) {
      await get().addMemory(command.record);
      get().addActivityEvent("Memory stored", command.record.kind, "success");
      get().injectFridayResponse(command.response ?? "Memory secured.");

      try {
        await persistMemoryToServer(command.record);
      } catch {
        // Client-side memory is already saved; server persistence is additive.
      }

      return command.response;
    }

    if (command.matched) {
      get().addActivityEvent("Memory command acknowledged", command.response ?? "", "success");
      get().injectFridayResponse(command.response ?? "Memory command acknowledged.");
      return command.response;
    }

    if (action) {
      const desktopAvailable = hasDesktopActionBridge();
      const baseResponse = responseForAction(action, desktopAvailable, get().memories);
      let actionResultPromise: ReturnType<typeof executeFridayAction> | null = null;

      console.info("[FRIDAY ACTION]", {
        action,
        desktopAvailable,
        status: "selected",
      });
      get().addActivityEvent(
        "Action selected",
        `${action.kind} / ${action.label}`,
        "warning",
      );

      if (action.kind !== "showProjects") {
        if (!action.requiresDesktop || desktopAvailable) {
          actionResultPromise = executeFridayAction(action);
        } else {
          console.error("[FRIDAY ACTION]", {
            action,
            desktopAvailable,
            message: "Desktop bridge unavailable. Cannot execute local application action from web build.",
            status: "error",
          });
          get().addActivityEvent(
            "Action blocked",
            "Desktop bridge unavailable for local application action.",
            "error",
          );
        }
      }

      const actionResult = actionResultPromise
        ? await actionResultPromise.catch((error: unknown) => {
            const message =
              error instanceof Error ? error.message : "Unknown action execution failure.";

            console.error("[FRIDAY ACTION]", {
              action,
              message,
              status: "error",
            });
            get().addActivityEvent("Action failed", message, "error");

            return {
              message,
              success: false,
            };
          })
        : null;
      const fridayResponse =
        action.kind === "showProjects" ? baseResponse : actionResult?.message ?? baseResponse;
      get().addActivityEvent(
        actionResult?.success || action.kind === "showProjects" ? "Action completed" : "Action unavailable",
        fridayResponse,
        actionResult?.success || action.kind === "showProjects" ? "success" : "warning",
      );

      get().injectFridayResponse(fridayResponse);

      const actionRecord = createMemory(
        "conversation",
        `Action command: ${trimmed}\nFRIDAY response: ${fridayResponse}\nAction: ${action.kind} / ${action.label}\nTimestamp: ${new Date().toISOString()}`,
      );
      await get().addMemory(actionRecord);
      await persistMemoryToServer(actionRecord);

      const insight = inferBehaviorMemories(trimmed, get().memories)[0];

      if (insight) {
        const behaviorRecord = createMemory("behavior", insight);
        await get().addMemory(behaviorRecord);
        await persistMemoryToServer(behaviorRecord);
      }

      if (action.kind === "showProjects") {
        set({ aiState: "SUCCESS", routeReason: "ACTION ROUTER / PROJECTS READY" });
        window.setTimeout(() => {
          if (get().aiState === "SUCCESS") {
            const state = get();
            state.setAIState(state.listeningEnabled || state.conversationMode ? "LISTENING" : "IDLE");
          }
        }, 1800);

        return fridayResponse;
      }

      set({
        aiState: actionResult?.success ? "SUCCESS" : "IDLE",
        routeReason: actionResult?.success
          ? "ACTION ROUTER / SUCCESS"
          : "ACTION ROUTER / ACTION BLOCKED",
      });

      if (actionResult?.success) {
        window.setTimeout(() => {
          if (get().aiState === "SUCCESS") {
            const state = get();
            state.setAIState(
              state.listeningEnabled || state.conversationMode ? "LISTENING" : "IDLE",
            );
          }
        }, 1800);
      }


      return fridayResponse;
    }

    const relevant = topRelevantMemories(trimmed, get().memories, 5).map(
      (memory) => memory.content,
    );

    if (options.source === "voice" && options.onSentence) {
      try {
        logClientAI("request_sent", {
          preferredProvider: route.preferredProvider,
          routeReason: route.reason,
          source: "voice-stream",
        });
        if (isElectronRuntime()) {
          get().addActivityEvent("Qwen Selected", "Electron desktop mode", "success");
        }
        get().addActivityEvent(
          isElectronRuntime() ? "Request Sent" : "Provider request sent",
          isElectronRuntime() ? "Qwen Local / voice stream" : `${route.preferredProvider} / voice stream`,
          "warning",
        );

        const response = await fetch("/api/ai/stream", {
          method: "POST",
          headers: fridayRuntimeHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ query: trimmed, memories: relevant }),
        });

        if (!response.ok || !response.body) {
          throw new Error("AI stream unavailable.");
        }

        const streamedProvider = providerFromHeader(response.headers.get("X-Friday-Provider"));
        const streamedPreferred = providerFromHeader(
          response.headers.get("X-Friday-Preferred-Provider"),
        );
        const streamedRouteReason = response.headers.get("X-Friday-Route-Reason");
        const streamedAttempts = decodeDiagnosticHeader<ProviderAttemptLog[]>(
          response.headers.get("X-Friday-Provider-Errors"),
        );
        const streamedError = decodeDiagnosticHeader<string>(
          response.headers.get("X-Friday-Provider-Error"),
        );

        logClientAI("response_received", {
          attempts: streamedAttempts,
          fallback: response.headers.get("X-Friday-Fallback"),
          provider: streamedProvider,
          routeReason: streamedRouteReason,
          source: "voice-stream",
        });
        get().addActivityEvent(
          isElectronRuntime() && streamedProvider === "ollama"
            ? "Response Received"
            : "Provider stream opened",
          isElectronRuntime() && streamedProvider === "ollama"
            ? "Qwen Local stream opened."
            : `${streamedProvider ?? "ollama"} / ${streamedRouteReason || route.reason}`,
          "success",
        );

        if (streamedError) {
          logClientAI(
            "error",
            {
              attempts: streamedAttempts,
              error: streamedError,
              source: "voice-stream",
            },
            true,
          );
          get().addActivityEvent("Provider stream warning", streamedError, "warning");
        }

        set((state) => ({
          activeProvider: streamedProvider ?? "ollama",
          providerConfigs: mergeProviderAttempts(state.providerConfigs, streamedAttempts),
          routedProvider: streamedPreferred ?? route.preferredProvider,
          routeReason: streamedRouteReason || route.reason,
        }));

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullText = "";
        let pendingSpeech = "";

        while (true) {
          const { value, done } = await reader.read();

          if (done) {
            break;
          }

          const chunk = decoder.decode(value, { stream: true });
          fullText += chunk;
          pendingSpeech += chunk;

          const extracted = extractSpeakableSegments(pendingSpeech);
          pendingSpeech = extracted.rest;

          extracted.segments.forEach((sentence) => {
            if (sentence) {
              options.onSentence?.(sentence);
            }
          });
        }

        const tail = pendingSpeech.trim();

        if (tail) {
          options.onSentence(tail);
        }

        const fridayResponse =
          fullText.trim() ||
          "Local signal received, Deva. Ollama is available for development responses.";

        get().injectFridayResponse(fridayResponse);

        const record = createMemory(
          "conversation",
          `Voice transcript: ${trimmed}\nFRIDAY response: ${fridayResponse}\nProvider used: ${streamedProvider ?? "ollama"}\nTimestamp: ${new Date().toISOString()}`,
        );
        await get().addMemory(record);
        await persistMemoryToServer(record);

        const insight = inferBehaviorMemories(trimmed, get().memories)[0];

        if (insight) {
          const behaviorRecord = createMemory("behavior", insight);
          await get().addMemory(behaviorRecord);
          await persistMemoryToServer(behaviorRecord);
        }

        return fridayResponse;
      } catch (error) {
        logClientAI(
          "error",
          {
            error: error instanceof Error ? error.message : "AI stream unavailable.",
            source: "voice-stream",
          },
          true,
        );
        get().addActivityEvent(
          "Voice stream failed",
          error instanceof Error ? error.message : "AI stream unavailable.",
          "error",
        );
        // Fall back to the existing full-response route when streaming is unavailable.
      }
    }

    try {
      logClientAI("request_sent", {
        preferredProvider: route.preferredProvider,
        routeReason: route.reason,
        source: options.source ?? "typed",
      });
      if (isElectronRuntime()) {
        get().addActivityEvent("Qwen Selected", "Electron desktop mode", "success");
      }
      get().addActivityEvent(
        isElectronRuntime() ? "Request Sent" : "Provider request sent",
        isElectronRuntime()
          ? `Qwen Local / ${options.source ?? "typed"}`
          : `${route.preferredProvider} / ${options.source ?? "typed"}`,
        "warning",
      );

      const response = await fetch("/api/ai", {
        method: "POST",
        headers: fridayRuntimeHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ query: trimmed, memories: relevant }),
      });

      const data = (await response.json()) as {
        text?: string;
        provider?: ProviderId;
        preferredProvider?: ProviderId;
        routeReason?: string;
        fallbackUsed?: boolean;
        attempts?: ProviderAttemptLog[];
        error?: string;
      };

      set((state) => ({
        activeProvider: data.provider ?? "ollama",
        providerConfigs: mergeProviderAttempts(state.providerConfigs, data.attempts),
        routedProvider: data.preferredProvider ?? route.preferredProvider,
        routeReason: data.routeReason ?? route.reason,
      }));
      const fridayResponse =
        data.text?.trim() ||
        "Local signal received, Deva. Ollama is available for development responses.";

      logClientAI("response_received", {
        attempts: data.attempts,
        fallbackUsed: data.fallbackUsed,
        provider: data.provider,
        routeReason: data.routeReason,
        source: options.source ?? "typed",
      });
      get().addActivityEvent(
        isElectronRuntime() && data.provider === "ollama"
          ? "Response Received"
          : "Provider response received",
        isElectronRuntime() && data.provider === "ollama"
          ? "Qwen Local response received."
          : `${data.provider ?? "ollama"} / ${data.routeReason ?? route.reason}`,
        data.error ? "warning" : "success",
      );

      if (data.error) {
        logClientAI(
          "error",
          {
            attempts: data.attempts,
            error: data.error,
            source: options.source ?? "typed",
          },
          true,
        );
        get().addActivityEvent("Provider error", data.error, "error");
      }

      get().injectFridayResponse(fridayResponse);

      const record = createMemory(
        "conversation",
        `${options.source === "voice" ? "Voice transcript" : "User message"}: ${trimmed}\nFRIDAY response: ${fridayResponse}\nProvider used: ${data.provider ?? "ollama"}\nTimestamp: ${new Date().toISOString()}`,
      );
      await get().addMemory(record);
      await persistMemoryToServer(record);

      const insight = inferBehaviorMemories(trimmed, get().memories)[0];

      if (insight) {
        const behaviorRecord = createMemory("behavior", insight);
        await get().addMemory(behaviorRecord);
        await persistMemoryToServer(behaviorRecord);
      }

      return fridayResponse;
    } catch (error) {
      const fallback =
        error instanceof Error
          ? `AI route failed: ${error.message}`
          : "AI route failed: unknown request error.";
      logClientAI(
        "error",
        {
          error: fallback,
          source: options.source ?? "typed",
        },
        true,
      );
      get().addActivityEvent("AI route failed", fallback, "error");
      get().injectFridayResponse(fallback);
      return fallback;
    }
  },
  injectFridayResponse: (response) => {
    set((state) => ({
      aiState:
        state.voiceEnabled
          ? "SPEAKING"
          : state.listeningEnabled || state.conversationMode
            ? "LISTENING"
            : "IDLE",
      activityEvents: appendActivity(
        state,
        nowActivity(
          state.voiceEnabled ? "Speaking" : "FRIDAY response queued",
          response.slice(0, 120),
          "success",
        ),
      ),
      lastResponse: response,
      conversation: [nowEntry("friday", response), ...state.conversation.slice(0, 19)],
    }));

    window.setTimeout(() => {
      if (get().aiState !== "SPEAKING") {
        return;
      }

      const synthesisSpeaking =
        typeof window !== "undefined" && Boolean(window.speechSynthesis?.speaking);

      if (synthesisSpeaking) {
        return;
      }

      const state = get();
      state.setAIState(state.listeningEnabled || state.conversationMode ? "LISTENING" : "IDLE");
    }, Math.min(5200, 1400 + response.length * 18));
  },
}));
