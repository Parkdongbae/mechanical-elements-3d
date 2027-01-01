# 기계공방 507 — 조합형(체인) 퍼즐 엔진 명세 v2

100레벨 확장을 위한 엔진 구조. 레벨마다 장면을 손으로 그리지 않고,
**동력원 → 부품 칸(여러 개) → 부하** 로 이어지는 "동력 전달 체인"을 데이터로 정의한다.
정답 여부는 미리 적어 둔 답이 아니라 **운동 신호를 체인에 흘려 본 시뮬레이션 결과**로 판정한다.

위치: `public/game507/` (빌드 없는 정적 파일, 전역 `window.G507`, 클래식 스크립트).

## 1. 운동 신호 (signal)

```js
{ kind: 'rot'|'recip'|'lin'|'interm'|'osc'|'flow'|'steam'|'heat'|'none',
  dir: 1|-1,        // rot: 1=시계 방향, lin: 1=앞/위, flow: 1=위로
  speed: number,    // 상대 속도. 손 크랭크=1, 모터=8
  force: number,    // 상대 힘(토크). 손=1, 모터=1
  axis: 'h'|'v',    // 축 방향(베벨·웜이 바꾼다)
  traits: {}        // oneWay, selfLock, smooth, valved, held 등 불리언 표시
}
```

- `rot` 연속 회전, `recip` 왕복 직선, `lin` 한 방향 직선, `interm` 간헐 회전, `osc` 흔들림(왕복 회전),
  `flow` 물·공기 흐름, `steam` 증기 압력, `heat` 열.
- 속도×힘은 부품을 지나도 보존(감속하면 힘 증가)하되, 지레·도르래·나사·유압도 같은 규칙을 따른다.

## 2. 부품 (part)

```js
G507.registerPart({
  id, name, desc,            // 한국어 이름, 한 줄 기능 설명
  cat,                       // 'gear'|'belt'|'pulley'|'crank'|'cam'|'ratchet'|'screw'|'pump'|'steam'|'tool'
  movementNo,                // 연결된 507 번호(public/mm507/catalog.json 에서 확인한 것만)
  accepts: ['rot'],          // 받을 수 있는 입력 kind
  transform(sig, ctx) {},    // 새 signal 반환, 또는 { fail: '이유(학생용 한국어)', show: 'jam'|'idle'|'reverse'|'slip'|'leak' }
  draw(cell) {}              // 칸(200×200 논리 좌표) 안에 SVG 를 그리고 { update(t, inSig, outSig, state) } 반환
});
```

- 입력 kind 가 `accepts` 에 없으면 엔진이 공통 실패("이 부품은 회전을 받아야 하는데 왕복이 들어왔어요")를 만든다.
- 그림은 왼쪽 가운데 입력, 오른쪽 가운데 출력. 맞물림·속도비·방향이 실제와 맞게 움직여야 한다(학교 수업용).
- 부품 파일은 분류별로 나눈다: `js/parts/gear.js`, `belt.js`, `pulley.js`, `crank.js`, `cam.js`, `ratchet.js`, `screw.js`, `pump.js`, `steam.js`, `tool.js`.

### 부품 id 목록(고정 — 레벨 설계가 이 id 를 쓴다)

