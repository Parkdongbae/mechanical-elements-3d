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
