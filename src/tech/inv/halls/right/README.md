# 지식재산의 관(`inv` / `right`)

발명 박물관 셋째 관. 방 40×22×6.5(가운데 [0,0]), 특허 문서 서고와 출원 창구 느낌. 실제 기관 표지·로고는 두지 않는다.

- 문: 서쪽 벽 가운데 = 발명 이야기의 관(그 관이 닫혀 있으면 로비), 동쪽 벽 가운데 = 박물관 로비.
- 들어서는 자리 `SPAWN` [−18.6, 0], 동쪽을 봄.
- 글은 모두 `data.ts`(원고 docs/tech-text/inv/right.md, 판정 docs/tech-text/inv/_rulings.md, 값 표 N2·R). 다른 파일에 화면 글을 쓰지 않는다.

## 파일

| 파일 | 하는 일 |
|---|---|
| `index.ts` | 방·문·구역 짓기, 정적 묶음 합치기(mergeStatic·collapseStatics·mergeKitPanels·mergePedestals·mergeStationPools), 천장 숨기기, lampKeeper(체험 진입 멈춤 막기), singlePassFlat, warmOnce(막 아래에서 텍스처와 숨은 것까지 한 번 그려 첫 진입 멈춤 막기) |
| `zone.ts` | 방 치수, 구역 경계, 전시대 자리(`SLOTS`), ★ 자리(`STAR`) |
| `data.ts` | 화면 글 전부·체험 글·퀴즈 |
| `common.ts` | 재질 모음, 받침·조명·이름표·Board, 체험 창 도우미(sorter·tabs·levelRow·thoughtBox), 검증 훅 `window.__invRight` |
| `room.ts` | 천장 보·녹색 갓 등, 바닥 타일·깔개·화살표, 서가와 서류 상자, 사진 액자 다섯, 입구·구역 입구·벽 패널·나가는 길 |
| `a/` | 권리의 갈래: `what` 지식재산과 지식재산권 · `types` 산업재산권 네 갈래 · `copy` 저작권은 언제 생길까 |
| `b/` + `star/` | 가려내고 놓아 봐요: ★ `star` 출원 창구 · `period` 보호 기간 맞추기 · `need` 특허를 받으려면 |
| `c/` | 찾고 지켜요: `find` 비슷한 발명 찾기 · `day` 발명의 날 달력 · `respect` 남의 권리를 지켜요 · `quiz` 퀴즈 6문제 |

## 약속

- 전시대 윗면 y 는 `frame()`(→ `plinthFor`)이 돌려준 값을 쓴다. ★ 은 받침 없이 방바닥에 창구·돌림판·서류의 길을 지는다.
- 움직이지 않는 것은 `c.statics` 나 `toStatic`, 함께 움직이는 묶음은 `rigid` 로 한 메시. 재질은 `c.M`·`colorMat`(이름이 같으면 하나).
- 이름표는 구역마다 `TagBag` 하나에 모아 한 판으로 그린다.
- 법 내용은 값 표의 채택 값만. 기간 숫자는 판정 4의 네 가지뿐. 지어낸 보기에는 「지어낸 보기예요」 꼬리표.
- 검증: `node scripts/tech-inv-right-verify.mjs "<명령|…>" [1280x800|390x844] [bright|dark]`, 그림은 `shots/tech/invr-*.png`.
