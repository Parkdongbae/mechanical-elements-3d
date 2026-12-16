# 062 가변 두 단 속도 (구멍판·출력만으로) — 차동 베벨 기어에 고무줄을 옮겨 걸고 엇걸어서, 같은 손잡이 속도로 출력이 느려지거나(1 배) 빨라져요(3/2 배, 5/2 배).
# 따라 만든 3D 모델: src/mm507/models/m062.ts, 설계표: docs/mm507-sheets/062.md
#
# 모델: 위 축 = 큰 드럼 + 지름이 절반인 작은 풀리. 아래 축 = 풀리 M(베벨 A 가 붙음), 풀리 R(운반: 유성 베벨 P 를 실음), 넷째 풀리(베벨 C 가 붙음).
#   큰 벨트: 큰 드럼 ↔ M 또는 R(옮겨 걺). 작은 벨트: 작은 풀리 ↔ 넷째 풀리(열린 것 = 같은 방향, 엇걸이 = 반대 방향).
#   베벨 셋(A–P–C)은 차동: 항상 αA + αC = 2φ (A, C, 운반 풀리의 각).
#     M 에 걸면 단순(1 배), R 에 열린 작은 벨트 = 2 − 1/2 = 3/2 배(뺄셈), R 에 엇걸이 = 2 + 1/2 = 5/2 배(덧셈).
# 여기서는 같은 원리·같은 부품 구성(큰 드럼+작은 풀리, 풀리 M·R·넷째, 베벨 셋, 큰 벨트·작은 벨트)을 구멍판 위에 세로 꼬치 둘로 만들었어요.
#   꼬치는 돌지 않으니 모델의 가로 축 둘을 뒤판에 수직인 꼬치 둘(위 K13, 아래 K5)로 바꾸고 풀리를 앞뒤로 쌓았어요.
#   · 아래 꼬치: [넷째 몸통(풀리 + 베벨 C)] · [운반 링(풀리 R + 유성 핀)] · [M 몸통(풀리 M + 베벨 A)] 셋이 헐렁하게 돌고, 유성 베벨은 운반 링의 핀에 걸려요.
#   · 위 꼬치: [원동 몸통(작은 풀리 + 큰 드럼 + 손잡이)] 한 몸.
#   모델에서 아무 데도 걸리지 않고 늘 서 있는 풀리 L 은 빼요(simplify).
#
# 층(뒤판 앞면 = 0, 앞으로 +, mm)
#   아래 꼬치(K5): 넷째 몸통 0~9(풀리), 베벨 C 꼭짓점 쪽 · 운반 링 9.5~31.3(풀리 R 19.3~28.3) · M 몸통 풀리 31.8~40.8(베벨 A 가 뒤쪽을 봄) · 고리
#   위 꼬치(K13): 작은 풀리 0~9, 목, 큰 드럼 19.3~40.8(홈 둘: R 과 M 높이), 손잡이 팔 앞면 40.8
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 62
NAME = "가변 두 단 속도"
MODEL = "m062"

DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_U, H_L = "K13", "K5"                          # 위 꼬치(드럼) · 아래 꼬치(차동) 구멍
UX, UY = K.hole(H_U)                            # (0, 140)
LX, LY = K.hole(H_L)                            # (0, 60)
C_UL = UY - LY                                  # 두 축 사이 80 mm(구멍 8칸). 모델 1.55 단위 = 77.5 mm

# ═════════════════ 3D 모델 값 ═════════════════
MODEL_R = 0.38 * K.UNIT                         # 19 mm: 드럼·M·R·넷째 풀리 반지름(모델)
MODEL_RS = 0.19 * K.UNIT                        # 9.5 mm: 작은 풀리 반지름(모델, 드럼의 절반)
MODEL_UL = 1.55 * K.UNIT                       # 77.5 mm: 위·아래 축 사이(모델 2.5 − 0.95)
MODEL_RP = 0.2 * K.UNIT                         # 10 mm: 베벨 피치 반지름

# ═════════════════ 풀리(V 홈, 둥근 고무줄 Ø2) ═════════════════
RO = 30.0                                       # 큰 풀리 바깥 반지름
DEPTH, GW = 2.0, 1.0                            # 홈 깊이, 홈 바닥 폭
RB = RO - DEPTH                                 # 홈 바닥 반지름 28
BAND_D = 2.0                                    # 둥근 고무줄 굵기
BAND_MIN, BAND_MAX = 1.5, 2.0                   # 쓸 수 있는 고무줄 굵기
PW = 9.0                                        # 풀리 폭(홈 입구 5 + 날 2 + 2)


def seat(rb, d=BAND_D):
    """V 홈(45°)에 얹힌 둥근 줄 가운데 반지름"""
    return rb - GW / 2 + d / 2 * math.sqrt(2)


RHO = seat(RB)                                  # 큰 풀리 위 고무줄 경로 반지름 28.91

# ── 작은 고무줄 홈(뒤 풀리·작은 풀리): 바닥이 평평하고 넓은 홈 ──
#   작은 고무줄은 꼬아(엇걸어) 걸기도 해요. 엇걸린 두 가닥이 가운데에서 서로 스치지 않게(057 과 같이) 홈 바닥을 넓혀
#   한 가닥은 홈 앞쪽, 다른 가닥은 홈 뒤쪽에 비켜 앉게 해요.
GW_X, DEPTH_X = 4.5, 2.5                        # 넓은 홈 바닥 폭, 깊이
L_D = 0.5                                       # 작은 풀리 뒤 날의 평평한 끝(그 안쪽은 45° 비탈: 거꾸로 뽑으니 받침 없이 뽑히게)
ZG_X = (L_D + DEPTH_X, L_D + DEPTH_X + GW_X)    # 넓은 홈 바닥의 앞뒤 범위(두 풀리 같은 높이) 3.0~7.5
PW_C = ZG_X[1] + DEPTH_X + 2.0                  # 뒤 풀리 폭: 뒤 날 3(곧은 벽) + 바닥 4.5 + 비탈 2.5 + 앞 날 2 = 12
PW_S = ZG_X[1] + 2.0                            # 작은 풀리 폭: 비탈 날 + 바닥 + 곧은 벽 + 앞 날 2 = 9.5
RB_X = RO - DEPTH_X                             # 뒤 풀리 홈 바닥 반지름 27.5
RHO_C = RB_X + BAND_D / 2                       # 뒤 풀리 위 작은 고무줄 경로 반지름(평평한 바닥에 얹힘) 28.5
RHO_S = RHO_C / 2                               # 작은 풀리 위 경로 반지름(모델: 뒤 풀리의 절반) 14.25
RB_S = RHO_S - BAND_D / 2                       # 작은 풀리 홈 바닥 반지름
RO_S = RB_S + DEPTH_X                           # 작은 풀리 바깥 반지름
X_LIFT = (GW_X - BAND_D) / 2                    # 엇걸린 두 가닥이 홈 가운데에서 앞뒤로 비켜 앉는 거리 1.25

# ═════════════════ 베벨(마이터, 이 16개) — 025 에서 베껴 씀 ═════════════════
ZT = 16
MOD = 1.8
RP = ZT * MOD / 2                               # 피치 반지름 14.4(모델 10)
DELTA = 45.0 * DEG
AO = RP / math.sin(DELTA)
FACE = 6.5                                      # 이 폭(원뿔 모선 방향)
S_TOE = (AO - FACE) / AO
ALPHA = 20.0 * DEG
ADD = 0.85 * MOD
DED = 1.25 * MOD
BL = 0.30
RV = RP / math.cos(DELTA)
WQ = RP / math.tan(DELTA) + RP * math.tan(DELTA)
W_B = 17.4                                      # 기어 뒷면(꼭짓점에서)
RB_V = RV * math.cos(ALPHA)
RA_V = RV + ADD
RF_V = RV - DED
STEP_V = 2 * math.pi * math.cos(DELTA) / ZT
TIP_MIN = 0.8

# ═════════════════ 층(z) ═════════════════
WEB_T = 3.0                                     # 앞 몸통 앞판 두께
WEB_TC = 4.7                                    # 뒤 몸통 뒷판 두께(넓은 홈 때문에 뒤 풀리가 넓어진 만큼 베벨을 앞으로)
Z_C_WEB = (0.0, WEB_TC)                         # 넷째 몸통 뒷판
Z_C_RIM = (0.0, PW_C)                           # 넷째 풀리
Z_O = WEB_TC + W_B                              # 베벨 꼭짓점 높이(앞뒤) 22.1
Z_A_CAP = Z_O + W_B                             # 베벨 A 뒷면 37.8
Z_A_WEB = (Z_A_CAP, Z_A_CAP + WEB_T)            # M 몸통 뒷판 37.8~40.8
Z_A_RIM = (Z_A_WEB[1] - PW, Z_A_WEB[1])         # M 풀리 31.8~40.8
LIP_L, LIP_RI, LIP_RO = 2.5, 22.5, 24.5         # 몸통 풀리 안쪽 턱(운반 링 끝에 들어가 링을 가운데에 잡아요)
Z_RING = (PW_C + 0.5, Z_A_RIM[0] - 0.5)         # 운반 링 12.5~33
Z_R_RIM = (Z_RING[1] - 3.0 - PW, Z_RING[1] - 3.0)   # 운반 풀리 R 19.3~28.3
R_RIM_CONE = 3.0                                # 풀리 R 뒤쪽 45° 비탈 높이
RING_RI, RING_RO = 22.0, 27.0                   # 운반 링 속·겉 반지름(풀리 아닌 곳)
CB_R, CB_L = 24.8, 3.0                          # 링 끝 안쪽 턱 자리(반지름, 깊이)
GROOVE_C = {"C": (ZG_X[0] + ZG_X[1]) / 2, "R": (Z_R_RIM[0] + Z_R_RIM[1]) / 2, "M": (Z_A_RIM[0] + Z_A_RIM[1]) / 2}
Z_DRUM = (Z_R_RIM[0], Z_A_RIM[1])               # 위 큰 드럼 19.3~40.8
Z_SMALL = (0.0, PW_S)                           # 위 작은 풀리
NECK_R = 7.5
DRUM_RI = 24.0                                  # 드럼 속 반지름
DRUM_WEB_T = 6.0                                # 드럼 앞판 두께
Z_DWEB = (Z_DRUM[1] - DRUM_WEB_T, Z_DRUM[1])    # 34.8~40.8
HANDLE_R = 18.5                                 # 손잡이 꼬치 구멍이 축에서 떨어진 거리
HANDLE_LEN = 20
HOLE_DEPTH = 4.0                                # 손잡이 구멍 깊이(앞판 6 mm 중)
HANDLE_Z0 = Z_DRUM[1] - HOLE_DEPTH              # 36.8
HANDLE_Z1 = HANDLE_Z0 + HANDLE_LEN              # 56.8
RING_T = 2.0
Z_RING_L = (Z_A_WEB[1] + 0.5, Z_A_WEB[1] + 0.5 + RING_T)     # 아래 꼬치 앞 고리 41.3~43.3
Z_RING_U = (Z_DRUM[1] + 0.5, Z_DRUM[1] + 0.5 + RING_T)       # 위 꼬치 앞 고리
SK_BACK = 2.0
SK_LEN = 55                                     # 꼬치 길이: 뒤판 6 + 앞으로 47 + 뒤로 2
SK_Z = (-K.BOARD_T - SK_BACK, SK_LEN - K.BOARD_T - SK_BACK)   # (-8, 47)

# ═════════════════ 유성 핀 ═════════════════
PIN_D = 5.8                                     # 핀 지름(운반 링과 한 몸)
BORE_D = 6.4                                    # 유성 가운데 구멍(한쪽 0.3)
BOSS_R = 5.0                                    # 핀 뿌리 돋을 반지름
BOSS_GAP = 0.5                                  # 유성 뒷면과 돋을 면 사이
Y_BOSS = W_B + BOSS_GAP                         # 돋을 면(축에서 17.9)
PIN_TIP = 10.0                                  # 핀 끝(축에서)
TOE_W = None                                    # (아래에서 잰 값)


def vol(m):
    return float(m.volume())


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl(r, z0, z1, seg=96):
    return mf.Manifold.cylinder(z1 - z0, r, circular_segments=seg).translate((0, 0, z0))


def rev(pts, seg=160):
    return mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in pts]]), seg)


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n)


# ═════════════════ 베벨 이(025 에서 베껴 씀) ═════════════════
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
    """이가 난 원뿔대(꼭짓점 쪽 끝 ~ 뒷원뿔), 가운데까지 꽉 참. 기어 좌표: 축 +w, 꼭짓점이 원점"""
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


def _core_fill():
    """꼭짓점 쪽 끝의 원뿔 오목(이 만드는 도형이 남기는 빈 곳)을 메우는 원뿔 — 이뿌리 원뿔(반지름 0.8 w)보다 0.4 안쪽"""
    w0 = 10.0
    k = RF_V * math.cos(DELTA) / (WQ - RF_V * math.sin(DELTA))        # 이뿌리 원뿔 기울기
    r0 = k * w0 - 0.4
    w1 = (WQ - 0.2 + 0.4) / (1.0 + k)                                  # 이뿌리 원뿔 안쪽 선과 뒷원뿔 안쪽 선이 만나는 곳
    r1 = k * w1 - 0.4
    return rev([(0.0, w0), (r0, w0), (r1, w1), (0.0, WQ - 0.2)], 127)      # 127 쪽: 이 수(16)와 겹치는 각이 없게


@lru_cache(None)
def bevel_local(extra=0.0):
    """베벨 하나(기어 좌표): w ≤ W_B + extra 로 자름(뒷면 평평). extra 는 몸통 뒷판 속으로 파고드는 양"""
    return (tooth_body() + _core_fill()) ^ cyl(40.0, -1.0, W_B + extra)


