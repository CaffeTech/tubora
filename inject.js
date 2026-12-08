(() => {
  'use strict';
  const VIDEO_KEYS = ['adPlacements', 'playerAds'];
  const SLOT_KEYS = ['adSlots'];

  const enabled = () => {
    try { return localStorage.getItem('ytx_adblock') !== '0'; } catch (e) { return true; }
  };

  function stripOne(t) {
    let video = false;
    for (const k of VIDEO_KEYS) {
      if (k in t && t[k] && (!Array.isArray(t[k]) || t[k].length)) { delete t[k]; video = true; }
    }
    for (const k of SLOT_KEYS) {
      if (k in t) delete t[k];
    }
    return video;
  }

  function strip(o) {
    if (!o || typeof o !== 'object') return false;
    let video = false;
    if (Array.isArray(o)) {
      for (const item of o) video = strip(item) || video;
      return video;
    }
    if (o.playerResponse && typeof o.playerResponse === 'object') video = stripOne(o.playerResponse) || video;
    return stripOne(o) || video;
  }


  
  /* ---------- Transcript caption tracks & InnerTube non-web bridge (no PoToken required) ---------- */
  const tracksByVideo = new Map();
  const transcriptParamsByVideo = new Map();
  const timedtextCache = new Map();

  function parseCaptionTracksList(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((t) => t && typeof t.baseUrl === 'string' && t.baseUrl)
      .map((t) => ({
        baseUrl: t.baseUrl,
        languageCode: t.languageCode || '',
        name: (t.name && (t.name.simpleText || (t.name.runs && t.name.runs[0] && t.name.runs[0].text))) || t.languageCode || '',
        kind: t.kind || '',
        isTranslatable: !!t.isTranslatable
      }));
  }

  function indexCaptionsFromObj(o) {
    if (!o || typeof o !== 'object') return;
    const pr = o.playerResponse && typeof o.playerResponse === 'object' ? o.playerResponse : o;
    const vid = pr.videoDetails && pr.videoDetails.videoId;
    const list = pr.captions && pr.captions.playerCaptionsTracklistRenderer && pr.captions.playerCaptionsTracklistRenderer.captionTracks;
    if (vid && Array.isArray(list)) {
      while (tracksByVideo.size > 120) tracksByVideo.delete(tracksByVideo.keys().next().value);
      tracksByVideo.set(vid, parseCaptionTracksList(list));
    }
    try {
      const panels = o.engagementPanels || (o.contents && o.contents.engagementPanels);
      const curVid = (o.currentVideoEndpoint && o.currentVideoEndpoint.watchEndpoint && o.currentVideoEndpoint.watchEndpoint.videoId) || vid || '';
      if (Array.isArray(panels)) {
        for (const p of panels) {
          const ep = p && p.engagementPanelSectionListRenderer;
          if (!ep) continue;
          const params = ep.content && ep.content.continuationItemRenderer &&
            ep.content.continuationItemRenderer.continuationEndpoint &&
            ep.content.continuationItemRenderer.continuationEndpoint.getTranscriptEndpoint &&
            ep.content.continuationItemRenderer.continuationEndpoint.getTranscriptEndpoint.params;
          if (params) {
            const targetVid = curVid || '';
            if (targetVid) {
              while (transcriptParamsByVideo.size > 120) transcriptParamsByVideo.delete(transcriptParamsByVideo.keys().next().value);
              transcriptParamsByVideo.set(targetVid, params);
            }
          }
        }
      }
    } catch (e) {}
  }

  try {
    const nativeFetch = window.fetch;
    if (typeof nativeFetch === 'function') {
      window.fetch = function (input) {
        const p = nativeFetch.apply(this, arguments);
        try {
          const url = typeof input === 'string' ? input : (input && input.url) || '';
          if (url.includes('/api/timedtext')) {
            const u = new URL(url, location.origin);
            const v = u.searchParams.get('v');
            const lang = u.searchParams.get('lang') || '';
            if (v) {
              p.then((res) => res.clone().text()).then((txt) => {
                if (txt && txt.trim()) {
                  while (timedtextCache.size > 80) timedtextCache.delete(timedtextCache.keys().next().value);
                  timedtextCache.set(v + '|' + lang, txt);
                }
              }).catch(() => {});
            }
          }
        } catch (e) {}
        return p;
      };
    }
  } catch (e) {}

  const INNERTUBE_CLIENTS = [
    { clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 30, hl: 'en', gl: 'US' },
    { clientName: 'IOS', clientVersion: '20.10.4', deviceMake: 'Apple', deviceModel: 'iPhone16,2', osName: 'iPhone', osVersion: '18.3.2', hl: 'en', gl: 'US' },
    { clientName: 'MWEB', clientVersion: '2.20250213.01.00', hl: 'en', gl: 'US' }
  ];

  async function fetchInnerTubeTracks(videoId) {
    const apiKey = (window.ytcfg && typeof window.ytcfg.get === 'function' && window.ytcfg.get('INNERTUBE_API_KEY')) || '';
    const endpoint = '/youtubei/v1/player?prettyPrint=false' + (apiKey ? '&key=' + encodeURIComponent(apiKey) : '');
    for (const client of INNERTUBE_CLIENTS) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ videoId, context: { client } })
        });
        if (!res.ok) continue;
        const data = await res.json();
        const list = data && data.captions && data.captions.playerCaptionsTracklistRenderer && data.captions.playerCaptionsTracklistRenderer.captionTracks;
        const parsed = parseCaptionTracksList(list);
        if (parsed.length) return parsed;
      } catch (e) {}
    }
    return [];
  }

  function getCachedTracks(videoId) {
    let tracks = tracksByVideo.get(videoId) || [];
    if (!tracks.length) {
      try {
        const mp = document.getElementById('movie_player');
        const pr = mp && typeof mp.getPlayerResponse === 'function' ? mp.getPlayerResponse() : null;
        if (pr) { indexCaptionsFromObj(pr); tracks = tracksByVideo.get(videoId) || []; }
      } catch (e) {}
    }
    if (!tracks.length && window.ytInitialPlayerResponse) {
      try { indexCaptionsFromObj(window.ytInitialPlayerResponse); tracks = tracksByVideo.get(videoId) || []; } catch (e) {}
    }
    return tracks;
  }

  function pickBestTrack(tracks, req) {
    if (!tracks.length) return null;
    if (req.baseUrl) {
      const exact = tracks.find((t) => t.baseUrl === req.baseUrl);
      if (exact) return exact;
    }
    if (req.lang) {
      const wantLang = String(req.lang).toLowerCase();
      const wantKind = req.kind || '';
      const exact = tracks.find((t) => t.languageCode.toLowerCase() === wantLang && (!wantKind || t.kind === wantKind));
      if (exact) return exact;
      const byLang = tracks.find((t) => t.languageCode.toLowerCase() === wantLang || t.languageCode.toLowerCase().startsWith(wantLang.split('-')[0]));
      if (byLang) return byLang;
    }
    const pref = String(req.preferredLang || 'en').toLowerCase();
    const preferAuto = !!req.preferAuto;
    const score = (t) => {
      const lc = (t.languageCode || '').toLowerCase();
      const isAsr = t.kind === 'asr';
      let s = 0;
      if (lc === pref) s += 100;
      else if (lc.startsWith(pref.split('-')[0])) s += 60;
      if (preferAuto ? isAsr : !isAsr) s += 20;
      return s;
    };
    return tracks.slice().sort((a, b) => score(b) - score(a))[0];
  }

  async function tryFetchTimedTextUrl(baseUrl) {
    if (!baseUrl) return '';
    const variants = [];
    try {
      const u1 = new URL(baseUrl, location.origin); u1.searchParams.set('fmt', 'json3'); variants.push(u1.toString());
      const u2 = new URL(baseUrl, location.origin); u2.searchParams.set('fmt', 'srv3'); variants.push(u2.toString());
      variants.push(baseUrl);
    } catch (e) { variants.push(baseUrl); }
    for (const url of variants) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          const txt = await res.text();
          if (txt && txt.trim()) return txt;
        }
      } catch (e) {}
    }
    return '';
  }

  function extractInnertubeCues(data) {
    const out = [];
    try {
      const actions = Array.isArray(data && data.actions) ? data.actions : [];
      for (const act of actions) {
        const body = act && act.updateEngagementPanelAction && act.updateEngagementPanelAction.content &&
          act.updateEngagementPanelAction.content.transcriptRenderer &&
          act.updateEngagementPanelAction.content.transcriptRenderer.content &&
          act.updateEngagementPanelAction.content.transcriptRenderer.content.transcriptSearchPanelRenderer &&
          act.updateEngagementPanelAction.content.transcriptRenderer.content.transcriptSearchPanelRenderer.body;
        const segs = body && body.transcriptSegmentListRenderer && body.transcriptSegmentListRenderer.initialSegments;
        if (!Array.isArray(segs)) continue;
        for (const item of segs) {
          const seg = item && item.transcriptSegmentRenderer;
          if (!seg) continue;
          const start = (Number(seg.startMs) || 0) / 1000;
          const end = (Number(seg.endMs) || (Number(seg.startMs) + 2000)) / 1000;
          const runs = seg.snippet && seg.snippet.runs;
          const text = Array.isArray(runs) ? runs.map((r) => r.text || '').join('').replace(/\s+/g, ' ').trim() : '';
          if (text) out.push({ start, end: Math.max(start + 0.2, end), text });
        }
      }
    } catch (e) {}
    return out;
  }

  async function fetchTranscriptInPage(req) {
    const vid = req.videoId || '';
    if (!vid) {
      window.postMessage({ source: 'ytx', type: 'tr-fetch-res', reqId: req.reqId, ok: false, code: 'no_transcript', tracks: [] }, '*');
      return;
    }

    // 1. Primary: Non-web InnerTube player (ANDROID -> IOS -> MWEB) returns un-gated caption URLs without PoToken
    let tracks = await fetchInnerTubeTracks(vid);
    let webTracks = getCachedTracks(vid);
    if (!tracks.length && !webTracks.length) {
      await new Promise((r) => setTimeout(r, 350));
      tracks = await fetchInnerTubeTracks(vid);
      webTracks = getCachedTracks(vid);
    }
    if (!tracks.length) tracks = webTracks;

    if (tracks.length) {
      const chosen = pickBestTrack(tracks, req);
      if (chosen) {
        const raw = await tryFetchTimedTextUrl(chosen.baseUrl);
        if (raw) {
          window.postMessage({
            source: 'ytx', type: 'tr-fetch-res', reqId: req.reqId,
            ok: true, format: 'raw', raw, tracks,
            lang: chosen.languageCode, kind: chosen.kind
          }, '*');
          return;
        }
      }
    }

    // 2. Secondary: Native /youtubei/v1/get_transcript endpoint
    let params = transcriptParamsByVideo.get(vid);
    if (!params && window.ytInitialData) {
      const initVid = window.ytInitialData.currentVideoEndpoint && window.ytInitialData.currentVideoEndpoint.watchEndpoint && window.ytInitialData.currentVideoEndpoint.watchEndpoint.videoId;
      if (initVid === vid) {
        indexCaptionsFromObj(window.ytInitialData);
        params = transcriptParamsByVideo.get(vid);
      }
    }
    if (params && window.ytcfg && typeof window.ytcfg.get === 'function') {
      try {
        const ctx = window.ytcfg.get('INNERTUBE_CONTEXT');
        const key = window.ytcfg.get('INNERTUBE_API_KEY');
        if (ctx && key) {
          const res = await fetch('/youtubei/v1/get_transcript?prettyPrint=false&key=' + encodeURIComponent(key), {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ context: ctx, params })
          });
          if (res.ok) {
            const cues = extractInnertubeCues(await res.json());
            if (cues.length) {
              window.postMessage({
                source: 'ytx', type: 'tr-fetch-res', reqId: req.reqId,
                ok: true, format: 'cues', cues, tracks: tracks.length ? tracks : webTracks,
                lang: req.lang || (webTracks[0] && webTracks[0].languageCode) || '', kind: ''
              }, '*');
              return;
            }
          }
        }
      } catch (e) {}
    }

    // 3. Tertiary: Passive timedtext cache
    for (const [k, raw] of timedtextCache.entries()) {
      if (k.startsWith(vid + '|') && raw && raw.trim()) {
        window.postMessage({
          source: 'ytx', type: 'tr-fetch-res', reqId: req.reqId,
          ok: true, format: 'raw', raw, tracks: tracks.length ? tracks : webTracks,
          lang: k.split('|')[1] || '', kind: ''
        }, '*');
        return;
      }
    }

    window.postMessage({
      source: 'ytx', type: 'tr-fetch-res', reqId: req.reqId,
      ok: false, code: 'no_transcript', tracks: tracks.length ? tracks : webTracks
    }, '*');
  }

  /* ---------- Channel Blocker metadata bridge (reads YouTube's own loaded data, zero network requests) ---------- */
  const chByHandle = new Map();
  const chById = new Map();
  const chByVideo = new Map();
  const chCap = (m) => { while (m.size > 1200) m.delete(m.keys().next().value); };

  function saveChPair(id, handle, name, avatar) {
    if (!id && !handle) return;
    const hKey = handle ? handle.toLowerCase() : '';
    const prev = (id && chById.get(id)) || (hKey && chByHandle.get(hKey)) || {};
    const entry = {
      id: id || prev.id || '',
      handle: handle || prev.handle || '',
      name: name || prev.name || handle || id || '',
      avatar: avatar || prev.avatar || ''
    };
    if (entry.id) { chCap(chById); chById.set(entry.id, entry); }
    if (entry.handle) { chCap(chByHandle); chByHandle.set(entry.handle.toLowerCase(), entry); }
  }

  function indexChFromObj(o, depth = 0) {
    if (!o || typeof o !== 'object' || depth > 28) return;
    if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) indexChFromObj(o[i], depth + 1); return; }
    if (o.videoDetails && o.videoDetails.videoId && /^UC[\w-]{22}$/.test(o.videoDetails.channelId || '')) {
      saveChPair(o.videoDetails.channelId, '', o.videoDetails.author || '', '');
      chCap(chByVideo);
      chByVideo.set(o.videoDetails.videoId, chById.get(o.videoDetails.channelId));
    }
    if (o.videoId && (o.ownerText || o.longBylineText || o.shortBylineText)) {
      const txtObj = o.ownerText || o.longBylineText || o.shortBylineText;
      const run = txtObj && txtObj.runs && txtObj.runs[0];
      const be = run && run.navigationEndpoint && run.navigationEndpoint.browseEndpoint;
      if (be && /^UC[\w-]{22}$/.test(be.browseId || '')) {
        const hM = typeof be.canonicalBaseUrl === 'string' ? be.canonicalBaseUrl.match(/^\/(@[\w.-]+)/) : null;
        saveChPair(be.browseId, hM ? hM[1] : '', run.text || '', '');
        chCap(chByVideo);
        chByVideo.set(o.videoId, chById.get(be.browseId));
      }
    }
    if (o.contentId && /^lockup/.test(String(o.contentType || '')) || (o.contentId && o.metadata && o.rendererContext)) {
      const vid = o.contentId;
      const meta = o.metadata && o.metadata.lockupMetadataViewModel;
      const imgCmd = meta && meta.image && meta.image.decoratedAvatarViewModel && meta.image.decoratedAvatarViewModel.rendererContext && meta.image.decoratedAvatarViewModel.rendererContext.commandContext;
      const innertube = imgCmd && imgCmd.onTap && imgCmd.onTap.innertubeCommand && imgCmd.onTap.innertubeCommand.browseEndpoint;
      if (innertube && /^UC[\w-]{22}$/.test(innertube.browseId || '')) {
        const hM = typeof innertube.canonicalBaseUrl === 'string' ? innertube.canonicalBaseUrl.match(/^\/(@[\w.-]+)/) : null;
        saveChPair(innertube.browseId, hM ? hM[1] : '', '', '');
        if (/^[\w-]{11}$/.test(String(vid || ''))) {
          chCap(chByVideo);
          chByVideo.set(vid, chById.get(innertube.browseId));
        }
      }
    }
    const be = o.browseEndpoint || (o.navigationEndpoint && o.navigationEndpoint.browseEndpoint);
    if (be && /^UC[\w-]{22}$/.test(be.browseId || '') && typeof be.canonicalBaseUrl === 'string' && be.canonicalBaseUrl.startsWith('/@')) {
      const h = be.canonicalBaseUrl.slice(1).split(/[/?#]/)[0];
      if (h) {
        const nm = o.text || (o.runs && o.runs[0] && o.runs[0].text) || '';
        saveChPair(be.browseId, '@' + h.slice(1), nm, '');
      }
    }
    if (o.metadata && o.metadata.channelMetadataRenderer) {
      const cm = o.metadata.channelMetadataRenderer;
      if (/^UC[\w-]{22}$/.test(cm.externalId || '')) {
        const av = (cm.avatar && cm.avatar.thumbnails && cm.avatar.thumbnails[0] && cm.avatar.thumbnails[0].url) || '';
        const hM = typeof cm.vanityChannelUrl === 'string' ? cm.vanityChannelUrl.match(/\/(@[\w.-]+)/) : null;
        saveChPair(cm.externalId, hM ? hM[1] : '', cm.title || '', av);
      }
    }
    for (const k of Object.keys(o)) {
      if (k === 'adPlacements' || k === 'playerAds' || k === 'adSlots' || k === 'trackingParams' || k === 'loggingDirectives' || k === 'thumbnail' || k === 'responseContext') continue;
      const v = o[k];
      if (v && typeof v === 'object') indexChFromObj(v, depth + 1);
    }
  }

  function lookupOne(req) {
    let info = null;
    if (req.id && chById.has(req.id)) info = chById.get(req.id);
    if (!info && req.videoId && chByVideo.has(req.videoId)) info = chByVideo.get(req.videoId);
    if (!info && req.handle && chByHandle.has(req.handle.toLowerCase())) info = chByHandle.get(req.handle.toLowerCase());
    if (!info && req.videoId) {
      const mp = document.getElementById('movie_player');
      try {
        const vd = mp && typeof mp.getVideoData === 'function' ? mp.getVideoData() : null;
        if (vd && vd.video_id === req.videoId && /^UC[\w-]{22}$/.test(vd.ucid || '')) {
          info = { id: vd.ucid, name: vd.author || '', handle: req.handle || '', avatar: '' };
        }
      } catch (e) {}
    }
    return info ? Object.assign({}, info) : null;
  }

  function resolveChannelInfo(req) {
    window.postMessage({ source: 'ytx', type: 'ch-res', reqId: req.reqId, info: lookupOne(req) }, '*');
  }

  function resolveBatch(req) {
    const out = (Array.isArray(req.items) ? req.items : []).map((it) => ({ key: it.key, info: lookupOne(it) }));
    window.postMessage({ source: 'ytx', type: 'ch-batch-res', reqId: req.reqId, items: out }, '*');
  }

  let initialData;
  try {
    Object.defineProperty(window, 'ytInitialData', {
      configurable: true,
      enumerable: true,
      get: () => initialData,
      set: (v) => { try { indexChFromObj(v, 0); indexCaptionsFromObj(v); } catch (e) {} initialData = v; }
    });
  } catch (e) {}

  function prune(o) {
    try { indexChFromObj(o, 0); indexCaptionsFromObj(o); } catch (e) {}
    if (strip(o)) {
      try { window.postMessage({ source: 'ytx', type: 'ad' }, '*'); } catch (e) {}
    }
    return o;
  }

  const nativeParse = JSON.parse;
  JSON.parse = function () {
    const r = nativeParse.apply(this, arguments);
    if (r && typeof r === 'object') {
      try {
        if (enabled()) {
          if ('adPlacements' in r || 'playerAds' in r || 'adSlots' in r || r.playerResponse) prune(r);
          else if (r.videoDetails || r.metadata || r.contents) { indexChFromObj(r, 0); indexCaptionsFromObj(r); }
        } else if (r.videoDetails || r.metadata || r.contents || r.playerResponse) {
          indexChFromObj(r, 0); indexCaptionsFromObj(r);
        }
      } catch (e) {}
    }
    return r;
  };

  const nativeJson = Response.prototype.json;
  Response.prototype.json = function () {
    const p = nativeJson.apply(this, arguments);
    if (!/\/youtubei\/v1\/(player|next|browse|search|reel)/.test(this.url)) return p;
    return p.then((d) => { try { if (enabled()) prune(d); else { indexChFromObj(d, 0); indexCaptionsFromObj(d); } } catch (e) {} return d; });
  };

  let initial;
  try {
    Object.defineProperty(window, 'ytInitialPlayerResponse', {
      configurable: true,
      enumerable: true,
      get: () => initial,
      set: (v) => { try { if (enabled()) prune(v); else { indexChFromObj(v, 0); indexCaptionsFromObj(v); } } catch (e) {} initial = v; }
    });
  } catch (e) {}

  /* ---------- preferred quality bridge ----------
     The player API only exists in the page's own JS world, which is where this file runs.
     content.js asks through window.postMessage and gets the result back the same way. */
  const QL = { tiny: 144, small: 240, medium: 360, large: 480, hd720: 720, hd1080: 1080, hd1440: 1440, hd2160: 2160, hd2880: 2880, highres: 4320 };

  function qOptions(p) {
    const list = [];
    try {
      const data = typeof p.getAvailableQualityData === 'function' ? p.getAvailableQualityData() : null;
      (Array.isArray(data) ? data : []).forEach((d) => {
        if (!d || d.isPlayable === false || !d.quality || d.quality === 'auto') return;
        const label = String(d.qualityLabel || '');
        const hm = /(\d{3,4})p/.exec(label), fm = /p(\d{2,3})/.exec(label);
        const height = hm ? Number(hm[1]) : QL[d.quality];
        if (!height) return;
        list.push({ quality: d.quality, height, fps: fm ? Number(fm[1]) : 30, label, formatId: d.formatId });
      });
    } catch (e) {}
    if (!list.length) {
      try {
        (p.getAvailableQualityLevels() || []).forEach((q) => {
          if (QL[q]) list.push({ quality: q, height: QL[q], fps: 30, label: '', formatId: null });
        });
      } catch (e) {}
    }
    return list;
  }

  function qPick(list, cfg, curH) {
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


  /* ---------- Tubora 1.0.0-release Playlist Bridge (MAIN world) ---------- */
  function plParseDur(text) {
    if (typeof text === 'number' && Number.isFinite(text) && text >= 0) return Math.round(text);
    if (typeof text !== 'string') return null;
    const clean = text.trim();
    if (!/^\d+(?::\d{1,2}){1,2}$/.test(clean)) return null;
    const parts = clean.split(':').map(Number);
    if (parts.some((n) => !Number.isFinite(n))) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }

  function plGetData(el) {
    if (!el) return null;
    return el.data || (el.__data && el.__data.data) || null;
  }

  function plExtractOfficialPct(d, el) {
    try {
      const ovs = d && d.thumbnailOverlays;
      if (Array.isArray(ovs)) {
        for (const o of ovs) {
          const r = o && o.thumbnailOverlayResumePlaybackRenderer;
          if (r && typeof r.percentDurationWatched === 'number') return r.percentDurationWatched;
        }
      }
    } catch (e) {}
    try {
      const bar = el && el.querySelector('#progress');
      if (bar && bar.style && bar.style.width) {
        const w = parseFloat(bar.style.width);
        if (Number.isFinite(w)) return w;
      }
    } catch (e) {}
    return 0;
  }

  function plText(node) {
    if (!node) return '';
    if (typeof node === 'string') return node;
    if (typeof node.simpleText === 'string') return node.simpleText;
    if (Array.isArray(node.runs)) return node.runs.map((r) => (r && r.text) || '').join('');
    return '';
  }

  function plHasEditEndpoint(d) {
    try {
      const items = d && d.menu && d.menu.menuRenderer && d.menu.menuRenderer.items;
      if (!Array.isArray(items)) return false;
      return items.some((it) => {
        const ep = it && it.menuServiceItemRenderer && it.menuServiceItemRenderer.serviceEndpoint;
        return !!(ep && ep.playlistEditEndpoint);
      });
    } catch (e) { return false; }
  }

  function plInspect(req) {
    const mode = req.mode === 'watch' ? 'watch' : 'page';
    const listId = String(req.listId || '');
    const items = [];
    let isEditable = false;
    let hasMore = false;
    let totalDeclared = null;

    if (mode === 'page') {
      const browse = document.querySelector('ytd-browse[page-subtype="playlist"]:not([hidden])') || document.querySelector('ytd-browse:not([hidden])') || document;
      const listEl = browse.querySelector('ytd-playlist-video-list-renderer');
      const headerEl = browse.querySelector('ytd-playlist-header-renderer');
      const headerData = plGetData(headerEl);
      if (headerData && typeof headerData.isEditable === 'boolean') isEditable = headerData.isEditable;
      if (headerData && headerData.numVideosText) {
        const m = plText(headerData.numVideosText).replace(/[^\d]/g, '');
        if (m) totalDeclared = Number(m);
      }
      if (listEl) {
        hasMore = !!listEl.querySelector('ytd-continuation-item-renderer');
        const rows = listEl.querySelectorAll('ytd-playlist-video-renderer');
        rows.forEach((el, idx) => {
          const d = plGetData(el) || {};
          const vid = d.videoId || '';
          const setVideoId = d.setVideoId || '';
          if (setVideoId && plHasEditEndpoint(d)) isEditable = true;
          let dur = d.lengthSeconds != null ? Number(d.lengthSeconds) : null;
          if (!Number.isFinite(dur) || dur <= 0) {
            const txt = plText(d.lengthText) || (el.querySelector('#text.ytd-thumbnail-overlay-time-status-renderer, badge-shape .yt-badge-shape__text') || {}).textContent || '';
            dur = plParseDur(txt);
          }
          const isPlayable = d.isPlayable !== false && !el.querySelector('[is-unplayable]');
          const pct = plExtractOfficialPct(d, el);
          const title = plText(d.title) || (el.querySelector('#video-title') || {}).textContent || '';
          items.push({
            index: idx,
            videoId: vid,
            setVideoId,
            title: title.trim(),
            durationSec: Number.isFinite(dur) && dur > 0 ? dur : null,
            isPlayable,
            officialPercent: pct,
            officialWatched: pct >= 85
          });
        });
      }
      if (totalDeclared == null) {
        const meta = browse.querySelector('yt-content-metadata-view-model');
        if (meta) {
          const m = (meta.textContent || '').match(/(\d[\d.,]*)\s+(?:videos|vídeos|vidéos|Videos|video|видео|本)/i);
          if (m) totalDeclared = Number(m[1].replace(/[^\d]/g, ''));
        }
      }
    } else {
      const panel = document.querySelector('ytd-watch-flexy ytd-playlist-panel-renderer#playlist:not([hidden])') || document.querySelector('ytd-playlist-panel-renderer#playlist');
      const panelData = plGetData(panel);
      if (panelData && typeof panelData.totalVideos === 'number') totalDeclared = panelData.totalVideos;
      if (panelData && typeof panelData.isEditable === 'boolean') isEditable = panelData.isEditable;
      if (panel) {
        hasMore = !!panel.querySelector('ytd-continuation-item-renderer');
        const rows = panel.querySelectorAll('ytd-playlist-panel-video-renderer');
        rows.forEach((el, idx) => {
          const d = plGetData(el) || {};
          const vid = d.videoId || '';
          const setVideoId = d.setVideoId || '';
          if (setVideoId && plHasEditEndpoint(d)) isEditable = true;
          let dur = d.lengthSeconds != null ? Number(d.lengthSeconds) : null;
          if (!Number.isFinite(dur) || dur <= 0) {
            const txt = plText(d.lengthText) || (el.querySelector('#text.ytd-thumbnail-overlay-time-status-renderer, badge-shape .yt-badge-shape__text') || {}).textContent || '';
            dur = plParseDur(txt);
          }
          const isPlayable = d.isPlayable !== false;
          const pct = plExtractOfficialPct(d, el);
          const selected = !!d.selected || el.hasAttribute('selected');
          const title = plText(d.title) || (el.querySelector('#video-title') || {}).textContent || '';
          items.push({
            index: idx,
            videoId: vid,
            setVideoId,
            title: title.trim(),
            durationSec: Number.isFinite(dur) && dur > 0 ? dur : null,
            isPlayable,
            officialPercent: pct,
            officialWatched: pct >= 85,
            selected
          });
        });
      }
    }

    if (listId === 'WL' || listId === 'LL' || /^RD/.test(listId)) {
      if (/^RD/.test(listId)) isEditable = false;
    }

    window.postMessage({
      source: 'ytx',
      type: 'pl-inspect-res',
      reqId: req.reqId,
      ok: true,
      data: { playlistId: listId, mode, isEditable, hasMore, totalDeclared, items }
    }, '*');
  }

  function plReadCookie(name) {
    const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
    return m ? decodeURIComponent(m[1]) : '';
  }

  async function plSapisidHash(sapisid, origin) {
    const ts = Math.floor(Date.now() / 1000);
    const input = ts + ' ' + sapisid + ' ' + origin;
    const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(input));
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return 'SAPISIDHASH ' + ts + '_' + hex;
  }

  async function plEdit(req) {
    const replyEdit = (ok, extra = {}) => {
      window.postMessage(Object.assign({ source: 'ytx', type: 'pl-edit-res', reqId: req.reqId, ok }, extra), '*');
    };
    const playlistId = String(req.playlistId || '');
    const actions = Array.isArray(req.actions) ? req.actions : [];
    if (!/^[\w-]{2,100}$/.test(playlistId) || !actions.length) {
      replyEdit(false, { reason: 'invalid_params' });
      return;
    }
    const apiKey = (window.ytcfg && typeof window.ytcfg.get === 'function' && window.ytcfg.get('INNERTUBE_API_KEY')) || '';
    const ctx = (window.ytcfg && typeof window.ytcfg.get === 'function' && window.ytcfg.get('INNERTUBE_CONTEXT')) || null;
    const sapisid = plReadCookie('SAPISID') || plReadCookie('__Secure-3PAPISID') || plReadCookie('__Secure-1PAPISID');
    if (!apiKey || !ctx || !sapisid) {
      replyEdit(false, { reason: 'auth_missing' });
      return;
    }
    const authUser = String((window.ytcfg && typeof window.ytcfg.get === 'function' && window.ytcfg.get('SESSION_INDEX')) || '0');
    const chunkSize = req.op === 'reverse' ? 15 : 25;
    let applied = 0;

    try {
      const authHeader = await plSapisidHash(sapisid, location.origin);
      const endpoint = '/youtubei/v1/browse/edit_playlist?prettyPrint=false&key=' + encodeURIComponent(apiKey);
      for (let i = 0; i < actions.length; i += chunkSize) {
        const chunk = actions.slice(i, i + chunkSize);
        const res = await fetch(endpoint, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': authHeader,
            'X-Origin': location.origin,
            'X-Goog-AuthUser': authUser
          },
          body: JSON.stringify({ context: ctx, playlistId, actions: chunk })
        });
        if (!res.ok) {
          replyEdit(false, { reason: res.status === 401 || res.status === 403 ? 'unauthorized' : 'http_error', status: res.status, appliedCount: applied });
          return;
        }
        const json = await res.json();
        if (!json || (json.status && json.status !== 'STATUS_SUCCEEDED')) {
          replyEdit(false, { reason: 'api_rejected', apiStatus: json && json.status, appliedCount: applied });
          return;
        }
        applied += chunk.length;
      }
      replyEdit(true, { appliedCount: applied });
    } catch (err) {
      replyEdit(false, { reason: 'network_error', appliedCount: applied });
    }
  }

  const reply = (m) => { try { window.postMessage(Object.assign({ source: 'ytx', type: 'q-res' }, m), '*'); } catch (e) {} };

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.source !== 'ytx-c') return;
    if (d.type === 'ch-resolve') { resolveChannelInfo(d); return; }
    if (d.type === 'ch-batch') { resolveBatch(d); return; }
    if (d.type === 'tr-fetch') { fetchTranscriptInPage(d); return; }
    if (d.type === 'pl-inspect') { plInspect(d); return; }
    if (d.type === 'pl-edit') { plEdit(d); return; }
    if (d.type !== 'q-set') return;
    const vid = d.vid;
    const p = document.getElementById('movie_player');
    if (!p) { reply({ vid, status: 'wait' }); return; }
    if (typeof p.getAvailableQualityLevels !== 'function' && typeof p.getAvailableQualityData !== 'function') { reply({ vid, status: 'noapi' }); return; }
    const list = qOptions(p);
    let curH = 0;
    try { curH = QL[p.getPlaybackQuality()] || 0; } catch (err) {}
    const t = list.length ? qPick(list, d.cfg || {}, curH) : null;
    if (!t) { reply({ vid, status: 'wait' }); return; }
    const ambiguous = list.filter((x) => x.quality === t.quality).length > 1;   // 30 and 60 fps share a quality name
    try {
      if (typeof p.setPlaybackQualityRange === 'function') p.setPlaybackQualityRange(t.quality, t.quality, t.formatId || undefined);
      if (typeof p.setPlaybackQuality === 'function') p.setPlaybackQuality(t.quality);
    } catch (err) {}
    reply({ vid, status: 'set', quality: t.quality });
    setTimeout(() => {
      let cur = '';
      try { cur = p.getPlaybackQuality(); } catch (err) {}
      reply({ vid, status: 'verify', ok: cur === t.quality && !ambiguous, current: cur });
    }, 1800);
  });
})();
