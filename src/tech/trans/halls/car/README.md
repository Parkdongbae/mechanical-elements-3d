# 자동차의 관(`car`) — 구역 껍데기 약속

관 주인은 방, 첫째 구역(A), ★ 엔진 시험실을 지었다.
나머지 구역은 껍데기로 먼저 놓아 두었다. 둘째 b/, 셋째 c/, 넷째 d/의 전시대 자리·받침·등록이 들어 있다.
구역 작업자가 이 약속만 지키면 서로 부딪히지 않고 자기 전시대를 채울 수 있다.
겉모습은 정비소와 시험장이다. 벽은 블록과 골함석이고, 붉은 H형 기둥이 선다. 천장에는 I형 보와 형광등이 있고, 바닥은 에폭시다. 가운데로 아스팔트 시험 주행로가 지나간다.

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문을 짓고 구역을 짓는 차례를 정한다. 정적 묶음을 합치고 천장을 숨긴다 |
| `zone.ts` | 주인 | 방 크기, 구역 경계, 엔진 시험실 자리, **전시대 14개 자리(SLOTS)**, `Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(14 전시대 글, 여섯 물음, 체험 글, 퀴즈)와 T2 번호 주석. 작업자는 읽기만 한다(고칠 것은 주인에게 보고) |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·창 도우미, `shellStation`·`Exp`·`Part`·`StationBuilder` |
| `room.ts` | 주인 | 벽·기둥·천장, 바닥(구역색·시험 주행로·건널목·주차 선), 연도 띠, 셔터 문, 소품, 패널 |
| `a/` | 주인 | 첫째 구역 「기관에 불이 붙어요」: `car-engine-history`, `car-engine-model`, ★ 엔진 시험실 겉모습 |
| `stroke/` | 주인 | ★ `car-four-stroke` 4행정 순서 맞추기. 들어 있는 것: 반 자른 실린더 모형(`models.ts`), 흉내 계산(`sim.ts`), 시험실 장면(`scene.ts`), 체험(`index.ts`) |
| `b/` | 작업자 | 둘째 구역 「달리는 차」: `car-benz`, `car-chassis`, `car-gear`, `car-differential` |
| `c/` | 작업자 | 셋째 구역 「다루고 멈추고 지켜요」: `car-steer-brake`, `car-diesel`, `car-safety` |
| `d/` | 작업자 | 넷째 구역 「우리나라의 길과 차」: `car-korea`, `car-road`, `car-compare`, 주인이 지어 둔 `car-quiz`(`d/quiz.ts`) |

`stroke/models.ts` 의 `FourStrokeModel` 은 `a/model.ts` 에서도 0.82배로 다시 쓴다. 디젤 전시대(`car-diesel`)에서 실린더 모형이 필요하면 이것을 가져다 써도 된다.
`setTwoStroke`, `setCams`, `setExtraLift`, `fire`, `update(dt, GasView, t)` 를 쓰면 된다. 고칠 것이 있으면 주인에게 알린다.

## 자리(zone.ts)

- 방 크기는 60 × 26 × 7.5 m이고 가운데가 [0, 0]이다. 북쪽이 −z, 남쪽이 +z다.
- 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다. 서쪽 문은 증기와 철도의 관으로, 동쪽 문은 하늘의 관으로 간다(닫혀 있으면 로비).
- 구역 x:
  - 들어가는 곳 −30 ~ −26
  - A −26 ~ −9
  - B −9 ~ 6
  - C 6 ~ 17
  - D 17 ~ 30
- 전시대 자리는 `SLOTS[id]` = `{ pos: [x, z], r, yaw, zone, owner, plinth }` 이다.
  - `pos` 는 전시물(받침)의 가운데다.
  - `r` 은 전시물과 소품이 차지해도 되는 반지름이다. **r 밖으로 나가지 않는다.**
  - `yaw` 는 전시물 앞면이 보는 방향이다. 북쪽 줄은 0(남쪽 통로를 봄), 남쪽 줄은 π(북쪽 통로를 봄)다.
  - `plinth` 는 껍데기 받침의 꼴이다(`round`·`box`·`wall`). 작업자가 바꿔도 된다. `plinthFor(c, slot)` 가 그 꼴대로 받침을 짓고 윗면 높이를 돌려준다.
- 자리 표:

| id | pos | zone | plinth |
|---|---|---|---|
| car-engine-history | [−22, −7.4] | A | box |
| car-engine-model | [−19.6, 7.2] | A | round |
| car-four-stroke | 시험실 [−14, −6.4] | A | wall |
| car-benz | [−5.4, −7.6] | B | |
| car-chassis | [−4.4, 7.4] | B | |
| car-gear | [1.8, −7.4] | B | |
| car-differential | [2.6, 7.4] | B | |
| car-steer-brake | [9.2, −7.4] | C | |
| car-diesel | [11.4, 7.4] | C | |
| car-safety | [14.2, −7.4] | C | |
| car-korea | [21.2, 7.4] | D | |
| car-road | [21.6, −7.4] | D | |
| car-compare | [26, 7.6] | D | |
| car-quiz | [27.4, −6.6] | D | round, r 1.3 |

- 지킬 빈자리(주인 몫이라 물체·충돌을 두지 않는다):
  - 가운데 시험 주행로 z −2.4 ~ 2.4. 바닥 그림만 있고 충돌은 없다.
  - 바닥 연도 띠: 구역 경계 x ± 0.7.
  - 구역 입구 패널: 경계 x ~ 경계 x + 1.2, z 8.8 ~ 12.0.
  - 벽에서 1 m 안(|z| > 12), 문 앞(|x| > 28.4 이고 |z| < 3), 천장 y > 6.
  - 엔진 시험실 블록 x −17.2 ~ −10.8, z −13 ~ −7.9. 그 앞 1.3 m는 전시대 자리다.
  - 들어가는 곳 안내판·지도: [−23.6, 0](통로 가운데).
  - 벽 패널: 북쪽 벽 x −23.8, −1.8, 11.8 / 남쪽 벽 x 8.4. 나가는 패널은 동쪽 벽 z −5.0이다.
  - 셔터 문: 남쪽 벽 x −12.75, 북쪽 벽 x 6.2, 26.2.
- 이미 놓인 소품(이름표 없음):

| 소품 | 자리 |
|---|---|
| 두 기둥 리프트와 올린 차체 | x −15.0 ~ −10.5, z 11.0 |
| 작업대·바이스 | [−27.6, −11.8] |
| 타이어 더미 | [−0.9 ~ 0.1, 10.7 ~ 11.7] |
| 공구 수레 | [4.6, −11.3] |
| 기름통 셋 | [14.6 ~ 15.3, 10.6 ~ 10.9] |
| 타이어 걸이 | [17.9, −11.9] |
| 교통 고깔 넷 | 건널목 x 24 ± 1.5, z ± 2.85 |

## 전시대 짓는 함수 꼴

```ts
// a/history.ts 처럼 전시대마다 한 파일
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, ... } from '../common';
import type { Slot } from '../zone';
import { BENZ, STATIONS } from '../data';

