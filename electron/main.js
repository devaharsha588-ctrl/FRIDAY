const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  globalShortcut,
  ipcMain,
  nativeImage,
  nativeTheme,
  session,
  shell,
  systemPreferences,
} = require("electron");
const { autoUpdater } = require("electron-updater");
const { fork, spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const isDev = !app.isPackaged;
const devUrl = process.env.FRIDAY_DEV_URL || "http://localhost:3000";
const prodPort = process.env.FRIDAY_DESKTOP_PORT || "31415";

let mainWindow = null;
let tray = null;
let nextServer = null;
let startupUpdateCheckStarted = false;
let updateInstallTimer = null;
let updateEventSequence = 0;
let updateEvents = [];
let updateStatus = {
  downloaded: false,
  latestVersion: null,
  lastEvent: null,
  downloading: false,
  updateInfo: null,
};
let windowStateTimer = null;

const DEFAULT_WINDOW_STATE = {
  height: 900,
  width: 1400,
};

const DEFAULT_UPDATE_SETTINGS = {
  automaticallyInstallUpdates: true,
};

const UPDATE_INSTALL_DELAY_MS = 10_000;
const UPDATE_EVENT_HISTORY_LIMIT = 100;
const UPDATE_REPOSITORY = {
  owner: "devaharsha588-ctrl",
  repo: "FRIDAY",
};
const UPDATE_REPOSITORY_LABEL = `${UPDATE_REPOSITORY.owner}/${UPDATE_REPOSITORY.repo}`;
const UPDATE_RELEASES_URL = `https://github.com/${UPDATE_REPOSITORY_LABEL}/releases`;

const allowedHosts = new Set([
  "chat.deepseek.com",
  "chatgpt.com",
  "claude.ai",
  "gemini.google.com",
  "grok.com",
  "mail.google.com",
  "open.spotify.com",
  "web.whatsapp.com",
  "www.linkedin.com",
  "www.google.com",
  "www.youtube.com",
]);

function localAppData(...segments) {
  return process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, ...segments) : "";
}

function userDataPath(...segments) {
  return path.join(app.getPath("userData"), ...segments);
}

function windowStatePath() {
  return userDataPath("window-state.json");
}

function updateSettingsPath() {
  return userDataPath("update-settings.json");
}

function loadUpdateSettings() {
  try {
    const settings = JSON.parse(fs.readFileSync(updateSettingsPath(), "utf8"));

    return {
      automaticallyInstallUpdates:
        typeof settings.automaticallyInstallUpdates === "boolean"
          ? settings.automaticallyInstallUpdates
          : DEFAULT_UPDATE_SETTINGS.automaticallyInstallUpdates,
    };
  } catch {
    return { ...DEFAULT_UPDATE_SETTINGS };
  }
}

function saveUpdateSettings(settings) {
  const next = {
    ...DEFAULT_UPDATE_SETTINGS,
    ...settings,
  };

  try {
    fs.mkdirSync(app.getPath("userData"), { recursive: true });
    fs.writeFileSync(updateSettingsPath(), JSON.stringify(next, null, 2));
  } catch (error) {
    console.error("[FRIDAY Update]", {
      error: error instanceof Error ? error.message : "Failed to save update settings.",
      status: "update_settings_save_failed",
    });
  }

  return next;
}

function loadWindowState() {
  try {
    const state = JSON.parse(fs.readFileSync(windowStatePath(), "utf8"));

    return {
      height: Math.max(760, Number(state.height) || DEFAULT_WINDOW_STATE.height),
      isMaximized: Boolean(state.isMaximized),
      width: Math.max(1100, Number(state.width) || DEFAULT_WINDOW_STATE.width),
      x: Number.isFinite(state.x) ? state.x : undefined,
      y: Number.isFinite(state.y) ? state.y : undefined,
    };
  } catch {
    return DEFAULT_WINDOW_STATE;
  }
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) {
    return;
  }

  const bounds = mainWindow.getNormalBounds();
  const payload = {
    ...bounds,
    isMaximized: mainWindow.isMaximized(),
  };

  try {
    fs.mkdirSync(app.getPath("userData"), { recursive: true });
    fs.writeFileSync(windowStatePath(), JSON.stringify(payload, null, 2));
  } catch (error) {
    console.error("[FRIDAY Desktop]", {
      error: error instanceof Error ? error.message : "Failed to save window state.",
      status: "window_state_save_failed",
    });
  }
}

