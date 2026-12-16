# 048 톱니 맞물림 클러치 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m048.ts, 설계표 docs/mm507-sheets/048.md 를 따라 만듦.
# 턱 클러치: 같은 꼬치(K5) 둘레에서 「구동 바퀴」(손잡이로 돌림, 뒷면에 턱 6개)와 「따라 도는 바퀴」(표시 막대가 달림, 앞면에 턱 6개)가
# 따로 돈다. 레버로 따라 도는 바퀴를 꼬치 따라 앞으로 5 mm 밀면 두 턱이 서로의 틈에 들어가 함께 돌고, 뒤로 당기면 빠져서 멈춘다.
#   · 레버는 바닥판 구멍(바닥 M1)에 세운 꼬치가 받침점이고, 위에서 보아 이 꼬치를 도는 납작한 막대다.
#     한쪽 끝(핀)이 따라 도는 바퀴의 둘레 홈에 걸려 앞뒤로 밀고(20 mm 쪽), 반대쪽 끝(손잡이, 40 mm 쪽)을 잡고 민다 → 지렛대 2 : 1.
#   · 걸림 턱: 레버 막대 밑에 홈(오목) 2개, 받침판(바닥 P1·Q1)에 혹(볼록) 1개 — 혹이 홈에 앉은 자리가 「뺀 자리」와 「물린 자리」다.
# 3D 모델은 가로 축에 피니언·기어·턱 반쪽이 있다. 여기서는 판 위에 세울 수 있게 구동 바퀴 하나로 줄이고(피니언·기어 비 1:5 는 뺌) 축은 앞뒤(꼬치)로 세웠다.
#
# 좌표(mm): 조립 좌표 — x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 = 0, 뒤판은 −6~0). 바닥판 구멍의 앞뒤 자리는 구멍 이름 z + 15.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 48
NAME = "톱니 맞물림 클러치"
MODEL = "m048"

DEG = math.pi / 180
ZB = -K.BOARD_FRONT                  # 바닥판 구멍 z → 조립 z (+15)

# ═════════════════ 치수 ═════════════════
HOLE_AX = "K5"                       # 바퀴 축 구멍
AX, AY = K.hole(HOLE_AX)             # (0, 60)
HOLE_PIV = "바닥 M1"                 # 레버 받침점 꼬치(바닥판)
PX, PZ_ = K.hole(HOLE_PIV)           # (20, 0)
PZ = PZ_ + ZB                        # 15
HOLE_PEGS = ("바닥 P1", "바닥 Q1")   # 받침판 못
PEG_XS = [K.hole(h)[0] for h in HOLE_PEGS]          # 50, 60
PEG_Z = K.hole(HOLE_PEGS[0])[1] + ZB                # 15

# 턱
NJ = 6                               # 턱 개수(둘레 한 바퀴에 6, 한 쪽이 60도 간격)
HJ = 4.0                             # 턱 높이(3 mm 이상)
CL = 0.3                             # 물렸을 때 턱 옆면 사이 틈(한쪽, 안쪽 반지름에서)
R_IN, R_OUT = 23.5, 29.0             # 턱 띠(안쪽·바깥 반지름)
C_TIP = 1.5                          # 턱 끝 비스듬한 면(45도, 서로 비껴도 미끄러져 들어가게)
H_HALF = 15.0 - 0.5 * math.degrees(CL / R_IN)          # 턱 반폭(도, 14.64): 마주 보는 턱과의 한쪽 틈이 안쪽 반지름에서 0.3 mm 가 되게

# 따라 도는 바퀴 F(컵 모양, 앞뒤로 미끄러짐)
TB = 5.0                             # 바닥판 두께
H_F = 24.0                           # 컵 전체 길이(뒤 → 턱 끝) = 꼬치 둘레 통(안내) 길이. 길수록 기울어 끼지 않아요
H_NOTCH = H_F - HJ                   # 턱 사이 바닥 높이(20)
R_BOSS = 7.0                         # 꼬치 둘레 통(안내) 반지름
ZG0, ZG1 = 7.6, 14.2                 # 둘레 홈(폭 6.6): 레버 핀이 들어가는 곳
R_G = 26.0                           # 홈 바닥 반지름(둘레 벽 안쪽 23.5 → 남는 벽 2.5)
G_LEDGE, G_STEP = 1.0, 0.5           # 홈 앞쪽 면: 1 mm 평평한 턱(핀이 미는 곳) + 0.5 mm 계단(45도, 받침 없이 뽑힘)
G_N = int(round((R_OUT - R_G - G_LEDGE) / G_STEP))   # 계단 4단
ZG_TOP = ZG1 + G_N * G_STEP          # 계단 맨 위(16.2)
PIN_R = 3.0                          # 레버 핀 반지름(지름 6, 홈 폭 6.6)
ZG_C = (ZG0 + ZG1) / 2               # 홈 가운데(8.9)
FIN_R0, FIN_R1 = 25.0, 37.0          # 표시 막대(F 바닥판 가장자리에서 바깥으로)

# 구동 바퀴 D
TD = 8.0                             # 두께
R_D = 31.0
HAND_R = 19.0                        # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 mm 이상)
HAND_BOSS = 4.9
HAND_LEN = 30                        # 손잡이 꼬치

# 앞뒤(z) 쌓기 — 뒤판 앞면이 0. 뒤 고리는 없어요: 뺀 자리에서 F 는 서 있으니 뒤판에 닿아도 괜찮고, 그 2 mm 를 통 길이에 썼어요.
Z_F0 = 0.3                           # F 가 가장 뒤일 때 F 뒷면(뺀 자리)
STROKE = 5.0                         # F 가 앞으로 가는 거리(뺀 자리 → 물린 자리)
GAP_OUT = 1.5                        # 뺀 자리에서 마주 보는 턱 끝 사이 틈
GAP_IN = 0.5                         # 물린 자리에서 턱 끝 ~ 마주 보는 바닥 틈
Z_D0 = Z_F0 + H_F + GAP_OUT + HJ     # D 뒷면(29.8)
Z_D1 = Z_D0 + TD                     # D 앞면(37.8)
Z_R4 = (Z_D1 + 0.4, Z_D1 + 0.4 + 4.0)  # 앞 고리 4 mm
SK_BACK = -8.0                       # 꼬치 뒤끝(뒤판 뒷면 뒤로 2)
SK_LEN = 55
SK_FRONT = SK_BACK + SK_LEN          # 47

# 레버(바닥판 위, 위에서 보아 받침점 둘레로 돎)
LV_Y0 = 12.0                         # 레버 막대 아랫면 높이(바닥판 8 + 고리 4)
LV_T = 4.0                           # 막대 두께
HUB_T = 10.0                         # 받침점 통 높이(꼬치 둘레 구멍 길이). 길수록 레버가 덜 흔들려요
SK_PIV = 30                          # 받침점 꼬치 길이
R_HUB = 7.5
D1 = 20.0                            # 받침점 ~ 핀(20 mm)
D2 = 40.0                            # 받침점 ~ 손잡이(40 mm)
BAR_W = 10.0
R_DIM = 38.0                         # 걸림 홈이 받침점에서 떨어진 거리
PAD_R0, PAD_R1 = 32.0, 44.0          # 걸림 홈을 담은 부채꼴 판
PIN_TOP_Y = AY - R_G - 0.3           # 핀 윗끝 높이(홈 바닥 0.3 아래)
KNOB_R = 4.5
KNOB_H = 16.0
TOP_RING_GAP = 2.5                   # 받침점 통 위 ~ 위 고리 사이(레버가 살짝 들릴 수 있게)

# 받침판(걸림 혹)
RAIL_T = 4.0
RAIL_X = (44.0, 66.0)
RAIL_Z = (6.0, 32.0)
BUMP_R0, BUMP_R1, BUMP_H = 3.0, 1.5, 1.2
DIM_R0, DIM_R1, DIM_D = 3.4, 1.9, 1.6      # 레버 밑 홈(원뿔 오목)

# 마찰로 끼임이 안 나는 한계(밀기 반지름 < 구멍 길이 / (2 × 마찰 0.35))
MU = 0.35


# ═════════════════ 레버 각 ═════════════════
Z_PIN0 = Z_F0 + ZG_C                 # 뺀 자리에서 핀 가운데 앞뒤 자리
Z_PIN1 = Z_PIN0 + STROKE


def phi_of(zpin):
    """핀이 앞뒤 zpin 에 있을 때 레버가 받침점 둘레로 돈 각(도, 손잡이가 앞으로 가면 +)"""
    return math.degrees(math.asin((PZ - zpin) / D1))


PHI_A, PHI_B = phi_of(Z_PIN0), phi_of(Z_PIN1)        # 뺀 자리, 물린 자리
ALPHA = PHI_A - PHI_B                                # 홈 두 개 사이 각
BUMP_X = PX + R_DIM * math.cos(PHI_A * DEG)
BUMP_Z = PZ + R_DIM * math.sin(PHI_A * DEG)


# ═════════════════ 도우미 ═════════════════
def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, n)


def ann(r0, r1, n=96):
    return circ(r1, n=n).difference(circ(r0, n=n))


def sector(r0, r1, a0, a1, n=32):
    """도넛 조각(각 a0~a1 도)"""
    pts = [(r1 * math.cos((a0 + (a1 - a0) * i / n) * DEG), r1 * math.sin((a0 + (a1 - a0) * i / n) * DEG)) for i in range(n + 1)]
    pts += [(r0 * math.cos((a1 - (a1 - a0) * i / n) * DEG), r0 * math.sin((a1 - (a1 - a0) * i / n) * DEG)) for i in range(n + 1)]
    return Polygon(pts).buffer(0)


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cyl_y(x, z, y0, y1, r, seg=48):
    """위아래(y) 원기둥"""
    return mf.Manifold.cylinder(y1 - y0, r, r, seg).transform([[1, 0, 0, x], [0, 0, 1, y0], [0, -1, 0, z]])


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def vol(m):
    return float(m.volume())


def ymir(g):
    """레버·받침판은 (가로, 앞뒤) 평면을 앞뒤 부호를 뒤집어 뽑는 자세(y = −앞뒤)로 만든다"""
    return affinity.scale(g, 1.0, -1.0, origin=(0, 0))


def up_to_world(m, y0, tx=0.0, tz=0.0):
    """뽑는 자세(가로 X, 세로 Y = −앞뒤, 높이 Z) → 조립 좌표(x = X, y = Z + y0, z = −Y)"""
    return m.transform([[1, 0, 0, tx], [0, 0, 1, y0], [0, -1, 0, tz]])


# ═════════════════ 턱 ═════════════════
def _wedge(a0, a1, r=60.0):
    """가운데에서 뻗은 부채꼴(각 a0~a1 도). 띠(ann)와 겹쳐 턱을 만들면 둥근 면이 띠와 같은 점으로 나뉘어 STL 이 물샐틈없어요"""
    n = max(2, int(abs(a1 - a0) / 2) + 1)
    return Polygon([(0.0, 0.0)] + [(r * math.cos((a0 + (a1 - a0) * i / n) * DEG), r * math.sin((a0 + (a1 - a0) * i / n) * DEG)) for i in range(n + 1)])


def jaw_ring(c0, z0):
    """턱 6개(띠 R_IN~R_OUT, 높이 HJ, 위 C_TIP 는 비스듬히). 가운데 각 c0 + 60k"""
    steps = 6
    full = HJ - C_TIP
    band = ann(R_IN, R_OUT)

    def jaws(red):
        return band.intersection(unary_union([_wedge(c0 + 60 * k - H_HALF + red, c0 + 60 * k + H_HALF - red) for k in range(NJ)]))
    lay = [(jaws(0.0), z0 - 0.01, z0 + full)]
    for i in range(steps):
        red = math.degrees(C_TIP * (i + 1) / steps / R_IN)
        lay.append((jaws(red), z0 + full + C_TIP * i / steps - 0.01, z0 + full + C_TIP * (i + 1) / steps))
    return K.layers(lay)


