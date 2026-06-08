import type { MemoryRecord } from "@/lib/memory/types";

export interface SupabaseMemoryAdapter {
  enabled: boolean;
  sync(records: MemoryRecord[]): Promise<void>;
}

const tableByKind: Record<MemoryRecord["kind"], string> = {
  achievement: "memories",
  behavior: "preferences",
  conversation: "conversations",
  goal: "goals",
  idea: "ideas",
  preference: "preferences",
  profile: "profiles",
  project: "projects",
};

function envValue(name: string) {
  return process.env[name]?.trim() || "";
}

function supabaseCredentials() {
  const projectId = envValue("SUPABASE_PROJECT_ID");
  const url = envValue("SUPABASE_URL") || (projectId ? `https://${projectId}.supabase.co` : "");
  const key =
    envValue("SUPABASE_SERVICE_ROLE_KEY") ||
    envValue("SUPABASE_PUBLISHABLE_KEY") ||
    envValue("SUPABASE_ANON_KEY");

  return { key, url };
}

async function insertRecord(url: string, key: string, record: MemoryRecord) {
  const table = tableByKind[record.kind] ?? "memories";
  const endpoint = `${url.replace(/\/$/, "")}/rest/v1/${table}`;

  await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates",
    },
    body: JSON.stringify({
      content: record.content,
      created_at: record.createdAt,
      id: record.id,
      kind: record.kind,
      tags: record.tags,
      weight: record.weight,
    }),
  });
}

export function createSupabaseMemoryAdapter(): SupabaseMemoryAdapter {
  const { key, url } = supabaseCredentials();
  const enabled = Boolean(url && key);

  return {
    enabled,
    async sync(records) {
      if (!enabled) {
        return;
      }

      await Promise.all(records.map((record) => insertRecord(url, key, record)));
    },
  };
}
