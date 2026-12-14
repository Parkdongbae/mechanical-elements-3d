# 박물관 관 제작 계획서(2~4단계) — 작업자 공통 지시

읽는 순서: ① [musk-kit-guide.md](musk-kit-guide.md)(키트 쓰는 법 — 가장 먼저, 끝까지) ② [musk-museum-prd.md](musk-museum-prd.md) 2절(그래픽 기준)과 4절의 **내 관** ③ [musk-facts.md](musk-facts.md)(유일한 사실 근거) ④ `docs/musk-text/<관>.md`(검토 끝난 전시 글 초안 — data.ts 의 글은 이것을 바탕으로, 화면에 맞게 다듬어 쓴다. 숫자는 바꾸지 않는다) ⑤ 본보기 코드 `src/musk/lobby.ts`.

## 공통 규칙
- 내 폴더 밖은 고치지 않는다(안내서 0절). 키트가 모자라면 내 폴더에 만들고 보고에 적는다.
- 그래픽 품질이 가장 중요하다(사용자: "그래픽 품질이 뛰어나야 학생들의 흥미를 끈다", "RPG 게임처럼"). 본보기는 로비(`shots/musk/lobby---follow-1280x800-dark.png`) — 그 수준 이상. 상자 조합 장난감 모델 금지: 곡면 차체·엔진 종·격자 날개 등 실물의 형태와 비례를 살린다.
- 움직이는 까닭이 보여야 한다(힘·흐름이 처음부터 끝까지 이어짐, 중력 방향 맞음). 떠 있거나 박힌 물체 없음.
- 배경 그림: `backdrop('space'|'ocean'|'mars'|'day')`. 그림이 더 필요하면 직접 그리지 말고 보고에 「필요한 그림: 무엇·비율·쓸 곳」.
- 개발 서버는 http://localhost:5274 (이미 떠 있음. 새로 띄우지 말 것, 5273 쓰지 말 것). 확인은 `node scripts/musk-shots.mjs <관> …` 로 `shots/musk/` 에 찍고 Read 로 그림을 직접 본다. 브라우저 미리보기 도구(mcp__Claude_Browser__*)는 쓰지 않는다. 체험 중간 상태를 찍어야 하면 내 폴더 옆에 `scripts/musk-<관>-<구역>.mjs` 를 만들어도 된다(musk-shots.mjs 는 고치지 않는다).
- 같은 PC 에서 여러 작업자가 동시에 촬영한다 → fps 가 일시적으로 낮게 나올 수 있다. 그리기 호출(`__musk.info()`)이 관 전체 300 이하인지로 판단한다. 한 관을 여럿이 나눠 만들 때는 구역마다 100 이하.
- git 커밋·푸시·가지 전환·stash·reset 금지. `opencode.json`, `claude_api.txt`, `scripts/make507/wip/`, `scripts/shorts/compilation.mjs`, `scripts/shorts/compmeta.mjs` 금지. 새 의존성·외부 파일 금지.
- tsc: `npx tsc --noEmit` 에서 **내 폴더 파일** 오류 0. 다른 작업자 폴더의 오류는 무시.
- 끝나면 보고(짧게, 한글): 만든 파일, 전시대 id 목록, 촬영물 경로, 그리기 호출 수, PRD 4절 항목별 「했음/줄였음/못 함」, 남은 문제(숨기지 말 것), 필요한 그림.

## 한 관을 여럿이 만들 때의 약속(테슬라·스페이스X)
- 「주인」 작업자가 `halls/<id>/index.ts`(방·문·구역 배치·퀴즈 전시대·`registry.ts` 의 stations 숫자)와 `halls/<id>/data.ts` 를 맡는다.
- 「구역」 작업자는 자기 하위 폴더만 맡고 아래 꼴의 모듈을 내보낸다. 글은 하위 폴더의 `data.ts` 에.
```ts
// halls/<id>/<구역>/index.ts
import type { HallKit } from '../../../kit/hallkit';
export interface Zone { stations: number; update(dt: number, t: number): void; dispose(): void }
export function build<구역이름>(kit: HallKit): Zone   // 자기 구역 좌표 범위 안에만 전시대·벽 패널을 놓는다
```
  `stations` = 이 구역의 집계 전시대(extra 아닌 것) 수.
- **구역 작업자는 시작하자마자 위 함수의 빈 껍데기(전시대 0개)를 먼저 만들어 둔다**(주인의 index.ts 가 import 하므로). 주인은 import 대상이 아직 없으면 잠깐 기다렸다가 다시 tsc.
- 방 벽·바닥·조명은 주인이 만든다. 구역 작업자는 자기 범위의 벽면(패널 붙일 곳) 좌표를 아래 표에서 읽는다.