# ═════════════════ 따라 도는 바퀴 F ═════════════════
def f_windows():
    """바닥판 창 5개(바퀴살 사이): 안 R 10, 밖 R 21.5"""
    return unary_union([sector(10.0, 21.5, 72 * k + 12, 72 * k + 60) for k in range(5)])


def f_fin():
    """표시 막대(위쪽을 가리킴)"""
    return Polygon([(-4.5, FIN_R0), (4.5, FIN_R0), (1.8, FIN_R1), (-1.8, FIN_R1)])


def f_disk2d():
    d = circ(R_OUT).difference(f_windows()).difference(K.turn_hole())
    return unary_union([d, f_fin()]).difference(K.turn_hole())


def f_groove():
    """둘레 홈: 바닥 반지름 R_G, 폭 ZG0~ZG1. 앞쪽 면은 1 mm 평평한 턱(핀이 곧게 미는 곳) 뒤 0.5 mm 계단(45도)이라 받침 없이 뽑혀요"""
    out = R_OUT + 1.0
    m = K.prism(ann(R_G, out), ZG0, ZG1)
    for k in range(1, G_N + 1):
        m = m + K.prism(ann(R_G + G_LEDGE + (k - 1) * G_STEP, out), ZG1 - 0.01, ZG1 + k * G_STEP)
    return m


def _groove_profile(sgn=1.0):
    """옆 단면 그림용 홈 모양(가로 = 앞뒤, 세로 = 반지름)"""
    pts = [(ZG0, R_OUT), (ZG0, R_G), (ZG1, R_G), (ZG1, R_G + G_LEDGE)]
    for k in range(1, G_N + 1):
        pts += [(ZG1 + k * G_STEP, R_G + G_LEDGE + (k - 1) * G_STEP), (ZG1 + k * G_STEP, R_G + G_LEDGE + k * G_STEP)]
    pts[-1] = (pts[-1][0], R_OUT)
    return [(z, sgn * r) for z, r in pts]


@lru_cache(None)
def follower_make():
    # 벽·통은 바닥판 속(TB − 1)에서 시작해요: 밑면(출력판에 닿는 면)이 바닥판 한 장이라 STL 이 물샐틈없어요
    wall = K.prism(ann(R_IN, R_OUT), TB - 1.0, H_NOTCH)
    disk = K.prism(f_disk2d(), 0, TB)
    boss = K.prism(circ(R_BOSS).difference(K.turn_hole()), TB - 1.0, H_F)
    m = wall + disk + boss + jaw_ring(30.0, H_NOTCH)
    m = m - f_groove()
    return m


# ═════════════════ 구동 바퀴 D ═════════════════
HAND_ANG = 90.0                      # 뽑는 자세(앞면이 아래)에서 손잡이 구멍 방향


def d_hand_xy():
    return (HAND_R * math.cos(HAND_ANG * DEG), HAND_R * math.sin(HAND_ANG * DEG))


def d_windows():
    """바퀴살 창 5개(안 R 11, 밖 R 21). 손잡이 구멍 둘레(반지름 HAND_BOSS)는 남긴다"""
    hx, hy = d_hand_xy()
    w = unary_union([sector(11.0, 21.0, HAND_ANG + 72 * k + 12, HAND_ANG + 72 * k + 60) for k in range(5)])
    return w.difference(circ(HAND_BOSS, hx, hy))


def d_plan():
    hx, hy = d_hand_xy()
    return circ(R_D).difference(d_windows()).difference(K.turn_hole()).difference(K.fit_hole(hx, hy))


@lru_cache(None)
def drive_make():
    return K.prism(d_plan(), 0, TD) + jaw_ring(0.0, TD)


# ═════════════════ 레버 ═════════════════
def lv_plan():
    """레버 막대 평면(레버 안 좌표: 가로 lx = 받침점에서 핀 반대쪽 +, 앞뒤 lz 는 위로 뒤집지 않은 값)"""
    hub = circ(R_HUB)
    bar = LineString([(-D1 - 5.5, 0), (D2 + 6.0, 0)]).buffer(BAR_W / 2, 32, cap_style=1)
    pad = sector(PAD_R0, PAD_R1, -10.0, ALPHA + 10.0)
    return unary_union([hub, bar, pad])


def dimple_centers():
    return [(R_DIM, 0.0), (R_DIM * math.cos(ALPHA * DEG), R_DIM * math.sin(ALPHA * DEG))]


@lru_cache(None)
def lever_make():
    plan = ymir(lv_plan())
    m = K.prism(plan, 0, LV_T) + K.prism(circ(R_HUB), LV_T - 0.01, HUB_T)
    m = m + cyl_z(-D1, 0.0, LV_T - 0.01, PIN_TOP_Y - LV_Y0, PIN_R, 48)
    m = m + cyl_z(D2, 0.0, LV_T - 0.01, LV_T + KNOB_H, KNOB_R, 48)
    m = m - K.prism(K.turn_hole(), -1, HUB_T + 1)
    for lx, lz in dimple_centers():
        cone = mf.Manifold.cylinder(DIM_D + 0.01, DIM_R0, DIM_R1, 48).translate((lx, -lz, -0.01))
        m = m - cone
    return m


def lever_world(phi_deg, tilt=0.0):
    """레버를 받침점 둘레로 phi 도 돌린 자세(조립 좌표). tilt = 손잡이를 들어 올린 기울기(도)"""
    m = lever_make()
    if tilt:
        # 받침점 통 밑의 핀 쪽 가장자리(아래 고리 바깥 끝, x −5)를 축으로 들리고, 통 가운데 높이는 꼬치 위에 머물러요
        m = m.translate((5.0, 0, 0)).rotate((0, -tilt, 0)).translate((-5.0, 0, 0))
        t = math.radians(tilt)
        cx = -5.0 + 5.0 * math.cos(t) - (HUB_T / 2) * math.sin(t)     # 통 가운데 높이 점이 옮겨 간 가로 자리
        m = m.translate((-cx, 0, 0))
    m = m.rotate((0, 0, -phi_deg))
    return up_to_world(m, LV_Y0, PX, PZ)


# ═════════════════ 받침판(걸림 혹) ═════════════════
def rail_plan_world():
    g = box(RAIL_X[0], RAIL_Z[0], RAIL_X[1], RAIL_Z[1])
    return g.difference(unary_union([K.fit_hole(PEG_XS[0], PEG_Z), K.fit_hole(PEG_XS[1], PEG_Z)]))


@lru_cache(None)
def rail_make():
    m = K.prism(ymir(rail_plan_world()), 0, RAIL_T)
    bump = mf.Manifold.cylinder(BUMP_H, BUMP_R0, BUMP_R1, 48).translate((BUMP_X, -BUMP_Z, RAIL_T - 0.01))
    return m + bump


def rail_world():
    return up_to_world(rail_make(), K.BASE_TOP)


# ═════════════════ 조립 입체 ═════════════════
def f_world(s, psi=0.0):
    """F: s = 0 뺀 자리, 1 물린 자리. psi = 도는 각(도)"""
    return follower_make().rotate((0, 0, psi)).translate((AX, AY, Z_F0 + STROKE * s))


def d_world(psi=0.0):
    return drive_make().rotate((180, 0, 0)).rotate((0, 0, psi)).translate((AX, AY, Z_D1))


def d_hand_world(psi=0.0):
    """손잡이 꼬치 가운데(조립 x, y)"""
    hx, hy = d_hand_xy()
    hy = -hy                                          # 앞면이 아래 → 위아래 뒤집힘
    c, s_ = math.cos(psi * DEG), math.sin(psi * DEG)
    return (AX + hx * c - hy * s_, AY + hx * s_ + hy * c)


def ring_w(x, y, z0, t):
    return cyl_z(x, y, z0, z0 + t, K.RING_OD / 2) - cyl_z(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2)


def ring_y(x, z, y0, t):
    return cyl_y(x, z, y0, y0 + t, K.RING_OD / 2) - cyl_y(x, z, y0 - 1, y0 + t + 1, K.RING_D / 2)


PIV_TOP_RING_Y = LV_Y0 + HUB_T + TOP_RING_GAP        # 24.5


def pieces(s=0.0, psi_d=0.0, psi_f=None, lever_tilt=0.0, lever_extra=None):
    """검사용 조립 입체 목록(이름 → 입체). 모두 뒤판 앞면이 z = 0"""
    if psi_f is None:
        psi_f = psi_d
    zpin = Z_PIN0 + STROKE * s
    phi = phi_of(zpin)
    hx, hy = d_hand_world(psi_d)
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0) - cyl_z(AX, AY, -K.BOARD_T - 1, 1, K.FIT_D / 2)
    base = bx(-120, 120, 0, K.BASE_TOP, -33, 63)
    for x, z in [(PX, PZ)] + [(px, PEG_Z) for px in PEG_XS]:
        base = base - cyl_y(x, z, -1, K.BASE_TOP + 1, K.FIT_D / 2)
    out = dict(
        board=board, base=base,
        skewer=cyl_z(AX, AY, SK_BACK, SK_FRONT, K.SKEWER_D / 2),
        ring_front=ring_w(AX, AY, Z_R4[0], 4.0),
        F=f_world(s, psi_f), D=d_world(psi_d),
        handle=cyl_z(hx, hy, Z_D0, Z_D0 + HAND_LEN, K.SKEWER_D / 2),
        lever=lever_world(phi, lever_tilt),
        piv_skewer=cyl_y(PX, PZ, 0.0, float(SK_PIV), K.SKEWER_D / 2),
        piv_ring_low=ring_y(PX, PZ, K.BASE_TOP, 4.0),
        piv_ring_top=ring_y(PX, PZ, PIV_TOP_RING_Y, 2.0),
        rail=rail_world(),
        peg1=cyl_y(PEG_XS[0], PEG_Z, 0.0, 10.0, K.SKEWER_D / 2),
        peg2=cyl_y(PEG_XS[1], PEG_Z, 0.0, 10.0, K.SKEWER_D / 2),
    )
    return out


PARTS = [
    dict(file="048-follower.stl", label="따라 도는 바퀴 (컵 모양 통 + 턱 6개 + 둘레 홈 + 표시 막대, 한 몸)", count=1, make=follower_make,
         pose="바닥판(표시 막대 달린 쪽)이 아래, 턱이 위로 서게 뽑아요. 받침은 필요 없어요"),
    dict(file="048-drive.stl", label="구동 바퀴 (턱 6개 + 손잡이 꼬치 구멍)", count=1, make=drive_make,
         pose="평평한 앞면이 아래, 턱이 위로 서게 뽑아요. 받침은 필요 없어요"),
    dict(file="048-lever.stl", label="레버 (막대 + 핀 + 손잡이 기둥 + 밑면의 작은 홈 2개)", count=1, make=lever_make,
         pose="막대를 납작하게 눕히고 핀·기둥이 위로 서게 뽑아요. 받침은 필요 없어요"),
    dict(file="048-rail.stl", label="걸림 받침판 (혹 1개, 못 꼬치 구멍 2개)", count=1, make=rail_make,
         pose="납작하게 놓고 혹이 위로 오게 뽑아요. 받침은 필요 없어요"),
]

SKEWERS = [
    dict(len=SK_LEN, count=1, use="바퀴 축(뒤로 2 mm 나오게, 앞쪽에 고리)", at=[HOLE_AX]),
    dict(len=HAND_LEN, count=1, use="손잡이(구동 바퀴 가장자리 구멍에 뒷면과 같게 꽂음)", at=[]),
    dict(len=SK_PIV, count=1, use="레버 받침점(바닥판 밑에서 밀어 올림, 밑면과 같게)", at=[HOLE_PIV]),
    dict(len=10, count=2, use="걸림 받침판 못(바닥판 구멍에 세움, 밑면과 같게)", at=list(HOLE_PEGS)),
]
RINGS = {2: 1, 4: 2}
BUY = []


