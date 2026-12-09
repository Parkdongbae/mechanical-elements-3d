# 507 직접 만들기 — 그림으로 보는 조립 단계 (작업자용)

계획서: `docs/make507-steps-prd.md`. 번호 하나 = 모델 파일 하나 `scripts/make507/steps/mNNN.py` (예: `m031.py`).

## 돌리는 법

```
python scripts/make507/steps/build_steps.py 031              # ldr·steps.json 만들고 그림까지 찍기(약 30초)
python scripts/make507/steps/build_steps.py 031 --no-render  # 그림은 빼고
python scripts/make507/steps/build_steps.py 031 --render-only# ldr·steps.json 은 두고 그림만 다시
python scripts/make507/steps/build_steps.py 031 --serve      # 그림 화면을 브라우저로 직접 보기(?step=3), Ctrl+C 로 끔
python scripts/make507/build_data.py                          # 페이지 카드에 단계 그림 넣기(꼭 마지막에)
```
파이썬은 `OPENBLAS_NUM_THREADS=1 PYTHONIOENCODING=utf-8` 를 붙여 돌린다.

결과: `public/mm507/make/steps/NNN/` 에 `NNN.ldr`(MPD, `0 STEP` 으로 단계, 출력 부품 .dat 을 안에 넣음), `steps.json`, `step-01.png …`.

## 어떻게 찍나

- `build_steps.py` 가 작은 서버를 띄운다: `/` = `public`, `/node_modules/` = 프로젝트, `/ldraw/` = Studio 2.0 부품 자료(읽기만), `/steps-tool/` = 이 폴더.
- 머리 없는 크롬(`--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader`, 임시 프로필)으로 `render.html?no=NNN&save=1` 을 연다.
  화면이 three.js `LDrawLoader` 로 ldr 을 읽어 단계마다 그리고 PNG 를 `/save` 로 보낸 뒤 `/done` 을 알린다. 스크립트는 크롬(자식 프로세스까지)과 서버를 끄고 임시 프로필을 지운다.
- 그림 약속: 1200×900, 흰 바탕, 직교 카메라, 모든 단계가 모델 전체에 맞춘 같은 시점·배율. 그 단계의 새 부품은 제 색, 앞 단계는 흰색 쪽으로 옅게(모서리 선도). 첫 단계는 모두 제 색.

## mNNN.py 쓰는 법

```python
import common as CM, ldraw as L
from ldraw import lego, printed, mesh_of
import n031 as N          # 번호 파일의 치수를 그대로 읽는다(그 파일은 고치지 않는다)

NO = 31
VIEW = dict(az=30, el=48)            # 카메라: 앞(−y 쪽)에서 오른쪽으로 az°, 위로 el°
PRINTS = {                            # 출력 부품: 틀 좌표 조립 자리에 놓인 메시를 돌려주는 make
    'wheel': dict(dat='mm507-903-worm-wheel.dat', title='MM507 903 Worm Wheel (printed)',   # ldr 안 이름(ASCII)
                  stl='903-worm-wheel.stl', label='903 웜 기어', icon='lego/print-903-worm-wheel.svg',
                  make=lambda: mesh_of(N.wheel_at(0))),        # edge=, edge_deg=, lines= 로 모서리 선 고르기
}
STEPS = [
    dict(text='쉬운 한글 한두 문장. 구멍은 "왼변 3번"처럼.',
         add=[lego('frame5x7', (16, 24, -4)), lego('pin', (0, 0, -8), L.rot('z', 90))]),
    dict(text='…', add=[printed('wheel')], view=dict(az=30, el=-40)),   # 이 단계만 시점 바꿈(글에 "뒤집어서 본 모습"이라고 적기)
]
AFTER = [N.GUIDE['steps'][-1]]        # 그림 없이 끝에 붙는 글(해 보기)
```

- **좌표**: 번호 파일의 틀 좌표 mm (x 오른쪽, y 안쪽, z 위, 틀 윗면 z=0, 왼쪽 아래 구멍 (0,0)). `lego(키, 가운데 자리, 돌림)`.
  LDraw 로는 `X = x/0.4, Y = −z/0.4, Z = y/0.4` (돌림이라 거울이 아님).
