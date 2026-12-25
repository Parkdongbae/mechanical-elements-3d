# 기계와 공장의 관(`machine`) — 구역 껍데기 약속

관 주인은 방, 첫째 구역(A), ★ 선반 공작실을 지었다.
나머지 구역은 껍데기로 먼저 놓아 두었다. 둘째 b/, 셋째 c/, 넷째 d/의 전시대 자리·받침·등록이 들어 있다.
구역 작업자가 이 약속만 지키면 서로 부딪히지 않고 자기 전시대를 채울 수 있다.
겉모습은 옛 방적 공장이다. 벽은 붉은 벽돌과 회벽이고, 아치 창과 주철 기둥이 선다. 천장은 톱니 지붕(유리 채광)이고, 천장 가까이 동력 축 두 줄이 돌며 가죽 벨트가 전시대로 내려온다. 바닥은 나무 널이다. 남쪽 벽 앞(둘째 구역)에서 물레방아가 돈다.

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문을 짓고 구역을 짓는 차례를 정한다. 정적 묶음을 합치고 천장을 숨긴다 |
| `zone.ts` | 주인 | 방 크기, 구역 경계, 동력 축 높이, 공작실 자리, **전시대 14개 자리(SLOTS)**, `Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(14 전시대 글, 여섯 물음, 체험 글, 퀴즈)와 M2 번호 주석. 작업자는 읽기만 한다(고칠 것은 주인에게 보고) |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·창 도우미, `shellStation`·`Exp`·`Part`·`StationBuilder`·`Marker`·`setHook` |
| `room.ts` | 주인 | 벽·기둥·톱니 지붕, 동력 축·벨트·물레방아, 바닥(구역색·통로 화살표·공작실 앞 줄무늬), 주제 띠, 소품, 패널 |
| `a/` | 주인 | 첫째 구역 「실을 잣는 기계」: `machine-spin-why`, `machine-jenny`, `machine-waterframe`, `machine-cromford`. 공용 틀은 `a/base.ts` |
| `lathe/` | 주인 | ★ `machine-lathe-game` 「선반으로 깎기」. 들어 있는 것: 선반 모형과 공작실 장면(`scene.ts`), 흉내 계산(`sim.ts`), 공작실 겉모습과 체험(`index.ts`) |
| `b/` | 작업자 | 둘째 구역 「물의 힘을 공장 곳곳으로」: `machine-shaft`, `machine-belt` |
| `c/` | 작업자 | 셋째 구역 「정밀한 기계를 만드는 기계」: `machine-moudslay`, `machine-interchange`, `machine-measure`, `machine-screw-standard`(★ 공작실은 주인 몫) |
| `d/` | 작업자 | 넷째 구역 「우리 곁의 기계 공장」: `machine-korea`, `machine-compare`, 주인이 지어 둔 `machine-quiz`(`d/quiz.ts`) |

`lathe/scene.ts` 의 `buildLathe(c, live)` 는 선반 한 대(주축대·척·공작물·왕복대·가로 이송대·공구대·바이트·어미나사·손잡이)를 돌려준다.
모즐리 전시대(`machine-moudslay`)나 재는 도구 전시대에서 같은 꼴이 필요하면 `live=false` 로 불러 정적 묶음에 넣어도 된다. 고칠 것이 있으면 주인에게 알린다.
`lathe/index.ts` 의 `drawVernier(g, 값, 짚기)` 는 버니어 캘리퍼스 눈금(어미자 1 mm, 아들자 50칸 = 0.02 mm)을 캔버스에 그린다. `machine-measure` 에서 써도 된다.

## 자리(zone.ts)

- 방 크기는 60 × 26 × 7.5 m이고 가운데가 [0, 0]이다. 북쪽이 −z, 남쪽이 +z다.
- 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다. 서쪽 문은 손으로 만들던 때의 관(`craft`)으로, 동쪽 문은 대량 생산의 관(`mass`)으로 간다(닫혀 있으면 로비).
- 구역 x:
  - 들어가는 곳 −30 ~ −26
  - A −26 ~ −8
  - B −8 ~ 2
  - C 2 ~ 19
  - D 19 ~ 30
- 전시대 자리는 `SLOTS[id]` = `{ id, pos: [x, z], r, yaw, zone, owner, plinth }` 이다.
  - `pos` 는 전시물(받침)의 가운데다.
  - `r` 은 전시물과 소품이 차지해도 되는 반지름이다. **r 밖으로 나가지 않는다.**
  - `yaw` 는 전시물 앞면이 보는 방향이다. 북쪽 줄은 0(남쪽 통로를 봄), 남쪽 줄은 π(북쪽 통로를 봄)다.
  - `plinth` 는 껍데기 받침의 꼴이다(`round`·`box`·`wall`). 작업자가 바꿔도 된다. `plinthFor(c, slot)` 가 그 꼴대로 받침을 짓고 윗면 높이를 돌려준다.
- 자리 표:

| id | pos | zone | plinth |
|---|---|---|---|
| machine-spin-why | [−22.4, −7.4] | A | box |
| machine-jenny | [−19.0, 7.3] | A | box |
| machine-waterframe | [−15.4, −7.4] | A | box |
| machine-cromford | [−11.6, 7.4] | A | box |
| machine-shaft | [−4.4, −7.4] | B | box |
| machine-belt | [−0.9, 7.4] | B | box |
| machine-interchange | [5.0, −7.4] | C | box |
| machine-moudslay | [5.4, 7.4] | C | box |
| machine-measure | [10.6, 7.4] | C | box |
| machine-lathe-game | 공작실 [10.8, −6.4] | C | wall |
| machine-screw-standard | [16.4, −7.4] | C | round |
| machine-korea | [22.2, −7.4] | D | box |
| machine-compare | [23.2, 7.6] | D | box |
| machine-quiz | [27.2, −6.6] | D | round |

- 지킬 빈자리(주인 몫이라 물체·충돌을 두지 않는다):
  - 가운데 통로 z −2.4 ~ 2.4. 바닥 그림(화살표)만 있고 충돌은 없다.
  - 바닥 주제 띠: 구역 경계 x ± 0.7.
  - 구역 입구 패널: 경계 x + 0.85 언저리, z 9.0 ~ 11.8.
  - 벽에서 1 m 안(|z| > 12), 문 앞(|x| > 28.4 이고 |z| < 3), 천장 y > 5(동력 축 y 5.35, z ± 7.4 와 벨트).
  - 공작실 블록 x 7.6 ~ 14.0, z −13 ~ −7.9. 그 앞 1.5 m는 공작실 들어가는 자리다.
  - 물레방아: [−4.5, 11.9] 반지름 1.55(남쪽 벽 앞, 둘째 구역).
  - 들어가는 곳 안내판: [−24.6, 0](통로 가운데).
  - 벽 패널: 북쪽 벽 x −18.8(첫째 구역 여섯 물음), 16.9(셋째 구역 여섯 물음) / 남쪽 벽 x 0.9(힘의 줄기). 나가는 패널은 동쪽 벽 z −5.0이다.
- 이미 놓인 소품(이름표 없음):

| 소품 | 자리 |
|---|---|
| 실패 바구니 | [−24.6, 11.4] |
| 솜 꾸러미 셋 | [−18.9 ~ −17.8, −11.7] |
| 나무 상자 | [−1.6 ~ −0.8, −11.65], [25.6 ~ 26.5, −11.55] |
| 물레방아와 물길 | [−4.5, 11.9] |
| 공구 선반 | [13.4, 12.15] |
| 옛 탁상 드릴(벨트가 내려옴) | [15.9, 8.4] |
| 손수레 | [19.9, −11.2] |
| 옛 직기 틀(벨트가 내려옴) | [27.6, 9.6] |

- 천장 동력 축에서 내려오는 벨트: 물의 힘 방적기(`WF_PULLEY`), 물레방아, 탁상 드릴, 직기 틀. 벨트를 더 내리고 싶은 전시대는 주인에게 알린다.

## 전시대 짓는 함수 꼴

```ts
// a/spinWhy.ts 처럼 전시대마다 한 파일
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, ... } from '../common';
import type { Slot } from '../zone';
import { SHAFT, STATIONS } from '../data';

