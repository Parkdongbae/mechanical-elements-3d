# 기술과 사회의 관(`change`) — 구역 약속

본보기는 제조기술 박물관 기계와 공장의 관(`src/tech/manu/halls/machine/`)이다. 꼴·도우미·검증 방법을 그대로 본떴다.
관 주인은 방(`room.ts`), 글(`data.ts`), 도우미(`common.ts`), 자리(`zone.ts`), ★ 사슬 선반(`chain/`), 퀴즈(`d/quiz.ts`)를 지었다.
겉모습은 서쪽에서 동쪽으로 걸으며 시대가 바뀌는 긴 전시실이다. 벽이 구역마다 바뀐다(A 흙벽과 돌, B 벽돌과 나무 들보, C 회벽과 전등, D 흰 판과 푸른 빛줄). 통로 바닥에는 「시간의 길」 띠가 동쪽으로 흐른다.

## 파일

| 파일 | 주인 | 하는 일 |
|---|---|---|
| `index.ts` | 주인 | 방·문, 구역 짓는 차례, 정적 묶음 합치기, 천장 숨기기, `lampKeeper` |
| `zone.ts` | 주인 | 방 크기, 구역 경계, **전시대 11개 자리(SLOTS)**, `Zone`·`Slot` 꼴 |
| `data.ts` | 주인 | **화면 글 전부**(전시대 글·여섯 물음·체험 글·퀴즈)와 V1 번호 주석. 작업자는 읽기만 한다 |
| `common.ts` | 주인 | 색·재질, 받침·조명·이름표·사진 액자·톱니·납작 벨트 도우미, 창 도우미(`orderGame` 카드 순서 잇기 포함) |
| `room.ts` | 주인 | 벽·바닥·천장 구역 표지, 연도 띠, 입구 패널, 소품, 나가는 길 |
| `a/` | 작업자 | 첫째 구역 「돌과 불과 농사」: `change-tool`, `change-farm` |
| `b/` | 작업자 | 둘째 구역 「인쇄와 기계의 시대」: `change-print`, `change-steam`, `change-rail` |
| `c/` | 작업자 | 셋째 구역 「전기와 먼 곳」: `change-power`, `change-near` |
| `d/` | 작업자 + 주인 | 넷째 구역: `change-info`, `change-time`(작업자), `change-quiz`(주인 `d/quiz.ts`) |
| `chain/` | 주인 | ★ `change-chain` 사슬 선반(방 안 겉모습)과 전용 장면(isolate) 체험 |

## 자리(zone.ts)

- 방 64 × 22 × 7 m, 가운데 [0, 0]. 북쪽 −z, 남쪽 +z. 시간은 서쪽(−x)에서 동쪽(+x)으로.
- 구역 x: 들어가는 곳 −32 ~ −28, A −28 ~ −14, B −14 ~ 6, C 6 ~ 18, D 18 ~ 32.
- `SLOTS[id]` = `{ id, pos: [x, z], r, yaw, zone, owner, plinth }`. 모형·소품은 `r` 밖으로 나가지 않는다. 북쪽 줄 yaw 0(남쪽 통로를 봄), 남쪽 줄 yaw π.
- **전시대 윗면 y 는 `plinthFor`(또는 `frame`)가 돌려준 값**만 쓴다(받침 꼴 box: 윗면 0.8 m, 반 너비 ≤ 1.3, 반 깊이 ≤ 0.8 — `plinthSize(slot)`).
- 지킬 빈자리: 가운데 통로 |z| < 2.4(물체·충돌 없음), 띠 자리 경계 x ± 0.7, 구역 입구 패널(경계 x + 0.5 ~ 1.2, z 7 ~ 10), 벽에서 0.9 m, 문 앞, 천장 y 5.2 위, ★ 사슬 선반 x 22.6 ~ 27.4 · z −11 ~ −5.8.

| id | pos | zone |
|---|---|---|
| change-tool | [−23.4, −6.2] | A |
| change-farm | [−18.4, 6.2] | A |
| change-print | [−9.6, −6.2] | B |
| change-steam | [−3.6, 6.2] | B |
| change-rail | [2.2, −6.2] | B |
| change-power | [10.0, 6.2] | C |
| change-near | [14.4, −6.2] | C |
| change-info | [21.6, 6.2] | D |
| change-chain | 선반 앞 [25, −6.6] | D(주인) |
| change-time | [27.0, 6.2] | D |
| change-quiz | [29.8, −5.6] | D(주인) |

## 전시대 짓는 함수 꼴

```ts
export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frame(c, s, tags, TOOL.title);            // 받침 + 모형 묶음 f.g(윗면 가운데, 앞 +z) + 제목 이름표 + 조명
  // 움직이지 않는 것 → c.statics.add(...)(월드 좌표, 끝에 합쳐짐) 또는 f.g 안에 넣고 collapseKeep(f.g, [움직이는 것들])
  const exp = new Exp({ title, line, desc, view: frontView(f, 1.9, 1.0, 0.3), build: (x, p) => {...}, after: (_x, p) => infoInto(p, STATIONS[s.id], A_COLOR), exit });
  c.kit.station({ id: s.id, title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.4, experience: exp, desc: STATIONS[s.id].desc });
  return { update(dt, t) {...}, dispose() {...} };
}
```

- 전시대 하나에 `c.kit.station` 은 한 번만, id 는 `slot.id`. 다 지으면 구역 `x/index.ts` 의 `BUILT` 표에 한 줄.
- 체험 상태 훅: `setHook('__cgA' | '__cgB' | '__cgC' | '__cgD', { fast, state() })` — `state()` 는 `{ id, kind, text, ... }`(kind = 결과 줄 ok/bad/info).
- 재질 이름 `cg:`, CSS 클래스 `cg-`. 카드 순서 체험은 `orderGame`(쉬움 = 칸과 카드에 같은 고리 모양, `why` 로 실패 까닭).
- 3D 사진은 `photoWall(c, stationPhotos(id)[0], pos, yaw, width)` — 사진 판 1 + 출처 글은 관 한 판. 창 안 사진은 `infoInto` 가 넣는다.
- 톱니는 `gear`(맞물린 둘은 서로 반대로, 잇수 비로), 벨트는 `flatBelt`(넓은 면이 풀리 테를 감쌈, `beltTexture` offset 을 흘려 도는 것이 보이게).

## 화면 글 규칙

- 글은 모두 `data.ts` 에서. 숫자·연도·이름은 값 표 「채택」 줄만(주석의 V1 번호). 「~해요」체, 한글만(단위·기호 예외).
- 회사·기관 이름은 값 표 「채택」 줄에 확인된 것만 쓴다. 상표·로고·홍보 문장, 인물 초상, 정치·종교·전쟁·무기, 사고·다치는 장면 없음. 「세계 최초」류 없음.
- 『직지』는 `change-print` 설명 한 곳. 사슬 ①②③ 나쁜 영향은 채점 없는 「내 생각」, 사슬 ⑤ 두 갈래 모두 정답, 빈 사슬 칸은 채우지 않음, 앞날은 물음.
- 체험용 숫자·단순한 모형에는 `noteEl('exp' | 'simple' | 'size' …)` 꼬리표.

## 그리기 호출

- 관 전체 어느 시점에서도 250 아래(300 을 넘지 않게). 전시대 하나가 따로 그리는 메시(정적 묶음 밖)는 12 개 안쪽.
- 검증: `node scripts/tech-soc-change-verify.mjs "<명령|…>" [크기] [밝기]`, 그림은 `shots/tech/socc-*`. ★ 상태는 `HOOK=__changeChain`.
