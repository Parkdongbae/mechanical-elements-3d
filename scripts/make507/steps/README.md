# 507 직접 만들기 — 그림으로 보는 조립 단계 (작업자 설명서)

계획서: `docs/make507-steps-prd.md`. 견본: 31번(`items/n031.py`, `steps/m031.py`, `public/mm507/make/steps/031/`).
번호 하나 = 설계 파일 `items/nNNN.py` + 단계 모델 `steps/mNNN.py` + 결과 폴더 `public/mm507/make/steps/NNN/`.

## 0. 지킬 것 (여러 명이 동시에 일함)

- **작업자가 고치는 파일은 자기 번호의 세 곳뿐**: `scripts/make507/items/nNNN.py`, `scripts/make507/steps/mNNN.py`, `public/mm507/make/steps/NNN/`
  (`build.py` 가 다시 그리는 `public/mm507/make/fig/NNN-*.svg`, 출력 부품 STL 도 자기 번호 것이면 됨).
- **공용 파일은 고치지 않는다**: `steps/ldraw.py`, `steps/build_steps.py`, `steps/render.html`, `steps/README.md`, `holes.py`, `draw.py`, `common.py`,
  `parts.py`, `build_data.py`, `index.html`, `data.json`. 부품이 표에 없다, 도우미가 모자란다, 검사가 틀린 것 같다 — **고치지 말고 보고**한다.
- `build_data.py`(data.json 만들기)는 작업자가 돌리지 않는다. 합치는 사람이 커밋을 모은 뒤 한 번 돌린다
  (git 에 올라간 items·steps 만 넣으므로 다른 사람의 작업 중 파일은 들어가지 않는다).
- 여러 번호를 동시에 돌려도 된다: `build_steps.py` 는 빈 포트를 저절로 고르고, 크롬 임시 프로필도 실행마다 따로 만들고, 끝나면 자기가 띄운 서버·크롬만 끈다.
- 파이썬은 `OPENBLAS_NUM_THREADS=1 PYTHONIOENCODING=utf-8` 를 붙여 돌린다. 줄 끝(CRLF/LF)은 파일에 있던 그대로 둔다.

## 1. 한 번호를 고치는 순서

① **설계 고치기 `items/nNNN.py`** — 틀 구멍 방향부터.
   - 눕힌 틀의 구멍은 모두 위아래가 아니다(아래 3장 표). 세로로 꽂는 축·핀은 **위아래 구멍**에, 옆으로 꽂는 핀은 **그 방향 옆 구멍**에만.
   - `import holes as H`, `FRAME = H.Frame('frame5x7')` 처럼 틀을 정하고, `check()` 에 한 줄을 넣는다:
     ```python
     def inserts():            # 틀 구멍에 꽂는 것 전부: (이름, 자리, 꽂는 방향)
         return [("발 핀", (0, 0), "z"), ("웜 기어 축", ("오른변", 3), "z"), ("T 빔 핀", (8, 0), "y")]
     def check():
         return [..., FRAME.check_row(inserts()), ...]
     ```
     자리는 `(x, y)`(눕힌 틀을 위에서 본 구멍 자리), `(x, y, z)`(구멍 축 위의 점 — 반쯤 나온 핀 가운데도 됨), `('왼변', 3)` 중 아무것.
   - 겹침 검사(입체끼리 겹친 부피)를 하는 번호는 틀 입체에 **실제 방향 구멍만** 뚫는다(`n031.frame_solid()` 처럼 `FRAME.dir_at` 으로).
   - `python scripts/make507/build.py NNN` → `python scripts/make507/check.py NNN` 이 「모두 통과」할 때까지.