function queueWindowStateSave() {
  if (windowStateTimer) {
    clearTimeout(windowStateTimer);
  }

  windowStateTimer = setTimeout(saveWindowState, 250);
}

const desktopApps = {
  chrome: {
    command: "chrome.exe",
    candidates: [
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    ],
    label: "Chrome",
  },
  fileExplorer: {
    command: "explorer.exe",
    candidates: ["C:\\Windows\\explorer.exe"],
    label: "File Explorer",
  },
  notepad: {
    command: "notepad.exe",
    candidates: ["C:\\Windows\\System32\\notepad.exe"],
    label: "Notepad",
  },
  vscode: {
    command: "code",
    candidates: [
      localAppData("Programs", "Microsoft VS Code", "Code.exe"),
      "C:\\Program Files\\Microsoft VS Code\\Code.exe",
      "C:\\Program Files\\Microsoft VS Code Insiders\\Code - Insiders.exe",
    ],
    label: "VS Code",
  },
};

function createTrayIcon() {
  const iconPath = resolveIconPath();

  if (iconPath) {
    const icon = nativeImage.createFromPath(iconPath);

    if (!icon.isEmpty()) {
      return icon.resize({ height: 20, width: 20 });
    }
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
      <rect width="64" height="64" rx="14" fill="#060412"/>
      <circle cx="32" cy="32" r="20" fill="none" stroke="#c084fc" stroke-width="3"/>
      <circle cx="32" cy="32" r="9" fill="#7c3aed"/>
      <path d="M18 18h28M18 32h18M18 46h28" stroke="#60a5fa" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `;

  return nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`);
}

function unpackedAppPath() {
  return app.getAppPath().replace(/app\.asar$/, "app.asar.unpacked");
}

function packagedPath(...segments) {
  const unpackedPath = path.join(unpackedAppPath(), ...segments);

  if (fs.existsSync(unpackedPath)) {
    return unpackedPath;
  }

  return path.join(app.getAppPath(), ...segments);
}

function resolveIconPath() {
  const candidates = [
    app.isPackaged ? packagedPath("build", "icon.ico") : path.join(app.getAppPath(), "build", "icon.ico"),
    path.join(__dirname, "..", "build", "icon.ico"),
  ];

  return candidates.find((candidate) => candidate && fs.existsSync(candidate));
}

function startNextServer() {
  if (isDev || nextServer) {
    return;
  }

  const serverEntry = packagedPath(".next", "standalone", "server.js");

  if (!fs.existsSync(serverEntry)) {
    console.error("[FRIDAY Desktop]", {
      path: serverEntry,
      status: "next_server_missing",
    });
    return;
  }

  nextServer = fork(serverEntry, [], {
    cwd: path.dirname(serverEntry),
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: prodPort,
      HOSTNAME: "127.0.0.1",
    },
    stdio: "ignore",
  });
}

