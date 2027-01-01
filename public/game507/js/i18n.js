/* 기계공방 507 — 다국어(한국어 원문 / 영어).
 *   G507.i18n.lang            'ko' | 'en'  (설정 'g507.settings' 의 lang, 주소의 ?lang=en 이 우선)
 *   G507.i18n.t(원문, 값?)    영어 화면이면 data.ui[원문] 을, 아니면 원문을 돌려준다. {이름} 자리는 값으로 채운다.
 *                             영어가 없는 원문은 그대로 쓰고 G507.i18n.missing 에 모은다.
 *   G507.i18n.setLang(l)      저장하고 화면을 다시 불러온다(자료를 한 번만 덮어쓰면 되어 가장 안전하다).
 *   G507.i18n.apply()         영어 화면이면 레벨·부품·동력원·부하 자료에 data 를 덮어쓴다(js/i18n/apply.js 가 부른다).
 * 영어 글은 js/i18n/en.js (GLM 번역, 검수본). 레벨 검사기(node)에서도 불러오므로 화면이 없어도 오류가 나지 않아야 한다. */
window.G507 = window.G507 || {};
(function (G507) {
  'use strict';
  var HANGUL = /[ㄱ-ㆎ가-힣]/;
  var hasDom = typeof document !== 'undefined';

  function fromUrl() {
    try { var q = new URLSearchParams(window.location.search).get('lang'); return q === 'en' || q === 'ko' ? q : null; } catch (e) { return null; }
  }
  var lang = (hasDom && fromUrl()) || (G507.settings && G507.settings.get().lang) || 'ko';

  // 숫자가 끼어드는 글: 원문 모양 → 사전의 틀
  var PATTERNS = [
    [/^힘 ([\d./]+)$/, '힘 {n}'],
    [/^서버 오류가 발생했어요: ([\s\S]*)$/, '서버 오류가 발생했어요: {n}']
  ];
  function fill(s, vars) {
    return vars ? s.replace(/\{(\w+)\}/g, function (m, k) { return Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : m; }) : s;
  }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function t(ko, vars) {
    if (i18n.lang !== 'en' || typeof ko !== 'string') return typeof ko === 'string' ? fill(ko, vars) : ko;
    var ui = i18n.data.ui;
    if (has(ui, ko)) return fill(ui[ko], vars);
    for (var i = 0; i < PATTERNS.length; i++) {
      var m = PATTERNS[i][0].exec(ko);
      if (m && has(ui, PATTERNS[i][1])) return fill(ui[PATTERNS[i][1]], { n: m[1] });
    }
    if (HANGUL.test(ko)) i18n.missing[ko] = true;
    return fill(ko, vars);
  }

  /* 그림 속 글씨(SVG <text>): 넣는 글은 번역해서 보여 주고, 읽을 때는 넣은 원문을 돌려준다
     (부품 코드가 '글이 바뀌었는지'를 원문으로 비교하므로). */
  function bind(node) {
    var real = Object.getOwnPropertyDescriptor(window.Node.prototype, 'textContent'), src = '';
    Object.defineProperty(node, 'textContent', {
      configurable: true,
      get: function () { return src; },
      set: function (v) { src = v === null || v === undefined ? '' : String(v); real.set.call(node, t(src)); }
    });
  }

  function overlay(target, en) {
    if (!target || !en) return;
    Object.keys(en).forEach(function (k) {
      if (k === 'looks') target.looks = Object.assign({}, target.looks, en.looks);
      else target[k] = en[k];
    });
  }
  var applied = false;
  function apply() {
    if (applied || i18n.lang !== 'en') return;
    applied = true;
    var d = i18n.data;
    (G507.levels || []).forEach(function (l) {
      overlay(l, d.levels[l.id]);
      if (l.category && has(d.ui, '분류:' + l.category)) l.category = d.ui['분류:' + l.category];
    });
    ['parts', 'sources', 'loads'].forEach(function (kind) {
      Object.keys(G507[kind] || {}).forEach(function (id) { overlay(G507[kind][id], d[kind][id]); });
    });
    if (!hasDom) return;
    document.documentElement.lang = 'en';
    document.title = t('기계공방 507');
    var loading = document.querySelector('#app > .loading');
    if (loading) loading.textContent = t('불러오는 중…');
  }

  function setLang(l) {
    l = l === 'en' ? 'en' : 'ko';
    if (G507.settings) G507.settings.set({ lang: l });
    if (!hasDom) { i18n.lang = l; return; }
    var url = new URL(window.location.href);
    if (url.searchParams.has('lang')) { url.searchParams.delete('lang'); window.history.replaceState(null, '', url.href); }
    window.location.reload();
  }

  var i18n = G507.i18n = {
    lang: lang, t: t, setLang: setLang, apply: apply, bind: bind, missing: {},
    data: { ui: {}, levels: {}, parts: {}, sources: {}, loads: {} }
  };
})(window.G507);
