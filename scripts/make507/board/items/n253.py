# 253 원심 안전 갈고리 — 출력만으로 만들기
# 드럼 팔 끝의 갈고리 셋이 제 무게로 드리워 있다가, 빨리 돌면 원심력으로 벌어져 받침판의 걸림턱에 걸려 드럼이 멈춤.
# 원본(src/mm507/models/m253.ts, kit/k253.ts, docs/mm507-sheets/253.md)과 다르게 한 것(까닭은 GUIDE.simplify): 스프링 대신 갈고리의 무게, 꼬치를 눕혀 갈고리가 아래로 드리움,
#   미늘 대신 두꺼운 추, 둥근 스터드 대신 납작한 걸림턱, 갈고리 핀이 도는 반지름, 뒤판을 눕혀 씀, 밧줄 대신 손잡이.
# 좌표(mm): 뒤판 앞면이 z = 0, 위가 +. 뒤판을 눕혀 쓰므로 무게는 z 아래로만 걸림.
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 253
NAME = "원심 안전 갈고리"
MODEL = "m253"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k253.ts K253, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
N3 = 3
R_PIN0, R_ST0, R_STr0, L0, PSI0, R_FR0, R_FL0 = 0.55 * SC, 0.97 * SC, 0.09 * SC, 0.62 * SC, 100.0, 1.38 * SC, 0.70 * SC      # 갈고리 핀이 도는 반지름, 스터드의 자리와 굵기, 팔 길이, 접힘과 펴짐 사이의 각, 틀, 플랜지
OMEGA0 = (0.5, 3.0, 1.6, 2.4)                         # 원본의 빠르기(1초에 라디안): 평소, 달아날 때, 갈고리가 펴지기 시작, 다 펴짐
O = (0.0, 88.0)                                       # 드럼 축의 자리(뒤판을 눕혀 놓고 위에서 본 가로, 세로)

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0. 뒤판을 눕혀 쓰므로 위쪽이 +) ═════════════════
Z_BASE, AX = 5.0, 0.2
Z0 = Z_BASE + AX                                      # 드럼의 밑면
L, FOOT = 36.3, -2.5                                   # 갈고리 꼬치에서 갈고리 끝까지, 꼬치에서 곧게 드리운다고 볼 때 갈고리 끝과 받침판 사이(쉴 때는 비스듬해서 더 멂)
ZP = Z_BASE + FOOT + L                                # 갈고리 꼬치의 높이
FL_R, FL_Z = 22.0, 8.2                                # 드럼 플랜지의 반지름, 윗면
BEAR, HTOP = 52.0, 60.0                               # 기둥을 감싸는 구멍의 위 끝, 손잡이 위 끝
SKR = K.SKEWER_D / 2
SKN = K.SKEWER_REF / 2                                # 부품의 높이를 정할 때 쓰는 기준 꼬치(꼬치가 달라져도 부품 모양은 그대로)
UP = 2.0
ZXS = BEAR + AX + SKN                                 # 기둥을 가로지르는 꼬치의 높이
Z_NAR = 40.0                                          # 기둥이 가늘어지는 높이
SK_BACK, SK_AN = -6.0, 15                             # 받침 꼬치는 뒤판 뒷면과 나란히(눕혀 놓으므로)

# ═════════════════ 치수 ═════════════════
CLR = 0.15                                            # 굴대 틈(한쪽)
RP = 57.0                                             # 갈고리 꼬치가 도는 반지름
PS_R, PS_N, PT_R = 11.0, 7.5, 13.2                     # 기둥: 아래쪽, 위쪽, 드럼 밑면을 받치는 가운데의 반지름
Z_THR, R_THR = 4.4, 66.0                               # 받침판의 가운데 밖을 살짝 낮춘 높이와 그 반지름(드럼 팔이 받침판에 안 비비게)
KN, COL, CUP = 23.6, 14.4, 19.0                       # 손잡이, 드럼 가운데 통, 손잡이 위쪽 움푹한 곳의 반지름
TH, GAP, CK = 12.0, 0.65, 3.6                          # 갈고리의 꼬치 구멍 길이(도는 쪽), 드럼 볼과의 옆 틈, 드럼 볼의 두께
TT, Z_TIP = 13.2, 24.0                                 # 추의 두께와 두꺼워지는 거리(꼬치에서 아래로): 무게가 끝에 몰려야 꼬치 마찰을 넉넉히 이김
TF = 10.6                                             # 갈고리 판의 두께. 앞 옆면은 꼬치 구멍의 끝과 나란함
WI = TH / 2 + GAP                                     # 드럼 팔의 홈 반폭
WO = WI + CK                                          # 드럼 팔의 반폭
HUB, ARM_H = 5.0, 5.4                                 # 갈고리와 드럼 볼에서 꼬치 구멍 둘레의 살 반지름
Y_TIP = max(TH / 2, TT - TH / 2)                      # 추의 옆 모서리가 가운데 면에서 떨어진 거리
XO, XH, XA_, XF = 6.3, -5.2, -0.8, -8.0                # 갈고리의 바깥면, 팔의 안쪽 면(꼬치 옆, 추 바로 위: 팔이 아래로 갈수록 가늘어져 무게가 끝에 몰림), 추의 안쪽 면(꼬치에서 바깥쪽으로 잰 거리)
D_FAT, BOT = 20.0, 4.0                                # 추가 시작하는 거리(꼬치에서 아래로), 추의 밑면이 안쪽으로 갈수록 들린 양(쉴 때 받침판에 안 닿게)
HEEL, H_HEEL, Z_HEEL = 6.8, 12.8, 9.8                # 갈고리 뒤축의 두께와 길이, 다 벌어졌을 때 뒤축이 닿는 벽이 시작하는 높이(꼬치에서). 그때 뒤축은 곧게 섬
HOOK_FIL = 13.0                                       # 갈고리의 뒤축과 팔 사이 구석의 반지름
IN_FIL = 12.0                                         # 뒤축 안쪽 구석의 반지름
X_BACK = -6.2                                         # 드럼 팔의 홈이 끝나는 벽(꼬치에서)
RIB_Z, RIB_W = 8.4, 3.2                               # 반폭 3.2(끝이 가벼워야 덜 세게 부딪힘). 드럼 팔 밑의 턱의 윗면: 접힌 갈고리의 추가 여기 기대어 섬(걸림턱과의 사이가 손가락보다 좁게 남음)
TH_IN, TH_MAX = 23.6, 39.2                                       # 갈고리가 접힌 각과 끝까지 벌어진 각(각도)
RSI, RSO, RFR = 79.5, 87.0, 84.9                      # 걸림턱의 안쪽과 바깥쪽, 틀의 반지름
ST_W, ST_Z, ST_C = 30.0, 20.0, 15.0                    # 걸림턱의 길이(도는 쪽), 윗면, 안쪽 위 모서리를 45도로 깎기 시작하는 높이(벌어지는 갈고리와 이 모서리 사이에서 손가락이 가위처럼 물리지 않게)
TB_OUT = 5.0                                          # 볼로 넓어지기 바로 앞의 살 두께(바깥으로 갈수록 덜 힘들어서 얇음)
TB_IN, TB, R_THIN, R_WIDE, TB_TOP = 10.6, 5.8, 33.0, 50.8, 3.8      # 드럼 팔의 살 두께: 가운데 통 옆, 얇은 데(부딪힐 때 휘어서 충격을 덜어 줌), 다 얇아지는 자리, 볼로 다 넓어지는 자리, 뒤축이 닿는 벽의 반폭
X_KNEE, X_OUT = -7.5, 11.0                            # 드럼 팔의 비스듬한 밑면이 더 가팔라지는 자리(꼬치에서), 밑에서 바깥으로 더 나온 양: 얇은 팔을 높게 해서 덜 부러지게
SK_P, SK_S = 25, 20                                   # 갈고리 꼬치, 기둥 꼬치
H_B = ("E1", "Q1", "B3", "T3", "B6", "T6", "B10", "T10", "B13", "T13", "E15", "Q15")
XS, HOLE_A = 90.0, 180.0

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
SLOW, FAST = 1.0, 2.0                                 # 1초에 도는 바퀴: 이보다 느리면 안 걸리고, 이만큼 빠르면 걸림


# ═════════════════ 도우미 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(SKR, z0, z1, x, y, 32)


def _place(m, a, c):
    return m.rotate((0.0, 0.0, float(a))).translate((c[0], c[1], 0.0))


def rot(g, a, o=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=o)


def put(g, a, c):
    return affinity.translate(rot(g, a), *c)


def flip(g):
    """왼쪽과 오른쪽을 바꿈"""
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - gap <= q[i + 3] and q[i] - gap <= p[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def _x(a, b):
    return a[0] * b[1] - a[1] * b[0]


# ═════════════════ 갈고리(꼬치가 원점. X 바깥쪽, y 도는 쪽, d 아래쪽) ═════════════════
def teardrop(r):
    """둥근 구멍에 +y 쪽 45도 지붕(눕혀 뚫은 구멍의 천장이 처지지 않게)"""
    t = r / math.sqrt(2.0)
    return circ(r, n=32).union(Polygon([(-t, t), (t, t), (0.0, 2 * t)]))


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게). 어느 쪽을 바닥에 놓아도 안 새는 첫 값(n220 과 같음)"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if all(_watertight(_flat(q.rotate((a, 0.0, 0.0)))) for a in (0.0, 180.0)):
            break
    return q


@lru_cache(None)
def hook_side():
    """갈고리의 옆모습(가로 X 바깥쪽, 세로 z 위쪽. 꼬치가 원점)"""
    arm = Polygon([(XH, -2.0), (0.0, 0.0), (XO, 0.0), (XO, -L), (XF, -L + BOT), (XF, -D_FAT - (XA_ - XF)), (XA_, -D_FAT)])
    g = unary_union([circ(HUB), arm, affinity.rotate(box(0.0, 0.0, HEEL, H_HEEL), -TH_MAX, origin=(0, 0))])
    g = g.union(g.buffer(HOOK_FIL, 32).buffer(-HOOK_FIL, 32).intersection(unary_union([box(2.0, -20.0, 99.0, 0.0), affinity.rotate(box(HEEL / 2, -5.0, 99.0, 99.0), -TH_MAX, origin=(0, 0))])))      # 뒤축과 팔이 만나는 바깥쪽 구석을 둥글게
    g = g.union(g.buffer(IN_FIL, 32).buffer(-IN_FIL, 32).intersection(affinity.rotate(Polygon([(0.9 - Z_HEEL, 0.0), (HEEL / 2, 0.0), (HEEL / 2, Z_HEEL - 0.9), (0.0, Z_HEEL - 0.9)]), -TH_MAX, origin=(0, 0))))      # 뒤축 안쪽 면과 꼬치 둘레가 만나는 구석도
    g = g.union(g.buffer(5.0, 32).buffer(-5.0, 32).intersection(box(-99.0, -99.0, 2.0, -14.0)))                # 팔과 추가 만나는 안쪽 구석도
    return big(g.buffer(-1.0, 16).buffer(2.0, 16).buffer(-1.0, 16))


HOLES = ((3.4, -27.2), (3.4, -31.6), (-0.4, -27.4), (-0.4, -30.9))      # 추를 무겁게 하는 가는 구멍(둘레에 벽이 더 찍혀 속이 참)


@lru_cache(None)
def hook_print():
    """갈고리(뽑는 자세: 앞 옆면이 바닥. 가로 -X, 세로 z)"""
    g = affinity.scale(hook_side(), -1.0, 1.0, origin=(0, 0))
    m = K.prism(g, 0.0, TF) + K.prism(circ(HUB), TF - 0.01, TH) - _cyl(K.TURN_D / 2, -1.0, 90.0, n=64)
    m = m + K.prism(big(g.intersection(box(-99.0, -99.0, 99.0, -Z_TIP))), TF - 0.01, TT)
    for x, z in HOLES:
        m = m - _cyl(0.7, -1.0, 90.0, -x, z, 16)
    return tidy(m)


@lru_cache(None)
def hook_local():
    """갈고리(꼬치가 원점, 아래로 드리운 자세: x 바깥쪽, y 도는 쪽, z 위)"""
    return hook_print().transform([[-1, 0, 0, 0], [0, 0, -1, TH / 2], [0, 1, 0, 0]])


def hook_at(th, az):
    """th 도 벌어진 갈고리를 드럼(축이 원점)의 az 도 쪽에"""
    return hook_local().rotate((0.0, -float(th), 0.0)).translate((RP, 0.0, ZP)).rotate((0.0, 0.0, float(az)))


# ═════════════════ 드럼 ═════════════════
@lru_cache(None)
def arm_side():
    """드럼 팔의 옆모습(가로 = 축에서의 거리 r, 세로 z). 밑은 45도로 비스듬해 받침 없이 뽑힘"""
    t = ARM_H / math.sqrt(2.0)
    zb = Z0 + 0.01 - ZP
    xb = zb + ARM_H * math.sqrt(2.0)
    g = Polygon([(t, -t), (X_KNEE, X_KNEE - ARM_H * math.sqrt(2.0)), (xb + X_OUT, zb), (6.0 - RP, zb), (6.0 - RP, TOP_IN - ZP), (COL - RP, TOP_IN - ZP), (X_BACK - 1.0, H_HEEL), (0.0, H_HEEL), (0.0, Z_HEEL), (-2.0, ARM_H * 0.9), (-ARM_H * 0.2, ARM_H * 0.97), (0.0, 0.0)]).union(circ(ARM_H)).union(rib_side())
    return affinity.translate(g.buffer(0.01), RP, ZP)


Z_CUT = ZP - 13.0                                     # 드럼 볼의 옆이 시작하는 높이
TOP_IN = 42.0                                         # 드럼 팔의 윗면이 가운데 통에 닿는 높이


def slot_side():
    """드럼 팔에서 갈고리가 흔들릴 홈의 옆모습"""
    hub = Polygon([(0.0, 60.0), (0.0, Z_HEEL), (X_BACK, Z_HEEL + X_BACK), (X_BACK, -60.0), (60.0, -60.0), (60.0, 60.0)])
    return affinity.translate(hub.difference(rib_side()).difference(back_fill()), RP, ZP)


@lru_cache(None)
def back_fill():
    """홈의 안쪽 벽 아래를 접힌 갈고리의 뒤까지 메움(꼬치가 원점, 틈 1.2): 비워 두면 가는 손가락 끝이 갈고리와 벽 사이에 들어가 세게 눌림"""
    fold = affinity.rotate(hook_side(), TH_IN, origin=(0, 0)).buffer(1.2)
    return big(box(X_BACK - 0.01, RIB_Z - ZP - 1.0, HUB, -2.0).difference(unary_union([affinity.translate(fold, float(d), 0.0) for d in range(0, 30)])).buffer(-0.2).buffer(0.2).union(box(X_BACK - 1.0, RIB_Z - ZP - 1.0, X_BACK, -2.0)))


