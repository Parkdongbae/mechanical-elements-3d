# 180 한쪽 죔쇠(목수 작업대 죔쇠) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m180.ts, 키트 kit/k180.ts(K180·clamp180), 설계표 docs/mm507-sheets/180.md.
# 원문: This only differs from 174 in being composed of a single pivoted clamp operating in connection with a fixed side-piece.
#
# 원본(모델 × 50 mm) 그대로: 죔쇠 윤곽(판화 px), 축과 옆판·작업물의 자리 관계, 작업물 폭 16, 내려가는 거리 16, 풀림 각 5.7도(0.1 rad), 작업물 윗모서리가 죔쇠 위쪽 안쪽 면을 밀어 갈고리가 무는 원리.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 전체를 오른쪽 0.8·위로 7.8 옮김, 작업물 뒤에 등줄기와 홈, 작업물을 위아래로 길게, 맨 위에 손잡이 꼬치(위로 당김), 나사 대신 옆판과 한 몸인 기둥(귀 넷), 죔쇠 위 끝이 옆판 앞으로 지나감, 팔은 두껍게·몸통은 창을 내어 가볍게(제 무게로 풀리게).
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z -6~0). 조립 입체는 모두 이 좌표.
# 죔쇠 각 f(도, 반시계 +): 0 = 문 각, 5.73 = 풀림. 작업물 자리 s(mm): 0 = 꽉 문 자리, + = 아래로 내린 거리(16 까지).
# 검토에서 바꾼 것: 작업물 윗면 왼쪽 앞을 파내고 갈고리 위 오목한 곳을 메움(끼임), 위 팔 끝을 더 두껍게(제 무게로 풀림), 귀를 두껍게.
# 앞뒤(z) 쌓기: 판 0~7 · 홈 둘레 0~11 · 죔쇠 밑 받침 띠 0~15 · 죔쇠 15.4~(몸통 21.4, 팔 37, 팔 끝 45, 가운데 통 35.6) · 작업물 3.4~20(위로 뻗은 등줄기 14.4 까지) · 옆판 0~20.5 · 귀 끝 41.6 · 손잡이 꼬치 높이 8.2
import io
import itertools
import math
import re
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 180
NAME = "한쪽 죔쇠"
MODEL = "m180"
DEG = math.pi / 180
RT = math.sqrt(0.5)
U_ = K.UNIT

# ═════════════════ 원본 값(kit/k180.ts K180 × 50) ═════════════════
PXS = 0.0068 * U_                                        # 판화 1 px = 0.34 mm
OPEN = 0.1 / DEG                                         # 풀림 각 5.73도
DROP = 0.32 * U_                                         # 작업물이 내려가는 거리 16
M_LEN = 1.75 * U_                                        # 원본 작업물 길이 87.5
RAW = [(150.0, 33.0), (160.0, 31.5), (170.0, 32.0), (183.0, 36.0), (200.0, 43.0), (230.0, 58.0), (250.0, 72.0), (270.0, 96.0), (288.0, 125.0), (305.0, 148.0), (318.0, 170.0), (330.0, 200.0),
       (338.0, 230.0), (343.0, 260.0), (346.0, 290.0), (346.0, 320.0), (344.0, 350.0), (338.0, 370.0), (328.0, 388.0), (315.0, 402.0), (300.0, 412.0), (285.0, 417.0), (270.0, 418.0), (255.0, 416.0),
       (242.0, 410.0), (234.0, 400.0), (231.0, 386.0), (232.0, 371.0), (238.0, 355.0), (250.0, 343.0), (263.0, 334.0), (271.0, 323.0), (269.0, 310.0), (260.0, 294.0), (251.0, 280.0), (244.0, 260.0),
       (245.0, 240.0), (249.0, 220.0), (255.0, 200.0), (256.0, 180.0), (250.0, 155.0), (241.0, 138.0), (232.0, 125.0), (226.0, 116.0), (215.0, 101.0), (200.0, 83.0), (183.0, 68.0), (178.0, 64.0),
       (168.0, 56.0), (160.0, 51.0), (152.0, 45.0), (148.0, 38.0)]      # 죔쇠 윤곽(판화 px, 문 자세)

H_P = "M7"                                               # 죔쇠 축(받침과 한 몸인 기둥, 꼬치 없음)
P = K.hole(H_P)
WX = lambda px: P[0] + (px - 292.5) * PXS                # noqa: E731  판화 px -> 가로 mm
WY = lambda py: P[1] + (246.5 - py) * PXS                # noqa: E731
SIDE_X = (WX(124), WX(183))                              # 옆판 왼·오른 면(-37.3, -17.2)
SIDE_Y = (K.BASE_TOP + 0.5, WY(0))

# ═════════════════ 앞뒤(z)·치수 ═════════════════
T = 7.0
ZS = 11.0                                                # 홈 둘레 윗면
Z_PAD = 15.0                                             # 죔쇠 뒤를 받치는 띠 윗면
Z_SIDE = 20.5                                            # 옆판 앞면
JZ = (15.4, 21.4)                                        # 죔쇠 몸통
Z_ARM = 37.0                                             # 죔쇠 위 팔 앞면(무겁게)
HUB_T = 35.6                                             # 통 길이의 가운데가 죔쇠 무게중심 높이에 오게
Z_TIP = 45.0                                             # 위 팔의 왼쪽 끝은 더 두껍게(축에서 멀어 제 무게로 풀리는 힘이 가장 크게 늘어남)
Z_ARM2 = 29.0                                            # 팔에서 통까지 이어지는 왼쪽 살의 앞면
L_HUB = HUB_T - JZ[0]
R_A, HUB_R = 5.0, 10.4
CLR = 0.2
CONE, EAR_OUT, EAR_T, EAR_HALF, KEY_HALF, N_EAR, KEY_ALLOW = 50.0, 2.6, 2.6, 18.0, 22.0, 4, 0.35
FILL_R = 24.0                                            # 갈고리 위 오목한 곳에 이 반지름의 원이 바닥까지 닿을 만큼 메움
F_KEY = -18.0                                            # 죔쇠를 기둥에 끼우는 각(작업물이 있으면 갈고리가 막혀 못 가는 쪽)
ARM = box(-60.0, 24.0, -10.5, 99.0)                       # 두껍게 하는 위 팔(죔쇠 자기 좌표)
ARM2 = unary_union([ARM, box(-60.0, 2.0, -7.5, 30.0)])   # 팔에서 가운데 통까지 왼쪽 살도 두껍게
TIP_BOX = box(-60.0, 24.0, -19.0, 99.0)
STRUTS = [((-30.0, -34.0), (30.0, -30.0))]               # 아래 창을 가로지르는 살(두 끝은 윤곽 밖까지)
WIN_W = (3.5, 0.085)                                     # 창 둘레 살: 끝에서 3.5, 축에 가까울수록 두껍게
SKR = K.SKEWER_D / 2
SK_BACK = -K.BOARD_T - 2.0

# 작업물과 홈
XK = -10.0                                               # 등줄기 가운데 줄(구멍 J 열)
NECK, FOOT = 6.6, 10.6
Z_FL, Z_FT, Z_L0, Z_BB, Z_W = 3.0, 3.4, 5.2, 11.3, 20.0  # 홈 바닥, 등줄기 밑, 비탈 시작, 작업물 몸이 넓어지기 시작하는 높이, 앞면
KG = 0.4                                                 # 홈 틈(한쪽)
G0 = 0.02                                                # 닿는 자리의 그림 틈
SLAB_HW = FOOT + KG + 3.8
SLAB_Y = (SIDE_Y[0], 156.0)
WORK_X = (SIDE_X[1] + G0, WX(231) - 0.08 - G0)
STROKE = DROP
S_MARG = 3.0                                             # 꽉 문 자리에서 멈춤 꼬치까지 더 올라갈 수 있는 거리
WORK_LEN = 96.0
KEEL_Z = 14.4                                            # 윗면 위로 뻗은 등줄기의 앞면(죔쇠 팔 뒤로 지나감)
BLOCK_X = -4.5                                           # 죔쇠를 미는 윗모서리는 여기서 오른쪽의 턱(폭 3.5)만. 그 왼쪽 앞부분은 아래로 파내어 죔쇠 팔 밑이 늘 손가락보다 넓게
LEDGE = 13.0                                              # 파낸 깊이(그 밑은 45도 비탈)
KEEL_UP = 67.5                                           # 등줄기가 윗면보다 위로 뻗은 길이
FOOT_UP = 50.0                                           # 등줄기 발은 여기까지
Z_HO = 8.2                                               # 손잡이 꼬치 높이(등줄기 속, 위로 곧게)
Y_H0 = 52.5                                              # 손잡이 구멍 바닥(윗면에서 위로)
SK_H, SK_AN, SK_ST = 45, 15, 30
H_ST = "J8"
H_ANCH = ("E14", "M14", "O11", "P4", "E3")
HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
FING_D, FING_L, FING_NEED, PAIN = 16.0, 15.0, 13.2, 140.0
SQUEEZE, FINE = 12.0, 0.1                                 # 손가락이 여기까지 눌릴 때의 힘을 셈, 좁은 자리를 다시 볼 때의 점 간격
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


def along_y(prof, y0, y1):
    """(가로, 앞뒤) 단면을 y0~y1 로 늘인 입체"""
    return K.prism(prof, 0.0, y1 - y0).rotate((90.0, 0.0, 0.0)).translate((0.0, y1, 0.0))


def rot(g, a, c=(0.0, 0.0)):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def _snap(g):
    """0.01 mm 격자에 맞추고 아주 짧은 변을 없앰(STL 로 쓸 때 점이 합쳐져 구멍이 생기지 않게)"""
    return shapely.set_precision(g.simplify(0.004), 0.01)


def _bis(f, lo, hi, n=45):
    """f(lo) 가 참, f(hi) 가 거짓일 때 바뀌는 자리"""
    for _ in range(n):
        m = (lo + hi) / 2
        if f(m):
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def sector(half, r, at):
    """at 도 쪽으로 벌어진 부채꼴(반각 half)"""
    return Polygon([(0, 0)] + [(r * math.cos((at + a) * DEG), r * math.sin((at + a) * DEG)) for a in np.linspace(-half, half, 13)])


EAR_AT = [45.0 + 360.0 / N_EAR * k for k in range(N_EAR)]     # 귀 자리(기둥에서). 죔쇠의 열쇠 홈은 F_KEY 만큼 뒤로 돌려 놓음
Z_EAR = HUB_T + 0.3


def ear_top():
    return Z_EAR + EAR_OUT * math.tan(CONE * DEG) + EAR_T


@lru_cache(None)
def ears():
    """기둥 끝의 귀 넷(원점 = 축): 밑면은 50도 비탈"""
    top, tn = ear_top(), math.tan(CONE * DEG)
    zb = Z_EAR - 0.5 * tn
    cone = _cone(R_A - 0.5, R_A - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96) ^ _cyl(R_A + EAR_OUT, zb, top, 0, 0, 96)
    return K.prism(unary_union([sector(EAR_HALF, 20, a) for a in EAR_AT]), zb, top) ^ cone


def ear_plan():
    return unary_union([sector(EAR_HALF, 20, a) for a in EAR_AT]).intersection(circ(R_A + EAR_OUT)).difference(circ(R_A - 0.3))


def key_hole():
    """기둥이 도는 구멍 + 귀 넷이 지나는 열쇠 홈(죔쇠 자기 좌표)"""
    r = R_A + EAR_OUT + KEY_ALLOW
    return unary_union([circ(R_A + CLR)] + [sector(KEY_HALF, 20, a - F_KEY).intersection(circ(r)) for a in EAR_AT])


# ═════════════════ 죔쇠 윤곽과 움직임 ═════════════════
@lru_cache(None)
def clamp_raw():
    """판화 점 52개를 원본처럼 centripetal Catmull-Rom 으로 이은 윤곽(원점 = 축, 문 자세)"""
    p = np.array([((x - 292.5) * PXS, (246.5 - y) * PXS) for x, y in RAW])
    out, n = [], len(p)
    for i in range(n):
        q = [p[(i + k - 1) % n] for k in range(4)]
        t = [0.0]
        for k in range(3):
            t.append(t[-1] + math.sqrt(np.linalg.norm(q[k + 1] - q[k])))
        for u in np.linspace(t[1], t[2], 9)[:-1]:
            a = [q[k] * (t[k + 1] - u) / (t[k + 1] - t[k]) + q[k + 1] * (u - t[k]) / (t[k + 1] - t[k]) for k in range(3)]
            b = [a[k] * (t[k + 2] - u) / (t[k + 2] - t[k]) + a[k + 1] * (u - t[k]) / (t[k + 2] - t[k]) for k in range(2)]
            out.append(b[0] * (t[2] - u) / (t[2] - t[1]) + b[1] * (u - t[1]) / (t[2] - t[1]))
    return Polygon(out)


@lru_cache(None)
def clamp_plan():
    """죔쇠 바깥 모양: 원본 윤곽 + 가운데 통"""
    g = clamp_raw()
    fill = g.buffer(FILL_R, 32).buffer(-FILL_R, 32).intersection(box(-25.0, -44.0, 5.0, -5.0))      # 갈고리 위 오목한 곳을 조금 얕게(손가락이 끼지 않게)
    return unary_union([g, circ(HUB_R), fill.buffer(-0.3).buffer(0.3)])


@lru_cache(None)
def _above():
    """윗모서리가 닿는 위쪽 안쪽 면(축보다 위)"""
    return clamp_plan().intersection(box(-99, 15, 99, 99))


def cam_y(f, off=(0.0, 0.0), xr=None):
    """죔쇠가 f 도일 때 작업물 기둥 위에 걸친 안쪽 면의 가장 낮은 높이(작업물 윗면이 닿는 높이)"""
    g = rot(clamp_plan(), f, (P[0] + off[0], P[1] + off[1])).intersection(box(WORK_X[0] - 0.5, P[1] + 15, (WORK_X[1] if xr is None else xr) + 0.001, 400))
    return g.bounds[1] - G0


def hook_x(f, off=(0.0, 0.0)):
    """갈고리의 가장 왼쪽(가로)"""
    return rot(clamp_plan(), f, (P[0] + off[0], P[1] + off[1])).intersection(box(-200, 0, 200, P[1] - 15)).bounds[0]


TOP0 = cam_y(0.0)                                        # 꽉 문 자리의 작업물 윗면
S_TOUCH = TOP0 - cam_y(OPEN)                             # 작업물을 올릴 때 윗모서리가 죔쇠에 닿기 시작하는 자리


@lru_cache(None)
def f_of(s):
    """작업물 자리 s 에서 죔쇠 각(제 무게로 풀리려다 작업물 윗모서리나 옆판 턱에 얹힘)"""
    if s >= S_TOUCH:
        return OPEN
    if s <= 0:
        return 0.0
    return _bis(lambda f: cam_y(f) > TOP0 - s, 0.0, OPEN, 30)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def windows():
    """몸통을 가볍게 하는 창(위 팔과 가운데 통은 빼고)"""
    g, r = clamp_plan(), []
    for d in np.arange(HUB_R, 62.0, 1.0):
        q = g.buffer(-max(WIN_W[0], WIN_W[1] * (60.0 - d) + 0.6))
        r.append(q.intersection(circ(d + 1.01).difference(circ(d))))
    r = unary_union(r).difference(unary_union([circ(HUB_R + 0.3), ARM.buffer(3.0)] + [LineString(q).buffer(2.0) for q in STRUTS])).buffer(-1.8).buffer(1.8)
    return unary_union([q for q in K.D.polys(r) if q.area > 25])


