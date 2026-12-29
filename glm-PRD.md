# glm-PRD — 「요즘 기계 150」을 「요즘 기계 200」으로 (151~200번, 50개 추가)

2026-12-26 작성. 이 문서는 **opencode 에서 glm-5.3-flash 혼자** 일할 때 읽는 지시서다.
Claude(오퍼스·소넷)는 이번에 쓰지 않는다. 그래서 설계표·제작·검증·번역을 모두 GLM 이 하되, **한 대화에 한 가지 일만** 맡긴다.

- 작업 폴더: `C:\_modern200` (가지 `modern200`, main 의 최신에서 갈라 둠). **이 폴더 밖의 파일은 읽지도 고치지도 않는다.**
- 모델: `zai-coding-plan/glm-5.3-flash`
- 개발 서버: `http://localhost:5273/` (사람이 미리 켜 둔다. GLM 은 서버를 켜거나 끄지 않는다)

---

## 0. 사람이 할 일(GLM 은 이 절을 하지 않는다)

### 0-1. 시작 전에 한 번
터미널 ①(개발 서버 — 창을 닫지 않는다):

```powershell
cd C:\_modern200; npx vite --port 5273 --strictPort
```

「Port 5273 is already in use」가 나오면 다른 폴더에서 켜 둔 서버가 있는 것이다. 그 서버를 끄고 다시 켠다(다른 폴더의 서버는 이 폴더의 새 파일을 모른다).

터미널 ②(opencode):

```powershell
cd C:\_modern200; opencode
```

모델을 `zai-coding-plan/glm-5.3-flash` 로 고르고, 8절의 지시문을 차례로 붙여 넣는다.
창 없이 돌리려면 `opencode run --auto -m zai-coding-plan/glm-5.3-flash "지시문"` 을 쓴다.

### 0-2. 일의 차례
| 차례 | 지시문 | 횟수 |
|---|---|---|
| ① 틀 바꾸기 | 8-1 | 한 번 |
| ② 번호 하나 만들기 | 8-2(설계표) → 8-3(제작) → 8-4(검증) — **각각 새 대화** | 번호마다(151~200) |
| ③ 묶음 마무리 | 8-5 | 10개마다 |
| ④ 번역 | 8-6 | 언어 × 5번호마다 |

- 한 대화가 30분 넘게 같은 자리에서 맴돌면 끊고, 새 대화에서 같은 지시문을 다시 준다.
- 같은 번호를 두 대화가 동시에 만들지 않는다. 서로 다른 번호는 동시에 3개까지(크롬 메모리).
- 15~19시에는 GLM 토큰이 빨리 닳으니 쉬는 편이 낫다.

### 0-3. 묶음(10개)이 끝날 때마다 커밋·병합(사람)
```powershell
cd C:\_modern200; npm run build
```
빌드가 통과하면:
```powershell
cd C:\_modern200; git add src/modern100 public/modern100 docs/modern100-sheets scripts/modern100 src/ui/home.ts src/ui/hud.ts src/main.ts glm-PRD.md; git commit -m "요즘 기계 200: 151~160 추가"; git push -u origin modern200
```
```powershell
cd C:\_modern200; gh pr create --fill --base main; gh pr merge --merge
```

---

## 1. 목표와 끝난 것으로 보는 때
- `#/md` 목록에 200개가 모두 「3D」로 보인다. 화면 제목은 「요즘 기계 200」.
- 151~200번 모두: 타입 검사 통과, 자동 검사 fail 0, 실제 앱 두 크기(1280×800, 390×844)에서 가림·잘림 없음.
- 151~200번이 영어·중국어·일본어·힌디어·아랍어로 보인다(「번역 준비 중」이 나오지 않는다).
- 주소(`#/md`), 저장 키, 폴더 이름(`modern100`)은 **바꾸지 않는다.** 기존 1~150번 모델도 고치지 않는다.

## 2. 먼저 읽을 문서(일마다 지시문이 다시 알려 준다)
| 문서 | 내용 |
|---|---|
| `docs/modern100-guide.md` | 제작 기준. **가장 우선한다** |
| `docs/modern150-rules.md` | 작업자 공통 규칙과 「되풀이된 결함」 목록 |
| `docs/modern100-plan.md` 7절 | 설계표 형식, 실물 읽기 일곱 질문, 품질 기준 |
| `docs/modern150-i18n.md` | 번역 절차 |
| `src/modern100/types.ts` | 모델이 지켜야 하는 타입 |
| `src/mm507/kit/index.ts` | 가져다 쓰는 공용 부품(고치지 않는다) |