@lru_cache(None)
def rib_side():
    """드럼 팔 밑의 턱(꼬치가 원점): 바깥 면이 접힌 갈고리의 추 안쪽 면과 나란함"""
    c, k, x = math.cos(TH_IN * DEG), math.sin(TH_IN * DEG), XF
    at = lambda z: ((x - k * z) / c, z)                                       # noqa: E731
    return Polygon([at(Z0 + 0.01 - ZP), at(RIB_Z - ZP), (-34.0, RIB_Z - ZP), (-34.0, Z0 + 0.01 - ZP)])


def upright(g, y0, y1):
    """(r, z) 평면의 윤곽을 y 쪽으로 y0~y1 두께로 세움"""
    return K.prism(g, -y1, -y0).transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


@lru_cache(None)
def arm_plan():
    """드럼 팔을 위에서 본 윤곽(0도 쪽): 가운데 통에서 가늘어지다가 볼로 넓어짐"""
    half = [(6.0, TB_IN / 2), (COL, TB_IN / 2), (R_THIN, TB / 2), (R_WIDE - (WO - TB_OUT / 2), TB_OUT / 2), (R_WIDE, WO), (90.0, WO)]
    return big(Polygon(half + [(x, -y) for x, y in half[::-1]]).buffer(1.5, 16).buffer(-3.0, 16).buffer(1.5, 16))


@lru_cache(None)
def drum_arm():
    """드럼 팔 하나(0도 쪽): 안쪽은 좁은 살, 바깥쪽은 갈고리를 사이에 두는 두 볼"""
    m = upright(arm_side(), -WO, WO) ^ K.prism(arm_plan(), 0.0, 99.0)
    top = upright(box(RP - 25.0, ZP + ARM_H, 99.0, 99.0), TB_TOP, 60.0)       # 볼 위로는 뒤축이 닿는 좁은 벽만 남김
    m = m - top - upright(box(RP - 25.0, ZP + ARM_H, 99.0, 99.0), -60.0, -TB_TOP)
    for s in (1, -1):                                                         # 볼 아래의 필요 없는 살을 45도로 깎음
        w = K.prism(Polygon([(s * TB_OUT / 2, 0.0), (s * 40.0, 0.0), (s * 40.0, Z_CUT + 40.0 - WO), (s * TB_OUT / 2, Z_CUT + TB_OUT / 2 - WO)]), R_WIDE - (WO - TB_OUT / 2), R_WIDE + 0.5)
        m = m - w.transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    side = box(R_WIDE - (WO - RIB_W), 0.0, 99.0, RIB_Z + 0.02)
    m = m - upright(side, RIB_W, 60.0) - upright(side, -60.0, -RIB_W)
    return m - upright(slot_side(), -WI, WI) - upright(affinity.translate(teardrop(K.FIT_D / 2), RP, ZP), -40, 40)


@lru_cache(None)
def drum_local():
    """드럼(플랜지, 팔 셋, 손잡이가 한 몸. 축이 원점, 첫 팔이 0도)"""
    r, n = PS_R + CLR, PS_N + CLR
    m = _cyl(FL_R, Z0, FL_Z, n=128) + _cyl(COL, Z0, HTOP) + _cone(COL - 0.02, KN, HTOP - 15.3 - (KN - COL), HTOP - 15.0, n=128) + _cyl(KN, HTOP - 15.0, HTOP, n=128)
    for k in range(N3):
        m = m + drum_arm().rotate((0.0, 0.0, 120.0 * k))
    m = m - _cyl(r, 0.0, Z_NAR + 0.4) - _cone(r, n, Z_NAR + 0.4, Z_NAR + 0.4 + r - n) - _cyl(n, Z_NAR, 90.0) - _cyl(CUP, BEAR, 90.0) - (_cone(CUP - 9.0, CUP, BEAR - 9.0, BEAR + 0.01) - _cyl(PS_N + 3.6, 0.0, 90.0))
    return tidy(m - cross_hole(ZXS, HOLE_A, r=SKN + 0.6, x0=2.0))


def cross_hole(z, a, c=(0.0, 0.0), L=60.0, r=None, x0=None):
    """높이 z 에서 a 도 쪽으로 가로지르는 구멍(r 을 안 주면 꼬치에 꼭 맞음, x0 을 주면 거기서 바깥쪽으로만)"""
    return K.prism(teardrop(r or K.FIT_D / 2), -L / 2 if x0 is None else x0, L / 2).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def cross_sk(z, a, c, L):
    return _cyl(SKR, -L / 2, L / 2, n=32).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


# ═════════════════ 받침판(틀과 걸림턱) ═════════════════
def _h(h):
    x, y = K.hole(h)
    return x - O[0], y - O[1]


def _w(x0, x1, y0, y1):
    return box(x0 - O[0], y0 - O[1], x1 - O[0], y1 - O[1])


@lru_cache(None)
def stud_side():
    """걸림턱의 옆모습(가로 = 축에서의 거리, 세로 z)"""
    return Polygon([(RSI, Z_BASE), (RSO, Z_BASE), (RSO, ST_Z), (RSI + ST_Z - ST_C, ST_Z), (RSI, ST_C)])


@lru_cache(None)
def stud_plan():
    """걸림턱을 위에서 본 윤곽(제 가운데가 0도 쪽). 두 옆면은 갈고리가 와서 닿을 때 갈고리의 옆면과 꼭 나란함"""
    b = {1: STUD_B, -1: STUD_B2}
    g = circ(RSO, n=256).difference(circ(RSI, n=256)).intersection(box(0.0, -40.0, 99.0, 40.0))
    for s in (1, -1):
        g = g.difference(affinity.rotate(box(0.0, -60.0, 120.0, TH / 2) if s > 0 else box(0.0, TH / 2 - TT, 120.0, 60.0), -s * b[s], origin=(0, 0)))
    return big(g).buffer(-0.4, 16).buffer(0.4, 16)


STUD_B, STUD_B2 = (math.degrees(math.asin(w / RSI) + math.asin(ST_W / 2 / RSI)) for w in (TH / 2, TT - TH / 2))      # 갈고리가 걸림턱에 닿을 때 갈고리와 걸림턱 가운데 사이의 각(제 방향, 거꾸로)


@lru_cache(None)
def base_plan():
    return unary_union([circ(RFR, n=256), *(rot(stud_plan(), 120.0 * k).buffer(0.5) for k in range(N3)), *(circ(6.0, _h(h)) for h in H_B)]).convex_hull.intersection(_w(-112, 112, K.BOARD_Y[0] + 0.3, K.BOARD_Y[1] - 0.3))


BORE = (PS_R - 2 * WALL, 2.0)                         # 기둥 속 구멍(벽이 안팎으로 더 찍히게)


@lru_cache(None)
def base_local():
    """받침판(드럼 축이 원점)"""
    top = ZXS + SKN + UP
    m = K.prism(base_plan(), 0.0, Z_BASE) - K.prism(circ(R_THR).difference(circ(PT_R)), Z_THR, 9.0)
    m = m + _cyl(PS_R, Z_BASE - 0.01, Z_NAR) + _cone(PS_R, PS_N, Z_NAR - 0.01, Z_NAR + PS_R - PS_N) + _cyl(PS_N, Z_NAR + PS_R - PS_N - 0.01, top)
    for k in range(N3):
        m = m + (K.prism(rot(stud_plan(), 120.0 * k), Z_BASE - 0.01, ST_Z) - _cone(RSI, RSI + ST_Z - ST_C + 0.01, ST_C, ST_Z + 0.01, n=256))
    zb = Z_NAR - (BORE[0] - BORE[1]) - 1.0
    m = m - _cyl(BORE[0], 1.6, zb - 0.01) - _cone(*BORE, zb - 0.01, zb + BORE[0] - BORE[1]) - _cyl(BORE[1], zb, 90.0) - cross_hole(ZXS, XS)
    for h in H_B:
        p = _h(h)
        m = m + K.prism(circ(6.0, p).intersection(base_plan()), Z_BASE - 0.01, SK_BACK + SK_AN) - _cyl(K.FIT_D / 2, -1.0, 90.0, *p, 32)
    return tidy(m)


# ═════════════════ 무게 ═════════════════
RHO, G_ACC, FILL = 1.24e-3, 9.81, 0.15                # g/세제곱 mm, m/s²


def _mom(p):
    """넓이, 1차 모멘트(가로·세로), 2차 모멘트(가로², 세로², 가로 곱하기 세로)"""
    p, out = orient(p), np.zeros(6)
    for r in (p.exterior, *p.interiors):
        q = shapely.get_coordinates(r)
        x0, y0, x1, y1 = q[:-1, 0], q[:-1, 1], q[1:, 0], q[1:, 1]
        k = x0 * y1 - x1 * y0
        out += [k.sum() / 2, ((x0 + x1) * k).sum() / 6, ((y0 + y1) * k).sum() / 6, ((x0 * x0 + x0 * x1 + x1 * x1) * k).sum() / 12, ((y0 * y0 + y0 * y1 + y1 * y1) * k).sum() / 12,
                ((x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0) * k).sum() / 24]
    return out


def slices(m, solid=False, h=0.4):
    """뽑는 자세의 입체를 h mm 마다 잘라 (높이, 무게를 곱한 모멘트들): 벽 4겹과 위아래 껍데기에 속 15퍼센트, solid 면 속이 꽉 찬 것"""
    b = m.bounding_box()
    zs = np.arange(b[2] + h / 2, b[5], h)
    cut = [K.D.man_slice(m, float(z)).buffer(0) for z in zs]
    out = []
    for i, z in enumerate(zs):
        core = cut[i].buffer(-WALL) if 3 <= i < len(cut) - 3 and not solid else Polygon()
        core = core.intersection(cut[i - 3]).intersection(cut[i + 3]) if not core.is_empty else core
        v = sum(k * _mom(p) for g, k in ((cut[i], 1.0), (core, -(1 - FILL))) for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and not p.is_empty)
        out.append((float(z), v * h * RHO))
    return out


@lru_cache(None)
def hook_mass(solid=False):
    """갈고리: 무게 g, 꼬치에서 잰 합 (X, d, X², d², X d), 드럼 축에서 쓰는 y² 의 합"""
    q = slices(hook_print(), solid)
    v = sum(t for _, t in q)
    return v[0], -v[1], -v[2], v[3], v[4], v[5], sum((TH / 2 - w) ** 2 * t[0] for w, t in q)


@lru_cache(None)
def drum_mass(solid=False):
    """드럼: 무게 g, 축 둘레의 관성 g 제곱 mm"""
    q = slices(drum_local(), solid)
    return sum(v[0] for _, v in q), sum(v[3] + v[4] for _, v in q)


def spin_inertia(th, solid=False):
    """드럼과 갈고리 셋이 함께 도는 관성(g 제곱 mm)"""
    M, X, D_, XX, DD, XD, YY = hook_mass(solid)
    c, s = math.cos(th * DEG), math.sin(th * DEG)
    return drum_mass(solid)[1] + 3 * (RP * RP * M + 2 * RP * (X * c + D_ * s) + XX * c * c + DD * s * s + 2 * XD * c * s + YY)


# ═════════════════ 갈고리가 벌어지는 힘 ═════════════════
R_F = K.TURN_D / 2                                    # 꼬치 둘레의 마찰이 드는 팔
R_S = HUB + 2 * 17.0 / TH * R_F                       # 갈고리가 옆으로 밀릴 때 마찰이 드는 팔: 옆면이 드럼 볼에 비비는 것과, 무게 중심이 꼬치 아래에 있어 구멍의 두 끝이 꼬치를 비트는 것


def forces(th, w, solid=False, tilt=0.0):
    """th 도 벌어진 갈고리가 1초에 w 라디안으로 돌 때: (원심력이 벌리는 돌림힘, 무게가 접는 돌림힘, 꼬치가 받는 힘). 단위 g m/s² mm 와 g m/s². tilt: 무게가 바깥쪽으로 기운 각(책상이 기운 것, 도)"""
    M, X, D_, XX, DD, XD, _ = hook_mass(solid)
    c, s = math.cos(th * DEG), math.sin(th * DEG)
    x, d = X * c + D_ * s, D_ * c - X * s
    xd = XX * -s * c + DD * s * c + XD * (c * c - s * s)
    gx, gz = G_ACC * math.sin(tilt * DEG), G_ACC * math.cos(tilt * DEG)
    k = w * w / 1000.0
    return k * (RP * d + xd) + gx * d, gz * x, math.hypot(k * (RP * M + x) + gx * M, gz * M)


def rest_angle(n, mu, way=1, solid=False, tilt=0.0):
    """1초에 n 바퀴로 고르게 돌 때 갈고리가 멈춰 있는 각. way 1: 접힌 데서 벌어지다 멈추는 각(마찰이 막음), -1: 벌어진 데서 접히다 멈추는 각"""
    w, lo, hi = 2 * math.pi * n, TH_IN, 89.0
    f = lambda t: (lambda q: q[0] - q[1] - way * mu * R_F * q[2])(forces(t, w, solid, tilt))      # noqa: E731
    if f(lo) <= 0:
        return lo
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) > 0 else (lo, m)
    return lo


def swing(speed, mu, T=3.0, solid=False, tilt=0.0, phase=0.0, bounce=0.4, dt=1e-4, th0=None, every=10):
    """드럼을 speed(초) -> 1초에 몇 바퀴 로 돌릴 때 갈고리 셋의 움직임(시간 흉내). 돌려줌 [(초, 드럼이 돈 각(도), 셋의 각)]"""
    M, X, D_, XX, DD, XD, _ = hook_mass(solid)
    I = (XX + DD) / 1000.0
    a, v = np.full(3, rest_angle(0.0, 0.0) if th0 is None else th0) * DEG, np.zeros(3)
    az, out, phi = np.arange(3) * 2 * math.pi / 3 + phase * DEG, [], 0.0
    st, ct = math.sin(tilt * DEG), math.cos(tilt * DEG)
    w = 2 * math.pi * speed(0.0)
    for i in range(int(T / dt)):
        w1 = 2 * math.pi * speed((i + 1) * dt)
        al, w = (w1 - w) / dt, w1
        phi += w * dt
        c, s = np.cos(a), np.sin(a)
        x, d = X * c + D_ * s, D_ * c - X * s
        xd = (DD - XX) * s * c + XD * (c * c - s * s)
        gx, gy = G_ACC * st * np.cos(az + phi), -G_ACC * st * np.sin(az + phi)
        k = w * w / 1000.0
        t = k * (RP * d + xd) + gx * d - G_ACC * ct * x
        N = np.hypot(k * (RP * M + x) + gx * M, G_ACC * ct * M)
        side = np.abs(2 * w * v * d / 1000.0 + al * (RP * M + x) / 1000.0 - gy * M)
        fr = mu * (R_F * N + R_S * side) / I * dt
        u = v + t / I * dt
        v = np.where(u > fr, u - fr, np.where(u < -fr, u + fr, 0.0))
        a = a + v * dt
        hi, lo = a > TH_MAX * DEG, a < TH_IN * DEG
        v = np.where(hi, -bounce * np.abs(v), np.where(lo, bounce * np.abs(v), v))
        a = np.clip(a, TH_IN * DEG, TH_MAX * DEG)
        if i % every == 0:
            out.append(((i + 1) * dt, phi / DEG, *(a / DEG)))
    return np.array(out)


