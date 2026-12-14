# 507 출력만으로 만들기 — 그림으로 보는 조립 단계 (계획서)

2026-12-14 작성(계획: Fable, 제작: glm-5.3-flash, 검증: Claude).

## 1. 왜

「507 출력만으로 만들기」의 조립 순서는 지금 **평면 그림 한 장(NNN-steps.svg) + 긴 글 목록**이다.
사용자 지적(2026-12-14): "지금은 학생들이 이해하기 너무 어렵습니다. 「507 직접 만들기」처럼 만들어 주세요."

「507 직접 만들기」는 단계마다 **입체 그림 한 장 + 이번에 쓸 부품(그림·개수) + 짧은 글**을 한 묶음으로 보여 준다
(새로 끼우는 부품은 제 색, 앞에서 끼운 부품은 옅게). 출력만으로 만들기도 같은 모양으로 바꾼다.

## 2. 결과물(학생이 보는 것)

카드를 펼치면 「조립 순서」가 단계 묶음으로 나온다. 한 묶음 =

| 왼쪽 | 오른쪽 |
|---|---|
| 입체 그림(1200×900, 누르면 크게) | 동그란 단계 번호 + 「이번에 쓸 부품」 칸들(그림, ×개수, 이름) + 글 2~3문장 |

- 그림: 무대(뒤판·바닥판)는 옅은 나무색, **이번 단계에 새로 끼우는 것은 제 색**(출력 부품 주황, 멈춤 고리 청록, 꼬치 대나무색), **앞 단계에 끼운 것은 옅게**.
- 이번에 꽂는 꼬치 옆에는 **구멍 이름표**(예: `G8`)가 붙는다.
- 카메라는 한 번호 안에서 모든 단계가 같다(부품이 제자리에 쌓이는 것이 보이게).
- 글은 학생 말투(「~해요」), 한 단계에 한 가지 일만. 구멍 이름과 꼬치 길이를 꼭 적는다.
- 평면 그림(NNN-steps.svg)은 지우지 않고, 단계 묶음 아래에 「인쇄용 한 장 그림」 링크로 남긴다.

## 3. 만드는 파일

| 파일 | 내용 | 누가 고치나 |
|---|---|---|
| `scripts/make507/board/steps3d.py` (새로) | 번호의 `steps3d()` 를 읽어 조각 STL·목록을 임시 폴더에 쓰고, 크롬으로 그림을 찍어 저장 | 작업 A |
| `scripts/make507/board/render3d.html` (새로) | three.js 로 단계 그림·부품 그림을 그리는 화면 | 작업 A |
| `scripts/make507/board/items/nNNN.py` | `steps3d()` 함수 추가(다른 곳은 고치지 않음) | A(096), B~E(192·212·344·458) |
| `scripts/make507/board/build.py` | `steps.json` 이 있으면 `data.json` 의 그 번호에 `stepImgs` 로 넣기 | 작업 A |
| `public/mm507/print/index.html` | `stepImgs` 가 있으면 단계 묶음으로 그리기 | 작업 A |
| `public/mm507/print/steps/NNN/` (결과) | `step-01.webp` …, `part-<이름>.webp`, `steps.json` | 도구가 만듦 |
| `public/mm507/print/steps/common/` (결과) | `skewer.webp`, `ring2.webp`, `ring4.webp`, `buy.svg` | 도구가 만듦 |

고치지 않는 것: `core.py`, `stage.py`, `scripts/make507/steps/*`(레고판 도구), `public/mm507/make/*`, 각 번호의 `draw()`·`check()`·`PARTS`·`GUIDE`.

## 4. 번호 파일의 `steps3d()` (자료 형식)

