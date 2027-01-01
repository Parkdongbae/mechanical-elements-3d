# 부품·부하·레벨 만드는 법 (기계공방 507, 엔진 v2)

명세는 `engine-spec.md`. 이 문서는 실제 구현(`public/game507/js/engine.js`)에 맞춘 작성 안내다.
완성된 예는 `js/parts/gear.js`, `belt.js`, `crank.js`, `js/sources.js`, `js/loads.js` 를 본다.

## 0. 파일과 불러오는 순서

`index.html` 에 이미 등록돼 있으므로 **index.html 은 고치지 않는다**. 해당 파일의 내용만 채운다.

`engine.js → parts/{gear,belt,pulley,crank,cam,ratchet,screw,pump,steam,tool}.js → sources.js → loads.js → loads2.js → loads3.js → levels.js → app.js`

```js
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, PI = Math.PI;
  /* G.registerPart({...}) … */
})(window.G507);
```

파일 맨 위(등록 시점)에서는 **DOM 을 만들지 않는다**. 검사기가 node 에서 같은 파일을 읽는다. DOM 은 `draw` 안에서만 쓴다.

## 1. 두 가지 값: 신호와 위치

| | 무엇 | 누가 계산 | 쓰임 |
| --- | --- | --- | --- |
| **신호** `{kind, dir, speed, force, axis, traits}` | 운동의 종류·빠르기·힘 | `transform` | 정답 판정, 칩 글씨 |
| **위치 값** (숫자) | 지금 얼마나 움직였나 | `motion` (생략 가능) | 그림을 움직이기 |

위치 값의 단위와 부호:

- `rot` `interm` `osc`: 회전각(라디안). **+ = 시계 방향**(세로축은 위에서 보아 시계 방향).
- `lin`: 움직인 거리(px). **+ = 오른쪽/위**, − = 왼쪽/아래. 신호의 `dir` 과 부호가 같아야 한다.
- `recip`: 가운데에서 벗어난 거리(px). 기본 진폭 28. 위상 `phase`(rad)가 함께 전해진다: `x ≈ 진폭 × cos(phase)`.
- `flow` `steam` `heat`: 흘러간 거리(px, 계속 늘어남).

방향 약속: `hand_pull`·`weight` 는 줄을 몸 쪽(왼쪽·아래)으로 당기므로 **dir −1**. 그래서 방향을 바꾸는 `fixed_pulley`, `lever`, `block_tackle` 을 지나면 +1(위로)이 된다.

## 2. 부품

```js
G.registerPart({
  id, name, desc, cat,          // desc: 무엇을 하는지 1~2문장(속도·힘·방향이 어떻게 변하는지 숫자로)
  movementNo,                   // public/mm507/catalog.json 의 title 이 진짜로 맞을 때만
  accepts: ['rot'],             // 받을 수 있는 kind. 회전만 전달하는 부품은 ['rot','interm','osc']
  transform: function (s, ctx) { return sig(s, { speed: s.speed / 2, force: s.force * 2 }); },
  motion:  function (x, ctx) { return …; },   // 선택
  maxIn: 110,                   // 선택: 들어오는 위치 값의 한계(|px| 또는 |rad|). 숫자 또는 function (inSig)
  ports: { in: { x: 40, y: 100 }, out: { x: 160, y: 100 } },  // 선택(이 값이 기본). function (inSig, need, ropeIn) 도 가능
  axisAware: false,             // 선택: 세로축(axis 'v')을 스스로 구분해 그리는 부품만 true
  draw: function (cell) { …; return { update: function (t, inSig, outSig, state) {} }; }
});
```

### transform — 순수 함수

- `sig(s, 바꿀 값)` 은 적지 않은 값과 `traits` 를 **이어받은** 새 신호를 만든다. 성질을 지우려면 `traits: { bent: false }`.
- 속도 × 힘은 보존한다(반으로 느려지면 힘 2배).
- 작동하지 않으면 `{ fail: '학생이 읽을 이유', show: 'jam'|'idle'|'slip'|'leak' }` 를 돌려준다. 종류가 맞지 않는 입력은 엔진이 먼저 걸러 준다.
- `ctx = { level, index }`. 아이콘을 만들 때는 `level` 이 `null` 이고, **대표 입력(속도 1 또는 8, 힘 1)** 으로 호출될 수 있다.

