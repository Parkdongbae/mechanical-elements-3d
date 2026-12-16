# 053 양방향 이중 클러치 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m053.ts(kit/k053.ts), 설계표 docs/mm507-sheets/053.md.
# 세로축(위 베벨, 손잡이로 돌림)이 가로 꼬치 위에서 헐겁게 도는 왼쪽·오른쪽 베벨을 서로 반대로 돌린다.
# 두 베벨 사이의 「클러치」(턱 4개씩 양 끝 + 둘레 홈 + 표시 바늘, 한 몸)가 꼬치 위를 미끄러져
# 왼쪽 베벨의 턱에 물리면 정회전, 가운데면 정지, 오른쪽 베벨의 턱에 물리면 역회전한다.
#   · 꼬치는 돌지 않으므로 모델의 「가로 출력축」 노릇은 클러치 몸(표시 바늘이 달린 통)이 한다.
#   · 클러치는 ㄴ자 레버(모델의 벨 크랭크)로 민다. 레버는 K4 꼬치 둘레를 돌고, 위 끝의 둥근 핀이 클러치 홈에 들어가 있다.
#     가로 팔 끝의 손잡이 꼬치를 내리면 왼쪽, 올리면 오른쪽(모델: 당김 막대를 올리면 오른쪽).
#   · 받침의 휨 팔(두께 1.2 mm) 끝 혹이 레버 아래 부채꼴의 홈 세 개에 걸려 레버가 세 자리에 머문다.
#   · 위 베벨 = 049 와 같은 「도는 몸」(기어 + 굴대 Ø6 + 손잡이). 받침 팔의 앞이 트인 홈 + 가로 꼬치.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 가로 축 둘레 각: 위(+y)에서 앞(+z)으로 도는 쪽이 +. 세로 축 각: 위에서 보아 반시계가 +.
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 53
NAME = "양방향 이중 클러치"
MODEL = "m053"

DEG = math.pi / 180

# ═════════════════ 베벨 기어(025·049 와 같은 이 모양, 조금 크게) ═════════════════
ZT = 24
MOD = 2.0
RP = ZT * MOD / 2                # 24
DELTA = 45.0 * DEG
AO = RP / math.sin(DELTA)        # 33.94
FACE = 10.0
S_TOE = (AO - FACE) / AO
ALPHA = 20.0 * DEG
ADD = 0.85 * MOD
DED = 1.25 * MOD
BL = 0.30
RV = RP / math.cos(DELTA)
WQ = RP / math.tan(DELTA) + RP * math.tan(DELTA)     # 48
W_B = 28.0                       # 기어 뒷면(꼭짓점에서)
TIP_R = RP + ADD * math.cos(DELTA)                   # 바깥 이끝 반지름 25.2
HUB_T = 7.0                      # 위 기어 허브 반지름(굴대와 한 몸)
W_HT = 19.5                      # 위 기어 허브 아랫면(꼭짓점에서)
LH_N, LH_D, LH_R = 6, 4.2, 10.5  # 위 기어 가벼움 구멍

# 옆 기어(왼쪽·오른쪽 같은 부품): 허브 + 턱 4개 + 고리 자리
HUB_S = 11.5                     # 허브 반지름(턱 바깥 11 보다 조금 크게: 겹친 면이 없게)
W_DOG = 19.5                     # 턱 뿌리 면(꼭짓점에서)
HD = 4.0                         # 턱 높이
NJ = 4                           # 턱 수
HJ_G = 17.5                      # 기어 턱 반폭(도)
HJ_C = 17.5                      # 클러치 턱 반폭(도)
DOG_R0G = 6.6                    # 기어 턱 안쪽 반지름(클러치 속 통과 0.4 띄움)
DOG_R1 = 11.0                    # 턱 바깥 반지름
C_TIP = 1.0                      # 턱 끝 비스듬한 면(서로 비껴도 미끄러져 들어가게)
POCKET_R = K.RING_OD / 2 + 0.5   # 고리 자리(고리 바깥 지름 10 + 틈)
RING_T = 2.0
POCKET_D = RING_T + 0.6          # 고리 자리 깊이(고리 + 안쪽 틈 0.3 + 바깥쪽 0.3)

# ═════════════════ 자리 ═════════════════
Y0 = 80.0                        # 세 꼭짓점이 만나는 높이(K7 구멍 높이)
ZA = 36.0                        # 가로 축 앞뒤 자리(손잡이가 뒤로 와도 손가락이 뒤판에 끼지 않게)
HOLE_C = "K7"
PED_HOLES = ("G7", "O7")         # 받침 기둥 고정 꼬치
HOLE_FIX = "K11"                 # 받침 위 팔 고정 꼬치
HOLE_PIV = "K4"                  # 레버 받침점 꼬치
XF, YF = K.hole(HOLE_FIX)        # (0, 120)
PVX, PVY = K.hole(HOLE_PIV)      # (0, 50)

# 클러치(꼬치 위를 미끄러지고 도는 통): 몸 가운데 기준 가로 자리 h
R_CORE = 6.2                     # 속 통 바깥 반지름(양 끝까지)
R_CL = 11.0                      # 몸 반지름
G_NEUT = 1.5                     # 가운데 자리에서 턱 끝 사이 틈(양쪽)
X_T = W_DOG - HD - G_NEUT        # 턱 끝 14
X_B = X_T - HD                   # 몸 끝(턱 뿌리) 10
GL = -7.5                        # 홈 왼벽(바닥 쪽 곧은 면)
GW = 4.9                         # 홈 바닥 폭(핀이 홈 바닥에서 1 mm 떠 있어도 45° 비탈 천장과의 틈이 커지지 않게)
RG = R_CORE                      # 홈 바닥 반지름
FIN_R = 16.0                     # 표시 바늘 끝 반지름
FIN_T = 3.0                      # 바늘 두께
C_ENG = -4.4                     # 왼쪽에 물린 자리(레버가 걸린 때 클러치가 놀 수 있는 범위의 가운데)

# 받침(판 + 기둥 둘 + 위 팔 + 아래 휨 팔, 한 몸)
PL_T = 6.0
GAP_P = 0.3                      # 옆 기어 뒷면 ↔ 기둥
U_PED0 = W_B + GAP_P             # 28.3
U_PED1 = 45.0                    # 기둥 바깥 면 = 가로 꼬치 끝
SK_AX = int(round(2 * U_PED1))   # 90
BAR_Y0, BAR_Y1 = Y0 - 9.0, Y0 + 7.5
COL_W = 14.0
COL_Y0 = 41.0
PED_Z1 = ZA + 5.5
PED_FIX = 19.0
YA_BACK = Y0 + W_B               # 위 기어 뒷면 108
GAP_A = 0.3
ARM_Y0 = YA_BACK + GAP_A
ARM_T = 17.0
ARM_Y1 = ARM_Y0 + ARM_T
ARM_YC = (ARM_Y0 + ARM_Y1) / 2
SHAFT_D = 6.0
BORE_D = SHAFT_D + 0.4
PIN_LEN = 15
PIN_Z = ZA + BORE_D / 2 + K.SKEWER_D / 2
ARM_Z1 = PIN_Z + K.FIT_D / 2 + 2.5
FIX_DEPTH = 19.0
SK_FIX = 25
SK_PED = 25

# 위 도는 몸의 손잡이(크랭크)
CR_HUB_R = 7.0
CR_H = 10.0
CR_ARM_T = 5.0
CR_ARM_W = 12.0
KNOB_R = 19.0                    # 손잡이 꼬치 구멍이 축에서 떨어진 거리(18 이상)
PAD_R = 6.0
PAD_H = 8.0
KNOB_FLOOR = 2.0
KNOB_LEN = 30
CR_Y0 = ARM_Y1
CR_Y1 = CR_Y0 + CR_H
SHAFT_Y0 = YA_BACK - 0.5

# 레버(ㄴ자): 받침점 K4, 위로 둥근 핀, 왼쪽으로 가로 팔 + 손잡이, 아래로 홈 세 개 부채꼴
LV_Z0 = PL_T + 0.3               # 레버 뒷면(받침 판 앞)
LV_Z1 = ZA + 3.0                 # 레버 앞면
LV_ZA = LV_Z0 + 8.0              # 가로 팔·부채꼴 앞면
LV_HUB_R = 6.0
R_PIN = 3.9                      # 레버 핀 반지름
PIN_GAP = 1.0                    # 핀 윗끝 ~ 홈 바닥: 레버 통(0.4 헐거움)이 들리고 클러치가 꼬치 위에서 처져도(0.2) 안 닿게
RC0 = RG + PIN_GAP + R_PIN       # 가운데 자리에서 핀 가운데가 가로 축 아래로 떨어진 거리(11.1)
LIFT = 0.6                       # 겹침 검사: 레버를 통째로 들어 보는 양(레버 통 헐거움 0.4 + 꼬치 휨)
SAG = (K.TURN_D - K.SKEWER_D) / 2   # 겹침 검사: 클러치가 꼬치 위에서 처지는 양
ARM_L = 34.0                     # 가로 팔: 받침점 ~ 손잡이 꼬치 구멍
ARM_W = 7.0
HPAD_R = 5.5
HPAD_Z1 = LV_Z0 + 15.7           # 손잡이 돋을 앞끝(22)
HKNOB_LEN = 35
R_DET = 23.0                     # 걸림 부채꼴 반지름
DET_HALF = 26.0                  # 부채꼴 반각(도)
R_NUB = 1.25
DEP = 0.9                        # 걸림 홈 깊이(혹이 넘을 때 휨 팔이 휘는 양)
NUB_CL = 0.1
RING_K4_Z0 = LV_Z1 + 0.3
SK_PIV = 50

# 휨 팔(받침과 한 몸, 바닥부터 선 얇은 벽)
T_F = 1.2
F_Z1 = 10.0
ROOT_X0, ROOT_X1 = 17.0, 27.0
ROOT_Y0 = 19.0
NUB_Y = PVY - (R_DET + R_NUB - DEP)   # 혹 가운데 높이
E_PLA = 3500.0
SIG_OK = 30.0


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def cyl_z(x, y, z0, z1, r, seg=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((x, y, z0))


def pol(r, deg):
    return (r * math.cos(deg * DEG), r * math.sin(deg * DEG))


def sector(r0, r1, d0, d1, n=48):
    ds = np.linspace(d0, d1, n)
    return Polygon([pol(r1, d) for d in ds] + [pol(r0, d) for d in ds[::-1]])


def ann(r0, r1, n=96):
    return circ(r1, n).difference(circ(r0, n))


def teardrop_flat(cx, cy, r):
    """+y 쪽(뽑을 때 위)이 45° 로 좁아지다 평평하게 끝나는 구멍(025 와 같음)"""
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])
    return unary_union([Point(cx, cy).buffer(r, 48), tri.intersection(box(cx - r, cy, cx + r, cy + r))])


# 가로 축 틀 (u, v, h) → 조립 (x = h + x0, y = Y0 + u, z = ZA + v) — 각은 u 에서 v 쪽(위 → 앞)이 +
def ax_x(m, x0=0.0):
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, Y0], [0, 1, 0, ZA]])


def rot_x(m, deg):
    """가로 축 둘레로 deg 돌림(위 → 앞이 +)"""
    return m.translate((0.0, -Y0, -ZA)).rotate((deg, 0.0, 0.0)).translate((0.0, Y0, ZA))


def flip(m):
    """왼쪽 → 오른쪽: 세로선(x 0, z ZA) 둘레 180°"""
    return tf(m, [[-1, 0, 0, 0], [0, 1, 0, 0], [0, 0, -1, 2 * ZA]])


# ═════════════════ 베벨 이(025·049 에서 베껴 옴) ═════════════════
def _inv(a):
    return math.tan(a) - a


RB_V = RV * math.cos(ALPHA)
RA_V = RV + ADD
RF_V = RV - DED
STEP_V = 2 * math.pi * math.cos(DELTA) / ZT


def _psi(r, bl=BL):
    s = math.pi * MOD / 2 - bl
    r = max(r, RB_V)
    return s / (2 * RV) + _inv(ALPHA) - _inv(math.acos(min(1.0, RB_V / r)))


def heel_outline(bl=BL, n_flank=12, n_root=5, n_tip=4):
    r0 = max(RF_V, RB_V)
    radii = np.linspace(r0, RA_V, n_flank)
    pts = []
    for k in range(ZT):
        c = STEP_V * k
        if RF_V < RB_V:
            pts.append((RF_V, c - _psi(RB_V, bl)))
        pts += [(r, c - _psi(r, bl)) for r in radii]
        pa = _psi(RA_V, bl)
        pts += [(RA_V, c + t) for t in np.linspace(-pa, pa, n_tip + 2)[1:-1]]
        pts += [(r, c + _psi(r, bl)) for r in radii[::-1]]
        if RF_V < RB_V:
            pts.append((RF_V, c + _psi(RB_V, bl)))
        a0, a1 = c + _psi(r0, bl), c + STEP_V - _psi(r0, bl)
        pts += [(RF_V, a) for a in np.linspace(a0, a1, n_root + 2)[1:-1]]
    return pts


