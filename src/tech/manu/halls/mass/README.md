# 대량 생산의 관(`mass`) — 구역 껍데기 약속

관 주인은 방, 첫째 구역(A), ★ 조립 작업장, 퀴즈를 지었다.
나머지 구역은 껍데기로 먼저 놓아 두었다. 둘째 b/, 셋째 c/, 넷째 d/의 전시대 자리·받침·등록이 들어 있다.
구역 작업자가 이 약속만 지키면 서로 부딪히지 않고 자기 전시대를 채울 수 있다.
겉모습은 흐름 작업 공장이다. 바닥은 콘크리트(노란 통로 선)이고, 벽은 콘크리트 블록 위 골 강판과 띠 창이며, H 강 기둥이 철골 보를 받친다. 천장은 톱니 지붕(유리 채광)이다.
천장 가까이 **걸이 컨베이어**가 방을 한 바퀴 돈다(레일 x −25.2 ~ 27.2, z ± 1.05, y 4.6). 동쪽 끝의 전동기가 큰 사슬 바퀴를 돌리고, 사슬이 걸이를 끌어 차 몸체를 나른다(몸체 아랫면 y 3.36).

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문을 짓고 구역을 짓는 차례를 정한다. 정적 묶음을 합치고 천장을 숨기고, 빈 점 조명으로 체험 진입 멈춤을 막는다 |
| `zone.ts` | 주인 | 방 크기, 구역 경계, 걸이 컨베이어 자리, 조립 작업장 자리, **전시대 14개 자리(SLOTS)**, `Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(14 전시대 글, 여섯 물음, 체험 글, 퀴즈)와 M2 번호 주석. 작업자는 읽기만 한다(고칠 것은 주인에게 보고) |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·창 도우미, `shellStation`·`Exp`·`Part`·`StationBuilder`·`Marker`·`Timeline`·`setHook` |
| `room.ts` | 주인 | 벽·기둥·톱니 지붕·높은 등, 걸이 컨베이어(레일·사슬·걸이·차 몸체·사슬 바퀴·전동기), 천장 구역 표지, 바닥(구역색·통로 선·화살표·작업장 앞 빗금), 주제 띠, 소품, 패널 |
| `a/` | 주인 | 첫째 구역 「선철에서 강철로」: `mass-steel-why`, `mass-bessemer`, `mass-bessemer-blow`, `mass-steel-after`. 공용 틀은 `a/base.ts` |
| `line/` | 주인 | ★ `mass-line-game` 「조립 라인 맞추기」. 조립 작업장 겉모습(칸막이·간판·평벨트 컨베이어·작업대·장난감 차·그림판)과 네 단계 체험 |
| `b/` | 작업자 | 둘째 구역 「쇠와 플라스틱을 모양 지어요」: `mass-shape`, `mass-weld`, `mass-plastic` |
| `c/` | 작업자 | 셋째 구역 「흐름으로 많이 만들어요」: `mass-line-why`, `mass-line-build`, `mass-quality`(★ 작업장은 주인 몫) |
| `d/` | 작업자 | 넷째 구역 「우리 땅의 제철소와 견줌」: `mass-korea-steel`, `mass-compare`, 주인이 지어 둔 `mass-quiz`(`d/quiz.ts`) |

`a/base.ts` 의 `converterProfile(r, h, wall)` 는 서양배 모양 전로의 옆선(LatheGeometry 점)을 돌려준다. `mass-compare` 에서 전로가 필요하면 같은 꼴을 써도 된다.

## 자리(zone.ts)

- 방 크기는 60 × 26 × 7.5 m이고 가운데가 [0, 0]이다. 북쪽이 −z, 남쪽이 +z다.
- 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다. 서쪽 문은 기계와 공장의 관(`machine`)으로, 동쪽 문은 반도체와 자동화의 관(`chip`)으로 간다(닫혀 있으면 로비).
- 구역 x:
  - 들어가는 곳 −30 ~ −26
  - A −26 ~ −9
  - B −9 ~ 2
  - C 2 ~ 19
  - D 19 ~ 30
- 전시대 자리는 `SLOTS[id]` = `{ id, pos: [x, z], r, yaw, zone, owner, plinth }` 이다.
  - `pos` 는 전시물(받침)의 가운데다.
  - `r` 은 전시물과 소품이 차지해도 되는 반지름이다. **r 밖으로 나가지 않는다.**
  - `yaw` 는 전시물 앞면이 보는 방향이다. 북쪽 줄은 0(남쪽 통로를 봄), 남쪽 줄은 π(북쪽 통로를 봄)다.
  - `plinth` 는 껍데기 받침의 꼴이다(`round`·`box`·`wall`). 작업자가 바꿔도 된다. `plinthFor(c, slot)` 가 그 꼴대로 받침을 짓고 윗면 높이를 돌려준다. **전시물 윗면 y 는 이 반환값을 쓴다.**
- 자리 표:

| id | pos | zone | plinth | 주인 |
|---|---|---|---|---|
| mass-steel-why | [−22.4, −7.4] | A | box | 주인 |
| mass-bessemer | [−19.2, 7.4] | A | box | 주인 |
| mass-bessemer-blow | [−15.6, −7.4] | A | box | 주인 |
| mass-steel-after | [−12.2, 7.4] | A | box | 주인 |
| mass-shape | [−6.0, −7.4] | B | box | 작업자 |
| mass-weld | [−3.4, 7.4] | B | box | 작업자 |
| mass-plastic | [−0.9, −7.4] | B | box | 작업자 |
| mass-line-why | [4.6, −7.4] | C | box | 작업자 |
| mass-line-build | [8.6, 7.4] | C | box | 작업자 |
| mass-line-game | 작업장 [10.6, −6.4] | C | wall | 주인(★) |
| mass-quality | [16.4, −7.4] | C | box | 작업자 |
| mass-korea-steel | [22.4, −7.4] | D | box | 작업자 |
| mass-compare | [23.4, 7.6] | D | box | 작업자 |
| mass-quiz | [27.2, −6.6] | D | round | 주인 |

- 지킬 빈자리(주인 몫이라 물체·충돌을 두지 않는다):
  - 가운데 통로 z −2.4 ~ 2.4. 바닥 그림(노란 선·화살표)만 있고 충돌은 없다.
  - 천장 y > 3.2, |z| < 1.8: 걸이 컨베이어와 차 몸체가 지나간다. 키 큰 전시물도 이 안으로 들어오지 않는다.
  - 천장 구역 표지: 각 구역 가운데 x, y 4.1 ~ 5.3, z 2.2 ~ 6.2.
  - 바닥 주제 띠: 구역 경계 x ± 0.7.
  - 구역 입구 패널: 경계 x + 0.85 언저리, z 9.0 ~ 11.8.
  - 들어가는 글: [−26.9, 5.0](문 정면을 비켜 남쪽).
  - 벽에서 1 m 안(|z| > 12), 문 앞(|x| > 28.4 이고 |z| < 3).
  - 조립 작업장 블록 x 7.4 ~ 13.8, z −12.9 ~ −7.9. 그 앞 1.5 m는 작업장 들어가는 자리다(바닥 빗금).
  - 벽 패널: 북쪽 벽 x −18.0(첫째 구역 여섯 물음), 18.0(셋째 구역 여섯 물음) / 남쪽 벽 x 0.0(재료의 줄기) / 동쪽 벽 z 5.4(걸이 컨베이어 안내). 나가는 패널은 동쪽 벽 z −5.0이다.
- 이미 놓인 소품(이름표 없음, 충돌 있음):

| 소품 | 자리 |
|---|---|
| 강판 코일 셋 | [−23.6 ~ −21.3, 11.6] |
| 플라스틱 알갱이 자루(깔판 둘) | [−6.6 ~ −5.2, −11.8] |
| 부품 상자 선반 | [13.6, 12.15] |
| 강판 더미 | [26.2, −11.7] |

## 전시대 짓는 함수 꼴

```ts
// a/steelWhy.ts 처럼 전시대마다 한 파일
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, ... } from '../common';
import type { Slot } from '../zone';
import { SHAPE, STATIONS } from '../data';