function createWindow() {
  const state = loadWindowState();
  const icon = resolveIconPath();

  mainWindow = new BrowserWindow({
    center: state.x === undefined || state.y === undefined,
    height: state.height,
    icon,
    minWidth: 1100,
    minHeight: 760,
    show: false,
    width: state.width,
    x: state.x,
    y: state.y,
    frame: false,
    backgroundColor: "#060412",
    title: "FRIDAY AI OS",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (state.isMaximized) {
    mainWindow.maximize();
  }

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  const targetUrl = isDev ? devUrl : `http://127.0.0.1:${prodPort}`;
  void mainWindow.loadURL(targetUrl);
  mainWindow.webContents.on("did-fail-load", () => {
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        void mainWindow.loadURL(targetUrl);
      }
    }, 600);
  });
  mainWindow.webContents.once("did-finish-load", () => {
    scheduleStartupUpdateCheck();
  });

  mainWindow.on("close", (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on("maximize", queueWindowStateSave);
  mainWindow.on("move", queueWindowStateSave);
  mainWindow.on("resize", queueWindowStateSave);
  mainWindow.on("unmaximize", queueWindowStateSave);
}

function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip("FRIDAY AI OS");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: "Show / Hide FRIDAY",
        click: () => toggleWindow(),
      },
      {
        label: "Quit",
        click: () => {
          app.isQuitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on("click", () => toggleWindow());
}

function toggleWindow() {
  if (!mainWindow) {
    return;
  }

  if (mainWindow.isVisible()) {
    mainWindow.hide();
    return;
  }

  mainWindow.show();
  mainWindow.focus();
}

function updateEventPayload(type, payload = {}) {
  return {
    ...payload,
    checkedAt: new Date().toISOString(),
    id: `update-${Date.now()}-${++updateEventSequence}`,
    type,
  };
}

function updateVersionFromPayload(payload = {}) {
  if (typeof payload.version === "string" && payload.version.trim()) {
    return payload.version;
  }

  if (payload.info && typeof payload.info === "object" && typeof payload.info.version === "string") {
    return payload.info.version;
  }

  return null;
}

function storeUpdateEvent(event) {
  const latestVersion = updateVersionFromPayload(event);

  updateStatus = {
    ...updateStatus,
    lastEvent: event,
    latestVersion: latestVersion || updateStatus.latestVersion,
  };
  updateEvents = [event, ...updateEvents].slice(0, UPDATE_EVENT_HISTORY_LIMIT);
}

function sendUpdateEvent(type, payload = {}) {
  const event = updateEventPayload(type, payload);
  const logger = type === "error" ? console.error : console.info;

  storeUpdateEvent(event);
  logger("[FRIDAY Update]", event);

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("friday:update-event", event);
  }

  return event;
}

function updateErrorMessage(error) {
  return error instanceof Error ? error.message : String(error || "Update check failed.");
}

function updateErrorStack(error) {
  return error instanceof Error ? error.stack || error.message : String(error || "Update check failed.");
}

function updateConfigCandidates() {
  const candidates = [
    process.resourcesPath ? path.join(process.resourcesPath, "app-update.yml") : "",
    process.execPath ? path.join(path.dirname(process.execPath), "resources", "app-update.yml") : "",
    path.join(app.getAppPath(), "app-update.yml"),
    path.resolve(app.getAppPath(), "..", "app-update.yml"),
  ].filter(Boolean);

  return [...new Set(candidates)];
}

function updateConfigDiagnostics() {
  return updateConfigCandidates().map((candidate) => {
    const exists = fs.existsSync(candidate);
    let preview = "";

    if (exists) {
      try {
        preview = fs.readFileSync(candidate, "utf8").slice(0, 500);
      } catch (error) {
        preview = `Unreadable: ${updateErrorMessage(error)}`;
      }
    }

    return {
      exists,
      path: candidate,
      preview,
    };
  });
}

function updateSettingsResponse() {
  return {
    available: app.isPackaged,
    currentVersion: app.getVersion(),
    latestVersion: updateStatus.latestVersion || null,
    provider: "github",
    releaseUrl: `${UPDATE_RELEASES_URL}/latest`,
    repository: UPDATE_REPOSITORY_LABEL,
    settings: loadUpdateSettings(),
    status: {
      ...updateStatus,
      events: updateEvents,
      updateConfig: updateConfigDiagnostics(),
    },
  };
}

function cancelScheduledUpdateInstall() {
  if (updateInstallTimer) {
    clearTimeout(updateInstallTimer);
    updateInstallTimer = null;
  }
}

function installDownloadedUpdate() {
  if (!app.isPackaged) {
    return {
      message: "Auto update installation is only available in packaged FRIDAY builds.",
      success: false,
    };
  }

  if (!updateStatus.downloaded) {
    return {
      message: "No downloaded FRIDAY update is ready to install.",
      success: false,
    };
  }

  sendUpdateEvent("installing-update", {
    activity: "Installing update",
    message: "Installing FRIDAY update.",
  });
  app.isQuitting = true;
  autoUpdater.quitAndInstall(false, true);

  return {
    message: "Installing FRIDAY update.",
    success: true,
  };
}

