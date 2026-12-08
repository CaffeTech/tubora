/* Security & validation module for Tubora Themes Local */
(() => {
  'use strict';

  const LIMITS = {
    imageBytes: 1.5 * 1024 * 1024, // 1.5 MB
    textBytes: 128 * 1024,         // 128 KB (JSON / CSS / SVG)
    zipBytes: 12 * 1024 * 1024,    // 12 MB
    zipMaxFiles: 60
  };

  const VALID_STYLES = ['solid', 'gradient', 'rainbow', 'neon', 'striped', 'pixel'];
  const VALID_CATS = ['memes', 'pixel', 'games', 'anime', 'minimal', 'gradients', 'animated', 'custom'];

  function hasMagic(bytes, sig, offset = 0) {
    if (!bytes || bytes.length < offset + sig.length) return false;
    for (let i = 0; i < sig.length; i++) {
      if (bytes[offset + i] !== sig[i]) return false;
    }
    return true;
  }

  function detectBinaryType(bytes) {
    if (hasMagic(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
    if (hasMagic(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) || hasMagic(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])) return 'image/gif';
    if (hasMagic(bytes, [0x52, 0x49, 0x46, 0x46]) && hasMagic(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
    if (hasMagic(bytes, [0x50, 0x4b, 0x03, 0x04])) return 'application/zip';
    return '';
  }

  function bytesToBase64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function sanitizeSvg(rawText) {
    const text = String(rawText || '').trim();
    if (!text || text.length > LIMITS.textBytes) return { ok: false, error: 'svg_size' };
    if (!/<svg[\s>]/i.test(text)) return { ok: false, error: 'svg_invalid' };

    let doc;
    try {
      doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    } catch (e) {
      return { ok: false, error: 'svg_invalid' };
    }
    if (!doc || !doc.documentElement || doc.documentElement.nodeName.toLowerCase() !== 'svg') {
      return { ok: false, error: 'svg_invalid' };
    }
    if (doc.querySelector('parsererror')) return { ok: false, error: 'svg_invalid' };

    const BLOCKED_TAGS = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'audio', 'video', 'html', 'body']);
    const walk = (node) => {
      const children = [...node.children];
      for (const el of children) {
        const tag = el.tagName.toLowerCase();
        if (BLOCKED_TAGS.has(tag)) {
          el.remove();
          continue;
        }
        // Check attributes
        for (const attr of [...el.attributes]) {
          const name = attr.name.toLowerCase();
          const val = String(attr.value || '').trim();
          if (name.startsWith('on')) {
            el.removeAttribute(attr.name);
            continue;
          }
          if ((name === 'href' || name === 'xlink:href' || name === 'src') && !val.startsWith('#')) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (/javascript:|vbscript:|data:text\/html/i.test(val)) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (name === 'style' && (/url\s*\(\s*['"]?\s*(?:https?:|\/\/|javascript:|data:text)/i.test(val) || /expression\s*\(|@import/i.test(val))) {
            el.removeAttribute(attr.name);
            continue;
          }
        }
        if (tag === 'style') {
          const cssCheck = validateCss(el.textContent || '');
          if (!cssCheck.ok) {
            el.remove();
            continue;
          }
        }
        walk(el);
      }
    };
    walk(doc.documentElement);

    const serialized = new XMLSerializer().serializeToString(doc.documentElement);
    return {
      ok: true,
      svg: serialized,
      dataUri: 'data:image/svg+xml;utf8,' + encodeURIComponent(serialized)
    };
  }

  function validateCss(rawCss) {
    const css = String(rawCss || '').trim();
    if (!css) return { ok: true, css: '' };
    if (css.length > LIMITS.textBytes) return { ok: false, error: 'css_size' };

    const forbidden = [
      /@import\b/i,
      /@charset\b/i,
      /expression\s*\(/i,
      /javascript\s*:/i,
      /vbscript\s*:/i,
      /-moz-binding\s*:/i,
      /behavior\s*:/i,
      /<\s*\/?\s*style/i,
      /<\s*script/i,
      /url\s*\(\s*['"]?\s*(?:https?:|ftp:|file:|\/\/)/i,
      /url\s*\(\s*['"]?\s*data:(?!image\/(?:png|gif|webp|svg\+xml))/i
    ];
    for (const rx of forbidden) {
      if (rx.test(css)) return { ok: false, error: 'css_unsafe' };
    }
    return { ok: true, css };
  }

  function validateImageBytes(bytes, expectedMime) {
    if (!bytes || !bytes.length || bytes.length > LIMITS.imageBytes) {
      return { ok: false, error: 'img_size' };
    }
    const detected = detectBinaryType(bytes);
    if (detected === 'image/png' || detected === 'image/gif' || detected === 'image/webp') {
      return {
        ok: true,
        mime: detected,
        dataUri: `data:${detected};base64,${bytesToBase64(bytes)}`
      };
    }
    // Check if UTF-8 SVG
    if (!expectedMime || expectedMime === 'image/svg+xml') {
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        const svgRes = sanitizeSvg(text);
        if (svgRes.ok) return { ok: true, mime: 'image/svg+xml', dataUri: svgRes.dataUri };
      } catch (e) {}
    }
    return { ok: false, error: 'img_invalid' };
  }

  function sanitizeDataUri(uri) {
    const s = String(uri || '').trim();
    if (!s) return '';
    if (s.length > LIMITS.imageBytes * 1.4) return '';
    if (/^data:image\/(png|gif|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s)) return s;
    if (s.startsWith('data:image/svg+xml;utf8,')) {
      const decoded = decodeURIComponent(s.slice('data:image/svg+xml;utf8,'.length));
      const res = sanitizeSvg(decoded);
      return res.ok ? res.dataUri : '';
    }
    if (s.startsWith('data:image/svg+xml;base64,')) {
      try {
        const decoded = atob(s.slice('data:image/svg+xml;base64,'.length));
        const res = sanitizeSvg(decoded);
        return res.ok ? res.dataUri : '';
      } catch (e) {
        return '';
      }
    }
    return '';
  }

  const clamp = (v, min, max, def) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
  };
  const hex = (v, def) => (/^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v).toLowerCase() : def);

  function validateThemeObject(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, error: 'json_invalid' };
    }
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 48) : '';
    if (!name) return { ok: false, error: 'theme_name_req' };

    const category = VALID_CATS.includes(raw.category) ? raw.category : 'custom';
    const style = VALID_STYLES.includes(raw.style) ? raw.style : 'gradient';
    const customImage = raw.customImage ? sanitizeDataUri(raw.customImage) : '';
    if (raw.customImage && !customImage) return { ok: false, error: 'img_invalid' };

    const cssCheck = validateCss(raw.customCss || '');
    if (!cssCheck.ok) return { ok: false, error: cssCheck.error };

    let character = typeof raw.character === 'string' ? raw.character : 'none';
    if (customImage) character = 'custom';

    const theme = {
      id: typeof raw.id === 'string' && /^[\w-]{2,64}$/.test(raw.id) ? raw.id : 'usr_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      name,
      author: typeof raw.author === 'string' ? raw.author.trim().slice(0, 40) : 'User',
      category,
      builtIn: false,
      style,
      character,
      color1: hex(raw.color1, '#ff0033'),
      color2: hex(raw.color2, '#ff8800'),
      trackColor: hex(raw.trackColor, '#ffffff'),
      height: clamp(raw.height, 3, 14, 5),
      charSize: clamp(raw.charSize, 16, 64, 28),
      charOffsetY: clamp(raw.charOffsetY, -24, 24, 0),
      animated: raw.animated !== false,
      onShorts: raw.onShorts !== false,
      customImage,
      customCss: cssCheck.css,
      createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
    };
    return { ok: true, theme };
  }

  window.YTX_THEME_SEC = {
    LIMITS,
    VALID_STYLES,
    VALID_CATS,
    detectBinaryType,
    sanitizeSvg,
    validateCss,
    validateImageBytes,
    sanitizeDataUri,
    validateThemeObject
  };
})();