| id | 이름 | 변환 |
| --- | --- | --- |
| spur_pair | 평기어 2개 | rot→rot, 방향 반대, 1:1 |
| idler_train | 중간 기어(기어 3개) | rot→rot, 방향 같음, 1:1 |
| gear_reduce | 감속 기어 | rot→rot, 반대, 속도 ÷4, 힘 ×4 |
| gear_increase | 증속 기어 | rot→rot, 반대, 속도 ×4, 힘 ÷4 |
| internal_gear | 내접 기어 | rot→rot, 같은 방향, 속도 ÷2, 힘 ×2 |
| planetary | 유성 기어 | rot→rot, 같은 방향, 속도 ÷4, 힘 ×4, 같은 축 |
| bevel | 베벨기어 | rot→rot, 축 h↔v |
| worm | 웜과 웜기어 | rot→rot, 축 h↔v, 속도 ÷16, 힘 ×16, selfLock |
| belt_open | 열린 벨트 | rot→rot, 같은 방향, 먼 거리 |
| belt_cross | 엇걸이 벨트 | rot→rot, 반대 방향, 먼 거리 |
| step_pulley | 계단 풀리(감속) | rot→rot, 같은 방향, 속도 ÷2, 힘 ×2 |
| chain_drive | 체인과 스프로킷 | rot→rot, 같은 방향, 미끄럼 없음 |
| friction_wheel | 마찰 바퀴 | rot→rot, 반대; force>2 이면 미끄러져 실패(slip) |
| universal_joint | 유니버설 조인트 | rot→rot, 꺾인 축 통과(traits.bent 해소) |
| clutch | 마찰 클러치 | rot→rot, traits.switchable 부여 |
| ratchet | 래칫과 폴 | rot/interm/osc→한 방향만 통과, traits.oneWay·held 부여 |
| intermittent_gear | 한 톱니 간헐 기어 | rot→interm |
| rack_pinion | 랙과 피니언 | rot→lin (또는 lin→rot) |
| screw_nut | 나사와 너트 | rot→lin, 속도 ÷16, 힘 ×16, selfLock |
| winch_drum | 드럼과 밧줄 | rot→lin(당김) |
| crank_slider | 크랭크와 연결봉 | rot→recip |
| scotch_yoke | 홈 요크 크랭크 | rot→recip, traits.smooth |
| quick_return | 급속 귀환 크랭크 | rot→recip, traits.quickReturn |
| eccentric | 편심 | rot→recip, 짧은 행정(traits.short) |
| crank_flywheel | 크랭크와 플라이휠 | recip→rot, traits.smooth (플라이휠이 사점을 넘긴다) |
| cam_snail | 낙하 캠 | rot→recip, traits.drop(천천히 올라 뚝 떨어짐) |
| cam_heart | 하트 캠 | rot→recip, traits.uniform |
| lever | 지레 | lin/recip→같은 kind, 방향 반대, 힘 ×3, 속도 ÷3 |
| bell_crank | 벨 크랭크 | lin/recip→같은 kind, 방향 90도(axis h↔v) |
| toggle_joint | 토글 조인트 | lin/recip→같은 kind, 힘 ×10, 속도 ÷10 |
| fixed_pulley | 고정 도르래 | lin→lin, 방향 반대, 힘 그대로 |
| movable_pulley | 움직도르래 | lin→lin, 힘 ×2, 속도 ÷2 |
| block_tackle | 복활차 | lin→lin, 방향 반대, 힘 ×4, 속도 ÷4 |
| piston_pump | 피스톤 펌프 | recip→flow (밸브 없음: traits.held 없음 → 물이 되돌아옴) |
| check_valve | 체크 밸브 | flow→flow, traits.held 부여 |
| archimedes_screw | 아르키메데스 나사 | rot→flow, 느리게 돌아도 됨 |
| chain_pump | 체인 펌프 | rot→flow |
| centrifugal_pump | 원심 펌프(송풍기) | rot→flow, speed≥8 필요, 아니면 idle |
| water_wheel | 물레방아 | flow→rot, 느리고 힘셈(속도 1, 힘 6) |
| hydraulic_press | 수압 프레스 | lin/recip→lin, 힘 ×20, 속도 ÷20 |
| bellows | 풀무 | recip→flow(공기) |
| boiler | 보일러 | heat→steam |
| safety_valve | 안전 밸브 | steam→steam, traits.safe |
| slide_valve | 미끄럼 밸브 | steam→steam, traits.valved (증기를 번갈아 넣어 줌) |
| steam_cylinder | 실린더와 피스톤 | steam→recip; valved 가 없으면 한 번 밀고 멈춤(idle) |
| governor | 원심 조속기 | rot→rot, traits.steady (전체에서 최소로만 사용) |
| flywheel | 플라이휠 | rot→rot, traits.smooth |

