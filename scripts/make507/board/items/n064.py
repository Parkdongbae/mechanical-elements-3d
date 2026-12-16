# 064 점프 운동(웜과 캠) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m064.ts, 설계표 docs/mm507-sheets/064.md 를 따라 만듦.
# 웜(오른나사 1줄)이 위의 웜 휠(이 24개)을 천천히 돌린다. 웜 휠 허브 뒤끝의 「핀(지느러미)」이 달팽이 캠 앞면의 「반쯤 잘린 속 빈 축」
# (180° 만 남은 반달 고리)의 한 끝을 밀어 캠을 돌린다. 캠의 나선이 레버 끝을 천천히 들어 올리고, 가장 높은 모서리를 지나면
# 잎스프링에 눌린 레버가 캠의 곧은 절벽을 밀어 캠을 휠보다 앞으로 「툭」 돌려 버린다(도약). 레버는 뚝 떨어지고,
# 캠은 핀이 반달 고리 끝을 다시 따라잡을 때까지 멈춰 있다. 웜 24바퀴(휠 한 바퀴)에 한 번 되풀이.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 이 파일의 조립 입체는 모두 뒤판 앞면 z = 0(뒤판 z −6~0).
# 웜·웜 휠 맞물림은 031 의 방법(비대칭 나사산을 세워 뽑는 웜, 웜으로 판 포락 이)을 이 파일 안으로 베껴 와서 「L 좌표」
# (웜 휠 가운데 원점, 웜이 위, 왼나사)에서 만들고, 조립 자리로는 위아래를 뒤집어(거울) 놓는다 → 웜이 아래, 오른나사(모델과 같음).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 64
NAME = "점프 운동 (웜과 캠)"
MODEL = "m064"

DEG = math.pi / 180

# ═════════════════ 맞물림 치수(031 과 같은 웜, 웜 휠 이 24개) ═════════════════
MOD = 2.5                        # 모듈(모델 0.06 × 50 = 3 → 2.5: 031 에서 뽑아 본 웜을 그대로 씀)
P_AX = math.pi * MOD             # 웜 축 방향 피치 = 웜 휠 이 간격 7.854
NG = 24                          # 웜 휠 잇수(모델과 같음)
RG = NG * MOD / 2                # 웜 휠 피치 반지름 30
RW = 10.0                        # 웜 피치 반지름(모델 7.2 → 10: 굴대 자리, 확실한 스스로 잠김)
CD = RG + RW                     # 두 축 사이 거리 40 = 구멍 4칸
A_R = 45.0 * DEG                 # 웜 나사산 옆면 각(축 단면): 세워 뽑을 때 아래를 보는 쪽
A_L = 20.0 * DEG
S_W = 3.6                        # 웜 나사산 두께(피치 반지름에서)
ADD_W = 2.0
DED_W = 2.5
RW_TIP = RW + ADD_W              # 12
RW_ROOT = RW - DED_W             # 7.5
CLR = 0.25                       # 이 사이 틈(한쪽, 옆면에 수직)
TIP_CLR = 0.5                    # 웜 이끝 ↔ 웜 휠 이뿌리
RG_TIP = CD - RW_ROOT - 0.7      # 웜 휠 이끝 반지름 31.8(웜 뿌리와 0.7 mm)
RG_ROOT = CD - RW_TIP - TIP_CLR  # 웜 휠 이뿌리 반지름 27.5
GW = 8.0                         # 웜 휠 이 폭(앞뒤)
LEAD = math.atan(P_AX / (2 * math.pi * RW))   # 리드각 7.1°

# ═════════════════ 자리 ═════════════════
HOLE_H = "O8"                    # 웜 휠·캠 꼬치 (40, 90) — 모델 허브 (46, 85)
HOLE_FIX = "O2"                  # 받침 고정 꼬치 (40, 30) — 받침 아래 돋을 속
HOLE_PV = "B13"                  # 레버 받침점 (−90, 140) — 모델 (−85, 136)
HOLE_LEAF = ("A15", "C15")       # 잎스프링 뿌리 블록 (−100, 160), (−80, 160)
XH, YH = K.hole(HOLE_H)
XF, YF = K.hole(HOLE_FIX)
PVX, PVY = K.hole(HOLE_PV)
YW = YH - CD                     # 웜 축 높이 50
ZW = 36.0                        # 웜 축 = 웜 휠 가운데 면(뒤판 앞면에서). 손잡이 꼬치와 뒤판 사이 손가락 자리 12 mm 이상
MODEL_H = (0.92 * 50, 1.70 * 50)
MODEL_PL = (-1.70 * 50, 2.72 * 50)

# 웜(L 좌표의 웜 로컬: x = 웜 축)
ARM_IN, ARM_OUT = 24.0, 36.0     # 받침 팔 안쪽·바깥 면 |x|
AX_GAP = 0.3
XL = -(ARM_IN - AX_GAP)          # 웜 왼끝 면 −23.7
XC = ARM_IN + RW_ROOT            # 오른쪽 45° 원뿔 꼭짓점 31.5
J_R = 4.0                        # 굴대 반지름(Ø8: 옆으로 밀 때 층 사이 응력 12 N/mm² 아래, shaft_stress 검사)
BORE_R = J_R + 0.2               # 팔 홈 반지름(한쪽 0.2)
X_JR0 = XC - J_R
X_LJ = -(ARM_OUT + 0.5)          # 왼 굴대 끝 −36.5
CR_X0 = ARM_OUT + 0.5            # 손잡이 허브 안쪽 면 36.5
CR_X1 = CR_X0 + 8.5              # 바깥 면 45
CR_HUB_R = 8.0
CR_ARM_T = 5.0
CR_ARM_W = 12.0
KNOB_R = 20.0                    # 손잡이 꼬치 구멍이 웜 축에서 떨어진 거리
PAD_R = 6.0
KNOB_FLOOR = 2.0
KNOB_LEN = 30
KNOB_X0 = CR_X0 + KNOB_FLOOR

# 받침(뒤판에 붙는 판 + 아래 받침대 + 두 팔, 한 몸)
PL_T = 5.0                       # 판 두께(캠 뒤)
BOSS_R, BOSS_T = 6.0, 1.0        # O8 둘레 돋을 고리(캠 뒷면이 여기에만 닿음)
STEM_W = 16.0
HUB_PAD_R = 9.0
SLAB_Y0, SLAB_Y1 = 22.0, 27.0    # 아래 받침대(캠이 휩쓰는 원 밖, 웜 아래)
ARM_Y1 = YW + 2.0                # 팔 윗면(홈 가운데보다 2 mm 위) 52
ARM_Z0, ARM_Z1 = ZW - 10.3, ZW + 10.3
FIXB_X, FIXB_Y1, FIXB_Z1 = 6.5, 36.5, 16.5   # O2 꼬치를 덮는 돋을(막힌 구멍)
SK_FIX = 20
FIX_DEPTH = SK_FIX - K.BOARD_T + 0.5          # 14.5

# 앞뒤 쌓기(O8 꼬치)
CAM_Z0 = PL_T + BOSS_T           # 캠 뒷면 6
CAM_T = 5.0                      # 캠 판 두께
CAM_Z1 = CAM_Z0 + CAM_T          # 11
CAM_HUB_R = 6.5                  # 캠 앞 허브(웜 휠 관 뒤끝이 여기에 얹힘)
COL_R0, COL_R1 = 9.5, 14.0       # 반쯤 잘린 속 빈 축(반달 고리) 반지름
COL_SPAN = 180.0                 # 반달 고리가 남은 각(나머지 180° 는 잘림)
COL_Z1 = CAM_Z1 + 4.5            # 15.5 = 캠 허브·반달 고리 앞면
TUBE_R = 8.5                     # 웜 휠 허브 관 바깥 반지름
FIN_R0, FIN_R1, FIN_W = 8.0, 14.0, 4.0        # 핀(지느러미): 관에 붙어 뒤로 뻗은 판
FIN_Z0 = CAM_Z1 + 0.5            # 11.5(캠 판과 0.5)
G_Z0 = COL_Z1                    # 웜 휠 관 뒤끝 15.5
G_ZF = ZW + GW / 2               # 웜 휠 앞면 40
RING_T = 2.0
GAP_RING = 0.2
RING_Z0 = G_ZF + GAP_RING
SK_H = 50                        # O8 꼬치: 뒤판 6 + 앞 44

# 웜 휠 몸
G_RIM_IN = RG_ROOT - 4.0         # 테 안쪽 반지름 23.5
G_SPOKES, G_SPOKE_W = 6, 5.0

# 레버(모델 길이 143.5, 고리 반지름 5.75)
LEN = 2.87 * 50                  # 받침점 → 둥근 끝 가운데 143.5
RR = 0.115 * 50                  # 둥근 끝(고리) 반지름 5.75
LEV_W = 8.0                      # 막대 폭
LEV_HUB_R = 7.0
LEV_Z0, LEV_Z1 = CAM_Z1 + 1.0, CAM_Z1 + 6.0   # 막대는 캠 판 앞 12~17(캠의 큰 모서리가 막대 뒤로 지나감)
LEV_HUB_Z0 = CAM_Z0             # 받침점 허브 6~17(뒤 고리 4 + 2 위)
ROLL_Z0 = CAM_Z0 - 0.5          # 둥근 끝(롤러 돌기) 5.5~12: 캠 판(6~11) 높이에서 캠 가장자리를 탐
SK_PV = 30

# 잎스프링(출력한 휨 팔) — 뿌리 블록은 A15·C15 꼬치로 뒤판에 붙음
BLK_X0, BLK_X1, BLK_Y0, BLK_Y1, BLK_Z1 = -106.0, -74.0, 153.0, 167.0, 19.0
LF_Z0, LF_Z1 = 5.0, BLK_Z1       # 잎 폭(앞뒤) 14: 레버 막대(12~17)를 덮음
LF_T = 1.0                       # 잎 두께(휘는 방향)
LF_ROOT = (BLK_X0 + 3.0, 150.0)  # 잎 뿌리: 블록 왼쪽 아래 발(폭 3). 잎은 블록 밑을 2.5 mm 띄워 지나가요 — 잎을 길게 해서 뿌리 응력을 낮춤
LF_A = 90.0                      # 잎 끝이 누르는 레버 자리(받침점에서)
NUB_R = 2.5                      # 잎 끝 둥근 혹 반지름
LF_PRE = 20.0                    # 레버가 가장 낮을 때도 잎이 휘어 있는 양(누르는 힘이 0.2 N 넘게 남게)
SK_LEAF = 20
E_PLA = 3500.0                   # PLA 탄성 계수 N/mm²
SIG_OK = 20.0                    # 휨 팔 허용 응력(PLA 출력물 50 의 0.4): 늘 휘어 있는 잎이라 굳지 않게 낮게 잡음
MU = 0.3                         # PLA 끼리 미끄럼 마찰 계수(보통 값)
MU_CHECK = (0.3, 0.4, 0.5)       # 도약 검사는 더 뻑뻑한 0.4·0.5 에서도 함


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


def x_prism(shape_yz, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def cyl_x(y, z, x0, x1, r, r1=None, seg=64):
    m = mf.Manifold.cylinder(x1 - x0, r, r if r1 is None else r1, seg)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def teardrop(cx, cy, r, deg=0.0):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림) — 옆으로 뚫는 구멍을 서포트 없이 뽑게"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g, deg, origin=(0, 0)), cx, cy)


def cs(poly):
    return K.CM.cross_section(poly)


def W(m):
    """L 좌표(웜 휠 가운데 원점, 웜이 위) → 조립 자리(위아래 거울, 웜이 아래)"""
    return m.mirror((0, 1, 0)).translate((XH, YH, 0.0))


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


# ═════════════════ 웜(L 좌표, 031 과 같은 방법) ═════════════════
def thread_r(u, grow=0.0, tip=RW_TIP):
    hr = S_W / 2 + grow / math.cos(A_R)
    hl = S_W / 2 + grow / math.cos(A_L)
    u = (u + P_AX / 2) % P_AX - P_AX / 2

    def one(v):
        return min(RW + (hr - v) / math.tan(A_R), RW + (hl + v) / math.tan(A_L))
    r = max(one(u), one(u - P_AX), one(u + P_AX))
    return min(tip, max(RW_ROOT, r))


def worm_section(grow=0.0, tip=RW_TIP, x0=XL, n=240):
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = thread_r(x0 - P_AX / 2 + P_AX * psi / (2 * math.pi), grow, tip)
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


def thread_body(grow=0.0, tip=RW_TIP, x0=XL, x1=X_JR0 + 0.01, n=240, deg_per_div=6.0):
    h = x1 - x0
    twist = -360.0 * h / P_AX
    ndiv = int(math.ceil(abs(twist) / deg_per_div))
    m = mf.Manifold.extrude(cs(worm_section(grow, tip, x0, n)), h, ndiv, twist)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


def right_cone(grow=0.0):
    x0 = XL - 1.0
    return cyl_x(0, 0, x0, XC + grow, XC + grow - x0, 0.0, 128)


@lru_cache(None)
def worm_teeth():
    return thread_body() ^ right_cone()


def crank_local():
    hub = cyl_x(0, 0, CR_X0, CR_X1, CR_HUB_R)
    arm = K.prism(LineString([(0, 0), (KNOB_R, 0)]).buffer(CR_ARM_W / 2, 48), 0, CR_ARM_T)
    pad = K.prism(circ(PAD_R, 64, KNOB_R, 0), 0, CR_X1 - CR_X0)
    hole = K.prism(K.fit_hole(KNOB_R, 0), -1.0, CR_X1 - CR_X0 - KNOB_FLOOR)
    return hub + tf(arm + pad - hole, [[0, 0, -1, CR_X1], [1, 0, 0, 0], [0, -1, 0, 0]])


@lru_cache(None)
def worm_local():
    """웜 + 굴대 둘 + 손잡이(한 몸, L 좌표의 웜 로컬)"""
    m = worm_teeth()
    m = m + cyl_x(0, 0, X_JR0 - 0.5, CR_X0 + 0.5, J_R)
    m = m + cyl_x(0, 0, X_LJ, XL + 0.5, J_R)
    return m + crank_local()


def worm_print():
    """뽑는 자세: 손잡이 바깥 면이 바닥, 웜이 위로 섬(아래를 보는 옆면이 45°). 조립에 쓰는 거울 웜(오른나사)을 그대로 세움"""
    return tf(worm_local().mirror((0, 1, 0)), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, CR_X1]])


def worm_L(theta=0.0, dy=0.0):
    """L 좌표 웜. theta = 웜 축 둘레로 돈 각(도, L 에서 +y 가 +z 로 가는 쪽)"""
    return worm_local().rotate((theta, 0, 0)).translate((0.0, CD + dy, ZW))


def worm_teeth_L(theta=0.0, dy=0.0):
    return worm_teeth().rotate((theta, 0, 0)).translate((0.0, CD + dy, ZW))


def knob_L(theta=0.0, dy=0.0):
    m = cyl_x(KNOB_R, 0, KNOB_X0, KNOB_X0 + KNOB_LEN, K.SKEWER_D / 2, seg=32)
    return m.rotate((theta, 0, 0)).translate((0.0, CD + dy, ZW))


