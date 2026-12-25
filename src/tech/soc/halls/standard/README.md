# 표준과 적정 기술의 관(`standard`) — 구역 약속

기술과 사회 박물관(`soc`)의 셋째 관. 주인은 방·zone·data·common·★ 마을 모형 탁자(`village/`)·퀴즈(`d/quiz.ts`)를 지었다.
전시대 여덟 개는 전시대마다 한 파일이고, 모두 채워져 있다.
겉모습: 서쪽 반(A·B)은 바닥에 옅은 1 m 모눈이 그어진 밝은 「규격 시험실」, 셋째 구역(C)은 흙빛 마을 마당 바닥, 넷째 구역(D)은 차분한 판.

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문, 구역 짓는 차례, 정적 묶음 합치기, `lampKeeper`(체험 첫 진입 멈춤 막기) |
| `zone.ts` | 주인 | 방 크기, 구역 경계, **전시대 10개 자리(SLOTS)**, `Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(전시대 글·여섯 물음·체험 글·마을 카드·퀴즈)와 값 번호 주석. 작업자는 읽기만 한다 |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·그림판·사진 액자, `frame`·`Exp`·`infoInto`·`tabRow`·`Marker`·`setHook`·`stationHook` |
| `room.ts` | 주인 | 바닥(모눈·흙 마당·통로 점선·횡단보도), 주제 띠, 구역 입구 패널, 들어가는 글, 나가는 길, 소품 |
| `a/what.ts` | 작업자 | `standard-what` 생활 속 표준 거리 |
| `b/fit.ts`·`b/paper.ts`·`b/move.ts` | 작업자 | `standard-fit`·`standard-paper`·`standard-move` |
| `c/appro.ts`·`c/cool.ts`·`c/carry.ts` | 작업자 | `standard-appro`·`standard-cool`·`standard-carry` |
| `village/` | 주인 | ★ `standard-village` 그 마을에 맞는 기술 고르기(탁자 위 마을 모형 `scene.ts` + 다섯 단계 체험 `index.ts`) |
| `d/compare.ts` | 작업자 | `standard-compare` 정하는 곳과 견줌 |
| `d/quiz.ts` | 주인 | `standard-quiz` 6문제 |

## 자리(zone.ts)

- 방 52 × 24 × 6.5 m, 가운데 [0, 0]. 북쪽 −z, 남쪽 +z. 서쪽 문 = 기술과 사회의 관, 동쪽 문 = 문제 해결의 관(닫혀 있으면 로비).
- 구역 x: 들어가는 곳 −26 ~ −22, A −22 ~ −13, B −13 ~ 3, C 3 ~ 19, D 19 ~ 26.
- `SLOTS[id]` = `{ id, pos: [x, z], r, yaw, zone, owner, plinth }`. `r` 밖으로 나가지 않는다. 북쪽 줄 yaw 0(남쪽 통로를 봄), 남쪽 줄 yaw π.
- `plinth`: `round`(반지름 ≤ 1.1, 높이 0.75) · `box`(1.6 × 1.0, 0.8) · `wide`(2.6 × 1.2, 0.78) · `wall`(받침 없음). 윗면 높이는 **반드시 `plinthFor`(또는 `frame`)가 돌려준 값**을 쓴다. 윗면 크기는 `plinthSize(slot)`.

| id | pos | zone | plinth |
|---|---|---|---|
| standard-what | [−17.4, −6.6] | A | wide |
| standard-fit | [−9.4, 6.6] | B | wide |
| standard-paper | [−5.4, −6.6] | B | box |
| standard-move | [−0.6, 6.6] | B | wide |
| standard-appro | [5.6, −6.6] | C | round |
| standard-cool | [6.8, 6.6] | C | box |
| standard-carry | [11.2, −6.6] | C | wide |
| standard-village ★ | [13.8, 7.0] | C | wall(주인) |
| standard-compare | [22.2, −6.6] | D | wide |
| standard-quiz | [23.0, 6.8] | D | round(주인) |

- 지킬 빈자리: 가운데 통로 z −2.4 ~ 2.4(물체·충돌 없음), 띠 자리 경계 x ± 0.7, 구역 입구 패널(경계 x + 0.85, z 8.15 ~ 10.85), 벽에서 1 m 안(|z| > 11), 문 앞(|x| > 24.4 이고 |z| < 3), 들어가는 글 [−23.6, −4.6].
- 이미 놓인 소품(이름표 없음): 교실 책상과 의자 [−16.2, 10.4], 컨테이너 더미 [−1.4 ~ 0.95, −10.6], 흙담 [3.9 ~ 8.1, −11.4], 항아리 둘 [15.6 ~ 16.3, −10.7], 바닥 횡단보도 [−19.6 ~ −15.4, 6.6].

## 전시대 짓는 함수 꼴

```ts
import { type Ctx, type Part, type TagBag, frame, frontView, Exp, infoInto, hangPhotos, standPos, addStation, stationHook, ... } from '../common';
import { FIT, STATIONS, UI, fill } from '../data';
export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, FIT.title, FIT.part, 1.3);   // 받침 + 모형 묶음 f.g(윗면 가운데, 앞 +z) + 이름표 + 조명
  // 움직이지 않는 것 → c.statics(바깥 좌표) 또는 f.g 안에 두고 collapseKeep(f.g, [움직이는 것])
  hangPhotos(c, s);                                         // 사진 표(SOC_PHOTOS)의 이 전시대 사진을 뒤쪽 판에 건다
  const exp = new Exp({ title, line, desc, view: frontView(f, 2.4, 1.4, 0.3), build: (x, p) => { ... }, after: (x, p) => infoInto(p, STATIONS[s.id], 색) });
  addStation(c, { id: s.id, title, pos: standPos(s), exp, bubbleY: f.top + 1.2, verb: UI.try });
  return { update(dt, t) { ... }, dispose() { exp.exit(); } };
}
```

- **전시대 하나에 `kit.station`(= `addStation`)은 한 번만**, id 는 `slot.id`. `extra` 전시대는 만들지 않는다.
- 구역 `x/index.ts` 의 `BUILT` 표는 이미 전시대 파일을 가리킨다. 꼴은 바꾸지 않는다.
- 체험 상태 훅: `stationHook(s.id, { state: () => ({...}) })` 를 enter 에서 달고 exit 에서 `null`. 검증 스크립트가 `window.__scSt[id].state()` 를 읽는다.
- 재질 이름은 `sc:`, CSS 클래스는 `sc-`. `.mk-btn.sc-on` 을 쓴다. 그림자 조명은 주인만.

## 화면 글 규칙

- 글은 모두 data.ts 에서 가져온다(숫자·이름은 값 표 「채택」 줄만). 모자란 글은 주인에게 보고한다.
- 「~해요」체, 한글만(단위·기호와 `A0`·`A4` 예외), 상표·회사 이름·인물 초상·정치·종교·전쟁·무기 없음, 사고·다치는 장면 없음.
- 적정 기술 장면은 사람 모습 없이 도구와 원리 중심으로(가난을 구경거리로 그리지 않는다).
- 꼬리표는 `noteEl('exp')`·`noteEl('simple')`·`noteEl(TAILS.filter)` 처럼 붙인다.

## 그리기 호출

- 관 전체 250 아래 목표(300 넘지 않게). 정적인 것은 `c.statics`, 이름표는 `TagBag`, 움직이는 부품만 따로. 같은 꼴 여럿은 합치거나 InstancedMesh.
- 판 글씨는 `Board`(조명을 받지 않는 재질)로 — 조명 반사로 옅어지지 않는다.
- 검증: `node scripts/tech-soc-standard-verify.mjs "<명령|…>"`, 그림은 `shots/tech/socs-*.png`. ★ 상태는 `window.__scVillage.state()`.
