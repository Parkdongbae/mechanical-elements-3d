# 009 원뿔 풀리 변속(구멍판 방식) — 마주 보는 원뿔 풀리 둘에 고무줄 벨트를 걸고, 벨트를 앞뒤로 옮기면 속도비가 바뀐다.
# 3D 모델(src/mm507/models/m009.ts)과 설계표(docs/mm507-sheets/009.md)를 구멍판에 맞게 옮겼다.
#  · 3D 모델은 축이 가로(x)인 옆모습이고, 구멍판에서는 축이 판 밖(z, 꼬치 방향)으로 나온다. 위 축 = 구동 K12, 아래 축 = 종동 K8.
#  · 두 원뿔은 반지름의 합이 어디서나 같다(Ru + Rl = 일정). 그래서 벨트가 어디에 걸려도 길이가 거의 같다.
#  · 원뿔 겉에는 고무줄이 앉는 얕은 홈(자리) 5개가 있다(같은 높이에서 구동·종동 반지름이 서로 반대). 손가락으로 옆으로 밀어 옮긴다.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8). 앞뒤 거리는 뒤판 앞면 = 0 에서 앞으로 잰 값 z (뒤판은 z −6 ~ 0).
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 9
NAME = "원뿔 풀리 변속"
MODEL = "m009"

# ═════════════════ 치수 ═════════════════
H_T, H_B = "K12", "K8"                  # 구동(위) 축, 종동(아래) 축
TX, TY = K.hole(H_T)                    # (0, 130)
BX, BY = K.hole(H_B)                    # (0, 90)
D_AX = TY - BY                          # 축 사이 40 mm

# 원뿔(축 방향 로컬 z: 뒤 0 → 앞 CL). 구동은 앞이 굵고, 종동은 뒤가 굵다(반대로 마주 봄)
R_S, R_L = 7.0, 17.0                    # 가는 쪽·굵은 쪽 겉 반지름. R_S + R_L = 24 = 두 반지름의 합(일정)
CL = 32.0                               # 원뿔 길이
SLOPE = (R_L - R_S) / CL                # 0.3125 (약 17°)
R_SUM = R_S + R_L
N_SEAT = 5                              # 고무줄 자리(홈) 수
LIP = 2.0                               # 양 끝 테두리(턱) 폭
GW = 4.0                                # 홈 폭(고무줄 폭 3 + 여유 1)
PITCH = 6.0                             # 홈 간격(홈 4 + 사이 턱 2)
DEPTH = 2.0                             # 홈 깊이(겉에서 홈 바닥까지, 반지름 방향)
BAND_W, BAND_T = 3.0, 1.0               # 고무줄 폭·두께(작은 고무줄)
BORE_R = K.TURN_D / 2                   # 꼬치 구멍 반지름(돌아요)

# 손잡이(구동 원뿔 앞면, 굵은 쪽 위에 한 몸)
ARM_T, ARM_W = 4.0, 10.0                # 손잡이 팔(크랭크) 두께·폭. 원뿔 앞면에 한 몸
BOSS_Y, BOSS_R, BOSS_H = 21.0, 5.0, 10.0   # 팔 끝 기둥: 축에서 21 mm(18 이상), Ø10, 원뿔 앞면에서 높이 10
HOLE_DEEP = BOSS_H                      # 꼬치 구멍은 팔 뒷면까지 뚫려 있고(관통), 꼬치 뒤끝을 팔 뒷면과 같게 꽂는다
HANDLE_LEN = 25                         # 손잡이 꼬치 길이(15 mm 나와요)

# 앞뒤 쌓기(z, 뒤판 앞면 = 0)
Z_RB = 0.0                              # 뒤 고리(2 mm): 0 ~ 2
RING_T = 2.0
ZC0 = Z_RB + RING_T                     # 원뿔 뒷면 2
ZC1 = ZC0 + CL                          # 원뿔 앞면 34
Z_RF = ZC1 + 0.5                        # 종동 앞 고리 34.5 ~ 36.5
Z_RF_T = ZC1 + ARM_T + 0.5              # 구동 앞 고리(팔 앞) 38.5 ~ 40.5
SK_LEN = 45                             # 종동 축 꼬치 길이(뒤판 뒷면 −6 부터)
SK_LEN_T = 50                           # 구동 축 꼬치 길이(팔 앞 고리까지)
SK_Z0 = -K.BOARD_T
SK_Z1 = SK_Z0 + SK_LEN                  # 종동 앞 끝 39
SK_Z1_T = SK_Z0 + SK_LEN_T              # 구동 앞 끝 44
BAND_L0_RANGE = (100.0, 120.0)          # 고무줄 고리 한 바퀴 길이의 보통 범위(납작하게 폈을 때 50~60 mm 의 두 배)
BAND_L0 = 110.0                         # 기준값

DEG = math.pi / 180


# ═════════════════ 도우미 ═════════════════
def surf(which, zl):
    """원뿔 겉 반지름. which 'T' 구동(앞이 굵음), 'B' 종동(뒤가 굵음)"""
    return R_S + SLOPE * zl if which == "T" else R_L - SLOPE * zl


def seat_z(i):
    """i 번째 홈의 (뒤, 앞) 로컬 z"""
    za = LIP + PITCH * i
    return za, za + GW


def seat_c(i):
    a, b = seat_z(i)
    return (a + b) / 2


def belt_r(which, i):
    """고무줄 가운데 반지름 = 홈 바닥 + 두께/2 (홈 바닥은 홈 가운데 높이에서 잼)"""
    return surf(which, seat_c(i)) - DEPTH + BAND_T / 2


def belt_len(i, D=D_AX):
    """열린 벨트 길이(구동 r1, 종동 r2) — 두 반지름이 다르면 접선이 기운다"""
    r1, r2 = belt_r("T", i), belt_r("B", i)
    s = (r1 - r2) / D
    th = math.asin(s)
    straight = 2 * math.sqrt(D * D - (r1 - r2) ** 2)
    return straight + r1 * (math.pi + 2 * th) + r2 * (math.pi - 2 * th)