@lru_cache(None)
def clamp_local():
    """죔쇠(자기 좌표, f = 0)"""
    g, key = _snap(clamp_plan().difference(windows())), _snap(key_hole())
    zs = [JZ[0], JZ[1], Z_ARM2, HUB_T, Z_ARM, Z_TIP]               # 층마다 평면 모양을 하나로 합쳐 쌓음(옆면이 겹친 덩어리를 만들지 않게)
    full = [(g, JZ[1]), (g.intersection(ARM), Z_ARM), (g.intersection(TIP_BOX), Z_TIP), (g.intersection(ARM2), Z_ARM2), (_snap(circ(HUB_R)), HUB_T)]
    m = mf.Manifold()
    for a, b in zip(zs, zs[1:]):
        q = unary_union([p for p, top in full if top >= b - 1e-9]).difference(key)
        m = m + K.prism(shapely.set_precision(q, 0.01), a if a == zs[0] else a - 0.01, b)
    return m


def keel_profiles():
    """등줄기와 홈의 가로 단면(가로는 등줄기 가운데 줄에서, 앞뒤)"""
    zn = Z_L0 + FOOT - NECK
    keel = Polygon([(-FOOT, Z_FT), (FOOT, Z_FT), (FOOT, Z_L0), (NECK, zn), (NECK, Z_BB + 0.1), (-NECK, Z_BB + 0.1), (-NECK, zn), (-FOOT, Z_L0)])
    f, n = FOOT + KG, NECK + KG
    zl = Z_L0 + KG * math.tan(22.5 * DEG)
    zg = zl + f - n
    groove = Polygon([(-f, Z_FL), (f, Z_FL), (f, zl), (n, zg), (n, 40), (-n, 40), (-n, zg), (-f, zl)])
    return keel, groove


SLOT = (TOP0 - K.hole(H_ST)[1] - STROKE, TOP0 - K.hole(H_ST)[1] + S_MARG)     # 멈춤 꼬치 가운데가 다니는 길(윗면에서 아래로)


@lru_cache(None)
def work_local():
    """작업물: 원점 = 윗면 높이, 가로는 조립 좌표 그대로"""
    keel, _ = keel_profiles()
    a, b = WORK_X[0] - XK, WORK_X[1] - XK
    body = Polygon([(-NECK, Z_BB), (a, Z_BB - NECK - a), (a, Z_W), (b, Z_W), (b, Z_BB + b - NECK), (NECK, Z_BB)]) if -a > NECK else Polygon([(a, Z_BB), (a, Z_W), (b, Z_W), (b, Z_BB + b - NECK), (NECK, Z_BB)])
    sh = lambda g: affinity.translate(g, XK, 0)   # noqa: E731
    m = along_y(sh(body), -WORK_LEN, 0.0) + along_y(sh(keel), -WORK_LEN, FOOT_UP) + along_y(sh(box(-NECK, Z_FT, NECK, KEEL_Z)), -WORK_LEN, KEEL_UP)
    m = m - K.prism(LineString([(XK, -SLOT[0]), (XK, -SLOT[1])]).buffer(SKR + 0.45, 32), 0.0, 40.0)
    d = Z_W - KEEL_Z + 1.0
    m = m - K.prism(Polygon([(0.0, 1.0), (d, 1.0), (d, -d - LEDGE), (0.0, -LEDGE)]), 0.0, 40.0).rotate((0.0, -90.0, 0.0)).translate((BLOCK_X, 0.0, KEEL_Z))
    q = K.FIT_D / 2                                       # 손잡이 구멍: 위쪽 천장이 45도 비탈이고 끝이 조금 잘린 물방울 꼴(서포트 없이)
    w = 0.5
    drop = unary_union([circ(q, n=48), Polygon([(-q * RT, q * RT), (-w, q / RT - w), (w, q / RT - w), (q * RT, q * RT)])])
    return m - along_y(affinity.translate(drop, XK, Z_HO), Y_H0, KEEL_UP + 1.0)


RIB = [(-44.0, 66.0), (-22.0, 58.0), (-4.0, 41.0), (8.0, 19.0), (12.5, -8.0), (12.5, -30.0), (3.0, -47.0)]     # 죔쇠 뒤를 받치는 띠(축에서)


@lru_cache(None)
def side_plan():
    """옆판의 앞으로 솟은 부분: 죔쇠가 끼우는 각에서 풀림 각까지 지나는 자리의 아래쪽. 윗변은 풀린 죔쇠 팔이 얹히는 턱"""
    b = box(SIDE_X[0], SIDE_Y[0], SIDE_X[1], SIDE_Y[1])
    sw = unary_union([rot(clamp_raw(), f, P) for f in np.arange(F_KEY - 1.0, OPEN - 0.24, 0.25)] + [rot(clamp_raw(), OPEN - 0.24, P)]).buffer(0.4)
    return min(K.D.polys(b.difference(sw).buffer(-1.2).buffer(1.2)), key=lambda q: q.centroid.y)


@lru_cache(None)
def pad_plan():
    """죔쇠 뒤를 받치는 면(윗면 13)"""
    r = LineString([(P[0] + x, P[1] + y) for x, y in RIB]).buffer(5.0, 24)
    g = unary_union([r, circ(HUB_R, P), LineString([P, (P[0] + 10, P[1])]).buffer(5.0), box(SIDE_X[0], 126.0, SIDE_X[1], SIDE_Y[1])])
    return g.difference(box(SIDE_X[1], 0.0, XK + NECK + KG, 200.0)).buffer(-1.2).buffer(1.2)


@lru_cache(None)
def base_plan():
    pt = {h: K.hole(h) for h in H_ANCH}
    seg = lambda a, b, w: LineString([a, b]).buffer(w / 2, 24)   # noqa: E731
    g = [box(XK - SLAB_HW, SLAB_Y[0], XK + SLAB_HW, SLAB_Y[1]), box(SIDE_X[0], SIDE_Y[0], SIDE_X[1], SIDE_Y[1]), pad_plan().buffer(1.5)]
    g += [seg((XK, P[1]), P, 24.0), seg((XK, 40.0), (P[0] + 10, 40.0), 20.0)]
    g += [seg(pt["E14"], (-30, pt["E14"][1]), 14.0), seg(pt["E3"], (-30, pt["E3"][1]), 14.0), seg(pt["O11"], (P[0] - 4, 121), 14.0), seg(pt["M14"], (-2.0, 144.0), 14.0), seg(pt["P4"], (P[0] + 10, 50.0), 14.0)]
    g += [circ(6.9, p) for p in pt.values()]
    u = unary_union(g).buffer(3.0).buffer(-3.0)
    u = max(K.D.polys(u.difference(box(SIDE_X[1], SLAB_Y[1], 60.0, 200.0)).buffer(-1.0).buffer(1.0)), key=lambda q: q.area)
    return Polygon(u.exterior, [h for h in u.interiors if Polygon(h).area > 60])


@lru_cache(None)
def base_asm():
    """받침(조립 좌표): 판 + 홈 + 옆판 + 죔쇠 받치는 띠 + 축 기둥(귀 넷)"""
    _, groove = keel_profiles()
    slab = box(XK - SLAB_HW, SLAB_Y[0], XK + SLAB_HW, SLAB_Y[1])
    full = [(_snap(g), z) for g, z in ((base_plan(), T), (slab, ZS), (pad_plan(), Z_PAD), (side_plan(), Z_SIDE))]
    m, zs = mf.Manifold(), [0.0, T, ZS, Z_PAD, Z_SIDE]
    for a, b in zip(zs, zs[1:]):
        q = unary_union([p for p, top in full if top >= b - 1e-9])
        m = m + K.prism(shapely.set_precision(q, 0.01), a - (0.01 if a else 0.0), b)
    m = m - along_y(affinity.translate(groove, XK, 0), SLAB_Y[0] - 1.0, SLAB_Y[1] + 20.0)
    m = m + _cyl(R_A, Z_PAD - 0.05, ear_top(), *P) + ears().translate((*P, 0.0))
    for h in H_ANCH + (H_ST,):
        m = m - _cyl(K.FIT_D / 2, -1.0, 30.0, *K.hole(h), 48)
    return m


def board_solid():
    m = _bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)
    return m - mf.Manifold.batch_boolean([_cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, x, y, 32) for x, y in K.all_holes()], mf.OpType.Add)


def base_floor():
    return _bx(K.BOARD_X[0], K.BOARD_X[1], 0.0, K.BASE_TOP, 0.0, 60.0)


PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}


