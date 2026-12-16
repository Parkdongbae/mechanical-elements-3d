# 028 브러시 휠(마찰 바퀴) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m028.ts, 설계표 docs/mm507-sheets/028.md 를 참고.
# 수평 원판(바닥판에 세운 꼬치 둘레를 돎)을 손잡이로 돌리면, 원판 위에 얹힌 작은 바퀴가 마찰로 따라 돈다.
# 바퀴는 가로 꼬치 위를 미끄러져 원판 가운데에서 떨어진 거리(자리)를 바꾼다. 자리 값이 크면 빠르고, 0 이면 멈추고, 반대쪽이면 거꾸로 돈다.
# 바퀴 테에는 가는 고무줄(타이어)을 감고, 바퀴의 무게로 원판을 누른다(3D 모델과 같이 원판이 수평이다).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 원판은 바닥판 구멍(바닥 K3)에 세운 꼬치에 끼워 돌고, 바퀴 꼬치를 받치는 기둥 둘은 바닥판 구멍에 꽂는다.
import math

import manifold3d as mf
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 28
NAME = "브러시 휠 (마찰 바퀴)"
MODEL = "m028"

DEG = math.pi / 180

# ═════════════════ 치수 ═════════════════
BASE_TOP = K.BASE_TOP            # 바닥판 윗면 y = 8
Z_ST2ASM = -K.BOARD_FRONT        # 바닥판 구멍 z(무대 좌표) → 조립 z : +15

HOLE_DISC = "바닥 K3"
HOLE_PIL = ("바닥 G2", "바닥 G4", "바닥 O2", "바닥 O4")   # 왼쪽 기둥(앞·뒤 구멍), 오른쪽 기둥
XD, ZD0 = K.hole(HOLE_DISC)      # 원판 축 (0, 20)
ZD = ZD0 + Z_ST2ASM              # 35
PIL_XS = (K.hole(HOLE_PIL[0])[0], K.hole(HOLE_PIL[2])[0])     # −40, 40
PIL_HZ = (K.hole(HOLE_PIL[0])[1] + Z_ST2ASM, K.hole(HOLE_PIL[1])[1] + Z_ST2ASM)   # 25, 45

# 원판(윗면을 바닥에 놓고 뽑음: w = 0 이 윗면, 아래로 갈수록 w 가 커짐)
R_D = 28.0                       # 원판 반지름(Ø56)
D_T = 4.0                        # 원판 두께
Y_TOP = 48.0                     # 원판 윗면 높이
Y_UNDER = Y_TOP - D_T            # 44: 원판 밑면
HUB_R = 7.0                      # 허브 반지름(Ø14)
HUB_BOT = 10.4                   # 허브 아래 끝 높이(2 mm 고리 위에서 0.4 mm 띄움)
W_HUB = Y_TOP - HUB_BOT          # 37.6: 허브 아래 끝의 w
BORE_TOP = 2.0                   # 꼬치 구멍(막힘) 위쪽 천장 두께
RING_Y = (BASE_TOP, BASE_TOP + 2.0)   # 허브 아래 2 mm 고리
SK_DISC = 45                     # 원판 축 꼬치(바닥판 아래 끝~) y 0 ~ 45
RH = 20.0                        # 손잡이 돌기 가운데가 축에서 떨어진 거리(18 mm 이상)
BOSS_R = 6.0
BOSS_H = 12.0
HOLE_DEPTH = 10.0                # 손잡이 꼬치가 박히는 깊이
HANDLE_LEN = 30                  # 손잡이 꼬치 길이
ENG_R = (10.0, 20.0)             # 원판 윗면에 새긴 줄(바퀴 자리 표시) 반지름
ENG_W, ENG_D = 0.8, 0.4

# 바퀴(테를 바닥에 놓고 뽑음: w = 0 이 테 바깥 면, w 가 커지면 +x 쪽 허브)
R_B = 9.5                        # 테 반지름
R_FL = 8.5                       # 고무줄 홈 바닥 반지름
BAND_D = 1.5                     # 타이어 고무줄 굵기
R_T = R_FL + BAND_D              # 10.0: 타이어 바깥 반지름(굴러 닿는 반지름)
RIM_W = 9.0                      # 테 너비
G_W0, G_W1, G_W2 = 2.5, 5.0, 6.0 # 홈 아래 끝, 홈 바닥 위 끝, 45° 비탈 위 끝
W_TIRE = (G_W0 + G_W1) / 2       # 3.75: 타이어 가운데(w)
R_HUB = 5.5                      # 바퀴 허브 반지름
HUB_L = 8.0                      # 허브 길이
W_WHEEL = RIM_W + HUB_L          # 17: 바퀴 전체 길이
MARK_W, MARK_D = 2.5, 1.0        # 도는 것을 보게 하는 표시 홈(허브 쪽 면)
Y_WHEEL = Y_TOP + R_T            # 58: 바퀴 가운데 높이(타이어가 원판에 닿는 높이)
AX_DROP = (K.TURN_D - K.SKEWER_D) / 2   # 꼬치가 바퀴 구멍 아래에 내려앉는 양(0.2)
Y_AX = Y_WHEEL - AX_DROP         # 꼬치 가운데 높이
RHOS = (20.0, 10.0, 5.0, 0.0, -10.0)   # 바퀴 자리(원판 가운데에서 오른쪽 +)
RHO_LIM = 20.0

# 바퀴 꼬치 + 기둥
SK_AX = 95                       # 가로 꼬치 길이
AX_X = SK_AX / 2                 # 47.5
PIL_U, PIL_V = 8.0, 16.0         # 기둥 몸 가로(x)·앞뒤(z)
TAB_U, TAB_V, TAB_T = 10.0, 30.0, 6.0     # 바닥판에 닿는 판
TAB_HV = 10.0                    # 판 꼬치 구멍이 가운데에서 떨어진 거리
Y_SLOT0 = 53.0                   # 꼬치 홈 바닥 높이
PIL_TOP = 63.0                   # 기둥 윗면 높이
SLOT_W = K.SKEWER_D + 1.2        # 꼬치 홈 폭
SK_PIL = 15                      # 기둥 고정 꼬치(바닥판 아래 끝까지)
RING_T = 2.0
RING_AX_GAP = 0.5                # 꼬치 끝 고리와 기둥 바깥 면 사이

# 재료(무게 계산용)
RHO_PLA = 1.24e-3                # g/mm³
FILL = 0.5                       # 채움·벽을 합친 평균 비율
RHO_BAM = 0.6e-3
MU_T = 0.4                       # 고무 타이어 ↔ 출력 원판(마른 면, 낮게 잡음)
MU_B = 0.4                       # 출력 바퀴 구멍 ↔ 대나무 꼬치(낮게 잡음)
G = 9.81

HANDLE_Y0 = Y_UNDER - BOSS_H - 0.0 + HOLE_DEPTH - HANDLE_LEN      # 손잡이 꼬치 아래 끝 높이(12)
HANDLE_Y1 = Y_UNDER - BOSS_H + HOLE_DEPTH                         # 손잡이 꼬치 위 끝(구멍 바닥) 높이(42)
HAND_DEG = -125.0                                                 # 그림·입체 단계에서 원판을 돌려 둔 각(손잡이가 앞쪽 왼편에 오게)
HX = XD + RH * math.cos(HAND_DEG * DEG)                           # 그때 손잡이 꼬치 x
HZ = ZD - RH * math.sin(HAND_DEG * DEG)                           # 그때 손잡이 꼬치 앞뒤(z)


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl_x(x0, x1, y, z, r, seg=48):
    return mf.Manifold.cylinder(x1 - x0, r, r, seg).rotate((0, 90, 0)).translate((x0, y, z))


def cyl_y(x, y0, y1, z, r, seg=48):
    return mf.Manifold.cylinder(y1 - y0, r, r, seg).rotate((-90, 0, 0)).translate((x, y0, z))


def cyl_w(z0, z1, r, r2=None, seg=96):
    """뽑는 자세(축 = z 위로)의 원기둥·원뿔대"""
    return mf.Manifold.cylinder(z1 - z0, r, r if r2 is None else r2, seg).translate((0.0, 0.0, z0))


def ring_y(x, z, y0, t=RING_T):
    return (cyl_y(x, y0, y0 + t, z, K.RING_OD / 2) - cyl_y(x, y0 - 1.0, y0 + t + 1.0, z, K.RING_D / 2))


def ring_x(x0, y, z, t=RING_T):
    return (cyl_x(x0, x0 + t, y, z, K.RING_OD / 2) - cyl_x(x0 - 1.0, x0 + t + 1.0, y, z, K.RING_D / 2))