# ═════════════════ 검사 ═════════════════
def _worst_overlap(pcs, skip=(("board", "base"),)):
    """조립 입체 사이 겹친 부피 최대(세제곱 mm)와 그 쌍"""
    import itertools
    worst, who = 0.0, ""
    for a, b in itertools.combinations(list(pcs), 2):
        if (a, b) in skip or (b, a) in skip:
            continue
        A, B = pcs[a], pcs[b]
        ba, bb = A.bounding_box(), B.bounding_box()
        if any(ba[i] > bb[i + 3] or bb[i] > ba[i + 3] for i in range(3)):
            continue
        v = float((A ^ B).volume())
        if v > worst:
            worst, who = v, f"{a}-{b}"
    return worst, who


def _gap(a, b, search=4.0):
    return float(a.min_gap(b, search))


def _lever_tilt_need():
    """혹(높이 BUMP_H)을 넘을 때 레버 손잡이 쪽이 드는 기울기(도). 받침점 통이 고리 위에 얹힌 바깥 끝(고리 반지름 5)을 축으로"""
    arm = R_DIM + K.RING_OD / 2
    return math.degrees(math.atan2(BUMP_H, arm))


def _lever_tilt_allow():
    """받침점 통(길이 HUB_T)이 꼬치 둘레에서 기울 수 있는 각(도)"""
    return math.degrees(math.atan2(K.TURN_D - K.SKEWER_D, HUB_T))


def _slot_state():
    """홈 2개가 혹 한 점에 번갈아 앉는지: 뺀 자리·물린 자리에서 홈 가운데와 혹 사이 거리(mm)"""
    out = []
    for (lx, lz), phi in zip(dimple_centers(), (PHI_A, PHI_B)):
        c, s_ = math.cos(phi * DEG), math.sin(phi * DEG)
        wx, wz = PX + lx * c - lz * s_, PZ + lx * s_ + lz * c
        out.append(math.hypot(wx - BUMP_X, wz - BUMP_Z))
    return out


