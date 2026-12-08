/* Tubora Themes Local UI controller for dashboard.html */
(() => {
  'use strict';

  let S_REF = null;
  let saveFn = null;
  let tFn = (k) => k;
  let refreshFn = null;

  const st = {
    tab: 'library',
    cat: 'all',
    search: '',
    installed: [],
    favorites: new Set(),
    editor: {
      name: 'My Custom Theme',
      category: 'custom',
      style: 'gradient',
      character: 'tubora',
      color1: '#ff0033',
      color2: '#ff8800',
      trackColor: '#ffffff',
      height: 5,
      charSize: 28,
      charOffsetY: 0,
      animated: true,
      onShorts: true,
      customImage: '',
      customCss: ''
    }
  };

  const $ = (id) => document.getElementById(id);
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

  function starIcon(filled) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', '15');
    s.setAttribute('height', '15');
    s.setAttribute('fill', filled ? 'currentColor' : 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'polygon');
    p.setAttribute('points', '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2');
    s.appendChild(p);
    return s;
  }

  function allThemes() {
    const builtIn = (window.YTX_THEME_CATALOG && window.YTX_THEME_CATALOG.BUILTIN_THEMES) || [];
    return [...st.installed, ...builtIn];
  }

  function applyThemeToSettings(theme) {
    if (!S_REF || !theme) return;
    const pb = S_REF.progressBar;
    pb.enabled = true;
    pb.themeId = theme.id;
    pb.style = theme.style || 'gradient';
    pb.character = theme.customImage ? 'custom' : (theme.character || 'none');
    pb.color1 = theme.color1 || '#ff0033';
    pb.color2 = theme.color2 || '#ff8800';
    pb.trackColor = theme.trackColor || '#ffffff';
    pb.height = theme.height || 5;
    pb.charSize = theme.charSize || 28;
    pb.charOffsetY = theme.charOffsetY || 0;
    pb.animated = theme.animated !== false;
    pb.onShorts = theme.onShorts !== false;
    pb.customImage = theme.customImage || '';
    pb.customCss = theme.customCss || '';
    if (refreshFn) refreshFn();
    if (saveFn) saveFn();
    render();
  }

  async function toggleFavorite(id) {
    if (st.favorites.has(id)) st.favorites.delete(id);
    else st.favorites.add(id);
    try { await window.YTX_THEME_DB.setFavorites([...st.favorites]); } catch (e) {}
    render();
  }

  async function removeInstalled(id) {
    try { await window.YTX_THEME_DB.removeTheme(id); } catch (e) {}
    st.installed = st.installed.filter((x) => x.id !== id);
    if (st.favorites.has(id)) {
      st.favorites.delete(id);
      try { await window.YTX_THEME_DB.setFavorites([...st.favorites]); } catch (e) {}
    }
    if (S_REF && S_REF.progressBar && S_REF.progressBar.themeId === id) {
      S_REF.progressBar.themeId = '';
      if (saveFn) saveFn();
    }
    render();
  }

  function loadIntoEditor(theme) {
    Object.assign(st.editor, {
      name: theme.name + ' (Copy)',
      category: 'custom',
      style: theme.style || 'gradient',
      character: theme.customImage ? 'custom' : (theme.character || 'none'),
      color1: theme.color1 || '#ff0033',
      color2: theme.color2 || '#ff8800',
      trackColor: theme.trackColor || '#ffffff',
      height: theme.height || 5,
      charSize: theme.charSize || 28,
      charOffsetY: theme.charOffsetY || 0,
      animated: theme.animated !== false,
      onShorts: theme.onShorts !== false,
      customImage: theme.customImage || '',
      customCss: theme.customCss || ''
    });
    st.tab = 'editor';
    render();
  }

  function downloadFile(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function makeThemeCard(theme, opts = {}) {
    const activeId = S_REF && S_REF.progressBar && S_REF.progressBar.enabled ? S_REF.progressBar.themeId : '';
    const isActive = activeId === theme.id;
    const isFav = st.favorites.has(theme.id);

    const prevBox = h('div', { class: 'th-card-prev' });
    if (window.YTX_PROGRESS) {
      window.YTX_PROGRESS.renderPreview(prevBox, theme, 60);
    }

    const favBtn = h('button', {
      type: 'button',
      class: 'th-fav-btn' + (isFav ? ' on' : ''),
      title: tFn('th_tab_favs'),
      'aria-label': tFn('th_tab_favs')
    }, starIcon(isFav));
    favBtn.addEventListener('click', () => toggleFavorite(theme.id));

    const applyBtn = h('button', {
      type: 'button',
      class: isActive ? 'primary th-active-btn' : '',
      text: isActive ? tFn('th_active') : tFn('th_apply')
    });
    applyBtn.addEventListener('click', () => applyThemeToSettings(theme));

    const editBtn = h('button', { type: 'button', text: tFn('th_edit_btn') });
    editBtn.addEventListener('click', () => loadIntoEditor(theme));

    const actions = h('div', { class: 'th-card-actions' }, applyBtn, editBtn);
    if (!theme.builtIn && opts.showRemove !== false) {
      const remBtn = h('button', { type: 'button', text: tFn('th_remove') });
      remBtn.addEventListener('click', () => removeInstalled(theme.id));
      actions.appendChild(remBtn);
    }

    const catObj = (window.YTX_THEME_CATALOG.CATEGORIES || []).find((c) => c.id === theme.category);
    const catLabel = catObj ? tFn(catObj.key) : theme.category;

    return h('div', { class: 'th-card' + (isActive ? ' active' : '') },
      prevBox,
      h('div', { class: 'th-card-hd' },
        h('div', null, h('b', { text: theme.name }), h('small', { class: 'muted', text: `${catLabel} • ${theme.author || 'Tubora'}` })),
        favBtn
      ),
      actions
    );
  }

  function renderTabs() {
    document.querySelectorAll('#thTabs button[data-thtab]').forEach((b) => {
      const on = b.dataset.thtab === st.tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.th-pane').forEach((p) => {
      p.hidden = p.dataset.thpane !== st.tab;
    });
  }

  function renderLibrary() {
    const catsEl = $('thCats');
    const gridEl = $('thGrid');
    if (!catsEl || !gridEl) return;

    catsEl.textContent = '';
    (window.YTX_THEME_CATALOG.CATEGORIES || []).forEach((c) => {
      const b = h('button', { type: 'button', class: 'chip' + (st.cat === c.id ? ' on' : ''), text: tFn(c.key) });
      b.addEventListener('click', () => { st.cat = c.id; renderLibrary(); });
      catsEl.appendChild(b);
    });

    const q = st.search.trim().toLowerCase();
    const list = allThemes().filter((th) => {
      if (st.cat !== 'all' && th.category !== st.cat) return false;
      if (q && !th.name.toLowerCase().includes(q) && !(th.author || '').toLowerCase().includes(q)) return false;
      return true;
    });

    gridEl.textContent = '';
    if (!list.length) {
      if (st.cat === 'custom' && !q) {
        const createBtn = h('button', { type: 'button', class: 'primary', text: tFn('th_create_btn') });
        createBtn.addEventListener('click', () => { st.tab = 'editor'; renderTabs(); });
        const impBtn = h('button', { type: 'button', text: tFn('th_tab_imp') });
        impBtn.addEventListener('click', () => { st.tab = 'import'; renderTabs(); });
        gridEl.appendChild(h('div', { class: 'th-empty' },
          h('p', { class: 'muted', text: tFn('th_custom_empty') }),
          h('div', { class: 'th-empty-actions' }, createBtn, impBtn)));
      } else {
        gridEl.appendChild(h('p', { class: 'muted', text: tFn('th_none') }));
      }
      return;
    }
    list.forEach((th) => gridEl.appendChild(makeThemeCard(th)));
  }

  function renderInstalled() {
    const box = $('thInstalledGrid');
    if (!box) return;
    box.textContent = '';
    if (!st.installed.length) {
      box.appendChild(h('p', { class: 'muted', text: tFn('th_installed_empty') }));
      return;
    }
    st.installed.forEach((th) => box.appendChild(makeThemeCard(th, { showRemove: true })));
  }

  function renderFavorites() {
    const box = $('thFavGrid');
    if (!box) return;
    box.textContent = '';
    const list = allThemes().filter((th) => st.favorites.has(th.id));
    if (!list.length) {
      box.appendChild(h('p', { class: 'muted', text: tFn('th_favs_empty') }));
      return;
    }
    list.forEach((th) => box.appendChild(makeThemeCard(th)));
  }

  function renderEditorPreview() {
    const box = $('thEdPreview');
    const scrub = $('thEdScrub');
    if (!box || !window.YTX_PROGRESS) return;
    const pct = scrub ? Number(scrub.value) : 55;
    if ($('thEdPct')) $('thEdPct').textContent = Math.round(pct) + '%';
    window.YTX_PROGRESS.renderPreview(box, st.editor, pct);
  }

  function renderEditor() {
    const ed = st.editor;
    if ($('thEdName') && document.activeElement !== $('thEdName')) $('thEdName').value = ed.name;
    if ($('thEdCat')) {
      const sel = $('thEdCat');
      if (!sel.options.length) {
        (window.YTX_THEME_CATALOG.CATEGORIES || []).filter((c) => c.id !== 'all').forEach((c) => {
          sel.appendChild(h('option', { value: c.id, text: tFn(c.key) }));
        });
      }
      sel.value = ed.category;
    }
    if ($('thEdStyle')) {
      const sel = $('thEdStyle');
      if (!sel.options.length && window.YTX_PROGRESS) {
        window.YTX_PROGRESS.STYLES.forEach((s) => sel.appendChild(h('option', { value: s.id, text: tFn(s.key) })));
      }
      sel.value = ed.style;
    }
    if ($('thEdChar')) {
      const sel = $('thEdChar');
      if (!sel.options.length && window.YTX_PROGRESS) {
        window.YTX_PROGRESS.CHARACTERS.forEach((c) => sel.appendChild(h('option', { value: c.id, text: tFn(c.key) })));
      }
      sel.value = ed.customImage ? 'custom' : ed.character;
    }
    if ($('thEdC1')) $('thEdC1').value = ed.color1;
    if ($('thEdC2')) $('thEdC2').value = ed.color2;
    if ($('thEdTrack')) $('thEdTrack').value = ed.trackColor;
    if ($('thEdHeight')) { $('thEdHeight').value = ed.height; if ($('thEdHeightOut')) $('thEdHeightOut').textContent = ed.height + ' px'; }
    if ($('thEdCsize')) { $('thEdCsize').value = ed.charSize; if ($('thEdCsizeOut')) $('thEdCsizeOut').textContent = ed.charSize + ' px'; }
    if ($('thEdCy')) { $('thEdCy').value = ed.charOffsetY; if ($('thEdCyOut')) $('thEdCyOut').textContent = ed.charOffsetY + ' px'; }
    if ($('thEdAnim')) $('thEdAnim').checked = !!ed.animated;
    if ($('thEdCss') && document.activeElement !== $('thEdCss')) $('thEdCss').value = ed.customCss || '';
    renderEditorPreview();
  }

  function renderExportList() {
    const sel = $('thExportSel');
    if (!sel) return;
    const prev = sel.value;
    sel.textContent = '';
    sel.appendChild(h('option', { value: '__editor__', text: tFn('th_export_editor') }));
    allThemes().forEach((th) => {
      sel.appendChild(h('option', { value: th.id, text: th.name + (th.builtIn ? '' : ' (' + tFn('th_cat_custom') + ')') }));
    });
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
  }

  function render() {
    renderTabs();
    renderLibrary();
    renderInstalled();
    renderFavorites();
    renderEditor();
    renderExportList();
  }

  function bindEvents() {
    document.querySelectorAll('#thTabs button[data-thtab]').forEach((b) => {
      b.addEventListener('click', () => { st.tab = b.dataset.thtab; renderTabs(); });
    });

    if ($('thSearch')) {
      $('thSearch').addEventListener('input', (e) => { st.search = e.target.value || ''; renderLibrary(); });
    }

    // Editor inputs
    if ($('thEdScrub')) $('thEdScrub').addEventListener('input', renderEditorPreview);
    if ($('thEdName')) $('thEdName').addEventListener('input', (e) => { st.editor.name = e.target.value; });
    if ($('thEdCat')) $('thEdCat').addEventListener('change', (e) => { st.editor.category = e.target.value; });
    if ($('thEdStyle')) $('thEdStyle').addEventListener('change', (e) => { st.editor.style = e.target.value; renderEditorPreview(); });
    if ($('thEdChar')) $('thEdChar').addEventListener('change', (e) => {
      st.editor.character = e.target.value;
      if (e.target.value !== 'custom') st.editor.customImage = '';
      renderEditorPreview();
    });
    [['thEdC1', 'color1'], ['thEdC2', 'color2'], ['thEdTrack', 'trackColor']].forEach(([id, prop]) => {
      if ($(id)) $(id).addEventListener('input', (e) => { st.editor[prop] = e.target.value; renderEditorPreview(); });
    });
    [['thEdHeight', 'height', 'thEdHeightOut'], ['thEdCsize', 'charSize', 'thEdCsizeOut'], ['thEdCy', 'charOffsetY', 'thEdCyOut']].forEach(([id, prop, outId]) => {
      if ($(id)) $(id).addEventListener('input', (e) => {
        st.editor[prop] = Number(e.target.value);
        if ($(outId)) $(outId).textContent = e.target.value + ' px';
        renderEditorPreview();
      });
    });
    if ($('thEdAnim')) $('thEdAnim').addEventListener('change', (e) => { st.editor.animated = e.target.checked; renderEditorPreview(); });
    if ($('thEdCss')) $('thEdCss').addEventListener('input', (e) => { st.editor.customCss = e.target.value; });

    // Editor custom sprite upload
    if ($('thEdCharBtn') && $('thEdCharFile')) {
      $('thEdCharBtn').addEventListener('click', () => $('thEdCharFile').click());
      $('thEdCharFile').addEventListener('change', async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        const msg = $('thEdMsg');
        try {
          const bytes = new Uint8Array(await f.arrayBuffer());
          const check = window.YTX_THEME_SEC.validateImageBytes(bytes, f.type);
          if (!check.ok) throw new Error(check.error);
          st.editor.customImage = check.dataUri;
          st.editor.character = 'custom';
          renderEditor();
          if (msg) msg.textContent = tFn('th_img_ok');
        } catch (err) {
          if (msg) msg.textContent = tFn('pb_img_err');
        }
        setTimeout(() => { if (msg) msg.textContent = ''; }, 3000);
      });
    }

    // Editor Save & Apply
    if ($('thEdSave')) {
      $('thEdSave').addEventListener('click', async () => {
        const msg = $('thEdMsg');
        const check = window.YTX_THEME_SEC.validateThemeObject(Object.assign({}, st.editor, { id: 'usr_' + Date.now().toString(36) }));
        if (!check.ok) {
          if (msg) msg.textContent = tFn('th_err_' + check.error) || check.error;
          return;
        }
        await window.YTX_THEME_DB.saveTheme(check.theme);
        st.installed = [check.theme, ...st.installed.filter((x) => x.id !== check.theme.id)];
        applyThemeToSettings(check.theme);
        if (msg) msg.textContent = tFn('th_saved');
        setTimeout(() => { if (msg) msg.textContent = ''; }, 3000);
      });
    }
    if ($('thEdApply')) {
      $('thEdApply').addEventListener('click', () => {
        const msg = $('thEdMsg');
        const check = window.YTX_THEME_SEC.validateThemeObject(st.editor);
        if (!check.ok) {
          if (msg) msg.textContent = tFn('th_err_' + check.error) || check.error;
          return;
        }
        applyThemeToSettings(check.theme);
        if (msg) msg.textContent = tFn('th_applied');
        setTimeout(() => { if (msg) msg.textContent = ''; }, 2500);
      });
    }

    // Import theme
    const handleImport = async (file) => {
      const msg = $('thImpMsg');
      if (!file) return;
      try {
        const themes = await window.YTX_THEME_CATALOG.importThemesFromFile(file);
        for (const theme of themes) {
          await window.YTX_THEME_DB.saveTheme(theme);
          st.installed = [theme, ...st.installed.filter((x) => x.id !== theme.id)];
        }
        applyThemeToSettings(themes[0]);
        if (msg) {
          msg.textContent = themes.length > 1
            ? tFn('th_pack_ok', { n: themes.length })
            : tFn('th_imp_ok', { name: themes[0].name });
        }
      } catch (err) {
        if (msg) msg.textContent = tFn('th_imp_err') + ' (' + (err && err.message ? err.message : 'invalid') + ')';
      }
      setTimeout(() => { if (msg) msg.textContent = ''; }, 4500);
    };
    if ($('thImpBtn') && $('thImpFile')) {
      $('thImpBtn').addEventListener('click', () => $('thImpFile').click());
      $('thImpFile').addEventListener('change', (e) => { handleImport(e.target.files[0]); e.target.value = ''; });
    }
    if ($('thDropZone')) {
      const dz = $('thDropZone');
      dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
      dz.addEventListener('drop', (e) => {
        e.preventDefault();
        dz.classList.remove('drag');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
          handleImport(e.dataTransfer.files[0]);
        }
      });
    }

    // Export theme
    const getExportTarget = () => {
      const val = $('thExportSel') ? $('thExportSel').value : '__editor__';
      if (val === '__editor__') return Object.assign({}, st.editor, { id: 'usr_export' });
      return allThemes().find((x) => x.id === val) || st.editor;
    };
    if ($('thExpZip')) {
      $('thExpZip').addEventListener('click', () => {
        const th = getExportTarget();
        const zipBytes = window.YTX_THEME_CATALOG.exportThemeAsZip(th);
        const safeName = (th.name || 'tubora-theme').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
        downloadFile(new Blob([zipBytes], { type: 'application/zip' }), safeName + '.zip');
      });
    }
    if ($('thExpJson')) {
      $('thExpJson').addEventListener('click', () => {
        const th = Object.assign({}, getExportTarget(), { builtIn: false });
        const safeName = (th.name || 'tubora-theme').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
        downloadFile(new Blob([JSON.stringify(th, null, 2)], { type: 'application/json' }), safeName + '.json');
      });
    }
  }

  async function init(opts) {
    S_REF = opts.getSettings();
    saveFn = opts.save;
    tFn = opts.t;
    refreshFn = opts.refresh;

    try {
      st.installed = await window.YTX_THEME_DB.listInstalled();
      st.favorites = new Set(await window.YTX_THEME_DB.getFavorites());
    } catch (e) {}

    bindEvents();
    render();
  }

  function updateSettings(s) {
    S_REF = s;
    render();
  }

  window.YTX_THEMES_UI = { init, render, updateSettings };
})();