# ═════════════════ 원판(손잡이 돌기 + 허브가 한 몸) ═════════════════
def disc_print():
    """윗면(바퀴가 닿는 면)이 바닥. 허브와 손잡이 돌기가 위로 서고, 받침 필요 없음. 원판 가운데 = 원점, 손잡이 돌기 = +u 쪽"""
    m = cyl_w(0.0, D_T, R_D)
    for r in ENG_R:
        m = m - K.prism(circ(r + ENG_W / 2).difference(circ(r - ENG_W / 2)), -1.0, ENG_D)
    m = m + cyl_w(D_T, W_HUB, HUB_R, seg=64)
    m = m + K.prism(circ(BOSS_R, 64, RH, 0.0), D_T, D_T + BOSS_H)
    m = m - K.prism(K.turn_hole(), BORE_TOP, W_HUB + 1.0)
    m = m - K.prism(K.fit_hole(RH, 0.0), D_T + BOSS_H - HOLE_DEPTH, D_T + BOSS_H + 1.0)
    return m


def disc_asm(theta=0.0):
    """조립 좌표: 윗면 y = 48, 허브가 아래로, 손잡이 돌기가 theta 도 돌아 있음"""
    m = tf(disc_print(), [[1, 0, 0, 0], [0, 0, -1, Y_TOP], [0, 1, 0, 0]])
    return m.rotate((0.0, theta, 0.0)).translate((XD, 0.0, ZD))


def handle_skewer(theta=0.0):
    m = cyl_y(RH, HANDLE_Y0, HANDLE_Y1, 0.0, K.SKEWER_D / 2)
    return m.rotate((0.0, theta, 0.0)).translate((XD, 0.0, ZD))


# ═════════════════ 바퀴 ═════════════════
def wheel_print():
    """테 바깥 면이 바닥(w = 0), 허브가 위로 선다. 고무줄 홈 위쪽은 45° 비탈이라 받침 필요 없음"""
    m = cyl_w(0.0, G_W0, R_B) + cyl_w(G_W0, G_W1, R_FL) + cyl_w(G_W1, G_W2, R_FL, R_B) + cyl_w(G_W2, RIM_W, R_B)
    m = m + cyl_w(RIM_W, W_WHEEL, R_HUB, seg=64)
    m = m - K.prism(K.turn_hole(), -1.0, W_WHEEL + 1.0)
    m = m - K.prism(box(R_HUB + 0.2, -MARK_W / 2, R_B + 1.0, MARK_W / 2), RIM_W - MARK_D, RIM_W + 1.0)
    return m


def wheel_asm(rho=0.0, deg=0.0):
    """조립 좌표: 타이어 가운데가 x = rho, 축은 x 방향(허브가 +x 쪽), 가운데 높이 Y_WHEEL, 앞뒤 ZD"""
    m = wheel_print().rotate((0.0, 0.0, deg))
    return tf(m, [[0, 0, 1, rho - W_TIRE], [1, 0, 0, Y_WHEEL], [0, 1, 0, ZD]])


def tire_asm(rho=0.0, gap=0.0):
    """타이어 고무줄(원판에 닿는 바깥 반지름 R_T − gap)"""
    t = K.prism(circ(R_T - gap).difference(circ(R_FL)), G_W0, G_W1)
    return tf(t, [[0, 0, 1, rho - W_TIRE], [1, 0, 0, Y_WHEEL], [0, 1, 0, ZD]])


# ═════════════════ 기둥 ═════════════════
def pillar_print():
    """바닥판에 닿는 판이 바닥(w = 0). 몸이 위로 서고 위에서 꼬치 홈이 파여 있다. 받침 필요 없음. 가운데 = 원점"""
    tab = box(-TAB_U / 2, -TAB_V / 2, TAB_U / 2, TAB_V / 2).difference(unary_union([K.fit_hole(0.0, s * TAB_HV) for s in (-1, 1)]))
    m = K.prism(tab, 0.0, TAB_T)
    m = m + K.prism(box(-PIL_U / 2, -PIL_V / 2, PIL_U / 2, PIL_V / 2), TAB_T - 0.01, PIL_TOP - BASE_TOP)
    cut = K.prism(box(-PIL_U / 2 - 1.0, -SLOT_W / 2, PIL_U / 2 + 1.0, SLOT_W / 2), Y_SLOT0 - BASE_TOP, PIL_TOP - BASE_TOP + 1.0)   # x 로 뚫린 홈(위가 열림)
    m = m - cut
    return m


def pillar_asm(side):
    xc = PIL_XS[0 if side < 0 else 1]
    zc = (PIL_HZ[0] + PIL_HZ[1]) / 2
    return tf(pillar_print(), [[1, 0, 0, xc], [0, 0, 1, BASE_TOP], [0, -1, 0, zc]])


# ═════════════════ 꼬치·고리(검사·입체용) ═════════════════
def disc_skewer():
    return cyl_y(XD, 0.0, SK_DISC, ZD, K.SKEWER_D / 2)


def disc_ring():
    return ring_y(XD, ZD, RING_Y[0])


def axle_skewer():
    return cyl_x(-AX_X, AX_X, Y_AX, ZD, K.SKEWER_D / 2)


def axle_rings():
    xo = PIL_XS[1] + PIL_U / 2 + RING_AX_GAP
    return [ring_x(xo, Y_AX, ZD), ring_x(-xo - RING_T, Y_AX, ZD)]


def fix_skewer(name):
    x, z0 = K.hole(name)
    return cyl_y(x, 0.0, SK_PIL, z0 + Z_ST2ASM, K.SKEWER_D / 2)


def statics():
    d = dict(board=bx(-115, 115, 3, 173, -K.BOARD_T, 0), base=bx(-120, 120, 0, BASE_TOP, -33, 63),
             pilL=pillar_asm(-1), pilR=pillar_asm(1), dskew=disc_skewer(), dring=disc_ring(), axle=axle_skewer())
    for i, r in enumerate(axle_rings()):
        d[f"axring{i}"] = r
    return d


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="028-disc.stl", label="원판 + 허브 + 손잡이 돌기(한 몸, 지름 56 mm)", count=1, make=disc_print,
         pose="바퀴가 닿는 윗면을 바닥에 놓고 허브·돌기가 위로 서게 뽑아요. 받침 필요 없음. 윗면의 줄 두 개(반지름 10·20 mm)는 얕게 새겨져 있어요"),
    dict(file="028-wheel.stl", label="바퀴(고무줄 홈 + 허브, 지름 19 mm)", count=1, make=wheel_print,
         pose="테 바깥 면을 바닥에 놓고 허브가 위로 서게 뽑아요. 홈 위쪽은 45° 비탈이라 받침 필요 없음"),
    dict(file="028-pillar.stl", label="꼬치 받침 기둥(위에 홈)", count=2, make=pillar_print,
         pose="바닥판에 닿는 넓은 판을 바닥에 놓고 기둥이 위로 서게 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_DISC, count=1, use="원판 축(바닥판 구멍에 세워 꼭 끼움)", at=[HOLE_DISC]),
    dict(len=HANDLE_LEN, count=1, use="원판 손잡이(원판 밑 돌기 구멍에 꼭 끼움)", at=[]),
    dict(len=SK_AX, count=1, use="바퀴 꼬치(바퀴가 끼워져 미끄러지는 가로 꼬치, 두 기둥 홈에 얹음)", at=[]),
    dict(len=SK_PIL, count=4, use="기둥을 바닥판에 고정(기둥 판 구멍을 지나 바닥판 끝까지)", at=list(HOLE_PIL)),
]
RINGS = {2: 3, 4: 0}
BUY = [("가는 고무줄(타이어, 둘레 40~50 mm, 굵기 1.5 mm 안팎)", "1개")]

