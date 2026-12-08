(() => {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const initial = params.get('lang');
  let lang = (initial && YTX_I18N.LANGS.includes(initial)) ? initial : YTX_I18N.detect();

  function render() {
    YTX_I18N.applyDom(document, lang);
    document.title = YTX_I18N.t(lang, 'bye_title');
    document.documentElement.lang = lang;
    if ($('byeLang')) $('byeLang').value = lang;
  }

  render();

  if ($('byeLang')) {
    $('byeLang').addEventListener('change', (e) => {
      lang = e.target.value;
      render();
    });
  }

  document.querySelectorAll('#byeReasons .reason-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('on');
    });
  });

  if ($('byeSend')) {
    $('byeSend').addEventListener('click', () => {
      const reasons = [...document.querySelectorAll('#byeReasons .reason-chip.on')].map((b) => b.dataset.reason);
      const note = ($('byeNote') && $('byeNote').value || '').trim();
      try {
        localStorage.setItem('ytx_bye_feedback', JSON.stringify({ reasons, note, ts: Date.now() }));
      } catch (e) {}
      if ($('byeThanks')) $('byeThanks').hidden = false;
    });
  }
})();