# ═════════════════ 웜 휠(L 좌표, 웜으로 판 포락 이) ═════════════════
def phi_of(theta):
    """웜 각(도) → L 좌표 웜 휠 각(도). 조립 자리(거울)에서는 부호가 바뀌어 앞에서 보아 반시계 +theta/24"""
    return -theta / NG


PITCH_DEG = 360.0 / NG
HOB_DTH = 6.0
HOB_TH = 900.0                   # 웜을 ±900° 돌려 봄(웜 휠 ±37.5°: 이 사이 하나가 물림 자리를 다 지나감)
REACH_X = 17.0                   # 웜 휠 이끝 원에 칼이 닿을 수 있는 가로 범위(±16.0)보다 조금 넓게
HOB_Z = sorted({round(s_ * v, 3) for s_ in (-1, 1) for v in [0.25 + 0.5 * k for k in range(6)] + [2.95 + 0.135 * k for k in range(11)]} | {0.0})
HOB_T = [(k / 36) ** 1.7 for k in range(37)]
SPACE_A = 90.0
WEDGE = PITCH_DEG * 2 / 3        # 칼을 대는 쐐기 반각 10°(이 사이 하나 + 양쪽 이)


@lru_cache(None)
def _long_cutter():
    return thread_body(CLR, RW_TIP + TIP_CLR, -42.0, 42.0, n=360, deg_per_div=4.0)


def _wedge(a_mid, half, r=60.0):
    a0, a1 = math.radians(a_mid - half), math.radians(a_mid + half)
    return Polygon([(0, 0)] + [(r * math.cos(a0 + (a1 - a0) * k / 16), r * math.sin(a0 + (a1 - a0) * k / 16)) for k in range(17)])


@lru_cache(None)
def hob_slice(h):
    win = box(-REACH_X, -RW_TIP - 1, REACH_X, -4.0)
    sec = K.D.man_slice(_long_cutter(), h).intersection(box(-42, -RW_TIP - 1, 42, -4.0)).simplify(0.002)
    wedge = _wedge(SPACE_A, WEDGE)
    n = int(round(2 * HOB_TH / HOB_DTH))
    out = []
    for i in range(n + 1):
        th = -HOB_TH + HOB_DTH * i
        w = affinity.translate(affinity.rotate(wedge, phi_of(th), origin=(0, 0)), 0, -CD).intersection(win)
        if w.is_empty:
            continue
        x0, _, x1, _ = w.bounds
        dx = P_AX * th / 360.0
        g = affinity.translate(sec.intersection(box(x0 - dx, -RW_TIP - 1, x1 - dx, -4.0)), dx, 0).intersection(w)
        if g.is_empty:
            continue
        out.append(affinity.rotate(affinity.translate(g, 0, CD), -phi_of(th), origin=(0, 0)))
    return unary_union(out)


def _arc_at(cut, r, amid, half=PITCH_DEG * 0.625, n=1500, merge=0.0):
    pts = [(r * math.cos(math.radians(amid - half + 2 * half * k / n)), r * math.sin(math.radians(amid - half + 2 * half * k / n))) for k in range(n + 1)]
    seg = LineString(pts).intersection(cut)
    arcs = []
    for gl in getattr(seg, "geoms", [seg]):
        if gl.is_empty or gl.geom_type != "LineString":
            continue
        a = [math.degrees(math.atan2(y, x)) for x, y in (gl.coords[0], gl.coords[-1])]
        arcs.append((min(a), max(a)))
    if not arcs:
        return None
    arcs.sort()
    best = min(range(len(arcs)), key=lambda i: 0 if arcs[i][0] <= amid <= arcs[i][1] else min(abs(arcs[i][0] - amid), abs(arcs[i][1] - amid)))
    a0, a1 = arcs[best]
    for j in range(best + 1, len(arcs)):
        if arcs[j][0] - a1 < merge:
            a1 = arcs[j][1]
    for j in range(best - 1, -1, -1):
        if a0 - arcs[j][1] < merge:
            a0 = arcs[j][0]
    return a0, a1


@lru_cache(None)
def space_profile(h):
    cut = hob_slice(h)
    near = cut.intersection(_wedge(SPACE_A, PITCH_DEG * 7 / 12))
    rmin = min(math.hypot(x, y) for p in K.D.polys(near) for x, y in p.exterior.coords)
    r0 = rmin + 0.03
    out = []
    for t in HOB_T:
        r = r0 + (RG_TIP + 0.05 - r0) * t
        a = _arc_at(cut, r, SPACE_A, merge=1.0 if r < rmin + 1.5 else 0.0)
        out.append((r, a[0], a[1]))
    return rmin, out


@lru_cache(None)
def space_solid():
    V, rings = [], []
    ro = RG_TIP + 1.5
    for h in HOB_Z:
        _, prof = space_profile(h)
        a0t, a1t = prof[-1][1], prof[-1][2]
        ring = ([(r, a0) for r, a0, _ in prof] + [(ro, a0t - 2.0), (ro, a1t + 2.0)]
                + [(r, a1) for r, _, a1 in reversed(prof)])
        idx = []
        for r, a in ring:
            idx.append(len(V))
            V.append((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), h))
        rings.append(idx)
    M = len(rings[0])
    F = []
    for j in range(len(rings) - 1):
        A, B = rings[j], rings[j + 1]
        for i in range(M):
            i2 = (i + 1) % M
            F += [(A[i], A[i2], B[i2]), (A[i], B[i2], B[i])]
    rmid = (RG_ROOT + RG_TIP) / 2
    for idx, z, top in ((rings[0], HOB_Z[0] - 0.7, False), (rings[-1], HOB_Z[-1] + 0.7, True)):
        c = len(V)
        V.append((0.0, rmid, z))
        for i in range(M):
            i2 = (i + 1) % M
            F.append((idx[i], idx[i2], c) if top else (idx[i2], idx[i], c))
    V = np.array(V, dtype=np.float32)
    F = np.array(F, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=F[:, ::-1].copy()))
    return m


@lru_cache(None)
def gear_cut():
    return mf.Manifold.batch_boolean([space_solid().rotate((0, 0, PITCH_DEG * k)) for k in range(NG)], mf.OpType.Add)


def ring2d():
    return circ(RG_TIP, 256).difference(circ(G_RIM_IN, 128))


@lru_cache(None)
def gear_teeth():
    """이 테(L 좌표 웜 휠 로컬, 가운데 면 z = 0)"""
    return K.prism(ring2d(), -GW / 2, GW / 2) - gear_cut()


def gear_teeth_L(phi=0.0, dy=0.0, dz=0.0):
    return gear_teeth().rotate((0, 0, phi)).translate((0.0, dy, ZW + dz))


def gear_web2d():
    spokes = unary_union([LineString([(0, 0), ((G_RIM_IN + 1) * math.cos(2 * math.pi * (k + 0.5) / G_SPOKES),
                                               (G_RIM_IN + 1) * math.sin(2 * math.pi * (k + 0.5) / G_SPOKES))]).buffer(G_SPOKE_W / 2, 16)
                          for k in range(G_SPOKES)])
    return unary_union([spokes, circ(TUBE_R + 2.0, 64)]).intersection(circ(G_RIM_IN + 0.5, 128)).difference(K.turn_hole())


@lru_cache(None)
def wheel_local():
    """웜 휠(조립 방향, 허브 가운데 원점, z 는 뒤판 앞면에서): 이 테 + 바퀴살 6 + 뒤로 긴 허브 관 + 핀(지느러미). 핀은 휠 로컬 각 0°(+x)"""
    teeth = (K.prism(unary_union([ring2d(), gear_web2d()]), -GW / 2, GW / 2) - gear_cut()).mirror((0, 1, 0)).translate((0, 0, ZW))
    tube = K.prism(circ(TUBE_R, 96).difference(K.turn_hole()), G_Z0, ZW - GW / 2 + 0.01)
    fin = K.prism(box(FIN_R0, -FIN_W / 2, FIN_R1, FIN_W / 2).union(circ(TUBE_R, 96)).difference(K.turn_hole()).intersection(
        box(FIN_R0 - 0.5, -FIN_W / 2, FIN_R1, FIN_W / 2)), FIN_Z0, ZW - GW / 2 + 0.01)
    return teeth + tube + fin


def wheel_print():
    """뽑는 자세: 앞면이 바닥, 허브 관과 핀이 위로 섬"""
    return tf(wheel_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, G_ZF]])


def wheel_asm(phi=0.0, dy=0.0, dz=0.0):
    """phi = 앞에서 보아 반시계로 돈 각(도)"""
    return wheel_local().rotate((0, 0, phi)).translate((XH, YH + dy, dz))


# ═════════════════ 달팽이 캠 ═════════════════
_CTRL = [(0.328, 0.894), (0.205, 0.902), (0.016, 0.869), (-0.221, 0.754), (-0.385, 0.549), (-0.484, 0.098), (-0.41, -0.098),
         (-0.287, -0.246), (-0.082, -0.361), (0.082, -0.377), (0.246, -0.344), (0.35, -0.27)]
R_FLAT = 0.385 * 50              # 절벽(곧은 변) x = 19.25 = 절벽 아래 둥근 변 반지름


def _catmull(p0, p1, p2, p3, t):
    t2, t3 = t * t, t * t * t
    return tuple(0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2
                        + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3) for i in (0, 1))


@lru_cache(None)
def cam_outline():
    """캠 윤곽(허브 원점, 반시계). 모델의 나선(모서리 C 에서 반시계로 반지름이 줄어듦)을 그대로 쓰고,
    나선이 반지름 R_FLAT 아래로 내려가는 곳(약 215°)부터 360° 까지는 반지름 R_FLAT 의 둥근 변, 이어서 곧은 절벽 x = R_FLAT 로 C 에 돌아감"""
    n = len(_CTRL)
    sp = []
    for i in range(n - 1):
        p0, p1, p2, p3 = _CTRL[max(0, i - 1)], _CTRL[i], _CTRL[i + 1], _CTRL[min(n - 1, i + 2)]
        for s in range(16):
            x, y = _catmull(p0, p1, p2, p3, s / 16)
            sp.append((50 * x, 50 * y))
    pts = []
    for k, (x, y) in enumerate(sp):
        r = math.hypot(x, y)
        if k > 0 and r <= R_FLAT:
            xa, ya = sp[k - 1]
            ra = math.hypot(xa, ya)
            t = (ra - R_FLAT) / (ra - r)
            x, y = xa + (x - xa) * t, ya + (y - ya) * t
            pts.append((x, y))
            break
        pts.append((x, y))
    a0 = math.degrees(math.atan2(pts[-1][1], pts[-1][0])) % 360
    na = int((360 - a0) / 1.0)
    for k in range(1, na + 1):
        a = math.radians(a0 + (360 - a0) * k / na)
        pts.append((R_FLAT * math.cos(a), R_FLAT * math.sin(a)))
    pts.append((R_FLAT, 40.0))
    pts.append((0.372 * 50, 0.865 * 50))
    return Polygon(pts).buffer(0)


def cam_windows():
    """캠 판의 가벼움 창(가장자리 벽 4, 허브 둘레 17, 바퀴살 4)"""
    inner = cam_outline().buffer(-4.0, 32).difference(circ(COL_R1 + 3.0, 96))
    spokes = unary_union([LineString([(0, 0), (60 * math.cos(math.radians(a)), 60 * math.sin(math.radians(a)))]).buffer(2.0, 8)
                          for a in (40, 110, 175)])
    return inner.difference(spokes).buffer(-0.5, 16).buffer(0.5, 16)


def collar2d():
    """반쯤 잘린 속 빈 축: 캠 로컬 90°~270° 만 남은 반달 고리"""
    a = [math.radians(90 + COL_SPAN * k / 90) for k in range(91)]
    outer = [(COL_R1 * math.cos(t), COL_R1 * math.sin(t)) for t in a]
    inner = [(COL_R0 * math.cos(t), COL_R0 * math.sin(t)) for t in reversed(a)]
    return Polygon(outer + inner)


def cam_plate2d():
    return cam_outline().difference(cam_windows()).difference(K.turn_hole())


@lru_cache(None)
def cam_local():
    """캠 판 + 앞 허브 + 반달 고리(한 몸, 허브 원점, z 는 뒤판 앞면에서)"""
    plate = K.prism(cam_plate2d(), CAM_Z0, CAM_Z1)
    front = K.prism(unary_union([circ(CAM_HUB_R, 96), collar2d()]).difference(K.turn_hole()), CAM_Z1 - 0.01, COL_Z1)
    return plate + front


def cam_print():
    return cam_local().translate((0, 0, -CAM_Z0))


def cam_asm(alpha=0.0):
    return cam_local().rotate((0, 0, alpha)).translate((XH, YH, 0))


# ═════════════════ 레버(γ 표) ═════════════════
@lru_cache(None)
def _cam_segs():
    c = np.array(cam_outline().exterior.coords)
    return c[:-1], c[1:]


def _near(px, py, alpha):
    """캠(α 돎)에서 점 (px, py) 까지 가장 가까운 점·거리(평면, 허브 원점 기준 좌표가 아닌 무대 좌표)"""
    a, b = _cam_segs()
    ca, sa = math.cos(math.radians(-alpha)), math.sin(math.radians(-alpha))
    x, y = px - XH, py - YH
    lx, ly = ca * x - sa * y, sa * x + ca * y
    d = b - a
    t = np.clip(((lx - a[:, 0]) * d[:, 0] + (ly - a[:, 1]) * d[:, 1]) / np.maximum((d ** 2).sum(1), 1e-12), 0, 1)
    qx, qy = a[:, 0] + t * d[:, 0], a[:, 1] + t * d[:, 1]
    dist = np.hypot(lx - qx, ly - qy)
    i = int(np.argmin(dist))
    cb, sb = math.cos(math.radians(alpha)), math.sin(math.radians(alpha))
    return float(dist[i]), (XH + cb * qx[i] - sb * qy[i], YH + sb * qx[i] + cb * qy[i])


def roller_xy(g):
    return PVX + LEN * math.cos(math.radians(g)), PVY + LEN * math.sin(math.radians(g))


def _inside(px, py, alpha):
    ca, sa = math.cos(math.radians(-alpha)), math.sin(math.radians(-alpha))
    x, y = px - XH, py - YH
    return cam_outline().contains(Point(ca * x - sa * y, sa * x + ca * y))


def _gamma_solve(alpha):
    """레버를 위에서 내려 둥근 끝이 캠에 처음 닿는 각(도) — 모델의 γ 와 같은 풀이(위에서부터 훑고 이분법)"""
    def clear(g):
        x, y = roller_xy(g)
        return _near(x, y, alpha)[0] >= RR and not _inside(x, y, alpha)
    g = 6.0
    while g > -30 and clear(g - 0.25):
        g -= 0.25
    lo, hi = g - 0.25, g
    for _ in range(22):
        mid = (lo + hi) / 2
        if clear(mid):
            hi = mid
        else:
            lo = mid
    return hi


@lru_cache(None)
def gamma_table():
    """캠 α 0.5° 간격 → 레버 γ(도)"""
    return np.array([_gamma_solve(0.5 * i) for i in range(720)])


