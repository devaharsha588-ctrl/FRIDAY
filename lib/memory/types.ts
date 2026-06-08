export type MemoryKind =
  | "profile"
  | "project"
  | "goal"
  | "idea"
  | "preference"
  | "behavior"
  | "conversation"
  | "achievement";

export interface MemoryRecord {
  id: string;
  kind: MemoryKind;
  content: string;
  createdAt: string;
  weight: number;
  tags: string[];
}

export interface MemoryCommandResult {
  matched: boolean;
  record?: MemoryRecord;
  response?: string;
}

export interface MemorySeed {
  profile: MemoryRecord[];
  projects: MemoryRecord[];
  goals: MemoryRecord[];
  ideas: MemoryRecord[];
  preferences: MemoryRecord[];
  behavior: MemoryRecord[];
  conversations: MemoryRecord[];
}
