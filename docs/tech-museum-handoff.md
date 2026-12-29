# 기술 박물관 — 인계 문서 (2026-12-29 갱신)

새 세션이 이 문서만 읽고 이어받을 수 있게 적었다. **열한 갈래의 관이 모두 열려 main 에 병합됐다.** 남은 일은 4절의 작은 흠과 사용자 지적 수정이다. 돌고 있는 작업자·빌드는 없다.

## 0. 이어받는 방법

### 사용자가 할 일
1. **같은 컴퓨터**에서 Claude Code 를 열고 작업 폴더를 `C:\_tech_museum` 으로 고른다.
2. 이렇게 말한다: 「`C:\_tech_museum\docs\tech-museum-handoff.md` 를 읽고 4절 차례대로 이어서 해 줘.」
3. 두 세션이 같은 폴더를 고치면 서로 덮어쓴다. 한 세션만 쓴다.

지은 것은 모두 GitHub 의 main 에 있다. 작업 폴더에만 있는 것은 2절의 재기용 스크립트뿐이다.

### 새 세션이 맨 먼저 할 일
1. `cd /c/_tech_museum && git status --short && git log --oneline -3` 로 2절과 같은지 본다. 다르면 손대기 전에 까닭을 찾는다.
2. `gh auth status` 로 GitHub 로그인을 본다. 안 되어 있으면 사용자에게 로그인을 부탁한다(비밀번호·토큰을 대신 넣지 않는다).
3. 개발 서버가 `http://localhost:5282` 에서 답하는지 본다. 안 켜져 있으면 백그라운드로 `cd /c/_tech_museum && npx vite --port 5282 --strictPort`. 켠 직후 몇 분은 답이 없을 수 있다.
4. 5절(규칙)을 끝까지 읽는다. 앞 세션의 대화와 작업자는 이어받을 수 없으므로 작업자는 새로 띄운다.

## 1. 지금 상태

- 저장소: GitHub `Parkdongbae/mechanical-elements-3d`, 배포 https://mechanical-elements-3d.vercel.app (main 에 병합하면 저절로 배포)
- 작업 폴더: `C:\_tech_museum` (git worktree, 가지 `tech-museum`). `node_modules` 는 `E:\mechanical-elements-3d-main\node_modules` 로 이은 junction — E: 의 것을 지우면 여기도 깨진다.
- 공유 폴더 `E:\mechanical-elements-3d-main` 은 다른 세션이 다른 가지에서 쓴다. 건드리지 않는다.
- main 에 병합된 마지막 PR: 이 문서를 담은 「로비 그리기 호출 줄이기」 PR(406 다음). `gh pr list --state merged --limit 3` 으로 본다.

### 12-27~29 에 병합한 PR
389(바닥 띠 `renderOrder` 열두 관, 사진 허가 CC BY 2.5, 모뎀 카드 사진 내림) · 390(fusion sustain) · 391(trans space) · 393(bio gene) · 395(trans now) · 396(manu fire) · 398(manu craft) · 399(manu chip) · 400(build bridge) · 401(manu new, 상 받은 줄 셋 지움) · 403(build stone) · 404(build wood) · 405(build city) · 406(comm ai, 로비 일곱째 문) · 그다음(로비 열한 곳 그리기 호출 줄이기, 이 문서). 그 전의 것은 git 기록에 있다.

## 2. 병합 전인 것

없다. 작업 폴더에만 있고 커밋하지 않은 것은 재기용 스크립트뿐이다: `scripts/tech-canvas-lab.mjs`, `scripts/tech-fix-*.mjs`, `scripts/tech-fade-*.mjs`. 커밋하지 않아도 된다.

## 3. 박물관·관별 진행

라우트 `#/tech/<key>/<관>`. 공용: `src/tech/shared/`, `src/tech/defs.ts`, `src/musk/`.