- **틀 구멍 방향**: 눕힌 틀의 구멍이 모두 세로(위아래로 뚫림)가 아니다. 5×7 틀(64179)은 긴 변 1·3·5·7번과 모서리만 세로, 긴 변 2·4·6번·짧은 변 2·3·4번은 옆 구멍. 7×11 틀(39794)·11×15 틀(39790)은 네 변 모두 홀수 번이 세로, 짝수 번이 옆 구멍. 축·핀을 세로로 꽂는 자리는 세로 구멍인지 먼저 본다(`L.holes('64179.dat')`). 옆 구멍은 틀 두께 가운데(윗면 4 mm 아래)라 거기 핀으로 세운 빔의 두 칸 위 구멍이 윗면 12 mm 높이에 온다(031 의 T 빔).
- **부품 제 자세(LDraw)**: 틀 64179/39794/39790 은 눕힌 그대로(두께 Y ±10 = 8 mm, 짧은 쪽이 X). 핀·축은 X 축 방향 → 세우려면 `L.rot('z', 90)`.
  부시·반 부시·기어는 Z 축 방향 → 세우려면 `L.rot('x', 90)`, 틀 x 방향으로 눕히려면 `L.rot('y', 90)`.
  모르는 부품은 `L.part_bbox('번호.dat')` 로 제 크기·방향을 먼저 본다.
- **부품 번호**: `ldraw.py` 의 `PART_FILE`(키 → .dat). 새 키는 `docs/make507-lego-parts.md` 의 디자인 번호로 Studio `ldraw/parts` 에서 찾아 넣는다(디자인 번호와 LDraw 번호가 다른 것: 핀 61332→2780, 부시 42798→3713, 반 부시 42136→32123b). 없는 부품은 만들지 말고 보고.
- **색**: 키의 색 이름 → `COLOR_CODE`(검정 0, 파랑 1, 빨강 4, 노랑 14, 하양 15, 황갈색 19, 자홍 26, 연회색 71, 진회색 72, 하늘색 322). 출력 부품 주황 25.
- **한 단계 = 한 동작**, 새 부품 1~4종. 새 부품이 앞 부품에 가려 안 보이면 단계를 나눈다(031 의 아래 부시처럼).

## build_steps.py 가 하는 검사

- 모든 부품 파일이 Studio 자료에 있음, 단계마다 새 부품 1개 이상, **단계별 부품 수 합 = `GUIDE['lego']`** (다르면 멈춤), 그림 수 = 단계 수.
- 겹침 어림(멈추지 않고 `[겹침?]` 로 알리고 steps.json `warn` 에 남김):
  상자 부품끼리 테두리 상자가 겹치면 알림. 같은 축에 꿴 것과 **부품의 실제 구멍**(Studio 자료의 peghole·connhole 등)에 꽂힌 것은 뺀다 —
  그래서 틀에 그 방향 구멍이 없는 자리에 축을 꽂으면 잡아낸다. 부시·반 부시·기어 ↔ 출력 부품은 입체로 겹친 부피를 잰다.
- 그다음 **PNG 를 직접 열어 보고** 떠 있거나 박힌 부품, 가려진 새 부품, 방향이 틀린 부품을 고친다.

## 출력 부품 .dat

- STL(또는 번호 파일의 manifold 입체)을 조립 자리로 옮긴 메시 → 삼각형 그대로(`3 16 …`), 30° 넘게 꺾인 모서리는 `2 24 …` 선.
- 층을 쌓아 만든 모양(웜 기어)은 층 계단마다 선이 생기므로 `edge=` 로 윗면·아랫면 테두리만. 비틀어 밀어 올린 나사(웜)는 마루 삼각형끼리도 꺾여 까만 띠가 되므로
  끝면 테두리만 쓰고 마루 나선은 `lines=` 로 따로 긋는다. 삼각형이 많으면 보기용으로 거칠게 다시 만든다(031: 웜 1.3만, 웜 기어 1.2만).
- 그림 화면에서 출력 부품은 평면 음영(층 계단에서 얼룩이 지지 않게).

## 속도(요청 수)

LDrawLoader 는 부품의 하위 파일을 하나씩 HTTP 로 찾아(없으면 `parts/`→`p/`→`models/` 차례로 다시) 요청이 수백 개다. 지금은 번호 하나에 약 10초.
번호가 많아져 느리면 「묶은(packed) ldr」을 만들어 둔다: 모든 하위 파일을 `0 FILE` 로 한 파일 안에 넣어 두면(three.js 예제의 `packLDrawModel.mjs` 방식) 요청이 한 번으로 준다.

## Studio 2.0 에서 열기

`파일 → 가져오기 → LDraw 가져오기`(File → Import → Import LDraw)로 `NNN.ldr` 을 연다. `0 STEP` 이 단계로 들어온다.
출력 부품은 ldr 안에 넣은 비공식 부품(.dat)이라 Studio 가 그 모양을 그대로 쓰는지는 열어 봐야 안다(견본 보고 참고).
