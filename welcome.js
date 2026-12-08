(async () => {
  let S = await YTX.load();
  const $ = (id) => document.getElementById(id);
  let saveTimer = null;

  function showSaved() {
    const pill = $('welOnbMsg');
    if (!pill) return;
    pill.hidden = false;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { pill.hidden = true; }, 2200);
  }

  function renderThemes(lang) {
    const box = $('welThemes');
    if (!box) return;
    box.textContent = '';
    const cur = (S.appearance && S.appearance.preset) || 'tubora';
    Object.entries(YTX.APPEARANCE_PRESETS).forEach(([id, p]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (cur === id ? ' on' : '');
      const dot = document.createElement('span');
      dot.className = 'cdot';
      dot.style.background = p.accent;
      b.appendChild(dot);
      b.appendChild(document.createTextNode(YTX_I18N.t(lang, 'app_p_' + id)));
      b.addEventListener('click', async () => {
        S.appearance.preset = id;
        S.appearance.accent = p.accent;
        S.appearance.buttonStyle = p.buttonStyle;
        await YTX.save(S);
        render();
        showSaved();
      });
      box.appendChild(b);
    });
  }

  function renderProfiles(lang) {
    const box = $('welProfiles');
    if (!box) return;
    box.textContent = '';
    const cur = S.profile || 'normal';
    ['normal', 'study', 'work', 'gaming', 'music', 'entertainment'].forEach((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn' + (cur === id ? ' on' : '');
      b.textContent = YTX_I18N.t(lang, 'prof_' + id);
      b.addEventListener('click', async () => {
        const next = YTX.PROFILES.apply(S, id);
        if (next) S = next;
        await YTX.save(S);
        render();
        showSaved();
      });
      box.appendChild(b);
    });
  }

  function render() {
    YTX.applyTheme(S);
    const lang = YTX.langOf(S);
    YTX_I18N.applyDom(document, lang);
    document.title = YTX_I18N.t(lang, 'wel_title');

    const sel = $('welLang');
    if (sel) {
      sel.value = S.lang || 'auto';
      const autoLang = YTX_I18N.detect();
      $('welLangAuto').textContent = YTX_I18N.t(lang, 'lang_auto', { lang: YTX_I18N.t(lang, 'lang_' + autoLang) });
    }
    renderThemes(lang);
    renderProfiles(lang);
  }

  render();

  chrome.storage.onChanged.addListener((c, area) => {
    if (area === 'local' && c.settings) YTX.load().then((next) => { S = next; render(); });
  });

  if ($('welLang')) {
    $('welLang').addEventListener('change', async (e) => {
      S.lang = e.target.value;
      await YTX.save(S);
      render();
      showSaved();
    });
  }

  function openDashboard(hash) {
    const url = chrome.runtime.getURL('dashboard.html' + (hash ? '#' + hash : ''));
    if (chrome.tabs && chrome.tabs.create) chrome.tabs.create({ url });
    else location.href = url;
  }

  $('dash').addEventListener('click', () => openDashboard(''));
  document.querySelectorAll('[data-dash-sec]').forEach((el) => {
    el.addEventListener('click', () => openDashboard(el.dataset.dashSec));
  });
})();
