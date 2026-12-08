(() => {
  'use strict';
  const root = document.documentElement;
  const IS_POPUP_WIN = new URLSearchParams(location.search).has('ytx_popup');
  if (IS_POPUP_WIN) root.classList.add('ytx-popup-win');
  const DEF_FLAGS = { logo: false, shorts: false, ads: true };

  let S = YTX.clone(YTX.DEFAULTS);
  let curLang = YTX.langOf(S);
  let saveTimer;
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => YTX.save(S), 120); };
  const state = {
    el: null, vid: null, segs: [], done: new Set(), counted: new Set(),
    sessionSpeed: null, adActive: false, adMuted: false, adCounted: false,
    href: '', segKey: '', prof: undefined, rem: undefined
  };
  // Changes made from the player no longer match any saved profile.
  const markCustom = () => { if (S.profile !== 'custom') S.profile = 'custom'; };

  /* ---------- flags: applied synchronously from a cache to avoid flashes ---------- */
  const flagsOf = (s) => {
    const lm = (s.appearance && s.appearance.logoMode) || 'default';
    return {
      logo: s.enabled && (lm === 'premium' || (lm === 'default' && s.logo)),
      shorts: s.enabled && s.shorts.hide,
      ads: s.enabled && s.adblock.enabled && s.adblock.hideBanners
    };
  };

  function applyFlags(f) {
    root.classList.toggle('ytx-logo', !!f.logo);
    root.classList.toggle('ytx-noshorts', !!f.shorts);
    root.classList.toggle('ytx-noads', !!f.ads);
  }

  function applyAppearance() {
    const a = S.appearance || {};
    const on = S.enabled && a.applyToYoutube !== false;
    if (on && a.accent) {
      root.dataset.ytxTheme = '1';
      root.style.setProperty('--ytx-accent', a.accent);
      const [r, g, b] = YTX.hexToRgb(a.accent);
      root.style.setProperty('--ytx-accent-fg', YTX.contrastFg(r, g, b));
    } else {
      delete root.dataset.ytxTheme;
      root.style.removeProperty('--ytx-accent');
      root.style.removeProperty('--ytx-accent-fg');
    }
    root.dataset.ytxBtn = on ? (a.buttonStyle || 'rounded') : '';

    let lm = S.enabled ? (a.logoMode || 'default') : 'default';
    if (lm === 'custom' && !a.logoCustom) lm = 'default';   // nothing to draw: keep YouTube's own logo
    if (lm === 'premium') {
      root.classList.add('ytx-logo');
      delete root.dataset.ytxLogo;
      root.style.removeProperty('--ytx-logo-img');
    } else if (lm !== 'default') {
      root.classList.remove('ytx-logo');
      root.dataset.ytxLogo = lm;
      if (lm === 'custom' && a.logoCustom) root.style.setProperty('--ytx-logo-img', 'url(' + JSON.stringify(a.logoCustom) + ')');
      else root.style.removeProperty('--ytx-logo-img');
    } else {
      root.classList.toggle('ytx-logo', !!(S.enabled && S.logo));
      delete root.dataset.ytxLogo;
      root.style.removeProperty('--ytx-logo-img');
    }
  }

  /* ---------- advanced subtitle customization ----------
     The look itself is pure CSS (style.css, html.ytx-subs) driven by variables on <html>. JavaScript only
     supplies two things CSS cannot know: the player height (for the vertical position) and the font size
     YouTube itself picked for each subtitle segment (so the size setting scales YouTube's size instead of
     replacing it, and keeps following the player when it is resized). Subtitle text is never touched. */
  const subWatch = { box: null, mo: null, ro: null };

  function syncCaptionSizes(box) {
    box.querySelectorAll('.ytp-caption-segment').forEach((seg) => {
      let px = seg.style.fontSize;
      for (let e = seg.parentElement; !px && e && e !== box; e = e.parentElement) px = e.style.fontSize;
      if (px && seg.style.getPropertyValue('--ytx-fs') !== px) seg.style.setProperty('--ytx-fs', px);
    });
  }

  function syncCaptionBox() {
    const box = subWatch.box;
    if (!box || !box.isConnected) return;
    const h = box.clientHeight;
    if (h && box.style.getPropertyValue('--ytx-cap-ph') !== h + 'px') box.style.setProperty('--ytx-cap-ph', h + 'px');
  }

  function unwatchCaptions() {
    if (subWatch.mo) subWatch.mo.disconnect();
    if (subWatch.ro) subWatch.ro.disconnect();
    if (subWatch.box && subWatch.box.isConnected) subWatch.box.style.removeProperty('--ytx-cap-ph');
    subWatch.box = subWatch.mo = subWatch.ro = null;
  }

  // Called on every settings change and every tick: (re)attaches to the player's subtitle container,
  // which YouTube may rebuild when the video or the player changes.
  function watchCaptions() {
    const on = root.classList.contains('ytx-subs');
    const box = on ? (document.querySelector('#movie_player .ytp-caption-window-container') || document.querySelector('.ytp-caption-window-container')) : null;
    if (box === subWatch.box) return;
    unwatchCaptions();
    if (!box) return;
    subWatch.box = box;
    subWatch.mo = new MutationObserver(() => syncCaptionSizes(box));
    subWatch.mo.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    if (window.ResizeObserver) { subWatch.ro = new ResizeObserver(syncCaptionBox); subWatch.ro.observe(box); }
    syncCaptionBox();
    syncCaptionSizes(box);
  }

  const SUB_VAR_NAMES = Object.keys(YTX.subtitleVars(YTX.DEFAULTS.subtitles));
  function applySubtitles() {
    const sb = S.subtitles;
    const on = !!(S.enabled && sb && sb.enabled);
    root.classList.toggle('ytx-subs', on);
    if (on) {
      const v = YTX.subtitleVars(sb);
      SUB_VAR_NAMES.forEach((k) => root.style.setProperty(k, v[k]));
    } else {
      SUB_VAR_NAMES.forEach((k) => root.style.removeProperty(k));
    }
    watchCaptions();
  }

  /* ---------- video filters (CSS filter on <video> only) ---------- */
  function applyVideoFilters() {
    const css = S.enabled ? YTX.VIDEO_FILTERS.cssOf(S.videoFilters) : '';
    if (css) {
      root.classList.add('ytx-vfilter');
      root.style.setProperty('--ytx-vfilter', css);
    } else {
      root.classList.remove('ytx-vfilter');
      root.style.removeProperty('--ytx-vfilter');
    }
  }

  /* ---------- cinema mode ---------- */
  const cinema = { el: null, timer: 0, autoVid: null };
  const cinemaWanted = () => !!(S.enabled && S.cinema && S.cinema.enabled && !IS_POPUP_WIN && location.pathname === '/watch' && !document.fullscreenElement);

  function applyCinema() {
    const cin = S.cinema || YTX.DEFAULTS.cinema;
    const [r, g, b] = YTX.hexToRgb(cin.color);
    const op = clamp(cin.opacity, 10, 98) / 100;
    root.style.setProperty('--ytx-cinema-bg', `rgba(${r}, ${g}, ${b}, ${op})`);
    if (cinemaWanted()) {
      clearTimeout(cinema.timer);
      cinema.timer = 0;
      if (!cinema.el || !cinema.el.isConnected) {
        cinema.el = h('div', { id: 'ytx-cinema-backdrop', 'aria-hidden': 'true' });
        cinema.el.addEventListener('click', (e) => { e.stopPropagation(); setCinema(false); });
        document.body.appendChild(cinema.el);
      }
      root.classList.add('ytx-cinema');
      requestAnimationFrame(() => { if (cinema.el && cinemaWanted()) cinema.el.classList.add('show'); });
    } else {
      root.classList.remove('ytx-cinema');
      if (cinema.el) {
        cinema.el.classList.remove('show');
        const el = cinema.el;
        clearTimeout(cinema.timer);
        if (document.fullscreenElement) {
          el.remove();
          if (cinema.el === el) cinema.el = null;
        } else {
          cinema.timer = setTimeout(() => {
            el.remove();
            if (cinema.el === el) cinema.el = null;
          }, 230);
        }
      }
    }
  }

  function setCinema(on, silent) {
    S.cinema.enabled = !!on;
    applyCinema();
    updatePlayerUI();
    YTX.save(S);
    if (!silent) toast(YTX.t(S, on ? 'ct_cin_on' : 'ct_cin_off'));
  }

  /* ---------- advanced element hiding ---------- */
  const HIDE_CLASS_MAP = {
    homeShorts: 'ytx-hide-homeshorts',
    homeShelves: 'ytx-hide-homeshelves',
    homeSections: 'ytx-hide-homesections',
    homeCategories: 'ytx-hide-homecategories',
    navExtra: 'ytx-hide-navextra',
    homeThumbnails: 'ytx-hide-homethumbs',
    comments: 'ytx-hide-comments',
    videoInfo: 'ytx-hide-info',
    sidebar: 'ytx-hide-sidebar',
    channelInfo: 'ytx-hide-channelinfo',
    related: 'ytx-hide-related',
    endScreen: 'ytx-hide-endscreen',
    infoCards: 'ytx-hide-infocards',
    pauseOverlay: 'ytx-hide-pauseoverlay',
    liveChat: 'ytx-hide-chat',
    livePanels: 'ytx-hide-livepanels',
    liveActions: 'ytx-hide-liveactions',
    shortsComments: 'ytx-hide-shortscomments',
    shortsInfo: 'ytx-hide-shortsinfo',
    shortsRecommended: 'ytx-hide-shortsrec',
    shortsLike: 'ytx-hide-shortslike',
    shortsShare: 'ytx-hide-shortsshare',
    shortsSave: 'ytx-hide-shortssave'
  };
  function applyHideElements() {
    const he = S.hideElements || {};
    const on = !!(S.enabled && he.enabled);
    root.classList.toggle('ytx-hide-on', on);
    for (const k in HIDE_CLASS_MAP) {
      root.classList.toggle(HIDE_CLASS_MAP[k], !!(on && he[k]));
    }
  }

  /* ---------- Channel Blocker ---------- */
  const cbState = { lastScan: 0, reqSeq: 0, pending: new Map(), cleaned: true };
  const CARD_SEL = 'ytd-rich-item-renderer, ytd-video-renderer, ytd-compact-video-renderer, ytd-grid-video-renderer, ytd-playlist-video-renderer, ytd-reel-item-renderer, ytm-shorts-lockup-view-model, ytd-channel-renderer, yt-lockup-view-model';
  const blockIcon = () => svgIcon('M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM4 12c0-4.42 3.58-8 8-8 1.85 0 3.55.63 4.9 1.69L5.69 16.9A7.902 7.902 0 0 1 4 12zm8 8c-1.85 0-3.55-.63-4.9-1.69L18.31 7.1A7.902 7.902 0 0 1 20 12c0 4.42-3.58 8-8 8z');

  function resolveChannelInPage(info) {
    return new Promise((resolve) => {
      const reqId = ++cbState.reqSeq;
      const timer = setTimeout(() => { cbState.pending.delete(reqId); resolve(info); }, 350);
      cbState.pending.set(reqId, (resInfo) => {
        clearTimeout(timer);
        if (!resInfo) { resolve(info); return; }
        resolve({
          id: resInfo.id || info.id || '',
          handle: resInfo.handle || info.handle || '',
          name: resInfo.name || info.name || info.handle || info.id || '',
          avatar: resInfo.avatar || info.avatar || ''
        });
      });
      try {
        window.postMessage({ source: 'ytx-c', type: 'ch-resolve', reqId, videoId: info.videoId || '', handle: info.handle || '' }, '*');
      } catch (e) { clearTimeout(timer); cbState.pending.delete(reqId); resolve(info); }
    });
  }

  function parseHrefChannel(href) {
    if (!href) return null;
    const idM = href.match(/\/channel\/(UC[\w-]{22})(?:[/?#]|$)/);
    if (idM) return { id: idM[1], handle: '' };
    const hM = href.match(/\/(@[\w.-]{2,60})(?:[/?#]|$)/);
    if (hM) return { id: '', handle: hM[1] };
    return null;
  }

  function extractCardChannel(card) {
    if (!card) return null;
    let id = card.dataset.ytxChid || '', handle = card.dataset.ytxChhandle || '', name = '', avatar = '', videoId = '';
    const chLinks = card.querySelectorAll('ytd-channel-name a[href], #channel-name a[href], #channel-info a[href], a#main-link[href], yt-content-metadata-view-model a[href], yt-lockup-metadata-view-model a[href]');
    const allLinks = card.querySelectorAll('a[href]');
    for (const a of chLinks) {
      if (a.closest('.ytx-card-blk')) continue;
      const parsed = parseHrefChannel(a.getAttribute('href') || '');
      if (parsed) {
        if (parsed.id && !id) id = parsed.id;
        if (parsed.handle && !handle) handle = parsed.handle;
        const txt = (a.textContent || '').trim();
        if (txt && !name && txt.length < 80) name = txt;
      }
    }
    for (const a of allLinks) {
      if (a.closest('.ytx-card-blk')) continue;
      const href = a.getAttribute('href') || '';
      const parsed = parseHrefChannel(href);
      if (parsed) {
        if (parsed.id && !id) id = parsed.id;
        if (parsed.handle && !handle) handle = parsed.handle;
        const txt = (a.textContent || '').trim();
        if (txt && !name && txt.length < 80) name = txt;
      }
      if (!videoId) {
        const vm = href.match(/[?&]v=([\w-]{11})/) || href.match(/\/shorts\/([\w-]{11})/);
        if (vm) videoId = vm[1];
      }
    }
    if (!name) {
      const cn = card.querySelector('ytd-channel-name #text, #channel-name #text, .ytd-channel-name');
      if (cn) name = (cn.textContent || '').trim();
    }
    const avImg = card.querySelector('#avatar img[src], #channel-thumbnail img[src]');
    if (avImg) avatar = avImg.getAttribute('src') || '';
    if (!id && !handle && !videoId) return null;
    return { id, handle, name: name || handle || id, avatar, videoId };
  }

  function extractWatchChannel() {
    const owner = document.querySelector('#above-the-fold #owner, ytd-watch-metadata #owner, ytd-video-owner-renderer');
    if (!owner) return null;
    let id = '', handle = '', name = '', avatar = '';
    owner.querySelectorAll('a[href]').forEach((a) => {
      const p = parseHrefChannel(a.getAttribute('href') || '');
      if (p) {
        if (p.id && !id) id = p.id;
        if (p.handle && !handle) handle = p.handle;
      }
    });
    const cn = owner.querySelector('ytd-channel-name #text, #channel-name #text');
    if (cn) name = (cn.textContent || '').trim();
    const av = owner.querySelector('#avatar img[src]');
    if (av) avatar = av.getAttribute('src') || '';
    if (!id && !handle && !state.vid) return null;
    return { id, handle, name: name || handle || id, avatar, videoId: state.vid || '' };
  }

  function extractChannelPageInfo() {
    const p = parseHrefChannel(location.pathname);
    if (!p) return null;
    const titleEl = document.querySelector('ytd-c4-tabbed-header-renderer #channel-name #text, yt-page-header-renderer h1');
    const avEl = document.querySelector('ytd-c4-tabbed-header-renderer #avatar img[src], yt-page-header-renderer img[src]');
    return {
      id: p.id,
      handle: p.handle,
      name: (titleEl && titleEl.textContent.trim()) || p.handle || p.id,
      avatar: (avEl && avEl.getAttribute('src')) || ''
    };
  }

  async function toggleBlockChannel(rawInfo) {
    if (!rawInfo) return;
    const info = await resolveChannelInPage(rawInfo);
    if (!info.id && !info.handle) return;
    const list = S.channelBlocker.channels || [];
    const existing = YTX.CHANNEL_BLOCKER.matches(list, info);
    if (existing) {
      S.channelBlocker.channels = list.filter((c) => c !== existing);
      YTX.save(S);
      toast(YTX.t(S, 'ct_cb_unblocked', { name: existing.name || existing.handle || existing.id }));
    } else {
      const entry = {
        id: info.id || '',
        handle: info.handle || '',
        name: info.name || info.handle || info.id,
        avatar: info.avatar || '',
        addedAt: Date.now()
      };
      S.channelBlocker.channels = YTX.CHANNEL_BLOCKER.sanitizeList([entry, ...list]);
      YTX.save(S);
      toast(YTX.t(S, 'ct_cb_blocked', { name: entry.name }));
    }
    scanChannelBlocker(true);
    ensureChannelButtons();
    if (window.YTX_DISLIKES) YTX_DISLIKES.sync(S, true);
    if (window.YTX_TRANSCRIPT) YTX_TRANSCRIPT.sync(S, state.vid, { getVideo, toast, onStateChange: () => updatePlayerUI() });
    if (window.YTX_PROGRESS) YTX_PROGRESS.sync(S, { getVideo, isShorts, isAd });
    if (window.YTX_PLAYLIST) YTX_PLAYLIST.sync(S, { getVideo, toast }, true);
  }

  function ensureChannelButtons() {
    if (!S.enabled || !S.channelBlocker || !S.channelBlocker.enabled || IS_POPUP_WIN) {
      document.querySelectorAll('#ytx-watch-block-btn, #ytx-ch-block-btn').forEach((b) => b.remove());
      return;
    }
    const list = S.channelBlocker.channels || [];
    // Watch page button
    if (location.pathname === '/watch') {
      const owner = document.querySelector('#above-the-fold #owner, ytd-watch-metadata #owner');
      if (owner) {
        let btn = document.getElementById('ytx-watch-block-btn');
        const info = extractWatchChannel();
        const blocked = info && YTX.CHANNEL_BLOCKER.matches(list, info);
        if (!btn) {
          btn = h('button', { id: 'ytx-watch-block-btn', class: 'ytx-blk-btn', type: 'button' }, blockIcon(), h('span'));
          btn.addEventListener('click', (e) => { e.stopPropagation(); toggleBlockChannel(extractWatchChannel()); });
          owner.appendChild(btn);
        }
        btn.classList.toggle('on', !!blocked);
        btn.querySelector('span').textContent = YTX.t(S, blocked ? 'ct_cb_blocked_btn' : 'ct_cb_block_btn');
      }
    } else {
      const wb = document.getElementById('ytx-watch-block-btn');
      if (wb) wb.remove();
    }
    // Channel page button
    const chInfo = extractChannelPageInfo();
    if (chInfo) {
      const host = document.querySelector('ytd-c4-tabbed-header-renderer #buttons, yt-page-header-renderer .yt-flexible-actions-view-model-wiz__action-row, yt-page-header-renderer #page-header-actions');
      if (host) {
        let btn = document.getElementById('ytx-ch-block-btn');
        const blocked = YTX.CHANNEL_BLOCKER.matches(list, chInfo);
        if (!btn) {
          btn = h('button', { id: 'ytx-ch-block-btn', class: 'ytx-blk-btn', type: 'button' }, blockIcon(), h('span'));
          btn.addEventListener('click', (e) => { e.stopPropagation(); toggleBlockChannel(extractChannelPageInfo()); });
          host.appendChild(btn);
        }
        btn.classList.toggle('on', !!blocked);
        btn.querySelector('span').textContent = YTX.t(S, blocked ? 'ct_cb_blocked_btn' : 'ct_cb_block_btn');
      }
    } else {
      const cb = document.getElementById('ytx-ch-block-btn');
      if (cb) cb.remove();
    }
  }

  function scanChannelBlocker(force) {
    const active = !!(S.enabled && S.channelBlocker && S.channelBlocker.enabled);
    if (!active) {
      if (!cbState.cleaned) {
        document.querySelectorAll('.ytx-ch-blocked').forEach((el) => el.classList.remove('ytx-ch-blocked'));
        document.querySelectorAll('.ytx-card-blk').forEach((el) => el.remove());
        cbState.cleaned = true;
      }
      return;
    }
    const now = Date.now();
    if (!force && now - cbState.lastScan < 900) return;
    cbState.lastScan = now;
    cbState.cleaned = false;
    const list = S.channelBlocker.channels || [];
    const blkTitle = YTX.t(S, 'ct_cb_block_btn');

    const toResolve = [];
    document.querySelectorAll(CARD_SEL).forEach((card, idx) => {
      const info = extractCardChannel(card);
      if (info && !info.id && !card.dataset.ytxChres) {
        const key = String(idx) + ':' + (info.videoId || info.handle || '');
        card.dataset.ytxChkey = key;
        toResolve.push({ key, videoId: info.videoId || '', handle: info.handle || '', id: '' });
      }
      const matched = info && list.length ? YTX.CHANNEL_BLOCKER.matches(list, info) : null;
      card.classList.toggle('ytx-ch-blocked', !!matched);
      if (!matched && info && (info.id || info.handle) && !IS_POPUP_WIN) {
        let btn = card.querySelector(':scope > .ytx-card-blk');
        if (!btn) {
          card.classList.add('ytx-card-host');
          btn = h('button', { class: 'ytx-card-blk', type: 'button', title: blkTitle, 'aria-label': blkTitle }, blockIcon());
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const curInfo = extractCardChannel(card);
            if (curInfo) toggleBlockChannel(curInfo);
          });
          card.appendChild(btn);
        } else if (btn.title !== blkTitle) {
          btn.title = blkTitle;
          btn.setAttribute('aria-label', blkTitle);
        }
      }
    });
    if (toResolve.length) {
      const reqId = ++cbState.reqSeq;
      cbState.pending.set(reqId, (items) => {
        if (!Array.isArray(items)) return;
        const map = new Map(items.map((x) => [x.key, x.info]));
        let changed = false;
        document.querySelectorAll(CARD_SEL).forEach((card) => {
          const k = card.dataset.ytxChkey;
          if (!k || !map.has(k)) return;
          const res = map.get(k);
          if (res && (res.id || res.handle)) {
            card.dataset.ytxChres = '1';
            if (res.id) card.dataset.ytxChid = res.id;
            if (res.handle) card.dataset.ytxChhandle = res.handle;
            changed = true;
          }
        });
        if (changed) scanChannelBlocker(true);
      });
      try { window.postMessage({ source: 'ytx-c', type: 'ch-batch', reqId, items: toResolve.slice(0, 80) }, '*'); } catch (e) { cbState.pending.delete(reqId); }
    }
  }

  /* ---------- video rotation & flip (applied only to <video>) ---------- */
  const vTransform = { rotate: 0, flipH: false, flipV: false };
  const activeTransform = () => (S.videoTransform && S.videoTransform.persist ? S.videoTransform : vTransform);

  function applyVideoTransform() {
    if (!S.enabled) {
      root.classList.remove('ytx-vtransform');
      root.style.removeProperty('--ytx-vtransform');
      return;
    }
    const tr = activeTransform();
    const rot = tr.rotate || 0;
    const fh = !!tr.flipH;
    const fv = !!tr.flipV;
    if (!rot && !fh && !fv) {
      root.classList.remove('ytx-vtransform');
      root.style.removeProperty('--ytx-vtransform');
      return;
    }
    let sc = 1;
    if (rot === 90 || rot === 270) {
      const p = player();
      if (p) {
        const pr = p.getBoundingClientRect();
        if (pr.width > 10 && pr.height > 10) sc = Math.min(pr.width / pr.height, pr.height / pr.width);
      }
    }
    const sx = (sc * (fh ? -1 : 1)).toFixed(4);
    const sy = (sc * (fv ? -1 : 1)).toFixed(4);
    root.classList.add('ytx-vtransform');
    root.style.setProperty('--ytx-vtransform', `rotate(${rot}deg) scale(${sx}, ${sy})`);
  }

  function setVideoTransform(patch) {
    const target = S.videoTransform && S.videoTransform.persist ? S.videoTransform : vTransform;
    Object.assign(target, patch);
    if (S.videoTransform && S.videoTransform.persist) YTX.save(S);
    applyVideoTransform();
    updatePlayerUI();
  }

  /* ---------- customizable player controls styling ---------- */
  let lastCtlSig = '';
  function applyControlsStyle() {
    const pc = S.playerControls || YTX.DEFAULTS.playerControls;
    const sig = S.enabled ? `${pc.size || 'medium'}|${pc.presentation || 'icons_text'}|${pc.opacity ?? 100}` : 'off';
    if (sig !== lastCtlSig) {
      lastCtlSig = sig;
      if (S.enabled) {
        root.dataset.ytxCtlSize = pc.size || 'medium';
        root.dataset.ytxCtlPres = pc.presentation || 'icons_text';
        root.style.setProperty('--ytx-ctl-op', String(clamp(pc.opacity ?? 100, 30, 100) / 100));
      } else {
        delete root.dataset.ytxCtlSize;
        delete root.dataset.ytxCtlPres;
        root.style.removeProperty('--ytx-ctl-op');
      }
    }
    const mp = document.getElementById('movie_player');
    if (mp) {
      const compact = mp.clientWidth > 0 && mp.clientWidth < 680;
      if (mp.classList.contains('ytx-compact-bar') !== compact) mp.classList.toggle('ytx-compact-bar', compact);
    }
  }

  let cached = DEF_FLAGS;
  try { cached = Object.assign({}, DEF_FLAGS, JSON.parse(localStorage.getItem('ytx_flags'))); } catch (e) {}
  applyFlags(cached);

  function applySettings() {
    const f = flagsOf(S);
    applyFlags(f);
    try {
      localStorage.setItem('ytx_flags', JSON.stringify(f));
      localStorage.setItem('ytx_adblock', S.enabled && S.adblock.enabled ? '1' : '0');
    } catch (e) {}
    const nextLang = YTX.langOf(S);
    if (nextLang !== curLang) {
      curLang = nextLang;
      if (openKey) openPanel(openKey);
      if (skipBtn && skipBtn._seg && skipBtn.style.display === 'block') showSkip(skipBtn._seg);
    }
    syncProfileSpeed();
    applyAppearance();
    applySubtitles();
    applyVideoFilters();
    applyVideoTransform();
    applyHideElements();
    scanChannelBlocker(true);
    ensureChannelButtons();
    applyControlsStyle();
    scanChannelBlocker(false);
    ensureChannelButtons();
    applyCinema();
    applyGain();
    enforceAutoplayOnPlay(state.el || getVideo());
    reapplySpeed();
    loadSegments();
    drawMarkers();
    drawLoopMarkers();
    ensureControls();
    updatePlayerUI();
    const qsig = JSON.stringify(S.quality) + S.enabled;
    if (qsig !== qual.sig) { qual.sig = qsig; qual.done = false; qual.tries = 0; }
    ensureAmbient();
    evalMini();
    if (window.YTX_DISLIKES) YTX_DISLIKES.sync(S, true);
    if (window.YTX_TRANSCRIPT) YTX_TRANSCRIPT.sync(S, state.vid, { getVideo, toast, onStateChange: () => updatePlayerUI() });
    if (window.YTX_PROGRESS) YTX_PROGRESS.sync(S, { getVideo, isShorts, isAd });
    if (window.YTX_PLAYLIST) YTX_PLAYLIST.sync(S, { getVideo, toast });
  }

  /* ---------- helpers ---------- */
  const isShorts = () => location.pathname.startsWith('/shorts/');

  // Shorts keep several <video> elements (previous, current, next). Pick the one that is
  // most visible in the viewport instead of relying on YouTube's internal attributes.
  function shortsVideo() {
    let best = null, bestVis = 0;
    document.querySelectorAll('ytd-shorts video, ytd-reel-video-renderer video, #shorts-player video').forEach((v) => {
      const r = v.getBoundingClientRect();
      if (r.width < 50 || r.height < 50) return;
      const vis = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
      if (vis > bestVis) { bestVis = vis; best = v; }
    });
    return best || document.querySelector('video.html5-main-video') || document.querySelector('video');
  }
  const playerOf = (v) => (v ? (v.closest('.html5-video-player') || v.parentElement) : null);
  const player = () => (isShorts() ? playerOf(shortsVideo()) : document.getElementById('movie_player'));
  const getVideo = () => (isShorts()
    ? shortsVideo()
    : document.querySelector('ytd-watch-flexy video.html5-main-video') ||
      document.querySelector('#movie_player video'));
  const isAd = () => { const p = player(); return !!(p && p.classList.contains('ad-showing')); };
  const getVid = () => (location.pathname === '/watch' ? new URLSearchParams(location.search).get('v') : null);
  const fmtSpeed = (v) => (Math.round(v * 100) / 100) + '\u00d7';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function stat(o) {
    try { chrome.runtime.sendMessage(Object.assign({ type: 'stat' }, o)); } catch (e) {}
  }

  let toastEl, toastTimer;
  function toast(text) {
    const p = player() || document.body;
    if (!toastEl || !toastEl.isConnected) { toastEl = document.createElement('div'); toastEl.id = 'ytx-toast'; }
    if (toastEl.parentElement !== p) p.appendChild(toastEl);
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1100);
  }

  /* ---------- speed ---------- */
  const desiredSpeed = () => (S.speed.remember ? S.speed.default : state.sessionSpeed);

  function reapplySpeed(fallback) {
    const el = state.el || getVideo();
    let v = desiredSpeed();
    if (v == null) v = fallback;
    if (!el || v == null || !S.enabled || isAd()) return;
    if (Math.abs(el.playbackRate - v) > 0.001) { try { el.playbackRate = v; } catch (e) {} }
  }

  // When a profile is applied, the speed of the previous profile must not leak into it:
  // forget the session speed and apply the new profile's own speed (1x when it does not remember).
  function syncProfileSpeed() {
    const prevProf = state.prof, prevRem = state.rem;
    state.prof = S.profile;
    state.rem = S.speed.remember;
    if (prevProf === undefined) return;
    const el = getVideo();
    if (S.profile !== prevProf && S.profile !== 'custom') {
      state.sessionSpeed = null;
      const target = S.speed.remember ? S.speed.default : 1;
      if (el && !isAd()) { try { el.playbackRate = target; } catch (e) {} }
    } else if (prevRem && !S.speed.remember && el) {
      state.sessionSpeed = el.playbackRate;
    }
  }

  function setSpeed(v, persist) {
    v = clamp(Math.round(v * 100) / 100, 0.1, 16);
    state.sessionSpeed = v;
    if (persist && S.speed.remember) {
      markCustom();
      S.speed.default = v;
      if (persist === 'soon') saveSoon();
      else YTX.save(S);
    }
    const el = getVideo();
    if (el && !isAd()) { try { el.playbackRate = v; } catch (e) {} }
    toast(fmtSpeed(v));
    return v;
  }

  /* ---------- audio: volume amplifier + equalizer (Web Audio) ---------- */
  const audio = { ctx: null, nodes: new WeakMap(), pending: false };
  const EQ_FREQS = YTX.EQ.FREQS;

  const eqOn = () => S.enabled && S.eq.enabled;
  const eqActive = () => eqOn() && (S.eq.preamp !== 0 || S.eq.bands.some((b) => b !== 0));

  function route(n) {
    try { n.gain.disconnect(); } catch (e) {}
    try { n.comp.disconnect(); } catch (e) {}
    if (S.volume.limiter) { n.gain.connect(n.comp); n.comp.connect(audio.ctx.destination); }
    else n.gain.connect(audio.ctx.destination);
  }

  // source -> preamp -> 10 EQ filters -> boost gain -> (limiter) -> output
  function buildGraph(el) {
    const ctx = audio.ctx || (audio.ctx = new (window.AudioContext || window.webkitAudioContext)());
    const src = ctx.createMediaElementSource(el);
    const pre = ctx.createGain();
    const filters = EQ_FREQS.map((f, i) => {
      const b = ctx.createBiquadFilter();
      b.type = i === 0 ? 'lowshelf' : (i === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking');
      b.frequency.value = f;
      if (b.type === 'peaking') b.Q.value = 1.41;
      b.gain.value = 0;
      return b;
    });
    const gain = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -6; comp.knee.value = 0; comp.ratio.value = 20;
    comp.attack.value = 0.003; comp.release.value = 0.1;
    let prev = src;
    prev.connect(pre); prev = pre;
    filters.forEach((f) => { prev.connect(f); prev = f; });
    prev.connect(gain);
    const n = { src, pre, filters, gain, comp };
    audio.nodes.set(el, n);
    route(n);
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
      setTimeout(() => { if (ctx.state !== 'running') toast(YTX.t(S, 'ct_audio_click')); }, 600);
    }
    return n;
  }

  function applyGain() {
    const el = state.el || getVideo();
    if (!el) return;
    const g = S.enabled ? clamp(S.volume.gain, 0, S.volume.max) : 1;
    let n = audio.nodes.get(el);
    if (!n) {
      if (g === 1 && !eqActive()) return;
      if (!(navigator.userActivation && navigator.userActivation.hasBeenActive)) { audio.pending = true; return; }
      try { n = buildGraph(el); } catch (e) { return; }
    }
    const on = eqOn();
    n.gain.gain.value = g;
    n.pre.gain.value = on ? Math.pow(10, S.eq.preamp / 20) : 1;
    n.filters.forEach((f, i) => { f.gain.value = on ? S.eq.bands[i] : 0; });
    route(n);
  }

  const onGesture = () => {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
    if (audio.pending) { audio.pending = false; applyGain(); }
  };
  addEventListener('pointerdown', onGesture, true);
  addEventListener('keydown', onGesture, true);

  /* ---------- sponsor segments ---------- */
  async function hashPrefix(id) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id));
    return [...new Uint8Array(buf).slice(0, 2)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function loadSegments() {
    const id = state.vid;
    const key = id + '|' + (S.sponsor.enabled && S.enabled) + '|' + S.sponsor.categories.join(',');
    if (key === state.segKey) return;
    state.segKey = key;
    state.segs = [];
    clearMarkers();
    hideSkip();
    if (!id || !S.enabled || !S.sponsor.enabled || !S.sponsor.categories.length) return;
    let prefix;
    try { prefix = await hashPrefix(id); } catch (e) { return; }
    try {
      chrome.runtime.sendMessage({ type: 'segments', prefix, videoId: id, categories: S.sponsor.categories }, (res) => {
        if (chrome.runtime.lastError || state.segKey !== key) return;
        state.segs = (res && res.segments) || [];
        drawMarkers();
      });
    } catch (e) {}
  }

  const clearMarkers = () => document.querySelectorAll('.ytx-markers').forEach((n) => n.remove());

  function drawMarkers() {
    clearMarkers();
    const el = state.el, bar = document.querySelector('#movie_player .ytp-progress-bar');
    if (!bar || !el || isAd() || !isFinite(el.duration) || !el.duration || !state.segs.length || !S.enabled || !S.sponsor.enabled) return;
    const wrap = document.createElement('div');
    wrap.className = 'ytx-markers';
    for (const s of state.segs) {
      const d = document.createElement('div');
      const cat = YTX.CATS[s.category] || {};
      d.style.left = (s.start / el.duration * 100) + '%';
      d.style.width = ((s.end - s.start) / el.duration * 100) + '%';
      d.style.background = cat.color || '#00d400';
      wrap.appendChild(d);
    }
    bar.appendChild(wrap);
  }

  let skipBtn;
  function hideSkip() { if (skipBtn) skipBtn.style.display = 'none'; }
  function showSkip(seg) {
    const p = player();
    if (!p) return;
    if (!skipBtn || !skipBtn.isConnected) {
      skipBtn = document.createElement('button');
      skipBtn.id = 'ytx-skip';
      skipBtn.type = 'button';
      skipBtn.addEventListener('click', (e) => { e.stopPropagation(); if (skipBtn._seg) doSkip(skipBtn._seg); });
      p.appendChild(skipBtn);
    }
    skipBtn._seg = seg;
    const cat = YTX.catShort(seg.category, YTX.langOf(S)) || YTX.t(S, 'ct_segment');
    skipBtn.textContent = YTX.t(S, 'ct_skip_btn', { cat });
    skipBtn.style.display = 'block';
  }

  function doSkip(seg) {
    const el = state.el;
    if (!el) return;
    const saved = Math.max(0, seg.end - el.currentTime);
    el.currentTime = seg.end;
    hideSkip();
    const cat = YTX.catShort(seg.category, YTX.langOf(S)) || YTX.t(S, 'ct_segment');
    toast(YTX.t(S, 'ct_skipped', { cat }));
    if (!state.counted.has(seg.uuid)) { state.counted.add(seg.uuid); stat({ segments: 1, seconds: saved }); }
  }

  function currentSeg() {
    const el = state.el;
    if (!el || !state.segs.length) return null;
    const t = el.currentTime;
    return state.segs.find((s) => t >= s.start - 0.1 && t < s.end - 0.25) || null;
  }

  /* ---------- Loop A-B ---------- */
  const loop = { active: false, a: null, b: null, err: '', shortEl: null };

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '--:--';
    const whole = Math.floor(sec);
    const tenths = Math.round((sec - whole) * 10);
    const s = whole + (tenths >= 10 ? 1 : 0);
    const d = tenths >= 10 ? 0 : tenths;
    const hh = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    const base = hh ? `${hh}:${pad(mm)}:${pad(ss)}` : `${mm}:${pad(ss)}`;
    return d ? `${base}.${d}` : base;
  }

  const clearLoopMarkers = () => document.querySelectorAll('.ytx-loop-markers').forEach((n) => n.remove());

  function drawLoopMarkers() {
    clearLoopMarkers();
    if (!S.enabled || isShorts() || isAd()) return;
    if (loop.a === null && loop.b === null) return;
    const el = state.el, bar = document.querySelector('#movie_player .ytp-progress-bar');
    if (!bar || !el || !isFinite(el.duration) || !el.duration) return;
    const dur = el.duration;
    const wrap = document.createElement('div');
    wrap.className = 'ytx-loop-markers';
    if (loop.a !== null && loop.b !== null && loop.b > loop.a) {
      const rng = document.createElement('div');
      rng.className = 'ytx-loop-range';
      rng.style.left = clamp(loop.a / dur * 100, 0, 100) + '%';
      rng.style.width = clamp((loop.b - loop.a) / dur * 100, 0, 100) + '%';
      wrap.appendChild(rng);
    }
    if (loop.a !== null) {
      const pinA = document.createElement('div');
      pinA.className = 'ytx-loop-pin';
      pinA.dataset.lbl = 'A';
      pinA.style.left = clamp(loop.a / dur * 100, 0, 100) + '%';
      wrap.appendChild(pinA);
    }
    if (loop.b !== null) {
      const pinB = document.createElement('div');
      pinB.className = 'ytx-loop-pin';
      pinB.dataset.lbl = 'B';
      pinB.style.left = clamp(loop.b / dur * 100, 0, 100) + '%';
      wrap.appendChild(pinB);
    }
    bar.appendChild(wrap);
  }

  function resetLoop() {
    loop.active = false;
    loop.a = null;
    loop.b = null;
    loop.err = '';
    clearLoopMarkers();
    updatePlayerUI();
  }

  function setLoopA(t) {
    const el = getVideo();
    if (!el) return;
    let val = Number.isFinite(t) ? t : el.currentTime;
    val = Math.max(0, Math.round(val * 10) / 10);
    if (isFinite(el.duration) && el.duration > 0) val = Math.min(val, Math.round(el.duration * 10) / 10);
    if (loop.b !== null && val >= loop.b - 0.1) {
      loop.err = YTX.t(S, 'ct_loop_err_ab');
      toast(loop.err);
      updatePlayerUI();
      return;
    }
    loop.err = '';
    loop.a = val;
    if (loop.b !== null && loop.b > loop.a) loop.active = true;
    drawLoopMarkers();
    updatePlayerUI();
  }

  function setLoopB(t) {
    const el = getVideo();
    if (!el) return;
    let val = Number.isFinite(t) ? t : el.currentTime;
    val = Math.max(0, Math.round(val * 10) / 10);
    if (isFinite(el.duration) && el.duration > 0) val = Math.min(val, Math.round(el.duration * 10) / 10);
    if (loop.a !== null && val <= loop.a + 0.1) {
      loop.err = YTX.t(S, 'ct_loop_err_ba');
      toast(loop.err);
      updatePlayerUI();
      return;
    }
    loop.err = '';
    loop.b = val;
    if (loop.a !== null && loop.b > loop.a) loop.active = true;
    drawLoopMarkers();
    updatePlayerUI();
  }

  function toggleLoop() {
    if (loop.a === null || loop.b === null || loop.b <= loop.a) {
      loop.err = YTX.t(S, 'ct_loop_err_need');
      toast(loop.err);
      updatePlayerUI();
      return;
    }
    loop.err = '';
    loop.active = !loop.active;
    if (loop.active) {
      const el = getVideo();
      if (el && (el.currentTime >= loop.b || el.currentTime < loop.a)) el.currentTime = loop.a;
    }
    drawLoopMarkers();
    updatePlayerUI();
  }

  function checkLoop(el) {
    if (!el || !S.enabled || !loop.active || loop.a === null || loop.b === null || loop.b <= loop.a || isAd()) return;
    if (el.currentTime >= loop.b) {
      el.currentTime = loop.a;
      if (el.paused) el.play().catch(() => {});
    }
  }

  function onTime() {
    checkLoop(state.el);
    if (window.YTX_TRANSCRIPT) YTX_TRANSCRIPT.syncTime(state.el);
    if (!S.enabled || !S.sponsor.enabled || isAd()) { hideSkip(); return; }
    const seg = currentSeg();
    if (!seg) { hideSkip(); return; }
    if (S.sponsor.mode === 'auto' && !state.done.has(seg.uuid)) {
      state.done.add(seg.uuid);
      doSkip(seg);
    } else {
      showSkip(seg);
    }
  }

  /* ---------- video ads (fallback on top of the response stripping) ---------- */
  function adCheck() {
    const el = getVideo();
    if (!S.enabled || !S.adblock.enabled || !S.adblock.skipVideoAds) {
      if (state.adActive) {
        state.adActive = false;
        if (el) {
          el.muted = state.adMuted;
          if (!S.enabled) { try { el.playbackRate = 1; } catch (e) {} }
          else reapplySpeed(1);
        }
      }
      return;
    }
    if (isAd()) {
      document.querySelectorAll('.ytp-skip-ad-button, .ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-ad-overlay-close-button')
        .forEach((b) => b.click());
      if (!el) return;
      if (!state.adActive) { state.adActive = true; state.adMuted = el.muted; state.adCounted = false; }
      el.muted = true;
      if (isFinite(el.duration) && el.duration > 0) {
        try { el.playbackRate = 16; } catch (e) {}
        if (el.currentTime < el.duration - 0.3) el.currentTime = el.duration - 0.1;
      }
      if (!state.adCounted) { state.adCounted = true; stat({ ads: 1 }); }
    } else if (state.adActive) {
      state.adActive = false;
      if (el) { el.muted = state.adMuted; }
      reapplySpeed(1);
    }
  }

  /* ---------- binding / navigation ---------- */
  /* ---------- Advanced Autoplay & Smart Auto-Pause (centralized) ---------- */
  const apState = { userStarted: false, pausedByVis: false, lastVid: null, popupOpen: false, autonavForcedOff: false };

  function refreshPopupOpen() {
    if (IS_POPUP_WIN) { apState.popupOpen = true; return Promise.resolve(true); }
    return new Promise((res) => {
      try {
        chrome.runtime.sendMessage({ type: 'getPopupState' }, (r) => {
          apState.popupOpen = !!(r && r.open);
          res(apState.popupOpen);
        });
      } catch (e) { res(false); }
    });
  }

  function syncYouTubeAutonav() {
    if (!S.enabled || !S.autoplay || !S.autoplay.enabled || location.pathname !== '/watch') return;
    const isList = new URLSearchParams(location.search).has('list');
    const ap = S.autoplay;
    const allowNext = ap.globalAutoplay && ap.nextVideo && !ap.stopAtEnd && (isList ? ap.playlistAutoplay : ap.individualAutoplay);
    const btn = document.querySelector('#movie_player .ytp-autonav-toggle-button');
    if (btn) {
      const checked = btn.getAttribute('aria-checked') === 'true';
      if (!allowNext && checked) { btn.click(); apState.autonavForcedOff = true; }
      else if (allowNext && !checked && apState.autonavForcedOff) { btn.click(); apState.autonavForcedOff = false; }
    }
  }

  function enforceAutoplayOnPlay(el) {
    if (!el || !S.enabled || !S.autoplay || !S.autoplay.enabled || isAd() || IS_POPUP_WIN) return;
    if (location.pathname !== '/watch') return;
    const ap = S.autoplay;
    const isList = new URLSearchParams(location.search).has('list');
    const shouldBlock = !ap.globalAutoplay || ap.preventOnLoad || (ap.onlyAfterInteraction && !apState.userStarted) ||
      (isList ? !ap.playlistAutoplay : !ap.individualAutoplay);
    if (shouldBlock && !apState.userStarted) {
      el.pause();
    }
  }

  function shouldAutoPauseForTab() {
    if (!S.enabled) return false;
    const ap = S.autoplay && S.autoplay.enabled && S.autoplay.pauseOnInactiveTab;
    const sp = S.smartPause && S.smartPause.enabled && (S.smartPause.onTabChange || S.smartPause.onSystemBackground);
    return !!(ap || sp);
  }

  function tryResumeAutoPaused() {
    if (!apState.pausedByVis) return;
    apState.pausedByVis = false;
    const el = getVideo();
    if (el && S.enabled && S.autoplay && S.autoplay.enabled && S.autoplay.resumeOnReturn && el.paused && !isAd()) {
      el.play().catch(() => {});
    }
  }

  document.addEventListener('visibilitychange', async () => {
    const el = getVideo();
    if (!el || !S.enabled || isAd() || IS_POPUP_WIN) return;
    if (document.hidden) {
      if (!shouldAutoPauseForTab()) return;
      if (!S.smartPause || S.smartPause.ignorePopupPlayer !== false) {
        const open = await refreshPopupOpen();
        if (open || !document.hidden) return;
      }
      const cur = getVideo();
      if (cur && !cur.paused && !isAd()) {
        cur.pause();
        apState.pausedByVis = true;
      }
    } else {
      tryResumeAutoPaused();
    }
  });

  addEventListener('blur', async () => {
    const el = getVideo();
    if (!el || !S.enabled || isAd() || IS_POPUP_WIN || document.hidden) return;
    if (!S.smartPause || !S.smartPause.enabled || !S.smartPause.onWindowBlur) return;
    if (S.smartPause.ignorePopupPlayer) {
      const open = await refreshPopupOpen();
      if (open || document.hidden) return;
    }
    const cur = getVideo();
    if (cur && !cur.paused && !isAd()) {
      cur.pause();
      apState.pausedByVis = true;
    }
  });

  addEventListener('focus', () => {
    if (!document.hidden) tryResumeAutoPaused();
  });

  document.addEventListener('freeze', () => {
    const el = getVideo();
    if (!el || !S.enabled || isAd() || IS_POPUP_WIN) return;
    if (S.smartPause && S.smartPause.enabled && S.smartPause.onSystemBackground && !el.paused) {
      el.pause();
      apState.pausedByVis = true;
    }
  });

  document.addEventListener('pointerdown', (e) => {
    const mp = document.getElementById('movie_player');
    if (mp && mp.contains(e.target) && !e.target.closest('.ytx-panel, .ytx-btn')) {
      apState.userStarted = true;
    }
  }, true);

  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (e.code === 'Space' || e.key === 'k' || e.key === 'K') apState.userStarted = true;
  }, true);

  function bind() {
    const el = getVideo();
    if (!el || el === state.el) return;
    state.el = el;
    el.addEventListener('loadedmetadata', () => { reapplySpeed(); setTimeout(reapplySpeed, 400); drawMarkers(); drawLoopMarkers(); });
    el.addEventListener('durationchange', () => { drawMarkers(); drawLoopMarkers(); });
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('ended', () => {
      if (!S.enabled || isAd()) return;
      if (loop.active && loop.a !== null && loop.b !== null && loop.b > loop.a) {
        el.currentTime = loop.a;
        el.play().catch(() => {});
        return;
      }
      if (S.autoplay && S.autoplay.enabled) {
        const isList = new URLSearchParams(location.search).has('list');
        const allowNext = S.autoplay.globalAutoplay && S.autoplay.nextVideo && !S.autoplay.stopAtEnd && (isList ? S.autoplay.playlistAutoplay : S.autoplay.individualAutoplay);
        if (!allowNext) {
          const cancel = document.querySelector('.ytp-autonav-endscreen-upnext-cancel-button');
          if (cancel) cancel.click();
        }
      }
    });
    el.addEventListener('ratechange', updatePlayerUI);
    ['seeked', 'loadeddata', 'pause', 'play'].forEach((ev) => el.addEventListener(ev, () => { amb.dirty = true; mini.dirty = true; }));
    el.addEventListener('play', () => enforceAutoplayOnPlay(el));
    reapplySpeed();
    applyGain();
  }

  function onNav() {
    state.href = location.href;
    const id = getVid();
    if (id !== state.vid) {
      state.vid = id;
      state.done = new Set();
      state.counted = new Set();
      state.segKey = '';
      resetLoop();
      apState.userStarted = false;
      apState.pausedByVis = false;
      if (!S.videoTransform || !S.videoTransform.persist) {
        vTransform.rotate = 0; vTransform.flipH = false; vTransform.flipV = false;
      }
      applyVideoTransform();
      loadSegments();
    }
    scanChannelBlocker(true);
    ensureChannelButtons();
    if (window.YTX_PLAYLIST) YTX_PLAYLIST.sync(S, { getVideo, toast }, true);
    if (id && id !== cinema.autoVid) {
      cinema.autoVid = id;
      if (S.enabled && S.cinema && S.cinema.autoOnOpen && !S.cinema.enabled) {
        S.cinema.enabled = true;
        applyCinema();
        updatePlayerUI();
        YTX.save(S);
      }
    } else if (!id) {
      cinema.autoVid = null;
      applyCinema();
    }
  }

  function tick() {
    bind();
    if (location.href !== state.href) onNav();
    adCheck();
    if (document.hidden) return;
    ensureControls();
    ensureAmbient();
    watchCaptions();
    evalMini();
    updateMini();
    applyQuality();
    syncYouTubeAutonav();
    applyControlsStyle();
    if (state.segs.length && !document.querySelector('.ytx-markers')) drawMarkers();
    if ((loop.a !== null || loop.b !== null) && !isShorts() && !document.querySelector('.ytx-loop-markers')) drawLoopMarkers();
    if (window.YTX_DISLIKES) YTX_DISLIKES.sync(S, false);
    if (window.YTX_TRANSCRIPT) YTX_TRANSCRIPT.sync(S, getVid(), { getVideo, toast, onStateChange: () => updatePlayerUI() });
    if (window.YTX_PROGRESS) YTX_PROGRESS.sync(S, { getVideo, isShorts, isAd });
    if (window.YTX_PLAYLIST) YTX_PLAYLIST.sync(S, { getVideo, toast });
  }

  /* ---------- in-player controls: speed and volume boost ---------- */
  const SPEED_STEPS = [0.01, 0.05, 0.1, 0.25, 0.5];
  const VOL_PRESETS = [100, 150, 200, 300, 400, 600];
  const isVis = (k, fallback) => {
    const pc = S.playerControls && S.playerControls.visible;
    return pc && k in pc ? !!pc[k] : !!fallback;
  };
  const CTRL = {
    speed:        { id: 'ytx-speed-btn',  titleKey: 'ct_sp_title',   on: () => isVis('speed', S.speed.playerButton) },
    volume:       { id: 'ytx-vol-btn',    titleKey: 'ct_vo_title',   on: () => isVis('volume', S.volume.playerButton) },
    equalizer:    { id: 'ytx-eq-btn',     titleKey: 'nav_equalizer', on: () => isVis('equalizer', false) },
    abLoop:       { id: 'ytx-loop-btn',   titleKey: 'ct_loop_title', on: () => isVis('abLoop', S.abLoop && S.abLoop.playerButton) },
    videoFilters: { id: 'ytx-vf-btn',     titleKey: 'vf_title',      on: () => isVis('videoFilters', false) },
    transcript:   { id: 'ytx-tr-btn',     titleKey: 'tr_title',      on: () => isVis('transcript', S.transcript && S.transcript.playerButton) && !!(S.transcript && S.transcript.enabled) && !isShorts() && !IS_POPUP_WIN },
    ambient:      { id: 'ytx-amb-btn',    titleKey: 'amb_title',     on: () => isVis('ambient', false) && !isShorts() && !IS_POPUP_WIN },
    miniplayer:   { id: 'ytx-mini-btn',   titleKey: 'mini_title',    on: () => isVis('miniplayer', false) && !isShorts() && !IS_POPUP_WIN },
    cinema:       { id: 'ytx-cinema-btn', titleKey: 'ct_cin_title',  on: () => isVis('cinema', S.cinema && S.cinema.playerButton) && !isShorts() && !IS_POPUP_WIN },
    popupPlayer:  { id: 'ytx-pop-btn',    titleKey: 'pp_title',      on: () => isVis('popupPlayer', true) && !isShorts() },
    capture:      { id: 'ytx-cap-btn',    titleKey: 'ct_cap_title',  on: () => isVis('capture', S.capture.playerButton) }
  };
  const ALL_ORDER = ['speed', 'volume', 'equalizer', 'abLoop', 'videoFilters', 'transcript', 'ambient', 'miniplayer', 'cinema', 'popupPlayer', 'capture'];
  const getOrder = () => (S.playerControls && Array.isArray(S.playerControls.order) ? S.playerControls.order : ALL_ORDER);
  const ui = { speed: {}, volume: {}, equalizer: {}, abLoop: {}, videoFilters: {}, transcript: {}, ambient: {}, miniplayer: {}, cinema: {}, popupPlayer: {}, capture: {} };

  // Keep the buttons first in the container in the user's configured order.
  function orderIn(parent) {
    let ref = parent.firstElementChild;
    const cv = (S.playerControls && S.playerControls.compactVisible) || {};
    getOrder().forEach((k) => {
      const b = ui[k].btn;
      if (!b || b.parentElement !== parent) return;
      b.classList.toggle('ytx-compact-hide', cv[k] === false);
      if (b === ref) ref = ref.nextElementSibling;
      else parent.insertBefore(b, ref);
    });
  }
  let openKey = null;

  // Trusted Types is enforced on YouTube, so build the DOM with createElement only.
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    if (props) {
      for (const k in props) {
        if (k === 'text') e.textContent = props[k];
        else if (k === 'class') e.className = props[k];
        else e.setAttribute(k, props[k]);
      }
    }
    kids.forEach((k) => { if (k) e.appendChild(k); });
    return e;
  }

  function svgIcon(d) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('fill', 'currentColor');
    p.setAttribute('d', d);
    svg.appendChild(p);
    return svg;
  }
  const speakerIcon = () => svgIcon('M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z');
  const cameraIcon = () => svgIcon('M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z');
  const loopIcon = () => svgIcon('M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z');
  const cinemaIcon = () => svgIcon('M19 4H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H5V6h14v12zm-2-9H7v6h10V9z');
  const eqIcon = () => svgIcon('M10 20h4V4h-4v16zm-6 0h4v-8H4v8zM16 9v11h4V9h-4z');
  const vfIcon = () => svgIcon('M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z');
  const ambIcon = () => svgIcon('M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0-5v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41');
  const miniIcon = () => svgIcon('M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z');
  const popIcon = () => svgIcon('M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z');
  const transcriptIcon = () => svgIcon('M4 5h16v2H4V5zm0 4h16v2H4V9zm0 4h10v2H4v-2zm0 4h12v2H4v-2z');

  const curRate = () => { const el = getVideo(); return el ? el.playbackRate : 1; };
  const rateText = () => fmtSpeed(curRate());
  const gainText = () => Math.round(S.volume.gain * 100) + '%';

  function updatePlayerUI() {
    const sp = ui.speed, vo = ui.volume;
    if (!isAd()) {
      const v = Math.round(curRate() * 100) / 100;
      if (sp.label) sp.label.textContent = fmtSpeed(v);
      if (openKey === 'speed' && sp.panel && sp.panel.isConnected) {
        sp.val.textContent = fmtSpeed(v);
        if (document.activeElement !== sp.num) sp.num.value = v;
        sp.range.value = clamp(v, 0.1, 4);
        sp.chips.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === v));
      }
    }
    const g = Math.round(S.volume.gain * 100);
    if (vo.label) vo.label.textContent = g + '%';
    if (openKey === 'volume' && vo.panel && vo.panel.isConnected) {
      vo.val.textContent = g + '%';
      if (document.activeElement !== vo.num) vo.num.value = g;
      vo.range.value = g;
      vo.chips.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === g));
      vo.limiter.checked = !!S.volume.limiter;
    }
    const lp = ui.abLoop;
    if (lp.btn) lp.btn.classList.toggle('ytx-on', !!(loop.active && loop.a !== null && loop.b !== null));
    if (lp.label) lp.label.textContent = (loop.active && loop.a !== null && loop.b !== null) ? 'A→B' : 'A-B';
    if (openKey === 'abLoop' && lp.panel && lp.panel.isConnected) {
      lp.timeA.textContent = fmtTime(loop.a);
      lp.timeB.textContent = fmtTime(loop.b);
      if (loop.a !== null && loop.b !== null && loop.b > loop.a) {
        const dur = Math.round((loop.b - loop.a) * 10) / 10;
        lp.val.textContent = `${fmtTime(loop.a)} → ${fmtTime(loop.b)} (${dur}s)`;
      } else {
        lp.val.textContent = `${fmtTime(loop.a)} → ${fmtTime(loop.b)}`;
      }
      lp.toggle.textContent = YTX.t(S, loop.active ? 'ct_loop_disable' : 'ct_loop_enable');
      lp.toggle.classList.toggle('on', !!loop.active);
      lp.toggle.disabled = !(loop.a !== null && loop.b !== null && loop.b > loop.a);
      lp.err.textContent = loop.err || '';
    }
    const cn = ui.cinema;
    if (cn.btn) cn.btn.classList.toggle('ytx-on', !!(S.enabled && S.cinema && S.cinema.enabled));
    if (ui.ambient.btn) ui.ambient.btn.classList.toggle('ytx-on', !!(S.enabled && S.ambient && S.ambient.enabled));
    if (ui.miniplayer.btn) ui.miniplayer.btn.classList.toggle('ytx-on', !!(S.enabled && S.miniplayer && S.miniplayer.enabled));
    if (ui.equalizer.btn) ui.equalizer.btn.classList.toggle('ytx-on', !!(S.enabled && S.eq && S.eq.enabled));
    if (ui.videoFilters.btn) {
      const tr = activeTransform();
      const trOn = !!(tr.rotate || tr.flipH || tr.flipV);
      ui.videoFilters.btn.classList.toggle('ytx-on', !!(S.enabled && ((S.videoFilters && S.videoFilters.enabled) || trOn)));
    }
    if (ui.popupPlayer.btn) ui.popupPlayer.btn.classList.toggle('ytx-on', IS_POPUP_WIN);
    if (ui.transcript && ui.transcript.btn) ui.transcript.btn.classList.toggle('ytx-on', !!(window.YTX_TRANSCRIPT && YTX_TRANSCRIPT.isOpen()));
  }

  function setGainPct(pct, persist = true) {
    const g = clamp(Math.round(pct) / 100, 0, S.volume.max);
    markCustom();
    S.volume.gain = g;
    applyGain();
    if (persist === 'soon') saveSoon();
    else YTX.save(S);
    toast(YTX.t(S, 'ct_vol_toast', { pct: Math.round(g * 100) }));
    updatePlayerUI();
  }

  function closePanel() {
    const k = openKey;
    openKey = null;
    if (!k) return;
    const u = ui[k];
    if (u.panel) u.panel.remove();
    u.panel = null;
    if (u.btn) u.btn.setAttribute('aria-expanded', 'false');
  }

  function positionPanel(key) {
    const u = ui[key];
    if (!u.btn || !u.panel) return;
    if (isShorts()) {
      // The panel lives inside the floating Shorts box: open it below the buttons, aligned left.
      u.panel.style.left = '0px';
      u.panel.style.right = 'auto';
      u.panel.style.top = 'calc(100% + 8px)';
      u.panel.style.bottom = 'auto';
      const rr = u.panel.getBoundingClientRect();
      if (rr.right > innerWidth - 8) {
        u.panel.style.left = Math.max(-rr.left + 8, innerWidth - 8 - rr.right) + 'px';
      }
      return;
    }
    const p = player();
    if (!p) return;
    const pr = p.getBoundingClientRect(), br = u.btn.getBoundingClientRect();
    u.panel.style.right = Math.max(8, pr.right - br.right - 6) + 'px';
    u.panel.style.bottom = Math.max(8, pr.bottom - br.top + 10) + 'px';
    u.panel.style.top = 'auto';
  }

  function buildSpeedPanel() {
    const u = ui.speed;
    const spTitle = YTX.t(S, 'ct_sp_title');
    u.val = h('b', { class: 'ytx-val' });
    u.num = h('input', { type: 'number', min: '0.1', max: '16', step: '0.01', 'aria-label': spTitle });
    const minus = h('button', { type: 'button', text: '\u2212', 'aria-label': YTX.t(S, 'ct_sp_slower') });
    const plus = h('button', { type: 'button', text: '+', 'aria-label': YTX.t(S, 'ct_sp_faster') });
    u.range = h('input', { type: 'range', min: '0.1', max: '4', step: '0.01', 'aria-label': YTX.t(S, 'ct_sp_slider') });
    u.chips = h('div', { class: 'ytx-chips' });
    const stepSel = h('select', { 'aria-label': YTX.t(S, 'ct_sp_step').trim() });
    const steps = SPEED_STEPS.includes(S.speed.step) ? SPEED_STEPS : [...SPEED_STEPS, S.speed.step].sort((a, b) => a - b);
    steps.forEach((s) => stepSel.appendChild(h('option', { value: String(s), text: String(s) })));
    stepSel.value = String(S.speed.step);
    const reset = h('button', { type: 'button', text: YTX.t(S, 'ct_sp_reset') });

    S.speed.presets.forEach((v) => {
      const b = h('button', { type: 'button', text: v + '\u00d7' });
      b.dataset.v = String(v);
      b.addEventListener('click', () => { setSpeed(v, true); updatePlayerUI(); });
      u.chips.appendChild(b);
    });
    minus.addEventListener('click', () => { setSpeed(curRate() - S.speed.step, true); updatePlayerUI(); });
    plus.addEventListener('click', () => { setSpeed(curRate() + S.speed.step, true); updatePlayerUI(); });
    reset.addEventListener('click', () => { setSpeed(1, true); updatePlayerUI(); });
    u.num.addEventListener('change', () => { const n = Number(u.num.value); if (n > 0) setSpeed(n, true); updatePlayerUI(); });
    u.range.addEventListener('input', () => { setSpeed(Number(u.range.value), 'soon'); updatePlayerUI(); });
    stepSel.addEventListener('change', () => { S.speed.step = Number(stepSel.value); YTX.save(S); });

    return h('div', { id: 'ytx-speed-panel', class: 'ytx-panel', role: 'dialog', 'aria-label': spTitle },
      h('div', { class: 'ytx-hd' }, h('span', { text: spTitle }), u.val),
      h('div', { class: 'ytx-row' }, minus, u.num, plus),
      u.range, u.chips,
      h('div', { class: 'ytx-ft' }, h('label', null, h('span', { text: YTX.t(S, 'ct_sp_step') }), stepSel), reset));
  }

  function buildVolumePanel() {
    const u = ui.volume;
    const voTitle = YTX.t(S, 'ct_vo_title');
    const maxPct = Math.round(S.volume.max * 100);
    u.val = h('b', { class: 'ytx-val' });
    u.num = h('input', { type: 'number', min: '0', max: String(maxPct), step: '5', 'aria-label': YTX.t(S, 'ct_vo_pct') });
    const minus = h('button', { type: 'button', text: '\u2212', 'aria-label': YTX.t(S, 'ct_vo_lower') });
    const plus = h('button', { type: 'button', text: '+', 'aria-label': YTX.t(S, 'ct_vo_raise') });
    u.range = h('input', { type: 'range', min: '0', max: String(maxPct), step: '5', 'aria-label': YTX.t(S, 'ct_vo_slider') });
    u.chips = h('div', { class: 'ytx-chips' });
    u.limiter = h('input', { type: 'checkbox' });
    const reset = h('button', { type: 'button', text: YTX.t(S, 'ct_vo_reset') });

    VOL_PRESETS.filter((p) => p <= maxPct).forEach((p) => {
      const b = h('button', { type: 'button', text: p + '%' });
      b.dataset.v = String(p);
      b.addEventListener('click', () => setGainPct(p));
      u.chips.appendChild(b);
    });
    const pct = () => Math.round(S.volume.gain * 100);
    minus.addEventListener('click', () => setGainPct(pct() - 10));
    plus.addEventListener('click', () => setGainPct(pct() + 10));
    reset.addEventListener('click', () => setGainPct(100));
    u.num.addEventListener('change', () => { const n = Number(u.num.value); if (n >= 0) setGainPct(n); });
    u.range.addEventListener('input', () => setGainPct(Number(u.range.value), 'soon'));
    u.limiter.addEventListener('change', () => { markCustom(); S.volume.limiter = u.limiter.checked; applyGain(); YTX.save(S); });

    return h('div', { id: 'ytx-vol-panel', class: 'ytx-panel', role: 'dialog', 'aria-label': voTitle },
      h('div', { class: 'ytx-hd' }, h('span', { text: voTitle }), u.val),
      h('div', { class: 'ytx-row' }, minus, u.num, plus),
      u.range, u.chips,
      h('div', { class: 'ytx-ft' }, h('label', null, u.limiter, h('span', { text: YTX.t(S, 'ct_vo_limiter') })), reset),
      h('small', { text: YTX.t(S, 'ct_vo_warn') }));
  }

  function buildLoopPanel() {
    const u = ui.abLoop;
    const lpTitle = YTX.t(S, 'ct_loop_title');
    u.val = h('small');
    u.timeA = h('b', { text: fmtTime(loop.a) });
    u.timeB = h('b', { text: fmtTime(loop.b) });
    const btnA = h('button', { type: 'button', text: YTX.t(S, 'ct_loop_set_a') });
    const btnB = h('button', { type: 'button', text: YTX.t(S, 'ct_loop_set_b') });
    u.toggle = h('button', { type: 'button', text: YTX.t(S, 'ct_loop_enable') });
    const clearBtn = h('button', { type: 'button', text: YTX.t(S, 'ct_loop_clear') });
    u.err = h('div', { class: 'ytx-loop-err' });

    btnA.addEventListener('click', () => setLoopA());
    btnB.addEventListener('click', () => setLoopB());
    u.toggle.addEventListener('click', () => toggleLoop());
    clearBtn.addEventListener('click', () => clearLoop());

    const boxA = h('div', { class: 'ytx-loop-box' },
      h('div', { class: 'ytx-loop-box-hd' }, h('span', { text: YTX.t(S, 'ct_loop_pt_a') }), u.timeA),
      btnA);
    const boxB = h('div', { class: 'ytx-loop-box' },
      h('div', { class: 'ytx-loop-box-hd' }, h('span', { text: YTX.t(S, 'ct_loop_pt_b') }), u.timeB),
      btnB);

    return h('div', { id: 'ytx-loop-panel', class: 'ytx-panel', role: 'dialog', 'aria-label': lpTitle },
      h('div', { class: 'ytx-hd' }, h('span', { text: lpTitle }), u.val),
      h('div', { class: 'ytx-loop-grid' }, boxA, boxB),
      h('div', { class: 'ytx-loop-actions' }, u.toggle, clearBtn),
      u.err);
  }

  function buildEqPanel() {
    const title = YTX.t(S, 'nav_equalizer');
    const enChk = h('input', { type: 'checkbox' });
    enChk.checked = !!S.eq.enabled;
    enChk.addEventListener('change', () => {
      S.eq.enabled = enChk.checked;
      markCustom();
      applyGain();
      updatePlayerUI();
      YTX.save(S);
    });
    const sel = h('select', { 'aria-label': title });
    [...YTX.EQ.PRESETS, ...(S.eq.custom || [])].forEach((p) => {
      sel.appendChild(h('option', { value: p.id, text: YTX.EQ.presetLabel(p, curLang) }));
    });
    if (S.eq.preset === 'manual') sel.insertBefore(h('option', { value: 'manual', text: YTX.t(S, 'eq_custom_unsaved') }), sel.firstChild);
    sel.value = S.eq.preset;
    sel.addEventListener('change', () => {
      if (sel.value === 'manual') return;
      YTX.EQ.apply(S.eq, sel.value);
      if (sel.value !== 'flat') { S.eq.enabled = true; enChk.checked = true; }
      markCustom();
      applyGain();
      updatePlayerUI();
      YTX.save(S);
    });
    return h('div', { id: 'ytx-eq-panel', class: 'ytx-panel', role: 'dialog', 'aria-label': title },
      h('div', { class: 'ytx-hd' }, h('span', { text: title }), h('label', null, enChk, h('span', { text: ' ' + YTX.t(S, 'master_active') }))),
      sel);
  }

  function buildVfPanel() {
    const title = YTX.t(S, 'vf_title');
    const vf = S.videoFilters;
    const enChk = h('input', { type: 'checkbox' });
    enChk.checked = !!vf.enabled;
    enChk.addEventListener('change', () => {
      S.videoFilters.enabled = enChk.checked;
      applyVideoFilters();
      updatePlayerUI();
      YTX.save(S);
    });
    const chips = h('div', { class: 'ytx-chips' });
    [...YTX.VIDEO_FILTERS.PRESETS, ...(vf.custom || [])].forEach((p) => {
      const b = h('button', { type: 'button', class: vf.preset === p.id ? 'on' : '', text: YTX.VIDEO_FILTERS.presetLabel(p, curLang) });
      b.addEventListener('click', () => {
        YTX.VIDEO_FILTERS.apply(S.videoFilters, p.id);
        if (p.id !== 'normal') { S.videoFilters.enabled = true; enChk.checked = true; }
        applyVideoFilters();
        updatePlayerUI();
        YTX.save(S);
        chips.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      });
      chips.appendChild(b);
    });
    const tr = activeTransform();
    const mkRot = (deg) => {
      const b = h('button', { type: 'button', class: tr.rotate === deg ? 'on' : '', text: deg + '°' });
      b.addEventListener('click', () => { setVideoTransform({ rotate: deg }); openPanel('videoFilters'); });
      return b;
    };
    const fhBtn = h('button', { type: 'button', class: tr.flipH ? 'on' : '', text: YTX.t(S, 'vt_fliph_s') });
    fhBtn.addEventListener('click', () => { setVideoTransform({ flipH: !activeTransform().flipH }); openPanel('videoFilters'); });
    const fvBtn = h('button', { type: 'button', class: tr.flipV ? 'on' : '', text: YTX.t(S, 'vt_flipv_s') });
    fvBtn.addEventListener('click', () => { setVideoTransform({ flipV: !activeTransform().flipV }); openPanel('videoFilters'); });
    const rstBtn = h('button', { type: 'button', text: YTX.t(S, 'ct_sp_reset') });
    rstBtn.addEventListener('click', () => { setVideoTransform({ rotate: 0, flipH: false, flipV: false }); openPanel('videoFilters'); });

    return h('div', { id: 'ytx-vf-panel', class: 'ytx-panel', role: 'dialog', 'aria-label': title },
      h('div', { class: 'ytx-hd' }, h('span', { text: title }), h('label', null, enChk, h('span', { text: ' ' + YTX.t(S, 'master_active') }))),
      chips,
      h('small', { text: YTX.t(S, 'vt_title') }),
      h('div', { class: 'ytx-tr-row' }, mkRot(0), mkRot(90), mkRot(180), mkRot(270)),
      h('div', { class: 'ytx-tr-row' }, fhBtn, fvBtn, rstBtn));
  }

  function openPanel(key) {
    const p = isShorts() ? sh.box : player();
    if (!p) return;
    closePanel();
    const panel = key === 'speed' ? buildSpeedPanel()
      : (key === 'volume' ? buildVolumePanel()
      : (key === 'equalizer' ? buildEqPanel()
      : (key === 'videoFilters' ? buildVfPanel()
      : buildLoopPanel())));
    ['click', 'dblclick', 'mousedown', 'pointerdown', 'touchstart', 'keydown', 'keyup', 'wheel', 'contextmenu']
      .forEach((ev) => panel.addEventListener(ev, (e) => e.stopPropagation()));
    ui[key].panel = panel;
    openKey = key;
    p.appendChild(panel);
    ui[key].btn.setAttribute('aria-expanded', 'true');
    positionPanel(key);
    updatePlayerUI();
  }

  function createButton(key, watch) {
    const c = CTRL[key], u = ui[key];
    const title = YTX.t(S, c.titleKey);
    const isAction = ['capture', 'cinema', 'ambient', 'miniplayer', 'popupPlayer', 'transcript'].includes(key);
    const lblText = key === 'speed' ? rateText()
      : (key === 'volume' ? gainText()
      : (key === 'abLoop' ? 'A-B'
      : (key === 'equalizer' ? 'EQ'
      : (key === 'videoFilters' ? 'FX' : ''))));
    u.label = isAction ? null : h('span', { text: lblText });
    const props = { id: c.id, class: (watch ? 'ytp-button ytx-btn' : 'ytx-btn') + (isAction ? ' ytx-btn-icon' : ''), type: 'button', title, 'aria-label': title };
    if (!isAction) { props['aria-haspopup'] = 'dialog'; props['aria-expanded'] = 'false'; }
    const icoMap = {
      volume: speakerIcon, capture: cameraIcon, abLoop: loopIcon, cinema: cinemaIcon,
      equalizer: eqIcon, videoFilters: vfIcon, transcript: transcriptIcon, ambient: ambIcon, miniplayer: miniIcon, popupPlayer: popIcon
    };
    const ico = icoMap[key] ? icoMap[key]() : null;
    u.btn = h('button', props, ico, u.label);
    u.btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (key === 'capture') { captureFrame(); return; }
      if (key === 'cinema') { setCinema(!S.cinema.enabled); return; }
      if (key === 'transcript') { if (window.YTX_TRANSCRIPT) YTX_TRANSCRIPT.toggle(); return; }
      if (key === 'ambient') { S.ambient.enabled = !S.ambient.enabled; ensureAmbient(); updatePlayerUI(); YTX.save(S); return; }
      if (key === 'miniplayer') { S.miniplayer.enabled = !S.miniplayer.enabled; evalMini(); updatePlayerUI(); YTX.save(S); return; }
      if (key === 'popupPlayer') {
        if (IS_POPUP_WIN) { try { chrome.runtime.sendMessage({ type: 'closePopupPlayer' }); } catch (err) {} return; }
        const el = getVideo();
        const vid = state.vid;
        if (!vid) return;
        const time = el ? Math.floor(el.currentTime) : 0;
        if (el && !el.paused) el.pause();
        try { chrome.runtime.sendMessage({ type: 'openPopupPlayer', videoId: vid, time }); } catch (err) {}
        return;
      }
      if (openKey === key) closePanel(); else openPanel(key);
    });
    ['dblclick', 'mousedown', 'pointerdown', 'touchstart'].forEach((ev) => u.btn.addEventListener(ev, (e) => e.stopPropagation()));
    return u.btn;
  }

  /* ---------- Shorts: floating controls ----------
     Shorts do not use the classic player bar, so the buttons live in a small floating box that
     follows the active Short and sits just left of YouTube's own top-right buttons. */
  const sh = { box: null, v: null, p: null, maxW: 260, dy: 10, raf: 0, hoverUntil: 0 };

  function removeShortsOverlay() {
    if (!sh.box) return;
    if (openKey) closePanel();
    getOrder().forEach((k) => { if (ui[k]) { ui[k].btn = null; ui[k].label = null; } });
    sh.box.remove();
    sh.box = sh.v = sh.p = null;
  }

  // Find YouTube's own buttons in the top-right part of the Short and return the leftmost one.
  function findShortsAnchor(p) {
    const r = p.getBoundingClientRect();
    const scope = (sh.v && sh.v.closest('ytd-reel-video-renderer')) || document;
    let best = null;
    scope.querySelectorAll('button, yt-icon-button, [role="button"]').forEach((b) => {
      if (sh.box && sh.box.contains(b)) return;
      const br = b.getBoundingClientRect();
      if (br.width < 8 || br.height < 8) return;
      if (br.top < r.top - 4 || br.top > r.top + 90) return;
      if (br.left < r.left + r.width * 0.4 || br.right > r.right + 4) return;
      if (!best || br.left < best.left) best = { left: br.left, top: br.top, height: br.height };
    });
    return best;
  }

  function shortsFrame() {
    sh.raf = 0;
    if (!sh.box || !sh.p || !sh.p.isConnected || !isShorts()) return;
    const r = sh.p.getBoundingClientRect();
    sh.box.style.top = Math.max(8, Math.round(r.top + sh.dy)) + 'px';
    sh.box.style.left = Math.max(8, Math.round(r.left + 10)) + 'px';
    sh.box.style.right = 'auto';
    sh.box.style.maxWidth = Math.max(120, Math.round(sh.maxW)) + 'px';
    const vis = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    const inView = vis >= r.height * 0.5;
    const hovered = typeof sh.box.matches === 'function' && sh.box.matches(':hover');
    sh.box.classList.toggle('show', inView && !!(openKey || hovered || Date.now() < sh.hoverUntil));
    if (openKey) positionPanel(openKey);
    sh.raf = requestAnimationFrame(shortsFrame);
  }

  function ensureShortsControls() {
    const want = S.enabled && (CTRL.speed.on() || CTRL.volume.on() || CTRL.equalizer.on() || CTRL.abLoop.on() || CTRL.videoFilters.on() || CTRL.capture.on());
    const v = want ? shortsVideo() : null;
    const p = playerOf(v);
    if (!v || !p) { removeShortsOverlay(); return; }
    if (v !== sh.v) {
      sh.hoverUntil = Date.now() + 2000;
      if (loop.shortEl && loop.shortEl !== v) resetLoop();
      loop.shortEl = v;
    }
    sh.v = v; sh.p = p;
    if (!sh.box || !sh.box.isConnected) {
      sh.box = h('div', { id: 'ytx-shorts-ctl' });
      document.body.appendChild(sh.box);
    }
    for (const key of getOrder()) {
      const c = CTRL[key], u = ui[key];
      let el = document.getElementById(c.id);
      if (!c.on()) {
        if (el) el.remove();
        if (openKey === key) closePanel();
        u.btn = u.label = null;
        continue;
      }
      if (!el || el.parentElement !== sh.box) {
        if (el) el.remove();
        sh.box.appendChild(createButton(key, false));
      } else {
        const title = YTX.t(S, c.titleKey);
        el.title = title;
        el.setAttribute('aria-label', title);
      }
    }
    orderIn(sh.box);
    const a = findShortsAnchor(p), r = p.getBoundingClientRect();
    const reserveRight = a ? Math.max(130, r.right - a.left + 16) : 135;
    sh.maxW = Math.max(120, r.width - reserveRight - 10);
    sh.dy = a ? Math.max(8, a.top + (a.height - 30) / 2 - r.top) : 10;
    if (!sh.raf) sh.raf = requestAnimationFrame(shortsFrame);
  }

  document.addEventListener('mousemove', (e) => {
    if (!sh.p) return;
    const r = sh.p.getBoundingClientRect();
    const inPlayer = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    const inBox = sh.box && sh.box.contains(e.target);
    if (inPlayer || inBox) sh.hoverUntil = Date.now() + 2000;
    else sh.hoverUntil = 0;
  }, { passive: true });
  document.addEventListener('mouseleave', () => { sh.hoverUntil = 0; });

  function ensureControls() {
    if (isShorts()) { ensureShortsControls(); return; }
    removeShortsOverlay();
    const bar = S.enabled ? document.querySelector('#movie_player .ytp-right-controls') : null;
    for (const key of getOrder()) {
      const c = CTRL[key], u = ui[key];
      let el = document.getElementById(c.id);
      if (!bar || !c.on()) {
        if (el) el.remove();
        if (openKey === key) closePanel();
        u.btn = u.label = null;
        continue;
      }
      if (!el || el.parentElement !== bar) {
        if (el) el.remove();
        bar.appendChild(createButton(key, true));
      } else {
        const title = YTX.t(S, c.titleKey);
        el.title = title;
        el.setAttribute('aria-label', title);
      }
    }
    if (!bar) return;
    orderIn(bar);
    if (openKey) positionPanel(openKey);
  }

  document.addEventListener('pointerdown', (e) => {
    if (!openKey) return;
    const u = ui[openKey];
    if ((u.panel && u.panel.contains(e.target)) || (u.btn && u.btn.contains(e.target))) return;
    closePanel();
  }, true);
  addEventListener('resize', () => { if (openKey) positionPanel(openKey); applyVideoTransform(); applyControlsStyle(); });

  /* ---------- screenshot ---------- */
  function frameName(v, ext) {
    const title = (document.title || 'YouTube').replace(/^\(\d+\)\s*/, '').replace(/\s*-\s*YouTube$/, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'YouTube';
    const t = Math.max(0, Math.floor(v.currentTime || 0));
    const pad = (n) => String(n).padStart(2, '0');
    const hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = t % 60;
    return 'Tubora - ' + title + ' - ' + (hh ? hh + '-' : '') + pad(mm) + '-' + pad(ss) + '.' + ext;
  }

  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  const canvasBlob = (c, mime, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('empty'))), mime, q));

  async function captureFrame() {
    const v = getVideo();
    if (!v || !v.videoWidth || !v.videoHeight) { toast(YTX.t(S, 'ct_cap_fail')); return; }
    try {
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const jpeg = S.capture.format === 'jpeg';
      const blob = await canvasBlob(c, jpeg ? 'image/jpeg' : 'image/png', 0.95);
      const act = S.capture.action;
      let saved = false, copied = false;
      if (act !== 'download') {
        try {
          const png = jpeg ? await canvasBlob(c, 'image/png') : blob;
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
          copied = true;
        } catch (e) {}
      }
      if (act === 'download' || act === 'both' || (act === 'clipboard' && !copied)) {
        downloadBlob(blob, frameName(v, jpeg ? 'jpg' : 'png'));
        saved = true;
      }
      toast(YTX.t(S, saved && copied ? 'ct_cap_both' : (copied ? 'ct_cap_copied' : 'ct_cap_saved')));
    } catch (e) {
      toast(YTX.t(S, 'ct_cap_fail'));
    }
  }

  /* ---------- ambient light: edge pixels of the frame spread outwards as beams ---------- */
  const amb = { wrap: null, cv: null, g: null, src: null, sg: null, raf: 0, last: 0, dirty: true, visible: true, geo: '' };

  const ambWanted = () => S.enabled && S.ambient.enabled && !IS_POPUP_WIN && location.pathname === '/watch' && !document.fullscreenElement && !mini.on;

  function ambRemove() {
    if (amb.raf) { cancelAnimationFrame(amb.raf); amb.raf = 0; }
    if (amb.wrap) amb.wrap.remove();
    amb.wrap = amb.cv = amb.g = amb.src = amb.sg = null;
    amb.geo = '';
    root.classList.remove('ytx-ambient');
  }

  // Sharp mode (little or no blur) works at a higher resolution and keeps every beam a solid colour.
  const ambCrisp = () => S.ambient.blur < 6;

  function ambDraw(v) {
    const crisp = ambCrisp();
    const W = crisp ? 480 : 96, hh = Math.max(24, Math.round(W * v.videoHeight / v.videoWidth));
    const s = S.ambient.spread, FW = Math.round(W * s), FH = Math.round(hh * s);
    if (amb.src.width !== W || amb.src.height !== hh) { amb.src.width = W; amb.src.height = hh; }
    if (amb.cv.width !== FW || amb.cv.height !== FH) { amb.cv.width = FW; amb.cv.height = FH; }
    amb.sg.drawImage(v, 0, 0, W, hh);
    const g = amb.g, mx = (FW - W) / 2, my = (FH - hh) / 2, e = 1;
    g.clearRect(0, 0, FW, FH);
    g.imageSmoothingEnabled = true;
    if (S.ambient.mode === 'glow') { g.drawImage(amb.src, 0, 0, FW, FH); return; }
    if (S.ambient.mode === 'cone') {
      g.drawImage(amb.src, 0, 0, W, hh, mx, my, W, hh);
      g.imageSmoothingEnabled = !crisp;
      const strips = 60, fan = 0.28;
      for (let i = 0; i < strips; i++) {
        const t = i / strips, sh = hh / strips, sy = t * hh;
        const dy = (t - 0.5) * hh * fan;
        const dh = Math.max(1.5, sh * (1 + fan * 0.6));
        // left fine dispersed beam
        g.save();
        g.beginPath();
        g.moveTo(mx, my + sy); g.lineTo(0, my + sy + dy); g.lineTo(0, my + sy + dy + dh); g.lineTo(mx, my + sy + sh);
        g.closePath(); g.clip();
        g.drawImage(amb.src, 0, sy, e, sh, 0, my + sy + Math.min(0, dy), mx, Math.abs(dy) + dh);
        g.restore();
        // right fine dispersed beam
        g.save();
        g.beginPath();
        g.moveTo(mx + W, my + sy); g.lineTo(FW, my + sy + dy); g.lineTo(FW, my + sy + dy + dh); g.lineTo(mx + W, my + sy + sh);
        g.closePath(); g.clip();
        g.drawImage(amb.src, W - e, sy, e, sh, mx + W, my + sy + Math.min(0, dy), mx, Math.abs(dy) + dh);
        g.restore();
      }
      g.drawImage(amb.src, 0, 0, W, e, mx, 0, W, my);
      g.drawImage(amb.src, 0, hh - e, W, e, mx, my + hh, W, my);
      return;
    }
    g.drawImage(amb.src, 0, 0, W, hh, mx, my, W, hh);                 // centre (hidden behind the player)
    g.imageSmoothingEnabled = !crisp;                                 // crisp: no interpolation, so each beam is one solid colour
    g.drawImage(amb.src, 0, 0, e, hh, 0, my, mx, hh);                 // left edge -> beams to the left
    g.drawImage(amb.src, W - e, 0, e, hh, mx + W, my, mx, hh);        // right edge
    g.drawImage(amb.src, 0, 0, W, e, mx, 0, W, my);                   // top edge
    g.drawImage(amb.src, 0, hh - e, W, e, mx, my + hh, W, my);        // bottom edge
    g.drawImage(amb.src, 0, 0, e, e, 0, 0, mx, my);                   // corners
    g.drawImage(amb.src, W - e, 0, e, e, mx + W, 0, mx, my);
    g.drawImage(amb.src, 0, hh - e, e, e, 0, my + hh, mx, my);
    g.drawImage(amb.src, W - e, hh - e, e, e, mx + W, my + hh, mx, my);
  }

  function ambLoop(ts) {
    amb.raf = 0;
    if (!amb.wrap || !ambWanted()) return;
    amb.raf = requestAnimationFrame(ambLoop);
    if (document.hidden || !amb.visible || ts - amb.last < 66) return;   // about 15 fps, only while on screen
    const v = state.el || getVideo();
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    if (v.paused && !amb.dirty) return;
    amb.last = ts;
    amb.dirty = false;
    try { ambDraw(v); } catch (e) {}
  }

  function playerHost() {
    const mp = document.getElementById('movie_player');
    if (mp) {
      const theater = mp.closest('#full-bleed-container, #player-full-bleed-container');
      if (theater && theater.getBoundingClientRect().height > 50) return theater;
      const p = mp.closest('#player-container-outer, #player');
      if (p && p.getBoundingClientRect().height > 50) return p;
    }
    return document.getElementById('player-container-outer') || document.getElementById('player');
  }

  function ensureAmbient() {
    if (!ambWanted()) { if (amb.wrap || root.classList.contains('ytx-ambient')) ambRemove(); return; }
    const host = playerHost();
    const v = getVideo();
    if (!host || !v) return;
    if (!amb.wrap || amb.wrap.parentElement !== host) {
      if (amb.wrap) amb.wrap.remove();
      amb.cv = document.createElement('canvas');
      amb.g = amb.cv.getContext('2d');
      amb.src = document.createElement('canvas');
      amb.sg = amb.src.getContext('2d');
      amb.wrap = h('div', { id: 'ytx-ambient', 'aria-hidden': 'true' }, amb.cv);
      host.insertBefore(amb.wrap, host.firstChild);
      amb.dirty = true;
    }
    root.classList.add('ytx-ambient');
    const hr = host.getBoundingClientRect(), vr = v.getBoundingClientRect();
    amb.visible = hr.bottom > 0 && hr.top < innerHeight;
    const s = S.ambient.spread;
    const st = amb.wrap.style;
    const geo = [vr.left - hr.left, vr.top - hr.top, vr.width, vr.height, s, S.ambient.mode, S.ambient.blur, S.ambient.intensity, S.ambient.saturation, ambCrisp() ? 1 : 0].map((x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x)).join('|');
    if (geo !== amb.geo) {
      amb.geo = geo;
      st.left = Math.round(vr.left - hr.left) + 'px';
      st.top = Math.round(vr.top - hr.top) + 'px';
      st.width = Math.round(vr.width) + 'px';
      st.height = Math.round(vr.height) + 'px';
      st.setProperty('--ytx-amb-op', String(S.ambient.intensity));
      st.setProperty('--ytx-amb-blur', S.ambient.blur + 'px');
      st.setProperty('--ytx-amb-sat', String(S.ambient.saturation));
      st.setProperty('--ytx-amb-spread', String(s));
      const solid = Math.round(100 / s * 0.92);
      st.setProperty('--ytx-amb-mask', 'radial-gradient(ellipse closest-side at 50% 50%, #000 ' + solid + '%, transparent 100%)');
      amb.wrap.classList.toggle('ytx-amb-crisp', ambCrisp());
      amb.dirty = true;
    }
    if (!amb.raf) amb.raf = requestAnimationFrame(ambLoop);
  }

  /* ---------- mini player: a floating window that mirrors the video while you read the comments ----------
     The real player is never moved or resized (that fights YouTube's layout). The window is a canvas
     drawn from the playing video, so it sits above every part of the page; the sound keeps coming
     from the original video. */
  const mini = { on: false, dismissed: false, win: null, leaving: null, cv: null, g: null, play: null, fill: null, raf: 0, last: 0, dirty: true, lang: '', moved: null, posKey: '', size: null };
  const MINI_W = { small: 360, medium: 480, large: 640 };
  const MINI_POS = ['br', 'bl', 'tr', 'tl'];
  const MINI_ENTER = 0.5, MINI_LEAVE = 0.7;   // share of the player still visible: it floats once half of it is gone

  const miniWanted = () => S.enabled && S.miniplayer.enabled && !IS_POPUP_WIN && location.pathname === '/watch' && !document.fullscreenElement;

  // The window always has an explicit width and height, so it can never be squeezed by the space around it.
  function miniFit(v) {
    if (!mini.win) return;
    const maxW = Math.max(220, Math.min(MINI_W[S.miniplayer.size] || 480, innerWidth - 32));
    const ratio = v && v.videoHeight && v.videoWidth ? v.videoHeight / v.videoWidth : 9 / 16;
    let w = maxW, hgt = Math.round(w * ratio);
    const maxH = Math.max(120, Math.round(innerHeight * 0.7));
    if (hgt > maxH) { hgt = maxH; w = Math.round(hgt / ratio); }
    const st = mini.win.style;
    if (!mini.size || mini.size.w !== w || mini.size.h !== hgt) {
      mini.size = { w, h: hgt };
      st.width = w + 'px';
      st.height = hgt + 'px';
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const iw = Math.min(1280, Math.round(w * dpr)), ih = Math.round(hgt * iw / w);
    if (mini.cv.width !== iw || mini.cv.height !== ih) { mini.cv.width = iw; mini.cv.height = ih; mini.dirty = true; }
    if (mini.moved) {                                   // keep a dragged window inside the screen
      const left = clamp(mini.moved.left, 0, Math.max(0, innerWidth - w));
      const top = clamp(mini.moved.top, 0, Math.max(0, innerHeight - hgt));
      mini.moved = { left, top };
      st.left = left + 'px'; st.top = top + 'px'; st.right = 'auto'; st.bottom = 'auto';
    }
  }

  function miniDrawNow(v) {
    if (!mini.g || !v || !v.videoWidth || v.readyState < 2) return;
    try { mini.g.drawImage(v, 0, 0, mini.cv.width, mini.cv.height); } catch (e) {}
    mini.dirty = false;
  }

  function miniBuild() {
    const T = (k) => YTX.t(S, k);
    const mk = (label, text, fn) => {
      const b = h('button', { type: 'button', class: 'ytx-mb', text, title: label, 'aria-label': label });
      ['pointerdown', 'mousedown', 'click', 'dblclick'].forEach((ev) => b.addEventListener(ev, (e) => e.stopPropagation()));
      b.addEventListener('click', fn);
      return b;
    };
    mini.play = mk(T('ct_mini_pause'), '\u275A\u275A', () => { const v = getVideo(); if (v) { if (v.paused) v.play().catch(() => {}); else v.pause(); } });
    const expand = mk(T('ct_mini_expand'), '\u2922', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    const close = mk(T('ct_mini_close'), '\u00d7', () => { mini.dismissed = true; miniExit(); });
    mini.cv = document.createElement('canvas');
    mini.g = mini.cv.getContext('2d', { alpha: false });
    mini.fill = h('i');
    const prog = h('div', { class: 'ytx-mini-prog' }, mini.fill);
    ['pointerdown', 'mousedown', 'dblclick'].forEach((ev) => prog.addEventListener(ev, (e) => e.stopPropagation()));
    prog.addEventListener('click', (e) => {
      e.stopPropagation();
      const v = getVideo();
      if (!v || !isFinite(v.duration)) return;
      const r = prog.getBoundingClientRect();
      v.currentTime = clamp((e.clientX - r.left) / r.width, 0, 1) * v.duration;
    });
    mini.win = h('div', { id: 'ytx-mini', role: 'region', 'aria-label': 'Tubora – ' + T('mini_title') },
      mini.cv, h('div', { class: 'ytx-mini-btns' }, mini.play, expand, close), prog);
    mini.size = null;

    // drag to move; a plain click toggles play / pause
    const win = mini.win;
    let drag = null;
    win.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const r = win.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, moved: false };
      try { win.setPointerCapture(e.pointerId); } catch (err) {}
    });
    win.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 5) return;
      drag.moved = true;
      const w = mini.size ? mini.size.w : win.getBoundingClientRect().width;
      const hg = mini.size ? mini.size.h : win.getBoundingClientRect().height;
      mini.moved = {
        left: clamp(e.clientX - drag.dx, 0, Math.max(0, innerWidth - w)),
        top: clamp(e.clientY - drag.dy, 0, Math.max(0, innerHeight - hg))
      };
      miniFit(getVideo());
    });
    win.addEventListener('pointerup', () => {
      if (drag && !drag.moved) { const v = getVideo(); if (v) { if (v.paused) v.play().catch(() => {}); else v.pause(); } }
      drag = null;
    });
    win.addEventListener('pointercancel', () => { drag = null; });
    mini.lang = curLang;
  }

  function miniPlace() {
    if (S.miniplayer.position !== mini.posKey) { mini.posKey = S.miniplayer.position; mini.moved = null; }   // a new corner choice resets any drag
    MINI_POS.forEach((k) => mini.win.classList.toggle('ytx-mini-' + k, k === S.miniplayer.position));
    if (!mini.moved) { const st = mini.win.style; st.left = st.top = st.right = st.bottom = ''; }
    miniFit(getVideo());
  }

  function miniLoop(ts) {
    mini.raf = 0;
    if (!mini.on) return;
    mini.raf = requestAnimationFrame(miniLoop);
    if (document.hidden || ts - mini.last < 33) return;
    const v = getVideo();
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    if (v.paused && !mini.dirty) return;
    mini.last = ts;
    miniFit(v);
    miniDrawNow(v);
  }

  function miniEnter() {
    if (openKey) closePanel();
    if (mini.leaving) { mini.leaving.remove(); mini.leaving = null; }
    miniBuild();
    document.body.appendChild(mini.win);
    mini.on = true;
    mini.dirty = true;
    miniPlace();
    miniDrawNow(getVideo());
    if (!mini.raf) mini.raf = requestAnimationFrame(miniLoop);
  }

  // Fades out instead of vanishing, unless told otherwise.
  function miniExit(instant) {
    mini.on = false;
    if (mini.raf) { cancelAnimationFrame(mini.raf); mini.raf = 0; }
    const win = mini.win;
    mini.win = mini.cv = mini.g = mini.play = mini.fill = null;
    if (!win) return;
    if (instant) { win.remove(); return; }
    win.classList.add('ytx-mini-out');
    mini.leaving = win;
    setTimeout(() => { win.remove(); if (mini.leaving === win) mini.leaving = null; }, 230);
  }

  // How much of the player is still on screen (0 to 1), ignoring the page header.
  function hostVisible(host) {
    const r = host.getBoundingClientRect();
    const top = Math.max(r.top, 56), bottom = Math.min(r.bottom, innerHeight);
    const need = Math.max(1, Math.min(r.height, innerHeight - 56));
    return Math.max(0, bottom - top) / need;
  }

  function evalMini() {
    if (!miniWanted()) {
      if (mini.on) miniExit(!S.enabled || !S.miniplayer.enabled ? false : true);
      mini.dismissed = false;
      return;
    }
    const host = playerHost();
    if (!host) return;
    const vis = hostVisible(host);
    if (!mini.on) {
      if (vis > MINI_LEAVE) mini.dismissed = false;
      if (vis < MINI_ENTER && !mini.dismissed) miniEnter();
      return;
    }
    if (vis > MINI_LEAVE) { miniExit(); return; }
    miniPlace();
    if (mini.lang !== curLang) { const was = mini.win; miniBuild(); was.replaceWith(mini.win); miniPlace(); mini.dirty = true; }
  }

  function updateMini() {
    if (!mini.on || !mini.win) return;
    const v = getVideo();
    if (!v) return;
    const txt = v.paused ? '\u25B6' : '\u275A\u275A';
    if (mini.play && mini.play.textContent !== txt) {
      mini.play.textContent = txt;
      const lbl = YTX.t(S, v.paused ? 'ct_mini_play' : 'ct_mini_pause');
      mini.play.title = lbl;
      mini.play.setAttribute('aria-label', lbl);
    }
    if (mini.fill && isFinite(v.duration) && v.duration > 0) mini.fill.style.width = (v.currentTime / v.duration * 100) + '%';
  }
  addEventListener('scroll', () => evalMini(), { passive: true });
  addEventListener('resize', () => { if (mini.on) { mini.dirty = true; miniFit(getVideo()); } });

  /* ---------- preferred quality ----------
     The player API (setPlaybackQualityRange ...) only exists in the page's own JS world, so inject.js
     (MAIN world) applies it and answers here through window.postMessage. If the API is missing or
     ignored, the player's own Quality menu is driven instead. */
  const qual = { vid: null, done: false, tries: 0, busy: false, sig: '', asked: 0 };
  const AUTO_RE = /^\s*(auto|автомат|自動|自动|자동)/i;
  const qToken = (s) => ((/\d{3,4}p\d{0,3}/.exec(String(s)) || [''])[0]);

  // cfg.mode: 'resolution' (a given height), 'max', 'min', or 'auto' (leave the height alone, only set the frame rate).
  // For max / min / auto the frame-rate preference narrows the choice first: "highest at 30 fps" is the highest height that has 30 fps.
  function pickQuality(list, cfg, curH) {
    if (!list.length) return null;
    const is60 = (x) => x.fps >= 50;
    const fpsOk = (x) => cfg.fps === 'any' || (cfg.fps === '60' ? is60(x) : !is60(x));
    const score = (x) => (/premium/i.test(x.label) ? -1000 : 0) + (cfg.fps !== 'any' && fpsOk(x) ? 100 : 0) + x.fps / 1000;
    let pool = list;
    if (cfg.mode !== 'resolution') { const f = list.filter(fpsOk); if (f.length) pool = f; }
    const heights = [...new Set(pool.map((x) => x.height))].sort((a, b) => a - b);
    const lowerOrFirst = (n) => { const below = heights.filter((x) => x <= n); return below.length ? below[below.length - 1] : heights[0]; };
    let target;
    if (cfg.mode === 'max') target = heights[heights.length - 1];
    else if (cfg.mode === 'min') target = heights[0];
    else if (cfg.mode === 'auto') target = lowerOrFirst(curH || heights[heights.length - 1]);
    else target = lowerOrFirst(cfg.resolution);
    return pool.filter((x) => x.height === target).sort((a, b) => score(b) - score(a))[0] || null;
  }

  async function uiSelectQuality() {
    if (qual.busy) return;
    qual.busy = true;
    root.classList.add('ytx-qbusy');
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const gear = document.querySelector('#movie_player .ytp-settings-button');
    const items = () => [...document.querySelectorAll('#movie_player .ytp-settings-menu .ytp-panel-menu > .ytp-menuitem')];
    try {
      if (!gear || isAd()) return;
      gear.click();
      await sleep(250);
      const first = items();
      const qItem = first.find((i) => /\d{3,4}p/.test(i.textContent)) || first[first.length - 1];
      if (!qItem) { gear.click(); return; }
      const curH = Number((/(\d{3,4})p/.exec(qItem.textContent) || [0, 0])[1]) || 0;
      qItem.click();
      await sleep(350);
      const list = items().filter((o) => !AUTO_RE.test(o.textContent) && qToken(o.textContent)).map((o) => {
        const m = /(\d{3,4})p(\d{0,3})/.exec(qToken(o.textContent));
        return { el: o, height: Number(m[1]), fps: m[2] ? Number(m[2]) : 30, label: o.textContent };
      });
      const t = list.length > 1 ? pickQuality(list, S.quality, curH) : null;
      if (t) t.el.click(); else gear.click();
    } catch (e) {
    } finally {
      await sleep(250);
      root.classList.remove('ytx-qbusy');
      qual.busy = false;
    }
  }

  function onQualityReply(d) {
    if (d.vid !== state.vid) return;
    if (d.status === 'set') qual.done = true;
    else if (d.status === 'noapi') { qual.done = true; uiSelectQuality(); }
    else if (d.status === 'verify' && !d.ok && !isAd()) uiSelectQuality();
  }

  function applyQuality() {
    if (!S.enabled || !S.quality.enabled || location.pathname !== '/watch') return;
    const id = state.vid;
    if (!id) return;
    if (qual.vid !== id) { qual.vid = id; qual.done = false; qual.tries = 0; qual.asked = 0; }
    if (S.quality.mode === 'auto' && S.quality.fps === 'any') return;   // nothing to apply
    if (qual.done || qual.busy || isAd()) return;
    const el = getVideo();
    if (!el || el.readyState < 1) return;
    const now = Date.now();
    if (now - qual.asked < 900) return;
    qual.asked = now;
    if (++qual.tries > 30) { qual.done = true; uiSelectQuality(); return; }
    window.postMessage({ source: 'ytx-c', type: 'q-set', vid: id, cfg: { mode: S.quality.mode, resolution: S.quality.resolution, fps: S.quality.fps } }, '*');
  }

  /* ---------- hotkeys & fullscreen ---------- */
  document.addEventListener('fullscreenchange', () => { applyCinema(); applyVideoTransform(); ensureAmbient(); evalMini(); if (window.YTX_TRANSCRIPT) YTX_TRANSCRIPT.sync(S, state.vid, { getVideo, toast, onStateChange: () => updatePlayerUI() }); });

  function matchHotkey(e, combo) {
    if (!combo || typeof combo !== 'string') return false;
    const parts = combo.split('+').map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (!parts.length) return false;
    const keyPart = parts[parts.length - 1];
    const needCtrl = parts.includes('ctrl') || parts.includes('control');
    const needAlt = parts.includes('alt');
    const needShift = parts.includes('shift');
    const needMeta = parts.includes('meta') || parts.includes('cmd');
    if (e.ctrlKey !== needCtrl || e.altKey !== needAlt || e.shiftKey !== needShift || e.metaKey !== needMeta) return false;
    const ek = (e.key || '').toLowerCase();
    const ec = (e.code || '').toLowerCase();
    return ek === keyPart || ec === 'key' + keyPart || ec === 'digit' + keyPart || ec === keyPart;
  }

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (openKey) { closePanel(); return; }
      if (window.YTX_TRANSCRIPT && YTX_TRANSCRIPT.isOpen()) { YTX_TRANSCRIPT.setOpen(false); return; }
      if (S.enabled && S.cinema && S.cinema.enabled && location.pathname === '/watch' && !document.fullscreenElement) {
        setCinema(false);
        return;
      }
    }
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (S.enabled && S.cinema && S.cinema.hotkey && location.pathname === '/watch' && !document.fullscreenElement && matchHotkey(e, S.cinema.hotkey)) {
      setCinema(!S.cinema.enabled);
      e.preventDefault();
      return;
    }
    if (!S.enabled || !S.speed.hotkeys || e.ctrlKey || e.metaKey) return;
    if (!getVideo()) return;
    const cur = () => (getVideo() ? getVideo().playbackRate : 1);
    if (!e.altKey && !e.shiftKey && e.key === ']') { setSpeed(cur() + S.speed.step, true); e.preventDefault(); }
    else if (!e.altKey && !e.shiftKey && e.key === '[') { setSpeed(cur() - S.speed.step, true); e.preventDefault(); }
    else if (!e.altKey && !e.shiftKey && e.key === '\\') { setSpeed(1, true); e.preventDefault(); }
    else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const d = e.key === 'ArrowUp' ? 0.1 : -0.1;
      markCustom();
      S.volume.gain = clamp(Math.round((S.volume.gain + d) * 100) / 100, 0, S.volume.max);
      applyGain(); YTX.save(S);
      toast(YTX.t(S, 'ct_vol_toast', { pct: Math.round(S.volume.gain * 100) }));
      updatePlayerUI();
      e.preventDefault();
    } else if (e.altKey && !e.shiftKey && e.code === 'KeyC') {
      captureFrame();
      e.preventDefault();
    } else if (e.altKey && e.code === 'KeyS') {
      const seg = currentSeg();
      if (seg) { doSkip(seg); e.preventDefault(); }
    }
  }, true);

  /* ---------- messaging ---------- */
  addEventListener('message', (e) => {
    if (e.source === window && e.data && e.data.source === 'ytx') {
      if (e.data.type === 'ad') stat({ ads: 1 });
      else if (e.data.type === 'q-res') onQualityReply(e.data);
      else if (e.data.type === 'ch-res' && cbState.pending.has(e.data.reqId)) {
        const fn = cbState.pending.get(e.data.reqId);
        cbState.pending.delete(e.data.reqId);
        fn(e.data.info || null);
      }
      else if (e.data.type === 'tr-fetch-res' && window.YTX_TRANSCRIPT_API) { YTX_TRANSCRIPT_API.handleMessage(e.data); }
      else if ((e.data.type === 'pl-inspect-res' || e.data.type === 'pl-edit-res') && window.YTX_PLAYLIST) { YTX_PLAYLIST.handleMessage(e.data); }
      else if (e.data.type === 'ch-batch-res' && cbState.pending.has(e.data.reqId)) {
        const fn = cbState.pending.get(e.data.reqId);
        cbState.pending.delete(e.data.reqId);
        fn(e.data.items || []);
      }
    }
  });

  chrome.runtime.onMessage.addListener((m, _sender, send) => {
    if (!m) return false;
    if (m.type === 'getState') {
      const el = getVideo();
      send({ video: !!el, speed: el ? el.playbackRate : null, segments: state.segs.length });
    } else if (m.type === 'setSpeed') {
      send({ speed: setSpeed(Number(m.value), true) });
    }
    return false;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.settings) return;
    YTX.load().then((s) => { S = s; applySettings(); });
  });

  /* ---------- start ---------- */
  YTX.load().then((s) => { S = s; applySettings(); onNav(); });
  document.addEventListener('yt-navigate-finish', onNav);
  document.addEventListener('yt-page-data-updated', onNav);
  setInterval(tick, 300);
})();