### motion — 나가는 위치 값

생략하면: 회전→회전, lin→lin, recip→recip 은 신호의 속도비·방향대로 비례 계산하고, 종류가 바뀌면 `speed` 에 비례해 일정하게 늘어나는 값(recip 은 진폭 28 의 코사인)을 준다.
**종류가 바뀌거나 비례가 아닌 부품은 반드시 직접 쓴다.** 그림 속 치수(반지름, 봉 길이)와 똑같은 식을 써야 옆 칸과 어긋나지 않는다.

- `ctx = { in, out, phase, dt, mem }`. `in/out` 은 신호, `phase` 는 들어오는 왕복의 위상, `dt` 는 '속도 1 인 축' 이 이번에 돈 각(초가 아니다), `mem` 은 한 번의 작동 동안 유지되는 빈 객체(래칫처럼 쌓이는 값에 사용).
- 숫자를 돌려주거나, 왕복을 내보낼 때는 `{ x: 거리, phase: 위상 }` 을 돌려준다(뒤에 `crank_flywheel` 이 오면 위상이 필요하다).
- 난수·시계·DOM 을 쓰지 않는다. 엔진이 미리 한 번 돌려 보고(범위·한계 계산) 처음부터 다시 돌린다.
- 직선 운동이 있는 체인은 부하의 `travel` 이나 부품의 `maxIn` 에 닿으면 1.5초 멈췄다가 처음부터 되풀이한다.

### draw(cell) — 200×200 칸

`cell = { g, kit, W, H, inSig, outSig, need, level, uid, ropeIn }`. `g` 는 칸 왼쪽 위가 (0,0)인 그룹이다.

- 바닥(작업대 윗면)은 y = 200. 축은 `K.stand(g, x, y, 200)` 로 받친다.
- 옆 칸과 잇는 벨트·막대·줄·관은 **엔진이 `ports` 를 보고 그린다**. 부품은 포트 자리에 축이나 막대 끝이 오게만 한다.
  회전 포트 = 축의 중심, 직선·왕복 포트 = 위치 값이 0 일 때의 막대 끝(작동 중에는 `state.in`/`state.out` 만큼 움직인다), 흐름 포트 = 관의 끝.
- 포트 옵션: `behind: true` 연결 벨트를 부품 뒤에 그림 · `link: 'rope'` 막대 대신 줄.
- **줄은 당길 수만 있다.** `link: 'rope'` 로 나가는 줄은 신호의 `dir` 과 상관없이 앞 칸 쪽(왼쪽)으로 끌려오고, `dir +1` 은 '짐이 올라간다' 는 뜻이다. 줄을 받는 칸은 `cell.ropeIn === true` (`ports` 함수의 세 번째 인자도 같다)이므로 막대 대신 줄을 이어 그린다. `bucket_well`, `crane_hook` 은 둘 다 지원한다. 막대로 밀어야 하는 부하(`sliding_gate`)에는 줄을 잇지 않는다.
- 부품마다 그릴 수 있는 범위는 x −15…215, y 0…200. 움직이는 막대는 칸 밖으로 나가도 된다.
- `axis: 'v'` 인 회전이 들어오면 엔진이 칸을 '위에서 본 모습' 카드로 바꾸고 받침(`K.stand`)을 숨긴다. 보통은 신경 쓸 것이 없다.
- lin/recip 신호의 `axis: 'v'` 는 위아래로 움직이는 막대다(벨 크랭크 출력). 연결 막대가 통째로 오르내린다.

`update(t, inSig, outSig, state)` 는 매 프레임 불린다(작동 전에도 `t = 0` 으로 1회).

| state | 뜻 |
| --- | --- |
| `in`, `out` | 지금의 위치 값. **이 값으로만** 움직인다(`t` 로 각도를 계산하지 말 것 — 속도비가 틀어진다) |
| `phase`, `outPhase` | 들어오는/나가는 왕복의 위상 |
| `mode` | `'idle'` 멈춤, `'run'` 움직이는 중 |
| `ok` | 기계 전체가 성공했는가(톱밥, 불꽃 같은 성공 효과에) |
| `show` | 바로 이 칸에서 실패했을 때 종류(`'slip'` 이면 헛도는 모습 등). 평소 `''` |
| `p` | 부하 전용: 직선 부하의 진행도 0→1 (반대 방향이면 살짝 음수, `leak` 이면 올라갔다 내려옴) |
| `lo`, `hi` | 부하 전용: 왕복 입력의 최소·최대 |
| `dt`, `mem` | 프레임 시간(초), 이 칸 전용 빈 객체 |

