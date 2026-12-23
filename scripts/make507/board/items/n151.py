# 151 웜과 좌우 나사 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m151.ts, 설계표 docs/mm507-sheets/151.md 를 따라 만듦.
# 원문: 회전을 아주 느린 직선 운동으로. 웜이 웜 휠을 돌리고, 휠이 고정된 나사 축의 왼쪽은 오른나사·오른쪽은 왼나사라 두 너트가 서로 반대로 감.
# 원본 그대로: 웜 한 줄 왼나사(앞뒤 축, 휠 위), 나사 네 줄·한 바퀴 18 mm·왼쪽 오른나사 오른쪽 왼나사, 너트 길이 14.5, 한쪽 행정 36,
#   앞에서 보아 시계 방향이면 너트가 모임.
# 바꾼 것(까닭은 GUIDE simplify): 휠 이 24 → 14(손잡이 손가락이 휠에 안 닿게), 웜 피치 반지름 7.5 → 13(육각 축 + 살),
#   나사 축을 둘로 나눠 휠의 납작한 구멍에서 이음(감긴 방향이 다른 너트 둘과 닫힌 구멍 받침을 넣으려고), 산 지름 10 → 12.6,
#   너트의 긴 발 둘이 위아래 레일(바닥 + 바깥 벽)에 얹힘: 도는 방향마다 발 하나만 바닥에 눌리고, 그 마찰이 너트를 비틀면 발의 앞뒤 끝이 벽에 닿아 버팀.
#   멈춤은 레일 바닥의 좁은 홈 속(발에 붙은 걸쇠), 나사 네 줄 가운데 한 줄은 비워 너트가 한 바퀴에 한 자리로만 끼워짐.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +. 조립 입체는 모두 뒤판 앞면 z = 0. 맞물림 계산은 L 좌표(휠 가운데 원점, x = 웜 축, z = 휠 축).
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

NO = 151
NAME = "웜과 좌우 나사"
MODEL = "m151"

DEG = math.pi / 180

# ═════════════════ 웜·웜 휠 맞물림(L 좌표: 휠 가운데 원점, x = 웜 축, z = 휠 축, 웜이 위, 왼나사 — 원본과 같은 손방향) ═════════════════
MOD = 2.0                        # 모듈(원본 0.038 × 50 = 1.9)
P_AX = math.pi * MOD             # 웜 피치 = 휠 이 간격 6.283
NG = 14                          # 휠 잇수(원본 24: 앞에서 돌리는 손가락 자리 때문에 휠 지름을 줄임)
RG = NG * MOD / 2                # 14
RW = 13.0                        # 웜 피치 반지름(원본 7.5: 육각 축 + 살 2 mm 가 속에 들어가고, 억지로 돌릴 때 이를 미는 힘이 작아짐)
CD = RG + RW                     # 27
A_R = 45.0 * DEG                 # 나사산 옆면(+x = 앞을 봄, 세워 뽑을 때 아래를 봄)
A_L = 20.0 * DEG
S_W = 2.5
ADD_W = 1.2
DED_W = 2.3
RW_TIP = RW + ADD_W              # 14.2
RW_ROOT = RW - DED_W             # 10.7
CLR = 0.2
TIP_CLR = 1.5
TIP_CUT = 0.25
RG_TIP = CD - RW_ROOT - TIP_CLR  # 14.8
GW = 8.0
LEAD = math.atan(P_AX / (2 * math.pi * RW))   # 4.76도

# ═════════════════ 자리(뒤판 앞면 z = 0) ═════════════════
Y0 = 60.0                        # 나사 축 높이(원본 62.5)
YW = Y0 + CD                     # 웜 축 높이 87(원본 92.8)
ZC = 15.8                        # 나사 축·휠·웜 가운데의 앞뒤 자리(원본 29)

# 좌우 나사(오른쪽 반 축 기준, x > 0. 왼쪽은 좌우 거울)
S_LEAD = 18.0                    # 리드(원본 0.36 × 50)
S_N = 4                          # 네 줄(원본 그대로)
S_P = S_LEAD / S_N
S_SKIP = 0                       # 네 줄 가운데 비운 줄: 너트가 이 줄에 맞춰 한 가지 각으로만 들어감
RJ = 4.85                        # 반 축 안쪽 굴대 반지름(나사 골보다 아주 조금 가늘게)
RC, RK_S = 6.3, 4.9              # 산·골 반지름(원본 5·3.1)
S_MID = 2.05                     # 산 두께(가운데 반지름에서)
S_FL = 32.0                      # 나사산 옆면 각
CT = 0.22                        # 너트 나사 틈(한쪽)
FLATS = RC * math.sqrt(0.5)      # 눕혀 뽑는 바닥 면
C_J = 0.2                        # 굴대 구멍 틈(한쪽)
KEY_T = 3.6                      # 휠에 들어가는 목: 둥근 막대의 위아래를 잘라 낸 납작한 꼴(아래는 바닥 면, 위는 이 높이)
C_KEY_S = 0.15
SX0 = 0.15                       # 두 반 축이 가운데에서 맞대는 면(사이 0.3)
HUB_L = 12.4                     # 휠 허브 반 길이(길어야 휠이 옆으로 덜 기울고 덜 잠김)
HUB_WR = 8.0                     # 허브 반지름
X_KEY = HUB_L + 0.2              # 네모 목 끝 = 굴대 어깨(휠의 옆 힘을 반 축이 받아 바깥 끝으로 보냄)
X_TH0, X_TH1 = 31.0, 90.0        # 나사산 구간
SX1 = 105.0                      # 바깥 끝

# 틀
PL = 4.0
IP_X = (12.9, 21.6)               # 안쪽 기둥
SW_X = (15.0, 20.2)              # 웜 옆벽
EP_X = (99.3, 113.0)             # 바깥 기둥
EP_Y, EP_YT = 15.0, 10.0         # 바깥 기둥: 축 아래쪽·위쪽 높이(위는 낮아야 레일 밑으로 끝 멈춤 꼬치를 넣음)
# 너트 레일(나사 축에서 위아래로 잰 거리)
RB_IN, RB_OUT = 35.3, 49.5       # 레일 덩이 안쪽·바깥쪽 면
RW_IN = 46.75                    # 레일 바깥 벽의 안쪽 면
Z_FLOOR = ZC - 1.6               # 레일 바닥 14.2(틀 꼬치 구멍 위로 살이 남음)
Z_WALL = ZC + 5.0                # 바깥 벽 앞면
RAIL_X1 = 114.0                  # 레일 바깥 끝(벽 없이 트임)
C_Z, C_Y = 0.25, 0.25            # 발과 바닥·벽 틈
FT_IN, FT_OUT = 40.0, RW_IN - C_Y          # 발 안쪽·끝 46.5
FT_L = 42.3                      # 발 길이(길수록 덜 비틀리고 덜 잠김)
FT_Z = (-1.0, 5.0)               # 발·팔의 앞뒤 자리(축에서)
PAD_X = (5.75, 8.75)             # 바닥에 닿는 볼록한 띠(너트 가운데)
PAD_Y = (44.0, 46.2)
TIP_W = 3.0                      # 발 앞뒤 끝에서 벽에 닿는 부분의 길이
TIP_H = 0.3                      # 그 부분이 솟은 높이
TAB_X, TAB_Y, TAB_D = (0.0, 12.0), (38.6, 41.8), 5.0    # 발 밑 걸쇠
SLOT_C = 0.4                     # 걸쇠와 홈 옆 틈
WIN_Y = 28.0                     # 틀 창 반 높이
NUT_L = 14.5                     # 너트 길이(원본 0.29 × 50)
NUT_R = 9.2
STROKE = 36.0                    # 한쪽 이동(원본 0.72 × 50)
NX_IN = 35.2                     # 가장 모였을 때 너트 안쪽 면
NX_OUT = NX_IN + STROKE          # 가장 벌어졌을 때 71.2
C_STOP = 0.3                     # 걸쇠 홈 끝 여유
# 웜 집
WL = 8.8                         # 웜 반 길이
Z_BOSS = ZC - WL - 0.2           # 뒤 받침 면 6.8
Z_BACKP = Z_BOSS - 0.5           # 웜 둘레 뒤 판 두께 6.3(웜을 위에서 내릴 때 안 닿음)
Z_FP0 = ZC + WL + 0.2            # 앞 받침판 뒷면 24.8
Z_FP1 = 31.0                     # 앞면(손가락 끝 원기둥에서 13.2 넘게 뒤)
FP_W, FP_WF = 16.6, 13.0         # 앞 받침판 반 폭: 뒤쪽, 앞면
FP_ZT = Z_FP1 - (FP_W - FP_WF)   # 45도로 좁아지기 시작
FP_Y = (YW - 10.6, YW + 10.4)     # 위를 낮춰 축 멈춤 꼬치 구멍이 앞에서 보임
C_FP = 0.15
# 크랭크 축
JR = 7.0                         # 앞 굴대 반지름
HEX_A = 2 * (JR - 0.05) * math.cos(math.pi / 6)   # 육각 마주 보는 변 12.04
C_HEX = 0.2
JB = 5.8                         # 뒤 굴대 반지름
CR_Z0, CR_Z1 = 31.5, 43.1        # 손잡이 팔
KNOB_R = 18.0
KNOB_LEN = 25
KNOB_Z0 = 34.4                   # 손잡이 구멍 바닥
HUB_R, PAD_R, CR_W = 9.0, 6.0, 12.0
Z_BACK = 0.6                     # 축 뒤끝
PIN_LX = 4.4                     # 축 멈춤 꼬치 자리(웜 가운데에서 앞으로)
PIN_W_LEN = 15
# 꼬치
HOLE_FIX = ("A1", "A9", "U1", "U9")
SK_FIX = 15
EP_PIN_X = SX1 + 0.3 + K.SKEWER_D / 2
EP_PIN_Y0 = Y0 - 10.0
EP_PIN_LEN = 25
# 끝 멈춤 꼬치: 바깥 기둥 위에서 꽂아 반 축 바깥 끝을 막음

FINGER_D, FINGER_LEN = 16.0, 15.0
FINGER_MIN = 13.2
PUSH_N = 10.0
SIG_LAYER, SIG_IN, SIG_SK = 9.09, 13.6, 31.8
PEG_LIM = 13.6
PINCH_LIM = 31.8
LOCK_MIN = 0.77
MUS = (0.2, 0.3, 0.5)

U_NEED = C_J + C_KEY_S + C_J + C_HEX   # 두 축이 가장 가까워지는 양
UR_N = math.ceil(U_NEED / 0.3 - 1e-9)
UR = U_NEED
RG_ROOT = CD - RW_TIP - TIP_CUT - UR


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
    return tf(K.prism(shape_yz, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def cyl_x(y, z, x0, x1, r, r1=None, seg=64):
    m = mf.Manifold.cylinder(x1 - x0, r, r if r1 is None else r1, seg)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def teardrop(cx, cy, r, deg=0.0):
    """+y 쪽이 뾰족한 눈물 모양(deg 만큼 반시계로 돌림)"""
    k = r * math.sqrt(0.5)
    g = unary_union([Point(0, 0).buffer(r, 48), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])])
    return affinity.translate(affinity.rotate(g.simplify(0.003), deg, origin=(0, 0)), cx, cy)


def cs(poly):
    return K.CM.cross_section(poly)


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _bb_hit(a, b, pad=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - pad < q[i + 3] and q[i] - pad < p[i + 3] for i in range(3))


def _bb_lb(a, b):
    p, q = a.bounding_box(), b.bounding_box()
    return math.sqrt(sum(max(0.0, q[i] - p[i + 3], p[i] - q[i + 3]) ** 2 for i in range(3)))


def ov(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def gap(a, b, lim=5.0):
    if _bb_lb(a, b) >= lim:
        return lim
    return float(a.min_gap(b, lim))


# ═════════════════ 웜 나사산(L 좌표, 왼나사 — 143 번호 파일의 방식을 베껴 옴) ═════════════════
def thread_r(u, grow=0.0, tip=RW_TIP):
    hr = S_W / 2 + grow / math.cos(A_R)
    hl = S_W / 2 + grow / math.cos(A_L)
    u = (u + P_AX / 2) % P_AX - P_AX / 2

    def one(v):
        return min(RW + (hr - v) / math.tan(A_R), RW + (hl + v) / math.tan(A_L))
    r = max(one(u), one(u - P_AX), one(u + P_AX))
    return min(tip, max(RW_ROOT, r))


def worm_section(grow=0.0, tip=RW_TIP, x0=-WL, n=240):
    pts = []
    for j in range(n):
        psi = 2 * math.pi * j / n
        r = thread_r(x0 - P_AX / 2 + P_AX * psi / (2 * math.pi), grow, tip)
        pts.append((r * math.cos(psi), r * math.sin(psi)))
    return Polygon(pts)


VIEW = [False]                   # steps3d() 가 켜는 그림용 표시(나사산을 격자 한 장으로)
VIEW_DPSI, VIEW_DX = 3.0, 0.2


def thread_grid(grow, tip, x0, x1, sgn=1.0):
    n_psi = int(round(360.0 / VIEW_DPSI))
    n_x = max(2, int(math.ceil((x1 - x0) / VIEW_DX)))
    psi = np.arange(n_psi) * (2 * math.pi / n_psi)
    ts = np.linspace(0.0, x1 - x0, n_x + 1)
    verts = []
    for t in ts:
        for a in psi:
            r = thread_r(x0 - P_AX / 2 + P_AX * a / (2 * math.pi) + sgn * t, grow, tip)
            verts.append((x0 + t, r * math.cos(a), r * math.sin(a)))
    cb, ct = len(verts), len(verts) + 1
    verts.append((x0, 0.0, 0.0))
    verts.append((x1, 0.0, 0.0))
    tris = []
    for j in range(n_x):
        for i in range(n_psi):
            i2 = (i + 1) % n_psi
            a_, b_, c_, d_ = j * n_psi + i, j * n_psi + i2, (j + 1) * n_psi + i2, (j + 1) * n_psi + i
            tris += [(a_, c_, b_), (a_, d_, c_)]
    for i in range(n_psi):
        i2 = (i + 1) % n_psi
        tris.append((cb, i, i2))
        tris.append((ct, n_x * n_psi + i2, n_x * n_psi + i))
    m = mf.Manifold(mf.Mesh(vert_properties=np.array(verts, dtype=np.float32), tri_verts=np.array(tris, dtype=np.uint32)))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=np.array(verts, dtype=np.float32), tri_verts=np.array(tris, dtype=np.uint32)[:, ::-1].copy()))
    return m


