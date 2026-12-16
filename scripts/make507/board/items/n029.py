# 029 원판 나선 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m029.ts, 설계표 docs/mm507-sheets/029.md 를 참고.
# 원판 앞면에 나선 능선이 한 바퀴 감겨 있어요. 능선은 랙(톱니 막대)의 이 하나처럼 평기어의 이 사이 홈에 들어가 기어를 밀어요.
# 원판(앞뒤 방향 축)이 한 바퀴 돌면 능선이 바깥쪽으로 한 피치 옮겨 가고, 세로 축 평기어는 이 하나(1/16 바퀴)만큼 돌아요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 층(뒤판 앞면에서 앞으로, 원판 축 I8):
#   뒤 고리 0~2 · 원판 판 2~5 · 능선 5~7.9 · 평기어(세로 축, 가운데 z 19.1) 이끝 5.9~32.3 · 원판 굴대 5~33.6
#   · 손잡이 33.6~38.6(굴대 끝 육각에 끼움) · 앞 고리 38.9~40.9 · 손잡이 꼬치 33.6~58.6
# 평기어는 세로 꼬치(90 mm, 아래·위 받침에 꼭 끼움) 둘레를 돌아요. 기어 아래 관이 아래 받침 기둥 위에 얹혀 높이가 정해지고,
#   기어 위에는 깃 달린 관이 육각으로 물려 함께 돌아요(깃이 1/16 바퀴씩 도는 것이 잘 보여요). 깃 관은 기어가 위로 뜨는 것도 막아요.
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 29
NAME = "원판 나선 기어"
MODEL = "m029"

DEG = math.pi / 180
ALPHA = 20.0 * DEG               # 압력각

# ═════════════════ 치수 ═════════════════
# 3D 모델(×50): 원판 중심 (−17.5, 87.5), 반지름 31, 나선 시작 반지름 26.285, 모듈 1.5, 평기어 이 16개, 기어 축 x = 원판 + 22.75
M = 0.03 * K.UNIT                # 모듈 1.5 (모델과 같음)
NZ = 16                          # 평기어 이 수
P = math.pi * M                  # 피치 4.712 = 능선이 원판 한 바퀴에 옮겨 가는 거리
RG = NZ * M / 2                  # 피치 반지름 12
RA = RG + 0.8 * M                # 이끝 13.2: 보통(13.5)보다 0.3 mm 낮게 깎아 이끝이 0.4 mm 노즐로 나올 만큼 두꺼워요
RF = RG - 1.25 * M               # 이뿌리 10.125
BL_G = 0.15                      # 기어 이 두께에서 뺀 틈
BL_R = 0.25                      # 능선 두께에서 뺀 틈
C_EX = 0.25                      # 기어를 원판에서 더 띄운 거리(이끝 ↔ 원판 앞면 틈을 넉넉하게)

HOLE_DISC = "I8"                 # 원판 축(모델 중심에서 왼쪽 2.5, 위 2.5 옮김)
DX, YD = K.hole(HOLE_DISC)       # (−20, 90)
MODEL_DX, MODEL_DY = -0.35 * K.UNIT, 1.75 * K.UNIT
R_DISC = 0.62 * K.UNIT           # 31
R0 = 0.5257 * K.UNIT             # 나선 시작 반지름 26.285(바깥 끝), 한 바퀴 뒤 R0 − P
BETA0 = math.pi / 2              # 나선이 시작하는 각(원판 위쪽, 모델과 같음)
DISC_T = 3.0                     # 원판 판 두께
Z_DB = 2.0                       # 원판 뒷면(뒤 고리 2 mm 위)
Z_F = Z_DB + DISC_T              # 원판 앞면 5
H_P = 1.25 * M                   # 능선 피치선 높이(앞면에서) 1.875
H_R = 2.9                        # 능선 높이(윗면 너비가 1.3 mm 넘게 남도록 낮춤, 기어 이끝도 낮췄음)
S_R = P / 2 - BL_R               # 피치선에서 능선 두께
WIN_R = (9.5, 17.5)              # 원판 바퀴살 창
SPOKE_W = 4.0
HUB_R = 6.5                      # 원판 굴대(관) 반지름
HEX_AF = 10.0                    # 굴대 끝 육각(마주 보는 변 사이)
SOCKET_AF = HEX_AF + 0.4

G_OFF = R0 - P / 2               # 기어 축이 원판 축에서 오른쪽으로 떨어진 거리 23.93(능선이 지나가는 폭의 가운데)
GX = DX + G_OFF                  # 기어 축 x 3.93
ZG = Z_F + H_P + RG + C_EX       # 기어 축 z 19.125
GW = 5.0                         # 기어 폭(모델 0.1 × 50)
GY0, GY1 = YD - GW / 2, YD + GW / 2   # 87.5 ~ 92.5

# 받침(아래·위 같은 것 2개): 판(뒤판에 꼬치 2개로 고정) + 앞으로 선 기둥(세로 꼬치 구멍)
BR_HOLES = (("J4", "M4"), ("J12", "M12"))
BR_Y = (K.hole("J4")[1], K.hole("J12")[1])   # 50, 130
TAB_T = 8.0
TAB_HW = 5.0                     # 판 위아래 반폭
TAB_X = (K.hole("J4")[0] - 5.0, K.hole("M4")[0] + 5.0)   # −15 ~ 25
PIL_HX, PIL_HY = 5.0, 4.0        # 기둥 반폭(가로), 반두께(위아래)
PIL_TOP = ZG + 5.5               # 기둥 앞끝 z 24.6

TUBE_R = 5.0                     # 기어 아래 관
TUBE_Y0 = BR_Y[0] + PIL_HY       # 54: 아래 기둥 윗면(관이 얹힘)
TUBE_L = GY0 - TUBE_Y0           # 33.5
HK = K.TURN_D + 4.2              # 깃 관 끝 육각(구멍 둘레 살 2.1)
REC_AF = HK + 0.4
REC_D = 2.0                      # 기어 윗면 육각 홈 깊이
KEY_L = 1.8
SLV_R = 6.0                      # 깃 관 반지름
SLV_TOP = BR_Y[1] - PIL_HY - 1.0 # 125: 위 기둥 아래 1 mm
SLV_L = SLV_TOP - GY1            # 32.5
FLAG_L, FLAG_W, FLAG_T = 8.0, 5.0, 2.5   # 깃 끝이 축에서 10.5: 기어가 1 mm 떠도 위 받침 판(앞면 z 8)보다 앞에서 돌아요

# 손잡이
Z_CR0 = 33.6                     # 손잡이 뒷면 = 원판 굴대 어깨(평기어 앞끝 32.3 과 1.3 mm)
CR_T = 5.0
Z_CR1 = Z_CR0 + CR_T             # 38.6
KNOB_R = 20.0                    # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 mm 이상)
ARM_W = 12.0
CR_HUB_R = 8.5
KNOB_PAD_R = 6.0
KNOB_LEN = 25
CRANK0 = 120.0                   # 원판 0° 일 때 손잡이 방향(그림)

# 꼬치·고리
RING_T = 2.0
Z_RING_F = Z_CR1 + 0.3           # 앞 고리 39.5 ~ 41.5
SK_DISC = 50                     # 원판 축: 뒤판 뒷면과 같게 꽂아 앞으로 44
SK_TAB = 15                      # 받침 고정: 뒤판 6 + 판 8 + 1
SK_AX = 90                       # 기어 세로 축: y 45 ~ 135
AX_Y0 = BR_Y[0] - PIL_HY - 1.0   # 45
AX_Y1 = AX_Y0 + SK_AX            # 135


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def cyl_y(x, z, y0, y1, r, seg=48):
    return mf.Manifold.cylinder(y1 - y0, r, r, seg).rotate((-90, 0, 0)).translate((x, y0, z))


def ring_at(x, y, z0, t=RING_T):
    return cyl_z(x, y, z0, z0 + t, K.RING_OD / 2) - cyl_z(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2)


def spokes2d(n, r_out, w, deg0=45.0):
    return unary_union([affinity.rotate(box(0, -w / 2, r_out + 1, w / 2), deg0 + 360.0 / n * i, (0, 0)) for i in range(n)])


def windows2d():
    return circ(WIN_R[1]).difference(circ(WIN_R[0])).difference(spokes2d(4, WIN_R[1], SPOKE_W))


def r_spiral(beta):
    """능선 가운데선 반지름(원판 좌표의 각 β, β0 ~ β0 + 2π)"""
    return R0 - P * (beta - BETA0) / (2 * math.pi)


def ridge_w(h):
    """앞면에서 높이 h 의 능선 너비(랙 이: 피치선에서 S_R, 옆면 20°)"""
    return S_R + 2 * (H_P - h) * math.tan(ALPHA)


H_LOW = -0.3                     # 능선 밑면(판 속으로 0.3 묻음)


