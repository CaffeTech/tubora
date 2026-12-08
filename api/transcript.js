/* Self-contained YouTube Transcript API module (cache, deduplication, json3/XML parsing) */
(() => {
  'use strict';

  const CACHE_MAX = 60;
  const TTL_OK_MS = 30 * 60 * 1000;
  const TTL_EMPTY_MS = 2 * 60 * 1000;

  const cache = new Map();
  const inflight = new Map();
  const pending = new Map();
  let reqSeq = 0;

  function capCache() {
    while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  }

  function decodeEntities(s) {
    return String(s || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  }

  function normalizeCues(raw) {
    if (!Array.isArray(raw) || !raw.length) return [];
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const cur = raw[i];
      if (!cur || !cur.text) continue;
      const next = raw[i + 1];
      const end = next && next.start > cur.start ? Math.min(cur.end, next.start) : cur.end;
      out.push({ start: cur.start, end: Math.max(cur.start + 0.15, end), text: cur.text });
    }
    return out;
  }

  function parseJson3(json) {
    const out = [];
    const events = Array.isArray(json && json.events) ? json.events : [];
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (!ev || !Array.isArray(ev.segs)) continue;
      const text = ev.segs.map((s) => (s && typeof s.utf8 === 'string' ? s.utf8 : '')).join('').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const start = (Number(ev.tStartMs) || 0) / 1000;
      const dur = (Number(ev.dDurationMs) || 2000) / 1000;
      out.push({ start, end: start + Math.max(0.2, dur), text });
    }
    return normalizeCues(out);
  }

  function parseXml(xmlText) {
    const out = [];
    try {
      const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
      const nodes = doc.querySelectorAll('text, p');
      nodes.forEach((n) => {
        const text = decodeEntities(n.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text) return;
        let start = Number(n.getAttribute('start'));
        let dur = Number(n.getAttribute('dur'));
        if (!Number.isFinite(start)) start = (Number(n.getAttribute('t')) || 0) / 1000;
        if (!Number.isFinite(dur)) dur = (Number(n.getAttribute('d')) || 2000) / 1000;
        out.push({ start, end: start + Math.max(0.2, dur), text });
      });
    } catch (e) {}
    return normalizeCues(out);
  }

  function parseRaw(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return [];
    try {
      const json = JSON.parse(raw);
      return parseJson3(json);
    } catch (e) {
      return parseXml(raw);
    }
  }

  function handleMessage(d) {
    if (!d || d.type !== 'tr-fetch-res') return false;
    const fn = pending.get(d.reqId);
    if (fn) {
      pending.delete(d.reqId);
      fn(d);
    }
    return true;
  }

  function requestInPage(payload) {
    return new Promise((resolve) => {
      const reqId = ++reqSeq;
      const timer = setTimeout(() => {
        pending.delete(reqId);
        resolve({ ok: false, code: 'network_error', tracks: [] });
      }, 12000);
      pending.set(reqId, (res) => {
        clearTimeout(timer);
        resolve(res || { ok: false, code: 'network_error', tracks: [] });
      });
      try {
        window.postMessage(Object.assign({ source: 'ytx-c', type: 'tr-fetch', reqId }, payload), '*');
      } catch (e) {
        clearTimeout(timer);
        pending.delete(reqId);
        resolve({ ok: false, code: 'network_error', tracks: [] });
      }
    });
  }

  async function fetchTranscript({ videoId, baseUrl, lang, kind, preferAuto, preferredLang }) {
    if (!/^[\w-]{11}$/.test(String(videoId || ''))) {
      return { ok: false, code: 'invalid_id', cues: [], tracks: [] };
    }
    const key = `${videoId}|${baseUrl || ''}|${lang || ''}|${kind || ''}`;
    const now = Date.now();
    const cached = cache.get(key);
    if (cached && (now - cached.ts) < (cached.ok ? TTL_OK_MS : TTL_EMPTY_MS)) {
      return Object.assign({ cached: true }, cached);
    }
    if (inflight.has(key)) return inflight.get(key);

    const task = (async () => {
      const res = await requestInPage({ videoId, baseUrl, lang, kind, preferAuto: !!preferAuto, preferredLang: preferredLang || 'en' });
      const tracks = Array.isArray(res.tracks) ? res.tracks : [];
      if (!res.ok) {
        return { ok: false, code: res.code || 'no_transcript', cues: [], tracks, ts: Date.now() };
      }

      const cues = res.format === 'cues' && Array.isArray(res.cues)
        ? normalizeCues(res.cues)
        : parseRaw(res.raw);

      if (!cues.length) {
        return { ok: false, code: 'no_transcript', cues: [], tracks, ts: Date.now() };
      }

      const okRes = {
        ok: true,
        videoId,
        lang: res.lang || lang || '',
        kind: res.kind || kind || '',
        tracks,
        cues,
        ts: Date.now()
      };
      capCache();
      cache.set(key, okRes);
      return okRes;
    })().finally(() => {
      inflight.delete(key);
    });

    inflight.set(key, task);
    return task;
  }

  function clearVideo(videoId) {
    for (const k of cache.keys()) {
      if (k.startsWith(videoId + '|')) cache.delete(k);
    }
  }

  function clearCache() {
    cache.clear();
  }

  window.YTX_TRANSCRIPT_API = {
    fetchTranscript,
    parseJson3,
    parseXml,
    handleMessage,
    clearVideo,
    clearCache
  };
})();
