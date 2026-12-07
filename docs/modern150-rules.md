# 「요즘 기계 150」 작업자 공통 규칙

먼저 읽을 것: `docs/modern100-guide.md`(제작 기준, 가장 우선), `docs/modern150-plan.md`, `docs/modern100-plan.md` 7절(설계표 형식).

## 모두에게
- 사용자는 원격이라 승인 창에 답할 수 없다. **승인 창이 뜰 만한 일을 하지 않는다.**
  - 파일은 Read·Grep·Glob 으로 읽고 Edit·Write 로만 고친다. 숫자 하나도 Edit. `sed`·`cat`·`grep`·`find`·`python` 으로 파일을 고치거나 읽지 않는다.
  - git 은 쓰지 않는다(status·log·diff 포함). 서버를 켜거나 끄지 않는다(개발 서버는 `http://localhost:5273/` 에 이미 떠 있다).
  - Bash 는 아래에 적힌 검사 명령만, **한 번에 한 명령씩**(`&&`·`;`·파이프로 묶지 않는다).
  - 도구가 거부되면 다른 방법으로 돌아가지 말고 그 일을 건너뛴 뒤 보고에 적는다.
- 맡은 파일만 고친다. `public/modern100/catalog.json`, `src/modern100/lang.ts`, `Gallery.ts`, `registry.ts`, `types.ts`, `sound.ts`, `src/mm507/`, `src/models/` 는 총책임자만 고친다(읽고 import 하는 것은 된다).
- 키 파일(`claude_api.txt`, `glm_api_key.txt`, `E:\glm*`)과 사용자의 크롬은 건드리지 않는다.
- 그림과 시험 파일은 스크래치패드의 자기 폴더(`C:\Users\USER\AppData\Local\Temp\claude\s\810576411206\scratchpad\dNNN\`)에만 둔다. Write 로 만들면 폴더는 저절로 생긴다.
- 보고는 한국어로, **본 것과 못 본 것을 구별해서** 적는다. 확인하지 않은 것을 확인했다고 쓰지 않는다.

## 쓸 수 있는 검사 명령(작업 폴더 `E:\mechanical-elements-3d-main`)
- `npx tsc --noEmit`
- `node scripts/mm507/autocheck.mjs N --set md --base http://localhost:5273/ --out shots/md/auto`
- `node scripts/modern100/check_catalog.mjs`
- `node <스크래치패드 자기 폴더의 .mjs>` — 검산이나 그림 찍기. 그림은 playwright `chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'] })` 로 `http://localhost:5273/preview.html?md=N&stage=i&t=T&ui=0&leaders=1`(조작은 `&ctl=id:값`)을 960×720, 실제 앱은 `http://localhost:5273/#/md/N` 을 1280×800 과 390×844 로 찍는다. `window.__mmReady === true` 를 기다린다(앱은 `.md-stage` 가 나올 때까지). 찍은 그림은 Read 로 직접 본다.

## 설계표를 쓰는 사람(오퍼스)
- 파일: `docs/modern100-sheets/NNN.md`. 본보기는 `086.md`(중), `022.md`(짧은 것), `001.md`.
- 실물이 어떻게 생기고 움직이는지 먼저 정확히 적는다. 확인하지 못한 숫자·사실은 쓰지 않는다. 특정 회사 모양·상표를 쓰지 않는다.
- 만드는 사람이 다시 정할 것이 없게 좌표·치수·색·식을 모두 정하고, 움직이는 양 끝 자세에서 박힘과 틈을 숫자로 검산한다. 전시대 윗면은 y 0.18, 움직이는 부품은 가장 낮은 자세에서 0.03 이상 위.
- 지금까지 사용자가 지적한 것을 꼭 넣는다:
  - 맞물리는 부품(홈과 돌기, 기어, 걸쇠와 홈)은 **양쪽 모양이 실제로 있고** 서로 맞는 자리에 온다. 각도로 조각을 만들 때 현의 자리를 검산한다(76번: 뒷면 홈이 없었다).
  - 어떤 단계에서 부품이 가려져 **움직임이 틀려 보일 수 있으면**(기어가 숨어 반대로 도는 것처럼 보임 등) 그 단계의 이름표·hint·notes 에 까닭을 적는다(86번).
  - 색이 뜻을 가지면(액체·불빛 등) 그것이 무엇인지 notes 에 적는다(85번).
  - 사람이 손으로 움직이는 물건은 **조작 칸**을 두고 모든 단계에서 조작되게 한다(`controlStage` 를 두지 않는다). 조작 이름의 첫 낱말은 서로 다르고 그것만으로 뜻이 통해야 한다.
  - 축 끝면은 통·원판 앞면과 같은 자리에 두지 않는다(0.01 묻거나 0.005 내민다). 벨트·줄은 넓은 면이 바퀴 테에 닿는다.
  - 움직이는 까닭(손·용수철·모터·압력·무게·열·자석)이 화면에 보인다. 흐름은 끝까지 이어진다. 중력 방향이 맞다.
- 소리가 어울리면 「소리」 절을 둔다: 어떤 순간에 어떤 소리(`src/modern100/sound.ts` 의 `mdPluck(주파수)` 또는 `MdTone`)를 내는지. 없으면 「없음」.
- 끝에 **화면 글(JSON)**(`title`·`where`·`principle`·`easy`(2~5문장)·`parts`(3~6개)·`motion`·`level`·`difficulty`·`place`·`related`(507 번호 0~3개)·`aka`·`why`·`ask`), **검사 선언(JSON)**, **난도**(하·중·상과 까닭)를 적는다. 제목은 계획서 2절의 것을 쓴다(20자 이하).
- 검산은 스크래치패드 자기 폴더의 `.mjs` 로 계산해 숫자를 설계표에 적는다.

## 만드는 사람(GLM·소넷·오퍼스)
- 파일: `src/modern100/models/dNNN.ts`, `src/modern100/kit/kNNN.ts`(식, three 없이), 설계표의 「제작 결과」 절.
- 설계표의 좌표·식·색을 그대로 쓴다. 바꿔야 하면 바꾼 값과 까닭을 「제작 결과」에 적는다.
- 가이드 8절의 확인 1~6을 모두 하고, 단계마다 찍은 그림을 직접 열어 보고 고친다.
- 검사 경고를 없애려고 필요 없는 부품이나 가짜 표식을 넣지 않는다.

## 검증하고 고치는 사람(오퍼스)
- `docs/modern150-plan.md` 5절의 검증 표 일곱 줄을 번호마다 확인한다. 만든 사람의 보고를 믿지 않고 **코드의 식을 설계표와 대조**하고, 그림을 직접 찍어 본다.
- 틀린 것은 그 자리에서 고치고(맡은 번호의 `dNNN.ts`·`kNNN.ts` 만) 다시 검사한다. 설계표가 틀렸으면 설계표도 고친다.
- 보고: 번호마다 통과/고침/남은 문제, 고친 내용, 확인하지 못한 것.
