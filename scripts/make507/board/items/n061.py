# 061 차동 두 단 속도 (구멍판·출력만으로) — 위 드럼의 고무줄을 아래 풀리 셋 가운데 하나로 옮겨 걸면 출력이 멈추거나, 드럼과 같은 빠르기로, 또는 두 배로 돌아요.
# 따라 만든 3D 모델: src/mm507/models/m061.ts (kit/k061.ts), 설계표: docs/mm507-sheets/061.md
#
# 모델: 위 긴 드럼(반지름 0.38)에서 평벨트가 아래 축의 같은 크기 풀리 셋 가운데 하나에 걸려요.
#   L(헐거운 풀리): 축에 헐겁게 끼워 혼자 돌아요 → 출력 정지.
#   M(고정 풀리): 출력 축·베벨 A 와 한 몸 → 출력이 드럼과 같은 빠르기(1 : 1).
#   R(운반 풀리): 축 둘레를 헐겁게 돌며 유성 베벨 P 를 싣고 다녀요. P 는 A 와 셋째 베벨 C 에 함께 물려요.
#   C 는 마찰 밴드가 붙들어 멈춰 있어서, R 이 한 바퀴 돌면 A(출력)는 두 바퀴 돌아요(αA + αC = 2φ, αC = 0) → 1 : 2.
# 여기서는 꼬치가 돌지 않으니 가로 축 둘을 뒤판에 수직인 꼬치 둘(K12 드럼, K4 아래 축)로 바꾸고, 풀리 셋을 앞뒤로 쌓았어요.
#   출력 몸통 = M 풀리 + 굵은 통 + 베벨 A + 가운데 코(한 몸). 운반 풀리 R 은 그 통 둘레를 돌고, 앞으로 뻗은 팔에 붙은
#   유성 굴대(Ø6, 한 몸)에 유성 P 가 끼워져요. 셋째 베벨 C 는 맨 앞에 있고, 팔이 G3 꼬치에 걸려 돌지 못해요(모델의 마찰 밴드 대신).
#   출력 몸통 뒤 날에 바늘을 달아, 운반 풀리 바깥으로 보이게 했어요(출력 빠르기를 눈으로 셈).
# 베벨 셋은 같은 것(12이, 모듈 1.8, 축이 직각, 원뿔 꼭짓점이 한 점 O).
#
# 층(뒤판 앞면 = 0, 앞으로 +, mm):
#   K4:  고리 0~2 · 헐거운 풀리 2.2~10.1 · 출력 몸통(M 풀리 10.3~19.2 + 바늘, 통, 베벨 A, 코) · 운반 풀리 19.5~27.4(통 둘레) + 팔
#        유성 P(꼭짓점 O = 37.6) · 셋째 베벨 C(팔 판 50.3~52.6) · 고리 52.8~54.8
#   K12: 드럼(홈 셋 1.5~25.3, 앞 판 25.3~33.3 + 손잡이 팔) · 고리 33.8~35.8 · 손잡이 꼬치 25.3~55.3
#   G3:  C 팔을 붙잡는 꼬치(65 mm)
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 61
NAME = "차동 두 단 속도"
MODEL = "m061"

DEG = math.pi / 180
BOARD_T = K.BOARD_T

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_YU = 2.5 * K.UNIT                  # 위 축 높이 125
MODEL_YL = 0.95 * K.UNIT                 # 아래 축 높이 47.5
MODEL_RP = 0.38 * K.UNIT                 # 풀리 반지름 19
MODEL_NT = 16                            # 모델 베벨 잇수
MODEL_MOD = 0.025 * K.UNIT               # 모델 베벨 모듈 1.25

# ═════════════════ 자리 ═════════════════
H_U, H_L, H_C = "K12", "K4", "G3"        # 드럼 축 · 아래 축 · C 붙잡는 꼬치
UX, UY = K.hole(H_U)                     # (0, 130)
LX, LY = K.hole(H_L)                     # (0, 50)
CX, CY = K.hole(H_C)                     # (−40, 40)
C_UL = UY - LY                           # 80
D_LC = math.hypot(CX - LX, CY - LY)      # 41.2
C_ANG = math.degrees(math.atan2(CY - LY, CX - LX))  # C 팔 방향(194°)

# ═════════════════ 베벨 기어(025·049·053 에서 베껴 옴: 트레드골드 근사) ═════════════════
ZT = 12                                  # 잇수(세 기어 같음)
MOD = 1.8                                # 모듈(바깥 큰 끝에서)
RP = ZT * MOD / 2                        # 피치 반지름 10.8
DELTA = 45.0 * DEG                       # 피치 원뿔 반각(두 축이 직각)
AO = RP / math.sin(DELTA)                # 원뿔 거리 15.27
FACE = 4.5                               # 이 폭(원뿔 모선 방향)
S_TOE = (AO - FACE) / AO                 # 꼭짓점 쪽 끝 줄임 비 0.705
ALPHA = 20.0 * DEG
ADD = 0.85 * MOD                         # 이끝 높이
DED = 1.25 * MOD                         # 이뿌리 깊이
BL = 0.30                                # 바깥 끝 피치원에서 이 두께를 줄인 양
RV = RP / math.cos(DELTA)
WQ = RP / math.tan(DELTA) + RP * math.tan(DELTA)     # 뒷원뿔 꼭짓점(축 위) 21.6
RB_V = RV * math.cos(ALPHA)
RA_V = RV + ADD
RF_V = RV - DED
STEP_V = 2 * math.pi * math.cos(DELTA) / ZT
W_TIP = WQ - RA_V * math.sin(DELTA)      # 바깥 끝 이끝의 축 거리 9.72
W_ROOT = WQ - RF_V * math.sin(DELTA)     # 바깥 끝 이뿌리의 축 거리 12.4
TIP_R = RA_V * math.cos(DELTA)           # 바깥 이끝 반지름 11.88
RFH = RF_V * math.cos(DELTA)             # 바깥 이뿌리 반지름 9.21
TIP_MIN = 0.8

# ═════════════════ 풀리·고무줄 ═════════════════
R_FL = 23.0                              # 풀리 날 반지름
R_GF = 20.5                              # 홈 바닥 반지름
DEPTH = R_FL - R_GF                      # 홈 깊이 2.5
GW = 2.6                                 # 홈 바닥 폭
TB = 2.0                                 # 뒤 날(곧은 벽) 두께
TB_M = 3.0                               # 가운데 풀리 뒤 날(바늘과 고무줄 사이를 띄움)
TF = 0.8                                 # 앞 날(비탈 끝) 두께
BAND_D = 2.0                             # 둥근 고무줄 굵기
RHO = R_GF + BAND_D / 2                  # 고무줄 가운데 길 반지름 21.5(모델 풀리 19, 헛돌지 않게 조금 키움)
BAND_NAT = 250.0                         # 사는 고무줄 한 바퀴 둘레(mm)
BAND_NAT_LO, BAND_NAT_HI = 235.0, 265.0
EA_BAND = 5.0                            # 둥근 고무줄 Ø2 를 두 배로 늘이는 힘(N), 늘어난 만큼 비례
MU_BAND = 0.5                            # 고무줄 ↔ 출력 부품 마찰계수(낮게)
MU_PLA = 0.3                             # 출력 부품끼리·꼬치와 마찰계수
DENS = 1.24e-3 * 9.81e-3                 # 1 mm³ 무게(N)
PLAY = (K.TURN_D - K.SKEWER_D) / 2       # 도는 구멍 한쪽 여유 0.2


def pulley_w(tb):
    return tb + GW + DEPTH + TF


RING_T = 2.0
Z_RING_L0 = (0.0, RING_T)                                # 아래 축 뒤 고리
Z_L = (Z_RING_L0[1] + 0.2, Z_RING_L0[1] + 0.2 + pulley_w(TB))   # 헐거운 풀리 2.2~9.7
Z_M = (Z_L[1] + 0.2, Z_L[1] + 0.2 + pulley_w(TB_M))      # 가운데 풀리 9.9~18.3
Z_R = (Z_M[1] + 0.3, Z_M[1] + 0.3 + pulley_w(TB))        # 운반 풀리 18.6~26.1
GC = {"L": Z_L[0] + TB + GW / 2, "M": Z_M[0] + TB_M + GW / 2, "R": Z_R[0] + TB + GW / 2}   # 홈 가운데 5.1·13.7·21.5

# ═════════════════ 차동(아래 축) ═════════════════
Z_HT = Z_R[1] + 0.5                      # 베벨 A 바깥 이끝 26.6(운반 풀리 앞면에서 0.5)
ZO = Z_HT + W_TIP                        # 세 원뿔 꼭짓점 O 의 앞뒤 자리 36.3
Z_BC = ZO - WQ                           # 베벨 A 뒷원뿔이 축과 만나는 곳(뒷원뿔: z = Z_BC + 반지름)
TUBE_R = 11.9                            # 출력 몸통 통 반지름(운반 풀리가 그 위를 돎)
TUBE_IN = 8.0                            # 통 안쪽(속 빈 곳) 반지름
TUBE_BACK = 1.0                          # 통 끝을 베벨 뒷원뿔에서 앞뒤로 뗀 거리
HUB_OUT = 5.0                            # 출력 몸통 가운데 허브 반지름
R_BORE_R = TUBE_R + PLAY                 # 운반 풀리 구멍 반지름 12.1(한쪽 0.2)
NOSE_R = 5.2                             # 출력 몸통 코(꼭짓점 쪽으로 뻗음) 반지름
NOSE_SEG = 96                            # 코 원기둥 각 수. 꼭짓점이 베벨 이 몸의 부채꼴 모서리(15°+30°k)와 겹치면
                                         # STL 에 T 이음이 생겨서 반 칸 돌려 둠(nose_cyl)
NOSE_END = ZO + 1.5                      # 코 끝
BOSS_GAP = 0.3                           # 코 끝 ↔ C 돋을
C_BOSS0 = NOSE_END + BOSS_GAP
C_DISC = (ZO + W_ROOT + 0.3, ZO + W_ROOT + 2.6)    # C 팔 판 49~51.3(유성이 지나는 곳·C 이뿌리보다 앞)
C_DISC_R = 9.0
C_ARM_W, C_PAD_R = 9.0, 6.0
SLOT_PLAY = 1.0                          # C 팔 끝 구멍을 반지름 쪽으로 늘인 길이(한쪽)
ARM_IN, ARM_OUT, ARM_HW = 14.5, 18.5, 4.0          # 운반 풀리 팔: 반지름 범위·반폭
ARM_Z1 = ZO + 4.5                        # 팔 앞끝
ARB_D = 6.0                              # 유성 굴대 지름(한 몸)
ARB_BORE = ARB_D + 2 * 0.2               # 6.4
ARB_END = 8.5                            # 굴대 안쪽 끝(축에서)
P_BACK = ARM_IN - 0.2                    # 유성 뒷면(축에서) 14.3
P_HUB_R, P_HUB_W0 = 5.5, 8.0             # 유성 허브 반지름·시작
NEEDLE_R, NEEDLE_T, NEEDLE_W = R_FL + 7.5, 2.0, 5.0     # 출력 바늘: 끝 반지름·두께·뿌리 폭
Z_RING_L1 = (C_DISC[1] + 0.2, C_DISC[1] + 0.2 + RING_T)    # 아래 축 앞 고리
SK_BACK = 2.0
SK_L_LEN = 65                            # 아래 축 꼬치
SK_C_LEN = 65                            # C 붙잡는 꼬치
SK_L_Z = (-BOARD_T - SK_BACK, SK_L_LEN - BOARD_T - SK_BACK)     # (−8, 57)
SK_C_Z = (-BOARD_T - SK_BACK, SK_C_LEN - BOARD_T - SK_BACK)     # (−8, 57)

# ═════════════════ 드럼(위 축) ═════════════════
Z_DRUM0 = GC["L"] - GW / 2 - DEPTH - 0.2             # 홈 몸통 시작 1.1
Z_DB = (0.4, Z_DRUM0 + 0.01)                         # 뒤 돋을(반지름 6)
Z_DF = (GC["R"] + GW / 2 + 1.2, GC["R"] + GW / 2 + 9.2)   # 앞 판 + 손잡이 팔 24~32
HUB_P, WIN_P, N_SP, SPOKE_W = 6.0, R_GF - 2.5, 5, 3.0
ARM_L, ARM_W, PAD_R = 18.0, 10.0, 5.5    # 손잡이 구멍은 축에서 18 mm
HANDLE_LEN = 30
HANDLE_Z = (Z_DF[0], Z_DF[0] + HANDLE_LEN)          # 24~54
Z_RING_U = (Z_DF[1] + 0.5, Z_DF[1] + 0.5 + RING_T)  # 32.5~34.5
SK_U_LEN = 45
SK_U_Z = (-BOARD_T - SK_BACK, SK_U_LEN - BOARD_T - SK_BACK)     # (−8, 37)
M_WIN = (12.4, R_GF - 2.5)               # 가운데 풀리 창(통 바깥 ~ 홈 바닥 안)
R_WIN = (R_BORE_R + 2.0, R_GF - 2.5)     # 운반 풀리 창
BAND_L = 2 * C_UL + 2 * math.pi * RHO    # 걸린 길이