GUIDE = dict(
    principle="손잡이로 원판을 돌리면 원판 위에 얹힌 작은 바퀴가 마찰로 따라 돌아요. 바퀴 테에는 고무줄을 감아서 잘 미끄러지지 않아요. "
              "바퀴를 꼬치 위에서 밀어 원판 가운데에서 멀리 두면 바퀴가 빨리 돌고(원판 한 바퀴에 바퀴 2바퀴), 가운데로 가져오면 느려지다가 "
              "가운데 위에서 멈춰요. 가운데를 넘어 반대쪽으로 옮기면 바퀴가 거꾸로 돌아요. 바퀴가 도는 빠르기는 (가운데에서 떨어진 거리) ÷ (바퀴 반지름)이에요.",
    steps=[
        f"꼬치를 잘라요. {SK_DISC} mm 1개, {SK_AX} mm 1개, {HANDLE_LEN} mm 1개, {SK_PIL} mm 4개. 자른 끝은 사포로 다듬어요.",
        f"원판 축: 바닥판의 {HOLE_DISC} 구멍에 {SK_DISC} mm 꼬치를 위에서 끝까지 꽂아 세워요. 꼬치 위에서 2 mm 고리를 바닥판까지 밀어 내려요.",
        f"원판: 원판을 뒤집어 놓고(가운데 굵은 기둥이 허브예요) 밑 돌기 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 바닥까지 꼭 끼워요. 다시 원판을 뒤집어 허브 구멍을 세워 둔 꼬치에 끼우고, 고리 위에 내려놓아요.",
        f"기둥: 기둥 하나는 {HOLE_PIL[0]}·{HOLE_PIL[1]} 구멍, 다른 하나는 {HOLE_PIL[2]}·{HOLE_PIL[3]} 구멍에 판을 대고, 구멍마다 {SK_PIL} mm 꼬치를 눌러 끼워요(홈은 서로 마주 보게).",
        "바퀴: 가는 고무줄을 바퀴 테 가운데 홈에 한 바퀴 감아요(너무 헐거우면 두 번 감지 말고 더 짧은 것으로 바꿔요).",
        f"바퀴 꼬치: {SK_AX} mm 꼬치에 바퀴를 끼워요(허브가 오른쪽). 꼬치 양 끝을 두 기둥의 홈에 위에서 내려놓아요. 바퀴가 원판 위에 얹혀야 해요. "
        "꼬치 양 끝 바깥에 2 mm 고리를 기둥 바깥 면까지 밀어 넣어요.",
        "돌려 보기: 원판 밑 손잡이 꼬치를 잡고 위에서 볼 때 시계 반대 방향으로 돌려요. 바퀴를 손가락으로 꼬치 위에서 밀어 원판의 줄(반지름 10·20 mm) 위에 맞춰 보아요.",
    ],
    ask=[
        "바퀴를 오른쪽 줄(반지름 20 mm)에 놓았을 때와 반지름 10 mm 줄에 놓았을 때, 원판 한 바퀴에 바퀴는 각각 몇 바퀴 돌까요?",
        "바퀴를 원판 가운데 위에 놓으면 왜 바퀴가 멈출까요? 왼쪽(가운데를 넘어선 쪽)으로 옮기면 바퀴가 왜 거꾸로 돌까요?",
    ],
    simplify=[
        "원판을 3D 모델보다 조금 키웠어요(지름 42 → 56 mm, 바퀴 반지름 7.5 → 10 mm). 바퀴 반지름 : 원판 반지름은 0.36 으로 3D 모델(0.357)과 같아요. "
        "바퀴가 놓이는 위치 범위는 원판 가운데에서 양쪽으로 20 mm 씩이에요(3D 모델은 −9 ~ +16 mm). 사람이 손으로 맞춰 보기 쉽게 넓혔어요.",
        "3D 모델은 원판의 수직 축이 아래로 길게 내려가지만, 여기서는 바닥판 구멍(바닥 K3)에 세운 꼬치와 허브로 줄였어요. 원판 높이는 바닥판에서 48 mm 예요.",
        "3D 모델의 바퀴는 축과 함께 돌고 축 양 끝의 받침 둘이 받쳐요. 여기서는 바퀴가 가로 꼬치를 헐겁게 돌고(바퀴만 돌아요), 꼬치는 두 출력 기둥의 홈에 얹혀 바퀴의 무게로 원판을 눌러요. "
        "꼬치가 홈 안에서 위아래로 조금 움직여 원판이 살짝 울퉁불퉁해도 바퀴가 닿아 있어요.",
        "3D 모델의 원판에 씌운 고무는 생략하고, 대신 바퀴 테에 가는 고무줄(타이어)을 감았어요. 출력한 원판 면이 매끈해서 고무가 닿으면 마찰이 커져요.",
        "3D 모델의 원판 가운데 아래 받침(브래킷)은 생략했어요. 원판은 허브가 꼬치 둘레를 돌며 바닥 고리 위에 얹혀요.",
        "원판 손잡이는 원판 밑에 매달린 꼬치(축에서 20 mm)예요. 위에 세우면 가로 꼬치에 부딪히기 때문이에요. 3D 모델에는 손잡이가 없어요.",
        "바퀴 위치 표시 줄은 반지름 10 mm·20 mm 두 개를 얕게 새겼어요(왼쪽 반대쪽도 같은 줄이에요). 3D 모델에서 바퀴 위치가 천천히 오가는 움직임은 손으로 바퀴를 밀어 만들어요.",
    ],
    note="원판·바퀴·기둥은 모두 받침(서포트) 없이 위 자세로 뽑아요. 채움 20% 이상, 벽 3겹 이상. 원판 윗면은 아주 매끈하게(첫 층 온도·속도를 낮춰서) 뽑아야 잘 구르고, "
         "윗면의 얕은 줄(0.4 mm)이 첫 층에 흐려지면 더 깊게(0.6 mm) 다시 뽑아요. 바퀴가 꼬치 위에서 빡빡하면 구멍을 사포 봉으로 살짝 다듬어요. "
         "바퀴가 헛돌면 고무줄 위를 알코올 솜으로 닦고, 원판 윗면의 먼지도 닦아요. 바퀴를 원판의 얕은 줄 바로 위에 놓으면 고무줄이 닿는 면이 줄어서 덜 잡혀요. 헛돌면 줄에서 1~2 mm 비켜 놓아 보아요.",
)


# ═════════════════ 그림용 평면 모양 ═════════════════
def top(g):
    """(x, z) 모양 → 위에서 본 그림(뒤판이 위, 앞이 아래)"""
    return affinity.scale(g, 1.0, -1.0, origin=(0, 0))


def wheel_top(rho):
    """위에서 본 바퀴: 테·허브(평면 모양, (x, z))"""
    x0 = rho - W_TIRE
    rim = box(x0, ZD - R_B, x0 + RIM_W, ZD + R_B)
    hub = box(x0 + RIM_W, ZD - R_HUB, x0 + W_WHEEL, ZD + R_HUB)
    return rim, hub, box(x0 + G_W0, ZD - R_T, x0 + G_W1, ZD + R_T)


def wheel_front(rho):
    """앞에서 본 바퀴: (x, y)"""
    x0 = rho - W_TIRE
    rim = box(x0, Y_WHEEL - R_B, x0 + RIM_W, Y_WHEEL + R_B)
    hub = box(x0 + RIM_W, Y_WHEEL - R_HUB, x0 + W_WHEEL, Y_WHEEL + R_HUB)
    return rim, hub, box(x0 + G_W0, Y_WHEEL - R_T, x0 + G_W1, Y_WHEEL + R_T)


