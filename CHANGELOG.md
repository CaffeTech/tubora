# Changelog

All notable changes to Tubora are listed here, newest first.

Versions follow `MAJOR.MINOR.PATCH`:

- **PATCH**: bug fixes and small corrections.
- **MINOR**: a new feature or a notable improvement (PATCH resets to 0).
- **MAJOR**: a large update, or when MINOR rolls over after 9 (MINOR and PATCH reset to 0).

## [1.0.0-release]

### Release
- **First Public GitHub Release (`1.0.0-release`)**: consolidated all features, Playlist Upgrade, Dashboard UI/UX refactor, Interactive Welcome & Goodbye pages, and Tubora Themes (`manifest.json` uses `version: "1.0.0"` + `version_name: "1.0.0-release"` for Chrome MV3 compatibility).

## [3.4.0]

### Changed
- **Dashboard UI/UX Refactor (`dashboard.*`, `themes/ui.js`, `i18n.js`)**:
  - Replaced the obsolete `N/6` counter with `N/10` covering all core modules, added collapsible accordions in *Playback*, *Appearance*, and *Video*, bidirectional editable numeric inputs for sliders in *Video* and *Subtitles*, strict disabled states in *Subtitles* and *Equalizer*, neutral *Apply* buttons in the theme gallery, danger styling on destructive Data actions, compact chart empty state, collapsible legal notice, profile tag icons, and SponsorBlock category descriptions.

## [3.3.3]

### Fixed
- **Progress bar hover conflict & player icon theming (`style.css`)**: fixed `.ytp-hover-progress` / `.ytp-scrubber-container` layering when custom progress bar is active, and themed native YouTube player bar icons with `--ytx-accent` when `applyToYoutube` is enabled.

### Changed
- **Default settings & Overview summary (`shared.js`, `dashboard.js`)**: defaulted `progressBar.enabled`, `abLoop.playerButton`, and `transcript` to `false`, enabled neutral `videoFilters` (`normal`) in the player bar by default, and updated `renderSummary()` on the Overview page.

## [3.3.2]

### Fixed
- **Watch playlist bar contrast (`style.css`)**: fixed dark-on-dark remaining time text in `.ytx-pl-watch-bar` by ensuring dark theme tokens override `.ytx-pl-watch-bar` and using `var(--yt-spec-text-primary, var(--ytx-pl-fg))`.

## [3.3.1]

### Fixed
- **Welcome profile selection & Playlist Upgrade hooks (`welcome.js`, `welcome.css`, `content.js`, `inject.js`, `playlist.js`)**:
  - Fixed profile switching and chip pill shape on `welcome.html`.
  - Wired `YTX_PLAYLIST.sync()` into `applySettings()`, `onNav()`, and `tick()`, and broadened `/playlist` selectors.

## [3.3.0]

### Added
- **Playlist Upgrade (`playlist.js`, `inject.js`, `style.css`, `shared.js`, `dashboard.html`, `i18n.js`)**:
  - Added playlist statistics, live speed-adjusted remaining time, reverse playlist order (for editable playlists), multi-select video management, local Tubora watched/unwatched tracking, and batch removal of watched videos with a review/confirmation modal.

## [3.2.5]

### Fixed
- **Welcome & Goodbye visual fixes (`welcome.css`, `goodbye.css`, `dashboard.css`)**:
  - Kept `.feat-card`, `.app-preset-btn`, and `.he-as-row` border-radius intact under `pill` and `square` button styles.
  - Fixed unreadable native `<select>` language dropdown options in dark mode.
  - Added contrasting border to `.chip-btn.on .cdot` on *Amethyst* and *Monochrome*.

## [3.2.4]

### Added
- **Interactive Welcome & Goodbye Pages (`welcome.*`, `goodbye.*`, `background.js`, `i18n.js`)**:
  - Upgraded the Welcome page with a language switcher, live theme & starting profile onboarding, clickable 3×2 feature grid, extra feature links, and the Cinema Mode shortcut.
  - Added a standalone, 8-language Goodbye page (`goodbye.html`) with optional feedback form and `UNINSTALL_URL` hook in `background.js`.