# 맞물림 위상(check 에서 맞물린 채 다시 잼)
PSI0 = 15.0                              # φ = 0, αA = 0 일 때 유성 자전각(이 반 칸)
GAM0 = 0.0                               # 셋째 베벨 C 의 이 위상(부품 안에 새김)
SGN = 1.0                                # 유성 자전 = PSI0 + SGN·(αA − φ)
TH_VIEW = 20.0                           # 그림에서 드럼 각


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def cyl(r, z0, z1, seg=96):
    return mf.Manifold.cylinder(z1 - z0, r, r, seg).translate((0, 0, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def pol(r, deg):
    return (r * math.cos(deg * DEG), r * math.sin(deg * DEG))


def flip(m, z_front):
    """앞면(z_front)이 바닥(z=0)이 되도록 거꾸로 세워 뽑는 자세"""
    return m.rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, z_front))


def shift0(m, z_back):
    """뒷면(z_back)이 바닥(z=0)이 되도록 내림"""
    return m.translate((0.0, 0.0, -z_back))


# ═════════════════ 베벨 이(053 에서 베껴 옴) ═════════════════
def _inv(a):
    return math.tan(a) - a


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
    """기어 좌표(축 +w, 꼭짓점이 원점): 꼭짓점 쪽 끝 면(원뿔)과 바깥 끝 뒷원뿔 사이의 이 몸"""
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


@lru_cache(None)
def clipped_teeth(w1):
    """이 몸을 축 거리 w1 까지만"""
    return tooth_body() ^ mf.Manifold.cylinder(w1 + 1.0, 30, 30, 64).translate((0, 0, -1.0))


# ═════════════════ 창 ═════════════════
def win_shape(hub, win, n, w, deg0=0.0):
    sp = unary_union([affinity.rotate(box(0, -w / 2, win + 2, w / 2), deg0 + 360.0 * k / n, origin=(0, 0)) for k in range(n)])
    ring = Point(0, 0).buffer(win, 96).difference(Point(0, 0).buffer(hub, 96))
    return ring.difference(sp).buffer(-0.8, join_style=1).buffer(0.8, join_style=1)


WIN_PULLEY = win_shape(HUB_P, WIN_P, N_SP, SPOKE_W, 90.0)
WIN_M = win_shape(M_WIN[0], M_WIN[1], 6, SPOKE_W, 0.0)
WIN_R = win_shape(R_WIN[0], R_WIN[1], 6, SPOKE_W, 30.0).difference(box(-ARM_HW - 1.5, 0.0, ARM_HW + 1.5, 30.0)).buffer(-0.8, join_style=1).buffer(0.8, join_style=1)


def pulley_profile(z0, tb, r_in):
    """풀리 자름면(반지름, 앞뒤): 뒤 날 곧은 벽 · 홈 바닥 · 45° 비탈 · 앞 날. 뒤를 바닥에 놓고 뽑아요"""
    z1 = z0 + tb
    z2 = z1 + GW
    z3 = z2 + DEPTH
    z4 = z3 + TF
    return [(r_in, z0), (R_FL, z0), (R_FL, z1), (R_GF, z1), (R_GF, z2), (R_FL, z3), (R_FL, z4), (r_in, z4)]


# ═════════════════ 부품(조립 좌표, 축이 원점, z 는 뒤판 앞면에서 앞으로) ═════════════════
@lru_cache(None)
def body_loose(win=True):
    """헐거운 풀리 L(win=False: 그림의 자른 모습용, 바퀴살 창을 메움)"""
    m = rev(pulley_profile(Z_L[0], TB, 0.0))
    if win:
        m = m - K.prism(WIN_PULLEY, Z_L[0] - 1.0, Z_L[1] + 1.0)
    return m - K.prism(K.turn_hole(), Z_L[0] - 1.0, Z_L[1] + 1.0)


def needle_plan():
    """출력 바늘(+y 쪽): 홈 바닥 안쪽에서 끝 반지름 NEEDLE_R 까지 좁아지는 판"""
    return Polygon([(-NEEDLE_W / 2, R_GF - 1.0), (NEEDLE_W / 2, R_GF - 1.0), (1.2, NEEDLE_R - 1.2), (-1.2, NEEDLE_R - 1.2)]).union(
        Point(0, NEEDLE_R - 1.2).buffer(1.2, 24))


def tube_profile():
    """통: 가운데 풀리 앞면에서 베벨 A 뒷원뿔 1 mm 앞까지(끝은 뒷원뿔과 나란한 45°), 안쪽은 베벨 몸통 속으로 0.3 mm 파고듦"""
    z0 = Z_M[1] - 0.01
    e = Z_BC - TUBE_BACK
    r4 = RFH - 0.3
    return [(TUBE_IN, z0), (TUBE_R, z0), (TUBE_R, e + TUBE_R), (r4, e + r4), (r4, Z_BC + r4 + 0.3), (TUBE_IN, Z_BC + TUBE_IN + 0.3)]


def nose_cyl(z0, z1):
    """코·돋을 원기둥: 꼭짓점이 베벨 이 몸의 모서리 각과 겹치지 않게 반 칸 돌림"""
    return cyl(NOSE_R, z0, z1, NOSE_SEG).rotate((0, 0, 180.0 / NOSE_SEG))


def a_local():
    """베벨 A(이가 앞을 봄, 꼭짓점 O)"""
    return tf(tooth_body(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, ZO]])


@lru_cache(None)
def body_out(win=True):
    """출력 몸통(αA = 0): 가운데 풀리 + 통 + 베벨 A + 코 + 바늘. 한 몸. 뒤를 바닥에 놓고 뽑아요"""
    z0 = Z_M[0]
    m = rev(pulley_profile(z0, TB_M, TUBE_IN)) + rev(tube_profile())
    hub_top = Z_BC + HUB_OUT + 0.3
    m = m + rev([(0.0, z0), (HUB_OUT + 0.01, z0), (HUB_OUT + 0.01, hub_top), (0.0, hub_top)])
    m = m + a_local() + nose_cyl(ZO - WQ * S_TOE - 0.3, NOSE_END)
    if win:
        m = m - K.prism(WIN_M, z0 - 1.0, Z_M[1] + 0.02)
    m = m + K.prism(needle_plan(), z0, z0 + NEEDLE_T)
    return m - cyl(K.TURN_D / 2, z0 - 1.0, NOSE_END + 1.0, 48)


def arbor_solid():
    """유성 굴대(운반 풀리 팔에서 축 쪽으로, +y 쪽, 꼭짓점 높이)"""
    arb = mf.Manifold.cylinder(ARM_IN - ARB_END + 0.3, ARB_D / 2, ARB_D / 2, 48)
    return tf(arb, [[1, 0, 0, 0], [0, 0, -1, ARM_IN + 0.3], [0, 1, 0, ZO]])


@lru_cache(None)
def body_carrier(win=True):
    """운반 풀리 R(φ = 0): 통 둘레를 도는 풀리 + 앞으로 뻗은 팔(+y 쪽) + 유성 굴대(한 몸)"""
    m = rev(pulley_profile(Z_R[0], TB, R_BORE_R))
    if win:
        m = m - K.prism(WIN_R, Z_R[0] - 1.0, Z_R[1] + 1.0)
    m = m + bx(-ARM_HW, ARM_HW, ARM_IN, ARM_OUT, Z_R[1] - 0.01, ARM_Z1)
    return m + arbor_solid()


@lru_cache(None)
def body_planet():
    """유성 P(기어 좌표: 축 +w, 꼭짓점 원점). 뒷면 w = P_BACK, 허브 + 굴대 구멍"""
    m = clipped_teeth(P_BACK) + cyl(P_HUB_R, P_HUB_W0, P_BACK, 64)
    return m - cyl(ARB_BORE / 2, 0.0, P_BACK + 1.0, 48)


def slot_plan():
    """C 팔 끝 구멍: G3 꼬치에 꼭 끼는 폭, 반지름 쪽으로만 조금 긴 구멍(C 가운데는 아래 축 꼬치가 잡음)"""
    return K.stadium(pol(D_LC - SLOT_PLAY, C_ANG), pol(D_LC + SLOT_PLAY, C_ANG), K.FIT_D)


def c_plate_plan():
    d = Point(0, 0).buffer(C_DISC_R, 96)
    d = d.union(K.stadium((0, 0), pol(D_LC, C_ANG), C_ARM_W))
    return d.union(Point(*pol(D_LC, C_ANG)).buffer(C_PAD_R, 64))


def c_teeth_local(g=GAM0, w1=C_DISC[1] - ZO):
    return clipped_teeth(w1).rotate((0, 0, g)).translate((0, 0, ZO))


@lru_cache(None)
def body_third():
    """셋째 베벨 C(조립 좌표, 고정): 이가 뒤(−z)를 봄, 돋을(코를 받음) + 팔 판 + G3 쪽 팔"""
    m = c_teeth_local(GAM0, C_DISC[1] - ZO - 0.4) + nose_cyl(C_BOSS0, C_DISC[1] - 0.3) + K.prism(c_plate_plan(), C_DISC[0], C_DISC[1])
    m = m - cyl(K.TURN_D / 2, C_BOSS0 - 1.0, C_DISC[1] + 1.0, 48)
    return m - K.prism(slot_plan(), C_DISC[0] - 1.0, C_DISC[1] + 1.0)


def arm_plan():
    """손잡이 팔(위 +y)"""
    g = LineString([(0, 0), (0, ARM_L)]).buffer(ARM_W / 2, 48)
    return unary_union([g, Point(0, ARM_L).buffer(PAD_R, 48)])


def drum_profile():
    pts = [(0.0, Z_DRUM0), (R_FL, Z_DRUM0)]
    for key in ("L", "M", "R"):
        c = GC[key]
        pts += [(R_FL, c - GW / 2 - DEPTH), (R_GF, c - GW / 2), (R_GF, c + GW / 2), (R_FL, c + GW / 2)]
    pts += [(R_FL, Z_DF[1]), (0.0, Z_DF[1])]
    return pts


@lru_cache(None)
def body_drum(win=True):
    """드럼(θ = 0): 뒤 돋을 + 홈 셋(앞 벽 곧게, 뒤 45°) + 앞 판 + 손잡이 팔. 앞을 바닥에 놓고 뽑아요"""
    m = rev(drum_profile()) + cyl(HUB_P, Z_DB[0], Z_DB[1])
    if win:
        m = m - K.prism(WIN_PULLEY, Z_DRUM0 - 0.5, Z_DF[1] + 1.0)
    m = m + K.prism(arm_plan(), Z_DF[0], Z_DF[1])
    m = m - K.prism(K.fit_hole(0.0, ARM_L), Z_DF[0] - 0.01, Z_DF[1] + 1.0)
    return m - cyl(K.TURN_D / 2, Z_DB[0] - 1.0, Z_DF[1] + 1.0, 48)


# 뽑는 자세
def make_drum():
    return flip(body_drum(), Z_DF[1])


def make_loose():
    return shift0(body_loose(), Z_L[0])


def make_out():
    return shift0(body_out(), Z_M[0])


def make_carrier():
    return shift0(body_carrier(), Z_R[0])


def make_planet():
    return flip(body_planet(), P_BACK)


def make_third():
    return flip(body_third(), C_DISC[1])


# ═════════════════ 자세 ═════════════════
STATES = {"L": "맨 뒤(헐거운 풀리)", "M": "가운데", "R": "맨 앞(운반 풀리)"}


def kin(theta, st):
    """드럼 각 theta(도), 고무줄 자리 st → 각 부품 각(도). 출력 αA, 운반 φ, 헐거운 αL, 유성 자전 psi"""
    if st == "M":
        aA, ph, aL = theta, theta / 2, 0.0
    elif st == "R":
        aA, ph, aL = 2 * theta, theta, 0.0
    else:
        aA, ph, aL = 0.0, 0.0, theta
    return dict(th=theta, aA=aA, ph=ph, aL=aL, psi=PSI0 + SGN * (aA - ph))


def out_asm(aA):
    return body_out().rotate((0, 0, aA)).translate((LX, LY, 0.0))


def a_gear(aA, dx=0.0, dz=0.0):
    """출력 몸통의 베벨 A 만(맞물림 검사용)"""
    return a_local().rotate((0, 0, aA)).translate((LX + dx, LY, dz))


def carrier_asm(ph):
    return body_carrier().rotate((0, 0, ph)).translate((LX, LY, 0.0))


def planet_asm(ph, psi, dr=0.0, dx=0.0, dz=0.0):
    """유성: 자기 축 둘레 psi 돌리고, 축을 +y(꼭짓점에서 dr 만큼 더 바깥)로 눕힌 뒤 운반 각 ph"""
    m = body_planet().rotate((0, 0, psi))
    m = tf(m, [[1, 0, 0, dx], [0, 0, 1, dr], [0, -1, 0, ZO + dz]])
    return m.rotate((0, 0, ph)).translate((LX, LY, 0.0))