def _overhang(m, dz=0.2, lim=1.05):
    """뽑는 자세 입체를 dz 마다 잘라, 바로 아래 층보다 lim mm 넘게 공중에 뜬 넓이의 가장 큰 값(제곱 mm)"""
    top = float(m.bounding_box()[5])
    prev = None
    worst = 0.0
    z = 0.1
    while z < top:
        cur = K.D.man_slice(m, z)
        if prev is not None and not cur.is_empty:
            worst = max(worst, float(cur.difference(prev.buffer(lim, 16)).area))
        prev = cur
        z += dz
    return worst


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def check():
    rows = []
    ax_ok = K.name_of(AX, AY) == HOLE_AX
    pv, p1, p2 = K.hole(HOLE_PIV), K.hole(HOLE_PEGS[0]), K.hole(HOLE_PEGS[1])
    holes_ok = pv == (PX, PZ_) and 0 <= pv[1] <= 40 and p1[1] == p2[1] == PZ_ and abs(p2[0] - p1[0] - K.PITCH) < 1e-9 and abs(PX % K.PITCH) < 1e-9
    rows.append(K.row("꼬치 자리가 구멍 위(바퀴 축 K5, 바닥판 구멍 M1·P1·Q1)", ax_ok and holes_ok,
                      f"바퀴 축 {HOLE_AX}, 받침점 {HOLE_PIV}, 받침판 못 {HOLE_PEGS[0]}·{HOLE_PEGS[1]}"))

    # ── 턱 ──
    tip_gap = CL
    ang_play = 2 * (30.0 - 2 * H_HALF)                      # 한 틈에서 좌우로 흔들릴 수 있는 각(양쪽 합 = 30 − 2H 의 두 배)
    play_in = ang_play * DEG * R_IN
    play_out = ang_play * DEG * R_OUT
    rows.append(K.row("턱 높이 3 mm 이상, 한 바퀴 6개, 띠 폭", HJ >= 3.0 and NJ == 6 and R_OUT - R_IN >= 4.0,
                      f"높이 {HJ:g} mm, 6개(60도 간격), 띠 폭 {R_OUT - R_IN:g} mm(안쪽 반지름 {R_IN:g}, 바깥 {R_OUT:g}), 끝 {C_TIP:g} mm 는 비스듬히 깎음"))
    pcs_in = pieces(1.0, 0.0)
    gap_side = _gap(pcs_in["F"], pcs_in["D"])
    # 틈 한쪽: 마주 보는 턱 옆면 사이 안쪽 반지름에서 0.3 mm
    side_clear = math.radians(30.0 - 2 * H_HALF) * R_IN
    rows.append(K.row("물렸을 때 턱 옆면 틈 한쪽 0.3 mm, 노는 각", abs(side_clear - CL) < 0.01 and gap_side >= 0.29,
                      f"옆면 틈 한쪽 {side_clear:.2f} mm(안쪽), 가장 가까운 두 면 {gap_side:.2f} mm, 노는 각 {ang_play:.2f}도 "
                      f"(바깥에서 잰 놀이 {play_out:.2f} mm, 안쪽 {play_in:.2f} mm)"))
    # 물렸을 때 겹침: 놀이 안의 각들, 여러 구동 각
    worst_in, who_in = 0.0, ""
    for psi in (0.0, 13.0, 47.0, 90.0, 201.0, 305.0):
        for off in (-0.55, 0.0, 0.55):
            pc = pieces(1.0, psi, psi_f=psi + off)
            v = float((pc["F"] ^ pc["D"]).volume())
            if v > worst_in:
                worst_in, who_in = v, f"{psi}도 + {off}"
    pc_over = pieces(1.0, 0.0, psi_f=ang_play / 2 + 0.6)
    v_over = float((pc_over["F"] ^ pc_over["D"]).volume())
    rows.append(K.row("물렸을 때 턱이 서로 겹치지 않음(구동 각 여러 가지, 놀이 안의 각)", worst_in < 1e-3 and v_over > 1.0,
                      f"겹친 부피 최대 {worst_in:.4f} 세제곱 mm(자세 18개). 놀이 {ang_play / 2:.2f}도를 넘으면 닿아 힘이 전해져요(겹침 {v_over:.0f} 세제곱 mm)"))
    # 밀려 들어가는 동안
    worst_mv = 0.0
    for sv in np.linspace(0.0, 1.0, 11):
        pc = pieces(float(sv), 20.0, psi_f=20.0)
        worst_mv = max(worst_mv, float((pc["F"] ^ pc["D"]).volume()))
    # 뺀 자리: 어떤 각에서도 안 겹치고 틈이 있음
    worst_out, gap_out = 0.0, 1e9
    for off in np.arange(0.0, 60.0, 7.5):
        pc = pieces(0.0, 0.0, psi_f=float(off))
        worst_out = max(worst_out, float((pc["F"] ^ pc["D"]).volume()))
        gap_out = min(gap_out, _gap(pc["F"], pc["D"], 6.0))
    rows.append(K.row("뺀 자리: 턱 끝 사이 틈, 어느 각에서도 안 겹침 · 들어가는 동안 겹침 0", worst_out < 1e-3 and gap_out >= GAP_OUT - 0.01 and worst_mv < 1e-3,
                      f"턱 끝 사이 {gap_out:.2f} mm(설계 {GAP_OUT:g}), 겹침 {worst_out:.3f} 세제곱 mm(각 8가지), 들어가는 11자세 겹침 {worst_mv:.3f} 세제곱 mm"))
    # 물린 자리에서 턱 끝 ~ 바닥
    tip_floor = Z_D0 - (Z_F0 + STROKE + H_F)
    floor_tip = (Z_D0 - HJ) - (Z_F0 + STROKE + H_NOTCH)
    rows.append(K.row("물린 자리: 턱 끝과 마주 보는 바닥 사이 틈", abs(tip_floor - GAP_IN) < 1e-9 and abs(floor_tip - GAP_IN) < 1e-9,
                      f"따라 도는 바퀴 턱 끝 ~ 구동 바퀴 바닥 {tip_floor:.2f} mm, 구동 바퀴 턱 끝 ~ 따라 도는 바퀴 바닥 {floor_tip:.2f} mm, 높이 {HJ:g} mm 턱 가운데 {HJ - tip_floor:.1f} mm 가 서로 겹쳐 들어가요"))

    # ── 레버 ──
    h_a = PZ + D2 * math.sin(PHI_A * DEG)
    h_b = PZ + D2 * math.sin(PHI_B * DEG)
    hand_move = h_a - h_b
    pin_move = (PZ - D1 * math.sin(PHI_B * DEG)) - (PZ - D1 * math.sin(PHI_A * DEG))
    rows.append(K.row("레버가 따라 도는 바퀴를 미는 거리 5 mm, 지렛대 비 2배", abs(pin_move - STROKE) < 1e-6 and abs(D2 / D1 - 2.0) < 1e-9,
                      f"핀(받침점에서 {D1:g} mm)이 {pin_move:.2f} mm 가고 손잡이 기둥(받침점에서 {D2:g} mm)은 {hand_move:.1f} mm 가요. 손은 {D2 / D1:g}배 움직이고 "
                      f"핀에는 손 힘의 {D2 / D1:g}배가 실려요. 레버가 도는 각 {PHI_A:.1f}도(뺀 자리) ~ {PHI_B:.1f}도(물린 자리), 모두 {PHI_A - PHI_B:.1f}도"))
    pin_clear = (ZG1 - ZG0 - 2 * PIN_R) / 2
    pen = (K.BASE_TOP - 8) + (AY - R_G - 0.3) - (AY - R_OUT)
    rows.append(K.row("핀이 둘레 홈에 맞음(홈 폭, 핀 윗끝 ~ 홈 바닥)", abs(pin_clear - 0.3) < 1e-9 and pen >= 2.0,
                      f"홈 폭 {ZG1 - ZG0:.1f} mm, 핀 지름 {2 * PIN_R:g} mm(한쪽 {pin_clear:.1f}), 핀이 홈 안으로 {pen:.1f} mm 들어가고 홈 바닥과 0.3 mm 떨어져요"))
    sl = _slot_state()
    need, allow = _lever_tilt_need(), _lever_tilt_allow()
    rows.append(K.row("걸림 턱: 혹 1개가 뺀 자리·물린 자리에서 레버 밑 홈에 앉음", max(sl) < 0.01 and DIM_D > BUMP_H and DIM_R0 > BUMP_R0 and need < allow,
                      f"혹 높이 {BUMP_H:g} mm, 홈 깊이 {DIM_D:g} mm, 홈 두 개 사이 {2 * R_DIM * math.sin(math.radians(ALPHA) / 2):.1f} mm(받침점에서 {R_DIM:g} mm). "
                      f"앉는 자리 어긋남 {max(sl):.3f} mm. 넘을 때 레버가 {need:.1f}도 기울고 받침점 통은 {allow:.1f}도까지 기울어요. "
                      "혹에서 레버를 누르는 것은 레버 무게뿐이라 딸깍 하는 느낌은 약하지만, 레버가 저절로 움직이지 않게 잡아 줘요"))
    lag = (PIN_TOP_Y - LV_Y0) * math.tan(allow * DEG)
    rows.append(K.row("레버가 덜 흔들림: 받침점 통이 꼬치 둘레에서 기울어도 핀 끝이 1 mm 안쪽으로만 움직임", lag <= 1.0 and HUB_T >= 8.0,
                      f"받침점 통 길이 {HUB_T:g} mm(꼬치와 구멍 틈 {K.TURN_D - K.SKEWER_D:.1f} mm) → 레버가 {allow:.1f}도까지 기울어 핀 끝이 앞뒤로 {lag:.2f} mm 비켜요. "
                      f"핀이 미는 {STROKE:g} mm 중 {STROKE - lag:.1f} mm 이상은 따라 도는 바퀴를 움직여요"))

    # ── 입체 겹침(여러 자세) ──
    worst, who, n = 0.0, "", 0
    for sv, psi, tilt in [(0, 0, 0), (0, 37, 0), (1, 0, 0), (1, 60, 0), (1, 211, 0), (1, 195, 0), (0, 225, 0), (0.5, 0, 1.75), (0.5, 213, 1.75), (0.5, 33, 1.75), (0.25, 120, 1.75), (0.75, 7, 1.75)]:
        pc = pieces(float(sv), float(psi), lever_tilt=tilt)
        v, w = _worst_overlap(pc)
        n += 1
        if v > worst:
            worst, who = v, w
    rows.append(K.row(f"입체 겹침 0(바퀴·꼬치·고리·레버·받침판·뒤판·바닥판, 자세 {n}개)", worst < 1e-3, f"겹친 부피 최대 {worst:.4f} 세제곱 mm {who}"))

    # 가장 가까운 틈
    pc0 = pieces(0.0, 0.0)
    pc1 = pieces(1.0, 0.0)
    g_ring_b = float(pc0["F"].bounding_box()[2])
    g_ring_f = Z_R4[0] - Z_D1
    g_lv_f = min(_gap(pc0["lever"], pc0["F"], 8.0), _gap(pc1["lever"], pc1["F"], 8.0))
    g_hand = min(_gap(d_world_pc["handle"], d_world_pc["lever"], 40.0) for d_world_pc in (pieces(0.0, p) for p in (0.0, 90.0, 180.0, 270.0)))
    rows.append(K.row("틈: 따라 도는 바퀴 뒷면 ~ 뒤판(뺀 자리), 구동 바퀴 앞면 ~ 앞 고리, 레버 ~ 바퀴", g_ring_b >= 0.25 and g_ring_f >= 0.35 and g_lv_f >= 0.25,
                      f"따라 도는 바퀴 뒷면 ~ 뒤판 앞면 {g_ring_b:.1f} mm(뺀 자리에서 따라 도는 바퀴는 서 있어서 뒤판에 닿아도 괜찮아요, 물린 자리에서는 {g_ring_b + STROKE:.1f} mm), "
                      f"D 앞면 ~ 앞 고리 {g_ring_f:.1f} mm, 레버 ~ 따라 도는 바퀴(핀 말고) {g_lv_f:.2f} mm"))
    z_top_gap = PIV_TOP_RING_Y - (LV_Y0 + HUB_T)
    rows.append(K.row("레버 위 고리 틈이 혹 높이보다 큼(레버가 살짝 들려야 넘어가요)", z_top_gap >= BUMP_H + 0.5,
                      f"받침점 통 위 ~ 위 고리 {z_top_gap:g} mm, 들리는 높이 {BUMP_H:g} mm"))

    # ── 살 두께 ──
    f_wall = R_G - R_IN
    wedge = H_NOTCH - ZG_TOP
    w_f = K.min_wall(f_disk2d())
    w_d = K.min_wall(d_plan())
    w_l = K.min_wall(lv_plan().difference(K.turn_hole()))
    w_hub = R_BOSS - K.TURN_D / 2
    w_hand = HAND_BOSS - K.FIT_D / 2
    dim_floor = LV_T - DIM_D
    rows.append(K.row("살 두께 2 mm 이상(따라 도는 바퀴 둘레 벽·턱 사이 쐐기·통, 구동 바퀴 구멍 둘레, 레버 통·홈 바닥)",
                      min(f_wall, wedge, w_hub, w_hand, dim_floor, R_HUB - K.TURN_D / 2) >= K.MIN_WALL and (w_f is None or w_f >= K.MIN_WALL) and (w_d is None or w_d >= K.MIN_WALL),
                      f"따라 도는 바퀴 홈 자리 벽 {f_wall:.1f}, 홈 위 쐐기 {wedge:.1f}, 따라 도는 바퀴 통 {w_hub:.1f}, 창 둘레 {w_f if w_f is None else round(w_f, 1)}; 구동 바퀴 손잡이 구멍 둘레 {w_hand:.1f}, 창 둘레 {w_d if w_d is None else round(w_d, 1)}; "
                      f"레버 통 {R_HUB - K.TURN_D / 2:.1f}, 홈 바닥 {dim_floor:.1f} mm"))
    from draw import thin_area
    thin = max(thin_area(f_disk2d()), thin_area(d_plan()), thin_area(lv_plan().difference(K.turn_hole())), thin_area(rail_plan_world()))
    rows.append(K.row("2 mm 보다 얇은 곳 없음(넓이)", thin < 1.0, f"{thin:.2f} 제곱 mm"))

    # ── 끼임 ──
    # 핀은 축 아래 한쪽만 밀어 F 를 기울이려 하고, 통(꼬치 둘레 구멍) 두 끝이 꼬치에 걸려 버텨요. 두 끝의 마찰이 미는 힘보다 크면 끼어요:
    # 미끄러지려면 2 × 마찰계수 × (미는 자리 반지름) ÷ (통 길이) < 1.
    pin_in = R_G + 0.3                                    # 핀 윗끝
    e_push = (pin_in + R_G + G_LEDGE) / 2                 # 밀 때(물릴 때): 홈 앞쪽 1 mm 평평한 턱에 닿음
    e_pull = (pin_in + R_OUT) / 2                         # 당길 때(뺄 때): 홈 뒤쪽 면 전체에 닿음 — 더 나쁜 쪽
    e_w = max(e_push, e_pull)
    jam = 2 * MU * e_w / H_F
    mu_jam = H_F / (2 * e_w)
    rows.append(K.row("따라 도는 바퀴가 꼬치에서 기울어 끼지 않음(통 길이와 핀이 미는 자리)", jam <= 0.85,
                      f"핀은 꼬치에서 {e_push:.1f} mm(밀 때)·{e_pull:.1f} mm(당길 때) 떨어진 곳을 밀어 따라 도는 바퀴를 기울이려 하고, 따라 도는 바퀴의 통(꼬치 둘레 구멍) {H_F:g} mm 가 버텨요. "
                      f"꼬치와 통 사이 마찰계수(미끄러지기 어려운 정도)가 {mu_jam:.2f} 보다 커야 끼어요. 플라스틱과 대나무는 0.3~0.4 쯤이에요. "
                      f"마찰계수 {MU:g} 로 셈하면 2 곱하기 {MU:g} 곱하기 {e_w:.1f} 나누기 {H_F:g} = {jam:.2f}(1 보다 작으면 미끄러져요). 뻑뻑하면 꼬치에 연필심을 문질러요"))

    # ── 손잡이 ──
    hand_tip = Z_D0 + HAND_LEN
    front_all = max(Z_R4[1], Z_D1)
    cl_hand = min(_gap(pieces(0.0, p)["handle"], pieces(0.0, p)["ring_front"], 30.0) for p in (0.0, 90.0, 180.0, 270.0))
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 가장 앞, 꼬치 끝 뒤판 앞면에서 60 mm 이내, 돌 때 다른 부품에 안 닿음",
                      HAND_R >= 18.0 and hand_tip <= 60.0 and Z_D0 + HAND_LEN > front_all + 10 and cl_hand > 5.0 and g_hand > 5.0,
                      f"축에서 {HAND_R:g} mm, 꼬치 끝 앞 {hand_tip:g} mm, 앞 고리 끝 {Z_R4[1]:.1f}, 레버까지 가장 가까이 {g_hand:.0f} mm, 앞 고리까지 {cl_hand:.0f} mm"))
    rows.append(K.row("꼬치 앞쪽 내민 길이 60 mm 이내(권장 40 mm)", SK_FRONT <= 60.0,
                      f"바퀴 꼬치 앞끝 {SK_FRONT:g} mm(앞 고리 {Z_R4[1]:.1f} 에서 {SK_FRONT - Z_R4[1]:.1f} mm 더 나옴), 55 mm 꼬치 = 뒤판 6 + 뒤 2 + 앞 {SK_FRONT:g}"))
    pk = PIV_TOP_RING_Y + 2.0
    f_low = min(AY - math.sqrt(max(0.0, R_OUT ** 2 - (PX + dx) ** 2)) for dx in np.linspace(-K.SKEWER_D / 2, K.SKEWER_D / 2, 9))
    rows.append(K.row("받침점·못 꼬치 길이(밑면과 같게 꽂았을 때 끝이 고리를 지남)", SK_PIV >= pk + 2.0 and SK_PIV % 5 == 0 and 10.0 > K.BASE_TOP and 10.0 <= K.BASE_TOP + RAIL_T,
                      f"받침점 꼬치 {SK_PIV} mm: 위 고리 끝 높이 {pk:.1f}, 꼬치 끝 {SK_PIV}. 못 10 mm: 바닥판 {K.BASE_T:g} + 받침판 {RAIL_T:g} 안에 묻힘. "
                      f"받침점 바로 위 {f_low:.0f} mm 높이에 따라 도는 바퀴가 있어 꼬치(위에서 넣으려면 끝이 {LV_Y0 + HUB_T + SK_PIV:g} 까지 올라가야 함)는 바닥판 밑에서 밀어 올려요"))
    # 출력: 서포트 없이(층마다 잘라 아래 층보다 1 mm 넘게 튀어나온 곳이 있는지 잼)
    ov = {p["file"]: _overhang(p["make"]()) for p in PARTS}
    rows.append(K.row("출력: 받침 없이 뽑힘(뽑는 자세로 0.2 mm 마다 잘라, 아래 층보다 1 mm 넘게 공중에 뜬 넓이)", max(ov.values()) < 6.0,
                      ", ".join(f"{k.replace('048-', '').replace('.stl', '')} {v:.1f} 제곱 mm" for k, v in ov.items())
                      + f". 따라 도는 바퀴 둘레 홈 앞쪽 면은 1 mm 평평한 자리 + 0.5 mm 계단 {G_N}단(45도), 레버 밑 걸림 홈은 아래가 열린 원뿔이에요(꼭대기 작은 원만 다리처럼 건너요)"))
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()),
                      ", ".join(f"{k.replace('048-', '').replace('.stl', '')} {'예' if v else '아니오'}" for k, v in wt.items())))
    # 뒤판·바닥판 안
    rmax = max(R_D, R_OUT, FIN_R1)
    rows.append(K.row("뒤판·바닥판 안에 들어감(바퀴 위·아래 끝, 레버·받침판 가로 끝)",
                      AY - FIN_R1 >= K.BASE_TOP + 4 and AY + R_D <= K.BOARD_Y[1] - 4 and RAIL_X[1] <= K.BOARD_X[1] - 5,
                      f"바퀴 아래 끝(표시 막대) {AY - FIN_R1:.0f}, 위 끝 {AY + R_D:.0f}, 받침판 오른쪽 끝 {RAIL_X[1]:g}"))
    return rows


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="구동 바퀴(손잡이로 돌리는 바퀴)와 따라 도는 바퀴(표시 막대가 달린 바퀴)는 같은 꼬치에 헐겁게 끼워져 있어서 서로 따로 돌아요. "
              "두 바퀴가 마주 보는 면에는 턱(솟은 조각) 6개씩이 있어요. 레버는 바닥판에 세운 꼬치(받침점)를 중심으로 도는 납작한 막대예요. 한쪽 끝의 핀은 따라 도는 바퀴의 둘레 홈에 걸려 있고, 반대쪽 끝에는 손으로 미는 손잡이 기둥이 있어요. "
              "손잡이 기둥을 뒤판 쪽으로 밀면 따라 도는 바퀴가 앞으로 5 mm 나아가 두 바퀴의 턱이 서로의 틈에 쏙 들어가요. "
              "그러면 구동 바퀴를 돌릴 때 따라 도는 바퀴도 똑같이 따라 돌아요. 레버를 앞으로 당기면 턱이 빠져서 구동 바퀴는 힘을 전하지 못하고 혼자 돌고, 따라 도는 바퀴는 서 있어요. "
              "이렇게 힘을 이었다 끊는 장치를 클러치라고 해요. 자동차 변속기나 공작 기계가 이런 턱 클러치를 써요. "
              "레버는 받침점에서 핀까지 20 mm, 손잡이 기둥까지 40 mm 라서 손은 2배 움직이고 핀에는 손 힘의 2배가 실려요.",
    steps=[
        "꼬치 55 mm 1개, 30 mm 2개, 10 mm 2개를 잘라요. 자른 끝은 사포로 매끈하게 다듬어요.",
        "55 mm 꼬치를 뒤판 K5 구멍에 앞에서 꼭 끼워요. 뒤로 2 mm 나오게 해요.",
        "따라 도는 바퀴를 꼬치에 끼워요. 턱이 앞을 보게, 표시 막대는 위로 가게 해요. 뒤판 쪽으로 밀어 두어요. 가볍게 돌고 앞뒤로 미끄러져야 해요.",
        "구동 바퀴를 꼬치에 끼워요. 턱이 뒤(따라 도는 바퀴 쪽)를 보게 해요. 두꺼운 고리(4 mm) 1개를 구동 바퀴 앞에 끼워 종이 한 장 틈만 남겨요. 고리 앞으로 꼬치가 5 mm 쯤 더 나와요.",
        "구동 손잡이 꼬치 30 mm 를 구동 바퀴의 가장자리 작은 구멍에 앞에서 꼭 끼워요. 꼬치 뒤끝이 구동 바퀴 뒷면과 같아지게 밀어요(따라 도는 바퀴에 닿지 않게). 이 구멍은 바퀴 가운데 축에서 19 mm 떨어져 있어요.",
        "걸림 받침판을 바닥판 앞쪽에 얹어요. 혹이 위로 오게, 받침판의 구멍 두 개를 바닥 P1·Q1 에 맞춰요. 10 mm 꼬치 2개를 위에서 꽂고 연필 뒤끝으로 눌러 바닥판 밑면과 같게 해요.",
        "두꺼운 고리(4 mm)를 바닥 M1 구멍 위에 놓아요. 레버를 살짝 들어 올려 오른쪽에서 밀어 넣어요. 핀이 따라 도는 바퀴의 둘레 홈(바퀴 옆구리를 빙 두른 홈)에 들어가야 해요. 레버 밑의 작은 홈은 받침판의 혹(볼록한 돌기) 위로, 레버 가운데의 통(받침점 통)은 고리 위로 와야 해요. "
        "M1 바로 위는 따라 도는 바퀴가 막고 있어서 꼬치를 위에서 꽂을 수 없어요. 바닥판 밑이 보이도록 무대 앞쪽을 책상 끝 밖으로 조금만 내밀고 다른 손(또는 친구)이 단단히 잡아 준 채, 30 mm 꼬치를 바닥판 밑에서 M1 구멍으로 밀어 올려 고리와 레버 통을 지나게 해요. "
        "꼬치 밑끝이 바닥판 밑면과 같아지면 위 끝에 얇은 고리(2 mm)를 끼워요. 레버가 위로 조금 들릴 틈이 남아야 해요.",
        "레버 손잡이 기둥을 뒤판 쪽으로 밀어 봐요. 레버가 혹을 넘으며 약하게 딸깍할 수 있어요(소리가 작아도 괜찮아요). 밀어서 멈추면 턱이 물린 거예요. 구동 손잡이 꼬치를 돌리면 따라 도는 바퀴도 같이 돌아요. 기둥을 앞으로 당기면 턱이 빠져서 따라 도는 바퀴가 서요. "
        "턱이 안 맞으면 구동 손잡이 꼬치를 살짝 흔들어 주면서 밀어요.",
    ],
    ask=["레버의 손잡이 기둥을 10 mm 밀면 따라 도는 바퀴는 몇 mm 움직일까요? 손은 많이 움직이고 핀에는 더 센 힘이 걸려요. 손이 내는 힘과 핀에 걸리는 힘 중 어느 쪽이 더 클까요?",
         "손잡이를 돌리는 중에 레버를 밀면 어떻게 되나요? 손잡이를 멈추고 밀 때와 비교해 보고, 자동차 클러치 페달을 밟는 까닭을 생각해 봐요."],
    simplify=[
        "3D 모델은 작은 기어(피니언, 이 12개)가 큰 기어(이 60개)를 5분의 1 속도로 돌리고 큰 기어에 턱 반쪽이 붙어 있어요. 여기서는 두 기어를 빼고 손잡이로 구동 바퀴를 바로 돌려요. "
        "턱이 물렸다 빠지는 클러치 원리는 모델과 같아요.",
        "모델은 가로 축이에요. 여기서는 구멍판에 맞춰 축을 앞뒤 꼬치(K5)로 세웠어요. 높이는 모델의 85 mm 에서 60 mm 로 낮췄어요(레버가 바닥판 위에 놓이게).",
        "모델에서 밀리는 턱 반쪽은 축에 깃(축에 파 놓은 홈에 끼운 작은 쐐기)으로 걸려 축과 함께 돌아요. 여기서는 따라 도는 바퀴가 그 역할이고, 꼬치는 돌지 않으니 따라 도는 바퀴가 꼬치 둘레를 따로 돌아요. 표시 막대로 도는 것을 보여요.",
        "턱은 모델처럼 6개예요. 높이는 모델 6 mm 쯤에서 4 mm 로 줄였고, 끝을 비스듬히 깎았어요(비껴 있어도 미끄러져 들어가요). 물렸을 때 옆 틈은 한쪽 0.3 mm 로, 노는 각이 1.5도쯤이에요.",
        "모델의 꺾쇠 레버는 받침 기둥에 달린 포크예요. 여기서는 바닥판 위에서 받침점 꼬치 둘레로 도는 납작한 막대이고, 포크 대신 지름 6 mm 핀 하나가 따라 도는 바퀴의 둘레 홈에 걸려요. 손잡이 쪽 팔이 핀 쪽 팔보다 2배 길어요.",
        "모델은 턱을 뺀 뒤 축이 관성(움직이던 것이 계속 가려는 성질)으로 천천히 서요. 여기서는 따라 도는 바퀴가 꼬치 마찰로 곧 서요. 레버 밑 홈과 받침판 혹으로 된 걸림 턱은 모델에 없는데, 레버가 손을 놓아도 제자리에 있게 새로 만들었어요.",
    ],
    note="따라 도는 바퀴는 바닥판이 아래, 턱이 위로 서게, 구동 바퀴는 평평한 앞면이 아래로, 레버와 받침판은 납작하게 눕혀 뽑아요. 모두 받침(서포트, 공중에 뜬 곳을 받쳐 주는 임시 기둥)이 필요 없어요. "
         "따라 도는 바퀴의 둘레 홈 위쪽은 계단 모양(한 단 0.5 mm, 45도)이라 받침 없이 나와요. 속을 채우는 정도(채움)는 20% 이상, 바깥 벽은 3겹 이상으로 뽑아요. 레버 핀(지름 6 mm)은 서서 뽑히니 천천히 뽑아요. "
         "조립한 뒤 따라 도는 바퀴가 꼬치 위에서 가볍게 미끄러지는지, 핀이 홈에서 헐겁지 않은지, 레버가 혹을 넘을 때 약하게 걸리는 느낌이 나는지 확인해요(소리가 작아도 괜찮아요). 너무 뻑뻑하면 꼬치를 사포로 문질러요.",
)


