import { streamWithFriday } from "@/lib/ai/orchestrator";
import { runtimeFromRequest } from "@/lib/ai/runtime";
import { buildDevaBrainContext } from "@/lib/memory/context";
import { loadServerMemories } from "@/lib/memory/server-memory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface AIStreamRequestBody {
  memories?: string[];
  query?: string;
}

const encoder = new TextEncoder();

function streamTimeoutMs() {
  return Number(process.env.FRIDAY_AI_STREAM_TIMEOUT_MS || 30000);
}

function encodeDiagnostics(value: unknown) {
  return encodeURIComponent(JSON.stringify(value)).slice(0, 7000);
}

export async function POST(request: Request) {
  const runtime = runtimeFromRequest(request);
  const body = (await request.json()) as AIStreamRequestBody;
  const query = body.query?.trim();

  if (!query) {
    return new Response("Query is required.", { status: 400 });
  }

  const serverMemories = await loadServerMemories();
  const memories = buildDevaBrainContext({
    injected: body.memories ?? [],
    query,
    records: serverMemories,
  });
  const fridayStream = await streamWithFriday(
    {
      memories,
      query,
      runtime: runtime.runtime,
      userName: "Deva",
    },
    {
      signal: request.signal,
      timeoutMs: streamTimeoutMs(),
    },
  );

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of fridayStream.stream) {
          controller.enqueue(encoder.encode(chunk));
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Content-Type": "text/plain; charset=utf-8",
      "X-Friday-Fallback": String(fridayStream.fallbackUsed),
      "X-Friday-Model": fridayStream.model,
      "X-Friday-Preferred-Provider": fridayStream.preferredProvider,
      "X-Friday-Provider": fridayStream.provider,
      "X-Friday-Provider-Errors": encodeDiagnostics(fridayStream.attempts),
      "X-Friday-Provider-Error": encodeDiagnostics(fridayStream.error ?? ""),
      "X-Friday-Route-Reason": fridayStream.routeReason,
    },
  });
}
