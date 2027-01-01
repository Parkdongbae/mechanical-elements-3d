/* 기계공방 507 — 부품과 레벨 데이터
 * 레벨을 추가하려면: (1) 필요하면 parts 에 부품 추가 (2) levels 에 데이터 추가
 * (3) engine.js 의 renderers 에 renderer 이름으로 그리기 함수 추가. */
window.G507 = window.G507 || {};
(function (G507) {
  'use strict';

  /* ---------- 공용 기하 (engine.js 도 사용) ---------- */
  var TAU = Math.PI * 2;
  function f(n) { return Math.round(n * 100) / 100; }
  function toPath(pts) {
    return 'M' + pts.map(function (p) { return f(p[0]) + ' ' + f(p[1]); }).join('L') + 'Z';
  }
  // 모듈 m, 잇수 N 기어의 외곽점. 0번 이의 중심이 각도 0. 피치원 반지름 = m*N/2
  function gearPoints(m, N, cx, cy) {
    var r = m * N / 2, out = [];
    var add = 0.9 * m, ded = 1.15 * m, half = Math.PI * m / 4 - 0.05 * m, tan = Math.tan(20 * Math.PI / 180);
    var ra = r + add, rd = r - ded;
    var at = (half - add * tan) / ra, ap = half / r, ad = Math.min((half + ded * tan) / rd, Math.PI / N * 0.92);
    for (var i = 0; i < N; i++) {
      var c = i * TAU / N;
      [[rd, -ad], [r, -ap], [ra, -at], [ra, at], [r, ap], [rd, ad]].forEach(function (q) {
        out.push([(cx || 0) + q[0] * Math.cos(c + q[1]), (cy || 0) + q[0] * Math.sin(c + q[1])]);
      });
    }
    return out;
  }
  // 톱니가 한쪽으로 기운 래칫 바퀴
  function ratchetPoints(r, N, depth, cx, cy) {
    var out = [];
    for (var i = 0; i < N; i++) {
      var c = i * TAU / N;
      out.push([(cx || 0) + r * Math.cos(c), (cy || 0) + r * Math.sin(c)]);
      out.push([(cx || 0) + (r - depth) * Math.cos(c + 0.04), (cy || 0) + (r - depth) * Math.sin(c + 0.04)]);
    }
    return out;
  }
  // 낙하 캠: 시계 방향으로 돌 때 위쪽 접점이 천천히 높아지다가 뚝 떨어진다
  function camRadius(psi, base, lift) {
    var s = ((-psi % TAU) + TAU) % TAU / TAU, u;
    if (s < 0.06) return base;
    if (s < 0.88) { u = (s - 0.06) / 0.82; return base + lift * (0.75 * u + 0.25 * (3 * u * u - 2 * u * u * u)); }
    if (s < 0.95) { u = (s - 0.88) / 0.07; return base + lift * (1 - u * u * (3 - 2 * u)); }
    return base;
  }
  function camPoints(base, lift, cx, cy) {
    var out = [];
    for (var i = 0; i < 240; i++) {
      var a = i * TAU / 240, r = camRadius(a, base, lift);
      out.push([(cx || 0) + r * Math.cos(a), (cy || 0) + r * Math.sin(a)]);
    }
    return out;
  }
  G507.geo = { toPath: toPath, gearPoints: gearPoints, ratchetPoints: ratchetPoints, camPoints: camPoints, TAU: TAU };

  /* ---------- 아이콘 ---------- */
  var INK = '#22384d', BRASS = '#f2bd4e', BRASS_D = '#d99a2b', STEEL = '#c3d0db', WOOD = '#c98d54', RED = '#e2604a', PAPER = '#fffdf7';
  function icon(body) {
    return '<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true" fill="none" stroke="' + INK +
      '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' + body + '</svg>';
  }
  function c(x, y, r, fill) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>'; }
  function p(d, fill, extra) { return '<path d="' + d + '" fill="' + (fill || 'none') + '" ' + (extra || '') + '/>'; }
  function g(m, N, x, y, fill) { return p(toPath(gearPoints(m, N, x, y)), fill || BRASS); }

  G507.parts = {
    fixedPulley: { name: '고정 도르래', desc: '홈에 줄을 걸어 힘의 방향을 바꾼다.',
      icon: icon(p('M26 4h12v28H26z', STEEL) + c(32, 34, 20, BRASS) + c(32, 34, 14, BRASS_D) + c(32, 34, 4, PAPER) + p('M12 34v26M52 34v26', 'none', 'stroke="#a9713f" stroke-width="3"')) },
    lever: { name: '지렛대', desc: '받침점을 중심으로 기울어지며 힘의 크기를 바꾼다.',
      icon: icon(p('M32 34l10 20H22z', STEEL) + '<rect x="5" y="27" width="54" height="8" rx="3" fill="' + WOOD + '" transform="rotate(-12 32 31)"/>' + c(32, 32, 3, PAPER)) },
    spurGear: { name: '평기어', desc: '톱니가 맞물린 다른 기어에 회전을 전달한다.',
      icon: icon(g(4.4, 11, 32, 32) + c(32, 32, 6, PAPER)) },
    idlerGear: { name: '중간 기어', desc: '두 기어 사이에 끼어 회전을 이어 주고 방향을 한 번 더 바꾼다.',
      icon: icon(g(3.1, 16, 32, 32) + c(32, 32, 13, BRASS_D) + c(32, 32, 5, PAPER)) },
    twinGear: { name: '맞물린 기어 2개', desc: '서로 맞물린 작은 기어 두 개로 회전을 이어 준다.',
      icon: icon(g(2.9, 9, 18.7, 32) + g(2.9, 9, 45, 32) + c(18.7, 32, 3.5, PAPER) + c(45, 32, 3.5, PAPER)) },
    ratchet: { name: '래칫 바퀴', desc: '비스듬한 톱니로 한쪽 방향으로만 돌게 한다.',
      icon: icon(p(toPath(ratchetPoints(26, 12, 7, 32, 32)), BRASS) + c(32, 32, 6, PAPER)) },
    rackPinion: { name: '래크와 피니언', desc: '작은 기어가 긴 톱니 막대를 밀어 회전을 직선 운동으로 바꾼다.',
      icon: icon(g(4, 9, 32, 24) + c(32, 24, 5, PAPER) + p('M3 60V47.5L6 41h3l3 6h4l3-6h3l3 6h4l3-6h3l3 6h4l3-6h3l3 6h4l3-6h3l2 4V60z', STEEL)) },
    bevelGears: { name: '베벨 기어 한 쌍', desc: '원뿔 모양 기어 두 개로 회전축을 90°로 꺾는다.',
      icon: icon(p('M8 14l16 7v22l-16 7z', BRASS) + p('M8 21l16 4M8 28l16 1.5M8 36l16-1.5M8 43l16-4') + p('M15 58l7-15h22l7 15z', BRASS_D) + p('M22 58l4-15M30 58l1-15M38 58l-2-15M45 58l-5-15') + p('M2 32h6') ) },
    cam: { name: '캠', desc: '중심에서 둘레까지의 거리가 달라, 돌면서 맞닿은 막대를 밀어 올린다.',
      icon: icon(p(toPath(camPoints(13, 16, 32, 36)), BRASS) + c(32, 36, 5, PAPER) + c(32, 16.5, 5.5, STEEL) + p('M32 11V3', 'none', 'stroke-width="4"')) },
    roundDisc: { name: '둥근 원판', desc: '축이 한가운데에 있는 동그란 바퀴.',
      icon: icon(c(32, 32, 25, BRASS) + c(32, 32, 19, BRASS_D) + c(32, 32, 5, PAPER)) },
    reduceGears: { name: '감속 기어 쌍', desc: '작은 기어가 큰 기어를 돌린다. 느려지지만 돌리는 힘은 커진다.',
      icon: icon(g(2.3, 8, 11.5, 32, RED) + g(2.3, 26, 39, 32).replace('/>', ' transform="translate(39 32) scale(.72) translate(-39 -32)"/>') + c(11.5, 32, 3, PAPER) + c(39, 32, 5, PAPER)) },
    speedupGears: { name: '증속 기어 쌍', desc: '큰 기어가 작은 기어를 돌린다. 빨라지지만 돌리는 힘은 작아진다.',
      icon: icon(g(2.3, 26, 25, 32, RED).replace('/>', ' transform="translate(25 32) scale(.72) translate(-25 -32)"/>') + g(2.3, 8, 52.5, 32) + c(25, 32, 5, PAPER) + c(52.5, 32, 3, PAPER)) },
    crankRod: { name: '크랭크와 연결봉', desc: '원판의 핀이 긴 막대를 밀고 당겨 회전을 왕복 운동으로 바꾼다.',
      icon: icon(c(20, 34, 16, BRASS) + c(20, 34, 4, PAPER) + p('M25 20.5L55 31l-1.6 5L23 26z', STEEL) + c(25, 24, 3.5, PAPER) + c(54, 33.5, 5, STEEL)) },
    governor: { name: '조속기', desc: '빨리 돌면 추가 벌어져 기계의 속도를 살피는 장치.',
      icon: icon(p('M32 6v52', 'none', 'stroke-width="4"') + p('M32 12L14 34M32 12l18 22M14 34l18 12M50 34L32 46') + c(14, 35, 7.5, BRASS) + c(50, 35, 7.5, BRASS) + p('M25 43h14v7H25z', STEEL) + p('M20 58h24')) }
  };

  /* ---------- 레벨 ---------- */
  var PAIR_IN_B = '이 자리에는 회전을 왕복 운동으로 바꾸는 부품이 필요해요. 기어는 회전을 회전으로만 전달해요.';

  G507.levels = [
    {
      id: 1, fullLevel: 1, renderer: 'well',
      title: '우물물 긷기', category: '도르래',
      goal: '줄을 아래로 당겨서 우물 속 두레박을 위로 끌어올리세요.',
      story: '깊은 우물에서 물을 길어야 해요. 위로 들어 올리면 허리가 아프니, 몸무게를 실어 아래로 당기고 싶어요.',
      slots: [{ id: 's1', label: '?' }],
      tray: ['lever', 'fixedPulley', 'spurGear'],
      answer: { s1: 'fixedPulley' },
      hint: '줄이 미끄러지지 않고 얹히는 홈이 있으면서, 줄의 방향을 아래에서 위로 바꿔 줄 부품을 찾아보세요.',
      explain: '고정 도르래는 축이 고정되어 있어 힘의 방향만 바꿔 줍니다. 줄을 아래로 당긴 길이만큼 두레박이 위로 올라와요. 힘의 크기는 줄지 않지만, 몸무게를 실어 당길 수 있어 훨씬 편합니다.',
      wrongReasons: {
        lever: '지렛대는 기울어지는 만큼만 두레박을 들 수 있어요. 조금 들리다 멈춰서 깊은 우물 위까지 끌어올릴 수 없어요.',
        spurGear: '평기어의 톱니에는 줄을 잡아 줄 홈이 없어요. 줄이 옆으로 미끄러져 벗겨지고 말았어요.'
      },
      baseScore: 100, movementNo: 12, movementRef: '507 기계 운동 #12 고정 도르래'
    },
    {
      id: 2, fullLevel: 8, renderer: 'fan',
      title: '같은 방향으로 도는 환풍기', category: '기어',
      goal: '모터와 환풍기가 둘 다 시계 방향으로 돌게 하세요.',
      story: '공방 환풍기는 시계 방향으로 돌아야 연기가 밖으로 나가요. 모터 기어와 환풍기 기어 사이가 비어 있어요.',
      slots: [{ id: 's1', label: '?' }],
      tray: ['twinGear', 'ratchet', 'idlerGear'],
      answer: { s1: 'idlerGear' },
      hint: '맞물린 기어는 서로 반대로 돌아요. 모터부터 환풍기까지 방향이 몇 번 바뀌어야 처음과 같아질까요?',
      explain: '맞물린 두 기어는 항상 반대 방향으로 돕니다. 사이에 중간 기어를 하나 넣으면 방향이 두 번 바뀌어 처음과 같은 방향이 돼요. 중간 기어의 잇수는 전체 속도 비에 영향을 주지 않아서, 환풍기의 빠르기는 모터 기어와 환풍기 기어의 잇수 비(14:21)로만 정해집니다.',
      wrongReasons: {
        twinGear: '사이에 기어가 2개 들어가 방향이 세 번 바뀌었어요. 환풍기가 시계 반대 방향으로 돌아 연기가 안으로 들어와요!',
        ratchet: '래칫 바퀴의 비스듬한 톱니는 일반 기어의 이와 맞물리지 않아요. 덜컥거리다 걸려 버렸어요.'
      },
      baseScore: 100, movementNo: 24, movementRef: '507 기계 운동 #24 평기어'
    },
    {
      id: 3, fullLevel: 17, renderer: 'gate',
      title: '미닫이 교문 열기', category: '회전→직선',
      goal: '손잡이를 돌려서 교문을 옆으로 밀어 여세요.',
      story: '아침 등교 시간! 무거운 교문을 손잡이만 돌려 스르륵 열고 싶어요. 교문은 레일을 따라 옆으로만 움직여요.',
      slots: [{ id: 's1', label: '?' }],
      tray: ['bevelGears', 'rackPinion', 'fixedPulley'],
      answer: { s1: 'rackPinion' },
      hint: '둥근 기어를 쭉 펴서 막대 모양으로 만들면 어떻게 움직일까요?',
      explain: '래크는 기어를 곧게 편 톱니 막대이고, 피니언은 그와 맞물리는 작은 기어입니다. 피니언이 돌면 래크가 직선으로 밀려나 회전 운동이 직선 운동으로 바뀌어요. 피니언이 한 바퀴 돌면 피치원 둘레만큼 문이 움직입니다.',
      wrongReasons: {
        bevelGears: '베벨 기어는 회전축의 방향을 90° 꺾을 뿐, 회전은 그대로 회전이에요. 세로축만 빙글빙글 돌고 문은 움직이지 않아요.',
        fixedPulley: '도르래에는 톱니가 없어서 문을 붙잡고 밀어 줄 수 없어요. 문 위에서 헛돌기만 해요.'
      },
      baseScore: 150, movementNo: 113, movementRef: '507 기계 운동 #113 랙과 피니언'
    },
    {
      id: 4, fullLevel: 29, renderer: 'stamp',
      title: '자동 도장 망치', category: '캠',
      goal: '계속 도는 축으로 망치를 천천히 올렸다가 쿵! 떨어뜨리기를 반복하세요.',
      story: '금속판에 별 무늬를 찍는 기계예요. 축은 쉬지 않고 한 방향으로만 도는데, 망치는 위아래로 움직여야 해요.',
      slots: [{ id: 's1', label: '?' }],
      tray: ['roundDisc', 'spurGear', 'cam'],
      answer: { s1: 'cam' },
      hint: '위에 얹힌 바퀴(종동절)를 밀어 올리려면, 돌면서 중심에서 둘레까지의 거리가 달라져야 해요.',
      explain: '캠은 중심에서 둘레까지의 거리가 일정하지 않은 회전판입니다. 거리가 점점 길어지는 부분이 종동절을 천천히 밀어 올리고, 갑자기 짧아지는 부분에서 망치가 뚝 떨어져요. 캠의 모양만 바꾸면 움직이는 높이와 시점을 마음대로 설계할 수 있습니다.',
      wrongReasons: {
        roundDisc: '축이 원의 한가운데에 있어 중심에서 둘레까지의 거리가 늘 같아요. 그래서 망치의 높이가 전혀 변하지 않아요.',
        spurGear: '평기어는 둘레 높이가 거의 일정해요. 망치가 톱니 위에서 덜덜 떨릴 뿐, 높이 올라갔다 떨어지지 못해요.'
      },
      baseScore: 200, movementNo: 85, movementRef: '507 기계 운동 #85 캠으로 들어 올리는 낙하 막대'
    },
    {
      id: 5, fullLevel: 42, renderer: 'saw',
      title: '느리고 힘센 통나무 톱', category: '복합 기구',
      goal: '빠른 모터로 톱날을 천천히, 힘차게 앞뒤로 움직여 통나무를 자르세요.',
      story: '모터는 아주 빠르지만 힘이 약해요. A에서 속도를 줄여 힘을 키우고, B에서 회전을 왕복 운동으로 바꿔야 해요.',
      slots: [{ id: 's1', label: 'A' }, { id: 's2', label: 'B' }],
      tray: ['speedupGears', 'crankRod', 'idlerGear', 'reduceGears', 'governor', 'fixedPulley'],
      answer: { s1: 'reduceGears', s2: 'crankRod' },
      hint: 'A: 모터 쪽에 작은 기어와 큰 기어 중 무엇이 있어야 느려질까요? B: 자전거 페달을 밟는 다리의 움직임을 떠올려 보세요.',
      explain: '작은 기어가 큰 기어를 돌리면 회전은 느려지는 대신 돌리는 힘(토크)이 커집니다. 그 회전을 크랭크가 받아 연결봉을 밀고 당기면 톱날이 앞뒤로 왕복해요. 이렇게 여러 기구를 이어 붙이면 속도, 힘, 운동의 종류를 차례로 바꿀 수 있습니다.',
      wrongReasons: {
        speedupGears: '큰 기어가 작은 기어를 돌리면 더 빨라지지만 힘은 약해져요. 톱날이 파르르 떨다가 나무에 걸려 멈췄어요.',
        idlerGear: '중간 기어는 다른 기어 사이에서 방향을 바꾸는 부품이에요. 기어 하나만으로는 이 자리의 일을 할 수 없어요.',
        fixedPulley: '고정 도르래는 줄의 방향을 바꾸는 부품이에요. 줄도 없이 혼자 돌기만 해서 힘이 이어지지 않아요.',
        governor: '조속기는 빨리 돌 때 추가 벌어져 속도를 살피는 장치예요. 속도를 직접 줄이거나 톱날을 밀어 주지는 못해요.',
        reduceGears: PAIR_IN_B,
        crankRod: '크랭크와 연결봉은 회전을 왕복 운동으로 바꿔요. A에는 속도를 줄여 힘을 키우는 부품이 필요해요.'
      },
      // 슬롯에 따라 이유가 달라질 때만 사용(선택). 없으면 wrongReasons 를 쓴다.
      slotReasons: { s2: { speedupGears: PAIR_IN_B } },
      baseScore: 300, movementNo: 92, movementRef: '507 기계 운동 #92 보통의 크랭크 운동'
    }
  ];
})(window.G507);