| 박물관(key) | 열림(병합) |
|---|---|
| 정보통신·인공지능(comm) | signal, telegraph, phone, radio, net, mobile, ai — 전부(7) |
| 수송과 물류(trans) | wheel, steam, car, sky, space, now — 전부(6) |
| 재료와 제조(manu) | fire, craft, machine, mass, chip, new — 전부(6) |
| 건설(build) | stone, wood, arch, steel, bridge, city — 전부(6) |
| 발명(inv) | 전부(3) |
| 기술과 사회(soc) | 전부(4) |
| 에너지(energy) | 전부(4) |
| 전기·전자(elec) | 전부(4) |
| 기계·로봇(robot) | 전부(4) |
| 생명기술(bio) | grow, germ, body, gene — 전부(4) |
| 융합 기술(fusion) | blend, smart, sustain — 전부(3) |

## 4. 다음에 할 차례

짓는 일은 끝났다. 아래는 급하지 않은 것이며, 사용자 지적이 오면 그것이 먼저다.

1. 배포 화면에서 새 관(특히 ai, city, wood, stone, new)을 열어 본다.
2. 6절 「12-29 에 더해진 것」의 흠: 관에 다시 들어올 때의 한 프레임 멈춤, `quickexit comm/mobile` 멈춤, `toNonIndexed` 경고, 정보통신 로비의 길을 막는 안내판.
3. 글 초안 문서를 화면과 맞추기(`docs/tech-text/comm/ai.md` 가 화면과 다른 줄이 있다 — 화면이 맞는 판이다).
4. 실물 기기(폰·크롬북·맥) 확인은 사용자 몫이다.

## 5. 꼭 지킬 규칙

### 사용자가 직접 정한 것
- 모든 답·진행 알림·보고·질문은 **한글**.
- 묻지 말고 작업 → 커밋 → 커밋 상태 빌드 확인 → 푸시 → PR 로 main 병합(merge commit). 빌드가 실패하면 병합하지 않는다. 「멈춰」라고 하면 모두 멈춘다.
- 교육용 — 정치 내용 금지(「교육용 이므로 정치적인 내용 … 은 절대로 들어가면 안됩니다.」).
- 「회사 이름 들어가도 상관없음. 판옥선 싸움.무기. 대포 이야기도 포함해.」 — 회사·연구소·기관·제품 이름 허용. 값 표 「채택」 줄에 출처로 확인된 이름만, 기억으로 채우지 않는다. 싸움·무기 이야기는 판옥선 전시대에 한한다.
- 「공공누리 1유형 사진 써도 돼」(1유형만). 위키미디어 사진·캔바 적극 사용. 발명가는 「이름과 한 일만 글로」(초상 없음).
- 역할: 총책임 모델이 계획·판정·오케스트라, 작업은 Opus·Sonnet·Haiku 등에 나눔. **검증·수정은 Opus**, 검증을 GLM 에 맡기지 않음.
- 기업 박물관 이름은 「현대 박물관」「삼성 박물관」.
- 느린 명령은 더 빨리 끝나게 하되 **검사는 줄이지 않는다.** 서로 기대지 않는 것은 나눠 동시에. 재기·확인 스크립트는 1분 안팎(믿을 만한 값에 더 필요하면 길어도 됨). 컴퓨터에 무리를 주거나 결과를 못 믿게 만드는 방법은 쓰지 않는다.
- 내가 만들지 않은 것을 지우기 전에는 내용을 보고, 사용자가 말하지 않은 것이 들어 있으면 먼저 묻는다.

