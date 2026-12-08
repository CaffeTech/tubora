# Contributing to Tubora

Thank you for considering contributing to **Tubora**. This project is built with pure JavaScript, HTML, and CSS (Manifest V3) with zero build steps or external runtime dependencies.

## Getting Started

1. **Fork** the repository on GitHub.
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/<your-username>/tubora.git
   cd tubora
   ```
3. **Load the extension locally**:
   - Open `chrome://extensions` (or `brave://extensions` / `edge://extensions`).
   - Enable **Developer mode**.
   - Click **Load unpacked** and select the cloned `tubora` folder.

## Testing Changes

- **Syntax check** all JavaScript files with Node.js:
  ```bash
  for f in *.js api/*.js themes/*.js; do node --check "$f"; done
  ```
- **Manual browser verification**:
  - Reload the extension in `chrome://extensions` after edits.
  - Test on YouTube watch pages, `/playlist` pages, Shorts, and embedded/live pages.
  - Verify both **light and dark themes** and all **7 dashboard presets** (`tubora`, `cyberpunk`, `ocean`, `emerald`, `amber`, `amethyst`, `mono`).
  - Verify YouTube SPA navigation (`yt-navigate-finish`) without page reload.

## Coding Conventions

- **Pure JavaScript (MV3)**: no bundlers, transpilers, or external libraries.
- **No unsafe DOM sinks**: never use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval()`, or `new Function()`. Build DOM nodes with `document.createElement` / `textContent`.
- **i18n parity**: every user-facing string in HTML or JS must use `data-i18n` or `YTX.t(...)` and exist in all 8 languages in `i18n.js` (`en`, `pt`, `es`, `fr`, `de`, `it`, `ru`, `ja`).
- **Preserve storage & defaults**: do not rename existing keys in `YTX.DEFAULTS` (`shared.js`) without backwards-compatible normalization.

## Reporting Bugs & Proposing Features

- Use the [Bug Report](.github/ISSUE_TEMPLATE/bug_report.md) template for bugs, including browser version, Tubora version, steps to reproduce, and console errors if any.
- Use the [Feature Request](.github/ISSUE_TEMPLATE/feature_request.md) template for enhancements.

## Pull Request Expectations

- Keep changes focused and minimal.
- Update `CHANGELOG.md` and relevant documentation when behavior changes.
- Confirm `node --check` passes on all modified `.js` files and describe manual browser testing in the PR description.
