importScripts('api/ryd.js');

const API = 'https://sponsor.ajay.app/api/skipSegments/';
const VALID_CATS = ['sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'preview', 'filler', 'music_offtopic'];

async function fetchSegments({ prefix, videoId, categories }) {
  const cats = Array.isArray(categories) ? categories.filter((c) => VALID_CATS.includes(c)) : [];
  if (!/^[0-9a-f]{4}$/.test(prefix) || !/^[\w-]{11}$/.test(videoId) || !cats.length) return { segments: [] };

  const url = API + prefix +
    '?categories=' + encodeURIComponent(JSON.stringify(cats)) +
    '&actionTypes=' + encodeURIComponent('["skip"]');

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) return { segments: [] };
    const data = await res.json();
    const entry = Array.isArray(data) ? data.find((x) => x.videoID === videoId) : null;
    const segments = ((entry && entry.segments) || [])
      .filter((s) => Array.isArray(s.segment) && s.segment[1] > s.segment[0])
      .map((s) => ({ start: s.segment[0], end: s.segment[1], category: s.category, uuid: s.UUID }))
      .sort((a, b) => a.start - b.start);
    return { segments };
  } catch (e) {
    return { segments: [] };
  } finally {
    clearTimeout(timer);
  }
}

const localDay = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const num = (v) => (Number.isFinite(v) && v > 0 && v < 1e6 ? v : 0);

let chain = Promise.resolve();
function addStat(m) {
  chain = chain.then(async () => {
    const { stats } = await chrome.storage.local.get('stats');
    const s = stats || { ads: 0, segments: 0, seconds: 0, daily: {} };
    s.daily = s.daily || {};
    const day = localDay();
    const d = s.daily[day] || { ads: 0, segments: 0, seconds: 0 };
    const add = { ads: num(m.ads), segments: num(m.segments), seconds: num(m.seconds) };
    for (const k of Object.keys(add)) { s[k] = (s[k] || 0) + add[k]; d[k] += add[k]; }
    s.daily[day] = d;
    const keys = Object.keys(s.daily).sort();
    while (keys.length > 90) delete s.daily[keys.shift()];
    await chrome.storage.local.set({ stats: s });
  }).catch(() => {});
}


/* ---------- Popup Player (independent browser window, persisted in session storage) ---------- */
const POPUP_SIZES = { small: [480, 270], medium: [640, 360], large: [854, 480] };
const POPUP_KEY = 'popupPlayerWin';
let popupMem = { winId: null, tabId: null };
let popupQueue = Promise.resolve();

const enqueuePopup = (fn) => {
  const p = popupQueue.then(fn, fn);
  popupQueue = p.catch(() => {});
  return p;
};

async function getStoredPopup() {
  if (chrome.storage && chrome.storage.session) {
    try {
      const res = await chrome.storage.session.get(POPUP_KEY);
      const d = res && res[POPUP_KEY];
      if (d && Number.isInteger(d.winId)) {
        popupMem = { winId: d.winId, tabId: Number.isInteger(d.tabId) ? d.tabId : null };
        return popupMem;
      }
      popupMem = { winId: null, tabId: null };
      return popupMem;
    } catch (e) {}
  }
  return popupMem;
}

async function setStoredPopup(winId, tabId) {
  popupMem = { winId: Number.isInteger(winId) ? winId : null, tabId: Number.isInteger(tabId) ? tabId : null };
  if (chrome.storage && chrome.storage.session) {
    try { await chrome.storage.session.set({ [POPUP_KEY]: popupMem }); } catch (e) {}
  }
}

async function clearStoredPopup() {
  popupMem = { winId: null, tabId: null };
  if (chrome.storage && chrome.storage.session) {
    try { await chrome.storage.session.remove(POPUP_KEY); } catch (e) {}
  }
}

async function resolveValidPopup() {
  const stored = await getStoredPopup();
  if (stored.winId == null) return null;
  try {
    const win = await chrome.windows.get(stored.winId, { populate: true });
    if (!win || win.id == null) { await clearStoredPopup(); return null; }
    let tabId = stored.tabId;
    const tabs = Array.isArray(win.tabs) ? win.tabs : [];
    if (tabId != null) {
      const stillInWin = tabs.some((t) => t.id === tabId);
      if (!stillInWin) {
        try { await chrome.tabs.get(tabId); } catch (e) { tabId = null; }
      }
    }
    if (tabId == null && tabs.length && tabs[0].id != null) {
      tabId = tabs[0].id;
      await setStoredPopup(win.id, tabId);
    }
    if (tabId == null) { await clearStoredPopup(); return null; }
    return { winId: win.id, tabId };
  } catch (e) {
    await clearStoredPopup();
    return null;
  }
}

