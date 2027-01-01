/* 화면 전환과 UI. 주소의 # 값으로 화면을 나눕니다. */
(function () {
  var G = window.G507;
  var db = G.db, score = G.score;
  var T = G.i18n.t;   // 화면 글씨: 영어 설정이면 영어로(js/i18n.js). 한국어는 원문 그대로
  var app = document.getElementById('app');
  var header = document.getElementById('header');

  var BANDS = ['입문', '기초', '응용', '심화', '마스터'];
  var BAND_SIZE = 20;
  function freshState() { return { user: null, progress: {}, result: null, openBands: {}, flash: '' }; }
  var state = freshState();
  var renderSeq = 0;
  var mounted = false;
  var loginNotice = false;   // 이번 로그인 화면에서 안내문을 이미 띄웠는가
  var PLAY3D_URL = (G.config && G.config.PLAY3D_URL) || '/game507-3d.html';
  G.gameSettings = { levels: null, mode: '2d3d' };   // 교사가 정한 설정(읽기 전까지는 기본값)

  /* ───── 도우미 ───── */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;          // 직접 작성한 SVG 전용
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { append(el, x); });
    else el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  function gearSvg(cls) {
    var teeth = '';
    for (var i = 0; i < 10; i++) teeth += '<rect x="43" y="2" width="14" height="18" rx="3" transform="rotate(' + i * 36 + ' 50 50)"/>';
    return '<svg class="' + cls + '" viewBox="0 0 100 100" aria-hidden="true"><g fill="currentColor">' + teeth +
      '<path fill-rule="evenodd" d="M50 14a36 36 0 1 0 0 72a36 36 0 1 0 0-72zm0 22a14 14 0 1 1 0 28a14 14 0 1 1 0-28z"/></g></svg>';
  }
  function gear(cls) { return h('span', { class: 'gear-wrap', html: gearSvg(cls) }); }
  function stars(n, cls) {
    var el = h('span', { class: 'stars ' + (cls || ''), role: 'img', 'aria-label': T('별 {n}개', { n: n }) });
    for (var i = 0; i < 3; i++) el.appendChild(h('span', { class: i < n ? 'on' : 'off' }, '★'));
    return el;
  }
  function total() {
    return Object.values(state.progress).reduce(function (s, r) { return s + r.score; }, 0);
  }
  /* 학생에게 보이는 레벨만. 지도·이어서 하기·완료 수·다음 레벨이 모두 이 목록을 씁니다 */
  function levels() {
    var all = (G.levels || []).slice().sort(function (a, b) { return a.id - b.id; });
    var pick = G.gameSettings.levels;
    if (!pick) return all;
    var shown = all.filter(function (l) { return pick.indexOf(l.id) >= 0; });
    return shown.length ? shown : all;
  }
  function unlocked(level) {
    var list = levels(), i = list.indexOf(level);
    if (i < 0) return false;
    return i === 0 || !!state.progress[level.id] || !!state.progress[list[i - 1].id];
  }
  function nextAfter(id) {
    return levels().filter(function (l) { return l.id > id; })[0];
  }
  /* 아직 못 깬 첫 레벨(앞 레벨을 모두 깼으므로 항상 열려 있음). 다 깼으면 undefined */
  function nextLevel() {
    return levels().filter(function (l) { return !state.progress[l.id]; })[0];
  }
  function bandOf(level) { return Math.ceil(level.id / BAND_SIZE) - 1; }
  function fmt(n) { return n.toLocaleString('ko-KR'); }
  function maskId(id) {
    id = String(id);
    return id.charAt(0) + '**' + id.slice(3);
  }
  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }
  function errorText(e) {
    if (e && e.friendly) return T(e.message);
    console.warn(e);
    return T('문제가 생겼어요. 잠시 후 다시 시도해 주세요.');
  }

  /* ───── 게임 설정(교사) ───── */
  var settingsAsk = 0;
  /* 새로 읽어 G.gameSettings 에 담습니다. 달라졌으면 true. 못 읽으면 지금 값을 그대로 씁니다 */
  async function loadSettings() {
    var ask = ++settingsAsk;
    try {
      var next = await db.getSettings();
      if (ask !== settingsAsk || JSON.stringify(next) === JSON.stringify(G.gameSettings)) return false;
      G.gameSettings = next;
      return true;
    } catch (e) {
      console.warn(e);
      return false;
    }
  }
  function url3d(level) { return PLAY3D_URL + (PLAY3D_URL.indexOf('?') < 0 ? '?' : '&') + 'level=' + level.id + '&play=1'; }
  /* '2D로 풀고 3D로 보기': 다시 풀지 않고 완성된 기계가 움직이는 모습만 본다 */
  function url3dWatch(level) { return url3d(level) + '&watch=1'; }
  /* 레벨 열기: '3D만'이면 3D 화면으로, 나머지는 2D 풀이 화면으로 */
  function openLevel(level) {
    if (G.gameSettings.mode === '3d') location.assign(url3d(level));
    else go('#/play/' + level.id);
  }
  function teacherLink() {
    return h('a', { class: 'teacher-link', href: 'admin.html', title: T('교사용 관리 페이지') },
      h('img', { src: 'assets/teacher-icon.png', alt: '', width: 28, height: 28,
        onerror: function () { this.hidden = true; } }),
      h('span', null, T('교사용')));
  }

  /* ───── 머리글 ───── */
  function drawHeader(route) {
    header.hidden = !state.user || route === 'play';
    header.textContent = '';
    if (header.hidden) return;
    var t = total();
    append(header, [
      G.options.homeLink(),
      h('a', { class: 'brand', href: '#/map' }, gear('gear brand-gear'), h('span', { class: 'brand-name' }, h('span', { class: 'brand-long' }, T('기계공방 ')), '507')),
      h('nav', { class: 'nav' },
        h('a', { href: '#/map', class: route === 'map' ? 'active' : null }, T('레벨 지도')),
        h('a', { href: '#/ranking', class: route === 'ranking' ? 'active' : null }, T('랭킹')),
        h('a', { href: '/game507-3d.html', title: T('3D로 자유롭게 해 보기 (100레벨)') }, T('3D 연습'))),
      h('div', { class: 'me' },
        h('span', { class: 'me-name' }, state.user.name),
        h('span', { class: 'badge' }, score.titleFor(t).name),
        h('span', { class: 'me-score' }, fmt(t) + T('점')),
        h('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: logout }, T('로그아웃'))),
      teacherLink(),
      G.options.tools()
    ]);
  }
  async function logout() {
    try { await db.signOut(); } catch (e) { console.warn(e); }
    state = freshState();
    loginNotice = false;     // 다음 학생에게도 안내문을 보여 준다
    go('#/login');
  }

  /* ───── 로그인 / 회원가입 ───── */
  function loginView() {
    var signup = false;
    var msg = h('p', { class: 'form-error', role: 'alert' });

    function field(label, name, attrs) {
      var input = h('input', Object.assign({ name: name, required: true }, attrs));
      return h('label', { class: 'field' }, h('span', null, label), input);
    }
    var sid = field(T('학번'), 'studentId', { inputmode: 'numeric', maxlength: 6, autocomplete: 'username', placeholder: T('예: 20315') });
    var name = field(T('이름'), 'name', { maxlength: 20, autocomplete: 'name', placeholder: T('예: 홍길동') });
    var pw = field(T('비밀번호'), 'password', { type: 'password', maxlength: 64, autocomplete: 'current-password', placeholder: T('4자 이상') });
    var pw2 = field(T('비밀번호 확인'), 'password2', { type: 'password', maxlength: 64, autocomplete: 'new-password', placeholder: T('한 번 더 입력') });
    var submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' });
    var tabIn = h('button', { type: 'button', class: 'tab', onclick: function () { setMode(false); } }, T('로그인'));
    var tabUp = h('button', { type: 'button', class: 'tab', onclick: function () { setMode(true); } }, T('회원가입'));

    function setMode(v) {
      signup = v;
      tabIn.className = 'tab' + (v ? '' : ' active');
      tabUp.className = 'tab' + (v ? ' active' : '');
      tabIn.setAttribute('aria-pressed', String(!v));
      tabUp.setAttribute('aria-pressed', String(v));
      pw2.hidden = !v;
      pw2.lastChild.required = v;
      pw2.lastChild.disabled = !v;
      pw.lastChild.setAttribute('autocomplete', v ? 'new-password' : 'current-password');
      submit.textContent = T(v ? '가입하고 시작하기' : '공방 입장하기');
      msg.textContent = '';
    }

    var form = h('form', { class: 'card login-card', novalidate: true, onsubmit: async function (ev) {
      ev.preventDefault();
      msg.textContent = '';
      var data = {
        studentId: sid.lastChild.value.trim(),
        name: name.lastChild.value.trim(),
        password: pw.lastChild.value
      };
      var problem =
        !/^\d{4,6}$/.test(data.studentId) ? T('학번은 숫자 4~6자리로 입력해 주세요.') :
        !data.name ? T('이름을 입력해 주세요.') :
        data.password.length < 4 ? T('비밀번호는 4자 이상이어야 해요.') :
        signup && data.password !== pw2.lastChild.value ? T('비밀번호 확인이 서로 달라요.') : '';
      if (problem) { msg.textContent = problem; return; }
      submit.disabled = true;
      try {
        state.user = await (signup ? db.signUp(data) : db.signIn(data));
        state.progress = await db.getProgress();
        go('#/map');
      } catch (e) {
        msg.textContent = errorText(e);
      } finally {
        submit.disabled = false;
      }
    } }, h('div', { class: 'tabs' }, tabIn, tabUp), sid, name, pw, pw2, msg, submit);
    setMode(false);

    return h('section', { class: 'login' },
      h('div', { class: 'login-tools' }, G.options.homeLink(),
        h('div', { class: 'login-tools-right' }, teacherLink(), G.options.tools())),
      h('div', { class: 'hero' },
        h('div', { class: 'hero-gears' }, gear('gear g1'), gear('gear g2'), gear('gear g3')),
        G.config && G.config.TITLE_IMAGE ? h('img', { class: 'hero-img', src: G.config.TITLE_IMAGE, alt: '',
          onerror: function () { this.style.display = 'none'; } }) : null,
        h('h1', null, T('기계공방 '), h('em', null, '507')),
        h('p', null, T('알맞은 부품을 골라 멈춰 있는 기계를 움직여 보세요!'))),
      form,
      db.mode === 'local' ? h('p', { class: 'mode-badge' }, T('로컬 저장 모드 (DB 미연결)')) : null);
  }

  /* ───── 레벨 지도 ───── */
  function titleProgress(t) {
    var info = score.titleFor(t);
    var min = score.titles[info.index].min;
    var pct = info.next ? Math.round((t - min) / (t + info.toNext - min) * 100) : 100;
    return h('div', { class: 'title-progress' },
      h('div', { class: 'title-row' },
        h('span', { class: 'badge' }, info.name),
        h('span', { class: 'muted' }, info.next ? T('‘{next}’까지 {n}점', { next: info.next, n: fmt(info.toNext) }) : T('최고 칭호 달성!'))),
      h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 },
        h('div', { class: 'bar-fill', style: 'width:' + pct + '%' })));
  }

  function bar(pct, label, cls) {
    return h('div', { class: 'bar ' + (cls || ''), role: 'progressbar', 'aria-label': label,
      'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 },
      h('div', { class: 'bar-fill', style: 'width:' + pct + '%' }));
  }

  /* 타일 제목 말풍선: 마우스를 올리거나, 손가락으로 길게 누르면 보입니다 */
  var tip = null;
  function hideTip() { if (tip) { tip.remove(); tip = null; } }
  function showTip(el, text) {
    hideTip();
    tip = h('div', { class: 'tile-tip', role: 'tooltip' }, text);
    document.body.appendChild(tip);
    var r = el.getBoundingClientRect(), w = tip.offsetWidth;
    var x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, document.documentElement.clientWidth - w - 8));
    var y = r.top - tip.offsetHeight - 8;
    tip.style.left = x + 'px';
    tip.style.top = (y < 8 ? r.bottom + 8 : y) + 'px';
  }
  window.addEventListener('scroll', hideTip, { passive: true });

  function bindTip(el, text) {
    var timer = 0, held = false;
    function cancel() { clearTimeout(timer); }
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') showTip(el, text); });
    el.addEventListener('pointerleave', function () { cancel(); hideTip(); });
    el.addEventListener('pointerdown', function (e) {
      held = false;
      if (e.pointerType === 'mouse') return;
      cancel();
      timer = setTimeout(function () { held = true; showTip(el, text); }, 450);
    });
    el.addEventListener('pointerup', cancel);
    el.addEventListener('pointercancel', function () { cancel(); hideTip(); });
    el.addEventListener('focus', function () { if (el.matches(':focus-visible')) showTip(el, text); });
    el.addEventListener('blur', hideTip);
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    /* 길게 누른 뒤 손을 뗄 때는 레벨로 들어가지 않음 */
    return function wasHeld() { var v = held; held = false; return v; };
  }

  function mapView() {
    var list = levels();
    var byId = {};
    list.forEach(function (l) { byId[l.id] = l; });
    var cleared = list.filter(function (l) { return state.progress[l.id]; }).length;
    var resume = nextLevel();
    var picked = !!G.gameSettings.levels;   // 교사가 일부 레벨만 고른 경우
    var firstBand = picked && list.length ? bandOf(list[0]) : 0;
    var focusBand = resume ? bandOf(resume) : firstBand;
    var focusEl = null;

    var root = h('section', { class: 'map' },
      state.flash ? h('p', { class: 'flash', role: 'status' }, state.flash) : null,
      h('div', { class: 'card summary' },
        h('h2', null, T('레벨 지도')),
        h('p', { class: 'muted' }, T('완료 {done} / {total} 레벨', { done: cleared, total: list.length })),
        titleProgress(total())),
      h('div', { class: 'resume' + (resume ? ' sticky' : '') },
        resume ? h('button', { type: 'button', class: 'btn btn-primary btn-block', id: 'resume',
          onclick: function () { openLevel(resume); } }, T('▶ 이어서 하기 · Lv.{n}', { n: resume.id }))
          : h('p', { class: 'all-clear' }, T(list.length ? '모든 레벨을 완료했어요! 원하는 레벨을 다시 풀어 보세요.' : '레벨을 준비하고 있어요.'))));

    BANDS.forEach(function (ko, b) {
      var name = T(ko);
      var first = b * BAND_SIZE + 1, last = first + BAND_SIZE - 1;
      var have = list.filter(function (l) { return bandOf(l) === b; });
      if (picked && !have.length) return;   // 보이는 레벨이 없는 단계는 숨김
      var done = have.filter(function (l) { return state.progress[l.id]; }).length;
      var grid = h('div', { class: 'tiles', id: 'band-' + (b + 1) });
      if (picked) have.forEach(function (l) { grid.appendChild(tile(l.id, l)); });
      else for (var n = first; n <= last; n++) grid.appendChild(tile(n, byId[n]));
      /* 직접 접거나 편 단계는 그대로, 나머지는 이어서 할 단계만 펼침 */
      grid.hidden = !(b in state.openBands ? state.openBands[b] : b === focusBand);

      var head = h('button', { type: 'button', class: 'band-head', 'aria-expanded': String(!grid.hidden), 'aria-controls': grid.id,
        onclick: function () {
          hideTip();
          grid.hidden = !grid.hidden;
          state.openBands[b] = !grid.hidden;
          head.setAttribute('aria-expanded', String(!grid.hidden));
        } },
        h('span', { class: 'band-arrow', 'aria-hidden': 'true' }),
        h('span', { class: 'band-name' }, name, h('small', null, first + '~' + last)),
        h('span', { class: 'band-count' }, have.length ? done + ' / ' + have.length : T('준비 중')),
        bar(have.length ? Math.round(done / have.length * 100) : 0, T('{name} 진행률', { name: name }), 'band-bar'));

      var box = h('div', { class: 'band card' }, h('h3', null, head), grid);
      if (b === focusBand) focusEl = box;
      root.appendChild(box);
    });
    return { view: root, start: function () {
      if (focusBand > firstBand && focusEl && !state.flash) focusEl.scrollIntoView({ block: 'start' });
    } };

    function tile(n, level) {
      var num = h('span', { class: 'tile-num' }, n);
      if (!level) {
        return h('div', { class: 'tile soon', 'aria-label': T('{n}레벨 준비 중', { n: n }) },
          num, h('span', { class: 'lock', 'aria-hidden': 'true' }), h('span', { class: 'tile-sub' }, T('준비 중')));
      }
      var done = state.progress[level.id];
      var open = unlocked(level);
      var el = h('button', {
        type: 'button',
        class: 'tile ' + (done ? 'done' : open ? 'open' : 'locked') + (level === resume ? ' current' : ''),
        'data-level': level.id,
        'aria-disabled': open ? null : 'true',
        'aria-label': T('{n}레벨 {title}', { n: n, title: level.title }) + (done ? T(' 별 {n}개', { n: done.stars }) : open ? '' : T(' 잠김'))
      }, num,
        done ? stars(done.stars) : open ? h('span', { class: 'tile-sub' }, T('도전!'))
          : [h('span', { class: 'lock', 'aria-hidden': 'true' }), h('span', { class: 'tile-sub' }, T('잠김'))]);
      var wasHeld = bindTip(el, level.title);
      el.addEventListener('click', function () {
        if (wasHeld() || !open) return;
        openLevel(level);
      });
      return el;
    }
  }

  /* ───── 플레이 ───── */
  function playView(level) {
    var stage = h('div', { id: 'stage' });
    var view = h('section', { class: 'play' },
      h('div', { class: 'play-bar' },
        h('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: function () { go('#/map'); } }, T('← 지도')),
        h('h2', null, h('small', null, 'Lv.' + level.id), ' ', level.title),
        h('span', { class: 'me-score' }, fmt(total()) + T('점')),
        G.options.tools()),
      stage);
    return { view: view, start: function () {
      var seq = renderSeq, handled = false;
      mounted = true;
      G.engine.mount(stage, level, { onResult: function (r) {
        if (handled || seq !== renderSeq || !r || !r.correct) return;
        handled = true;
        finish(level, r);
      } });
    } };
  }

  async function finish(level, r) {
    var calc = score.calc({ baseScore: level.baseScore, attempts: r.attempts, hintsUsed: r.hintsUsed, timeSec: r.timeSec });
    var before = total();
    var old = state.progress[level.id];
    var res = {
      level: level, calc: calc, run: r, before: before, previous: old ? old.score : null,
      record: { levelId: level.id, score: calc.score, stars: calc.stars,
        attempts: r.attempts, hintsUsed: r.hintsUsed, timeSec: r.timeSec },
      saveError: ''
    };
    state.progress[level.id] = {
      score: Math.max(calc.score, old ? old.score : 0),
      stars: Math.max(calc.stars, old ? old.stars : 0)
    };
    try { await db.saveResult(res.record); }
    catch (e) { res.saveError = errorText(e); }
    state.result = res;
    go('#/result');
    G.emit('stars', { n: calc.stars });
    if (score.titleFor(total()).index > score.titleFor(before).index) G.emit('title');
  }

  /* ───── 결과 ───── */
  function resultView(res) {
    var b = res.calc.breakdown, t = total();
    var nowTitle = score.titleFor(t), oldTitle = score.titleFor(res.before);
    var list = levels(), next = nextAfter(res.level.id);
    var then3d = G.gameSettings.mode === '2d3d';   // 2D를 맞혔으니 같은 기계를 3D로 본다(다시 풀지 않는다)
    var band = bandOf(res.level);
    var bandDone = res.previous === null && list.indexOf(res.level) >= 0 && list.every(function (l) { return bandOf(l) !== band || !!state.progress[l.id]; });

    function row(label, value, cls) {
      return h('div', { class: 'row ' + (cls || '') }, h('dt', null, label), h('dd', null, value));
    }
    var saveBox = null;
    if (res.saveError) {
      var text = h('span', null, T('점수가 아직 저장되지 않았어요. {error}', { error: res.saveError }));
      saveBox = h('div', { class: 'form-error' }, text, ' ',
        h('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: async function () {
          try { await db.saveResult(res.record); res.saveError = ''; render(); }
          catch (e) { text.textContent = errorText(e); }
        } }, T('다시 저장')));
    }

    return h('section', { class: 'result card' },
      h('p', { class: 'muted' }, 'Lv.' + res.level.id + ' ' + res.level.title),
      h('h2', null, T('기계가 움직였어요!')),
      stars(res.calc.stars, 'big'),
      h('p', { class: 'result-score' }, h('strong', { id: 'result-score' }, res.calc.score), T('점')),
      h('dl', { class: 'breakdown' },
        row(T('기본 점수'), '+' + b.base),
        row(T('다시 도전 {n}회', { n: res.run.attempts - 1 }), '−' + b.attemptPenalty, b.attemptPenalty ? 'minus' : ''),
        row(T('힌트 {n}회', { n: res.run.hintsUsed }), '−' + b.hintPenalty, b.hintPenalty ? 'minus' : ''),
        row(T('빠른 해결 보너스 ({n}초)', { n: Math.round(res.run.timeSec) }), '+' + b.timeBonus, b.timeBonus ? 'plus' : '')),
      res.previous !== null ? h('p', { class: 'muted' },
        T(res.calc.score > res.previous ? '최고 기록을 새로 세웠어요! (이전 {n}점)'
          : '이 레벨의 최고 점수 {n}점은 그대로 유지돼요.', { n: res.previous })) : null,
      bandDone ? h('div', { class: 'band-done', role: 'status' },
        h('strong', null, '🏁 ' + T('{band} 단계 완료!', { band: T(BANDS[band]) })),
        h('span', null, T(next ? '다음 단계에 도전해 보세요.' : '마지막 문제까지 해냈어요.'))) : null,
      nowTitle.index > oldTitle.index ? h('div', { class: 'levelup', role: 'status' },
        h('div', { class: 'levelup-gears', 'aria-hidden': 'true' }, gear('gear'), gear('gear'), gear('gear')),
        h('strong', null, T('칭호 승급!')),
        h('span', null, '‘' + oldTitle.name + '’ → ‘' + nowTitle.name + '’')) : null,
      h('p', { class: 'total' }, T('총점 '), h('strong', null, fmt(t)), T('점')),
      titleProgress(t),
      saveBox,
      h('div', { class: 'actions' },
        next ? h('button', { type: 'button', class: 'btn btn-primary', id: 'next', onclick: function () { openLevel(next); } }, T('다음 레벨 →')) : null,
        // 3D 는 보고 싶을 때만: 다음 레벨로 바로 갈 수 있다
        then3d ? h('button', { type: 'button', class: 'btn btn-ghost', id: 'see3d',
          onclick: function () { location.assign(url3dWatch(res.level)); } }, T('3D로 보기')) : null,
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: function () { openLevel(res.level); } }, T('다시 풀기')),
        h('button', { type: 'button', class: next ? 'btn btn-ghost' : 'btn btn-primary', onclick: function () { go('#/map'); } }, T('지도로'))));
  }

  /* ───── 랭킹 ───── */
  function rankingView() {
    var body = h('div', null, h('p', { class: 'loading' }, T('불러오는 중…')));
    var view = h('section', { class: 'ranking card' }, h('h2', null, T('랭킹 TOP 20')), body);
    db.getRanking(20).then(function (rows) {
      body.textContent = '';
      if (!rows.length) { body.appendChild(h('p', { class: 'muted' }, T('아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!'))); return; }
      body.appendChild(h('table', null,
        h('thead', null, h('tr', null, ['순위', '학번', '이름', '칭호', '총점'].map(function (x) { return h('th', { scope: 'col' }, T(x)); }))),
        h('tbody', null, rows.map(function (r, i) {
          return h('tr', { class: String(r.studentId) === state.user.studentId ? 'mine' : null },
            h('td', { class: 'rank r' + (i + 1) }, i + 1),
            h('td', null, maskId(r.studentId)),
            h('td', { class: 'nm' }, r.name),
            h('td', { class: 'tt' }, score.titleFor(r.total).name),
            h('td', { class: 'num' }, fmt(r.total)));
        }))));
    }).catch(function (e) {
      body.textContent = '';
      body.appendChild(h('p', { class: 'form-error' }, errorText(e)));
    });
    return view;
  }

  /* ───── 라우터 ───── */
  function render() {
    renderSeq++;
    hideTip();
    if (mounted) {
      mounted = false;
      try { G.engine.unmount(); } catch (e) { console.warn(e); }
    }
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    var route = parts[0] || 'map';
    var level = null;

    if (!state.user) route = 'login';
    else if (route === 'next') {
      /* 3D 화면의 '다음' → #/next/N : 보이는 레벨 가운데 N 다음으로 */
      var from = Number(parts[1]) || 0, target = from ? nextAfter(from) : null;
      route = 'map';
      if (target && unlocked(target)) {
        if (G.gameSettings.mode === '3d') { location.replace(url3d(target)); return; }
        if (G.engine) { route = 'play'; level = target; }
      } else if (from && !target) {
        state.flash = T(nextLevel() ? '마지막 레벨까지 왔어요! 아직 남은 레벨도 풀어 보세요.' : '🏁 모두 완료! 모든 레벨을 해냈어요.');
      }
    } else if (route === 'play') {
      level = levels().filter(function (l) { return String(l.id) === parts[1]; })[0];
      if (!level || !G.engine || !unlocked(level)) route = 'map';
      else if (G.gameSettings.mode === '3d') { location.replace(url3d(level)); return; }
    } else if (route === 'result') {
      if (!state.result) route = 'map';
    } else if (route !== 'ranking') route = 'map';

    var wanted = route === 'play' ? '#/play/' + level.id : '#/' + route;
    if (location.hash !== wanted) history.replaceState(null, '', wanted);

    if (route !== 'map') state.flash = '';
    document.body.dataset.route = route;
    drawHeader(route);
    app.textContent = '';
    window.scrollTo(0, 0);

    if (route === 'login') app.appendChild(loginView());
    else if (route === 'map') {
      var map = mapView();
      app.appendChild(map.view);
      map.start();
      /* 지도에 올 때마다 설정을 다시 읽고, 달라졌으면 다시 그립니다 */
      var seq = renderSeq;
      loadSettings().then(function (changed) { if (changed && seq === renderSeq) render(); });
    }
    else if (route === 'result') app.appendChild(resultView(state.result));
    else if (route === 'ranking') app.appendChild(rankingView());
    else {
      var play = playView(level);
      app.appendChild(play.view);
      play.start();
    }

    /* 시작 전 안내문: 로그인 화면이 나올 때마다, 바로 입장한 때는 접속할 때 한 번 */
    if (route !== 'login') G.options.noticeOnce('2d');
    else if (!loginNotice) { loginNotice = true; G.options.showNotice('2d'); }
  }

  async function start() {
    /* 첫 화면 전에 설정을 읽되, 서버가 느리면 5초 뒤에는 그냥 시작합니다(늦게 오면 다음 화면부터 반영) */
    var settingsReady = Promise.race([loadSettings(), new Promise(function (ok) { setTimeout(ok, 5000); })]);
    try {
      state.user = await db.currentUser();
      if (state.user) state.progress = await db.getProgress();
    } catch (e) {
      state.user = null;
      console.warn(e);
    }
    await settingsReady;
    window.addEventListener('hashchange', render);
    /* 3D 화면에서 '뒤로' 돌아와 화면이 그대로 되살아난 경우: 기록과 설정을 새로 읽습니다 */
    window.addEventListener('pageshow', async function (e) {
      if (!e.persisted || !state.user) return;
      await loadSettings();
      try { state.progress = await db.getProgress(); } catch (err) { console.warn(err); }
      render();
    });
    render();
  }
  start();
})();
