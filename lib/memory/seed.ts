import type { MemoryRecord } from "@/lib/memory/types";

const now = "2026-06-07T00:00:00.000Z";

const seed = (kind: MemoryRecord["kind"], content: string, weight = 0.85): MemoryRecord => ({
  id: `${kind}-${content.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48)}`,
  kind,
  content,
  createdAt: now,
  weight,
  tags: content
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 3)
    .slice(0, 8),
});

export const initialMemories: MemoryRecord[] = [
  seed("profile", "Deva is building FRIDAY AI OS as a personal AI operating system.", 1),
  seed("profile", "Deva prefers practical, direct answers and learns best by building.", 1),
  seed("project", "FRIDAY AI OS", 1),
  seed("project", "Suji", 0.9),
  seed("project", "Health Admit Card App", 0.9),
  seed("project", "Kaschai", 0.9),
  seed("project", "Cybersecurity Project", 0.9),
  seed("goal", "Build a voice-first AI companion with memory, orchestration, and desktop presence."),
  seed("preference", "Default development AI provider is local Ollama using friday-v2."),
  seed("behavior", "FRIDAY should act like a living intelligence core rather than a chatbot."),
];
