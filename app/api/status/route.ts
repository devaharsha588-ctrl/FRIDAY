import { NextResponse } from "next/server";
import { getProviderHealthChecks } from "@/lib/ai/health";
import { validateStartupEnvironment } from "@/lib/ai/startup-validation";
import { runtimeFromRequest } from "@/lib/ai/runtime";

export const runtime = "nodejs";

function environmentStatus() {
  return {
    hosting: process.env.VERCEL ? "vercel" : "local",
    mode: process.env.NODE_ENV || "development",
    ollama: process.env.VERCEL ? "server-localhost-unavailable" : "server-localhost",
  };
}

export async function GET(request: Request) {
  const runtime = runtimeFromRequest(request);
  const startup = validateStartupEnvironment({ desktopMode: runtime.isElectron });
  const providers = await getProviderHealthChecks(runtime);

  return NextResponse.json({
    environment: environmentStatus(),
    fridayRuntime: runtime,
    name: "FRIDAY AI OS",
    user: "Deva",
    state: "online",
    providers,
    startup,
    desktop: {
      electron: true,
      tray: true,
      autoStartup: true,
      globalShortcut: "Ctrl+Shift+F",
    },
  });
}