기존 문서에 적힌 「오퍼스·소넷·하이쿠·페이블·총책임자」의 일은 이번에는 모두 GLM 이 한다.
스크래치패드 경로는 옛것이다. **그림과 시험 파일은 `shots/md/dNNN/` 에 둔다**(`shots/` 는 커밋되지 않는다).

## 3. 늘 지키는 규칙
1. **지시문이 이름을 적어 준 파일만 고친다.** 밖에서 잘못을 보면 고치지 말고 보고에 적는다.
2. `git` 명령을 쓰지 않는다. 서버를 켜거나 끄지 않는다. 새 패키지를 설치하지 않는다.
3. 키 파일(`glm_api_key.txt`, `claude_api.txt`)을 열지 않는다.
4. `src/mm507/`, `src/models/`, `src/scene/`, 기존 `d001~d150.ts`·`k001~k150.ts`, 기존 설계표 001~150 은 **읽기만** 한다.
5. TypeScript strict, `any` 금지. 재질은 `src/models/materials.ts` 의 함수만 쓴다(`new THREE.MeshStandardMaterial` 을 직접 쓰지 않는다). 주석은 한국어로 짧게.
6. 확인하지 못한 숫자·사실은 쓰지 않는다. 확실하지 않으면 그 문장을 뺀다. 특정 회사의 모양·상표·이름을 쓰지 않는다.
7. 긴 파일을 통째로 다시 쓰지 않는다. 고칠 때는 그 줄만 고친다.
8. 검사 경고를 없애려고 필요 없는 부품이나 가짜 표식을 넣지 않는다.
9. 「끝났다」고 말하기 전에 검사 명령을 실제로 돌리고, 찍은 그림을 실제로 열어 본다. 보고는 한국어로, **본 것과 못 본 것을 나눠** 적는다.
10. 같은 오류를 세 번 고쳐도 남으면 멈추고, 무엇이 안 되는지 보고에 적는다.

## 4. 목록 50개(151~200)
분류는 기존 아홉 가지를 그대로 쓴다. 사이트의 다른 화면(생활 속 기계, 기계 요소, 실험실, 507, 기존 150개)에 있는 물건은 뺐다.
난도는 예상이다. 설계표를 쓸 때 다시 정한다.