def thread_body(grow=0.0, tip=RW_TIP, x0=-WL, x1=WL, n=240, deg_per_div=6.0):
    if VIEW[0]:
        return thread_grid(grow, tip, x0, x1)
    h = x1 - x0
    twist = -360.0 * h / P_AX
    ndiv = int(math.ceil(abs(twist) / deg_per_div))
    m = mf.Manifold.extrude(cs(worm_section(grow, tip, x0, n)), h, ndiv, twist)
    return tf(m, [[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


# ═════════════════ 휠 이 파기(웜 모양 칼을 휠과 함께 돌린 자취) ═════════════════
DS = 0.3
DZ_NEED = 0.3 + 0.15 + RG_TIP * 0.02 + C_HEX + C_J    # 휠이 축을 따라 노는 양 + 기욺 + 웜 앞뒤 놀음
KD = int(math.ceil(DZ_NEED / DS - 1e-9))
DZ = KD * DS
HOB_DTH = 7.5
HOB_TH = 900.0
REACH_X = 17.0
X_CUT = REACH_X + 2 * P_AX
HOB_Z = [round(DS * k, 3) for k in range(-15, 16)]
HOB_T = [(k / 30) ** 1.7 for k in range(31)]
SPACE_A = 90.0
WEDGE = 16.0


def phi_L(theta):
    return -theta / NG


@lru_cache(None)
def _long_cutter():
    return thread_body(CLR, RW_TIP + TIP_CUT, -X_CUT, X_CUT, n=360, deg_per_div=4.0)


def _wedge(a_mid, half, r=40.0):
    a0, a1 = math.radians(a_mid - half), math.radians(a_mid + half)
    return Polygon([(0, 0)] + [(r * math.cos(a0 + (a1 - a0) * k / 16), r * math.sin(a0 + (a1 - a0) * k / 16)) for k in range(17)])


@lru_cache(None)
def hob_slice(h):
    y0 = -RW_TIP - TIP_CUT - UR - 1
    win = box(-REACH_X, y0, REACH_X, -6.0)
    sec0 = K.D.man_slice(_long_cutter(), h).intersection(box(-X_CUT, y0, X_CUT, -6.0)).simplify(0.002)
    sec = unary_union([affinity.translate(sec0, 0, -UR * k / UR_N) for k in range(UR_N + 1)])
    wedge = _wedge(SPACE_A, WEDGE)
    n = int(round(2 * HOB_TH / HOB_DTH))
    out = []
    for i in range(n + 1):
        th = -HOB_TH + HOB_DTH * i
        w = affinity.translate(affinity.rotate(wedge, phi_L(th), origin=(0, 0)), 0, -CD).intersection(win)
        if w.is_empty:
            continue
        x0, _, x1, _ = w.bounds
        dx = P_AX * th / 360.0
        g = affinity.translate(sec.intersection(box(x0 - dx, y0, x1 - dx, -6.0)), dx, 0).intersection(w)
        if g.is_empty:
            continue
        out.append(affinity.rotate(affinity.translate(g, 0, CD), -phi_L(th), origin=(0, 0)))
    return unary_union(out)


@lru_cache(None)
def hob_cut(h):
    return unary_union([hob_slice(round(h + DS * k, 3)) for k in range(-KD, KD + 1)])


def _arc_at(cut, r, amid, half=15.0, n=1500, merge=0.0):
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
    cut = hob_cut(h)
    near = cut.intersection(_wedge(SPACE_A, 14.0))
    rmin = min(math.hypot(x, y) for p in K.D.polys(near) for x, y in p.exterior.coords)
    r0 = rmin + 0.03
    out = []
    for t in HOB_T:
        r = r0 + (RG_TIP + 0.05 - r0) * t
        a = _arc_at(cut, r, SPACE_A, merge=1.0 if r < rmin + 0.8 else 0.0)
        out.append((r, a[0], a[1]))
    return rmin, out


@lru_cache(None)
def space_solid():
    V, rings = [], []
    ro = RG_TIP + 1.0
    for h in HOB_Z:
        _, prof = space_profile(h)
        a0t, a1t = prof[-1][1], prof[-1][2]
        ring = [(r, a0) for r, a0, _ in prof] + [(ro, a0t - 2.0), (ro, a1t + 2.0)] + [(r, a1) for r, _, a1 in reversed(prof)]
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


def multi_thread(x0, x1, lead, starts,
                 r_core, r_crest, w_mid,
                 flank_deg, grow = 0.0, right = True,
                 n_psi = 120, dx = 0.3, skip = None):
    """skip = 비우는 줄 번호(없으면 None). 여러 줄 나사 막대(축 = x, 격자 한 장. GLM 이 만든 함수). grow = 겉을 바깥으로 부풀린 양(너트 파는 칼)"""
    # Fully vectorised surface radius over the (row=x, column=psi) grid.
    flank = math.radians(flank_deg)
    tan_f = math.tan(flank)
    cos_f = math.cos(flank)
    pitch = lead / starts  # axial distance between consecutive ridge centres

    n_rows = max(int(math.ceil((x1 - x0) / dx)) + 1, 2)
    xs = np.linspace(x0, x1, n_rows)
    psi = np.linspace(0.0, 2.0 * math.pi, n_psi, endpoint=False)
    xx, psi_grid = np.meshgrid(xs, psi, indexing='ij')

    # Axial offset from the nearest ridge centre: ridge centres advance in x
    # by lead per 2*pi of psi for right-hand threads, recede for left-hand.
    sign = 1.0 if right else -1.0
    phase = xx - sign * lead * psi_grid / (2.0 * math.pi)
    u = np.mod(phase, pitch)
    u = np.minimum(u, pitch - u)  # fold to 0..p/2 around each ridge centre

    r_mean = 0.5 * (r_core + r_crest)
    # Normal offset widens the flanks and lifts core/crest radii.
    half_width = 0.5 * w_mid + grow / cos_f
    radius = np.clip(r_mean + (half_width - u) / tan_f,
                     r_core + grow, r_crest + grow)
    if skip is not None:
        radius = np.where(np.mod(np.round(phase / pitch), starts) == skip, r_core + grow, radius)

    verts = np.empty((n_rows * n_psi + 2, 3), dtype=np.float32)
    verts[:n_rows * n_psi, 0] = xx.ravel()
    verts[:n_rows * n_psi, 1] = (radius * np.cos(psi_grid)).ravel()
    verts[:n_rows * n_psi, 2] = (radius * np.sin(psi_grid)).ravel()
    verts[n_rows * n_psi] = (x0, 0.0, 0.0)      # start cap centre vertex
    verts[n_rows * n_psi + 1] = (x1, 0.0, 0.0)  # end cap centre vertex

    # Grid topology: index(i, j) = i*n_psi + j; column wrap via roll closes
    # the tube in psi without duplicating a seam column.
    idx = np.arange(n_rows * n_psi, dtype=np.uint32).reshape(n_rows, n_psi)
    a = idx[:-1, :]                       # (i,   j)
    b = np.roll(idx[:-1, :], -1, axis=1)  # (i,   j+1 wrapped)
    c = np.roll(idx[1:, :], -1, axis=1)   # (i+1, j+1 wrapped)
    d = idx[1:, :]                        # (i+1, j)
    # (a,b,d) + (b,c,d): psi-then-x ordering gives outward normals.
    side = np.stack([a, b, d, b, c, d], axis=-1).reshape(-1, 3)

    # End-cap fans: at x0 the outward normal is -x, hence the reversed
    # (centre, j+1, j) winding; at x1 it is +x with (centre, j, j+1).
    c_start = np.uint32(n_rows * n_psi)
    c_end = np.uint32(n_rows * n_psi + 1)
    ring0 = idx[0]
    ring0_next = np.roll(ring0, -1)
    ring1 = idx[-1]
    ring1_next = np.roll(ring1, -1)
    caps = np.stack(
        [np.full(n_psi, c_start, dtype=np.uint32), ring0_next, ring0,
         np.full(n_psi, c_end, dtype=np.uint32), ring1, ring1_next],
        axis=-1,
    ).reshape(-1, 3)

    tris = np.concatenate([side, caps]).astype(np.uint32)

    manifold = mf.Manifold(mf.Mesh(vert_properties=verts, tri_verts=tris))
    if manifold.is_empty() or manifold.volume() <= 0.0:
        # Inside-out solid: swap two corners of every triangle to flip winding.
        tris = tris[:, [0, 2, 1]]
        manifold = mf.Manifold(mf.Mesh(vert_properties=verts, tri_verts=tris))
    return manifold


# ═════════════════ 좌표 옮기기 ═════════════════
TOL = 0.002                      # 거의 붙은 점을 합쳐 STL 을 물샐틈없게


def L2W(m):
    """L 좌표(휠 가운데 원점) → 조립: L x → 앞(z), L z → 왼쪽(−x)"""
    return tf(m, [[0, 0, -1, 0], [0, 1, 0, Y0], [1, 0, 0, ZC]])


def mx(m):
    return m.mirror((1, 0, 0))


def yz(poly):
    """(높이, 앞뒤) 평면 모양을 나사 축 자리로"""
    return affinity.translate(poly, Y0, ZC)


# ═════════════════ 웜 ═════════════════
@lru_cache(None)
def worm_teeth():
    return thread_body()


@lru_cache(None)
def worm_local():
    """웜(L 좌표, 원점 = 웜 가운데, x = 축): 육각 구멍, 축 멈춤 꼬치 구멍(손잡이 팔과 직각인 가로)"""
    hole = x_prism(K.hex_shape(0, 0, HEX_A + 2 * C_HEX), -WL - 1, WL + 1)
    td = teardrop(0, 0, K.FIT_D / 2)                        # 꼭지가 −x(뽑을 때 위)
    pin = tf(K.prism(td, -20, 20), [[0, -1, 0, PIN_LX], [1, 0, 0, 0], [0, 0, -1, 0]])
    return worm_teeth() - hole - pin


def worm_print():
    """앞 끝 면이 바닥"""
    return tf(worm_local(), [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, WL]])


def worm_L(theta, dx=0.0, dy=0.0, dz=0.0, teeth=False):
    return (worm_teeth() if teeth else worm_local()).rotate((theta, 0, 0)).translate((dx, CD + dy, dz))


def worm_asm(theta, dy=0.0, dz=0.0):
    return L2W(worm_L(theta, dx=dz, dy=dy))


# ═════════════════ 웜 휠 ═════════════════
def key_shape(c=0.0):
    """반 축 안쪽 목((y, z) 평면). c = 틈"""
    g = box(-20, -FLATS - c, 20, KEY_T + c)
    return g.intersection(circ(RJ + c))


@lru_cache(None)
def gear_cut():
    step = 360.0 / NG
    return mf.Manifold.batch_boolean([space_solid().rotate((0, 0, step * k)) for k in range(NG)], mf.OpType.Add)


@lru_cache(None)
def gear_teeth():
    return (wheel_blank() - cyl_z(0, 0, -20, 20, RG_ROOT - 2.0, 96)) - gear_cut()


@lru_cache(None)
def gear_top():
    return gear_teeth() ^ bx(-RG_TIP - 1, RG_TIP + 1, 5.0, RG_TIP + 1, -GW / 2 - 1, GW / 2 + 1)


def wheel_blank():
    """이 없는 휠: 원판 + 양쪽 허브. 뽑을 때 아래가 되는 쪽(−)은 45도 비탈"""
    c, h = GW / 2, HUB_L
    d = RG_TIP - HUB_WR
    p = Polygon([(0, -h), (HUB_WR, -h), (HUB_WR, -c + 3.0 - d), (RG_TIP, -c + 3.0), (RG_TIP, c), (HUB_WR, c), (HUB_WR, h), (0, h)])
    return mf.Manifold.revolve(cs(p), 256)


@lru_cache(None)
def wheel_L():
    """휠(L 좌표). 구멍은 반 축의 바닥 면(조립에서 −z = L −x)에 맞춤"""
    # (y, z)조립 → (L y, L x)
    hole = tf(K.prism(key_shape(C_KEY_S), -20, 20), [[0, 1, 0, 0], [1, 0, 0, 0], [0, 0, -1, 0]])
    return wheel_blank() - gear_cut() - hole


def wheel_print():
    return wheel_L().translate((0, 0, HUB_L))


def place_wheel(m, phi, dy=0.0, dz=0.0, dx=0.0, tilt=0.0):
    m = m.rotate((0, 0, phi))
    if tilt:
        m = m.rotate((0, tilt, 0))
    return m.translate((dx, dy, dz))


def wheel_asm(phi, **kw):
    return L2W(place_wheel(wheel_L(), phi, **kw))


# ═════════════════ 좌우 나사(반 축)·너트 ═════════════════
@lru_cache(None)
def half_R():
    """오른쪽 반 축(왼나사, x = 축, (y, z)는 축 가운데에서). 바닥 면은 −z"""
    m = cyl_x(0, 0, SX0, X_TH0 + 0.5, RJ, seg=128) - bx(-1, X_KEY, -20, 20, KEY_T, 20)
    m = m + multi_thread(X_TH0, X_TH1, S_LEAD, S_N, RK_S, RC - 0.05, S_MID, S_FL, right=False, skip=S_SKIP)
    m = m + cyl_x(0, 0, X_TH1 - 0.5, SX1, RC, seg=128)
    return (m ^ bx(-1, 200, -50, 50, -FLATS, 50)).simplify(TOL)


@lru_cache(None)
def half_L():
    """왼쪽 반 축(오른나사) = 거울 + 바깥 끝 면의 작은 표시 구멍"""
    return mx(half_R() - cyl_x(0, 0, SX1 - 1.5, SX1 + 1, 1.5, seg=24))


def half_print(right=True):
    m = half_R() if right else half_L()
    s = -1 if right else 1
    return m.translate((s * (SX0 + SX1) / 2, 0, FLATS))


def half_asm(beta, right=True, dx=0.0):
    m = half_R() if right else half_L()
    return m.rotate((beta, 0, 0)).translate((dx if right else -dx, Y0, ZC))


@lru_cache(None)
def nut_R():
    """오른쪽 너트(왼나사). 안쪽 면 x = NX_OUT 에 놓인 자리(반 축 각 0). 팔 끝마다 바깥으로 긴 발, 발 밑에 걸쇠"""
    x0 = NX_OUT
    z0, z1 = FT_Z
    m = x_prism(nut_ring(), x0, x0 + NUT_L) + bx(x0, x0 + NUT_L, -FT_IN - 1, FT_IN + 1, z0, z1)
    for s in (-1, 1):
        def bar(xa, xb, a, b, za, zb):
            lo, hi = sorted((s * a, s * b))
            return bx(x0 + xa, x0 + xb, lo, hi, za, zb)
        m = m + bar(0, FT_L, FT_IN, FT_OUT - TIP_H, z0, z1)
        for xa in (0.0, FT_L - TIP_W):                       # 벽에 닿는 앞뒤 끝
            m = m + bar(xa, xa + TIP_W, FT_OUT - 2, FT_OUT, z0, z1)
        for k, h in ((0.3, 0.175), (0.0, 0.35)):             # 바닥에 닿는 띠(계단으로 솟음)
            m = m + bar(PAD_X[0] - k, PAD_X[1] + k, *PAD_Y, z0 - h, z0 + 1)
        m = m + bar(*TAB_X, *TAB_Y, z0 - TAB_D, z0 + 1)
    m = m - multi_thread(x0 - 1, x0 + NUT_L + 1, S_LEAD, S_N, RK_S, RC - 0.05, S_MID, S_FL, grow=CT, right=False, skip=S_SKIP)
    return m.simplify(TOL)


def nut_ring():
    """너트 몸통 옆모습: 둥근 통"""
    return circ(NUT_R, 96)


@lru_cache(None)
def nut_L():
    """왼쪽 너트(오른나사) = 거울 + 바깥쪽 면의 작은 표시 구멍"""
    x1 = NX_OUT + NUT_L
    return mx(nut_R() - cyl_x(14.0, 2.0, x1 - 1.5, x1 + 1, 1.5, seg=24))


def nut_print(right=True):
    m = nut_R().translate((-NX_OUT, 0, 0))
    if not right:
        m = nut_L().translate((NX_OUT, 0, 0))
        return tf(m, [[0, 1, 0, 0], [0, 0, -1, 0], [-1, 0, 0, 0]])
    return tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])


def nut_asm(x_in, right=True, yaw=0.0, dy=0.0, dz=0.0, roll=0.0, dx=0.0):
    """안쪽 면이 가운데에서 x_in 인 자리"""
    m = nut_R() if right else mx(nut_L())
    m = m.translate((-NX_OUT, 0, 0))
    if yaw or roll:
        c = NUT_L / 2
        m = m.translate((-c, 0, 0)).rotate((roll, 0, yaw)).translate((c, 0, 0))
    m = m.translate((x_in + dx, 0, 0))
    if not right:
        m = mx(m)
    return m.translate((0, Y0 + dy, ZC + dz))


# ═════════════════ 틀 ═════════════════
def blind_z(x, y, z_top, r=None):
    r = K.FIT_D / 2 if r is None else r
    return cyl_z(x, y, -1.0, z_top, r) + mf.Manifold.cylinder(r, r, 0.0, 48).translate((x, y, z_top - 0.01))


def fp_shape(c=0.0):
    """앞 받침판의 (x, 앞뒤) 단면: 뒤가 넓고 앞이 45도로 좁아지는 꼴"""
    t = c * math.tan(math.pi / 8)
    w, zb, zt, z1 = FP_W + c, Z_FP0 - c, FP_ZT + t, Z_FP1 + (1.0 if c else 0.0)
    wf = w - (z1 - zt)
    return Polygon([(-w, zb), (w, zb), (w, zt), (wf, z1), (-wf, z1), (-w, zt)])