def wrap_small(i, D=D_AX):
    """작은 쪽 원뿔에 감긴 각(rad)"""
    r1, r2 = belt_r("T", i), belt_r("B", i)
    return math.pi - 2 * math.asin(abs(r1 - r2) / D)


def ratio(i):
    return belt_r("T", i) / belt_r("B", i)       # 종동 회전수 / 구동 회전수


def rev(pts, seg=128):
    """(반지름, z) 윤곽 → z 축 둘레 회전체"""
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def profile(which, r_in=0.0):
    """원뿔 윤곽(반지름, z). 홈을 판 모양. r_in 은 안쪽 끝 반지름(0 = 가운데 축까지)"""
    s = lambda z: surf(which, z)
    pts = [(r_in, 0.0), (s(0.0), 0.0)]
    for i in range(N_SEAT):
        za, zb = seat_z(i)
        pts += [(s(za), za), (s(za) - DEPTH, za), (s(zb) - DEPTH, zb), (s(zb), zb)]
    pts += [(s(CL), CL), (r_in, CL)]
    return pts


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def vol(m):
    return float(m.volume())


# ═════════════════ 원뿔(출력 부품) ═════════════════
def cone_driven_print():
    """종동 원뿔: 굵은 쪽(뒤)이 바닥(z = 0), 앞으로 가늘어짐. 받침 없음"""
    m = rev(profile("B"))
    return m - K.prism(K.turn_hole(), -1, CL + 1)


def cone_driver_print():
    """구동 원뿔: 가는 쪽(뒤)이 바닥(z = 0), 앞으로 굵어지고 앞면에 손잡이 기둥이 한 몸"""
    m = rev(profile("T"))
    arm = K.prism(LineString([(0, 0), (0, BOSS_Y)]).buffer(ARM_W / 2, 64), CL - 0.01, CL + ARM_T)
    post = K.prism(Point(0, BOSS_Y).buffer(BOSS_R, 64), CL - 0.01, CL + BOSS_H)
    m = m + arm + post
    m = m - K.prism(K.turn_hole(), -1, CL + ARM_T + 1) - K.prism(K.fit_hole(0, BOSS_Y), CL - 1, CL + BOSS_H + 1)
    return m


def driver_asm(deg=0.0):
    return cone_driver_print().rotate((0, 0, deg)).translate((TX, TY, ZC0))


def driven_asm():
    return cone_driven_print().translate((BX, BY, ZC0))