| 번호 | 분류 | 제목 | 핵심 원리 | 난도 |
|---|---|---|---|---|
| 151 | home | 발판 쓰레기통 | 발판 지레와 밀대가 뚜껑을 밀어 올린다 | 하 |
| 152 | home | 창문의 초승달 잠금 | 초승달 걸쇠가 돌며 두 창틀을 끌어당겨 조인다 | 하 |
| 153 | home | 딩동 초인종 | 전자석이 쇠막대를 당겨 쇠판을 치고, 용수철이 되돌려 또 친다 | 하 |
| 154 | home | 현관 도어락의 빗장 | 작은 모터와 기어가 빗장을 밀어 넣고 뺀다 | 중 |
| 155 | home | 문 닫힘 장치 | 용수철이 문을 닫고, 좁은 기름 길이 빠르기를 늦춘다 | 중 |
| 156 | home | 채소 물기 털이 | 기어로 바구니를 빨리 돌리면 물이 곧게 나가 구멍으로 빠진다 | 하 |
| 157 | daily | 종이 구멍 뚫개 | 지레가 둥근 칼을 눌러 종이를 따내고 용수철이 되돌린다 | 하 |
| 158 | daily | 돌려 조이는 신발 끈 | 손잡이를 돌리면 줄이 감기고 멈춤쇠가 풀림을 막는다 | 중 |
| 159 | daily | 쥐어서 켜는 손전등 | 손잡이를 쥐면 기어가 발전기를 빨리 돌려 불이 켜진다 | 중 |
| 160 | daily | 벌어지는 스패너 | 엄지로 돌리는 나사가 아래턱을 밀어 폭을 맞춘다 | 하 |
| 161 | daily | 방아쇠 분무기 | 작은 펌프와 한쪽으로만 열리는 구슬 둘이 물을 퍼 올린다 | 중 |
| 162 | daily | 케이블 타이 | 비스듬한 이와 걸쇠 혀가 한쪽으로만 지나가게 한다 | 하 |
| 163 | device | 노트북의 식힘 날개 | 열 관이 열을 옮기고 날개가 바람을 옆으로 내보낸다 | 하 |
| 164 | device | 노트북 자판의 가위 받침 | X 모양 받침이 글쇠를 기울지 않고 곧게 내린다 | 하 |
| 165 | device | 전자석 스위치 | 작은 전류의 전자석이 쇠판을 당겨 큰 전류의 접점을 붙인다 | 하 |
| 166 | device | 마이크 | 소리에 떨리는 얇은 판이 코일을 움직여 전기 신호를 만든다 | 하 |
| 167 | device | 디스크 읽는 렌즈 머리 | 나사 축이 머리를 옮기고 렌즈가 오르내려 초점을 맞춘다 | 중 |
| 168 | device | 스캐너의 읽는 막대 | 벨트가 막대를 끌며 한 줄씩 읽어 그림을 만든다 | 하 |
| 169 | car | 자동차 문 걸쇠 | 갈퀴가 고리를 물고 멈춤쇠가 갈퀴를 붙잡는다 | 중 |
| 170 | car | 연료 분사기 | 전자석이 바늘을 들어 올리는 동안만 연료가 뿜어진다 | 하 |
| 171 | car | 주차 브레이크 손잡이 | 당기면 줄이 당겨지고 톱니와 멈춤쇠가 그 자리를 지킨다 | 하 |
| 172 | car | 가위 모양 차 받침 | 나사를 돌리면 마름모가 좁아지며 차를 든다 | 하 |
| 173 | car | 자동차 경적 | 전자석과 접점이 떨림판을 아주 빨리 당겼다 놓는다 | 중 |
| 174 | car | 연료량 뜨개 | 뜨개 팔이 저항 띠 위를 움직여 남은 양을 알린다 | 하 |
| 175 | transit | 날개 각을 바꾸는 프로펠러 | 가운데 통 속 밀대가 날개 뿌리를 함께 비튼다 | 중 |
| 176 | transit | 닻 감는 장치 | 홈 바퀴가 사슬을 물어 감고 멈춤쇠가 풀림을 막는다 | 하 |
| 177 | transit | 돌아서는 배 추진기 | 꺾인 기어 두 쌍으로 날개를 돌리고 통째로 돌려 방향을 바꾼다 | 중 |
| 178 | transit | 공기 방석 배 | 날개가 불어 넣은 공기가 치마 속에 갇혀 배를 띄운다 | 하 |
| 179 | transit | 배의 흔들림 줄이는 지느러미 | 지느러미 각을 바꿔 기우는 쪽 반대로 물 힘을 만든다 | 중 |
| 180 | robot | 턱 넘는 여섯 바퀴 로봇 | 흔들 팔과 두 바퀴 틀이 바퀴 여섯을 모두 땅에 붙인다 | 중 |
| 181 | robot | 줄 넷에 매달린 카메라 | 네 모서리 감개가 줄 길이를 바꿔 카메라를 옮긴다 | 중 |
| 182 | robot | 부풀면 당기는 공기 근육 | 그물 관에 공기를 넣으면 굵어지며 짧아진다 | 하 |
| 183 | robot | 관절 각도 읽는 구멍 원판 | 구멍을 지나는 빛을 세어 각도와 방향을 안다 | 하 |
| 184 | robot | 뱀 로봇 | 마디마다 조금씩 늦게 굽혀 물결을 뒤로 보낸다 | 중 |
| 185 | factory | 돌 깨는 턱 분쇄기 | 치우친 축이 움직이는 턱을 흔들어 돌을 씹는다 | 중 |
| 186 | factory | 유압 잭 | 작은 피스톤을 여러 번 눌러 큰 피스톤을 조금씩 올린다 | 하 |
| 187 | factory | 레미콘 차의 도는 통 | 통 속 나선 날개가 한쪽으로 돌면 섞고 반대로 돌면 내보낸다 | 하 |
| 188 | factory | 알약 세는 원판 | 구멍 원판이 알약을 한 알씩 실어 떨어뜨린다 | 하 |
| 189 | factory | 찍어 누르는 프레스 | 무거운 바퀴와 크랭크가 누름대를 내리찍는다 | 중 |
| 190 | building | 승강기의 두 짝 문 | 벨트 위아래 줄에 문을 하나씩 물려 서로 반대로 연다 | 하 |
| 191 | building | 감아 올리는 가게 문 | 통 속 용수철이 문 무게를 덜어 가볍게 감아 올린다 | 중 |
| 192 | building | 회전문 | 날개가 늘 벽에 닿아 바깥 공기가 곧장 들어오지 못한다 | 하 |
| 193 | building | 땅 흔들림을 끊는 받침 | 건물 아래 고무 받침이 옆으로 휘어 흔들림을 덜 전한다 | 하 |
| 194 | building | 주사기 밀대 펌프 | 모터와 나사가 밀대를 아주 천천히 밀어 약을 넣는다 | 하 |
| 195 | play | 자전거 벨 | 손잡이가 기어를 돌려 작은 추가 종 안쪽을 친다 | 중 |
| 196 | play | 큰북 발판 | 발판과 사슬과 캠이 채를 휘둘러 북을 친다 | 하 |
| 197 | play | 줄 당기는 팽이 발사기 | 톱니 줄을 당기면 작은 기어가 팽이를 빨리 돌린다 | 하 |
| 198 | play | 박자기 | 태엽과 흔들이가 똑딱이며 추 높이로 빠르기를 바꾼다 | 중 |
| 199 | play | 무게 쌓기 운동 기구 | 줄과 도르래가 핀으로 고른 추만큼 들어 올린다 | 하 |
| 200 | play | 깜짝 상자 | 손잡이를 돌리다 걸쇠가 풀리면 용수철 인형이 튀어나온다 | 하 |