② **단계 모델 `steps/mNNN.py`** 쓰기(2장). 자리는 nNNN.py 의 치수를 읽어 쓴다(숫자를 새로 적지 않는다).
③ `python scripts/make507/steps/build_steps.py NNN` — ldr·steps.json 을 만들고 그림을 찍는다(약 30초).
   멈추는 검사: Studio 자료에 없는 부품, 새 부품 없는 단계, **단계 부품 수 합 ≠ `GUIDE['lego']`**, 그림 수 ≠ 단계 수.
   알리기만 하는 검사: `[겹침?]` 줄(부품 테두리 상자 겹침 — 틀의 그 자리에 그 방향 구멍이 없으면 여기서 잡힌다). 하나도 없게 고친다.
④ **PNG 를 하나씩 직접 열어 본다**(`public/mm507/make/steps/NNN/step-01.png …`). 떠 있거나 박힌 부품, 가려진 새 부품, 방향이 틀린 부품,
   글과 다른 그림이 있으면 고치고 ③부터 다시. 자세히 보려면 `--serve` 로 띄워 브라우저에서 `?step=3`.

```
python scripts/make507/steps/build_steps.py 031              # ldr·steps.json 만들고 그림까지
python scripts/make507/steps/build_steps.py 031 --no-render  # 그림은 빼고(검사만 빨리)
python scripts/make507/steps/build_steps.py 031 --render-only# ldr·steps.json 은 두고 그림만 다시
python scripts/make507/steps/build_steps.py 031 --out D:/tmp/031   # 결과를 다른 폴더에(시험용)
python scripts/make507/steps/build_steps.py 031 --serve      # 그림 화면을 브라우저로(주소가 찍힘), Ctrl+C 로 끔
python scripts/make507/holes.py                              # 틀 구멍 표 ↔ Studio 자료 대조(공용, 확인만)
```

## 2. mNNN.py 쓰는 법

```python
import common as CM, ldraw as L
from ldraw import printed, mesh_of
import n031 as N                     # 번호 파일의 치수·틀(N.FRAME)을 그대로 읽는다

NO = 31
F = N.FRAME                          # holes.Frame — 구멍 이름·자리·방향
VIEW = dict(az=38, el=44)            # 카메라: 앞(−y 쪽)에서 오른쪽으로 az°, 위로 el°
PRINTS = {                           # 출력 부품(4장)
    'wheel': dict(dat='mm507-903-worm-wheel.dat', title='MM507 903 Worm Wheel (printed)', stl='903-worm-wheel.stl',
                  label='903 웜 기어', icon='lego/print-903-worm-wheel.svg', make=lambda: mesh_of(N.wheel_at(0))),
}
STEPS = [
    dict(text='5×7 틀(검정)을 바닥에 눕혀요. 네 모서리 구멍에 핀(검정)을 아래에서 꽂아 발로 써요.',
         add=[L.frame(F)] + [L.pin_at(F, e, n, '-z') for e, n in (('아랫변', 1), ('아랫변', 5), ('윗변', 1), ('윗변', 5))]),
    dict(text='…(그림은 틀 아래에서 올려다본 모습)', add=[...], view=dict(az=38, el=-32)),   # 이 단계만 시점 바꿈
]
AFTER = [N.GUIDE['steps'][-1]]       # 그림 없이 끝에 붙는 글(해 보기)
```

**좌표**: 번호 파일의 틀 좌표 mm — x 오른쪽, y 안쪽(뒤), z 위, 틀 윗면 z = 0, 왼쪽 아래 구멍 (0,0). 앞 = −y(아랫변 쪽).
LDraw 로는 `X = x/0.4, Y = −z/0.4, Z = y/0.4`(돌림이라 거울이 아님). 방향은 `'+x' '-x' '+y' '-y' '+z' '-z'` 글자로 준다.

### 자리 잡기 도우미 (`ldraw.py`) — 손으로 행렬을 만들지 않는다

