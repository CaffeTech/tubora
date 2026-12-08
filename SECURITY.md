# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :--- |
| `1.0.0-release` | Yes |
| Earlier development builds (`< 1.0.0-release`) | No |

## Security Architecture

Tubora is designed to minimize attack surface:
- **Zero remote code execution** (Manifest V3 compliant).
- **Zero `innerHTML` / `eval()`**: UI elements are constructed via safe DOM APIs (`createElement`, `textContent`).
- **Theme & ZIP Validation (`themes/security.js`, `themes/zip.js`)**:
  - Enforces file size and entry count limits on `.zip` theme packs and blocks path traversal (`..`, leading slashes, backslashes).
  - Validates raster images (`PNG`, `GIF`, `WebP`) by magic bytes.
  - Sanitizes imported SVGs via `DOMParser`, removing `<script>`, `<foreignObject>`, `<iframe>`, `on*` event attributes, `javascript:` URIs, and unsafe external references.
  - Rejects unsafe CSS directives (`@import`, `expression()`, `javascript:`, `behavior:`, external `url()`).

## Reporting a Vulnerability

If you discover a security vulnerability in Tubora, **please do not open a public GitHub issue**.

Instead, report it privately using **GitHub Security Advisories** (*Security → Advisories → Report a vulnerability* in this repository).

Please include:
1. A clear description of the vulnerability and its potential impact.
2. Step-by-step reproduction instructions or a minimal proof-of-concept (e.g., a malformed theme JSON/SVG/CSS snippet).
3. Browser name/version and Tubora version (`1.0.0-release`).

Reports will be reviewed and addressed as quickly as possible before public disclosure.
