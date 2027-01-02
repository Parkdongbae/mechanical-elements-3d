/* 자동 생성 파일 — 직접 고치지 마세요. 원본은 dev.html 의 스크립트들이고, scripts/game507/bundle.mjs 가 만듭니다. */
/* ── js/db.js ── */
/* 저장소: Supabase 또는 로컬(localStorage). 두 구현은 같은 비동기 API를 가집니다. */
(function () {
  var G = window.G507 = window.G507 || {};
  var cfg = G.config || {};
  var useSupabase = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);

  function fail(message) { var e = new Error(message); e.friendly = true; return e; }
  var MSG_MISMATCH = '학번, 이름 또는 비밀번호가 일치하지 않아요.';
  var MSG_TAKEN = '이미 가입된 학번이에요. 로그인해 주세요.';
  var MSG_NET = '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';

  function clean(a) {
    return {
      studentId: String(a.studentId || '').trim(),
      name: String(a.name || '').normalize('NFC').trim().replace(/\s+/g, ' '),
      password: String(a.password || '')
    };
  }
  function validate(a) {
    if (!/^\d{4,6}$/.test(a.studentId)) throw fail('학번은 숫자 4~6자리로 입력해 주세요.');
    if (!a.name || a.name.length > 20) throw fail('이름을 20자 이내로 입력해 주세요.');
    if (a.password.length < 4) throw fail('비밀번호는 4자 이상이어야 해요.');
  }
  /* 같은 레벨은 최고 점수만 남김. 별은 지금까지 받은 가장 많은 수를 유지 */
  function best(old, r) {
    var better = !old || r.score > old.score;
    var out = Object.assign({}, better ? r : old);
    out.stars = Math.max(r.stars, old ? old.stars : 0);
    return out;
  }

  /* 교사가 정한 게임 설정. levels: 보일 레벨 번호(null 이면 전부), mode: '2d' | '3d' | '2d3d' */
  function settingsOf(raw) {
    var levels = raw && Array.isArray(raw.levels)
      ? raw.levels.map(Number).filter(function (n, i, all) { return n >= 1 && n % 1 === 0 && all.indexOf(n) === i; })
        .sort(function (a, b) { return a - b; })
      : [];
    return { levels: levels.length ? levels : null, mode: raw && /^(2d|3d|2d3d)$/.test(raw.mode) ? raw.mode : '2d3d' };
  }

  /* ───────── 로컬 모드 ───────── */
  function localBackend() {
    /* results.v2: 100레벨용. 5레벨 샘플의 기록(g507.results)은 레벨 번호 뜻이 달라져 버리고, 계정은 그대로 둡니다 */
    var K = { users: 'g507.users', results: 'g507.results.v2', session: 'g507.session' };
    var OLD_RESULTS = 'g507.results';
    function read(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } }
    function write(key, v) {
      try { localStorage.setItem(key, JSON.stringify(v)); }
      catch (e) { throw fail('이 브라우저에 저장할 수 없어요. 저장 공간이나 개인정보 보호 모드를 확인해 주세요.'); }
    }
    function hex(buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
    async function hash(password, salt) {
      if (!window.crypto || !crypto.subtle) throw fail('보안 연결(https 또는 localhost)에서만 로그인할 수 있어요.');
      return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + password)));
    }
    async function makeUser(name, password) {
      var salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      return { name: name, salt: salt, hash: await hash(password, salt) };
    }

    /* 테스트 계정: 99901(빈 계정), 99902(점수 몇 개), 99903(모든 레벨 열림) */
    var seeding = null;
    function ready() {
      if (!seeding) seeding = (async function () {
        localStorage.removeItem(OLD_RESULTS);
        if (!window.crypto || !crypto.subtle) return;
        var added = {};
        var existing = read(K.users);
        if (!existing['99901']) added['99901'] = await makeUser('테스트학생', 'test1234');
        if (!existing['99902']) added['99902'] = await makeUser('테스트교사', 'test1234');
        if (!existing['99903']) {
          added['99903'] = await makeUser('전체열기', 'test1234');
          added['99903'].openAll = true;
        }
        /* 비밀번호 해시를 만드는 동안 다른 탭이 저장했을 수 있어 다시 읽습니다 */
        var users = Object.assign(added, read(K.users));
        var results = read(K.results);
        if (users['99902'].name === '테스트교사' && !results['99902']) {
          results['99902'] = { 1: { score: 112, stars: 3 }, 2: { score: 105, stars: 2 }, 3: { score: 90, stars: 2 } };
        }
        /* 전체열기 계정은 지금 있는 모든 레벨을 별 1개·낮은 점수로 완료 처리(직접 푼 기록은 유지) */
        if (users['99903'].openAll) {
          var mine = results['99903'] || (results['99903'] = {});
          (G.levels || []).forEach(function (l) { if (!mine[l.id]) mine[l.id] = { score: 10, stars: 1 }; });
        }
        write(K.users, users);
        write(K.results, results);
      })().catch(function (e) { seeding = null; throw e; });
      return seeding;
    }
    function current() {
      var sid = localStorage.getItem(K.session);
      var u = sid && read(K.users)[sid];
      return u ? { studentId: sid, name: u.name } : null;
    }
    function requireUser() {
      var u = current();
      if (!u) throw fail('로그인이 필요해요.');
      return u;
    }

    return {
      mode: 'local',
      async getSettings() {
        var raw = null;
        try { raw = JSON.parse(localStorage.getItem('g507.gameSettings')); } catch (e) { /* 기본값 */ }
        return settingsOf(raw);
      },
      async signUp(args) {
        await ready();
        var a = clean(args); validate(a);
        var user = await makeUser(a.name, a.password);
        var users = read(K.users);
        if (users[a.studentId]) throw fail(MSG_TAKEN);
        users[a.studentId] = user;
        write(K.users, users);
        localStorage.setItem(K.session, a.studentId);
        return { studentId: a.studentId, name: a.name };
      },
      async signIn(args) {
        await ready();
        var a = clean(args);
        var u = read(K.users)[a.studentId];
        if (!u || u.name !== a.name || u.hash !== await hash(a.password, u.salt)) throw fail(MSG_MISMATCH);
        localStorage.setItem(K.session, a.studentId);
        return { studentId: a.studentId, name: u.name };
      },
      async signOut() { localStorage.removeItem(K.session); },
      async currentUser() { await ready(); return current(); },
      async saveResult(r) {
        var u = requireUser();
        var all = read(K.results);
        var mine = all[u.studentId] || {};
        mine[r.levelId] = best(mine[r.levelId], {
          score: r.score, stars: r.stars, attempts: r.attempts, hintsUsed: r.hintsUsed, timeSec: r.timeSec
        });
        all[u.studentId] = mine;
        write(K.results, all);
      },
      async getProgress() {
        var mine = read(K.results)[requireUser().studentId] || {};
        var out = {};
        Object.keys(mine).forEach(function (id) { out[id] = { score: mine[id].score, stars: mine[id].stars }; });
        return out;
      },
      async getRanking(limit) {
        await ready();
        var users = read(K.users), results = read(K.results);
        return Object.keys(users).map(function (sid) {
          var total = Object.values(results[sid] || {}).reduce(function (s, r) { return s + r.score; }, 0);
          return { studentId: sid, name: users[sid].name, total: total };
        }).filter(function (r) { return r.total > 0; })
          .sort(function (a, b) { return b.total - a.total || a.studentId.localeCompare(b.studentId); })
          .slice(0, limit || 20);
      }
    };
  }

  /* ───────── Supabase 모드 ───────── */
  function supabaseBackend() {
    var EMAIL_DOMAIN = cfg.EMAIL_DOMAIN || 'gear507.example';
    var client = null, loading = null, cached = null;

    function getClient() {
      if (client) return Promise.resolve(client);
      if (!loading) loading = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        s.onload = function () {
          client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
          resolve(client);
        };
        s.onerror = function () { loading = null; s.remove(); reject(fail(MSG_NET)); };
        document.head.appendChild(s);
      });
      return loading;
    }
    function email(sid) { return 's' + sid + '@' + EMAIL_DOMAIN; }
    /* Supabase는 비밀번호가 6자 이상이어야 해서, 짧으면 가입·로그인 모두 같은 꼬리를 붙입니다 */
    function pw(p) { return p.length < 6 ? p + '#g507' : p; }
    function translate(error) {
      var m = (error && error.message) || '';
      if (/already registered|already exists/i.test(m)) return fail(MSG_TAKEN);
      if (/invalid login credentials/i.test(m)) return fail(MSG_MISMATCH);
      if (/rate limit|too many/i.test(m)) return fail('요청이 너무 많아요. 잠시 후 다시 시도해 주세요.');
      if (/not confirmed/i.test(m)) return fail('Supabase의 이메일 확인(Confirm email) 설정을 꺼야 해요. 선생님께 알려 주세요.');
      if (/fetch|network/i.test(m)) return fail(MSG_NET);
      return fail('서버 오류가 발생했어요: ' + m);
    }
    function check(res) { if (res.error) throw translate(res.error); return res.data; }

    async function loadProfile(sb, uid) {
      var p = check(await sb.from('profiles').select('student_id,name').eq('id', uid).maybeSingle());
      return p ? { id: uid, studentId: p.student_id, name: p.name } : null;
    }
    function pub(u) { return u ? { studentId: u.studentId, name: u.name } : null; }
    async function requireUser() {
      if (!cached) await api.currentUser();
      if (!cached) throw fail('로그인이 만료됐어요. 다시 로그인해 주세요.');
      return cached;
    }

    var api = {
      mode: 'supabase',
      /* 로그인 전에도 읽을 수 있습니다(anon 읽기 허용) */
      async getSettings() {
        var sb = await getClient();
        return settingsOf(check(await sb.from('game_settings').select('levels,mode').eq('id', 1).maybeSingle()));
      },
      async signUp(args) {
        var a = clean(args); validate(a);
        var sb = await getClient();
        var data = check(await sb.auth.signUp({
          email: email(a.studentId), password: pw(a.password),
          options: { data: { name: a.name } }   // profiles 행은 DB 트리거가 만듭니다
        }));
        if (!data.session) throw fail('가입할 수 없어요. 이미 가입한 학번이거나, Supabase의 이메일 확인 설정이 켜져 있어요.');
        cached = await loadProfile(sb, data.user.id);
        if (!cached) { await sb.auth.signOut(); throw fail('프로필이 만들어지지 않았어요. schema.sql 적용 여부를 확인해 주세요.'); }
        return pub(cached);
      },
      async signIn(args) {
        var a = clean(args);
        var sb = await getClient();
        var data = check(await sb.auth.signInWithPassword({ email: email(a.studentId), password: pw(a.password) }));
        var profile = await loadProfile(sb, data.user.id);
        if (!profile || profile.name !== a.name) {
          await sb.auth.signOut();
          throw fail(MSG_MISMATCH);
        }
        cached = profile;
        return pub(cached);
      },
      async signOut() {
        cached = null;
        var sb = await getClient();
        await sb.auth.signOut({ scope: 'local' });
      },
      async currentUser() {
        var sb = await getClient();
        var session = check(await sb.auth.getSession()).session;
        cached = session ? await loadProfile(sb, session.user.id) : null;
        return pub(cached);
      },
      async saveResult(r) {
        var u = await requireUser();
        var sb = await getClient();
        var old = check(await sb.from('results').select('score,stars,attempts,hints_used,time_sec')
          .eq('user_id', u.id).eq('level_id', r.levelId).maybeSingle());
        var row = best(old, {
          score: r.score, stars: r.stars, attempts: r.attempts, hints_used: r.hintsUsed,
          time_sec: Math.round(r.timeSec)
        });
        row.user_id = u.id;
        row.level_id = r.levelId;
        row.updated_at = new Date().toISOString();
        check(await sb.from('results').upsert(row, { onConflict: 'user_id,level_id' }));
      },
      async getProgress() {
        var u = await requireUser();
        var sb = await getClient();
        var rows = check(await sb.from('results').select('level_id,score,stars').eq('user_id', u.id));
        var out = {};
        rows.forEach(function (r) { out[r.level_id] = { score: r.score, stars: r.stars }; });
        return out;
      },
      async getRanking(limit) {
        var sb = await getClient();
        var rows = check(await sb.rpc('ranking', { p_limit: limit || 20 }));
        return rows.map(function (r) { return { studentId: r.student_id, name: r.name, total: Number(r.total) }; });
      }
    };
    return api;
  }

  G.db = useSupabase ? supabaseBackend() : localBackend();
})();
;
/* ── js/score.js ── */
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
;
/* ── js/settings.js ── */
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
;
/* ── js/i18n.js ── */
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
;
/* ── js/i18n/en.js ── */
/* 영어 글 — GLM(glm-5.3-flash)이 번역한 것을 검수해 만든 파일. 키는 한국어 원문(ui) 또는 자료 id. 영어를 고칠 때는 여기를 고친다. */
(function (d) {
  'use strict';
  d.ui = {
    "회전": "rotation",
    "왕복 직선 운동": "back-and-forth motion",
    "한 방향 직선 운동": "one-way straight-line motion",
    "멈췄다 도는 회전": "stop-and-go rotation",
    "흔들리는 회전": "rocking (swinging) motion",
    "물·공기의 흐름": "flow of water and air",
    "증기": "steam",
    "열": "heat",
    "멈춤": "stop",
    "들어 올린 것을 붙잡아 주는 부품이 없어 도로 내려와요.": "There is no part to hold up the lifted thing, so it comes back down.",
    "손을 놓으면 거꾸로 돌아가 버려요. 한 방향으로만 돌게 막아 주는 부품이 필요해요.": "When you let go, it turns backward. You need a part that keeps it turning in only one direction.",
    "손을 놓으면 저절로 풀려 버려요. 스스로 잠기는 부품이 필요해요.": "When you let go, it comes loose by itself. You need a part that locks by itself.",
    "힘을 받자 미끄러져 제대로 전달되지 않아요. 톱니나 고리로 꽉 물리는 부품이 필요해요.": "As soon as it gets force, it slips and the force does not get through well. You need a part that grips tight with teeth or hooks.",
    "힘이 0이 되는 사점(죽은 점)에서 멈칫하거나 덜컥거려요. 움직임을 고르게 이어 주는 부품이 필요해요.": "It hesitates or jolts at the dead point, where the force becomes 0. You need a part that keeps the movement going evenly.",
    "증기가 한쪽으로만 들어가 한 번 밀고 멈춰요. 증기를 번갈아 넣어 줄 부품이 필요해요.": "Steam goes in only one side, pushes once, and stops. You need a part that sends steam in on alternating sides.",
    "증기 압력이 너무 높아질 때 빼내 줄 안전장치가 없어 위험해요.": "It is dangerous because there is no safety device to let steam out when the pressure gets too high.",
    "모터를 켜 둔 채로 기계만 멈출 수가 없어요. 힘을 이었다 끊었다 하는 부품이 필요해요.": "You cannot stop just the machine while the motor keeps running. You need a part that connects and cuts the force.",
    "빠르기가 들쭉날쭉해요. 빠르기를 일정하게 지켜 주는 부품이 필요해요.": "The speed goes up and down. You need a part that keeps the speed steady.",
    "천천히 올렸다가 뚝 떨어뜨려야 하는데, 올라갈 때와 내려올 때가 똑같아 쾅 내려치지 못해요.": "It should rise slowly and then drop suddenly, but going up and coming down are the same, so it cannot slam down hard.",
    "움직이는 빠르기가 일정하지 않아 결과가 고르지 않아요.": "The speed of movement is not steady, so the result is not even.",
    "돌아올 때도 천천히 움직여 시간이 낭비돼요. 빨리 되돌아오는 부품이 필요해요.": "It also moves slowly on the way back, so time is wasted. You need a part that returns fast.",
    "움직이는 폭이 너무 커요. 짧게 떨리는 왕복 운동이 필요해요.": "The range of motion is too big. You need a short, shaking back-and-forth motion.",
    "손을 놓으면 매단 짐이 도로 내려와요. 들어 올린 채로 붙잡아 주는 부품이 필요해요.": "When you let go, the hanging load comes back down. You need a part that holds it up while it is lifted.",
    "밀어 올린 물이 도로 내려와요. 물이 거꾸로 흐르지 않게 붙잡아 주는 부품이 필요해요.": "The water you pushed up comes back down. You need a part that stops the water from flowing backward.",
    "손을 놓으면 들어 올린 자동차가 도로 내려와요. 그 높이에서 붙잡아 주는 부품이 필요해요.": "When you let go, the lifted car comes back down. You need a part that holds it at that height.",
    "모터가 멈추면 승강기가 도로 내려와요. 그 자리에 붙잡아 주는 부품이 필요해요.": "When the motor stops, the elevator comes back down. You need a part that holds it in place.",
    "마찰 바퀴가 큰 힘을 견디지 못하고 미끄러졌어요. 톱니나 체인처럼 꽉 물리는 부품이 필요해요.": "The friction wheel could not stand the big force and slipped. You need a part that grips tight like teeth or a chain.",
    "날개바퀴가 너무 느리게 돌아 물을 바깥으로 밀어내지 못해요. 원심 펌프는 빠르기가 8 이상이어야 해요.": "The blade wheel turns too slowly, so it cannot push the water out. A centrifugal pump needs a speed of 8 or more.",
    "폴(걸쇠)이 톱니에 걸려 꼼짝하지 않아요. 이 래칫은 시계 방향으로만 돌 수 있는데, 시계 반대 방향 회전이 들어왔어요.": "The pawl is caught on the teeth, so it cannot move. This ratchet can only turn clockwise, but a counterclockwise rotation came in.",
    "증기가 피스톤의 한쪽으로만 들어가 한 번 밀고 멈췄어요. 증기를 양쪽에 번갈아 넣어 주는 밸브가 먼저 있어야 해요.": "Steam went into only one side of the piston, pushed once, and stopped. You first need a valve that sends steam to both sides in turn.",
    "빈칸이 있어 힘이 이어지지 않아요.": "There is an empty slot, so the force does not carry through.",
    "도로 내려와요!": "It comes back down!",
    "거꾸로 돌아가요!": "It turns backward!",
    "저절로 풀려요!": "It loosens by itself!",
    "압력이 위험해요!": "The pressure is dangerous!",
    "덜컥!": "Clunk!",
    "꼼짝도 안 해요": "It won't budge!",
    "반대로 움직여요!": "It moves backward!",
    "미끌미끌~": "It's slipping~",
    "도로 되돌아와요!": "It comes right back!",
    "너무 빨라요!": "It's too fast!",
    "너무 느려요…": "It's too slow…",
    "끙… 힘이 모자라요": "Ugh… not enough force",
    "음… 뭔가 부족해요": "Hmm… something is missing",
    "시계 방향": "clockwise",
    "시계 반대 방향": "counterclockwise",
    "앞(위)쪽": "forward (up)",
    "뒤(아래)쪽": "backward (down)",
    "위쪽": "up",
    "아래쪽": "down",
    "운동의 종류가 달라요. {name}은(는) {need}이(가) 있어야 움직이는데, {got}이(가) 들어왔어요.": "The type of motion is different. {name} needs {need} to move, but {got} came in.",
    "축이 비스듬히 꺾여 있어 회전이 {name}까지 이어지지 않아요. 꺾인 축도 이어 주는 부품이 필요해요.": "The shaft is bent at an angle, so the rotation does not reach {name}. A bent shaft also needs a part to connect it.",
    "{name}이(가) 제대로 일하는 데 필요한 성질이 하나 빠져 있어요.": "One property {name} needs to work properly is missing.",
    "움직이는 방향이 달라요. {name}은(는) {need}로 움직여 줘야 하는데, {got}로 움직였어요. 방향을 90° 꺾어 줘야 해요.": "The direction of movement is different. {name} must move {need}, but it moved {got}. You need to bend the direction 90°.",
    "위아래": "up and down",
    "좌우": "left and right",
    "축의 방향이 달라요. {name}은(는) {need}이 필요한데, {got}이 왔어요. 축을 90° 꺾어 줘야 해요.": "The shaft direction is different. {name} needs {need}, but {got} came. You need to bend the shaft 90°.",
    "세로로 선 축": "an upright shaft",
    "가로로 누운 축": "a horizontal shaft",
    "반대 방향이에요! {name}은(는) {want}으로 돌아야 하는데, {got}으로 돌았어요.": "It's the opposite direction! {name} must turn {want}, but it turned {got}.",
    "반대 방향이에요! {name}은(는) {want}으로 움직여야 하는데, {got}으로 움직였어요.": "It's the opposite direction! {name} must move {want}, but it moved {got}.",
    "힘이 모자라요. {name}은(는) 힘이 {need} 이상 필요한데 {got}밖에 안 돼요. ({times}배 더 세야 해요)": "Not enough force. {name} needs a force of {need} or more, but it only gets {got}. (It must be {times} times stronger)",
    "너무 빨라요. 알맞은 빠르기는 {max} 이하인데 지금은 {got} 정도라서 {times}배나 빨라요.": "It's too fast. The right speed is {max} or less, but now it's about {got}, so it's {times} times faster.",
    "너무 느려요. 빠르기가 {min} 이상이어야 하는데 {got}뿐이라 {times}배 더 빨라야 해요.": "It's too slow. The speed must be {min} or more, but it is only {got}, so it must be {times} times faster.",
    "‘{part}’에는 {need}이(가) 들어와야 하는데, {got}이(가) 들어왔어요.": "'{part}' needs {need}, but {got} came in.",
    "‘{part}’에서 힘이 끊겼어요.": "The force is cut off at '{part}'.",
    "유연 축(구부러지는 축)": "Flexible shaft (bendable shaft)",
    "와이어": "Wire",
    "이음 → 돌아요": "Connect → it turns",
    "끊음 → 멈춰요": "Disconnect → it stops",
    "추": "Weight",
    "쿵!": "Thud!",
    "실톱": "Coping saw",
    "드릴": "Drill",
    "도자기": "Pottery",
    "천천히 깎기": "Carve slowly",
    "빨리 돌아오기!": "Come back fast!",
    "싹둑!": "Snip!",
    "꽉!": "Clamp!",
    "가득!": "Full!",
    "와!": "Wow!",
    "삐—익!": "Squeeeak!",
    "위험!": "Danger!",
    "댕—!": "Ding—!",
    "지하2": "B2",
    "지하1": "B1",
    "지상": "Ground",
    "1층": "1F",
    "2층": "2F",
    "3층": "3F",
    "띵! 도착": "Ding! Arrived",
    "번쩍 들었다!": "Lifted in a flash!",
    "칙칙폭폭!": "Choo choo!",
    "출발~!": "Off we go!",
    "위에서 본 모습": "Top view",
    "꺾인 축!": "Bent shaft!",
    "힘 {n}": "Force {n}",
    "빠르기 {speed} · 힘 {force}": "Speed {speed} · Force {force}",
    "물·공기 흐름": "Water/air flow",
    "목표": "Goal",
    "힌트": "Hint",
    "다시": "Retry",
    "작동!": "Run!",
    "성공!": "Success!",
    "다음": "Next",
    "확인": "OK",
    "닫기": "Close",
    "설정": "Settings",
    "설정 닫기": "Close settings",
    "내가 고른 정답": "My answer",
    "왜 움직였을까요?": "Why did it move?",
    "{title} 기계 그림": "Picture of the {title} machine",
    "이미 끼운 부품이에요. 작동! 버튼을 눌러 확인해 보세요.": "This part is already in place. Press the Run! button to check.",
    "빈칸이 없어요. 바꿀 칸을 눌러 이 부품으로 바꾸세요.": "There are no empty slots. Tap the slot you want to change and put this part in.",
    "{name}: {desc} — 빈칸을 눌러 끼우세요.": "{name}: {desc} — tap an empty slot to fit it.",
    "부품을 골라 빈칸에 끼우세요.": "Pick a part and fit it into an empty slot.",
    "부품을 뺐어요. 다른 부품을 골라 보세요.": "You removed the part. Try picking another part.",
    "먼저 아래 상자에서 부품을 고르세요.": "First pick a part from the box below.",
    "빈칸에 부품을 모두 끼운 다음 작동해 보세요.": "Fit parts into all the empty slots, then run the machine.",
    "기계를 작동하는 중…": "Running the machine…",
    "성공! 기계가 제대로 움직여요.": "Success! The machine moves correctly.",
    "부품을 골라 빈칸에 끼우세요. 두 번 누르거나 끌어다 놓아도 돼요.": "Pick a part and fit it into an empty slot. You can also double-tap or drag and drop.",
    "힌트: {hint}": "Hint: {hint}",
    "{name}을(를) 끼웠어요. ": "You fitted {name}. ",
    "남은 빈칸도 채워 보세요.": "Now fill the remaining empty slots too.",
    "작동! 버튼을 눌러 확인해 보세요.": "Press the Run! button to check.",
    "빈칸 {slot}": "Empty slot {slot}",
    "507 기계 운동 #{no} {name}": "507 Mechanical Movements #{no} {name}",
    "507 기계 운동 #{no}": "507 Mechanical Movements #{no}",
    "507 기계 운동 #{no} 자세히 보기 ↗": "507 Mechanical Movements #{no} View details ↗",
    "실제 3D 모델로 보기 — {name}": "View the real 3D model — {name}",
    "{name} 3D 모델": "{name} 3D model",
    "드래그하면 돌려 볼 수 있어요": "Drag to spin it around",
    "시작하기 전에 꼭 읽어 주세요": "Please read this before you start",
    "이 게임에 나오는 기계 장치 가운데에는 실제로 쓰이는 것도 있어요.": "Some machines in this game are actually used in real life.",
    "하지만 이 게임은 ": "But this game is ",
    "기계의 움직임을 배우기 위한 교육용": "an educational game for learning how machines move",
    "이라서 실제 기계와 다른 점이 있어요. 모양, 크기, 빠르기, 힘을 알아보기 쉽게 간단히 바꾸었어요.": ", so some things are different from real machines. We made the shapes, sizes, speeds, and forces simple and easy to see.",
    "주의! ": "Warning! ",
    "이 게임을 보고 실제 기계를 만들거나 작동하지 마세요. 실제 기계는 꼭 선생님이나 전문가와 함께 안전하게 다루어야 해요.": "Do not build or run real machines based on this game. Always handle real machines safely with a teacher or an expert.",
    "그래픽 품질": "Graphics quality",
    "기기에 맞추어 알아서 정해요.": "It adjusts automatically to fit your device.",
    "움직임이 끊길 때 골라요. 그림자와 꾸밈 효과를 줄여요.": "Pick this if the motion stutters. It lowers shadows and fancy effects.",
    "가장 또렷하게 보여요. 느린 기기에서는 끊길 수 있어요.": "This looks the clearest. It may stutter on slow devices.",
    "자동": "Auto",
    "낮음": "Low",
    "높음": "High",
    "소리": "Sound",
    "전체 소리": "All sounds",
    "화면": "Display",
    "빠르기·힘 이름표 보이기": "Show speed and force labels",
    "배경음악": "Background music",
    "효과음": "Sound effects",
    "음량": "Volume",
    "안내문 다시 보기": "Show guide again",
    "소리 켜기": "Turn sound on",
    "소리 끄기": "Turn sound off",
    "움직이는 기계 세상 홈으로": "World of Moving Machines home",
    "← 움직이는 기계 세상": "← World of Moving Machines",
    "← 홈": "← Home",
    "기계공방 507": "Machine Workshop 507",
    "기계공방 ": "Machine Workshop ",
    "불러오는 중…": "Loading…",
    "견습생": "Apprentice",
    "조수": "Assistant",
    "테크니션": "Technician",
    "숙련공": "Skilled Worker",
    "기능장": "Master Craftsman",
    "엔지니어": "Engineer",
    "수석 엔지니어": "Chief Engineer",
    "설계 마스터": "Design Master",
    "발명가": "Inventor",
    "기계의 거장": "Master of Machines",
    "입문": "Starter",
    "기초": "Basics",
    "응용": "Applied",
    "심화": "Advanced",
    "마스터": "Master",
    "분류:공구": "Tools",
    "분류:기어": "Gear",
    "분류:나사": "Screw",
    "분류:도르래": "Pulley",
    "분류:래칫": "Ratchet",
    "분류:벨트": "Belt",
    "분류:복합": "Combined",
    "분류:증기": "Steam",
    "분류:캠": "Cam",
    "분류:크랭크": "Crank",
    "분류:펌프": "Pump",
    "별 {n}개": "Stars: {n}",
    "문제가 생겼어요. 잠시 후 다시 시도해 주세요.": "Something went wrong. Please try again later.",
    "학번은 숫자 4~6자리로 입력해 주세요.": "Please enter your student ID as 4 to 6 digits.",
    "이름을 입력해 주세요.": "Please enter your name.",
    "비밀번호는 4자 이상이어야 해요.": "Your password must be at least 4 characters.",
    "비밀번호 확인이 서로 달라요.": "The passwords do not match.",
    "학번, 이름 또는 비밀번호가 일치하지 않아요.": "Your student ID, name, or password does not match.",
    "이미 가입된 학번이에요. 로그인해 주세요.": "This student ID is already signed up. Please log in.",
    "서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.": "Could not connect to the server. Check your internet connection and try again.",
    "이름을 20자 이내로 입력해 주세요.": "Please enter a name of 20 characters or fewer.",
    "이 브라우저에 저장할 수 없어요. 저장 공간이나 개인정보 보호 모드를 확인해 주세요.": "Can't save in this browser. Check your storage or private browsing mode.",
    "보안 연결(https 또는 localhost)에서만 로그인할 수 있어요.": "You can log in only on a secure connection (https or localhost).",
    "로그인이 필요해요.": "You need to log in.",
    "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.": "Too many requests. Please try again later.",
    "Supabase의 이메일 확인(Confirm email) 설정을 꺼야 해요. 선생님께 알려 주세요.": "The Confirm email setting in Supabase must be turned off. Please tell your teacher.",
    "서버 오류가 발생했어요: {n}": "Server error: {n}",
    "로그인이 만료됐어요. 다시 로그인해 주세요.": "Your login has expired. Please log in again.",
    "가입할 수 없어요. 이미 가입한 학번이거나, Supabase의 이메일 확인 설정이 켜져 있어요.": "Cannot sign up. The student ID is already signed up, or the Confirm email setting in Supabase is on.",
    "프로필이 만들어지지 않았어요. schema.sql 적용 여부를 확인해 주세요.": "Your profile was not created. Please check whether schema.sql has been applied.",
    "레벨 지도": "Level map",
    "랭킹": "Ranking",
    "로그아웃": "Log out",
    "점": " pts",
    "학번": "Student ID",
    "이름": "Name",
    "비밀번호": "Password",
    "비밀번호 확인": "Confirm password",
    "로그인": "Log in",
    "회원가입": "Sign up",
    "가입하고 시작하기": "Sign up and start",
    "공방 입장하기": "Enter the workshop",
    "4자 이상": "4 characters or more",
    "한 번 더 입력": "Enter it again",
    "예: 20315": "e.g. 20315",
    "예: 홍길동": "e.g. Hong Gildong",
    "알맞은 부품을 골라 멈춰 있는 기계를 움직여 보세요!": "Pick the right parts and make the stopped machines move!",
    "로컬 저장 모드 (DB 미연결)": "Local save mode (DB not connected)",
    "‘{next}’까지 {n}점": "{n} points to ‘{next}’",
    "최고 칭호 달성!": "Top title earned!",
    "완료 {done} / {total} 레벨": "{done} / {total} levels done",
    "▶ 이어서 하기 · Lv.{n}": "▶ Continue · Lv.{n}",
    "모든 레벨을 완료했어요! 원하는 레벨을 다시 풀어 보세요.": "You finished all the levels! Try any level again.",
    "레벨을 준비하고 있어요.": "We are getting the levels ready.",
    "3D 연습": "3D practice",
    "3D로 자유롭게 해 보기 (100레벨)": "Free play in 3D (100 levels)",
    "준비 중": "Coming soon",
    "{name} 진행률": "{name} progress",
    "{n}레벨 준비 중": "Level {n} coming soon",
    "{n}레벨 {title}": "Level {n} {title}",
    "도전!": "Go for it!",
    "잠김": "Locked",
    " 별 {n}개": " {n} stars",
    " 잠김": " Locked",
    "← 지도": "← Map",
    "점수가 아직 저장되지 않았어요. {error}": "Your score has not been saved yet. {error}",
    "다시 저장": "Save again",
    "기계가 움직였어요!": "The machine moved!",
    "기본 점수": "Base score",
    "다시 도전 {n}회": "Retries: {n}",
    "힌트 {n}회": "Hints used: {n}",
    "빠른 해결 보너스 ({n}초)": "Fast solve bonus ({n} seconds)",
    "최고 기록을 새로 세웠어요! (이전 {n}점)": "You set a new high score! (Previous: {n} points)",
    "이 레벨의 최고 점수 {n}점은 그대로 유지돼요.": "This level's best score of {n} points stays the same.",
    "{band} 단계 완료!": "{band} stage complete!",
    "다음 단계에 도전해 보세요.": "Try the next stage!",
    "마지막 문제까지 해냈어요.": "You made it all the way to the last puzzle!",
    "칭호 승급!": "Title promoted!",
    "다음 레벨 →": "Next level →",
    "다시 풀기": "Solve again",
    "지도로": "To map",
    "총점 ": "Total score ",
    "랭킹 TOP 20": "Ranking Top 20",
    "아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!": "No records yet. Be the first hero!",
    "순위": "Rank",
    "칭호": "Title",
    "총점": "Total score",
    "교사용 관리 페이지": "Teacher admin page",
    "교사용": "For teachers",
    "3D로 보기": "See it in 3D",
    "마지막 레벨까지 왔어요! 아직 남은 레벨도 풀어 보세요.": "You made it to the last level! Try solving the remaining levels too.",
    "🏁 모두 완료! 모든 레벨을 해냈어요.": "🏁 All done! You finished every level."
  };
  d.levels = {
    "1": {"title":"Raising the Well Bucket","story":"You need to draw water from a well. It is easy to pull the rope down, but the well bucket has to come up.","goal":"Make the well bucket rise when you pull the rope.","hint":"You only need to flip the direction the rope travels. Check if the wheel stays in one place or moves with the load.","explain":"In a fixed pulley, the wheel's axle is fixed in one spot. It does not reduce the force, but the rope changes the direction of the force as it goes over the wheel. So when you pull down, the well bucket goes up, and you can hang your body weight on the rope. That makes it easy."},
    "2": {"title":"Faraway Vent Fan","story":"The motor is on the floor, and the vent fan is far away. The vent fan must spin the same way as the motor (clockwise).","goal":"Spin the faraway vent fan clockwise and fast.","hint":"If you loop the string around the two wheels, the same side of both wheels gets pulled in the same direction.","explain":"A belt carries force between two shafts that are far apart. If you loop the belt without twisting it (an open belt), both wheels spin the same way. If the two wheels are the same size, the speed stays the same."},
    "3": {"title":"Vent Fan for Smells","story":"The cafeteria vent fan must spin counterclockwise so the smell goes outside. But the motor spins clockwise, and the vent fan is far away.","goal":"Spin the faraway vent fan in the opposite direction from the motor.","hint":"If you change the way you put on the belt, the side that pulls the receiving wheel changes too.","explain":"If you cross the belt in a figure 8 (a crossed belt), the opposite side of the receiving wheel gets pulled. So the two wheels spin in opposite directions. An open belt and a chain only spin in the same direction."},
    "4": {"title":"Backward-Spinning Turntable","story":"You turn a display turntable with a handle. You turn the handle clockwise, but the turntable must spin the other way.","goal":"Spin the turntable in the opposite direction from the handle.","hint":"When the teeth of the gears push against each other, the touching spots move in the same direction. So which way will the two wheels spin?","explain":"Two meshed gears always spin in opposite directions, because the teeth at the touching spot move together. If the two gears have the same number of teeth, the speed and force do not change, and only the direction changes."},
    "5": {"title":"Hand-Crank Fan","story":"The power is out in the classroom, so you turn the fan with a handle. The blades must spin clockwise, the same way as the handle, so the breeze comes forward.","goal":"Use gears to spin the fan in the same direction as the handle.","hint":"Meshed gears spin opposite to each other. How many times must the direction change to get back to the first direction?","explain":"Two meshed gears always spin in opposite directions. If you add one idler gear in the middle, the direction changes twice, so it goes back to the first direction. An idler gear only changes the direction. It does not change the speed ratio between the first and last gears."},
    "6": {"title":"Crane with 2 Times the Force","story":"The box does not budge when you pull alone. You need at least 2 times the force.","goal":"Make the pulling force 2 times bigger and lift the box.","hint":"What if two strands of rope share the load's weight and lift it up together?","explain":"In a movable pulley, the wheel moves with the load. Two strands of rope hold up the load together, so you can lift it with half the force (2 times the force). But you have to pull the rope by 2 to raise the load by 1, so the amount of work does not get smaller."},
    "7": {"title":"Grindstone with a Sideways Handle","story":"The handle's shaft lies on its side, but this grindstone's shaft stands upright.","goal":"Turn the grindstone's upright shaft while keeping the handle's speed.","hint":"Look for a gear that bends the shaft 90° without slowing it down.","explain":"In a bevel gear, two cone-shaped gears mesh at a right angle and bend the shaft 90°. If the two gears have the same number of teeth, the speed does not change. A worm wheel also bends the shaft, but it gets very slow."},
    "8": {"title":"Slow-Moving Conveyor","story":"If you connect the motor as it is, the box will fly off! The motor is fast but its force is weak.","goal":"Move the conveyor slowly, with force.","hint":"Between the small gear and the big gear, which one should turn which one to make it slower?","explain":"If a small gear turns a gear 4 times bigger, the big gear makes only one turn while the small gear makes four turns. The speed becomes 1/4, but in return the turning force (torque) becomes 4 times. This is called a reduction gear."},
    "9": {"title":"Whizzing Fan","story":"Your hand can only turn it slowly, but the fan blades must spin fast so it feels cool.","goal":"Spin the blades 4 times faster than the handle.","hint":"To make the other side turn several turns for one turn, how should the two gears compare in size?","explain":"If a big gear turns a small gear that is 1/4 its size, the small gear makes four turns while the big gear makes one turn. As it gets faster, the turning force weakens to 1/4. And since the gears mesh, the direction is opposite."},
    "10": {"title":"Windmill Millstone","story":"The wind blows hard, so the windmill spins with power. The millstone is heavy, so the parts must not slip while carrying the force.","goal":"Pass the windmill's force to the faraway millstone without slipping.","hint":"Which slips less: passing force by surfaces rubbing together, or passing force with teeth catching on links?","explain":"A friction wheel and a belt pass force by the friction of their surfaces, so they can slip when the force is big. A chain does not slip, because its links catch on the sprocket's teeth one by one. The two wheels spin the same way, and a bicycle uses this method too."},
    "11": {"title":"Opening a Sliding Gate","story":"I want to slide a heavy gate open smoothly just by turning a handle.","goal":"Turn the handle to push the gate sideways and open it.","hint":"If you straighten a round gear out into a long bar shape, how will it move?","explain":"A rack is a toothed bar made by straightening out a gear, and a pinion is a small gear that meshes with it. When the pinion turns, the rack is pushed straight in one direction, so rotation changes into straight-line motion. Unlike a crank, it does not come back; it keeps going one way."},
    "12": {"title":"Handle Log Saw","story":"The handle only spins round and round, but the saw blade must move back and forth to cut the wood.","goal":"Use the handle's rotation to move the saw blade back and forth.","hint":"If you attach a pin to the edge of a disc and connect a rod, how does the end of the rod move while the pin turns?","explain":"A crank is a pin set off-center from the shaft, and a connecting rod is the bar that joins that pin to the saw. While the pin makes one full turn, the saw blade goes out once and comes back. This changes rotation into back-and-forth motion."},
    "13": {"title":"Well with a Handle","story":"Pulling the rope by hand is hard. I want to turn a handle to pull up the well bucket.","goal":"Turn the handle to pull up the well bucket.","hint":"Like winding thread on a spool, you need something that keeps winding up the rope as it turns.","explain":"When the drum turns, the rope winds around it and gets shorter, so the well bucket keeps rising. This changes rotation into the straight-line motion of pulling a rope. A winch on a well or a crane works this way."},
    "14": {"title":"Lever Crane","story":"To lift the heavy box, you need 3 times the pulling force. On top of that, the box has to go up.","goal":"Make the force 3 times bigger, change its direction, and lift the box up.","hint":"On a seesaw, where should the lighter friend sit to lift the heavier friend?","explain":"A lever applies force far from the fulcrum and hangs the load close to it. If the ratio of the distances is 3 to 1, the force becomes 3 times bigger, and the distance the load moves becomes 1/3. The fulcrum is in the middle, so the push direction and the load direction are opposite."},
    "15": {"title":"Tight-Gripping Vise","story":"To shape a block of wood, the vise must grip it very tightly. It must not come loose even if you let go.","goal":"Turn the handle to tighten the vise hard, and keep it from coming loose.","hint":"Something that moves forward only a tiny bit even in one full turn has very strong force. Think of a bottle cap.","explain":"A screw is a slope wound around in a circle. One full turn moves it forward only one thread, so the force becomes that much bigger. Also, friction on the screw's surface keeps it from turning backward on its own, even when the load pushes it."},
    "16": {"title":"Thumping Stamp Hammer","story":"To stamp clearly, you must lift the hammer slowly and then drop it in one instant.","goal":"Make the hammer rise slowly and then drop suddenly.","hint":"Think about the shape of a plate that pushes a bar up as it turns. Where should the cliff be?","explain":"A reduction gear makes the motor slow and strong. A drop cam is snail-shaped: its radius grows slowly and then suddenly gets small. The bar is pushed up slowly, and when it reaches the cliff, it drops by its own weight and strikes with a bang."},
    "17": {"title":"Crane That Won't Come Down","story":"I was winding up a light box, but when I let go for a moment, it slid back down.","goal":"Wind up the box so that it does not come down even when you let go.","hint":"You need a device that turns smoothly one way, but catches when you try to turn it the other way.","explain":"A ratchet is a gear wheel with teeth slanted to one side, and a pawl is a catch that rests on those teeth. In the winding direction, the pawl rides over the teeth, but if you try to turn backward, it catches and stops. The drum behind it winds the rope to lift the box, and even when you let go, the box stays hanging."},
    "18": {"title":"Foot-Powered Grindstone","story":"Both hands must hold the knife, so you must turn the grindstone with your foot. The foot pedal only rocks back and forth.","goal":"Use the pedal's back-and-forth motion to spin the grindstone round and round.","hint":"What you need now is a device that takes in back-and-forth motion and puts out rotation. It also helps to have something heavy to get past the moment it hesitates.","explain":"When the back-and-forth bar pushes and pulls the crank, the wheel turns. At the dead point, where the bar and the crank line up straight, the turning force becomes 0. But the heavy flywheel wants to keep turning (inertia), and that carries you through that moment."},
    "19": {"title":"Lift Water by Turning","story":"You must scoop water up from the rice field and fill the water tank. The handle can only be turned slowly.","goal":"Turn the handle to lift the water up, and keep it from flowing back down.","hint":"Picture a shape that scoops up a little water at a time and carries it upward, even when turned slowly.","explain":"An Archimedes screw has a spiral blade inside a slanted tube. When you turn it, the water caught between the blades moves up step by step, so the water rises even when you turn slowly. A centrifugal pump must spin very fast to work, and a piston pump needs back-and-forth motion."},
    "20": {"title":"Blowing the Steam Whistle","story":"The train is leaving! The fire is lit in the firebox, but the whistle needs steam to sound.","goal":"Use the heat of the fire to make steam and sound the whistle.","hint":"Think about why a kettle whistles when the water boils. You need a vessel that lets the fire and the water meet.","explain":"A boiler uses the heat of the fire to boil the water inside it. When water becomes steam, it tries to expand a lot, so the pressure of the trapped steam rises. That steam blasts out through a narrow gap and sounds the whistle.","movementRef":"507 Machine Motion #474 Heron's Steam Ball"},
    "21": {"title":"The Display That Turns Very Slowly","story":"The pottery on the museum display must turn very, very slowly. But all you have is a fast motor.","goal":"Turn the upright display shaft 16 times slower than the motor.","hint":"You need to bend the shaft direction by 90° and slow it down a lot, both at once.","explain":"A worm is a screw-shaped shaft. When the worm turns one time, the worm wheel moves only one tooth (when the screw has one thread). So with 16 teeth, the speed becomes 1/16, and the torque (turning force) becomes 16 times stronger in theory. The two shafts are at right angles, so the motor shaft lying down changes into the display shaft standing up."},
    "22": {"title":"Hoisting the Piano","story":"You must lift a piano in through a 2nd-floor window, but your pulling strength alone is not even close to enough.","goal":"Lift the load upward with 4 times the force of your pull.","hint":"If several strands of rope share the weight of the load, what force does each strand carry?","explain":"A block and tackle is a device that ties together several fixed pulleys and movable pulleys. If four strands of rope share the load, your pulling force only needs to be 1/4. But you must pull the rope 4 times as far, so the amount of work does not get smaller."},
    "23": {"title":"The Right Speed for the Wood Lathe","story":"I carved the wood at the motor's speed just as it was, and the wood burned up.","goal":"Turn the lathe in the same direction as the motor, at exactly half the speed.","hint":"If two wheels connected by a belt have different diameters, how does their speed change?","explain":"The length the belt passes over is the same on both wheels. So a wheel with a diameter 2 times bigger turns only half as fast, and its turning force becomes 2 times stronger. A stepped pulley stacks pulley wheels of several diameters, and moving the belt to a different wheel changes the speed. Since the belt is fitted straight, the direction stays the same."},
    "24": {"title":"The Cake Decorating Turntable","story":"To spread the cream nicely, the turntable must not be too fast or too slow.","goal":"Turn the turntable in the same direction as the motor (clockwise), at half the speed.","hint":"If a small gear meshes with the inside teeth of a big ring, do the two gears turn the same way or opposite ways?","explain":"In an internal gear, a small gear meshes inside a big ring with teeth on the inside. Unlike gears that mesh on the outside, the two gears turn in the same direction. The ring has 2 times as many teeth, so the speed is half and the force is 2 times stronger. The bevel gear behind bends the shaft upright."},
    "25": {"title":"The Powerful Bench Drill","story":"I attached one reduction gear, but there is still not enough force to drill through a thick steel plate.","goal":"Keep the rotation direction made by the first reduction gear (counterclockwise), and make it 4 times slower and 4 times stronger.","hint":"Think of a device where the shaft going in and the shaft coming out are in one line, and several small gears share the force.","explain":"First, the reduction gear cuts the speed to 1/4 and flips the direction. In a planetary gear, when the ring gear is fixed and the sun gear in the middle turns, the arm holding the planetary gears turns 4 times slower in the same direction. The reduction ratios multiply, so the rotation is 16 times slower and 16 times stronger in total. The bevel gear passes this to the upright drill shaft."},
    "26": {"title":"The Fan with a Bent Shaft","story":"There was only a small space to mount the motor, so the motor shaft and the fan shaft are tilted out of line.","goal":"Connect the two tilted shafts and turn the fan fast, clockwise.","hint":"You need a joint that can turn while moving along the angle, even when the two shafts are bent.","explain":"A universal joint is a joint that connects the forks at the ends of two shafts with a cross-shaped pin. The pin can bend in two directions, so rotation is passed on even when the shafts are tilted. If you use only one, the outgoing speed gets a little faster and slower over and over, so people often use two as a pair, like a car's drive shaft."},
    "27": {"title":"The Conveyor That Stops for a Moment","story":"You must stop the belt every time you put a name tag on a box. But if you keep switching the motor off and on, it will break soon.","goal":"Keep the motor running all the time, and make it so only the conveyor can be connected and disconnected at any time.","hint":"Think of a device where two disks turn together when pressed tightly, and only one side turns when they are apart.","explain":"A clutch is a device that presses together or separates two disks facing each other. When pressed, friction makes them turn together and the force is passed on. When apart, only the motor spins freely and the machine stops. The planetary gear behind cuts the speed to 1/4 and moves the boxes at the right speed."},
    "28": {"title":"The Chocolate Table That Turns One Step at a Time","story":"The work table must stay still while the chocolate is poured into the mold.","goal":"Make the table turn and stop, then turn and stop again, over and over.","hint":"If a gear with only a very few teeth turns, what happens while it is not meshing?","explain":"The rotation, first made slow by the reduction gear, goes into a one-tooth intermittent gear. Only while the tooth touches does the other gear turn one step. The rest of the time, the round rim holds the other gear and keeps it still. The bevel gear passes this stop-and-start rotation to the upright work table."},
    "29": {"title":"The Smooth-Cutting Saw","story":"A thin wooden board splits even when the saw blade jolts just a little.","goal":"Move the saw blade back and forth evenly and smoothly, without jolting.","hint":"Instead of a connecting rod, there is a way where a pin slides inside a long slot and pushes the bar.","explain":"In a Scotch yoke, a turning pin slides up and down inside the long slot of the bar and pushes the bar left and right. There is no connecting rod, so the bar's position makes a smooth sine curve, and the movement going out and coming back is the same. The reduction gear in front lets the saw move with force."},
    "30": {"title":"The Metal Shaper","story":"A shaper cuts metal only when going forward, and does nothing on the way back.","goal":"Make it move back and forth: slowly when cutting, quickly when returning.","hint":"The crank turns the same all the time, but what if the turning angle used to go is different from the one used to come back?","explain":"In a quick-return mechanism, the crank pin, which turns at a constant speed, moves a swinging slotted bar. The big angle of the crank is used for the cutting stroke, and the small angle for the return stroke, so the return is faster. The time spent not working gets shorter, so the work goes faster."},
    "31": {"title":"The Sand Sifting Sieve","story":"To sift out only the fine sand, you have to shake the sieve in tiny, fast shakes.","goal":"Make the sieve shake fast with a narrow range.","hint":"If you put the shaft in a spot just a tiny bit off the disc's center, how will the disc move?","explain":"An eccentric is a disc fitted on a shaft slightly off its center. When the disc turns, its center draws a small circle, so the rod around it moves back and forth a short distance. The back-and-forth width is 2 times the distance between the shaft and the disc center, so it is just right for making small, fast shaking."},
    "32": {"title":"The Loom That Carries Thread Evenly","story":"If the thread guide on the loom speeds up and slows down, the pattern of the cloth gets bumpy.","goal":"Make the thread guide move back and forth at the same speed.","hint":"The shape of the cam's edge decides the speed of the rod. Look for a shape that pushes the same distance every time it turns the same angle.","explain":"A heart cam is a shape whose distance to its edge grows and shrinks in proportion to the turned angle. So when the cam turns at a steady rate, the rod goes and comes back at a steady speed too. A crank is different: it slows down at both ends and speeds up in the middle."},
    "33": {"title":"The Gate Bell Rung by a Cord","story":"When you pull the cord sideways from outside the gate, the bell hanging under the roof has to swing up and down to ring.","goal":"Bend the sideways pulling motion into up-and-down motion to ring the bell.","hint":"If you pull one end of an L-shaped rod fixed at its middle with a pin, which way will the other end move?","explain":"A bell crank is an L-shaped lever that turns on a shaft at its bend. When one arm is pulled left and right, the other arm moves up and down, so the direction of the force turns 90°. It was really used in the cord doorbells of old houses, which is how it got this name."},
    "34": {"title":"Punching a Hole in Leather","story":"To punch a hole in a thick leather belt, you need 10 times your hand force.","goal":"Make the pulling force 10 times bigger and press the punch.","hint":"Picture the moment when two rods bent like a knee almost straighten into one line.","explain":"A toggle joint is a device that pushes the middle of two rods joined like a knee to straighten them. The closer they get to one straight line, the more the middle can move while the ends move only a tiny bit, and the force on the ends grows by that much. It is used in places that need a big force at the last moment, like punches or presses."},
    "35": {"title":"The Foot Pedal Water Pump","story":"The rooftop water tank is empty, and there is no electricity. The pedal only rocks back and forth.","goal":"Use the pedal's back-and-forth motion to push water up into the top tank.","hint":"You need a device that takes the back-and-forth motion as it is and pushes the water out of the cylinder.","explain":"In a piston pump, a piston moves back and forth inside a cylinder and changes the volume. When the piston pulls back, it sucks in water; when it pushes in, it sends the water out. The check valve behind lets water pass in only one direction, so the water that went up does not come back."},
    "36": {"title":"Stopping the Water from Coming Back","story":"When you step on the pump, the water rises, but when you move your foot back, it slides right back down.","goal":"Keep the water that went up from coming back and fill the tank.","hint":"It would be nice to have a door on the water's path that opens when pushed forward and closes when pushed backward.","explain":"A check valve is a valve whose flap opens when pushed from one side and closes when pushed from the other side. When the piston pushes, water passes through; when it pulls back, the valve closes and holds the water that went up. The valves in our heart work the same way, sending blood in one direction."},
    "37": {"title":"Turning On the Plaza Fountain","story":"The fountain in the plaza has stopped. There is one motor that spins fast.","goal":"Use the motor's fast rotation to spray water up with force.","hint":"If you spin a blade wheel fast inside a tub of water, which way will the water be pushed?","explain":"A centrifugal pump spins a blade wheel fast and throws the water that comes into the middle out toward the side. As the sped-up water passes through the spiral-shaped case, its pressure rises, and it shoots up as a fountain. If you turn it slowly, the pressure drops a lot, so fast rotation is a must."},
    "38": {"title":"The Water Mill by the Stream","story":"The grain is piled up, but there is no one to turn the millstone. A stream flows beside it.","goal":"Use the force of the flowing stream water to turn the shaft of the big millstone wheel.","hint":"A pump moves water with rotation. This time it is the other way around: make rotation with moving water.","explain":"A waterwheel turns because flowing water pushes its blades. It is a big wheel, so it is slow, but its turning force is strong. The big millstone wheel connected to that shaft rolls around inside the stone tub and grinds the grain. Old mills worked like this, with only the force of water and no electricity."},
    "39": {"title":"The Hand-Pressed Hydraulic Press","story":"To flatten a pile of empty cans, you need 20 times your hand force.","goal":"Make the small force 20 times bigger and press the press.","hint":"Trapped liquid carries the pressure you push with equally to every place. What happens if you connect a narrow cylinder and a wide one?","explain":"By Pascal's principle, the pressure given to trapped liquid is carried equally to every place. Force is pressure × area, so the big piston with 20 times the area gets 20 times the force. Instead, the big piston moves only 1/20 of the distance the small piston moves."},
    "40": {"title":"The Nonstop Steam Punch","story":"When steam was sent straight into the cylinder, the punch went thump one time and then stopped.","goal":"Make the punch keep moving back and forth and punch holes.","hint":"For the piston to come back, which side should the steam enter?","explain":"A slide valve slides left and right and opens the steam holes one after another. Steam enters on the left of the piston and pushes it; next it enters on the right and pushes it back, while the spent steam on the other side escapes. So the piston in the cylinder keeps moving back and forth without resting, driving the punch."},
    "41": {"title":"Foot Pedal Wood Lathe","story":"This is a woodworking shop from a time without electricity. You want to carve wood by just pressing the foot pedal.","goal":"Change the foot pedal's back-and-forth motion into fast rotation and spin the lathe.","hint":"First change the back-and-forth motion into rotation, then try to raise the speed. Which one should you turn, the big gear or the small gear?","explain":"The crank takes the rod that the foot pedal pushes and changes it into rotation. The inertia of the heavy flywheel carries the motion past the dead point, where the force becomes 0. Then the big gear turns the small gear, so it becomes 4 times faster and you can carve the wood. As much as it gets faster, the torque (turning force) drops to 1/4."},
    "42": {"title":"Electric Log Saw","story":"The motor is very fast but its turning force is weak, so the saw blade gets stuck in the log.","goal":"Move the saw blade slowly and strongly back and forth to cut the log.","hint":"Give up speed and you gain force. After you make the force bigger, try changing the shape of the motion.","explain":"When the small gear turns the big gear, the rotation becomes 4 times slower, but the torque becomes 4 times bigger. The crank takes that rotation and pushes and pulls the connecting rod, so the saw blade moves back and forth. A rack and pinion only pushes out in one direction, so it cannot do the sawing."},
    "43": {"title":"Crane Safe When You Let Go","story":"You must lift a heavy box with only hand force. The box must not fall even if you let go halfway.","goal":"Make the force much bigger to lift the box, and make it stay hanging even when you let go.","hint":"There is a gear that moves only from the side that turns it and cannot be turned backward from the load side.","explain":"When the worm turns one full turn, the worm wheel turns by only one tooth, so it becomes 16 times slower and the force becomes 16 times bigger. The worm's thread has a gentle slope, so the worm wheel cannot turn the worm backward (self-locking). The load holds even when you let go. When the drum takes that rotation and winds the rope, the box goes up."},
    "44": {"title":"Self-Striking Stamp Hammer","story":"You must stamp hundreds of times. It would be nice if the hammer rose slowly and then dropped with a thud.","goal":"Use the motor to lift the hammer at the right speed and drop it with a thud, and repeat this.","hint":"First slow the speed down. Then you need a wheel whose shape is completely different when going up and when coming down.","explain":"The reduction gear makes the motor's rotation 4 times slower and makes the force bigger. The snail-shaped drop cam has a radius that slowly grows as it pushes the rod up. When it reaches the step, the radius suddenly shrinks, and the hammer drops with a thud by gravity. A crank or a heart cam is similar going up and coming down, so it makes no striking force."},
    "45": {"title":"Screw Pump Watering the Field","story":"The handle is attached to a shaft lying on its side. You must bend the shaft's direction to turn the slanted water lifter.","goal":"Bend the handle shaft by 90° to pass it on, then lift the water and fill the tank.","hint":"First try placing a gear that changes only the shaft's direction and keeps the speed the same. The water must not flow back.","explain":"In a bevel gear, two cone-shaped gears mesh at a right angle, so it keeps the speed the same and bends the rotation shaft by 90°. The Archimedes screw turns the screw inside a slanted tube and moves the water held in each screw chamber up one chamber at a time. A worm wheel also bends the shaft, but it becomes 16 times slower, so almost no water goes up."},
    "46": {"title":"Blacksmith's Hand Bellows","story":"The charcoal fire in the blacksmith's shop has grown weak. You must turn the handle and blow air in.","goal":"Use the handle's rotation to send air to the furnace and make the fire blaze up.","hint":"The air bag must open and squeeze shut to push the air out. What should you change the turning motion into?","explain":"The crank and connecting rod change the handle's rotation into back-and-forth motion that moves forward and back. The bellows sucks in air through a valve when it opens and pushes it out hard through the narrow nozzle when it is squeezed. When a lot of oxygen gets into the fire, the charcoal burns hotter."},
    "47": {"title":"Waterwheel Sawmill","story":"We built a sawmill by the river. You want to try cutting logs with the power of the flowing river.","goal":"Use the river's flow to move the saw blade back and forth and cut the log.","hint":"You must first change the flowing water into rotation. Sawing is a motion that goes out and comes back.","explain":"The waterwheel receives the water's weight and flow and makes a slow but strong rotation. When the crank on the wheel's shaft pushes and pulls the connecting rod, the rotation changes into back-and-forth motion, and the saw blade cuts the log. Old water-powered sawmills used exactly this principle."},
    "48": {"title":"Waterwheel Grain Pounder","story":"You want the river to work the pounder instead of a person.","goal":"Use the river's force to lift the pounder's pestle slowly and then drop it with a thud.","hint":"After you turn the shaft with water, what shape of wheel on that shaft would make it \"lift slowly and drop with a thud\"?","explain":"The waterwheel changes the water's flow into a strong rotation. The drop cam on that shaft slowly pushes the pounder's pestle up, lets it go at the step, and the pestle falls with gravity and pounds the grain. The potential energy built up while lifting is what gets used when it strikes down."},
    "49": {"title":"Slow-Opening Automatic Door","story":"You want to attach a motor and make the school gate an automatic door. If it opens too fast, people could get hurt.","goal":"Open the school gate by pushing it to the right at the right speed. (The spur gear at the very front is already placed.)","hint":"Meshed gears reverse the direction. Count how many times the direction changes, then lower the speed and change the motion into straight-line motion.","explain":"The motor's rotation changes direction once at the spur gear and once again at the reduction gear, so it is back to the original direction and 4 times slower. Finally, the pinion pushes the rack, a bar with teeth, and changes the rotation into straight-line motion. The planetary gear does not change direction, so here the door would move the opposite way."},
    "50": {"title":"Car Jack That Won't Come Down","story":"To change a tire, you must lift the car. It is very dangerous if the car sinks when you let go.","goal":"Turn the handle to lift the car, and make sure it does not come down even when you let go.","hint":"You need a device that turns one way but locks and cannot turn the other way. And the car must go straight up.","explain":"The ratchet's pawl hops over the teeth in one direction but catches in the other direction, so it does not turn backward even when you let go. The planetary gear in the middle makes a rotation in the same direction that is 4 times slower and 4 times stronger. Finally, the rack and pinion changes this rotation into straight-line motion and pushes the car up."},
    "51": {"title":"Far-Away Conveyor","story":"The motor is at the far side of the warehouse, and the conveyor is far away. You must send the box slowly so it does not fly away.","goal":"Send power far away and make the conveyor move slowly, strongly, and to the right. (The flat gear at the end is already in place.)","hint":"You need a part that carries power to a far place and a part that makes it slow. Don't forget that the flat gear at the end flips the direction once.","explain":"An open belt sends rotation to a shaft far away with the same direction and the same speed. The reduction gear makes the rotation 4 times slower and 4 times stronger while flipping the direction, and the last flat gear flips it again, so the box goes to the right. If you use a crossed belt, the number of flips goes up by one, so it moves the opposite way."},
    "52": {"title":"Breezy Windmill Mill","story":"A big windmill is turning slowly but powerfully. The millstone lies flat on the floor, so it must be turned by a vertical shaft.","goal":"Bend the windmill's shaft to vertical, make it faster, and turn the millstone.","hint":"You need two things: standing up the lying shaft and raising the speed.","explain":"The bevel gear bends the rotation of the windmill's horizontal shaft 90° into the millstone's vertical shaft. The speed-up gear has a big gear turn a small gear, making it 4 times faster. The force becomes 1/4, but the big windmill has enough force, so the millstone turns. Real windmill mills also use right-angle gears and speed-up gears together like this."},
    "53": {"title":"Windmill Water Pump","story":"You must pump up water from low ground. Try to make the pump work on its own while the wind blows.","goal":"Use the windmill's rotation to move the pump and lift water up to the tank.","hint":"The piston must go back and forth to push out the water. But the windmill only spins around and around.","explain":"The crank and connecting rod change the windmill's rotation into back-and-forth motion, and the piston pump pushes out water with that back-and-forth motion. The check valve placed in advance opens only when the water moves forward, so it blocks the water from flowing backward when the piston comes back. A centrifugal pump cannot push out water with this windmill's slow rotation."},
    "54": {"title":"Safe Steam Whistle","story":"Let's make a steam whistle that announces lunchtime. If the pressure gets too high, the boiler can burst.","goal":"Use fire to make steam and blow the whistle, but let the steam escape if the pressure gets too high.","hint":"First you must make steam with heat. Then look for a device that opens by itself when the pressure is too much.","explain":"The boiler boils water with the heat of the fire to make steam. Trapped steam keeps raising its pressure, so the safety valve opens by itself when the pressure passes the set pressure and lets out the extra steam. Thanks to this device, the boiler can blow the whistle without exploding."},
    "55": {"title":"Blacksmith Steam Hammer","story":"The steam tank is full of steam. Try to make the hammer keep pounding down with this force.","goal":"Use the force of the steam to make the hammer keep going up and down.","hint":"For the piston to be pushed once and not stop, which side should the steam go into? The order matters too.","explain":"The slide valve moves left and right, opening the steam paths in turn to send steam into each side of the piston. So the piston in the cylinder keeps moving back and forth without stopping after being pushed once. That back-and-forth motion lifts the hammer up and strikes it down."},
    "56": {"title":"Big Scissors for Sheet Metal","story":"A thick sheet of metal will not cut with a reduction gear alone.","goal":"Make back-and-forth motion and add more force to cut the thick sheet metal. (The reduction gear is already in place.)","hint":"The scissors must move back and forth. Think of a rod device that makes the force of a moving rod several times bigger.","explain":"The reduction gear makes the motor's rotation 4 times slower and 4 times stronger, and the crank and connecting rod change it into back-and-forth motion. The lever moves the near side by pushing the far side from the fulcrum, so the moving distance becomes 1/3, but the force becomes 3 times. The force becomes 12 times in total, so the sheet metal is cut."},
    "57": {"title":"Handle Screw Press","story":"You must stamp a star pattern on the metal plate using only the force of your hand. You need a very, very big force.","goal":"Make the force of your hand 48 times or more and press the metal plate down hard.","hint":"First pick the rotation→straight-line part that raises force the most, then raise that force one more time.","explain":"The screw moves forward only one thread step in one turn, so the movement becomes 1/16, but the force becomes 16 times. The lever after it raises the force 3 times again, so the total becomes 48 times. As the force gets bigger, the distance the pressing part moves gets very small. This is the principle of work."},
    "58": {"title":"One-Step-at-a-Time Worktable","story":"This is a worktable for painting toys. It must stop while painting, then turn to the next slot when the painting is done.","goal":"Make the worktable turn slowly, stopping and starting again and again. (The bevel gear that stands the shaft up is already in place.)","hint":"You need a part that lowers the speed and a part that changes continuous rotation into \"one step at a time\".","explain":"The reduction gear makes the motor's fast rotation 4 times slower. The intermittent gear with only one tooth turns the wheel beside it exactly one step per turn, and the wheel beside it stays still the rest of the time. Finally, the bevel gear bends the shaft to vertical and turns the worktable."},
    "59": {"title":"Two-Pulley Crane","story":"You want to lift the box up by pulling the rope down. But the box is too heavy to lift with your strength alone.","goal":"Change the pulling direction and make the force 2 times to lift the box up.","hint":"One pulley handles direction, and the other handles force. Two of the same kind cannot do both.","explain":"The fixed pulley keeps the size of the force the same and changes only the pulling direction to the opposite. With the movable pulley, two strands of rope hold the load together, so the force becomes 2 times, but the load rises only half the length you pull. If you use both together, you can pull down and lift the load with half the force."},
    "60": {"title":"On-and-Off Conveyor","story":"You want to stop the conveyor for a short time while loading a box. The motor will stay on the whole time.","goal":"Make a conveyor that can stop at any time and moves slowly to the right. (The flat gear at the end is already in place.)","hint":"You need a part that connects and cuts the power and a part that lowers the speed. Also figure out the direction flip by the flat gear at the end.","explain":"When the two discs of a friction clutch are pressed together, they spin together; when they are apart, they spin freely. So you can stop the machine without turning off the motor. The reduction gear makes rotation 4 times slower and 4 times stronger and flips the direction, and the last flat gear flips it again, so the box goes to the right."},
    "61": {"title":"Steam Locomotive Wheels","story":"Steam is already hissing out of the boiler. But the locomotive wheels are not moving at all.","goal":"Use the power of steam to roll the locomotive wheels smoothly, without jerking.","hint":"Think of it in three steps: sending steam alternately → pushing and pulling → spinning around and around.","explain":"A slide valve sends the boiler's steam alternately to both sides of the cylinder. Then the piston keeps moving back and forth. Finally, the crank turns this back-and-forth motion into rotation, and the inertia of the heavy flywheel carries the wheels past the dead point where the force becomes 0, so they roll smoothly."},
    "62": {"title":"Rooftop Water Tank Pump","story":"The water tank on the school roof is empty. The motor is fast but weak, so it cannot push the water up by itself.","goal":"Use the fast motor to move the pump slowly and strongly, and fill the water tank.","hint":"This pump pushes the water with back-and-forth motion. First change the motor's rotation to the right strength, then change it to back-and-forth motion.","explain":"The reduction gear makes the motor's rotation 4 times slower and 4 times stronger, and the crank and connecting rod change that rotation into back-and-forth motion. The piston pump pushes the water up as it moves back and forth. The check valve at the end lets the water go only one way, so even when the piston pulls back, the lifted water does not flow back."},
    "63": {"title":"Waterwheel Lathe","story":"There is a woodworking shop a little way from the stream. You want to carve wooden bowls with the power of water, but the waterwheel is very slow, though strong.","goal":"Use the river's power to turn the faraway lathe 4 times faster, counterclockwise.","hint":"First change the flow of water into rotation. Then count how many times the direction flips.","explain":"The waterwheel changes the river's flow into a slow but strong rotation. When a big gear turns a small gear, the speed becomes 4 times faster, and the force drops to 1/4. At this point, the rotation direction flips once. The open belt carries the rotation all the way to the faraway lathe without changing the direction or the speed."},
    "64": {"title":"Elevator That Won't Fall","story":"A person got into the elevator. If the motor stops in a power cut, the elevator must never fall down!","goal":"Lift the elevator with the person inside slowly, and make it stay in place even when the motor stops.","hint":"There is a gear that will not budge even when the load tries to turn the shaft backward. Also compare the direction you pull the rope with the direction the elevator moves.","explain":"The worm wheel makes the motor's rotation 16 times slower and 16 times stronger. On top of that, this kind of worm wheel locks by itself, because the load's weight cannot turn the worm backward. When the drum winds up and pulls the rope, the fixed pulley flips the pulling direction, so the elevator goes up. Real elevators also have a separate brake for safety."},
    "65": {"title":"Lifting a Very Heavy Stone","story":"To build a stone tower, you must lift a heavy stone that takes 16 times your strength. All you have is a single hand crank.","goal":"Make your hand force 16 times stronger and lift the heavy load up.","hint":"If you cannot make 16 times in one step, try making 4 times twice. There is one part that boosts the rotation and a separate part that boosts the force of the rope.","explain":"The reduction gear makes your hand force 4 times stronger, and the drum uses that rotation to wind up and pull the rope. In the block and tackle, several strands of rope share the load's weight, so the force becomes 4 times stronger again. In exchange for getting a force of 4 × 4 = 16 times, your hand must move 16 times farther than the load."},
    "66": {"title":"Metal-Cutting Shaper","story":"The shaper's blade cuts metal only when it moves forward. On the way back it does nothing, so that time is wasted.","goal":"Make the blade cut slowly and strongly, and return quickly on the way back.","hint":"There are many parts that make back-and-forth motion. Find one that takes a different time going out and coming back.","explain":"First, the reduction gear makes the motor's rotation 4 times slower and 4 times stronger. In a quick-return crank, the crank turns through a bigger angle on the way forward and through only a smaller angle on the way back. The crank spins at a steady speed, but the blade moves slowly while cutting and quickly while returning, so the time spent not working shrinks."},
    "67": {"title":"Foot-Powered Drill","story":"This is a workshop from the days without electricity. You want to hold the wood firmly with both hands and turn the drill with your foot to drill a hole.","goal":"Use the pedal's force to turn the upright drill 4 times faster, clockwise.","hint":"Try giving each job to a different part: turning back-and-forth motion into rotation, standing the shaft upright, and making it faster.","explain":"The crank and flywheel change the pedal's back-and-forth motion into smooth, unbroken rotation, and the crossed belt flips the direction and passes it on. The bevel gear bends the lying shaft by 90° and stands it upright like the drill. Finally, in the speed-up gear, a big gear turns a small gear, so it becomes 4 times faster and the direction flips again, and the drill drills its hole clockwise."},
    "68": {"title":"Pumping Water with a Windmill","story":"On land lower than the sea, people pump water up with windmills. You must send the power of the blades spinning up high down to the ground.","goal":"Change the windmill's turning into a slow, strong turn, then lift the water and fill the tank.","hint":"Bend the lying blade shaft into a vertical shaft and send the power down to the ground. Think of a way to keep the water from flowing back even without a valve.","explain":"The bevel gear bends the rotation of the blade shaft lying up high into a vertical shaft and sends it down. The reduction gear makes the rotation 4 times slower and 4 times stronger. The Archimedes screw spins inside a slanted tube and lifts the water pooled between the screw's grooves up one step at a time. That is why it can lift water even when it turns slowly."},
    "69": {"title":"Lathe That Turns Backward","story":"The lathe's blade is mounted backward, so the wood has to spin the other way to get cut. The wood is also hard, so it will burn if it spins too fast.","goal":"Turn the lathe at half the motor's speed, counterclockwise.","hint":"How should the wheel sizes be different to make it half as fast? What happens if you run the belt in a figure 8?","explain":"On a stepped pulley, when a small wheel turns a wheel 2 times bigger, the speed becomes half and the force becomes 2 times. If you put the belt on straight, the two wheels turn the same way. If you cross it in a figure 8, they turn in opposite ways. So the motor turns clockwise, but the lathe turns counterclockwise."},
    "70": {"title":"Loom That Spreads Thread Evenly","story":"If the loom's thread guide speeds up and slows down, the cloth comes out bumpy. This guide is heavy, so it also takes a lot of force.","goal":"Move the heavy thread guide back and forth slowly, at the same speed from start to finish.","hint":"The back-and-forth speed can be set by the shape of a part's edge. Boost the force once during rotation, and once more during back-and-forth motion.","explain":"The reduction gear makes the rotation 4 times slower and stronger. The heart cam is shaped so that its distance from the center to the edge grows and shrinks evenly as it turns, and it moves the rod back and forth at a steady speed. Finally, the lever cuts the moving distance to 1/3 but makes the force 3 times stronger, and it moves the heavy guide."},
    "71": {"title":"Steam Punch","story":"The steam tank is full of strong steam. But the piston's force alone cannot punch a hole in the thick steel plate.","goal":"Make the steam force 3 times stronger and keep punching holes in the steel plate.","hint":"If steam goes into only one side, the piston moves once and stops. When you make the force bigger, think about where the fulcrum sits.","explain":"A slide valve sends steam into both sides of the cylinder in turn, so the piston moves back and forth without stopping. When that back-and-forth motion moves the long arm of the lever, the short arm moves only 1/3 as far, but the force becomes 3 times bigger. The punch uses this strong force to pierce the steel plate."},
    "72": {"title":"Hydraulic Jack That Lifts a Car","story":"A hole has formed in the car's tire. To lift the car, we need a force 60 times as big as the force I pull with!","goal":"Make the pulling force of your hand 60 times bigger and lift the car up.","hint":"60 is 3 × 20. If you connect a narrow tank and a wide tank with liquid, what happens to the force?","explain":"The lever makes the hand's force 3 times bigger and pushes down the small piston of the hydraulic press. The trapped liquid sends the pressure equally to every place (Pascal's principle), so the big piston, with 20 times the area, receives 20 times the force. So in all it becomes 3 × 20 = 60 times the force. In return, the car rises only 1/60 of the distance your hand moves."},
    "73": {"title":"Machine Saw That Can Stop Right Away","story":"Turning the motor off and on every time we change a log is a bother. We must be able to stop only the saw while the motor stays on.","goal":"Move the saw back and forth, slowly and strongly, and make it possible to stop only the saw when needed.","hint":"When the two discs are pressed together, the force connects; when they are apart, it cuts off. The other two parts must change the force and the kind of motion.","explain":"The clutch presses the two discs together tightly and sends rotation through friction. When they are pulled apart, it cuts the rotation. So you can stop only the saw without turning off the motor. Then the reduction gear makes the rotation 4 times slower and stronger, and the crank and connecting rod change that rotation into the back-and-forth motion of the saw blade."},
    "74": {"title":"Waterwheel Bellows","story":"My arms hurt from blowing air into the forge all day long. A river flows beside the smithy.","goal":"Use the force of the river water to blow air into the forge and make the fire blaze.","hint":"The folded bellows must be squeezed and opened to push air out. To change the water's flow into that kind of motion, you need two steps.","explain":"The waterwheel changes the river's flow into slow, strong rotation. The crank and connecting rod change that rotation into a back-and-forth motion of pushing and pulling. When the bellows opens, air comes in. When it is squeezed, air goes out to the forge and sends lots of oxygen, so the fire burns strongly."},
    "75": {"title":"Work Table That Turns One Step at a Time","story":"When the round work table turns and then stops for a moment, we paint the dolls during that time. If it only keeps turning, we cannot paint.","goal":"Make the vertical-axis work table turn clockwise, very slowly, repeating stop-and-go rotation.","hint":"What happens when a gear with almost no teeth turns another gear? Also look at which way the shaft of the work table stands.","explain":"The reduction gear makes the motor's rotation 4 times slower. The intermittent gear has only one tooth, so the other gear turns one step only when that tooth passes, and stays still the rest of the time. When the bevel gear bends this motion to the vertical shaft, the work table repeats turning one step and stopping. It meshed twice, so the direction changed twice. That means it turns clockwise, the same as at the start."},
    "76": {"title":"Hand-Cranked Fountain","story":"We are making a hand-cranked fountain for the school festival. But this pump sprays water only when it turns very fast.","goal":"Make the rotation of the hand crank fast enough to spray the fountain up.","hint":"With your hand, the speed is only 1, but the pump needs 8 or more. What can you do if one step is not enough?","explain":"When a big gear turns a small gear, it becomes 4 times faster. Connect this once more and it becomes 4 × 4 = 16 times faster. A centrifugal pump is a pump whose blade wheel spins fast and pushes the water outward, so speed is important. As it gets faster, the turning force weakens to 1/16. So with your hand you can make only a small fountain."},
    "77": {"title":"Spinning Wheel Turned by a Weight","story":"We are making a spinning wheel for the festival. Instead of electricity, we want to turn it with the force of a heavy weight going down. But it will be no fun if it jerks, right?","goal":"While the weight goes down slowly, turn the spinning wheel 4 times faster, evenly, and clockwise.","hint":"First, change the straight-down motion into rotation. Once a heavy wheel starts to turn, it does not easily slow down or speed up.","explain":"As the weight goes down, it pulls the rack, a bar with teeth. The pinion meshed with it turns, so the straight-line motion changes into rotation. The speed-up gear makes that rotation 4 times faster and flips the direction to clockwise. The heavy flywheel has big inertia, so it stops the speed from changing suddenly, and the spinning wheel turns evenly."},
    "78": {"title":"Electric Screw Press","story":"To stamp a star pattern clearly on the steel plate, we need 64 times the motor's force. It is okay if it is not fast.","goal":"Make the motor's force 64 times bigger and press the pattern firmly into the plate.","hint":"64 is 4 × 16. Look for a part that moves forward only a tiny bit in one turn.","explain":"The crossed belt flips the direction, and the reduction gear makes the rotation 4 times slower and stronger, putting the direction right again. The screw moves forward only one thread per turn. It is like pushing little by little along a long slope wrapped around, so the force becomes 16 times bigger. In all, it is 4 × 16 = 64 times the force. In real life, friction makes it a little weaker than this."},
    "79": {"title":"Safe Steam Hammer","story":"This is a smithy that pounds iron with a steam hammer. If the fire is made too strong, the pressure in the boiler can rise high enough to be dangerous.","goal":"Keep the hammer moving with steam made by the fire, and let the steam escape when the pressure gets too high.","hint":"You need all of these: change heat into steam, guard against dangerous pressure, and send steam to both sides of the piston in turn.","explain":"The boiler boils water with the heat of the fire to make steam. The safety valve is normally pressed shut by the weight's push. When the pressure rises above the set value, it is pushed open and lets steam out. The slide valve sends steam into both sides of the cylinder in turn, and the piston moves back and forth, lifting the hammer and striking it down."},
    "80": {"title":"Watering the Rice Field with a Chain Pump","story":"In the drought, we must pump up water to send to the rice field. If the chain turns too fast, all the water splashes away.","goal":"Change the fast motor to slow and strong, and pump the water up to the water tank.","hint":"The way that lifts water one scoop at a time must not be rushed. Try making the motor's speed 1/4.","explain":"The reduction gear makes the motor's rotation 4 times slower and 4 times stronger. In a chain pump, plates hung in a row on the chain pass through the pipe and push the water up one step at a time. Because the plates keep coming up one after another, the water in the pipe cannot easily flow back. So even when it turns slowly, the water keeps coming up steadily."},
    "81": {"title":"Completing the Steam Engine","story":"The museum's steam locomotive is standing there empty inside. The fire is already blazing!","goal":"Use the fire's heat to turn the locomotive's wheels evenly, without jerking.","hint":"It must change in the order heat → steam → back-and-forth → rotation. For the piston to come back, steam must push it from both sides in turns.","explain":"The boiler uses the fire's heat to boil water and make steam. When the slide valve sends steam to both sides of the piston in turns, the piston in the cylinder keeps moving back and forth without rest. The crank changes this back-and-forth into rotation, and the heavy flywheel's inertia carries it over the dead point where the force becomes 0, so the wheels turn evenly."},
    "82": {"title":"Winding Up the Mine Elevator","story":"Miners finished work in the deep mine and got on the elevator. The piston moves back and forth, but the rope must keep winding.","goal":"Increase the steam piston's force to pull the heavy elevator up.","hint":"First change the back-and-forth into rotation, make it slow but strong rotation, then wind the rope. Don't forget that the direction flips once at the last pulley.","explain":"The crank and flywheel change the piston's back-and-forth into even rotation. The reduction gear makes the rotation 4 times slower, but makes the force 4 times stronger and flips the direction. The drum uses that force to wind the rope, and the fixed pulley changes the pull direction so the elevator goes up. Old mines lifted people and coal with steam winders like this."},
    "83": {"title":"The Wood Lathe in the Steam Factory","story":"100 years ago, factories had no motors. One big steam engine turned a faraway lathe to carve wooden bowls.","goal":"Send the steam's power to the faraway lathe, and turn the lathe fast in the direction of the green arrow.","hint":"Change steam into back-and-forth, then back-and-forth into rotation, and send it far away. The direction flips once at the last gear, so before that the direction must stay the same.","explain":"The slide valve sends steam in turns to move the piston back and forth, and the crank and flywheel change that into even rotation. An open belt turns the faraway shaft in the same direction. The last speed-up gear makes the rotation 4 times faster and flips the direction, so the lathe carves the wood. If you cross the belt in a figure 8, the direction flips one more time and the lathe turns the other way."},
    "84": {"title":"Pumping Water Up with Steam","story":"Water is rising at the bottom of the coal mine! The steam engine was first made to pump out water like this.","goal":"Use the steam's force to pump water up to the top water tank, and keep the lifted water from coming back down.","hint":"You can push the water without changing the piston's back-and-forth into rotation. Each valve has a different job, so read the descriptions carefully.","explain":"The slide valve sends steam to both sides in turns to move the cylinder's piston back and forth. That rod directly pushes and pulls the pump's piston to send water out. The check valve opens only when the water moves forward and closes when it tries to come back, so the lifted water does not come down. Using the back-and-forth just as back-and-forth like this saves parts."},
    "85": {"title":"The Waterwheel's Strong Bellows","story":"To melt iron, you must blow air very strongly into the forge. Next to the smithy, river water flows slowly.","goal":"Use the river water's force to make the bellows work 4 times faster and heat the forge up hot.","hint":"The wheel turned by the river has strong force but is slow. Can you trade the extra force for speed?","explain":"The waterwheel changes the river's flow into slow but strong rotation. The speed-up gear cuts the force to 1/4 but makes the rotation 4 times faster. The crank and connecting rod change this rotation into back-and-forth, folding and opening the bellows, so air comes out often and strong. A centrifugal blower also makes wind, but at this speed it makes almost no wind."},
    "86": {"title":"Drawing Deep Well Water with a Windmill","story":"The well at the ranch is very deep, so pushing water up takes a big force. The windmill is turning at the top of the tower.","goal":"Send the windmill's rotation down below the tower and raise the force to 8, to push deep well water up into the water tank.","hint":"Stand the lying shaft upright and send it down the tower, make it slow but strong, then try pushing the water with back-and-forth motion.","explain":"The windmill's shaft is lying down, so you must bend it 90° with bevel gears to turn the vertical shaft that runs down the tower. The reduction gear makes the rotation 4 times slower and the force 4 times stronger. The crank and connecting rod change the rotation into back-and-forth to move the piston pump, and the check valve stops the water from coming back. The bevel gears and the reduction gear give the same result even if you swap the order."},
    "87": {"title":"The Far Drill Turned by a Foot Pedal","story":"The electricity is out at the carpentry shop. The foot pedal is by the window, and the drill is on the workbench at the back of the room.","goal":"Send the foot pedal's force far away, and turn the upright drill 4 times faster, clockwise when seen from above.","hint":"First comes turning the back-and-forth into rotation. Then you need one each of speeding up, sending it far, and bending the shaft. Also count how many times the direction changes.","explain":"The crank and flywheel change the foot pedal's back-and-forth into rotation. The speed-up gear makes it 4 times faster and flips the direction, and a pair of spur gears sets the direction back again. An open belt carries the rotation far without changing the direction, and the bevel gear bends the shaft upright to turn the drill. As it gets faster, the force gets weaker, so it is just right for drilling thin holes."},
    "88": {"title":"An Automatic Pounder You Can Stop","story":"The motor at the rice cake mill runs all day long. You want to stop the pounder for a moment only when flipping the rice cake.","goal":"Lift the pounder slowly and then drop it suddenly, and make it able to stop without turning off the motor.","hint":"There are three things to do. Join and cut, make it slow and strong, and lift it up then suddenly let go.","explain":"The friction clutch joins and separates two disks, so the machine can stop even while the motor runs. The reduction gear makes the rotation 4 times slower and the force 4 times stronger. The drop cam has a shape that rises little by little and then suddenly gets low, so it lifts the pounder slowly and drops it in an instant. The cam's shape is the shape of the motion."},
    "89": {"title":"Punching Holes in Thick Steel Plate","story":"You must punch holes in the thick steel plate for building a ship. The motor's force is only 1, but the force needed is over 100!","goal":"Raise the motor's force to over 100 times, and move the punch up and down over and over.","hint":"If you connect several parts that raise force, their times-numbers multiply together. Which times what must you multiply to get over 100?","explain":"The reduction gear raises the force 4 times, and the crank and connecting rod change the rotation into back-and-forth. The lever adds 3 times and the toggle joint adds 10 times, making 4 × 3 × 10 = 120 times the force. The toggle joint makes a very large force just before the two bent arms straighten out. Instead, the moving distance and speed shrink by the same amount, so the amount of work does not grow."},
    "90": {"title":"Hand-Cranked Crane","story":"This is a site building a stone bridge. You must lift a huge stone by yourself, and sometimes let go and rest for a moment.","goal":"Raise the hand crank's force to over 30 times to lift the stone up, and keep it from coming down even when you let go.","hint":"Start with a gear that does not spin backward even when you let go, and wind the rope. Then think of the wheel that changes the pull direction and the wheel that makes the force 2 times.","explain":"The worm and worm wheel makes the rotation 16 times slower and the force 16 times stronger, and the load's weight cannot spin it backward. The drum winds and pulls the rope, and the fixed pulley changes the pull direction. The movable pulley lets two strands of rope share the load, raising the force another 2 times. In all it is 16 × 2 = 32 times the force, but you must turn the handle that many more times."},
    "91": {"title":"Safe Steamship Departure","story":"Long ago, boilers exploded a lot. The captain says he will not sail the ship without a safety device.","goal":"Keep it safe even when the steam pressure gets too high. Use the power of fire to turn the ship's paddle wheel.","hint":"You need two valves on the steam path, each with a different job. One stops accidents, and one makes the piston move back and forth.","explain":"The boiler uses the heat of the fire to make steam. When the pressure gets too high, the safety valve opens by itself and lets out the extra steam. This stops an explosion. When the slide valve sends steam to each side of the piston in turn, the rod of the cylinder moves back and forth. The crank and flywheel change this into smooth rotation and spin the paddle wheel. When the wheel pushes the water backward, the ship moves forward by that push-back."},
    "92": {"title":"Loom with Steady Speed","story":"Every time the steam pressure went up and down, the loom sped up and slowed down. The cloth came out bumpy.","goal":"Send the rotation of the steam engine to the far loom, slowly and always at a steady speed.","hint":"It would be good to have a device that cuts the steam by itself when it gets too fast. And you need one part to send it far and one part to slow it down.","explain":"In the centrifugal governor, when the rotation speeds up, the two balls spread apart and narrow the steam valve. When it slows down, they open it again. This keeps the speed steady. The open belt sends that rotation to the far loom, and the reduction gear makes it 4 times slower and 4 times stronger. Finally, the heart cam changes the rotation into back-and-forth motion at a steady speed and guides the thread evenly. This way of checking the result and adjusting by itself is called feedback."},
    "93": {"title":"Evenly Turning Watermill","story":"To make fine flour, the millstone must turn fast and evenly. But the waterwheel is slow, and the current keeps changing.","goal":"Use the power of the river to turn the vertical-shaft millstone 4 times faster, evenly without jerking.","hint":"After you change the flow into rotation, three jobs are left. Stand the shaft up, make it faster, and make it even.","explain":"The waterwheel changes the river water into slow, strong rotation. The bevel gear bends the horizontal shaft to vertical, and the speed-up gear makes the rotation 4 times faster. But the force drops to 1/4. The heavy flywheel has big inertia. Once it spins, it wants to keep spinning. So even when the current gets strong and weak, the millstone turns evenly. The three parts after the rotation comes in give the same result even if you change their order."},
    "94": {"title":"Hard Metal Shaper","story":"The shaper that used to cut soft metal must now cut very hard metal. If you do not lower the speed more, the blade will break.","goal":"Change the motor to 8 times slower and 8 times stronger to cut slowly, and make the return stroke fast.","hint":"4 times is not enough. Multiply by 2 more, and you get 8 times. At the end, you need back-and-forth motion with different speeds going out and coming back.","explain":"The stepped pulley runs the belt from the small wheel to the big wheel, making it 2 times slower and 2 times stronger. The reduction gear multiplies this by 4, for 8 times in all. The quick-return crank moves slowly when the blade cuts forward, and fast when it returns without cutting anything. This saves time. If you move the belt to a different step, you can change the speed to match the material."},
    "95": {"title":"Hand-Cranked Fire Pump","story":"You must fill the water tank fast to put out the fire, but there is no electricity! It is hard to turn the handle even 1 turn per second.","goal":"Change the hand crank into a very fast rotation to fill the water tank quickly, and keep the water from flowing back.","hint":"4 times is not enough. If you do the same thing one more time, how many times will it be? You must also stop the water from coming back after it is lifted.","explain":"Connect two speed-up gears and it becomes 4 × 4 = 16 times faster. The direction flips twice, so it is the same as at the start. The centrifugal pump pushes water outward when the blade wheel spins fast. If you turn it slowly, no water comes out. The check valve stops the lifted water from going back into the pump when your hand stops. Also remember: when the speed becomes 16 times, the force drops to 1/16."},
    "96": {"title":"Weight-Driven Rotating Stage","story":"You are making a merry-go-round toy that turns without electricity. You can only use the force of a heavy weight slowly going down.","goal":"Use the force of the falling weight to turn the vertical-shaft stage clockwise, 4 times faster and evenly.","hint":"The weight moves in only one direction. It does not go back and forth. Change the straight line into rotation, then make it faster, make it even, and stand the shaft up.","explain":"When the weight pulls the rope, the rack moves straight and turns the pinion. The straight-line motion becomes rotation. The speed-up gear makes the rotation 4 times faster and flips the direction. The flywheel makes the rotation even with its heavy inertia, and the bevel gear bends the horizontal shaft to vertical to spin the stage. The potential energy of the weight that was up high becomes the motion energy of the stage."},
    "97": {"title":"Large Steam Hammer","story":"This huge hammer will shape train wheels by striking them. It is so heavy that the piston's force alone cannot move it at all.","goal":"Make the force of the steam piston 3 times bigger to keep the large hammer moving up and down.","hint":"A rope can only pull. It cannot push. Try growing the force of the back-and-forth rod with a part that has a fulcrum.","explain":"When the slide valve sends the steam made by the boiler to each side in turn, the piston of the cylinder moves back and forth with force 4. With the lever, when you push the side far from the fulcrum, the near side moves with a force 3 times stronger. So the force becomes 4 × 3 = 12. But the moving distance shrinks to 1/3. A block and tackle also grows force, but it is a device that pulls with a rope. So you cannot use it for back-and-forth push-and-pull motion."},
    "98": {"title":"Windmill Chain Pump","story":"Water has pooled in a village lower than the sea. Even when the wind weakens, the pumped-up water must not flow back.","goal":"Change the windmill's rotation to slow and strong to lift lots of water up to the tank, and keep the water from flowing back.","hint":"Each way of lifting water needs a different kind of motion. Choose one that works even when it turns slowly, and block the way back.","explain":"The bevel gear stands up the windmill's horizontal shaft and sends the rotation down below the tower. The reduction gear makes it 4 times slower and 4 times stronger, so it can beat the weight of lots of water. In the chain pump, plates on the chain trap the water in the pipe and lift it up. So the water rises even when it turns slowly. The check valve blocks the water from flowing backward one more time when the wind stops."},
    "99": {"title":"Safe Freight Elevator","story":"The motor keeps turning on the other side of the building. The elevator must stop at each floor. After it stops, it must never fall.","goal":"Lift the elevator with the far motor. Stop it when you want, and keep it from falling from where it stopped.","hint":"You need one of each: sending far, connect and cut, making it strong while it does not turn backward, and winding the rope. Also check which way the rope winds.","explain":"The open belt sends the rotation of the far motor in the same direction. When you release the friction clutch, the elevator stops even though the motor keeps turning. The worm and worm wheel make the rotation 16 times slower and 16 times stronger. The elevator's weight cannot turn it backward, so it does not fall even when you release the clutch. That is why a real elevator must put the clutch before the worm wheel to be safe. Finally, the drum winds the rope and pulls the elevator up."},
    "100": {"title":"Steam Factory Complete","story":"Finally, the last task! Move the whole factory with one fire and load the boxes onto the cart.","goal":"Use the power of steam to move the conveyor slowly, strongly, and to the right.","hint":"The order is steam → back-and-forth → rotation → slow and strong rotation. Also look closely: the last belt is crossed in a figure 8.","explain":"The boiler makes steam from heat, and the safety valve keeps the pressure safe. When the slide valve sends the steam to each side in turn, the piston moves back and forth, and the crank and flywheel change it into smooth rotation. The reduction gear makes it 4 times slower and 4 times stronger and flips the direction, and the crossed belt flips the direction back, so the conveyor moves to the right. The heat energy has passed through many parts and become the work of carrying boxes. Congratulations, master of the machine workshop!"}
  };
  d.parts = {
    "spur_pair": {"name":"2 spur gears","desc":"Two identical gears mesh and turn. The speed stays the same, and the direction reverses."},
    "idler_train": {"name":"Idler gear","desc":"Three gears mesh in a row. The direction changes twice, so it turns the same way as at the start."},
    "gear_reduce": {"name":"Reduction gear","desc":"A small gear turns a big gear. It becomes 4 times slower, but the force becomes 4 times stronger, and the direction reverses."},
    "gear_increase": {"name":"Speed-up gear","desc":"A big gear turns a small gear. It becomes 4 times faster, but the force becomes 4 times weaker, and the direction reverses."},
    "internal_gear": {"name":"Internal gear","desc":"A small gear meshes with the teeth inside a big ring. They turn in the same direction, 2 times slower and 2 times stronger."},
    "planetary": {"name":"Planetary gear","desc":"Turn the sun gear in the middle, and three planet gears go around it, pulling the arm along. It becomes 4 times slower and 4 times stronger. The arm's rotation comes out at the teal wheel."},
    "bevel": {"name":"Bevel gear","desc":"Two cone-shaped gears mesh at a right angle and bend the turning shaft by 90°. The speed stays the same."},
    "worm": {"name":"Worm and worm wheel","desc":"When the screw-shaped worm turns one full turn, the worm wheel moves by just one tooth. It becomes 16 times slower and 16 times stronger, the shaft bends by 90°, and it will not turn backwards."},
    "rack_pinion": {"name":"Rack and pinion","desc":"When the round gear (pinion) turns, the straight toothed bar (rack) is pushed along. It changes rotation into straight-line motion (or the other way)."},
    "intermittent_gear": {"name":"One-tooth intermittent gear","desc":"Each time the one-tooth wheel makes a full turn, it turns the wheel next to it by just one step. It repeats turning and stopping, and the direction is opposite."},
    "belt_open": {"name":"Open belt","desc":"A belt loops around two wheels that are far apart. They turn in the same direction at the same speed."},
    "belt_cross": {"name":"Crossed belt","desc":"The belt is twisted like a figure 8. It turns wheels that are far apart in opposite directions."},
    "step_pulley": {"name":"Stepped pulley","desc":"A stepped pulley is a pulley wheel with steps of different sizes. Put the belt from the small one to the big one: it turns 2 times slower and 2 times stronger, in the same direction."},
    "chain_drive": {"name":"Chain and sprocket","desc":"The sprocket teeth catch the chain links. It does not slip even with strong force, and it turns wheels far away in the same direction."},
    "friction_wheel": {"name":"Friction wheel","desc":"Two wheels touch with no teeth and turn by friction. The direction is opposite. If the force is bigger than 2, they slip."},
    "universal_joint": {"name":"Universal joint","desc":"A cross-shaped joint. It passes rotation right along even when the two shafts are tilted."},
    "clutch": {"name":"Friction clutch","desc":"Press the two facing discs together and they turn as one. Pull them apart and they just slip. You can turn the machine on and off without turning off the motor."},
    "flywheel": {"name":"Flywheel","desc":"A big, heavy wheel. Once it spins, it wants to keep spinning, so it makes jerky rotation smooth."},
    "fixed_pulley": {"name":"Fixed pulley","desc":"A rope runs over a wheel that is fixed in place. The force stays the same, and only the direction of the pull is reversed."},
    "movable_pulley": {"name":"Movable pulley","desc":"The wheel moves with the load. Two strands of rope share the pull, so the force is 2 times as strong, and the load moves at half the rope's speed."},
    "block_tackle": {"name":"Block and tackle","desc":"It combines several fixed pulleys and movable pulleys. Four strands of rope pull together, so the force is 4 times as strong! But it is 4 times slower, and the direction is reversed."},
    "winch_drum": {"name":"Drum and rope","desc":"A round drum spins and winds up the rope. It changes rotation into a straight-line pulling motion."},
    "crank_slider": {"name":"Crank and connecting rod","desc":"A pin on the spinning disk pushes and pulls the connecting rod. It changes rotation into back-and-forth motion."},
    "crank_flywheel": {"name":"Crank and flywheel","desc":"A rod moving back and forth pushes the crank and spins the heavy wheel. The wheel's inertia carries it past the dead point, so it keeps turning smoothly."},
    "cam_snail": {"name":"Drop cam","desc":"It is a snail-shaped cam. It slowly pushes a rod up, then suddenly drops it at the ledge. It changes rotation into back-and-forth motion."},
    "cam_heart": {"name":"Heart cam","desc":"It is a heart-shaped cam. It makes the rod move back and forth at the same speed from start to end. It changes rotation into back-and-forth motion."},
    "eccentric": {"name":"Eccentric","desc":"A disk with its shaft slightly off center. When it turns, the rod moves back and forth a very short distance."},
    "scotch_yoke": {"name":"Scotch yoke","desc":"A turning pin slides inside a vertical slot and pushes the frame. The frame moves smoothly back and forth, without jerking."},
    "quick_return": {"name":"Quick-return crank","desc":"The crank pin rides along a slot in a swinging arm. It moves slowly going forward and 2 times faster coming back."},
    "ratchet": {"name":"Ratchet and pawl","desc":"The pawl clicks as it catches on the slanted teeth. It turns only clockwise, so it does not spin backward even when you let go."},
    "screw_nut": {"name":"Screw and nut","desc":"When the screw turns one full turn, the nut moves forward only one thread space. It is 16 times slower, but 16 times stronger, and it does not come loose even if you let go."},
    "piston_pump": {"name":"Piston pump","desc":"The piston moves back and forth and pushes water out. When it pushes, the water goes out. But if there is no valve on the outlet side, the water comes back in when you pull."},
    "check_valve": {"name":"Check valve","desc":"It is a door that opens only when water moves forward. If the water tries to come back, it pushes the door shut and stops it."},
    "archimedes_screw": {"name":"Archimedes screw","desc":"When you turn the screw inside a slanted tube, the water caught in the screw spaces goes up one space at a time. You can lift water even when you turn it slowly."},
    "chain_pump": {"name":"Chain pump","desc":"A chain with round plates attached passes through a tube and pulls up the water trapped between the plates. If you keep turning the wheel slowly, the water keeps coming up."},
    "centrifugal_pump": {"name":"Centrifugal pump","desc":"When the blade wheel spins fast, water (air) gets pushed outward and sprays into the pipe. The speed must be 8 or higher for it to come out with force."},
    "water_wheel": {"name":"Waterwheel","desc":"When water fills the spaces of the wheel, the weight of the water turns the wheel. It changes flowing water into slow but strong rotation (speed 1, force 6)."},
    "hydraulic_press": {"name":"Hydraulic press","desc":"When you press the small piston, the water pressure pushes the big piston, which is 20 times wider. It becomes 20 times stronger, but the distance it moves becomes 1/20."},
    "bellows": {"name":"Bellows","desc":"When you open the folded bag, air comes in. When you press it, air blows out hard through the narrow opening."},
    "boiler": {"name":"Boiler","desc":"The heat of the fire boils the water in the tank to make steam. Trapped steam pushes hard to get out."},
    "safety_valve": {"name":"Safety valve","desc":"When the steam pressure gets too high, it pushes up the weight and opens by itself to let out the extra steam. It keeps the boiler from exploding."},
    "slide_valve": {"name":"Slide valve","desc":"The valve inside the box slides left and right and opens the steam paths in turns. It lets steam into both sides of the piston one after the other, so the piston moves back and forth."},
    "steam_cylinder": {"name":"Cylinder and piston","desc":"Steam pushes the piston and moves the rod. Steam must come in from both sides in turn so it can keep moving back and forth."},
    "governor": {"name":"Centrifugal governor","desc":"The faster it spins, the more the balls spread outward and rise. Then the valve gets narrower and things slow down. When they slow down, it opens again. This keeps the speed steady."},
    "lever": {"name":"Lever","desc":"When you push the end far from the pivot, the end near the pivot moves the opposite way. It moves 3 times less, but the force becomes 3 times stronger."},
    "bell_crank": {"name":"Bell crank","desc":"A lever bent like an L. It turns a sideways push or pull into an up-and-down motion (or the other way) at 90°."},
    "toggle_joint": {"name":"Toggle joint","desc":"It pushes as two arms bent like a knee straighten out. The motion becomes 10 times smaller, but the force becomes 10 times stronger."}
  };
  d.sources = {
    "hand_crank": {"name":"Hand crank"},
    "motor": {"name":"Motor"},
    "hand_pull": {"name":"Hand pull"},
    "foot_treadle": {"name":"Foot pedal"},
    "weight": {"name":"Heavy weight"},
    "river": {"name":"River water"},
    "fire": {"name":"Fire"},
    "steam_supply": {"name":"Steam tank"},
    "windmill": {"name":"Windmill"}
  };
  d.loads = {
    "fan": {"name":"Vent fan","looks":{"desk":"Desk fan","vent":"Vent fan"}},
    "bucket_well": {"name":"Well bucket"},
    "crane_hook": {"name":"Crane","looks":{"piano":"Crane","stone":"Crane"}},
    "sliding_gate": {"name":"Sliding school gate"},
    "stamp_hammer": {"name":"Stamping hammer","looks":{"mortar":"Pounder (mortar and pestle)","tteok":"Rice cake pounder","forge":"Steam hammer","wheel":"Steam hammer"}},
    "saw": {"name":"Log saw","looks":{"board":"Coping saw"}},
    "drill": {"name":"Drill machine","looks":{"steel":"Drill machine"}},
    "grindstone": {"name":"Grindstone"},
    "conveyor": {"name":"Conveyor"},
    "turntable": {"name":"Turntable","looks":{"carousel":"Rotating stage","pottery":"Display stand","cake":"Cake turntable","choco":"Workbench","paint":"Workbench","dolls":"Workbench","wheel":"Spinning plate"}},
    "lathe": {"name":"Lathe"},
    "mill_stone": {"name":"Millstone and pounder"},
    "shaper": {"name":"Shaper"},
    "sieve": {"name":"Sieve"},
    "loom": {"name":"Loom"},
    "press_plate": {"name":"Compression press","looks":{"can":"Compression press","steel":"Compression press"}},
    "punch": {"name":"Punch machine","looks":{"leather":"Punch machine"}},
    "shears": {"name":"Sheet metal shears"},
    "vise": {"name":"Vise"},
    "water_tank": {"name":"Water tank","looks":{"roof":"Rooftop water tank"}},
    "fountain": {"name":"Fountain"},
    "forge_fire": {"name":"Blacksmith forge"},
    "whistle": {"name":"Steam whistle"},
    "bell": {"name":"Bell"},
    "elevator": {"name":"Elevator","looks":{"mine":"Mine elevator","cargo":"Cargo elevator"}},
    "jack_car": {"name":"Car jack"},
    "train_wheel": {"name":"Steam locomotive"},
    "paddle_boat": {"name":"Paddle boat"}
  };
})(window.G507.i18n.data);
;
/* ── js/sound.js ── */
/* 기계공방 507 — 소리. 소리 파일 없이 Web Audio 로 모두 그때그때 만든다. 2D 게임과 3D 샘플이 같은 파일을 쓴다.
 *   효과음·기계 소리 → fx ┐
 *   배경음악 → music ─────┴→ 압축기(리미터) → volume → 스피커     (볼륨은 리미터 뒤라 여러 소리가 겹쳐도 깨지지 않는다)
 * 언제 낼지는 G507.onEvent 로 듣고 정한다(settings.js 의 이벤트 목록). 소리를 쓸 수 없는 기기에서는 조용히 넘어간다.
 * 배경음악은 이 게임을 위해 새로 쓴 32마디(G장조) 곡이다. */
window.G507 = window.G507 || {};
(function (G507) {
  'use strict';
  if (typeof document === 'undefined') return;
  var settings = G507.settings, MUSIC = 0.2, FXGAIN = 0.5;

  /* ───── 음이름 → 주파수 ───── */
  var SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function hz(name) {
    var m = /^([A-G])(#?)(\d)$/.exec(name);
    return 440 * Math.pow(2, (SEMI[m[1]] + (m[2] ? 1 : 0) - 9) / 12 + (+m[3] - 4));
  }

  /* ───── 악보: 한 마디 = 8분음표 8칸. '-' 는 앞 음을 이어 감, '.' 는 쉼 ───── */
  var A1 = ['B4 - D5 G5 - F#5 D5 -', 'E5 - B4 . G4 - B4 -', 'C5 E5 - D5 C5 - A4 -', 'D5 - - . A4 D5 F#5 -'];
  var MELODY = [].concat(
    A1, ['G5 - D5 B4 - D5 G5 -', 'F#5 - D5 . B4 - D5 -', 'E5 D5 C5 - D5 C5 A4 -', 'B4 - G4 - - - . .'],
    A1.slice(0, 3), ['F#5 - E5 D5 - - A4 -', 'G5 - E5 . B4 - E5 -', 'E5 - C5 G4 - C5 E5 -', 'D5 C5 A4 - F#4 A4 C5 -', 'B4 - D5 - G5 - . .'],
    ['E5 - - G5 - E5 C5 -', 'D5 - - B4 - - . .', 'C5 - - E5 - C5 A4 -', 'B4 - - G4 - - . .', 'G4 C5 E5 - G5 - E5 -', 'F#5 - D5 - B4 - - .', 'C5 B4 A4 - C5 - E5 -', 'D5 - F#5 - A5 - - .'],
    A1, ['G5 - E5 - C5 - E5 -', 'D5 - B4 - G4 - B4 -', 'C5 - A4 - D5 - F#4 -', 'G4 - - - . . . .']
  ).map(function (bar) { return bar.split(' '); });
  /* 마디마다 앞 절반 / 뒤 절반의 화음 */
  var CHORDS = ('G G|Em Em|C C|D D|G G|Bm Bm|C D|G G|' + 'G G|Em Em|C C|D D|Em Em|C C|Am D|G G|' +
    'C C|G G|Am Am|Em Em|C C|Bm Bm|Am Am|D D|' + 'G G|Em Em|C C|D D|Em C|G G|Am D|G G').split('|').map(function (b) { return b.split(' '); });
  var TONES = { G: ['G2', 'D3', 'B3', 'D4'], Em: ['E2', 'B2', 'G3', 'B3'], C: ['C3', 'G2', 'E3', 'G3'], D: ['D3', 'A2', 'F#3', 'A3'], Bm: ['B2', 'F#2', 'D3', 'F#3'], Am: ['A2', 'E2', 'C4', 'E4'] };
  var STEP = 60 / 92 / 2, STEPS = MELODY.length * 8;

  /* ───── 악기 한 벌. ctx 는 실제 출력이든 OfflineAudioContext(점검용)든 상관없다 ───── */
  function createRig(ctx) {
    var volume = ctx.createGain(), comp = ctx.createDynamicsCompressor(), fx = ctx.createGain(), music = ctx.createGain();
    comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 14; comp.attack.value = 0.002; comp.release.value = 0.18;
    fx.connect(comp); music.connect(comp); comp.connect(volume); volume.connect(ctx.destination);
    fx.gain.value = FXGAIN; music.gain.value = MUSIC;

    var noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = noise.getChannelData(0);
    for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    function env(t, peak, attack, decay, out) {
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
      g.connect(out); return g;
    }
    // 음 하나: type 파형, f0 → f1 로 미끄러짐
    function tone(out, t, type, f0, f1, peak, attack, decay) {
      var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
      o.connect(env(t, peak, attack, decay, out)); o.start(t); o.stop(t + attack + decay + 0.03);
    }
    function hiss(out, t, kind, freq, peak, decay) {
      var s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; b.type = kind; b.frequency.value = freq;
      s.connect(b); b.connect(env(t, peak, 0.003, decay, out)); s.start(t, (t * 7.3) % 0.7); s.stop(t + decay + 0.04);
    }
    function bell(out, t, f, peak, decay) { // 오르골 소리
      tone(out, t, 'sine', f, f, peak, 0.004, decay);
      tone(out, t, 'sine', f * 2, f * 2, peak * 0.25, 0.003, decay * 0.5);
      tone(out, t, 'sine', f * 4.02, f * 4.02, peak * 0.1, 0.002, decay * 0.16);
    }

    var FX = {
      tap: function (t) { tone(fx, t, 'sine', 900, 700, 0.16, 0.003, 0.05); },
      pick: function (t) { tone(fx, t, 'triangle', 620, 930, 0.3, 0.004, 0.09); hiss(fx, t, 'bandpass', 2600, 0.1, 0.03); },
      place: function (t) { tone(fx, t, 'sine', 210, 110, 0.65, 0.003, 0.14); hiss(fx, t, 'bandpass', 1500, 0.35, 0.05); tone(fx, t + 0.05, 'triangle', 1180, 1180, 0.16, 0.003, 0.16); },
      remove: function (t) { tone(fx, t, 'triangle', 560, 270, 0.3, 0.004, 0.14); hiss(fx, t, 'bandpass', 1100, 0.14, 0.05); },
      hint: function (t) { bell(fx, t, hz('E5'), 0.24, 0.3); bell(fx, t + 0.11, hz('A5'), 0.24, 0.4); },
      warn: function (t) { tone(fx, t, 'triangle', 392, 392, 0.24, 0.006, 0.1); tone(fx, t + 0.15, 'triangle', 392, 392, 0.24, 0.006, 0.12); },
      run: function (t) { hiss(fx, t, 'lowpass', 900, 0.5, 0.07); tone(fx, t, 'sine', 170, 90, 0.5, 0.003, 0.1); tone(fx, t + 0.07, 'triangle', 130, 340, 0.24, 0.05, 0.3); },
      success: function (t) {
        ['G4', 'B4', 'D5', 'G5'].forEach(function (k, j) { bell(fx, t + j * 0.1, hz(k), 0.4, 0.55); });
        ['B4', 'D5', 'G5', 'B5'].forEach(function (k) { bell(fx, t + 0.46, hz(k), 0.26, 1.1); });
      },
      fail: function (t) { // 놀라지 않게 둥글고 낮은 두 음
        tone(fx, t, 'triangle', hz('D#4'), hz('D#4'), 0.42, 0.012, 0.22); tone(fx, t + 0.24, 'triangle', hz('A3'), hz('G#3'), 0.46, 0.012, 0.42);
        tone(fx, t + 0.24, 'sine', hz('A2'), hz('G#2'), 0.34, 0.012, 0.42);
      },
      stars: function (t, n) {
        ['D5', 'G5', 'B5'].slice(0, n).forEach(function (k, j) { bell(fx, t + j * 0.24, hz(k), 0.42, 0.7); hiss(fx, t + j * 0.24, 'highpass', 6000, 0.05, 0.12); });
      },
      title: function (t) {
        [['G4', 0], ['G4', 0.14], ['C5', 0.28], ['E5', 0.52], ['D5', 0.76]].forEach(function (k) { tone(fx, t + k[1], 'triangle', hz(k[0]), hz(k[0]), 0.38, 0.01, 0.26); bell(fx, t + k[1], hz(k[0]) * 2, 0.12, 0.3); });
        ['G4', 'B4', 'D5', 'G5'].forEach(function (k) { tone(fx, t + 1, 'triangle', hz(k), hz(k), 0.22, 0.02, 1.2); bell(fx, t + 1, hz(k) * 2, 0.08, 1.1); });
      }
    };

    // 기계 도는 소리: 1초짜리 무늬(낮은 울림 + 톱니 똑딱 8번)를 끊김 없이 되풀이한다. 정수 Hz 라 이음매가 맞는다
    var motorBuf = null;
    function motorPattern() {
      var R = ctx.sampleRate, b = ctx.createBuffer(1, R, R), d = b.getChannelData(0), P2 = Math.PI * 2, k, j;
      for (k = 0; k < R; k++) { var s = k / R; d[k] = (0.3 * Math.sin(P2 * 84 * s) + 0.2 * Math.sin(P2 * 126 * s) + 0.14 * Math.sin(P2 * 210 * s)) * (0.85 + 0.15 * Math.sin(P2 * 4 * s)); }
      for (j = 0; j < 8; j++) {
        var at = Math.floor(R * j / 8), amp = j % 2 ? 0.16 : 0.26, f = j % 2 ? 760 : 620;
        for (k = 0; k < R * 0.1; k++) { var u = k / R; d[at + k] += amp * Math.min(1, u * 1000) * Math.exp(-u * 90) * Math.sin(P2 * f * u); }
      }
      return b;
    }
    function motor(t) {
      motorBuf = motorBuf || motorPattern();
      var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = motorBuf; s.loop = true;
      s.playbackRate.setValueAtTime(0.5, t); s.playbackRate.setTargetAtTime(1, t, 0.25);
      g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(0.26, t, 0.12);
      s.connect(g); g.connect(fx); s.start(t);
      return {
        soften: function (at) { g.gain.setTargetAtTime(0.12, at, 0.5); }, // 결과가 나온 뒤에는 설명을 읽기 좋게 작게
        stop: function (at) { g.gain.setTargetAtTime(0, at, 0.09); s.playbackRate.setTargetAtTime(0.4, at, 0.2); s.stop(at + 0.9); }
      };
    }

    // 배경음악의 k 번째 8분음표
    function musicStep(k, t) {
      var bar = Math.floor(k / 8), at = k % 8, line = MELODY[bar], n = line[at], ch = TONES[CHORDS[bar][at < 4 ? 0 : 1]];
      if (n !== '-' && n !== '.') {
        var len = 1; while (at + len < 8 && line[at + len] === '-') len++;
        bell(music, t, hz(n), at === 0 ? 0.46 : 0.38, 0.45 + len * 0.22);
      }
      if (at === 0 || at === 4) { var f = hz(ch[at ? 1 : 0]); tone(music, t, 'triangle', f, f, 0.42, 0.012, 0.55); tone(music, t, 'sine', f * 2, f * 2, 0.1, 0.01, 0.3); }
      if (at % 2 === 1) { var c = hz(ch[at % 4 === 1 ? 2 : 3]) * 2; tone(music, t, 'sine', c, c, 0.1, 0.004, 0.24); hiss(music, t, 'highpass', 7000, 0.025, 0.03); }
      if (at === 2 || at === 6) tone(music, t, 'sine', 420, 300, 0.12, 0.002, 0.05); // 나무 망치 톡
    }

    return { volume: volume, fx: fx, music: music, FX: FX, motor: motor, musicStep: musicStep, STEP: STEP, STEPS: STEPS };
  }

  /* ───── 실제 출력 ───── */
  var ctx = null, rig = null, dead = false, timer = 0, step = 0, nextAt = 0, motorOn = null, lastFx = 0, log = [];
  function level(s) { return s.muted ? 0 : 0.8 * Math.pow(s.volume / 100, 1.5); }
  function glide(p, v, tau) { p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(v, ctx.currentTime, tau || 0.05); }
  function silent(s) { return s.muted || s.volume === 0 || (!s.music && !s.sfx); }

  // 브라우저는 누르기 전에는 소리를 막는다. 첫 누름에서 만들고, 멈춰 있으면 다시 깨운다
  function wake() {
    var s = settings.get();
    if (dead || document.hidden || silent(s)) return;
    if (!ctx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { dead = true; return; }
        ctx = new AC(); rig = createRig(ctx); rig.volume.gain.value = level(s); sync();
      } catch (e) { dead = true; ctx = null; console.warn('소리를 쓸 수 없어요.', e); return; }
    }
    if (ctx.state !== 'running') resume();
  }
  function resume() { try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); return p; } catch (e) { return null; } }
  function sync() {
    if (!ctx) return;
    var s = settings.get();
    glide(rig.volume.gain, level(s)); glide(rig.fx.gain, s.sfx ? FXGAIN : 0); glide(rig.music.gain, s.music ? MUSIC : 0, 0.25);
    var want = s.music && !s.muted && s.volume > 0;
    if (want && !timer) { nextAt = ctx.currentTime + 0.15; timer = setInterval(schedule, 120); schedule(); }
    else if (!want && timer) { clearInterval(timer); timer = 0; }
  }
  // 앞으로 0.6초 안에 울릴 음만 미리 걸어 둔다. 끝까지 가면 박자를 이어서 처음으로 돌아간다
  function schedule() {
    if (ctx.state !== 'running') return;
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
    while (nextAt < ctx.currentTime + 0.6) { rig.musicStep(step, nextAt); step = (step + 1) % STEPS; nextAt += STEP; }
  }
  function duck(sec) { // 정답·오답 소리가 잘 들리게 음악을 잠깐 줄인다
    if (!settings.get().music) return;
    glide(rig.music.gain, MUSIC * 0.3, 0.04); rig.music.gain.setTargetAtTime(MUSIC, ctx.currentTime + sec, 0.4);
  }

  function play(name, arg, delay) {
    lastFx = performance.now();
    var t0 = lastFx, entry = { name: name, at: Math.round(t0), played: false }; log.push(entry); if (log.length > 200) log.shift();
    var s = settings.get();
    if (!s.sfx || silent(s)) return;
    wake(); if (!ctx) return;
    function go() {
      try {
        if (name === 'success' || name === 'fail' || name === 'stars') duck(1.2); else if (name === 'title') duck(3);
        rig.FX[name](ctx.currentTime + 0.01 + (delay || 0), arg); entry.played = true;
      } catch (e) { console.warn(e); }
    }
    if (ctx.state === 'running') go();
    else { var p = resume(); if (p && p.then) p.then(function () { if (performance.now() - t0 < 400) go(); }, function () {}); } // 늦게 깨어나면 밀린 소리는 내지 않는다
  }
  function motorStart() { motorStop(); if (!ctx) return; try { motorOn = rig.motor(ctx.currentTime + 0.12); } catch (e) { console.warn(e); } }
  function motorStop() { if (!motorOn) return; try { motorOn.stop(ctx.currentTime); } catch (e) { console.warn(e); } motorOn = null; }

  G507.onEvent(function (type, d) {
    if (type === 'run') { play('run'); motorStart(); }
    else if (type === 'stop') motorStop();
    else if (type === 'success') { play('success'); if (motorOn) motorOn.soften(ctx.currentTime); }
    else if (type === 'fail') { play('fail'); if (d.stuck) motorStop(); else if (motorOn) motorOn.soften(ctx.currentTime); }
    else if (type === 'stars') play('stars', d.n);
    else if (type === 'title') play('title', null, 1.1);
    else if (type === 'reset') play('remove');
    else if (/^(pick|place|remove|hint|warn|tap)$/.test(type)) play(type);
  });

  ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'].forEach(function (k) { window.addEventListener(k, wake, { capture: true, passive: true }); });
  // 보통 단추: 그 누름으로 다른 효과음이 이미 났으면 겹쳐 내지 않는다
  var clickAt = 0;
  window.addEventListener('click', function () { clickAt = performance.now(); }, true);
  window.addEventListener('click', function (e) {
    if (lastFx >= clickAt || !e.target || !e.target.closest || !e.target.closest('button, a[href]')) return;
    play('tap');
  });
  window.addEventListener('g507-settings', function () { sync(); if (ctx) wake(); });
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) { try { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* 무시 */ } } else wake();
  });

  G507.sound = {
    play: play, createRig: createRig, log: log,
    state: function () {
      return { ctx: ctx ? ctx.state : dead ? 'unavailable' : 'none', music: !!timer, motor: !!motorOn, step: step,
        gains: rig ? { volume: rig.volume.gain.value, fx: rig.fx.gain.value, music: rig.music.gain.value } : null };
    }
  };
})(window.G507);
;
/* ── js/options.js ── */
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
;
/* ── js/engine.js ── */
/* 기계공방 507 — 조합형(체인) 퍼즐 엔진 v2
 * 명세: docs/game507/engine-spec.md · 부품/부하/레벨 만드는 법(예제 포함): docs/game507/part-authoring.md
 *
 * [구조]  동력원(source) → 칸(부품 1개씩) → 부하(load).  정답 표가 아니라 G507.simulate() 결과로 판정한다.
 *   G507.registerPart(def) / registerSource(def) / registerLoad(def)
 *   G507.simulate(level, assignment) → { ok, signals, failAt, fail, show }   (DOM 을 쓰지 않는다)
 *     signals[0] = 동력원 신호, signals[i+1] = i번째 칸을 지난 신호.  failAt: 0..칸 수-1 = 그 칸, 칸 수 = 부하
 *   G507.engine.mount(el, level, { onResult }) / unmount()
 *
 * [좌표]  화면 좌표(y가 아래). 회전각은 라디안, + 가 시계 방향. 칸은 200×200, 동력원 160×200, 부하 340×300(바닥 y=300).
 *   운동은 '신호(종류·빠르기·힘)' 와 별도로 '위치 값' 으로 칸에서 칸으로 전해진다.
 *     rot/interm/osc: 회전각(rad) · lin: 움직인 거리(px, +면 오른쪽/위) · recip: 가운데에서 벗어난 거리(px) · flow/steam/heat: 흘러간 거리(px)
 *   def.motion(x, ctx) → 나가는 위치 값(숫자 또는 { x, phase }). 생략하면 같은 계열끼리는 신호의 속도비·방향대로 계산한다.
 *     ctx = { in, out (신호), phase (앞 단계의 위상, rad), dt (속도 1 인 축이 이번에 돈 각, rad), mem (한 번의 작동 동안 유지되는 빈 객체) }
 *
 * [draw(cell)]  cell = { g, kit, W, H, inSig, outSig, need, level, uid, ropeIn }.  g 는 이미 칸의 왼쪽 위로 옮겨진 <g>.
 *   반환: { update(t, inSig, outSig, state) }  — 매 프레임 호출. 작동 전에도 t=0 으로 1회 이상 호출된다.
 *   state = { in, out, phase, outPhase, dt, mem, p, lo, hi, mode:'idle'|'run', ok, show, broken }
 *     in/out: 위 위치 값 · p: 부하 진행도(lin 부하 0→1) · lo/hi: in 의 최소·최대(왕복) · show: 이 칸에서 실패했을 때의 종류
 *
 * [ports]  def.ports = { in: {x,y}, out: {x,y} } 또는 function (inSig, need) {...}.  옆 칸과 잇는 축·막대·관은 엔진이 그린다.
 * [세로축]  axis 'v' 인 회전을 받는 칸은 엔진이 '위에서 본 모습' 카드로 그린다. def.axisAware:true 면 부품이 inSig.axis 를 보고 직접 그린다.
 *   기본 in (40,100), out (160,100). behind:true → 연결 벨트를 부품 뒤에 그림. link:'rope' → 막대 대신 줄. */
window.G507 = window.G507 || {};
(function (G507) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', PI = Math.PI, TAU = PI * 2, uid = 0;
  var C = { ink: '#22384d', brass: '#f2bd4e', brassD: '#d99a2b', steel: '#c3d0db', steelD: '#93a7b8', wood: '#c98d54', woodD: '#a9713f',
    red: '#e2604a', redL: '#f0907e', teal: '#46ab9f', tealL: '#8fd3ca', tealD: '#2f8379', paper: '#fffdf7', rope: '#a9713f', green: '#2e9e5b', bad: '#d23f31',
    water: '#5fb0e0', waterL: '#bfe3f7', stone: '#b9b4aa', stoneD: '#8f8a80', skin: '#ffd9b3', hole: '#f3f8fb', belt: '#3b4652', fire: '#f08a2c', steam: '#e6edf2' };
  // 화면 글씨의 언어(js/i18n.js). i18n 이 없는 화면(3D 샘플·검사기)에서는 한국어 그대로다.
  function en() { return !!G507.i18n && G507.i18n.lang === 'en'; }
  function T(ko, vars) { return G507.i18n ? G507.i18n.t(ko, vars) : ko.replace(/\{(\w+)\}/g, function (m, k) { return vars && k in vars ? vars[k] : m; }); }
  var FLAT = 0.32; // 세로축 바퀴를 살짝 위에서 본 납작한 비율

  /* =====================================================================
   * 1. 신호와 시뮬레이션 (DOM 없음)
   * ===================================================================== */
  var KIND = { rot: '회전', recip: '왕복 직선 운동', lin: '한 방향 직선 운동', interm: '멈췄다 도는 회전', osc: '흔들리는 회전', flow: '물·공기의 흐름', steam: '증기', heat: '열', none: '멈춤' };
  var TRAIT = {
    held: { fail: '들어 올린 것을 붙잡아 주는 부품이 없어 도로 내려와요.', show: 'leak', bubble: '도로 내려와요!' },
    oneWay: { fail: '손을 놓으면 거꾸로 돌아가 버려요. 한 방향으로만 돌게 막아 주는 부품이 필요해요.', show: 'leak', bubble: '거꾸로 돌아가요!' },
    selfLock: { fail: '손을 놓으면 저절로 풀려 버려요. 스스로 잠기는 부품이 필요해요.', show: 'leak', bubble: '저절로 풀려요!' },
    noSlip: { fail: '힘을 받자 미끄러져 제대로 전달되지 않아요. 톱니나 고리로 꽉 물리는 부품이 필요해요.', show: 'slip' },
    smooth: { fail: '힘이 0이 되는 사점(죽은 점)에서 멈칫하거나 덜컥거려요. 움직임을 고르게 이어 주는 부품이 필요해요.', show: 'jam' },
    valved: { fail: '증기가 한쪽으로만 들어가 한 번 밀고 멈춰요. 증기를 번갈아 넣어 줄 부품이 필요해요.', show: 'idle' },
    safe: { fail: '증기 압력이 너무 높아질 때 빼내 줄 안전장치가 없어 위험해요.', show: 'leak', bubble: '압력이 위험해요!' },
    switchable: { fail: '모터를 켜 둔 채로 기계만 멈출 수가 없어요. 힘을 이었다 끊었다 하는 부품이 필요해요.', show: 'run' },
    steady: { fail: '빠르기가 들쭉날쭉해요. 빠르기를 일정하게 지켜 주는 부품이 필요해요.', show: 'run' },
    drop: { fail: '천천히 올렸다가 뚝 떨어뜨려야 하는데, 올라갈 때와 내려올 때가 똑같아 쾅 내려치지 못해요.', show: 'run' },
    uniform: { fail: '움직이는 빠르기가 일정하지 않아 결과가 고르지 않아요.', show: 'run' },
    quickReturn: { fail: '돌아올 때도 천천히 움직여 시간이 낭비돼요. 빨리 되돌아오는 부품이 필요해요.', show: 'run' },
    short: { fail: '움직이는 폭이 너무 커요. 짧게 떨리는 왕복 운동이 필요해요.', show: 'run' }
  };
  // '붙잡기(held)' 실패는 무엇을 들고 있었는지에 맞춰 말한다
  var HELD_FAIL = {
    crane_hook: '손을 놓으면 매단 짐이 도로 내려와요. 들어 올린 채로 붙잡아 주는 부품이 필요해요.',
    water_tank: '밀어 올린 물이 도로 내려와요. 물이 거꾸로 흐르지 않게 붙잡아 주는 부품이 필요해요.',
    jack_car: '손을 놓으면 들어 올린 자동차가 도로 내려와요. 그 높이에서 붙잡아 주는 부품이 필요해요.',
    elevator: '모터가 멈추면 승강기가 도로 내려와요. 그 자리에 붙잡아 주는 부품이 필요해요.'
  };
  function copy(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
  // 신호 만들기: G507.sig(받은 신호, { speed: sig.speed / 4, traits: { smooth: true } }) — 적지 않은 값과 traits 는 이어받는다
  function sig(base, change) {
    var o = copy({ kind: 'none', dir: 1, speed: 1, force: 1, axis: 'h', traits: {} }, base);
    var n = copy(o, change || {});
    n.traits = copy(o.traits || {}, (change && change.traits) || {});
    for (var k in n.traits) if (!n.traits[k]) delete n.traits[k];
    return n;
  }
  // 받침에 따라 조사 고르기: josa('기어', '은', '는')
  function josa(w, a, b) {
    var i = w.length - 1, c = 0;
    while (i >= 0 && /[)\]\s]/.test(w[i])) i--;
    if (w[i + 1] === ')') { var q = w.lastIndexOf('('); if (q > 0) i = q - 1; }
    c = w.charCodeAt(i) - 0xAC00;
    var f = c >= 0 && c < 11172 ? c % 28 : 0;
    return w + (f && !(a === '으로' && f === 8) ? a : b);
  }
  function num(v) { // 학생이 읽기 쉬운 수: 0.25 → 1/4
    if (v === 0) return '0';
    if (v < 1) { var q = 1 / v; if (Math.abs(q - Math.round(q)) < 0.02) return '1/' + Math.round(q); }
    return String(Math.round(v * 10) / 10);
  }
  function times(r) { return String(r >= 9.95 ? Math.round(r) : Math.round(r * 10) / 10); }
  function arr(v) { return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]; }
  var ROTARY = { rot: 1, interm: 1, osc: 1 };
  function dirText(s, d) { return T(ROTARY[s.kind] ? (d > 0 ? '시계 방향' : '시계 반대 방향') : s.kind === 'lin' ? (d > 0 ? '앞(위)쪽' : '뒤(아래)쪽') : (d > 0 ? '위쪽' : '아래쪽')); }

  function needOf(level) {
    var L = G507.loads[level.load], n = copy((L && L.need) || {}, level.need || {});
    for (var k in n) if (n[k] === null || n[k] === undefined) delete n[k];
    return n;
  }
  // 부하 공통 검사기: 통과하면 null, 아니면 { fail, show }
  function checkNeed(s, need, name, loadId) {
    var it = josa(name, '은', '는'), kinds = arr(need.kind), k;
    if (kinds.length && kinds.indexOf(s.kind) < 0)
      return { fail: en() ? T('운동의 종류가 달라요. {name}은(는) {need}이(가) 있어야 움직이는데, {got}이(가) 들어왔어요.', { name: name, need: T(KIND[kinds[0]]), got: T(KIND[s.kind]) })
        : '운동의 종류가 달라요. ' + it + ' ' + josa(KIND[kinds[0]], '이', '가') + ' 있어야 움직이는데, ' + josa(KIND[s.kind], '이', '가') + ' 들어왔어요.', show: 'idle' };
    if (s.traits.bent) return { fail: T('축이 비스듬히 꺾여 있어 회전이 {name}까지 이어지지 않아요. 꺾인 축도 이어 주는 부품이 필요해요.', { name: name }), show: 'jam' };
    if (need.axis && s.axis !== need.axis && !ROTARY[s.kind])
      return { fail: en() ? T('움직이는 방향이 달라요. {name}은(는) {need}로 움직여 줘야 하는데, {got}로 움직였어요. 방향을 90° 꺾어 줘야 해요.', { name: name, need: T(need.axis === 'v' ? '위아래' : '좌우'), got: T(s.axis === 'v' ? '위아래' : '좌우') })
        : '움직이는 방향이 달라요. ' + it + ' ' + (need.axis === 'v' ? '위아래' : '좌우') + '로 움직여 줘야 하는데, ' + (s.axis === 'v' ? '위아래' : '좌우') + '로 움직였어요. 방향을 90° 꺾어 줘야 해요.', show: 'idle' };
    if (need.axis && s.axis !== need.axis)
      return { fail: en() ? T('축의 방향이 달라요. {name}은(는) {need}이 필요한데, {got}이 왔어요. 축을 90° 꺾어 줘야 해요.', { name: name, need: T(need.axis === 'v' ? '세로로 선 축' : '가로로 누운 축'), got: T(s.axis === 'v' ? '세로로 선 축' : '가로로 누운 축') })
        : '축의 방향이 달라요. ' + it + ' ' + (need.axis === 'v' ? '세로로 선 축' : '가로로 누운 축') + '이 필요한데, ' + (s.axis === 'v' ? '세로로 선 축' : '가로로 누운 축') + '이 왔어요. 축을 90° 꺾어 줘야 해요.', show: 'idle' };
    if (need.dir && s.kind !== 'recip' && s.kind !== 'osc' && s.dir !== need.dir)
      return { fail: en() ? T(ROTARY[s.kind] ? '반대 방향이에요! {name}은(는) {want}으로 돌아야 하는데, {got}으로 돌았어요.' : '반대 방향이에요! {name}은(는) {want}으로 움직여야 하는데, {got}으로 움직였어요.', { name: name, want: dirText(s, need.dir), got: dirText(s, s.dir) })
        : '반대 방향이에요! ' + it + ' ' + dirText(s, need.dir) + '으로 ' + (ROTARY[s.kind] ? '돌아야' : '움직여야') + ' 하는데, ' + dirText(s, s.dir) + '으로 ' + (ROTARY[s.kind] ? '돌았어요.' : '움직였어요.'), show: 'reverse' };
    if (need.forceMin && s.force < need.forceMin * 0.999)
      return { fail: en() ? T('힘이 모자라요. {name}은(는) 힘이 {need} 이상 필요한데 {got}밖에 안 돼요. ({times}배 더 세야 해요)', { name: name, need: num(need.forceMin), got: num(s.force), times: times(need.forceMin / s.force) })
        : '힘이 모자라요. ' + it + ' 힘이 ' + num(need.forceMin) + ' 이상 필요한데 ' + num(s.force) + '밖에 안 돼요. (' + times(need.forceMin / s.force) + '배 더 세야 해요)', show: 'weak' };
    if (need.speedMax && s.speed > need.speedMax * 1.001)
      return { fail: en() ? T('너무 빨라요. 알맞은 빠르기는 {max} 이하인데 지금은 {got} 정도라서 {times}배나 빨라요.', { max: num(need.speedMax), got: num(s.speed), times: times(s.speed / need.speedMax) })
        : '너무 빨라요. 알맞은 빠르기는 ' + num(need.speedMax) + ' 이하인데 ' + '지금은 ' + num(s.speed) + ' 정도라서 ' + times(s.speed / need.speedMax) + '배나 빨라요.', show: 'fast' };
    if (need.speedMin && s.speed < need.speedMin * 0.999)
      return { fail: en() ? T('너무 느려요. 빠르기가 {min} 이상이어야 하는데 {got}뿐이라 {times}배 더 빨라야 해요.', { min: num(need.speedMin), got: num(s.speed), times: times(need.speedMin / s.speed) })
        : '너무 느려요. 빠르기가 ' + num(need.speedMin) + ' 이상이어야 하는데 ' + num(s.speed) + '뿐이라 ' + times(need.speedMin / s.speed) + '배 더 빨라야 해요.', show: 'slow' };
    var ts = arr(need.traits);
    for (k = 0; k < ts.length; k++) {
      if (s.traits[ts[k]] || (ts[k] === 'held' && s.traits.selfLock)) continue;
      return TRAIT[ts[k]] ? { fail: (ts[k] === 'held' && HELD_FAIL[loadId]) || TRAIT[ts[k]].fail, show: TRAIT[ts[k]].show, bubble: TRAIT[ts[k]].bubble } : { fail: en() ? T('{name}이(가) 제대로 일하는 데 필요한 성질이 하나 빠져 있어요.', { name: name }) : josa(name, '이', '가') + ' 제대로 일하는 데 필요한 성질이 하나 빠져 있어요.', show: 'run' };
    }
    return null;
  }

  // 부하의 이름: 레벨의 look(그림 변형)에 맞는 이름이 있으면 그것을 쓴다
  function loadName(level) { var L = G507.loads[level.load]; return (L.looks && L.looks[level.look]) || L.name; }
  function partAt(level, assignment, i) { var c = level.chain[i]; return c.part || (assignment && assignment[c.slot]) || null; }
  function simulate(level, assignment) {
    var src = G507.sources[level.source], load = G507.loads[level.load], signals = [], i, n = level.chain.length, s, r;
    if (!src) throw new Error('등록되지 않은 동력원: ' + level.source);
    if (!load) throw new Error('등록되지 않은 부하: ' + level.load);
    s = sig(src.signal, level.sourceSignal);
    arr(level.sourceTraits).forEach(function (t) { s.traits[t] = true; });
    signals.push(s);
    function bad(at, f) { return { ok: false, signals: signals, failAt: at, fail: f.fail, show: f.show || 'idle', bubble: f.bubble || '', mismatch: !!f.mismatch }; }
    for (i = 0; i < n; i++) {
      var id = partAt(level, assignment, i), P = id && G507.parts[id];
      if (!id) return bad(i, { fail: '빈칸이 있어 힘이 이어지지 않아요.', mismatch: true });
      if (!P) throw new Error('등록되지 않은 부품: ' + id);
      if (P.accepts.indexOf(s.kind) < 0) {
        return bad(i, { fail: en() ? T('‘{part}’에는 {need}이(가) 들어와야 하는데, {got}이(가) 들어왔어요.', { part: P.name, need: T(KIND[P.accepts[0]]), got: T(KIND[s.kind]) })
          : '‘' + P.name + '’에는 ' + josa(KIND[P.accepts[0]], '이', '가') + ' 들어와야 하는데, ' + josa(KIND[s.kind], '이', '가') + ' 들어왔어요.', mismatch: true });
      }
      r = P.transform(s, { level: level, index: i });
      if (!r || r.fail) return bad(i, r || { fail: T('‘{part}’에서 힘이 끊겼어요.', { part: P.name }) });
      s = sig(r); signals.push(s);
    }
    var need = needOf(level);
    r = checkNeed(s, need, loadName(level), level.load);
    if (!r && load.check) { var q = load.check(s, need); if (q && !q.ok) r = q; }
    if (r) { var f = bad(n, r); f.mismatch = (arr(need.kind).length && arr(need.kind).indexOf(s.kind) < 0) || !!(need.axis && need.axis !== s.axis); return f; }
    return { ok: true, signals: signals, failAt: -1, fail: '', show: '' };
  }

  // 그리기용 신호: 판정과 상관없이 모든 칸을 '이어진 것처럼' 그리기 위한 값(작동 전에 정답이 드러나지 않게 한다)
  function displayChain(level, assignment, first) {
    var s = first, signals = [s], rej = [];
    level.chain.forEach(function (c, i) {
      var P = G507.parts[partAt(level, assignment, i)], r;
      if (!P || !s) { s = null; rej.push(true); signals.push(null); if (P) { s = sig(P.transform(sig({ kind: P.accepts[0] }), { level: level, index: i })); signals[i + 1] = s = s.kind === 'none' ? null : s; } return; }
      rej.push(P.accepts.indexOf(s.kind) < 0);
      var inS = rej[i] ? sig({ kind: P.accepts[0] }) : s; r = P.transform(inS, { level: level, index: i });
      s = !r || r.fail ? inS : sig(r); signals.push(s);
    });
    return { signals: signals, rej: rej };
  }

  /* ---------- 등록 ---------- */
  G507.parts = {}; G507.sources = {}; G507.loads = {};
  function lazyIcon(def, w, h) {
    if (def.icon) return;
    var cache = null;
    Object.defineProperty(def, 'icon', { enumerable: true, configurable: true, get: function () {
      if (cache === null && typeof document !== 'undefined') cache = makeIcon(def, w, h);
      return cache || '';
    } });
  }
  function check(def, what, keys) { keys.forEach(function (k) { if (def[k] === undefined) throw new Error(what + ' ' + def.id + ': ' + k + ' 가 없습니다'); }); }
  G507.registerPart = function (d) { check(d, '부품', ['id', 'name', 'desc', 'cat', 'accepts', 'transform', 'draw']); lazyIcon(d, 200, 200); G507.parts[d.id] = d; };
  G507.registerSource = function (d) { check(d, '동력원', ['id', 'name', 'signal', 'draw']); lazyIcon(d, 160, 200); G507.sources[d.id] = d; };
  G507.registerLoad = function (d) { check(d, '부하', ['id', 'name', 'need', 'draw']); lazyIcon(d, 340, 300); G507.loads[d.id] = d; };
  G507.sig = sig; G507.simulate = simulate; G507.needOf = needOf; G507.josa = josa;

  /* =====================================================================
   * 2. 그리기 도구 G507.kit  (p = 부모 <g>)
   * ===================================================================== */
  function f(n) { return Math.round(n * 100) / 100; }
  function el(name, attrs, parent) { var n = document.createElementNS(NS, name); set(n, attrs || {}); if (parent) parent.appendChild(n); return n; }
  function set(n, attrs) { for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function group(p, x, y) { return el('g', x === undefined ? {} : { transform: 'translate(' + x + ' ' + y + ')' }, p); }
  function place(n, x, y, a) { n.setAttribute('transform', 'translate(' + f(x) + ' ' + f(y) + ')' + (a ? ' rotate(' + f(a * 180 / PI) + ')' : '')); }
  function circle(p, x, y, r, fill, extra) { return set(el('circle', { cx: x, cy: y, r: r, fill: fill || 'none', stroke: C.ink, 'stroke-width': 2.5 }, p), extra || {}); }
  function ellipse(p, x, y, rx, ry, fill, extra) { return set(el('ellipse', { cx: x, cy: y, rx: rx, ry: ry, fill: fill || 'none', stroke: C.ink, 'stroke-width': 2.5 }, p), extra || {}); }
  function rect(p, x, y, w, h, fill, rx, extra) { return set(el('rect', { x: x, y: y, width: w, height: h, rx: rx || 0, fill: fill || 'none', stroke: C.ink, 'stroke-width': 2.5 }, p), extra || {}); }
  function path(p, d, fill, extra) { return set(el('path', { d: d, fill: fill || 'none', stroke: C.ink, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, p), extra || {}); }
  function label(p, x, y, text, extra) { var n = el('text', { x: x, y: y, 'class': 'eng-label', 'text-anchor': 'middle' }, p); if (en()) G507.i18n.bind(n); n.textContent = text; return set(n, extra || {}); }
  // 클러치 시연: 정답으로 돌아가는 동안 '이음 4.2초 → 끊음 2.1초' 를 되풀이한다. 1 = 붙음, 0 = 떨어짐
  function clutchGain(t) { var u = mod(t, 7); return u < 4.2 ? 1 : u < 4.55 ? 1 - ease((u - 4.2) / 0.35) : u < 6.65 ? 0 : ease((u - 6.65) / 0.35); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
  function mod(a, n) { return ((a % n) + n) % n; }
  function toPath(pts) { return 'M' + pts.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L') + 'Z'; }

  // 모듈 m, 잇수 N 기어의 외곽점. 0번 이의 중심이 각도 0. 피치원 반지름 = m*N/2
  function gearPoints(m, N, o) {
    o = o || {};
    var r = m * N / 2, out = [], add = (o.add || 0.9) * m, ded = (o.ded || 1.15) * m, half = PI * m / 4 - (o.gap === undefined ? 0.05 : o.gap) * m, tan = Math.tan(20 * PI / 180);
    var ra = r + add, rd = r - ded, at = Math.max(0.12 * m, half - add * tan) / ra, ap = half / r, ad = Math.min((half + ded * tan) / rd, PI / N * 0.92);
    for (var i = 0; i < N; i++) {
      var c = i * TAU / N;
      [[rd, -ad], [r, -ap], [ra, -at], [ra, at], [r, ap], [rd, ad]].forEach(function (q) { out.push([q[0] * Math.cos(c + q[1]), q[0] * Math.sin(c + q[1])]); });
    }
    return out;
  }
  function hub(g, r) { circle(g, 0, 0, r, C.paper, { 'stroke-width': 2 }); path(g, 'M0 0V' + (-r), 'none', { 'stroke-width': 2.5 }); }
  // 정면으로 보이는 기어. 반환 { g, r, N, turn(각) }
  function gear(p, o) {
    var g = group(p), m = o.m, N = o.N, r = m * N / 2, rim = r - 2.1 * m;
    path(g, toPath(gearPoints(m, N)), o.fill || C.brass, { 'stroke-width': 2 });
    if (r > 28) {
      circle(g, 0, 0, rim, o.dark || C.brassD, { 'stroke-width': 2 });
      var h0 = o.hub || (r > 34 ? 11 : 8), n = r > 70 ? 6 : 5, rr = (rim + h0 + 2) / 2, hr = Math.min((rim - h0 - 2) / 2 - 3, rr * Math.sin(PI / n) - 3);
      if (hr > 3.5) for (var i = 0; i < n; i++) circle(g, rr * Math.cos(i * TAU / n), rr * Math.sin(i * TAU / n), hr, C.hole, { 'stroke-width': 2 });
    }
    var hb = o.hub || (r > 34 ? 11 : Math.min(8, r * 0.5));
    // 회전 표시: 한 바퀴를 눈으로 셀 수 있게 중심에서 이뿌리까지 흰 줄을 긋는다(큰 기어와 작은 기어의 빠르기 비교용)
    path(g, 'M0 ' + f(-hb) + 'V' + f(-(r - 1.3 * m)), 'none', { stroke: '#1d2b4f', 'stroke-width': 6, 'stroke-linecap': 'round' });
    path(g, 'M0 ' + f(-hb) + 'V' + f(-(r - 1.3 * m)), 'none', { stroke: '#fff', 'stroke-width': 3, 'stroke-linecap': 'round' });
    hub(g, hb);
    var G = { g: g, r: r, N: N, x: o.x, y: o.y, turn: function (a) { place(g, o.x, o.y, a); } };
    G.turn(o.a || 0); return G;
  }
  // 중심 A, 회전각 a 인 기어(잇수 Na)와 맞물린 기어 B 의 회전각. mesh(A, a, B) — A, B 는 gear() 반환값 또는 {x,y,N}
  function mesh(A, a, B) { var th = Math.atan2(B.y - A.y, B.x - A.x); return th + PI - PI / B.N + (th - a) * A.N / B.N; }
  // 안쪽에 이가 난 고리 기어. 반환 turn(각). 짝이 되는 작은 기어 A 의 각이 a 일 때 고리의 각은 innerMesh(A, a, ring)
  function ringGear(p, o) {
    var g = group(p), r = o.m * o.N / 2, R = r + 1.3 * o.m + (o.rim || 10);
    path(g, 'M' + R + ' 0A' + R + ' ' + R + ' 0 1 1 ' + (-R) + ' 0A' + R + ' ' + R + ' 0 1 1 ' + R + ' 0Z' + toPath(gearPoints(o.m, o.N, { add: 1.15, ded: 0.9, gap: -0.05 })), o.fill || C.brass, { 'fill-rule': 'evenodd', 'stroke-width': 2 });
    path(g, 'M' + (R - 7) + ' 0H' + (R - 2), 'none', { 'stroke-width': 4 });
    var G = { g: g, r: r, R: R, N: o.N, x: o.x, y: o.y, turn: function (a) { place(g, o.x, o.y, a); } };
    G.turn(0); return G;
  }
  function innerMesh(A, a, ring) { var th = Math.atan2(A.y - ring.y, A.x - ring.x); return th - (th - a) * A.N / ring.N; }
  // 벨트 풀리(정면)
  function pulley(p, o) {
    var g = group(p), r = o.r;
    circle(g, 0, 0, r + 4, o.fill || C.brass); circle(g, 0, 0, r - 4, o.dark || C.brassD, { 'stroke-width': 2 });
    if (r > 18) for (var i = 0; i < 4; i++) circle(g, r * 0.56 * Math.cos(i * PI / 2), r * 0.56 * Math.sin(i * PI / 2), r * 0.19, C.hole, { 'stroke-width': 2 });
    hub(g, Math.max(5, r * 0.22));
    var G = { g: g, r: r, x: o.x, y: o.y, turn: function (a) { place(g, o.x, o.y, a); } };
    G.turn(0); return G;
  }
  // 두 풀리에 걸린 벨트. o.cross: 엇걸이. 반환 move(벨트가 움직인 길이 = 첫 풀리 각 × 반지름)
  function belt(p, A, B, o) {
    o = o || {};
    var dx = B.x - A.x, dy = B.y - A.y, D = Math.hypot(dx, dy), th = Math.atan2(dy, dx), r1 = A.r, r2 = B.r, be = Math.asin(clamp((o.cross ? r1 + r2 : r1 - r2) / D, -1, 1));
    function P(c, r, a) { return f(c.x + r * Math.cos(a)) + ' ' + f(c.y + r * Math.sin(a)); }
    var up = th - PI / 2 + be, dn = th + PI / 2 - be, d;
    if (!o.cross) d = 'M' + P(A, r1, up) + 'L' + P(B, r2, up) + 'A' + r2 + ' ' + r2 + ' 0 ' + (r2 > r1 ? 1 : 0) + ' 1 ' + P(B, r2, dn) + 'L' + P(A, r1, dn) + 'A' + r1 + ' ' + r1 + ' 0 ' + (r1 > r2 ? 1 : 0) + ' 1 ' + P(A, r1, up) + 'Z';
    else d = 'M' + P(A, r1, up) + 'L' + P(B, r2, up + PI) + 'A' + r2 + ' ' + r2 + ' 0 1 0 ' + P(B, r2, dn + PI) + 'L' + P(A, r1, dn) + 'A' + r1 + ' ' + r1 + ' 0 1 1 ' + P(A, r1, up) + 'Z';
    var w = o.w || 7;
    path(p, d, 'none', { stroke: o.color || C.belt, 'stroke-width': w });
    var dash = path(p, d, 'none', { stroke: '#fff', 'stroke-width': w * 0.34, 'stroke-dasharray': o.dash || '7 9', 'stroke-linecap': 'butt' });
    return function (len) { dash.setAttribute('stroke-dashoffset', f(-len)); };
  }
  // 세로축 벨트·풀리(살짝 위에서 본 모습)
  function flatPulley(p, o) {
    var g = group(p, o.x, o.y), r = o.r, h = o.h || 12, k = r * FLAT;
    path(g, 'M' + (-r) + ' ' + (-h / 2) + 'V' + h / 2 + 'A' + r + ' ' + k + ' 0 0 0 ' + r + ' ' + h / 2 + 'V' + (-h / 2) + 'Z', o.dark || C.brassD, { 'stroke-width': 2 });
    ellipse(g, 0, -h / 2, r, k, o.fill || C.brass, { 'stroke-width': 2 });
    var mark = path(g, '', 'none', { 'stroke-width': 3 });
    var G = { g: g, r: r, x: o.x, y: o.y, turn: function (a) { mark.setAttribute('d', 'M0 ' + (-h / 2) + 'L' + f(r * 0.8 * Math.cos(a)) + ' ' + f(-h / 2 + k * 0.8 * Math.sin(a))); } };
    G.turn(0); return G;
  }
  // 세로축 기어(살짝 위에서 본 모습). proj 를 주면 (x, 깊이) → 화면 변환을 바꿀 수 있다. turn(각): 위에서 보아 + 가 시계 방향
  function flatGear(p, o) {
    var g = group(p, o.x, o.y), h = o.h || 12, pts = gearPoints(o.m, o.N), pr = o.proj || function (x, z) { return [x, -z * FLAT]; };
    var side = [], i; for (i = 0; i < 4; i++) side.push(path(g, '', i ? (o.dark || C.brassD) : (o.dark || C.brassD), { transform: 'translate(0 ' + (h - i * h / 4) + ')', stroke: i ? 'none' : C.ink, 'stroke-width': 2 }));
    var top = path(g, '', o.fill || C.brass, { 'stroke-width': 2 }), q = pr(0, 0);
    var rim = path(g, '', o.dark || C.brassD, { 'stroke-width': 1.5 });
    ellipse(g, q[0], q[1], 9, 9 * FLAT + 1, C.paper, { 'stroke-width': 2 });
    var mark = circle(g, 0, 0, 3.2, C.ink, { stroke: 'none' });
    function turn(a) {
      var c = Math.cos(a), s = Math.sin(a), R = o.m * o.N / 2;
      function T(x, y) { return pr(x * c - y * s, -(x * s + y * c)); }
      var d = toPath(pts.map(function (v) { return T(v[0], v[1]); }));
      side.forEach(function (n) { n.setAttribute('d', d); }); top.setAttribute('d', d);
      var ri = []; for (var j = 0; j < 36; j++) ri.push(T((R - 2.3 * o.m) * Math.cos(j * TAU / 36), (R - 2.3 * o.m) * Math.sin(j * TAU / 36)));
      rim.setAttribute('d', toPath(ri));
      var mk = T(R - 3.8 * o.m, 0); set(mark, { cx: f(mk[0]), cy: f(mk[1]) });
    }
    turn(0); return { g: g, r: o.m * o.N / 2, N: o.N, turn: turn };
  }
  // 옆에서 본 베벨기어(세로축). 피치원이 y 에 있고 위로 좁아진다. flip 이면 아래로 좁아진다
  function bevelSide(p, o) {
    var r = o.r, h = o.h || 16, s = o.flip ? -1 : 1, g = group(p, o.x, o.y), i, N = o.N || 14, lines = [];
    path(g, 'M' + (-r + h) + ' ' + (-h * s) + 'H' + (r - h) + 'L' + (r + 3) + ' ' + 2 * s + 'H' + (-r - 3) + 'Z', o.fill || C.brass);
    for (i = 0; i < N; i++) lines.push(path(g, '', 'none', { 'stroke-width': 2 }));
    path(g, 'M' + (-r - 3) + ' ' + 2 * s + 'H' + (r + 3) + 'L' + (r - 8) + ' ' + 14 * s + 'H' + (-r + 8) + 'Z', o.dark || C.brassD);
    function turn(a) {
      lines.forEach(function (n, j) { var q = a + j * TAU / N, x = -Math.sin(q); n.setAttribute('d', Math.cos(q) > 0.05 ? 'M' + f((r - h) * x) + ' ' + (-h * s) + 'L' + f((r + 3) * x) + ' ' + 2 * s : ''); });
    }
    turn(0); return { g: g, turn: turn };
  }
  // 톱니 막대(랙). 피치선 y=0, up:true 면 이가 위로. x0: x0 + k·πm 자리에 이의 중심이 온다. 반환 그룹(원점 기준) — place(g, x, y)
  function rack(p, o) {
    var g = group(p), m = o.m, pt = PI * m, s = o.up ? -1 : 1, tan = Math.tan(PI / 9), ht = PI * m / 4 - 0.9 * m * tan, hr = PI * m / 4 + m * tan, yT = 0.9 * m * s, yR = -1.15 * m * s, yB = -(1.15 * m + (o.h || 12)) * s;
    var d = 'M' + o.from + ' ' + yB + 'V' + yR, k = Math.ceil((o.from + hr - (o.x0 || 0)) / pt), c;
    for (; (c = (o.x0 || 0) + k * pt) + hr <= o.to; k++) d += 'L' + f(c - hr) + ' ' + f(yR) + 'L' + f(c - ht) + ' ' + f(yT) + 'L' + f(c + ht) + ' ' + f(yT) + 'L' + f(c + hr) + ' ' + f(yR);
    path(g, d + 'L' + o.to + ' ' + yR + 'V' + yB + 'Z', o.fill || C.steel, { 'stroke-width': 2 });
    return g;
  }
  // 두께 있는 막대. 반환 to(x1,y1,x2,y2)
  function rod(p, o) {
    o = o || {}; var w = o.w || 12;
    var a = path(p, '', 'none', { 'stroke-width': w }), b = path(p, '', 'none', { stroke: o.color || C.steel, 'stroke-width': w - 5 });
    return function (x1, y1, x2, y2) { var d = 'M' + f(x1) + ' ' + f(y1) + 'L' + f(x2) + ' ' + f(y2); a.setAttribute('d', d); b.setAttribute('d', d); };
  }
  function shaft(p, x1, y1, x2, y2, w) { rod(p, { w: w || 14 })(x1, y1, x2, y2); }
  // 비스듬히/가로로 놓여 제자리에서 도는 축. 반환 turn(각) — 겉면의 줄무늬가 위아래로 돈다
  function spinShaft(p, x1, y1, x2, y2, w) {
    w = w || 14; shaft(p, x1, y1, x2, y2, w);
    var D = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / D, ny = (x2 - x1) / D, m = [0, 1, 2].map(function () { return path(p, '', 'none', { 'stroke-width': 2, opacity: 0.6 }); });
    function turn(a) { m.forEach(function (n, i) { var q = a + i * TAU / 3, k = Math.sin(q) * (w / 2 - 3); n.setAttribute('d', Math.cos(q) > 0 ? 'M' + f(x1 + nx * k) + ' ' + f(y1 + ny * k) + 'L' + f(x2 + nx * k) + ' ' + f(y2 + ny * k) : ''); }); }
    turn(0); return turn;
  }
  // 관. d = SVG 경로. 반환 flow(흘러간 거리)
  function pipe(p, d, o) {
    o = o || {}; var w = o.w || 20;
    path(p, d, 'none', { 'stroke-width': w, 'stroke-linecap': 'butt' }); path(p, d, 'none', { stroke: o.color || C.steel, 'stroke-width': w - 5, 'stroke-linecap': 'butt' });
    path(p, d, 'none', { stroke: o.fluid || C.water, 'stroke-width': w - 11, 'stroke-linecap': 'butt' });
    var s = path(p, d, 'none', { stroke: o.mark || '#fff', 'stroke-width': 3, 'stroke-dasharray': '10 16', 'stroke-linecap': 'round', opacity: 0.9 });
    return function (x) { s.setAttribute('stroke-dashoffset', f(-x)); };
  }
  function rope(p) { var n = path(p, '', 'none', { stroke: C.rope, 'stroke-width': 5 }); return function (d) { n.setAttribute('d', d); }; }
  // 회전 방향 화살표. from/sweep 은 도(°), sweep>0 이면 시계 방향
  function rotArrow(p, x, y, r, from, sweep, color, dashed) {
    var a = from * PI / 180, b = (from + sweep) * PI / 180, s = sweep > 0 ? 1 : -1, g = group(p, x, y);
    path(g, 'M' + f(r * Math.cos(a)) + ' ' + f(r * Math.sin(a)) + 'A' + r + ' ' + r + ' 0 ' + (Math.abs(sweep) > 180 ? 1 : 0) + ' ' + (s > 0 ? 1 : 0) + ' ' + f(r * Math.cos(b)) + ' ' + f(r * Math.sin(b)), 'none', { stroke: color || C.red, 'stroke-width': 5, 'stroke-dasharray': dashed ? '9 9' : 'none' });
    var h = group(g); place(h, r * Math.cos(b), r * Math.sin(b), b + s * PI / 2); path(h, 'M12 0L-6 -9V9Z', color || C.red, { stroke: color || C.red, 'stroke-width': 2 });
    return g;
  }
  // 세로축 회전 화살표(납작한 타원의 앞쪽). dir 1 = 위에서 보아 시계 방향
  function flatArrow(p, x, y, r, dir, color, dashed) {
    var g = group(p, x, y), k = r * FLAT, s = dir > 0 ? 1 : -1, a = 0.35, x1 = s * r * Math.cos(a), y1 = k * Math.sin(a);
    path(g, 'M' + f(x1) + ' ' + f(y1) + 'A' + r + ' ' + f(k) + ' 0 0 ' + (s > 0 ? 1 : 0) + ' ' + f(-x1) + ' ' + f(y1), 'none', { stroke: color || C.red, 'stroke-width': 5, 'stroke-dasharray': dashed ? '9 9' : 'none' });
    var h = group(g); place(h, -x1, y1, s > 0 ? -2.3 : -0.84); path(h, 'M12 0L-6 -9V9Z', color || C.red, { stroke: color || C.red, 'stroke-width': 2 });
    return g;
  }
  function arrow(p, x1, y1, x2, y2, color, dashed) {
    var g = group(p), a = Math.atan2(y2 - y1, x2 - x1); color = color || C.red;
    path(g, 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2, 'none', { stroke: color, 'stroke-width': 5, 'stroke-dasharray': dashed ? '9 9' : 'none' });
    var h = group(g); place(h, x2, y2, a); path(h, 'M12 0L-6 -9V9Z', color, { stroke: color, 'stroke-width': 2 });
    return g;
  }
  // 축받침: (x,y) 의 축을 받치고 yb 까지 내려가는 기둥
  // 위에서 본 칸(세로축)에서는 그리지 않는다
  var topView = false;
  function stand(p, x, y, yb, w) { if (topView) return; w = w || 14; path(p, 'M' + (x - w / 2) + ' ' + y + 'L' + (x - w * 0.9) + ' ' + yb + 'H' + (x + w * 0.9) + 'L' + (x + w / 2) + ' ' + y + 'Z', C.steel, { 'stroke-width': 2 }); }
  // 사람(키 약 168). 팔은 arm() 으로 따로
  function person(p, x, ground, shirt, k) {
    var g = el('g', { transform: 'translate(' + x + ' ' + ground + ') scale(' + (k || 1) + ')' }, p);
    path(g, 'M-9 -62V-4M9 -62V-4', 'none', { 'stroke-width': 13 }); path(g, 'M-12 -3h-5M12 -3h5', 'none', { 'stroke-width': 8 });
    rect(g, -21, -124, 42, 66, shirt || C.teal, 13); circle(g, 0, -146, 22, C.skin);
    path(g, 'M-22 -148C-24 -176 24 -176 22 -148C12 -158 -8 -160 -22 -148Z', '#4b3528');
    circle(g, -8, -143, 2.2, C.ink, { stroke: 'none' }); circle(g, 7, -143, 2.2, C.ink, { stroke: 'none' }); path(g, 'M-6 -134q5 5 10 0', 'none', { 'stroke-width': 2 });
    return g;
  }
  // 어깨(sx,sy)에서 손(hx,hy)까지 팔꿈치가 굽는 팔. 반환 to(hx,hy)
  function arm(p, sx, sy, L, bend) {
    var n = path(p, '', 'none', { stroke: C.skin, 'stroke-width': 10 }), hand = circle(p, 0, 0, 7, C.skin, { 'stroke-width': 2 });
    return function (hx, hy, ox, oy) {
      var X = sx + (ox || 0), Y = sy + (oy || 0), dx = hx - X, dy = hy - Y, D = Math.hypot(dx, dy) || 1, d = Math.min(D, 2 * L - 0.5), k = Math.sqrt(L * L - d * d / 4) * (bend || 1);
      n.setAttribute('d', 'M' + f(X) + ' ' + f(Y) + 'L' + f((X + hx) / 2 - dy / D * k) + ' ' + f((Y + hy) / 2 + dx / D * k) + 'L' + f(hx) + ' ' + f(hy)); set(hand, { cx: f(hx), cy: f(hy) });
    };
  }
  // 사각형 잘라내기. 반환 잘린 그룹
  function clip(p, x, y, w, h) {
    var id = 'eng-clip-' + (++uid), c = el('clipPath', { id: id }, p); el('rect', { x: x, y: y, width: w, height: h }, c);
    return el('g', { 'clip-path': 'url(#' + id + ')' }, p);
  }
  // 튀는 알갱이(불꽃·톱밥·물방울). 반환 update(t, 켜짐) — fn(u, i) → [x, y]
  function particles(p, n, fill, r, fn, rate) {
    var a = []; for (var i = 0; i < n; i++) a.push(el('circle', { r: r, fill: fill, opacity: 0 }, p));
    return function (t, on) { a.forEach(function (c, i) { var u = mod(t * (rate || 1.3) + i / n, 1), q = fn(u, i); set(c, { cx: f(q[0]), cy: f(q[1]), opacity: on ? f(1 - u) : 0 }); }); };
  }
  G507.kit = { C: C, PI: PI, TAU: TAU, FLAT: FLAT, el: el, set: set, group: group, place: place, circle: circle, ellipse: ellipse, rect: rect, path: path, label: label,
    clamp: clamp, ease: ease, mod: mod, toPath: toPath, gearPoints: gearPoints, hub: hub, gear: gear, mesh: mesh, ringGear: ringGear, clutchGain: clutchGain, innerMesh: innerMesh, pulley: pulley, belt: belt,
    flatPulley: flatPulley, flatGear: flatGear, bevelSide: bevelSide, rack: rack, rod: rod, shaft: shaft, spinShaft: spinShaft, pipe: pipe, rope: rope, rotArrow: rotArrow, flatArrow: flatArrow, arrow: arrow,
    stand: stand, person: person, arm: arm, clip: clip, particles: particles };

  function makeIcon(def, w, h) {
    var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true' }), g = el('g', {}, svg);
    var inS = def.signal ? def.signal : sig({ kind: def.accepts ? def.accepts[0] : arr(def.need.kind)[0] || 'rot', axis: (def.need && def.need.axis) || 'h' });
    var outS = def.signal ? def.signal : null;
    if (def.transform) { outS = def.transform(sig(inS, { speed: 8, force: 1 }), { level: null, index: 0 }); if (!outS || outS.fail) outS = null; else outS = sig(outS); }
    var ctl = def.draw({ g: g, kit: G507.kit, W: w, H: h, inSig: inS, outSig: outS, need: def.need || {}, level: null, uid: ++uid, icon: true });
    if (ctl && ctl.update) ctl.update(0, inS, outS, { in: 0, out: 0, phase: 0, outPhase: 0, dt: 0, mem: {}, p: 0, lo: 0, hi: 0, mode: 'idle', ok: false, show: '', broken: false });
    return new XMLSerializer().serializeToString(svg);
  }

  /* =====================================================================
   * 3. 운동 계산: 위치 값을 체인에 흘려 보낸다 (DOM 없음)
   * ===================================================================== */
  var AMP = 28, LINPX = 40; // 왕복 기본 진폭(px), 속도 1·1rad 에 해당하는 직선 거리(px)
  function makeDrive(level, assignment, sim, upto) {
    var src = G507.sources[level.source], n = level.chain.length, T = null;
    function reset() { T = { mems: [{}], clock: 0 }; for (var i = 0; i < n; i++) T.mems.push({}); }
    reset();
    // 기준 각 q(속도 1 짜리가 돈 각)를 dq 만큼 진행시키고 각 단계의 위치를 돌려준다
    function step(dq, t) {
      T.clock += dq;
      var clk = T.clock, d = dq; // 클러치 뒤쪽은 따로 가는 시계를 쓴다(끊긴 동안 멈춤)
      var s = sim.signals[0], out = [], r, x, ph;
      if (src.motion) r = src.motion(T.clock, { out: s, dt: dq, mem: T.mems[0] });
      else if (ROTARY[s.kind]) r = s.dir * s.speed * T.clock;
      else if (s.kind === 'recip') { ph = s.speed * T.clock - PI / 2; r = { x: AMP * Math.cos(ph), phase: ph }; }
      else r = (s.kind === 'lin' ? s.dir : 1) * s.speed * LINPX * T.clock;
      if (typeof r === 'number') r = { x: r, phase: ROTARY[s.kind] ? r : s.speed * T.clock };
      out.push(r);
      for (var i = 0; i < upto; i++) {
        if (sim.rej && !sim.signals[i + 1]) { out.push(r = { x: 0, phase: 0 }); continue; }
        if (sim.rej && sim.rej[i]) r = { x: 0, phase: 0 };
        var a = sim.rej && sim.rej[i] ? sig({ kind: G507.parts[partAt(level, assignment, i)].accepts[0] }) : sim.signals[i], b = sim.signals[i + 1], P = G507.parts[partAt(level, assignment, i)], m = T.mems[i + 1];
        x = r.x; ph = r.phase;
        if (P.clutch && sim.ok && t !== undefined) { // 붙은 만큼만 회전을 넘긴다
          var cg = clutchGain(t); m.y = (m.y || 0) + (x - (m.px === undefined ? x : m.px)) * cg; m.px = x; r = m.y;
          T.cb = (T.cb === undefined ? clk - d : T.cb) + d * cg; clk = T.cb; d = d * cg;
        }
        else if (P.motion) r = P.motion(x, { in: a, out: b, phase: ph, dt: d, mem: m });
        else if (ROTARY[a.kind] && ROTARY[b.kind]) r = x * (b.speed * b.dir) / (a.speed * a.dir);
        else if (a.kind === b.kind) r = { x: x * (b.speed / a.speed) * (b.kind === 'lin' ? b.dir * a.dir : 1), phase: ph };
        else if (b.kind === 'recip') { ph = b.speed * clk - PI / 2; r = { x: AMP * Math.cos(ph), phase: ph }; }
        else r = (ROTARY[b.kind] ? b.dir : b.kind === 'lin' ? b.dir * LINPX : LINPX) * b.speed * clk;
        if (typeof r === 'number') r = { x: r, phase: ROTARY[b.kind] ? r : ROTARY[a.kind] ? x : ph };
        out.push(r);
      }
      return out;
    }
    return { step: step, reset: reset };
  }
  function maxInOf(P, s) { return (typeof P.maxIn === 'function' ? P.maxIn(s) : P.maxIn) || Infinity; }
  // 미리 한 번 굴려 보고 시간 비율(q/초), 직선 운동의 한계, 왕복의 범위를 정한다
  function plan(level, assignment, sim, upto) {
    var vmax = 0, vmin = 1e9, load = G507.loads[level.load], n = level.chain.length, toLoad = upto === n, lin = false, i;
    for (i = 0; i <= upto; i++) { var s = sim.signals[i]; if (s.kind === 'lin') lin = true; if (ROTARY[s.kind] || s.kind === 'recip') { vmax = Math.max(vmax, s.speed); vmin = Math.min(vmin, s.speed); } }
    var w = vmax ? Math.min(7 / vmax, Math.max(2.4, 0.6 / vmin)) : 2.4; w = Math.min(w, 7);
    var d = makeDrive(level, assignment, sim, upto), r = { w: w, lin: lin, end: Infinity, lo: 0, hi: 0, limit: 0 }, lims = [];
    for (i = 0; i < upto; i++) lims.push(maxInOf(G507.parts[partAt(level, assignment, i)], sim.signals[i]));
    lims.push(toLoad ? load.travel || Infinity : Infinity);
    var wrong = toLoad && sim.failAt === n && sim.show === 'reverse';
    if (lin && wrong) lims[lims.length - 1] = 18;
    if (lin) {
      var q = 0, x = d.step(0), x0 = x.map(function (v) { return v.x; }), dq = 0.02, hit = false;
      while (!hit && q < 200) { q += dq; x = d.step(dq); for (i = 0; i <= upto; i++) if (sim.signals[i].kind !== 'recip' && Math.abs(x[i].x - x0[i]) >= lims[i]) hit = true; }
      r.w = vmax ? clamp(q / 3.4, 0.3, 11 / vmax) : clamp(q / 3.4, 0.3, 6);
      if (q / r.w > 5.5) { d.reset(); d.step(0); q = 5.5 * r.w; x = d.step(q); }
      r.end = q; r.limit = Math.abs(x[upto].x - x0[upto]) || 1;
    }
    if (sim.signals[upto] && sim.signals[upto].kind === 'recip') {
      d.reset(); var lo = 1e9, hi = -1e9, sp = Math.max(sim.signals[upto].speed, 1 / 64), N = 240;
      for (i = 0; i <= N; i++) { var v = d.step(i ? TAU / sp / N : 0)[upto].x; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      r.lo = lo; r.hi = hi;
    }
    return r;
  }

  /* =====================================================================
   * 4. 장면 배치와 연결부
   * ===================================================================== */
  var SW = 160, CW = 200, LW = 340;
  function layout(n, narrow) {
    var L = { cells: [], tables: [], W: 0, H: 0 };
    if (!narrow) {
      L.W = 26 + SW + n * CW + LW; L.H = 334;
      L.src = { x: 16, y: 60, row: 0 };
      for (var i = 0; i < n; i++) L.cells.push({ x: 16 + SW + i * CW, y: 60, row: 0 });
      L.load = { x: 16 + SW + n * CW, y: 10, row: 0 };
      L.tables.push({ x: 12, w: SW + n * CW - 2, y: 262, leg: 50 }); L.ground = [310];
      return L;
    }
    // 좁은 화면: 동력원+2칸 / 2칸씩 / 부하(자리가 있으면 마지막 1칸과 같은 줄)
    L.W = 600; L.ground = [];
    var y = 0, k = 0, row = 0, take = Math.min(2, n), x = (L.W - SW - take * CW) / 2;
    L.src = { x: x, y: 14, row: 0 };
    for (; k < take; k++) L.cells.push({ x: x + SW + k * CW, y: 14, row: 0 });
    L.tables.push({ x: x - 2, w: SW + take * CW + 4, y: 216, leg: 0 }); y = 276;
    while (n - k > 1) { row++; x = 100; take = 2; for (i = 0; i < take; i++, k++) L.cells.push({ x: x + i * CW, y: y + 14, row: row }); L.tables.push({ x: x - 2, w: take * CW + 4, y: y + 216, leg: 0 }); y += 276; }
    row++;
    if (n - k === 1) {
      L.cells.push({ x: 30, y: y + 60, row: row }); L.tables.push({ x: 28, w: CW + 2, y: y + 262, leg: 50 }); L.load = { x: 230, y: y + 10, row: row };
    } else L.load = { x: 130, y: y + 10, row: row };
    L.ground.push(y + 310); L.H = y + 334;
    return L;
  }
  function portsOf(def, inSig, need, isSrc, isLoad, ropeIn) {
    var p = typeof def.ports === 'function' ? def.ports(inSig, need, ropeIn) : def.ports || {};
    return { in: p.in || (isLoad ? { x: 20, y: 150 } : { x: 40, y: 100 }), out: p.out || (isSrc ? { x: 115, y: 100 } : { x: 160, y: 100 }) };
  }
  // 두 연결점을 잇는 벨트·막대·줄·관을 그린다. 반환 update(x)
  function drawLink(p, A, B, s, wrap, W) {
    if (wrap) return drawWrap(p, A, B, s, W);
    if (!s) { path(p, 'M' + A.x + ' ' + A.y + 'L' + B.x + ' ' + B.y, 'none', { stroke: C.steelD, 'stroke-width': 7, 'stroke-dasharray': '4 13' }); return function () {}; }
    if (ROTARY[s.kind]) {
      if (s.axis === 'v' && !A.top !== !B.top) { // 옆에서 본 세로축 ↔ 위에서 본 칸: 칸 가장자리에서 보는 방향이 바뀐다
        var S1 = A.top ? B : A, S2 = A.top ? A : B, ex = A.top ? A.edge : B.edge, yy = S1.y, far = { x: S2.x < ex ? ex + 8 : ex - 8, y: yy, r: 15 }, cg = clip(p, Math.min(ex, S2.x) - (ex > S2.x ? 30 : 0), S2.cell + 2, Math.abs(ex - S2.x) + 30, 194);
        path(p, 'M' + S1.x + ' ' + (yy + 5) + 'H' + ex, 'none', { stroke: C.belt, 'stroke-width': 8, 'stroke-linecap': 'butt' });
        var d1 = path(p, 'M' + S1.x + ' ' + (yy + 5) + 'H' + ex, 'none', { stroke: '#fff', 'stroke-width': 2.6, 'stroke-dasharray': '7 9', 'stroke-linecap': 'butt' });
        var fp = flatPulley(p, { x: S1.x, y: yy, r: 15, h: 11, fill: C.steel, dark: C.steelD }), m2 = belt(cg, far, { x: S2.x, y: S2.y, r: 15 }, { w: 6 }), hb = group(p); circle(hb, 0, 0, 9, C.steel, { 'stroke-width': 2 }); path(hb, 'M0 0V-9', 'none', { 'stroke-width': 2.5 });
        return function (x) { fp.turn(x); m2(x * 15); place(hb, S2.x, S2.y, x); d1.setAttribute('stroke-dashoffset', f((ex > S1.x ? 1 : -1) * x * 15)); };
      }
      if (s.axis === 'v' && !A.top) {
        var yb = B.y, a1, b1; shaft(p, A.x, A.y - 6, A.x, yb, 12); var r = 15, h = 11, k = r * FLAT, g = group(p);
        a1 = flatPulley(g, { x: A.x, y: yb, r: r, h: h, fill: C.steel, dark: C.steelD }); b1 = flatPulley(g, { x: B.x, y: yb, r: r, h: h, fill: C.steel, dark: C.steelD });
        path(g, 'M' + A.x + ' ' + (yb - k) + 'H' + B.x, 'none', { stroke: C.belt, 'stroke-width': 5, opacity: 0.55 });
        path(g, 'M' + A.x + ' ' + (yb + k) + 'H' + B.x, 'none', { stroke: C.belt, 'stroke-width': 8 });
        var ds = path(g, 'M' + A.x + ' ' + (yb + k) + 'H' + B.x, 'none', { stroke: '#fff', 'stroke-width': 2.6, 'stroke-dasharray': '7 9', 'stroke-linecap': 'butt' });
        return function (x) { a1.turn(x); b1.turn(x); ds.setAttribute('stroke-dashoffset', f(x * r)); };
      }
      var P1 = { x: A.x, y: A.y, r: 11 }, P2 = { x: B.x, y: B.y, r: 11 }, mv = null;
      if (Math.hypot(A.x - B.x, A.y - B.y) > 24) mv = belt(p, P1, P2, { w: 6 });
      var w1 = group(p), w2 = group(p); [w1, w2].forEach(function (q) { circle(q, 0, 0, 8, C.steel, { 'stroke-width': 2 }); path(q, 'M0 0V-8', 'none', { 'stroke-width': 2.5 }); });
      return function (x) { if (mv) mv(x * 11); place(w1, A.x, A.y, x); place(w2, B.x, B.y, x); };
    }
    if (s.kind === 'lin' || s.kind === 'recip') {
      var bx = (A.x + B.x) / 2, rp = A.link === 'rope' || B.link === 'rope', d = A.y === B.y ? 'M' + A.x + ' ' + A.y + 'H' + B.x : 'M' + A.x + ' ' + A.y + 'H' + bx + 'V' + B.y + 'H' + B.x;
      var bar = group(p);
      if (rp) {
        // 줄은 당길 수만 있다: 매듭은 언제나 당기는 쪽(앞 칸)으로 움직인다
        path(bar, 'M' + A.x + ' ' + A.y + 'L' + B.x + ' ' + B.y, 'none', { stroke: C.rope, 'stroke-width': 5 }); var kn = circle(p, 0, 0, 6, C.woodD, { 'stroke-width': 2 }), span = B.x - A.x;
        return function (x) { var u = mod(0.5 - Math.abs(x) / Math.max(span, 1), 1); set(kn, { cx: f(A.x + u * span), cy: f(A.y + u * (B.y - A.y)) }); };
      }
      path(bar, d, 'none', { 'stroke-width': 13 }); path(bar, d, 'none', { stroke: C.steel, 'stroke-width': 8 });
      [A, B].forEach(function (q) { circle(bar, q.x, q.y, 5, C.paper, { 'stroke-width': 2 }); });
      return function (x) { if (s.axis === 'v') place(bar, 0, -x); else place(bar, x, 0); };
    }
    var col = s.kind === 'flow' ? { fluid: C.water } : s.kind === 'steam' ? { fluid: C.steam, mark: C.steelD } : { fluid: C.fire, mark: '#ffe08a' };
    var xm = (A.x + B.x) / 2;
    return pipe(p, A.y === B.y ? 'M' + A.x + ' ' + A.y + 'H' + B.x : 'M' + A.x + ' ' + A.y + 'H' + xm + 'V' + B.y + 'H' + B.x, col);
  }
  // 줄이 바뀔 때: 유연한 축·와이어·관으로 뒤쪽을 돌아 아래 줄로 잇는다
  function drawWrap(p, A, B, s, W) {
    var x1 = W - 13, x2 = 13, y = A.gutter, r = 14;
    var d = 'M' + A.x + ' ' + A.y + 'H' + (x1 - r) + 'Q' + x1 + ' ' + A.y + ' ' + x1 + ' ' + (A.y + r) + 'V' + (y - r) + 'Q' + x1 + ' ' + y + ' ' + (x1 - r) + ' ' + y + 'H' + (x2 + r) + 'Q' + x2 + ' ' + y + ' ' + x2 + ' ' + (y + r) + 'V' + (B.y - r) + 'Q' + x2 + ' ' + B.y + ' ' + (x2 + r) + ' ' + B.y + 'H' + B.x;
    if (!s) { path(p, d, 'none', { stroke: C.steelD, 'stroke-width': 7, 'stroke-dasharray': '4 13' }); return function () {}; }
    if (!ROTARY[s.kind] && s.kind !== 'lin' && s.kind !== 'recip') return pipe(p, d, { w: 17, fluid: s.kind === 'flow' ? C.water : s.kind === 'steam' ? C.steam : C.fire, mark: s.kind === 'steam' ? C.steelD : '#fff' });
    path(p, d, 'none', { 'stroke-width': 14 }); path(p, d, 'none', { stroke: '#5d6f80', 'stroke-width': 9 });
    var m = path(p, d, 'none', { stroke: '#e8eef3', 'stroke-width': 5, 'stroke-dasharray': '5 9', 'stroke-linecap': 'butt' });
    var tx = ROTARY[s.kind] ? '유연 축(구부러지는 축)' : '와이어', tw = ROTARY[s.kind] ? 232 : 92, tr = rect(p, W / 2 - tw / 2, y - 15, tw, 30, '#fff', 15, { 'stroke-width': 2 }), tl = label(p, W / 2, y + 7, tx, { 'class': 'eng-label eng-label-tube' });
    if (en()) { var tn = tl.getComputedTextLength(); if (tn) set(tr, { x: f(W / 2 - tn / 2 - 14), width: f(tn + 28) }); }
    var e = [A, B].map(function (q) { var g = group(p); circle(g, 0, 0, 10, C.steel, { 'stroke-width': 2 }); if (ROTARY[s.kind]) path(g, 'M0 0V-10', 'none', { 'stroke-width': 2.5 }); return { g: g, q: q }; });
    return function (x) {
      m.setAttribute('stroke-dashoffset', f(ROTARY[s.kind] ? -x * 9 : -x));
      e.forEach(function (v) { if (ROTARY[s.kind]) place(v.g, v.q.x, v.q.y, x); else if (s.axis === 'v') place(v.g, v.q.x, v.q.y - x); else place(v.g, v.q.x + x, v.q.y); });
    };
  }

  function chipText(s) {
    var v = T('빠르기 {speed} · 힘 {force}', { speed: num(s.speed), force: num(s.force) });
    if (ROTARY[s.kind] || s.kind === 'recip' || s.kind === 'lin') return v;
    return s.kind === 'flow' ? T('물·공기 흐름') : s.kind === 'steam' ? T('증기') : s.kind === 'heat' ? T('열') : '';
  }
  // 칩 글씨가 칸 너비를 넘지 않게 글자를 줄인다. 반환: 줄인 뒤의 길이
  function fitText(node, max) {
    node.style.fontSize = '';
    var len = node.getComputedTextLength();
    if (len > max) { node.style.fontSize = f(parseFloat(getComputedStyle(node).fontSize) * max / len) + 'px'; len = node.getComputedTextLength(); }
    return len;
  }
  // 칩 앞의 작은 화살표(회전 방향·왕복·직선)
  function chipMark(p, x, y, s) {
    var g = group(p, x, y), w = { stroke: '#fff', 'stroke-width': 3 }, d = s.dir > 0 ? 1 : -1, r = 7;
    if (ROTARY[s.kind]) { g.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + d + ' 1)'); path(g, 'M-4.9 4.9A' + r + ' ' + r + ' 0 1 1 6.6 2.4', 'none', w); path(g, 'M1.5 2L11.5 0.5L7.5 9.5Z', '#fff', { stroke: 'none' }); }
    else if (s.kind === 'lin') path(g, 'M' + -8 * d + ' 0H' + 7 * d + 'M' + 2 * d + ' -5L' + 8 * d + ' 0L' + 2 * d + ' 5', 'none', w);
    else if (s.kind === 'recip') path(g, 'M-8 0H8M-4 -5L-9 0L-4 5M4 -5L9 0L4 5', 'none', w);
    return g;
  }
  var BUBBLE = { jam: '덜컥!', idle: '꼼짝도 안 해요', reverse: '반대로 움직여요!', slip: '미끌미끌~', leak: '도로 되돌아와요!', fast: '너무 빨라요!', slow: '너무 느려요…', weak: '끙… 힘이 모자라요', run: '음… 뭔가 부족해요' };

  /* =====================================================================
   * 5. 화면과 조작
   * ===================================================================== */
  var cur = null;
  function h(tag, cls, parent, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; if (parent) parent.appendChild(n); return n; }

  function mount(container, level, opts) {
    unmount();
    var need = needOf(level), n = level.chain.length, slots = level.chain.filter(function (c) { return c.slot; }).map(function (c) { return c.slot; });
    var S = { slots: {}, selected: null, mode: 'idle', attempts: 0, hints: 0, start: performance.now(), t: 0, last: 0, raf: 0, sent: false, shown: false, timeSec: 0, narrow: false };
    var offs = [], dragged = false, drag = null;
    function on(x, ev, fn, o) { x.addEventListener(ev, fn, o); offs.push(function () { x.removeEventListener(ev, fn, o); }); }
    slots.forEach(function (s) { S.slots[s] = null; });          // 값 = tray 안의 번호(같은 부품 2개 허용)
    function pid(i) { return level.tray[i]; }
    function assignment() { var a = {}; slots.forEach(function (s) { if (S.slots[s] !== null) a[s] = pid(S.slots[s]); }); return a; }
    function slotName(s) { return slots.length > 1 ? String.fromCharCode(65 + slots.indexOf(s)) : ''; }

    /* --- 화면 뼈대 --- */
    var root = h('div', 'eng-root', container), head = h('div', 'eng-head', root);
    if (level.category) h('span', 'eng-tag', head, level.category);
    h('h2', 'eng-title', head, level.title); h('p', 'eng-story', head, level.story || '');
    var goal = h('p', 'eng-goal', head); h('b', 'eng-goal-tag', goal, T('목표')); goal.appendChild(document.createTextNode(level.goal));
    var stage = h('div', 'eng-stage', root), svg = el('svg', { 'class': 'eng-svg', role: 'group', 'aria-label': T('{title} 기계 그림', { title: level.title }) }, stage);
    var scene = el('g', {}, svg), over = el('g', {}, svg), fx = el('g', { 'class': 'eng-fx' }, svg);
    var msg = h('div', 'eng-msg', root); msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite');
    var bench = h('div', 'eng-bench', root), tray = h('div', 'eng-tray', bench), btns = h('div', 'eng-btns', bench);
    var bHint = h('button', 'eng-btn eng-btn-hint', btns, T('힌트')), bReset = h('button', 'eng-btn', btns, T('다시')), bRun = h('button', 'eng-btn eng-btn-run', btns, T('작동!'));
    [bHint, bReset, bRun].forEach(function (b) { b.type = 'button'; });
    var panel = h('div', 'eng-panel', root); panel.hidden = true;
    function emit(type, data) { if (G507.emit) G507.emit(type, data); } // 소리 등 바깥 기능에 알림(settings.js)
    function lowFx() { return !!G507.settings && G507.settings.get().quality === 'low'; }
    function say(text, kind) { msg.textContent = text; msg.className = 'eng-msg' + (kind ? ' eng-msg-' + kind : ''); }

    /* --- 부품 상자 --- */
    var items = [], lastTap = { i: -1, t: 0 };
    level.tray.forEach(function (id, i) {
      var P = G507.parts[id], b = h('button', 'eng-part', tray); b.type = 'button'; b.dataset.part = id;
      h('span', 'eng-part-icon', b).innerHTML = P.icon; h('span', 'eng-part-name', b, P.name); items.push(b);
      on(b, 'click', function () {
        if (dragged) { dragged = false; return; }
        if (S.mode === 'success') return;
        // 같은 부품을 빠르게 두 번 누르면(더블 클릭·더블 탭) 빈칸에 바로 끼운다
        var now = Date.now(), dbl = lastTap.i === i && now - lastTap.t < 450; lastTap = { i: dbl ? -1 : i, t: now };
        if (dbl) {
          stopFail();
          var free = slots.filter(function (k) { return S.slots[k] === null; }), at = slots.filter(function (k) { return S.slots[k] === i; })[0];
          if (at) { S.selected = null; say(T('이미 끼운 부품이에요. 작동! 버튼을 눌러 확인해 보세요.')); paint(); }
          else if (free.length) put(free[0], i);
          else if (slots.length === 1) put(slots[0], i);
          else { S.selected = i; say(T('빈칸이 없어요. 바꿀 칸을 눌러 이 부품으로 바꾸세요.')); paint(); }
          return;
        }
        stopFail(); S.selected = S.selected === i ? null : i; if (S.selected !== null) emit('pick');
        if (S.selected !== null) say(T('{name}: {desc} — 빈칸을 눌러 끼우세요.', { name: P.name, desc: P.desc })); else say(T('부품을 골라 빈칸에 끼우세요.'));
        paint();
      });
      on(b, 'pointerdown', function (e) {
        dragged = false;
        if (S.mode === 'success' || (e.pointerType === 'mouse' && e.button !== 0)) return;
        drag = { i: i, x: e.clientX, y: e.clientY, pid: e.pointerId, ghost: null };
      });
    });
    function slotAt(x, y) {
      var best = null, bd = 1e9;
      slots.forEach(function (s) {
        var q = slotEls[s].hit.getBoundingClientRect(), pad = 16, d = Math.hypot(x - (q.left + q.right) / 2, y - (q.top + q.bottom) / 2);
        if (x < q.left - pad || x > q.right + pad || y < q.top - pad || y > q.bottom + pad) return;
        if (d < bd) { bd = d; best = s; }
      });
      return best;
    }
    on(window, 'pointermove', function (e) {
      if (!drag || e.pointerId !== drag.pid) return;
      var P = G507.parts[pid(drag.i)];
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
        stopFail(); drag.ghost = h('div', 'eng-ghost', root); drag.ghost.innerHTML = P.icon; S.selected = drag.i; say(P.name + ': ' + P.desc); paint(); emit('pick');
      }
      drag.ghost.style.transform = 'translate(' + (e.clientX - 40) + 'px,' + (e.clientY - 40) + 'px)';
      var o = slotAt(e.clientX, e.clientY);
      slots.forEach(function (s) { slotEls[s].g.classList.toggle('eng-slot-over', s === o); });
    });
    // 빠르게 끌어 놓은 직후의 탭을 브라우저가 '스크롤 멈춤'으로 삼키지 않도록 제스처를 막는다
    on(tray, 'touchmove', function (e) { if (drag && e.cancelable) e.preventDefault(); }, { passive: false });
    function endDrag(e, drop) {
      if (!drag || e.pointerId !== drag.pid) return;
      var d = drag; drag = null; if (!d.ghost) return;
      d.ghost.remove(); dragged = true; setTimeout(function () { dragged = false; }, 0); // 드래그 뒤 따라오는 click 은 무시
      var s = drop ? slotAt(e.clientX, e.clientY) : null;
      if (s) put(s, d.i); else { S.selected = null; paint(); }
    }
    on(window, 'pointerup', function (e) { endDrag(e, true); });
    on(window, 'pointercancel', function (e) { endDrag(e, false); });

    /* --- 장면 그리기 --- */
    var slotEls = {}, V = null;
    function buildSlots(L) {
      over.textContent = ''; slotEls = {};
      level.chain.forEach(function (c, i) {
        if (!c.slot) return;
        var s = c.slot, q = L.cells[i], g = el('g', { 'class': 'eng-slot', role: 'button', tabindex: 0, 'data-slot': s }, over);
        el('rect', { 'class': 'eng-slot-ring', x: q.x + 7, y: q.y + 3, width: CW - 14, height: CW - 8, rx: 18 }, g);
        el('text', { x: q.x + 100, y: q.y + 102, 'class': 'eng-slot-text', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g).textContent = '?';
        if (slotName(s)) { el('circle', { cx: q.x + 25, cy: q.y + 21, r: 14, 'class': 'eng-slot-tag' }, g); el('text', { x: q.x + 25, y: q.y + 22, 'class': 'eng-slot-letter', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g).textContent = slotName(s); }
        var hit = el('rect', { 'class': 'eng-slot-hit', x: q.x + 2, y: q.y - 2, width: CW - 4, height: CW + 4 }, g);
        slotEls[s] = { g: g, hit: hit };
        function act() {
          if (S.mode === 'success') return;
          stopFail();
          if (S.selected !== null) put(s, S.selected);
          else if (S.slots[s] !== null) { S.slots[s] = null; say(T('부품을 뺐어요. 다른 부품을 골라 보세요.')); rebuild(); emit('remove'); }
          else say(T('먼저 아래 상자에서 부품을 고르세요.'));
        }
        g.addEventListener('click', act);
        g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
      });
    }
    function put(slot, i) {
      for (var k in S.slots) if (S.slots[k] === i) S.slots[k] = null;
      S.slots[slot] = i; S.selected = null;
      var left = slots.filter(function (s) { return S.slots[s] === null; }).length;
      var nm = G507.parts[pid(i)].name;
      say((en() ? T('{name}을(를) 끼웠어요. ', { name: nm }) : josa(nm, '을', '를') + ' 끼웠어요. ') + T(left ? '남은 빈칸도 채워 보세요.' : '작동! 버튼을 눌러 확인해 보세요.'));
      rebuild(); emit('place');
    }

    function rebuild(noFrame) {
      var L = layout(n, S.narrow), a = assignment(), sim = simulate(level, a), disp = displayChain(level, a, sim.signals[0]), known = disp.signals, i;
      svg.setAttribute('viewBox', '0 0 ' + L.W + ' ' + L.H); stage.style.setProperty('--eng-ratio', L.W / L.H);
      scene.textContent = ''; fx.textContent = ''; buildSlots(L);
      // 배경: 바닥, 작업대
      L.ground.forEach(function (y) { rect(scene, -10, y, L.W + 20, 60, '#c9b79a', 0, { 'stroke-width': 2 }); });
      var chips = group(scene);
      L.tables.forEach(function (q) {
        if (q.leg) [q.x + 16, q.x + q.w - 32].forEach(function (x) { rect(chips, x, q.y + 20, 16, q.leg - 20 + 2, C.woodD); });
        rect(chips, q.x, q.y, q.w, 32, C.wood, 5); path(chips, 'M' + (q.x + 6) + ' ' + (q.y + 5) + 'h' + (q.w - 12), 'none', { stroke: '#e0ac77', 'stroke-width': 3 });
      });
      var back = group(scene), mid = group(scene), front = group(scene);
      // 단계 목록: 0 = 동력원, 1..n = 칸, n+1 = 부하
      var st = [], src = G507.sources[level.source], load = G507.loads[level.load];
      function add(def, pos, w, hh, idx) {
        var inS = idx ? known[idx - 1] || null : null, outS = idx <= n ? known[idx] || null : null, o = { def: def, pos: pos, inS: inS, outS: outS, g: null, ctl: null, x: pos.x, y: pos.y, w: w, h: hh };
        if (!def) { st.push(o); return; }
        o.accepted = idx === 0 || (!!inS && (idx <= n ? def.accepts.indexOf(inS.kind) >= 0 : (!arr(need.kind).length || arr(need.kind).indexOf(inS.kind) >= 0) && (!need.axis || need.axis === inS.axis)));
        var drawIn = idx === 0 ? outS : o.accepted ? inS : idx > n ? sig({ kind: arr(need.kind)[0] || 'rot', axis: need.axis || 'h', dir: need.dir || 1 }) : sig({ kind: def.accepts[0] });
        // 세로축 회전을 받는 부품은 '위에서 본 모습' 카드에 그린다(베벨·웜처럼 스스로 구분해 그리는 부품은 axisAware)
        o.top = idx > 0 && idx <= n && !def.axisAware && !!ROTARY[drawIn.kind] && drawIn.axis === 'v';
        if (o.top) { rect(back, pos.x + 5, pos.y + 2, CW - 10, 194, '#fffbe9', 14, { 'stroke-width': 2 }); rect(front, pos.x + 44, pos.y - 9, 112, 22, '#fffbe9', 11, { 'stroke-width': 1.5 }); label(front, pos.x + 100, pos.y + 7, '위에서 본 모습', { 'class': 'eng-label eng-top-tag' }); }
        o.drawIn = drawIn; o.g = group(mid, pos.x, pos.y);
        var prev = st[idx - 1], ropeIn = !!(prev && prev.ports && prev.ports.out.link === 'rope' && drawIn.kind === 'lin'); // 앞 칸에서 줄로 이어져 오는가
        topView = o.top;
        o.ctl = def.draw({ g: o.g, kit: G507.kit, W: w, H: hh, inSig: drawIn, outSig: outS, need: need, level: level, uid: ++uid, ropeIn: ropeIn }) || {};
        topView = false; o.ports = portsOf(def, drawIn, need, idx === 0, idx > n, ropeIn);
        st.push(o);
      }
      add(src, L.src, SW, 200, 0);
      for (i = 0; i < n; i++) add(G507.parts[partAt(level, a, i)], L.cells[i], CW, 200, i + 1);
      add(load, L.load, LW, 300, n + 1);
      // 연결부
      var links = [], bentShown = false;
      for (i = 0; i <= n; i++) {
        var A = st[i], B = st[i + 1], pa = A.ports ? A.ports.out : { x: 160, y: 100 }, pb = B.ports ? B.ports.in : { x: 40, y: 100 }, s = A.def && known[i] ? known[i] : null;
        var qa = { x: A.pos.x + pa.x, y: A.pos.y + pa.y, link: pa.link, gutter: 0, top: !!A.top, cell: A.pos.y, edge: A.pos.x + CW - 5 }, qb = { x: B.pos.x + pb.x, y: B.pos.y + pb.y, link: pb.link, top: !!B.top, cell: B.pos.y, edge: B.pos.x + 5 }, wrap = A.pos.row !== B.pos.row;
        if (wrap) qa.gutter = L.tables[A.pos.row].y + 46;
        var broken = S.mode === 'fail' && sim.failAt === i && sim.mismatch, show = s && A.def && B.def ? s : null;
        // 아직 모르는 연결은 점선(빈칸 안쪽까지 들어가지 않게 가장자리끼리 잇는다)
        if (!show) { if (!A.def) qa.x = A.pos.x + CW - 4; if (!B.def) qb.x = B.pos.x + 4; }
        if (show && show.axis !== (B.drawIn || show).axis && ROTARY[show.kind]) qb.y = qa.y;
        var above = show && ROTARY[show.kind] && show.axis === 'v' && !A.top && !B.top && qb.y < qa.y - 30; // 세로축을 위로 뽑을 때는 부품 뒤로
        var layer = wrap || above || pa.behind || pb.behind || !show ? back : front, lg = group(layer);
        if (broken) { // 이어지지 않는 연결: 앞쪽 토막과 ✕
          var mx = wrap ? qb.x - 46 : (qa.x + qb.x) / 2, my = wrap ? qb.y : qa.y, e = { x: wrap ? qa.x + 30 : mx - 12, y: qa.y, top: qa.top, edge: qa.edge };
          links.push(drawLink(lg, qa, e, show, false, L.W));
          var xg = group(fx, mx, my); circle(xg, 0, 0, 15, '#fff', { stroke: C.bad, 'stroke-width': 3 }); path(xg, 'M-6 -6L6 6M6 -6L-6 6', 'none', { stroke: C.bad, 'stroke-width': 5 });
        } else links.push(drawLink(lg, qa, qb, show, wrap, L.W));
        if (show && show.traits.bent && !wrap && !bentShown) { bentShown = true; label(front, B.pos.x + 105, B.pos.y + 20, '꺾인 축!', { fill: C.bad }); }
      }
      // 작업대 앞면 글씨: 이름, 작동 중에는 신호 칩
      var names = [];
      st.forEach(function (o, k) {
        if (k > n || !o.def) { names.push(null); return; }
        var fixed = k > 0 && level.chain[k - 1].part;
        names.push(label(chips, o.pos.x + o.w / 2, tableY(o), k === 0 ? src.name : fixed ? '🔒 ' + o.def.name : k > n ? loadName(level) : o.def.name, { 'class': 'eng-chip' }));
        fitText(names[k], o.w - 10);
      });
      V = { L: L, st: st, links: links, sim: sim, disp: disp, names: names, assign: a, rest: makeDrive(level, a, disp, n).step(0) };
      if (!noFrame) frame(0, 0);
      paint();
    }
    function tableY(o) { return o.pos.y + 224; }
    function paint() {
      var used = {};
      slots.forEach(function (s) {
        var i = S.slots[s]; if (i !== null) used[i] = 1;
        slotEls[s].g.setAttribute('class', 'eng-slot' + (i !== null ? ' eng-slot-filled' : '') + (S.selected !== null ? ' eng-slot-ready' : '') + (S.mode !== 'idle' ? ' eng-slot-run' : ''));
        slotEls[s].g.setAttribute('aria-label', T('빈칸 {slot}', { slot: slotName(s) }) + (i !== null ? ': ' + G507.parts[pid(i)].name : ''));
      });
      items.forEach(function (b, i) { b.classList.toggle('eng-part-sel', S.selected === i); b.classList.toggle('eng-part-used', !!used[i]); b.setAttribute('aria-pressed', S.selected === i); });
    }

    /* --- 움직임 --- */
    var D = null; // 작동 중 정보
    function prepare() {
      var sim = V.sim, upto = sim.ok || sim.failAt === n ? n : sim.failAt;
      D = { upto: upto, plan: plan(level, V.assign, sim, upto), drive: makeDrive(level, V.assign, sim, upto), q: 0, hold: 0, chip: 0, rest: null };
      D.rest = D.drive.step(0);
    }
    // 한 프레임: 위치를 진행시키고 모든 그림을 갱신한다
    function frame(t, dt) {
      var run = S.mode !== 'idle', sim = V.sim, i, pos = V.rest.slice(), upto = n, dq = 0, zero = { x: 0, phase: 0 };
      if (run) {
        upto = D.upto;
        var rate = ease(t / 0.5 + 0.12);
        if (!sim.ok && (sim.show === 'jam' || sim.show === 'weak') && !sim.mismatch) rate = t < 0.45 ? 0.7 : t < 2.6 ? Math.cos(t * 40) * 0.5 : 0; // 조금 돌다 걸림
        dq = D.plan.w * rate * dt;
        if (D.plan.end < Infinity) { // 직선 운동은 끝까지 가면 잠시 멈췄다가 처음부터 다시
          if (D.q + dq >= D.plan.end) { dq = D.plan.end - D.q; D.hold += dt; }
          if (D.hold > 1.5) { D.drive.reset(); D.q = 0; D.hold = 0; dq = 0; D.fade = 0.5; }
        }
        D.q += dq; D.pos = D.drive.step(dq, t);
        for (i = 0; i <= upto; i++) pos[i] = D.pos[i];
        D.fade = Math.max(0, (D.fade || 0) - dt); scene.setAttribute('opacity', D.fade > 0 ? f(1 - 0.7 * Math.sin(D.fade / 0.5 * PI)) : 1);
      } else scene.setAttribute('opacity', 1);
      for (i = 0; i <= n + 1; i++) {
        var o = V.st[i]; if (!o.ctl || !o.ctl.update) continue;
        var fail = run && !sim.ok && sim.failAt === i - 1, dead = run && !sim.ok && i - 1 > sim.failAt, stuck = fail && sim.mismatch;
        var xi = i === 0 ? null : stuck || !o.accepted ? zero : pos[i - 1] || zero, xo = i <= n ? pos[i] || zero : null;
        var s = { in: i === 0 ? xo.x : xi.x, out: xo ? xo.x : 0, phase: i === 0 ? xo.phase : xi.phase, outPhase: xo ? xo.phase : 0, dt: dt, mem: o.mem || (o.mem = {}), p: 0, lo: 0, hi: 0,
          mode: run && !dead && !stuck ? 'run' : 'idle', ok: run && sim.ok, show: fail ? sim.show : '', broken: !!stuck };
        if (i === n + 1 && o.drawIn && o.drawIn.kind === 'recip') { s.lo = -AMP; s.hi = AMP; }
        if (i === n + 1 && run && upto === n) {
          s.lo = D.plan.lo; s.hi = D.plan.hi;
          if (D.plan.limit) { s.p = Math.abs(pos[n].x - D.rest[n].x) / D.plan.limit; if (sim.show === 'reverse') s.p *= -0.15; if (sim.show === 'weak') s.p = Math.min(s.p, 0.06); }
          if (sim.show === 'leak' && s.p) { var u = mod(t, 2.2) / 2.2; s.p = u < 0.5 ? ease(u * 2) * 0.55 : 0.55 * (1 - ease(u * 2 - 1)); }
        }
        o.ctl.update(t, o.drawIn, o.outS, s);
      }
      V.links.forEach(function (fn, k) { fn(pos[k] ? pos[k].x : 0); });
      if (run) effects(t);
    }
    // 단계별 신호 칩, 강조 고리, 실패 말풍선
    function effects(t) {
      var sim = V.sim, last = sim.ok ? n : sim.failAt;
      while (D.chip <= n + 1 && t > 0.3 * D.chip) {
        var k = D.chip++, o = V.st[k];
        if (k <= last && k <= n && sim.signals[k] && (!G507.settings || G507.settings.get().labels)) { // 설정에서 끄면 부품 이름을 그대로 둔다
          V.names[k].textContent = chipText(sim.signals[k]); V.names[k].setAttribute('class', 'eng-chip eng-chip-on');
          var ms = sim.signals[k], marked = ROTARY[ms.kind] || ms.kind === 'lin' || ms.kind === 'recip', len = fitText(V.names[k], o.w - (marked ? 30 : 10));
          if (marked) { V.names[k].setAttribute('x', o.pos.x + o.w / 2 + 11); chipMark(V.names[k].parentNode, o.pos.x + o.w / 2 - len / 2 - 3, tableY(o) - 6, ms); }
        }
        if (sim.ok ? k <= n + 1 : k - 1 < sim.failAt) { if (o.w) rect(fx, o.pos.x + 4, o.pos.y + (k > n ? 2 : 0), o.w - 8, o.h - 4, 'none', 18, { stroke: C.green, 'stroke-width': 5, 'class': 'eng-wave' }); }
        if (!sim.ok && k - 1 === sim.failAt) {
          rect(fx, o.pos.x + 5, o.pos.y + 1, o.w - 10, o.h - 4, 'none', 18, { stroke: C.bad, 'stroke-width': 5, 'class': 'eng-badbox' });
          var text = T(sim.bubble || BUBBLE[sim.show] || BUBBLE.idle), bw = text.length * 21 + 34, cx = clamp(o.pos.x + o.w / 2, bw / 2 + 6, V.L.W - bw / 2 - 6), cy = o.pos.y + (k > n ? 22 : 4), b = el('g', { 'class': 'eng-bubble' }, fx);
          var br = rect(b, cx - bw / 2, cy - 14, bw, 38, '#fff', 12, { stroke: C.bad, 'stroke-width': 3 }), bl = label(b, cx, cy + 13, text, { 'class': 'eng-label eng-label-big', fill: C.bad });
          if (en()) { // 영어는 글자 너비를 재서 말풍선을 맞춘다
            bw = fitText(bl, V.L.W - 46) + 34; cx = clamp(o.pos.x + o.w / 2, bw / 2 + 6, V.L.W - bw / 2 - 6); set(br, { x: f(cx - bw / 2), width: f(bw) }); bl.setAttribute('x', f(cx));
          }
        }
      }
      var bad = V.st[sim.failAt + 1];
      if (!sim.ok && bad && bad.g) { // 떨림
        var a = sim.show === 'jam' || sim.show === 'weak' ? 2.2 : sim.show === 'fast' ? 3 : 0;
        place(bad.g, bad.pos.x + (t < 2.6 || sim.show === 'fast' ? a * Math.sin(t * 47) : 0), bad.pos.y + (sim.show === 'fast' ? a * Math.cos(t * 41) : 0));
      }
    }

    /* --- 작동 --- */
    function stopFail() { if (S.mode === 'fail') { S.mode = 'idle'; cancelAnimationFrame(S.raf); stage.classList.remove('eng-stage-bad'); rebuild(); emit('stop'); } }
    on(bRun, 'click', function () {
      if (S.mode === 'success') return;
      stopFail();
      if (slots.some(function (s) { return S.slots[s] === null; })) { say(T('빈칸에 부품을 모두 끼운 다음 작동해 보세요.'), 'warn'); emit('warn'); return; }
      S.attempts++; S.selected = null;
      var sim = simulate(level, assignment());
      S.mode = sim.ok ? 'success' : 'fail';
      if (sim.ok) { S.timeSec = Math.round((performance.now() - S.start) / 1000); [bHint, bReset, bRun].forEach(function (b) { b.disabled = true; }); }
      S.t = 0; S.last = 0; S.shown = false; say(T('기계를 작동하는 중…'));
      start(); emit('run');
      if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    // 작동 장면을 새로 그리고 시작(화면 폭이 바뀔 때도 다시 부른다)
    function start() { D = null; rebuild(true); prepare(); frame(0, 0); cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(loop); }
    function loop(now) {
      if (S.last && now - S.last < 30 && lowFx()) { S.raf = requestAnimationFrame(loop); return; } // 그래픽 '낮음': 초당 30장쯤만 그린다
      var dt = S.last ? Math.min(0.05, (now - S.last) / 1000) : 0, sim = V.sim; S.last = now; S.t += dt;
      frame(S.t, dt);
      if (S.mode === 'fail') {
        var at = 1 + 0.3 * sim.failAt;
        if (!S.shown && S.t > at) { S.shown = true; stage.classList.add('eng-stage-bad'); say(T(sim.fail), 'bad'); emit('fail', { stuck: (sim.show === 'jam' || sim.show === 'weak') && !sim.mismatch }); }
        if (S.t > at + 4.2) { S.mode = 'idle'; stage.classList.remove('eng-stage-bad'); rebuild(); emit('stop'); return; }
      } else {
        if (!S.shown && S.t > 3.2) { S.shown = true; celebrate(); say(T('성공! 기계가 제대로 움직여요.'), 'good'); emit('success'); }
        if (panel.hidden && S.t > 5.8) explain();
      }
      S.raf = requestAnimationFrame(loop);
    }
    function celebrate() {
      var b = h('div', 'eng-cheer', stage), col = ['#f2bd4e', '#e2604a', '#46ab9f', '#4a8fd0']; h('span', 'eng-cheer-text', h('div', 'eng-toast', stage), T('성공!'));
      var L = V.L; b.style.left = clamp((L.load.x + LW / 2) / L.W * 100, 18, 84) + '%'; b.style.top = (L.load.y + 40) / L.H * 100 + '%';
      for (var i = 0; i < (lowFx() ? 0 : 22); i++) {
        var c = h('i', 'eng-confetti', b), a = i / 22 * TAU, d = 110 + (i * 37 % 90);
        c.style.background = col[i % 4]; c.style.setProperty('--dx', Math.cos(a) * d * 1.4 + 'px'); c.style.setProperty('--dy', Math.sin(a) * d * 0.8 + 'px');
      }
    }
    function refName() {
      if (level.movementRef) return level.movementRef;
      for (var s in level.solution) { var P = G507.parts[level.solution[s]]; if (P && P.movementNo === level.movementNo) return T('507 기계 운동 #{no} {name}', { no: level.movementNo, name: P.name }); }
      for (var k in G507.parts) if (G507.parts[k].movementNo === level.movementNo) return T('507 기계 운동 #{no} {name}', { no: level.movementNo, name: G507.parts[k].name });
      return T('507 기계 운동 #{no}', { no: level.movementNo });
    }
    function explain() {
      // 보기는 남겨 둔다: 내가 끼운 부품의 이름을 다시 확인할 수 있게 표시한다
      bench.classList.add('eng-bench-done'); btns.hidden = true; panel.hidden = false;
      items.forEach(function (b, i) {
        var at = slots.filter(function (k) { return S.slots[k] === i; })[0]; b.disabled = true;
        if (at) { b.classList.add('eng-part-ok'); h('span', 'eng-part-badge', b, (slots.length > 1 && slotName(at) ? slotName(at) + ' · ' : '') + T('내가 고른 정답')); }
      });
      h('h3', 'eng-panel-title', panel, T('왜 움직였을까요?')); h('p', 'eng-panel-text', panel, level.explain);
      model3d();
      var row = h('div', 'eng-panel-row', panel);
      h('span', 'eng-panel-ref', row, panel.querySelector('.eng-model') || !level.movementNo ? '' : refName());
      var nx = h('button', 'eng-btn eng-btn-run eng-next', row, T('다음')); nx.type = 'button';
      on(nx, 'click', function () {
        if (S.sent) return; S.sent = true; nx.disabled = true;
        if (opts && opts.onResult) opts.onResult({ levelId: level.id, correct: true, attempts: S.attempts, hintsUsed: S.hints, timeSec: S.timeSec });
      });
      nx.focus({ preventScroll: true }); panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    // 실제 3D 모델(별도 뷰어)을 iframe 으로 보여 준다. 설명 패널이 열릴 때에만 만들고, unmount 때 함께 지워진다.
    function model3d() {
      var url = G507.config && G507.config.VIEWER_URL;
      if (!url || !level.movementNo) return;
      var name = refName(), box = h('div', 'eng-model', panel);
      h('h4', 'eng-model-title', box, T('실제 3D 모델로 보기 — {name}', { name: name }));
      var fr = h('iframe', 'eng-model-frame', box); fr.title = T('{name} 3D 모델', { name: name }); fr.setAttribute('loading', 'lazy'); fr.src = url + '?n=' + level.movementNo;
      h('p', 'eng-model-caption', box, T('드래그하면 돌려 볼 수 있어요'));
      // 본 사이트의 해당 507 기계 운동 페이지로 가는 링크(새 탭)
      var base = G507.config && G507.config.MM_URL !== undefined ? G507.config.MM_URL : '/#/mm/';
      if (base) {
        var a = h('a', 'eng-model-link', box, T('507 기계 운동 #{no} 자세히 보기 ↗', { no: level.movementNo }));
        a.href = base + level.movementNo; a.target = '_blank'; a.rel = 'noopener';
      }
    }
    on(bHint, 'click', function () { if (S.mode === 'success') return; stopFail(); S.hints = 1; say(T('힌트: {hint}', { hint: level.hint }), 'hint'); emit('hint'); });
    on(bReset, 'click', function () { if (S.mode === 'success') return; stopFail(); for (var k in S.slots) S.slots[k] = null; S.selected = null; say(T('부품을 골라 빈칸에 끼우세요.')); rebuild(); emit('reset'); });

    /* --- 화면 폭에 따라 한 줄 / 여러 줄 배치 --- */
    var ro = null;
    function fit() {
      var nw = root.clientWidth > 0 && root.clientWidth < 600; if (nw === S.narrow) return;
      S.narrow = nw; root.classList.toggle('eng-narrow', nw);
      if (S.mode === 'idle') rebuild(); else start();
    }
    S.narrow = root.clientWidth > 0 && root.clientWidth < 600; root.classList.toggle('eng-narrow', S.narrow); root.classList.toggle('eng-long', n > 2);
    if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(root); } else on(window, 'resize', fit);

    say(T('부품을 골라 빈칸에 끼우세요. 두 번 누르거나 끌어다 놓아도 돼요.'));
    rebuild();
    cur = { root: root, stop: function () { cancelAnimationFrame(S.raf); S.mode = 'dead'; emit('stop'); if (ro) ro.disconnect(); offs.forEach(function (fn) { fn(); }); container.textContent = ''; } };
  }
  function unmount() { if (cur) { var c = cur; cur = null; c.stop(); } }

  G507.engine = { mount: mount, unmount: unmount };
})(window.G507);
;
/* ── js/parts/gear.js ── */
/* 기계공방 507 — 기어 부품 묶음 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, ROT = ['rot', 'interm', 'osc'], PI = Math.PI, TAU = PI * 2;
  function add(d) { d.cat = d.cat || 'gear'; d.accepts = d.accepts || ROT; G.registerPart(d); }
  // 속도비 k(출력/입력)와 방향 dir 만 바꾸는 부품
  function ratio(k, dir, more) { return function (s) { return sig(s, merge({ speed: s.speed * k, force: s.force / k, dir: s.dir * dir }, more)); }; }
  function merge(a, b) { for (var q in b || {}) a[q] = b[q]; return a; }

  /* 정면 기어 여러 개가 한 줄로 맞물린 기어열. list: [{x, m, N, fill, dark}] */
  function train(cell, list) {
    list.forEach(function (o) { K.stand(cell.g, o.x, 100, 200); });
    var gs = list.map(function (o, i) { return K.gear(cell.g, { x: o.x, y: 100, m: o.m, N: o.N, fill: o.fill || (i === 0 ? C.redL : C.brass), dark: o.dark || (i === 0 ? C.red : C.brassD) }); });
    return { update: function (t, a, b, s) {
      var ang = s.in; gs[0].turn(ang);
      for (var i = 1; i < gs.length; i++) { ang = K.mesh(gs[i - 1], ang, gs[i]); gs[i].turn(ang); }
    } };
  }

  add({ id: 'spur_pair', name: '평기어 2개', movementNo: 24, desc: '똑같은 기어 두 개가 맞물려 돌아요. 빠르기는 그대로이고 방향은 반대가 돼요.',
    transform: ratio(1, -1), ports: { in: { x: 60, y: 100 }, out: { x: 140, y: 100 } },
    draw: function (c) { return train(c, [{ x: 60, m: 5, N: 16 }, { x: 140, m: 5, N: 16 }]); } });

  add({ id: 'idler_train', name: '중간 기어', movementNo: 24, desc: '기어 세 개가 나란히 맞물려요. 방향이 두 번 바뀌어 처음과 같은 방향으로 돌아요.',
    transform: ratio(1, 1), ports: { in: { x: 46, y: 100 }, out: { x: 154, y: 100 } },
    draw: function (c) { return train(c, [{ x: 46, m: 4.5, N: 12 }, { x: 100, m: 4.5, N: 12, fill: C.tealL, dark: C.teal }, { x: 154, m: 4.5, N: 12 }]); } });

  add({ id: 'gear_reduce', name: '감속 기어', movementNo: 24, desc: '작은 기어가 큰 기어를 돌려요. 4배 느려지는 대신 힘은 4배 세지고, 방향은 반대가 돼요.',
    transform: ratio(1 / 4, -1), ports: { in: { x: 30, y: 100 }, out: { x: 118, y: 100 } },
    draw: function (c) { return train(c, [{ x: 30, m: 3.52, N: 10 }, { x: 118, m: 3.52, N: 40 }]); } });

  add({ id: 'gear_increase', name: '증속 기어', movementNo: 24, desc: '큰 기어가 작은 기어를 돌려요. 4배 빨라지는 대신 힘은 4배 약해지고, 방향은 반대가 돼요.',
    transform: ratio(4, -1), ports: { in: { x: 82, y: 100 }, out: { x: 170, y: 100 } },
    draw: function (c) { return train(c, [{ x: 82, m: 3.52, N: 40 }, { x: 170, m: 3.52, N: 10 }]); } });

  add({ id: 'internal_gear', name: '내접 기어', movementNo: 34, desc: '큰 고리 안쪽의 이에 작은 기어가 맞물려요. 같은 방향으로 돌면서 2배 느리고 2배 세져요.',
    transform: ratio(1 / 2, 1), ports: { in: { x: 66, y: 100 }, out: { x: 102, y: 100, behind: true } },
    draw: function (c) {
      var g = c.g; K.stand(g, 102, 100, 200, 20);
      K.circle(g, 102, 100, 70, '#e9dfc4', { 'stroke-width': 2 });
      var ring = K.ringGear(g, { x: 102, y: 100, m: 4.5, N: 32, rim: 7 }), pin = K.gear(g, { x: 66, y: 100, m: 4.5, N: 16, fill: C.redL, dark: C.red });
      return { update: function (t, a, b, s) { pin.turn(s.in); ring.turn(K.innerMesh(pin, s.in, ring)); } };
    } });

  add({ id: 'planetary', name: '유성 기어', movementNo: 505, desc: '가운데 태양 기어를 돌리면 유성 기어 세 개가 둘레를 돌며 팔을 끌고 가요. 4배 느리고 4배 세져요. 팔의 회전은 청록색 바퀴로 나와요.',
    transform: ratio(1 / 4, 1), ports: { in: { x: 100, y: 100 }, out: { x: 178, y: 176 } },
    draw: function (c) {
      var g = c.g, m = 4.2, d = m * 12, i, carrier, sun, pl = [], hubP, outP, outMv;
      K.path(g, 'M50 160L36 200H164L150 160Z', C.steelD);
      K.circle(g, 100, 100, 76, '#dfe8ee', { 'stroke-width': 2 });
      var ring = K.ringGear(g, { x: 100, y: 100, m: m, N: 36, rim: 8, fill: C.steel });
      // 출력: 청록색 팔(캐리어)의 축에서 같은 색 벨트로 오른쪽 아래 출력 바퀴까지 1:1 로 꺼낸다 — 다음 부품은 이 바퀴에 이어진다
      K.stand(g, 178, 176, 200);
      hubP = K.pulley(g, { x: 100, y: 100, r: 15, fill: C.tealL, dark: C.teal }); outP = K.pulley(g, { x: 178, y: 176, r: 15, fill: C.tealL, dark: C.teal });
      outMv = K.belt(g, hubP, outP, {});
      carrier = K.group(g);
      for (i = 0; i < 3; i++) K.path(carrier, 'M0 0L' + d * Math.cos(i * TAU / 3) + ' ' + d * Math.sin(i * TAU / 3), 'none', { 'stroke-width': 21 });
      for (i = 0; i < 3; i++) K.path(carrier, 'M0 0L' + d * Math.cos(i * TAU / 3) + ' ' + d * Math.sin(i * TAU / 3), 'none', { stroke: C.teal, 'stroke-width': 16 });
      for (i = 0; i < 3; i++) pl.push(K.gear(g, { x: 0, y: 0, m: m, N: 12, hub: 7 }));
      sun = K.gear(g, { x: 100, y: 100, m: m, N: 12, fill: C.redL, dark: C.red });
      return { update: function (t, a, b, s) {
        var ca = s.in / 4; sun.turn(s.in); K.place(carrier, 100, 100, ca); hubP.turn(ca); outP.turn(ca); outMv(ca * 15);
        pl.forEach(function (p, i) {
          var q = ca + i * TAU / 3, me = { x: 100 + d * Math.cos(q), y: 100 + d * Math.sin(q), N: 12 }, pa = q + PI - PI / 12 + (q - s.in);
          K.place(p.g, me.x, me.y, pa);
          if (i === 0) { var step = TAU / 36, ra = q - (q - pa) * 12 / 36; ring.turn(ra - Math.round(ra / step) * step); } // 고리는 고정: 이의 위상만 맞춘다
        });
      } };
    } });

  add({ id: 'bevel', name: '베벨기어', axisAware: true, movementNo: 25, desc: '원뿔 모양 기어 두 개가 직각으로 맞물려, 도는 축을 90° 꺾어 줘요. 빠르기는 그대로예요.',
    transform: function (s) { return sig(s, { axis: s.axis === 'h' ? 'v' : 'h' }); },
    ports: function (s) { var h = { x: 100, y: 64 }, v = { x: 100, y: 168 }; return s && s.axis === 'v' ? { in: v, out: h } : { in: h, out: v }; },
    draw: function (c) {
      var g = c.g;
      K.path(g, 'M30 198V40H170V198H152V58H48V198Z', C.steel, { 'stroke-width': 2 }); K.rect(g, 48, 176, 104, 12, C.steel, 0, { 'stroke-width': 2 });
      K.shaft(g, 100, 110, 100, 190, 14);
      var low = K.bevelSide(g, { x: 100, y: 108, r: 44, h: 17, N: 16 }); K.rect(g, 82, 140, 36, 14, C.steelD, 3);
      var hi = K.gear(g, { x: 100, y: 64, m: 5, N: 16, fill: C.redL, dark: C.red });
      return { update: function (t, a, b, s) { hi.turn(s.in); low.turn(s.in); } };
    } });

  add({ id: 'worm', name: '웜과 웜기어', axisAware: true, movementNo: 31, desc: '나사 모양 웜이 한 바퀴 돌면 웜기어는 이 하나만큼만 돌아요. 16배 느리고 16배 세지며 축이 90° 바뀌고, 거꾸로는 돌지 않아요.',
    transform: function (s) { return sig(s, { speed: s.speed / 16, force: s.force * 16, axis: s.axis === 'h' ? 'v' : 'h', traits: { selfLock: true } }); },
    ports: function (s) { return s && s.axis === 'v' ? { in: { x: 46, y: 176 }, out: { x: 116, y: 100 } } : { in: { x: 26, y: 134 }, out: { x: 118, y: 166 } }; },
    draw: function (c) {
      var g = c.g, i, N = 16;
      if (c.inSig && c.inSig.axis === 'v') { // 세로로 선 웜 + 정면 웜기어
        var m = 6.6, p = PI * m, r = m * N / 2, X = 46, R = 17, cy = 100;
        K.stand(g, 116, 100, 200); var wheel = K.gear(g, { x: X + R + r, y: cy, m: m, N: N });
        K.shaft(g, X, 14, X, 192, 12); K.rect(g, X - R + 4, 40, 2 * R - 8, 120, C.redL, 3);
        var cl = K.clip(g, X - R - 6, 40, 2 * R + 12, 120), th = [];
        for (i = 0; i < 10; i++) { th.push(K.path(cl, '', 'none', { 'stroke-width': 10 })); th.push(K.path(cl, '', 'none', { stroke: C.red, 'stroke-width': 5.5 })); }
        K.rect(g, X - 15, 30, 30, 10, C.steelD, 2); K.rect(g, X - 15, 160, 30, 10, C.steelD, 2);
        return { update: function (t, a, b, s) {
          wheel.turn(PI - PI / N + s.in / N);
          var o = -p * K.mod(s.in / TAU, 1);
          th.forEach(function (n, j) { var y = cy + o + (Math.floor(j / 2) - 4) * p; n.setAttribute('d', 'M' + (X - R) + ' ' + (y + p / 2).toFixed(1) + 'L' + (X + R) + ' ' + y.toFixed(1)); });
        } };
      }
      // 앞에서 뒤로 누운 웜(비스듬히 본 모습) + 세로축 웜기어
      var dx = 0.66, dy = -0.52, m2 = 5.6, p2 = PI * m2, r2 = m2 * N / 2, Rw = 17, L = 92, cx = 26 + dx * L / 2, c0 = 134 + dy * L / 2;
      var wx = cx + Rw + r2, pr = function (x, z) { return [x + dx * z, dy * z]; };
      K.shaft(g, wx, c0 + 6, wx, 192, 14);
      K.path(g, 'M' + (wx - 30) + ' 182h60v16h-60z', C.steelD, { 'stroke-width': 2 });
      var gear = K.flatGear(g, { x: wx, y: c0, m: m2, N: N, h: 14, proj: pr });
      var ax = 'M26 134L' + (26 + dx * L) + ' ' + (134 + dy * L);
      K.path(g, ax, 'none', { 'stroke-width': 2 * Rw - 2 }); K.path(g, ax, 'none', { stroke: C.redL, 'stroke-width': 2 * Rw - 7 });
      var lines = []; for (i = 0; i < 8; i++) { lines.push(K.path(g, '', 'none', { 'stroke-width': 9 })); lines.push(K.path(g, '', 'none', { stroke: C.red, 'stroke-width': 5 })); }
      var end = K.group(g, 26, 134); K.circle(end, 0, 0, Rw - 1, C.redL); var endM = K.group(end); K.hub(endM, 8);
      return { update: function (t, a, b, s) {
        gear.turn(PI - PI / N + s.in / N); K.place(endM, 0, 0, s.in);
        var ph = K.mod(s.in / TAU, 1);
        lines.forEach(function (n, j) { // 나사산: 겉면을 따라 뒤로 나아간다
          var k = Math.floor(j / 2), d = '', q, th, z, x, y;
          for (q = 0; q <= 8; q++) {
            th = -PI * 0.71 + PI * q / 8; z = (k + ph - th / TAU) * p2 + (L / 2) % p2 - p2; if (z < 4 || z > L) continue;
            x = 26 + dx * z + Rw * Math.cos(th); y = 134 + dy * z + Rw * Math.sin(th); d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
          }
          n.setAttribute('d', d);
        });
      } };
    } });

  add({ id: 'rack_pinion', name: '랙과 피니언', movementNo: 113, accepts: ['rot', 'interm', 'osc', 'lin'], desc: '둥근 기어(피니언)가 돌면 곧은 톱니 막대(랙)가 밀려 나가요. 회전을 직선 운동으로(또는 반대로) 바꿔요.',
    transform: function (s) { return s.kind === 'lin' ? sig(s, { kind: 'rot', axis: 'h' }) : sig(s, { kind: 'lin', axis: 'h' }); },
    motion: function (x, q) { return q.in.kind === 'lin' ? x / 40 : x * 40; },
    maxIn: function (s) { return s.kind === 'lin' ? 110 : 2.75; },
    ports: function (s) { return s && s.kind === 'lin' ? { in: { x: 34, y: 88 }, out: { x: 100, y: 140 } } : { in: { x: 100, y: 140 }, out: { x: 166, y: 88 } }; },
    draw: function (c) {
      var g = c.g, lin = c.inSig && c.inSig.kind === 'lin', d = (c.inSig || {}).dir || 1;
      K.stand(g, 100, 140, 200, 16); K.rect(g, 46, 66, 108, 12, C.steelD, 3); K.path(g, 'M52 78V92M148 78V92', 'none', { 'stroke-width': 5 });
      var rk = K.rack(g, { m: 5, from: d > 0 ? -24 : 22, to: d > 0 ? 180 : 224, x0: 100 + PI * 2.5, h: 13, fill: C.brass });
      var pin = K.gear(g, { x: 100, y: 140, m: 5, N: 16, fill: C.redL, dark: C.red });
      return { update: function (t, a, b, s) { var x = lin ? s.in : s.in * 40; K.place(rk, x, 100); pin.turn(x / 40); } };
    } });

  /* 한 톱니 간헐 기어: 구동 바퀴가 1회전하면 8칸 바퀴가 1칸(45°) 돈다 */
  var IN = 8, HALF = 0.347, EPS = PI / IN; // HALF: 맞물려 있는 구간(구동각), EPS: 그동안 한쪽으로 도는 각
  function indexAngle(x) { // 구동각 x → 종동각(반대 방향)
    var d = x / TAU, k = Math.floor(d + 0.5), r = (d - k) * TAU, e = Math.abs(r) >= HALF ? EPS * (r > 0 ? 1 : -1) : Math.asin(45 * Math.sin(r) / 40);
    return -(k * 2 * EPS + e);
  }
  add({ id: 'intermittent_gear', name: '한 톱니 간헐 기어', movementNo: 68, accepts: ['rot'], desc: '이가 하나뿐인 바퀴가 한 바퀴 돌 때마다 옆 바퀴를 한 칸만 돌려요. 돌다 멈추다를 되풀이하고, 방향은 반대예요.',
    transform: function (s) { return sig(s, { kind: 'interm', dir: -s.dir, speed: s.speed / IN, force: s.force * IN }); },
    motion: function (x) { return indexAngle(x - PI); },
    ports: { in: { x: 56, y: 100 }, out: { x: 136, y: 100 } },
    draw: function (c) {
      var g = c.g, i, a, pts = [];
      K.stand(g, 56, 100, 200); K.stand(g, 136, 100, 200);
      var drv = K.group(g), big = K.group(g);
      K.path(drv, 'M28 -8L44 -5Q50 0 44 5L28 8Z', C.red); K.circle(drv, 0, 0, 35, C.redL); K.circle(drv, 0, 0, 24, C.red, { 'stroke-width': 2 }); K.hub(drv, 9);
      for (i = 0; i < IN; i++) [[0.17, 26], [0.2, 42.5], [TAU / IN - 0.2, 42.5], [TAU / IN - 0.17, 26]].forEach(function (q) { a = i * TAU / IN + q[0]; pts.push([q[1] * Math.cos(a), q[1] * Math.sin(a)]); });
      K.path(big, K.toPath(pts), C.brass); K.circle(big, 0, 0, 20, C.brassD, { 'stroke-width': 2 }); K.hub(big, 9); K.circle(big, 0, -33, 3.5, C.ink, { stroke: 'none' });
      // 톱니 홈(각도 0 방향)이 구동 바퀴 쪽(π)을 향할 때가 맞물림의 한가운데
      return { update: function (t, x, y, s) { K.place(drv, 56, 100, s.in - PI); K.place(big, 136, 100, indexAngle(s.in - PI) + PI); } };
    } });
})(window.G507);
;
/* ── js/parts/belt.js ── */
/* 기계공방 507 — 벨트·체인·축 이음 부품 묶음 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, ROT = ['rot', 'interm', 'osc'], PI = Math.PI, TAU = PI * 2;
  function add(d) { d.cat = d.cat || 'belt'; d.accepts = d.accepts || ROT; G.registerPart(d); }
  var FAR = { in: { x: 42, y: 100 }, out: { x: 158, y: 100 } };
  function twoPulleys(c, cross) {
    var g = c.g; K.stand(g, 42, 100, 200); K.stand(g, 158, 100, 200);
    var a = K.pulley(g, { x: 42, y: 100, r: 31, fill: C.redL, dark: C.red }), b = K.pulley(g, { x: 158, y: 100, r: 31 }), mv = K.belt(g, a, b, { cross: cross });
    return { update: function (t, i, o, s) { a.turn(s.in); b.turn(cross ? -s.in : s.in); mv(s.in * 31); } };
  }

  add({ id: 'belt_open', name: '열린 벨트', movementNo: 1, desc: '멀리 떨어진 두 바퀴에 벨트를 둥글게 걸어요. 같은 방향, 같은 빠르기로 돌아요.',
    transform: function (s) { return sig(s, {}); }, ports: FAR, draw: function (c) { return twoPulleys(c, false); } });

  add({ id: 'belt_cross', name: '엇걸이 벨트', movementNo: 2, desc: '벨트를 8자로 꼬아 걸어요. 멀리 떨어진 바퀴를 반대 방향으로 돌려요.',
    transform: function (s) { return sig(s, { dir: -s.dir }); }, ports: FAR, draw: function (c) { return twoPulleys(c, true); } });

  add({ id: 'step_pulley', name: '계단 풀리', movementNo: 8, desc: '지름이 계단처럼 다른 풀리예요. 작은 쪽에서 큰 쪽으로 벨트를 걸어 2배 느리고 2배 세게, 같은 방향으로 돌려요.',
    transform: function (s) { return sig(s, { speed: s.speed / 2, force: s.force * 2 }); }, ports: { in: { x: 46, y: 100 }, out: { x: 148, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 46, 100, 200); K.stand(g, 148, 100, 200);
      var a = K.group(g), b = K.group(g);
      K.circle(a, 0, 0, 43, C.redL); K.circle(a, 0, 0, 33, '#ea8070'); K.circle(a, 0, 0, 21, C.red); K.path(a, 'M0 -37V-41', 'none', { 'stroke-width': 4 });
      K.circle(b, 0, 0, 44, C.brass); K.circle(b, 0, 0, 34, C.brassD, { 'stroke-width': 2 });
      for (var i = 0; i < 5; i++) K.circle(b, 21 * Math.cos(i * TAU / 5), 21 * Math.sin(i * TAU / 5), 7, C.hole, { 'stroke-width': 2 });
      K.hub(b, 9);
      var mv = K.belt(g, { x: 46, y: 100, r: 20 }, { x: 148, y: 100, r: 40 }), h = K.group(g); K.hub(h, 8);
      return { update: function (t, x, y, s) { K.place(a, 46, 100, s.in); K.place(h, 46, 100, s.in); K.place(b, 148, 100, s.in / 2); mv(s.in * 20); } };
    } });

  add({ id: 'chain_drive', name: '체인과 스프로킷', movementNo: 254, desc: '톱니바퀴의 이가 체인 고리에 걸려요. 힘이 세도 미끄러지지 않고, 멀리까지 같은 방향으로 돌려요.',
    transform: function (s) { return sig(s, { traits: { noSlip: true } }); }, ports: { in: { x: 42, y: 100 }, out: { x: 156, y: 100 } },
    draw: function (c) {
      var g = c.g, N = 12, D = 114, p = D / 7, r = p * N / TAU, L = 2 * D + TAU * r, n = Math.round(L / p), i, pins = [], links = [];
      K.stand(g, 42, 100, 200); K.stand(g, 156, 100, 200);
      function sprocket(x, f, d) {
        var q = K.group(g), pts = [];
        for (var i = 0; i < N; i++) [[0, r - 5], [0.11, r - 3], [0.2, r + 5], [TAU / N - 0.2, r + 5], [TAU / N - 0.11, r - 3]].forEach(function (v) { var a = i * TAU / N + v[0]; pts.push([v[1] * Math.cos(a), v[1] * Math.sin(a)]); });
        K.path(q, K.toPath(pts), f, { 'stroke-width': 2 }); K.circle(q, 0, 0, r - 11, d, { 'stroke-width': 2 }); K.hub(q, 8); return function (a) { K.place(q, x, 100, a); };
      }
      var a = sprocket(42, C.redL, C.red), b = sprocket(156, C.brass, C.brassD);
      function at(s) { s = K.mod(s, L); // 왼쪽 바퀴 위에서 시작해 시계 방향으로 한 바퀴
        if (s < D) return [42 + s, 100 - r]; s -= D; if (s < PI * r) return [156 + r * Math.sin(s / r), 100 - r * Math.cos(s / r)]; s -= PI * r;
        if (s < D) return [156 - s, 100 + r]; s -= D; return [42 - r * Math.sin(s / r), 100 + r * Math.cos(s / r)]; }
      for (i = 0; i < n; i++) links.push(K.path(g, '', 'none', { stroke: i % 2 ? C.belt : '#6c7a88', 'stroke-width': 6 }));
      for (i = 0; i < n; i++) pins.push(K.circle(g, 0, 0, 2.6, C.paper, { 'stroke-width': 1.6 }));
      return { update: function (t, x, y, s) {
        a(s.in); b(s.in);
        for (var i = 0; i < n; i++) { var u = at(s.in * r + i * p), v = at(s.in * r + (i + 1) * p); links[i].setAttribute('d', 'M' + u[0].toFixed(1) + ' ' + u[1].toFixed(1) + 'L' + v[0].toFixed(1) + ' ' + v[1].toFixed(1)); K.set(pins[i], { cx: u[0].toFixed(1), cy: u[1].toFixed(1) }); }
      } };
    } });

  add({ id: 'friction_wheel', name: '마찰 바퀴', cat: 'belt', movementNo: 32, desc: '톱니 없이 맞닿은 두 바퀴가 마찰로 돌아요. 방향은 반대예요. 힘이 2보다 크면 미끄러져요.',
    transform: function (s) { return s.force > 2 ? { fail: '마찰 바퀴가 큰 힘을 견디지 못하고 미끄러졌어요. 톱니나 체인처럼 꽉 물리는 부품이 필요해요.', show: 'slip' } : sig(s, { dir: -s.dir }); },
    ports: { in: { x: 58, y: 100 }, out: { x: 142, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 58, 100, 200); K.stand(g, 142, 100, 200);
      function wheel(x, f) { var q = K.group(g); K.circle(q, 0, 0, 41, C.belt); K.circle(q, 0, 0, 33, f, { 'stroke-width': 2 }); for (var i = 0; i < 5; i++) K.circle(q, 20 * Math.cos(i * TAU / 5), 20 * Math.sin(i * TAU / 5), 6.5, C.hole, { 'stroke-width': 2 }); K.hub(q, 9); K.path(q, 'M0 -35V-39', 'none', { stroke: '#fff', 'stroke-width': 4 }); return function (a) { K.place(q, x, 100, a); }; }
      var a = wheel(58, C.redL), b = wheel(142, C.brass), smoke = K.particles(g, 5, '#9aa6b0', 6, function (u, i) { return [100 + (i - 2) * 8 * u, 88 - 50 * u]; }, 1);
      return { update: function (t, x, y, s) { var slip = s.show === 'slip'; a(s.in); b(slip ? -s.in * 0.06 : -s.in); smoke(t, slip); } };
    } });

  add({ id: 'universal_joint', name: '유니버설 조인트', movementNo: 50, desc: '십자 모양 이음매예요. 두 축이 비스듬히 꺾여 있어도 회전을 그대로 이어 줘요.',
    transform: function (s) { return sig(s, { traits: { bent: false } }); }, ports: { in: { x: 30, y: 142 }, out: { x: 170, y: 76 } },
    draw: function (c) {
      var g = c.g, J = { x: 96, y: 80 }, A = { x: 30, y: 142 }, B = { x: 170, y: 76 }, w = 16;
      K.stand(g, 52, 124, 200); K.stand(g, 144, 80, 200);
      function dir(P) { var D = Math.hypot(P.x - J.x, P.y - J.y); return { x: (P.x - J.x) / D, y: (P.y - J.y) / D }; }
      var da = dir(A), db = dir(B);
      var ta = K.spinShaft(g, A.x, A.y, J.x + da.x * 32, J.y + da.y * 32, w), tb = K.spinShaft(g, B.x, B.y, J.x + db.x * 32, J.y + db.y * 32, w);
      function fork(color) { var o = K.path(g, '', 'none', { 'stroke-width': 14 }), i = K.path(g, '', 'none', { stroke: color, 'stroke-width': 9 }); return function (d) { o.setAttribute('d', d); i.setAttribute('d', d); }; }
      var fb = fork(C.brass), cr = K.path(g, '', 'none', { 'stroke-width': 7 }), fa = fork(C.redL); K.circle(g, J.x, J.y, 6, C.steel, { "stroke-width": 2 });
      function prongs(d, k) { var nx = -d.y * 21 * k, ny = d.x * 21 * k, f = function (v) { return v.toFixed(1); }; return { d: 'M' + f(J.x + nx) + ' ' + f(J.y + ny) + 'L' + f(J.x + nx + d.x * 24) + ' ' + f(J.y + ny + d.y * 24) + 'L' + f(J.x - nx + d.x * 24) + ' ' + f(J.y - ny + d.y * 24) + 'L' + f(J.x - nx) + ' ' + f(J.y - ny), c: 'M' + f(J.x + nx) + ' ' + f(J.y + ny) + 'L' + f(J.x - nx) + ' ' + f(J.y - ny) }; }
      return { update: function (t, x, y, s) { ta(s.in); tb(s.in); var p = prongs(da, Math.cos(s.in + 0.5)), q = prongs(db, Math.sin(s.in + 0.5)); fa(p.d); fb(q.d); cr.setAttribute('d', p.c + q.c); } };
    } });

  add({ id: 'clutch', name: '마찰 클러치', clutch: true, cat: 'tool', movementNo: 47, desc: '마주 보는 두 원판을 붙이면 함께 돌고, 떼면 헛돌아요. 모터를 끄지 않고도 기계를 켜고 끌 수 있어요.',
    transform: function (s) { return sig(s, { traits: { switchable: true } }); }, ports: { in: { x: 34, y: 134 }, out: { x: 170, y: 62 } },
    draw: function (c) {
      var g = c.g, ux = 0.884, uy = -0.468; // 축 방향(앞 → 뒤)
      K.stand(g, 150, 74, 200); K.stand(g, 50, 128, 200);
      var tb = K.spinShaft(g, 170, 62, 112, 93, 14);
      function disc(f, d, n) { var q = K.group(g), i; K.circle(q, 7 * ux, 7 * uy, 41, d); K.circle(q, 0, 0, 41, f); var m = K.group(q); K.circle(m, 0, 0, 29, d, { 'stroke-width': 2 }); for (i = 0; i < n; i++) K.circle(m, 20 * Math.cos(i * TAU / n), 20 * Math.sin(i * TAU / n), 5.5, C.hole, { 'stroke-width': 2 }); return { g: q, m: m }; }
      var b = disc(C.brass, C.brassD, 4), a = disc(C.redL, C.red, 4), ta = K.spinShaft(g, 34, 134, 74, 113, 14);
      var lever = K.group(g); K.path(lever, 'M0 0L0 64', 'none', { 'stroke-width': 11 }); K.path(lever, 'M0 0L0 64', 'none', { stroke: C.teal, 'stroke-width': 6 }); K.circle(lever, 0, 0, 9, C.teal);
      var tag = K.label(g, 100, 186, '', { 'font-size': 17 });
      return { update: function (t, x, y, s) {
        var on = s.mode === 'run' ? (s.ok ? K.clutchGain(t) : 1) * K.ease(t / 0.35) : 0, gap = 22 * (1 - on),
            word = s.mode === 'run' && s.ok ? (on > 0.5 ? '이음 → 돌아요' : '끊음 → 멈춰요') : '';
        if (tag.textContent !== word) { tag.textContent = word; tag.setAttribute('fill', on > 0.5 ? C.green : C.bad); }
        var px = 105 - 9 * ux - gap * ux, py = 97 - 9 * uy - gap * uy;
        K.place(b.g, 105, 97); K.place(a.g, px, py); K.place(a.m, 0, 0, s.in); K.place(b.m, 0, 0, s.out); ta(s.in); tb(s.out); lever.setAttribute('transform', 'translate(' + (px - 30).toFixed(1) + ' 36) rotate(' + (gap * 0.5 - 14).toFixed(1) + ')');
      } };
    } });

  add({ id: 'flywheel', name: '플라이휠', cat: 'crank', movementNo: 145, desc: '무겁고 큰 바퀴예요. 한번 돌면 계속 돌려고 해서, 들쭉날쭉한 회전을 고르게 만들어 줘요.',
    transform: function (s) { return sig(s, { traits: { smooth: true } }); }, ports: { in: { x: 100, y: 96 }, out: { x: 100, y: 96, behind: true } },
    draw: function (c) {
      var g = c.g, w, i; K.stand(g, 100, 96, 200, 24); w = K.group(g);
      K.path(w, 'M84 0A84 84 0 1 1 -84 0A84 84 0 1 1 84 0ZM62 0A62 62 0 1 0 -62 0A62 62 0 1 0 62 0Z', C.steelD, { 'fill-rule': 'evenodd' });
      for (i = 0; i < 6; i++) K.path(w, 'M12 -5L63 -4V4L12 5Z', C.steel, { transform: 'rotate(' + i * 60 + ')', 'stroke-width': 2 });
      K.circle(w, 0, 0, 16, C.brass); K.hub(w, 9); K.circle(w, 0, -73, 4, C.red, { 'stroke-width': 1.5 });
      return { update: function (t, x, y, s) { K.place(w, 100, 96, s.in); } };
    } });
})(window.G507);
;
/* ── js/parts/pulley.js ── */
/* 기계공방 507 — 도르래·드럼 부품 묶음
 * 줄은 당길 수만 있으므로, 들어오는 직선 운동의 방향(dir)에 따라 그림의 배치를 바꾼다.
 *   dir -1: 왼쪽에서 줄을 당긴다(손으로 당기기·추)   dir +1: 왼쪽에서 막대가 밀고 들어온다 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, LIN = ['lin'], PI = Math.PI, TAU = PI * 2;
  function add(d) { d.cat = 'pulley'; d.accepts = d.accepts || LIN; G.registerPart(d); }
  function dirOf(s) { return s && s.dir > 0 ? 1 : -1; }
  function drawDir(c) { return c.icon ? -1 : dirOf(c.inSig); }
  function r1(v) { return Math.round(v * 10) / 10; }
  // 무늬가 있는 줄. 경로는 '줄에 붙어 움직이지 않는 끝'에서 시작해야 무늬가 줄과 함께 움직인다
  function cord(p) {
    var a = K.path(p, '', 'none', { stroke: C.ink, 'stroke-width': 7.5 }), b = K.path(p, '', 'none', { stroke: C.rope, 'stroke-width': 5 }), m = K.path(p, '', 'none', { stroke: '#f3dcb6', 'stroke-width': 2.4, 'stroke-dasharray': '7 11', 'stroke-linecap': 'butt' });
    return function (d) { a.setAttribute('d', d); b.setAttribute('d', d); m.setAttribute('d', d); };
  }
  // 좌우를 뒤집은 그룹
  function mirror(g) { var q = K.group(g); q.setAttribute('transform', 'translate(200 0) scale(-1 1)'); return q; }
  function rail(g, x1, x2, y) { [x1 + 8, x2 - 8].forEach(function (x) { K.path(g, 'M' + x + ' ' + y + 'V200', 'none', { 'stroke-width': 7 }); K.path(g, 'M' + x + ' ' + y + 'V199', 'none', { stroke: C.steelD, 'stroke-width': 3 }); }); K.rect(g, x1, y, x2 - x1, 8, C.steelD, 2, { 'stroke-width': 2 }); }
  function roller(g, x, y) { K.circle(g, x, y, 6, C.steel, { 'stroke-width': 2 }); K.circle(g, x, y, 1.6, C.ink, { stroke: 'none' }); }
  // 줄의 자유로운 끝: 높이 T 의 가로줄이 왼쪽 모서리 도르래를 돌아 (10, y) 로 나간다
  function tail(T, y) { return 'H26A8 8 0 0 0 18 ' + (T + 8) + 'V' + (y - 8) + 'A8 8 0 0 1 10 ' + y; }
  function tailRollers(g, T, y) { K.path(g, 'M26 ' + (T + 8) + 'V200', 'none', { 'stroke-width': 9 }); K.path(g, 'M26 ' + (T + 8) + 'V199', 'none', { stroke: C.steel, 'stroke-width': 5 }); K.path(g, 'M10 ' + (y - 8) + 'H26', 'none', { 'stroke-width': 5 }); roller(g, 26, T + 8); roller(g, 10, y - 8); }

  /* ---------- 고정 도르래: 줄이 바퀴를 반 바퀴 감아 방향만 바뀐다 ---------- */
  var FX = 72;
  add({ id: 'fixed_pulley', name: '고정 도르래', movementNo: 12, desc: '제자리에 고정된 바퀴에 줄을 걸어요. 힘은 그대로이고, 당기는 방향만 반대로 바꿔 줘요.',
    transform: function (s) { return sig(s, { dir: -s.dir }); }, maxIn: FX,
    ports: function (s) { return dirOf(s) < 0 ? { in: { x: 10, y: 104, link: 'rope' }, out: { x: 176, y: 106 } } : { in: { x: 24, y: 104 }, out: { x: 190, y: 100, link: 'rope' } }; },
    draw: function (c) {
      var d = drawDir(c), g = d < 0 ? c.g : mirror(c.g), yr = d < 0 ? 104 : 100, yb = d < 0 ? 106 : 104, X = 146, Y = 62, R = 26;
      K.stand(g, X, Y, 200, 16); rail(g, 32, 136, 118); tailRollers(g, Y - R, yr);
      var bar = K.rod(g, { w: 12 }), p = K.pulley(g, { x: X, y: Y, r: R }), line = cord(g), sled = K.group(g);
      K.rect(sled, -9, 82, 18, 36, C.redL, 4); K.circle(sled, 0, 88, 3.5, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var u0 = d < 0 ? 0 : FX, u = d < 0 ? -s.in : FX - s.in, x = 46 + u; if (c.icon) u = u0 = 0, x = 62;
        K.place(sled, x, 0); bar(x, yb, 176 + u - u0, yb); p.turn(-u / R);
        line('M' + r1(x) + ' ' + (Y + R) + 'H' + X + 'A' + R + ' ' + R + ' 0 0 0 ' + X + ' ' + (Y - R) + tail(Y - R, yr));
      } };
    } });

  /* ---------- 움직도르래: 바퀴가 짐과 함께 움직인다. 줄 두 가닥이 나누어 당긴다 ---------- */
  add({ id: 'movable_pulley', name: '움직도르래', movementNo: 13, desc: '바퀴가 짐과 함께 움직여요. 줄 두 가닥이 짐을 나누어 당겨서 힘이 2배가 되고, 짐은 줄의 절반 빠르기로 움직여요.',
    transform: function (s) { return sig(s, { speed: s.speed / 2, force: s.force * 2 }); }, maxIn: 88,
    ports: function (s) { return dirOf(s) < 0 ? { in: { x: 10, y: 104, link: 'rope' }, out: { x: 186, y: 100, link: 'rope' } } : { in: { x: 20, y: 124 }, out: { x: 180, y: 82 } }; },
    draw: function (c) {
      var g = c.g, d = drawDir(c), R = 22, Y = 82, p, line, cart, out, bar, lug;
      if (d < 0) {
        rail(g, 42, 190, 150); K.stand(g, 24, 46, 200, 12); K.rect(g, 14, 50, 20, 20, C.red, 3); // 줄의 한쪽 끝은 기둥에 묶여 있다
        out = cord(g); cart = K.group(g); K.path(cart, 'M-12 -4L-22 54H46V10L10 -12Z', C.teal); K.circle(cart, -8, 60, 7, C.steel, { 'stroke-width': 2 }); K.circle(cart, 32, 60, 7, C.steel, { 'stroke-width': 2 }); K.circle(cart, 46, 18, 5, C.paper, { 'stroke-width': 2 });
        p = K.pulley(g, { x: 0, y: Y, r: R }); line = cord(g); K.circle(g, 26, 60, 4.5, C.paper, { 'stroke-width': 2 });
        return { update: function (t, a, b, s) {
          var x = 124 + s.in / 2; K.place(cart, x, Y); K.place(p.g, x, Y, -s.in / 2 / R);
          line('M26 60H' + r1(x) + 'A' + R + ' ' + R + ' 0 0 1 ' + r1(x) + ' 104H10'); out('M' + r1(x + 48) + ' 100H190');
        } };
      }
      K.stand(g, 182, 46, 200, 12); K.rect(g, 172, 50, 20, 20, C.red, 3); K.stand(g, 30, 124, 200, 12);
      bar = K.rod(g, { w: 12 }); out = K.rod(g, { w: 12, color: C.tealL }); p = K.pulley(g, { x: 0, y: Y, r: R }); line = cord(g); lug = K.group(g); K.rect(lug, -7, 97, 14, 35, C.redL, 3); K.circle(lug, 0, 104, 3.5, C.paper, { 'stroke-width': 2 });
      K.circle(g, 174, 60, 4.5, C.paper, { 'stroke-width': 2 }); K.rect(g, 22, 114, 16, 20, C.steelD, 3, { 'stroke-width': 2 });
      var hub = K.circle(g, 0, Y, 7, C.tealL, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var x = 42 + s.in / 2, f = 84 + s.in; K.place(p.g, x, Y, s.in / 2 / R); K.set(hub, { cx: r1(x) }); K.place(lug, f, 0); bar(20 + s.in, 124, f, 124); out(x, Y, 180 + s.in / 2, Y);
        line('M174 60H' + r1(x) + 'A' + R + ' ' + R + ' 0 0 0 ' + r1(x) + ' 104H' + r1(f));
      } };
    } });

  /* ---------- 복활차: 고정 블록과 움직이는 블록 사이를 줄 4가닥이 오간다 ---------- */
  var BF = [28, 14], BM = [21, 8], BX = 156, BY = 62; // 고정/움직 블록의 바퀴 반지름
  function reeve(xm, k) { // 고정 블록의 고리(매인 끝)에서 시작해 자유로운 끝으로
    var w = k > 0 ? 0 : 1;
    function A(r, x, y) { return 'A' + r + ' ' + r + ' 0 0 ' + w + ' ' + x + ' ' + y; }
    return 'M' + BX + ' ' + BY + 'L' + xm + ' ' + (BY - 8 * k) + A(8, xm, BY + 8 * k) + 'L' + BX + ' ' + (BY + 14 * k) + A(14, BX, BY - 14 * k) + 'L' + xm + ' ' + (BY - 21 * k) + A(21, xm, BY + 21 * k) + 'L' + BX + ' ' + (BY + 28 * k) + A(28, BX, BY - 28 * k);
  }
  add({ id: 'block_tackle', name: '복활차', movementNo: 14, desc: '고정 도르래와 움직도르래를 여러 개 묶었어요. 줄 네 가닥이 함께 당겨 힘이 4배! 대신 4배 느리고 방향은 반대예요.',
    transform: function (s) { return sig(s, { dir: -s.dir, speed: s.speed / 4, force: s.force * 4 }); },
    maxIn: function (s) { return dirOf(s) < 0 ? 148 : 104; },
    ports: function (s) { return dirOf(s) < 0 ? { in: { x: 10, y: 104, link: 'rope' }, out: { x: 176, y: 106 } } : { in: { x: 20, y: 110 }, out: { x: 192, y: 100, link: 'rope' } }; },
    draw: function (c) {
      var d = drawDir(c), g = d < 0 ? c.g : mirror(c.g), k = d < 0 ? 1 : -1, bar, sled, out;
      K.stand(g, BX, BY, 200, 18); rail(g, 30, 140, 118);
      if (d < 0) tailRollers(g, BY - 28, 104);
      bar = K.rod(g, { w: 12 });
      var f1 = K.pulley(g, { x: BX, y: BY, r: BF[0] }), f2 = K.pulley(g, { x: BX, y: BY, r: BF[1], fill: C.redL, dark: C.red });
      if (d > 0) { K.path(g, 'M22 70V200', 'none', { 'stroke-width': 9 }); K.path(g, 'M22 70V199', 'none', { stroke: C.steel, 'stroke-width': 5 }); K.path(g, 'M8 92H22', 'none', { 'stroke-width': 5 }); roller(g, 22, 70); roller(g, 8, 92); out = cord(g); } // 나가는 줄의 안내 도르래
      sled = K.group(g); if (d < 0) { K.path(sled, 'M-8 0L-10 56H10L8 0Z', C.teal); }
      var m1 = K.pulley(g, { x: 0, y: BY, r: BM[0], fill: C.tealL, dark: C.teal }), m2 = K.pulley(g, { x: 0, y: BY, r: BM[1], fill: C.redL, dark: C.red }), line = cord(g), lug = K.group(g);
      if (d > 0) { K.rect(lug, -7, 84, 14, 34, C.redL, 3); K.circle(lug, 0, 90, 3.5, C.paper, { 'stroke-width': 2 }); }
      K.circle(g, BX, BY, 4, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var m = d < 0 ? -s.in / 4 : s.in / 4, xm = r1((d < 0 ? 52 : 54) + (c.icon ? 8 : m)), q = -k * m / 7, fx;
        f1.turn(4 * -k * m / 28); f2.turn(q); K.place(m1.g, xm, BY, q); K.place(m2.g, xm, BY, -k * m / 8); K.place(sled, xm, BY);
        if (d < 0) { bar(xm, 106, 176 + m, 106); line(reeve(xm, k) + tail(BY - 28, 104)); }
        else { fx = 130 - s.in; K.place(lug, fx, 0); bar(fx, 110, 180 - s.in, 110); line(reeve(xm, k) + 'H' + r1(fx)); out('M' + xm + ' ' + BY + 'H22A8 8 0 0 0 14 70V92A8 8 0 0 1 6 100'); }
      } };
    } });

  /* ---------- 드럼과 밧줄: 돌면 밧줄이 감긴다 ---------- */
  var DR = 24;
  add({ id: 'winch_drum', name: '드럼과 밧줄', movementNo: 134, accepts: ['rot', 'interm', 'osc'], desc: '둥근 통(드럼)이 돌면서 밧줄을 감아요. 회전을 잡아당기는 직선 운동으로 바꿔요.',
    transform: function (s) { return sig(s, { kind: 'lin', axis: 'h' }); },
    motion: function (x) { return x * DR; },
    maxIn: function (s) { return dirOf(s) > 0 ? 66 / DR : 104 / DR; },
    ports: function (s) { return dirOf(s) > 0 ? { in: { x: 38, y: 92 }, out: { x: 178, y: 72 } } : { in: { x: 52, y: 124 }, out: { x: 186, y: 100, link: 'rope' } }; },
    draw: function (c) {
      var g = c.g, d = dirOf(c.inSig), X = d > 0 ? 38 : 52, Y = d > 0 ? 92 : 124, i, bar, sled, p, line, drum;
      K.stand(g, X, Y, 200, 18); if (d > 0) { K.stand(g, 158, 102, 200, 14); K.stand(g, 176, 72, 200, 10); bar = K.rod(g, { w: 12 }); p = K.pulley(g, { x: 158, y: 102, r: 14, fill: C.steel, dark: C.steelD }); }
      drum = K.group(g); K.circle(drum, 0, 0, DR + 9, C.woodD); K.circle(drum, 0, 0, DR + 4, C.rope, { 'stroke-width': 2 }); K.circle(drum, 0, 0, DR, 'none', { stroke: '#f3dcb6', 'stroke-width': 2.4, 'stroke-dasharray': '7 11' });
      line = cord(g); var face = K.group(g); K.circle(face, 0, 0, DR - 5, C.wood, { 'stroke-width': 2 });
      for (i = 0; i < 4; i++) K.circle(face, 11.5 * Math.cos(i * TAU / 4 + PI / 4), 11.5 * Math.sin(i * TAU / 4 + PI / 4), 3, C.hole, { 'stroke-width': 1.5 }); K.hub(face, 6);
      if (d > 0) { sled = K.group(g); K.rect(sled, -8, 64, 16, 30, C.redL, 3); K.circle(sled, 0, 88, 3.5, C.paper, { 'stroke-width': 2 }); K.rect(g, 168, 62, 16, 20, C.steelD, 3, { 'stroke-width': 2 }); }
      return { update: function (t, a, b, s) {
        var x = s.in * DR; K.place(drum, X, Y, s.in); K.place(face, X, Y, s.in);
        // 시계 방향: 아래쪽으로 감기며, 오른쪽 도르래를 돌아온 줄이 붉은 물림쇠를 오른쪽으로 끈다
        if (d > 0) { var k = 80 + x; K.place(sled, k, 0); bar(k, 72, 178 + x, 72); p.turn(x / 14); line('M' + r1(k) + ' 88H158A14 14 0 0 1 158 116H' + X); }
        else line('M' + r1(190 + x + 110) + ' 100H190H' + X); // 반시계 방향: 위쪽으로 감기며 줄을 왼쪽으로 당긴다
      } };
    } });
})(window.G507);
;
/* ── js/parts/crank.js ── */
/* 기계공방 507 — 크랭크·링크 부품 묶음 (새 부품은 맨 아래 '여기에 추가' 자리에 이어서 쓴다) */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, PI = Math.PI;
  function add(d) { d.cat = d.cat || 'crank'; G.registerPart(d); }

  /* 크랭크 핀 반지름 R, 연결봉 길이 L. 크랭크 각 a 일 때 미끄럼 블록이 가운데에서 벗어난 거리 */
  var R = 28, L = 84;
  function slide(a) { return R * Math.cos(a) + Math.sqrt(L * L - R * R * Math.sin(a) * Math.sin(a)) - L; }
  function counterDisc(g, r, f, d) { var q = K.group(g); K.circle(q, 0, 0, r, f); K.path(q, 'M-' + (r - 3) + ' 0A' + (r - 3) + ' ' + (r - 3) + ' 0 0 1 -8 -' + (r - 4) + 'L-8 ' + (r - 4) + 'A' + (r - 3) + ' ' + (r - 3) + ' 0 0 1 -' + (r - 3) + ' 0Z', d, { 'stroke-width': 2 }); K.hub(q, 9); return q; }
  var A0 = -PI / 2; // 작동 전 크랭크 핀은 맨 위

  add({ id: 'crank_slider', name: '크랭크와 연결봉', accepts: ['rot'], movementNo: 92, desc: '도는 원판의 핀이 연결봉을 밀고 당겨요. 회전을 앞뒤로 오가는 왕복 운동으로 바꿔요.',
    transform: function (s) { return sig(s, { kind: 'recip', axis: 'h', dir: 1 }); },
    motion: function (x) { return { x: slide(x + A0), phase: x + A0 }; },
    ports: { in: { x: 48, y: 100 }, out: { x: 164, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 48, 100, 200); K.path(g, 'M96 126H186V134H96ZM104 134V200M178 134V200', C.steelD); K.path(g, 'M96 66H186V74H96Z', C.steelD);
      var disc = counterDisc(g, 41, C.redL, C.red), bar = K.rod(g, { w: 12 }), block = K.group(g), rod = K.rod(g, { w: 15, color: C.brass }), pin = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 }), pin2;
      K.rect(block, -15, -24, 30, 48, C.steel, 4); pin2 = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      return { update: function (t, i, o, s) {
        var a = s.in + A0, px = 48 + R * Math.cos(a), py = 100 + R * Math.sin(a), sx = 48 + L + slide(a);
        K.place(disc, 48, 100, a); rod(px, py, sx, 100); K.place(block, sx, 100); bar(sx, 100, 164 + slide(a), 100);
        K.set(pin, { cx: px, cy: py }); K.set(pin2, { cx: sx, cy: 100 });
      } };
    } });

  add({ id: 'crank_flywheel', name: '크랭크와 플라이휠', accepts: ['recip'], movementNo: 145, desc: '왕복하는 막대가 크랭크를 밀어 무거운 바퀴를 돌려요. 바퀴의 관성이 사점을 넘겨 줘서 계속 고르게 돌아요.',
    transform: function (s) { return sig(s, { kind: 'rot', axis: 'h', dir: 1, traits: { smooth: true } }); },
    motion: function (x, q) { return q.phase + PI / 2; }, // 왕복 위상 = 크랭크 각
    ports: { in: { x: 22, y: 100 }, out: { x: 130, y: 100, behind: true } },
    draw: function (c) {
      var g = c.g, X = 130, i; K.stand(g, X, 100, 200, 22);
      K.path(g, 'M6 124H80V132H6ZM6 68H80V76H6Z', C.steelD); K.path(g, 'M16 132V200M70 132V200', 'none', { stroke: C.ink, 'stroke-width': 8 });
      var w = K.group(g); K.path(w, 'M66 0A66 66 0 1 1 -66 0A66 66 0 1 1 66 0ZM50 0A50 50 0 1 0 -50 0A50 50 0 1 0 50 0Z', C.steelD, { 'fill-rule': 'evenodd' });
      for (i = 0; i < 6; i++) K.path(w, 'M10 -4H51V4H10Z', C.steel, { transform: 'rotate(' + i * 60 + ')', 'stroke-width': 2 });
      K.path(w, 'M-12 0A12 12 0 0 0 0 12L30 8A8 8 0 0 0 30 -8L0 -12A12 12 0 0 0 -12 0Z', C.redL); K.hub(w, 8);
      var bar = K.rod(g, { w: 12 }), block = K.group(g), rod = K.rod(g, { w: 14, color: C.brass }), pin = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 }), pin2;
      K.rect(block, -13, -22, 26, 44, C.steel, 4); pin2 = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a1, b1, s) {
        var a = s.mode === 'run' ? s.phase : A0, px = X + R * Math.cos(a), py = 100 + R * Math.sin(a), sx = px - Math.sqrt(L * L - Math.pow(py - 100, 2));
        K.place(w, X, 100, a); rod(sx, 100, px, py); K.place(block, sx, 100); bar(22 + s.in - 10, 100, sx, 100); K.set(pin, { cx: px, cy: py }); K.set(pin2, { cx: sx, cy: 100 });
      } };
    } });

  /* ===== 여기에 추가 ===== */
})(window.G507);
;
/* ── js/parts/cam.js ── */
/* 기계공방 507 — 캠·편심·요크 부품 묶음 (회전 → 왕복) */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, PI = Math.PI, TAU = PI * 2, A0 = -PI / 2;
  function add(d) { d.cat = 'cam'; d.accepts = ['rot']; G.registerPart(d); }
  function recip(trait) { return function (s) { var t = {}; t[trait] = true; return sig(s, { kind: 'recip', axis: 'h', dir: 1, traits: t }); }; }
  function sgn(s) { return s && s.dir < 0 ? -1 : 1; }
  function guide(g, x, y) { K.rect(g, x - 9, y - 14, 18, 28, C.steelD, 3, { 'stroke-width': 2 }); }

  /* ---------- 판 캠 공통: 캠 축 (58,100), 굴림대(롤러) 종동절이 오른쪽에서 닿는다 ----------
   * lift(φ): 회전수의 소수 부분 φ(0~1) → -22~22. rest(φ): 롤러가 실제로 캠에 닿아 있는 구간인가 */
  var CX = 58, MID = 42, RHO = 6, STROKE = 22;
  // 롤러가 지나가고 남는 모양이 곧 캠의 윤곽이다(광선마다 가장 안쪽 롤러 표면을 찾는다)
  function outline(lift, rest, dir) {
    var pts = [], n = 360, m = 1440, D = [], i, j;
    for (i = 0; i < m; i++) D.push(rest(i / m) ? MID + lift(i / m) : 0);
    for (i = 0; i < n; i++) {
      var best = Infinity;
      for (j = -150; j <= 150; j++) {
        var d = D[K.mod(i * 4 + j, m)], q = j * TAU / m, h = d * Math.sin(q); if (!d || Math.abs(h) >= RHO) continue;
        best = Math.min(best, d * Math.cos(q) - Math.sqrt(RHO * RHO - h * h));
      }
      if (best === Infinity) best = MID - STROKE - RHO;
      pts.push([best * Math.cos(-dir * i * TAU / n), best * Math.sin(-dir * i * TAU / n)]);
    }
    return K.toPath(pts);
  }
  function plateCam(o) {
    add({ id: o.id, name: o.name, movementNo: o.no, desc: o.desc, transform: recip(o.trait),
      motion: function (x, q) { var u = x * sgn(q.in); return { x: o.lift(K.mod(u / TAU + o.start, 1)), phase: u + A0 }; },
      ports: { in: { x: CX, y: 100 }, out: { x: 178, y: 100 } },
      draw: function (c) {
        var g = c.g, d = sgn(c.inSig), cam, roll, spring, bar, head;
        K.stand(g, CX, 100, 200); K.stand(g, 165, 100, 200, 16);
        cam = K.group(g); K.path(cam, outline(o.lift, o.rest, d), C.redL); K.circle(cam, 0, 0, 12, C.red, { 'stroke-width': 2 }); K.hub(cam, 8);
        bar = K.rod(g, { w: 11 }); spring = K.path(g, '', 'none', { stroke: C.tealD, 'stroke-width': 3 });
        head = K.group(g); K.path(head, 'M0 -6H16V-13H22V13H16V6H0Z', C.brass, { 'stroke-width': 2 }); roll = K.group(g); K.circle(roll, 0, 0, RHO, C.steel); K.path(roll, 'M0 0V-5', 'none', { 'stroke-width': 2 });
        guide(g, 165, 100);
        return { update: function (t, a, b, s) {
          var f = K.mod(s.in * d / TAU + o.start, 1), y = o.lift(f), x = CX + MID + y, i, x1 = x + 22, x2 = 156, p = 'M' + x1.toFixed(1) + ' 100';
          K.place(cam, CX, 100, s.in + d * o.start * TAU); K.place(head, x, 100); K.place(roll, x, 100, -s.in * 4); bar(x + 10, 100, 178 + y, 100);
          for (i = 0; i < 6; i++) p += 'L' + (x1 + (x2 - x1) * (i + 0.5) / 6).toFixed(1) + ' ' + (i % 2 ? 110 : 90); spring.setAttribute('d', p + 'L' + x2 + ' 100');
        } };
      } });
  }
  // 낙하 캠: 한 바퀴 동안 천천히 밀려 올라갔다가 턱에서 뚝 떨어진다
  var FALL = 0.07;
  function snail(f) { return Math.max(-STROKE + 2 * STROKE * f, f < FALL ? STROKE - 2 * STROKE * (f / FALL) * (f / FALL) : -STROKE); }
  plateCam({ id: 'cam_snail', name: '낙하 캠', no: 85, trait: 'drop', start: 0.5, lift: snail, rest: function (f) { return f > FALL || f === 0; },
    desc: '달팽이 모양 캠이에요. 막대를 천천히 밀어 올렸다가 턱에서 뚝 떨어뜨려요. 회전을 왕복 운동으로 바꿔요.' });
  // 하트 캠: 반 바퀴는 일정하게 밀고, 반 바퀴는 일정하게 돌아온다
  plateCam({ id: 'cam_heart', name: '하트 캠', no: 96, trait: 'uniform', start: 0.25, lift: function (f) { return f < 0.5 ? -STROKE + 4 * STROKE * f : 3 * STROKE - 4 * STROKE * f; }, rest: function () { return true; },
    desc: '하트 모양 캠이에요. 막대가 처음부터 끝까지 똑같은 빠르기로 오가게 해요. 회전을 왕복 운동으로 바꿔요.' });

  /* ---------- 편심: 중심이 어긋난 원판을 고리(스트랩)가 감싼다 ---------- */
  var E = 8, EL = 72;
  function ecc(a) { return E * Math.cos(a) + Math.sqrt(EL * EL - E * E * Math.sin(a) * Math.sin(a)) - EL; }
  add({ id: 'eccentric', name: '편심', movementNo: 89, desc: '축이 가운데에서 살짝 비켜난 원판이에요. 돌면 막대가 아주 짧게 앞뒤로 오가요.',
    transform: recip('short'), motion: function (x) { return { x: ecc(x + A0), phase: x + A0 }; }, ports: { in: { x: 56, y: 100 }, out: { x: 178, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 56, 100, 200); K.stand(g, 160, 100, 200, 16);
      var bar = K.rod(g, { w: 12 }), strap = K.group(g), disc = K.group(g), block = K.group(g);
      K.path(strap, 'M26 -24L' + (EL - 4) + ' -6A7 7 0 0 1 ' + (EL - 4) + ' 6L26 24Z', C.brass); K.circle(strap, 0, 0, 40, C.brass); K.path(strap, 'M0 -40V-50M0 40V50', 'none', { 'stroke-width': 9 }); K.path(strap, 'M0 -40V-49M0 40V49', 'none', { stroke: C.brassD, 'stroke-width': 5 });
      K.circle(disc, E, 0, 31, C.redL); K.path(disc, 'M' + (E + 9) + ' -19A21 21 0 0 1 ' + (E + 9) + ' 19A30 30 0 0 0 ' + (E + 9) + ' -19Z', C.red, { 'stroke-width': 2 }); K.circle(disc, E, 0, 2.5, C.ink, { stroke: 'none' }); K.hub(disc, 9);
      K.rect(block, -11, -15, 22, 30, C.steel, 4); K.circle(block, 0, 0, 5, C.paper, { 'stroke-width': 2 }); guide(g, 160, 100);
      return { update: function (t, i, o, s) {
        var a = s.in + A0, cx = 56 + E * Math.cos(a), cy = 100 + E * Math.sin(a), sx = 56 + EL + ecc(a);
        K.place(disc, 56, 100, a); K.place(strap, cx, cy, Math.atan2(100 - cy, sx - cx)); K.place(block, sx, 100); bar(sx, 100, 178 + ecc(a), 100);
      } };
    } });

  /* ---------- 홈 요크: 핀이 세로 홈 안에서 오르내리며 틀을 좌우로 민다 ---------- */
  var YR = 28;
  add({ id: 'scotch_yoke', name: '홈 요크 크랭크', movementNo: 93, desc: '도는 핀이 세로 홈 속에서 미끄러지며 틀을 밀어요. 덜컥거림 없이 부드럽게 왕복해요.',
    transform: recip('smooth'), motion: function (x) { return { x: YR * Math.cos(x + A0), phase: x + A0 }; }, ports: { in: { x: 56, y: 100 }, out: { x: 178, y: 100 } },
    draw: function (c) {
      var g = c.g; K.stand(g, 56, 100, 200); K.stand(g, 124, 100, 200, 12); K.stand(g, 162, 100, 200, 12);
      var disc = K.group(g); K.circle(disc, 0, 0, 42, C.redL); K.circle(disc, 0, 0, 34, C.red, { 'stroke-width': 2 }); K.hub(disc, 9);
      var bar = K.rod(g, { w: 13, color: C.brass }), yoke = K.group(g);
      K.path(yoke, 'M-14 -36A14 14 0 0 1 14 -36V36A14 14 0 0 1 -14 36ZM-7.5 -34V34A7.5 7.5 0 0 0 7.5 34V-34A7.5 7.5 0 0 0 -7.5 -34Z', C.brass, { 'fill-rule': 'evenodd' });
      var pin = K.circle(g, 0, 0, 7, C.paper); guide(g, 124, 100); guide(g, 162, 100);
      return { update: function (t, i, o, s) {
        var a = s.in + A0, x = YR * Math.cos(a); K.place(disc, 56, 100, a + PI / 2); K.place(yoke, 56 + x, 100); K.set(pin, { cx: (56 + x).toFixed(2), cy: (100 + YR * Math.sin(a)).toFixed(2) }); bar(56 + x + 15, 100, 178 + x, 100);
      } };
    } });

  /* ---------- 급속 귀환: 크랭크 핀이 흔들이 팔의 홈을 타고 돈다 ----------
   * 핀이 받침점에서 먼 쪽을 지날 때 팔은 천천히 오른쪽으로(240°), 가까운 쪽을 지날 때 빨리 왼쪽으로(120°) 움직인다.
   * 도는 방향이 반대면 받침점을 위쪽에 두어 '천천히 앞으로, 빨리 뒤로' 를 지킨다. 아래 계산은 받침점이 아래인 기준 */
  var QX = 60, QR = 42, QD = 84, EX = 20, EY = 46, QL = 52, QY = EY;
  function rocker(u) { // u: 가장 먼 점에서부터 돈 각
    var px = QR * Math.sin(u), py = QD + QR * Math.cos(u), b = Math.atan2(px, py), ex = EX * Math.cos(b) + EY * Math.sin(b), ey = EY * Math.cos(b) - EX * Math.sin(b);
    return { px: px, py: py, b: b, ex: ex, ey: ey, sx: ex + Math.sqrt(QL * QL - (ey - QY) * (ey - QY)) };
  }
  var qlo = 1e9, qhi = -1e9; for (var qi = 0; qi < 720; qi++) { var qv = rocker(qi * TAU / 720).sx; qlo = Math.min(qlo, qv); qhi = Math.max(qhi, qv); }
  var QM = (qlo + qhi) / 2;
  add({ id: 'quick_return', name: '급속 귀환 크랭크', movementNo: 100, desc: '크랭크 핀이 흔들리는 팔의 홈을 타고 돌아요. 나아갈 때는 천천히, 돌아올 때는 2배 빠르게 움직여요.',
    transform: recip('quickReturn'),
    motion: function (x, q) { var u = x * sgn(q.in); return { x: rocker(u).sx - QM, phase: u + A0 }; },
    ports: function (s) { return { in: { x: QX, y: 100 }, out: { x: 186, y: 100 + sgn(s) * (QD - QY) } }; },
    draw: function (c) {
      var g = c.g, v = sgn(c.inSig), PY = 100 + v * QD, OY = PY - v * QY, arm, disc, link, bar, block, slide, pin, p2, p3;
      if (v < 0) { K.path(g, 'M8 200V6H74V18H20V200Z', C.steel, { 'stroke-width': 2 }); } else K.path(g, 'M36 200L48 180H72L84 200Z', C.steel, { 'stroke-width': 2 });
      K.stand(g, QX, 100, 200); K.stand(g, 174, OY, 200, 14);
      disc = K.group(g); K.circle(disc, 0, 0, QR + 9, C.redL); K.circle(disc, 0, 0, QR - 11, C.red, { 'stroke-width': 2 }); K.hub(disc, 9);
      arm = K.group(g); K.path(arm, 'M-12 0A12 12 0 0 0 12 0V-32L26 -38A9 9 0 0 0 26 -54L13 -60V-132A13 13 0 0 0 -13 -132ZM-6 -36V-130A6 6 0 0 0 6 -130V-36A6 6 0 0 0 -6 -36Z', C.brass, { 'fill-rule': 'evenodd' }); K.circle(arm, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      slide = K.group(g); K.rect(slide, -6, -10, 12, 20, C.steel, 2, { 'stroke-width': 2 }); pin = K.circle(g, 0, 0, 4.5, C.paper, { 'stroke-width': 2 });
      bar = K.rod(g, { w: 12 }); block = K.group(g); K.rect(block, -11, -13, 22, 26, C.steel, 4); link = K.rod(g, { w: 11, color: C.tealL }); p2 = K.circle(g, 0, 0, 4.5, C.paper, { 'stroke-width': 2 }); p3 = K.circle(g, 0, 0, 4.5, C.paper, { 'stroke-width': 2 }); guide(g, 174, OY);
      return { update: function (t, i, o, s) {
        var q = rocker(s.in * v), x = QX + q.px, y = PY - v * q.py, ex = QX + q.ex, ey = PY - v * q.ey, sx = QX + q.sx;
        K.place(disc, QX, 100, s.in); arm.setAttribute('transform', 'translate(' + QX + ' ' + PY + ') scale(1 ' + v + ') rotate(' + (q.b * 180 / PI).toFixed(2) + ')'); K.place(slide, x, y, v * q.b); K.set(pin, { cx: x.toFixed(2), cy: y.toFixed(2) });
        link(ex, ey, sx, OY); K.place(block, sx, OY); bar(sx, OY, 186 + q.sx - QM, OY); K.set(p2, { cx: ex.toFixed(2), cy: ey.toFixed(2) }); K.set(p3, { cx: sx.toFixed(2), cy: OY });
      } };
    } });
})(window.G507);
;
/* ── js/parts/ratchet.js ── */
/* 기계공방 507 — 래칫 부품 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, TAU = Math.PI * 2;
  var N = 14, RO = 54, H = 11, STEP = TAU / N, X = 100, Y = 112, P = { x: 40, y: 52 }, PL = 53; // P: 폴의 축, PL: 폴의 길이
  // 바퀴가 rot 만큼 돌았을 때의 이 높이: 이마다 가파른 면에서 시계 방향으로 비스듬히 낮아진다
  function tooth(a) { return RO - H * K.mod(a / STEP, 1); }
  // 폴을 위에서 내려 이에 처음 닿는 각을 찾는다
  function touch(rot) { for (var q = -0.1; q < 0.6; q += 0.004) { var x = P.x + PL * Math.cos(q) - X, y = P.y + PL * Math.sin(q) - Y; if (Math.hypot(x, y) <= tooth(Math.atan2(y, x) - rot) + 0.8) return q; } return 0.6; }
  var dd = Math.hypot(X - P.x, Y - P.y), q0 = Math.atan2(Y - P.y, X - P.x) - Math.acos((PL * PL + dd * dd - (RO - H) * (RO - H)) / (2 * PL * dd));
  var OFF = Math.atan2(P.y + PL * Math.sin(q0) - Y, P.x + PL * Math.cos(q0) - X) - STEP * 0.95; // 처음에는 폴이 이뿌리에 꽉 걸려 있다
  G.registerPart({ id: 'ratchet', name: '래칫과 폴', cat: 'ratchet', movementNo: 225, accepts: ['rot', 'interm', 'osc'],
    desc: '비스듬한 이에 폴(걸쇠)이 딸깍딸깍 걸려요. 시계 방향으로만 돌고, 손을 놓아도 거꾸로 돌아가지 않아요.',
    transform: function (s) {
      if (s.kind !== 'osc' && s.dir < 0) return { fail: '폴(걸쇠)이 톱니에 걸려 꼼짝하지 않아요. 이 래칫은 시계 방향으로만 돌 수 있는데, 시계 반대 방향 회전이 들어왔어요.', show: 'jam' };
      return sig(s, { kind: s.kind === 'osc' ? 'interm' : s.kind, dir: 1, traits: { oneWay: true, held: true } });
    },
    // 앞으로 돈 만큼만 쌓인다(흔들리는 입력이면 갈 때만 돌고, 올 때는 멈춰 있다)
    motion: function (x, q) { var m = q.mem; if (m.last === undefined) { m.last = x; m.sum = x; } if (x > m.last) m.sum += x - m.last; m.last = x; return m.sum; },
    ports: { in: { x: X, y: Y }, out: { x: X, y: Y, behind: true } },
    draw: function (c) {
      var g = c.g, i, pts = [], w, pawl, spring;
      K.stand(g, X, Y, 200, 22); K.path(g, 'M12 200V8H80V20H28V44H50V60H28V200Z', C.steel, { 'stroke-width': 2 });
      for (i = 0; i < N; i++) { var a = i * STEP; [[a, RO - H], [a, RO], [a + STEP * 0.5, RO - H * 0.5]].forEach(function (q) { pts.push([q[1] * Math.cos(q[0]), q[1] * Math.sin(q[0])]); }); }
      w = K.group(g); K.path(w, K.toPath(pts), C.brass, { 'stroke-width': 2 }); K.circle(w, 0, 0, RO - H - 7, C.brassD, { 'stroke-width': 2 });
      for (i = 0; i < 5; i++) K.circle(w, 23 * Math.cos(i * TAU / 5), 23 * Math.sin(i * TAU / 5), 7, C.hole, { 'stroke-width': 2 }); K.hub(w, 10);
      spring = K.path(g, '', 'none', { stroke: C.tealD, 'stroke-width': 3 }); pawl = K.group(g);
      K.path(pawl, 'M0 -9L34 -9L53 -4V0L30 6L0 9A9 9 0 0 1 0 -9Z', C.red, { 'stroke-width': 2 }); K.circle(pawl, 0, 0, 4.5, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var osc = a && a.kind === 'osc', back = a && a.dir < 0 && !osc, ang = back ? K.clamp(s.in, -0.02, 0) : osc ? s.out : s.in, q, mx, my, z = 'M70 20', j;
        K.place(w, X, Y, ang + OFF); q = touch(ang + OFF); K.place(pawl, P.x, P.y, q); // 천천히 올라타다가 톡 떨어진다
        mx = P.x + 30 * Math.cos(q) + 8 * Math.sin(q); my = P.y + 30 * Math.sin(q) - 8 * Math.cos(q);
        for (j = 1; j < 7; j++) z += 'L' + (70 + (mx - 70) * j / 7 + (j % 2 ? 6 : -6)).toFixed(1) + ' ' + (20 + (my - 20) * j / 7).toFixed(1); spring.setAttribute('d', z + 'L' + mx.toFixed(1) + ' ' + my.toFixed(1));
      } };
    } });
})(window.G507);
;
/* ── js/parts/screw.js ── */
/* 기계공방 507 — 나사 부품 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, PI = Math.PI, TAU = PI * 2;
  var LEAD = 2.5, PITCH = LEAD * TAU; // 1rad 에 2.5px = 한 바퀴에 나사산 한 칸(15.7px)
  G.registerPart({ id: 'screw_nut', name: '나사와 너트', cat: 'screw', movementNo: 102, accepts: ['rot', 'interm', 'osc'],
    desc: '나사가 한 바퀴 돌면 너트는 나사산 한 칸만 나아가요. 16배 느린 대신 16배 세고, 손을 놓아도 풀리지 않아요.',
    transform: function (s) { return sig(s, { kind: 'lin', axis: 'h', speed: s.speed / 16, force: s.force * 16, traits: { selfLock: true } }); },
    motion: function (x) { return x * LEAD; }, maxIn: function (s) { return (s.dir < 0 ? 24 : 50) / LEAD; },
    ports: { in: { x: 32, y: 100 }, out: { x: 180, y: 100 } },
    draw: function (c) {
      var g = c.g, d = c.inSig && c.inSig.dir < 0 ? -1 : 1, i, R = 12, x0 = d > 0 ? 106 : 134, L = 76, E = d > 0 ? 176 : 150, th = [];
      K.stand(g, 32, 100, 200); K.stand(g, 84, 100, 200, 14); K.stand(g, 172, 100, 200, 12);
      var big = K.gear(g, { x: 32, y: 100, m: 3.25, N: 16, fill: C.redL, dark: C.red });
      var bg = K.group(g); bg.setAttribute('transform', 'translate(61 100) rotate(-90)'); var bev = K.bevelSide(bg, { x: 0, y: 0, r: 27, h: 11, N: 16 });
      K.rect(g, L, 100 - R + 3, E - L, 2 * R - 6, C.steel, 2);
      var cl = K.clip(g, L, 84, E - L, 32); for (i = 0; i < 9; i++) { th.push(K.path(cl, '', 'none', { 'stroke-width': 7.5 })); th.push(K.path(cl, '', 'none', { stroke: C.steelD, 'stroke-width': 3.5 })); }
      K.rect(g, 77, 82, 14, 36, C.steelD, 3, { 'stroke-width': 2 });
      var nut = K.group(g), tube = K.rect(g, 0, 86, 10, 28, C.teal, 3); K.rect(nut, -11, -24, 22, 48, C.brass, 4); K.path(nut, 'M-11 -9H11M-11 9H11', 'none', { 'stroke-width': 2 });
      K.rect(g, 164, 82, 16, 36, C.steelD, 3, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var x = x0 + s.in * LEAD, o = K.mod(s.in * LEAD, PITCH); big.turn(s.in); bev.turn(-s.in); K.place(nut, x, 100); K.set(tube, { x: (x + 9).toFixed(1), width: Math.max(4, 180 + s.in * LEAD - x - 9).toFixed(1) });
        th.forEach(function (n, j) { var p = L + o + (Math.floor(j / 2) - 1) * PITCH; n.setAttribute('d', 'M' + p.toFixed(1) + ' ' + (100 - R) + 'L' + (p + PITCH / 2).toFixed(1) + ' ' + (100 + R)); });
      } };
    } });
})(window.G507);
;
/* ── js/parts/pump.js ── */
/* 기계공방 507 — 펌프·물·공기 부품 묶음 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, ROT = ['rot', 'interm', 'osc'], PI = Math.PI, TAU = PI * 2;
  function add(d) { d.cat = d.cat || 'pump'; G.registerPart(d); }
  function f(v) { return v.toFixed(1); }
  function flowSig(s, traits, more) { var c = { kind: 'flow', axis: 'h', dir: 1, traits: traits || {} }; for (var k in more || {}) c[k] = more[k]; return sig(s, c); }
  var NOLINE = { stroke: 'none' };

  // 앞으로 간 만큼만 쌓는다(밸브가 되돌아오는 흐름을 막는다)
  function forward(mem, x) { if (mem.last === undefined) { mem.last = x; mem.sum = 0; } if (x > mem.last) mem.sum += x - mem.last; mem.last = x; return mem.sum; }
  // 그림용: 들어오는 값이 커지는 중(+1)인지 작아지는 중(-1)인지를 부드럽게 따라간다
  function trend() { var last = null, v = 0; return function (x, dt) { var d = last === null ? 0 : x - last; last = x; if (dt) v += ((Math.abs(d) < 0.02 ? 0 : d > 0 ? 1 : -1) - v) * Math.min(1, dt * 14); return v; }; }

  /* 체크 밸브로 들어간 흐름 신호를 기억한다. 피스톤 펌프가 '뒤에 밸브가 있는지' 를 알아야 그림이 맞다:
     밸브가 있으면 피스톤이 물러날 때 통의 물을 새로 빨아들이고, 없으면 밀어낸 물이 도로 돌아온다. 판정에는 쓰지 않는다. */
  var VALVED = typeof WeakSet === 'function' ? new WeakSet() : { add: function () {}, has: function () { return false; } };

  /* 위아래로 움직이는 막대(axis 'v')를 좌우 움직임으로 바꿔 주는 꺾인 지레. side 1: 올라가면 오른쪽, -1: 내려가면 오른쪽 */
  var EK = 0.65;
  function elbow(g, side) {
    var r = K.group(g), L = 34, S = L * EK;
    K.path(r, 'M-' + L + ' 0H0V' + (-side * S), 'none', { 'stroke-width': 13 }); K.path(r, 'M-' + L + ' 0H0V' + (-side * S), 'none', { stroke: C.redL, 'stroke-width': 8 });
    K.circle(r, 0, 0, 7, C.paper, { 'stroke-width': 2 }); K.circle(r, -L, 0, 5, C.paper, { 'stroke-width': 2 });
    return { y: 100 - side * S, at: function (x) { var a = Math.asin(K.clamp(x / L, -0.95, 0.95)); K.place(r, 60, 100, a); return 60 + side * S * Math.sin(a); } };
  }

  /* 세로축으로 들어온 회전을 가로축 바퀴(tx,ty)로 이어 주는 작은 베벨기어와 벨트. 가로축이면 벨트만. 모두 1:1 */
  var PORT_H = { x: 28, y: 36 }, PORT_V = { x: 28, y: 100 };
  function topDrive(g, vertical, tx, ty) {
    var low = null, a = { x: 28, y: 36, r: 11 }, b = { x: tx, y: ty, r: 11 }, hi, mv;
    if (vertical) { K.shaft(g, 28, 60, 28, 104, 10); low = K.bevelSide(g, { x: 28, y: 58, r: 22, h: 9, N: 16 }); hi = K.gear(g, { x: 28, y: 36, m: 2.5, N: 16, fill: C.redL, dark: C.red, hub: 7 }); }
    else { hi = K.pulley(g, { x: 28, y: 36, r: 14, fill: C.redL, dark: C.red }); }
    mv = K.belt(g, a, b, { w: 6 });
    return function (q) { hi.turn(q); if (low) low.turn(q); mv(q * 11); };
  }

  // 물통
  function tub(g, x, y, w, h) { K.rect(g, x, y, w, h, C.waterL, 3); K.rect(g, x + 1.5, y + 10, w - 3, h - 11, C.water, 2, NOLINE); var s = K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 2.5 });
    return function (v) { var d = '', i, n = Math.max(1, Math.floor((w - 8) / 22)); for (i = 0; i < n; i++) d += 'M' + f(x + 4 + i * 22 + 3 * Math.sin(v / 20)) + ' ' + (y + 14) + 'q5 -4 10 0'; s.setAttribute('d', d); }; }

  /* ---------- 피스톤 펌프 ---------- */
  function pumpY(s) { return s && s.axis === 'v' ? 100 - 34 * EK : 100; }
  add({ id: 'piston_pump', name: '피스톤 펌프', accepts: ['recip'], movementNo: 450, desc: '피스톤이 왕복하며 물을 밀어내요. 밀 때는 물이 나가지만, 나가는 쪽에 밸브가 없으면 당길 때 물이 도로 돌아와요.',
    transform: function (s) { return flowSig(s); },
    motion: function (x, q) { return VALVED.has(q.out) ? forward(q.mem, x) * 1.5 : x * 1.5; },
    ports: function (s) { return { in: { x: s && s.axis === 'v' ? 26 : 22, y: 100 }, out: { x: 180, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', Y = pumpY(c.inSig), hasValve = !!c.outSig && VALVED.has(c.outSig), tr = trend(), suck = 0, last = null;
      K.path(g, 'M72 ' + (Y + 20) + 'V200M90 ' + (Y + 20) + 'V200', 'none', { 'stroke-width': 8 }); K.path(g, 'M72 ' + (Y + 20) + 'V200M90 ' + (Y + 20) + 'V200', 'none', { stroke: C.steelD, 'stroke-width': 4 });
      var wave = tub(g, 100, 160, 78, 39);
      var up = K.pipe(g, 'M134 188V' + (Y + 16), { w: 20 });
      var out = K.pipe(g, Y === 100 ? 'M148 100H180' : 'M148 ' + Y + 'H164V100H180', { w: 20 });
      K.rect(g, 64, Y - 22, 88, 44, C.steel, 4); K.rect(g, 69, Y - 17, 78, 34, C.water, 1, { 'stroke-width': 1.5 });
      K.rect(g, 125.5, Y + 15, 17, 8, C.water, 0, NOLINE); K.rect(g, 145, Y - 7.5, 9, 15, C.water, 0, NOLINE);
      // 빨아들이는 밸브: 열리면 위로 젖혀진다
      K.rect(g, 118, 137, 32, 22, C.steel, 4); K.rect(g, 124, 133, 20, 29, C.water, 0, NOLINE); K.path(g, 'M124 154H129M139 154H144', 'none', { 'stroke-width': 5 });
      var flap = K.group(g); K.path(flap, 'M0 0H17', 'none', { 'stroke-width': 7 }); K.path(flap, 'M0 0H17', 'none', { stroke: C.red, 'stroke-width': 3.5 }); K.circle(flap, 0, 0, 3, C.paper, { 'stroke-width': 1.5 });
      var rod = K.rod(g, { w: 12 }), cl = K.clip(g, 30, Y - 18, 117, 36), pl = K.group(cl); K.rect(pl, -36, -15.5, 36, 31, C.redL, 3); K.path(pl, 'M-9 -15V15M-16 -15V15', 'none', { 'stroke-width': 2 });
      K.rect(g, 58, Y - 25, 12, 50, C.brass, 3); // 물이 새지 않게 막는 패킹
      var el = v ? elbow(g, 1) : null, pin = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 }), ar = K.group(g); K.arrow(ar, 0, 0, 20, 0, C.red);
      return { update: function (t, a, b, s) {
        var e = el ? el.at(s.in) : 22 + s.in, face = 103 + (el ? s.in * EK : s.in), k = tr(s.in, s.dt), run = s.mode === 'run';
        rod(e, Y, face - 30, Y); K.set(pin, { cx: f(e), cy: f(Y) }); K.place(pl, face, Y);
        if (last !== null && run && hasValve && s.in < last) suck += last - s.in; last = s.in;
        up(suck * 1.5); wave(suck); out(s.out); K.place(flap, 126, 152, hasValve && run ? -1.05 * Math.max(0, -k) : 0);
        ar.setAttribute('transform', 'translate(' + (k < 0 ? 176 : 154) + ' ' + (Y === 100 ? 74 : 54) + ') scale(' + (k < 0 ? -1 : 1) + ' 1)'); ar.setAttribute('opacity', run && !(hasValve && k < 0) ? f(Math.min(1, Math.abs(k))) : 0);
      } };
    } });

  /* ---------- 체크 밸브 ---------- */
  add({ id: 'check_valve', name: '체크 밸브', accepts: ['flow'], desc: '물이 앞으로 갈 때만 열리는 문이에요. 되돌아오려고 하면 물이 문을 밀어 닫아서 막아 줘요.',
    transform: function (s) { VALVED.add(s); return sig(s, { traits: { held: true } }); },
    motion: function (x, q) { return forward(q.mem, x); },
    ports: { in: { x: 20, y: 100 }, out: { x: 180, y: 100 } },
    draw: function (c) {
      var g = c.g, tr = trend(), o = 0, i;
      K.stand(g, 100, 136, 200, 26);
      var p1 = K.pipe(g, 'M20 100H64', { w: 28 }), p2 = K.pipe(g, 'M140 100H180', { w: 28 });
      K.path(g, 'M52 82C66 82 66 48 84 48H116C138 48 136 82 150 82V118C136 118 138 146 116 146H84C66 146 66 118 52 118Z', C.brass);
      K.path(g, 'M50 90C72 90 74 57 88 57H113C130 57 128 90 152 90V110C128 110 130 137 113 137H88C74 137 72 110 50 110Z', C.water, { 'stroke-width': 1.5 });
      // 밸브 자리(기울어진 벽, 가운데가 뚫려 있다)
      K.path(g, 'M90 57L87 78M82 117L79 137', 'none', { 'stroke-width': 9 }); K.path(g, 'M90 57L87 78M82 117L79 137', 'none', { stroke: C.steelD, 'stroke-width': 4.5 });
      var dots = []; for (i = 0; i < 6; i++) dots.push(K.circle(g, 0, 0, 3.4, '#fff', NOLINE));
      var flap = K.group(g); K.path(flap, 'M0 0L-8 56', 'none', { 'stroke-width': 12 }); K.path(flap, 'M0 0L-8 56', 'none', { stroke: C.red, 'stroke-width': 7 }); K.circle(flap, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      K.rect(g, 74, 38, 50, 12, C.brassD, 3); for (i = 0; i < 2; i++) K.circle(g, 83 + i * 32, 44, 2.5, C.ink);
      var bk = K.group(g); K.arrow(bk, 146, 166, 116, 166, C.water); K.path(bk, 'M100 156V176', 'none', { stroke: C.bad, 'stroke-width': 6 });
      return { update: function (t, a, b, s) {
        var k = tr(s.in, s.dt), run = s.mode === 'run', want = run ? K.clamp(k * 1.4, 0, 1) : 0; if (!run) o = 0; else o += (want - o) * Math.min(1, s.dt * 12);
        K.place(flap, 98, 66, -0.95 * o); p1(s.in); p2(s.out); bk.setAttribute('opacity', run ? f(1 - K.clamp(o * 2, 0, 1)) : 0);
        dots.forEach(function (n, j) { var u = K.mod(s.out + j * 15, 90) / 90, x = 56 + 90 * u, y = 100 + 22 * Math.sin(PI * u) * (j % 2 ? 1 : 0.35); K.set(n, { cx: f(x), cy: f(y), opacity: 0.9 }); });
      } };
    } });

  /* ---------- 아르키메데스 나사 ---------- */
  // 통 위쪽 끝 T, 45° 기울기. 안쪽 좌표: x = 축을 따라 위로, y = 아래쪽 벽 방향. 한 바퀴에 피치 P 만큼 물이 올라간다
  var SP = 34, SR = 19, SL = 136;
  add({ id: 'archimedes_screw', name: '아르키메데스 나사', accepts: ROT, axisAware: true, movementNo: 443, desc: '비스듬한 통 속의 나사를 돌리면 나사 칸에 담긴 물이 한 칸씩 위로 올라가요. 천천히 돌려도 물을 올릴 수 있어요.',
    transform: function (s) { return flowSig(s, { held: true }); },
    motion: function (x) { return Math.abs(x) * SP; },
    ports: function (s) { return { in: s && s.axis === 'v' ? PORT_V : PORT_H, out: { x: 182, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', h = (c.inSig || {}).dir < 0 ? -1 : 1, i, back = [], front = [], pk = [], N = 6; // h: 도는 방향에 맞는 나사 감김(물은 늘 위로)
      if (!v) K.stand(g, 28, 36, 200, 10);
      var wave = tub(g, 4, 146, 92, 53);
      K.stand(g, 160, 34, 200, 12);
      
      K.path(g, 'M132 84V112H176V84', C.steel); K.rect(g, 134.5, 92, 39, 17.5, C.water, 0, NOLINE); var p = K.pipe(g, 'M170 100H182', { w: 20 });
      var q = K.el('g', { transform: 'translate(132 62) rotate(-45)' }, g); // +x = 오른쪽 위
      K.shaft(q, -SL - 6, 0, 40, 0, 9);
      K.rect(q, -SL, -SR, SL, 2 * SR, '#eef6fa', 2);
      var cl = K.clip(q, -SL, -SR + 1, SL, 2 * SR - 2);
      for (i = 0; i < N; i++) back.push(K.path(cl, '', 'none', { stroke: C.brassD, 'stroke-width': 3.5, opacity: 0.55 }));
      for (i = 0; i < N; i++) pk.push(K.path(cl, '', C.water, { stroke: '#3f8fc4', 'stroke-width': 1.5 }));
      K.shaft(cl, -SL - 6, 0, 10, 0, 9);
      for (i = 0; i < N; i++) { front.push(K.path(cl, '', 'none', { 'stroke-width': 8 })); front.push(K.path(cl, '', 'none', { stroke: C.brass, 'stroke-width': 4.5 })); }
      K.path(q, 'M' + -SL + ' ' + -SR + 'H0M' + -SL + ' ' + SR + 'H0', 'none', { 'stroke-width': 3.5 });
      var bev = K.el('g', { transform: 'translate(17 0) rotate(90)' }, q), ring = K.bevelSide(bev, { x: 0, y: 0, r: 20, h: 8, N: 16 });
      K.path(g, 'M4 156L96 156L96 199H4Z', C.water, { stroke: 'none', opacity: 0.45 });
      var drive = topDrive(g, v, 160, 34), pin = K.gear(g, { x: 160, y: 34, m: 2.5, N: 16, fill: C.redL, dark: C.red, hub: 6 });
      var fall = []; for (i = 0; i < 5; i++) fall.push(K.circle(g, 0, 0, 4, C.water, { 'stroke-width': 1 }));
      function curve(z, from) { var d = '', j, a; for (j = 0; j <= 8; j++) { a = from + PI * j / 8; d += (j ? 'L' : 'M') + f(z + a / TAU * SP) + ' ' + f(-SR * Math.sin(a) * h); } return d; }
      return { update: function (t, a, b, s) {
        var go = Math.abs(s.in) / TAU, ph = K.mod(go, 1) * SP, run = s.mode === 'run'; drive(s.in); pin.turn(s.in); ring.turn(s.in); p(s.out); wave(s.out);
        for (i = 0; i < N; i++) {
          var z = -SL - SP * 0.9 + i * SP + ph, z0 = z - h * SP / 4, d = curve(z, -PI / 2);
          front[2 * i].setAttribute('d', d); front[2 * i + 1].setAttribute('d', d); back[i].setAttribute('d', curve(z, PI / 2));
          var H = 27, x0 = z0 + 3; pk[i].setAttribute('d', 'M' + f(x0) + ' ' + SR + 'H' + f(x0 + H) + 'L' + f(x0) + ' ' + (SR - H) + 'Z');
          
        }
        fall.forEach(function (n, j) { var u = K.mod(s.out / 46 + j / 5, 1); K.set(n, { cx: f(146 + 6 * u), cy: f(74 + 24 * u), opacity: run ? 1 : 0 }); });
      } };
    } });

  /* ---------- 체인 펌프 ---------- */
  var CR = 28, CT = 52, CB = 164; // 위아래 사슬바퀴의 반지름과 높이
  add({ id: 'chain_pump', name: '체인 펌프', accepts: ROT, axisAware: true, movementNo: 462, desc: '둥근 판을 매단 사슬이 관 속을 지나며 판 사이에 갇힌 물을 끌어 올려요. 바퀴를 천천히 계속 돌리면 물이 계속 올라와요.',
    transform: function (s) { return flowSig(s, { held: true }); },
    motion: function (x) { return Math.abs(x) * CR; },
    ports: function (s) { var v = s && s.axis === 'v'; return { in: v ? PORT_V : { x: 110, y: CT }, out: { x: 182, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', d = (c.inSig || {}).dir < 0 ? -1 : 1, X = 110, H = CB - CT, L = 2 * H + TAU * CR, n = 10, gap = L / n, i, tx = X - d * CR, discs = [], slugs = [];
      var wave = tub(g, 62, 158, 100, 41);
      K.stand(g, X, CT, 160, 10);
      K.path(g, 'M' + (X + d * CR) + ' ' + CT + 'V' + CB, 'none', { stroke: C.belt, 'stroke-width': 4 });
      // 관(물이 올라가는 쪽)
      K.rect(g, tx - 14, 88, 28, 92, C.steel, 2); K.rect(g, tx - 10.5, 88, 21, 92, '#eef6fa', 0, NOLINE);
      var cl = K.clip(g, tx - 10.5, 84, 21, 98); for (i = 0; i < n; i++) slugs.push(K.rect(cl, tx - 10.5, 0, 21, gap - 8, C.water, 0, NOLINE));
      K.path(g, 'M' + tx + ' ' + CB + 'V' + CT, 'none', { stroke: C.belt, 'stroke-width': 4 });
      var loop = K.path(g, 'M' + (X - CR) + ' ' + CT + 'A' + CR + ' ' + CR + ' 0 0 1 ' + (X + CR) + ' ' + CT + 'M' + (X - CR) + ' ' + CB + 'A' + CR + ' ' + CR + ' 0 0 0 ' + (X + CR) + ' ' + CB, 'none', { stroke: C.belt, 'stroke-width': 4 });
      for (i = 0; i < n; i++) { var q = K.group(g); K.rect(q, -10, -4, 20, 8, C.brass, 2, { 'stroke-width': 2 }); discs.push(q); }
      var bot = K.pulley(g, { x: X, y: CB, r: CR - 9, fill: C.steel, dark: C.steelD });
      K.rect(g, 62, 159.5, 100, 39, C.water, 2, { stroke: 'none', opacity: 0.45 });
      // 위로 넘친 물을 받는 물받이
      var x0 = tx - 18; K.path(g, 'M' + x0 + ' 82V112H172V82', C.steel); K.rect(g, x0 + 3, 91, 166 - x0, 18, C.water, 0, NOLINE);
      var mk = K.path(g, 'M' + (x0 + 6) + ' 100H172', 'none', { stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '10 16', opacity: 0.9 }), p = K.pipe(g, 'M166 100H182', { w: 20 });
      var top = K.pulley(g, { x: X, y: CT, r: CR - 5 }), drive = v ? topDrive(g, true, X, CT) : null;
      if (!v) { var hb = K.group(g); K.hub(hb, 7); }
      function at(s) { s = K.mod(s, L); var a; // 왼쪽 아래에서 출발해 시계 방향으로 한 바퀴
        if (s < H) return [X - CR, CB - s, 0]; s -= H; if (s < PI * CR) { a = s / CR; return [X - CR * Math.cos(a), CT - CR * Math.sin(a), a]; } s -= PI * CR;
        if (s < H) return [X + CR, CT + s, PI]; s -= H; a = s / CR; return [X + CR * Math.cos(a), CB + CR * Math.sin(a), PI + a]; }
      return { update: function (t, a, b, s) {
        top.turn(s.in); bot.turn(s.in); if (drive) drive(s.in); else K.place(hb, X, CT, s.in); p(s.out); wave(s.out); mk.setAttribute('stroke-dashoffset', f(-s.out));
        for (i = 0; i < n; i++) { var u = at(s.in * CR + i * gap); K.place(discs[i], u[0], u[1], u[2]); var on = Math.abs(u[0] - tx) < 0.5 && u[1] > 60; K.set(slugs[i], { y: f(u[1] - gap + 4), opacity: on || (Math.abs(u[0] - X) < CR - 0.5 && u[1] > CB) || (on && u[1] < 92) ? 1 : 0 }); }
      } };
    } });

  /* ---------- 원심 펌프 ---------- */
  add({ id: 'centrifugal_pump', name: '원심 펌프', accepts: ROT, movementNo: 497, desc: '날개바퀴가 빠르게 돌면 물(공기)이 바깥으로 밀려나 관으로 뿜어져요. 빠르기가 8 이상이어야 힘차게 나와요.',
    transform: function (s) { return s.speed < 7.999 ? { fail: '날개바퀴가 너무 느리게 돌아 물을 바깥으로 밀어내지 못해요. 원심 펌프는 빠르기가 8 이상이어야 해요.', show: 'idle' } : flowSig(s); },
    motion: function (x) { return Math.abs(x) * 12; },
    ports: function (s) { return { in: { x: 88, y: 102 }, out: { x: 182, y: s && s.dir < 0 ? 159 : 45 } }; },
    draw: function (c) {
      var g = c.g, neg = (c.inSig || {}).dir < 0, i, dots = [], X = 88, Y = 102;
      K.path(g, 'M50 160L36 200H140L126 160Z', C.steelD);
      var m = neg ? K.el('g', { transform: 'matrix(1 0 0 -1 0 ' + 2 * Y + ')' }, g) : K.group(g); // 시계 반대로 돌면 출구가 아래쪽
      // 달팽이 모양 통: 출구로 갈수록 넓어진다
      function snail(k) { var pts = [], j, a, r; for (j = 0; j <= 48; j++) { a = -PI / 2 + TAU * j / 48; r = 50 + 20 * j / 48 - k; pts.push(f(X + r * Math.cos(a)) + ' ' + f(Y + r * Math.sin(a))); } return pts; }
      K.path(m, 'M' + snail(0).join('L') + 'H182V58H' + (X + 20) + 'Z', C.steel); K.path(m, 'M' + snail(6).join('L') + 'H182V53H' + (X + 16) + 'Z', C.waterL, { 'stroke-width': 1.5 });
      var full = K.path(m, 'M' + snail(6).join('L') + 'H182V53H' + (X + 16) + 'Z', C.water, NOLINE);
      var imp = K.group(m, X, Y); K.circle(imp, 0, 0, 40, C.brass, { 'stroke-width': 2, opacity: 0.55 });
      for (i = 0; i < 6; i++) K.path(imp, 'M12 0C24 -2 34 -10 37 -22', 'none', { stroke: C.brassD, 'stroke-width': 7, transform: 'rotate(' + i * 60 + ')' });
      for (i = 0; i < 6; i++) K.path(imp, 'M12 0C24 -2 34 -10 37 -22', 'none', { 'stroke-width': 2.5, transform: 'rotate(' + i * 60 + ')' });
      K.circle(imp, 0, 0, 14, C.redL); K.circle(imp, 0, -31, 3, C.red, { 'stroke-width': 1 });
      for (i = 0; i < 18; i++) dots.push(K.circle(m, 0, 0, 3.2, '#fff', { stroke: '#3f8fc4', 'stroke-width': 1 }));
      return { update: function (t, a, b, s) {
        var q = neg ? -s.in : s.in, run = s.mode === 'run', on = run && !s.show; K.place(imp, X, Y, q); full.setAttribute('opacity', s.show ? 0.25 : 1);
        dots.forEach(function (n, j) { // 가운데에서 바깥으로 감겨 나가 출구로
          var u = K.mod(Math.abs(s.in) / 11 + j / 18, 1), r, w, x, y;
          if (u < 0.72) { var k = u / 0.72; r = 15 + 42 * Math.sqrt(k); w = -PI / 2 - 2.0 * TAU * 0.62 * (1 - k) + (j % 3) * 0.02; x = X + r * Math.cos(w); y = Y + r * Math.sin(w); } else { x = X + (u - 0.72) / 0.28 * 92; y = Y - 57 + (j % 3 - 1) * 3; }
          K.set(n, { cx: f(x), cy: f(y), opacity: on || !run ? (run ? 1 : 0.5) : 0 });
        });
      } };
    } });

  /* ---------- 물레방아(위에서 물을 받는 방식) ---------- */
  add({ id: 'water_wheel', name: '물레방아', accepts: ['flow'], movementNo: 430, desc: '물이 바퀴 칸에 담기면 물의 무게로 바퀴가 돌아요. 흐르는 물을 느리지만 힘센 회전(빠르기 1, 힘 6)으로 바꿔요.',
    transform: function (s) { return sig(s, { kind: 'rot', axis: 'h', dir: 1, speed: 1, force: 6 }); },
    ports: { in: { x: 20, y: 104 }, out: { x: 100, y: 158, behind: true } },
    draw: function (c) {
      var g = c.g, X = 100, Y = 158, R = 41, N = 10, i, fills = [], drops = [];
      K.path(g, 'M34 200V62L100 22L166 62V200Z', '#f0dcb8', { 'stroke-width': 2 }); K.path(g, 'M22 70L100 20L178 70', 'none', { 'stroke-width': 11 }); K.path(g, 'M22 70L100 20L178 70', 'none', { stroke: C.red, 'stroke-width': 6 }); // 방앗간
      K.rect(g, 84, 50, 32, 28, '#9fd2ee', 2, { 'stroke-width': 2 }); K.path(g, 'M100 50V78M84 64H116', 'none', { 'stroke-width': 2 });
      K.path(g, 'M6 192H194V200H6Z', C.water, { 'stroke-width': 2 });
      var w = K.group(g); K.circle(w, 0, 0, R - 3, C.woodD, { 'stroke-width': 2 }); K.circle(w, 0, 0, R - 15, C.wood, { 'stroke-width': 2 }); K.circle(w, 0, 0, R - 19, '#f0dcb8', { 'stroke-width': 2 });
      for (i = 0; i < 5; i++) K.path(w, 'M0 -8V-24', 'none', { stroke: C.woodD, 'stroke-width': 5, transform: 'rotate(' + i * 72 + ')' });
      var wat = K.group(g), ves = K.group(g);
      for (i = 0; i < N; i++) { fills.push(K.path(wat, '', C.water, NOLINE)); }
      for (i = 0; i < N; i++) K.path(ves, 'M25 0L36 -3L42 -13', 'none', { 'stroke-width': 3.5, transform: 'rotate(' + i * 360 / N + ')' });
      K.hub(w, 8);
      // 물길(바퀴 꼭대기 바로 앞까지)
      K.path(g, 'M44 112V200', 'none', { 'stroke-width': 8 }); K.path(g, 'M44 112V200', 'none', { stroke: C.woodD, 'stroke-width': 4 });
      K.path(g, 'M20 92H100V97H104V112H20Z', C.wood, { 'stroke-width': 2 }); var fl = K.pipe(g, 'M18 104H40', { w: 20 }); K.rect(g, 38, 96, 64, 11, C.water, 0, NOLINE);
      var mk = K.path(g, 'M40 102H100', 'none', { stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '10 16', opacity: 0.9 }), jet = K.path(g, 'M102 101Q112 102 113 120', 'none', { stroke: C.water, 'stroke-width': 8, 'stroke-linecap': 'butt' });
      for (i = 0; i < 6; i++) drops.push(K.circle(g, 0, 0, 3, C.water, { 'stroke-width': 1 }));
      return { update: function (t, a, b, s) {
        K.place(w, X, Y, s.out); K.place(ves, X, Y, s.out); fl(s.in); mk.setAttribute('stroke-dashoffset', f(-s.in));
        for (i = 0; i < N; i++) { // 꼭대기를 지난 칸부터 물이 담기고 아래로 가면서 쏟아진다
          var q = K.mod(s.out + i * TAU / N + PI / 2, TAU), amt = q < 0.2 || q > 2.7 ? 0 : q < 0.55 ? (q - 0.2) / 0.35 : q < 1.7 ? 1 : 1 - (q - 1.7), r0 = 26, r1 = 26 + 13 * K.clamp(amt, 0, 1), a0 = q - PI / 2 - 0.5, a1 = q - PI / 2 - 0.04;
          fills[i].setAttribute('d', amt > 0.03 ? 'M' + [[r0, a0], [r1, a0], [r1 + 1, (a0 + a1) / 2], [r1, a1], [r0, a1]].map(function (v) { return f(X + v[0] * Math.cos(v[1])) + ' ' + f(Y + v[0] * Math.sin(v[1])); }).join('L') + 'Z' : '');
        }
        drops.forEach(function (n, j) { var u = K.mod(s.in / 60 + j / 6, 1); K.set(n, { cx: f(X + 34 + (j % 3) * 5), cy: f(174 + 20 * u), opacity: s.mode === 'run' ? 1 : 0 }); });
      } };
    } });

  /* ---------- 수압 프레스 ---------- */
  // 작은 피스톤 지름 22, 큰 피스톤 지름 98.4 → 넓이 20배 → 힘 20배, 움직이는 거리 1/20
  function pull(s, ropeIn) { return ropeIn || !!(s && s.kind === 'lin' && s.dir < 0); }
  add({ id: 'hydraulic_press', name: '수압 프레스', accepts: ['lin', 'recip'], movementNo: 466, desc: '작은 피스톤을 누르면 물의 압력이 20배 넓은 큰 피스톤을 밀어요. 20배 세지는 대신 움직이는 거리는 1/20이 돼요.',
    transform: function (s) { return sig(s, { kind: 'lin', axis: 'h', dir: 1, speed: s.speed / 20, force: s.force * 20, traits: { held: true } }); },
    motion: function (x, q) { return (q.in.kind === 'recip' ? forward(q.mem, x) : Math.abs(x)) / 20; },
    maxIn: function (s) { return s.kind === 'recip' ? Infinity : s.axis === 'v' ? 30 : 42; },
    ports: function (s, need, ropeIn) { var v = s && s.axis === 'v'; return { in: v ? { x: 26, y: 100 } : pull(s, ropeIn) ? { x: ropeIn ? 14 : 66, y: 84, link: ropeIn ? 'rope' : undefined } : { x: 20, y: 100 }, out: { x: 184, y: 100 } }; },
    draw: function (c) {
      var g = c.g, s0 = c.inSig || {}, v = s0.axis === 'v', rec = s0.kind === 'recip', pl = pull(s0, c.ropeIn), side = pl ? -1 : 1, Y = v ? 100 - side * 34 * EK : pl ? 136 : 100, tr = trend(), i, last = null, suck = 0;
      K.path(g, 'M132 148L124 200H182L174 148Z', C.steelD, { 'stroke-width': 2 }); K.path(g, 'M84 ' + (Y + 12) + 'V200', 'none', { 'stroke-width': 9 }); K.path(g, 'M84 ' + (Y + 12) + 'V200', 'none', { stroke: C.steelD, 'stroke-width': 5 });
      var up = null, wave = null, f1 = null, f2;
      if (rec) { wave = tub(g, 94, 164, 30, 35); up = K.pipe(g, 'M114 190V' + (Y + 10), { w: 15 }); }
      // 큰 통과 작은 통이 물로 이어져 있다
      K.rect(g, 134, 45, 42, 110, C.steel, 4); K.rect(g, 70, Y - 16, 68, 32, C.steel, 3);
      K.rect(g, 139, 50.8, 32, 98.4, C.water, 0, { 'stroke-width': 1.5 }); K.rect(g, 74, Y - 11, 66, 22, C.water, 0, { 'stroke-width': 1.5 }); K.rect(g, 130, Y - 10, 14, 20, C.water, 0, NOLINE);
      if (rec) K.rect(g, 110, Y + 8, 8, 9, C.water, 0, NOLINE);
      function flap(x, y, r) { var q = K.group(g); K.path(q, 'M0 0V' + r, 'none', { 'stroke-width': 6 }); K.path(q, 'M0 0V' + r, 'none', { stroke: C.red, 'stroke-width': 3 }); return function (a) { K.place(q, x, y, a); }; }
      f2 = flap(135, Y - 9, 18); if (rec) f1 = flap(109, Y + 13, 10);
      var big = K.group(g); K.rect(big, 0, -49.2, 12, 98.4, C.brass, 0); K.rect(big, 12, -17, 26, 34, C.brass, 2);
      var arrows = []; [-32, 32].forEach(function (y) { arrows.push(K.path(g, 'M141.5 ' + (93 + y) + 'L149.5 ' + (100 + y) + 'L141.5 ' + (107 + y) + 'Z', '#fff', { 'stroke-width': 1.5 })); });
      var rod = K.rod(g, { w: 11 }), small = K.group(g); K.rect(small, -10, -11, 10, 22, C.redL, 0);
      var el = v ? elbow(g, side) : null, lev = null, pin = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 });
      var line = c.ropeIn && !v ? K.rope(g) : null;
      if (pl && !v) { K.path(g, 'M44 110L34 200H54Z', C.steelD, { 'stroke-width': 2 }); lev = K.group(g); K.path(lev, 'M0 -27V27', 'none', { 'stroke-width': 13 }); K.path(lev, 'M0 -27V27', 'none', { stroke: C.redL, 'stroke-width': 8 }); K.circle(lev, 0, 0, 6, C.paper, { 'stroke-width': 2 }); [-26, 26].forEach(function (y) { K.circle(lev, 0, y, 4.5, C.paper, { 'stroke-width': 2 }); }); }
      var n1 = K.label(g, 104, Y - 24, '×1', { 'font-size': 17, fill: C.red }), n2 = K.label(g, 155, 38, '×20', { 'font-size': 19, fill: C.brassD });
      return { update: function (t, a, b, s) {
        var x = pl ? -Math.abs(s.in) : s.in, e, face, k = tr(pl ? -x : x, s.dt), run = s.mode === 'run'; if (pl && rec) x = s.in;
        if (v) { e = el.at(x); face = (rec ? 105 : 84) + (e - 60); }
        else if (pl) { var q = Math.asin(K.clamp((16 + x) / 26, -0.99, 1)); K.place(lev, 50, 110, q); e = 50 - 26 * Math.sin(q); face = 87 + Math.abs(x); K.set(pin, { opacity: 0 }); if (line) line('M14 84H' + f(50 + 26 * Math.sin(q))); }
        else { e = 20 + x; face = (rec ? 102 : 86) + x; }
        rod(e, pl && !v ? 110 + 26 * Math.cos(Math.asin((e - 50) / 26)) : Y, face - 6, Y); K.set(pin, { cx: f(e), cy: f(Y) }); K.place(small, face, Y); K.place(big, 151 + s.out, 100);
        if (last !== null && run && s.in < last) suck += last - s.in; last = s.in;
        f2(run && k > 0 ? -0.9 * k : 0); if (rec) { f1(-PI / 2 - (run && k < 0 ? 0.9 * -k : 0)); up(suck); wave(suck); }
        arrows.forEach(function (n) { n.setAttribute('opacity', run && k > 0.2 ? 1 : 0); });
      } };
    } });

  /* ---------- 풀무 ---------- */
  add({ id: 'bellows', name: '풀무', accepts: ['recip'], movementNo: 453, desc: '주름진 주머니를 벌리면 공기가 들어오고, 누르면 좁은 주둥이로 바람이 세게 나가요.',
    transform: function (s) { return flowSig(s, { air: true }); },
    motion: function (x, q) { return forward(q.mem, x) * 2; },
    ports: function (s) { return { in: { x: s && s.axis === 'v' ? 26 : 20, y: 100 }, out: { x: 182, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', Y = pumpY(c.inSig), R = 132, h = 50, n = 5, tr = trend(), inn = [], out = [], i, take = 0, last = null;
      K.path(g, 'M50 166H150V176H50ZM62 176V200M138 176V200', C.woodD); K.path(g, 'M62 176V200M138 176V200', 'none', { 'stroke-width': 9 });
      K.rect(g, 118, 146 - (100 - Y), 12, 26 + (100 - Y), C.woodD, 0, { 'stroke-width': 2 });
      var bag = K.path(g, '', '#b5683f'), air = K.path(g, '', C.waterL, { 'stroke-width': 1.5 }), folds = K.path(g, '', 'none', { 'stroke-width': 2 });
      for (i = 0; i < 6; i++) inn.push(K.circle(g, 0, 0, 3.6, '#fff', { stroke: C.steelD, 'stroke-width': 1.5 }));
      K.path(g, 'M' + R + ' ' + (Y - h - 6) + 'H' + (R + 11) + 'V' + (Y + h + 6) + 'H' + R + 'Z', C.wood);
      K.path(g, 'M' + (R + 11) + ' ' + (Y - 22) + 'L172 90V110L' + (R + 11) + ' ' + (Y + 22) + 'Z', C.brass); var p = K.pipe(g, 'M164 100H182', { w: 20, fluid: C.waterL }); K.path(g, 'M172 86V114', 'none', { 'stroke-width': 5 });
      for (i = 0; i < 4; i++) out.push(K.circle(g, 0, 0, 3, '#fff', { stroke: C.steelD, 'stroke-width': 1.5 }));
      var board = K.group(g); K.rect(board, -11, -h - 6, 11, 2 * h + 12, C.wood, 2); K.rect(board, -11, 18, 11, 22, C.hole, 0, { 'stroke-width': 2 });
      var flap = K.group(board, 2, 17); K.path(flap, 'M0 0V23', 'none', { 'stroke-width': 7 }); K.path(flap, 'M0 0V23', 'none', { stroke: C.red, 'stroke-width': 3.5 });
      var rod = K.rod(g, { w: 12, color: C.redL }), el = v ? elbow(g, 1) : null, pin = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, b, s) {
        var e = el ? el.at(s.in) : 20 + s.in, x = (el ? 96 : 74) + (el ? s.in * EK : s.in), w = (R - x) / n, k = tr(s.in, s.dt), run = s.mode === 'run', up = '', dn = '', fo = '', j;
        for (j = 0; j < n; j++) { var x1 = x + j * w; up += 'L' + f(x1 + w / 2) + ' ' + (Y - h) + 'L' + f(x1 + w) + ' ' + (Y - h + 13); dn = 'L' + f(x1 + w / 2) + ' ' + (Y + h) + 'L' + f(x1) + ' ' + (Y + h - 13) + dn; fo += 'M' + f(x1 + w / 2) + ' ' + (Y - h) + 'V' + (Y - h + 20) + 'M' + f(x1 + w / 2) + ' ' + (Y + h) + 'V' + (Y + h - 20); }
        bag.setAttribute('d', 'M' + f(x) + ' ' + (Y - h + 13) + up + 'V' + (Y + h - 13) + dn + 'Z'); folds.setAttribute('d', fo);
        air.setAttribute('d', 'M' + f(x) + ' ' + (Y - h + 21) + 'H' + R + 'V' + (Y + h - 21) + 'H' + f(x) + 'Z');
        K.place(board, x, Y); rod(e, Y, x - 11, Y); K.set(pin, { cx: f(e), cy: f(Y) }); flap.setAttribute('transform', 'translate(2 17) rotate(' + (run ? f(-55 * Math.max(0, -k)) : 0) + ')'); p(s.out);
        if (last !== null && s.in < last) take += last - s.in; last = s.in;
        inn.forEach(function (q, j) { var u = K.mod(take / 60 + j / 6, 1); K.set(q, { cx: f(x - 22 + 50 * u), cy: f(Y + 30 - 14 * u * u + (j % 3 - 1) * 5), opacity: run && k < -0.2 ? f(1 - u * 0.5) : 0 }); });
        out.forEach(function (q, j) { var u = K.mod(s.out / 70 + j / 4, 1); K.set(q, { cx: f(R + 10 + 36 * u), cy: f(Y + (100 - Y) * u + (j % 2 ? 1 : -1) * 9 * (1 - u)), opacity: run && k > 0.2 ? 1 : 0 }); });
      } };
    } });
})(window.G507);
;
/* ── js/parts/steam.js ── */
/* 기계공방 507 — 증기 부품 묶음. 증기는 밝은 색(C.steam), 일을 마치고 나가는 증기는 어두운 색(USED) */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, ROT = ['rot', 'interm', 'osc'], PI = Math.PI;
  var USED = '#8fa1af', NOLINE = { stroke: 'none' };
  function add(d) { d.cat = d.cat || 'steam'; G.registerPart(d); }
  function f(v) { return v.toFixed(1); }
  function steamPipe(g, d, w) { return K.pipe(g, d, { w: w || 20, fluid: C.steam, mark: C.steelD }); }

  /* ---------- 보일러 ---------- */
  add({ id: 'boiler', name: '보일러', accepts: ['heat'], desc: '불의 열로 통 속의 물을 끓여 증기를 만들어요. 갇힌 증기는 밖으로 나가려고 세게 밀어요.',
    transform: function (s) { return sig(s, { kind: 'steam', axis: 'h', dir: 1, speed: 1, force: 4 }); },
    ports: { in: { x: 22, y: 160 }, out: { x: 182, y: 100 } },
    draw: function (c) {
      var g = c.g, i, fl = [], bub = [], vap = [];
      var out = steamPipe(g, 'M90 52V24H168V100H182');
      K.path(g, 'M20 200V132H156V200Z', '#c77b5c'); K.path(g, 'M20 150H156M20 168H156M20 186H156M50 132V150M110 132V150M140 150V168M140 168V186M128 186V200', 'none', { 'stroke-width': 1.5, opacity: 0.4 });
      K.path(g, 'M38 194V144H132V194Z', '#3a2a26');
      for (i = 0; i < 4; i++) fl.push(K.path(g, 'M0 0C-15 -10 -12 -24 -2 -42C2 -30 15 -26 12 -10C10 -3 5 0 0 0Z', i % 2 ? '#ffd24d' : C.fire, { 'stroke-width': 2 }));
      K.path(g, 'M34 194H136', 'none', { 'stroke-width': 7 }); K.path(g, 'M34 194H136', 'none', { stroke: C.steelD, 'stroke-width': 3 });
      var heat = K.pipe(g, 'M22 160H40', { w: 20, fluid: C.fire, mark: '#ffe08a' });
      K.rect(g, 72, 42, 36, 24, C.brass, 6);
      K.rect(g, 14, 58, 148, 82, C.steel, 36); K.rect(g, 23, 67, 130, 64, C.steam, 28, { 'stroke-width': 2 }); K.rect(g, 81, 52, 18, 18, C.steam, 0, NOLINE);
      var wat = K.path(g, '', C.water, { 'stroke-width': 1.5 });
      for (i = 0; i < 9; i++) bub.push(K.circle(g, 0, 0, 3 + i % 3, '#fff', { stroke: '#3f8fc4', 'stroke-width': 1.2 }));
      for (i = 0; i < 6; i++) vap.push(K.path(g, 'M0 0q-4 -4 0 -8t0 -8', 'none', { stroke: C.steelD, 'stroke-width': 2.5 }));
      return { update: function (t, a, b, s) {
        var run = s.mode === 'run', q = s.in, d = '', x; out(s.out); heat(s.in);
        fl.forEach(function (n, j) { n.setAttribute('transform', 'translate(' + (52 + j * 22) + ' 192) scale(1 ' + (0.9 + 0.16 * Math.sin(t * 10 + j * 2.1)).toFixed(3) + ')'); });
        for (x = 27; x <= 149; x += 6.1) d += (d ? 'L' : 'M') + f(x) + ' ' + f(98 + (run ? 2.2 : 0.8) * Math.sin(x / 7 + q / 9));
        wat.setAttribute('d', d + 'V100Q151 129.500 124 129.500H52Q25 129.500 27 100Z');
        bub.forEach(function (n, j) { var u = K.mod(q / 70 + j * 0.37, 1); K.set(n, { cx: f(42 + j * 11.5 + 3 * Math.sin(u * 9)), cy: f(126 - 26 * u), opacity: run ? f(Math.min(1, 4 * (1 - u))) : 0 }); });
        vap.forEach(function (n, j) { var u = K.mod(q / 90 + j / 6, 1); n.setAttribute('transform', 'translate(' + f(44 + j * 18 + (90 - 44 - j * 18) * u * u) + ' ' + f(95 - 22 * u) + ')'); n.setAttribute('opacity', run ? f(Math.min(1, 3 * (1 - u))) : 0); });
      } };
    } });

  /* ---------- 안전 밸브 ---------- */
  add({ id: 'safety_valve', name: '안전 밸브', accepts: ['steam'], desc: '증기 압력이 너무 높아지면 추를 밀어 올리고 저절로 열려 남는 증기를 빼내요. 보일러가 터지는 것을 막아 줘요.',
    transform: function (s) { return sig(s, { traits: { safe: true } }); },
    ports: { in: { x: 20, y: 140 }, out: { x: 180, y: 140 } },
    draw: function (c) {
      var g = c.g, i, X = 66, puff = [];
      K.stand(g, 40, 148, 200, 12); K.stand(g, 160, 148, 200, 12);
      K.rect(g, X - 14, 84, 28, 50, C.steel, 2); K.rect(g, X - 8, 82, 16, 54, C.steam, 0, NOLINE);
      var p = steamPipe(g, 'M20 140H180', 26); K.rect(g, X - 8, 120, 16, 14, C.steam, 0, NOLINE);
      var ups = []; for (i = 0; i < 3; i++) ups.push(K.circle(g, X, 0, 3, C.steelD, NOLINE));
      K.path(g, 'M' + (X - 20) + ' 82H' + (X - 8) + 'V90H' + (X - 20) + 'ZM' + (X + 20) + ' 82H' + (X + 8) + 'V90H' + (X + 20) + 'Z', C.brass, { 'stroke-width': 2 });
      for (i = 0; i < 10; i++) puff.push(K.circle(g, 0, 0, 8, '#fff', { stroke: C.steelD, 'stroke-width': 1.5 }));
      // 지레: 왼쪽 끝이 받침점, 오른쪽 끝에 추
      K.path(g, 'M26 126V60', 'none', { 'stroke-width': 11 }); K.path(g, 'M26 126V60', 'none', { stroke: C.steelD, 'stroke-width': 6 });
      var disc = K.group(g); K.path(disc, 'M-13 0H13L8 8H-8Z', C.red, { 'stroke-width': 2 }); K.rect(disc, -3, -19, 6, 19, C.red, 0, { 'stroke-width': 2 });
      var lev = K.group(g); K.path(lev, 'M0 0H112', 'none', { 'stroke-width': 11 }); K.path(lev, 'M0 0H112', 'none', { stroke: C.brass, 'stroke-width': 6 }); K.circle(lev, 0, 0, 5, C.paper, { 'stroke-width': 2 });
      var wt = K.group(g); K.path(wt, 'M0 0V12', 'none', { 'stroke-width': 4 }); K.path(wt, 'M-13 12H13L18 44H-18Z', C.steelD); K.label(wt, 0, 36, '추', { 'font-size': 18 });
      // 압력계: 빨간 구역에 들어가면 밸브가 열린다
      K.rect(g, 153, 92, 10, 38, C.brass, 0, { 'stroke-width': 2 }); K.circle(g, 166, 70, 26, C.paper); K.path(g, 'M' + f(166 + 19 * Math.cos(-0.5)) + ' ' + f(70 + 19 * Math.sin(-0.5)) + 'A19 19 0 0 1 ' + f(166 + 19 * Math.cos(0.6)) + ' ' + f(70 + 19 * Math.sin(0.6)), 'none', { stroke: C.bad, 'stroke-width': 6, 'stroke-linecap': 'butt' });
      var nd = K.group(g, 166, 70); K.path(nd, 'M-5 0H18', 'none', { stroke: C.red, 'stroke-width': 3.5 }); K.circle(nd, 0, 0, 3.5, C.ink);
      return { update: function (t, a, b, s) {
        var run = s.mode === 'run', u = K.mod(s.in / 300, 1), open = run ? K.ease((u - 0.55) / 0.07) * (1 - K.ease((u - 0.9) / 0.08)) : 0, pr = run ? (u < 0.55 ? u / 0.55 : u < 0.9 ? 1 - (u - 0.55) * 0.9 : (1 - u) / 0.1 * 0.68) : 0.15, h = 9 * open, q = -h / (X - 26);
        p(s.in); K.place(disc, X, 82 - h); K.place(lev, 26, 62, q); K.place(wt, 26 + 104 * Math.cos(q), 62 + 104 * Math.sin(q)); K.place(nd, 166, 70, -PI + pr * (PI + 0.1));
        ups.forEach(function (n, j) { K.set(n, { cy: f(130 - 44 * K.mod(s.in / 60 + j / 3, 1)), opacity: open > 0.3 ? 1 : 0 }); });
        puff.forEach(function (n, j) { var w = K.mod(s.in / 75 + j / 10, 1), sd = j % 2 ? 1 : -1; K.set(n, { cx: f(X + sd * (14 + 30 * w)), cy: f(80 - 66 * w * w - 6 * w), r: f(4 + 9 * w), opacity: f(open * (1 - w)) }); });
      } };
    } });

  /* ---------- 미끄럼 밸브 ---------- */
  // 위상 s.phase = 크랭크 각. 밸브 위치는 cos(각) → 오른쪽이면 왼쪽 길로 증기가 들어간다(피스톤이 오른쪽으로 가는 때와 같다)
  add({ id: 'slide_valve', name: '미끄럼 밸브', accepts: ['steam'], movementNo: 418, desc: '상자 속 밸브가 좌우로 미끄러지며 증기 길을 번갈아 열어요. 피스톤의 양쪽에 증기를 차례로 넣어 줘서 왕복하게 해요.',
    transform: function (s) { return sig(s, { traits: { valved: true } }); },
    ports: { in: { x: 18, y: 72 }, out: { x: 182, y: 100 } },
    draw: function (c) {
      var g = c.g, X = 88;
      K.path(g, 'M52 168L44 200H132L124 168Z', C.steelD, { 'stroke-width': 2 });
      // 두 갈래 길: A(왼쪽 구멍) · B(오른쪽 구멍), 가운데는 나가는 길
      var dA = 'M60 104V160H152V106H182', dB = 'M116 104V136H138V93H182', dE = 'M88 104V192';
      K.rect(g, 32, 98, 112, 76, C.steel, 4);
      function duct(d) { K.path(g, d, 'none', { 'stroke-width': 15, 'stroke-linecap': 'butt' }); var q = K.path(g, d, 'none', { 'stroke-width': 11, 'stroke-linecap': 'butt' }), m = K.path(g, d, 'none', { 'stroke-width': 3, 'stroke-dasharray': '8 12' });
        return function (live, x) { q.setAttribute('stroke', live ? '#fff' : USED); m.setAttribute('stroke', live ? C.red : C.ink); m.setAttribute('opacity', live ? 1 : 0.5); m.setAttribute('stroke-dashoffset', f(live ? -x : x)); }; }
      var A = duct(dA), E = duct(dE), B = duct(dB);
      // 증기 상자
      K.rect(g, 28, 34, 120, 68, C.steel, 5); K.rect(g, 34, 40, 108, 60, C.steam, 0, { 'stroke-width': 1.5 });
      var inn = steamPipe(g, 'M18 72H38'); K.path(g, 'M34 100H54M66 100H82M94 100H110M122 100H142', 'none', { 'stroke-width': 6, 'stroke-linecap': 'butt' });
      var dots = [], i; for (i = 0; i < 6; i++) dots.push(K.circle(g, 0, 0, 3.4, C.steelD, NOLINE));
      var rod = K.rod(g, { w: 9 }), val = K.group(g, X, 100); // D 자 밸브: 속이 비어 나가는 길과 한쪽 구멍을 잇는다
      K.path(val, 'M-35 -2V-30Q-35 -38 -27 -38H27Q35 -38 35 -30V-2H20V-16Q20 -22 14 -22H-14Q-20 -22 -20 -16V-2Z', C.redL); K.path(val, 'M-20 -2V-16Q-20 -22 -14 -22H14Q20 -22 20 -16V-2Z', USED, { 'stroke-width': 1.5 });
      var la = K.label(g, 176, 130, 'A', { 'font-size': 17 }), lb = K.label(g, 184, 84, 'B', { 'font-size': 17 });
      return { update: function (t, a, b, s) {
        var k = Math.cos(s.phase), x = 15 * k, left = k > 0; K.place(val, X + x, 100); rod(X + x + 34, 76, 156 + x, 76); inn(s.in);
        A(left, s.in); B(!left, s.in); E(false, -s.in); la.setAttribute('fill', left ? C.red : C.ink); lb.setAttribute('fill', left ? C.ink : C.red);
        dots.forEach(function (n, j) { var u = K.mod(s.in / 110 + j / 6, 1), tx = left ? 46 : 130, px = 38 + (tx - 38) * Math.min(1, u * 1.35), py = u < 0.74 ? 50 + (j % 2) * 5 : 50 + (u - 0.74) / 0.26 * 46; K.set(n, { cx: f(px), cy: f(py), opacity: s.mode === 'run' ? 1 : 0 }); });
      } };
    } });

  /* ---------- 실린더와 피스톤 ---------- */
  var AMP = 28;
  add({ id: 'steam_cylinder', name: '실린더와 피스톤', accepts: ['steam'], desc: '증기가 피스톤을 밀어 막대를 움직여요. 증기가 양쪽에서 번갈아 들어와야 계속 왕복할 수 있어요.',
    transform: function (s) { return s.traits.valved ? sig(s, { kind: 'recip', axis: 'h', dir: 1 }) : { fail: '증기가 피스톤의 한쪽으로만 들어가 한 번 밀고 멈췄어요. 증기를 양쪽에 번갈아 넣어 주는 밸브가 먼저 있어야 해요.', show: 'idle' }; },
    motion: function (x, q) { var ph = q.phase - PI / 2; return { x: AMP * Math.cos(ph), phase: ph }; },
    ports: { in: { x: 18, y: 100 }, out: { x: 176, y: 100 } },
    draw: function (c) {
      var g = c.g, x0 = 44, x1 = 136, Y = 118, h = 30, valved = !c.inSig || !!c.inSig.traits.valved;
      K.path(g, 'M58 152L50 200H130L122 152Z', C.steelD, { 'stroke-width': 2 });
      var dA = 'M18 104H28V74H58V90', dB = 'M18 95H19V56H122V90';
      function duct(d) { K.path(g, d, 'none', { 'stroke-width': 15, 'stroke-linecap': 'butt' }); var q = K.path(g, d, 'none', { 'stroke-width': 11, 'stroke-linecap': 'butt' }), m = K.path(g, d, 'none', { 'stroke-width': 3, 'stroke-dasharray': '8 12' });
        return function (live, x) { q.setAttribute('stroke', live ? '#fff' : USED); m.setAttribute('stroke', live ? C.red : C.ink); m.setAttribute('opacity', live ? 1 : 0.5); m.setAttribute('stroke-dashoffset', f(live ? -x : x)); }; }
      var B = duct(dB), A = duct(dA);
      K.rect(g, x0 - 8, Y - h - 7, x1 - x0 + 16, 2 * h + 14, C.steel, 5);
      var L = K.rect(g, x0, Y - h, 10, 2 * h, '#fff', 0, { 'stroke-width': 1.5 }), R = K.rect(g, x0, Y - h, 10, 2 * h, USED, 0, { 'stroke-width': 1.5 });
      K.rect(g, 52.5, 86, 11, 6, '#fff', 0, NOLINE); var pa = K.rect(g, 52.5, 82, 11, 8, '#fff', 0, NOLINE), pb = K.rect(g, 116.5, 82, 11, 8, '#fff', 0, NOLINE);
      var dots = [], i; for (i = 0; i < 7; i++) dots.push(K.circle(g, 0, 0, 3.4, C.steelD, NOLINE));
      var rod = K.rod(g, { w: 12 }), pis = K.group(g); K.rect(pis, -8, -h, 16, 2 * h, C.brass, 0); K.path(pis, 'M-3 -' + h + 'V' + h + 'M3 -' + h + 'V' + h, 'none', { 'stroke-width': 1.5 });
      K.rect(g, x1, Y - 13, 15, 26, C.brassD, 2, { 'stroke-width': 2 });
      var head = K.group(g); K.rect(head, -7, -11, 14, 40, C.steel, 3, { 'stroke-width': 2 }); var ar = K.group(g); K.arrow(ar, 0, 0, 17, 0, C.red);
      return { update: function (t, a, b, s) {
        var run = s.mode === 'run', stuck = !valved && run, c0 = s.phase, x = valved ? s.out : run ? AMP * Math.sin(Math.min(c0, PI / 2)) : 0, left = valved ? Math.cos(c0) > 0 : true, px = 90 + x, go = stuck ? Math.min(s.in, 40 * PI / 2) : s.in;
        K.place(pis, px, Y); rod(px, Y, 168 + x, Y); K.place(head, 172 + x, 100);
        K.set(L, { width: f(px - 8 - x0), fill: left ? '#fff' : USED }); K.set(R, { x: f(px + 8), width: f(x1 - px - 8), fill: left ? USED : '#fff' }); pa.setAttribute('fill', left ? '#fff' : USED); pb.setAttribute('fill', left ? USED : '#fff');
        A(left, go); B(!left, go);
        dots.forEach(function (n, j) { var w = left ? px - 8 - x0 - 8 : x1 - px - 16, u = K.mod(go / 50 + j / 7, 1); K.set(n, { cx: f(left ? x0 + 5 + w * u : x1 - 5 - w * u), cy: f(Y + (j % 4 - 1.5) * 14), opacity: run && w > 4 ? 1 : 0 }); });
        ar.setAttribute('transform', 'translate(' + f(px + (left ? 12 : -12)) + ' ' + Y + ') scale(' + (left ? 1 : -1) + ' 1)'); ar.setAttribute('opacity', run && !(stuck && c0 > PI / 2) ? 1 : 0);
      } };
    } });

  /* ---------- 원심 조속기 ---------- */
  add({ id: 'governor', name: '원심 조속기', accepts: ROT, axisAware: true, movementNo: 161, desc: '빨리 돌수록 공이 바깥으로 벌어지며 올라가요. 그러면 밸브가 좁아져 느려지고, 느려지면 다시 열려서 빠르기를 일정하게 지켜 줘요.',
    transform: function (s) { return sig(s, { traits: { steady: true } }); },
    ports: function () { return { in: { x: 84, y: 166 }, out: { x: 84, y: 166, behind: true } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', X = 84, T = 30, A = 62, i, open = 0, sp = (c.inSig || {}).speed || 1, goal = 0.34 + 0.72 * sp / (sp + 2), low = null, gear = null;
      K.path(g, 'M30 200V126H46V188H122V126H138V200Z', C.steel, { 'stroke-width': 2 });
      K.shaft(g, X, 16, X, v ? 190 : 140, 11);
      if (!v) low = K.bevelSide(g, { x: X, y: 134, r: 30, h: 12, N: 16, flip: true });
      K.path(g, 'M30 118H' + (X - 8) + 'V126H30ZM138 118H' + (X + 8) + 'V126H138Z', C.steelD, { 'stroke-width': 2 });
      if (!v) gear = K.gear(g, { x: X, y: 166, m: 3.4, N: 16, fill: C.redL, dark: C.red, hub: 8 });
      // 증기(물) 관의 문: 공이 벌어질수록 닫힌다
      K.path(g, 'M170 154V200', 'none', { 'stroke-width': 9 }); K.path(g, 'M148 141H198', 'none', { 'stroke-width': 30, 'stroke-linecap': 'butt' }); K.path(g, 'M148 141H198', 'none', { stroke: C.steam, 'stroke-width': 25, 'stroke-linecap': 'butt' });
      var fl = K.path(g, 'M148 146H198', 'none', { stroke: C.steelD, 'stroke-width': 3, 'stroke-dasharray': '10 16' }), gate = K.group(g); K.path(gate, 'M0 0V20', 'none', { 'stroke-width': 5 }); K.rect(gate, -5, 19, 10, 26, C.red, 1, { 'stroke-width': 2 }); K.rect(g, 161, 121, 18, 8, C.brassD, 2, { 'stroke-width': 2 });
      var lev = K.rod(g, { w: 9, color: C.teal }), balls = [], arms = [], lks = [];
      for (i = 0; i < 2; i++) { lks.push(K.rod(g, { w: 8 })); arms.push(K.rod(g, { w: 9, color: C.brass })); }
      var sl = K.group(g); K.rect(sl, -14, -9, 28, 18, C.teal, 3); K.path(sl, 'M-14 0H14', 'none', { 'stroke-width': 2 }); var mark = K.path(sl, '', 'none', { 'stroke-width': 3 });
      for (i = 0; i < 2; i++) { var b = K.group(g); K.circle(b, 0, 0, 14, C.brass); K.circle(b, -4, -5, 3.5, '#fff', NOLINE); balls.push(b); }
      K.rect(g, X - 10, T - 12, 20, 13, C.brassD, 3, { 'stroke-width': 2 });
      K.path(g, 'M140 92V122', 'none', { 'stroke-width': 7 }); K.circle(g, 140, 92, 5, C.paper, { 'stroke-width': 2 });
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', want = run ? 1 + 0.05 * Math.sin(s.in / 5) : 0; if (!run) open = 0; else open += (want - open) * Math.min(1, s.dt * 2.2);
        var th = 0.3 + (goal - 0.3) * open, r = A * Math.sin(th), by = T + A * Math.cos(th), k = Math.cos(s.in), sy = T + 2 * 38 * Math.cos(th) + 8;
        if (gear) { gear.turn(s.in); low.turn(s.in); }
        [1, -1].forEach(function (d, j) { var x = d * r * k; arms[j](X + d * 3, T, X + x, by); lks[j](X + x * 38 / A, T + 38 * Math.cos(th), X + 10 * d * (k * d > 0 === d > 0 ? 1 : -1) * 0.9, sy); K.place(balls[j], X + x, by); var z = 1 + 0.1 * d * Math.sin(s.in); balls[j].setAttribute('transform', 'translate(' + f(X + x) + ' ' + f(by) + ') scale(' + z.toFixed(3) + ')'); });
        K.place(sl, X, sy); mark.setAttribute('d', Math.sin(s.in) > 0 ? 'M' + f(-13 * k) + ' -8V8' : '');
        // 슬리브가 올라가면 지레가 문을 좁힌다
        var up = (T + 76 * Math.cos(0.3) + 8 - sy), q = K.clamp(up / 34, 0, 1), ly = sy, ey = 92 + (92 - ly) * 32 / 42; lev(X + 14, ly, 170, ey);
        K.place(gate, 170, ey); fl.setAttribute('stroke-dashoffset', f(-Math.abs(s.in) * 14)); fl.setAttribute('stroke-width', f(5 - 3 * q));
      } };
    } });
})(window.G507);
;
/* ── js/parts/tool.js ── */
/* 기계공방 507 — 지레·링크 부품 묶음 (직선/왕복 → 직선/왕복) */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, PI = Math.PI;
  function add(d) { d.cat = 'tool'; d.accepts = ['lin', 'recip']; G.registerPart(d); }
  // 직선 운동은 한쪽으로 기울인 자세에서 시작해 반대쪽까지 쓴다. 왕복은 가운데에서 시작
  function start(s, half) { return s && s.kind === 'lin' ? -half * (s.dir < 0 ? -1 : 1) : 0; }
  function guide(g, x, y) { K.rect(g, x - 8, y - 13, 16, 26, C.steelD, 3, { 'stroke-width': 2 }); }
  function vguide(g, x, y) { K.rect(g, x - 14, y - 8, 28, 16, C.steelD, 3, { 'stroke-width': 2 }); }
  function pin(g) { return K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 }); }
  function put(p, x, y) { K.set(p, { cx: x.toFixed(2), cy: y.toFixed(2) }); }
  function slot(g, x, y, w, h) { K.rect(g, x - w / 2, y - h / 2, w, h, C.hole, Math.min(w, h) / 2, { 'stroke-width': 2 }); }

  /* ---------- 지레: 긴 팔(57) 아래쪽을 밀면 짧은 팔(19) 위쪽이 반대로 세게 움직인다 ---------- */
  var L1 = 57, L2 = 19, LH = 30;
  add({ id: 'lever', name: '지레', movementNo: 457, desc: '받침점에서 먼 쪽을 밀면 가까운 쪽이 반대로 움직여요. 3배 적게 움직이는 대신 힘이 3배 세져요.',
    transform: function (s) { return sig(s, { dir: -s.dir, speed: s.speed / 3, force: s.force * 3 }); },
    motion: function (x, q) { return { x: -x / 3, phase: q.phase + (q.in.kind === 'recip' ? PI : 0) }; },
    maxIn: function (s) { return s.kind === 'lin' ? 2 * LH : Infinity; },
    ports: { in: { x: 22, y: 84 + L1 }, out: { x: 178, y: 84 - L2 } },
    draw: function (c) {
      var g = c.g, x0 = start(c.inSig, LH), Y = 84;
      K.stand(g, 30, Y + L1, 200, 12); K.path(g, 'M92 ' + Y + 'L78 200H122L108 ' + Y + 'Z', C.steel, { 'stroke-width': 2 }); K.stand(g, 158, Y - L2, 200, 14);
      var a = K.rod(g, { w: 12 }), b = K.rod(g, { w: 12, color: C.tealL }), lev = K.group(g);
      K.path(lev, 'M-9 -28A9 9 0 0 1 9 -28L11 0L9 72A9 9 0 0 1 -9 72L-11 0Z', C.wood); slot(lev, 0, L1 + 5, 10, 24); slot(lev, 0, -L2 - 2, 10, 16); K.circle(lev, 0, 0, 9, C.red); K.circle(lev, 0, 0, 3, C.paper, { 'stroke-width': 1.5 });
      var p1 = pin(g), p2 = pin(g); guide(g, 30, Y + L1); guide(g, 158, Y - L2);
      return { update: function (t, i, o, s) {
        var x = x0 + s.in; K.place(lev, 100, Y, -Math.atan(x / L1)); put(p1, 100 + x, Y + L1); put(p2, 100 - x / 3, Y - L2); a(22 + s.in, Y + L1, 100 + x, Y + L1); b(100 - x / 3, Y - L2, 178 - s.in / 3, Y - L2);
      } };
    } });

  /* ---------- 벨 크랭크: ㄱ자 지레. 오른쪽 ↔ 위쪽 ---------- */
  var BA = 54, BH = 28;
  add({ id: 'bell_crank', name: '벨 크랭크', movementNo: 126, desc: 'ㄱ자로 꺾인 지레예요. 옆으로 밀거나 당기는 움직임을 위아래 움직임으로(또는 반대로) 90° 꺾어 줘요.',
    transform: function (s) { return sig(s, { axis: s.axis === 'h' ? 'v' : 'h' }); },
    motion: function (x, q) { return { x: x, phase: q.phase }; },
    maxIn: function (s) { return s.kind === 'lin' ? 2 * BH : Infinity; },
    ports: function (s) { return s && s.axis === 'v' ? { in: { x: 76, y: 100 }, out: { x: 176, y: 100 } } : { in: { x: 22, y: 100 }, out: { x: 124, y: 100 } }; },
    draw: function (c) {
      var g = c.g, v = c.inSig && c.inSig.axis === 'v', x0 = start(c.inSig, BH), PX = v ? 76 + BA : 124 - BA, PY = v ? 100 + BA : 100 - BA, VX = v ? 76 : 124, h, u, cr, p1, p2;
      if (v) { K.path(g, 'M' + (PX - 12) + ' ' + PY + 'L' + (PX - 22) + ' 200H' + (PX + 22) + 'L' + (PX + 12) + ' ' + PY + 'Z', C.steel, { 'stroke-width': 2 }); K.stand(g, 162, 100, 200, 12); K.path(g, 'M26 200V48H62V64H42V200Z', C.steel, { 'stroke-width': 2 }); }
      else { K.path(g, 'M44 200V' + (PY - 8) + 'H' + PX + 'V' + (PY + 8) + 'H58V200Z', C.steel, { 'stroke-width': 2 }); K.stand(g, VX, 140, 200, 16); }
      h = K.rod(g, { w: 12 }); u = K.rod(g, { w: 12, color: C.tealL }); cr = K.group(g);
      if (v) { K.path(cr, 'M-' + (BA + 12) + ' -9H-9V-' + (BA + 12) + 'H9V0A9 9 0 0 1 0 9H-' + (BA + 12) + 'Z', C.brass); slot(cr, -BA - 2, 0, 20, 10); slot(cr, 0, -BA - 2, 10, 20); }
      else { K.path(cr, 'M0 -9H' + (BA + 12) + 'V9H9V' + (BA + 12) + 'H-9V0A9 9 0 0 1 0 -9Z', C.brass); slot(cr, BA + 2, 0, 20, 10); slot(cr, 0, BA + 2, 10, 20); }
      K.circle(cr, 0, 0, 7, C.red, { 'stroke-width': 2 }); p1 = pin(g); p2 = pin(g); if (v) { vguide(g, VX, 56); guide(g, 162, 100); } else { vguide(g, VX, 140); K.stand(g, 30, 113, 200, 8); guide(g, 30, 100); }
      return { update: function (t, i, o, s) {
        var x = x0 + s.in; // 세로 막대는 위가 +
        if (v) { K.place(cr, PX, PY, Math.atan(x / BA)); put(p1, PX - BA, PY - x); put(p2, PX + x, PY - BA); u(VX, PY - x, VX, 24 - x); h(PX + x, 100, 176 + s.in, 100); }
        else { K.place(cr, PX, PY, -Math.atan(x / BA)); put(p1, PX + x, 100); put(p2, VX, PY - x); h(22 + s.in, 100, PX + x, 100); u(VX, PY - x, VX, 174 - x); }
      } };
    } });

  /* ---------- 토글 조인트: 굽은 무릎이 펴질수록 아주 조금, 아주 세게 민다 ----------
   * 비스듬한 홈판이 56 나아가는 동안 무릎이 18 올라가 두 팔이 곧게 펴지고, 머리는 평균 1/10 만큼 나아간다 */
  var TL = 55, TH = 17.45, TX = 28, KX = 92, TY = 82;
  function bend(x) { var h = TH * (1 - K.clamp((x + TX) / (2 * TX), 0, 1)); return { h: h, d: 2 * (TL - Math.sqrt(TL * TL - h * h)) }; }
  var D0 = bend(-TX).d;
  add({ id: 'toggle_joint', name: '토글 조인트', movementNo: 140, desc: '무릎처럼 굽은 두 팔을 곧게 펴면서 밀어요. 움직임은 10배 작아지지만 힘은 10배나 세져요.',
    transform: function (s) { return sig(s, { speed: s.speed / 10, force: s.force * 10 }); },
    motion: function (x, q) { var s = q.in; return { x: s.kind === 'lin' ? bend(start(s, TX)).d - bend(start(s, TX) + x).d : D0 / 2 - bend(x).d, phase: q.phase }; },
    maxIn: function (s) { return s.kind === 'lin' ? 2 * TX : Infinity; },
    ports: { in: { x: 14, y: 118 }, out: { x: 180, y: TY } },
    draw: function (c) {
      var g = c.g, x0 = start(c.inSig, TX), lin = c.inSig && c.inSig.kind === 'lin', AX = KX - TL; // 왼쪽 팔의 고정점
      K.path(g, 'M8 200V58H' + (AX + 8) + 'V' + (TY + 12) + 'H' + (AX - 12) + 'V74H22V200Z', C.steel, { 'stroke-width': 2 });
      K.path(g, 'M36 138H186V146H36Z', C.steelD, { 'stroke-width': 2 }); K.path(g, 'M48 146V199M174 146V199', 'none', { 'stroke-width': 7 }); K.path(g, 'M48 146V198M174 146V198', 'none', { stroke: C.steelD, 'stroke-width': 3 }); K.stand(g, 166, TY, 138, 12);
      var bar = K.rod(g, { w: 12 }), plate = K.group(g), out = K.rod(g, { w: 14, color: C.tealL });
      // 홈: 판이 가장 왼쪽(x=-28)일 때 무릎은 홈의 오른쪽 아래 끝, 가장 오른쪽일 때 왼쪽 위 끝
      K.path(plate, 'M-46 ' + (TY - 21) + 'L46 ' + (TY + 7) + 'V138H-46Z', C.redL);
      K.path(plate, 'M' + -TX + ' ' + TY + 'L' + TX + ' ' + (TY + TH), 'none', { 'stroke-width': 17 }); K.path(plate, 'M' + -TX + ' ' + TY + 'L' + TX + ' ' + (TY + TH), 'none', { stroke: C.hole, 'stroke-width': 12 });
      var l1 = K.rod(g, { w: 14, color: C.brass }), l2 = K.rod(g, { w: 14, color: C.brass }), knee = K.circle(g, 0, 0, 6, C.red, { 'stroke-width': 2 }), head = K.group(g); K.circle(g, AX, TY, 5, C.paper, { 'stroke-width': 2 });
      K.rect(head, -10, -14, 22, 28, C.teal, 4); K.circle(head, 0, 0, 5, C.paper, { 'stroke-width': 2 }); guide(g, 168, TY);
      return { update: function (t, i, o, s) {
        var x = x0 + s.in, b = bend(x), sx = AX + 2 * TL - b.d, kx = (AX + sx) / 2, ky = TY + b.h, y = lin ? bend(x0).d - b.d : D0 / 2 - b.d;
        K.place(plate, kx + K.clamp(x, -TX, TX), 0); bar(14 + s.in, 118, kx + x - 40, 118); l1(AX, TY, kx, ky); l2(kx, ky, sx, TY); put(knee, kx, ky); K.place(head, sx, TY); out(sx, TY, 180 + y, TY);
      } };
    } });
})(window.G507);
;
/* ── js/sources.js ── */
/* 기계공방 507 — 동력원. 칸 160×200, 바닥(작업대 위) y=200 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, PI = Math.PI;
  function add(d) { G.registerSource(d); }

  add({ id: 'hand_crank', name: '손 크랭크', signal: { kind: 'rot', dir: 1, speed: 1, force: 1, axis: 'h' }, ports: { out: { x: 116, y: 104 } },
    draw: function (c) {
      var g = c.g; K.person(g, 36, 200, C.teal); K.stand(g, 116, 104, 200, 18);
      var w = K.group(g); K.circle(w, 0, 0, 16, C.redL); K.path(w, 'M-7 0L-5 -36H5L7 0Z', C.red); K.hub(w, 8); var knob = K.circle(g, 0, 0, 8, C.wood), arm = K.arm(g, 50, 96, 38);
      return { update: function (t, a, b, s) { var q = s.out - PI / 2, x = 116 + 34 * Math.cos(q), y = 104 + 34 * Math.sin(q); K.place(w, 116, 104, s.out); K.set(knob, { cx: x, cy: y }); arm(x, y); } };
    } });

  add({ id: 'motor', name: '모터', signal: { kind: 'rot', dir: 1, speed: 8, force: 1, axis: 'h' }, ports: { out: { x: 84, y: 104 } },
    draw: function (c) {
      var g = c.g, i; K.path(g, 'M34 178H134L146 200H22Z', C.steelD); K.circle(g, 84, 104, 74, C.red);
      for (i = 0; i < 16; i++) K.path(g, 'M0 -74V-62', 'none', { transform: 'translate(84 104) rotate(' + i * 22.5 + ')', 'stroke-width': 2.5, opacity: 0.55 });
      K.circle(g, 84, 104, 54, C.redL, { 'stroke-width': 2 }); for (i = 0; i < 6; i++) K.circle(g, 84 + 42 * Math.cos(i * PI / 3 + 0.5), 104 + 42 * Math.sin(i * PI / 3 + 0.5), 4, C.steel, { 'stroke-width': 1.5 });
      K.rect(g, 58, 18, 52, 16, C.steelD, 4); K.path(g, 'M60 146l-8 14h9l-5 13 16-18h-9l5-9Z', '#ffe08a', { 'stroke-width': 2 });
      var r = K.group(g); K.circle(r, 0, 0, 22, C.steel); K.path(r, 'M0 -20V-12', 'none', { 'stroke-width': 4 }); K.hub(r, 9); K.rotArrow(g, 84, 104, 36, 150, 100, C.ink);
      return { update: function (t, a, b, s) { K.place(r, 84, 104, s.out); } };
    } });

  /* 줄을 몸 쪽(왼쪽·아래)으로 당긴다 → dir -1 */
  add({ id: 'hand_pull', name: '손으로 당기기', signal: { kind: 'lin', dir: -1, speed: 1, force: 1, axis: 'h' }, ports: { out: { x: 128, y: 104, link: 'rope' } },
    draw: function (c) {
      var g = c.g; K.person(g, 36, 200, C.teal); K.path(g, 'M62 104Q52 150 66 196q10 6 22 -2q-16 4 -12 -6', 'none', { stroke: C.rope, 'stroke-width': 5 }); K.path(g, 'M62 104H128', 'none', { stroke: C.rope, 'stroke-width': 5 });
      K.arrow(g, 126, 66, 84, 66, C.red); var a1 = K.arm(g, 48, 96, 34), a2 = K.arm(g, 52, 100, 36);
      return { update: function (t, a, b, s) { var u = Math.abs(s.out); function hx(o) { var v = K.mod(u + o, 56); return v < 42 ? 116 - v : 74 + (v - 42) * 3; } a1(hx(28), 104); a2(hx(0), 104); } };
    } });

  add({ id: 'foot_treadle', name: '발판', signal: { kind: 'recip', dir: 1, speed: 1, force: 1, axis: 'h' }, ports: { out: { x: 126, y: 104 } },
    draw: function (c) {
      var g = c.g; // 받침점(104,170)을 중심으로 발판과 기둥이 함께 까딱인다: 발끝을 누르면 기둥 위쪽이 오른쪽으로
      K.path(g, 'M104 166L120 200H88Z', C.steelD); var r = K.group(g); K.path(r, 'M-5 0L-4 -72H5L6 0Z', C.steel); K.rect(r, -62, -7, 84, 11, C.wood, 4); K.circle(r, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      K.rect(g, -2, 150, 34, 12, C.woodD, 3); K.path(g, 'M4 162V200M26 162V200', 'none', { 'stroke-width': 6 });
      var body = K.group(g, 14, 212); K.rect(body, -21, -124, 42, 62, C.teal, 13); K.circle(body, 0, -146, 22, C.skin); K.path(body, 'M-22 -148C-24 -176 24 -176 22 -148C12 -158 -8 -160 -22 -148Z', '#4b3528'); K.circle(body, -4, -143, 2.2, C.ink, { stroke: 'none' }); K.circle(body, 11, -143, 2.2, C.ink, { stroke: 'none' }); K.path(body, 'M-2 -134q5 5 10 0', 'none', { 'stroke-width': 2 });
      var leg = K.path(g, '', 'none', { 'stroke-width': 13 }), foot = K.path(g, '', 'none', { stroke: C.red, 'stroke-width': 10 }), bar = K.rod(g, { w: 12 });
      return { update: function (t, a, b, s) {
        var q = Math.asin(K.clamp(s.out / 66, -1, 1)), cx = Math.cos(q), sx = Math.sin(q), fx = 104 - 48 * cx + 12 * sx, fy = 170 - 48 * sx - 14 * cx; K.place(r, 104, 170, q);
        leg.setAttribute('d', 'M20 148L' + (56) + ' ' + (122 + (fy - 156) * 0.3).toFixed(1) + 'L' + fx.toFixed(1) + ' ' + fy.toFixed(1)); foot.setAttribute('d', 'M' + fx.toFixed(1) + ' ' + fy.toFixed(1) + 'l' + (17 * cx).toFixed(1) + ' ' + (17 * sx).toFixed(1)); bar(104 + s.out, 104, 126 + s.out, 104);
      } };
    } });

  /* 추가 내려가면 줄이 왼쪽(몸 쪽)으로 끌려온다 → dir -1 */
  add({ id: 'weight', name: '무거운 추', signal: { kind: 'lin', dir: -1, speed: 1, force: 2, axis: 'h' }, ports: { out: { x: 124, y: 46, link: 'rope' } },
    draw: function (c) {
      var g = c.g; K.rect(g, 10, 4, 12, 196, C.wood, 2); K.rect(g, 4, 2, 84, 12, C.wood, 3); K.path(g, 'M68 14V66', 'none', { 'stroke-width': 8 });
      var p = K.pulley(g, { x: 68, y: 68, r: 20 }), rp = K.rope(g), w = K.group(g); K.path(w, 'M-5 0a8 8 0 1 1 10 0M-16 8H16L24 52H-24Z', C.steelD); K.label(w, 0, 38, '추');
      return { update: function (t, a, b, s) { var y = 76 + Math.min(Math.abs(s.out), 64); p.turn(s.out / 20); rp('M124 46H68A22 22 0 0 0 46 68V' + y); K.place(w, 46, y + 8); } };
    } });

  add({ id: 'river', name: '강물', signal: { kind: 'flow', dir: 1, speed: 1, force: 6, axis: 'h' }, ports: { out: { x: 132, y: 104 } },
    draw: function (c) {
      var g = c.g, i, w = []; K.path(g, 'M4 200V86Q40 76 78 88L104 92V116L96 200Z', C.water); K.path(g, 'M4 200V150Q30 140 52 158T98 180V200Z', C.stone); K.circle(g, 26, 64, 20, '#7fb069'); K.rect(g, 22, 76, 8, 20, C.woodD); K.circle(g, 52, 72, 13, '#8fbf78');
      for (i = 0; i < 3; i++) w.push(K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 4 })); K.rect(g, 96, 84, 14, 116, C.stoneD, 2); var fl = K.pipe(g, 'M98 104H134', { w: 24 });
      return { update: function (t, a, b, s) { fl(s.out); w.forEach(function (n, i) { var x = 8 + K.mod(s.out * 0.7 + i * 27, 66); n.setAttribute('d', 'M' + x.toFixed(1) + ' ' + (100 + i * 14) + 'q7 -6 14 0'); }); } };
    } });

  function flames(g, x, y, k) { var f = [0, 1, 2].map(function (i) { return K.path(g, 'M0 0C-18 -14 -14 -34 -2 -58C2 -42 18 -36 14 -14C12 -4 6 0 0 0Z', i === 1 ? '#ffd24d' : C.fire, { 'stroke-width': 2 }); });
    return function (t) { f.forEach(function (n, i) { n.setAttribute('transform', 'translate(' + (x + (i - 1) * 24 * k) + ' ' + y + ') scale(' + k + ' ' + (k * (1 + 0.16 * Math.sin(t * 9 + i * 2))).toFixed(3) + ')'); }); }; }
  add({ id: 'fire', name: '불', signal: { kind: 'heat', dir: 1, speed: 1, force: 1, axis: 'h' }, ports: { out: { x: 132, y: 104 } },
    draw: function (c) {
      var g = c.g; K.path(g, 'M14 200V70Q66 30 118 70V200Z', '#c77b5c'); K.path(g, 'M14 100H118M14 130H118M40 70V100M84 100V130', 'none', { 'stroke-width': 1.5, opacity: 0.45 }); K.path(g, 'M32 188V112Q66 84 100 112V188Z', '#3a2a26');
      var fl = flames(g, 66, 180, 1); K.path(g, 'M40 186L92 176M42 176L94 187', 'none', { stroke: C.woodD, 'stroke-width': 9 }); var p = K.pipe(g, 'M112 104H134', { fluid: C.fire, mark: '#ffe08a' });
      return { update: function (t, a, b, s) { fl(t); p(s.out); } };
    } });

  add({ id: 'steam_supply', name: '증기 탱크', signal: { kind: 'steam', dir: 1, speed: 1, force: 4, axis: 'h' }, ports: { out: { x: 132, y: 104 } },
    draw: function (c) {
      var g = c.g, i; K.path(g, 'M26 180V200M98 180V200', 'none', { 'stroke-width': 11 }); K.rect(g, 12, 42, 100, 144, C.steel, 34); K.path(g, 'M12 76H112M12 152H112', 'none', { 'stroke-width': 2 }); for (i = 0; i < 6; i++) { K.circle(g, 20 + i * 17, 82, 2, C.ink); K.circle(g, 20 + i * 17, 146, 2, C.ink); }
      K.circle(g, 56, 114, 23, '#fff'); var n = K.path(g, 'M0 0V-17', 'none', { stroke: C.red, 'stroke-width': 3.5 }); K.rect(g, 52, 22, 16, 22, C.brass, 3); var puff = K.particles(g, 4, '#fff', 8, function (u, i) { return [60 + (i - 1.5) * 12 * u, 18 - 22 * u]; }, 0.7), p = K.pipe(g, 'M108 104H134', { fluid: C.steam, mark: C.steelD });
      return { update: function (t, a, b, s) { K.place(n, 56, 114, 0.9 + 0.06 * Math.sin(t * 11)); puff(t, s.mode === 'run'); p(s.out); } };
    } });

  add({ id: 'windmill', name: '풍차', signal: { kind: 'rot', dir: 1, speed: 2, force: 2, axis: 'h' }, ports: { out: { x: 80, y: 88 } },
    draw: function (c) {
      var g = c.g, i, w; K.path(g, 'M62 74L44 200H116L98 74Q80 52 62 74Z', '#f6e3c4'); K.rect(g, 70, 164, 20, 36, C.woodD, 2); K.rect(g, 72, 124, 16, 18, '#9fd2ee', 2); w = K.group(g);
      for (i = 0; i < 4; i++) { var b = K.group(w); b.setAttribute('transform', 'rotate(' + (i * 90 + 20) + ')'); K.path(b, 'M4 -12L22 -20V-78H4Z', C.paper, { 'stroke-width': 2 }); K.path(b, 'M4 -34H22M4 -49H22M4 -64H22', 'none', { 'stroke-width': 1.5 }); K.path(b, 'M0 0V-80', 'none', { stroke: C.woodD, 'stroke-width': 6 }); }
      K.circle(w, 0, 0, 13, C.red); K.hub(w, 7);
      return { update: function (t, a, b, s) { K.place(w, 80, 88, s.out); } };
    } });
})(window.G507);
;
/* ── js/loads.js ── */
/* 기계공방 507 — 부하(기계가 하는 일). 340×300, 바닥 y=300, 기본 입력 높이 y=150 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, PI = Math.PI, TAU = PI * 2;
  function lookOf(c) { return (c.level && c.level.look) || ''; } // 레벨의 그림 변형 이름
  function add(d) { G.registerLoad(d); }
  // 목표 방향 화살표(need.dir 이 있을 때만)
  function goal(c, x, y, r, flat) {
    var d = c.need && c.need.dir; if (!d) return;
    if (flat) K.flatArrow(c.g, x, y, r, d, C.green, true); else K.rotArrow(c.g, x, y, r, d > 0 ? -62 : -118, 52 * d, C.green, true);
  }

  add({ id: 'fan', name: '환풍기', looks: { desk: '선풍기', vent: '환풍기' }, need: { kind: 'rot', axis: 'h', dir: 1, speedMin: 4 }, ports: { in: { x: 176, y: 138 } },
    draw: function (c) {
      var g = c.g, i, b, wind = [];
      if (lookOf(c) === 'vent') { // 벽에 뚫어 단 환풍기
        K.rect(g, 52, 10, 250, 290, '#f3e6cf', 0, { 'stroke-width': 2 });
        var tile = ''; for (i = 0; i < 6; i++) tile += 'M52 ' + (52 + i * 44) + 'H302'; for (i = 1; i < 5; i++) tile += 'M' + (52 + i * 50) + ' 10V300';
        K.path(g, tile, 'none', { stroke: '#d9c7a6', 'stroke-width': 1.5 });
        K.rect(g, 62, 24, 228, 228, C.steel, 20, { 'stroke-width': 5 });
        [[78, 40], [274, 40], [78, 236], [274, 236]].forEach(function (q) { K.circle(g, q[0], q[1], 6, C.steelD, { 'stroke-width': 2 }); });
      } else { K.path(g, 'M166 138L148 292H204L186 138Z', C.steel); K.rect(g, 128, 284, 96, 14, C.steelD, 4); }
      K.circle(g, 176, 138, 112, '#e3f1f4', { 'stroke-width': 5 });
      b = K.group(g); for (i = 0; i < 4; i++) K.path(b, 'M0 0C24 -36 50 -74 18 -102C-10 -104 -22 -74 0 0Z', C.teal, { transform: 'rotate(' + i * 90 + ')' });
      K.circle(g, 176, 138, 82, 'none', { 'stroke-width': 1.5, opacity: 0.5 }); K.circle(b, 0, 0, 17, C.tealD);
      goal(c, 176, 138, 126);
      for (i = 0; i < 3; i++) wind.push(K.path(g, '', 'none', { stroke: '#7fb6cf', 'stroke-width': 5 }));
      return { update: function (t, a, o, s) {
        K.place(b, 176, 138, s.in); var on = s.mode === 'run' && Math.abs(s.in) > 1, rev = s.in < 0 && c.need.dir === 1;
        wind.forEach(function (n, i) { var u = K.mod(t * 1.1 + i * 0.33, 1), x = rev ? 334 - 32 * u : 294 + 26 * u; n.setAttribute('d', 'M' + x.toFixed(1) + ' ' + (86 + i * 52) + 'q6 -9 12 0t12 0'); n.setAttribute('opacity', on ? Math.sin(u * PI).toFixed(2) : 0); });
      } };
    } });

  /* 막대/줄의 직선 운동 → 도르래를 거쳐 짐이 올라간다. o: {top, x(짐 줄 x), load(그룹), y0(처음 높이), travel} */
  function pulls(s, need, ropeIn) { return !!ropeIn || (!!s && s.dir < 0 && need.dir !== 1); } // 왼쪽(앞 칸 쪽)으로 당겨서 올리는 경우
  function liftPort(s, need, ropeIn) { return { in: { x: 20, y: pulls(s, need, ropeIn) ? 150 : 156 } }; }
  function ropeLift(c, o) {
    var g = c.g, pull = pulls(c.inSig, c.need, c.ropeIn), r = 17, px = o.px || 46, P1 = { x: pull ? o.x - 3 * r : px, y: 150 - r }, P2 = { x: px, y: o.top }, P3 = { x: o.x - r, y: o.top };
    var bar = K.rod(g, { w: 12 }), ps = [K.pulley(g, { x: P1.x, y: P1.y, r: r - 3 }), K.pulley(g, { x: P3.x, y: P3.y, r: r - 3 })]; if (!pull) ps.push(K.pulley(g, { x: P2.x, y: P2.y, r: r - 3 }));
    var rp = K.rope(g), lug = K.circle(g, 0, 0, 5, C.red, { 'stroke-width': 2 });
    return function (s) {
      var up = o.travel * s.p, x = pull ? 20 + (c.ropeIn ? 0 : s.in) : px + 14 + s.in; // p: 부하 진행도
      var y = o.y0 - up; if (!pull) bar(20 + s.in - 12, 156, x + 4, 156); K.set(lug, { cx: pull ? 150 - up : x, cy: 150 });
      if (pull) rp('M' + x + ' 150H' + P1.x + 'A' + r + ' ' + r + ' 0 0 0 ' + (P1.x + r) + ' ' + P1.y + 'V' + P3.y + 'A' + r + ' ' + r + ' 0 0 1 ' + (P3.x + r) + ' ' + P3.y + 'V' + y);
      else rp('M' + x + ' 150H' + P1.x + 'A' + r + ' ' + r + ' 0 0 1 ' + (P1.x - r) + ' ' + P1.y + 'V' + P2.y + 'A' + r + ' ' + r + ' 0 0 1 ' + P2.x + ' ' + (P2.y - r) + 'H' + P3.x + 'A' + r + ' ' + r + ' 0 0 1 ' + (P3.x + r) + ' ' + P3.y + 'V' + y);
      ps.forEach(function (q, i) { q.turn((i === 1 || !pull && i === 0 ? 1 : -1) * up / r); }); K.place(o.load, o.x, y);
      return up;
    };
  }

  add({ id: 'bucket_well', name: '우물 두레박', need: { kind: 'lin', dir: 1, forceMin: 1 }, travel: 110, ports: liftPort,
    draw: function (c) {
      var g = c.g;
      K.rect(g, 14, 14, 300, 14, C.wood, 4); K.rect(g, 66, 26, 12, 274, C.wood, 2); K.rect(g, 300, 26, 12, 274, C.wood, 2);
      K.rect(g, 196, 208, 100, 92, C.stone); K.rect(g, 212, 202, 68, 98, '#34526c'); K.rect(g, 213.5, 274, 65, 26, C.water, 0, { stroke: 'none' });
      K.path(g, 'M196 232H212M196 256H212M196 280H212M280 232H296M280 256H296M280 280H296', 'none', { 'stroke-width': 2 });
      var b = K.group(g); K.path(b, 'M-20 22Q0 -18 20 22', 'none', { 'stroke-width': 3 }); K.path(b, 'M-24 20H24L18 54H-18Z', C.wood); K.path(b, 'M-22 31H22M-20 44H20', 'none', { stroke: C.woodD, 'stroke-width': 4 }); K.ellipse(b, 0, 20, 22, 4, C.waterL, { 'stroke-width': 2 });
      var lift = ropeLift(c, { top: 44, x: 246, load: b, y0: 226, travel: 110 });
      K.rect(g, 188, 198, 26, 13, C.steel, 3); K.rect(g, 278, 198, 26, 13, C.steel, 3);
      if (c.need.dir) K.arrow(g, 284, 182, 284, 128, C.green, true);
      var drops = [0, 1, 2].map(function () { return K.circle(g, 0, 0, 3.5, C.water, { 'stroke-width': 1 }); });
      return { update: function (t, a, o, s) { var up = lift(s), y = 226 - up + 56; drops.forEach(function (n, i) { var u = K.mod(t * 1.4 + i / 3, 1); K.set(n, { cx: 236 + i * 10, cy: y + u * (270 - y), opacity: s.mode === 'run' && up > 30 ? 1 - u : 0 }); }); } };
    } });

  add({ id: 'crane_hook', name: '크레인', looks: { piano: '크레인', stone: '크레인' }, need: { kind: 'lin', dir: 1, forceMin: 4 }, travel: 110, ports: liftPort,
    draw: function (c) {
      var g = c.g, i, d = '', w = c.need.forceMin || 1;
      for (i = 0; i < 9; i++) d += 'M' + (84 + (i % 2) * 24) + ' ' + (52 + i * 27) + 'L' + (84 + ((i + 1) % 2) * 24) + ' ' + (79 + i * 27);
      K.rect(g, 84, 40, 24, 260, 'none', 0, { stroke: C.ink, 'stroke-width': 8 }); K.path(g, d, 'none', { 'stroke-width': 6 }); K.rect(g, 84, 40, 24, 260, 'none', 0, { stroke: C.brass, 'stroke-width': 4 }); K.path(g, d, 'none', { stroke: C.brass, 'stroke-width': 3 });
      K.path(g, 'M20 12H316V30H20Z', C.brass); d = 'M20 30'; for (i = 0; i < 15; i++) d += 'L' + (30 + i * 20) + ' ' + (i % 2 ? 30 : 12); K.path(g, d, 'none', { 'stroke-width': 2 });
      K.rect(g, 66, 290, 62, 10, C.steelD, 2);
      var b = K.group(g), box = 54; K.path(b, 'M0 0V8M-5 8h10v6c0 12 -16 10 -14 0', 'none', { stroke: C.ink, 'stroke-width': 5 }); K.path(b, 'M0 20L-' + box / 2 + ' 42M0 20L' + box / 2 + ' 42', 'none', { 'stroke-width': 3 });
      var look = lookOf(c), ty = 56;
      if (look === 'piano') { // 업라이트 피아노
        ty = 46;
        K.rect(b, -40, 42, 80, 48, '#3d2b2b', 5); K.rect(b, -42, 40, 84, 7, '#5a3f38', 2);
        K.rect(b, -43, 72, 86, 14, '#fff', 2, { 'stroke-width': 2 });
        var keys = ''; for (i = 1; i < 12; i++) keys += 'M' + (-43 + i * 7.17).toFixed(1) + ' 73V85'; K.path(b, keys, 'none', { 'stroke-width': 1 });
        [-34, -27, -13, -6, 1, 15, 22, 35].forEach(function (x) { K.rect(b, x - 2, 72, 4, 8, C.ink, 0, { stroke: 'none' }); });
        K.path(b, 'M-35 90V96M35 90V96', 'none', { 'stroke-width': 7 });
      } else if (look === 'stone') { // 커다란 돌덩이
        ty = 60;
        K.path(b, 'M-36 45L-8 40L24 43L40 54L43 80L32 95L-6 93L-32 96L-43 78L-42 58Z', C.stone);
        K.path(b, 'M-36 45L-24 55L-42 58M24 43L28 55L40 54M32 95L26 84L43 80M-32 96L-26 85', 'none', { stroke: C.stoneD, 'stroke-width': 2.5 });
        [[-30, 70], [30, 68], [-12, 88], [14, 49]].forEach(function (q) { K.circle(b, q[0], q[1], 2.5, C.stoneD, { stroke: 'none' }); });
      } else { K.rect(b, -38, 42, 76, 52, C.wood, 3); K.path(b, 'M-38 54H38M-38 82H38M-22 42V94M22 42V94', 'none', { 'stroke-width': 2, stroke: C.woodD }); }
      K.rect(b, -24, ty, 48, 24, C.paper, 4, { 'stroke-width': 2 }); K.label(b, 0, ty + 18, '힘 ' + Math.round(w * 10) / 10, { 'font-size': 16 }).setAttribute('style', 'font-size:16px');
      var lift = ropeLift(c, { top: 46, x: 246, load: b, y0: 204, travel: 110 });
      if (c.need.dir) K.arrow(g, 308, 250, 308, 190, C.green, true);
      return { update: function (t, a, o, s) { lift(s); } };
    } });

  add({ id: 'sliding_gate', name: '미닫이 교문', need: { kind: 'lin', dir: 1, forceMin: 1 }, travel: 104, ports: { in: { x: 22, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X0 = 76, W = 132;
      K.rect(g, 66, 84, 140, 216, '#cfeaf7'); K.rect(g, 96, 118, 96, 126, '#f6e3c4', 0, { 'stroke-width': 2 }); K.path(g, 'M88 120L144 92L200 120Z', C.red, { 'stroke-width': 2 }); for (i = 0; i < 4; i++) K.rect(g, 104 + (i % 2) * 50, 130 + (i > 1 ? 34 : 0), 28, 20, '#9fd2ee', 2, { 'stroke-width': 1.5 }); K.rect(g, 66, 262, 140, 38, '#9fc58a', 0, { 'stroke-width': 2 });
      var kid = K.group(g); K.person(kid, 0, 0, C.brass, 0.82); var wave = K.path(g, '', 'none', { stroke: C.skin, 'stroke-width': 8 });
      K.rect(g, 206, 110, 130, 190, '#d98f74'); for (i = 0; i < 6; i++) K.path(g, 'M206 ' + (138 + i * 27) + 'H336', 'none', { 'stroke-width': 1.5, opacity: 0.35 }); K.rect(g, 202, 98, 138, 14, C.steel, 3);
      K.rect(g, 196, 74, 22, 226, C.steel, 3); K.rect(g, 192, 62, 30, 14, C.steelD, 3); var lamp = K.circle(g, 207, 52, 10, C.red); K.path(g, 'M30 296H338', 'none', { stroke: C.steelD, 'stroke-width': 7 });
      K.rect(g, 52, 74, 20, 226, C.steel, 3); K.rect(g, 48, 62, 28, 14, C.steelD, 3);
      var gate = K.group(g); K.rect(gate, X0, 106, W, 12, C.tealD, 3); K.rect(gate, X0, 268, W, 14, C.tealD, 3); for (i = 0; i < 8; i++) K.rect(gate, X0 + 4 + i * 16.4, 118, 9, 150, C.teal, 2, { 'stroke-width': 2 });
      K.path(gate, 'M' + (X0 + 8) + ' 262L' + (X0 + W - 8) + ' 124', 'none', { 'stroke-width': 9 }); K.path(gate, 'M' + (X0 + 8) + ' 262L' + (X0 + W - 8) + ' 124', 'none', { stroke: C.teal, 'stroke-width': 5 }); K.circle(gate, X0 + 24, 288, 8, C.steel); K.circle(gate, X0 + W - 24, 288, 8, C.steel);
      var bar = K.rod(g, { w: 12 }); if (c.need.dir) K.arrow(g, 238, 84, 300, 84, C.green, true);
      return { update: function (t, a, o, s) {
        var x = 104 * s.p; K.place(gate, x, 0); bar(10 + s.in, 150, X0 + 6 + x, 150); var open = s.p > 0.85; lamp.setAttribute('fill', open ? '#4fd07f' : C.red);
        var hop = open ? Math.abs(Math.sin(t * 7)) * 8 : 0; K.place(kid, 128, 292 - hop); wave.setAttribute('d', open ? 'M142 ' + (202 - hop) + 'L158 ' + (186 - hop) + 'L' + (162 + 6 * Math.sin(t * 12)).toFixed(1) + ' ' + (166 - hop) : 'M142 202L148 222L146 240');
      } };
    } });

  add({ id: 'stamp_hammer', name: '도장 망치', looks: { mortar: '방아', tteok: '떡방아', forge: '증기 해머', wheel: '증기 해머' }, need: { kind: 'recip', speedMax: 4 }, ports: { in: { x: 74, y: 150 } },
    draw: function (c) {
      var g = c.g, PX = 74, PY = 62, HX = 184, i, look = lookOf(c), pound = look === 'mortar' || look === 'tteok', smith = look === 'forge' || look === 'wheel'; // 홈이 파인 ㄱ자 지레: 막대가 오른쪽으로 밀면 망치가 올라간다
      K.path(g, 'M60 300V44H88V300Z', C.wood); K.rect(g, 52, 20, 250, 22, C.wood, 4); K.rect(g, 262, 40, 20, 260, C.wood); K.rect(g, HX - 24, 96, 48, 14, C.woodD, 2); K.path(g, 'M88 103H' + (HX - 24) + 'M' + (HX + 24) + ' 103H262', 'none', { 'stroke-width': 9, stroke: C.woodD });
      if (!pound && !smith) { K.rect(g, 110, 262, 226, 14, C.steelD, 7); K.rect(g, HX - 30, 274, 60, 26, C.steel); }
      var plates = (pound || smith ? [] : [0, 1, 2, 3]).map(function () { var q = K.group(g); K.rect(q, -25, 244, 50, 18, C.steel, 3); var st = K.path(q, 'M0 -9l2.6 5.8 6.3 .7-4.7 4.2 1.3 6.2L0 3.8l-5.5 3.1 1.3-6.2-4.7-4.2 6.3-.7Z', C.red, { 'stroke-width': 1, transform: 'translate(0 254)' }); return { g: q, st: st }; });
      var ram = K.group(g); K.rect(ram, HX - 7, 40, 14, 130, C.steel, 2);
      if (pound) { // 나무 방앗공이
        K.rect(ram, HX - 24, 166, 48, 40, C.wood, 7); K.rect(ram, HX - 18, 204, 36, 28, C.wood, 14); K.path(ram, 'M' + (HX - 24) + ' 178H' + (HX + 24), 'none', { stroke: C.woodD, 'stroke-width': 5 });
      } else if (smith) { // 쇠망치 머리
        K.rect(ram, HX - 38, 166, 76, 52, '#56636e', 6); K.rect(ram, HX - 26, 218, 52, 14, C.steelD, 3); K.path(ram, 'M' + (HX - 38) + ' 176H' + (HX + 38), 'none', { stroke: C.steel, 'stroke-width': 4 });
      } else { K.rect(ram, HX - 32, 166, 64, 52, C.red, 6); K.rect(ram, HX - 22, 218, 44, 14, C.steelD, 3); }
      K.label(ram, HX, 200, '쿵!').setAttribute('fill', '#fff');
      var lev = K.group(g); K.path(lev, 'M-9 -9H122V9H9V104H-9Z', C.brass); K.rect(lev, 84, -4, 34, 8, C.paper, 4, { 'stroke-width': 2 }); K.rect(lev, -4, 72, 8, 28, C.paper, 4, { 'stroke-width': 2 }); K.circle(lev, 0, 0, 8, C.paper);
      var p1 = K.circle(g, 0, 0, 6, C.steel, { 'stroke-width': 2 }), p2 = K.circle(ram, HX, PY, 6, C.steel, { 'stroke-width': 2 }), bang = K.group(g, HX, 242), bar = K.rod(g, { w: 11 }); K.path(bang, 'M-38 -4L-58 -14M-40 8H-62M38 -4L58 -14M40 8H62', 'none', { stroke: C.red, 'stroke-width': 5 });
      var work = null, bits = null;
      if (pound) { // 절구(공이가 속으로 들어가게 맨 앞에 그린다)
        var grain = look === 'tteok' ? null : [0, 1, 2, 3, 4, 5, 6].map(function (k) { return K.ellipse(g, HX - 36 + k * 12, 236, 4, 5.5, '#e9b949', { 'stroke-width': 1.5 }); });
        if (!grain) work = K.path(g, '', '#fffdf6');
        bits = grain;
        K.path(g, 'M' + (HX - 54) + ' 238Q' + (HX - 54) + ' 276 ' + (HX - 24) + ' 282L' + (HX - 34) + ' 298H' + (HX + 34) + 'L' + (HX + 24) + ' 282Q' + (HX + 54) + ' 276 ' + (HX + 54) + ' 238Z', look === 'tteok' ? C.stone : C.woodD);
        K.path(g, 'M' + (HX - 53) + ' 250H' + (HX + 53), 'none', { 'stroke-width': 3 });
      } else if (smith) { // 모루와 벌겋게 달군 쇠
        K.path(g, 'M' + (HX - 56) + ' 256H' + (HX + 40) + 'Q' + (HX + 76) + ' 258 ' + (HX + 78) + ' 262Q' + (HX + 54) + ' 272 ' + (HX + 22) + ' 272L' + (HX + 30) + ' 298H' + (HX - 30) + 'L' + (HX - 22) + ' 272Q' + (HX - 46) + ' 270 ' + (HX - 56) + ' 256Z', C.steelD);
        if (look === 'wheel') { // 눕혀 놓은 기차 바퀴
          work = K.group(g); K.ellipse(work, 0, 0, 52, 10, '#ff9a2e'); K.ellipse(work, 0, 0, 36, 6, '#ffd24d', { 'stroke-width': 2 });
          K.path(work, 'M-36 0H36M-18 -5L18 5M-18 5L18 -5', 'none', { stroke: '#e2604a', 'stroke-width': 3 }); K.ellipse(work, 0, 0, 9, 3, C.steelD, { 'stroke-width': 2 });
        } else { work = K.group(g); K.rect(work, -46, -6, 92, 12, '#ff9a2e', 4); K.path(work, 'M-30 -1H30', 'none', { stroke: '#ffd24d', 'stroke-width': 4 }); K.path(g, 'M' + (HX + 46) + ' 250L' + (HX + 110) + ' 236', 'none', { 'stroke-width': 6 }); }
        bits = K.particles(g, 12, '#ffb020', 3.2, function (u, i) { var k = i % 2 ? 1 : -1; return [HX + k * (44 + 50 * u), 250 - (20 + i * 3) * u + 60 * u * u]; }, 2.4);
      }
      var hits = 0, hi = false, at = -9;
      return { update: function (t, a, o, s) {
        // 지레 팔의 홈: 막대가 x 만큼 밀면 망치 핀은 110·x/88 만큼 올라간다. 가장 낮은 자세(lo)에서 판에 닿는다
        var f = s.in / 88, low = Math.min(s.lo, s.in) / 88, lift = 110 * (f - low), first;
        if (t === 0) { hits = 0; hi = false; at = -9; }
        K.place(lev, PX, PY, -Math.atan(f)); K.place(ram, 0, 12 - lift); K.set(p2, { cy: PY - 12 - 110 * low }); K.set(p1, { cx: PX + s.in, cy: 150 }); bar(PX - 24 + s.in, 150, PX + s.in, 150);
        if (s.mode === 'run') { if (lift > 25) hi = true; if (hi && lift < 4) { hi = false; hits++; at = t; } }
        bang.setAttribute('opacity', t - at < 0.2 ? 1 : 0);
        var q2 = t - at < 0.18 ? 1 : 0;
        if (pound) { // 찧을 때 곡식이 튀고, 떡은 납작해진다
          if (bits) bits.forEach(function (n, k) { n.setAttribute('cy', 236 - (q2 ? 10 + (k % 3) * 7 : (k % 2) * 3)); });
          else { var w2 = q2 ? 50 : 42, h2 = q2 ? 6 : 14; work.setAttribute('d', 'M' + (HX - w2) + ' 238Q' + (HX - w2) + ' ' + (238 - h2) + ' ' + HX + ' ' + (238 - h2) + 'Q' + (HX + w2) + ' ' + (238 - h2) + ' ' + (HX + w2) + ' 238Z'); }
        } else if (smith) { K.place(work, HX, 250); bits(t, s.mode === 'run' && hits > 0 && t - at < 0.25); }
        var sh = hits ? hits - 1 + K.ease((t - at - 0.12) / 0.4) : 0; first = Math.floor(sh) - 1;
        plates.forEach(function (q, i) { var k = first + i, X = HX + (sh - k) * 72; K.place(q.g, X, 0); q.g.setAttribute('opacity', K.clamp(Math.min(X - 116, 334 - X) / 22, 0, 1)); q.st.setAttribute('opacity', k < hits ? 1 : 0); });
      } };
    } });

  add({ id: 'saw', name: '통나무 톱', looks: { board: '실톱' }, need: { kind: 'recip', speedMax: 4, forceMin: 2 }, ports: { in: { x: 24, y: 150 } },
    draw: function (c) {
      var g = c.g, i, LX = 192, thin = lookOf(c) === 'board', R = thin ? 13 : 50, CUT = thin ? 22 : 46, d = 'M0 0';
      var log = K.group(K.clip(g, 90, 40, 210, 252));
      if (thin) { // 받침대 위에 올린 얇은 나무판
        K.rect(log, LX - 8, 40, 16, 60, C.steel); K.rect(log, LX - 66, 13, 132, 12, C.woodD, 2); K.rect(log, LX - 56, 25, 12, 30, C.woodD, 2); K.rect(log, LX + 44, 25, 12, 30, C.woodD, 2);
        K.rect(log, LX - 78, -13, 156, 26, '#eec48f', 2); K.path(log, 'M' + (LX - 66) + ' -4q30 -5 62 0t70 1M' + (LX - 60) + ' 5q40 4 74 0t50 0', 'none', { 'stroke-width': 1.5, stroke: C.wood });
      } else { K.rect(log, LX - 8, 60, 16, 60, C.steel); K.path(log, 'M' + (LX - 64) + ' 62H' + (LX + 64) + 'L' + (LX + 48) + ' 40H' + (LX - 48) + 'Z', C.woodD); K.circle(log, LX, 0, R, C.woodD); K.circle(log, LX, 0, R - 8, '#eec48f', { 'stroke-width': 2 }); [30, 19, 9].forEach(function (q) { K.circle(log, LX, 0, q, 'none', { 'stroke-width': 1.5, stroke: C.wood }); }); }
      var kerf = K.path(g, '', '#5b3d22', { 'stroke-width': 1.5, 'fill-opacity': 0.45 }); K.rect(g, LX - 34, 286, 68, 14, C.wood, 3);
      K.rect(g, 34, 136, 34, 28, C.steelD, 4); K.rect(g, 45, 164, 12, 136, C.steel);
      var saw = K.group(g); d = thin ? 'M82 146H302V151' : 'M82 146H302V157'; for (i = 0; i < (thin ? 44 : 22); i++) d += thin ? 'l-2.5 4l-2.5 -4' : 'l-5 8l-5 -8';
      [[13, C.ink], [8, C.teal]].forEach(function (q) { K.path(saw, 'M84 150V104Q192 72 300 104V150', 'none', { 'stroke-width': q[0], stroke: q[1] }); });
      K.path(saw, d + 'Z', C.steel, { 'stroke-width': 2 }); K.rect(saw, 10, 144, 78, 12, C.steel, 2);
      var dust = K.particles(g, 10, C.woodD, 3, function (u, i) { return [LX + (i % 2 ? 1 : -1) * (36 + 24 * u + i * 2), 162 + 120 * u * u]; });
      return { update: function (t, a, o, s) {
        K.place(saw, s.in, 0); var m = s.mem, going = m.px !== undefined && Math.abs(s.in - m.px) > 0.02; m.px = s.in; // 톱날이 움직일 때만 잘린다
        if (!s.ok || t < 0.05) m.cut = 0; else if (going && t > 0.5) m.cut = Math.min(CUT, (m.cut || 0) + s.dt * (thin ? 3.5 : 7));
        var cut = s.ok ? m.cut || 0 : 0, cy = 164 + R - cut, h = Math.sqrt(Math.max(0, R * R - Math.pow(cy - 164, 2)));
        K.place(log, 0, cy); kerf.setAttribute('d', cut <= 0 ? '' : thin ? 'M' + (LX - 78) + ' ' + (164 - cut) + 'h156v' + cut + 'h-156Z' : 'M' + (LX - h) + ' 164A' + R + ' ' + R + ' 0 0 1 ' + (LX + h) + ' 164Z'); dust(t, going && cut > 0 && cut < CUT);
      } };
    } });

  add({ id: 'drill', name: '드릴 기계', looks: { steel: '드릴 기계' }, need: { kind: 'rot', axis: 'v', dir: 1, speedMin: 1 },
    ports: function (s, need) { return { in: (s ? s.axis : need.axis) === 'h' ? { x: 150, y: 46 } : { x: 150, y: 58 } }; },
    draw: function (c) {
      var g = c.g, i, X = 150, iron = lookOf(c) === 'steel', h = c.inSig && c.inSig.axis === 'h', marks = [], hi = null, lo = null;
      K.rect(g, 232, 30, 30, 262, C.steel, 3); K.rect(g, 110, 282, 190, 16, C.steelD, 4); K.rect(g, 82, 236, 160, 14, C.steelD, 4); K.path(g, 'M200 250L232 276V250Z', C.steel);
      var chips = K.particles(g, 8, iron ? '#eef3f6' : C.wood, 3.5, function (u, i) { var k = i % 2 ? 1 : -1; return [X + k * (12 + 40 * u), 190 - 50 * u + 90 * u * u]; }, 1.5);
      var spin = K.group(g); K.rect(spin, X - 8, 30, 16, 110, C.steel, 2); K.path(spin, 'M' + (X - 17) + ' 132H' + (X + 17) + 'L' + (X + 9) + ' 154H' + (X - 9) + 'Z', C.brass); K.path(spin, 'M' + (X - 6) + ' 154H' + (X + 6) + 'V196L' + X + ' 206L' + (X - 6) + ' 196Z', C.steelD, { 'stroke-width': 2 });
      var cl = K.clip(spin, X - 7, 154, 14, 48); for (i = 0; i < 6; i++) marks.push(K.path(cl, '', 'none', { 'stroke-width': 3.5 }));
      var wood = K.group(g); K.rect(wood, X - 52, 196, 104, 40, iron ? '#8c9aa6' : C.wood, 3); K.path(wood, 'M' + (X - 44) + ' 210h30M' + (X + 12) + ' 222h32', 'none', { stroke: iron ? '#eef3f6' : C.woodD, 'stroke-width': 2.5 }); var hole = K.rect(g, X - 6, 197, 12, 1, iron ? '#34526c' : '#5b3d22', 0, { 'stroke-width': 1.5 });
      K.rect(g, X - 38, 76, 150, 34, C.red, 8); K.label(g, X + 32, 100, '드릴').setAttribute('style', 'font-size:18px'); K.rect(g, X - 14, 110, 28, 12, C.steelD, 2);
      var top; if (h) { lo = K.bevelSide(g, { x: X, y: 70, r: 24, h: 9, N: 12 }); hi = K.gear(g, { x: X, y: 46, m: 4, N: 12, fill: C.redL, dark: C.red }); } else top = K.flatPulley(g, { x: X, y: 58, r: 24, h: 14 });
      if (c.need.dir) K.flatArrow(g, X, 26, 38, c.need.dir, C.green, true);
      return { update: function (t, a, o, s) {
        if (h) { hi.turn(s.in); lo.turn(s.in); } else top.turn(s.in);
        var dn = s.ok ? K.clamp((t - 0.4) * 8, 0, 30) : 0; K.place(spin, 0, dn - 12); hole.setAttribute('height', Math.max(0.5, dn - 2)); hole.setAttribute('opacity', dn > 3 ? 0.7 : 0); chips(t, dn > 3 && dn < 30);
        marks.forEach(function (n, i) { var y = 150 + K.mod(s.in / TAU * 12 + i * 12, 72); n.setAttribute('d', 'M' + (X - 8) + ' ' + y.toFixed(1) + 'L' + (X + 8) + ' ' + (y - 8).toFixed(1)); });
      } };
    } });

  add({ id: 'grindstone', name: '숫돌', need: { kind: 'rot', axis: 'h' },
    ports: function (s, need) { return { in: (s ? s.axis : need.axis) === 'v' ? { x: 150, y: 250 } : { x: 140, y: 168 } }; },
    draw: function (c) {
      var g = c.g, i, v = c.inSig && c.inSig.axis === 'v', w, turn, tip;
      if (v) { // 눕혀 놓은 숫돌(세로축)
        K.rect(g, 60, 276, 180, 22, C.woodD, 4); K.shaft(g, 150, 196, 150, 278, 16);
        K.path(g, 'M50 168V190A100 32 0 0 0 250 190V168Z', C.stoneD); K.ellipse(g, 150, 168, 100, 32, C.stone); K.ellipse(g, 150, 168, 24, 8, C.steel); var ms = []; for (i = 0; i < 6; i++) ms.push(K.circle(g, 0, 0, 3.5, C.stoneD, { stroke: 'none' }));
        turn = function (a) { ms.forEach(function (n, i) { var q = a + i * TAU / 6; K.set(n, { cx: 150 + 74 * Math.cos(q), cy: 168 + 23.7 * Math.sin(q) }); }); }; tip = [212, 158]; goal(c, 150, 204, 112, true);
      } else {
        K.path(g, 'M62 236L48 298M218 236L232 298', 'none', { 'stroke-width': 12, stroke: C.woodD });
        w = K.group(g); K.circle(w, 0, 0, 82, C.stone); K.circle(w, 0, 0, 72, 'none', { 'stroke-width': 1.5, opacity: 0.4 }); for (i = 0; i < 9; i++) K.circle(w, (30 + i * 13 % 36) * Math.cos(i * 2.2), (30 + i * 13 % 36) * Math.sin(i * 2.2), 3.5, C.stoneD, { stroke: 'none' }); K.rect(w, -16, -16, 32, 32, C.wood, 3); K.hub(w, 9);
        K.path(g, 'M44 206H236L220 262H60Z', C.wood); K.path(g, 'M52 222H228', 'none', { stroke: C.woodD, 'stroke-width': 4 }); K.rect(g, 132, 160, 16, 66, C.steel, 3, { opacity: 0 });
        turn = function (a) { K.place(w, 140, 168, a); }; tip = [201, 113]; goal(c, 140, 168, 97);
      }
      K.person(g, 300, 300, C.teal);
      // 낫칼: 손잡이는 사람 손에
      K.path(g, 'M' + (tip[0] - 14) + ' ' + (tip[1] - 12) + 'L' + tip[0] + ' ' + tip[1] + 'L262 168L268 158Z', C.steel, { 'stroke-width': 2 }); K.path(g, 'M264 162L284 178', 'none', { 'stroke-width': 13 }); K.path(g, 'M264 162L284 178', 'none', { stroke: C.woodD, 'stroke-width': 8 }); K.arm(g, 290, 196, 20)(276, 172);
      var sp = K.particles(g, 12, '#ffb020', 3.2, function (u, i) { return v ? [tip[0] - 8 - (30 + i * 5) * u, tip[1] - (26 + i * 4) * u + 46 * u * u] : [tip[0] + dir * (24 + i * 2) * u, tip[1] + 4 + dir * (34 + i * 4) * u + 24 * u * u]; }, 2), dir = c.inSig && c.inSig.dir < 0 ? -1 : 1; // 불꽃은 숫돌 겉면이 도는 쪽으로 튄다
      return { update: function (t, a, o, s) { turn(s.in); sp(t, s.ok); } };
    } });

  add({ id: 'conveyor', name: '컨베이어', need: { kind: 'rot', axis: 'h', dir: 1, speedMax: 2, forceMin: 2 }, ports: { in: { x: 62, y: 196 } },
    draw: function (c) {
      var g = c.g, i, r = 24, A = { x: 62, y: 196, r: r }, B = { x: 262, y: 196, r: r }, boxes = [], col = [C.red, C.brass, C.teal, '#4a8fd0'];
      K.path(g, 'M70 196L56 298M254 196L268 298', 'none', { 'stroke-width': 12, stroke: C.steelD }); K.rect(g, 62, 210, 200, 10, C.steelD);
      for (i = 0; i < 5; i++) (function () { var q = K.group(g); K.rect(q, -22, -44, 44, 44, C.wood, 3); K.path(q, 'M-22 -28H22M0 -44V-28', 'none', { 'stroke-width': 2, stroke: C.woodD }); K.circle(q, 0, -13, 8, col[i % 4], { 'stroke-width': 2 }); boxes.push(q); })();
      var mv = K.belt(g, A, B, { w: 9 }), w = [A, B].map(function (q) { return K.pulley(g, { x: q.x, y: q.y, r: 15, fill: C.steel, dark: C.steelD }); });
      K.path(g, 'M292 236H338V288H300Z', C.teal); K.circle(g, 310, 290, 8, C.steel); K.circle(g, 332, 290, 8, C.steel);
      if (c.need.dir) { if (c.need.dir > 0) K.arrow(g, 130, 112, 200, 112, C.green, true); else K.arrow(g, 200, 112, 130, 112, C.green, true); }
      return { update: function (t, a, o, s) {
        mv(s.in * r); w.forEach(function (q) { q.turn(s.in); });
        boxes.forEach(function (q, i) { var x = K.mod(s.in * r + i * 66, 330) - 14, y = 168, k = 0; if (x > 270) { k = (x - 270) / 46; y += 80 * k * k; } K.place(q, x + 10, y, k * 0.5); q.setAttribute('opacity', K.clamp(Math.min((x - 44) / 18, (312 - x) / 14), 0, 1).toFixed(2)); });
      } };
    } });

  /* ---------- 세로축 회전판: 레벨의 look 에 따라 올려놓는 것만 달라진다 ----------
   * '' / 'carousel' 회전목마, 'pottery' 박물관 도자기 진열대, 'cake' 케이크 돌림판,
   * 'choco' 초콜릿 틀 작업대, 'paint' 장난감 색칠 작업대, 'dolls' 인형 색칠 작업대 */
  function standTable(c, col) {
    var g = c.g, i, look = lookOf(c), work = look === 'choco' || look === 'paint' || look === 'dolls', merry = look === '' || look === 'carousel';
    K.rect(g, 90, 284, 160, 14, C.steelD, 4); K.path(g, 'M110 284V206M230 284V206', 'none', { 'stroke-width': 9, stroke: C.woodD }); K.shaft(g, 170, 190, 170, 284, 16);
    K.path(g, 'M50 170V188A120 38.4 0 0 0 290 188V170Z', look === 'pottery' ? '#7d2f3a' : look === 'cake' ? C.steelD : C.woodD);
    K.ellipse(g, 170, 170, 120, 38.4, look === 'pottery' ? '#a8434f' : look === 'cake' ? C.steel : C.wood);
    K.ellipse(g, 170, 170, 106, 33, look === 'pottery' ? '#c25a64' : look === 'cake' ? '#eef6fb' : '#e6b27d', { 'stroke-width': 1.5 });
    if (merry) { K.path(g, 'M170 170V60', 'none', { 'stroke-width': 10 }); K.path(g, 'M170 170V60', 'none', { stroke: C.brass, 'stroke-width': 5 }); }
    var marks = []; // 판이 도는 것이 보이는 바닥 표시
    if (!merry) for (i = 0; i < 8; i++) marks.push(K.ellipse(g, 0, 0, work ? 22 : 4, work ? 8 : 2, work ? C.paper : C.ink, { 'stroke-width': work ? 2 : 0 }));
    var layer = K.group(g), items = [], face = !(c.inSig && c.inSig.dir < 0); // 목마는 도는 쪽을 바라본다
    function item(a, rx, ry, flip) { var d = K.group(layer), s1 = K.group(d); items.push({ g: d, a: a, rx: rx, ry: ry, flip: flip }); return s1; }
    var pour = null, tool = null, paints = [];
    if (merry) {
      for (i = 0; i < 5; i++) { var s1 = item(i * TAU / 5, 88, 28, true); K.path(s1, 'M0 4V-94', 'none', { 'stroke-width': 3 });
        K.path(s1, 'M-22 -12V2M-12 -12V2M10 -12V2M19 -12V2', 'none', { 'stroke-width': 5 }); K.path(s1, 'M-26 -26Q-4 -20 8 -28L16 -48L32 -40L30 -32L22 -32L24 -12Q0 -4 -24 -10Z', col[i]); K.circle(s1, 22, -39, 1.8, C.ink); K.path(s1, 'M-26 -24q-10 4 -8 16', 'none', { 'stroke-width': 4 }); }
    } else if (look === 'pottery') { // 모양이 다른 도자기 네 점
      var shapes = [
        ['M-10 -58H10L7 -48Q26 -36 22 -18Q18 -2 10 0H-10Q-18 -2 -22 -18Q-26 -36 -7 -48Z', '#8fc4b2', 'M-21 -24Q0 -16 21 -24'],
        ['M-13 -74H13L8 -64V-48Q24 -34 16 -12L11 0H-11L-16 -12Q-24 -34 -8 -48V-64Z', '#f4efe2', 'M-19 -30Q0 -22 19 -30M-17 -20Q0 -12 17 -20'],
        ['M-26 -34H26Q26 -6 10 -4L12 0H-12L-10 -4Q-26 -6 -26 -34Z', '#c98d54', 'M-23 -24l8 6 8 -6 7 6 8 -6 8 6 7 -6'],
        ['M-7 -54H7L5 -46Q30 -34 24 -18Q20 -2 8 0H-8Q-20 -2 -24 -18Q-30 -34 -5 -46Z', '#6f9fd0', 'M-25 -25H25']];
      shapes.forEach(function (q, i) { var s1 = item(i * TAU / 4 + 0.5, 78, 25); K.path(s1, q[0], q[1]); K.path(s1, q[2], 'none', { stroke: i === 1 ? '#3d6ea8' : '#fff8e6', 'stroke-width': 3.5 }); K.path(s1, 'M-9 -38q-6 8 -4 18', 'none', { stroke: '#fff', 'stroke-width': 3, opacity: 0.7 }); });
    } else if (look === 'cake') {
      K.path(g, 'M98 120V166A72 22 0 0 0 242 166V120Z', '#f2c98c'); K.path(g, 'M98 142A72 22 0 0 0 242 142', 'none', { stroke: '#e2604a', 'stroke-width': 7 });
      K.ellipse(g, 170, 120, 72, 22, '#fff8ee');
      K.path(g, 'M98 120V130q6 12 13 2q5 22 15 6q6 14 16 5q8 22 19 4q8 12 17 1q8 20 19 2q8 14 16 -1q7 16 15 -5q8 6 12 -12V120A72 22 0 0 1 98 120Z', '#fff8ee', { 'stroke-width': 2 });
      for (i = 0; i < 6; i++) { var b = item(i * TAU / 6, 52, 15); K.ellipse(b, 0, -45, 10, 4, '#fff', { 'stroke-width': 1.5 }); K.path(b, 'M-8 -54Q-9 -62 0 -62Q9 -62 8 -54Q5 -46 0 -44Q-5 -46 -8 -54Z', C.red, { 'stroke-width': 2 }); K.path(b, 'M-5 -62L0 -58L5 -62', 'none', { stroke: '#3f8f4f', 'stroke-width': 3 }); }
      // 크림을 바르는 주걱
      tool = K.group(g); K.path(tool, 'M244 118L252 116L254 172L246 174Z', C.steel, { 'stroke-width': 2 }); K.path(tool, 'M250 116L272 82', 'none', { 'stroke-width': 13 }); K.path(tool, 'M250 116L272 82', 'none', { stroke: C.woodD, 'stroke-width': 8 });
    } else { // 여덟 칸 작업대: 멈춘 칸 위에서 일한다(간헐 기어 한 칸 = 45°)
      for (i = 0; i < 8; i++) {
        var w = item(i * TAU / 8 + TAU / 16, 88, 29), fill = [];
        if (look === 'choco') { K.path(w, 'M-19 -9H19L15 4H-15Z', C.steel, { 'stroke-width': 2 }); var ch = K.path(w, 'M-15 -9Q-14 -19 0 -19Q14 -19 15 -9Z', '#6b3f28', { 'stroke-width': 2, opacity: 0 }); fill.push(ch); }
        else if (look === 'paint') { // 장난감 오리·자동차 대신 알아보기 쉬운 곰 인형
          fill.push(K.circle(w, -8, -31, 5, '#e8e4da', { 'stroke-width': 2 }), K.circle(w, 8, -31, 5, '#e8e4da', { 'stroke-width': 2 }), K.ellipse(w, 0, -8, 11, 11, '#e8e4da', { 'stroke-width': 2 }), K.circle(w, 0, -24, 10, '#e8e4da', { 'stroke-width': 2 }));
          K.circle(w, -3.5, -25, 1.5, C.ink, { stroke: 'none' }); K.circle(w, 3.5, -25, 1.5, C.ink, { stroke: 'none' }); K.ellipse(w, 0, -20, 3.5, 2.5, '#fff', { 'stroke-width': 1 });
        } else { // 인형
          fill.push(K.path(w, 'M-11 0L-5 -20H5L11 0Z', '#e8e4da', { 'stroke-width': 2 }));
          K.circle(w, 0, -27, 9, C.skin, { 'stroke-width': 2 }); K.path(w, 'M-9 -27C-10 -41 10 -41 9 -27C4 -33 -4 -33 -9 -27Z', '#4b3528', { 'stroke-width': 1.5 }); K.circle(w, -3, -26, 1.4, C.ink, { stroke: 'none' }); K.circle(w, 3, -26, 1.4, C.ink, { stroke: 'none' });
        }
        paints.push({ fill: fill, col: col[i % 6], on: false });
      }
      K.path(g, 'M318 300V44Q318 34 308 34H178', 'none', { 'stroke-width': 11 }); K.path(g, 'M318 300V44Q318 34 308 34H178', 'none', { stroke: C.steel, 'stroke-width': 6 });
      if (look === 'choco') {
        pour = K.path(g, '', 'none', { stroke: '#6b3f28', 'stroke-width': 8 });
        K.path(g, 'M171 34V68', 'none', { 'stroke-width': 10 }); K.path(g, 'M171 34V68', 'none', { stroke: C.steel, 'stroke-width': 5 });
        K.path(g, 'M152 66H190L182 102H160Z', C.brass); K.ellipse(g, 171, 66, 19, 5, '#6b3f28', { 'stroke-width': 2 }); K.rect(g, 164, 102, 14, 12, C.steelD, 2);
      } else {
        tool = K.group(g); K.path(tool, 'M170 34V116', 'none', { 'stroke-width': 10 }); K.path(tool, 'M170 34V116', 'none', { stroke: C.woodD, 'stroke-width': 5 });
        K.rect(tool, 163, 112, 14, 12, C.steel, 2); var tip = K.path(tool, 'M163 124Q160 138 170 146Q180 138 177 124Z', C.red, { 'stroke-width': 2 });
      }
    }
    if (merry) { K.path(g, 'M60 66Q170 4 280 66Q264 82 246 68Q226 84 208 69Q188 86 170 70Q152 86 132 69Q114 84 94 68Q76 82 60 66Z', C.red); K.circle(g, 170, 30, 7, C.brass); }
    if (look === 'pottery') { // 전시 조명
      K.path(g, 'M170 2V18', 'none', { 'stroke-width': 5 }); K.path(g, 'M148 40Q150 18 170 18Q190 18 192 40Z', C.teal); K.ellipse(g, 170, 40, 22, 5, '#ffe08a', { 'stroke-width': 2 });
      K.path(g, 'M150 46L126 96M170 49V92M190 46L214 96', 'none', { stroke: '#f2c14e', 'stroke-width': 3, 'stroke-dasharray': '6 9', opacity: 0.8 });
      K.rect(g, 238, 250, 60, 24, C.paper, 4, { 'stroke-width': 2 }); var pl = K.label(g, 268, 268, '도자기'); pl.setAttribute('style', 'font-size:15px');
    }
    goal(c, 170, 196, 134, true);
    var prev = null, prevT = 0, idle = 1;
    return { update: function (t, a, o, s) {
      if (t === 0 || t < prevT) { paints.forEach(function (p) { p.on = false; }); prev = null; idle = 0; }
      var moved = prev === null ? 1 : Math.abs(s.in - prev); idle = moved < 0.002 ? idle + Math.max(0, t - prevT) : 0; prev = s.in; prevT = t;
      marks.forEach(function (m, i) { var q = s.in + i * TAU / 8 + (work ? TAU / 16 : 0); K.set(m, { cx: (170 + (work ? 88 : 96) * Math.cos(q)).toFixed(1), cy: (170 + (work ? 29 : 30) * Math.sin(q)).toFixed(1) }); });
      var l = items.map(function (d, i) { var q = s.in + d.a; return { d: d, i: i, x: 170 + d.rx * Math.cos(q), y: 170 + d.ry * Math.sin(q), z: Math.sin(q) }; });
      // 작업: 간헐 운동이 멈춘 동안 앞쪽 칸에 붓거나 칠한다
      var busy = false;
      if (work && s.mode === 'run' && s.ok && idle > 0.05) l.forEach(function (p) { if (p.z > 0.97) { busy = true; paints[p.i].on = true; } });
      paints.forEach(function (p) { p.fill.forEach(function (n) { if (look === 'choco') n.setAttribute('opacity', p.on ? 1 : 0); else n.setAttribute('fill', p.on ? p.col : '#e8e4da'); }); });
      if (pour) pour.setAttribute('d', busy ? 'M171 114V187' : '');
      if (look === 'paint' || look === 'dolls') K.place(tool, busy ? Math.sin(t * 16) * 6 : 0, busy ? 22 : 0);
      if (look === 'cake') K.place(tool, s.mode === 'run' && s.ok ? Math.sin(t * 5) * 2 : 0, 0);
      l.sort(function (p, q) { return p.z - q.z; }).forEach(function (o, i) { var k = 0.86 + 0.14 * o.z; o.d.g.setAttribute('transform', 'translate(' + o.x.toFixed(1) + ' ' + o.y.toFixed(1) + ') scale(' + (o.d.flip && (o.z < 0) !== face ? -k : k).toFixed(3) + ' ' + k.toFixed(3) + ')'); if (layer.children[i] !== o.d.g) layer.insertBefore(o.d.g, layer.children[i]); });
    } };
  }

  /* 세로축이면 눕힌 회전 무대, 가로축이면 정면으로 보이는 회전판 */
  add({ id: 'turntable', name: '회전판', looks: { carousel: '회전 무대', pottery: '진열대', cake: '케이크 돌림판', choco: '작업대', paint: '작업대', dolls: '작업대', wheel: '돌림판' }, need: { kind: 'rot', axis: 'v', speedMax: 2 },
    ports: function (s, need) { return { in: (s ? s.axis : need.axis) === 'h' ? { x: 170, y: 142 } : { x: 170, y: 246 } }; },
    draw: function (c) {
      var g = c.g, i, h = c.inSig && c.inSig.axis === 'h', col = [C.red, C.brass, C.teal, '#4a8fd0', '#b58bd6', '#8fbf78'];
      if (h) {
        K.path(g, 'M160 142L120 298H220L180 142Z', C.woodD); var w = K.group(g); K.circle(w, 0, 0, 112, C.paper, { 'stroke-width': 5 });
        for (i = 0; i < 6; i++) { var a0 = i * PI / 3, a1 = a0 + PI / 3; K.path(w, 'M0 0L' + 104 * Math.cos(a0) + ' ' + 104 * Math.sin(a0) + 'A104 104 0 0 1 ' + 104 * Math.cos(a1) + ' ' + 104 * Math.sin(a1) + 'Z', col[i], { 'stroke-width': 2 }); var q = K.group(w, 72 * Math.cos(a0 + PI / 6), 72 * Math.sin(a0 + PI / 6)); K.path(q, 'M0 -13l3.8 8.4 9.2 1-6.9 6.2 1.9 9L0 7l-8 4.6 1.9-9-6.9-6.2 9.2-1Z', '#fff', { 'stroke-width': 1.5 }); }
        K.circle(w, 0, 0, 20, C.steel); K.hub(w, 10); K.path(g, 'M170 22L158 4H182Z', C.ink); goal(c, 170, 142, 127);
        return { update: function (t, a, o, s) { K.place(w, 170, 142, s.in); } };
      }
      return standTable(c, col);
    } });
})(window.G507);
;
/* ── js/loads2.js ── */
/* 기계공방 507 — 추가 부하 묶음 2. 340×300, 바닥 y=300, 기본 입력 높이 y=150 */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, PI = Math.PI, TAU = PI * 2;
  function add(d) { G.registerLoad(d); }
  function lookOf(c) { return (c.level && c.level.look) || ''; } // 레벨의 그림 변형 이름

  /* ---------- 공통 ---------- */
  function mid(s) { return (s.hi + s.lo) / 2; }
  function half(s) { return (s.hi - s.lo) / 2; }
  // 왕복 운동에서 지금 위치: -1(뒤) ~ 1(앞). 폭이 없으면 0
  function swing(s) { var h = half(s); return h > 0.5 ? K.clamp((s.in - mid(s)) / h, -1, 1) : 0; }
  // 누르는 깊이 0~1: 직선 운동은 진행도, 왕복 운동은 앞으로 간 정도. 힘이 모자라면 조금만 내려간다
  function depth(c, s) {
    if (c.inSig && c.inSig.kind === 'lin') return K.clamp(s.p, 0, 1);
    if (s.mode !== 'run' || half(s) <= 0.5) return 0;
    return (swing(s) + 1) / 2 * (s.show === 'weak' ? 0.4 : 1);
  }
  // 입력 막대 끝이 움직이는 거리(화면 안에 머물게)
  // 지레를 쓰는 기계: 막대가 뒤로 갈 때(또는 당길 때) 누른다. 밀기만 하는 직선 입력은 예외
  function leverBack(c) { return !(linIn(c) && c.inSig.dir > 0); }
  function leverDepth(c, s) { var d = depth(c, s); return linIn(c) || s.mode !== 'run' || half(s) <= 0.5 ? d : (1 - swing(s)) / 2 * (s.show === 'weak' ? 0.4 : 1); }
  function linIn(c) { return !!c.inSig && c.inSig.kind === 'lin'; }
  function push(c, s) { return c.inSig && c.inSig.kind === 'lin' ? (c.inSig.dir < 0 ? -1 : 1) * 34 * K.clamp(s.p, 0, 1) : K.clamp(s.in, -36, 36); }
  // 한 번 눌렀다 뗄 때마다 1씩 센다(성공할 때만). 반환 f(t, d, ok) → { n, at }
  function counter() {
    var r = { n: 0, at: -9 }, armed = true, last = -1;
    return function (t, d, ok) {
      if (t === 0 || t < last) { r.n = 0; r.at = -9; armed = true; }
      last = t;
      if (ok && armed && d > 0.88) { armed = false; r.n++; r.at = t; }
      if (d < 0.35) armed = true;
      return r;
    };
  }
  // ㄱ자 지레: 막대가 오른쪽으로 밀면 위쪽 팔 끝이 내려가 공구를 누른다. 반환 f(민 거리)
  function bellCrank(g) {
    var PX = 62, PY = 66, bar = K.rod(g, { w: 11 });
    K.path(g, 'M' + (PX - 12) + ' 300V' + PY + 'H' + (PX + 12) + 'V300Z', C.wood);
    var lev = K.group(g); K.path(lev, 'M-9 -9H112V9H9V88H-9Z', C.brass); K.circle(lev, 0, 0, 8, C.paper);
    var pin = K.circle(g, 0, 0, 6, C.steel, { 'stroke-width': 2 });
    var link = K.rod(g, { w: 11, color: C.brass }), p1 = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 }), p2 = K.circle(g, 0, 0, 5, C.paper, { 'stroke-width': 2 });
    return function (x, rx, ry, sx, back) { // back: 지레 아래 끝이 막대를 따라가는 쪽으로 기운다(당기거나 뒤로 갈 때 누른다)
      if (back) x = -x;
      // x: 지레가 받은 거리, (rx, ry): 공구 막대의 연결점, sx: 들어오는 막대 끝이 실제로 움직인 거리(생략하면 x). 막대는 앞 부품의 이음(20 + sx)에서 지레 끝까지 이어진다
      var a = Math.atan(x / 84), ex = PX - 84 * Math.sin(a), ey = PY + 84 * Math.cos(a), tx = PX + 108 * Math.cos(a), ty = PY + 108 * Math.sin(a);
      K.place(lev, PX, PY, a); bar(20 + (sx === undefined ? (back ? -x : x) : sx), 150, ex, ey); K.set(pin, { cx: ex, cy: ey });
      link(tx, ty, rx, ry); K.set(p1, { cx: tx, cy: ty }); K.set(p2, { cx: rx, cy: ry });
    };
  }
  function burst(g, x, y) {
    var q = K.group(g, x, y); K.path(q, 'M-44 -4L-66 -16M-46 8H-70M44 -4L66 -16M46 8H70', 'none', { stroke: C.red, 'stroke-width': 5 });
    return function (on) { q.setAttribute('opacity', on ? 1 : 0); };
  }

  /* ---------- 선반: 물린 나무가 빠르게 돌며 깎인다 ---------- */
  add({ id: 'lathe', name: '선반', need: { kind: 'rot', axis: 'h', speedMin: 3 }, ports: { in: { x: 132, y: 150, behind: true } },
    draw: function (c) {
      var g = c.g, i, X = 132, Y = 150, dir = c.inSig && c.inSig.dir < 0 ? -1 : 1;
      K.rect(g, 50, 268, 276, 20, C.steelD, 4); K.path(g, 'M72 288V300M304 288V300', 'none', { 'stroke-width': 14 }); K.path(g, 'M' + (X - 42) + ' 268L' + (X - 22) + ' 196H' + (X + 22) + 'L' + (X + 42) + ' 268Z', C.teal);
      var w = K.group(g); K.circle(w, 0, 0, 90, C.steel, { 'stroke-width': 4 });
      for (i = 0; i < 3; i++) { var j = K.group(w); j.setAttribute('transform', 'rotate(' + i * 120 + ')'); K.rect(j, -14, -88, 28, 30, C.steelD, 3); }
      K.circle(w, 0, 0, 66, C.wood); K.circle(w, 0, 0, 44, 'none', { stroke: C.woodD, 'stroke-width': 4 }); K.circle(w, 0, 0, 24, 'none', { stroke: C.woodD, 'stroke-width': 3 }); K.path(w, 'M10 -6L60 -22M-30 34L-42 50', 'none', { stroke: C.woodD, 'stroke-width': 6 }); K.circle(w, 0, -50, 6, C.red, { 'stroke-width': 2 }); K.hub(w, 11);
      var groove = K.circle(g, X, Y, 55, 'none', { stroke: '#fbe0b8', 'stroke-width': 1 });
      var blur = [0, 1].map(function () { return K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 4, opacity: 0 }); });
      K.rect(g, 268, 180, 30, 90, C.steelD, 3); var tool = K.group(g); K.rect(tool, 30, -12, 78, 24, C.red, 5); K.path(tool, 'M0 0L30 -9V9Z', C.brass, { 'stroke-width': 2 }); K.circle(tool, 92, 0, 10, C.paper, { 'stroke-width': 2 });
      var chips = [0, 1, 2, 3, 4, 5, 6].map(function () { return K.path(g, 'M0 0q10 -12 16 0t-6 7', 'none', { stroke: C.woodD, 'stroke-width': 3.5 }); });
      if (c.need.dir) K.rotArrow(g, X, Y, 108, c.need.dir > 0 ? -62 : -118, 52 * c.need.dir, C.green, true);
      return { update: function (t, a, o, s) {
        K.place(w, X, Y, s.in);
        var cut = s.ok ? K.clamp((t - 0.4) / 2, 0, 1) : 0, on = s.mode === 'run' && Math.abs(s.in) > 0.5;
        K.place(tool, X + 82 - 24 * K.clamp(cut * 4, 0, 1), Y);
        groove.setAttribute('stroke-width', 1 + 12 * cut); groove.setAttribute('opacity', cut > 0.05 ? 0.9 : 0);
        blur.forEach(function (n, k) { var q = s.in + k * PI, r = 78; n.setAttribute('d', 'M' + (X + r * Math.cos(q)) + ' ' + (Y + r * Math.sin(q)) + 'A' + r + ' ' + r + ' 0 0 ' + (dir > 0 ? 0 : 1) + ' ' + (X + r * Math.cos(q - dir * 0.8)) + ' ' + (Y + r * Math.sin(q - dir * 0.8))); n.setAttribute('opacity', on ? 0.85 : 0); });
        chips.forEach(function (n, k) { var u = K.mod(t * 1.5 + k / 7, 1); K.place(n, X + 60 + (26 + k * 6) * u, Y + dir * (10 + (40 + k * 5) * u) + 70 * u * u, u * 9 + k); n.setAttribute('opacity', s.ok && cut > 0.2 ? (1 - u).toFixed(2) : 0); });
      } };
    } });

  /* ---------- 맷돌: 세로축이 천천히, 세게 돌며 곡식을 간다 ---------- */
  add({ id: 'mill_stone', name: '맷돌 방아', need: { kind: 'rot', axis: 'v', speedMax: 3, forceMin: 2 },
    ports: function (s, need) { return (s ? s.axis : need.axis) === 'h' ? { in: { x: 170, y: 150, behind: true } } : { in: { x: 170, y: 262 } }; },
    draw: function (c) {
      var g = c.g, i, h = c.inSig && c.inSig.axis === 'h', turn;
      var pile = [K.path(g, '', C.paper, { 'stroke-width': 2 }), K.path(g, '', C.paper, { 'stroke-width': 2 })];
      if (h) { // 가로축: 통 안에서 굴러가는 커다란 맷돌 바퀴
        K.path(g, 'M158 150L128 270H212L182 150Z', C.woodD);
        var w = K.group(g); K.circle(w, 0, 0, 100, C.stone, { 'stroke-width': 4 }); K.circle(w, 0, 0, 86, 'none', { 'stroke-width': 1.5, opacity: 0.45 });
        for (i = 0; i < 8; i++) K.path(w, 'M0 -34L0 -82', 'none', { stroke: C.stoneD, 'stroke-width': 8, transform: 'rotate(' + i * 45 + ')' });
        K.rect(w, -18, -18, 36, 36, C.wood, 3); K.hub(w, 10);
        K.path(g, 'M48 250H292L270 296H70Z', C.wood); turn = function (a) { K.place(w, 170, 150, a); };
        if (c.need.dir) K.rotArrow(g, 170, 150, 116, c.need.dir > 0 ? -62 : -118, 52 * c.need.dir, C.green, true);
      } else {
        K.path(g, 'M96 222V300M244 222V300', 'none', { 'stroke-width': 14 }); K.path(g, 'M96 222V300M244 222V300', 'none', { stroke: C.woodD, 'stroke-width': 9 });
        K.shaft(g, 170, 214, 170, 262, 18);
        K.rect(g, 66, 210, 208, 16, C.wood, 4);
        K.path(g, 'M74 182V196A96 26 0 0 0 266 196V182Z', C.stoneD); K.ellipse(g, 170, 182, 96, 26, C.stone);
        K.path(g, 'M86 136V168A84 24 0 0 0 254 168V136Z', C.stone);
        var ms = []; for (i = 0; i < 10; i++) ms.push(K.path(g, '', 'none', { stroke: C.stoneD, 'stroke-width': 6 }));
        K.ellipse(g, 170, 136, 84, 24, '#d6d2c8'); K.ellipse(g, 170, 136, 18, 6, '#5b3d22');
        var spokes = K.path(g, '', 'none', { stroke: C.stoneD, 'stroke-width': 4 }), pegB = K.path(g, '', 'none', { 'stroke-width': 11 }), pegA = K.path(g, '', 'none', { stroke: C.woodD, 'stroke-width': 6 }), knob = K.circle(g, 0, 0, 8, C.red);
        turn = function (a) {
          ms.forEach(function (n, k) { var q = a + k * TAU / 10, y = Math.sin(q); n.setAttribute('d', y > -0.05 ? 'M' + (170 + 84 * Math.cos(q)).toFixed(1) + ' ' + (142 + 24 * y).toFixed(1) + 'v22' : ''); });
          var d = ''; for (var k = 0; k < 4; k++) { var q = a + k * PI / 2; d += 'M' + (170 + 24 * Math.cos(q)).toFixed(1) + ' ' + (136 + 7 * Math.sin(q)).toFixed(1) + 'L' + (170 + 72 * Math.cos(q)).toFixed(1) + ' ' + (136 + 20 * Math.sin(q)).toFixed(1); }
          spokes.setAttribute('d', d);
          var x = 170 + 66 * Math.cos(a + 0.6), y = 136 + 19 * Math.sin(a + 0.6), p = 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'v-30';
          pegA.setAttribute('d', p); pegB.setAttribute('d', p); K.set(knob, { cx: x, cy: y - 32 });
        };
        // 곡식 통
        K.path(g, 'M134 34H206L184 86H156Z', C.wood); K.ellipse(g, 170, 34, 36, 8, '#e9b949', { 'stroke-width': 2 }); K.path(g, 'M136 52H112V16H300', 'none', { 'stroke-width': 7, stroke: C.woodD });
        if (c.need.dir) K.flatArrow(g, 170, 168, 112, c.need.dir, C.green, true);
      }
      var grain = [0, 1, 2, 3, 4].map(function () { return K.ellipse(g, 0, 0, 3, 4.5, '#e9b949', { 'stroke-width': 1 }); });
      var flour = K.particles(g, 14, '#fff', 3.6, function (u, i) { var k = i % 2 ? 1 : -1; return [170 + k * ((h ? 78 : 96) + (i % 4) * 6 + 14 * u), (h ? 250 : 188) + (h ? 30 : 90) * u * u]; }, 1.1);
      return { update: function (t, a, o, s) {
        turn(s.in);
        var on = s.ok && Math.abs(s.in) > 0.15, q = s.ok ? K.clamp(t / 4, 0, 1) : 0;
        grain.forEach(function (n, k) { var u = K.mod(Math.abs(s.in) * 0.5 + k / 5, 1); K.set(n, { cx: 170 + (k % 3 - 1) * 5, cy: h ? 20 + 28 * u : 86 + 48 * u, opacity: on ? 1 : 0 }); });
        flour(t, on);
        pile.forEach(function (n, k) { var x = k ? (h ? 312 : 296) : (h ? 28 : 44), w = 10 + 24 * q; n.setAttribute('d', q > 0.02 ? 'M' + (x - w) + ' 299Q' + x + ' ' + (299 - 46 * q) + ' ' + (x + w) + ' 299Z' : ''); });
      } };
    } });

  /* ---------- 형삭기: 천천히 깎고 빨리 돌아오는 공구 ---------- */
  add({ id: 'shaper', name: '형삭기', need: { kind: 'recip', traits: ['quickReturn'] }, ports: { in: { x: 26, y: 150 } },
    draw: function (c) {
      var g = c.g, i;
      K.path(g, 'M34 300L48 176H112L124 300Z', C.teal); K.rect(g, 120, 246, 212, 54, C.steelD, 4); K.path(g, 'M124 262H328', 'none', { 'stroke-width': 2 });
      var bar = K.rod(g, { w: 12 });
      K.rect(g, 38, 130, 106, 46, C.tealD, 6);
      var metal = K.rect(g, 148, 208, 170, 38, C.steel, 2); void metal; K.path(g, 'M140 240V252M326 240V252', 'none', { 'stroke-width': 12 });
      var shine = K.rect(g, 148, 208, 0, 9, '#eef6fb', 0, { 'stroke-width': 2 });
      var ram = K.group(g); K.rect(ram, -74, 136, 128, 30, C.red, 6); K.rect(ram, 40, 130, 26, 50, C.brass, 4); K.path(ram, 'M46 180H62V200L48 210Z', C.steelD);
      var chips = [0, 1, 2, 3].map(function () { return K.path(g, 'M0 0q9 -12 15 -1t-7 7', 'none', { stroke: C.steelD, 'stroke-width': 4 }); });
      var tag = K.label(g, 206, 92, '', { 'font-size': 20 });
      K.path(g, 'M148 276H300', 'none', { stroke: C.paper, 'stroke-width': 10 }); var dot = K.circle(g, 148, 276, 9, C.brass);
      var last = null, sp = [0, 0], cut = 1, far = 0, prevT = 0;
      return { update: function (t, a, o, s) {
        var u = swing(s), run = s.mode === 'run', v = 0;
        if (t === 0 || t < prevT) { last = null; sp = [0, 0]; far = 0; }
        if (run && last !== null && t > prevT) { v = (u - last) / (t - prevT); var k = v > 0 ? 0 : 1; sp[k] = Math.max(sp[k] * 0.999, Math.abs(v)); }
        if (Math.abs(v) > 0.01) cut = sp[1] > 0 && sp[0] > sp[1] * 1.3 ? -1 : 1; // 느린 쪽이 깎는 방향
        last = u; prevT = t;
        var x = 146 + 100 * (u + 1) / 2, cutting = run && s.ok && v * cut > 0.01;
        K.place(ram, x, 0); bar(26 + K.clamp(s.in, -20, 20), 150, x - 70, 150);
        if (cutting) far = Math.max(far, K.clamp(x + 54 - 148, 0, 170));
        shine.setAttribute('width', far); shine.setAttribute('opacity', far > 1 ? 1 : 0);
        chips.forEach(function (n, k) { var q = K.mod(t * 2 + k / 4, 1); K.place(n, x + 58 + cut * 34 * q, 204 - 46 * q + 70 * q * q, q * 8 + k); n.setAttribute('opacity', cutting ? (1 - q).toFixed(2) : 0); });
        var slow = run && s.ok && Math.abs(v) > 0.01 ? v * cut > 0 : null;
        tag.textContent = slow === null ? '' : slow ? '천천히 깎기' : '빨리 돌아오기!'; tag.setAttribute('fill', slow ? '#22384d' : '#d23f31');
        K.set(dot, { cx: 148 + 152 * (u + 1) / 2 });
      } };
    } });

  /* ---------- 체: 짧고 빠르게 떨어 고운 가루를 거른다 ---------- */
  add({ id: 'sieve', name: '체', need: { kind: 'recip', speedMin: 4, traits: ['short'] }, ports: { in: { x: 34, y: 150 } },
    draw: function (c) {
      var g = c.g, i;
      K.rect(g, 66, 18, 262, 14, C.wood, 4); K.rect(g, 312, 28, 14, 272, C.wood, 2);
      var ropes = K.path(g, '', 'none', { stroke: C.rope, 'stroke-width': 5 }), bar = K.rod(g, { w: 12 });
      K.path(g, 'M104 252H292L276 298H120Z', C.woodD); var heap = K.path(g, '', '#f0d9a0', { 'stroke-width': 2 });
      var fine = K.particles(g, 24, '#f0d9a0', 3.4, function (u, i) { return [118 + (i * 53 % 160), 182 + 86 * u * u]; }, 1.7);
      var tray = K.group(g);
      var grains = []; for (i = 0; i < 24; i++) grains.push(K.circle(tray, 0, 0, i % 3 ? 5 : 7, i % 3 ? '#d9b77a' : '#9c9a92', { 'stroke-width': 1.5 }));
      K.path(tray, 'M88 132L110 178H286L308 132', 'none', { 'stroke-width': 13 }); K.path(tray, 'M88 132L110 178H286L308 132', 'none', { stroke: C.brass, 'stroke-width': 8 });
      K.path(tray, 'M114 178H282', 'none', { stroke: C.paper, 'stroke-width': 4, 'stroke-dasharray': '3 5' });
      var spill = K.particles(g, 10, '#d9b77a', 5, function (u, i) { var k = i % 2 ? 1 : -1; return [198 + k * (110 + 24 * u), 132 - 40 * u + 190 * u * u]; }, 1.2);
      var marks = K.path(g, 'M74 196l-16 8M76 176H56M322 196l16 8M320 176h18', 'none', { stroke: C.red, 'stroke-width': 4 });
      return { update: function (t, a, o, s) {
        var x = K.clamp(s.in - mid(s), -44, 44), run = s.mode === 'run', live = run && Math.abs(s.in) > 0.01;
        K.place(tray, x, 0); bar(34 + x, 150, 96 + x, 150);
        ropes.setAttribute('d', 'M104 30L' + (100 + x) + ' 154M292 30L' + (296 + x) + ' 154');
        grains.forEach(function (n, k) { var hop = live ? Math.abs(Math.sin(s.in * 0.14 + k * 1.9)) * (s.ok ? 20 : 7) : 0; K.set(n, { cx: 120 + (k * 47 % 158), cy: 171 - (k % 4) * 7 - hop }); });
        fine(t, s.ok); spill(t, run && !s.ok && half(s) > 20); marks.setAttribute('opacity', live && s.ok ? 1 : 0);
        var q = s.ok ? K.clamp(t / 4, 0, 1) : 0; heap.setAttribute('d', q > 0.02 ? 'M' + (198 - 40 - 38 * q) + ' 253Q198 ' + (253 - 56 * q) + ' ' + (198 + 40 + 38 * q) + ' 253Z' : '');
      } };
    } });

  /* ---------- 베틀: 실 안내가 고르게 오가며 천을 짠다 ---------- */
  add({ id: 'loom', name: '베틀', need: { kind: 'recip', traits: ['uniform'] }, ports: { in: { x: 24, y: 112 } },
    draw: function (c) {
      var g = c.g, i, col = [C.red, C.brass, C.teal, '#4a8fd0'], X0 = 96, W = 196;
      K.rect(g, 62, 22, 16, 278, C.wood, 2); K.rect(g, 310, 22, 16, 278, C.wood, 2); K.rect(g, 54, 22, 280, 18, C.woodD, 4);
      var spool = K.group(g); K.circle(spool, 0, 0, 20, C.red); K.circle(spool, 0, 0, 8, C.paper, { 'stroke-width': 2 }); K.path(spool, 'M0 -20V-8M0 20V8', 'none', { 'stroke-width': 3 });
      for (i = 0; i < 15; i++) K.path(g, 'M' + (X0 + i * 14) + ' 52V262', 'none', { stroke: C.stoneD, 'stroke-width': 2.5 });
      var cloth = K.group(g), rows = [];
      for (i = 0; i < 10; i++) rows.push(K.path(cloth, '', 'none', { 'stroke-width': 9, 'stroke-linecap': 'butt' }));
      var warp = K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 3, opacity: 0.65 });
      K.rect(g, 66, 262, 258, 20, C.woodD, 6); K.rect(g, 80, 52, 228, 10, C.wood, 3);
      var thread = K.path(g, '', 'none', { 'stroke-width': 4 }), bar = K.rod(g, { w: 11 });
      K.path(g, 'M62 138H326', 'none', { stroke: C.steelD, 'stroke-width': 7 });
      var sh = K.group(g); K.path(sh, 'M-34 0Q0 -24 34 0Q0 24 -34 0Z', C.brass); K.ellipse(sh, 0, 0, 13, 7, C.paper, { 'stroke-width': 2 });
      var n = 0, side = 0, prevT = 0;
      return { update: function (t, a, o, s) {
        var u = swing(s), x = X0 + W / 2 + u * (W / 2 - 8), run = s.mode === 'run';
        if (t === 0 || t < prevT) { n = 0; side = 0; }
        prevT = t;
        if (s.ok) { var e = u > 0.9 ? 1 : u < -0.9 ? -1 : 0; if (e && e !== side) { if (side) n++; side = e; } }
        var now = col[Math.floor(n / 2) % 4], top = 250 - Math.min(n, 9) * 11;
        K.place(sh, x, 138); bar(24 + K.clamp(s.in, -14, 14), 112, x - 8, 130);
        K.place(spool, 288, 48, s.in / 14);
        thread.setAttribute('d', 'M288 68Q' + ((288 + x) / 2 + (run && !s.ok ? 22 * Math.sin(t * 11) : 0)).toFixed(1) + ' ' + (96) + ' ' + x.toFixed(1) + ' 132M' + x.toFixed(1) + ' 148L' + (side < 0 ? X0 : X0 + W) + ' ' + (top - 10));
        thread.setAttribute('stroke', now);
        rows.forEach(function (r, i) { var k = n - i, y = 256 - i * 11; r.setAttribute('d', i < n || i < 2 ? 'M' + X0 + ' ' + y + 'H' + (X0 + W) : ''); r.setAttribute('stroke', col[K.mod(Math.floor((k - 1) / 2), 4)]); });
        var d = '', m = Math.max(2, Math.min(n, 10)); for (var j = 0; j < 15; j += 2) d += 'M' + (X0 + j * 14) + ' ' + (261 - m * 11) + 'V261'; warp.setAttribute('d', d);
      } };
    } });

  /* ---------- 압착기: 아주 센 힘으로 눌러 무늬를 찍는다 ---------- */
  add({ id: 'press_plate', name: '압착 프레스', looks: { can: '압착 프레스', steel: '압착 프레스' }, need: { kind: ['lin', 'recip'], forceMin: 16 }, travel: 70, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, X = 188, STAR = 'M0 -20l5.6 12.4 13.6 1.5-10.2 9.2 2.8 13.4L0 9.6l-11.8 6.9 2.8-13.4-10.2-9.2 13.6-1.5Z';
      K.rect(g, 118, 24, 18, 276, C.teal, 3); K.rect(g, 292, 24, 18, 276, C.teal, 3); K.rect(g, 106, 18, 216, 30, C.tealD, 6);
      K.rect(g, 124, 262, 180, 38, C.steelD, 5);
      var pl = K.group(g); K.rect(pl, -54, 240, 108, 22, lookOf(c) === 'steel' ? C.steel : C.brass, 6); var mark = K.path(pl, STAR, C.red, { 'stroke-width': 1.5, transform: 'translate(0 251) scale(1.1 .5)' });
      var can = lookOf(c) === 'can', cans = null, low = 0;
      if (can) { // 빈 깡통 더미(누른 만큼 찌그러진다)
        pl.setAttribute('opacity', 0); cans = K.group(g);
        [[-30, 0], [0, 0], [30, 0], [-15, -33], [15, -33]].forEach(function (q, i) { var n = K.group(cans, q[0], q[1]); K.rect(n, -13, -32, 26, 32, C.steel, 4, { 'stroke-width': 2 }); K.rect(n, -13, -24, 26, 16, [C.red, C.teal, C.brass, '#4a8fd0', '#8fbf78'][i], 0, { 'stroke-width': 1.5 }); K.path(n, 'M-10 -28H10M-10 -4H10', 'none', { 'stroke-width': 1.5 }); });
      }
      var ram = K.group(g); K.rect(ram, X - 12, 40, 24, 104, C.steel, 2); K.rect(ram, X - 58, 138, 116, 40, C.red, 7); if (!can) K.path(ram, STAR, '#ffe08a', { 'stroke-width': 2, transform: 'translate(' + X + ' 158) scale(.8)' }); K.rect(ram, X - 40, 178, 80, 12, C.steelD, 3);
      var lever = bellCrank(g);
      K.label(g, 292, 88, '힘 ' + (c.need.forceMin || 1), { 'font-size': 18 });
      var bang = burst(g, X, 238), count = counter();
      return { update: function (t, a, o, s) {
        var d = leverDepth(c, s), h = count(t, d, s.ok), y = d * 50;
        lever(push(c, s), X, 66 + y, linIn(c) ? 0 : undefined, leverBack(c)); K.place(ram, 0, y);
        var since = t - h.at, lin = c.inSig && c.inSig.kind === 'lin', next = !lin && h.n > 0 && since > 0.25 && d < 0.3;
        K.place(pl, X, 0); mark.setAttribute('opacity', h.n > 0 && !next ? 1 : 0);
        if (can) { // 깡통은 한번 찌그러지면 그대로. 램 아랫면(190 + y) 아래로 납작해진다
          if (t === 0) low = 0;
          low = Math.max(low, y);
          cans.setAttribute('transform', 'translate(' + X + ' 262) scale(1 ' + Math.min(1, (262 - 190 - low) / 66).toFixed(3) + ')');
        }
        bang(h.n > 0 && since < 0.25);
      } };
    } });

  /* ---------- 펀치: 쇠띠에 구멍을 뚫는다 ---------- */
  add({ id: 'punch', name: '펀치 기계', looks: { leather: '펀치 기계' }, need: { kind: ['recip', 'lin'], forceMin: 8 }, travel: 60, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X = 188, GAP = 40, hide = lookOf(c) === 'leather', body = hide ? '#a9643a' : C.steel;
      K.rect(g, 150, 250, 76, 50, C.steelD, 3); K.rect(g, 176, 248, 24, 52, '#34526c');
      var view = K.clip(g, 100, 190, 236, 110), strip = K.group(view); K.rect(view, 90, 228, 260, 22, body, hide ? 8 : 0);
      if (hide) { // 가죽 허리띠: 바느질 선과 버클
        K.path(view, 'M104 232H332M104 246H332', 'none', { stroke: '#f3d7a8', 'stroke-width': 1.5, 'stroke-dasharray': '6 5' });
        K.rect(view, 104, 222, 30, 34, 'none', 5, { stroke: C.ink, 'stroke-width': 9 }); K.rect(view, 104, 222, 30, 34, 'none', 5, { stroke: C.brass, 'stroke-width': 5 }); K.path(view, 'M104 239H138', 'none', { 'stroke-width': 4 });
      }
      view.appendChild(strip);
      var holes = []; for (i = 0; i < 8; i++) holes.push(K.ellipse(strip, 0, 239, 13, 7, '#34526c', { 'stroke-width': 2.5 }));
      var slug = K.ellipse(g, X, 260, 12, 6, body, { 'stroke-width': 2, opacity: 0 });
      K.rect(g, 138, 20, 184, 28, C.tealD, 6); K.rect(g, 300, 44, 18, 184, C.teal, 2); K.rect(g, 150, 96, 22, 20, C.teal, 3); K.rect(g, 204, 96, 100, 20, C.teal, 3);
      var ram = K.group(g); K.rect(ram, X - 11, 40, 22, 118, C.steel, 2); K.rect(ram, X - 28, 142, 56, 34, C.red, 6); K.path(ram, 'M' + (X - 13) + ' 176H' + (X + 13) + 'V216L' + X + ' 222L' + (X - 13) + ' 216Z', C.steelD);
      var lever = bellCrank(g), bang = burst(g, X, 222), count = counter();
      return { update: function (t, a, o, s) {
        var d = leverDepth(c, s), h = count(t, d, s.ok), since = t - h.at;
        lever(push(c, s), X, 66 + d * 22, linIn(c) ? 0 : undefined, leverBack(c)); K.place(ram, 0, d * 22);
        var adv = h.n ? h.n - 1 + K.ease((since - 0.3) / 0.3) : 0, dx = adv * GAP;
        holes.forEach(function (q, i) { var k = Math.max(0, h.n - 8) + i; K.set(q, { cx: X - k * GAP + dx, opacity: k < h.n ? 1 : 0 }); });
        K.set(slug, { cy: 262 + Math.min(34, since * 120), opacity: h.n && since < 0.3 ? 1 : 0 });
        bang(h.n > 0 && since < 0.2);
      } };
    } });

  /* ---------- 가위: 쇠판을 싹둑싹둑 자른다 ---------- */
  add({ id: 'shears', name: '쇠판 가위', need: { kind: 'recip', forceMin: 3 }, ports: { in: { x: 22, y: 150 } },
    draw: function (c) {
      var g = c.g, PX = 128, PY = 174, X0 = 190, X1 = 322;
      K.rect(g, 106, 206, 44, 94, C.woodD, 3); K.rect(g, 76, 286, 108, 14, C.wood, 3);
      var topS = K.path(g, '', C.steel), botS = K.path(g, '', C.steel), glint = K.path(g, 'M244 126L304 126M244 222L304 222', 'none', { stroke: '#fff', 'stroke-width': 5 }); void glint;
      var low = K.group(g); K.path(low, 'M-6 -4L150 2L146 9L4 18Z', C.steelD); K.path(low, 'M0 10L-40 58', 'none', { 'stroke-width': 18 }); K.path(low, 'M0 10L-40 58', 'none', { stroke: C.tealD, 'stroke-width': 12 });
      var up = K.group(g); K.path(up, 'M-6 4L150 -2L146 -9L4 -18Z', C.steel); K.path(up, 'M0 -8V-68', 'none', { 'stroke-width': 18 }); K.path(up, 'M0 -8V-68', 'none', { stroke: C.red, 'stroke-width': 12 });
      var bar = K.rod(g, { w: 11 }), pin = K.circle(g, 0, 0, 6, C.paper, { 'stroke-width': 2 });
      K.circle(g, PX, PY, 11, C.brass); K.circle(g, PX, PY, 3, C.ink, { stroke: 'none' });
      var sparks = K.particles(g, 10, '#ffb020', 3.2, function (u, i) { return [210 + (i % 5) * 16 + 20 * u, PY + (i % 2 ? -1 : 1) * 46 * u]; }, 2.6);
      var word = K.label(g, 250, 72, '싹둑!', { fill: C.red, 'font-size': 24 }), count = counter();
      return { update: function (t, a, o, s) {
        var d = depth(c, s), h = count(t, d, s.ok), since = t - h.at, q = -0.42 * (1 - d);
        K.place(up, PX, PY, q); K.place(low, PX, PY, -q * 0.35);
        var hx = PX + 58 * Math.sin(q), hy = PY - 58 * Math.cos(q), lx = 22 + K.clamp(s.in, -14, 14);
        bar(lx, 150, hx, hy); K.set(pin, { cx: hx, cy: hy });
        var k = h.n ? (h.n - 1) % 6 : -1, L = k < 0 ? 0 : k === 5 ? X1 - X0 : (k + 1) * 24, gap = Math.min(20, L * 0.2), fall = k === 5 ? K.clamp((since - 0.15) * 90, 0, 40) : 0;
        topS.setAttribute('d', 'M' + X0 + ' ' + (108 - gap - fall) + 'H' + X1 + 'V' + (PY - fall) + 'H' + (X0 + L) + 'L' + X0 + ' ' + (PY - gap - fall) + 'Z');
        botS.setAttribute('d', 'M' + X0 + ' ' + (240 + gap + fall) + 'H' + X1 + 'V' + (PY + fall) + 'H' + (X0 + L) + 'L' + X0 + ' ' + (PY + gap + fall) + 'Z');
        sparks(t, s.ok && since < 0.25 && h.n > 0); word.setAttribute('opacity', h.n > 0 && since < 0.3 ? 1 : 0);
      } };
    } });

  /* ---------- 바이스: 꽉 조이고 풀리지 않는다 ---------- */
  add({ id: 'vise', name: '바이스', need: { kind: 'lin', forceMin: 8, traits: ['selfLock'] }, travel: 70, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i;
      K.rect(g, 40, 232, 292, 24, C.wood, 4); K.path(g, 'M66 256V300M306 256V300', 'none', { 'stroke-width': 16 }); K.path(g, 'M66 256V300M306 256V300', 'none', { stroke: C.woodD, 'stroke-width': 11 });
      K.rect(g, 70, 202, 250, 20, C.steelD, 4); K.rect(g, 262, 204, 44, 30, C.tealD, 3);
      K.path(g, 'M256 108H290L304 206H256Z', C.teal); K.rect(g, 246, 104, 14, 72, C.steelD, 2);
      var work = K.group(g); K.rect(work, -40, -32, 80, 64, C.wood, 3); K.path(work, 'M-28 -14H26M-30 4H18M-16 20H30', 'none', { stroke: C.woodD, 'stroke-width': 3 });
      var screw = K.rod(g, { w: 20 }), thread = K.path(g, '', 'none', { 'stroke-width': 2.5 });
      var jaw = K.group(g); K.path(jaw, 'M-34 108H0V206H-48Z', C.teal); K.rect(jaw, -4, 104, 14, 72, C.steelD, 2);
      var lock = K.group(g, 210, 64); K.path(lock, 'M-11 -4V-14A11 11 0 0 1 11 -14V-4', 'none', { 'stroke-width': 6 }); K.rect(lock, -18, -6, 36, 28, C.brass, 5); K.circle(lock, 0, 8, 4, C.ink, { stroke: 'none' });
      var word = K.label(g, 210, 44, '꽉!', { fill: C.red, 'font-size': 24 }), squeeze = K.path(g, 'M168 96l-8 -18M180 92v-18M250 96l8 -18M238 92v-18', 'none', { stroke: C.red, 'stroke-width': 4 });
      return { update: function (t, a, o, s) {
        var p = K.clamp(s.p, 0, 1), x = 100 + 56 * p, held = s.ok && p > 0.96;
        K.place(jaw, x, 0); screw(22, 150, x - 40, 150);
        var d = '', off = K.mod(s.in, 12); for (i = 0; i < 12; i++) { var q = 24 + off + i * 12; if (q > x - 44) break; d += 'M' + q.toFixed(1) + ' 142l6 16'; } thread.setAttribute('d', d);
        // 풀림 실패: 다시 벌어지면 물건이 툭 떨어진다
        var drop = s.show === 'leak' && t > 1.4 && p < 0.5;
        K.place(work, 206, drop ? 180 : 140 + (p < 0.96 ? 10 * (1 - p) : 0), drop ? 0.16 : 0);
        lock.setAttribute('opacity', held ? 1 : 0); word.setAttribute('opacity', held ? 1 : 0); squeeze.setAttribute('opacity', held ? 1 : 0);
        lock.setAttribute('transform', 'translate(210 ' + (66 + (held ? 2 * Math.sin(t * 6) : 0)).toFixed(1) + ')');
        word.setAttribute('x', 262);
      } };
    } });
})(window.G507);
;
/* ── js/loads3.js ── */
/* 기계공방 507 — 추가 부하 묶음 3: 물·불·증기·종·승강·차량. 340×300, 바닥 y=300, 기본 입력 높이 y=150
 * 판정은 engine.js 의 공통 need 검사(레벨의 need 로 덮어쓰기 가능)만 쓴다. */
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, PI = Math.PI, TAU = PI * 2;
  function add(d) { G.registerLoad(d); }
  function lookOf(c) { return (c.level && c.level.look) || ''; } // 레벨의 그림 변형 이름
  function goal(c, x, y, r) { var d = c.need && c.need.dir; if (d) K.rotArrow(c.g, x, y, r, d > 0 ? -62 : -118, 52 * d, C.green, true); }
  function n1(v) { return v.toFixed(1); }
  function show(n, v) { n.setAttribute('opacity', K.clamp(v, 0, 1).toFixed(2)); }
  // 작게 잡은 글씨(.eng-label 의 글자 크기를 덮어쓴다)
  function word(p, x, y, text, size, fill) { var n = K.label(p, x, y, text, fill ? { fill: fill } : {}); n.setAttribute('style', 'font-size:' + size + 'px'); return n; }
  // 되돌아오는 실패(leak): 올라갔다가 도로 내려오기를 반복. 0→0.55→0
  function back(t) { var u = K.mod(t, 2.2) / 2.2; return 0.55 * (u < 0.5 ? K.ease(u * 2) : 1 - K.ease(u * 2 - 1)); }
  function falling(t) { return K.mod(t, 2.2) >= 1.1; }

  add({ id: 'water_tank', name: '물탱크', looks: { roof: '옥상 물탱크', low: '물탱크' }, need: { kind: 'flow', dir: 1, traits: ['held'] }, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g0 = c.g, i, TOP = 52, BOT = 152, low = lookOf(c) === 'low';
      // low: 압력 없이 물을 흘려보내는 장치(나사 펌프)용. 탱크가 물 나오는 곳보다 아래에 있어 물이 흘러 내려간다
      var g = low ? K.group(g0, 0, 122) : g0;
      if (low) { K.rect(g0, 112, 290, 200, 12, '#9c7a4f', 4); K.rect(g, 150, 166, 16, 4, C.woodD); K.rect(g, 258, 166, 16, 4, C.woodD); }
      else if (lookOf(c) === 'roof') { // 건물 옥상 위의 탱크
        K.rect(g, 108, 176, 216, 124, '#d98f74');
        for (i = 0; i < 8; i++) K.rect(g, 122 + (i % 4) * 50, i < 4 ? 226 : 266, 34, 26, '#cfeaf7', 2, { 'stroke-width': 2 });
        K.rect(g, 100, 166, 232, 14, C.steel, 3);
      } else {
        K.path(g, 'M150 166L126 298M274 166L298 298', 'none', { 'stroke-width': 13, stroke: C.woodD });
        K.path(g, 'M143 202L288 252M281 202L136 252M136 252H288M143 202H281', 'none', { 'stroke-width': 4, stroke: C.woodD });
      }
      K.rect(g, 132, 154, 160, 14, C.wood, 3);
      K.rect(g, 142, TOP - 4, 140, BOT - TOP + 6, '#eef7fb', 6);
      var water = K.rect(g, 145, BOT, 134, 0, C.water, 0, { stroke: 'none' }), wave = K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 3.5 });
      var duck = K.group(g); K.path(duck, 'M-18 -8Q-20 6 0 6Q20 6 20 -9Q10 -3 4 -9Q8 -26 -6 -26Q-18 -24 -14 -13L-24 -12Z', '#ffd84d', { 'stroke-width': 2 }); K.circle(duck, -8, -19, 2, C.ink, { stroke: 'none' }); K.path(duck, 'M-15 -19L-27 -17L-15 -13Z', C.fire, { 'stroke-width': 1.5 });
      K.rect(g, 142, TOP - 4, 140, BOT - TOP + 6, 'none', 6, { 'stroke-width': 4 });
      K.path(g, 'M142 86H154M142 118H154M268 86H282M268 118H282', 'none', { 'stroke-width': 3 });
      var flow = K.pipe(g0, low ? 'M20 150H182Q194 150 194 162V172' : 'M20 150H62Q74 150 74 138V34Q74 22 86 22H182Q194 22 194 34V50', { w: 22 });
      var pour = K.path(g, '', 'none', { stroke: C.water, 'stroke-width': 10 });
      var tag = K.group(g0, 0, low ? -76 : 0); K.rect(tag, 170, 184, 86, 32, C.paper, 8, { 'stroke-width': 2 }); var pct = word(tag, 213, 207, '0%', 18);
      var full = word(g0, 300, low ? 128 : 30, '가득!', 22, '#2e9e5b');
      var up = low ? K.arrow(g0, 50, 124, 104, 124, C.green, true) : K.arrow(g, 46, 112, 46, 62, C.green, true), dn = low ? K.arrow(g0, 104, 124, 50, 124, C.bad) : K.arrow(g, 46, 62, 46, 112, C.bad);
      var spill = K.particles(g, 8, C.water, 4, function (u, i) { var k = i % 2 ? 1 : -1; return [212 + k * (70 + 34 * u), 50 - 22 * u + 120 * u * u]; }, 1.2);
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', lv = 0, x = s.in, leak = s.show === 'leak', down = false;
        if (run && s.ok) lv = K.clamp(Math.abs(s.in) / 380, 0, 1);
        else if (leak) { lv = back(t); down = falling(t); x = lv * 420; }
        else if (run && s.show === 'reverse') { lv = Math.max(0, 0.45 - Math.abs(s.in) / 500); down = true; }
        var y = BOT - 92 * lv, w = 'M145 ' + n1(y), k;
        K.set(water, { y: n1(y), height: n1(BOT - y) });
        for (k = 0; k < 6; k++) w += 'q11 ' + n1(Math.sin(s.in / 14 + k * 2) * 4) + ' 22.3 0';
        wave.setAttribute('d', w); show(wave, lv > 0.01 ? 1 : 0);
        K.place(duck, 238 + Math.sin(s.in / 60) * 16, y - 3 + Math.sin(s.in / 17) * 1.5);
        flow(x);
        var pouring = run && !down && Math.abs(s.in) > 2 && (s.ok || leak);
        pour.setAttribute('d', pouring ? 'M194 52Q' + n1(194 + Math.sin(x / 9) * 2) + ' ' + n1((52 + y) / 2) + ' 194 ' + n1(Math.max(56, y)) : '');
        pct.textContent = Math.round(lv * 100) + '%';
        show(full, lv > 0.98 ? 1 : 0); spill(t, lv > 0.98 && s.ok);
        show(up, run && !down && (s.ok || leak) ? 1 : c.need.dir && !run ? 0.6 : 0); show(dn, run && down ? 1 : 0);
      } };
    } });

  add({ id: 'fountain', name: '분수', need: { kind: 'flow', speedMin: 8 }, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X = 188, Y = 232;
      var bow = K.group(g);[C.red, C.brass, '#7fbf6a', '#4a8fd0'].forEach(function (col, i) { var r = 128 - i * 8; K.path(bow, 'M' + (X - r) + ' 190A' + r + ' ' + r + ' 0 0 1 ' + (X + r) + ' 190', 'none', { stroke: col, 'stroke-width': 7, opacity: 0.55 }); });
      var flow = K.pipe(g, 'M20 150H34Q46 150 46 162V280Q46 290 58 290H' + X + 'V270', { w: 20 });
      var jets = [0, 1, 2].map(function () { return K.path(g, '', 'none', { stroke: C.water, 'stroke-linecap': 'round' }); });
      var glint = K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '8 14' });
      K.rect(g, X - 10, Y, 20, 30, C.stone, 2); K.ellipse(g, X, Y, 17, 6, C.stoneD);
      var drops = []; for (i = 0; i < 22; i++) drops.push(K.circle(g, 0, 0, 3.6, C.water, { 'stroke-width': 1, opacity: 0 }));
      K.path(g, 'M' + (X - 108) + ' 256H' + (X + 108) + 'L' + (X + 94) + ' 298H' + (X - 94) + 'Z', C.stone);
      K.ellipse(g, X, 256, 108, 13, C.waterL); K.rect(g, X - 10, Y + 2, 20, 26, C.stone, 0); K.ellipse(g, X, Y + 2, 16, 5, C.stoneD);
      var rings = [0, 1].map(function () { return K.ellipse(g, X, 256, 10, 2, 'none', { stroke: '#fff', 'stroke-width': 2.5, opacity: 0 }); });
      var kid = K.group(g); K.person(kid, 0, 0, C.brass, 0.5); var wow = word(g, 318, 200, '와!', 20, '#2e9e5b');
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', sp = a ? a.speed : 1, on = run && (s.ok || s.show === 'slow'), ramp = K.clamp(Math.abs(s.in) / 120, 0, 1);
        var H = on ? K.clamp(sp * 20, 18, 185) * ramp : 0, y = Y - H, ph = s.in / 190, wob = Math.sin(s.in / 23) * 3;
        flow(s.in);
        jets[0].setAttribute('d', H > 2 ? 'M' + X + ' ' + Y + 'V' + n1(y - wob) : ''); jets[0].setAttribute('stroke-width', 11);
        [1, 2].forEach(function (k) { var q = k === 1 ? -1 : 1; jets[k].setAttribute('d', H > 2 ? 'M' + X + ' ' + Y + 'Q' + (X + q * 42) + ' ' + n1(y - 6 + wob) + ' ' + (X + q * 86) + ' 254' : ''); jets[k].setAttribute('stroke-width', 5); });
        glint.setAttribute('d', H > 2 ? 'M' + X + ' ' + Y + 'V' + n1(y) : ''); glint.setAttribute('stroke-dashoffset', n1(s.in));
        drops.forEach(function (n, i) { var u = K.mod(ph + i / 22, 1), q = i % 2 ? 1 : -1, w = 20 + (i * 7 % 30); K.set(n, { cx: n1(X + q * w * u), cy: n1(y - wob - 12 * Math.sin(u * PI) + (252 - y) * u * u), opacity: H > 30 ? 1 : 0 }); });
        rings.forEach(function (n, i) { var u = K.mod(ph * 2 + i / 2, 1); K.set(n, { rx: n1(20 + 80 * u), ry: n1(3 + 8 * u), opacity: H > 5 ? n1(1 - u) : 0 }); });
        var happy = s.ok && H > 120; show(bow, happy ? (H - 120) / 40 : 0); show(wow, happy ? 1 : 0);
        K.place(kid, 318, 298 - (happy ? Math.abs(Math.sin(t * 7)) * 8 : 0));
      } };
    } });

  add({ id: 'forge_fire', name: '대장간 화로', need: { kind: 'flow' }, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X = 160;
      K.path(g, 'M92 120V24H228V120L196 74H124Z', C.stoneD); K.rect(g, 134, 4, 52, 22, C.stoneD, 2);
      var glow = K.ellipse(g, X, 178, 100, 78, '#ffc34d', { stroke: 'none', opacity: 0 });
      K.rect(g, 66, 208, 188, 92, '#c9785c', 4); for (i = 0; i < 4; i++) K.path(g, 'M66 ' + (230 + i * 20) + 'H254M' + (96 + (i % 2) * 30) + ' ' + (230 + i * 20) + 'v20M' + (170 + (i % 2) * 30) + ' ' + (230 + i * 20) + 'v20', 'none', { 'stroke-width': 1.8, opacity: 0.5 });
      K.rect(g, 132, 258, 56, 42, '#3b2a22', 22);
      var fl = [[-44, 0.72], [44, 0.68], [-18, 0.95], [22, 0.9], [2, 1.15]].map(function (q, i) { var n = K.group(g); K.path(n, 'M0 0C-30 -8 -26 -38 -6 -74C-6 -50 22 -52 20 -24C28 -30 28 -40 26 -44C40 -20 30 -4 0 0Z', i < 2 ? '#e2604a' : C.fire, { 'stroke-width': 2 }); K.path(n, 'M0 -2C-14 -6 -12 -22 0 -42C2 -28 16 -24 10 -10Z', '#ffd24d', { stroke: 'none' }); return { n: n, x: q[0], k: q[1] }; });
      K.path(g, 'M72 198H248L236 214H84Z', '#4a5560'); var coals = []; for (i = 0; i < 12; i++) coals.push(K.circle(g, 92 + i * 12.6, 197 - (i % 3) * 5, 10, '#57504c', { 'stroke-width': 2 }));
      var flow = K.pipe(g, 'M20 150H30Q42 150 42 162V184Q42 196 54 196H78', { w: 18, fluid: '#e6f4ff', mark: '#6aa9d6' }); K.path(g, 'M74 184L94 190V202L74 208Z', C.steelD);
      var puffs = [0, 1, 2].map(function () { return K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 4 }); });
      // 집게에 물린 쇠막대: 바람이 셀수록 벌겋게 달아오른다
      var iron = K.path(g, 'M150 184L258 178L259 190L151 196Z', '#6d7780'); K.path(g, 'M252 180L292 196M252 190L292 208', 'none', { 'stroke-width': 5 });
      K.person(g, 310, 300, C.teal, 0.92); K.arm(g, 298, 200, 22, -1)(290, 201);
      var sparks = K.particles(g, 16, '#ffb020', 3.2, function (u, i) { return [X + Math.sin(i * 2.4) * (24 + 46 * u), 170 - (60 + (i * 17 % 60)) * u]; }, 1.4);
      return { update: function (t, a, o, s) {
        var on = s.mode === 'run' && s.ok, x = Math.abs(s.in), puff = on ? Math.pow(0.5 - 0.5 * Math.cos(s.in / 22), 2) : 0, heat = on ? K.clamp(x / 500, 0, 1) : 0;
        flow(s.in);
        fl.forEach(function (f, i) { var k = f.k * (0.3 + heat * 0.35 + puff * 0.75), w = 1 + Math.sin(s.in / 15 + i * 2) * 0.08 + Math.sin(t * 5 + i) * 0.03; f.n.setAttribute('transform', 'translate(' + (X + f.x) + ' 196) skewX(' + n1(Math.sin(t * 4 + i * 2) * 5 - puff * 8) + ') scale(' + n1(0.8 + puff * 0.35 + heat * 0.15) + ' ' + Math.max(0.15, k * w).toFixed(2) + ')'); });
        coals.forEach(function (n, i) { n.setAttribute('fill', heat + puff > 0.9 && i % 3 === 0 ? '#ffd24d' : puff > 0.35 || i % 2 === 0 ? (heat > 0.3 ? '#f08a2c' : '#b4502f') : '#57504c'); });
        show(glow, heat * 0.18 + puff * 0.3);
        iron.setAttribute('fill', heat > 0.8 ? '#ffd24d' : heat > 0.55 ? '#ff9a2e' : heat > 0.25 ? '#e2604a' : '#6d7780');
        puffs.forEach(function (n, i) { var u = K.mod(s.in / 60 + i / 3, 1), px = 96 + 36 * u; n.setAttribute('d', 'M' + n1(px) + ' ' + (188 + i * 7) + 'q6 -5 12 0'); show(n, on ? 0.3 + puff : 0); });
        sparks(t, on && puff > 0.45);
      } };
    } });

  add({ id: 'whistle', name: '증기 기적', need: { kind: 'steam' }, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, i, X = 176;
      K.rect(g, X - 40, 272, 80, 28, C.stoneD, 3);
      var flow = K.pipe(g, 'M20 150H80Q92 150 92 162V226Q92 238 104 238H' + (X - 12) + 'Q' + X + ' 238 ' + X + ' 226V150', { w: 26, fluid: C.steam, mark: C.steelD });
      K.rect(g, X - 9, 238, 18, 36, C.steelD);
      var w = K.group(g); K.rect(w, X - 18, 138, 36, 14, C.brassD, 3); K.rect(w, X - 9, 124, 18, 16, C.brass); K.rect(w, X - 30, 112, 60, 13, C.brass, 5); K.rect(w, X - 22, 103, 44, 9, '#3b2a22');
      K.path(w, 'M' + (X - 26) + ' 103V48Q' + X + ' 24 ' + (X + 26) + ' 48V103Z', C.brass); K.path(w, 'M' + (X - 15) + ' 96V52', 'none', { stroke: '#fff3c4', 'stroke-width': 6 }); K.circle(w, X, 32, 7, C.brassD);
      K.circle(g, 92, 204, 24, C.paper, { 'stroke-width': 4 }); K.path(g, 'M' + 92 + ' 204m-15 6a16 16 0 0 1 7 -20', 'none', { stroke: '#2e9e5b', 'stroke-width': 4 }); K.path(g, 'M101 190a16 16 0 0 1 7 19', 'none', { stroke: C.bad, 'stroke-width': 4 });
      var needle = K.path(g, 'M0 3L0 -18', 'none', { 'stroke-width': 3.5, stroke: C.red });
      var steam = []; for (i = 0; i < 14; i++) steam.push(K.circle(g, 0, 0, 10, '#fff', { stroke: C.steelD, 'stroke-width': 1.5, opacity: 0 }));
      var waves = [0, 1, 2].map(function () { return K.path(g, '', 'none', { stroke: C.fire, 'stroke-width': 4 }); });
      var note = K.group(g); [[56, 56], [288, 92]].forEach(function (q) { K.path(note, 'M' + (q[0] + 9) + ' ' + q[1] + 'v-28l14 6', 'none', { 'stroke-width': 4 }); K.ellipse(note, q[0] + 2, q[1], 8, 6, C.ink); });
      var cry = word(g, 278, 40, '삐—익!', 26, '#2e9e5b');
      K.person(g, 286, 300, C.red, 0.9); var h1 = K.arm(g, 269, 198, 26, -1), h2 = K.arm(g, 303, 198, 26);
      var leak = []; for (i = 0; i < 9; i++) leak.push(K.circle(g, 0, 0, 7, '#fff', { stroke: C.bad, 'stroke-width': 1.5, opacity: 0 }));
      var danger = word(g, 84, 100, '위험!', 22, '#d23f31');
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', on = run && s.ok, bad = run && s.show === 'leak', x = s.in, ramp = K.clamp(Math.abs(x) / 90, 0, 1);
        flow(x);
        K.place(w, on ? Math.sin(x * 0.9) * 2 * ramp : 0, 0);
        K.place(needle, 92, 204, -1.9 + (on ? 2.2 * ramp : bad ? 3.6 * ramp + Math.sin(t * 30) * 0.25 : 0));
        steam.forEach(function (n, i) { var u = K.mod(x / 130 + i / 14, 1), q = i % 2 ? 1 : -1; K.set(n, { cx: n1(X + q * (24 + 86 * u)), cy: n1(106 - 62 * u + (i % 3) * 7 * u), r: n1(5 + 13 * u), opacity: on ? n1((1 - u) * ramp) : 0 }); });
        waves.forEach(function (n, i) { var u = K.mod(x / 80 + i / 3, 1), r = 30 + 58 * u, yy = 44 - r * 0.15; n.setAttribute('d', 'M' + n1(X - r * 0.62) + ' ' + n1(yy) + 'Q' + X + ' ' + n1(yy - r * 0.55) + ' ' + n1(X + r * 0.62) + ' ' + n1(yy)); show(n, on ? (1 - u) * ramp : 0); });
        show(note, on ? ramp : 0); note.setAttribute('transform', 'translate(0 ' + n1(Math.sin(x / 25) * 7) + ')'); show(cry, on && ramp > 0.5 ? 1 : 0);
        if (on && ramp > 0.5) { h1(264, 166); h2(308, 166); } else { h1(262, 248); h2(310, 248); }
        leak.forEach(function (n, i) { var u = K.mod(t * 1.5 + i / 9, 1), q = i % 3 - 1; K.set(n, { cx: n1(92 - 20 - 46 * u + q * 8), cy: n1(160 - 20 * q * u - 14 * u), r: n1(4 + 9 * u), opacity: bad ? n1(1 - u) : 0 }); });
        show(danger, bad ? 0.6 + 0.4 * Math.sin(t * 12) : 0);
      } };
    } });

  add({ id: 'bell', name: '종', need: { kind: ['lin', 'recip'], axis: 'v' }, travel: 56, ports: { in: { x: 34, y: 150 } },
    draw: function (c) {
      var g = c.g, PX = 204, PY = 74;
      K.rect(g, 100, 34, 18, 266, C.wood, 2); K.rect(g, 290, 34, 18, 266, C.wood, 2); K.rect(g, 90, 22, 228, 18, C.woodD, 4); K.path(g, 'M78 24L204 2L330 24Z', C.red);
      K.rect(g, 80, 292, 248, 8, C.stone);
      K.pulley(g, { x: 54, y: 42, r: 14, fill: C.steel, dark: C.steelD }); K.path(g, 'M54 42L100 42', 'none', { 'stroke-width': 7, stroke: C.woodD });
      var rp = K.rope(g);
      var bell = K.group(g); K.path(bell, 'M-14 24C-50 30 -42 92 -66 118H66C42 92 50 30 14 24Z', C.brass); K.rect(bell, -72, 116, 144, 14, C.brassD, 7); K.path(bell, 'M-28 46Q-36 78 -42 100', 'none', { stroke: '#fff3c4', 'stroke-width': 7 }); K.rect(bell, -8, 4, 16, 22, C.steelD, 3);
      var clap = K.group(g); K.path(clap, 'M0 0V92', 'none', { 'stroke-width': 6 }); K.circle(clap, 0, 100, 13, C.steelD);
      var wheel = K.group(g); K.circle(wheel, 0, 0, 30, C.wood); K.circle(wheel, 0, 0, 22, 'none', { 'stroke-width': 1.5 }); K.path(wheel, 'M-30 0H30M0 -30V30', 'none', { 'stroke-width': 4 }); K.hub(wheel, 8);
      var knob = K.circle(g, 34, 150, 9, C.red);
      var waves = [0, 1, 2, 3].map(function () { return K.path(g, '', 'none', { stroke: C.fire, 'stroke-width': 4 }); });
      var ding = word(g, 154, 270, '댕—!', 26, '#2e9e5b'), dong = word(g, 256, 270, '댕—!', 26, '#2e9e5b');
      var birds = [0, 1, 2].map(function () { return K.path(g, '', 'none', { 'stroke-width': 3 }); });
      var cur = 0;
      return { update: function (t, a, o, s) {
        var run = s.mode === 'run', on = run && s.ok, recip = a && a.kind === 'recip', x = K.clamp(s.in, -56, 56), ang = 0, ring = 0, sp = a ? a.speed : 1;
        if (recip) { ang = x / 28 * 0.48; ring = on && Math.abs(x) > 3 ? 1 : 0; }
        else { // 줄을 한 번 당기면 종이 여러 번 흔들린다. 흔들리는 빠르기는 신호 빠르기를 따른다
          if (t === 0) cur = 0;
          var pull = K.clamp(Math.abs(x) / 30, 0, 1); cur = on ? Math.max(cur, pull) : run ? pull * 0.4 : 0;
          ang = on ? Math.sin(t * (3.6 + Math.min(sp, 4) * 0.8)) * 0.48 * cur : x / 56 * 0.3; ring = on && cur > 0.4 ? 1 : 0;
        }
        var ky = 150 - x;
        K.set(knob, { cy: n1(ky) }); rp('M34 ' + n1(ky) + 'L40 42A14 14 0 0 1 54 28L' + PX + ' ' + (PY - 30));
        K.place(wheel, PX, PY, ang); K.place(bell, PX, PY, ang); K.place(clap, PX, PY + 22, ring ? K.clamp(ang * 2, -0.62, 0.62) : ang);
        var hit = ring ? K.clamp((Math.abs(ang) - 0.2) / 0.2, 0, 1) : 0, side = ang > 0 ? -1 : 1;
        waves.forEach(function (n, i) { var q = i < 2 ? -1 : 1, r = 84 + (i % 2) * 20; n.setAttribute('d', 'M' + (PX + q * r) + ' 140q' + q * 14 + ' 24 0 48'); show(n, hit * (q === side ? 1 : 0.25)); });
        show(ding, side < 0 ? hit : 0); show(dong, side > 0 ? hit : 0);
        birds.forEach(function (n, i) { var u = on ? K.clamp(t / 4 - i * 0.12, 0, 1) : 0, bx = 250 + i * 16 + 60 * u, by = 20 - i * 2 - 8 * u + i * 6, w = on ? Math.sin(t * 14 + i) * 6 : 3; n.setAttribute('d', 'M' + n1(bx - 9) + ' ' + n1(by - w) + 'Q' + n1(bx - 4) + ' ' + n1(by - 5) + ' ' + n1(bx) + ' ' + n1(by) + 'Q' + n1(bx + 4) + ' ' + n1(by - 5) + ' ' + n1(bx + 9) + ' ' + n1(by - w)); show(n, on ? 1 - Math.max(0, u - 0.8) * 5 : 0); });
      } };
    } });

  add({ id: 'elevator', name: '승강기', looks: { mine: '광산 승강기', cargo: '화물 승강기' }, need: { kind: 'lin', dir: 1, forceMin: 2, traits: ['held'] }, travel: 130, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, r = 17, PXL = 46, TOP = 36, X = 246, Y0 = 188, look = lookOf(c), mine = look === 'mine';
      var FL = mine ? ['지하2', '지하1', '지상'] : ['1층', '2층', '3층'];
      if (mine) { // 땅속 갱도: 흙과 돌, 버팀목
        K.path(g, 'M160 64L190 52H302L338 66V300H160L172 250L156 200L170 150L154 104Z', '#a8876a');
        [[172, 120], [176, 230], [322, 96], [318, 272], [180, 282]].forEach(function (q) { K.ellipse(g, q[0], q[1], 9, 6, C.stone, { 'stroke-width': 2 }); });
      }
      K.rect(g, 190, 24, 112, 276, mine ? '#5f4a3a' : '#dfe8ee', 2);
      if (mine) K.path(g, 'M190 100H302M190 176H302', 'none', { stroke: C.woodD, 'stroke-width': 7 }); K.path(g, 'M200 24V300M292 24V300', 'none', { 'stroke-width': 3, stroke: C.steelD });
      [294, 229, 164].forEach(function (y, i) { K.rect(g, 302, y, 36, 10, C.stone, 1); word(g, 320, y - 8, FL[i], mine ? 13 : 16); });
      K.rect(g, 14, 6, 310, 12, C.steelD, 3);
      var bar = K.rod(g, { w: 12 }), ps = [K.pulley(g, { x: PXL, y: 150 - r, r: r - 3 }), K.pulley(g, { x: PXL, y: TOP, r: r - 3 }), K.pulley(g, { x: X - r, y: TOP, r: r - 3 })];
      var rp = K.rope(g), lug = K.circle(g, 0, 0, 5, C.red, { 'stroke-width': 2 });
      var car = K.group(g); K.rect(car, -40, 14, 80, 98, C.brass, 6); K.rect(car, -30, 30, 60, 70, '#fff8e6', 3, { 'stroke-width': 2 }); K.rect(car, -12, 2, 24, 14, C.brassD, 3);
      var who = K.group(car);
      if (look === 'cargo') { // 짐 상자
        [[-27, 72, 28, 28], [1, 74, 26, 26], [-14, 46, 28, 26]].forEach(function (q) { K.rect(who, q[0], q[1], q[2], q[3], C.wood, 2, { 'stroke-width': 2 }); K.path(who, 'M' + q[0] + ' ' + (q[1] + 9) + 'h' + q[2] + 'M' + (q[0] + q[2] / 2) + ' ' + q[1] + 'v9', 'none', { stroke: C.woodD, 'stroke-width': 2 }); });
      } else if (mine) { // 안전모를 쓴 광부들
        [[-13, C.teal], [13, '#4a8fd0']].forEach(function (q) { K.person(who, q[0], 100, q[1], 0.38); K.path(who, 'M' + (q[0] - 10) + ' 42Q' + (q[0] - 10) + ' 30 ' + q[0] + ' 30Q' + (q[0] + 10) + ' 30 ' + (q[0] + 10) + ' 42Z', C.brass, { 'stroke-width': 2 }); K.circle(who, q[0], 36, 3, '#fff', { 'stroke-width': 1.5 }); });
      } else K.person(who, -2, 100, C.teal, 0.4);
      var hand = K.path(car, '', 'none', { stroke: C.skin, 'stroke-width': 6 });
      K.rect(car, -30, 30, 60, 70, 'none', 3, { 'stroke-width': 2 }); var doorL = K.rect(car, -30, 30, 14, 70, C.tealL, 1, { 'stroke-width': 2, 'fill-opacity': 0.5 }), doorR = K.rect(car, 16, 30, 14, 70, C.tealL, 1, { 'stroke-width': 2, 'fill-opacity': 0.5 });
      var disp = K.group(g); K.rect(disp, 100, 44, 76, 44, C.ink, 8); var num = word(disp, 138, 75, FL[0], mine ? 20 : 24);
      var arr = K.arrow(g, 138, 140, 138, 102, C.green, true), down = K.arrow(g, 138, 102, 138, 140, C.bad);
      var ding = word(g, 120, 260, '띵! 도착', 22, '#2e9e5b');
      return { update: function (t, a, o, s) {
        var x = PXL + 14 + s.in, up = 130 * s.p, y = Y0 - up, run = s.mode === 'run';
        bar(20 + s.in - 12, 150, x + 4, 150); K.set(lug, { cx: n1(x), cy: 150 });
        rp('M' + n1(x) + ' 150H' + PXL + 'A' + r + ' ' + r + ' 0 0 1 ' + (PXL - r) + ' ' + (150 - r) + 'V' + TOP + 'A' + r + ' ' + r + ' 0 0 1 ' + PXL + ' ' + (TOP - r) + 'H' + (X - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + X + ' ' + TOP + 'V' + n1(y + 4));
        ps.forEach(function (q) { q.turn(up / r); });
        K.place(car, X, y);
        var arrived = s.ok && s.p > 0.96, gap = arrived ? 1 : K.clamp(1 - s.p * 5, 0, 1); // 문: 아래층에서 타고, 도착하면 열린다
        K.set(doorL, { x: -30, width: n1(30 - 20 * gap) }); K.set(doorR, { x: n1(20 * gap), width: n1(30 - 20 * gap) });
        hand.setAttribute('d', arrived && look !== 'cargo' ? 'M4 66L12 58L' + n1(14 + 5 * Math.sin(t * 12)) + ' 46' : '');
        var slip = s.show === 'leak' && falling(t);
        num.textContent = FL[s.p > 0.75 ? 2 : s.p > 0.3 ? 1 : 0]; num.style.fill = '#ffd24d'; num.style.stroke = 'none';
        show(arr, run && !slip && (s.ok || s.show === 'leak') ? 1 : !run ? 0.6 : 0); show(down, slip || s.show === 'reverse' ? 1 : 0); show(ding, arrived ? 1 : 0);
      } };
    } });

  add({ id: 'jack_car', name: '자동차 잭', need: { kind: 'lin', dir: 1, forceMin: 3, traits: ['held'] }, travel: 66, ports: { in: { x: 20, y: 150 } },
    draw: function (c) {
      var g = c.g, JX = 112, AX = 288, BASE = 280;
      K.rect(g, 0, 296, 340, 4, C.stoneD, 0, { stroke: 'none' });
      // 작은 실린더(가로)로 밀면 기름이 관을 따라 큰 실린더(세로)의 피스톤을 밀어 올린다
      var pipe = K.pipe(g, 'M76 150H92Q102 150 102 160V278Q102 288 108 288H' + JX, { w: 14, fluid: C.brass, mark: '#fff6d0' });
      var post = K.rect(g, JX - 7, 272, 14, 10, C.steel, 2), head = K.rect(g, JX - 15, 266, 30, 9, C.red, 3);
      K.rect(g, JX - 16, BASE, 32, 17, C.red, 4);
      var car = K.group(g);
      // 자동차: 원점 = 뒷바퀴 중심, 앞(왼쪽)이 잭에 걸친다
      K.path(car, 'M-178 -6V-38Q-178 -50 -162 -52L-128 -56L-100 -88Q-94 -96 -82 -96H-22Q-10 -96 -2 -86L18 -58Q40 -54 40 -38V-6H26A28 28 0 0 0 -28 -6H-112A28 28 0 0 0 -166 -6Z', '#4a8fd0');
      K.path(car, 'M-116 -58L-94 -84H-64V-58ZM-52 -84H-22L-4 -58H-52Z', '#cfeaf7', { 'stroke-width': 2 });
      K.circle(car, -170, -34, 7, '#ffe08a'); K.path(car, 'M-54 -50V-12M-46 -40h12', 'none', { 'stroke-width': 2 });
      [-139, 0].forEach(function (x) { var w = K.group(car, x, 0); K.circle(w, 0, 0, 24, '#3b4652'); K.circle(w, 0, 0, 11, C.steel); K.path(w, 'M-11 0H11M0 -11V11', 'none', { 'stroke-width': 2 }); });
      K.rect(g, 38, 134, 40, 32, C.red, 5);
      var bar = K.rod(g, { w: 12 }), pist = K.rect(g, 0, 137, 8, 26, C.steelD, 2);
      K.person(g, 56, 296, C.teal, 0.7);
      var mark = K.group(g); K.arrow(mark, 18, 252, 18, 204, C.green, true);
      var down = K.arrow(g, 18, 204, 18, 252, C.bad);
      var ok = word(g, 208, 40, '번쩍 들었다!', 22, '#2e9e5b');
      return { update: function (t, a, o, s) {
        var rise = 66 * s.p, x = K.clamp(s.in, -10, 66) * 0.32, run = s.mode === 'run';
        // 막대: 작은 실린더 속 피스톤을 민다
        bar(8 + x, 150, 42 + x, 150); K.set(pist, { x: n1(42 + x) }); pipe(s.in * 3 * (s.p < 0 ? -1 : 1));
        var headY = 266 - rise;
        K.set(head, { y: n1(headY) }); K.set(post, { y: n1(headY + 6), height: n1(BASE - headY - 4) }); // 피스톤 기둥
        // 차는 뒷바퀴를 축으로 기울어 앞이 들린다: 차 바닥(y=-6)이 잭 머리 위에 닿는다
        var dx = AX - JX, q = Math.asin(K.clamp((266 - headY) / dx, 0, 0.6));
        K.place(car, AX, 272, q);
        var fell = s.show === 'leak' && falling(t);
        show(mark, run && !fell && (s.ok || s.show === 'leak') ? 1 : !run ? 0.6 : 0); show(down, fell || s.show === 'reverse' ? 1 : 0); show(ok, s.ok && s.p > 0.96 ? 1 : 0);
      } };
    } });

  add({ id: 'train_wheel', name: '증기 기관차', need: { kind: 'rot', axis: 'h', traits: ['smooth'] }, ports: { in: { x: 30, y: 150 } },
    draw: function (c) {
      var g = c.g, i, R = 36, CY = 246, XS = [96, 176, 256], PIN = 19;
      var view = K.clip(g, 0, 0, 340, 300), far = []; for (i = 0; i < 4; i++) { var tr = K.group(view); K.path(tr, 'M-4 0V-26', 'none', { 'stroke-width': 6, stroke: C.woodD }); K.circle(tr, -4, -38, 18, '#8fbf78', { 'stroke-width': 2 }); far.push(tr); }
      K.rect(g, 0, 288, 340, 12, '#a99a85', 0, { 'stroke-width': 2 });
      var ties = [], track = K.clip(g, 0, 0, 340, 300); for (i = 0; i < 9; i++) ties.push(K.rect(track, 0, 286, 18, 9, C.woodD, 2, { 'stroke-width': 1.5 }));
      K.rect(g, -2, 282, 344, 6, C.steel, 0, { 'stroke-width': 2 });
      // 입력 축 → 벨트(차체 뒤) → 첫 번째 동륜
      var belt = K.belt(g, { x: 30, y: 150, r: 14 }, { x: XS[0], y: CY, r: 14 }, { w: 7 });
      K.rect(g, 62, 196, 250, 18, '#3b4652', 4); K.rect(g, 118, 118, 176, 82, C.teal, 30); K.path(g, 'M160 120V198M224 120V198', 'none', { stroke: C.brass, 'stroke-width': 6 });
      K.rect(g, 60, 78, 74, 120, C.red, 6); K.rect(g, 52, 68, 90, 14, '#3b4652', 5); K.rect(g, 74, 94, 46, 38, '#cfeaf7', 5);
      K.circle(g, 97, 118, 14, C.skin, { 'stroke-width': 2 }); K.path(g, 'M83 112Q97 92 111 112Z', '#4a8fd0', { 'stroke-width': 2 }); K.circle(g, 102, 117, 2, C.ink, { stroke: 'none' });
      K.path(g, 'M250 118L244 82H276L270 118Z', '#3b4652'); K.rect(g, 240, 72, 40, 12, '#3b4652', 3); K.path(g, 'M184 120a20 20 0 0 1 40 0Z', C.brass);
      K.circle(g, 300, 150, 14, '#ffe08a'); K.path(g, 'M306 214L334 278H296Z', C.red);
      var smoke = []; for (i = 0; i < 7; i++) smoke.push(K.circle(g, 0, 0, 10, '#fff', { stroke: C.steelD, 'stroke-width': 1.5, opacity: 0 }));
      var drive = K.pulley(g, { x: 30, y: 150, r: 12 });
      var wheels = XS.map(function (x) { var w = K.group(g), k; K.circle(w, 0, 0, R, '#3b4652'); K.circle(w, 0, 0, R - 7, C.red, { 'stroke-width': 2 }); for (k = 0; k < 8; k++) K.path(w, 'M0 0L' + n1((R - 7) * Math.cos(k * PI / 4)) + ' ' + n1((R - 7) * Math.sin(k * PI / 4)), 'none', { 'stroke-width': 3 }); K.circle(w, 0, 0, 9, C.brass); K.circle(w, PIN, 0, 6, C.steel); return w; });
      var rodc = K.rod(g, { w: 12 }), pins = XS.map(function () { return K.circle(g, 0, 0, 5, C.brass, { 'stroke-width': 2 }); });
      var toot = word(g, 200, 46, '칙칙폭폭!', 24, '#2e9e5b'); goal(c, XS[1], CY, R + 12);
      return { update: function (t, a, o, s) {
        var th = s.in, d = th * R, on = s.mode === 'run' && s.ok;
        belt(th * 14); drive.turn(th);
        wheels.forEach(function (w, i) { K.place(w, XS[i], CY, th); });
        var px = PIN * Math.cos(th), py = PIN * Math.sin(th);
        rodc(XS[0] + px, CY + py, XS[2] + px, CY + py); pins.forEach(function (p, i) { K.set(p, { cx: n1(XS[i] + px), cy: n1(CY + py) }); });
        // 기차는 제자리에 두고 땅과 나무가 뒤로 흘러간다
        ties.forEach(function (n, i) { n.setAttribute('x', n1(K.mod(i * 42 - d, 378) - 28)); });
        far.forEach(function (n, i) { K.place(n, K.mod(i * 110 + 20 - d * 0.35, 440) - 40, 282); });
        smoke.forEach(function (n, i) { var u = K.mod(Math.abs(th) / 7 + i / 7, 1), dir = th < 0 ? 1 : -1; K.set(n, { cx: n1(260 + dir * 130 * u), cy: n1(64 - 36 * u + Math.sin(i * 3) * 6 * u), r: n1(7 + 14 * u), opacity: s.mode === 'run' && Math.abs(th) > 0.5 ? n1(0.95 - u) : 0 }); });
        show(toot, on && Math.abs(th) > 3 ? 1 : 0);
      } };
    } });

  add({ id: 'paddle_boat', name: '외륜선', need: { kind: 'rot', axis: 'h', speedMax: 4, traits: ['smooth'] }, ports: { in: { x: 30, y: 150 } },
    draw: function (c) {
      var g = c.g, i, WX = 88, WY = 226, R = 54, SEA = 254;
      var view = K.clip(g, 0, 0, 340, 300), far = []; for (i = 0; i < 3; i++) { var hill = K.group(view); K.path(hill, 'M-52 0Q0 -62 52 0Z', '#a9cf96', { 'stroke-width': 2 }); K.path(hill, 'M14 -22v-18', 'none', { 'stroke-width': 4, stroke: C.woodD }); K.circle(hill, 14, -46, 10, '#7fb069', { 'stroke-width': 2 }); far.push(hill); }
      K.rect(g, 0, 236, 340, 64, '#8cc9ea', 0, { stroke: 'none' });
      K.path(g, 'M104 230H318Q308 270 268 282H128Q108 270 104 230Z', C.paper); K.path(g, 'M112 250H312', 'none', { stroke: C.red, 'stroke-width': 9 });
      K.rect(g, 138, 170, 132, 60, '#fff8e6', 5); for (i = 0; i < 4; i++) K.circle(g, 157 + i * 31, 200, 10, '#9fd2ee', { 'stroke-width': 2 });
      K.rect(g, 130, 158, 150, 14, C.red, 4); K.rect(g, 164, 122, 70, 36, '#fff8e6', 4); K.rect(g, 156, 114, 86, 10, C.red, 3); K.rect(g, 252, 96, 22, 62, '#3b4652', 3); K.rect(g, 252, 108, 22, 10, C.red);
      K.circle(g, 199, 141, 12, C.skin, { 'stroke-width': 2 }); K.path(g, 'M186 136Q199 118 212 136Z', '#4a8fd0', { 'stroke-width': 2 }); K.circle(g, 204, 141, 2, C.ink, { stroke: 'none' });
      var flag = K.path(g, '', C.brass, { 'stroke-width': 2 }); K.path(g, 'M306 230V180', 'none', { 'stroke-width': 4 });
      var smoke = []; for (i = 0; i < 6; i++) smoke.push(K.circle(g, 0, 0, 9, '#fff', { stroke: C.steelD, 'stroke-width': 1.5, opacity: 0 }));
      var A = { x: 30, y: 150, r: 14 }, B = { x: WX, y: WY, r: 14 };
      var w = K.group(g); for (i = 0; i < 8; i++) { var q = K.group(w); q.setAttribute('transform', 'rotate(' + i * 45 + ')'); K.path(q, 'M0 0V' + -(R - 6), 'none', { 'stroke-width': 7, stroke: C.woodD }); K.rect(q, -12, -R, 24, 15, C.wood, 2); }
      K.circle(w, 0, 0, R - 20, 'none', { 'stroke-width': 5, stroke: C.red });
      var belt = K.belt(g, A, B, { w: 7 }), drive = K.pulley(g, { x: 30, y: 150, r: 12 }), axle = K.pulley(g, { x: WX, y: WY, r: 12 });
      var sea = K.path(K.clip(g, 0, 0, 340, 300), '', C.water, { 'stroke-width': 2.5, 'fill-opacity': 0.72 });
      var splash = []; for (i = 0; i < 16; i++) splash.push(K.circle(g, 0, 0, 4, '#fff', { stroke: C.water, 'stroke-width': 1.5, opacity: 0 }));
      var foam = [0, 1, 2].map(function () { return K.path(g, '', 'none', { stroke: '#fff', 'stroke-width': 4 }); });
      var toot = word(g, 190, 60, '출발~!', 24, '#2e9e5b'); goal(c, WX, WY, R + 12);
      return { update: function (t, a, o, s) {
        var th = s.in, d = th * R, run = s.mode === 'run', on = run && s.ok, moving = run && Math.abs(th) > 0.1, dir = th < 0 ? -1 : 1, big = s.show === 'fast' ? 1.9 : 1;
        K.place(w, WX, WY, th); belt(th * 14); drive.turn(th); axle.turn(th);
        // 배는 화면 가운데에 두고 강가 풍경과 물결이 뒤로 흘러간다
        far.forEach(function (n, i) { K.place(n, K.mod(i * 150 + 40 - d * 0.4, 450) - 55, 236); });
        var off = K.mod(-d, 48), p = 'M' + n1(off - 48) + ' ' + SEA, k;
        for (k = 0; k < 9; k++) p += 'q12 -8 24 0t24 0';
        sea.setAttribute('d', p + 'V300H' + n1(off - 48) + 'Z');
        splash.forEach(function (n, i) { var u = K.mod(Math.abs(th) / 2.2 + i / 16, 1), m = 20 + (i * 13 % 36); K.set(n, { cx: n1(WX - dir * (30 + m * u * big)), cy: n1(SEA - (26 + m * 0.7) * big * Math.sin(u * PI) + 6 * u), opacity: moving ? n1(1 - u * 0.8) : 0 }); });
        foam.forEach(function (n, i) { var u = K.mod(Math.abs(th) / 5 + i / 3, 1), x = dir > 0 ? 96 - 90 * u : 250 + 80 * u; n.setAttribute('d', 'M' + n1(x - 14) + ' ' + (268 + i * 10) + 'q7 -6 14 0t14 0'); show(n, moving ? 1 - u : 0); });
        var fl = Math.sin(th * 2 + t * 2) * 4; flag.setAttribute('d', 'M306 180L' + (306 - dir * 30) + ' ' + n1(188 + fl) + 'L306 196Z');
        smoke.forEach(function (n, i) { var u = K.mod(Math.abs(th) / 6 + i / 6, 1); K.set(n, { cx: n1(263 - dir * 110 * u), cy: n1(88 - 40 * u), r: n1(6 + 13 * u), opacity: moving ? n1(0.95 - u) : 0 }); });
        show(toot, on && Math.abs(th) > 2 ? 1 : 0);
      } };
    } });
})(window.G507);
;
/* ── js/levels.js ── */
/* 기계공방 507 — 레벨 목록. 실제 데이터는 js/levels/band1~5.js 가 G507.levels 에 20개씩 덧붙인다(id 순서). 형식은 docs/game507/part-authoring.md */
window.G507 = window.G507 || {};
G507.levels = [];
;
/* ── js/levels/band1.js ── */
/* 기계공방 507 — 1단계 레벨 (id 1~20). G507.levels.push(...) 로 덧붙인다. */
(function (G507) {
  'use strict';
  G507.levels.push(
    { id: 1, band: 1, title: '우물 두레박 올리기', category: '도르래', source: 'hand_pull', chain: [{ slot: 'a' }], load: 'bucket_well',
      story: '우물에서 물을 길어야 해요. 줄은 아래로 당기는 것이 편한데, 두레박은 위로 올라와야 해요.', goal: '줄을 당기면 두레박이 위로 올라오게 하세요.',
      tray: ['fixed_pulley', 'movable_pulley', 'rack_pinion'], solution: { a: 'fixed_pulley' },
      hint: '줄이 가는 방향만 거꾸로 바꿔 주면 돼요. 바퀴가 제자리에 있는지, 짐과 함께 움직이는지 살펴보세요.',
      explain: '고정 도르래는 바퀴의 축이 한자리에 박혀 있어요. 힘의 크기는 줄여 주지 않지만, 줄이 바퀴를 넘어가면서 힘의 방향이 바뀌어요. 그래서 아래로 당기면 두레박이 위로 올라오고, 내 몸무게를 실을 수 있어 편해요.', movementNo: 12, baseScore: 100 },
    { id: 2, band: 1, title: '멀리 있는 환풍기', category: '벨트', source: 'motor', chain: [{ slot: 'a' }], load: 'fan', look: 'vent',
      story: '모터는 바닥에 있고 환풍기는 멀리 떨어져 있어요. 환풍기는 모터와 같은 방향(시계 방향)으로 돌아야 해요.', goal: '멀리 떨어진 환풍기를 시계 방향으로 빠르게 돌리세요.',
      tray: ['belt_open', 'belt_cross', 'spur_pair'], solution: { a: 'belt_open' },
      hint: '두 바퀴에 끈을 둥글게 걸면 두 바퀴의 같은 쪽이 같은 방향으로 끌려가요.',
      explain: '벨트는 멀리 떨어진 두 축 사이에 힘을 전해요. 벨트를 꼬지 않고 둥글게 걸면(열린 벨트) 두 바퀴가 같은 방향으로 돌아요. 두 바퀴의 크기가 같으면 빠르기도 그대로예요.', movementNo: 1, baseScore: 100 },
    { id: 3, band: 1, title: '냄새 빼는 환풍기', category: '벨트', source: 'motor', chain: [{ slot: 'a' }], load: 'fan', look: 'vent', need: { dir: -1 },
      story: '급식실 환풍기는 시계 반대 방향으로 돌아야 냄새가 밖으로 나가요. 그런데 모터는 시계 방향으로 돌고, 환풍기는 멀리 있어요.', goal: '멀리 떨어진 환풍기를 모터와 반대 방향으로 돌리세요.',
      tray: ['belt_open', 'belt_cross', 'chain_drive'], solution: { a: 'belt_cross' },
      hint: '벨트를 거는 모양을 바꾸면 받는 바퀴가 끌려가는 쪽도 달라져요.',
      explain: '벨트를 8자 모양으로 엇갈려 걸면(엇걸이 벨트) 받는 바퀴의 반대쪽 면이 끌려가요. 그래서 두 바퀴가 서로 반대 방향으로 돌아요. 열린 벨트와 체인은 같은 방향으로만 돌아요.', movementNo: 2, baseScore: 100 },
    { id: 4, band: 1, title: '거꾸로 도는 회전판', category: '기어', source: 'hand_crank', chain: [{ slot: 'a' }], load: 'turntable', need: { axis: 'h', dir: -1 },
      story: '전시용 회전판을 손잡이로 돌려요. 손잡이는 시계 방향으로 돌리는데, 회전판은 반대로 돌아야 해요.', goal: '회전판을 손잡이와 반대 방향으로 돌리세요.',
      tray: ['spur_pair', 'idler_train', 'belt_open'], solution: { a: 'spur_pair' },
      hint: '톱니바퀴의 이가 서로 밀 때, 맞닿은 곳은 같은 쪽으로 움직여요. 그러면 두 바퀴는 어느 방향으로 돌까요?',
      explain: '맞물린 두 기어는 맞닿은 곳의 이가 함께 움직이기 때문에 항상 서로 반대 방향으로 돌아요. 두 기어의 잇수가 같으면 빠르기와 힘은 변하지 않고 방향만 바뀌어요.', movementNo: 24, baseScore: 100 },
    { id: 5, band: 1, title: '손잡이 선풍기', category: '기어', source: 'hand_crank', chain: [{ slot: 'a' }], load: 'fan', look: 'desk', need: { speedMin: null },
      story: '정전된 교실에서 손잡이로 선풍기를 돌려요. 날개가 손잡이와 같은 시계 방향으로 돌아야 바람이 앞으로 와요.', goal: '기어를 이용해 선풍기를 손잡이와 같은 방향으로 돌리세요.',
      tray: ['idler_train', 'spur_pair', 'belt_cross'], solution: { a: 'idler_train' },
      hint: '맞물린 기어는 서로 반대로 돌아요. 방향이 몇 번 바뀌어야 처음과 같아질까요?',
      explain: '맞물린 두 기어는 항상 반대 방향으로 돌아요. 가운데에 중간 기어를 하나 더 넣으면 방향이 두 번 바뀌어 처음과 같아져요. 중간 기어는 방향만 바꾸고 처음과 끝 기어의 빠르기 비에는 영향을 주지 않아요.', movementNo: 24, baseScore: 100 },
    { id: 6, band: 1, title: '힘 2배 크레인', category: '도르래', source: 'hand_pull', chain: [{ slot: 'a' }], load: 'crane_hook', need: { forceMin: 2, dir: null },
      story: '상자가 혼자 당겨서는 꿈쩍도 하지 않아요. 힘이 2배는 되어야 해요.', goal: '당기는 힘을 2배로 키워 상자를 들어 올리세요.',
      tray: ['movable_pulley', 'fixed_pulley', 'winch_drum'], solution: { a: 'movable_pulley' },
      hint: '짐의 무게를 줄 두 가닥이 나누어 들게 하면 어떨까요?',
      explain: '움직도르래는 바퀴가 짐과 함께 움직여요. 짐을 줄 두 가닥이 나누어 받치므로 절반의 힘으로 들 수 있어요(힘 2배). 대신 줄을 2만큼 당겨야 짐이 1만큼 올라가서, 하는 일의 양은 줄지 않아요.', movementNo: 13, baseScore: 100 },
    { id: 7, band: 1, title: '눕혀 돌리는 숫돌', category: '기어', source: 'hand_crank', chain: [{ slot: 'a' }], load: 'grindstone', need: { axis: 'v', speedMin: 1 },
      story: '손잡이의 축은 옆으로 누워 있는데, 이 숫돌은 축이 세로로 서 있어요.', goal: '손잡이의 빠르기를 지키면서 세로로 선 숫돌 축을 돌리세요.',
      tray: ['bevel', 'spur_pair', 'worm'], solution: { a: 'bevel' },
      hint: '축을 90° 꺾으면서도 느려지지 않는 기어를 찾아보세요.',
      explain: '베벨기어는 원뿔 모양의 기어 두 개가 직각으로 맞물려 회전축을 90° 꺾어 줘요. 두 기어의 잇수가 같으면 빠르기는 변하지 않아요. 웜기어도 축을 꺾지만 아주 느려져요.', movementNo: 25, baseScore: 100 },
    { id: 8, band: 1, title: '천천히 가는 컨베이어', category: '기어', source: 'motor', chain: [{ slot: 'a' }], load: 'conveyor', need: { dir: null },
      story: '모터를 그대로 이으면 상자가 휙 날아가요! 모터는 빠르지만 힘이 약해요.', goal: '컨베이어를 천천히, 힘 있게 움직이세요.',
      tray: ['gear_reduce', 'gear_increase', 'spur_pair'], solution: { a: 'gear_reduce' },
      hint: '작은 기어와 큰 기어 중 어느 쪽이 어느 쪽을 돌려야 느려질까요?',
      explain: '작은 기어가 4배 큰 기어를 돌리면, 작은 기어가 네 바퀴 돌 때 큰 기어는 한 바퀴만 돌아요. 빠르기가 4분의 1이 되는 대신 돌리는 힘(토크)은 4배가 돼요. 이것을 감속 기어라고 해요.', movementNo: 24, baseScore: 100 },
    { id: 9, band: 1, title: '씽씽 선풍기', category: '기어', source: 'hand_crank', chain: [{ slot: 'a' }], load: 'fan', look: 'desk', need: { dir: null },
      story: '손으로는 천천히밖에 못 돌리는데, 선풍기 날개는 빨리 돌아야 시원해요.', goal: '손잡이보다 4배 빠르게 날개를 돌리세요.',
      tray: ['gear_increase', 'gear_reduce', 'idler_train'], solution: { a: 'gear_increase' },
      hint: '한 바퀴를 돌릴 때 상대편이 여러 바퀴 돌게 하려면 두 기어의 크기가 어떠해야 할까요?',
      explain: '큰 기어가 4분의 1 크기의 작은 기어를 돌리면, 큰 기어가 한 바퀴 돌 때 작은 기어는 네 바퀴 돌아요. 빨라지는 만큼 돌리는 힘은 4분의 1로 약해지고, 맞물렸으므로 방향은 반대가 돼요.', movementNo: 24, baseScore: 100 },
    { id: 10, band: 1, title: '풍차 맷돌', category: '벨트', source: 'windmill', sourceSignal: { force: 4 }, chain: [{ slot: 'a' }], load: 'mill_stone', need: { axis: 'h', traits: ['noSlip'] },
      story: '바람이 세게 불어 풍차가 힘차게 돌아요. 맷돌이 무거워서, 힘을 전하다가 미끄러지면 안 돼요.', goal: '미끄러지지 않게 풍차의 힘을 멀리 있는 맷돌에 전하세요.',
      tray: ['chain_drive', 'friction_wheel', 'belt_open'], solution: { a: 'chain_drive' },
      hint: '표면이 비벼져 힘을 전하는 것과, 이가 고리에 걸려 전하는 것 중 어느 쪽이 안 미끄러질까요?',
      explain: '마찰 바퀴와 벨트는 표면의 마찰로 힘을 전해서, 힘이 크면 미끄러질 수 있어요. 체인은 고리가 스프로킷의 이에 하나씩 걸리므로 미끄러지지 않아요. 두 바퀴는 같은 방향으로 돌고, 자전거에도 이 방법을 써요.', movementNo: 254, baseScore: 100 },
    { id: 11, band: 1, title: '미닫이 교문 열기', category: '기어', source: 'hand_crank', chain: [{ slot: 'a' }], load: 'sliding_gate',
      story: '무거운 교문을 손잡이만 돌려 스르륵 열고 싶어요.', goal: '손잡이를 돌려서 교문을 옆으로 밀어 여세요.',
      tray: ['rack_pinion', 'crank_slider', 'belt_open'], solution: { a: 'rack_pinion' },
      hint: '둥근 기어를 쭉 펴서 막대 모양으로 만들면 어떻게 움직일까요?',
      explain: '랙은 기어를 곧게 편 톱니 막대이고, 피니언은 그와 맞물리는 작은 기어예요. 피니언이 돌면 랙이 한 방향으로 곧게 밀려나 회전 운동이 직선 운동으로 바뀌어요. 크랭크와 달리 되돌아오지 않고 계속 한쪽으로 가요.', movementNo: 113, baseScore: 100 },
    { id: 12, band: 1, title: '손잡이 통나무 톱', category: '크랭크', source: 'hand_crank', chain: [{ slot: 'a' }], load: 'saw', need: { forceMin: null },
      story: '손잡이는 빙글빙글 돌기만 하는데, 톱날은 앞뒤로 움직여야 나무가 잘려요.', goal: '손잡이의 회전으로 톱날을 앞뒤로 왕복시키세요.',
      tray: ['crank_slider', 'rack_pinion', 'gear_increase'], solution: { a: 'crank_slider' },
      hint: '원판의 가장자리에 핀을 달고 막대를 이으면, 핀이 도는 동안 막대 끝은 어떻게 움직일까요?',
      explain: '크랭크는 축에서 비켜난 핀이고, 연결봉은 그 핀과 톱을 잇는 막대예요. 핀이 한 바퀴 도는 동안 톱날은 한 번 나갔다가 돌아와요. 이렇게 회전 운동이 왕복 운동으로 바뀌어요.', movementNo: 92, baseScore: 100 },
    { id: 13, band: 1, title: '손잡이 우물', category: '도르래', source: 'hand_crank', chain: [{ slot: 'a' }], load: 'bucket_well',
      story: '줄을 손으로 당기기는 힘들어요. 손잡이를 돌려서 두레박을 끌어 올리고 싶어요.', goal: '손잡이를 돌려 두레박을 끌어 올리세요.',
      tray: ['winch_drum', 'crank_slider', 'fixed_pulley'], solution: { a: 'winch_drum' },
      hint: '실패에 실을 감듯이, 돌면서 줄을 계속 감아 주는 것이 필요해요.',
      explain: '드럼이 돌면 밧줄이 둘레에 감기면서 짧아져 두레박이 계속 올라와요. 회전 운동이 줄을 당기는 직선 운동으로 바뀌는 거예요. 우물이나 기중기의 윈치가 이렇게 일해요.', movementNo: 134, baseScore: 100 },
    { id: 14, band: 1, title: '지렛대 크레인', category: '공구', source: 'hand_pull', chain: [{ slot: 'a' }], load: 'crane_hook', need: { forceMin: 3 },
      story: '무거운 상자를 올리려면 당기는 힘이 3배는 되어야 해요. 게다가 상자는 위로 올라가야 해요.', goal: '힘을 3배로 키우고 방향을 바꿔 상자를 들어 올리세요.',
      tray: ['lever', 'fixed_pulley', 'movable_pulley'], solution: { a: 'lever' },
      hint: '시소에서 가벼운 친구가 무거운 친구를 올리려면 어디에 앉아야 할까요?',
      explain: '지레는 받침점에서 먼 곳에 힘을 주고 가까운 곳에 짐을 걸어요. 거리의 비가 3대 1이면 힘은 3배가 되고 짐이 움직이는 거리는 3분의 1이 돼요. 받침점이 가운데에 있어 미는 방향과 짐의 방향은 반대예요.', movementNo: 457, baseScore: 100 },
    { id: 15, band: 1, title: '꽉 잡는 바이스', category: '나사', source: 'hand_crank', chain: [{ slot: 'a' }], load: 'vise',
      story: '나무토막을 다듬으려면 바이스가 아주 세게 물고 있어야 해요. 손을 놓아도 풀리면 안 돼요.', goal: '손잡이를 돌려 바이스를 세게 조이고, 풀리지 않게 하세요.',
      tray: ['screw_nut', 'rack_pinion', 'worm'], solution: { a: 'screw_nut' },
      hint: '한 바퀴를 돌려도 아주 조금만 나아가는 것은 힘이 아주 세요. 병뚜껑을 떠올려 보세요.',
      explain: '나사는 비탈면을 둥글게 감은 것이에요. 한 바퀴 돌려도 나사산 한 칸만 나아가므로 그만큼 힘이 아주 커져요. 또 나사면의 마찰 때문에 짐이 밀어도 저절로 거꾸로 돌지 않아요.', movementNo: 102, baseScore: 100 },
    { id: 16, band: 1, title: '쿵 찍는 도장 망치', category: '캠', source: 'motor', chain: [{ part: 'gear_reduce' }, { slot: 'a' }], load: 'stamp_hammer', need: { traits: ['drop'] },
      story: '도장을 또렷하게 찍으려면 망치를 천천히 들어 올렸다가 한순간에 뚝 떨어뜨려야 해요.', goal: '망치가 천천히 올라갔다가 뚝 떨어지게 하세요.',
      tray: ['cam_snail', 'crank_slider', 'cam_heart'], solution: { a: 'cam_snail' },
      hint: '돌면서 막대를 밀어 올리는 판의 모양을 생각해 보세요. 어느 곳에 절벽이 있어야 할까요?',
      explain: '감속 기어가 모터를 천천히, 힘 있게 만들어요. 낙하 캠은 반지름이 서서히 커지다가 갑자기 작아지는 달팽이 모양이에요. 막대가 천천히 밀려 올라가다가 절벽에 이르면 자기 무게로 뚝 떨어져 쾅 찍어요.', movementNo: 85, baseScore: 100 },
    { id: 17, band: 1, title: '안 내려가는 크레인', category: '래칫', source: 'hand_crank', chain: [{ slot: 'a' }, { part: 'winch_drum' }], load: 'crane_hook', need: { forceMin: 1, traits: ['held'] },
      story: '가벼운 상자를 감아 올리다가 잠깐 손을 놓았더니 주르륵 떨어졌어요.', goal: '손을 놓아도 상자가 내려가지 않게 감아 올리세요.',
      tray: ['ratchet', 'idler_train', 'clutch'], solution: { a: 'ratchet' },
      hint: '한쪽으로는 스르륵 돌고, 반대쪽으로 돌려고 하면 턱 걸리는 장치가 필요해요.',
      explain: '래칫은 한쪽으로 기운 톱니바퀴이고, 폴은 그 톱니에 걸치는 걸쇠예요. 감는 방향으로는 폴이 톱니를 타고 넘지만, 거꾸로 돌려고 하면 걸려서 멈춰요. 그 뒤의 드럼이 줄을 감아 상자를 올리고, 손을 놓아도 그대로 매달려 있어요.', movementNo: 225, baseScore: 100 },
    { id: 18, band: 1, title: '발로 돌리는 숫돌', category: '크랭크', source: 'foot_treadle', chain: [{ slot: 'a' }], load: 'grindstone',
      story: '두 손으로 칼을 잡아야 해서 숫돌은 발로 돌려야 해요. 발판은 까딱까딱 왕복만 해요.', goal: '발판의 왕복 운동으로 숫돌을 빙글빙글 돌리세요.',
      tray: ['crank_flywheel', 'crank_slider', 'lever'], solution: { a: 'crank_flywheel' },
      hint: '지금 필요한 것은 왕복을 받아서 회전을 내보내는 장치예요. 멈칫하는 순간을 넘길 무거운 것도 있으면 좋아요.',
      explain: '왕복하는 막대가 크랭크를 밀고 당기면 바퀴가 돌아요. 막대와 크랭크가 일직선이 되는 사점에서는 돌리는 힘이 0이 되지만, 무거운 플라이휠이 계속 돌려는 성질(관성)로 그 순간을 넘겨 줘요.', movementNo: 145, baseScore: 100 },
    { id: 19, band: 1, title: '돌려서 물 올리기', category: '펌프', source: 'hand_crank', chain: [{ slot: 'a' }], load: 'water_tank', look: 'low',
      story: '논의 물을 퍼 올려 물탱크를 채워야 해요. 손잡이는 천천히밖에 못 돌려요.', goal: '손잡이를 돌려 물을 위로 올리고, 흘러내리지 않게 하세요.',
      tray: ['archimedes_screw', 'centrifugal_pump', 'piston_pump'], solution: { a: 'archimedes_screw' },
      hint: '천천히 돌려도 물을 조금씩 담아서 위로 나르는 모양을 떠올려 보세요.',
      explain: '아르키메데스 나사는 비스듬한 통 속에 나선 모양의 날개가 있어요. 돌리면 날개 사이에 고인 물이 한 칸씩 위로 옮겨져서 천천히 돌려도 올라가요. 원심 펌프는 아주 빠르게 돌아야 일하고, 피스톤 펌프는 왕복 운동이 필요해요.', movementNo: 443, baseScore: 100 },
    { id: 20, band: 1, title: '증기 기적 울리기', category: '증기', source: 'fire', chain: [{ slot: 'a' }], load: 'whistle',
      story: '기차가 출발해요! 아궁이에 불은 피웠는데 기적은 증기가 있어야 울려요.', goal: '불의 열로 증기를 만들어 기적을 울리세요.',
      tray: ['boiler', 'steam_cylinder', 'safety_valve'], solution: { a: 'boiler' },
      hint: '주전자의 물이 끓을 때 삐익 소리가 나는 까닭을 생각해 보세요. 불과 물을 만나게 할 통이 필요해요.',
      explain: '보일러는 불의 열로 통 속의 물을 끓여요. 물이 수증기가 되면 부피가 크게 늘어나려 하므로 갇힌 증기의 압력이 높아져요. 그 증기가 좁은 틈으로 뿜어 나오며 기적을 울려요.', movementNo: 474, movementRef: '507 기계 운동 #474 헤론의 증기 공', baseScore: 100 }
  );
})(window.G507);
;
/* ── js/levels/band2.js ── */
/* 기계공방 507 — 2단계 기초 (21~40). 설계: docs/game507/levels-plan.md */
(function (G507) {
  'use strict';
  G507.levels.push(
    { id: 21, band: 2, title: '아주 천천히 도는 진열대', category: '기어', source: 'motor', chain: [{ slot: 'a' }], load: 'turntable', look: 'pottery', need: { speedMax: 0.5 },
      story: '박물관 진열대의 도자기는 아주아주 천천히 돌아야 해요. 그런데 가진 건 빠른 모터뿐이에요.', goal: '세로로 선 진열대 축을 모터보다 16배 느리게 돌리세요.',
      tray: ['bevel', 'worm', 'gear_reduce', 'planetary'], solution: { a: 'worm' },
      hint: '축의 방향을 90° 꺾는 것과 아주 크게 감속하는 것을 한 번에 해야 해요.',
      explain: '웜은 나사 모양의 축이고, 웜이 한 바퀴 돌 때 웜기어는 톱니 한 칸(나사산이 한 줄일 때)만 넘어갑니다. 그래서 톱니가 16개면 속도는 16분의 1, 돌리는 힘(토크)은 이론상 16배가 돼요. 두 축은 서로 직각이라 누운 모터 축이 선 진열대 축으로 바뀝니다.', movementNo: 31, baseScore: 150 },

    { id: 22, band: 2, title: '피아노 끌어 올리기', category: '도르래', source: 'hand_pull', chain: [{ slot: 'a' }], load: 'crane_hook', look: 'piano',
      story: '2층 창문으로 피아노를 올려야 하는데, 혼자 당기는 힘으로는 어림도 없어요.', goal: '줄을 당기는 힘의 4배로 짐을 위로 들어 올리세요.',
      tray: ['fixed_pulley', 'movable_pulley', 'block_tackle', 'lever'], solution: { a: 'block_tackle' },
      hint: '짐의 무게를 여러 가닥의 줄이 나누어 들면 한 가닥이 받는 힘은 어떻게 될까요?',
      explain: '복활차는 고정 도르래와 움직도르래를 여러 개 엮은 장치예요. 짐을 네 가닥의 줄이 나누어 들면 당기는 힘은 4분의 1이면 됩니다. 대신 줄을 4배 길게 당겨야 해서, 한 일의 양은 줄어들지 않아요.', movementNo: 14, baseScore: 150 },

    { id: 23, band: 2, title: '목공 선반의 알맞은 속도', category: '벨트', source: 'motor', chain: [{ slot: 'a' }], load: 'lathe', need: { dir: 1, speedMin: 4, speedMax: 4 },
      story: '모터 속도 그대로 나무를 깎았더니 나무가 타 버렸어요.', goal: '선반을 모터와 같은 방향으로, 정확히 절반 빠르기로 돌리세요.',
      tray: ['belt_open', 'step_pulley', 'planetary', 'gear_reduce'], solution: { a: 'step_pulley' },
      hint: '벨트로 이어진 두 바퀴의 지름이 다르면 빠르기가 어떻게 달라질까요?',
      explain: '벨트가 지나가는 길이는 두 바퀴에서 같아요. 그래서 지름이 2배인 바퀴는 절반만 돌고, 돌리는 힘은 2배가 됩니다. 계단 풀리는 여러 지름의 바퀴를 겹쳐 두어 벨트를 옮겨 걸면 속도를 바꿀 수 있고, 벨트를 곧게 걸었으므로 방향은 그대로예요.', movementNo: 8, baseScore: 150 },

    { id: 24, band: 2, title: '케이크 장식 돌림판', category: '기어', source: 'motor', chain: [{ slot: 'a' }, { part: 'bevel' }], load: 'turntable', look: 'cake', need: { dir: 1, speedMin: 4, speedMax: 4 },
      story: '크림을 예쁘게 바르려면 돌림판이 너무 빨라도, 너무 느려도 안 돼요.', goal: '돌림판을 모터와 같은 방향(시계 방향)으로, 절반 빠르기로 돌리세요.',
      tray: ['spur_pair', 'internal_gear', 'planetary', 'idler_train'], solution: { a: 'internal_gear' },
      hint: '작은 기어가 큰 고리의 안쪽 톱니에 맞물리면 두 기어는 같은 쪽으로 돌까요, 반대쪽으로 돌까요?',
      explain: '내접 기어는 톱니가 안쪽에 난 큰 고리 속에서 작은 기어가 맞물립니다. 바깥끼리 맞물리는 기어와 달리 두 기어가 같은 방향으로 돌아요. 고리의 톱니가 2배이므로 빠르기는 절반, 힘은 2배가 되고, 뒤의 베벨기어가 축을 세로로 꺾어 줍니다.', movementNo: 34, baseScore: 150 },

    { id: 25, band: 2, title: '힘센 탁상 드릴', category: '기어', source: 'motor', chain: [{ part: 'gear_reduce' }, { slot: 'a' }, { part: 'bevel' }], load: 'drill', look: 'steel', need: { dir: -1, speedMin: 0.5, speedMax: 0.5, forceMin: 16 },
      story: '감속 기어를 하나 달았지만, 두꺼운 쇠판을 뚫기에는 아직 힘이 모자라요.', goal: '첫 감속 기어가 만든 회전 방향(시계 반대 방향)을 지키면서, 4배 더 느리고 4배 더 세게 만드세요.',
      tray: ['internal_gear', 'gear_reduce', 'planetary', 'step_pulley'], solution: { a: 'planetary' },
      hint: '들어가는 축과 나오는 축이 한 줄에 있고, 여러 개의 작은 기어가 힘을 나눠 받는 장치를 떠올려 보세요.',
      explain: '먼저 감속 기어가 속도를 4분의 1로 줄이고 방향을 뒤집습니다. 유성 기어는 고리 기어를 고정하고 가운데 태양 기어를 돌리면, 유성 기어들을 잡은 팔이 같은 방향으로 4배 느리게 돌아요. 감속비는 곱해지므로 모두 16배 느리고 16배 센 회전이 되고, 베벨기어가 이를 세로 드릴 축에 전합니다.', movementNo: 505, baseScore: 150 },

    { id: 26, band: 2, title: '꺾인 축의 환풍기', category: '공구', source: 'motor', sourceTraits: ['bent'], chain: [{ slot: 'a' }], load: 'fan', look: 'vent',
      story: '모터를 달 자리가 비좁아서 모터 축과 환풍기 축이 비스듬히 어긋났어요.', goal: '비스듬히 꺾인 두 축을 이어 환풍기를 시계 방향으로 빠르게 돌리세요.',
      tray: ['belt_open', 'universal_joint', 'idler_train', 'bevel'], solution: { a: 'universal_joint' },
      hint: '두 축 사이가 꺾여 있어도 돌면서 각도를 따라 움직일 수 있는 관절이 필요해요.',
      explain: '유니버설 조인트는 두 축 끝의 갈래를 십자 모양의 핀으로 이은 관절이에요. 핀이 두 방향으로 꺾일 수 있어서 축이 비스듬해도 회전이 전달됩니다. 하나만 쓰면 나가는 속도가 조금씩 빨라졌다 느려졌다 하므로, 자동차의 구동축처럼 두 개를 짝지어 쓰기도 해요.', movementNo: 50, baseScore: 150 },

    { id: 27, band: 2, title: '잠깐 멈추는 컨베이어', category: '공구', source: 'motor', chain: [{ slot: 'a' }, { part: 'planetary' }], load: 'conveyor', need: { traits: ['switchable'] },
      story: '상자에 이름표를 붙일 때마다 벨트를 멈춰야 하는데, 모터를 자꾸 껐다 켜면 금방 고장 나요.', goal: '모터는 계속 돌린 채, 컨베이어만 언제든 잇고 끊을 수 있게 하세요.',
      tray: ['belt_open', 'clutch', 'ratchet', 'friction_wheel'], solution: { a: 'clutch' },
      hint: '두 원판을 꾹 붙이면 함께 돌고, 떼면 한쪽만 도는 장치를 생각해 보세요.',
      explain: '클러치는 마주 보는 두 원판을 붙이거나 떼는 장치예요. 붙이면 마찰력으로 함께 돌아 힘이 전달되고, 떼면 모터만 헛돌고 기계는 멈춥니다. 뒤에 있는 유성 기어가 속도를 4분의 1로 줄여 상자를 알맞은 빠르기로 옮겨요.', movementNo: 47, baseScore: 150 },

    { id: 28, band: 2, title: '한 칸씩 도는 초콜릿 작업대', category: '기어', source: 'motor', chain: [{ part: 'gear_reduce' }, { slot: 'a' }, { part: 'bevel' }], load: 'turntable', look: 'choco', need: { kind: 'interm' },
      story: '초콜릿을 틀에 붓는 동안에는 작업대가 멈춰 있어야 해요.', goal: '작업대가 돌다가 멈추고, 다시 돌다가 멈추기를 되풀이하게 하세요.',
      tray: ['clutch', 'intermittent_gear', 'ratchet', 'step_pulley'], solution: { a: 'intermittent_gear' },
      hint: '톱니가 아주 조금만 있는 기어가 돌면, 맞물리지 않는 동안에는 어떤 일이 생길까요?',
      explain: '감속 기어로 먼저 느리게 만든 회전이 한 톱니 간헐 기어로 들어갑니다. 톱니가 닿는 동안에만 상대 기어가 한 칸 돌고, 나머지 시간에는 둥근 테두리가 상대를 붙잡아 멈춰 있어요. 이 끊어졌다 이어지는 회전을 베벨기어가 세로 작업대에 전합니다.', movementNo: 68, baseScore: 150 },

    { id: 29, band: 2, title: '부드럽게 켜는 실톱', category: '크랭크', source: 'motor', chain: [{ part: 'gear_reduce' }, { slot: 'a' }], load: 'saw', look: 'board', need: { traits: ['smooth'] },
      story: '얇은 나무판은 톱날이 조금만 덜컥거려도 갈라져 버려요.', goal: '톱날을 덜컥거림 없이 고르고 부드럽게 앞뒤로 움직이세요.',
      tray: ['crank_slider', 'scotch_yoke', 'quick_return', 'rack_pinion'], solution: { a: 'scotch_yoke' },
      hint: '연결봉 대신, 긴 홈 안에서 핀이 미끄러지며 막대를 밀어 주는 방법이 있어요.',
      explain: '홈 요크 크랭크는 돌아가는 핀이 막대의 긴 홈 안에서 위아래로 미끄러지며 막대를 좌우로 밀어요. 연결봉이 없어서 막대의 위치가 매끄러운 사인 곡선을 그리고, 가는 쪽과 오는 쪽의 움직임이 똑같습니다. 앞의 감속 기어는 톱이 힘 있게 움직이도록 해 줘요.', movementNo: 93, baseScore: 150 },

    { id: 30, band: 2, title: '쇠를 깎는 형삭기', category: '크랭크', source: 'motor', chain: [{ part: 'gear_reduce' }, { slot: 'a' }], load: 'shaper',
      story: '형삭기는 앞으로 갈 때만 쇠를 깎고, 돌아올 때는 아무 일도 하지 않아요.', goal: '깎을 때는 천천히, 돌아올 때는 빠르게 왕복하게 하세요.',
      tray: ['crank_slider', 'cam_heart', 'quick_return', 'scotch_yoke'], solution: { a: 'quick_return' },
      hint: '크랭크는 똑같이 도는데, 갈 때 쓰는 회전각과 올 때 쓰는 회전각이 다르면 어떻게 될까요?',
      explain: '급속 귀환 기구에서는 일정하게 도는 크랭크 핀이 흔들리는 홈 막대를 움직입니다. 깎는 행정에는 크랭크의 큰 각도가, 돌아오는 행정에는 작은 각도가 쓰여 돌아올 때가 더 빨라요. 일을 하지 않는 시간이 줄어 작업이 빨라집니다.', movementNo: 100, baseScore: 150 },

    { id: 31, band: 2, title: '모래 거르는 체', category: '캠', source: 'motor', chain: [{ slot: 'a' }], load: 'sieve',
      story: '고운 모래만 걸러 내려면 체를 잘게, 빠르게 흔들어야 해요.', goal: '체를 좁은 폭으로 빠르게 떨리게 하세요.',
      tray: ['crank_slider', 'scotch_yoke', 'eccentric', 'cam_heart'], solution: { a: 'eccentric' },
      hint: '원판의 중심에서 아주 조금 벗어난 곳에 축을 꽂으면 원판은 어떻게 움직일까요?',
      explain: '편심은 중심을 살짝 비켜 축에 끼운 원판이에요. 원판이 돌면 중심이 작은 원을 그려, 감싸고 있는 막대가 짧게 왕복합니다. 왕복 폭은 축과 원판 중심 사이 거리의 2배라서, 잘고 빠른 떨림을 만들기에 알맞아요.', movementNo: 89, baseScore: 150 },

    { id: 32, band: 2, title: '고르게 실을 나르는 베틀', category: '캠', source: 'motor', chain: [{ part: 'gear_reduce' }, { slot: 'a' }], load: 'loom',
      story: '베틀의 실 안내대가 빨라졌다 느려졌다 하면 천의 무늬가 울퉁불퉁해져요.', goal: '실 안내대가 같은 빠르기로 왕복하게 하세요.',
      tray: ['crank_slider', 'cam_snail', 'cam_heart', 'scotch_yoke'], solution: { a: 'cam_heart' },
      hint: '캠의 테두리 모양이 막대의 빠르기를 정해요. 같은 각도를 돌 때마다 같은 거리를 밀어 주는 모양을 찾아보세요.',
      explain: '하트 캠은 테두리까지의 거리가 회전한 각도에 비례해 늘었다가 줄어드는 모양이에요. 그래서 캠이 일정하게 돌면 막대도 일정한 빠르기로 갔다가 돌아옵니다. 크랭크는 양 끝에서 느려지고 가운데에서 빨라지는 점이 달라요.', movementNo: 96, baseScore: 150 },

    { id: 33, band: 2, title: '줄로 울리는 대문 종', category: '공구', source: 'hand_pull', chain: [{ slot: 'a' }], load: 'bell',
      story: '대문 밖에서 줄을 옆으로 당기면, 지붕 아래 매달린 종은 위아래로 흔들려야 울려요.', goal: '옆으로 당기는 움직임을 위아래 움직임으로 꺾어 종을 울리세요.',
      tray: ['fixed_pulley', 'lever', 'bell_crank', 'movable_pulley'], solution: { a: 'bell_crank' },
      hint: '가운데를 핀으로 고정한 ㄱ자 모양 막대의 한쪽 끝을 당기면, 다른 끝은 어느 쪽으로 움직일까요?',
      explain: '벨 크랭크는 꺾인 곳을 축으로 도는 ㄱ자 모양의 지레예요. 한 팔을 좌우로 당기면 다른 팔은 위아래로 움직여 힘의 방향이 90° 바뀝니다. 옛날 집의 줄 초인종에 실제로 쓰여서 이런 이름이 붙었어요.', movementNo: 126, baseScore: 150 },

    { id: 34, band: 2, title: '가죽에 구멍 뚫기', category: '공구', source: 'hand_pull', chain: [{ slot: 'a' }], load: 'punch', look: 'leather', need: { forceMin: 10 },
      story: '두꺼운 가죽 허리띠에 구멍을 뚫으려면 손 힘의 10배가 필요해요.', goal: '당기는 힘을 10배로 키워 펀치를 누르세요.',
      tray: ['lever', 'block_tackle', 'toggle_joint', 'movable_pulley'], solution: { a: 'toggle_joint' },
      hint: '무릎처럼 꺾인 두 막대가 거의 일직선으로 펴지는 순간을 떠올려 보세요.',
      explain: '토글 조인트는 무릎처럼 이어진 두 막대의 가운데를 밀어 곧게 펴는 장치예요. 거의 일직선이 될수록 가운데가 많이 움직여도 끝은 아주 조금 움직이고, 그만큼 끝에 걸리는 힘이 크게 늘어납니다. 펀치나 압착기처럼 마지막 순간에 큰 힘이 필요한 곳에 써요.', movementNo: 140, baseScore: 150 },

    { id: 35, band: 2, title: '발판 물 펌프', category: '펌프', source: 'foot_treadle', chain: [{ slot: 'a' }, { part: 'check_valve' }], load: 'water_tank', look: 'roof',
      story: '옥상 물탱크가 비었는데 전기가 없어요. 발판은 앞뒤로 까딱거릴 뿐이에요.', goal: '발판의 왕복 운동으로 물을 위쪽 탱크에 밀어 올리세요.',
      tray: ['archimedes_screw', 'piston_pump', 'crank_flywheel', 'hydraulic_press'], solution: { a: 'piston_pump' },
      hint: '왕복 운동을 그대로 받아 통 속의 물을 밀어내는 장치가 필요해요.',
      explain: '피스톤 펌프는 원통 속 피스톤이 왕복하며 부피를 바꿉니다. 피스톤이 물러날 때 물을 빨아들이고 밀고 들어갈 때 내보내요. 뒤의 체크 밸브는 물이 한 방향으로만 지나가게 해서, 올라간 물이 되돌아오지 않게 합니다.', movementNo: 450, baseScore: 150 },

    { id: 36, band: 2, title: '되돌아오는 물 막기', category: '펌프', source: 'foot_treadle', chain: [{ part: 'piston_pump' }, { slot: 'a' }], load: 'water_tank',
      story: '펌프를 밟으면 물이 올라가다가, 발을 되돌리면 도로 주르륵 내려와요.', goal: '올라간 물이 되돌아오지 않게 해서 탱크를 채우세요.',
      tray: ['safety_valve', 'check_valve', 'slide_valve', 'ratchet'], solution: { a: 'check_valve' },
      hint: '물이 가는 길에, 앞으로 밀면 열리고 거꾸로 밀면 닫히는 문이 있으면 좋겠어요.',
      explain: '체크 밸브는 한쪽에서 밀면 덮개가 열리고, 반대쪽에서 밀면 덮개가 닫히는 밸브예요. 피스톤이 밀 때는 물이 지나가고, 물러날 때는 닫혀 올라간 물을 붙잡아 둡니다. 우리 심장의 판막도 같은 원리로 피를 한 방향으로 보내요.', movementNo: 448, baseScore: 150 },

    { id: 37, band: 2, title: '광장 분수 켜기', category: '펌프', source: 'motor', chain: [{ slot: 'a' }], load: 'fountain',
      story: '광장의 분수가 멈췄어요. 빠르게 도는 모터가 하나 있어요.', goal: '모터의 빠른 회전으로 물을 힘차게 뿜어 올리세요.',
      tray: ['piston_pump', 'centrifugal_pump', 'check_valve', 'gear_increase'], solution: { a: 'centrifugal_pump' },
      hint: '물통 속에서 날개바퀴를 빠르게 돌리면 물은 어느 쪽으로 밀려날까요?',
      explain: '원심 펌프는 날개바퀴를 빠르게 돌려 가운데로 들어온 물을 바깥쪽으로 내던집니다. 빨라진 물이 나선 모양의 통을 지나며 압력이 높아져 분수로 솟아요. 천천히 돌리면 압력이 크게 떨어져서 빠른 회전이 꼭 필요합니다.', movementNo: 497, baseScore: 150 },

    { id: 38, band: 2, title: '냇가의 물레방앗간', category: '복합', source: 'river', chain: [{ slot: 'a' }], load: 'mill_stone', need: { axis: 'h' },
      story: '곡식은 쌓였는데 맷돌을 돌릴 사람이 없어요. 옆에는 냇물이 흐르고 있어요.', goal: '흐르는 냇물의 힘으로 커다란 맷돌 바퀴의 축을 돌리세요.',
      tray: ['centrifugal_pump', 'water_wheel', 'archimedes_screw', 'crank_flywheel'], solution: { a: 'water_wheel' },
      hint: '펌프는 회전으로 물을 움직여요. 이번에는 거꾸로, 움직이는 물로 회전을 만들어야 해요.',
      explain: '물레방아는 흐르는 물이 날개를 밀어 바퀴를 돌립니다. 큰 바퀴라서 느리지만 돌리는 힘이 세요. 그 축에 이어진 커다란 맷돌 바퀴가 돌 통 안을 굴러가며 곡식을 갈아요. 옛 방앗간은 이렇게 전기 없이 물의 힘만으로 일했습니다.', movementNo: 430, baseScore: 150 },

    { id: 39, band: 2, title: '손으로 누르는 수압 프레스', category: '펌프', source: 'hand_pull', chain: [{ slot: 'a' }], load: 'press_plate', look: 'can', need: { forceMin: 20 },
      story: '빈 깡통 더미를 납작하게 누르려면 손 힘의 20배가 필요해요.', goal: '작은 힘을 20배로 키워 프레스를 누르세요.',
      tray: ['toggle_joint', 'block_tackle', 'hydraulic_press', 'lever'], solution: { a: 'hydraulic_press' },
      hint: '갇힌 액체는 누른 압력을 모든 곳에 똑같이 전해요. 좁은 통과 넓은 통을 이으면 어떻게 될까요?',
      explain: '파스칼의 원리에 따라, 갇힌 액체에 준 압력은 모든 곳에 똑같이 전달됩니다. 힘은 압력×넓이이므로 넓이가 20배인 큰 피스톤에는 20배의 힘이 생겨요. 대신 큰 피스톤은 작은 피스톤이 움직인 거리의 20분의 1만 움직입니다.', movementNo: 466, baseScore: 150 },

    { id: 40, band: 2, title: '쉬지 않는 증기 펀치', category: '증기', source: 'steam_supply', chain: [{ slot: 'a' }, { part: 'steam_cylinder' }], load: 'punch', need: { forceMin: 4 },
      story: '증기를 실린더에 바로 넣었더니 펀치가 한 번 쿵 하고는 멈춰 버렸어요.', goal: '펀치가 계속 왕복하며 구멍을 뚫게 하세요.',
      tray: ['safety_valve', 'slide_valve', 'check_valve', 'boiler'], solution: { a: 'slide_valve' },
      hint: '피스톤이 다시 돌아오려면 증기가 어느 쪽으로 들어가야 할까요?',
      explain: '미끄럼 밸브는 좌우로 미끄러지며 증기 구멍을 번갈아 열어 줍니다. 증기가 피스톤 왼쪽으로 들어가 밀고, 다음에는 오른쪽으로 들어가 되밀면서 반대쪽의 쓴 증기는 빠져나가요. 그래서 실린더의 피스톤이 쉬지 않고 왕복해 펀치를 움직입니다.', movementNo: 418, baseScore: 150 }
  );
})(window.G507);
;
/* ── js/levels/band3.js ── */
/* 기계공방 507 — 3단계 '응용' (레벨 41~60). 빈 칸 2개. 형식은 docs/game507/part-authoring.md */
(function (G507) {
  'use strict';
  G507.levels = G507.levels || [];
  G507.levels.push(
    { id: 41, band: 3, title: '발판 나무 선반', category: '크랭크', source: 'foot_treadle', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'lathe',
      story: '전기가 없던 시절의 목공방이에요. 발판만 밟아서 나무를 깎으려고 해요.', goal: '발판의 왕복 운동을 빠른 회전으로 바꿔 선반을 돌리세요.',
      tray: ['gear_reduce', 'crank_flywheel', 'belt_open', 'gear_increase', 'crank_slider'], solution: { a: 'crank_flywheel', b: 'gear_increase' },
      hint: '먼저 왕복을 회전으로 바꾸고, 그다음 빠르기를 올려 보세요. 큰 기어와 작은 기어 중 어느 쪽이 돌려야 할까요?',
      explain: '발판이 미는 막대를 크랭크가 받아 회전으로 바꾸고, 무거운 플라이휠의 관성이 힘이 0이 되는 사점을 넘겨 줍니다. 이어서 큰 기어가 작은 기어를 돌리면 4배 빨라져 나무를 깎을 수 있어요. 빨라진 만큼 돌리는 힘(토크)은 4분의 1로 줄어듭니다.', movementNo: 145, baseScore: 200 },

    { id: 42, band: 3, title: '전동 통나무 톱', category: '크랭크', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'saw',
      story: '모터는 아주 빠르지만 돌리는 힘이 약해서 통나무에 톱날이 박혀 버려요.', goal: '톱날을 천천히, 힘 있게 앞뒤로 움직여 통나무를 자르세요.',
      tray: ['crank_slider', 'gear_increase', 'rack_pinion', 'gear_reduce', 'idler_train'], solution: { a: 'gear_reduce', b: 'crank_slider' },
      hint: '속도를 내주면 힘을 얻어요. 힘을 키운 다음에 운동의 모양을 바꿔 보세요.',
      explain: '작은 기어가 큰 기어를 돌리면 회전이 4배 느려지는 대신 토크가 4배 커집니다. 그 회전을 크랭크가 받아 연결봉을 밀고 당기면 톱날이 앞뒤로 왕복해요. 랙과 피니언은 한쪽으로만 밀고 나가서 톱질을 할 수 없습니다.', movementNo: 92, baseScore: 200 },

    { id: 43, band: 3, title: '손 놓아도 안전한 기중기', category: '복합', source: 'hand_crank', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'crane_hook', need: { traits: ['held'] },
      story: '손 힘만으로 무거운 상자를 올려야 해요. 중간에 손을 놓아도 상자가 떨어지면 안 돼요.', goal: '힘을 크게 키워 상자를 들어 올리고, 손을 놓아도 그대로 매달려 있게 하세요.',
      tray: ['planetary', 'winch_drum', 'gear_reduce', 'worm', 'crank_slider'], solution: { a: 'worm', b: 'winch_drum' },
      hint: '돌려 주는 쪽에서만 움직이고, 짐 쪽에서는 거꾸로 돌릴 수 없는 기어가 있어요.',
      explain: '웜이 한 바퀴 돌 때 웜기어는 이 한 개만큼만 돌아서 16배 느려지고 힘은 16배 커집니다. 웜의 나사산은 경사가 완만해 웜기어가 거꾸로 웜을 돌리지 못하므로(자동 잠금) 손을 놓아도 짐이 버텨요. 그 회전을 드럼이 받아 밧줄을 감으면 상자가 올라갑니다.', movementNo: 31, baseScore: 200 },

    { id: 44, band: 3, title: '저절로 찧는 도장 망치', category: '캠', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'stamp_hammer', need: { traits: ['drop'] },
      story: '도장을 수백 번 찍어야 해요. 망치가 천천히 올라갔다가 뚝 떨어지면 좋겠어요.', goal: '모터로 망치를 알맞은 빠르기로 들어 올렸다가 뚝 떨어뜨리기를 되풀이하세요.',
      tray: ['crank_slider', 'gear_reduce', 'cam_heart', 'cam_snail', 'gear_increase'], solution: { a: 'gear_reduce', b: 'cam_snail' },
      hint: '먼저 속도를 늦추세요. 그다음에는 올라갈 때와 내려올 때의 모양이 전혀 다른 바퀴가 필요해요.',
      explain: '감속 기어가 모터의 회전을 4배 느리게 하고 힘을 키웁니다. 달팽이 모양의 낙하 캠은 반지름이 서서히 커지며 막대를 밀어 올리다가, 턱에 이르면 반지름이 갑자기 줄어 망치가 중력으로 뚝 떨어져요. 크랭크나 하트 캠은 올라갈 때와 내려올 때가 비슷해 내려치는 힘이 생기지 않습니다.', movementNo: 85, baseScore: 200 },

    { id: 45, band: 3, title: '밭에 물 대는 나사 펌프', category: '펌프', source: 'hand_crank', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'water_tank', look: 'low', need: { speedMin: 0.5 },
      story: '손잡이는 옆으로 누운 축에 달려 있어요. 축의 방향을 꺾어 비스듬한 물 올리개를 돌려야 해요.', goal: '손잡이 축을 90° 꺾어 전달하고, 물을 퍼 올려 탱크를 채우세요.',
      tray: ['worm', 'archimedes_screw', 'crank_slider', 'bevel', 'piston_pump'], solution: { a: 'bevel', b: 'archimedes_screw' },
      hint: '축의 방향만 바꾸고 빠르기는 그대로 두는 기어를 먼저 놓아 보세요. 물은 되돌아오면 안 돼요.',
      explain: '베벨기어는 원뿔 모양 기어 두 개가 직각으로 맞물려 빠르기는 그대로 두고 회전축만 90° 꺾어 줍니다. 아르키메데스 나사는 비스듬한 통 속의 나사를 돌려 나사 칸에 담긴 물을 한 칸씩 위로 옮겨요. 웜기어도 축을 꺾지만 16배나 느려져 물이 거의 올라가지 않습니다.', movementNo: 443, baseScore: 200 },

    { id: 46, band: 3, title: '대장간 손풀무', category: '크랭크', source: 'hand_crank', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'forge_fire',
      story: '대장간의 숯불이 약해졌어요. 손잡이를 돌려 바람을 불어 넣어야 해요.', goal: '손잡이의 회전으로 화로에 바람을 보내 불을 활활 피우세요.',
      tray: ['centrifugal_pump', 'bellows', 'winch_drum', 'crank_slider', 'gear_increase'], solution: { a: 'crank_slider', b: 'bellows' },
      hint: '바람 주머니는 벌렸다 눌렀다 해야 바람이 나와요. 돌리는 운동을 무엇으로 바꿔야 할까요?',
      explain: '크랭크와 연결봉이 손잡이의 회전을 앞뒤로 오가는 왕복 운동으로 바꿉니다. 풀무는 벌어질 때 밸브로 공기를 빨아들이고 눌릴 때 좁은 주둥이로 세게 내보내요. 불에 산소가 많이 들어가면 숯이 더 뜨겁게 탑니다.', movementNo: 453, baseScore: 200 },

    { id: 47, band: 3, title: '물레방아 제재소', category: '복합', source: 'river', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'saw',
      story: '강가에 제재소를 세웠어요. 흐르는 강물의 힘으로 통나무를 켜 보려고 해요.', goal: '강물의 흐름으로 톱날을 앞뒤로 움직여 통나무를 자르세요.',
      tray: ['winch_drum', 'crank_slider', 'rack_pinion', 'water_wheel', 'gear_increase'], solution: { a: 'water_wheel', b: 'crank_slider' },
      hint: '흐르는 물은 먼저 회전으로 바꿔야 해요. 톱질은 갔다가 돌아오는 운동이에요.',
      explain: '물레방아는 물의 무게와 흐름을 받아 느리지만 힘센 회전을 만듭니다. 바퀴 축의 크랭크가 연결봉을 밀고 당기면 회전이 왕복 운동으로 바뀌어 톱날이 통나무를 켜요. 옛날의 수력 제재소가 바로 이 원리였습니다.', movementNo: 430, baseScore: 200 },

    { id: 48, band: 3, title: '물레방아 쿵덕 방아', category: '캠', source: 'river', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'stamp_hammer', look: 'mortar', need: { traits: ['drop'] },
      story: '사람 대신 강물이 방아를 찧게 만들고 싶어요.', goal: '강물의 힘으로 방앗공이를 천천히 들어 올렸다가 뚝 떨어뜨리세요.',
      tray: ['crank_slider', 'cam_heart', 'water_wheel', 'piston_pump', 'cam_snail'], solution: { a: 'water_wheel', b: 'cam_snail' },
      hint: '물로 축을 돌린 다음, 그 축에 어떤 모양의 바퀴를 달면 "천천히 올리고 뚝 떨어뜨리기"가 될까요?',
      explain: '물레방아가 물의 흐름을 힘센 회전으로 바꿉니다. 그 축에 달린 낙하 캠은 서서히 방앗공이를 밀어 올리다가 턱에서 놓아 주고, 공이는 중력으로 떨어지며 곡식을 찧어요. 들어 올리는 동안 쌓은 위치 에너지가 내려칠 때 쓰이는 것입니다.', movementNo: 85, baseScore: 200 },

    { id: 49, band: 3, title: '천천히 열리는 자동문', category: '기어', source: 'motor', chain: [{ part: 'spur_pair' }, { slot: 'a' }, { slot: 'b' }], load: 'sliding_gate', need: { speedMin: 1, speedMax: 3 },
      story: '모터를 달아 교문을 자동문으로 만들려고 해요. 너무 빨리 열리면 사람이 다칠 수 있어요.', goal: '교문을 알맞은 빠르기로, 오른쪽으로 밀어 여세요. (맨 앞의 평기어는 이미 놓여 있어요.)',
      tray: ['gear_increase', 'rack_pinion', 'planetary', 'crank_slider', 'gear_reduce'], solution: { a: 'gear_reduce', b: 'rack_pinion' },
      hint: '맞물린 기어는 방향이 바뀌어요. 방향이 몇 번 바뀌는지 세면서, 속도를 줄이고 직선 운동으로 바꿔 보세요.',
      explain: '모터의 회전은 평기어에서 방향이 한 번, 감속 기어에서 다시 한 번 바뀌어 원래 방향이 되고 4배 느려집니다. 마지막으로 피니언이 톱니 막대인 랙을 밀어 회전을 직선 운동으로 바꿔요. 유성 기어는 방향을 바꾸지 않아서 여기에서는 문이 반대로 움직입니다.', movementNo: 113, baseScore: 200 },

    { id: 50, band: 3, title: '내려가지 않는 자동차 잭', category: '래칫', source: 'hand_crank', chain: [{ slot: 'a' }, { part: 'planetary' }, { slot: 'b' }], load: 'jack_car',
      story: '타이어를 갈려면 차를 들어 올려야 해요. 손을 놓았을 때 차가 내려앉으면 아주 위험해요.', goal: '손잡이를 돌려 차를 들어 올리고, 손을 놓아도 내려오지 않게 하세요.',
      tray: ['idler_train', 'rack_pinion', 'crank_slider', 'ratchet', 'gear_increase'], solution: { a: 'ratchet', b: 'rack_pinion' },
      hint: '한쪽으로는 돌지만 거꾸로는 걸려서 못 도는 장치가 필요해요. 그리고 차는 곧게 위로 올라가야 해요.',
      explain: '래칫의 폴(걸쇠)은 톱니를 한 방향으로는 넘어가고 반대 방향으로는 걸려서, 손을 놓아도 거꾸로 돌지 않게 합니다. 가운데의 유성 기어는 같은 방향으로 4배 느리고 4배 센 회전을 만들어요. 마지막에 랙과 피니언이 이 회전을 직선 운동으로 바꿔 차를 밀어 올립니다.', movementNo: 225, baseScore: 200 },

    { id: 51, band: 3, title: '멀리 있는 컨베이어', category: '벨트', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }, { part: 'spur_pair' }], load: 'conveyor',
      story: '모터는 창고 저쪽에 있고 컨베이어는 멀리 떨어져 있어요. 상자가 날아가지 않게 천천히 보내야 해요.', goal: '멀리까지 동력을 보내 컨베이어를 천천히, 힘 있게, 오른쪽으로 움직이세요. (끝의 평기어는 이미 놓여 있어요.)',
      tray: ['friction_wheel', 'belt_cross', 'belt_open', 'gear_increase', 'gear_reduce'], solution: { a: 'belt_open', b: 'gear_reduce' },
      hint: '먼 곳까지 이어 주는 부품과 느리게 만드는 부품이 필요해요. 끝에 있는 평기어가 방향을 한 번 뒤집는 것도 잊지 마세요.',
      explain: '열린 벨트는 멀리 떨어진 축에 같은 방향, 같은 빠르기로 회전을 전합니다. 감속 기어가 4배 느리고 4배 센 회전을 만들면서 방향을 뒤집고, 마지막 평기어가 방향을 다시 뒤집어 상자가 오른쪽으로 갑니다. 엇걸이 벨트를 쓰면 뒤집는 횟수가 하나 늘어 반대로 움직여요.', movementNo: 1, baseScore: 200 },

    { id: 52, band: 3, title: '산들바람 풍차 방앗간', category: '기어', source: 'windmill', sourceSignal: { speed: 0.5, force: 8 }, chain: [{ slot: 'a' }, { slot: 'b' }], load: 'mill_stone', need: { speedMin: 1.5 },
      story: '큰 풍차가 느리지만 힘차게 돌고 있어요. 맷돌은 바닥에 눕혀져 있어서 세로로 선 축으로 돌려야 해요.', goal: '풍차의 축을 세로로 꺾고, 더 빠르게 만들어 맷돌을 돌리세요.',
      tray: ['spur_pair', 'gear_increase', 'friction_wheel', 'bevel', 'gear_reduce'], solution: { a: 'bevel', b: 'gear_increase' },
      hint: '누운 축을 세우는 일과 빠르기를 올리는 일, 두 가지가 필요해요.',
      explain: '베벨기어가 풍차의 가로축 회전을 맷돌의 세로축으로 90° 꺾어 줍니다. 증속 기어는 큰 기어가 작은 기어를 돌려 4배 빠르게 만들고, 힘은 4분의 1이 되지만 큰 풍차의 힘이 충분해 맷돌이 돌아요. 실제 풍차 방앗간도 이렇게 직각 기어와 증속 기어를 함께 씁니다.', movementNo: 25, baseScore: 200 },

    { id: 53, band: 3, title: '풍차 물 펌프', category: '펌프', source: 'windmill', chain: [{ slot: 'a' }, { slot: 'b' }, { part: 'check_valve' }], load: 'water_tank',
      story: '낮은 땅의 물을 퍼 올려야 해요. 바람이 부는 동안 펌프가 알아서 일하게 해 봐요.', goal: '풍차의 회전으로 펌프를 움직여 물을 탱크에 올리세요.',
      tray: ['crank_flywheel', 'crank_slider', 'centrifugal_pump', 'piston_pump', 'winch_drum'], solution: { a: 'crank_slider', b: 'piston_pump' },
      hint: '피스톤은 왔다 갔다 해야 물을 밀어낼 수 있어요. 풍차는 빙글빙글 돌기만 하고요.',
      explain: '크랭크와 연결봉이 풍차의 회전을 왕복 운동으로 바꾸고, 피스톤 펌프가 그 왕복으로 물을 밀어냅니다. 미리 놓인 체크 밸브는 물이 앞으로 갈 때만 열려서, 피스톤이 되돌아올 때 물이 거꾸로 흐르지 않게 막아 줘요. 원심 펌프는 이 풍차의 느린 회전으로는 물을 밀어낼 수 없습니다.', movementNo: 450, baseScore: 200 },

    { id: 54, band: 3, title: '안전한 증기 기적', category: '증기', source: 'fire', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'whistle', need: { traits: ['safe'] },
      story: '점심시간을 알리는 증기 기적을 만들어요. 압력이 너무 높아지면 보일러가 터질 수 있어요.', goal: '불로 증기를 만들어 기적을 울리되, 압력이 넘치면 빠져나가게 하세요.',
      tray: ['slide_valve', 'safety_valve', 'steam_cylinder', 'boiler', 'bellows'], solution: { a: 'boiler', b: 'safety_valve' },
      hint: '먼저 열로 증기를 만들어야 해요. 그다음에는 압력이 지나치면 스스로 열리는 장치를 찾아보세요.',
      explain: '보일러는 불의 열로 물을 끓여 증기를 만듭니다. 갇힌 증기는 압력이 계속 높아지기 때문에, 안전 밸브가 정해진 압력을 넘으면 저절로 열려 남는 증기를 내보내요. 이 장치 덕분에 보일러가 폭발하지 않고 기적을 울릴 수 있습니다.', movementNo: 474, baseScore: 200 },

    { id: 55, band: 3, title: '대장간 증기 해머', category: '증기', source: 'steam_supply', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'stamp_hammer', look: 'forge',
      story: '증기 탱크에는 증기가 가득해요. 이 힘으로 망치가 계속 쿵쿵 내려치게 만들어 봐요.', goal: '증기의 힘으로 망치를 계속 오르내리게 하세요.',
      tray: ['steam_cylinder', 'safety_valve', 'cam_snail', 'slide_valve', 'crank_slider'], solution: { a: 'slide_valve', b: 'steam_cylinder' },
      hint: '피스톤이 한 번 밀리고 멈추지 않으려면 증기가 어느 쪽으로 들어가야 할까요? 순서도 중요해요.',
      explain: '미끄럼 밸브가 좌우로 움직이며 증기 길을 번갈아 열어 피스톤의 양쪽에 차례로 증기를 넣어 줍니다. 그래서 실린더 속 피스톤이 한 번 밀리고 멈추지 않고 계속 왕복해요. 그 왕복 운동이 망치를 들어 올렸다 내리칩니다.', movementNo: 418, baseScore: 200 },

    { id: 56, band: 3, title: '쇠판 자르는 큰 가위', category: '공구', source: 'motor', chain: [{ part: 'gear_reduce' }, { slot: 'a' }, { slot: 'b' }], load: 'shears', need: { forceMin: 12 },
      story: '두꺼운 쇠판은 감속 기어 하나만으로는 잘리지 않아요.', goal: '왕복 운동을 만들고 힘을 더 키워 두꺼운 쇠판을 자르세요. (감속 기어는 이미 놓여 있어요.)',
      tray: ['bell_crank', 'crank_slider', 'internal_gear', 'lever', 'rack_pinion'], solution: { a: 'crank_slider', b: 'lever' },
      hint: '가위는 왕복해야 해요. 왕복하는 막대의 힘을 몇 배로 키우는 막대 장치를 떠올려 보세요.',
      explain: '감속 기어가 모터의 회전을 4배 느리고 4배 세게 만들고, 크랭크와 연결봉이 그것을 왕복 운동으로 바꿉니다. 지레는 받침점에서 먼 쪽을 밀어 가까운 쪽을 움직이므로, 움직이는 거리는 3분의 1이 되는 대신 힘이 3배가 돼요. 힘이 모두 12배가 되어 쇠판이 잘립니다.', movementNo: 457, baseScore: 200 },

    { id: 57, band: 3, title: '손잡이 나사 압착기', category: '나사', source: 'hand_crank', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'press_plate', need: { forceMin: 48 },
      story: '손의 힘만으로 금속판에 별 무늬를 찍어야 해요. 아주 아주 큰 힘이 필요해요.', goal: '손 힘을 48배 이상으로 키워 금속판을 꾹 누르세요.',
      tray: ['movable_pulley', 'lever', 'winch_drum', 'screw_nut', 'bell_crank'], solution: { a: 'screw_nut', b: 'lever' },
      hint: '힘을 가장 많이 키우는 회전→직선 부품을 먼저 고르고, 그 힘을 한 번 더 키워 보세요.',
      explain: '나사는 한 바퀴 돌 때 나사산 한 칸만 나아가므로, 움직임이 16분의 1이 되는 대신 힘이 16배가 됩니다. 이어지는 지레가 힘을 다시 3배로 키워 모두 48배가 돼요. 힘이 커진 만큼 누르는 부분이 움직이는 거리는 아주 작아지는데, 이것이 일의 원리입니다.', movementNo: 102, baseScore: 200 },

    { id: 58, band: 3, title: '한 칸씩 도는 작업대', category: '기어', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }, { part: 'bevel' }], load: 'turntable', look: 'paint', need: { kind: 'interm', speedMax: 0.5 },
      story: '장난감에 색칠하는 작업대예요. 칠하는 동안은 멈추고, 다 칠하면 다음 칸으로 돌아야 해요.', goal: '작업대가 천천히, 돌다 멈추다를 되풀이하게 하세요. (축을 세우는 베벨기어는 이미 놓여 있어요.)',
      tray: ['idler_train', 'intermittent_gear', 'crank_slider', 'gear_increase', 'gear_reduce'], solution: { a: 'gear_reduce', b: 'intermittent_gear' },
      hint: '속도를 줄이는 부품과, 계속 도는 회전을 "한 칸씩"으로 바꾸는 부품이 필요해요.',
      explain: '감속 기어가 모터의 빠른 회전을 4배 느리게 합니다. 이가 하나뿐인 간헐 기어는 한 바퀴 돌 때 옆 바퀴를 딱 한 칸만 돌리고, 나머지 시간에는 옆 바퀴가 멈춰 있어요. 마지막에 베벨기어가 축을 세로로 꺾어 작업대를 돌립니다.', movementNo: 68, baseScore: 200 },

    { id: 59, band: 3, title: '두 도르래 기중기', category: '도르래', source: 'hand_pull', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'crane_hook', need: { forceMin: 2 },
      story: '줄을 아래로 당겨서 상자를 위로 올리고 싶어요. 그런데 상자가 혼자 힘으로 들기에는 너무 무거워요.', goal: '당기는 방향을 바꾸고 힘도 2배로 키워 상자를 들어 올리세요.',
      tray: ['bell_crank', 'fixed_pulley', 'movable_pulley', 'fixed_pulley', 'movable_pulley'], solution: { a: 'fixed_pulley', b: 'movable_pulley' },
      hint: '도르래 하나는 방향을, 다른 하나는 힘을 맡아요. 같은 것 두 개로는 둘 다 해낼 수 없어요.',
      explain: '고정 도르래는 힘의 크기는 그대로 두고 당기는 방향만 반대로 바꿉니다. 움직도르래는 짐을 줄 두 가닥이 나누어 받쳐 힘이 2배가 되는 대신, 짐은 당긴 길이의 절반만 올라가요. 둘을 함께 쓰면 아래로 당기면서 절반의 힘으로 짐을 올릴 수 있습니다.', movementNo: 13, baseScore: 200 },

    { id: 60, band: 3, title: '켜고 끄는 컨베이어', category: '복합', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }, { part: 'spur_pair' }], load: 'conveyor', need: { traits: ['switchable'] },
      story: '상자를 싣는 동안에는 컨베이어를 잠깐 멈추고 싶어요. 모터는 계속 켜 둘 거예요.', goal: '언제든 멈출 수 있으면서, 천천히 오른쪽으로 가는 컨베이어를 만드세요. (끝의 평기어는 이미 놓여 있어요.)',
      tray: ['planetary', 'belt_open', 'clutch', 'gear_increase', 'gear_reduce'], solution: { a: 'clutch', b: 'gear_reduce' },
      hint: '동력을 이었다 끊는 부품과 속도를 줄이는 부품이 필요해요. 끝의 평기어가 방향을 뒤집는 것도 계산해 보세요.',
      explain: '마찰 클러치는 두 원판을 붙이면 함께 돌고 떼면 헛돌아서, 모터를 끄지 않고도 기계를 멈출 수 있습니다. 감속 기어는 4배 느리고 4배 센 회전을 만들며 방향을 뒤집고, 마지막 평기어가 다시 뒤집어 상자가 오른쪽으로 가요.', movementNo: 47, baseScore: 200 }
  );
})(window.G507);
;
/* ── js/levels/band4.js ── */
/* 기계공방 507 — 4단계 심화 레벨 (id 61~80). G507.levels.push(...) 로 덧붙인다. 형식은 docs/game507/part-authoring.md */
window.G507 = window.G507 || {};
(function (G507) {
  'use strict';
  G507.levels = G507.levels || [];
  G507.levels.push(
    { id: 61, band: 4, title: '증기 기관차 바퀴', category: '증기', source: 'fire', chain: [{ part: 'boiler' }, { slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'train_wheel',
      story: '보일러에서는 벌써 증기가 쉭쉭 나오고 있어요. 그런데 기관차 바퀴는 꼼짝도 하지 않아요.', goal: '증기의 힘으로 기관차 바퀴를 멈칫거림 없이 고르게 굴리세요.',
      tray: ['crank_slider', 'steam_cylinder', 'safety_valve', 'crank_flywheel', 'flywheel', 'slide_valve'], solution: { a: 'slide_valve', b: 'steam_cylinder', c: 'crank_flywheel' },
      hint: '증기를 번갈아 보내기 → 밀고 당기기 → 빙글빙글 돌리기, 이렇게 세 단계로 나눠 생각해 보세요.',
      explain: '보일러의 증기를 미끄럼 밸브가 실린더의 양쪽에 번갈아 넣어 줍니다. 그러면 피스톤이 앞뒤로 계속 왕복해요. 마지막으로 크랭크가 이 왕복을 회전으로 바꾸고, 무거운 플라이휠의 관성이 힘이 0이 되는 사점을 넘겨 주어 바퀴가 고르게 굴러갑니다.', movementNo: 145, baseScore: 250 },

    { id: 62, band: 4, title: '옥상 물탱크 양수기', category: '펌프', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { part: 'check_valve' }], load: 'water_tank', look: 'roof', need: { speedMax: 2, forceMin: 4 },
      story: '학교 옥상 물탱크가 비었어요. 모터는 빠르지만 힘이 약해서 물을 그대로 밀어 올리지 못해요.', goal: '빠른 모터로 펌프를 천천히, 힘 있게 움직여 물탱크를 채우세요.',
      tray: ['piston_pump', 'gear_increase', 'rack_pinion', 'gear_reduce', 'archimedes_screw', 'crank_slider'], solution: { a: 'gear_reduce', b: 'crank_slider', c: 'piston_pump' },
      hint: '이 펌프는 왕복 운동으로 물을 밀어요. 모터의 회전을 먼저 알맞은 세기로 바꾼 다음, 왕복으로 바꿔 보세요.',
      explain: '감속 기어가 모터의 회전을 4배 느리고 4배 세게 만들고, 크랭크와 연결봉이 그 회전을 왕복 운동으로 바꿉니다. 피스톤 펌프는 왕복하면서 물을 밀어 올려요. 끝에 있는 체크 밸브는 물을 한쪽으로만 보내서, 피스톤이 뒤로 물러날 때도 올라간 물이 되돌아오지 않습니다.', movementNo: 450, baseScore: 250 },

    { id: 63, band: 4, title: '물레방아 선반', category: '벨트', source: 'river', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'lathe', need: { dir: -1, speedMin: 4 },
      story: '냇가에서 조금 떨어진 목공소가 있어요. 물의 힘으로 나무 그릇을 깎고 싶은데, 물레방아는 힘이 센 대신 아주 느려요.', goal: '강물의 힘으로 멀리 있는 선반을 4배 빠르게, 시계 반대 방향으로 돌리세요.',
      tray: ['belt_cross', 'gear_increase', 'crank_slider', 'water_wheel', 'gear_reduce', 'belt_open'], solution: { a: 'water_wheel', b: 'gear_increase', c: 'belt_open' },
      hint: '물의 흐름을 회전으로 바꾸는 것이 먼저예요. 그다음에는 방향이 몇 번 뒤집히는지 세어 보세요.',
      explain: '물레방아가 강물의 흐름을 느리지만 힘센 회전으로 바꿉니다. 큰 기어가 작은 기어를 돌리면 4배 빨라지고, 그만큼 힘은 4분의 1로 줄어요. 이때 회전 방향도 한 번 뒤집힙니다. 열린 벨트는 방향과 빠르기를 바꾸지 않고 떨어져 있는 선반까지 회전을 전해 줍니다.', movementNo: 430, baseScore: 250 },

    { id: 64, band: 4, title: '떨어지지 않는 승강기', category: '도르래', source: 'motor', chain: [{ part: 'belt_cross' }, { slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'elevator', need: { speedMin: 0.25, speedMax: 1, forceMin: 8 },
      story: '승강기에 사람이 탔어요. 정전으로 모터가 멈춰도 승강기가 아래로 떨어지면 절대 안 돼요!', goal: '사람이 탄 승강기를 천천히 위로 올리고, 모터가 멈춰도 그 자리에 머물게 하세요.',
      tray: ['gear_reduce', 'fixed_pulley', 'worm', 'movable_pulley', 'winch_drum', 'crank_slider'], solution: { a: 'worm', b: 'winch_drum', c: 'fixed_pulley' },
      hint: '짐이 거꾸로 축을 돌리려 해도 꿈쩍하지 않는 기어가 있어요. 줄을 당기는 방향과 승강기가 가는 방향도 비교해 보세요.',
      explain: '웜기어는 모터의 회전을 16배 느리고 16배 세게 만듭니다. 게다가 이런 웜기어는 짐의 무게가 거꾸로 웜을 돌릴 수 없어서 스스로 잠겨요. 드럼이 밧줄을 감아 당기면, 고정 도르래가 당기는 방향을 반대로 바꾸어 승강기가 올라갑니다. 실제 승강기에는 안전을 위해 브레이크도 따로 달아요.', movementNo: 31, baseScore: 250 },

    { id: 65, band: 4, title: '아주 무거운 돌 들기', category: '도르래', source: 'hand_crank', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'crane_hook', look: 'stone', need: { forceMin: 16 },
      story: '돌탑을 쌓으려면 내 힘의 16배나 되는 무거운 돌을 들어야 해요. 가진 것은 손 크랭크 하나뿐이에요.', goal: '손의 힘을 16배로 키워 무거운 짐을 위로 들어 올리세요.',
      tray: ['movable_pulley', 'winch_drum', 'gear_increase', 'block_tackle', 'fixed_pulley', 'gear_reduce'], solution: { a: 'gear_reduce', b: 'winch_drum', c: 'block_tackle' },
      hint: '한 번에 16배를 만들 수 없다면 4배를 두 번 만들어 보세요. 회전을 키우는 부품과 줄의 힘을 키우는 부품이 따로 있어요.',
      explain: '감속 기어가 손의 힘을 4배로 키우고, 드럼이 그 회전으로 밧줄을 감아 당깁니다. 복활차는 여러 가닥의 줄이 짐의 무게를 나누어 받기 때문에 힘이 다시 4배가 돼요. 4 × 4 = 16배의 힘을 얻는 대신, 손은 짐보다 16배 긴 거리를 움직여야 합니다.', movementNo: 14, baseScore: 250 },

    { id: 66, band: 4, title: '금속을 깎는 형삭기', category: '크랭크', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'shaper', need: { speedMax: 2, forceMin: 4 },
      story: '형삭기의 칼은 앞으로 갈 때만 쇠를 깎아요. 돌아올 때는 아무 일도 하지 않으니 그 시간이 아까워요.', goal: '칼이 천천히 힘 있게 깎고, 돌아올 때는 빨리 돌아오게 하세요.',
      tray: ['crank_slider', 'belt_open', 'quick_return', 'gear_increase', 'scotch_yoke', 'gear_reduce'], solution: { a: 'gear_reduce', b: 'quick_return' },
      hint: '왕복을 만드는 부품은 여러 가지예요. 갈 때와 올 때 걸리는 시간이 서로 다른 것을 찾아보세요.',
      explain: '먼저 감속 기어가 모터의 회전을 4배 느리고 4배 세게 만듭니다. 급속 귀환 크랭크에서는 앞으로 갈 때 크랭크가 더 큰 각도를 돌고, 돌아올 때는 더 작은 각도만 돌아요. 크랭크는 일정하게 돌지만 깎을 때는 천천히, 돌아올 때는 빨리 움직여서 일하지 않는 시간이 줄어듭니다.', movementNo: 100, baseScore: 250 },

    { id: 67, band: 4, title: '발로 밟는 드릴', category: '기어', source: 'foot_treadle', chain: [{ slot: 'a' }, { part: 'belt_cross' }, { slot: 'b' }, { slot: 'c' }], load: 'drill', need: { dir: 1, speedMin: 4 },
      story: '전기가 없던 시절의 공방이에요. 두 손으로 나무를 꼭 잡고, 발로 드릴을 돌려 구멍을 뚫고 싶어요.', goal: '발판의 힘으로 세로로 선 드릴을 4배 빠르게, 시계 방향으로 돌리세요.',
      tray: ['gear_reduce', 'bevel', 'crank_slider', 'gear_increase', 'worm', 'crank_flywheel'], solution: { a: 'crank_flywheel', b: 'bevel', c: 'gear_increase' },
      hint: '왕복을 회전으로 바꾸는 일, 축을 세우는 일, 빠르게 하는 일을 하나씩 맡겨 보세요.',
      explain: '크랭크와 플라이휠이 발판의 왕복을 끊김 없는 회전으로 바꾸고, 엇걸이 벨트가 그 방향을 뒤집어 전합니다. 베벨기어는 누워 있는 축을 90° 꺾어 드릴처럼 세로로 세워요. 마지막으로 증속 기어에서 큰 기어가 작은 기어를 돌려 4배 빨라지면서 방향이 다시 바뀌어, 드릴이 시계 방향으로 구멍을 뚫습니다.', movementNo: 25, baseScore: 250 },

    { id: 68, band: 4, title: '풍차로 물 퍼 올리기', category: '펌프', source: 'windmill', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'water_tank', look: 'low', need: { speedMax: 0.5, forceMin: 8 },
      story: '바닷물보다 낮은 땅에서는 풍차로 물을 퍼 올려요. 높은 곳에서 도는 날개의 힘을 땅까지 내려보내야 해요.', goal: '풍차의 회전을 느리고 힘센 회전으로 바꿔, 물을 퍼 올려 물탱크를 채우세요.',
      tray: ['archimedes_screw', 'gear_increase', 'piston_pump', 'bevel', 'crank_slider', 'gear_reduce'], solution: { a: 'bevel', b: 'gear_reduce', c: 'archimedes_screw' },
      hint: '누운 날개축을 세로축으로 꺾어 땅으로 내려보내요. 밸브가 없어도 물이 되돌아오지 않는 방법을 생각해 보세요.',
      explain: '베벨기어가 높은 곳에 누워 있는 날개축의 회전을 세로축으로 꺾어 아래로 내려보냅니다. 감속 기어는 회전을 4배 느리고 4배 세게 만들어요. 아르키메데스 나사는 비스듬한 통 속에서 돌면서 나사 사이에 고인 물을 한 칸씩 위로 옮깁니다. 그래서 천천히 돌아도 물을 올릴 수 있어요.', movementNo: 443, baseScore: 250 },

    { id: 69, band: 4, title: '거꾸로 도는 선반', category: '벨트', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'lathe', need: { dir: -1, speedMin: 3, speedMax: 4, forceMin: 2 },
      story: '선반의 칼을 뒤집어 달았더니 나무도 거꾸로 돌아야 깎여요. 게다가 단단한 나무라 너무 빠르면 타 버려요.', goal: '선반을 모터의 절반 빠르기로, 시계 반대 방향으로 돌리세요.',
      tray: ['gear_increase', 'belt_cross', 'idler_train', 'belt_open', 'step_pulley', 'gear_reduce'], solution: { a: 'step_pulley', b: 'belt_cross' },
      hint: '절반으로 느려지려면 바퀴의 크기가 어떻게 달라야 할까요? 벨트를 8자로 걸면 무슨 일이 생길까요?',
      explain: '계단 풀리에서 작은 바퀴가 2배 큰 바퀴를 돌리면 빠르기는 절반이 되고 힘은 2배가 됩니다. 벨트를 바로 걸면 두 바퀴가 같은 방향으로 돌지만, 8자로 엇걸면 반대 방향으로 돌아요. 그래서 모터는 시계 방향으로 도는데 선반은 시계 반대 방향으로 돕니다.', movementNo: 2, baseScore: 250 },

    { id: 70, band: 4, title: '실을 고르게 펴는 베틀', category: '캠', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'loom', need: { speedMin: 0.5, speedMax: 2, forceMin: 12 },
      story: '베틀의 실 안내대가 빨라졌다 느려졌다 하면 천이 울퉁불퉁해져요. 이 안내대는 무거워서 힘도 많이 들어요.', goal: '무거운 실 안내대를 천천히, 처음부터 끝까지 똑같은 빠르기로 왕복시키세요.',
      tray: ['toggle_joint', 'cam_heart', 'crank_slider', 'gear_reduce', 'lever', 'gear_increase'], solution: { a: 'gear_reduce', b: 'cam_heart', c: 'lever' },
      hint: '왕복하는 빠르기는 부품의 둘레 모양으로 정할 수 있어요. 힘은 회전일 때 한 번, 왕복일 때 한 번 더 키워 보세요.',
      explain: '감속 기어가 회전을 4배 느리고 세게 만듭니다. 하트 캠은 도는 각도에 비례해 중심에서 둘레까지의 거리가 고르게 늘었다 줄어들도록 생겨서, 막대를 일정한 빠르기로 왕복시켜요. 마지막으로 지레가 움직이는 거리를 3분의 1로 줄이는 대신 힘을 3배로 키워 무거운 안내대를 움직입니다.', movementNo: 96, baseScore: 250 },

    { id: 71, band: 4, title: '증기 펀치', category: '증기', source: 'steam_supply', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'punch', need: { forceMin: 12 },
      story: '증기 탱크에 센 증기가 가득해요. 하지만 피스톤의 힘만으로는 두꺼운 쇠판에 구멍이 뚫리지 않아요.', goal: '증기의 힘을 3배로 키워 쇠판에 구멍을 계속 뚫으세요.',
      tray: ['crank_flywheel', 'lever', 'safety_valve', 'steam_cylinder', 'bell_crank', 'slide_valve'], solution: { a: 'slide_valve', b: 'steam_cylinder', c: 'lever' },
      hint: '증기가 한쪽으로만 들어가면 피스톤은 한 번 가고 멈춰요. 힘을 키울 때는 받침점의 위치를 떠올려 보세요.',
      explain: '미끄럼 밸브가 실린더의 양쪽에 증기를 번갈아 넣어 주어 피스톤이 쉬지 않고 왕복합니다. 그 왕복이 지레의 긴 팔을 움직이면 짧은 팔은 3분의 1만큼만 움직이지만 힘은 3배가 돼요. 이 센 힘으로 펀치가 쇠판을 뚫습니다.', movementNo: 418, baseScore: 250 },

    { id: 72, band: 4, title: '자동차를 드는 수압 잭', category: '공구', source: 'hand_pull', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'jack_car', need: { forceMin: 60 },
      story: '자동차 바퀴에 구멍이 났어요. 자동차를 들려면 내가 당기는 힘의 60배나 되는 힘이 필요해요!', goal: '손으로 당기는 힘을 60배로 키워 자동차를 들어 올리세요.',
      tray: ['movable_pulley', 'bell_crank', 'hydraulic_press', 'fixed_pulley', 'screw_nut', 'lever'], solution: { a: 'lever', b: 'hydraulic_press' },
      hint: '60은 3 × 20이에요. 좁은 통과 넓은 통을 액체로 이으면 힘이 어떻게 될까요?',
      explain: '지레가 손의 힘을 3배로 키워 수압 프레스의 작은 피스톤을 밉니다. 갇힌 액체는 압력을 모든 곳에 똑같이 전하기 때문에(파스칼의 원리), 넓이가 20배인 큰 피스톤은 20배의 힘을 받아요. 그래서 모두 3 × 20 = 60배의 힘이 되고, 그 대신 자동차는 손이 움직인 거리의 60분의 1만큼만 올라갑니다.', movementNo: 466, baseScore: 250 },

    { id: 73, band: 4, title: '바로 멈출 수 있는 기계톱', category: '공구', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'saw', need: { speedMax: 2, forceMin: 4, traits: ['switchable'] },
      story: '통나무를 바꿔 끼울 때마다 모터를 껐다 켜기가 번거로워요. 모터는 켜 둔 채 톱만 멈출 수 있어야 해요.', goal: '톱을 천천히 힘 있게 왕복시키고, 필요할 때 톱만 멈출 수 있게 하세요.',
      tray: ['flywheel', 'gear_reduce', 'gear_increase', 'crank_slider', 'clutch', 'rack_pinion'], solution: { a: 'clutch', b: 'gear_reduce', c: 'crank_slider' },
      hint: '두 원판을 붙이면 힘이 이어지고, 떼면 끊어져요. 나머지 두 부품은 힘과 운동의 종류를 바꿔야 해요.',
      explain: '클러치는 두 원판을 꽉 눌러 마찰로 회전을 전하고, 떼면 회전을 끊습니다. 그래서 모터를 끄지 않아도 톱만 멈출 수 있어요. 이어서 감속 기어가 회전을 4배 느리고 세게 만들고, 크랭크와 연결봉이 그 회전을 톱날의 왕복으로 바꿉니다.', movementNo: 47, baseScore: 250 },

    { id: 74, band: 4, title: '물레방아 풀무', category: '펌프', source: 'river', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'forge_fire',
      story: '대장간 화로에 하루 종일 바람을 불어 넣느라 팔이 아파요. 대장간 옆에는 강물이 흐르고 있어요.', goal: '강물의 힘으로 화로에 바람을 불어 넣어 불을 활활 피우세요.',
      tray: ['bellows', 'centrifugal_pump', 'rack_pinion', 'gear_increase', 'water_wheel', 'crank_slider'], solution: { a: 'water_wheel', b: 'crank_slider', c: 'bellows' },
      hint: '주름진 바람통은 눌렀다 벌렸다 해야 바람이 나와요. 물의 흐름을 그런 움직임으로 바꾸려면 두 단계가 필요해요.',
      explain: '물레방아가 강물의 흐름을 느리고 힘센 회전으로 바꿉니다. 크랭크와 연결봉은 그 회전을 밀고 당기는 왕복 운동으로 바꿔요. 풀무가 벌어질 때는 공기가 들어오고, 눌릴 때는 공기가 화로로 나가 산소를 많이 보내 주기 때문에 불이 세게 타오릅니다.', movementNo: 453, baseScore: 250 },

    { id: 75, band: 4, title: '한 칸씩 도는 작업대', category: '기어', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'turntable', look: 'dolls', need: { kind: 'interm', axis: 'v', dir: 1, speedMax: 0.25 },
      story: '둥근 작업대가 돌다가 잠깐 멈추면, 그 사이에 인형에 색을 칠해요. 계속 돌기만 하면 칠할 수가 없어요.', goal: '세로축 작업대가 아주 천천히, 돌다 멈추다를 되풀이하며 시계 방향으로 돌게 하세요.',
      tray: ['ratchet', 'gear_reduce', 'belt_open', 'intermittent_gear', 'gear_increase', 'bevel'], solution: { a: 'gear_reduce', b: 'intermittent_gear', c: 'bevel' },
      hint: '이가 거의 없는 기어가 다른 기어를 돌리면 어떻게 될까요? 작업대의 축이 어느 쪽으로 서 있는지도 살펴보세요.',
      explain: '감속 기어가 모터의 회전을 4배 느리게 만듭니다. 간헐 기어는 톱니가 하나뿐이라, 그 톱니가 지나갈 때만 상대 기어가 한 칸 돌고 나머지 시간에는 멈춰 있어요. 베벨기어가 이 움직임을 세로축으로 꺾어 주면 작업대가 한 칸씩 돌다 멈추다를 되풀이합니다. 두 번 맞물려 방향이 두 번 바뀌었으니 처음과 같은 시계 방향이에요.', movementNo: 68, baseScore: 250 },

    { id: 76, band: 4, title: '손으로 돌리는 분수', category: '펌프', source: 'hand_crank', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'fountain',
      story: '학교 축제에 손으로 돌리는 분수를 만들어요. 그런데 이 펌프는 아주 빨리 돌아야만 물을 뿜어요.', goal: '손 크랭크의 회전을 충분히 빠르게 만들어 분수를 뿜어 올리세요.',
      tray: ['gear_increase', 'piston_pump', 'belt_open', 'centrifugal_pump', 'gear_reduce', 'gear_increase'], solution: { a: 'gear_increase', b: 'gear_increase', c: 'centrifugal_pump' },
      hint: '손으로는 빠르기가 1뿐인데 펌프에는 8 이상이 필요해요. 한 번으로 모자라면 어떻게 할까요?',
      explain: '큰 기어가 작은 기어를 돌리면 4배 빨라지고, 이것을 한 번 더 이으면 4 × 4 = 16배 빨라집니다. 원심 펌프는 날개바퀴가 빠르게 돌면서 물을 바깥쪽으로 밀어내는 펌프라서 빠르기가 중요해요. 빨라진 만큼 돌리는 힘은 16분의 1로 약해지므로, 손으로는 작은 분수 정도만 만들 수 있습니다.', movementNo: 497, baseScore: 250 },

    { id: 77, band: 4, title: '추로 돌리는 돌림판', category: '복합', source: 'weight', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'turntable', need: { axis: 'h', dir: 1, speedMin: 4, speedMax: null, traits: ['smooth'] },
      story: '축제에서 쓸 돌림판을 만들어요. 전기 대신 무거운 추가 내려가는 힘으로 돌리고 싶은데, 덜컥거리면 재미가 없겠죠?', goal: '추가 천천히 내려가는 동안 돌림판을 4배 빠르게, 고르게, 시계 방향으로 돌리세요.',
      tray: ['crank_flywheel', 'gear_increase', 'gear_reduce', 'flywheel', 'belt_open', 'rack_pinion'], solution: { a: 'rack_pinion', b: 'gear_increase', c: 'flywheel' },
      hint: '곧게 내려가는 움직임을 회전으로 바꾸는 것이 먼저예요. 무거운 바퀴는 한번 돌기 시작하면 쉽게 느려지거나 빨라지지 않아요.',
      explain: '추가 내려가며 톱니 막대인 랙을 끌면, 맞물린 피니언이 돌아 직선 운동이 회전으로 바뀝니다. 증속 기어는 그 회전을 4배 빠르게 만들고 방향을 시계 방향으로 뒤집어요. 무거운 플라이휠은 관성이 커서 빠르기가 갑자기 변하는 것을 막아 주므로 돌림판이 고르게 돕니다.', movementNo: 113, baseScore: 250 },

    { id: 78, band: 4, title: '전동 나사 프레스', category: '나사', source: 'motor', chain: [{ part: 'belt_cross' }, { slot: 'a' }, { slot: 'b' }], load: 'press_plate', look: 'steel', need: { kind: 'lin', dir: 1, forceMin: 64 },
      story: '별 무늬를 쇠판에 선명하게 찍으려면 모터 힘의 64배가 필요해요. 빠르지 않아도 괜찮아요.', goal: '모터의 힘을 64배로 키워 무늬를 꾹 눌러 찍으세요.',
      tray: ['rack_pinion', 'gear_reduce', 'crank_slider', 'screw_nut', 'gear_increase', 'belt_open'], solution: { a: 'gear_reduce', b: 'screw_nut' },
      hint: '64는 4 × 16이에요. 한 바퀴 돌 때 아주 조금만 나아가는 부품을 찾아보세요.',
      explain: '엇걸이 벨트가 방향을 뒤집고, 감속 기어가 회전을 4배 느리고 세게 만들면서 방향을 다시 바로잡습니다. 나사는 한 바퀴 돌 때 나사산 한 칸만 나아가요. 빙 둘러 감긴 긴 빗면을 따라 조금씩 미는 셈이라 힘이 16배로 커집니다. 모두 4 × 16 = 64배의 힘이에요. 실제로는 마찰 때문에 이보다 조금 약해집니다.', movementNo: 102, baseScore: 250 },

    { id: 79, band: 4, title: '안전한 증기 망치', category: '증기', source: 'fire', chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { part: 'steam_cylinder' }], load: 'stamp_hammer', look: 'forge', need: { traits: ['safe'] },
      story: '증기 망치로 쇠를 두드리는 대장간이에요. 불을 너무 세게 때면 보일러 속 압력이 위험할 만큼 높아질 수 있어요.', goal: '불로 만든 증기로 망치를 계속 움직이되, 압력이 너무 높아지면 증기가 빠져나가게 하세요.',
      tray: ['slide_valve', 'check_valve', 'boiler', 'crank_flywheel', 'safety_valve', 'piston_pump'], solution: { a: 'boiler', b: 'safety_valve', c: 'slide_valve' },
      hint: '열을 증기로 바꾸고, 위험한 압력을 막고, 피스톤의 양쪽에 번갈아 보내는 일이 모두 필요해요.',
      explain: '보일러가 불의 열로 물을 끓여 증기를 만듭니다. 안전 밸브는 평소에는 추의 무게에 눌려 닫혀 있다가, 압력이 정해진 값보다 높아지면 밀려 열려서 증기를 내보내요. 미끄럼 밸브는 증기를 실린더의 양쪽에 번갈아 넣고, 피스톤이 왕복하며 망치를 들었다 내려칩니다.', movementNo: 418, baseScore: 250 },

    { id: 80, band: 4, title: '체인 펌프로 논에 물 대기', category: '펌프', source: 'motor', chain: [{ slot: 'a' }, { slot: 'b' }], load: 'water_tank', need: { speedMax: 2, forceMin: 4 },
      story: '가뭄에 논으로 보낼 물을 퍼 올려야 해요. 체인을 너무 빨리 돌리면 물이 다 튀어 버려요.', goal: '빠른 모터를 천천히, 힘 있게 바꿔 물을 물탱크까지 퍼 올리세요.',
      tray: ['centrifugal_pump', 'step_pulley', 'chain_pump', 'piston_pump', 'gear_reduce', 'gear_increase'], solution: { a: 'gear_reduce', b: 'chain_pump' },
      hint: '물을 한 칸씩 담아 올리는 방법은 서두르면 안 돼요. 모터의 빠르기를 4분의 1로 줄여 보세요.',
      explain: '감속 기어가 모터의 회전을 4배 느리고 4배 세게 만듭니다. 체인 펌프는 체인에 줄줄이 달린 판이 관 속을 지나며 물을 한 칸씩 밀어 올려요. 판이 쉬지 않고 이어서 올라오기 때문에 관 속의 물이 쉽게 되돌아가지 못합니다. 그래서 천천히 돌려도 물이 꾸준히 올라와요.', movementNo: 462, baseScore: 250 }
  );
})(window.G507);
;
/* ── js/levels/band5.js ── */
/* 기계공방 507 — 5단계(마스터) 레벨 81~100. 형식은 docs/game507/part-authoring.md, 설계는 docs/game507/levels-plan.md */
(function (G507) {
  'use strict';
  G507.levels.push(
    { id: 81, band: 5, title: '증기 기관 완성하기', category: '증기', source: 'fire',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'train_wheel',
      story: '박물관의 증기 기관차가 속이 텅 빈 채 서 있어요. 불은 이미 활활 타고 있어요!', goal: '불의 열로 기관차의 바퀴를 멈칫거리지 않고 고르게 돌리세요.',
      tray: ['crank_slider', 'steam_cylinder', 'safety_valve', 'boiler', 'crank_flywheel', 'slide_valve'], solution: { a: 'boiler', b: 'slide_valve', c: 'steam_cylinder', d: 'crank_flywheel' },
      hint: '열 → 증기 → 왕복 → 회전의 차례로 바뀌어야 해요. 피스톤이 되돌아오려면 증기가 양쪽에서 번갈아 밀어 줘야 해요.',
      explain: '보일러가 불의 열로 물을 끓여 증기를 만듭니다. 미끄럼 밸브가 증기를 피스톤의 양쪽에 번갈아 넣어 주면 실린더 속 피스톤이 쉬지 않고 왕복해요. 크랭크가 이 왕복을 회전으로 바꾸고, 무거운 플라이휠의 관성이 힘이 0이 되는 사점을 넘겨 바퀴가 고르게 돕니다.', movementNo: 418, baseScore: 300 },

    { id: 82, band: 5, title: '광산 승강기 감아올리기', category: '증기', source: 'steam_supply',
      chain: [{ part: 'slide_valve' }, { part: 'steam_cylinder' }, { slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { part: 'fixed_pulley' }], load: 'elevator', look: 'mine', need: { forceMin: 12, speedMin: 0.2, traits: null },
      story: '깊은 광산에서 일을 마친 광부들이 승강기에 탔어요. 피스톤은 왕복하는데, 밧줄은 계속 감아야 해요.', goal: '증기 피스톤의 힘을 키워 무거운 승강기를 위로 끌어 올리세요.',
      tray: ['gear_increase', 'winch_drum', 'crank_flywheel', 'belt_cross', 'planetary', 'gear_reduce', 'crank_slider'], solution: { a: 'crank_flywheel', b: 'gear_reduce', c: 'winch_drum' },
      hint: '먼저 왕복을 회전으로 바꾸고, 느리지만 센 회전으로 만든 다음, 줄을 감아 보세요. 마지막 도르래에서 방향이 한 번 뒤집히는 것도 잊지 마세요.',
      explain: '크랭크와 플라이휠이 피스톤의 왕복을 고른 회전으로 바꿉니다. 감속 기어는 회전을 4배 느리게 하는 대신 힘을 4배로 키우고 방향을 반대로 바꿔요. 드럼이 그 힘으로 밧줄을 감고, 고정 도르래가 당기는 방향을 바꿔 승강기가 위로 올라갑니다. 옛날 광산에서는 이런 증기 권양기로 사람과 석탄을 끌어 올렸어요.', movementNo: 134, baseScore: 300 },

    { id: 83, band: 5, title: '증기 공장의 나무 선반', category: '증기', source: 'steam_supply',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }, { part: 'gear_increase' }], load: 'lathe', need: { dir: -1 },
      story: '100년 전 공장에는 모터가 없었어요. 커다란 증기 기관 하나로 멀리 떨어진 선반을 돌려 나무 그릇을 깎았지요.', goal: '증기의 힘을 멀리 떨어진 선반까지 보내, 선반을 초록 화살표 방향으로 빠르게 돌리세요.',
      tray: ['belt_cross', 'slide_valve', 'friction_wheel', 'crank_flywheel', 'belt_open', 'steam_cylinder', 'gear_reduce'], solution: { a: 'slide_valve', b: 'steam_cylinder', c: 'crank_flywheel', d: 'belt_open' },
      hint: '증기를 왕복으로, 왕복을 회전으로 바꾼 뒤 먼 곳까지 보내요. 마지막 기어에서 방향이 한 번 바뀌니, 그 앞에서는 방향이 그대로여야 해요.',
      explain: '미끄럼 밸브가 증기를 번갈아 보내 피스톤을 왕복시키고, 크랭크와 플라이휠이 그것을 고른 회전으로 바꿉니다. 열린 벨트는 멀리 떨어진 축을 같은 방향으로 돌려요. 마지막 증속 기어가 회전을 4배 빠르게 하고 방향을 반대로 바꿔 선반이 나무를 깎습니다. 벨트를 8자로 엇걸면 방향이 한 번 더 뒤집혀 선반이 거꾸로 돌아요.', movementNo: 1, baseScore: 300 },

    { id: 84, band: 5, title: '증기로 물 퍼 올리기', category: '펌프', source: 'steam_supply',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'water_tank',
      story: '탄광 바닥에 물이 차올라요! 증기 기관은 원래 이런 물을 퍼내려고 만들어졌어요.', goal: '증기의 힘으로 물을 위쪽 물탱크로 퍼 올리고, 올린 물이 도로 내려오지 않게 하세요.',
      tray: ['check_valve', 'centrifugal_pump', 'steam_cylinder', 'crank_flywheel', 'piston_pump', 'safety_valve', 'slide_valve'], solution: { a: 'slide_valve', b: 'steam_cylinder', c: 'piston_pump', d: 'check_valve' },
      hint: '피스톤의 왕복을 굳이 회전으로 바꾸지 않아도 물을 밀 수 있어요. 밸브마다 맡은 일이 다르니 설명을 잘 읽어 보세요.',
      explain: '미끄럼 밸브가 증기를 양쪽에 번갈아 넣어 실린더의 피스톤을 왕복시킵니다. 그 막대가 펌프의 피스톤을 곧바로 밀고 당겨 물을 내보내요. 체크 밸브는 물이 앞으로 갈 때만 열리고 되돌아오려 하면 닫혀서, 올라간 물이 내려오지 않습니다. 이렇게 왕복을 왕복 그대로 쓰면 부품이 줄어들어요.', movementNo: 450, baseScore: 300 },

    { id: 85, band: 5, title: '물레방아의 센 바람 풀무', category: '복합', source: 'river',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'forge_fire', need: { speedMin: 4 },
      story: '쇠를 녹이려면 화로에 바람을 아주 세게 불어 넣어야 해요. 대장간 옆에는 강물이 느릿느릿 흐르고 있어요.', goal: '강물의 힘으로 풀무질을 4배 빠르게 해서 화로를 뜨겁게 달구세요.',
      tray: ['gear_reduce', 'bellows', 'water_wheel', 'centrifugal_pump', 'crank_slider', 'belt_open', 'gear_increase'], solution: { a: 'water_wheel', b: 'gear_increase', c: 'crank_slider', d: 'bellows' },
      hint: '강물로 도는 바퀴는 힘은 세지만 느려요. 남는 힘을 빠르기와 바꿀 수 있을까요?',
      explain: '물레방아가 강물의 흐름을 느리지만 힘센 회전으로 바꿉니다. 증속 기어는 힘을 4분의 1로 줄이는 대신 회전을 4배 빠르게 해요. 크랭크와 연결봉이 이 회전을 왕복으로 바꿔 풀무를 접었다 펴면 바람이 자주, 세게 나옵니다. 원심 송풍기도 바람을 만들지만, 이 정도 빠르기로는 바람이 거의 나오지 않아요.', movementNo: 453, baseScore: 300 },

    { id: 86, band: 5, title: '풍차로 깊은 우물물 긷기', category: '펌프', source: 'windmill',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }, { part: 'check_valve' }], load: 'water_tank', need: { forceMin: 8 },
      story: '목장의 우물은 아주 깊어서 물을 밀어 올리는 데 큰 힘이 들어요. 풍차는 탑 꼭대기에서 돌고 있어요.', goal: '풍차의 회전을 탑 아래로 보내고 힘을 8까지 키워, 깊은 우물물을 물탱크로 밀어 올리세요.',
      tray: ['piston_pump', 'gear_increase', 'bevel', 'archimedes_screw', 'crank_slider', 'rack_pinion', 'gear_reduce'], solution: { a: 'bevel', b: 'gear_reduce', c: 'crank_slider', d: 'piston_pump' },
      hint: '누운 축을 세워 탑 아래로 내리고, 느리지만 세게 만든 다음, 앞뒤로 오가는 운동으로 물을 밀어 보세요.',
      explain: '풍차의 축은 누워 있어서, 베벨기어로 90° 꺾어야 탑 아래로 내려오는 세로 축을 돌릴 수 있습니다. 감속 기어가 회전을 4배 느리게, 힘은 4배 세게 만들어요. 크랭크와 연결봉이 회전을 왕복으로 바꿔 피스톤 펌프를 움직이고, 체크 밸브가 물이 되돌아오는 것을 막습니다. 베벨기어와 감속 기어는 순서를 바꿔도 결과가 같아요.', movementNo: 450, baseScore: 300 },

    { id: 87, band: 5, title: '발판으로 돌리는 먼 드릴', category: '복합', source: 'foot_treadle',
      chain: [{ slot: 'a' }, { slot: 'b' }, { part: 'spur_pair' }, { slot: 'c' }, { slot: 'd' }], load: 'drill', need: { speedMin: 4 },
      story: '전기가 끊긴 목공소예요. 발판은 창가에, 드릴은 방 안쪽 작업대에 있어요.', goal: '발판의 힘을 멀리 보내, 세로로 선 드릴을 위에서 보아 시계 방향으로 4배 빠르게 돌리세요.',
      tray: ['worm', 'belt_open', 'gear_reduce', 'crank_flywheel', 'belt_cross', 'bevel', 'gear_increase'], solution: { a: 'crank_flywheel', b: 'gear_increase', c: 'belt_open', d: 'bevel' },
      hint: '왕복을 회전으로 바꾸는 일이 먼저예요. 그다음 빠르게 하기, 멀리 보내기, 축 꺾기가 하나씩 필요해요. 방향이 몇 번 바뀌는지도 세어 보세요.',
      explain: '크랭크와 플라이휠이 발판의 왕복을 회전으로 바꿉니다. 증속 기어가 4배 빠르게 하면서 방향을 뒤집고, 평기어 한 쌍이 방향을 다시 되돌려 놓아요. 열린 벨트는 방향을 바꾸지 않고 멀리까지 회전을 전하고, 베벨기어가 축을 세로로 꺾어 드릴을 돌립니다. 빨라진 만큼 힘은 약해지므로 가는 구멍을 뚫기에 알맞아요.', movementNo: 25, baseScore: 300 },

    { id: 88, band: 5, title: '멈출 수 있는 자동 방아', category: '캠', source: 'motor',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'stamp_hammer', look: 'tteok', need: { speedMax: 2, forceMin: 4, traits: ['switchable', 'drop'] },
      story: '떡방앗간의 모터는 하루 종일 돌아요. 떡을 뒤집을 때만 방아를 잠깐 멈추고 싶어요.', goal: '방아를 천천히 들어 올렸다 뚝 떨어뜨리고, 모터를 끄지 않고도 멈출 수 있게 하세요.',
      tray: ['cam_heart', 'gear_reduce', 'belt_open', 'cam_snail', 'crank_slider', 'clutch', 'gear_increase'], solution: { a: 'clutch', b: 'gear_reduce', c: 'cam_snail' },
      hint: '해야 할 일이 세 가지예요. 이었다 끊기, 느리고 세게 하기, 그리고 올렸다가 갑자기 놓아 버리기.',
      explain: '마찰 클러치는 두 원판을 붙였다 떼어 모터가 도는 동안에도 기계를 멈출 수 있게 합니다. 감속 기어가 회전을 4배 느리게, 힘은 4배 세게 만들어요. 낙하 캠은 둘레가 점점 높아지다가 갑자기 낮아지는 모양이라, 방아를 천천히 들어 올렸다가 한순간에 떨어뜨립니다. 캠의 모양이 곧 움직임의 모양이에요.', movementNo: 85, baseScore: 300 },

    { id: 89, band: 5, title: '두꺼운 철판 구멍 뚫기', category: '공구', source: 'motor',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'punch', need: { kind: 'recip', forceMin: 100 },
      story: '배를 만드는 두꺼운 철판에 구멍을 뚫어야 해요. 모터의 힘은 겨우 1인데, 필요한 힘은 100이 넘어요!', goal: '모터의 힘을 100배 넘게 키워, 펀치를 위아래로 되풀이해 움직이세요.',
      tray: ['step_pulley', 'toggle_joint', 'gear_increase', 'crank_slider', 'bell_crank', 'lever', 'gear_reduce'], solution: { a: 'gear_reduce', b: 'crank_slider', c: 'lever', d: 'toggle_joint' },
      hint: '힘을 키우는 부품을 여러 개 이으면 배수끼리 곱해져요. 몇 배와 몇 배를 곱해야 100이 넘을까요?',
      explain: '감속 기어가 힘을 4배로 키우고, 크랭크와 연결봉이 회전을 왕복으로 바꿉니다. 지레가 3배, 토글 조인트가 10배를 더해 4 × 3 × 10 = 120배의 힘이 돼요. 토글 조인트는 굽은 두 팔이 곧게 펴지기 직전에 아주 큰 힘을 냅니다. 대신 움직이는 거리와 빠르기는 그만큼 줄어들어, 일의 양은 늘어나지 않아요.', movementNo: 140, baseScore: 300 },

    { id: 90, band: 5, title: '손으로 돌리는 기중기', category: '도르래', source: 'hand_crank', sourceSignal: { dir: -1 },
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'crane_hook', look: 'stone', need: { forceMin: 30, speedMin: 0.03, traits: ['held'] },
      story: '돌다리를 쌓는 공사장이에요. 혼자서 커다란 돌을 들어 올리고, 잠깐 손을 놓고 쉬기도 해야 해요.', goal: '손 크랭크의 힘을 30배 넘게 키워 돌을 위로 올리고, 손을 놓아도 내려오지 않게 하세요.',
      tray: ['ratchet', 'movable_pulley', 'worm', 'block_tackle', 'gear_reduce', 'fixed_pulley', 'winch_drum'], solution: { a: 'worm', b: 'winch_drum', c: 'fixed_pulley', d: 'movable_pulley' },
      hint: '손을 놓아도 거꾸로 돌지 않는 기어로 시작해 줄을 감아요. 그다음 당기는 방향을 바꾸는 바퀴와 힘을 2배로 만드는 바퀴를 떠올려 보세요.',
      explain: '웜과 웜기어는 회전을 16배 느리게, 힘은 16배 세게 만들고, 짐의 무게로는 거꾸로 돌지 않습니다. 드럼이 밧줄을 감아 당기고, 고정 도르래가 당기는 방향을 바꿔 줘요. 움직도르래는 줄 두 가닥이 짐을 나누어 들게 해서 힘을 다시 2배로 키웁니다. 모두 16 × 2 = 32배의 힘이지만, 그만큼 손잡이를 많이 돌려야 해요.', movementNo: 13, baseScore: 300 },

    { id: 91, band: 5, title: '안전한 증기선 출항', category: '증기', source: 'fire',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }, { part: 'crank_flywheel' }], load: 'paddle_boat', need: { traits: ['smooth', 'safe'] },
      story: '옛날에는 보일러가 터지는 사고가 많았어요. 선장님은 안전장치가 없으면 배를 띄우지 않겠대요.', goal: '증기 압력이 너무 높아져도 안전하게, 불의 힘으로 배의 물갈퀴 바퀴를 돌리세요.',
      tray: ['check_valve', 'steam_cylinder', 'lever', 'safety_valve', 'boiler', 'crank_slider', 'slide_valve'], solution: { a: 'boiler', b: 'safety_valve', c: 'slide_valve', d: 'steam_cylinder' },
      hint: '증기가 지나가는 길에 맡은 일이 다른 밸브 두 개가 필요해요. 하나는 사고를 막고, 하나는 피스톤을 왕복하게 해요.',
      explain: '보일러가 불의 열로 증기를 만듭니다. 압력이 너무 높아지면 안전 밸브가 저절로 열려 남는 증기를 내보내 폭발을 막아요. 미끄럼 밸브가 증기를 피스톤 양쪽에 번갈아 넣으면 실린더의 막대가 왕복하고, 크랭크와 플라이휠이 이를 고른 회전으로 바꿔 물갈퀴 바퀴를 돌립니다. 바퀴가 물을 뒤로 밀면 그 반작용으로 배가 앞으로 나아가요.', movementNo: 145, baseScore: 300 },

    { id: 92, band: 5, title: '빠르기가 일정한 베틀', category: '증기', source: 'steam_supply',
      chain: [{ part: 'slide_valve' }, { part: 'steam_cylinder' }, { part: 'crank_flywheel' }, { slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { part: 'cam_heart' }], load: 'loom', need: { speedMax: 0.5, forceMin: 8, traits: ['uniform', 'steady'] },
      story: '증기 압력이 오르내릴 때마다 베틀이 빨라졌다 느려졌다 해서 옷감이 울퉁불퉁해졌어요.', goal: '증기 기관의 회전을 먼 베틀까지 천천히, 늘 일정한 빠르기로 전하세요.',
      tray: ['friction_wheel', 'gear_reduce', 'crank_slider', 'governor', 'gear_increase', 'belt_open'], solution: { a: 'governor', b: 'belt_open', c: 'gear_reduce' },
      hint: '너무 빨라지면 스스로 증기를 줄여 주는 장치가 있으면 좋겠어요. 그리고 멀리 보내기와 느리게 하기가 하나씩 필요해요.',
      explain: '원심 조속기는 회전이 빨라지면 두 공이 벌어져 증기 밸브를 좁히고, 느려지면 다시 열어 빠르기를 일정하게 지킵니다. 열린 벨트가 그 회전을 멀리 있는 베틀로 보내고, 감속 기어가 4배 느리고 4배 세게 만들어요. 마지막 하트 캠은 회전을 일정한 빠르기의 왕복으로 바꿔 실을 고르게 안내합니다. 결과를 보고 스스로 조절하는 이런 방법을 되먹임(피드백)이라고 해요.', movementNo: 161, baseScore: 300 },

    { id: 93, band: 5, title: '고르게 도는 물레방앗간', category: '복합', source: 'river',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'mill_stone', need: { speedMin: 4, speedMax: 5, forceMin: 1, traits: ['smooth'] },
      story: '고운 밀가루를 만들려면 맷돌이 빠르고 고르게 돌아야 해요. 그런데 물레방아는 느리고, 물살은 들쭉날쭉해요.', goal: '강물의 힘으로 세로축 맷돌을 4배 빠르게, 덜컥거리지 않고 고르게 돌리세요.',
      tray: ['gear_reduce', 'flywheel', 'water_wheel', 'worm', 'gear_increase', 'belt_open', 'bevel'], solution: { a: 'water_wheel', b: 'bevel', c: 'gear_increase', d: 'flywheel' },
      hint: '흐름을 회전으로 바꾼 다음 할 일은 세 가지예요. 축 세우기, 빠르게 하기, 고르게 하기.',
      explain: '물레방아가 강물을 느리고 힘센 회전으로 바꿉니다. 베벨기어가 누운 축을 세로로 꺾고, 증속 기어가 회전을 4배 빠르게 만들어요. 대신 힘은 4분의 1로 줄어듭니다. 무거운 플라이휠은 한번 돌면 계속 돌려는 관성이 커서, 물살이 세졌다 약해져도 맷돌이 고르게 돕니다. 회전을 받은 뒤의 세 부품은 순서를 바꿔도 결과가 같아요.', movementNo: 430, baseScore: 300 },

    { id: 94, band: 5, title: '단단한 쇠를 깎는 형삭기', category: '공구', source: 'motor',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }], load: 'shaper', need: { speedMax: 1, forceMin: 8 },
      story: '무른 쇠를 깎던 형삭기로 이번에는 아주 단단한 쇠를 깎아야 해요. 속도를 더 낮추지 않으면 칼날이 부러져요.', goal: '모터를 8배 느리고 8배 세게 바꿔 천천히 깎고, 돌아올 때는 빨리 돌아오게 하세요.',
      tray: ['crank_slider', 'gear_reduce', 'belt_open', 'quick_return', 'scotch_yoke', 'step_pulley', 'gear_increase'], solution: { a: 'step_pulley', b: 'gear_reduce', c: 'quick_return' },
      hint: '4배만으로는 모자라요. 2배를 더 곱하면 8배가 되지요. 마지막에는 갈 때와 올 때의 빠르기가 다른 왕복이 필요해요.',
      explain: '계단 풀리는 벨트를 작은 바퀴에서 큰 바퀴로 걸어 2배 느리고 2배 세게 만듭니다. 감속 기어가 여기에 4배를 곱해 모두 8배가 돼요. 급속 귀환 크랭크는 칼날이 깎으며 나아갈 때는 천천히, 아무것도 깎지 않고 돌아올 때는 빠르게 움직여 시간을 아껴 줍니다. 벨트를 다른 단으로 옮기면 재료에 맞춰 빠르기를 바꿀 수 있어요.', movementNo: 100, baseScore: 300 },

    { id: 95, band: 5, title: '손으로 돌리는 소방 펌프', category: '펌프', source: 'hand_crank',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'water_tank', need: { speedMin: 8 },
      story: '불을 끌 물탱크를 빨리 채워야 하는데 전기가 없어요! 손잡이는 1초에 한 바퀴 돌리기도 벅차요.', goal: '손 크랭크를 아주 빠른 회전으로 바꿔 물탱크를 빠르게 채우고, 물이 되돌아오지 않게 하세요.',
      tray: ['gear_increase', 'piston_pump', 'check_valve', 'belt_open', 'gear_increase', 'crank_slider', 'centrifugal_pump'], solution: { a: 'gear_increase', b: 'gear_increase', c: 'centrifugal_pump', d: 'check_valve' },
      hint: '4배로는 모자라요. 같은 일을 한 번 더 하면 몇 배가 될까요? 물을 올린 다음에 되돌아오는 것도 막아야 해요.',
      explain: '증속 기어 두 개를 이으면 4 × 4 = 16배 빨라지고, 방향은 두 번 바뀌어 처음과 같아집니다. 원심 펌프는 날개바퀴가 빠르게 돌 때 물을 바깥으로 밀어내므로, 느리게 돌리면 물이 나오지 않아요. 체크 밸브는 손을 멈췄을 때 올라간 물이 펌프로 되돌아오는 것을 막습니다. 빠르기가 16배가 되면 힘은 16분의 1로 줄어든다는 것도 기억하세요.', movementNo: 497, baseScore: 300 },

    { id: 96, band: 5, title: '추로 도는 회전 무대', category: '복합', source: 'weight',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'turntable', need: { speedMin: 4, speedMax: 5, dir: 1, traits: ['smooth'] },
      story: '전기 없이 도는 회전목마 장난감을 만들어요. 무거운 추가 천천히 내려가는 힘만 쓸 수 있어요.', goal: '내려가는 추의 힘으로 세로축 무대를 시계 방향으로 4배 빠르게, 고르게 돌리세요.',
      tray: ['bevel', 'gear_reduce', 'flywheel', 'belt_open', 'rack_pinion', 'crank_flywheel', 'gear_increase'], solution: { a: 'rack_pinion', b: 'gear_increase', c: 'flywheel', d: 'bevel' },
      hint: '추는 왕복하지 않고 한 방향으로만 움직여요. 직선을 회전으로 바꾼 다음 빠르게, 고르게, 그리고 축을 세워 보세요.',
      explain: '추가 줄을 당기면 랙이 곧게 움직이며 피니언을 돌려, 직선 운동이 회전 운동으로 바뀝니다. 증속 기어가 회전을 4배 빠르게 하고 방향을 반대로 바꿔요. 플라이휠은 무거운 관성으로 회전을 고르게 하고, 베벨기어가 누운 축을 세로로 꺾어 무대를 돌립니다. 높은 곳에 있던 추의 위치 에너지가 무대의 운동 에너지로 바뀌는 거예요.', movementNo: 113, baseScore: 300 },

    { id: 97, band: 5, title: '대형 증기 해머', category: '증기', source: 'fire',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'stamp_hammer', look: 'wheel', need: { forceMin: 12, speedMax: 1 },
      story: '기차 바퀴를 두드려 만들 커다란 해머예요. 너무 무거워서 피스톤의 힘만으로는 꿈쩍도 안 해요.', goal: '증기 피스톤의 힘을 3배로 키워 대형 해머를 계속 오르내리게 하세요.',
      tray: ['block_tackle', 'slide_valve', 'bell_crank', 'boiler', 'lever', 'safety_valve', 'steam_cylinder'], solution: { a: 'boiler', b: 'slide_valve', c: 'steam_cylinder', d: 'lever' },
      hint: '줄은 당길 수만 있고 밀 수는 없어요. 왕복하는 막대의 힘은 받침점을 가진 부품으로 키워 보세요.',
      explain: '보일러가 만든 증기를 미끄럼 밸브가 번갈아 보내면 실린더의 피스톤이 힘 4로 왕복합니다. 지레는 받침점에서 먼 쪽을 밀면 가까운 쪽이 3배 센 힘으로 움직여서, 힘이 4 × 3 = 12가 돼요. 대신 움직이는 거리는 3분의 1로 줄어듭니다. 복활차도 힘을 키우지만 줄로 당기는 기구라서, 밀고 당기는 왕복 운동에는 쓸 수 없어요.', movementNo: 418, baseScore: 300 },

    { id: 98, band: 5, title: '풍차로 퍼 올리는 체인 물펌프', category: '펌프', source: 'windmill',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'water_tank', need: { forceMin: 8 },
      story: '바다보다 낮은 마을에 물이 고였어요. 바람이 약해질 때도 퍼 올린 물이 되돌아오면 안 돼요.', goal: '풍차의 회전을 느리고 세게 바꿔 많은 물을 물탱크로 올리고, 물이 되돌아오지 않게 하세요.',
      tray: ['centrifugal_pump', 'gear_reduce', 'piston_pump', 'check_valve', 'bevel', 'gear_increase', 'chain_pump'], solution: { a: 'bevel', b: 'gear_reduce', c: 'chain_pump', d: 'check_valve' },
      hint: '물을 올리는 방법마다 필요한 운동이 달라요. 느리게 돌아도 괜찮은 것을 고르고, 되돌아오는 길은 막아 주세요.',
      explain: '베벨기어가 풍차의 누운 축을 세워 탑 아래로 회전을 내려보냅니다. 감속 기어가 4배 느리고 4배 세게 만들어 많은 물의 무게를 이겨 내요. 체인 펌프는 사슬에 달린 판들이 관 속의 물을 가두어 끌어 올리므로 천천히 돌아도 물이 올라옵니다. 체크 밸브는 바람이 멎었을 때 물이 거꾸로 흐르는 것을 한 번 더 막아 줘요.', movementNo: 462, baseScore: 300 },

    { id: 99, band: 5, title: '안전한 화물 승강기', category: '복합', source: 'motor',
      chain: [{ slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }], load: 'elevator', look: 'cargo', need: { forceMin: 12, traits: ['held', 'switchable'] },
      story: '모터는 건물 반대편에서 계속 돌고 있어요. 승강기는 층마다 멈춰야 하고, 멈춘 뒤에 떨어지면 절대 안 돼요.', goal: '멀리 있는 모터로 승강기를 올리되, 원할 때 멈추고 멈춘 자리에서 떨어지지 않게 하세요.',
      tray: ['gear_reduce', 'winch_drum', 'clutch', 'belt_cross', 'worm', 'fixed_pulley', 'belt_open'], solution: { a: 'belt_open', b: 'clutch', c: 'worm', d: 'winch_drum' },
      hint: '멀리 보내기, 이었다 끊기, 세게 하면서 거꾸로 돌지 않게 하기, 줄 감기가 하나씩 필요해요. 줄이 감기는 방향도 확인하세요.',
      explain: '열린 벨트가 멀리 있는 모터의 회전을 같은 방향으로 전합니다. 마찰 클러치를 떼면 모터가 돌고 있어도 승강기가 멈춰요. 웜과 웜기어는 회전을 16배 느리고 16배 세게 만들고, 승강기의 무게로는 거꾸로 돌지 않아서 클러치를 떼어도 떨어지지 않습니다. 그래서 실제 승강기라면 클러치를 웜기어보다 앞에 두어야 안전해요. 마지막으로 드럼이 밧줄을 감아 승강기를 끌어 올려요.', movementNo: 31, baseScore: 300 },

    { id: 100, band: 5, title: '증기 공장 완성', category: '증기', source: 'fire',
      chain: [{ part: 'boiler' }, { part: 'safety_valve' }, { slot: 'a' }, { slot: 'b' }, { slot: 'c' }, { slot: 'd' }, { part: 'belt_cross' }], load: 'conveyor', need: { speedMax: 0.5, forceMin: 12 },
      story: '드디어 마지막 작업이에요! 불 하나로 공장 전체를 움직여 상자를 수레에 실어 보내요.', goal: '증기의 힘으로 컨베이어를 천천히, 힘 있게, 오른쪽으로 움직이세요.',
      tray: ['planetary', 'crank_flywheel', 'gear_increase', 'slide_valve', 'gear_reduce', 'crank_slider', 'steam_cylinder'], solution: { a: 'slide_valve', b: 'steam_cylinder', c: 'crank_flywheel', d: 'gear_reduce' },
      hint: '증기 → 왕복 → 회전 → 느리고 센 회전의 차례예요. 마지막 벨트가 8자로 꼬여 있다는 것도 눈여겨보세요.',
      explain: '보일러가 열로 증기를 만들고 안전 밸브가 압력을 안전하게 지킵니다. 미끄럼 밸브가 증기를 번갈아 보내면 피스톤이 왕복하고, 크랭크와 플라이휠이 이를 고른 회전으로 바꿔요. 감속 기어는 4배 느리고 4배 세게 하면서 방향을 뒤집고, 엇걸이 벨트가 방향을 다시 되돌려 컨베이어가 오른쪽으로 움직입니다. 열에너지가 여러 부품을 거쳐 상자를 나르는 일로 바뀌었어요. 축하해요, 기계공방의 마스터!', movementNo: 145, baseScore: 300 }
  );
})(window.G507);
;
/* ── js/i18n/apply.js ── */
/* 자료(부품·부하·레벨)를 모두 불러온 뒤, app.js 보다 먼저: 영어 화면이면 영어 글을 덮어쓴다. */
window.G507.i18n.apply();
;
/* ── js/app.js ── */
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
;
