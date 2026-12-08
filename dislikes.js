(() => {
  'use strict';

  const mem = new Map();
  const inflight = new Map();
  let lastVid = null;
  let lastSig = '';
  let lastS = null;
  let mo = null;
  let moTimer = 0;

  function getActiveVideoId() {
    if (location.pathname === '/watch') {
      const v = new URLSearchParams(location.search).get('v');
      return v && /^[\w-]{11}$/.test(v) ? v : null;
    }
    if (location.pathname.startsWith('/shorts/')) {
      const m = location.pathname.match(/^\/shorts\/([\w-]{11})/);
      return m ? m[1] : null;
    }
    return null;
  }

  function formatCount(n, S) {
    if (!Number.isFinite(n) || n < 0) return '—';
    const lang = YTX.langOf(S);
    const locale = lang === 'pt' ? 'pt-BR' : lang;
    const compact = !S.dislikes || S.dislikes.format !== 'exact';
    try {
      if (compact) {
        return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
      }
      return new Intl.NumberFormat(locale).format(Math.round(n));
    } catch (e) {
      if (compact && n >= 1000) {
        if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
        return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
      }
      return String(Math.round(n));
    }
  }

  function clearAll() {
    document.querySelectorAll('.ytx-dislike-count, .ytx-shorts-dislike-count').forEach((el) => el.remove());
    document.querySelectorAll('.ytx-has-dislike').forEach((el) => el.classList.remove('ytx-has-dislike'));
    document.querySelectorAll('.ytx-dislike-ratio').forEach((el) => el.remove());
  }

  function findWatchDislikeButton() {
    const sels = [
      'ytd-watch-metadata dislike-button-view-model button',
      '#above-the-fold dislike-button-view-model button',
      'ytd-watch-metadata #segmented-dislike-button button',
      '#above-the-fold #segmented-dislike-button button',
      'ytd-watch-metadata ytd-segmented-like-dislike-button-renderer #dislike-button button',
      'ytd-watch-metadata ytd-toggle-button-renderer#dislike-button button',
      'segmented-like-dislike-button-view-model dislike-button-view-model button',
      '#menu-container #dislike-button button'
    ];
    for (const sel of sels) {
      const list = document.querySelectorAll(sel);
      for (const el of list) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return el;
      }
    }
    return null;
  }

  function findActiveShortsDislikeContainer() {
    let bestRenderer = null;
    let bestVis = 0;
    document.querySelectorAll('ytd-reel-video-renderer').forEach((r) => {
      const rect = r.getBoundingClientRect();
      if (rect.height < 100) return;
      const vis = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0);
      if (vis > bestVis) { bestVis = vis; bestRenderer = r; }
    });
    const scope = bestRenderer || document.querySelector('ytd-shorts');
    if (!scope) return null;
    return scope.querySelector('dislike-button-view-model, #dislike-button');
  }

  function buildTooltip(entry, S) {
    if (!entry) return YTX.t(S, 'dl_no_data');
    if (!entry.ok) {
      if (entry.code === 'rate_limit') return YTX.t(S, 'dl_err_429');
      if (entry.code === 'network_error' || entry.code === 'http_error' || entry.code === 'invalid_response') return YTX.t(S, 'dl_err_net');
      return YTX.t(S, 'dl_no_data');
    }
    const exactS = Object.assign({}, S, { dislikes: Object.assign({}, S.dislikes, { format: 'exact' }) });
    const exact = formatCount(entry.dislikes, exactS);
    let tip = YTX.t(S, 'dl_tip_exact', { n: exact });
    if (Number.isFinite(entry.likes) && (entry.likes + entry.dislikes) > 0) {
      const pct = Math.round((entry.likes / (entry.likes + entry.dislikes)) * 100);
      tip += ` • ${pct}%`;
    }
    return tip;
  }

  function renderWatch(entry, S) {
    const btn = findWatchDislikeButton();
    if (!btn) return;
    btn.classList.add('ytx-has-dislike');
    let span = btn.querySelector('.ytx-dislike-count');
    if (!span) {
      span = document.createElement('span');
      span.className = 'ytx-dislike-count';
      btn.appendChild(span);
    }
    const text = entry && entry.ok ? formatCount(entry.dislikes, S) : '—';
    if (span.textContent !== text) span.textContent = text;
    const tip = buildTooltip(entry, S);
    if (span.title !== tip) span.title = tip;

    const seg = btn.closest('segmented-like-dislike-button-view-model, ytd-segmented-like-dislike-button-renderer');
    if (seg) {
      let bar = seg.querySelector('.ytx-dislike-ratio');
      if (S.dislikes && S.dislikes.showRatio && entry && entry.ok && Number.isFinite(entry.likes) && (entry.likes + entry.dislikes) > 0) {
        if (!bar) {
          bar = document.createElement('div');
          bar.className = 'ytx-dislike-ratio';
          const fill = document.createElement('div');
          fill.className = 'ytx-dislike-ratio-fill';
          bar.appendChild(fill);
          seg.classList.add('ytx-ratio-host');
          seg.appendChild(bar);
        }
        const pct = Math.max(0, Math.min(100, (entry.likes / (entry.likes + entry.dislikes)) * 100));
        bar.firstElementChild.style.width = pct.toFixed(1) + '%';
        bar.title = tip;
      } else if (bar) {
        bar.remove();
      }
    }
  }

  function renderShorts(entry, S) {
    const box = findActiveShortsDislikeContainer();
    if (!box) return;
    const labelHost = box.querySelector('.yt-spec-button-shape-with-label__label, #text, span[role="text"]') || box;
    let span = box.querySelector('.ytx-shorts-dislike-count');
    if (!span) {
      span = document.createElement('span');
      span.className = 'ytx-shorts-dislike-count';
      if (labelHost !== box && labelHost.parentElement) {
        labelHost.textContent = '';
        labelHost.appendChild(span);
      } else {
        box.appendChild(span);
      }
    }
    const text = entry && entry.ok ? formatCount(entry.dislikes, S) : '—';
    if (span.textContent !== text) span.textContent = text;
    span.title = buildTooltip(entry, S);
  }

  function fetchForVideo(vid, S) {
    if (!vid || inflight.has(vid)) return;
    const cached = mem.get(vid);
    if (cached) {
      // Avoid retrying transient errors too fast (60s)
      const ttl = cached.ok ? 6 * 60 * 60 * 1000 : (cached.code === 'not_found' ? 15 * 60 * 1000 : 60 * 1000);
      if (Date.now() - cached.ts < ttl) return;
    }

    const p = new Promise((resolve) => {
      try {
        if (!chrome.runtime || !chrome.runtime.id) { resolve({ ok: false, code: 'network_error', videoId: vid, ts: Date.now() }); return; }
        chrome.runtime.sendMessage({ type: 'dislikes', videoId: vid }, (res) => {
          if (chrome.runtime.lastError || !res) {
            const err = { ok: false, code: 'network_error', videoId: vid, ts: Date.now() };
            mem.set(vid, err);
            resolve(err);
            return;
          }
          const entry = Object.assign({ ts: Date.now() }, res);
          mem.set(vid, entry);
          resolve(entry);
        });
      } catch (e) {
        resolve({ ok: false, code: 'network_error', videoId: vid, ts: Date.now() });
      }
    }).finally(() => {
      inflight.delete(vid);
      if (getActiveVideoId() === vid) renderCurrent(lastS || S);
    });
    inflight.set(vid, p);
  }

  function renderCurrent(S) {
    if (!S || !S.enabled || !S.dislikes || !S.dislikes.enabled) {
      clearAll();
      return;
    }
    const vid = getActiveVideoId();
    if (!vid) {
      clearAll();
      return;
    }
    fetchForVideo(vid, S);
    const entry = mem.get(vid) || null;
    if (location.pathname === '/watch') renderWatch(entry, S);
    else if (location.pathname.startsWith('/shorts/')) renderShorts(entry, S);
  }

  function ensureObserver() {
    if (mo || typeof MutationObserver === 'undefined' || !document.body) return;
    mo = new MutationObserver(() => {
      if (!lastS || !lastS.enabled || !lastS.dislikes || !lastS.dislikes.enabled) return;
      if (moTimer) return;
      moTimer = setTimeout(() => {
        moTimer = 0;
        const vid = getActiveVideoId();
        if (!vid) return;
        const mounted = location.pathname === '/watch'
          ? !!document.querySelector('.ytx-dislike-count')
          : (location.pathname.startsWith('/shorts/') ? !!document.querySelector('.ytx-shorts-dislike-count') : true);
        if (!mounted) renderCurrent(lastS);
      }, 200);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  function sync(S, force) {
    lastS = S;
    if (!S || !S.enabled || !S.dislikes || !S.dislikes.enabled) {
      if (lastSig !== 'off') {
        lastSig = 'off';
        clearAll();
      }
      return;
    }
    ensureObserver();
    const vid = getActiveVideoId();
    const sig = `${vid || ''}|${S.dislikes.format}|${S.dislikes.showRatio}|${YTX.langOf(S)}`;
    const mounted = location.pathname === '/watch'
      ? !!document.querySelector('.ytx-dislike-count')
      : (location.pathname.startsWith('/shorts/') ? !!document.querySelector('.ytx-shorts-dislike-count') : true);

    if (!force && mounted && sig === lastSig) return;
    if (vid !== lastVid) {
      lastVid = vid;
      clearAll();
    }
    lastSig = sig;
    renderCurrent(S);
  }

  function reset() {
    lastVid = null;
    lastSig = '';
    clearAll();
  }

  window.YTX_DISLIKES = { sync, reset };
})();