def y_prism(shape_xz, y0, y1):
    return tf(K.prism(shape_xz, y0, y1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


@lru_cache(None)
def frame_half():
    """틀 오른쪽 반"""
    ya, yb = Y0 - RB_OUT, Y0 + RB_OUT
    ep = EP_X[1]
    m = bx(-0.01, ep, ya, yb, 0, PL)
    m = m - bx(IP_X[1], EP_X[0], Y0 - WIN_Y, Y0 + WIN_Y, -1, PL + 1)     # 창: 너트가 멈출 때까지 창 끝과 손가락 자리만큼 떨어짐
    for s in (-1, 1):
        def bar(x0, x1, a, b_, za, zb):
            lo, hi = sorted((Y0 + s * a, Y0 + s * b_))
            return bx(x0, x1, lo, hi, za, zb)
        m = m + bar(-0.01 if s < 0 else SW_X[0], NX_IN - 2.0, RB_IN, RB_OUT, 0, 11.0)
        m = m + bar(NX_IN - 2.6, RAIL_X1, RB_IN, RB_OUT, 0, Z_FLOOR) + bar(NX_IN - 2.6, RAIL_X1, RW_IN, RB_OUT, 0, Z_WALL)
        m = m + bar(EP_X[0], ep, EP_YT - 1, RB_IN + 1, 0, 11.0)        # 바깥 기둥과 레일을 잇는 덩이
        # 걸쇠 홈(끝이 멈춤)
        m = m - bar(NX_IN + TAB_X[0] - C_STOP, NX_OUT + TAB_X[1] + C_STOP, TAB_Y[0] - SLOT_C, TAB_Y[1] + SLOT_C, ZC + FT_Z[0] - TAB_D - 0.5, Z_FLOOR + 1)
    # 바깥 기둥
    zt = ZC + (RC + C_J) * math.sqrt(2) + 2.2
    m = m + bx(EP_X[0], ep, Y0 - EP_Y, Y0 + EP_YT, 0, zt)
    # 안쪽 기둥
    zi = ZC + (RJ + C_J) * math.sqrt(2) + 2.2
    m = m + bx(IP_X[0], IP_X[1], Y0 - 8.5, Y0 + 8.5, 0, zi)
    # 웜 옆벽
    m = m + bx(-0.01, SW_X[1], YW - 14.0, FP_Y[1], 0, PL) + bx(SW_X[0], SW_X[1], 72.0, FP_Y[1], 0, Z_FP1)
    m = m + (cyl_z(0, YW, 0, Z_BOSS, 12.0, 96) ^ bx(-0.01, 50, 0, 200, 0, 50))
    # 웜 뒤쪽 판은 두껍게(두 레일이 벌어지려는 힘이 이 위를 지나감)
    m = m + bx(-0.01, SW_X[1], YW - 14.0, yb, 0, Z_BACKP)
    # 구멍
    m = m - x_prism(teardrop(Y0, ZC, (RJ + C_J) / math.cos(math.pi / 96)), IP_X[0] - 1, IP_X[1] + 1)
    m = m - x_prism(teardrop(Y0, ZC, (RC + C_J) / math.cos(math.pi / 96)), EP_X[0] - 1, ep + 1)
    m = m - tf(K.prism(teardrop(0, 0, K.FIT_D / 2), EP_PIN_Y0 - 0.2, Y0 + 40), [[1, 0, 0, EP_PIN_X], [0, 0, 1, 0], [0, 1, 0, ZC]])
    m = m - bx(-1, GW / 2 + 1.0, Y0 - 12.5, Y0 + 12.5, -1, PL + 1)
    m = m - cyl_z(0, YW, -1, Z_BOSS + 1, (JB + C_J) / math.cos(math.pi / 96), 96)
    m = m - y_prism(fp_shape(C_FP), FP_Y[0] - 0.2, FP_Y[1] + 1)
    return m


@lru_cache(None)
def frame_asm():
    m = frame_half() + mx(frame_half())
    for h in HOLE_FIX:
        x, y = K.hole(h)
        m = m - blind_z(x, y, SK_FIX - K.BOARD_T + 0.5)
    return m.simplify(TOL)


def frame_print():
    return frame_asm().translate((0, -Y0, 0))


@lru_cache(None)
def fplate_asm():
    m = y_prism(fp_shape(), *FP_Y)
    return m - cyl_z(0, YW, 0, 50, (JR + C_J) / math.cos(math.pi / 96), 96)


def fplate_print():
    return fplate_asm().translate((0, -(FP_Y[0] + FP_Y[1]) / 2, -Z_FP0))


# ═════════════════ 크랭크 축 ═════════════════
@lru_cache(None)
def crank_local():
    """크랭크 축(원점 = 웜 축, z = 조립 앞뒤 그대로). 손잡이 팔은 +y"""
    m = K.prism(circ(HUB_R), CR_Z0, CR_Z1) + bx(-CR_W / 2, CR_W / 2, 0, KNOB_R, CR_Z0, CR_Z1) + cyl_z(0, KNOB_R, CR_Z0, CR_Z1, PAD_R, 64)
    m = m + cyl_z(0, 0, Z_FP0, CR_Z0 + 0.5, JR, 96)
    m = m + K.prism(K.hex_shape(0, 0, HEX_A, 30.0), Z_BOSS + 0.4, Z_FP0 + 0.5)
    m = m + cyl_z(0, 0, Z_BACK, Z_BOSS + 0.6, JB, 96)
    m = m - cyl_z(0, KNOB_R, KNOB_Z0, CR_Z1 + 1, K.FIT_D / 2)
    td = teardrop(0, 0, K.TURN_D / 2)                       # 꼭지가 뒤쪽(뽑을 때 위)
    m = m - tf(K.prism(td, -20, 20), [[0, 0, 1, 0], [-1, 0, 0, 0], [0, -1, 0, ZC + PIN_LX]])
    return m.simplify(TOL)


def crank_print():
    return tf(crank_local(), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, CR_Z1]])


def crank_asm(theta, dz=0.0):
    return crank_local().rotate((0, 0, theta)).translate((0, YW, dz))


def knob_skewer(theta, dz=0.0):
    return cyl_z(0, KNOB_R, KNOB_Z0 + dz, KNOB_Z0 + KNOB_LEN + dz, K.SKEWER_D / 2, 32).rotate((0, 0, theta)).translate((0, YW, 0))


def wpin_asm(theta, dy=0.0):
    m = tf(mf.Manifold.cylinder(PIN_W_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32), [[0, 0, 1, -PIN_W_LEN / 2 + dy], [-1, 0, 0, 0], [0, -1, 0, ZC + PIN_LX]])
    return m.rotate((0, 0, theta)).translate((0, YW, 0))


def skewer_z(x, y, length, dz=0.0):
    z1 = length - K.BOARD_T + dz
    return cyl_z(x, y, z1 - length, z1, K.SKEWER_D / 2, 32)


def epin(right=True, dy=0.0):
    x = EP_PIN_X if right else -EP_PIN_X
    m = mf.Manifold.cylinder(EP_PIN_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32)
    return tf(m, [[1, 0, 0, x], [0, 0, 1, EP_PIN_Y0 + dy], [0, -1, 0, ZC]])


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
RM_S = (RC + RK_S) / 2           # 나사 가운데 반지름
LAM_S = math.atan(S_LEAD / (2 * math.pi * RM_S))
FN_S = math.atan(math.tan(S_FL * DEG) * math.cos(LAM_S))
FT_ZP = (FT_Z[0] - 0.35, 2.0)     # 발이 바닥·벽에 닿는 앞뒤 자리(축에서)


def nut_solve(mu, sv, tau, xg, e):
    """너트 하나의 힘 평형(반 축이 돌려 너트를 sv 쪽으로 보냄, 너트를 돌리려는 쪽 tau). 발 하나만 바닥에 눌림(가장 나쁜 쪽인 띠 안쪽 끝).
    미지수: 나사 힘 F(나사 가운데에서 e 만큼 치우침), 반 축이 너트 구멍 두 끝을 앞뒤로 미는 힘 둘, 바닥이 발을 미는 힘 N, 발 앞뒤 끝이 위아래 벽에 닿는 짝힘 P,
    반 축이 너트를 위아래로 미는 힘. 모든 접촉에 마찰 mu. 풀리면 (돌림힘 T, 값들), 잠기면 None"""
    ph = math.atan(mu / math.cos(FN_S))
    if LAM_S + ph >= math.pi / 2:
        return None
    k = RM_S * math.tan(LAM_S + ph)
    vt, va = math.cos(LAM_S), math.sin(LAM_S)
    for yaw in (1, -1):
        sg = np.ones(6)
        for _ in range(30):
            A, b = np.zeros((6, 6)), np.zeros(6)

            def put(c, Fv, r):
                A[0:3, c] += Fv
                A[3:6, c] += np.cross(r, Fv)
            put(0, np.array([sv, 0, 0.0]), np.array([0.0, e[0], e[1]]))
            A[3, 0] += tau * k
            for c, x in ((1, -NUT_L / 2), (2, NUT_L / 2)):
                put(c, np.array([-sv * mu * va * sg[c], 0, 1.0]), np.array([x, 0, 0]))
                A[3, c] += tau * mu * vt * RC * sg[c]
                A[1, c] -= tau * mu * vt
            put(3, np.array([-sv * mu, 0, 1.0]), np.array([xg, -tau * PAD_Y[0], FT_ZP[0]]))
            A[0, 4] = -2 * sv * mu                            # 짝힘: 두 곳 마찰
            A[4, 4] = -2 * sv * mu * FT_ZP[1]
            A[5, 4] = -yaw * (FT_L - 2.0)
            put(5, np.array([-sv * mu * va * sg[5], 1.0, 0]), np.zeros(3))
            A[3, 5] += tau * mu * vt * RC * sg[5]
            A[2, 5] += tau * mu * vt
            b[0] = sv
            try:
                u = np.linalg.solve(A, b)
            except np.linalg.LinAlgError:
                break
            new = np.where(u >= 0, 1.0, -1.0)
            new[[0, 3, 4]] = 1.0
            if np.all(new == sg):
                if min(u[0], u[3], u[4]) > -1e-9:
                    return u[0] * k + mu * vt * RC * float(abs(u[1]) + abs(u[2]) + abs(u[5])), u
                break
            sg = new
    return None


NUT_CASES = [(sv, tau, xg, e) for sv in (1, -1) for tau in (1, -1) for xg in (PAD_X[0] - NUT_L / 2, PAD_X[1] - NUT_L / 2)
             for e in ((0, 0), (0.45, 0), (-0.45, 0), (0, 0.45), (0, -0.45))]     # 한 줄이 비어 나사 힘이 치우치는 거리 0.39 보다 크게


def nut_T(mu, how=max, cases=NUT_CASES):
    """너트를 1 N 으로 밀 때 드는 돌림힘(가장 나쁜 경우). 안 풀리면 None(잠김)"""
    v = [nut_solve(mu, *c) for c in cases]
    return None if any(x is None for x in v) else how(x[0] for x in v)


def wheel_solve(mu, fl):
    """휠을 미는 이 힘 1 N(수직 힘)마다: 휠을 돌리는 데 남는 돌림힘. 음수면 잠김.
    이 힘의 옆(축 방향) 몫은 휠을 옆으로 밀고(반 축 어깨 → 바깥 끝 꼬치) 기울인다(허브 두 끝 → 안쪽 기둥 두 곳)"""
    fn = math.atan(math.tan(fl) * math.cos(LEAD))
    ft = math.cos(fn) * math.cos(LEAD) - mu * math.sin(LEAD)
    fs = math.cos(fn) * math.sin(LEAD) + mu * math.cos(LEAD)
    fr = math.sin(fn)
    a = fs * RG / (2 * HUB_L)
    k = 1.0 + (IP_X[0] - HUB_L) / (EP_X[0] - IP_X[0]) + 0.05
    rad = [math.hypot(ft / 2, fr / 2 + s * a) * k for s in (1, -1)]
    return ft * RG - mu * (RJ * sum(rad) + R_END * fs), ft, fs, fr, rad


R_END = 0.6 * RC                 # 반 축 끝 면이 꼬치에 문질러지는 평균 반지름(가장 큰 반지름의 0.6: 끝 면 한가운데서 0.5)


def lock_nut():
    mu = 0.05
    while nut_T(mu + 0.005) is not None:                    # 작은 마찰부터 차례로: 처음 잠기는 곳
        mu += 0.005
    return mu


def lock_wheel():
    out = []
    for fl in (A_L, A_R):
        lo, hi = 0.0, 3.0
        for _ in range(40):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if wheel_solve(m, fl)[0] > 0 else (lo, m)
        out.append(lo)
    return out


# ═════════════════ 무대·움직이는 것 ═════════════════
@lru_cache(None)
def statics():
    board = bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0)
    for h in HOLE_FIX:
        x, y = K.hole(h)
        board = board - cyl_z(x, y, -7, 1, K.FIT_D / 2)
    S = dict(board=board, base=bx(K.BOARD_X[0], K.BOARD_X[1], 0, K.BASE_TOP, -K.BOARD_T, 63), frame=frame_asm(), fplate=fplate_asm(),
             epinR=epin(), epinL=epin(False))
    for i, h in enumerate(HOLE_FIX):
        S[f"sk{i}"] = skewer_z(*K.hole(h), SK_FIX)
    return S


def beta_of(theta):
    """웜 각(앞에서 보아 반시계 +, 도) → 나사 축 각(오른쪽에서 보아 반시계 +)"""
    return theta / NG


def nut_x(theta):
    return NX_OUT + S_LEAD * beta_of(theta) / 360.0


THETA_IN = -NG * 360.0 * STROKE / S_LEAD     # 가장 모인 자리의 웜 각(시계 방향 28바퀴)


def movers(theta):
    b = beta_of(theta)
    x = nut_x(theta)
    return dict(worm=worm_asm(theta), crank=crank_asm(theta), knob=knob_skewer(theta), wpin=wpin_asm(theta), wheel=wheel_asm(phi_L(theta)),
                halfR=half_asm(b), halfL=half_asm(b, False), nutR=nut_asm(x), nutL=nut_asm(x, False))


KO = dict(worm="웜", crank="손잡이 축", knob="손잡이 꼬치", wpin="축 멈춤 꼬치", wheel="웜 휠", halfR="오른쪽 반 축", halfL="왼쪽 반 축", nutR="오른쪽 너트", nutL="왼쪽 너트",
          board="뒤판", base="바닥판", frame="틀", fplate="앞 받침판", epinR="오른쪽 끝 멈춤 꼬치", epinL="왼쪽 끝 멈춤 꼬치",
          **{f"sk{i}": f"{h} 꼬치" for i, h in enumerate(HOLE_FIX)})

# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="151-worm.stl", label="웜(한 줄 왼나사, 가운데 육각 구멍)", count=1, make=worm_print,
         pose="끝 면 하나를 바닥에 놓고 똑바로 세워 뽑아요. 나사산의 아래를 보는 옆면이 45도라 서포트(출력할 때 허공을 받쳐 주는 가는 기둥) 없이 뽑혀요"),
    dict(file="151-wheel.stl", label="웜 휠(이 14개, 가운데 납작한 구멍)", count=1, make=wheel_print,
         pose="비탈이 있는 쪽 허브(가운데 통)를 바닥에 놓고 뽑아요. 비탈이 45도라 서포트 필요 없음"),
    dict(file="151-screw-left.stl", label="왼쪽 반 축(오른나사, 끝에 점 구멍)", count=1, make=lambda: half_print(False),
         pose="평평하게 깎인 긴 면을 바닥에 놓고 눕혀 뽑아요"),
    dict(file="151-screw-right.stl", label="오른쪽 반 축(왼나사)", count=1, make=half_print,
         pose="평평하게 깎인 긴 면을 바닥에 놓고 눕혀 뽑아요"),
    dict(file="151-nut-left.stl", label="왼쪽 너트(오른나사, 점 구멍)", count=1, make=lambda: nut_print(False),
         pose="긴 발 둘이 위로 서게, 팔이 붙은 평평한 면을 바닥에 놓고 뽑아요. 서포트 필요 없음"),
    dict(file="151-nut-right.stl", label="오른쪽 너트(왼나사)", count=1, make=nut_print,
         pose="긴 발 둘이 위로 서게, 팔이 붙은 평평한 면을 바닥에 놓고 뽑아요. 서포트 필요 없음"),
    dict(file="151-frame.stl", label="틀(뒤판에 붙는 판, 기둥과 너트 레일 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 뽑아요. 길이 228 mm. 가로 구멍은 위가 뾰족한 눈물 모양이라 서포트 필요 없음"),
    dict(file="151-front-plate.stl", label="앞 받침판(손잡이 축 구멍)", count=1, make=fplate_print,
         pose="넓은 면을 바닥에 놓고 뽑아요"),
    dict(file="151-crank.stl", label="손잡이 축(손잡이 팔 + 육각 축, 한 몸)", count=1, make=crank_print,
         pose="손잡이 팔의 앞면을 바닥에 놓고 축이 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_FIX, count=len(HOLE_FIX), use=f"틀 고정(뒤판의 {'·'.join(HOLE_FIX)} 구멍에서 틀 속까지)", at=list(HOLE_FIX)),
    dict(len=EP_PIN_LEN, count=2, use="끝 멈춤 꼬치(틀 양 끝 기둥 위 구멍, 반 축이 바깥으로 빠지지 않게)", at=[]),
    dict(len=KNOB_LEN, count=1, use="손잡이 꼬치(손잡이 팔 구멍)", at=[]),
    dict(len=PIN_W_LEN, count=1, use="축 멈춤 꼬치(웜과 손잡이 축을 꿰어 축이 앞으로 빠지지 않게)", at=[]),
]
RINGS = {}
BUY = []


