import { NextResponse } from "next/server";
import { generateWithFriday, getProviderStatus } from "@/lib/ai/orchestrator";
import { desktopQwenModel, runtimeFromRequest } from "@/lib/ai/runtime";
import { buildDevaBrainContext } from "@/lib/memory/context";
import { loadServerMemories } from "@/lib/memory/server-memory";

export const runtime = "nodejs";

interface AIRequestBody {
  query?: string;
  memories?: string[];
}

export async function GET() {
  return NextResponse.json({
    providers: getProviderStatus(),
  });
}

export async function POST(request: Request) {
  const runtime = runtimeFromRequest(request);
  const body = (await request.json()) as AIRequestBody;
  const query = body.query?.trim();

  if (!query) {
    return NextResponse.json({ error: "Query is required." }, { status: 400 });
  }

  const serverMemories = await loadServerMemories();
  const memories = buildDevaBrainContext({
    injected: body.memories ?? [],
    query,
    records: serverMemories,
  });

  try {
    const result = await generateWithFriday({
      query,
      memories,
      runtime: runtime.runtime,
      userName: "Deva",
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown AI provider failure.";

    console.error("[FRIDAY AI]", {
      message,
      provider: "api",
      status: "error",
    });

    return NextResponse.json(
      {
        error: message,
        provider: "ollama",
        model: runtime.isElectron ? desktopQwenModel : process.env.OLLAMA_MODEL || "friday-v2",
        preferredProvider: "ollama",
        fallbackUsed: true,
        routeReason:
          "Local Ollama is the active development provider. Start Ollama to enable live responses.",
        text: `I am online, Deva, but the local AI provider did not respond. Diagnostic: ${message}`,
      },
      { status: 200 },
    );
  }
}
