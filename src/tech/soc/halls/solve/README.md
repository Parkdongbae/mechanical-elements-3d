# 문제 해결의 관(`solve`) — 구역 껍데기 약속

관 주인은 방(`room.ts`), 공통(`zone.ts`·`data.ts`·`common.ts`·`index.ts`), ★ 종이 다리 시험실(`bridge/`), 퀴즈(`d/quiz.ts`)를 지었다.
나머지 전시대는 구역 작업자가 `a/`·`b/`·`c/`·`d/` 에 짓는다. 구역 작업자가 이 약속만 지키면 서로 부딪히지 않고 자기 전시대를 채울 수 있다.
겉모습은 기술 교실·만들기 작업실이다. 벽 아래는 나무 징두리 판, 위는 옅은 크림 벽이다. 북쪽 벽에 초록 칠판, 남쪽 벽에 창과 안전 수칙 판,
벽 곳곳에 구멍 판(공구 걸이)이 있다. 천장은 흰 판과 형광등 줄, 바닥은 옅은 회색 타일 위 구역색 테두리와 가운데 「여섯 걸음의 길」 발자국이다.

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문을 짓고 구역을 짓는 차례를 정한다. 정적 묶음을 합치고 천장을 숨긴다. `lampKeeper`(체험 첫 진입 멈춤 우회) |
| `zone.ts` | 주인 | 방 크기, 구역 경계, 시험실 자리, **전시대 10개 자리(SLOTS)**, `Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(전시대 글, 체험 글, 퀴즈)와 V2 번호 주석. 작업자는 읽기만 한다(고칠 것은 주인에게 보고) |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·그림판·힘 화살표·사진 액자, `shellStation`·`Exp`·`Part`·`StationBuilder`·`Marker`·`setHook` |
| `room.ts` | 주인 | 벽·칠판·창·구멍 판·천장 등, 바닥(구역색·발자국 길), 주제 띠, 구역 입구 패널, 입구·나가는 길 패널, 소품 |
| `bridge/` | 주인 | ★ `solve-bridge` 「문제 해결 과정 따라 만들기: 종이 다리」 — 시험실 겉모습(방 안)과 등록(`index.ts`), 여섯 단계 진행(`lab.ts`), 전용 장면(`scene.ts`, isolate), 휨 흉내(`sim.ts`), 게시판 그림(`draw.ts`) |
| `a/` | 작업자 | 첫째 구역 「문제를 알아내요」: `solve-flow`, `solve-find` |
| `b/` | 작업자 | 둘째 구역 「생각을 넓히고 좁혀요」: `solve-diverge`, `solve-converge` |
| `c/` | 작업자 | 셋째 구역 「그리고 만들고 돌아봐요」: `solve-draw`, `solve-make`, `solve-judge`(★ 시험실은 주인 몫) |
| `d/` | 작업자 | 넷째 구역 「생각해 보기와 퀴즈」: `solve-think`, 주인이 지어 둔 `solve-quiz`(`d/quiz.ts`) |

## 자리(zone.ts)

- 방 크기는 52 × 22 × 6 m이고 가운데가 [0, 0]이다. 북쪽이 −z, 남쪽이 +z다.
- 여섯 걸음의 길은 서쪽(−x)에서 동쪽(+x)으로 흐른다. 서쪽 문은 표준과 적정 기술의 관으로(닫혀 있으면 로비), 동쪽 문은 박물관 로비로 간다.
- 구역 x: 들어가는 곳 −26 ~ −22, A −22 ~ −10, B −10 ~ 2, C 2 ~ 19, D 19 ~ 26.
- 전시대 자리는 `SLOTS[id]` = `{ id, pos: [x, z], r, yaw, zone, owner, plinth }` 이다.
  - `pos` 는 전시물(받침)의 가운데다. `r` 은 전시물과 소품이 차지해도 되는 반지름이다. **r 밖으로 나가지 않는다.**
  - `yaw` 는 전시물 앞면이 보는 방향이다. 북쪽 줄은 0(남쪽 통로를 봄), 남쪽 줄은 π(북쪽 통로를 봄)다.
  - `plinthFor(c, slot)` 가 slot 꼴대로 받침을 짓고 **윗면 높이를 돌려준다. 전시물은 그 높이 위에 놓는다**(짐작한 숫자를 쓰지 않는다).

| id | pos | zone | plinth |
|---|---|---|---|
| solve-flow | [−17.6, −6.4] | A | box |
| solve-find | [−14.4, 6.4] | A | box |
| solve-diverge | [−5.6, −6.4] | B | box |
| solve-converge | [−2.2, 6.4] | B | box |
| solve-draw | [5.6, −6.4] | C | box |
| solve-make | [6.8, 6.4] | C | box |
| solve-judge | [13.6, 6.4] | C | box |
| solve-bridge | 시험실 [12.5, −6.2] | C | wall |
| solve-think | [22.0, −6.4] | D | box |
| solve-quiz | [22.4, 6.2] | D | round |

- 지킬 빈자리(주인 몫이라 물체·충돌을 두지 않는다):
  - 가운데 통로 z −2.4 ~ 2.4. 바닥 그림(발자국 길)만 있고 충돌은 없다. **통로와 문 정면을 막는 판을 두지 않는다.**
  - 바닥 주제 띠: 구역 경계 x ± 0.7.
  - 구역 입구 패널: 경계 x + 0.85 언저리, z 8.4 ~ 10.6.
  - 벽에서 0.9 m 안(|z| > 10.1), 문 앞(|x| > 24.4 이고 |z| < 3), 천장 y > 4.8.
  - 시험실 블록 x 9.4 ~ 15.6, z −11 ~ −7.6. 그 앞 2 m는 들어가는 자리다.

## 전시대 짓는 함수 꼴

```ts
// a/flow.ts 처럼 전시대마다 한 파일
import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, light, slotView, resultLine, levelRow, el, btn, setHook, A_COLOR } from '../common';
import type { Slot } from '../zone';
import { FLOW } from '../data';