### 작업 규칙
- 메모리 16GB — 브라우저를 띄우는 작업자는 **빌드까지 더해 한 번에 여섯 안쪽**. 네다섯이 넘으면 CPU 가 90%까지 차서 빌드가 7분에서 20분으로 늘었다. 사용 한도가 작으면 둘이나 셋으로 줄인다.
- 작업자에게: 브라우저 한 번에 하나(자기가 띄운 것만 닫기), 하위 작업자 금지, `tsc` 는 많아야 세 번(마지막 고침 뒤 한 번은 남기기), 맡은 폴더 밖은 고치지 말고 보고만, 파일을 하나씩 저장하며 지어 멈춰도 이어 갈 수 있게. 임시 파일은 세션 임시 폴더의 **자기 하위 폴더**에만(다른 작업자의 것을 덮어쓴 일이 있었다).
- `sed -i`·셸·스크립트로 파일 고치기 금지(줄 끝이 바뀐다 — CRLF 파일이 많다, `src/musk/types.ts`·`src/musk/Museum.ts` 는 CRLF). Edit/Write 로만.
- `git stash`·`reset`·가지 전환 금지.
- 건드리지 않고 커밋하지 않는 파일: `opencode.json`, `claude_api.txt`, `scripts/make507/wip/`, `scripts/shorts/compilation.mjs`, `scripts/shorts/compmeta.mjs`, `glm_api_key.txt`, `mechanical_movements_507/`. 키·비밀 값은 출력하지 않는다.
- 공용 파일(`src/tech/shared`, `src/musk`)을 고치면 개발 서버를 보는 모든 작업자의 화면이 새로 고쳐진다. 때를 골라 고친다.
- `vite.config.ts` 의 감시 제외에 `**/parts/**` 가 있어 `elec/halls/parts` 의 고침은 켜 둔 개발 서버에 반영되지 않는다(배포와 무관). 새 폴더 이름에 `parts` 를 쓰지 않는다.
- 커밋 메시지와 PR 본문 끝의 표시 줄은 이어받은 세션이 안내받은 것을 쓴다.

### 내용 규칙(판정으로 굳은 것)
- 화면의 사실·연도·사람·숫자는 값 표 「채택」 줄만. 체험용 숫자는 「체험용 숫자예요」, 줄인 그림은 「단순하게 그린 모형이에요」 꼬리표. 값 표에 없는 일반 원리를 쓰면 판정 문서 끝에 「일반 원리로 씀」.
- 「~해요」체, 한글만(단위·기호 예외). 「세계 최초」류·꾸밈말·홍보 문장·내부 사정 문장 금지. **상 받은 줄(노벨상·우승) 금지.** 교과서 출판사 이름 금지(「한 교과서는」). 국방 기관 이름 금지.
- 사고·폭발·감전·다치는 장면 없음. 건강·의학 조언, 안전/위험 단정, 미래 단정 금지. 찬반이 갈리는 것은 같은 무게로 두고 **결론을 대신 내리지 않는다**(정답이 여럿이면 여럿을 받아들인다).
- 오개념 금지: 전류는 닫힌 길에서만(전선 두 가닥, 발광 다이오드에는 저항, 끊긴 길에 불빛 0), 맞물린 톱니는 반대로·파고들지 않게, 납작 벨트는 넓은 면이 풀리를 감싸게, 물은 높은 데서 낮은 데로, 바퀴는 간 거리만큼 구름, 박히거나 뜬 물체 없음.
- 사진: PD·CC0·CC BY·CC BY-SA·공공누리 1유형만. 사람이 주인공·로고·상표 글자·군용·사고 장면 제외. 사진에 나라·곳 이름을 붙일 때는 출처에 적힌 것만. `src/tech/<key>/photos.ts` 와 `docs/tech-images-<key>.md` 를 함께 고치고 `node scripts/tech-image-check.mjs`.
- 힘의 색: 붉음 = 눌림, 푸름 = 당김.
- 수치 기준: 그리기 호출 225 아래, ★ 첫 진입 가장 긴 프레임 0.4초 아래, 콘솔 오류·경고 0, 390×844 창 넘침 없음.

