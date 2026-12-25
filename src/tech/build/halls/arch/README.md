# 아치와 돔의 관(`arch`) — 구역 껍데기 약속

관 주인은 방, 첫째 구역(A), ★ 아치 쌓기 마당을 지었다.
나머지 구역은 껍데기로 먼저 놓아 두었다. 둘째 b/(작업자 몫 두 자리), 셋째 c/, 넷째 d/의 전시대 자리·받침·등록이 들어 있다.
구역 작업자가 이 약속만 지키면 서로 부딪히지 않고 자기 전시대를 채울 수 있다.
겉모습은 돌로 쌓은 아치 회랑이다. 벽은 사암 마름돌, 천장은 둥근 볼트와 띠 아치, 바닥은 사암 판석이다. 첫째·둘째 구역 경계(x −12)에는 걸어서 지나가는 큰 돌 아치가 선다.

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문을 짓고 구역을 짓는 차례를 정한다. 정적 묶음을 합치고 천장을 숨긴다(`ceilingHider`) |
| `zone.ts` | 주인 | 방 크기, 구역 경계, 아치 쌓기 마당 자리, **전시대 14개 자리(SLOTS)**, `Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(14 전시대 글, 여섯 물음, 체험 글, 퀴즈)와 B1 번호 주석. 작업자는 읽기만 한다(고칠 것은 주인에게 보고) |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·창 도우미, **힘 색·화살표 도우미**, `shellStation`·`Exp`·`Part`·`StationBuilder` |
| `room.ts` | 주인 | 벽·벽 기둥·볼트 천장, 바닥(구역색·판석 길·화살표), 주제 띠, 큰 돌 아치, 소품, 패널 |
| `a/` | 주인 | 첫째 구역 「돌 보 다음의 걸치기」: `arch-why`(why.ts), `arch-vs-beam`(vsbeam.ts), `arch-chain`(chain.ts) |
| `stack/` | 주인 | ★ `arch-build` 아치 쌓기. 계산(`sim.ts`), 모형(`models.ts`), 마당 장면(`scene.ts`), 체험(`index.ts`) |
| `b/` | 작업자 | 둘째 구역 「아치를 쌓고 받쳐요」 중 `arch-thrust`, `arch-buttress` |
| `c/` | 작업자 | 셋째 구역 「로마의 물길·콘크리트·돔」: `arch-aqueduct`, `arch-concrete`, `arch-dome` |
| `d/` | 작업자 | 넷째 구역 「우리 땅의 홍예와 견줌」: `arch-korea-bridge`, `arch-icehouse`, `arch-cheomseongdae`, `arch-compare`, 주인이 지어 둔 `arch-quiz`(`d/quiz.ts`) |

`stack/models.ts` 의 `ArchRig` 는 받침·홍예틀·쐐기 꼴 돌 9개·힘 화살표·보를 가진 모형이다.
옆으로 미는 힘(`arch-thrust`)이나 버팀벽(`arch-buttress`)에서 같은 아치가 필요하면 `wedgeGeo` 로 짓는 것을 권한다. `ArchRig` 를 그대로 쓰고 싶으면 주인에게 알린다.

## 자리(zone.ts)

- 방 크기는 60 × 26 m, 벽 높이 9 m(볼트가 벽 쪽 5.0 m에서 솟아 가운데 8.8 m)이고 가운데가 [0, 0]이다. 북쪽이 −z, 남쪽이 +z다.
- 시간은 서쪽(−x)에서 동쪽(+x)으로 흐른다. 서쪽 문은 흙과 돌의 관으로, 동쪽 문은 나무 집의 관으로 간다(닫혀 있으면 로비).
- 구역 x:
  - 들어가는 곳 −30 ~ −26
  - A −26 ~ −12
  - B −12 ~ 6
  - C 6 ~ 18
  - D 18 ~ 30
- 전시대 자리는 `SLOTS[id]` = `{ id, pos: [x, z], r, yaw, zone, owner, plinth }` 이다.
  - `pos` 는 전시물(받침)의 가운데다.
  - `r` 은 전시물과 소품이 차지해도 되는 반지름이다. **r 밖으로 나가지 않는다.**
  - `yaw` 는 전시물 앞면이 보는 방향이다. 북쪽 줄은 0(남쪽 통로를 봄), 남쪽 줄은 π(북쪽 통로를 봄)다.
  - `plinth` 는 껍데기 받침의 꼴이다(`round`·`box`·`wall`). 작업자가 바꿔도 된다. `plinthFor(c, slot)` 가 그 꼴대로 받침을 짓고 윗면 높이를 돌려준다(round 0.75, box 0.8).
- 자리 표:

| id | pos | r | zone | 주인 | plinth |
|---|---|---|---|---|---|
| arch-why | [−22.2, −7.4] | 2.1 | A | 주인 | box |
| arch-vs-beam | [−19.0, 7.4] | 2.3 | A | 주인 | box |
| arch-chain | [−16.4, −7.4] | 2.0 | A | 주인 | box |
| arch-build | 마당 앞 [−6.0, −6.6] | 3.4 | B | 주인 | wall |
| arch-thrust | [−5.6, 7.4] | 2.3 | B | 작업자 | box |
| arch-buttress | [1.6, −7.4] | 2.2 | B | 작업자 | box |
| arch-aqueduct | [9.2, −7.4] | 2.3 | C | 작업자 | box |
| arch-concrete | [11.8, 7.4] | 2.1 | C | 작업자 | round |
| arch-dome | [14.8, −7.4] | 2.2 | C | 작업자 | round |
| arch-korea-bridge | [21.0, −7.4] | 2.3 | D | 작업자 | box |
| arch-icehouse | [21.6, 7.4] | 2.3 | D | 작업자 | box |
| arch-cheomseongdae | [24.8, −7.4] | 1.8 | D | 작업자 | round |
| arch-compare | [25.8, 7.6] | 2.0 | D | 작업자 | box |
| arch-quiz | [28.0, −7.2] | 1.3 | D | 주인이 지어 둠 | round |

- 지킬 빈자리(주인 몫이라 물체·충돌을 두지 않는다):
  - 가운데 판석 길 z −2.4 ~ 2.4. 바닥 그림(화살표·「판석 길」)만 있고 충돌은 없다.
  - 바닥 주제 띠: 구역 경계 x ± 0.7(B 경계는 큰 돌 아치 밑).
  - 구역 입구 패널: 경계 x + 0.8 ~ 경계 x + 1.6, z 9.0 ~ 11.8(남쪽, 서쪽을 보는 판).
  - 큰 돌 아치의 두 기둥: x −12.7 ~ −11.3, |z| 9.5 ~ 13.
  - 벽에서 1 m 안(|z| > 12), 문 앞(|x| > 28.4 이고 |z| < 3), 볼트 천장 y > 5.0.
  - 벽 기둥: 북·남 벽 x = −27, −21, −15, −9, −3, 3, 9, 15, 21, 27(띠 아치가 내려앉는 자리).
  - ★ 아치 쌓기 마당(북쪽 벽 앞) x −9.4 ~ −2.6, z −12.6 ~ −8.0. 앞(z −8.0 ~ −5.6)은 들어가는 자리다.
  - 들어가는 곳 안내판·지도: [−23.6, 0](통로 가운데).
  - 벽 패널: 북쪽 벽 x −18(첫째 구역 여섯 물음), 12(셋째 구역 여섯 물음) / 남쪽 벽 x −24(힘의 색), 0(힘의 길). 나가는 패널은 동쪽 벽 z −5.2이다.
- 이미 놓인 소품(이름표 없음):

| 소품 | 자리 |
|---|---|
| 돌 깎는 작업대·망치·정·돌 부스러기 | [−27.4, −11.6] |
| 쌓아 둔 쐐기 꼴 돌 7개 | [−14.2, 11.8] |
| 쌓아 둔 쐐기 꼴 돌 5개 | [26.4, −11.8] |
| 돌덩이 셋 | [6.8 ~ 7.4, −11.9 ~ −11.1] |
| 나무 홍예틀 | [16.6, 11.6] |
| 큰 돌 아치(걸어서 지나감) | x −12, z −13 ~ 13 |

## 전시대 짓는 함수 꼴

```ts
// a/why.ts 처럼 전시대마다 한 파일
import { type Ctx, type Part, type TagBag, plinthFor, Exp, infoInto, ... } from '../common';
import type { Slot } from '../zone';
import { THRUST, STATIONS } from '../data';