`outSig` 는 실패한 칸에서는 정상일 때의 값 대신 들어온 신호일 수 있다. `inSig`/`outSig` 가 `null` 일 수 있으니 `draw` 에서 읽을 때 확인한다.

## 3. 그리기 도구 `G507.kit` (K)

`p` = 부모 그룹. 색은 `K.C` 만 쓴다: `ink brass brassD steel steelD wood woodD red redL teal tealL tealD paper rope green bad water waterL stone stoneD skin hole belt fire steam`.
**입력 쪽은 빨강(redL/red), 출력 쪽은 황동(brass/brassD)** 으로 칠한다. 외곽선은 ink 2~2.5.

| 함수 | 설명 |
| --- | --- |
| `group(p, x, y)` / `place(n, x, y, 각)` | 그룹 만들기 / 옮기고 돌리기(라디안) |
| `circle(p,x,y,r,fill,extra)` `ellipse(p,x,y,rx,ry,…)` `rect(p,x,y,w,h,fill,rx,extra)` `path(p,d,fill,extra)` `label(p,x,y,글,extra)` | 기본 도형. `extra` = SVG 속성 |
| `el(이름,속성,p)` `set(n,속성)` | 그 밖의 SVG |
| `gear(p,{x,y,m,N,fill,dark,hub})` → `{r,N,x,y,g,turn(각)}` | 정면 기어. 피치 반지름 `m·N/2`. **맞물리는 기어는 m 이 같고 중심 거리 = r1 + r2** |
| `mesh(A, a, B)` | A 의 각이 a 일 때 맞물린 B 의 각(이까지 맞음). `B.turn(K.mesh(A, a, B))` |
| `ringGear(p,{x,y,m,N,rim})`, `innerMesh(A, a, ring)` | 안쪽 이 기어와 그 각 |
| `rack(p,{m,from,to,x0,h,up})` | 톱니 막대 그룹. 피치선이 y=0, 이의 중심이 `x0 + k·π·m` |
| `pulley(p,{x,y,r})` → `turn` / `belt(p,A,B,{cross,w})` → `move(길이)` | 풀리 / 벨트. 길이 = 첫 풀리 각 × r |
| `flatPulley` `flatGear` `bevelSide` | 옆·비스듬히 본 세로축 풀리·기어·베벨 |
| `rod(p,{w,color})` → `to(x1,y1,x2,y2)` / `shaft(p,x1,y1,x2,y2,w)` / `spinShaft(…)` → `turn(각)` | 움직이는 막대 / 고정 축 / 겉줄무늬가 도는 축 |
| `pipe(p, d, {w, fluid, mark})` → `flow(거리)` / `rope(p)` → `set(d)` | 관(물·증기가 흐름) / 줄 |
| `rotArrow(p,x,y,r,시작°,도는°,색,점선)` `flatArrow(p,x,y,r,dir,색,점선)` `arrow(p,x1,y1,x2,y2,색,점선)` | 방향 화살표. 목표는 초록 점선 |
| `stand(p,x,y,바닥y,w)` `person(p,x,바닥y,옷색,배율)` `arm(p,어깨x,어깨y,팔길이)` → `to(손x,손y)` | 받침, 사람, 팔 |
| `clip(p,x,y,w,h)` | 그 사각형 안에서만 보이는 그룹 |
| `particles(p,개수,색,r,function(u,i){return [x,y]},빠르기)` → `update(t, 켜기)` | 물방울·불꽃·톱밥 |
| `clamp ease mod toPath gearPoints hub PI TAU` | 계산 도우미 |

## 4. 완성 예: 드럼과 밧줄 (`winch_drum`)

회전 → 줄을 감아 당김. 드럼이 1rad 돌면 줄이 반지름 24px 만큼 움직인다. 그림과 `motion` 이 같은 `R` 을 쓴다.

