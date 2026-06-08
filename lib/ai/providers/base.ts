import type { AIMessage, GenerateRequest } from "@/lib/ai/types";
import { composeMessages } from "@/lib/ai/prompt";

export function messagesFor(request: GenerateRequest): AIMessage[] {
  return request.messages?.length
    ? request.messages
    : composeMessages(request.query, request.memories ?? []);
}

export function textFromMessages(messages: AIMessage[]) {
  return messages
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .join("\n\n");
}

export function assertEnabled(enabled: boolean, label: string) {
  if (!enabled) {
    throw new Error(`${label} provider is disabled.`);
  }
}