분류별 번호 구간(셋째 구간): home 151~156, daily 157~162, device 163~168, car 169~174, transit 175~179, robot 180~184, factory 185~189, building 190~194, play 195~200.

만들다가 사실을 확인할 수 없어 못 만들 번호는 **지어내지 말고** 「미룸」으로 보고한다(사람이 다른 물건으로 바꾼다).

## 5. 번호 하나의 산출물
| 파일 | 누가 | 내용 |
|---|---|---|
| `docs/modern100-sheets/NNN.md` | 설계표 대화 | 설계표(7절) |
| `src/modern100/kit/kNNN.ts` | 제작 대화 | 움직임의 식. `three` 를 import 하지 않는 순수한 계산 |
| `src/modern100/models/dNNN.ts` | 제작 대화 | 3D 모델. `ModernBuilder` 를 default export |
| `public/modern100/catalog.json` 의 n번 칸 | 묶음 마무리 대화 | 화면 글 |
| `public/modern100/thumb/NNN.webp` | 묶음 마무리 대화 | 목록 그림 |
| `src/modern100/i18n/parts/<언어>/NNN.json` | 번역 대화 | 번역 조각(언어 다섯) |

모델은 `registry.ts` 가 파일 이름으로 저절로 등록한다. 등록 파일을 고치지 않는다.

## 6. GLM 혼자 만들 때의 단순화 규칙(이번에만)
가벼운 모델이 틀리기 쉬운 것을 처음부터 피한다.
- **단계는 3개**: ① 겉모습 ② 속 보기 ③ 원리 확대. 원리가 아주 단순하면 2개.
- **움직이는 부품은 6개 이하**, 이름표는 단계마다 3~6개. 원리에 꼭 필요한 부품만 그린다.
- **조작 칸은 1개까지.** 사람이 손으로 움직이는 물건(발판, 손잡이, 방아쇠 등)에는 꼭 둔다. `controlStage` 를 두지 않는다(모든 단계에서 조작된다).
- 움직임은 **시각만의 닫힌 식**(6~10초 되풀이). `kNNN.ts` 의 `stateNNN(t, 조작 값)` 하나가 모든 부품의 자세를 돌려주고, `dNNN.ts` 는 그 값을 그대로 놓기만 한다.
- **반투명을 쓰지 않는다.** 속은 덮개를 숨기거나 앞쪽 반을 잘라 보인다(잘린 면 0xf2c79b).
- 기어는 공용 부품(`spurGear` 등)을 쓴다. 잇수비 = 회전비, 맞물린 기어는 반대로 돈다. 벨트·줄은 공용 `Belt`·`Rope`. 용수철은 `src/modern100/kit/spring.ts` 의 `coilSpring`.
- 전시대 윗면은 y 0.18. 움직이는 부품은 가장 낮은 자세에서 y 0.21 이상. 세계 크기 x ±2.2, y 0.18~3.3, z ±2.1.
- 파일 길이: `dNNN.ts` 700줄 이하, `kNNN.ts` 250줄 이하. 넘을 것 같으면 부품을 줄인다.
- 소리는 넣지 않는다. 다만 153·173·195·196·198·200 은 치는 순간에 `src/modern100/sound.ts` 의 `mdPluck` 을 세기 0.15 안팎으로 넣어도 된다(본보기 `d145.ts`).