### 지난 관들에서 되풀이된 흠(작업자 프롬프트에 그대로 넣는다)
- 시범 중에 단추를 새로 지어 클릭이 사라지거나 눌린 채 남음. 끼어들면 시범을 멈추고 그 자리에서 잇거나 분명히 처음으로. 시범 뒤 한 번만 눌러도 「마침」이 되면 안 됨. 시범이 놓은 것이 진행으로 남으면 안 됨.
- 다 끝낸 뒤나 하지 않은 일에 대한 엉뚱한 안내, 틀린 까닭이 실제와 다름, 셈의 결과와 문구가 어긋나는 갈래.
- 1280×800 에서 오른쪽 창 때문에 왼쪽이 잘리는 구도, 이름표 겹침, 잠긴 단추가 켜진 색, 조사 잘못.
- 바닥 그림의 `renderOrder` 는 -1.
- ★ 의 셰이더 엮기는 `compileAsync` 대신 `src/tech/shared/compileThen.ts` 의 `compileThen`(급히 나갈 때 오류를 막음).
- 이미 non-indexed 인 도형에 `toNonIndexed` 를 불러 경고가 남.
- 관을 나갈 때 텍스처·재질·모양(바꿔 끼운 것 포함)·이벤트·타이머를 버리고, 검증용 `window.__…` 고리와 모듈 전역 목록을 비움.
- 로비에 문·장식을 더하면 그리기 호출이 는다. 로비 끝에서 `src/tech/shared/lobbyMerge.ts` 의 `mergeLobbyDoors` 를 부르고 `node scripts/tech-lobby-calls.mjs` 로 잰다.

### 판정·값 표·초안 경로
- 판정: `docs/tech-text/<key>/_rulings.md`(끝에 덧붙인 것이 앞의 것을 고친다)
- 값 표: `docs/tech-values-<key>-*.md` / 글 초안: `docs/tech-text/<key>/<관>.md` / 사진: `docs/tech-images-<key>.md`
- 계획: `docs/tech-museum-plan-v2.md`(열한 갈래), 교육과정 대조: `docs/tech-curriculum-map.md`
- 본보기 관: `src/tech/robot/halls/bot`, `src/tech/bio/halls/body`, `src/tech/elec/halls/bench`, `src/tech/energy/halls/lab`

## 6. 남은 흠·미확인

- **실물 기기 확인 없음(사용자 몫)**: 폰·크롬북·맥에서 관을 열어 본 적이 없다. 그림이 틀리면 주소에 `?lightloop=0`(예 `/?lightloop=0#/musk`), `?lightloop=1` 은 자동으로 꺼진 기억을 지운다.
- **메모리**: 배포본을 흉내 내 이 컴퓨터에서 재니 첫 로비 약 1.1GB, 관 여덟 곳을 두 바퀴 돈 뒤 약 2.1GB. 끝없이 쌓이는 큰 누수는 없었다. 4GB 크롬북에서는 여유가 적을 수 있다(재지 못함).
  - 개발 서버에서는 들른 관마다 그림이 남아 그래픽 메모리가 2.9GB까지 늘었다(검증용 `window.__…` 고리가 붙듦). 한 브라우저로 관을 여럿 이어 검사하지 않는다. 공용으로 한꺼번에 지우는 고침은 검증 스크립트의 값까지 지울 수 있어 넣지 않기로 했다.
  - 화면이 한 번 죽은 직접 원인은 컴퓨터 메모리 부족으로 짐작할 뿐 다시 나타나게 하지 못했다.
  - 그림 원본(캔버스) 줄이기는 10%쯤 줄지만 그래픽을 잃었다 되찾을 때 글자판이 검게 되어 넣지 않기로 했다.
- robot bot 은 어두운 화면에서 그리기 호출 217, trans space 는 밝게 218·어둡게 221(기준 225) — 물체를 더 넣지 않는다.
- 로비에서 관을 열 때 「여는 중」이 5초쯤 남은 일(fusion smart, 한 번), energy 로비에서 lab 쪽 문으로 나올 때 검은 판 하나 — 까닭을 찾지 못했다.
- ★ 첫 진입 프레임이 부하가 클 때 들쭉날쭉(fire-gen, spark, auto, elem). manu fire 는 검증 때 14번 중 한 번 433ms 였으나 12-29 에 새 브라우저로 아홉 번 다시 재니 최대 205ms 였다.
- 폰 크기: 3D 이름표·사진 출처 글이 작다(여러 관), parts 의 전시대 셋은 탁자가 화면 밖으로 잘림, grow 는 위쪽 단추가 벽 안내판을 가림.
- 고친 뒤 화면으로 다시 보지 않은 것: 옛 박물관 이름 13줄, 건설 거중기 그림 교체, 융합 로비에서 사진 둘 내림, 에너지 로비의 상 받은 줄, 출판사 이름 뺀 네 줄, 12-29 에 지운 상 받은 줄 셋(comm net·comm 로비 연표·trans 로비 연표).
- 값 표 근거 미대조: 융합 blend 의 「우엉 열매」 이름표, robot auto 의 「정해 둔 순서를 프로그램이라고 해요」.
- 공용: `mergeStatic` 이 꼭짓점 색을 버림, 테슬라관 `auto/perception.ts` 의 「Feedback loop」 콘솔 경고, 발명 로비 검증 스크립트의 옛 「준비 중」 검사 다섯, `soc/halls/solve` 의 `lobbyEntersWest` 는 없어도 되는 코드.
- 캔바 그림 미착수, 교과서 원문 대조 미완.

