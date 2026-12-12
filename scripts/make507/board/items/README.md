# 507 출력만으로 만들기(구멍판) — 번호 파일 규칙

번호 하나 = 파일 하나: `scripts/make507/board/items/nNNN.py`. 계획: `docs/make507-board-prd.md`.
공통 도구는 `board/core.py`(치수·구멍 이름·입체·그림), 무대는 `board/stage.py`. **공통 파일은 고치지 않는다**(모자라면 네 번호 파일 안에 만든다).

## 돌리는 법(저장소 맨 위에서)

```
PYTHONIOENCODING=utf-8 python scripts/make507/board/build.py 096 --no-data   # 096 만: STL·그림·검사·ZIP (작업자는 꼭 --no-data)
PYTHONIOENCODING=utf-8 python scripts/make507/board/build.py         # 무대 + 모든 번호 + data.json
```

결과: `public/mm507/print/stl/*.stl`, `public/mm507/print/fig/*.svg`, `public/mm507/print/zip/NNN.zip`, `public/mm507/print/data.json`.

## 무대와 좌표(반드시 지킨다)

- 좌표 mm = **사이트 3D 모델 좌표 × 50** (`src/mm507/models/mNNN.ts`, `src/mm507/kit/kNNN.ts`). 3D 모델과 **같은 배치·같은 모양**으로 만든다.
  - x 오른쪽 +(뒤판 가운데 0), y 위 +(책상 면 0, 바닥판 윗면 8), z 앞 +(뒤판 앞면 z = −15).
- 뒤판 구멍: 가로 A~U(x = −100 … 100), 세로 1~15(y = 20 … 160), 간격 10 mm. `K.hole("F8")` → (−50, 90), `K.name_of(x, y)`, `K.snap(x, y)`.
  - 3D 모델의 축 자리를 **가장 가까운 구멍**으로 옮긴다(옮긴 거리는 `simplify` 에 적는다). 두 축 사이 거리가 맞물림에 중요하면(기어·제네바) 격자에 맞게 이 수·크기를 고르거나, **전용 받침판**(꼬치 둘로 뒤판에 걸고 축 자리를 정확히 뚫은 판)을 만든다.
- 바닥판 앞쪽에도 구멍이 있다: `K.hole("바닥 F3")` → (x, z) (z = 0, 10, … 40). 눕혀 놓는 기계·서 있는 기둥용.

## 축 = 지름 5 mm 대나무 꼬치(사서 자름)

- 꼬치는 **돌지 않는다**. 뒤판 구멍(`K.FIT_D` 5.1)에 꼭 끼워 멈춰 두고, 부품이 그 둘레를 돈다(부품 구멍 `K.turn_hole()` 5.7).
- 같은 축에서 **함께 돌아야 하는 부품은 한 몸으로 뽑는다**(예: 캠 + 손잡이 크랭크). 한 몸으로 뽑을 수 없으면 육각 돌기(`K.hex_shape`)로 물린다. 꼬치로 힘을 전하지 않는다.
- 꼬치가 꼭 끼어야 하는 곳(움직이지 않는 받침, 막대 끝 핀)은 `K.fit_hole()` 5.1.
- 부품이 빠지지 않게 **멈춤 고리**(출력, 공용: 두께 2·4 mm)를 꼬치에 밀어 넣는다. 개수는 `RINGS` 에 적는다.
- 꼬치를 뒤판에서 앞으로 내민 길이(외팔)는 60 mm 이내. 꼬치 길이 = 뒤판 두께 6 + 앞으로 내민 길이(+ 뒤로 2 mm). 길이는 5 mm 단위로 적는다.
- 미끄럼 안내 막대도 꼬치로 한다(출력한 막대보다 곧고 매끄럽다).

## 핵심 여섯 가지(파일 안에 둔다)

