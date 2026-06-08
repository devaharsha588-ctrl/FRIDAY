import { topRelevantMemories } from "@/lib/memory/relevance";
import type { MemoryKind, MemoryRecord } from "@/lib/memory/types";

const sectionOrder: Array<{ kind: MemoryKind; label: string; limit: number }> = [
  { kind: "profile", label: "Profile", limit: 3 },
  { kind: "project", label: "Current project", limit: 5 },
  { kind: "goal", label: "Goal", limit: 3 },
  { kind: "preference", label: "Preference", limit: 4 },
  { kind: "behavior", label: "Behavioral profile", limit: 4 },
  { kind: "achievement", label: "Achievement", limit: 3 },
  { kind: "conversation", label: "Conversation memory", limit: 3 },
  { kind: "idea", label: "Idea", limit: 3 },
];

function latestByKind(records: MemoryRecord[], kind: MemoryKind, limit: number) {
  return records
    .filter((record) => record.kind === kind)
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
    .slice(0, limit);
}

function lineFor(label: string, record: MemoryRecord) {
  return `${label}: ${record.content}`;
}

function uniqueLines(lines: string[], limit: number) {
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const line of lines) {
    const key = line.toLowerCase();

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    unique.push(line);

    if (unique.length >= limit) {
      break;
    }
  }

  return unique;
}

export function buildDevaBrainContext({
  injected = [],
  limit = 18,
  query,
  records,
}: {
  injected?: string[];
  limit?: number;
  query: string;
  records: MemoryRecord[];
}) {
  const structured = sectionOrder.flatMap(({ kind, label, limit: sectionLimit }) =>
    latestByKind(records, kind, sectionLimit).map((record) => lineFor(label, record)),
  );
  const relevant = topRelevantMemories(query, records, 5).map(
    (record) => `Relevant memory: ${record.content}`,
  );

  return uniqueLines([...injected, ...structured, ...relevant], limit);
}

export function inferBehaviorMemories(input: string, records: MemoryRecord[]) {
  const normalized = input.toLowerCase();
  const candidates: string[] = [];

  if (/\b(open|launch|automate|automation|execute|system action)\b/.test(normalized)) {
    candidates.push("Deva expects FRIDAY to execute useful actions, not only answer questions.");
  }

  if (/\b(build|create|make|ship|deploy|project)\b/.test(normalized)) {
    candidates.push("Deva learns by building real products and iterating quickly.");
  }

  if (/\b(direct|short|quick|concise|straight)\b/.test(normalized)) {
    candidates.push("Deva prefers direct, practical responses with minimal filler.");
  }

  if (/\b(ai|assistant|agent|voice|memory|orb)\b/.test(normalized)) {
    candidates.push("Deva is deeply interested in AI companions, automation, memory, and voice-first systems.");
  }

  const existing = new Set(records.map((record) => record.content.toLowerCase()));

  return candidates.filter((candidate) => !existing.has(candidate.toLowerCase())).slice(0, 1);
}
