# 반도체와 자동화의 관(`chip`)

주소는 `#/tech/manu/chip` 이다. 앞 관은 대량 생산의 관(`mass`, 서쪽 문), 다음 관은 새 제조의 관(`new`, 동쪽 문)이다. 이웃 관이 닫혀 있으면 문은 로비로 간다.
전시대는 퀴즈까지 14개다(`zone.ts` 의 `STATION_COUNT` = `registry.ts` 의 `stations`).

## 구역(서 → 동)

| 구역 | x | 전시대 |
|---|---|---|
| A 작은 스위치를 만들어요 | −26 ~ −11 | `chip-tube-why` · `chip-transistor-who` · `chip-transistor-how` |
| B 한 조각에 여러 소자를 | −11 ~ 6 | `chip-ic-who` · ★ `chip-wafer-game` · `chip-cleanroom` · `chip-smaller` |
| C 숫자로 움직이는 기계 | 6 ~ 18 | `chip-nc-who` · `chip-nc-coord` · `chip-robot-arm` |
| D 스스로 맞추는 공장 | 18 ~ 30 | `chip-feedback` · `chip-warehouse` · `chip-compare` · `chip-quiz` |

구역은 때의 차례가 아니므로 바닥 띠에 연도를 쓰지 않는다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `index.ts` | 방과 전시대를 짓는 차례, 정적 묶음, 나갈 때 비우기 |
| `zone.ts` | 방 크기, 구역 경계, 전시대 자리(`SLOTS`) |
| `data.ts` | 화면 글 전부와 값 번호 주석, 퀴즈, 쓰지 않는 사진(`PHOTO_SKIP`) |
| `common.ts` | 색·재질, 받침, 조명, 이름표 판, 창 부품, 사진 액자 |
| `kit.ts` | 체험 뼈대 `Lab`, 시범 `Script`, 차례 카드·나누기 카드·물음·할 일 줄·막대 |
| `mech.ts` | 꼭짓점 색 모양(상자·원기둥·막대·전선) |
| `props.ts` | 알갱이·상자 무리(`InstancedMesh`), 길을 따라 흐르는 점, 웨이퍼 |
| `room.ts` | 벽·천장·바닥·구역 표지·패널 |
| `a/` `b/` `c/` `d/` | 구역별 전시대. 파일 하나가 전시대 하나 |
| `wafer/` | ★ 회로 새기기. `sim.ts` 셈, `scene.ts` 전용 장면, `index.ts` 체험 |

## 약속

- 화면 글은 `data.ts` 에만 둔다. 사실·연도·이름은 값 표 「채택」 줄만 쓴다.
- 이름표는 관 전체를 한 판으로 그린다(`f.label`). 움직이는 부품의 이름표는 `f.tags(부모, …)` 로 붙인다.
- 정지한 모양은 `addStill` 로 모아 한 번에 그린다. 새 물체를 더하면 `sweep` 으로 그리기 호출이 210 아래인지 본다.
- 시범 중에 단추를 누르면 시범을 멈추고 처음부터 시작한다. 시범이 채운 답은 비운다.
- 전류는 닫힌 길에서만 흐른다. 부품을 벌리면 전류 점을 끈다.
- ★ 의 차례는 막 입히기 → 감광액 바르기 → 빛 쪼이기 → 현상 → 깎기다. 결과 무늬는 `sim.ts` 의 `verdict` 가 정한다.
- `chip-robot-arm` 의 비스듬한 틀은 손끝보다 `SLIDE` 만큼 앞에 있다. 여섯 관절을 켜고 놓을 때만 토막을 밀어 넣는다.

## 검증

개발 서버(5282)를 띄운 뒤 `node scripts/tech-manu-chip-verify.mjs "<명령|명령…>" [1280x800|390x844] [bright|dark]`.

- 열고 누르기: `open:chip-tube-why|k:heat|s:grid=6|res:ok=5|shot:이름`
- 시범: `fast:6|k:demo|text:시범이 끝났어요=40`
- 상태: `rep:전시대`, ★ 의 셈만: `rep:chip-wafer-game:dry`
- 수치: `sweep`(그리기 호출), `entry:chip-wafer-game`(첫 진입 프레임), `leak:all=2`, `quick:0,150,600`, `overlap`
- 퀴즈 `open:chip-quiz|quiz:241313`, 문 `door:mass`·`door:lobby`, 「더 보기」 `open:chip-tube-why|more`