```python
import core as K
NO = 96
NAME = "하트 캠"
MODEL = "m096"                      # 따라 만든 3D 모델 파일
PARTS = [dict(file="096-cam.stl", label="하트 캠 + 손잡이(한 몸)", count=1, make=cam, pose="손잡이를 위로 눕혀 뽑아요")]
SKEWERS = [dict(len=40, count=1, use="캠 축", at=["E14"])]     # 꼬치 자르기 표(길이 mm, 개수, 쓰임, 꽂는 구멍)
RINGS = {2: 2, 4: 0}                # 멈춤 고리 개수(얇은 것, 두꺼운 것)
BUY = [("고무줄(작은 것)", "1개")]   # 꼬치 말고 더 살 것: 고무줄·끈만
GUIDE = dict(principle="...", steps=[...], ask=[...], simplify=[...], note="...")
def draw(): ...   # 그림 SVG 파일 이름 목록
def check(): ...  # [(검사 이름, 통과 True/False, "숫자 글"), ...]
```

| 칸 | 내용 |
|---|---|
| `PARTS` | STL 한 개 = 한 줄. `make()` 는 manifold3d 입체(바닥 z=0, **받침(서포트) 없이** 뽑히는 자세). 파일 이름은 `NNN-영어.stl` |
| `GUIDE.principle` | 원리 한두 줄, 학생 말투 「~해요」 |
| `GUIDE.steps` | 조립 순서 4~7줄. **구멍 이름(F8 등)과 꼬치 길이**까지 적는다 |
| `GUIDE.ask` | 돌려 보고 생각할 물음 2개 |
| `GUIDE.simplify` | 3D 모델·책 그림과 다르게 만든 곳(구멍 격자로 옮긴 거리 포함). 숨기지 않는다 |
| `GUIDE.note` | 뽑을 때 주의(자세·채움 등) |

## 그림(`draw()`)

- `f = K.Fig(가로px, 세로px)`; `f.at(원점px x, y, 배율)` 뒤 mm 로 그린다(위가 +y). 저장 `f.save("096-assembly.svg", "제목")`.
- **`NNN-assembly.svg`(꼭)**: 뒤판 정면도. `f.board(cols=("B","M"), rows=(4,14))` 로 쓰는 범위만 그리고, 출력 부품은 `f.printed(모양)`(주황 빗금), 꼬치 끝은 `f.skewer_end(x, y)`(구멍 이름이 파랗게 붙음), 움직임은 `f.arc_arrow()`, 이름표 `f.label()`.
- **`NNN-parts.svg`(꼭)**: 뽑을 부품 모양과 주요 치수(`f.dimension()`), 아래에 꼬치 자르기 표와 멈춤 고리 개수를 글로.
- 레고 그림 도구(`f.lego`, `f.axle`, `f.table`)는 쓰지 않는다.
- 다 그린 SVG 는 브라우저로 열어(머리 없는 크롬은 `--user-data-dir` 를 따로) 글자 겹침·잘림을 고친다.

## 검사(`check()`)

꼭 넣는 것: 부품끼리 겹침 0(돌거나 오가는 동안 여러 자세에서), 살 두께 2 mm 이상(`K.min_wall`), 움직임이 3D 모델·설계표(`docs/mm507-sheets/NNN.md`)의 숫자(왕복 폭, 쉬는 각, 속도 비 등)와 맞음, 축 자리가 뒤판 구멍 위(또는 전용 받침판), 꼬치 외팔 60 mm 이내.
STL 의 물샐틈없음·출력판 안 들어감은 `build.py` 가 따로 본다.

## 하지 말 것

- 레고 부품을 쓰지 않는다. 사는 것은 꼬치·고무줄·끈뿐(추는 출력한다).
- 원리가 다르게 보이게 줄이지 않는다. 출력만으로 원리를 제대로 보일 수 없으면 억지로 만들지 말고 까닭을 보고한다.
- 레고판 파일(`scripts/make507/items/`, `public/mm507/make/`)과 공통 파일을 고치지 않는다. git 커밋·푸시하지 않는다.

## 꼬치 지름
- 꼬치 굵기에 따라 달라지는 치수는 숫자로 쓰지 말고 `K.SKEWER_D`, `K.FIT_D`, `K.TURN_D`, `K.RING_D` 에서 계산한다(예: 홈 반폭 = `K.SKEWER_D / 2 + 0.5`).
- 확인: `python build.py NNN --skewer 4.8 --out <임시 폴더> --no-data` 와 `--skewer 5.3` 이 모두 통과해야 한다(`K.SKEWER_OK`).