def third_asm():
    return body_third().translate((LX, LY, 0.0))


def c_gear(g=GAM0, dx=0.0, dz=0.0):
    return c_teeth_local(g).translate((LX + dx, LY, dz))


def loose_asm(aL):
    return body_loose().rotate((0, 0, aL)).translate((LX, LY, 0.0))


def drum_asm(th):
    return body_drum().rotate((0, 0, th)).translate((UX, UY, 0.0))


def handle_pt(th):
    a = math.radians(90.0 + th)
    return (UX + ARM_L * math.cos(a), UY + ARM_L * math.sin(a))


def handle_solid(th):
    return sk_solid(*handle_pt(th), *HANDLE_Z)


@lru_cache(None)
def statics():
    return dict(
        뒤판=bx(-115, 115, 3, 173, -BOARD_T, 0), 바닥판=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
        꼬치K4=sk_solid(LX, LY, *SK_L_Z), 꼬치K12=sk_solid(UX, UY, *SK_U_Z), 꼬치G3=sk_solid(CX, CY, *SK_C_Z),
        K4뒤고리=ring_solid(LX, LY, Z_RING_L0[0]), K4앞고리=ring_solid(LX, LY, Z_RING_L1[0]), K12앞고리=ring_solid(UX, UY, Z_RING_U[0]),
        셋째베벨=third_asm())


def movers(theta, st):
    k = kin(theta, st)
    return dict(드럼=drum_asm(theta), 손잡이=handle_solid(theta), 헐거운풀리=loose_asm(k["aL"]), 출력몸통=out_asm(k["aA"]),
                운반풀리=carrier_asm(k["ph"]), 유성=planet_asm(k["ph"], k["psi"]))


# 고무줄
def band_pts(zc, n_arc=24, r=RHO):
    pts = []
    for k in range(n_arc + 1):
        a = math.pi * k / n_arc
        pts.append((UX + r * math.cos(a), UY + r * math.sin(a), zc))
    for k in range(n_arc + 1):
        a = math.pi + math.pi * k / n_arc
        pts.append((LX + r * math.cos(a), LY + r * math.sin(a), zc))
    pts.append(pts[0])
    return pts


def hull_line(pts, r, seg=12):
    m = None
    balls = [mf.Manifold.sphere(r, seg).translate(tuple(p)) for p in pts]
    for a, b in zip(balls, balls[1:]):
        c = mf.Manifold.batch_hull([a, b])
        m = c if m is None else m + c
    return m


@lru_cache(None)
def band_solid(st, d=BAND_D):
    return hull_line(band_pts(GC[st]), d / 2, 12)


R_LIFT = R_FL + BAND_D / 2 + 0.1         # 고무줄을 옮길 때 날 위로 들어 올린 길의 반지름


@lru_cache(None)
def band_move(za, zb, r=R_LIFT):
    """고무줄을 날 위로 들어 앞뒤(za ~ zb)로 옮길 때 지나는 자리(드럼·아래 풀리 모두)"""
    pa, pb = band_pts(za, 24, r), band_pts(zb, 24, r)
    m = None
    for i in range(len(pa) - 1):
        c = mf.Manifold.batch_hull([mf.Manifold.sphere(BAND_D / 2, 12).translate(tuple(p)) for p in (pa[i], pa[i + 1], pb[i], pb[i + 1])])
        m = c if m is None else m + c
    return m