### Fixed
- **Welcome Page Styling (`welcome.css`, `i18n.js`)**: fixed `<h1>` partial accent highlight, updated footer copy, and improved mobile layout and `:focus-visible` states.

## [3.2.3]

### Fixed
- **v3.2.2 regressions (`dashboard.js`, `shared.js`, `dashboard.css`)**: fixed search inside `.dep-group` and `<details>` wrappers, restored `#ffffff` accent foreground when contrast against white is `>= 3.0` (`tubora`, `amethyst`) with `L_dark = 0.00478`, and switched `.pb-scrub-range` track to `var(--border)`.

### Changed
- **Dashboard consistency & organization (`dashboard.html`, `dashboard.js`, `dashboard.css`, `i18n.js`)**:
  - Translated remaining English feature names across all 8 languages and unified terminology.
  - Clarified `#statusPill` (`pill_active`), added a 6-feature status tooltip/`aria-label`, and made it jump to `#summaryCard`.
  - Added cross-screen `data-go` links with a 1.2s `.xref-flash` highlight across *Player Controls*, *Worth trying*, *Profiles*, and *Progress Bar*.
  - Converted *Advanced Hiding* categories to persistent `<details>`/`<summary>` blocks with live counters, *Show all* toggle, *YouTube default* preset label, and *Custom* indicator chip.
  - Added `.pg-aside` side panels to *Blocking & Hiding* and *Equalizer*.

## [3.2.2]

### Fixed
- **Dashboard visual contrast & UI polish (`ui.css`, `dashboard.css`, `dashboard.html`, `dashboard.js`, `shared.js`, `content.js`, `themes/ui.js`, `i18n.js`)**:
  - Fixed unreadable text on `<button class="chip on">` with light accents (Monochrome) by targeting `.chip.on, .chip.on button` with `var(--accent-fg)`.
  - Improved `.sw` switch visibility on light accents using `var(--accent-fg)` for the knob plus an inner checkmark indicator and border.
  - Replaced the `170` luminance threshold with a shared WCAG relative-luminance `YTX.contrastFg(r, g, b)` helper in `shared.js` (also used in `content.js`), fixing low-contrast white text on `#00f0ff` (Cyberpunk Neon).
  - Styled `input[type=search]`, `input[type=url]`, `input[type=email]`, and `textarea` with dark/light theme variables and `::placeholder` color, removing inline styles from `#thSearch` and `#thEdCss`.
  - Added `.dep-off` visual dimming (with `aria-describedby="depOffHint"`, keeping controls interactive) to dependent blocks for Ambient Light, Video Filters, Equalizer, Advanced Hiding, Advanced Autoplay, and Custom Progress Bar.
  - Widened `.app-presets` columns to `minmax(165px, 1fr)` with ellipsis and `title` tooltip so *Cyberpunk Neon* no longer wraps awkwardly.
  - Added actionable *Create theme* and *Import theme* buttons to the empty *Custom* category state in Tubora Themes.
  - Styled `#pbPreviewRange` as a discreet scrubber with a localized *Drag to test* label.

## [3.2.1]

### Fixed
- **Progress bar chapter desync & scrubbing (`progressbar.js`, `style.css`)**: stopped reading YouTube's per-chapter `.ytp-play-progress` `scaleX` (which caused the bar and character to jump to 90–100% on videos with chapters) and switched to `video.currentTime / video.duration` combined with direct pointer-drag tracking on `.ytp-progress-bar`, synchronous visual updates on tab focus, and transparent chapter track backgrounds.
- **Wide sprite sizing (`style.css`, `dashboard.css`)**: changed `.ytx-pbar-char` from a fixed square box to `height: var(--ytx-pb-csize); width: auto; max-width: calc(var(--ytx-pb-csize) * 2.5)` so wide sprites like Nyan Cat render at full height without shrinking.

