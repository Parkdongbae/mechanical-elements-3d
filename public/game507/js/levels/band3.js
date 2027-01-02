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