| 함수 | 쓰는 법 |
|---|---|
| `L.frame(F)` | `holes.Frame` 으로 정한 틀을 놓음. 눕힘·세움·돌림 모두 F 가 정함 |
| `L.pin_at(F, '아랫변', 2, '-y')` | 그 구멍에 핀, 반이 −y 쪽으로 나옴. **구멍 방향이 다르면 멈춤**. `key='pin3'`·`'axle_pin'`, `depth=`(구멍 가운데→핀 가운데 mm), `facing=`(앞뒤 같은 핀의 행렬 방향) |
| `L.along(키, 가운데, 방향)` | 축 하나로 정해지는 부품(핀·축·부시·반 부시·기어·바퀴·회전판). 예: `L.along('bush', (32, 16, 4), '+z')` |
| `L.span(키, 끝a, 끝b)` | 핀·축을 두 끝점에 맞춤(제 X 작은 끝 → a). **길이가 다르면 멈춤**. 원점이 가운데가 아닌 반 핀·공 핀·휘는 축도 이것으로 |
| `L.beam(키, 끝 구멍, 끝 구멍, hole='y')` | 곧은 빔을 두 끝 구멍에 맞춤(구멍 축 = hole). **구멍 사이가 (칸−1)×8 이 아니면 멈춤** |
| `L.place(키, 원점, z_to=, y_to=)` | 돌림이 정해져야 하는 부품(T 빔·L 빔·꺾인 빔·이음·블록). 원점·제 축은 아래 「부품 제 좌표」 표 |
| `L.turn(제 축, 방향[, 제 축2, 방향2])` | 돌림 행렬만(직접 `L.lego(키, 자리, 행렬)` 을 쓸 때) |
| `L.lego(키, 자리, 행렬)` | 가장 밑의 함수. 자리 = 부품 원점(ORIGIN_FIX 가 있으면 기준점) |
| `L.part_bbox('번호.dat')`, `L.holes('번호.dat')`, `L.length_mm(키)` | 부품 제 크기·구멍(가운데, 축)·길이 확인 |

### 틀 (`holes.py` 의 `Frame`) — 구멍 이름과 방향

```python
F = H.Frame('frame5x7')                                  # 눕힘(기본): 구멍 (0,0) = (0,0,−4), 짧은 변이 x, 긴 변이 y, 윗면 z 0
G = H.Frame('frame7x11', i='+y', j='-x')                 # 눕혀서 90° 돌림(긴 변이 x)
S = H.Frame('frame5x7', at=(0, 0, 4), i='+x', j='+z')    # 세움(앞을 봄, 구멍 축 y). at = 구멍 (0,0) 가운데(두께 가운데)
F.hole('왼변', 3)  F.hole_dir('왼변', 3)  F.dir_at((x, y))  F.names(i, j)  F.check(inserts)  F.check_row(inserts)
```
변 이름: 눕힌 틀은 아랫변 = 앞(작은 y), 윗변 = 뒤, 왼변 = 작은 x, 오른변 = 큰 x. 번호는 1부터, 아랫변·윗변은 왼→오, 왼변·오른변은 앞→뒤.
세운 틀은 아랫변 = 아래(작은 z), 번호는 왼→오·아래→위. 모서리 구멍은 두 이름(예: 아랫변 1번 = 왼변 1번).

## 3. 틀 구멍 방향 (Studio 2.0 부품 자료로 확인, `holes.py` 에 박아 둠)

| 틀 | 위아래(두께 방향) 구멍 | 옆 구멍 |
|---|---|---|
| 5×7 틀 `frame5x7` (64179) | 긴 변(왼변·오른변) 1·3·5·7번(모서리 포함) | 긴 변 2·4·6번 = x 방향, 짧은 변(아랫변·윗변) 2·3·4번 = y 방향 |
| 7×11 틀 `frame7x11` (39794) | 네 변 홀수 번 | 네 변 짝수 번(긴 변은 x 방향, 짧은 변은 y 방향) |
| 11×15 틀 `frame11x15` (39790), 11×15 판 `panel11x15` (65817), 11×19 판 `plate_big` (39369) | 네 변 홀수 번 | 네 변 짝수 번 (판의 가운데 구멍은 표에 없음) |