def gamma(alpha):
    t = gamma_table()
    u = (alpha % 360.0) / 0.5
    i = int(math.floor(u)) % 720
    f = u - math.floor(u)
    return float(t[i] * (1 - f) + t[(i + 1) % 720] * f)


@lru_cache(None)
def cam_events():
    """α_top(레버가 가장 높은 캠 각), α_land(절벽을 다 내려와 둥근 변에 얹히는 각), γ 최대·둥근 변 γ"""
    t = gamma_table()
    i_top = int(np.argmax(t))
    g_flat = float(np.min(t))
    a_top = 0.5 * i_top
    k = i_top
    while t[k % 720] > g_flat + 0.05:
        k += 1
    return a_top, 0.5 * k, float(t[i_top]), g_flat


def lever2d():
    """앞에서 본 레버(받침점 원점, +x 가 둥근 끝)"""
    g = unary_union([K.stadium((0, 0), (LEN, 0), LEV_W), circ(LEV_HUB_R, 64), circ(RR, 64, LEN, 0)])
    return g.difference(K.turn_hole())


@lru_cache(None)
def lever_local():
    """막대(12~17) + 받침점 허브(6~17) + 둥근 끝 돌기(5.5~12, 캠 판 높이에서 캠을 탐) 한 몸"""
    bar = K.prism(K.stadium((0, 0), (LEN, 0), LEV_W).difference(K.turn_hole()), LEV_Z0, LEV_Z1)
    hub = K.prism(circ(LEV_HUB_R, 64).difference(K.turn_hole()), LEV_HUB_Z0, LEV_Z1)
    roll = K.prism(circ(RR, 96, LEN, 0), ROLL_Z0, LEV_Z0 + 0.01)
    return bar + hub + roll


def lever_print():
    """뽑는 자세: 막대 앞면이 바닥, 허브와 둥근 끝 돌기가 위로 섬"""
    return tf(lever_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, LEV_Z1]])


def lever_asm(g, lift=0.0):
    """g = 레버 각(도, 수평에서 반시계 +). lift = 둥근 끝을 그만큼 더 들어 올린 자세(틈 검사용, mm)"""
    return lever_local().rotate((0, 0, g + math.degrees(lift / LEN))).translate((PVX, PVY, 0))


# ═════════════════ 잎스프링(출력한 휨 팔) ═════════════════
def _lever_top(g, a):
    """레버 각 g 에서 받침점에서 a 떨어진 레버 윗면 점과 윗면 법선(위)"""
    c, s = math.cos(math.radians(g)), math.sin(math.radians(g))
    return (PVX + a * c - (LEV_W / 2) * s, PVY + a * s + (LEV_W / 2) * c), (-s, c)


@lru_cache(None)
def leaf_frame():
    """잎의 곧은 기준선(뿌리 → 가운데 자세의 혹 가운데): 길이 L, 방향 d, 수직 n(위쪽), 처음 휨 δ0"""
    _, _, gmax, gmin = cam_events()
    gm = (gmax + gmin) / 2
    p, nr = _lever_top(gm, LF_A)
    q = (p[0] + NUB_R * nr[0], p[1] + NUB_R * nr[1])
    dx, dy = q[0] - LF_ROOT[0], q[1] - LF_ROOT[1]
    L = math.hypot(dx, dy)
    d = (dx / L, dy / L)
    n = (-d[1], d[0])
    e = [leaf_e(g, L, d, n) for g in (gmax, gmin)]
    d0 = LF_PRE - min(e)
    return L, d, n, d0


def leaf_e(g, L, d, n):
    """레버 각 g 에서 혹이 레버 윗면에 닿으려면 가운데 자세보다 더 휘어야 하는 양(위로 +)"""
    q = (LF_ROOT[0] + L * d[0], LF_ROOT[1] + L * d[1])
    c, s = math.cos(math.radians(g)), math.sin(math.radians(g))
    nrm = (-s, c)
    s0 = (q[0] - PVX) * nrm[0] + (q[1] - PVY) * nrm[1] - LEV_W / 2
    return (NUB_R - s0) / (n[0] * nrm[0] + n[1] * nrm[1])


def leaf_delta(g):
    """레버 각 g 에서 잎 끝이 처음(뽑은) 모양에서 휜 양(mm)"""
    L, d, n, d0 = leaf_frame()
    return d0 + leaf_e(g, L, d, n)


def leaf_k():
    """잎 끝 강성(N/mm, 외팔보): 3EI/L³"""
    L = leaf_frame()[0]
    I = (LF_Z1 - LF_Z0) * LF_T ** 3 / 12
    return 3 * E_PLA * I / L ** 3


def leaf2d(delta):
    """잎(뿌리 블록 밖) 평면 모양: 끝이 처음 모양에서 delta 만큼 위로 휜 자세. delta = 0 이 뽑은 모양"""
    L, d, n, d0 = leaf_frame()
    pts = []
    for k in range(41):
        u = L * k / 40
        g = u * u * (3 * L - u) / (2 * L ** 3)
        v = (delta - d0) * g
        pts.append((LF_ROOT[0] + u * d[0] + v * n[0], LF_ROOT[1] + u * d[1] + v * n[1]))
    pts = [(LF_ROOT[0] - 1.5 * d[0], LF_ROOT[1] - 1.5 * d[1])] + pts
    beam = LineString(pts).buffer(LF_T / 2, 16, cap_style=2)
    return unary_union([beam, circ(NUB_R, 48, *pts[-1])])


LEAF_DEPTH = SK_LEAF - K.BOARD_T + 0.5    # 블록의 막힌 꼬치 구멍 깊이 14.5


def block2d():
    return box(BLK_X0, BLK_Y0, BLK_X1, BLK_Y1)


def leaf_part(delta):
    blk = K.prism(unary_union([block2d(), box(BLK_X0, LF_ROOT[1] - 2.5, LF_ROOT[0], BLK_Y0 + 0.01)]), 0.0, BLK_Z1)
    for h in HOLE_LEAF:
        blk = blk - K.prism(K.fit_hole(*K.hole(h)), -1.0, LEAF_DEPTH)
    lf = K.prism(leaf2d(delta).difference(box(BLK_X0, BLK_Y0, BLK_X1 - 0.3, BLK_Y1)), LF_Z0, LF_Z1)
    return blk + lf


def leaf_print():
    """뽑는 자세: 앞면이 바닥(블록과 잎의 앞면이 같은 높이). 잎은 벽처럼 서서 뽑혀 층과 나란하게 휨"""
    return tf(leaf_part(0.0), [[1, 0, 0, -BLK_X0], [0, -1, 0, BLK_Y1], [0, 0, -1, BLK_Z1]])


def leaf_asm(g):
    return leaf_part(leaf_delta(g))


# ═════════════════ 받침(판 + 아래 받침대 + 두 팔, 한 몸) ═════════════════
def seat_cone(x_face, sgn, grow=AX_GAP):
    apex = x_face + sgn * (RW_ROOT + grow)
    x0 = x_face - sgn * 0.5
    r0 = RW_ROOT + grow + 0.5
    if sgn > 0:
        return cyl_x(YW, ZW, x0, apex, r0, 0.0, 101)
    return cyl_x(YW, ZW, apex, x0, 0.0, r0, 101)


def groove():
    """팔의 홈: 둥근 바닥 + 위로 열린 곧은 홈(웜을 위에서 내려 얹음)"""
    shape = unary_union([Point(YW, ZW).buffer(BORE_R / math.cos(math.pi / 192), 48),
                         box(YW, ZW - BORE_R, ARM_Y1 + 1.0, ZW + BORE_R)])
    return x_prism(shape, XH - ARM_OUT - 1, XH + ARM_OUT + 1)


def plate2d():
    return unary_union([box(XH - STEM_W / 2, SLAB_Y0, XH + STEM_W / 2, YH), circ(HUB_PAD_R, 96, XH, YH)])


@lru_cache(None)
def bracket_asm():
    m = K.prism(plate2d(), 0.0, PL_T)
    m = m + cyl_z(XH, YH, PL_T - 0.01, PL_T + BOSS_T, BOSS_R, 64)
    m = m + bx(XH - ARM_OUT, XH + ARM_OUT, SLAB_Y0, SLAB_Y1, ARM_Z0, ARM_Z1)
    m = m + bx(XH - STEM_W / 2, XH + STEM_W / 2, SLAB_Y0, SLAB_Y1, 0.0, ARM_Z0 + 0.01)
    m = m + bx(XF - FIXB_X, XF + FIXB_X, SLAB_Y0, FIXB_Y1, 0.0, FIXB_Z1)
    for sx in (-1, 1):
        m = m + bx(XH + min(sx * ARM_IN, sx * ARM_OUT), XH + max(sx * ARM_IN, sx * ARM_OUT), SLAB_Y0, ARM_Y1, ARM_Z0, ARM_Z1)
    m = m - K.prism(teardrop(XH, YH, K.FIT_D / 2), -1.0, PL_T + BOSS_T + 1.0)
    m = m - K.prism(teardrop(XF, YF, K.FIT_D / 2), -1.0, FIX_DEPTH)
    cone = seat_cone(XH + ARM_IN, +1)
    m = m - groove() - mf.Manifold.batch_hull([cone, cone.translate((0, 12.0, 0))])   # 원뿔 자리는 위로 열어 웜을 위에서 내려 앉힘
    return m


def bracket_print():
    """뽑는 자세: 아래 받침대 밑면이 바닥, 판과 팔이 위로 섬(꼬치 구멍은 위가 뾰족한 눈물 모양)"""
    return tf(bracket_asm(), [[1, 0, 0, -XH], [0, 0, -1, 0], [0, 1, 0, -SLAB_Y0]])


# ═════════════════ 꼬치·고리·무대 ═════════════════
def skewer_z(x, y, length, z_end=None):
    z1 = (length - K.BOARD_T) if z_end is None else z_end
    return cyl_z(x, y, z1 - length, z1, K.SKEWER_D / 2, 32)


def ring_at(x, y, z0, t):
    return cyl_z(x, y, z0, z0 + t, K.RING_OD / 2) - cyl_z(x, y, z0 - 1, z0 + t + 1, K.RING_D / 2)


PV_RINGS = [(0.0, 4.0), (4.0, 2.0), (LEV_Z1 + GAP_RING, 2.0)]    # 레버 꼬치: 뒤 4 + 2, 앞 2


def worm_asm(theta=0.0, dy=0.0):
    return W(worm_L(theta, -dy))


def knob_asm(theta=0.0, dy=0.0):
    return W(knob_L(theta, -dy))


@lru_cache(None)
def statics():
    holes = [K.hole(h) for h in (HOLE_H, HOLE_FIX, HOLE_PV) + HOLE_LEAF]
    board = bx(-115, 115, 3, 173, -K.BOARD_T, 0)
    for x, y in holes:
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    S = dict(board=board, base=bx(-120, 120, 0, K.BASE_TOP, -33, 63), bracket=bracket_asm(),
             skH=skewer_z(XH, YH, SK_H), skF=skewer_z(XF, YF, SK_FIX), skP=skewer_z(PVX, PVY, SK_PV),
             ringH=ring_at(XH, YH, RING_Z0, RING_T))
    for i, h in enumerate(HOLE_LEAF):
        S[f"skL{i}"] = skewer_z(*K.hole(h), SK_LEAF)
    for i, (z0, t) in enumerate(PV_RINGS):
        S[f"ringP{i}"] = ring_at(PVX, PVY, z0, t)
    return S


KO = dict(worm="웜", knob="손잡이 꼬치", wheel="웜 휠", cam="캠", lever="레버", leaf="잎스프링", board="뒤판", base="바닥판",
          bracket="받침", skH=f"{HOLE_H} 꼬치", skF=f"{HOLE_FIX} 꼬치", skP=f"{HOLE_PV} 꼬치", ringH=f"{HOLE_H} 앞 고리",
          skL0=f"{HOLE_LEAF[0]} 꼬치", skL1=f"{HOLE_LEAF[1]} 꼬치", ringP0=f"{HOLE_PV} 뒤 고리 4", ringP1=f"{HOLE_PV} 뒤 고리 2",
          ringP2=f"{HOLE_PV} 앞 고리")


# ═════════════════ 움직임(웜 각 → 휠 → 핀 → 캠 → 레버 → 잎) ═════════════════
def _fin2d(phi):
    return affinity.rotate(box(FIN_R0, -FIN_W / 2, FIN_R1, FIN_W / 2), phi, origin=(0, 0))


def _collar2d(alpha):
    return affinity.rotate(collar2d(), alpha, origin=(0, 0))


@lru_cache(None)
def lost_motion():
    """핀(휠)과 반달 고리(캠)의 각 차이 ρ = φ − α 가 될 수 있는 범위: (밀 때 ρ, 반대 끝 ρ) — 평면 모양을 돌려서 잼"""
    def hit(rho):
        return _fin2d(rho).intersection(_collar2d(0.0)).area > 1e-6
    lo, hi = 0.0, 89.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if hit(mid):
            hi = mid
        else:
            lo = mid
    push = lo
    lo, hi = 0.0, -89.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if hit(mid):
            hi = mid
        else:
            lo = mid
    return push, lo


def cam_of_wheel(phi):
    """휠 각 φ(도, 누적) → 캠 각 α. 밀기: 핀이 고리 끝을 밈. 레버가 가장 높은 α_top 을 지나면 캠이 α_land 까지 도약하고 핀이 따라잡을 때까지 멈춤"""
    a_top, a_land, _, _ = cam_events()
    rho = lost_motion()[0]
    J = a_land - a_top
    p0 = a_top + rho
    n = math.floor((phi - p0) / 360.0)
    u = phi - p0 - 360.0 * n
    if u < J:
        return a_land + 360.0 * n
    return phi - rho


def theta_of_wheel(phi):
    return phi * NG


def movers(theta, cam_alpha=None, lift=0.05):
    """웜 θ 에서 움직이는 부품 전부. cam_alpha 를 주면 캠을 그 각으로(도약 중 자세). lift = 레버를 캠에서 띄운 양(mm, 닿는 면의 0 겹침)"""
    phi = theta / NG
    a = cam_of_wheel(phi) if cam_alpha is None else cam_alpha
    g = gamma(a)
    return dict(worm=worm_asm(theta), knob=knob_asm(theta), wheel=wheel_asm(phi), cam=cam_asm(a),
                lever=lever_asm(g, lift), leaf=leaf_asm(g + math.degrees(lift / LEN)))


# ═════════════════ 힘 계산(잎스프링 에너지 → 캠·휠·웜·손) ═════════════════
RHO_PLA = 1.24e-3                # g/mm³
FILL = 0.6                       # 출력물 속 채움을 생각한 무게 비율(벽 3겹 + 채움 20%)
G_ACC = 9.81e-3                  # N/g


@lru_cache(None)
def _lever_mass():
    m = lever_local()
    v = vol(m)
    return v * RHO_PLA * FILL, LEN * 0.5


def lever_energy(g):
    """레버 각 g(도)에서 잎스프링 + 레버 무게의 위치 에너지(N·mm)"""
    k = leaf_k()
    mass, xc = _lever_mass()
    return 0.5 * k * leaf_delta(g) ** 2 + mass * G_ACC * (PVY + xc * math.sin(math.radians(g)))


