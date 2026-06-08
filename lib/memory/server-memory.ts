import fs from "node:fs/promises";
import path from "node:path";
import { createMemory } from "@/lib/memory/commands";
import { initialMemories } from "@/lib/memory/seed";
import { createSupabaseMemoryAdapter } from "@/lib/memory/supabase-memory";
import type { MemoryRecord } from "@/lib/memory/types";

const memoryFolder = () => path.join(process.cwd(), "Memory");

const fileMap: Array<{ file: string; kind: MemoryRecord["kind"] }> = [
  { file: "profile.json", kind: "profile" },
  { file: "projects.json", kind: "project" },
  { file: "goals.json", kind: "goal" },
  { file: "ideas.json", kind: "idea" },
  { file: "personality.json", kind: "behavior" },
  { file: "weaknesses.json", kind: "behavior" },
  { file: "about_deva.txt", kind: "profile" },
  { file: "deva_brain.txt", kind: "preference" },
];

async function readText(file: string) {
  try {
    return await fs.readFile(path.join(memoryFolder(), file), "utf8");
  } catch {
    return "";
  }
}

function recordsFromText(kind: MemoryRecord["kind"], text: string, source: string) {
  return text
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("[") && line !== "{}" && line !== "[]")
    .map((line, index) => ({
      ...createMemory(kind, line),
      id: `server-${source}-${index}`,
      weight: kind === "profile" || kind === "project" ? 1 : 0.75,
    }));
}

export async function loadServerMemories(): Promise<MemoryRecord[]> {
  const loaded = await Promise.all(
    fileMap.map(async ({ file, kind }) => recordsFromText(kind, await readText(file), file)),
  );
  const records = loaded.flat();

  return records.length > 0 ? records : initialMemories;
}

export async function appendServerMemory(record: MemoryRecord) {
  await fs.mkdir(memoryFolder(), { recursive: true });
  const target = path.join(memoryFolder(), "deva_brain.txt");
  const stamp = new Date(record.createdAt).toLocaleString("en-IN", {
    hour12: false,
  });

  await fs.appendFile(target, `\n[${stamp}]\n${record.kind}: ${record.content}\n`, "utf8");

  const supabase = createSupabaseMemoryAdapter();

  if (supabase.enabled) {
    try {
      await supabase.sync([record]);
    } catch {
      // Local memory is authoritative; Supabase sync is additive.
    }
  }
}