**본보기로 읽을 완성품**(구조를 그대로 따른다)
| 난도 | 설계표 | 모델 | 식 |
|---|---|---|---|
| 하(짧음) | `docs/modern100-sheets/141.md` | `src/modern100/models/d141.ts` | `kit/k141.ts` |
| 하(손 조작) | `docs/modern100-sheets/107.md` | `d107.ts` | `kit/k107.ts` |
| 하(기어) | `docs/modern100-sheets/147.md` | `d147.ts` | `kit/k147.ts` |
| 중 | `docs/modern100-sheets/122.md` | `d122.ts` | `kit/k122.ts` |

## 7. 설계표에 꼭 있어야 하는 절
`docs/modern100-plan.md` 7-1 의 차례를 따르고 80~160줄로 쓴다.

1. 첫머리: 학생이 알게 될 것 2~3가지
2. `## ★ 실물 읽기` — 일곱 질문에 빈칸 없이 답한다
3. `## ★ 사실 확인` — 확인한 것, 확인하지 못해 뺀 것
4. `## ★ 줄이거나 과장한 것`
5. `## 구동` — 무엇이 움직임을 일으키는가, 주기, 시간표
6. `## 부품과 치수` — 표: 이름(영문 object 이름) · 모양 · 치수 · 중심 좌표 · 색 · 무엇에 붙는가
7. `## 단계` — 단계마다 label · hint(60자 안팎) · 보이는 것/숨기는 것 · 카메라(pos, target) · 이름표
8. `## 조작` — id · 이름(첫 낱말만으로 뜻이 통하게) · 범위 · 걸음 · 처음 값 · 식. 없으면 「없음」과 까닭
9. `## 동작` — `stateNNN(t, 조작 값)` 의 식 전부
10. `## 표시 · notes` — 화살표, 흐름 점, 수치 2~5줄 + 원리 1 + 메모 1~3
11. `## ★ 지지 표`, `## ★ 이름표 표`, `## ★ 힘과 흐름 표`
12. `## ★ 겹침·틈 검산` — **계산한 숫자**를 적는다(양 끝 자세에서 부품 사이 틈, 가장 낮은 높이)
13. `## ★ 화면 글(JSON)` — 아래 모양 그대로
14. `## ★ 검사 선언` — 본보기 설계표의 JSON 모양 그대로(times, controls 표본)
15. `## ★ 난도·질문`
16. `## 제작 결과` — 제작 대화가 채운다 / `## 검증 결과` — 검증 대화가 채운다

화면 글(JSON) 모양:
```json
{
  "title": "4절의 제목 그대로(20자 이하)",
  "where": "어디에서 보는 물건인가(짧게)",
  "principle": "핵심 원리 한 문장",
  "easy": "쉬운 설명 2~5문장(~해요 말투)",
  "parts": ["핵심 부품 3~6개"],
  "motion": "움직임 한두 문장",
  "level": "중",
  "difficulty": "하",
  "place": "생활",
  "related": [],
  "aka": "전문 용어나 다른 이름",
  "why": "왜 이렇게 만들까 2~3문장(다른 방법과 비교)",
  "ask": [{ "q": "화면을 보면 알 수 있는 질문", "a": "답 2문장 이내" }]
}
```
`level` 은 「중」 또는 「고」, `difficulty` 는 「하」「중」「상」, `place` 는 「생활」 또는 「산업」, `ask` 는 1~2개, `related` 는 비워 둔다(`[]`).

---

## 8. 붙여 넣을 지시문
`NNN` 은 세 자리 번호(예 `151`)로 바꾼다. 지시문은 영어로 적었다(GLM 이 더 잘 따른다). 화면 글과 보고는 한국어다.

