const YTX = (() => {
  const DEFAULTS = {
    enabled: true,
    lang: 'auto',
    profile: 'normal',
    profiles: [],
    logo: false,
    adblock: { enabled: true, hideBanners: true, skipVideoAds: true },
    sponsor: { enabled: true, mode: 'button', categories: ['sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'preview', 'filler', 'music_offtopic'] },
    shorts: { hide: false },
    speed: { playerButton: true, remember: false, default: 1, step: 0.05, presets: [0.5, 1, 1.25, 1.5, 2, 3, 4, 8, 16], hotkeys: true },
    volume: { playerButton: true, gain: 1, max: 6, limiter: true },
    eq: { enabled: false, preset: 'flat', preamp: 0, bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], custom: [] },
    ambient: { enabled: false, mode: 'beams', intensity: 0.8, blur: 22, saturation: 1.5, spread: 1.45 },
    miniplayer: { enabled: true, size: 'medium', position: 'br' },
    quality: { enabled: false, mode: 'resolution', resolution: 720, fps: 'any' },
    capture: { playerButton: true, format: 'png', action: 'download' },
    appearance: {
      preset: 'tubora',
      accent: '#ff0033',
      buttonStyle: 'rounded',
      applyToYoutube: true,
      logoMode: 'default',
      logoCustom: ''
    },
    // Advanced subtitle customization. The defaults reproduce YouTube's own look.
    subtitles: {
      enabled: false,
      family: 'default',
      size: 100,
      weight: 400,
      color: '#ffffff',
      align: 'center',
      bgColor: '#080808',
      bgOpacity: 75,
      outlineColor: '#000000',
      outlineWidth: 0,
      shadowColor: '#000000',
      shadowBlur: 0,
      shadowOffset: 0,
      position: 0
    },
    abLoop: {
      playerButton: false
    },
    videoFilters: {
      enabled: true,
      preset: 'normal',
      brightness: 100,
      contrast: 100,
      saturation: 100,
      grayscale: 0,
      sepia: 0,
      hue: 0,
      blur: 0,
      custom: []
    },
    cinema: {
      enabled: false,
      autoOnOpen: false,
      opacity: 85,
      color: '#000000',
      playerButton: true,
      hotkey: 'Alt+X'
    },
    autoplay: {
      enabled: false,
      globalAutoplay: true,
      preventOnLoad: false,
      onlyAfterInteraction: false,
      pauseOnInactiveTab: false,
      resumeOnReturn: false,
      nextVideo: true,
      playlistAutoplay: true,
      individualAutoplay: true,
      stopAtEnd: false
    },
    smartPause: {
      enabled: false,
      onTabChange: true,
      onWindowBlur: false,
      onSystemBackground: false,
      ignorePopupPlayer: true
    },
    popupPlayer: {
      size: 'medium',
      width: 640,
      height: 360
    },
    playerControls: {
      order: ['speed', 'volume', 'equalizer', 'abLoop', 'videoFilters', 'transcript', 'ambient', 'miniplayer', 'cinema', 'popupPlayer', 'capture'],
      visible: {
        speed: true,
        volume: true,
        equalizer: false,
        abLoop: false,
        videoFilters: true,
        transcript: false,
        ambient: false,
        miniplayer: false,
        cinema: true,
        popupPlayer: true,
        capture: true
      },
      compactVisible: {
        speed: true,
        volume: true,
        equalizer: false,
        abLoop: false,
        videoFilters: true,
        transcript: false,
        ambient: false,
        miniplayer: false,
        cinema: false,
        popupPlayer: false,
        capture: true
      },
      size: 'medium',
      opacity: 100,
      presentation: 'icons_text'
    },
    videoTransform: {
      persist: false,
      rotate: 0,
      flipH: false,
      flipV: false
    },
    channelBlocker: {
      enabled: true,
      channels: []
    },
    hideElements: {
      enabled: false,
      preset: 'full',
      /* Home & Navigation */
      homeShorts: false,
      homeShelves: false,
      homeSections: false,
      homeCategories: false,
      navExtra: false,
      homeThumbnails: false,
      /* Watch Page */
      comments: false,
      videoInfo: false,
      sidebar: false,
      channelInfo: false,
      related: false,
      endScreen: false,
      infoCards: false,
      pauseOverlay: false,
      /* Live Streams */
      liveChat: false,
      livePanels: false,
      liveActions: false,
      /* Shorts */
      shortsComments: false,
      shortsInfo: false,
      shortsRecommended: false,
      shortsLike: false,
      shortsShare: false,
      shortsSave: false
    },
    dislikes: {
      enabled: true,
      showRatio: true,
      format: 'compact',
      estimateFallback: true
    },
    transcript: {
      enabled: false,
      playerButton: false,
      autoOpen: false,
      autoScroll: true,
      showTimestamps: true,
      copyTimestamps: true,
      preferAuto: false,
      preferredLang: 'auto',
      width: 380
    },
    progressBar: {
      enabled: false,
      style: 'solid',
      character: 'none',
      color1: '#ff0033',
      color2: '#ff0033',
      trackColor: '#ffffff',
      height: 5,
      charSize: 28,
      charOffsetY: 0,
      animated: true,
      onShorts: true,
      customImage: '',
      themeId: '',
      customCss: ''
    },
    playlist: {
      enabled: true,
      showOnPage: true,
      showOnWatch: true
    }
  };

  // Subtitle fonts: system stacks only (no downloads, nothing external).
  const SUBTITLE_FONTS = {
    default:  '"YouTube Noto", Roboto, "Arial Unicode Ms", Arial, Helvetica, Verdana, "PT Sans Caption", sans-serif',
    sans:     'Arial, Helvetica, sans-serif',
    humanist: '"Segoe UI", "Trebuchet MS", Tahoma, sans-serif',
    wide:     'Verdana, Geneva, sans-serif',
    serif:    'Georgia, "Times New Roman", serif',
    mono:     '"Courier New", Consolas, monospace',
    casual:   '"Comic Sans MS", "Comic Neue", cursive'
  };
  const SUBTITLE_WEIGHTS = [300, 400, 500, 600, 700, 800];

  const QUALITY_RES = [144, 240, 360, 480, 720, 1080, 1440, 2160, 4320];

  const APPEARANCE_PRESETS = {
    tubora:    { accent: '#ff0033', buttonStyle: 'rounded', logoMode: 'default' },
    cyberpunk: { accent: '#00f0ff', buttonStyle: 'square',  logoMode: 'neon' },
    ocean:     { accent: '#0ea5e9', buttonStyle: 'pill',    logoMode: 'minimal' },
    emerald:   { accent: '#10b981', buttonStyle: 'rounded', logoMode: 'tubora' },
    amber:     { accent: '#f59e0b', buttonStyle: 'glass',   logoMode: 'premium' },
    amethyst:  { accent: '#a855f7', buttonStyle: 'pill',    logoMode: 'neon' },
    mono:      { accent: '#e5e5e5', buttonStyle: 'outline', logoMode: 'minimal' }
  };

  const CATS = {
    sponsor:        { label: 'Sponsor',              short: 'sponsor',    color: '#00d400' },
    selfpromo:      { label: 'Self-promotion',       short: 'self-promo', color: '#ffff00' },
    interaction:    { label: 'Interaction reminder', short: 'reminder',   color: '#cc00ff' },
    intro:          { label: 'Intro',                short: 'intro',      color: '#00ffff' },
    outro:          { label: 'Outro / end cards',    short: 'outro',      color: '#0202ed' },
    preview:        { label: 'Preview / recap',      short: 'recap',      color: '#008fd6' },
    filler:         { label: 'Filler / tangent',     short: 'tangent',    color: '#7300ff' },
    music_offtopic: { label: 'Non-music section',    short: 'section',    color: '#ff9900' }
  };

  const langOf = (s) => (typeof YTX_I18N !== 'undefined' ? YTX_I18N.resolve(s && s.lang) : 'en');
  const t = (s, key, vars) => (typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(langOf(s), key, vars) : key);
  const catLabel = (k, lang) => (typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(lang, 'cat_' + k) : (CATS[k] && CATS[k].label) || k);
  const catShort = (k, lang) => (typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(lang, 'cat_' + k + '_s') : (CATS[k] && CATS[k].short) || '');

  /* ---------- Equalizer: 10 bands, built-in presets and user presets ---------- */
  const EQ = (() => {
    const FREQS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
    const LABELS = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
    const MIN = -12, MAX = 12;
    const mk = (id, name, group, preamp, bands) => ({ id, name, group, preamp, bands });
    const PRESETS = [
      mk('flat',        'Flat',               'music', 0,  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      /* music */
      mk('bass',        'Bass boost',         'music', -4, [6, 5, 4, 2, 0, 0, 0, 0, 0, 0]),
      mk('treble',      'Treble boost',       'music', -4, [0, 0, 0, 0, 0, 1, 2, 4, 5, 6]),
      mk('rock',        'Rock',               'music', -4, [5, 4, 3, 1, -1, -1, 1, 3, 4, 5]),
      mk('pop',         'Pop',                'music', -3, [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2]),
      mk('jazz',        'Jazz',               'music', -3, [3, 2, 1, 2, -2, -2, 0, 1, 2, 3]),
      mk('classical',   'Classical',          'music', -2, [2, 2, 1, 1, 0, 0, -1, -1, -2, -2]),
      mk('electronic',  'Electronic',         'music', -4, [5, 4, 1, 0, -2, 2, 1, 2, 4, 5]),
      mk('hiphop',      'Hip-hop',            'music', -4, [5, 5, 3, 3, 1, -1, 1, -1, 2, 3]),
      mk('metal',       'Metal',              'music', -4, [4, 4, 2, 0, -3, -2, 2, 4, 5, 4]),
      mk('acoustic',    'Acoustic',           'music', -3, [3, 3, 2, 1, 2, 2, 3, 3, 2, 1]),
      mk('dance',       'Dance',              'music', -4, [6, 5, 3, 0, 0, -2, -2, 0, 3, 3]),
      /* video */
      mk('speech',      'Speech / podcast',   'video', -3, [-6, -4, -2, 0, 2, 4, 4, 3, 0, -2]),
      mk('dialogue',    'Clear dialogue',     'video', -3, [-2, -1, 0, 0, 1, 3, 4, 3, 1, 0]),
      mk('vocal',       'Vocal boost',        'video', -3, [-3, -2, -1, 0, 2, 4, 5, 3, 1, 0]),
      mk('cinema',      'Cinema',             'video', -3, [4, 3, 1, 0, -1, 0, 1, 2, 3, 3]),
      mk('night',       'Night mode',         'video', 0,  [-6, -4, -2, 0, 1, 2, 2, 1, 0, -1]),
      mk('lecture',     'Lecture / audiobook','video', -2, [-4, -3, -1, 0, 1, 3, 3, 2, 0, -1]),
      mk('gaming',      'Gaming',             'video', -3, [3, 2, 0, -1, -1, 1, 3, 4, 3, 2]),
      mk('laptop',      'Small speakers',     'video', -3, [0, 2, 5, 5, 3, 1, 0, 0, 1, 1])
    ];

    const num = (v, d = 0) => (Number.isFinite(Number(v)) && v !== null && v !== undefined
      ? Math.min(MAX, Math.max(MIN, Math.round(Number(v) * 2) / 2)) : d);
    const bands10 = (b) => Array.from({ length: 10 }, (_, i) => num(b && b[i]));

    const find = (eq, id) => PRESETS.find((p) => p.id === id) || (eq.custom || []).find((p) => p.id === id) || null;

    function sanitize(eq) {
      eq = eq && typeof eq === 'object' ? eq : {};
      const out = { enabled: !!eq.enabled, preset: typeof eq.preset === 'string' ? eq.preset : 'flat',
        preamp: num(eq.preamp), bands: bands10(eq.bands), custom: [] };
      (Array.isArray(eq.custom) ? eq.custom : []).slice(0, 30).forEach((p) => {
        if (p && typeof p.id === 'string' && /^[\w-]{1,40}$/.test(p.id) && typeof p.name === 'string' && p.name.trim()) {
          out.custom.push({ id: p.id, name: p.name.trim().slice(0, 30), group: 'custom', preamp: num(p.preamp), bands: bands10(p.bands) });
        }
      });
      if (out.preset !== 'manual' && !find(out, out.preset)) out.preset = 'manual';
      return out;
    }

    function apply(eq, id) {
      const p = find(eq, id);
      if (!p) return false;
      eq.bands = p.bands.slice();
      eq.preamp = p.preamp;
      eq.preset = id;
      return true;
    }

    function presetLabel(p, lang) {
      if (!p) return '';
      if (p.group === 'custom') return p.name;
      return typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(lang, 'eq_p_' + p.id) : p.name;
    }

    function nameOf(eq, lang = 'en') {
      if (eq.preset === 'manual') {
        return typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(lang, 'eq_custom_unsaved') : 'Custom (unsaved)';
      }
      const p = find(eq, eq.preset);
      return p ? presetLabel(p, lang) : (typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(lang, 'eq_custom_unsaved') : 'Custom (unsaved)');
    }

    return { FREQS, LABELS, MIN, MAX, PRESETS, find, sanitize, apply, presetLabel, nameOf };
  })();

  /* ---------- Video Filters: presets and custom presets ---------- */
  const VIDEO_FILTERS = (() => {
    const BOUNDS = {
      brightness: [50, 200, 1, 100],
      contrast:   [50, 200, 1, 100],
      saturation: [0, 200, 1, 100],
      grayscale:  [0, 100, 1, 0],
      sepia:      [0, 100, 1, 0],
      hue:        [-180, 180, 1, 0],
      blur:       [0, 20, 0.5, 0]
    };
    const KEYS = Object.keys(BOUNDS);
    const mk = (id, name, vals) => Object.assign({ id, name, group: 'builtin' }, vals);
    const PRESETS = [
      mk('normal',  'Default',       { brightness: 100, contrast: 100, saturation: 100, grayscale: 0,   sepia: 0,  hue: 0,   blur: 0 }),
      mk('cinema',  'Cinema',        { brightness: 95,  contrast: 115, saturation: 110, grayscale: 0,   sepia: 5,  hue: 0,   blur: 0 }),
      mk('vivid',   'Vivid',         { brightness: 105, contrast: 115, saturation: 140, grayscale: 0,   sepia: 0,  hue: 0,   blur: 0 }),
      mk('bw',      'Black & White', { brightness: 105, contrast: 120, saturation: 100, grayscale: 100, sepia: 0,  hue: 0,   blur: 0 }),
      mk('warm',    'Warm',          { brightness: 102, contrast: 105, saturation: 110, grayscale: 0,   sepia: 25, hue: -5,  blur: 0 }),
      mk('cool',    'Cool',          { brightness: 100, contrast: 108, saturation: 105, grayscale: 0,   sepia: 0,  hue: 15,  blur: 0 }),
      mk('vintage', 'Vintage',       { brightness: 95,  contrast: 90,  saturation: 80,  grayscale: 20,  sepia: 55, hue: -10, blur: 0 }),
      mk('soft',    'Soft / Night',  { brightness: 85,  contrast: 95,  saturation: 90,  grayscale: 0,   sepia: 10, hue: 0,   blur: 0 })
    ];

    const boundVal = (k, v) => {
      const [min, max, step, def] = BOUNDS[k];
      const n = Number(v);
      if (!Number.isFinite(n) || v === null || v === undefined) return def;
      const clamped = Math.min(max, Math.max(min, n));
      return Math.round(clamped / step) * step;
    };

    const find = (vf, id) => PRESETS.find((p) => p.id === id) || ((vf && vf.custom) || []).find((p) => p.id === id) || null;

    function sanitize(vf) {
      vf = vf && typeof vf === 'object' ? vf : {};
      const out = {
        enabled: vf.enabled === true,
        preset: typeof vf.preset === 'string' ? vf.preset : 'normal',
        custom: []
      };
      KEYS.forEach((k) => { out[k] = boundVal(k, vf[k]); });
      (Array.isArray(vf.custom) ? vf.custom : []).slice(0, 30).forEach((p) => {
        if (p && typeof p.id === 'string' && /^[\w-]{1,40}$/.test(p.id) && typeof p.name === 'string' && p.name.trim()) {
          const item = { id: p.id, name: p.name.trim().slice(0, 30), group: 'custom' };
          KEYS.forEach((k) => { item[k] = boundVal(k, p[k]); });
          out.custom.push(item);
        }
      });
      if (out.preset !== 'manual' && !find(out, out.preset)) out.preset = 'manual';
      return out;
    }

    function apply(vf, id) {
      const p = find(vf, id);
      if (!p) return false;
      KEYS.forEach((k) => { vf[k] = p[k]; });
      vf.preset = id;
      return true;
    }

    function cssOf(vf) {
      if (!vf || !vf.enabled) return '';
      const parts = [];
      if (vf.brightness !== 100) parts.push(`brightness(${vf.brightness}%)`);
      if (vf.contrast !== 100) parts.push(`contrast(${vf.contrast}%)`);
      if (vf.saturation !== 100) parts.push(`saturate(${vf.saturation}%)`);
      if (vf.grayscale !== 0) parts.push(`grayscale(${vf.grayscale}%)`);
      if (vf.sepia !== 0) parts.push(`sepia(${vf.sepia}%)`);
      if (vf.hue !== 0) parts.push(`hue-rotate(${vf.hue}deg)`);
      if (vf.blur !== 0) parts.push(`blur(${vf.blur}px)`);
      return parts.join(' ');
    }

    function presetLabel(p, lang) {
      if (!p) return '';
      if (p.group === 'custom') return p.name;
      return typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(lang, 'vf_p_' + p.id) : p.name;
    }

    return { BOUNDS, KEYS, PRESETS, find, sanitize, apply, cssOf, presetLabel };
  })();

  /* ---------- Channel Blocker ---------- */
  const CHANNEL_BLOCKER = (() => {
    function parseInput(raw) {
      const s = String(raw || '').trim();
      if (!s) return null;
      const idMatch = s.match(/(?:^|\/channel\/)(UC[\w-]{22})(?:[/?#]|$)/i) || s.match(/^(UC[\w-]{22})$/);
      if (idMatch) return { id: idMatch[1], handle: '', name: idMatch[1], avatar: '', addedAt: Date.now() };
      const handleMatch = s.match(/(?:^|\/)(@[\w.-]{2,60})(?:[/?#]|$)/i) || s.match(/^(@[\w.-]{2,60})$/);
      if (handleMatch) {
        const h = handleMatch[1];
        return { id: '', handle: h, name: h, avatar: '', addedAt: Date.now() };
      }
      if (/^[\w.-]{2,60}$/.test(s) && !/\s/.test(s)) {
        return { id: '', handle: '@' + s, name: '@' + s, avatar: '', addedAt: Date.now() };
      }
      return null;
    }

    function sanitizeList(list) {
      const out = [];
      const seenId = new Set();
      const seenHandle = new Set();
      (Array.isArray(list) ? list : []).slice(0, 500).forEach((c) => {
        if (!c || typeof c !== 'object') return;
        const id = typeof c.id === 'string' && /^UC[\w-]{22}$/.test(c.id.trim()) ? c.id.trim() : '';
        const handle = typeof c.handle === 'string' && /^@[\w.-]{2,60}$/.test(c.handle.trim()) ? c.handle.trim() : '';
        if (!id && !handle) return;
        if (id && seenId.has(id)) return;
        if (!id && handle && seenHandle.has(handle.toLowerCase())) return;
        if (id) seenId.add(id);
        if (handle) seenHandle.add(handle.toLowerCase());
        const name = (typeof c.name === 'string' && c.name.trim()) ? c.name.trim().slice(0, 80) : (handle || id);
        const avatar = (typeof c.avatar === 'string' && /^https?:\/\//.test(c.avatar)) ? c.avatar.slice(0, 400) : '';
        const addedAt = Number.isFinite(c.addedAt) ? c.addedAt : Date.now();
        out.push({ id, handle, name, avatar, addedAt });
      });
      return out;
    }

    function matches(list, info) {
      if (!Array.isArray(list) || !list.length || !info) return null;
      const cid = info.id && /^UC[\w-]{22}$/.test(info.id) ? info.id : '';
      const ch = info.handle && /^@[\w.-]{2,60}$/.test(info.handle) ? info.handle.toLowerCase() : '';
      if (!cid && !ch) return null;
      if (cid) {
        const byId = list.find((c) => c.id === cid);
        if (byId) return byId;
      }
      if (ch) {
        const byHandle = list.find((c) => c.handle && c.handle.toLowerCase() === ch && (!cid || !c.id || c.id === cid));
        if (byHandle) return byHandle;
      }
      return null;
    }

    return { parseInput, sanitizeList, matches };
  })();

  /* ---------- Advanced Element Hiding Presets ---------- */
  const HIDE_ELEMENTS = (() => {
    const CATS = {
      home: ['homeShorts', 'homeShelves', 'homeSections', 'homeCategories', 'navExtra', 'homeThumbnails'],
      watch: ['comments', 'videoInfo', 'sidebar', 'channelInfo', 'related', 'endScreen', 'infoCards', 'pauseOverlay'],
      live: ['liveChat', 'livePanels', 'liveActions'],
      shorts: ['shortsComments', 'shortsInfo', 'shortsRecommended', 'shortsLike', 'shortsShare', 'shortsSave']
    };
    const ALL_KEYS = [...CATS.home, ...CATS.watch, ...CATS.live, ...CATS.shorts];
    const PRESETS = {
      full: [],
      minimal: ['homeShelves', 'homeCategories', 'sidebar', 'related', 'endScreen', 'infoCards', 'pauseOverlay'],
      focus: ['comments', 'videoInfo', 'sidebar', 'related', 'endScreen', 'infoCards', 'pauseOverlay', 'liveChat', 'livePanels'],
      distractionFree: ALL_KEYS.slice()
    };

    function applyPreset(he, id) {
      if (!Object.prototype.hasOwnProperty.call(PRESETS, id)) return false;
      const onSet = new Set(PRESETS[id]);
      ALL_KEYS.forEach((k) => { he[k] = onSet.has(k); });
      he.preset = id;
      he.enabled = id !== 'full';
      return true;
    }

    return { CATS, ALL_KEYS, PRESETS, applyPreset };
  })();

  const clone = (o) => JSON.parse(JSON.stringify(o));

  function merge(def, val) {
    if (Array.isArray(def)) return Array.isArray(val) ? clone(val) : clone(def);
    if (def && typeof def === 'object') {
      const out = {};
      for (const k in def) out[k] = merge(def[k], val && typeof val === 'object' ? val[k] : undefined);
      return out;
    }
    if (typeof def === 'number') return Number.isFinite(val) ? val : def;
    return typeof val === typeof def ? val : def;
  }

  const clampNum = (v, min, max, step) => {
    const n = Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
    return step ? Math.round(n / step) * step : n;
  };

  function normalizeCore(raw) {
    const s = merge(DEFAULTS, raw);
    if (!['auto', 'en', 'pt', 'es', 'fr', 'de', 'it', 'ru', 'ja'].includes(s.lang)) s.lang = 'auto';
    if (!['button', 'auto'].includes(s.sponsor.mode)) s.sponsor.mode = 'button';
    const validCats = Object.keys(CATS);
    s.sponsor.categories = validCats.filter((c) => s.sponsor.categories.includes(c));
    s.speed.default = Math.round(clampNum(s.speed.default, 0.1, 16) * 100) / 100;
    s.speed.step = Math.round(clampNum(s.speed.step, 0.01, 2) * 100) / 100;
    const presets = s.speed.presets
      .map((x) => Math.round(Number(x) * 100) / 100)
      .filter((x) => Number.isFinite(x) && x >= 0.1 && x <= 16);
    s.speed.presets = presets.length ? presets : clone(DEFAULTS.speed.presets);
    s.volume.max = Math.round(clampNum(s.volume.max, 2, 10) * 10) / 10;
    s.volume.gain = Math.round(clampNum(s.volume.gain, 0, s.volume.max) * 100) / 100;
    s.eq = EQ.sanitize(s.eq);

    s.ambient.intensity = Math.round(clampNum(s.ambient.intensity, 0.1, 1) * 100) / 100;
    if (!['beams', 'glow', 'cone'].includes(s.ambient.mode)) s.ambient.mode = 'beams';
    s.ambient.blur = Math.round(clampNum(s.ambient.blur, 0, 120));
    s.ambient.saturation = Math.round(clampNum(s.ambient.saturation, 0.5, 3) * 10) / 10;
    s.ambient.spread = Math.round(clampNum(s.ambient.spread, 1.05, 1.9) * 100) / 100;
    if (!['small', 'medium', 'large'].includes(s.miniplayer.size)) s.miniplayer.size = 'medium';
    if (!['br', 'bl', 'tr', 'tl'].includes(s.miniplayer.position)) s.miniplayer.position = 'br';
    if (!['auto', 'resolution', 'max', 'min'].includes(s.quality.mode)) s.quality.mode = 'resolution';
    if (!QUALITY_RES.includes(s.quality.resolution)) {
      s.quality.resolution = QUALITY_RES.reduce((a, b) => (Math.abs(b - s.quality.resolution) < Math.abs(a - s.quality.resolution) ? b : a), 720);
    }
    if (!['any', '60', '30'].includes(s.quality.fps)) s.quality.fps = 'any';
    if (!['png', 'jpeg'].includes(s.capture.format)) s.capture.format = 'png';
    if (!['download', 'clipboard', 'both'].includes(s.capture.action)) s.capture.action = 'download';
    if (!['tubora', 'cyberpunk', 'ocean', 'emerald', 'amber', 'amethyst', 'mono', 'custom'].includes(s.appearance.preset)) s.appearance.preset = 'tubora';
    if (!/^#[0-9a-fA-F]{6}$/.test(s.appearance.accent)) s.appearance.accent = '#ff0033';
    if (!['rounded', 'pill', 'square', 'glass', 'outline'].includes(s.appearance.buttonStyle)) s.appearance.buttonStyle = 'rounded';
    s.appearance.applyToYoutube = s.appearance.applyToYoutube !== false;
    if (!['default', 'premium', 'tubora', 'neon', 'minimal', 'custom'].includes(s.appearance.logoMode)) s.appearance.logoMode = 'default';
    if (typeof s.appearance.logoCustom !== 'string' || (!s.appearance.logoCustom.startsWith('data:image/') && s.appearance.logoCustom !== '')) s.appearance.logoCustom = '';
    const sb = s.subtitles;
    const hex = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : d);
    const D = DEFAULTS.subtitles;
    sb.enabled = sb.enabled === true;
    if (!Object.prototype.hasOwnProperty.call(SUBTITLE_FONTS, sb.family)) sb.family = D.family;
    sb.size = Math.round(clampNum(sb.size, 50, 300));
    sb.weight = SUBTITLE_WEIGHTS.reduce((a, b) => (Math.abs(b - sb.weight) < Math.abs(a - sb.weight) ? b : a), D.weight);
    if (!['left', 'center', 'right'].includes(sb.align)) sb.align = D.align;
    sb.color = hex(sb.color, D.color);
    sb.bgColor = hex(sb.bgColor, D.bgColor);
    sb.bgOpacity = Math.round(clampNum(sb.bgOpacity, 0, 100));
    sb.outlineColor = hex(sb.outlineColor, D.outlineColor);
    sb.outlineWidth = Math.round(clampNum(sb.outlineWidth, 0, 4) * 2) / 2;
    sb.shadowColor = hex(sb.shadowColor, D.shadowColor);
    sb.shadowBlur = Math.round(clampNum(sb.shadowBlur, 0, 12));
    sb.shadowOffset = Math.round(clampNum(sb.shadowOffset, 0, 8));
    sb.position = Math.round(clampNum(sb.position, -10, 40));
    // "Custom image" with no image would hide YouTube's logo and draw nothing in its place.
    if (s.appearance.logoMode === 'custom' && !s.appearance.logoCustom) s.appearance.logoMode = 'default';
    // The Premium logo is one setting stored in two places; keep them in agreement.
    if (s.appearance.logoMode === 'premium') s.logo = true;
    s.abLoop.playerButton = s.abLoop.playerButton !== false;
    s.videoFilters = VIDEO_FILTERS.sanitize(s.videoFilters);
    const cin = s.cinema;
    const DC = DEFAULTS.cinema;
    cin.enabled = cin.enabled === true;
    cin.autoOnOpen = cin.autoOnOpen === true;
    cin.opacity = Math.round(clampNum(cin.opacity, 10, 98));
    cin.color = hex(cin.color, DC.color);
    cin.playerButton = cin.playerButton !== false;
    cin.hotkey = (typeof cin.hotkey === 'string' && cin.hotkey.trim()) ? cin.hotkey.trim().slice(0, 30) : DC.hotkey;

    // Advanced Autoplay
    const ap = s.autoplay;
    ap.enabled = ap.enabled === true;
    ap.globalAutoplay = ap.globalAutoplay !== false;
    ap.preventOnLoad = ap.preventOnLoad === true;
    ap.onlyAfterInteraction = ap.onlyAfterInteraction === true;
    ap.pauseOnInactiveTab = ap.pauseOnInactiveTab === true;
    ap.resumeOnReturn = ap.resumeOnReturn === true;
    ap.nextVideo = ap.nextVideo !== false;
    ap.playlistAutoplay = ap.playlistAutoplay !== false;
    ap.individualAutoplay = ap.individualAutoplay !== false;
    ap.stopAtEnd = ap.stopAtEnd === true;

    // Smart Auto-Pause
    const sp = s.smartPause;
    sp.enabled = sp.enabled === true;
    sp.onTabChange = sp.onTabChange !== false;
    sp.onWindowBlur = sp.onWindowBlur === true;
    sp.onSystemBackground = sp.onSystemBackground === true;
    sp.ignorePopupPlayer = sp.ignorePopupPlayer !== false;

    // Popup Player
    const pp = s.popupPlayer;
    if (!['small', 'medium', 'large', 'custom'].includes(pp.size)) pp.size = 'medium';
    pp.width = Math.round(clampNum(pp.width, 320, 1920));
    pp.height = Math.round(clampNum(pp.height, 200, 1080));

    // Player Controls customization
    const pc = s.playerControls;
    const ALL_CTL = DEFAULTS.playerControls.order;
    const rawOrder = Array.isArray(pc.order) ? pc.order.filter((k) => ALL_CTL.includes(k)) : [];
    pc.order = [...new Set([...rawOrder, ...ALL_CTL])];
    ALL_CTL.forEach((k) => {
      pc.visible[k] = pc.visible[k] === true;
      pc.compactVisible[k] = pc.compactVisible[k] === true;
    });
    // Keep legacy playerButton flags in sync with playerControls.visible
    if (raw && raw.playerControls && raw.playerControls.visible) {
      s.speed.playerButton = pc.visible.speed;
      s.volume.playerButton = pc.visible.volume;
      s.abLoop.playerButton = pc.visible.abLoop;
      s.cinema.playerButton = pc.visible.cinema;
      s.capture.playerButton = pc.visible.capture;
      s.transcript.playerButton = pc.visible.transcript;
    } else {
      pc.visible.speed = s.speed.playerButton;
      pc.visible.volume = s.volume.playerButton;
      pc.visible.abLoop = s.abLoop.playerButton;
      pc.visible.cinema = s.cinema.playerButton;
      pc.visible.capture = s.capture.playerButton;
      pc.visible.transcript = s.transcript.playerButton;
    }
    if (!['small', 'medium', 'large'].includes(pc.size)) pc.size = 'medium';
    pc.opacity = Math.round(clampNum(pc.opacity, 30, 100));
    if (!['icons_text', 'icons_only', 'compact'].includes(pc.presentation)) pc.presentation = 'icons_text';

    // Video Transform (Rotation & Flip)
    const vt = s.videoTransform;
    vt.persist = vt.persist === true;
    if (![0, 90, 180, 270].includes(vt.rotate)) vt.rotate = 0;
    vt.flipH = vt.flipH === true;
    vt.flipV = vt.flipV === true;

    // Channel Blocker
    const cb = s.channelBlocker;
    cb.enabled = cb.enabled !== false;
    cb.channels = CHANNEL_BLOCKER.sanitizeList(cb.channels);

    // Advanced Element Hiding (preserve 2.13.x legacy booleans by auto-enabling if any was true)
    const he = s.hideElements;
    HIDE_ELEMENTS.ALL_KEYS.forEach((k) => { he[k] = he[k] === true; });
    const rawHe = raw && raw.hideElements;
    if (rawHe && typeof rawHe === 'object' && rawHe.enabled === undefined) {
      he.enabled = HIDE_ELEMENTS.ALL_KEYS.some((k) => he[k]);
    } else {
      he.enabled = he.enabled === true;
    }
    if (!['full', 'minimal', 'focus', 'distractionFree', 'custom'].includes(he.preset)) he.preset = 'custom';


    // Dislike Counter
    const dl = s.dislikes;
    dl.enabled = dl.enabled !== false;
    dl.showRatio = dl.showRatio === true;
    if (!['compact', 'exact'].includes(dl.format)) dl.format = 'compact';
    dl.estimateFallback = dl.estimateFallback !== false;

    // Transcript System
    const tr = s.transcript;
    tr.enabled = tr.enabled !== false;
    tr.playerButton = tr.playerButton !== false;
    tr.autoOpen = tr.autoOpen === true;
    tr.autoScroll = tr.autoScroll !== false;
    tr.showTimestamps = tr.showTimestamps !== false;
    tr.copyTimestamps = tr.copyTimestamps !== false;
    tr.preferAuto = tr.preferAuto === true;
    tr.preferredLang = (typeof tr.preferredLang === 'string' && tr.preferredLang.trim()) ? tr.preferredLang.trim().slice(0, 12) : 'auto';
    tr.width = Math.round(clampNum(tr.width, 260, 680));

    // Custom Progress Bar
    const pb = s.progressBar;
    const DPB = DEFAULTS.progressBar;
    pb.enabled = pb.enabled === true;
    if (!['solid', 'gradient', 'rainbow', 'neon', 'striped', 'pixel'].includes(pb.style)) pb.style = DPB.style;
    if (!['none', 'tubora', 'cat', 'rocket', 'ufo', 'ghost', 'runner', 'star', 'custom'].includes(pb.character)) pb.character = DPB.character;
    pb.color1 = hex(pb.color1, DPB.color1);
    pb.color2 = hex(pb.color2, DPB.color2);
    pb.trackColor = hex(pb.trackColor, DPB.trackColor);
    pb.height = Math.round(clampNum(pb.height, 3, 14));
    pb.charSize = Math.round(clampNum(pb.charSize, 16, 64));
    pb.charOffsetY = Math.round(clampNum(pb.charOffsetY, -24, 24));
    pb.animated = pb.animated !== false;
    pb.onShorts = pb.onShorts !== false;
    if (typeof pb.customImage !== 'string' || (!pb.customImage.startsWith('data:image/') && pb.customImage !== '')) pb.customImage = '';
    if (pb.character === 'custom' && !pb.customImage) pb.character = 'tubora';
    pb.themeId = typeof pb.themeId === 'string' ? pb.themeId.slice(0, 64) : '';
    const rawCss = typeof pb.customCss === 'string' ? pb.customCss.trim().slice(0, 131072) : '';
    const unsafeCss = /@import\b|@charset\b|expression\s*\(|javascript\s*:|vbscript\s*:|-moz-binding\s*:|behavior\s*:|<\s*\/?\s*style|<\s*script|url\s*\(\s*['"]?\s*(?:https?:|ftp:|file:|\/\/)/i.test(rawCss);
    pb.customCss = unsafeCss ? '' : rawCss;

    // Playlist Upgrade
    const pl = s.playlist;
    pl.enabled = pl.enabled !== false;
    pl.showOnPage = pl.showOnPage !== false;
    pl.showOnWatch = pl.showOnWatch !== false;

    return s;
  }

  /* ---------- Usage profiles: built-in presets + user-saved profiles ---------- */
  const PROFILES = (() => {
    const ALL_CATS = Object.keys(CATS);
    const MUSIC_CATS = ['sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'music_offtopic'];
    const BUILTIN = [
      { id: 'normal', builtIn: true, data: {} },
      { id: 'study', builtIn: true, data: {
        shorts: { hide: true },
        sponsor: { enabled: true, mode: 'auto', categories: ALL_CATS },
        speed: { remember: true, default: 1.5 },
        volume: { gain: 1.2, limiter: true },
        eq: { enabled: true, preset: 'lecture' }
      } },
      { id: 'work', builtIn: true, data: {
        shorts: { hide: true },
        sponsor: { enabled: true, mode: 'auto', categories: ALL_CATS },
        speed: { remember: true, default: 1.25 },
        volume: { gain: 1, limiter: true },
        eq: { enabled: true, preset: 'speech' }
      } },
      { id: 'gaming', builtIn: true, data: {
        shorts: { hide: false },
        sponsor: { enabled: true, mode: 'auto', categories: ALL_CATS },
        speed: { remember: false, default: 1 },
        volume: { gain: 1.3, limiter: true },
        eq: { enabled: true, preset: 'gaming' }
      } },
      { id: 'music', builtIn: true, data: {
        shorts: { hide: false },
        sponsor: { enabled: true, mode: 'auto', categories: MUSIC_CATS },
        speed: { remember: true, default: 1 },
        volume: { gain: 1.15, limiter: true },
        eq: { enabled: true, preset: 'pop' }
      } },
      { id: 'entertainment', builtIn: true, data: {
        shorts: { hide: false },
        sponsor: { enabled: true, mode: 'button', categories: ALL_CATS },
        speed: { remember: false, default: 1 },
        volume: { gain: 1.25, limiter: true },
        eq: { enabled: true, preset: 'cinema' }
      } },
      { id: 'podcast', builtIn: true, data: {
        shorts: { hide: true },
        sponsor: { enabled: true, mode: 'auto', categories: ALL_CATS },
        speed: { remember: true, default: 1.35 },
        volume: { gain: 1.4, limiter: true },
        eq: { enabled: true, preset: 'speech' }
      } },
      { id: 'night', builtIn: true, data: {
        shorts: { hide: false },
        sponsor: { enabled: true, mode: 'auto', categories: ALL_CATS },
        speed: { remember: false, default: 1 },
        volume: { gain: 0.9, limiter: true },
        eq: { enabled: true, preset: 'night' }
      } }
    ];

    function snapshot(s) {
      return {
        logo: !!s.logo,
        adblock: clone(s.adblock),
        sponsor: clone(s.sponsor),
        shorts: clone(s.shorts),
        speed: clone(s.speed),
        volume: clone(s.volume),
        eq: { enabled: !!s.eq.enabled, preset: s.eq.preset, preamp: s.eq.preamp, bands: s.eq.bands.slice() }
      };
    }

    function sanitizeData(d, eqCustom) {
      d = d && typeof d === 'object' ? d : {};
      const c = normalizeCore({
        logo: d.logo,
        adblock: d.adblock,
        sponsor: d.sponsor,
        shorts: d.shorts,
        speed: d.speed,
        volume: d.volume,
        eq: Object.assign({}, d.eq || {}, { custom: Array.isArray(eqCustom) ? eqCustom : [] })
      });
      return snapshot(c);
    }

    function sanitize(list, eqCustom) {
      const out = [];
      (Array.isArray(list) ? list : []).slice(0, 30).forEach((p) => {
        if (p && typeof p.id === 'string' && /^[\w-]{1,40}$/.test(p.id) && typeof p.name === 'string' && p.name.trim()) {
          out.push({ id: p.id, name: p.name.trim().slice(0, 30), data: sanitizeData(p.data, eqCustom) });
        }
      });
      return out;
    }

    const find = (s, id) => BUILTIN.find((p) => p.id === id) || ((s && s.profiles) || []).find((p) => p.id === id) || null;

    function label(s, id, lang = 'en') {
      if (id === 'custom') return typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(lang, 'prof_custom_modified') : 'Custom';
      const p = find(s, id);
      if (!p) return typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(lang, 'prof_custom_modified') : 'Custom';
      if (p.builtIn) return typeof YTX_I18N !== 'undefined' ? YTX_I18N.t(lang, 'prof_' + p.id) : p.id;
      return p.name;
    }

    function resolvedData(p, eqCustom) {
      const base = clone(DEFAULTS);
      const d = p.data || {};
      const out = normalizeCore({
        logo: d.logo !== undefined ? d.logo : base.logo,
        adblock: Object.assign({}, base.adblock, d.adblock || {}),
        sponsor: Object.assign({}, base.sponsor, d.sponsor || {}),
        shorts: Object.assign({}, base.shorts, d.shorts || {}),
        speed: Object.assign({}, base.speed, d.speed || {}),
        volume: Object.assign({}, base.volume, d.volume || {}),
        eq: Object.assign({}, base.eq, d.eq || {}, { custom: eqCustom || [] })
      });
      if (p.builtIn && d.eq && d.eq.preset) {
        EQ.apply(out.eq, d.eq.preset);
        out.eq.enabled = !!d.eq.enabled;
      }
      return out;
    }

    function apply(s, id) {
      const p = find(s, id);
      if (!p) return null;
      const next = resolvedData(p, s.eq.custom);
      next.enabled = true;
      next.lang = s.lang;
      next.profiles = clone(s.profiles || []);
      ['ambient', 'miniplayer', 'quality', 'capture', 'appearance', 'subtitles', 'abLoop', 'videoFilters', 'cinema', 'autoplay', 'smartPause', 'popupPlayer', 'playerControls', 'videoTransform', 'hideElements', 'channelBlocker', 'dislikes', 'transcript', 'progressBar', 'playlist'].forEach((k) => { next[k] = clone(s[k]); });
      // A profile only decides the Premium logo; theme logos (Tubora, Neon, custom...) stay as the person set them.
      if (next.logo) next.appearance.logoMode = 'premium';
      else if (next.appearance.logoMode === 'premium') next.appearance.logoMode = 'default';
      next.profile = p.id;
      return next;
    }

    return { BUILTIN, snapshot, sanitize, find, label, resolvedData, apply };
  })();

  function normalize(raw) {
    const s = normalizeCore(raw);
    s.profiles = PROFILES.sanitize(s.profiles, s.eq.custom);
    if (typeof s.profile !== 'string' || (s.profile !== 'custom' && !PROFILES.find(s, s.profile))) {
      s.profile = 'normal';
    }
    // One-time migration: the mini player became on by default in 2.6.0.
    const prev = raw && Number.isFinite(raw._v) ? raw._v : 0;
    if (prev < 3) s.miniplayer.enabled = true;
    s._v = 3;
    return s;
  }

  async function load() {
    const { settings } = await chrome.storage.local.get('settings');
    return normalize(settings);
  }
  const save = (s) => chrome.storage.local.set({ settings: s });

  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  function setPath(o, p, v) {
    const keys = p.split('.');
    const last = keys.pop();
    keys.reduce((a, k) => a[k], o)[last] = v;
  }

  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  function fmtDuration(sec) {
    sec = Math.round(sec);
    if (sec < 60) return sec + 's';
    const m = Math.floor(sec / 60);
    if (m < 60) return m + 'm ' + (sec % 60) + 's';
    return Math.floor(m / 60) + 'h ' + (m % 60) + 'm';
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [255, 0, 51];
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = 0, l = (max + min) / 2;
    if (d) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  }

  function relLuminance(r, g, b) {
    const lin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function contrastFg(r, g, b) {
    const L = relLuminance(r, g, b);
    const L_dark = 0.00478; // #0f0f0f
    const cWhite = (1 + 0.05) / (L + 0.05);
    if (cWhite >= 3.0) return '#ffffff';
    const cDark = (L + 0.05) / (L_dark + 0.05);
    return cDark >= cWhite ? '#0f0f0f' : '#ffffff';
  }

  function applyTheme(s) {
    if (typeof document === 'undefined') return;
    const a = (s && s.appearance) || DEFAULTS.appearance;
    const on = !s || s.enabled !== false;
    const el = document.documentElement;
    if (!on) {
      el.style.removeProperty('--accent');
      el.style.removeProperty('--accent-soft');
      el.style.removeProperty('--accent-border');
      el.style.removeProperty('--accent-fg');
      el.style.removeProperty('--ytx-logo-filter');
      delete el.dataset.ytxBtn;
      return;
    }
    const accent = a.accent || '#ff0033';
    const [r0, g0, b0] = hexToRgb(accent);
    const [h, sat, lum] = rgbToHsl(r0, g0, b0);
    // On a light page a very pale accent (Monochrome...) makes switches look "off" and icons vanish,
    // so the extension's own pages use a darker shade of it. YouTube keeps the exact color.
    const lightPage = typeof matchMedia === 'function' && !matchMedia('(prefers-color-scheme: dark)').matches;
    const pale = (r0 * 299 + g0 * 587 + b0 * 114) / 1000 > 170;
    const k = lightPage && pale ? 0.3 : 1;
    const [r, g, b] = [r0, g0, b0].map((x) => Math.round(x * k));
    const ui = k === 1 ? accent : `rgb(${r}, ${g}, ${b})`;
    el.style.setProperty('--accent', ui);
    el.style.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.14)`);
    el.style.setProperty('--accent-border', `rgba(${r}, ${g}, ${b}, 0.32)`);
    // Text drawn on top of the accent color (primary buttons, step numbers): dark on light accents.
    el.style.setProperty('--accent-fg', contrastFg(r, g, b));
    // The Tubora logo is red; the default accent keeps it untouched, other accents recolor it.
    if (accent.toLowerCase() === '#ff0033') el.style.removeProperty('--ytx-logo-filter');
    else el.style.setProperty('--ytx-logo-filter', sat < 12 ? `grayscale(1) brightness(${lum > 50 ? 1.4 : 0.7})` : `hue-rotate(${h}deg) saturate(${Math.max(0.7, sat / 85)})`);
    el.dataset.ytxBtn = a.buttonStyle || 'rounded';
  }

  // CSS custom properties that describe a subtitle look. Both the YouTube player (style.css) and the
  // dashboard preview (dashboard.css) read these, so the preview is the same look the player gets.
  function subtitleVars(sb) {
    const [r, g, b] = hexToRgb(sb.bgColor);
    const shadows = [];
    if (sb.outlineWidth > 0) {
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        shadows.push(`${(Math.cos(a) * sb.outlineWidth).toFixed(2)}px ${(Math.sin(a) * sb.outlineWidth).toFixed(2)}px 0 ${sb.outlineColor}`);
      }
    }
    if (sb.shadowBlur > 0 || sb.shadowOffset > 0) {
      shadows.push(`${sb.shadowOffset}px ${sb.shadowOffset}px ${sb.shadowBlur}px ${sb.shadowColor}`);
    }
    return {
      '--ytx-cap-family': SUBTITLE_FONTS[sb.family] || SUBTITLE_FONTS.default,
      '--ytx-cap-size': String(sb.size / 100),
      '--ytx-cap-weight': String(sb.weight),
      '--ytx-cap-color': sb.color,
      '--ytx-cap-bg': `rgba(${r}, ${g}, ${b}, ${sb.bgOpacity / 100})`,
      '--ytx-cap-shadow': shadows.length ? shadows.join(', ') : 'none',
      '--ytx-cap-align': sb.align,
      '--ytx-cap-up': String(sb.position / 100)
    };
  }

  return {
    DEFAULTS, CATS, EQ, VIDEO_FILTERS, CHANNEL_BLOCKER, HIDE_ELEMENTS, PROFILES, APPEARANCE_PRESETS, SUBTITLE_FONTS, SUBTITLE_WEIGHTS, subtitleVars, applyTheme, langOf, t, catLabel, catShort, hexToRgb, contrastFg,
    clone, merge, normalize, load, save, getPath, setPath, today, fmtDuration
  };
})();