```python
def steps3d():
    return dict(
        turn=90,                              # 무대를 돌려 세운 각(도, 반시계). 096 은 옆으로 세워 90, 보통은 0
        view=dict(az=-28, el=22, zoom=1.0),   # 카메라: az 옆으로 돈 각, el 위에서 내려다본 각, zoom(1 = 전체가 꼭 맞음)
        steps=[
            dict(text="무대를 옆으로 세워요. …", add=[]),      # 새 부품이 없는 단계도 됨(세우기·돌려 보기)
            dict(text="G8 구멍에 35 mm 꼬치를 …",
                 add=[dict(kind="skewer", len=35, at="G8", solid=_sk(cx, cy, 27.0)),
                      dict(kind="ring", t=4, solid=_ring(cx, cy, 0.0, 4.0)),
                      dict(kind="ring", t=2, solid=_ring(cx, cy, 4.0, 2.0))]),
            dict(text="하트 캠을 …",
                 add=[dict(kind="print", file="096-cam.stl", solid=cam_solid(0.0)),
                      dict(kind="ring", t=2, solid=_ring(cx, cy, 22.0, 2.0))]),
            dict(text="(선택) 고무줄 …", optional=True,
                 add=[...], extra=[dict(kind="buy", label="고무줄", n=2)]),
        ])
```

- `add` 의 한 줄 = **조각 하나**(같은 부품 두 개면 두 줄). 개수는 도구가 세어 「이번에 쓸 부품」에 적는다.
- `kind`: `print`(전용 출력 부품, `file` 은 `PARTS` 의 파일 이름) · `ring`(멈춤 고리, `t` = 2 또는 4) · `skewer`(꼬치, `len` mm, `at` = 구멍 이름) · `buy`(고무줄·끈처럼 입체가 없는 것은 `extra` 에).
- `solid`: manifold3d 입체, **조립 좌표** — x·y 는 뒤판 좌표(`K.hole("G8")` 이 주는 값), z 는 **뒤판 앞면에서 앞으로 나온 거리**(앞면 = 0, 뒤판은 z −6~0).
  번호 파일의 겹침 검사용 입체(`statics()`, `cam_solid()` 등)가 이 좌표이면 그대로 쓴다. 다른 좌표를 쓰는 번호는 옮겨서 준다.
- 숫자를 새로 적지 않는다. 번호 파일에 이미 있는 치수·함수를 쓴다.
- `text` 는 `draw_steps()` 의 `cap` 글과 `GUIDE['steps']` 를 바탕으로, 한 단계에 한 가지 일만 하도록 짧게(2~3문장) 쓴다.
  꼬치·고리·부품을 끼우는 **실제 순서**대로 단계를 나눈다(꼬치 → 뒤 고리 → 부품 → 앞 고리). 한 단계에 새 조각은 8개 이하.
- 단계 수는 5~9개. 첫 단계는 무대 준비(세우는 방향), 마지막 단계는 돌려 보기.

## 5. `steps3d.py` (도구)

```
PYTHONIOENCODING=utf-8 python scripts/make507/board/steps3d.py 096          # 그림 찍고 steps.json 쓰기
PYTHONIOENCODING=utf-8 python scripts/make507/board/steps3d.py 096 --serve  # 서버만 띄워 눈으로 보기(주소를 출력)
```

1. `build.load_item(no)` 로 번호 파일을 읽고 `steps3d()` 를 부른다(없으면 알리고 끝).
2. 임시 폴더에 조각마다 STL(`K.to_mesh(solid)` → trimesh → 이진 STL)을 쓰고 `manifest.json` 을 쓴다:
   `{no, turn, view, size:[1200,900], stage:[{file,kind:"panel"|"base"}], steps:[{pieces:[{file,kind,tag,tagAt:[x,y,z]}]}], icons:[{name,file,kind}]}`.
   - 무대: 뒤판 = `S.panel().translate((0,0,-K.BOARD_T))`. 바닥판 = `S.base()` 를 조립 좌표로 옮김 — 바닥판 입체의 좌표는 (x, 앞뒤 z, 높이)라서
     trimesh 로 바꾼 뒤 4×4 행렬 `[[1,0,0,0],[0,0,1,0],[0,1,0,15],[0,0,0,1]]` 를 곱하고(X=x, Y=높이, Z=앞뒤+15) **`mesh.invert()` 로 면 방향을 되돌린다**(거울 변환이라서).
   - `tag` 는 꼬치의 `at`(구멍 이름), `tagAt` 은 그 꼬치 입체의 앞 끝 가운데.
   - 부품 그림(icons): `print` 는 `PARTS` 의 `make()` 입체(뽑는 자세 그대로), 꼬치는 길이 40 mm 원기둥 하나, 고리는 `S.ring(2)`·`S.ring(4)`.
