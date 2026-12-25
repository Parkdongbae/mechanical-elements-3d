# 증기와 철도의 관(`steam`) — 구역 껍데기 약속

관 주인이 방·첫째 구역·★ 기관실을 짓고, 나머지 구역(둘째 b/·셋째 c/·넷째 d/)의 전시대 자리·받침·등록을 껍데기로 먼저 놓아 두었다.
구역 작업자는 이 약속만 지키면 서로 부딪히지 않고 자기 전시대를 채울 수 있다.

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문·구역 짓기 순서, 정적 묶음 합치기, 천장 숨기기 |
| `zone.ts` | 주인 | 방 크기·구역 경계·레일 자리·**전시대 14개 자리(SLOTS)**·`Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(14 전시대 글·여섯 물음·체험 글·퀴즈). 작업자는 읽기만 한다(고칠 것은 주인에게 보고) |
| `common.ts` | 주인 | 재질·받침·조명·이름표·창 도우미·`shellStation`·`Exp`·`Part`·`StationBuilder` |
| `room.ts` | 주인 | 벽돌 벽·무쇠 기둥·천장 트러스·바닥 띠·레일·시대 소품·패널 |
| `a/` | 주인 | 첫째 구역 전시대 넷 |
| `engine/` | 주인 | ★ 증기 기관 움직이기(기관실 겉모습·전용 장면·흉내 계산·모형) |
| `b/` | 작업자 | 둘째 구역 「기관이 쇠길을 달려요」 — `steam-trevithick`·`steam-rainhill`·`steam-railway`·`steam-flange` |
| `c/` | 작업자 | 셋째 구역 「바다와 우리 땅」 — `steam-ship`·`steam-korea` |
| `d/` | 작업자 | 넷째 구역 「철도가 바꾼 것」 — `steam-time`·`steam-compare` (+ 주인이 지어 둔 `steam-quiz`) |

## 자리(zone.ts)

- 방 60 × 26 × 7.5 m, 가운데 [0, 0]. 북쪽 = −z, 남쪽 = +z. 시간은 서쪽(−x) → 동쪽(+x).
- 구역 x: 들어가는 곳 −30 ~ −26 · A −26 ~ −6 · B −6 ~ 12 · C 12 ~ 21 · D 21 ~ 30.
- 전시대 자리 `SLOTS[id]` = `{ pos: [x, z], r, yaw, zone, owner, plinth }`.
  - `pos` 전시물(받침) 가운데, `r` 전시물·소품이 차지해도 되는 반지름. **r 밖으로 나가지 않는다.**
  - `yaw` 전시물 앞면이 보는 방향(북쪽 줄 0 = 남쪽(통로)을 봄, 남쪽 줄 π = 북쪽(통로)을 봄).
  - `plinth` 껍데기 받침 꼴(`round`·`box`·`wall`). 작업자는 바꿔도 된다(`plinthFor(c, slot)` 가 꼴대로 짓고 윗면 높이를 돌려준다).
- 지킬 빈자리(주인 몫, 물체·충돌을 두지 않는다):
  - 가운데 통로 z −2.4 ~ 2.4.
  - 둘째 구역 레일 x −5.4 ~ 11.4, z −5.3 ~ −2.5(침목·레일은 room.ts, 충돌 없음 — 레일 위를 걸어서 건넌다).
  - 바닥 연도 띠: 구역 경계 x ± 0.7. 구역 입구 패널: 경계 x ~ 경계 x + 1.2, z 8.8 ~ 12.0.
  - 벽에서 1 m 안(|z| > 12), 문 앞(|x| > 28.4 이고 |z| < 3), 천장 y > 6.
  - 들어가는 곳 안내판: [−23.4, 0](통로 가운데, 너비 2.7 m).
  - 이미 놓인 소품: 침목 더미 [−3.3, 5.9], 신호기 [10.2, −6.3], 짐수레 [10.6, 5.4], 나무 상자 [13.8, 5.15], 닻 [19.6 ~ 20.6, −11.4], 역 의자 [27.2, 4.0], 역 시계(천장, [25.6, 0]).

## 전시대 짓는 함수 꼴

```ts
// b/trevithick.ts 처럼 전시대마다 한 파일
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, ... } from '../common';
import type { Slot } from '../zone';
import { TREV, STATIONS } from '../data';

