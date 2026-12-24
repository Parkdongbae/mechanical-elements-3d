# 통신기술 박물관 — 관 제작 안내(관 만드는 사람 공통)

## 환경과 규칙(꼭 지킬 것)
- 작업 폴더는 `C:\_tech_museum` 뿐(git worktree, 가지 tech-museum). 다른 폴더는 읽지도 고치지도 않는다.
- 개발 서버는 이미 떠 있다: http://localhost:5282 (라우트 `#/tech/comm`, `#/tech/comm/<관 id>`). 새로 띄우지 않는다. 브라우저 미리보기 도구(mcp__Claude_Browser 등)는 쓰지 않는다.
- git 명령 금지(읽기 전용 status·diff·log 만). 커밋하지 않는다.
- 화면 확인은 playwright 로 `shots/tech/` 에 찍어 Read 로 직접 본다. `scripts/tech-shots.mjs` 를 쓰거나 본떠 `scripts/tech-<관>-check.mjs` 를 만든다. 실행 꼴은 반드시 `chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'] })`. 헤드리스 폰 화면은 카메라가 옮겨 가는 데 5~10초 걸리니 넉넉히 기다린다. 임시 스크립트는 지운다.
- 자기 관 폴더(`src/tech/comm/halls/<관 id>/**`)와 자기 스크립트만 고친다. `src/tech/comm/registry.ts` 는 자기 관의 전시대 수 한 줄만. 공용(`src/tech/shared/**`, `src/musk/**`, 로비)은 고치지 않고 문제가 있으면 보고한다.
- 새 의존성 금지. 줄 끝 문자를 바꾸지 않는다. 폴더 이름에 `parts` 를 쓰지 않는다(개발 서버 감시 제외에 걸림).

## 읽을 것
1. `docs/tech-museum-prd.md` 0절·2절과 자기 관 절.
2. `docs/tech-text/comm/_rulings.md`(판정 — 글 초안·값 표보다 앞선다. 둘째 묶음까지).
3. `docs/tech-text/comm/<관 id>.md`(글 초안 — 화면의 글은 이것을 판정대로 고쳐 `data.ts` 에 담는다. 새 사실을 더하지 않는다).
4. 값 표(`docs/tech-values-comm-1~3.md`) — 글의 숫자·이름을 옮길 때 번호로 대조.
5. 공용 부품: `src/tech/shared/*.ts` 머리 주석(sixCard, photo, explode, yearBand, note), `src/musk/kit/**`.
6. 본보기 관: `src/lee/halls/chip/`(관 폴더 꼴: `index.ts`·`room.ts`·`common.ts`·`zone.ts`·`data.ts` + 구역 폴더, 주인공 체험의 전용 장면), `src/lee/halls/life/`(체험 판, 실패·성공·시범 보기).
7. 사진: `public/tech/photo/comm/<관 id>-*.webp` 와 `docs/tech-images.md`·`src/tech/comm/photos.ts`(표가 아직 없으면 사진 자리는 `photosFor` 로 걸어 두기만 — 표에 없는 사진은 화면에 나오지 않는다).

## 품질 기준
- 방은 서쪽에서 동쪽으로 시간이 흐른다. 구역마다 그 시대의 재료와 빛으로 색을 달리하고, 바닥에 연도 띠(또는 판정이 정한 주제 띠)와 「그래서 → 다음」 화살표.
- 장난감처럼 보이면 안 된다: 실물 비례(사진과 맞춤), 재질(나무·황동·쇠·유리·고무), 근거 없는 치수는 「크기는 실제와 달라요」.
- 기둥 발명품은 **여섯 물음 카드**(sixCard)와 **분해 보기**(explode)를 쓴다. 부품 이름표는 값 표·사진으로 확인되는 이름만.
- 체험: 조작(단추·손잡이·끌기) → 눈에 보이는 결과 → 실패하면 까닭이 보임 → 성공 글. 쉬움/보통, 「시범 보기」. 체험용으로 정한 숫자에는 꼬리표(note).
- 오개념 금지: 전류·신호·힘의 방향, 흐름은 끝까지 잇기, 움직이는 까닭이 보이게. 틀린 물리보다 단순한 모형 + 「단순하게 그린 모형이에요」가 낫다.
- 글은 모두 `data.ts`. 「~해요」체, 한글만(판정이 허용한 예외: 단위·기호, 모스 부호의 영문·숫자, 전신관의 영어 첫 전문 한 번, 방송국 호출 부호). 꾸밈말·「세계 최초」 류 금지.
- 그리기 호출 관 전체 300 이하(위 시점). 밝은/어두운 두 모드. 폰 390×844 에서 체험 판과 모형이 함께 보이게. 걷는 통로 폭 1.4 m 이상, 가까이 갔을 때 맞는 전시대가 열림. 위 시점에서 천장이 가리지 않게(`ceilingHide`). 방이 휑하지 않게 벽 패널·바닥 구획·시대 소품으로 채운다.
- 퀴즈 전시대는 글 초안의 6문제(정답 자리 그대로).

## 끝 조건(직접 확인하고 보고)
- `npx tsc --noEmit` 자기 관 오류 0, `node scripts/tech-banned-words.mjs` 자기 관(src) 0건 또는 걸린 것마다 판정.
- 위 시점 밝게/어둡게, 구역마다 눈높이 한 장, 체험마다 「연 직후·실패·성공」 촬영, 폰 두세 장. 콘솔 오류 0. 그리기 호출 수.

## 보고 꼴
「만든 것」「확인한 것(직접 찍어 본 것만)」「확인하지 못한 것」「공용 쪽 문제(보고만)」「총지휘가 판정할 것」「볼 촬영물 경로」. 해 보지 않은 것을 했다고 쓰지 않는다.
