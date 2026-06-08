import type { MemoryCommandResult, MemoryKind, MemoryRecord } from "@/lib/memory/types";

const commandMap: Record<string, MemoryKind> = {
  "remember:": "preference",
  "project:": "project",
  "goal:": "goal",
  "idea:": "idea",
  "achievement:": "achievement",
};

const labels: Record<MemoryKind, string> = {
  achievement: "Achievement",
  behavior: "Behavior",
  conversation: "Conversation",
  goal: "Goal",
  idea: "Idea",
  preference: "Memory",
  profile: "Profile",
  project: "Project",
};

export function createMemory(kind: MemoryKind, content: string): MemoryRecord {
  const now = new Date().toISOString();

  return {
    id: `${kind}-${crypto.randomUUID()}`,
    kind,
    content,
    createdAt: now,
    weight: kind === "profile" || kind === "project" ? 1 : 0.75,
    tags: content
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 3)
      .slice(0, 8),
  };
}

export function parseMemoryCommand(input: string): MemoryCommandResult {
  const normalized = input.trim();
  const lower = normalized.toLowerCase();
  const command = Object.keys(commandMap).find((candidate) => lower.startsWith(candidate));

  if (!command) {
    return { matched: false };
  }

  const content = normalized.slice(command.length).trim();

  if (!content) {
    return {
      matched: true,
      response: "I detected a memory command, Deva, but no memory payload was provided.",
    };
  }

  const kind = commandMap[command];
  const record = createMemory(kind, content);

  return {
    matched: true,
    record,
    response: `${labels[kind]} secured in memory.`,
  };
}