# ═════════════════ 그림 ═════════════════
SK_FILL, SK_LINE = "#d9b47a", "#6b4f2a"
RED = "#dc2626"
BLUE = "#1d4ed8"
BOARD_FILL, BOARD_LINE = "#e8d3b0", "#9a7b4f"


def _place(g, x, y, deg=0.0):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y)


def _f_front(psi=0.0):
    """F 를 앞에서 본 모양(바깥 둘레 + 표시 막대)"""
    g = unary_union([circ(R_OUT), f_fin()]).difference(K.turn_hole())
    return _place(g, AX, AY, psi)


def _f_jaws_front(psi=0.0):
    return _place(unary_union([sector(R_IN, R_OUT, 30 + 60 * k - H_HALF, 30 + 60 * k + H_HALF) for k in range(NJ)]), AX, AY, psi)


def _d_front(psi=0.0):
    """D 를 앞에서 본 모양(앞면: 위아래가 뒷면과 반대)"""
    return _place(affinity.scale(d_plan(), 1.0, -1.0, origin=(0, 0)), AX, AY, psi)


def _lever_plate_world(phi):
    """레버 막대를 위에서 본 모양(가로 x, 앞뒤 z; z 는 위로 뒤집지 않음)"""
    return _place(lv_plan(), PX, PZ, phi)


def _lever_pts(phi):
    """레버 핀·손잡이 기둥·받침점의 위에서 본 자리(x, z)"""
    c, s = math.cos(phi * DEG), math.sin(phi * DEG)
    pin = (PX - D1 * c, PZ - D1 * s)
    knob = (PX + D2 * c, PZ + D2 * s)
    return pin, knob


def _front_scene(f, phi, psi_d=210.0, title="", show_f=True):
    """앞에서 본 모습(뒤판 정면도 + 바닥판 위 레버). 원점 = 뒤판 좌표"""
    xa, ya, xb, yb = f.board(cols=("F", "R"), rows=(1, 10))
    f.path(box(xa, K.BASE_TOP, xb, ya), BOARD_FILL, BOARD_LINE, 1.2)
    f.path(box(xa, 0, xb, K.BASE_TOP), "#cdb18a", BOARD_LINE, 1.2)
    f.text(xa + 6, 2.4, "바닥판", "s", "start")
    # F(뒤) → D(앞)
    f.printed(_f_front(), 0.45, "hp2", 0.9, dash="3 2")
    f.path(_f_jaws_front(), "none", "#b45309", 0.8)
    f.printed(_d_front(psi_d), 0.9)
    hx, hy = d_hand_world(psi_d)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.3, 24), SK_FILL, SK_LINE, 1.2)
    f.skewer_end(AX, AY, name="", dy=0)
    # 레버(옆에서 본 막대), 받침판, 받침점 꼬치
    (pxx, _), (kx, _) = _lever_pts(phi)
    plate = _lever_plate_world(phi)
    x0, _, x1, _ = plate.bounds
    pin, knob = _lever_pts(phi)
    f.path(box(RAIL_X[0], K.BASE_TOP, RAIL_X[1], K.BASE_TOP + RAIL_T), "#e5e7eb", "#475569", 1.0)
    f.printed(Polygon([(BUMP_X - BUMP_R0, K.BASE_TOP + RAIL_T), (BUMP_X + BUMP_R0, K.BASE_TOP + RAIL_T), (BUMP_X + BUMP_R1, K.BASE_TOP + RAIL_T + BUMP_H), (BUMP_X - BUMP_R1, K.BASE_TOP + RAIL_T + BUMP_H)]), 1.0, "hp", 1.0)
    f.path(box(PX - K.SKEWER_D / 2, 0, PX + K.SKEWER_D / 2, SK_PIV), SK_FILL, SK_LINE, 1.0)
    f.path(box(PX - 5, K.BASE_TOP, PX + 5, LV_Y0), "#cbe4e0", "#0f766e", 1.0)
    f.path(box(PX - 5, PIV_TOP_RING_Y, PX + 5, PIV_TOP_RING_Y + 2), "#cbe4e0", "#0f766e", 1.0)
    f.printed(box(x0, LV_Y0, x1, LV_Y0 + LV_T), 1.0, "hp2", 1.2)
    f.printed(box(PX - R_HUB, LV_Y0 + LV_T, PX + R_HUB, LV_Y0 + HUB_T), 1.0, "hp2", 1.0)
    f.printed(box(pin[0] - PIN_R, LV_Y0 + LV_T, pin[0] + PIN_R, PIN_TOP_Y), 1.0, "hp", 1.4)
    f.printed(box(knob[0] - KNOB_R, LV_Y0 + LV_T, knob[0] + KNOB_R, LV_Y0 + LV_T + KNOB_H), 1.0, "hp", 1.4)
    if title:
        f.text((xa + xb) / 2, yb + 11, title, "t")
    return xa, ya, xb, yb


def _skw(f, x0, x1, ya, yb):
    f.path(box(x0, ya, x1, yb), SK_FILL, SK_LINE, 0.9)


