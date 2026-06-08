import type { MemoryRecord } from "@/lib/memory/types";

const tokenize = (value: string) =>
  new Set(
    value
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2),
  );

export function topRelevantMemories(query: string, records: MemoryRecord[], limit = 5) {
  const queryTokens = tokenize(query);

  return records
    .map((record) => {
      const tokens = tokenize(`${record.content} ${record.tags.join(" ")}`);
      let overlap = 0;

      queryTokens.forEach((token) => {
        if (tokens.has(token)) {
          overlap += 1;
        }
      });

      return {
        record,
        score: overlap + record.weight,
      };
    })
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(({ record }) => record);
}
