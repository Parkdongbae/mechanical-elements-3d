# 하늘의 관(`sky`) — 구역 껍데기 약속

관 주인은 방, 첫째 구역(A), ★ 바람 굴 시험실을 지었다.
나머지 구역은 껍데기로 먼저 놓아 두었다. 둘째 b/, 셋째 c/, 넷째 d/의 전시대 자리·받침·등록이 들어 있다.
구역 작업자가 이 약속만 지키면 서로 부딪히지 않고 자기 전시대를 채울 수 있다.
겉모습은 격납고와 활주로다. 벽은 골함석이고 위쪽에 창 띠가 둘린다. 파란 H형 기둥이 서고, 천장은 둥근 트러스 아치와 형광등이다.
천장에는 열기구·글라이더·복엽기 모형이 매달려 있다. 가운데로 활주로(가장자리 등, 문턱 무늬, 가운데 점선)가 지나간다.

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문을 짓고 구역을 짓는 차례를 정한다. 정적 묶음을 합치고 천장을 숨긴다 |
| `zone.ts` | 주인 | 방 크기, 구역 경계, 시험실 자리, **전시대 14개 자리(SLOTS)**, `Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(14 전시대 글, 여섯 물음, 체험 글, 퀴즈)와 T2·R 번호 주석. 작업자는 읽기만 한다(고칠 것은 주인에게 보고) |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·창 도우미, 힘 화살표 `Arrow`, `shellStation`·`Exp`·`Part`·`StationBuilder` |
| `room.ts` | 주인 | 벽·창 띠·기둥·아치 천장, 바닥(구역색·활주로·유도선), 연도 띠, 매단 모형, 소품, 패널 |
| `a/` | 주인 | 첫째 구역 「공기보다 가벼운 풍선」: `sky-balloon`(`a/balloon.ts`), `sky-balloon-lift`(`a/lift.ts`) |
| `wing/` | 주인 | ★ `sky-wing-test` 날개 바람 시험. 흐름 계산(`sim.ts`), 시험실 겉모습과 움직이는 것(`booth.ts`), 체험(`index.ts`) |
| `b/` | 작업자 | 둘째 구역 「날개로 나는 길」: `sky-glider`, `sky-wright-tunnel`, `sky-wright-flyer` |
| `c/` | 작업자 | 셋째 구역 「나는 힘과 조종」: `sky-control` (★ `sky-wing-test` 는 주인 몫이라 c/ 가 건너뛴다) |
| `d/` | 작업자 | 넷째 구역 「더 멀리 더 빠르게」: `sky-engine`, `sky-helicopter`, `sky-airliner`, `sky-airport`, `sky-korea`, `sky-compare`, 주인이 지어 둔 `sky-quiz`(`d/quiz.ts`) |

`wing/sim.ts` 의 `cl(shape, 받음각)`·`cd`·`traceAll`(날개 둘레 흐름선)은 글라이더(`sky-glider`)나 조종(`sky-control`)에서 가져다 써도 된다.
양력 계수는 받음각 약 10도까지 곧게 커지고, 15도(`STALL`)를 넘으면 줄어든다(체험용 숫자). 고칠 것이 있으면 주인에게 알린다.

## 자리(zone.ts)

- 방 크기는 60 × 26 × 8.4 m이고 가운데가 [0, 0]이다. 북쪽이 −z, 남쪽이 +z다.
- 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다. 서쪽 문은 자동차의 관으로, 동쪽 문은 우주의 관으로 간다(닫혀 있으면 로비).
- 구역 x:
  - 들어가는 곳 −30 ~ −26
  - A −26 ~ −13
  - B −13 ~ 1
  - C 1 ~ 12
  - D 12 ~ 30
- 전시대 자리는 `SLOTS[id]` = `{ id, pos: [x, z], r, yaw, zone, owner, plinth }` 이다.
  - `pos` 는 전시물(받침)의 가운데다.
  - `r` 은 전시물과 소품이 차지해도 되는 반지름이다. **r 밖으로 나가지 않는다.**
  - `yaw` 는 전시물 앞면이 보는 방향이다. 북쪽 줄은 0(남쪽 통로를 봄), 남쪽 줄은 π(북쪽 통로를 봄)다.
  - `plinth` 는 껍데기 받침의 꼴이다(`round`·`box`·`wall`). 작업자가 바꿔도 된다. `plinthFor(c, slot)` 가 그 꼴대로 받침을 짓고 윗면 높이를 돌려준다.
- 자리 표:

| id | pos | zone | plinth |
|---|---|---|---|
| sky-balloon | [−21.4, −7.4] | A | box |
| sky-balloon-lift | [−18.0, 7.2] | A | round |
| sky-glider | [−9.6, −7.4] | B | box |
| sky-wright-tunnel | [−6.4, 7.4] | B | box |
| sky-wright-flyer | [−3.0, −7.6] | B | box |
| sky-wing-test | 시험실 [6.0, −6.4] | C | wall, r 3.4 |
| sky-control | [6.6, 7.4] | C | round |
| sky-engine | [14.8, −7.4] | D | box |
| sky-helicopter | [15.2, 7.4] | D | round |
| sky-airliner | [19.6, −7.4] | D | box |
| sky-korea | [20.0, 7.4] | D | box |
| sky-airport | [24.2, −7.6] | D | box |
| sky-compare | [24.8, 7.6] | D | box |
| sky-quiz | [27.9, −7.0] | D | round, r 1.1 |

- 지킬 빈자리(주인 몫이라 물체·충돌을 두지 않는다):
  - 가운데 활주로 z −2.4 ~ 2.4. 바닥 그림과 가장자리 등만 있고 충돌은 없다.
  - 바닥 연도 띠: 구역 경계 x ± 0.7.
  - 구역 입구 패널: 경계 x ~ 경계 x + 1.2, z 8.8 ~ 12.0.
  - 벽에서 1 m 안(|z| > 12), 문 앞(|x| > 28.4 이고 |z| < 3), 천장 y > 5.4(구역 이름판 y 5.5, 매단 모형).
  - 바람 굴 시험실 블록 x 2.8 ~ 9.2, z −13 ~ −7.9. 그 앞 1.3 m는 전시대 자리다.
  - 들어가는 곳 안내판·지도: [−23.6, 0](통로 가운데).
  - 벽 패널: 북쪽 벽 x −24.0, −0.6 / 남쪽 벽 x −3.4, 9.6. 나가는 패널은 동쪽 벽 z −5.0이다.
- 이미 놓인 소품(이름표 없음):

| 소품 | 자리 |
|---|---|
| 바람 자루 | [28.3, 11.3] |
| 바퀴 고임목 둘 | x 28.2 · 28.9, z −11.7 |
| 바퀴 달린 정비 계단 | [−15.4, 11.3] |
| 나무 프로펠러(벽걸이) | 북쪽 벽 x −28 |
| 공구 수레 | [10.8, −11.4] |
| 바퀴 한 쌍 | [−9.6, 11.6] |
| 나무 상자 | [−28.4 · −27.6, 11.6] |
| 매단 열기구 · 글라이더 · 복엽기 | (−17, 6.35, 4.6) · (−6.2, 6.55, −4.8) · (18.4, 6.2, 4.4) |

## 전시대 짓는 함수 꼴

```ts
// a/balloon.ts 처럼 전시대마다 한 파일
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, ... } from '../common';
import type { Slot } from '../zone';
import { GLIDER, STATIONS } from '../data';