# ═════════════════ 원판(능선 + 굴대 + 육각 한 몸) ═════════════════
@lru_cache(None)
def ridge_print(n=360):
    """나선 능선 입체(뽑는 자세 좌표: 원판 뒷면 z' = 0, 앞면 z' = DISC_T)"""
    z_lo, z_hi = DISC_T + H_LOW, DISC_T + H_R
    w_lo, w_hi = ridge_w(H_LOW), ridge_w(H_R)
    verts = []
    for i in range(n + 1):
        b = BETA0 + 2 * math.pi * i / n
        r = r_spiral(b)
        u = (math.cos(b), math.sin(b))
        for rr, z in ((r - w_lo / 2, z_lo), (r - w_hi / 2, z_hi), (r + w_hi / 2, z_hi), (r + w_lo / 2, z_lo)):
            verts.append((rr * u[0], rr * u[1], z))
    tris = []

    def quad(a, b, c, d):
        tris.extend([(a, b, c), (a, c, d)])
    for i in range(n):
        s0, s1 = 4 * i, 4 * (i + 1)
        quad(s0 + 0, s0 + 1, s1 + 1, s1 + 0)
        quad(s0 + 1, s0 + 2, s1 + 2, s1 + 1)
        quad(s0 + 2, s0 + 3, s1 + 3, s1 + 2)
        quad(s0 + 3, s0 + 0, s1 + 0, s1 + 3)
    quad(0, 3, 2, 1)
    l = 4 * n
    quad(l + 0, l + 1, l + 2, l + 3)
    tri = np.array(tris, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=np.array(verts, dtype=np.float32), tri_verts=tri))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=np.array(verts, dtype=np.float32), tri_verts=tri[:, ::-1].copy()))
    return m


@lru_cache(None)
def disc_print():
    """뒷면이 바닥(z' = 0). 판 3 mm 위로 능선, 가운데 굴대가 서고 끝은 육각. 받침 필요 없음"""
    hz = Z_CR0 - Z_DB                    # 굴대 어깨 높이 32.2
    plate = circ(R_DISC, 192).difference(windows2d())
    m = K.prism(plate, 0, DISC_T)
    m = m + ridge_print()
    m = m + K.prism(circ(HUB_R, 64), DISC_T - 0.5, hz)
    m = m + K.prism(K.hex_shape(across=HEX_AF), hz - 0.5, hz + CR_T)
    return m - K.prism(K.turn_hole(), -1, hz + CR_T + 1)


def disc_asm(theta=0.0):
    """원판을 앞에서 보아 반시계로 theta(도) 돌린 자세"""
    return disc_print().rotate((0, 0, theta)).translate((DX, YD, Z_DB))


# ═════════════════ 평기어 + 아래 관(한 몸) ═════════════════
@lru_cache(None)
def gear2d():
    return K.gear(NZ, M, bl=BL_G).intersection(circ(RA, 256))


@lru_cache(None)
def gear_print():
    """기어 윗면(육각 홈)이 바닥(z' = 0), 관이 위로. 조립하면 관이 아래로 가요"""
    m = K.prism(gear2d(), 0, GW)
    m = m + K.prism(circ(TUBE_R, 64), GW - 0.01, GW + TUBE_L)
    m = m - K.prism(K.hex_shape(across=REC_AF), -1, REC_D)
    return m - K.prism(K.turn_hole(), -1, GW + TUBE_L + 1)


def phi_of(theta):
    """원판 각 θ(도) → 기어 각(도, 위에서 본 (x, z) 평면에서 x → z 쪽이 +). 원판 1바퀴 = 기어 1/16 바퀴"""
    th0 = 360.0 * (R0 - P / 2 - (R0 - 0.75 * P)) / P     # 능선이 기어 축 바로 아래(이 홈 가운데)를 지나는 원판 각 = 90°
    return -90.0 - 180.0 / NZ + PHI_TRIM + (theta - th0) / NZ


# 능선은 원호라 기어 폭 양 끝(위아래 2.5 mm)에서 안쪽으로 약 0.12 mm 휘어요. 그만큼 홈 가운데를 맞추는 기어 각 보정(도)
PHI_TRIM = -0.46


def gear_asm(phi=0.0, base=None):
    m = gear_print() if base is None else base
    return m.rotate((0, 0, phi)).rotate((90, 0, 0)).translate((GX, GY1, ZG))


@lru_cache(None)
def gear_teeth_print():
    return K.prism(gear2d(), 0, GW)


# ═════════════════ 깃 달린 관 ═════════════════
def flag2d():
    return unary_union([LineString([(0, 0), (FLAG_L, 0)]).buffer(FLAG_W / 2, 32), circ(SLV_R, 64)])


@lru_cache(None)
def flag_print():
    """깃 판이 바닥(z' = 0), 관이 위로 서고 끝에 육각(기어 윗면 홈에 끼움). 조립하면 깃이 위"""
    m = K.prism(flag2d(), 0, FLAG_T)
    m = m + K.prism(circ(SLV_R, 64), FLAG_T - 0.01, SLV_L)
    m = m + K.prism(K.hex_shape(across=HK), SLV_L - 0.01, SLV_L + KEY_L)
    return m - K.prism(K.turn_hole(), -1, SLV_L + KEY_L + 1)


def flag_asm(phi=0.0):
    return flag_print().rotate((0, 0, phi)).rotate((90, 0, 0)).translate((GX, SLV_TOP, ZG))


# ═════════════════ 손잡이 ═════════════════
def crank2d():
    arm = LineString([(0, 0), (KNOB_R, 0)]).buffer(ARM_W / 2, 48)
    g = unary_union([arm, circ(CR_HUB_R, 64), circ(KNOB_PAD_R, 48, KNOB_R, 0)])
    return g.difference(K.hex_shape(across=SOCKET_AF)).difference(K.fit_hole(KNOB_R, 0))


@lru_cache(None)
def crank_print():
    """납작하게(받침 없음). 가운데 육각 구멍, 끝에 손잡이 꼬치 구멍(꼭 끼움)"""
    return K.prism(crank2d(), 0, CR_T)


def crank_asm(theta=0.0):
    return crank_print().rotate((0, 0, theta + CRANK0)).translate((DX, YD, Z_CR0))


def knob_xy(theta=0.0):
    a = math.radians(theta + CRANK0)
    return DX + KNOB_R * math.cos(a), YD + KNOB_R * math.sin(a)


def knob_skewer(theta=0.0):
    x, y = knob_xy(theta)
    return cyl_z(x, y, Z_CR0, Z_CR0 + KNOB_LEN, K.SKEWER_D / 2, 32)


# ═════════════════ 받침 ═════════════════
def bracket_tab2d():
    """판(기어 축 x 가 0). 뒤판 구멍 둘(J·M 열)에 꼭 끼는 꼬치 구멍"""
    hx = [K.hole(h)[0] - GX for h in BR_HOLES[0]]
    t = box(TAB_X[0] - GX, -TAB_HW, TAB_X[1] - GX, TAB_HW)
    return t.difference(unary_union([K.fit_hole(x, 0) for x in hx]))


@lru_cache(None)
def bracket_print():
    """뒤판에 닿는 면이 바닥(z = 0). 판 8 mm 위로 기둥이 서고, 기둥 앞쪽에 세로 꼬치 구멍(뽑을 때 가로로 눕는 구멍 —
    위가 45° 로 좁아지다 평평하게 끝나는 모양이라 받침 없이 뽑혀요)"""
    m = K.prism(bracket_tab2d(), 0, TAB_T)
    m = m + bx(-PIL_HX, PIL_HX, -PIL_HY, PIL_HY, TAB_T - 0.5, PIL_TOP)
    r = K.FIT_D / 2
    k = r * math.sqrt(0.5)
    tri = Polygon([(-k, ZG + k), (0.0, ZG + r * math.sqrt(2)), (k, ZG + k)]).intersection(box(-r, ZG, r, ZG + r))
    hole = unary_union([circ(r, 64, 0.0, ZG), tri])                                  # (x, z) 평면 모양
    hole3 = K.prism(hole, -PIL_HY - 1, PIL_HY + 1).transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])   # (x, z, −y) → (x, y, z), 앞뒤 대칭이라 −y 도 같아요
    return m - hole3


def bracket_asm(k):
    return bracket_print().translate((GX, BR_Y[k], 0.0))


# ═════════════════ 목록 ═════════════════
def disc_p():
    return disc_print()


def gear_p():
    return gear_print()


def flag_p():
    return flag_print()


def crank_p():
    return crank_print()


def bracket_p():
    return bracket_print()