def _side_scene(f, s):
    """축을 지나는 세로 단면(옆에서 본 모양): 가로 = 앞뒤(오른쪽이 앞), 세로 = 높이. s = 0 뺀 자리, 1 물린 자리.
    위쪽 절반은 F 의 턱을 지나는 면, 아래쪽 절반은 D 의 턱을 지나는 면으로 잘라 그렸다."""
    zf = Z_F0 + STROKE * s
    r_sk = K.SKEWER_D / 2
    f.path(box(-K.BOARD_T, 8, 0, 118), BOARD_FILL, BOARD_LINE, 1.0)
    for sg in (1, -1):
        sgn = sg
        hi = lambda a, b: (AY + sgn * a, AY + sgn * b)  # noqa: E731
        # F 단면(위 = 턱 지남, 아래 = 턱 사이)
        top = H_F if sg == 1 else H_NOTCH
        wall = Polygon([(zf, AY + sgn * R_IN), (zf, AY + sgn * R_OUT)] + [(zf + z, AY + r) for z, r in _groove_profile(sgn)]
                       + [(zf + top, AY + sgn * R_OUT), (zf + top, AY + sgn * R_IN)])
        f.printed(wall, 0.95)
        a, b = hi(K.TURN_D / 2, R_BOSS)
        f.printed(box(zf, min(a, b), zf + H_F, max(a, b)), 0.95)
        a, b = hi(R_BOSS, R_IN)
        f.printed(box(zf, min(a, b), zf + TB, max(a, b)), 0.95)
        if sg == 1:
            f.printed(box(zf, AY + FIN_R0, zf + TB, AY + FIN_R1), 0.95)
        # D 단면(위 = 턱 사이, 아래 = 턱 지남)
        dtop = Z_D0 - (HJ if sg == -1 else 0.0)
        a, b = hi(K.TURN_D / 2, R_IN)
        f.printed(box(Z_D0, min(a, b), Z_D1, max(a, b)), 0.95, "hp2")
        a, b = hi(R_IN, R_D)
        f.printed(box(Z_D0 if sg == 1 else dtop, min(a, b), Z_D1, max(a, b)), 0.95, "hp2")
    f.path(box(SK_BACK, AY - r_sk, SK_FRONT, AY + r_sk), SK_FILL, SK_LINE, 1.0)
    f.path(box(Z_R4[0], AY - 5, Z_R4[1], AY - r_sk), "#cbe4e0", "#0f766e", 0.9)
    f.path(box(Z_R4[0], AY + r_sk, Z_R4[1], AY + 5), "#cbe4e0", "#0f766e", 0.9)
    # 손잡이 꼬치(D 앞면 위쪽 가장자리 가까이)
    f.path(box(Z_D0, AY + HAND_R - r_sk, Z_D0 + HAND_LEN, AY + HAND_R + r_sk), SK_FILL, SK_LINE, 1.0)
    # 레버 막대 + 핀
    zpin = Z_PIN0 + STROKE * s
    f.printed(box(zpin - 6, LV_Y0, zpin + 6, LV_Y0 + LV_T), 1.0, "hp2", 1.2)
    f.printed(box(zpin - PIN_R, LV_Y0 + LV_T, zpin + PIN_R, PIN_TOP_Y), 1.0, "hp", 1.4)
    f.path(box(-K.BOARD_T - 6, 0, 52, K.BASE_TOP), "#cdb18a", BOARD_LINE, 1.0, 0.8)
    return zpin


def _plan_scene(f):
    """위에서 본 모습(뒤판이 위, 앞이 아래). 가로 = x, 세로 = −앞뒤(앞뒤가 커지면 아래로)"""
    f.path(box(-26, 0, 84, K.BOARD_T), BOARD_FILL, BOARD_LINE, 1.0)
    f.text(-24, 1.6, "뒤판", "s", "start")
    f.path(box(-26, -56, 84, 0), "#cdb18a", BOARD_LINE, 1.0, 0.55)
    f.text(82, -54, "바닥판", "s", "end")
    # 바퀴 두 개는 레버 위에 있어 윤곽(점선)만: F 는 물린 자리, D
    zf = Z_F0 + STROKE
    f.path(box(-R_OUT, -(zf + H_F), R_OUT, -zf), "none", "#b45309", 1.0, 1.0, "4 3")
    f.path(box(-R_D, -Z_D1, R_D, -Z_D0), "none", "#b45309", 1.0, 1.0, "4 3")
    f.text(-R_OUT + 1.5, -(zf + 3.5), "따라 도는 바퀴", "s", "start")
    f.text(-R_D + 1.5, -(Z_D0 + 3.5), "구동 바퀴", "s", "start")
    f.path(box(-r_sk_w(), -SK_FRONT, r_sk_w(), 8), SK_FILL, SK_LINE, 0.9)
    f.path(box(-5, -Z_R4[1], 5, -Z_R4[0]), "#cbe4e0", "#0f766e", 0.9)
    f.text(0, -SK_FRONT - 4, "K5 꼬치", "s")
    # 받침판
    f.path(ymir(rail_plan_world()), "#e5e7eb", "#475569", 1.0)
    f.printed(ymir(Point(BUMP_X, BUMP_Z).buffer(BUMP_R0, 32)), 1.0, "hp", 1.0)
    for px in PEG_XS:
        f.path(ymir(Point(px, PEG_Z).buffer(K.SKEWER_D / 2, 24)), SK_FILL, SK_LINE, 1.0)
    # 레버 두 자리
    for phi, op, dash in ((PHI_A, 0.35, "4 3"), (PHI_B, 0.85, None)):
        f.printed(ymir(_lever_plate_world(phi).difference(Point(PX, PZ).buffer(K.TURN_D / 2, 24))), op, "hp2", 1.0, dash=dash)
        pin, knob = _lever_pts(phi)
        f.printed(ymir(Point(*pin).buffer(PIN_R, 32)), 1.0, "hp", 1.2)
        f.printed(ymir(Point(*knob).buffer(KNOB_R, 32)), 1.0, "hp", 1.2)
    f.path(ymir(Point(PX, PZ).buffer(K.SKEWER_D / 2, 24)), SK_FILL, SK_LINE, 1.2)
    f.path(ymir(Point(BUMP_X, BUMP_Z).buffer(0.9, 12)), RED, "none", 0)
    return


def r_sk_w():
    return K.SKEWER_D / 2