### 12-29 에 더해진 것
- **로비 그리기 호출**: 관이 다 열리며 로비 열한 곳이 모두 225 를 넘었다(가장 큰 곳 294). `src/tech/shared/lobbyMerge.ts` 로 문 틀·빛·통로·문짝·이름 글자를 로비 단위로 합쳐 모두 215 아래로 내렸다(가장 큰 값 elec 어둡게 위 시점 201). 전·후 픽셀 견줌에서 달라진 곳은 1% 미만. 폰 크기와 낮은 품질 설정에서는 재지 않았다. `#/musk` 등 옛 박물관 로비는 손대지 않았다.
- **관에 다시 들어올 때 한 프레임 멈춤**: comm ai 0.5~1.1초, mobile 0.34~0.72초, net 0.6~1.26초. `src/musk/Museum.ts` 의 「숨은 것 엮기」에서 난다. 첫 진입은 기준 안이다. 고치지 않았다.
- **`tech-quickexit-verify.mjs comm/mobile`**: `compileThen` 을 쓰지 않는 관에서 `start` 회차가 멈추고 화면이 죽는다(두 번 중 두 번). comm/ai 는 12번 모두 통과.
- **간헐 현상(원인 못 찾음)**: 긴 검사 끝의 화면 죽음(sustain·now·new·comm 문 검사에서 한두 번씩), comm ai 에서 E 키가 안 먹는 일(여덟아홉 번에 한두 번), `glGetProgramiv` 경고 한 번, gene ★ 시범 40초 멈춤 한 번(재현 안 됨). `src/main.ts` 가 dt 를 0.05초로 잘라 느린 기기에서는 시범이 느려질 수 있다.
- **`toNonIndexed` 경고**: build arch(22줄), comm telegraph(2줄)에 들어갈 때 난다. 고치지 않았다.
- **정보통신 로비**: 「정보 통신 기술이란」 안내판이 가운데에서 인공지능 문으로 곧장 가는 길에 서 있어 옆으로 돌아가야 한다. 신호 문 쪽 조작법 판도 비슷하다. 원래 배치라 그대로 두었다.
- **bio 로비**: 문 이름판이 뒤쪽 안내판과 겹쳐 안내판 글 일부가 가려진다(전부터).
- **작은 것**: manu chip 의 「방해하는 막대」 이름표가 막대를 따라가지 않음, comm ai 다음 낱말 전시대의 「뒤에 온 비율」 이름표가 끝난 뒤에도 남음, 「탐험 수첩」 단추 숫자가 조금 흐림, build city 공사 차례 화면 오른쪽 틈으로 구역 패널이 가늘게 보임, comm radio 의 물결 깔개가 바닥 띠 위를 옅게 지남, trans now 는 「머스크 박물관」으로 줄여 씀, 다른 관의 「더 보기」에서 ai 관으로 잇는 줄이 없음, build bridge 의 중력 댐 사진은 내렸지만 `photos.ts`·출처 문서에 줄이 남음.
- **사진을 내린 것**: comm net 모뎀 카드(상표 글자, 파일까지 지움), trans now 여섯 장, manu craft 베틀, manu new 재활용 시설, build bridge 중력 댐, manu fire 둘.
- **검증에서 다 못 본 것**: 여러 관의 어두운 390×844, 「보통」 마지막 물음 일부(build city 의 `quake-why`·`energy`·건물 편, comm ai 저울 「보통」 네 주제).