### 테슬라 관 `halls/tesla/` — 네모 방 하나, 폭(x) 52 m × 깊이(z) 30 m, 높이 7 m, 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 12.5]
| 구역 | 폴더·함수 | 범위 | 내용(PRD 4-1) | 담당 |
|---|---|---|---|---|
| 전시장(차종) | `index.ts` + `showroom/` | x −9…9, z −13…10 | A: 차 7종 + 로드스터 가림막, 「겉을 벗겨 보기」, 팰컨 윙 문, 짐칸 덮개 | 주인(Opus) |
| 기술 연구실 | `tech/` (주인이 만듦) | x −25…−11 | B: 배터리 셀·팩 조립·무게중심, 모터 1·2·3개와 단면, 회생 제동, 충전·열 관리, 벽 패널 | 주인(Opus) |
| 자율주행 연구실 | `auto/` → `buildAutoLab(kit)` | x 11…25, z −14…14 (동쪽 벽 x=26, 북쪽 벽 z=−15, 남쪽 벽 z=15) | C: 카메라 8개, 보고→판단→조작, 신경망 가르치기, 함대 학습 순환, SAE 벽 패널(+`kit.navigate('lab/auto')`) | 구역(Opus) |
| 운전 체험 | `drive/` → `buildDrive(kit)` | 전시대 한 곳: 북쪽 벽 앞 [0, −12.5] 둘레 반경 3 m(차 한 대가 놓인 승강장). 체험은 `x.isolate()` 로 전용 장면 | D: 시험 주행장, 차종 3가지, 계기판, 회생 제동, 과제 3개, 모터 소리 | 구역(Opus) |
- 차 모델은 주인이 `halls/tesla/cars.ts` 에 만든다: `export type CarId = 'model3'|'modelY'|'modelS'|'modelX'|'cybertruck'|'semi'|'cybercab'` , `export function buildCar(id: CarId, opts?: { color?: number }): { group: THREE.Group; wheels: THREE.Object3D[]; frontWheels: THREE.Object3D[]; body: THREE.Material[]; length: number }`(원점 = 바닥 가운데, +z 가 앞, 1 = 1 m, 바퀴는 x축으로 구르게, frontWheels 는 y축으로 조향). **주인은 이 파일의 껍데기(단순 임시 차체라도 위 꼴대로 동작)를 가장 먼저 만든다** — 자율주행·운전 구역이 가져다 쓴다. 구역 작업자는 cars.ts 를 고치지 않는다.

### 스페이스X 관 `halls/spacex/` — 네모 방 하나, 폭(x) 56 m × 깊이(z) 34 m, 높이 12 m(로켓 모형 때문에 높게), 가운데 [0,0], 로비 문은 남쪽 벽 가운데, 들어서는 자리 [0, 14.5]
| 구역 | 폴더·함수 | 범위 | 내용(PRD 4-2) | 담당 |
|---|---|---|---|---|
| 로켓 정원 + 기술실 + 연표 벽 | `index.ts` + `garden/`, `tech/` | x −27…8 | A: 같은 축척(1/12 권장: 스타십 약 10.4 m) 로켓 줄 세우기와 사람 인형, C: 랩터 단면·33기 배치·핫 스테이징·열 차폐·벨리 플롭·그리드 핀·메카질라·탱크 단면·재사용, E: 연표 | 주인(Opus) |
| 스타십 비행 기록실 | `flights/` → `buildFlights(kit)` | x 10…27, z −16…16 (동쪽 벽 x=28). 시간 순으로 걷는 복도가 되게 칸막이를 세워도 됨 | B: 1~15차 전시대 15개(`flight-01`…`flight-15`) + 「실패도 시험」 패널 + 16차 빈 전시대(extra). 공통 재연기 하나 + 15개 데이터(사실 문서 C절 표) | 구역(Sonnet) |
| 귀환·착륙 체험 | `landing/` → `buildLanding(kit)` | 전시대 한 곳: 북쪽 벽 앞 [−2, −14] 둘레 반경 3.5 m(조종석 콘솔 + 발사탑 모형). 체험은 `x.isolate()` 전용 장면 | D: 임무 3가지(팰컨 9 무인선 / 슈퍼 헤비 포획 / 스타십 벨리 플롭→포획), 난이도, 자동 착륙 보기, 실패 원인 | 구역(Opus) |
- 로켓 모델은 주인이 `halls/spacex/rockets.ts` 에 만든다: `export type RocketId = 'falcon1'|'falcon9'|'falconHeavy'|'starship1'|'starship2'|'starship3'|'superHeavy'|'ship'|'falcon9Booster'|'dragon'`, `export function buildRocket(id: RocketId, scale?: number): { group: THREE.Group; height: number; engines: THREE.Vector3[]; parts: Record<string, THREE.Object3D> }`(원점 = 바닥 가운데, +y 위, scale 1 = 실물 m. `parts` 에 `gridFins`, `legs`, `flaps`, `interstage` 등 움직일 부분). **주인은 껍데기를 가장 먼저 만든다.** 비행 기록실·착륙 체험이 가져다 쓴다(구역 작업자는 고치지 않는다. 착륙 체험은 필요하면 자기 폴더에 더 세밀한 전용 모델을 만들어도 된다).
- 실물 치수(비례용, 화면에는 사실 문서의 숫자만): 팰컨 1 약 21 m, 팰컨 9 약 70 m × 지름 3.7 m, 스타십 3형 124 m × 9 m(부스터 약 71 m + 우주선 약 52 m).

### 한 사람이 만드는 관(4단계) — 각자 `halls/<id>/` 전체
| 관 | 방 | 담당 |
|---|---|---|
| starlink | 둥근 방 반지름 16 m, 돔 `sky: 'space'`, 가운데 큰 지구 | Opus |
| optimus | 네모 28×24 | Sonnet |
| neuralink | 네모 26×22 | Sonnet |
| boring | 네모 34×20(터널처럼 길게) | Sonnet |
| energy | 네모 34×24(서쪽 에너지 마을, 동쪽 데이터센터 통로) | Sonnet |