3. 서버(`http.server`, 포트 0)와 머리 없는 크롬으로 `render3d.html?save=1` 을 열어 그림을 받는다.
   **`scripts/make507/steps/build_steps.py` 의 `make_handler`·`serve`·`render`·`save_img` 를 본떠 쓴다**(그 파일은 고치지 않고, 필요한 만큼 복사).
   - 주소: `/node_modules/…` → 저장소의 node_modules, `/tool/…` → `scripts/make507/board/`, `/mesh/…` → 임시 폴더.
   - `POST /save?name=<이름>` (본문 = PNG data URL) → WebP 품질 82 로 저장. 이름은 `step-NN.webp`, `part-<글자·숫자·->.webp`, `common-<이름>.webp` 만 받는다.
   - `POST /log`, `POST /done`. 화면이 「오류 …」를 보내면 실패로 끝낸다. 300초 안에 안 끝나면 실패.
   - 크롬 실행 인자·임시 프로필·끝나면 **자기가 띄운 크롬만** 끄는 방식은 `build_steps.py` 의 `render()` 와 같게.
4. 결과를 `public/mm507/print/steps/NNN/` 에 쓰고(`K.OUT_DIR` 기준), `steps.json` 을 쓴다:
   ```json
   {"no":96,"steps":[{"img":"steps/096/step-01.webp","text":"…","optional":false,
     "parts":[{"kind":"skewer","label":"35 mm 꼬치","n":1,"len":35,"icon":"steps/common/skewer.webp"},
              {"kind":"ring","label":"멈춤 고리 4 mm","n":1,"icon":"steps/common/ring4.webp"},
              {"kind":"print","label":"하트 캠 + 손잡이(한 몸)","n":1,"icon":"steps/096/part-cam.webp"},
              {"kind":"buy","label":"고무줄","n":2,"icon":"steps/common/buy.svg"}]}]}
   ```
   - `parts` 는 그 단계 `add` 를 (kind, file/len/t) 로 묶어 센 것 + `extra`. `print` 의 `label` 은 `PARTS` 의 `label`.
   - 공용 그림(`steps/common/*.webp`)은 돌릴 때마다 다시 만들어도 된다. `buy.svg` 는 없으면 간단한 고무줄 모양 SVG 를 한 번 쓴다.
5. 검사(끝에 출력):
   - **멈춤**: 그림 수 ≠ 단계 수, `print` 의 `file` 이 `PARTS` 에 없음, 입체가 비었음.
   - **알림만** `[개수?]`: `optional` 이 아닌 단계의 합이 `PARTS` 의 count, `RINGS`, `SKEWERS`(「(선택)」으로 시작하는 줄 제외)와 다름.

## 6. `render3d.html` (그리는 화면)

`scripts/make507/steps/render.html` 과 같은 뼈대(importmap 으로 `/node_modules/three`, `?save=1` 이면 차례로 그려 `/save` 로 보내고 `/done`).

- `STLLoader` 로 조각을 읽는다. 조립 좌표(x 오른쪽, y 위, z 앞)는 three.js 좌표와 같다. 전체를 `turn` 도만큼 z 축 둘레로 돌린다.
- 정투영 카메라. 방향은 `view.az`·`view.el`, 틀은 **무대 + 모든 단계의 조각 전체**가 들어가게 맞춘 뒤 `view.zoom` 을 곱한다(모든 단계 같은 틀). 여백 6%.
- 흰 바탕, `RoomEnvironment` 조명 + 약한 방향 빛. `MeshStandardMaterial`(roughness 0.75, metalness 0).
- 색: 뒤판·바닥판 `#e9dcc3`(옅은 나무색, 늘 옅게) / 출력 부품 `#f28c28` / 고리 `#14a89a` / 꼬치 `#c9a064`.
  앞 단계 조각은 제 색을 흰색 쪽으로 65% 섞는다. 모든 조각에 `EdgesGeometry`(각 30°) 선: 새 조각 `#3a2a14`, 앞 단계·무대 `#b9b2a6`.