def _cut_text():
    need = {}
    for s in SKEWERS:
        need[s["len"]] = need.get(s["len"], 0) + s["count"]
    return ", ".join(f"{ln} mm {n}개" for ln, n in sorted(need.items(), reverse=True))


GUIDE = dict(
    principle="앞의 손잡이를 돌리면 웜(나사처럼 생긴 기어)이 돌고, 웜이 바로 아래 웜 휠(이가 14개인 톱니바퀴)을 천천히 돌려요. 웜 14바퀴에 휠이 한 바퀴예요. "
              "휠에는 가로로 긴 나사 축이 끼워져 있어요. 축의 왼쪽은 오른나사(보통 볼트 같은 나사), 오른쪽은 왼나사(반대로 감긴 나사)예요. "
              "너트 둘은 긴 발이 틀의 레일(미끄러지는 길)에 얹혀 있어서 축과 함께 돌지 못하고, 그 대신 옆으로 밀려가요. 두 나사가 서로 반대로 감겨 있어서, 축 하나가 돌면 두 너트는 서로 반대쪽으로 가요. "
              "손잡이를 앞에서 보아 시계 방향으로 돌리면 두 너트가 가운데로 모이고, 반대로 돌리면 벌어져요. 이렇게 계속 도는 운동이 아주 느린 곧은 운동으로 바뀌어요.",
    steps=[
        f"꼬치를 잘라요. {_cut_text()}예요. 자른 끝은 사포로 다듬어요.",
        f"틀의 넓은 면을 뒤판 앞면에 대고 네 모서리 구멍을 {'·'.join(HOLE_FIX)} 에 맞춰요. 높은 옆벽 둘이 위로 가요. {SK_FIX} mm 꼬치 4개를 뒤판 뒤에서 넣어 끝까지 밀어요.",
        "뒤판이 책상에 닿게 무대를 뒤로 눕혀요. 두 너트를 앞에서 레일 위에 얹어요. 작은 점 구멍이 있는 너트가 왼쪽이고, 긴 발이 바깥쪽으로 뻗어요. "
        "발 밑의 걸쇠(작은 돌기)를 레일의 좁은 홈에 넣고, 너트를 바깥쪽 끝까지 밀어 두어요.",
        "웜 휠을 안쪽 기둥 둘 사이에 놓아요. 끝에 점 구멍이 있는 반 축을 왼쪽 바깥 기둥 구멍에 넣고, 너트를 바깥쪽 끝에 붙인 채 너트 속으로 돌려 넣어요. 나사 한 줄이 비어 있어 한 가지 각으로만 들어가요. 안 들어가면 조금 더 돌려요. "
        "축 끝이 휠에 닿으면 휠을 돌려 납작한 구멍을 맞추고, 이제 축을 돌리지 말고 끝까지 곧게 밀어요(너트도 함께 따라와요).",
        f"오른쪽도 너트를 바깥쪽 끝에 붙인 채 반 축을 똑같이 돌려 넣어요. 휠 구멍에 맞게 축을 조금만 돌려 맞추고 곧게 밀어요. {EP_PIN_LEN} mm 꼬치 2개를 양 끝 기둥 위 구멍에 꽂아요. "
        "두 너트가 가운데에서 같은 거리인지 봐요. 한쪽이 손가락 하나 너비만큼 더 안쪽이면 한 바퀴 어긋난 거예요. 그쪽 꼬치와 축을 빼고 다시 해요.",
        "무대를 다시 세워요. 웜을 위에서 두 옆벽 사이로 내려 휠의 톱니에 물려요. 꼬치 구멍이 있는 쪽이 앞이에요. 앞 받침판은 좁은 면이 앞을 보게 하고, 두 옆벽 앞쪽 홈에 위에서 끝까지 밀어 넣어요.",
        f"손잡이 축을 앞 받침판 구멍으로 넣어 웜의 육각 구멍을 지나 뒤까지 밀어요. 손잡이를 왼쪽으로 눕히면 축의 작은 구멍이 위를 봐요. 웜의 구멍과 겹쳐 뚫려 보이는지 위에서 봐요. 막혀 보이면 축을 뺐다가 6분의 1바퀴씩 돌려 다시 넣어요. 그다음 {PIN_W_LEN} mm 꼬치를 넣어 다른 꼬치 끝으로 눌러 나사산보다 깊이 들어가게 해요.",
        f"{KNOB_LEN} mm 꼬치를 손잡이 팔 구멍에 바닥까지 꽂아 손잡이로 써요.",
        "손잡이를 앞에서 보아 시계 방향으로 돌려요. 두 너트가 아주 천천히 모여요. 걸쇠가 홈 끝에 닿아 뻑뻑해지면 멈추고 반대로 돌려요. 두 너트가 다시 벌어져요.",
    ],
    ask=[
        "손잡이 14바퀴에 너트는 몇 mm 움직일까요? 웜의 줄 수와 휠의 이 수, 나사가 한 바퀴에 나아가는 거리로 설명해 봐요.",
        "두 너트를 손으로 밀거나 당기면 축이 돌아갈까요? 손잡이로는 쉽게 도는데 왜 거꾸로는 안 될까요?",
    ],
    simplify=[
        f"나사는 모델(책의 기계를 본뜬 3D 설계)처럼 네 줄 간격이고 한 바퀴에 {S_LEAD:g} mm 나아가요. 다만 네 줄 가운데 한 줄은 비워 두었어요. 비운 자리가 열쇠처럼 맞아야 들어가서, 두 너트를 어긋나게 끼우는 일을 막아 줘요. 왼쪽이 오른나사, 오른쪽이 왼나사인 것, 너트 길이 {NUT_L:g} mm 와 한쪽 이동 거리 {STROKE:g} mm, 웜이 왼나사 한 줄인 것도 같아요.",
        f"웜 휠의 이를 24개에서 {NG}개로, 지름을 49 mm 에서 {2 * RG_TIP:.0f} mm 로 줄였어요. 손잡이가 휠 바로 앞을 지나는데, 휠이 크면 손잡이를 잡은 손가락이 휠에 닿기 때문이에요. 이를 24개로 두고 휠만 줄이면 이가 너무 얇아 부러져요. "
        f"그래서 나사 축이 한 바퀴 도는 데 웜이 모델은 24바퀴, 이 모형은 {NG}바퀴 돌아요.",
        f"웜을 굵게 했어요(가운데에서 휠과 맞물리는 곳까지 모델 7.5 mm 에서 {RW:g} mm 로). 육각 축과 그 둘레 살이 웜 속에 들어가야 하고, 억지로 돌릴 때 이를 미는 힘도 작아져요.",
        "나사 축을 가운데에서 둘로 나눴어요. 너트와 휠을 틀에 넣은 뒤 양쪽에서 축을 끼우려는 거예요. 두 반 축은 휠의 납작한 구멍에 함께 끼워져 한 몸처럼 돌아요. "
        f"출력해도 부러지지 않게 축도 조금 굵게 했어요(산 지름 10 mm 에서 {2 * RC:g} mm 로).",
        "모델의 너트는 밑의 레일 하나가 붙잡아요. 여기서는 위아래 레일 둘에 너트의 긴 발이 하나씩 얹혀요. 발이 길어야 너트가 비틀려 레일에 끼는 일이 없어요. 너트가 멈추는 곳은 손가락이 못 들어가는 좁은 홈 속에 두었어요.",
        f"나사 축 높이는 모델보다 2.5 mm 낮고, 뒤판 쪽으로 13.2 mm 옮겼어요. 웜 축은 5.8 mm 낮아요. 전체를 뒤판에 가깝게 붙여야 손잡이 끝이 뒤판에서 60 mm 안에 들어와요.",
    ],
    note="층 높이 0.16 mm 쯤, 벽 3겹 이상을 권해요. 모든 부품을 서포트 없이 뽑아요. 나사와 톱니, 축 끝에는 뻑뻑하지 않게 종이 몇 장 두께의 틈을 일부러 두었어요. 웜이 14바퀴 돌아야 나사 축이 한 바퀴 돌기 때문에 작은 틈도 손잡이에서는 크게 느껴져요. 그래서 돌리는 방향을 바꾸면 손잡이가 {IDLE}바퀴쯤 헛돈 뒤에야 너트가 따라와요. "
         "걸쇠가 홈 끝에 닿은 뒤에는 억지로 더 돌리지 않아요. 휠과 웜이 맞물리는 곳에 손가락을 넣지 않아요.",
)


# ═════════════════ 검사 도우미 ═════════════════
def _xsec(m, x):
    """x 에서 자른 (y, z) 단면"""
    return K.D.man_slice(tf(m, [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -x]]), 0.0)


def _ysec(m, y):
    """y 에서 자른 (x, z) 단면"""
    return K.D.man_slice(tf(m, [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, -y]]), 0.0)


def mesh_overlap(theta, dphi=0.0, wdy=0.0, wdx=0.0, gdy=0.0, gdz=0.0, gdx=0.0, tilt=0.0):
    """L 좌표. wdx = 웜 축 방향, gdz = 휠 축 방향, gdx = 휠이 웜 축 방향으로 밀림"""
    g = place_wheel(gear_top(), phi_L(theta) + dphi, gdy, gdz, gdx, tilt)
    return ov(g, worm_L(theta, dx=wdx, dy=wdy, teeth=True))


def free_side(theta, sgn, lim=8.0, it=10, **kw):
    if mesh_overlap(theta, sgn * lim, **kw) < 1e-4:
        return None
    lo, hi = 0.0, lim
    for _ in range(it):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if mesh_overlap(theta, sgn * mid, **kw) < 1e-4 else (lo, mid)
    return lo


def _slide_until(make, others, lim, it=12):
    """make(d) 를 d = 0 에서 lim 까지 밀어 others 에 처음 닿는 d(실제 입체)"""
    if all(ov(make(lim * k / 4), others) <= 1e-4 for k in (1, 2, 3, 4)):
        return lim
    lo, hi = 0.0, lim * next(k for k in (1, 2, 3, 4) if ov(make(lim * k / 4), others) > 1e-4) / 4
    for _ in range(it):
        mid = (lo + hi) / 2
        lo, hi = (lo, mid) if ov(make(mid), others) > 1e-4 else (mid, hi)
    return lo


@lru_cache(None)
def play_sides():
    return tuple((free_side(45.0 * k, +1), free_side(45.0 * k, -1)) for k in range(9))


@lru_cache(None)
def lost_motion():
    """방향을 바꿀 때 헛도는 양(실제 입체로 잼). 웜 각(도)으로 바꾸어 더함"""
    w = max(a + b for a, b in play_sides()) * NG
    fr = frame_asm() + fplate_asm()
    ax = (_slide_until(lambda d: worm_asm(0.0, dz=d), fr, 2.0) + _slide_until(lambda d: worm_asm(0.0, dz=-d), fr, 2.0))
    wm = worm_asm(0.0)
    hx = _slide_until(lambda d: crank_asm(d), wm, 12.0) + _slide_until(lambda d: crank_asm(-d), wm, 12.0)
    wh = wheel_asm(0.0)
    ky = _slide_until(lambda d: half_asm(d), wh, 12.0) + _slide_until(lambda d: half_asm(-d), wh, 12.0)
    h = half_asm(0.0)
    x = NX_OUT
    nt = _slide_until(lambda d: nut_asm(x, dx=d), h, 2.0) + _slide_until(lambda d: nut_asm(x, dx=-d), h, 2.0)
    rl = _slide_until(lambda d: nut_asm(x - 9, roll=d), frame_asm(), 6.0) + _slide_until(lambda d: nut_asm(x - 9, roll=-d), frame_asm(), 6.0)
    sh = _slide_until(lambda d: half_asm(0.0, dx=d), epin(), 2.0) + _slide_until(lambda d: half_asm(0.0, dx=-d), half_asm(0.0, False), 2.0) / 2
    parts = dict(mesh=w, axial=math.degrees(ax / RG) * NG, hexa=hx, key=ky * NG, thread=nt / S_LEAD * 360 * NG, roll=rl * NG, shaft=sh / S_LEAD * 360 * NG)
    return sum(parts.values()), parts, dict(ax=ax, hx=hx, ky=ky, nt=nt, rl=rl, sh=sh)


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


def _hole_near(sec, x, y):
    holes = [Polygon(r) for p in K.D.polys(sec) for r in p.interiors]
    h = min(holes, key=lambda g: g.distance(Point(x, y)))
    x0, y0, x1, y1 = h.bounds
    return (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0


def _count_arcs(geom, r, n=7200):
    ring = [geom.contains(Point(r * math.cos(2 * math.pi * k / n), r * math.sin(2 * math.pi * k / n))) for k in range(n)]
    return sum(1 for k in range(n) if ring[k] and not ring[k - 1])


def _arc_widths(sec, r, a0=50.0, a1=130.0, n=3000):
    ring = LineString([(r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)])
    c0, c1 = ring.coords[0], ring.coords[-1]
    seg = ring.intersection(sec)
    return [g.length for g in getattr(seg, "geoms", [seg]) if not g.is_empty and 0.1 < g.length < 6
            and g.distance(Point(c0)) > 1e-6 and g.distance(Point(c1)) > 1e-6]


def _modulus(g):
    """가장 약한 쪽 단면 계수(15도마다)"""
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


def _incircle(g):
    """단면 속에 들어가는 가장 큰 원의 반지름(비틀림을 버티는 몫을 작게 침)"""
    lo, hi = 0.0, 20.0
    for _ in range(30):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if g.buffer(-m).is_empty else (m, hi)
    return lo


def peg_pull_multi(poly, pegs, loads):
    """틀은 뒤판에 납작이 대여 있고 꼬치만 틀을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    틀 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘의 최댓값(n134 에서 베낌)"""
    pts = list(Polygon(poly).convex_hull.exterior.coords)[:-1]
    if not Polygon(pts).exterior.is_ccw:
        pts = pts[::-1]
    Fz = sum(F[2] for _, F in loads)
    best = Fz / len(pegs) if Fz > 0 else 0.0
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(dd * dd for dd in ds)
        best = max(best, M * max(ds) / den if den > 0 else float("inf"))
    return best


DIRS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.707, 0.707, 0), (-0.707, 0.707, 0), (0.707, -0.707, 0), (-0.707, -0.707, 0)]


def peg_worst():
    foot = K.D.man_slice(frame_asm(), 0.2)
    pts = [c for p in K.D.polys(foot) for c in p.exterior.coords]
    pegs = [K.hole(h) for h in HOLE_FIX]
    zf = KNOB_Z0 + KNOB_LEN
    w = (0.0, 0.0)
    for k in range(8):
        th = math.radians(45.0 * k)
        g = (KNOB_R * math.cos(th), YW + KNOB_R * math.sin(th), zf)
        for d in DIRS:
            T = peg_pull_multi(pts, pegs, [(g, tuple(PUSH_N * np.array(d)))])
            w = max(w, (T, 45.0 * k))
    return w