chrome.windows.onRemoved.addListener((winId) => {
  enqueuePopup(async () => {
    const stored = await getStoredPopup();
    if (stored.winId === winId) await clearStoredPopup();
  });
});

if (chrome.tabs && chrome.tabs.onRemoved) {
  chrome.tabs.onRemoved.addListener((tabId) => {
    enqueuePopup(async () => {
      const stored = await getStoredPopup();
      if (stored.tabId === tabId) await clearStoredPopup();
    });
  });
}

async function getPopupState() {
  const valid = await resolveValidPopup();
  return { open: !!valid };
}

function openPopupPlayer(msg) {
  return enqueuePopup(async () => {
    const { videoId, time } = msg || {};
    if (!/^[\w-]{11}$/.test(String(videoId || ''))) return { ok: false, error: 'invalid_video' };
    const t = Math.max(0, Math.floor(Number(time) || 0));
    const { settings } = await chrome.storage.local.get('settings');
    const pp = (settings && settings.popupPlayer) || {};
    const preset = POPUP_SIZES[pp.size];
    const width = preset ? preset[0] : Math.min(1920, Math.max(320, Math.round(Number(pp.width) || 640)));
    const height = preset ? preset[1] : Math.min(1080, Math.max(200, Math.round(Number(pp.height) || 360)));
    const url = `https://www.youtube.com/watch?v=${videoId}&t=${t}s&ytx_popup=1`;

    const existing = await resolveValidPopup();
    if (existing) {
      try {
        await chrome.tabs.update(existing.tabId, { url });
        await chrome.windows.update(existing.winId, { focused: true, width, height });
        return { ok: true, reused: true };
      } catch (e) {
        await clearStoredPopup();
      }
    }
    try {
      const win = await chrome.windows.create({ url, type: 'popup', width, height, focused: true });
      const winId = win && win.id != null ? win.id : null;
      const tabId = win && win.tabs && win.tabs[0] ? win.tabs[0].id : null;
      if (winId != null) await setStoredPopup(winId, tabId);
      return { ok: true, reused: false };
    } catch (e) {
      await clearStoredPopup();
      return { ok: false, error: 'create_failed' };
    }
  });
}

function closePopupPlayer() {
  return enqueuePopup(async () => {
    const existing = await resolveValidPopup();
    if (!existing) {
      await clearStoredPopup();
      return { ok: true };
    }
    await clearStoredPopup();
    try { await chrome.windows.remove(existing.winId); } catch (e) {}
    return { ok: true };
  });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || sender.id !== chrome.runtime.id) return false;
  if (msg.type === 'segments') {
    fetchSegments(msg).then(sendResponse);
    return true;
  }
  if (msg.type === 'dislikes') {
    YTX_RYD.fetchVotes(msg.videoId).then(sendResponse);
    return true;
  }
  if (msg.type === 'clearDislikeCache') {
    YTX_RYD.clearCache().then(sendResponse);
    return true;
  }
  if (msg.type === 'openPopupPlayer') {
    openPopupPlayer(msg).then(sendResponse);
    return true;
  }
  if (msg.type === 'closePopupPlayer') {
    closePopupPlayer().then(sendResponse);
    return true;
  }
  if (msg.type === 'getPopupState') {
    getPopupState().then(sendResponse);
    return true;
  }
  if (msg.type === 'stat') {
    addStat(msg);
  }
  return false;
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
});

// O Chrome exige URL https:// para setUninstallURL (arquivos locais são removidos ao desinstalar).
// Ao hospedar goodbye.html, preencha UNINSTALL_URL para abri-la automaticamente na remoção.
const UNINSTALL_URL = '';
if (UNINSTALL_URL && UNINSTALL_URL.startsWith('https://') && chrome.runtime.setUninstallURL) {
  try { chrome.runtime.setUninstallURL(UNINSTALL_URL); } catch (e) {}
}
