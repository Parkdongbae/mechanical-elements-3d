# 기술 박물관 — 인계 문서 (2026-12-26 밤)

다른 계정의 새 세션이 이 문서만 읽고 이어받을 수 있게 적었다. 작업은 **멈춘 상태**다(사용자 지시 「작업 멈춰봐」). 사용자가 다시 하라고 할 때까지 새 작업자·빌드·푸시·병합을 띄우지 않는다.

## 1. 지금 상태

- 저장소: GitHub `Parkdongbae/mechanical-elements-3d` (배포 https://mechanical-elements-3d.vercel.app)
- 작업 폴더: `C:\_tech_museum` (git worktree, 가지 `tech-museum`). `node_modules` 는 `E:\mechanical-elements-3d-main\node_modules` 로 이은 junction.
- 공유 폴더 `E:\mechanical-elements-3d-main` 은 다른 세션이 `lab-rocket` 가지에서 쓴다 — 건드리지 않는다. stash·reset·가지 전환 금지.
- main 에 병합된 마지막 PR: **372**. 원격 `tech-museum` 가지의 끝은 커밋 `b2aeb06e`.
- 로컬 `tech-museum` 의 끝: 공용 뼈대 고침 커밋 `146f47c8` + 그 위의 이 문서 커밋. **둘 다 푸시하지 않았다.**

### 오늘 병합된 PR
350(하늘·아치와 돔·inv/soc 로비) · 351(이름 되살리기) · 355(바퀴와 돛, 발명 이야기) · 356(새 박물관 다섯 뼈대·로비) · 357(철과 콘크리트, 대량 생산, 발명 기법·지식재산) · 358(기술과 사회 관 넷) · 360(로봇·생명·융합 사진, 거중기 그림 바로잡음) · 365(에너지 fire, 전기·전자 spark) · 367(기계·로봇 elem, 남은 흠) · 370(에너지 renew, 전기·전자 parts) · 372(기계·로봇 auto, 생명 grow, 융합 blend, 에너지 future)

## 2. 병합 전인 것

### 커밋됐지만 푸시·병합 전
- `146f47c8` 걷는 박물관 공용 뼈대(`src/musk/Museum.ts`, `src/musk/kit/lightLoop.ts`(새 파일), `kit/env.ts`, `kit/room.ts`, `kit/ui.ts`, `src/scene/SceneSetup.ts`, `src/styles/musk.css`): 로비 → 관 첫 진입 막 시간 18~47초 → 3.5~7초.
  - 독립 검토 판정: 「조건부로 병합해도 된다」. 조건 — (가) 커밋 상태 `npx vite build` 통과(**빌드 확인을 도중에 멈춰 아직 모름**), (나) 배포 뒤 실물 폰·크롬북·맥 가운데 한 대 이상에서 박물관 관 하나 열어 보기(**사용자가 해야 함, 아직 안 함**).
  - 문제 때 끄는 스위치: 주소에 `?lightloop=0`(예 `/?lightloop=0#/musk`). `?lightloop=1` 은 자동으로 꺼진 기억을 지운다.

### 작업 폴더에만 있는 것(커밋 안 됨)
| 경로 | 상태 |
|---|---|
| `src/tech/elec/halls/semi/` + `scripts/tech-elec-semi-verify.mjs` | 다 지어짐, **검증 도중 멈춤**(검증자가 문 여섯 방향 통과까지 확인하고 마지막 재기를 하던 참). `src/tech/elec/photos.ts`·`docs/tech-images-elec.md` 의 `semi-` 사진 제목 고침이 섞여 있다. |
| `src/tech/robot/halls/ctrl/` + `scripts/tech-robot-ctrl-verify.mjs` | **짓는 도중**(data.ts 를 쓰려던 참 — 덜 됨) |
| `src/tech/bio/halls/germ/` + `scripts/tech-bio-germ-verify.mjs` | **짓는 도중**(첫 촬영을 하려던 참) |
| `src/tech/fusion/halls/smart/` + `scripts/tech-fusion-smart-verify.mjs` | **짓는 도중**(처음 화면에 띄운 단계) |
| `src/tech/{elec,robot,bio,fusion}/registry.ts` | 위 관을 여는 줄이 들어가 있을 수 있다. **덜 된 관이 열린 채 커밋하면 안 된다**(아래 7절의 색인 방법). |
| `scripts/tech-fix-*.mjs`, `scripts/tech-fade-*.mjs` | 재기용 스크립트. 커밋하지 않아도 된다. |
| `C:\_tech_build` | 중단된 빌드 확인의 임시 worktree. `.git`·`node_modules` 연결이 없는지 본 뒤 `cmd //c "rmdir /s /q C:\\_tech_build"` 로 지우고 `git worktree prune`. |

개발 서버(포트 5282)는 이 세션의 백그라운드 셸로 켜져 있었다. 세션이 끝나면 꺼진다 — 새 세션은 `cd /c/_tech_museum && npx vite --port 5282 --strictPort` 로 다시 켠다.

## 3. 박물관·관별 진행

라우트 `#/tech/<key>/<관>`. 공용: `src/tech/shared/`, `src/tech/defs.ts`, `src/musk/`.

| 박물관(key) | 열림(병합) | 검증 중 | 짓는 중 | 미착수 |
|---|---|---|---|---|
| 정보통신·인공지능(comm) | 6관 모두 | | | 인공지능 관, 「활용과 영향」 구역 |
| 수송과 물류(trans) | steam, car, sky, wheel | | | space, now |
| 재료와 제조(manu) | machine, mass | | | fire, craft, chip, new |
| 건설(build) | arch, steel | | | bridge, stone, wood, city |
| 발명(inv) | idea, story, right (전부) | | | |
| 기술과 사회(soc) | meaning, change, standard, solve (전부) | | | |
| 에너지(energy) | fire, renew, future | | | lab |
| 전기·전자(elec) | spark, parts | semi | | bench |
| 기계·로봇(robot) | elem, auto | | ctrl | bot |
| 생명기술(bio) | grow | | germ | body, gene |
| 융합 기술(fusion) | blend | | smart | sustain |

새 박물관 다섯은 값 표·판정·글 초안·로비·사진이 모두 있다(`docs/tech-values-<key>-*.md`, `docs/tech-text/<key>/`).

## 4. 다음에 할 차례

1. `C:\_tech_build` 정리 → 커밋 `146f47c8` 상태로 빌드 확인(7절) → 통과하면 푸시·PR·병합. 병합 뒤 사용자에게 실물 기기 확인을 부탁.
2. semi 검증을 처음부터 다시(검증자 한 명) → 커밋·빌드·병합.
3. ctrl·germ·smart: 짓다 만 폴더를 이어 짓게 하거나(작업자에게 「이미 있는 파일을 읽고 이어서」) 새로 짓는다 → 검증 → 병합.
4. 남은 관: energy lab, elec bench, robot bot, bio body·gene, fusion sustain → 그다음 trans space·now, manu fire·craft·chip·new, build bridge·stone·wood·city, comm 인공지능 관.
5. 한가한 상태에서 ★ 체험 첫 진입 프레임 다시 재기, 배포 화면에서 새 관 열어 보기.

## 5. 꼭 지킬 규칙

### 사용자가 직접 정한 것
- 모든 답·보고는 한글.
- 교육용 — 정치 내용 금지(「교육용 이므로 정치적인 내용 … 은 절대로 들어가면 안됩니다.」).
- 「회사 이름 들어가도 상관없음. 판옥선 싸움.무기. 대포 이야기도 포함해.」 — 회사·연구소·기관·제품 이름 허용(전체, 이미 끝낸 관에도 되살림). 단 값 표 「채택」 줄에 출처로 확인된 이름만, 기억으로 채우지 않는다. 판옥선 전시대에 한해 싸움·무기·화포 이야기 허용.
- 「공공누리 1유형 사진 써도 돼」(1유형만). 위키미디어 사진·캔바 적극 사용. 발명가는 「이름과 한 일만 글로」(초상 없음).
- 역할: 계획·판정·오케스트라는 Fable, 작업은 Opus·Sonnet·Haiku·glm-5.3-flash 를 나눠 씀. 검증·수정은 Opus(검증을 GLM 에 맡기지 않음).
- 묻지 말고 작업 → 커밋 → 커밋 상태 빌드 확인 → 푸시 → PR 로 main 병합(merge commit). 실패하면 병합하지 않는다.
- 기업 박물관 이름은 「현대 박물관」「삼성 박물관」.

### 작업 규칙
- 메모리 16GB — 브라우저를 띄우는 작업자는 **한 번에 여섯 안쪽**(빌드 포함). 작업자에게: 브라우저 한 번에 하나, 하위 작업자 금지, `tsc` 는 두세 번만.
- `sed -i`·셸·스크립트로 파일 고치기 금지(줄 끝이 바뀐다 — CRLF 파일이 많다, `src/musk/types.ts` 는 CRLF). Edit/Write 로만.
- 건드리지 않고 커밋하지 않는 파일: `opencode.json`, `claude_api.txt`, `scripts/make507/wip/`, `scripts/shorts/compilation.mjs`, `scripts/shorts/compmeta.mjs`, `glm_api_key.txt`, `mechanical_movements_507/`. 키·비밀 값은 출력하지 않는다.
- `vite.config.ts` 의 감시 제외에 `**/parts/**` 가 있어 `elec/halls/parts` 의 고침은 개발 서버에 바로 반영되지 않을 수 있다(배포 빌드와 무관). 새 폴더 이름에 `parts` 를 쓰지 않는다.
- 커밋 메시지 끝 `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`, PR 본문 끝 `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

### 내용 규칙(판정으로 굳은 것)
- 화면의 사실·연도·사람·숫자는 값 표 「채택」 줄만. 체험용 숫자는 「체험용 숫자예요」, 줄인 그림은 「단순하게 그린 모형이에요」 꼬리표. 값 표에 없는 일반 원리를 쓰면 판정 문서 끝에 「일반 원리로 씀」.
- 「~해요」체, 한글만(단위·기호 예외). 「세계 최초」류·꾸밈말·홍보 문장·내부 사정 문장 금지. **상 받은 줄(노벨상·우승) 금지.** 화면에 교과서 출판사 이름 금지(「한 교과서는」). 국방 기관 이름 금지.
- 사고·폭발·감전·다치는 장면 없음. 건강·의학 조언처럼 읽히는 문장, 안전/위험 단정, 미래 단정 금지. 찬반이 갈리는 것(에너지원, 유전자 변형 등)은 같은 무게로 두고 **결론을 대신 내려 주지 않는다**(정답이 여럿이면 여럿을 받아들인다).
- 오개념 금지: 전류는 닫힌 길에서만(전선 두 가닥, 끊긴 길에 불빛 한 프레임도 남지 않게), 맞물린 톱니는 반대로·이가 파고들지 않게, 납작 벨트는 넓은 면이 풀리를 감싸게, 물은 높은 데서 낮은 데로, 받침에 박히거나 뜬 물체 없음.
- 사진: PD·CC0·CC BY·CC BY-SA·공공누리 1유형만. 사람이 주인공·로고·상표 글자·군용·사고 장면 제외. 제목의 해·이름은 값 표나 원본 설명에 근거가 있을 때만. `src/tech/<key>/photos.ts` 와 `docs/tech-images-<key>.md` 를 함께 고치고 `node scripts/tech-image-check.mjs`.
- 힘의 색: 붉음 = 눌림, 푸름 = 당김.
- 수치 기준: 그리기 호출 235 아래(새 관은 225), ★ 체험 첫 진입 가장 긴 프레임 0.4초 아래(미리 짓기는 장면을 두 번 그린다), 콘솔 오류·경고 0, 390×844 창 넘침 없음.

### 판정·값 표·초안 경로
- 판정: `docs/tech-text/<key>/_rulings.md`(끝에 덧붙인 것이 앞의 것을 고친다)
- 값 표: `docs/tech-values-<key>-*.md` / 글 초안: `docs/tech-text/<key>/<관>.md`
- 계획: `docs/` 의 tech 계획 문서(plan-v2 — 열한 갈래)
- 본보기 관: `src/tech/energy/halls/renew`, `src/tech/build/halls/steel`, `src/tech/elec/halls/parts`, `src/tech/robot/halls/auto`

## 6. 남은 흠·미확인

- **실물 기기 확인 없음**: 공용 뼈대 고침(`146f47c8`)은 이 컴퓨터의 그래픽 뒷단 셋에서만 돌려 봤다. 폰·크롬북·맥·아이폰은 미확인. 그림이 틀리면 `?lightloop=0`.
- 배포 사이트에서 새 로비·새 관을 열어 본 적이 없다.
- ★ 체험 첫 진입 프레임이 부하가 클 때 들쭉날쭉(fire-gen 0.14~1.1초, spark 0.41초 한 번, auto 0.80초 한 번, elem 0.38초). 한가할 때 다시 재야 한다.
- 폰 크기: 3D 이름표·사진 출처 글이 작다(여러 관), parts 의 전시대 셋은 탁자가 화면 밖으로 잘림, grow 는 위쪽 단추가 벽 안내판을 가림.
- 내가 고친 뒤 화면으로 다시 보지 않은 것: 옛 박물관 이름 13줄, 건설 박물관 거중기 그림 교체, 융합 로비에서 사진 둘 내림, 에너지 로비의 상 받은 줄 고침, 출판사 이름 뺀 네 줄.
- 융합 blend 의 「우엉 열매」 이름표 — 값 표 근거 미대조. robot auto 의 「정해 둔 순서를 프로그램이라고 해요」 — 값 표에 딱 맞는 줄 없음(일반 설명).
- `src/tech/soc/halls/solve` 의 `lobbyEntersWest` 는 공용 뼈대 고침 뒤에는 없어도 되는 코드.
- 공용: `mergeStatic` 이 꼭짓점 색을 버림, 테슬라관 `auto/perception.ts` 의 「Feedback loop」 콘솔 경고(전부터 있음), 발명 로비 검증 스크립트의 옛 「준비 중」 검사 다섯, 관을 여러 곳 돌면 셰이더가 200개 남짓 쌓임(그래픽 메모리 미측정).
- 캔바 그림 미착수, 교과서 원문 대조 미완.

## 7. 빌드·검증 돌리는 방법

### 관 하나를 짓는 흐름
Opus 한 명이 관 전체(방·전시대·★·퀴즈·data.ts·README·검증 스크립트)를 짓는다 → 다른 Opus 가 검증·수정(값 표 대조, 오개념, 실제 클릭, 수치) → 내가 대표 촬영물(`shots/tech/*.png`)을 직접 본다 → 커밋 → 빌드 확인 → 병합. 프롬프트에는 4·5절의 규칙과 본보기 관을 적는다.

### 관 열기와 일부만 커밋하기
`src/tech/<key>/registry.ts` 의 그 관 줄을 `hall: () => import('./halls/<id>')` 로. 덜 된 관이 작업 파일에서 열려 있으면 색인에만 닫힌 판을 올린다:
```
node -e "…registry.ts 를 읽어 그 줄만 'hall: null' 로 바꿔 임시 파일로…"
h=$(git hash-object -w <임시 파일>) && git update-index --add --cacheinfo 100644,$h,src/tech/<key>/registry.ts
```
(줄머리 들여쓰기까지 맞춘 정규식으로 — 머리 주석의 예시 줄을 건드리지 않게.)

### 커밋 상태 빌드 확인(백그라운드, 10~20분)
```
cd /c/_tech_museum && git worktree prune && git worktree add -q --detach /c/_tech_build <커밋>
cmd //c "mklink /J C:\\_tech_build\\node_modules E:\\mechanical-elements-3d-main\\node_modules"
cd /c/_tech_build && (npx tsc --noEmit; echo "tsc exit $?") && (npx vite build 2>&1 | tail -4; echo "vite exit ${PIPESTATUS[0]}")
cd /c/_tech_museum; cmd //c "rmdir C:\\_tech_build\\node_modules"; sleep 3; git worktree remove --force /c/_tech_build
```
둘 다 0 이면:
```
git push -q origin <커밋>:refs/heads/tech-museum
gh pr create --base main --head tech-museum --title "…" --body "…"
gh pr merge tech-museum --merge
gh pr view tech-museum --json state,number
```

### 검사 도구
- `node scripts/tech-image-check.mjs` — 사진 파일·표·출처 문서 맞춤(「맞지 않는 것 없음」)
- `node scripts/tech-banned-words.mjs` — 금지 낱말
- `node scripts/tech-<key>-<관>-verify.mjs <명령>` — 관별 열기·클릭·걷기·문·sweep(그리기 호출)·entry(★ 진입 프레임)
- `npx tsc --noEmit` — 전체 타입 검사
