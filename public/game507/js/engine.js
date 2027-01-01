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