export function build(c: Ctx, slot: Slot, tags: TagBag): Part {
  const top = plinthFor(c, slot, c.M.glowB);        // 받침(정적 묶음), 윗면 y
  // 움직이지 않는 것 → c.statics.add(...)  (관 index 가 끝에 재질별로 합친다)
  // 움직이는 것   → c.kit.root.add(...)   (한 묶음 안 부품은 rigid([묶음]) 로 한 메시로)
  tags.add(SHAPE.title, [x, top + 1.6, z], { yaw: slot.yaw, color: B_COLOR });   // 이름표는 모아서 한 판
  const exp = new Exp({ title, line, desc, view, build: (x, p) => { ... }, after: (x, p) => infoInto(p, STATIONS[slot.id], B_COLOR) });
  c.kit.station({ id: slot.id, title: SHAPE.title, pos: [...], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, experience: exp, desc: STATIONS[slot.id].desc });
  return { update(dt, t) { ... }, dispose() { exp.exit(); } };
}
```

- **전시대 하나에 `c.kit.station` 은 한 번만 부른다.** id 는 `slot.id` 그대로 쓴다. 진행 집계와 수첩이 이 id 를 센다. `extra` 전시대는 만들지 않는다.
- 다 지었으면 구역 `x/index.ts` 의 `BUILT` 표에 한 줄을 넣는다(`'mass-shape': build`).
- 표에 없는 자리는 `shellStation(c, slot, tags)` 이 채운다. 들어가는 것은 받침, 제목 이름표, 사진 액자(사진 표에 있을 때), 설명 카드(여섯 물음·함께 알아 둘 것·사진 칸)다.
- 구역 index 의 꼴은 바꾸지 않는다.
  - `buildZoneB(c: Ctx): Zone` 이 `slotsOf('B')` 를 돌며 `BUILT[id]` 나 `shellStation` 을 부른다.
  - 셋째 구역 index 는 `mass-line-game` 자리를 건너뛰고 `buildLineShop` 을 부른다. 이 줄은 지우지 않는다.
  - 끝에서 `tags.flush(c.kit.root, 'ms:b:tags')` 와 `zoneOf(parts, 전시대 수)` 를 부른다.
- 구역마다 정적 묶음이 따로 있다(`makeCtx(kit, 'ms:b', c.P)`). 재질 모음은 함께 쓰므로 같은 이름 = 같은 재질이다.
- 퀴즈(`mass-quiz`)는 `kit.station({ ..., quiz: QUIZ.items })` 로 등록해 두었다(d/quiz.ts). 문제와 정답 자리는 data.ts 그대로다.
- 재질 이름은 `ms:` 로, 이 관 전용 CSS 클래스는 `ms-` 로 시작한다(`MS_CSS`, `ensureCss()`). 전역 `.mk-btn.is-on` 은 쓰지 않고 `.mk-btn.ms-on` 을 쓴다.
- 오개념 주지 않기: 벨트는 넓은 면이 풀리·드럼 테를 감싼다(폭 방향 = 축 방향). 흐름(쇳물·차·재료)은 처음부터 끝까지 잇는다. 움직이는 것은 무엇이 돌리는지 보이게 한다. 축 끝면은 통 앞면과 겹치지 않게 조금 튀어나오게 한다.

## 공통 도우미(common.ts)

- 색:
  - 관 색 `MS_COLOR`(강철 청회색)·`MS_2`.
  - 구역색 `A_COLOR`(쇳물 주황)·`B_COLOR`(파랑)·`C_COLOR`(노랑)·`D_COLOR`(초록). `ZONE_COLOR`·`ZONE_GLOW` 로도 고를 수 있다.
  - `MOLTEN`(쇳물)·`FLAME`(불꽃)·`SKY`.
- 재질 `c.M`: 콘크리트, 강판, 철골 칠, 무쇠, 강철, 크롬, 내화 벽돌, 쇳물, 달군 쇠, 슬래그, 석탄, 철광석, 칠(노랑·빨강·파랑·초록), 고무, 컨베이어 띠, 플라스틱, 알루미늄, 놋쇠, 구리, 나무, 유리, 종이, 받침 빛 띠(`glowA` ~ `glowD`) 등.
- 짓기:
  - `addStatic`, `roundPlinth`, `boxPlinth`, `plinthFor`, `collapseKeep`, `rigid`.
  - `light`: 그림자는 주인만 쓴다. 작업자는 `shadow` 를 쓰지 않는다.
  - `tag`, `tagSheet`, `TagBag`, `canvasTex`, `Board`, `rod`, `placeRod`, `disposeTree`, `hangPhoto`.
- 창:
  - `Exp`, `infoExp`.
  - `infoInto`: 여섯 물음 카드, 함께 알아 둘 것, 사진 칸, 더 보기를 넣는다.
  - `ensureCss`, `el`, `btn`, `row`.
  - `resultLine`: ok 는 성공, bad 는 실패 까닭, info 는 안내다.
  - `levelRow`(쉬움/보통), `pickOn`, `fitView`, `focusFit`, `slotView`.
  - `Marker`: 잘못된 곳을 붉은 고리로 짚는다(실패 때 모형 반응). `Timeline`: 차례로 부르기(시범 보기).
  - `setHook(이름, 값)`: 개발 모드에서만 `window[이름]` 에 검증용 상태를 단다.
- 꼬리표:
  - `src/tech/shared/note.ts` 의 `noteEl('exp')`(체험용 숫자예요), `noteEl('simple')`(단순하게 그린 모형이에요), `noteEl('size')` 등을 쓴다.
  - 꼬리표 글은 NOTE 에 있는 것만 쓴다.
- 사진: `photosInto(parent, id)` 가 `src/tech/manu/photos.ts` 의 사진 표에서 그 전시대 사진만 넣는다.

## 화면 글 규칙

- 글은 모두 data.ts 에서 가져온다. 숫자와 이름은 값 표(`docs/tech-values-manu-2.md`, M2-098 ~ M2-190)의 「채택」 줄만 쓰고, 주석에 M2 번호를 단다. 판정(`docs/tech-museum/_rulings.md`)이 초안보다 앞선다.
- 회사·기관 이름은 값 표 채택 줄(출처·비고 포함)에서 확인된 것만 쓴다(포드 자동차 회사, 하이랜드파크 공장, 포스코, 포항제철소, 과학박물관). 홍보처럼 읽히는 문장은 쓰지 않는다.
- 로고, 상표 그림, 인물 얼굴, 정치·종교·전쟁·무기 이야기는 쓰지 않는다. 사고·다치는 장면도 없다. 「세계 최초」 같은 말 대신 「초기의」「한 예」로 쓴다.
- 베서머의 「30분」 주장(M2-107)은 쓰지 않는다. 베이클라이트 이름은 한 번만 쓰고 나머지는 「페놀 수지」로 쓴다.
- 주제 띠와 구역 입구에는 연도를 쓰지 않는다.
- 「~해요」체로 쓴다. 영문자는 단위(mm·m·%)만 쓴다. 「준비 중」 같은 안의 사정은 화면에 쓰지 않는다.
- `node scripts/tech-banned-words.mjs src/tech/manu/halls/mass` 를 통과해야 한다. 글 자리 표시도 한글로 쓴다(`{값}`, `{번}` 등).

## ★ 조립 작업장(line/)

- 작업장 안에서 바로 체험한다(전용 장면으로 옮기지 않는다). 그래서 진입 때 새 재질을 엮지 않는다.
- 평벨트 컨베이어(x 8.0 ~ 13.2, z −9.7, 윗면 y 0.9): 동쪽이 구동 드럼(축 뒤 끝에 전동기), 서쪽이 따라 도는 드럼. 띠는 차가 띠 위를 갈 때 돌고, 드럼은 ω = v / R 로 돈다.
- 작업대(최대 8)·일꾼 모형·버퍼 받침·장난감 차(차대·바퀴·기관·몸체·칠)는 InstancedMesh 이다. 차는 끝낸 작업의 부품만 보인다.
- 네 단계: 1 작업 나누기(덜 놓음 → 작업대 3대 이하 → 차례 어김 → 5분 넘침 → 작업대 6대 이상 → 성공) · 2 컨베이어 빠르기(병목보다 빠름 / 5분보다 느림 / 맞음) · 3 흔들림 ±20%와 버퍼 2칸(늘 5·5·4·3분 기본 줄, 같은 차는 같은 만큼 흔들리게 해 40일 평균으로 견줌: 없음 11.2대 → 있음 11.9대; 흔들림 없음 / 버퍼 없음 / 버퍼 있음) · 4 병목 풀기(목표 18대, 병목 아닌 곳 / 나아짐 / 성공).
- 검증 훅 `window.__massLine`: `state()`, `fast()`, `stageTo(i)`, `level(i)`, `answerCycle(i)`, `answerCount(i)`, `setN(n)`, `pick(t)`, `place(i)`, `fillDefault()`, `fillJson(s)`, `check()`, `setPace(v)`, `run()`, `setJitter(0|1)`, `setBuffer(0|1)`, `select(i)`, `worker()`, `split()`, `reset4()`, `demo()`.

## 그리기 호출

- 관 전체가 250 아래를 목표로 하고 300 을 넘지 않는다. 밝은 모드와 어두운 모드, 위에서 본 것과 눈높이 모두 잰다.
- 정적인 것은 `c.statics` 에, 이름표는 `TagBag` 에 모으고, 움직이는 부품만 따로 둔다. 사진 액자 하나는 그리기 호출 약 4 이다.
- 검증 촬영은 `scripts/tech-mass-verify.mjs` 로 한다. 그림은 `shots/tech/mass-*` 에 나온다.
  - `node scripts/tech-mass-verify.mjs "stations|sweep|shot:top0"` — 전시대 수, 여러 시점 그리기 호출 최대, 위에서 본 그림.
  - ★ 상태는 `window.__massLine.state()`(`eng`), 첫째 구역 체험은 `HOOK=__msA`.
