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
