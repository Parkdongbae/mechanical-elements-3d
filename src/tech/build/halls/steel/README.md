# 철과 콘크리트의 관(`steel`) — 구역 약속

짜임은 같은 박물관 아치와 돔의 관(`src/tech/build/halls/arch/README.md`)과 같다. 같은 이름의 도우미는 같은 일을 한다.
겉모습: 거푸집 자국이 남은 노출 콘크리트 벽, 벽 앞 강철 H자 기둥, 천장의 I자 보 격자(묶음 `steel:ceiling` — 위에서 내려다볼 때 숨김),
매끈한 콘크리트 바닥, 첫째·둘째 구역 경계(x −11)의 강철 문틀(걸어서 지나감).

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문, 구역 짓는 차례, 정적 묶음 합치기, 천장 숨기기 |
| `zone.ts` | 주인 | 방 크기, 구역 경계, 보 마당 자리, **전시대 14개 자리(SLOTS)**, `Zone`·`Slot` |
| `data.ts` | 주인 | 방·패널 글, **전시대 14개의 공통 칸**(STATIONS: 제목·한 줄·설명·여섯 물음·함께 알아 둘 것·더 보기·`part`·`labels`), ★ BEAM 글, QUIZ. 구역 체험 글은 `x/text.ts` 를 다시 내보낸다 |
| `x/text.ts` | 작업자 | 그 구역 체험 글(조작 단추·쉬움/보통·성공·모든 실패 글). **아무것도 import 하지 않는다**(돌고 도는 가져오기 막기) |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·창 도우미, 힘 화살표, `photoStand`, `ibeamGeo`, `shellStation`·`Exp`·`Part`·`StationBuilder` |
| `room.ts` | 주인 | 벽·기둥·천장 보·바닥·띠·문틀·소품·패널 |
| `beam/` | 주인 | ★ `steel-beam` 철근 콘크리트 보 만들기 — `sim.ts` 셈(처짐·휨·버티는 짐), `scene.ts` 전용 장면과 보·거푸집 모형, `index.ts` 보 마당 겉모습과 네 단계 체험 |
| `a/` | 작업자 | `steel-cement-why`, `steel-cement-build`, `steel-mix`, `steel-formwork` |
| `b/` | 작업자 | `steel-rebar-why`, `steel-truss` |
| `c/` | 작업자 | `steel-elevator`, `steel-frame`, `steel-curtain`, `steel-crane` |
| `d/` | 작업자 | `steel-korea`, `steel-compare`, 주인이 지어 둔 `steel-quiz`(`d/quiz.ts`) |

## 자리(zone.ts)

- 방 60 × 26 m, 높이 8 m(천장 보 아랫면 6.6 m), 가운데 [0, 0]. 북쪽 −z, 남쪽 +z. 서쪽 문 = 나무 집의 관, 동쪽 문 = 다리와 터널의 관(닫혀 있으면 로비).
- 구역 x: 들어가는 곳 −30 ~ −26, A −26 ~ −11, B −11 ~ 3, C 3 ~ 19, D 19 ~ 30.
- `SLOTS[id]` = `{ id, pos, r, yaw, zone, owner, plinth }`. **r 밖으로 나가지 않는다.** 북쪽 줄 yaw 0(남쪽 통로를 봄), 남쪽 줄 yaw π.
- `plinthFor(c, slot, glow)` 가 받침을 짓고 **윗면 높이를 돌려준다(전시물은 그 값 위에)**.

| id | pos | r | zone | 주인 |
|---|---|---|---|---|
| steel-cement-why | [−22.6, −7.4] | 2.2 | A | 작업자 |
| steel-cement-build | [−20.0, 7.4] | 2.4 | A | 작업자 |
| steel-mix | [−17.0, −7.4] | 2.3 | A | 작업자 |
| steel-formwork | [−14.2, 7.4] | 2.2 | A | 작업자 |
| steel-rebar-why | [−7.8, 7.4] | 2.2 | B | 작업자 |
| steel-beam ★ | 마당 앞 [−6.0, −6.6] | 3.4 | B | 주인 |
| steel-truss | [−0.6, 7.4] | 2.2 | B | 작업자 |
| steel-elevator | [6.0, −7.4] | 2.2 | C | 작업자 |
| steel-frame | [8.8, 7.4] | 2.3 | C | 작업자 |
| steel-curtain | [12.2, −7.4] | 2.2 | C | 작업자 |
| steel-crane | [15.6, 7.4] | 2.6 | C | 작업자 |
| steel-korea | [22.4, −7.4] | 2.3 | D | 작업자 |
| steel-compare | [24.8, 7.4] | 2.3 | D | 작업자 |
| steel-quiz | [27.4, −7.2] | 1.3 | D | 주인이 지어 둠 |