### 8-1. 틀 바꾸기(한 번)
```text
TASK: widen the 'Modern Machines' gallery of this repo from 150 to 200 items. Work only in this folder. Do not run git. Do not start a server. Read glm-PRD.md sections 3 and 4 first.

EDIT exactly these places and nothing else:
1. src/modern100/lang.ts
   - interface ModernCat: add 'from3: number; to3: number;' with a short Korean comment.
   - MD_TOTAL = 200.
   - MD_CATS: add from3/to3 to every row: home 151-156, daily 157-162, device 163-168, car 169-174, transit 175-179, robot 180-184, factory 185-189, building 190-194, play 195-200.
   - catOfNumber: also match the third range. Then search this file for every other use of from2/to2 and add the third range the same way.
   - In the six language tables change the title strings only: appTitle, navTitle, toListAria, toListTitle — replace the number 150 with 200. Do not touch any other text.
2. Search src/ for 'from2' and 'to2' (Grep). Wherever a second range is handled outside lang.ts, handle the third range the same way.
3. src/ui/home.ts line with '요즘 기계 150' -> '요즘 기계 200' (heading and the file's first comment). src/main.ts: the name '요즘 기계 150' -> '요즘 기계 200' and the comment. src/ui/hud.ts: '요즘 기계 150' -> '요즘 기계 200'.
4. scripts/modern100/check_catalog.mjs: expected count 200; the category blocks restart at n 101 AND at n 151 (clear catsSeen at both). scripts/modern100/apply_text.mjs, thumb.mjs, i18n_common.mjs, i18n_merge.mjs: every upper limit 150 -> 200 (also in the usage messages).
5. public/modern100/catalog.json: append 50 objects n 151..200 at the end of the array, same key order as the entry n 150. Use the table in glm-PRD.md section 4: title = 제목, cat = 분류, principle = 핵심 원리 + '.', difficulty = 난도. Placeholders for the rest: where '준비 중', easy = the principle sentence rewritten in the '~해요' style, motion = principle, parts ['준비 중','준비 중','준비 중'], level '중', place '생활', related []. No aka/why/ask yet. Keep the file's existing indentation style. Do not change entries 1..150.

VERIFY one command at a time:
  npx tsc --noEmit
  node scripts/modern100/check_catalog.mjs
Fix until both pass. If check_catalog complains about a rule this task did not mention, report it instead of weakening the rule.
REPORT in Korean: files changed, both results, anything you could not do.
```

### 8-2. 설계표 쓰기(번호마다, 새 대화)
```text
TASK: write the design sheet for Modern Machines number NNN. Write only docs/modern100-sheets/NNN.md. Do not write code. Do not run git or start a server.

READ in this order:
1. glm-PRD.md sections 3, 4 (the row of NNN), 6 and 7.
2. docs/modern100-guide.md (all), docs/modern150-rules.md section '설계표를 쓰는 사람' and '되풀이된 결함', docs/modern100-plan.md section 7.
3. Finished examples: docs/modern100-sheets/141.md and 107.md (copy their structure and level of detail), and the code they produced: src/modern100/kit/k141.ts, src/modern100/models/d141.ts.
4. src/mm507/kit/index.ts (which shared parts exist) and src/modern100/types.ts.

WRITE the sheet in Korean with every section listed in glm-PRD.md section 7. Requirements:
- First decide how the real object works (실물 읽기, seven questions). Use only facts you are sure of; leave out anything uncertain and list it under 사실 확인. No brand names or brand shapes.
- Keep it simple (section 6): 3 stages, at most 6 moving parts, at most 1 control, closed-form motion of time only, no transparency.
- Every part gets: object name (English, unique), shape, size, centre position (world coordinates, stand top y = 0.18), colour (hex), what it is attached to.
- Give the complete formulas of stateNNN(t, control). The builder must not have to decide anything.
- 겹침·틈 검산 must contain numbers you actually calculated: write a small script shots/md/dNNN/calc.mjs, run it with 'node shots/md/dNNN/calc.mjs', and copy its numbers into the sheet. Check both ends of the motion and both ends of the control: no part inside another, moving parts at y >= 0.21, meshing parts really touch (gear centre distance = sum of pitch radii).
- Camera for each stage: the subject fills 70-85% of a 4:3 frame; all stages look from the same side.
- 화면 글(JSON) exactly in the shape of glm-PRD.md section 7; title must equal the title in section 4.
- 검사 선언 JSON in the same shape as in 141.md.
- Leave '## 제작 결과' and '## 검증 결과' empty.

SELF-CHECK before you finish (answer each in the report): Is the cause of every motion visible (hand, spring, motor, pressure, weight, magnet)? Does every part touch something (no floating part)? Do both sides of every engaging pair exist? Is gravity direction right? Does anything in the text contradict the picture?
If you cannot confirm how the real object works, write only the sections you are sure of, mark the sheet title with '(미룸)' and say so.
REPORT in Korean: difficulty you chose and why, what you left out, calc.mjs output.
```

