# FRIDAY AI OS

FRIDAY AI OS is a cinematic personal AI operating system for Deva. The primary interface is a living Three.js intelligence core, with voice activation, local memory, AI provider orchestration, and an Electron desktop shell.

## Development

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

For the desktop shell:

```powershell
npm run desktop
```

For a production Windows desktop build:

```powershell
npm run dist
```

Generated artifacts:

- `dist/FRIDAY-Setup.exe`
- `dist/FRIDAY-Portable.exe`
- `dist/latest.yml`

## AI Providers

Ollama is the default active development provider.

Cloud providers are disabled by default and are only enabled when `FRIDAY_ENABLE_CLOUD_PROVIDERS=true` and the matching provider key exists in `.env.local`.

No secrets are hardcoded. Copy `.env.example` to `.env.local` and configure local values there.

## Ollama

The default local model is `friday-v2`, matching the existing `Modelfile`.

```powershell
ollama create friday-v2 -f .\Modelfile
ollama run friday-v2
```

## Memory

Client memory uses IndexedDB with LocalStorage fallback. The server memory route also reads and appends to the existing `Memory` folder.

Supported commands:

- `remember:`
- `project:`
- `goal:`
- `idea:`
- `achievement:`

## Desktop

Electron provides:

- Frameless 1400 x 900 window
- Custom draggable titlebar
- Custom FRIDAY icon
- Remembered window size
- System tray
- Auto startup
- Global shortcut `Ctrl+Shift+F`
- Secure preload bridge with `contextIsolation: true` and `nodeIntegration: false`
- GitHub Releases auto updates through `electron-updater`

Desktop startup checks verify:

- Ollama at `http://127.0.0.1:11434`
- Qwen local model availability
- Microphone permission
- Browser TTS / speaker voice engine

## Auto Updates

FRIDAY checks GitHub Releases on desktop startup. When a new release is available, the installed app can download it in the background and install it safely with Electron's `autoUpdater.quitAndInstall()`.

The current release provider is configured in `package.json`:

- GitHub owner: `devaharsha588-ctrl`
- GitHub repo: `FRIDAY`

If your GitHub repository uses another slug, update the `repository` field and `build.publish` block before publishing releases.

To publish release artifacts with Electron Builder, set `GH_TOKEN` in your shell or CI environment, then run:

```powershell
npm run dist -- --publish always
```