```js
// example:part
(function (G) {
  'use strict';
  var K = G.kit, C = K.C, sig = G.sig, R = 24;
  G.registerPart({
    id: 'winch_drum', name: '드럼과 밧줄', cat: 'screw',
    desc: '도는 드럼이 밧줄을 감아요. 회전을 줄을 당기는 직선 운동으로 바꿔요.',
    accepts: ['rot', 'interm'],
    transform: function (s) { return sig(s, { kind: 'lin', axis: 'h' }); },   // 방향·빠르기·힘은 그대로
    motion: function (x) { return x * R; },                                    // 감긴 길이
    ports: { in: { x: 90, y: 110 }, out: { x: 164, y: 110 + R, link: 'rope' } }, // 시계 방향이면 아래쪽 줄이 드럼 쪽으로 감긴다
    draw: function (cell) {
      var g = cell.g;
      K.stand(g, 90, 110, 200, 20);
      var drum = K.group(g);
      K.circle(drum, 0, 0, 46, C.redL);                                        // 입력 쪽 = 빨강
      K.circle(drum, 0, 0, R, C.brass);
      K.path(drum, 'M0 -30V-42', 'none', { 'stroke-width': 4 });               // 도는 것이 보이게 표시를 넣는다
      K.hub(drum, 8);
      var line = K.rope(g);
      return { update: function (t, inSig, outSig, state) {
        K.place(drum, 90, 110, state.in);                                      // 각도는 state.in 그대로
        line('M90 ' + (110 + R) + 'H164');                                     // 줄의 움직임(매듭)은 엔진의 연결부가 보여 준다
      } };
    }
  });
})(window.G507);
```

`movementNo` 는 도감에서 제목을 확인한 뒤 넣는다. 찾지 못하면 적지 않는다(레벨의 `movementNo` 는 필수).

## 5. 부하

```js
// example:load
(function (G) {
  'use strict';
  var K = G.kit, C = K.C;
  G.registerLoad({
    id: 'clock_hand', name: '시곗바늘',
    need: { kind: 'rot', axis: 'h', dir: 1, speedMax: 1 },    // 기본 조건. 레벨의 need 가 항목별로 덮어쓴다
    // travel: 104,                                           // lin 부하만: 끝까지 가는 데 필요한 입력 거리(px)
    ports: { in: { x: 170, y: 140 } },                        // 기본 (20,150). 340×300, 바닥 y=300
    draw: function (cell) {
      var g = cell.g, i;
      K.path(g, 'M150 240L120 298H220L190 240Z', C.woodD);
      K.circle(g, 170, 140, 112, C.paper, { 'stroke-width': 6 });
      for (i = 0; i < 12; i++) K.path(g, 'M0 -100V-88', 'none', { transform: 'translate(170 140) rotate(' + i * 30 + ')', 'stroke-width': 4 });
      var hand = K.group(g);
      K.path(hand, 'M-5 14L-3 -84H3L5 14Z', C.red);
      if (cell.need.dir) K.rotArrow(g, 170, 140, 126, cell.need.dir > 0 ? -62 : -118, 52 * cell.need.dir, C.green, true);
      return { update: function (t, inSig, outSig, state) { K.place(hand, 170, 140, state.in); } };
    }
  });
})(window.G507);
```

- `need`: `{ kind (문자열 또는 배열), dir, axis, speedMin, speedMax, forceMin, traits: [] }`. 실패 이유는 공통 검사기가 종류 → 꺾인 축 → 축 → 방향 → 힘 → 빠르기 → 성질 순서로 하나만 만든다. 특별한 조건만 `check: function (s, need) { return { ok: true } 또는 { fail, show }; }` 로 더한다.
- `traits` 이름: `held oneWay selfLock noSlip smooth valved safe switchable steady drop uniform quickReturn short`. `selfLock` 은 `held` 조건도 만족한다. 꺾인 축(`bent`)은 부하가 언제나 거부한다.
- `dir` 은 `recip`·`osc` 에서는 검사하지 않는다.
- 직선 부하는 큰 움직임을 `state.p`(0→1) × 거리로, 연결 막대는 `state.in` 으로 그린다. 반대 방향 실패에서 `p` 는 살짝 음수다.
- 왕복 부하는 `state.in` 을 그대로 쓰고, '가장 낮은 자세' 는 `state.lo` 로 맞춘다(`stamp_hammer` 참고).
- 가로축·세로축을 모두 지원하면 `cell.inSig.axis` 로 나눠 그리고 `ports` 를 함수로 쓴다(`turntable`, `drill`, `grindstone`).
- 부하는 장면의 주인공이다. 340×300 을 채워 크게, 성공했을 때 재미있는 변화(문이 열리면 학생이 인사)를 넣는다.

