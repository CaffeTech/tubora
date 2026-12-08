/* Tubora 1.0.0-release — Playlist Upgrade */
(() => {
  'use strict';

  const STORAGE_KEY = 'ytx_playlist_watched';
  const MAX_LISTS = 60;
  const MAX_VIDS_PER_LIST = 1000;

  const st = {
    S: null,
    toast: null,
    getVideo: null,
    mode: null,
    listId: '',
    vid: '',
    lastInspectAt: 0,
    lastDomCount: -1,
    inspecting: false,
    reqSeq: 0,
    pending: new Map(),
    data: null, // { playlistId, mode, isEditable, hasMore, totalDeclared, items }
    watchedStore: {},
    selected: new Set(), // setVideoId || videoId + ':' + index
    videoEl: null,
    lastTimeUpdate: 0,
    barEl: null,
    watchBarEl: null,
    modalEl: null,
    busy: false
  };

  /* ---------- Pure helpers (also usable in unit tests) ---------- */
  function formatDuration(totalSec) {
    if (!Number.isFinite(totalSec) || totalSec < 0) return '0s';
    const s = Math.round(totalSec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return m > 0 ? `${h}h ${m}min` : `${h}h`;
    if (m > 0) return sec > 0 ? `${m}min ${sec}s` : `${m}min`;
    return `${sec}s`;
  }

  function computeStats(items, watchedMap = {}, speed = 1) {
    const list = Array.isArray(items) ? items : [];
    const total = list.length;
    let totalSec = 0;
    let durCount = 0;
    let ytWatched = 0;
    let tbWatched = 0;
    let remSec = 0;
    let remUnknown = 0;

    for (const item of list) {
      const hasDur = Number.isFinite(item.durationSec) && item.durationSec > 0;
      if (hasDur) {
        totalSec += item.durationSec;
        durCount++;
      }
      const isYt = !!item.officialWatched;
      const isTb = !isYt && !!(item.videoId && watchedMap[item.videoId]);
      if (isYt) ytWatched++;
      else if (isTb) tbWatched++;
      else {
        if (hasDur) remSec += item.durationSec;
        else remUnknown++;
      }
    }

    const watchedTotal = ytWatched + tbWatched;
    const remainingCount = Math.max(0, total - watchedTotal);
    const unknownDur = total - durCount;
    const avgSec = durCount > 0 ? Math.round(totalSec / durCount) : null;
    const progressPct = total > 0 ? Math.round((watchedTotal / total) * 100) : 0;
    const spd = Number.isFinite(speed) && speed > 0 ? speed : 1;
    const speedSec = spd !== 1 && remSec > 0 ? Math.round(remSec / spd) : null;

    return {
      total,
      durCount,
      unknownDur,
      totalSec,
      avgSec,
      ytWatched,
      tbWatched,
      watchedTotal,
      remainingCount,
      remSec,
      remUnknown,
      progressPct,
      speedSec
    };
  }

  function computeWatchRemaining(items, currentVid, currentTime = 0, speed = 1) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return { pos: 0, total: 0, remSec: 0, unknownDur: 0, speedSec: null };
    let idx = list.findIndex((x) => x.selected);
    if (idx < 0 && currentVid) idx = list.findIndex((x) => x.videoId === currentVid);
    if (idx < 0) idx = 0;

    let remSec = 0;
    let unknownDur = 0;
    for (let i = idx; i < list.length; i++) {
      const it = list[i];
      if (Number.isFinite(it.durationSec) && it.durationSec > 0) {
        if (i === idx && Number.isFinite(currentTime) && currentTime > 0) {
          remSec += Math.max(0, it.durationSec - Math.min(it.durationSec, Math.floor(currentTime)));
        } else {
          remSec += it.durationSec;
        }
      } else {
        unknownDur++;
      }
    }

    const spd = Number.isFinite(speed) && speed > 0 ? speed : 1;
    const speedSec = spd !== 1 && remSec > 0 ? Math.round(remSec / spd) : null;
    return {
      pos: idx + 1,
      total: list.length,
      remSec,
      unknownDur,
      speedSec
    };
  }

  function buildReverseActions(items) {
    const list = Array.isArray(items) ? items : [];
    if (list.length < 2) return [];
    const firstId = list[0].setVideoId;
    if (!firstId) return [];
    const actions = [];
    for (let i = list.length - 1; i >= 1; i--) {
      if (!list[i].setVideoId) return [];
      actions.push({
        action: 'ACTION_MOVE_VIDEO_BEFORE',
        setVideoId: list[i].setVideoId,
        movedSetVideoIdSuccessor: firstId
      });
    }
    return actions;
  }

  /* ---------- DOM & Storage helpers ---------- */
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    if (props) {
      for (const k in props) {
        if (k === 'text') e.textContent = props[k];
        else if (k === 'class') e.className = props[k];
        else if (k === 'disabled') { if (props[k]) e.disabled = true; }
        else e.setAttribute(k, props[k]);
      }
    }
    kids.forEach((c) => { if (c) e.appendChild(c); });
    return e;
  }

  function t(key, vars) {
    return (typeof YTX !== 'undefined' && st.S) ? YTX.t(st.S, key, vars) : key;
  }

  function itemKey(it) {
    return it.setVideoId || `${it.videoId}:${it.index}`;
  }

  async function loadWatchedStore() {
    try {
      const res = await chrome.storage.local.get(STORAGE_KEY);
      const raw = res && res[STORAGE_KEY];
      st.watchedStore = (raw && typeof raw === 'object') ? raw : {};
    } catch (e) {
      st.watchedStore = {};
    }
  }

  async function saveWatchedStore() {
    try {
      const keys = Object.keys(st.watchedStore);
      while (keys.length > MAX_LISTS) delete st.watchedStore[keys.shift()];
      await chrome.storage.local.set({ [STORAGE_KEY]: st.watchedStore });
    } catch (e) {}
  }

  function getListWatchedMap(listId) {
    return (listId && st.watchedStore[listId]) || {};
  }

  async function setVideosWatched(listId, videoIds, watched) {
    if (!listId || !videoIds.length) return;
    if (!st.watchedStore[listId]) st.watchedStore[listId] = {};
    const map = st.watchedStore[listId];
    for (const vid of videoIds) {
      if (!vid) continue;
      if (watched) map[vid] = 1;
      else delete map[vid];
    }
    const keys = Object.keys(map);
    while (keys.length > MAX_VIDS_PER_LIST) delete map[keys.shift()];
    if (!Object.keys(map).length) delete st.watchedStore[listId];
    await saveWatchedStore();
  }

  /* ---------- Bridge communication with inject.js ---------- */
  function callPageBridge(type, payload) {
    return new Promise((resolve) => {
      const reqId = ++st.reqSeq;
      const timer = setTimeout(() => {
        st.pending.delete(reqId);
        resolve({ ok: false, reason: 'timeout' });
      }, type === 'pl-edit' ? 20000 : 1500);
      st.pending.set(reqId, (msg) => {
        clearTimeout(timer);
        resolve(msg);
      });
      try {
        window.postMessage(Object.assign({ source: 'ytx-c', type, reqId }, payload), '*');
      } catch (e) {
        clearTimeout(timer);
        st.pending.delete(reqId);
        resolve({ ok: false, reason: 'post_failed' });
      }
    });
  }

  function handleMessage(d) {
    if (!d || !d.reqId || !st.pending.has(d.reqId)) return;
    const fn = st.pending.get(d.reqId);
    st.pending.delete(d.reqId);
    fn(d);
  }

  /* ---------- Modal helpers ---------- */
  function closeModal() {
    if (st.modalEl) {
      st.modalEl.remove();
      st.modalEl = null;
    }
  }

  function openModal(title, bodyNode, confirmLabel, onConfirm, danger = false, canConfirm = true) {
    closeModal();
    const cancelBtn = h('button', { type: 'button', class: 'ytx-pl-btn', text: t('pl_cancel') });
    cancelBtn.addEventListener('click', closeModal);
    const confirmBtn = h('button', {
      type: 'button',
      class: 'ytx-pl-btn ytx-pl-btn-primary' + (danger ? ' ytx-pl-btn-danger' : ''),
      text: confirmLabel,
      disabled: !canConfirm
    });
    confirmBtn.addEventListener('click', async () => {
      if (st.busy || !canConfirm) return;
      confirmBtn.disabled = true;
      cancelBtn.disabled = true;
      confirmBtn.textContent = t('pl_working');
      await onConfirm();
      closeModal();
    });

    const dialog = h('div', { class: 'ytx-pl-modal-card', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'ytx-pl-modal-hd' }, h('b', { text: title })),
      h('div', { class: 'ytx-pl-modal-body' }, bodyNode),
      h('div', { class: 'ytx-pl-modal-ft' }, cancelBtn, confirmBtn)
    );
    const backdrop = h('div', { class: 'ytx-pl-modal' }, dialog);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop && !st.busy) closeModal(); });
    document.body.appendChild(backdrop);
    st.modalEl = backdrop;
  }

  /* ---------- Actions ---------- */
  async function executeEdit(op, actions, onSuccess) {
    if (!st.data || !st.data.playlistId || !actions.length) return;
    st.busy = true;
    const res = await callPageBridge('pl-edit', {
      op,
      playlistId: st.data.playlistId,
      actions
    });
    st.busy = false;
    if (res && res.ok) {
      if (onSuccess) await onSuccess(res);
    } else {
      const reason = (res && (res.reason || res.apiStatus)) || 'error';
      if (st.toast) st.toast(t('pl_err_edit', { reason }));
    }
  }

  function promptReverse() {
    if (!st.data) return;
    if (!st.data.isEditable) {
      if (st.toast) st.toast(t('pl_not_editable'));
      return;
    }
    if (st.data.hasMore) {
      if (st.toast) st.toast(t('pl_reverse_more'));
      return;
    }
    const actions = buildReverseActions(st.data.items);
    if (!actions.length) return;
    const body = h('p', { text: t('pl_confirm_reverse_d', { n: st.data.items.length }) });
    openModal(t('pl_confirm_reverse_t'), body, t('pl_confirm'), async () => {
      await executeEdit('reverse', actions, async () => {
        if (st.toast) st.toast(t('pl_done_reverse'));
        setTimeout(() => location.reload(), 650);
      });
    }, false, true);
  }

  function promptRemoveItems(itemsToRemove) {
    if (!st.data || !itemsToRemove.length) return;
    if (!st.data.isEditable) {
      if (st.toast) st.toast(t('pl_not_editable'));
      return;
    }
    const valid = itemsToRemove.filter((it) => !!it.setVideoId);
    if (!valid.length) return;
    const actions = valid.map((it) => ({ action: 'ACTION_REMOVE_VIDEO', setVideoId: it.setVideoId, removedVideoId: it.videoId || undefined }));
    const body = h('p', { text: t('pl_confirm_rm_d') });
    openModal(t('pl_confirm_rm_t', { n: valid.length }), body, t('pl_confirm'), async () => {
      await executeEdit('remove', actions, async () => {
        const removedSet = new Set(valid.map((it) => it.setVideoId));
        removeItemsFromDomAndState(removedSet);
        if (st.toast) st.toast(t('pl_done_rm', { n: valid.length }));
      });
    }, true, true);
  }

  function promptBatchCleanWatched() {
    if (!st.data) return;
    const map = getListWatchedMap(st.data.playlistId);
    const ytItems = st.data.items.filter((it) => it.officialWatched);
    const tbItems = st.data.items.filter((it) => !it.officialWatched && !!map[it.videoId]);
    const allWatched = [...ytItems, ...tbItems];

    if (!allWatched.length) {
      const body = h('p', { text: t('pl_batch_none') });
      openModal(t('pl_batch_t'), body, t('pl_confirm'), async () => {}, false, false);
      return;
    }

    const chosen = new Set(allWatched.map((it) => itemKey(it)));
    const countEl = h('p', { class: 'ytx-pl-batch-sum', text: t('pl_batch_count', { n: chosen.size }) });
    const wrap = h('div', { class: 'ytx-pl-batch-wrap' });

    if (!st.data.isEditable) {
      wrap.appendChild(h('p', { class: 'ytx-pl-warn', text: t('pl_not_editable') }));
    }
    wrap.appendChild(countEl);

    const listEl = h('div', { class: 'ytx-pl-batch-list' });
    const renderGroup = (label, groupItems, sourceCls) => {
      if (!groupItems.length) return;
      listEl.appendChild(h('div', { class: 'ytx-pl-batch-grp', text: label }));
      groupItems.forEach((it) => {
        const k = itemKey(it);
        const chk = h('input', { type: 'checkbox' });
        chk.checked = chosen.has(k);
        chk.addEventListener('change', () => {
          if (chk.checked) chosen.add(k);
          else chosen.delete(k);
          countEl.textContent = t('pl_batch_count', { n: chosen.size });
        });
        listEl.appendChild(h('label', { class: 'ytx-pl-batch-row' },
          chk,
          h('span', { class: 'ytx-pl-batch-title', text: it.title || it.videoId }),
          h('span', { class: 'ytx-pl-badge ' + sourceCls, text: t(sourceCls === 'is-yt' ? 'pl_badge_yt' : 'pl_badge_tb') })
        ));
      });
    };

    renderGroup(t('pl_batch_yt', { n: ytItems.length }), ytItems, 'is-yt');
    renderGroup(t('pl_batch_tb', { n: tbItems.length }), tbItems, 'is-tb');
    wrap.appendChild(listEl);

    openModal(t('pl_batch_t'), wrap, t('pl_confirm'), async () => {
      const toRemove = allWatched.filter((it) => chosen.has(itemKey(it)) && it.setVideoId);
      if (!toRemove.length) return;
      const actions = toRemove.map((it) => ({ action: 'ACTION_REMOVE_VIDEO', setVideoId: it.setVideoId, removedVideoId: it.videoId || undefined }));
      await executeEdit('remove', actions, async () => {
        const removedSet = new Set(toRemove.map((it) => it.setVideoId));
        removeItemsFromDomAndState(removedSet);
        if (st.toast) st.toast(t('pl_done_rm', { n: toRemove.length }));
      });
    }, true, st.data.isEditable);
  }

  function removeItemsFromDomAndState(removedSetIds) {
    if (!st.data) return;
    st.data.items = st.data.items.filter((it) => !removedSetIds.has(it.setVideoId));
    const browse = document.querySelector('ytd-browse[page-subtype="playlist"]:not([hidden])') || document.querySelector('ytd-browse:not([hidden])') || document;
    const rows = browse.querySelectorAll('ytd-playlist-video-renderer');
    rows.forEach((el) => {
      const d = el.data || (el.__data && el.__data.data);
      if (d && d.setVideoId && removedSetIds.has(d.setVideoId)) {
        el.remove();
      }
    });
    st.selected.clear();
    renderPageUI();
  }

  /* ---------- Render Page UI (/playlist?list=...) ---------- */
  function renderPageUI() {
    if (!st.data || st.mode !== 'page') return;
    const browse = document.querySelector('ytd-browse[page-subtype="playlist"]:not([hidden])') || document.querySelector('ytd-browse:not([hidden])') || document;
    const listEl = browse.querySelector('ytd-playlist-video-list-renderer');
    if (!listEl || !listEl.parentElement) return;

    if (!st.barEl || !document.contains(st.barEl)) {
      st.barEl = h('div', { id: 'ytx-pl-bar', class: 'ytx-pl-bar' });
      listEl.parentElement.insertBefore(st.barEl, listEl);
    }

    const bar = st.barEl;
    bar.textContent = '';

    const items = st.data.items || [];
    const map = getListWatchedMap(st.data.playlistId);
    const spd = (st.S && st.S.speed && st.S.speed.remember && Number.isFinite(st.S.speed.default)) ? st.S.speed.default : 1;
    const stats = computeStats(items, map, spd);

    // Header
    const hd = h('div', { class: 'ytx-pl-hd' },
      h('div', { class: 'ytx-pl-title' },
        h('span', { class: 'ytx-pl-dot' }),
        h('b', { text: t('pl_title') })
      ),
      h('span', { class: 'ytx-pl-hint', text: t('pl_tb_hint') })
    );
    bar.appendChild(hd);

    if (!items.length) {
      bar.appendChild(h('p', { class: 'ytx-pl-empty', text: t('pl_empty') }));
      return;
    }

    // Stats grid
    const durMain = stats.durCount > 0 ? formatDuration(stats.totalSec) : t('pl_unavail');
    const durExtra = stats.unknownDur > 0 ? ' ' + t('pl_no_dur', { n: stats.unknownDur }) : '';
    const avgStr = stats.avgSec != null ? formatDuration(stats.avgSec) : t('pl_unavail');
    const watchedStr = `${stats.watchedTotal}/${stats.total}`;
    const watchedSub = (stats.ytWatched || stats.tbWatched)
      ? `YT: ${stats.ytWatched} · Tubora: ${stats.tbWatched}`
      : '';

    const grid = h('div', { class: 'ytx-pl-stats' },
      h('div', { class: 'ytx-pl-stat' }, h('span', { text: t('pl_videos') }), h('b', { text: st.data.totalDeclared ? `${stats.total}/${st.data.totalDeclared}` : String(stats.total) })),
      h('div', { class: 'ytx-pl-stat' }, h('span', { text: t('pl_total_dur') }), h('b', { text: durMain + durExtra })),
      h('div', { class: 'ytx-pl-stat' }, h('span', { text: t('pl_avg_dur') }), h('b', { text: avgStr })),
      h('div', { class: 'ytx-pl-stat' }, h('span', { text: t('pl_watched') }), h('b', { text: watchedStr, title: watchedSub })),
      h('div', { class: 'ytx-pl-stat' }, h('span', { text: t('pl_remaining') }), h('b', { text: String(stats.remainingCount) })),
      h('div', { class: 'ytx-pl-stat' }, h('span', { text: t('pl_progress') }), h('b', { text: `${stats.progressPct}%` }))
    );
    bar.appendChild(grid);

    // Progress bar + remaining time
    const progWrap = h('div', { class: 'ytx-pl-prog' },
      h('div', { class: 'ytx-pl-prog-fill', style: `width:${stats.progressPct}%` })
    );
    bar.appendChild(progWrap);

    const remMain = stats.remSec > 0 ? formatDuration(stats.remSec) : (stats.remainingCount === 0 ? '0s' : t('pl_unavail'));
    const remSpeed = stats.speedSec != null ? ` (${t('pl_at_speed', { v: spd, t: formatDuration(stats.speedSec) })})` : '';
    const remExtra = stats.remUnknown > 0 ? ' · ' + t('pl_no_dur', { n: stats.remUnknown }) : '';
    bar.appendChild(h('div', { class: 'ytx-pl-rem' },
      h('span', { text: `${t('pl_rem_time')}: ` }),
      h('b', { text: remMain + remSpeed + remExtra })
    ));

    if (st.data.hasMore && st.data.totalDeclared) {
      bar.appendChild(h('p', { class: 'ytx-pl-note', text: t('pl_partial_note', { loaded: items.length, total: st.data.totalDeclared }) }));
    }
    if (!st.data.isEditable) {
      bar.appendChild(h('p', { class: 'ytx-pl-note', text: t('pl_not_editable') }));
    }

    // Toolbar
    const revBtn = h('button', { type: 'button', class: 'ytx-pl-btn', text: t('pl_reverse'), disabled: !st.data.isEditable || items.length < 2 });
    revBtn.addEventListener('click', promptReverse);

    const cleanBtn = h('button', { type: 'button', class: 'ytx-pl-btn', text: t('pl_clean_watched') });
    cleanBtn.addEventListener('click', promptBatchCleanWatched);

    const allSelected = items.length > 0 && items.every((it) => st.selected.has(itemKey(it)));
    const selAllBtn = h('button', { type: 'button', class: 'ytx-pl-btn', text: t(allSelected ? 'pl_clear_sel' : 'pl_select_all') });
    selAllBtn.addEventListener('click', () => {
      if (allSelected) st.selected.clear();
      else items.forEach((it) => st.selected.add(itemKey(it)));
      renderPageUI();
    });

    bar.appendChild(h('div', { class: 'ytx-pl-actions' }, revBtn, cleanBtn, selAllBtn));

    // Selection bar
    if (st.selected.size > 0) {
      const selItems = items.filter((it) => st.selected.has(itemKey(it)));
      const selVids = selItems.map((it) => it.videoId).filter(Boolean);

      const markW = h('button', { type: 'button', class: 'ytx-pl-btn ytx-pl-btn-primary', text: t('pl_mark_watched') });
      markW.addEventListener('click', async () => {
        await setVideosWatched(st.data.playlistId, selVids, true);
        renderPageUI();
      });

      const markU = h('button', { type: 'button', class: 'ytx-pl-btn', text: t('pl_mark_unwatched') });
      markU.addEventListener('click', async () => {
        await setVideosWatched(st.data.playlistId, selVids, false);
        renderPageUI();
      });

      const rmSel = h('button', { type: 'button', class: 'ytx-pl-btn ytx-pl-btn-danger', text: t('pl_remove_sel'), disabled: !st.data.isEditable });
      rmSel.addEventListener('click', () => promptRemoveItems(selItems));

      bar.appendChild(h('div', { class: 'ytx-pl-selbar' },
        h('b', { text: t('pl_selected_n', { n: selItems.length }) }),
        markW, markU, rmSel
      ));
    }

    // Item-level controls
    const rows = listEl.querySelectorAll('ytd-playlist-video-renderer');
    rows.forEach((el, idx) => {
      const it = items[idx];
      if (!it) return;
      let ctl = el.querySelector('.ytx-pl-item-ctl');
      if (!ctl) {
        ctl = h('div', { class: 'ytx-pl-item-ctl' });
        el.appendChild(ctl);
      }
      ctl.textContent = '';

      const k = itemKey(it);
      const chk = h('input', { type: 'checkbox', class: 'ytx-pl-chk', 'aria-label': it.title || it.videoId });
      chk.checked = st.selected.has(k);
      chk.addEventListener('click', (e) => e.stopPropagation());
      chk.addEventListener('change', () => {
        if (chk.checked) st.selected.add(k);
        else st.selected.delete(k);
        renderPageUI();
      });

      const isYt = !!it.officialWatched;
      const isTb = !isYt && !!map[it.videoId];
      const badgeCls = isYt ? 'is-yt' : (isTb ? 'is-tb' : 'is-un');
      const badgeTxt = t(isYt ? 'pl_badge_yt' : (isTb ? 'pl_badge_tb' : 'pl_badge_un'));

      const badgeBtn = h('button', { type: 'button', class: 'ytx-pl-badge ' + badgeCls, text: badgeTxt, title: t('pl_tb_hint') });
      badgeBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isYt) {
          if (st.toast) st.toast(t('pl_tb_hint'));
          return;
        }
        await setVideosWatched(st.data.playlistId, [it.videoId], !isTb);
        renderPageUI();
      });

      ctl.appendChild(chk);
      ctl.appendChild(badgeBtn);

      if (st.data.isEditable && it.setVideoId) {
        const rmBtn = h('button', { type: 'button', class: 'ytx-pl-rm-one', title: t('pl_remove_one'), 'aria-label': t('pl_remove_one'), text: '×' });
        rmBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          promptRemoveItems([it]);
        });
        ctl.appendChild(rmBtn);
      }
    });
  }

  /* ---------- Render Watch Panel UI (/watch?v=...&list=...) ---------- */
  function renderWatchUI() {
    if (!st.data || st.mode !== 'watch') return;
    const panel = document.querySelector('ytd-watch-flexy ytd-playlist-panel-renderer#playlist:not([hidden])') || document.querySelector('ytd-playlist-panel-renderer#playlist');
    if (!panel) return;
    const header = panel.querySelector('.header.style-scope.ytd-playlist-panel-renderer') || panel.firstElementChild;
    if (!header) return;

    if (!st.watchBarEl || !document.contains(st.watchBarEl)) {
      st.watchBarEl = h('div', { id: 'ytx-pl-watch-bar', class: 'ytx-pl-watch-bar' });
      header.insertAdjacentElement('afterend', st.watchBarEl);
    }

    const items = st.data.items || [];
    if (!items.length) {
      st.watchBarEl.hidden = true;
      return;
    }
    st.watchBarEl.hidden = false;

    const v = st.getVideo ? st.getVideo() : null;
    const curTime = v ? v.currentTime : 0;
    const spd = (v && Number.isFinite(v.playbackRate) && v.playbackRate > 0) ? v.playbackRate : 1;
    const rem = computeWatchRemaining(items, st.vid, curTime, spd);

    const remMain = rem.remSec > 0 ? formatDuration(rem.remSec) : t('pl_unavail');
    const spdStr = rem.speedSec != null ? ` (${t('pl_at_speed', { v: Number(spd.toFixed(2)), t: formatDuration(rem.speedSec) })})` : '';
    const extraStr = rem.unknownDur > 0 ? ' · ' + t('pl_no_dur', { n: rem.unknownDur }) : '';

    st.watchBarEl.textContent = '';
    st.watchBarEl.appendChild(h('span', { class: 'ytx-pl-w-pos', text: t('pl_watch_pos', { pos: rem.pos, total: st.data.totalDeclared || rem.total }) }));
    st.watchBarEl.appendChild(h('span', { class: 'ytx-pl-w-rem', text: `${t('pl_rem_time')}: ${remMain}${spdStr}${extraStr}` }));
  }

  /* ---------- Video listeners for live watch time ---------- */
  function bindVideoListeners() {
    const v = st.getVideo ? st.getVideo() : null;
    if (v === st.videoEl) return;
    unbindVideoListeners();
    if (!v) return;
    st.videoEl = v;
    v.addEventListener('ratechange', onVideoTick);
    v.addEventListener('timeupdate', onVideoTimeUpdate);
  }

  function unbindVideoListeners() {
    if (!st.videoEl) return;
    st.videoEl.removeEventListener('ratechange', onVideoTick);
    st.videoEl.removeEventListener('timeupdate', onVideoTimeUpdate);
    st.videoEl = null;
  }

  function onVideoTick() {
    if (st.mode === 'watch') renderWatchUI();
  }

  function onVideoTimeUpdate() {
    const now = Date.now();
    if (now - st.lastTimeUpdate < 1000) return;
    st.lastTimeUpdate = now;
    if (st.mode === 'watch') renderWatchUI();
  }

  /* ---------- Lifecycle ---------- */
  function cleanup() {
    closeModal();
    unbindVideoListeners();
    if (st.barEl) { st.barEl.remove(); st.barEl = null; }
    if (st.watchBarEl) { st.watchBarEl.remove(); st.watchBarEl = null; }
    document.querySelectorAll('.ytx-pl-item-ctl').forEach((el) => el.remove());
    st.data = null;
    st.selected.clear();
    st.lastDomCount = -1;
  }

  function detectContext() {
    const sp = new URLSearchParams(location.search);
    const listId = sp.get('list') || '';
    if (!listId) return { mode: null, listId: '', vid: '' };
    if (location.pathname.startsWith('/playlist')) return { mode: 'page', listId, vid: '' };
    if (location.pathname.startsWith('/watch')) return { mode: 'watch', listId, vid: sp.get('v') || '' };
    return { mode: null, listId: '', vid: '' };
  }

  function currentDomCount(mode) {
    if (mode === 'page') return document.querySelectorAll('ytd-browse:not([hidden]) ytd-playlist-video-renderer').length;
    if (mode === 'watch') return document.querySelectorAll('ytd-playlist-panel-renderer#playlist ytd-playlist-panel-video-renderer').length;
    return 0;
  }

  async function sync(S, opts = {}, force = false) {
    st.S = S;
    if (opts.toast) st.toast = opts.toast;
    if (opts.getVideo) st.getVideo = opts.getVideo;

    const cfg = (S && S.playlist) || { enabled: true, showOnPage: true, showOnWatch: true };
    if (!S || !S.enabled || !cfg.enabled) {
      cleanup();
      return;
    }

    const ctx = detectContext();
    const allowed = (ctx.mode === 'page' && cfg.showOnPage) || (ctx.mode === 'watch' && cfg.showOnWatch);
    if (!ctx.mode || !allowed) {
      if (st.mode) { cleanup(); st.mode = null; st.listId = ''; st.vid = ''; }
      return;
    }

    if (ctx.mode !== st.mode || ctx.listId !== st.listId || ctx.vid !== st.vid) {
      if (ctx.mode !== st.mode || ctx.listId !== st.listId) cleanup();
      st.mode = ctx.mode;
      st.listId = ctx.listId;
      st.vid = ctx.vid;
      st.lastInspectAt = 0;
      await loadWatchedStore();
      force = true;
    }

    if (ctx.mode === 'watch') bindVideoListeners();
    else unbindVideoListeners();

    const domCount = currentDomCount(ctx.mode);
    const now = Date.now();
    if (!force && domCount === st.lastDomCount && now - st.lastInspectAt < 1800) return;
    if (st.inspecting) return;

    st.inspecting = true;
    st.lastInspectAt = now;
    st.lastDomCount = domCount;

    const res = await callPageBridge('pl-inspect', { mode: ctx.mode, listId: ctx.listId });
    st.inspecting = false;

    if (!res || !res.ok || !res.data) return;
    st.data = res.data;
    if (ctx.mode === 'page') renderPageUI();
    else if (ctx.mode === 'watch') renderWatchUI();
  }

  window.YTX_PLAYLIST = {
    sync,
    cleanup,
    handleMessage,
    // Pure helpers exposed for testing
    formatDuration,
    computeStats,
    computeWatchRemaining,
    buildReverseActions
  };
})();
