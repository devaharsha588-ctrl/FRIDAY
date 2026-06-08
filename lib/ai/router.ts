import type { ProviderId, QueryIntent } from "@/lib/ai/types";

const codingTerms = [
  "api",
  "bug",
  "build",
  "code",
  "compile",
  "component",
  "debug",
  "function",
  "next",
  "react",
  "typescript",
];

const technicalTerms = [
  "architecture",
  "database",
  "deployment",
  "docker",
  "infrastructure",
  "linux",
  "server",
  "terminal",
  "troubleshoot",
  "windows",
];

const researchTerms = [
  "compare",
  "explain",
  "learn",
  "paper",
  "research",
  "source",
  "study",
  "summarize",
];

const realtimeTerms = [
  "current",
  "latest",
  "news",
  "now",
  "price",
  "realtime",
  "score",
  "today",
  "weather",
];

const privateTerms = [
  "deva",
  "journal",
  "local",
  "memory",
  "offline",
  "personal",
  "private",
  "secret",
];

export interface RouteDecision {
  intent: QueryIntent;
  preferredProvider: ProviderId;
  reason: string;
}

const hasAny = (query: string, terms: string[]) => terms.some((term) => query.includes(term));

export function routeModel(query: string): RouteDecision {
  const normalized = query.toLowerCase();

  if (hasAny(normalized, privateTerms)) {
    return {
      intent: "private",
      preferredProvider: "ollama",
      reason: "OLLAMA - PRIVATE MODE",
    };
  }

  if (hasAny(normalized, codingTerms)) {
    return {
      intent: "coding",
      preferredProvider: "claude",
      reason: "CLAUDE - CODING MODE",
    };
  }

  if (hasAny(normalized, technicalTerms)) {
    return {
      intent: "technical",
      preferredProvider: "deepseek",
      reason: "DEEPSEEK - TECHNICAL MODE",
    };
  }

  if (hasAny(normalized, researchTerms)) {
    return {
      intent: "research",
      preferredProvider: "gemini",
      reason: "GEMINI - RESEARCH MODE",
    };
  }

  if (hasAny(normalized, realtimeTerms)) {
    return {
      intent: "realtime",
      preferredProvider: "grok",
      reason: "GROK - REALTIME MODE",
    };
  }

  return {
    intent: "general",
    preferredProvider: "openai",
    reason: "OPENAI - GENERAL MODE",
  };
}

export function failoverOrderFor(preferredProvider: ProviderId): ProviderId[] {
  if (preferredProvider === "ollama") {
    return ["ollama"];
  }

  const standardFailover: ProviderId[] = ["claude", "openai", "gemini", "grok", "deepseek", "ollama"];
  const order = [
    preferredProvider,
    ...standardFailover.filter((provider) => provider !== preferredProvider),
  ];

  const cloudOrder: ProviderId[] = Array.from(
    new Set(order.filter((provider) => provider !== "ollama")),
  );

  return [...cloudOrder, "ollama"];
}