export function build(c: Ctx, slot: Slot, tags: TagBag): Part {
  const top = plinthFor(c, slot, c.M.glowA);        // 받침(정적 묶음) — 윗면 높이
  // 움직이지 않는 것 → c.statics.add(...)  (index 가 끝에 재질별로 합친다)
  // 움직이는 것   → c.kit.root.add(...)  (같은 꼴 여럿은 InstancedMesh, 함께 움직이는 묶음은 rigid([grp], keep))
  tags.add(FLOW.title, [x, top + 1.2, z], { yaw: slot.yaw, color: A_COLOR });   // 이름표는 모아서 한 판
  const exp = new Exp({ title, line, desc, view: slotView(slot, top), build: (x, p) => { ... }, after: (x, p) => infoInto(p, STATIONS[slot.id], A_COLOR) });
  c.kit.station({ id: slot.id, title, pos: [...], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.2, experience: exp, desc });
  return { update(dt, t) { ... }, dispose() { exp.exit(); } };
}
```

- **전시대 하나에 `c.kit.station` 은 한 번만 부른다.** id 는 `slot.id` 그대로 쓴다. `extra` 전시대는 만들지 않는다.
- 다 지었으면 구역 `x/index.ts` 의 `BUILT` 표에 한 줄을 넣는다(`'solve-flow': build`). 표에 없는 자리는 `shellStation` 이 채운다.
- 구역 index 의 꼴은 바꾸지 않는다. 셋째 구역 index 는 `solve-bridge` 자리를 건너뛰고 `buildLab` 을 부른다. 이 줄은 지우지 않는다.
- 재질 이름은 `sv:` 로, 이 관 전용 CSS 클래스는 `sv-` 로 시작한다(`SV_CSS`, `ensureCss()`). 전역 `.mk-btn.is-on` 은 쓰지 않고 `.mk-btn.sv-on` 을 쓴다.
- 전시대마다 **직접 만지는 조작이 하나 이상** 있다(창 단추가 3D 모형을 바꾼다 — 칸이 켜지고, 카드가 놓이고, 막대가 오른다).
- 실패하면 결과 줄 `bad` 에 「무엇이 왜」를 쓰고(data.ts 의 bad… 글), 모형도 반응한다(`Marker`, 붉게 켜짐 등). 다치는 장면은 없다.
- 이름표 글자는 높이 0.1 m 이상(`TagBag(0.1)`), 판 글은 `Board`/`flatBoard`(조명을 받지 않아 반사로 옅어지지 않는다).

## 공통 도우미(common.ts)

- 색: 관 색 `SV_COLOR`(보라)·`SV_2`. 구역색 `A_COLOR`(주황)·`B_COLOR`(하늘)·`C_COLOR`(초록)·`D_COLOR`(장미). 힘 `PUSH`(빨강)·`PULL`(파랑). `OK_GREEN`·`BAD_RED`.
- 재질 `c.M`: 받침, 빛 띠(`glowA` ~ `glowD`), 나무 세 가지, 합판, 칠판, 코르크, 종이 둘, 골판지, 테이프, 강철, 빨강·파랑·노랑·초록·보라·흰 칠, 플라스틱, 고무, 힘 화살표(`push`·`pull`), 켜진 칸(`on`).
- 짓기: `addStatic`, `roundPlinth`, `boxPlinth`, `plinthFor`, `light`(그림자 없음), `tag`, `tagSheet`, `TagBag`, `canvasTex`, `Board`, `flatBoard`, `rod`, `placeRod`, `Arrow3`, `disposeTree`, `collapseKeep`, `rigid`, `photoAt`, `wrapText`.
- 창: `Exp`, `infoExp`, `infoInto`(함께 알아 둘 것·사진 칸·더 보기), `ensureCss`, `el`, `btn`, `resultLine`, `levelRow`, `pickOn`, `fitView`, `focusFit`, `slotView`, `Marker`, `setHook`.
- 꼬리표: `src/tech/shared/note.ts` 의 `noteEl('exp')`(체험용 숫자예요), `noteEl('simple')` 등과 data.ts 의 `DERIVED`(체험용 설명이에요)·`SYMBOL`(상징으로 그린 모형이에요)을 `noteEl(글)` 로 쓴다.
- 사진: `photosInto(parent, id)` 가 `src/tech/soc/photos.ts` 의 사진 표에서 그 전시대 사진만 넣는다. 방 안 액자는 `photoAt(c, 사진 id, pos, yaw, 너비)`.

## 화면 글 규칙

- 글은 모두 data.ts 에서 가져온다. 숫자와 이름은 값 표(`docs/tech-values-soc-2.md`)의 「채택」 줄만 쓰고, 주석에 V2 번호를 단다. 초안과 판정(`docs/tech-text/soc/_rulings.md`)이 다르면 판정을 따른다.
- 기법 이름은 한글(「육하원칙」 등). 영문 글자는 화면에 쓰지 않는다(단위·기호 예외). 회사·기관 이름은 값 표 「채택」 줄에 있을 때만 쓴다. 로고·상표·홍보 문장, 인물 얼굴, 정치·종교·전쟁·무기는 쓰지 않는다.
- 「~해요」체. 꾸밈말·첫째임을 뽐내는 말·안의 사정 글(「준비 중」 등)은 쓰지 않는다. 체험 카드는 한 문장 40자 안쪽(판정 22).
- 공구 안전은 수칙만 쓴다. 칼·가위는 화면 속 재료로만 쓴다. 다치는 장면 없음.

## 그리기 호출

- 관 전체가 어느 시점에서도 250 아래(300 을 넘지 않게). 밝은 모드와 어두운 모드, 위에서 본 것과 눈높이 모두 잰다.
- 정적인 것은 `c.statics` 에, 이름표는 `TagBag` 에 모으고, 움직이는 부품만 따로 둔다. 전시대 하나는 걷는 동안 그리기 호출 10 안쪽을 목표로 한다.
- 검증 촬영은 `scripts/tech-soc-solve-verify.mjs` 로 한다. 그림은 `shots/tech/socv-*` 에 나온다.
  - ★ 상태는 개발 모드의 `window.__solveBridge.state()` 로 본다(`fast` 로 배속을 바꾼다).
  - 구역 체험 상태는 `window.__svA`·`__svB`·`__svC`·`__svD` 의 `state()` 로 본다(`HOOK=__svA`).