- 지킬 빈자리: 가운데 통로 z −2.4 ~ 2.4, 띠 자리 경계 x ± 0.7, 구역 입구 패널 경계 x + 0.6 ~ 1.4 · z 9.0 ~ 11.8, 강철 문틀 기둥 x −11.4 ~ −10.6 · |z| 9.6 ~ 13,
  벽에서 1 m 안(|z| > 12), 문 앞(|x| > 28.4 이고 |z| < 3), 천장 y 6.6 위, ★ 보 마당 x −9.4 ~ −2.6 · z −12.6 ~ −8.0.
- 벽 패널: 북쪽 벽 x −18(포틀랜드 시멘트와 철근 콘크리트의 여섯 물음), 11(엘리베이터와 철골의 여섯 물음) / 남쪽 벽 x −24(힘의 색), 0(힘의 줄기).

## 전시대 짓는 함수 꼴

```ts
export function build(c: Ctx, slot: Slot, tags: TagBag): Part {
  const top = plinthFor(c, slot, c.M.glowA);          // 받침, 윗면 높이
  // 움직이지 않는 것 → c.statics.add(...), 움직이는 것 → c.kit.root.add(...)
  tags.add(STATIONS[slot.id].title, [...], { yaw: slot.yaw, color: A_COLOR });
  photoStand(c, slot, top, { lx: 0.9 });               // 사진 표에 사진이 있으면 액자
  const exp = new Exp({ ..., after: (_x, p) => infoInto(p, STATIONS[slot.id], A_COLOR) });
  c.kit.station({ id: slot.id, ..., experience: exp });
  return { update(dt, t) {...}, dispose() { exp.exit(); } };
}
```

- 전시대 하나에 `c.kit.station` 은 한 번만, id 는 `slot.id`. 다 지었으면 구역 `x/index.ts` 의 `BUILT` 에 한 줄.
- 창의 단추에는 `data-k` 를 단다(`btn(text, k, fn)`) — 검증 스크립트가 누른다. 모든 체험에 `demo`(시범 보기)·`reset`.
- 재질 이름은 `steel:`, CSS 클래스는 `sl-`(전역 `.mk-btn.is-on` 대신 `.mk-btn.sl-on`). 그림자 조명은 주인만.
- 이 박물관 파일은 CRLF 다. 새 파일은 `printf '//@@\r\n' > 파일` 로 만들고 Read 뒤 Edit 로 `//@@` 를 바꾼다(sed -i·스크립트 통째 쓰기 금지).

## 힘 색(건설기술 박물관 공통)

- `PUSH`(누르는 힘, 붉은 계열) · `PULL`(당기는 힘, 푸른 계열). 글은 `FORCE.push`(눌려요)·`FORCE.pull`(당겨져요).
- **눌려요 = 붉은 화살표 두 개가 서로 마주 본다(→ ←). 당겨져요 = 푸른 화살표 두 개가 서로 등진다(← →).** 색만으로 구분하지 않고 화살표·낱말을 함께.
- `Arrow3`, `arrow2d`·`pushPair2d`·`pullPair2d`, `forceLegend()`.

## 화면 글 규칙

- 글 바탕 `docs/tech-text/build/steel.md`, 판정 `docs/tech-text/build/_rulings.md`(판정이 앞선다), 숫자·해·이름은 `docs/tech-values-build-2.md` 「채택」만(주석에 B2 번호).
- 「~해요」체, 영문자는 단위만, 「세계 최초」·순위·상표·로고 없음(회사 이름은 값 표 「채택」 줄이나 그 출처로 확인된 것만), 붕괴·사고 없음(「휘어요」「금이 가요」까지), 내부 사정 글 없음.
- 체험용 숫자·단순 모형에는 `noteEl('exp' | 'simple' | 'size' | 'faster')`.

## 그리기 호출

- 관 전체 어느 시점에서도 250 아래 목표(300 넘지 않게). 정적인 것은 `c.statics`, 이름표는 `TagBag`.
- 검증: `scripts/tech-steel-verify.mjs`(그림 `shots/tech/steel-*.png`), ★ 상태는 개발 모드 `window.__steelBeam.state()`.
