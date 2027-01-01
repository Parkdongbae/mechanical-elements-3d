/* 기계공방 507 — 설정 창, 시작 전 안내문, 머리글의 홈 링크·소리·설정 단추. 2D 게임과 3D 샘플이 같은 파일을 쓴다(모양은 css/options.css).
 *   G507.options.homeLink()         본 사이트로 가는 링크(config.js 의 HOME_URL, 비우면 null)
 *   G507.options.tools()            소리 끄기 + 설정 단추 묶음(넣고 싶은 곳에 붙인다)
 *   G507.options.openSettings()
 *   G507.options.showNotice(page)   확인을 눌러야 닫히는 안내문
 *   G507.options.noticeOnce(page)   이번 접속에서 그 화면의 안내문을 아직 확인하지 않았을 때만 띄운다 */
window.G507 = window.G507 || {};
(function (G507) {
  'use strict';
  if (typeof document === 'undefined') return;
  var settings = G507.settings;
  // 화면 글씨의 언어(js/i18n.js). i18n 이 없는 화면(3D 샘플)에서는 한국어 그대로다.
  function T(ko) { return G507.i18n ? G507.i18n.t(ko) : ko; }
  var WAVE = ' fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>', teeth = '';
  for (var i = 0; i < 8; i++) teeth += '<rect x="10" y="1" width="4" height="5" rx="1" transform="rotate(' + i * 45 + ' 12 12)"/>';
  var ICON = {
    gear: teeth + '<circle cx="12" cy="12" r="5.7" fill="none" stroke="currentColor" stroke-width="4"/>',
    on: '<path d="M3 9v6h4l6 5V4L7 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"' + WAVE,
    off: '<path d="M3 9v6h4l6 5V4L7 9z"/><path d="M16.5 9l5.5 6M22 9l-5.5 6"' + WAVE
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">' + ICON[k] + '</svg>'; }
  function h(tag, cls, parent, text) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (parent) parent.appendChild(e); return e;
  }
  function button(cls, parent, text, fn) { var b = h('button', cls, parent, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function say(p, text) { p.appendChild(document.createTextNode(text)); }

  /* ───── 창 공통: 배경은 눌리지 않고, Tab 은 창 안에서만 돈다 ───── */
  function modal(cls, titleText, canEscape, onClose) {
    var d = h('dialog', 'g507-dialog ' + cls, document.body), title = h('h2', 'g507-dialog-title', d, titleText), back = document.activeElement, done = false;
    title.id = cls + '-title'; d.setAttribute('aria-labelledby', title.id); d.setAttribute('aria-modal', 'true');
    function open() { if (d.showModal) d.showModal(); else { d.setAttribute('open', ''); d.classList.add('g507-dialog-plain'); } }
    function close() {
      if (done) return; done = true;
      if (d.close && d.open) d.close();
      d.remove(); onClose();
      if (back && back.isConnected && back !== document.body) back.focus({ preventScroll: true });
    }
    d.addEventListener('cancel', function (e) { e.preventDefault(); if (canEscape) close(); });
    d.addEventListener('close', function () { if (done) return; if (canEscape) close(); else open(); }); // Esc 를 거듭 눌러도 확인 전에는 닫히지 않는다
    d.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); if (canEscape) close(); return; }
      if (e.key !== 'Tab') return;
      var f = [].filter.call(d.querySelectorAll('button, input'), function (x) { return !x.disabled && (x.type !== 'radio' || x.checked); });
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    return { el: d, open: open, close: close };
  }

  /* ───── 안내문 ───── */
  var notice = null, seen = {};
  function wasSeen(page) {
    try { return seen[page] || sessionStorage.getItem('g507.notice.' + page) === '1'; } catch (e) { return !!seen[page]; }
  }
  function markSeen(page) {
    seen[page] = true; try { sessionStorage.setItem('g507.notice.' + page, '1'); } catch (e) { /* 이번 화면에서만 기억 */ }
  }
  function showNotice(page, canEscape) {
    if (notice) return;
    notice = modal('g507-notice', T('시작하기 전에 꼭 읽어 주세요'), !!canEscape, function () { notice = null; });
    var d = notice.el, body = h('div', 'g507-notice-body', d), p; body.id = 'g507-notice-body'; d.setAttribute('aria-describedby', body.id);
    h('p', '', body, T('이 게임에 나오는 기계 장치 가운데에는 실제로 쓰이는 것도 있어요.'));
    p = h('p', '', body, T('하지만 이 게임은 ')); h('strong', '', p, T('기계의 움직임을 배우기 위한 교육용')); say(p, T('이라서 실제 기계와 다른 점이 있어요. 모양, 크기, 빠르기, 힘을 알아보기 쉽게 간단히 바꾸었어요.'));
    p = h('p', 'g507-notice-warn', body); h('strong', '', p, T('주의! ')); say(p, T('이 게임을 보고 실제 기계를 만들거나 작동하지 마세요. 실제 기계는 꼭 선생님이나 전문가와 함께 안전하게 다루어야 해요.'));
    var ok = button('g507-btn g507-btn-main g507-notice-ok', d, T('확인'), function () { if (page) markSeen(page); notice.close(); });
    notice.open(); ok.focus({ preventScroll: true });
  }

  /* ───── 설정 ───── */
  var panel = null;
  function openSettings() {
    if (panel) return;
    panel = modal('g507-settings', T('설정'), true, function () { panel = null; });
    var d = panel.el, s = settings.get(), close = panel.close;
    button('g507-x', d, '✕', close).setAttribute('aria-label', T('설정 닫기'));

    if (G507.i18n) { // 언어: 고르면 저장하고 화면을 다시 불러온다
      var lg = h('fieldset', 'g507-set', d); h('legend', '', lg, '언어 / Language');
      var ls = h('div', 'g507-seg', lg);
      [['ko', '한국어'], ['en', 'English']].forEach(function (o) {
        var l = h('label', 'g507-opt', ls), r = h('input', '', l); r.type = 'radio'; r.name = 'g507-lang'; r.value = o[0]; r.checked = G507.i18n.lang === o[0]; h('span', '', l, o[1]).lang = o[0];
        r.addEventListener('change', function () { G507.i18n.setLang(o[0]); });
      });
    }

    var q = h('fieldset', 'g507-set', d); h('legend', '', q, T('그래픽 품질'));
    var seg = h('div', 'g507-seg', q), help = h('p', 'g507-help', q), HELP = { auto: '기기에 맞추어 알아서 정해요.', low: '움직임이 끊길 때 골라요. 그림자와 꾸밈 효과를 줄여요.', high: '가장 또렷하게 보여요. 느린 기기에서는 끊길 수 있어요.' };
    help.setAttribute('aria-live', 'polite');
    [['auto', T('자동')], ['low', T('낮음')], ['high', T('높음')]].forEach(function (o) {
      var l = h('label', 'g507-opt', seg), r = h('input', '', l); r.type = 'radio'; r.name = 'g507-quality'; r.value = o[0]; r.checked = s.quality === o[0]; h('span', '', l, o[1]);
      r.addEventListener('change', function () { settings.set({ quality: o[0] }); help.textContent = T(HELP[o[0]]); G507.emit('tap'); });
    });
    help.textContent = T(HELP[s.quality]);

    var a = h('fieldset', 'g507-set', d); h('legend', '', a, T('소리'));
    function toggle(name, text, get, put) {
      var l = h('label', 'g507-switch', a); h('span', '', l, text); var c = h('input', '', l); c.type = 'checkbox'; c.name = name; c.setAttribute('role', 'switch');
      c.addEventListener('change', function () { settings.set(put(c.checked)); paint(); G507.emit('tap'); });
      return { el: c, get: get };
    }
    var list = [
      toggle('sound', T('전체 소리'), function (v) { return !v.muted; }, function (on) { return { muted: !on }; }),
      toggle('music', T('배경음악'), function (v) { return v.music; }, function (on) { return { music: on }; }),
      toggle('sfx', T('효과음'), function (v) { return v.sfx; }, function (on) { return { sfx: on }; })
    ];
    var vl = h('label', 'g507-vol', a); h('span', '', vl, T('음량')); var vol = h('input', '', vl), out = h('output', '', vl); vol.type = 'range'; vol.name = 'volume'; vol.min = 0; vol.max = 100; vol.step = 5;
    vol.addEventListener('input', function () { settings.set({ volume: +vol.value }); out.textContent = vol.value; });
    vol.addEventListener('change', function () { G507.emit('tap'); });
    function paint() {
      var v = settings.get(); list.forEach(function (t) { t.el.checked = t.get(v); });
      vol.value = v.volume; out.textContent = v.volume;
      list[1].el.disabled = list[2].el.disabled = vol.disabled = v.muted;
    }
    paint();

    // 화면 표시: 작동 중에 뜨는 '빠르기 · 힘' 이름표
    var sh = h('fieldset', 'g507-set', d); h('legend', '', sh, T('화면'));
    var ll = h('label', 'g507-switch', sh); h('span', '', ll, T('빠르기·힘 이름표 보이기')); var lc = h('input', '', ll); lc.type = 'checkbox'; lc.name = 'labels'; lc.setAttribute('role', 'switch');
    lc.checked = settings.get().labels;
    lc.addEventListener('change', function () { settings.set({ labels: lc.checked }); G507.emit('tap'); });

    var acts = h('div', 'g507-acts', d);
    button('g507-btn g507-btn-sub', acts, T('안내문 다시 보기'), function () { showNotice(null, true); });
    button('g507-btn g507-btn-main', acts, T('닫기'), close);
    panel.open(); seg.querySelector('input:checked').focus({ preventScroll: true });
  }

  /* ───── 머리글 ───── */
  function homeLink() {
    var url = G507.config && G507.config.HOME_URL !== undefined ? G507.config.HOME_URL : '/';
    if (!url) return null;
    var a = h('a', 'g507-home'); a.href = url; a.setAttribute('aria-label', T('움직이는 기계 세상 홈으로'));
    h('span', 'g507-home-long', a, T('← 움직이는 기계 세상')); h('span', 'g507-home-short', a, T('← 홈'));
    return a;
  }
  function isOff(s) { return s.muted || s.volume === 0 || (!s.music && !s.sfx); }
  function paintMute(b) {
    var off = isOff(settings.get());
    b.innerHTML = svg(off ? 'off' : 'on'); b.title = T(off ? '소리 켜기' : '소리 끄기'); b.setAttribute('aria-label', b.title);
  }
  function tools() {
    var box = h('div', 'g507-tools');
    paintMute(button('g507-tool g507-mute', box, '', function () {
      var s = settings.get(), none = !s.music && !s.sfx;
      settings.set(isOff(s) ? { muted: false, volume: s.volume || 60, music: s.music || none, sfx: s.sfx || none } : { muted: true });
    }));
    var b = button('g507-tool g507-open-settings', box, '', openSettings); b.innerHTML = svg('gear'); h('span', '', b, T('설정')); b.setAttribute('aria-label', T('설정')); b.setAttribute('aria-haspopup', 'dialog');
    return box;
  }
  window.addEventListener('g507-settings', function () { document.querySelectorAll('.g507-mute').forEach(paintMute); });

  G507.options = { homeLink: homeLink, tools: tools, openSettings: openSettings, showNotice: showNotice, noticeOnce: function (page) { if (!wasSeen(page)) showNotice(page); } };
})(window.G507);
