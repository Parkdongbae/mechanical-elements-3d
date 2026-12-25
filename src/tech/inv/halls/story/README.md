# 발명 이야기의 관(`story`) — 구역 약속

관 주인은 방, 첫째 구역(A), ★ 이야기 길(`story-note`), 퀴즈를 지었다.
나머지 전시대는 구역 작업자가 둘째 b/, 셋째 c/, 넷째 d/ 에 지었다. 전시대 11개가 모두 끝났다.
구역 작업자가 이 약속만 지키면 서로 부딪히지 않고 자기 전시대를 채울 수 있다.
겉모습은 책 속 전시실이다. 벽 아래는 책장 무늬, 위는 크림빛 종이 벽과 청록 「이야기 띠」다. 천장은 나무 보와 매단 전구 꼴 등이다.
바닥은 밝은 나무 널이고, 가운데 통로에 굽이치는 「이야기 길」(점선 발자국)과 「그래서 → 다음」 화살표가 그려져 있다.

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문을 짓고 구역을 짓는 차례를 정한다. 정적 묶음을 합치고, 천장을 숨기고, 빈 점 조명(`lampKeeper`)을 둔다 |
| `zone.ts` | 주인 | 방 크기, 구역 경계, **전시대 11개 자리(SLOTS)**, `Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(11 전시대 글, 여섯 물음, 체험 글, 퀴즈)와 값 번호 주석. 작업자는 읽기만 한다(고칠 것은 주인에게 보고) |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·창 도우미, `shellStation`·`Exp`·`Part`·`StationBuilder`·`Marker`·`Timeline`·`setHook` |
| `room.ts` | 주인 | 벽·천장·등, 바닥(구역색·이야기 길·화살표), 연도 띠, 구역 입구 판, 들어가는 글, 벽 패널, 나가는 길, 벽 사진 액자, 소품 |
| `a/` | 주인 | 첫째 구역 「우리 땅의 오래된 발명」: `story-type`, `story-rain`. 공용 틀은 `a/base.ts` |
| `note/` | 주인 | ★ `story-note` 「실패에서 발명으로: 붙였다 떼는 쪽지」 이야기 길 모형과 체험 |
| `b/` | 작업자 | 둘째 구역 「옷과 책상과 부엌과 방의 발명」: `story-small`, `story-zipper`, `story-can`, `story-bulb` |
| `c/` | 작업자 | 셋째 구역 「쓸모가 늦게 열린 발명」: `story-straw`, `story-velcro`(★ 이야기 길은 주인 몫) |
| `d/` | 작업자 | 넷째 구역 「우리 생활 속 발명」: `story-life`, 주인이 지어 둔 `story-quiz`(`d/quiz.ts`) |

## 자리(zone.ts)

- 방 크기는 56 × 24 × 6.5 m이고 가운데가 [0, 0]이다. 북쪽이 −z, 남쪽이 +z다.
- 이야기는 서쪽(−x)에서 동쪽(+x)으로 흐른다. 서쪽 문은 발명 기법의 관(`idea`)으로, 동쪽 문은 지식재산의 관(`right`)으로 간다(닫혀 있으면 로비).
- 구역 x: 들어가는 곳 −28 ~ −24 · A −24 ~ −14 · B −14 ~ 3 · C 3 ~ 19 · D 19 ~ 28
- 전시대 자리는 `SLOTS[id]` = `{ id, pos: [x, z], r, yaw, zone, owner, plinth }` 이다.
  - `pos` 는 전시물(받침)의 가운데다. `r` 은 전시물과 소품이 차지해도 되는 반지름이다. **r 밖으로 나가지 않는다.**
  - `yaw` 는 전시물 앞면이 보는 방향이다. 북쪽 줄은 0(남쪽 통로를 봄), 남쪽 줄은 π(북쪽 통로를 봄)다.
  - `plinth` 는 받침 꼴이다(`round`·`box`·`wide`). `plinthFor(c, slot)` 가 그 꼴대로 받침을 짓고 윗면 높이를 돌려준다(round 0.75 · box 0.8 · wide 0.5).

| 구역 | id | 제목 | pos | plinth | 주인 | 지금 |
|---|---|---|---|---|---|---|
| A | story-type | 금속 활자와 『직지』 | [−20.6, −6.6] | box | 주인 | 체험 끝 |
| A | story-rain | 측우기와 거중기 | [−17.2, 6.6] | box | 주인 | 체험 끝 |
| B | story-small | 작은 발명: 안전핀·지우개 달린 연필·종이 클립 | [−10.8, −6.6] | box | 작업자 | 체험 끝 |
| B | story-zipper | 지퍼 | [−7.2, 6.6] | box | 작업자 | 체험 끝 |
| B | story-can | 통조림과 따개 | [−3.4, −6.6] | box | 작업자 | 체험 끝 |
| B | story-bulb | 전구 | [0, 6.6] | box | 작업자 | 체험 끝 |
| C | story-straw | 주름 빨대 | [6.0, −6.6] | box | 작업자 | 체험 끝 |
| C | story-velcro | 찍찍이 | [9.0, 6.6] | box | 작업자 | 체험 끝 |
| C | ★ story-note | 실패에서 발명으로: 붙였다 떼는 쪽지 | [13.2, −7.2] | wide | 주인 | 체험 끝 |
| D | story-life | 우리 생활 속 발명과 생각해 보기 | [22.6, 6.6] | box | 작업자 | 체험 끝 |
| D | story-quiz | 발명 이야기의 관 퀴즈 | [24.4, −6.4] | round | 주인 | 끝 |

- 지킬 빈자리(주인 몫이라 물체·충돌을 두지 않는다):
  - 가운데 통로 z −2.4 ~ 2.4. 바닥 그림(이야기 길·화살표)만 있고 충돌은 없다.
  - 바닥 연도 띠: 구역 경계 x ± 0.5(z ± 11.3).
  - 구역 입구 판: 경계 x + 0.85, z 8.7 ~ 11.5(남쪽).
  - 들어가는 글: [−24.9, −4.3], z −5.65 ~ −2.95.
  - 벽에서 1 m 안(|z| > 11), 문 앞(|x| > 26.4 이고 |z| < 3), 천장 y > 4.0(매단 등 z ± 2.0, 구역 표지 y 4.55).
  - ★ 이야기 길 단: x 9.8 ~ 16.6, z −9.0 ~ −5.4. 그 앞 z −5.4 ~ −3.0 은 보는 자리다.
  - 벽 패널: 북쪽 벽 x −7.0(여섯 물음 읽는 법) / 남쪽 벽 x 15.0(쓸 곳을 찾아 바뀐 발명). 나가는 길 패널은 동쪽 벽 z −5.4다.
  - 벽 사진 액자(높이 2.45, 너비 1.45 이하): 북쪽 벽 x −21.5, −19.7, −10.8, −3.4 / 남쪽 벽 x −18.1, −16.2, −7.2, 0, 9.0, 22.6.
- 이미 놓인 소품(이름표 없음):

| 소품 | 자리 |
|---|---|
| 낮은 책장 | [−25.6, ±10.9], [−12.4, 10.9], [18.0, 10.9], [21.2, −10.9] |
| 책 더미 | [−23.0, 10.6], [4.4, −10.6], [26.6, 10.4] |
| 읽는 의자 | [26.4, −10.4] |

## 전시대 짓는 함수 꼴

```ts
// b/zipper.ts 처럼 전시대마다 한 파일
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, slotView, B_COLOR } from '../common';
import type { Slot } from '../zone';
import { ZIPPER, STATIONS } from '../data';

