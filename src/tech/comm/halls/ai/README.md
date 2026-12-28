# 인공지능 관(`ai`)

주소는 `#/tech/comm/ai` 이다. 정보통신·인공지능 박물관의 일곱째이자 마지막 관이다. 서쪽 문은 이동 통신·위성관(`mobile`), 동쪽 문은 박물관 로비로 간다.
전시대는 퀴즈까지 14개다(`zone.ts` 의 `STATION_COUNT` = `registry.ts` 의 `stations`).

## 구역(서 → 동)

| 구역 | x | 전시대 |
|---|---|---|
| A 기계에게 묻다 | −23.4 ~ −12.5 | `ai-question` · `ai-name` · `ai-rules` |
| B 본보기로 배우다 | −12.5 ~ 3 | `ai-learn` · ★ `ai-teach` · `ai-bias` · `ai-perceptron` |
| C 글자와 말과 그림 | 3 ~ 13.5 | `ai-layers` · `ai-word` · `ai-picture` |
| D 활용과 영향 | 13.5 ~ 26 | `ai-use` · `ai-balance` · `ai-think` · `ai-quiz` |

## 파일

| 파일 | 하는 일 |
|---|---|
| `index.ts` | 방과 전시대를 짓는 차례, 정적 묶음, 나갈 때 비우기 |
| `zone.ts` | 방 크기, 구역 경계, 전시대 자리(`SLOTS`) |
| `data.ts` | 화면 글 전부와 값 번호 주석, 퀴즈 |
| `logic.ts` | 체험의 셈 전부(three.js 를 부르지 않음)와 `dry()` |
| `common.ts` | 색·재질, 받침, 조명, 이름표 판, 창 부품 |
| `kit.ts` | 체험 뼈대 `Lab`, 시범 `Script`, 고르기·차례 카드·물음·할 일 줄 |
| `mech.ts` · `props.ts` | 꼭짓점 색 모양 · 점·상자·막대·고리·컵과 접시 무리(`InstancedMesh`) |
| `warm.ts` | 체험에서 나타나는 물체의 셰이더를 관에 들어선 직후 미리 엮기(`compileThen`) |
| `room.ts` | 벽·천장·바닥·구역 표지·패널 |
| `ask/` `teach/` `net/` `use/` | 구역 A·B·C·D 의 전시대. 파일 하나가 전시대 하나 |
| `star/` | ★ 본보기로 가르치기. `table.ts` 탁자 모형, `index.ts` 체험 |

## 약속

- 화면 글은 `data.ts` 에만 둔다. 사실·연도·이름은 `docs/tech-values-comm-ai.md` 의 「채택」 줄만 쓴다. 번호 없는 문장은 `docs/tech-text/comm/_rulings.md` 끝의 「일반 원리로 씀」을 따른다.
- 인공지능이 하는 일에는 「헤아린다·고른다·셈한다」만 쓴다. 얼굴 달린 로봇과 빛나는 뇌 모형은 두지 않는다.
- 좋은 점과 걱정되는 점은 짝으로, 같은 무게로 적는다. `ai-think` 에는 정답과 점수가 없다.
- 셈을 고치면 `logic.ts` 만 고치고 `dry` 로 글 초안의 기대표와 다시 대조한다.
- 사람의 조작은 `Lab.act` 나 `Lab.stay` 로 감싼다. 시범의 모습일 때 `act` 는 처음으로 되돌린 뒤 그 조작을 하고, `stay` 는 처음으로 되돌리기만 한다.
- 정지한 모양은 `f.still` 에 넣어 한 번에 그린다. 새 물체를 더하면 `sweep` 으로 그리기 호출이 210 아래인지 본다.
- 체험 중에는 매단 구역 표지와 벽 패널을 숨긴다(`kit.ts` 의 `titles`).
- 사진은 쓰지 않는다.

## 검증

개발 서버(5282)를 띄운 뒤 `node scripts/tech-comm-ai-verify.mjs "<명령|명령…>" [1280x800|390x844] [bright|dark]`. 로비와 앞 관은 `HALL=lobby`·`HALL=mobile` 을 앞에 붙인다.

- 셈 대조: `dry`
- 열고 누르기: `open:ai-word|ks:first0,next0,next0,ans0|is:info|shot:이름`
- 시범: `open:ai-teach|fast:6|k:demo|text:시범이 끝났어요=40`
- 수치: `sweep`(그리기 호출), `entry:ai-teach`(첫 진입 프레임), `leak:all=2`, `quick:0,150,600`, `overlap`
- 퀴즈 `open:ai-quiz|quiz:241342`, 문 `doors`, 「더 보기」 `open:ai-use|more`