## [3.2.0]

### Added
- **Theme Pack import support (`themes/catalog.js`, `themes/ui.js`, `themes/security.js`, `i18n.js`)**: `Import theme` now accepts multi-theme `.zip` packs (containing nested `.zip` theme packages or multiple theme subfolders) and JSON theme arrays, validating and installing all themes in a single step.

## [3.1.5]

### Changed
- **Balanced out-of-the-box defaults (`shared.js`)**: tuned `DEFAULTS` for everyday and intermediate users—enabling the like/dislike ratio bar (`dislikes.showRatio`) and a sleek gradient progress bar (`progressBar.enabled: true`, `character: 'none'`) by default alongside ad blocking, SponsorBlock skip button, mini player, dislike counter, channel blocker, and the synchronized transcript button, while keeping disruptive/niche features opt-in.

## [3.1.4]

### Improved
- **UI & SVG polish (`transcript.js`, `themes/ui.js`, `style.css`, `dashboard.css`)**: replaced raw Unicode emojis (`⏱`, `↻`, `⇅`, `×`, `★`, `☆`) with crisp inline SVGs, added subtle backdrop blur, thin scrollbars, hover transitions on theme cards and the custom progress bar, and `Escape` key closing for the transcript panel.
- **Runtime robustness (`transcript.js`, `dislikes.js`, `themes/db.js`)**: added `chrome.runtime.id` extension-context guards on messaging/storage calls, an offscreen-textarea clipboard fallback when `navigator.clipboard` is restricted, and an in-memory fallback in `themes/db.js` when IndexedDB is unavailable.

## [3.1.3]

### Changed
- **Consolidated sidebar navigation (`dashboard.html`, `dashboard.js`, `i18n.js`)**: merged *Channel Blocker* + *Advanced Hiding* into *Blocking & Hiding*, *Subtitles* + *Transcript* into *Subtitles & Transcript*, and *Data* + *About* into *Data & About* (reducing the sidebar from 14 to 11 clean sections while preserving `#blocker`, `#transcript`, `#about`, `#progressbar`, and `#themes` hash links).

## [3.1.2]

### Fixed
- **Unified Appearance view (`dashboard.html`, `dashboard.js`, `dashboard.css`)**: removed the extra top-level tabs inside *Appearance* so *Theme/Logo*, *Progress Bar*, and *Tubora Themes* all appear directly on the *Appearance* page (stacked with section sub-headings), and fixed inactive tab button styling in `#thTabs`.

## [3.1.1]

### Changed
- **Appearance organization (`dashboard.html`, `dashboard.js`, `i18n.js`)**: moved *Progress Bar* and *Tubora Themes* out of the main sidebar and organized them as tabs (*General*, *Progress Bar*, *Tubora Themes*) inside the *Appearance* section, while preserving `#progressbar` and `#themes` hash navigation and full settings search.

## [3.1.0]

### Added
- **Tubora Themes Local (`themes/security.js`, `themes/zip.js`, `themes/db.js`, `themes/catalog.js`, `themes/ui.js`)**: added a 100% local, zero-backend theme library, editor, favorites, and import/export system for the custom progress bar across 8 categories (*Internet Memes, Pixel Art, Games, Anime, Minimalist, Gradients, Animated, Custom*), backed by IndexedDB storage, magic-byte validation, SVG sanitization, CSS safety checks, and pure-JS ZIP packaging.

## [3.0.5]

### Added
- **Transcript reload button (`transcript.js`, `api/transcript.js`, `i18n.js`)**: added a centered **Reload transcript** button in the empty/error state and a `↻` button in the panel header that clears the current video's transcript cache and reloads immediately.