- 옆 구멍은 틀 두께 가운데(윗면 4 mm 아래)를 지난다. 거기 핀으로 세운 빔은 두 칸 위 구멍이 윗면 12 mm 높이에 온다(031 의 T 빔).
- 빔·T 빔·L 빔·꺾인 빔은 구멍이 모두 빔 면에 수직이라 이 검사가 필요 없다.

## 4. 부품 제 좌표 (Studio 자료의 원점·축 — 자리를 틀리지 않게)

LDraw 제 좌표에서 −Y 가 위. 1 칸 = 20 LDU = 8 mm. 「제 X」 등은 부품 파일 안의 축이다.

| 부품(키) | .dat | 원점 | 제 축 |
|---|---|---|---|
| 곧은 빔 beam3·5·7·9·11·13·15 | 32523·32316·32524·64289·64290·41239·64871 | 가운데 구멍 | 길이 Z, 구멍 축 Y → `L.beam` |
| 2칸 빔 beam2 | 60483 | **십자 구멍** | 둥근 구멍이 제 +Z 8 mm, 구멍 축 Y → `L.beam('beam2', 십자, 둥근)` |
| T 빔 tbeam_dark·tbeam_yellow | 60484 | **기둥 끝 구멍** | 기둥 = 제 +Z(구멍 0·8·16 mm), 가로대 = Z 16 mm 에서 X −8·0·+8, 구멍 축 Y |
| L 빔 2×4 lbeam_yellow | 32140 | 꺾인 모서리 구멍 | 긴 팔 +Z(0~24 mm, 4구멍), 짧은 팔 +X(8 mm), 구멍 축 Y |
| L 빔 3×5 lbeam_white·lbeam_azure | 32526 | 꺾인 모서리 구멍 | 긴 팔 +Z(0~32), 짧은 팔 +X(0~16), 구멍 축 Y |
| 꺾인 빔 bent_dark(4-4)·bent_white(6-4)·bent_yellow(7-3) | 32348·6629·32271 | 한쪽 끝 구멍 | 곧은 팔 +Z 로 뻗다 53.13° 꺾여 +X 쪽, 구멍 축 Y (끝 구멍 자리는 `L.holes` 로) |
| 두 번 꺾인 빔 bent_black_big | 32009 | 한쪽 끝 구멍 | −Z 로 뻗고 45° 두 번 꺾여 +X 끝(32 mm), 구멍 축 Y |
| 삼각 빔 beam_tri | 99773 | 밑변 가운데 구멍 | 밑변 X −16~+16, 꼭짓점 +Z 16, 두께 Y ±2 (얇음), 구멍 축 Y |
| H 틀 gray_d17 | 14720 | 가운데 | 두 끝판 Z ±16 에 구멍 3(축 Y), 가운데 대에 X 방향 구멍 3 |
| 가는 연결 막대 link_thin | 32005 | 한 끝 고리 | 길이 +Z(두 끝 0·40 mm) |
| 틀 frame5x7·7x11·11x15, 판 panel11x15·plate_big | 64179·39794·39790·65817·39369 | 틀 가운데 | 짧은 변 X, 긴 변 Z, 두께 Y(±4 mm) → `L.frame(F)` |
| 구멍 판 2×8 plate2x8_holes | 3738 | 가운데 | 길이 X, 폭 Z, 구멍 축 Y |
| 핀 pin·pin_free·pin3·pin3_free | 2780·3673·6558·39888 | 가운데 | 제 X (앞뒤 같음) |
| 축 핀 axle_pin·axle_pin_free·axle_pin3·axle_pin_long | 43093·6562·11214·18651 | 가운데 | 제 X, **축 쪽 = +X**, 핀 쪽 = −X |
| 반 핀 pin_short / 공 핀 ball_pin | 4274 / 6628 | **가운데 아님**(X −8~+1.6 / −7.2~+8) | 제 X. 공 = −X 쪽 → `L.span` 으로 |
| 부시 달린 3칸 핀 pin3_bush·pin3_bush_red | 32054 | 가운데 | 제 X, 부시 칸 = −X 쪽 |
| 축 axle2~axle12·axle_long | 32062 … 3708·50450 | 가운데 | 제 X (앞뒤 같음) |
| 멈춤 축 axle4_stop·5_stop·8_stop | 87083·15462·55013 | 가운데 | 제 X, **멈춤 머리 = +X 끝** |
| 휘는 축 worm_long | 57539 | **한 끝**(X −8~+144 mm) | 제 X → `L.span` |
| 부시·반 부시 bush·half_bush | 3713·32123b | 가운데 | 제 Z |
| 기어 gear12·12_bevel·20·20_bevel·20_blue·28·36 | 32270·6589·18575·32198a·35185·46372·32498 | 가운데 | 제 Z. 빗면 기어(6589·32198a)는 원뿔 이가 +Z 쪽 |
| 20이 파랑 기어 gear20_blue | 35185 | Studio 원점은 테두리 → `ORIGIN_FIX` 로 **가운데로 고쳐 둠** | 제 Z |
| 둥근 이음 gear_round4, 홈 바퀴 disc6 | 98585·4185 | 가운데 | 제 Z |
| 작은 바퀴 tire_small(타이어+흰 테) | 61254+56903 | 가운데(둘 같은 원점) | 제 Z |
| 큰 바퀴 wheel_big | 49295 | 가운데 | 제 Z |
| 회전판 turntable_big·small(윗판+아랫판) | 18938+18939·99010+99009 | 가운데(둘 같은 원점) | **제 Y**(도는 축) |
| 톱니 막대 rack·rack_short | 64781·87761 | 가운데 | 길이 X, 구멍 축 Y |
| 고무줄 band_yellow·band_white | 85546·85543 | 가운데 | 제 Z |
| 이음류(꺾인 이음·직각 이음·와이어 클립·블록 등) | 표 `PART_FILE` | 부품마다 다름 | `L.part_bbox`·`L.holes` 로 먼저 보고 `L.place` |

