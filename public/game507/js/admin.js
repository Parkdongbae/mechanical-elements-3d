/* 기계공방 507 — 교사용 관리 페이지. 교사 여부는 서버(is_teacher, admin_* RPC)가 판단합니다.
   학생이 입력한 글자는 textContent 로만 화면에 넣습니다. */
(function () {
  'use strict';
  var G = window.G507 || {};
  var cfg = G.config || {};
  var BANDS = ['입문', '기초', '응용', '심화', '마스터'];
  var LEVELS = {};
  (G.levels || []).forEach(function (l) { LEVELS[l.id] = l; });

  var sb = null;
  var state = {
    students: [], stats: {}, loaded: false, signedIn: false, detailId: null,
    sort: { key: 'student_id', dir: 1 }, levelSort: { key: 'id', dir: 1 }
  };

  function $(id) { return document.getElementById(id); }
  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { append(el, x); });
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  function put(el) {
    el.textContent = '';
    for (var i = 1; i < arguments.length; i++) append(el, arguments[i]);
  }

  /* ───────── 표시 형식 ───────── */
  function num(n) { return Number(n).toLocaleString('ko-KR'); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(iso) {
    if (!iso) return '-';
    var d = new Date(iso);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function ymdhm(iso) {
    if (!iso) return '-';
    var d = new Date(iso);
    return ymd(iso) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function ago(iso) {
    if (!iso) return '-';
    var min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (min < 1) return '방금';
    if (min < 60) return min + '분 전';
    if (min < 24 * 60) return Math.floor(min / 60) + '시간 전';
    if (min < 7 * 24 * 60) return Math.floor(min / 1440) + '일 전';
    return ymd(iso);
  }
  function duration(sec) {
    if (sec === null || sec === undefined) return '-';
    sec = Math.round(Number(sec));
    return sec < 60 ? sec + '초' : Math.floor(sec / 60) + '분 ' + (sec % 60) + '초';
  }
  function levelTitle(id) { return LEVELS[id] ? LEVELS[id].title : '레벨 ' + id; }
  function titleName(total) { return G.score.titleFor(total).name; }
  function isTest(s) { return /^999/.test(s.student_id); }

  /* ───────── 오류 ───────── */
  function message(error) {
    var m = (error && error.message) || String(error || '');
    if (/invalid login credentials/i.test(m)) return '이메일 또는 비밀번호가 맞지 않습니다.';
    if (/not confirmed/i.test(m)) return '이메일 확인이 끝나지 않은 계정입니다.';
    if (/rate limit|too many|security purposes/i.test(m)) return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
    if (/fetch|network|load failed/i.test(m)) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
    if (/jwt|session.*(missing|expired|not found)|refresh token/i.test(m)) return '로그인이 만료되었습니다. 다시 로그인해 주세요.';
    if (/different from the old|same.?password/i.test(m)) return '지금 쓰는 비밀번호와 다른 비밀번호를 입력해 주세요.';
    if (/reauthentication|nonce/i.test(m)) return '보안을 위해 로그아웃한 뒤 다시 로그인하고 바꿔 주세요.';
    if (/weak|password should/i.test(m)) return '비밀번호가 너무 단순합니다. 더 길고 어려운 비밀번호를 써 주세요.';
    if (/permission denied/i.test(m)) return '이 작업을 할 권한이 없습니다.';
    if (/[가-힣]/.test(m)) return m;
    return '서버 오류가 발생했습니다: ' + m;
  }
  function check(res) { if (res.error) throw res.error; return res.data; }
  function notice(kind, text) {
    $('dash-error').hidden = kind !== 'error';
    $('dash-ok').hidden = kind !== 'ok';
    if (kind) $('dash-' + kind).textContent = text;
  }

  /* 서버는 한 번에 최대 1000행만 보내므로 나눠 받습니다 */
  async function rpcAll(name) {
    var all = [], size = 1000;
    for (var from = 0; ; from += size) {
      var rows = check(await sb.rpc(name).range(from, from + size - 1));
      all = all.concat(rows);
      if (rows.length < size) return all;
    }
  }

  /* ───────── 로그인 ───────── */
  function showLogin(error) {
    state.signedIn = false;
    state.loaded = false;
    state.students = [];
    state.stats = {};
    resetSettings();
    if ($('detail').open) $('detail').close();
    put($('student-table'));
    put($('level-table'));
    $('account-form').reset();
    $('account-error').textContent = $('account-ok').textContent = '';
    $('boot').hidden = true;
    $('dash').hidden = true;
    $('login').hidden = false;
    $('logout').hidden = true;
    $('who').hidden = true;
    $('login-error').textContent = error || '';
  }
  async function signOut() {
    state.signedIn = false;
    try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* 화면은 로그아웃 상태로 */ }
  }
  async function enter(user) {
    var teacher = check(await sb.rpc('is_teacher'));
    if (teacher !== true) {
      await signOut();
      showLogin('교사 계정이 아닙니다.');
      return;
    }
    state.signedIn = true;
    $('boot').hidden = true;
    $('login').hidden = true;
    $('password').value = '';
    $('dash').hidden = false;
    $('logout').hidden = false;
    $('who').textContent = user.email;
    $('who').hidden = false;
    selectTab('students');
    loadSettings();
    await load();
  }

  async function load() {
    var btn = $('refresh');
    btn.disabled = true;
    btn.textContent = '불러오는 중…';
    notice(null);
    if (!state.loaded) {
      put($('student-table'), h('p', { class: 'loading' }, '학생 목록을 불러오는 중…'));
      put($('level-table'), h('p', { class: 'loading' }, '통계를 불러오는 중…'));
    }
    try {
      var out = await Promise.all([rpcAll('admin_students'), rpcAll('admin_level_stats')]);
      if (!state.signedIn) return;
      state.students = out[0].map(function (s) {
        return Object.assign({}, s, { total: Number(s.total), cleared: Number(s.cleared), stars: Number(s.stars) });
      });
      state.stats = {};
      out[1].forEach(function (r) { state.stats[r.level_id] = r; });
      state.loaded = true;
      fillPrefixes();
      renderStudents();
      renderLevels();
    } catch (e) {
      if (!state.signedIn) return;
      notice('error', message(e));
      if (!state.loaded) {
        put($('student-table'), h('p', { class: 'muted' }, '목록을 불러오지 못했습니다. 새로고침을 눌러 주세요.'));
        put($('level-table'), h('p', { class: 'muted' }, '통계를 불러오지 못했습니다. 새로고침을 눌러 주세요.'));
      }
    } finally {
      btn.disabled = false;
      btn.textContent = '새로고침';
    }
  }

  /* ───────── 표 공통 ─────────
     cols: { key, label, value(row) 정렬값, cell(row) 표시, num, wide } */
  function table(cols, rows, sort, onSort, rowAttrs, name) {
    if (sort) {
      var col = cols.find(function (c) { return c.key === sort.key; });
      rows.sort(function (a, b) {
        var x = col.value(a), y = col.value(b);
        var nx = x === null || x === undefined, ny = y === null || y === undefined;
        if (nx || ny) return nx && ny ? 0 : nx ? 1 : -1;   // 값이 없으면 항상 뒤로
        var c = typeof x === 'string' ? x.localeCompare(y, 'ko', { numeric: true }) : x - y;
        return c * sort.dir;
      });
    }
    var head = h('tr', null, cols.map(function (c) {
      if (!sort) return h('th', { scope: 'col' }, c.label);
      var on = sort.key === c.key;
      return h('th', { scope: 'col', 'aria-sort': on ? (sort.dir > 0 ? 'ascending' : 'descending') : null },
        h('button', { type: 'button', class: 'sort', onclick: function () { onSort(c.key, on ? -sort.dir : 1); } },
          c.label, h('span', { 'aria-hidden': 'true' }, on ? (sort.dir > 0 ? ' ▲' : ' ▼') : '')));
    }));
    var body = rows.map(function (r) {
      return h('tr', rowAttrs ? rowAttrs(r) : null, cols.map(function (c) {
        return h('td', { 'data-label': c.label, class: (c.num ? 'num ' : '') + (c.wide ? 'wide' : '') }, c.cell(r));
      }));
    });
    /* 좁은 화면에서는 표 머리글 대신 정렬 선택 상자를 씁니다 */
    var mobileSort = sort && h('label', { class: 'mobile-sort' }, '정렬 ',
      h('select', {
        onchange: function (e) { var v = e.target.value.split(':'); onSort(v[0], Number(v[1])); }
      }, cols.map(function (c) {
        return [1, -1].map(function (d) {
          return h('option', { value: c.key + ':' + d, selected: sort.key === c.key && sort.dir === d },
            c.label + (d > 0 ? ' ▲ 오름차순' : ' ▼ 내림차순'));
        });
      })));
    return [mobileSort, h('table', { class: 'data ' + name }, h('thead', null, head), h('tbody', null, body))];
  }

  function progressBar(cleared) {
    return h('span', { class: 'progress' },
      h('span', null, cleared + '/100'),
      h('span', { class: 'bar', 'aria-hidden': 'true' }, h('span', { class: 'bar-fill', style: 'display:block;width:' + Math.min(100, cleared) + '%' })));
  }

  /* ───────── 학생 탭 ───────── */
  function fillPrefixes() {
    var select = $('prefix'), old = select.value, seen = {};
    visibleBase().forEach(function (s) { var p = s.student_id.slice(0, 3); seen[p] = (seen[p] || 0) + 1; });
    put(select, h('option', { value: '' }, '전체 학년·반'),
      Object.keys(seen).sort().map(function (p) { return h('option', { value: p }, p + '… (' + seen[p] + '명)'); }));
    select.value = seen[old] ? old : '';
  }
  function visibleBase() {
    var hide = $('hide-test').checked;
    return state.students.filter(function (s) { return !(hide && isTest(s)); });
  }
  function filtered() {
    var q = $('search').value.normalize('NFC').trim().toLowerCase();
    var prefix = $('prefix').value;
    return visibleBase().filter(function (s) {
      if (prefix && s.student_id.slice(0, 3) !== prefix) return false;
      return !q || s.student_id.indexOf(q) >= 0 || s.name.toLowerCase().indexOf(q) >= 0;
    });
  }
  var studentCols = [
    { key: 'student_id', label: '학번', value: function (s) { return s.student_id; }, cell: function (s) { return s.student_id; } },
    { key: 'name', label: '이름', value: function (s) { return s.name; },
      cell: function (s) { return h('button', { type: 'button', class: 'link', 'data-open': s.user_id }, s.name); } },
    { key: 'title', label: '칭호', value: function (s) { return G.score.titleFor(s.total).index; }, cell: function (s) { return titleName(s.total); } },
    { key: 'total', label: '총점', num: true, value: function (s) { return s.total; }, cell: function (s) { return num(s.total); } },
    { key: 'cleared', label: '완료 레벨', wide: true, value: function (s) { return s.cleared; }, cell: function (s) { return progressBar(s.cleared); } },
    { key: 'stars', label: '별', num: true, value: function (s) { return s.stars; }, cell: function (s) { return '★ ' + s.stars; } },
    { key: 'last_at', label: '마지막 활동', value: function (s) { return s.last_at ? Date.parse(s.last_at) : null; },
      cell: function (s) { return h('span', { title: ymdhm(s.last_at) }, ago(s.last_at)); } },
    { key: 'created_at', label: '가입일', value: function (s) { return Date.parse(s.created_at); }, cell: function (s) { return ymd(s.created_at); } }
  ];
  function renderStudents() {
    var rows = filtered();
    /* 요약은 검색어를 뺀 선택 범위(학년·반, 테스트 계정 숨김)를 기준으로 합니다 */
    var prefix = $('prefix').value;
    var group = visibleBase().filter(function (s) { return !prefix || s.student_id.slice(0, 3) === prefix; });
    var today = ymd(new Date().toISOString());
    function avg(key) {
      return group.length ? group.reduce(function (a, s) { return a + s[key]; }, 0) / group.length : 0;
    }
    $('s-count').textContent = num(group.length) + '명';
    $('s-total').textContent = group.length ? num(Math.round(avg('total'))) + '점' : '-';
    $('s-cleared').textContent = group.length ? avg('cleared').toFixed(1) : '-';
    $('s-today').textContent = num(group.filter(function (s) { return s.last_at && ymd(s.last_at) === today; }).length) + '명';
    $('list-info').textContent = rows.length + '명 표시 · 이름을 누르면 자세히 볼 수 있습니다.';
    $('csv').disabled = !rows.length;
    if (!rows.length) {
      put($('student-table'), h('p', { class: 'empty' }, '조건에 맞는 학생이 없습니다.'));
      return;
    }
    put($('student-table'), table(studentCols, rows, state.sort, function (key, dir) {
      state.sort = { key: key, dir: dir };
      renderStudents();
    }, function (s) { return { class: 'clickable', 'data-open': s.user_id }; }, 'students'));
  }

  function downloadCsv() {
    var col = studentCols.find(function (c) { return c.key === state.sort.key; });
    var rows = filtered().sort(function (a, b) {
      var x = col.value(a), y = col.value(b);
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
      return (typeof x === 'string' ? x.localeCompare(y, 'ko', { numeric: true }) : x - y) * state.sort.dir;
    });
    function cell(v) {
      var s = String(v);
      if (/^[=+\-@\t\r]/.test(s) && s !== '-') s = "'" + s;   // 엑셀 수식 실행 방지
      return '"' + s.replace(/"/g, '""') + '"';
    }
    var lines = [['학번', '이름', '칭호', '총점', '완료 레벨', '별', '마지막 활동', '가입일']].concat(rows.map(function (s) {
      return [s.student_id, s.name, titleName(s.total), s.total, s.cleared, s.stars, ymdhm(s.last_at), ymd(s.created_at)];
    })).map(function (r) { return r.map(cell).join(','); });
    var url = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
    var a = h('a', { href: url, download: 'game507_students_' + ymd(new Date().toISOString()) + '.csv' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* ───────── 학생 상세 ───────── */
  async function openDetail(id) {
    var s = state.students.find(function (x) { return x.user_id === id; });
    if (!s) return;
    state.detailId = id;
    put($('detail-title'), s.student_id + ' ' + s.name);
    put($('detail-body'), h('p', { class: 'loading', role: 'status' }, '기록을 불러오는 중…'));
    if (!$('detail').open) $('detail').showModal();
    $('detail').scrollTop = 0;
    try {
      var rows = check(await sb.rpc('admin_results', { p_user: id }));
      if (state.detailId !== id || !$('detail').open) return;
      renderDetail(s, rows);
    } catch (e) {
      if (state.detailId !== id) return;
      put($('detail-body'), h('p', { class: 'notice error', role: 'alert' }, message(e)),
        h('button', { type: 'button', class: 'btn btn-primary btn-small', onclick: function () { openDetail(id); } }, '다시 시도'));
    }
  }

  function starText(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }

  function renderDetail(s, rows) {
    var byId = {};
    rows.forEach(function (r) { byId[r.level_id] = r; });
    var total = rows.reduce(function (a, r) { return a + r.score; }, 0);
    var stars = rows.reduce(function (a, r) { return a + r.stars; }, 0);

    var info = h('p', { class: 'cell-info', role: 'status' }, '칸을 누르면 레벨 정보가 여기에 보입니다.');
    var bands = BANDS.map(function (name, b) {
      var cells = [], done = 0;
      for (var id = b * 20 + 1; id <= b * 20 + 20; id++) {
        var r = byId[id];
        if (r) done++;
        var tip = id + '. ' + levelTitle(id) + (r
          ? ' — ' + r.score + '점, 별 ' + r.stars + ', 시도 ' + r.attempts + '회, 힌트 ' + r.hints_used + '회, ' + duration(r.time_sec)
          : ' — 아직 완료하지 않음');
        cells.push(h('button', {
          type: 'button', class: 'cell s' + (r ? r.stars : 0), title: tip, 'aria-label': tip,
          onclick: function (e) { info.textContent = e.currentTarget.title; }
        }, id));
      }
      return h('div', { class: 'band-block' },
        h('div', { class: 'title-row' }, h('strong', null, (b + 1) + '단계 ' + name), h('span', null, done + ' / 20')),
        h('div', { class: 'bar', 'aria-hidden': 'true' }, h('div', { class: 'bar-fill', style: 'width:' + done * 5 + '%' })),
        h('div', { class: 'cells' }, cells));
    });

    var recordCols = [
      { label: '레벨', cell: function (r) { return r.level_id; } },
      { label: '제목', wide: true, cell: function (r) { return levelTitle(r.level_id); } },
      { label: '별', cell: function (r) { return h('span', { class: 'star-text' }, starText(r.stars)); } },
      { label: '점수', num: true, cell: function (r) { return r.score; } },
      { label: '시도', num: true, cell: function (r) { return r.attempts; } },
      { label: '힌트', num: true, cell: function (r) { return r.hints_used; } },
      { label: '시간', num: true, cell: function (r) { return duration(r.time_sec); } },
      { label: '날짜', wide: true, cell: function (r) { return ymdhm(r.updated_at); } }
    ];

    put($('detail-body'),
      h('p', { class: 'detail-summary' }, h('span', { class: 'badge' }, titleName(total)),
        ' 총점 ' + num(total) + '점 · 완료 ' + rows.length + '/100 · 별 ' + stars),
      h('h3', null, '단계별 진행'),
      h('p', { class: 'legend' }, [[0, '미완료'], [1, '별 1'], [2, '별 2'], [3, '별 3']].map(function (x) {
        return h('span', null, h('i', { class: 'cell s' + x[0], 'aria-hidden': 'true' }), x[1]);
      })),
      info,
      h('div', { class: 'band-grid' }, bands),
      h('h3', null, '기록'),
      rows.length ? h('div', { class: 'records-wrap' }, table(recordCols, rows.slice(), null, null, null, 'records'))
        : h('p', { class: 'empty' }, '아직 완료한 레벨이 없습니다.'),
      resetForm(s),
      deleteForm(s));
  }

  function resetForm(s) {
    var input = h('input', { type: 'text', id: 'reset-pw', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    var error = h('p', { class: 'form-error', role: 'alert' });
    var ok = h('p', { class: 'form-ok', role: 'status' });
    var button = h('button', { type: 'submit', class: 'btn btn-primary' }, '비밀번호 바꾸기');
    return h('form', {
      id: 'reset-form', class: 'action', novalidate: true,
      onsubmit: async function (e) {
        e.preventDefault();
        error.textContent = ok.textContent = '';
        var pw = input.value;
        if (pw.length < 6) { error.textContent = '새 비밀번호는 6자 이상이어야 합니다.'; return; }
        if (pw !== pw.trim()) { error.textContent = '비밀번호 앞뒤에 빈칸이 있습니다.'; return; }
        if (!window.confirm(s.student_id + ' ' + s.name + ' 학생의 비밀번호를 바꿀까요?')) return;
        button.disabled = true;
        try {
          check(await sb.rpc('admin_reset_password', { p_user: s.user_id, p_password: pw }));
          input.value = '';
          ok.textContent = '비밀번호를 바꿨습니다. 새 비밀번호를 학생에게 알려 주세요.';
        } catch (err) { error.textContent = message(err); }
        button.disabled = false;
      }
    },
      h('h3', null, '비밀번호 다시 정하기'),
      h('p', { class: 'muted' }, '6자 이상으로 정해 주세요.'),
      h('label', { class: 'field' }, h('span', null, '새 학생 비밀번호'), input),
      error, ok, button);
  }

  function deleteForm(s) {
    var error = h('p', { class: 'form-error', role: 'alert' });
    var button = h('button', { type: 'submit', class: 'btn btn-danger', disabled: true }, '계정 삭제');
    var input = h('input', {
      type: 'text', id: 'delete-confirm', inputmode: 'numeric', autocomplete: 'off',
      oninput: function () { button.disabled = input.value.trim() !== s.student_id; }
    });
    return h('form', {
      id: 'delete-form', class: 'action danger', novalidate: true,
      onsubmit: async function (e) {
        e.preventDefault();
        if (input.value.trim() !== s.student_id) return;
        button.disabled = true;
        error.textContent = '';
        try {
          check(await sb.rpc('admin_delete_student', { p_user: s.user_id }));
          $('detail').close();
          await load();
          notice('ok', s.student_id + ' ' + s.name + ' 계정과 기록을 삭제했습니다.');
        } catch (err) {
          error.textContent = message(err);
          button.disabled = false;
        }
      }
    },
      h('h3', null, '계정 삭제'),
      h('p', { class: 'muted' }, '계정과 모든 점수·기록이 함께 지워지며 되돌릴 수 없습니다.'),
      h('label', { class: 'field' }, h('span', null, '삭제하려면 학번 ' + s.student_id + ' 을(를) 입력하세요'), input),
      error, button);
  }

  /* ───────── 레벨 통계 ───────── */
  function renderLevels() {
    var rows = [];
    for (var id = 1; id <= 100; id++) {
      var l = LEVELS[id] || {}, st = state.stats[id];
      var n = function (key) { return st && st[key] !== null ? Number(st[key]) : null; };
      rows.push({
        id: id, title: l.title || null, category: l.category || null,
        cleared: n('cleared'), attempts: n('avg_attempts'), hints: n('avg_hints'), time: n('avg_time'), score: n('avg_score')
      });
    }
    var hard = {};
    rows.filter(function (r) { return r.cleared >= 3 && r.attempts > 1; })
      .sort(function (a, b) { return b.attempts - a.attempts || b.hints - a.hints; })
      .slice(0, 10).forEach(function (r) { hard[r.id] = true; });
    function show(key, f) {
      return { value: function (r) { return r[key]; }, cell: function (r) { return r[key] === null ? '-' : f(r[key]); } };
    }
    var same = function (v) { return v; };
    var cols = [
      Object.assign({ key: 'id', label: '레벨' }, show('id', same)),
      { key: 'title', label: '제목', wide: true, value: function (r) { return r.title; },
        cell: function (r) { return [r.title || '-', hard[r.id] ? h('span', { class: 'hard-mark' }, '어려움') : null]; } },
      Object.assign({ key: 'category', label: '분야' }, show('category', same)),
      Object.assign({ key: 'cleared', label: '완료 학생 수', num: true }, show('cleared', same)),
      Object.assign({ key: 'attempts', label: '평균 시도', num: true }, show('attempts', function (v) { return v.toFixed(2); })),
      Object.assign({ key: 'hints', label: '평균 힌트', num: true }, show('hints', function (v) { return v.toFixed(2); })),
      Object.assign({ key: 'time', label: '평균 시간', num: true }, show('time', duration)),
      Object.assign({ key: 'score', label: '평균 점수', num: true }, show('score', same))
    ];
    put($('level-table'), table(cols, rows, state.levelSort, function (key, dir) {
      state.levelSort = { key: key, dir: dir };
      renderLevels();
    }, function (r) { return { class: hard[r.id] ? 'hard' : null }; }, 'levels'));
  }

  /* ───────── 게임 설정 ───────── */
  var TABS = ['students', 'levels', 'settings', 'account'];
  var setting = { dirty: false, ask: 0, ready: false };

  function range(from, to) {
    var out = [];
    for (var i = from; i <= to; i++) out.push(i);
    return out;
  }
  var PRESETS = {
    all: range(1, 100),
    first50: range(1, 50),
    ten: [0, 20, 40, 60, 80].reduce(function (all, base) { return all.concat(range(base + 1, base + 10)); }, []),
    basic: range(1, 40)
  };
  function boxes() { return Array.from($('pick-bands').querySelectorAll('input[data-level]')); }
  function picked() {
    return boxes().filter(function (c) { return c.checked; }).map(function (c) { return Number(c.dataset.level); });
  }
  function choose(ids) {
    var on = {};
    ids.forEach(function (id) { on[id] = true; });
    boxes().forEach(function (c) { c.checked = !!on[c.dataset.level]; });
    countPicked();
  }
  function countPicked() {
    var n = picked().length;
    $('pick-count').textContent = '선택 ' + n + ' / 100';
    BANDS.forEach(function (name, b) {
      var on = boxes().slice(b * 20, b * 20 + 20).filter(function (c) { return c.checked; }).length;
      $('pick-n-' + b).textContent = on + ' / 20';
    });
    $('settings-save').disabled = !setting.ready || !n;
    $('settings-error').textContent = setting.ready && !n ? '레벨을 하나 이상 골라야 저장할 수 있습니다.' : '';
  }
  function changed() {
    setting.dirty = true;
    $('settings-ok').textContent = '';
    countPicked();
  }
  function buildPicker() {
    put($('pick-bands'), BANDS.map(function (name, b) {
      var first = b * 20 + 1, last = first + 19;
      function all(on) {
        boxes().slice(b * 20, b * 20 + 20).forEach(function (c) { c.checked = on; });
        changed();
      }
      return h('div', { class: 'pick-band' },
        h('div', { class: 'pick-head' },
          h('h4', null, name + ' ' + first + '–' + last, ' ', h('span', { id: 'pick-n-' + b, class: 'muted' })),
          h('button', { type: 'button', class: 'btn btn-ghost btn-small', 'aria-label': name + ' 모두 선택', onclick: function () { all(true); } }, '모두 선택'),
          h('button', { type: 'button', class: 'btn btn-ghost btn-small', 'aria-label': name + ' 모두 해제', onclick: function () { all(false); } }, '해제')),
        h('div', { class: 'pick-grid' }, range(first, last).map(function (id) {
          var l = LEVELS[id] || {};
          return h('label', { class: 'pick' },
            h('input', { type: 'checkbox', 'data-level': id, checked: true }),
            h('span', null, id + '. ' + levelTitle(id), l.category ? h('small', null, l.category) : null));
        })));
    }));
  }
  function showSaved(at) {
    $('settings-info').textContent = at ? '마지막 저장: ' + ymdhm(at) : '';
  }
  function resetSettings() {
    setting.ask++;
    setting.dirty = setting.ready = false;
    $('settings-fields').disabled = true;
    $('settings-save').disabled = true;
    showSaved(null);
    $('settings-ok').textContent = $('settings-error').textContent = $('pick-count').textContent = '';
  }
  /* 저장하지 않은 변경이 있으면 새로고침해도 화면의 선택을 덮어쓰지 않습니다 */
  async function loadSettings() {
    if (setting.dirty) return;
    var ask = ++setting.ask;
    $('settings-error').textContent = '';
    try {
      var row = check(await sb.from('game_settings').select('levels,mode,updated_at').eq('id', 1).maybeSingle());
      if (ask !== setting.ask || setting.dirty || !state.signedIn) return;
      if (!row) throw new Error('게임 설정 줄이 없습니다. schema-settings.sql 적용 여부를 확인해 주세요.');
      setting.ready = true;
      $('settings-fields').disabled = false;
      var radio = document.querySelector('input[name="mode"][value="' + row.mode + '"]');
      if (radio) radio.checked = true;
      choose(row.levels || PRESETS.all);
      showSaved(row.updated_at);
    } catch (e) {
      if (ask !== setting.ask || !state.signedIn) return;
      $('settings-error').textContent = '설정을 불러오지 못했습니다. ' + message(e) + ' 새로고침을 눌러 주세요.';
    }
  }
  async function saveSettings(e) {
    e.preventDefault();
    var ids = picked(), button = $('settings-save');
    var error = $('settings-error'), ok = $('settings-ok');
    ok.textContent = '';
    if (!setting.ready || !ids.length) { countPicked(); return; }
    error.textContent = '';
    button.disabled = true;
    button.textContent = '저장하는 중…';
    $('settings-fields').disabled = true;
    var ask = setting.ask;
    try {
      var user = check(await sb.auth.getSession()).session;
      var rows = check(await sb.from('game_settings').update({
        levels: ids.length === 100 ? null : ids,
        mode: document.querySelector('input[name="mode"]:checked').value,
        updated_at: new Date().toISOString(),
        updated_by: user ? user.user.id : null
      }).eq('id', 1).select('updated_at'));
      if (ask !== setting.ask) return;
      /* 권한이 없으면 서버는 오류 없이 0줄을 바꿉니다 */
      if (!rows.length) throw new Error('교사 계정만 저장할 수 있습니다. 다시 로그인해 주세요.');
      setting.dirty = false;
      showSaved(rows[0].updated_at);
      ok.textContent = '저장했습니다. 학생이 레벨 지도에 다시 들어오면 적용됩니다.';
    } catch (err) {
      if (ask !== setting.ask) return;
      error.textContent = '저장하지 못했습니다. ' + message(err);
    } finally {
      button.textContent = '저장';
      if (ask === setting.ask) {
        button.disabled = false;
        $('settings-fields').disabled = false;
      }
    }
  }

  /* ───────── 탭·이벤트 ───────── */
  function selectTab(name) {
    TABS.forEach(function (t) {
      var on = t === name;
      $('tab-' + t).classList.toggle('active', on);
      $('tab-' + t).setAttribute('aria-selected', String(on));
      $('pane-' + t).hidden = !on;
    });
  }

  function bind() {
    $('login-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var button = e.target.querySelector('button');
      var email = $('email').value.trim(), password = $('password').value;
      $('login-error').textContent = '';
      if (!email || !password) { $('login-error').textContent = '이메일과 비밀번호를 입력해 주세요.'; return; }
      button.disabled = true;
      button.textContent = '확인하는 중…';
      try {
        var data = check(await sb.auth.signInWithPassword({ email: email, password: password }));
        await enter(data.user);
      } catch (err) {
        await signOut();
        showLogin(message(err));
      }
      button.disabled = false;
      button.textContent = '로그인';
    });
    $('logout').addEventListener('click', async function () { await signOut(); showLogin(); });
    $('refresh').addEventListener('click', function () { loadSettings(); load(); });
    buildPicker();
    $('settings-form').addEventListener('submit', saveSettings);
    $('settings-form').addEventListener('change', changed);
    document.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () { choose(PRESETS[b.dataset.preset]); changed(); });
    });
    TABS.forEach(function (t) {
      $('tab-' + t).addEventListener('click', function () { notice(null); selectTab(t); });
    });
    $('search').addEventListener('input', renderStudents);
    $('prefix').addEventListener('change', renderStudents);
    $('hide-test').addEventListener('change', function () { fillPrefixes(); renderStudents(); });
    $('csv').addEventListener('click', downloadCsv);
    $('student-table').addEventListener('click', function (e) {
      var el = e.target.closest('[data-open]');
      if (el) openDetail(el.getAttribute('data-open'));
    });
    $('detail-close').addEventListener('click', function () { $('detail').close(); });
    $('detail').addEventListener('click', function (e) { if (e.target === $('detail')) $('detail').close(); });
    $('detail').addEventListener('close', function () { state.detailId = null; put($('detail-body')); });

    $('account-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var error = $('account-error'), ok = $('account-ok');
      var button = e.target.querySelector('button');
      var pw = $('my-pw').value, pw2 = $('my-pw2').value;
      error.textContent = ok.textContent = '';
      if (pw.length < 8) { error.textContent = '새 비밀번호는 8자 이상이어야 합니다.'; return; }
      if (pw !== pw2) { error.textContent = '두 비밀번호가 서로 다릅니다.'; return; }
      button.disabled = true;
      try {
        check(await sb.auth.updateUser({ password: pw }));
        e.target.reset();
        ok.textContent = '비밀번호를 바꿨습니다. 다음 로그인부터 새 비밀번호를 쓰세요.';
      } catch (err) { error.textContent = message(err); }
      button.disabled = false;
    });
  }

  async function start() {
    if (!window.supabase || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      $('boot').textContent = window.supabase ? '서버 설정(js/config.js)이 비어 있습니다.'
        : '서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.';
      return;
    }
    /* 학생 게임의 로그인과 섞이지 않도록 저장 키를 따로 씁니다 */
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { storageKey: 'g507.admin.auth' } });
    bind();
    sb.auth.onAuthStateChange(function (event) {
      if (event === 'SIGNED_OUT' && state.signedIn) showLogin('로그인이 만료되었습니다. 다시 로그인해 주세요.');
    });
    try {
      var session = check(await sb.auth.getSession()).session;
      if (session) await enter(session.user);
      else showLogin();
    } catch (e) {
      /* 연결 문제일 수 있으므로 저장된 로그인은 지우지 않습니다 */
      showLogin(message(e));
    }
  }

  start();
})();
