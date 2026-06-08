interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message: string;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognition;
}

type FridayDesktopCheckStatus = "ONLINE" | "OFFLINE" | "CHECKING";

interface FridayDesktopStartupChecks {
  checkedAt: string;
  microphone: {
    detail: string;
    status: FridayDesktopCheckStatus;
  };
  ollama: {
    detail: string;
    status: FridayDesktopCheckStatus;
  };
  qwen: {
    detail: string;
    model: string;
    status: FridayDesktopCheckStatus;
  };
  speakers: {
    detail: string;
    status: FridayDesktopCheckStatus;
  };
}

type FridayUpdateEventType =
  | "checking-for-update"
  | "download-progress"
  | "download-started"
  | "error"
  | "installing-update"
  | "update-available"
  | "update-downloaded"
  | "update-not-available"
  | "update-settings-changed";

interface FridayUpdateEvent {
  activity?: string;
  autoInstallInMs?: number | null;
  automaticallyInstallUpdates?: boolean;
  checkedAt: string;
  error?: string;
  id?: string;
  message: string;
  percent?: number;
  stack?: string;
  total?: number;
  transferred?: number;
  trigger?: "manual" | "startup";
  type: FridayUpdateEventType;
  version?: string;
}

interface FridayUpdateSettings {
  available: boolean;
  currentVersion: string;
  latestVersion: string | null;
  provider: "github";
  releaseUrl: string;
  repository: string;
  settings: {
    automaticallyInstallUpdates: boolean;
  };
  status: {
    downloaded: boolean;
    downloading: boolean;
    events: FridayUpdateEvent[];
    lastEvent: FridayUpdateEvent | null;
    latestVersion: string | null;
    updateConfig: Array<{
      exists: boolean;
      path: string;
      preview: string;
    }>;
    updateInfo: unknown;
  };
}

interface Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
  fridayDesktop?: {
    runtime?: {
      isElectron: true;
      ollamaBaseUrl: "http://127.0.0.1:11434";
      preferredModel: "qwen3:latest";
    };
    minimize: () => void;
    toggleMaximize: () => void;
    close: () => void;
    executeAction?: (action: {
      app?: "chrome" | "vscode" | "fileExplorer" | "notepad";
      kind: "openWebsite" | "launchApp" | "searchGoogle" | "openProjectFolder" | "showProjects";
      label: string;
      query?: string;
      requiresDesktop: boolean;
      url?: string;
    }) => Promise<{ message: string; success: boolean }>;
    getStartupChecks?: () => Promise<FridayDesktopStartupChecks>;
    getUpdateSettings?: () => Promise<FridayUpdateSettings>;
    setUpdateSettings?: (settings: {
      automaticallyInstallUpdates: boolean;
    }) => Promise<FridayUpdateSettings>;
    checkForUpdates?: () => Promise<{ message: string; success: boolean }>;
    downloadUpdate?: () => Promise<{ message: string; success: boolean }>;
    installUpdate?: () => Promise<{ message: string; success: boolean }>;
    postponeUpdate?: () => Promise<{ message: string; success: boolean }>;
    onUpdateEvent?: (callback: (event: FridayUpdateEvent) => void) => () => void;
  };
}