def forced(mu):
    """손잡이 10 N 으로 돌리는데 너트가 막혔을 때 힘이 지나가는 길(마찰 mu). 나사산 마찰만 빼고 나머지 마찰은 없다고 보아 크게 침. 너트 하나가 다 받는 경우.
    돌려주는 것: {이름: (값, 한계)} 와 주요 힘"""
    T = PUSH_N * KNOB_R
    fl = {}
    for a in (A_L, A_R):
        an = math.atan(math.tan(a) * math.cos(LEAD))
        ft = math.cos(an) * math.cos(LEAD) - mu * math.sin(LEAD)
        fs = math.cos(an) * math.sin(LEAD) + mu * math.cos(LEAD)
        Fn = T / (RW * fs)
        fl[a] = dict(Fa=ft * Fn, Fs=fs * Fn, Fr=math.sin(an) * Fn)
    Fa = max(v["Fa"] for v in fl.values())
    Tw = Fa * RG
    out = {}
    # 휠 이·웜 나사산
    tw = []
    for h in (-GW / 2 + 0.3, 0.0, GW / 2 - 0.3):
        tw += _arc_widths(K.D.man_slice(gear_teeth(), h), RG_ROOT + 0.3)
    t = min(tw)
    out["휠 이뿌리 굽힘"] = (6 * Fa * (RG_TIP - RG_ROOT) / 2 / (GW * t ** 2), SIG_IN)
    wr = S_W + DED_W * (math.tan(A_L) + math.tan(A_R))
    out["웜 나사산 뿌리 굽힘"] = (6 * Fa * DED_W / (GW * wr ** 2), SIG_LAYER)
    # 반 축: 나사 축을 도는 힘 Tw 가 모두 한쪽으로
    sec = _xsec(half_R(), 60.0).intersection(circ(RK_S))
    Z, rt = _modulus(sec), _incircle(sec)
    tau = 2 * Tw / (math.pi * rt ** 3)
    a_, b_ = IP_X[1], EP_X[0]
    sb, fst, pf_ = 0.0, 0.0, 0.0
    for c in NUT_CASES:
        r = nut_solve(mu, *c)
        if r is None:
            continue
        k = Tw / r[0]
        fst = max(fst, k)
        ry = r[1][5] / 2
        R = np.array([ry, r[1][1], ry, r[1][2]]) * k
        pf_ = max(pf_, abs(r[1][4]) * k)
        for xi in (NX_IN, (NX_IN + NX_OUT) / 2, NX_OUT):
            xp = (xi, xi + NUT_L)
            M2 = 0.0
            for q in (0, 1):
                P = (R[q], R[2 + q])
                Rb = sum(p * (x - a_) for p, x in zip(P, xp)) / (b_ - a_)
                Ra = sum(P) - Rb
                ms = [Ra * (x - a_) - sum(p * max(x - x_, 0) for p, x_ in zip(P, xp)) for x in xp]
                M2 = math.hypot(M2, max(abs(m) for m in ms))
            sb = max(sb, M2 / Z)
    sa = fst / sec.area
    out["반 축 나사 골 비틀림 + 굽힘 + 밀림"] = (math.sqrt((sb + sa) ** 2 + 3 * tau ** 2), SIG_IN)
    ks = key_shape()
    rk = _incircle(ks)
    W = max(math.hypot(v["Fa"], v["Fr"]) for v in fl.values())
    lat = max(v["Fs"] for v in fl.values()) * RG / (2 * HUB_L)
    Mk = (W / 2 + lat) * (IP_X[0] - HUB_L + 1.0)
    out["휠에 들어가는 납작한 목"] = (math.sqrt((Mk / _modulus(ks)) ** 2 + 3 * (2 * Tw / (math.pi * rk ** 3)) ** 2), SIG_IN)
    # 끝 멈춤 꼬치: 반 축 끝 면(폭)이 고르게 누름, 기둥 구멍 가장자리 두 곳이 받침
    Fp = fst + max(v["Fs"] for v in fl.values())
    span, wid = 2 * (RC + C_J), 2 * RC * 0.7
    out["끝 멈춤 꼬치 굽힘"] = ((Fp / 2) * (span / 2 - wid / 4) / (math.pi * K.SKEWER_D ** 3 / 32), SIG_SK)
    # 너트 팔(두 팔 끝이 홈 끝에 닿음)
    am = 0.0
    nut = nut_R().translate((-NX_OUT, 0, 0))
    for y in np.arange(NUT_R + 0.5, TAB_Y[0], 1.0):
        am = max(am, fst / 2 * (sum(TAB_Y) / 2 - float(y)) / _mod_axis(_ysec(nut, float(y))))
    out["너트 팔 굽힘(걸쇠 둘이 홈 끝에 막힘)"] = (am, SIG_IN)
    tb = _yz_tab(nut)
    out["걸쇠 굽힘"] = (fst / 2 * TAB_D / tb, SIG_IN)
    ft = _xsec(nut, NUT_L + 0.5).intersection(box(FT_IN - 1, -20, FT_OUT + 1, 20))
    out["발 뿌리 굽힘(층 사이)"] = (pf_ * (FT_L - 1.0 - NUT_L) / _mod_axis(ft), SIG_LAYER)
    # 틀 전체: 레일 홈 끝(앞뒤 자리 걸쇠 가운데)을 미는 힘이 가운데 단면을 당김
    zf_ = ZC + FT_Z[0] - TAB_D / 2
    fs_, fat = 0.0, 0.0
    for x in (0.5, 8.0, 17.0, 27.0, 60.0, 90.0):
        for g in _halves(_xsec(frame_asm(), x)):
            c = g.centroid
            one = g.bounds[0] < Y0 < g.bounds[2]                # 한 덩이면 두 레일 힘을 함께(가운데), 둘이면 하나씩
            if not one and g.bounds[0] > Y0 - RB_IN and g.bounds[2] < Y0 + RB_IN:
                continue                                        # 두 구멍 사이 조각: 힘을 안 받는다고 봄
            y_ = Y0 if one else Y0 + math.copysign(sum(TAB_Y) / 2, c.x - Y0)
            v = ecc_stress(g, fst if one else fst / 2, y_, zf_)
            if v > fs_:
                fs_, fat = v, x
    out[f"틀 판 당김 + 굽힘(가로 {fat:g})"] = (fs_, SIG_IN)
    # 틀: 안쪽 기둥 두 다리(층 사이), 앞 받침판, 옆벽
    ip = K.D.man_slice(frame_asm(), ZC).intersection(box(IP_X[0] - 0.1, Y0 - 9, IP_X[1] + 0.1, Y0 + 9))
    out["안쪽 기둥 층 사이 당김"] = ((W / 2 + lat) * 2 / ip.area, SIG_LAYER)
    pz = _xsec(fplate_asm(), 0.0)
    out["앞 받침판 굽힘"] = (Fa * (2 * SW_X[0]) / 4 / _mod_axis(affinity.rotate(pz, 90, origin=(0, 0))), SIG_IN)
    sw = K.D.man_slice(frame_asm(), Z_FP0 + 1.0).intersection(box(SW_X[0], 0, SW_X[1] + 0.1, 200)).intersection(box(0, FP_Y[0], 50, 200))
    bx0, by0, bx1, by1 = sw.bounds
    e = (bx0 + bx1) / 2 - (FP_W - 1.8)
    out["옆벽 층 사이(당김 + 굽힘)"] = (Fa / 2 / sw.area + Fa / 2 * e * 6 / ((by1 - by0) * (bx1 - bx0) ** 2), SIG_LAYER)
    # 손잡이 축: 웜이 밀리는 힘(가운데) + 비틀림, 층을 가로지름
    cz = ZC + PIN_LX
    Wr = max(math.hypot(v["Fr"], T / RW) for v in fl.values())
    span = (Z_FP0 + Z_FP1) / 2 - Z_BOSS / 2
    cs_ = 0.0
    for z in (Z_BOSS + 0.3, ZC, cz - 1.5, cz, cz + 1.5, Z_FP0 - 0.2, Z_FP1):
        s = K.D.man_slice(crank_local(), z)
        a = z - Z_BOSS / 2
        M = Wr * min(a, span - a) / 2 if a < span else 0.0
        M += PUSH_N * (KNOB_Z0 + KNOB_LEN - Z_FP1) * min(1.0, a / span)
        gs = list(getattr(s, "geoms", [s]))
        if len(gs) == 1:
            ts = 2 * T / (math.pi * _incircle(s) ** 3)
        else:                                               # 꼬치 구멍에서 두 조각: 두 조각이 서로 반대로 밀림
            ts = 1.5 * T / (2 * min(g.area for g in gs) * min(math.hypot(g.centroid.x, g.centroid.y) for g in gs))
        cs_ = max(cs_, math.sqrt((M / _modulus(s)) ** 2 + 3 * ts ** 2))
    out["손잡이 축 굽힘 + 비틀림"] = (cs_, SIG_LAYER)
    return out, dict(Fa=Fa, Tw=Tw, stop=fst, fl=fl)


def _mod_axis(g):
    """단면 계수: 첫째 축 방향(가로)으로 굽힘. 단면이 둘로 나뉘면 합"""
    cx = g.centroid.x
    I = 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for ring in [p.exterior] + list(p.interiors):
            c = [(x - cx, y) for x, y in ring.coords]
            for (x0, y0), (x1, y1) in zip(c, c[1:]):
                I += (x0 * y1 - x1 * y0) * (x0 * x0 + x0 * x1 + x1 * x1) / 12.0
    return abs(I) / max(abs(g.bounds[0] - cx), abs(g.bounds[2] - cx))


def _yz_tab(nut):
    """걸쇠 뿌리 단면 계수(가는 쪽으로 굽음)"""
    s = K.D.man_slice(nut, FT_Z[0] - 1.0).intersection(box(0, TAB_Y[0] - 0.5, NUT_L, TAB_Y[1] + 0.5))
    return _mod_axis(s)


def _halves(sec):
    """가로 자리 단면의 덩이들(아주 작은 조각은 뺌)"""
    return [g for g in K.D.polys(sec) if g.area > 5.0]


def ecc_stress(g, F, y0, z0):
    """막대 단면 g(둘레 좌표 y, z)에 축 방향 힘 F 가 (y0, z0)에서 당길 때 꼭짓점에서 가장 큰 응력(GLM 이 만든 함수를 줄임)"""
    g = orient(g)
    T = np.zeros(6)
    for ring in [g.exterior] + list(g.interiors):
        c = list(ring.coords)
        for (y1, z1), (y2, z2) in zip(c, c[1:]):
            q = y1 * z2 - y2 * z1
            T += np.array([q / 2, (y1 + y2) * q / 6, (z1 + z2) * q / 6, (y1 * y1 + y1 * y2 + y2 * y2) * q / 12,
                           (z1 * z1 + z1 * z2 + z2 * z2) * q / 12, (2 * y1 * z1 + y1 * z2 + y2 * z1 + 2 * y2 * z2) * q / 24])
    A, yc, zc = T[0], T[1] / T[0], T[2] / T[0]
    Iy, Iz, Iyz = T[3] - A * yc * yc, T[4] - A * zc * zc, T[5] - A * yc * zc
    a, b = np.linalg.solve([[Iy, Iyz], [Iyz, Iz]], [F * (y0 - yc), F * (z0 - zc)])
    return max(abs(F / A + a * (y - yc) + b * (z - zc)) for ring in [g.exterior] + list(g.interiors) for y, z in ring.coords)


def lock_crank():
    """손잡이 축이 두 받침 구멍에서 잠기는 마찰: 손가락이 꼬치 끝 15 mm 의 가운데를 옆으로 밀 때"""
    zf, z1, z0 = KNOB_Z0 + KNOB_LEN - FINGER_LEN / 2, (Z_FP0 + Z_FP1) / 2, (Z_BACK + Z_BOSS) / 2
    r1 = (zf - z0) / (z1 - z0)
    return KNOB_R / (JR * r1 + JB * (r1 - 1.0))


def rim_pinch(mu):
    """휠을 손가락이 막고 있을 때 휠 이끝이 손가락을 미는 힘: 웜 나사산 마찰 + 웜 끝 면 마찰 + 휠 굴대 마찰"""
    rf = (2.0 / 3.0) * (RW_ROOT ** 3 - (JR + C_J) ** 3) / (RW_ROOT ** 2 - (JR + C_J) ** 2)
    v = []
    for a in (A_L, A_R):
        net, ft, fs, fr, _ = wheel_solve(mu, a)
        Fn = PUSH_N * KNOB_R / (RW * fs + mu * rf * ft)
        v.append(net * Fn / RG_TIP)
    return max(v)


def finger_z(theta):
    z1 = KNOB_Z0 + KNOB_LEN
    a = math.radians(theta)
    return cyl_z(-KNOB_R * math.sin(a), YW + KNOB_R * math.cos(a), z1 - FINGER_LEN, z1, FINGER_D / 2, 48)