function scheduleAutomaticUpdateInstall() {
  const settings = loadUpdateSettings();

  cancelScheduledUpdateInstall();

  if (!settings.automaticallyInstallUpdates || !updateStatus.downloaded) {
    return;
  }

  updateInstallTimer = setTimeout(() => {
    installDownloadedUpdate();
  }, UPDATE_INSTALL_DELAY_MS);
}

async function downloadFridayUpdate() {
  if (!app.isPackaged) {
    return {
      message: "Auto update downloads are only available in packaged FRIDAY builds.",
      success: false,
    };
  }

  if (updateStatus.downloading) {
    return {
      message: "FRIDAY update is already downloading.",
      success: true,
    };
  }

  if (updateStatus.downloaded) {
    return {
      message: "FRIDAY update is already downloaded.",
      success: true,
    };
  }

  try {
    updateStatus = {
      ...updateStatus,
      downloading: true,
    };
    sendUpdateEvent("download-started", {
      activity: "Downloading update",
      message: "Downloading FRIDAY update in the background.",
    });
    await autoUpdater.downloadUpdate();

    return {
      message: "FRIDAY update download started.",
      success: true,
    };
  } catch (error) {
    updateStatus = {
      ...updateStatus,
      downloading: false,
    };
    const message = updateErrorMessage(error);
    sendUpdateEvent("error", {
      activity: "Failed download",
      error: message,
      stack: updateErrorStack(error),
      message,
    });

    return {
      message,
      success: false,
    };
  }
}

async function checkForFridayUpdates(trigger = "startup") {
  if (!app.isPackaged) {
    return {
      message: "Auto update checks are only available in packaged FRIDAY builds.",
      success: false,
    };
  }

  try {
    console.info("[FRIDAY Update]", {
      repository: UPDATE_REPOSITORY_LABEL,
      status: "checkForUpdates requested",
      trigger,
      updateConfig: updateConfigDiagnostics(),
    });
    await autoUpdater.checkForUpdates();

    return {
      message: "FRIDAY update check started.",
      success: true,
    };
  } catch (error) {
    const message = updateErrorMessage(error);
    sendUpdateEvent("error", {
      activity: "Update check failed",
      error: message,
      stack: updateErrorStack(error),
      message,
      trigger,
    });

    return {
      message,
      success: false,
    };
  }
}

function configureAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = loadUpdateSettings().automaticallyInstallUpdates;
  autoUpdater.allowPrerelease = false;
  autoUpdater.logger = {
    debug: (...args) => console.debug("[FRIDAY Update]", ...args),
    error: (...args) => console.error("[FRIDAY Update]", ...args),
    info: (...args) => console.info("[FRIDAY Update]", ...args),
    warn: (...args) => console.warn("[FRIDAY Update]", ...args),
  };

  autoUpdater.on("checking-for-update", () => {
    sendUpdateEvent("checking-for-update", {
      activity: "Checking for updates",
      message: "Checking GitHub Releases for FRIDAY updates.",
    });
  });

  autoUpdater.on("update-available", (info) => {
    updateStatus = {
      downloaded: false,
      downloading: false,
      latestVersion: info.version || updateStatus.latestVersion,
      lastEvent: updateStatus.lastEvent,
      updateInfo: info,
    };
    sendUpdateEvent("update-available", {
      activity: "Update available",
      message: `Boss, FRIDAY v${info.version} is available.`,
      version: info.version,
    });

    if (loadUpdateSettings().automaticallyInstallUpdates) {
      void downloadFridayUpdate();
    }
  });

  autoUpdater.on("update-not-available", (info) => {
    updateStatus = {
      downloaded: false,
      downloading: false,
      latestVersion: info.version || updateStatus.latestVersion,
      lastEvent: updateStatus.lastEvent,
      updateInfo: info,
    };
    sendUpdateEvent("update-not-available", {
      activity: "No update available",
      message: "FRIDAY is already up to date.",
      version: info.version,
    });
  });

  autoUpdater.on("download-progress", (progress) => {
    updateStatus = {
      ...updateStatus,
      downloading: true,
    };
    sendUpdateEvent("download-progress", {
      activity: "Downloading update",
      message: "Downloading FRIDAY update.",
      percent: Math.round(progress.percent || 0),
      transferred: progress.transferred,
      total: progress.total,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    updateStatus = {
      downloaded: true,
      downloading: false,
      latestVersion: info.version || updateStatus.latestVersion,
      lastEvent: updateStatus.lastEvent,
      updateInfo: info,
    };
    sendUpdateEvent("update-downloaded", {
      activity: "Update downloaded",
      autoInstallInMs: loadUpdateSettings().automaticallyInstallUpdates ? UPDATE_INSTALL_DELAY_MS : null,
      message: "Restart now to install.",
      version: info.version,
    });
    scheduleAutomaticUpdateInstall();
  });

  autoUpdater.on("error", (error) => {
    updateStatus = {
      ...updateStatus,
      downloading: false,
    };
    const message = updateErrorMessage(error);
    sendUpdateEvent("error", {
      activity: "Update failed",
      error: message,
      stack: updateErrorStack(error),
      message,
    });
  });
}

function scheduleStartupUpdateCheck() {
  if (!app.isPackaged || startupUpdateCheckStarted) {
    return;
  }

  startupUpdateCheckStarted = true;
  setTimeout(() => {
    void checkForFridayUpdates("startup");
  }, 1500);
}

function registerWindowControls() {
  ipcMain.on("friday:minimize", () => {
    mainWindow?.minimize();
  });

  ipcMain.on("friday:toggle-maximize", () => {
    if (!mainWindow) {
      return;
    }

    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });

  ipcMain.on("friday:close", () => {
    mainWindow?.hide();
  });

  ipcMain.handle("friday:execute-action", async (_event, action) => executeDesktopAction(action));
  ipcMain.handle("friday:get-startup-checks", async () => getStartupChecks());
  ipcMain.handle("friday:update-get-settings", () => updateSettingsResponse());
  ipcMain.handle("friday:update-set-settings", (_event, settings) => {
    const next = saveUpdateSettings({
      automaticallyInstallUpdates: Boolean(settings?.automaticallyInstallUpdates),
    });
    autoUpdater.autoInstallOnAppQuit = next.automaticallyInstallUpdates;
    sendUpdateEvent("update-settings-changed", {
      activity: "Update settings changed",
      automaticallyInstallUpdates: next.automaticallyInstallUpdates,
      message: next.automaticallyInstallUpdates
        ? "Automatic FRIDAY updates enabled."
        : "Automatic FRIDAY updates disabled.",
    });
    scheduleAutomaticUpdateInstall();

    return updateSettingsResponse();
  });
  ipcMain.handle("friday:update-check", async () => checkForFridayUpdates("manual"));
  ipcMain.handle("friday:update-download", async () => downloadFridayUpdate());
  ipcMain.handle("friday:update-install", () => installDownloadedUpdate());
  ipcMain.handle("friday:update-later", () => {
    cancelScheduledUpdateInstall();

    return {
      message: "FRIDAY update postponed.",
      success: true,
    };
  });
}

function isAllowedUrl(url) {
  try {
    const parsed = new URL(url);

    return parsed.protocol === "https:" && allowedHosts.has(parsed.hostname);
  } catch {
    return false;
  }
}

function resolveDesktopApp(appName) {
  const target = desktopApps[appName];

  if (!target) {
    return {
      error: `Unknown desktop application: ${appName}.`,
    };
  }

  const candidate = target.candidates.find((item) => item && fs.existsSync(item));

  if (candidate) {
    return {
      command: candidate,
      label: target.label,
    };
  }

  return {
    command: target.command,
    label: target.label,
  };
}

function launchDesktopApp(appName) {
  const target = resolveDesktopApp(appName);

  if (target.error) {
    return Promise.resolve({
      message: target.error,
      success: false,
    });
  }

  return new Promise((resolve) => {
    let settled = false;

    try {
      const child = spawn(target.command, [], {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      });

      child.once("spawn", () => {
        if (settled) {
          return;
        }

        settled = true;
        child.unref();
        resolve({ message: `${target.label} launched.`, success: true });
      });

      child.once("error", (error) => {
        if (settled) {
          return;
        }

        settled = true;
        resolve({
          message: `${target.label} failed to launch: ${error.message}`,
          success: false,
        });
      });
    } catch (error) {
      resolve({
        message: `${target.label} failed to launch: ${error instanceof Error ? error.message : "Unknown spawn error."}`,
        success: false,
      });
    }
  });
}

async function executeDesktopAction(action) {
  if (!action || typeof action !== "object") {
    return { message: "Invalid action payload.", success: false };
  }

  if (action.kind === "openWebsite" || action.kind === "searchGoogle") {
    if (!isAllowedUrl(action.url)) {
      return { message: `${action.url || action.label} is not an allowed URL.`, success: false };
    }

    try {
      await shell.openExternal(action.url);
      return { message: `${action.label} opened.`, success: true };
    } catch (error) {
      return {
        message: `${action.label} failed to open: ${error instanceof Error ? error.message : "Unknown shell error."}`,
        success: false,
      };
    }
  }

  if (action.kind === "openProjectFolder") {
    const result = await shell.openPath(app.getAppPath());
    return {
      message: result || "FRIDAY project folder opened.",
      success: !result,
    };
  }

  if (action.kind === "launchApp") {
    return launchDesktopApp(action.app);
  }

  return { message: `${action.label || "Action"} is not available.`, success: false };
}

function isLocalFridayUrl(url) {
  try {
    const parsed = new URL(url);

    return (
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "localhost" ||
      parsed.protocol === "file:"
    );
  } catch {
    return false;
  }
}

function configureMediaPermissions() {
  session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    if (!isLocalFridayUrl(requestingOrigin)) {
      return false;
    }

    return permission === "media" || permission === "microphone" || permission === "speaker-selection";
  });

  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const requestingUrl = details.requestingUrl || webContents.getURL();

    if (!isLocalFridayUrl(requestingUrl)) {
      callback(false);
      return;
    }

    if (permission === "media") {
      const mediaTypes = details.mediaTypes || [];
      callback(mediaTypes.length === 0 || mediaTypes.includes("audio"));
      return;
    }

    callback(permission === "microphone" || permission === "speaker-selection");
  });
}

