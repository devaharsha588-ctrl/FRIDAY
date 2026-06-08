# FRIDAY AI OS v1.0.1

## New Features

- Added desktop auto-update support powered by `electron-updater`, Electron Builder, and GitHub Releases.
- Added startup update checks for packaged Windows builds.
- Added FRIDAY update notifications for available, downloading, downloaded, and failed update states.
- Added Settings toggle for automatic update installation.

## Bug Fixes

- Improved packaged desktop release metadata generation for Windows NSIS updates.
- Added safer updater error handling for offline, GitHub unavailable, and failed download states.

## UI Improvements

- Added in-app update notification actions: Update Now, Later, and Install Update Now.
- Added Activity Feed entries for update lifecycle events.
- Added update controls to the Settings modal.

## Provider Changes

- No AI provider routing changes in this release.
- Local Qwen/Ollama desktop mode remains the primary desktop brain path.

## Performance Improvements

- Kept update checks in the Electron main process to avoid blocking renderer animation, voice, or orb rendering.
- Background update downloads run outside the core FRIDAY interface flow.