**표에 없는 키**(Studio 자료에 없음 — 이 부품을 쓰는 단계는 그리지 말고 보고): `rack_curved`(43038), `joint_gray67`(44874),
`perp_dark19`(42135), `u_link`(대조표 확신 하), `band_red`(85544 는 다른 부품), `wheel_small`(39367 안의 기본 도형이 자료에 없어 그림 화면이 못 읽음).
디자인 번호 대신 같은 이름의 LDraw 번호를 쓴 것은 `ldraw.py` 의 `PART_FILE` 위 주석에 있다(예: 핀 61332→2780, 13칸 톱니 막대 53504→64781).

## 5. 단계 나누기

- **한 단계 = 한 동작, 새 부품 1~2종**(같은 부품 여러 개는 괜찮음 — 네 모서리 발 핀 4개처럼).
- 새 부품이 앞 부품에 **가려지면** 단계를 나누거나 그 단계만 시점을 바꾼다(`view=dict(az=…, el=…)`). 아래에서 꽂는 것은 `el` 을 음수로 하고
  글에 「(그림은 틀 아래에서 올려다본 모습)」처럼 적는다.
- 축에 여러 개를 꿰는 단계는 꿰는 차례대로 글에 적는다(「부시 → 반 부시 → 903 웜 → 부시」).
- 단계별 부품 수 합은 `GUIDE['lego']` 와 같아야 한다(빠뜨리거나 더 넣으면 멈춤).

## 6. 글 규칙

- 쉬운 한글, 한 단계에 한두 문장. 부품 이름은 준비물 이름과 똑같이(「5칸 축(연회색)」, 「반 부시(노랑)」).
- 구멍은 번호로: **「왼변 3번」**, 「아랫변 2번·4번」. 첫 단계에 번호 세는 법을 한 번 적는다(짧은 변은 왼쪽부터, 긴 변은 앞쪽부터).
- 옆 구멍은 **「앞뒤로 뚫린 옆 구멍」/「옆으로 뚫린 구멍」**이라고 밝힌다. 세로 구멍에 꽂는 곳은 필요하면 「(위아래로 뚫린 구멍)」.
- 움직이는 까닭이 보이게 마지막 단계에 「손잡이를 돌리면 …」을 적는다. 해 보기 글은 `AFTER` 로.