def band_hang():
    """4단계: 출력 몸통 홈에 걸어 위로 늘어뜨린 고무줄(아래 반원 + 위로 25 mm)"""
    z = GC["M"]
    low = band_solid("M") ^ bx(-40, 40, 0, LY, -10, 80)
    return low + hull_line([(-RHO, LY, z), (-RHO, LY + 25, z)], BAND_D / 2, 12) + hull_line([(RHO, LY, z), (RHO, LY + 25, z)], BAND_D / 2, 12)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="061-drum.stl", label="드럼 + 손잡이 팔(한 몸)", count=1, make=make_drum,
         pose="손잡이 팔이 있는 앞면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="061-pulley-loose.stl", label="헐거운 풀리", count=1, make=make_loose,
         pose="곧은 날이 있는 뒷면을 바닥에 놓고 뽑아요. 받침 필요 없음"),
    dict(file="061-output.stl", label=f"출력 몸통: 가운데 풀리 + 바늘 + 베벨 기어({ZT}이)(한 몸)", count=1, make=make_out,
         pose="바늘이 붙은 풀리 뒷면을 바닥에 놓고 뽑아요(베벨 기어가 위로 와요). 받침 필요 없음"),
    dict(file="061-carrier.stl", label="운반 풀리 + 팔 + 유성 굴대(한 몸)", count=1, make=make_carrier,
         pose="풀리 뒷면을 바닥에 놓고 뽑아요. 팔에서 옆으로 누운 유성 굴대 아래만 서포트를 켜서 뽑아요(굴대 아래만 칠하기)"),
    dict(file="061-planet.stl", label=f"유성 베벨 기어({ZT}이)", count=1, make=make_planet,
         pose="평평한 뒷면(허브 쪽)을 바닥에 놓고 뽑아요(이가 위로 와요). 받침 필요 없음"),
    dict(file="061-fixed.stl", label=f"멈춘 베벨 기어({ZT}이) + 붙잡는 팔(한 몸)", count=1, make=make_third,
         pose="팔이 있는 앞면을 바닥에 놓고 뽑아요(이가 위로 와요). 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_L_LEN, count=1, use="아래 축(헐거운 풀리 · 출력 몸통 · 멈춘 베벨), 뒤로 2 mm, 뒤와 앞에 얇은 고리", at=[H_L]),
    dict(len=SK_C_LEN, count=1, use="멈춘 베벨의 팔을 붙잡는 꼬치, 뒤로 2 mm", at=[H_C]),
    dict(len=SK_U_LEN, count=1, use="위 축(드럼), 뒤로 2 mm, 앞에 얇은 고리", at=[H_U]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(드럼 팔 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = [(f"둥근 고무줄(굵기 2 mm 안팎, 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm(납작하게 놓으면 길이 약 {BAND_NAT / 20:.0f} cm), "
        f"{BAND_NAT_LO / 10:g}~{BAND_NAT_HI / 10:g} cm 도 돼요)", "1개")]

GUIDE = dict(
    principle=f"손잡이로 위 드럼을 돌리면 고무줄이 아래 풀리 하나를 돌려요. 아래에는 크기가 같은 풀리가 셋 있어요. "
              f"맨 뒤 풀리는 꼬치에 헐겁게 끼워져 혼자 헛돌아서, 여기에 걸면 출력(바늘)이 멈춰요. "
              f"가운데 풀리는 출력 몸통과 한 몸이라, 여기에 걸면 바늘이 드럼과 같은 빠르기로 돌아요. "
              f"맨 앞 풀리(운반 풀리)는 팔에 베벨 기어(유성 기어)를 싣고 돌아요. 유성 기어는 출력 몸통의 베벨 기어와 맨 앞의 멈춘 베벨 기어 사이에 함께 물려 있어요. "
              f"운반 풀리가 돌면 유성 기어가 멈춘 기어 위를 굴러가면서 출력 기어를 밀어요. 그래서 운반 풀리가 한 바퀴 돌 때 바늘은 두 바퀴 돌아요. "
              f"세 베벨 기어의 이 수({ZT}개)가 같아서, 멈춘 기어의 빠르기와 출력의 빠르기를 더하면 늘 운반 풀리 빠르기의 2배가 돼요. 멈춘 기어는 0 이니 출력이 2배예요. "
              f"이런 기어 묶음을 차동 기어라고 해요. "
              f"(말 풀이: 베벨 기어 = 원뿔 모양 기어로, 축이 직각으로 만나는 두 기어를 물려요. 유성 기어 = 다른 기어 둘레를 돌면서 스스로도 도는 기어. "
              f"모듈 = 이의 크기를 나타내는 수. 백래시 = 물린 이 사이의 헐거운 틈. 이끝 = 이의 맨 바깥. 외팔 = 뒤판 밖으로 나온 꼬치의 길이. 날 = 풀리 홈 양옆의 둥근 턱.)",
    steps=[
        f"꼬치를 {SK_L_LEN} mm, {SK_C_LEN} mm, {SK_U_LEN} mm, {HANDLE_LEN} mm 로 1개씩 잘라요. 자른 끝은 사포로 다듬어요.",
        f"뒤판 뒤에서 {H_L} 에 {SK_L_LEN} mm, {H_C} 에 {SK_C_LEN} mm, {H_U} 에 {SK_U_LEN} mm 꼬치를 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요. "
        f"{H_L} 꼬치에 얇은 고리(멈춤 고리 2 mm) 1개를 뒤판 앞면까지 밀어요.",
        f"{H_L} 꼬치에 헐거운 풀리(곧은 날이 뒤)를 끼우고, 이어서 출력 몸통을 끼워요. 출력 몸통은 바늘이 뒤, 베벨 기어가 앞이에요.",
        "고무줄을 출력 몸통 풀리 홈(가운데 홈)에 걸어 위로 늘어뜨려 둬요. 운반 풀리와 멈춘 베벨을 끼우고 나면 고무줄을 앞에서 걸 수 없어서 지금 걸어요.",
        "유성 베벨 기어를 운반 풀리 팔의 굴대에 끼워요. 이가 굴대 끝(축 쪽)을 봐요. 운반 풀리를 출력 몸통의 굵은 통에 앞에서 끼우며, "
        "유성 기어의 이를 출력 베벨 기어 이 사이에 맞춰 밀어요.",
        f"멈춘 베벨 기어를 {H_L} 꼬치와 {H_C} 꼬치에 함께 끼워요(이가 뒤를 봐요). 이가 유성 기어 이 사이에 들어가게 살짝 돌려 맞추며 밀고, "
        f"{H_L} 꼬치 앞에 얇은 고리를 끼워요.",
        f"{H_U} 꼬치에 드럼을 끼워요(손잡이 팔이 앞). 앞에 얇은 고리를 끼우고, 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 앞에서 막힐 때까지 꽂아요.",
        "늘어뜨려 둔 고무줄 위쪽 고리를 늘려 손잡이 팔 위로 넘긴 다음 뒤로 밀어, 드럼 가운데 홈에 앉혀요. 출력 몸통 풀리와 같은 높이 홈이에요.",
        "손잡이를 돌려요. 고무줄이 가운데 홈에 있으면 바늘이 손잡이와 같은 빠르기로 돌아요(1배). 손잡이가 한 바퀴 돌 때 바늘도 한 바퀴예요.",
        "빠르기를 바꿀 때는 먼저 손잡이를 멈추고, 바늘이 위를 가리키게 해요. 그러면 바늘이 고무줄 두 가닥 사이에 들어가서, 고무줄을 뒤쪽 홈으로 옮길 때 바늘에 걸리지 않아요. "
        "고무줄을 손가락으로 홈 사이 날 위로 들어 올려, 드럼과 아래 풀리 모두 같은 자리의 홈으로 옮겨요.",
        "맨 앞 홈(운반 풀리)에 걸고 손잡이를 돌리면 바늘이 2배로 돌아요(손잡이 한 바퀴에 바늘 두 바퀴). "
        "맨 뒤 홈(헐거운 풀리)에 걸면 그 풀리만 헛돌고 바늘은 멈춰요. 가운데 홈으로 돌아오면 다시 1배예요.",
    ],
    ask=["고무줄을 가운데 풀리에 걸고 손잡이를 10바퀴 돌리면 바늘은 몇 바퀴 돌까요? 운반 풀리에 걸면 어떻게 될까요? 그때 운반 풀리 팔은 몇 바퀴 돌까요?",
         "가운데 풀리에 걸었을 때 운반 풀리도 돌아요. 고무줄도 없는데 왜 돌까요? 얼마나 빠르게 돌까요? 「더하면 2배」 규칙으로 생각해 봐요.",
         f"{H_C} 꼬치를 빼서 멈춘 베벨이 돌 수 있게 하면, 맨 앞 홈에 걸었을 때 바늘은 어떻게 될까요? 「더하면 2배」 규칙으로 생각해 봐요."],
    simplify=[
        f"3D 모델의 축 둘은 가로(옆으로 누운) 축이에요. 꼬치는 뒤판에 수직으로만 꽂히니까 수직 꼬치 둘({H_U} 드럼, {H_L} 아래 축)로 바꾸고, 풀리 셋을 앞뒤로 쌓았어요. {H_C} 꼬치는 멈춘 베벨 기어의 팔을 붙잡는 꼬치예요. "
        f"풀리 순서(헐거운 · 가운데 · 운반)와 크기가 같은 점은 모델과 같아요.",
        f"모델의 셋째 베벨 기어는 마찰 밴드와 추가 붙들어서 멈춰 있어요. 여기서는 그 기어에 팔을 달아 {H_C} 꼬치에 걸어 아예 못 돌게 했어요. "
        f"모델의 마찰 밴드는 운반 풀리가 통 위에서 미끄러지는 마찰을 이길 만큼 세게 조이기 어려워서 뺐어요. 밴드에 매단 추의 줄도 유성 기어가 도는 길을 가로질러야 해서 뺐어요. "
        f"그래서 모델처럼 빠르기를 갑자기 바꿀 때 멈춘 기어가 살짝 미끄러져 주지는 않아요. 손잡이를 멈추고 고무줄을 옮겨요.",
        f"베벨 기어 이 수를 {MODEL_NT}개에서 {ZT}개로, 모듈을 {MODEL_MOD:g} 에서 {MOD:g} 로 바꿨어요. 모델처럼 {MODEL_NT}이에 모듈 {MODEL_MOD:g} 로 뽑으면 이가 너무 가늘어서, 이 수를 줄이고 이를 굵게 했어요. "
        f"세 기어의 이 수가 같아서 「멈춘 쪽과 출력 쪽을 더하면 운반 풀리의 2배」는 그대로예요.",
        "모델의 운반 틀(유성 기어 양쪽을 잡는 두 막대와 고리, 반대쪽 무게추)은 팔 하나와 한 몸 굴대로 줄였어요. 유성 기어도 하나예요.",
        f"모델의 평벨트 대신 둥근 고무줄이에요. 풀리와 드럼에 홈을 팠어요. 벨트를 옆으로 미는 장치 대신 손으로 고무줄을 들어 옮겨요. "
        f"드럼과 풀리는 모델처럼 크기가 같지만, 고무줄 가운데가 축에서 {RHO:g} mm 를 지나게 모델의 {MODEL_RP:g} mm 보다 조금 키웠어요. "
        f"운반 풀리가 굵은 통 위에서 미끄러지는 마찰을 고무줄이 넉넉히 이기게 하려고요. 두 축 사이는 모델의 {MODEL_YU - MODEL_YL:g} mm 에서 {C_UL:g} mm(구멍 8칸)예요.",
        f"출력이 몇 바퀴 도는지 보이게 출력 몸통 풀리 뒤 날에 바늘(축에서 {NEEDLE_R:g} mm)을 달았어요. 모델의 노란 표시 대신이에요. "
        f"드럼 손잡이와 운반 풀리 팔도 몇 바퀴 도는지 세는 표시로 써요.",
        "손잡이 팔과 손잡이 꼬치는 모델에 없어요. 모델의 회전 화살표 대신 손잡이로 돌려요.",
        "드럼과 풀리는 속이 꽉 찬 판이 아니라 바퀴살 창을 냈어요. 출력 몸통의 굵은 통은 속을 비웠어요.",
        f"맨 앞 홈에서 고무줄이 헛돌지 않는 여유는 2배 남짓이라 넉넉하지는 않아요. 운반 풀리는 출력 베벨 기어 위로 넘겨 끼워야 해서, "
        f"운반 풀리가 도는 통을 베벨 기어보다 가늘게 할 수 없어요. 통이 굵으면 풀리가 통 위에서 도는 마찰이 커서 고무줄이 미끄러지기 쉬워요. 출력 몸통을 둘로 나누면 통을 가늘게 할 수 있지만, "
        f"함께 도는 부품은 한 몸이어야 해서 나누지 않았어요. 고무줄이 헛돌면 통 바깥에 연필심을 문질러 통을 미끄럽게 해서, 풀리가 통 위에서 도는 마찰을 줄여요.",
        "유성 기어의 굴대는 운반 풀리 팔과 한 몸이에요. 굴대를 꼬치 조각이나 따로 뽑은 핀으로 바꾸면 옆으로 누운 구멍에 끼워야 해서 둥글게 뽑히지 않고, "
        "유성 기어 축이 흔들려 이가 잘 안 물려요. 그래서 굴대 아래에만 서포트를 켜요.",
    ],
    note="드럼은 팔이 있는 앞면, 헐거운 풀리·출력 몸통·운반 풀리는 뒷면, 유성 기어는 허브 쪽 뒷면, 멈춘 기어는 팔이 있는 앞면을 바닥에 놓아요. "
         "운반 풀리 팔의 옆으로 누운 굴대만 서포트를 켜서 뽑고(굴대 아래만), 다 뽑은 뒤 서포트를 떼고 굴대를 사포로 매끈하게 다듬어요. 나머지는 받침 없이 뽑혀요. "
         "이가 가늘어서 채움 20% 이상, 벽 3겹 이상을 권해요. 세 베벨 기어는 같은 프린터·같은 설정으로 뽑아야 잘 맞아요. 이 사이가 빡빡하면 이 옆면을 사포로 살짝 문질러요. "
         "고무줄이 헛돌면 풀리 홈 바닥을 사포로 문질러 고무줄이 더 잘 잡히게 하고, 출력 몸통의 굵은 통(운반 풀리가 도는 곳)에는 연필심을 문질러 풀리가 잘 돌게 해요. "
         "유성 기어는 바깥은 팔, 안쪽은 출력 베벨·멈춘 베벨 이에 막혀서 굴대에서 빠지지 않아요.",
)


# ═════════════════ 그림용 ═════════════════
COL = dict(drum=("#d9f99d", "#4d7c0f"), loose=("#e5e7eb", "#6b7280"), out=("#fecaca", "#b91c1c"),
           carrier=("#bfdbfe", "#1d4ed8"), planet=("#fde68a", "#b45309"), fixed=("#e9d5ff", "#7e22ce"))
SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#99f6e4", "#0f766e")
BANDC = "#dc2626"


def front(m):
    return K.D.man_project(m)


def side(m):
    """x = 0 면으로 자른 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    t = tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])
    return K.D.evenodd(t.slice(0.0).to_polygons())


def sec_local(m):
    """부품(축이 원점) 자른 모습: 가로 = 위아래(y), 세로 = 앞뒤(z), 바닥이 0"""
    g = K.D.evenodd(tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]).slice(0.0).to_polygons())
    return affinity.translate(g, 0, -g.bounds[1])


def _part(f, g, key, op=1.0, sw=1.0):
    fill, line = COL[key]
    f.path(g, fill, "none", 0, op)
    f.path(g, "url(#hp)", "none", 0, 0.3 * op)
    f.path(g, "none", line, sw, 1.0)


def draw_assembly():
    S = statics()
    mv = movers(TH_VIEW, "M")
    f = K.Fig(1200, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)과 옆에서 자른 모습", "h", "start", px=True)
    lx = 20
    for key, nm in (("drum", "드럼"), ("loose", "헐거운 풀리"), ("out", "출력 몸통(바늘)"), ("carrier", "운반 풀리(팔·굴대)"),
                    ("planet", "유성 기어"), ("fixed", "멈춘 베벨(붙잡는 팔)")):
        fill, line = COL[key]
        f.raw(f'<rect x="{lx}" y="46" width="14" height="11" fill="{fill}" stroke="{line}" stroke-width="1"/>')
        f.text(lx + 19, 55.5, nm, "s", "start", px=True)
        lx += 34 + 11.5 * len(nm)
    # ── 앞에서 ──
    sc = 3.4
    oy = 80 + 172 * sc
    f.at(440, oy, sc)
    f.board(cols=("D", "N"), rows=(1, 15))
    _part(f, front(mv["헐거운풀리"]), "loose", 0.9)
    _part(f, front(mv["출력몸통"]), "out", 0.95)
    _part(f, front(mv["운반풀리"]), "carrier", 0.75)
    _part(f, front(mv["유성"]), "planet", 0.95)
    _part(f, front(S["셋째베벨"]), "fixed", 0.85)
    f.path(front(S["K4앞고리"]), *RINGC, 0.8)
    f.path(front(S["꼬치G3"]), *SKC, 0.8)
    _part(f, front(mv["드럼"]), "drum", 0.9)
    f.path(front(S["K12앞고리"]), *RINGC, 0.8)
    f.polyline([(x, y) for x, y, _ in band_pts(0.0)], BANDC, 2.2)
    f.path(front(mv["손잡이"]), *SKC, 1.0)
    for x, y, h, dy in ((UX, UY, H_U, 8.0), (LX, LY, H_L, -9.0), (CX, CY, H_C, -9.5)):
        f.skewer_end(x, y, h, dy=dy)
    ka = kin(TH_VIEW, "M")
    nx, ny = pol(NEEDLE_R - 2, 90 + ka["aA"])
    f.arc_arrow(UX, UY, R_FL + 6, 60, 120)
    f.arc_arrow(LX, LY, NEEDLE_R + 4, 95, 140)
    hx, hy = handle_pt(TH_VIEW)
    xr, xl = 44.0, -84.0
    f.label(hx - 2, hy + 1, xr, 162, "손잡이 꼬치", "start")
    f.label(UX + R_FL - 3, UY - 6, xr, 140, "드럼(홈 셋)", "start")
    f.label(-RHO, 96, xl, 105, "고무줄(가운데 홈)", "end")
    f.label(LX + nx, LY + ny, xr, 92, "출력 바늘(출력 몸통)", "start")
    f.label(LX + 4, LY + 13, xr, 78, "유성 기어(팔 굴대 위)", "start")
    f.label(LX + 17, LY - 8, xr, 64, "운반 풀리(맨 앞 풀리)", "start")
    f.label(LX + 15, LY - 14, xr, 40, "헐거운·가운데 풀리는 그 뒤", "start")
    # 왼쪽 이름표 선은 줄 번호 사이(구멍 줄과 줄 가운데 높이)로 지나게
    f.label(CX + 7, CY + 3.5, xl, 55, "멈춘 베벨을 붙잡는 팔", "end")
    f.label(LX - 7, LY - 3, xl, 25, "멈춘 베벨(맨 앞)", "end")
    # ── 옆에서 자른 모습 ──
    sx = 3.3
    ox = 800
    f.at(ox + 10 * sx, oy, sx)
    f.text(ox - 25, 80, "옆에서 자른 모습(두 축을 지나는 세로 면, 왼쪽이 뒤판)", "t", "start", px=True)
    f.path(box(-BOARD_T, 3, 0, 173), "#e8d3b0", "#9a7b4f", 1.0)
    f.text(-BOARD_T / 2, -3, "뒤판", "s")
    for key in ("꼬치K4", "꼬치K12"):
        f.path(side(S[key]), *SKC, 0.8)
    for key in ("K4뒤고리", "K4앞고리", "K12앞고리"):
        f.path(side(S[key]), *RINGC, 0.8)
    k0 = kin(0.0, "M")
    _part(f, side(loose_asm(0.0)), "loose", 0.95, 0.8)
    _part(f, side(out_asm(0.0)), "out", 0.95, 0.8)
    _part(f, side(carrier_asm(0.0)), "carrier", 0.95, 0.8)
    _part(f, side(S["셋째베벨"]), "fixed", 0.95, 0.8)
    _part(f, side(planet_asm(0.0, k0["psi"])), "planet", 0.95, 0.8)
    _part(f, side(drum_asm(0.0)), "drum", 0.95, 0.8)
    f.path(side(handle_solid(0.0)), *SKC, 0.8)
    for key in ("L", "M", "R"):
        for cy in (UY + RHO, UY - RHO, LY + RHO, LY - RHO):
            f.path(Point(GC[key], cy).buffer(BAND_D / 2, 24), BANDC if key == "M" else "#fecaca", "#7f1d1d", 0.6)
    f.text(GC["L"] - 1, LY - R_FL - 6, "뒤", "s")
    f.text(GC["M"], LY - R_FL - 6, "가운데", "s")
    f.text(GC["R"] + 3, LY - R_FL - 6, "앞", "s")
    f.text(GC["L"] - 1, LY - R_FL - 11, "멈춤", "s")
    f.text(GC["M"], LY - R_FL - 11, "1배", "s")
    f.text(GC["R"] + 3, LY - R_FL - 11, "2배", "s")
    f.text(1.0, LY - R_FL - 17, "고무줄 거는 자리 셋(바늘 빠르기)", "s", "start")
    f.label(Z_M[0] + 0.7, LY + NEEDLE_R - 3, 40, 98, "바늘", "start")
    f.label(Z_R[1] + 4, LY + ARM_IN + 2, 50, 84, "운반 풀리 팔·굴대", "start")
    f.label(ZO + 2, LY + 10, 58, 70, "유성 기어", "start")
    f.label(ZO - 8, LY - 4, 58, 34, "출력 베벨", "start")
    f.label(C_DISC[0] + 1, LY - 8, 58, 22, "멈춘 베벨", "start")
    f.label(HANDLE_Z[1] - 4, UY + ARM_L, 58, 160, f"손잡이 {HANDLE_LEN} mm", "start")
    f.text(SK_L_Z[1] + 1.5, LY + 3.5, f"{SK_L_LEN} mm", "s", "start")
    f.text(SK_U_Z[1] + 1.5, UY - 4.5, f"{SK_U_LEN} mm", "s", "start")
    base = oy + 30
    lines = [
        "연두 = 드럼, 회색 = 헐거운 풀리, 빨강 = 출력 몸통(가운데 풀리 + 바늘 + 베벨), 파랑 = 운반 풀리(팔과 굴대), 노랑 = 유성 기어, 보라 = 멈춘 베벨, 빨간 선 = 고무줄.",
        f"꼬치 {SK_L_LEN} mm({H_L}), {SK_C_LEN} mm({H_C}), {SK_U_LEN} mm({H_U}), 손잡이 {HANDLE_LEN} mm. 얇은 고리 3개, 둥근 고무줄 1개(한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm).",
        "가운데 홈에 걸면 바늘이 드럼과 같은 빠르기(1배), 맨 앞 홈에 걸면 운반 풀리가 드럼과 같이 돌고 바늘은 2배, 맨 뒤 홈에 걸면 바늘이 멈춰요.",
        f"세 베벨({ZT}이)은 원뿔 꼭짓점이 뒤판 앞 {ZO:.1f} mm 의 한 점에 모여요. 유성 기어 축은 아래 축과 직각이에요. 그림은 가운데 홈에 건 모습이에요.",
    ]
    for i, ln in enumerate(lines):
        f.text(20, base + 18 * i, ln, "s", "start", px=True)
    f.h = base + 18 * len(lines) + 12
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1040, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}개와 꼬치 자르기 표 (mm)", "h", "start", px=True)
    f.text(20, 50, "부품마다 왼쪽은 앞에서 본 모습, 오른쪽은 축을 지나게 위아래로 자른 모습(아래가 뒤판 쪽, 바퀴살 창은 메워 그림)이에요.", "s", "start", px=True)

    def cell(cx, cy, title, plan_g, sec_g, s, notes, sec_dx=170, tx=None):
        tx = cx + 80 if tx is None else tx
        f.text(tx, cy - 108, title, "t", "middle", px=True)
        f.at(cx, cy, s)
        f.printed(plan_g, 0.95)
        f.at(cx + sec_dx, cy + 60, s)
        f.printed(sec_g, 0.95, sw=0.9)
        for i, t in enumerate(notes):
            f.text(tx, cy + 100 + 16 * i, t, "s", "middle", px=True)

    s = 2.4
    cell(110, 200, "① 드럼 + 손잡이 팔", K.D.man_plan(body_drum()), sec_local(body_drum(False)), s,
         [f"지름 {2 * R_FL:g}, 길이 {Z_DF[1] - Z_DB[0]:.1f}, 홈 셋(바닥 지름 {2 * R_GF:g})", f"손잡이 구멍 지름 {K.FIT_D:g}, 축에서 {ARM_L:g}"])
    cell(450, 200, "② 헐거운 풀리", K.D.man_plan(body_loose()), sec_local(body_loose(False)), s,
         [f"지름 {2 * R_FL:g}, 폭 {Z_L[1] - Z_L[0]:g}, 홈 깊이 {DEPTH:g}", f"꼬치 구멍 지름 {K.TURN_D:g}(헐겁게 돎)"])
    cell(790, 200, "③ 출력 몸통", K.D.man_plan(body_out()), sec_local(body_out(False)), s,
         [f"바늘 끝 축에서 {NEEDLE_R:g}, 통 지름 {2 * TUBE_R:g}", f"베벨 {ZT}이, 이끝 지름 {2 * TIP_R:.1f}, 높이 {NOSE_END - Z_M[0]:.1f}"])
    cell(110, 530, "④ 운반 풀리 + 팔 + 굴대", K.D.man_plan(body_carrier()), sec_local(body_carrier(False)), s,
         [f"구멍 지름 {2 * R_BORE_R:g}(통 위에서 돎), 높이 {ARM_Z1 - Z_R[0]:.1f}", f"굴대 지름 {ARB_D:g}, 길이 {ARM_IN - ARB_END:g}(아래만 서포트)"])
    pl = body_planet()
    cell(450, 530, f"⑤ 유성 베벨 기어 {ZT}이", K.D.man_plan(pl), sec_local(pl), 3.2,
         [f"이끝 지름 {2 * TIP_R:.1f}, 높이 {P_BACK - W_TIP * S_TOE:.1f}", f"굴대 구멍 지름 {ARB_BORE:g}"], sec_dx=150)
    cell(830, 530, f"⑥ 멈춘 베벨 기어 {ZT}이 + 팔", K.D.man_plan(body_third()), sec_local(body_third()), s,
         [f"팔 끝 긴 구멍 폭 {K.FIT_D:g}({H_C} 꼬치)", f"두 구멍 사이 {D_LC:.1f}, 팔 두께 {C_DISC[1] - C_DISC[0]:g}"], sec_dx=140, tx=820)
    x0, y0 = 30, 760
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f", 꽂는 구멍 {', '.join(sk['at'])}" if sk["at"] else ", 드럼 팔 끝 구멍에 꽂아요"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    f.text(x0 + 560, y0 + 28, f"멈춤 고리 얇은 것(2 mm) {RINGS[2]}개: {H_L} 뒤·앞, {H_U} 앞.", "t", "start", px=True)
    f.text(x0 + 560, y0 + 52, f"둥근 고무줄 1개(굵기 2 mm, 한 바퀴 둘레 약 {BAND_NAT / 10:.0f} cm).", "t", "start", px=True)
    f.text(x0 + 560, y0 + 76, f"모두 256 mm 출력판 안에 들어가요(가장 긴 것 {D_LC + C_PAD_R + C_DISC_R:.0f} mm).", "s", "start", px=True)
    f.text(x0 + 560, y0 + 96, "운반 풀리 팔의 굴대 아래만 서포트를 켜요.", "s", "start", px=True)
    f.h = y0 + 28 + 36 * len(SKEWERS) + 16
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    S = statics()
    k0 = kin(0.0, "M")
    sk_all = [H_L, H_C, H_U]
    ringL0 = front(S["K4뒤고리"])
    ringL1 = front(S["K4앞고리"])
    ringU = front(S["K12앞고리"])
    loose = front(loose_asm(0.0))
    out = front(out_asm(k0["aA"]))
    car = front(carrier_asm(k0["ph"]))
    pl = front(planet_asm(k0["ph"], k0["psi"]))
    fx = front(S["셋째베벨"])
    drum = front(drum_asm(0.0))
    hd = Point(*handle_pt(0.0)).buffer(K.SKEWER_D / 2 + 0.4, 24)
    band = LineString([(x, y) for x, y, _ in band_pts(0.0)]).buffer(1.0)
    hang = LineString([(-RHO, LY + 25), (-RHO, LY)] + [(RHO * math.cos(a), LY + RHO * math.sin(a)) for a in np.linspace(math.pi, 2 * math.pi, 25)]
                      + [(RHO, LY + 25)]).buffer(1.0)
    ax = [("뒤판", BOARD_T, "board")]
    lower = [ringL0, loose, out]
    steps = [
        dict(cap=f"{H_L} 에 {SK_L_LEN} mm, {H_C} 에 {SK_C_LEN} mm, {H_U} 에 {SK_U_LEN} mm 꼬치를 뒤에서 꽂아요(뒤로 2 mm). {H_L} 에 얇은 고리를 끼워요.",
             new=[ringL0], sk=sk_all, stack=ax + [("고리 2", RING_T, "ring")], stack_title=f"{H_L} 꼬치 옆모습"),
        dict(cap=f"{H_L} 에 헐거운 풀리, 이어서 출력 몸통(바늘이 뒤, 베벨이 앞)을 끼워요.",
             new=[loose, out], old=[ringL0], sk_old=sk_all,
             stack=ax + [("고리", RING_T, "ring"), ("", 0.2, "gap"), ("헐거운", Z_L[1] - Z_L[0], "new"), ("", 0.2, "gap"), ("출력 몸통", NOSE_END - Z_M[0], "new")], stack_title=f"{H_L} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="고무줄을 출력 몸통의 풀리 홈에 걸어 위로 늘어뜨려 둬요.",
             new=[hang], old=lower, sk_old=sk_all),
        dict(cap="유성 기어를 운반 풀리 팔 굴대에 끼우고, 운반 풀리를 출력 몸통 통에 앞에서 끼워 유성 기어를 출력 베벨에 물려요.",
             new=[car, pl], old=lower + [hang], sk_old=sk_all,
             stack=ax + [("고리", RING_T, "ring"), ("풀리 둘", Z_M[1] - Z_L[0] + 0.2, "old"), ("", 0.3, "gap"), ("운반 풀리", Z_R[1] - Z_R[0], "new"), ("팔", ARM_Z1 - Z_R[1], "new")], stack_title=f"{H_L} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"멈춘 베벨을 {H_L} 과 {H_C} 꼬치에 함께 끼워 유성 기어에 물리고, {H_L} 앞에 얇은 고리를 끼워요.",
             new=[fx, ringL1], old=lower + [hang, car, pl], sk_old=sk_all,
             stack=ax + [("앞서 끼운 것", C_DISC[0] - Z_RING_L0[0], "old"), ("팔", C_DISC[1] - C_DISC[0], "new"), ("", 0.2, "gap"), ("고리", RING_T, "ring")], stack_title=f"{H_L} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"{H_U} 에 드럼을 끼우고 앞에 고리, 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 꽂아요.",
             new=[drum, ringU, hd], old=lower + [hang, car, pl, fx, ringL1], sk_old=sk_all,
             stack=ax + [("드럼(홈 셋)", Z_DF[0] - Z_DB[0], "new"), ("앞 판", Z_DF[1] - Z_DF[0], "new"), ("", 0.5, "gap"), ("고리", RING_T, "ring")], stack_title=f"{H_U} 꼬치 옆모습"),
        dict(cap="고무줄 위쪽을 늘려 손잡이 팔 위로 넘겨 드럼 가운데 홈에 앉혀요.",
             new=[band], old=lower + [car, pl, fx, ringL1, drum, ringU, hd], sk_old=sk_all),
        dict(cap="손잡이를 돌려요. 가운데 홈 1배, 맨 앞 홈 2배, 맨 뒤 홈 멈춤. 옮길 때는 손잡이를 멈추고 바늘을 위로 세워요.",
             old=lower + [car, pl, fx, ringL1, drum, ringU, hd, band], sk_old=sk_all,
             spin=[(UX, UY, R_FL + 5.0, 60, 120), (LX, LY, NEEDLE_R + 3.0, 95, 150)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "N"), rows=(1, 15), turn=0, per_row=4, pw=250,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _bb_overlap(a, b, eps=0.05):
    ba, bb = a.bounding_box(), b.bounding_box()
    return all(ba[i] <= bb[i + 3] + eps and bb[i] <= ba[i + 3] + eps for i in range(3))


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(n048 에서 베껴 옴)"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def sweep_front(m, zs, top=120.0):
    """부품을 앞(+)으로 빼낼 때 지나는 자리: 층 바닥마다 자른 모양을 앞으로 길게 늘임(057 에서 베껴 옴)"""
    out = None
    for z in zs:
        cs = m.slice(z + 0.05)
        e = cs.extrude(top - z).translate((0, 0, z))
        out = e if out is None else out + e
    return out


def _edge(f, x0, d, span, it=20):
    """x0 에서 d 쪽으로 겹치지 않고 갈 수 있는 거리(span 까지)"""
    if not f(x0 + d * span):
        return span
    lo, hi = 0.0, span
    for _ in range(it):
        mid = (lo + hi) / 2
        if f(x0 + d * mid):
            hi = mid
        else:
            lo = mid
    return lo


def free_range(f, x0, span=8.0):
    """f(x) = 겹침이면 True. x0(겹치지 않음)에서 양쪽으로 갈 수 있는 범위 (lo, hi)"""
    if f(x0):
        return None
    return x0 - _edge(f, x0, -1.0, span), x0 + _edge(f, x0, 1.0, span)


def _hits(a, b, eps=1e-4):
    return vol(a ^ b) > eps


def groove_r(m, z):
    """부품(축이 원점)을 z 에서 자른 모양의 바깥 둘레가 축에서 가장 가까운 거리"""
    g = K.D.evenodd(m.slice(z).to_polygons())
    big = max(K.D.polys(g), key=lambda p: p.area)
    return min(math.hypot(x, y) for x, y in big.exterior.coords)


def contact_ratio(da=0.0):
    """같은 두 베벨의 물림률(등가 평기어). da = 두 기어 사이가 벌어진 길이(등가 축 사이)"""
    a = 2 * RV + da
    alw = math.acos(2 * RV * math.cos(ALPHA) / a)
    return (2 * math.sqrt(RA_V ** 2 - RB_V ** 2) - a * math.sin(alw)) / (math.pi * MOD * math.cos(ALPHA))


def check():
    rows = []
    S = statics()
    # 1 자리
    ok = K.name_of(UX, UY) == H_U and K.name_of(LX, LY) == H_L and K.name_of(CX, CY) == H_C and UX == LX
    rows.append(K.row("축 자리가 뒤판 구멍 위, 두 축 사이가 구멍 격자", ok and abs(C_UL - 80.0) < 1e-9,
                      f"드럼 축 {H_U}, 아래 축 {H_L}, 멈춘 베벨을 붙잡는 꼬치 {H_C}(아래 축에서 {D_LC:.1f} mm). 두 축 사이 {C_UL:g} mm(모델 {MODEL_YU - MODEL_YL:g} mm)"))
    # 2 홈 반지름(실제 입체를 홈 가운데에서 잘라 잼) → 고무줄 단 비
    gr_d = {k: groove_r(body_drum(), GC[k]) for k in GC}
    gr_p = {"L": groove_r(body_loose(), GC["L"]), "M": groove_r(body_out(), GC["M"]), "R": groove_r(body_carrier(), GC["R"])}
    ratio = {k: gr_d[k] / gr_p[k] for k in GC}
    rows.append(K.row("드럼 홈과 풀리 홈 반지름이 같음(입체를 홈 가운데에서 잘라 잼): 고무줄 단 빠르기 1 : 1",
                      all(abs(v - 1.0) < 0.01 for v in ratio.values()) and abs(min(gr_p.values()) - R_GF) < 0.1,
                      ", ".join(f"{STATES[k]} 홈: 드럼 {gr_d[k]:.2f}·풀리 {gr_p[k]:.2f} mm(비 {ratio[k]:.3f})" for k in GC)
                      + f". 드럼과 풀리 홈이 같아서 고무줄 단은 모델처럼 1 : 1 이에요(고무줄 가운데 반지름 {RHO:g} mm, 모델 {MODEL_RP:g} mm)"))
    # 3 빠르기(셈)
    r_m_out, r_m_car = ratio["M"], ratio["M"] / 2
    r_r_car = ratio["R"]
    r_r_out = 2 * r_r_car
    rows.append(K.row("빠르기 비(셈): 가운데 홈 출력 1배·운반 0.5배, 맨 앞 홈 운반 1배·출력 2배, 맨 뒤 홈 출력 0",
                      abs(r_m_out - 1) < 0.01 and abs(r_r_out - 2) < 0.02 and abs(r_r_out / r_m_out - 2) < 0.02,
                      f"이 수가 같은 차동은 멈춘 기어 빠르기 + 출력 빠르기 = 운반 풀리 빠르기의 2배예요. 멈춘 기어는 0 이에요. 가운데 홈: 드럼 1바퀴에 출력 {r_m_out:.3f}바퀴, 운반 풀리 {r_m_car:.3f}바퀴"
                      f"(모델 설계표의 0.5). 맨 앞 홈: 운반 {r_r_car:.3f}바퀴, 출력 {r_r_out:.3f}바퀴. 두 단 빠르기 차이 {r_r_out / r_m_out:.2f}배. 맨 뒤 홈: 헐거운 풀리만 돌아 출력 0"))
    # 4 처음 위상: 물린 채 노는 범위의 가운데
    pg0 = planet_asm(0.0, PSI0)
    fpa = free_range(lambda p: _hits(a_gear(0.0), planet_asm(0.0, p)), PSI0, 10.0)
    fpc = free_range(lambda g: _hits(c_gear(g), pg0), GAM0, 10.0)
    rows.append(K.row("처음 자세에서 세 베벨이 물려 있고 이 사이 틈 가운데에 놓임",
                      fpa is not None and fpc is not None and abs((fpa[0] + fpa[1]) / 2 - PSI0) < 0.3 and abs((fpc[0] + fpc[1]) / 2 - GAM0) < 0.3,
                      (f"유성 기어를 혼자 돌려 보면 출력 베벨과 {fpa[0]:.2f}~{fpa[1]:.2f}° 사이, 멈춘 베벨을 혼자 돌려 보면 {fpc[0]:.2f}~{fpc[1]:.2f}° 사이에서 안 닿아요. "
                       f"놓은 각은 {PSI0:g}°·{GAM0:g}° 로 그 가운데예요") if fpa and fpc else "처음 자세에서 겹침"))
    # 5 맨 앞 홈(운반 풀리 구동) 속도 비를 맞물린 채 잼
    phs = [0.0, 4.0, 8.0, 12.0, 16.0, 20.0]
    aas, pss = [], []
    cg = c_gear()
    for ph in phs:
        fr = free_range(lambda p: _hits(cg, planet_asm(ph, p)), PSI0 + SGN * ph, 8.0)
        if fr is None:
            aas.append(float("nan"))
            pss.append(float("nan"))
            continue
        pm = (fr[0] + fr[1]) / 2
        pg = planet_asm(ph, pm)
        fa = free_range(lambda a: _hits(a_gear(a), pg), 2 * ph, 8.0)
        pss.append(pm)
        aas.append((fa[0] + fa[1]) / 2 if fa else float("nan"))
    good = not any(math.isnan(v) for v in aas + pss)
    sl = float(np.polyfit(phs, aas, 1)[0]) if good else float("nan")
    sp = float(np.polyfit(phs, pss, 1)[0]) if good else float("nan")
    rows.append(K.row("맞물린 채 잰 차동 비: 운반 풀리 1° 에 출력 2°(멈춘 기어를 붙잡고)", good and abs(sl - 2.0) < 0.03,
                      f"운반 각 {', '.join(f'{p:g}' for p in phs)}° 에서 유성 기어를 멈춘 베벨 사이 틈 가운데에 두고, 출력 베벨을 유성 기어 사이 틈 가운데에 두면 "
                      f"출력 각은 {', '.join(f'{a:.2f}' for a in aas)}° 예요. 기울기 {sl:.3f}(셈 2). 유성 기어는 운반 1° 에 스스로 {sp:.3f}° 돌아요"))
    # 6 한 바퀴 겹침 0(헐거움 포함)
    var = {"그대로": {}, "유성이 팔 쪽으로 0.2": dict(dr=0.2), "출력이 앞으로 0.3(코가 멈춘 베벨에 닿을 때까지)": dict(daz=0.3),
           "멈춘 베벨이 뒤로 0.3": dict(dcz=-0.3), "유성이 굴대 위에서 앞뒤 0.2": dict(pz=0.2), "유성이 굴대 위에서 옆 0.2": dict(px=0.2),
           "출력·멈춘 베벨이 꼬치 위에서 옆으로 0.2": dict(dax=0.2, dcx=-0.2)}
    n_s = 24
    worst = {}
    for nm, v in var.items():
        w = 0.0
        sgns = (1.0, -1.0) if ("pz" in v or "px" in v) else (1.0,)
        cgv = c_gear(dx=v.get("dcx", 0.0), dz=v.get("dcz", 0.0))
        for sg in sgns:
            for i in range(n_s):
                ph = 30.0 * (i + 0.5) / n_s + 360.0 / 7 * (i % 7)
                k = kin(ph, "R")
                pg = planet_asm(k["ph"], k["psi"], dr=v.get("dr", 0.0), dx=sg * v.get("px", 0.0), dz=sg * v.get("pz", 0.0))
                ag = a_gear(k["aA"], dx=v.get("dax", 0.0), dz=v.get("daz", 0.0))
                w = max(w, vol(ag ^ pg), vol(cgv ^ pg))
        worst[nm] = w
    rows.append(K.row(f"세 베벨이 한 바퀴 돌아도 겹치지 않음(유성 이 한 칸을 {n_s}곳으로 나눠 운반 풀리 한 바퀴에 흩어 봄, 헐거움 {len(var)}가지)",
                      max(worst.values()) < 1e-3,
                      " / ".join(f"{k}: {v:.4f}" for k, v in worst.items()) + " mm 세제곱(0 이면 안 겹쳐요)"))
    # 7 이 사이 틈·이끝 두께·물림률
    bl_a = (fpa[1] - fpa[0]) * DEG * RP if fpa else -1
    bl_c = (fpc[1] - fpc[0]) * DEG * RP if fpc else -1
    pa = _psi(RA_V)
    tip_heel = float(np.linalg.norm(np.array(_to3(RA_V, pa)) - np.array(_to3(RA_V, -pa))))
    tip_toe = tip_heel * S_TOE
    e0 = contact_ratio()
    e_worst = contact_ratio((0.4 + 0.2) * math.sin(DELTA))
    rows.append(K.row("이끝 두께 0.8 mm 이상, 이 사이 틈이 있음, 물림률 1 넘음(출력이 뒤로 0.4·유성이 바깥으로 0.2 밀려도)",
                      tip_toe >= TIP_MIN and bl_a > 0.2 and bl_c > 0.2 and e_worst >= 1.05,
                      f"이끝 두께(입체의 이끝 모서리 사이) 바깥 끝 {tip_heel:.2f}·꼭짓점 쪽 끝 {tip_toe:.2f} mm. 바깥 끝 피치원에서 잰 틈: 출력 쪽 {bl_a:.2f}, 멈춘 쪽 {bl_c:.2f} mm. "
                      f"물림률(한꺼번에 물린 이 쌍 수) {e0:.2f}, 가장 헐거울 때 {e_worst:.2f}"))
    # 8 고무줄 늘어남·헛돌지 않음
    eps_lo, eps_hi = BAND_L / BAND_NAT_HI - 1.0, BAND_L / BAND_NAT_LO - 1.0
    eps0 = BAND_L / BAND_NAT - 1.0
    ex = math.exp(MU_BAND * math.pi)
    k_cap = 2 * (ex - 1) / (ex + 1) * RHO
    w_out = vol(body_out()) * DENS
    w_car = (vol(body_carrier()) + vol(body_planet())) * DENS
    w_l = vol(body_loose()) * DENS
    sk_r = K.TURN_D / 2
    marg = {"R": 9e9, "M": 9e9, "L": 9e9}
    for T0 in (EA_BAND * eps_lo, EA_BAND * eps_hi):
        # 맨 앞 홈: 운반 풀리가 통 위를(상대 빠르기 1), 출력 몸통이 꼬치 위를(빠르기 2) 미끄러짐. 운반 풀리에서 본 돌림힘
        n_r = (MU_PLA * (2 * T0 + w_car) * R_BORE_R + MU_PLA * (2 * T0 + w_out + w_car) * sk_r * 2) * 1.1
        n_m = (MU_PLA * (2 * T0 + w_out + w_car) * sk_r + MU_PLA * w_car * R_BORE_R * 0.5) * 1.1
        n_l = MU_PLA * (2 * T0 + w_l) * sk_r
        cap = k_cap * T0
        marg = {"R": min(marg["R"], cap / n_r), "M": min(marg["M"], cap / n_m), "L": min(marg["L"], cap / n_l)}
    rows.append(K.row("고무줄이 팽팽하고 헛돌지 않음(끌 수 있는 돌림힘이 드는 돌림힘의 2배 이상)",
                      0.05 <= eps_lo and eps_hi <= 0.35 and min(marg.values()) >= 2.0,
                      f"걸린 길이 {BAND_L:.0f} mm 에 한 바퀴 둘레 {BAND_NAT:.0f} mm 고무줄이면 {eps0 * 100:.0f}% 늘어나요({BAND_NAT_LO / 10:g}~{BAND_NAT_HI / 10:g} cm 면 {eps_lo * 100:.0f}~{eps_hi * 100:.0f}%, "
                      f"당기는 힘 {EA_BAND * eps_lo:.2f}~{EA_BAND * eps_hi:.2f} N, N 은 힘의 단위 뉴턴). 마찰계수 {MU_BAND} 로 반 바퀴 감겼다고 보면 당기는 힘 1 N 마다 {k_cap:.1f} N·mm 를 끌어요. "
                      f"맨 앞 홈: 운반 풀리가 통 위에서(반지름 {R_BORE_R:g}), 출력 몸통이 꼬치 위에서 2배 빠르기로 미끄러지는 마찰을 셈하고 10% 더해도 여유 {marg['R']:.1f}배, "
                      f"가운데 홈 {marg['M']:.1f}배, 맨 뒤 홈 {marg['L']:.1f}배예요(늘어나는 만큼 끄는 힘과 마찰이 함께 커져 여유는 거의 같아요). "
                      f"맨 앞 홈은 다른 번호(3배)보다 여유가 작아요: 운반 풀리를 출력 베벨 기어(이끝 반지름 {TIP_R:.1f}) 위로 넘겨 끼워야 해서 도는 통을 그보다 가늘게 할 수 없어요. "
                      f"통을 반지름 {R_BORE_R:g} 에서 줄이지 못하면 마찰 돌림힘도 줄지 않아요(닿는 넓이는 상관없어요)"))
    # 9 홈 깊이·홈 사이
    d_sep = {"뒤~가운데": GC["M"] - GC["L"], "가운데~앞": GC["R"] - GC["M"]}
    rows.append(K.row("홈 깊이 2 mm 이상, 이웃한 홈 사이가 고무줄을 따로 잡음(드럼·풀리 홈 높이 같음)",
                      DEPTH >= 2.0 and min(d_sep.values()) - (GW + DEPTH) >= BAND_D + 0.5,
                      f"홈 깊이 {DEPTH:g} mm, 홈 바닥 폭 {GW:g} mm, 홈 가운데 사이 {d_sep['뒤~가운데']:.1f}·{d_sep['가운데~앞']:.1f} mm. 홈 입구({GW + DEPTH:.1f} mm) 사이 날이 "
                      f"{min(d_sep.values()) - (GW + DEPTH):.1f} mm 로 고무줄 굵기({BAND_D:g})보다 넓어서 고무줄이 두 홈에 한꺼번에 앉지 못해요. "
                      f"풀리 뒤 날 {TB:g}(가운데 풀리 {TB_M:g})·앞 날 {TF:g} mm. 홈 셋 높이 {GC['L']:.1f}·{GC['M']:.1f}·{GC['R']:.1f} mm 는 드럼과 풀리가 같아요"))
    # 10 바늘
    nd = K.prism(needle_plan(), Z_M[0], Z_M[0] + NEEDLE_T).translate((LX, LY, 0.0))
    nd_band = max(vol(nd ^ band_solid(k)) for k in GC)
    nd_gap = GC["M"] - BAND_D / 2 - (Z_M[0] + NEEDLE_T)
    rows.append(K.row("출력 바늘이 운반 풀리 밖으로 보이고 고무줄(세 자리)·꼬치에 안 닿음",
                      NEEDLE_R - R_FL >= 5.0 and nd_band < 1e-3 and nd_gap >= 1.0 and D_LC - NEEDLE_R - K.SKEWER_D / 2 > 5,
                      f"바늘 끝은 축에서 {NEEDLE_R:g} mm 로 운반 풀리 날({R_FL:g})보다 {NEEDLE_R - R_FL:g} mm 밖이에요. 바늘 앞면과 가운데 홈 고무줄 사이 {nd_gap:.1f} mm, "
                      f"고무줄 세 자리와 겹침 {nd_band:.4f}. {H_C} 꼬치까지 {D_LC - NEEDLE_R - K.SKEWER_D / 2:.1f} mm 떨어져 돌아요. 고무줄을 옮길 때 바늘을 위로 세워 두면 고무줄 곧은 줄과 안 만나요"))
    # 11 손잡이
    sweep_r = (ARM_L - K.SKEWER_D / 2, ARM_L + K.SKEWER_D / 2)
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 다른 부품보다 앞, 앞끝이 뒤판 앞 60 mm 이내, 뒤판에서 12 mm 이상 떨어짐",
                      ARM_L >= 18.0 and HANDLE_Z[1] <= 60.0 and HANDLE_Z[0] >= 12.0 and sweep_r[0] > K.RING_OD / 2 + 2 and Z_RING_U[0] - Z_DF[1] >= 0.5
                      and C_UL - ARM_L - PAD_R - NEEDLE_R > 5,
                      f"손잡이 구멍은 축에서 {ARM_L:g} mm, 손잡이 꼬치는 뒤판 앞 {HANDLE_Z[0]:g}~{HANDLE_Z[1]:g} mm(뒤판과 손가락 사이 {HANDLE_Z[0]:g} mm). "
                      f"위 축 꼬치 앞끝 {SK_U_Z[1]:g}·고리 {Z_RING_U[1]:g} mm 는 손잡이 꼬치가 도는 길(반지름 {sweep_r[0]:.1f}~{sweep_r[1]:.1f}) 안쪽이라 안 닿아요. 팔 앞면과 고리 사이 {Z_RING_U[0] - Z_DF[1]:g} mm. "
                      f"팔 끝(반지름 {ARM_L + PAD_R:g})과 아래 바늘 끝 사이 {C_UL - ARM_L - PAD_R - NEEDLE_R:.1f} mm"))
    hv = vol(body_drum() ^ handle_solid(0.0).translate((-UX, -UY, 0.0)))
    rows.append(K.row("손잡이 꼬치가 드럼 팔 구멍에 막힘없이 들어가 팔 뒤에서 멈춤", hv < 1e-3 and K.FIT_D > K.SKEWER_D,
                      f"손잡이 꼬치와 드럼이 겹친 곳 {hv:.4f}(0 이면 구멍이 열려 있어요). 구멍 지름 {K.FIT_D}, 깊이 {Z_DF[1] - Z_DF[0]:g} mm, 바닥은 드럼 몸통이에요"))
    # 12 꼬치
    lens_ok = all(s["len"] % 5 == 0 for s in SKEWERS)
    over = {H_L: SK_L_Z[1] - Z_RING_L1[1], H_U: SK_U_Z[1] - Z_RING_U[1], H_C: SK_C_Z[1] - C_DISC[1]}
    cant = max(SK_L_Z[1], SK_C_Z[1], SK_U_Z[1])
    rows.append(K.row("꼬치 길이 5 mm 단위, 외팔 60 mm 이내, 고리·부품 앞으로 나옴",
                      lens_ok and cant <= 60.0 and min(over.values()) >= 0.5,
                      f"{H_L} {SK_L_LEN} mm 앞끝 {SK_L_Z[1]:g}, {H_C} {SK_C_LEN} mm 앞끝 {SK_C_Z[1]:g}, {H_U} {SK_U_LEN} mm 앞끝 {SK_U_Z[1]:g} mm(외팔 가장 긴 것 {cant:g} mm 로 권장 40 mm 보다 길어요: "
                      f"풀리 셋과 베벨 셋이 앞뒤로 쌓여서예요). 고리·팔 앞으로 나온 길이 " + ", ".join(f"{k} {v:.1f}" for k, v in over.items()) + " mm"))
    # 13 층
    gaps = {"뒤 고리~헐거운": Z_L[0] - Z_RING_L0[1], "헐거운~가운데": Z_M[0] - Z_L[1], "가운데~운반": Z_R[0] - Z_M[1],
            "운반 앞면~출력 베벨": Z_HT - Z_R[1], "코~멈춘 베벨 돋을": C_BOSS0 - NOSE_END, "유성 이끝~멈춘 베벨 판": C_DISC[0] - (ZO + TIP_R),
            "멈춘 베벨~앞 고리": Z_RING_L1[0] - C_DISC[1], "유성 뒷면~팔": ARM_IN - P_BACK, "드럼 뒤~뒤판": Z_DB[0],
            "통 끝~출력 베벨 뒷원뿔": TUBE_BACK * math.sin(DELTA), "운반 팔 앞끝~멈춘 베벨 판": C_DISC[0] - ARM_Z1}
    rows.append(K.row("앞뒤 쌓기 틈 0.2 mm 이상", min(gaps.values()) >= 0.2 - 1e-9,
                      ", ".join(f"{k} {v:.2f}" for k, v in gaps.items()) + " mm"))
    # 14 입체 겹침(여러 자세·세 자리)
    worst_v, where = 0.0, ""
    poses = [(st, th) for st in ("M", "R", "L") for th in (7.0, 41.0, 97.0, 173.0, 251.0, 329.0)]
    for st, th in poses:
        mv = movers(th, st)
        mv["고무줄"] = band_solid(st, BAND_D - 0.1)
        names = list(mv)
        for i, nm in enumerate(names):
            for other, mo in list(S.items()) + [(n2, mv[n2]) for n2 in names[i + 1:]]:
                if not _bb_overlap(mv[nm], mo):
                    continue
                v = vol(mv[nm] ^ mo)
                if v > worst_v:
                    worst_v, where = v, f"{nm}와 {other}, {STATES[st]} 홈, 드럼 {th:g}°"
    rows.append(K.row(f"부품 겹침 0 ({len(poses)}자세: 고무줄 세 자리마다 6각, 꼬치·고리·뒤판·바닥판·고무줄·맞물림 포함)", worst_v < 0.5,
                      f"가장 큰 겹침 {worst_v:.3f} mm 세제곱" + (f"({where})" if worst_v >= 0.05 else "")))
    # 14-2 고무줄 옮기기: 날 위로 들어 앞뒤로 옮기는 길(드럼·아래 풀리 함께)이 막히지 않음
    sweeps = {"가운데와 맨 앞 사이": band_move(GC["M"], GC["R"]), "가운데와 맨 뒤 사이": band_move(GC["L"], GC["M"])}
    worst_t, wt_where = 0.0, ""
    n_pose = 0
    for th_c in (0.0, 180.0):            # 바늘이 위(출력 0°)이면 운반 풀리는 0° 또는 180°(출력 = 운반의 2배)
        k = kin(th_c, "R")
        for th_d in (0.0, 90.0, 180.0, 270.0):
            n_pose += 1
            parts = dict(S)
            parts.update(드럼=drum_asm(th_d), 손잡이=handle_solid(th_d), 헐거운풀리=loose_asm(th_d), 출력몸통=out_asm(k["aA"]),
                         운반풀리=carrier_asm(k["ph"]), 유성=planet_asm(k["ph"], k["psi"]))
            for mk, sw in sweeps.items():
                for pn, pm in parts.items():
                    if not _bb_overlap(sw, pm):
                        continue
                    v = vol(sw ^ pm)
                    if v > worst_t:
                        worst_t, wt_where = v, f"{mk}, {pn}"
    sw_back = sweeps["가운데와 맨 뒤 사이"]
    free = lambda a: not _hits(sw_back, out_asm(a))
    a_hi = next((a for a in range(5, 181, 5) if not free(a)), 180) - 5
    a_lo = next((a for a in range(5, 181, 5) if not free(-a)), 180) - 5
    down_v = vol(sw_back ^ out_asm(180.0))
    rows.append(K.row("고무줄을 날 위로 들어 다른 홈으로 옮길 수 있음(손잡이를 멈추고 바늘을 위로 세운 자세)",
                      worst_t < 1e-3 and min(a_lo, a_hi) >= 20,
                      f"고무줄을 날보다 0.1 mm 높이(반지름 {R_LIFT:.1f}) 들어 드럼과 아래 풀리에서 함께 앞뒤로 옮기는 길을 입체로 만들어, "
                      f"운반 풀리 {n_pose // 4}가지 각·드럼 {4}가지 각에서 모든 부품·꼬치와 겹침을 쟀어요: 가장 큰 겹침 {worst_t:.4f} mm 세제곱"
                      + (f"({wt_where})" if worst_t >= 1e-3 else "") + ". 운반 풀리 팔·유성 기어·멈춘 베벨 팔은 모두 맨 앞 홈보다 앞에 있어서 길을 막지 않아요. "
                      f"가운데 홈과 맨 뒤 홈 사이에는 출력 바늘이 있어요. 바늘이 위에서 왼쪽 {a_lo}°·오른쪽 {a_hi}° 안이면 고무줄 두 가닥 사이로 들어가 막지 않고, "
                      f"바늘이 아래를 보면 고무줄 길과 {down_v:.0f} mm 세제곱 겹쳐요. 그래서 옮기기 전에 바늘을 위로 세워요"))
    # 14-3 유성 기어가 굴대에서 빠지지 않음
    f_in = lambda d: _hits(a_gear(0.0), planet_asm(0.0, PSI0, dr=-d)) or _hits(c_gear(), planet_asm(0.0, PSI0, dr=-d))
    f_out = lambda d: _hits(carrier_asm(0.0), planet_asm(0.0, PSI0, dr=d))
    t_in, t_out = _edge(f_in, 0.0, 1.0, 5.0), _edge(f_out, 0.0, 1.0, 3.0)
    engage = P_BACK - ARB_END
    rows.append(K.row("유성 기어가 굴대에서 빠지지 않음(바깥은 팔, 안쪽은 두 베벨 기어가 막음)",
                      t_in < 1.0 and t_out < 0.5 and engage - t_in >= 4.0,
                      f"유성 기어를 굴대를 따라 축 쪽으로 밀면 {t_in:.2f} mm 가서 출력 베벨·멈춘 베벨 이에 닿고, 바깥으로 밀면 {t_out:.2f} mm 가서 팔에 닿아요. "
                      f"굴대는 유성 구멍에 {engage:.1f} mm 들어가 있어서, 가장 많이 밀려도 {engage - t_in:.1f} mm 가 남아요"))
    # 14-4 멈춘 베벨 팔·꼬치가 받는 힘(고무줄이 미끄러지기 직전, 가장 센 힘)
    t_max = EA_BAND * (BAND_L / BAND_NAT_LO - 1.0)
    tq_car = 2 * (math.exp(MU_BAND * math.pi) - 1) / (math.exp(MU_BAND * math.pi) + 1) * RHO * t_max
    f_g3 = tq_car / 2 / D_LC
    tc = C_DISC[1] - C_DISC[0]
    s_arm = f_g3 * (D_LC - C_DISC_R) / (tc * C_ARM_W ** 2 / 6)
    z_c = (C_DISC[0] + C_DISC[1]) / 2
    s_g3 = f_g3 * z_c / (math.pi * K.SKEWER_D ** 3 / 32)
    s_k4 = 2 * t_max * GC["R"] / (math.pi * K.SKEWER_D ** 3 / 32)
    rows.append(K.row("멈춘 베벨 팔·꼬치가 받는 힘이 작음(고무줄이 미끄러지기 직전의 가장 센 힘으로 셈)",
                      s_arm < 5.0 and s_g3 < 10.0 and s_k4 < 10.0 and tc >= K.MIN_WALL,
                      f"운반 풀리를 돌리는 힘이 가장 셀 때 {tq_car:.0f} N·mm, 멈춘 베벨은 그 절반을 받고 {H_C} 꼬치에 {f_g3:.2f} N 으로 기대요. "
                      f"팔(폭 {C_ARM_W:g}, 두께 {tc:g} mm) 뿌리에 드는 힘은 1 제곱밀리미터당 {s_arm:.2f} N(PLA 가 견디는 것의 1/10 보다 작음), "
                      f"{H_C} 꼬치 뿌리는 1 제곱밀리미터당 {s_g3:.1f} N, 고무줄이 맨 앞 홈에서 당기는 {H_L} 꼬치 뿌리는 {s_k4:.1f} N 이에요(대나무는 100 N 쯤 견뎌요)"))
    # 15 꼬치가 구멍에 들어감(따로 잼)
    fits = {"아래 축 꼬치와 헐거운 풀리": vol(S["꼬치K4"] ^ loose_asm(0.0)), "아래 축 꼬치와 출력 몸통": vol(S["꼬치K4"] ^ out_asm(0.0)),
            "아래 축 꼬치와 멈춘 베벨": vol(S["꼬치K4"] ^ S["셋째베벨"]), f"{H_C} 꼬치와 멈춘 베벨 팔": vol(S["꼬치G3"] ^ S["셋째베벨"]),
            "위 축 꼬치와 드럼": vol(S["꼬치K12"] ^ drum_asm(0.0)), "유성 굴대와 유성 구멍": vol(carrier_asm(0.0) ^ planet_asm(0.0, PSI0)),
            "출력 통과 운반 풀리 구멍": vol(out_asm(0.0) ^ carrier_asm(0.0))}
    rows.append(K.row("꼬치·굴대·통이 구멍을 막힘없이 지남(합치기 전에 따로 잼), 구멍 여유",
                      max(fits.values()) < 1e-3 and abs(PLAY - 0.2) < 1e-9 and K.FIT_D > K.SKEWER_D and abs((ARB_BORE - ARB_D) / 2 - 0.2) < 1e-9
                      and abs(R_BORE_R - TUBE_R - 0.2) < 1e-9,
                      ", ".join(f"{k} {v:.4f}" for k, v in fits.items()) + f". 도는 구멍 지름 {K.TURN_D}, 꼭 끼는 구멍 {K.FIT_D}(꼬치 {K.SKEWER_D}), "
                      f"굴대 {ARB_D:g}·구멍 {ARB_BORE:g}, 통 {2 * TUBE_R:g}·구멍 {2 * R_BORE_R:g}"))
    # 16 조립 순서
    k0 = kin(0.0, "M")
    order = [("뒤 고리", S["K4뒤고리"], [0.0]),
             ("헐거운 풀리", loose_asm(0.0), list(np.arange(Z_L[0], Z_L[1], 1.0))),
             ("출력 몸통", out_asm(k0["aA"]), list(np.arange(Z_M[0], NOSE_END, 1.0))),
             ("고무줄(출력 몸통 홈)", band_hang(), None),
             ("운반 풀리와 유성", carrier_asm(k0["ph"]) + planet_asm(k0["ph"], k0["psi"]), list(np.arange(Z_R[0], ARM_Z1, 0.5))),
             ("멈춘 베벨", S["셋째베벨"], list(np.arange(ZO + 6.0, C_DISC[1], 0.5))),
             ("앞 고리", S["K4앞고리"], [Z_RING_L1[0]]),
             ("드럼", drum_asm(0.0), list(np.arange(Z_DB[0], Z_DF[1], 1.0))),
             ("위 고리", S["K12앞고리"], [Z_RING_U[0]]),
             ("손잡이", handle_solid(0.0), [HANDLE_Z[0]])]
    placed = [("꼬치K4", S["꼬치K4"]), ("꼬치K12", S["꼬치K12"]), ("꼬치G3", S["꼬치G3"]), ("뒤판", S["뒤판"])]
    worst_a, wh = 0.0, ""
    for nm, m, zs in order:
        if zs is not None:
            sw = sweep_front(m, zs)
            for pn, pm in placed:
                if not _bb_overlap(sw, pm):
                    continue
                v = vol(sw ^ pm)
                if v > worst_a:
                    worst_a, wh = v, f"{nm}을 끼울 때 {pn}"
        placed.append((nm, m))
    r_arm = ARM_L + PAD_R + BAND_D / 2
    r_lo = R_FL + BAND_D / 2
    phi = math.asin((r_lo - r_arm) / C_UL)
    l_inst = 2 * C_UL * math.cos(phi) + r_arm * (math.pi + 2 * phi) + r_lo * (math.pi - 2 * phi)
    st_inst = l_inst / BAND_NAT_LO - 1.0
    rows.append(K.row(f"조립 순서({len(order)}단계): 부품을 앞에서 밀어 넣는 길에 먼저 끼운 것이 없음, 고무줄을 손잡이 팔 위로 넘길 수 있음",
                      worst_a < 0.5 and st_inst < 0.8,
                      f"가장 큰 막힘 {worst_a:.3f} mm 세제곱" + (f"({wh})" if worst_a >= 0.05 else "") + " (차례: " + ", ".join(o[0] for o in order)
                      + f"). 고무줄은 운반 풀리보다 먼저 출력 몸통 홈에 걸어 둬요(나중엔 멈춘 베벨 팔이 길을 막아요). 드럼 쪽은 손잡이 팔 끝(반지름 {ARM_L + PAD_R:g})을 감싸면 {l_inst:.0f} mm, "
                      f"가장 짧은 고무줄도 {st_inst * 100:.0f}% 만 늘어나 넘길 수 있어요"))
    # 17 살 두께
    walls = {"풀리 뒤 날": TB, "가운데 풀리 뒤 날": TB_M, "바늘": NEEDLE_T, "풀리 홈 바닥 아래 테": R_GF - WIN_P, "풀리 바퀴살": SPOKE_W, "풀리 허브": HUB_P - K.TURN_D / 2, "가운데 풀리 창 바깥": R_GF - M_WIN[1],
             "통 벽": TUBE_R - TUBE_IN, "출력 허브": HUB_OUT - K.TURN_D / 2, "코": NOSE_R - K.TURN_D / 2, "운반 풀리 창 안쪽": R_WIN[0] - R_BORE_R, "운반 풀리 창 바깥": R_GF - R_WIN[1],
             "운반 팔": ARM_OUT - ARM_IN, "유성 허브": P_HUB_R - ARB_BORE / 2, "멈춘 베벨 판": C_DISC[1] - C_DISC[0],
             "붙잡는 팔 끝 구멍 둘레": C_PAD_R - K.FIT_D / 2, "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2}
    one = {p["file"]: len(K.D.polys(K.D.man_project(p["make"]()))) == 1 for p in PARTS}
    rows.append(K.row("살 두께 2 mm 이상(풀리 날·바늘 포함), 부품마다 한 덩어리",
                      min(walls.values()) >= K.MIN_WALL - 1e-9 and all(one.values()),
                      ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + " mm"))
    # 18 무대 안
    ys = (LY - NEEDLE_R, CY - C_PAD_R, UY + ARM_L + PAD_R)
    rows.append(K.row("모든 부품이 뒤판 안·바닥판 위", min(ys[:2]) - K.BASE_TOP >= 5 and ys[2] <= K.BOARD_Y[1] - 3 and CX - C_PAD_R > K.BOARD_X[0] + 5,
                      f"바늘 아래 끝 {ys[0]:g}, 붙잡는 팔 아래 끝 {ys[1]:g}(바닥판 윗면 {K.BASE_TOP:g}), 손잡이 팔 위 끝 {ys[2]:g}(뒤판 위 {K.BOARD_Y[1]:g}) mm"))
    # 19 STL 물샐틈없음·출력판
    wt, bed = {}, {}
    for p in PARTS:
        m = p["make"]()
        wt[p["file"]] = _watertight(m)
        bb = m.bounding_box()
        bed[p["file"]] = abs(bb[2]) < 1e-6 and bb[3] - bb[0] <= K.BED and bb[4] - bb[1] <= K.BED
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 바닥이 출력판 위, 256 mm 안", all(wt.values()) and all(bed.values()),
                      ", ".join(f"{p['label'].split('(')[0].split(':')[0]} {'예' if wt[p['file']] and bed[p['file']] else '아니오'}" for p in PARTS)))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0). 이 파일 입체가 이미 그 좌표."""
    st = statics()
    k0 = kin(0.0, "M")
    hang = band_hang()
    upper = band_solid("M") ^ bx(-40, 40, LY + 0.01, 200, -10, 80)
    return dict(
        turn=0,
        view=dict(az=-28, el=16, zoom=1.1),
        steps=[
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: {SK_L_LEN} mm, {SK_C_LEN} mm, {SK_U_LEN} mm, {HANDLE_LEN} mm 1개씩이에요.", add=[]),
            dict(text=f"{H_L} 에 {SK_L_LEN} mm, {H_C} 에 {SK_C_LEN} mm, {H_U} 에 {SK_U_LEN} mm 꼬치를 뒤에서 꽂아요. 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 해요. "
                      f"{H_L} 꼬치에 얇은 고리를 뒤판까지 밀어요.",
                 add=[dict(kind="skewer", len=SK_L_LEN, at=H_L, solid=st["꼬치K4"]), dict(kind="skewer", len=SK_C_LEN, at=H_C, solid=st["꼬치G3"]),
                      dict(kind="skewer", len=SK_U_LEN, at=H_U, solid=st["꼬치K12"]), dict(kind="ring", t=2, solid=st["K4뒤고리"])]),
            dict(text=f"{H_L} 꼬치에 헐거운 풀리(곧은 날이 뒤)를 끼우고, 출력 몸통(바늘이 뒤, 베벨 기어가 앞)을 끼워요.",
                 add=[dict(kind="print", file="061-pulley-loose.stl", solid=loose_asm(0.0)), dict(kind="print", file="061-output.stl", solid=out_asm(k0["aA"]))]),
            dict(text="고무줄을 출력 몸통 풀리 홈(가운데 홈)에 걸어 위로 늘어뜨려 둬요. 나중에는 앞쪽 부품이 길을 막아서 지금 걸어요.",
                 add=[dict(kind="buy", label="둥근 고무줄(굵기 2 mm, 한 바퀴 둘레 약 25 cm)", solid=hang)]),
            dict(text="유성 베벨 기어를 운반 풀리 팔의 굴대에 끼워요(이가 축 쪽). 운반 풀리를 출력 몸통의 굵은 통에 앞에서 끼우며, 유성 기어 이를 출력 베벨 이 사이에 맞춰 밀어요.",
                 add=[dict(kind="print", file="061-carrier.stl", solid=carrier_asm(k0["ph"])), dict(kind="print", file="061-planet.stl", solid=planet_asm(k0["ph"], k0["psi"]))]),
            dict(text=f"멈춘 베벨 기어를 {H_L} 꼬치와 {H_C} 꼬치에 함께 끼워요. 이가 유성 기어 이 사이에 들어가게 맞추며 밀고, {H_L} 꼬치 앞에 얇은 고리를 끼워요.",
                 add=[dict(kind="print", file="061-fixed.stl", solid=st["셋째베벨"]), dict(kind="ring", t=2, solid=st["K4앞고리"])]),
            dict(text=f"{H_U} 꼬치에 드럼을 끼워요(손잡이 팔이 앞). 앞에 얇은 고리를 끼우고, 팔 끝 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 막힐 때까지 꽂아요.",
                 add=[dict(kind="print", file="061-drum.stl", solid=drum_asm(0.0)), dict(kind="ring", t=2, solid=st["K12앞고리"]),
                      dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=handle_solid(0.0))]),
            dict(text="늘어뜨린 고무줄 위쪽을 늘려 손잡이 팔 위로 넘기고, 드럼 가운데 홈에 앉혀요. 팽팽하게 걸려야 해요.",
                 add=[dict(kind="buy", label="4단계에 건 고무줄의 위쪽", solid=upper)]),
            dict(text="손잡이를 돌려요. 가운데 홈이면 바늘이 손잡이와 같은 빠르기(1배)예요. 빠르기를 바꿀 때는 손잡이를 멈추고 바늘이 위를 가리키게 한 뒤(바늘이 고무줄 두 가닥 사이로 와요), "
                      "고무줄을 날 위로 들어 드럼과 아래 풀리 모두 같은 자리 홈으로 옮겨요. 맨 앞 홈이면 바늘이 2배, 맨 뒤 홈이면 바늘이 멈춰요.", add=[]),
        ])
