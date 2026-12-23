# 174 목수의 작업대 죔쇠 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m174.ts, 키트 kit/k174.ts(K174·clamp174), 설계표 docs/mm507-sheets/174.md.
# 원문: Carpenters' bench-clamp. By pushing the clamp between the jaws they are made to turn on the screws and clamp the sides.
#
# 원본(모델 × 50 mm) 그대로: 턱 윤곽(판화 px), 두 축이 막대 가운데 줄에서 위아래로 31, 막대 폭 19·끝 모따기 3.5, 턱이 벌어지는 각 5.7도(0.1 rad), 꼬리가 앞뒤 층으로 엇갈려 X 로 교차.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 전체를 왼쪽 22.5·위로 5 옮김, 막대 끝 가운데에 앞코(손가락이 꼬리와 막대 끝 사이에 물리지 않게), 막대 밑에 아래가 넓은 등줄기와 작업대 홈, 막대를 길게 하고 끝에 손잡이 꼬치, 막대가 빠지는 거리 41 -> 28,
#   나사 대신 받침과 한 몸인 기둥(귀 둘), 벌어짐을 막는 기둥 둘, 턱의 가벼운 쪽을 얇게(제 무게로 벌어지게).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z -6~0). 조립 입체는 모두 이 좌표.
# 턱 각 dl(도): 0 = 막대를 문 각, + = 벌어짐(위 턱 반시계, 아래 턱 시계). 막대 자리 s(mm): 0 = 꽉 문 자리, + = 오른쪽으로 뺀 거리.
# 앞뒤(z) 쌓기: 받침판 0~7 · 홈 난 작업대 0~12.2 · 턱 14.4~29.2(꼬리는 위 턱 뒤층 14.4~19.6, 아래 턱 앞층 24~29.2) · 막대 4.4~28 · 귀 끝 40.2 · 손잡이 꼬치 높이 21.5
import io
import itertools
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 174
NAME = "목수의 작업대 죔쇠"
MODEL = "m174"
DEG = math.pi / 180
U_ = K.UNIT

# ═════════════════ 원본 값(kit/k174.ts K174 × 50) ═════════════════
PD, HB, CHAM = 0.62 * U_, 0.19 * U_, 0.07 * U_           # 축과 막대 가운데 줄 31, 막대 반폭 9.5, 끝 모따기 3.5
OPEN = 0.1 / DEG                                         # 막대를 뺐을 때 턱이 벌어지는 각 5.73도
M_EXTRA = 0.55 * U_                                      # 원본에서 꼬리에 닿는 자리보다 더 빠지는 거리 27.5
RAW = [(22, 273), (16, 262), (21, 248), (33, 230), (50, 208), (75, 184), (108, 160), (150, 138), (200, 121), (250, 110), (300, 106), (335, 109), (362, 121), (380, 141),
       (387, 165), (382, 190), (369, 206), (351, 214), (339, 211), (333, 199), (326, 187), (315, 181), (303, 185), (294, 195), (275, 202), (240, 199), (200, 197), (160, 200),
       (125, 206), (100, 215), (70, 226), (50, 240), (38, 255), (31, 269)]   # 위 턱 윤곽(판화 px, 닫힘 자세)
PXS = 0.0075 * U_

CX, CY = -30.0, 90.0                                     # 두 축의 가로 자리, 막대 가운데 줄(원본 -7.5, 85)
AU, AL = (CX, CY + PD), (CX, CY - PD)

# ═════════════════ 앞뒤(z)·치수 ═════════════════
T = 7.0
ZS = 12.2                                                # 작업대(홈 난 턱) 윗면
JZ = (14.4, 29.2)                                        # 턱
TT = 5.2                                                 # 꼬리·얇은 쪽 두께
ZU, ZL = (JZ[0], JZ[0] + TT), (JZ[1] - TT, JZ[1])        # 위 턱 꼬리(뒤층), 아래 턱 꼬리(앞층)
HUB_L = 20.8                                             # 축 구멍 길이
HUB = {"U": (JZ[0], JZ[0] + HUB_L), "L": (JZ[1] - HUB_L, JZ[1])}
SHO = {"U": JZ[0] - 0.4, "L": T}                         # 턱 뒤를 받치는 면
CLR = 0.2
R_A, HUB_R = 5.5, 11.5
XT = -49.5                                               # 이보다 왼쪽(턱 자기 좌표)은 꼬리 층
XR, XL = 2.0, -2.0                                     # 위 턱은 이보다 오른쪽이, 아래 턱은 이보다 왼쪽이 얇음
CONE, EAR_OUT, EAR_W, EAR_T, KEY_ALLOW = 50.0, 2.2, 8.0, 2.0, 0.35
DL_KEY = -36.0                                           # 턱을 기둥에 끼우는 각(문 각보다 더 닫힌 쪽: 막대가 있으면 못 감)
SKR = K.SKEWER_D / 2
SK_BACK = -K.BOARD_T - 2.0