export function build(c: Ctx, slot: Slot, tags: TagBag): Part {
  const top = plinthFor(c, slot, c.M.glowB);        // 받침(정적 묶음)
  // 움직이지 않는 것 → c.statics.add(...)  (구역 index 가 끝에 재질별로 합친다)
  // 움직이는 것   → c.kit.root.add(...)
  tags.add(THRUST.title, [x, top + 1.6, z], { yaw: slot.yaw, color: B_COLOR });   // 이름표는 모아서 한 판
  const exp = new Exp({ title, line, desc, view, build: (x, p) => { ... }, after: (x, p) => infoInto(p, STATIONS[slot.id], B_COLOR) });
  c.kit.station({ id: slot.id, title: THRUST.title, pos: [...], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, experience: exp, desc: STATIONS[slot.id].desc });
  return { update(dt, t) { ... }, dispose() { exp.exit(); } };
}
```

- **전시대 하나에 `c.kit.station` 은 한 번만 부른다.** id 는 `slot.id` 그대로 쓴다. 진행 집계와 수첩이 이 id 를 센다. `extra` 전시대는 만들지 않는다.
- 다 지었으면 구역 `x/index.ts` 의 `BUILT` 표에 한 줄을 넣는다(`'arch-thrust': build`).
- 표에 없는 자리는 `shellStation(c, slot, tags)` 이 채운다. 들어가는 것은 받침, 작은 다섯 돌 아치, 제목 이름표, 「다섯 부분 중 ○○」 이름표, 설명 카드(여섯 물음·함께 알아 둘 것·사진 칸)다.
- 구역 index 의 꼴은 바꾸지 않는다.
  - `buildZoneC(c: Ctx): Zone` 이 `slotsOf('C')` 를 돌며 `BUILT[id]` 나 `shellStation` 을 부른다. B 는 `owner: 'worker'` 인 자리만 돈다(★ 마당은 a/index.ts 가 짓는다).
  - 끝에서 `tags.flush(c.kit.root, 'arch:c:tags')` 와 `zoneOf(parts, 전시대 수)` 를 부른다.
- 퀴즈(`arch-quiz`)는 `kit.station({ ..., quiz: QUIZ.items })` 로 등록해 두었다(d/quiz.ts). 여섯 문제와 정답 자리(0부터 2, 0, 3, 1, 2, 0)는 data.ts 그대로다.
- 재질 이름은 `arch:` 로, 이 관 전용 CSS 클래스는 `ar-` 로 시작한다(`AR_CSS`, `ensureCss()`). 전역 `.mk-btn.is-on` 은 쓰지 않고 `.mk-btn.ar-on` 을 쓴다.
- 체험에 들어가고 나올 때 `holdLamp(root, on)` 으로 전시대 조명을 붙잡는다(`Exp` 를 쓰면 저절로 한다).

## 힘 색과 화살표 도우미(common.ts) — 건설기술 박물관 공통 약속

- 색은 `src/tech/build/registry.ts` 의 `FORCE_PUSH`(누르는 힘, 붉은색)·`FORCE_PULL`(당기는 힘, 푸른색)을 그대로 쓴다. common.ts 에서는 `PUSH`·`PULL` 로 다시 내보낸다.
  - 어두운 판 위의 푸른 글은 `PULL_TEXT`(조금 밝은 파랑)를 쓴다.
  - 말은 data.ts 의 `FORCE.push`(눌려요)·`FORCE.pull`(당겨져요)·`FORCE.thrust`(옆으로 미는 힘)·`FORCE.resist`(받침이 버텨요)를 쓴다.
- **눌려요 = 붉은 화살표 두 개가 서로 마주 본다(→ ←). 당겨져요 = 푸른 화살표 두 개가 서로 등진다(← →).** 색을 바꾸거나 방향을 거꾸로 그리지 않는다.
- 3D 화살표: `new Arrow3(c.M.push, 0.024)` 로 만들고 `a.set(from, to, r?)` 로 놓는다. `a.group` 을 장면에 넣는다. `a.setMat(mat)`, `a.visible = …`.
  - 몸통·머리 기하는 모든 화살표가 같이 쓴다(`disposeTree` 는 그것을 버리지 않는다).
  - 눌리는 곳은 두 화살표를 맞은편에서 한 점으로 향하게, 당겨지는 곳은 한 점에서 바깥으로 향하게 놓는다(a/vsbeam.ts 의 보 위·아래 참고).
- 2D(캔버스) 화살표: `arrow2d(g, x0, y0, x1, y1, color)`, `pushPair2d(g, cx, cy, gap, len)`(마주 보는 붉은 쌍), `pullPair2d(g, cx, cy, gap, len)`(등진 푸른 쌍).
- 창 안의 범례: `forceLegend(pull = true)` 가 「→ ← 눌려요 / ← → 당겨져요」 줄을 돌려준다. 당기는 힘이 없는 체험은 `forceLegend(false)`.
- 쐐기 꼴 돌: `wedgeGeo(r0, r1, a0, a1, depth, gap?, n?, bevel?)` 는 안쪽 반지름 r0, 바깥 r1, 각 a0 ~ a1(라디안)의 돌 한 개 기하를 짓는다. 가운데가 원점이라 아치 돌을 둥글게 늘어놓기 쉽다.

## 그 밖의 공통 도우미(common.ts)

- 색: 관 색 `ARCH_COLOR`·`ARCH_2`, 구역색 `A_COLOR`(황토)·`B_COLOR`(갈색)·`C_COLOR`(올리브)·`D_COLOR`(청록), `ZONE_COLOR`·`ZONE_GLOW`, 성공 `OK_GREEN`.
- 재질 `c.M`: 사암(`stone`·`stoneDark`·`stoneLight`), 화강암, 석회, 나무(`wood`·`woodDark`), 쇠, 흙, 풀, 물, 유리, 종이, 밧줄, 힘(`push`·`pull`·`okGreen`), 받침 빛 띠(`glowA` ~ `glowD`) 등.
- 짓기: `addStatic`, `roundPlinth`, `boxPlinth`, `plinthFor`, `light`(그림자는 주인만 쓴다. 작업자는 `shadow` 를 쓰지 않는다), `tag`, `tagSheet`, `TagBag`, `canvasTex`, `Board`, `rod`, `placeRod`, `disposeTree`.
- 창: `Exp`, `infoExp`, `infoInto`(여섯 물음 카드·함께 알아 둘 것·사진 칸·더 보기), `ensureCss`, `el`, `resultLine`(ok 성공, bad 실패 까닭, info 안내), `levelRow`(쉬움/보통), `askWhy`(보통 단계의 까닭 고르기, 첫째 보기가 정답 — 화면에서는 섞인다), `pickOn`, `fitView`, `focusFit`, `slotView`.
- 꼬리표: `src/tech/shared/note.ts` 의 `noteEl('exp')`(체험용 숫자예요), `noteEl('simple')`(단순하게 그린 모형이에요), `noteEl('size')`. 꼬리표 글은 따로 쓰지 않는다.
- 사진: `photosInto(parent, id)` 가 건설기술 박물관 사진 표에서 그 전시대 사진만 넣는다.

## 화면 글 규칙(판정 docs/tech-text/build/_rulings.md, 글 docs/tech-text/build/arch.md)

- 글은 모두 data.ts 에서 가져온다. 숫자와 이름은 값 표의 「채택」 줄만 쓰고, 주석에 B1 번호를 단다.
- 이름 없는 발명의 「누가·언제」는 「여러 곳에서 오랜 세월에 걸쳐」 꼴로 쓴다. 「처음」·순위·「가장」은 쓰지 않는다.
- 낱말: 「홍예」(둥글게 쌓은 아치 전체), 「홍예틀」(나무 틀), 「쐐기 꼴 돌」, 「이맛돌」(맨 위 가운데 돌), 「받침(교대)」.
- 무너지는 장면은 「돌이 버티지 못하고 내려앉아요」 정도로만 보이고, 사람·재난은 그리지 않는다.
- 「~해요」체로 쓴다. 영문자는 단위만 쓴다. 「준비 중」 같은 안의 사정은 화면에 쓰지 않는다.
- `node scripts/tech-banned-words.mjs` 를 통과해야 한다. 글 자리 표시도 한글로 쓴다(`{수}`, `{배}`, `{단계}` 등).

## 그리기 호출

- 관 전체가 300 이하여야 한다. 밝은 모드와 어두운 모드, 위에서 본 것과 눈높이 모두 잰다.
- 지금 값(A 구역과 ★ 완성, 나머지 껍데기):
  - 위에서 볼 때 175(밝게)·182(어둡게), 폰 65.
  - 눈높이 76~172(밝게)·99~163(어둡게).
  - ★ 체험 중 11~77.
- 정적인 것은 `c.statics` 에, 이름표는 `TagBag` 에 모으고, 움직이는 부품만 따로 둔다.
- 검증 촬영은 `scripts/tech-arch-verify.mjs` 로 한다. 그림은 `shots/tech/archv-*` 에 나온다.
  - ★ 상태는 개발 모드의 `window.__archStack.state()` 로 본다(`fast` 로 배속을 바꾼다). 창의 단추는 `data-k` 로 누른다(`k:placeAbut`, `k:slot0`, `k:pull` …).
  - 첫째 구역 체험의 단추도 `data-k` 를 단다(why: `card0`~`card4`·`spot0`~`spot4`, vsbeam: `load`·`brace`, chain: `hang`·`flip`, 모두 `demo`).