def check():
    rows = []
    S = statics()
    fr = frame_asm()
    # 1 축 자리
    hs = [_hole_near(_xsec(fr, s * x), Y0, ZC) for s in (1, -1) for x in ((IP_X[0] + IP_X[1]) / 2, EP_X[0] + 1.0)]
    zc = [h[1] - (h[3] - h[2]) / 2 for h in hs]
    hb = _hole_near(K.D.man_slice(fr, 4.5), 0, YW)
    hf = _hole_near(K.D.man_slice(fplate_asm(), 28.0), 0, YW)
    cd = hb[1] - hs[0][0]
    rows.append(K.row("축 자리: 나사 축 구멍 넷이 한 줄, 웜 축 구멍 둘이 한 줄, 두 축 사이 = 휠 반지름 + 웜 반지름(잘라서 잼), 틀 꼬치는 뒤판 구멍 위",
                      all(K.name_of(*K.hole(h)) == h for h in HOLE_FIX) and all(abs(h[0] - Y0) < 0.05 for h in hs) and all(abs(z - ZC) < 0.06 for z in zc)
                      and max(abs(hb[0]), abs(hf[0]), abs(hb[1] - YW), abs(hf[1] - YW)) < 0.05 and abs(cd - CD) < 0.06,
                      f"나사 축 구멍 높이 {min(h[0] for h in hs):.2f}~{max(h[0] for h in hs):.2f}, 뒤판 앞 {min(zc):.2f}~{max(zc):.2f}, 지름 {hs[0][2]:.2f}·{hs[1][2]:.2f}. "
                      f"웜 축 구멍 높이 {hb[1]:.2f}(뒤)·{hf[1]:.2f}(앞 받침판), 지름 {hb[2]:.2f}·{hf[2]:.2f}. 두 축 사이 {cd:.2f} mm(휠 {RG:g} + 웜 {RW:g})"))
    # 2 속도비·방향
    nt = _count_arcs(K.D.man_slice(gear_teeth(), 0.0), RG_TIP - 0.1)
    sides = play_sides()
    eng = all(a is not None and b is not None for a, b in sides)
    mid = [phi_L(45.0 * k) + (a - b) / 2 for k, (a, b) in enumerate(sides)] if eng else [0, 0]
    turn = mid[-1] - mid[0]
    dev = max(abs(m - mid[0] + 45.0 * k / NG) for k, m in enumerate(mid)) if eng else 9
    rows.append(K.row(f"웜 1바퀴 = 휠 이 1개({NG} : 1). 웜을 앞에서 보아 반시계로 돌리면 나사 축은 오른쪽에서 보아 반시계(원본과 같은 방향)",
                      nt == NG and eng and abs(turn + 360.0 / NG) < 0.1 and dev < 0.2,
                      f"휠 이 {nt}개(잘라서 셈). 웜을 45도씩 한 바퀴 돌리며 휠이 실제로 노는 범위의 가운데를 재면 {abs(turn):.2f}도 돌아요(이 하나 = {360 / NG:.2f}도), 곧은 비례에서 벗어난 것 최대 {dev:.2f}도"))
    # 3 이 겹침
    w3, g3 = 0.0, []
    for k in range(36):
        th = 10.0 * k + 1.5
        a, b = place_wheel(gear_top(), phi_L(th)), worm_L(th, teeth=True)
        w3 = max(w3, ov(a, b))
        if k % 6 == 0:
            g3.append(a.min_gap(b, 2.0))
    rows.append(K.row("웜을 한 바퀴 돌리는 동안 이가 겹치지 않음(10도씩 36곳, 실제 입체)", w3 <= 0.01 and min(g3) >= 0.15,
                      f"겹친 부피 최대 {w3:.5f} 세제곱 mm, 이 옆면 사이 틈 {min(g3):.2f}~{max(g3):.2f} mm, 웜을 잡고 휠을 흔들면 {min(a + b for a, b in sides):.1f}~{max(a + b for a, b in sides):.1f}도 놀아요"))
    # 4 틈만큼 어긋난 자세
    w4, n4 = 0.0, 0
    tl = math.degrees(2 * C_KEY_S / (2 * HUB_L) + 2 * C_J / (EP_X[1] - IP_X[0]))
    up, sd_ = C_J + C_KEY_S, C_J + C_KEY_S
    for gdz in (0.35, -0.35):
        for tilt in (tl, -tl):
            for gdx in (sd_, -sd_, 0.0):
                for wdx in (0.2, -0.2):
                    th = 23.0 * n4
                    n4 += 1
                    d0 = math.degrees((gdx - wdx) / RG)
                    w4 = max(w4, min(mesh_overlap(th, d, wdy=-(C_J + C_HEX), wdx=wdx, gdy=up, gdz=gdz, gdx=gdx, tilt=tilt) for d in (0.0, d0, -d0)))
    far = [(free_side(t, 1, wdy=C_J + C_HEX, gdy=-up), free_side(t, -1, wdy=C_J + C_HEX, gdy=-up)) for t in (0.0, 120.0, 240.0)]
    far_ok = all(a is not None and b is not None for a, b in far)
    rows.append(K.row("구멍 틈만큼 가장 가깝게 밀리고 기운 자세에서도 이가 겹치지 않고, 가장 멀어져도 물려 있음", w4 <= 0.01 and far_ok,
                      f"두 축이 {up + C_J + C_HEX:.2f} mm 가까워지고, 휠이 옆으로 0.35·앞뒤로 {sd_:.2f} mm 밀리고 {tl:.2f}도 기울고, 웜이 앞뒤로 0.2 mm 민 {n4}가지 자세에서 겹친 부피 최대 {w4:.5f} 세제곱 mm. "
                      + (f"가장 멀어지면 휠이 최대 {max(a + b for a, b in far):.1f}도 놀지만 늘 물려 있어요" if far_ok else "멀어지면 안 물림")))
    # 5 잠김
    ln, lw, lc = lock_nut(), lock_wheel(), lock_crank()
    mu_all = min([ln, lc] + lw)
    rows.append(K.row(f"손잡이로 돌릴 때 잠기지 않음: 잠기기 시작하는 마찰 계수 {LOCK_MIN:g} 이상(모든 접촉에 같은 마찰)", mu_all >= LOCK_MIN,
                      f"가장 작은 값 {mu_all:.3f}. 마디마다: 나사가 너트를 밀 때 {ln:.3f}(발 하나만 레일 바닥에 닿는다고 봄. 나사산, 너트 구멍 두 끝, 발 바닥, 그 마찰이 너트를 비틀어 발 앞뒤 끝이 벽에 눌리는 곳. 가는 방향·도는 방향·닿는 자리·나사 힘이 치우친 자리 {len(NUT_CASES)}가지), "
                      f"웜이 휠을 돌릴 때 옆면 20도 {lw[0]:.3f}·45도 {lw[1]:.3f}(이 옆면, 휠을 옆으로 미는 마찰이 휠을 기울여 안쪽 기둥을 누르는 것, 반 축 끝 면), "
                      f"손잡이 축이 두 받침 구멍에서 {lc:.3f}(손가락이 꼬치 끝 15 mm 의 가운데를 밂)"))
    # 6 발 끝이 먼저 벽에 닿음(잠김 계산의 전제)
    xm_ = NX_IN + 20.0
    hz = half_asm((NX_OUT - xm_) * -360.0 / S_LEAD)
    cy = [_slide_until(lambda d: nut_asm(xm_, dy=s * d), fr, 2.0) for s in (1, -1)]
    cz_ = _slide_until(lambda d: nut_asm(xm_, dz=-d), fr, 2.0)
    gz = min(_slide_until(lambda d: nut_asm(xm_, dy=s * d), hz, 2.0) for s in (1, -1))
    yf = [_slide_until(lambda d: nut_asm(xm_, yaw=s * d), fr, 6.0) for s in (1, -1)]
    ys = min(_slide_until(lambda d: nut_asm(xm_, yaw=s * d), hz, 6.0) for s in (1, -1))
    lv, c_ = FT_L - 2.0, max(cy)
    rows.append(K.row("너트를 비트는 힘은 긴 발의 앞뒤 끝이 받음: 너트 구멍이 반 축에 닿기 전에 두 발 끝이 레일 벽에 닿음(한쪽 발 끝과 반 축에 걸린 채로는 못 버팀)",
                      max(yf) * 1.2 < ys and (c_ + gz) / (lv + NUT_L) > 1.2 * (c_ - gz) / (lv - NUT_L),
                      f"너트를 비틀면 {max(yf):.2f}도에서 두 발 끝이 벽에, {ys:.2f}도에서야 너트 구멍이 반 축에 닿아요. 발과 벽 틈 {cy[0]:.2f}·{cy[1]:.2f}, 발과 바닥 틈 {cz_:.2f}, 너트가 반 축 위에서 노는 틈 {gz:.2f} mm, 발 끝 사이 {lv:g} mm"))
    # 7 너트 움직임(실제 나사산)
    ok7, ctr, w7 = True, [], 0.0
    for k in range(9):
        b = -90.0 * k
        x = NX_OUT + S_LEAD * b / 360.0
        for right in (True, False):
            h = half_asm(b, right)
            w7 = max(w7, ov(nut_asm(x, right), h), ov(nut_asm(x, right), fr))
            if k % 2 == 0:
                p = _slide_until(lambda d: nut_asm(x, right, dx=d), h, 2.0)
                m = _slide_until(lambda d: nut_asm(x, right, dx=-d), h, 2.0)
                ok7 &= p < 0.6 and m < 0.6
                ctr.append((right, b, x + (p - m) / 2))
    lead_ = [(c1[2] - c0[2]) / ((c1[1] - c0[1]) / 360.0) for r in (True, False) for c0, c1 in [([c for c in ctr if c[0] == r][0], [c for c in ctr if c[0] == r][-1])]]
    sym = max(abs(ctr[i][2] - ctr[i + 1][2]) for i in range(0, len(ctr), 2))
    rows.append(K.row(f"나사 축 하나가 돌면 두 너트가 서로 반대로 같은 만큼 감: 한 바퀴에 {S_LEAD:g} mm, 두 바퀴에 {STROKE:g} mm(원본과 같음)",
                      ok7 and w7 <= 0.01 and all(abs(l_ - S_LEAD) < 0.05 for l_ in lead_) and sym < 0.05,
                      f"나사 축을 90도씩 두 바퀴 돌려 가며 너트를 실제 나사산에 끼워 봄: 겹친 부피 최대 {w7:.5f} 세제곱 mm, 너트를 축 방향으로 0.6 mm 도 못 밀고 나사산에 닿아요(늘 밀림). "
                      f"노는 범위의 가운데로 잰 한 바퀴 이동 거리 오른쪽 {lead_[0]:.2f}·왼쪽 {lead_[1]:.2f} mm, 두 너트의 가운데에서 거리 차이 최대 {sym:.3f} mm. 손잡이를 시계 방향으로 돌리면 모이고 반시계면 벌어져요. "
                      f"손잡이 {NG}바퀴에 너트 하나가 {S_LEAD:g} mm, 끝에서 끝까지 {NG * STROKE / S_LEAD:.0f}바퀴"))
    # 7-2 네 줄 가운데 비운 줄: 틀린 줄에는 안 들어감
    wrong = []
    for right in (True, False):
        for k in (1, 2, 3):
            for d in np.arange(-0.6, 0.61, 0.2):
                wrong.append(ov(nut_asm(NX_OUT - 9.0 - S_P * k + float(d), right), half_asm(-180.0, right)))
    good = max(ov(nut_asm(NX_OUT - 9.0 - S_LEAD * k, right), half_asm(-180.0, right)) for right in (True, False) for k in (0, 1))
    rows.append(K.row("너트가 한 줄(4.5 mm) 어긋나게 끼워지지 않음: 네 줄 가운데 한 줄을 비워 두어 틀린 줄은 나사산이 막힘. 맞는 자리는 한 바퀴(18 mm)마다 하나",
                      min(wrong) > 1.0 and good <= 0.01,
                      f"한·두·세 줄 어긋난 자리에서 앞뒤로 0.6 mm 씩 옮겨 보아도 나사산이 {min(wrong):.1f} 세제곱 mm 넘게 겹쳐 못 들어감. 맞는 자리와 한 바퀴 뒤 자리는 겹침 {good:.4f}. 한 바퀴 어긋나면 두 너트가 18 mm 다르게 서 있어 눈으로 바로 보여요"))
    # 8 끝 멈춤·닫히는 틈
    e_in = NX_IN - _slide_until(lambda d: nut_asm(NX_IN, dx=-d), fr, 3.0)
    e_out = NX_OUT + _slide_until(lambda d: nut_asm(NX_OUT, dx=d), fr, 3.0)
    # (가) 레일 덩이를 뺀 모든 것(창 끝·기둥·옆벽·꼬치·앞 받침판·바깥 덩이)까지 가장 가까운 거리, 너트가 끝에서 끝까지 갈 때
    rails = mf.Manifold.batch_boolean([bx(-200, 200, *sorted((Y0 + s * (RB_IN - 0.05), Y0 + s * 60)), -1, 60) for s in (1, -1)]
                                         + [bx(-200, 200, *sorted((Y0 + s * (WIN_Y - 0.05), Y0 + s * 60)), -1, PL + 0.1) for s in (1, -1)], mf.OpType.Add)     # 너트가 가는 길과 나란한 면
    body = (fr - rails) + fplate_asm() + epin()
    core = bx(-200, 200, Y0 - FT_IN + 0.1, Y0 + FT_IN - 0.1, -1, 60)     # 너트 몸통과 팔(발은 (나)에서 봄)
    gmin, gat = 99.0, 0.0
    for k in range(13):
        x = e_in + (e_out - e_in) * k / 12
        g = float((nut_asm(x) ^ core).min_gap(body, 40.0))
        if g < gmin:
            gmin, gat = g, x
    # (나) 레일 쪽: 두 끝에서 너트를 손가락 자리만큼 더 밀어 보아 걸쇠 말고는 막는 것이 없음(좁아지는 틈이 걸쇠 홈 속뿐)
    nob = nut_asm(0.0) - mf.Manifold.batch_boolean([bx(-50, 50, *sorted((Y0 + s * (TAB_Y[0] - 0.1), Y0 + s * (TAB_Y[1] + 0.1))), 0, ZC + FT_Z[0] - 0.02) for s in (1, -1)], mf.OpType.Add)
    al = fr + fplate_asm() + epin() + movers(0.0)["wheel"] + movers(0.0)["worm"]
    more = max(ov(nob.translate((x, 0, 0)), al) for d in np.arange(0.0, FINGER_MIN + 0.01, 1.1) for x in (e_in - float(d), e_out + float(d)))
    # (다) 걸쇠 홈 입구에 손가락(지름 16)을 눌러도 걸쇠 앞면이 있는 깊이까지 못 들어감: 입구 폭은 단면에서 잼
    ln_ = LineString([(Y0 + RB_IN + 0.5, Z_FLOOR - 0.02), (Y0 + RW_IN - 0.5, Z_FLOOR - 0.02)]).difference(_xsec(fr, 60.0))
    slot_w = max(g.length for g in getattr(ln_, "geoms", [ln_]))
    dip = FINGER_D / 2 - math.sqrt((FINGER_D / 2) ** 2 - (slot_w / 2) ** 2)
    tab_gap = min(yf) * 2 * DEG * sum(TAB_Y)
    rows.append(K.row(f"너트가 멈추는 곳은 레일 바닥의 좁은 홈 속뿐이고(발 밑 걸쇠), 멈출 때까지 밖에서 닫히는 틈은 모두 {FINGER_MIN:g} mm 이상 남아 손가락이 안 끼임(창 끝·기둥·옆벽·레일 끝 모두 포함)",
                      gmin >= FINGER_MIN and more <= 0.01 and dip < 1.0 and e_out - e_in >= STROKE and tab_gap > 0.4,
                      f"너트 안쪽 면이 가운데에서 {e_in:.2f} ~ {e_out:.2f} mm 를 오가고(가는 거리 {e_out - e_in:.2f}) 걸쇠가 홈 끝에 막혀요. 그동안 너트 몸통·팔에서 레일 말고 가장 가까운 곳 {gmin:.1f} mm(너트 {gat:.0f} mm 자리). "
                      f"두 끝에서 걸쇠를 뺀 너트를 {FINGER_MIN:g} mm 더 밀어 보아도 막는 것이 없음(겹침 {more:.4f}): 발은 레일 바닥·벽과 나란히 가고 레일 끝은 트여 있어요. 걸쇠 홈 폭 {slot_w:.1f} mm 에는 손가락을 눌러도 {dip:.2f} mm 만 들어가요. "
                      f"너트가 조금 비틀릴 수 있어(두 걸쇠 자리에서 {tab_gap:.2f} mm) 한 걸쇠가 먼저 닿아도 다른 걸쇠가 마저 닿아요"))
    # 9 헛도는 양
    idle, pt, raw = lost_motion()
    rows.append(K.row("돌리는 방향을 바꿀 때 헛도는 양(실제 입체로 잼): 학생 글에 적은 값과 같음", f"{idle / 360:.1f}바퀴쯤" in GUIDE["note"],
                      f"손잡이로 쳐서 모두 {idle:.0f}도({idle / 360:.1f}바퀴): 웜과 휠 이 틈 {pt['mesh']:.0f}, 웜이 앞뒤로 노는 {raw['ax']:.2f} mm {pt['axial']:.0f}, 육각 틈 {pt['hexa']:.0f}, 휠과 반 축 납작한 목 {pt['key']:.0f}, "
                      f"너트 나사 틈 {raw['nt']:.2f} mm {pt['thread']:.0f}, 너트 팔이 홈에서 노는 {pt['roll']:.0f}, 반 축이 옆으로 노는 {raw['sh']:.2f} mm {pt['shaft']:.0f}도"))
    # 10 겹침
    w10, at10 = 0.0, ""
    for k in range(8):
        th = THETA_IN * k / 7 + 37.0 * (k % 7)
        mv = movers(th)
        nm = list(mv)
        for i, a in enumerate(nm):
            for b, m in [(b_, mv[b_]) for b_ in nm[i + 1:]] + list(S.items()):
                v = ov(mv[a], m)
                if v > w10:
                    w10, at10 = v, f"{KO[a]} — {KO[b]}, 웜 {th:.0f}도"
    for a, b in ((S["fplate"], fr), (S["epinR"], fr), (S["epinL"], fr), (fr, S["board"])) + tuple((S[f"sk{i}"], fr) for i in range(4)):
        w10 = max(w10, ov(a, b))
    rows.append(K.row("부품 겹침 0: 너트가 끝에서 끝까지 가는 8자세에서 모든 부품 짝과 틀·꼬치", w10 <= 0.01, f"가장 큰 겹침 {w10:.4f} 세제곱 mm {at10}".rstrip()))
    # 11 조립 길
    pw, pat = 0.0, ""

    def chk(ms, oth, what):
        nonlocal pw, pat
        for m in ms:
            for o in oth:
                v = ov(m, o)
                if v > pw:
                    pw, pat = v, what
    W0, H0 = wheel_asm(0.0), half_asm(0.0)
    for right in (True, False):
        chk([nut_asm(NX_OUT, right, dz=z) for z in (-0.2, 0, 2, 4, 6, 10, 20, 30)], [fr], "너트를 앞에서 레일에 얹을 때")
        chk([nut_asm(x, right) for x in (50, 57, 64, NX_OUT)], [fr], "너트를 바깥으로 밀 때")
        chk([half_asm(-360.0 * d / S_LEAD, right, dx=d) for d in (106, 95, 85, 70, 55, 40, 30, 20, 16, 13)], [fr, nut_asm(NX_OUT, right), W0], "반 축을 돌려 넣을 때")
        chk([half_asm(0.0, right, dx=d) for d in (12.0, 8.0, 4.0, 1.0)], [fr, W0], "반 축을 곧게 밀 때")
        chk([nut_asm(NX_OUT - 12.0 + d, right) for d in (12.0, 8.0, 4.0, 1.0)], [fr], "반 축과 함께 너트가 올 때")
        chk([epin(right, dy) for dy in (0.5, 6, 12, 20.1)] + [epin(right, 20.1).translate((0, 0, z)) for z in (3, 8, 15)], [fr, half_asm(0.0, right), nut_asm(NX_OUT - 12.0, right)], "끝 멈춤 꼬치를 꽂을 때")
    chk([W0.translate((0, 0, z)) for z in (0.5, 2, 5, 10, 16, 24, 34)], [fr], "휠을 앞에서 넣을 때")
    chk([worm_asm(0.0, dy=y) for y in (0.05, 0.4, 1, 2, 3, 5, 9, 16, 28)], [fr, W0, H0], "웜을 위에서 내릴 때")
    chk([fplate_asm().translate((0, y, 0)) for y in (0.05, 2, 8, 16, 26)], [fr, W0, worm_asm(0.0)], "앞 받침판을 위에서 넣을 때")
    chk([crank_asm(0.0, dz=z) for z in (0.05, 1, 4, 9, 16, 24, 33)], [fr, W0, worm_asm(0.0), fplate_asm()], "손잡이 축을 앞에서 넣을 때")
    chk([wpin_asm(90.0, dy=y) for y in (0.5, 4, 9, 16, 24)], [fr, worm_asm(90.0), crank_asm(90.0), fplate_asm()], "축 멈춤 꼬치를 위에서 넣을 때")
    chk([knob_skewer(0.0, dz=z) for z in (0.5, 5, 12)], [crank_asm(0.0)], "손잡이 꼬치를 꽂을 때")
    chk([skewer_z(*K.hole(h), SK_FIX, -d) for h in HOLE_FIX for d in (0.5, 4, 9)], [fr], "틀 꼬치를 뒤에서 넣을 때")
    rows.append(K.row("조립 길(입체): 너트를 앞에서 레일에 얹기, 휠을 앞에서, 반 축을 너트에 돌려 넣고 곧게 밀기, 웜·앞 받침판을 위에서, 손잡이 축을 앞에서, 꼬치들", pw <= 0.01,
                      f"길마다 여러 곳에서 재어 가장 큰 겹침 {pw:.4f} 세제곱 mm {pat if pw > 1e-4 else ''}".rstrip()))
    # 12 틈
    mv = movers(-1000.0)
    ga = {"손잡이 팔과 앞 받침판": min(gap(crank_asm(t), fplate_asm() + fr) for t in range(0, 360, 60)),
          "휠과 앞 받침판": gap(mv["wheel"], fplate_asm()), "휠과 틀": min(gap(wheel_asm(t), fr) for t in (0.0, 8.0, 16.0)), "휠 이끝과 뒤판": gap(mv["wheel"], S["board"]), "웜과 옆벽": gap(worm_asm(0.0, dy=0.0) ^ bx(-50, 50, YW, 200, Z_BOSS + 1, Z_FP0 - 1), fr),
          "웜과 나사 축": gap(mv["worm"], mv["halfR"]), "너트 몸통과 뒤판": gap(mv["nutR"], S["board"]), "너트와 안쪽 기둥(가장 모였을 때)": gap(nut_asm(NX_IN), fr ^ bx(IP_X[0] - 1, IP_X[1] + 1, 0, 200, PL + 0.1, 60), 20.0)}
    rows.append(K.row("움직이는 부품과 다른 부품 사이 틈 0.2 mm 이상(실제 입체로 잼)", min(ga.values()) >= 0.2 - 1e-3, ", ".join(f"{k} {v:.2f}" for k, v in ga.items()) + " mm"))
    # 13 손가락
    fd, fw = 99.0, ""
    for x_th in (0.0, THETA_IN):
        mv = movers(x_th)
        oth = [(k, m) for k, m in mv.items() if k not in ("crank", "knob", "worm", "wpin", "wheel")] + list(S.items()) + [("worm", mv["worm"]), ("wheel", mv["wheel"])]
        for k in range(36):
            fg = finger_z(10.0 * k)
            for nm, m in oth:
                if _bb_lb(fg, m) < min(fd, 40.0):
                    d = float(fg.min_gap(m, 40.0))
                    if d < fd:
                        fd, fw = d, f"{KO[nm]}(손잡이 {10 * k}도)"
    tip = KNOB_Z0 + KNOB_LEN
    rows.append(K.row(f"손잡이: 꼬치가 축에서 18 mm 이상, 8 mm 이상 물림, 끝은 뒤판 앞 60 mm 이내, 손가락(지름 16 원기둥이 꼬치 끝 15 mm 를 감쌈)이 다른 부품·뒤판·바닥판에서 {FINGER_MIN:g} mm 이상",
                      KNOB_R >= 18 and CR_Z1 - KNOB_Z0 >= 8 and tip <= 60.0 and fd >= FINGER_MIN,
                      f"축에서 {KNOB_R:g} mm, 꼬치 {KNOB_LEN} mm 중 {CR_Z1 - KNOB_Z0:.1f} mm 물림, 끝은 뒤판 앞 {tip:.1f} mm. 손잡이 한 바퀴 36자세, 너트가 양 끝일 때 가장 가까운 것 {fw}까지 {fd:.2f} mm"))
    # 14 꼬치
    ok14 = all(s["len"] % 5 == 0 and s["len"] >= 15 for s in SKEWERS)
    out = EP_PIN_Y0 + EP_PIN_LEN - (Y0 + EP_YT)
    rows.append(K.row("꼬치 길이(5 mm 단위, 15 mm 이상)·물림", ok14 and SK_FIX - K.BOARD_T >= 8 and 4 <= out <= 8 and HEX_A / 2 + C_HEX + 1.0 < PIN_W_LEN / 2 < RW_ROOT - 1.0,
                      f"틀 고정 {SK_FIX} mm: 뒤판 {K.BOARD_T:g}, 틀 속 {SK_FIX - K.BOARD_T:g}(막힌 구멍이라 뒤로 빠지지 않는 한 그대로). 끝 멈춤 {EP_PIN_LEN} mm: 기둥 위로 {out:g} mm 나와 손으로 뽑을 수 있음. "
                      f"축 멈춤 {PIN_W_LEN} mm: 웜 가운데에서 {PIN_W_LEN / 2:g} mm 씩 — 웜 속 육각 구멍({HEX_A / 2 + C_HEX:.1f})보다 밖, 나사산 골({RW_ROOT:g})보다 안이라 휠 이에 안 닿음"))
    # 15 살 두께
    wl = {}
    for nm, m, zs in (("틀", fr, (2.0, 6.0, 9.2, 10.5, 13.0, ZC, 19.0, 23.0, 27.0, 29.5)), ("앞 받침판", fplate_asm(), (26.0, 28.5, 31.0)),
                      ("손잡이 축", crank_local(), (3.0, 12.0, 28.0, 34.0, 40.0)), ("휠", wheel_L(), (-12.0, -6.0, 0.0, 3.5, 10.0))):
        for z in zs:
            v = K.min_wall(K.D.man_slice(m, z))
            if v is not None:
                wl[f"{nm} 높이 {z:g}"] = v
    for nm, m, xs in (("너트", nut_R().translate((-NX_OUT, 0, 0)), (1.0, 7.0, 12.0)), ("웜", worm_local(), (-8.0, 0.0, 8.0)), ("반 축", half_R(), (6.0, 20.0, 60.0, 100.0)),
                      ("틀", fr, (17.0, 30.0, 60.0, 85.0, 100.0, EP_PIN_X)), ("앞 받침판", fplate_asm(), (0.0, 10.0))):
        for x in xs:
            v = K.min_wall(_xsec(m, x))
            if v is not None:
                wl[f"{nm} 가로 {x:g}"] = v
    wl["손잡이 구멍 바닥"], wl["손잡이 구멍 둘레"] = KNOB_Z0 - CR_Z0, PAD_R - K.FIT_D / 2
    wk = min(wl, key=wl.get)
    rows.append(K.row("살 두께 2 mm 이상", wl[wk] >= K.MIN_WALL - 1e-6, f"가장 얇은 곳 {wl[wk]:.2f} mm({wk}). {len(wl)}곳을 잘라 잼"))
    tg = [w for h in (-3.5, 0.0, 3.5) for w in _arc_widths(K.D.man_slice(gear_teeth(), h), min(RG_TIP - 0.1, RG_TIP - 0.6))]
    rows.append(K.row("휠 이끝 두께 0.8 mm 이상, 웜 이끝·너트 나사산 끝 두께", min(tg) >= 0.8,
                      f"휠 이끝 {min(tg):.2f}~{max(tg):.2f} mm, 나사산 끝 폭 {S_MID - (RC - RK_S) * math.tan(S_FL * DEG):.2f} mm(세 줄이 너트 길이 전체에 걸쳐 함께 물림)"))
    # 16 서포트·물샐틈
    rep, ok16, wt = [], True, True
    for p in PARTS:
        m = p["make"]()
        a, at = overhang_layers(m)
        b = m.bounding_box()
        ok16 &= a < 30.0 and len(m.decompose()) == 1 and abs(b[2]) < 1e-6 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6
        wt &= _watertight(m)
        rep.append(f"{p['label'].split('(')[0]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑음(위층이 45도보다 더 밖으로 나간 넓이가 층마다 30 제곱 mm 아래), 한 덩어리, 출력판 안", ok16, "층마다 가장 큰 넓이(제곱 mm): " + ", ".join(rep)))
    rows.append(K.row("STL 이 물샐틈없음(저장했다 다시 읽음)", wt, f"부품 {len(PARTS)}가지 모두 확인" if wt else "구멍 있음"))
    # 17 힘
    for mu in MUS:
        o, d = forced(mu)
        rows.append(K.row(f"너트가 막힌 채 손잡이를 10 N 으로 억지로 돌릴 때 힘이 지나가는 길의 응력(마찰 {mu:g}): 층 사이 {SIG_LAYER:g}, 층과 나란히 {SIG_IN:g}, 꼬치 {SIG_SK:g} 아래",
                          all(v < lim for v, lim in o.values()),
                          f"웜이 휠 이를 미는 힘 {d['Fa']:.0f} N, 나사 축을 돌리는 힘 {d['Tw']:.0f}(N 곱하기 mm), 너트 하나가 다 받으면 홈 끝을 미는 힘 {d['stop']:.0f} N. 나사산 마찰만 빼고 다른 마찰은 없다고 보아 크게 침. "
                          + ", ".join(f"{k} {v:.1f}(한계 {lim:g})" for k, (v, lim) in o.items())))
    # 18 손잡이를 옆으로
    T_peg, a_peg = peg_worst()
    zs = math.pi * K.SKEWER_D ** 3 / 32
    s_sk = PUSH_N * (tip - CR_Z1) / zs
    s_arm = PUSH_N * math.hypot(tip - (CR_Z0 + CR_Z1) / 2, KNOB_R - HUB_R) / min(CR_W * (CR_Z1 - CR_Z0) ** 2 / 6, (CR_Z1 - CR_Z0) * CR_W ** 2 / 6)
    s_j = PUSH_N * (tip - Z_FP1) / _modulus(K.D.man_slice(crank_local(), Z_FP1))
    rows.append(K.row(f"손잡이 꼬치 끝을 10 N 으로 어느 쪽으로 밀거나 당겨도: 틀 고정 꼬치 하나가 뽑히는 힘 {PEG_LIM:g} N 아래, 손잡이 꼬치·팔·축 응력",
                      T_peg < PEG_LIM and s_sk < SIG_SK and s_arm < SIG_IN and s_j < SIG_LAYER,
                      f"가장 많이 받는 꼬치 {T_peg:.1f} N(손잡이 {a_peg:g}도, 손잡이 8자리 곱하기 10방향). 손잡이 꼬치 굽힘 {s_sk:.1f}(한계 {SIG_SK:g}), 팔 {s_arm:.1f}(한계 {SIG_IN:g}), 앞 받침판 앞의 축(층을 가로지름) {s_j:.1f}(한계 {SIG_LAYER:g})"))
    # 19 물림 자리 끼임
    pf = {mu: rim_pinch(mu) for mu in MUS}
    rows.append(K.row(f"웜과 휠이 물리는 곳에 손가락이 끼었을 때(손잡이 10 N): 휠 이끝이 미는 힘 {PINCH_LIM:g} N 아래(마찰 {'·'.join(f'{m:g}' for m in MUS)})", max(pf.values()) < PINCH_LIM,
                      ", ".join(f"마찰 {m:g} 이면 {v:.1f} N" for m, v in pf.items()) + ". 웜 나사산, 웜 끝 면이 받침판을 문지르는 곳, 휠이 도는 구멍의 마찰을 침"))
    # 20 빠지지 않음
    p1 = _slide_until(lambda d: crank_asm(0.0, dz=d), wpin_asm(0.0), 3.0)
    p2 = _slide_until(lambda d: worm_asm(0.0, dz=d), fplate_asm(), 3.0)
    p3 = _slide_until(lambda d: half_asm(0.0, dx=d), epin(), 3.0)
    p4 = _slide_until(lambda d: fplate_asm().translate((0, d, 0)), crank_asm(0.0), 3.0)
    rows.append(K.row("빠지지 않음: 손잡이 축은 꼬치로 웜에, 웜은 앞 받침판에, 앞 받침판은 손잡이 축에, 반 축은 끝 멈춤 꼬치에 걸림(밀어서 실제 입체로 잼)",
                      max(p1, p2, p3, p4) < 0.7 and p1 + p2 < CR_Z0 + 0.5, f"손잡이 축을 앞으로 당기면 {p1:.2f} mm 뒤 꼬치에, 웜은 {p2:.2f} mm 뒤 받침판에, 반 축은 바깥으로 {p3:.2f} mm 뒤 꼬치에, 앞 받침판은 위로 {p4:.2f} mm 뒤 축에 닿아요"))
    # 21 거꾸로
    an = math.atan(math.tan(A_L) * math.cos(LEAD))
    mb = math.tan(LEAD) * math.cos(an)
    rows.append(K.row("너트를 손으로 밀어도 축이 거꾸로 돌지 않음(웜이 잠김)", mb < min(MUS) / 1.5, f"휠이 웜을 돌리려면 마찰 계수가 {mb:.3f} 보다 작아야 해요. 출력한 플라스틱은 0.2 넘어요"))
    # 22 무대 안·글
    b = fr.bounding_box()
    rows.append(K.row("무대 안", b[0] > K.BOARD_X[0] and b[3] < K.BOARD_X[1] and b[1] > K.BASE_TOP + 2 and b[4] < K.BOARD_Y[1] and YW - KNOB_R - FINGER_D / 2 - K.BASE_TOP > 13.2,
                      f"틀 가로 {b[0]:g}~{b[3]:g}, 높이 {b[1]:g}~{b[4]:g}(책상에서), 바닥판 윗면 {K.BASE_TOP:g}"))
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    bad = [t for t in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "뉴턴", "MPa", "{") if any(t in x for x in texts)]
    need_ = {}
    for s in SKEWERS:
        need_[s["len"]] = need_.get(s["len"], 0) + s["count"]
    ok_cut = all(f"{ln} mm {n}개" in GUIDE["steps"][0] for ln, n in need_.items())
    rows.append(K.row("학생 글: 기호 없음, 꼬치 자르기 글이 꼬치 목록과 같음, 단계 5~9개", not bad and ok_cut and 5 <= len(GUIDE["steps"]) <= 9, ("기호 없음" if not bad else f"기호 있음: {bad}") + ". 자르기: " + _cut_text() + f". 단계 {len(GUIDE['steps'])}개"))
    return rows