export function build(c: Ctx, slot: Slot, tags: TagBag): Part {
  const top = plinthFor(c, slot, c.M.glowB);        // 받침(정적 묶음)
  // 움직이지 않는 것 → c.statics.add(...)  (구역 index 가 끝에 재질별로 합친다)
  // 움직이는 것   → c.kit.root.add(...)
  tags.add(BENZ.title, [x, top + 1.6, z], { yaw: slot.yaw, color: B_COLOR });   // 이름표는 모아서 한 판
  const exp = new Exp({ title, line, desc, view, build: (x, p) => { ... }, after: (x, p) => infoInto(p, STATIONS[slot.id], B_COLOR) });
  c.kit.station({ id: slot.id, title: BENZ.title, pos: [...], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, experience: exp, desc: STATIONS[slot.id].desc });
  return { update(dt, t) { ... }, dispose() { exp.exit(); } };
}
```

- **전시대 하나에 `c.kit.station` 은 한 번만 부른다.** id 는 `slot.id` 그대로 쓴다. 진행 집계와 수첩이 이 id 를 센다. `extra` 전시대는 만들지 않는다.
- 다 지었으면 구역 `x/index.ts` 의 `BUILT` 표에 한 줄을 넣는다(`'car-benz': build`).
- 표에 없는 자리는 `shellStation(c, slot, tags)` 이 채운다. 들어가는 것은 받침, 제목 이름표, 「다섯 부분 중 ○○」 이름표, 설명 카드(여섯 물음·함께 알아 둘 것·사진 칸)다.
- 구역 index 의 꼴은 바꾸지 않는다.
  - `buildZoneB(c: Ctx): Zone` 이 `slotsOf('B')` 를 돌며 `BUILT[id]` 나 `shellStation` 을 부른다.
  - 끝에서 `tags.flush(c.kit.root, 'car:b:tags')` 와 `zoneOf(parts, 전시대 수)` 를 부른다.
- 퀴즈(`car-quiz`)는 `kit.station({ ..., quiz: QUIZ.items })` 로 등록해 두었다(d/quiz.ts). 문제와 정답 자리는 data.ts 그대로다.
- 재질 이름은 `car:` 로, 이 관 전용 CSS 클래스는 `cr-` 로 시작한다(`CR_CSS`, `ensureCss()`). 전역 `.mk-btn.is-on` 은 쓰지 않고 `.mk-btn.cr-on` 을 쓴다.

## 공통 도우미(common.ts)

- 색:
  - 관 색 `CAR_COLOR`·`CAR_2`.
  - 구역색 `A_COLOR`(주황)·`B_COLOR`(파랑)·`C_COLOR`(초록)·`D_COLOR`(노랑). `ZONE_COLOR`·`ZONE_GLOW` 로도 고를 수 있다.
  - 기체 색 `MIX`(혼합기, 옅은 파랑)·`BURN`(타는 기체, 주황)·`SPENT`(다 탄 기체, 회색). 그 밖에 `FIRE`·`TUBE`.
- 재질 `c.M`: 블록, 강철, 크롬, 붉은 칠, 노랑, 타이어 고무, 아스팔트, 알루미늄, 유리관, 파랑, 초록, 기름, 받침 빛 띠(`glowA` ~ `glowD`) 등.
- 짓기:
  - `addStatic`, `roundPlinth`, `boxPlinth`, `plinthFor`.
  - `light`: 그림자는 주인만 쓴다. 작업자는 `shadow` 를 쓰지 않는다.
  - `tag`, `tagSheet`, `TagBag`, `canvasTex`, `Board`, `rod`, `placeRod`, `disposeTree`.
- 창:
  - `Exp`, `infoExp`.
  - `infoInto`: 여섯 물음 카드, 함께 알아 둘 것, 사진 칸, 더 보기를 넣는다.
  - `ensureCss`, `el`.
  - `resultLine`: ok 는 성공, bad 는 실패 까닭, info 는 안내다.
  - `levelRow`(쉬움/보통), `pickOn`, `fitView`, `focusFit`, `slotView`.
- 꼬리표:
  - `src/tech/shared/note.ts` 의 `noteEl('exp')`(체험용 숫자예요), `noteEl('simple')`(단순하게 그린 모형이에요), `noteEl('size')` 등을 쓴다.
  - 「이상적인 순서를 그린 모형이에요」는 NOTE 에 없다. 그래서 data.ts 의 `IDEAL` 을 `noteEl(IDEAL)` 로 넘긴다.
  - 꼬리표 글은 이 둘 말고 따로 쓰지 않는다.
- 사진: `photosInto(parent, id)` 가 `src/tech/trans/photos.ts` 의 사진 표에서 그 전시대 사진만 넣는다.

## 화면 글 규칙(판정 docs/tech-text/trans/_rulings.md)

- 글은 모두 data.ts 에서 가져온다. 숫자와 이름은 값 표 `docs/tech-values-trans-2.md` 의 「채택」 줄만 쓰고, 주석에 T2 번호를 단다.
- 셋째 행정은 「폭발」로 쓴다. 화면마다 처음 한 번은 「폭발(팽창)」으로 쓴다.
- 실제 기관의 점화 앞당김이나 밸브가 일찍·늦게 열리는 것(H2-01)은 쓰지 않는다. ★은 이상적인 순서이고, 그 꼬리표를 붙인다.
- 벤츠의 「처음」은 「휘발유 기관으로 달리는 차로 특허를 받은 초기의 자동차」로 쓴다. 베르타 벤츠는 「돌아온 길까지 약 180 km」로 쓰고 출발일은 쓰지 않는다.
- 경부고속도로는 「1970년 모두 열렸을 때 428 km」로 쓴다. 인물과 기림은 빼고 「더 보기: 정주영 박물관」 한 줄만 둔다.
- 안전띠는 사람 이름, 연도, 처음 단 차 없이 원리만 쓴다. 신호등도 연도와 「처음」 없이 원리만 쓴다.
- 「미군」은 쓰지 않고 「지프의 부품」으로 쓴다.
- 「~해요」체로 쓴다. 영문자는 단위(km·m·kW)만 쓴다. 「준비 중」 같은 안의 사정은 화면에 쓰지 않는다.
- `node scripts/tech-banned-words.mjs` 를 통과해야 한다. 글 자리 표시도 한글로 쓴다(`{번}`, `{시작}` 등).

## 그리기 호출

- 관 전체가 300 이하여야 한다. 밝은 모드와 어두운 모드, 위에서 본 것과 눈높이 모두 잰다.
- 지금 값(껍데기 상태):
  - 위에서 볼 때 224(밝게)·230(어둡게).
  - 눈높이 83~214.
  - ★ 체험 중 98~101.
- 정적인 것은 `c.statics` 에, 이름표는 `TagBag` 에 모으고, 움직이는 부품만 따로 둔다.
- 검증 촬영은 `scripts/tech-car-verify.mjs` 로 한다. 그림은 `shots/tech/carv-*` 에 나온다.
  - ★ 상태는 개발 모드의 `window.__carStroke.state()` 로 본다(`fast` 로 배속을 바꾼다).
  - 「4행정 기관을 뜯어 봐요」 상태는 `window.__carModel.state()` 로 본다.