PARTS = [
    dict(file="029-disc.stl", label="나선 원판(능선·굴대·육각 끝 한 몸, 지름 62 mm)", count=1, make=disc_p,
         pose="뒷면(평평한 면)을 바닥에 놓고 능선과 굴대가 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="029-gear.stl", label="평기어(이 16개) + 아래 관(한 몸)", count=1, make=gear_p,
         pose="육각 홈이 있는 면을 바닥에 놓고 관이 위로 서게 뽑아요. 홈 천장은 2~3 mm 짧은 다리라 받침 필요 없음"),
    dict(file="029-flag.stl", label="깃 달린 관(기어와 함께 돌아요)", count=1, make=flag_p,
         pose="깃 판을 바닥에 놓고 관이 위로 서게 뽑아요. 받침 필요 없음"),
    dict(file="029-crank.stl", label="손잡이(크랭크)", count=1, make=crank_p,
         pose="납작하게 놓고 뽑아요. 받침 필요 없음"),
    dict(file="029-bracket.stl", label="기어 축 받침(아래·위 같은 것)", count=2, make=bracket_p,
         pose="뒤판에 닿는 판을 바닥에 놓고 기둥이 위로 서게 뽑아요. 기둥의 가로 꼬치 구멍은 위가 뾰족하게 좁아지는 모양이라 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_DISC, count=1, use="원판 축(뒤판 뒷면과 같게, 뒤 고리·앞 고리)", at=[HOLE_DISC]),
    dict(len=SK_TAB, count=4, use="받침을 뒤판에 고정(받침 판 구멍을 지나 뒤판까지)", at=list(BR_HOLES[0]) + list(BR_HOLES[1])),
    dict(len=SK_AX, count=1, use="평기어 세로 축(아래·위 받침 기둥에 꼭 끼움)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

GUIDE = dict(
    principle="원판 앞면에 나선 모양 능선(볼록한 줄)이 한 바퀴 감겨 있어요. 이 능선이 평기어의 이 사이 홈에 들어가 있어요. "
              "손잡이로 원판을 돌리면 능선이 홈을 바깥쪽으로 밀어 평기어가 돌아요. 원판은 앞뒤 방향 축으로, 평기어는 세로 축으로 돌아서 두 축이 직각이에요. "
              "원판이 한 바퀴 돌면 능선이 이 하나 거리만큼 옮겨 가서, 이가 16개인 평기어는 1/16 바퀴만 돌아요. 아주 천천히 돌리는 장치예요.",
    steps=[
        f"꼬치를 잘라요. {SK_DISC} mm 1개, {SK_TAB} mm 4개, {SK_AX} mm 1개, {KNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"원판 축: {HOLE_DISC} 구멍에 {SK_DISC} mm 꼬치를 뒤에서 꼭 끼워 끝이 뒤판 뒷면과 같게 해요. 2 mm 고리를 뒤판 앞면까지 밀어 넣고, 나선 원판을 가운데 축(굴대)이 앞으로 오게 끼워요.",
        f"아래 받침: 받침 판을 뒤판에 대고 판 구멍을 {BR_HOLES[0][0]}·{BR_HOLES[0][1]} 구멍에 맞춰 {SK_TAB} mm 꼬치 2개로 고정해요. "
        f"{SK_AX} mm 꼬치를 받침 기둥의 세로 구멍에 위에서 끝까지 꽂아 세워요.",
        "평기어를 관이 아래로 가게 세로 꼬치에 끼워 내려요. 원판의 능선이 기어 이 사이 홈으로 미끄러져 들어가게 원판을 살짝 돌려 가며 내려요. 관이 받침 기둥에 얹혀요.",
        f"깃(기어와 함께 도는 바늘 모양 판)이 달린 관을 육각 끝이 아래로 가게 꼬치에 끼워 기어 윗면 육각 홈에 맞춰 넣어요. 위 받침 기둥 구멍을 꼬치 끝에 끼우고 판을 {BR_HOLES[1][0]}·{BR_HOLES[1][1]} 구멍에 맞춰 {SK_TAB} mm 꼬치 2개로 고정해요.",
        f"손잡이의 육각 구멍을 원판 굴대 끝 육각에 끼우고 앞에 2 mm 고리를 끼워요. 손잡이 끝 구멍에 {KNOB_LEN} mm 꼬치를 꽂아 손잡이로 써요.",
        "손잡이를 반시계 방향으로 천천히 돌려요. 원판이 한 바퀴 돌 때마다 깃이 이 하나만큼(1/16 바퀴) 돌아요.",
    ],
    ask=[
        "원판을 16바퀴 돌리면 깃은 몇 바퀴 돌까요? 깃을 한 바퀴 돌리려면 손잡이를 몇 번 돌려야 하나요?",
        "깃(평기어)을 손으로 돌려서 원판을 돌릴 수 있을까요? 능선이 기어 이를 밀 때와 기어 이가 능선을 밀 때 무엇이 다른지 생각해 봐요.",
    ],
    simplify=[
        f"원판 축은 가장 가까운 구멍 {HOLE_DISC} 에 맞추려고 3D 모델보다 왼쪽으로 {abs(DX - MODEL_DX):.1f} mm, 위로 {abs(YD - MODEL_DY):.1f} mm 옮겼어요. "
        f"평기어 축은 원판 축에서 {G_OFF:.1f} mm 오른쪽(모델 22.8 mm)에 두어, 능선이 지나가는 폭의 한가운데에서 기어를 밀게 했어요.",
        "모듈(이 크기) 1.5 mm, 기어 이 16개, 나선 시작 반지름과 원판 크기는 3D 모델과 같아요. 능선 단면은 톱니 막대(랙)의 이 모양(옆면 20°)으로 만들어 기어 이와 고르게 맞물리게 했어요.",
        "모델의 세로 막대 축 대신 꼬치 하나를 아래·위 받침 기둥에 꼭 끼우고, 평기어는 그 둘레를 돌아요. 기어 아래 관이 아래 받침에 얹혀 기어 높이가 정해져요.",
        "모델의 깃(노란 표시)은 기어 위 관 끝의 깃 판으로 만들었어요. 육각으로 기어에 물려 함께 돌고, 기어가 위로 뜨는 것도 막아요.",
        "원판을 돌릴 손잡이는 원래 그림에 없어요. 원판 굴대 끝 육각에 손잡이를 끼워 평기어보다 앞에서 돌리게 했어요.",
        f"평기어 이끝을 보통보다 {RG + M - RA:.1f} mm 낮게 깎고 능선 높이도 {H_R:g} mm 로 조금 낮췄어요. 뾰족한 끝이 너무 가늘면 0.4 mm 노즐로 잘 안 나오기 때문이에요. 맞물리는 데는 문제없어요(검사로 확인).",
    ],
    note="원판은 뒷면, 평기어는 육각 홈 면, 깃 관은 깃 판, 손잡이는 납작하게, 받침은 판을 바닥에 놓고 뽑아요(받침 없음). "
         f"능선 윗면(약 {ridge_w(H_R):.1f} mm)과 기어 이끝(약 1.2 mm)은 가늘어서 0.4 mm 노즐, 층 0.2 mm 이하, 벽 3겹 이상을 권해요. "
         "기어가 뻑뻑하면 능선 옆면을 사포로 살짝 다듬어요.",
)


# ═════════════════ 검사용 입체 ═════════════════
def disc_skewer():
    return cyl_z(DX, YD, -K.BOARD_T, SK_DISC - K.BOARD_T, K.SKEWER_D / 2)


def axle_skewer():
    return cyl_y(GX, ZG, AX_Y0, AX_Y1, K.SKEWER_D / 2)


def tab_skewer(name):
    x, y = K.hole(name)
    return cyl_z(x, y, -K.BOARD_T, SK_TAB - K.BOARD_T, K.SKEWER_D / 2, 32)


def statics():
    d = dict(board=bx(-115, 115, 3, 173, -K.BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -33, 63),
             brL=bracket_asm(0), brU=bracket_asm(1), dsk=disc_skewer(), ask=axle_skewer(),
             ringB=ring_at(DX, YD, 0.0), ringF=ring_at(DX, YD, Z_RING_F))
    for h in BR_HOLES[0] + BR_HOLES[1]:
        d["tab" + h] = tab_skewer(h)
    return d


def movers(theta):
    ph = phi_of(theta)
    return dict(disc=disc_asm(theta), crank=crank_asm(theta), knob=knob_skewer(theta), gear=gear_asm(ph), flag=flag_asm(ph))


# 붙어 도는 짝(꼬치가 구멍 속, 육각이 홈 속, 얹힌 면): 겹침 0 이어야 하지만 접한 면은 허용
SKIP = {("crank", "knob")}


# ═════════════════ 맞물림 계산 ═════════════════
CROP = None


def crop_box():
    return bx(GX - RA - 2, GX + RA + 2, GY0 - 1, GY1 + 1, Z_F - 1.0, ZG)


def mesh_overlap(theta, dphi=0.0):
    """원판(θ)과 평기어 이(기어 각 φ(θ) + dphi) 겹친 부피 mm³"""
    d = disc_asm(theta) ^ crop_box()
    g = gear_asm(phi_of(theta) + dphi, gear_teeth_print())
    return vol(d ^ g)


def free_play(theta, lim=8.0, it=14):
    """기어를 두 쪽으로 얼마나 돌릴 수 있는지(도). 둘 다 작으면 능선이 홈에 물려 있음"""
    out = []
    for sgn in (1, -1):
        if mesh_overlap(theta, sgn * lim) < 1e-3:
            out.append(lim)
            continue
        lo, hi = 0.0, lim
        for _ in range(it):
            mid = (lo + hi) / 2
            if mesh_overlap(theta, sgn * mid) < 1e-3:
                lo = mid
            else:
                hi = mid
        out.append(lo)
    return out


def ridge_cross(theta):
    """θ 에서 기어 쪽(오른쪽 수평선) 능선 가운데 반지름"""
    b = (-math.radians(theta)) % (2 * math.pi)
    while b < BETA0:
        b += 2 * math.pi
    while b >= BETA0 + 2 * math.pi:
        b -= 2 * math.pi
    return r_spiral(b)


# ═════════════════ 그림 ═════════════════
def spiral_band(theta=0.0, w=None, n=480):
    w = ridge_w(0.0) if w is None else w
    pts = []
    for i in range(n + 1):
        b = BETA0 + 2 * math.pi * i / n
        r = r_spiral(b)
        a = b + math.radians(theta)
        pts.append((DX + r * math.cos(a), YD + r * math.sin(a)))
    return LineString(pts).buffer(w / 2, 8, cap_style=2)


def disc_front(theta=0.0):
    plate = affinity.translate(affinity.rotate(circ(R_DISC, 192).difference(windows2d()).difference(K.turn_hole()), theta, origin=(0, 0)), DX, YD)
    return plate


def hub_front():
    return circ(HUB_R, 64, DX, YD).difference(K.turn_hole(DX, YD))


def gear_front():
    """앞에서 본 평기어(옆모습 띠) + 아래 관 + 깃 관"""
    return unary_union([box(GX - RA, GY0, GX + RA, GY1)])


def tube_front():
    return box(GX - TUBE_R, TUBE_Y0, GX + TUBE_R, GY0)


def sleeve_front():
    return box(GX - SLV_R, GY1, GX + SLV_R, SLV_TOP)


def flag_front():
    return box(GX - SLV_R, SLV_TOP - FLAG_T, GX + FLAG_L + FLAG_W / 2, SLV_TOP)


def bracket_front(k):
    y = BR_Y[k]
    return box(TAB_X[0], y - TAB_HW, TAB_X[1], y + TAB_HW)


def pillar_front(k):
    y = BR_Y[k]
    return box(GX - PIL_HX, y - PIL_HY, GX + PIL_HX, y + PIL_HY)


def crank_front(theta=0.0):
    return affinity.translate(affinity.rotate(crank2d(), theta + CRANK0, origin=(0, 0)), DX, YD)


def draw_assembly():
    f = K.Fig(1080, 840)
    f.text(20, 28, f"{NO:03d} {NAME} — 뒤판 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 진한 주황 띠 = 나선 능선, 갈색 원 = 꼬치 끝(파란 글자 = 꽂는 구멍). 평기어는 옆에서 본 띠로 보여요", "s", "start", px=True)
    th = 0.0
    f.at(357, 633, 3.6)
    f.board(cols=("C", "O"), rows=(2, 13))
    for k in (0, 1):
        f.printed(bracket_front(k), 0.6)
    f.path(box(GX - K.SKEWER_D / 2, AX_Y0, GX + K.SKEWER_D / 2, AX_Y1), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(disc_front(th), 0.75)
    f.path(spiral_band(th), "#f59e0b", "#9a3412", 0.9)
    f.printed(hub_front(), 1.0)
    for k in (0, 1):
        f.printed(pillar_front(k), 1.0)
    f.printed(tube_front(), 1.0)
    f.printed(sleeve_front(), 1.0)
    f.printed(flag_front(), 1.0)
    f.printed(gear_front(), 1.0, "hp2", 1.4)
    for i in range(-8, 9):
        xx = GX + RG * math.sin(math.radians((i + 0.5) * 360 / NZ))
        if abs(xx - GX) < RA - 1.0:
            f.line(xx, GY0, xx, GY1, "dim")
    f.printed(crank_front(th), 0.95)
    for h in [HOLE_DISC] + list(BR_HOLES[0]) + list(BR_HOLES[1]):
        x, y = K.hole(h)
        f.skewer_end(x, y, h, dy=-8.0 if h in BR_HOLES[0] else 7.5)
    kx, ky = knob_xy(th)
    f.skewer_end(kx, ky, "")
    f.arc_arrow(DX, YD, R_DISC + 4, 200, 250)
    f.text(DX - R_DISC - 11, YD - 26, "반시계", "s")
    f.label(DX - 14, YD - 24, -86, 44, "나선 원판", anchor="start")
    f.label(DX + 4, YD - 22.5, -86, 32, "나선 능선(한 바퀴)", anchor="start")
    f.label(GX + RA - 1, GY1, 22, 107, "평기어(이 16개, 축은 세로)", anchor="start")
    f.label(GX + FLAG_L, SLV_TOP - 1, 22, 120, "깃", anchor="start")
    f.label(GX + TUBE_R, 70, 22, 70, "기어 아래 관", anchor="start")
    f.label(TAB_X[1], BR_Y[0], 30, 38, "아래 받침", anchor="start")
    f.label(TAB_X[1], BR_Y[1] + 2, 30, 131, "위 받침", anchor="start")
    f.label(kx - 3, ky + 3, -86, 136, "손잡이(맨 앞)", anchor="start")
    f.label(GX + K.SKEWER_D / 2, AX_Y1 - 0.5, 30, 140, f"세로 꼬치 {SK_AX} mm", anchor="start")
    # ── 위에서 내려다본 자름면(원판 축 높이) ──
    f.text(640, 80, "위에서 본 자름면(I8 줄 높이): 능선이 기어 이 사이에", "t", "start", px=True)
    f.text(640, 98, "들어가 있어요. 위쪽이 뒤판, 아래쪽이 앞이에요", "t", "start", px=True)
    s2 = 8.0
    f.at(700 - s2 * (DX + 12), 160, s2)
    zz = lambda g: affinity.scale(g, 1, -1, origin=(0, 0))
    f.path(zz(box(DX + 12, -K.BOARD_T, GX + RA + 4, 0)), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(zz(box(DX + 12, 0, GX + RA + 4, Z_DB)), "#ffffff", "#cbd5e1", 0.6, 1.0, dash="2 2")
    f.printed(zz(box(DX + 12, Z_DB, DX + R_DISC, Z_F)), 0.7)
    rc = ridge_cross(th)
    rid = Polygon([(DX + rc - ridge_w(0) / 2, Z_F), (DX + rc - ridge_w(H_R) / 2, Z_F + H_R), (DX + rc + ridge_w(H_R) / 2, Z_F + H_R), (DX + rc + ridge_w(0) / 2, Z_F)])
    f.path(zz(rid), "#f59e0b", "#9a3412", 1.0)
    gp = affinity.translate(affinity.rotate(gear2d(), phi_of(th), origin=(0, 0)), GX, ZG)
    f.printed(zz(gp.difference(K.turn_hole(GX, ZG))), 1.0, "hp2", 1.2)
    f.path(zz(Point(GX, ZG).buffer(K.SKEWER_D / 2, 32)), "#d9b47a", "#6b4f2a", 0.9)
    f.path(zz(Point(GX, ZG).buffer(RG, 96).exterior.buffer(0.08)), "none", "#2563eb", 0.8, 1.0, dash="2 2")
    f.text(GX + RA + 1.5, -ZG, "평기어", "s", "start")
    f.label(DX + R_DISC - 1, -(Z_DB + Z_F) / 2, GX + RA + 1.5, -Z_F + 1.0, "원판 판", anchor="start")
    f.label(DX + rc + 0.8, -(Z_F + H_R / 2), GX + RA + 1.5, -Z_F - 4.5, "능선", anchor="start")
    f.text(GX, -ZG - RA - 2.5, "세로 꼬치 둘레를 돌아요", "s")
    f.text(DX + 14, 2.0, "뒤판", "s", "start")
    # ── 옆에서 본 모습(오른쪽에서, 가로 = 앞뒤) ──
    f.text(640, 466, "오른쪽에서 본 모습 (왼쪽이 뒤판, 오른쪽이 앞)", "t", "start", px=True)
    s3 = 3.2
    f.at(700 + 6 * s3, 935, s3)
    f.path(box(-K.BOARD_T, 40, 0, 140), "#e8d3b0", "#9a7b4f", 1.0)
    for k in (0, 1):
        y = BR_Y[k]
        f.printed(box(0, y - TAB_HW, TAB_T, y + TAB_HW), 0.6)
        f.printed(box(0, y - PIL_HY, PIL_TOP, y + PIL_HY), 0.9)
    f.path(box(0, YD - K.RING_OD / 2, RING_T, YD + K.RING_OD / 2), "#dbe3ec", "#64748b", 0.9)
    f.printed(box(Z_DB, YD - R_DISC, Z_F, YD + R_DISC), 0.7)
    f.path(box(Z_F, YD - R0 - 2, Z_F + H_R, YD + R0 + 2), "#f59e0b", "#9a3412", 0.8)
    f.printed(box(Z_F, YD - HUB_R, Z_CR1, YD + HUB_R), 0.8)
    f.path(box(ZG - K.SKEWER_D / 2, AX_Y0, ZG + K.SKEWER_D / 2, AX_Y1), "#d9b47a", "#6b4f2a", 0.9)
    f.printed(box(ZG - TUBE_R, TUBE_Y0, ZG + TUBE_R, GY0), 1.0)
    f.printed(box(ZG - SLV_R, GY1, ZG + SLV_R, SLV_TOP), 1.0)
    f.printed(box(ZG - FLAG_L - FLAG_W / 2, SLV_TOP - FLAG_T, ZG + SLV_R, SLV_TOP), 1.0)
    f.printed(box(ZG - RA, GY0, ZG + RA, GY1), 1.0, "hp2", 1.3)
    f.printed(box(Z_CR0, YD - CR_HUB_R, Z_CR1, YD + KNOB_R + KNOB_PAD_R), 0.95)
    f.path(box(Z_CR0, YD + KNOB_R - K.SKEWER_D / 2, Z_CR0 + KNOB_LEN, YD + KNOB_R + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    f.path(box(Z_RING_F, YD - K.RING_OD / 2, Z_RING_F + RING_T, YD + K.RING_OD / 2), "#dbe3ec", "#64748b", 0.9)
    f.path(box(-K.BOARD_T, YD - K.SKEWER_D / 2, SK_DISC - K.BOARD_T, YD + K.SKEWER_D / 2), "none", "#6b4f2a", 0.7, 1.0, dash="2 2")
    f.text(-3, 37, "뒤판", "s")
    f.text(ZG, AX_Y1 + 2.5, "세로 꼬치", "s")
    f.text(Z_CR0 + KNOB_LEN - 4, YD + KNOB_R + 5.5, "손잡이 꼬치", "s")
    f.text(ZG + RA + 1.5, GY0 - 4.5, "평기어", "s", "start")
    f.text(ZG + SLV_R + 2, SLV_TOP - 2, "깃", "s", "start")
    f.text(Z_F + 1, YD - R_DISC - 4, "원판", "s", "start")
    # 범례
    lines = [f"꼬치: {SK_DISC} mm × 1 ({HOLE_DISC}), {SK_TAB} mm × 4 ({', '.join(BR_HOLES[0] + BR_HOLES[1])}), {SK_AX} mm × 1 (기어 세로 축), {KNOB_LEN} mm × 1 (손잡이)",
             "멈춤 고리 2 mm × 2 (원판 축 뒤·앞). 사서 쓰는 것: 없음",
             "손잡이를 반시계로 한 바퀴 돌리면 능선이 이 하나 거리(4.7 mm)만큼 바깥으로 옮겨 가고, 평기어와 깃은 1/16 바퀴 돌아요."]
    for i, ln in enumerate(lines):
        f.text(20, 600 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1080, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # ── 원판 앞모습 ──
    s1 = 3.4
    f.at(190, 190 + 30, s1)
    title(190, 60, "① 나선 원판 앞모습 (1개)")
    f.printed(circ(R_DISC, 192).difference(windows2d()).difference(K.turn_hole()), 0.8)
    f.path(affinity.translate(spiral_band(0.0), -DX, -YD), "#f59e0b", "#9a3412", 0.9)
    f.path(circ(HUB_R, 64).difference(K.turn_hole()), "#fde7c8", "#9a3412", 1.0)
    f.path(K.hex_shape(across=HEX_AF), "none", "#9a3412", 0.8, 1.0, dash="2 2")
    f.dimension(-R_DISC, -R_DISC - 3, R_DISC, -R_DISC - 3, f"지름 {2 * R_DISC:g}", off=(0, 12))
    f.label(0, R0, 14, R_DISC + 8, f"능선 시작 반지름 {R0:.1f}", anchor="start")
    f.label(0, -(R0 - P) + 1, -36, -R_DISC + 2, f"끝 {R0 - P:.1f}", anchor="end")
    # ── 원판 옆모습 ──
    s2 = 3.0
    f.at(470, 300, s2)
    title(470, 60, "원판 옆모습 (뒷면이 아래)")
    hz = Z_CR0 - Z_DB
    side = unary_union([box(-R_DISC, 0, R_DISC, DISC_T), box(-HUB_R, 0, HUB_R, hz), box(-HEX_AF / 2, hz, HEX_AF / 2, hz + CR_T)])
    f.printed(side)
    for xr in (R0 - P * 0.25, -(R0 - P * 0.75)):
        f.path(Polygon([(xr - ridge_w(0) / 2, DISC_T), (xr - ridge_w(H_R) / 2, DISC_T + H_R), (xr + ridge_w(H_R) / 2, DISC_T + H_R), (xr + ridge_w(0) / 2, DISC_T)]), "#f59e0b", "#9a3412", 0.9)
    f.dimension(R_DISC + 3, 0, R_DISC + 3, DISC_T, f"판 {DISC_T:g}", off=(16, 2))
    f.dimension(-R_DISC - 3, 0, -R_DISC - 3, hz + CR_T, f"{hz + CR_T:.1f}", off=(-18, 0))
    f.text(HUB_R + 2, hz - 6, f"굴대 Ø{2 * HUB_R:g}", "s", "start")
    f.text(HEX_AF / 2 + 2, hz + 2, f"육각 {HEX_AF:g}", "s", "start")
    f.text(0, -6, f"능선 높이 {H_R:g}, 아래 너비 {ridge_w(0):.1f}, 윗면 {ridge_w(H_R):.1f}", "s")
    # ── 평기어 ──
    s4 = 4.4
    f.at(820, 175, s4)
    title(820, 60, "② 평기어 + 아래 관 (1개)")
    f.printed(gear2d().difference(K.hex_shape(across=REC_AF)), 0.95, "hp2", 1.2)
    f.path(K.hex_shape(across=REC_AF).difference(K.turn_hole()), "#fde7c8", "#9a3412", 0.9)
    f.path(K.turn_hole(), "#ffffff", "#9a3412", 0.9)
    f.dimension(-RA, -RA - 3, RA, -RA - 3, f"이끝 Ø{2 * RA:g}", off=(0, 12))
    f.text(0, RA + 3, f"이 {NZ}개, 모듈 {M:g}", "s")
    f.at(820, 470, 2.6)
    title(820, 300, "평기어 옆모습 (육각 홈 면이 아래)")
    f.printed(unary_union([box(-RA, 0, RA, GW), box(-TUBE_R, 0, TUBE_R, GW + TUBE_L)]))
    f.dimension(RA + 3, 0, RA + 3, GW, f"폭 {GW:g}", off=(16, 2))
    f.dimension(-RA - 3, 0, -RA - 3, GW + TUBE_L, f"{GW + TUBE_L:g}", off=(-16, 0))
    f.text(TUBE_R + 2, GW + TUBE_L / 2, f"관 Ø{2 * TUBE_R:g}", "s", "start")
    f.text(0, -6, f"바닥 면에 육각 홈 {REC_AF:.1f}, 깊이 {REC_D:g}", "s")
    # ── 깃 관 ──
    f.at(140, 620, 3.2)
    title(170, 540, "③ 깃 달린 관 (1개)")
    f.printed(flag2d().difference(K.turn_hole()))
    f.dimension(0, -SLV_R - 3, FLAG_L + FLAG_W / 2, -SLV_R - 3, f"{FLAG_L + FLAG_W / 2:g}", off=(0, 12))
    f.text(4, SLV_R + 3, "깃 판(바닥)", "s")
    f.at(250, 800, 2.6)
    f.printed(unary_union([box(-FLAG_L - FLAG_W / 2, 0, SLV_R, FLAG_T), box(-SLV_R, 0, SLV_R, SLV_L), box(-HK / 2, SLV_L, HK / 2, SLV_L + KEY_L)]))
    f.dimension(SLV_R + 3, 0, SLV_R + 3, SLV_L + KEY_L, f"{SLV_L + KEY_L:.1f}", off=(16, 0))
    f.text(HK / 2 + 2, SLV_L + 3, f"육각 {HK:.1f}", "s", "start")
    # ── 손잡이 ──
    f.at(470, 640, 3.4)
    title(530, 540, "④ 손잡이 (1개, 납작하게)")
    f.printed(crank2d())
    f.dimension(0, -CR_HUB_R - 3, KNOB_R, -CR_HUB_R - 3, f"{KNOB_R:g}", off=(0, 12))
    f.label(KNOB_R, 2.5, KNOB_R + 2, 14, f"꼬치 구멍 Ø{K.FIT_D:g}", anchor="start")
    f.label(-2, 3, -6, 15, f"육각 구멍 {SOCKET_AF:g}", anchor="end")
    f.text(KNOB_R / 2, -CR_HUB_R - 16, f"두께 {CR_T:g}", "s")
    # ── 받침 ──
    f.at(860, 620, 2.9)
    title(860, 540, "⑤ 기어 축 받침 (2개) 앞모습")
    f.printed(bracket_tab2d(), 0.7)
    f.printed(box(-PIL_HX, -PIL_HY, PIL_HX, PIL_HY))
    f.dimension(TAB_X[0] - GX, TAB_HW + 3, TAB_X[1] - GX, TAB_HW + 3, f"{TAB_X[1] - TAB_X[0]:g}", off=(0, -8))
    f.text(0, -TAB_HW - 5, f"판 구멍 사이 {K.hole(BR_HOLES[0][1])[0] - K.hole(BR_HOLES[0][0])[0]:g} (J·M 열)", "s")
    f.at(880, 850, 2.9)
    f.text(860, 690, "옆모습(판이 아래)", "s", px=True)
    side = box(-PIL_HY - 1, 0, PIL_HY + 1, TAB_T).union(box(-PIL_HY, 0, PIL_HY, PIL_TOP)).difference(Point(0, ZG).buffer(K.FIT_D / 2, 32))
    f.printed(side)
    f.dimension(PIL_HY + 3, 0, PIL_HY + 3, PIL_TOP, f"{PIL_TOP:.1f}", off=(16, 0))
    f.label(0, ZG, -10, ZG + 6, f"세로 꼬치 구멍 Ø{K.FIT_D:g}", anchor="end")
    # ── 표 ──
    y = 930
    cols = [
        (40, ["꼬치 자르기 (지름 5 mm 대나무 꼬치)", f"{SK_DISC} mm × 1  원판 축 {HOLE_DISC}", f"{SK_TAB} mm × 4  받침 고정", f"{SK_AX} mm × 1  평기어 세로 축", f"{KNOB_LEN} mm × 1  손잡이"]),
        (520, ["멈춤 고리(공용) 2 mm × 2개", "사서 쓰는 것: 없음", "뽑을 부품: 원판·평기어·깃 관·손잡이 각 1, 받침 2"]),
    ]
    for x, ls in cols:
        for i, ln in enumerate(ls):
            f.text(x, y - 18 + 17 * i, ln, "s", "start", px=True)
    f.h = 1020
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    th = 0.0
    disc = unary_union([disc_front(th), spiral_band(th)])
    hub = hub_front()
    ring = circ(K.RING_OD / 2, 48, DX, YD).difference(circ(K.RING_D / 2, 24, DX, YD))
    brl = unary_union([bracket_front(0), pillar_front(0)])
    bru = unary_union([bracket_front(1), pillar_front(1)])
    axs = box(GX - K.SKEWER_D / 2, AX_Y0, GX + K.SKEWER_D / 2, AX_Y1)
    gear = unary_union([gear_front(), tube_front()])
    flag = unary_union([sleeve_front(), flag_front()])
    crank = crank_front(th)
    kx, ky = knob_xy(th)
    knob = circ(K.SKEWER_D / 2 + 0.4, 24, kx, ky)
    steps = [
        dict(cap=f"{HOLE_DISC} 구멍에 {SK_DISC} mm 꼬치를 꽂고 2 mm 고리를 끼운 뒤, 나선 원판을 굴대가 앞으로 오게 끼워요.",
             new=[disc, hub, ring], sk=[HOLE_DISC],
             stack=[("뒤판", K.BOARD_T, "board"), ("고리2", RING_T, "ring"), ("원판 3", DISC_T, "new"), ("굴대", Z_CR1 - Z_F, "new")]),
        dict(cap=f"아래 받침을 {BR_HOLES[0][0]}·{BR_HOLES[0][1]} 에 대고 {SK_TAB} mm 꼬치 2개로 고정해요.",
             new=[brl], old=[disc, hub], sk=list(BR_HOLES[0]), sk_old=[HOLE_DISC],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 판", TAB_T, "new")], stack_title=f"받침 꼬치 옆모습({SK_TAB} mm)"),
        dict(cap=f"{SK_AX} mm 꼬치를 받침 기둥 세로 구멍에 위에서 끝까지 꽂아 세워요.",
             new=[axs], old=[disc, hub, brl], sk_old=[HOLE_DISC] + list(BR_HOLES[0]),
             arrows=[(GX + 12, AX_Y1 + 4, GX + 12, AX_Y1 - 14)]),
        dict(cap="평기어를 관이 아래로 가게 세로 꼬치에 끼워 내려요. 능선이 이 사이 홈에 들어가게 원판을 살짝 돌려요.",
             new=[gear], old=[disc, hub, brl, axs], sk_old=[HOLE_DISC] + list(BR_HOLES[0]),
             arrows=[(GX + 20, GY1 + 18, GX + 20, GY1 + 2)]),
        dict(cap=f"깃 관을 기어 윗면 육각 홈에 끼우고, 위 받침을 꼬치 끝에 끼워 {BR_HOLES[1][0]}·{BR_HOLES[1][1]} 에 {SK_TAB} mm 꼬치 2개로 고정해요.",
             new=[flag, bru], old=[disc, hub, brl, axs, gear], sk=list(BR_HOLES[1]), sk_old=[HOLE_DISC] + list(BR_HOLES[0])),
        dict(cap=f"손잡이를 굴대 끝 육각에 끼우고 2 mm 고리를 끼워요. 손잡이 끝 구멍에 {KNOB_LEN} mm 꼬치를 꽂아요.",
             new=[crank, knob], old=[disc, hub, brl, bru, axs, gear, flag], sk_old=[HOLE_DISC] + list(BR_HOLES[0]) + list(BR_HOLES[1]),
             stack=[("뒤판", K.BOARD_T, "board"), ("고리", RING_T, "ring"), ("원판·굴대", Z_CR0 - Z_DB, "old"), ("손잡이", CR_T, "new"), ("", 0.3, "gap"), ("고리2", RING_T, "ring")],
             stack_title="원판 축 옆모습"),
        dict(cap="손잡이를 반시계로 돌려요. 원판 한 바퀴에 깃은 1/16 바퀴(이 하나) 돌아요.",
             old=[disc, hub, brl, bru, axs, gear, flag, crank], sk_old=[HOLE_DISC] + list(BR_HOLES[0]) + list(BR_HOLES[1]),
             spin=[(DX, YD, R_DISC + 4, 200, 250)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps,
                        cols=("D", "O"), rows=(2, 13), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
_KO29 = dict(disc="원판", crank="손잡이", knob="손잡이 꼬치", gear="기어", flag="깃", board="뒤판", base="바닥판", brL="아래 받침", brU="위 받침", dsk="원판 축 꼬치", ask="기어 세로 꼬치", ringB="뒤 고리", ringF="앞 고리")


def _k29(nm):
    return _KO29.get(nm, "받침 꼬치" if nm.startswith("tab") else nm)


def check():
    rows = []
    # 1. 맞물림: 원판 한 바퀴(1° 마다 + 이음매 둘레 0.25° 마다) 능선 ↔ 기어 이 겹침 0
    thetas = [float(t) for t in range(0, 360)] + [250 + 0.25 * i for i in range(161)]
    worst, wt = 0.0, None
    for t in thetas:
        v = mesh_overlap(t)
        if v > worst:
            worst, wt = v, t
    rows.append(K.row("원판 한 바퀴 내내 능선과 평기어 이가 겹치지 않음(521곳에서 확인, 능선 끝 이음매 포함)", worst < 0.01,
                      f"가장 큰 겹침 {worst:.4f} mm³" + (f" (원판 {wt:.2f}° 돌렸을 때)" if worst >= 0.01 and wt is not None else "")))
    # 2. 늘 물려 있음: 기어를 두 쪽으로 돌려 볼 수 있는 각
    plays = []
    for t in list(range(0, 360, 15)) + [262.0, 268.0, 270.0, 272.0, 278.0]:
        a, b = free_play(float(t))
        plays.append((t, a, b))
    fw = max(p[1] for p in plays)
    bw = max(p[2] for p in plays)
    tot = max(p[1] + p[2] for p in plays)
    rows.append(K.row("능선이 늘 기어 이 홈에 물려 있음(기어가 노는 각)", fw < 4.0 and bw < 4.0,
                      f"앞으로 최대 {fw:.2f}°, 뒤로 최대 {bw:.2f}°, 합 최대 {tot:.2f}° (기어가 도는 기준 원(피치원)에서 {math.radians(tot) * RG:.2f} mm, 29곳에서 쟀어요)"))
    # 3. 속도 비: 원판 1바퀴 = 이 1개
    adv = r_spiral(BETA0) - r_spiral(BETA0 + 2 * math.pi)
    per_rev = phi_of(360.0) - phi_of(0.0)
    tooth = 360.0 / NZ
    xs = [ridge_cross(t) for t in np.arange(0.0, 269.0, 1.0)]
    mono = all(b > a for a, b in zip(xs, xs[1:]))
    rows.append(K.row("속도 비: 원판 1바퀴 = 평기어 이 1개 = 1/16 바퀴(3D 모델 16 : 1)", abs(adv - P) < 1e-9 and abs(per_rev - tooth) < 1e-9 and abs(2 * math.pi * RG / NZ - P) < 1e-9 and mono,
                      f"능선이 한 바퀴에 바깥으로 {adv:.3f} mm = 기어 이 한 칸 거리(피치) = 원주율 × 모듈 {M:g} = {P:.3f} mm. 기어 각 변화 {per_rev:.2f}° = 360°/{NZ}. "
                      f"능선 위치가 {xs[0]:.2f} mm 에서 {xs[-1]:.2f} mm 로 한 방향으로만 옮겨 가고, 이음매에서는 {R0:.2f} mm 에서 {R0 - P:.2f} mm 로 이 하나 안쪽 홈이 이어받아요"))
    # 4. 부품 겹침(움직이는 부품 8자세)
    S = statics()
    worst, where = 0.0, ""
    for t in range(0, 360, 45):
        mv = movers(float(t))
        names = list(mv)
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if (a, b) in SKIP or (a, b) == ("disc", "gear"):
                    continue
                v = vol(mv[a] ^ mv[b])
                if v > worst:
                    worst, where = v, f"{_k29(a)}와 {_k29(b)}, 원판 {t}° 돌렸을 때"
            for nm, s in S.items():
                v = vol(mv[a] ^ s)
                if v > worst:
                    worst, where = v, f"{_k29(a)}와 {_k29(nm)}, 원판 {t}° 돌렸을 때"
        lift = (BR_Y[1] - PIL_HY - SLV_TOP) - 0.1                                 # 기어가 위로 떠서 깃 관이 위 받침에 거의 닿은 자세
        for nm_m, m_ in (("gear", gear_asm(phi_of(float(t)))), ("flag", flag_asm(phi_of(float(t))))):
            m_ = m_.translate((0.0, lift, 0.0))
            for nm, s in S.items():
                if nm == "brL":
                    continue                                   # 떠오르면 아래 받침에서 떨어져요
                v = vol(m_ ^ s)
                if v > worst:
                    worst, where = v, f"위로 뜬 {_k29(nm_m)}와 {_k29(nm)}, 원판 {t}° 돌렸을 때"
    rows.append(K.row("부품 겹침 0 (원판·손잡이·기어·깃을 8가지 각도로 돌리고 기어가 위로 뜬 경우도 포함, 받침·꼬치·고리·뒤판)", worst < 0.1, f"가장 큰 겹침 {worst:.3f} mm³" + (f"({where})" if worst >= 0.1 else "")))
    # 5. 틈(움직이는 부품 사이)
    gear_front_z = ZG + RA
    tip_gap = (ZG - RA) - Z_F
    root_gap = (ZG - RF) - (Z_F + H_R)
    hub_gap = (GX - RA) - (DX + HUB_R)
    flag_gap = BR_Y[1] - PIL_HY - SLV_TOP
    flag_z = ZG - FLAG_L - FLAG_W / 2
    rows.append(K.row("앞뒤·옆 틈", Z_CR0 - gear_front_z >= 1.0 and tip_gap >= 0.5 and root_gap >= 0.5 and hub_gap >= 2.0 and flag_gap >= 0.5 and flag_z >= TAB_T + 0.5,
                      f"뒤판 앞면에서 잰 거리로 말해요. 기어 앞끝({gear_front_z:.2f} mm)과 손잡이 뒷면({Z_CR0:g} mm) 사이 {Z_CR0 - gear_front_z:.2f} mm, 기어 이끝과 원판 앞면 사이 {tip_gap:.2f} mm, "
                      f"능선 윗면과 기어 이뿌리(이 사이 골짜기의 바닥) 사이 {root_gap:.2f} mm, 원판 굴대와 기어 이끝 사이 {hub_gap:.2f} mm, 깃 관과 위 받침 사이 {flag_gap:.1f} mm(기어가 뜰 수 있는 높이), "
                      f"깃 끝({flag_z:.1f} mm)은 위 받침 판 앞면({TAB_T:g} mm)보다 앞으로 나와 있어서, 기어가 떠서 깃이 판 높이로 올라가도 안 닿아요"))
    # 6. 손잡이
    knob_tip = Z_CR0 + KNOB_LEN
    rows.append(K.row("손잡이(맨 앞, 축에서 18 mm 이상)", KNOB_R >= 18.0 and knob_tip <= 60.0 and Z_CR0 > gear_front_z and Z_CR0 > PIL_TOP,
                      f"꼬치 구멍이 원판 축에서 {KNOB_R:g} mm. 손잡이는 뒤판 앞면에서 {Z_CR0:g}~{Z_CR1:g} mm 로 평기어(앞끝 {gear_front_z:.1f})·받침(앞끝 {PIL_TOP:.1f})보다 앞이라 어느 각도에서도 안 닿아요. "
                      f"손잡이 꼬치 끝은 뒤판 앞면에서 {knob_tip:.1f} mm(60 mm 이하)"))
    # 7. 꼬치
    disc_front_z = SK_DISC - K.BOARD_T
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 밖으로 나온 길이(외팔) 60 mm 이내", lens_ok and disc_front_z <= 60 and disc_front_z >= Z_RING_F + RING_T and 0 <= SK_TAB - K.BOARD_T - TAB_T <= 1.5
                      and AX_Y0 < BR_Y[0] - PIL_HY and AX_Y1 > BR_Y[1] + PIL_HY,
                      f"원판 축 {SK_DISC} mm: 뒤판 앞으로 {disc_front_z:g} mm(앞 고리 {Z_RING_F:g}~{Z_RING_F + RING_T:g} 지남, 원판 굴대가 꼬치를 따라 0~{Z_CR1:g} 를 받쳐요). "
                      f"받침 꼬치 {SK_TAB} mm = 뒤판 {K.BOARD_T:g} + 판 {TAB_T:g} + {SK_TAB - K.BOARD_T - TAB_T:g}. "
                      f"세로 꼬치 {SK_AX} mm: 높이 {AX_Y0:g}~{AX_Y1:g}, 두 받침 기둥(높이 {BR_Y[0] - PIL_HY:g}~{BR_Y[0] + PIL_HY:g}, {BR_Y[1] - PIL_HY:g}~{BR_Y[1] + PIL_HY:g})에 양 끝이 꼭 끼어 한쪽 끝만 잡힌 막대(외팔)가 아니에요"))
    # 8. 앞뒤 높이 쌓기
    rows.append(K.row("앞뒤 높이 쌓기", abs(ZG - (Z_F + H_P + RG + C_EX)) < 1e-9 and abs(TUBE_Y0 + TUBE_L - GY0) < 1e-9 and abs(GY0 + GW / 2 - YD) < 1e-9,
                      f"뒤판 앞면에서 앞으로 잰 거리(mm)로 말해요. 원판 축: 뒤 고리 0~{RING_T:g}, 원판 {Z_DB:g}~{Z_F:g}, 능선 ~{Z_F + H_R:.1f}, 굴대 어깨 {Z_CR0:g}, 손잡이 {Z_CR0:g}~{Z_CR1:g}, 앞 고리 {Z_RING_F:g}~{Z_RING_F + RING_T:g}. "
                      f"평기어 축은 뒤판 앞면에서 {ZG:.3f} = 원판 앞면 {Z_F:g} + 능선과 기어 이가 맞닿는 기준선(피치선)까지의 높이 {H_P:.3f} + 피치원 반지름 {RG:g} + 틈 {C_EX:g}. "
                      f"기어 높이: 아래 관(길이 {TUBE_L:g})이 아래 받침 윗면(높이 {TUBE_Y0:g})에 얹혀 기어 가운데가 원판 축 높이 {YD:g} mm 에 와요"))
    # 9. 축 자리
    names = [K.name_of(*K.hole(h)) for h in [HOLE_DISC] + list(BR_HOLES[0]) + list(BR_HOLES[1])]
    rr = math.hypot(GX - DX, 0)
    dist_tab = min(Point(DX, YD).distance(box(TAB_X[0], y - TAB_HW, TAB_X[1], y + TAB_HW)) for y in BR_Y)
    dist_pil = min(Point(DX, YD).distance(box(GX - PIL_HX, y - PIL_HY, GX + PIL_HX, y + PIL_HY)) for y in BR_Y)
    rows.append(K.row("축 자리가 뒤판 구멍 위(기어 축은 전용 받침)", all(names) and R0 - P <= rr <= R0 and dist_tab > R_DISC + 1 and dist_pil > R_DISC + 1,
                      f"원판 {HOLE_DISC}, 받침 {'·'.join(BR_HOLES[0])} / {'·'.join(BR_HOLES[1])}. 기어 축은 받침 기둥 구멍에서 원판 축 오른쪽 {rr:.2f} mm "
                      f"(능선이 지나가는 {R0 - P:.2f}~{R0:.2f} 의 가운데). 받침 판·기둥은 원판 가장자리 밖({dist_tab - R_DISC:.1f}·{dist_pil - R_DISC:.1f} mm)"))
    # 10. 살 두께
    walls = dict(원판_판=DISC_T, 원판_창둘레=K.min_wall(circ(R_DISC, 192).difference(windows2d()).difference(K.turn_hole())),
                 원판_굴대=HUB_R - K.TURN_D / 2, 원판_육각평면=HEX_AF / 2 - K.TURN_D / 2, 능선_밑=ridge_w(0.0),
                 기어_육각홈둘레=RF - REC_AF / math.sqrt(3), 기어_관=TUBE_R - K.TURN_D / 2, 기어_홈바닥위=GW - REC_D,
                 깃관=SLV_R - K.TURN_D / 2, 깃관_육각평면=HK / 2 - K.TURN_D / 2, 깃판=FLAG_T,
                 손잡이_육각둘레=CR_HUB_R - SOCKET_AF / math.sqrt(3), 손잡이_꼬치둘레=KNOB_PAD_R - K.FIT_D / 2, 손잡이_두께=CR_T,
                 받침_판구멍=TAB_HW - K.FIT_D / 2, 받침_기둥옆=PIL_HX - K.FIT_D / 2, 받침_기둥앞=PIL_TOP - ZG - K.FIT_D / 2)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상", wmin >= K.MIN_WALL - 1e-9, f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 바퀴살 {SPOKE_W:g} mm"))
    # 11. 이 모양
    tips = K.D.polys(gear2d().difference(circ(RA - 0.05, 256)))                 # 이끝 0.05 mm 띠 → 이끝 두께
    tipt = min(p.area / 0.05 for p in tips if p.area > 1e-4)
    rows.append(K.row("이·능선 모양(0.4 mm 노즐로 뽑을 수 있는 두께: 1.0 mm 이상)", tipt >= 1.0 and len(tips) == NZ and ridge_w(H_R) >= 1.2 and math.degrees(ALPHA) <= 45,
                      f"기어 이끝 두께 {tipt:.2f} mm(이끝을 반지름 {RA:g} 로 깎음, 이 {len(tips)}개), 능선 윗면 {ridge_w(H_R):.2f} mm·밑 {ridge_w(0):.2f} mm(옆면이 세로에서 20° 기울어 받침 없이 뽑혀요). "
                      f"기준선(피치선)에서 잰 두께는 능선 {S_R:.3f} mm, 기어 이 {P / 2 - BL_G:.3f} mm 이고, 한 칸 {P:.3f} mm 에서 빼면 틈이 {P - S_R - (P / 2 - BL_G):.2f} mm 예요"))
    # 12. 함께 도는 짝·구멍
    rows.append(K.row("함께 도는 부품은 한 몸 또는 육각으로 물림", HEX_AF / math.sqrt(3) < HUB_R and SOCKET_AF - HEX_AF >= 0.3 and REC_AF - HK >= 0.3 and KEY_L < REC_D,
                      f"원판·굴대·육각 끝 한 몸, 손잡이 육각 구멍 {SOCKET_AF:g}(끝 {HEX_AF:g}), 깃 관 육각 {HK:.2f} mm, 그보다 넓은 기어 홈 {REC_AF:.2f} mm. 홈 깊이 {REC_D:g} mm 는 끝 길이 {KEY_L:g} mm 보다 깊어요. 꼬치는 돌지 않아요"))
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"도는 구멍 Ø{K.TURN_D}(원판·기어·깃 관), 꼭 끼는 구멍 Ø{K.FIT_D}(받침·손잡이 끝), 꼬치 Ø{K.SKEWER_D}. 축 둘레 틈은 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm"))
    # 13. 받침 없이 뽑음: 뽑는 자세 STL 에서 아래를 보는 가파른 면(수평에서 45° 보다 눕은 면)을 재어, 짧은 다리(천장)뿐인지 봐요
    bridges = {"029-gear.stl": (REC_D, (REC_AF - K.TURN_D) / 2), "029-bracket.stl": (ZG + K.FIT_D / 2, 2 * (K.FIT_D / 2 * math.sqrt(2) - K.FIT_D / 2))}
    rep, ok_ov = [], True
    for p_ in PARTS:
        tm = K.to_mesh(p_["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        bad = (nz < -0.72) & (zc > 0.05)
        br = bridges.get(p_["file"])
        on_br = bad & (np.abs(zc - br[0]) < 0.05) if br else np.zeros_like(bad)
        rest = float(ar[bad & ~on_br].sum())
        ok_ov &= rest < 2.0
        rep.append(f"{ {'disc': '원판', 'gear': '기어', 'flag': '깃', 'crank': '손잡이', 'bracket': '받침'}.get(p_['file'][4:-4], p_['file'][4:-4]) } {rest:.1f}" + (f"(+ 다리 {float(ar[on_br].sum()):.0f} mm², 건너는 폭 {br[1]:.1f})" if br else ""))
    rows.append(K.row("받침(서포트) 없이 뽑음(뽑는 자세에서 아래를 보는 가파른 면이 짧은 다리뿐)", ok_ov,
                      "다리 말고 아래를 보는 면 넓이(mm²): " + ", ".join(rep) + ". 기어 육각 홈 천장과 받침 기둥 구멍의 평평한 위끝만 짧게 건너요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    th = 0.0
    ph = phi_of(th)
    kx, ky = knob_xy(th)
    return dict(
        turn=0,
        view=dict(az=-32, el=22, zoom=1.15),
        steps=[
            dict(text="무대를 그대로 세워 둬요. 뒤판이 똑바로 서고 바닥판이 바닥에 깔려요. 꼬치를 표대로 잘라 두어요.", add=[]),
            dict(text=f"{HOLE_DISC} 구멍에 {SK_DISC} mm 꼬치를 뒤에서 꼭 끼워 끝이 뒤판 뒷면과 같게 해요. 2 mm 고리를 뒤판 앞면까지 밀어 넣어요.",
                 add=[dict(kind="skewer", len=SK_DISC, at=HOLE_DISC, solid=disc_skewer()),
                      dict(kind="ring", t=2, solid=ring_at(DX, YD, 0.0))]),
            dict(text="나선 원판을 가운데 축(굴대)이 앞으로 오게 꼬치에 끼워요. 원판이 고리에 닿고 가볍게 도는지 봐요.",
                 add=[dict(kind="print", file="029-disc.stl", solid=disc_asm(th))]),
            dict(text=f"아래 받침의 판을 {BR_HOLES[0][0]}·{BR_HOLES[0][1]} 구멍에 맞춰 대고, {SK_TAB} mm 꼬치 2개를 판 구멍으로 뒤판까지 눌러 끼워요.",
                 add=[dict(kind="print", file="029-bracket.stl", solid=bracket_asm(0))]
                     + [dict(kind="skewer", len=SK_TAB, at=h, solid=tab_skewer(h)) for h in BR_HOLES[0]]),
            dict(text=f"{SK_AX} mm 꼬치를 아래 받침 기둥의 세로 구멍에 위에서 끝까지 꽂아 똑바로 세워요. 평기어가 돌 축이에요.",
                 add=[dict(kind="skewer", len=SK_AX, solid=axle_skewer())]),
            dict(text="평기어를 관이 아래로 가게 세로 꼬치에 끼워 내려요. 원판을 살짝 돌려 가며 능선이 기어 이 사이 홈으로 들어가게 해요. 관이 받침 기둥 위에 얹혀요.",
                 add=[dict(kind="print", file="029-gear.stl", solid=gear_asm(ph))]),
            dict(text=f"깃(기어와 함께 도는 바늘 모양 판)이 달린 관을 꼬치에 끼워 육각 끝을 기어 윗면 홈에 맞춰 넣어요. 위 받침 기둥 구멍을 꼬치 끝에 끼우고 판을 {BR_HOLES[1][0]}·{BR_HOLES[1][1]} 에 {SK_TAB} mm 꼬치 2개로 고정해요.",
                 add=[dict(kind="print", file="029-flag.stl", solid=flag_asm(ph)),
                      dict(kind="print", file="029-bracket.stl", solid=bracket_asm(1))]
                     + [dict(kind="skewer", len=SK_TAB, at=h, solid=tab_skewer(h)) for h in BR_HOLES[1]]),
            dict(text=f"손잡이의 육각 구멍을 원판 굴대 끝에 끼우고 2 mm 고리로 막아요. 손잡이 끝 구멍에 {KNOB_LEN} mm 꼬치를 꽂아 손잡이로 써요.",
                 add=[dict(kind="print", file="029-crank.stl", solid=crank_asm(th)),
                      dict(kind="ring", t=2, solid=ring_at(DX, YD, Z_RING_F)),
                      dict(kind="skewer", len=KNOB_LEN, solid=knob_skewer(th))]),
            dict(text="손잡이 꼬치를 잡고 반시계로 돌려요. 원판이 한 바퀴 돌 때마다 깃이 이 하나만큼, 1/16 바퀴씩 돌아요.", add=[]),
        ])