def draw():
    out = []
    # ───────── 조립 그림 ─────────
    f = K.Fig(1320, 1160)
    f.text(20, 28, f"{NO:03d} {NAME} 조립 — 바퀴 축 {HOLE_AX}, 바닥판 구멍 {HOLE_PIV}(레버 받침점)·{HOLE_PEGS[0]}·{HOLE_PEGS[1]}(받침판)", "h", "start", px=True)
    # (1) 앞에서 본 모습
    s1 = 4.0
    f.at(290, 118 + s1 * 112, s1)
    _front_scene(f, PHI_B, 210.0)
    f.text(290, 62, "앞에서 본 모습(물린 자리)", "t", px=True)
    hx, hy = d_hand_world(210.0)
    pin, knob = _lever_pts(PHI_B)
    f.label(26, 50, 40, 76, "구동 바퀴", "start")
    f.label(hx, hy, -36, 92, "손잡이 꼬치", "end")
    f.label(0.0, AY + 33.0, -24, 108, "표시 막대", "end")
    f.label(pin[0], 24, -14, 20, "레버 핀(바퀴 홈에 걸림)", "end")
    f.label(PX + 2, 22, PX + 12, 28, "받침점(M1)", "start")
    f.label(knob[0] + 2, 30, knob[0] - 6, 44, "손잡이 기둥", "start")
    f.label(BUMP_X, K.BASE_TOP + RAIL_T + 0.6, BUMP_X + 6, 4.0, "혹", "start")
    f.text(0, AY - 3, HOLE_AX, "hn")
    # (2)(3) 옆에서 본 단면 둘
    s2 = 4.6
    for k, (s, ttl) in enumerate(((0, "뺀 자리: 턱 끝 사이 1.5 mm"), (1, "물린 자리: 턱이 서로 틈에 들어가요"))):
        ox = 640 + k * 330
        f.at(ox + 6 * s2, 118 + s2 * 112, s2)
        _side_scene(f, s)
        f.text(ox + 6 * s2 + s2 * 20, 70, ttl, "t", px=True)
    f.text(960, 92, "옆에서 자른 모양(위 절반은 따라 도는 바퀴의 턱을, 아래 절반은 구동 바퀴의 턱을 지나는 면)", "s", px=True)
    f.at(640 + 6 * s2, 118 + s2 * 112, s2)
    f.label(Z_F0 + 11, AY + R_OUT, 4, 112, "따라 도는 바퀴(턱 6개)", "start")
    f.label(Z_F0 + 9.0, AY - R_G - 1, 2, 24, "둘레 홈", "start")
    f.label(Z_D0 + 4, AY + 15, 36, 100, "구동 바퀴", "start")
    f.label(Z_PIN0, LV_Y0 + 2, -2, 6, "레버", "start")
    # (4) 위에서 본 레버
    s3 = 4.6
    f.text(20, 728, "위에서 본 모습: 레버가 받침점 꼬치 둘레로 돌아 핀이 따라 도는 바퀴를 5 mm 밀어요(진한 쪽 = 물린 자리, 옅은 점선 = 뺀 자리)", "t", "start", px=True)
    f.at(40 + 26 * s3, 758 + 8 * s3, s3)
    _plan_scene(f)
    pin_a, knob_a = _lever_pts(PHI_A)
    pin_b, knob_b = _lever_pts(PHI_B)
    f.line(knob_a[0] + 7.0, -knob_a[1], knob_b[0] + 7.0, -knob_b[1], "arr", False, True)
    f.text(knob_a[0] + 8.5, -(knob_a[1] + knob_b[1]) / 2 + 0.6, f"{(knob_a[1] - knob_b[1]):.0f} mm", "s", "start")
    f.line(pin_a[0] - 8.0, -pin_a[1], pin_b[0] - 8.0, -pin_b[1], "arr", False, True)
    f.text(pin_a[0] - 9.5, -(pin_a[1] + pin_b[1]) / 2 + 0.6, f"{STROKE:g} mm", "s", "end")
    f.label(PX, -PZ, PX + 8, -50, "받침점(M1)", "start", "s")
    f.label(BUMP_X, -BUMP_Z, BUMP_X + 12, -42, "혹", "start", "s")
    # 설명
    notes = [
        "주황 빗금 = 출력 부품(따라 도는 바퀴, 구동 바퀴, 레버, 받침판). 갈색 = 꼬치, 청록 = 멈춤 고리.",
        f"뒤판 K5 에 55 mm 꼬치(뒤로 2, 앞으로 {SK_FRONT:g}): 뒤판 쪽부터 따라 도는 바퀴, 구동 바퀴, 앞 고리 4 mm 순서. 구동 바퀴에 손잡이 꼬치 30 mm(축에서 {HAND_R:g} mm).",
        f"바닥판: M1 에 {SK_PIV} mm 꼬치(밑에서 밀어 올림, 받침점, 아래 고리 4 mm · 위 고리 2 mm), P1·Q1 에 10 mm 꼬치 2개로 받침판 고정.",
        "손잡이 기둥을 뒤판 쪽으로 밀면 따라 도는 바퀴가 앞으로 가서 턱이 물리고, 앞으로 당기면 빠져요. 레버 밑 홈 2개가 받침판 혹에 번갈아 앉아 제자리에 머물러요.",
    ]
    for i, t in enumerate(notes):
        f.text(20, 1074 + 22 * i, t, "s", "start", px=True)
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림(구멍 {HOLE_AX}, 바닥 {HOLE_PIV})"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(1180, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 4개와 꼬치 자르기 표", "h", "start", px=True)
    # ① F 위에서 본 모양
    s = 3.3
    f.at(250, 220, s)
    f.printed(f_disk2d(), 0.95)
    f.path(ann(R_IN, R_OUT), "none", "#b45309", 0.9, dash="3 2")
    f.path(Point(0, 0).buffer(R_BOSS, 48), "none", "#475569", 0.8, dash="2 2")
    f.dimension(-R_OUT, -R_OUT - 7, R_OUT, -R_OUT - 7, f"지름 {2 * R_OUT:g}", off=(0, 12))
    f.label(0, FIN_R1 - 2, 22, 40, f"표시 막대(밖으로 {FIN_R1 - R_OUT:g})", "start")
    f.label(-14, 15, -34, 36, "바퀴살 창 5개", "end")
    f.label(0, 0, -34, -10, f"꼬치 구멍 지름 {K.TURN_D:g}", "end")
    f.text(250, 60, "① 따라 도는 바퀴 1개(위에서 본 모양)", "t", px=True)
    f.text(250, 220 + s * 36 + 30, f"바닥판이 아래, 턱이 위로 서게 뽑아요(점선 = 턱 띠 {R_IN:g} ~ {R_OUT:g})", "s", px=True)
    # F 옆 단면
    s = 4.0
    f.at(520, 190, s)
    wall = Polygon([(0, R_IN), (0, R_OUT)] + _groove_profile() + [(H_F, R_OUT), (H_F, R_IN)])
    f.printed(wall, 0.95)
    f.printed(box(0, K.TURN_D / 2, H_F, R_BOSS), 0.95)
    f.printed(box(0, R_BOSS, TB, R_IN), 0.95)
    f.path(box(0, 0, H_F, K.TURN_D / 2), "#ffffff", "#334155", 0.8)
    f.dimension(0, -4, H_F, -4, f"길이 {H_F:g}", off=(0, 14))
    f.dimension(H_F + 3, R_OUT - HJ, H_F + 3, R_OUT, f"턱 {HJ:g}", off=(26, 4))
    f.label(ZG0 + 3, R_G, H_F + 8, 12, f"둘레 홈 폭 {ZG1 - ZG0:.1f}", "start")
    f.text(520 + s * H_F / 2, 60, "옆에서 자른 모양", "t", px=True)
    f.text(520 + s * H_F / 2, 190 + s * 20, f"바닥판 {TB:g} + 벽 + 턱 {HJ:g}, 깊이 {R_OUT - R_G:g}의 홈", "s", px=True)
    # ② D
    s = 3.3
    f.at(900, 220, s)
    f.printed(d_plan(), 0.95)
    hx, hy = d_hand_xy()
    f.path(ann(R_IN, R_OUT), "none", "#b45309", 0.9, dash="3 2")
    f.dimension(-R_D, -R_D - 7, R_D, -R_D - 7, f"지름 {2 * R_D:g}", off=(0, 12))
    f.label(hx, hy, 22, 40, f"손잡이 꼬치 구멍 지름 {K.FIT_D:g}", "start")
    f.label(-14, -14, -36, -34, "바퀴살 창 5개", "end")
    f.text(900, 60, "② 구동 바퀴 1개(뒤에서 본 모양)", "t", px=True)
    f.text(900, 220 + s * 36 + 30, f"앞면이 아래, 턱이 위로 서게 뽑아요(두께 {TD:g} + 턱 {HJ:g})", "s", px=True)
    # ③ 레버
    s = 4.4
    f.at(190, 560, s)
    lp = lv_plan().difference(K.turn_hole())
    f.printed(ymir(lp), 0.95)
    f.path(ymir(Point(-D1, 0).buffer(PIN_R, 32)), "#fde7c8", "#b45309", 1.2)
    f.path(ymir(Point(D2, 0).buffer(KNOB_R, 32)), "#fde7c8", "#b45309", 1.2)
    for c in dimple_centers():
        f.path(ymir(Point(*c).buffer(DIM_R0, 32)), "none", RED, 1.1, 1.0, "2 2")
    f.label(-D1, 0, -D1 - 8, -14, f"핀 지름 {2 * PIN_R:g}, 높이 {PIN_TOP_Y - LV_Y0 - LV_T:.1f}", "start")
    f.label(D2, 0, D2 - 4, 20, f"손잡이 기둥 지름 {2 * KNOB_R:g}, 높이 {KNOB_H:g}", "start")
    f.label(0, 0, -4, -24, f"받침점 구멍 지름 {K.TURN_D:g}, 통 높이 {HUB_T:g}", "start")
    c2 = dimple_centers()[1]
    f.label(c2[0], -c2[1], c2[0] + 10, -c2[1] - 16, f"걸림 홈 2개(밑면, 지름 {2 * DIM_R0:g}, 깊이 {DIM_D:g})", "start")
    f.dimension(-D1, 11, 0, 11, f"{D1:g}", off=(0, -6))
    f.dimension(0, 11, D2, 11, f"{D2:g}", off=(0, -6))
    f.text(190 + 14 * s, 440, "③ 레버 1개(납작하게 눕혀 뽑음, 두께 4)", "t", px=True)
    # ④ 받침판
    s = 6.0
    f.at(960 - 55 * s, 560 + 19 * s - 40, s)
    f.printed(ymir(rail_plan_world()), 0.95)
    f.path(ymir(Point(BUMP_X, BUMP_Z).buffer(BUMP_R0, 32)), "#fde7c8", "#b45309", 1.2)
    f.label(BUMP_X, -BUMP_Z, BUMP_X + 4, -RAIL_Z[1] - 8, f"혹(높이 {BUMP_H:g}, 밑 지름 {2 * BUMP_R0:g})", "start")
    f.label(PEG_XS[1], -PEG_Z, PEG_XS[1] + 8, -RAIL_Z[0] + 6, f"못 구멍 2개 지름 {K.FIT_D:g}", "start")
    f.dimension(RAIL_X[0], -RAIL_Z[1] - 2, RAIL_X[1], -RAIL_Z[1] - 2, f"{RAIL_X[1] - RAIL_X[0]:g}", off=(0, -6))
    f.text(960, 610, "④ 걸림 받침판 1개(납작하게, 두께 4)", "t", px=True)
    # 표
    x0, y0 = 20, 720
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 38 * i
        at = ", ".join(sk["at"]) if sk["at"] else "손잡이 구멍"
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개   : {at}", "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 38 * len(SKEWERS) + 8
    f.text(x0, yy, f"멈춤 고리(공용): 얇은 것 2 mm {RINGS[2]}개(받침점 위), 두꺼운 것 4 mm {RINGS[4]}개(바퀴 앞 고리, 받침점 아래). 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yy + 22, f"모두 출력판 안에 들어가요(가장 큰 것: 구동 바퀴 지름 {2 * R_D:g} mm).", "s", "start", px=True)
    f.text(x0, yy + 40, f"맞물림: 턱 6개, 높이 {HJ:g} mm, 옆 틈 한쪽 {CL:g} mm(노는 각 {2 * 2 * (15.0 - H_HALF):.1f}도). 따라 도는 바퀴는 앞뒤로 {STROKE:g} mm 움직여요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    """조립 단계 그림. 1~4 단계는 앞에서 본 모습, 바닥판 위에 놓는 5~7 단계는 위에서 본 모습(뒤판이 위)"""
    fF, dD = _f_front(), _d_front(210.0)
    hx, hy = d_hand_world(210.0)
    hand = Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.3, 24)
    ring_f = Point(AX, AY).buffer(K.RING_OD / 2, 32).difference(Point(AX, AY).buffer(K.RING_D / 2, 24))
    # 위에서 본 모양(x, 앞뒤 z)
    rail = rail_plan_world()
    bump = Point(BUMP_X, BUMP_Z).buffer(BUMP_R0, 32)
    pegs_xz = [(x, PEG_Z) for x in PEG_XS]

    def lever_top(phi):
        pin, knob = _lever_pts(phi)
        plate = _lever_plate_world(phi).difference(Point(PX, PZ).buffer(K.TURN_D / 2, 24))
        return [plate, Point(*pin).buffer(PIN_R, 32), Point(*knob).buffer(KNOB_R, 32)]

    def wheels_top(s_):
        zf = Z_F0 + STROKE * s_
        return [box(-R_OUT, zf, R_OUT, zf + H_F), box(-R_D, Z_D0, R_D, Z_D1)]
    k5 = box(-K.SKEWER_D / 2, -K.BOARD_T, K.SKEWER_D / 2, SK_FRONT)
    ring_lo = Point(PX, PZ).buffer(K.RING_OD / 2, 32).difference(Point(PX, PZ).buffer(K.RING_D / 2, 24))
    pin_a, knob_a = _lever_pts(PHI_A)
    pin_b, knob_b = _lever_pts(PHI_B)
    st_base = [("뒤판", K.BOARD_T, "board")]
    f_stack = lambda kind: [("", Z_F0, "gap"), (f"따라바퀴 {H_F:g}", H_F, kind)]   # noqa: E731
    steps = [
        dict(view="front", cap=f"꼬치를 잘라요: 55 mm 1개, 30 mm 2개, 10 mm 2개. 55 mm 꼬치를 K5 에 앞에서 꼭 끼우고 뒤로 2 mm 나오게 해요.",
             sk=[HOLE_AX], stack=st_base + [(f"꼬치 앞 {SK_FRONT:g}", SK_FRONT, "gap")]),
        dict(view="front", cap="따라 도는 바퀴를 끼워요. 턱이 앞을 보게, 표시 막대는 위로. 뒤판 쪽으로 밀어 두어요.",
             new=[fF], sk_old=[HOLE_AX], stack=st_base + f_stack("new")),
        dict(view="front", cap="구동 바퀴를 끼워요. 턱이 뒤(따라 도는 바퀴 쪽)를 보게 해요. 앞에 두꺼운 고리(4 mm)를 끼워요.",
             new=[dD, ring_f], old=[fF], sk_old=[HOLE_AX],
             stack=st_base + f_stack("old") + [("", GAP_OUT + HJ, "gap"), (f"구동바퀴 {TD:g}", TD, "new"), ("", 0.4, "gap"), ("고리4", 4, "ring")]),
        dict(view="front", cap=f"구동 손잡이 꼬치 {HAND_LEN} mm 를 구동 바퀴의 가장자리 작은 구멍에 앞에서 꽂아요. 뒤끝은 구동 바퀴 뒷면과 같게 해요.",
             new=[hand], old=[fF, dD], sk_old=[HOLE_AX],
             stack=[(f"구동바퀴 {TD:g}", TD, "old"), (f"손잡이 꼬치 앞으로 {HAND_LEN - TD:g}", HAND_LEN - TD, "gap")], stack_title="손잡이 꼬치 옆모습"),
        dict(view="top", cap="위에서 본 모습이에요. 받침판을 바닥 P1·Q1 에 맞추고 10 mm 꼬치 2개를 꽂아 밑면과 같게 눌러요. 혹(볼록한 돌기)이 위로 와요.",
             new=[rail, bump], ghost=wheels_top(0), old=[k5], sk=[(x, z, nm.replace("바닥 ", "")) for (x, z), nm in zip(pegs_xz, HOLE_PEGS)]),
        dict(view="top", cap=f"고리(4 mm)를 M1 에 놓고 레버를 오른쪽에서 밀어 넣어 핀을 따라 도는 바퀴의 둘레 홈에 넣어요. {SK_PIV} mm 꼬치를 바닥판 밑에서 밀어 올리고 위에 고리(2 mm).",
             new=[ring_lo] + lever_top(PHI_A), ghost=wheels_top(0), old=[k5, rail, bump], sk=[(PX, PZ, "M1")], sk_old=pegs_xz,
             arrows=[(knob_a[0] + 22, knob_a[1], knob_a[0] + 9, knob_a[1])]),
        dict(view="top", cap="레버 손잡이 기둥을 뒤판 쪽으로 밀면 턱이 물려요(약하게 딸깍할 수 있어요). 구동 손잡이 꼬치를 돌리면 따라 도는 바퀴도 돌아요. 앞으로 당기면 빠져요.",
             old=[k5, rail, bump] + lever_top(PHI_B), ghost=wheels_top(1), sk_old=pegs_xz + [(PX, PZ)],
             arrows=[(knob_a[0] + 8, knob_a[1], knob_b[0] + 8, knob_b[1]), (pin_a[0] - 8, pin_a[1], pin_b[0] - 8, pin_b[1])],
             text=[(knob_a[0] + 10, knob_a[1] + 9.5, f"기둥 {knob_a[1] - knob_b[1]:.0f} mm", "end"), (pin_a[0] - 10, (pin_a[1] + pin_b[1]) / 2 + 1.0, f"핀 {STROKE:g} mm", "end")]),
    ]
    return _step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps,
                       note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 점선 = 위에 있는 바퀴(위에서 본 그림), 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름).",
                             "1~4 는 앞에서 본 모습, 5~7 은 바닥판을 위에서 본 모습(위쪽이 뒤판)이에요. 글의 순서와 한 칸씩 다를 수 있어요(꼬치 자르기와 첫 꼬치 꽂기가 한 칸이에요)."])


_FX = (K.hole("F1")[0] - 7.0, K.hole("R1")[0] + 7.0)          # 그릴 가로 범위(F~R)
_FY = (-1.0, K.hole("R10")[1] + 7.0)                           # 앞모습 세로 범위
_TZ = (-K.BOARD_T - 2.0, 67.0)                                 # 위모습 앞뒤 범위


def _step_sheet(fname, title, steps, per_row=3, pw=330, note=None):
    """core.step_sheet 와 같은 칸 모양. 칸마다 view = "front"(뒤판 정면 + 바닥판 앞 가장자리) 또는 "top"(바닥판을 위에서, 뒤판이 위).
    위모습의 모양·화살표·꼬치는 (x, 앞뒤 z) 로 준다. ghost = 위에 있는 부품의 점선 윤곽"""
    xa, xb = _FX
    sc = (pw - 40) / (xb - xa)
    vh = {"front": (_FY[1] - _FY[0]) * sc + 26, "top": (_TZ[1] - _TZ[0]) * sc + 26}
    chars = int((pw - 16) / 11.5)
    caps = [K._wrap(st["cap"], chars) for st in steps]
    nrow = (len(steps) + per_row - 1) // per_row
    rows_ = [list(range(r * per_row, min(len(steps), (r + 1) * per_row))) for r in range(nrow)]
    view_hs = [max(vh[steps[k]["view"]] for k in ks) for ks in rows_]
    stack_hs = [74 if any(steps[k].get("stack") for k in ks) else 0 for ks in rows_]
    phs = [26 + view_hs[r] + stack_hs[r] + max(len(caps[k]) for k in ks) * 15 + 14 for r, ks in enumerate(rows_)]
    top_ = 44 + (16 * len(note) if note else 0)
    W = per_row * pw + (per_row + 1) * 12
    f = K.Fig(W, top_ + sum(h + 12 for h in phs) + 8)
    f.text(16, 28, title, "h", "start", px=True)
    for k, line in enumerate(note or []):
        f.text(16, 48 + 16 * k, line, "s", "start", px=True)
    cols = [c for c in K.COLS if xa < K.hole(c + "1")[0] < xb]
    for k, st in enumerate(steps):
        r_ = k // per_row
        ph, stack_h, view_h = phs[r_], stack_hs[r_], view_hs[r_]
        px = 12 + (k % per_row) * (pw + 12)
        py = top_ + sum(h + 12 for h in phs[:r_])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/>'
              f'<text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        f.raw(f'<clipPath id="stc{k}"><rect x="{px}" y="{py}" width="{pw}" height="{26 + view_h}"/></clipPath><g clip-path="url(#stc{k})">')
        top = st["view"] == "top"
        if top:
            T = ymir
            f.at(px + 26 - xa * sc, py + 30 - _TZ[0] * sc, sc)
            f.path(T(box(xa, 0, xb, _TZ[1] - 4.0)), "#efe3c9", BOARD_LINE, 1.0)
            f.path(T(box(xa, -K.BOARD_T, xb, 0)), BOARD_FILL, BOARD_LINE, 1.0)
            f.text(xb - 2, 1.6, "뒤판", "s", "end")
            for c in cols:
                x = K.hole(c + "1")[0]
                f.text(x, -(_TZ[1] - 1.2), c, "n")
                for r in range(1, K.FLOOR_ROWS + 1):
                    f.path(T(Point(x, K.hole(f"바닥 {c}{r}")[1] - K.BOARD_FRONT).buffer(K.FIT_D / 2, 16)), "#fff8ec", "#b08d5c", 0.5)
            for r in range(1, K.FLOOR_ROWS + 1):
                f.text(xa - 3.5, -(K.hole(f"바닥 F{r}")[1] - K.BOARD_FRONT) - 1.2, str(r), "n")
        else:
            T = (lambda g: g)  # noqa: E731
            f.at(px + 26 - xa * sc, py + 30 + _FY[1] * sc, sc)
            f.path(box(xa, K.BASE_TOP, xb, _FY[1]), BOARD_FILL, BOARD_LINE, 1.0)
            f.path(box(xa, 0, xb, K.BASE_TOP), "#cdb18a", BOARD_LINE, 1.0)
            f.text(xa + 2, 2.2, "바닥판", "s", "start")
            for c in cols:
                x = K.hole(c + "1")[0]
                f.text(x, _FY[1] + 1.5, c, "n")
                for r in range(1, 11):
                    f.path(Point(x, K.hole(f"{c}{r}")[1]).buffer(K.FIT_D / 2, 16), "#fff8ec", "#b08d5c", 0.5)
            for r in range(1, 11):
                f.text(xa - 3.5, K.hole(f"F{r}")[1] - 1.2, str(r), "n")
        for g in st.get("old", []):
            f.path(T(g), K.STEP_OLD_FILL, K.STEP_OLD_LINE, 0.9)
        for g in st.get("ghost", []):
            f.path(T(g), "none", "#64748b", 1.0, 1.0, "4 3")
        for h in st.get("sk_old", []):
            x, y = (h[0], -h[1]) if top else K.hole(h)
            f.path(Point(x, y).buffer(K.SKEWER_D / 2, 16), "#e7d6b8", "#a08660", 0.7)
        for g in st.get("new", []):
            f.printed(T(g), 0.95)
        for h in st.get("sk", []):
            if top:
                x, y, nm = h[0], -h[1], h[2]
            else:
                (x, y), nm = K.hole(h), h
            f.path(Point(x, y).buffer(K.SKEWER_D / 2 + 0.4, 24), "#c8a165", "#6b4f2a", 1.0)
            f.path(Point(x, y).buffer(0.9, 12), "#6b4f2a", "none", 0)
            X, Y = f.xy(x, y)
            f.raw(f'<text x="{X:.1f}" y="{Y - 7:.1f}" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#1d4ed8" '
                  f'stroke="#fff" stroke-width="2.6" paint-order="stroke">{nm}</text>')
        for x0_, y0_, x1_, y1_ in st.get("arrows", []):
            if top:
                y0_, y1_ = -y0_, -y1_
            f.line(x0_, y0_, x1_, y1_, "arr", False, True)
        for tx in st.get("text", []):
            x, y, t = tx[:3]
            f.text(x, -y if top else y, t, "s", tx[3] if len(tx) > 3 else "start")
        f.raw("</g>")
        yy = py + 26 + view_h
        if st.get("stack"):
            f.raw(f'<text x="{px + 10}" y="{yy + 4}" font-size="10" fill="#475569">{st.get("stack_title", "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)")}</text>')
            tot = sum(t for _, t, _ in st["stack"])
            kx = min(6.0, (pw - 40) / max(tot, 1))
            x = px + 16
            cy = yy + 38
            f.raw(f'<rect x="{x - 8}" y="{cy - 2.5}" width="{tot * kx + 18}" height="5" fill="#d9b47a" stroke="#6b4f2a" stroke-width="0.7"/>')
            nl = 0
            for lab, t, kind in st["stack"]:
                fill, line = K._STACK_COL.get(kind, K._STACK_COL["old"])
                w = t * kx
                if fill:
                    f.raw(f'<rect x="{x:.1f}" y="{cy - 12}" width="{w:.1f}" height="24" fill="{fill}" stroke="{line}" stroke-width="0.8"/>')
                if lab:
                    ty = cy + 24 if nl % 2 == 0 else cy - 16
                    nl += 1
                    f.raw(f'<text x="{x + w / 2:.1f}" y="{ty:.1f}" text-anchor="middle" font-size="9" fill="#334155">{lab}</text>')
                x += w
        yc = py + 26 + view_h + stack_h + 12
        for n, line in enumerate(caps[k]):
            f.raw(f'<text x="{px + 10}" y="{yc + 15 * n:.1f}" font-size="12.5" fill="#16202e">{line}</text>')
    return f.save(fname, title)


Fig = K.Fig
notes = K.notes


# ═════════════════ 3D 조립 단계 ═════════════════
def steps3d():
    def sk_z(x, y, z0, z1):
        return cyl_z(x, y, z0, z1, K.SKEWER_D / 2)

    p = pieces(1.0, 0.0)
    hx, hy = d_hand_world(0.0)
    s_ax = dict(kind="skewer", len=SK_LEN, at=HOLE_AX, solid=sk_z(AX, AY, SK_BACK, SK_FRONT))
    r_front = dict(kind="ring", t=4, solid=ring_w(AX, AY, Z_R4[0], 4.0))
    f_part = dict(kind="print", file="048-follower.stl", solid=f_world(0.0, 0.0))
    d_part = dict(kind="print", file="048-drive.stl", solid=d_world(0.0))
    hand = dict(kind="skewer", len=HAND_LEN, solid=sk_z(hx, hy, Z_D0, Z_D0 + HAND_LEN))
    rail = dict(kind="print", file="048-rail.stl", solid=rail_world())
    peg = [dict(kind="skewer", len=10, at=h, solid=cyl_y(x, PEG_Z, 0.0, 10.0, K.SKEWER_D / 2)) for h, x in zip(HOLE_PEGS, PEG_XS)]
    r_low = dict(kind="ring", t=4, solid=ring_y(PX, PZ, K.BASE_TOP, 4.0))
    lever = dict(kind="print", file="048-lever.stl", solid=lever_world(PHI_A))          # F 가 뺀 자리(뒤)에 있으니 레버도 뺀 자리
    piv = dict(kind="skewer", len=SK_PIV, at=HOLE_PIV, solid=cyl_y(PX, PZ, 0.0, float(SK_PIV), K.SKEWER_D / 2))
    r_top = dict(kind="ring", t=2, solid=ring_y(PX, PZ, PIV_TOP_RING_Y, 2.0))
    return dict(turn=0, view=dict(az=35, el=22, zoom=1.0), steps=[
        dict(text="바닥판과 뒤판을 준비해요. 꼬치 55 mm 1개, 30 mm 2개, 10 mm 2개를 잘라요.", add=[]),
        dict(text="55 mm 꼬치를 뒤판 K5 에 앞에서 꼭 끼우고 뒤로 2 mm 나오게 해요.", add=[s_ax]),
        dict(text="따라 도는 바퀴를 끼워요. 턱이 앞을 보게 하고 뒤판 쪽으로 밀어 두어요.", add=[f_part]),
        dict(text="구동 바퀴를 끼워요. 턱이 뒤(따라 도는 바퀴 쪽)를 보게 해요. 앞에 두꺼운 고리(4 mm)를 끼워요.", add=[d_part, r_front]),
        dict(text="구동 손잡이 꼬치 30 mm 를 구동 바퀴 가장자리 작은 구멍에 꽂아요. 뒤끝이 구동 바퀴 뒷면과 같게 해요.", add=[hand]),
        dict(text="받침판을 바닥판 구멍 P1·Q1 에 맞추고 10 mm 꼬치 2개를 꽂아 밑면과 같게 눌러요. 혹(볼록한 돌기)이 위로 오게 해요.", add=[rail] + peg),
        dict(text=f"고리(4 mm)를 M1 에 놓고 레버를 오른쪽에서 밀어 넣어요. 핀이 따라 도는 바퀴의 둘레 홈에 들어가요. M1 위는 따라 도는 바퀴가 막고 있으니 {SK_PIV} mm 꼬치를 바닥판 밑에서 밀어 올리고, 위 끝에 얇은 고리(2 mm)를 끼워요.",
             add=[r_low, lever, piv, r_top]),
        dict(text="레버 손잡이 기둥을 뒤판 쪽으로 밀면 턱이 물려요(약하게 딸깍할 수 있어요). 구동 손잡이 꼬치를 돌리면 따라 도는 바퀴도 돌아요. 앞으로 당기면 빠져요.", add=[]),
    ])