동력원은 `registerSource({ id, name, signal, ports: { out }, motion, draw })`, 160×200. `state.out` 으로 움직인다. 동력원의 `motion(q, ctx)` 에서 q 는 속도 1 인 축이 돈 각이다(생략하면 신호대로).

## 6. 레벨

```js
{ id: 42, band: 3, title: '느리고 힘센 통나무 톱', category: '복합 기구',
  story: '…', goal: '…',
  source: 'motor',                                   // sourceTraits: ['bent'] → 꺾인 축, sourceSignal: { speed: 4 } → 값 바꾸기(선택)
  chain: [{ slot: 'a' }, { part: 'flywheel' }, { slot: 'b' }],   // 칸 1~5개
  load: 'saw', look: 'board',                          // (선택) 부하의 그림 변형. 아래 설명
  need: { forceMin: 3 },                // 부하 기본 need 에 항목별로 덮어쓴다. 없애려면 null: { dir: null }
  tray: ['gear_reduce', 'crank_slider', 'gear_increase'],         // 같은 부품이 2번 필요하면 2번 적는다
  solution: { a: 'gear_reduce', b: 'crank_slider' },
  hint: '…', explain: '…', movementNo: 92, baseScore: 200 }
```

**부하 그림 변형 `look`**: 같은 부하를 여러 이야기에 쓸 때 레벨에 `look` 을 적으면 부하의 `draw` 가 `cell.level.look` 을 읽어 장식만 바꿔 그린다(움직임·포트·목표 화살표·판정은 같다). 아이콘처럼 `level` 이 `null` 이면 기본 그림이다. 부하 정의의 `looks: { 이름: '표시 이름' }` 은 작업대 이름표와 실패 메시지에 쓰는 이름을 바꾼다. 이야기와 그림이 어긋나지 않게 새 레벨을 만들 때 확인한다.

| 부하 | 쓸 수 있는 `look` |
|---|---|
| `turntable` (세로축) | `carousel`(기본 그림) · `pottery` 도자기 진열대 · `cake` · `choco` 초콜릿 틀 · `paint` 곰 인형 색칠 · `dolls` 인형 색칠 |
| `fan` | `desk` 선풍기(기본 그림) · `vent` 벽 환풍기 |
| `crane_hook` | `piano` · `stone` |
| `stamp_hammer` | `mortar` 곡식 방아 · `tteok` 떡방아 · `forge` 모루 · `wheel` 기차 바퀴 단조 |
| `saw` / `drill` | `board` 얇은 나무판 / `steel` 쇠판 |
| `press_plate` / `punch` | `can` 깡통 / `leather` 가죽 허리띠 |
| `water_tank` / `elevator` | `roof` 옥상 / `mine` 광산 · `cargo` 화물 |

검사: `node scripts/game507/check-levels.mjs` (`-v` 모든 실패 이유와 부품 번호, `--level=42` 하나만). 대표 정답이 아닌 조합이 통과하면 그것도 정답이다 — 의도와 다르면 `need` 를 조이거나 `tray` 를 바꾼다.

## 7. 할 일과 하지 말 일

- 한다: 속도비·방향·맞물림을 실제와 같게. `motion` 과 그림에 같은 치수를 쓴다. 도는 것에는 도는 것이 보이는 표시(허브의 금, 점)를 넣는다.
- 한다: 이름·설명·실패 이유는 중학생이 읽는 쉬운 '-요' 말투.
- 한다: 새 부품마다 작동 전, 작동 중, 실패를 1100px 과 390px 에서 눈으로 확인한다. 아이콘은 `draw` 로 자동으로 만들어지므로 작게 줄여도 알아볼 수 있게 그린다.
- 하지 않는다: `Math.random()`, `Date`, 타이머, 전역 변수, 외부 이미지, `<defs>` 의 고정 id(잘라내기는 `K.clip`).
- 하지 않는다: 칸과 칸 사이 연결부를 부품에서 그리기, 다른 칸의 DOM 건드리기.
- 하지 않는다: 도감 제목과 맞지 않는 `movementNo`.
- CSS 를 더할 때는 `css/engine.css` 에 `eng-` 접두사로.
