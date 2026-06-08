"use client";

export interface FridayVoiceSettings {
  enabled: boolean;
  voiceURI: string;
  rate: number;
  pitch: number;
  volume: number;
  clapSensitivity: number;
}

export interface FridayVoiceDescriptor {
  default: boolean;
  lang: string;
  name: string;
  voiceURI: string;
}

export const FRIDAY_VOICE_SETTINGS_KEY = "friday.voice.settings";
export const FRIDAY_VOICE_ENABLED_KEY = "friday_voice_enabled";

export const defaultVoiceSettings: FridayVoiceSettings = {
  enabled: true,
  voiceURI: "",
  rate: 0.92,
  pitch: 0.86,
  volume: 1,
  clapSensitivity: 0.55,
};

const femaleVoiceTerms = [
  "female",
  "aria",
  "jenny",
  "zira",
  "sara",
  "sonia",
  "libby",
  "natasha",
  "susan",
  "emma",
  "ava",
  "alloy",
];

function isEnglishVoice(voice: Pick<SpeechSynthesisVoice, "lang" | "name">) {
  return voice.lang.toLowerCase().startsWith("en") || /\benglish\b/i.test(voice.name);
}

function isLikelyFemaleVoice(voice: Pick<SpeechSynthesisVoice, "name">) {
  const name = voice.name.toLowerCase();
  return femaleVoiceTerms.some((term) => name.includes(term));
}

function voiceScore(voice: SpeechSynthesisVoice) {
  const name = voice.name.toLowerCase();
  let score = 0;

  if (name.includes("microsoft aria online")) {
    score += 1000;
  }

  if (name.includes("microsoft jenny online")) {
    score += 950;
  }

  if (name.includes("google uk english female")) {
    score += 900;
  }

  if (isEnglishVoice(voice) && isLikelyFemaleVoice(voice)) {
    score += 800;
  }

  if (name.includes("microsoft aria")) {
    score += 120;
  }

  if (isLikelyFemaleVoice(voice)) {
    score += 70;
  }

  if (isEnglishVoice(voice)) {
    score += 35;
  }

  if (voice.default) {
    score += 5;
  }

  return score;
}

export function getBestFridayVoice(
  voices: SpeechSynthesisVoice[],
  preferredVoiceURI?: string,
): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) {
    return undefined;
  }

  const preferred = voices.find((voice) => voice.voiceURI === preferredVoiceURI);

  if (preferred) {
    return preferred;
  }

  return [...voices].sort((left, right) => voiceScore(right) - voiceScore(left))[0] ?? voices[0];
}

export function describeVoice(voice: SpeechSynthesisVoice): FridayVoiceDescriptor {
  return {
    default: voice.default,
    lang: voice.lang,
    name: voice.name,
    voiceURI: voice.voiceURI,
  };
}

export function loadVoiceSettings(): FridayVoiceSettings {
  if (typeof window === "undefined") {
    return defaultVoiceSettings;
  }

  try {
    const raw = localStorage.getItem(FRIDAY_VOICE_SETTINGS_KEY);
    return raw
      ? { ...defaultVoiceSettings, ...(JSON.parse(raw) as Partial<FridayVoiceSettings>) }
      : defaultVoiceSettings;
  } catch {
    return defaultVoiceSettings;
  }
}

export function saveVoiceSettings(settings: FridayVoiceSettings) {
  if (typeof window === "undefined") {
    return;
  }

  localStorage.setItem(FRIDAY_VOICE_SETTINGS_KEY, JSON.stringify(settings));
}

export function loadVoiceEnabled() {
  if (typeof window === "undefined") {
    return true;
  }

  try {
    const raw = localStorage.getItem(FRIDAY_VOICE_ENABLED_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export function saveVoiceEnabled(enabled: boolean) {
  if (typeof window === "undefined") {
    return;
  }

  localStorage.setItem(FRIDAY_VOICE_ENABLED_KEY, String(enabled));
}
