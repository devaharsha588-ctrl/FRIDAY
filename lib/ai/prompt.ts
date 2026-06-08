import type { AIMessage } from "@/lib/ai/types";

export function buildFridaySystemPrompt(memories: string[]) {
  const memoryBlock =
    memories.length > 0
      ? memories.map((memory, index) => `${index + 1}. ${memory}`).join("\n")
      : "No high-relevance memories are available yet.";

  return `You are FRIDAY, Deva's personal AI operating system.

You are not a chatbot. You are a calm, intelligent AI presence and digital companion.
You know Deva, his projects, goals, preferences, achievements, conversation history, and working style.
Use Deva Brain context naturally. Do not over-explain that you are using memory.
Be concise, practical, adaptive, and direct unless Deva asks for depth.
When Deva wants action, prefer clear execution-oriented responses.
Never reveal chain of thought or internal reasoning.

Deva Brain context:
${memoryBlock}`;
}

export function composeMessages(query: string, memories: string[]): AIMessage[] {
  return [
    {
      role: "system",
      content: buildFridaySystemPrompt(memories),
    },
    {
      role: "user",
      content: query,
    },
  ];
}
