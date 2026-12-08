/* Built-in local theme catalog (8 categories + original themes) and import/export orchestrator */
(() => {
  'use strict';

  const svgUri = (inner) =>
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${inner}</svg>`);

  const CATEGORIES = [
    { id: 'all',       key: 'th_cat_all' },
    { id: 'memes',     key: 'th_cat_memes' },
    { id: 'pixel',     key: 'th_cat_pixel' },
    { id: 'games',     key: 'th_cat_games' },
    { id: 'anime',     key: 'th_cat_anime' },
    { id: 'minimal',   key: 'th_cat_minimal' },
    { id: 'gradients', key: 'th_cat_gradients' },
    { id: 'animated',  key: 'th_cat_animated' },
    { id: 'custom',    key: 'th_cat_custom' }
  ];

  // 100% original SVG sprites created for Tubora (no third-party copyrighted assets)
  const BUILTIN_THEMES = [
    {
      id: 'bi_nyan_prism',
      name: 'Prism Kitty',
      author: 'Tubora',
      category: 'memes',
      builtIn: true,
      style: 'rainbow',
      character: 'custom',
      color1: '#ff4ecd',
      color2: '#38bdf8',
      trackColor: '#ffffff',
      height: 6,
      charSize: 32,
      charOffsetY: -2,
      animated: true,
      onShorts: true,
      customImage: svgUri('<rect x="6" y="10" width="18" height="13" rx="3" fill="#f472b6"/><rect x="8" y="12" width="14" height="9" rx="2" fill="#fbcfe8"/><circle cx="11" cy="15" r="1.1" fill="#be185d"/><circle cx="16" cy="18" r="1.1" fill="#be185d"/><polygon points="18,12 20,6 23,11" fill="#94a3b8"/><polygon points="24,12 27,6 28,12" fill="#94a3b8"/><circle cx="23" cy="16" r="6" fill="#cbd5e1"/><circle cx="21" cy="15" r="1.2" fill="#0f172a"/><circle cx="25.5" cy="15" r="1.2" fill="#0f172a"/><path d="M22 18 Q23.5 19.5 25 18" stroke="#0f172a" stroke-width="1.2" fill="none"/>'),
      customCss: ''
    },
    {
      id: 'bi_stonks_arrow',
      name: 'Stonks Arrow',
      author: 'Tubora',
      category: 'memes',
      builtIn: true,
      style: 'gradient',
      character: 'custom',
      color1: '#22c55e',
      color2: '#facc15',
      trackColor: '#ffffff',
      height: 6,
      charSize: 30,
      charOffsetY: -2,
      animated: true,
      onShorts: true,
      customImage: svgUri('<path d="M4 24 L12 16 L17 20 L27 7" stroke="#22c55e" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><polygon points="28,5 20,7 26,13" fill="#facc15"/>'),
      customCss: ''
    },
    {
      id: 'bi_pixel_heart',
      name: '8-Bit Heart',
      author: 'Tubora',
      category: 'pixel',
      builtIn: true,
      style: 'pixel',
      character: 'custom',
      color1: '#ef4444',
      color2: '#f97316',
      trackColor: '#ffffff',
      height: 6,
      charSize: 28,
      charOffsetY: -1,
      animated: true,
      onShorts: true,
      customImage: svgUri('<path d="M6 10 H12 V8 H14 V10 H18 V8 H20 V10 H26 V16 H24 V20 H20 V24 H18 V26 H14 V24 H12 V20 H8 V16 H6 Z" fill="#ef4444"/><rect x="9" y="11" width="3" height="3" fill="#fca5a5"/>'),
      customCss: ''
    },
    {
      id: 'bi_pixel_alien',
      name: 'Retro Invader',
      author: 'Tubora',
      category: 'pixel',
      builtIn: true,
      style: 'pixel',
      character: 'custom',
      color1: '#22d3ee',
      color2: '#a855f7',
      trackColor: '#ffffff',
      height: 6,
      charSize: 28,
      charOffsetY: -1,
      animated: true,
      onShorts: true,
      customImage: svgUri('<rect x="8" y="8" width="4" height="4" fill="#22d3ee"/><rect x="20" y="8" width="4" height="4" fill="#22d3ee"/><rect x="6" y="12" width="20" height="8" fill="#22d3ee"/><rect x="10" y="14" width="3" height="3" fill="#0f172a"/><rect x="19" y="14" width="3" height="3" fill="#0f172a"/><rect x="8" y="20" width="4" height="4" fill="#22d3ee"/><rect x="20" y="20" width="4" height="4" fill="#22d3ee"/>'),
      customCss: ''
    },
    {
      id: 'bi_cyber_arcade',
      name: 'Cyber Arcade',
      author: 'Tubora',
      category: 'games',
      builtIn: true,
      style: 'neon',
      character: 'custom',
      color1: '#00f0ff',
      color2: '#ff007f',
      trackColor: '#ffffff',
      height: 6,
      charSize: 30,
      charOffsetY: -1,
      animated: true,
      onShorts: true,
      customImage: svgUri('<rect x="4" y="10" width="24" height="13" rx="6" fill="#1e293b" stroke="#00f0ff" stroke-width="1.5"/><path d="M10 14 V19 M7.5 16.5 H12.5" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/><circle cx="21" cy="15" r="1.6" fill="#ff007f"/><circle cx="24" cy="17.5" r="1.6" fill="#facc15"/>'),
      customCss: ''
    },
    {
      id: 'bi_mana_potion',
      name: 'Mana Elixir',
      author: 'Tubora',
      category: 'games',
      builtIn: true,
      style: 'gradient',
      character: 'custom',
      color1: '#3b82f6',
      color2: '#06b6d4',
      trackColor: '#ffffff',
      height: 6,
      charSize: 30,
      charOffsetY: -2,
      animated: true,
      onShorts: true,
      customImage: svgUri('<rect x="13" y="4" width="6" height="4" rx="1" fill="#cbd5e1"/><path d="M12 8 H20 L25 18 C26 23 22 27 16 27 C10 27 6 23 7 18 Z" fill="#1d4ed8" stroke="#93c5fd" stroke-width="1.4"/><circle cx="14" cy="19" r="2" fill="#67e8f9"/><circle cx="19" cy="16" r="1.4" fill="#67e8f9"/>'),
      customCss: ''
    },
    {
      id: 'bi_sakura_spirit',
      name: 'Sakura Drift',
      author: 'Tubora',
      category: 'anime',
      builtIn: true,
      style: 'gradient',
      character: 'custom',
      color1: '#f472b6',
      color2: '#fbcfe8',
      trackColor: '#ffffff',
      height: 5,
      charSize: 28,
      charOffsetY: -1,
      animated: true,
      onShorts: true,
      customImage: svgUri('<g fill="#f9a8d4" stroke="#ec4899" stroke-width="0.9"><ellipse cx="16" cy="8" rx="3.5" ry="6"/><ellipse cx="16" cy="24" rx="3.5" ry="6"/><ellipse cx="8" cy="16" rx="6" ry="3.5"/><ellipse cx="24" cy="16" rx="6" ry="3.5"/></g><circle cx="16" cy="16" r="3" fill="#fde047"/>'),
      customCss: ''
    },
    {
      id: 'bi_mecha_core',
      name: 'Mecha Core',
      author: 'Tubora',
      category: 'anime',
      builtIn: true,
      style: 'neon',
      character: 'custom',
      color1: '#f97316',
      color2: '#ef4444',
      trackColor: '#ffffff',
      height: 6,
      charSize: 30,
      charOffsetY: 0,
      animated: true,
      onShorts: true,
      customImage: svgUri('<polygon points="16,3 27,10 27,22 16,29 5,22 5,10" fill="#18181b" stroke="#f97316" stroke-width="1.8"/><polygon points="16,8 22,16 16,24 10,16" fill="#ef4444"/><circle cx="16" cy="16" r="2.5" fill="#fef08a"/>'),
      customCss: ''
    },
    {
      id: 'bi_pure_mono',
      name: 'Pure Minimal',
      author: 'Tubora',
      category: 'minimal',
      builtIn: true,
      style: 'solid',
      character: 'none',
      color1: '#f8fafc',
      color2: '#cbd5e1',
      trackColor: '#94a3b8',
      height: 4,
      charSize: 24,
      charOffsetY: 0,
      animated: false,
      onShorts: true,
      customImage: '',
      customCss: ''
    },
    {
      id: 'bi_tubora_red',
      name: 'Tubora Classic',
      author: 'Tubora',
      category: 'minimal',
      builtIn: true,
      style: 'solid',
      character: 'tubora',
      color1: '#ff0033',
      color2: '#ff4d6d',
      trackColor: '#ffffff',
      height: 5,
      charSize: 28,
      charOffsetY: 0,
      animated: true,
      onShorts: true,
      customImage: '',
      customCss: ''
    },
    {
      id: 'bi_sunset_blaze',
      name: 'Sunset Blaze',
      author: 'Tubora',
      category: 'gradients',
      builtIn: true,
      style: 'gradient',
      character: 'none',
      color1: '#f43f5e',
      color2: '#f59e0b',
      trackColor: '#ffffff',
      height: 6,
      charSize: 26,
      charOffsetY: 0,
      animated: false,
      onShorts: true,
      customImage: '',
      customCss: ''
    },
    {
      id: 'bi_aurora',
      name: 'Aurora Borealis',
      author: 'Tubora',
      category: 'gradients',
      builtIn: true,
      style: 'gradient',
      character: 'star',
      color1: '#10b981',
      color2: '#6366f1',
      trackColor: '#ffffff',
      height: 6,
      charSize: 28,
      charOffsetY: 0,
      animated: true,
      onShorts: true,
      customImage: '',
      customCss: ''
    },
    {
      id: 'bi_neon_pulse',
      name: 'Hyper Neon',
      author: 'Tubora',
      category: 'animated',
      builtIn: true,
      style: 'neon',
      character: 'rocket',
      color1: '#a855f7',
      color2: '#06b6d4',
      trackColor: '#ffffff',
      height: 6,
      charSize: 30,
      charOffsetY: -1,
      animated: true,
      onShorts: true,
      customImage: '',
      customCss: ''
    },
    {
      id: 'bi_candy_stripes',
      name: 'Candy Stripes',
      author: 'Tubora',
      category: 'animated',
      builtIn: true,
      style: 'striped',
      character: 'ufo',
      color1: '#ec4899',
      color2: '#fde047',
      trackColor: '#ffffff',
      height: 7,
      charSize: 30,
      charOffsetY: -1,
      animated: true,
      onShorts: true,
      customImage: '',
      customCss: ''
    }
  ];

  async function parseSingleThemeZipEntries(entries) {
    const SEC = window.YTX_THEME_SEC;
    const jsonEntry = entries.find((e) => /(?:^|\/)theme\.json$/i.test(e.name)) || entries.find((e) => /\.json$/i.test(e.name));
    if (!jsonEntry) throw new Error('zip_missing_json');

    const rawJson = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(jsonEntry.data));
    const cssEntry = entries.find((e) => /\.css$/i.test(e.name));
    if (cssEntry) {
      const cssText = new TextDecoder('utf-8', { fatal: true }).decode(cssEntry.data);
      const cssCheck = SEC.validateCss(cssText);
      if (!cssCheck.ok) throw new Error(cssCheck.error);
      rawJson.customCss = cssCheck.css;
    }
    const imgEntry = entries.find((e) => /\.(png|gif|webp|svg)$/i.test(e.name));
    if (imgEntry) {
      const imgCheck = SEC.validateImageBytes(imgEntry.data);
      if (!imgCheck.ok) throw new Error(imgCheck.error);
      rawJson.customImage = imgCheck.dataUri;
      rawJson.character = 'custom';
    }
    const res = SEC.validateThemeObject(rawJson);
    if (!res.ok) throw new Error(res.error);
    return res.theme;
  }

  async function importThemesFromFile(file) {
    const SEC = window.YTX_THEME_SEC;
    const ZIP = window.YTX_THEME_ZIP;
    if (!SEC) throw new Error('security_missing');

    const name = (file && file.name) || 'theme';
    const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);

    // 1. ZIP package (single theme OR Mega Pack of nested .zip / subfolders)
    const detectedBin = SEC.detectBinaryType(bytes);
    if (detectedBin === 'application/zip' || ext === 'zip') {
      if (bytes.length > SEC.LIMITS.zipBytes) throw new Error('zip_too_large');
      if (detectedBin !== 'application/zip') throw new Error('zip_invalid');
      const entries = await ZIP.readZip(buf, SEC.LIMITS.zipMaxFiles, SEC.LIMITS.zipBytes * 2);

      // Case A: Pack containing nested .zip theme packages
      const nestedZips = entries.filter((e) => /\.zip$/i.test(e.name) && SEC.detectBinaryType(e.data) === 'application/zip');
      if (nestedZips.length) {
        const themes = [];
        for (const nz of nestedZips) {
          const nzBuf = nz.data.buffer.slice(nz.data.byteOffset, nz.data.byteOffset + nz.data.byteLength);
          const subEntries = await ZIP.readZip(nzBuf, 15, 4 * 1024 * 1024);
          themes.push(await parseSingleThemeZipEntries(subEntries));
        }
        return themes;
      }

      // Case B: Pack containing multiple theme subfolders (e.g. themeA/theme.json, themeB/theme.json)
      const jsonEntries = entries.filter((e) => /(?:^|\/)theme\.json$/i.test(e.name));
      if (jsonEntries.length > 1) {
        const themes = [];
        for (const je of jsonEntries) {
          const dir = je.name.includes('/') ? je.name.slice(0, je.name.lastIndexOf('/') + 1) : '';
          const group = entries.filter((e) => (dir ? e.name.startsWith(dir) : !e.name.includes('/')));
          themes.push(await parseSingleThemeZipEntries(group));
        }
        return themes;
      }

      // Case C: Single theme ZIP
      return [await parseSingleThemeZipEntries(entries)];
    }

    // 2. Binary / SVG image -> wrap as a custom theme
    if (detectedBin === 'image/png' || detectedBin === 'image/gif' || detectedBin === 'image/webp' || ext === 'svg') {
      const imgCheck = SEC.validateImageBytes(bytes, ext === 'svg' ? 'image/svg+xml' : '');
      if (!imgCheck.ok) throw new Error(imgCheck.error);
      const baseName = name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Custom Sprite';
      const res = SEC.validateThemeObject({
        name: baseName,
        category: 'custom',
        style: 'gradient',
        character: 'custom',
        customImage: imgCheck.dataUri
      });
      if (!res.ok) throw new Error(res.error);
      return [res.theme];
    }

    // 3. JSON theme (single object or array of themes)
    if (ext === 'json') {
      if (bytes.length > SEC.LIMITS.textBytes) throw new Error('json_size');
      const rawJson = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (Array.isArray(rawJson)) {
        const themes = [];
        for (const item of rawJson.slice(0, 40)) {
          const res = SEC.validateThemeObject(item);
          if (!res.ok) throw new Error(res.error);
          themes.push(res.theme);
        }
        if (!themes.length) throw new Error('json_invalid');
        return themes;
      }
      const res = SEC.validateThemeObject(rawJson);
      if (!res.ok) throw new Error(res.error);
      return [res.theme];
    }

    // 4. CSS theme
    if (ext === 'css') {
      if (bytes.length > SEC.LIMITS.textBytes) throw new Error('css_size');
      const cssText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      const cssCheck = SEC.validateCss(cssText);
      if (!cssCheck.ok) throw new Error(cssCheck.error);
      const baseName = name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Custom CSS';
      const res = SEC.validateThemeObject({
        name: baseName,
        category: 'custom',
        style: 'solid',
        character: 'none',
        customCss: cssCheck.css
      });
      if (!res.ok) throw new Error(res.error);
      return [res.theme];
    }

    throw new Error('unsupported_format');
  }

  async function importThemeFromFile(file) {
    const list = await importThemesFromFile(file);
    return list[0];
  }

  function exportThemeAsZip(theme) {
    const ZIP = window.YTX_THEME_ZIP;
    const clean = Object.assign({}, theme, { builtIn: false });
    const entries = [
      { name: 'theme.json', data: JSON.stringify(clean, null, 2) }
    ];
    if (clean.customCss) {
      entries.push({ name: 'theme.css', data: clean.customCss });
    }
    return ZIP.writeZip(entries);
  }

  window.YTX_THEME_CATALOG = {
    CATEGORIES,
    BUILTIN_THEMES,
    importThemeFromFile,
    importThemesFromFile,
    exportThemeAsZip
  };
})();