# 막대와 홈
NECK, FOOT = HB, 13.5                                    # 등줄기 목은 막대와 같은 폭, 발은 넓게(비스듬히 밀어도 덜 비틀림)
Z_FL, Z_FT, Z_L0, Z_BB, Z_BT = 4.0, 4.4, 6.0, 10.4, 28.0    # 홈 바닥, 등줄기 밑, 비탈 시작, 막대 몸이 시작하는 높이, 막대 앞면
KG = 0.3
SLAB_HW = FOOT + KG + 4.4                                # 작업대 반폭
SLAB_X = (-83.0, 58.0)
STROKE = 28.0
S_MARG = 3.0                                             # 꽉 문 자리에서 멈춤 꼬치까지 남는 거리
HX0 = 77.5                                               # 꽉 물었을 때 손잡이 꼬치의 가로 자리
Z_H = 21.5
SK_H, SK_AN, SK_ST = 40, 15, 40
END_HW, END_L = 4.9, 9.0                                 # 막대 끝(손잡이 자리)의 반폭과 손잡이에서 안쪽 길이
NOSE_L, NOSE_A, NOSE_B, Z_NOSE = 8.0, 6.0, 3.5, 13.4       # 막대 끝 앞코: 길이, 뿌리와 끝의 반폭, 뒷면 높이. 꼬리에 닿기 전에 틈을 메워 손가락이 못 물리게 함(닿는 곳은 그대로 막대 모서리)
H_ST = "J8"
H_ANCH = ("H13", "H3", "O12", "O4", "B8")
STOP_R = 4.5
WIN_W = (3.3, 0.085)                                     # 창 둘레 살: 팔 끝에서 3.3, 축에 가까울수록 두껍게
RUBL = 5.35
HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.77
FING_D, FING_L, FING_NEED, PAIN = 16.0, 15.0, 13.2, 140.0
TIP = 60.0
TOL_V = 0.01


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=128):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _sk(x, y, z0, z1):
    return _cyl(SKR, z0, z1, x, y, 32)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    P_, Q_ = a.bounding_box(), b.bounding_box()
    return all(P_[i] - gap <= Q_[i + 3] and Q_[i] - gap <= P_[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def along_x(prof, x0, x1):
    """(가로 y, 앞뒤 z) 단면을 x0~x1 로 늘인 입체"""
    return K.prism(prof, 0.0, x1 - x0).transform([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


def ear_top(z0):
    return z0 + EAR_OUT * math.tan(CONE * DEG) + EAR_T


def ear(r_pin, ang, z0, x=0.0, y=0.0):
    """돌려 거는 귀(n145·n157·n164 와 같은 모양): 기둥 끝에서 ang 방향으로 EAR_OUT 나온 혀, 밑면은 50도 비탈"""
    top = ear_top(z0)
    tn = math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(r_pin - 0.5, r_pin - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    tab = mf.Manifold.cube((r_pin + EAR_OUT, EAR_W, top - z0 + 2.0)).translate((0.0, -EAR_W / 2, z0 - 1.0))
    return (tab ^ cone).rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def key_hole():
    """기둥이 도는 구멍 + 귀 둘이 지나는 열쇠 홈(턱 자기 좌표에서 세로)"""
    r = R_A + EAR_OUT + KEY_ALLOW
    return unary_union([circ(R_A + CLR), box(-(EAR_W / 2 + KEY_ALLOW), -r, EAR_W / 2 + KEY_ALLOW, r)])


# ═════════════════ 턱 윤곽과 막대 자리 ═════════════════
def catmull_closed(pts, m=16):
    """닫힌 centripetal Catmull-Rom 곡선(three.js CatmullRomCurve3 와 같은 식: 매듭 간격 = 거리의 제곱근). 마디마다 m 점"""
    P_, n, out = [np.array(q, float) for q in pts], len(pts), []
    for i in range(n):
        a, b, c, d = (P_[(i + k) % n] for k in (-1, 0, 1, 2))
        t0, t1, t2 = (math.sqrt(float(np.hypot(*(v - u)))) for u, v in ((a, b), (b, c), (c, d)))
        m1 = ((b - a) / t0 - (c - a) / (t0 + t1) + (c - b) / t1) * t1
        m2 = ((c - b) / t1 - (d - b) / (t1 + t2) + (d - c) / t2) * t1
        for k in range(m):
            t = k / m
            out.append((2 * b - 2 * c + m1 + m2) * t ** 3 + (-3 * b + 3 * c - 2 * m1 - m2) * t ** 2 + m1 * t + b)
    return [tuple(float(x) for x in q) for q in out]


@lru_cache(None)
def _raw_plan():
    """판화 윤곽을 둥글게 이은 위 턱(원점 = 축). 판화 자세 그대로"""
    return Polygon(catmull_closed([((x - 230) * PXS, -(y - 155) * PXS) for x, y in RAW])).buffer(1.0).buffer(-2.0).buffer(1.0)


def _bis(f, lo, hi, n=45):
    """f(lo) 가 참, f(hi) 가 거짓일 때 바뀌는 자리"""
    for _ in range(n):
        m = (lo + hi) / 2
        if f(m):
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def _hook_low(b):
    return affinity.rotate(_raw_plan(), b, origin=(0, 0)).intersection(box(20, -99, 99, 99)).bounds[1] + PD


B0 = _bis(lambda b: _hook_low(b) > HB, 15.0, -15.0)      # 판화 자세에서 갈고리가 막대 윗면에 꼭 닿을 때까지 돌리는 각


@lru_cache(None)
def jaw_plan():
    """위 턱(자기 좌표, dl = 0 자세). 아래 턱은 위아래로 뒤집은 것"""
    return unary_union([affinity.rotate(_raw_plan(), B0, origin=(0, 0)), circ(HUB_R)]).buffer(1.5).buffer(-1.5).simplify(0.01)


def side_plan(w, g):
    return g if w == "U" else affinity.scale(g, 1, -1, origin=(0, 0))


def ang_of(w, dl):
    """dl 만큼 벌어진 턱의 실제 회전각(반시계 +)"""
    return dl if w == "U" else -dl


def jaw_at2(w, dl, off=(0.0, 0.0)):
    """앞에서 본 턱(조립 좌표)"""
    c = AU if w == "U" else AL
    return affinity.translate(affinity.rotate(side_plan(w, jaw_plan()), ang_of(w, dl), origin=(0, 0)), c[0] + off[0], c[1] + off[1])


def nose_plan():
    return Polygon([(0.5, -NOSE_A), (0.0, -NOSE_A), (-NOSE_L, -NOSE_B), (-NOSE_L, NOSE_B), (0.0, NOSE_A), (0.5, NOSE_A)])


def bar_body():
    """막대를 앞에서 본 모양(앞코 빼고): 원점 = 끝 가운데"""
    x1 = HX0 - CX + 47.69 - END_L                               # 손잡이 앞에서 좁아지는 자리
    return Polygon([(0, -HB + CHAM), (CHAM, -HB), (x1, -HB), (x1, HB), (CHAM, HB), (0, HB - CHAM)])


def bar_plan0():
    return bar_body().union(nose_plan())


def bar_end():
    return box(100.0, -END_HW, BAR_L, END_HW)


TAILB = box(-99, -99, 10, 99)


@lru_cache(None)
def tip_touch(dl, dy=0.0):
    """턱이 dl 벌어졌을 때 막대 끝이 위 턱 꼬리에 닿는 자리(가로 x). dy = 축 구멍 틈 때문에 턱이 막대에서 멀어진 양"""
    J = affinity.translate(affinity.rotate(jaw_plan(), dl, origin=(0, 0)), CX, PD + dy).intersection(affinity.translate(TAILB, CX, 0))
    return _bis(lambda x: J.intersection(affinity.translate(bar_plan0(), x, 0)).area < 1e-7, 40.0, -120.0)


X_CL = tip_touch(0.0)                                    # 꽉 문 자리의 막대 끝
S_TOUCH = tip_touch(OPEN) - X_CL                         # 빼 놓은 막대를 밀 때 꼬리에 닿기 시작하는 자리
SLOT = (K.hole(H_ST)[0] - X_CL - STROKE, K.hole(H_ST)[0] - X_CL + S_MARG)   # 막대의 긴 구멍(멈춤 꼬치 가운데가 다니는 길, 막대 끝에서)
H_BAR = HX0 - X_CL                                       # 손잡이 구멍(막대 끝에서)
BAR_L = H_BAR + 5.5
KEEL0 = CHAM + 0.5                                       # 등줄기가 시작하는 자리와 끝나는 자리(막대 끝에서)
KEEL1 = SLAB_X[1] + 1.0 - X_CL


@lru_cache(None)
def dl_of(s):
    """막대 자리 s 에서 턱 각(제 무게로 벌어지려다 막대 끝에 막힘)"""
    if s >= S_TOUCH:
        return OPEN
    return _bis(lambda d: tip_touch(round(d, 9)) - X_CL < s, 0.0, OPEN, 30)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def jaw_local(w):
    """턱(자기 좌표, dl = 0)"""
    g = jaw_plan()
    thin = lambda a, b: g.buffer(-0.05, join_style=2).simplify(0.01).intersection(box(a, -99, b, 99))   # noqa: E731  (얇은 층과 옆면이 정확히 겹치면 STL 에 틈이 생겨 0.05 들임)
    if w == "U":
        p = [(g.difference(windows("U")), *ZU), (thin(XT, -6.0), JZ[0], HUB["U"][1]), (thin(-6.5, XR).buffer(-0.05), *JZ), (circ(HUB_R), *HUB["U"])]
    else:
        p = [(g.difference(windows("L")), *ZL), (thin(XL, 99), *JZ), (circ(HUB_R), *HUB["L"])]
    m = mf.Manifold.batch_boolean([K.prism(side_plan(w, q), a, b) for q, a, b in p], mf.OpType.Add)
    return m - K.prism(side_plan(w, key_hole()), 0.0, 60.0)


@lru_cache(None)
def windows(w):
    """얇은 쪽을 더 가볍게 하는 창(축 구멍 통은 빼고)"""
    g, end = jaw_plan(), 58.0 if w == "U" else 80.0
    r = []
    for x in range(0, 56, 2):                              # 팔 끝을 손 10 N 으로 앞으로 당길 때의 휨이 축에 가까울수록 커서 살을 늘림
        q = g.buffer(-max(WIN_W[0], WIN_W[1] * (end - x) + 0.6))
        r.append(q.intersection(box(x, -99, x + 2.01, 99) if w == "U" else box(-x - 2.01, -99, -x, 99)))
    r = unary_union(r).difference(circ(HUB_R + 0.3))
    r = r.buffer(-1.8).buffer(1.8)
    return max(K.D.polys(r), key=lambda q: q.area)


@lru_cache(None)
def jaw_mass(w, fill=1.0):
    """턱의 무게(g)와 무게중심(자기 좌표). fill < 1 이면 겉 2 mm(위아래 1 mm)는 꽉 차고 속은 그 비율로 채워 뽑은 것으로 셈"""
    m = jaw_local(w)
    b = m.bounding_box()
    h, tot, mom = 0.4, 0.0, np.zeros(3)
    zs = np.arange(b[2] + h / 2, b[5], h)
    sl = [K.D.man_slice(m, float(z)) for z in zs]
    k = int(round(1.0 / h))
    for i, (z, g) in enumerate(zip(zs, sl)):
        near = [sl[j] if 0 <= j < len(sl) else Polygon() for j in range(i - k, i + k + 1)]
        core = g.buffer(-2.0)
        for q in near:
            core = core.intersection(q)
        a, ac = g.area, core.area
        c = np.array([g.centroid.x, g.centroid.y]) * a
        if ac > 0:
            c = c - (1 - fill) * ac * np.array([core.centroid.x, core.centroid.y])
        w_ = (a - (1 - fill) * ac) * h
        tot += w_
        mom += np.array([c[0] * h, c[1] * h, w_ * z])
    return tot * 1.24e-3, tuple(float(x) for x in mom / tot)


def keel_profiles():
    """막대 등줄기와 홈의 단면(가로, 앞뒤)"""
    zn = Z_L0 + FOOT - NECK
    keel = Polygon([(-FOOT, Z_FT), (FOOT, Z_FT), (FOOT, Z_L0), (NECK, zn), (NECK, Z_BB + 0.1), (-NECK, Z_BB + 0.1), (-NECK, zn), (-FOOT, Z_L0)])
    f, n = FOOT + KG, NECK + KG
    zl = Z_L0 + KG * math.tan(22.5 * DEG)
    zg = zl + f - n
    groove = Polygon([(-f, Z_FL), (f, Z_FL), (f, zl), (n, zg), (n, ZS + 1), (-n, ZS + 1), (-n, zg), (-f, zl)])
    return keel, groove


@lru_cache(None)
def bar_local():
    """죔쇠 막대: 원점 = 끝 가운데"""
    keel, _ = keel_profiles()
    rd = lambda q: q.buffer(-1.0).buffer(1.0)   # noqa: E731
    m = K.prism(rd(bar_body().union(bar_end())), Z_BB, Z_BT) + K.prism(rd(bar_plan0()).intersection(box(-99, -99, 20, 99)).buffer(-0.02), Z_NOSE, Z_BT) + along_x(keel, KEEL0, KEEL1)
    m = m - K.prism(LineString([(SLOT[0], 0), (SLOT[1], 0)]).buffer(SKR + 0.45, 32), 0.0, 40.0)
    r = K.FIT_D / 2                                       # 손잡이 구멍: 뽑는 자세(앞면이 바닥)에서 위쪽이 뾰족한 물방울 꼴
    drop = unary_union([circ(r, n=48), Polygon([(-r * math.sin(48 * DEG), -r * math.cos(48 * DEG)), (0.0, -r / math.cos(48 * DEG)), (r * math.sin(48 * DEG), -r * math.cos(48 * DEG))])])
    h = K.prism(drop, -20.0, 20.0).transform([[1, 0, 0, H_BAR], [0, 0, 1, 0], [0, 1, 0, Z_H]])
    return m - h


@lru_cache(None)
def stop_xy(w):
    """벌어짐을 막는 기둥의 자리: 벌어진 턱의 갈고리 바깥 어깨에 바깥쪽으로 맞닿게"""
    e = jaw_at2("U", OPEN).exterior
    p0 = affinity.rotate(Point(52.5, 9.0), OPEN, origin=(0, 0))
    d = e.project(Point(CX + p0.x, AU[1] + p0.y))
    a, b = e.interpolate(d - 0.05), e.interpolate(d + 0.05)
    t = np.array([b.x - a.x, b.y - a.y]) / math.hypot(b.x - a.x, b.y - a.y)
    n = np.array([t[1], -t[0]]) * (1 if e.is_ccw else -1)
    c = np.array([(a.x + b.x) / 2, (a.y + b.y) / 2]) + n * (STOP_R + 0.01)
    return (float(c[0]), float(c[1])) if w == "U" else (float(c[0]), 2 * CY - float(c[1]))


STOP_TOP = {"U": ZU[1], "L": JZ[1] - 6.0}
A_ALL = {"U": AU, "L": AL}


def ear_ang(w):
    return 90.0 + ang_of(w, DL_KEY)


@lru_cache(None)
def base_plan():
    x0, x1 = SLAB_X
    g = [box(x0 + 0.3, CY - SLAB_HW + 0.3, x1 - 0.3, CY + SLAB_HW - 0.3)]      # 작업대 옆면과 정확히 겹치면 STL 에 틈이 생겨 0.3 들임
    pt = {h: K.hole(h) for h in H_ANCH}
    seg = lambda a, b, w: LineString([a, b]).buffer(w / 2, 24)   # noqa: E731
    g += [seg(AU, AL, 22.0), circ(12.5, AU), circ(12.5, AL)]
    for q, p, r in (("U", "H13", "O12"), ("L", "H3", "O4")):
        g += [seg(A_ALL[q], pt[p], 14.0), seg(pt[r], (pt[r][0], CY), 14.0), seg(stop_xy(q), pt[r], 13.0), circ(6.7, stop_xy(q))]
    g += [seg(pt["B8"], (-70, CY), 14.0)]
    g += [circ(6.9, p) for p in pt.values()]
    return unary_union(g).buffer(3.0).buffer(-3.0)


@lru_cache(None)
def base_asm():
    """받침(조립 좌표): 판 + 홈 난 작업대 + 턱 축 기둥 둘(귀 둘씩) + 벌어짐 막는 기둥 둘"""
    _, groove = keel_profiles()
    m = K.prism(base_plan(), 0.0, T) + _bx(*SLAB_X, CY - SLAB_HW, CY + SLAB_HW, 0.0, ZS)
    m = m - along_x(affinity.translate(groove, CY, 0), SLAB_X[0] - 1.0, SLAB_X[1] + 1.0)
    for w, c in A_ALL.items():
        z0 = HUB[w][1] + 0.4
        if w == "U":
            m = m + _cyl(HUB_R, T - 0.01, SHO["U"], *c)
        m = m + _cyl(R_A, T - 0.01, ear_top(z0), *c) + ear(R_A, ear_ang(w), z0, *c) + ear(R_A, ear_ang(w) + 180.0, z0, *c)
        m = m + _cyl(STOP_R, T - 0.01, STOP_TOP[w], *stop_xy(w))
    for h in H_ANCH + (H_ST,):
        m = m - _cyl(K.FIT_D / 2, -1.0, ZS + 1, *K.hole(h), 48)
    return m


def board_solid():
    m = _bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)
    return m - mf.Manifold.batch_boolean([_cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, x, y, 32) for x, y in K.all_holes()], mf.OpType.Add)


def base_floor():
    return _bx(K.BOARD_X[0], K.BOARD_X[1], 0.0, K.BASE_TOP, 0.0, 60.0)


PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}
NM = {"U": "위 턱", "L": "아래 턱"}


@lru_cache(None)
def statics():
    d = {"받침": base_asm(), "멈춤 꼬치": _sk(*K.hole(H_ST), SK_BACK, SK_BACK + SK_ST)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["뒤판"] = board_solid()
    d["바닥판"] = base_floor()
    return d


def jaw_solid(w, dl, off=(0.0, 0.0)):
    return _place(jaw_local(w), ang_of(w, dl), A_ALL[w][0] + off[0], A_ALL[w][1] + off[1])


def bar_solid(s):
    return bar_local().translate((X_CL + s, CY, 0.0))


def handle_solid(s):
    return mf.Manifold.cylinder(SK_H, SKR, SKR, 32).rotate((-90.0, 0.0, 0.0)).translate((HX0 + s, CY - SK_H / 2, Z_H))


def movers(s, dl=None):
    d = dl_of(s) if dl is None else dl
    return {"위 턱": jaw_solid("U", d), "아래 턱": jaw_solid("L", d), "죔쇠 막대": bar_solid(s), "손잡이 꼬치": handle_solid(s)}


# ═════════════════ 힘: 막대와 홈(모든 접촉에 같은 마찰) ═════════════════
X_ENG = lambda s: (max(X_CL + s + KEEL0, SLAB_X[0]), min(X_CL + s + KEEL1, SLAB_X[1]))   # noqa: E731  홈 속에 든 등줄기의 두 끝
RT = math.sqrt(0.5)


def keel_contacts(s):
    """등줄기가 홈에 닿을 수 있는 점 16개(든 길이의 두 끝): 자리, 막대를 미는 방향, 틈. 목 옆면은 빼고 셈(닿을 곳이 적을수록 나쁜 쪽)"""
    P_, N_, G_ = [], [], []
    for x in X_ENG(s):
        for q in (1.0, -1.0):
            for y, z, ny, nz, g in ((FOOT, (Z_FT + Z_L0) / 2, -1.0, 0.0, KG), (FOOT, Z_L0, -RT, -RT, KG), (NECK, Z_L0 + FOOT - NECK, -RT, -RT, KG),
                                    (FOOT, Z_FT, 0.0, 1.0, Z_FT - Z_FL)):
                P_.append((x, q * y, z))
                N_.append((0.0, q * ny, nz))
                G_.append(g)
    return np.array(P_), np.array(N_), np.array(G_)


COMB5 = np.array(list(itertools.combinations(range(16), 5)))


def keel_load(s, mu, v, loads, part=0):
    """막대가 가로로 v(+1, -1) 쪽으로 미끄러질 때 바깥 힘 loads = [(점, 힘)] (y 는 막대 가운데 줄에서)을 홈이 받는 힘의 합.
    틈이 있는 홈에서 막대는 바깥 힘이 미는 쪽으로 틈만큼 가서 멈춤: 닿는 점은 (틈 곱하기 누르는 힘)의 합이 가장 작은 묶음(선형 계획의 쌍대). 마찰 mu 가 만드는 비틂까지 평형에 넣음. part = 1 이면 한 자리의 가장 큰 힘"""
    P_, N_, G_ = keel_contacts(s)
    F = N_ + np.array([-v * mu, 0.0, 0.0])
    M = np.cross(P_, F)
    A = np.stack([F[:, 1], F[:, 2], M[:, 0], M[:, 1], M[:, 2]])
    b = np.zeros(5)
    for p, f in loads:
        m = np.cross(p, f)
        b -= np.array([f[1], f[2], m[0], m[1], m[2]])
    sc = np.array([1, 1, 0.05, 0.02, 0.02])
    A, b = A * sc[:, None], b * sc
    B = A[:, COMB5].transpose(1, 0, 2)
    ok = np.abs(np.linalg.det(B)) > 1e-7
    x = np.linalg.solve(B[ok], np.broadcast_to(b[None, :, None], (int(ok.sum()), 5, 1)))[:, :, 0]
    good = (x >= -1e-9).all(axis=1)
    if not good.any():
        return None
    cost = (x[good] * G_[COMB5[ok][good]]).sum(axis=1)
    i = int(np.argmin(cost))
    return (float(x[good][i].sum()), float(x[good][i].max()))[part]


def hand_dirs(v, th):
    """막대 쪽(v)에서 th 도 비스듬한 손 힘의 방향 여덟"""
    if th == 0:
        return [(float(v), 0.0, 0.0)]
    a = th * DEG
    return [(v * math.cos(a), math.sin(a) * math.cos(f), math.sin(a) * math.sin(f)) for f in np.arange(8) * math.pi / 4]


H_ECC = SK_H / 2 - FING_L / 2                            # 한 손가락으로 손잡이 한쪽 끝만 밀 때(끝 15 mm 의 가운데)


def push_net(s, mu, v, ecc, d):
    """손 1 N 으로 밀 때 막대를 움직이고 남는 힘(음수면 끼임)"""
    n = keel_load(s, mu, v, [((HX0 + s, ecc, Z_H), d)])
    return -9.0 if n is None else abs(d[0]) - mu * n


@lru_cache(None)
def bar_lock(ecc, th):
    """막대가 끼이기 시작하는 마찰 계수(밀 때와 뺄 때, 네 자리, 여덟 방향 가운데 가장 작은 값)"""
    best = (9.0, None)
    for s in (0.0, S_TOUCH, STROKE):
        for v in (-1, 1):
            for d in hand_dirs(v, th):
                if best[0] < 9 and push_net(s, best[0], v, ecc, d) > 0:
                    continue
                m = _bis(lambda q: push_net(s, q, v, ecc, d) > 0, 0.0, min(best[0], 4.0), 9)
                if m < best[0]:
                    best = (m, (s, v, tuple(round(x, 2) for x in d)))
    return best


# ═════════════════ 힘: 턱(마찰 원 + 꼬리 + 갈고리) ═════════════════
R_J = R_A + CLR
Z_TAIL = {"U": (JZ[0], Z_BT), "L": (ZL[0], Z_BT)}        # 막대 끝이 꼬리에 닿는 높이
Z_HOOK = {"U": ZU, "L": (JZ[0], Z_BT)}                    # 갈고리가 막대를 무는 높이
Z_MID = {w: sum(HUB[w]) / 2 for w in "UL"}


@lru_cache(None)
def contact(dl):
    """위 턱(막대 가운데 줄 = 0, 축 가로 = 0)에서 막대 끝이 꼬리에 닿는 점, 턱 쪽으로 향한 방향, 막대가 꼬리를 쓸고 가는 방향, 갈고리 끝 점"""
    J = affinity.translate(affinity.rotate(jaw_plan(), dl, origin=(0, 0)), 0.0, PD)
    x = tip_touch(dl) - CX
    q = J.intersection(affinity.translate(TAILB, 0, 0)).intersection(affinity.translate(bar_plan0(), x - 0.03, 0))
    c = q.centroid
    e = J.exterior
    d = e.project(c)
    a, b = e.interpolate(d - 0.4), e.interpolate(d + 0.4)
    t = np.array([b.x - a.x, b.y - a.y]) / math.hypot(b.x - a.x, b.y - a.y)
    t = -t if t[0] > 0 else t                              # 막대는 왼쪽으로 미끄러짐
    n = np.array([-t[1], t[0]])
    n = -n if n[1] < 0 else n                              # 위 턱을 위로 밂
    hk = J.intersection(box(20, -99, 99, 99))
    y = hk.bounds[1]
    h = hk.intersection(box(-99, y - 1, 99, y + 0.02)).centroid
    return np.array([c.x, c.y - PD]), n, t, np.array([h.x, y - PD])


def _cr(a, b):
    return float(a[0] * b[1] - a[1] * b[0])


def jaw_forces(w, dl, mu, f, block=True):
    """막대가 이 턱의 꼬리를 가로로 f 만큼 밀 때: 꼬리 누르는 힘 N, 갈고리가 막대(또는 사이에 낀 것)를 누르는 힘 C, 축이 받는 힘 벡터. 갈고리에서도 막대가 왼쪽으로 쓸림"""
    p, n, t, h = contact(round(dl, 4))
    u = n + mu * t
    N = f / -u[0]
    tz, hz = sum(Z_TAIL[w]) / 2 - Z_MID[w], sum(Z_HOOK[w]) / 2 - Z_MID[w]
    v = np.array([0.0, 1.0]) + mu * np.array([-1.0, 0.0])
    C, RA = 0.0, np.zeros(2)
    for _ in range(80):
        RA = N * u + C * v
        tilt = 2 * float(np.hypot(*(N * u * tz + C * v * hz))) / HUB_L
        drive = -N * _cr(p, u) - mu * R_J * (float(np.hypot(*RA)) + tilt)      # 닫는(시계) 돌림힘
        if not block:
            return N, drive, RA
        C = max(drive, 0.0) / _cr(h, v)
    return N, C, RA


def squeeze(mu):
    """손으로 1 N 밀 때 갈고리 하나가 막대를 누르는 힘(두 턱이 나누어 받고, 갈고리 마찰도 손이 이겨야 함)"""
    o = {}
    for w in "UL":
        N, C, _ = jaw_forces(w, 0.0, mu, 0.5)
        o[w] = C / 0.5
    tot = 1 + mu * (o["U"] + o["L"]) / 2
    return min(o.values()) / 2 / tot


@lru_cache(None)
def jaw_lock():
    """꼬리를 밀어도 턱이 안 닫히기 시작하는 마찰 계수, 갈고리가 문 막대를 뺄 때 턱이 안 벌어지기 시작하는 마찰 계수(위 한계 4)"""
    a = b = 4.0
    for w in "UL":
        for dl in np.arange(0.0, OPEN + 0.01, OPEN / 6):
            ok = lambda m: (contact(round(float(dl), 4))[1] + m * contact(round(float(dl), 4))[2])[0] < 0 and jaw_forces(w, float(dl), m, 1.0, False)[1] > 0   # noqa: E731,B023
            a = min(a, 4.0 if ok(4.0) else _bis(ok, 0.0, 4.0, 14))
        h = contact(0.0)[3]
        hz = abs(sum(Z_HOOK[w]) / 2 - Z_MID[w])

        def pull(m):
            v = np.array([m, 1.0])
            return _cr(h, v) - m * R_J * float(np.hypot(*v)) * (1 + 2 * hz / HUB_L) > 0
        b = min(b, 4.0 if pull(4.0) else _bis(pull, 0.0, 4.0, 14))
    return a, b


FILL = 0.7                                               # 학생 글에 적은 턱 채움


@lru_cache(None)
def fall(mu=0.5, fill=FILL):
    """제 무게로 벌어지는 힘: {턱: (무게 g, 일하는 각에서 돌림힘 나누기 축 마찰의 최솟값, 문 자리에서 끝까지 벌어지는 데 드는 초)}"""
    out = {}
    for w in "UL":
        g, c = jaw_mass(w, fill)
        q = []
        for dl in (0.0, OPEN / 2, OPEN):
            a = ang_of(w, dl) * DEG
            q.append(abs(c[0] * math.cos(a) - c[1] * math.sin(a)))
        tilt = 1 + max(0.0, 2 * abs(c[2] - Z_MID[w]) / HUB_L - 1)      # 무게중심이 구멍 길이 안이면 두 끝이 나눠 받을 뿐 더 커지지 않음
        tm = K.to_mesh(jaw_local(w))
        izz = float(tm.moment_inertia[2][2]) / float(tm.volume) * g + g * float(tm.center_mass[0] ** 2 + tm.center_mass[1] ** 2)
        acc = g * 9810.0 * (min(q) - mu * R_J * tilt) / izz
        out[w] = (g, min(q) / (mu * R_J * tilt), math.sqrt(2 * OPEN * DEG / acc))
    return out


@lru_cache(None)
def slow_hand():
    """천천히 움직일 때 드는 손 힘(N): 막대 무게와 두 턱 무게를 이김. 마찰 0.2·0.3·0.5·0.77, 밀 때와 뺄 때, 손잡이 가운데와 한쪽 끝"""
    wb = K.to_mesh(bar_local())
    g, c = float(wb.volume) * 1.24e-3 * 9.81e-3, wb.center_mass
    w = (0.0, None)
    for mu in (0.2, 0.3, 0.5, 0.77):
        for s in (0.0, S_TOUCH - 0.5, STROKE):
            for v in (-1, 1):
                for ec in (0.0, H_ECC, -H_ECC):
                    ax = 0.0
                    if v < 0 and s < S_TOUCH:                # 벌어지려는 두 턱을 꼬리로 밀어 돌림
                        for q in "UL":
                            m_, r_ = jaw_mass(q, 1.0), 0.0
                            p, n, t, _ = contact(round(dl_of(s), 4))
                            u = n + mu * t
                            r_ = m_[0] * 9.81e-3 * (abs(m_[1][0]) + mu * R_J * 1.5)
                            ax += r_ / max(-_cr(p, u) - mu * R_J * 1.5, 1e-9) * -u[0]
                    H = 0.1
                    for _ in range(10):
                        n = keel_load(s, mu, v, [((HX0 + s, ec, Z_H), (v * H, 0.0, 0.0)), ((X_CL + s + c[0], c[1], c[2]), (0.0, -g, 0.0))])
                        H = ax + mu * n
                    if H > w[0]:
                        w = (H, (mu, s, v, ec))
    return w


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def cut_props(g, x):
    """세로줄 x 가 평면 모양을 자르는 (폭의 합, 폭 방향 단면 계수를 두께로 나눈 값)"""
    q = g.intersection(LineString([(x, -99), (x, 99)]))
    segs = [(a.bounds[1], a.bounds[3]) for a in getattr(q, "geoms", [q]) if a.length > 0]
    if not segs:
        return 0.0, 0.0
    L = sum(b - a for a, b in segs)
    c = sum((b - a) * (a + b) / 2 for a, b in segs) / L
    i = sum((b - a) ** 3 / 12 + (b - a) * ((a + b) / 2 - c) ** 2 for a, b in segs)
    return L, i / max(segs[-1][1] - c, c - segs[0][0], max(b for _, b in segs) - c, c - min(a for a, _ in segs))


@lru_cache(None)
def keel_peak():
    """손 10 N(26 방향 가운데 막대를 미는 쪽·옆·앞뒤 모두, 손잡이 가운데와 두 끝)에서 홈의 한 자리가 받는 가장 큰 힘. 막대는 막혀서 안 움직임(마찰 0 으로 셈: 홈이 다 받음)"""
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    w = 0.0
    for s in (0.0, STROKE):
        for d in dirs:
            for ec in (0.0, H_ECC, -H_ECC):
                n = keel_load(s, 0.0, 1, [((HX0 + s, ec, Z_H), tuple(HAND * x for x in d))], 1)
                w = max(w, n if n is not None else 1e9)
    return w


@lru_cache(None)
def jaw_peaks():
    """막대를 손 10 N 으로 밀 때 한 턱이 혼자 다 받는 가장 나쁜 경우(다른 턱은 안 닿음, 갈고리와 막대 사이에 무엇이 끼어 어느 각에서 막혀도). {턱: (꼬리 N, 갈고리 C, 축 R, 기둥 뿌리 휨)}"""
    out = {}
    for w in "UL":
        root = SHO[w]
        a = [0.0] * 4
        for mu in (0.2, 0.3, 0.5):
            for dl in np.arange(0.0, OPEN + 0.001, 0.1):
                p, n, t, h = contact(round(float(dl), 4))
                N, C, RA = jaw_forces(w, float(dl), mu, HAND)
                u, v = n + mu * t, np.array([-mu, 1.0])
                M = max(float(np.hypot(*(N * u * (zt - root) + C * v * (zh - root)))) for zt in Z_TAIL[w] for zh in Z_HOOK[w])
                a = [max(q, r) for q, r in zip(a, (N * float(np.hypot(*u)), C * float(np.hypot(*v)), float(np.hypot(*RA)), M))]
        out[w] = tuple(a)
    return out


@lru_cache(None)
def hold_peaks():
    """막대를 손 10 N 으로 미는데 다른 손이 턱을 붙잡아 못 돌게 할 때(붙잡는 힘은 HOLD 까지 자람: 그만큼 축에 가까운 자리를 잡은 것). 갈고리 쪽을 위로, 또는 꼬리 쪽을 아래로 붙잡음.
    {턱: (축이 받는 힘, 기둥 뿌리 휨, 붙잡은 자리의 팔 길이)}"""
    out = {}
    for w in "UL":
        a = (0.0, 0.0, 0.0)
        for mu in (0.2, 0.3, 0.5):
            for dl in np.arange(0.0, OPEN + 0.001, 0.1):
                _, n, t, _ = contact(round(float(dl), 4))
                N, dr, _ = jaw_forces(w, float(dl), mu, HAND, False)
                arm = max(dr, 0.0) / HOLD
                for sg, zs in ((1.0, Z_HOOK[w]), (-1.0, ZU if w == "U" else ZL)):
                    for m_ in (-mu, mu):
                        F = HOLD * np.array([m_, sg]) / math.hypot(1.0, mu)
                        P_ = N * (n + mu * t)
                        M = max(float(np.hypot(*(P_ * (zt - SHO[w]) + F * (sum(zs) / 2 - SHO[w])))) for zt in Z_TAIL[w])
                        a = (max(a[0], float(np.hypot(*(P_ + F)))), max(a[1], M), max(a[2], arm))
        out[w] = a
    return out


R_TILT = max(math.hypot(x, y) for x, y in jaw_plan().exterior.coords)      # 턱에서 축에서 가장 먼 곳(꼬리 끝)


@lru_cache(None)
def stop_force():
    """벌어진 턱의 가장 먼 끝을 손 10 N 으로 더 벌릴 때 막는 기둥이 받는 힘"""
    c = stop_xy("U")
    r = np.array([c[0] - CX, c[1] - AU[1]])
    e = jaw_at2("U", OPEN).exterior
    q = e.interpolate(e.project(Point(*c)))
    n = np.array([c[0] - q.x, c[1] - q.y])
    n /= np.hypot(*n)
    return HAND * R_TILT / abs(_cr(r, n))


@lru_cache(None)
def stress_rows():
    pk, rows = jaw_peaks(), []
    eh = EAR_OUT * math.tan(CONE * DEG) + EAR_T
    e_n = HAND * (R_TILT + HUB_R) / (HUB_R + R_A * 0.5)
    for w in "UL":
        N, C, RA, M = pk[w]
        rows += [(f"{NM[w]} 기둥 뿌리(막대를 밀 때)", M / _w(2 * R_A) + 0.0, LIM_X), (f"{NM[w]} 기둥 뿌리(턱 끝을 앞으로 당길 때)", HAND * R_TILT / _w(2 * R_A) + HAND / (math.pi * R_A ** 2), LIM_X),
                 (f"{NM[w]} 기둥 뿌리(턱을 50 뉴턴까지 붙잡고 막대를 밀 때)", hold_peaks()[w][1] / _w(2 * R_A), LIM_X), (f"{NM[w]} 기둥 가로 밀림", 4 / 3 * max(RA, hold_peaks()[w][0]) / (math.pi * R_A ** 2), LIM_X)]
        g = jaw_plan().difference(windows(w))
        s1 = s2 = 0.0
        x0, x1 = jaw_plan().bounds[0], jaw_plan().bounds[2]
        for x in np.arange(x0 + 2.5, x1 - 2.0, 1.0):
            if abs(x) < HUB_R:
                continue
            wd, zi = cut_props(g, x)
            th = TT                                         # 두꺼운 쪽도 얇은 두께로 셈(나쁜 쪽)
            L = (x - x0) if x < 0 else (x1 - x)
            arm = max(x - contact(0.0)[0][0] + 14.0, 0.0) if x < 0 else max(contact(0.0)[3][0] + 6.0 - x, 0.0)
            f = N if x < 0 else C
            s1 = max(s1, f * arm / (th * zi) + f / (wd * th))
            q = g.intersection(LineString([(x, -99), (x, 99)])).centroid.y
            tip = -44.0 if x < 0 else -10.0                    # 끝이 단면 가운데 높이에서 벗어난 만큼 비틂
            tau = HAND * abs(tip - q) / (wd * th ** 2 / 3)
            be = HAND * L * math.hypot(6.0 / (wd * th ** 2), 1.0 / (th * zi))      # 가장 나쁜 비스듬한 쪽
            s2 = max(s2, be / 2 + math.hypot(be / 2, tau))
        rows += [(f"{NM[w]} 팔(막대를 밀 때)", s1, LIM_P), (f"{NM[w]} 팔(끝을 손으로 당기거나 밀 때)", s2, LIM_P)]
    rows.append(("귀", e_n * EAR_OUT / (EAR_W * eh ** 2 / 6), LIM_X))
    st = stop_force()
    rows.append(("벌어짐을 막는 기둥", max(st * (min(STOP_TOP[w], (ZU if w == "U" else JZ)[1]) - T) for w in "UL") / _w(2 * STOP_R), LIM_X))
    kp = keel_peak()
    hgt = Z_L0 + FOOT - NECK - Z_FL
    wall = SLAB_HW - FOOT - KG
    rows.append(("홈 벽 뿌리(한쪽으로만 45도 퍼짐)", kp * hgt / (hgt * wall ** 2 / 6 + 0.0), LIM_X))
    lip = ZS - (Z_L0 + KG * math.tan(22.5 * DEG))
    rows.append(("홈 턱", kp * (FOOT - NECK) / 2 / (hgt * lip ** 2 / 6), LIM_X))
    ra = max(max(pk[w][2], hold_peaks()[w][0]) for w in "UL")
    wb = 25.0 + 2 * (PD - FOOT - KG)                       # 기둥 둘레에서 45도로 퍼져 홈 바닥 가장자리에 닿는 폭
    rows.append(("홈 바닥(두 기둥이 벌어지려 할 때)", ra * (JZ[1] - Z_FL / 2) / (wb * Z_FL ** 2 / 6) + ra / (wb * Z_FL), LIM_P))
    ks = K.D.man_slice(bar_local().rotate((0.0, 90.0, 0.0)), -float((SLOT[0] + SLOT[1]) / 2))
    b_ = ks.bounds
    rows.append(("막대(긴 구멍 자리)", kp * 45.0 / (2 * (HB - SKR - 0.45) * (b_[2] - b_[0]) ** 2 / 6), LIM_P))
    rows.append(("막대 손잡이 자리", HAND * (END_L + 5.0) / ((2 * END_HW) * ((Z_BT - Z_BB) ** 3 - K.FIT_D ** 3) / 12 / ((Z_BT - Z_BB) / 2)), LIM_P))
    rows.append(("멈춤 꼬치 휨", HAND * (Z_BT - Z_FL) / _w(K.SKEWER_D), LIM_SK))
    rows.append(("손잡이 꼬치 휨", HAND * (SK_H / 2 - END_HW) / _w(K.SKEWER_D), LIM_SK))
    return rows


# ═════════════════ 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(F, float)))) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        T_ = M * max(ds) / den if den > 0 else float("inf")
        if T_ > best[0]:
            best = (T_, f"변 {k}")
    return best


@lru_cache(None)
def anchor_pull():
    """손잡이 손 10 N(26 방향, 가운데와 두 끝, 두 자리) / 턱을 50 N 까지 붙잡은 채 막대를 밂(붙잡는 힘은 네 방향) / 꼬리·갈고리 끝을 10 N 으로 26 방향. 멈춤 꼬치는 셈에서 뺌"""
    plan = base_plan().simplify(0.2)
    pegs = [K.hole(h) for h in H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이만": 0.0, "턱을 붙잡고 손잡이를 밂": 0.0, "턱 끝을 당김": 0.0}
    ends = [(*q, JZ[1]) for w in "UL" for q in ((jaw_at2(w, 0).bounds[0] + 3, CY + (-6 if w == "U" else 6)), (jaw_at2(w, 0).bounds[2] - 4, CY + (22 if w == "U" else -22)))]
    for s in (0.0, STROKE):
        for d in dirs:
            for ec in (0.0, H_ECC, -H_ECC):
                hand = ((HX0 + s, CY + ec, Z_H), tuple(HAND * x for x in d))
                out["손잡이만"] = max(out["손잡이만"], peg_pull_multi(plan, pegs, [hand])[0])
                if ec == 0:
                    for p in ends:
                        for hv in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                            out["턱을 붙잡고 손잡이를 밂"] = max(out["턱을 붙잡고 손잡이를 밂"], peg_pull_multi(plan, pegs, [hand, (p, (HOLD * hv[0], HOLD * hv[1], 0.0))])[0])
    for d in dirs:
        for p in ends:
            out["턱 끝을 당김"] = max(out["턱 끝을 당김"], peg_pull_multi(plan, pegs, [(p, tuple(HAND * x for x in d))])[0])
    return out


# ═════════════════ 겹침·놀음을 입체로 ═════════════════
S_GRID = tuple(sorted(set([round(0.25 * i, 3) for i in range(9)] + [float(i) for i in range(int(STROKE) + 1)] + [round(S_TOUCH + 0.25 * i, 3) for i in range(-4, 5)])))


def overlaps(d):
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"}:                  # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    w = (0.0, "")
    for s in S_GRID:
        d = movers(s)
        d.update(statics())
        w = max(w, overlaps(d))
    return w


def _touch_dl(w, off, s, lo, hi):
    """실제 입체에서 턱이 막대에 닿는 각(lo = 안 닿는 각, hi = 닿는 각)"""
    b = bar_solid(s)
    return _bis(lambda d: hit(jaw_solid(w, d, off), b) < 1e-3, lo, hi, 16)


@lru_cache(None)
def solid_motion():
    """입체로 잼: (갈고리가 막대를 무는 각, 그때 꼬리에 닿는 막대 자리)를 틈이 없을 때와 턱이 축 틈만큼 막대에서 멀어졌을 때, 그리고 멈춤 기둥에 닿는 각, 갈고리가 들리는 높이"""
    out = {}
    for w in "UL":
        sg = 1.0 if w == "U" else -1.0
        q = []
        for c in (0.0, CLR):
            off = (0.0, sg * c)
            dl = _touch_dl(w, off, STROKE - 8.0, 2.0, -3.0)
            j = jaw_solid(w, dl + 0.01, off)
            q.append((dl, _bis(lambda s: hit(j, bar_solid(s)) < 1e-3, 6.0, -6.0, 16)))   # noqa: B023
        st = statics()["받침"]
        op = _bis(lambda d: hit(jaw_solid(w, d), st) < 1e-3, 3.0, 9.0, 16)   # noqa: B023
        ops = [_bis(lambda d: hit(jaw_solid(w, d, (CLR * math.cos(a), CLR * math.sin(a))), st) < 1e-3, 3.0, 9.0, 12) for a in np.arange(8) * math.pi / 4]   # noqa: B023
        hk = _bx(CX + 20, CX + 99, 0, 200, 0, 60)
        bb = (jaw_solid(w, op) ^ hk).bounding_box()
        out[w] = dict(free=q[0], play=q[1], open=op, open_max=max(ops), lift=(bb[1] - CY - HB) if w == "U" else (CY - HB - bb[4]))
    return out


def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(도)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


JAW_TILT = 2 * CLR / HUB_L / DEG                         # 턱이 기둥에서 기우는 각(구멍 틈 나누기 구멍 길이)


@lru_cache(None)
def tilt_gaps():
    """두 턱을 서로 반대쪽으로 여덟 방향 기울이고, 위 턱은 앞으로·아래 턱은 뒤로 (그리고 거꾸로) 틈만큼 밀어 서로와 받침(기둥 둘레 밖)·뒤판까지의 가장 가까운 거리"""
    fix = {"작업대": _bx(*SLAB_X, CY - SLAB_HW, CY + SLAB_HW, 0.0, ZS), "뒤판": statics()["뒤판"],
           "받침판": K.prism(base_plan().difference(circ(HUB_R + 1, AU)).difference(circ(HUB_R + 1, AL)), 0.0, T)}
    best = (99.0, "")
    for dl in (0.0, OPEN / 2, OPEN):
        for az in range(0, 360, 45):
            for dz in (0.4, -0.4):
                j = {}
                for w, a, z in (("U", az, dz), ("L", az + 180, -dz)):
                    j[w] = tilt_solid(jaw_solid(w, dl), JAW_TILT, a, (*A_ALL[w], Z_MID[w])).translate((0, 0, z))
                g = [(float(j["U"].min_gap(j["L"], 9.0)) if hit(j["U"], j["L"]) <= 0 else -1.0, "두 꼬리 사이")]
                for w in "UL":
                    g += [(float(j[w].min_gap(q, 9.0)) if hit(j[w], q) <= 0 else -1.0, f"{NM[w]}~{k}") for k, q in fix.items()]
                best = min(best, min(g))
    return best


def ear_plan(w):
    g = unary_union([box(R_A - 0.3, -EAR_W / 2, R_A + EAR_OUT, EAR_W / 2), box(-R_A - EAR_OUT, -EAR_W / 2, -R_A + 0.3, EAR_W / 2)])
    return affinity.rotate(g, ear_ang(w), origin=(0, 0))


def ear_cover(w, dl):
    """귀 둘이 턱 앞면을 덮는 넓이(제곱 mm)"""
    hub = side_plan(w, circ(HUB_R).difference(key_hole()))
    return ear_plan(w).intersection(affinity.rotate(hub, ang_of(w, dl), origin=(0, 0))).area


@lru_cache(None)
def pull_out():
    """손으로 당겨 봄(입체를 조금씩 옮김): {이름: (처음 노는 거리, 그 뒤 1~4 mm 에서 걸리는 부피의 최솟값)}"""
    st = statics()
    out = {}

    def go(name, mk, d, stops):
        f = lambda z: sum(hit(mk.translate(tuple(z * q for q in d)), k) for k in stops)   # noqa: E731
        z = 0.0
        while z < 4.0 and f(z + 0.05) <= TOL_V:
            z += 0.05
        v = min(f(z + q) for q in (1.0, 2.0, 3.0, 4.0))
        o = out.get(name, (0.0, 1e9))
        out[name] = (max(o[0], z), min(o[1], v))
    lo = {w: solid_motion()[w]["play"][0] for w in "UL"}
    for w in "UL":
        for dl in (lo[w], 0.0, OPEN / 2, solid_motion()[w]["open_max"]):
            for off in ((0.0, 0.0),) if dl in (0.0, OPEN / 2) else ((0.0, 0.0), (CLR, 0.0), (-CLR, 0.0), (0.0, CLR), (0.0, -CLR)):      # 축 틈만큼 치우쳐도
                go(f"{NM[w]} 앞으로", jaw_solid(w, dl, tuple(0.98 * q for q in off)), (0, 0, 1), [st["받침"]])
    for s in (0.0, STROKE / 2, STROKE):
        go("막대 앞으로", bar_solid(s), (0, 0, 1), [st["받침"]])
    go("막대 왼쪽으로(다 민 자리에서)", bar_solid(-S_MARG), (-1, 0, 0), [st["멈춤 꼬치"]])
    go("막대 오른쪽으로(다 뺀 자리에서)", bar_solid(STROKE), (1, 0, 0), [st["멈춤 꼬치"]])
    return out


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이 꼬치 두 끝 15 mm 를 감싼 지름 16 원기둥과 다른 부품·뒤판·바닥판 사이의 가장 가까운 거리(1 mm 마다)"""
    best = (1e9, "")
    for s in np.arange(0.0, STROKE + 0.1, 1.0):
        d = movers(float(s))
        d.update(statics())
        for q in (-1, 1):
            y0 = CY + q * (SK_H / 2 - FING_L / 2) - FING_L / 2
            fz = mf.Manifold.cylinder(FING_L, FING_D / 2, FING_D / 2, 48).rotate((-90.0, 0.0, 0.0)).translate((HX0 + s, y0, Z_H))
            for k, m in d.items():
                if k not in ("손잡이 꼬치", "죔쇠 막대"):       # 손가락은 막대 옆면까지 쥐고 막대와 함께 움직임
                    best = min(best, (float(fz.min_gap(m, 40.0)), k))
    return best


def disc_fit(p, n, other, top=20.0):
    """몸 가 의 둘레 점들 p 에 바깥쪽(n)으로 맞닿은 채 몸 나 를 안 건드리는 가장 큰 원의 지름(top 까지만). 두 몸 사이 그 자리에 들어갈 수 있는 손가락 굵기"""
    ok = lambda d: shapely.distance(shapely.points(p + d[:, None] / 2 * n), other) >= d / 2 - 1e-6   # noqa: E731
    lo, hi = np.zeros(len(p)), np.full(len(p), top)
    full = ok(hi)
    for _ in range(13):
        m = (lo + hi) / 2
        g = ok(m)
        lo, hi = np.where(g, m, lo), np.where(g, hi, m)
    return np.where(full, top, lo)


def _rim(poly, h=0.05, step=0.4):
    """둘레 점들과 바깥쪽 방향"""
    e = poly.exterior
    s_ = np.arange(0.0, e.length, step)
    xy = lambda q: shapely.get_coordinates(shapely.line_interpolate_point(e, q % e.length))   # noqa: E731
    d = xy(s_ + h) - xy(s_ - h + e.length)
    d /= np.linalg.norm(d, axis=1)[:, None]
    c = 1.0 if e.is_ccw else -1.0
    return xy(s_), np.stack([c * d[:, 1], -c * d[:, 0]], axis=1)


def pinch_points(sa, sb, move):
    """몸 가 의 둘레 점을 0.4 mm 마다 따라가며 그 자리에 들어가는 손가락 굵기(disc_fit)를 잼(n164 방식): 16 넘게 벌어졌다가 12 아래로 닫히는 점에서, 12 를 지날 때 손 10 N 이 누르는 힘.
    move = 손이 간 거리. 힘은 손이 간 거리 나누기 틈이 줄어든 거리(가상 일)이고, 다른 한도를 두거나 밀려나는 자리를 빼지 않음.
    앞이 다른 부품에 덮여 손가락이 못 들어갈 자리도 빼지 않고 모두 셈. 돌려줌 (가장 큰 힘, 자세 번호, 닫히는 점 수)"""
    rims = [_rim(g) for g in sa]
    m = min(len(p) for p, _ in rims)
    P_, N_ = np.array([p[:m] for p, _ in rims]), np.array([q[:m] for _, q in rims])
    ks = range(len(sa))
    fits = lambda d: np.array([shapely.distance(shapely.points(P_[k] + d / 2 * N_[k]), sb[k]) >= d / 2 - 1e-6 for k in ks])   # noqa: E731
    keep = np.where(fits(FING_D).any(axis=0) & ~fits(12.0).all(axis=0))[0]
    if not len(keep):
        return 0.0, -1, 0
    P_, N_ = P_[:, keep], N_[:, keep]
    g = np.array([disc_fit(P_[k], N_[k], sb[k]) for k in ks])
    # 앞에서 볼 때 점이 나 위에 겹친 자세는 앞뒤로 포개진 것이라 두 몸 사이가 아님(손가락은 나 의 앞면 위에 놓임)
    out_ = np.array([shapely.distance(shapely.points(P_[k]), sb[k]) > 0 for k in ks])
    best, cnt = (0.0, -1), 0
    for i in np.where((np.where(out_, g, 0.0).max(axis=0) >= FING_D) & (np.where(out_, g, 99.0).min(axis=0) < 12.0))[0]:
        cnt += 1
        for k in np.where(((g[:-1, i] < 12.0) != (g[1:, i] < 12.0)) & out_[:-1, i] & out_[1:, i])[0]:
            w = float(HAND * abs(move[k + 1] - move[k]) / max(abs(g[k + 1, i] - g[k, i]), 1e-9))
            if w > best[0]:
                best = (w, int(k))
    return (*best, cnt)


def _smooth(g):
    """모서리를 0.4 둥글게 부풀려(조금 넓게 = 나쁜 쪽) 바깥쪽 방향이 끊기지 않게 함"""
    return g.buffer(0.4, 6).simplify(0.02)


def fronts(s, up=None, low=None):
    """앞에서 본 모양(구멍은 메움). up, low 를 주면 그 턱 각으로"""
    d = dl_of(float(s))
    tr = lambda g: _smooth(affinity.translate(g, X_CL + float(s), CY))   # noqa: E731
    return {"위 턱": _smooth(Polygon(jaw_at2("U", d if up is None else up).exterior)), "아래 턱": _smooth(Polygon(jaw_at2("L", d if low is None else low).exterior)),
            "죔쇠 막대": tr(unary_union([bar_plan0(), bar_end()])), "손잡이 꼬치": box(HX0 + s - SKR, CY - SK_H / 2, HX0 + s + SKR, CY + SK_H / 2)}


@lru_cache(None)
def fixed_fronts():
    n = NECK + KG
    d = {"받침판": Polygon(base_plan().exterior), "작업대 위쪽 턱": box(SLAB_X[0], CY + n, SLAB_X[1], CY + SLAB_HW), "작업대 아래쪽 턱": box(SLAB_X[0], CY - SLAB_HW, SLAB_X[1], CY - n),
         "바닥판": box(K.BOARD_X[0], 0.0, K.BOARD_X[1], K.BASE_TOP)}
    for w in "UL":
        d[f"{NM[w]} 축 기둥"] = affinity.translate(unary_union([circ(R_A), ear_plan(w)]).buffer(0.01), *A_ALL[w])
        d[f"{NM[w]} 막는 기둥"] = circ(STOP_R, stop_xy(w))
    return {k: _smooth(g) for k, g in d.items()}


@lru_cache(None)
def pinch():
    """짝마다 두 쪽 둘레 점을 모두 따라감. (1) 막대를 손 10 N 으로 밀거나 뺄 때: 움직이는 넷끼리와 고정된 모든 것(판·작업대까지), (2) 위 턱의 끝을 손 10 N 으로 직접 돌릴 때(막대를 다 뺀 자리와 꼬리에 닿기 직전 자리.
    아래 턱은 위아래로 뒤집힌 같은 모양): 위 턱과 모든 것. [(경우, 가, 나, 힘, 닫히는 점 수)]"""
    us = np.concatenate([np.linspace(0.0, S_TOUCH, 37), np.linspace(S_TOUCH, STROKE, 31)[1:]])      # 턱이 움직이기 시작하는 자리를 마디로
    dl = np.linspace(0.0, OPEN, 25)
    names, fixed = ["위 턱", "아래 턱", "죔쇠 막대", "손잡이 꼬치"], list(fixed_fronts())
    runs = [("막대를 밀 때", [fronts(float(u)) for u in us], us, [(a, b) for a, b in itertools.combinations(names, 2)] + [(a, b) for a in names for b in fixed])]
    for nm, s in (("턱 끝을 밀 때, 막대를 다 뺌", STROKE), ("턱 끝을 밀 때, 막대가 꼬리 앞", S_TOUCH)):
        runs.append((nm, [fronts(s, float(d), OPEN) for d in dl], dl * DEG * R_TILT, [("위 턱", b) for b in names[1:] + fixed]))
    out = []
    for nm, fr, mv, pairs in runs:
        for a, b in pairs:
            if {a, b} == {"죔쇠 막대", "손잡이 꼬치"}:
                continue
            sa, sb = [f[a] for f in fr], [f[b] if b in f else fixed_fronts()[b] for f in fr]
            if min(x.distance(y) for x, y in zip(sa, sb)) >= FING_D:
                continue
            r1, r2 = pinch_points(sa, sb, mv), pinch_points(sb, sa, mv)
            out.append((nm, a, b, max(r1[0], r2[0]), r1[2] + r2[2]))
    return out


@lru_cache(None)
def nose_gap():
    """막대 모서리가 꼬리에 닿기 시작한 때부터 문 자리까지, 막대 끝(앞코 둘레)과 두 꼬리 사이에 들어가는 가장 굵은 원의 지름"""
    w = 0.0
    for s in np.linspace(0.0, S_TOUCH, 15):
        f = fronts(float(s))
        p, n = _rim(f["죔쇠 막대"])
        u = f["위 턱"].union(f["아래 턱"])
        k = (p[:, 0] < X_CL + s + CHAM) & (n[:, 0] < -0.3) & (shapely.distance(shapely.points(p), u) > 0)      # 막대 끝에서 왼쪽을 보는 점 모두
        w = max(w, float(disc_fit(p[k], n[k], u).max()))
    return w


# ═════════════════ 조립 순서 ═════════════════
@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st = statics()
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    move = lambda m, oth, d, L, step: max(hits(m.translate(tuple(float(z) * q for q in d)), oth) for z in np.arange(0.0, L + 0.01, step))   # noqa: E731
    out, cur = [], [st["뒤판"], st["바닥판"]]
    out.append(("받침", move(st["받침"], cur, (0, 0, 1), 30.0, 2.0)))
    cur.append(st["받침"])
    for n in PEG_NAMES.values():
        out.append(("받침 꼬치", move(st[n], cur, (0, 0, 1), 30.0, 3.0)))
    cur += [st[n] for n in PEG_NAMES.values()]
    for w in "UL":
        out.append((f"{NM[w]} 끼우기", move(jaw_solid(w, DL_KEY), cur, (0, 0, 1), 34.0, 0.5)))
        out.append((f"{NM[w]} 돌리기", max(hits(jaw_solid(w, float(d)), cur) for d in np.arange(DL_KEY, OPEN + 0.01, 0.6))))
        cur.append(jaw_solid(w, OPEN))
    out.append(("막대를 오른쪽에서 밀어 넣기", move(bar_solid(STROKE), cur, (1, 0, 0), 150.0, 1.5)))
    cur.append(bar_solid(STROKE))
    out.append(("멈춤 꼬치", move(st["멈춤 꼬치"], cur, (0, 0, 1), 45.0, 2.0)))
    cur.append(st["멈춤 꼬치"])
    out.append(("손잡이 꼬치", move(handle_solid(STROKE), cur, (0, 1, 0), 50.0, 2.0)))
    return out


@lru_cache(None)
def fast():
    """막대를 1초에 두 번 오가게 할 때(사인 왕복): (드는 손 힘 N, 가운데에서 가장 빠를 때 그대로 턱에 부딪히면 생기는 힘 N, 막대 무게 g)"""
    m = float(bar_solid(0).volume()) * 1.24e-6
    w, amp = 4 * math.pi, STROKE / 2000.0
    n = contact(0.0)[1]
    g = jaw_plan().difference(windows("L")), jaw_plan().difference(windows("U"))
    k = []
    for q, x, L in ((g[0], -28.0, 44.0), (g[1], 28.0, 45.0)):       # 팔 가운데 단면으로 셈한 굳기(E = 3500)
        wd, zi = cut_props(q, x)
        k.append(3 * 3500.0 * TT * zi * wd / 2 / L ** 3)
    k.append(3 * 3500.0 * math.pi * R_A ** 4 / 4 / (Z_MID["L"] - T) ** 3)
    kn = 1.0 / sum(1.0 / q for q in k)                                # 꼬리에 직각인 쪽
    kx = 2 * kn * float(n[0]) ** 2                                    # 두 턱, 막대 쪽
    return m * amp * w * w + slow_hand()[0], math.sqrt(m * (amp * w) ** 2 * kx * 1000.0), m * 1000


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m, flip=False):
    if flip:
        m = m.rotate((0.0, 180.0, 0.0))
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
up_make = lru_cache(None)(lambda: _flat(jaw_local("U")))
low_make = lru_cache(None)(lambda: _flat(jaw_local("L"), True))
bar_make = lru_cache(None)(lambda: _flat(bar_local(), True))

PARTS = [
    dict(file="174-base.stl", label="받침(홈 난 작업대, 턱 축 기둥 둘, 막는 기둥 둘 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 홈 턱과 귀 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="174-jaw-up.stl", label="위 턱", count=1, make=up_make, pose="얇은 갈고리와 꼬리가 바닥에 닿게 놓고 둥근 통이 위로 서게 뽑아요"),
    dict(file="174-jaw-low.stl", label="아래 턱", count=1, make=low_make, pose="창이 난 꼬리 쪽이 바닥에 닿게 놓고 둥근 통이 위로 서게 뽑아요"),
    dict(file="174-bar.stl", label="죔쇠 막대", count=1, make=bar_make, pose="앞면을 바닥에 놓고 넓은 등줄기가 위로 가게 뽑아요. 손잡이 구멍 천장이 뾰족해서 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_H, count=1, use="손잡이(막대 오른쪽 끝을 위아래로 지남)", at=[]),
    dict(len=SK_ST, count=1, use="멈춤 꼬치(막대의 긴 구멍을 지나 뒤판에)", at=[H_ST]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침 꼬치(받침을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생에게 ═════════════════
CUT = {n: sum(q["count"] for q in SKEWERS if q["len"] == n) for n in sorted({q["len"] for q in SKEWERS}, reverse=True)}
CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in CUT.items())
LIFT = solid_motion()["U"]["lift"]
DEAD = -min(solid_motion()[w]["play"][1] for w in "UL")   # 축 구멍 틈 때문에 막대를 더 밀어야 하는 거리(입체로 잼)
SQ = {mu: squeeze(mu) for mu in (0.0, 0.2, 0.3, 0.5)}

GUIDE = dict(
    principle="이 장치는 목수가 나무 판을 붙잡아 두는 죔쇠(꽉 무는 도구)예요. 위아래 턱 두 개는 저마다 기둥 하나를 축으로 돌아요. 두 턱의 가는 꼬리는 왼쪽에서 앞뒤로 엇갈려 있어요. "
              "막대를 턱 사이로 밀어 넣으면 막대 끝이 두 꼬리를 위아래로 벌려요. 꼬리가 벌어지면 반대쪽의 둥근 갈고리는 안으로 돌아와 막대의 윗면과 아랫면을 물어요. 막대를 세게 밀수록 세게 물어요. "
              "막대를 오른쪽으로 빼면 다시 풀려요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞에 대요. 가운데에 홈이 난 긴 턱이 작업대예요. 꼬치 구멍이 하나만 튀어나온 쪽이 왼쪽이에요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. {H_ST} 구멍은 아직 비워 둬요.",
        "위 턱은 갈고리(둥글게 굽은 끝) 쪽이 얇고 창이 난 턱이에요. 갈고리가 오른쪽, 둥근 통이 앞쪽으로 오게 들어요. 갈고리를 작업대 위까지 깊이 내린 채 위쪽 기둥에 대요. "
        "기둥 끝에는 귀(작은 혀) 두 개가 있어요. 턱 구멍의 홈을 귀에 맞춰 끝까지 밀어요. 그다음 갈고리를 위로 돌려 막는 기둥에 닿게 해요. 이제 귀에 걸려 앞으로 빠지지 않아요.",
        "아래 턱은 꼬리 쪽이 얇고 창이 난 턱이에요. 갈고리가 오른쪽, 둥근 통이 뒤쪽으로 오게 들어요. 갈고리를 작업대 위까지 올린 채 아래쪽 기둥에 끼우고, 갈고리를 아래로 돌려요. 아래 턱의 꼬리가 위 턱의 꼬리 앞을 지나가요.",
        "막대의 넓은 등줄기를 뒤로 가게 들어요. 앞코(가운데가 뾰족하게 나온 끝)가 왼쪽이에요. 등줄기를 작업대 홈의 오른쪽 끝에 맞춰 왼쪽으로 밀어 넣어요. 긴 구멍 속에 "
        f"{H_ST} 구멍이 보이면 멈춰요.",
        f"{SK_ST} mm 꼬치를 막대의 긴 구멍으로 넣어 {H_ST} 구멍에 꽂아요. 뒤판 뒤로 2 mm 나오게 밀어요. 이 꼬치는 막대가 홈에서 빠지지 않게 막아요. 막대가 있으면 턱도 끼우던 자리로 돌아가지 못해요.",
        f"{SK_H} mm 꼬치를 막대 오른쪽 끝의 구멍에 위에서 아래로 밀어 넣어요. 위아래로 똑같이 나오게 해요. 이 꼬치가 손잡이예요.",
        f"손잡이의 위아래를 두 손가락으로 잡고 막대를 왼쪽으로 밀어요. {STROKE - S_TOUCH:.0f} mm쯤 가면 막대 끝이 꼬리에 닿고, 거기서 {S_TOUCH:.0f} mm쯤 더 밀면 갈고리가 막대를 물어요. 축 구멍에 틈이 있어서 꽉 물 때까지 {DEAD:.0f} mm쯤 더 들어가기도 해요. "
        "막대를 오른쪽으로 빼면 두 턱이 제 무게로 벌어져요. 막대를 밀 때는 꼬리와 막대 끝 사이에 손가락을 넣지 않아요.",
    ],
    ask=["막대를 밀 때 꼬리와 갈고리는 서로 어느 쪽으로 움직이나요? 기둥이 가운데에 있다는 것과 이어서 말해 보세요.",
         "갈고리가 막대를 문 뒤에 막대를 왼쪽으로 더 밀 때와 오른쪽으로 당길 때, 어느 쪽이 더 단단한가요? 목수가 대패를 어느 쪽으로 밀어야 나무 판이 안 밀려날까요?"],
    simplify=[
        f"턱의 겉모양은 책의 그림을 그대로 본떴어요. 두 기둥 사이({2 * PD:.0f} mm), 막대 폭({2 * HB:.0f} mm), 턱이 벌어지는 각(6도쯤)은 3D 설계(책의 기계를 본뜬 컴퓨터 모형)와 같아요. 구멍 자리에 맞추려고 전체를 왼쪽으로 22.5 mm, 위로 5 mm 옮겼어요.",
        "책에서는 막대가 작업대 위에 그냥 놓여 있어요. 여기서는 무대가 서 있어서 막대가 떨어져요. 그래서 막대 뒤에 넓은 등줄기를 붙이고 작업대에 홈을 냈어요.",
        f"3D 설계에서는 막대가 41 mm 빠져요. 여기서는 {STROKE:.0f} mm만 빠져요. 막대가 홈에 길게 물려 있어야 비스듬히 밀어도 끼지 않아요. 턱은 막대가 {S_TOUCH:.0f} mm 빠졌을 때 이미 다 벌어져요. 막대는 손잡이를 달려고 더 길게 했어요.",
        "책의 나사 두 개는 받침과 한 몸인 기둥으로 바꿨어요. 나사 머리 대신 귀 두 개가 턱을 붙잡아요.",
        "책에는 턱을 다시 벌리는 장치가 없어요. 막대를 뺄 때 턱이 그냥 밀려나요. 여기서는 위 턱의 갈고리 쪽과 아래 턱의 꼬리 쪽을 얇게 만들고 창을 냈어요. 그래서 막대를 빼면 턱이 제 무게로 벌어져요. 너무 벌어지지 않게 막는 기둥도 두 개 더했어요.",
        f"갈고리 하나가 무는 힘은 손으로 미는 힘의 {SQ[0.5]:.1f}배에서 {SQ[0.2]:.1f}배쯤이에요. 플라스틱이 미끄러울수록 세게 물어요.",
        f"책의 막대 끝은 평평해요. 여기서는 끝 가운데에 길이 {NOSE_L:.0f} mm 앞코를 붙였어요. 막대가 꼬리를 벌리기 시작할 때 앞코가 꼬리와 막대 사이의 빈틈을 채워서 손가락이 세게 물리지 않아요. 꼬리를 미는 곳은 책처럼 막대의 두 모서리예요.",
    ],
    note="네 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 벽 5겹(바깥 테두리를 다섯 번 찍는 두께) 이상으로 해요. 턱 두 개는 채움(속을 채우는 비율)을 70퍼센트 이상으로 해요. 무거운 쪽 속이 비면 벌어지는 힘이 약해져요. "
         "받침과 막대는 채움 50퍼센트 이상이면 돼요. 무대는 꼭 똑바로 세워서 써요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    # 앞뒤(z) 쪽으로 얇은 곳: 홈 바닥, 홈 턱의 목 쪽 끝, 막대 긴 구멍 옆, 손잡이 구멍 앞
    ex = {"홈 바닥": Z_FL, "홈 턱": ZS - (Z_L0 + KG * math.tan(22.5 * DEG) + FOOT - NECK), "막대 긴 구멍 옆": HB - SKR - 0.45, "손잡이 구멍 앞": Z_BT - Z_H - K.FIT_D / 2, "턱 얇은 곳": TT}
    return out, ex


def check():
    rows = []
    bs = [m.bounding_box() for s in (0.0, S_TOUCH, STROKE) for m in movers(s).values()] + [base_asm().bounding_box()]
    lo_x, hi_x, lo_y, hi_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    holes = H_ANCH + (H_ST,)
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 받침과 움직이는 부품이 뒤판 안", all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP and hi_y <= K.BOARD_Y[1],
                      f"받침 꼬치 {'·'.join(H_ANCH)}, 멈춤 꼬치 {H_ST}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    sm = solid_motion()
    ok = all(abs(v["free"][0]) < 0.05 and abs(v["free"][1]) < 0.3 and abs(v["open"] - OPEN) < 0.15 for v in sm.values()) and PD == 31.0 and HB == 9.5
    rows.append(K.row("원본과 같은 움직임(실제 입체로 잼): 문 자리에서 갈고리가 막대에 닿고, 빼면 5.7도 벌어짐", ok,
                      "; ".join(f"{NM[w]} 갈고리가 닿는 각 {v['free'][0]:.2f}도, 그때 막대 끝이 꼬리에 닿는 자리 {v['free'][1]:.2f} mm, 막는 기둥에 닿는 각 {v['open']:.2f}도(원본 {OPEN:.2f}, 축 틈까지 {v['open_max']:.2f}), 갈고리가 들리는 높이 {v['lift']:.2f} mm" for w, v in sm.items())
                      + f". 원본 윤곽(판화 점 {len(RAW)}개), 축과 막대 가운데 줄 사이 {PD:g}, 막대 반폭 {HB:g}"))
    sm_s = [dl_of(float(s)) for s in np.arange(0.0, STROKE + 0.1, 0.5)]
    order = all(b >= a - 1e-6 for a, b in zip(sm_s, sm_s[1:]))
    vw = []
    for d in (0.5, 1.5, 2.5, 3.5, 4.5, 5.3):
        dx = (tip_touch(d + 0.2) - tip_touch(d - 0.2)) / (0.4 * DEG)
        vw.append(jaw_forces("U", d, 0.0, 1.0, False)[1] / dx - 1)
    rows.append(K.row("막대를 뺄수록 턱이 벌어지기만 하고, 힘 풀이가 움직임과 맞음(일의 양)", order and max(abs(v) for v in vw) < 0.05,
                      f"막대 0.5 mm 마다 턱 각이 줄지 않음. 마찰 0 일 때 닫는 돌림힘과 (막대가 간 거리 나누기 턱이 돈 각)이 어긋나는 비율 {', '.join(f'{v * 100:.1f}' for v in vw)} 퍼센트"))
    ok = S_MARG - DEAD >= 1.0 and f"{DEAD:.0f} mm쯤 더 들어가기도" in GUIDE["steps"][7]
    rows.append(K.row("헛도는 양을 입체로 재서 글에 적음, 멈춤 꼬치보다 먼저 꽉 뭄", ok,
                      "턱이 축 틈만큼 막대에서 멀어졌을 때 꽉 물기까지 더 미는 거리 " + ", ".join(f"{NM[w]} {-v['play'][1]:.2f}" for w, v in sm.items()) + f" mm, 멈춤 꼬치까지 남은 거리 {S_MARG:g} mm"))
    v1, w1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(막대가 오가는 내내)", v1 <= TOL_V, f"{len(S_GRID)}자세(1 mm 마다, 문 자리와 꼬리에 닿는 자리 둘레 0.25 mm 마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1 if v1 > 1e-6 else ''}"))
    tg = tilt_gaps()
    rows.append(K.row("턱이 기둥에서 기울고 앞뒤로 놀아도 서로와 받침에 안 닿음(실제 입체, 여덟 방향)", tg[0] >= 0.3, f"구멍 길이 {HUB_L:g} mm, 틈만큼 {JAW_TILT:.2f}도씩 서로 반대로 기울이고 0.4 mm 씩 반대로 밀었을 때 가장 가까운 {tg[1]} {tg[0]:.2f} mm"))
    po = pull_out()
    rows.append(K.row("손으로 당겨도 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 옮겨 봄)", all(p <= 1.0 and v > 0.3 for p, v in po.values()),
                      "; ".join(f"{k} {p:.2f} mm 놀고 그 뒤로 걸림(가장 적게 {v:.1f} 세제곱 mm)" for k, (p, v) in po.items())))
    lo = {w: sm[w]["play"][0] for w in "UL"}
    kc = [ear_cover(w, DL_KEY) for w in "UL"]
    cv = min(ear_cover(w, d) for w in "UL" for d in np.arange(lo[w], sm[w]["open_max"] + 0.1, 0.5))
    rows.append(K.row("귀: 끼우는 각에서만 홈을 지나고, 막대가 있으면 그 각으로 못 감", max(kc) < 0.01 and cv >= 5.0 and min(lo.values()) > DL_KEY + 20,
                      f"끼우는 각 {-DL_KEY:g}도(문 자리보다 더 닫힌 쪽)에서 걸리는 넓이 {max(kc):.2f}, 일할 때 {cv:.1f} 제곱 mm 넘게 덮음. 막대가 갈고리 사이에 있어 입체로 잰 가장 닫힌 각이 {-min(lo.values()):.2f}도. 막대는 멈춤 꼬치가, 멈춤 꼬치는 받침과 뒤판의 꼭 끼는 구멍이 붙잡음"))
    ld = {(n, th): bar_lock(e, th) for n, e in (("가운데", 0.0), ("한쪽 끝", H_ECC)) for th in (0, 15)}
    lb = min(v[0] for v in ld.values())
    rows.append(K.row(f"막대가 홈에서 안 끼임: 끼이기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", lb >= LOCK_NEED,
                      "모든 접촉에 같은 마찰. 밀 때와 뺄 때, 막대 세 자리, 손잡이 가운데와 한쪽 끝만, 곧게와 15도 비스듬히 여덟 방향: " + ", ".join(f"{n} {th}도 {v[0]:.3f}" for (n, th), v in ld.items())
                      + f". 홈에 물린 길이 {X_ENG(STROKE)[1] - X_ENG(STROKE)[0]:.0f}~{X_ENG(0.0)[1] - X_ENG(0.0)[0]:.0f} mm"))
    ja, jb = jaw_lock()
    rows.append(K.row(f"턱이 안 끼임: 끼이기 시작하는 마찰 계수 {LOCK_NEED:g} 이상(닫힐 때, 풀릴 때)", min(ja, jb) >= LOCK_NEED, f"꼬리·갈고리·축에 같은 마찰, 턱이 기우는 힘까지. 막대를 밀어도 턱이 안 닫히기 시작 {ja:.2f}, 문 막대를 빼도 안 벌어지기 시작 {jb:.2f}"))
    f5, f7, fl = fall(0.5), fall(0.77), fall(0.77, 0.15)
    tq = math.acos(1 - 2 * S_TOUCH / STROKE) / (4 * math.pi)       # 1초 2번 사인 왕복에서 막대가 문 자리부터 S_TOUCH 까지 가는 데 드는 초
    ok = all(v[1] >= 5.0 for v in f5.values()) and all(v[1] >= 1.1 for v in f7.values()) and all(v[1] >= 1.1 for v in fl.values()) and max(v[2] for v in f5.values()) < tq and "70퍼센트" in GUIDE["note"]
    rows.append(K.row("턱이 제 무게로 벌어짐: 축 마찰 0.5 의 5배, 0.77 의 1.1배 이상, 1초에 두 번 오가도 따라옴", ok,
                      "; ".join(f"{NM[w]} {f5[w][0]:.0f} 그램, {f5[w][1]:.1f}배와 {f7[w][1]:.1f}배, 다 벌어지는 데 {f5[w][2]:.3f}초" for w in "UL") + f"(채움 {FILL * 100:.0f} 퍼센트로 셈한 무게중심). 채움 15 퍼센트로 잘못 뽑아도 마찰 0.77 에서 {min(v[1] for v in fl.values()):.1f}배라 벌어지긴 함. 막대가 그만큼 빠지는 데 {tq:.3f}초. 원본에는 벌리는 장치가 없다고 글에 적음"))
    sh, fa = slow_hand(), fast()
    rows.append(K.row("손 힘: 천천히 움직일 때와 1초에 두 번 오갈 때 10 뉴턴 아래, 빨리 부딪혀도 10 뉴턴 아래", sh[0] < HAND and fa[0] < HAND and fa[1] < HAND,
                      f"천천히 가장 클 때 {sh[0]:.2f} 뉴턴(마찰 {sh[1][0]:g}), 1초에 두 번 {fa[0]:.2f}, 막대({fa[2]:.0f} 그램)가 가장 빠를 때 그대로 턱에 부딪히면 {fa[1]:.1f} 뉴턴"))
    ok = all(SQ[b] < SQ[a] for a, b in ((0.0, 0.2), (0.2, 0.3), (0.3, 0.5))) and SQ[0.5] > 0.3 and f"{SQ[0.5]:.1f}배에서 {SQ[0.2]:.1f}배" in GUIDE["simplify"][5]
    rows.append(K.row("갈고리가 무는 힘이 글과 같음", ok, "갈고리 하나가 누르는 힘 나누기 손 힘(마찰 0·0.2·0.3·0.5): " + "·".join(f"{SQ[m]:.2f}" for m in (0.0, 0.2, 0.3, 0.5))))
    sr, pk = stress_rows(), jaw_peaks()
    rows.append(K.row(f"부러지지 않음(마찰 0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
                      f"경우: 손 10 뉴턴을 턱 하나가 혼자 다 받음(다른 턱은 안 닿음), 갈고리에 무엇이 끼어 어느 각(0.1도마다)에서 막혀도, 벌어지지 않은 턱에 막대를 다시 밀어도(닿는 곳이 같음), 턱을 손으로 붙잡아도(붙잡는 힘이 50 뉴턴까지 자라게 축 가까이), 턱 끝을 10 뉴턴으로 앞·옆·비스듬히, 손잡이를 26방향으로. "
                      f"꼬리 힘 최대 {max(v[0] for v in pk.values()):.0f}, 갈고리 {max(v[1] for v in pk.values()):.0f}, 축 {max(v[2] for v in pk.values()):.0f} 뉴턴, 홈 한 자리 {keel_peak():.0f}. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr)))
    ap_ = anchor_pull()
    rows.append(K.row(f"받침 꼬치({'·'.join(H_ANCH)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향, 턱을 붙잡는 힘 {HOLD:g} 뉴턴은 네 방향. 멈춤 꼬치는 셈에서 뺌"))
    fd, fw = finger_scan()
    ftip = Z_H + SKR
    rows.append(K.row(f"손잡이: 막대에 8 mm 넘게 물림, 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 다른 부품·뒤판·바닥판과 {FING_NEED:.1f} mm 이상", 2 * END_HW >= 8 and max(ftip, SK_BACK + SK_ST) <= TIP and fd >= FING_NEED and SK_H / 2 - END_HW >= FING_L,
                      f"물림 {2 * END_HW:.1f}, 위아래로 {SK_H / 2 - END_HW:.1f} mm 씩 나옴, 가장 가까운 것 {fw} {fd:.1f} mm(1 mm 마다)"))
    pn = pinch()
    rows.append(K.row(f"손가락 끼임(n130·n164 방식, 점마다): 손가락(지름 16)이 들어갔다가 닫히는 틈은 틈 12 mm 에서 누르는 힘 {PAIN / 4 / 1.1:.1f} 뉴턴 아래", all(p[3] <= PAIN / 4 / 1.1 for p in pn) and nose_gap() < 6.0,
                      f"움직이는 것끼리와 고정된 것(판·작업대·기둥·바닥판까지) {len(pn)}경우의 두 쪽 둘레를 0.4 mm 마다 따라감. 앞이 덮인 자리도 빼지 않음. 큰 것부터: "
                      + "; ".join(f"{nm} {a}~{b} {w:.1f} 뉴턴({n}점)" for nm, a, b, w, n in sorted(pn, key=lambda q: -q[3])[:6]) + ". 막대가 꼬리에 닿을 때는 앞코가 틈을 이미 메워, 앞코 앞에 들어가는 가장 굵은 원이 지름 " + f"{nose_gap():.1f} mm(6 아래라 손가락 끝도 못 들어감)"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼우고 돌릴 때 걸리는 데 없음", w <= TOL_V, ", ".join(dict.fromkeys(nm for nm, _ in ap)) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl, ex = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면, 앞뒤 쪽 얇은 곳까지)", min(list(wl.values()) + list(ex.values())) >= K.MIN_WALL - 1e-6,
                      ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS) + "; " + ", ".join(f"{k} {v:.2f}" for k, v in ex.items())))
    ok = SK_BACK + SK_ST - Z_BT >= 1.0 and SK_BACK + SK_AN <= T + 0.01 and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 멈춤 꼬치가 막대 앞으로 1 mm 넘게 나옴", ok, f"{CUT_TXT}. 멈춤 꼬치 끝 {SK_BACK + SK_ST:g}(막대 앞면 {Z_BT:g}), 받침 꼬치 끝 {SK_BACK + SK_AN:g}(받침판 앞면 {T:g}). 멈춤 고리 없음"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    G = GUIDE["steps"]
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", G[0]))
    used = [int(x) for t_ in G[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + G + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in G[1] and cut == sorted(CUT.items()) and sorted(used) == sorted(q["len"] for q in SKEWERS) \
        and 5 <= len(G) <= 9 and all(h in G[1] for h in H_ANCH) and H_ST in G[5]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침": ("#fde3c4", "#b45309"), "작업대": ("#fdba74", "#b45309"), "위 턱": ("#93c5fd", "#1e40af"), "아래 턱": ("#fca5a5", "#991b1b"), "죔쇠 막대": ("#fde68a", "#92400e")}


def slab_fronts():
    n = NECK + KG
    return [box(SLAB_X[0], CY + n, SLAB_X[1], CY + SLAB_HW), box(SLAB_X[0], CY - SLAB_HW, SLAB_X[1], CY - n)]


def jaw_front(w, dl):
    """앞에서 본 턱(창과 축 구멍은 뚫린 대로)"""
    g = side_plan(w, jaw_plan().difference(windows(w)).difference(key_hole()))
    return affinity.translate(affinity.rotate(g, ang_of(w, dl), origin=(0, 0)), *A_ALL[w])


def bar_front(s):
    g = unary_union([bar_plan0(), bar_end()]).difference(LineString([(SLOT[0], 0), (SLOT[1], 0)]).buffer(SKR + 0.45))
    return affinity.translate(g, X_CL + s, CY)


def post_front(w):
    return affinity.translate(unary_union([circ(R_A), ear_plan(w)]), *A_ALL[w])


def handle_front(s):
    return box(HX0 + s - SKR, CY - SK_H / 2, HX0 + s + SKR, CY + SK_H / 2)


def slide_inset(f, x0, y0, scale, poses):
    """문 자리와 뺀 자리를 옆으로 나란히(원점 = 막대 가운데 줄). GLM 이 짠 함수(인자 검사를 빼고 글자 자리와 간격만 고침)"""
    for k, (title, up, low, bar, note) in enumerate(poses):
        f.at(x0 + 300 * k, y0, scale)
        for g, a, b in ((bar, "#fde68a", "#92400e"), (up, "#93c5fd", "#1e40af"), (low, "#fca5a5", "#991b1b")):
            f.path(g, a, b, 0.9, 0.95)
        lo_x, lo_y, hi_x, hi_y = unary_union([bar, up, low]).bounds
        f.text((lo_x + hi_x) / 2, hi_y + 6, title, "s", "middle")
        f.text((lo_x + hi_x) / 2, lo_y - 14, note, "s", "middle")


def draw_assembly():
    f = K.Fig(1200, 930)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 막대를 밀어 갈고리가 막대를 문 자세. 점선 = 막대를 뺐을 때의 턱", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    f.path(base_plan(), *COL["받침"], 0.9, 0.95)
    for g in slab_fronts():
        f.path(g, *COL["작업대"], 0.8, 0.95)
    for w in "UL":
        f.path(circ(STOP_R, stop_xy(w)), *COL["작업대"], 0.9, 1.0)
    f.path(bar_front(0.0), *COL["죔쇠 막대"], 0.9, 0.95)
    for w in "UL":
        f.path(jaw_front(w, 0.0), *COL[NM[w]], 0.9, 0.93)
        f.path(jaw_at2(w, OPEN), "none", COL[NM[w]][1], 0.8, 0.9, dash="4 3")
        f.path(post_front(w), *COL["작업대"], 0.9, 1.0)
    f.path(handle_front(0.0), *SKC, 0.9, 1.0)
    f.path(bar_front(0.0).intersection(box(HX0 - 6, 0, HX0 + 6, 200)), *COL["죔쇠 막대"], 0.9, 0.9)
    for h in H_ANCH + (H_ST,):
        f.skewer_end(*K.hole(h), h, dy=-6.5 if h != H_ST else 5.0)
    f.label(CX + 45, AU[1] + 6, 64, 158, "위 턱의 갈고리", "start")
    f.label(CX + 45, AL[1] - 6, 64, 24, "아래 턱의 갈고리", "start")
    f.label(-62, 112, -112, 132, "위 턱(꼬리가 뒤)", "start")
    f.label(X_CL - 5, CY + 2, -112, 146, "막대의 앞코", "start")
    f.label(-62, 68, -112, 48, "아래 턱(꼬리가 앞)", "start")
    f.label(AU[0] - 3, AU[1] + 2, -66, 158, "축 기둥과 귀(받침 한 몸)", "start")
    f.label(*stop_xy("U"), 64, 144, "막는 기둥", "start")
    f.label(48, CY + 14, 70, 122, "작업대(홈)", "start")
    f.label(66, CY - 4, 70, 60, "죔쇠 막대", "start")
    f.label(HX0, CY + 20, 86, 118 - 8, "손잡이 꼬치", "start")
    f.line(112, CY - 44, 86, CY - 44, "arr", False, True)
    f.text(99, CY - 52, "밀면 물어요", "s", "middle")
    f.text(850, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(900, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 60, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = movers(0.0)
    side = lambda m: K.D.man_project(m.rotate((0, 90, 0)))   # noqa: E731
    f.path(side(base_asm()), *COL["받침"], 0.9, 0.9)
    for h in H_ANCH:
        f.path(side(statics()[PEG_NAMES[h]]), *SKC, 0.8, 0.9)
    f.path(side(statics()["멈춤 꼬치"]), *SKC, 0.8, 0.9)
    for k in ("위 턱", "아래 턱", "죔쇠 막대"):
        f.path(side(d[k]), *COL[k], 0.9, 0.85)
    f.path(side(d["손잡이 꼬치"]), *SKC, 0.9, 1.0)
    f.label(30, 128, 48, 146, "위 턱", "start")
    f.label(24, 50, 48, 34, "아래 턱", "start")
    f.label(26, 93, 48, 100, "죔쇠 막대", "start")
    f.label(Z_H + 1, 76, 48, 80, "손잡이", "start")
    f.label(8, 104, 48, 118, "홈 난 작업대", "start")
    mv = lambda g: affinity.translate(g, -CX, -CY)   # noqa: E731
    pose_ = lambda s: (mv(jaw_front("U", dl_of(s))), mv(jaw_front("L", dl_of(s))), mv(bar_front(s)))   # noqa: E731
    slide_inset(f, 230, 780, 1.05, [("막대를 뺐을 때", *pose_(STROKE), f"갈고리가 {LIFT:.0f} mm쯤 떨어져요"), ("꼬리에 닿을 때", *pose_(S_TOUCH), "이제부터 꼬리를 벌려요"), ("다 밀었을 때", *pose_(0.0), "갈고리가 막대를 물어요")])
    K.notes(f, 890, ["● 막대 끝이 엇갈린 두 꼬리를 벌리면, 턱이 기둥을 축으로 돌아 반대쪽 갈고리가 막대를 물어요.",
                     "● 뒤에서 앞으로: 받침, 위 턱의 꼬리, 아래 턱의 꼬리. 귀와 홈이 부품을 붙잡아서 멈춤 고리가 없어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 800)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def put(m, cx, cy, title, lines=()):
        s_ = 2.6
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s_)
        g.text(cx, cy - hh * s_ - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s_ + 42 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 290, 250, "받침", [f"축 기둥 지름 {2 * R_A:g}(끝에 귀 둘), 두 기둥 사이 {2 * PD:g}", f"꼬치 구멍 {len(H_ANCH) + 1}개, 홈 바닥 폭 {2 * (FOOT + KG):.1f}"])
    put(up_make(), 850, 170, "위 턱", [f"갈고리와 꼬리 두께 {TT:g}, 가운데 두께 {HUB_L:g}, 축 구멍 지름 {2 * R_J:.1f}"])
    put(low_make(), 850, 440, "아래 턱", [f"꼬리 두께 {TT:g}, 갈고리 두께 {JZ[1] - JZ[0]:.1f}, 축 구멍 지름 {2 * R_J:.1f}", "앞면을 바닥에 놓아 좌우가 뒤집혀 보여요"])
    put(bar_make(), 290, 590, "죔쇠 막대", [f"폭 {2 * HB:g}, 등줄기 폭 {2 * FOOT:g}, 두께 {Z_BT - Z_FT:.1f}, 긴 구멍 {SLOT[1] - SLOT[0] + K.SKEWER_D + 0.9:.0f}", "앞면을 바닥에 놓아 좌우가 뒤집혀 보여요"])
    K.notes(g, 740, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    pegs, sks = list(H_ANCH), list(H_ANCH) + [H_ST]
    G = GUIDE["steps"]
    base = [base_plan()] + slab_fronts() + [circ(STOP_R, stop_xy(w)) for w in "UL"] + [post_front(w) for w in "UL"]
    up, low = [jaw_front("U", OPEN), post_front("U")], [jaw_front("L", OPEN), post_front("L")]
    barv = lambda s: [bar_front(s)]   # noqa: E731
    steps = [
        dict(cap=G[0]),
        dict(cap=G[1], new=base, sk=pegs),
        dict(cap=G[2], new=[jaw_front("U", DL_KEY), post_front("U")], old=base, sk_old=pegs, spin=[(*AU, 64, -48, -8)]),
        dict(cap=G[3], new=[jaw_front("L", DL_KEY), post_front("L")], old=base + up, sk_old=pegs, spin=[(*AL, 64, 48, 8)]),
        dict(cap=G[4], new=barv(STROKE), old=base + up + low, sk_old=pegs, arrows=[(112, CY + 18, 82, CY + 18)]),
        dict(cap=G[5], new=[circ(SKR, K.hole(H_ST))], old=base + barv(STROKE) + up + low, sk=[H_ST], sk_old=pegs,
             stack=[("뒤판", 6.0, "board"), ("받침", Z_FL, "old"), ("", Z_FT - Z_FL, "gap"), ("막대", Z_BT - Z_FT, "old"), ("", SK_BACK + SK_ST - Z_BT, "gap")], stack_title="멈춤 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=G[6], new=[handle_front(STROKE)], old=base + barv(STROKE) + up + low, sk_old=sks, arrows=[(HX0 + STROKE - 12, 140, HX0 + STROKE - 12, 118)]),
        dict(cap=G[7], old=base + [handle_front(0.0)] + barv(0.0) + [jaw_front("U", 0.0), post_front("U"), jaw_front("L", 0.0), post_front("L")], sk_old=sks, arrows=[(112, CY + 32, 86, CY + 32)]),
    ]
    for st in steps:                                       # 턱 꼬리가 가린 왼쪽 줄 번호는 위에 다시 적음
        g = st.get("old", []) + st.get("new", [])
        pt = [(-110.5, K.hole(f"A{j}")[1] - 1.2, str(j)) for j in range(1, 16)]
        st["text"] = [q for q in pt if any(k.distance(Point(q[0], q[1] + 1.2)) < 3.5 for k in g)]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=340,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    G, st = GUIDE["steps"], statics()
    pr = lambda f_, m: dict(kind="print", file=f"174-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=18, zoom=1.0), steps=[
        dict(text=G[0], add=[]),
        dict(text=G[1], add=[pr("base", st["받침"])] + [dict(kind="skewer", len=SK_AN, at=h, solid=st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=G[2], add=[pr("jaw-up", jaw_solid("U", OPEN))]),
        dict(text=G[3], add=[pr("jaw-low", jaw_solid("L", OPEN))]),
        dict(text=G[4], add=[pr("bar", bar_solid(STROKE))]),
        dict(text=G[5], add=[dict(kind="skewer", len=SK_ST, at=H_ST, solid=st["멈춤 꼬치"])]),
        dict(text=G[6], add=[dict(kind="skewer", len=SK_H, at="손잡이", solid=handle_solid(STROKE))]),
        dict(text=G[7], add=[]),
    ])