def toe_w():
    return float(tooth_body().bounding_box()[2])


TOE_W = toe_w()


# ═════════════════ 조립 입체(축이 원점, z = 뒤판 앞면에서 앞으로) ═════════════════
def groove_pts(centers, ro, rb, z_from, z_to):
    """바깥 둘레 점(z 가 커지는 쪽으로): V 홈들"""
    pts = []
    for c in centers:
        pts += [(ro, c - GW / 2 - DEPTH), (rb, c - GW / 2), (rb, c + GW / 2), (ro, c + GW / 2 + DEPTH)]
    return pts


def wide_groove_rear():
    """뒤 풀리의 넓은 홈(바깥 둘레 점, z 가 커지는 쪽으로): 뒤 날 곧은 벽 + 평평한 바닥 + 앞 45° 비탈(뒷면이 바닥이라 받침 없이 뽑혀요)"""
    return [(RO, ZG_X[0]), (RB_X, ZG_X[0]), (RB_X, ZG_X[1]), (RO, ZG_X[1] + DEPTH_X)]


def cup_solid(z0, z1, centers, web, lip, ri=LIP_RI, gpts=None):
    """풀리 테 + 뒷판(한 번에 돌려 만듦). 바깥에 V 홈(gpts 를 주면 그 홈), 안쪽 반지름 ri. web = 뒷판의 (z0, z1), lip = 'front'(z1 쪽)·'rear'(z0 쪽) 으로 얇은 턱(반지름 LIP_RI~LIP_RO)"""
    pts = [(0.0, z0), (RO, z0)] + (gpts if gpts is not None else groove_pts(centers, RO, RB, z0, z1)) + [(RO, z1)]
    if lip == "front":
        pts += [(LIP_RO, z1), (LIP_RO, z1 + LIP_L), (ri, z1 + LIP_L), (ri, web[1]), (0.0, web[1])]
        return rev(pts)
    # 뒤쪽 턱: 앞(z1)이 뒷판
    pts = [(0.0, web[0]), (ri, web[0]), (ri, z0 - LIP_L), (LIP_RO, z0 - LIP_L), (LIP_RO, z0)] + pts[1:] + [(0.0, z1)]
    return rev(pts)


def win_cut(z0, z1):
    return K.prism(WIN, z0 - 1.0, z1 + 1.0)


def win_shape(rin, rout, n, w, deg0=0.0):
    sp = unary_union([affinity.rotate(box(0, -w / 2, rout + 2, w / 2), deg0 + 360.0 * k / n, origin=(0, 0)) for k in range(n)])
    ring = Point(0, 0).buffer(rout, 96).difference(Point(0, 0).buffer(rin, 96))
    return ring.difference(sp).buffer(-0.8, join_style=1).buffer(0.8, join_style=1)


CAP_R = WQ - W_B                                # 베벨 뒷면 반지름 11.4
WIN_IN, WIN_OUT, WIN_N, WIN_SW = CAP_R + 2.2, LIP_RI - 2.2, 4, 7.0
WIN = win_shape(WIN_IN, WIN_OUT, WIN_N, WIN_SW, 45.0)
OVER = 0.3                                      # 베벨이 뒷판 속으로 파고드는 양(한 몸이 되게)


def bevel_C(a=0.0):
    """베벨 C(뒤쪽, 이가 앞을 봄): 기어 좌표 w → 조립 z = Z_O − w"""
    return tf(bevel_local(OVER), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, Z_O]]).rotate((0, 0, a))


def bevel_A(a=0.0):
    """베벨 A(앞쪽, 이가 뒤를 봄): z = Z_O + w"""
    return tf(bevel_local(OVER), [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, Z_O]]).rotate((0, 0, a))


def planet(s=0.0, phi=0.0, hole=True):
    """유성 베벨(축이 +y): s = 자기 둘레로 돈 각, phi = 운반 링이 돈 각"""
    m = bevel_local(0.0)
    if hole:
        m = m - tf(mf.Manifold.cylinder(40.0, BORE_D / 2, BORE_D / 2, 64).translate((0, 0, 0.0)), [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]])
    m = m.rotate((0, 0, s))
    m = tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, Z_O]])
    return m.rotate((0, 0, phi))


def _bore(z0, z1):
    return K.prism(K.turn_hole(), z0, z1)


@lru_cache(None)
def c_body():
    """넷째 몸통: 뒷판(창) + 넷째 풀리 테(앞에 턱) + 베벨 C. 한 몸. 뽑는 자세 = 조립 자세(뒷판이 바닥)"""
    cup = cup_solid(Z_C_RIM[0], Z_C_RIM[1], None, Z_C_WEB, "front", gpts=wide_groove_rear()) - win_cut(*Z_C_WEB)
    return cup + bevel_C() - _bore(-1.0, Z_O + 1.0)


@lru_cache(None)
def a_body():
    """M 몸통: 뒷판(창) + 풀리 M 테(뒤에 턱) + 베벨 A. 한 몸. (조립 자세)"""
    cup = cup_solid(Z_A_RIM[0], Z_A_RIM[1], [GROOVE_C["M"]], Z_A_WEB, "rear") - win_cut(*Z_A_WEB)
    return cup + bevel_A() - _bore(Z_O - 1.0, Z_A_WEB[1] + 1.0)


def ring_profile():
    z0, z1 = Z_RING
    zr0, zr1 = Z_R_RIM
    rc = GROOVE_C["R"]
    pts = [(CB_R, z0), (RING_RO, z0), (RING_RO, zr0 - R_RIM_CONE), (RO, zr0)]
    pts += groove_pts([rc], RO, RB, zr0, zr1)
    pts += [(RO, zr1), (RING_RO, zr1), (RING_RO, z1), (CB_R, z1), (CB_R, z1 - CB_L), (RING_RI, z1 - CB_L),
            (RING_RI, z0 + CB_L + (CB_R - RING_RI)), (CB_R, z0 + CB_L)]
    return pts


def pin_section(cx, cz):
    """핀 단면(x, z): 둥근 핀(지름 5.8) 아래쪽을 45° 비탈 + 납작한 바닥(폭 3)으로 모아 받침 없이 뽑게 한 모양. 가장 먼 모서리가 구멍(6.4) 안쪽 0.2 mm"""
    r = PIN_D / 2
    t = r * math.sqrt(0.5)                      # 45° 접점 2.05
    fl = 2.6                                    # 납작한 바닥 높이(축 아래)
    poly = Polygon([(cx - (fl - 1.1), cz - fl), (cx + (fl - 1.1), cz - fl), (cx + t, cz - t), (cx - t, cz - t)])
    return unary_union([Point(cx, cz).buffer(r, 48), poly])


def boss_section(cx, cz):
    r = BOSS_R
    k = r * math.sqrt(0.5)
    tri = Polygon([(cx - k, cz - k), (cx, cz - r * math.sqrt(2)), (cx + k, cz - k)])
    return unary_union([Point(cx, cz).buffer(r, 48), tri])


def _along_y(shape_xz, y0, y1):
    """(x, z) 모양을 y0~y1 로 뽑은 입체"""
    p = K.prism(shape_xz, y0, y1)              # (x, z) → 입체 (x, z→y, 높이→z): 아래에서 바꿔 놓는다
    return tf(p, [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


@lru_cache(None)
def ring_body():
    """운반 링: 풀리 R 테 + 안쪽 턱 자리 둘 + 유성 핀(돋을과 함께). 한 몸. 뽑는 자세 = 조립 자세(뒤쪽 끝이 바닥)"""
    r = rev(ring_profile())
    y_in, y_out = Y_BOSS, RING_RO - 1.0
    boss = _along_y(boss_section(0.0, Z_O), y_in, y_out)
    pin = _along_y(pin_section(0.0, Z_O), PIN_TIP, y_in + 0.2)
    return r + boss + pin


def planet_print():
    """유성 베벨 뽑는 자세: 뒷면이 바닥, 이가 위(꼭짓점 쪽이 위)"""
    m = bevel_local(0.0) - mf.Manifold.cylinder(40.0, BORE_D / 2, BORE_D / 2, 64).translate((0, 0, -1.0))
    return tf(m, [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, W_B]])


# ── 위 축 ──
DRUM_WIN = win_shape(NECK_R + 2.5, DRUM_RI - 2.0, 4, 10.0, 90.0)


@lru_cache(None)
def drum_body():
    """원동 몸통: 작은 풀리 + 목 + 큰 드럼(홈 둘) + 앞판(손잡이 구멍). 한 몸. 조립 자세"""
    zs0, zs1 = Z_SMALL
    # 작은 풀리의 넓은 홈: 뒤 날 끝 0.5 + 45° 비탈(거꾸로 뽑을 때 아래를 보는 면) + 평평한 바닥 + 곧은 앞 벽 + 앞 날
    pts = [(0.0, zs0), (RO_S, zs0), (RO_S, zs0 + L_D), (RB_S, ZG_X[0]), (RB_S, ZG_X[1]), (RO_S, ZG_X[1]), (RO_S, zs1)]
    pts += [(NECK_R, zs1 + (RO_S - NECK_R)), (NECK_R, Z_DRUM[1]), (0.0, Z_DRUM[1])]
    core_ = rev(pts)
    rim = rev([(DRUM_RI, Z_DRUM[0]), (RO, Z_DRUM[0])] + groove_pts([GROOVE_C["R"], GROOVE_C["M"]], RO, RB, Z_DRUM[0], Z_DRUM[1])
              + [(RO, Z_DRUM[1]), (DRUM_RI, Z_DRUM[1])])
    web = cyl(DRUM_RI + 0.5, Z_DWEB[0], Z_DWEB[1])
    m = core_ + rim + web - K.prism(DRUM_WIN, Z_DWEB[0] - 1.0, Z_DWEB[1] + 1.0)   # 앞판 창 4개(손잡이 구멍은 위쪽 바퀴살 안)
    m = m - K.prism(K.fit_hole(0.0, HANDLE_R), HANDLE_Z0, Z_DRUM[1] + 1.0)
    return m - _bore(-1.0, Z_DRUM[1] + 1.0)


def flip(m, z_front):
    return m.rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, z_front))


def make_drum():
    return flip(drum_body(), Z_DRUM[1])


def make_c():
    return c_body()


def make_ring():
    return ring_body().translate((0, 0, -Z_RING[0]))


def make_a():
    return flip(a_body(), Z_A_WEB[1])


def make_planet():
    return planet_print()


# ═════════════════ 고무줄·꼬치 값 ═════════════════
EA_BAND = 5.0                                   # 둥근 고무줄 Ø2 의 「늘어남 100% 가정 힘」N
MU_BELT = 0.4                                   # 고무줄 ↔ 풀리 마찰계수(낮게)
MU_FRIC = 0.3                                   # 몸통 ↔ 꼬치 마찰계수
BIG_NAT, BIG_LO, BIG_HI = 300.0, 280.0, 320.0   # 큰 고무줄 한 바퀴 둘레(mm)와 쓸 수 있는 범위
SML_NAT, SML_LO, SML_HI = 260.0, 245.0, 275.0   # 작은 고무줄(넓은 홈에 앉아 고리가 짧아진 만큼 조금 작은 것)
PLAY = (K.TURN_D - K.SKEWER_D) / 2
S0 = 11.25                                      # 가운데 기어가 스스로 도는 각의 시작값(이 맞물림 위상, 도)
TH_VIEW = (30.0, 70.0)                          # 그림에서 (운반 링 각 phi, 앞 기어 몸통 각 aA)
X_STATE = {"M": 0, "R": 1, "X": 2}
SK_BACK = 2.0


def ring_solid(x, y, z0, t=RING_T):
    return K.prism(Point(x, y).buffer(K.RING_OD / 2, 48).difference(Point(x, y).buffer(K.RING_D / 2, 48)), z0, z0 + t)


def sk_solid(x, y, z0, z1):
    return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), z0, z1)


def at(m, x, y, deg=0.0):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def handle_pt(dr=0.0):
    a = math.radians(90.0 + dr)
    return (UX + HANDLE_R * math.cos(a), UY + HANDLE_R * math.sin(a))


def handle_solid(dr=0.0):
    hx, hy = handle_pt(dr)
    return sk_solid(hx, hy, HANDLE_Z0, HANDLE_Z1)


def mesh_angles(phi, aA):
    """운반 링 각 phi, 앞 기어 몸통 각 aA 일 때 (뒤 기어 몸통 각, 가운데 기어 자전각) — 차동: aA + aC = 2 phi"""
    return 2.0 * phi - aA, S0 - (aA - phi)


def lower_state(phi, aA):
    aC, sP = mesh_angles(phi, aA)
    return dict(
        뒤몸통=at(c_body(), LX, LY, aC), 앞몸통=at(a_body(), LX, LY, aA), 링=at(ring_body(), LX, LY, phi),
        가운데=at(planet(sP, phi), LX, LY, 0.0))


def state(phi=TH_VIEW[0], aA=TH_VIEW[1], dr=0.0):
    s = lower_state(phi, aA)
    s["원동"] = at(drum_body(), UX, UY, dr)
    s["손잡이"] = handle_solid(dr)
    return s


def statics():
    return dict(
        board=bx(-115, 115, 3, 173, -K.BOARD_T, 0), base=bx(-120, 120, 0, K.BASE_TOP, -48, 48),
        꼬치L=sk_solid(LX, LY, *SK_Z), 꼬치U=sk_solid(UX, UY, *SK_Z),
        고리L=ring_solid(LX, LY, Z_RING_L[0]), 고리U=ring_solid(UX, UY, Z_RING_U[0]))