async function fetchOllamaTags(timeoutMs = 2500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch("http://127.0.0.1:11434/api/tags", {
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        error: `HTTP ${response.status}`,
        models: [],
        online: false,
      };
    }

    const data = await response.json();
    const models = Array.isArray(data.models)
      ? data.models.map((model) => model.name || model.model).filter(Boolean)
      : [];

    return {
      models,
      online: true,
    };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Ollama check failed.",
      models: [],
      online: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function getStartupChecks() {
  const tags = await fetchOllamaTags();
  const qwenLatest = tags.models.includes("qwen3:latest");
  const qwenFallback = tags.models.find((model) => /^qwen3(?::|$)/i.test(model));
  let microphoneStatus = "unknown";

  try {
    microphoneStatus = systemPreferences.getMediaAccessStatus("microphone");
  } catch {
    microphoneStatus = "renderer-check";
  }

  return {
    checkedAt: new Date().toISOString(),
    microphone: {
      detail: microphoneStatus,
      status: microphoneStatus === "denied" ? "OFFLINE" : "ONLINE",
    },
    ollama: {
      detail: tags.online ? "Connected to http://127.0.0.1:11434" : tags.error || "Unavailable",
      status: tags.online ? "ONLINE" : "OFFLINE",
    },
    qwen: {
      detail: qwenLatest
        ? "qwen3:latest detected"
        : qwenFallback
          ? `${qwenFallback} detected; qwen3:latest missing`
          : "qwen3:latest missing",
      model: qwenLatest ? "qwen3:latest" : qwenFallback || "qwen3:latest",
      status: qwenLatest || qwenFallback ? "ONLINE" : "OFFLINE",
    },
    speakers: {
      detail: "SpeechSynthesis verified in renderer",
      status: "CHECKING",
    },
  };
}

app.whenReady().then(() => {
  app.setAppUserModelId("ai.friday.os");
  nativeTheme.themeSource = "dark";
  app.setLoginItemSettings({
    openAtLogin: true,
    name: "FRIDAY AI OS",
  });

  configureMediaPermissions();
  configureAutoUpdater();
  startNextServer();
  createWindow();
  createTray();
  registerWindowControls();
  scheduleStartupUpdateCheck();

  globalShortcut.register("CommandOrControl+Shift+F", toggleWindow);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      toggleWindow();
    }
  });
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();

  if (nextServer) {
    nextServer.kill();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