### Fixed
- **SPA video navigation & auto-load (`content.js`, `inject.js`, `transcript.js`)**: synchronized `YTX_TRANSCRIPT.sync()` on `yt-page-data-updated` and `tick()`, prevented stale `ytInitialData` params from leaking into newly navigated videos, cleared previous cues immediately upon switching videos, and added two automatic retries (`700ms` / `1500ms`) so transcripts load automatically without manual clicks.

## [3.0.4]

### Added
- **Quick timestamp-copy toggle (`transcript.js`, `style.css`)**: added a `⏱` toggle button right next to *Copy all* in the transcript side panel to include or exclude timestamps when copying (and during manual text selection).

### Fixed
- **Automatic transcript loading (`api/transcript.js`, `inject.js`, `transcript.js`)**: stopped caching empty/failed initial lookups and added an automatic retry when opening a video before YouTube's player finishes initializing, so transcripts load immediately without manual clicks.

## [3.0.3]

### Fixed
- **Zero-config Transcript System (`inject.js`, `api/transcript.js`, `transcript.js`)**: replaced the external backend proxy requirement with YouTube's non-web InnerTube player clients (`ANDROID` -> `IOS` -> `MWEB`) to fetch un-gated caption URLs directly (bypassing WEB `PoToken` empty responses), backed by `/youtubei/v1/get_transcript` and passive `/api/timedtext` interception.

## [3.0.2]

### Changed
- **Dislike Counter (`api/ryd.js`, `dislikes.js`)**: isolated Return YouTube Dislike API client with 404/429/network error handling, strict no-fabricated-data policy, RYD attribution, and resilient `MutationObserver` DOM mounting.
- **Transcript System (`api/supadata.js`, `transcript.js`, `backend/server.js`)**: integrated Supadata `/v1/transcript` (with 202 async job polling, multi-language support, caching, and deduplication) behind a zero-dependency Node.js backend proxy that keeps `SUPADATA_API_KEY` out of the extension.

## [3.0.1]

### Fixed
- **Transcript System (`inject.js`, `transcript.js`)**: added native `/youtubei/v1/get_transcript` Innertube fetching, passive `/api/timedtext` capture, and `MAIN`-world fallbacks (`json3`/`srv3`/XML).
- **Dislike Counter (`dislikes.js`, `style.css`)**: targeted the visible dislike button directly, overrode YouTube's fixed-width icon button classes, and ensured immediate mounting once the action bar renders.

## [3.0.0]

### Added
- **Dislike Counter (`dislikes.js`, `background.js`)**: displays dislike counts on Watch and Shorts using Return YouTube Dislike with 6h local + in-memory caching, request deduplication, fallback estimation, and optional ratio bar.
- **Advanced Transcript System (`transcript.js`, `inject.js`)**: resizable side panel synced with video playback, click-to-seek, multi-language manual/auto captions, live text filter, and Copy All / partial text selection.
- **Custom Progress Bar (`progressbar.js`, `dashboard.html`)**: 6 bar styles, 7 original SVG character sprites, custom image import, color/size/offset/animation controls, Shorts support, and live dashboard preview with native seeking preserved.

## [2.14.4]

### Added
- **Shorts Save button hiding**: added `hideElements.shortsSave` toggle in *Advanced Hiding → Shorts* with full 8-language translations.

### Fixed
- **Channel Blocker on Home & Browse feeds (`inject.js`, `content.js`)**: increased `indexChFromObj()` depth limit from 12 to 28 to reach deeply nested `lockupViewModel` cards on the Home feed and category tabs, and avoided caching failed lookups before page data finishes loading.

## [2.14.3]

### Fixed
- **Channel Blocker (`inject.js`, `content.js`)**: added `ytInitialData` indexing (`chById`, `chByHandle`, `chByVideo`) and batched `ch-batch` resolution so cards resolve both permanent `UC...` ID and `@handle` reliably across Home (`yt-lockup-view-model`), Search, Sidebar, and Shorts.
- **Shorts action bar hiding (`style.css`)**: generalized Shorts Comments, Share, and Remix/Sound Pivot selectors to work directly inside `ytd-shorts` without requiring `#actions` (`button-view-model`, `yt-button-view-model`, `ytd-button-renderer`, `reel-sound-pivot-view-model`, `pivot-button-view-model`, `a[href*="/source/"]`).