export function build(c: Ctx, slot: Slot, tags: TagBag): Part {
  const top = plinthFor(c, slot, c.M.glowB);        // 받침(정적 묶음)
  // 움직이지 않는 것 → c.statics.add(...)  (구역 index 가 끝에 재질별로 합친다)
  // 움직이는 것   → c.kit.root.add(...)
  tags.add(TREV.title, [x, top + 1.6, z], { yaw: slot.yaw, color: B_COLOR });   // 이름표는 모아서 한 판
  const exp = new Exp({ title, line, desc, view, build: (x, p) => { ... }, after: (x, p) => infoInto(p, STATIONS[slot.id], B_COLOR) });
  c.kit.station({ id: slot.id, title: TREV.title, pos: [...], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, experience: exp, desc: STATIONS[slot.id].desc });
  return { update(dt, t) { ... }, dispose() { exp.exit(); } };
}
```

- **전시대 하나에 `c.kit.station` 한 번**, id 는 `slot.id` 그대로(진행 집계·수첩이 이 id 를 센다). `extra` 전시대는 만들지 않는다.
- 다 지었으면 구역 `x/index.ts` 의 `BUILT` 표에 한 줄: `'steam-trevithick': build`. 표에 없는 자리는 `shellStation(c, slot, tags)` 이 받침 + 제목 이름표 + 설명 카드(여섯 물음·함께 알아 둘 것·사진 칸)로 채운다.
- 구역 index 의 꼴(바꾸지 않는다): `buildZoneB(c: Ctx): Zone` — `slotsOf('B')` 를 돌며 `BUILT[id]` 또는 `shellStation`, 끝에 `tags.flush(c.kit.root, 'steam:b:tags')`, `zoneOf(parts, 전시대 수)`.
- 퀴즈(`steam-quiz`)는 `kit.station({ ..., quiz: QUIZ.items })` 로 등록해 두었다(d/quiz.ts). 문제·정답 자리는 data.ts 그대로.

## 공통 도우미(common.ts)

- 색: `ST_COLOR`(철도 초록)·`ST_STEAM`, 구역색 `A_COLOR`(벽돌)·`B_COLOR`(철도 초록)·`C_COLOR`(바다)·`D_COLOR`(역 시계 황동), 빛 `FIRE`·`GAS`·`COOL`.
- 재질 `c.M`: 받침·빛 띠(`glowA` ~ `glowD`)·벽돌·무쇠·레일 강철·황동·구리·나무·침목·석탄·돌·물·증기·유리·종이·불·초록 칠·붉은 칠 …
- 짓기: `addStatic`·`roundPlinth`·`boxPlinth`·`plinthFor`·`light`(그림자는 주인만 — 작업자는 `shadow` 를 쓰지 않는다)·`tag`·`tagSheet`·`TagBag`·`canvasTex`·`Board`·`rod`·`placeRod`·`disposeTree`.
- 창: `Exp`·`infoExp`·`infoInto`(여섯 물음 카드 + 함께 알아 둘 것 + 사진 칸 + 더 보기)·`ensureCss`·`el`·`resultLine`(ok 성공 / bad 실패 까닭 / info 안내)·`levelRow`(쉬움/보통)·`pickOn`·`fitView`·`focusFit`·`slotView`.
- 꼬리표: `src/tech/shared/note.ts` 의 `noteEl('exp')`(체험용 숫자예요)·`noteEl('simple')`(단순하게 그린 모형이에요) 등. 꼬리표 글을 data.ts 에 따로 쓰지 않는다.
- 사진: `photosInto(parent, id)` 가 `src/tech/trans/photos.ts` 의 사진 표에서 그 전시대 사진만 넣는다(표가 비어 있으면 아무것도 넣지 않는다).

## 화면 글 규칙(판정 docs/tech-text/trans/_rulings.md)

- 글은 모두 data.ts 에서. 숫자·이름은 값 표 `docs/tech-values-trans-1.md` 「채택」 줄만, 주석에 T1-번호.
- 증기 압력은 「1제곱인치에 ○파운드」만(기압으로 바꾼 값 없음). 레인힐은 로켓호만 이름. 회사 이름·로고 없음. 스톡턴–달링턴 「말이 끈 구간」 없음.
  경인선 「누가」는 사람·회사 이름 없이. 표준시는 「동경 135도 기준」과 철도가 시각을 맞추게 한 것만.
- 뉴커먼 기관: 피스톤을 내리는 것은 **공기의 압력** — 「증기가 피스톤을 민다」고 쓰지 않는다. 와트를 증기 기관을 처음 만든 사람으로 쓰지 않는다.
- 「~해요」체, 영문자는 단위·기호만, 「준비 중」 같은 안의 사정을 화면에 쓰지 않는다. `node scripts/tech-banned-words.mjs` 통과.

## 그리기 호출

관 전체 300 이하(밝은·어두운 모드, 위에서 · 눈높이). 정적인 것은 `c.statics` 에, 이름표는 `TagBag` 에 모은다. 움직이는 부품만 따로 둔다.