export function build(c: Ctx, slot: Slot, tags: TagBag): Part {
  const top = plinthFor(c, slot, c.M.glowB);        // 받침(정적 묶음)
  // 움직이지 않는 것 → c.statics.add(...)  (구역 index 가 끝에 재질별로 합친다)
  // 움직이는 것   → c.kit.root.add(...)
  tags.add(GLIDER.title, [x, top + 1.6, z], { yaw: slot.yaw, color: B_COLOR });   // 이름표는 모아서 한 판
  const exp = new Exp({ title, line, desc, view, build: (x, p) => { ... }, after: (x, p) => infoInto(p, STATIONS[slot.id], B_COLOR) });
  c.kit.station({ id: slot.id, title: GLIDER.title, pos: [...], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, experience: exp, desc: STATIONS[slot.id].desc });
  return { update(dt, t) { ... }, dispose() { exp.exit(); } };
}
```

- **전시대 하나에 `c.kit.station` 은 한 번만 부른다.** id 는 `slot.id` 그대로 쓴다. 진행 집계와 수첩이 이 id 를 센다. `extra` 전시대는 만들지 않는다.
- 다 지었으면 구역 `x/index.ts` 의 `BUILT` 표에 한 줄을 넣는다(`'sky-glider': build`).
- 표에 없는 자리는 `shellStation(c, slot, tags)` 이 채운다. 들어가는 것은 받침, 제목 이름표, 설명 카드(여섯 물음·함께 알아 둘 것·사진 칸)다.
- 구역 index 의 꼴은 바꾸지 않는다.
  - `buildZoneB(c: Ctx): Zone` 이 `slotsOf('B')` 를 돌며 `BUILT[id]` 나 `shellStation` 을 부른다.
  - 끝에서 `tags.flush(c.kit.root, 'sky:b:tags')` 와 `zoneOf(parts, 전시대 수)` 를 부른다.
- 퀴즈(`sky-quiz`)는 `kit.station({ ..., quiz: QUIZ.items })` 로 등록해 두었다(d/quiz.ts). 문제와 정답 자리는 data.ts 그대로다.
- 재질 이름은 `sky:` 로, 이 관 전용 CSS 클래스는 `sk-` 로 시작한다(`SK_CSS`, `ensureCss()`). 전역 `.mk-btn.is-on` 은 쓰지 않고 `.mk-btn.sk-on` 을 쓴다.

## 공통 도우미(common.ts)

- 색:
  - 관 색 `SKY_COLOR`·`SKY_2`.
  - 구역색 `A_COLOR`(주황)·`B_COLOR`(나무색)·`C_COLOR`(하늘색)·`D_COLOR`(보라). `ZONE_COLOR`·`ZONE_GLOW` 로도 고를 수 있다.
  - 힘 색: `LIFT`(양력·위로 뜨는 힘, 초록)·`DRAG`(항력, 붉은 주황)·`WEIGHT`(무게, 보라)·`THRUST`(추력, 노랑). 네 힘은 관 안 어디서나 이 색으로 그린다.
  - 그 밖에 `FLOW`(흐름선)·`HOT`·`COLD`(데운 공기·찬 공기)·`FIRE`·`TUBE`.
- 재질 `c.M`: 골함석 벽, 강철, 크롬, 하늘색 칠, 천(`cloth`·`clothRed`), 나무, 받침 빛 띠(`glowA` ~ `glowD`) 등.
- 짓기:
  - `addStatic`, `roundPlinth`, `boxPlinth`, `plinthFor`.
  - `light`: 그림자는 주인만 쓴다. 작업자는 `shadow` 를 쓰지 않는다.
  - `tag`, `tagSheet`, `TagBag`, `canvasTex`, `Board`, `rod`, `placeRod`, `disposeTree`.
  - `Arrow(color, 굵기, 머리 길이)`: `set(길이, 방향)`·`color(색)`. 힘 화살표에 쓴다. 가로 힘을 늘려 그리면 그 배율을 화면 글로 밝힌다(★ 참고: 「세 배로 늘려 그렸어요」).
- 창:
  - `Exp`, `infoExp`.
  - `infoInto`: 여섯 물음 카드, 함께 알아 둘 것, 사진 칸, 더 보기를 넣는다.
  - `ensureCss`, `el`.
  - `resultLine`: ok 는 성공, bad 는 실패 까닭, info 는 안내다.
  - `levelRow`(쉬움/보통), `pickOn`, `fitView`, `focusFit`, `slotView`.
  - `holdLamp(root, on)`: 체험 중 조명 수를 지킨다(셰이더를 다시 짓지 않게). `Exp` 가 들어갈 때·나올 때 알아서 부르고, ★ 은 직접 부른다.
- 꼬리표:
  - `src/tech/shared/note.ts` 의 `noteEl('exp')`(체험용 숫자예요), `noteEl('simple')`(단순하게 그린 모형이에요), `noteEl('calc')`(계산한 값이에요) 등을 쓴다.
  - 실속 각을 쓰는 화면은 data.ts 의 `STALL_NOTE` 를 함께 넣는다.
- 사진: `photosInto(parent, id)` 가 `src/tech/trans/photos.ts` 의 사진 표에서 그 전시대 사진만 넣는다.

## 화면 글 규칙(판정 docs/tech-text/trans/_rulings.md)

- 글은 모두 data.ts 에서 가져온다. 숫자와 이름은 값 표 `docs/tech-values-trans-2.md` 의 「채택」 줄만 쓰고, 주석에 T2·R 번호를 단다.
- 양력은 「날개가 공기의 흐름을 아래로 꺾어 그 반작용으로 위로 밀린다」로 설명한다. 「위아래 공기가 같은 때에 뒤에서 만나려고」 식의 설명은 쓰지 않는다.
- 실속은 「흐름이 날개 윗면에서 떨어져 양력이 갑자기 준다」로 쓰고, 엔진과 상관없다고 밝힌다. 사고·추락 장면은 그리지 않는다.
- 회사·상표·기종 이름, 군·무기 낱말, 맨 처음을 내세우는 꾸밈 말, 인물 초상은 쓰지 않는다. 사람은 이름·날짜·한 일만 쓴다.
- 「~해요」체로 쓴다. 영문자는 단위(km·m·kg·℃)만 쓴다. 「준비 중」 같은 안의 사정은 화면에 쓰지 않는다.
- `node scripts/tech-banned-words.mjs src/tech/trans/halls/sky` 를 통과해야 한다. 글 자리 표시도 한글로 쓴다(`{도}`, `{수}`, `{가}` 등).

## 그리기 호출

- 관 전체가 300 이하여야 한다. 밝은 모드와 어두운 모드, 위에서 본 것과 눈높이 모두 잰다.
- 지금 값(껍데기 상태, 1280×800):
  - 위에서 볼 때 159(밝게)·168(어둡게).
  - 눈높이 28~154(들어서는 자리 149·159).
  - ★ 체험 중 33~54, 첫째 구역 체험 중 31~49.
- 정적인 것은 `c.statics` 에, 이름표는 `TagBag` 에 모으고, 움직이는 부품만 따로 둔다.
- 검증 촬영은 `scripts/tech-sky-verify.mjs` 로 한다. 그림은 `shots/tech/skyv-*` 에 나온다.
  - ★ 상태는 개발 모드의 `window.__skyWing.state()` 로 본다(`fast` 로 배속, `set('alpha', 12)` 로 손잡이 값을 바꾼다).
  - 첫째 구역 상태는 `window.__skyBalloon.state()`·`window.__skyLift.state()` 로 본다(`jeval:__skyLift`).