## [2.14.2]

### Fixed
- **Shorts floating controls (`content.js`, `style.css`)**: anchored quick controls cleanly inside the top-left of the Shorts player with compact sizing and reserved top-right space so buttons neither overflow outside the player nor overlap YouTube's native controls.
- **Shorts auto-hide (`content.js`)**: immediately cleared hover visibility timeout when the mouse leaves the Shorts player or window.
- **Shorts element hiding (`style.css`)**: expanded CSS selectors for modern YouTube Shorts ViewModels.

## [2.14.1]

### Fixed
- **Channel Blocker (`content.js`)**: prioritized official channel-author links over generic links in `extractCardChannel()` to avoid false-positive `@mention` matches in description snippets.
- **Channel Blocker (`inject.js`)**: ensured local `UC...` channel ID indexing runs even when Adblock is disabled.

## [2.14.0]

### Added
- **Channel Blocker**: block channels by permanent `UC...` ID or `@handle` across Home, Search, Sidebar, Shorts, Subscriptions, and Related sections, with in-YouTube block buttons on watch pages, channel headers, and video cards, plus a dedicated *Channel Blocker* dashboard section (add, search, unblock, clear, master switch, counter).
- **Advanced Element Hiding**: dedicated *Advanced Hiding* section with master switch, 4 presets (*Full interface*, *Minimalist*, *Focus on video*, *Distraction-free*), category *Hide all* buttons, and 22 independent element toggles across Home, Watch, Live Streams, and Shorts.
- Complete 8-language translations in `i18n.js`.

## [2.13.2]

### Fixed
- **Popup Player**: persisted window and tab IDs in `chrome.storage.session` to survive Manifest V3 service worker suspension, validated live window/tab state, cleaned up stale IDs on window/tab close, and serialized open/close operations to prevent race-condition duplicates.
- **Smart Auto-Pause & Advanced Autoplay**: unified `blur`/`freeze`/`visibilitychange` pause tracking with `focus` resume, prevented async race conditions during `getPopupState` checks, and consolidated `<video>` `ended` listeners.
- **Performance**: cached player-control style state in `content.js` to eliminate redundant DOM updates on each tick.

## [2.13.1]

### Fixed
- **Advanced Autoplay**: enforced initial autoplay blocking if playback begins before settings finish loading, and restored YouTube's native autonav toggle when moving from a blocked single video to an allowed playlist.

## [2.13.0]

### Added
- **Advanced Autoplay**: granular, independent rules for global autoplay, preventing autoplay on load, requiring manual interaction, pausing/resuming on tab switch, next-video autoplay, separate playlist vs. individual video rules, and stopping at video end.
- **Smart Auto-Pause**: independent auto-pause on tab switch, window focus loss, or system backgrounding, with Popup Player awareness.
- **Popup Player**: opens the current video in an independent, resizable browser popup window with preset/custom dimensions, single-window reuse, and native YouTube controls.
- **Player Controls customization**: customize visibility, order, small-screen visibility, size, opacity, and presentation style for all 10 Tubora player buttons (including new in-player panels for Equalizer and Video Filters + Rotation/Flip).
- **Video Rotation & Flip**: 90°/180°/270° rotation and horizontal/vertical flip applied strictly to `<video>` without aspect-ratio distortion.
- **Advanced Element Hiding**: individual switches to hide comments, sidebar, live chat, related videos, end screens, video info, and home thumbnails.
- Complete 8-language translations in `i18n.js`.

## [2.12.0]