@lru_cache(None)
def statics():
    d = {"받침": base_asm(), "멈춤 꼬치": _sk(*K.hole(H_ST), SK_BACK, SK_BACK + SK_ST)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["뒤판"] = board_solid()
    d["바닥판"] = base_floor()
    return d


def clamp_solid(f, off=(0.0, 0.0)):
    return _place(clamp_local(), f, P[0] + off[0], P[1] + off[1])


def work_solid(s, dx=0.0):
    return work_local().translate((dx, TOP0 - s, 0.0))


def handle_solid(s):
    return mf.Manifold.cylinder(SK_H, SKR, SKR, 32).rotate((-90.0, 0.0, 0.0)).translate((XK, TOP0 - s + Y_H0, Z_HO))


def movers(s, f=None):
    return {"죔쇠": clamp_solid(f_of(s) if f is None else f), "작업물": work_solid(s), "손잡이 꼬치": handle_solid(s)}


def all_solids(s, f=None):
    return {**statics(), **movers(s, f)}


@lru_cache(None)
def clamp_mass(fill=1.0):
    """죔쇠의 무게(g)와 무게중심(자기 좌표). fill < 1 이면 겉 2 mm(위아래 1 mm)는 꽉 차고 속은 그 비율로 채워 뽑은 것으로 셈"""
    m = clamp_local()
    b = m.bounding_box()
    h, tot, mom, inert = 0.4, 0.0, np.zeros(3), 0.0
    zs = np.arange(b[2] + h / 2, b[5], h)
    sl = [K.D.man_slice(m, float(z)) for z in zs]
    k = int(round(1.0 / h))
    for i, (z, g) in enumerate(zip(zs, sl)):
        core = g.buffer(-2.0)
        for q in [sl[j] if 0 <= j < len(sl) else Polygon() for j in range(i - k, i + k + 1)]:
            core = core.intersection(q)
        a, ac = g.area, core.area
        c = np.array([g.centroid.x, g.centroid.y]) * a
        if ac > 0:
            c = c - (1 - fill) * ac * np.array([core.centroid.x, core.centroid.y])
        w_ = (a - (1 - fill) * ac) * h
        tot += w_
        mom += np.array([c[0] * h, c[1] * h, w_ * z])
    return tot * 1.24e-3, tuple(float(x) for x in mom / tot)


# ═════════════════ 겹침 ═════════════════
def s_grid():
    """작업물 자리: 0.5 mm 간격, 닿기 시작하는 자리와 문 자리 둘레는 0.1 mm 간격"""
    g = list(np.arange(0.0, STROKE + 0.01, 0.5)) + [0.1 * i for i in range(10)] + [S_TOUCH + 0.1 * i for i in range(-5, 6)]
    return tuple(sorted(set(round(float(x), 4) for x in g)))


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
    worst, who, n = 0.0, "", 0
    for s in s_grid():
        v, w = overlaps(all_solids(s))
        n += 1
        if v > worst:
            worst, who = v, f"{w}(내린 거리 {s:.1f})"
    return worst, who, n


# ═════════════════ 놀음 ═════════════════
OFFS = [(0.0, 0.0)] + [(CLR * math.cos(q * math.pi / 4), CLR * math.sin(q * math.pi / 4)) for q in range(8)]


@lru_cache(None)
def grip_play():
    """축 구멍이 기둥에서 틈만큼 여덟 방향으로 비켜난 채, 옆판에 눌린 작업물을 갈고리가 무는 자세를 실제 입체로 찾음: [(죔쇠 각, 작업물 자리 s)]"""
    out, c, w = [], clamp_local(), work_solid(0.0)
    low = w ^ _bx(-99, 99, -200, P[1] - 15, 0, 60)
    for o in OFFS:
        f = _bis(lambda a: hit(_place(c, a, P[0] + o[0], P[1] + o[1]), low) < 1e-4, 6.0, -6.0, 16)      # 갈고리가 오른쪽 면에 닿는 각
        up = _place(c, f, P[0] + o[0], P[1] + o[1]) ^ _bx(-99, 99, P[1] + 15, 300, 0, 60)
        s = _bis(lambda q: hit(work_solid(q), up) < 1e-4, 8.0, -6.0, 16)
        out.append((f, s))
    return out


@lru_cache(None)
def free_range():
    """작업물이 끼워진 채(위아래 끝까지) 죔쇠를 손으로 돌릴 때 입체로 갈 수 있는 각의 범위와, 멈춤 꼬치가 막는 작업물 자리의 범위"""
    st, c = statics(), clamp_local()
    pin, wl = st["멈춤 꼬치"], work_local()
    s_hi = _bis(lambda q: hit(wl.translate((0, TOP0 - q, 0)), pin) < 1e-4, 10.0, 30.0, 16)
    s_lo = _bis(lambda q: hit(wl.translate((0, TOP0 - q, 0)), pin) < 1e-4, 10.0, -20.0, 16)
    lo, hi = 9e9, -9e9
    for s in (s_lo, 0.0, S_TOUCH, 12.0, s_hi):
        for dx in (0.0, KG):
            w = work_solid(s, dx if s > S_TOUCH else 0.0)
            for o in OFFS[::2]:
                g = lambda a: hit(_place(c, a, P[0] + o[0], P[1] + o[1]), w) + hit(_place(c, a, P[0] + o[0], P[1] + o[1]), st["받침"]) < 1e-3   # noqa: E731,B023
                m_ = f_of(max(s, 0.0))
                a0 = next((a for a in (m_, m_ - 0.2, m_ + 0.2, m_ - 0.5, m_ + 0.5, m_ - 1.0, m_ + 1.0, m_ - 2.0, m_ + 2.0, 8.0) if g(a)), None)
                if a0 is None:
                    continue
                lo = min(lo, _bis(g, a0, a0 - 25.0, 14) if not g(a0 - 25.0) else a0 - 25.0)
                hi = max(hi, _bis(g, a0, a0 + 12.0, 14))
    return lo, hi, s_lo, s_hi


# ═════════════════ 힘: 무는 힘(모든 접촉에 같은 마찰) ═════════════════
@lru_cache(None)
def contact_geo(f=0.0):
    """윗모서리가 닿는 점(축에서)과 거기서 죔쇠를 미는 방향, 갈고리가 닿는 점"""
    g = rot(clamp_plan(), f)
    x = WORK_X[1] - P[0]
    y = cam_y(f) + G0 - P[1]
    e = g.exterior
    d = e.project(Point(x, y))
    a, b = e.interpolate(d - 0.3), e.interpolate(d + 0.3)
    t = np.array([b.x - a.x, b.y - a.y]) / math.hypot(b.x - a.x, b.y - a.y)
    n = np.array([-t[1], t[0]]) * (1.0 if e.is_ccw else -1.0)            # 죔쇠 안쪽으로
    low = g.intersection(box(-99, -99, 99, -15))
    hx = low.bounds[0]
    hy = low.intersection(box(hx - 1, -99, hx + 0.03, 99)).centroid.y
    return np.array([x, y]), n, np.array([hx, hy])


R_FR = R_A + CLR


def grip(mu, way, C=1.0, f=0.0, hold=None):
    """윗모서리가 죔쇠를 C 로 누를 때의 평형. way +1 = 밀어 올려 무는 중, -1 = 도로 내려 푸는 중(마찰이 모두 반대쪽).
    돌려줌: 손이 작업물을 미는 힘(위 +), 갈고리가 무는 힘 N, 옆판 힘 W, 기둥 힘 R. hold = 갈고리 대신 손이 죔쇠를 붙잡음(갈고리 힘 0)"""
    c, n, h = contact_geo(f)
    t = np.array([-n[1], n[0]])                                          # 위로 미끄러지는 쪽
    t = t * (1.0 if t[1] > 0 else -1.0)
    Fc = C * (n + way * mu * t)                                          # 죔쇠가 받는 힘
    mc = c[0] * Fc[1] - c[1] * Fc[0]                                     # 반시계 +
    kf, N, R = mu / math.sqrt(1 + mu * mu) * R_FR, 0.0, 0.0
    if hold is None:
        for _ in range(60):
            Fh = np.array([N, way * mu * N])
            R = float(np.hypot(*(Fc + Fh)))
            N = max((-mc - way * kf * R) / (-h[1] + way * mu * h[0]), 0.0)     # 닫힐 때 기둥 마찰은 반시계(버팀), 풀릴 때 시계
    W = Fc[0] + N
    return float(Fc[1] + way * mu * (N + abs(W))), N, float(W), R


@lru_cache(None)
def grip_table():
    """손 10 N 으로 밀어 올릴 때: {마찰: (윗모서리 힘 C, 무는 힘 N, 옆판 W, 기둥 R, 10 N 뒤 도로 내리는 데 드는 힘)}"""
    out = {}
    for mu in (0.0, 0.1, 0.2, 0.3, 0.5, 0.77, LOCK_NEED):
        F, N, W, R = grip(mu, 1)
        C = HAND / F
        g = grip(mu, -1)[0] * C
        out[mu] = (C, N * C, W * C, R * C, max(-g, 0.0), g)
    return out


# ═════════════════ 힘: 작업물과 홈(모든 접촉에 같은 마찰, n174 와 같은 셈) ═════════════════
COMB5 = np.array(list(itertools.combinations(range(16), 5)))


def slide_contacts(s):
    """작업물이 닿을 수 있는 점 16개(위아래 끝): 등줄기 발 옆면·비탈·바닥, 옆판. 자리, 작업물을 미는 방향, 틈"""
    P_, N_, G_ = [], [], []
    zn = (Z_L0 + (FOOT - NECK) / 2)
    y0, y1 = max(TOP0 - s - WORK_LEN, SLAB_Y[0]), min(TOP0 - s + FOOT_UP, SLAB_Y[1])
    for y, yb in ((y0, y0), (y1, TOP0 - s)):
        for q in (1.0, -1.0):
            for x, z, nx, nz, g in ((FOOT, (Z_FT + Z_L0) / 2, -1.0, 0.0, KG), ((FOOT + NECK) / 2, zn, -RT, -RT, KG), (FOOT, Z_FT, 0.0, 1.0, Z_FT - Z_FL)):
                P_.append((XK + q * x, y, z))
                N_.append((q * nx, 0.0, nz))
                G_.append(g)
        for z in (Z_BB, Z_W):
            P_.append((WORK_X[0], yb, z))
            N_.append((1.0, 0.0, 0.0))
            G_.append(G0)
    return np.array(P_), np.array(N_), np.array(G_)


def slide_load(s, mu, v, p, f):
    """작업물이 세로로 v(+1, -1) 쪽으로 미끄러질 때 손 힘 f(점 p)를 홈과 옆판이 받는 힘의 합. 틈이 있는 홈에서 작업물은 힘이 미는 쪽으로 틈만큼 가서 멈춤:
    닿는 점은 (틈 곱하기 누르는 힘)의 합이 가장 작은 묶음(선형 계획의 쌍대)"""
    P_, N_, G_ = slide_contacts(s)
    F = N_ + np.array([0.0, -v * mu, 0.0])
    M = np.cross(P_, F)
    A = np.stack([F[:, 0], F[:, 2], M[:, 0], M[:, 1], M[:, 2]])
    m = np.cross(p, f)
    b = -np.array([f[0], f[2], m[0], m[1], m[2]])
    sc = np.array([1, 1, 0.02, 0.05, 0.02])
    A, b = A * sc[:, None], b * sc
    B = A[:, COMB5].transpose(1, 0, 2)
    ok = np.abs(np.linalg.det(B)) > 1e-7
    x = np.linalg.solve(B[ok], np.broadcast_to(b[None, :, None], (int(ok.sum()), 5, 1)))[:, :, 0]
    good = (x >= -1e-9).all(axis=1)
    if not good.any():
        return None
    i = int(np.argmin((x[good] * G_[COMB5[ok][good]]).sum(axis=1)))
    return float(x[good][i].sum())


Y_TIP = Y_H0 + SK_H                                      # 손잡이 꼬치 끝(윗면에서 위로)
Y_HAND = Y_TIP - FING_L / 2                              # 손가락이 당기는 자리(꼬치 끝 15 mm 의 가운데)


def hand_dirs(v, th):
    if th == 0:
        return [(0.0, float(v), 0.0)]
    a = th * DEG
    return [(math.sin(a) * math.cos(q), v * math.cos(a), math.sin(a) * math.sin(q)) for q in np.arange(8) * math.pi / 4]


@lru_cache(None)
def slide_lock(yh, th):
    """작업물이 홈에 끼이기 시작하는 마찰 계수(올릴 때와 내릴 때, 세 자리, 여덟 방향 가운데 가장 작은 값)"""
    def net(s, mu, v, d):
        n = slide_load(s, mu, v, (XK, TOP0 - s + yh, Z_HO), d)
        return -9.0 if n is None else abs(d[1]) - mu * n
    best = 9.0
    for s in (0.0, S_TOUCH, STROKE):
        for v in (1, -1):
            for d in hand_dirs(v, th):
                if best < 9 and net(s, best, v, d) > 0:
                    continue
                best = min(best, _bis(lambda q: net(s, q, v, d) > 0, 0.0, min(best, 4.0), 9))   # noqa: B023
    return best


@lru_cache(None)
def cam_lock():
    """윗모서리가 죔쇠를 밀어 돌릴 때 끼이기 시작하는 마찰 계수(기둥 마찰 포함, 축 구멍이 비켜나도, 닿기 시작하는 자리부터 문 자리까지)"""
    best = 9.0
    for f in np.linspace(0.0, OPEN, 7):
        c, n, _ = contact_geo(float(f))
        t = np.array([-n[1], n[0]])
        t = t * (1.0 if t[1] > 0 else -1.0)

        def turn(mu, k):
            F = n + mu * t
            return -(c[0] * F[1] - c[1] * F[0]) - mu / math.sqrt(1 + mu * mu) * R_FR * float(np.hypot(*F)) - CLR * float(np.hypot(*F))
        best = min(best, _bis(lambda q: turn(q, 0) > 0, 0.0, 9.0))   # noqa: B023
    return best


@lru_cache(None)
def fall_back():
    """죔쇠가 제 무게로 풀리려는 돌림힘 나누기 기둥 마찰(무게중심이 통 가운데에서 앞뒤로 비켜나 늘어나는 몫 포함): {(채움, 마찰): 배수}, 그리고 무게·무게중심"""
    out = {}
    for fill in (1.0, 0.5, 0.2):
        m, c = clamp_mass(fill)
        k = 1.0 + 2.0 * abs(c[2] - (JZ[0] + HUB_T) / 2) / L_HUB
        for mu in (0.3, 0.5, 0.77):
            r = mu / math.sqrt(1 + mu * mu) * R_FR * k
            out[(fill, mu)] = min(-(c[0] * math.cos(f * DEG) - c[1] * math.sin(f * DEG)) for f in np.linspace(-1.5, OPEN, 9)) / r
    return out


@lru_cache(None)
def fast():
    """작업물을 1초에 두 번 오르내릴 때(사인 왕복, 손잡이 끝에서 끝까지): (죔쇠가 윗모서리를 따라 내려오는 데 필요한 각가속도, 제 무게로 낼 수 있는 각가속도(마찰 0.5), 드는 손 힘, 천천히 올릴 때 손 힘)"""
    tm = K.to_mesh(clamp_local())
    m, c = float(tm.volume) * 1.24e-6, tm.center_mass
    izz = float(tm.moment_inertia[2][2]) * 1.24e-6 + m * float(c[0] ** 2 + c[1] ** 2)          # kg mm2
    a = STROKE / 2 * (4 * math.pi) ** 2                                                        # mm/s2
    lev = [(cam_y(f - 0.1) - cam_y(f + 0.1)) / (0.2 * DEG) for f in np.linspace(0.1, OPEN - 0.1, 9)]   # 1 rad 에 윗모서리가 가는 거리
    need = a / min(lev)
    fr = 0.5 / math.sqrt(1.25) * R_FR * (1.0 + 2.0 * abs(c[2] - (JZ[0] + HUB_T) / 2) / L_HUB)
    have = m * 9810.0 * (-float(c[0]) - fr) / izz
    mw = (float(work_local().volume()) + float(handle_solid(0.0).volume())) * 1.24e-6
    slow = (mw * 9.81 + m * 9.81 * (abs(c[0]) + abs(c[1]) * math.sin(OPEN * DEG) + R_FR) / min(lev)) * 1.0
    k = max(1.0 / max(1.0 - 0.5 * (slide_load(s, 0.5, 1, (XK, TOP0 - s + Y_HAND, Z_HO), (0.0, 1.0, 0.0)) or 9.0), 1e-3) for s in (0.0, STROKE))
    dyn = (mw * (9810.0 + a) + izz * need / min(lev) + m * 9810.0 * (abs(c[0]) + R_FR) / min(lev)) / 1000.0
    return need, have, dyn * k, slow * k, mw * 1000, m * 1000


# ═════════════════ 부러짐 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def beam_section(plan, p, ang):
    """점 p 를 지나 ang 도로 그은 줄이 모양을 자르는 (길이 합, 두께 1 의 단면 계수, 조각마다 폭의 제곱 합). GLM 이 짠 함수(검토해 줄여 씀)"""
    d = np.array([math.cos(ang * DEG), math.sin(ang * DEG)])
    q = LineString([tuple(np.array(p) - 300 * d), tuple(np.array(p) + 300 * d)]).intersection(plan)
    seg = [g for g in getattr(q, "geoms", [q]) if g.geom_type == "LineString" and g.length > 1e-6]
    if not seg:
        return 0.0, 0.0, 0.0
    ts = [sorted(float(np.dot(np.array(c) - np.array(p), d)) for c in (g.coords[0], g.coords[-1])) for g in seg]
    L = sum(b - a for a, b in ts)
    tc = sum((b - a) * (a + b) / 2 for a, b in ts) / L
    i = sum((b - a) ** 3 / 12 + (b - a) * ((a + b) / 2 - tc) ** 2 for a, b in ts)
    return L, i / max(abs(x - tc) for t in ts for x in t), sum((b - a) ** 2 for a, b in ts)


def z_front(x, y):
    """죔쇠 자기 좌표의 점에서 앞면 높이"""
    if math.hypot(x, y) < HUB_R + 0.5:
        return HUB_T
    if TIP_BOX.buffer(0.5).contains(Point(x, y)):
        return Z_TIP
    return Z_ARM if ARM.buffer(0.5).contains(Point(x, y)) else Z_ARM2 if ARM2.buffer(0.5).contains(Point(x, y)) else JZ[1]


@lru_cache(None)
def clamp_loads():
    """죔쇠에 걸리는 가장 나쁜 힘: 손 10 N 으로 작업물을 밂(마찰 0·0.2·0.3·0.5), 손 10 N 으로 죔쇠 둘레 어느 점이든 가장 잘 도는 쪽으로 밂(닫는 쪽은 갈고리가, 푸는 쪽은 옆판 턱이 버팀),
    작업물을 미는 동안 죔쇠를 둘레 어느 점에서든 손으로 HOLD 까지 붙잡음. 돌려줌: 갈고리 힘, 윗모서리 힘, 옆판 턱 힘, 기둥 힘, 기둥 뿌리 휨"""
    v = dict(N=0.0, C=0.0, W=0.0, S=0.0, R=0.0, M=0.0)
    zc = (JZ[0] + min(JZ[1], Z_W)) / 2
    c, _, h = contact_geo()
    pts = np.array(clamp_plan().exterior.coords)[::3]
    for mu in (0.0, 0.2, 0.3, 0.5):
        C, N, W, R = grip_table()[mu][:4]
        v["N"], v["C"], v["W"], v["R"], v["M"] = max(v["N"], N), max(v["C"], C), max(v["W"], W), max(v["R"], R), max(v["M"], R * (zc - Z_PAD))
        F = HAND / grip(mu, 1, hold=1)[0]                                # 갈고리 대신 손이 버틸 때 윗모서리 힘
        tq = F * float(np.hypot(*c))
        for x, y in pts:
            r = math.hypot(x, y)
            q = min(HOLD, tq / r)
            v["C"], v["R"], v["M"] = max(v["C"], F), max(v["R"], F * math.hypot(1, mu) + q), max(v["M"], F * math.hypot(1, mu) * (zc - Z_PAD) + q * (z_front(x, y) - Z_PAD))
    for x, y in pts:
        r = math.hypot(x, y)
        n, st = HAND * r / abs(h[1]), HAND * r / 60.0
        v["N"], v["W"], v["S"] = max(v["N"], n), max(v["W"], n), max(v["S"], st)
        v["R"] = max(v["R"], n + HAND)
        v["M"] = max(v["M"], n * (zc - Z_PAD) + HAND * (z_front(x, y) - Z_PAD))
    return v


@lru_cache(None)
def pull_ear():
    """죔쇠의 둘레 어느 점이든 앞으로 10 N 당길 때: 반대쪽 뒷면이 받침 띠의 가장자리에 걸려 지레가 됨. 귀가 받는 힘의 최댓값(띠 볼록 껍질의 변마다)"""
    best = 0.0
    for f in (0.0, OPEN):
        g = rot(clamp_plan(), f, P)
        hull = list(orient(pad_plan().intersection(g).convex_hull.simplify(0.1)).exterior.coords)
        for a, b in zip(hull[:-1], hull[1:]):
            a, b = np.array(a), np.array(b)
            if np.linalg.norm(b - a) < 0.5:
                continue
            e = (b - a) / np.linalg.norm(b - a)
            n = np.array([-e[1], e[0]])
            dp = float((np.array(P) - a) @ n)
            far = max(float((np.array(q) - a) @ n) for q in g.exterior.coords[::3])
            best = max(best, HAND * far / dp)
    return best


@lru_cache(None)
def stress_rows():
    v = clamp_loads()
    t, ta = JZ[1] - JZ[0], Z_ARM2 - JZ[0]
    g = clamp_local()
    pl = K.D.man_slice(g, JZ[0] + 2.6)
    ear_n = pull_ear()
    eh = EAR_OUT * math.tan(CONE * DEG) + EAR_T
    ew = 2 * R_A * math.sin(EAR_HALF * DEG)
    w_p = _w(2 * R_A)
    # 몸통 아래쪽(갈고리까지): 가로로 자른 단면. 전체 휨 + 창 옆 살이 저마다 휘는 몫 + 손으로 앞으로 당김
    lows, hy = 0.0, contact_geo()[2][1]
    wl = [q for q in K.D.polys(windows())]
    s_side = s_fwd = 0.0
    for y in np.arange(-HUB_R - 0.5, -52.0, -1.5):
        L, z_, sq = beam_section(pl.intersection(box(-60, y - 3, 60, y + 3)), (0.0, y), 0.0)
        hw = max([q.bounds[3] - q.bounds[1] for q in wl if q.bounds[1] < y < q.bounds[3]] or [0.0])
        s_side = max(s_side, v["N"] * max(y - hy, 0.0) / (t * z_) + v["N"] * hw / 2 / (t * sq / 6) + v["N"] / (L * t))
        be = HAND * (y + 58.5) / (L * t ** 2 / 6)
        s_fwd = max(s_fwd, be / 2 + math.hypot(be / 2, HAND * 24.0 / (L * t ** 2 / 3)))
    # 위 팔: 기둥에서 나가는 쪽에 직각으로 자름
    a_side = a_fwd = 0.0
    arm = K.D.man_slice(g, 25.0)
    for y in np.arange(HUB_R + 1.0, 66.0, 1.5):
        two = y < 24.0 or y < max([q.bounds[3] for q in wl])
        L1, z1, sq1 = beam_section(arm.intersection(box(-60, y - 3, 60, y + 3)).difference(circ(HUB_R)), (0.0, y), 0.0)
        L, z_, sq = beam_section(pl.intersection(box(-60, y - 3, 60, y + 3)), (0.0, y), 0.0)
        if L1 <= 0:
            continue
        cut = np.array([arm.intersection(box(-60, y - 0.5, 60, y + 0.5)).centroid.x, y])
        ends = [q for q in np.array(clamp_plan().exterior.coords)[::4] if q[1] > y]
        far = max([float(np.hypot(*(q - cut))) for q in ends] or [0.0])
        off = max([abs(float(q[0] - cut[0])) for q in ends] or [0.0])
        lc = max(contact_geo()[0][1] - y, 0.0)
        hw = max([q.bounds[3] - q.bounds[1] for q in wl if q.bounds[1] < y < q.bounds[3]] or [0.0])
        V = max(v["C"] * 1.12, HAND)
        zz = min(ta * z1, t * z_) if not two else t * z_                 # 두 조각일 때는 얇은 쪽 두께로만 셈
        a_side = max(a_side, max(v["C"] * lc, HAND * far) / zz + V * hw / 2 / (ta * sq1 / 6 + t * max(sq - sq1, 0.0) / 6) + V / (L1 * ta))
        be = HAND * max([q[1] - y for q in ends] or [0.0]) / (L1 * ta ** 2 / 6)
        a_fwd = max(a_fwd, be / 2 + math.hypot(be / 2, HAND * off * 3 / (min(L1, ta) ** 2 * max(L1, ta))))
    # 받침: 홈 가의 턱과 벽, 등줄기, 옆판
    kn = max(HAND * (slide_load(s, mu, vv, (XK, TOP0 - s + Y_TIP, Z_HO), d) or 99.0) for s in (0.0, STROKE) for mu in (0.2, 0.3, 0.5) for vv in (1, -1)
             for d in hand_dirs(vv, 0) + hand_dirs(vv, 45) + hand_dirs(vv, 89.9))
    lip = ZS - (Z_L0 + KG * math.tan(22.5 * DEG))
    wall = SLAB_HW - FOOT - KG
    b_l = 2 * (Z_L0 + FOOT - NECK - Z_FL)                                # 끝에 몰린 힘이 퍼지는 길이
    w_sk = _w(K.SKEWER_D)
    zw = Z_W - Z_BB
    sl_hw = SKR + 0.45
    rows = [
        ("축 기둥 뿌리", v["M"] / w_p, LIM_X),
        ("축 기둥(앞으로 당김)", ear_n * (R_A + EAR_OUT / 2) / w_p + ear_n / (math.pi * R_A ** 2), LIM_X),
        ("축 기둥 가로 밀림", 4 / 3 * v["R"] / (math.pi * R_A ** 2), LIM_X),
        ("귀(하나에 몰릴 때)", ear_n * EAR_OUT / (ew * eh ** 2 / 6), LIM_X),
        ("죔쇠 몸통(옆으로)", s_side, LIM_P),
        ("죔쇠 몸통(앞으로 당김과 비틀림)", s_fwd, LIM_P),
        ("죔쇠 위 팔(옆으로)", a_side, LIM_P),
        ("죔쇠 위 팔(앞으로 당김과 비틀림)", a_fwd, LIM_P),
        ("등줄기 목(발이 턱에 걸릴 때)", kn * (FOOT - NECK) / (b_l * (Z_L0 + FOOT - NECK - Z_FT) ** 2 / 6) + kn / (b_l * 2 * NECK), LIM_X),
        ("홈 턱", kn * (FOOT - NECK) / 2 / (b_l * lip ** 2 / 6), LIM_X),
        ("홈 벽 뿌리", kn * (Z_L0 + FOOT - NECK - Z_FL) / (b_l * wall ** 2 / 6), LIM_X),
        ("옆판", v["W"] * (JZ[1] - ZS) / (15.0 * (SIDE_X[1] - SIDE_X[0]) ** 2 / 6), LIM_X),
        ("작업물 긴 구멍 옆 살", v["W"] * (SLOT[1] - SLOT[0]) / 4 / (2 * zw * (XK - SKR - 0.45 - WORK_X[0]) ** 2 / 6) + HAND * (Y_TIP + SLOT[0]) / 4.0 / (2 * (NECK - sl_hw) * (KEEL_Z - Z_FT) ** 2 / 6), LIM_P),
        ("작업물 윗모서리 턱", (v["C"] * 6.0 + HAND * 2) / ((LEDGE + 3.0) * (WORK_X[1] - BLOCK_X) ** 2 / 6), LIM_P),
        ("위로 뻗은 등줄기", HAND * math.sqrt(2) * (TOP0 + Y_TIP - SLAB_Y[1]) / (2 * NECK * (KEEL_Z - Z_FT) ** 2 / 6), LIM_P),
        ("손잡이 구멍 둘레가 벌어짐", 1.5 * HAND * (SK_H + KEEL_UP - Y_H0) / (KEEL_UP - Y_H0) / ((KEEL_UP - Y_H0) / 2 * (Z_HO - Z_FT - K.FIT_D / 2) * 2), LIM_X),
        ("손잡이 꼬치 휨", HAND * (Y_TIP - KEEL_UP) / w_sk, LIM_SK),
        ("멈춤 꼬치 휨", HAND * (Z_W - Z_FL) / w_sk, LIM_SK),
    ]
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
    """손잡이 끝에 손 10 N(26 방향, 세 자리) / 죔쇠를 네 끝에서 50 N 까지 네 방향으로 붙잡고 손잡이를 밂 / 죔쇠 끝을 10 N 으로 26 방향. 멈춤 꼬치는 셈에 넣지 않음"""
    plan = base_plan().simplify(0.2)
    pegs = [K.hole(h) for h in H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    ends = [((P[0] + x, P[1] + y), z) for x, y, z in ((-46, 70, Z_TIP), (-8, 50, JZ[1]), (17, -20, JZ[1]), (-6, -56, JZ[1]))]
    out = {"손잡이만": 0.0, "죔쇠를 붙잡고 손잡이를 밂": 0.0, "죔쇠 끝을 당김": 0.0}
    for d in dirs:
        for s in (0.0, 8.0, STROKE):
            hand = ((XK, TOP0 - s + Y_TIP, Z_HO), tuple(HAND * x for x in d))
            out["손잡이만"] = max(out["손잡이만"], peg_pull_multi(plan, pegs, [hand])[0])
            for p, z in ends:
                for hv in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                    out["죔쇠를 붙잡고 손잡이를 밂"] = max(out["죔쇠를 붙잡고 손잡이를 밂"], peg_pull_multi(plan, pegs, [hand, ((*p, z), (HOLD * hv[0], HOLD * hv[1], 0.0))])[0])
        for p, z in ends:
            out["죔쇠 끝을 당김"] = max(out["죔쇠 끝을 당김"], peg_pull_multi(plan, pegs, [((*p, z), tuple(HAND * x for x in d))])[0])
    return out


# ═════════════════ 손가락·끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 1e9, ""
    st = statics()
    for s in np.arange(0.0, STROKE + 0.01, 1.0):
        fz = mf.Manifold.cylinder(FING_L, FING_D / 2, FING_D / 2, 48).rotate((-90.0, 0.0, 0.0)).translate((XK, TOP0 - s + Y_TIP - FING_L, Z_HO))
        for k, m in [*st.items(), ("작업물", work_solid(s)), ("죔쇠", clamp_solid(f_of(s))), ("죔쇠", clamp_solid(0.0 if s < 1 else min(1.0, f_of(s))))]:
            g = float(fz.min_gap(m, 40.0))
            if g < best:
                best, who = g, k
    return best, who


class Field:
    """입체를 높이마다 자른 층(평면 모양이 같은 층은 합침)으로 나누고 층마다 둘레까지 거리 표(0.5 mm 눈금, 사이는 이어 셈)를 만들어, 많은 점에서 입체까지 거리를 한꺼번에 잼"""
    def __init__(self, m, h=0.5, mar=12.0, dz=1.0):
        b = m.bounding_box()
        self.o, self.h, self.L = (b[0] - mar, b[1] - mar), h, []
        X, Y = np.meshgrid(np.arange(b[0] - mar, b[3] + mar, h), np.arange(b[1] - mar, b[4] + mar, h), indexing="ij")
        pts, prev = shapely.points(X.ravel(), Y.ravel()), None
        for z in np.arange(b[2], b[5] - 1e-6, dz):
            z1 = min(z + dz, b[5])
            g = K.D.man_slice(m, float(z + z1) / 2)
            if prev is not None and prev.symmetric_difference(g).area < 0.6:
                self.L[-1][1] = z1
                continue
            prev = g
            if g.is_empty:
                prev = None
                continue
            shapely.prepare(g)
            d = shapely.distance(pts, g)
            d[d == 0] = -h
            self.L.append([z, z1, d.reshape(X.shape), g])

    def dist(self, q):
        n = self.L[0][2].shape
        u, v = np.clip((q[..., 0] - self.o[0]) / self.h, 0, n[0] - 1.001), np.clip((q[..., 1] - self.o[1]) / self.h, 0, n[1] - 1.001)
        i, j = u.astype(int), v.astype(int)
        u, v, z, out = u - i, v - j, q[..., 2], np.full(q.shape[:-1], 99.0)
        for z0, z1, G, _ in self.L:
            e = (G[i, j] * (1 - v) + G[i, j + 1] * v) * (1 - u) + (G[i + 1, j] * (1 - v) + G[i + 1, j + 1] * v) * u
            dz = np.maximum(np.maximum(z0 - z, z - z1), 0.0)
            out = np.minimum(out, np.where(e > 0, np.hypot(e, dz), np.where(dz > 0, dz, e)))
        return out


@lru_cache(None)
def fields():
    st = statics()
    fix = mf.Manifold.batch_boolean([m for k, m in st.items() if k not in ("뒤판", "바닥판")], mf.OpType.Add)
    ms = {"죔쇠": clamp_local(), "작업물과 손잡이": work_local() + handle_solid(0.0).translate((0.0, -TOP0, 0.0)), "받침과 무대": fix}
    with ThreadPoolExecutor(3) as ex:
        return dict(zip(ms, ex.map(Field, ms.values())))


def to_body(k, q, s, f):
    """조립 좌표의 점을 몸 k 의 자기 좌표로"""
    if k == "죔쇠":
        x, y, c, n = q[..., 0] - P[0], q[..., 1] - P[1], math.cos(f * DEG), math.sin(f * DEG)
        return np.stack([x * c + y * n, y * c - x * n, q[..., 2]], -1)
    return q - np.array([0.0, TOP0 - s, 0.0]) if k == "작업물과 손잡이" else q


def from_body(k, p, n, s, f):
    if k == "죔쇠":
        c, e = math.cos(f * DEG), math.sin(f * DEG)
        r = lambda q: np.stack([q[:, 0] * c - q[:, 1] * e, q[:, 0] * e + q[:, 1] * c, q[:, 2]], -1)   # noqa: E731
        return r(p) + np.array([*P, 0.0]), r(n)
    return (p + np.array([0.0, TOP0 - s, 0.0]), n) if k == "작업물과 손잡이" else (p, n)


def gap_to(k, q, s, f):
    """조립 좌표의 점 q 에서 몸 k 까지 거리(받침에는 뒤판과 바닥판도)"""
    d = fields()[k].dist(to_body(k, q, s, f))
    if k == "받침과 무대":
        fl = np.hypot(np.maximum(q[..., 1] - K.BASE_TOP, 0.0), np.maximum(q[..., 2] - 60.0, 0.0))
        bd = np.where(q[..., 1] > K.BOARD_Y[1], np.hypot(q[..., 1] - K.BOARD_Y[1], np.maximum(q[..., 2], 0.0)), q[..., 2])
        d = np.minimum(d, np.minimum(fl, bd))
    return d


_I = np.arange(82) + 0.5
DIR82 = np.stack([np.cos(math.pi * (1 + 5 ** 0.5) * _I) * np.sqrt(1 - (1 - _I / 41) ** 2), np.sin(math.pi * (1 + 5 ** 0.5) * _I) * np.sqrt(1 - (1 - _I / 41) ** 2), 1 - _I / 41], 1)


def finger_in(c, r, s, f, tol=0.35):
    """끝의 반지름이 r 이고 뒤로 15 mm 가며 반지름 8 로 굵어지는 손가락이 끝을 점 c 에 두고 82방향 가운데 어느 쪽으로든 놓일 수 있는가(세 몸·뒤판·바닥판 모두 피해서)"""
    free = lambda q, w: np.minimum.reduce([gap_to(k, q, s, f) for k in fields()]) >= w - tol   # noqa: E731
    if not free(c[None], r)[0]:
        return False
    t = np.arange(0.0, 46.0, 1.5)
    return bool(free(c + DIR82[:, None] * t[None, :, None], np.minimum(r + (FING_D / 2 - r) * t / 15.0, FING_D / 2)).all(axis=1).any())


def rim2(g, h):
    """평면 둘레의 점, 바깥쪽 방향, 고리 번호(scratch/pinch 의 참조 함수에서 옮김). 간격 h 는 12 mm 손가락 가운데가 지나는 길로 잼(볼록한 모서리에서는 점은 그대로, 방향만 돎)"""
    P_, N_, R_ = [], [], []
    for r in [r for q in K.D.polys(g.simplify(0.01)) for q in [orient(q)] for r in (q.exterior, *q.interiors)]:
        c = shapely.get_coordinates(r)
        c = c[:-1][np.linalg.norm(np.diff(c, axis=0), axis=1) > 1e-6]
        t = np.roll(c, -1, axis=0) - c
        ln, an = np.linalg.norm(t, axis=1), np.arctan2(t[:, 1], t[:, 0])
        turn = np.maximum((np.roll(an, -1) - an + math.pi) % (2 * math.pi) - math.pi, 0.0)
        e = np.concatenate([[0.0], np.cumsum(np.stack([ln, SQUEEZE / 2 * turn], 1).ravel())])
        m = max(8, int(e[-1] / h))
        s_ = (np.arange(m) + 0.5) * e[-1] / m
        k = np.searchsorted(e, s_, side="right") - 1
        i, on, u = k // 2, k % 2 == 0, s_ - e[k]
        a = an[i] + np.where(on, 0.0, u / (SQUEEZE / 2))
        P_.append(np.where(on[:, None], c[i] + t[i] / ln[i][:, None] * u[:, None], np.roll(c, -1, axis=0)[i]))
        N_.append(np.stack([np.sin(a), -np.cos(a)], 1))
        R_.append(np.full(m, len(R_)))
    return np.concatenate(P_), np.concatenate(N_), np.concatenate(R_)


class Rim:
    """한 몸의 입체 둘레 점들: 층마다 평면 둘레를 0.1 mm 로 잘게 나누고, 높이(2 mm 마다)와 위아래 모서리에서 기운 각(20도마다)을 곱함. 점 하나 = (층, 둘레 번호, 높이, 기운 각)"""
    def __init__(self, F):
        self.F, self.L = F, [rim2(q[3], FINE) for q in F.L]

    def coarse(self, stride):
        out = []
        for i, (z0, z1, *_) in enumerate(self.F.L):
            zs = [(z0 + 0.01, (0, -20, -40, -60, -80)), (z1 - 0.01, (0, 20, 40, 60, 80))] + [(z, (0,)) for z in np.arange(z0 + 2.0, z1 - 0.5, 2.0)]
            j = np.arange(0, len(self.L[i][0]), stride)
            out += [np.stack([np.full(len(j), float(i)), j, np.full(len(j), z), np.full(len(j), float(t))], 1) for z, ts in zs for t in ts]
        return np.concatenate(out)

    def shift(self, q, dj):
        """둘레를 따라 0.1 mm 씩 dj 칸 옮긴 점(같은 고리 안에서 돎)"""
        q = q.copy()
        for i in np.unique(q[:, 0]).astype(int):
            R_ = self.L[i][2]
            k = np.nonzero(q[:, 0] == i)[0]
            j = q[k, 1].astype(int)
            a, m = np.searchsorted(R_, R_[j]), np.bincount(R_)[R_[j]]
            q[k, 1] = a + (j - a + np.broadcast_to(dj, len(q))[k]) % m
        return q

    def xyz(self, q):
        """점과 바깥쪽 방향. 층을 나눈 자리에서 제 몸 속을 보는 점은 셋째 값이 거짓"""
        p, n = np.zeros((len(q), 3)), np.zeros((len(q), 3))
        for i in np.unique(q[:, 0]).astype(int):
            k = q[:, 0] == i
            j, t = q[k, 1].astype(int), q[k, 3] * DEG
            p[k] = np.c_[self.L[i][0][j], q[k, 2]]
            n[k] = np.c_[self.L[i][1][j] * np.cos(t)[:, None], np.sin(t)]
        return p, n, self.F.dist(p + 0.4 * n) > 0.05


@lru_cache(None)
def rims():
    return {k: Rim(F) for k, F in fields().items()}


def pinch_pair(a, b, ps, ds, stride=10, grow=0.0):
    """몸 a 의 둘레 점에 옆면을 댄 손가락을 몸 b 가 누르는 힘(참조 셈법, 손가락은 공으로): 지름 16 이 들어간 자세에서 이어서 12 까지 닫히는 점마다, 16 → 12 의 모든 걸음에서
        F = min 손 10 N * ds / (x^2 (dn + m dt)),  x = (16 - 눌린 지름) / 4,  dn 다가온 거리, dt 스친 거리, m = max(0.2, tan(벌어진 각 / 2)).
    ps 자세, ds 걸음마다 손이 간 거리, stride 둘레 간격(0.1 mm 의 몇 배), grow 는 b 를 그만큼 부풀림.
    빼는 것 셋(가장 센 값을 넘는 자리만 셈): 벌어진 각 90도 초과, 셋째 몸이 먼저 누른 손가락(그 몸과의 짝에서 셈), 지름 6 끝도 못 들어가는 자리.
    돌려줌 dict(F, pt, ang, n 닫히는 점 수, wide/cov/hid = (수, 가장 큰 값))"""
    R_, K_, n_ = rims()[a], list(fields()), len(ps)
    gap = lambda c, k: gap_to(b, c, *ps[k]) - grow   # noqa: E731
    out = dict(F=0.0, pt=None, ang=0.0, n=0, wide=[0, 0.0], cov=[0, 0.0], hid=[0, 0.0])

    def group(fn, k, *arr):
        """자세 번호 k 가 섞인 점들을 자세마다 묶어 셈"""
        res = None
        for v in np.unique(k):
            i = np.nonzero(k == v)[0]
            r = fn(int(v), *(x[i] for x in arr))
            if res is None:
                res = np.zeros((len(k), *r.shape[1:]))
            res[i] = r
        return res

    def put(k, p, n, d):
        return group(lambda v, p_, n_v, d_: (lambda x, u: x + d_[:, None] / 2 * u)(*from_body(a, p_, n_v, *ps[v])), k, p, n, d)

    def closing(k, k2, p, n, d):
        """지름 d 로 눌린 채 a 에 붙은 손가락에 k → k2 에서 b 의 면이 (다가온 거리, 스친 거리), 두 면이 벌어진 각의 cos"""
        c, u = put(k, p, n, d), group(lambda v, p_, n_v: from_body(a, p_, n_v, *ps[v])[1], k, p, n)
        e = 0.2 * np.vstack([np.eye(3), -np.eye(3)])
        h = group(lambda v, c_: gap((c_[:, None] + e), v), k, c)
        w = h[:, 3:] - h[:, :3]
        w /= np.maximum(np.linalg.norm(w, axis=1), 1e-9)[:, None]                                      # 손가락에서 b 쪽
        q = c + w * d[:, None] / 2
        go = lambda m: group(lambda v, q_, k_: group(lambda v2, y: from_body(m, y, y * 0, *ps[v2])[0], k_, to_body(m, q_, *ps[v])), k, q, k2)   # noqa: E731
        rel = go(b) - go(a)
        return d / 2 - group(lambda v, y: gap(y, v), k2, put(k2, p, n, d)), np.linalg.norm(rel - (rel * w).sum(1)[:, None] * w, axis=1), np.clip((u * w).sum(1), -1.0, 1.0)
    fric = lambda cs: np.maximum(0.2, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731

    def look(q):
        """둘레 점 q 를 따라가 가장 센 자리들을 out 에. 돌려줌 (12 까지 닫히는가, 센 자리 번호들)"""
        p, n, ok = R_.xyz(q)
        near = np.full(len(q), 99.0)
        for k in [*range(0, n_, max(1, n_ // 12)), n_ - 1]:                       # 지름 12 공이 닿을 만큼 가까워질 수 없는 점은 자세히 보지 않음(사이 자세에 움직이는 거리 3 을 더함)
            near = np.minimum(near, gap(from_body(a, p, n, *ps[k])[0], k))
        J = np.nonzero(ok & (near < SQUEEZE + 3.0))[0]
        f = np.full((n_, len(q)), 50.0)
        for k in range(n_) if len(J) else ():
            x, u = from_body(a, p[J], n[J], *ps[k])
            f[k, J] = gap(x + SQUEEZE / 2 * u, k) - SQUEEZE / 2
        ks, js, ds_ = [], [], []
        for dr in (1, -1):
            g0, g1 = (f[:-1], f[1:]) if dr == 1 else (f[1:], f[:-1])
            k, j = np.nonzero((g0 > 0) & (g1 <= 0))
            ks, js, ds_ = ks + [k + (dr < 0)], js + [j], ds_ + [np.full(len(k), dr)]
        k, j, dr = np.concatenate(ks), np.concatenate(js), np.concatenate(ds_)
        shut = (f <= 0).any(axis=0)
        if not len(k):
            return shut, []
        _, dt, cs = closing(k, k + dr, p[j], n[j], np.full(len(k), SQUEEZE))
        v = HAND * ds[np.minimum(k, k + dr)] / (np.maximum(f[k, j] - f[k + dr, j], 1e-9) + fric(cs) * dt)
        ang, hits, order = np.degrees(np.arccos(cs)), [], np.argsort(-v)
        for s0 in range(0, len(order), 300):
            I = order[s0:s0 + 300]
            if v[I[0]] <= out["F"]:
                break
            path = []
            for t, i in enumerate(I):                                              # 12 를 지나기 앞의 자세들(거꾸로)
                back = np.arange(k[i], -1, -1) if dr[i] == 1 else np.arange(k[i], n_)
                s_ = np.nonzero(f[back, j[i]] <= 0)[0]
                back = back[:s_[0]] if len(s_) else back
                path.append(np.stack([np.full(len(back), t), back], 1))
            T_, B_ = np.concatenate(path).T
            pp, nn, dd = p[j[I[T_]]], n[j[I[T_]]], dr[I[T_]]
            lo, hi = np.full(len(T_), SQUEEZE), np.full(len(T_), FING_D)
            x, u = put(B_, pp, nn, 0 * lo), group(lambda v_, a_, b_: from_body(a, a_, b_, *ps[v_])[1], B_, pp, nn)
            for _ in range(12):
                m = (lo + hi) / 2
                g = group(lambda v_, y: gap(y, v_), B_, x + m[:, None] / 2 * u) >= m / 2 - 1e-4
                lo, hi = np.where(g, m, lo), np.where(g, hi, m)
            op = lo > FING_D - 0.01
            x2 = (FING_D - hi) / (FING_D - SQUEEZE)
            use = (x2 > 1e-3) & (B_ + dd >= 0) & (B_ + dd < n_) & (B_ != k[I[T_]])
            step = np.full(len(T_), np.inf)
            if use.any():
                dn, dt, c_ = closing(B_[use], (B_ + dd)[use], pp[use], nn[use], lo[use])
                step[use] = np.where(dn > 1e-6, HAND * ds[np.minimum(B_, B_ + dd)[use]] / (x2[use] ** 2 * np.maximum(dn + fric(c_) * dt, 1e-9)), np.inf)
            for t, i in enumerate(I):
                w = np.nonzero(T_ == t)[0]
                o = np.nonzero(op[w])[0]
                if not len(o):
                    continue                                                       # 지름 16 이 들어간 적이 없음
                F = min(float(v[i]), float(step[w[:o[0] + 1]].min()))              # 마지막으로 들어갈 수 있던 자세부터
                if F <= out["F"]:
                    continue
                c12 = x[w[0]] + SQUEEZE / 2 * u[w[0]]
                why = "wide" if ang[i] > 90.0 else "cov" if any(gap_to(m, c12[None], *ps[k[i]])[0] < SQUEEZE / 2 - 0.3 for m in K_ if m not in (a, b)) else None
                if why is None and not any(finger_in(x[y] + r * u[y], r, *ps[B_[y]]) for r in (7.5, 3.0) for y in w[o]):
                    why = "hid"
                if why:
                    out[why] = [out[why][0] + 1, max(out[why][1], F)]
                    continue
                out.update(F=F, pt=tuple(round(float(y), 1) for y in x[w[0]]), ang=round(float(ang[i]), 1), pose=ps[k[i]])
                hits.append(int(j[i]))
        return shut, hits
    q = R_.coarse(stride)
    shut, hits = look(q)
    out["n"] = int(shut.sum())
    # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레(높이 0.5, 기운 각 5도씩도)를 0.1 mm 마다 다시
    row = (np.roll(q[:, [0, 2, 3]], -1, axis=0) == q[:, [0, 2, 3]]).all(axis=1)
    edge = q[row & (shut != np.roll(shut, -1))]
    more = [R_.shift(edge, d) for d in range(1, stride)] if len(edge) else []
    for i in hits[-3:]:
        z0, z1 = fields()[a].L[int(q[i, 0])][:2]
        for dz in ((-1.0, -0.5, 0.0, 0.5, 1.0) if q[i, 3] == 0 else (0.0,)):
            for t in ((0.0,) if q[i, 3] == 0 else (-15.0, -10.0, -5.0, 0.0, 5.0, 10.0, 15.0)):
                s_ = np.repeat(q[i:i + 1], 2 * stride + 1, axis=0)
                s_[:, 2], s_[:, 3] = min(max(q[i, 2] + dz, z0 + 0.01), z1 - 0.01), q[i, 3] + t
                more.append(R_.shift(s_, np.arange(-stride, stride + 1)))
    if more:
        look(np.concatenate(more))
    return out


def pinch_jobs(dense=1):
    """손잡이를 10 N 으로 밀거나 당김(작업물 자리 0.25 mm 마다, 죔쇠가 움직이기 시작하는 자리를 마디로) / 죔쇠 끝을 10 N 으로 돌림(작업물은 맨 아래, 0.12도마다): 세 몸의 짝마다 두 쪽 둘레. dense 는 자세를 몇 배로"""
    ss = np.concatenate([np.linspace(-1.0, 0.0, 4 * dense + 1), np.linspace(0.0, S_TOUCH, 29 * dense + 1)[1:], np.linspace(S_TOUCH, STROKE, 35 * dense + 1)[1:]])
    fs, r_far = np.linspace(0.0, OPEN, 48 * dense + 1), max(math.hypot(*q) for q in clamp_plan().exterior.coords)
    for nm, ps, ds in (("손잡이를 움직일 때", [(float(s), float(f_of(max(float(s), 0.0)))) for s in ss], np.abs(np.diff(ss))), ("죔쇠를 손으로 돌릴 때", [(STROKE, float(f)) for f in fs], np.abs(np.diff(fs)) * DEG * r_far)):
        for a, b in itertools.permutations(fields(), 2):
            if ps[0][0] != ps[-1][0] or "죔쇠" in (a, b):         # 죔쇠를 돌릴 때 작업물은 가만히 있음
                yield nm, a, b, ps, ds


@lru_cache(None)
def pinch():
    jobs = list(pinch_jobs())
    rims()
    with ThreadPoolExecutor(6) as ex:
        return [(*j[:3], r) for j, r in zip(jobs, ex.map(lambda j: pinch_pair(*j[1:]), jobs))]


# ═════════════════ 기울기·안 빠짐·조립 ═════════════════
def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(도)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


CL_TILT = 2 * CLR / L_HUB / DEG                          # 죔쇠가 기둥에서 기울 수 있는 각(구멍 틈 나누기 통 길이. 실제로는 받침 띠가 먼저 막아 더 작음)


def slab_top():
    return _bx(XK - SLAB_HW, XK + SLAB_HW, SLAB_Y[0], SLAB_Y[1], 0.0, ZS) + K.prism(base_plan(), 0.0, T)


@lru_cache(None)
def tilt_gaps():
    """죔쇠를 구멍 틈만큼 여덟 방향으로 실제로 기울이고 뒤로 0.4 밀어, 닿기로 한 곳(기둥·받침 띠·옆판 턱·작업물) 밖의 모든 것과 가장 가까운 거리"""
    st, best = statics(), (99.0, "", 0.0)
    for s in (0.0, 4.0, S_TOUCH, STROKE):
        f = f_of(s)
        m0 = clamp_solid(f).translate((0.0, 0.0, Z_PAD - JZ[0]))
        oth = {"홈 둘레와 판": slab_top(), "손잡이 꼬치": handle_solid(s), "뒤판": st["뒤판"], "멈춤 꼬치": st["멈춤 꼬치"], **{n: st[n] for n in PEG_NAMES.values()}}
        for az in range(0, 360, 45):
            m = tilt_solid(m0, CL_TILT, az, (*P, (JZ[0] + HUB_T) / 2))
            for k, q in oth.items():
                g = float(m.min_gap(q, 5.0)) if hit(m, q) <= 0 else -1.0
                if g < best[0]:
                    best = (g, k, f)
    return best


@lru_cache(None)
def pull_out():
    """손으로 앞으로(작업물은 위아래로도) 당겨 봄: 입체를 0.05 mm 씩 움직여 처음 걸리는 거리와, 1~4 mm 갔을 때 걸리는 부피의 최솟값. {이름: (노는 거리, 부피)}"""
    st = statics()
    lo, hi, s_lo, s_hi = free_range()

    def go(ms, stop, d):
        play, vol = 0.0, 1e9
        for m in ms:
            g = lambda q: hit(m.translate(tuple(float(q) * x for x in d)), stop)   # noqa: E731,B023
            z = 0.0
            while z < 3.0 and g(z + 0.05) <= TOL_V:
                z += 0.05
            play, vol = max(play, z), min([vol] + [g(q) for q in (1.0, 2.0, 3.0, 4.0)])
        return play, vol
    base = st["받침"]
    out = {"죔쇠를 앞으로": go([clamp_solid(f, o) for f in (lo, 0.0, 2.0, 4.0, hi) for o in OFFS[:1] + OFFS[1::2]], base, (0, 0, 1)),
           "작업물을 앞으로": go([work_solid(s, dx) for s in (0.0, 8.0, STROKE) for dx in (0.0, KG)], base, (0, 0, 1)),
           "작업물을 위로": go([work_solid(s_lo + 0.05)], st["멈춤 꼬치"], (0, 1, 0)), "작업물을 아래로": go([work_solid(s_hi - 0.05)], st["멈춤 꼬치"], (0, -1, 0))}
    return out


@lru_cache(None)
def ear_cover():
    """귀 넷이 죔쇠 앞면을 덮는 넓이(제곱 mm): (끼우는 각에서, 일하는 각 가운데 가장 작을 때)"""
    hub = circ(HUB_R).difference(key_hole())
    g = lambda f: ear_plan().intersection(affinity.rotate(hub, f, origin=(0, 0))).area   # noqa: E731
    lo, hi = free_range()[:2]
    return g(F_KEY), min(g(f) for f in np.linspace(lo, hi, 25))


S_ASM = 10.0                                             # 받침을 뒤판에 댈 때 작업물 자리


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st = statics()
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=1.0: max(hits(m.translate((0.0, 0.0, float(z))), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    base, out = st["받침"], []
    out.append(("죔쇠를 기둥에(책상)", down(clamp_solid(F_KEY), [base], 24.0, 0.5)))
    out.append(("죔쇠를 왼쪽으로 돌리기", max(hit(clamp_solid(float(f)), base) for f in np.arange(F_KEY, OPEN, 0.5))))
    cl = clamp_solid(OPEN)
    out.append(("작업물을 아래에서 밀어 넣기", max(hits(work_solid(float(s)), [base, cl]) for s in np.arange(S_ASM, 180.0, 1.5))))
    unit = [base, cl, work_solid(S_ASM)]
    out.append(("받침을 뒤판에", max(down(m, [st["뒤판"], st["바닥판"]], 30.0, 3.0) for m in unit)))
    cur = [st["뒤판"], st["바닥판"], *unit]
    for n in ("멈춤 꼬치", *PEG_NAMES.values()):
        out.append((n if n == "멈춤 꼬치" else "받침 꼬치", down(st[n], cur, 45.0, 3.0)))
        cur.append(st[n])
    out.append(("손잡이 꼬치", max(hits(handle_solid(S_ASM - float(q)), cur) for q in np.arange(0.0, 20.0, 1.0))))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m, flip=False):
    if flip:
        m = m.rotate((0.0, 180.0, 0.0))
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
clamp_make = lru_cache(None)(lambda: _flat(clamp_local()))
work_make = lru_cache(None)(lambda: _flat(work_local()))

PARTS = [
    dict(file="180-base.stl", label="받침(고정 옆판과 축 기둥, 홈 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 홈의 턱과 귀 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="180-clamp.stl", label="굽은 죔쇠", count=1, make=clamp_make, pose="평평한 뒷면을 바닥에 놓고 두꺼운 팔이 위로 오게 뽑아요"),
    dict(file="180-work.stl", label="작업물(나무 판 대신, 등줄기 한 몸)", count=1, make=work_make, pose="등줄기의 넓은 발을 바닥에 놓고 뽑아요. 넓어지는 곳과 손잡이 구멍 천장이 비탈이라 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_H, count=1, use="손잡이(작업물 구멍 속 끝까지)", at=[]),
    dict(len=SK_ST, count=1, use="멈춤 꼬치(작업물의 긴 구멍과 받침을 지나 뒤판에)", at=[H_ST]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침 꼬치(받침을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 0, 4: 0}
BUY = []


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
    return out


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
FREE_UP = STROKE - S_TOUCH                               # 맨 아래에서 올릴 때 죔쇠에 닿기까지 그냥 올라가는 거리
GAP_OPEN = hook_x(OPEN) - WORK_X[1]                      # 풀렸을 때 갈고리와 작업물 사이
GRIP_VAR = max(s_ for _, s_ in grip_play()) - min(s_ for _, s_ in grip_play())    # 구멍 틈 때문에 무는 자리가 달라지는 폭
GT = grip_table()

GUIDE = dict(
    principle="죔쇠(물건을 물어 붙잡는 도구)는 가운데 축에서 도는 지레예요. 작업물(여기서는 나무 판 대신 뽑은 토막)을 올리면 오른쪽 윗모서리가 죔쇠 위 팔의 안쪽 면을 밀어요. "
              "그러면 죔쇠가 시계 방향으로 돌아요. 아래 갈고리는 왼쪽으로 와서 작업물을 고정 옆판에 눌러 물어요. 작업물을 밀어 넣는 힘이 그대로 무는 힘이 되는 거예요. "
              f"이 모형에서 갈고리가 무는 힘은 손 힘의 {GT[0.5][1] / HAND:.1f}배에서 {GT[0.2][1] / HAND:.1f}배쯤이에요. 닿는 곳이 매끄러울수록 커요. "
              "책의 174번은 도는 턱이 두 개예요. 180번은 하나만 돌고 다른 하나는 고정된 옆판이에요. 목수가 작업대에서 나무 판을 붙잡을 때 써요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "책상에서 해요. 받침을 뒷면이 바닥에 닿게 놓아요. 굵은 기둥 끝에 귀(작은 혀) 네 개가 있어요. 죔쇠의 두꺼운 팔이 위에 오게 들어요. 팔 끝이 기둥 바로 위쪽을 가리키게 오른쪽으로 조금 돌려요. "
        "죔쇠 구멍의 홈 네 개를 귀에 맞춰 끝까지 내려요. 그다음 팔을 왼쪽으로 돌려 옆판 턱에 얹어요. 이제 귀에 걸려 앞으로 빠지지 않아요. 입체 그림은 다 돌린 뒤의 모습이에요.",
        "작업물을 끼워요. 손잡이 구멍이 있는 가는 쪽이 먼저 들어가요. 등줄기(뒤쪽의 긴 살)를 받침 홈의 아래쪽 끝에 맞추고 위로 밀어요. 죔쇠 팔 뒤로 지나가요. 작업물의 긴 구멍 속에 받침의 둥근 구멍이 보이면 멈춰요. 입체 그림에는 뒤판이 함께 그려져 있어요.",
        f"무대를 뒤로 눕혀요. 셋을 함께 들어 뒤판에 얹어요. {SK_ST} mm 꼬치를 작업물의 긴 구멍으로 넣어 {H_ST} 구멍에 꽂아요. 뒤판 뒤로 2 mm 나오게 밀어요. 이 꼬치는 작업물이 홈에서 빠지지 않게 막아요.",
        f"{SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. 이것도 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"{SK_H} mm 꼬치를 작업물 맨 위 구멍에 끝까지 밀어 넣어요. 이 꼬치가 손잡이예요. 뒤판 위로 솟아요.",
        f"무대를 다시 세워요. 손잡이를 쥐고 천천히 위로 당겨요. {FREE_UP:.0f} mm쯤은 그냥 올라가요. 그다음 작업물이 죔쇠 팔에 닿아요. {S_TOUCH:.0f} mm쯤 더 올리면 갈고리가 작업물을 물어요. "
        f"아래로 밀면 죔쇠가 제 무게로 돌아가 풀려요. 갈고리와 작업물 사이가 {GAP_OPEN:.0f} mm쯤 벌어져요. 죔쇠와 작업물 사이, 죔쇠와 옆판 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["작업물을 꽉 물린 다음 손을 놓아 보세요. 작업물이 도로 내려오나요? 내려오지 않는다면 무엇이 붙잡고 있을까요? 갈고리와 옆판이 누르는 곳을 살펴보세요.",
         "손잡이를 더 세게 당기면 갈고리도 더 세게 물까요? 작업물의 폭이 조금 넓거나 좁으면 죔쇠가 도는 각은 어떻게 달라질까요?"],
    simplify=[
        f"죔쇠의 바깥 모양, 작업물의 폭 {WORK_X[1] - WORK_X[0]:.0f} mm, 오르내리는 거리 {STROKE:.0f} mm, 죔쇠가 풀리는 각 {OPEN:.1f}도는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 뒤판 구멍에 맞추려고 전체를 오른쪽으로 {P[0] - 0.384 * U_:.1f} mm, 위로 {P[1] - 1.444 * U_:.1f} mm 옮겼어요.",
        f"책에서는 작업물을 아래에서 손으로 밀어 올려요. 여기서는 아래쪽에 손가락 자리가 모자라요. 그래서 작업물 위로 등줄기를 {KEEL_UP:.0f} mm 뻗게 하고 손잡이를 달아 위로 당겨요. 작업물이 올라가는 것은 같아요.",
        "책의 죔쇠는 갈고리 위쪽이 더 깊이 오목해요. 여기서는 손가락이 끼지 않게 그곳을 조금 메웠어요. 작업물 윗면도 오른쪽 턱만 남기고 왼쪽 앞을 파냈어요. 죔쇠를 미는 자리와 무는 자리는 그대로예요.",
        f"책의 작업물은 그냥 나무 판이에요. 여기서는 작업물 뒤에 등줄기를 붙이고 받침에 홈을 냈어요. 앞으로 빠지거나 비틀려 끼지 않게 하려는 거예요. 작업물도 {M_LEN:.0f} mm에서 {WORK_LEN:.0f} mm로 늘렸어요.",
        "책에서는 옆판을 나사 두 개로 고정하고 죔쇠도 나사로 달아요. 여기서는 옆판과 축 기둥을 받침 하나로 뽑고, 받침을 꼬치로 뒤판에 꽂아요. 축 나사의 머리 대신 귀 네 개가 죔쇠를 붙잡아요.",
        "책에서는 죔쇠 위 끝이 옆판 뒤로 숨어요. 여기서는 옆판 위쪽을 낮추어 그 앞으로 지나가게 했어요. 그래야 죔쇠를 앞에서 끼울 수 있어요. 낮춘 자리의 비스듬한 턱은 죔쇠가 너무 벌어지지 않게 막아요.",
        "책과 3D 설계에는 무엇이 죔쇠를 되돌리는지 나와 있지 않아요. 여기서는 위 팔을 두껍게 하고 아래쪽에 창을 내어 제 무게로 풀리게 했어요.",
        f"축 구멍에 틈이 있어서 무는 자리가 위아래로 {GRIP_VAR:.1f} mm쯤 달라질 수 있어요. 덜 물리면 손잡이를 조금 더 당기면 돼요.",
    ],
    note="세 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 벽 5겹(바깥 테두리를 다섯 번 찍는 두께) 이상, 채움(속을 채우는 비율) 50퍼센트 이상으로 해요. 채움이 적으면 살이 약해져요. "
         "기둥과 죔쇠 구멍은 사포로 매끈하게 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def solid_contact():
    """실제 입체에서: 문 자세의 작업물과 죔쇠(위쪽 면, 갈고리)의 틈, 옆판과 작업물의 틈, 풀린 자세의 갈고리 틈"""
    w, up, dn = work_solid(0.0), _bx(-99, 99, P[1] + 15, 300, 0, 60), _bx(-99, 99, -99, P[1] - 15, 0, 60)
    c0, c1 = clamp_solid(0.0), clamp_solid(OPEN)
    side = K.prism(side_plan(), ZS + 0.5, Z_SIDE)
    return float((c0 ^ up).min_gap(w, 9.0)), float((c0 ^ dn).min_gap(w, 9.0)), float(side.min_gap(w, 9.0)), float((c1 ^ dn).min_gap(work_solid(S_TOUCH), 20.0))


def check():
    rows = []
    bs = [m.bounding_box() for s in (0.0, STROKE) for m in (*movers(s).values(), base_asm())]
    lo_x, hi_x, lo_y = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs)
    top = max(b[4] for b in (base_asm().bounding_box(), clamp_solid(0.0).bounding_box()))
    ok = all(K.name_of(*K.hole(n)) == n for n in H_ANCH + (H_ST, H_P)) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP and top <= K.BOARD_Y[1]
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 받침과 죔쇠가 뒤판 안", ok, f"죔쇠 축 {H_P}, 받침 꼬치 {'·'.join(H_ANCH)}, 멈춤 꼬치 {H_ST}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{top:.1f} mm. 작업물의 손잡이만 뒤판 위로 솟음(끝 높이 {TOP0 - STROKE + Y_TIP:.0f}~{TOP0 + Y_TIP:.0f})"))
    g1, g2, g3, g4 = solid_contact()
    ok = max(g1, g2, g3) <= 0.06 and abs((g4 - g2) - (0.096 - 0.004) * U_) < 0.1 and abs((TOP0 - P[1]) - (2.283 - 1.444) * U_) < 0.15 and abs(WORK_X[1] - WORK_X[0] - 0.319 * U_) < 0.35
    rows.append(K.row("원본과 같은 치수와 움직임(설계표 값): 윗모서리와 갈고리와 옆판이 한꺼번에 맞닿아 묾", ok,
                      f"문 자세에서 입체로 잰 틈: 윗모서리와 죔쇠 {g1:.2f}, 갈고리와 작업물 {g2:.2f}, 옆판과 작업물 {g3:.2f} mm. 풀림 각 {OPEN:.2f}도에서 갈고리 틈 {g4:.2f} mm: 갈고리가 벌어진 거리 {g4 - g2:.2f}(설계표는 문 자세의 틈 0.004 를 빼고 0.092 곱하기 50 = 4.6). "
                      f"축에서 윗면까지 {TOP0 - P[1]:.2f} mm(설계표 0.839 곱하기 50 = 41.95), 작업물 폭 {WORK_X[1] - WORK_X[0]:.2f}(설계표 15.95)"))
    ang = [f_of(s) for s in np.arange(0.0, S_TOUCH, 0.25)]
    gp, (lo, hi, s_lo, s_hi) = grip_play(), free_range()
    ok = all(b > a for a, b in zip(ang, ang[1:])) and min(s for _, s in gp) > s_lo + 1.0 and hi < OPEN + 0.6 and s_hi >= STROKE \
        and f"{FREE_UP:.0f} mm쯤은" in GUIDE["steps"][6] and f"{GRIP_VAR:.1f} mm쯤" in " ".join(GUIDE["simplify"])
    rows.append(K.row("올릴수록 죔쇠가 한쪽으로만 돌아 묾. 축 구멍 틈이 어느 쪽으로 쏠려도 멈춤 꼬치에 닿기 전에 묾", ok,
                      f"맨 아래에서 {FREE_UP:.1f} mm 는 그냥 올라가고 그다음 {S_TOUCH:.1f} mm 동안 {OPEN:.1f}도 돎. 구멍 틈을 여덟 방향으로 다 쓴 입체로 찾은 무는 자리 {min(s for _, s in gp):.2f}~{max(s for _, s in gp):.2f} mm(폭 {GRIP_VAR:.1f}, 학생 글에 적음), "
                      f"멈춤 꼬치가 막는 자리 {s_lo:.1f}~{s_hi:.1f} mm. 죔쇠가 갈 수 있는 각 {lo:.1f}~{hi:.1f}도(옆판 턱에 얹힘)"))
    v1, w1, n1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(오르내리는 내내)", v1 <= TOL_V, f"{n1}자세(0.5 mm 마다, 닿기 시작할 때와 물 때는 0.1 mm 마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    tg = tilt_gaps()
    rows.append(K.row("죔쇠를 실제 입체로 기울이고 뒤로 밀어도 닿기로 한 곳 밖에는 안 닿음(여덟 방향, 네 자리)", tg[0] >= 0.3, f"구멍 틈만큼 {CL_TILT:.2f}도 기울 때 가장 가까운 것 {tg[1]} {tg[0]:.2f} mm({tg[2]:.1f}도)"))
    po = pull_out()
    rows.append(K.row("손으로 당겨도 안 빠짐: 모양이 막음(입체를 움직여 봄, 걸리는 부피 0.3 세제곱 mm 넘게)", all(p <= 1.0 and v > 0.3 for p, v in po.values()),
                      "; ".join(f"{k} {p:.2f} mm 놀고 그 뒤로 걸림(가장 적게 걸릴 때 {v:.1f} 세제곱 mm)" for k, (p, v) in po.items()) + ". 죔쇠는 기둥의 귀 넷, 작업물은 홈의 턱과 멈춤 꼬치가 막고, 받침은 받침 꼬치가 잡음(뽑는 힘은 아래 검사)."))
    ka, kb = ear_cover()
    rows.append(K.row("귀: 끼우는 각에서만 홈을 지나고, 작업물이 있는 동안 늘 5 제곱 mm 넘게 덮음", ka < 0.01 and kb >= 5.0 and lo - F_KEY > 10,
                      f"끼우는 각 {F_KEY:g}도에서 걸림 {ka:.2f}, 일할 때 덮음 {kb:.1f} 제곱 mm. 작업물이 갈고리를 막아 {lo:.1f}도 아래로 못 가서 끼우는 각까지 {lo - F_KEY:.0f}도 남음. 작업물은 멈춤 꼬치가 막음"))
    lk = {(y, th): slide_lock(y, th) for y in (Y_HAND, Y_TIP, KEEL_UP + 4.0) for th in (0.0, 15.0)}
    cl = cam_lock()
    rows.append(K.row(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(*lk.values(), cl) >= LOCK_NEED,
                      "모든 접촉에 같은 마찰. 작업물과 홈(올릴 때와 내릴 때, 세 자리, 여덟 방향으로 비스듬한 손 힘): "
                      + ", ".join(f"손잡이 {'가운데' if y == Y_HAND else '끝' if y == Y_TIP else '뿌리'} {th:.0f}도 {v:.2f}" for (y, th), v in lk.items()) + f". 윗모서리가 죔쇠를 밀어 돌리는 곳(기둥 마찰과 구멍 틈 포함) {cl:.2f}"))
    ok = all(GT[mu][1] >= 0.3 * HAND for mu in GT) and max(GT[mu][4] for mu in GT) <= HAND / 1.1 and f"{GT[0.5][1] / HAND:.1f}배에서 {GT[0.2][1] / HAND:.1f}배" in GUIDE["principle"]
    rows.append(K.row("미는 힘이 무는 힘이 됨(마찰 0 부터 0.847 까지), 꽉 물린 뒤에도 손 10 뉴턴 아래로 풀림", ok,
                      "손 10 뉴턴으로 올릴 때(마찰: 윗모서리 힘, 무는 힘, 옆판 힘, 그 뒤 도로 내리는 힘, 뉴턴): " + "; ".join(f"{mu:g}: {q[0]:.1f}, {q[1]:.1f}, {q[2]:.1f}, {q[4]:.1f}" for mu, q in GT.items())
                      + ". 마찰이 0.2 를 넘으면 손을 놓아도 마찰이 물린 채 버틸 수 있음(생각해 보기의 답)"))
    fb = fall_back()
    fill = {f_: clamp_mass(f_) for f_ in (1.0, 0.5, 0.2)}
    rows.append(K.row("죔쇠가 제 무게로 풀림: 기둥 마찰의 5배 이상(마찰 0.5), 1.1배 이상(마찰 0.77). 속을 꽉, 절반, 5분의 1만 채워 뽑아도", all(v >= (5.0 if mu <= 0.5 else 1.1) for (_, mu), v in fb.items()),
                      "; ".join(f"채움 {f_ * 100:.0f}퍼센트(무게 {fill[f_][0]:.0f} 그램, 무게중심이 축에서 왼쪽 {-fill[f_][1][0]:.1f} mm): " + ", ".join(f"마찰 {mu:g} 에서 {fb[(f_, mu)]:.1f}배" for mu in (0.3, 0.5, 0.77)) for f_ in (1.0, 0.5, 0.2))
                      + ". 원본에는 되돌리는 것이 나와 있지 않다고 학생 글에 적음"))
    nd, hv, dyn, slow, mw, mc = fast()
    rows.append(K.row("1초에 두 번 오르내려도 죔쇠가 윗모서리에서 뜨지 않고 손 힘이 넉넉함", hv >= 1.1 * nd and dyn <= HAND / 1.1 and slow <= HAND / 1.1,
                      f"따라 내려오는 데 필요한 각가속도 {nd:.0f}, 제 무게로 내는 각가속도 {hv:.0f}(1초 제곱에 라디안, 마찰 0.5). 1초에 두 번 왕복할 때 손 힘 {dyn:.1f}, 천천히 올릴 때 {slow:.1f} 뉴턴(작업물 {mw:.0f} 그램, 죔쇠 {mc:.0f} 그램)"))
    sr, cld = stress_rows(), clamp_loads()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
                      f"경우: 손잡이를 10 뉴턴으로 당기거나 밂(옆·앞 쪽까지), 죔쇠 둘레 어느 점이든 10 뉴턴으로 가장 나쁜 쪽(앞으로 당김 포함), 작업물을 올리는 동안 죔쇠를 어느 점에서든 {HOLD:g} 뉴턴까지 붙잡음. "
                      f"가장 큰 힘: 갈고리 {cld['N']:.0f}, 옆판 {cld['W']:.0f}, 기둥 {cld['R']:.0f}, 귀 {pull_ear():.0f} 뉴턴. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr)))
    ap_ = anchor_pull()
    rows.append(K.row(f"받침 꼬치({'·'.join(H_ANCH)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      "받침 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향, 붙잡는 힘 {HOLD:g} 뉴턴은 네 방향. 멈춤 꼬치는 셈에서 뺌"))
    fd, fw = finger_scan()
    zt = Z_HO + SKR
    rows.append(K.row(f"손잡이: 15 mm 물림, 꼬치가 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", KEEL_UP - Y_H0 >= 8 and zt <= TIP and fd >= FING_NEED,
                      f"물림 {KEEL_UP - Y_H0:.0f}, 꼬치 앞면이 뒤판에서 {zt:.1f}, 가장 가까운 것 {fw} {fd:.1f} mm(1 mm 마다, 무대까지). 돌리는 손잡이가 아니라 곧게 당기는 손잡이라 축에서 떨어진 거리는 따지지 않음"))
    pn = pinch()
    top = max(pn, key=lambda q: q[3]["F"])
    tot = lambda w: (sum(q[3][w][0] for q in pn), max(q[3][w][1] for q in pn))   # noqa: E731
    rows.append(K.row(f"손가락 끼임(모든 번호에 같은 셈법, 입체로 점마다): 들어간 손가락(지름 16)을 손 10 뉴턴이 지름 12 까지 누를 때 받는 힘 {PAIN / 4 / 1.1:.1f} 뉴턴 아래", all(q[3]["F"] < PAIN / 4 / 1.1 for q in pn),
                      f"가장 센 자리: {top[0]} {top[1]} 둘레와 {top[2]} {top[3]['F']:.1f} 뉴턴(점 {top[3]['pt']}, 두 면이 벌어진 각 {top[3]['ang']:.0f}도). 짝마다(닫히는 점 수): "
                      + "; ".join(f"{nm} {a} 둘레와 {b} {r['F']:.1f}({r['n']})" for nm, a, b, r in pn)
                      + ". 손잡이는 0.25 mm, 죔쇠는 0.12도 걸음, 둘레 1 mm 마다 보고 경계와 센 자리는 0.1 mm 마다 다시 봄. 뺀 자리(그 짝의 가장 센 값보다 큰 것의 수와 가장 큰 값): "
                      + "두 면이 90도 넘게 벌어져 밀려남 {} 곳 {:.1f}, 셋째 몸이 먼저 눌러 그 짝에서 셈 {} 곳 {:.1f}, 지름 6 끝도 82방향 어디로도 못 들어감 {} 곳 {:.1f}".format(*tot("wide"), *tot("cov"), *tot("hid"))))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼우고 돌릴 때 걸리는 데 없음", w <= TOL_V, ", ".join(dict.fromkeys(nm for nm, _ in ap)) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면, 손잡이 구멍 아래 살과 홈 바닥 포함)", min(*wl.values(), Z_HO - K.FIT_D / 2 - Z_FT, Z_FL) >= K.MIN_WALL,
                      ", ".join(f"{p['label'].split('(')[0]} " + (f"{wl[p['file']]:.2f}" if wl[p["file"]] < 90 else "얇은 곳 없음") for p in PARTS) + f", 손잡이 구멍 아래 {Z_HO - K.FIT_D / 2 - Z_FT:.2f}, 홈 바닥 {Z_FL:g}"))
    tip = SK_BACK + SK_ST
    ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and tip - Z_W >= 1.0 and tip <= TIP and abs(SK_BACK + SK_AN - T) < 0.01
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 멈춤 꼬치가 작업물 앞으로 1 mm 넘게 나옴", ok, f"{CUT_TXT}. 멈춤 꼬치 끝 {tip:.1f}(작업물 앞면 {Z_W:g}), 받침 꼬치 끝 {SK_BACK + SK_AN:g}(판 앞면 {T:g}). 멈춤 고리 없음"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        lim = 1.05 * (KEEL_UP - Y_H0) if "work" in p["file"] else 1.0            # 손잡이 구멍 천장의 폭 1 mm 띠만 다리 놓기
        wt = _watertight(m)
        ok = ok and wt and oh < lim and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음(손잡이 구멍 천장의 폭 1 mm 띠만 빼고), 출력판 안", ok, "; ".join(msgs)))
    G = GUIDE["steps"]
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", G[0]))
    used = [int(x) for t_ in G[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + G + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in G[4] and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and sorted(used) == sorted(q["len"] for q in SKEWERS) \
        and 5 <= len(G) <= 9 and all(h in G[4] for h in H_ANCH) and H_ST in G[3]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    return K.D.man_project(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC = ("#c8a165", "#6b4f2a")
COL = {"받침": ("#fde3c4", "#b45309"), "작업물": ("#86efac", "#166534"), "죔쇠": ("#93c5fd", "#1e40af")}


def clamp_front(f):
    """앞에서 본 죔쇠(창과 구멍은 뚫린 대로)"""
    return rot(clamp_plan().difference(windows()).difference(key_hole()), f, P)


def pin_front():
    return affinity.translate(unary_union([circ(R_A), ear_plan()]), *P)


def work_front(s, above=False):
    """앞에서 본 작업물(긴 구멍 뚫린 대로). above=True 면 죔쇠 팔과 받침에 가려지는 것을 셈하지 않고 다 그림"""
    y = TOP0 - s
    g = unary_union([box(WORK_X[0], y - WORK_LEN, WORK_X[1], y), box(XK - NECK, y - 1, XK + NECK, y + KEEL_UP)])
    if above:
        g = g.union(box(XK - FOOT, y - WORK_LEN, XK + FOOT, y + FOOT_UP))
    return g.difference(LineString([(XK, y - SLOT[0]), (XK, y - SLOT[1])]).buffer(SKR + 0.45, 32))


def ledge_front(s):
    """앞에서 본, 뒤로 파인 윗부분(턱의 왼쪽)"""
    y = TOP0 - s
    return box(WORK_X[0], y - LEDGE - Z_W + KEEL_Z, BLOCK_X, y).difference(LineString([(XK, y - SLOT[0]), (XK, y - SLOT[1])]).buffer(SKR + 0.45, 32))


def _front(f, s, op=1.0, fa=None):
    fa = f_of(s) if fa is None else fa
    f.path(base_plan(), *COL["받침"], 1.0, op)
    f.path(pad_plan(), "#fcd9a8", "#d08a3a", 0.6, op)
    f.path(work_front(s), *COL["작업물"], 1.0, op)
    f.path(ledge_front(s), "#bbf7d0", "#166534", 0.7, op)
    f.path(side_plan(), "#fdba74", "#b45309", 1.1, op)
    f.path(clamp_front(fa), *COL["죔쇠"], 1.1, op)
    f.path(pin_front(), "#fdba74", "#b45309", 0.9, op)
    y = TOP0 - s
    f.path(box(XK - SKR, y + KEEL_UP, XK + SKR, y + Y_TIP), *SKC, 0.9, op)


def grip_inset(f, x0, y0, scale, poses):
    """풀림과 묾을 나란히 작게(축이 원점). GLM 이 짠 함수(검토해 줄여 씀)"""
    for k, (title, wall, work, clamp, arrows) in enumerate(poses):
        f.at(x0 + 150.0 * k, y0, scale)
        for g, c in ((wall, ("#fdba74", "#b45309")), (work, COL["작업물"]), (clamp, COL["죔쇠"])):
            f.path(g, *c, 0.9, 1.0)
        f.path(circ(2.0), "#ffffff", "#334155", 0.9, 1.0)
        for a in arrows:
            f.line(*a, "arr", False, True)
        b = unary_union([wall, work, clamp]).bounds
        f.text((b[0] + b[2]) / 2, b[1] - 10.0, title, "s", "middle")


def _sheet(fname, title, steps, head=0.0, per_row=3, pw=300, note=None):
    """조립 순서를 칸마다 그린 그림(전체 판 고정, 회전 없음).
    steps 칸 키: cap(필수 설명), new(주황 빗금), old(회색), sk(꼬치+이름), sk_old, arrows, spin, text,
    stack [(이름, 두께 mm, board/ring/new/old/gap)] 뒤판 쪽부터(stack_title 로 제목 변경).
    head: 판 위에 비워 두는 높이(mm) — 판보다 위로 솟는 부품이 잘리지 않게 그린다."""
    xa, xb = K.X0 - 7, K.X0 + K.PITCH * (len(K.COLS) - 1) + 7
    ya, yb = K.Y0 - 7, K.Y0 + K.PITCH * (K.ROWS - 1) + 7
    sc = (pw - 40) / (xb - xa)
    board_h = (yb - ya) * sc + 26 + head * sc
    caps = [K._wrap(st["cap"], int((pw - 16) / 11.5)) for st in steps]
    nrow = (len(steps) + per_row - 1) // per_row
    rows_ = [list(range(r * per_row, min(len(steps), (r + 1) * per_row))) for r in range(nrow)]
    stack_hs = [74 if any(steps[k].get("stack") for k in ks) else 0 for ks in rows_]
    phs = [26 + board_h + stack_hs[r] + max(len(caps[k]) for k in ks) * 15 + 14 for r, ks in enumerate(rows_)]
    top = 44 + (16 * len(note) if note else 0)
    f = K.Fig(per_row * pw + (per_row + 1) * 12, top + sum(h + 12 for h in phs) + 8)
    f.text(16, 28, title, "h", "start", px=True)
    if note:
        for k, line in enumerate(note): f.text(16, 48 + 16 * k, line, "s", "start", px=True)
    for k, st in enumerate(steps):
        r_ = k // per_row
        stack_h = stack_hs[r_]
        px = 12 + (k % per_row) * (pw + 12)
        py = top + sum(h + 12 for h in phs[:r_])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{phs[r_]}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/>'
              f'<text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        # 정면도(칸 밖은 잘라 설명 글자와 겹치지 않게, 위에 head 만큼 여유)
        f.raw(f'<clipPath id="stc{k}"><rect x="{px}" y="{py}" width="{pw}" height="{26 + board_h}"/></clipPath><g clip-path="url(#stc{k})">')
        f.at(px + 26 - xa * sc, py + 30 + head * sc + yb * sc, sc)
        f.path(box(xa, ya, xb, yb), "#e8d3b0", "#9a7b4f", 1.0)
        for i in range(len(K.COLS)):
            for j in range(K.ROWS):
                f.path(Point(K.X0 + K.PITCH * i, K.Y0 + K.PITCH * j).buffer(K.FIT_D / 2, 16), "#fff8ec", "#b08d5c", 0.5)
        for i in range(len(K.COLS)): f.text(K.X0 + K.PITCH * i, yb + 1.5, K.COLS[i], "n")
        for j in range(K.ROWS): f.text(xa - 3.5, K.Y0 + K.PITCH * j - 1.2, str(j + 1), "n")
        for g in st.get("old", []): f.path(g, K.STEP_OLD_FILL, K.STEP_OLD_LINE, 0.9)
        for h in st.get("sk_old", []): f.path(Point(*K.hole(h)).buffer(K.SKEWER_D / 2, 16), "#e7d6b8", "#a08660", 0.7)
        for g in st.get("new", []): f.printed(g, 0.95)
        for h in st.get("sk", []):
            x, y = K.hole(h)
            f.path(Point(x, y).buffer(K.SKEWER_D / 2 + 0.4, 24), "#c8a165", "#6b4f2a", 1.0)
            f.path(Point(x, y).buffer(0.9, 12), "#6b4f2a", "none", 0)
            f.raw(f'<text x="{f.xy(x, y)[0]:.1f}" y="{f.xy(x, y)[1] - 7:.1f}" text-anchor="middle" font-size="10.5" '
                  f'font-weight="bold" fill="#1d4ed8" stroke="#fff" stroke-width="2.6" paint-order="stroke">{h}</text>')
        for x0_, y0_, x1_, y1_ in st.get("arrows", []): f.line(x0_, y0_, x1_, y1_, "arr", False, True)
        for cx, cy, r, a0, a1 in st.get("spin", []): f.arc_arrow(cx, cy, r, a0, a1)
        for x, y, t in st.get("text", []): f.text(x, y, t, "s")
        f.raw('</g>')
        # 꼬치 옆모습
        yy = py + 26 + board_h
        if st.get("stack"):
            f.raw(f'<text x="{px + 10}" y="{yy + 4}" font-size="10" fill="#475569">{st.get("stack_title", "")}</text>')
            tot = sum(t for _, t, _ in st["stack"])
            kx = min(6.0, (pw - 40) / max(tot, 1))
            x, cy, nl = px + 16, yy + 38, 0
            f.raw(f'<rect x="{x - 8}" y="{cy - 2.5}" width="{tot * kx + 18}" height="5" fill="#d9b47a" stroke="#6b4f2a" stroke-width="0.7"/>')
            for lab, t, kind in st["stack"]:
                fill, line = K._STACK_COL.get(kind, K._STACK_COL["old"])
                w = t * kx
                if fill:
                    f.raw(f'<rect x="{x:.1f}" y="{cy - 12}" width="{w:.1f}" height="24" fill="{fill}" stroke="{line}" stroke-width="0.8"/>')
                if lab:
                    f.raw(f'<text x="{x + w / 2:.1f}" y="{cy + 24 if nl % 2 == 0 else cy - 16:.1f}" text-anchor="middle" font-size="9" fill="#334155">{lab}</text>')
                    nl += 1
                x += w
        # 설명
        yc = py + 26 + board_h + stack_h + 12
        for n, line in enumerate(caps[k]): f.raw(f'<text x="{px + 10}" y="{yc + 15 * n:.1f}" font-size="12.5" fill="#16202e">{line}</text>')
    return f.save(fname, title)


def draw_assembly():
    f = K.Fig(1340, 830)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 작업물을 끝까지 올려 물린 자세. 점선 = 작업물을 내려 풀린 자세의 죔쇠", "s", "start", px=True)
    f.at(400, 740, 2.9)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    _front(f, 0.0)
    f.path(rot(Polygon(clamp_plan().exterior), OPEN, P), "none", "#1e40af", 0.8, 0.9, dash="4 3")
    for h in H_ANCH + (H_ST,):
        f.skewer_end(*K.hole(h), h, dy=-6.5)
    f.label(SIDE_X[0] + 4, 108, -62, 116, "고정 옆판(받침 한 몸)", "end")
    f.label(XK - 5, 70, -62, 78, "작업물(등줄기 한 몸)", "end")
    f.label(-0.5, 34, -62, 54, "갈고리(여기서 물어요)", "end")
    f.label(-1.5, TOP0 - 0.5, 48, 134, "윗모서리가 미는 곳", "start")
    f.label(30, 104, 60, 112, "굽은 죔쇠", "start")
    f.label(P[0] + 2, P[1], 60, 86, "축 기둥과 귀(받침 한 몸)", "start")
    f.label(XK - 1, K.hole(H_ST)[1] + 1, -62, 97, f"멈춤 꼬치({H_ST}, 긴 구멍 속)", "end")
    f.label(XK, TOP0 + Y_TIP - 8, 14, TOP0 + Y_TIP - 4, "손잡이 꼬치(위로 당겨요)", "start")
    f.line(-26, 192, -26, 212, "arr", False, True)
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 740, 2.9)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 60, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(0.0)
    for k in ("받침", *PEG_NAMES.values(), "멈춤 꼬치", "손잡이 꼬치", "작업물", "죔쇠"):
        f.path(side_proj(d[k]), *COL.get(k, SKC), 0.9, 0.8)
    f.label(9, 205, 24, 212, "손잡이", "start")
    f.label(9, 172, 24, 182, "위로 뻗은 등줄기", "start")
    f.label(34, 140, 44, 150, "죔쇠의 두꺼운 팔", "start")
    f.label(19, 36, 44, 46, "죔쇠와 작업물", "start")
    f.text(1110, 402, "풀릴 때와 물 때", "t", "start", px=True)
    mv = lambda g: affinity.translate(g, -P[0], -P[1])   # noqa: E731
    wb = lambda s: mv(box(WORK_X[0], TOP0 - s - WORK_LEN, WORK_X[1], TOP0 - s))   # noqa: E731
    wall, cp = mv(side_plan()), Polygon(clamp_plan().exterior)
    c, h = contact_geo()[0], contact_geo()[2]
    grip_inset(f, 1130, 550, 1.05, [("내리면 풀려요", wall, wb(12.0), rot(cp, OPEN), [(-29, -20, -29, -48)]),
                                   ("올리면 물어요", wall, wb(0.0), cp, [(-29, -48, -29, -10), (c[0] - 2, c[1] - 14, c[0] + 5, c[1] + 6), (h[0] + 20, h[1], h[0] + 1, h[1])])])
    K.notes(f, 780, [f"● 작업물이 올라가며 윗모서리로 죔쇠의 위 팔을 밀어요. 죔쇠가 {OPEN:.0f}도쯤 돌아 갈고리가 작업물을 옆판에 눌러요. 내리면 두꺼운 팔의 무게로 되돌아가요.",
                     "● 귀 네 개가 죔쇠를, 홈과 멈춤 꼬치가 작업물을 붙잡아서 멈춤 고리가 없어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 720)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def put(m, cx, cy, title, lines=()):
        s_ = 2.7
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

    put(base_make(), 220, 310, "받침", [f"기둥 지름 {2 * R_A:g}(끝에 귀 {N_EAR}개), 꼬치 구멍 {len(H_ANCH) + 1}개", f"아래에서 위까지 {base_make().bounding_box()[4] * 2:.0f}"])
    put(clamp_make(), 590, 270, "굽은 죔쇠", [f"몸통 두께 {JZ[1] - JZ[0]:.0f}, 위 팔 두께 {Z_ARM - JZ[0]:.1f}(왼쪽 끝 {Z_TIP - JZ[0]:.1f})", f"구멍 지름 {2 * (R_A + CLR):.1f}, 귀가 지나는 홈 {N_EAR}개"])
    put(work_make(), 900, 300, "작업물", [f"길이 {WORK_LEN + KEEL_UP:.1f}, 긴 구멍 폭 {2 * SKR + 0.9:.1f}", "가는 쪽 끝에 손잡이 구멍"])
    K.notes(g, 650, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    G = GUIDE["steps"]
    b_ = [base_plan(), pad_plan(), side_plan()]
    pegs = list(H_ANCH)
    wk = lambda s: work_front(s).difference(unary_union([side_plan(), clamp_front(f_of(s))]))   # noqa: E731
    hd = lambda s: box(XK - SKR, TOP0 - s + KEEL_UP, XK + SKR, TOP0 - s + Y_TIP)   # noqa: E731
    all_ = lambda s: [base_plan(), pad_plan(), wk(s), side_plan(), clamp_front(f_of(s)), pin_front()]   # noqa: E731
    a = S_ASM
    steps = [
        dict(cap=G[0]),
        dict(cap=G[1], new=[clamp_front(F_KEY), pin_front()], old=b_, spin=[(*P, 92.0, 98, 120)], text=[(62, 140, "책상에서")]),
        dict(cap=G[2], new=[wk(a)], old=[base_plan(), pad_plan(), side_plan(), clamp_front(OPEN), pin_front()], arrows=[(-60, 40, -60, 100)], text=[(62, 140, "책상에서")]),
        dict(cap=G[3], new=[circ(SKR, K.hole(H_ST))], old=all_(a), sk=[H_ST],
             stack=[("뒤판", 6.0, "board"), ("받침", Z_FL, "old"), ("", Z_FT - Z_FL, "gap"), ("작업물", Z_W - Z_FT, "old"), ("", SK_BACK + SK_ST - Z_W, "gap")], stack_title="멈춤 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=G[4], old=all_(a), sk=pegs, sk_old=[H_ST], stack=[("뒤판", 6.0, "board"), ("받침", T, "old")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=G[5], new=[hd(a)], old=all_(a), sk_old=pegs + [H_ST], arrows=[(4, 206, 4, 180)]),
        dict(cap=G[6], old=all_(0.0) + [hd(0.0)], sk_old=pegs + [H_ST], arrows=[(-26, 176, -26, 206)], spin=[(*P, 88.0, 132, 112)]),
    ]
    return _sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, head=TOP0 + Y_TIP - K.BOARD_Y[1] + 4.0, per_row=3, pw=330,
                  note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                        "2·3단계는 판 위에 그렸지만 책상에서 해요. 손잡이는 뒤판 위로 솟아요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    G = GUIDE["steps"]
    mv, st = movers(S_ASM), statics()
    pr = lambda f_, m: dict(kind="print", file=f"180-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=14, zoom=1.0), steps=[
        dict(text=G[0], add=[]),
        dict(text=G[1], add=[pr("base", st["받침"]), pr("clamp", mv["죔쇠"])]),
        dict(text=G[2], add=[pr("work", mv["작업물"])]),
        dict(text=G[3], add=[dict(kind="skewer", len=SK_ST, at=H_ST, solid=st["멈춤 꼬치"])]),
        dict(text=G[4], add=[dict(kind="skewer", len=SK_AN, at=h, solid=st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=G[5], add=[dict(kind="skewer", len=SK_H, at="손잡이", solid=mv["손잡이 꼬치"])]),
        dict(text=G[6], add=[]),
    ])