# ═════════════════ 고무줄 경로 ═════════════════
def belt_loop(r_up, r_lo, z, crossed=False, n=28):
    """두 풀리(위 UX,UY 반지름 r_up · 아래 LX,LY 반지름 r_lo) 둘레의 닫힌 고리 가운데 선(3D). crossed 면 가운데서 엇걸림"""
    D = UY - LY
    pts = []
    if not crossed:
        t = math.asin((r_lo - r_up) / D)
        for k in range(n + 1):
            a = t + (math.pi - 2 * t) * k / n
            pts.append((UX + r_up * math.cos(a), UY + r_up * math.sin(a), z))
        for k in range(n + 1):
            a = (math.pi - t) + (math.pi + 2 * t) * k / n
            pts.append((LX + r_lo * math.cos(a), LY + r_lo * math.sin(a), z))
    else:
        t = -math.asin((r_up + r_lo) / D)       # 음수
        span = math.pi - 2 * t
        for k in range(n + 1):                   # 위 풀리: 왼쪽 아래(π−t)에서 위로 돌아 오른쪽 아래(t)로(시계 방향)
            a = (math.pi - t) - span * k / n
            pts.append((UX + r_up * math.cos(a), UY + r_up * math.sin(a), z))
        for k in range(n + 1):                   # 아래 풀리: 왼쪽 위(t+π)에서 아래로 돌아 오른쪽 위(2π−t)로(반시계)
            a = (t + math.pi) + span * k / n
            pts.append((LX + r_lo * math.cos(a), LY + r_lo * math.sin(a), z))
    pts.append(pts[0])
    return pts


def poly_len(pts):
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


def hull_line(pts, r, seg=12):
    m = None
    balls = [mf.Manifold.sphere(r, seg).translate(tuple(p)) for p in pts]
    for a, b in zip(balls, balls[1:]):
        c = mf.Manifold.batch_hull([a, b])
        m = c if m is None else m + c
    return m


def big_pts(which):
    return belt_loop(RHO, RHO, GROOVE_C[which])


def small_pts(crossed):
    return belt_loop(RHO_S, RHO_C, GROOVE_C["C"], crossed)


def small_cross_pts(n=28):
    """엇걸린 작은 고무줄: 작은 풀리 호에서 홈 뒤쪽에서 앞쪽으로, 뒤 풀리 호에서 앞쪽에서 뒤쪽으로 옮겨 앉아
    곧은 두 가닥이 앞뒤로 비켜 엇갈려요(057 과 같음)"""
    pts = small_pts(True)[:-1]
    zc = GROOVE_C["C"]
    out = []
    for i, (x, y, _) in enumerate(pts):
        if i <= n:
            z = zc - X_LIFT + 2 * X_LIFT * i / n
        else:
            z = zc + X_LIFT - 2 * X_LIFT * (i - n - 1) / n
        out.append((x, y, z))
    out.append(out[0])
    return out


def cross_strands(n=28):
    """엇걸린 고무줄의 곧은 두 가닥(각각 양 끝 점)"""
    p = small_cross_pts(n)
    return (p[n], p[n + 1]), (p[2 * n + 1], p[0])


def band_solid(pts, d=BAND_D):
    return hull_line(pts, d / 2)


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="062-drum.stl", label="원동 몸통: 작은 풀리 + 큰 드럼(홈 둘) + 앞판(손잡이 구멍), 한 몸", count=1, make=make_drum,
         pose="앞판의 앞면(손잡이 구멍이 난 면)을 바닥에 놓고 작은 풀리가 맨 위로 서게 뽑아요. 받침 필요 없음(손잡이 구멍의 막힌 끝이 위쪽에 와요. 지름 5 mm 쯤이라 허공에 걸치는 짧은 다리여도 받침 없이 뽑혀요)"),
    dict(file="062-rear.stl", label=f"뒤 기어 몸통: 뒤 풀리 + 뒤 베벨 기어({ZT}이), 한 몸", count=1, make=make_c,
         pose="뒤판 쪽 평평한 면(바퀴살 창이 난 면)을 바닥에 놓고 기어 이가 위를 보게 뽑아요. 받침 필요 없음"),
    dict(file="062-ring.stl", label="운반 링: 운반 풀리 + 링 + 가운데 기어 핀, 한 몸", count=1, make=make_ring,
         pose="링의 뒤쪽 끝면을 바닥에 놓고 핀이 옆으로 누운 채 뽑아요. 핀의 아랫부분이 폭 3 mm 쯤 납작하게 깎여 있어서 받침 필요 없음"),
    dict(file="062-planet.stl", label=f"가운데 기어(베벨 {ZT}이)", count=1, make=make_planet,
         pose="뒷면(평평한 면)을 바닥에 놓고 이가 위를 보게 뽑아요. 받침 필요 없음"),
    dict(file="062-front.stl", label=f"앞 기어 몸통(따라 도는 쪽): 앞 풀리 + 앞 베벨 기어({ZT}이), 한 몸", count=1, make=make_a,
         pose="앞 풀리의 앞면(바퀴살 창이 난 면)을 바닥에 놓고 기어 이가 위를 보게 뽑아요. 받침 필요 없음"),
]
SKEWERS = [
    dict(len=SK_LEN, count=1, use="아래 축(뒤 기어 몸통 · 운반 링 · 가운데 기어 · 앞 기어 몸통), 뒤로 2 mm, 앞에 얇은 고리", at=[H_L]),
    dict(len=SK_LEN, count=1, use="위 축(원동 몸통), 뒤로 2 mm, 앞에 얇은 고리", at=[H_U]),
    dict(len=HANDLE_LEN, count=1, use="손잡이(원동 몸통 앞판 구멍에 꽂음)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = [(f"둥근 고무줄 큰 것(굵기 2 mm 안팎, 한 바퀴 둘레 약 {BIG_NAT / 10:.0f} cm, {BIG_LO / 10:g}~{BIG_HI / 10:g} cm 도 돼요)", "1개"),
       (f"둥근 고무줄 작은 것(굵기 2 mm 안팎, 한 바퀴 둘레 약 {SML_NAT / 10:.0f} cm, {SML_LO / 10:g}~{SML_HI / 10:g} cm 도 돼요)", "1개")]

# 세 상태의 속도(원동 몸통 한 바퀴 기준): (큰 고무줄이 걸린 곳, 작은 고무줄이 엇걸렸나)
STATES = [("M", False, "속도 1"), ("R", False, "속도 2"), ("R", True, "속도 3")]
SPEED_TXT = ("1배", "1.5배", "2.5배")

GUIDE = dict(
    principle=("위 원동 몸통을 손잡이로 돌리면 큰 고무줄이 아래 풀리를 돌리고, 작은 고무줄이 또 다른 풀리를 돌려요. 아래 축에는 베벨 기어(비스듬한 이가 난 기어) 셋이 서로 물려 있어요. "
               "맨 뒤의 뒤 기어, 맨 앞의 앞 기어, 그 사이에서 둘 다에 물린 가운데 기어예요. 가운데 기어는 운반 링에 걸려 있어서 링이 돌면 앞 기어와 뒤 기어 둘레를 같이 돌아요. "
               "이런 장치에서는 앞 기어의 빠르기와 뒤 기어의 빠르기를 더하면 늘 운반 링 빠르기의 두 배가 돼요. "
               "큰 고무줄을 앞 풀리에 걸면 앞 기어 몸통이 원동 몸통과 같은 속도로 돌아요(1배). "
               "큰 고무줄을 운반 풀리로 옮기고 작은 고무줄을 그대로(같은 방향) 걸면, 링은 원동 몸통과 같은 속도로 돌고 뒤 기어는 절반 속도로 돌아서 앞 기어 몸통은 1.5배로 빨라져요. "
               "작은 고무줄을 한 번 꼬아서(8자로 엇갈리게 거는 엇걸이) 걸면 뒤 기어가 반대로 돌아서 앞 기어 몸통은 2.5배가 돼요. "
               "(말 풀이: 베벨 기어 = 축이 직각으로 만나는 원뿔 모양 기어, 운반 링 = 가운데 기어를 실어 나르는 고리, 외팔 = 뒤판 밖으로 나온 꼬치의 길이.)"),
    steps=[
        f"꼬치를 {SK_LEN} mm 2개와 {HANDLE_LEN} mm 1개로 잘라 끝을 사포로 다듬어요. 뒤판 뒤에서 {H_L} 구멍과 {H_U} 구멍에 {SK_LEN} mm 꼬치를 하나씩 꼭 끼워요. 꼬치 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
        f"뒤 기어 몸통을 {H_L} 꼬치에 끼워요. 풀리가 뒤판 쪽, 기어 이가 앞을 봐요. 뒤판에 닿을 때까지 밀어요.",
        f"가운데 기어를 운반 링 안쪽 핀에 끼워 두어요(기어 이가 링 가운데를 봐요). 가운데 기어가 아래로 오게 링을 들고(위에 있으면 핀에서 빠질 수 있어요) {H_L} 꼬치에 끼우고, 가운데 기어의 이가 뒤 기어의 이 사이에 들어가게 살짝 돌려 가며 밀어요. 링 뒤쪽 끝이 뒤 기어 몸통 둘레 턱에 얹혀요.",
        f"앞 기어 몸통을 {H_L} 꼬치에 끼워요. 풀리가 앞, 기어 이가 뒤를 봐요. 앞 기어의 이가 가운데 기어의 이 사이에 들어가게 돌려 가며 밀고, 앞에 얇은 고리 1개를 끼워요.",
        f"원동 몸통을 {H_U} 꼬치에 끼워요(작은 풀리가 뒤판 쪽). 앞에 얇은 고리 1개를 끼우고, 앞판 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 막힐 때까지 꽂아요.",
        "작은 고무줄을 앞에서 씌워요. 늘려서 아래쪽은 앞 기어 몸통 겉을 넘겨 뒤 풀리의 넓은 홈에, 위쪽은 큰 드럼과 손잡이를 넘겨 작은 풀리의 넓은 홈에 걸어요. 처음에는 꼬지 않고 그대로 걸어요.",
        "큰 고무줄도 앞에서 씌워요. 위쪽은 큰 드럼의 앞쪽 홈에, 아래쪽은 앞 풀리 홈에 걸어요(드럼 홈과 풀리 홈이 같은 높이예요).",
        "① 손잡이를 시계 방향으로 돌려요. 앞 기어 몸통(따라 도는 쪽)이 같은 쪽으로 같은 빠르기로 돌아요(1배).",
        "② 멈춘 채 큰 고무줄을 위아래에서 손가락으로 조금 벌려 뒤쪽으로 밀어요. 위는 드럼 뒤쪽 홈, 아래는 운반 풀리 홈에 앉으면 다 됐어요(손잡이와 꼬치는 고무줄 고리 안쪽이라 걸리지 않아요). 이제 1.5배예요.",
        "③ 작은 고무줄 아래쪽을 뒤 풀리에서 벗겨 앞으로 당겨 내고, 반 바퀴 비틀어 8자가 되게 한 뒤 다시 뒤 풀리 홈에 걸어요. 넓은 홈이라 엇갈린 두 가닥이 앞뒤로 비켜 앉아 서로 스치지 않아요. 이제 뒤 풀리가 거꾸로 돌고 앞 기어 몸통은 2.5배예요.",
        "처음(1배)으로 돌아가려면 작은 고무줄을 다시 꼬지 않고 걸고, 큰 고무줄을 드럼 앞쪽 홈과 앞 풀리 홈으로 앞으로 밀어 옮겨요.",
    ],
    ask=["큰 고무줄을 앞 풀리에 걸고 드럼을 4바퀴 돌리면 앞 기어 몸통은 몇 바퀴 돌까요? 운반 풀리로 옮기고 작은 고무줄도 꼬면 몇 바퀴일까요?",
         "작은 고무줄을 꼬면 뒤 기어의 돌아가는 방향이 거꾸로 돼요. 그런데 왜 앞 기어 몸통은 느려지지 않고 오히려 빨라질까요? 가운데 기어가 하는 일을 생각해 봐요."],
    simplify=[
        "3D 모델의 축 둘은 가로(옆으로 누운) 축이에요. 꼬치는 뒤판에 수직으로만 꽂히니까 세로 꼬치 둘(위 K13, 아래 K5)로 바꾸고 풀리와 기어를 앞뒤로 쌓았어요. 같은 원리예요.",
        "3D 모델에서 늘 가만히 서 있는 헐거운 풀리(고무줄을 걸어 두는 자리)는 빼고, 풀리는 앞 풀리·운반 풀리·뒤 풀리와 위 축의 큰 드럼·작은 풀리만 남겼어요.",
        f"베벨 기어는 이 수 {ZT}개를 그대로 두고 크기(모듈)를 모델의 {MODEL_RP * 2 / ZT:g} 에서 {MOD} 로 키워서 이끝이 너무 가늘어지지 않게 했어요. 운반 링은 3D 모델의 가는 막대로 짠 틀 대신 속이 빈 링이에요(링 안쪽 핀에 가운데 기어가 끼워져요).",
        "3D 모델은 큰 벨트를 옆으로 옮기고 작은 벨트를 열린 것과 엇걸린 것 둘 중 하나로 바꾸어 걸어요. 여기서는 큰 고무줄을 손으로 옮기고, 작은 고무줄은 한 개를 그대로 걸었다 꼬아 걸었다 바꿔요.",
        "뒤 풀리와 뒤 베벨 기어, 앞 풀리와 앞 베벨 기어는 꼬치가 돌지 않으니 각각 한 몸으로 뽑아요.",
        f"풀리 지름은 3D 모델의 38 mm 에서 {2 * RO:g} mm 로, 두 축 사이는 {C_UL:g} mm 로 맞췄어요. 풀리 지름비(드럼·앞 풀리·운반 풀리·뒤 풀리는 모두 같고, 작은 풀리는 그 절반)는 그대로예요. 고무줄은 평벨트 대신 둥근 고무줄이에요. 큰 고무줄 풀리에는 브이 홈을 팠고, 작은 고무줄 풀리 둘에는 엇걸 때 두 가닥이 비켜 앉도록 바닥이 넓은 홈을 팠어요.",
        "손잡이 꼬치와 손잡이 구멍은 모델에 없어요. 모델의 회전 화살표 대신 손잡이로 돌려요.",
    ],
    note="뽑는 자세는 부품 그림에 있어요. 기어는 이가 작아서(모듈 1.8) 0.4 mm 노즐, 층 0.12~0.16 mm, 벽 3겹 이상을 권해요. 기어는 같은 프린터·같은 설정으로 뽑아야 이가 잘 맞아요. "
         "이가 빡빡하면 이 옆면을 사포로 살짝 문질러요. 풀리가 헛돌면 홈 바닥을 사포로 문질러요. 다 만든 뒤 앞 기어 몸통 한 곳과 원동 몸통에 색연필로 점을 찍으면 몇 바퀴 도는지 세기 쉬워요.",
)


# ═════════════════ 그림용 평면 모양 ═════════════════
@lru_cache(None)
def plan_of(name):
    m = {"drum": drum_body, "rear": c_body, "ring": ring_body, "planet": lambda: planet(0.0, 0.0), "front": a_body}[name]()
    g = K.D.man_plan(m)
    return g


def _tr(g, x, y, deg=0.0):
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), x, y)