- 구멍 이름표: 새 꼬치마다 `tag` 글자를 흰 둥근 네모 + 파란 굵은 글자(`#1d4ed8`) 스프라이트로, 꼬치 끝에서 조금 비켜 놓는다(다른 것에 가려지지 않게 `depthTest:false`). 글자 높이는 그림 높이의 약 3.5%.
- 부품 그림: `?save=1` 일 때 단계 그림 뒤에 `icons` 를 하나씩 400×300 으로 그려 `part-….webp` / `common-….webp` 로 보낸다(조각만, 그 조각에 틀을 맞춤, 비스듬히 내려다봄).
- `?step=3` 은 그 단계만 그려 화면에 둔다(눈으로 볼 때). 오류는 `/log` 로 「오류 …」.

## 7. `build.py`·`index.html`

- `build.py build_item()`: `os.path.join(K.OUT_DIR, "steps", f"{no:03d}", "steps.json")` 이 있으면 읽어 `rec["stepImgs"] = 그 steps` 로 넣는다. 없으면 넣지 않는다. 다른 동작은 그대로.
- `public/mm507/print/index.html`:
  - 「507 직접 만들기」(`public/mm507/make/index.html`)의 `.stps`·`.stp`·`.sn` CSS 와 `stepsPics()` 를 본떠 넣는다(`.parts`·`.pc` 는 이미 있다).
  - `it.stepImgs` 가 있으면: 제목 `조립 순서 (그림 N장 · 새로 끼우는 부품은 제 색, 앞에서 끼운 부품은 옅게)` + 단계 묶음.
    부품 칸: 그림(`./`+icon), `×n`, 이름, 작은 글 — print `(출력, 주황)`, ring `(출력, 청록 · 공용)`, skewer `(꼬치를 잘라요)` + 빨간 굵은 글자 `35 mm`, buy `(사서 써요)`.
    `optional` 단계는 번호 옆에 `선택` 딱지.
    그 아래 `<p class="small">` 로 「인쇄용 한 장 그림」 링크(`./fig/NNN-steps.svg`, 새 창).
  - `it.stepImgs` 가 없으면 지금 그대로(평면 그림 + 글 목록).
  - 그 밖의 곳(계산기, 뽑을 부품 표, 꼬치 자르기 표 등)은 고치지 않는다.

## 8. 작업 나눔

| 작업 | 내용 | 끝났는지 보는 법 |
|---|---|---|
| **A** (glm, 먼저 혼자) | `steps3d.py`, `render3d.html`, `n096.py` 의 `steps3d()`, `build.py`, `index.html` | `python scripts/make507/board/steps3d.py 096` 이 그림을 찍고 `steps/096/steps.json` 을 씀. `python scripts/make507/board/build.py 096` 뒤 `data.json` 의 96번에 `stepImgs` |
| **B~E** (glm, A 검증 뒤 동시에) | `n192.py`·`n212.py`·`n344.py`·`n458.py` 에 `steps3d()` 추가 — **자기 번호 파일만** | `steps3d.py NNN` 이 `[개수?]` 없이 끝남 |
| **검증** (Claude) | 그림을 한 장씩 보고(부품이 제자리·떠 있지 않음·이름표가 맞는 구멍·글과 그림이 같은 일), 페이지에서 확인 | — |

작업자 공통 규칙: git 명령 금지. 개발 서버 띄우지 않기(도구가 자기 서버를 띄움). 이름 붙은 파일만 고치기.
파이썬은 `OPENBLAS_NUM_THREADS=1 PYTHONIOENCODING=utf-8` 를 붙여 돌린다. `build.py` 를 번호 작업자(B~E)는 돌리지 않는다.

## 9. 완료 기준

- 5개 번호 모두 단계 그림이 있고, 페이지에서 「507 직접 만들기」와 같은 묶음 모양으로 보인다.
- 단계마다 그림의 새 조각 = 「이번에 쓸 부품」 = 글이 말하는 일.
- 기본 조립(선택 단계 제외)의 조각 합이 `PARTS`·`RINGS`·`SKEWERS` 와 같다.
- 기존 검사(`build.py` 의 `check()`)는 그대로 모두 통과.