# 학생 글의 헛도는 양은 실제 입체로 잰 값으로 채운다
GUIDE["note"] = GUIDE["note"].replace("{IDLE}", f"{lost_motion()[0] / 360:.1f}")


# ═════════════════ 그림 ═════════════════
TH0 = 90.0 - 3600.0                # 그림의 웜 각: 너트는 5단계를 막 끝낸 자리(가운데에서 58.7 mm), 손잡이는 왼쪽으로 누워 축 멈춤 꼬치가 똑바로 섬
NX = nut_x(TH0)


def _front(m):
    return K.D.man_plan(m).buffer(0.03, 4).buffer(-0.03, 4)


def _yzview(m):
    """오른쪽 옆에서 본 모습(가로 = 앞뒤 z, 세로 = y)"""
    return K.D.man_project(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


@lru_cache(None)
def _views():
    items = [(k, v) for k, v in list(statics().items()) + list(movers(TH0).items()) if k not in ("board", "base")]
    return {k: _front(v) for k, v in items}, {k: _yzview(v) for k, v in items}


SKC = ("#d9b47a", "#6b4f2a")


def draw_assembly():
    fr, sd = _views()
    f = K.Fig(1180, 640)
    f.text(20, 28, f"{NO:03d} {NAME} — 조립한 모습", "h", "start", px=True)
    f.text(20, 48, "주황 빗금 = 출력 부품(너트·웜 휠은 진한 빗금), 갈색 = 꼬치. 왼쪽은 앞에서, 오른쪽은 오른쪽 옆에서 본 모습이에요.", "s", "start", px=True)
    f.at(400, 520, 3.0)
    f.text(400, 72, "앞에서 본 모습", "t", px=True)
    f.board(cols=("A", "U"), rows=(1, 11))
    for k, hp in (("frame", None), ("halfL", None), ("halfR", None), ("wheel", "hp2"),
                  ("nutL", "hp2"), ("nutR", "hp2"), ("worm", None), ("fplate", None), ("crank", None)):
        f.printed(fr[k], 1.0, *((hp,) if hp else ()))
    for k in ("epinL", "epinR", "knob"):
        f.path(fr[k], *SKC, 1.0)
    f.path(box(-115.5, 109.8, -108.5, 114), "#ffffff", "none", 0)            # 틀에 반쯤 덮인 줄 번호를 지우고 틀 왼쪽에 다시 씀
    for j in range(1, 11):
        f.text(-119, 20 + 10 * (j - 1) - 1.2, str(j), "n")
    for h in HOLE_FIX:
        x, y = K.hole(h)
        f.text(x, y + 5, h, "hn")
    f.arc_arrow(0, YW, KNOB_R + 7, 150, 30)
    f.line(NX + NUT_L, Y0 - 14, NX - 4, Y0 - 14, "arr", False, True)
    f.line(-NX - NUT_L, Y0 - 14, -NX + 4, Y0 - 14, "arr", False, True)
    fb, wb = fr["fplate"].bounds, fr["wheel"].bounds
    nlb, nrb = fr["nutL"].bounds, fr["nutR"].bounds
    epb = fr["epinR"].bounds
    f.label(nlb[0] + 5, nlb[3] - 3, -112, 138, "왼쪽 너트(오른나사)", "start", "s")
    f.label(fb[0] + 2, fb[3] - 2, -66, 138, "앞 받침판(뒤에 웜)", "start", "s")
    f.label(-2, YW + 3, -18, 138, "손잡이", "start", "s")
    f.label(nrb[2] - 5, nrb[3] - 3, 26, 138, "오른쪽 너트(왼나사)", "start", "s")
    f.label(epb[2] - 2, epb[3] - 2, 78, 138, "끝 멈춤 꼬치", "start", "s")
    f.label(-86, Y0, -108, 2, "왼쪽 반 축", "start", "s")
    f.label((nlb[0] + nlb[2]) / 2, nlb[1] + 2, -72, 2, "레일(너트의 긴 발이 미끄러지는 길)", "start", "s")
    f.label((wb[0] + wb[2]) / 2, wb[1] + 3, 4, 2, "웜 휠", "start", "s")
    f.label(86, Y0, 66, 2, "오른쪽 반 축", "start", "s")
    f.at(850, 520, 3.0)
    f.text(960, 72, "오른쪽에서 본 모습 (왼쪽이 뒤판)", "t", px=True)
    f.path(box(-K.BOARD_T, 8, 0, 118), "#e8d3b0", "#9a7b4f", 1.2)
    for k, hp in (("frame", None), ("halfR", None), ("nutR", "hp2"), ("wheel", "hp2"),
                  ("worm", None), ("fplate", None), ("crank", None)):
        f.printed(sd[k], 1.0, *((hp,) if hp else ()))
    for k in ("knob", "epinR"):
        f.path(sd[k], *SKC, 1.0)
    f.line(-3, YW, 64, YW, "dim", extra=' stroke-dasharray="5 3" stroke="#2563eb"')
    X, Y = f.xy(ZC, Y0)
    f.raw(f'<circle cx="{X:.1f}" cy="{Y:.1f}" r="3.5" fill="#2563eb"/>')
    f.dimension(0, 4, KNOB_Z0 + KNOB_LEN, 4, f"{KNOB_Z0 + KNOB_LEN:.1f}", off=(0, -6))
    f.dimension(-12, Y0, -12, YW, f"{CD:g}", off=(-18, 4))
    skb, whb = sd["knob"].bounds, sd["wheel"].bounds
    ntb = sd["nutR"].bounds
    f.label(skb[2], (skb[1] + skb[3]) / 2, 68, 112, "손잡이 꼬치", "start", "s")
    f.label(56, YW, 68, 100, "웜 축(파란 점선)", "start", "s")
    f.label(ZC + 2, Y0, 68, 58, "나사 축(파란 점)", "start", "s")
    f.label(whb[2], (whb[1] + whb[3]) / 2, 68, 46, "웜 휠", "start", "s")
    f.label((ntb[0] + ntb[2]) / 2 + 3, ntb[1] + 6, 68, 34, "너트", "start", "s")
    lines = [f"꼬치: {_cut_text()}. 멈춤 고리는 쓰지 않아요.",
             "손잡이를 앞에서 보아 시계 방향으로 돌리면 두 너트가 가운데로 모이고, 반대로 돌리면 벌어져요.",
             f"웜 {NG}바퀴에 웜 휠과 나사 축이 한 바퀴, 두 너트는 저마다 {S_LEAD:g} mm 움직여요."]
    for i, ln in enumerate(lines):
        f.text(20, 572 + 20 * i, ln, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립")


def draw_parts():
    f = K.Fig(1100, 935)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm)", "h", "start", px=True)

    def title(x, y, t):
        f.text(x, y, t, "t", "middle", px=True)

    # 웜
    f.at(110, 195, 4)
    title(110, 75, "웜 옆에서 (1개)")
    f.printed(_front(worm_local()), 0.95, "hp2")
    f.dimension(-WL, -RW_TIP - 3, WL, -RW_TIP - 3, f"{2 * WL:g}", off=(0, 14))
    f.text(0, RW_TIP + 3, f"바깥 지름 {2 * RW_TIP:.1f}, 한 바퀴에 6.28", "s")

    # 웜 휠 앞
    f.at(300, 195, 3.2)
    title(300, 75, "웜 휠 앞에서 (1개)")
    f.printed(_front(wheel_L()))
    f.text(0, RG_TIP + 3, f"이 {NG}개, 이끝 지름 {2 * RG_TIP:.1f}", "s")

    # 웜 휠 옆
    f.at(480, 195, 3.2)
    title(480, 75, "웜 휠 옆에서")
    f.printed(_yzview(wheel_L()))
    f.dimension(-HUB_L, -RG_TIP - 3, HUB_L, -RG_TIP - 3, f"{2 * HUB_L:g}", off=(0, 14))

    # 너트 (축 방향에서 본 모습)
    f.at(700, 195, 2.6)
    title(700, 75, "너트 옆에서 (오른나사·왼나사 각 1개)")
    f.printed(_front(tf(nut_R(), [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]])))
    f.dimension(-FT_OUT, -NUT_R - 4, FT_OUT, -NUT_R - 4, f"{2 * FT_OUT:g}", off=(0, 14))
    f.text(0, NUT_R + 4, f"너트 길이 {NUT_L:g}", "s")

    # 앞 받침판 (중앙에 맞춰서)
    plate_cy = (FP_Y[0] + FP_Y[1]) / 2
    f.at(930, 195, 3)
    title(930, 75, "앞 받침판 (1개)")
    f.printed(affinity.translate(_front(fplate_asm()), 0, -plate_cy))

    # 반 축
    f.at(40, 450, 3.2)
    title(208, 330, "반 축 (오른나사·왼나사 각 1개, 이 그림은 왼나사)")
    f.printed(_front(half_R()))
    f.dimension(SX0, -RC - 3, SX1, -RC - 3, f"{SX1 - SX0:g}", off=(0, 14))
    f.text((SX0 + SX1) / 2, RC + 3, "네 줄 나사, 한 바퀴에 18 mm", "s")

    # 손잡이 축 옆
    f.at(470, 425, 3)
    title(535, 330, "손잡이 축 옆에서 (1개)")
    f.printed(_yzview(crank_local()))
    f.dimension(Z_BACK, _yzview(crank_local()).bounds[1] - 3, CR_Z1, _yzview(crank_local()).bounds[1] - 3, f"{CR_Z1 - Z_BACK:g}", off=(0, 14))

    # 손잡이 축 앞
    f.at(740, 425, 3)
    title(740, 330, "손잡이 축 앞에서")
    f.printed(_front(crank_local()))

    # 너트 앞
    f.at(850, 439, 1.9)
    title(935, 330, "오른쪽 너트 앞에서")
    f.printed(_front(nut_R().translate((-NX_OUT, 0, 0))), 0.95)
    f.dimension(0, -FT_OUT - 3, FT_L, -FT_OUT - 3, f"{FT_L:g}", off=(0, 14))
    f.text(FT_L + 4, FT_OUT - 5, "긴 발(밑에 걸쇠)", "s", "start")

    # 틀 (중앙에 맞춰서)
    fr_lo = Y0 - RB_OUT
    fr_hi = Y0 + RB_OUT
    fr_cy = (fr_lo + fr_hi) / 2
    fr_hh = (fr_hi - fr_lo) / 2
    f.at(550, 725, 2.85)
    title(550, 570, "틀 앞에서 (1개)")
    f.printed(affinity.translate(_front(frame_asm()), 0, -fr_cy))
    f.dimension(-RAIL_X1, -fr_hh - 4, RAIL_X1, -fr_hh - 4, f"{2 * RAIL_X1:g}", off=(0, 14))
    for h in HOLE_FIX:
        x, y = K.hole(h)
        f.text(x, y - fr_cy - 1.5, h, "hn")

    f.text(30, 908, f"꼬치 자르기(지름 5 mm 대나무 꼬치): {_cut_text()}. 더 살 것: 없음.", "s", "start", px=True)
    f.text(30, 926, "모두 서포트 없이 뽑아요. 웜은 세워서, 반 축은 눕혀서, 나머지는 넓은 면을 바닥에 놓아요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품")