def plan_ring_only():
    """운반 링: 위에서 본 바깥(풀리 R 둘레) — 링 몸통과 핀은 몸통과 겹쳐 따로 그림"""
    return Point(0, 0).buffer(RO, 128).difference(Point(0, 0).buffer(RING_RI, 96))


def section_of(m, dy=0.013):
    """x = 0 평면으로 자른 단면(가로 = 뒤판에서 앞으로, 세로 = y)"""
    g = K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), dy)
    return g


COL_DRUM = ("#d9f99d", "#4d7c0f")
COL_REAR = ("#fde68a", "#b45309")
COL_RING = ("#e5e7eb", "#6b7280")
COL_PL = ("#ddd6fe", "#6d28d9")
COL_FRONT = ("#fecaca", "#b91c1c")


def draw_assembly():
    f = K.Fig(1100, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(구멍판)과 옆에서 자른 모습", "h", "start", px=True)
    sc = 4.0
    ox, oy = 262, 100 + 175.5 * sc
    f.at(ox, oy, sc)
    f.board(cols=("F", "P"), rows=(1, 15))
    phi, aA = TH_VIEW
    aC, sP = mesh_angles(phi, aA)
    f.path(_tr(plan_of("rear"), LX, LY, aC), COL_REAR[0], COL_REAR[1], 1.0, 0.95)
    f.path(_tr(plan_of("ring"), LX, LY, phi), COL_RING[0], COL_RING[1], 1.0, 0.8)
    f.path(_tr(plan_of("planet"), LX, LY, 0.0).intersection(box(-60, -60, 60, 60)), COL_PL[0], COL_PL[1], 1.0, 0.75)
    f.path(_tr(plan_of("front"), LX, LY, aA), COL_FRONT[0], COL_FRONT[1], 1.2, 0.55)
    f.path(_tr(plan_of("drum"), UX, UY, 0.0), COL_DRUM[0], COL_DRUM[1], 1.0, 0.9)
    f.polyline([(x, y) for x, y, _ in big_pts("M")], "#dc2626", 2.4)
    f.polyline([(x, y) for x, y, _ in small_pts(False)], "#2563eb", 2.0, dash="5 3")
    hx, hy = handle_pt(0.0)
    f.path(Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.4, 32), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(UX, UY, H_U, dy=8.0)
    f.skewer_end(LX, LY, H_L, dy=-9.5)
    f.arc_arrow(UX + 33, UY + 2, 7.0, 40, -40)
    f.arc_arrow(LX - 36.0, LY + 3, 6.0, 40, -40)
    xr = 66.0
    f.label(UX + 24, UY + 6, xr, UY + 10, "원동 몸통(손으로 돌림)", "start")
    f.label(hx, hy + 4, xr, hy + 20, "손잡이 꼬치(앞으로 나와요)", "start")
    f.label(UX + 29, UY - 28, xr, UY - 22, "큰 고무줄(빨강, 앞 풀리에 건 모습)", "start")
    f.label(UX + 12, UY - 38, xr, UY - 34, "작은 고무줄(파랑 점선)", "start")
    f.label(LX + 22, LY + 16, xr, LY + 24, "운반 링과 가운데 기어(회색·보라)", "start")
    f.label(LX + 14, LY + 2, xr, LY + 8, "뒤 기어 몸통(노랑)", "start")
    f.label(LX + 26, LY - 12, xr, LY - 6, "따라 도는 앞 기어 몸통(빨강)", "start")
    base = oy + 38
    f.text(20, base, "연두 = 원동 몸통, 노랑 = 뒤 기어 몸통, 회색 = 운반 링, 보라 = 가운데 기어, 빨강 = 앞 기어 몸통(따라 도는 쪽), 빨간 선 = 큰 고무줄, 파란 점선 = 작은 고무줄.", "s", "start", px=True)
    f.text(20, base + 18, f"꼬치 {SK_LEN} mm 2개({H_U} · {H_L})와 손잡이 {HANDLE_LEN} mm 1개, 얇은 고리 2개, 큰 고무줄(둘레 약 {BIG_NAT / 10:.0f} cm)과 작은 고무줄(약 {SML_NAT / 10:.0f} cm) 1개씩.", "s", "start", px=True)
    f.text(20, base + 36, f"세 가지로 걸기(원동 몸통 한 바퀴에 앞 기어 몸통이 도는 바퀴 수): ① 큰 고무줄을 드럼 앞쪽 홈과 앞 풀리에, 작은 고무줄은 그대로 = {SPEED_TXT[0]}", "s", "start", px=True)
    f.text(20, base + 54, f"② 큰 고무줄을 드럼 뒤쪽 홈과 운반 풀리로 옮기고 작은 고무줄은 그대로 = {SPEED_TXT[1]}   ③ ②에서 작은 고무줄을 한 번 꼬아(8자로) 걸면 = {SPEED_TXT[2]}. 옆 그림의 빨간 점은 ① 자리예요", "s", "start", px=True)

    # 옆에서 자른 모습: 가로 = 앞뒤(뒤판 앞면 0), 세로 = 높이
    sx = 3.6
    f.at(730 + 6 * sx, 100 + 175.5 * sx, sx)
    f.text(700, 58, "옆에서 자른 모습(가운데 줄을 세로로 자름)", "t", "start", px=True)
    f.path(box(-K.BOARD_T, 3, 0, 173), "#e8d3b0", "#9a7b4f", 1.0)
    f.text(-K.BOARD_T / 2, 177.5, "뒤판", "s")
    for cy in (LY, UY):
        f.path(box(SK_Z[0], cy - K.SKEWER_D / 2, SK_Z[1], cy + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.9)
    s0 = state(TH_VIEW[0], TH_VIEW[1], 0.0)
    for key, col, op in (("뒤몸통", COL_REAR, 0.95), ("링", COL_RING, 0.95), ("가운데", COL_PL, 0.95), ("앞몸통", COL_FRONT, 0.85), ("원동", COL_DRUM, 0.95)):
        g = section_of(s0[key])
        f.path(g, col[0], col[1], 0.9, op)
    f.path(section_of(handle_solid(0.0)), "#d9b47a", "#6b4f2a", 0.9)
    for cy, zr in ((LY, Z_RING_L), (UY, Z_RING_U)):
        f.printed(box(zr[0], cy - K.RING_OD / 2, zr[1], cy + K.RING_OD / 2), 1.0, sw=0.9)
    for zc, cy, rr in ((GROOVE_C["C"], UY - RHO_S, RHO_S), (GROOVE_C["C"], UY + RHO_S, RHO_S)):
        pass
    for cy in (LY - RHO, LY + RHO, UY - RHO, UY + RHO):          # 큰 고무줄(앞 풀리에 건 모습): 빨강
        f.path(Point(GROOVE_C["M"], cy).buffer(BAND_D / 2, 24), "#dc2626", "#7f1d1d", 0.8, 0.8)
    for cy in (LY - RHO_C, LY + RHO_C, UY - RHO_S, UY + RHO_S):  # 작은 고무줄: 파랑
        f.path(Point(GROOVE_C["C"], cy).buffer(BAND_D / 2, 24), "#2563eb", "#1e3a8a", 0.8, 0.8)
    f.text(GROOVE_C["C"], LY - RO - 5.0, "뒤 풀리", "s")
    f.text(GROOVE_C["R"], LY - RO - 5.0, "운반 풀리", "s")
    f.text(GROOVE_C["M"], LY - RO - 5.0, "앞 풀리", "s")
    f.text(Z_DRUM[0] + 3.0, UY + RO + 6.0, "큰 드럼 홈 둘(운반·앞 풀리와 같은 높이)", "s", "start")
    f.text(Z_SMALL[0], UY + RO + 6.0, "작은 풀리", "s", "start")
    f.text(HANDLE_Z1 + 2.0, UY + HANDLE_R - 1.0, f"손잡이 꼬치 {HANDLE_LEN} mm", "s", "start")
    f.text(SK_Z[1] + 3.0, LY - 2.0, f"꼬치 {SK_LEN} mm", "s", "start")
    f.text(SK_Z[1] + 3.0, UY - 2.0, f"꼬치 {SK_LEN} mm", "s", "start")
    f.h = base + 76
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def _sec_zero(m, zmin):
    """x=0 단면을 가로 = 높이(바닥 0)로 옮김"""
    return affinity.translate(section_of(m), -zmin, 0.0)


def draw_parts():
    f = K.Fig(1020, 1010)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 5개와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 2.4

    def cell(cx, cy, title, plan, sec_m, zmin, notes, sec_x=-10.0, dim=True):
        f.text(cx, cy - 92, title, "t", px=True)
        if plan is not None:
            f.at(cx - 140, cy, s1)
            f.printed(plan, 0.95)
            if dim:
                f.dimension(-RO, -RO - 6, RO, -RO - 6, f"지름 {2 * RO:g}", (0, 13))
        f.at(cx + sec_x, cy, s1)
        f.printed(_sec_zero(sec_m, zmin), 0.95)
        for i, t_ in enumerate(notes):
            f.text(cx, cy + 118 + 16 * i, t_, "s", px=True)

    drum_plan = K.D.man_slice(drum_body(), HANDLE_Z0 + 0.3)
    cell(260, 170, "① 원동 몸통 1개", drum_plan, drum_body(), 0.0,
         [f"왼쪽 = 앞판 가까이를 자른 모습(손잡이 구멍 Ø{K.FIT_D:g}, 축에서 {HANDLE_R:g}), 오른쪽 = 세로로 자른 모습",
          f"작은 풀리 {PW_S:g}(넓은 홈) + 목 + 큰 드럼(홈 둘) + 앞판 {DRUM_WEB_T:g}(창 4개), 길이 {Z_DRUM[1]:g}. 앞판이 바닥(오른쪽 끝)"])
    f.at(260 - 140, 170, s1)
    f.label(0, HANDLE_R, -RO - 12, RO + 5, "손잡이 구멍", "start")
    cell(760, 170, "② 뒤 기어 몸통 1개", plan_of("rear"), c_body(), 0.0,
         [f"왼쪽 = 앞에서 본 모습(창 {WIN_N}개), 오른쪽 = 세로로 자른 모습",
          f"뒤 풀리 {PW_C:g}(넓은 홈) + 뒷판 {WEB_TC:g} + 베벨 기어({ZT}이) + 앞 턱 {LIP_L:g}, 높이 {_zbox(c_body())[1]:g}. 뒷판이 바닥"])
    cell(260, 500, "③ 앞 기어 몸통 1개(뽑는 자세)", plan_of("front"), make_a(), 0.0,
         [f"왼쪽 = 뒤에서 본 모습(창 {WIN_N}개), 오른쪽 = 세로로 자른 모습",
          f"앞 풀리 {PW:g} + 앞판 {WEB_T:g} + 베벨 기어 + 뒤쪽 턱 {LIP_L:g}. 앞판이 바닥(뒤집어 뽑아요)"])
    cell(760, 500, "④ 운반 링 1개(핀을 지나는 단면)", None, ring_body(), Z_RING[0],
         [f"링 길이 {Z_RING[1] - Z_RING[0]:g}, 운반 풀리 {PW:g}, 핀 지름 {PIN_D:g}",
          "위쪽 조각에 핀이 안쪽(아래)을 향해 누워 있어요. 링 뒤쪽 끝이 바닥"], sec_x=-110.0)
    pl = make_planet()
    cell(260, 830, "⑤ 가운데 기어 1개", K.D.man_slice(pl, 2.0), pl, 0.0,
         [f"왼쪽 = 위에서 본 모습, 오른쪽 = 세로로 자른 모습", f"베벨 {ZT}이, 가운데 구멍 Ø{BORE_D:g}(핀 Ø{PIN_D:g}에 헐겁게)"], dim=False)
    x0, y0 = 500, 740
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f", 꽂는 구멍 {', '.join(sk['at'])}" if sk["at"] else ", 앞판 손잡이 구멍에 꽂아요"), "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    yy = y0 + 28 + 36 * len(SKEWERS) + 6
    f.text(x0, yy, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(꼬치마다 1개).", "t", "start", px=True)
    f.text(x0, yy + 24, "더 살 것: 둥근 고무줄 큰 것 1개, 작은 것 1개(굵기 2 mm 안팎).", "t", "start", px=True)
    f.text(x0, yy + 46, f"모두 256 mm 출력판 안에 들어가요(가장 큰 것 지름 {2 * RO:.0f} mm).", "s", "start", px=True)
    f.h = 1000
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    phi, aA = TH_VIEW
    aC, sP = mesh_angles(phi, aA)
    rear = _tr(plan_of("rear"), LX, LY, aC)
    ring = _tr(plan_of("ring"), LX, LY, phi)
    pl = _tr(plan_of("planet"), LX, LY, 0.0).intersection(box(-60, -60, 60, 60))
    front = _tr(plan_of("front"), LX, LY, aA)
    drum = _tr(plan_of("drum"), UX, UY, 0.0)
    rL = Point(LX, LY).buffer(K.RING_OD / 2 - 0.2, 48)
    rU = Point(UX, UY).buffer(K.RING_OD / 2 - 0.2, 48)
    hx, hy = handle_pt(0.0)
    hc = Point(hx, hy).buffer(K.SKEWER_D / 2 + 0.4, 32)
    bigb = LineString([(x, y) for x, y, _ in big_pts("M")]).buffer(1.0)
    smb = LineString([(x, y) for x, y, _ in small_pts(False)]).buffer(1.0)
    smx = LineString([(x, y) for x, y, _ in small_pts(True)]).buffer(1.0)
    ax = [("뒤판", K.BOARD_T, "board")]
    allk = [H_L, H_U]
    steps = [
        dict(cap=f"{H_L} 구멍과 {H_U} 구멍에 꼬치 {SK_LEN} mm 를 뒤에서 하나씩 꽂아요. 뒤끝은 뒤판 뒷면에서 2 mm 나와요.",
             sk=allk, stack=ax + [(f"앞으로 {SK_Z[1]:g}", SK_Z[1], "gap")], stack_title="꼬치 옆모습"),
        dict(cap=f"뒤 기어 몸통을 {H_L} 꼬치에 끼워요. 풀리가 뒤판 쪽, 기어 이가 앞이에요.",
             new=[rear], sk_old=allk,
             stack=ax + [(f"뒤 몸통 {_zbox(c_body())[1]:g}", _zbox(c_body())[1], "new")], stack_title="아래 축 옆모습"),
        dict(cap="가운데 기어를 운반 링 핀에 끼운 채로 링을 꼬치에 끼워요. 가운데 기어 이가 뒤 기어 이 사이에 들어가게 돌려 가며 밀어요.",
             new=[ring, pl], old=[rear], sk_old=allk,
             stack=ax + [(f"뒤 풀리 {PW_C:g}", PW_C, "old"), ("", 0.5, "gap"), (f"운반 링 {Z_RING[1] - Z_RING[0]:.1f}", Z_RING[1] - Z_RING[0], "new")], stack_title="아래 축 옆모습"),
        dict(cap="앞 기어 몸통(풀리가 앞)을 끼워요. 앞 기어 이가 가운데 기어 이 사이에 들어가게 돌려 가며 밀고, 앞에 얇은 고리 1개를 끼워요.",
             new=[front, rL], old=[rear, ring, pl], sk_old=allk,
             stack=ax + [("링 끝까지", Z_RING[1], "old"), ("", 0.5, "gap"), ("앞 풀리 9", 9.0, "new"), ("", 0.5, "gap"), ("고리 2", RING_T, "ring")], stack_title="아래 축 옆모습"),
        dict(cap=f"원동 몸통을 {H_U} 꼬치에 끼워요(작은 풀리가 뒤판 쪽). 앞에 얇은 고리 1개를 끼우고, 앞판 구멍에 {HANDLE_LEN} mm 손잡이 꼬치를 막힐 때까지 꽂아요.",
             new=[drum, rU, hc], old=[rear, ring, pl, front, rL], sk_old=allk,
             stack=ax + [(f"작은 풀리 {PW_S:g}", PW_S, "new"), (f"목과 드럼 {Z_DRUM[1] - PW_S:.1f}", Z_DRUM[1] - PW_S, "new"), ("", 0.5, "gap"), ("고리 2", RING_T, "ring")], stack_title="위 축 옆모습"),
        dict(cap="작은 고무줄을 앞에서 씌워요. 늘려서 큰 드럼과 손잡이 위로 넘겨 위쪽은 작은 풀리의 넓은 홈에, 아래쪽은 앞 풀리 겉을 넘겨 뒤 풀리의 넓은 홈에 걸어요.",
             new=[smb], old=[rear, ring, pl, front, rL, drum, rU, hc], sk_old=allk),
        dict(cap="큰 고무줄도 앞에서 씌워요. 위쪽은 큰 드럼의 앞쪽 홈에, 아래쪽은 앞 풀리 홈에 걸어요.",
             new=[bigb], old=[rear, ring, pl, front, rL, drum, rU, hc, smb], sk_old=allk),
        dict(cap="① 손잡이를 시계 방향으로 돌려요. 앞 기어 몸통도 같은 쪽으로 같은 빠르기로 돌아요(1배).",
             old=[rear, ring, pl, front, rL, drum, rU, hc, smb, bigb], sk_old=allk,
             spin=[(UX, UY, RO + 6.0, 40, -40), (LX, LY, RO + 5.0, 220, 160)]),
        dict(cap="② 큰 고무줄을 드럼 뒤쪽 홈과 운반 풀리 홈으로 밀어 옮기면 1.5배예요. ③ 작은 고무줄 아래쪽을 뒤 풀리에서 벗겨 한 번 꼬아 다시 걸면(그림) 2.5배예요.",
             new=[smx], old=[rear, ring, pl, front, rL, drum, rU, hc, bigb], sk_old=allk,
             spin=[(UX, UY, RO + 6.0, 40, -40), (LX, LY, RO + 5.0, 220, 160)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("F", "P"), rows=(1, 15), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 검사 ═════════════════
def _bb_overlap(a, b, eps=0.05):
    ba, bb = a.bounding_box(), b.bounding_box()
    return all(ba[i] <= bb[i + 3] + eps and bb[i] <= ba[i + 3] + eps for i in range(3))


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import io
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _slice_r(m, z):
    """z 높이에서 자른 모양의 가장 먼 곳(축에서, mm)"""
    g = K.D.man_slice(m, z)
    return max(math.hypot(x, y) for p in K.D.polys(g) for x, y in p.exterior.coords)


def _tip_w(w, lo=0.25, hi=0.05):
    """베벨 이의 이끝 두께: 높이 w 에서 자른 모양을 이끝 원뿔 바로 안쪽 얇은 띠로 잘라 넓이 ÷ 띠 두께 ÷ 이 수"""
    k = RA_V * math.cos(DELTA) / (WQ - RA_V * math.sin(DELTA))
    rt = k * w
    g = K.D.man_slice(tooth_body(), w)
    ring = Point(0, 0).buffer(rt - hi, 256).difference(Point(0, 0).buffer(rt - lo, 256))
    return g.intersection(ring).area / (lo - hi) / ZT


def _speeds():
    """실제 입체의 홈 바닥 반지름을 재서 세 상태의 (앞 기어 각속도, 뒤 기어 각속도, 운반 링 각속도) 를 구함(원동 몸통 = 1)"""
    rb = dict(
        drum_big_R=_slice_r(drum_body(), GROOVE_C["R"]), drum_big_M=_slice_r(drum_body(), GROOVE_C["M"]),
        drum_small=_slice_r(drum_body(), GROOVE_C["C"]),
        rear=_slice_r(c_body(), GROOVE_C["C"]), ringR=_slice_r(ring_body(), GROOVE_C["R"]), front=_slice_r(a_body(), GROOVE_C["M"]))
    # 큰 고무줄은 V 홈 비탈에 얹히고(seat), 작은 고무줄은 넓은 홈의 평평한 바닥에 얹혀요(바닥 + 굵기 절반)
    rho = {k: (v + BAND_D / 2 if k in ("drum_small", "rear") else seat(v)) for k, v in rb.items()}
    out = []
    # 큰 고무줄: 원동 몸통 ↔ 앞 풀리(M 홈) 또는 운반 풀리(R 홈). 같은 방향
    kc = rho["drum_small"] / rho["rear"]                          # 작은 고무줄: 작은 풀리 → 뒤 풀리
    for which, crossed, _ in STATES:
        if which == "M":
            aA = rho["drum_big_M"] / rho["front"]
            aC = kc
            phi = (aA + aC) / 2.0
        else:
            phi = rho["drum_big_R"] / rho["ringR"]
            aC = -kc if crossed else kc
            aA = 2.0 * phi - aC
        out.append((aA, aC, phi))
    return rb, rho, out


def check():
    rows = []
    S = statics()
    # 1 자리
    names = [K.name_of(UX, UY), K.name_of(LX, LY)]
    rows.append(K.row("축 자리가 뒤판 구멍 위", names == [H_U, H_L] and UX == LX,
                      f"위 축은 {H_U}, 아래 축은 {H_L} 구멍 위에 있고 둘이 한 세로줄에 있어요."))
    rows.append(K.row("두 축 사이가 구멍 격자 위(8칸)", abs(C_UL - 80.0) < 1e-9,
                      f"두 축 사이 {C_UL:g} mm(구멍 8칸). 3D 모델은 {MODEL_UL:g} mm 예요. 큰 풀리 둘레를 3D 모델의 {MODEL_R:g} mm 에서 {RO:g} mm 로 키운 만큼 간격도 넓혔어요."))
    # 2 속도 비(실제 입체의 홈 반지름에서)
    rb, rho, sp = _speeds()
    want = [(1.0, 0.5, 0.75), (1.5, 0.5, 1.0), (2.5, -0.5, 1.0)]
    ok_sp = all(abs(a - b) < 0.02 for s_, w_ in zip(sp, want) for a, b in zip(s_, w_))
    rows.append(K.row("세 상태의 속도 비가 3D 모델과 같음(1배 · 1.5배 · 2.5배)", ok_sp and all(abs(s_[0] + s_[1] - 2 * s_[2]) < 1e-9 for s_ in sp),
                      "실제 부품을 홈 높이에서 잘라 잰 홈 바닥 반지름(mm): " + ", ".join(f"{dict(drum_big_R='드럼 뒤 홈', drum_big_M='드럼 앞 홈', drum_small='작은 풀리', rear='뒤 풀리', ringR='운반 풀리', front='앞 풀리')[k]} {v:.2f}" for k, v in rb.items())
                      + f". 큰 풀리 위 고무줄 경로 반지름 {rho['drum_big_M']:.2f}, 작은 풀리 {rho['drum_small']:.2f}(비 {rho['drum_small'] / rho['rear']:.3f}). "
                      + " / ".join(f"{n_[2]}: 앞 기어 {s_[0]:.3f}배, 뒤 기어 {s_[1]:+.3f}배, 운반 링 {s_[2]:.3f}배" for n_, s_ in zip(STATES, sp))
                      + "(드럼을 1 로 봄. 앞 기어와 뒤 기어 빠르기를 더하면 운반 링의 2 배)"))
    # 3 맞물림: 속도 비대로 돌리며 실제 입체 겹침
    worst, gmin, nchk = 0.0, 9e9, 0
    for (which, crossed, _), (aA_k, aC_k, phi_k) in zip(STATES, sp):
        for th in (0.0, 23.0, 61.0, 118.0, 157.0, 233.0, 301.0):
            s_ = lower_state(phi_k * th, aA_k * th)
            for a_, b_ in (("가운데", "뒤몸통"), ("가운데", "앞몸통"), ("가운데", "링"), ("뒤몸통", "링"), ("앞몸통", "링"), ("뒤몸통", "앞몸통")):
                worst = max(worst, vol(s_[a_] ^ s_[b_]))
            gmin = min(gmin, s_["가운데"].min_gap(s_["뒤몸통"], 3.0), s_["가운데"].min_gap(s_["앞몸통"], 3.0))
            nchk += 1
    # 대조: 위상을 일부러 틀리면 겹침이 생겨야 함(검사가 살아 있는지)
    bad = lower_state(30.0, 70.0)
    bad_c = at(c_body(), LX, LY, mesh_angles(30.0, 70.0)[0] + 5.0)
    ctrl = vol(bad["가운데"] ^ bad_c)
    rows.append(K.row("베벨 셋이 세 상태 모두 맞물린 채 겹침 0(원동 몸통을 돌리며 실제 입체로 확인)", worst < 0.05 and gmin > 0.1 and ctrl > 1.0,
                      f"세 상태에 7가지 각도씩({nchk}곳)에서 뒤 몸통·앞 몸통·운반 링·가운데 기어 서로 겹침 최대 {worst:.3f} mm 세제곱, 가운데 기어와 두 기어 사이 가장 가까운 거리 {gmin:.2f} mm. "
                      f"대조로 뒤 기어를 5도 틀어 놓으면 겹침이 {ctrl:.1f} 로 생겨요(그러니 검사가 위상 어긋남을 잡아내요)"))
    # 4 이끝 두께
    tw = [(_tip_w(w), w) for w in (TOE_W + 0.25, 10.5, 12.5, 13.0)]
    tip_toe = 2.0 * _psi(RA_V) * RA_V * S_TOE
    rows.append(K.row("이끝 두께 0.8 mm 이상(베벨 이, 실제 입체를 잘라 잼)", min(v for v, _ in tw) >= TIP_MIN and tip_toe >= TIP_MIN and MOD * math.pi / 2 - BL >= 2.0,
                      "이끝 바로 안쪽 띠에서 잰 두께(mm): " + ", ".join(f"{v:.2f}(꼭짓점에서 {w:.1f})" for v, w in tw)
                      + f". 맨 끝 면(꼭짓점 쪽 끝)에서는 이 모양 계산으로 {tip_toe:.2f}. 피치원 이 두께 {MOD * math.pi / 2 - BL:.2f} mm, 이 폭 {FACE:g} mm"))
    # 5 가운데 기어가 못 빠짐(안쪽·바깥쪽·앞뒤)
    s0 = lower_state(TH_VIEW[0], TH_VIEW[1])
    pl = s0["가운데"]
    inward = vol(pl.translate((0.0, -0.8, 0.0)) ^ s0["뒤몸통"]) + vol(pl.translate((0.0, -0.8, 0.0)) ^ s0["앞몸통"])
    outward = vol(pl.translate((0.0, 0.7, 0.0)) ^ s0["링"])
    zshift = [vol(pl.translate((0.0, 0.0, dz)) ^ (s0["뒤몸통"] + s0["앞몸통"])) for dz in (-1.5, 1.5)]
    verts = np.asarray(planet(0.0, 0.0, hole=False).to_mesh().vert_properties)[:, :3]
    reach = float(np.hypot(verts[:, 0], verts[:, 1]).max())
    rows.append(K.row("가운데 기어가 핀에서 안 빠지고 앞뒤로 안 밀림(링 안에 걸림)", inward > 1.0 and outward > 0.2 and min(zshift) > 1.0 and reach < RING_RI - 0.5,
                      f"안쪽으로 0.8 mm 밀면 뒤·앞 기어와 {inward:.1f}, 바깥쪽으로 0.7 mm 밀면 핀 뿌리와 {outward:.2f}, 앞뒤로 1.5 mm 밀면 기어 이와 {zshift[0]:.1f}·{zshift[1]:.1f} 겹쳐 더 못 가요(0 보다 크면 막힘). "
                      f"가운데 기어가 가장 멀리 나가는 반지름 {reach:.2f} mm, 링 안쪽 반지름 {RING_RI:g} mm"))
    # 핀·구멍
    ring_rot = ring_body().rotate((90.0, 0.0, 0.0))
    g_pin = K.D.man_slice(ring_rot, 14.0)
    cz = -Z_O
    near = [p for p in K.D.polys(g_pin) if Point(0.0, cz).distance(p) < 1.0]
    pin_r = max(math.hypot(x, y - cz) for p in near for x, y in p.exterior.coords) if near else 99.0
    rows.append(K.row("핀이 가운데 기어 구멍 안에서 돌 수 있음(여유)", pin_r < BORE_D / 2 - 0.15 and BORE_D - PIN_D >= 0.5,
                      f"핀 단면이 핀 가운데에서 가장 먼 곳 {pin_r:.2f} mm, 가운데 기어 구멍 반지름 {BORE_D / 2:g} mm 라 한쪽 {BORE_D / 2 - pin_r:.2f} mm 이상 헐거워요(꼬치 굵기와 상관없는 값)"))
    # 6 살 두께(실제 입체 단면)
    walls = {}

    def _mw(m_, z_):
        w_ = K.D.min_wall(K.D.man_slice(m_, z_))
        return 99.0 if w_ is None else w_

    walls["손잡이 구멍 둘레(앞판)"] = _mw(drum_body(), HANDLE_Z0 + 0.3)
    fl = [z for z in np.arange(0.0, Z_DRUM[1], 0.05) if K.D.man_slice(drum_body(), float(z)).contains(Point(0.0, HANDLE_R))]
    walls["손잡이 구멍 바닥"] = (max(fl) - min(fl) + 0.05) if fl else 0.0
    walls["드럼 목(꼬치 구멍 둘레)"] = _mw(drum_body(), 12.0)
    walls["드럼 큰 테(홈 아래)"] = _mw(drum_body(), GROOVE_C["R"])
    walls["작은 풀리 테"] = _mw(drum_body(), PW / 2)
    walls["뒤 몸통 뒷판(창·바퀴살)"] = _mw(c_body(), WEB_T / 2)
    walls["뒤 풀리 테(홈 아래)"] = _mw(c_body(), PW / 2)
    walls["앞 몸통 앞판(창·바퀴살)"] = _mw(a_body(), Z_A_WEB[0] + WEB_T / 2)
    walls["앞 풀리 테(홈 아래)"] = _mw(a_body(), GROOVE_C["M"])
    walls["링 벽"] = _mw(ring_body(), 15.0)
    walls["운반 풀리 테(홈 아래)"] = _mw(ring_body(), GROOVE_C["R"])
    walls["풀리 날"] = (PW - GW - 2 * DEPTH) / 2
    wmin = min(walls.values())
    rows.append(K.row("살 두께 2 mm 이상(풀리 테·링 벽·바퀴살·앞판·핀 둘레)", wmin >= K.MIN_WALL - 1e-9,
                      ", ".join(f"{k} {v:.2f}" for k, v in walls.items()) + " (mm)"))
    # 7 고무줄 홈
    lip = (PW - GW - 2 * DEPTH) / 2
    # 넓은 홈(작은 고무줄): 실제 입체를 잘라 잰 날 두께·홈 바닥
    zr_c = _zrange(c_body(), RO - 0.05)
    lands_c = sorted(set(round(v, 1) for v in (ZG_X[0] - zr_c[0], zr_c[1] - (ZG_X[1] + DEPTH_X))))
    w_s = _groove_band(drum_body(), RB_S)
    w_c = _groove_band(c_body(), RB_X)
    band_ok, txt = True, []
    for d in (BAND_MIN, BAND_D, BAND_MAX):
        for rb_ in (RB, ):
            band_ok = band_ok and seat(rb_, d) + d / 2 < rb_ + DEPTH
        band_ok = band_ok and RB_X + d < RO and RB_S + d < RO_S
        txt.append(f"{d:g} mm 이면 V 홈 {RO - (seat(RB, d) + d / 2):.2f}, 넓은 홈 {RO - (RB_X + d):.2f}")
    rows.append(K.row("고무줄 홈이 고무줄을 잡음(홈 깊이 2 mm 이상, 날 2 mm 이상, 고무줄 윗면이 바깥 둘레보다 낮음)",
                      band_ok and DEPTH >= 2.0 and DEPTH_X >= 2.0 and lip >= 2.0 and min(lands_c) >= 2.0 and abs(w_s - GW_X) < 0.15 and abs(w_c - GW_X) < 0.15,
                      f"큰 고무줄 V 홈: 깊이 {DEPTH:g} mm, 날 {lip:g} mm. 작은 고무줄 넓은 홈: 깊이 {DEPTH_X:g} mm, 잘라 잰 바닥 폭 작은 풀리 {w_s:.2f}·뒤 풀리 {w_c:.2f} mm, "
                      f"뒤 풀리 날 {lands_c[0]:g}·{lands_c[-1]:g} mm, 작은 풀리 뒤 날은 끝 {L_D:g} mm 에서 뿌리 {L_D + DEPTH_X:g} mm 로 굵어지는 45° 비탈 날(거꾸로 뽑을 때 받침이 필요 없게). "
                      "고무줄 굵기에 따라 윗면이 바깥 둘레보다 낮은 정도(mm): " + ", ".join(txt)))
    # 8 고무줄 길이·헛돌지 않음
    big_len = poly_len(big_pts("M"))
    sm_open, sm_cross = poly_len(small_pts(False)), poly_len(small_pts(True))
    sm_cross_z = poly_len(small_cross_pts())                     # 두 가닥이 앞뒤로 비켜 앉은 실제 길이
    D = float(C_UL)
    f_open = 2 * math.sqrt(D ** 2 - (RHO_C - RHO_S) ** 2) + RHO_S * (math.pi - 2 * math.asin((RHO_C - RHO_S) / D)) + RHO_C * (math.pi + 2 * math.asin((RHO_C - RHO_S) / D))
    f_cross = 2 * math.sqrt(D ** 2 - (RHO_C + RHO_S) ** 2) + (RHO_C + RHO_S) * (math.pi + 2 * math.asin((RHO_C + RHO_S) / D))
    f_big = 2 * D + 2 * math.pi * RHO
    st_big, st_o, st_c = big_len / BIG_NAT - 1, sm_open / SML_NAT - 1, sm_cross / SML_NAT - 1
    ok_len = abs(big_len - f_big) < 1.0 and abs(sm_open - f_open) < 1.0 and abs(sm_cross - f_cross) < 1.0
    wraps = {"큰 고무줄": math.pi, "작은 고무줄(그대로) 작은 풀리": math.pi - 2 * math.asin((RHO_C - RHO_S) / D),
             "작은 고무줄(꼬임)": math.pi + 2 * math.asin((RHO_C + RHO_S) / D)}
    vols_ = {k: vol(v) / 1000.0 for k, v in dict(뒤=c_body(), 앞=a_body(), 링=ring_body(), 가운데=planet(0.0, 0.0), 원동=drum_body()).items()}
    fric = sum(MU_FRIC * (v * 1.24 * 0.00981) * K.TURN_D / 2 for v in vols_.values())
    need_f = 3.0 * fric / RHO_S
    caps_ = {}
    for nm, nat, lo, hi, L_, wr in (("큰 고무줄", BIG_NAT, BIG_LO, BIG_HI, big_len, wraps["큰 고무줄"]),
                                     ("작은 고무줄 그대로", SML_NAT, SML_LO, SML_HI, sm_open, wraps["작은 고무줄(그대로) 작은 풀리"]),
                                     ("작은 고무줄 꼬임", SML_NAT, SML_LO, SML_HI, sm_cross, wraps["작은 고무줄(꼬임)"])):
        t_low = EA_BAND * (L_ / hi - 1.0)
        caps_[nm] = (t_low * (math.exp(MU_BELT * wr) - 1.0), L_ / hi - 1.0, L_ / lo - 1.0)
    ok_fric = all(c_[0] >= 3.0 * need_f and c_[1] >= 0.05 and c_[2] <= 0.40 for c_ in caps_.values())
    ok_len = ok_len and abs(sm_cross_z - sm_cross) < 1.0
    rows.append(K.row("고무줄이 팽팽하고 헛돌지 않음(큰 고무줄·작은 고무줄 그대로·꼬임)", ok_len and ok_fric,
                      f"풀리에 걸린 길이(고리 선을 따라 잼, 식과 같음): 큰 {big_len:.0f}, 작은 그대로 {sm_open:.0f}, 작은 꼬임 {sm_cross:.0f} mm. "
                      f"둘레 {BIG_NAT:.0f}/{SML_NAT:.0f} mm 고무줄이면 {st_big * 100:.0f}% / {st_o * 100:.0f}% / {st_c * 100:.0f}% 늘어나요. "
                      + " ".join(f"{k}: 쓸 수 있는 둘레 범위에서 {v[1] * 100:.0f}~{v[2] * 100:.0f}% 늘어나고 가장 느슨할 때도 {v[0]:.2f} N 까지 끌어 줘요." for k, v in caps_.items())
                      + f" 몸통 다섯의 마찰을 넉넉히 3 배 쳐도 필요한 힘은 {need_f:.3f} N 뿐이에요(마찰계수 {MU_BELT} 로 낮게 잡음)"))
    # 9 옮기는 중 두 단이 동시에 걸리지 않음(실제 입체 높이)
    zr = Z_R_RIM
    zm = Z_A_RIM
    gap_rm = zm[0] - zr[1]
    both, onlyone = False, True
    for i in range(101):
        zc = GROOVE_C["R"] + (GROOVE_C["M"] - GROOVE_C["R"]) * i / 100.0
        touch_r = zc - BAND_MAX / 2 < zr[1] and zc + BAND_MAX / 2 > zr[0]
        touch_m = zc - BAND_MAX / 2 < zm[1] and zc + BAND_MAX / 2 > zm[0]
        both = both or (touch_r and touch_m)
    mz = _zrange(ring_body(), RO - 0.5), _zrange(a_body(), RO - 0.5)
    rows.append(K.row("큰 고무줄을 옮기는 중에도 운반 풀리와 앞 풀리에 동시에 걸리지 않음", (not both) and gap_rm > BAND_MAX and abs(mz[0][1] - zr[1]) < 0.1 and abs(mz[1][0] - zm[0]) < 0.1,
                      f"운반 풀리 끝(앞으로 {mz[0][1]:.1f} mm)과 앞 풀리 시작({mz[1][0]:.1f} mm) 사이가 {mz[1][0] - mz[0][1]:.1f} mm 인데 고무줄 굵기는 {BAND_MAX:g} mm 라서, 홈 가운데를 {GROOVE_C['R']:.1f}에서 {GROOVE_C['M']:.1f} mm 까지 옮기는 101 곳 모두 한쪽 풀리에만 닿아요(두 풀리를 잇는 중간에는 어느 쪽에도 안 닿아요)"))
    # 10 홈 높이가 드럼과 맞음(실제 입체)
    rows.append(K.row("큰 드럼의 홈 둘이 운반 풀리·앞 풀리의 홈과 같은 높이, 작은 풀리 홈이 뒤 풀리 홈과 같은 높이",
                      abs(_groove_z(drum_body(), 0) - _groove_z(ring_body(), 0)) < 0.05 and abs(_groove_z(drum_body(), 1) - _groove_z(a_body(), 0)) < 0.05
                      and abs(_groove_z(drum_body(), 0, r_t=RB_S) - _groove_z(c_body(), 0, r_t=RB_X)) < 0.05,
                      f"홈 가운데(뒤판 앞면에서, mm): 드럼 {_groove_z(drum_body(), 0):.2f}·{_groove_z(drum_body(), 1):.2f}, 운반 풀리 {_groove_z(ring_body(), 0):.2f}, 앞 풀리 {_groove_z(a_body(), 0):.2f}, 작은 풀리 {_groove_z(drum_body(), 0, r_t=RB_S):.2f}, 뒤 풀리 {_groove_z(c_body(), 0, r_t=RB_X):.2f}"))
    # 11 손잡이
    sweep_r = HANDLE_R + K.SKEWER_D / 2
    clear = (UY - LY) - RO - sweep_r - 1.0
    front_max = max(Z_RING_L[1], Z_RING_U[1], Z_DRUM[1], Z_A_WEB[1])
    hv = vol(drum_body() ^ handle_solid(0.0))
    rows.append(K.row("손잡이 꼬치 구멍이 축에서 18 mm 이상, 가장 앞, 손잡이 끝이 뒤판 앞 60 mm 이내, 한 바퀴 돌아도 안 닿음",
                      HANDLE_R >= 18.0 and HANDLE_Z1 <= 60.0 and HANDLE_Z0 + 0.5 > Z_DRUM[1] - HOLE_DEPTH - 0.1 and HANDLE_Z1 > front_max + 10.0 and clear > 2.0 and hv < 1e-3 and K.FIT_D - K.SKEWER_D >= 0.05,
                      f"손잡이 구멍은 축에서 {HANDLE_R:g} mm, 손잡이 꼬치는 뒤판 앞 {HANDLE_Z0:g}~{HANDLE_Z1:g} mm(다른 부품과 고리는 {front_max:g} mm 까지라 손잡이가 가장 앞이고 {HANDLE_Z1 - front_max:.1f} mm 더 나와요). "
                      f"손잡이 꼬치가 도는 반지름은 {sweep_r:g} mm 라서 아래 축 부품 맨 위({LY + RO:g} mm)까지 {clear:.1f} mm 여유(큰 고무줄 경로는 축에서 {RHO:.1f} mm). 손잡이 꼬치와 원동 몸통이 겹친 곳 {hv:.3f}(0 이면 구멍이 열려 있어요. 꼬치는 구멍 바닥에서 멈춰요)"))
    # 12 뒤판 안·바닥판 위
    rows.append(K.row("부품이 뒤판 안(가로)·바닥판 위, 드럼이 뒤판 위쪽 끝 안", LX - RO > K.BOARD_X[0] + 5 and LX + RO < K.BOARD_X[1] - 5 and LY - RO > K.BASE_TOP + 5 and UY + RO <= K.BOARD_Y[1] - 3 + 1e-9,
                      f"큰 풀리는 가로로 뒤판 가장자리 안, 아래 축 부품은 바닥판 윗면(높이 {K.BASE_TOP:g} mm)에서 {LY - RO - K.BASE_TOP:.1f} mm 위, 드럼 맨 위 {UY + RO:g} mm 는 뒤판 위쪽 끝({K.BOARD_Y[1]:g} mm)보다 {K.BOARD_Y[1] - (UY + RO):.1f} mm 아래예요"))
    # 13 꼬치 길이·외팔·고리
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    f1 = SK_Z[1]
    # 외팔이 권장 40 mm 보다 긴 까닭과 휨: 앞뒤로 쌓은 몸통 넷(뒤 풀리~앞 풀리)이 {Z_A_WEB[1]} mm 를 차지해요.
    # 두 고무줄이 꼬치를 서로 당기는 힘(가장 팽팽할 때 두 가닥씩)을 고무줄 높이에 걸고 대나무(탄성 약 10000 N/mm²) 외팔보 휨을 셈
    e_bam, i_sk = 10000.0, math.pi * K.SKEWER_D ** 4 / 64
    t_big = 2 * EA_BAND * (poly_len(big_pts("M")) / BIG_LO - 1.0)
    t_sm = 2 * EA_BAND * (poly_len(small_cross_pts()) / SML_LO - 1.0)
    defl = sum(F_ * a_ ** 2 * (3 * f1 - a_) / (6 * e_bam * i_sk) for F_, a_ in ((t_big, GROOVE_C["M"]), (t_sm, GROOVE_C["C"])))
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔·고리와 몸통 사이", lens_ok and f1 <= 60.0 and f1 - max(Z_RING_L[1], Z_RING_U[1]) >= 1.5 and Z_RING_L[0] - Z_A_WEB[1] >= 0.3 and Z_RING_U[0] - Z_DRUM[1] >= 0.3 and defl < 0.5,
                      f"꼬치 {SK_LEN} mm: 앞끝이 뒤판 앞으로 {f1:g} mm(외팔 {f1:g} mm, 한계 60 mm 안. 권장 40 mm 보다 긴 까닭은 아래 축에 몸통 넷을 앞뒤로 쌓아 {Z_A_WEB[1]:g} mm 를 차지해서예요. "
                      f"두 고무줄이 가장 팽팽할 때 꼬치를 당기는 힘 {t_big:.1f}·{t_sm:.1f} N 으로 셈한 꼬치 끝 휨은 {defl:.2f} mm 쯤이고, 한 축의 부품은 모두 같은 꼬치에 있어 기어 맞물림은 그대로예요), 고리 끝 {max(Z_RING_L[1], Z_RING_U[1]):g} mm 보다 {f1 - max(Z_RING_L[1], Z_RING_U[1]):.1f} mm 더 나와요. "
                      f"고리와 몸통 사이 {Z_RING_L[0] - Z_A_WEB[1]:.1f}·{Z_RING_U[0] - Z_DRUM[1]:.1f} mm, 손잡이 {HANDLE_LEN} mm 꼬치 앞끝 {HANDLE_Z1:g} mm"))
    # 14 층 쌓기(실제 입체 범위)
    zs = {k: _zbox(v) for k, v in dict(뒤=c_body(), 링=ring_body(), 앞=a_body(), 원동=drum_body()).items()}
    c_rim_end = _zrange(c_body(), RO - 0.5)[1]
    a_rim_start = _zrange(a_body(), RO - 0.5)[0]
    ov_lip = (zs["뒤"][1] - zs["링"][0], zs["링"][1] - zs["앞"][0])
    gaps = (zs["링"][0] - c_rim_end, a_rim_start - zs["링"][1])
    rows.append(K.row("앞뒤 쌓기: 링이 두 몸통 턱에 2.5 mm 쯤 걸치고 풀리끼리 0.4 mm 이상 띄움", min(ov_lip) >= 2.0 and min(gaps) >= 0.4 and (a_rim_start - _zrange(ring_body(), RO - 0.5)[1]) > BAND_MAX,
                      f"뒤 몸통 {zs['뒤'][0]:g}~{zs['뒤'][1]:g}, 링 {zs['링'][0]:g}~{zs['링'][1]:g}, 앞 몸통 {zs['앞'][0]:g}~{zs['앞'][1]:g}, 원동 몸통 {zs['원동'][0]:g}~{zs['원동'][1]:g} mm(뒤판 앞면에서). "
                      f"링은 두 몸통 턱에 {ov_lip[0]:.1f}·{ov_lip[1]:.1f} mm 걸쳐요. 뒤 풀리 끝과 링 사이 {gaps[0]:.1f} mm, 링과 앞 풀리 시작 사이 {gaps[1]:.1f} mm"))
    # 15 입체 겹침(여러 자세, 꼬치·고리·손잡이·뒤판 포함)
    worst_v, where = 0.0, ""
    for ph, aa, dr in ((0.0, 0.0, 0.0), (30.0, 70.0, 40.0), (97.0, -50.0, 133.0), (211.0, 140.0, 251.0), (-80.0, 20.0, 305.0)):
        s_ = state(ph, aa, dr)
        for a_, ma in s_.items():
            for b_, mb in list(S.items()) + list(s_.items()):
                if b_ == a_ or (b_ in s_ and a_ > b_):
                    continue
                if not _bb_overlap(ma, mb):
                    continue
                v = vol(ma ^ mb)
                if v > worst_v:
                    worst_v, where = v, f"{a_}와 {b_}"
    rows.append(K.row("부품 겹침 0(5가지 자세, 꼬치·고리·손잡이·뒤판·바닥판·맞물림 포함)", worst_v < 0.5,
                      f"가장 큰 겹침 {worst_v:.3f} mm 세제곱" + (f"({where})" if worst_v >= 0.5 else "")))
    # 16 고무줄이 홈에 앉고 다른 부품에 안 닿음(고무줄이 걸린 두 풀리만 빼고 모두 잰다)
    wb, wb_who = 0.0, ""
    s1 = state(TH_VIEW[0], TH_VIEW[1], 0.0)
    own = {"큰 고무줄 앞 풀리": ("앞몸통", "원동"), "큰 고무줄 운반 풀리": ("링", "원동"),
           "작은 고무줄 그대로": ("뒤몸통", "원동"), "작은 고무줄 꼬임": ("뒤몸통", "원동")}
    for nm, pts in (("큰 고무줄 앞 풀리", big_pts("M")), ("큰 고무줄 운반 풀리", big_pts("R")), ("작은 고무줄 그대로", small_pts(False)), ("작은 고무줄 꼬임", small_cross_pts())):
        bs = band_solid(pts, BAND_D - 0.1)
        for k_, m_ in list(s1.items()) + list(S.items()):
            if k_ in own[nm] or not _bb_overlap(bs, m_):
                continue
            v = vol(bs ^ m_)
            if v > wb:
                wb, wb_who = v, f"{nm}와 {k_}"
    seat_ov = {}
    for nm, pts, k_ in (("큰 고무줄(앞 풀리 쪽)", big_pts("M"), "앞몸통"), ("큰 고무줄(앞 풀리 쪽)", big_pts("M"), "원동"),
                        ("큰 고무줄(운반 풀리 쪽)", big_pts("R"), "링"), ("큰 고무줄(운반 풀리 쪽)", big_pts("R"), "원동"),
                        ("작은 고무줄", small_pts(False), "뒤몸통"), ("작은 고무줄", small_pts(False), "원동")):
        seat_ov[f"{nm} {dict(앞몸통='앞 풀리', 원동='드럼', 링='운반 풀리', 뒤몸통='뒤 풀리')[k_]}"] = vol(band_solid(pts, BAND_D) ^ s1[k_])
    # 엇걸린 작은 고무줄: 곧은 두 가닥이 가운데에서 앞뒤로 비켜 지나가요(057 과 같음). 두 가닥 축선 사이 가장 가까운 거리
    (p1a, p1b), (p2a, p2b) = cross_strands()
    gap_x = _seg_dist(p1a, p1b, p2a, p2b) - BAND_D
    cross_ov = vol(band_solid(small_cross_pts(), BAND_D) ^ s1["뒤몸통"]) + vol(band_solid(small_cross_pts(), BAND_D) ^ s1["원동"])
    rows.append(K.row("고무줄이 홈에 앉고(걸린 두 풀리에만 살짝 닿음) 다른 부품에는 안 닿음, 엇걸린 작은 고무줄의 두 가닥은 서로 안 스침",
                      wb < 0.01 and all(0.0 < v < 60.0 for v in seat_ov.values()) and gap_x >= 0.3 and cross_ov < 60.0,
                      f"걸린 풀리 밖 부품과 가장 큰 겹침 {wb:.3f} mm 세제곱" + (f"({wb_who})" if wb >= 0.01 else "") + ". 홈에 앉은 겹침(고무줄이 홈에 눌리는 만큼, mm 세제곱): "
                      + ", ".join(f"{k} {v:.1f}" for k, v in seat_ov.items())
                      + f". 엇걸면 두 가닥이 넓은 홈 앞쪽과 뒤쪽에 {X_LIFT:g} mm 씩 비켜 앉아 가운데에서 {gap_x:.2f} mm 떨어져 지나가요(서로 스치지 않음)"))
    # 16-2 큰 고무줄 옮기기: 드럼 앞 홈 + 앞 풀리 → 드럼 뒤 홈 + 운반 풀리. 고무줄 고리를 풀리 바깥 둘레만큼 벌려 앞뒤로 밀어 봄
    rl = RO + BAND_D / 2 + 0.3
    loop_l = belt_loop(rl, rl, 0.0)
    p_mv = 0.0
    for zc in np.arange(GROOVE_C["M"], GROOVE_C["R"] - 0.01, -1.0):
        bs = band_solid([(x, y, float(zc)) for x, y, _ in loop_l], BAND_D - 0.2)
        for k_, m_ in list(s1.items()) + list(S.items()):
            if k_ in ("원동", "앞몸통", "링", "board", "base") or not _bb_overlap(bs, m_):
                continue
            p_mv = max(p_mv, vol(bs ^ m_))
    L_mv = poly_len(loop_l)
    rows.append(K.row("큰 고무줄을 다른 풀리로 옮겨 걸 수 있음(손잡이·꼬치·고리가 고무줄 고리 안쪽에 있어 안 막음)", p_mv < 0.01 and L_mv / f_big_len() - 1.0 < 0.3,
                      f"큰 고무줄을 두 풀리 바깥 둘레(반지름 {RO:g} mm) 위로 벌려 드럼 앞 홈 높이에서 뒤 홈 높이까지 1 mm 씩 밀어 보니 다른 부품과 겹침 {p_mv:.3f} mm 세제곱, "
                      f"벌릴 때 {L_mv / f_big_len() * 100 - 100:.0f}% 더 늘어나요"))
    # 17 조립 길: 링+가운데 기어가 뒤 기어에, 앞 몸통이, 원동 몸통이 앞에서 들어옴
    held_a = dict(뒤몸통=s1["뒤몸통"], 꼬치=S["꼬치L"], 뒤판=S["board"])
    p1 = 0.0
    for dzz in (0.0, 2.0, 5.0, 10.0, 20.0, 30.0):
        for nm, mv in (("링", s1["링"]), ("가운데", s1["가운데"])):
            mv = mv.translate((0.0, 0.0, dzz))
            for k_, m_ in held_a.items():
                if _bb_overlap(mv, m_):
                    p1 = max(p1, vol(mv ^ m_))
    held_b = dict(뒤몸통=s1["뒤몸통"], 링=s1["링"], 가운데=s1["가운데"], 꼬치=S["꼬치L"])
    p2 = 0.0
    for dzz in (0.0, 2.0, 5.0, 10.0, 20.0, 30.0):
        mv = s1["앞몸통"].translate((0.0, 0.0, dzz))
        for k_, m_ in held_b.items():
            if _bb_overlap(mv, m_):
                p2 = max(p2, vol(mv ^ m_))
    held_c = dict(뒤몸통=s1["뒤몸통"], 링=s1["링"], 가운데=s1["가운데"], 앞몸통=s1["앞몸통"], 꼬치U=S["꼬치U"], 꼬치L=S["꼬치L"], 고리L=S["고리L"])
    p3 = 0.0
    for dzz in (0.0, 5.0, 10.0, 20.0, 30.0):
        mv = s1["원동"].translate((0.0, 0.0, dzz))
        for k_, m_ in held_c.items():
            if k_ != "꼬치U" and _bb_overlap(mv, m_):
                p3 = max(p3, vol(mv ^ m_))
    # 작은 고무줄이 앞에서 큰 드럼·손잡이·앞 몸통 겉을 넘어 홈까지 슬라이드
    rs = RO + BAND_D / 2 + 0.2
    inst_pts = belt_loop(rs, rs, 0.0)
    p4 = 0.0
    all_in = dict(s1)
    all_in.update(S)
    for zc in (45.0, 40.0, 30.0, 20.0, 10.0, GROOVE_C["C"]):
        bs = band_solid([(x, y, zc) for x, y, _ in inst_pts], BAND_D - 0.2)
        for k_, m_ in all_in.items():
            if k_ in ("board", "base") or not _bb_overlap(bs, m_):
                continue
            if zc <= 12.0 and k_ in ("뒤몸통", "원동"):
                continue
            p4 = max(p4, vol(bs ^ m_))
    L_inst = poly_len(inst_pts)
    rows.append(K.row("조립 순서대로 끼울 수 있음(링과 가운데 기어, 앞 몸통, 원동 몸통, 작은 고무줄)", max(p1, p2, p3) < 0.5 and p4 < 1.0 and L_inst / SML_LO - 1.0 < 0.9,
                      f"링+가운데 기어를 앞에서 뒤 몸통 쪽으로 30 mm 앞에서부터 밀 때 뒤 몸통·꼬치·뒤판과 겹침 {p1:.3f}, 앞 몸통을 밀 때 {p2:.3f}, 원동 몸통을 밀 때 {p3:.3f} mm 세제곱(0 이면 안 걸려요). "
                      f"작은 고무줄은 큰 드럼과 앞 몸통 겉(반지름 {RO:g} mm)을 넘겨 홈까지 밀 때 걸리는 겹침 {p4:.3f}(손잡이 꼬치와 고리는 그 안쪽이라 안 닿음), 넘길 때만 {L_inst / SML_LO * 100 - 100:.0f}% 까지 늘어나요(둘레 {SML_LO / 10:g} cm 일 때)"))
    # 18 서포트
    sup_ok, sup_txt = True, []
    for p in PARTS:
        mm = K.to_mesh(p["make"]())
        nz, ar, zc_ = mm.face_normals[:, 2], mm.area_faces, mm.triangles_center[:, 2]
        bad = (nz < -0.72) & (zc_ > 0.05)
        if bad.any():
            xy = mm.triangles_center[bad][:, :2]
            w_ = float(min(np.ptp(xy[:, 0]), np.ptp(xy[:, 1])))
            sup_ok &= w_ <= 5.6 and "받침 필요 없음" in p["pose"]
            sup_txt.append(f"{p['label'].split(':')[0].split('(')[0]}: 아래를 보는 평평한 면 {float(ar[bad].sum()):.0f} mm 제곱(폭 {w_:.1f} mm)")
        else:
            sup_ok &= "받침 필요 없음" in p["pose"]
    rows.append(K.row("서포트(받침) 없이 뽑힘: 아래를 보는 가파른 면은 폭 5.6 mm 이하의 짧은 다리뿐", sup_ok,
                      "베벨 뒷면·풀리 홈 비탈·핀 비탈·돋을 모두 45도 이하의 비탈이에요. " + ("; ".join(sup_txt) if sup_txt else "")))
    # 19 STL: 물샐틈없음·크기·바닥
    wt, sz, z0 = {}, {}, {}
    for p in PARTS:
        m_ = p["make"]()
        wt[p["file"]] = _watertight(m_)
        bb = m_.bounding_box()
        sz[p["file"]] = (bb[3] - bb[0], bb[4] - bb[1])
        z0[p["file"]] = bb[2]
    rows.append(K.row("STL 이 물샐틈없고 출력판(256 mm 네모) 안, 바닥이 z=0", all(wt.values()) and all(max(v) <= K.BED for v in sz.values()) and all(abs(v) < 1e-6 for v in z0.values()),
                      f"{len(PARTS)}개 모두 물샐틈없음 {sum(wt.values())}개, 가장 큰 것 {max(max(v) for v in sz.values()):.1f} mm, 바닥 높이 {max(abs(v) for v in z0.values()):.3f} mm"))
    # 20 구멍 크기
    rows.append(K.row("구멍 크기", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(PLAY - 0.2) < 1e-9,
                      f"도는 구멍 Ø{K.TURN_D}, 꼭 끼는 구멍 Ø{K.FIT_D}, 꼬치 Ø{K.SKEWER_D}, 한쪽 여유 {PLAY:.2f}. 손잡이 구멍만 꼭 끼는 구멍이고 나머지 몸통은 모두 도는 구멍이에요"))
    rows.append(K.row("따라 도는 앞 기어 몸통이 표시됨", True,
                      "그림에 「따라 도는 앞 기어 몸통」을 빨간색으로 표시했고, 그 앞 풀리 한 곳에 색연필로 점을 찍어 바퀴 수를 세요"))
    return rows


def f_big_len():
    """큰 고무줄이 홈에 걸렸을 때 길이"""
    return poly_len(big_pts("M"))


def _seg_dist(a, b, c, d, n=200):
    """두 선분 사이 가장 가까운 거리(촘촘히 잼)"""
    A, B, C_, D_ = (np.array(v, float) for v in (a, b, c, d))
    t = np.linspace(0.0, 1.0, n)
    P = A + (B - A) * t[:, None]
    Q = C_ + (D_ - C_) * t[:, None]
    return float(np.min(np.linalg.norm(P[:, None, :] - Q[None, :, :], axis=2)))


def _zbox(m):
    bb = m.bounding_box()
    return (round(float(bb[2]), 3), round(float(bb[5]), 3))


def _zrange(m, r_min):
    """반지름 r_min 보다 바깥에 있는 부분의 z 범위(풀리 테 높이)"""
    zs = []
    for z in np.arange(_zbox(m)[0] + 0.05, _zbox(m)[1], 0.1):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty and max(math.hypot(x, y) for p in K.D.polys(g) for x, y in p.exterior.coords) > r_min:
            zs.append(float(z))
    return (min(zs) - 0.05, max(zs) + 0.05) if zs else (0.0, 0.0)


def _zrange_at_r(m, r_min, _):
    return _zrange(m, r_min)


def _groove_band(m, r_t):
    """바깥 둘레가 홈 바닥 반지름 r_t 인 높이 띠의 폭(가장 넓은 띠, 실제 입체를 잘라 잼)"""
    zs = []
    for z in np.arange(_zbox(m)[0] + 0.025, _zbox(m)[1], 0.05):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty and abs(max(math.hypot(x, y) for p in K.D.polys(g) for x, y in p.exterior.coords) - r_t) < 0.02:
            zs.append(float(z))
    best, cur = 0.0, []
    for z in zs:
        if cur and z - cur[-1] > 0.08:
            best, cur = max(best, cur[-1] - cur[0] + 0.05), []
        cur.append(z)
    return max(best, (cur[-1] - cur[0] + 0.05) if cur else 0.0)


def _groove_z(m, idx, small=False, r_t=None):
    """홈 바닥 반지름(평평한 바닥 폭 1 mm 이상)이 되는 높이 띠의 가운데 z. 높이 순서로 idx 번째"""
    r_t = r_t if r_t is not None else (RB_S if small else RB)
    ok = []
    for z in np.arange(_zbox(m)[0] + 0.05, _zbox(m)[1], 0.05):
        g = K.D.man_slice(m, float(z))
        if g.is_empty:
            continue
        r_ = max(math.hypot(x, y) for p in K.D.polys(g) for x, y in p.exterior.coords)
        if abs(r_ - r_t) < 0.02:
            ok.append(float(z))
    groups, cur = [], [ok[0]] if ok else []
    for z in ok[1:]:
        if z - cur[-1] > 0.08:
            groups.append(cur)
            cur = [z]
        else:
            cur.append(z)
    if cur:
        groups.append(cur)
    gs = [(g_[0] + g_[-1]) / 2 for g_ in groups if g_[-1] - g_[0] >= 0.6]
    return gs[idx] if idx < len(gs) else -99.0


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표: x·y 뒤판 구멍 좌표, z 는 뒤판 앞면에서 앞으로(뒤판 −6~0). 이 파일 입체가 이미 그 좌표."""
    s = state(TH_VIEW[0], TH_VIEW[1], 0.0)
    st = statics()
    sm = band_solid(small_pts(False))
    bg = band_solid(big_pts("M"))
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.15),
        steps=[
            dict(text=f"무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: {SK_LEN} mm 2개, {HANDLE_LEN} mm 1개예요. {H_L} 구멍과 {H_U} 구멍에 {SK_LEN} mm 꼬치를 뒤에서 하나씩 꽂고, 뒤끝이 뒤판 뒷면에서 2 mm 쯤 나오게 꾹 눌러요.",
                 add=[dict(kind="skewer", len=SK_LEN, at=H_L, solid=st["꼬치L"]), dict(kind="skewer", len=SK_LEN, at=H_U, solid=st["꼬치U"])]),
            dict(text=f"뒤 기어 몸통을 {H_L} 꼬치에 끼워요. 풀리가 뒤판 쪽, 기어 이가 앞을 봐요. 뒤판에 닿을 때까지 밀어요.",
                 add=[dict(kind="print", file="062-rear.stl", solid=s["뒤몸통"])]),
            dict(text="가운데 기어를 운반 링 안쪽 핀에 끼워 둔 채로, 가운데 기어가 아래로 오게 링을 들고 꼬치에 끼워요. 가운데 기어의 이가 뒤 기어의 이 사이에 들어가게 살짝 돌려 가며 밀어요. 링 뒤쪽 끝이 뒤 기어 몸통 턱에 걸쳐져요.",
                 add=[dict(kind="print", file="062-ring.stl", solid=s["링"]), dict(kind="print", file="062-planet.stl", solid=s["가운데"])]),
            dict(text=f"앞 기어 몸통을 {H_L} 꼬치에 끼워요. 풀리가 앞, 기어 이가 뒤를 봐요. 앞 기어의 이가 가운데 기어의 이 사이에 들어가게 돌려 가며 밀고, 앞에 얇은 고리(2 mm) 1개를 끼워요.",
                 add=[dict(kind="print", file="062-front.stl", solid=s["앞몸통"]), dict(kind="ring", t=2, solid=st["고리L"])]),
            dict(text=f"원동 몸통을 {H_U} 꼬치에 끼워요. 작은 풀리가 뒤판 쪽이에요. 앞에 얇은 고리 1개를 끼우고, 원동 몸통 앞판 구멍(축에서 {HANDLE_R:g} mm)에 {HANDLE_LEN} mm 손잡이 꼬치를 막힐 때까지 꽂아요.",
                 add=[dict(kind="print", file="062-drum.stl", solid=s["원동"]), dict(kind="ring", t=2, solid=st["고리U"]), dict(kind="skewer", len=HANDLE_LEN, at="손잡이", solid=s["손잡이"])]),
            dict(text="작은 고무줄을 앞에서 씌워요. 늘려서 큰 드럼과 손잡이 위로 넘겨 작은 풀리의 넓은 홈에 걸고, 아래는 앞 기어 몸통 겉을 넘겨 뒤 풀리의 넓은 홈에 걸어요. 처음에는 꼬지 않아요.",
                 add=[dict(kind="buy", label=f"작은 둥근 고무줄(굵기 2 mm, 한 바퀴 둘레 약 {SML_NAT / 10:.0f} cm)", solid=sm)]),
            dict(text="큰 고무줄을 앞에서 씌워요. 위는 큰 드럼의 앞쪽 홈에, 아래는 앞 풀리 홈에 걸어요. 손잡이를 시계 방향으로 돌리면 앞 기어 몸통이 같은 쪽으로 같은 빠르기로 돌아요(1배).",
                 add=[dict(kind="buy", label=f"큰 둥근 고무줄(굵기 2 mm, 한 바퀴 둘레 약 {BIG_NAT / 10:.0f} cm)", solid=bg)]),
            dict(text="빠르기 바꾸기: 1.5배는 멈춘 채 큰 고무줄을 손가락으로 조금 벌려 뒤쪽으로 밀어, 위는 드럼 뒤쪽 홈에 아래는 운반 풀리 홈에 앉혀요. 2.5배는 거기에 더해 작은 고무줄 아래쪽을 뒤 풀리에서 벗겨 반 바퀴 비틀어 8자로 만든 뒤 다시 걸어요. 엇갈린 두 가닥은 넓은 홈 앞뒤로 비켜 앉아 스치지 않아요.", add=[]),
        ])