### Added
- **Loop A-B**: repeat any video segment by setting Point A and Point B from the in-player control (works on regular videos and Shorts), with progress bar markers, interval display, range validation, and clean reset on video switches.
- **Video Filters**: new *Video Filters* section in the dashboard with real-time CSS filters on the video element (Brightness, Contrast, Saturation, Grayscale, Sepia, Hue, Blur), built-in presets, custom saved presets, and default restoration—without altering subtitles, controls, or Ambient Light.
- **Cinema Mode**: dims the page around the player with configurable dimming intensity, backdrop color, auto-enable on video open, in-player toggle button, configurable keyboard shortcut (`Alt + X` by default), and `Esc` to exit, compatible with Theater mode, Fullscreen, Ambient Light, Mini Player, and SPA navigation.
- Updated translations across all 8 languages in `i18n.js`.

## [2.11.0]

### Added
- **Expanded language support to 8 languages**: added complete translations for **French (Français)**, **German (Deutsch)**, **Italian (Italiano)**, **Russian (Русский)**, and **Japanese (日本語)** alongside **English**, **Portuguese (Português)**, and **Spanish (Español)**.
- Automatic browser locale detection and manual language selection in the dashboard now support all 8 languages across the dashboard, popup, welcome page, and YouTube player controls.

## [2.10.0]

### Changed
- **Dashboard layout uses the full width.** The content area grows from 960 px to 1340 px and, on screens 1280 px wide or more, pages that had a large empty area on the right now show a side panel with something useful for that page. Below 1280 px the panel moves under the page; pages without a panel keep their previous width.
  - **Overview**: *Worth trying* lists up to three features that are still off, each with an *Open* button (empty state when everything is set up).
  - **Profiles**: what a profile controls and what it never changes.
  - **Features**: ads blocked in total with a 14-day mini chart, and a note about best-effort blocking.
  - **Sponsors**: segments skipped, time saved, 14-day mini chart and a three-step explanation.
  - **Playback**: a mock of the player controls with the real speed, volume and capture buttons, the speed presets and the shortcut step.
  - **Appearance**: a mock of the YouTube player drawn with your accent color, button style and logo (and a note when theme sync is off).
  - **Subtitles**: the live preview moved into the side panel, next to the controls, and stays pinned while you scroll.
  - **Video**: how ambient light, the mini player and preferred quality work.
  - **Data**: what each button does (new card) and what is stored on the device: profiles, equalizer presets, settings size and days of statistics.
  - **About**: version and a privacy summary.
- The Equalizer page is unchanged: it already fills its width.
- The side panels are hidden while searching, so search results only list settings.

### Fixed
- On phones, a long select or text field (such as *Mode* or *Preset buttons*) was wider than the screen and made the page scroll sideways. It now wraps below its label.

### Added
- `changelogs/` folder with one file per version.

## [2.9.0]

### Added
- **Advanced subtitle customization** (new *Subtitles* section): font family, size, weight, text color and alignment; background color and opacity; outline color and width; shadow color, blur and distance; and vertical position. A live preview shows every change as you make it, and *Restore defaults* resets the look.
- Works on both creator-uploaded and automatic subtitles, follows the player size (theater, fullscreen, resizing) and keeps working across videos. Only the look changes: text, translation and timing are untouched.
- Off by default, so YouTube's own subtitle settings apply until you turn it on. Saved automatically, independent of profiles and of every other feature.

## [2.8.2]

### Fixed
- **Custom logo disappeared**: choosing *Custom image* before uploading one hid YouTube's logo and drew nothing. Now it opens the file picker right away, and without an image the setting falls back to the default logo (also repairs settings already saved that way).
- **Custom logo uploads are shrunk**: images are scaled down to the size of the logo slot (PNG, transparency kept) instead of storing full-size photos in the settings.
- **Profiles and the Premium logo got out of sync**: applying a profile could leave the Premium logo on when the profile turns it off, or ignore it when the profile turns it on. Theme logos (Tubora, Neon, Minimal, custom) are no longer touched by profiles.
- **Unreadable text on light accents**: primary buttons, step numbers, tabs and badges now use dark text when the accent color is light (Monochrome, Amber...).
- **Pale accent on light pages**: the dashboard, popup and welcome page darken very light accents (such as Monochrome) on a light theme so switches and icons stay visible. YouTube still gets the exact color.
- **Appearance section on the light theme**: theme preset chips, swatches and the *Glass* button style were designed for dark backgrounds and were almost invisible on light ones.
- **Default logo recolor**: the Tubora logo is left untouched with the default accent instead of getting a slight color filter.