탈진기는 만들지 않는다. 조속기는 위 1개만 두고 레벨 1~2개에서만 쓴다.

## 3. 동력원·부하

```js
G507.registerSource({ id, name, signal, draw(cell) });
G507.registerLoad({ id, name, need, check(sig) /* {ok:true} | {fail, show} */, draw(cell) });
```

동력원: `hand_crank`(rot, speed 1, force 1), `motor`(rot, 8, 1), `hand_pull`(lin, 1, 1),
`foot_treadle`(recip, 1, 1), `weight`(lin 아래로, 1, 2), `river`(flow, 가로 흐름), `fire`(heat),
`steam_supply`(steam), `windmill`(rot, 2, 2).

부하(그림이 장면의 주인공 — 크게, 재미있게): `fan`, `bucket_well`, `sliding_gate`, `stamp_hammer`,
`saw`, `drill`, `grindstone`, `lathe`, `conveyor`, `crane_hook`, `elevator`, `mill_stone`, `water_tank`(flow 를 위로),
`fountain`, `forge_fire`(공기 flow), `press_plate`, `punch`, `shears`, `clock_hand`, `turntable`, `loom`,
`train_wheel`, `paddle_boat`, `vise`, `jack_car`, `bell`, `whistle` 등. `need` 는
`{ kind, dir?, speedMin?, speedMax?, forceMin?, axis?, traits?:[...] }` 형태로 쓰고 공통 검사기가 실패 이유를 만든다.

## 4. 레벨 데이터

```js
{ id: 42, band: 5,                  // id 1..100, band 1..5 (20레벨씩: 입문·기초·응용·심화·마스터)
  title, category, story, goal,
  source: 'motor',
  chain: [ { slot: 'a' }, { part: 'flywheel' }, { slot: 'b' } ],   // 고정 부품과 빈 칸의 순서
  load: 'saw', need: { ... },       // need 를 쓰면 부하 기본 need 를 덮어쓴다
  tray: ['gear_reduce', 'gear_increase', 'crank_slider', 'idler_train', 'governor'],
  solution: { a: 'gear_reduce', b: 'crank_slider' },   // 대표 정답(힌트·검사용). 다른 조합도 시뮬레이션을 통과하면 정답
  hint, explain, movementNo, baseScore }
```

- 입문(1~20)·기초(21~40): 빈 칸 1개. 부품 하나의 원리를 알게 한다.
- 응용(41~60): 빈 칸 2개, 심화(61~80): 2~3개, 마스터(81~100): 3~4개. 여러 부품을 합쳐 작동시킨다.
- 오답 이유는 시뮬레이션이 만든다(반대 방향, 너무 빠름/느림, 힘 부족, 운동 종류 다름, 미끄러짐, 물이 되돌아옴 등).

## 5. 엔진 계약(셸과의 약속 — 바꾸지 않는다)

```js
G507.engine.mount(containerEl, level, { onResult });
G507.engine.unmount();
// onResult({ levelId, correct:true, attempts, hintsUsed, timeSec }) — 성공 후 설명 패널에서 [다음]을 눌렀을 때 1회
```

성공하면 체인 전체가 실제 속도비·방향대로 움직이고, 설명 패널에 `movementNo` 의 3D 뷰어(iframe)를 보여 준다(현재 구현 유지).

## 6. 검사 스크립트

`scripts/game507/check-levels.mjs` (node, 브라우저 없이): 모든 레벨에 대해
대표 정답 통과, 트레이 전체 조합 열거(통과 조합 수 보고), 실패 조합마다 이유 문자열 존재,
트레이 부품·동력원·부하 id 가 모두 등록돼 있는지 검사한다. 실패 시 종료 코드 1.
