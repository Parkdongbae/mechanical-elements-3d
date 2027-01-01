/* 기계공방 507 — 공용 설정과 작은 이벤트 통로. 2D 게임과 3D 샘플이 같은 파일을 쓴다.
 * 설정: localStorage 'g507.settings' = { quality:'auto'|'low'|'high', muted, music, sfx, volume(0~100), lang:'ko'|'en', labels(빠르기·힘 이름표 보이기) }
 *   G507.settings.get() / set({ ... })   바뀌면 window 에 'g507-settings' 이벤트가 난다.
 *   3D 뷰어 iframe 은 같은 저장값을 직접 읽는다(src/game507/quality.ts).
 * 이벤트: G507.emit(이름, 자료) → G507.onEvent(fn) 으로 등록한 함수들이 (이름, 자료) 를 받는다.
 *   엔진은 소리를 모른다. pick place remove reset hint warn run stop success fail · 앱은 stars title 을 낸다.
 * 레벨 검사기(node)에서도 불러오므로 화면이 없어도 오류가 나지 않아야 한다. */
window.G507 = window.G507 || {};
(function (G507) {
  'use strict';
  var KEY = 'g507.settings', DEF = { quality: 'auto', muted: false, music: true, sfx: true, volume: 60, lang: 'ko', labels: true };
  var hasDom = typeof document !== 'undefined';

  function clean(o) {
    o = o && typeof o === 'object' ? o : {};
    var v = typeof o.volume === 'number' && isFinite(o.volume) ? Math.max(0, Math.min(100, Math.round(o.volume))) : DEF.volume;
    function flag(k) { return typeof o[k] === 'boolean' ? o[k] : DEF[k]; }
    return { quality: o.quality === 'low' || o.quality === 'high' ? o.quality : 'auto', muted: flag('muted'), music: flag('music'), sfx: flag('sfx'), volume: v, lang: o.lang === 'en' ? 'en' : 'ko', labels: flag('labels') };
  }
  function load() {
    try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return clean(null); }
  }
  var now = hasDom ? load() : clean(null);

  function apply() {
    document.documentElement.setAttribute('data-g507-quality', now.quality);
    document.documentElement.setAttribute('data-g507-labels', now.labels ? 'on' : 'off');
    window.dispatchEvent(new Event('g507-settings'));
  }
  G507.settings = {
    get: function () { return Object.assign({}, now); },
    set: function (patch) {
      now = clean(Object.assign({}, now, patch));
      try { localStorage.setItem(KEY, JSON.stringify(now)); } catch (e) { /* 저장을 못 해도 이번 화면에서는 적용한다 */ }
      apply();
    }
  };
  if (hasDom) {
    apply();
    window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) { now = load(); apply(); } });
  }

  var subs = [];
  G507.onEvent = function (fn) { subs.push(fn); };
  G507.emit = function (type, data) {
    subs.forEach(function (fn) { try { fn(type, data || {}); } catch (e) { console.warn(e); } });
  };
})(window.G507);
