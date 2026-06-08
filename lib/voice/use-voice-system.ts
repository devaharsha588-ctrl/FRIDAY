"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFridayStore } from "@/store/friday-store";
import {
  describeVoice,
  getBestFridayVoice,
} from "@/lib/voice/friday-voice";

const GREETING =
  "Welcome back, Deva. I am FRIDAY, your personal AI assistant. All systems are operational. How may I assist you?";
const CONVERSATION_WINDOW_MS = 30_000;
const WAKE_PATTERNS = [
  /wake up daddy'?s home/i,
  /\bhey friday\b/i,
  /\bfriday\b/i,
];

let startupGreetingSpoken = false;

function getRecognitionConstructor() {
  if (typeof window === "undefined") {
    return undefined;
  }

  return window.SpeechRecognition ?? window.webkitSpeechRecognition;
}

function detectWakeCommand(transcript: string) {
  const normalized = transcript.trim();
  const pattern = WAKE_PATTERNS.find((candidate) => candidate.test(normalized));

  if (!pattern) {
    return { detected: false, remainder: normalized };
  }

  return {
    detected: true,
    remainder: normalized.replace(pattern, "").trim(),
  };
}

export function useVoiceSystem() {
  const [supported, setSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const conversationTimerRef = useRef<number | null>(null);
  const speechPulseTimerRef = useRef<number | null>(null);
  const autoStartAttemptedRef = useRef(false);
  const speechQueueRef = useRef<string[]>([]);
  const speakingRef = useRef(false);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const lastClapRef = useRef(0);
  const lastFinalTranscriptRef = useRef("");
  const ignoreRecognitionUntilRef = useRef(0);

  const voiceEnabled = useFridayStore((state) => state.voiceEnabled);
  const voiceSettings = useFridayStore((state) => state.voiceSettings);
  const activateFriday = useFridayStore((state) => state.activateFriday);
  const expireConversationMode = useFridayStore((state) => state.expireConversationMode);
  const enterConversationMode = useFridayStore((state) => state.enterConversationMode);
  const setAIState = useFridayStore((state) => state.setAIState);
  const setAudioLevel = useFridayStore((state) => state.setAudioLevel);
  const setAvailableVoices = useFridayStore((state) => state.setAvailableVoices);
  const setClapDetected = useFridayStore((state) => state.setClapDetected);
  const setCurrentVoiceName = useFridayStore((state) => state.setCurrentVoiceName);
  const setListeningEnabled = useFridayStore((state) => state.setListeningEnabled);
  const setMicPermission = useFridayStore((state) => state.setMicPermission);
  const setSpeechRecognitionActive = useFridayStore((state) => state.setSpeechRecognitionActive);
  const setVoiceSettings = useFridayStore((state) => state.setVoiceSettings);
  const setWakePhraseDetected = useFridayStore((state) => state.setWakePhraseDetected);
  const processUserCommand = useFridayStore((state) => state.processUserCommand);

  const stopSpeechPulse = useCallback(() => {
    if (speechPulseTimerRef.current) {
      window.clearInterval(speechPulseTimerRef.current);
      speechPulseTimerRef.current = null;
    }
  }, []);

  const startSpeechPulse = useCallback(
    (text: string) => {
      stopSpeechPulse();
      const startedAt = performance.now();
      const seed = text.length || 1;

      speechPulseTimerRef.current = window.setInterval(() => {
        const elapsed = (performance.now() - startedAt) / 1000;
        const syllable = Math.sin(elapsed * 14 + seed * 0.07);
        const phrase = Math.sin(elapsed * 3.6 + seed * 0.013);
        const level = Math.min(
          1,
          Math.max(0.08, 0.3 + Math.abs(syllable) * 0.42 + Math.abs(phrase) * 0.18),
        );

        setAudioLevel(level * voiceSettings.volume);
      }, 58);
    },
    [setAudioLevel, stopSpeechPulse, voiceSettings.volume],
  );

  const resetConversationTimer = useCallback(() => {
    if (conversationTimerRef.current) {
      window.clearTimeout(conversationTimerRef.current);
    }

    enterConversationMode(CONVERSATION_WINDOW_MS);
    conversationTimerRef.current = window.setTimeout(() => {
      expireConversationMode();
      setAIState("IDLE");
    }, CONVERSATION_WINDOW_MS);
  }, [enterConversationMode, expireConversationMode, setAIState]);

  const refreshVoiceList = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      return;
    }

    const voices = window.speechSynthesis.getVoices();
    const currentSettings = useFridayStore.getState().voiceSettings;
    const bestVoice = getBestFridayVoice(voices, currentSettings.voiceURI);

    window.speechSynthesis.resume();
    setAvailableVoices(voices.map(describeVoice));
    setCurrentVoiceName(bestVoice?.name ?? "Default system voice");

    if (bestVoice && currentSettings.voiceURI !== bestVoice.voiceURI) {
      setVoiceSettings({ voiceURI: bestVoice.voiceURI });
    }
  }, [setAvailableVoices, setCurrentVoiceName, setVoiceSettings]);

  const playStartupSound = useCallback(() => {
    try {
      const AudioContextClass = window.AudioContext;
      const context = new AudioContextClass();
      const gain = context.createGain();
      const primary = context.createOscillator();
      const overtone = context.createOscillator();
      const now = context.currentTime;

      primary.frequency.setValueAtTime(392, now);
      primary.frequency.exponentialRampToValueAtTime(784, now + 0.22);
      overtone.frequency.setValueAtTime(1175, now);
      overtone.frequency.exponentialRampToValueAtTime(1568, now + 0.18);
      primary.type = "sine";
      overtone.type = "triangle";
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.16, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      primary.connect(gain);
      overtone.connect(gain);
      gain.connect(context.destination);
      primary.start(now);
      overtone.start(now + 0.04);
      primary.stop(now + 0.44);
      overtone.stop(now + 0.36);
      window.setTimeout(() => void context.close(), 700);
    } catch {
      // Startup sound is additive; activation should not fail if audio output is blocked.
    }
  }, []);

  const cancelSpeech = useCallback(
    (switchToListening = true) => {
      speechQueueRef.current = [];
      activeUtteranceRef.current = null;
      speakingRef.current = false;
      stopSpeechPulse();

      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }

      if (switchToListening) {
        const state = useFridayStore.getState();
        setAIState(state.listeningEnabled || state.conversationMode ? "LISTENING" : "IDLE");
      }
    },
    [setAIState, stopSpeechPulse],
  );

  const drainSpeechQueue = useCallback(
    function drainQueue() {
      if (speakingRef.current) {
        return;
      }

      const text = speechQueueRef.current.shift();

      if (!text) {
        return;
      }

      const currentState = useFridayStore.getState();

      if (!currentState.voiceEnabled || !window.speechSynthesis) {
        speechQueueRef.current = [];
        activeUtteranceRef.current = null;
        speakingRef.current = false;
        stopSpeechPulse();
        setAudioLevel(0);
        setAIState(
          currentState.listeningEnabled || currentState.conversationMode ? "LISTENING" : "IDLE",
        );
        return;
      }

      const voices = window.speechSynthesis.getVoices();
      const utterance = new SpeechSynthesisUtterance(text);
      const selectedVoice = getBestFridayVoice(voices, voiceSettings.voiceURI);

      if (selectedVoice) {
        utterance.voice = selectedVoice;
        setCurrentVoiceName(selectedVoice.name);
      } else {
        setCurrentVoiceName("Default system voice");
      }

      utterance.rate = voiceSettings.rate;
      utterance.pitch = voiceSettings.pitch;
      utterance.volume = voiceSettings.volume;
      activeUtteranceRef.current = utterance;
      speakingRef.current = true;
      ignoreRecognitionUntilRef.current = performance.now() + 850;

      utterance.onstart = () => {
        setAIState("SPEAKING");
        startSpeechPulse(text);
      };
      utterance.onboundary = () => {
        setAudioLevel(Math.min(1, 0.52 + Math.random() * 0.28) * voiceSettings.volume);
      };
      utterance.onerror = () => {
        speakingRef.current = false;
        activeUtteranceRef.current = null;
        stopSpeechPulse();
        setAIState(useFridayStore.getState().conversationMode ? "LISTENING" : "IDLE");
      };
      utterance.onend = () => {
        speakingRef.current = false;
        activeUtteranceRef.current = null;
        stopSpeechPulse();

        if (speechQueueRef.current.length > 0) {
          drainQueue();
          return;
        }

        const state = useFridayStore.getState();
        setAIState(state.listeningEnabled || state.conversationMode ? "LISTENING" : "IDLE");
      };

      window.speechSynthesis.speak(utterance);
    },
    [
      setAIState,
      setAudioLevel,
      startSpeechPulse,
      stopSpeechPulse,
      voiceSettings.pitch,
      voiceSettings.rate,
      voiceSettings.voiceURI,
      voiceSettings.volume,
      setCurrentVoiceName,
    ],
  );

  const speak = useCallback(
    (text: string, options: { interrupt?: boolean } = {}) => {
      if (!text.trim()) {
        return;
      }

      const currentState = useFridayStore.getState();

      if (!currentState.voiceEnabled) {
        if (options.interrupt !== false) {
          cancelSpeech(true);
        } else if (currentState.aiState === "SPEAKING") {
          setAIState(
            currentState.listeningEnabled || currentState.conversationMode ? "LISTENING" : "IDLE",
          );
        }

        return;
      }

      if (options.interrupt !== false) {
        cancelSpeech(false);
      }

      speechQueueRef.current.push(text);
      drainSpeechQueue();
    },
    [cancelSpeech, drainSpeechQueue, setAIState],
  );

  const processVoiceCommand = useCallback(
    async (command: string) => {
      const trimmed = command.trim();

      if (!trimmed) {
        return;
      }

      resetConversationTimer();
      setAIState("THINKING");
      let streamedSpeech = false;
      const response = await processUserCommand(trimmed, {
        source: "voice",
        onSentence: (sentence) => {
          streamedSpeech = true;
          speak(sentence, { interrupt: false });
        },
      });

      if (response && !streamedSpeech) {
        speak(response, { interrupt: true });
      }
    },
    [processUserCommand, resetConversationTimer, setAIState, speak],
  );

  const triggerActivation = useCallback((source: "clap" | "wake" = "wake") => {
    const state = useFridayStore.getState();
    const shouldGreet = source === "wake" && !state.isActivated && !state.conversationMode;

    resetConversationTimer();
    activateFriday({ greet: shouldGreet });
    playStartupSound();
    if (shouldGreet) {
      speak(GREETING, { interrupt: true });
    } else {
      setAIState("LISTENING");
    }
  }, [activateFriday, playStartupSound, resetConversationTimer, setAIState, speak]);

  const handleTranscript = useCallback(
    (transcript: string, final: boolean) => {
      const command = transcript.trim();

      if (!command) {
        return;
      }

      const wake = detectWakeCommand(command);
      const currentState = useFridayStore.getState();

      if (
        currentState.aiState === "SPEAKING" &&
        performance.now() > ignoreRecognitionUntilRef.current &&
        command.length > 2
      ) {
        cancelSpeech(true);
        resetConversationTimer();
      }

      if (wake.detected) {
        setWakePhraseDetected(true);
        window.setTimeout(() => setWakePhraseDetected(false), 2200);
        if (!currentState.isActivated && !currentState.conversationMode) {
          triggerActivation("wake");
        } else {
          resetConversationTimer();
        }

        if (final && wake.remainder.length > 2) {
          void processVoiceCommand(wake.remainder);
        }

        return;
      }

      if (!final || (!currentState.conversationMode && !currentState.isActivated)) {
        return;
      }

      const normalized = command.toLowerCase();
      if (normalized === lastFinalTranscriptRef.current) {
        return;
      }

      lastFinalTranscriptRef.current = normalized;
      void processVoiceCommand(command);
    },
    [
      cancelSpeech,
      processVoiceCommand,
      resetConversationTimer,
      setWakePhraseDetected,
      triggerActivation,
    ],
  );

  const monitorAudio = useCallback(function monitorAudioFrame() {
    const analyser = analyserRef.current;

    if (!analyser) {
      return;
    }

    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);

    let peak = 0;
    for (const value of data) {
      peak = Math.max(peak, Math.abs(value - 128) / 128);
    }

    const smoothed = Math.min(1, peak * 1.45);
    const state = useFridayStore.getState();

    if (state.aiState === "LISTENING") {
      setAudioLevel(smoothed);
    }

    const now = performance.now();
    const sensitivity = state.voiceSettings.clapSensitivity;
    const clapThreshold = Math.max(0.28, 1.05 - sensitivity * 0.75);

    if (
      smoothed > clapThreshold &&
      now - lastClapRef.current > 1000 &&
      state.aiState !== "SPEAKING" &&
      !state.isActivated &&
      !state.conversationMode
    ) {
      lastClapRef.current = now;
      setClapDetected(true);
      window.setTimeout(() => setClapDetected(false), 1400);
      triggerActivation("clap");
    }

    animationFrameRef.current = window.requestAnimationFrame(monitorAudioFrame);
  }, [setAudioLevel, setClapDetected, triggerActivation]);

  const syncPermissionState = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicPermission("unsupported");
      return "unsupported" as const;
    }

    try {
      if (!navigator.permissions?.query) {
        setMicPermission("unknown");
        return "unknown" as const;
      }

      const status = await navigator.permissions.query({
        name: "microphone" as PermissionName,
      });
      const permission = status.state === "granted" || status.state === "denied" ? status.state : "prompt";
      setMicPermission(permission);
      status.onchange = () => {
        const next =
          status.state === "granted" || status.state === "denied" ? status.state : "prompt";
        setMicPermission(next);
      };
      return permission;
    } catch {
      setMicPermission("unknown");
      return "unknown" as const;
    }
  }, [setMicPermission]);

  const ensureMicrophoneStream = useCallback(async () => {
    if (streamRef.current && analyserRef.current) {
      return true;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicPermission("unsupported");
      return false;
    }

    setMicPermission("requesting");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const AudioContextClass = window.AudioContext;
      const context = new AudioContextClass();
      const analyser = context.createAnalyser();
      const source = context.createMediaStreamSource(stream);

      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.74;
      source.connect(analyser);

      streamRef.current = stream;
      audioContextRef.current = context;
      analyserRef.current = analyser;
      setMicPermission("granted");
      monitorAudio();
      return true;
    } catch (voiceError) {
      setMicPermission("denied");
      setError(
        voiceError instanceof Error
          ? `Microphone permission failed: ${voiceError.message}`
          : "Microphone permission failed.",
      );
      return false;
    }
  }, [monitorAudio, setMicPermission]);

  const startRecognition = useCallback(() => {
    const Recognition = getRecognitionConstructor();

    if (!Recognition) {
      setError("SpeechRecognition is not available in this browser.");
      setSpeechRecognitionActive(false);
      return false;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.start();
      } catch {
        // Already active.
      }
      return true;
    }

    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onstart = () => {
      setSpeechRecognitionActive(true);
      setListeningEnabled(true);
      if (useFridayStore.getState().aiState === "IDLE") {
        setAIState("LISTENING");
      }
    };
    recognition.onresult = (event) => {
      let finalTranscript = "";
      let interimTranscript = "";

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript?.trim() ?? "";

        if (result.isFinal) {
          finalTranscript += ` ${transcript}`;
        } else {
          interimTranscript += ` ${transcript}`;
        }
      }

      if (interimTranscript.trim()) {
        handleTranscript(interimTranscript, false);
      }

      if (finalTranscript.trim()) {
        handleTranscript(finalTranscript, true);
      }
    };
    recognition.onerror = (event) => {
      setError(event.message || event.error);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setMicPermission("denied");
      }
      setSpeechRecognitionActive(false);
    };
    recognition.onend = () => {
      setSpeechRecognitionActive(false);

      if (recognitionRef.current && useFridayStore.getState().listeningEnabled) {
        window.setTimeout(() => {
          try {
            recognitionRef.current?.start();
          } catch {
            // The Web Speech API throws if a restart races with an active session.
          }
        }, 250);
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      return true;
    } catch {
      return true;
    }
  }, [
    handleTranscript,
    setAIState,
    setListeningEnabled,
    setMicPermission,
    setSpeechRecognitionActive,
  ]);

  const startVoice = useCallback(async () => {
    setError(null);
    await syncPermissionState();
    const micReady = await ensureMicrophoneStream();

    if (!micReady) {
      setListeningEnabled(false);
      setSpeechRecognitionActive(false);
      return;
    }

    setListeningEnabled(true);
    setAIState("LISTENING");
    startRecognition();
  }, [
    ensureMicrophoneStream,
    setAIState,
    setListeningEnabled,
    setSpeechRecognitionActive,
    startRecognition,
    syncPermissionState,
  ]);

  const stopVoice = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void audioContextRef.current?.close();
    audioContextRef.current = null;
    analyserRef.current = null;
    cancelSpeech(false);

    if (animationFrameRef.current) {
      window.cancelAnimationFrame(animationFrameRef.current);
    }

    if (conversationTimerRef.current) {
      window.clearTimeout(conversationTimerRef.current);
      conversationTimerRef.current = null;
    }

    setAudioLevel(0);
    setListeningEnabled(false);
    setSpeechRecognitionActive(false);
    setAIState("IDLE");
  }, [
    cancelSpeech,
    setAIState,
    setAudioLevel,
    setListeningEnabled,
    setSpeechRecognitionActive,
  ]);

  useEffect(() => {
    if (!voiceEnabled) {
      cancelSpeech(true);
    }
  }, [cancelSpeech, voiceEnabled]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSupported(Boolean(getRecognitionConstructor()) && Boolean(window.speechSynthesis));
      refreshVoiceList();
    }, 0);

    window.speechSynthesis?.addEventListener("voiceschanged", refreshVoiceList);

    return () => {
      window.clearTimeout(timer);
      window.speechSynthesis?.removeEventListener("voiceschanged", refreshVoiceList);
    };
  }, [refreshVoiceList]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      return undefined;
    }

    const keepWarm = () => {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.resume();
    };

    keepWarm();
    const timer = window.setInterval(keepWarm, 15_000);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!supported || autoStartAttemptedRef.current) {
      return;
    }

    autoStartAttemptedRef.current = true;
    void startVoice();
  }, [startVoice, supported]);

  useEffect(() => {
    if (!supported || startupGreetingSpoken) {
      return;
    }

    startupGreetingSpoken = true;
    window.setTimeout(() => {
      if (useFridayStore.getState().voiceEnabled) {
        speak(GREETING, { interrupt: true });
      }
    }, 450);
  }, [speak, supported]);

  useEffect(
    () => () => {
      stopVoice();
    },
    [stopVoice],
  );

  return {
    supported,
    error,
    speak,
    startVoice,
    stopVoice,
  };
}