def contact(alpha):
    """캠 α 에서 둥근 끝이 캠에 닿는 점 P, 닿는 면의 법선 n(캠 → 둥근 끝 가운데), 레버 각 g"""
    g = gamma(alpha)
    cx, cy = roller_xy(g)
    _, p = _near(cx, cy, alpha)
    nx, ny = cx - p[0], cy - p[1]
    l = math.hypot(nx, ny)
    return p, (nx / l, ny / l), g


def forces(alpha, h=0.25, mu=MU):
    """캠 α 에서: 캠에 걸리는 비틂(N·mm, + 는 캠을 앞으로 돌리려는 쪽 = 도약), 닿는 힘 N(N), 압력각(도), 닿는 곳 마찰 비틂"""
    e0 = lever_energy(gamma(alpha - h))
    e1 = lever_energy(gamma(alpha + h))
    T = -(e1 - e0) / math.radians(2 * h)
    p, n, g = contact(alpha)
    gg = math.radians(g)
    dEdg = (lever_energy(g + 0.05) - lever_energy(g - 0.05)) / math.radians(0.1)
    cx, cy = roller_xy(g)
    arm = (cx - PVX) * n[1] - (cy - PVY) * n[0]
    N = dEdg / arm if abs(arm) > 1e-9 else 0.0
    rx, ry = p[0] - XH, p[1] - YH
    fr = mu * abs(N) * abs(rx * n[0] + ry * n[1])
    t = (-math.sin(gg), math.cos(gg))
    pa = math.degrees(math.acos(max(-1.0, min(1.0, abs(n[0] * t[0] + n[1] * t[1])))))
    return T, N, pa, fr


@lru_cache(None)
def _cam_mass():
    v = vol(cam_local())
    c = cam_plate2d().centroid
    return v * RHO_PLA * FILL, math.hypot(c.x, c.y)


@lru_cache(None)
def force_table(mu=MU):
    """밀기·도약 동안의 힘 정리(마찰 계수 mu)"""
    a_top, a_land, _, _ = cam_events()
    mc, rc = _cam_mass()
    t_cg = mc * G_ACC * rc                              # 캠 무게중심이 허브에서 벗어나 생기는 비틂(가장 나쁜 쪽)
    push = []
    a = a_land
    while a < a_top + 360.0 - 0.25:
        T, N, pa, fr = forces(a, mu=mu)
        bear = mu * abs(N) * K.TURN_D / 2
        push.append((a, -T + fr + bear + t_cg, N, pa))
        a += 1.0
    jump = []
    a = a_top + 0.5
    while a < a_land:
        T, N, pa, fr = forces(a, mu=mu)
        bear = mu * abs(N) * K.TURN_D / 2
        jump.append((a, T - fr - bear - t_cg, T, N))
        a += 0.5
    return push, jump, t_cg


def self_lock():
    lam = LEAD
    an = [math.atan(math.tan(a) * math.cos(lam)) for a in (A_L, A_R)]
    mu = 0.15
    rho = [math.atan(mu / math.cos(a)) for a in an]
    eta_f = [math.tan(lam) / math.tan(lam + r) for r in rho]
    eta_b = [math.tan(lam - r) / math.tan(lam) for r in rho]
    mu_need = [math.tan(lam) * math.cos(a) for a in an]
    return lam, rho, eta_f, eta_b, mu_need


def hand_force(mu=MU):
    """밀기 중 가장 큰 휠 비틂 → 웜 비틂 → 손잡이 꼬치에 줄 손힘(N).
    웜이 웜 휠을 미는 힘의 반작용(웜 축 방향 힘 = 휠 비틂 / 휠 반지름)은 웜의 평평한 왼끝이 왼팔 안쪽 면에 기대어 받고, 그 면의 마찰도 더함"""
    push, _, _ = force_table(mu)
    Tw = max(p[1] for p in push)
    rho = math.atan(mu / math.cos(A_L))
    eta = math.tan(LEAD) / math.tan(LEAD + rho)
    thrust = Tw / RG
    Tworm = Tw / NG / eta + mu * thrust * (RW_ROOT + RW_TIP) / 2
    return Tw, eta, Tworm, Tworm / KNOB_R, thrust


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="064-worm.stl", label="웜 + 손잡이(한 몸, 양 끝 굴대 지름 8 mm)", count=1, make=worm_print,
         pose="손잡이 바깥 면을 바닥에 놓고 웜을 똑바로 세워 뽑아요. 나사산의 아래를 보는 옆면이 45° 라 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요. 높이 81.5 mm 로 가늘고 기니 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜요"),
    dict(file="064-wheel.stl", label="웜 휠(이 24개) + 뒤로 긴 허브 관 + 핀(지느러미), 한 몸", count=1, make=wheel_print,
         pose="앞면을 바닥에 놓고 허브 관과 핀이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="064-cam.stl", label="달팽이 캠 + 반쯤 잘린 속 빈 축(반달 고리), 한 몸", count=1, make=cam_print,
         pose="캠 뒷면을 바닥에 놓고 반달 고리가 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="064-lever.stl", label="레버(받침점 허브 + 둥근 끝 돌기, 한 몸)", count=1, make=lever_print,
         pose="막대 앞면을 바닥에 놓고 허브와 둥근 끝 돌기가 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="064-leaf.stl", label="잎스프링(뿌리 블록 + 휨 팔, 한 몸)", count=1, make=leaf_print,
         pose="앞면을 바닥에 놓고 뽑아요. 잎(두께 1 mm)은 벽처럼 서서 뽑혀서, 층이 갈라지지 않고 층을 따라 휘어요. 서포트 필요 없음"),
    dict(file="064-bracket.stl", label="받침(뒤판에 붙는 판 + 아래 받침대 + 홈 팔 둘, 한 몸)", count=1, make=bracket_print,
         pose="아래 받침대 밑면을 바닥에 놓고 판과 두 팔이 위로 서게 뽑아요. 꼬치 구멍은 위가 뾰족한 눈물 모양이라 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_H, count=1, use=f"웜 휠·캠 축(뒤판의 {HOLE_H} 에서 받침 판, 캠, 웜 휠, 앞 멈춤 고리 순)", at=[HOLE_H]),
    dict(len=SK_FIX, count=1, use=f"받침 고정(뒤판의 {HOLE_FIX} 에서 받침의 돋을 속까지)", at=[HOLE_FIX]),
    dict(len=SK_PV, count=1, use=f"레버 받침점(뒤판의 {HOLE_PV} 에서 고리 둘, 레버, 앞 고리 순)", at=[HOLE_PV]),
    dict(len=SK_LEAF, count=2, use=f"잎스프링 블록 고정(뒤판의 {HOLE_LEAF[0]}·{HOLE_LEAF[1]} 에서 블록 속까지)", at=list(HOLE_LEAF)),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 끝 구멍에 꽂음)", at=[]),
]
RINGS = {2: 3, 4: 1}
BUY = []


def _jump_numbers():
    a_top, a_land, gmax, gmin = cam_events()
    push, back = lost_motion()
    return a_top, a_land, a_land - a_top, push - back, gmax, gmin


_A_TOP, _A_LAND, _JUMP, _FREE, _GMAX, _GMIN = _jump_numbers()
_Y_TOP = roller_xy(_GMAX)[1]
_Y_LOW = roller_xy(_GMIN)[1]

GUIDE = dict(
    principle="웜(나사처럼 생긴 기어)을 한 바퀴 돌리면 웜 휠이 이 한 개(15°)만큼 돌아요. 이가 24개라서 웜을 24바퀴 돌려야 웜 휠이 한 바퀴 돌아요. "
              "웜 휠 허브의 핀이 달팽이 캠의 「반쯤 잘린 속 빈 축(반달 고리)」 끝을 밀어 캠을 천천히 돌리고, 캠의 나선(점점 커지는 둘레)이 레버를 서서히 들어 올려요. "
              "캠에서 가장 높은 모서리를 지나면, 잎스프링(휘었다 펴지는 얇은 판)에 눌린 레버가 캠의 곧은 절벽(캠 둘레가 갑자기 뚝 떨어지는 곧은 면)을 밀어 캠을 휠보다 먼저 「툭」 돌려 버려요(도약). "
              f"레버는 뚝 떨어지고, 캠은 핀이 반달 고리 끝을 다시 따라잡을 때까지 멈춰 있어요. 반달 고리가 반만 있어서 캠이 핀보다 앞서 갈 빈자리가 생기기 때문이에요.",
    steps=[
        f"꼬치를 잘라요. {SK_H} mm 1개, {SK_PV} mm 2개(레버 받침점, 손잡이), {SK_FIX} mm 3개(받침 고정 1, 잎스프링 블록 2). 자른 끝은 사포로 다듬어요.",
        f"받침의 넓은 판을 뒤판 앞면에 대고 판의 구멍을 {HOLE_H}·{HOLE_FIX} 구멍에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 끝까지 밀어 넣어요.",
        "웜을 손잡이가 오른쪽에 오게 들고 위에서 내려, 양 끝의 굴대(웜 양 끝의 가는 막대 부분)를 두 팔의 홈에 얹어요. 오른쪽 원뿔이 오른팔의 원뿔 자리에 앉아요.",
        f"캠을 반달 고리가 앞을 보게 들고 받침 판의 둥근 돋을 앞에 대요. 웜 휠을 핀이 뒤로 가게 들고 위에서 내려 웜 위에 얹어요. 이가 웜 나사산 사이에 들어가고, 핀은 반달 고리의 잘린 쪽에 들어가야 해요. "
        f"그대로 잡고 {SK_H} mm 꼬치를 뒤에서 {HOLE_H} 로 밀어 받침 판, 캠, 웜 휠을 차례로 꿰어요. 앞에서 2 mm 멈춤 고리를 0.2 mm(종이 한 장쯤) 띄워 끼워요.",
        f"{SK_PV} mm 꼬치를 뒤에서 {HOLE_PV} 에 꽂고 4 mm 멈춤 고리와 2 mm 멈춤 고리를 뒤판까지 밀어 넣어요. 레버를 둥근 끝 돌기가 뒤(뒤판 쪽)를 보게 들고 둥근 끝을 캠보다 높이 든 채 꼬치에 끼운 뒤, "
        "둥근 끝을 캠 가장자리 위에 내려놓아요. 앞에 2 mm 고리를 끼워요.",
        f"잎스프링 끝의 둥근 혹을 레버 막대 위에 얹고, 잎을 위로 휘어 올리며 블록을 {HOLE_LEAF[0]}·{HOLE_LEAF[1]} 구멍에 맞춰요. {SK_LEAF} mm 꼬치 둘을 뒤에서 밀어 블록 속 끝까지 넣어요. 잎이 휘어서 레버를 눌러요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아요. 손잡이를 오른쪽에서 보아 시계 방향, 곧 손잡이 맨 위가 뒤판 쪽으로 넘어가는 쪽으로만 돌려요. "
        f"레버가 천천히 올라가다가 툭 떨어지고, 웜 {NG}바퀴마다 한 번 되풀이돼요. 거꾸로 돌리면 캠 절벽이 레버에 걸리니 거꾸로는 돌리지 않아요.",
    ],
    ask=[
        f"손잡이를 몇 바퀴 돌려야 레버가 한 번 떨어질까요? 웜 휠의 이가 12개라면 어떻게 될까요?",
        "반달 고리가 둥근 고리였다면(잘린 데가 없다면) 캠은 도약할 수 있을까요? 레버는 어떻게 움직일까요?",
    ],
    simplify=[
        f"웜 휠·캠 축을 3D 모델의 자리에서 가장 가까운 구멍 {HOLE_H} 로 {math.hypot(XH - MODEL_H[0], YH - MODEL_H[1]):.1f} mm, 레버 받침점을 {HOLE_PV} 로 "
        f"{math.hypot(PVX - MODEL_PL[0], PVY - MODEL_PL[1]):.1f} mm 옮겼어요. 둘이 같은 쪽으로 옮겨져 레버와 캠의 자리 관계는 거의 같아요(레버 길이 {LEN:g} mm 는 모델과 같음).",
        f"웜은 굵은 웜(가운데에서 맞물리는 곳까지 {RW:g} mm, 이 크기 모듈 {MOD:g})을 써요. 모델은 가운데에서 맞물리는 곳까지 7.2 mm, 모듈 3 이에요. "
        f"그래서 웜 휠(이 24개는 그대로)이 조금 작아지고 두 축 사이가 모델의 43.2 mm 에서 {CD:g} mm(구멍 4칸)가 됐어요. 웜은 031 번의 웜(왼나사)과 같은 크기이지만 거울에 비춘 것처럼 뒤집어 놓아서, 모델처럼 오른나사예요.",
        "모델은 캠·레버·잎스프링이 웜 휠보다 앞에 있어요. 여기서는 손잡이를 돌릴 손가락 자리를 만들려고 웜을 뒤판에서 36 mm 앞에 두었기 때문에, 캠을 웜 휠 뒤(받침 판과 웜 휠 사이)로 옮겼어요. "
        "그래야 꼬치가 너무 길게 나오지 않아요. 레버 막대는 캠보다 앞쪽에서 캠과 떨어져 지나가고, 끝의 둥근 돌기만 뒤로 뻗어 캠 가장자리를 타요.",
        "모델의 「휠 축에 박힌 핀」은 웜 휠 허브 관에 붙은 지느러미 모양 핀으로, 「반쯤 잘린 속 빈 축」은 캠 앞면의 반달 고리(180°)로 만들었어요. 둘 다 부품과 한 몸이라 꼬치에는 힘이 걸리지 않아요.",
        f"모델의 고리(롤러)는 구르지만, 여기서는 레버 끝의 둥근 돌기(반지름 {RR:g} mm)가 캠 가장자리를 미끄러지며 타요.",
        f"캠 모양: 모델의 곧은 절벽은 허브에서 가장 가까운 곳을 지나 더 내려가고 그 아래 모서리가 불룩해서, 실제로 만들면 캠이 절벽 가운데에서 한 번 멈췄다가 다시 조금 굴러요. "
        f"여기서는 절벽을 가장 가까운 곳(허브에서 {R_FLAT:g} mm)까지만 두고, 그 뒤를 같은 반지름의 둥근 변으로 나선까지 이었어요. 그래서 캠이 한 번에 {_JUMP:.0f}° 도약하고 둥근 변 위에서 멈춰요(모델에서는 110° 도약해요).",
        f"잎스프링은 출력한 얇은 휨 팔(두께 {LF_T:g} mm, 폭 {LF_Z1 - LF_Z0:g} mm)이에요. 끝의 말린 갈고리 대신 둥근 혹이 레버를 눌러요. "
        f"누르는 곳을 받침점에서 {LF_A:g} mm(모델 67.5 mm)로 옮겨, 도약한 캠의 큰 모서리에 잎이 닿지 않게 했어요. 블록은 뒤판 맨 윗줄 구멍에 맞춰 모델 자리에서 조금 왼쪽 위로 옮겼어요. "
        f"잎은 늘 휘어 있어서, 블록 왼쪽 끝 아래에서 시작해 블록 밑을 지나가게 길게(약 {leaf_frame()[0]:.0f} mm) 만들어 덜 뻣뻣하게 했어요.",
        "모델은 웜 축을 받치는 블록이 두 개예요. 여기서는 받침 하나가 웜 휠 꼬치와 웜 굴대를 함께 잡아 두 축 사이를 지켜요. 웜은 위에서 홈에 얹고, 위에 있는 웜 휠이 덮개 역할을 해서 웜이 들리지 않아요. "
        "모델에는 손잡이가 없어서 웜 오른쪽 끝에 손잡이를 한 몸으로 달았어요.",
    ],
    note="모두 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑아요. 웜은 세워서 브림(바닥에 넓게 깔리는 얇은 테두리)을 켜고, 이가 작으니 층 높이를 0.12~0.16 mm 로 얇게, 벽은 3겹 이상으로 해요. "
         "다만 잎스프링의 잎(두께 1 mm)은 얇아서 벽 2겹 이상으로 꽉 차게 뽑아야 잘 휘고 안 부러져요. 잎은 늘 휘어 있어서 오래 두면 휜 채로 굳을 수 있어요. 며칠 넘게 안 쓸 때는 뒤에서 잎스프링 꼬치 둘을 빼고 잎스프링을 떼어 두세요. "
         "캠과 레버 둥근 끝이 닿는 면은 매끈하게 다듬고 연필심 가루를 조금 묻히면 도약이 시원해요. 손잡이는 한 방향으로만 돌려요. 손잡이는 돌리기만 하고 옆으로 밀지 않아요.",
)


