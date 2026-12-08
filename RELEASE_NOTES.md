# Tubora `1.0.0-release`

**Tubora** is an open-source, Manifest V3 browser extension for Chrome, Brave, and Edge that upgrades YouTube with playback precision, audio shaping, sponsor skipping, playlist management, visual effects, subtitle/transcript tools, and local themes.

## Highlights in `1.0.0-release`

- **Blocking & Hiding**: best-effort ad stripping/skipping, Channel Blocker (`UC...` / `@handle`), 22-item Advanced Element Hiding with collapsible categories, and Dislike Counter via Return YouTube Dislike.
- **SponsorBlock Integration**: automatic or skip-button segment skipping with colored progress bar markers.
- **Playback & Audio**: `0.1×`–`16×` speed control, up to `1000%` volume boost with limiter, 10-band Equalizer, Loop A-B, Advanced Autoplay, and Smart Auto-Pause.
- **Playlist Upgrade**: playlist statistics, live speed-adjusted remaining time, reverse order for editable playlists, multi-select, local watched/unwatched tracking, and batch watched cleanup.
- **Video & Visual Effects**: Ambient Light, Cinema Mode (`Alt` + `X`), real-time Video Filters, Mini Player, Popup Player, Preferred Quality/FPS, Screenshots (`Alt` + `C`), and Video Rotation/Flip.
- **Subtitles & Transcripts**: live-previewed subtitle styling and searchable synchronized transcript side panel.
- **Appearance & Tubora Themes**: 7 color presets, 5 button styles, custom YouTube logo, optional Custom Progress Bar, and local `.zip`/`.json` theme packs with SVG/CSS sanitization.
- **Dashboard & Onboarding**: global search with section jump links, collapsible accordions, bidirectional numeric slider inputs, 8 usage profiles, 8 languages, interactive `welcome.html`, and standalone `goodbye.html`.

## Installation

1. Download `tubora-v1.0.0-release.zip` and extract it to a permanent folder.
2. Open `chrome://extensions` (or `brave://extensions` / `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the extracted folder.

## Known Limitations

- **Official Google watch history**: manual watched/unwatched states in *Playlist Upgrade* are stored locally by Tubora and do not alter your Google account history.
- **Non-editable playlists**: third-party playlists and Mixes (`RD...`) cannot be reordered or edited on YouTube.
- **Firefox**: not supported in this release (Chromium 111+ Manifest V3 only).
- **Goodbye page on uninstall**: Chrome requires a public `https://` URL in `chrome.runtime.setUninstallURL()` (`UNINSTALL_URL` in `background.js`).

## Privacy & Permissions

- Zero developer servers, zero accounts, zero analytics.
- Only `storage` permission is requested, plus optional third-party API lookups to `sponsor.ajay.app` (4-character hashed video ID prefix) and `returnyoutubedislikeapi.com` when enabled.

## Credits & License

Licensed under the **MIT License** (`Copyright (c) 2026 HANOIP/CaffeTech`). See [LICENSE](LICENSE) and [README.md](README.md) for full details.
