(async () => {
  const S = await YTX.load();
  YTX.applyTheme(S);
  const $ = (id) => document.getElementById(id);
  const EQ = YTX.EQ;
  const lang = YTX.langOf(S);
  const T = (k, v) => YTX.t(S, k, v);

  YTX_I18N.applyDom(document, lang);

  document.querySelectorAll('[data-k]').forEach((el) => {
    const k = el.dataset.k;
    const val = k === 'logo' ? (S.logo || S.appearance.logoMode === 'premium') : YTX.getPath(S, k);
    el.checked = !!val;
    el.addEventListener('change', () => {
      YTX.setPath(S, k, el.checked);
      if (k === 'logo') {
        if (el.checked) S.appearance.logoMode = 'premium';
        else if (S.appearance.logoMode === 'premium') S.appearance.logoMode = 'default';
      }
      if (k !== 'enabled' && !/^(ambient|miniplayer|appearance|videoFilters|cinema|abLoop|autoplay|smartPause|popupPlayer|playerControls|videoTransform|hideElements|channelBlocker|dislikes|transcript|progressBar|playlist)\./.test(k)) S.profile = 'custom';
      YTX.save(S);
    });
  });

  /* equalizer presets */
  function group(label, items) {
    if (!items.length) return null;
    const g = document.createElement('optgroup');
    g.label = label;
    items.forEach((p) => {
      const o = document.createElement('option');
      o.value = p.id;
      o.textContent = EQ.presetLabel(p, lang);
      g.appendChild(o);
    });
    return g;
  }
  const sel = $('eqPreset');
  const flat = document.createElement('option');
  flat.value = 'flat'; flat.textContent = T('eq_flat_opt');
  sel.appendChild(flat);
  [group(T('eq_tab_music'), EQ.PRESETS.filter((p) => p.group === 'music' && p.id !== 'flat')),
   group(T('eq_tab_video'), EQ.PRESETS.filter((p) => p.group === 'video')),
   group(T('eq_tab_custom'), S.eq.custom)].forEach((g) => g && sel.appendChild(g));
  if (S.eq.preset === 'manual') {
    const o = document.createElement('option');
    o.value = 'manual'; o.textContent = T('eq_custom_unsaved');
    sel.insertBefore(o, sel.firstChild);
  }
  sel.value = S.eq.preset;

  sel.addEventListener('change', () => {
    if (sel.value === 'manual') return;
    const m = sel.querySelector('option[value="manual"]');
    if (m) m.remove();
    EQ.apply(S.eq, sel.value);
    if (sel.value !== 'flat') { S.eq.enabled = true; $('eqOn').checked = true; }
    S.profile = 'custom';
    YTX.save(S);
  });

  /* usage profiles */
  const ps = $('profSel');
  const addOpt = (parent, v, txt) => { const o = document.createElement('option'); o.value = v; o.textContent = txt; parent.appendChild(o); };
  if (S.profile === 'custom') addOpt(ps, 'custom', YTX.PROFILES.label(S, 'custom', lang));
  YTX.PROFILES.BUILTIN.forEach((p) => addOpt(ps, p.id, YTX.PROFILES.label(S, p.id, lang)));
  if (S.profiles.length) {
    const g = document.createElement('optgroup');
    g.label = T('prof_custom_h');
    S.profiles.forEach((p) => addOpt(g, p.id, p.name));
    ps.appendChild(g);
  }
  ps.value = S.profile;
  ps.addEventListener('change', async () => {
    if (ps.value === 'custom') return;
    const next = YTX.PROFILES.apply(S, ps.value);
    if (!next) return;
    await YTX.save(next);
    location.reload();
  });

  $('eqEdit').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html#equalizer') });
    window.close();
  });

  $('openDash').addEventListener('click', () => { chrome.runtime.openOptionsPage(); window.close(); });

  let st = null;
  try {
    const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
    st = t ? await chrome.tabs.sendMessage(t.id, { type: 'getState' }) : null;
  } catch (e) {}

  if (st && st.video) {
    $('status').textContent = st.segments ? T('pop_segs_found', { n: st.segments }) : T('pop_active_video');
  } else {
    $('status').textContent = T('pop_open_yt_hint');
  }
})();