### 8-3. 제작(번호마다, 새 대화)
```text
TASK: build Modern Machines number NNN from its design sheet. Write only src/modern100/kit/kNNN.ts, src/modern100/models/dNNN.ts and the section '## 제작 결과' of docs/modern100-sheets/NNN.md. Do not run git or start a server (one already runs at http://localhost:5273/).

READ in this order:
1. glm-PRD.md sections 3 and 6.
2. docs/modern100-sheets/NNN.md — the ground truth. Use its coordinates, formulas, colours, object names and label texts exactly. If something in it cannot work, change the smallest thing and write the changed value and the reason under 제작 결과.
3. docs/modern100-guide.md sections 3 to 6 and 8, docs/modern150-rules.md sections '만드는 사람' and '되풀이된 결함'.
4. src/modern100/types.ts, src/mm507/kit/index.ts and the kit files it re-exports (use them; never edit them), src/models/materials.ts.
5. A finished model as the pattern: src/modern100/models/d141.ts with src/modern100/kit/k141.ts (no control) or d107.ts with k107.ts (hand control). Follow the same file structure: constants at the top, part builders, stages, setStage, update, notes, controls, dispose.

RULES:
- kNNN.ts: pure maths, no 'three' import, exports stateNNN(t, control) and the constants. dNNN.ts only places parts from that state.
- No new geometry or objects inside update(). setStage may be called many times with the same result. Pausing: the app stops calling update(), so setControl must update the scene immediately (see how d113.ts does it).
- Labels follow moving parts; attach leaders with leaderTo to the named part. Hide labels through their parent group.
- Materials only from src/models/materials.ts. No transparency. Thin plates double sided.

VERIFY, one command at a time, and repeat until clean:
  npx tsc --noEmit                      (no error in your two files)
  node scripts/mm507/autocheck.mjs NNN --set md --base http://localhost:5273/ --out shots/md/auto      (fail 0)
Then write shots/md/dNNN/shot.mjs (playwright, chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] })) that saves 960x720 pictures of
  http://localhost:5273/preview.html?md=NNN&stage=S&t=T&ui=0&leaders=1   for every stage S and three times T (and '&ctl=id:value' at both ends of the control),
waiting for window.__mmReady === true, into shots/md/dNNN/. Run it, OPEN every picture and look: parts inside each other, floating parts, wrong rotation direction, labels overlapping or cut, subject too small. Fix and shoot again.
Also shoot the real app http://localhost:5273/#/md/NNN at 1280x800 and 390x844 (wait for '.md-stage') and look for covered or cut content.

WRITE '## 제작 결과' in Korean: changed values and reasons, the final autocheck line, tsc result, which pictures you looked at and what you saw, what you could not check.
Stop after three failed attempts at the same error and report it.
```

### 8-4. 검증(번호마다, 새 대화 — 만든 대화에서 하지 않는다)
```text
TASK: review and fix Modern Machines number NNN as a strict reviewer. Do not trust the builder's report. You may edit only src/modern100/kit/kNNN.ts, src/modern100/models/dNNN.ts and docs/modern100-sheets/NNN.md (fix the sheet too if the sheet is wrong; write '## 검증 결과'). Do not run git or start a server.

READ glm-PRD.md section 3, docs/modern150-rules.md section '되풀이된 결함' (every bullet is a check), docs/modern150-plan.md section 5 (the seven-row check table), then the sheet and both code files completely.

CHECK each row and write PASS or what you fixed:
1. npx tsc --noEmit ; node scripts/mm507/autocheck.mjs NNN --set md --base http://localhost:5273/ --out shots/md/auto  -> fail 0, no console error.
2. Compare the formulas in kNNN.ts with the sheet line by line, and the part table with the code part by part (position, size, colour).
3. Recalculate the 겹침·틈 검산 yourself with a new script shots/md/dNNN/recheck.mjs that imports nothing and repeats the formulas; do not reuse the builder's numbers.
4. Shoot 960x720 pictures (same URL pattern as shots/md/dNNN/shot.mjs; write your own if it is missing): every stage at 3 or more times and at both ends of the control. OPEN each picture. Look for: parts inside each other, floating parts, a gear or hook whose partner shape is missing, wrong rotation / flow / gravity direction, a hidden part that makes the motion look wrong, a leader line ending on the wrong part.
5. Real app at 1280x800 and 390x844: nothing covered, nothing cut, labels not overlapping, control names readable by their first word.
6. The cause of the motion is visible, and everything drawn differently from reality is written in the notes '메모'.
7. If a person can move it by hand, a control exists and works in every stage, also while paused.
8. Compare with the real object: is the explanation true? Remove any sentence you cannot confirm.

Fix what is wrong, run the checks again, then write '## 검증 결과' in Korean: each row PASS / 고침 / 남은 문제, what you changed, what you could not check.
```