## [2.8.1]

### Fixed
- **Full Theme Sync**: Replaced remaining hardcoded red styles in the dashboard, added the palette icon to the *Appearance* nav item, applied dynamic color filtering to the Tubora logo itself, and synced the theme (accent color + button style) to the quick popup, welcome page, and YouTube player progress bar & controls.
- **Fine Dispersion Lines**: Refined the *3D dispersion cone* ambient light mode to project 60 thin dispersed lines matching the normal beams style instead of thick bars.

## [2.8.0]

### Added
- **Appearance & Theme Presets**: New **Appearance** section in the dashboard with 7 one-click theme presets (Tubora Default, Cyberpunk Neon, Deep Ocean, Emerald, Amber Gold, Amethyst, Monochrome) that style both the dashboard and YouTube controls together.
- **Color Wheel & Button Styles**: Added a color wheel picker, quick color swatches, and 5 button styles (Rounded, Pill, Square, Glass, Outline) synced to YouTube.
- **Custom YouTube Logo**: Replace the top-left YouTube logo with presets (YouTube Premium, Tubora, Neon, Minimal) or upload your own image from your PC.
- **3D Dispersion Cone Ambient Light**: New *3D dispersion cone (flashlight)* mode for Ambient Light that projects diagonal perspective beams from the video edges.

## [2.7.1]

### Fixed
- **Theater mode compatibility**: Ambient light now renders properly in theater mode (`#full-bleed-container` / `#player-full-bleed-container`) instead of attaching to the collapsed default container, and the mini player no longer appears at the top of the page in theater mode.
- **Background tab performance**: `tick()` now skips UI, ambient light, mini player, and quality polling while `document.hidden` is true.

## [2.7.0]

### Added
- **Mini player animation**: it fades and slides in, and fades out when it closes (disabled automatically for people who prefer reduced motion).
- **Frame rate only**: new resolution option *No resolution preference* that leaves the resolution alone and only sets 30 or 60 fps.
- **Sharp ambient light**: with the blur at a low value the beams are drawn at a higher resolution and every beam is a solid colour.

### Changed
- **Mini player appears earlier**: it floats as soon as about half of the player is out of view, instead of waiting until the player is completely gone. It docks back once most of the player is visible again.
- **Quality and frame rate work together**: *highest available* with 30 fps now means the highest quality that has 30 fps, and *lowest available* with 60 fps the lowest quality that has 60 fps (the frame rate narrows the choice first). With a specific resolution, the frame rate is chosen at that resolution.

### Fixed
- **Mini player squeezed and disappearing near the right edge**: the window took its width from the space left beside it, so dragging it right squeezed the picture and, little by little, made the window vanish. It now has a fixed width and height and is always kept inside the screen.
- **Mini player size setting did nothing**: the size was only applied while the video was playing. It now applies at once, also when paused.
- **Blocky ambient light without blur**: see *Sharp ambient light* above.

## [2.6.0]

### Added
- **Ambient light, new look**: the pixels along the edges of the picture are spread outwards as beams of light around the player, with a soft fade. A *Soft glow* style (the old look) is still available. Blur can now go down to 0.
- **Mini player**: the window can be dragged anywhere, clicking it pauses or plays, and it comes in larger sizes (360, 480 and 640 px wide).

### Changed
- **Mini player is now on by default**, including for existing installations (one-time migration).
- **Ambient light performance**: it draws about 15 times per second instead of 20, does nothing while the player is off screen, and follows the video's real position instead of the container.

