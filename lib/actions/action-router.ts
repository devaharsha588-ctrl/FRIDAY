import type { MemoryRecord } from "@/lib/memory/types";

export type FridayActionKind =
  | "openWebsite"
  | "launchApp"
  | "searchGoogle"
  | "openProjectFolder"
  | "showProjects";

export type FridayDesktopApp = "chrome" | "vscode" | "fileExplorer" | "notepad";

export interface FridayAction {
  app?: FridayDesktopApp;
  kind: FridayActionKind;
  label: string;
  query?: string;
  requiresDesktop: boolean;
  url?: string;
}

const websites: Array<{ aliases: string[]; label: string; url: string }> = [
  { aliases: ["google"], label: "Google", url: "https://www.google.com" },
  { aliases: ["youtube", "you tube"], label: "YouTube", url: "https://www.youtube.com" },
  { aliases: ["whatsapp", "whats app"], label: "WhatsApp", url: "https://web.whatsapp.com" },
  { aliases: ["gmail", "google mail"], label: "Gmail", url: "https://mail.google.com" },
  { aliases: ["chatgpt", "chat gpt"], label: "ChatGPT", url: "https://chatgpt.com" },
  { aliases: ["claude"], label: "Claude", url: "https://claude.ai" },
  { aliases: ["gemini"], label: "Gemini", url: "https://gemini.google.com" },
  { aliases: ["linkedin", "linked in"], label: "LinkedIn", url: "https://www.linkedin.com" },
  { aliases: ["spotify"], label: "Spotify", url: "https://open.spotify.com" },
  { aliases: ["grok"], label: "Grok", url: "https://grok.com" },
  { aliases: ["deepseek", "deep seek"], label: "DeepSeek", url: "https://chat.deepseek.com" },
];

const apps: Array<{ aliases: string[]; app: FridayDesktopApp; label: string }> = [
  { aliases: ["chrome", "google chrome"], app: "chrome", label: "Chrome" },
  { aliases: ["vscode", "vs code", "visual studio code"], app: "vscode", label: "VS Code" },
  { aliases: ["file explorer", "explorer"], app: "fileExplorer", label: "File Explorer" },
  { aliases: ["notepad"], app: "notepad", label: "Notepad" },
];

function normalize(input: string) {
  return input.toLowerCase().replace(/[^\w\s']/g, " ").replace(/\s+/g, " ").trim();
}

function startsWithOpenIntent(input: string) {
  return /^(open|launch|start|show)\b/.test(input);
}

function activeProjects(records: MemoryRecord[]) {
  return records
    .filter((record) => record.kind === "project")
    .map((record) => record.content)
    .filter(Boolean)
    .slice(0, 7);
}

export function detectActionIntent(input: string, memories: MemoryRecord[] = []): FridayAction | null {
  const normalized = normalize(input);
  const searchMatch = normalized.match(/^search google for (.+)$/) ?? normalized.match(/^google search (.+)$/);

  if (searchMatch?.[1]) {
    const query = searchMatch[1].trim();

    return {
      kind: "searchGoogle",
      label: `Google search for ${query}`,
      query,
      requiresDesktop: false,
      url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
    };
  }

  if (/\bshow active projects\b/.test(normalized)) {
    return {
      kind: "showProjects",
      label: activeProjects(memories).join(", ") || "active projects",
      requiresDesktop: false,
    };
  }

  if (/\bopen project folder\b/.test(normalized)) {
    return {
      kind: "openProjectFolder",
      label: "FRIDAY project folder",
      requiresDesktop: true,
    };
  }

  if (!startsWithOpenIntent(normalized)) {
    return null;
  }

  const website = websites.find((candidate) =>
    candidate.aliases.some((alias) => normalized.includes(alias)),
  );

  if (website) {
    return {
      kind: "openWebsite",
      label: website.label,
      requiresDesktop: false,
      url: website.url,
    };
  }

  const app = apps.find((candidate) => candidate.aliases.some((alias) => normalized.includes(alias)));

  if (app) {
    return {
      app: app.app,
      kind: "launchApp",
      label: app.label,
      requiresDesktop: true,
    };
  }

  return null;
}

export function responseForAction(action: FridayAction, desktopAvailable: boolean, memories: MemoryRecord[] = []) {
  if (action.kind === "showProjects") {
    const projects = activeProjects(memories);

    return projects.length
      ? `Active projects: ${projects.join(", ")}.`
      : "I do not have active projects loaded yet, Deva.";
  }

  if (action.requiresDesktop && !desktopAvailable) {
    return `I can ${action.kind === "launchApp" ? "launch" : "open"} ${action.label} from the FRIDAY desktop app, Deva. This web build cannot access local applications.`;
  }

  if (action.kind === "searchGoogle") {
    return `Searching Google for ${action.query} now, Deva.`;
  }

  return `Opening ${action.label} now, Deva.`;
}
