/* Local IndexedDB storage for Tubora Themes (installed themes, custom themes, favorites) */
(() => {
  'use strict';

  const DB_NAME = 'tubora_themes_db';
  const DB_VER = 1;
  const STORE_THEMES = 'themes';
  const STORE_META = 'meta';

  let dbPromise = null;
  let memThemes = [];
  let memFavs = [];

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('idb_unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_THEMES)) {
          db.createObjectStore(STORE_THEMES, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('idb_error'));
    });
    return dbPromise;
  }

  async function listInstalled() {
    try { const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_THEMES, 'readonly');
      const req = tx.objectStore(STORE_THEMES).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    }); } catch (e) { return memThemes.slice(); }
  }

  async function saveTheme(theme) {
    memThemes = [theme, ...memThemes.filter((x) => x.id !== theme.id)];
    try { const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_THEMES, 'readwrite');
      tx.objectStore(STORE_THEMES).put(theme);
      tx.oncomplete = () => resolve(theme);
      tx.onerror = () => reject(tx.error);
    }); } catch (e) { return theme; }
  }

  async function removeTheme(id) {
    memThemes = memThemes.filter((x) => x.id !== id);
    try { const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_THEMES, 'readwrite');
      tx.objectStore(STORE_THEMES).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    }); } catch (e) { return true; }
  }

  async function getFavorites() {
    try { const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('favorites');
      req.onsuccess = () => resolve(req.result && Array.isArray(req.result.ids) ? req.result.ids : []);
      req.onerror = () => reject(req.error);
    }); } catch (e) { return memFavs.slice(); }
  }

  async function setFavorites(ids) {
    memFavs = [...new Set(ids)];
    try { const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'favorites', ids: [...new Set(ids)] });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    }); } catch (e) { return true; }
  }

  window.YTX_THEME_DB = {
    listInstalled,
    saveTheme,
    removeTheme,
    getFavorites,
    setFavorites
  };
})();