### Fixed
- **Mini player was covered by the videos beside it and showed a cropped picture**: it no longer moves or resizes YouTube's player. It is now a separate window that mirrors the video, so it always sits above the page and keeps the video's proportions.
- **Preferred resolution and frame rate did nothing**: YouTube's quality API is only visible to the page's own scripts, not to the extension's content script. The request now goes through `inject.js`, and if the API is missing or ignored the player's own Quality menu is used (never choosing *Auto*).

## [2.5.0]

### Added
- **Ambient light**: a blurred glow with the colors of the video behind the player. Adjustable intensity, blur, color saturation and glow size. Replaces YouTube's own cinematic glow while on.
- **Mini player**: when you scroll past the video it floats in a corner (small, medium or large; any of the four corners) so you can keep watching while reading comments. Play/pause, back-to-video and close buttons, plus a clickable progress bar. Includes a safety net that docks the video again if the page layout does not allow floating.
- **Preferred video quality**: choose a resolution (144p to 4320p), the highest or the lowest available, and a 60 or 30 fps preference. Applied once per video, so manual changes still work. Falls back to the player's own quality menu when the player API ignores the request.
- **Screenshot**: camera button in the player (and in the Shorts bar) and the `Alt` + `C` shortcut. PNG or JPEG at full video resolution, downloaded, copied to the clipboard, or both. Files are named `Tubora - <title> - <time>`.
- New **Video** section in the dashboard, new rows in the overview, switches for ambient light and mini player in the toolbar menu, and new cards on the welcome page.
- English, Spanish and Portuguese translations for all of the above.

### Notes
- These four features are device-level settings and are not changed by usage profiles.
- Ambient light, mini player and preferred quality are off by default. The screenshot button is on by default.
- Not yet verified on the live YouTube site: ambient light, mini player, quality selection and screenshots were tested with simulated pages only.

## [2.4.0]

### Added
- **Usage profiles**: built-in presets for Study, Work, Gaming, Music, Entertainment, Podcast and Night, plus a Normal profile. Each one sets speed, volume boost, equalizer, sponsor skipping and the Shorts hider together.
- Save your current setup as your own profile, update it later or delete it (up to 30).
- Profile selector at the top of the toolbar menu.
- **Back to normal** button in the dashboard overview and in the Profiles page.
- A profile is shown as *Custom (modified)* as soon as you change any related setting, from the dashboard, the menu or the player.
- **Languages**: English, Spanish and Portuguese, automatic or chosen in the dashboard. Every screen, the player buttons and the equalizer presets are translated.
- Redesigned dashboard with a section navigation, search, overview summary and status pill.
- This changelog and a versioning policy.

### Fixed
- **Speed stuck after switching profiles**: going back to Normal (or to any profile that does not remember speed) kept the speed of the previous profile. Switching profiles now applies the new profile's own speed (1× when it does not remember one).
- **Settings lost after renaming the project folder**: unpacked extensions get their ID from the folder path, so a renamed folder looked like a brand new extension with empty settings. The manifest now carries a fixed `key`, so the ID no longer depends on the folder name.

### Notes
- The extension ID is now fixed. The first time you load this version, the browser sees it as a new extension: use **Data → Export settings** in the old version first and **Import settings** afterwards to keep your configuration.
- Existing installations keep their saved settings. Use **Data → Restore default settings** to get new defaults.

## [2.3.0]

### Changed
- Shorts: speed and volume buttons now live in a floating bar at the top of the Short, just left of YouTube's own buttons. It appears when the mouse is over the Short and hides when the Short leaves the screen.
- Active video in Shorts is chosen by visibility in the viewport.

## [2.2.0] and earlier

- Unified branding as **Tubora**, with the wordmark and icon, welcome page shown on first install and a toolbar menu with quick switches.
- 10-band equalizer with music and video presets and your own presets.
- Volume amplifier, speed control from 0.1× to 16×, sponsor skipping through SponsorBlock, ad blocking (best effort), Shorts hider and the Premium logo.