def draw_steps():
    fr, _ = _views()
    base = box(-107, 5.5, 107, K.BASE_TOP)
    fix = list(HOLE_FIX)
    fm, wh = fr["frame"], fr["wheel"]
    nl, nr, hl, hr = fr["nutL"], fr["nutR"], fr["halfL"], fr["halfR"]
    el, er, wm, fp, ck, kn, wp = fr["epinL"], fr["epinR"], fr["worm"], fr["fplate"], fr["crank"], fr["knob"], fr["wpin"]
    o1 = [base, fm]
    nl0, nr0 = _front(nut_asm(NX_OUT, False)), _front(nut_asm(NX_OUT))
    o2 = o1 + [nl, nr]
    o3 = o2 + [hl, wh]
    o4 = o3 + [hr, el, er]
    o5 = o4 + [wm, fp]
    y = Y0 - 20
    steps = [
        dict(cap=f"꼬치를 잘라요: {_cut_text()}.", old=[base]),
        dict(cap=f"틀을 뒤판에 대고 {SK_FIX} mm 꼬치 4개를 {'·'.join(fix)} 로 뒤에서 넣어요.", new=[fm], old=[base], sk=fix,
             stack=[("뒤판", K.BOARD_T, "board"), (f"틀 속 {SK_FIX - K.BOARD_T:g} mm", SK_FIX - K.BOARD_T, "new")], stack_title=f"{SK_FIX} mm 꼬치가 들어가는 깊이(왼쪽이 뒤)", rod=False),
        dict(cap="무대를 뒤로 눕히고 두 너트를 레일에 얹어 바깥쪽 끝까지 밀어요. 점 구멍 있는 것이 왼쪽이에요.", new=[nl0, nr0], old=o1, sk_old=fix, arrows=[(-60, Y0 + 15, -76, Y0 + 15), (60, Y0 + 15, 76, Y0 + 15)]),
        dict(cap="휠을 가운데 놓고, 점 구멍 있는 반 축을 왼쪽에서 너트에 돌려 넣은 뒤 휠 속으로 곧게 밀어요.", new=[wh, hl], old=o2, sk_old=fix, arrows=[(-104, y, -70, y)]),
        dict(cap=f"오른쪽 반 축도 넣고 {EP_PIN_LEN} mm 꼬치 2개를 양 끝 기둥 위에 꽂아요.", new=[hr, el, er], old=o3, sk_old=fix, arrows=[(104, y, 70, y)]),
        dict(cap="무대를 다시 세워요. 웜을 위에서 내려 휠에 물리고, 앞 받침판을 옆벽 홈에 위에서 밀어 넣어요.", new=[wm, fp], old=o4, sk_old=fix, arrows=[(0, 124, 0, 104)]),
        dict(cap=f"손잡이 축을 앞에서 넣고 왼쪽으로 눕혀, {PIN_W_LEN} mm 꼬치를 위에서 웜과 축의 구멍에 꿰어요.", new=[ck, affinity.translate(wp, 0, 24)], arrows=[(6, 118, 6, 102)], old=o5, sk_old=fix,
             stack=[("뒤 받침", Z_BOSS, "old"), ("웜", 2 * WL, "old"), ("앞 받침판", Z_FP1 - Z_FP0, "old"), ("", CR_Z0 - Z_FP1, "gap"), ("손잡이 팔", CR_Z1 - CR_Z0, "new")],
             stack_title="손잡이 축 옆모습(왼쪽 뒤판, 오른쪽 앞)", rod=False),
        dict(cap=f"{KNOB_LEN} mm 꼬치를 손잡이 팔 구멍에 꽂아요.", new=[kn], old=o5 + [ck], sk_old=fix),
        dict(cap="시계 방향으로 돌리면 두 너트가 모이고, 반대로 돌리면 벌어져요.", old=o5 + [ck, kn], sk_old=fix,
             spin=[(0, YW, KNOB_R + 9, 150, 30)], arrows=[(NX + NUT_L, y, NX - 8, y), (-NX - NUT_L, y, -NX + 8, y)]),
    ]
    assert len(steps) == len(GUIDE["steps"])
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("A", "U"), rows=(1, 11), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. 글은 GUIDE 단계 그대로. solid = 조립 좌표(뒤판 앞면 z = 0)"""
    VIEW[0] = True                                          # 웜 나사산을 격자 한 장으로(그림용)
    for fn in (worm_teeth, worm_local):
        fn.cache_clear()
    S, mv, T = statics(), movers(TH0), GUIDE["steps"]

    def pr(name, key, d=None):
        return dict(kind="print", file=f"151-{name}.stl", solid=(d or mv)[key])

    def sk(ln, solid, **kw):
        return dict(kind="skewer", len=ln, solid=solid, **kw)
    return dict(
        turn=0, view=dict(az=20, el=44, zoom=1.1, dy=0.06),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[pr("frame", "frame", S)] + [sk(SK_FIX, S[f"sk{i}"], at=h) for i, h in enumerate(HOLE_FIX)]),
            dict(text=T[2], add=[pr("nut-left", "nutL"), pr("nut-right", "nutR")]),
            dict(text=T[3], add=[pr("wheel", "wheel"), pr("screw-left", "halfL")]),
            dict(text=T[4], add=[pr("screw-right", "halfR"), sk(EP_PIN_LEN, S["epinL"]), sk(EP_PIN_LEN, S["epinR"])]),
            dict(text=T[5], add=[pr("worm", "worm"), pr("front-plate", "fplate", S)]),
            dict(text=T[6], add=[pr("crank", "crank"), sk(PIN_W_LEN, mv["wpin"])]),
            dict(text=T[7], add=[sk(KNOB_LEN, mv["knob"])]),
            dict(text=T[8], add=[]),
        ])