# 끼임 공통 셈(scratch/pinch/pinch_ref.py 를 그대로 옮김): 손 10 뉴턴이 천천히 손가락(지름 16)을 12 까지 누르는 힘
FING_D, SQUEEZE, HAND, PINCH_LIM = 16.0, 12.0, 10.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                   # 좁은 자리를 다시 볼 때의 점 간격


def rim(g, h):
    """둘레 점, 바깥쪽 방향, 고리 번호. 간격 h 는 12 mm 손가락 가운데가 지나는 길로 잼(볼록한 모서리에서는 점은 그대로, 방향만 돎)"""
    P, N, R = [], [], []
    for r in [r for q in getattr(g, "geoms", [g]) if not q.is_empty for q in [orient(q)] for r in (q.exterior, *q.interiors)]:
        c = shapely.get_coordinates(r)
        c = c[:-1][np.linalg.norm(np.diff(c, axis=0), axis=1) > 1e-6]
        t = np.roll(c, -1, axis=0) - c
        ln, an = np.linalg.norm(t, axis=1), np.arctan2(t[:, 1], t[:, 0])
        turn = np.maximum((np.roll(an, -1) - an + math.pi) % (2 * math.pi) - math.pi, 0.0)      # 변 i 끝 꼭짓점에서 도는 각
        e = np.concatenate([[0.0], np.cumsum(np.stack([ln, SQUEEZE / 2 * turn], 1).ravel())])
        s = (np.arange(max(8, int(e[-1] / h))) + 0.5) * e[-1] / max(8, int(e[-1] / h))
        k = np.searchsorted(e, s, side="right") - 1
        i, on, u = k // 2, k % 2 == 0, s - e[k]
        a = an[i] + np.where(on, 0.0, u / (SQUEEZE / 2))
        P.append(np.where(on[:, None], c[i] + t[i] / ln[i][:, None] * u[:, None], np.roll(c, -1, axis=0)[i]))
        N.append(np.stack([np.sin(a), -np.cos(a)], 1))
        R.append(np.full(len(s), len(R)))
    return np.concatenate(P), np.concatenate(N), np.concatenate(R)


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D, memo=None, room=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  fing: 들어가는 손가락 지름
    room: 한도를 넘는 자리마다 부르는 함수(짝, 힘, 자세들, 손가락 가운데들) → 실제 입체에서 눌린 손가락이 거기 들어앉을 수 있는가
    memo: 같은 자세·윤곽으로 다시 부를 때(가는 손가락) 놓인 윤곽과 두 몸 사이 거리를 다시 쓰는 사전
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    memo = {} if memo is None else memo
    G, E, far_ = memo.setdefault("G", {}), memo.setdefault("E", {}), memo.setdefault("far", {})
    for nm, (gr, g, _) in bodies.items():
        if nm in G:
            continue
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), rim(g, fine)
        far_[nm] = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 0.01

    def moved(a, b):
        """한 걸음에 가 에서 본 나 의 점들이 옮겨 가는 거리의 한도(손가락과 나 사이 거리는 이보다 많이 안 변함)"""
        ga, gb = bodies[a][0], bodies[b][0]
        d, w = C[gb] - C[ga], A[gb] - A[ga]
        co, si = np.cos(A[ga]), np.sin(A[ga])
        r = np.stack([co * d[:, 0] + si * d[:, 1], co * d[:, 1] - si * d[:, 0]], 1)
        return np.abs((np.roll(w, -1) - w + math.pi) % (2 * math.pi) - math.pi) * far_[b] + np.linalg.norm(np.roll(r, -1, axis=0) - r, axis=1)
    dist = lambda q, g: shapely.distance(shapely.points(q), g)   # noqa: E731

    def at(nm, k, j, d):
        """k 자세에서 둘레 점 j 의 바깥쪽 d 만큼 떨어진 자리"""
        a, c = A[bodies[nm][0]][k], C[bodies[nm][0]][k]
        q = E[nm][0][j] + np.asarray(d, float)[..., None] * E[nm][1][j]
        co, si = np.cos(a), np.sin(a)
        return np.stack([co * q[..., 0] - si * q[..., 1] + c[..., 0], si * q[..., 0] + co * q[..., 1] + c[..., 1]], -1)

    def carry(nm, k, k2, q):
        """몸 nm 에 붙은 점 q 가 k → k2 에서 가는 자리"""
        g = bodies[nm][0]
        co, si, r = np.cos(A[g][k2] - A[g][k]), np.sin(A[g][k2] - A[g][k]), q - C[g][k]
        return np.stack([co * r[:, 0] - si * r[:, 1], si * r[:, 0] + co * r[:, 1]], 1) + C[g][k2]

    def closing(a, b, k, k2, j, d):
        """지름 d 로 눌린 채 가 에 붙어 있는 손가락에 k → k2 에서 나 의 면이 (다가온 거리, 스친 거리), 두 면이 벌어진 각의 cos"""
        c = at(a, k, j, d / 2)
        q = shapely.get_coordinates(shapely.shortest_line(shapely.points(c), G[b][k]))[1::2]
        u = (q - c) / np.maximum(np.linalg.norm(q - c, axis=1), 1e-9)[:, None]
        rel = carry(b, k, k2, q) - carry(a, k, k2, q)
        cs = np.clip(((c - at(a, k, j, 0 * d)) * u).sum(1) / (d / 2), -1.0, 1.0)
        return d / 2 - dist(at(a, k2, j, d / 2), G[b][k2]), np.linalg.norm(rel - (rel * u).sum(1)[:, None] * u, axis=1), cs
    fric = lambda cs: np.maximum(mu, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731  tan(벌어진 각 / 2)
    half, stride, out = squeeze / 2, max(1, round(step / fine)), {}

    def field(b, reach):
        """몸 b 의 제 자리에서 1 mm 눈금마다 잰 거리(눈금 사이에서는 참값과 0.708 넘게 다르지 않음): 거리, 왼쪽 아래 구석"""
        key = ("field", b)
        if key not in memo or memo[key][2] < reach:
            g = bodies[b][1].simplify(0.01)
            x0, y0, x1, y1 = g.bounds
            xs, ys = np.arange(math.floor(x0 - reach), x1 + reach + 1.0), np.arange(math.floor(y0 - reach), y1 + reach + 1.0)
            memo[key] = shapely.distance(shapely.points(*np.meshgrid(xs, ys, indexing="ij")), g), np.array([xs[0], ys[0]]), reach
        return memo[key]

    def slack(a, b, J):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈. 눈금 거리로 훑되 부호가 눈금으로 안 갈리는 곳과 0 을 지나는 걸음의 앞뒤는 모두 참 거리(그 밖은 부호만 쓰임)"""
        D, o, reach = field(b, half + 1.0)
        f, sure, gb = np.empty((n, len(J))), np.zeros((n, len(J)), bool), bodies[b][0]
        pts = np.full(len(J), half)

        def exact(k, j):
            f[k, j] = dist(at(a, k, J[j], pts[j]), G[b][k]) - half
            sure[k, j] = True
        for s in range(0, n, 32):
            k = np.arange(s, min(s + 32, n))[:, None]
            r = at(a, k, J, pts) - C[gb][k]
            co, si = np.cos(A[gb][k]), np.sin(A[gb][k])
            i = np.rint(co * r[..., 0] + si * r[..., 1] - o[0]).astype(int), np.rint(co * r[..., 1] - si * r[..., 0] - o[1]).astype(int)
            on = (i[0] >= 0) & (i[1] >= 0) & (i[0] < D.shape[0]) & (i[1] < D.shape[1])
            v = np.full(on.shape, reach)
            v[on] = D[i[0][on], i[1][on]]
            f[s:s + 32] = v - half
        exact(*np.nonzero(np.abs(f) <= 0.71))
        flip = (f > 0) != (np.roll(f, -1, axis=0) > 0)            # 이 걸음에 0 을 지남(마지막에서 처음으로 가는 걸음도)
        exact(*np.nonzero((flip | np.roll(flip, 1, axis=0)) & ~sure))
        return f

    def look(a, b, J, f, rec):
        tip = min(bodies[a][2], bodies[b][2])
        obs = [a] + [o for o in bodies if cover and bodies[o][2] >= tip and o not in (a, b)]
        ds, cand = travel(bodies[a][0], bodies[b][0]), []
        for dr in dirs:
            nx = np.roll(f, -dr, axis=0)
            k, j = np.nonzero((f > 0) & (nx <= 0))
            if not cyclic:
                q = (k + dr >= 0) & (k + dr < n)
                k, j = k[q], j[q]
            if len(k):
                _, vt, cs = closing(a, b, k, (k + dr) % n, J[j], np.full(len(k), squeeze))
                w, vn = HAND * ds[k if dr == 1 else k - 1], np.maximum(f[k, j] - nx[k, j], 1e-9)
                cand += [c for c in zip((w / (vn + fric(cs) * vt)).tolist(), k.tolist(), j.tolist(), [dr] * len(k), (w / vn).tolist(), (w / np.hypot(vn, vt)).tolist(), np.degrees(np.arccos(cs)).tolist()) if c[-1] <= open_max]
        hits = []
        for v, k, j, dr, rate, arm, ang in sorted(cand, reverse=True):
            if v <= rec["F"]:
                break                                             # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
            c = at(a, np.array(k), J[j], half)
            cov = [o for o in obs if first and o != a and frozenset((a, o)) not in skip and G[o][k].distance(shapely.points(c)) < half - 0.3]
            if cov:                                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                if audit is not None:
                    audit.append((a, b, cov, k, J[j], dr, v, ang))
                continue
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), fing / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                got[got] = dist(p16[got], G[o][back[got]]) >= fing / 2 - (0.0 if o == b else 0.3)
            if not got.any():
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), fing)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
                lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
            x, nxt = (fing - hi) / (fing - squeeze), (back + dr) % n
            vn, vt, cs = closing(a, b, back, nxt, jj, lo)
            w = HAND * ds[back if dr == 1 else (back - 1) % n]
            q = (vn > 1e-6) & (x > 1e-3) & (back != k)
            F = min(v, float((w[q] / (x[q] ** stiff * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
            rec["rate"], rec["armmax"] = max(rec["rate"], rate), max(rec["armmax"], arm)
            if F > rec["F"] and room is not None and F > PINCH_LIM and not room(frozenset((a, b)), F, back, at(a, back, jj, lo / 2)):
                continue                                          # 실제 입체에서는 눌린 손가락이 들어앉을 데가 없는 자리
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip:
            continue
        go = moved(a, b)
        if go.max() < 1e-9:
            continue
        near = memo.setdefault(("near", squeeze, *sorted((a, b))), None)
        if near is None:
            near = memo["near", squeeze, *sorted((a, b))] = bool(shapely.dwithin(G[a], G[b], squeeze).any())
        if not near:                                              # 어느 자세에서도 눌린 손가락 굵기보다 가까워지지 않는 짝
            continue
        m = len(E[a][0])
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


# ═════════════════ 끼임: 이 번호의 몸과 길 ═════════════════
def top_view(m):
    """입체를 위에서 본 윤곽"""
    p = m.project().to_polygons()
    return unary_union([Polygon(q) for q in p if len(q) > 2 and Polygon(q).exterior.is_ccw]).buffer(0.01).buffer(-0.01)


@lru_cache(None)
def swing_ends(e=0.0, px=0.0, pz=0.0):
    """모든 윤곽이 e 만큼 통통하고 갈고리가 꼬치 틈만큼 (px, pz) 밀렸을 때 실제로 움직이는 두 끝(뒤축이 드럼 팔의 벽에, 추가 드럼 팔 밑의 턱에 닿음)"""
    arm = affinity.translate(arm_side().difference(slot_side()), -RP - px, -ZP - pz).buffer(e)
    bar, leg = (hook_side().intersection(q).buffer(e) for q in (affinity.rotate(box(-1.0, HUB + 1.0, 99, 99), -TH_MAX, origin=(0, 0)), box(-99, -99, 99, -HUB - 0.5)))
    touch = lambda g, t: affinity.rotate(g, t, origin=(0, 0)).intersection(arm).area > 1e-4      # noqa: E731
    hi = next(t for t in np.arange(30.0, 80.0, 0.05) if touch(bar, t))
    lo = next(t for t in np.arange(30.0, -30.0, -0.05) if touch(leg, t))
    return float(lo) + 0.05, float(hi) - 0.05


@lru_cache(None)
def spin_bodies(th, e=0.0):
    """위에서 본 몸들: 갈고리 하나(th 도 벌어짐)와 드럼, 걸림턱 셋, 기둥"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    out = {"갈고리": ("D", fat(top_view(hook_at(th, 0.0))), 0.0), "드럼 팔": ("D", fat(top_view(drum_arm())), 0.0), "플랜지": ("D", fat(circ(FL_R, n=128)), 0.0), "손잡이": ("D", fat(circ(KN)), 0.0)}
    for k in range(N3):
        out[f"걸림턱 {k + 1}"] = ("fix", fat(rot(stud_plan(), 120.0 * k)), 0.0)
    return out


@lru_cache(None)
def drum_side():
    """드럼을 축을 지나는 면으로 자른 옆모습(가로 r, 세로 z, 팔이 있는 쪽)"""
    return unary_union([arm_side(), box(-FL_R, Z0, FL_R, FL_Z), box(-COL, Z0, COL, HTOP), box(-KN, HTOP - 15.0, KN, HTOP), Polygon([(-COL, HTOP - 15 - KN + COL), (COL, HTOP - 15 - KN + COL), (KN, HTOP - 15), (-KN, HTOP - 15)])])


@lru_cache(None)
def side_bodies(e=0.0, mid=False):
    """옆에서 본 몸들(갈고리가 흔들리는 면): 갈고리는 꼬치가 원점. mid: 드럼 팔을 홈의 가운데에서 자른 것(지름 10 인 가는 손가락은 폭 13 mm 인 홈 속으로도 들어감)"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    return {"갈고리": ("H", fat(hook_side()), 0.0), "드럼": ("D", fat(drum_side().difference(slot_side()) if mid else drum_side()), 0.0), "걸림턱": ("fix", fat(stud_side()), 0.0), "받침판": ("fix", fat(box(-RFR, 0.0, RFR, Z_BASE)), 0.0)}


R_FAR = math.hypot(L, max(-XF, XO))                    # 갈고리를 손으로 밀 때 꼬치에서 가장 먼 자리


def pinch_spin(th, e=0.0, thin=False, fine_=True, step=0.5, off=(0.0, 0.0)):
    """드럼을 손으로 돌림(갈고리는 th 도 벌어진 채, 드럼은 틈만큼 off 로 밀린 채). 손은 가장 먼 자리(걸림턱의 바깥 반지름)를 민다고 봄"""
    a = np.arange(-32.0, 32.01, 0.05) if fine_ else np.arange(0.0, 360.0, 0.5)
    return _nip(spin_bodies(th, e), lambda g, k: (a[k] * DEG, off) if g == "D" else (0.0, (0.0, 0.0)), len(a), RSO * (a[1] - a[0]) * DEG, thin, step, not fine_)


def pinch_swing(e=0.0, thin=False, step=0.5, drum=(0.0, 0.0), pin=(0.0, 0.0), mid=False):
    """갈고리를 손으로 벌리고 접음. drum: 드럼이 기울거나 뜬 양, pin: 갈고리가 꼬치 틈만큼 밀린 양(옆모습의 가로, 세로)"""
    a = np.arange(*swing_ends(e, *pin), 0.05)
    p = {"H": lambda k: (a[k] * DEG, (RP + drum[0] + pin[0], ZP + drum[1] + pin[1])), "D": lambda k: (0.0, drum)}
    return _nip(side_bodies(e, mid), lambda g, k: p[g](k) if g in p else (0.0, (0.0, 0.0)), len(a), R_FAR * 0.05 * DEG, thin, step, False)


def _nip(B, place, n, t, thin, step, cyclic):
    """공통 셈. 예외 없음: 다른 몸이 막는 것도(cover=False, first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌"""
    kw = dict(fing=10.0, squeeze=7.5) if thin else {}
    r = pinch_ref(B, place, n, lambda a, b: np.full(n, t), step=step, cyclic=cyclic, cover=False, first=False, open_max=180.0, **kw)
    return {k: (v["F"], v["ang"], v["pt"], v["at"]) for k, v in r.items()}


# ═════════════════ 걸리는 순간의 충격 ═════════════════
E_HI = 3500.0                                         # 플라스틱의 굳기(큰 쪽: 덜 휘어 부딪히는 힘이 크게 나옴)
RPS_HIT = 2.5                                         # 부딪히는 힘을 보는 빠르기: 글에 적은 1초 두 바퀴보다 빠른 손까지


def _mom2(g):
    """가운데 줄(y = 0) 둘레의 단면 2차 모멘트"""
    return sum(_mom(p)[3] for p in getattr(g, "geoms", [g]))


def contact(th):
    """th 도 벌어진 갈고리가 걸림턱에 닿는 자리의 가운데: (축에서의 거리, 높이)"""
    h = affinity.translate(affinity.rotate(hook_side(), th, origin=(0, 0)), RP, ZP).intersection(box(0.0, Z_BASE, RSO, ST_Z))
    g = h.intersection(stud_side())
    g = g if g.area > 1e-6 else h.intersection(box(h.bounds[2] - 0.01, Z_BASE, RSO, ST_Z))      # 옆 모서리만 닿는 각에서는 가장 바깥 끝
    return g.centroid.x, g.centroid.y


def arm_cut(r):
    """드럼 팔을 축에서 r 떨어진 데서 자른 단면(가로 = 도는 쪽 y, 세로 z)"""
    strip = box(r - 0.05, -9.0, r + 0.05, 99.0)
    w = arm_plan().intersection(strip.union(box(r - 0.05, -99.0, r + 0.05, 99.0))).bounds[3]
    tall = lambda g, v: [box(-v, q.bounds[1], v, q.bounds[3]) for q in getattr(g, "geoms", [g]) if not q.is_empty]      # noqa: E731
    return unary_union(tall(arm_side().intersection(strip), w)).difference(unary_union(tall(slot_side().intersection(strip), WI)))


def shell(g):
    """세워 뽑은 단면에서 벽 4겹만"""
    return g.difference(g.buffer(-WALL))


@lru_cache(None)
def flex(th):
    """걸린 자리를 1 뉴턴으로 도는 쪽으로 밀 때 물러나는 양(mm): 드럼 팔의 휨과 비틀림, 갈고리의 휨. 기둥·받침판·걸림턱이 휘는 것은 안 넣어 힘이 크게 나오는 쪽"""
    rc, zc = contact(th)
    out, h = 0.0, 0.5
    for r in np.arange(COL + h / 2, RP, h):
        g = arm_cut(r)
        x0, z0, x1, z1 = g.bounds
        b = x1 - x0
        H, m, t = g.area / b, rc - r, g.centroid.y - zc
        lo, hi = min(b, H), max(b, H)
        J = hi * lo ** 3 * (1 / 3 - 0.21 * lo / hi * (1 - (lo / hi) ** 4 / 12))
        out += h * (m * m / (E_HI * _mom2(g)) + t * t / (E_HI / 2.7 * J))
    c = math.hypot(rc - RP, zc - ZP)
    for d in np.arange(h / 2, c, h):
        g = hook_side().intersection(box(-30, -d - 0.05, 30, -d + 0.05)).bounds
        out += h * (c - d) ** 2 / (E_HI * (g[2] - g[0]) * (TH if d < HUB - 1.0 else TF) ** 3 / 12)
    return out


def impact(n=RPS_HIT, th=TH_MAX, solid=True, hand=HOLD * KN):
    """1초 n 바퀴로 돌던 드럼과 갈고리 셋이 갈고리 하나로 멈출 때 걸린 자리의 힘: 도는 에너지를 부품이 휘며 다 받고, 그동안 손도 손잡이를 돌림힘 hand 로 계속 민다고 봄. (에너지 밀리줄, 굳기, 힘)"""
    e = 0.5 * (spin_inertia(th, solid) + 3 * _sk_g(SK_P) * (RP ** 2)) * 1e-6 * (2 * math.pi * n) ** 2
    k, f = 1 / flex(th), hand / contact(th)[0]
    return e, k, f + math.sqrt(f * f + 2 * k * e)


def _sk_g(L_):
    return math.pi * SKR ** 2 * L_ * 0.8e-3


# ═════════════════ 자리와 자세 ═════════════════
CATCH_AZ = -STUD_B                                    # 첫 갈고리가 0도 쪽 걸림턱에 막 닿는 드럼의 각


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"받침판": base_local().translate((*O, 0.0)), "뒤판": board_solid(), "기둥 꼬치": cross_sk(ZXS, XS, O, SK_S)}
    st.update({f"받침 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


def pin_local(k):
    """갈고리 꼬치(드럼 축이 원점, k 번째 팔)"""
    return _cyl(SKR, -SK_P / 2, SK_P / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((RP, 0.0, ZP)).rotate((0.0, 0.0, 120.0 * k))


def movers(s):
    """자세 (드럼이 돈 각, 갈고리 셋이 벌어진 각)"""
    d = {"드럼": _place(drum_local(), s[0], O)}
    for k in range(N3):
        d[f"갈고리 {k + 1}"] = _place(hook_at(s[1], 120.0 * k), s[0], O)
        d[f"갈고리 꼬치 {k + 1}"] = _place(pin_local(k), s[0], O)
    return d


def all_solids(s):
    return {**statics(), **movers(s)}


# ═════════════════ 천천히 돌 때와 빨리 돌 때 ═════════════════
MUS = (0.0, 0.2, 0.3, 0.5, 0.77)
TILT_D = 3.0                                          # 책상이 기운 각(도)


def tip_r(th, e=0.0):
    """th 도 벌어진 갈고리가 걸림턱 높이에서 가장 멀리 나간 반지름"""
    g = affinity.translate(affinity.rotate(hook_side(), th, origin=(0, 0)), RP, ZP).intersection(box(0.0, Z_BASE, 200.0, ST_Z))
    return g.bounds[2] + e


@lru_cache(None)
def open_rows():
    """빠르기마다 갈고리 끝의 반지름: {(바퀴, 마찰): (접힌 데서 벌어질 때의 최소, 벌어진 데서 접힐 때의 최대)}. 속을 15퍼센트 채울 때와 꽉 채울 때, 책상이 3도 기울 때까지"""
    out = {}
    for n in (0.5, SLOW, 1.25, 1.5, 1.75, FAST, RPS_HIT):
        for mu in MUS:
            q = [(rest_angle(n, mu, 1, s, t), rest_angle(n, mu, -1, s, t)) for s in (False, True) for t in (-TILT_D, 0.0, TILT_D)]
            out[n, mu] = tuple(tip_r(min(max(v, TH_IN), TH_MAX)) for v in (min(a for a, _ in q), max(a for a, _ in q), max(b for _, b in q)))
    return out


def first_turn(mu, way=1):
    """갈고리 끝이 걸림턱 안쪽 반지름을 넘는 데 드는 빠르기(1초에 몇 바퀴)"""
    return next(n for n in np.arange(0.5, 4.0, 0.01) if tip_r(min(rest_angle(n, mu, way), TH_MAX)) > RSI)


@lru_cache(None)
def free_angle():
    """갈고리 끝(옆 모서리까지)이 걸림턱의 안쪽에 막 닿는 각"""
    return float(next(t for t in np.arange(TH_IN, TH_MAX, 0.05) if math.hypot(tip_r(t), Y_TIP) > RSI))


@lru_cache(None)
def back_ratio():
    """무게가 접는 돌림힘과 꼬치 마찰의 비: 마찰마다 (다 벌어진 데서 턱에 기대어 다 접힌 데까지 온 길의 최소, 그 각)"""
    r = lambda t, mu: min((lambda q: q[1] / (mu * R_F * q[2]))(forces(t, 0.0, s)) for s in (False, True))      # noqa: E731
    return {mu: min((r(t, mu), float(t)) for t in (*np.arange(TH_IN, TH_MAX, 0.25), TH_MAX)) for mu in (0.5, 0.77)}


def swing_rows(part, of=2):
    """시간 흉내: (빠르기, 마찰, 꽉 채움, 기울기) → (갈고리 끝의 가장 먼 반지름, 빨라진 뒤 첫 갈고리가 걸리기까지 드럼이 돈 각, 멈춘 뒤 다 접히기까지 걸린 초)"""
    todo, out = [c for c in itertools.product((SLOW, FAST), (0.0, 0.2, 0.5, 0.77), (False, True), (0.0, TILT_D))][part::of], {}
    rs = np.array([tip_r(t) for t in np.arange(-5.0, 60.0, 0.25)])
    for n, mu, solid, tilt in todo:
        up, end = 0.1 if n == SLOW else 0.5, 1.6
        q = swing(lambda t: n * min(t / up, 1.0) if t < end else 0.0, mu, T=end + 1.0, solid=solid, tilt=tilt, dt=2e-4)
        r = np.interp(q[:, 2:], np.arange(-5.0, 60.0, 0.25), rs)
        go = q[:, 0] < end
        hit_ = None
        if n == FAST:
            for k in range(N3):                                               # 갈고리 k 의 앞면이 걸림턱의 옆면을 지나는 때
                f = np.floor((q[:, 1] + 120.0 * k + STUD_B) / 120.0)
                i = np.nonzero((np.diff(f) > 0) & (r[1:, k] > RSI + 1.0) & go[1:])[0]
                if len(i):
                    a = float(q[i[0], 1] - np.interp(up, q[:, 0], q[:, 1]))
                    hit_ = a if hit_ is None else min(hit_, a)
        late = np.nonzero((q[:, 2:] > TH_IN + 1.0).any(axis=1))[0]
        out[n, mu, solid, tilt] = float(r[go].max()), hit_, float(q[late[-1], 0] - end) if len(late) and q[late[-1], 0] > end else 0.0
    return out


@lru_cache(None)
def arm_beam():
    """드럼 팔 하나를 여섯 마디(팔의 네 자리, 꼬치, 갈고리 끝)로 나눔: 마디의 반지름, 도는 쪽 굳기 행렬, 팔 토막마다 축 둘레의 관성(g 제곱 mm)"""
    rc, zc = contact(TH_MAX)
    ed = (COL, 24.0, 33.0, 42.0, R_WIDE, 99.0)
    R = np.array([(a + b) / 2 for a, b in zip(ed[:4], ed[1:5])] + [RP, rc])
    F, h = np.zeros((6, 6)), 0.5
    for r in np.arange(COL + h / 2, RP, h):
        g = arm_cut(r)
        b = g.bounds[2] - g.bounds[0]
        H = g.area / b
        lo, hi = min(b, H), max(b, H)
        J = hi * lo ** 3 * (1 / 3 - 0.21 * lo / hi * (1 - (lo / hi) ** 4 / 12))
        m, t = np.maximum(R - r, 0.0), np.array([0.0] * 5 + [g.centroid.y - zc])
        F += h * (np.outer(m, m) / (E_HI * _mom2(g)) + np.outer(t, t) / (E_HI / 2.7 * J))
    F[5, 5] = flex(TH_MAX)                                                    # 끝에는 갈고리의 휨까지
    inert = []
    for a, b in zip(ed, ed[1:]):
        t = K.to_mesh(drum_arm() ^ (_cyl(b, -1.0, 99.0) - _cyl(a, -2.0, 100.0)))
        t.density = RHO
        inert.append(float(t.moment_inertia[2, 2] + t.mass * (t.center_mass[0] ** 2 + t.center_mass[1] ** 2)))
    return R, np.linalg.inv(F + np.eye(6) * 1e-7), np.array(inert)


@lru_cache(None)
def finger_hit(n):
    """다 벌어진 갈고리 끝이 가만히 있는 손가락(살만 눌림)에 부딪힘(161 번 방식, 시간으로 풂): 속을 꽉 채운 드럼의 가운데와 휘는 팔 셋(저마다 여섯 마디)과 갈고리가 함께 밀고 들어옴. (에너지 밀리줄, 가장 큰 힘)"""
    w0, (R, Kb, A) = 2 * math.pi * n, arm_beam()
    M, X, D_ = hook_mass(True)[:3]
    f = min(0.98, (X * math.cos(TH_MAX * DEG) + D_ * math.sin(TH_MAX * DEG)) / M / (R[5] - RP))      # 갈고리의 무게를 꼬치와 끝에 나눔(무게 중심이 맞게)
    m = np.array([*(A[:4] / R[:4] ** 2), A[4] / RP ** 2 + M * (1 - f) + _sk_g(SK_P), M * f]) * 1e-6
    hub = (drum_mass(True)[1] - 3 * A.sum()) * 1e-6
    dt = min(4e-7, 0.3 / math.sqrt(np.linalg.eigvalsh(Kb / np.sqrt(np.outer(m, m))).max()))
    w, ph, Y, V, top = w0, 0.0, np.zeros((3, 6)), np.tile(R * w0, (3, 1)), 0.0
    for _ in range(int(0.03 / dt)):
        S = -((Y - ph * R) @ Kb)
        t = -float((S @ R).sum())
        q = K_SKIN * max(Y[0, 5], 0.0)
        top = max(top, q)
        S[0, 5] -= q
        V += S / m * dt
        w += t / hub * dt
        Y += V * dt
        ph += w * dt
        if Y[0, 5] < 0:
            break
    return 0.5 * (spin_inertia(TH_MAX, True) + 3 * _sk_g(SK_P) * RP ** 2) * 1e-6 * w0 ** 2, float(top)


K_SKIN = 75.0                                         # 손가락 살이 눌리는 굳기(161 번과 같은 값, 1 mm 에 75 뉴턴)


# ═════════════════ 힘 ═════════════════
FING_L, FING_NEED = 15.0, 13.2                        # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
Z_H = HTOP - FING_L / 2                               # 손가락이 미는 높이
SLANT = {"곧게": (0.0, 0.0), "바깥으로 15도": (15.0, 0.0), "안으로 15도": (-15.0, 0.0), "위로 15도": (0.0, 15.0), "아래로 15도": (0.0, -15.0)}


def arm_fric(z, side, fwd, e=0.0):
    """손잡이 옆을 한쪽에서만 힘 1 로 밀 때 축에서 생기는 마찰 팔의 합(마찰 1 에)과 돌리는 팔. 손이 구멍보다 앞에 있어 구멍의 앞뒤 끝이 서로 반대로 기둥에 기대고, 앞뒤로 비스듬한 힘은 원판 뒷면이나 꼬치가 받으며 기울이는 몫도 더함"""
    c, s, L = math.cos(fwd * DEG), abs(math.sin(fwd * DEG)), BEAR - Z0
    a = c * (z - Z0) / L + s * KN / L
    return a * (PS_N + CLR + abs(e)) + max(a - c, 0.0) * (PS_R + CLR + abs(e)) + s * PT_R, KN * c * math.cos(side * DEG)


@lru_cache(None)
def locks():
    out = {}
    for e in (-0.3, 0.0, 0.3):
        for zn, z in (("손잡이 가운데", Z_H), ("손잡이 끝", HTOP)):
            for sn, v in SLANT.items():
                f, arm = arm_fric(z, *v, e)
                out[zn + " " + sn] = min(out.get(zn + " " + sn, 99.0), arm / f)
    return out


def hand_need(mu, z, side=0.0, fwd=0.0, load=1.0):
    """갈고리 꼬치 자리에 load 뉴턴 짐(되돌리는 쪽)을 단 채 천천히 돌리는 손 힘"""
    f, arm = arm_fric(z, side, fwd)
    if arm <= mu * f:
        return float("inf")
    W = (drum_mass(True)[0] + 3 * hook_mass(True)[0]) * G_ACC / 1000
    return (load * (RP + mu * (PS_R + CLR)) + mu * W * PT_R) / (arm - mu * f)


# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
def _fem(g, loads, b, pt, h=0.1, near=1.0):
    """평면 응력 유한 요소(네모 칸 h mm)로 윤곽 g 를 풀어 가장 큰 폰 미제스 응력. loads(가로, 세로) → [(마디마다의 몫, (가로 힘, 세로 힘))]: 서로 평형인 힘을 모두 넓게 나눠 줌(고정한 데가 없어 거기 몰리는 허깨비가 없음).
    손끝이 닿는 점 pt 에서 near mm 안(눌린 자국)은 빼고, 계단 가장자리가 튀지 않게 0.5 mm 네모 안에서 고르게 함"""
    x0, y0, x1, y1 = g.bounds
    nx, ny = int((x1 - x0) / h) + 1, int((y1 - y0) / h) + 1
    XX, YY = np.meshgrid(x0 + (np.arange(nx) + 0.5) * h, y0 + (np.arange(ny) + 0.5) * h)
    on, nu, gp = shapely.contains_xy(g, XX, YY), 0.35, 1 / math.sqrt(3)
    D = E_HI / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])

    def B(s, t):
        dN = np.array([[t - 1, 1 - t, 1 + t, -1 - t], [s - 1, -1 - s, 1 + s, 1 - s]]) / (2 * h)
        M = np.zeros((3, 8))
        M[0, ::2] = M[2, 1::2] = dN[0]
        M[1, 1::2] = M[2, ::2] = dN[1]
        return M
    Ke = sum(B(s, t).T @ D @ B(s, t) for s in (-gp, gp) for t in (-gp, gp)) * h * h / 4 * b
    jj, ii = np.nonzero(on)
    n0 = jj * (nx + 1) + ii
    nd = np.stack([n0, n0 + 1, n0 + nx + 2, n0 + nx + 1], 1)
    dof = np.stack([2 * nd, 2 * nd + 1], 2).reshape(len(nd), 8)
    N = 2 * (nx + 1) * (ny + 1)
    used = np.zeros(N // 2, bool)
    used[nd.ravel()] = True
    PX, PY = (v.ravel() for v in np.meshgrid(x0 + np.arange(nx + 1) * h, y0 + np.arange(ny + 1) * h))
    f = np.zeros(N)
    for w, q in loads(PX, PY):
        w = w * used
        f[0::2] += q[0] * w / w.sum()
        f[1::2] += q[1] * w / w.sum()
    X, Y, m = (PX - PX[used].mean()) * used, (PY - PY[used].mean()) * used, used.sum()      # 칸 때문에 조금 남는 돌림은 온 몸에 나눠 꼭 평형이 되게
    t = (X * f[1::2] - Y * f[0::2]).sum() / (X * X + Y * Y).sum()
    f[0::2] += (Y * t - f[0::2].sum() / m) * used
    f[1::2] -= (X * t + f[1::2].sum() / m) * used
    dg = np.maximum(np.bincount(dof.ravel(), np.tile(np.diag(Ke), len(dof)), N), 1e-9)
    u, r = np.zeros(N), f.copy()
    p = r / dg
    rz, r0 = r @ p, math.sqrt(f @ f)
    while math.sqrt(r @ r) > 1e-6 * r0:                                       # 켤레 기울기법
        q = np.bincount(dof.ravel(), (p[dof] @ Ke).ravel(), N)
        a = rz / (p @ q)
        u, r = u + a * p, r - a * q
        z = r / dg
        rz, k = r @ z, rz
        p = z + rz / k * p
    S = np.zeros((3, ny, nx))
    S[:, jj, ii] = ((u[dof] @ B(0, 0).T) @ D.T).T
    k = int(round(0.2 / h))
    avg = lambda v: sum(np.pad(v, k)[k + i:k + i + ny, k + j:k + j + nx] for i in range(-k, k + 1) for j in range(-k, k + 1))   # noqa: E731
    sx, sy, t = (avg(v) / np.maximum(avg(on.astype(float)), 1e-9) for v in S)
    ok = on & (np.hypot(XX - pt[0], YY - pt[1]) > near)
    return float(np.sqrt(sx * sx - sx * sy + sy * sy + 3 * t * t)[ok].max())


def heel_stress():
    """다 벌어진 갈고리의 끝을 50 뉴턴으로 더 밀 때(드럼 팔의 벽이 뒤축을, 꼬치가 구멍을 받침)의 가장 큰 응력"""
    c, s, ra = math.cos(TH_MAX * DEG), math.sin(TH_MAX * DEG), K.TURN_D / 2
    pt, tip, lo, h = (XO - 0.6, -L + 1.2), math.hypot(XO, L), Z_HEEL + 0.3, 0.1
    F = HOLD * L / tip, HOLD * XO / tip
    S = (pt[0] * F[1] - pt[1] * F[0]) / ((lo + H_HEEL) / 2)                   # 벽이 뒤축을 미는 힘
    H = S * c, -S * s
    R = -F[0] - H[0], -F[1] - H[1]                                            # 꼬치가 구멍의 벽을 미는 힘(반쪽 둘레에 가운데가 세게)
    n = math.hypot(*R)

    def loads(X, Y):
        r = np.maximum(np.hypot(X, Y), 1e-9)
        yield (np.hypot(X - pt[0], Y - pt[1]) < 0.35) * 1.0, F
        yield ((np.abs(X * c - Y * s) < 0.12 + h / 2) & (np.abs(X * s + Y * c - (lo + H_HEEL) / 2) < (H_HEEL - lo) / 2 - 0.3)) * 1.0, H
        yield (np.abs(r - ra) < 0.8 * h) * np.maximum((X * R[0] + Y * R[1]) / (r * n), 0.0), R
    return _fem(hook_side().difference(circ(ra)), loads, slab(TF, HEEL, SKIN, WALL) * 6 / HEEL ** 2, pt, h)      # 속이 덜 찬 만큼 얇은 판으로


def _wmod(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return _wmod(2 * r, 2 * b)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


def slab(w, t, tw=WALL, ts=SKIN):
    wi, ti = max(w - 2 * tw, 0.0), max(t - 2 * ts, 0.0)
    return (w * t ** 3 - wi * ti ** 3) / (6 * t)


def zmod_axis(g, a):
    """윤곽 g 를 x 축 둘레로(a 도 돌린 뒤) 굽힐 때의 단면 계수"""
    g, iy, ar, sy = affinity.rotate(g, a, origin=(0, 0)), 0.0, 0.0, 0.0
    for p in getattr(g, "geoms", [g]):
        p = orient(p)
        for r in (p.exterior, *p.interiors):
            c = shapely.get_coordinates(r)
            x0, y0, x1, y1 = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
            k = x0 * y1 - x1 * y0
            ar, sy, iy = ar + k.sum() / 2, sy + ((y0 + y1) * k).sum() / 6, iy + ((y0 * y0 + y0 * y1 + y1 * y1) * k).sum() / 12
    cy = sy / ar
    return float((iy - ar * cy * cy) / max(g.bounds[3] - cy, cy - g.bounds[1]))


def drilled(r, b, w=0.0):
    """가로 꼬치 구멍(가운데 하나, w 가 있으면 옆으로 비켜난 둘)이 지나는 높이의 단면 계수(약한 쪽)"""
    q = circ(r).difference(circ(b)).difference(unary_union([box(-99, s - K.FIT_D / 2, 99, s + K.FIT_D / 2) for s in (-w, w)]))
    if r - b > 2 * WALL:
        q = q.difference(q.buffer(-WALL))
    c = [zmod_axis(q, a) for a in (0.0, 90.0)]
    return min(c), q.area


def arm_stress(F, th=TH_MAX):
    """걸린 자리를 도는 쪽으로 F 로 밀 때 드럼 팔의 가장 큰 응력(굽힘과 비틀림)과 그 자리. 가운데 통에 붙은 데는 1.3배"""
    rc, zc = contact(th)
    best = (0.0, 0.0)
    for r in np.arange(COL, RP + X_BACK - 0.3, 0.5):
        g = arm_cut(r)
        s, b = shell(g), g.bounds[2] - g.bounds[0]
        h = g.area / b
        tau = F * abs(g.centroid.y - zc) / (2 * (b - WALL) * (h - WALL) * WALL)
        v = F * (rc - r) / (_mom2(s) / (b / 2)) * (1.3 if r < COL + 2.0 else 1.0)
        best = max(best, (math.sqrt(v * v + 3 * tau * tau), float(r)))
    return best


def hook_stress(F, th=TH_MAX):
    """걸린 자리를 옆으로 F 로 밀 때 갈고리 판의 가장 큰 응력(굽힘과 비틀림)과 그 자리(꼬치에서 거리)"""
    rc, zc = contact(th)
    p = affinity.rotate(affinity.translate(Point(rc, zc), -RP, -ZP), -th, origin=(0, 0))
    best = (0.0, 0.0)
    for d in np.arange(HUB, -p.y, 0.5):
        g = hook_side().intersection(box(-30, -d - 0.05, 30, -d + 0.05)).bounds
        w = g[2] - g[0]
        s = F * (-p.y - d) / slab(w, TF)
        tau = F * abs(p.x - (g[0] + g[2]) / 2) / (2 * (w - WALL) * (TF - SKIN) * SKIN)
        best = max(best, (math.sqrt(s * s + 3 * tau * tau), float(d)))
    return best


def drum_arm_cut(z):
    """드럼 팔 하나를 높이 z 에서 가로로 자른 단면 가운데 가장 큰 덩이"""
    return big(K.D.man_slice(drum_arm(), float(z)).buffer(0).difference(circ(COL)))


def cheek_stress(F, th=TH_MAX):
    """드럼 볼 하나: 갈고리가 옆으로 미는 F 를 혼자 받고, 꼬치를 비트는 두 힘 가운데 하나를 위아래로 받을 때 홈 안쪽 끝의 응력"""
    rc, zc = contact(th)
    r = RP + X_BACK + 0.2
    c = arm_side().intersection(box(r - 0.05, 0.0, r + 0.05, 99.0))
    H = max(q.bounds[3] - q.bounds[1] for q in getattr(c, "geoms", [c]))
    R = F * math.hypot(rc - RP, zc - ZP) / (TH + 2 * GAP)
    return 1.2 * (F * -X_BACK / (H * CK ** 2 / 6) + R * -X_BACK / (CK * H ** 2 / 6))


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    F = max(impact()[2], HOLD)
    rc, zc = contact(TH_MAX)
    lev = math.hypot(rc - RP, zc - ZP)
    tip = math.hypot(XO, L)
    heel_at = Z_HEEL + 0.3                                                    # 뒤축이 드럼 팔에 닿기 시작하는 높이(꼬치에서)
    S = HOLD * tip / heel_at
    st, wall = stud_plan(), lambda q: q.difference(q.buffer(-WALL))           # noqa: E731
    wst, wsr = (zmod_axis(wall(affinity.translate(st, -st.centroid.x, -st.centroid.y)), t) for t in (0.0, 90.0))
    ss = HOLD * (1 + KN / (PS_N + CLR))                                       # 손잡이 테를 위로: 꼬치의 한쪽 끝에 몰리는 것으로
    up = HOLD * RSO / (BEAR - Z0)                                             # 갈고리 끝을 위아래로 당길 때 기둥이 위아래에서 받는 옆 힘
    dn = drilled(PS_N, BORE[1])
    bp = GAP + 0.3
    r0 = RP + X_BACK
    blk = 0.0
    for z in np.arange(TOP_IN + 1.0, ZP + Z_HEEL, 0.5):                       # 뒤축이 미는 데 아래의 드럼 팔을 가로로 자른 단면
        c = drum_arm_cut(z)
        blk = max(blk, S * (ZP + (heel_at + H_HEEL) / 2 - z) / zmod_axis(affinity.translate(shell(c), -c.centroid.x, 0.0), 90.0))
    return [
        ("드럼 팔(걸리는 순간)", arm_stress(F)[0], LIM_P),
        ("갈고리 판(걸리는 순간)", hook_stress(F)[0], LIM_P),
        ("갈고리 꼬치(걸리는 순간)", F * lev / TH * bp * 1.5 / skw, LIM_SK),
        ("드럼 볼(걸리는 순간)", cheek_stress(F), LIM_P),
        ("걸림턱 뿌리(걸리는 순간)", kt * F * (zc - Z_BASE) / wst, LIM_X),
        ("걸림턱 뿌리(위 끝을 바깥이나 안으로 밂)", kt * HOLD * (ST_Z - Z_BASE) / wsr, LIM_X),
        ("기둥 뿌리(걸리는 순간 손도 같은 쪽으로 손잡이를 옆으로)", kt * (HOLD * (Z_H - Z_BASE) + F * (zc - Z_BASE)) / tube(PS_R, BORE[0]), LIM_X),
        ("기둥 뿌리(갈고리 끝을 위아래로)", kt * up * (BEAR - Z_BASE) / tube(PS_R, BORE[0]), LIM_X),
        ("기둥의 가는 곳", kt * max(HOLD * (Z_H - Z_NAR), up * (BEAR - Z_NAR)) / tube(PS_N, BORE[1]), LIM_X),
        ("기둥 꼬치(손잡이 테를 위로)", ss * (CLR + 0.3) * 1.5 / skw, LIM_SK),
        ("기둥의 꼬치 구멍 자리", ss / dn[1] + ss * PS_N / 2 / dn[0], LIM_X),
        ("드럼 가운데 통(손잡이를 옆으로)", kt * HOLD * (Z_H - TOP_IN) / tube(COL, PS_R + CLR), LIM_X),
        ("갈고리 뒤축(다 벌어진 채 끝을 더 밂, 꼬치 구멍까지 넣은 유한 요소)", heel_stress(), LIM_P),
        ("드럼 팔에서 뒤축이 닿는 데", kt * blk, LIM_X),
        ("드럼 팔(갈고리 끝을 위아래로)", max(HOLD * (RSO - r) / zmod_axis(affinity.translate(shell(arm_cut(r)), 0.0, -arm_cut(r).centroid.y), 0.0) for r in np.arange(COL, r0, 2.0)), LIM_P),
    ]


# ═════════════════ 입체로 확인 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 120, 10) for m in movers((float(a), TH_MAX)).values()] + [m.bounding_box() for k, m in statics().items() if k != "뒤판"]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


@lru_cache(None)
def walls():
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


@lru_cache(None)
def over():
    """모든 부품·꼬치·뒤판 쌍의 겹침: (최대, 어디, 자세 수), 걸린 자리에서 겹치는 부피, 거기서 1도 더 돌렸을 때 막힌 부피, 접힌 채 온 바퀴를 돌 때 걸림턱과의 가장 가까운 거리"""
    st, worst, who, n = statics(), 0.0, "", 0
    for x, y in itertools.combinations(st, 2):
        v = hit(st[x], st[y])
        if v > worst:
            worst, who = v, f"{x}~{y}"
    fan = [(float(a), t) for a in np.arange(0.0, 120.0, 4.0) for t in (TH_IN, (TH_IN + free_angle()) / 2, free_angle() - 0.7)]      # 걸림턱 안쪽을 도는 자세
    fan += [(CATCH_AZ - d, t) for d in (0.0, 0.5, 2.0, 8.0, 20.0, 40.0) for t in np.linspace(free_angle() + 2.0, TH_MAX - 0.2, 4)]
    for s in fan:
        m = movers(s)
        n += 1
        for x, y in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            if x[-1] != y[-1] and "드럼" not in (x, y) and x in m and y in m:
                continue                                                      # 서로 다른 팔에 달린 것끼리는 60 mm 넘게 떨어짐(아래에서 거리로 봄)
            v = hit(m[x], st[y] if y in st else m[y])
            if v > worst:
                worst, who = v, f"{x}~{y}(드럼 {s[0]:.1f}도, 갈고리 {s[1]:.1f}도)"
    on = [hit(movers((CATCH_AZ + d, t))["갈고리 1"], st["받침판"]) for d in (0.0, 1.0) for t in np.linspace(free_angle() + 3.0, TH_MAX - 0.2, 3)]
    sep = float(movers((0.0, TH_MAX))["갈고리 1"].min_gap(movers((0.0, TH_MAX))["갈고리 2"], 90.0))
    gap = min(float(movers((float(a), TH_IN))["갈고리 1"].min_gap(st["받침판"].trim_by_plane((0.0, 0.0, 1.0), Z_BASE + 0.05), 20.0)) for a in range(-40, 41, 4))
    return worst, who, n, max(on[:3]), min(on[3:]), sep, gap


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


@lru_cache(None)
def keep_report():
    """부품을 여러 쪽으로 당길 때 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, m = statics(), movers((10.0, 30.0))
    out = {"드럼(위로)": _first(m["드럼"], [st["기둥 꼬치"]]), "기둥 꼬치(위로)": _first(st["기둥 꼬치"], [st["받침판"]])}
    c, s = (*pol(1.0, 10.0), 0.0), (*pol(1.0, 100.0), 0.0)
    for nm, d in (("위로", (0.0, 0.0, 1.0)), ("바깥으로", c), ("안으로", tuple(-x for x in c)), ("옆으로", s), ("반대쪽 옆으로", tuple(-x for x in s))):
        out[f"갈고리({nm})"] = _first(m["갈고리 1"], [m["갈고리 꼬치 1"], m["드럼"]], d)
    return out


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


TILT = min(2 * CLR / (BEAR - Z0), 2 * AX / (2 * PT_R)) / DEG


@lru_cache(None)
def tilt_gaps():
    """드럼이 틈만큼 여덟 방향으로 기울고 갈고리마다 제 꼬치에서 틈만큼 처졌을 때 받침판(늘 닿아 도는 기둥과 가운데 턱은 뺌)과의 가장 가까운 거리. 갈고리는 걸림턱 안쪽을 지나는 각까지"""
    best = (9e9, "")
    bare = statics()["받침판"] - _cyl(PT_R + 0.6, -1.0, 99.0, *O)
    for a in (0.0, 30.0, CATCH_AZ - 1.5, -CATCH_AZ + 1.5):
        for t in (TH_IN, (TH_IN + free_angle()) / 2, free_angle() - 1.7):
            m = movers((a, t))
            for az in range(0, 360, 45):
                for k in ("드럼", "갈고리 1", "갈고리 2", "갈고리 3"):
                    q = tilt_solid(m[k], TILT, az, (*O, (Z0 + BEAR) / 2)).translate((0.0, 0.0, 0.0 if k == "드럼" else -(K.TURN_D - K.SKEWER_D) / 2))
                    v = float(q.min_gap(bare, 6.0))
                    if v < best[0]:
                        best = (v, k)
    return best


def back_catch():
    """거꾸로(시계 방향) 돌 때: (갈고리 뒷면이 걸림턱에 막 닿은 자리의 겹침, 1도 더 돌렸을 때 막힌 부피의 최소)"""
    on = [hit(movers((STUD_B2 - d, t))["갈고리 1"], statics()["받침판"]) for d in (0.0, 1.0) for t in np.linspace(free_angle() + 3.0, TH_MAX - 0.2, 3)]
    return max(on[:3]), min(on[3:])


@lru_cache(None)
def seen():
    """위에서 곧게 볼 때 안 가린 몫의 최소: (걸리는 자리 둘레 5 mm 원, 갈고리 끝이 벌어지는 자리(걸림턱 안쪽 5 mm))"""
    d, a = top_view(drum_local()), 1.0
    for t in np.linspace(free_angle() + 2.0, TH_MAX, 4):
        z = Point(contact(t)[0], TH / 2).buffer(5.0)
        a = min(a, 1 - d.intersection(z).area / z.area)
    b = 1.0
    for t in np.arange(TH_IN, TH_MAX + 0.1, 5.0):
        r = tip_r(t)
        z = Point(r - 5.0, 0.0).buffer(5.0)
        b = min(b, 1 - d.intersection(z).area / z.area)
    return a, b


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리(손잡이 속에 든 꼬치와 기둥도 넣어서)"""
    best, who = 99.0, ""
    for t in np.arange(TH_IN, TH_MAX + 0.1, 5.3):
        d = {k: m for k, m in all_solids((0.0, float(t))).items() if k != "드럼"}
        for a in range(0, 360, 15):
            fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN + FING_D / 2, a, O), 32)
            for k, m in d.items():
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who


ASM = (25.0, 28.0, 32.0, 36.0, 38.5)                  # 갈고리를 홈에 넣을 때 들고 있는 각(어느 각으로 들어도 됨)
ASM_AZ = XS + 180.0 - HOLE_A                          # 조립할 때 드럼의 각: 손잡이의 옆 구멍이 기둥의 구멍과 나란해지는 자리


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, out = statics(), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    up, mv = (0.0, 0.0, 1.0), movers((ASM_AZ, 30.0))
    out.append(("받침판", slide(st["받침판"], [st["뒤판"]], up, 30.0, 1.0)))
    out += [(f"받침 꼬치 {h}", slide(st[f"받침 꼬치 {h}"], [st["받침판"], st["뒤판"]], up, 40.0, 1.0)) for h in H_B]
    cur = [st[k] for k in st if k != "기둥 꼬치"]
    out.append(("드럼", slide(mv["드럼"], cur, up, 60.0, 1.0)))
    cur.append(mv["드럼"])
    out.append(("기둥 꼬치", slide(st["기둥 꼬치"], cur, (*pol(1.0, XS + 180.0), 0.0), 60.0, 1.0)))      # 손잡이의 옆 구멍으로
    cur.append(st["기둥 꼬치"])
    for k in range(N3):                                                       # 갈고리를 바깥쪽 위에서 45도로 비스듬히 내려 홈에 넣고 꼬치를 옆에서 밀어 넣음
        a = ASM_AZ + 120.0 * k
        out += [(f"갈고리 {k + 1}({t:g}도로 듦)", slide(movers((ASM_AZ, t))[f"갈고리 {k + 1}"], cur, (*pol(1.0, a), 1.0), 30.0, 0.5)) for t in ASM]
        cur.append(mv[f"갈고리 {k + 1}"])
        out.append((f"갈고리 꼬치 {k + 1}", slide(mv[f"갈고리 꼬치 {k + 1}"], cur, (*pol(1.0, a + 90.0), 0.0), 40.0, 1.0)))
        cur.append(mv[f"갈고리 꼬치 {k + 1}"])
    return out


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 위로·옆으로·비스듬히(26 방향) 손잡이 끝, 다 벌어진 갈고리 끝, 드럼 팔 끝, 걸림턱에 걸릴 때 받침판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([_h(h) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    ring = lambda r, z: [(*pol(r, 15.0 * k), z) for k in range(24)]           # noqa: E731
    pts = {"손잡이 끝": ring(KN, HTOP), "갈고리 끝": ring(RSO, contact(TH_MAX)[1]), "드럼 팔 끝": ring(RP + ARM_H, ZP + 10.0), "걸림턱": [(*pol((RSI + RSO) / 2, 120.0 * k), ST_Z) for k in range(3)]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


base_make = lru_cache(None)(lambda: _flat(base_local()))
drum_make = lru_cache(None)(lambda: _flat(drum_local()))
hook_make = lru_cache(None)(lambda: _flat(hook_print()))

PARTS = [
    dict(file="253-base.stl", label="받침판(기둥과 걸림턱 셋이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="253-drum.stl", label="드럼(팔 셋과 손잡이가 한 몸)", count=1, make=drum_make, pose="넓은 밑면을 바닥에 놓고 손잡이가 위로 가게 뽑아요(서포트 없이)"),
    dict(file="253-hook.stl", label="갈고리", count=N3, make=hook_make, pose="납작한 옆면을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_P, count=N3, use="갈고리 꼬치(갈고리가 이 꼬치에 매달려 흔들려요)", at=[f"드럼 팔 {k + 1}" for k in range(N3)]),
    dict(len=SK_S, count=1, use="기둥 꼬치(기둥 끝을 가로질러 드럼이 못 빠지게 막아요)", at=["기둥"]),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()

GUIDE = dict(
    principle="드럼은 줄을 감는 둥근 통이에요. 광산에서는 드럼에 감긴 줄로 사람과 돌을 오르내렸어요. 기계가 부서져서 드럼이 너무 빨리 돌면 위험해요. 이 장치는 그때 드럼을 멈춰요. "
              "드럼 팔 끝에 갈고리 세 개가 매달려 있어요. 도는 물건은 바깥으로 밀려나려고 해요. 이렇게 밀려나게 하는 힘을 원심력이라고 해요. 원심력은 빨리 돌수록 훨씬 커져요. "
              "천천히 돌 때는 갈고리의 무게가 이겨요. 갈고리는 안쪽으로 드리운 채 걸림턱 앞을 그냥 지나가요. 빨리 돌면 원심력이 이겨요. 갈고리 끝이 바깥으로 벌어져서 걸림턱에 걸리고, 드럼이 멈춰요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "뒤판을 바닥판에서 위로 빼요. 구멍판 앞면이 위를 보게 평평한 책상에 눕혀요. 이번에는 바닥판을 쓰지 않아요. 갈고리가 제 무게로 똑같이 드리워야 하기 때문이에요. 단계 그림은 눕힌 뒤판을 위에서 내려다본 모습이에요.",
        f"받침판을 뒤판 위에 놓아요. {SK_AN} mm 꼬치 {len(H_B)}개를 받침판 구멍을 지나 {', '.join(H_B)} 구멍에 꽂아요. 꼬치 끝이 책상에 닿을 때까지 밀어요.",
        f"드럼을 가운데 기둥에 끼워요. 손잡이 옆에 구멍이 하나 있어요. 이 구멍이 내 쪽을 보게 돌려서 기둥 속 구멍과 맞춰요. {SK_S} mm 꼬치 1개를 넣고 다른 꼬치로 끝까지 밀어요. 꼬치가 손잡이 속으로 다 들어가야 해요. 드럼이 잘 도는지 돌려 봐요.",
        f"갈고리의 두꺼운 끝이 아래로 가고 짧은 뿔이 위로 가게 들어요. 두꺼운 끝이 바깥 아래를 보게 비스듬히 기울여요. 그대로 바깥쪽 위에서 드럼 팔의 홈으로 비스듬히 내려 넣고 구멍을 맞춰요. {SK_P} mm 꼬치 {N3}개를 팔마다 하나씩 옆에서 밀어 넣어요. 양쪽으로 똑같이 나오게 해요. 갈고리를 손끝으로 벌렸다 놓아요. 저절로 돌아오면 잘된 거예요.",
        "손잡이를 두 손가락으로 쥐고 시계 반대 방향으로 천천히 돌려요. 1초에 한 바퀴보다 느리게 돌려요. 갈고리가 안쪽에 드리운 채 걸림턱 앞을 지나가요.",
        "갈고리 세 개를 걸림턱 세 개와 마주 보게 놓아요. 이번에는 시계 반대 방향으로 손목을 휙 돌려요. 1초에 두 바퀴를 도는 빠르기예요. 3분의 1바퀴쯤 돌면 갈고리가 걸림턱에 탁 걸려요. 걸린 뒤에도 손잡이를 같은 쪽으로 계속 밀고 있어요. 바로 놓으면 갈고리가 튕겨 빠질 수 있어요. 안 걸리면 처음 자리로 돌려 놓고 다시 해요. 손잡이를 조금 되돌리면 갈고리가 제 무게로 다시 접혀요. 이보다 더 빠르게는 돌리지 않아요. 도는 동안에는 손잡이만 잡아요. 갈고리와 걸림턱 가까이에 손과 얼굴을 대지 않아요.",
    ],
    ask=["점점 빠르게 돌려 보세요. 1초에 몇 바퀴쯤 돌 때 갈고리가 걸리기 시작하나요?",
         "갈고리를 더 무겁게 만들면 더 느리게 돌 때 걸릴까요? 갈고리를 접는 것도 무게라는 점을 생각해 보세요."],
    simplify=[
        "책의 그림은 벽에 선 모습이에요. 여기서는 뒤판을 눕혀서 써요. 세우면 갈고리가 위에 있을 때와 아래에 있을 때 무게가 다르게 당겨요.",
        "모델(책의 기계를 본뜬 3D 설계)에서는 스프링이 갈고리를 접어요. 여기서는 갈고리의 무게가 접어요. 그래서 갈고리가 옆으로 눕지 않고 아래로 드리워요. 벌어질 때는 끝이 바깥 위로 올라와요.",
        "갈고리 셋과 걸림턱 셋을 똑같은 사이로 놓은 것은 모델과 같아요. 갈고리가 달린 자리는 축에서 더 멀게 했어요. 손으로 돌리는 빠르기에서도 갈고리가 벌어져야 하기 때문이에요.",
        "모델의 갈고리 끝에는 굽은 미늘(되돌아 빠지지 않게 하는 갈고리 끝)이 있어요. 여기서는 끝이 두꺼운 추로 바꿨어요. 걸림턱은 둥근 못 대신 납작한 블록이에요. 갈고리의 옆면과 넓게 닿아서 잘 안 부러져요. 안쪽 위 모서리는 손가락이 덜 끼이게 비스듬히 깎았어요.",
        "모델의 미늘은 드럼이 시계 반대 방향으로 돌 때 걸리게 굽어 있어요. 이 모형은 걸림턱의 두 옆면이 갈고리와 나란해서 거꾸로 돌려도 걸려요.",
        "밧줄과 짐은 뺐어요. 손잡이를 손으로 돌려요.",
        "드럼 팔은 가운데가 얇아요. 탁 걸릴 때 팔이 조금 휘어서 충격을 줄여 줘요.",
        "갈고리의 추에는 가는 구멍이 여러 개 있어요. 구멍 둘레에 플라스틱이 더 찍혀서 추가 무거워져요.",
    ],
    note="세 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "드럼 팔과 갈고리에는 걸릴 때 힘이 세게 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. 채움을 바꾸면 갈고리의 무게가 달라져요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 나눠 맡기는 셈 ═════════════════
PLAY_D, PLAY_Z, PLAY_P = 0.35, 0.5, (K.TURN_D - K.SKEWER_D) / 2      # 드럼이 기둥 틈만큼 옆으로 밀린 양, 기울거나 떠서 갈고리 자리가 오르내린 양, 갈고리가 꼬치에서 밀린 양
E3 = (0.0, 0.3, -0.3)


def _top(rows):
    return max(rows, key=lambda q: q[0], default=(0.0, 0.0, "", ""))


def nip_swing(e, thin):
    """갈고리를 벌리고 접는 길: 드럼이 놀음의 양 끝과 가운데 아홉 자리, 갈고리가 꼬치에서 밀린 다섯 자리. 가는 손가락은 드럼 팔의 홈 속까지. 봉우리에서 손가락 자리의 칸을 반으로 줄여 다시. (힘, 벌어진 각, 짝, 자리), 가지 수"""
    rows, p = [], PLAY_P / math.sqrt(2)
    ways = [((x * PLAY_D, z * PLAY_Z), q) for x in (0, -1, 1) for z in (0, -1, 1) for q in ((0.0, 0.0), (p, p), (p, -p), (-p, p), (-p, -p))]
    ways = [(d, q, m) for d, q in ways for m in ((False, True) if thin and d[0] * d[1] >= 0 else (False,))]
    for d, q, m in ways:
        rows += [(v[0], v[1], "~".join(k), (d, q, m)) for k, v in pinch_swing(e, thin, drum=d, pin=q, mid=m).items()]
    if rows:
        d, q, m = _top(rows)[3]
        rows += [(v[0], v[1], "~".join(k), (d, q, m)) for k, v in pinch_swing(e, thin, 0.25, d, q, m).items()]
    return _top(rows), len(ways)


def nip_spin(e, thin, part, of=2):
    """드럼을 돌리는 길: 갈고리가 벌어진 각 0.5도마다, 네 쪽으로 밀린 드럼은 4도마다, 온 바퀴는 세 각"""
    lo, hi = swing_ends(e)
    ways = [(float(t), (0.0, 0.0), True) for t in (*np.arange(lo, hi, 0.5), hi)] + [(float(t), o, True) for t in (*np.arange(lo, hi, 4.0), hi) for o in ((PLAY_D, 0.0), (-PLAY_D, 0.0), (0.0, PLAY_D), (0.0, -PLAY_D))]
    ways += [(t, (0.0, 0.0), False) for t in (lo, (lo + hi) / 2, hi)]
    rows = [(v[0], v[1], "~".join(k), (t, o)) for t, o, f in ways[part::of] for k, v in pinch_spin(t, e, thin, f, off=o).items()]
    if rows:
        t, o = _top(rows)[3]
        rows += [(v[0], v[1], "~".join(k), (t, o)) for k, v in pinch_spin(t, e, thin, True, 0.25, o).items()]
    return _top(rows), len(ways[part::of])


def rob(e):
    """모든 윤곽이 e 만큼 크거나 작을 때 (접힌 갈고리 끝과 걸림턱 사이의 틈, 1초 두 바퀴에서 걸림턱에 겹치는 양). 드럼이 놀음만큼 밀린 것까지. 빠르기의 셈은 open_rows 의 가장 나쁜 값"""
    o, (lo, hi) = open_rows(), swing_ends(e)
    slow = max(max(v) for (n, _), v in o.items() if n <= SLOW)
    fast = min(v[0] for (n, _), v in o.items() if n == FAST)
    return RSI - e - math.hypot(max(slow, tip_r(lo)) + e, Y_TIP + e) - PLAY_D, min(fast, tip_r(hi)) + e - (RSI - e) - PLAY_D


def solo():
    """걸린 뒤 손이 1 뉴턴(손잡이에서)으로만 밀어도 갈고리가 안 미끄러져 내려오는 데 드는 마찰 계수: 걸림턱에서 벗어나는 각부터 다 벌어진 각까지의 최댓값"""
    f, best = KN / contact(TH_MAX)[0], 0.0
    for t in np.arange(free_angle(), TH_MAX, 0.5):
        rc, zc = contact(t)
        best = max(best, forces(t, 0.0, True)[1] / 1000.0 / (f * math.hypot(rc - RP, zc - ZP)))
    return best


JOBS = (*(f"nip_spin({e}, {t}, {p})" for e in E3 for t in (False, True) for p in (0, 1)), *(f"nip_swing({e}, {t})" for e in E3 for t in (False, True)), "swing_rows(0)", "swing_rows(1)", "over()", "finger_gap()", "tilt_gaps()", "stress_rows()", "assembly_path()", "keep_report()", "walls()")      # 오래 걸리는 것부터


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n206 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:      # 한 번에 둘씩(컴퓨터를 다른 일에도 쓸 수 있게. 환경 변수로만 늘림)
        procs = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env), JOBS))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: pickle.loads(q.stdout) for j, q in zip(JOBS, procs)}


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t.replace("-", "빼기 ")))      # noqa: E731
    T = GUIDE["steps"]
    x0, x1, y0, y1 = extent()
    add("자리: 꼬치가 뒤판 구멍에, 받침판과 도는 부품이 모두 눕힌 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BOARD_Y[0],
        f"받침 꼬치 {'·'.join(H_B)}. 드럼의 축은 받침판의 기둥(가로 {O[0]:g}, 세로 {O[1]:g} mm). 온 바퀴에서 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BOARD_Y[0]:g}~{K.BOARD_Y[1]:g}). 뒤판만 눕혀 쓰고 바닥판은 안 씀")
    op = open_rows()
    slow = max(max(v) for (n, _), v in op.items() if n <= SLOW)
    fast = min(v[0] for (n, _), v in op.items() if n == FAST)
    corner = math.hypot(slow, Y_TIP)
    at = lambda n, i: ", ".join(f"마찰 {m:g} 에서 {op[n, m][i]:.1f}" for m in MUS)      # noqa: E731
    add(f"요점: 1초 {SLOW:g}바퀴까지는 갈고리가 걸림턱에 안 닿고, {FAST:g}바퀴면 벌어져서 2 mm 넘게 걸림(마찰 0~0.77, 속 15퍼센트와 꽉 찬 것, 책상이 3도 기운 것까지)", corner < RSI - 0.6 and fast >= RSI + 2.0,
        f"원심력·갈고리의 무게(자세마다)·꼬치 마찰을 풀어 갈고리 끝이 도는 반지름: 1초 {SLOW:g}바퀴에서 많아야 {slow:.1f}(옆 모서리까지 {corner:.1f}, 벌어졌다 접히는 때도), 걸림턱 안쪽 {RSI:g}. {FAST:g}바퀴에서 적어도 {at(FAST, 0)} mm. 걸리기 시작하는 빠르기는 속 15퍼센트일 때 1초에 " + ", ".join(f"마찰 {m:g} 에서 {first_turn(m):.2f}" for m in MUS) + "바퀴")
    sw = {**J["swing_rows(0)"], **J["swing_rows(1)"]}
    sl, fa = [v for k, v in sw.items() if k[0] == SLOW], [v for k, v in sw.items() if k[0] == FAST]
    add("움직임을 시간으로 흉내 내도 같음: 천천히 돌리기 시작해 갑자기 멈춰도 안 걸리고, 빨라지면 한 바퀴 안에 걸리고, 멈추면 1초 안에 다시 접힘", all(math.hypot(v[0], Y_TIP) < RSI - 0.6 and v[1] is None for v in sl) and all(v[1] is not None and v[1] <= 360.0 and v[2] <= 1.0 for v in fa),
        f"{len(sw)}가지(마찰 0·0.2·0.5·0.77, 속 15퍼센트와 꽉 찬 것, 책상 0도·3도), 0.0002초마다. 천천히: 끝의 반지름 많아야 {max(v[0] for v in sl):.1f}. 빠르게: 0.5초 동안 빨라진 뒤 늦어도 {max(v[1] or 999 for v in fa):.0f}도 더 돌아 첫 갈고리가 걸림턱 옆면에 닿음, 멈춘 뒤 {max(v[2] for v in fa):.2f}초 안에 접힘(그대로 걸려 있지 않게 되돌렸을 때)")
    rb = {e: rob(e) for e in E3}
    add("뽑기 오차: 모든 윤곽이 0.3 크거나 작고 드럼이 틈만큼 밀려도 천천히는 지나가고 빠르면 걸림", all(a > 0.6 and b >= 0.6 for a, b in rb.values()), "; ".join(f"윤곽 {e:+.1f}: 접힌 끝과 걸림턱 사이 {a:.2f}, 1초 두 바퀴에서 겹치는 양 {b:.2f} mm" for e, (a, b) in rb.items()).replace("+", "더하기 "))
    br = back_ratio()
    add("제 무게로 접힘: 접는 힘이 꼬치 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상, 다 벌어진 데서 턱에 기대어 다 접힌 데까지 온 길에서(속 15퍼센트와 꽉 찬 것)", br[0.5][0] >= 5.0 and br[0.77][0] >= 1.1,
        f"벌어진 각 {TH_MAX:g}도에서 {TH_IN:g}도까지 0.25도마다 가장 작은 값: 마찰 0.5 에서 {br[0.5][0]:.2f}배({br[0.5][1]:.1f}도에서), 0.77 에서 {br[0.77][0]:.2f}배. 갈고리 끝은 {free_angle():.1f}도에서 걸림턱을 벗어남")
    vo, wo, no, touch, bite, sep, gap = J["over()"]
    so = solo()
    add("실제 입체끼리 겹침 0, 걸린 자리에서는 막힘", vo <= TOL_V and touch <= TOL_V and bite > 0.3 and gap > 0.6 and sep > 20.0, f"{no}자세 모든 부품·꼬치·뒤판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 갈고리가 걸림턱에 막 닿은 자리의 겹침 {touch:.4f}, 거기서 드럼만 1도 더 돌리면 적어도 {bite:.1f} 세제곱 mm 막힘. 접힌 갈고리는 걸림턱과 {gap:.1f} mm 떨어져 지나감. 이웃 갈고리 사이 {sep:.0f} mm")
    add("걸린 뒤 손잡이를 1 뉴턴으로만 밀고 있어도 갈고리가 안 미끄러져 내려옴(마찰 0.2 이상)", so <= 0.2, f"필요한 마찰 계수 {so:.3f}")
    bk = back_catch()
    add("거꾸로 돌려도 걸리는 모양(원심력은 도는 쪽과 상관없음)", bk[0] <= TOL_V and bk[1] > 0.3, f"갈고리 뒷면이 걸림턱의 다른 옆면에 막 닿은 자리의 겹침 {bk[0]:.4f}, 거기서 1도 더 돌리면 적어도 {bk[1]:.1f} 세제곱 mm 막힘")
    tg, who = J["tilt_gaps()"]
    add("드럼이 틈만큼 기울고 갈고리가 처져도 받침판에 안 닿음", tg > 0.2, f"여덟 방향으로 {TILT:.2f}도 기울였을 때 가장 가까운 것 {who} {tg:.2f} mm(기둥과 기둥 둘레의 턱은 늘 닿아 도는 데라 뺌)")
    kp = J["keep_report()"]
    add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{q:.1f} 세제곱 mm" for k, (p, q) in kp.items()))
    lk = locks()
    add(f"손잡이가 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝을 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()))
    hn = {m: (hand_need(m, Z_H), max(hand_need(m, z, *v) for z in (Z_H, HTOP) for v in SLANT.values())) for m in (0.0, 0.2, 0.3, 0.5)}
    add("손 힘: 갈고리 꼬치 자리에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(v) for v in hn.values()) <= 6.67, "손잡이 가운데를 곧게, 가장 나쁘게 밀 때: " + ", ".join(f"마찰 {m:g} 에서 {p:.1f}·{q:.1f} 뉴턴" for m, (p, q) in hn.items()))
    (e2, f2), (e5, f5) = finger_hit(2.0), finger_hit(RPS_HIT)
    add(f"도는 갈고리가 손가락에 부딪히는 힘(161 번의 기준): 1초 2바퀴에서 {PINCH_LIM:.1f} 뉴턴 아래, {RPS_HIT:g}바퀴에서 {2 * PINCH_LIM:.1f} 뉴턴 아래", f2 < PINCH_LIM and f5 < 2 * PINCH_LIM, f"도는 묶음 전체(속을 꽉 채운 것으로)의 움직임 에너지 {e2:.1f}·{e5:.1f} 밀리줄, 힘 {f2:.1f}·{f5:.1f} 뉴턴. 손가락 살(1 mm 에 {K_SKIN:g} 뉴턴)이 눌리고 드럼 팔·갈고리가 휘는 것을 시간으로 풂")
    sr, (ei, ki, fi) = J["stress_rows()"], impact()
    add(f"부러지지 않음(걸리는 순간의 충격, 한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        f"충격: 글에 적은 1초 2바퀴보다 빠른 {RPS_HIT:g}바퀴로 돌던 드럼과 갈고리 셋(속을 꽉 채운 것으로, {ei:.1f} 밀리줄)을 갈고리 하나가 멈추고 손도 50 뉴턴으로 계속 밀 때 {fi:.1f} 뉴턴(팔과 갈고리의 굳기 1 mm 에 {ki:.0f} 뉴턴). 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fd, fw = J["finger_gap()"]
    add(f"손잡이: 반지름 18 mm 이상, 위 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", KN >= 18 and HTOP <= 60.0 and fd >= FING_NEED, f"반지름 {KN:g}, 위 끝 {HTOP:g}. 갈고리가 접힌 데서 다 벌어진 데까지 가장 가까운 것 {fw} {fd:.1f} mm(손잡이 속에 든 꼬치와 기둥까지 넣어서)")
    top, cnt = {}, 0
    for e, t in itertools.product(E3, (False, True)):
        q = [J[f"nip_swing({e}, {t})"], *(J[f"nip_spin({e}, {t}, {p})"] for p in (0, 1))]
        cnt += sum(n for _, n in q)
        top[e, t] = (q[0][0], _top([r for r, _ in q[1:]]))
    nms = {0.0: "그대로", 0.3: "0.3 mm 클 때", -0.3: "0.3 mm 작을 때"}
    say = lambda t: "; ".join(f"{nms[e]} 갈고리를 벌리고 접을 때 {top[e, t][0][0]:.1f}({top[e, t][0][2]}, 벌어진 각 {top[e, t][0][1]:.0f}도), 드럼을 돌릴 때 {top[e, t][1][0]:.1f}({top[e, t][1][2]}, 벌어진 각 {top[e, t][1][1]:.0f}도)" for e in E3)      # noqa: E731
    add(f"손가락 끼임(공통 셈, 점마다): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(q[0] < PINCH_LIM for v in top.values() for q in v),
        f"지름 16: {say(False)}. 가는 손가락: {say(True)} 뉴턴. 모두 {cnt}가지 길: 갈고리의 길은 0.05도(끝에서 0.03 mm)마다, 드럼의 길은 0.05도마다. 드럼과 갈고리가 틈만큼 밀린 양 끝과 사이, 그 치수에서 실제로 움직이는 두 끝까지. 다른 몸에 덮였다고도, 벌어진 각이 크다고도, 입체를 보고도 뺀 자리 없음")
    sa, sb = seen()
    add("요점이 위에서 보임: 갈고리가 걸림턱에 걸리는 자리, 갈고리 끝이 벌어지는 자리가 저마다 50퍼센트 이상", min(sa, sb) >= 0.5, f"가장 가려질 때 걸리는 자리 둘레 5 mm 원의 {100 * sa:.0f}퍼센트, 갈고리 끝 둘레의 {100 * sb:.0f}퍼센트")
    pt = J["assembly_path()"]
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", GAP > 0.6 and WI - TH / 2 > 0.6, f"갈고리와 드럼 볼 사이 한쪽 {WI - TH / 2:.2f} mm")
    wl = J["walls()"]
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" if wl[p["file"]] < 90 else f"{p['label'].split('(')[0]} 얇은 데 없음" for p in PARTS))
    ends = SK_P / 2 - WO
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒷면과 나란히(눕혀 놓게), 갈고리 꼬치는 양쪽으로 2 mm 넘게 나옴, 기둥 꼬치는 손잡이 속에", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T and SK_BACK + SK_AN >= Z_BASE + 2.0 and ends >= 2.0 and SK_S / 2 + 2.0 <= CUP and SK_S / 2 - PS_N >= 2.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. 갈고리 꼬치 양쪽으로 {ends:.1f} mm, 기둥 꼬치는 기둥에서 양쪽으로 {SK_S / 2 - PS_N:.1f} mm 나와 드럼을 막음. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt_ = _watertight(m)
        ok = ok and wt_ and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt_ else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    cut = sorted((int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(q)) for t_ in T[1:] for p, q in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((L_, sum(q for p, q in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == tally == sorted((q["len"], q["count"]) for q in SKEWERS) and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[2]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침판": ("#fde3c4", "#b45309"), "걸림턱": ("#fdba74", "#b45309"), "드럼": ("#93c5fd", "#1e40af"), "갈고리": ("#86efac", "#15803d")}


def on_o(g):
    return affinity.translate(g, *O)


def plan_items(s):
    """위에서 본 윤곽들: 이름 → [(윤곽, 색)]. 아래에 있는 것부터"""
    d = all_solids(s)
    flat = lambda m: K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.02)               # noqa: E731
    out = {"받침판": [(flat(d["받침판"]), PAL["받침판"])] + [(on_o(rot(stud_plan(), 120.0 * k)), PAL["걸림턱"]) for k in range(N3)] + [(flat(d[f"받침 꼬치 {h}"]), SKC) for h in H_B]}
    out["드럼"] = [(flat(d["드럼"]), PAL["드럼"]), (on_o(circ(KN)), PAL["드럼"]), (on_o(circ(CUP)), ("#dbeafe", "#1e40af")), (on_o(circ(PS_N)), PAL["받침판"])]
    out["기둥 꼬치"] = [(flat(d["기둥 꼬치"]), SKC)]
    for k in range(N3):
        out[f"갈고리 {k + 1}"] = [(flat(d[f"갈고리 {k + 1}"]), PAL["갈고리"])]
        out[f"갈고리 꼬치 {k + 1}"] = [(flat(d[f"갈고리 꼬치 {k + 1}"]), SKC)]
    return out


def speed_graph(f, x0, y0, w, h, rows, rmax, r_line, r_top):
    """빠르기마다 갈고리 끝이 도는 반지름"""
    X = lambda rps: x0 + w * rps / rmax
    Y = lambda r: y0 + h * (r_top - r) / (r_top - 65)
    grid = ''
    for t in (0, 0.5, 1, 1.5, 2, 2.5):
        grid += f'<line x1="{X(t)}" y1="{y0}" x2="{X(t)}" y2="{y0 + h}" stroke="#cbd5e1"/>'
        f.text(X(t), y0 + h + 12, f'{t:g}', 's', 'middle', px=True)
    for r in (65, 70, 75, 80, 85):
        grid += f'<line x1="{x0}" y1="{Y(r)}" x2="{x0 + w}" y2="{Y(r)}" stroke="#cbd5e1"/>'
        f.text(x0 - 6, Y(r) + 4, f'{r}', 's', 'end', px=True)
    lo = ' '.join(f'{X(t)},{Y(a)}' for t, a, b in rows)
    hi = ' '.join(f'{X(t)},{Y(b)}' for t, a, b in rows)
    band = lo + ' ' + ' '.join(f'{X(t)},{Y(b)}' for t, a, b in reversed(rows))
    f.raw(grid)
    f.raw(f'<polygon points="{band}" fill="#bbf7d0"/>')
    f.raw(f'<polyline points="{lo}" fill="none" stroke="#15803d"/>')
    f.raw(f'<polyline points="{hi}" fill="none" stroke="#15803d"/>')
    f.raw(f'<line x1="{x0}" y1="{Y(r_line)}" x2="{x0 + w}" y2="{Y(r_line)}" stroke="#b45309" stroke-dasharray="6,4"/>')
    return None


def side_panel(f, x0, y0, w, h, s, items, caps):
    """SVG 도면에 둥근 패널을 그려 내부 지오메트리를 클리핑하고 하단에 캡션을 배치한다."""
    cid = f"panel_clip_{int(x0)}_{int(y0)}"
    rect = f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="14"/>'
    f.raw(f'<defs><clipPath id="{cid}">{rect}</clipPath></defs>'
          f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="14"'
          f' fill="#f8fafc" stroke="#cbd5e1"/>')
    f.raw(f'<g clip-path="url(#{cid})">')
    f.at(x0 + 30, y0 + h - 40, s)
    for geom, fill, stroke, opacity in items:
        f.path(geom, fill, stroke, 0.9, opacity)
    f.raw('</g>')
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="14"'
          f' fill="none" stroke="#cbd5e1"/>')
    cx = x0 + w / 2
    for i, cap in enumerate(caps):
        f.text(cx, y0 + h + 20 + 17 * i, cap, 's', 'middle', px=True)


def side_items(th):
    """갈고리가 흔들리는 면으로 자른 옆모습(축에서 25 mm 바깥부터)"""
    at = lambda g: affinity.translate(g, -25.0, 0.0)                          # noqa: E731
    ribs = drum_side().difference(slot_side())
    return [(at(box(25.0, 0.0, RFR, Z_BASE)), *PAL["받침판"], 1.0), (at(stud_side()), *PAL["걸림턱"], 1.0), (at(drum_side().intersection(box(25.0, 0.0, 99.0, 99.0))), "#dbeafe", "#93c5fd", 0.7), (at(ribs.intersection(box(25.0, 0.0, 99.0, 99.0))), *PAL["드럼"], 1.0),
            (at(affinity.translate(affinity.rotate(hook_side(), th, origin=(0, 0)), RP, ZP)), *PAL["갈고리"], 0.9), (at(circ(K.SKEWER_D / 2, (RP, ZP))), *SKC, 1.0)]


def draw_assembly():
    f = K.Fig(1400, 860)
    f.text(20, 28, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 내려다본 모습", "h", "start", px=True)
    f.text(20, 48, "빨리 돌던 드럼이 멈춘 순간이에요. 갈고리(초록)가 벌어져서 걸림턱(주황)에 걸렸어요", "s", "start", px=True)
    f.at(440, 620, 3.0)
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for i, c in enumerate(K.COLS):
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 16), "#fff8ec", "#b08d5c", 0.7)
        f.text(K.hole(f"{c}1")[0], K.BOARD_Y[1] + 2.2, c, "n")
    for j in range(1, K.ROWS + 1):
        f.text(K.BOARD_X[0] - 3.0, K.hole(f"A{j}")[1] - 1.2, str(j), "n", anchor="end")
    for gs in plan_items((CATCH_AZ, TH_MAX)).values():
        for g, c in gs:
            f.path(g, *c, 0.9, 0.95)
    q = lambda r, a: pol(r, a, O)                                             # noqa: E731
    f.arc_arrow(*O, 32, 20, 80)
    f.label(*q(RSO - 3.0, 3.0), 119, 110, "걸림턱", "start")
    f.label(*q(RP + 18.0, CATCH_AZ), 119, 52, "갈고리", "start")
    f.label(*q(38.0, CATCH_AZ + 240.0), -122, 36, "드럼 팔", "end")
    f.label(*q(KN - 3.0, 180.0), -122, 84, "손잡이", "end")
    f.label(*q(70.0, 170.0), -122, 118, "받침판", "end")
    f.text(880, 80, "옆에서 자른 모습(왼쪽이 드럼의 축 쪽)", "t", "start", px=True)
    n1, n2 = TH_IN, TH_MAX
    side_panel(f, 880, 100, 240, 230, 3.0, side_items(n1), ["천천히 돌 때: 드리운 채 지나가요"])
    side_panel(f, 1140, 100, 240, 230, 3.0, side_items(n2), ["빨리 돌 때: 벌어져서 걸려요"])
    f.text(880, 420, "빠르기에 따라 갈고리 끝이 도는 반지름(mm)", "t", "start", px=True)
    op, ns = open_rows(), (0.5, SLOW, 1.25, 1.5, 1.75, FAST, RPS_HIT)
    mus = (0.2, 0.3, 0.5)
    speed_graph(f, 920, 450, 440, 250, [(n, min(op[n, m][0] for m in mus), max(op[n, m][1] for m in mus)) for n in ns], RPS_HIT, RSI, 86)
    f.text(1140, 738, "1초에 도는 바퀴 수", "s", "middle", px=True)
    K.notes(f, 765, ["● 초록 띠: 갈고리 끝의 자리. 꼬치가 미끄러운 정도에", "   따라 띠 안에서 조금씩 달라져요.",
                     f"● 주황 점선: 걸림턱의 안쪽(축에서 {RSI:g} mm).", "   갈고리 끝이 이 줄을 넘으면 걸려요.",
                     "● 1초에 한 바퀴까지는 줄 아래, 두 바퀴면 줄 위예요."], x=880)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 800)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0.0))
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 300, 340, 2.6, "받침판", [f"기둥 지름 {2 * PS_R:g}(위쪽 {2 * PS_N:g}), 높이 {ZXS + SKN + UP:.0f}", f"걸림턱 안쪽 반지름 {RSI:g}, 높이 {ST_Z:g}"])
    show(drum_make(), 800, 340, 2.9, "드럼", [f"손잡이 지름 {2 * KN:g}, 높이 {HTOP - Z0:.0f}", f"갈고리 꼬치가 도는 반지름 {RP:g}"])
    show(hook_make(), 1150, 330, 5.0, f"갈고리({N3}개 뽑아요)", [f"두께 {TF:g}, 꼬치에서 끝까지 {L:g}", "납작한 옆면이 바닥에 가게 뽑아요"])
    K.notes(g, 740, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T, hs = plan_items((ASM_AZ, TH_IN)), GUIDE["steps"], list(H_B)
    only = lambda *ks: [g for k in ks for g, c in q[k]]                       # noqa: E731
    base, drum = only("받침판"), only("드럼", "기둥 꼬치")
    hk = only(*(f"{n} {k + 1}" for k in range(N3) for n in ("갈고리", "갈고리 꼬치")))
    ax = lambda a, r0, r1, side=0.0: (*pol(r0, a, (O[0] + pol(side, a + 90.0)[0], O[1] + pol(side, a + 90.0)[1])), *pol(r1, a, (O[0] + pol(side, a + 90.0)[0], O[1] + pol(side, a + 90.0)[1])))      # noqa: E731
    fast = plan_items((CATCH_AZ, TH_MAX))
    f_all = [g for k, v in fast.items() for g, c in v]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], text=[(0, 92, "뒤판을 책상에 눕혀요"), (0, 80, "(위에서 내려다본 모습)")]),
        dict(cap=T[2], new=base, sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", SK_BACK + SK_AN, "new")], stack_title="받침 꼬치 옆모습(왼쪽 아래, 오른쪽 위)"),
        dict(cap=T[3], new=drum, old=base, sk_old=hs, arrows=[ax(XS + 180.0, 52, 27)]),
        dict(cap=T[4], new=hk, old=base + drum, sk_old=hs, arrows=[ax(ASM_AZ + 120.0 * k, 91, 74) for k in range(N3)]),
        dict(cap=T[5], old=base + drum + hk, sk_old=hs, spin=[(*O, 32, 20, 80)]),
        dict(cap=T[6], old=f_all, sk_old=hs, spin=[(*O, 32, 20, 160)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    # 눕힌 뒤판을 위에서 내려다본 꼴로 봄. 안 쓰는 바닥판은 틀 아래로 거의 잘려 나감
    T, mv, st = GUIDE["steps"], movers((ASM_AZ, TH_IN)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=0, el=12, zoom=1.4, dy=0.105), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[]),
        dict(text=T[2], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[3], add=[pr("drum", mv["드럼"]), sk(SK_S, "기둥", st["기둥 꼬치"])]),
        dict(text=T[4], add=[*(pr("hook", mv[f"갈고리 {k + 1}"]) for k in range(N3)), *(sk(SK_P, f"드럼 팔 {k + 1}", mv[f"갈고리 꼬치 {k + 1}"]) for k in range(N3))]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
