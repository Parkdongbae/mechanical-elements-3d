/* 점수·별·칭호 계산 */
(function () {
  var G = window.G507 = window.G507 || {};

  var titles = [
    { min: 0, name: '견습생' }, { min: 500, name: '조수' }, { min: 1500, name: '테크니션' },
    { min: 3000, name: '숙련공' }, { min: 5000, name: '기능장' }, { min: 7500, name: '엔지니어' },
    { min: 10500, name: '수석 엔지니어' }, { min: 14000, name: '설계 마스터' },
    { min: 18000, name: '발명가' }, { min: 22000, name: '기계의 거장' }
  ];

  function calc(r) {
    var base = r.baseScore;
    var attempts = Math.max(1, r.attempts || 1);
    var hints = Math.max(0, r.hintsUsed || 0);
    var time = Math.max(0, r.timeSec || 0);
    var attemptPenalty = Math.round(base * 0.2 * (attempts - 1));
    var hintPenalty = Math.round(base * 0.15 * hints);
    var timeBonus = Math.round(base * 0.2 * Math.max(0, 1 - time / 90));
    var score = Math.max(Math.round(base * 0.2), Math.round(base - attemptPenalty - hintPenalty + timeBonus));
    var stars = (attempts === 1 && hints === 0) ? 3 : (attempts <= 2 && hints <= 1) ? 2 : 1;
    return {
      score: score,
      stars: stars,
      breakdown: { base: base, attemptPenalty: attemptPenalty, hintPenalty: hintPenalty, timeBonus: timeBonus }
    };
  }

  function titleFor(total) {
    var i = 0;
    while (i + 1 < titles.length && total >= titles[i + 1].min) i++;
    var next = titles[i + 1] || null;
    var tr = G.i18n ? G.i18n.t : function (s) { return s; }; // 영어 화면에서는 칭호도 영어(관리 화면은 한국어)
    return { name: tr(titles[i].name), index: i, next: next ? tr(next.name) : null, toNext: next ? next.min - total : 0 };
  }

  G.score = { calc: calc, titles: titles, titleFor: titleFor };
})();
