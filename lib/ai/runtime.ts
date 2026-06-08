export type FridayRuntime = "browser" | "electron";

export const desktopQwenModel = "qwen3:latest";
export const desktopOllamaBaseUrl = "http://127.0.0.1:11434";

export interface FridayRuntimeContext {
  isElectron: boolean;
  ollamaBaseUrl: string;
  runtime: FridayRuntime;
}

export function runtimeFromRequest(request: Request): FridayRuntimeContext {
  const runtime = request.headers.get("x-friday-runtime") === "electron" ? "electron" : "browser";

  return {
    isElectron: runtime === "electron",
    ollamaBaseUrl: runtime === "electron" ? desktopOllamaBaseUrl : "",
    runtime,
  };
}
