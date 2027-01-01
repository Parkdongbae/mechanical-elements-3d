/* 화면 전환과 UI. 주소의 # 값으로 화면을 나눕니다. */
(function () {
  var G = window.G507;
  var db = G.db, score = G.score;
  var app = document.getElementById('app');
  var header = document.getElementById('header');

  var BANDS = ['입문', '기초', '응용', '심화', '마스터'];
  var BAND_SIZE = 20;
  function freshState() { return { user: null, progress: {}, result: null, openBands: {} }; }
  var state = freshState();
  var renderSeq = 0;
  var mounted = false;
  var loginNotice = false;   // 이번 로그인 화면에서 안내문을 이미 띄웠는가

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
    var el = h('span', { class: 'stars ' + (cls || ''), role: 'img', 'aria-label': '별 ' + n + '개' });
    for (var i = 0; i < 3; i++) el.appendChild(h('span', { class: i < n ? 'on' : 'off' }, '★'));
    return el;
  }
  function total() {
    return Object.values(state.progress).reduce(function (s, r) { return s + r.score; }, 0);
  }
  function levels() {
    return (G.levels || []).slice().sort(function (a, b) { return a.id - b.id; });
  }
  function unlocked(level) {
    var list = levels(), i = list.indexOf(level);
    return i === 0 || !!state.progress[level.id] || !!(i > 0 && state.progress[list[i - 1].id]);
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
    if (e && e.friendly) return e.message;
    console.warn(e);
    return '문제가 생겼어요. 잠시 후 다시 시도해 주세요.';
  }

  /* ───── 머리글 ───── */
  function drawHeader(route) {
    header.hidden = !state.user || route === 'play';
    header.textContent = '';
    if (header.hidden) return;
    var t = total();
    append(header, [
      G.options.homeLink(),
      h('a', { class: 'brand', href: '#/map' }, gear('gear brand-gear'), h('span', { class: 'brand-name' }, h('span', { class: 'brand-long' }, '기계공방 '), '507')),
      h('nav', { class: 'nav' },
        h('a', { href: '#/map', class: route === 'map' ? 'active' : null }, '레벨 지도'),
        h('a', { href: '#/ranking', class: route === 'ranking' ? 'active' : null }, '랭킹')),
      h('div', { class: 'me' },
        h('span', { class: 'me-name' }, state.user.name),
        h('span', { class: 'badge' }, score.titleFor(t).name),
        h('span', { class: 'me-score' }, fmt(t) + '점'),
        h('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: logout }, '로그아웃')),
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
    var sid = field('학번', 'studentId', { inputmode: 'numeric', maxlength: 6, autocomplete: 'username', placeholder: '예: 20315' });
    var name = field('이름', 'name', { maxlength: 20, autocomplete: 'name', placeholder: '예: 홍길동' });
    var pw = field('비밀번호', 'password', { type: 'password', maxlength: 64, autocomplete: 'current-password', placeholder: '4자 이상' });
    var pw2 = field('비밀번호 확인', 'password2', { type: 'password', maxlength: 64, autocomplete: 'new-password', placeholder: '한 번 더 입력' });
    var submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' });
    var tabIn = h('button', { type: 'button', class: 'tab', onclick: function () { setMode(false); } }, '로그인');
    var tabUp = h('button', { type: 'button', class: 'tab', onclick: function () { setMode(true); } }, '회원가입');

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
      submit.textContent = v ? '가입하고 시작하기' : '공방 입장하기';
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
        !/^\d{4,6}$/.test(data.studentId) ? '학번은 숫자 4~6자리로 입력해 주세요.' :
        !data.name ? '이름을 입력해 주세요.' :
        data.password.length < 4 ? '비밀번호는 4자 이상이어야 해요.' :
        signup && data.password !== pw2.lastChild.value ? '비밀번호 확인이 서로 달라요.' : '';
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
      h('div', { class: 'login-tools' }, G.options.homeLink(), G.options.tools()),
      h('div', { class: 'hero' },
        h('div', { class: 'hero-gears' }, gear('gear g1'), gear('gear g2'), gear('gear g3')),
        G.config && G.config.TITLE_IMAGE ? h('img', { class: 'hero-img', src: G.config.TITLE_IMAGE, alt: '',
          onerror: function () { this.style.display = 'none'; } }) : null,
        h('h1', null, '기계공방 ', h('em', null, '507')),
        h('p', null, '알맞은 부품을 골라 멈춰 있는 기계를 움직여 보세요!')),
      form,
      db.mode === 'local' ? h('p', { class: 'mode-badge' }, '로컬 저장 모드 (DB 미연결)') : null);
  }

  /* ───── 레벨 지도 ───── */
  function titleProgress(t) {
    var info = score.titleFor(t);
    var min = score.titles[info.index].min;
    var pct = info.next ? Math.round((t - min) / (t + info.toNext - min) * 100) : 100;
    return h('div', { class: 'title-progress' },
      h('div', { class: 'title-row' },
        h('span', { class: 'badge' }, info.name),
        h('span', { class: 'muted' }, info.next ? '‘' + info.next + '’까지 ' + fmt(info.toNext) + '점' : '최고 칭호 달성!')),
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
    var focusBand = resume ? bandOf(resume) : 0;
    var focusEl = null;

    var root = h('section', { class: 'map' },
      h('div', { class: 'card summary' },
        h('h2', null, '레벨 지도'),
        h('p', { class: 'muted' }, '완료 ' + cleared + ' / ' + list.length + ' 레벨'),
        titleProgress(total())),
      h('div', { class: 'resume' + (resume ? ' sticky' : '') },
        resume ? h('button', { type: 'button', class: 'btn btn-primary btn-block', id: 'resume',
          onclick: function () { go('#/play/' + resume.id); } }, '▶ 이어서 하기 · Lv.' + resume.id)
          : h('p', { class: 'all-clear' }, list.length ? '모든 레벨을 완료했어요! 원하는 레벨을 다시 풀어 보세요.' : '레벨을 준비하고 있어요.')),
      h('p', { class: 'sample3d' }, h('a', { href: '/game507-3d.html' }, '3D 샘플 체험해 보기 (3레벨)')));

    BANDS.forEach(function (name, b) {
      var first = b * BAND_SIZE + 1, last = first + BAND_SIZE - 1;
      var have = list.filter(function (l) { return bandOf(l) === b; });
      var done = have.filter(function (l) { return state.progress[l.id]; }).length;
      var grid = h('div', { class: 'tiles', id: 'band-' + (b + 1) });
      for (var n = first; n <= last; n++) grid.appendChild(tile(n, byId[n]));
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
        h('span', { class: 'band-count' }, have.length ? done + ' / ' + have.length : '준비 중'),
        bar(have.length ? Math.round(done / have.length * 100) : 0, name + ' 진행률', 'band-bar'));

      var box = h('div', { class: 'band card' }, h('h3', null, head), grid);
      if (b === focusBand) focusEl = box;
      root.appendChild(box);
    });
    return { view: root, start: function () {
      if (focusBand > 0) focusEl.scrollIntoView({ block: 'start' });
    } };

    function tile(n, level) {
      var num = h('span', { class: 'tile-num' }, n);
      if (!level) {
        return h('div', { class: 'tile soon', 'aria-label': n + '레벨 준비 중' },
          num, h('span', { class: 'lock', 'aria-hidden': 'true' }), h('span', { class: 'tile-sub' }, '준비 중'));
      }
      var done = state.progress[level.id];
      var open = unlocked(level);
      var el = h('button', {
        type: 'button',
        class: 'tile ' + (done ? 'done' : open ? 'open' : 'locked') + (level === resume ? ' current' : ''),
        'data-level': level.id,
        'aria-disabled': open ? null : 'true',
        'aria-label': n + '레벨 ' + level.title + (done ? ' 별 ' + done.stars + '개' : open ? '' : ' 잠김')
      }, num,
        done ? stars(done.stars) : open ? h('span', { class: 'tile-sub' }, '도전!')
          : [h('span', { class: 'lock', 'aria-hidden': 'true' }), h('span', { class: 'tile-sub' }, '잠김')]);
      var wasHeld = bindTip(el, level.title);
      el.addEventListener('click', function () {
        if (wasHeld() || !open) return;
        go('#/play/' + level.id);
      });
      return el;
    }
  }

  /* ───── 플레이 ───── */
  function playView(level) {
    var stage = h('div', { id: 'stage' });
    var view = h('section', { class: 'play' },
      h('div', { class: 'play-bar' },
        h('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: function () { go('#/map'); } }, '← 지도'),
        h('h2', null, h('small', null, 'Lv.' + level.id), ' ', level.title),
        h('span', { class: 'me-score' }, fmt(total()) + '점'),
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
    var list = levels(), next = list[list.indexOf(res.level) + 1];
    var band = bandOf(res.level);
    var bandDone = res.previous === null && list.every(function (l) { return bandOf(l) !== band || !!state.progress[l.id]; });

    function row(label, value, cls) {
      return h('div', { class: 'row ' + (cls || '') }, h('dt', null, label), h('dd', null, value));
    }
    var saveBox = null;
    if (res.saveError) {
      var text = h('span', null, '점수가 아직 저장되지 않았어요. ' + res.saveError);
      saveBox = h('div', { class: 'form-error' }, text, ' ',
        h('button', { type: 'button', class: 'btn btn-ghost btn-small', onclick: async function () {
          try { await db.saveResult(res.record); res.saveError = ''; render(); }
          catch (e) { text.textContent = errorText(e); }
        } }, '다시 저장'));
    }

    return h('section', { class: 'result card' },
      h('p', { class: 'muted' }, 'Lv.' + res.level.id + ' ' + res.level.title),
      h('h2', null, '기계가 움직였어요!'),
      stars(res.calc.stars, 'big'),
      h('p', { class: 'result-score' }, h('strong', { id: 'result-score' }, res.calc.score), '점'),
      h('dl', { class: 'breakdown' },
        row('기본 점수', '+' + b.base),
        row('다시 도전 ' + (res.run.attempts - 1) + '회', '−' + b.attemptPenalty, b.attemptPenalty ? 'minus' : ''),
        row('힌트 ' + res.run.hintsUsed + '회', '−' + b.hintPenalty, b.hintPenalty ? 'minus' : ''),
        row('빠른 해결 보너스 (' + Math.round(res.run.timeSec) + '초)', '+' + b.timeBonus, b.timeBonus ? 'plus' : '')),
      res.previous !== null ? h('p', { class: 'muted' },
        res.calc.score > res.previous ? '최고 기록을 새로 세웠어요! (이전 ' + res.previous + '점)'
          : '이 레벨의 최고 점수 ' + res.previous + '점은 그대로 유지돼요.') : null,
      bandDone ? h('div', { class: 'band-done', role: 'status' },
        h('strong', null, '🏁 ' + BANDS[band] + ' 단계 완료!'),
        h('span', null, next ? '다음 단계에 도전해 보세요.' : '마지막 문제까지 해냈어요.')) : null,
      nowTitle.index > oldTitle.index ? h('div', { class: 'levelup', role: 'status' },
        h('div', { class: 'levelup-gears', 'aria-hidden': 'true' }, gear('gear'), gear('gear'), gear('gear')),
        h('strong', null, '칭호 승급!'),
        h('span', null, '‘' + oldTitle.name + '’ → ‘' + nowTitle.name + '’')) : null,
      h('p', { class: 'total' }, '총점 ', h('strong', null, fmt(t)), '점'),
      titleProgress(t),
      saveBox,
      h('div', { class: 'actions' },
        next ? h('button', { type: 'button', class: 'btn btn-primary', onclick: function () { go('#/play/' + next.id); } }, '다음 레벨 →') : null,
        h('button', { type: 'button', class: 'btn btn-ghost', onclick: function () { go('#/play/' + res.level.id); } }, '다시 풀기'),
        h('button', { type: 'button', class: next ? 'btn btn-ghost' : 'btn btn-primary', onclick: function () { go('#/map'); } }, '지도로')));
  }

  /* ───── 랭킹 ───── */
  function rankingView() {
    var body = h('div', null, h('p', { class: 'loading' }, '불러오는 중…'));
    var view = h('section', { class: 'ranking card' }, h('h2', null, '랭킹 TOP 20'), body);
    db.getRanking(20).then(function (rows) {
      body.textContent = '';
      if (!rows.length) { body.appendChild(h('p', { class: 'muted' }, '아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!')); return; }
      body.appendChild(h('table', null,
        h('thead', null, h('tr', null, ['순위', '학번', '이름', '칭호', '총점'].map(function (x) { return h('th', { scope: 'col' }, x); }))),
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
    else if (route === 'play') {
      level = levels().filter(function (l) { return String(l.id) === parts[1]; })[0];
      if (!level || !G.engine || !unlocked(level)) route = 'map';
    } else if (route === 'result') {
      if (!state.result) route = 'map';
    } else if (route !== 'ranking') route = 'map';

    var wanted = route === 'play' ? '#/play/' + level.id : '#/' + route;
    if (location.hash !== wanted) history.replaceState(null, '', wanted);

    document.body.dataset.route = route;
    drawHeader(route);
    app.textContent = '';
    window.scrollTo(0, 0);

    if (route === 'login') app.appendChild(loginView());
    else if (route === 'map') {
      var map = mapView();
      app.appendChild(map.view);
      map.start();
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
    try {
      state.user = await db.currentUser();
      if (state.user) state.progress = await db.getProgress();
    } catch (e) {
      state.user = null;
      console.warn(e);
    }
    window.addEventListener('hashchange', render);
    render();
  }
  start();
})();
