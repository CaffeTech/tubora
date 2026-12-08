<p align="center">
  <img src="assets/tubora-wordmark.png" alt="Tubora" width="280">
</p>

<p align="center">
  <strong>A privacy-respecting, Manifest V3 YouTube upgrade for Chrome, Brave, and Edge.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/release-1.0.0--release-ff0033?style=flat-square" alt="1.0.0-release">
  <img src="https://img.shields.io/badge/manifest-v3-1f2937?style=flat-square" alt="Manifest V3">
  <img src="https://img.shields.io/badge/license-MIT-10b981?style=flat-square" alt="MIT License">
</p>

---

## Table of Contents

- [Overview](#overview)
- [Main Features](#main-features)
- [Screenshots](#screenshots)
- [Supported Browsers & Requirements](#supported-browsers--requirements)
- [Installation](#installation)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Feature Explanations](#feature-explanations)
- [Privacy Information](#privacy-information)
- [Permissions Explanation](#permissions-explanation)
- [Project Architecture](#project-architecture)
- [Troubleshooting](#troubleshooting)
- [Known Limitations](#known-limitations)
- [Frequently Asked Questions](#frequently-asked-questions)
- [Contributing](#contributing)
- [License](#license)
- [Disclaimer](#disclaimer)

---

## Overview

**Tubora** is an open-source Chromium browser extension built with pure JavaScript, HTML, and CSS (Manifest V3, zero build step, no external runtime dependencies). It adds playback precision, audio shaping, sponsor skipping, playlist management, visual effects, subtitle/transcript tools, and local themes to YouTube—all managed from a compact toolbar popup and a full settings dashboard.

---

## Main Features

| Category | Included Capabilities |
| :--- | :--- |
| **Blocking & Hiding** | Best-effort ad stripping & auto-skip, Channel Blocker (`UC...` / `@handle`), Advanced Element Hiding (22 UI toggles + presets), Dislike Counter & Ratio |
| **Sponsors** | [SponsorBlock](https://sponsor.ajay.app) segment detection, colored progress bar markers, auto-skip or skip-button modes |
| **Playback & Audio** | Speed `0.1×`–`16×` (`0.01` precision), Volume Boost up to `1000%` with limiter, 10-band Equalizer (`32 Hz`–`16 kHz`) + preamp, Loop A-B, Advanced Autoplay, Smart Auto-Pause, customizable player controls |
| **Playlist Upgrade** | Playlist statistics, live speed-adjusted remaining time, reverse order for editable playlists, multi-select, local Tubora watched/unwatched tracking, batch watched removal |
| **Video & Effects** | Ambient Light (beams/glow/cone), Cinema Mode, real-time Video Filters, Mini Player, standalone Popup Player, Preferred Quality & FPS, Screenshot capture (`PNG`/`JPEG`), Rotation & Flip |
| **Subtitles & Transcripts** | Subtitle typography/color/shadow/position customization with live preview, searchable synchronized Transcript side panel |
| **Appearance & Themes** | 7 dashboard/player presets, 5 button styles, custom YouTube logo, optional Custom Progress Bar + Tubora Themes manager with `.zip` pack import/export |
| **Profiles & Localization** | 8 built-in usage profiles + custom profiles, interactive Welcome onboarding, 8 languages (`en`, `pt`, `es`, `fr`, `de`, `it`, `ru`, `ja`) |

---

## Screenshots

<p align="center">
  <img src="screenshots/dark-theme.png" alt="Tubora on YouTube dark theme" width="600">
</p>

---

## Supported Browsers & Requirements

- **Supported**: **Google Chrome 111+**, **Brave**, **Microsoft Edge**, and other Chromium-based browsers supporting Manifest V3 (`minimum_chrome_version: "111"`).
- **Not supported**: **Mozilla Firefox** is not currently adapted or tested for this release.
- **Requirements**: No account, build tools, or external server setup required.

---

## Installation

1. Download the release package (`tubora-v1.0.0-release.zip`) from the [Releases](../../releases) page, or clone this repository.
2. Extract the archive to a permanent folder on your computer.
3. Open `chrome://extensions` (or `brave://extensions` / `edge://extensions`).
4. Turn on **Developer mode** in the top-right corner.
5. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
6. The **Welcome page** opens automatically—pick your language, color preset, and starting profile, then open YouTube.

> **Upgrading from an earlier folder:** `manifest.json` includes a fixed `key` so your extension ID and local settings persist. Remove any older unpacked entry before loading a renamed folder so the browser does not run duplicate copies.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `]` | Increase playback speed by one step |
| `[` | Decrease playback speed by one step |
| `\` | Reset playback speed to `1×` |
| `Alt` + `↑` / `↓` | Adjust volume boost `±10%` |
| `Alt` + `S` | Skip current SponsorBlock segment |
| `Alt` + `C` | Capture video screenshot |
| `Alt` + `X` | Toggle Cinema Mode *(customizable in Dashboard → Video)* |

---

## Feature Explanations

- **Dashboard & Global Search**: Access all settings via the toolbar popup → *Open dashboard*. The top search bar filters settings across every tab and displays direct *Open tab →* jump buttons. Secondary sub-sections in *Playback*, *Appearance*, and *Video* are collapsed into accordions by default.
- **Playlist Upgrade**: On `/playlist?list=...`, Tubora displays total/loaded counts, durations, progress, and tools to reverse order, mark items watched locally, or remove watched items in batch. On `/watch?v=...&list=...`, a compact bar shows your current position and live remaining time adjusted for `playbackRate`.
- **Tubora Themes**: Native YouTube red progress bar stays active by default. Enabling *Custom progress bar* unlocks built-in and imported `.zip`/`.json` themes, animated sprites, and a validated local CSS editor stored in IndexedDB.
- **Usage Profiles**: One-click presets (*Study*, *Work*, *Gaming*, *Music*, *Entertainment*, *Podcast*, *Night*, *Normal*) apply speed, volume, equalizer, sponsor rules, and Shorts hiding together without overwriting your appearance, video, or playlist preferences.

---

## Privacy Information

Tubora does **not** operate any developer-controlled servers, does **not** require accounts, and includes **zero analytics or telemetry**.

### Stored Locally in Your Browser
- Extension settings, usage profiles, blocked channels, and local statistics (`chrome.storage.local`).
- Local playlist watched/unwatched markers (`ytx_playlist_watched` in `chrome.storage.local`).
- Imported custom themes, images, and validated CSS (`IndexedDB`).
- Dislike cache entries (stored locally for 6 hours to minimize API requests).

### Third-Party API Requests (Only When Enabled)
1. **SponsorBlock (`https://sponsor.ajay.app/api/skipSegments/`)**: when SponsorBlock is enabled, Tubora sends only the **first 4 characters of a SHA-256 hashed video ID** to retrieve community-submitted segment timestamps.
2. **Return YouTube Dislike (`https://returnyoutubedislikeapi.com/votes`)**: when the Dislike Counter is enabled, Tubora requests public vote counts for the current video ID.
3. **YouTube Same-Origin Actions**: Playlist edits (*Reverse order* / *Remove video*) only run when explicitly confirmed by you and send authenticated same-origin requests to YouTube's `/youtubei/v1/browse/edit_playlist` endpoint using your active browser session.

---

## Permissions Explanation

| Permission | Why It Is Needed |
| :--- | :--- |
| `storage` | Saves your settings, usage profiles, blocked channels, local stats, and playlist watched state in `chrome.storage.local` and `chrome.storage.session`. |
| `https://sponsor.ajay.app/*` | Allows the background service worker to fetch SponsorBlock segment timestamps. |
| `https://returnyoutubedislikeapi.com/*` | Allows the background service worker to fetch dislike counts and like/dislike ratios. |
| Content scripts on `https://www.youtube.com/*` | Injects Tubora player controls, theme styles, transcript panel, progress bar, and playlist tools onto YouTube pages. |

---

## Project Architecture

```text
tubora/
├── manifest.json         # Manifest V3 configuration (version 1.0.0 / 1.0.0-release)
├── background.js         # Service worker: SponsorBlock, RYD proxy, Popup Player, install hook
├── inject.js             # MAIN-world bridge: ad stripping, quality API, transcripts, playlist API
├── shared.js             # Settings schema, normalization, presets, WCAG contrast, storage helpers
├── i18n.js               # 8-language localization dictionary & DOM applicator
├── content.js            # YouTube UI integration, playback, filters, shortcuts, channel blocker
├── playlist.js           # Playlist Upgrade (stats, remaining time, batch cleanup, watched state)
├── progressbar.js        # Custom progress bar & live preview engine
├── transcript.js         # Searchable synchronized transcript side panel
├── dislikes.js           # Dislike count & ratio bar renderer
├── style.css             # Injected YouTube styles (light/dark + accent variables)
├── dashboard.html/js/css # Full settings dashboard
├── popup.html/js/css     # Toolbar quick-toggle menu
├── welcome.html/js/css   # Interactive first-install onboarding page
├── goodbye.html/js/css   # Standalone uninstall feedback page (for optional HTTPS hosting)
├── api/                  # SponsorBlock / RYD / Transcript API helpers
├── themes/               # Theme IndexedDB, ZIP parser, SVG/CSS security validator, catalog & UI
├── changelogs/           # Historical development changelogs + 1.0.0-release notes
└── screenshots/          # Documentation screenshots
```

---

## Troubleshooting

- **Controls or playlist tools do not appear after updating**: Refresh the YouTube tab (`F5`) so the updated content scripts attach.
- **Old defaults still active**: Open *Dashboard → Data & About* and click **Restore default settings** (export your settings first if you want a backup).
- **Audio boost or equalizer has no effect**: Some embedded or DRM-restricted streams restrict Web Audio API capture in Chromium.
- **Channel Blocker / Ad Blocker misses an element**: YouTube updates its DOM frequently; toggle the feature off/on or report the selector via the [Bug Report template](.github/ISSUE_TEMPLATE/bug_report.md).

---

## Known Limitations

- **Ad blocking is best-effort**: YouTube server-side ad experiments change frequently and may bypass client-side stripping.
- **Official Google watch history**: YouTube Web provides no supported public API to toggle official account watch history; manual watched/unwatched badges in *Playlist Upgrade* are stored locally by Tubora and clearly labeled as such.
- **Non-editable playlists & progressive loading**: Third-party playlists, Mixes (`RD...`), and unauthenticated sessions cannot be reordered or edited on YouTube. Large playlists load progressively (~100 items per scroll); all items must be loaded before reversing order.
- **DRM screenshots**: Taking screenshots on DRM-protected movies/streams may produce a black frame due to browser media protection.
- **Uninstall Goodbye page**: Chrome removes `chrome-extension://` files immediately upon uninstall and forbids local URLs in `chrome.runtime.setUninstallURL()`. `goodbye.html` is included in the repository for optional HTTPS hosting via `UNINSTALL_URL` in `background.js`.

---

## Frequently Asked Questions

**Does Tubora unlock YouTube Premium features?**  
No. The Premium logo option is purely cosmetic and does not unlock paid YouTube Premium features such as background mobile play or offline downloads.

**Why does `manifest.json` show `"version": "1.0.0"` and `"version_name": "1.0.0-release"`?**  
Chromium requires `"version"` to contain only dot-separated integers, while `"version_name"` displays the full `1.0.0-release` label in `chrome://extensions`.

**Can I import custom `.zip` progress bar theme packs safely?**  
Yes. All `.zip` packs are parsed locally in `themes/zip.js` (with path-traversal and size/file-count caps) and validated by `themes/security.js` (magic-byte checks, SVG DOM sanitization, and CSS rule filtering).

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md) before opening an issue or pull request.

---

## License

Licensed under the **MIT License**. See [LICENSE](LICENSE) for full text (`Copyright (c) 2026 HANOIP/CaffeTech`).

---

## Disclaimer

Tubora is an unofficial open-source project and is not affiliated with, endorsed by, or connected to Google LLC or YouTube. “YouTube” and the YouTube Premium logo are trademarks of their respective owners. Ad blocking may conflict with YouTube’s Terms of Service; use it at your own discretion.