export function build(c: Ctx, slot: Slot, tags: TagBag): Part {
  const top = plinthFor(c, slot, c.M.glowB);        // 받침(정적 묶음)
  // 움직이지 않는 것 → c.statics.add(...)  (구역 index 가 끝에 재질별로 합친다)
  // 움직이는 것   → c.kit.root.add(...)
  tags.add(SHAFT.title, [x, top + 1.6, z], { yaw: slot.yaw, color: B_COLOR });   // 이름표는 모아서 한 판
  const exp = new Exp({ title, line, desc, view, build: (x, p) => { ... }, after: (x, p) => infoInto(p, STATIONS[slot.id], B_COLOR) });
  c.kit.station({ id: slot.id, title: SHAFT.title, pos: [...], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, experience: exp, desc: STATIONS[slot.id].desc });
  return { update(dt, t) { ... }, dispose() { exp.exit(); } };
}
```

- **전시대 하나에 `c.kit.station` 은 한 번만 부른다.** id 는 `slot.id` 그대로 쓴다. 진행 집계와 수첩이 이 id 를 센다. `extra` 전시대는 만들지 않는다.
- 다 지었으면 구역 `x/index.ts` 의 `BUILT` 표에 한 줄을 넣는다(`'machine-shaft': build`).
- 표에 없는 자리는 `shellStation(c, slot, tags)` 이 채운다. 들어가는 것은 받침, 제목 이름표, 설명 카드(여섯 물음·함께 알아 둘 것·사진 칸)다.
- 구역 index 의 꼴은 바꾸지 않는다.
  - `buildZoneB(c: Ctx): Zone` 이 `slotsOf('B')` 를 돌며 `BUILT[id]` 나 `shellStation` 을 부른다.
  - 셋째 구역 index 는 `machine-lathe-game` 자리를 건너뛰고 `buildLatheShop` 을 부른다. 이 줄은 지우지 않는다.
  - 끝에서 `tags.flush(c.kit.root, 'mc:b:tags')` 와 `zoneOf(parts, 전시대 수)` 를 부른다.
- 퀴즈(`machine-quiz`)는 `kit.station({ ..., quiz: QUIZ.items })` 로 등록해 두었다(d/quiz.ts). 문제와 정답 자리는 data.ts 그대로다.
- 재질 이름은 `mc:` 로, 이 관 전용 CSS 클래스는 `mc-` 로 시작한다(`MC_CSS`, `ensureCss()`). 전역 `.mk-btn.is-on` 은 쓰지 않고 `.mk-btn.mc-on` 을 쓴다.

## 공통 도우미(common.ts)

- 색:
  - 관 색 `MC_COLOR`(놋쇠)·`MC_2`.
  - 구역색 `A_COLOR`(호박)·`B_COLOR`(파랑)·`C_COLOR`(청록)·`D_COLOR`(벽돌). `ZONE_COLOR`·`ZONE_GLOW` 로도 고를 수 있다.
  - 재료 색 `COTTON`(솜)·`YARN`(실)·`WATER`(물)·`CHIP`(쇳밥)·`SKY`.
- 재질 `c.M`: 벽돌, 회벽, 주철, 강철, 크롬, 칠, 가죽(벨트), 놋쇠, 구리, 나무(세 가지), 솜, 실, 물, 유리, 종이, 받침 빛 띠(`glowA` ~ `glowD`) 등.
- 짓기:
  - `addStatic`, `roundPlinth`, `boxPlinth`, `plinthFor`, `collapseKeep`.
  - `light`: 그림자는 주인만 쓴다. 작업자는 `shadow` 를 쓰지 않는다.
  - `tag`, `tagSheet`, `TagBag`, `canvasTex`, `Board`, `rod`, `placeRod`, `disposeTree`.
- 창:
  - `Exp`, `infoExp`.
  - `infoInto`: 여섯 물음 카드, 함께 알아 둘 것, 사진 칸, 더 보기를 넣는다.
  - `ensureCss`, `el`, `btn`.
  - `resultLine`: ok 는 성공, bad 는 실패 까닭, info 는 안내다.
  - `levelRow`(쉬움/보통), `pickOn`, `fitView`, `focusFit`, `slotView`.
  - `Marker`: 잘못된 곳을 붉은 고리로 짚는다(실패 때 모형 반응).
  - `setHook(이름, 값)`: 개발 모드에서만 `window[이름]` 에 검증용 상태를 단다.
- 꼬리표:
  - `src/tech/shared/note.ts` 의 `noteEl('exp')`(체험용 숫자예요), `noteEl('simple')`(단순하게 그린 모형이에요), `noteEl('size')` 등을 쓴다.
  - 꼬리표 글은 NOTE 에 있는 것만 쓴다.
- 사진: `photosInto(parent, id)` 가 `src/tech/manu/photos.ts` 의 사진 표에서 그 전시대 사진만 넣는다.

## 화면 글 규칙

- 글은 모두 data.ts 에서 가져온다. 숫자와 이름은 값 표의 「채택」 줄만 쓰고, 주석에 M2 번호를 단다.
- 회사·기관 이름은 값 표 채택 줄·출처로 확인된 것만 쓴다(2026-12-26 사용자 지시). 상표 그림, 인물 얼굴, 무기·전쟁·군대 이야기는 쓰지 않는다. 「세계 최초」 같은 말 대신 「초기의」「한 예」로 쓴다.
- 「산업 혁명」은 크럼퍼드 전시대의 「그래서」 칸에 뜻풀이와 함께 한 번만 쓴다(`node scripts/tech-banned-words.mjs` 가 「확인」으로 알린다).
- 위트워스 나사의 인치 값은 쓰지 않는다. 증기기관은 「더 보기」 한 줄만 둔다.
- 주제 띠와 구역 입구에는 연도를 쓰지 않는다.
- 「~해요」체로 쓴다. 영문자는 단위(mm·m·%)만 쓴다. 「준비 중」 같은 안의 사정은 화면에 쓰지 않는다.
- `node scripts/tech-banned-words.mjs` 를 통과해야 한다. 글 자리 표시도 한글로 쓴다(`{수}`, `{지름}` 등).

## 그리기 호출

- 관 전체가 300 이하여야 한다. 밝은 모드와 어두운 모드, 위에서 본 것과 눈높이 모두 잰다.
- 지금 값은 관 주인 보고에 적었다(껍데기 + 첫째 구역 + 공작실 상태).
- 정적인 것은 `c.statics` 에, 이름표는 `TagBag` 에 모으고, 움직이는 부품만 따로 둔다.
- 검증 촬영은 `scripts/tech-machine-verify.mjs` 로 한다. 그림은 `shots/tech/machinev-*` 에 나온다.
  - ★ 상태는 개발 모드의 `window.__machineLathe.state()` 로 본다(`fast` 로 배속을 바꾼다).
  - 첫째 구역 체험 상태는 `window.__mcA.state()` 로 본다(`HOOK=__mcA`).
