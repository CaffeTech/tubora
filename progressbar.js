(() => {
  'use strict';

  const svgUri = (inner) =>
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${inner}</svg>`);

  const STYLES = [
    { id: 'solid',    key: 'pb_st_solid' },
    { id: 'gradient', key: 'pb_st_gradient' },
    { id: 'rainbow',  key: 'pb_st_rainbow' },
    { id: 'neon',     key: 'pb_st_neon' },
    { id: 'striped',  key: 'pb_st_striped' },
    { id: 'pixel',    key: 'pb_st_pixel' }
  ];

  const CHARACTERS = [
    { id: 'none', key: 'pb_ch_none', src: '' },
    {
      id: 'tubora',
      key: 'pb_ch_tubora',
      src: svgUri('<rect x="3" y="7" width="26" height="18" rx="6" fill="#ff0033"/><rect x="5" y="9" width="22" height="14" rx="4" fill="#18181b"/><polygon points="13,12 21,16 13,20" fill="#ffffff"/><circle cx="9" cy="11" r="1.4" fill="#ff4d6d"/>')
    },
    {
      id: 'cat',
      key: 'pb_ch_cat',
      src: svgUri('<polygon points="6,13 9,4 14,10" fill="#ff9f1c"/><polygon points="26,13 23,4 18,10" fill="#ff9f1c"/><circle cx="16" cy="17" r="10" fill="#ffbf69"/><circle cx="12.5" cy="16" r="1.7" fill="#1f2937"/><circle cx="19.5" cy="16" r="1.7" fill="#1f2937"/><polygon points="16,18.5 14.5,20.5 17.5,20.5" fill="#ff595e"/><path d="M13 22 Q16 24 19 22" stroke="#1f2937" stroke-width="1.4" fill="none" stroke-linecap="round"/>')
    },
    {
      id: 'rocket',
      key: 'pb_ch_rocket',
      src: svgUri('<path d="M5 19 L1 22 L6 23 L7 28 L10 24 Z" fill="#ff9f1c"/><path d="M9 14 L22 7 C26 5 29 7 27 11 L20 24 L13 21 Z" fill="#f8fafc" stroke="#334155" stroke-width="1.2"/><circle cx="19.5" cy="13.5" r="2.6" fill="#38bdf8"/><path d="M10 13 L5 10 L13 10 Z" fill="#ef4444"/><path d="M19 22 L22 27 L22 19 Z" fill="#ef4444"/>')
    },
    {
      id: 'ufo',
      key: 'pb_ch_ufo',
      src: svgUri('<path d="M10 14 C10 8 22 8 22 14 Z" fill="#7dd3fc"/><ellipse cx="16" cy="16" rx="13" ry="5" fill="#94a3b8" stroke="#475569" stroke-width="1.2"/><circle cx="9" cy="16" r="1.4" fill="#fde047"/><circle cx="16" cy="17" r="1.4" fill="#fde047"/><circle cx="23" cy="16" r="1.4" fill="#fde047"/>')
    },
    {
      id: 'ghost',
      key: 'pb_ch_ghost',
      src: svgUri('<path d="M7 27 L7 14 C7 8 11 4 16 4 C21 4 25 8 25 14 L25 27 L21.5 24 L18 27 L14 24 L10.5 27 Z" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1"/><circle cx="13" cy="14" r="2" fill="#0f172a"/><circle cx="19" cy="14" r="2" fill="#0f172a"/><ellipse cx="16" cy="18.5" rx="2" ry="1.3" fill="#fb7185"/>')
    },
    {
      id: 'runner',
      key: 'pb_ch_runner',
      src: svgUri('<polygon points="18,3 7,17 15,17 13,29 25,14 17,14" fill="#facc15" stroke="#ca8a04" stroke-width="1.2" stroke-linejoin="round"/>')
    },
    {
      id: 'star',
      key: 'pb_ch_star',
      src: svgUri('<polygon points="16,3 19.8,11.2 28.8,12.2 22.1,18.3 23.9,27.2 16,22.7 8.1,27.2 9.9,18.3 3.2,12.2 12.2,11.2" fill="#fde047" stroke="#eab308" stroke-width="1.3" stroke-linejoin="round"/>')
    },
    { id: 'custom', key: 'pb_ch_custom', src: '' }
  ];

  function charSrc(pb) {
    if (!pb || pb.character === 'none') return '';
    if (pb.character === 'custom') return pb.customImage || '';
    const found = CHARACTERS.find((c) => c.id === pb.character);
    return found ? found.src : '';
  }

  function applyVars(el, pb) {
    if (!el || !pb) return;
    el.style.setProperty('--ytx-pb-c1', pb.color1 || '#ff0033');
    el.style.setProperty('--ytx-pb-c2', pb.color2 || '#ff8800');
    el.style.setProperty('--ytx-pb-track', pb.trackColor || '#ffffff');
    el.style.setProperty('--ytx-pb-h', (pb.height || 5) + 'px');
    el.style.setProperty('--ytx-pb-csize', (pb.charSize || 28) + 'px');
    el.style.setProperty('--ytx-pb-cy', (pb.charOffsetY || 0) + 'px');
    STYLES.forEach((s) => el.classList.toggle('ytx-pb-' + s.id, s.id === pb.style));
    el.classList.toggle('ytx-pb-anim', pb.animated !== false);
    if (typeof document !== 'undefined') {
      let stEl = document.getElementById('ytx-pb-custom-css');
      const css = pb.enabled && pb.customCss ? pb.customCss : '';
      if (css) {
        if (!stEl) {
          stEl = document.createElement('style');
          stEl.id = 'ytx-pb-custom-css';
          (document.head || document.documentElement).appendChild(stEl);
        }
        if (stEl.textContent !== css) stEl.textContent = css;
      } else if (stEl) {
        stEl.remove();
      }
    }
  }

  function buildWrap(pb, isShortsBar) {
    const wrap = document.createElement('div');
    wrap.className = 'ytx-pbar-wrap' + (isShortsBar ? ' ytx-pbar-shorts' : '');
    wrap.setAttribute('aria-hidden', 'true');

    const track = document.createElement('div');
    track.className = 'ytx-pbar-track';

    const fill = document.createElement('div');
    fill.className = 'ytx-pbar-fill';

    track.appendChild(fill);
    wrap.appendChild(track);

    const src = charSrc(pb);
    if (src) {
      const img = document.createElement('img');
      img.className = 'ytx-pbar-char';
      img.alt = '';
      img.src = src;
      wrap.appendChild(img);
    }

    applyVars(wrap, pb);
    return wrap;
  }

  /* ---------- Live YouTube integration ---------- */
  const rt = {
    wrap: null,
    host: null,
    fill: null,
    charImg: null,
    raf: 0,
    lastSig: '',
    dragging: false,
    dragPct: null,
    dragBound: null,
    S: null,
    getVideo: null,
    isShorts: null,
    isAd: null
  };

  function cleanup() {
    if (rt.raf) { cancelAnimationFrame(rt.raf); rt.raf = 0; }
    if (rt.wrap) rt.wrap.remove();
    rt.wrap = rt.host = rt.fill = rt.charImg = null;
    rt.lastSig = '';
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('ytx-pbar');
      const stEl = document.getElementById('ytx-pb-custom-css');
      if (stEl) stEl.remove();
    }
  }

  function findHost(isShortsMode) {
    if (!isShortsMode) {
      return document.querySelector('#movie_player .ytp-progress-bar');
    }
    return document.querySelector('ytd-shorts desktop-shorts-player-controls .ytProgressBarLineProgressBarLine') ||
      document.querySelector('ytd-shorts .ytProgressBarLineProgressBarLine') ||
      document.querySelector('ytd-shorts #progress-bar-line');
  }

  function bindDragHost(host) {
    if (!host || rt.dragBound === host) return;
    rt.dragBound = host;
    const calcPct = (clientX) => {
      const r = host.getBoundingClientRect();
      if (!r || r.width <= 0) return null;
      return Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100));
    };
    host.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      rt.dragging = true;
      rt.dragPct = calcPct(e.clientX);
    }, { passive: true, capture: true });
    window.addEventListener('pointermove', (e) => {
      if (!rt.dragging) return;
      const p = calcPct(e.clientX);
      if (p !== null) rt.dragPct = p;
    }, { passive: true, capture: true });
    const endDrag = () => { rt.dragging = false; rt.dragPct = null; };
    window.addEventListener('pointerup', endDrag, { passive: true, capture: true });
    window.addEventListener('pointercancel', endDrag, { passive: true, capture: true });
  }

  function readProgressPct(v) {
    if (rt.dragging && rt.dragPct !== null) return rt.dragPct;
    if (v && Number.isFinite(v.duration) && v.duration > 0) {
      return Math.min(100, Math.max(0, (v.currentTime / v.duration) * 100));
    }
    return 0;
  }

  function updateVisualNow() {
    if (!rt.wrap || !rt.wrap.isConnected) return;
    const v = rt.getVideo ? rt.getVideo() : null;
    const pct = readProgressPct(v);
    if (rt.fill) rt.fill.style.width = pct.toFixed(3) + '%';
    if (rt.charImg) rt.charImg.style.left = pct.toFixed(3) + '%';
  }

  function frame() {
    rt.raf = 0;
    if (!rt.wrap || !rt.wrap.isConnected || !rt.S || !rt.S.enabled || !rt.S.progressBar || !rt.S.progressBar.enabled) {
      cleanup();
      return;
    }
    const isSh = rt.isShorts ? rt.isShorts() : false;
    if (rt.isAd && rt.isAd()) {
      rt.wrap.style.display = 'none';
    } else {
      rt.wrap.style.display = '';
      updateVisualNow();
    }
    if (!document.hidden) rt.raf = requestAnimationFrame(frame);
  }

  function sync(S, opts) {
    rt.S = S;
    if (opts) {
      if (opts.getVideo) rt.getVideo = opts.getVideo;
      if (opts.isShorts) rt.isShorts = opts.isShorts;
      if (opts.isAd) rt.isAd = opts.isAd;
    }

    const pb = S && S.progressBar;
    const isSh = rt.isShorts ? rt.isShorts() : false;
    const on = !!(S && S.enabled && pb && pb.enabled && (!isSh || pb.onShorts) && !(rt.isAd && rt.isAd()));

    if (!on) {
      if (rt.wrap || document.documentElement.classList.contains('ytx-pbar')) cleanup();
      return;
    }

    const host = findHost(isSh);
    if (!host) {
      if (rt.wrap) { rt.wrap.remove(); rt.wrap = rt.host = null; }
      return;
    }

    document.documentElement.classList.toggle('ytx-pbar', !isSh);
    const sig = `${isSh ? 1 : 0}|${pb.style}|${pb.character}|${pb.color1}|${pb.color2}|${pb.trackColor}|${pb.height}|${pb.charSize}|${pb.charOffsetY}|${pb.animated ? 1 : 0}|${pb.customImage ? pb.customImage.length : 0}`;

    if (!rt.wrap || !rt.wrap.isConnected || rt.host !== host || sig !== rt.lastSig) {
      if (rt.wrap) rt.wrap.remove();
      rt.host = host;
      rt.lastSig = sig;
      rt.wrap = buildWrap(pb, isSh);
      rt.fill = rt.wrap.querySelector('.ytx-pbar-fill');
      rt.charImg = rt.wrap.querySelector('.ytx-pbar-char');
      host.appendChild(rt.wrap);
      if (!isSh) bindDragHost(host);
    }

    updateVisualNow();
    if (!rt.raf && !document.hidden) rt.raf = requestAnimationFrame(frame);
  }

  /* ---------- Dashboard live preview helper ---------- */
  function renderPreview(container, pb, pct = 55) {
    if (!container) return;
    container.textContent = '';
    const bar = document.createElement('div');
    bar.className = 'ytx-pb-preview-track';
    const wrap = buildWrap(pb, false);
    const fill = wrap.querySelector('.ytx-pbar-fill');
    const charImg = wrap.querySelector('.ytx-pbar-char');
    const clamped = Math.min(100, Math.max(0, Number(pct) || 0));
    if (fill) fill.style.width = clamped + '%';
    if (charImg) charImg.style.left = clamped + '%';
    bar.appendChild(wrap);
    container.appendChild(bar);
  }

  window.YTX_PROGRESS = {
    STYLES,
    CHARACTERS,
    charSrc,
    sync,
    cleanup,
    renderPreview
  };
})();