# ═════════════════ 검사 도우미 ═════════════════
def mesh_overlap(theta, dphi=0.0, wdy=0.0, gdy=0.0, gdz=0.0):
    """L 좌표: 웜 θ, 웜 휠은 제자리에서 dphi 만큼 더 돌렸을 때 이끼리 겹친 부피(mm³)"""
    return vol(gear_teeth_L(phi_of(theta) + dphi, gdy, gdz) ^ worm_teeth_L(theta, wdy))


def free_side(theta, sgn, lim=2.0, it=8, **kw):
    if mesh_overlap(theta, sgn * lim, **kw) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        if mesh_overlap(theta, sgn * mid, **kw) < 1e-4:
            lo = mid
        else:
            hi = mid
    return lo


def overhang_layers(m, dz=0.3, allow=1.0):
    top = m.bounding_box()[5]
    prev = K.D.man_slice(m, dz / 2)
    worst, at = 0.0, 0.0
    z = dz / 2 + dz
    while z < top - 0.05:
        cur = K.D.man_slice(m, z)
        a = cur.difference(prev.buffer(dz * allow + 0.03, 16)).area
        if a > worst:
            worst, at = a, z
        prev = cur
        z += dz
    return worst, at


def _count_arcs(geom, r, n=7200):
    ring = LineString([(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n)) for k in range(n + 1)])
    seg = ring.intersection(geom)
    return len([g for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length > 0.05])


def _tip_widths():
    gw = []
    a0 = SPACE_A - 3 * PITCH_DEG
    for h in (-GW / 2 + 0.2, -2.0, 0.0, 2.0, GW / 2 - 0.2):
        sec = K.D.man_slice(gear_teeth(), h)
        r = RG_TIP - 0.05
        ring = LineString([(r * math.cos(math.radians(a0 + 6 * PITCH_DEG * k / 3000)), r * math.sin(math.radians(a0 + 6 * PITCH_DEG * k / 3000))) for k in range(3001)])
        seg = ring.intersection(sec)
        gw += [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and 0.1 < g.length < 5]
    w = worm_teeth()
    m = tf(w, [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]])
    sec = K.D.man_slice(m, 0.0)
    seg = LineString([(-15, RW_TIP - 0.05), (15, RW_TIP - 0.05)]).intersection(sec)
    ww = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty]
    seg = LineString([(-15, RW_ROOT + 0.05), (15, RW_ROOT + 0.05)]).difference(sec)
    land = [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and g.length < 5]
    return min(gw), max(gw), min(ww), min(land)


def _hub_hole_center():
    """받침 판을 z = 2.5 에서 잘라 O8 구멍(눈물 모양)의 둥근 부분 가운데를 잼"""
    sec = K.D.man_slice(bracket_asm(), PL_T / 2)
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(XH, YH)))
    x0, y0, x1, _ = h.bounds
    return (x0 + x1) / 2, y0 + (x1 - x0) / 2, x1 - x0


def _groove_center(sx):
    """팔을 x = 가운데에서 잘라(yz 면) 홈 바닥 둥근 곳의 가운데·지름을 잼"""
    xc = XH + sx * (ARM_IN + ARM_OUT) / 2
    cut = tf(bracket_asm(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -xc]])     # (y, z, x − xc)
    sec = K.D.man_slice(cut, 0.0)
    gap = box(YW - 6, ZW - 6, ARM_Y1 - 0.01, ZW + 6).difference(sec)
    g = max(K.D.polys(gap), key=lambda p: p.area)
    y0, z0, _, z1 = g.bounds
    return y0 + (z1 - z0) / 2, (z0 + z1) / 2, z1 - z0


def _thrust_face():
    """웜 왼끝이 기대는 왼팔 안쪽 면: 팔을 안쪽 면 바로 안에서 잘라(yz 면) 웜 뿌리 원(반지름 RW_ROOT)과 겹치는 넓이(mm²)"""
    x = XH - ARM_IN - 0.05
    sec = K.D.man_slice(tf(bracket_asm(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x]]), 0.0)
    return sec.intersection(circ(RW_ROOT, 96, YW, ZW)).area


def cycle_samples():
    """웜 한 주기(휠 한 바퀴)를 도는 자세 목록: (θ, 캠 α) — 밀기·멈춤은 웜 각으로, 도약은 캠 각 0.5° 마다(휠은 그 자리)"""
    a_top, a_land, _, _ = cam_events()
    rho = lost_motion()[0]
    out = []
    p0 = a_top + rho
    for k in range(48):
        phi = p0 + 7.5 * k + 1.0
        out.append((phi * NG, None))
    a = a_top
    while a <= a_land + 0.01:
        out.append((p0 * NG, a))
        a += 0.5
    return out


# ═════════════════ 검사 ═════════════════
# ═════════════════ 손잡이를 옆으로 밀 때 굴대 층 사이 응력 ═════════════════
PUSH_N = 10.0                    # 학생이 손잡이를 옆(굴대에 수직)으로 미는 힘(N) — 돌리기만 하라고 하지만 실수로 밀 수 있어요
SHAFT_SIGMA_MAX = 12.0           # 층 사이 견딤(약 20 N/mm²)의 6할 아래만 허용
HUB_X0 = CR_X0


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(굽히는 방향을 15° 씩 돌려 가며). 단위 mm³"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        I = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, I / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def shaft_stress():
    """손잡이 꼬치 끝(손이 닿는 가장 먼 곳)을 옆으로 PUSH_N 밀 때, 받침 팔 바깥 면에서 손잡이 몸까지 드러난 굴대를
    0.1 mm 마다 실제 입체에서 잘라 굽힘 응력(층이 굴대를 가로지르므로 층 사이 응력)을 재서 가장 큰 곳. 단위 N/mm²"""
    tip = KNOB_X0 + KNOB_LEN
    W = worm_local()
    best = None
    x = ARM_OUT
    while x <= HUB_X0 - 0.05 + 1e-9:
        s = K.D.man_slice(tf(W, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x]]), 0.0)
        z = _modulus(s)
        sig = PUSH_N * (tip - x) / z
        if best is None or sig > best["sigma"]:
            best = dict(sigma=sig, x=x, d=s.bounds[2] - s.bounds[0], arm=tip - x, M=PUSH_N * (tip - x), Z=z)
        x += 0.1
    return best


