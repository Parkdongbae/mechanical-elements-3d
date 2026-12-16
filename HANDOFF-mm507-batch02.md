# 인계: 507 출력만으로 만들기 — 2차 묶음(011~020) 이어서 하기

작성: 2026-12-16. 이 문서만 읽고 바로 이어서 일할 수 있게 썼어요.

## 1. 한 줄 요약

책 『507 기계 장치』의 기계를, 3D 프린터로 뽑은 부품과 5 mm 대나무 꼬치·고무줄·끈·100원 동전만으로 구멍판 무대 위에 만들게 하는 페이지(`/mm507/print/`)를 10개씩 번호 순으로 채우는 중이에요.
- **시범 5개:** 096, 192, 212, 344, 458. 사용자가 실제로 뽑아 확인했어요(`TESTED` 표시).
- **1차 묶음:** 001~010. 병합 완료(PR #239). 아직 출력하지 않았어요.
- **2차 묶음:** 011~020. **지금 하던 일이에요.** 작업자들이 설계해 둔 결과를 검토하고 고쳐서 PR을 올리고 병합하면 끝나요.

사용자의 지시: 「2차 묶음 011~020 진행해. 병합까지 한번에 완료해.」 사용자가 도중에 「멈춰봐」라고 해서 작업자들을 멈췄고, 지금 상태로 인계해요.

## 2. 어디서 일하나

| 항목 | 값 |
|---|---|
| 작업 폴더(git 복제본) | `D:\mechanical-elements-3d-main\repo` |
| 브랜치 | `mm507-print-batch02` (main `5b62a48c` 위). 작업 중인 상태 그대로 「작업 중(WIP)」 커밋 1개로 GitHub 에 푸시해 두었어요. 클라우드에서도 이 브랜치를 받으면 돼요 |
| 원격 | https://github.com/Parkdongbae/mechanical-elements-3d |
| 사이트 | https://mechanical-elements-3d.vercel.app (`/mm507/print/index.html`) |
| node_modules | `repo\node_modules` 는 `D:\mechanical-elements-3d-main\mechanical-elements-3d-main\node_modules` 로 가는 연결(junction). git 에 넣지 않아요. `steps3d.py` 에 필요해요 |
| 임시 파일 | `D:\mechanical-elements-3d-main\scratch\` |

주의:
- `D:\mechanical-elements-3d-main\mechanical-elements-3d-main` 은 git 저장소가 아니고 main 보다 뒤처져 있어요. 여기서 일하지 마세요.
- 예전 작업 폴더였던 `%TEMP%\claude\...\scratchpad\repo` 는 하룻밤 사이에 파일 3,745개가 지워진 적이 있어요. 쓰지 마세요.
- **claude.ai 웹(클라우드)에서 이어서 한다면:** `mm507-print-batch02` 브랜치를 받으세요. `node_modules` 는 없으니 `npm ci` 로 설치해야 `steps3d.py` 가 돌아요. 경로 `D:/...` 는 그 환경의 저장소 경로로 바꿔 읽으세요.

## 3. 꼭 먼저 읽을 것

1. `scripts/make507/board/items/README.md` — 번호 파일 규칙 전부. 맨 아래 「시범 5개를 실제로 뽑아 보고 배운 것」 9가지가 핵심이에요.
2. `docs/make507-board-prd.md` — 계획과 작업 기록(맨 아래 기록 표에 한 줄씩 더해요).
3. `docs/make507-print-steps3d-prd.md` — `steps3d()` 형식(단계 5~9개, 단계마다 새 부품 8개 이하).
4. 본보기: `n458.py`(도르래·끈·동전 추 — 2차 묶음과 가장 비슷), `n001.py`, `n006.py`(끈 매듭), `n003.py`.

## 4. 2차 묶음 지금 상태 (2026-12-16 확인)

명령: `PYTHONIOENCODING=utf-8 python scripts/make507/board/build.py N --no-data --out D:/mechanical-elements-3d-main/scratch/hcN`

| 번호 | 이름 | 검사 | 3D 순서 그림(steps3d) | 할 일 |
|---|---|---|---|---|
| 011 | 안내 풀리 없는 직각 전동 | 14/14 통과 | **0장** | steps3d 돌리기. 손잡이 20 mm(규칙 통과) |
| 012 | 고정 도르래 | 16/16 | 7장 | 검토만 |
| 013 | 움직도르래 | 17/17 | 9장 | 검토만 |
| 014 | 복활차(블록과 태클) | 18/18 | 8장 | 검토만 |
| 015 | 화이트 도르래 | 15/15 | 7장 | 검토만 |
| 016 | 스페인 바턴 (1) | 16/16 | 9장 | 검토만 |
| 017 | 스페인 바턴 (2) | 20/20 | 9장 | 검토만 |
| 018 | 고정 둘·움직 하나 도르래 | 16/16 | 8장 | 검토만 |
| 019 | 도르래 배열 (19) | **17/19 실패 2개** | **0장** | 고치기(아래) + steps3d |
| 020 | 도르래 배열 (20) | 19/19 | **2장(덜 됨)** | `steps/020` 지우고 steps3d 다시 |

019 실패 2개:
- 「A 축·받침 꼬치가 뒤판 구멍 위, 외팔 60 mm 이내」: O15 축 35 mm 꼬치가 고리 앞으로 −10.5 mm(모자람), O13 받침 15 mm 꼬치가 틀 속에 17.5 mm 묻힘 → 꼬치 길이 다시 계산.
- 「살 두께 2 mm 이상」: A 틀 막힌 구멍 앞이 1.50 mm → 2 mm 이상으로.

작업자들은 작업 도중 멈췄어요. 4절 표의 생성 파일(그림·STL·ZIP·steps)은 멈춘 그대로 WIP 커밋에 들어 있어요. 검사가 통과한 번호도 **아직 아무도 검토하지 않았어요.**

## 5. 검토할 때 보는 것 (1차 묶음에서 실제로 되돌려 고친 것들)

- **손잡이:** 손으로 돌리는 것은 꼬치 손잡이 구멍이 축에서 **18 mm 이상**, 다른 부품보다 앞, 어느 각도에서도 안 닿게. 손잡이 꼬치 끝은 뒤판 앞면에서 60 mm 이내.
- **속이 꽉 찬 큰 부품:** 속을 비우거나 바퀴살 창(벽 2 mm 이상).
- **고정 받침**은 `K.fit_hole`(꼭 끼움), **도는 부품**은 `K.turn_hole`.
- **추:** 100원 동전(Ø24, 1.75 mm, 5.42 g)을 담는 출력 바구니(458처럼). 도르래 번호는 「힘이 몇 배 줄고, 손은 몇 배 더 당기나」를 `check()` 에 숫자로 보여야 해요.
- **끈:** 양 끝을 어디에 묶는지, 자를 길이, 홈 깊이 2 mm 이상, 다른 부품에 안 닿는지.
- **꼬치 외팔** 60 mm 이내(40 이하 권장), 길이는 5 mm 단위.
- **학생 글:** 짧은 문장, 3D 모델 좌표·모델 단위·내부 기호(S, U, +x 등) 쓰지 않기, 용어는 처음에 한 번 풀이(고정 도르래, 움직도르래 등).
- **그림:** SVG 3장을 크롬으로 PNG로 찍어 직접 보기. 글자 겹침·잘림, 그림 제목의 번호가 `011` 처럼 세 자리인지(`f"{NO:03d}"`).
- **빌드:** 기본 꼬치, `--skewer 4.8`, `--skewer 5.3` 모두 통과(뒤 둘은 `--out` 임시 폴더 + `--no-data`).

SVG를 PNG로 보는 명령(Git Bash):
```
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless --disable-gpu --user-data-dir=D:/mechanical-elements-3d-main/scratch/chr --window-size=1020,900 --screenshot=D:/mechanical-elements-3d-main/scratch/x.png file:///D:/mechanical-elements-3d-main/repo/public/mm507/print/fig/019-assembly.svg
```

## 6. 끝내는 순서

1. 4절 표의 할 일과 5절 검토를 번호마다 끝내기.
2. 학생 글 점검(1차 때는 Haiku 점검자에게 읽게 하고, 찾은 것 중 실제로 틀린 것만 고쳤어요).
3. 전체 빌드: `PYTHONIOENCODING=utf-8 python scripts/make507/board/build.py` → `data.json: 번호 25개, 모든 검사 통과` 가 나와야 해요.
4. 확인할 것:
   - `git status` 에서 시범·1차 번호의 zip/svg 가 바뀌었는지. 바뀌었으면 이유를 확인하고, 이유가 없으면 `git checkout` 으로 되돌리기.
   - `public/mm507/print/steps/common/` 그림이 지워지지 않았는지(1차 때 고친 버그라 괜찮을 거예요).
   - 이전 버전에서 남은 STL 이 `stl/` 에 없는지(파일 목록과 `PARTS` 비교).
5. 미리보기로 페이지 확인: `public` 을 정적 서버로 열고 `/mm507/print/index.html` 의 범위 버튼(1~100 이 21개), 검색, 카드 그림이 깨지지 않는지.
6. 홈 카드 개수 고치기: `src/ui/home.ts` 의 `<strong>15</strong>가지` → `<strong>25</strong>가지`(CRLF 파일, 줄 끝 유지).
7. `docs/make507-board-prd.md` 기록 표 맨 아래에 2차 묶음 한 줄 더하기(CRLF 유지).
8. 커밋 — 넣을 파일만 골라서:
   ```
   git add -u
   git add public/mm507/print/fig/01*-*.svg public/mm507/print/fig/020-*.svg public/mm507/print/steps/01? public/mm507/print/steps/020 public/mm507/print/stl/01*.stl public/mm507/print/stl/020-*.stl public/mm507/print/zip/01?.zip public/mm507/print/zip/020.zip scripts/make507/board/items/n01?.py scripts/make507/board/items/n020.py
   ```
   `node_modules`, `.claude/launch.json` 은 넣지 않아요. 이 인계 문서는 WIP 커밋에 들어 있으니, PR 전에 `git rm HANDOFF-mm507-batch02.md` 로 빼세요. 커밋 끝줄: `Co-Authored-By: Claude ... <noreply@anthropic.com>`
9. 푸시와 PR(이 컴퓨터의 gh 계정 Parkdongbae):
   ```
   export GH_TOKEN="$(gh auth token --user Parkdongbae)"
   git -c credential.helper= -c credential.helper='!f(){ echo username=x-access-token; echo "password=$GH_TOKEN"; }; f' push -u origin mm507-print-batch02
   gh pr create --repo Parkdongbae/mechanical-elements-3d --base main --head mm507-print-batch02 --title "mm507 출력만으로 만들기: 2차 묶음 011~020"
   ```
   푸시 전에 `git fetch origin && git merge-tree --write-tree HEAD origin/main` 으로 충돌을 확인해요. 1차 때는 `src/ui/home.ts` 가 겹쳐서, main 쪽 파일을 받고 두 줄만 다시 고쳤어요.
10. CI(Vercel)가 통과하면 `gh pr merge N --merge`. 그리고 실제 사이트에서 `/mm507/print/stl/019-*.stl`, `/mm507/print/data.json`(번호 25개)이 열리는지 확인해요.

## 7. 지켜야 할 약속

- 레고 페이지 파일(`scripts/make507/items/`, `public/mm507/make/`)은 고치지 않아요.
- `core.py`·`build.py`·`steps3d.py` 같은 공통 파일은 꼭 필요할 때만 고치고, 고치면 모든 번호를 다시 빌드해요.
- 줄 끝 맞추기:
  - CRLF: `n096`·`n212`·`n344`·`n458`·`build.py`·`core.py`·`print/index.html`·`docs/make507-board-prd.md`·`src/ui/home.ts`
  - LF: `n192.py`, `items/README.md`
- 사용자의 이메일 같은 개인 정보는 밖으로 보내지 않아요.
- 작업자(에이전트)를 많이 한꺼번에 띄우는 「워크플로」는 사용자가 직접 요청할 때만 써요.
- 사용자는 한국어로 말해요. 답도 한국어로, 짧고 쉽게 해요.
