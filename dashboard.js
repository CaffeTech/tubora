(async () => {
  let S = await YTX.load();
  const EQ = YTX.EQ;
  const $ = (id) => document.getElementById(id);
  const save = () => YTX.save(S);
  const L = () => YTX.langOf(S);
  const T = (k, v) => YTX.t(S, k, v);
  let lastStats = null;   // last statistics read from storage, shared by the side panels

  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    if (props) for (const k in props) {
      if (k === 'text') e.textContent = props[k];
      else if (k === 'class') e.className = props[k];
      else e.setAttribute(k, props[k]);
    }
    kids.forEach((c) => c && e.appendChild(c));
    return e;
  }

  let saveTimer;
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 60); };

  try {
    const ver = chrome.runtime.getManifest().version;
    if (ver) $('appVer').textContent = 'v' + ver;
  } catch (e) {}

  /* ---------- horizontal section navigation ---------- */
  const SECTIONS = [...document.querySelectorAll('section[data-sec]')];
  const NAV_ITEMS = [...document.querySelectorAll('.nav-item[data-go]')];
  let activeSec = 'overview';

  function updatePageTitle() {
    if (document.querySelector('.content').classList.contains('searching')) {
      $('pageTitle').textContent = T('search_title');
      return;
    }
    const cur = SECTIONS.find((s) => s.dataset.sec === activeSec);
    $('pageTitle').textContent = cur ? T(cur.dataset.titleKey || 'nav_overview') : T('nav_overview');
  }

  function flashTarget(el) {
    if (!el) return;
    el.classList.remove('xref-flash');
    void el.offsetWidth;
    el.classList.add('xref-flash');
    setTimeout(() => el.classList.remove('xref-flash'), 1250);
  }

  function setSection(id, pushHash = false) {
    let subAnchor = null;
    if (typeof id === 'string' && id.includes('#')) {
      const parts = id.split('#');
      id = parts[0];
      subAnchor = parts[1] || null;
    }
    const HASH_MAP = {
      progressbar: ['appearance', 'pbSubCat'],
      themes: ['appearance', 'thSubCat'],
      blocker: ['hiding', 'blockerSubCat'],
      transcript: ['subtitles', 'trSubCat'],
      about: ['data', 'aboutSubCat']
    };
    const mapped = HASH_MAP[id];
    if (mapped) {
      id = mapped[0];
      if (!subAnchor) subAnchor = mapped[1];
    }
    const target = SECTIONS.find((s) => s.dataset.sec === id) || SECTIONS[0];
    activeSec = target.dataset.sec;
    if ($('searchInput').value) {
      $('searchInput').value = '';
      applySearch('');
    }
    SECTIONS.forEach((s) => s.classList.toggle('active', s === target));
    NAV_ITEMS.forEach((b) => {
      const on = b.dataset.go === activeSec;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    updatePageTitle();
    if (pushHash && location.hash !== '#' + activeSec) {
      history.replaceState(null, '', '#' + activeSec);
    }
    const anchorEl = subAnchor ? $(subAnchor) : null;
    if (anchorEl) {
      let cur = anchorEl;
      while (cur && cur !== target) {
        if (cur.tagName === 'DETAILS' && !cur.open) cur.open = true;
        cur = cur.parentElement;
      }
      setTimeout(() => {
        anchorEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (!anchorEl.hasAttribute('tabindex')) anchorEl.setAttribute('tabindex', '-1');
        try { anchorEl.focus({ preventScroll: true }); } catch (e) {}
        flashTarget(anchorEl);
      }, 30);
    } else {
      window.scrollTo({ top: 0 });
    }
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-go]');
    if (!btn) return;
    setSection(btn.dataset.go, true);
  });
  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (id) setSection(id, false);
  });

  /* ---------- search filtering ---------- */
  let hePreSearchOpen = null;
  function applySearch(raw) {
    const q = raw.trim().toLowerCase();
    const content = document.querySelector('.content');
    if (!q) {
      content.classList.remove('searching');
      $('searchBar').hidden = true;
      $('searchEmpty').hidden = true;
      SECTIONS.forEach((s) => {
        s.classList.remove('match');
        s.querySelectorAll('.item, .card, details.he-det, .dep-group, .th-pane').forEach((el) => { el.hidden = false; });
      });
      if (hePreSearchOpen) {
        hePreSearchOpen.forEach((wasOpen, d) => { d.open = wasOpen; });
        hePreSearchOpen = null;
      }
      updatePageTitle();
      return;
    }

    if (!hePreSearchOpen) {
      hePreSearchOpen = new Map();
      document.querySelectorAll('details.he-det').forEach((d) => { hePreSearchOpen.set(d, d.open); });
    }

    content.classList.add('searching');
    $('searchBar').hidden = false;
    $('pageTitle').textContent = T('search_title');
    let hits = 0;

    SECTIONS.forEach((sec) => {
      if (sec.dataset.sec === 'overview') { sec.classList.remove('match'); return; }
      const secTitleRaw = T(sec.dataset.titleKey || '');
      const secTitle = secTitleRaw.toLowerCase();
      const secMatch = secTitle.includes(q);
      let anyInSec = false;

      let shd = sec.querySelector(':scope > .search-sec-hd');
      if (!shd) {
        shd = h('div', { class: 'search-sec-hd' },
          h('b', { text: secTitleRaw }),
          h('button', { type: 'button', 'data-go': sec.dataset.sec, text: T('search_go_tab') })
        );
        sec.prepend(shd);
      } else {
        shd.querySelector('b').textContent = secTitleRaw;
        shd.querySelector('button').textContent = T('search_go_tab');
      }

      const detHits = new Map();
      sec.querySelectorAll(':scope > .card, :scope > .dep-group > .card, :scope > details.he-det > .card, :scope > details.he-det > .dep-group > .card, :scope > details.he-det > .th-pane > .card').forEach((card) => {
        const kw = (card.dataset.keywords || '').toLowerCase();
        const det = card.closest('details.he-det');
        if (card.classList.contains('list')) {
          let anyItem = false;
          card.querySelectorAll(':scope > .item, :scope > .dep-group > .item').forEach((item) => {
            const ok = secMatch || item.textContent.toLowerCase().includes(q);
            item.hidden = !ok;
            if (ok) { anyItem = true; hits++; }
          });
          card.hidden = !anyItem;
          if (det) detHits.set(det, (detHits.get(det) || false) || anyItem);
          if (anyItem) anyInSec = true;
        } else {
          const ok = secMatch || card.textContent.toLowerCase().includes(q) || kw.includes(q);
          card.hidden = !ok;
          if (det) detHits.set(det, (detHits.get(det) || false) || ok);
          if (ok) { anyInSec = true; hits++; }
        }
      });
      detHits.forEach((hasHit, det) => {
        det.hidden = !hasHit;
        if (hasHit) det.open = true;
      });
      sec.classList.toggle('match', anyInSec);
    });

    $('searchCount').textContent = T(hits === 1 ? 'search_one' : 'search_many', { n: hits, q: raw.trim() });
    $('searchEmpty').hidden = hits > 0;
  }

  $('searchInput').addEventListener('input', (e) => applySearch(e.target.value));
  $('searchInput').addEventListener('search', (e) => applySearch(e.target.value));
  $('searchInput').addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('searchInput').value) {
      $('searchInput').value = '';
      applySearch('');
    }
  });
  $('searchClear').addEventListener('click', () => {
    $('searchInput').value = '';
    applySearch('');
    $('searchInput').focus();
  });

  /* ---------- generic bindings ---------- */
  const bound = [...document.querySelectorAll('[data-k]')];
  function syncDeps() {
    document.querySelectorAll('[data-dep]').forEach((el) => {
      const off = !YTX.getPath(S, el.dataset.dep);
      el.classList.toggle('dep-off', off);
      if (off) el.setAttribute('aria-describedby', 'depOffHint');
      else el.removeAttribute('aria-describedby');
    });
  }

  function refreshBindings() {
    bound.forEach((el) => {
      if (document.activeElement === el && el.type !== 'checkbox') return;
      const v = YTX.getPath(S, el.dataset.k);
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = el.dataset.list ? v.join(', ') : v;
    });
    const rs = document.querySelector('[data-k="quality.resolution"]');
    if (rs) rs.disabled = S.quality.mode !== 'resolution';
    if ($('ppCustomRow')) $('ppCustomRow').hidden = !(S.popupPlayer && S.popupPlayer.size === 'custom');
    syncDeps();
  }
  bound.forEach((el) => {
    el.addEventListener('change', () => {
      let val;
      if (el.type === 'checkbox') val = el.checked;
      else if (el.dataset.list) {
        val = el.value.split(',').map((x) => Math.round(parseFloat(x) * 100) / 100).filter((x) => x >= 0.1 && x <= 16);
        if (!val.length) val = YTX.clone(YTX.DEFAULTS.speed.presets);
        el.value = val.join(', ');
      } else if (el.dataset.num) {
        val = Number(el.value);
        if (!Number.isFinite(val)) return;
        if (el.min) val = Math.max(Number(el.min), val);
        if (el.max) val = Math.min(Number(el.max), val);
        el.value = val;
      } else val = el.value;
      YTX.setPath(S, el.dataset.k, val);
      syncDeps();
      if (el.dataset.k.startsWith('hideElements.') && el.dataset.k !== 'hideElements.enabled') {
        S.hideElements.preset = 'custom';
        if (val) { S.hideElements.enabled = true; refreshBindings(); }
        renderHidingPresets();
      }
      if (el.dataset.k === 'eq.enabled') renderEqAside();
      const LEGACY_CTL = { 'speed.playerButton': 'speed', 'volume.playerButton': 'volume', 'abLoop.playerButton': 'abLoop', 'cinema.playerButton': 'cinema', 'capture.playerButton': 'capture' };
      if (LEGACY_CTL[el.dataset.k] && S.playerControls && S.playerControls.visible) {
        S.playerControls.visible[LEGACY_CTL[el.dataset.k]] = !!val;
      }
      if (el.dataset.k === 'logo') {
        if (val) S.appearance.logoMode = 'premium';
        else if (S.appearance.logoMode === 'premium') S.appearance.logoMode = 'default';
      } else if (el.dataset.k === 'appearance.logoMode') {
        S.logo = val === 'premium';
      } else if (el.dataset.k === 'appearance.buttonStyle') {
        S.appearance.preset = 'custom';
      }
      if (!['lang', 'enabled'].includes(el.dataset.k) && !/^(ambient|miniplayer|quality|capture|appearance|subtitles|videoFilters|cinema|abLoop|autoplay|smartPause|popupPlayer|playerControls|videoTransform|hideElements|channelBlocker)\./.test(el.dataset.k)) S.profile = 'custom';
      refreshBindings();
      save();
      if (el.dataset.k === 'lang') applyLocale();
      else { refreshFeat(); renderSummary(); renderProfiles(); }
    });
  });

  /* ---------- sponsor categories ---------- */
  const catBoxes = {};
  const catLabels = {};
  Object.entries(YTX.CATS).forEach(([key, c]) => {
    const l = h('label', { class: 'cat' });
    const cb = h('input', { type: 'checkbox' });
    catBoxes[key] = cb;
    cb.addEventListener('change', () => {
      const set = new Set(S.sponsor.categories);
      cb.checked ? set.add(key) : set.delete(key);
      S.sponsor.categories = Object.keys(YTX.CATS).filter((k) => set.has(k));
      S.profile = 'custom';
      save();
      renderSummary();
      renderProfiles();
    });
    const dot = h('span', { class: 'dot' });
    dot.style.background = c.color;
    const lbl = h('b', { text: YTX.catLabel(key, L()) });
    const desc = h('span', { class: 'cat-desc', text: T('cat_' + key + '_d') });
    catLabels[key] = { lbl, desc };
    l.append(cb, dot, h('div', { class: 'cat-body' }, lbl, desc));
    $('cats').appendChild(l);
  });
  const refreshCats = () => Object.entries(catBoxes).forEach(([k, cb]) => { cb.checked = S.sponsor.categories.includes(k); });

  /* ---------- profiles ---------- */
  const PROFILES = YTX.PROFILES;
  let profMsgTimer;
  function profMsg(t) { $('profMsg').textContent = t; clearTimeout(profMsgTimer); profMsgTimer = setTimeout(() => { $('profMsg').textContent = ''; }, 3000); }

  const TAG_ICONS = {
    speed: ['M4 17a8 8 0 1 1 16 0', 'M12 17l4-5'],
    vol: ['M4 9v6h4l5 4V5L8 9z', 'M16.5 8.5a5 5 0 0 1 0 7'],
    shorts: ['M7 3h10v18H7z'],
    eq: ['M5 4v16', 'M12 4v16', 'M19 4v16'],
    spon: ['M5 5l8 7-8 7z', 'M17 5v14']
  };
  function profileTags(d) {
    const lang = L();
    const tags = [];
    tags.push(['speed', d.speed && d.speed.remember ? d.speed.default + '\u00d7' : T('sum_speed_ses')]);
    tags.push(['vol', T('sum_vol', { v: Math.round(((d.volume && d.volume.gain) ?? 1) * 100) })]);
    tags.push(['shorts', d.shorts && d.shorts.hide ? T('prof_shorts_hidden') : T('prof_shorts_shown')]);
    if (d.eq && d.eq.enabled) {
      const p = EQ.find(S.eq, d.eq.preset);
      tags.push(['eq', (p ? EQ.presetLabel(p, lang) : EQ.nameOf(d.eq, lang))]);
    } else {
      tags.push(['eq', T('prof_eq_off')]);
    }
    if (d.sponsor && d.sponsor.enabled) {
      tags.push(['spon', T(d.sponsor.mode === 'auto' ? 'sum_auto_skip' : 'sum_skip_btn')]);
    }
    return tags;
  }

  function applyProfile(id) {
    const next = PROFILES.apply(S, id);
    if (!next) return;
    S = next;
    const p = EQ.find(S.eq, S.eq.preset);
    if (p) eqTab = p.group === 'custom' ? 'custom' : p.group;
    save();
    refreshBindings();
    refreshCats();
    applyDashTheme();
    renderAppearance();
    applyLocale();
    profMsg(id === 'normal' ? T('prof_reset_done') : T('prof_msg_applied', { name: PROFILES.label(S, id, L()) }));
  }

  function buildProfileCard(p, custom) {
    const lang = L();
    const active = S.profile === p.id;
    const title = custom ? p.name : T('prof_' + p.id);
    const data = PROFILES.resolvedData(p, S.eq.custom);

    const head = h('div', { class: 'prof-head' },
      h('b', { text: title }),
      active ? h('span', { class: 'prof-badge', text: T('prof_active_badge') }) : null);

    const desc = custom ? null : h('p', { class: 'muted', text: T('prof_' + p.id + '_d') });

    const tags = h('div', { class: 'prof-tags' });
    profileTags(data).forEach(([ic, txt]) => tags.appendChild(h('span', { class: 'prof-tag' }, icon(TAG_ICONS[ic] || TAG_ICONS.speed), h('span', { text: txt }))));

    const applyBtn = h('button', { type: 'button', class: active ? '' : 'primary', text: active ? T('prof_active_badge') : T('prof_apply') });
    if (active) applyBtn.disabled = true;
    applyBtn.addEventListener('click', () => applyProfile(p.id));

    const actions = h('div', { class: 'prof-actions' }, applyBtn);
    if (custom) {
      const upd = h('button', { type: 'button', text: T('prof_update') });
      upd.addEventListener('click', () => {
        p.data = PROFILES.snapshot(S);
        S.profile = p.id;
        save();
        renderProfiles();
        renderSummary();
        profMsg(T('prof_msg_updated'));
      });
      const del = h('button', { type: 'button', class: 'del', text: '\u00d7', 'aria-label': p.name, title: p.name });
      del.addEventListener('click', () => {
        if (!confirm(T('prof_confirm_del', { name: p.name }))) return;
        S.profiles = S.profiles.filter((x) => x.id !== p.id);
        if (S.profile === p.id) S.profile = 'custom';
        save();
        renderProfiles();
        renderSummary();
      });
      actions.append(upd, del);
    }

    return h('div', { class: 'prof-card' + (active ? ' on' : '') },
      h('div', null, head, desc),
      tags,
      actions);
  }

  function renderProfiles() {
    const lang = L();
    $('profActiveBadge').textContent = PROFILES.label(S, S.profile, lang);
    $('profBackNormal').disabled = S.profile === 'normal';
    $('ovBackNormal').disabled = S.profile === 'normal';

    const bGrid = $('profBuiltinGrid');
    bGrid.textContent = '';
    const bKw = [];
    PROFILES.BUILTIN.forEach((p) => {
      bKw.push(T('prof_' + p.id), T('prof_' + p.id + '_d'));
      bGrid.appendChild(buildProfileCard(p, false));
    });
    $('profBuiltinCard').dataset.keywords = bKw.join(' ');

    const cGrid = $('profCustomGrid');
    cGrid.textContent = '';
    $('profCustomCard').dataset.keywords = S.profiles.map((p) => p.name).join(' ');
    if (!S.profiles.length) {
      cGrid.appendChild(h('span', { class: 'muted small', text: T('prof_empty_custom') }));
    } else {
      S.profiles.forEach((p) => cGrid.appendChild(buildProfileCard(p, true)));
    }
  }

  $('profBackNormal').addEventListener('click', () => applyProfile('normal'));
  $('ovBackNormal').addEventListener('click', () => applyProfile('normal'));

  $('profSave').addEventListener('click', () => {
    const name = $('profName').value.trim().slice(0, 30);
    if (!name) { profMsg(T('prof_msg_noname')); $('profName').focus(); return; }
    if (S.profiles.length >= 30) { profMsg(T('prof_msg_limit')); return; }
    const id = 'p_' + Date.now().toString(36);
    S.profiles.push({ id, name, data: PROFILES.snapshot(S) });
    S.profile = id;
    $('profName').value = '';
    save();
    renderProfiles();
    renderSummary();
    profMsg(T('prof_msg_saved'));
  });

  /* ---------- statistics & summary ---------- */
  function refreshFeat() {
    const items = [
      [T('tag_adblock'), !!S.adblock.enabled],
      [T('nav_sponsor'), !!S.sponsor.enabled],
      [T('dl_title'), !!(S.dislikes && S.dislikes.enabled)],
      [T('nav_blocker'), !!(S.channelBlocker && S.channelBlocker.enabled)],
      [T('nav_hiding'), !!(S.hideElements && S.hideElements.enabled)],
      [T('play_h'), !!(S.speed.remember || S.volume.gain !== 1)],
      [T('pl_dash_h'), !!(S.playlist && S.playlist.enabled)],
      [T('nav_subtitles'), !!(S.subtitles && S.subtitles.enabled)],
      [T('nav_video'), !!(S.ambient.enabled || S.miniplayer.enabled || S.quality.enabled || (S.cinema && S.cinema.enabled))],
      [T('nav_equalizer'), !!S.eq.enabled]
    ];
    const n = items.filter((x) => x[1]).length;
    const label = S.enabled ? T('pill_active', { n }) : T('pill_disabled');
    const detail = items.map(([name, on]) => name + ': ' + (on ? '✓' : '—')).join(' · ');
    const fullTip = label + ' (' + detail + ')';
    $('stFeat').textContent = S.enabled ? n + '/' + items.length : T('stat_off');
    $('pillText').textContent = label;
    $('statusPill').classList.toggle('off', !S.enabled);
    $('statusPill').title = fullTip;
    $('statusPill').setAttribute('aria-label', fullTip);
    renderAside();
  }

  function renderSummary() {
    const box = $('summaryList');
    box.textContent = '';

    const featTags = [];
    if (S.logo) featTags.push([T('tag_logo'), true]);
    if (S.adblock.enabled) featTags.push([T('tag_adblock'), true]);
    if (S.adblock.enabled && S.adblock.hideBanners) featTags.push([T('tag_banners'), true]);
    if (S.adblock.enabled && S.adblock.skipVideoAds) featTags.push([T('tag_skip_ads'), true]);
    if (S.shorts.hide) featTags.push([T('tag_shorts'), true]);
    if (S.dislikes && S.dislikes.enabled) featTags.push([T('dl_title'), true]);
    if (!featTags.length) featTags.push([T('sum_all_off'), false]);

    const sponTags = S.sponsor.enabled
      ? [[T(S.sponsor.mode === 'auto' ? 'sum_auto_skip' : 'sum_skip_btn'), true], [T('sum_cats', { n: S.sponsor.categories.length }), true]]
      : [[T('stat_off'), false]];

    const playTags = [
      [S.speed.remember ? T('sum_speed_def', { v: S.speed.default }) : T('sum_speed_ses'), S.speed.remember],
      [T('sum_vol', { v: Math.round(S.volume.gain * 100) }), S.volume.gain !== 1],
      [T('sum_max', { v: S.volume.max }), false],
      [T(S.volume.limiter ? 'sum_lim_on' : 'sum_lim_off'), S.volume.limiter]
    ];
    if (S.abLoop && S.abLoop.playerButton) playTags.push([T('ct_loop_title'), true]);
    if (S.autoplay && S.autoplay.enabled) playTags.push([T('ap_title'), true]);
    if (S.smartPause && S.smartPause.enabled) playTags.push([T('sp_title'), true]);
    if (S.playlist && S.playlist.enabled) playTags.push([T('pl_dash_h'), true]);

    const appTags = [
      [T('app_p_' + ((S.appearance && S.appearance.preset) || 'tubora')), true],
      [T('pb_title'), !!(S.progressBar && S.progressBar.enabled)]
    ];

    const subTags = [];
    if (S.subtitles && S.subtitles.enabled) subTags.push([T('nav_subtitles'), true]);
    if (S.transcript && S.transcript.enabled) subTags.push([T('tr_title'), true]);
    if (!subTags.length) subTags.push([T('stat_off'), false]);

    const preStr = (S.eq.preamp > 0 ? '+' : '') + S.eq.preamp;
    const eqTags = S.eq.enabled
      ? [[EQ.nameOf(S.eq, L()), true], [T('sum_preamp', { v: preStr }), S.eq.preamp !== 0]]
      : [[T('stat_off'), false]];

    const vidTags = [];
    if (S.ambient.enabled) vidTags.push([T('amb_title'), true]);
    if (S.miniplayer.enabled) vidTags.push([T('mini_title'), true]);
    if (S.quality.enabled) {
      const q = S.quality;
      vidTags.push([q.mode === 'max' ? T('q_mode_max') : q.mode === 'min' ? T('q_mode_min') : q.mode === 'auto' ? (q.fps === 'any' ? T('q_fps_any') : q.fps + ' fps') : (q.resolution + 'p' + (q.fps === '60' ? '60' : '')), true]);
    }
    if (S.capture.playerButton) vidTags.push([T('cap_title'), true]);
    if (S.cinema && S.cinema.enabled) vidTags.push([T('cin_title'), true]);
    if (S.videoFilters && S.videoFilters.enabled) {
      const vfPreset = (YTX.VIDEO_FILTERS && YTX.VIDEO_FILTERS.nameOf) ? YTX.VIDEO_FILTERS.nameOf(S.videoFilters, L()) : T('vf_title');
      vidTags.push([T('vf_title') + ': ' + vfPreset, true]);
    }
    const heCount = YTX.HIDE_ELEMENTS.ALL_KEYS.filter((k) => S.hideElements && S.hideElements[k]).length;
    const cbCount = (S.channelBlocker && S.channelBlocker.channels ? S.channelBlocker.channels.length : 0);
    if (!vidTags.length) vidTags.push([T('stat_off'), false]);

    const rows = [
      { label: T('nav_profiles'), sec: 'profiles', tags: [[PROFILES.label(S, S.profile, L()), S.profile !== 'normal']] },
      { label: T('nav_features'), sec: 'features', tags: featTags },
      { label: T('nav_blocker'), sec: 'blocker', tags: S.channelBlocker && S.channelBlocker.enabled ? [[T('cb_count_tag', { n: cbCount }), cbCount > 0]] : [[T('stat_off'), false]] },
      { label: T('nav_hiding'), sec: 'hiding', tags: S.hideElements && S.hideElements.enabled ? [[T('he_preset_' + (S.hideElements.preset || 'custom')), true], [T('he_count_tag', { n: heCount }), heCount > 0]] : [[T('stat_off'), false]] },
      { label: T('nav_sponsor'), sec: 'sponsor', tags: sponTags },
      { label: T('nav_playback'), sec: 'playback', tags: playTags },
      { label: T('nav_appearance'), sec: 'appearance', tags: appTags },
      { label: T('nav_subs_tr'), sec: 'subtitles', tags: subTags },
      { label: T('nav_video'), sec: 'video', tags: vidTags },
      { label: T('nav_equalizer'), sec: 'equalizer', tags: eqTags }
    ];

    rows.forEach((r) => {
      const tags = h('div', { class: 'sum-tags' });
      r.tags.forEach(([txt, on]) => tags.appendChild(h('span', { class: 'sum-tag' + (on ? ' on' : ''), text: txt })));
      const row = h('div', { class: 'sum-row', role: 'button', tabindex: '0' }, h('b', { text: r.label }), tags);
      row.addEventListener('click', () => setSection(r.sec, true));
      row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSection(r.sec, true); } });
      box.appendChild(row);
    });
  }

  async function renderStats() {
    const { stats } = await chrome.storage.local.get('stats');
    const s = stats || { ads: 0, segments: 0, seconds: 0, daily: {} };
    $('stAds').textContent = (s.ads || 0).toLocaleString();
    $('stSeg').textContent = (s.segments || 0).toLocaleString();
    $('stSec').textContent = YTX.fmtDuration(s.seconds || 0);
    lastStats = s;

    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      days.push({ key, label: String(d.getDate()), v: (s.daily || {})[key] || { ads: 0, segments: 0 } });
    }
    const hasAny = days.some((d) => d.v.ads > 0 || d.v.segments > 0);
    const chart = $('chart');
    chart.textContent = '';
    chart.classList.toggle('chart-empty', !hasAny);
    if (!hasAny) {
      chart.textContent = T('chart_empty');
      renderAsideStats(days, s);
      return;
    }
    const max = Math.max(1, ...days.map((d) => Math.max(d.v.ads, d.v.segments)));
    for (const d of days) {
      const col = h('div', { class: 'col14', title: T('chart_tip', { day: d.key, ads: d.v.ads, seg: d.v.segments }) });
      const bars = h('div', { class: 'bars' });
      for (const [val, color] of [[d.v.ads, 'var(--accent)'], [d.v.segments, '#2ba6a0']]) {
        const b = h('i');
        b.style.height = (val ? Math.max(4, val / max * 100) : 2) + '%';
        b.style.background = color;
        bars.appendChild(b);
      }
      col.append(bars, h('small', { text: d.label }));
      chart.appendChild(col);
    }
    renderAsideStats(days, s);
  }

  /* ---------- equalizer ---------- */
  let eqTab = 'music';
  const bandEls = [];

  function smoothPath(pts) {
    let d = 'M' + pts[0][0] + ',' + pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ' C' + c1.join(',') + ' ' + c2.join(',') + ' ' + p2.join(',');
    }
    return d;
  }

  const fmtDb = (v) => (v > 0 ? '+' : '') + v;

  function manual() {
    S.eq.preset = 'manual';
    S.eq.enabled = true;
    S.profile = 'custom';
    refreshBindings();
    syncEq();
    refreshFeat();
    renderSummary();
    renderProfiles();
    saveSoon();
  }

  EQ.FREQS.forEach((f, i) => {
    const val = h('span', { class: 'bv', text: '0' });
    const inp = h('input', { type: 'range', min: '-12', max: '12', step: '0.5', 'aria-label': EQ.LABELS[i] + ' Hz' });
    inp.addEventListener('input', () => { S.eq.bands[i] = Number(inp.value); manual(); });
    inp.addEventListener('dblclick', () => { inp.value = 0; S.eq.bands[i] = 0; manual(); });
    $('eqBands').appendChild(h('div', { class: 'band' }, val, h('div', { class: 'slot' }, inp), h('span', { class: 'bl', text: EQ.LABELS[i] })));
    bandEls.push({ inp, val });
  });

  $('eqPre').addEventListener('input', () => { S.eq.preamp = Number($('eqPre').value); manual(); });
  $('eqPre').addEventListener('dblclick', () => { $('eqPre').value = 0; S.eq.preamp = 0; manual(); });

  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { eqTab = b.dataset.tab; syncEq(); }));

  $('eqFlat').addEventListener('click', () => { EQ.apply(S.eq, 'flat'); S.profile = 'custom'; syncEq(); refreshFeat(); renderSummary(); renderProfiles(); save(); });

  let eqMsgTimer;
  function eqMsg(t) { $('eqMsg').textContent = t; clearTimeout(eqMsgTimer); eqMsgTimer = setTimeout(() => { $('eqMsg').textContent = ''; }, 3000); }

  $('eqSave').addEventListener('click', () => {
    const name = $('presetName').value.trim().slice(0, 30);
    if (!name) { eqMsg(T('eq_msg_noname')); $('presetName').focus(); return; }
    if (S.eq.custom.length >= 30) { eqMsg(T('eq_msg_limit')); return; }
    const id = 'c_' + Date.now().toString(36);
    S.eq.custom.push({ id, name, group: 'custom', bands: S.eq.bands.slice(), preamp: S.eq.preamp });
    S.eq.preset = id;
    eqTab = 'custom';
    $('presetName').value = '';
    syncEq(); renderSummary(); save(); eqMsg(T('eq_msg_saved'));
  });

  $('eqUpdate').addEventListener('click', () => {
    const p = S.eq.custom.find((x) => x.id === S.eq.preset);
    if (!p) return;
    p.bands = S.eq.bands.slice();
    p.preamp = S.eq.preamp;
    syncEq(); renderSummary(); save(); eqMsg(T('eq_msg_updated'));
  });

  function renderChips() {
    const box = $('eqChips');
    box.textContent = '';
    const lang = L();
    const allKw = [...EQ.PRESETS.map((p) => EQ.presetLabel(p, lang)), ...S.eq.custom.map((p) => p.name)].join(' ');
    $('eqPresetCard').dataset.keywords = allKw;

    const list = eqTab === 'custom' ? S.eq.custom : EQ.PRESETS.filter((p) => p.group === eqTab);
    if (!list.length) {
      box.appendChild(h('span', { class: 'muted', text: T('eq_empty_custom') }));
      return;
    }
    list.forEach((p) => {
      const label = EQ.presetLabel(p, lang);
      const chip = h('span', { class: 'chip' + (S.eq.preset === p.id ? ' on' : '') });
      const b = h('button', { type: 'button', text: label });
      b.addEventListener('click', () => {
        EQ.apply(S.eq, p.id);
        if (p.id !== 'flat') S.eq.enabled = true;
        S.profile = 'custom';
        refreshBindings(); syncEq(); refreshFeat(); renderSummary(); renderProfiles(); save();
      });
      chip.appendChild(b);
      if (eqTab === 'custom') {
        const del = h('button', { type: 'button', class: 'del', text: '\u00d7', 'aria-label': label, title: label });
        del.addEventListener('click', () => {
          if (!confirm(T('eq_confirm_del', { name: p.name }))) return;
          S.eq.custom = S.eq.custom.filter((x) => x.id !== p.id);
          if (S.eq.preset === p.id) S.eq.preset = 'manual';
          syncEq(); renderSummary(); save();
        });
        chip.appendChild(del);
      }
      box.appendChild(chip);
    });
  }

  function syncEq() {
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === eqTab)));
    renderChips();
    bandEls.forEach((b, i) => {
      const v = S.eq.bands[i];
      if (Number(b.inp.value) !== v) b.inp.value = v;
      b.val.textContent = fmtDb(v);
    });
    if (Number($('eqPre').value) !== S.eq.preamp) $('eqPre').value = S.eq.preamp;
    $('eqPreVal').textContent = fmtDb(S.eq.preamp) + ' dB';
    $('eqCur').textContent = '\u2013 ' + EQ.nameOf(S.eq, L());
    const pts = S.eq.bands.map((g, i) => [30 + i * (540 / 9), 70 - g * 5]);
    $('eqPath').setAttribute('d', smoothPath(pts));
    $('eqUpdate').hidden = !S.eq.custom.some((x) => x.id === S.eq.preset);
  }

  function applyLocale() {
    const lang = L();
    YTX_I18N.applyDom(document, lang);
    document.querySelectorAll('[data-xref-sec]').forEach((b) => {
      b.textContent = T('xref_go', { sec: T(b.dataset.xrefSec) });
    });
    renderProfXrefs();
    document.title = T('dash_title');
    const autoLang = YTX_I18N.detect();
    $('langAutoOpt').textContent = YTX_I18N.t(lang, 'lang_auto', { lang: YTX_I18N.t(lang, 'lang_' + autoLang) });
    Object.keys(catLabels).forEach((k) => { catLabels[k].lbl.textContent = YTX.catLabel(k, lang); catLabels[k].desc.textContent = T('cat_' + k + '_d'); });
    updatePageTitle();
    refreshFeat();
    renderProfiles();
    renderSummary();
    syncEq();
    renderVideoFilters();
    renderCinema();
  renderPlayerControls();
  renderVideoTransform();
  renderChannelBlocker();
  renderHidingPresets();
    renderPlayerControls();
    renderVideoTransform();
    renderChannelBlocker();
    renderHidingPresets();
    renderProgressBar();
    if (window.YTX_THEMES_UI) YTX_THEMES_UI.render();
    renderStats();
    if ($('searchInput').value) applySearch($('searchInput').value);
  }

  /* ---------- keep in sync when the popup changes settings ---------- */
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'local') return;
    if (c.stats) renderStats();
    if (c.settings) {
      S = YTX.normalize(c.settings.newValue);
      refreshBindings(); refreshCats(); applyDashTheme(); renderAppearance(); applyLocale(); renderSubtitles(); renderVideoFilters(); renderCinema(); renderPlayerControls(); renderVideoTransform(); renderChannelBlocker(); renderHidingPresets(); renderProgressBar(); if (window.YTX_THEMES_UI) YTX_THEMES_UI.updateSettings(S);
    }
  });

  /* ---------- data actions ---------- */
  let msgTimer;
  const msg = (t) => { $('msg').textContent = t; clearTimeout(msgTimer); msgTimer = setTimeout(() => { $('msg').textContent = ''; }, 3000); };

  $('exp').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = 'tubora-settings.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('imp').addEventListener('click', () => $('file').click());
  $('file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      await YTX.save(YTX.normalize(data));
      location.reload();
    } catch (err) { msg(T('msg_invalid_file')); }
  });
  $('rstStats').addEventListener('click', async () => {
    if (!confirm(T('confirm_rst_stats'))) return;
    await chrome.storage.local.remove('stats');
    renderStats(); msg(T('msg_rst_stats'));
  });
  $('rstSet').addEventListener('click', async () => {
    if (!confirm(T('confirm_rst_set'))) return;
    await YTX.save(YTX.clone(YTX.DEFAULTS));
    location.reload();
  });

  /* ---------- appearance & theme ---------- */
  const SWATCHES = ['#ff0033', '#00f0ff', '#0ea5e9', '#10b981', '#f59e0b', '#a855f7', '#ec4899', '#e5e5e5'];

  function applyDashTheme() {
    YTX.applyTheme(S);
  }

  function renderAppearance() {
    const a = S.appearance;
    const wrap = $('appPresets');
    if (wrap) {
      wrap.textContent = '';
      Object.entries(YTX.APPEARANCE_PRESETS).forEach(([id, p]) => {
        const label = T('app_p_' + id);
        const b = h('button', { type: 'button', class: 'app-preset-btn' + (a.preset === id ? ' on' : ''), title: label },
          h('span', { class: 'app-preset-dot', style: 'background:' + p.accent }),
          h('span', { text: label }));
        b.addEventListener('click', () => {
          S.appearance.preset = id;
          S.appearance.accent = p.accent;
          S.appearance.buttonStyle = p.buttonStyle;
          S.appearance.logoMode = p.logoMode;
          S.logo = p.logoMode === 'premium';
          applyDashTheme();
          refreshBindings();
          refreshFeat();
          renderSummary();
          renderAppearance();
          save();
        });
        wrap.appendChild(b);
      });
    }
    const wheel = $('appColorWheel');
    if (wheel) wheel.value = a.accent;
    const swWrap = $('appSwatches');
    if (swWrap) {
      swWrap.textContent = '';
      SWATCHES.forEach((c) => {
        const b = h('button', { type: 'button', class: 'app-swatch' + (a.accent.toLowerCase() === c ? ' on' : ''), style: 'background:' + c, 'aria-label': c });
        b.addEventListener('click', () => {
          S.appearance.preset = 'custom';
          S.appearance.accent = c;
          applyDashTheme();
          renderAppearance();
          save();
        });
        swWrap.appendChild(b);
      });
    }
    const prev = $('appLogoPreview');
    if (prev) {
      if (a.logoCustom) { prev.src = a.logoCustom; prev.hidden = false; }
      else { prev.removeAttribute('src'); prev.hidden = true; }
    }
    renderMocks();
  }

  if ($('appColorWheel')) {
    $('appColorWheel').addEventListener('input', (e) => {
      S.appearance.preset = 'custom';
      S.appearance.accent = e.target.value;
      applyDashTheme();
      renderAppearance();
      saveSoon();
    });
  }
  if ($('appLogoBtn')) $('appLogoBtn').addEventListener('click', () => $('appLogoFile').click());
  // The logo slot is about 96x28 px, so a photo-sized upload only wastes storage and slows YouTube down.
  // Shrink it first (keeps transparency); if the browser cannot decode it, keep small originals as they are.
  function shrinkLogo(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth, hgt = img.naturalHeight;
        if (!w || !hgt) { resolve(dataUrl.length <= 200000 ? dataUrl : ''); return; }
        const k = Math.min(1, 360 / w, 108 / hgt);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * k));
        c.height = Math.max(1, Math.round(hgt * k));
        try {
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/png'));
        } catch (err) { resolve(dataUrl.length <= 200000 ? dataUrl : ''); }
      };
      img.onerror = () => resolve('');
      img.src = dataUrl;
    });
  }

  if ($('appLogoFile')) {
    $('appLogoFile').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const r = new FileReader();
      r.onload = async () => {
        if (typeof r.result !== 'string' || !r.result.startsWith('data:image/')) return;
        const small = await shrinkLogo(r.result);
        if (!small) return;
        S.appearance.logoCustom = small;
        S.appearance.logoMode = 'custom';
        S.logo = false;
        refreshBindings();
        refreshFeat();
        renderSummary();
        renderAppearance();
        save();
      };
      r.readAsDataURL(f);
    });
  }
  if ($('appLogoClear')) {
    $('appLogoClear').addEventListener('click', () => {
      S.appearance.logoCustom = '';
      if (S.appearance.logoMode === 'custom') S.appearance.logoMode = 'default';
      refreshBindings();
      renderAppearance();
      save();
    });
  }
  document.querySelectorAll('[data-k^="appearance."]').forEach((el) => {
    el.addEventListener('change', () => {
      applyDashTheme();
      renderAppearance();
    });
  });
  // Choosing "Custom image" before uploading one: ask for the image right away
  // (without it the setting falls back to the default logo).
  if ($('appLogoMode')) {
    $('appLogoMode').addEventListener('change', () => {
      if ($('appLogoMode').value === 'custom' && !S.appearance.logoCustom) $('appLogoFile').click();
    });
  }

  /* ---------- side panels (the extra column next to each page) ---------- */
  // Features that are still off, offered on the Overview. Order = priority; the first three are shown.
  const SUGGESTIONS = [
    { sec: 'subtitles',  anchor: '',            title: 'nav_subtitles',   text: 'as_s_subs',    off: () => !S.subtitles.enabled },
    { sec: 'equalizer',  anchor: '',            title: 'nav_equalizer',   text: 'as_s_eq',      off: () => !S.eq.enabled },
    { sec: 'video',      anchor: 'ambCard',     title: 'amb_title',       text: 'as_s_amb',     off: () => !S.ambient.enabled },
    { sec: 'video',      anchor: 'qualityCard', title: 'q_title',         text: 'as_s_quality', off: () => !S.quality.enabled },
    { sec: 'playback',   anchor: 'speedCard',   title: 'pb_sp_rem',       text: 'as_s_speed',   off: () => !S.speed.remember },
    { sec: 'features',   anchor: 'shortsItem',  title: 'shorts_title',    text: 'as_s_shorts',  off: () => !S.shorts.hide },
    { sec: 'appearance', anchor: '',            title: 'nav_appearance',  text: 'as_s_theme',   off: () => S.appearance.preset === 'tubora' && S.appearance.accent === '#ff0033' }
  ];

  function renderSuggest() {
    const box = $('asSuggest');
    if (!box) return;
    box.textContent = '';
    const list = SUGGESTIONS.filter((x) => x.off()).slice(0, 3);
    if (!list.length) { box.appendChild(h('p', { class: 'muted as-empty', text: T('as_ov_none') })); return; }
    list.forEach((x) => {
      const go = x.anchor ? x.sec + '#' + x.anchor : x.sec;
      box.appendChild(h('div', { class: 'as-row' },
        h('div', null, h('b', { text: T(x.title) }), h('p', { class: 'muted', text: T(x.text) })),
        h('button', { type: 'button', 'data-go': go, text: T('as_open') })));
    });
  }

  function renderProfXrefs() {
    const box = $('profXrefs');
    if (!box) return;
    box.textContent = '';
    const links = [
      ['tag_logo', 'features#logoItem'],
      ['tag_adblock', 'features#adblockItem'],
      ['nav_sponsor', 'sponsor'],
      ['tag_shorts', 'features#shortsItem'],
      ['play_h', 'playback#speedCard'],
      ['nav_equalizer', 'equalizer']
    ];
    links.forEach(([key, go]) => {
      box.appendChild(h('button', { type: 'button', class: 'as-xref-chip', 'data-go': go, text: T(key) + ' →' }));
    });
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function icon(paths) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    paths.forEach((d) => { const p = document.createElementNS(SVG_NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); });
    return svg;
  }

  // A small player: progress bar, logo and the Tubora buttons, drawn with the current accent and button style.
  function renderPlayerMock(box) {
    const a = S.appearance;
    const sync = a.applyToYoutube !== false;
    box.dataset.sync = sync ? '1' : '0';
    box.dataset.btn = a.buttonStyle;
    box.style.setProperty('--pmc-accent', sync ? a.accent : '#ff0033');
    box.textContent = '';
    const top = h('div', { class: 'pmc-top' });
    box.classList.toggle('compact', box.dataset.pmc !== 'appearance');
    if (box.dataset.pmc === 'appearance') {
      const logo = h('span', { class: 'pmc-logo' });
      if (a.logoMode === 'custom' && a.logoCustom) logo.appendChild(h('img', { src: a.logoCustom, alt: '' }));
      else logo.append(h('i'), h('span', { text: (document.querySelector('#appLogoMode option:checked') || {}).textContent || 'YouTube' }));
      top.appendChild(logo);
    }
    const ctl = h('div', { class: 'pmc-ctl' });
    const btns = [];
    if (S.speed.playerButton) btns.push(h('span', { class: 'pmc-btn' }, icon(['M4 17a8 8 0 1 1 16 0', 'M12 17l4-5']), document.createTextNode(S.speed.default + '×')));
    if (S.volume.playerButton) btns.push(h('span', { class: 'pmc-btn' }, icon(['M4 10v4h4l5 4V6L8 10z', 'M16 9a4 4 0 0 1 0 6']), document.createTextNode(Math.round(S.volume.gain * 100) + '%')));
    if (S.abLoop && S.abLoop.playerButton) btns.push(h('span', { class: 'pmc-btn' }, icon(['M17 1l4 4-4 4', 'M3 11V9a4 4 0 0 1 4-4h14', 'M7 23l-4-4 4-4', 'M21 13v2a4 4 0 0 1-4 4H3']), document.createTextNode('A-B')));
    if (S.cinema && S.cinema.playerButton) btns.push(h('span', { class: 'pmc-btn' }, icon(['M3 5h18v14H3z', 'M7 9h10v6H7z'])));
    if (S.capture.playerButton) btns.push(h('span', { class: 'pmc-btn' }, icon(['M4 8h3l2-3h6l2 3h3v11H4z', 'M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'])));
    btns.forEach((b) => ctl.appendChild(b));
    if (!btns.length) ctl.appendChild(h('p', { class: 'pmc-none', text: T('as_pb_nobtn') }));
    if (box.dataset.pmc === 'appearance') box.appendChild(top);
    box.append(h('div', { class: 'pmc-bar' }, h('i'), h('b')), ctl);
  }

  function renderMocks() {
    document.querySelectorAll('[data-pmc]').forEach(renderPlayerMock);
    const chips = $('asPresets');
    if (chips) {
      chips.textContent = '';
      (S.speed.presets || []).forEach((v) => chips.appendChild(h('span', { class: v === S.speed.default ? 'on' : '', text: v + '×' })));
    }
    const note = $('asStepNote');
    if (note) note.textContent = S.speed.hotkeys ? T('as_pb_step', { n: S.speed.step }) : T('as_pb_nokeys');
    const sync = $('asSyncNote');
    if (sync) sync.hidden = S.appearance.applyToYoutube !== false;
  }

  function renderStorage() {
    const set = (k, v) => { const el = document.querySelector('[data-store="' + k + '"]'); if (el) el.textContent = v; };
    set('prof', String((S.profiles || []).length));
    set('eq', String((S.eq.custom || []).length));
    set('size', (new Blob([JSON.stringify(S)]).size / 1024).toFixed(1) + ' KB');
    set('days', String(lastStats && lastStats.daily ? Object.keys(lastStats.daily).length : 0));
    const v = $('asVer');
    if (v) v.textContent = ($('appVer').textContent || '').replace(/^v/, '') || '—';
  }

  function renderSpark(box, days, key) {
    if (!box) return;
    box.textContent = '';
    const max = Math.max(1, ...days.map((d) => d.v[key] || 0));
    days.forEach((d) => {
      const i = h('i', { title: d.key + ': ' + (d.v[key] || 0) });
      i.style.height = ((d.v[key] || 0) ? Math.max(6, (d.v[key] / max) * 100) : 4) + '%';
      box.appendChild(i);
    });
  }

  function renderAsideStats(days, s) {
    const set = (k, v) => document.querySelectorAll('[data-st="' + k + '"]').forEach((el) => { el.textContent = v; });
    set('ads', (s.ads || 0).toLocaleString());
    set('seg', (s.segments || 0).toLocaleString());
    set('sec', YTX.fmtDuration(s.seconds || 0));
    renderSpark(document.querySelector('[data-spark="ads"]'), days, 'ads');
    renderSpark(document.querySelector('[data-spark="segments"]'), days, 'segments');
    renderStorage();
  }

  function renderEqAside() {
    if ($('eqAsidePreset')) $('eqAsidePreset').textContent = EQ.nameOf(S.eq, L());
    if ($('eqAsideStatus')) $('eqAsideStatus').textContent = T(S.eq.enabled ? 'status_on' : 'status_off');
  }

  function renderAside() {
    renderSuggest();
    renderMocks();
    renderStorage();
    renderEqAside();
    renderHidingState();
  }

  /* ---------- subtitles: live preview ---------- */
  const subStage = $('subStage');

  function renderSubtitles() {
    if (!subStage) return;
    const v = YTX.subtitleVars(S.subtitles);
    Object.keys(v).forEach((k) => subStage.style.setProperty(k, v[k]));
    // Same proportions as YouTube: its default subtitle is about 2.9% of the player width.
    const w = subStage.clientWidth, hgt = subStage.clientHeight;
    if (w) {
      subStage.style.setProperty('--ytx-fs', (w * 0.0291).toFixed(2) + 'px');
      subStage.style.setProperty('--ytx-cap-ph', hgt + 'px');
    }
    document.querySelectorAll('[data-out]').forEach((o) => {
      o.textContent = YTX.getPath(S, o.dataset.out) + (o.dataset.unit || '');
    });
    $('subOffNote').hidden = !!(S.subtitles.enabled && S.enabled);
  }

  if (subStage) {
    if (window.ResizeObserver) new ResizeObserver(renderSubtitles).observe(subStage);
    // Sliders, colors and menus update the preview and the saved value while they are being moved.
    document.querySelectorAll('[data-k^="subtitles."]').forEach((el) => {
      if (el.type !== 'checkbox') {
        el.addEventListener('input', () => {
          const val = el.dataset.num ? Number(el.value) : el.value;
          if (el.dataset.num && !Number.isFinite(val)) return;
          YTX.setPath(S, el.dataset.k, val);
          renderSubtitles();
  renderVideoFilters();
  renderCinema();
          saveSoon();
        });
      }
      el.addEventListener('change', renderSubtitles);
    });
    $('subReset').addEventListener('click', () => {
      const wasOn = S.subtitles.enabled;
      S.subtitles = YTX.clone(YTX.DEFAULTS.subtitles);
      S.subtitles.enabled = wasOn;
      refreshBindings();
      renderSubtitles();
      save();
    });
  }

  /* ---------- video filters ---------- */
  const VF = YTX.VIDEO_FILTERS;
  let vfMsgTimer;
  function vfMsg(t) { if (!$('vfMsg')) return; $('vfMsg').textContent = t; clearTimeout(vfMsgTimer); vfMsgTimer = setTimeout(() => { $('vfMsg').textContent = ''; }, 3000); }

  function updateOutputs() {
    document.querySelectorAll('[data-out]').forEach((o) => {
      o.textContent = YTX.getPath(S, o.dataset.out) + (o.dataset.unit || '');
    });
    document.querySelectorAll('[data-out-input]').forEach((inp) => {
      if (document.activeElement === inp) return;
      const v = YTX.getPath(S, inp.dataset.outInput);
      if (v !== undefined) inp.value = v;
    });
  }

  document.querySelectorAll('[data-out-input]').forEach((inp) => {
    const path = inp.dataset.outInput;
    const syncFromNum = (commit) => {
      let val = Number(inp.value);
      if (!Number.isFinite(val)) return;
      if (inp.min !== '') val = Math.max(Number(inp.min), val);
      if (inp.max !== '') val = Math.min(Number(inp.max), val);
      if (commit) inp.value = val;
      YTX.setPath(S, path, val);
      const rng = document.querySelector(`input[type="range"][data-k="${path}"]`);
      if (rng) rng.value = val;
      if (path.startsWith('videoFilters.')) {
        S.videoFilters.preset = 'manual';
        S.videoFilters.enabled = true;
        refreshBindings();
        renderVideoFilters();
      } else if (path.startsWith('subtitles.')) {
        renderSubtitles();
      }
      if (commit) { renderSummary(); save(); }
    };
    inp.addEventListener('input', () => syncFromNum(false));
    inp.addEventListener('change', () => syncFromNum(true));
  });

  function renderVideoFilters() {
    const box = $('vfChips');
    if (!box) return;
    box.textContent = '';
    const lang = L();
    const vf = S.videoFilters;
    const allPresets = [...VF.PRESETS, ...(vf.custom || [])];
    $('vfPresetCard').dataset.keywords = allPresets.map((p) => VF.presetLabel(p, lang)).join(' ');

    allPresets.forEach((p) => {
      const label = VF.presetLabel(p, lang);
      const chip = h('span', { class: 'chip' + (vf.preset === p.id ? ' on' : '') });
      const b = h('button', { type: 'button', text: label });
      b.addEventListener('click', () => {
        VF.apply(S.videoFilters, p.id);
        if (p.id !== 'normal') S.videoFilters.enabled = true;
        refreshBindings(); renderVideoFilters(); renderSummary(); save();
      });
      chip.appendChild(b);
      if (p.group === 'custom') {
        const del = h('button', { type: 'button', class: 'del', text: '\u00d7', 'aria-label': label, title: label });
        del.addEventListener('click', () => {
          if (!confirm(T('eq_confirm_del', { name: p.name }))) return;
          S.videoFilters.custom = S.videoFilters.custom.filter((x) => x.id !== p.id);
          if (S.videoFilters.preset === p.id) S.videoFilters.preset = 'manual';
          renderVideoFilters(); renderSummary(); save();
        });
        chip.appendChild(del);
      }
      box.appendChild(chip);
    });
    if ($('vfUpdate')) $('vfUpdate').hidden = !(vf.custom || []).some((x) => x.id === vf.preset);
    updateOutputs();
  }

  document.querySelectorAll('[data-k^="videoFilters."]').forEach((el) => {
    if (el.type !== 'checkbox') {
      const key = el.dataset.k.split('.')[1];
      el.addEventListener('input', () => {
        const val = Number(el.value);
        if (!Number.isFinite(val)) return;
        S.videoFilters[key] = val;
        S.videoFilters.preset = 'manual';
        S.videoFilters.enabled = true;
        refreshBindings();
        renderVideoFilters();
        renderSummary();
        saveSoon();
      });
      el.addEventListener('dblclick', () => {
        const def = VF.BOUNDS[key] ? VF.BOUNDS[key][3] : 0;
        el.value = def;
        S.videoFilters[key] = def;
        S.videoFilters.preset = 'manual';
        refreshBindings();
        renderVideoFilters();
        renderSummary();
        save();
      });
    }
  });

  if ($('vfReset')) {
    $('vfReset').addEventListener('click', () => {
      const wasOn = S.videoFilters.enabled;
      const custom = S.videoFilters.custom;
      S.videoFilters = YTX.clone(YTX.DEFAULTS.videoFilters);
      S.videoFilters.enabled = wasOn;
      S.videoFilters.custom = custom;
      refreshBindings(); renderVideoFilters(); renderSummary(); save();
    });
  }
  if ($('vfSave')) {
    $('vfSave').addEventListener('click', () => {
      const name = $('vfPresetName').value.trim().slice(0, 30);
      if (!name) { vfMsg(T('eq_msg_noname')); $('vfPresetName').focus(); return; }
      if (S.videoFilters.custom.length >= 30) { vfMsg(T('eq_msg_limit')); return; }
      const id = 'vf_' + Date.now().toString(36);
      const item = { id, name, group: 'custom' };
      VF.KEYS.forEach((k) => { item[k] = S.videoFilters[k]; });
      S.videoFilters.custom.push(item);
      S.videoFilters.preset = id;
      $('vfPresetName').value = '';
      renderVideoFilters(); renderSummary(); save(); vfMsg(T('eq_msg_saved'));
    });
  }
  if ($('vfUpdate')) {
    $('vfUpdate').addEventListener('click', () => {
      const p = S.videoFilters.custom.find((x) => x.id === S.videoFilters.preset);
      if (!p) return;
      VF.KEYS.forEach((k) => { p[k] = S.videoFilters[k]; });
      renderVideoFilters(); renderSummary(); save(); vfMsg(T('eq_msg_updated'));
    });
  }

  /* ---------- cinema mode ---------- */
  let recHotkey = false;
  function renderCinema() {
    const hk = (S.cinema && S.cinema.hotkey) || YTX.DEFAULTS.cinema.hotkey;
    if ($('cinHotkeyBtn') && !recHotkey) $('cinHotkeyBtn').textContent = hk;
    if ($('keyCinDisp')) $('keyCinDisp').textContent = hk;
    updateOutputs();
  }

  document.querySelectorAll('[data-k^="cinema."]').forEach((el) => {
    if (el.type === 'range' || el.type === 'color') {
      el.addEventListener('input', () => {
        const val = el.dataset.num ? Number(el.value) : el.value;
        if (el.dataset.num && !Number.isFinite(val)) return;
        YTX.setPath(S, el.dataset.k, val);
        updateOutputs();
        saveSoon();
      });
    }
  });

  if ($('cinReset')) {
    $('cinReset').addEventListener('click', () => {
      const wasOn = S.cinema.enabled;
      S.cinema = YTX.clone(YTX.DEFAULTS.cinema);
      S.cinema.enabled = wasOn;
      refreshBindings(); renderCinema(); renderSummary(); renderMocks(); save();
    });
  }
  if ($('cinHotkeyReset')) {
    $('cinHotkeyReset').addEventListener('click', () => {
      recHotkey = false;
      if ($('cinHotkeyBtn')) $('cinHotkeyBtn').classList.remove('rec');
      S.cinema.hotkey = YTX.DEFAULTS.cinema.hotkey;
      renderCinema(); save();
    });
  }
  if ($('cinHotkeyBtn')) {
    const btn = $('cinHotkeyBtn');
    btn.addEventListener('click', () => {
      recHotkey = !recHotkey;
      btn.classList.toggle('rec', recHotkey);
      btn.textContent = recHotkey ? T('cin_hotkey_press') : S.cinema.hotkey;
    });
    btn.addEventListener('keydown', (e) => {
      if (!recHotkey) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        recHotkey = false;
        btn.classList.remove('rec');
        renderCinema();
        return;
      }
      if (/^(Control|Alt|Shift|Meta)$/.test(e.key)) return;
      const parts = [];
      if (e.ctrlKey) parts.push('Ctrl');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      parts.push(k);
      S.cinema.hotkey = parts.join('+');
      recHotkey = false;
      btn.classList.remove('rec');
      renderCinema();
      save();
    });
    btn.addEventListener('blur', () => {
      if (!recHotkey) return;
      recHotkey = false;
      btn.classList.remove('rec');
      renderCinema();
    });
  }

  /* ---------- Advanced Element Hiding, Autoplay, Smart Pause, Popup Player, Rotation, Player Controls ---------- */
  /* ---------- Channel Blocker ---------- */
  let blkMsgTimer;
  function blkMsg(t) { if (!$('blkMsg')) return; $('blkMsg').textContent = t; clearTimeout(blkMsgTimer); blkMsgTimer = setTimeout(() => { $('blkMsg').textContent = ''; }, 3000); }

  function renderChannelBlocker() {
    const list = (S.channelBlocker && S.channelBlocker.channels) || [];
    if ($('blkCount')) $('blkCount').textContent = String(list.length);
    const box = $('blkList');
    if (!box) return;
    box.textContent = '';
    const q = (($('blkSearch') && $('blkSearch').value) || '').trim().toLowerCase();
    const filtered = q ? list.filter((c) => (c.name || '').toLowerCase().includes(q) || (c.id || '').toLowerCase().includes(q) || (c.handle || '').toLowerCase().includes(q)) : list;
    if (!filtered.length) {
      box.appendChild(h('p', { class: 'muted small', text: T(list.length ? 'cb_empty_search' : 'cb_empty') }));
      return;
    }
    filtered.forEach((c) => {
      const av = c.avatar
        ? h('img', { class: 'blk-av', src: c.avatar, alt: '' })
        : h('span', { class: 'blk-av', text: ((c.name || c.handle || c.id || '?')[0] || '?').toUpperCase() });
      const sub = [c.handle, c.id].filter(Boolean).join(' · ');
      const unblk = h('button', { type: 'button', text: T('cb_unblock') });
      unblk.addEventListener('click', () => {
        S.channelBlocker.channels = S.channelBlocker.channels.filter((x) => x !== c);
        renderChannelBlocker(); renderSummary(); save();
      });
      box.appendChild(h('div', { class: 'blk-row' },
        h('div', { class: 'blk-info' }, av, h('div', { class: 'blk-txt' }, h('b', { text: c.name || c.handle || c.id }), h('small', { text: sub }))),
        unblk));
    });
  }

  if ($('blkAdd')) {
    const addFn = () => {
      const parsed = YTX.CHANNEL_BLOCKER.parseInput($('blkInput').value);
      if (!parsed) { blkMsg(T('cb_msg_invalid')); $('blkInput').focus(); return; }
      const existing = YTX.CHANNEL_BLOCKER.matches(S.channelBlocker.channels, parsed);
      if (existing) { blkMsg(T('cb_msg_exists')); return; }
      S.channelBlocker.channels = YTX.CHANNEL_BLOCKER.sanitizeList([parsed, ...S.channelBlocker.channels]);
      $('blkInput').value = '';
      renderChannelBlocker(); renderSummary(); save();
      blkMsg(T('cb_msg_added'));
    };
    $('blkAdd').addEventListener('click', addFn);
    $('blkInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addFn(); } });
  }
  if ($('blkSearch')) $('blkSearch').addEventListener('input', renderChannelBlocker);
  if ($('blkClear')) {
    $('blkClear').addEventListener('click', () => {
      if (!S.channelBlocker.channels.length) return;
      if (!confirm(T('cb_confirm_clear'))) return;
      S.channelBlocker.channels = [];
      renderChannelBlocker(); renderSummary(); save();
    });
  }

  /* ---------- Advanced Element Hiding Presets & Categories ---------- */
  const HE_OPEN_KEY = 'ytx_he_open';
  const HE_CAT_META = [
    ['home', 'heCatHome', 'he_cat_home'],
    ['watch', 'heCatWatch', 'he_cat_watch'],
    ['live', 'heCatLive', 'he_cat_live'],
    ['shorts', 'heCatShorts', 'he_cat_shorts']
  ];

  function loadHeOpen() {
    try {
      const raw = localStorage.getItem(HE_OPEN_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return { home: true, watch: false, live: false, shorts: false };
  }

  function saveHeOpen() {
    try {
      const state = {};
      document.querySelectorAll('details.he-det').forEach((d) => {
        state[d.dataset.heCat] = d.open;
      });
      localStorage.setItem(HE_OPEN_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  (function initHeDetails() {
    const saved = loadHeOpen();
    document.querySelectorAll('details.he-det').forEach((d) => {
      const cat = d.dataset.heCat;
      if (cat in saved) d.open = !!saved[cat];
      d.addEventListener('toggle', () => {
        if (!document.querySelector('.content').classList.contains('searching')) saveHeOpen();
      });
    });
  })();

  function renderHidingState() {
    const he = S.hideElements || {};
    let totalOn = 0, totalAll = 0;
    const asideCats = $('heAsideCats');
    if (asideCats) asideCats.textContent = '';

    HE_CAT_META.forEach(([cat, domId, titleKey]) => {
      const keys = YTX.HIDE_ELEMENTS.CATS[cat] || [];
      const x = keys.filter((k) => !!he[k]).length;
      const y = keys.length;
      totalOn += x;
      totalAll += y;
      const cntEl = document.querySelector(`[data-he-cnt="${cat}"]`);
      if (cntEl) cntEl.textContent = T('he_cnt', { x, y });
      const btn = document.querySelector(`[data-he-all="${cat}"]`);
      if (btn) btn.textContent = T(x === y && y > 0 ? 'he_show_all' : 'he_hide_all');
      if (asideCats) {
        const row = h('button', { type: 'button', class: 'he-as-row', 'data-go': 'hiding#' + domId },
          h('span', { text: T(titleKey) }),
          h('b', { text: x + '/' + y }));
        asideCats.appendChild(row);
      }
    });

    if ($('heAsideTotal')) $('heAsideTotal').textContent = totalOn + '/' + totalAll;
    if ($('heAsideSub')) $('heAsideSub').textContent = T('he_aside_total', { x: totalOn, y: totalAll });
  }

  function renderHidingPresets() {
    const box = $('hePresets');
    if (!box) return;
    box.textContent = '';
    const cur = (S.hideElements && S.hideElements.preset) || 'full';
    ['full', 'minimal', 'focus', 'distractionFree', 'custom'].forEach((id) => {
      const chip = h('span', { class: 'chip' + (cur === id ? ' on' : '') });
      const b = h('button', { type: 'button', text: T('he_preset_' + id) });
      if (id !== 'custom') {
        b.addEventListener('click', () => {
          YTX.HIDE_ELEMENTS.applyPreset(S.hideElements, id);
          refreshBindings(); renderHidingPresets(); renderSummary(); save();
        });
      }
      chip.appendChild(b);
      box.appendChild(chip);
    });
    renderHidingState();
  }

  document.querySelectorAll('[data-he-all]').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const cat = b.dataset.heAll;
      const keys = YTX.HIDE_ELEMENTS.CATS[cat] || [];
      const allOn = keys.length > 0 && keys.every((k) => !!S.hideElements[k]);
      keys.forEach((k) => { S.hideElements[k] = !allOn; });
      if (!allOn) S.hideElements.enabled = true;
      S.hideElements.preset = 'custom';
      refreshBindings(); renderHidingPresets(); renderSummary(); save();
    });
  });

  if ($('heReset')) {
    $('heReset').addEventListener('click', () => {
      S.hideElements = YTX.clone(YTX.DEFAULTS.hideElements);
      refreshBindings(); renderHidingPresets(); renderSummary(); save();
    });
  }
  if ($('apReset')) {
    $('apReset').addEventListener('click', () => {
      S.autoplay = YTX.clone(YTX.DEFAULTS.autoplay);
      refreshBindings(); renderSummary(); save();
    });
  }
  if ($('spReset')) {
    $('spReset').addEventListener('click', () => {
      S.smartPause = YTX.clone(YTX.DEFAULTS.smartPause);
      refreshBindings(); renderSummary(); save();
    });
  }
  if ($('ppCloseBtn')) {
    $('ppCloseBtn').addEventListener('click', () => {
      try { chrome.runtime.sendMessage({ type: 'closePopupPlayer' }); } catch (e) {}
    });
  }

  function renderVideoTransform() {
    const rot = (S.videoTransform && S.videoTransform.rotate) || 0;
    document.querySelectorAll('#vtRotBtns button').forEach((b) => {
      b.classList.toggle('on', Number(b.dataset.rot) === rot);
    });
  }
  document.querySelectorAll('#vtRotBtns button').forEach((b) => {
    b.addEventListener('click', () => {
      S.videoTransform.rotate = Number(b.dataset.rot) || 0;
      renderVideoTransform();
      save();
    });
  });
  if ($('vtReset')) {
    $('vtReset').addEventListener('click', () => {
      S.videoTransform = YTX.clone(YTX.DEFAULTS.videoTransform);
      refreshBindings(); renderVideoTransform(); save();
    });
  }

  const PC_LABELS = {
    speed: 'ct_sp_title',
    volume: 'ct_vo_title',
    equalizer: 'nav_equalizer',
    abLoop: 'ct_loop_title',
    videoFilters: 'vf_title',
    transcript: 'tr_title',
    ambient: 'amb_title',
    miniplayer: 'mini_title',
    cinema: 'cin_title',
    popupPlayer: 'pp_title',
    capture: 'cap_title'
  };
  const PC_LEGACY = { speed: 'speed.playerButton', volume: 'volume.playerButton', abLoop: 'abLoop.playerButton', transcript: 'transcript.playerButton', cinema: 'cinema.playerButton', capture: 'capture.playerButton' };
  const PC_XREF = {
    miniplayer: ['video#miniCard', 'nav_video'],
    equalizer: ['equalizer', 'nav_equalizer'],
    videoFilters: ['video#vfSubCat', 'nav_video'],
    ambient: ['video#ambCard', 'nav_video'],
    popupPlayer: ['video#ppCard', 'nav_video'],
    transcript: ['subtitles#trSubCat', 'nav_subs_tr']
  };

  function renderPlayerControls() {
    const box = $('pcList');
    if (!box) return;
    box.textContent = '';
    const pc = S.playerControls || YTX.DEFAULTS.playerControls;
    pc.order.forEach((key, idx) => {
      const visChk = h('input', { type: 'checkbox' });
      visChk.checked = !!pc.visible[key];
      visChk.addEventListener('change', () => {
        pc.visible[key] = visChk.checked;
        if (PC_LEGACY[key]) YTX.setPath(S, PC_LEGACY[key], visChk.checked);
        refreshBindings(); renderMocks(); save();
      });
      const cmpChk = h('input', { type: 'checkbox' });
      cmpChk.checked = !!pc.compactVisible[key];
      cmpChk.addEventListener('change', () => {
        pc.compactVisible[key] = cmpChk.checked;
        save();
      });
      const upBtn = h('button', { type: 'button', text: '↑', 'aria-label': T('pc_up') });
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', () => {
        if (idx <= 0) return;
        const arr = pc.order;
        [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
        renderPlayerControls(); renderMocks(); save();
      });
      const dnBtn = h('button', { type: 'button', text: '↓', 'aria-label': T('pc_down') });
      dnBtn.disabled = idx === pc.order.length - 1;
      dnBtn.addEventListener('click', () => {
        if (idx >= pc.order.length - 1) return;
        const arr = pc.order;
        [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
        renderPlayerControls(); renderMocks(); save();
      });
      const xref = PC_XREF[key];
      const titleCell = h('div', null, h('b', { text: T(PC_LABELS[key] || key) }));
      if (xref) {
        titleCell.appendChild(h('div', null, h('button', {
          type: 'button',
          class: 'xref-link',
          'data-go': xref[0],
          text: T('xref_go', { sec: T(xref[1]) })
        })));
      }
      box.appendChild(h('div', { class: 'pc-row' },
        titleCell,
        h('label', { class: 'pc-chk' }, visChk, h('span', { text: T('pc_show') })),
        h('label', { class: 'pc-chk' }, cmpChk, h('span', { text: T('pc_small_scr') })),
        h('div', { class: 'pc-mv' }, upBtn, dnBtn)));
    });
    updateOutputs();
  }

  document.querySelectorAll('[data-k^="playerControls."]').forEach((el) => {
    if (el.type === 'range') {
      el.addEventListener('input', () => {
        const val = Number(el.value);
        if (!Number.isFinite(val)) return;
        YTX.setPath(S, el.dataset.k, val);
        updateOutputs();
        saveSoon();
      });
    } else {
      el.addEventListener('change', () => { renderMocks(); });
    }
  });
  if ($('pcReset')) {
    $('pcReset').addEventListener('click', () => {
      S.playerControls = YTX.clone(YTX.DEFAULTS.playerControls);
      ['speed', 'volume', 'abLoop', 'cinema', 'capture'].forEach((k) => {
        YTX.setPath(S, PC_LEGACY[k], S.playerControls.visible[k]);
      });
      refreshBindings(); renderPlayerControls(); renderMocks(); save();
    });
  }


  /* ---------- Dislike cache clear ---------- */
  if ($('dlClearCache')) {
    $('dlClearCache').addEventListener('click', () => {
      try {
        chrome.runtime.sendMessage({ type: 'clearDislikeCache' }, () => {
          if ($('dlCacheMsg')) {
            $('dlCacheMsg').textContent = T('dl_cache_cleared');
            setTimeout(() => { if ($('dlCacheMsg')) $('dlCacheMsg').textContent = ''; }, 2500);
          }
        });
      } catch (e) {}
    });
  }

  
  /* ---------- Transcript width live range ---------- */
  const trWidthEl = document.querySelector('[data-k="transcript.width"]');
  if (trWidthEl) {
    trWidthEl.addEventListener('input', () => {
      const val = Number(trWidthEl.value);
      if (!Number.isFinite(val)) return;
      S.transcript.width = val;
      updateOutputs();
      saveSoon();
    });
  }

  /* ---------- Custom Progress Bar ---------- */
  function renderProgressBarPreview() {
    const box = $('pbPreviewBox');
    if (!box || !window.YTX_PROGRESS) return;
    const pct = $('pbPreviewRange') ? Number($('pbPreviewRange').value) : 55;
    if ($('pbPreviewPct')) $('pbPreviewPct').textContent = Math.round(pct) + '%';
    YTX_PROGRESS.renderPreview(box, S.progressBar, pct);
  }

  function renderProgressBar() {
    if (!window.YTX_PROGRESS) return;
    const pb = S.progressBar || YTX.DEFAULTS.progressBar;

    const styleBox = $('pbStyleChips');
    if (styleBox) {
      styleBox.textContent = '';
      YTX_PROGRESS.STYLES.forEach((st) => {
        const b = h('button', {
          type: 'button',
          class: 'chip' + (pb.style === st.id ? ' on' : ''),
          text: T(st.key)
        });
        b.addEventListener('click', () => {
          S.progressBar.style = st.id;
          S.progressBar.enabled = true;
          refreshBindings();
          renderProgressBar();
          save();
        });
        styleBox.appendChild(b);
      });
    }

    const charBox = $('pbCharGrid');
    if (charBox) {
      charBox.textContent = '';
      YTX_PROGRESS.CHARACTERS.forEach((ch) => {
        if (ch.id === 'custom' && !pb.customImage) return;
        const srcUrl = ch.id === 'custom' ? pb.customImage : ch.src;
        const iconEl = srcUrl
          ? h('img', { src: srcUrl, alt: '' })
          : h('span', { class: 'pb-char-none', text: '∅' });
        const b = h('button', {
          type: 'button',
          class: 'pb-char-btn' + (pb.character === ch.id ? ' on' : '')
        }, iconEl, h('span', { text: T(ch.key) }));
        b.addEventListener('click', () => {
          S.progressBar.character = ch.id;
          S.progressBar.enabled = true;
          refreshBindings();
          renderProgressBar();
          save();
        });
        charBox.appendChild(b);
      });
    }

    if ($('pbColor1') && document.activeElement !== $('pbColor1')) $('pbColor1').value = pb.color1 || '#ff0033';
    if ($('pbColor2') && document.activeElement !== $('pbColor2')) $('pbColor2').value = pb.color2 || '#ff8800';
    if ($('pbTrack') && document.activeElement !== $('pbTrack')) $('pbTrack').value = pb.trackColor || '#ffffff';
    if ($('pbRemoveImgBtn')) $('pbRemoveImgBtn').hidden = !pb.customImage;

    updateOutputs();
    renderProgressBarPreview();
  }

  if ($('pbPreviewRange')) {
    $('pbPreviewRange').addEventListener('input', renderProgressBarPreview);
  }
  [['pbColor1', 'color1'], ['pbColor2', 'color2'], ['pbTrack', 'trackColor']].forEach(([id, prop]) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', () => {
      S.progressBar[prop] = el.value;
      S.progressBar.enabled = true;
      refreshBindings();
      renderProgressBarPreview();
      saveSoon();
    });
  });

  document.querySelectorAll('[data-k^="progressBar."]').forEach((el) => {
    if (el.type === 'range') {
      el.addEventListener('input', () => {
        const val = Number(el.value);
        if (!Number.isFinite(val)) return;
        YTX.setPath(S, el.dataset.k, val);
        updateOutputs();
        renderProgressBarPreview();
        saveSoon();
      });
    } else {
      el.addEventListener('change', () => { renderProgressBarPreview(); });
    }
  });

  if ($('pbUploadBtn') && $('pbFileInput')) {
    $('pbUploadBtn').addEventListener('click', () => $('pbFileInput').click());
    $('pbFileInput').addEventListener('change', (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const setMsg = (txt) => {
        if ($('pbMsg')) {
          $('pbMsg').textContent = txt;
          setTimeout(() => { if ($('pbMsg')) $('pbMsg').textContent = ''; }, 3000);
        }
      };
      if (f.size > 1024 * 1024 * 2) { setMsg(T('pb_img_err')); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        if (!dataUrl.startsWith('data:image/')) { setMsg(T('pb_img_err')); return; }
        // Keep animated GIFs or small SVGs/images directly if under 400KB
        if ((f.type === 'image/gif' || f.type === 'image/svg+xml') && dataUrl.length < 400000) {
          S.progressBar.customImage = dataUrl;
          S.progressBar.character = 'custom';
          S.progressBar.enabled = true;
          refreshBindings(); renderProgressBar(); save();
          return;
        }
        const img = new Image();
        img.onload = () => {
          const maxDim = 256;
          let w = img.naturalWidth || 128, hgt = img.naturalHeight || 128;
          if (w > maxDim || hgt > maxDim) {
            const sc = maxDim / Math.max(w, hgt);
            w = Math.max(1, Math.round(w * sc));
            hgt = Math.max(1, Math.round(hgt * sc));
          }
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = hgt;
          cv.getContext('2d').drawImage(img, 0, 0, w, hgt);
          S.progressBar.customImage = cv.toDataURL('image/png');
          S.progressBar.character = 'custom';
          S.progressBar.enabled = true;
          refreshBindings(); renderProgressBar(); save();
        };
        img.onerror = () => setMsg(T('pb_img_err'));
        img.src = dataUrl;
      };
      reader.readAsDataURL(f);
    });
  }

  if ($('pbRemoveImgBtn')) {
    $('pbRemoveImgBtn').addEventListener('click', () => {
      S.progressBar.customImage = '';
      if (S.progressBar.character === 'custom') S.progressBar.character = 'tubora';
      renderProgressBar(); save();
    });
  }

  if ($('pbReset')) {
    $('pbReset').addEventListener('click', () => {
      S.progressBar = YTX.clone(YTX.DEFAULTS.progressBar);
      refreshBindings(); renderProgressBar(); save();
    });
  }

  const startPreset = EQ.find(S.eq, S.eq.preset);
  if (startPreset) eqTab = startPreset.group === 'custom' ? 'custom' : startPreset.group;
  setSection(location.hash.slice(1) || 'overview', false);
  refreshBindings();
  refreshCats();
  applyDashTheme();
  renderAppearance();
  applyLocale();
  renderSubtitles();
  renderProgressBar();
  if (window.YTX_THEMES_UI) YTX_THEMES_UI.init({ getSettings: () => S, save, t: T, refresh: () => { refreshBindings(); renderProgressBar(); } });
})();