def _to3(rv, psi):
    th = psi / math.cos(DELTA)
    r = rv * math.cos(DELTA)
    return (r * math.cos(th), r * math.sin(th), WQ - rv * math.sin(DELTA))


@lru_cache(None)
def tooth_body(bl=BL):
    H = np.array([_to3(r, p) for r, p in heel_outline(bl)])
    n = len(H)
    T = H * S_TOE
    V = np.vstack([H, T, [[0.0, 0.0, WQ]], [[0.0, 0.0, WQ * S_TOE]]])
    qh, qt = 2 * n, 2 * n + 1
    F = []
    for i in range(n):
        j = (i + 1) % n
        F += [(i, n + j, j), (i, n + i, n + j), (qh, i, j), (qt, n + j, n + i)]
    F = np.array(F, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=F[:, ::-1].copy()))
    return m


def _light_holes():
    out = None
    for k in range(LH_N):
        a = 2 * math.pi * (k + 0.5) / LH_N
        c = mf.Manifold.cylinder(W_B + 2, LH_D / 2, LH_D / 2, 32).translate((LH_R * math.cos(a), LH_R * math.sin(a), -1.0))
        out = c if out is None else out + c
    return out


@lru_cache(None)
def gear_local(kind):
    """기어 좌표(축 +w, 꼭짓점 원점). 'T' = 위 기어(가벼움 구멍), 'S' = 옆 기어(허브 반지름 11, 턱은 따로 붙임)"""
    hr, w0 = (HUB_T, W_HT) if kind == "T" else (HUB_S, W_DOG)
    m = tooth_body() + mf.Manifold.cylinder(W_B - w0, hr, hr, 90).translate((0, 0, w0))   # 90 조각: 이 몸 꼭짓점과 겹치지 않게(STL 구멍 방지)
    m = m ^ mf.Manifold.cylinder(W_B + 1, 40, 40, 96).translate((0, 0, -1.0))
    if kind == "T":
        m = m - _light_holes()
    return m


# ═════════════════ 턱 ═════════════════
def dog_ring(r0, r1, half, phase, hd=HD):
    """턱 NJ 개(축 z, 뿌리 z=0 → 끝 z=hd). 가운데 각 phase + 90k, 끝 C_TIP 는 옆면을 비스듬히 깎음"""
    steps = 5
    full = hd - C_TIP
    lay = [(unary_union([sector(r0, r1, phase + 90 * k - half, phase + 90 * k + half) for k in range(NJ)]), -0.01, full)]
    for i in range(steps):
        red = math.degrees(C_TIP * (i + 1) / steps / r1)
        g = unary_union([sector(r0, r1, phase + 90 * k - half + red, phase + 90 * k + half - red) for k in range(NJ)])
        lay.append((g, full + C_TIP * i / steps - 0.005, full + C_TIP * (i + 1) / steps))
    return K.layers(lay)


# ═════════════════ 부품: 옆 베벨(왼쪽·오른쪽 같은 부품) ═════════════════
def side_gear_L0():
    """왼쪽 자리, 부품 각 0(턱 가운데가 위에서 −PH_L 도). 베벨 이가 +x(꼭짓점 쪽)"""
    g = tf(gear_local("S"), [[0, 0, -1, 0], [0, 1, 0, Y0], [1, 0, 0, ZA]])
    dogs = ax_x(dog_ring(DOG_R0G, DOG_R1, HJ_G, -PH_L), -W_DOG)
    g = g + dogs
    g = g - ax_x(mf.Manifold.cylinder(POCKET_D + 0.01, POCKET_R, POCKET_R, 64), -W_DOG - POCKET_D)
    g = g - ax_x(mf.Manifold.cylinder(W_B + 2, K.TURN_D / 2, K.TURN_D / 2, 48), -W_B - 1.0)
    return g


@lru_cache(None)
def side_gear_L0_c():
    return side_gear_L0()


def bevel_L(alpha, dx=0.0):
    m = rot_x(side_gear_L0_c(), alpha + PH_L)
    return m.translate((dx, 0, 0)) if dx else m


def bevel_R(alpha, dx=0.0):
    m = flip(rot_x(side_gear_L0_c(), alpha + PH_R))
    return m.translate((-dx, 0, 0)) if dx else m


def side_gear_print():
    """뽑는 자세: 평평한 뒷면이 바닥, 베벨 이와 턱이 위"""
    return tf(side_gear_L0_c(), [[0, 1, 0, -Y0], [0, 0, 1, -ZA], [1, 0, 0, W_B]])


# ═════════════════ 부품: 클러치(속 통 + 몸 + 홈 + 바늘 + 양 끝 턱, 한 몸) ═════════════════
def groove_cut():
    prof = [(RG, GL), (R_CL + 1.0, GL), (R_CL + 1.0, GL + GW + (R_CL + 1.0 - RG)), (RG, GL + GW)]
    return mf.Manifold.revolve(mf.CrossSection([prof]), 128).rotate((0, 0, 0.37))   # 몸 둘레 꼭짓점과 엇갈리게(STL 구멍 방지)


def fin_poly():
    """바늘 옆모습 (u = 반지름, h = 가로): 아랫면은 홈 천장과 같은 45° 비탈, 끝 폭 2 이상"""
    u0 = R_CL - 0.5
    return Polygon([(u0, GL + GW + (u0 - RG)), (FIN_R, GL + GW + (FIN_R - RG)), (FIN_R, X_B), (u0, X_B)])


DOG_R1C = R_CL - 0.2               # 클러치 턱 바깥 반지름(몸 둘레와 겹친 면이 없게)


@lru_cache(None)
def clutch_local():
    """클러치 좌표: 축 = h(z), 바늘이 +u. 가운데가 원점"""
    m = K.prism(ann(K.TURN_D / 2, R_CORE), -X_T, X_T)
    m = m + K.prism(ann(R_CORE - 0.01, R_CL), -X_B, X_B)
    m = m - groove_cut()
    fin = tf(K.prism(fin_poly(), -FIN_T / 2, FIN_T / 2), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    m = m + fin
    right = dog_ring(R_CORE - 0.01, DOG_R1C, HJ_C, 45.0).translate((0, 0, X_B - 0.01))
    left = dog_ring(R_CORE - 0.01, DOG_R1C, HJ_C, 45.0).rotate((180, 0, 0)).translate((0, 0, -X_B + 0.01))
    return m + right + left


def clutch_asm(c, beta):
    return ax_x(clutch_local().rotate((0, 0, beta)), c)


def clutch_print():
    """뽑는 자세: 축을 세우고 왼쪽 턱 끝이 바닥"""
    return clutch_local().translate((0, 0, X_T))


# ═════════════════ 맞물림 위상(_phase() 로 찾아 적어 둔 값, check 에서 다시 확인) ═════════════════
PH_L = 7.5                       # 위 기어 0° 일 때 왼쪽 베벨 부품 각(겹침 없는 범위 7.0~8.0 의 가운데)
PH_R = 7.5


# ═════════════════ 부품: 위 도는 몸(기어 + 굴대 + 손잡이) ═════════════════
def crank_local():
    """손잡이 좌표(u, v, 높이): 허브(팔 윗면에 얹힘) + 팔 + 손잡이 돋을(꼬치 구멍) + 굴대"""
    arm = LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48)
    m = K.prism(circ(CR_HUB_R, 64), CR_Y0, CR_Y1)
    m = m + K.prism(arm, CR_Y1 - CR_ARM_T, CR_Y1)
    m = m + K.prism(circ(PAD_R, 64, KNOB_R, 0), CR_Y1 - PAD_H, CR_Y1)
    m = m - K.prism(K.fit_hole(KNOB_R, 0), CR_Y1 - PAD_H + KNOB_FLOOR, CR_Y1 + 1.0)
    return m + K.prism(circ(SHAFT_D / 2, 64), SHAFT_Y0, CR_Y0 + 0.5)


@lru_cache(None)
def rotor_local():
    return crank_local() + gear_local("T").translate((0.0, 0.0, Y0))


def rotor_print():
    """뽑는 자세: 손잡이 윗면이 바닥, 굴대가 위로, 맨 위에 기어(이가 위)"""
    return tf(rotor_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CR_Y1]])


def _place_v(m, theta, lift_=0.0):
    """세로 축 부품 → 조립 자리. theta = 위에서 보아 반시계"""
    return tf(m.rotate((0, 0, theta)), [[1, 0, 0, 0], [0, 0, 1, lift_], [0, -1, 0, ZA]])


def gear_T(theta, lift_=0.0):
    return _place_v(gear_local("T").translate((0.0, 0.0, Y0)), theta, lift_)


def rotor_asm(theta, lift_=0.0):
    return _place_v(rotor_local(), theta, lift_)