export function build(c: Ctx, slot: Slot, tags: TagBag): Part {
  const top = plinthFor(c, slot, c.M.glowB);        // 받침(정적 묶음)
  // 움직이지 않는 것 → c.statics.add(...)  (관 끝에 재질별로 합친다)
  // 움직이는 것   → c.kit.root.add(...)  (함께 움직이는 묶음은 rigid([묶음]) 로 한 메시)
  tags.add(ZIPPER.title, [x, top + 1.2, z], { yaw: slot.yaw, color: B_COLOR });   // 이름표는 모아서 한 판
  const exp = new Exp({ title, line, desc, view: slotView(slot, top), build: (x, p) => { ... }, after: (x, p) => infoInto(p, STATIONS[slot.id], B_COLOR) });
  c.kit.station({ id: slot.id, title: ZIPPER.title, pos: [...], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, experience: exp, desc: STATIONS[slot.id].desc });
  return { update(dt, t) { ... }, dispose() { exp.exit(); } };
}
```

- **전시대 하나에 `c.kit.station` 은 한 번만 부른다.** id 는 `slot.id` 그대로 쓴다(진행 집계·수첩이 이 id 를 센다). 다른 전시대는 만들지 않는다.
- 다 지었으면 구역 `x/index.ts` 의 `BUILT` 표에 한 줄을 넣는다(`'story-zipper': build`). 표에 없는 자리는 `shellStation(c, slot, tags)` 이 받침·제목 이름표·설명 카드(여섯 물음·함께 알아 둘 것·사진 칸)로 채운다.
- 구역 index 의 꼴은 바꾸지 않는다. 셋째 구역 index 는 `story-note` 자리를 건너뛰고 `buildNote` 를 부른다. 이 줄은 지우지 않는다. 끝에서 `tags.flush(c.kit.root, 'sr:b:tags')` 와 `zoneOf(parts, 전시대 수)` 를 부른다.
- 퀴즈(`story-quiz`)는 `kit.station({ ..., quiz: QUIZ.items })` 로 등록해 두었다(d/quiz.ts). 문제와 정답 자리는 data.ts 그대로다.
- 재질 이름은 `sr:` 로, 이 관 전용 CSS 클래스는 `sr-` 로 시작한다(`SR_CSS`, `ensureCss()`). 고른 단추는 `.mk-btn.sr-on` 을 쓴다.
- 조명: `light(c, from, to, …)`. 그림자(`shadow`)는 주인만 쓴다.

## 공통 도우미(common.ts)

- 색: 관 색 `SR_COLOR`(청록)·`SR_2`, 구역색 `A_COLOR`(남색)·`B_COLOR`(놋쇠 노랑)·`C_COLOR`(쪽지 주황)·`D_COLOR`(붉은빛), `ZONE_COLOR`·`ZONE_GLOW`. 재료 색 `PAPER`·`WAX`·`MELT`·`WATER`·`NOTE_Y`.
- 재질 `c.M`: 받침, 빛 띠(`glowA` ~ `glowD`), 종이, 나무 셋, 흙, 밀랍, 청동, 놋쇠, 쇠, 강철, 구리, 돌, 유리, 물, 천, 쪽지, 칠, 고무, 불빛, 학생 인형.
- 짓기: `addStatic`, `roundPlinth`, `boxPlinth`, `plinthFor`, `collapseKeep`, `rigid`, `tag`, `tagSheet`, `TagBag`, `canvasTex`, `Board`, `rod`, `disposeTree`.
- 창: `Exp`, `infoExp`, `infoInto`, `ensureCss`, `el`, `btn`, `row`, `resultLine`(ok 성공 · bad 실패 까닭 · info 안내), `levelRow`(쉬움/보통), `pickOn`, `fitView`, `focusFit`, `slotView`, `Marker`(잘못된 곳을 붉은 고리로 짚음), `Timeline`, `setHook`.
- 꼬리표: `src/tech/shared/note.ts` 의 `noteEl('exp')`·`noteEl('simple')`·`noteEl('bigger')` 등. 지어낸 장면·갈림길·비는 `UI.fakeScene`·`UI.fakeFork`·`UI.expRain`.
- 사진: `photosInto(parent, id)` 가 `src/tech/inv/photos.ts` 의 사진 표에서 그 전시대 사진만 넣는다(`infoInto` 가 부름).

## 화면 글 규칙

- 글은 모두 data.ts 에서 가져온다. 숫자·해·이름은 값 표의 「채택」 줄만 쓰고, 주석에 값 번호를 단다. 판정(`_rulings.md`)이 초안보다 앞선다.
- 회사·기관·제품 이름은 값 표 「채택」 줄에 출처로 확인된 것만 쓴다(기억으로 채우지 않는다). 로고·홍보 문장, 인물 얼굴, 정치·종교·전쟁·무기, 다치는 장면은 쓰지 않는다. 「세계 최초」·「보다 앞선」 같은 말 대신 「남아 있는 … 가운데 오래된」으로 쓴다.
- 지어낸 갈림길·장면에는 해나 숫자를 붙이지 않고, 「지어낸 갈림길이에요」·「지어낸 장면이에요」 표를 단다.
- 「~해요」체로 쓴다. 영문자는 단위(mm·m·%)만 쓴다. 「준비 중」 같은 안의 사정은 화면에 쓰지 않는다. 글 자리 표시도 한글로 쓴다(`{수}`, `{푼}` 등).
- `node scripts/tech-banned-words.mjs` 를 통과해야 한다.

## 그리기 호출과 검증

- 관 전체가 어느 시점에서도 250 아래(넘어도 300 이하)여야 한다. 밝은·어두운 모드, 위에서 본 것과 눈높이 모두 잰다.
- 정적인 것은 `c.statics` 에, 이름표는 `TagBag` 에 모으고, 움직이는 부품만 따로 둔다. 사진 액자는 하나에 4번이 든다.
- 검증 촬영은 `node scripts/tech-inv-story-verify.mjs "<명령|…>" [1280x800|390x844] [bright|dark]` 로 한다. 그림은 `shots/tech/invs-*` 에 나온다.
  - ★ 상태는 개발 모드의 `window.__invStoryNote.state()` 로 본다(`fast` 로 배속, `act`·`fork`·`spot`·`s3`·`sample`·`sell`·`card`·`demo`).
  - 첫째 구역 체험 상태는 `window.__srA.state()` 로 본다(`HOOK=__srA`).