### 8-5. 묶음 마무리(10개마다)
```text
TASK: finish the batch A-B (for example 151-160) of Modern Machines. Edit only public/modern100/catalog.json (entries A..B) and create public/modern100/thumb/NNN.webp. Do not run git or start a server.

1. For each number n in A..B: read the '화면 글(JSON)' block of docs/modern100-sheets/NNN.md and replace the catalog entry n with it (keep n and cat; keep the key order of entry 150). Do not touch other entries. If a sheet has no '## 검증 결과' or is marked '(미룸)', skip that number and report it.
2. node scripts/modern100/check_catalog.mjs   -> fix until it passes.
3. For each finished n: node scripts/modern100/thumb.mjs n 1 2    (stage 1, time 2). Open the webp; if the subject is hidden or tiny try another stage or time.
4. npx tsc --noEmit
REPORT in Korean: numbers done, numbers skipped and why, both check results.
```

### 8-6. 번역(언어 하나 × 번호 다섯, 묶음이 끝난 뒤)
```text
TASK: translate Modern Machines numbers A-B (five numbers, for example 151-155) into LANG (one of en, zh, ja, hi, ar). Create only src/modern100/i18n/parts/LANG/NNN.json for those numbers. Do not edit Korean sources, LANG.json, common.json, lang.ts or any model. Do not run git or start a server.

READ docs/modern150-i18n.md completely and follow it exactly (extract -> write part files -> merge -> check). Look at src/modern100/i18n/parts/LANG/141.json and 147.json as finished examples.
Commands, one at a time:
  node scripts/modern100/i18n_extract.mjs A-B
  node scripts/modern100/i18n_merge.mjs LANG
  node scripts/modern100/i18n_check.mjs LANG A-B --no-app
  node scripts/modern100/i18n_check.mjs LANG A-B
Rules that are often broken: never change a key (the Korean on the left); 'parts' and 'ask' keep the same count; the Korean word '이' in gear texts means 'tooth', not 'this'; read the item's easy text before translating short labels so each label names the right part; units stay as they are; no Korean left in any value.
Repeat merge and check until the check exits with 0. REPORT in Korean per number: pass or fail, labels you were unsure about.
```

---

## 9. 막혔을 때
| 증상 | 할 일 |
|---|---|
| `autocheck` 가 페이지를 못 불러온다 | 개발 서버(5273)가 `C:\_modern200` 에서 켜져 있는지 본다(사람). GLM 은 서버를 켜지 않는다 |
| `tsc` 가 메모리 부족으로 죽는다 | 그대로 한 번 더 돌린다 |
| 다른 번호 파일에서 타입 오류 | 건드리지 않고 보고만 한다 |
| 검사 도구가 151 이상 번호를 거부한다 | 8-1 이 덜 끝난 것. 그 도구의 상한만 200 으로 고치고 보고한다 |
| 같은 오류를 세 번 고쳐도 남는다 | 멈추고 보고한다. 사람이 새 대화로 다시 맡긴다 |
| 실물이 어떻게 움직이는지 확신이 없다 | 지어내지 않는다. 「미룸」으로 보고한다 |

## 10. 진행 기록
번호마다 상태는 설계표가 말해 준다: 설계표 있음 → 「제작 결과」 있음 → 「검증 결과」 있음 → 목록 글·그림 있음 → 번역 조각 다섯.
묶음이 끝날 때 사람이 아래에 한 줄씩 적는다.

- (예) 12-27: 틀 바꾸기 끝. 151~160 설계표·제작·검증 끝, 미룸 없음.
