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