def knob_skewer(theta, lift_=0.0):
    y0 = CR_Y1 - PAD_H + KNOB_FLOOR
    return _place_v(mf.Manifold.cylinder(float(KNOB_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 32).translate((KNOB_R, 0, y0)), theta, lift_)


# ═════════════════ 레버(ㄴ자, 한 몸) ═════════════════
K0 = GL + GW - RG                # 홈 천장 비탈: (가로) = (반지름) + K0
D_PIN = Y0 - RC0 - PVY           # 받침점 ~ 핀 가운데(핀이 가장 높이 올라와도 홈 바닥과 PIN_GAP 띄움)


def _pin0():
    """가운데 자리의 핀 가운데: 클러치 가운데가 0 이 되는 가로 자리, 받침점에서 D_PIN"""
    px = 0.0
    for _ in range(50):
        rc = Y0 - PVY - math.sqrt(D_PIN ** 2 - px ** 2)
        px = (rc + K0 - math.sqrt(2) * R_PIN + R_PIN + GL) / 2
    return px, Y0 - rc


P0 = _pin0()
PX0 = P0[0]


def _rot_p(p, phi):
    c, s_ = math.cos(phi * DEG), math.sin(phi * DEG)
    dx, dy = p[0] - PVX, p[1] - PVY
    return (PVX + dx * c - dy * s_, PVY + dx * s_ + dy * c)


def pin_at(phi):
    return _rot_p(P0, phi)


def c_range(phi):
    """레버 각 phi 에서 클러치가 있을 수 있는 가로 자리(핀이 왼벽에 닿을 때 ~ 비탈 천장에 닿을 때)"""
    px, py = pin_at(phi)
    rc = Y0 - py
    lo = px - rc - K0 + math.sqrt(2) * R_PIN
    hi = px - R_PIN - GL
    return lo, hi


def c_mid(phi):
    lo, hi = c_range(phi)
    return (lo + hi) / 2


def _solve_phi(target):
    lo, hi = -40.0, 40.0              # c_mid 는 phi 가 커지면 줄어듦
    for _ in range(60):
        mid = (lo + hi) / 2
        if c_mid(mid) > target:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


PHI_A = _solve_phi(C_ENG)        # 손잡이 아래: 왼쪽 베벨에 물림(정회전)
PHI_B = _solve_phi(-C_ENG)       # 손잡이 위: 오른쪽 베벨에 물림(역회전)
PHIS = (PHI_A, 0.0, PHI_B)
C_MID0 = c_mid(0.0)              # 가운데 자리 클러치
X_TIP5 = C_MID0 + X_T           # 조립 5단계의 가로 꼬치 오른쪽 끝: 가운데 자리 클러치의 오른쪽 끝과 같게
C_LEFT = -(W_DOG + 0.3 - X_T)    # 왼쪽 고리를 베벨 속에 밀어 넣은 클러치(가장 왼쪽)
X_TIP4 = -W_DOG + 1.0            # 조립 4단계 끝의 가로 꼬치 오른쪽 끝: 왼쪽 베벨 턱 앞으로 조금 나옴
NOTCH_C = R_DET + R_NUB - DEP    # 걸림 홈 가운데 반지름(받침점에서)


def lever_plan_low():
    """뒤 칸(가로 팔·부채꼴 높이) 평면"""
    hub = circ(LV_HUB_R, 64, PVX, PVY)
    up = LineString([(PVX, PVY), P0]).buffer(R_PIN, 48)
    arm = LineString([(PVX, PVY), (PVX - ARM_L, PVY)]).buffer(ARM_W / 2, 32)
    pad = circ(HPAD_R, 64, PVX - ARM_L, PVY)
    sec = affinity.translate(sector(0.0, R_DET, 270 - DET_HALF, 270 + DET_HALF, 96), PVX, PVY)
    notches = unary_union([circ(R_NUB + NUB_CL, 48, *_rot_p((PVX, PVY - NOTCH_C), -ph)) for ph in PHIS])
    return unary_union([hub, up, arm, pad, sec]).difference(notches)


def lever_plan_high():
    return unary_union([circ(LV_HUB_R, 64, PVX, PVY), LineString([(PVX, PVY), P0]).buffer(R_PIN, 48)])


@lru_cache(None)
def lever0():
    m = K.prism(lever_plan_low(), LV_Z0, LV_ZA)
    m = m + K.prism(lever_plan_high(), LV_ZA - 0.01, LV_Z1)
    m = m + K.prism(circ(HPAD_R, 64, PVX - ARM_L, PVY), LV_ZA - 0.01, HPAD_Z1)
    m = m - K.prism(K.turn_hole(PVX, PVY), LV_Z0 - 1, LV_Z1 + 1)
    m = m - K.prism(K.fit_hole(PVX - ARM_L, PVY), LV_Z0 + KNOB_FLOOR, HPAD_Z1 + 1)
    return m


def _rot_lever(m, phi):
    return m.translate((-PVX, -PVY, 0)).rotate((0, 0, phi)).translate((PVX, PVY, 0))


def lever_asm(phi):
    return _rot_lever(lever0(), phi)


def lever_print():
    return lever0().translate((0, 0, -LV_Z0))


def lever_knob(phi):
    return _rot_lever(cyl_z(PVX - ARM_L, PVY, LV_Z0 + KNOB_FLOOR, LV_Z0 + KNOB_FLOOR + HKNOB_LEN, K.SKEWER_D / 2, 32), phi)


# ═════════════════ 부품: 받침(판 + 기둥 둘 + 위 팔 + 휨 팔, 한 몸) ═════════════════
def slot_shape():
    r = BORE_D / 2
    return unary_union([Point(0.0, ZA).buffer(r, 64), box(-r, ZA, r, ARM_Z1 + 1.0)])


def finger_plan():
    beam = box(-R_NUB - 0.3, NUB_Y - T_F, ROOT_X0 + 0.01, NUB_Y)
    return unary_union([beam, circ(R_NUB, 48, 0.0, NUB_Y)]).intersection(box(-5, NUB_Y - T_F, ROOT_X0 + 0.02, NUB_Y + 5))


@lru_cache(None)
def bracket_asm():
    m = bx(-U_PED1, U_PED1, BAR_Y0, BAR_Y1, 0.0, PL_T)                              # 가로 판
    m = m + bx(-COL_W / 2, COL_W / 2, COL_Y0, ARM_Y1, 0.0, PL_T)                     # 가운데 세로 판
    m = m + bx(-COL_W / 2, COL_W / 2, ARM_Y0, ARM_Y1, 0.0, ARM_Z1)                   # 위 팔
    m = m + bx(-COL_W / 2, ROOT_X1, COL_Y0, COL_Y0 + 6.0, 0.0, PL_T)                 # 아래 판
    m = m + bx(ROOT_X0, ROOT_X1, ROOT_Y0, COL_Y0 + 6.0, 0.0, F_Z1)                   # 휨 팔 뿌리
    m = m + K.prism(finger_plan(), 0.0, F_Z1)                                        # 휨 팔 + 혹
    for sg in (-1, 1):
        x0, x1 = sorted((sg * U_PED0, sg * U_PED1))
        m = m + bx(x0, x1, BAR_Y0, BAR_Y1, 0.0, PED_Z1)                              # 기둥
    for nm in PED_HOLES:
        hx, hy = K.hole(nm)
        m = m - cyl_z(hx, hy, -1.0, PED_FIX + 0.5, K.FIT_D / 2)
    m = m - cyl_z(XF, YF, -1.0, FIX_DEPTH + 0.5, K.FIT_D / 2)
    m = m - cyl_z(PVX, PVY, -1.0, PL_T + 1.0, K.FIT_D / 2)
    ax = K.prism(teardrop_flat(Y0, ZA, K.FIT_D / 2), -U_PED1 - 1, U_PED1 + 1)         # (y, z, x) 가로 꼬치 구멍
    m = m - tf(ax, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    slot = K.prism(slot_shape(), -ARM_Y1 - 1.0, -ARM_Y0 + 1.0)
    m = m - tf(slot, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    pin = K.prism(teardrop_flat(ARM_YC, PIN_Z, K.FIT_D / 2), -COL_W / 2 - 1.0, COL_W / 2 + 1.0)
    m = m - tf(pin, [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m


def bracket_print():
    return bracket_asm().translate((0.0, -(ROOT_Y0 + ARM_Y1) / 2, 0.0))


# ═════════════════ 꼬치·고리·무대 ═════════════════
RING_A = (-W_DOG - 0.3 - RING_T, -W_DOG - 0.3)        # 왼쪽 고리 가로 범위(베벨 고리 자리 속)


def ring_x(x0, t=RING_T):
    m = K.prism(ann(K.RING_D / 2, K.RING_OD / 2, 64), 0.0, t)
    return ax_x(m, x0)


def ring_z(x, y, z0, t=RING_T):
    return cyl_z(x, y, z0, z0 + t, K.RING_OD / 2, 64) - cyl_z(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2, 48)


def skewer_axis(x0=-U_PED1, x1=U_PED1):
    return ax_x(mf.Manifold.cylinder(x1 - x0, K.SKEWER_D / 2, K.SKEWER_D / 2, 32), x0)


def skewer_z(nm, length, z0=-K.BOARD_T):
    hx, hy = K.hole(nm)
    return cyl_z(hx, hy, z0, z0 + length, K.SKEWER_D / 2, 32)


def pin_skewer():
    return tf(mf.Manifold.cylinder(float(PIN_LEN), K.SKEWER_D / 2, K.SKEWER_D / 2, 32),
              [[0, 0, 1, -PIN_LEN / 2], [1, 0, 0, ARM_YC], [0, 1, 0, PIN_Z]])


@lru_cache(None)
def statics():
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for nm in PED_HOLES + (HOLE_FIX, HOLE_PIV):
        hx, hy = K.hole(nm)
        board = board - cyl_z(hx, hy, -7, 1, K.FIT_D / 2)
    d = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=bracket_asm(),
             skAx=skewer_axis(), skFix=skewer_z(HOLE_FIX, SK_FIX), skPiv=skewer_z(HOLE_PIV, SK_PIV), pin=pin_skewer(),
             ringA=ring_x(RING_A[0]), ringB=ring_x(-RING_A[1]), ringP=ring_z(PVX, PVY, RING_K4_Z0))
    for nm in PED_HOLES:
        d["sk" + nm] = skewer_z(nm, SK_PED)
    return d


def movers(theta, c, beta, phi):
    """theta = 위 기어(손잡이) 각, c·beta = 클러치 가로 자리·각, phi = 레버 각"""
    return dict(rotor=rotor_asm(theta), knob=knob_skewer(theta), bevelL=bevel_L(theta), bevelR=bevel_R(theta),
                clutch=clutch_asm(c, beta), lever=lever_asm(phi), lknob=lever_knob(phi))


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="053-bevel-side.stl", label="옆 베벨 기어(턱 4개 + 고리 자리, 왼쪽·오른쪽 같은 부품)", count=2, make=side_gear_print,
         pose="평평한 뒷면을 바닥에 놓고 베벨 이와 턱이 위를 보게 뽑아요. 뒷면 둘레는 45° 비탈이라 서포트 없이 뽑혀요"),
    dict(file="053-clutch.stl", label="클러치(속 통 + 몸 + 홈 + 표시 바늘 + 양 끝 턱, 한 몸)", count=1, make=clutch_print,
         pose="축을 세워 홈의 곧은 벽 쪽 턱 끝을 바닥에 놓고 뽑아요. 홈 천장과 바늘 아랫면은 45° 비탈, 턱 사이 천장은 짧은 다리로 건너요(서포트 없음)"),
    dict(file="053-rotor.stl", label="위 베벨 기어 + 굴대 + 손잡이(한 몸, 「도는 몸」)", count=1, make=rotor_print,
         pose="손잡이 윗면을 바닥에 놓고 굴대가 위로, 기어 이가 맨 위를 보게 뽑아요. 기어의 평평한 뒷면이 공중에 떠서 서포트를 켜서 뽑아요"),
    dict(file="053-lever.stl", label="ㄴ자 레버(둥근 핀 + 가로 팔 + 손잡이 돋을 + 걸림 부채꼴, 한 몸)", count=1, make=lever_print,
         pose="받침 쪽 넓은 면을 바닥에 놓고 세워 뽑아요(모두 곧게 선 벽이라 서포트 없음)"),
    dict(file="053-bracket.stl", label="받침(판 + 기둥 둘 + 위 팔 + 휨 팔, 한 몸)", count=1, make=bracket_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥·팔·휨 팔이 위로 서게 뽑아요(구멍은 위가 좁아지는 모양이라 서포트 없음)"),
]
SKEWERS = [
    dict(len=SK_PED, count=2, use="받침 기둥 고정(뒤판 뒤에서 기둥 속까지)", at=list(PED_HOLES)),
    dict(len=SK_FIX, count=1, use="받침 위 팔 고정(뒤판 뒤에서 팔 속까지)", at=[HOLE_FIX]),
    dict(len=SK_PIV, count=1, use="레버 받침점(뒤판과 받침 판을 지나 레버까지, 앞에 고리)", at=[HOLE_PIV]),
    dict(len=SK_AX, count=1, use="가로 꼬치(왼쪽 기둥, 왼쪽 베벨, 클러치, 오른쪽 베벨, 오른쪽 기둥을 차례로 꿰어요)", at=[]),
    dict(len=PIN_LEN, count=1, use="위 팔 홈 앞을 막는 가로 꼬치", at=[]),
    dict(len=KNOB_LEN, count=1, use="위 손잡이(손잡이 끝 구멍에 위에서 꽂음)", at=[]),
    dict(len=HKNOB_LEN, count=1, use="레버 손잡이(가로 팔 끝 구멍에 앞에서 꽂음)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []

GUIDE = dict(
    principle="베벨 기어는 원뿔 모양 톱니바퀴라 축이 직각으로 꺾여도 힘을 전해요. 손잡이로 위 베벨을 돌리면 그 왼쪽과 오른쪽에 물린 두 베벨이 가로 꼬치 둘레를 서로 반대쪽으로 돌아요. "
              "두 베벨은 꼬치에 헐겁게 끼워져 있어서 그것만으로는 아무것도 돌리지 않아요. 가운데의 클러치(힘을 이었다 끊는 장치)는 양 끝에 턱(솟은 조각)이 4개씩 있는 통이에요. "
              "레버로 클러치를 왼쪽으로 밀면 턱이 왼쪽 베벨 턱 사이에 들어가 클러치가 왼쪽 베벨과 함께 돌고(정회전: 바늘 끝이 위에서 앞으로 넘어오는 방향), 오른쪽으로 밀면 오른쪽 베벨과 함께 거꾸로 돌아요(역회전: 정회전의 반대 방향). "
              "가운데에 두면 어느 쪽에도 물리지 않아 서 있어요(정지). 손잡이는 늘 같은 쪽으로 돌리는데 클러치 바늘은 정회전으로 돌고, 서고, 역회전으로 돌아요.",
    steps=[
        f"꼬치를 잘라요. {SK_PED} mm 3개, {SK_PIV} mm 1개, {SK_AX} mm 1개, {PIN_LEN} mm 1개, {KNOB_LEN} mm 1개, {HKNOB_LEN} mm 1개. 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고 두 기둥 구멍을 {PED_HOLES[0]}·{PED_HOLES[1]}, 위 팔(받침 위쪽으로 뻗은 팔) 구멍을 {HOLE_FIX}, 아래 판 구멍을 {HOLE_PIV} 에 맞춰요. "
        f"{SK_PED} mm 꼬치 세 개를 뒤에서 {PED_HOLES[0]}·{PED_HOLES[1]}·{HOLE_FIX} 로 받침 속까지 밀어 넣어요. {SK_PIV} mm 꼬치는 뒤에서 {HOLE_PIV} 로 밀어 뒤판 뒷면과 같아지게 해요.",
        "도는 몸(위 베벨·굴대·손잡이 한 몸)을 기어는 받침 위 팔 아래, 손잡이는 위 팔 위로 오게 들고 앞에서 밀어 굴대를 위 팔의 홈 끝까지 넣어요. "
        f"{PIN_LEN} mm 꼬치를 위 팔 옆 가로 구멍에 끝까지 밀어 홈 앞을 막고, {KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 꽂아요.",
        f"옆 베벨 하나를 턱이 가운데를 보게 들고 아래에서 올려 위 베벨과 이가 맞물리게 넣어요. {SK_AX} mm 꼬치를 왼쪽 기둥 바깥에서 기둥과 베벨로 밀어 끝이 베벨 턱보다 조금 나오게 하고, 그 끝에 고리(2 mm)를 끼워요. "
        "클러치를 홈의 곧은 벽이 왼쪽, 바늘이 오른쪽에 오게 들고 앞에서 두 기어 사이 가운데에 넣은 뒤, 꼬치를 클러치 속으로 밀어 끝이 클러치 오른쪽 끝과 같아지게 해요. "
        "클러치를 왼쪽 베벨 턱에 물리고 끝까지 꾹 밀어 고리를 베벨 속 고리 자리에 넣고, 클러치는 왼쪽에 그대로 둬요.",
        "꼬치 끝에 두 번째 고리를 끝과 같게 끼워요. 다른 옆 베벨을 턱이 가운데를 보게 아래에서 올려 물리고, 꼬치를 오른쪽 기둥까지 밀어 양 끝이 두 기둥 바깥 면과 같게 해요. "
        "클러치를 오른쪽 베벨 턱에 물리고 끝까지 밀어 고리를 넣은 뒤, 클러치를 가운데로 돌려놓아요.",
        f"레버를 둥근 핀이 위, 가로 팔이 왼쪽에 오게 들고 앞에서 {HOLE_PIV} 꼬치에 끼워 밀어요. 핀이 클러치 아래 홈으로, 휨 팔 혹이 레버 아래 부채꼴의 가운데 홈으로 들어가요. "
        f"앞에 고리(2 mm)를 끼우고 {HKNOB_LEN} mm 꼬치를 가로 팔 끝 구멍에 앞에서 꽂아요.",
        "위 손잡이를 위에서 보아 반시계로 돌려요. 레버 손잡이가 가운데면 바늘이 서 있고, 아래로 내리면(딸깍) 바늘 끝이 위에서 앞으로 넘어오며 돌고(정회전), 위로 올리면 거꾸로 돌아요(역회전). "
        "턱이 맞지 않아 레버가 안 들어가면 위 손잡이를 조금 돌리면서 밀어요.",
    ],
    ask=["정회전 자리에서 위 손잡이를 한 바퀴 돌리면 바늘은 몇 바퀴 돌까요? 위 베벨의 이 개수를 반으로 줄이면 바늘이 도는 빠르기는 어떻게 될까요?",
         "손잡이를 한쪽으로만 돌리는데 바늘이 거꾸로 돌 수 있는 까닭은 무엇일까요? 정회전에서 역회전으로 바꿀 때 바늘이 바로 거꾸로 돌지 않고 잠깐 머무는 까닭을 턱 사이 틈으로 설명해 봐요."],
    simplify=[
        "모델은 가로축이 돌고 클러치가 축 위 깃(긴 키)을 따라 미끄러져요. 꼬치는 돌지 않아서, 여기서는 클러치 몸(표시 바늘이 달린 통)이 출력축 노릇을 해요. 바늘이 모델의 표시 원판 대신이에요.",
        "모델은 클러치 홈에 걸린 반고리(요크)를 ㄴ자 레버가 밀고, 레버 가로 팔 끝에 당김 막대가 달려 있어요. 여기서는 반고리 대신 레버 위 끝의 둥근 핀이 홈에 바로 들어가고, 당김 막대 대신 가로 팔 끝에 꼬치 손잡이를 꽂았어요. "
        "손잡이를 올리면 오른쪽에 물리는 것은 모델과 같아요. 클러치 홈의 한쪽 벽은 서포트 없이 뽑으려고 45° 비탈로 했어요.",
        "모델은 정해진 시간표대로 클러치가 저절로 오가요. 여기서는 손으로 레버를 옮기고, 받침과 한 몸인 휨 팔(두께 1.2 mm) 끝 혹이 레버 아래 부채꼴 홈 세 개에 걸려 세 자리에 머물게 했어요(모델에 없음).",
        f"모델의 세 베벨은 이 20개, 피치 지름 42 mm 예요. 여기서는 이 {ZT}개, 피치 지름 {2 * RP:g} mm 로 조금 키웠어요. 두 베벨 사이에 클러치·홈·바늘이 들어갈 자리를 만들려고요. "
        "세 기어가 같은 크기라 물렸을 때 손잡이와 바늘이 같은 각만큼 도는 것은 모델과 같아요.",
        f"턱은 모델처럼 4개씩이에요. 물렸을 때 턱 사이에 {90 - 2 * HJ_C - 2 * HJ_G:g}° 틈이 있어서 손잡이를 거꾸로 돌리면 바늘이 그만큼 늦게 따라와요. 턱 끝을 비스듬히 깎아 조금 비껴 있어도 미끄러져 들어가요.",
        "옆 베벨 안쪽 고리 자리에 멈춤 고리를 넣어 베벨이 가운데로 밀려 들어가지 않게 했어요. 모델의 팔 베어링 셋 대신 받침 하나(판 + 기둥 둘 + 위 팔)가 가로 꼬치와 위 굴대를 함께 잡아요.",
        f"가로축 높이는 모델 77.5 mm 를 구멍 줄에 맞춰 {HOLE_C} 높이(80 mm)로 2.5 mm 올렸어요. 앞뒤 자리는 뒤판 앞면에서 29 mm 를 {ZA:g} mm 로 앞으로 옮겼어요. 위 손잡이가 뒤로 와도 손가락이 뒤판에 끼지 않게 하려고요. "
        f"레버 받침점은 모델보다 4 mm 낮은 {HOLE_PIV} 구멍이에요.",
    ],
    note="옆 베벨(2개)·클러치·레버·받침은 서포트 없이, 도는 몸만 서포트를 켜서(기어 뒷면 아래) 뽑아요. 기어 뒷면은 받침 위 팔 아랫면과 0.3 mm 떨어져 돌아서, 서포트를 뗀 자국은 사포로 평평하게 다듬어요. 기어 이가 작으니(이 하나의 폭이 3 mm 쯤) 0.4 mm 노즐, 층 0.12~0.16 mm, 벽 3겹 이상을 권해요. "
         "받침의 휨 팔(두께 1.2 mm)은 꼭 꽉 차게 뽑아야 잘 휘고 안 부러져요. 클러치는 턱 끝이 바닥에 닿는 자세라 첫 층이 잘 붙게 브림을 둘러도 좋아요. "
         "클러치가 꼬치 위에서 뻑뻑하면 꼬치를 사포로 조금 다듬어요.",
)


# ═════════════════ 검사 ═════════════════
def _step_at(m, f, lo, hi, thr):
    for _ in range(30):
        mid = (lo + hi) / 2
        if (K.D.man_slice(m, mid).area > thr) == f:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def _rotor_measure():
    m = rotor_local()
    shaft_a = math.pi * (SHAFT_D / 2) ** 2
    hub_bottom = _step_at(m, True, YA_BACK + 1.0, CR_Y1 - 1.0, shaft_a * 1.5)
    back = _step_at(m, False, Y0 + 15.0, CR_Y0 - 1.0, shaft_a * 1.5)
    return hub_bottom, back


def _hole_in_slice(m, rows, near):
    sec = K.D.man_slice(tf(m, rows), 0.0)
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(*near)))
    x0, y0, x1, y1 = h.bounds
    return ((x0 + x1) / 2, y0 + (x1 - x0) / 2, x1 - x0)


def ov_A(c):
    """왼쪽 턱 물림 깊이(+ 면 물림, − 면 틈)"""
    return (-W_DOG + HD) - (c - X_T)


def ov_B(c):
    return (c + X_T) - (W_DOG - HD)


def _state(c):
    return "A" if ov_A(c) > 0 else ("B" if ov_B(c) > 0 else "N")


def _finger_drop(phi):
    """레버 각 phi 에서 혹이 부채꼴에 안 닿으려면 휨 팔 끝이 내려가야 하는 양(평면, mm)"""
    lv = affinity.rotate(lever_plan_low(), phi, origin=(PVX, PVY))
    nub = circ(R_NUB, 48, 0.0, NUB_Y)
    if nub.intersection(lv).area < 1e-6:
        return 0.0
    lo, hi = 0.0, 3.0
    for _ in range(26):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if affinity.translate(nub, 0, -mid).intersection(lv).area > 1e-6 else (lo, mid)
    return hi


def _finger_k():
    L = ROOT_X0
    I = F_Z1 * T_F ** 3 / 12
    k = 3 * E_PLA * I / L ** 3
    return L, I, k


def _worst(pcs, skip=(("board", "base"),)):
    worst, who = 0.0, ""
    for a, b in itertools.combinations(list(pcs), 2):
        if (a, b) in skip or (b, a) in skip:
            continue
        A, B = pcs[a], pcs[b]
        ba, bb = A.bounding_box(), B.bounding_box()
        if any(ba[i] > bb[i + 3] or bb[i] > ba[i + 3] for i in range(3)):
            continue
        v = vol(A ^ B)
        if v > worst:
            worst, who = v, f"{NM[a]}과 {NM[b]}"
    return worst, who


NM = dict(rotor="도는 몸", knob="위 손잡이 꼬치", bevelL="왼쪽 베벨", bevelR="오른쪽 베벨", clutch="클러치", lever="레버", lknob="레버 손잡이 꼬치",
          board="뒤판", base="바닥판", bracket="받침", skAx="가로 꼬치", skFix="팔 고정 꼬치", skPiv="레버 받침점 꼬치", pin="팔 가로 꼬치",
          ringA="왼쪽 고리", ringB="오른쪽 고리", ringP="레버 앞 고리", **{"sk" + n: f"{n} 꼬치" for n in PED_HOLES})
PNAME = {"053-bevel-side.stl": "옆 베벨", "053-clutch.stl": "클러치", "053-rotor.stl": "도는 몸", "053-lever.stl": "레버", "053-bracket.stl": "받침"}
ST_TXT = {"A": "정회전(왼쪽 베벨과 함께)", "N": "정지", "B": "역회전(오른쪽 베벨과 함께)"}
POS_TXT = ("손잡이 아래", "손잡이 가운데", "손잡이 위")


def check():
    rows = []
    S = statics()
    # 1. 축 자리
    pc = [_hole_in_slice(S["bracket"], [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -sg * (U_PED0 + U_PED1) / 2]], (Y0, ZA)) for sg in (-1, 1)]
    sec = K.D.man_slice(tf(S["bracket"], [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, ARM_YC]]), 0.0)
    r_back = Point(0.0, ZA).distance(sec)
    open_front = not sec.intersects(Point(0.0, ARM_Z1 - 0.3).buffer(BORE_D / 2 - 0.05))
    names = [K.name_of(*K.hole(n)) for n in PED_HOLES + (HOLE_FIX, HOLE_PIV)]
    ok1 = all(abs(c[0] - Y0) < 0.05 and abs(c[1] - ZA) < 0.05 and abs(c[2] - K.FIT_D) < 0.05 for c in pc) and abs(r_back - BORE_D / 2) < 0.05 and open_front and all(names)
    rows.append(K.row("축 자리: 가로 꼬치는 두 받침 기둥 구멍, 위 굴대는 위 팔 홈, 레버는 뒤판 구멍(받침을 잘라 재어 봄)", ok1,
                      f"두 기둥을 잘라 잰 가로 꼬치 구멍: 꼭짓점 높이와 차이 {abs(pc[0][0] - Y0):.2f}·{abs(pc[1][0] - Y0):.2f} mm, 뒤판 앞면에서 {pc[0][1]:.2f}·{pc[1][1]:.2f} mm 앞, 지름 {pc[0][2]:.2f}(꼭 끼움). "
                      f"위 팔 홈은 굴대 자리에서 뒤 벽까지 {r_back:.2f} mm(굴대 반지름 {SHAFT_D / 2:g}), 앞은 {'트여 있어요' if open_front else '막혀 있어요'}. "
                      f"받침 고정 구멍 {', '.join(PED_HOLES + (HOLE_FIX,))}, 레버 받침점 {HOLE_PIV}"))
    # 2. 꼭짓점
    hub_b, back_m = _rotor_measure()
    apexT = ARM_Y1 - (hub_b - back_m) - W_B
    secp = K.D.man_slice(tf(S["bracket"], [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, Y0 + 5.0]]), 0.0)
    inner = min(abs(x) for p_ in K.D.polys(secp) for x, z in p_.exterior.coords if z > PL_T + 1.0)
    gapP = inner - W_B
    rows.append(K.row("세 원뿔 꼭짓점이 한 점(위 기어는 손잡이 허브가 팔 윗면에 얹힐 때, 옆 기어는 기둥과 0.3 mm 띄울 때)", abs(apexT - Y0) < 0.05 and abs(gapP - GAP_P) < 0.05,
                      f"위 기어 꼭짓점은 가로 꼬치 높이와 {abs(apexT - Y0):.3f} mm 차이. 옆 기어 뒷면에서 꼭짓점까지 {W_B:g} mm, 받침을 잘라 잰 기둥 안쪽 면은 가운데에서 {inner:.2f} mm 라 "
                      f"기어 뒷면과 {gapP:.2f} mm 떨어져요. 세 축이 한 점에서 직각으로 만나요"))
    # 3. 한 바퀴 맞물림
    worst, gmin = 0.0, 9e9
    for i in range(180):
        al = 2.0 * i
        t = gear_T(al)
        for b_ in (bevel_L(al), bevel_R(al)):
            worst = max(worst, vol(t ^ b_))
            gmin = min(gmin, t.min_gap(b_, 3.0))
    rows.append(K.row("베벨 한 바퀴(2° 마다 180 자세) 위 기어와 왼쪽·오른쪽 기어 이 겹침 없음", worst < 1e-4 and gmin > 0.05,
                      f"겹친 부피 최대 {worst:.5f} 세제곱밀리미터, 이 사이 가장 가까운 틈 {gmin:.2f} mm. 위 기어의 이 수 {ZT} 는 짝수라 왼쪽과 오른쪽 물림이 늘 같은 모양이에요"))
    # 4. 밀린 자세
    w2 = 0.0
    for lf, dx in [(GAP_A, 0.0), (0.0, GAP_P), (0.0, -0.3), (GAP_A, -0.3)]:
        for i in range(24):
            al = 15.0 * i + 0.7
            t = gear_T(al, lf)
            w2 = max(w2, vol(t ^ bevel_L(al, dx)), vol(t ^ bevel_R(al, dx)))
    rows.append(K.row("밀린 자세에서도 겹침 없음(위 기어 0.3 들림, 옆 기어가 바깥 기둥 쪽으로 0.3·가운데 고리 쪽으로 0.3 밀림, 24 자세씩)", w2 < 1e-4,
                      f"겹친 부피 최대 {w2:.5f} 세제곱밀리미터. 옆 기어는 바깥으로 기둥 틈 {GAP_P:g} mm, 안으로 고리 자리 바닥과 고리 사이 0.3 mm 만큼만 움직여요"))
    # 5. 이 모양
    eps = (math.sqrt(RA_V ** 2 - RB_V ** 2) * 2 - 2 * RV * math.sin(ALPHA)) / (math.pi * MOD * math.cos(ALPHA))
    tip_h = 2 * RA_V * _psi(RA_V)
    tip_t = tip_h * S_TOE
    rows.append(K.row("베벨 이 모양: 물림률(늘 몇 쌍의 이가 함께 물려 있는지)·이끝 두께 0.8 mm 이상", eps >= 1.3 and tip_t >= 0.8,
                      f"물림률 {eps:.2f}(1 보다 크면 앞 이가 빠지기 전에 다음 이가 물려요), 이끝 두께 바깥 끝 {tip_h:.2f}, 꼭짓점 쪽 끝 {tip_t:.2f} mm. 세 기어 이 {ZT}개씩(속도 비 1 : 1)"))
    # 6. 세 자리 출력
    txt, ok6 = [], True
    want = ("A", "N", "B")
    for k_, ph in enumerate(PHIS):
        lo, hi = c_range(ph)
        st = {_state(lo), _state(hi)}
        ok6 &= st == {want[k_]}
        ratio = {"A": "+1", "N": "0", "B": "-1"}[want[k_]]
        if want[k_] == "A":
            d0, d1 = ov_A(hi), ov_A(lo)
            txt.append(f"{POS_TXT[k_]}(레버 {abs(ph):.1f}° 내림): 클러치가 왼쪽 턱에 {d0:.2f}~{d1:.2f} mm 물려 {ST_TXT['A']}, 바늘 : 손잡이 = {ZT} : {ZT}")
        elif want[k_] == "B":
            d0, d1 = ov_B(lo), ov_B(hi)
            txt.append(f"{POS_TXT[k_]}(레버 {abs(ph):.1f}° 올림): 오른쪽 턱에 {d0:.2f}~{d1:.2f} mm 물려 {ST_TXT['B']}, 바늘이 손잡이와 같은 빠르기로 거꾸로")
        else:
            txt.append(f"{POS_TXT[k_]}: 양쪽 턱 끝 사이 {-ov_A(hi):.2f}·{-ov_B(hi):.2f} mm 이상 떠서 {ST_TXT['N']}")
        _ = ratio
    rows.append(K.row("세 자리의 출력: 정회전 · 정지 · 역회전, 속도 비(레버가 걸린 때 클러치가 놀 수 있는 범위 모두)", ok6, ". ".join(txt)))
    # 7. 턱
    play = 90 - 2 * HJ_C - 2 * HJ_G
    tw = []
    for nm_, st, ph, bev in (("왼쪽", "A", PHI_A, bevel_L), ("오른쪽", "B", PHI_B, bevel_R)):
        cm = c_mid(ph)
        th = 7.0
        base_b = th if st == "A" else -th
        free = max(vol(clutch_asm(cm, base_b + d) ^ bev(th)) for d in (-play / 2 + 0.5, 0.0, play / 2 - 0.5))
        hit = min(vol(clutch_asm(cm, base_b + d) ^ bev(th)) for d in (-play / 2 - 0.5, play / 2 + 0.5))
        tw.append((nm_, free, hit))
    neut = max(vol(clutch_asm(cc, b_) ^ bevel_L(5.0)) + vol(clutch_asm(cc, b_) ^ bevel_R(5.0)) for cc in c_range(0.0) for b_ in range(0, 90, 11))
    lo0, hi0 = c_range(0.0)
    g_neu = min(-ov_A(hi0), -ov_B(lo0), -ov_A(lo0), -ov_B(hi0))
    loA, hiA = c_range(PHI_A)
    loB, hiB = c_range(PHI_B)
    bottom = min((loA - X_T) - (-W_DOG), W_DOG - (hiB + X_T))
    ok7 = all(f < 1e-3 and h > 0.5 for _, f, h in tw) and neut < 1e-3 and g_neu >= 1.0 and min(ov_A(hiA), ov_B(loB)) >= 2.0 and bottom > 0.05 and HD >= 3.0
    rows.append(K.row("턱: 물릴 때 노는 각, 가운데 자리의 양쪽 틈, 물림 깊이", ok7,
                      f"턱 4개씩, 높이 {HD:g} mm, 반지름 {DOG_R0G:g}~{DOG_R1:g} mm. 물렸을 때 노는 각 {play:g}°(턱 폭 {2 * HJ_C:g}° 둘, 한 바퀴 90° 마다): 노는 각 안에서는 겹침 "
                      f"{max(f for _, f, _ in tw):.4f} 세제곱밀리미터, 넘으면 {min(h for _, _, h in tw):.1f} 세제곱밀리미터 닿아 힘이 전해져요. "
                      f"가운데 자리에서 양쪽 턱 끝 사이 가장 좁게 {g_neu:.2f} mm(설계 {G_NEUT:g}), 어느 각도에서도 겹침 {neut:.4f} 세제곱밀리미터. "
                      f"물린 깊이 가장 얕게 {min(ov_A(hiA), ov_B(loB)):.2f} mm, 가장 깊을 때도 턱 끝과 마주 보는 면 사이 {bottom:.2f} mm 남아요"))
    # 8. 레버와 핀
    tops = [Y0 - pin_at(p)[1] - R_PIN for p in np.linspace(PHI_B - 1.0, PHI_A + 1.0, 121)]
    pl = [c_range(p)[1] - c_range(p)[0] for p in PHIS]
    depth_pin = R_CL - (Y0 - P0[1] - R_PIN)
    drop_h = (ARM_L * math.sin(PHI_A * DEG), ARM_L * math.sin(-PHI_B * DEG))
    tilt_max = math.degrees(math.atan((K.TURN_D - K.SKEWER_D) / (LV_Z1 - LV_Z0)))
    zc_ = (LV_Z0 + LV_Z1) / 2
    v_lift = 0.0
    floor_ = ax_x(mf.Manifold.cylinder(2 * U_PED1, RG, RG, 96), -U_PED1).translate((0.0, -SAG, 0.0))   # 홈 바닥(처진 클러치)
    for ph in np.linspace(PHI_B, PHI_A, 9):
        for lf, tl in ((LIFT, 0.0), (2 * SAG, tilt_max), (2 * SAG, -tilt_max)):
            lv = lever_asm(ph)
            if tl:
                lv = lv.translate((0.0, -PVY, -zc_)).rotate((tl, 0.0, 0.0)).translate((0.0, PVY, zc_))
            v_lift = max(v_lift, vol(floor_ ^ lv.translate((0.0, lf, 0.0))))
    rows.append(K.row(f"레버: 핀이 홈 속에서 클러치를 밀고(홈 바닥과 {PIN_GAP:g} mm), 레버가 들리거나 기울고 클러치가 처져도 핀이 홈 바닥에 안 닿음, 손잡이를 내리고 올리는 거리",
                      min(tops) - RG >= PIN_GAP - 0.01 and depth_pin >= 2.0 and max(pl) < 2.0 and v_lift < 1e-3,
                      f"받침점에서 핀 가운데까지 {D_PIN:.1f} mm, 핀 지름 {2 * R_PIN:g} mm 가 홈 속으로 {depth_pin:.1f} mm 들어가요. 핀 윗끝과 홈 바닥 사이 가장 좁게 {min(tops) - RG:.2f} mm. "
                      f"클러치를 꼬치 위에서 {SAG:.1f} mm 처지게 하고 레버를 통째로 {LIFT:g} mm 들거나, {2 * SAG:.1f} mm 들고 {tilt_max:.1f}°(레버 통이 꼬치에서 기울 수 있는 만큼) 기울여도 "
                      f"레버를 내린 자리부터 올린 자리까지 9 자리에서 핀과 홈 바닥이 겹치는 부피 {v_lift:.4f} 세제곱밀리미터. "
                      f"클러치가 핀에 대해 놀 수 있는 거리 {pl[0]:.2f}·{pl[1]:.2f}·{pl[2]:.2f} mm(세 자리). 레버는 {PHI_A:.1f}° 내리고 {-PHI_B:.1f}° 올려요. "
                      f"손잡이 꼬치(받침점에서 {ARM_L:g} mm)는 가운데에서 {drop_h[0]:.1f} mm 내리고 {drop_h[1]:.1f} mm 올려요"))
    # 9. 걸림
    seat = [_finger_drop(p) for p in PHIS]
    sweep = np.linspace(PHI_B - 1.5, PHI_A + 1.5, 140)
    drops = [_finger_drop(p) for p in sweep]
    dmax = max(drops)
    L, I, k = _finger_k()
    F = k * dmax
    sig = F * L * (T_F / 2) / I
    slope = max(abs(drops[i + 1] - drops[i]) / ((sweep[i + 1] - sweep[i]) * DEG * R_DET) for i in range(len(sweep) - 1))
    hold = F * min(slope, 3.0) * R_DET / ARM_L
    ok9 = max(seat) < 1e-6 and abs(dmax - DEP) < 0.15 and sig <= SIG_OK and hold >= 0.3
    rows.append(K.row("걸림: 휨 팔 혹이 세 자리의 홈에 앉고, 사이에서는 휨 팔이 휘어 넘어감(계산)", ok9,
                      f"세 자리에서 혹과 부채꼴이 겹치지 않고(눌림 {max(seat):.2f} mm) 홈에 앉아요. 사이에서는 혹이 가장 {dmax:.2f} mm 눌려요(홈 깊이 {DEP:g}). "
                      f"휨 팔: 길이 {L:g}, 두께 {T_F:g}, 높이 {F_Z1:g} mm, 1 mm 휘는 데 {k:.2f} 뉴턴(100 g 짜리가 누르는 힘이 약 1 뉴턴), 가장 휠 때 미는 힘 {F:.1f} 뉴턴, 뿌리 살 속에 걸리는 힘(응력) {sig:.1f} 메가파스칼(출력 재료 PLA 가 견디는 50 의 {sig / 50 * 100:.0f}%). "
                      f"홈에서 빠지려면 레버 손잡이를 약 {hold:.1f} 뉴턴으로 밀어야 해요(혼자서는 안 움직여요)"))
    # 10. 부품 겹침
    worst, where, n = 0.0, "", 0
    for th in (0.0, 5.0, 40.0, 123.0):
        for k_, ph in enumerate(PHIS):
            lo, hi = c_range(ph)
            for cc in (lo + 0.05, hi - 0.05):
                for d in (-play / 2 + 0.5, 0.0, play / 2 - 0.5):
                    beta = (th + d) if k_ == 0 else ((-th + d) if k_ == 2 else 30.0 + d * 3)
                    pcs = dict(S)
                    pcs.update(movers(th, cc, beta, ph))
                    v, w = _worst(pcs)
                    n += 1
                    if v > worst:
                        worst, where = v, f"{w}, {POS_TXT[k_]}"
    rows.append(K.row(f"부품 겹침 0 (세 자리마다 손잡이 4 각, 클러치가 노는 양 끝, 턱 노는 각 3 을 모두 엮어 {n} 자세)", worst < 2e-3,
                      f"가장 큰 겹침 {worst:.4f} 세제곱밀리미터 {where if worst >= 1e-4 else ''}".strip()))
    # 11. 조립 순서
    pw, pwhere = 0.0, ""
    fixed = {k: v for k, v in S.items() if k not in ("pin", "skAx", "ringA", "ringB", "ringP")}
    for th in (0.0, 7.5):
        rot = rotor_asm(th)
        for dz in (0.05, 0.5, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0, 40.0):
            mt = rot.translate((0.0, 0.0, dz))
            for b_, mb in fixed.items():
                v = vol(mt ^ mb)
                if v > pw:
                    pw, pwhere = v, f"도는 몸과 {NM[b_]} {dz:g} mm 앞"
    fixed["rotor"] = rotor_asm(0.0)
    fixed["pin"] = S["pin"]
    for dy in (0.05, 0.5, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0, 40.0):
        for nm_, m_ in (("bevelL", bevel_L(0.0)), ("bevelR", bevel_R(0.0))):
            v = vol(m_.translate((0.0, -dy, 0.0)) ^ fixed["rotor"]) + sum(vol(m_.translate((0.0, -dy, 0.0)) ^ mb) for kk, mb in fixed.items() if kk != "rotor")
            if v > pw:
                pw, pwhere = v, f"{NM[nm_]} {dy:g} mm 아래"
    part_ax = skewer_axis(-U_PED1, X_TIP4)
    fixed2 = dict(fixed, bevelL=bevel_L(0.0), skA=part_ax, ringA=ring_x(X_TIP4 - RING_T + 0.01))
    for dz in (0.05, 0.5, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0, 40.0):
        for b_ in (0.0, 30.0, 180.0):
            mt = clutch_asm(0.0, b_).translate((0.0, 0.0, dz))
            for kk, mb in fixed2.items():
                v = vol(mt ^ mb)
                if v > pw:
                    pw, pwhere = v, f"클러치와 {NM.get(kk, '가로 꼬치')} {dz:g} mm 앞"
    # 왼쪽 고리를 밀어 넣어 가장 왼쪽에 둔 클러치, 그 오른쪽으로 나온 꼬치 끝(가운데 자리 클러치 끝과 같은 곳)에 둘째 고리
    fixed3 = dict(fixed, bevelL=bevel_L(0.0), skA=skewer_axis(-U_PED1, X_TIP5), ringA=S["ringA"],
                  clutch=clutch_asm(C_LEFT, 0.0), ringB0=ring_x(X_TIP5 - RING_T))
    for dy in (0.05, 0.5, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0, 40.0):
        mt = bevel_R(0.0).translate((0.0, -dy, 0.0))
        for kk, mb in fixed3.items():
            v = vol(mt ^ mb)
            if v > pw:
                pw, pwhere = v, f"오른쪽 베벨과 {NM.get(kk, '가로 꼬치·고리')} {dy:g} mm 아래"
    fixed4 = dict(S, rotor=rotor_asm(0.0), bevelL=bevel_L(0.0), bevelR=bevel_R(0.0))
    fixed4.pop("ringP")
    for b_ in (0.0, 180.0):
        fixed4["clutch"] = clutch_asm(0.0, b_)
        for dz in (0.05, 0.5, 1.5, 3.0, 6.0, 10.0, 15.0, 25.0, 40.0):
            mt = lever_asm(0.0).translate((0.0, 0.0, dz))
            for kk, mb in fixed4.items():
                if kk == "skPiv":
                    continue
                v = vol(mt ^ mb)
                if v > pw:
                    pw, pwhere = v, f"레버와 {NM[kk]} {dz:g} mm 앞"
    rows.append(K.row("조립 순서: 도는 몸은 앞에서, 옆 베벨은 아래에서(오른쪽은 왼쪽 끝으로 민 클러치와 꼬치 끝 고리를 지나), 클러치·레버는 앞에서 끼움", pw < 1e-3,
                      f"제자리까지 9 자리에서 자리마다 2~3 자세로 넣어 볼 때 가장 큰 겹침 {pw:.4f} 세제곱밀리미터 {pwhere if pw >= 1e-4 else ''}".strip()
                      + ". 레버 핀은 홈 속을 앞뒤로 미끄러져 들어가고(홈은 둘레를 빙 둘러 있어요), 휨 팔 혹은 가운데 홈을 따라 들어가요"))
    # 12. 손잡이
    kz = ZA + KNOB_R + K.SKEWER_D / 2
    kback = ZA - KNOB_R - K.SKEWER_D / 2
    tops = max(S["bracket"].bounding_box()[4], PIN_Z)
    lk_tip = LV_Z0 + KNOB_FLOOR + HKNOB_LEN
    lk_low = min(lever_knob(p).bounding_box()[1] for p in PHIS)
    g_lk = min(lever_knob(p).min_gap(bevel_L(a), 12.0) for p in PHIS for a in (0.0, 7.5))
    ok12 = KNOB_R >= 18 and kz <= 60 and kback >= 12 and CR_Y0 >= tops - 1e-6 and ARM_L >= 18 and lk_tip <= 60 and lk_low - K.BASE_TOP >= 12 and g_lk >= 2.0
    rows.append(K.row("손잡이(축에서 18 mm 이상, 다른 부품보다 바깥, 꼬치 끝 60 mm 이내, 손가락 자리 12 mm 이상)", ok12,
                      f"위 손잡이 꼬치 구멍이 축에서 {KNOB_R:g} mm, 손잡이는 받침 위 팔보다 위에서 돌아 아무것도 안 닿아요. 앞으로 가장 나왔을 때 꼬치가 뒤판 앞면에서 {kz:.1f} mm, "
                      f"뒤로 가장 갔을 때 꼬치와 뒤판 사이 {kback:.1f} mm. 레버 손잡이 꼬치는 받침점에서 {ARM_L:g} mm, 끝이 뒤판 앞면에서 {lk_tip:.1f} mm, "
                      f"가장 낮을 때 바닥판 윗면과 {lk_low - K.BASE_TOP:.1f} mm, 왼쪽 베벨과 {g_lk:.1f} mm 떨어져요"))
    # 13. 꼬치
    piv_front = SK_PIV - K.BOARD_T
    ok13 = all(s["len"] % 5 == 0 for s in SKEWERS) and SK_PED - K.BOARD_T == PED_FIX and SK_FIX - K.BOARD_T == FIX_DEPTH and SK_AX == 2 * U_PED1 and piv_front <= 60 and piv_front > RING_K4_Z0 + RING_T
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔 60 mm 이내", ok13,
                      f"기둥 고정 {SK_PED} mm·팔 고정 {SK_FIX} mm 는 받침 속 {PED_FIX:g} mm 까지 들어가 앞으로 나오지 않아요. 가로 꼬치 {SK_AX} mm 는 두 기둥이 양 끝을 잡아요. "
                      f"레버 받침점 {SK_PIV} mm 는 뒤판 앞면에서 {piv_front:g} mm 앞까지(앞 고리 끝 {RING_K4_Z0 + RING_T:.1f}), 그 가운데 {LV_Z1 - LV_Z0:.1f} mm 를 레버 통이 감싸요. "
                      f"위 손잡이 {KNOB_LEN} mm(구멍 속 {PAD_H - KNOB_FLOOR:g}), 레버 손잡이 {HKNOB_LEN} mm(구멍 속 {HPAD_Z1 - LV_Z0 - KNOB_FLOOR:.1f}), 팔 가로 꼬치 {PIN_LEN} mm"))
    # 14. 쌓기
    zbk = ZA - TIP_R
    lz = LV_Z0 - PL_T
    rows.append(K.row("가로 꼬치 방향·앞뒤 쌓기", zbk - PL_T >= 2.0 and lz >= 0.25 and LV_ZA < ZA - TIP_R + 10,
                      f"가로(가운데에서 바깥으로): 클러치 몸 0~{X_B:g}, 턱 끝 {X_T:g}, 틈 {G_NEUT:g}, 베벨 턱 {W_DOG - HD:g}~{W_DOG:g}, 고리 {-RING_A[1]:.1f}~{-RING_A[0]:.1f}(고리 자리 바닥 {W_DOG + POCKET_D:.1f}), "
                      f"베벨 뒷면 {W_B:g}, 틈 {GAP_P:g}, 기둥 {U_PED0:g}~{U_PED1:g}(가로 꼬치 끝). "
                      f"앞뒤: 받침 판 0~{PL_T:g}, 레버 {LV_Z0:g}~{LV_Z1:g}(가로 팔·부채꼴 {LV_Z0:g}~{LV_ZA:g}), 앞 고리 {RING_K4_Z0:g}~{RING_K4_Z0 + RING_T:g}, 베벨 가장 뒤 {zbk:.1f}, 가로 꼬치 {ZA:g} mm"))
    # 15. 살 두께
    walls = {}
    for w in (W_HT + 0.5, 22.0, 25.0, W_B - 0.5):
        mw = K.min_wall(K.D.man_slice(gear_local("T"), w))
        if mw is not None:
            walls[f"위 기어(꼭짓점에서 {w:g} mm)"] = mw
    from draw import thin_area
    thin = {}
    cp = clutch_print()
    for zz in (1.0, 3.5, 5.0, 7.0, 10.0, 14.0, 18.0, 23.0, 26.0):
        sl = K.D.man_slice(cp, zz)
        thin[f"클러치(바닥에서 {zz:g} mm)"] = thin_area(sl)
    sp = side_gear_print()
    for zz in (1.0, 3.0, 5.0):
        thin[f"옆 베벨(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(sp, zz))
    for zz in (9.0, 10.5, 12.0):
        thin[f"옆 베벨 턱(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(sp, zz).intersection(circ(DOG_R1 + 0.5, 96)))
    lp = lever_print()
    for zz in (1.0, 9.0, 20.0):
        thin[f"레버(바닥에서 {zz:g} mm)"] = thin_area(K.D.man_slice(lp, zz))
    walls.update({"클러치 속 통": R_CORE - K.TURN_D / 2, "클러치 홈 왼벽": GL - (-X_B), "바늘 끝 폭": X_B - (GL + GW + FIN_R - RG), "바늘 두께": FIN_T,
                  "옆 베벨 고리 자리 옆": POCKET_R - K.TURN_D / 2, "레버 통": LV_HUB_R - K.TURN_D / 2, "레버 손잡이 구멍 둘레": HPAD_R - K.FIT_D / 2,
                  "걸림 홈 사이": R_DET * (min(abs(PHI_A), abs(PHI_B)) * DEG) - 2 * math.sqrt((R_NUB + NUB_CL) ** 2 - (R_NUB + NUB_CL - DEP) ** 2),
                  "기둥 고정 구멍 옆": min(K.hole(PED_HOLES[1])[0] - K.FIT_D / 2 - U_PED0, U_PED1 - K.hole(PED_HOLES[1])[0] - K.FIT_D / 2),
                  "기둥 가로 구멍 위": BAR_Y1 - Y0 - K.FIT_D / 2, "기둥 가로 구멍 앞": PED_Z1 - ZA - K.FIT_D / 2, "팔 홈 옆 갈래": COL_W / 2 - BORE_D / 2,
                  "팔 고정 구멍 위": ARM_Y1 - YF - K.FIT_D / 2, "위 손잡이 구멍 둘레": PAD_R - K.FIT_D / 2, "손잡이 구멍 바닥": KNOB_FLOOR})
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    tmax = max(thin.values())
    tname = max(thin, key=thin.get)
    rows.append(K.row("살 두께 2 mm 이상(휨 팔은 일부러 1.2 mm)", wmin >= K.MIN_WALL - 1e-9 and tmax < 1.0,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname}). 잘라 본 면에서 2 mm 보다 얇은 넓이 가장 큰 곳 {tmax:.2f} 제곱밀리미터({tname})"))
    # 16. 서포트
    rep, ok_ov = [], True
    z_back = CR_Y1 - YA_BACK
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        bad = (nz < -0.72) & (zc > 0.05)
        xy = tm.triangles_center[:, :2]
        if p["file"] == "053-bracket.stl":
            dy = -(ROOT_Y0 + ARM_Y1) / 2
            ceil = np.zeros(len(bad), bool)
            for nm in PED_HOLES + (HOLE_FIX,):
                cx, cy = K.hole(nm)
                ceil |= np.hypot(xy[:, 0] - cx, xy[:, 1] - (cy + dy)) < K.FIT_D / 2 + 0.05
            n_ceil = float(ar[bad & ceil].sum())
            rest = float(ar[bad & ~ceil].sum())
            ok_ov &= rest < 60.0
            rep.append(f"받침 {rest:.0f}(막힌 구멍 천장 {n_ceil:.0f}, 지름 {K.FIT_D:g} 다리)")
        elif p["file"] == "053-lever.stl":
            ceil = np.hypot(xy[:, 0] - (PVX - ARM_L), xy[:, 1] - PVY) < K.FIT_D / 2 + 0.05
            rest = float(ar[bad & ~ceil].sum())
            ok_ov &= rest < 60.0
            rep.append(f"레버 {rest:.0f}")
        elif p["file"] == "053-clutch.stl":
            brg = bad & (np.abs(zc - (X_T - X_B)) < 0.05)
            r_ = np.hypot(xy[:, 0], xy[:, 1])
            span = max(2 * r * math.sin(math.radians((90 - 2 * HJ_C) / 2)) for r in (R_CL,))
            rest = float(ar[bad & ~brg].sum())
            ok_ov &= rest < 60.0 and span <= 11.0 and float(r_[brg].max() if brg.any() else 0) <= R_CL + 0.05
            rep.append(f"클러치 턱 사이 다리 {float(ar[brg].sum()):.0f}(가장 긴 다리 {span:.1f} mm), 그 밖 {rest:.0f}")
        elif p["file"] == "053-rotor.stl":
            on_back = bad & (np.abs(zc - z_back) < 0.05)
            rest = float(ar[bad & ~on_back].sum())
            ok_ov &= rest < 60.0 and "서포트를 켜서" in p["pose"]
            rep.append(f"도는 몸: 기어 뒷면 {float(ar[on_back].sum()):.0f} 제곱밀리미터(서포트), 그 밖 {rest:.0f}")
        else:
            area = float(ar[bad].sum())
            ok_ov &= area < 60.0
            rep.append(f"{PNAME[p['file']]} {area:.0f}")
    rows.append(K.row("서포트: 도는 몸의 기어 뒷면만", ok_ov, "뽑는 자세에서 아래를 보는 가파른 면 넓이(제곱밀리미터): " + ", ".join(rep)))
    # 17. 구멍
    rows.append(K.row("구멍 크기·굴대 여유", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and abs((BORE_D - SHAFT_D) / 2 - 0.2) < 1e-9 and POCKET_R - K.RING_OD / 2 >= 0.4,
                      f"옆 베벨·클러치·레버 꼬치 구멍 지름 {K.TURN_D}(도는 구멍), 받침·손잡이 구멍 지름 {K.FIT_D}(꼭 끼움, 꼬치 {K.SKEWER_D}). "
                      f"굴대 지름 {SHAFT_D:g} 과 팔 홈 {BORE_D:g}(한쪽 0.2), 고리 자리 지름 {2 * POCKET_R:g}(고리 {K.RING_OD:g})"))
    # 18. STL
    import io
    import trimesh
    wt = {}
    for p in PARTS:
        data = trimesh.exchange.stl.export_stl(K.to_mesh(p["make"]()))
        wt[PNAME[p["file"]]] = bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)
    rows.append(K.row("STL 로 저장했다 다시 읽어도 물샐틈없음", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니요'}" for k, v in wt.items())))
    # 19. 무대 안
    low = min(ROOT_Y0, Y0 - TIP_R, lk_low)
    rows.append(K.row("무대 안", low > K.BASE_TOP + 10 and -U_PED1 > K.BOARD_X[0] + 20 and CR_Y1 + KNOB_LEN < K.BOARD_Y[1],
                      f"가장 낮은 부품(휨 팔 뿌리)이 바닥판 윗면보다 {low - K.BASE_TOP:.0f} mm 위. 기둥 바깥 면이 뒤판 양 끝까지 {K.BOARD_X[1] - U_PED1:.0f} mm, 위 손잡이 꼬치 끝이 뒤판 위 끝보다 {K.BOARD_Y[1] - (CR_Y1 - PAD_H + KNOB_FLOOR + KNOB_LEN):.0f} mm 아래"))
    return rows


# ═════════════════ 그림 ═════════════════
TH_FIG = -60.0                   # 그림 자세: 손잡이가 오른쪽 앞
COL = dict(bracket=("#e2e8f0", "#475569"), bevel=("#fdba74", "#c2410c"), rotor=("#bbf7d0", "#15803d"),
           clutch=("#bfdbfe", "#1d4ed8"), lever=("#f5d0fe", "#a21caf"))
SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#99f6e4", "#0f766e")


def _front(m):
    return K.D.man_plan(m)


def _beta_fig(k, th=TH_FIG):
    return (th, 25.0, -th)[k]


@lru_cache(None)
def _scene(k=1, th=TH_FIG):
    S = statics()
    ph = PHIS[k]
    mv = movers(th, c_mid(ph), _beta_fig(k, th), ph)
    return S, mv


def _part(f, g, key, op=1.0, sw=1.1):
    fill, line = COL[key]
    f.path(g, fill, "none", 0, op)
    f.path(g, "url(#hp)", "none", 0, 0.35 * op)
    f.path(g, "none", line, sw, 1.0)


def _draw_front(f, S, mv, win=None, op=1.0):
    clip = (lambda g: g.intersection(win)) if win is not None else (lambda g: g)
    _part(f, clip(_front(S["bracket"])), "bracket", op)
    for k in ("skG7", "skO7", "skFix", "skPiv"):
        f.path(clip(_front(S[k])), *SKC, 0.6, 0.5 * op)
    f.path(clip(_front(S["skAx"])), *SKC, 0.8, 0.8 * op)
    for k in ("bevelL", "bevelR"):
        _part(f, clip(_front(mv[k])), "bevel", op)
    for k in ("ringA", "ringB"):
        f.path(clip(_front(S[k])), *RINGC, 0.8, op)
    _part(f, clip(_front(mv["rotor"])), "rotor", op)
    _part(f, clip(_front(mv["clutch"])), "clutch", op)
    f.path(clip(_front(S["pin"])), *SKC, 0.8, 0.6 * op)
    _part(f, clip(_front(mv["lever"])), "lever", 0.9 * op)
    f.path(clip(_front(S["ringP"])), *RINGC, 0.8, op)
    f.path(clip(_front(mv["lknob"])), *SKC, 0.9, op)
    f.path(clip(_front(mv["knob"])), *SKC, 0.9, op)


def draw_assembly():
    S, mv = _scene(1)
    f = K.Fig(1000, 920)
    f.text(20, 28, f"{NO:03d} 양방향 이중 클러치 — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "빗금 = 출력 부품, 갈색 = 꼬치, 청록 = 멈춤 고리. 위는 앞에서 본 모습(레버 가운데), 아래는 레버 세 자리에서 가운데 부분을 크게 본 모습이에요.", "s", "start", px=True)
    lx = 20
    for key, nm in (("bracket", "받침"), ("bevel", "옆 베벨(2개)"), ("rotor", "도는 몸(위 베벨 + 손잡이)"), ("clutch", "클러치(바늘 달림)"), ("lever", "레버")):
        fill, line = COL[key]
        f.raw(f'<rect x="{lx}" y="62" width="14" height="11" fill="{fill}" stroke="{line}" stroke-width="1"/>')
        f.text(lx + 19, 71, nm, "s", "start", px=True)
        lx += 40 + 11 * len(nm)
    # ── 앞에서 ──
    f.at(500, 512, 2.4)
    f.board(cols=("D", "R"), rows=(1, 15))
    _draw_front(f, S, mv)
    for nm in PED_HOLES:
        hx, hy = K.hole(nm)
        f.text(hx, BAR_Y0 - 5, nm, "hn")
    f.text(XF + 12, YF - 1, HOLE_FIX, "hn")
    f.text(PVX + 10, PVY - 9, HOLE_PIV, "hn")
    f.arc_arrow(0.0, CR_Y1 + 2, 16.0, 200, 250)
    L, R = -93, 84
    f.label(-12, CR_Y1 - 2, L, 150, "손잡이: 위에서 보아 반시계로 돌려요", "end", "s")
    f.label(-5, ARM_YC, L, 136, "받침 위 팔(굴대 홈)", "end", "s")
    f.label(-16, Y0 + 19, L, 122, "위 베벨(도는 몸)", "end", "s")
    f.label(-24, Y0 - 4, L, 96, "왼쪽 베벨", "end", "s")
    f.label(-40, BAR_Y0 + 2, L, 82, "받침 기둥", "end", "s")
    f.label(PVX - ARM_L, PVY + 2, L, 56, "레버 손잡이 꼬치", "end", "s")
    f.label(-12, PVY - 18, L, 30, "레버 아래 부채꼴(걸림 홈 셋)", "end", "s")
    f.label(1, Y0 + FIN_R - 2, R, 112, "바늘(클러치와 한 몸)", "start", "s")
    f.label(5, Y0 + 7, R, 96, "클러치: 가로 꼬치 위를 미끄러져요", "start", "s")
    f.label(24, Y0 - 6, R, 80, "오른쪽 베벨", "start", "s")
    f.label(PX0 + 1, P0[1] - 3, R, 62, "레버 핀(클러치 홈 속)", "start", "s")
    f.label(10, NUB_Y - 0.5, R, 36, "휨 팔(받침과 한 몸) 끝 혹", "start", "s")
    # ── 세 자리 ──
    win = box(-46, 18, 34, 100)
    names = ("손잡이 아래: 정회전", "손잡이 가운데: 정지", "손잡이 위: 역회전")
    notes = ("왼쪽 베벨 턱에 물려 바늘 끝이 위에서 앞으로 돌아요", "양쪽 턱과 떨어져 바늘이 서 있어요", "오른쪽 베벨 턱에 물려 바늘 끝이 위에서 뒤로 돌아요")
    for k in range(3):
        Sk, mvk = _scene(k)
        cx = 170 + 330 * k
        f.at(cx + 6 * 3.2, 890, 3.2)
        f.text(cx, 546, names[k], "t", px=True)
        f.text(cx, 562, notes[k], "s", px=True)
        f.path(win, "#ffffff", "#cbd5e1", 0.8)
        _draw_front(f, Sk, mvk, win)
        if k != 1:
            kx = PVX - ARM_L
            ky = _rot_p((kx, PVY), PHIS[k])[1]
            f.line(kx - 7, PVY, kx - 7, ky, "arr", False, True)
    lines = [f"꼬치: {SK_PED} mm 3개는 {', '.join(PED_HOLES + (HOLE_FIX,))}, {SK_PIV} mm 는 {HOLE_PIV}(레버 받침점), {SK_AX} mm 는 가로(두 기둥 사이), {PIN_LEN} mm 는 팔 가로 구멍, "
             f"{KNOB_LEN} mm·{HKNOB_LEN} mm 는 손잡이 둘. 멈춤 고리 2 mm 3개.",
             "손잡이는 늘 같은 쪽으로 돌려요. 두 옆 베벨은 서로 반대로 도는데, 클러치가 어느 쪽에 물리느냐에 따라 바늘이 앞으로 돌고, 서고, 거꾸로 돌아요.",
             f"세 기어의 이가 {ZT}개씩 같아서 물렸을 때 바늘은 손잡이와 같은 빠르기로 돌아요. 세 원뿔의 꼭짓점은 {HOLE_C} 앞 {ZA:g} mm 한 점이에요."]
    for i, ln in enumerate(lines):
        f.text(20, 862 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 양방향 이중 클러치 조립")


def draw_parts():
    f = K.Fig(1000, 740)
    f.text(20, 28, f"{NO:03d} 양방향 이중 클러치 — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    side = lambda m: K.D.man_project(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]))
    # ── 옆 베벨 ──
    sgp = side_gear_print()
    f.at(130, 205, 3.0)
    title(130, 66, "옆 베벨: 위에서 본 모습 (2개)")
    f.printed(K.D.man_plan(sgp))
    f.path(circ(RP, 128), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.text(0, -TIP_R - 7, f"베벨 이 {ZT}개, 턱 4개", "s")
    f.at(360, 205, 3.0)
    title(360, 66, "옆모습 (평평한 뒷면이 바닥)")
    f.printed(side(sgp))
    hb = sgp.bounding_box()[5]
    f.dimension(TIP_R + 4, 0, TIP_R + 4, hb, f"{hb:.1f}", off=(20, 4))
    f.dimension(-DOG_R1, hb + 3, DOG_R1, hb + 3, f"턱 Ø{2 * DOG_R1:g}, 높이 {HD:g}", off=(0, -8))
    # ── 클러치 ──
    cp = clutch_print()
    f.at(580, 205, 3.0)
    title(600, 66, "클러치: 옆모습 (뽑는 자세)")
    f.printed(side(cp))
    f.dimension(-R_CL - 4, 0, -R_CL - 4, 2 * X_T, f"{2 * X_T:g}", off=(-16, 4))
    f.label(FIN_R - 1, X_T + 3, FIN_R + 8, X_T + 14, "바늘", "start", "s")
    f.label(R_CL - 0.5, X_T + GL + 2, R_CL + 8, X_T - 4, "홈(레버 핀 자리)", "start", "s")
    f.at(830, 190, 3.0)
    title(830, 66, "위에서 본 모습")
    f.printed(K.D.man_plan(cp))
    f.text(0, -R_CL - 6, f"턱 4개, 몸 Ø{2 * R_CL:g}", "s")
    # ── 도는 몸 ──
    f.at(130, 560, 2.5)
    title(150, 330, "도는 몸: 옆모습 (손잡이 윗면이 바닥)")
    rp = rotor_print()
    f.printed(side(rp))
    htot = rp.bounding_box()[5]
    f.dimension(-TIP_R - 4, 0, -TIP_R - 4, htot, f"{htot:.1f}", off=(-18, 4))
    f.dimension(0, -4, KNOB_R, -4, f"{KNOB_R:g}", off=(0, 14))
    f.text(0, htot + 4, "기어 뒷면 아래만 서포트", "s")
    # ── 레버 ──
    f.at(470, 520, 2.6)
    title(450, 330, "레버: 앞에서 본 모습 (뒤 넓은 면이 바닥)")
    lv = affinity.translate(K.D.man_plan(lever_print()), -PVX, -PVY)
    f.printed(lv)
    f.dimension(-ARM_L, -LV_HUB_R - 8, 0, -LV_HUB_R - 8, f"{ARM_L:g}", off=(0, 14))
    f.dimension(6, 0, 6, D_PIN, f"{D_PIN:.1f}", off=(18, 4))
    f.label(P0[0] - PVX - 2, D_PIN + 2, -12, D_PIN + 10, f"둥근 핀 Ø{2 * R_PIN:g}", "end", "s")
    f.label(-ARM_L, 3, -ARM_L, 16, f"손잡이 구멍 Ø{K.FIT_D:g}", "middle", "s")
    f.label(0, -R_DET + 1, 12, -R_DET - 6, "걸림 홈 셋", "start", "s")
    f.text(0, -R_DET - 13, f"높이 {LV_Z1 - LV_Z0:.1f}(가로 팔·부채꼴 {LV_ZA - LV_Z0:g})", "s")
    # ── 받침 ──
    f.at(700, 600, 2.2)
    title(700, 330, "받침 앞모습 (뒤판에 닿는 면이 바닥)")
    br = affinity.translate(_front(bracket_asm()), 0, -ROOT_Y0)
    f.printed(br)
    for nm in PED_HOLES + (HOLE_FIX, HOLE_PIV):
        hx, hy = K.hole(nm)
        f.path(K.fit_hole(hx, hy - ROOT_Y0), "none", "#9a3412", 1.0, dash="2 2")
        f.text(hx + (8 if nm == HOLE_PIV else 0), hy - ROOT_Y0 - 6.5, nm, "hn")
    f.dimension(-U_PED1, -4, U_PED1, -4, f"{2 * U_PED1:g}", off=(0, 14))
    f.dimension(U_PED1 + 4, 0, U_PED1 + 4, ARM_Y1 - ROOT_Y0, f"{ARM_Y1 - ROOT_Y0:.1f}", off=(18, 4))
    f.label(-1, NUB_Y - ROOT_Y0, -30, 2, f"휨 팔 두께 {T_F:g}", "end", "s")
    f.at(880, 600, 2.2)
    title(920, 350, "왼쪽 옆모습")
    bs = K.D.man_project(tf(bracket_asm(), [[0, 0, 1, 0], [0, 1, 0, -ROOT_Y0], [-1, 0, 0, 0]]))
    f.printed(bs)
    f.dimension(0, -4, PED_Z1, -4, f"기둥 {PED_Z1:g}", off=(0, 14))
    f.label(ZA, Y0 - ROOT_Y0, 30, Y0 - ROOT_Y0 - 22, "가로 꼬치 구멍", "middle", "s")
    rows_ = [f"꼬치 자르기: {SK_PED} mm 3개, {SK_PIV} mm 1개, {SK_AX} mm 1개, {PIN_LEN} mm 1개, {KNOB_LEN} mm 1개, {HKNOB_LEN} mm 1개",
             "멈춤 고리 2 mm 3개(베벨 고리 자리 둘, 레버 앞 하나). 더 살 것: 없음.",
             "뽑을 부품: 옆 베벨 2개, 클러치·도는 몸·레버·받침 각 1개. 도는 몸만 서포트를 켜요."]
    for i, ln in enumerate(rows_):
        f.text(30, 668 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} 양방향 이중 클러치 부품")


def draw_steps():
    S, mv = _scene(1)
    fr = {k: _front(v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")}
    base = box(-80, 5.5, 60, K.BASE_TOP)
    fix = list(PED_HOLES + (HOLE_FIX, HOLE_PIV))
    o1 = [base, fr["bracket"]]
    o2 = o1 + [fr["rotor"], fr["pin"], fr["knob"]]
    o3 = o2 + [fr["bevelL"], fr["ringA"]]
    o4 = o3 + [fr["clutch"]]
    o5 = o4 + [fr["bevelR"], fr["ringB"], fr["skAx"]]
    o6 = o5 + [fr["lever"], fr["ringP"], fr["lknob"]]
    steps = [
        dict(cap=f"받침을 대고 {SK_PED} mm 꼬치 세 개를 뒤에서 {', '.join(PED_HOLES + (HOLE_FIX,))} 로, {SK_PIV} mm 꼬치를 {HOLE_PIV} 로 밀어 넣어요.",
             new=[fr["bracket"]], old=[base], sk=fix),
        dict(cap=f"도는 몸을 앞에서 밀어 굴대를 위 팔 홈에 넣고 {PIN_LEN} mm 꼬치로 막아요. 손잡이 꼬치를 꽂아요.",
             new=[fr["rotor"], fr["pin"], fr["knob"]], old=o1, sk_old=fix),
        dict(cap="왼쪽 베벨을 아래에서 올려 물리고 가로 꼬치를 왼쪽 기둥부터 밀어 넣어요. 꼬치 끝에 고리를 끼워요.",
             new=[fr["bevelL"], fr["ringA"]], old=o2, sk_old=fix, arrows=[(-21, 40, -21, 52), (-U_PED1 - 12, Y0, -U_PED1 - 2, Y0)]),
        dict(cap="클러치를 앞에서 넣고 꼬치를 그 속으로 밀어요. 클러치를 왼쪽 끝까지 밀어 고리를 베벨 속에 넣어요.",
             new=[fr["clutch"]], old=o3, sk_old=fix),
        dict(cap="두 번째 고리를 끼우고 오른쪽 베벨을 아래에서 올려 물려요. 꼬치를 오른쪽 기둥까지 밀고, 클러치로 고리를 밀어 넣은 뒤 가운데로 돌려놓아요.",
             new=[fr["bevelR"], fr["ringB"], fr["skAx"]], old=o4, sk_old=fix, arrows=[(21, 40, 21, 52)]),
        dict(cap=f"레버를 앞에서 {HOLE_PIV} 꼬치에 끼워 핀을 클러치 홈에 넣어요. 고리와 레버 손잡이 꼬치를 끼워요.",
             new=[fr["lever"], fr["ringP"], fr["lknob"]], old=o5, sk_old=fix),
        dict(cap="손잡이를 돌리며 레버를 내리고(정회전), 가운데(정지), 올려(역회전) 봐요.",
             old=o6, sk_old=fix, spin=[(0.0, CR_Y1 + 2, 15.0, 200, 250)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 양방향 이중 클러치 — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=4, pw=230,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    S, mv = _scene(1)
    return dict(
        turn=0,
        view=dict(az=-30, el=20, zoom=1.5),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_PED} mm 3개, {SK_PIV} mm 1개, {SK_AX} mm 1개, {PIN_LEN} mm 1개, {KNOB_LEN} mm 1개, {HKNOB_LEN} mm 1개.", add=[]),
            dict(text=f"받침의 넓은 판을 뒤판 앞면에 대고 기둥 구멍을 {PED_HOLES[0]}·{PED_HOLES[1]}, 위 팔 구멍을 {HOLE_FIX}, 아래 판 구멍을 {HOLE_PIV} 에 맞춰요. "
                      f"{SK_PED} mm 꼬치 세 개를 뒤에서 밀어 받침 속까지 넣고, {SK_PIV} mm 꼬치를 {HOLE_PIV} 로 밀어 넣어요.",
                 add=[dict(kind="print", file="053-bracket.stl", solid=S["bracket"])]
                 + [dict(kind="skewer", len=SK_PED, at=nm, solid=S["sk" + nm]) for nm in PED_HOLES]
                 + [dict(kind="skewer", len=SK_FIX, at=HOLE_FIX, solid=S["skFix"]),
                    dict(kind="skewer", len=SK_PIV, at=HOLE_PIV, solid=S["skPiv"])]),
            dict(text=f"도는 몸을 기어는 위 팔 아래, 손잡이는 위 팔 위로 오게 들고 앞에서 밀어 굴대를 위 팔의 홈 끝까지 넣어요. {PIN_LEN} mm 꼬치를 위 팔 옆 가로 구멍에 밀어 홈 앞을 막고, "
                      f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 위에서 꽂아요.",
                 add=[dict(kind="print", file="053-rotor.stl", solid=mv["rotor"]),
                      dict(kind="skewer", len=PIN_LEN, solid=S["pin"]),
                      dict(kind="skewer", len=KNOB_LEN, solid=mv["knob"])]),
            # 가로 꼬치는 4~6 단계에서 조금씩 밀어 넣어요. 그림 도구는 앞 단계 조각을 옮기지 못하므로 4 단계에는 그때까지 들어간 토막만 꼬치로 그리고,
            # 5·6 단계에서 더 들어간 토막은 그 단계에 끼우는 출력 부품(클러치 속, 오른쪽 베벨·기둥 속)에 붙여 그려요(거의 다 부품 속에 숨어요).
            dict(text=f"옆 베벨 하나를 턱이 가운데를 보게 아래에서 올려 위 베벨과 이가 맞물리게 해요. {SK_AX} mm 꼬치를 왼쪽 기둥 바깥에서 기둥과 베벨로 밀어 끝이 베벨 턱보다 조금 나오게 하고, 그 끝에 고리를 끼워요.",
                 add=[dict(kind="print", file="053-bevel-side.stl", solid=mv["bevelL"]),
                      dict(kind="skewer", len=SK_AX, solid=skewer_axis(-U_PED1, X_TIP4)),
                      dict(kind="ring", t=2, solid=ring_x(X_TIP4 - RING_T + 0.01))]),
            dict(text="클러치를 홈의 곧은 벽이 왼쪽, 바늘이 오른쪽에 오게 들고 앞에서 두 베벨 사이 가운데에 넣어요(그림 자리). 꼬치를 클러치 속으로 밀어 끝이 클러치 오른쪽 끝과 같아지게 해요. "
                      "그다음 클러치를 왼쪽 베벨 턱에 물려 끝까지 꾹 밀어 고리를 베벨 속에 넣고, 클러치는 왼쪽에 둬요.",
                 add=[dict(kind="print", file="053-clutch.stl", solid=mv["clutch"] + skewer_axis(X_TIP4 - 0.01, X_TIP5 - 0.05))]),
            dict(text="꼬치 끝에 두 번째 고리를 끼우고, 다른 옆 베벨을 아래에서 올려 물려요. 꼬치를 오른쪽 기둥까지 밀어 양 끝을 기둥 바깥 면에 맞춰요. "
                      "클러치를 오른쪽으로 밀어 고리를 베벨 속에 넣은 뒤, 가운데로 돌려놓아요(그림 자리).",
                 add=[dict(kind="ring", t=2, solid=S["ringB"]),
                      dict(kind="print", file="053-bevel-side.stl", solid=mv["bevelR"] + skewer_axis(X_TIP5 - 0.06, U_PED1))]),
            dict(text=f"레버를 둥근 핀이 위, 가로 팔이 왼쪽에 오게 들고 앞에서 {HOLE_PIV} 꼬치에 끼워 밀어요. 핀은 클러치 홈으로, 휨 팔 혹은 가운데 홈으로 들어가요. "
                      f"앞에 고리를 끼우고 {HKNOB_LEN} mm 꼬치를 가로 팔 끝 구멍에 꽂아요.",
                 add=[dict(kind="print", file="053-lever.stl", solid=mv["lever"]),
                      dict(kind="ring", t=2, solid=S["ringP"]),
                      dict(kind="skewer", len=HKNOB_LEN, solid=mv["lknob"])]),
            dict(text="위 손잡이를 위에서 보아 반시계로 돌려요. 레버 손잡이를 내리면(딸깍) 바늘 끝이 위에서 앞으로 넘어오며 돌고(정회전), 가운데면 서고, 올리면 거꾸로(역회전) 돌아요. 턱이 맞지 않아 레버가 안 움직이면 손잡이를 조금 돌리면서 밀어요.", add=[]),
        ],
    )
