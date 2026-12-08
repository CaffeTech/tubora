/* Transcript side panel UI module */
(() => {
  'use strict';

  const st = {
    open: false,
    vid: null,
    tracks: [],
    selectedKey: '',
    cues: [],
    loading: false,
    error: '',
    activeIdx: -1,
    loadSeq: 0,
    userScrollingUntil: 0,
    search: '',
    panel: null,
    bodyEl: null,
    langSel: null,
    searchEl: null,
    copyBtn: null,
    scrollBtn: null,
    copyTsBtn: null,
    retryVid: null,
    retryCount: 0,
    autoOpenVid: null,
    S: null,
    getVideo: null,
    toast: null,
    onStateChange: null
  };

  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    if (props) {
      for (const k in props) {
        if (k === 'text') e.textContent = props[k];
        else if (k === 'class') e.className = props[k];
        else e.setAttribute(k, props[k]);
      }
    }
    kids.forEach((c) => { if (c) e.appendChild(c); });
    return e;
  }

  function svgIcon(d, size = 15) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', String(size));
    s.setAttribute('height', String(size));
    s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    s.appendChild(p);
    return s;
  }
  const icoReload = () => svgIcon('M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6');
  const icoScroll = () => svgIcon('M7 15l5 5 5-5M7 9l5-5 5 5');
  const icoClock  = () => svgIcon('M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z');
  const icoClose  = () => svgIcon('M18 6L6 18M6 6l12 12');

  async function copyTextSafe(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return !!ok;
      } catch (err) {
        return false;
      }
    }
  }

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const s = Math.floor(sec);
    const hh = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return hh ? `${hh}:${pad(mm)}:${pad(ss)}` : `${mm}:${pad(ss)}`;
  }

  function T(k, vars) {
    return st.S ? YTX.t(st.S, k, vars) : k;
  }

  const trackKey = (t) => `${t.languageCode || ''}|${t.kind || ''}`;

  function forceReload() {
    if (!st.vid) return;
    if (window.YTX_TRANSCRIPT_API && window.YTX_TRANSCRIPT_API.clearVideo) {
      window.YTX_TRANSCRIPT_API.clearVideo(st.vid);
    }
    st.retryCount = 0;
    const tr = st.tracks.find((x) => trackKey(x) === st.selectedKey) || null;
    loadTranscript(tr);
  }

  async function loadTranscript(chosenTrack) {
    const vid = st.vid;
    if (!vid || !window.YTX_TRANSCRIPT_API) {
      st.tracks = [];
      st.cues = [];
      st.loading = false;
      st.error = '';
      renderLangSelector();
      renderBody();
      return;
    }

    const seq = ++st.loadSeq;
    st.loading = true;
    st.error = '';
    renderBody();

    const trCfg = (st.S && st.S.transcript) || {};
    const pref = trCfg.preferredLang && trCfg.preferredLang !== 'auto'
      ? trCfg.preferredLang
      : YTX.langOf(st.S);

    const res = await window.YTX_TRANSCRIPT_API.fetchTranscript({
      videoId: vid,
      baseUrl: chosenTrack ? chosenTrack.baseUrl : '',
      lang: chosenTrack ? chosenTrack.languageCode : '',
      kind: chosenTrack ? chosenTrack.kind : '',
      preferAuto: !!trCfg.preferAuto,
      preferredLang: pref
    });

    if (seq !== st.loadSeq || st.vid !== vid) return;
    st.loading = false;
    st.tracks = Array.isArray(res.tracks) ? res.tracks : [];

    if (!res.ok) {
      if (!chosenTrack && (st.retryVid !== vid || st.retryCount < 2)) {
        st.retryVid = vid;
        st.retryCount = (st.retryVid === vid ? st.retryCount : 0) + 1;
        const delay = st.retryCount === 1 ? 700 : 1500;
        st.loading = true;
        renderBody();
        setTimeout(() => {
          if (st.vid === vid && st.open && !st.cues.length) loadTranscript();
        }, delay);
        return;
      }
      st.cues = [];
      st.error = res.code === 'network_error' ? T('tr_err_load') : '';
      renderLangSelector();
      renderBody();
      return;
    }

    st.cues = Array.isArray(res.cues) ? res.cues : [];
    st.selectedKey = trackKey({ languageCode: res.lang, kind: res.kind });
    st.activeIdx = -1;
    st.error = '';
    renderLangSelector();
    renderBody();

    const v = st.getVideo ? st.getVideo() : null;
    if (v) syncTime(v);
  }

  function renderLangSelector() {
    if (!st.langSel) return;
    st.langSel.textContent = '';
    if (!st.tracks.length) {
      st.langSel.hidden = true;
      return;
    }
    st.langSel.hidden = false;
    st.tracks.forEach((tr) => {
      const label = tr.kind === 'asr' ? `${tr.name || tr.languageCode} (${T('tr_auto')})` : (tr.name || tr.languageCode);
      const opt = h('option', { value: trackKey(tr), text: label });
      st.langSel.appendChild(opt);
    });
    if (st.selectedKey && st.tracks.some((tr) => trackKey(tr) === st.selectedKey)) {
      st.langSel.value = st.selectedKey;
    }
  }

  function renderBody() {
    if (!st.bodyEl) return;
    st.bodyEl.textContent = '';

    if (st.loading) {
      st.bodyEl.appendChild(h('div', { class: 'ytx-tr-state', text: T('tr_loading') }));
      return;
    }
    if (st.error) {
      const retry = h('button', { type: 'button', class: 'ytx-tr-retry', text: T('tr_retry') });
      retry.addEventListener('click', forceReload);
      st.bodyEl.appendChild(h('div', { class: 'ytx-tr-state' }, h('p', { text: st.error }), retry));
      return;
    }
    if (!st.cues.length) {
      const reloadBtn = h('button', { type: 'button', class: 'ytx-tr-retry' }, icoReload(), h('span', { text: T('tr_reload') }));
      reloadBtn.addEventListener('click', forceReload);
      st.bodyEl.appendChild(h('div', { class: 'ytx-tr-state' }, h('p', { text: T('tr_empty') }), reloadBtn));
      return;
    }

    const q = st.search.trim().toLowerCase();
    const showTs = !st.S || !st.S.transcript || st.S.transcript.showTimestamps !== false;
    const frag = document.createDocumentFragment();
    let count = 0;

    st.cues.forEach((cue, idx) => {
      if (q && !cue.text.toLowerCase().includes(q)) return;
      count++;
      const row = h('div', { class: 'ytx-tr-row' + (idx === st.activeIdx ? ' active' : ''), 'data-idx': String(idx) });
      if (showTs) {
        row.appendChild(h('span', { class: 'ytx-tr-ts', text: fmtTime(cue.start) }));
      }
      row.appendChild(h('span', { class: 'ytx-tr-txt', text: cue.text }));
      row.addEventListener('click', () => {
        const sel = window.getSelection();
        if (sel && sel.toString().trim().length > 0) return;
        const v = st.getVideo ? st.getVideo() : null;
        if (v) {
          v.currentTime = cue.start;
          if (v.paused) v.play().catch(() => {});
        }
      });
      frag.appendChild(row);
    });

    if (!count) {
      st.bodyEl.appendChild(h('div', { class: 'ytx-tr-state', text: T('tr_no_match') }));
      return;
    }
    st.bodyEl.appendChild(frag);
  }

  async function copyAll() {
    if (!st.cues.length) return;
    const withTs = !st.S || !st.S.transcript || st.S.transcript.copyTimestamps !== false;
    const text = st.cues.map((c) => (withTs ? `[${fmtTime(c.start)}] ${c.text}` : c.text)).join('\n');
    const ok = await copyTextSafe(text);
    if (ok) {
      if (st.toast) st.toast(T('tr_copied'));
      if (st.copyBtn) {
        const prev = st.copyBtn.textContent;
        st.copyBtn.textContent = T('tr_copied_short');
        setTimeout(() => { if (st.copyBtn) st.copyBtn.textContent = prev; }, 1400);
      }
    } else if (st.toast) {
      st.toast(T('tr_copy_fail'));
    }
  }

  function buildPanel() {
    if (st.panel && st.panel.isConnected) return st.panel;
    const w = (st.S && st.S.transcript && st.S.transcript.width) || 380;

    const resizeHandle = h('div', { class: 'ytx-tr-resize', title: T('tr_resize') });
    let drag = null;
    resizeHandle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      drag = { startX: e.clientX, startW: st.panel.getBoundingClientRect().width };
      try { resizeHandle.setPointerCapture(e.pointerId); } catch (err) {}
    });
    resizeHandle.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const nextW = Math.min(680, Math.max(260, Math.round(drag.startW + (drag.startX - e.clientX))));
      st.panel.style.width = nextW + 'px';
      if (st.S && st.S.transcript) st.S.transcript.width = nextW;
    });
    resizeHandle.addEventListener('pointerup', () => {
      if (!drag) return;
      drag = null;
      if (st.S) try { if (chrome.runtime && chrome.runtime.id) YTX.save(st.S); } catch (e) {}
    });
    resizeHandle.addEventListener('pointercancel', () => { drag = null; });

    st.langSel = h('select', { class: 'ytx-tr-lang', 'aria-label': T('tr_lang_aria') });
    st.langSel.addEventListener('change', () => {
      const tr = st.tracks.find((x) => trackKey(x) === st.langSel.value);
      if (tr) loadTranscript(tr);
    });

    st.scrollBtn = h('button', { type: 'button', class: 'ytx-tr-iconbtn', title: T('tr_autoscroll'), 'aria-label': T('tr_autoscroll') }, icoScroll());
    const syncScrollBtn = () => {
      const on = !st.S || !st.S.transcript || st.S.transcript.autoScroll !== false;
      st.scrollBtn.classList.toggle('on', on);
    };
    syncScrollBtn();
    st.scrollBtn.addEventListener('click', () => {
      if (!st.S || !st.S.transcript) return;
      st.S.transcript.autoScroll = !st.S.transcript.autoScroll;
      syncScrollBtn();
      try { if (chrome.runtime && chrome.runtime.id) YTX.save(st.S); } catch (e) {}
    });

    st.copyTsBtn = h('button', { type: 'button', class: 'ytx-tr-iconbtn', title: T('tr_copy_ts'), 'aria-label': T('tr_copy_ts') }, icoClock());
    const syncCopyTsBtn = () => {
      const on = !st.S || !st.S.transcript || st.S.transcript.copyTimestamps !== false;
      st.copyTsBtn.classList.toggle('on', on);
      if (st.panel) st.panel.classList.toggle('ytx-tr-no-ts-copy', !on);
    };
    st.copyTsBtn.addEventListener('click', () => {
      if (!st.S || !st.S.transcript) return;
      st.S.transcript.copyTimestamps = st.S.transcript.copyTimestamps === false;
      syncCopyTsBtn();
      try { if (chrome.runtime && chrome.runtime.id) YTX.save(st.S); } catch (e) {}
    });

    const reloadHdrBtn = h('button', { type: 'button', class: 'ytx-tr-iconbtn', title: T('tr_reload'), 'aria-label': T('tr_reload') }, icoReload());
    reloadHdrBtn.addEventListener('click', forceReload);

    st.copyBtn = h('button', { type: 'button', class: 'ytx-tr-copy', text: T('tr_copy_all'), title: T('tr_copy_all') });
    st.copyBtn.addEventListener('click', copyAll);

    const closeBtn = h('button', { type: 'button', class: 'ytx-tr-iconbtn', title: T('ct_mini_close'), 'aria-label': T('ct_mini_close') }, icoClose());
    closeBtn.addEventListener('click', () => setOpen(false));

    st.searchEl = h('input', { type: 'search', class: 'ytx-tr-search', placeholder: T('tr_search_ph'), 'aria-label': T('tr_search_ph') });
    st.searchEl.addEventListener('input', () => {
      st.search = st.searchEl.value || '';
      renderBody();
    });

    st.bodyEl = h('div', { class: 'ytx-tr-body' });
    st.bodyEl.addEventListener('wheel', () => { st.userScrollingUntil = Date.now() + 4000; }, { passive: true });

    const header = h('div', { class: 'ytx-tr-hd' },
      h('div', { class: 'ytx-tr-title-row' },
        h('b', { text: T('tr_title') }),
        h('div', { class: 'ytx-tr-actions' }, reloadHdrBtn, st.scrollBtn, st.copyTsBtn, st.copyBtn, closeBtn)),
      h('div', { class: 'ytx-tr-tools' }, st.langSel, st.searchEl)
    );

    st.panel = h('aside', { id: 'ytx-transcript-panel', role: 'complementary', 'aria-label': T('tr_title') },
      resizeHandle, header, st.bodyEl
    );
    st.panel.style.width = w + 'px';
    syncCopyTsBtn();

    ['keydown', 'keyup', 'keypress'].forEach((ev) => {
      st.panel.addEventListener(ev, (e) => e.stopPropagation());
    });

    document.body.appendChild(st.panel);
    renderLangSelector();
    renderBody();
    return st.panel;
  }

  function removePanel() {
    if (st.panel) {
      st.panel.remove();
      st.panel = st.bodyEl = st.langSel = st.searchEl = st.copyBtn = st.scrollBtn = null;
    }
  }

  function setOpen(next) {
    st.open = !!next;
    if (st.open) {
      buildPanel();
      if (st.vid && !st.cues.length && !st.loading) loadTranscript();
    } else {
      removePanel();
    }
    if (st.onStateChange) st.onStateChange(st.open);
  }

  function toggle() {
    if (!st.S || !st.S.enabled || !st.S.transcript || !st.S.transcript.enabled) return;
    setOpen(!st.open);
  }

  function findCueIndex(t) {
    const cues = st.cues;
    if (!cues.length) return -1;
    let lo = 0, hi = cues.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (cues[mid].start <= t + 0.05) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (ans >= 0 && t <= cues[ans].end + 0.25) return ans;
    return -1;
  }

  function syncTime(v) {
    if (!st.open || !st.bodyEl || !v || !st.cues.length) return;
    const idx = findCueIndex(v.currentTime || 0);
    if (idx === st.activeIdx) return;
    const prevEl = st.bodyEl.querySelector('.ytx-tr-row.active');
    if (prevEl) prevEl.classList.remove('active');
    st.activeIdx = idx;
    if (idx >= 0) {
      const curEl = st.bodyEl.querySelector(`.ytx-tr-row[data-idx="${idx}"]`);
      if (curEl) {
        curEl.classList.add('active');
        const autoScroll = !st.S || !st.S.transcript || st.S.transcript.autoScroll !== false;
        if (autoScroll && Date.now() > st.userScrollingUntil) {
          curEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    }
  }

  function sync(S, vid, opts) {
    st.S = S;
    if (opts) {
      if (opts.getVideo) st.getVideo = opts.getVideo;
      if (opts.toast) st.toast = opts.toast;
      if (opts.onStateChange) st.onStateChange = opts.onStateChange;
    }

    const wanted = !!(S && S.enabled && S.transcript && S.transcript.enabled && location.pathname === '/watch' && vid && !document.fullscreenElement && !document.documentElement.classList.contains('ytx-popup-win'));
    if (!wanted) {
      if (st.open) setOpen(false);
      if (vid !== st.vid) {
        st.vid = null;
        st.tracks = [];
        st.cues = [];
        st.activeIdx = -1;
      }
      return;
    }

    if (st.panel && S.transcript) {
      st.panel.style.width = S.transcript.width + 'px';
      const copyTsOn = S.transcript.copyTimestamps !== false;
      st.panel.classList.toggle('ytx-tr-no-ts-copy', !copyTsOn);
      if (st.copyTsBtn) st.copyTsBtn.classList.toggle('on', copyTsOn);
    }

    if (vid !== st.vid) {
      st.vid = vid;
      st.loadSeq++;
      st.retryVid = vid;
      st.retryCount = 0;
      st.tracks = [];
      st.selectedKey = '';
      st.cues = [];
      st.activeIdx = -1;
      st.error = '';
      st.loading = false;
      st.search = '';
      if (st.searchEl) st.searchEl.value = '';
      renderLangSelector();
      renderBody();

      if (S.transcript.autoOpen && st.autoOpenVid !== vid) {
        st.autoOpenVid = vid;
        st.open = true;
        buildPanel();
        if (st.onStateChange) st.onStateChange(true);
      }
      if (st.open) loadTranscript();
    }
  }

  window.YTX_TRANSCRIPT = {
    sync,
    toggle,
    setOpen,
    isOpen: () => st.open,
    syncTime
  };
})();