def check():
    rows = []
    S = statics()
    a_top, a_land, J, free, gmax, gmin = _jump_numbers()
    rho_push, rho_back = lost_motion()
    # 1 축 자리
    hx, hy, hd = _hub_hole_center()
    gy, gz, gd = _groove_center(1)
    gyl, gzl, _ = _groove_center(-1)
    holes = (HOLE_H, HOLE_FIX, HOLE_PV) + HOLE_LEAF
    ok_holes = all(K.name_of(*K.hole(h)) == h for h in holes)
    cd_m = hy - gy
    rows.append(K.row("축 자리: 웜 휠·캠은 뒤판 구멍, 웜은 같은 받침의 두 팔 홈(잘라서 잼)",
                      ok_holes and abs(hx - XH) < 0.05 and abs(cd_m - CD) < 0.06 and abs(gz - ZW) < 0.05 and abs(gy - gyl) < 1e-6 and abs(gz - gzl) < 1e-6 and abs(gd - 2 * BORE_R) < 0.06,
                      f"웜 휠·캠 {HOLE_H}, 받침 고정 {HOLE_FIX}, 레버 받침점 {HOLE_PV}, 잎스프링 {HOLE_LEAF[0]}·{HOLE_LEAF[1]}. 받침 판의 {HOLE_H} 구멍 가운데와 두 팔 홈 바닥 둥근 곳의 가운데 사이 "
                      f"{cd_m:.2f} mm(설계 {CD:g} = 웜 휠 {RG:g} + 웜 {RW:g}), 홈 폭 {gd:.2f} mm(굴대 지름 {2 * J_R:g} + 틈), 웜 축은 뒤판에서 {gz:.2f} mm 앞"))
    # 2 잇수·속도 비·레버가 떨어지는 횟수
    n_teeth = _count_arcs(K.D.man_slice(gear_teeth(), 0.0), RG_TIP - 0.1)
    top = K.D.man_slice(tf(_long_cutter(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    crossings = len([g for g in getattr(LineString([(-5 * P_AX, RW), (5 * P_AX, RW)]).intersection(top), "geoms", []) if g.length > 0.1])
    starts = round(crossings / 10)
    drops, prev, last = [], None, None
    for k in range(int(3 * NG * 360 / 15) + 1):
        th = 15.0 * k
        g = gamma(cam_of_wheel(th / NG))
        if prev is not None and prev - g > 5.0:
            drops.append(th)
        prev = g
    per = [(drops[i + 1] - drops[i]) / 360 for i in range(len(drops) - 1)]
    rows.append(K.row("웜 몇 바퀴에 레버가 한 번 떨어지나(잇수)", n_teeth == NG and starts == 1 and len(drops) == 3 and all(abs(p - NG) < 1e-6 for p in per),
                      f"웜 휠 이 {n_teeth}개(잘라서 셈), 웜 나사산 {starts}줄이라 웜 1바퀴에 웜 휠 이 1개(15°). 웜을 {3 * NG}바퀴 돌리는 동안 15° 마다 레버 각을 보면 레버가 "
                      f"{len(drops)}번 떨어지고, 떨어지는 사이가 웜 {', '.join(f'{p:g}' for p in per)}바퀴예요 = 웜 {NG}바퀴(휠 한 바퀴)에 한 번"))
    # 3 웜 맞물림
    ths = [45.0 * k for k in range(9)]
    sides = [(free_side(t, +1), free_side(t, -1)) for t in ths]
    engaged = all(a is not None and b is not None for a, b in sides)
    mids = [phi_of(t) + (a - b) / 2 for t, (a, b) in zip(ths, sides)] if engaged else [0.0]
    turn = mids[-1] - mids[0] if engaged else 0.0
    worst, gaps = 0.0, []
    for k in range(24):
        th = 15.0 * k + 3.0
        a, b = gear_teeth_L(phi_of(th)), worm_teeth_L(th)
        worst = max(worst, vol(a ^ b))
        gaps.append(a.min_gap(b, 2.0))
    plays = [a + b for a, b in sides] if engaged else [9]
    rows.append(K.row("웜 맞물림: 웜 한 바퀴 내내 겹침 0, 늘 물림(이 사이 틈 한쪽 0.2~0.3 mm), 1바퀴 = 이 1개",
                      worst < 1e-4 and 0.2 <= min(gaps) and max(gaps) <= 0.3 and engaged and max(plays) < 2.0 and abs(abs(turn) - PITCH_DEG) < 0.05,
                      f"24곳에서 잰 겹친 부피 최대 {worst:.5f} mm³, 이 옆면 사이 가장 가까운 틈 {min(gaps):.3f}~{max(gaps):.3f} mm(설계 {CLR:g}). 웜을 잡고 웜 휠을 돌려 보면 "
                      f"{min(plays):.2f}~{max(plays):.2f}° 만 놀아요(9곳 모두 양쪽 이가 닿음). 웜 한 바퀴에 웜 휠이 노는 범위 가운데가 {abs(turn):.3f}° 돌아요(이 하나 {PITCH_DEG:g}°)"))
    # 4 스스로 잠김
    lam, rho, eta_f, eta_b, mu_need = self_lock()
    rows.append(K.row("스스로 잠김: 캠·레버가 웜 휠을 밀어도 웜이 거꾸로 돌지 않음", lam < min(rho) and max(eta_b) < 0,
                      f"리드각(나사산이 옆으로 기운 각) {math.degrees(lam):.2f}°. 잠기려면 마찰 계수가 {max(mu_need):.3f} 보다 크면 돼요(PLA 끼리 0.2~0.35, 가장 미끄러운 0.15 로 쳐도 "
                      f"버티는 각 {math.degrees(min(rho)):.1f}° > 리드각). 웜 휠 쪽에서 웜을 돌리는 효율 {max(eta_b) * 100:.0f}%(0 이하라 못 돌림). 그래서 손을 놓아도 레버가 캠을 거꾸로 돌리지 못해요"))
    # 5 이 모양
    gmin_w, gmax_w, wtip, land = _tip_widths()
    rows.append(K.row("이끝 두께 0.8 mm 이상, 이뿌리 틈", gmin_w >= 0.8 and wtip >= 0.8 and land > 0.3 and CD - RW_ROOT - RG_TIP >= 0.5,
                      f"웜 휠 이끝 두께 {gmin_w:.2f}~{gmax_w:.2f} mm(앞뒤 5곳 단면), 웜 이끝 두께 {wtip:.2f} mm, 웜 이뿌리 바닥 폭 {land:.2f} mm. 웜 이끝과 웜 휠 이뿌리 사이 {TIP_CLR:g} mm, "
                      f"웜 휠 이끝과 웜 뿌리 사이 {CD - RW_ROOT - RG_TIP:.1f} mm"))
    reach = math.sqrt(RG_TIP ** 2 - (CD - RW_TIP - TIP_CLR) ** 2)
    left_d = math.hypot(XL, CD - RW_TIP)
    right_d = math.hypot(XC - RW_TIP, CD - RW_TIP)
    rows.append(K.row("웜 두 끝(평평한 왼끝, 오른쪽 45° 원뿔)은 웜 휠 이끝 원 밖", left_d > RG_TIP + 0.5 and right_d > RG_TIP + 0.5 and reach < REACH_X,
                      f"웜 휠 이가 웜에 닿을 수 있는 가로 범위 ±{reach:.1f} mm(이를 팔 때 본 범위 ±{REACH_X:g}). 웜 왼끝은 웜 휠 가운데에서 {left_d:.1f} mm, 원뿔 시작은 {right_d:.1f} mm(이끝 원 {RG_TIP:g})"))
    # 6 캠이 드는 높이·떨어지는 높이
    yt, yl = roller_xy(gmax)[1], roller_xy(gmin)[1]
    xa = PVX + LF_A * math.cos(math.radians(gmax)), PVX + LF_A * math.cos(math.radians(gmin))
    g_tab = gamma_table()
    low = [0.5 * i for i in range(720) if g_tab[i] <= gmin + 0.05]
    rise_deg = (a_top - max(low)) % 360.0
    rows.append(K.row("캠이 레버를 드는 높이 = 떨어지는 높이(둥근 끝 가운데에서 잼)", yt - yl > 20 and gmax <= 1.0 and abs(gmin - (-11.7)) < 1.5,
                      f"레버 각 {gmin:.2f}° ~ {gmax:+.2f}°(모델 −11.7° ~ +0.34°). 둥근 끝 가운데 높이 {yl:.1f} → {yt:.1f} mm: 캠이 {yt - yl:.1f} mm 들어 올리고(나선 {rise_deg:.0f}° 동안), "
                      f"꼭대기(캠 각 {a_top:g}°)를 지나면 캠이 {J:.1f}° 도약하는 사이에 {yt - yl:.1f} mm 뚝 떨어져요. 잎스프링이 누르는 곳은 {LF_A:g} mm 자리라 그곳은 "
                      f"{LF_A * (math.sin(math.radians(gmax)) - math.sin(math.radians(gmin))):.1f} mm 오르내려요"))
    # 7 반달 고리의 빈자리(도약할 자리)
    over = free - J
    rows.append(K.row("반쯤 잘린 속 빈 축: 핀이 고리 끝을 밀고, 캠이 도약해도 반대쪽 끝에 안 닿음(평면 모양을 돌려서 잼)",
                      free > J + 30.0 and FIN_Z0 < COL_Z1 - 3.0,
                      f"핀(폭 {FIN_W:g} mm)이 반달 고리({COL_SPAN:g}°) 사이 빈자리에서 움직일 수 있는 각 {free:.1f}°. 밀 때 핀은 고리 끝에 닿고(휠 각 − 캠 각 = {rho_push:.1f}°), "
                      f"캠이 {J:.1f}° 도약해도 반대쪽 끝까지 {over:.1f}° 남아요(멈추는 자리가 조금 더 밀려도 됨). 핀과 고리가 앞뒤로 겹치는 길이 {COL_Z1 - FIN_Z0:g} mm"))
    # 8 한 주기 전체 겹침 0
    worst, where = 0.0, ""
    names_s = list(S)
    samples = cycle_samples()
    bbs = {nm: S[nm].bounding_box() for nm in names_s}

    def meet(p, q):
        return all(p[i] < q[i + 3] and q[i] < p[i + 3] for i in range(3))
    for th, ca in samples:
        mv = movers(th, ca)
        if ca is not None:                       # 도약 중: 휠·웜은 그 자리, 캠·레버·잎만 움직임
            mv = {k: mv[k] for k in ("cam", "lever", "leaf", "wheel")}
        names = list(mv)
        bm = {k: v.bounding_box() for k, v in mv.items()}
        for i, a in enumerate(names):
            for b in names[i + 1:]:
                if not meet(bm[a], bm[b]):
                    continue
                v = vol(mv[a] ^ mv[b])
                if v > worst:
                    worst, where = v, f"{KO[a]}와 {KO[b]}, 웜 {th / 360:.1f}바퀴, 캠 {cam_of_wheel(th / NG) if ca is None else ca:.1f}°"
            for nm in names_s:
                if not meet(bm[a], bbs[nm]):
                    continue
                v = vol(mv[a] ^ S[nm])
                if v > worst:
                    worst, where = v, f"{KO[a]}와 {KO[nm]}, 웜 {th / 360:.1f}바퀴"
    gap_c = min(lever_asm(gamma(a), 0.0).min_gap(cam_asm(a), 2.0) for a in (a_top, (a_top + a_land) / 2, 200.0))
    bar_gap = min(K.prism(K.stadium((0, 0), (LEN - RR - 1, 0), LEV_W), LEV_Z0, LEV_Z1).rotate((0, 0, gamma(a))).translate((PVX, PVY, 0)).min_gap(cam_asm(a), 5.0)
                  for a in np.arange(0, 360, 10.0))
    rows.append(K.row(f"한 주기 전체 입체 겹침 0 (밀기·멈춤 48자세 + 도약 {int(J / 0.5) + 1}자세, 절벽을 지나는 순간 포함)", worst < 1e-3 and gap_c < 0.1,
                      f"웜·손잡이 꼬치·웜 휠·캠·레버·잎스프링을 서로, 그리고 받침·꼬치·고리·뒤판·바닥판과 재어 가장 큰 겹침 {worst:.4f} mm³ {where}".rstrip()
                      + f". 레버는 캠에서 0.05 mm 띄워 놓고 쟀고, 띄우지 않으면 둥근 끝과 캠 사이 {gap_c:.3f} mm(닿아 있음). 레버 막대는 캠 앞을 지나 캠과 {bar_gap:.1f} mm 이상 떨어져요"))
    # 9 도약: 레버가 절벽에 끼지 않고 캠을 앞으로 밀어 냄(마찰을 뺀 일 = 캠의 운동 에너지)
    res = {}
    for mu in MU_CHECK:
        push, jump, t_cg = force_table(mu)
        first = next((j_[0] for j_ in jump if j_[1] > 0), None)
        W, wmax, rest = 0.0, 0.0, None
        for a_, net, T_, N_ in jump:
            if first is None or a_ < first:
                continue
            W += net * math.radians(0.5)
            wmax = max(wmax, W)
            if W < 0 and rest is None:
                rest = a_
        res[mu] = (first, wmax, W, rest)
    tmax = max(j_[2] for j_ in force_table()[1])
    first0 = res[MU][0]
    a_stop = (first0 if first0 is not None else a_top) + free          # 캠이 더 미끄러지면 반달 고리 반대쪽 끝이 핀에 닿아 멈추는 캠 각
    g_stop = max(gamma(x) for x in np.arange(a_land, a_stop + 0.01, 1.0))
    rev = (free - J) / PITCH_DEG                                     # 도약 바로 뒤(가장 나쁜 때) 거꾸로 돌려도 되는 손잡이 바퀴 수
    ok_j = all(f_ is not None and f_ - a_top <= 8.0 and r_ is None and we > 0.5 * wm for f_, wm, we, r_ in res.values()) and g_stop <= gmin + 0.05 and rev >= 5.0
    rows.append(K.row(f"도약: 꼭대기를 지나면 레버가 절벽을 밀어 캠이 스스로 앞으로 돎, 절벽에 끼지 않음(마찰 계수 {'·'.join(f'{m:g}' for m in MU_CHECK)} 모두, 마찰을 빼고 남는 일로 잼)", ok_j,
                      f"잎스프링·레버 무게가 캠을 앞으로 돌리는 비틂(돌리는 힘 × 팔 길이)은 가장 클 때 {tmax:.1f} N·mm. 둥근 끝 미끄럼 마찰, 캠 구멍 마찰, 캠 무게 쏠림({force_table()[2]:.2f} N·mm)을 빼고 "
                      "마찰 계수마다: " + "; ".join(f"{m:g} 이면 핀이 꼭대기에서 {f_ - a_top:.1f}° 더 밀어 준 뒤 캠이 스스로 돌기 시작해 남는 일이 가장 클 때 {wm:.2f}, 절벽 끝에서 {we:.2f} N·mm"
                                                  for m, (f_, wm, we, r_) in res.items() if f_ is not None)
                      + f". 절벽 끝(캠 각 {a_land:g}°)까지 한 번도 0 아래로 내려가지 않아요 = 도중에 멈추거나 끼지 않아요. 캠이 기세로 둥근 변 위를 더 미끄러져도 "
                      f"반달 고리 반대쪽 끝이 핀에 닿아 캠 각 {a_stop:.0f}° 에서 멈추고, 그때까지 레버는 낮은 자리 그대로예요(가장 높아도 {g_stop:.2f}°). "
                      f"손잡이를 거꾸로 돌리면 핀이 반달 고리 반대쪽 끝까지 가는 동안(도약 바로 뒤에도 손잡이 {rev:.1f}바퀴)은 아무 일 없지만, 더 돌리면 캠 절벽이 레버 끝을 막아 걸려요. 한 방향으로만 돌려요"))
    # 10 힘: 레버를 누르는 힘, 웜을 돌리는 손힘, 압력각
    Tw, eta, Tworm, Fh, thrust = hand_force()
    Fh5 = hand_force(max(MU_CHECK))[3]
    k = leaf_k()
    d_hi, d_lo = leaf_delta(gmax), leaf_delta(gmin)
    Nmax = max(p[2] for p in push)
    pa = max(p[3] for p in push)
    rows.append(K.row("힘: 레버를 누르는 힘, 캠을 미는 압력각, 웜을 돌리는 손힘", 0.2 <= k * d_lo and Fh5 < 5.0 and pa < 40.0,
                      f"잎스프링이 레버를 누르는 힘 {k * d_lo:.2f} N(레버가 가장 낮을 때) ~ {k * d_hi:.2f} N(가장 높을 때), 레버 무게 {_lever_mass()[0]:.1f} g 도 거들어요. "
                      f"둥근 끝이 캠을 누르는 힘 가장 클 때 {Nmax:.2f} N, 캠 나선과 둥근 끝 사이 압력각(미는 방향과 레버가 움직이는 방향 사이) 가장 클 때 {pa:.0f}°. "
                      f"캠을 밀어 돌리는 데 드는 비틂 가장 클 때 {Tw:.1f} N·mm(마찰 포함), 웜 효율 {eta * 100:.0f}% 에 웜 왼끝이 왼팔에 기대는 마찰까지 더해 웜 비틂 {Tworm:.2f} N·mm, "
                      f"손잡이 꼬치({KNOB_R:g} mm)에 {Fh:.3f} N({Fh / G_ACC:.0f} g 무게만큼, 마찰 계수 {max(MU_CHECK):g} 이면 {Fh5:.3f} N). 아주 가볍게 돌아요"))
    # 11 휨 팔 응력
    L = leaf_frame()[0]
    sig = 3 * E_PLA * LF_T * d_hi / (2 * L ** 2)
    rows.append(K.row("잎스프링(휨 팔): 두께 1.0~1.2 mm, 층과 나란하게 휨, 응력", 1.0 <= LF_T <= 1.2 and sig <= SIG_OK and d_lo >= 5.0,
                      f"잎 두께 {LF_T:g} mm, 폭 {LF_Z1 - LF_Z0:g} mm, 길이 {L:.1f} mm 외팔보. 끝을 1 N 으로 밀면 {1 / k:.1f} mm 휘어요. 레버가 가장 낮을 때도 {d_lo:.1f} mm, 가장 높을 때 {d_hi:.1f} mm 휘어 있고 "
                      f"뿌리 응력은 가장 클 때 {sig:.1f} N/mm²(PLA 출력물이 견디는 50 의 {sig / 50 * 100:.0f}%, 늘어남 {sig / E_PLA * 100:.2f}%). 앞면을 바닥에 놓고 뽑아 잎이 벽처럼 서서 "
                      "출력 층과 나란한 면 안에서 휘어요(층이 벌어지는 쪽으로 힘이 안 걸림)"))
    # 12 STL 물샐틈없음
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(구멍 없는 닫힌 입체)", all(wt.values()), ", ".join(f"{f[4:-4]} {'예' if v else '아니요'}" for f, v in wt.items())))
    # 13 웜이 들리지 않음·조립 순서
    lift = vol(worm_asm(0.0, 1.0) ^ wheel_asm(0.0))
    drop = 0.0
    fixed = dict(bracket=S["bracket"], skF=S["skF"])
    for dy in (0.3, 1.0, 3.0, 6.0, 10.0, 20.0):
        for nm, mb in fixed.items():
            drop = max(drop, vol(worm_asm(0.0, dy) ^ mb))
        for nm, mb in (("bracket", S["bracket"]), ("worm", worm_asm(0.0)), ("cam", cam_asm(0.0))):
            drop = max(drop, vol(wheel_asm(0.0, dy=dy) ^ mb))
    slide = max(vol(wheel_asm(0.0, dz=dz) ^ worm_asm(0.0)) for dz in (2.0, 4.0))
    face = _thrust_face()
    thrust = hand_force()[4]
    rows.append(K.row("조립 순서: 웜을 위에서 홈에 얹고, 웜 휠을 위에서 내려 얹은 뒤 꼬치를 꿰기. 웜은 위의 웜 휠에 막혀 들리지 않고, 옆으로 밀리는 힘은 팔이 받음",
                      drop < 1e-3 and lift > 1.0 and slide > 0.1 and face > 40.0,
                      f"웜을 20 mm 위에서, 웜 휠을 20 mm 위에서 제자리까지 내리며 6곳에서 잰 겹침 최대 {drop:.4f} mm³(걸리는 곳 없음). 웜을 1 mm 들어 올리면 웜 휠 이와 {lift:.1f} mm³ 겹쳐서 "
                      f"더 들리지 않아요(덮개가 필요 없음). 웜 휠을 앞에서 꼬치에 밀어 끼우면 이가 웜에 걸려서({slide:.1f} mm³) 꼬치를 마지막에 꿰어요. "
                      f"웜이 웜 휠을 밀면 웜은 반대로 왼쪽으로 밀려요(가장 클 때 {thrust:.2f} N). 이 힘은 웜의 평평한 왼끝이 왼팔 안쪽 면에 기대어 받고(맞닿는 넓이 {face:.0f} mm², 잘라서 잼), "
                      "거꾸로 밀리면 오른쪽 원뿔이 오른팔의 원뿔 자리에 앉아 받아요"))
    # 14 손잡이
    tip_z = ZW + KNOB_R + K.SKEWER_D / 2
    back_z = ZW - KNOB_R - K.SKEWER_D / 2
    low_y = YW - KNOB_R - K.SKEWER_D / 2 - K.BASE_TOP
    front_all = max(m.bounding_box()[5] for nm, m in list(S.items()) + list(movers(0.0).items()) if nm not in ("knob", "worm", "base"))
    rows.append(K.row("손잡이(축에서 18 mm 이상, 맨 앞·맨 옆, 꼬치 끝 60 mm 이내, 손가락 자리 12 mm 이상, 어느 각도에서도 안 닿음)",
                      KNOB_R >= 18.0 and tip_z <= 60.0 and back_z >= 12.0 and low_y >= 12.0 and CR_X0 - ARM_OUT >= 0.5 and worst < 1e-3 and tip_z > front_all,
                      f"손잡이 꼬치 구멍이 웜 축에서 {KNOB_R:g} mm. 손잡이는 오른팔 바깥({CR_X0 - ARM_OUT:g} mm 띄움)에서 돌고 꼬치는 오른쪽으로 {KNOB_LEN - (CR_X1 - KNOB_X0):g} mm 나와요. "
                      f"가장 앞으로 왔을 때 꼬치가 뒤판 앞면에서 {tip_z:.1f} mm(다른 부품의 가장 앞 {front_all:.1f} mm 보다 앞), 가장 뒤로 갔을 때 꼬치와 뒤판 사이 {back_z:.1f} mm, "
                      f"가장 아래일 때 바닥판과 {low_y:.1f} mm(손가락 자리). 한 주기 겹침 검사에 손잡이·꼬치 포함"))
    # 15 꼬치
    h_front = SK_H - K.BOARD_T
    rows.append(K.row("꼬치 길이(5 mm 단위)·외팔 60 mm 이내", all(s["len"] % 5 == 0 for s in SKEWERS) and h_front <= 60 and h_front - (RING_Z0 + RING_T) >= 1.0
                      and SK_PV - K.BOARD_T - (LEV_Z1 + GAP_RING + 2) >= 1.0 and SK_FIX - K.BOARD_T < FIXB_Z1 - 2 and SK_LEAF - K.BOARD_T < BLK_Z1 - 2,
                      f"{HOLE_H} {SK_H} mm: 뒤판 앞으로 {h_front:g} mm(고리 앞으로 {h_front - RING_Z0 - RING_T:.1f} 나옴, 40 mm 보다 조금 길지만 뒤판·받침 판 두 곳에 끼어 있어요). "
                      f"{HOLE_PV} {SK_PV} mm: 앞으로 {SK_PV - K.BOARD_T:g} mm. {HOLE_FIX} {SK_FIX} mm: 받침 돋을 속 {SK_FIX - K.BOARD_T:g} mm 까지. "
                      f"{HOLE_LEAF[0]}·{HOLE_LEAF[1]} {SK_LEAF} mm: 블록 속 {SK_LEAF - K.BOARD_T:g} mm 까지. 손잡이 {KNOB_LEN} mm"))
    # 16 앞뒤 쌓기
    stack_ok = (abs(gz - ZW) < 0.05 and LEV_Z0 > CAM_Z1 and ROLL_Z0 <= CAM_Z0 and LEV_Z0 >= CAM_Z1 and LF_Z0 <= LEV_Z0 and LF_Z1 >= LEV_Z1
                and abs(G_Z0 - COL_Z1) < 1e-9 and FIN_Z0 > CAM_Z1)
    rows.append(K.row("앞뒤 쌓기: 캠 판 = 레버 둥근 끝 높이, 핀 = 반달 고리 높이, 웜 휠 가운데 = 웜 축", stack_ok,
                      f"{HOLE_H} 꼬치(뒤판 앞면에서): 받침 판 0~{PL_T:g}, 돋을 ~{CAM_Z0:g}, 캠 판 {CAM_Z0:g}~{CAM_Z1:g}, 캠 허브·반달 고리 ~{COL_Z1:g}, 웜 휠 관 {G_Z0:g}~, 이 {G_ZF - GW:g}~{G_ZF:g}(가운데 {ZW:g} = 홈에서 잰 웜 축 {gz:.2f}), "
                      f"멈춤 고리 {RING_Z0:g}~{RING_Z0 + RING_T:g}. 핀 {FIN_Z0:g}~ 가 반달 고리({CAM_Z1:g}~{COL_Z1:g})와 겹쳐 밀어요. 레버: 둥근 끝 돌기 {ROLL_Z0:g}~{LEV_Z0:g}(캠 판을 덮음), "
                      f"막대 {LEV_Z0:g}~{LEV_Z1:g}(캠 앞을 지남). 잎 {LF_Z0:g}~{LF_Z1:g}(레버 막대를 덮음)"))
    # 17 살 두께
    walls = {}
    for h in (-GW / 2 + 0.5, 0.0, GW / 2 - 0.5):
        mw = K.min_wall(K.D.man_slice(wheel_local(), ZW + h))
        if mw is not None:
            walls[f"웜휠_바퀴살_{h:g}"] = mw
    walls["캠_창"] = K.min_wall(cam_plate2d())
    walls.update(웜휠_테=RG_ROOT - G_RIM_IN, 웜휠_관=TUBE_R - K.TURN_D / 2, 웜휠_핀=FIN_W, 캠_허브=CAM_HUB_R - K.TURN_D / 2, 캠_반달고리=COL_R1 - COL_R0,
                 레버_허브=LEV_HUB_R - K.TURN_D / 2, 레버_막대=LEV_W, 잎블록_구멍옆=min(K.hole(HOLE_LEAF[0])[0] - BLK_X0, BLK_X1 - K.hole(HOLE_LEAF[1])[0]) - K.FIT_D / 2,
                 잎블록_구멍아래=160.0 - BLK_Y0 - K.FIT_D / 2, 잎블록_천장=BLK_Z1 - LEAF_DEPTH,
                 받침_O8=HUB_PAD_R - K.FIT_D / 2, 받침_고정구멍옆=FIXB_X - K.FIT_D / 2, 받침_고정구멍위=FIXB_Y1 - YF - K.FIT_D / 2 * math.sqrt(2), 받침_고정구멍천장=FIXB_Z1 - FIX_DEPTH,
                 받침_홈옆=(ARM_Z1 - ARM_Z0) / 2 - BORE_R, 받침_원뿔뒤=ARM_OUT - ARM_IN - RW_ROOT - AX_GAP, 받침_판=PL_T,
                 손잡이_끝=PAD_R - K.FIT_D / 2, 손잡이_팔=CR_ARM_W / 2 - K.FIT_D / 2, 손잡이_구멍바닥=KNOB_FLOOR, 웜_이뿌리=RW_ROOT)
    wmin = min(walls.values())
    wname = min(walls, key=walls.get)
    rows.append(K.row("살 두께 2 mm 이상(잎스프링의 잎은 일부러 1 mm), 큰 부품은 창을 뚫음", wmin >= K.MIN_WALL - 1e-9,
                      f"가장 얇은 곳 {wmin:.2f} mm({wname.replace('_', ' ')}). 웜 휠은 바퀴살 6개, 캠은 창 3개(바퀴살·가장자리 벽 {walls['캠_창']:.1f} mm)"))
    # 18 서포트 없이 뽑음·한 덩어리
    rep, ok_ov = [], True
    pname = {"worm": "웜(손잡이 꼬치 구멍 천장)", "wheel": "웜 휠", "cam": "캠", "lever": "레버", "leaf": "잎스프링", "bracket": "받침(돋을 고리)"}
    for p in PARTS:
        m = p["make"]()
        area, at = overhang_layers(m)
        pieces = len(m.decompose())
        bb = m.bounding_box()
        rep.append(f"{pname[p['file'][4:-4]]} {area:.0f} mm²")
        ok_ov &= area < 30.0 and pieces == 1 and abs(bb[2]) < 1e-6 and max(bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]) <= K.BED - 6
    rows.append(K.row("서포트 없이 뽑음(층마다 잘라 45° 보다 더 밖으로 나간 곳은 작은 구멍 천장뿐), 부품마다 한 덩어리, 바닥 z = 0, 출력판 안", ok_ov,
                      "뽑는 자세에서 그런 곳이 가장 큰 층의 넓이: " + ", ".join(rep)))
    # 19 구멍
    rows.append(K.row("구멍 크기·굴대 틈", K.TURN_D - K.SKEWER_D >= 0.4 - 1e-9 and K.FIT_D - K.SKEWER_D >= 0.05 and abs(BORE_R - J_R - 0.2) < 1e-9,
                      f"웜 휠·캠·레버 꼬치 구멍 지름 {K.TURN_D:g} mm(도는 구멍), 받침·잎스프링 블록·손잡이 꼬치 구멍 {K.FIT_D:g} mm(꼭 끼움), 웜 굴대 지름 {2 * J_R:g} mm 와 홈 폭 {2 * BORE_R:g} mm(한쪽 0.2 mm). 꼬치 지름 {K.SKEWER_D:g} mm"))
    # 20 무대 안
    xs = (min(BLK_X0, PVX - LEV_HUB_R), XH + KNOB_X0 + KNOB_LEN)
    ytop = BLK_Y1
    rows.append(K.row("무대 안(뒤판 가로 안, 바닥판 위, 뒤판 위 끝 아래)", xs[0] > K.BOARD_X[0] and xs[1] < K.BOARD_X[1] and SLAB_Y0 > K.BASE_TOP and ytop < K.BOARD_Y[1],
                      f"왼쪽 끝 {xs[0]:g} mm(잎스프링 블록) ~ 오른쪽 끝 {xs[1]:g} mm(손잡이 꼬치 끝), 받침 밑면 {SLAB_Y0:g} mm(바닥판 윗면 {K.BASE_TOP:g}), 블록 윗면 {ytop:g} mm(뒤판 위 끝 {K.BOARD_Y[1]:g})"))
    # 손잡이를 옆으로 밀 때 굴대 층 사이 응력(실제 단면에서 잼)
    sh = shaft_stress()
    rows.append(K.row("손잡이를 옆으로 {n} N 밀 때 굴대 층 사이 응력이 {m} N/mm² 미만".replace("{n}", f"{PUSH_N:g}").replace("{m}", f"{SHAFT_SIGMA_MAX:g}"),
                      sh["sigma"] < SHAFT_SIGMA_MAX,
                      f"웜은 세워서 뽑아 층이 굴대를 가로질러요. 받침 팔 바깥 면에서 손잡이 몸까지 드러난 굴대를 입체에서 잘라 재면 가장 가는 곳은 팔 바깥 면에서 {sh['x'] - ARM_OUT:.1f} mm 떨어진 곳, 지름 {sh['d']:.2f} mm "
                      f"(굽힘 단면 계수 {sh['Z']:.1f} mm³). 손이 닿는 꼬치 끝까지 {sh['arm']:.1f} mm 라서 {PUSH_N:g} N 으로 옆으로 밀면 굽힘 {sh['M']:.0f} N·mm, 응력 {sh['sigma']:.1f} N/mm² "
                      f"(기준 {SHAFT_SIGMA_MAX:g} 미만, 층 사이 견딤 약 20)"))
    return rows


# ═════════════════ 그림 ═════════════════
def _front(m):
    return K.D.man_plan(m)


def _side(m):
    """왼쪽에서 본 모습(가로 = 앞뒤 z, 세로 = 높이 y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def _pose_top():
    """그림 자세: 캠이 꼭대기 15° 앞(레버가 거의 다 올라감)"""
    a = _A_TOP - 15.0
    phi = a + lost_motion()[0]
    return phi * NG, a


@lru_cache(None)
def _views():
    S = statics()
    th, a = _pose_top()
    mv = movers(th, a, 0.0)
    items = [(k, v) for k, v in list(S.items()) + list(mv.items()) if k not in ("board", "base")]
    fr = {k: _front(v) for k, v in items}
    sd = {k: _side(v) for k, v in items}
    fr["lever_low"] = _front(lever_asm(_GMIN))
    fr["leaf_low"] = _front(leaf_asm(_GMIN))
    return fr, sd


SKC = ("#d9b47a", "#6b4f2a")
RINGC = ("#dbe3ec", "#64748b")


def _draw_front(f, fr, low=True):
    f.printed(fr["bracket"], 0.85)
    f.printed(fr["cam"], 0.95)
    f.printed(fr["wheel"], 0.9)
    f.path(fr["ringH"], *RINGC, 1.0)
    f.printed(fr["worm"], 0.95, "hp2")
    f.path(fr["knob"], *SKC, 0.9)
    if low:
        f.path(fr["lever_low"], "none", "#b45309", 1.0, 1.0, "4 3")
        f.path(fr["leaf_low"], "none", "#b45309", 0.8, 1.0, "4 3")
    f.printed(fr["lever"], 0.95)
    f.printed(fr["leaf"], 0.95)
    f.path(fr["ringP2"], *RINGC, 1.0)


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1000, 720)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품, 갈색 = 꼬치, 회청 = 멈춤 고리, 주황 점선 = 레버가 떨어진 자리. 왼쪽은 앞에서, 오른쪽은 왼쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    sc = 2.6
    f.at(330, 560, sc)
    f.text(f.xy(0, 0)[0], 78, "앞에서 본 모습", "t", px=True)
    f.board(cols=("A", "U"), rows=(1, 15))
    _draw_front(f, fr)
    for h in (HOLE_H, HOLE_FIX, HOLE_PV) + HOLE_LEAF:
        x, y = K.hole(h)
        dy = {HOLE_H: -9.0, HOLE_FIX: -9.0, HOLE_PV: -11.0}.get(h, -9.5)
        f.skewer_end(x, y, h, dy=dy)
    f.arc_arrow(XH, YH, RG_TIP + 5, 300, 350)
    _, a = _pose_top()
    cx, cy = roller_xy(gamma(a))
    lx, ly = roller_xy(_GMIN)
    f.line(cx + 12, cy, lx + 12, ly + 2, "arr", False, True)
    f.text(cx + 14, (cy + ly) / 2, "툭!", "t", "start")
    f.label(XH + 14, YH + 40, 70, 150, "달팽이 캠(웜 휠 뒤)", "start", "s")
    f.label(XH - 22, YH - 15, -70, 60, "웜 휠(이 24개)", "end", "s")
    f.label(XH - 12, YW, -40, 25, "웜(손잡이와 한 몸)", "end", "s")
    f.label(XH - ARM_OUT + 3, SLAB_Y0 + 2, -80, 40, "받침", "end", "s")
    f.label(-40, 141, -40, 120, "레버", "middle", "s")
    f.label(-50, 148.3, -30, 168, "잎스프링", "start", "s")
    kc = fr["knob"].centroid
    f.label(kc.x, kc.y, 95, 30, "손잡이 꼬치", "middle", "s")
    # 왼쪽 옆
    f.at(745, 560, sc)
    f.text(f.xy(25, 0)[0], 78, "왼쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 3, 0, 173), "#e8d3b0", "#9a7b4f", 1.2)
    f.printed(sd["bracket"], 0.85)
    for k in ("skH", "skF", "skP", "skL0"):
        f.path(sd[k], *SKC, 0.9)
    f.printed(sd["cam"], 0.95)
    f.printed(sd["wheel"], 0.9)
    f.printed(sd["worm"], 0.85, "hp2")
    f.printed(sd["lever"], 0.95)
    f.printed(sd["leaf"], 0.95)
    for k in ("ringH", "ringP0", "ringP1", "ringP2"):
        f.path(sd[k], *RINGC, 1.0)
    f.path(sd["knob"], *SKC, 0.9)
    f.dimension(0, 18, ZW, 18, f"{ZW:g}", off=(0, -6))
    f.label(CAM_Z1 - 1, YH + 30, 30, 112, "캠(웜 휠 뒤)", "start", "s")
    f.label(LEV_Z1, 136, 34, 152, "레버 막대(캠 앞)", "start", "s")
    f.label(ZW, YH, 52, 96, "웜 휠", "start", "s")
    f.label(ZW + 6, YW, 60, 62, "웜", "start", "s")
    lines = [f"꼬치: {SK_H} mm 는 {HOLE_H}(웜 휠·캠), {SK_FIX} mm 는 {HOLE_FIX}(받침), {SK_PV} mm 는 {HOLE_PV}(레버), {SK_LEAF} mm 2개는 {HOLE_LEAF[0]}·{HOLE_LEAF[1]}(잎스프링), {KNOB_LEN} mm 는 손잡이.",
             f"손잡이를 오른쪽에서 보아 시계 방향으로 돌리면 웜 휠이 앞에서 보아 반시계로 천천히 돌고, 레버가 서서히 올라가다가 툭 떨어져요(웜 {NG}바퀴에 한 번).",
             f"캠은 웜 휠 뒤에 있어요. 웜 휠 허브의 핀이 캠 앞의 반달 고리를 밀고, 캠은 꼭대기를 지나면 {_JUMP:.0f}° 앞서 도약했다가 핀이 따라올 때까지 기다려요."]
    for i, ln in enumerate(lines):
        f.text(20, 640 + 22 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1000, 850)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)
    # 웜 휠
    f.at(140, 200, 2.3)
    title(140, 66, "웜 휠 앞에서 (1개)")
    f.printed(_front(wheel_local()))
    f.path(circ(RG, 192), "none", "#2563eb", 0.8, 1.0, dash="3 2")
    f.dimension(-RG_TIP, -RG_TIP - 5, RG_TIP, -RG_TIP - 5, f"이끝 Ø{2 * RG_TIP:g}", off=(0, 15))
    f.text(0, RG_TIP + 4, f"이 {NG}개, 모듈 {MOD:g}", "s")
    f.label(FIN_R1 - 2, 0, 36, -22, "핀(허브 관 뒤로)", "start", "s")
    # 캠
    f.at(400, 200, 2.3)
    title(400, 66, "달팽이 캠 앞에서 (1개)")
    f.printed(_front(cam_local()))
    f.path(circ(COL_R1, 64).difference(circ(COL_R0, 64)), "none", "#2563eb", 0.8, 1.0, dash="2 2")
    f.text(0, 52, f"가장 큰 반지름 {max(math.hypot(*p) for p in cam_outline().exterior.coords):.1f}", "s")
    f.label(R_FLAT, 20, 34, 36, "곧은 절벽", "start", "s")
    f.label(R_FLAT * 0.7, -R_FLAT * 0.7, 30, -26, f"둥근 변 R{R_FLAT:g}", "start", "s")
    f.label(-COL_R1 + 1, -4, -14, -30, "반달 고리", "middle", "s")
    # 웜
    f.at(640, 165, 2.4)
    title(700, 66, "웜 + 손잡이 옆에서 (1개, 한 몸)")
    f.printed(_front(worm_local().mirror((0, 1, 0))))
    f.dimension(XL, RW_TIP + 5, X_JR0, RW_TIP + 5, f"나사 {X_JR0 - XL:.1f}", off=(0, -6))
    f.dimension(-RW_TIP - 16, -RW_TIP, -RW_TIP - 16, RW_TIP, f"Ø{2 * RW_TIP:g}", off=(-14, 4))
    f.label(CR_X1, -KNOB_R, CR_X1 + 8, -KNOB_R - 6, f"손잡이 꼬치 구멍 Ø{K.FIT_D:g}", "start", "s")
    f.text(0, -RW_TIP - 7, "오른나사 1줄, 굴대 Ø8", "s")
    # 레버
    f.at(80, 390, 2.6)
    title(300, 290, "레버 앞에서 (1개)")
    f.printed(lever2d().union(circ(RR, 64, LEN, 0)))
    f.dimension(0, -12, LEN, -12, f"{LEN:g}", off=(0, 14))
    f.text(LEN, RR + 4, f"둥근 끝 돌기 R{RR:g}(뒤로 {LEV_Z0 - ROLL_Z0:g})", "s", "end")
    f.text(0, LEV_HUB_R + 4, f"구멍 Ø{K.TURN_D:g}", "s", "start")
    # 잎스프링
    f.at(560 - 2.2 * BLK_X0, 420 + 2.2 * 120, 2.2)
    title(700, 290, "잎스프링 앞에서 (1개, 뽑은 모양)")
    f.printed(_front(leaf_part(0.0)))
    f.path(leaf2d(leaf_delta(_GMAX)), "none", "#b45309", 0.8, 1.0, "4 3")
    f.label(-92, 149.6, -40, 170, f"잎 두께 {LF_T:g}, 폭 {LF_Z1 - LF_Z0:g}", "start", "s")
    f.text((BLK_X0 + BLK_X1) / 2, BLK_Y1 + 3, "블록(꼬치 구멍 2)", "s")
    f.text(-55, 108, "점선 = 레버를 가장 높이 들었을 때", "s")
    # 받침
    f.at(160, 720, 2.2)
    title(160, 510, "받침 앞에서 (1개)")
    fb = affinity.translate(_front(bracket_asm()), -XH, -SLAB_Y0)
    f.printed(fb)
    f.dimension(-ARM_OUT, -5, ARM_OUT, -5, f"{2 * ARM_OUT:g}", off=(0, 14))
    f.dimension(ARM_OUT + 5, 0, ARM_OUT + 5, YH + HUB_PAD_R - SLAB_Y0, f"{YH + HUB_PAD_R - SLAB_Y0:g}", off=(20, 4))
    f.label(2, YH - SLAB_Y0, 14, YH - SLAB_Y0 + 6, f"{HOLE_H} Ø{K.FIT_D:g}", "start", "s")
    f.label(2, YF - SLAB_Y0, 14, 40, f"{HOLE_FIX}(막힘)", "start", "s")
    f.text(-30, ARM_Y1 - SLAB_Y0 + 6, "홈(위가 열림)", "s")
    # 받침 옆
    f.at(400, 720, 2.2)
    title(470, 510, "받침 왼쪽 옆")
    f.printed(affinity.translate(_side(bracket_asm()), 0, -SLAB_Y0))
    f.dimension(0, -5, ARM_Z1, -5, f"{ARM_Z1:g}", off=(0, 14))
    f.label(ZW, YW - SLAB_Y0, ZW + 14, YW - SLAB_Y0 + 20, f"홈 폭 {2 * BORE_R:g}", "start", "s")
    # 웜 뽑는 자세
    f.at(820, 720, 2.2)
    title(820, 510, "웜 뽑는 자세")
    f.printed(K.D.man_project(tf(worm_print(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])))
    htot = worm_print().bounding_box()[5]
    f.dimension(KNOB_R + PAD_R - 6, 0, KNOB_R + PAD_R - 6, htot, f"{htot:.1f}", off=(18, 4))
    f.text(0, -6, "손잡이 바깥 면이 바닥", "s")
    rows_ = [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_H} mm 1개({HOLE_H}), {SK_PV} mm 2개({HOLE_PV}, 손잡이), {SK_FIX} mm 3개({HOLE_FIX}, {HOLE_LEAF[0]}, {HOLE_LEAF[1]})",
             f"멈춤 고리(공용): 2 mm {RINGS[2]}개({HOLE_H} 앞, {HOLE_PV} 뒤·앞), 4 mm {RINGS[4]}개({HOLE_PV} 뒤). 더 살 것: 없음(잎스프링도 출력해요).",
             "뽑을 부품: 웜(손잡이 한 몸)·웜 휠·캠·레버·잎스프링·받침 각 1개. 모두 서포트 없이 뽑아요(웜은 세워서 브림을 켜요)."]
    for i, ln in enumerate(rows_):
        f.text(30, 780 + 18 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-115, 3, 115, K.BASE_TOP)
    br, wm, cam, wh, ring, lev, leaf, kn = fr["bracket"], fr["worm"], fr["cam"], fr["wheel"], fr["ringH"], fr["lever"], fr["leaf"], fr["knob"]
    pr = unary_union([fr["ringP0"], fr["ringP1"]])
    pr2 = fr["ringP2"]
    h_stack = [("뒤판", K.BOARD_T, "board"), ("받침 판", PL_T + BOSS_T, "old"), ("캠", COL_Z1 - CAM_Z0, "new"), ("웜 휠", G_ZF - G_Z0, "new"),
               ("", GAP_RING, "gap"), ("고리", RING_T, "ring")]
    p_stack = [("뒤판", K.BOARD_T, "board"), ("고리4", 4, "ring"), ("고리2", 2, "ring"), ("레버", LEV_Z1 - LEV_HUB_Z0, "new"), ("", GAP_RING, "gap"), ("고리2", 2, "ring")]
    steps = [
        dict(cap=f"받침을 {HOLE_H}·{HOLE_FIX} 에 대고 {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 끝까지 넣어요.",
             new=[br], old=[base], sk=[HOLE_FIX]),
        dict(cap="웜을 손잡이가 오른쪽에 오게 들고 위에서 내려 양 끝 굴대를 두 팔의 홈에 얹어요.",
             new=[wm], old=[base, br], sk_old=[HOLE_FIX], arrows=[(XH - 50, YW + 30, XH - 50, YW + 8)]),
        dict(cap=f"캠(반달 고리가 앞)을 받침 판 앞에 대고, 웜 휠을 위에서 내려 웜 위에 얹어요. {SK_H} mm 꼬치를 뒤에서 {HOLE_H} 로 꿰고 앞에 2 mm 고리를 끼워요.",
             new=[cam, wh, ring], old=[base, br, wm], sk=[HOLE_H], sk_old=[HOLE_FIX], stack=h_stack, stack_title=f"{HOLE_H} 꼬치 옆모습({SK_H} mm)"),
        dict(cap=f"{SK_PV} mm 꼬치를 {HOLE_PV} 에 꽂고 4 mm·2 mm 고리를 넣어요. 레버를 둥근 끝 돌기가 뒤로 가게 끼워 캠 가장자리에 얹고 앞에 2 mm 고리를 끼워요.",
             new=[lev, pr, pr2], old=[base, br, wm, cam, wh, ring], sk=[HOLE_PV], sk_old=[HOLE_FIX, HOLE_H], stack=p_stack, stack_title=f"{HOLE_PV} 꼬치 옆모습({SK_PV} mm)"),
        dict(cap=f"잎스프링 끝 혹을 레버 막대 위에 얹고 블록을 {HOLE_LEAF[0]}·{HOLE_LEAF[1]} 에 맞춰 {SK_LEAF} mm 꼬치 둘을 뒤에서 넣어요.",
             new=[leaf], old=[base, br, wm, cam, wh, ring, lev, pr2], sk=list(HOLE_LEAF), sk_old=[HOLE_FIX, HOLE_H, HOLE_PV]),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 꽂아요.",
             new=[kn], old=[base, br, wm, cam, wh, ring, lev, pr2, leaf], sk_old=[HOLE_FIX, HOLE_H, HOLE_PV] + list(HOLE_LEAF)),
        dict(cap=f"손잡이를 오른쪽에서 보아 시계 방향으로만 돌려요. 레버가 천천히 올라가다 툭 떨어져요(웜 {NG}바퀴에 한 번).",
             old=[base, br, wm, cam, wh, ring, lev, pr2, leaf, kn], sk_old=[HOLE_FIX, HOLE_H, HOLE_PV] + list(HOLE_LEAF),
             spin=[(XH, YH, RG_TIP + 5, 300, 350)], arrows=[(roller_xy(_GMAX)[0] + 12, roller_xy(_GMAX)[1], roller_xy(_GMIN)[0] + 12, roller_xy(_GMIN)[1])]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(1, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(뒤판 앞면 z = 0) — 이 파일 입체 그대로"""
    th, a = _pose_top()
    g = gamma(a)
    S = statics()
    return dict(
        turn=0,
        view=dict(az=-32, el=20, zoom=1.15),
        steps=[
            dict(text=f"무대를 세워 둬요. 꼬치를 잘라요: {SK_H} mm 1개, {SK_PV} mm 2개, {SK_FIX} mm 3개. 이번에는 웜이 웜 휠을 천천히 돌리고, 캠이 레버를 들었다가 툭 떨어뜨려요.", add=[]),
            dict(text=f"받침의 넓은 판을 뒤판 앞면에 대고 판의 구멍을 {HOLE_H}·{HOLE_FIX} 구멍에 맞춰요. {SK_FIX} mm 꼬치를 뒤에서 {HOLE_FIX} 로 끝까지 넣어요.",
                 add=[dict(kind="print", file="064-bracket.stl", solid=S["bracket"]),
                      dict(kind="skewer", len=SK_FIX, at=HOLE_FIX, solid=S["skF"])]),
            dict(text="웜을 손잡이가 오른쪽에 오게 들고 위에서 내려, 양 끝 굴대(웜 양 끝의 가는 막대 부분)를 두 팔의 홈에 얹어요. 오른쪽 원뿔이 오른팔의 원뿔 자리에 앉아요.",
                 add=[dict(kind="print", file="064-worm.stl", solid=worm_asm(th))]),
            dict(text=f"캠을 반달 고리가 앞을 보게 들고 받침 판의 둥근 돋을 앞에 대요. 웜 휠을 핀이 뒤로 가게 들고 위에서 내려 웜 위에 얹어요. 핀은 반달 고리의 잘린 쪽에 들어가요.",
                 add=[dict(kind="print", file="064-cam.stl", solid=cam_asm(a)),
                      dict(kind="print", file="064-wheel.stl", solid=wheel_asm(th / NG))]),
            dict(text=f"캠과 웜 휠을 그대로 잡고 {SK_H} mm 꼬치를 뒤에서 {HOLE_H} 로 밀어 받침 판, 캠, 웜 휠을 꿰어요. 앞에서 2 mm 멈춤 고리를 0.2 mm(종이 한 장쯤) 띄워 끼워요.",
                 add=[dict(kind="skewer", len=SK_H, at=HOLE_H, solid=S["skH"]),
                      dict(kind="ring", t=2, solid=S["ringH"])]),
            dict(text=f"{SK_PV} mm 꼬치를 뒤에서 {HOLE_PV} 에 꽂고 4 mm 멈춤 고리와 2 mm 멈춤 고리를 뒤판까지 밀어 넣어요. 레버를 둥근 끝 돌기가 뒤를 보게 끼워 둥근 끝을 캠 가장자리에 얹고, 앞에 2 mm 고리를 끼워요.",
                 add=[dict(kind="skewer", len=SK_PV, at=HOLE_PV, solid=S["skP"]),
                      dict(kind="ring", t=4, solid=S["ringP0"]),
                      dict(kind="ring", t=2, solid=S["ringP1"]),
                      dict(kind="print", file="064-lever.stl", solid=lever_asm(g)),
                      dict(kind="ring", t=2, solid=S["ringP2"])]),
            dict(text=f"잎스프링 끝의 둥근 혹을 레버 막대 위에 얹고 잎을 위로 휘어 올리며 블록을 {HOLE_LEAF[0]}·{HOLE_LEAF[1]} 에 맞춰요. {SK_LEAF} mm 꼬치 둘을 뒤에서 블록 속 끝까지 넣어요.",
                 add=[dict(kind="print", file="064-leaf.stl", solid=leaf_asm(g)),
                      dict(kind="skewer", len=SK_LEAF, at=HOLE_LEAF[0], solid=S["skL0"]),
                      dict(kind="skewer", len=SK_LEAF, at=HOLE_LEAF[1], solid=S["skL1"])]),
            dict(text=f"{KNOB_LEN} mm 꼬치를 손잡이 끝 구멍에 바닥까지 꽂아 손잡이로 써요.",
                 add=[dict(kind="skewer", len=KNOB_LEN, solid=knob_asm(th))]),
            dict(text=f"손잡이를 오른쪽에서 보아 시계 방향으로만 돌려요. 레버가 천천히 올라가다가 툭 떨어지고, 캠은 핀이 따라올 때까지 기다려요. 웜 {NG}바퀴마다 한 번이에요.", add=[]),
        ])