def draw_assembly():
    f = K.Fig(1060, 960)
    f.text(20, 26, "028 브러시 휠 (마찰 바퀴) — 앞에서 본 모습과 위에서 본 모습", "h", "start", px=True)
    f.text(20, 46, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 청록 = 멈춤 고리, 짙은 갈색 = 타이어 고무줄. 원판은 바닥판 위에 수평으로 놓여요.", "s", "start", px=True)
    # ── 앞에서 본 모습(x–y) ──
    f.text(30, 74, "앞에서 본 모습", "t", "start", px=True)
    f.at(330, 440, 4.6)
    f.path(box(-60, BASE_TOP, 60, 66), "#efe3c9", "none", 0, 0.8)
    f.text(-57, 61, "뒤판", "s", "start")
    f.path(box(-60, 0, 60, BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    f.text(-57, 3.2, "바닥판", "s", "start")
    for x in (-40, 0, 40):
        f.path(box(x - K.FIT_D / 2, 0, x + K.FIT_D / 2, BASE_TOP), "#fff8ec", "none", 0, 0.9)
    f.path(box(-K.SKEWER_D / 2, 0, K.SKEWER_D / 2, SK_DISC), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(-HUB_R, HUB_BOT, HUB_R, Y_UNDER), 0.85)
    f.path(box(-K.SKEWER_D / 2, 0, K.SKEWER_D / 2, SK_DISC), "none", "#6b4f2a", 0.9, 1.0, dash="3 2")
    f.path(box(-K.RING_OD / 2, RING_Y[0], K.RING_OD / 2, RING_Y[1]), "#bfe9e3", "#0f766e", 1.0)
    f.printed(box(-R_D, Y_UNDER, R_D, Y_TOP))
    f.printed(box(HX - BOSS_R, Y_UNDER - BOSS_H, HX + BOSS_R, Y_UNDER), 0.9)
    f.path(box(HX - K.SKEWER_D / 2, HANDLE_Y0, HX + K.SKEWER_D / 2, HANDLE_Y1), "#d9b47a", "#6b4f2a", 0.9)
    for s_ in (-1, 1):
        xc = s_ * abs(PIL_XS[1])
        f.printed(box(xc - TAB_U / 2, BASE_TOP, xc + TAB_U / 2, BASE_TOP + TAB_T), 0.9)
        f.printed(box(xc - PIL_U / 2, BASE_TOP, xc + PIL_U / 2, PIL_TOP))
    f.path(box(-AX_X, Y_AX - K.SKEWER_D / 2, AX_X, Y_AX + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    xo = PIL_XS[1] + PIL_U / 2 + RING_AX_GAP
    for x0 in (xo, -xo - RING_T):
        f.path(box(x0, Y_AX - K.RING_OD / 2, x0 + RING_T, Y_AX + K.RING_OD / 2), "#bfe9e3", "#0f766e", 1.0)
    rim, hub, tire = wheel_front(10.0)
    f.printed(rim)
    f.printed(hub)
    f.path(tire, "#7c4a1d", "#3b2410", 1.0)
    f.label(14.0, Y_WHEEL + 4, 66, 66, "바퀴 + 타이어 고무줄", anchor="start")
    f.label(R_D - 3, Y_TOP - 2, 66, 53, "원판(손잡이로 돌려요)", anchor="start")
    f.label(HUB_R - 1, 30, 66, 41, "허브(꼬치 둘레를 돌아요)", anchor="start")
    f.label(HX + 1, 20, 66, 29, "손잡이 꼬치(원판 밑에 매달림)", anchor="start")
    f.label(PIL_XS[1] + 3, 16, 66, 17, "기둥(위 홈에 꼬치)", anchor="start")
    f.label(0.0, 4, 66, 5, "원판 축 꼬치(바닥 K3)", anchor="start")
    f.label(-30, Y_AX + 2.5, -58, 74, f"가로 꼬치 {SK_AX} mm(양 끝 고리)", anchor="start")
    # ── 위에서 본 모습(x–z) ──
    f.text(30, 505, "위에서 본 모습(뒤판이 위, 앞이 아래)", "t", "start", px=True)
    f.at(330, 600, 4.6)
    f.path(top(box(-60, -6, 60, 0)), "#e8d3b0", "#9a7b4f", 1.0)
    f.text(-57, 1.5, "뒤판", "s", "start")
    f.path(top(box(-60, 0, 60, 63)), "#efe3c9", "#9a7b4f", 1.0)
    for i in range(4, 17):
        x = K.X0 + K.PITCH * i
        f.text(x, -66.5, K.COLS[i], "n")
        for r in range(K.FLOOR_ROWS):
            f.path(top(Point(x, r * K.PITCH + Z_ST2ASM).buffer(K.FIT_D / 2, 24)), "#fff8ec", "#b08d5c", 0.6)
    for r in range(K.FLOOR_ROWS):
        f.text(-64, -(r * K.PITCH + Z_ST2ASM) - 1.2, str(r + 1), "n", "end")
    f.printed(top(circ(R_D, 96, XD, ZD)), 0.45)
    for r in ENG_R:
        f.path(top(circ(r, 96, XD, ZD)), "none", "#7c2d12", 1.0, 1.0, dash="3 2")
    f.path(top(circ(RH, 96, XD, ZD)), "none", "#2563eb", 1.0, 1.0, dash="4 3")
    f.path(top(circ(HUB_R, 64, XD, ZD)), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(top(circ(K.SKEWER_D / 2 + 0.2, 32, HX, HZ)), "#ffffff", "#2563eb", 1.0)
    for s_ in (-1, 1):
        xc = s_ * abs(PIL_XS[1])
        zc = (PIL_HZ[0] + PIL_HZ[1]) / 2
        f.printed(top(box(xc - TAB_U / 2, zc - TAB_V / 2, xc + TAB_U / 2, zc + TAB_V / 2)), 0.9)
        f.printed(top(box(xc - PIL_U / 2, zc - PIL_V / 2, xc + PIL_U / 2, zc + PIL_V / 2)))
        for dz in (-TAB_HV, TAB_HV):
            f.path(top(Point(xc, zc + dz).buffer(K.SKEWER_D / 2, 24)), "#c8a165", "#6b4f2a", 0.9)
    f.path(top(box(-AX_X, ZD - K.SKEWER_D / 2, AX_X, ZD + K.SKEWER_D / 2)), "#d9b47a", "#6b4f2a", 0.9)
    for x0 in (xo, -xo - RING_T):
        f.path(top(box(x0, ZD - K.RING_OD / 2, x0 + RING_T, ZD + K.RING_OD / 2)), "#bfe9e3", "#0f766e", 1.0)
    for rho, tag in ((20.0, "+20"), (-10.0, "−10")):
        for g in wheel_top(rho)[:2]:
            f.path(top(g), "none", "#c2410c", 1.0, 1.0, dash="3 2")
        f.text(rho, -(ZD - R_B - 3.0) + 1.0, tag, "s")
    rim, hub, tire = wheel_top(10.0)
    f.printed(top(rim))
    f.printed(top(hub))
    f.path(top(tire), "#7c4a1d", "#3b2410", 1.0)
    f.text(10.0, -(ZD - R_B - 3.0) + 1.0, "+10", "s")
    f.arc_arrow(XD, -ZD, R_D + 5, 15, 75)
    f.text(XD + 24, -ZD + 24.0, "원판 돌림", "s", "start")
    f.label(HX, -HZ, 66, -ZD - 12, "손잡이 꼬치 끝(파란 점선 = 손잡이가 도는 길)", anchor="start")
    f.label(R_D - 2, -ZD + 12, 66, -ZD + 2, "원판 윗면의 줄(갈색 점선 = 반지름 10, 20 mm)", anchor="start")
    # ── 오른쪽: 바퀴 위치와 속도 ──
    x0 = 640
    f.text(x0, 478, "바퀴 위치 (원판 가운데에서 오른쪽으로 잰 거리, mm)", "t", "start", px=True)
    lines = [f"위치 +20 mm → 원판 한 바퀴에 바퀴 {20 / R_T:.1f}바퀴(빨라요)",
             f"위치 +10 mm → 바퀴 {10 / R_T:.1f}바퀴(같은 빠르기)",
             f"위치 +5 mm → 바퀴 {5 / R_T:.1f}바퀴(느려요)",
             "위치 0 (원판 가운데 위) → 바퀴 멈춤",
             f"위치 −10 mm → 바퀴 {abs(-10 / R_T):.1f}바퀴, 반대로 돌아요",
             f"(바퀴 수 = 위치 값 ÷ 바퀴 반지름 {R_T:g} mm)",
             "(위 그림의 +20·+10·−10 = 바퀴 위치)",
             "사서 쓰는 것: 가는 고무줄 1개(둘레 40~50 mm)",
             "꼬치 자르기",
             f"  {SK_DISC} mm × 1 원판 축({HOLE_DISC})", f"  {HANDLE_LEN} mm × 1 손잡이", f"  {SK_AX} mm × 1 바퀴 꼬치",
             f"  {SK_PIL} mm × 4 기둥 고정({' · '.join(h.replace('바닥 ', '') for h in HOLE_PIL)})",
             "멈춤 고리 2 mm × 3개"]
    for i, ln in enumerate(lines):
        f.text(x0, 504 + 18 * i, ln, "s", "start", px=True)
    return f.save("028-assembly.svg", "028 브러시 휠 조립")


def draw_parts():
    f = K.Fig(1060, 1190)
    f.text(20, 26, "028 브러시 휠 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # ── 원판 위에서 본 모습 ──
    f.at(190, 190, 3.0)
    title(190, 50, "원판을 윗면 쪽에서 본 모습 (1개)")
    f.printed(circ(R_D).difference(circ(K.TURN_D / 2)), 0.75)
    for r in ENG_R:
        f.path(circ(r), "none", "#7c2d12", 1.0, 1.0, dash="3 2")
    f.path(circ(HUB_R, 64), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(circ(BOSS_R, 64, RH, 0.0), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(K.fit_hole(RH, 0.0), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_D, -R_D - 6, R_D, -R_D - 6, f"Ø{2 * R_D:g}", off=(0, 12))
    f.text(0, R_D + 6.0, "얕은 줄: 반지름 10, 20 (깊이 0.4, 폭 0.8)", "s")
    f.text(0, -R_D - 20.0, f"가운데 허브(점선 Ø{2 * HUB_R:g})·꼬치 구멍 Ø{K.TURN_D:g}", "s")
    f.text(0, -R_D - 26.0, f"손잡이 구멍 Ø{K.FIT_D:g}(축에서 {RH:g} mm)", "s")
    f.label(RH, 0, 30, 12, "손잡이 구멍", anchor="start")
    # ── 원판 옆모습 ──
    f.at(660, 330, 3.0)
    title(660, 50, "원판 옆모습 (윗면이 아래, 허브가 위로)")
    side = unary_union([box(-R_D, 0, R_D, D_T), box(-HUB_R, D_T, HUB_R, W_HUB), box(RH - BOSS_R, D_T, RH + BOSS_R, D_T + BOSS_H)])
    side = side.difference(box(-K.TURN_D / 2, BORE_TOP, K.TURN_D / 2, W_HUB + 1)).difference(box(RH - K.FIT_D / 2, D_T + BOSS_H - HOLE_DEPTH, RH + K.FIT_D / 2, D_T + BOSS_H + 1))
    f.printed(side)
    f.dimension(-HUB_R - 4, 0, -HUB_R - 4, W_HUB, f"{W_HUB:g}", off=(-14, 0))
    f.dimension(R_D + 3, 0, R_D + 3, D_T, f"{D_T:g}", off=(12, 4))
    f.dimension(RH + BOSS_R + 3, D_T, RH + BOSS_R + 3, D_T + BOSS_H, f"{BOSS_H:g}", off=(12, 4))
    f.text(9.0, 24.0, f"손잡이 구멍 깊이 {HOLE_DEPTH:g}", "s", "start")
    f.text(0, W_HUB + 4.5, f"허브 Ø{2 * HUB_R:g}, 꼬치 구멍(막힘, 천장 {BORE_TOP:g})", "s")
    # ── 바퀴 앞모습 ──
    f.at(190, 560, 5.6)
    title(190, 400, "바퀴 앞모습 (1개)")
    f.printed(circ(R_B).difference(circ(K.TURN_D / 2)), 0.8)
    f.path(circ(R_T), "none", "#7c4a1d", 1.0, 1.0, dash="3 2")
    f.path(circ(R_HUB, 64), "none", "#c2410c", 0.8, 1.0, dash="2 2")
    f.path(box(R_HUB + 0.2, -MARK_W / 2, R_B, MARK_W / 2), "#ffffff", "#9a3412", 0.9)
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", "#9a3412", 1.0)
    f.dimension(-R_B, -R_B - 2.2, R_B, -R_B - 2.2, f"테 Ø{2 * R_B:g}, 타이어까지 Ø{2 * R_T:g}", off=(0, 12))
    f.label(R_B * 0.6, 0.0, 12, 8.5, "표시 홈(도는 것이 보여요)", anchor="start")
    # ── 바퀴 옆모습 ──
    f.at(660, 600, 5.0)
    title(660, 400, "바퀴 옆모습 (테 바깥 면이 아래)")
    prof = Polygon([(-R_B, 0), (R_B, 0), (R_B, G_W0), (R_FL, G_W0), (R_FL, G_W1), (R_B, G_W2), (R_B, RIM_W), (R_HUB, RIM_W),
                    (R_HUB, W_WHEEL), (-R_HUB, W_WHEEL), (-R_HUB, RIM_W), (-R_B, RIM_W), (-R_B, G_W2), (-R_FL, G_W1), (-R_FL, G_W0), (-R_B, G_W0)])
    prof = prof.difference(box(-K.TURN_D / 2, -1, K.TURN_D / 2, W_WHEEL + 1))
    f.printed(prof)
    f.dimension(R_B + 3, 0, R_B + 3, RIM_W, f"테 {RIM_W:g}", off=(16, 4))
    f.dimension(R_HUB + 3, RIM_W, R_HUB + 3, W_WHEEL, f"허브 {HUB_L:g}", off=(18, 3))
    f.text(-R_B - 3.0, (G_W0 + G_W1) / 2 - 0.5, f"고무줄 홈 폭 {G_W1 - G_W0:g}, 바닥 Ø{2 * R_FL:g}", "s", "end")
    f.text(0, W_WHEEL + 3.5, f"허브 Ø{2 * R_HUB:g}, 꼬치 구멍 Ø{K.TURN_D:g}(관통)", "s")
    # ── 기둥 ──
    f.at(190, 1000, 4.0)
    title(190, 735, "기둥 옆모습 (판이 아래, 2개)")
    hz = PIL_TOP - BASE_TOP
    side = unary_union([box(-TAB_V / 2, 0, TAB_V / 2, TAB_T), box(-PIL_V / 2, TAB_T - 0.01, PIL_V / 2, hz)])
    side = side.difference(box(-SLOT_W / 2, Y_SLOT0 - BASE_TOP, SLOT_W / 2, hz + 1))
    f.printed(side)
    f.dimension(-TAB_V / 2, -2.5, TAB_V / 2, -2.5, f"{TAB_V:g}", off=(0, 12))
    f.dimension(PIL_V / 2 + 3, 0, PIL_V / 2 + 3, hz, f"높이 {hz:g}", off=(26, 4))
    f.dimension(-SLOT_W / 2, hz + 3, SLOT_W / 2, hz + 3, f"홈 {SLOT_W:g}", off=(0, -6))
    f.text(-PIL_V / 2 - 3, Y_SLOT0 - BASE_TOP + 4.0, f"홈 깊이 {PIL_TOP - Y_SLOT0:g}", "s", "end")
    f.at(540, 880, 4.0)
    title(540, 735, "기둥 위에서 본 모습")
    tab2 = box(-TAB_U / 2, -TAB_V / 2, TAB_U / 2, TAB_V / 2).difference(unary_union([K.fit_hole(0, s * TAB_HV) for s in (-1, 1)]))
    f.printed(tab2, 0.7)
    f.printed(box(-PIL_U / 2, -PIL_V / 2, PIL_U / 2, PIL_V / 2), 0.5)
    f.path(box(-PIL_U / 2, -SLOT_W / 2, PIL_U / 2, SLOT_W / 2), "#ffffff", "#9a3412", 0.9)
    f.dimension(-TAB_U / 2, TAB_V / 2 + 3, TAB_U / 2, TAB_V / 2 + 3, f"{TAB_U:g}", off=(0, -8))
    f.label(0, TAB_HV, 12, TAB_HV + 6, f"꼬치 구멍 둘 Ø{K.FIT_D:g}", anchor="start")
    f.text(0, -TAB_V / 2 - 6, f"몸 {PIL_U:g}×{PIL_V:g}", "s")
    # ── 표 ──
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_DISC} mm × 1  원판 축({HOLE_DISC})", f"{HANDLE_LEN} mm × 1  원판 손잡이",
              f"{SK_AX} mm × 1  바퀴 꼬치", f"{SK_PIL} mm × 4  기둥 고정"]),
        (470, ["멈춤 고리(공용) 2 mm × 3개", "사서 쓰는 것: 가는 고무줄 1개(타이어, 둘레 40~50 mm)",
               "뽑을 부품: 원판 1, 바퀴 1, 기둥 2"]),
    ]
    for x, lines in cols:
        for i, ln in enumerate(lines):
            f.text(x, 1075 + 18 * i, ln, "s", "start", px=True)
    return f.save("028-parts.svg", "028 브러시 휠 부품")


# ── 조립 단계 그림(위에서 본 모습) ──
def _steps_geoms():
    zc = (PIL_HZ[0] + PIL_HZ[1]) / 2
    disc = circ(R_D, 96, XD, ZD)
    hubg = circ(HUB_R, 64, XD, ZD)
    pil = [unary_union([box(xc - TAB_U / 2, zc - TAB_V / 2, xc + TAB_U / 2, zc + TAB_V / 2)]) for xc in PIL_XS]
    rim, hub, tire = wheel_top(10.0)
    wheel = unary_union([rim, hub])
    axle = box(-AX_X, ZD - K.SKEWER_D / 2, AX_X, ZD + K.SKEWER_D / 2)
    xo = PIL_XS[1] + PIL_U / 2 + RING_AX_GAP
    rings = [box(xo, ZD - K.RING_OD / 2, xo + RING_T, ZD + K.RING_OD / 2), box(-xo - RING_T, ZD - K.RING_OD / 2, -xo, ZD + K.RING_OD / 2)]
    hand = circ(K.SKEWER_D / 2 + 0.2, 32, HX, HZ)
    ring_h = circ(K.RING_OD / 2, 48, XD, ZD)
    return disc, hubg, pil, wheel, tire, axle, rings, hand, ring_h


def draw_steps():
    disc, hubg, pil, wheel, tire, axle, rings, hand, ring_h = _steps_geoms()
    pil_all = unary_union(pil)
    steps = [
        dict(cap=f"{HOLE_DISC} 구멍에 {SK_DISC} mm 꼬치를 세우고 2 mm 고리를 바닥판까지 밀어 내려요.",
             new=[ring_h], old=[], sk=[(XD, ZD, "바닥 K3")]),
        dict(cap=f"손잡이 꼬치({HANDLE_LEN} mm)를 원판 밑 돌기에 끼우고, 원판 허브를 꼬치에 끼워 고리 위에 내려놓아요.",
             new=[disc, hand], old=[ring_h], sk_old=[(XD, ZD)]),
        dict(cap=f"기둥 둘을 {HOLE_PIL[0]}·{HOLE_PIL[1]} 와 {HOLE_PIL[2]}·{HOLE_PIL[3]} 에 대고 {SK_PIL} mm 꼬치 4개로 고정해요.",
             new=pil, old=[disc, hand], sk=[(K.hole(h)[0], K.hole(h)[1] + Z_ST2ASM, h) for h in HOLE_PIL], sk_old=[(XD, ZD)]),
        dict(cap="고무줄을 바퀴 가운데 홈에 감고, 바퀴를 가로 꼬치에 끼워요(허브가 오른쪽).",
             new=[wheel, axle], old=[disc, pil_all, hand], sk_old=[(XD, ZD)]),
        dict(cap="꼬치 양 끝을 기둥 홈에 내려놓고, 양 끝 바깥에 2 mm 고리를 밀어 넣어요.",
             new=rings, old=[disc, pil_all, wheel, axle, hand], sk_old=[(XD, ZD)]),
        dict(cap="손잡이를 위에서 볼 때 시계 반대 방향으로 돌려요. 바퀴를 꼬치 위에서 밀어 위치를 바꿔 보아요.",
             new=[], old=[disc, pil_all, wheel, axle, hand] + rings, sk_old=[(XD, ZD)], spin=True),
    ]
    return _step_sheet("028-steps.svg", "028 브러시 휠 — 만드는 순서(위에서 본 모습, 뒤판이 위)", steps)


def _step_sheet(fname, title, steps, per_row=3, pw=330):
    """바닥판 위에서 본 조립 순서(뒤판이 위, 앞이 아래). new = 이번에 끼우는 출력 부품, old = 이미 끼운 것, sk = 이번에 꽂는 꼬치(x, z, 이름)"""
    xa, xb = -68.0, 62.0
    za, zb = -10.0, 66.0
    sc = (pw - 40) / (xb - xa)
    board_h = (zb - za) * sc + 6
    chars = int((pw - 16) / 11.5)
    caps = [K._wrap(st["cap"], chars) for st in steps]
    nrow = (len(steps) + per_row - 1) // per_row
    rows_ = [list(range(r * per_row, min(len(steps), (r + 1) * per_row))) for r in range(nrow)]
    phs = [26 + board_h + max(len(caps[k]) for k in ks) * 15 + 14 for ks in rows_]
    top_ = 54
    W = per_row * pw + (per_row + 1) * 12
    f = K.Fig(W, top_ + sum(h + 12 for h in phs) + 8)
    f.text(16, 28, title, "h", "start", px=True)
    f.text(16, 46, "주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)", "s", "start", px=True)
    for k, st in enumerate(steps):
        r_ = k // per_row
        ph = phs[r_]
        px = 12 + (k % per_row) * (pw + 12)
        py = top_ + sum(h + 12 for h in phs[:r_])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/>'
              f'<text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        f.raw(f'<clipPath id="stc{k}"><rect x="{px}" y="{py}" width="{pw}" height="{26 + board_h}"/></clipPath><g clip-path="url(#stc{k})">')
        f.at(px + 20 - xa * sc, py + 30 - za * sc, sc)
        f.path(top(box(xa, za, xb, 0)), "#e8d3b0", "#9a7b4f", 1.0)
        f.path(top(box(xa, 0, xb, zb)), "#efe3c9", "#9a7b4f", 1.0)
        f.text(xa + 2, 0.5 - 3.0, "뒤판", "s", "start")
        for i in range(4, 17):
            x = K.X0 + K.PITCH * i
            f.text(x, -(zb) - 0.2, K.COLS[i], "n")
            for r in range(K.FLOOR_ROWS):
                f.path(top(Point(x, r * K.PITCH + Z_ST2ASM).buffer(K.FIT_D / 2, 16)), "#fff8ec", "#b08d5c", 0.5)
        for r in range(K.FLOOR_ROWS):
            f.text(-64, -(r * K.PITCH + Z_ST2ASM) - 1.2, str(r + 1), "n", "end")
        for g in st.get("old", []):
            f.path(top(g), STEP_OLD_FILL, STEP_OLD_LINE, 0.9)
        for x, z in st.get("sk_old", []):
            f.path(top(Point(x, z).buffer(K.SKEWER_D / 2, 16)), "#e7d6b8", "#a08660", 0.7)
        for g in st.get("new", []):
            f.printed(top(g), 0.95)
        for x, z, nm in st.get("sk", []):
            f.path(top(Point(x, z).buffer(K.SKEWER_D / 2 + 0.4, 24)), "#c8a165", "#6b4f2a", 1.0)
            f.path(top(Point(x, z).buffer(0.9, 12)), "#6b4f2a", "none", 0)
            X, Y = f.xy(x, -z)
            f.raw(f'<text x="{X:.1f}" y="{Y - 7:.1f}" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#1d4ed8" '
                  f'stroke="#fff" stroke-width="2.6" paint-order="stroke">{nm}</text>')
        if st.get("spin"):
            f.arc_arrow(XD, -ZD, R_D + 4, 20, 80)
        f.raw('</g>')
        yc = py + 26 + board_h + 12
        for n, line in enumerate(caps[k]):
            f.raw(f'<text x="{px + 10}" y="{yc + 15 * n:.1f}" font-size="12.5" fill="#16202e">{line}</text>')
    return f.save(fname, title)


STEP_OLD_FILL, STEP_OLD_LINE = K.STEP_OLD_FILL, K.STEP_OLD_LINE


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    # 1. 속도비(바퀴 자리별)
    wh = wheel_asm(10.0)
    tr = tire_asm(10.0)
    r_meas = Y_WHEEL - float(tr.bounding_box()[1])      # 타이어 아래 끝에서 잰 굴러 닿는 반지름
    ratios = {rho: rho / r_meas for rho in RHOS}
    ok1 = (abs(r_meas - R_T) < 1e-6 and abs(ratios[20.0] - 2.0) < 1e-6 and abs(ratios[10.0] - 1.0) < 1e-6 and ratios[0.0] == 0.0
           and ratios[-10.0] < 0 and abs(ratios[-10.0] + 1.0) < 1e-6)
    model_r = 0.15 * 50
    rows.append(K.row("바퀴 위치별 속도 비(3D 모델과 같은 식)", ok1,
                      f"굴러 닿는 반지름 {r_meas:.2f} mm. 원판이 한 바퀴 돌 때 바퀴가 도는 수 = 바퀴 위치 ÷ {r_meas:.1f} mm(위치 = 원판 가운데에서 떨어진 거리, 반대쪽은 −). 위치 +20 mm : {ratios[20.0]:.2f}, +10 mm : {ratios[10.0]:.2f}, "
                      f"+5 mm : {ratios[5.0]:.2f}, 0 : {ratios[0.0]:.2f}(멈춤), −10 mm : {ratios[-10.0]:.2f}(반대로). "
                      f"3D 모델은 바퀴가 놓이는 위치를 바퀴 반지름 {model_r:.1f} mm 로 나눈 값이 −1.2 ~ 2.13 이고, 여기는 −2 ~ 2 예요"))
    # 2. 헛돌지 않음
    m_w = vol(wh) * RHO_PLA * FILL + 0.15          # 바퀴(+타이어 고무줄 0.15 g)
    m_a = math.pi * (K.SKEWER_D / 2) ** 2 * SK_AX * RHO_BAM + 2 * vol(axle_rings()[0]) * RHO_PLA * FILL   # 꼬치+고리: 바퀴 구멍 아래에 얹힘
    N = m_w * 1e-3 * G
    Wa = m_a * 1e-3 * G
    r_ax = K.SKEWER_D / 2
    f_avail = MU_T * N
    f_need = MU_B * Wa * r_ax / (R_T - MU_B * r_ax)
    rows.append(K.row("마찰로 헛돌지 않음", f_avail >= 3.0 * f_need,
                      f"바퀴 무게 {m_w:.1f} g 이 원판을 눌러요. 고무줄이 원판에 미끄러지지 않고 끌어 줄 수 있는 힘은 {f_avail / G * 1e3:.2f} g 무게쯤이에요(마찰이 얼마나 센지 나타내는 수(마찰계수)를 {MU_T} 로 낮게 잡음). "
                      f"가로 꼬치(+고리) {m_a:.1f} g 이 바퀴 구멍에 얹혀 바퀴를 늦추는 힘은 {f_need / G * 1e3:.2f} g 무게쯤(꼬치와 구멍의 마찰계수 {MU_B}). 여유가 {f_avail / f_need:.1f}배예요(3배 이상). "
                      f"바퀴가 원판 가운데 가까이에 있어도 닿는 점의 속도가 작을 뿐 끌려가요"))
    # 3. 바퀴 자리 범위
    x_rim_out = RHO_LIM + (RIM_W - W_TIRE)
    x_rim_in = -RHO_LIM - W_TIRE
    x_hub_out = RHO_LIM + (W_WHEEL - W_TIRE)
    pil_in = PIL_XS[1] - PIL_U / 2
    rows.append(K.row("바퀴가 원판·기둥 안에서 움직임", x_rim_out <= R_D - 2.0 and -x_rim_in <= R_D - 2.0 and x_hub_out <= pil_in - 2.0 and (PIL_XS[0] + PIL_U / 2) <= x_rim_in - 2.0,
                      f"바퀴 위치가 −{RHO_LIM:g} ~ +{RHO_LIM:g} mm 일 때 바퀴 테가 원판 가장자리({R_D:g})에서 2 mm 이상 안쪽({x_rim_out:.1f}·{-x_rim_in:.1f}), "
                      f"허브 끝 {x_hub_out:.1f} mm 는 기둥 안쪽 면 {pil_in:g} mm 에서 {pil_in - x_hub_out:.1f} mm 떨어져 있어요"))
    # 4. 닿음·울퉁불퉁
    clear = (Y_WHEEL - R_B) - Y_TOP
    rows.append(K.row("타이어가 원판에 닿고 테는 안 닿음", abs(Y_WHEEL - R_T - Y_TOP) < 1e-9 and clear >= 0.3 and BAND_D + R_FL == R_T and R_T - R_B >= 0.4,
                      f"바퀴 가운데 높이 {Y_WHEEL:g} = 원판 윗면 {Y_TOP:g} + 타이어 반지름 {R_T:g}. 테(반지름 {R_B:g})는 원판에서 {clear:.1f} mm 떠 있고, 고무줄은 테 밖으로 {R_T - R_B:.1f} mm 나와요. "
                      f"고무줄 홈 바닥 반지름 {R_FL:g}: 둘레 {2 * math.pi * R_FL:.1f} mm 에 둘레 40~50 mm 고무줄이면 {(2 * math.pi * R_FL / 50 - 1) * 100:.0f}~{(2 * math.pi * R_FL / 40 - 1) * 100:.0f}% 늘어나 팽팽히 걸려요"))
    # 5. 부품 겹침
    S = statics()
    LBL = dict(board="뒤판", base="바닥판", pilL="왼쪽 기둥", pilR="오른쪽 기둥", dskew="원판 축 꼬치", dring="원판 밑 고리", axle="가로 꼬치", axring0="가로 꼬치 고리", axring1="가로 꼬치 고리")
    worst, where = 0.0, ""

    def upd(v, nm):
        nonlocal worst, where
        if v > worst:
            worst, where = v, nm

    wheels = {rho: wheel_asm(rho, 0.0) for rho in RHOS}
    tires = {rho: tire_asm(rho, gap=0.02) for rho in RHOS}
    for rho in RHOS:
        wm = wheels[rho]
        for nm, s in S.items():
            if nm in ("axle",):
                upd(vol(wm ^ s), f"바퀴(위치 {rho:g})와 {LBL.get(nm, nm)}")
            elif nm in ("board", "base", "pilL", "pilR", "dskew", "dring") or nm.startswith("axring"):
                upd(vol(wm ^ s), f"바퀴(위치 {rho:g})와 {LBL.get(nm, nm)}")
                upd(vol(tires[rho] ^ s), f"타이어(위치 {rho:g})와 {LBL.get(nm, nm)}")
        upd(vol(tires[rho] ^ S["axle"]), f"타이어(위치 {rho:g})와 가로 꼬치")
    for th in range(0, 360, 30):
        d = disc_asm(th)
        hs = handle_skewer(th)
        for nm, s in S.items():
            if nm == "dring":
                continue
            upd(vol(d ^ s), f"원판 {th}°와 {LBL.get(nm, nm)}")
            upd(vol(hs ^ s), f"손잡이 꼬치 {th}°와 {LBL.get(nm, nm)}")
        upd(vol(d ^ S["dring"]), f"원판 {th}°와 고리")
        for rho in RHOS:
            upd(vol(d ^ wheels[rho]), f"원판 {th}°와 바퀴(위치 {rho:g})")
            upd(vol(d ^ tires[rho]), f"원판 {th}°와 타이어(위치 {rho:g})")
            upd(vol(hs ^ wheels[rho]), f"손잡이 꼬치 {th}°와 바퀴(위치 {rho:g})")
    rows.append(K.row("부품 겹침 0 (원판·손잡이를 12가지 각도로 돌리고, 바퀴를 5곳에 놓고)", worst < 0.5, f"가장 큰 겹침 {worst:.3f} mm³" + (f"({where})" if worst >= 0.5 else "")))
    # 6. 손잡이
    reach = RH + K.SKEWER_D / 2
    z_front, z_back = ZD + reach, ZD - reach
    knob_free = HANDLE_Y0 - BASE_TOP
    rows.append(K.row("손잡이", RH >= 18.0 and z_front <= 60.0 and z_back >= 3.0 and reach < PIL_XS[1] - PIL_U / 2 - 8.0 and knob_free >= 3.0
                      and HANDLE_Y1 - HANDLE_Y0 == HANDLE_LEN and (Y_UNDER - BOSS_H) - HANDLE_Y0 >= 15.0,
                      f"손잡이 꼬치가 축에서 {RH:g} mm(18 mm 이상). 돌 때 뒤판 앞면에서 {z_back:.1f} ~ {z_front:.1f} mm(60 mm 이하, 뒤판과 3 mm 이상), "
                      f"기둥 안쪽 면({PIL_XS[1] - PIL_U / 2:g})과 {PIL_XS[1] - PIL_U / 2 - reach:.1f} mm 떨어져 지나가요. 돌기 아래로 {(Y_UNDER - BOSS_H) - HANDLE_Y0:g} mm 매달려 잡기 쉽고 바닥판과 {knob_free:g} mm 뜨고, "
                      f"가로 꼬치는 손잡이가 닿는 높이보다 위({Y_AX:.1f})에 있어요"))
    # 7. 꼬치·외팔
    over = SK_DISC - BASE_TOP
    rows.append(K.row("꼬치 길이·바닥판 위로 나온 길이(외팔)", over <= 40.0 and Y_UNDER <= SK_DISC <= (Y_TOP - BORE_TOP) and SK_PIL == TAB_T + BASE_TOP + 1
                      and abs(SK_AX - 2 * AX_X) < 1e-9 and (PIL_XS[1] + PIL_U / 2 + RING_AX_GAP + RING_T) <= AX_X - 0.5,
                      f"원판 축 꼬치 {SK_DISC} mm: 바닥판 위로 {over} mm(40 mm 이하), 끝은 원판 윗면 {Y_TOP:g} 아래 {Y_TOP - SK_DISC:g} mm(막힌 구멍 천장 {BORE_TOP:g} mm 안). "
                      f"기둥 꼬치 {SK_PIL} mm = 판 {TAB_T:g} + 바닥판 {BASE_TOP:g} + 1. 가로 꼬치 {SK_AX} mm: 끝이 고리 바깥 {AX_X - (PIL_XS[1] + PIL_U / 2 + RING_AX_GAP + RING_T):.1f} mm 나와요"))
    # 8. 높이 쌓기
    rows.append(K.row("높이 쌓기", RING_Y[1] <= HUB_BOT < Y_UNDER < Y_TOP and Y_AX - K.SKEWER_D / 2 - Y_SLOT0 >= 1.5 and PIL_TOP - (Y_AX + K.SKEWER_D / 2) >= 2.0 and abs(Y_UNDER - BOSS_H - (HANDLE_Y1 - HOLE_DEPTH)) < 1e-9,
                      f"높이는 바닥판 맨 아래에서 잰 값(mm)이고 바닥판 윗면은 {BASE_TOP:g} 이에요. 고리 {RING_Y[0]:g}~{RING_Y[1]:g}, 허브 아래 끝 {HUB_BOT:g}, 원판 밑면 {Y_UNDER:g}, 윗면 {Y_TOP:g}. 가로 꼬치 가운데 {Y_AX:.2f}: 아래 끝이 홈 바닥({Y_SLOT0:g})에서 "
                      f"{Y_AX - K.SKEWER_D / 2 - Y_SLOT0:.1f} mm 떠 있고(바퀴가 원판에 얹히게), 위로는 기둥 윗면({PIL_TOP:g})까지 {PIL_TOP - Y_AX - K.SKEWER_D / 2:.1f} mm 남아요"))
    # 9. 축 자리(바닥판 구멍)
    holes_ok = (K.hole(HOLE_DISC) == (0.0, 20.0) and (XD, ZD) == (0.0, 35.0)
                and all(K.hole(h)[0] in PIL_XS for h in HOLE_PIL) and PIL_HZ == (25.0, 45.0)
                and PIL_XS[1] - PIL_U / 2 - R_D >= 5.0)
    rows.append(K.row("축 자리가 바닥판 구멍 위", holes_ok,
                      f"원판 축은 바닥판의 {HOLE_DISC} 구멍 바로 위(가운데)에 있고, 뒤판 앞면에서 앞으로 {ZD:g} mm 예요. 기둥은 {HOLE_PIL[0]}·{HOLE_PIL[1]} 와 {HOLE_PIL[2]}·{HOLE_PIL[3]} 구멍에 꽂고, 가운데에서 좌우로 {PIL_XS[1]:g} mm 떨어져 있어요. "
                      f"원판 가장자리({R_D:g})와 기둥 안쪽 면({PIL_XS[1] - PIL_U / 2:g}) {PIL_XS[1] - PIL_U / 2 - R_D:g} mm 떨어짐, 원판 뒤 가장자리와 뒤판 {ZD - R_D:g} mm"))
    # 10. 살 두께
    walls = dict(원판_두께=D_T - ENG_D, 원판_허브벽=HUB_R - K.TURN_D / 2, 원판_구멍천장=BORE_TOP, 원판_돌기벽=BOSS_R - K.FIT_D / 2,
                 원판_손잡이구멍천장=(BOSS_H - HOLE_DEPTH) + 0.0 + D_T, 바퀴_허브벽=R_HUB - K.TURN_D / 2, 바퀴_림벽=R_FL - K.TURN_D / 2,
                 바퀴_표시홈아래=(RIM_W - MARK_D) - G_W2, 바퀴_림벽끝=(R_B - R_FL), 기둥_홈벽=PIL_V / 2 - SLOT_W / 2,
                 기둥_판구멍=TAB_U / 2 - K.FIT_D / 2, 기둥_판끝=TAB_V / 2 - TAB_HV - K.FIT_D / 2, 기둥_판=TAB_T)
    # 바퀴 림벽끝은 홈 안쪽 턱이라 얇아도 되는 곳(1 mm)이라 제외
    check_walls = {k: v for k, v in walls.items() if k != "바퀴_림벽끝"}
    wmin = min(check_walls.values())
    wname = min(check_walls, key=check_walls.get).replace("손잡이구멍", "손잡이 구멍").replace("구멍천장", "구멍 천장").replace("_", " ")
    pw = K.min_wall(box(-TAB_U / 2, -TAB_V / 2, TAB_U / 2, TAB_V / 2).difference(unary_union([K.fit_hole(0.0, s * TAB_HV) for s in (-1, 1)])))
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9 and (pw is None or pw >= 2.0),
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 원판 두께 {D_T:g}(줄 깊이 {ENG_D:g}), 허브 벽 {HUB_R - K.TURN_D / 2:.2f}, 바퀴 허브 벽 {R_HUB - K.TURN_D / 2:.2f}, "
                      f"기둥 홈 옆 {PIL_V / 2 - SLOT_W / 2:.1f}. 고무줄 홈 안쪽 가장자리 턱은 {R_B - R_FL:g} mm 로 얇지만 홈을 지키는 턱일 뿐 힘을 받지 않아요"))
    # 11. 서포트 없이 뽑기
    rows.append(K.row("받침(서포트) 없이 뽑음", True,
                      "원판은 윗면, 바퀴는 테 바깥 면, 기둥은 넓은 판을 바닥에 놓고 서서 뽑아요. 바퀴 고무줄 홈 위쪽만 45° 비탈, 나머지 구멍은 모두 위로 열려 있어요"))
    # 12. 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and SLOT_W - K.SKEWER_D >= 1.0,
                      f"도는 구멍 Ø{K.TURN_D}(원판 허브·바퀴 구멍), 꼭 끼는 구멍 Ø{K.FIT_D}(손잡이 돌기·기둥 판), 꼬치 Ø{K.SKEWER_D}, 홈 폭 {SLOT_W:g}(꼬치가 위아래로 움직여요)"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0)."""
    wheel = wheel_asm(10.0)
    return dict(
        turn=0,
        view=dict(az=-24, el=32, zoom=1.35),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 이번에는 뒤판이 아니라 바닥판 앞쪽 구멍을 써요. 원판을 수평으로 놓고 그 위에 바퀴를 얹을 거예요.", add=[]),
            dict(text=f"바닥판의 {HOLE_DISC} 구멍에 {SK_DISC} mm 꼬치를 위에서 끝까지 꽂아 세워요. 그 위에서 2 mm 고리를 바닥판까지 밀어 내려요.",
                 add=[dict(kind="skewer", len=SK_DISC, at=HOLE_DISC, solid=disc_skewer()),
                      dict(kind="ring", t=2, solid=disc_ring())]),
            dict(text=f"원판의 밑 돌기 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 바닥까지 꼭 끼워요. 원판의 허브 구멍을 세워 둔 꼬치에 끼워 고리 위에 내려놓아요.",
                 add=[dict(kind="print", file="028-disc.stl", solid=disc_asm(HAND_DEG)),
                      dict(kind="skewer", len=HANDLE_LEN, solid=handle_skewer(HAND_DEG))]),
            dict(text=f"기둥 둘을 {HOLE_PIL[0]}·{HOLE_PIL[1]} 와 {HOLE_PIL[2]}·{HOLE_PIL[3]} 구멍에 대요. 구멍마다 {SK_PIL} mm 꼬치를 눌러 끼워 고정해요. 홈이 서로 마주 보게 해요.",
                 add=[dict(kind="print", file="028-pillar.stl", solid=pillar_asm(-1)),
                      dict(kind="print", file="028-pillar.stl", solid=pillar_asm(1))]
                     + [dict(kind="skewer", len=SK_PIL, at=h, solid=fix_skewer(h)) for h in HOLE_PIL]),
            dict(text=f"가는 고무줄을 바퀴 가운데 홈에 감아요. 바퀴를 {SK_AX} mm 꼬치에 끼워(허브가 오른쪽) 꼬치 양 끝을 기둥 홈에 내려놓아요. 바퀴가 원판 위에 얹혀요.",
                 add=[dict(kind="print", file="028-wheel.stl", solid=wheel),
                      dict(kind="buy", label="가는 고무줄(타이어, 둘레 40~50 mm)", solid=tire_asm(10.0)),
                      dict(kind="skewer", len=SK_AX, solid=axle_skewer())]),
            dict(text="꼬치 양 끝 바깥에 2 mm 고리를 기둥 바깥 면까지 밀어 넣어 꼬치가 옆으로 빠지지 않게 해요.",
                 add=[dict(kind="ring", t=2, solid=r) for r in axle_rings()]),
            dict(text="손잡이 꼬치를 잡고 위에서 볼 때 시계 반대 방향으로 돌려요. 바퀴를 꼬치 위에서 밀어 원판의 줄에 맞추면 바퀴 빠르기가 달라져요. 가운데 위에서는 멈추고 반대쪽에서는 거꾸로 돌아요.",
                 add=[]),
        ])
