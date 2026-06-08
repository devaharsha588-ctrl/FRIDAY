export type AIState = "IDLE" | "LISTENING" | "THINKING" | "SPEAKING" | "EXECUTING" | "SUCCESS";

export type ProviderId =
  | "ollama"
  | "openai"
  | "gemini"
  | "claude"
  | "deepseek"
  | "grok";

export type QueryIntent =
  | "coding"
  | "research"
  | "realtime"
  | "technical"
  | "private"
  | "general";

export type ProviderStatus =
  | "active"
  | "auth_failed"
  | "busy"
  | "error"
  | "missing"
  | "offline"
  | "online"
  | "rate_limited"
  | "timeout";

export interface ProviderConfig {
  id: ProviderId;
  label: string;
  model: string;
  enabled: boolean;
  status: ProviderStatus;
  checkedAt?: string;
  latencyMs?: number;
  reason?: string;
}

export type ProviderAttemptStatus =
  | "selected"
  | "unavailable"
  | "request_sent"
  | "response_received"
  | "error";

export interface ProviderAttemptLog {
  provider: ProviderId;
  model: string;
  status: ProviderAttemptStatus;
  message: string;
  durationMs?: number;
  timestamp: string;
}

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GenerateRequest {
  query: string;
  messages?: AIMessage[];
  memories?: string[];
  runtime?: "browser" | "electron";
  userName?: string;
}

export interface GenerateResult {
  provider: ProviderId;
  model: string;
  text: string;
  attempts?: ProviderAttemptLog[];
  error?: string;
}

export interface AIProviderAdapter {
  id: ProviderId;
  label: string;
  getConfig(): ProviderConfig;
  generate(request: GenerateRequest): Promise<GenerateResult>;
}
