/* Return YouTube Dislike (RYD) API client - independent module */
const YTX_RYD = (() => {
  'use strict';

  const API_URL = 'https://returnyoutubedislikeapi.com/votes?videoId=';
  const CACHE_KEY = 'ytx_ryd_cache';
  const TTL_OK_MS = 6 * 60 * 60 * 1000;   // 6 hours
  const TTL_404_MS = 15 * 60 * 1000;      // 15 minutes
  const MAX_ENTRIES = 300;

  const mem = new Map();
  const inflight = new Map();
  let rateLimitedUntil = 0;
  let saveTimer = null;

  async function initCache() {
    try {
      const res = await chrome.storage.local.get(CACHE_KEY);
      const obj = res && res[CACHE_KEY];
      if (!obj || typeof obj !== 'object') return;
      const now = Date.now();
      for (const [vid, val] of Object.entries(obj)) {
        if (!val || !Number.isFinite(val.ts)) continue;
        const ttl = val.ok ? TTL_OK_MS : TTL_404_MS;
        if (now - val.ts < ttl) mem.set(vid, val);
      }
    } catch (e) {}
  }

  function schedulePersist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        while (mem.size > MAX_ENTRIES) {
          mem.delete(mem.keys().next().value);
        }
        const obj = {};
        for (const [k, v] of mem.entries()) obj[k] = v;
        await chrome.storage.local.set({ [CACHE_KEY]: obj });
      } catch (e) {}
    }, 400);
  }

  const ready = initCache();

  async function fetchVotes(videoId, fetcher = fetch) {
    if (!/^[\w-]{11}$/.test(String(videoId || ''))) {
      return { ok: false, code: 'invalid_id', videoId: String(videoId || '') };
    }
    await ready;

    const now = Date.now();
    const cached = mem.get(videoId);
    if (cached && (now - cached.ts) < (cached.ok ? TTL_OK_MS : TTL_404_MS)) {
      return Object.assign({ cached: true }, cached);
    }

    if (now < rateLimitedUntil) {
      return { ok: false, code: 'rate_limit', status: 429, videoId, retryAfterMs: rateLimitedUntil - now };
    }

    if (inflight.has(videoId)) return inflight.get(videoId);

    const task = (async () => {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 8000);
      try {
        const res = await fetcher(API_URL + encodeURIComponent(videoId), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: ctl.signal
        });

        if (res.status === 429) {
          const retrySec = Number(res.headers && res.headers.get && res.headers.get('Retry-After'));
          const waitMs = Number.isFinite(retrySec) && retrySec > 0 ? Math.min(300000, retrySec * 1000) : 60000;
          rateLimitedUntil = Date.now() + waitMs;
          return { ok: false, code: 'rate_limit', status: 429, videoId };
        }

        if (res.status === 404) {
          const notFound = { ok: false, code: 'not_found', status: 404, videoId, ts: Date.now() };
          mem.set(videoId, notFound);
          schedulePersist();
          return notFound;
        }

        if (!res.ok) {
          return { ok: false, code: 'http_error', status: res.status, videoId };
        }

        let data;
        try {
          data = await res.json();
        } catch (e) {
          return { ok: false, code: 'invalid_response', videoId };
        }

        if (!data || typeof data !== 'object' || !Number.isFinite(data.dislikes) || data.dislikes < 0) {
          return { ok: false, code: 'invalid_response', videoId };
        }

        const likes = Number.isFinite(data.likes) && data.likes >= 0 ? Math.round(data.likes) : null;
        const dislikes = Math.round(data.dislikes);
        const out = {
          ok: true,
          videoId,
          likes,
          dislikes,
          rawLikes: Number.isFinite(data.rawLikes) ? data.rawLikes : null,
          rawDislikes: Number.isFinite(data.rawDislikes) ? data.rawDislikes : null,
          rating: Number.isFinite(data.rating) ? data.rating : null,
          viewCount: Number.isFinite(data.viewCount) ? data.viewCount : null,
          deleted: !!data.deleted,
          ts: Date.now()
        };
        mem.set(videoId, out);
        schedulePersist();
        return out;
      } catch (e) {
        return { ok: false, code: 'network_error', videoId };
      } finally {
        clearTimeout(timer);
        inflight.delete(videoId);
      }
    })();

    inflight.set(videoId, task);
    return task;
  }

  async function clearCache() {
    mem.clear();
    rateLimitedUntil = 0;
    try { await chrome.storage.local.remove(CACHE_KEY); } catch (e) {}
    return { ok: true };
  }

  return { fetchVotes, clearCache };
})();
