import { NextResponse } from "next/server";
import { appendServerMemory, loadServerMemories } from "@/lib/memory/server-memory";
import type { MemoryRecord } from "@/lib/memory/types";

export const runtime = "nodejs";

interface MemoryRequestBody {
  record?: MemoryRecord;
}

export async function GET() {
  const memories = await loadServerMemories();

  return NextResponse.json({ memories });
}

export async function POST(request: Request) {
  const body = (await request.json()) as MemoryRequestBody;

  if (!body.record?.content || !body.record.kind) {
    return NextResponse.json({ error: "Memory record is required." }, { status: 400 });
  }

  await appendServerMemory(body.record);

  return NextResponse.json({
    ok: true,
    record: body.record,
  });
}