def handle_asm(deg=0.0):
    """손잡이 꼬치(구동 원뿔 앞면 기둥에 꽂음)"""
    z0 = ZC1                                   # 꼬치 뒤끝 = 팔 뒷면
    c = mf.Manifold.cylinder(HANDLE_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((0, BOSS_Y, z0))
    return c.rotate((0, 0, deg)).translate((TX, TY, 0))


def skewer_solid(x, y, L=SK_LEN):
    return mf.Manifold.cylinder(L, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((x, y, SK_Z0))


def ring_solid(x, y, d0, t):
    """멈춤 고리: 뒤판 앞면에서 d0 떨어진 자리에 두께 t"""
    return (mf.Manifold.cylinder(t, K.RING_OD / 2, K.RING_OD / 2, 48)
            - mf.Manifold.cylinder(t + 2.0, K.RING_D / 2, K.RING_D / 2, 48).translate((0.0, 0.0, -1.0))).translate((x, y, d0))


def band_2d(i):
    """고무줄(앞모습): 두 원뿔 둘레를 감은 열린 벨트(고리 모양)"""
    r1, r2 = belt_r("T", i), belt_r("B", i)
    c1, c2 = Point(TX, TY).buffer(r1 + BAND_T / 2, 96), Point(BX, BY).buffer(r2 + BAND_T / 2, 96)
    i1, i2 = Point(TX, TY).buffer(r1 - BAND_T / 2, 96), Point(BX, BY).buffer(r2 - BAND_T / 2, 96)
    return unary_union([c1, c2]).convex_hull.difference(unary_union([i1, i2]).convex_hull)


def band_solid(i):
    a, b = seat_z(i)
    z0 = ZC0 + (a + b) / 2 - BAND_W / 2
    return K.prism(band_2d(i), z0, z0 + BAND_W)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="009-cone-driver.stl", label="구동 원뿔(위, 손잡이 팔 한 몸)", count=1, make=cone_driver_print,
         pose="가는 쪽(손잡이 팔 반대쪽)을 바닥에 놓고 서서 뽑아요. 손잡이 팔 끝이 원뿔 밖으로 9 mm 나와 있으니 서포트를 켜서 뽑아요(원뿔 몸은 받침 없음). 바닥이 작으니 테두리(브림)도 켜요"),
    dict(file="009-cone-driven.stl", label="종동 원뿔(아래)", count=1, make=cone_driven_print,
         pose="굵은 쪽을 바닥에 놓고 서서 뽑아요. 받침 필요 없음(경사 17°)"),
]
SKEWERS = [
    dict(len=SK_LEN_T, count=1, use="구동 원뿔 축(손잡이 팔 앞 고리까지). 뒤판 뒷면과 같게 끼워요", at=[H_T]),
    dict(len=SK_LEN, count=1, use="종동 원뿔 축. 뒤판 뒷면과 같게 끼워요", at=[H_B]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(팔 끝 구멍에 뒤끝이 팔 뒷면과 같게 꽂음)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = [("고무줄(작은 것. 납작하게 폈을 때 길이 50~60 mm, 폭 3 mm 안팎)", "1개(여분 1개)")]

GUIDE = dict(
    principle="위아래에 원뿔 두 개가 서로 반대로 놓여 있어요. 고무줄 벨트가 걸린 곳은 위 원뿔 반지름이 작으면 아래 원뿔 반지름이 커요. "
              "구동 원뿔(위)을 한 바퀴 돌릴 때 종동 원뿔(아래)은 (구동 반지름 ÷ 종동 반지름) 바퀴 돌아요. "
              "벨트를 앞이나 뒤로 옮기면 두 반지름이 바뀌어서, 기어 없이 속도비가 바뀌어요. 두 반지름의 합은 늘 같아서 벨트 길이는 거의 그대로예요.",
    steps=[
        f"꼬치를 {SK_LEN_T} mm 1개, {SK_LEN} mm 1개, {HANDLE_LEN} mm 1개 잘라요. 자른 끝은 사포로 다듬어요.",
        f"{H_T}(위) 구멍에 {SK_LEN_T} mm 꼬치를, {H_B}(아래) 구멍에 {SK_LEN} mm 꼬치를 뒤판 뒤에서 꼭 끼워 끝이 뒤판 뒷면과 같게 해요. 각 꼬치 앞쪽에서 2 mm 고리를 뒤판 앞면까지 붙여 밀어 넣어요.",
        f"종동 원뿔을 {H_B} 꼬치에 끼워요. 굵은 쪽이 뒤판 쪽이에요. 구동 원뿔을 {H_T} 꼬치에 끼워요. 굵은 쪽(손잡이 팔)이 앞이에요.",
        "두 꼬치 끝에 2 mm 고리를 1개씩 밀어 넣어요. 종동은 원뿔 앞에, 구동은 손잡이 팔 앞에 0.5 mm 띄워 잘 돌게 해요.",
        "고무줄을 두 원뿔 가운데 홈(3번째 홈)에 걸어요. 앞에서 끼워 뒤로 밀면 돼요. 두 원뿔이 같은 높이의 홈에 걸리게 해요.",
        f"손잡이 꼬치({HANDLE_LEN} mm)를 팔 끝 구멍에 뒤에서 앞으로 꽂되, 꼬치 뒤끝이 팔 뒷면과 같게 해요. 종동 원뿔 앞면 가장자리에 매직으로 점을 찍어요.",
        "손잡이를 돌려 보세요(가운데 홈은 두 원뿔 속도가 같아요). 고무줄을 손가락으로 옆으로 밀어 다른 홈으로 옮기고 다시 돌려요. "
        "손잡이를 10바퀴 돌리는 동안 종동 원뿔의 점이 몇 번 도는지 세어 봐요.",
    ],
    ask=[
        "고무줄을 앞(구동이 굵은 쪽)으로 옮기면 아래 원뿔은 더 빨리 돌까요, 느리게 돌까요? 왜 그럴까요?",
        "고무줄이 어느 홈에 있어도 팽팽한 정도가 거의 같은 까닭은 뭘까요? (위 반지름과 아래 반지름을 더해 보세요)",
    ],
    simplify=[
        "3D 모델은 축이 가로(옆모습)예요. 구멍판에서는 축이 판 밖으로 나오게 세워서, 앞에서 보면 두 원이 위아래로 보여요. 원뿔은 앞뒤로 길어요.",
        f"축 사이를 75 mm(3D 모델)에서 {D_AX} mm 로 줄여 K12(위)와 K8(아래)에 맞췄어요(구멍 격자라서 옮긴 거리 {75 - D_AX} mm).",
        f"원뿔 크기는 모델(Ø50→Ø22, 길이 45)보다 작게 해서 반지름 {R_S:g}~{R_L:g} mm, 길이 {CL:g} mm 로 했어요(모델은 반지름 25~11 mm). 굵기 비(약 2.4배)는 같아요.",
        f"매끈한 원뿔에서는 고무줄이 옆으로 흘러내리고 헛돌아서, 원뿔 겉에 홈(깊이 {DEPTH:g} mm) 5개를 팠어요. 그래서 모델처럼 아무 곳이나 연속으로 옮길 수는 없고, 홈 5곳으로 옮겨요(속도비 {ratio(0):.2f}~{ratio(N_SEAT - 1):.2f}).",
        "3D 모델의 평벨트 대신 작은 고무줄이에요. 벨트를 옮기는 장치(포크)는 없고 손가락으로 옆으로 밀어요. 벨트가 이동하는 모델의 자동 왕복(10초 주기)은 없어요.",
        "구동 원뿔(앞이 굵음)에는 손으로 돌릴 손잡이(앞 팔 + 꼬치, 축에서 21 mm)를 한 몸으로 달았어요(3D 모델에는 손잡이가 없어요). 축 받침·뒤판 받침대는 뒤판이 대신해요.",
    ],
    note="구동 원뿔은 가는 쪽을 바닥에, 종동 원뿔은 굵은 쪽을 바닥에 놓고 서서 뽑아요. 종동은 받침이 필요 없고, 구동은 손잡이 팔 끝(원뿔 밖으로 나온 부분)에만 서포트를 켜요. 구동 원뿔은 바닥이 작아 브림도 켜요. "
         "채움은 20% 이상, 벽은 3겹 이상으로 해요. 홈과 턱은 출력 선이 곱게 나오게 층 높이 0.2 mm 이하를 권해요. "
         "고무줄이 헛돌면 고무줄이 더 짧은 것(더 팽팽한 것)으로 바꾸거나 홈의 먼지를 닦아요. 꼬치 구멍이 꽉 끼거나 헐거우면 시험 조각으로 고른 값을 써요.",
)


# ═════════════════ 그림 ═════════════════
def cone_front(which, ax, ay, rr=None):
    """원뿔 앞모습(가장 굵은 곳 둘레 원)"""
    return Point(ax, ay).buffer(R_L if which == "T" else R_L, 96)


def arm_2d():
    """손잡이 팔 앞모습(구동 축이 원점)"""
    return LineString([(0, 0), (0, BOSS_Y)]).buffer(ARM_W / 2, 48)


def boss_front(deg=0.0):
    return affinity.translate(affinity.rotate(arm_2d(), deg, origin=(0, 0)), TX, TY)


def side_poly(which, y0, z_off=ZC0, mirror=True):
    """원뿔 옆모습(가로 z, 세로 y). 가운데선 y0 둘레 위아래"""
    up = [(z_off + z, y0 + r) for r, z in profile(which)[1:-1]]
    dn = [(z_off + z, y0 - r) for r, z in reversed(profile(which)[1:-1])]
    return Polygon(up + dn)


def draw_assembly():
    f = K.Fig(1020, 900)
    f.text(20, 26, "009 원뿔 풀리 변속 — 뒤판 앞에서 본 모습(고무줄은 가운데 홈)", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 = 고무줄, 파란 이름 = 꼬치를 꽂는 구멍. 위 원뿔이 구동(손잡이), 아래 원뿔이 종동", "s", "start", px=True)
    f.at(300, 960, 5.0)
    xa, ya, xb, yb = f.board(cols=("F", "P"), rows=(6, 15))
    # 종동(아래) 먼저, 위에 고무줄, 구동(위)
    f.printed(Point(BX, BY).buffer(R_L, 96))
    f.path(Point(BX, BY).buffer(R_S, 64), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(Point(TX, TY).buffer(R_L, 96))
    f.path(Point(TX, TY).buffer(R_S, 64), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(band_2d(2), "#8b5a2b", "#5a3a18", 0.8, 0.95)
    f.printed(boss_front(), 1.0, "hp2", 1.0)
    # 앞 고리(Ø10) + 꼬치 끝
    for (x, y, nm) in ((TX, TY, H_T), (BX, BY, H_B)):
        f.path(Point(x, y).buffer(K.RING_OD / 2, 48), "#ffffff", "#c2410c", 1.0, 0.95)
        f.skewer_end(x, y, nm, dy=-8.2)
    # 손잡이 기둥 + 꼬치 손잡이 끝
    f.path(Point(TX, TY + BOSS_Y).buffer(K.SKEWER_D / 2, 24), "#c8a165", "#6b4f2a", 1.0)
    f.arc_arrow(TX, TY, R_L + 14, 55, -35)
    f.text(TX + R_L + 14, TY + 24, "시계 방향으로 돌려요", "s", "start")
    f.arc_arrow(BX, BY, R_L + 4.5, 20, 140)
    # 이름표
    f.label(TX - 12.5, TY + 12.5, -56, 160, "구동 원뿔(위)", anchor="start")
    f.label(BX - 12.5, BY - 12.5, -56, 70, "종동 원뿔(아래)", anchor="start")
    f.label(TX + BOSS_R * 0.6, TY + BOSS_Y + BOSS_R * 0.4, 14, 160, "손잡이 팔 + 꼬치", anchor="start")
    f.label(BX + 11.5, BY + 7, 28, 107, "고무줄", anchor="start")
    f.line(TX + 26, TY, TX + 26, BY, "dim", True, True)
    f.text(TX + 28, (TY + BY) / 2 + 2, f"{D_AX:g} mm", "s", "start")
    # 범례(오른쪽)
    x0 = 640
    y = 90
    for ln in ["꼬치 자르기", f"{SK_LEN_T} mm × 1 ({H_T}), {SK_LEN} mm × 1 ({H_B})", f"{HANDLE_LEN} mm × 1 (손잡이)",
               "", "고리", f"2 mm × {RINGS[2]} (축마다 뒤 1개, 앞 1개)",
               "", "고무줄", "작은 것 1개(폈을 때 50~60 mm, 폭 3 mm)",
               "", "손잡이를 시계 방향으로 돌리면", "위 원뿔이 돌고, 고무줄이 아래 원뿔을 돌려요.",
               "고무줄을 앞뒤 홈으로 옮기면", "아래 원뿔이 도는 빠르기가 바뀌어요."]:
        f.text(x0, y, ln, "s", "start", px=True)
        y += 18
    # 옆에서 본 원뿔(가로 = 앞뒤 z, 세로 = 위아래)
    f.text(640, 372, "옆에서 본 모습 (왼쪽이 뒤판, 고무줄은 가운데 홈)", "t", "start", px=True)
    f.at(680, 934, 3.4)                          # z = −6 → x 660, y = 160 → y 390
    f.path(box(-6, 56, 0, 160), "#e8d3b0", "#9a7b4f", 1.2)
    for yy, z1, zrf in ((TY, SK_Z1_T, Z_RF_T), (BY, SK_Z1, Z_RF)):
        f.path(box(SK_Z0, yy - 2.5, z1, yy + 2.5), "#d9b47a", "#6b4f2a", 0.9)
        f.printed(box(Z_RB, yy - 5, Z_RB + RING_T, yy + 5), 1.0, sw=0.9)
        f.printed(box(zrf, yy - 5, zrf + RING_T, yy + 5), 1.0, sw=0.9)
    f.printed(side_poly("T", TY), 1.0, sw=1.0)
    f.printed(side_poly("B", BY), 1.0, sw=1.0)
    f.printed(box(ZC1, TY - ARM_W / 2, ZC1 + ARM_T, TY + BOSS_Y + BOSS_R), 1.0, "hp2", 0.9)
    f.printed(box(ZC1, TY + BOSS_Y - BOSS_R, ZC1 + BOSS_H, TY + BOSS_Y + BOSS_R), 1.0, "hp2", 0.9)
    f.path(box(ZC1, TY + BOSS_Y - K.SKEWER_D / 2, ZC1 + HANDLE_LEN, TY + BOSS_Y + K.SKEWER_D / 2),
           "#d9b47a", "#6b4f2a", 0.9)
    a, b = seat_z(2)
    for which, yy in (("T", TY), ("B", BY)):
        r_in, r_out = belt_r(which, 2) - BAND_T / 2, belt_r(which, 2) + BAND_T / 2
        for sg in (-1, 1):
            y_a, y_b = sorted((yy + sg * r_in, yy + sg * r_out))
            f.path(box(ZC0 + (a + b) / 2 - BAND_W / 2, y_a, ZC0 + (a + b) / 2 + BAND_W / 2, y_b), "#8b5a2b", "#5a3a18", 0.6)
    f.text(-3, 58, "뒤판", "s")
    f.text(ZC0 + CL / 2 + 6, TY - R_L - 4, "구동 원뿔(앞이 굵어요)", "s")
    f.text(ZC0 + CL / 2, BY - R_L - 5, "종동 원뿔(뒤가 굵어요)", "s")
    f.text(Z_RF_T + 3, TY - 9.5, "고리 2", "s", "start")
    f.text(ZC1 + 16, TY + BOSS_Y + BOSS_R + 3.5, "손잡이 팔·꼬치", "s")
    f.dimension(ZC0, BY - R_L - 8, ZC1, BY - R_L - 8, f"길이 {CL:g}", off=(0, 12))
    return f.save("009-assembly.svg", "009 원뿔 풀리 변속 조립")


def draw_parts():
    f = K.Fig(1020, 900)
    f.text(20, 26, "009 원뿔 풀리 변속 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 원뿔 단면(서서 뽑는 자세: 가로 = 반지름, 세로 = z, 바닥 = 뒤) ──
    sc = 5.5
    for ox, which, name in ((140, "T", "구동 원뿔 단면(바닥 = 가는 쪽)"), (400, "B", "종동 원뿔 단면(바닥 = 굵은 쪽)")):
        f.at(ox, 420, sc)
        title(ox, 90, name)
        pts = profile(which)
        full = Polygon([(r, z) for r, z in pts[1:-1]] + [(-r, z) for r, z in reversed(pts[1:-1])])
        full = full.difference(box(-BORE_R, -1, BORE_R, CL + 1))
        if which == "T":
            arm = box(-ARM_W / 2, CL - 0.5, BOSS_Y + BOSS_R, CL + ARM_T)
            post = box(BOSS_Y - BOSS_R, CL - 0.5, BOSS_Y + BOSS_R, CL + BOSS_H)
            full = unary_union([full, arm, post]).difference(box(-BORE_R, CL - 1, BORE_R, CL + ARM_T + 1)).difference(
                box(BOSS_Y - K.FIT_D / 2, CL - 1, BOSS_Y + K.FIT_D / 2, CL + BOSS_H + 1))
        f.printed(full, 1.0, "hp", 1.0)
        f.dimension(-R_L - 3, 0, -R_L - 3, CL, f"{CL:g}", off=(-12, 0))
        f.dimension(-surf(which, 0), -3.5, surf(which, 0), -3.5, f"Ø{2 * surf(which, 0):g}", off=(0, 12))
        zt = CL + 3.5 + (BOSS_H if which == "T" else 0)
        f.dimension(-surf(which, CL), zt, surf(which, CL), zt, f"Ø{2 * surf(which, CL):g}", off=(0, -6))
        f.text(0, -9.0, "꼬치 구멍 Ø%g" % K.TURN_D, "s")
        if which == "T":
            f.dimension(BOSS_Y + BOSS_R + 2, CL, BOSS_Y + BOSS_R + 2, CL + BOSS_H, f"{BOSS_H:g}", off=(12, 0))
            f.text(0, -13.0, f"손잡이 팔 {ARM_T:g} mm(끝 구멍은 팔을 뚫고 지나가요)", "s")
    # 홈 확대(구동 단면 일부)
    za, zb = seat_z(1)
    sx = lambda z: surf("T", z)
    s2 = 18.0
    r_a = sx(za) - 6.0
    f.at(640 - r_a * s2, 380 + (za - 3.0) * s2, s2)
    title(780, 90, "홈 확대(고무줄 자리)")
    seg = Polygon(profile("T", BORE_R)).intersection(box(r_a, za - 3.0, sx(zb + 3) + 0.5, zb + 3.0))
    f.printed(seg, 1.0, "hp", 1.0)
    mid = (za + zb) / 2
    rb_ = sx(mid) - DEPTH
    f.path(box(rb_, mid - BAND_W / 2, rb_ + BAND_T, mid + BAND_W / 2), "#8b5a2b", "#5a3a18", 0.8)
    f.text(rb_ - 0.4, mid, "고무줄", "s", "end")
    f.dimension(sx(za + 0.4) - DEPTH, za + 0.4, sx(za + 0.4), za + 0.4, f"깊이 {DEPTH:g}", off=(10, 12))
    f.dimension(sx(zb) - DEPTH + 2.4, za, sx(zb) - DEPTH + 2.4, zb, f"{GW:g}", off=(10, 0))
    f.dimension(sx(zb) + 0.7, zb, sx(zb) + 0.7, zb + PITCH - GW, f"턱 {PITCH - GW:g}", off=(24, 0))
    # ── 구동 원뿔 앞모습(손잡이 기둥) ──
    f.at(150, 760, 4.0)
    f.printed(Point(0, 0).buffer(R_L, 96), 1.0, "hp", 1.0)
    f.path(Point(0, 0).buffer(R_S, 64), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.printed(arm_2d(), 1.0, "hp2", 1.0)
    f.path(Point(0, BOSS_Y).buffer(K.FIT_D / 2, 32), "#ffffff", "#9a3412", 1.0)
    f.path(Point(0, 0).buffer(BORE_R, 32), "#ffffff", "#9a3412", 1.0)
    f.text(0, -R_L - 6, "구동 원뿔 앞모습(손잡이 팔)", "s")
    f.dimension(-4, 0, -4, BOSS_Y, f"{BOSS_Y:g}", off=(-12, 4))
    f.label(BOSS_R * 0.7, BOSS_Y + BOSS_R * 0.7, 12, 32, f"꼬치 손잡이 구멍 Ø{K.FIT_D:g}", anchor="start")
    # ── 꼬치·고리 표 ──
    x0 = 420
    y0 = 590
    f.text(x0, y0, "꼬치 자르기 (5 mm 단위로 잘라요)", "t", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm × {sk['count']}개" + (f"  → {', '.join(sk['at'])}" if sk["at"] else "  (팔 끝 구멍)"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(축마다 앞뒤 1개씩)", "t", "start", px=True)
    f.text(x0, yy + 22, "두꺼운 것(4 mm): 0개.   더 살 것: 작은 고무줄 1개(여분 1개)", "t", "start", px=True)
    f.text(x0, yy + 44, f"모두 256 mm 출력판 안에 들어가요(원뿔 지름 {2 * R_L:g} mm, 높이 {CL + BOSS_H:g} mm).", "s", "start", px=True)
    return f.save("009-parts.svg", "009 원뿔 풀리 변속 부품")


def draw_steps():
    ring_g = lambda x, y: Point(x, y).buffer(K.RING_OD / 2, 48)
    base = box(-77, 5.5, 77, K.BASE_TOP)
    cone_T = Point(TX, TY).buffer(R_L, 96)
    cone_B = Point(BX, BY).buffer(R_L, 96)
    drv = unary_union([cone_T, boss_front()])
    stk_ring = ("뒤판", K.BOARD_T, "board"), ("고리", RING_T, "ring")
    stk_cone = [("원뿔", CL, "new")]
    steps = [
        dict(cap=f"{H_T}에 {SK_LEN_T} mm, {H_B}에 {SK_LEN} mm 꼬치를 꼭 끼우고, 2 mm 고리를 뒤판 앞면까지 밀어 넣어요.",
             new=[ring_g(TX, TY), ring_g(BX, BY)], old=[base], sk=[H_T, H_B], stack=list(stk_ring)),
        dict(cap=f"종동 원뿔을 {H_B}(아래) 꼬치에 끼워요. 굵은 쪽이 뒤판 쪽이에요.",
             new=[cone_B], old=[base, ring_g(TX, TY)], sk_old=[H_T, H_B],
             stack=list(stk_ring) + [("종동 원뿔", CL, "new")]),
        dict(cap=f"구동 원뿔을 {H_T}(위) 꼬치에 끼워요. 굵은 쪽(손잡이 팔)이 앞이에요.",
             new=[drv], old=[base, cone_B], sk_old=[H_T, H_B],
             stack=list(stk_ring) + [("구동 원뿔", CL, "new")]),
        dict(cap="두 꼬치 끝에 2 mm 고리를 1개씩 밀어 넣어요. 구동은 팔 앞에서, 종동은 원뿔 앞에서 0.5 mm 띄워요.",
             new=[ring_g(TX, TY), ring_g(BX, BY)], old=[base, cone_B, drv], sk_old=[H_T, H_B],
             stack=list(stk_ring) + [("원뿔+팔", CL + ARM_T, "old"), ("", 0.5, "gap"), ("고리", RING_T, "new")]),
        dict(cap="고무줄을 두 원뿔 가운데(3번째) 홈에 걸어요. 같은 높이 홈에 걸려야 해요.",
             new=[band_2d(2)], old=[base, cone_B, drv, ring_g(TX, TY), ring_g(BX, BY)], sk_old=[H_T, H_B]),
        dict(cap=f"손잡이 꼬치({HANDLE_LEN} mm)를 팔 끝 구멍에 뒤끝이 팔 뒷면과 같게 꽂아요. 종동 원뿔 가장자리에 점을 찍어요.",
             new=[Point(TX, TY + BOSS_Y).buffer(K.SKEWER_D / 2 + 0.4, 24)], old=[base, cone_B, drv, band_2d(2), ring_g(TX, TY), ring_g(BX, BY)], sk_old=[H_T, H_B]),
        dict(cap="손잡이를 돌려요. 고무줄을 손가락으로 옆 홈으로 밀어 옮기고 다시 돌려 속도를 비교해요.",
             old=[base, cone_B, drv, band_2d(2), ring_g(TX, TY), ring_g(BX, BY)], sk_old=[H_T, H_B],
             spin=[(TX, TY, R_L + 4.5, 160, 40)]),
    ]
    return K.step_sheet("009-steps.svg", "009 원뿔 풀리 변속 — 만드는 순서", steps,
                        cols=("F", "P"), rows=(6, 15), turn=0, per_row=3, pw=296,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    # 1. 속도비 범위(3D 모델: Ru/Rl = (0.36 − 0.311x)/(0.36 + 0.311x), x ±0.35)
    rs = [ratio(i) for i in range(N_SEAT)]
    m_lo = (0.36 - 0.311 * 0.35) / (0.36 + 0.311 * 0.35)
    m_hi = (0.36 + 0.311 * 0.35) / (0.36 - 0.311 * 0.35)
    mono = all(b > a for a, b in zip(rs, rs[1:]))
    rows.append(K.row("속도비 범위(모델 0.53~1.87)", mono and rs[0] <= 0.6 and rs[-1] >= 1.7 and abs(rs[N_SEAT // 2] - 1.0) < 0.02,
                      f"홈 {N_SEAT}곳 종동/구동 = " + ", ".join(f"{r:.2f}" for r in rs) + f" (모델 {m_lo:.2f}~{m_hi:.2f}), 가운데 홈은 같은 속도"))
    # 2. 반지름 합 일정 → 벨트 길이
    sums = [belt_r("T", i) + belt_r("B", i) for i in range(N_SEAT)]
    lens = [belt_len(i) for i in range(N_SEAT)]
    rows.append(K.row("반지름 합 일정·벨트 길이", max(sums) - min(sums) < 1e-9 and max(lens) - min(lens) <= 5.0,
                      f"구동+종동 반지름 {sums[0]:.1f} mm 일정, 홈마다 벨트 길이 {min(lens):.1f}~{max(lens):.1f} mm(차 {max(lens) - min(lens):.1f} mm)"))
    # 3. 고무줄 늘어남
    st_lo = max(lens) / BAND_L0_RANGE[1] - 1
    st_hi = min(lens) / BAND_L0_RANGE[0] - 1
    st_mid = lens[N_SEAT // 2] / BAND_L0 - 1
    rows.append(K.row("고무줄 늘어남(팽팽함)", 0.15 <= st_lo and st_hi <= 0.60,
                      f"고리 둘레 {BAND_L0_RANGE[0]:.0f}~{BAND_L0_RANGE[1]:.0f} mm(납작하게 폈을 때 50~60 mm) 고무줄이 {min(lens):.0f}~{max(lens):.0f} mm 로 늘어남: "
                      f"{st_lo * 100:.0f}~{st_hi * 100:.0f}%(기준 {BAND_L0:.0f} mm 이면 가운데 {st_mid * 100:.0f}%)"))
    # 4. 헛돌지 않음: 작은 원뿔의 감은 각으로 버티는 힘 차 vs 축 마찰 때문에 필요한 힘 차
    mu_b, mu_ax, r_ax = 0.25, 0.3, K.TURN_D / 2
    worst, worst_i = 1e9, 0
    for i in range(N_SEAT):
        th = wrap_small(i)
        r_small = min(belt_r("T", i), belt_r("B", i))
        grip = 1.0 - math.exp(-mu_b * th)                    # (T1 − T2)/T1
        need = mu_ax * r_ax * 2.0 / r_small                  # 축 마찰 모멘트를 작은 원뿔 반지름으로 나눈 값(T 대비): N ≈ 2T
        if grip / need < worst:
            worst, worst_i = grip / need, i
    rows.append(K.row("고무줄이 헛돌지 않음(마찰 여유 1.5배 이상)", worst >= 1.5,
                      f"마찰계수 0.25(고무줄·PLA 홈), 꼬치 마찰 0.3 으로 낮게 잡아도 여유 {worst:.1f}배(가장 나쁜 곳 {worst_i + 1}번 홈, 작은 원뿔 감은 각 {wrap_small(worst_i) / DEG:.0f}°). "
                      "여유는 고무줄 당김과 상관없이 정해지고, 당김은 늘어남 15% 이상이면 홈에서 안 빠져요"))
    # 5. 홈이 고무줄을 잡음
    land = PITCH - GW
    rows.append(K.row("홈이 고무줄을 잡음", DEPTH >= 2.0 and GW >= BAND_W + 0.5 and land >= 2.0 and LIP >= 2.0 and abs(LIP + PITCH * (N_SEAT - 1) + GW + LIP - CL) < 1e-9,
                      f"홈 깊이 {DEPTH:g} mm ≥ 2, 홈 폭 {GW:g} ≥ 고무줄 폭 {BAND_W:g}+0.5, 홈 사이 턱 {land:g}·양 끝 테두리 {LIP:g} mm, 홈 {N_SEAT}개가 길이 {CL:g} 에 꼭 맞음"))
    # 6. 살 두께
    wall_in = min(surf("T", seat_z(0)[0]) - DEPTH, surf("B", seat_z(N_SEAT - 1)[1]) - DEPTH) - BORE_R
    wall_boss = BOSS_R - K.FIT_D / 2
    wall_rim = (BOSS_Y - K.FIT_D / 2) - R_L          # 꼬치 구멍과 원뿔 앞면 가장자리 사이 여유
    wall_arm = (ARM_W - K.TURN_D) / 2                  # 팔 허브 살
    cs = Polygon([(r, z) for r, z in profile("T", BORE_R)])
    thin = K.D.thin_area(cs, 1.9)
    rows.append(K.row("살 두께 2 mm 이상", min(wall_in, wall_boss, wall_arm, land, LIP, ARM_T) >= K.MIN_WALL and thin < 1.0 and wall_rim >= 0.5,
                      f"꼬치 구멍~홈 바닥(가장 얇은 홈) {wall_in:.2f} mm, 팔 끝 구멍 둘레 {wall_boss:.2f} mm, 팔 허브 {wall_arm:.2f} mm, 턱 {land:g}·테두리 {LIP:g} mm, 1.9 mm 보다 얇은 단면 {thin:.2f} mm²"))
    # 7. 겹침: 구동을 여러 각으로 돌리며
    stat = dict(board=bx(-115, 115, 3, 173, -6, 0), base=bx(-120, 120, 0, 8, -33, 63))
    sk_t, sk_b = skewer_solid(TX, TY, SK_LEN_T), skewer_solid(BX, BY)
    rings = dict(rb_t=ring_solid(TX, TY, Z_RB, RING_T), rb_b=ring_solid(BX, BY, Z_RB, RING_T),
                 rf_t=ring_solid(TX, TY, Z_RF_T, RING_T), rf_b=ring_solid(BX, BY, Z_RF, RING_T))
    others = dict(stat) | dict(skT=sk_t, skB=sk_b) | rings | dict(driven=driven_asm())
    worst_v, where = 0.0, ""
    for a in range(0, 360, 30):
        for nm, mv in (("구동", driver_asm(a)), ("손잡이", handle_asm(a))):
            for on, om in others.items():
                v = vol(mv ^ om)
                if v > worst_v:
                    worst_v, where = v, f"{nm}↔{on} {a}°"
    v_dd = vol(driver_asm(0) ^ driven_asm())
    worst_v = max(worst_v, v_dd)
    rows.append(K.row("부품 겹침 0 (구동 12자세 + 손잡이)", worst_v < 0.5, f"가장 큰 겹침 {worst_v:.3f} mm³ {where}".rstrip()))
    # 8. 틈
    gap_cone = D_AX - R_SUM
    gap_board = ZC0 - 0.0
    rows.append(K.row("틈(원뿔 사이·뒤판·앞 고리)", gap_cone >= 10.0 and gap_board >= 1.9 and (Z_RF - ZC1) >= 0.4 and (Z_RF_T - ZC1 - ARM_T) >= 0.4,
                      f"원뿔 겉 사이 {gap_cone:g} mm(손가락이 들어가요), 원뿔 뒷면~뒤판 {gap_board:g} mm(고리 2), 종동 앞 고리와 원뿔 {Z_RF - ZC1:g} mm, 구동 앞 고리와 팔 {Z_RF_T - ZC1 - ARM_T:g} mm"))
    # 9. 손잡이(맨 앞, 축에서 18 mm 이상)
    swing = BOSS_Y + BOSS_R
    to_other = D_AX - swing - K.RING_OD / 2
    tip = ZC1 + HANDLE_LEN
    rows.append(K.row("손잡이가 멀고 안 부딪힘(축에서 18 mm 이상, 앞끝 60 mm 이내)",
                      BOSS_Y >= 18.0 and to_other > 0 and TY + swing <= K.BOARD_Y[1] and HANDLE_LEN - BOSS_H >= 12 and tip <= 60.0 and ZC1 - 0 >= 0 and BOSS_H >= 8,
                      f"꼬치 손잡이가 축에서 {BOSS_Y:g} mm, 팔 앞 기둥에서 {HANDLE_LEN - BOSS_H:g} mm 나옴(앞 끝 z {tip:g}), 돌림 반지름 {swing:g} mm 안에 종동 앞 고리와 {to_other:.1f} mm 띄움, 꼬치 뒤끝은 팔 뒷면과 같게"))
    # 10. 축 자리·꼬치
    on_t = K.name_of(*K.hole(H_T)) == H_T and (TX, TY) == K.hole(H_T)
    on_b = K.name_of(*K.hole(H_B)) == H_B and (BX, BY) == K.hole(H_B)
    over = SK_Z1_T
    rows.append(K.row("축 자리가 뒤판 구멍 위·두 축 거리", on_t and on_b and abs(D_AX - 40.0) < 1e-9, f"구동 {H_T}({TX:g}, {TY:g}), 종동 {H_B}({BX:g}, {BY:g}), 거리 {D_AX:g} mm"))
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔 60 mm 이내", all(s_["len"] % 5 == 0 for s_ in SKEWERS) and over <= 60.0
                      and SK_Z1_T - (Z_RF_T + RING_T) >= 1.0 and SK_Z1 - (Z_RF + RING_T) >= 1.0,
                      f"구동 {SK_LEN_T} mm 꼬치 앞 끝 z {SK_Z1_T:g}(뒤판 앞으로 {SK_Z1_T:g} mm), 앞 고리 앞 {SK_Z1_T - (Z_RF_T + RING_T):.1f} mm. 종동 {SK_LEN} mm 앞 끝 z {SK_Z1:g}, 앞 고리 앞 {SK_Z1 - (Z_RF + RING_T):.1f} mm. 원뿔이 꼬치를 받쳐요"))
    # 11. 출력 자세
    oh = math.degrees(math.atan(SLOPE))
    rows.append(K.row("출력 자세(경사 45° 이내, 서포트는 팔 끝만)", oh <= 45.0,
                      f"원뿔 경사 {oh:.1f}°(받침 없음), 손잡이 팔 끝만 원뿔 밖으로 {BOSS_Y + ARM_W / 2 - R_L:g} mm 나와 서포트 필요, 꼬치 구멍은 위로 열려요"))
    # 12. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05, f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 는 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로 잰 거리)."""
    def sk(x, y, L):
        return mf.Manifold.cylinder(L, K.SKEWER_D / 2, K.SKEWER_D / 2, 48).translate((x, y, SK_Z0))

    rb = [dict(kind="ring", t=2, solid=ring_solid(x, y, Z_RB, RING_T)) for x, y in ((TX, TY), (BX, BY))]
    rf = [dict(kind="ring", t=2, solid=ring_solid(x, y, z, RING_T)) for x, y, z in ((TX, TY, Z_RF_T), (BX, BY, Z_RF))]
    return dict(
        turn=0,
        view=dict(az=-30, el=16, zoom=1.0),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 원뿔은 앞쪽으로 길게 나와요.", add=[]),
            dict(text=f"{H_T}(위)에 {SK_LEN_T} mm, {H_B}(아래)에 {SK_LEN} mm 꼬치를 뒤판 뒤에서 꼭 끼워요. "
                      "꼬치마다 2 mm 고리를 뒤판 앞면까지 붙여 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_LEN_T, at=H_T, solid=sk(TX, TY, SK_LEN_T)), dict(kind="skewer", len=SK_LEN, at=H_B, solid=sk(BX, BY, SK_LEN))] + rb),
            dict(text="종동 원뿔을 아래 꼬치(K8)에 끼워요. 굵은 쪽이 뒤판 쪽이에요.",
                 add=[dict(kind="print", file="009-cone-driven.stl", solid=driven_asm())]),
            dict(text="구동 원뿔을 위 꼬치(K12)에 끼워요. 굵은 쪽, 손잡이 팔이 있는 쪽이 앞이에요. 두 원뿔은 서로 반대로 마주 봐요.",
                 add=[dict(kind="print", file="009-cone-driver.stl", solid=driver_asm(0.0))]),
            dict(text="두 꼬치 끝에 2 mm 고리를 1개씩 밀어 넣어요. 종동은 원뿔 앞에, 구동은 손잡이 팔 앞에 0.5 mm 띄워 잘 돌게 해요.", add=rf),
            dict(text="고무줄을 두 원뿔 가운데(3번째) 홈에 걸어요. 두 원뿔이 같은 높이의 홈에 걸려야 해요.",
                 add=[dict(kind="buy", label="작은 고무줄(폭 3 mm 안팎)", solid=band_solid(2))]),
            dict(text=f"손잡이 꼬치({HANDLE_LEN} mm)를 구동 원뿔 앞 팔 끝 구멍에 뒤끝이 팔 뒷면과 같게 꽂아요. 종동 원뿔 앞면에 매직으로 점을 찍어요.",
                 add=[dict(kind="skewer", len=HANDLE_LEN, solid=handle_asm(0.0))]),
            dict(text="손잡이를 돌려 봐요. 고무줄을 손가락으로 옆 홈으로 밀어 옮기면 아래 원뿔이 도는 빠르기가 바뀌어요.", add=[]),
        ])