## 7. 출력 부품(STL)을 조립 자세로 넣기

- `PRINTS[이름] = dict(dat=, title=, stl=, label=, icon=, make=)`. `make()` 는 **틀 좌표 조립 자리에 이미 놓인** trimesh 를 돌려준다
  (`mesh_of(nNNN.의 조립 자리 함수(...))` — nNNN.py 의 겹침 검사에 쓰는 것과 같은 자리 함수를 쓰면 자리가 어긋나지 않는다).
  단계에서는 `printed('이름')` 만 넣는다(원점·돌림 없음).
- `dat`·`title` 은 ASCII(Studio 가 한글을 깨뜨릴 수 있음), `dat` 는 `mm507-NNN-이름.dat` 꼴로 번호를 넣어 다른 번호와 겹치지 않게.
- 모서리 선: 기본은 30° 넘게 꺾인 모서리. 층을 쌓은 모양은 `edge=` 로 윗면·아랫면 테두리만, 나사처럼 비튼 모양은 `edge=`(끝면만) + `lines=`(마루 선).
  삼각형이 수만 개면 보기용으로 거칠게 다시 만든다(031: 웜 1.3만, 웜 기어 1.2만). 그림에서 출력 부품은 주황(25)·평면 음영.

## 8. 흔한 실수

- 눕힌 틀의 **옆 구멍에 세로로 축·핀을 꽂음** → `FRAME.check_row`, `L.pin_at` 이 멈추고, build_steps 가 `[겹침?] … 이 방향 구멍이 없음` 을 알린다.
- 틀 두께를 잊음: 윗면 z 0, 밑면 z −8, 구멍 가운데 z −4. 아래에서 꽂은 핀의 발은 z −8 ~ −16.
- 대칭 아닌 부품의 머리 방향(멈춤 축 머리 +X, 축 핀의 축 쪽 +X, 공 핀의 공 −X, T 빔 기둥 +Z)을 거꾸로 놓음.
- 부시·기어를 행렬 없이 `L.lego` 로 놓음 → 제 Z 축 그대로(틀 y 방향)라 세운 축에서 옆으로 누움.
- 단계 글과 그림의 부품 수가 다름, 새 부품이 가려져 안 보임, 출력 부품을 STL 원래 자리(원점)에 둠.
- 다른 번호의 파일·공용 파일을 고침 → 고치지 말고 보고.

## 9. 그림은 어떻게 찍나 (공용 — 참고만)

- `build_steps.py` 가 작은 서버를 띄운다(빈 포트 자동): `/` = `public`, `/node_modules/` = 프로젝트, `/ldraw/` = Studio 2.0 부품 자료(읽기만,
  `parts/`·`p/` 에 없으면 `UnOfficial/` 에서 찾음), `/steps-tool/` = 이 폴더, `/mm507/make/steps/NNN/` = 결과 폴더(`--out`).
- 머리 없는 크롬(`--headless=new --use-angle=swiftshader`, 실행마다 새 임시 프로필)으로 `render.html?no=NNN&save=1` 을 연다.
  화면이 three.js `LDrawLoader` 로 ldr 을 읽어 단계마다 그리고 PNG 를 `/save` 로 보낸 뒤 `/done` 을 알린다. 스크립트는 자기 크롬(자식까지)과 서버를 끄고 프로필을 지운다.
- 그림 약속: 1200×900, 흰 바탕, 직교 카메라, 모든 단계가 모델 전체에 맞춘 같은 시점·배율. 새 부품은 제 색, 앞 단계는 옅게. 첫 단계는 모두 제 색.
- 같은 `NNN.ldr` 을 Studio 2.0 에서 `파일 → 가져오기 → LDraw 가져오기` 로 열면 `0 STEP` 이 단계로 들어온다.