## 7. 빌드·검증 돌리는 방법

### 관 하나를 짓는 흐름
Opus 한 명이 관 전체(방·전시대·★·퀴즈·data.ts·README·검증 스크립트)를 짓는다 → **짓지 않은 다른 Opus** 가 검증·수정(값 표 대조, 오개념, 실제 클릭, 수치) → 총책임이 대표 촬영물(`shots/tech/*.png`, git 제외)을 직접 본다 → 커밋 → 빌드 확인 → 병합. 프롬프트에는 이 문서의 5·7절을 읽게 하고 되풀이된 흠을 적는다.

### 관 열기와 일부만 커밋하기
`src/tech/<key>/registry.ts` 의 그 관 줄을 `hall: () => import('./halls/<id>')` 로. `git add` 는 관 폴더·registry·판정 문서·검증 스크립트를 **이름으로 골라서** 한다(`git add -A` 금지). 같은 registry 에 덜 된 관이 열려 있으면 색인에만 닫힌 판을 올린다:
```
h=$(git hash-object -w <그 줄만 hall: null 로 바꾼 임시 파일>) && git update-index --add --cacheinfo 100644,$h,src/tech/<key>/registry.ts
```

### 커밋 상태 빌드 확인(백그라운드, 약 5~8분)
```
cd /c/_tech_museum && git fetch -q origin main; bash scripts/tech-build-check.sh <커밋> <로그 폴더> > <로그 파일> 2>&1; echo "check exit $?"
```
- 로그 폴더는 미리 있어야 한다. 세션의 임시 폴더를 쓴다. 출력을 `| tail` 로 받으면 끝 코드가 tail 의 것이 되니 파일로 받는다.
- 임시 worktree `C:\_tech_build` 를 지우지 않고 이어 쓴다. 커밋과 똑같은지 대조한 뒤에만 검사한다. `tsc` 와 `vite build` 가 모두 0 이고 `check exit 0` 이면 통과.
- **`C:\_tech_build` 를 지워야 할 때는 연결부터 끊는다**: `cmd //c "rmdir C:\\_tech_build\\node_modules"` 로 끊긴 것을 확인한 뒤 `git worktree remove --force /c/_tech_build`. 끊지 않고 지우면 E: 의 `node_modules` 가 지워질 수 있다.

통과하면:
```
git fetch -q origin main && git merge-tree --write-tree origin/main <커밋>   # 충돌 확인
git push -q origin <커밋>:refs/heads/tech-museum
gh pr create --base main --head tech-museum --title "…" --body "…"
gh pr merge tech-museum --merge
gh pr view tech-museum --json state,number,mergeCommit
gh api repos/Parkdongbae/mechanical-elements-3d/commits/<병합 커밋>/status --jq .state   # 몇 분 뒤 success 면 배포 끝
```

### 검사 도구
- `node scripts/tech-image-check.mjs` — 사진 파일·표·출처 문서 맞춤(「맞지 않는 것 없음」)
- `node scripts/tech-banned-words.mjs` — 금지 낱말. README 의 영어 이름, 전동기 기호 M, 괄호 약어(X선·CT·MRI)가 걸리는 것은 그대로 둔다.
- `node scripts/tech-<key>-<관>-verify.mjs <명령>` — 관별 열기·클릭·걷기·문·sweep(그리기 호출)·entry(★ 진입 프레임)
- `node scripts/tech-quickexit-verify.mjs <key>/<관>` — 들어오자마자 나가기 12번. 관 하나씩 돌린다.
- `node scripts/tech-leak-tour.mjs tour <관,관,…> <바퀴>` — 관을 이어 돌며 메모리 재기(쓰는 법은 파일 머리)
- `node scripts/tech-lobby-calls.mjs <calls|shots|doors|leak|theme>` — 로비의 그리기 호출·촬영·문·새는 것(쓰는 법은 파일 머리)
- `npx tsc --noEmit` — 전체 타입 검사
