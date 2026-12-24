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

NO = 244
NAME = "마찰식 동력계"
MODEL = "m244"
DEG = math.pi / 180

# ═════════════════ 원본 값(src/mm507/models/m244.ts, 1 단위 = 50 mm. 풀리 축이 원점) ═════════════════
SC = K.UNIT
R0, HX0, HY0 = 0.25 * SC, 2.71 * SC, 0.28 * SC          # 풀리 반지름, 접시를 거는 고리의 자리
STOP0, XB0, TILT0 = 1.99 * SC, 0.33 * SC, 2.188         # 멈추개 가운데, 볼트 자리, 풀었을 때 팔이 처진 각
SHOE0, BLK0 = (202.0, 338.0), 63.9                      # 나무 조각 다섯이 덮는 각, 블록이 위에서 한쪽으로 덮는 각
O = (-30.0, 87.15)                                       # 바퀴 축(받침판의 기둥이라 뒤판 구멍과 상관없음)

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE, AX = 5.0, 0.2
BZ0, BZ1, WZH = 5.2, 29.0, 33.0                         # 바퀴의 뒷면과 앞면(팔보다 1.5 앞: 팔이 앞으로 놀아도 팔 옆면이 바퀴 앞으로 안 나옴), 통의 앞면(꼬치에 닿는 입술)
WZP, HTOP = 45.0, 60.0                                  # 바퀴 손잡이의 굵은 받침, 손잡이 끝
AZ0, AZ1 = 6.0, 27.5                                    # 팔의 뒷면과 앞면
ZC, BF = 14.5, 3.2                                      # 볼트 가운데의 높이, 볼트를 앞뒤로 납작하게 깎은 곳까지
CZ0, CZ1 = ZC - BF, 24.3                                # 조임틀의 뒷면과 앞면
SKR = K.SKEWER_D / 2
SKG = 2.65                                              # 꼬치 자리를 정하는 반지름(가장 굵은 꼬치. 재는 꼬치가 달라도 모양은 그대로)
SK_BACK = -8.0
GAPZ = 0.3                                              # 앞을 막는 꼬치와 부품 사이
ZG_A, ZG_C = AZ1 + GAPZ + SKG, CZ1 + GAPZ + SKG         # 팔과 조임틀 앞을 가로지르는 꼬치의 높이
CAP = SKG + 2.4                                         # 꼬치 위로 남기는 살

# ═════════════════ 치수 ═════════════════
CLR = 0.2
RW, RK, KN = 50.0, 44.3, 5.5                            # 바퀴 반지름, 손잡이 자리와 굵기
PA_R, PB_R, HUB_W, XW = 10.8, 8.5, 14.0, 3.74           # 기둥의 굵은 뿌리, 기둥, 바퀴 통, 나란한 두 꼬치가 축에서 비켜난 거리
R_FR = PB_R + CLR + 2.3
XA_W, ZX_W = 145.0, WZH + AX + SKG
POST_UP = SKG + 3.1
XB = 59.0                                               # 두 볼트의 자리
R_SH, TOOTH, PITCH_T, N_T = 49.4, 18.0, 23.0, 5         # 조임 조각 안쪽 반지름, 조각 하나의 각, 간격, 수
R_IN, LEG_X, C_BOT, LEG_TOP = 54.0, 64.0, -68.0, 48.3   # 조임틀의 안쪽, 다리 바깥, 바닥, 다리 위 끝
R_BL, BLK = 49.7, 30.0                                  # 블록의 오목한 반지름과 한쪽으로 덮는 각
AY0, AY1, AYR = 50.8, 70.0, 61.0                        # 팔의 아랫면, 판 용수철의 윗면, 팔 오른쪽의 윗면
LEAF_T, LEAF_E, LEAF_P, SLIT, ROOT = 3.11, 2.1, 3.15, 2.58, 3.8         # 판 용수철의 뿌리와 끝 두께(끝으로 갈수록 얇음), 볼트 자리에서 눌릴 수 있는 틈, 가운데 뿌리의 절반
GAP0, LIFT, BLEND = 0.7, 0.45, 1.2                                   # 뿌리 쪽의 가장 좁은 틈, 바닥을 휜 모양보다 더 붙인 양(가운데를 손으로 눌러도 바닥이 먼저 받침)
LID_X, LID_G, LID_T = 42.0, 1.4, (3.0, 7.5)             # 판 용수철을 덮는 지붕: 끝, 판과의 틈, 끝과 뿌리의 두께
AYU, AXL, AXR, XP, YP = 55.0, -68.0, 122.5, 122.5, 58.5           # 팔의 왼쪽 끝, 추를 거는 막대의 자리
R_END, SLOT = 15.0, 0.6                                 # 팔 끝 원판, 무게를 늘리려고 낸 가는 홈(홈 양옆에도 벽이 네 겹씩 생겨 속이 참)
LEAF_X = 64.5                                           # 판 용수철의 오른쪽 끝
HX, HZ = 6.4, 3.6                                       # 볼트 구멍의 옆과 뒤 절반 폭
PITCH, R_O, R_I, CREST = 4.0, 5.4, 3.70, 0.20           # 나사 피치, 볼트 산과 골의 반지름, 산 끝의 폭
FLANK = 0.90                                            # 나사 옆면의 기울기(45도보다 조금 가파르게: 너트를 세워 뽑을 때 안 처지게)
BOLT_TOP, THR = 80.6, 0.65                              # 볼트 끝, 나사 옆면의 틈
NUT_R, NUT_H, NUT_N = 11.2, 10.0, 12                                 # 너트의 가운데에서 면까지, 높이
PEG_R, PEG_LIP, PEG_TOP = 8.6, 10.6, 60.0               # 추 막대와 앞 끝의 턱
W_IN, W_OUT, W_T, W_N = 11.4, 20.0, 13.3, 2            # 추: 구멍, 바깥 반지름, 두께, 수
XS, SW = 93.6, 6.0                                      # 멈추개 C·C′ 의 가운데와 절반 폭
ST = 13.0                                                # 멈추개의 두께(위아래)
_a = TILT0 * DEG
TOUCH = 0.02                                            # 서로 닿아 있는 짝을 입체로 볼 때 떼어 놓는 양
SEAT_B = (RW - R_BL) / math.cos(BLK * DEG) + TOUCH      # 블록이 바퀴에 얹혀 두 끝이 닿는 자리(위로 옮긴 양)
SEAT_C = (RW - R_SH) / math.cos((PITCH_T * 2 + TOOTH / 2) * DEG) + TOUCH      # 조임 조각의 두 끝이 닿는 자리(아래로 옮긴 양)
CS_TOP = (AY0 + SEAT_B) / math.cos(_a) - (XS + SW) * math.tan(_a)  # 아래 멈추개 C 의 윗면, 위 멈추개 C′ 의 아랫면: 원본처럼 2.188도 기울면 닿음
CU_BOT = (AYR + SEAT_B) / math.cos(_a) + (XS + SW) * math.tan(_a)
FOOT, FOOT_Z = 2.5, 13.0                                # 멈추개 바깥쪽의 두꺼운 발
SKX_W = (XS,)
TL_Y, TL_IN, TL_OUT = -38.0, 66.5, 78.5                 # 조임틀 앞을 막는 두 꼬치 기둥
TU_Y, TU_IN, TU_OUT, TU_Y0, TU_Y1 = 60.3, 71.5, 84.6, 51.3, 66.5                 # 팔 왼쪽 끝을 막는 꼬치 기둥
SK_X, SK_G, SK_W, SK_AN = 20, 25, 50, 15                # 기둥, 옆 막이, 창 막이, 받침판 꼬치

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
E_LO, E_HI, CREEP = 2000.0, 3500.0, 0.3
RHO, G_ACC, FILL = 1.24e-3, 9.81e-3, 0.15
MU = (0.2, 0.3, 0.5, 0.77)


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


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게). 어느 쪽을 바닥에 놓아도 안 새는 첫 값(n220 과 같음)"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if all(_watertight(_flat(q.rotate((a, 0.0, 0.0)))) for a in (0.0, 180.0)):
            break
    return q


def teardrop(r):
    """둥근 구멍에 +y 쪽 45도 지붕(눕혀 뚫은 구멍의 천장이 처지지 않게)"""
    t = r / math.sqrt(2.0)
    return circ(r, n=32).union(Polygon([(-t, t), (t, t), (0.0, 2 * t)]))


def cross_hole(z, a, c=(0.0, 0.0), L=60.0):
    """높이 z 에서 a 도 쪽으로 가로지르는 꼭 맞는 구멍"""
    return K.prism(teardrop(K.FIT_D / 2), -L / 2, L / 2).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def cross_sk(z, a, c, L):
    return _cyl(SKR, -L / 2, L / 2, n=32).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


# ═════════════════ 평면 윤곽(바퀴 축이 원점) ═════════════════
def sector(a, b, r=200.0, n=24):
    return Polygon([(0.0, 0.0)] + [pol(r, a + (b - a) * i / n) for i in range(n + 1)])


def ring(r0, r1, a, b):
    return circ(r1, n=180).difference(circ(r0, n=180)).intersection(sector(a, b, 3 * r1))


H_B = ("A1", "A10", "A11", "C3", "C11", "M11", "O9", "O11", "P10", "R1", "R3")
Q_B = [(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]) for h in H_B]


@lru_cache(None)
def block_plan():
    return sector(90.0 - BLK, 90.0 + BLK).intersection(box(-90, 0, 90, AY0 + 0.5)).difference(circ(R_BL, n=360))


LEAF_L = XB - ROOT


def leaf_t(q):
    """뿌리에서 q mm 떨어진 자리의 판 두께(볼트가 당길 때 어디나 응력이 비슷하게)"""
    return LEAF_E + (LEAF_T - LEAF_E) * np.clip(1.0 - np.asarray(q, float) / LEAF_L, 0.0, 1.0) ** LEAF_P


@lru_cache(None)
def leaf_beam(E=2700.0, dt=0.0, w=None):
    """판을 0.5 mm 마디로 나눈 휘는 막대: (뿌리에서 잰 자리, 두께, 유연도[i, j] = j 를 1 뉴턴으로 누를 때 i 가 처지는 양)"""
    q = np.arange(0.0, LEAF_X - ROOT + 0.01, 0.5)
    t, n = leaf_t(q) + dt, len(q)
    m = (q[1:] + q[:-1]) / 2
    EI = E * (AZ1 - AZ0) * ((t[1:] + t[:-1]) / 2) ** 3 / 12
    C = np.zeros((n, n))
    for j in range(n):
        th = np.concatenate([[0.0], np.cumsum(np.where(m < q[j], (q[j] - m) / EI, 0.0) * 0.5)])
        C[:, j] = np.concatenate([[0.0], np.cumsum((th[1:] + th[:-1]) / 2 * 0.5)])
    return q, t, C


J_BOLT = int(round(LEAF_L / 0.5))


def slit_gap(q):
    """판 아래의 틈: 볼트가 당겨 다 닫힐 때의 휜 모양을 따라가되 조금 더 붙여, 어디를 눌러도 바닥이 받침"""
    s, _, C = leaf_beam()
    y = np.interp(q, s, C[:, J_BOLT] / C[J_BOLT, J_BOLT]) + np.maximum(np.asarray(q, float) - s[-1], 0.0) * (C[-1, J_BOLT] - C[-2, J_BOLT]) / C[J_BOLT, J_BOLT] / 0.5
    c = np.maximum(SLIT * y - LIFT * np.sin(math.pi * np.clip(np.asarray(q, float) / LEAF_L, 0.0, 1.0)), 0.0)
    return (GAP0 ** BLEND + c ** BLEND) ** (1.0 / BLEND)


SLIT_B = float(slit_gap(LEAF_L))                        # 볼트 자리에서 눌릴 수 있는 틈


@lru_cache(None)
def body_plan():
    """팔에서 판 용수철과 지붕을 뺀 것. 윗면은 판이 휜 모양을 따라 끝으로 갈수록 낮아짐"""
    q = np.arange(0.0, 70.0, 1.5)
    y = AY1 - leaf_t(q) - slit_gap(q)
    R = [(ROOT + a, b) for a, b in zip(q, y) if ROOT + a < LEAF_X]
    L = [(-ROOT - a, b) for a, b in zip(q, y) if -ROOT - a > AXL]
    top = [(AXL, L[-1][1]), *L[::-1], *R, (LEAF_X + 2.0, AYR)]
    return unary_union([Polygon([(AXL, AYU), *top, (AXR, AYR), (AXR, AY0), (-32.0, AY0), (-32.0 - (AYU - AY0), AYU)]), block_plan(), circ(R_END, (XP, YP))])


def leaf_plan():
    q = np.arange(0.0, 70.0, 1.5)
    side = lambda s, x1: Polygon([(0.0, AY1), (s * x1, AY1)] + [(s * a, AY1 - b) for a, b in [(x1, LEAF_E), *((ROOT + u, float(leaf_t(u))) for u in q[::-1] if ROOT + u < x1), (0.0, LEAF_T)]])      # noqa: E731
    return unary_union([side(1, LEAF_X), side(-1, -AXL - 0.5), box(-ROOT, AY1 - LEAF_T - 2.0, ROOT, AY1)])


def lid_plan():
    """판 용수철의 뿌리 쪽을 손가락이 못 누르게 덮는 지붕(가운데 기둥에 달림)"""
    y = AY1 + LID_G
    return unary_union([Polygon([(-LID_X, y), (LID_X, y), (LID_X, y + LID_T[0]), (ROOT + 1.0, y + LID_T[1]), (-ROOT - 1.0, y + LID_T[1]), (-LID_X, y + LID_T[0])]), box(-ROOT, AY1 - 0.1, ROOT, y + 0.1)])


@lru_cache(None)
def arm_plan():
    return unary_union([body_plan(), leaf_plan(), lid_plan()])


@lru_cache(None)
def teeth_plan():
    return unary_union([ring(R_SH, R_IN + 1.0, 270.0 + PITCH_T * i - TOOTH / 2, 270.0 + PITCH_T * i + TOOTH / 2) for i in range(-(N_T // 2), N_T // 2 + 1)])


@lru_cache(None)
def frame_plan():
    g = box(-LEG_X, C_BOT, LEG_X, LEG_TOP)
    g = g.intersection(box(-LEG_X, 0.0, LEG_X, LEG_TOP).union(circ(-C_BOT, n=180)))
    return g.difference(circ(R_IN, n=180).union(box(-R_IN, 0, R_IN, 99)))


@lru_cache(None)
def clamp_plan():
    return unary_union([frame_plan(), teeth_plan()])


def tower_plan():
    """꼬치 기둥 셋: 조임틀 왼쪽, 오른쪽, 팔 왼쪽 끝"""
    return [box(-TL_OUT, TL_Y - 8, -TL_IN, TL_Y + 8), box(TL_IN, TL_Y - 8, TL_OUT, TL_Y + 8), Polygon([(-TU_OUT, TU_Y0), (-TU_IN, TU_Y0), (-TU_IN, TU_Y1), (-TU_OUT, TU_Y1)])]


def _stop_c():
    """아래 멈추개: 추 쪽 아래 모서리를 비스듬히 깎음(내려오는 추와의 사이에 손가락이 안 끼게)"""
    y = CS_TOP - ST
    return Polygon([(XS - SW - 6.0, CS_TOP), (XS + SW, CS_TOP), (XS + SW, CS_TOP - 3.0), (XS + SW - 7.0, y), (XS - SW - 6.0, y)])


def stop_plan():
    """멈추개 C(아래)와 C′(위)"""
    return [_stop_c(), box(XS - SW, CU_BOT, XS + SW, CU_BOT + ST)]


def foot_plan():
    a, b = stop_plan()
    return [a.union(a.buffer(FOOT, join_style=2).intersection(box(0, 0, 200, CS_TOP - 1.0))), b.union(b.buffer(FOOT, join_style=2).intersection(box(0, CU_BOT + 1.0, 200, 200)))]


def pad_plan():
    """조임틀 두 다리의 뒤를 받치는 턱"""
    return [box(-TL_IN - 0.1, TL_Y - 7, -55.0, TL_Y + 7), box(55.0, TL_Y - 7, TL_IN + 0.1, TL_Y + 7)]


@lru_cache(None)
def base_plan():
    s = stop_plan()
    g = unary_union([circ(15.0), *tower_plan(), *pad_plan(), foot_plan()[0], box(-TU_OUT, TU_Y0, -60.0, TU_Y1), *(circ(6.5, q) for q in Q_B)]).convex_hull
    g = g.difference(box(-TU_IN, AY0 + 8.0, XS - SW - 3.0, 130.0))                # 너트 뒤는 비움
    return unary_union([g, box(XS - SW - 3.0, CS_TOP - ST - FOOT, XS + SW + FOOT, CU_BOT + ST + FOOT)])


# ═════════════════ 입체 ═════════════════
P_BORE, H_BORE = PB_R - 2 * WALL, 1.8


def post(c, z_sh, zx, xa, r=PB_R, w=XW):
    """받침판에 선 굵은 기둥(z_sh 까지는 굵게)"""
    m = _cyl(r, Z_BASE - 0.01, zx + POST_UP, *c)
    m = m + _cyl(PA_R, Z_BASE - 0.01, z_sh, *c) + _cone(PA_R, r, z_sh - 0.01, z_sh + PA_R - r, *c)
    t = zx + POST_UP
    m = m - (_cyl(r + 9.0, t - 3.0, t + 0.01, *c) - _cone(r, r - 3.01, t - 3.0, t + 0.01, *c))      # 끝 모서리를 깎아 손잡이를 쥔 손가락에서 멀게
    m = m - _cyl(P_BORE, -1.0, z_sh, *c) - _cone(P_BORE, 0.0, z_sh - 0.01, z_sh + P_BORE, *c)      # 앞쪽 꼬치 구멍 둘레는 속을 안 비움
    return m - cross_hole(zx, xa, pol(w, xa + 90.0, c)) - cross_hole(zx, xa, pol(w, xa - 90.0, c))


def lip(h, z0, z1, r):
    """통의 앞쪽: 모서리를 깎고 꼬치에 닿는 낮은 입술"""
    return _cyl(h, z0, z1 - 1.8) + _cone(h, h - 1.4, z1 - 1.81, z1 - 0.4) + _cyl(R_FR, z1 - 0.41, z1)


def knob(x, z0, zp, top, r0):
    """굵은 받침 위에 선 손잡이"""
    return _cone(r0, KN + 0.8, z0, zp, x) + _cone(KN + 0.8, KN, zp - 0.01, zp + 0.8, x) + _cyl(KN, zp, top, x)


def screw_body(y0, y1, grow=0.0, n=72, da=7.5):
    """+z 축 오른나사(z = y0 ~ y1). 단면을 비틀어 밀어 만듦. grow 는 면에 곧은 쪽으로 키운 양"""
    h = float(y1 - y0)
    tw = 360.0 * h / PITCH
    a = np.linspace(0.0, 2 * math.pi, n, endpoint=False)
    u = (y0 - PITCH * a / (2 * math.pi) + PITCH / 2) % PITCH - PITCH / 2
    r = np.clip(R_O - FLANK * (np.abs(u) - CREST / 2) + grow * math.sqrt(1 + FLANK ** 2), R_I + grow, R_O + grow)
    s = mf.CrossSection([np.stack([r * np.cos(a), r * np.sin(a)], 1)], mf.FillRule.Positive)
    return mf.Manifold.extrude(s, h, max(2, int(tw / da)), tw).translate((0.0, 0.0, y0))


def upright(m, x, y=0.0):
    """제 축이 z 인 것을 팔의 볼트처럼 +y 로 세움"""
    return m.rotate((-90.0, 0.0, 0.0)).translate((x, y, ZC))


@lru_cache(None)
def base_local():
    m = K.prism(base_plan(), 0.0, Z_BASE)
    m = m - K.prism(circ(RW + 0.5).difference(circ(18.0)), Z_BASE - 1.0, Z_BASE + 0.01)      # 바퀴가 기울어도 뒷면이 안 끌리게
    for g in pad_plan():
        m = m + K.prism(g, Z_BASE - 0.01, CZ0 - 0.4)
    t = tower_plan()
    for g, z in ((t[0], ZG_C), (t[1], ZG_C), (t[2], ZG_A), *((s, ZG_A) for s in stop_plan())):
        m = m + K.prism(g, Z_BASE - 0.01, z + CAP)
    for g in foot_plan():
        m = m + K.prism(g, Z_BASE - 0.01, FOOT_Z)
    for x, y in Q_B:
        m = m + _cyl(6.0, Z_BASE - 0.01, SK_BACK + SK_AN, x, y)
    m = m - _cyl(P_BORE, -1.0, Z_BASE + 0.1) + post((0.0, 0.0), Z_BASE + 4.0, ZX_W, XA_W)
    m = m - cross_hole(ZG_C, 0.0, (-(TL_IN + TL_OUT) / 2, TL_Y), 20.0) - cross_hole(ZG_C, 0.0, ((TL_IN + TL_OUT) / 2, TL_Y), 20.0) - cross_hole(ZG_A, 0.0, (-(TU_IN + TU_OUT) / 2, TU_Y), 20.0)
    for x in SKX_W:
        m = m - cross_hole(ZG_A, 90.0, (x, (CS_TOP + CU_BOT) / 2), 80.0)
    for x, y in Q_B:
        m = m - _cyl(K.FIT_D / 2, -1.0, 9.0, x, y, 32)
    return tidy(m)


@lru_cache(None)
def wheel_local():
    m = K.prism(circ(RW, n=360), BZ0, BZ1) + lip(HUB_W, BZ1 - 0.01, WZH, PB_R) + (knob(RK, BZ1 - 0.01, WZP, HTOP, 8.4) ^ _cyl(RW, 0.0, 90.0))
    z = Z_BASE + 4.0 + CLR
    return tidy(m - _cyl(PB_R + CLR, 0.0, 90.0) - _cyl(PA_R + CLR, 0.0, z) - _cone(PA_R + CLR, PB_R + CLR, z - 0.01, z + PA_R - PB_R) - _cyl(H_BORE, BZ0 + 2.4, 90.0, RK))


def bolt_hole(x):
    """위아래로 뚫린 볼트 구멍. 천장은 45도 지붕"""
    a, b = ZC - HZ, ZC + HZ
    return K.prism(Polygon([(-HX, a), (HX, a), (HX, b), (0.0, b + HX), (-HX, b)]), -99.0, -20.0).rotate((90.0, 0.0, 0.0)).translate((x, 0.0, 0.0))


def ring_slot(r):
    return circ(r + SLOT, (XP, YP)).difference(circ(r, (XP, YP)))


@lru_cache(None)
def arm_local():
    m = K.prism(arm_plan(), AZ0, AZ1) - bolt_hole(-XB) - bolt_hole(XB)
    m = m + _cone(PEG_LIP, PEG_R, AZ1 - 0.01, AZ1 + 2.0, XP, YP) + _cyl(PEG_R, AZ1, PEG_TOP - 1.0, XP, YP) + _cone(PEG_R, PEG_LIP, PEG_TOP - 3.0, PEG_TOP - 1.0, XP, YP) + _cyl(PEG_LIP, PEG_TOP - 1.01, PEG_TOP, XP, YP)
    for r in (11.4,):                                   # 앞이 트인 가는 홈: 벽이 늘어 끝이 무거워짐
        m = m - K.prism(ring_slot(r), AZ0 + SKIN, AZ1 + 0.01)
    return tidy(m)


@lru_cache(None)
def clamp_local():
    m = K.prism(clamp_plan(), CZ0, CZ1)
    b = (screw_body(LEG_TOP - 0.5, BOLT_TOP) ^ (_cyl(R_O + 1, 0.0, BOLT_TOP - 1.0) + _cone(R_O, R_O - 1.0, BOLT_TOP - 1.01, BOLT_TOP))) ^ K.prism(box(-20, -BF, 20, BF), 0.0, 99.0)
    c = R_I * math.sqrt(2.0) - BF                                          # 눕혀 뽑을 때 골의 아래쪽이 45도 넘게 안 뜨게 메움(세운 축에서는 +y 가 뒤쪽)
    b = b + K.prism(Polygon([(-c, BF), (c, BF), (R_I / math.sqrt(2.0), R_I / math.sqrt(2.0)), (-R_I / math.sqrt(2.0), R_I / math.sqrt(2.0))]), LEG_TOP - 0.5, BOLT_TOP - 2.0)
    return tidy(m + upright(b, -XB) + upright(b, XB))


@lru_cache(None)
def nut_plan():
    """너트 둘레: 얕은 홈 열둘(30도마다). 표시가 되는 홈 하나는 더 깊은 세모"""
    g = circ(NUT_R).difference(unary_union([circ(2.2, pol(NUT_R + 1.3, 360.0 / NUT_N * i), 24) for i in range(NUT_N)]))
    return g.difference(Polygon([pol(NUT_R + 1.0, -9.0), pol(NUT_R - 1.9, 0.0), pol(NUT_R + 1.0, 9.0)]))


@lru_cache(None)
def nut_local():
    """너트: 제 축이 z, 바닥이 0"""
    m = K.prism(nut_plan(), 0.0, NUT_H) - screw_body(-1.0, NUT_H + 1.0, THR, 120, 4.0)
    e, i = R_O + THR + 0.2, R_I + THR
    return tidy(m - _cone(e, i, -0.01, e - i) - _cone(i, e, NUT_H - (e - i), NUT_H + 0.01))


@lru_cache(None)
def weight_local():
    m = _cyl(W_OUT, 0.0, W_T) - _cyl(W_IN, -1.0, W_T + 1.0)
    t = (W_OUT - W_IN - 2 * SLOT) / 3
    for i in (1, 2):
        m = m - K.prism(circ(W_IN + i * (t + SLOT)).difference(circ(W_IN + i * (t + SLOT) - SLOT)), SKIN, W_T + 1.0)
    return tidy(m)


# ═════════════════ 자세 ═════════════════
WANG = -120.0                                         # 그림과 조립에서 바퀴 손잡이가 놓인 각
AM = TILT0
LOOSE = 2.0                                           # 너트를 풀었다고 보고 그린 만큼 처진 조임틀


def on_o(m):
    return m.translate((*O, 0.0)) if isinstance(m, mf.Manifold) else affinity.translate(m, *O)


def group(drop=0.0):
    """팔과 함께 기우는 것들(팔이 수평일 때, 바퀴 축이 원점). drop: 너트를 푼 만큼 조임틀이 처진 양"""
    dy, yn = -SEAT_C - drop, AY1 + SEAT_B + TOUCH
    out = {"팔": arm_local().translate((0.0, SEAT_B, 0.0)), "조임틀": clamp_local().translate((0.0, dy, 0.0))}
    for nm, x in (("왼쪽 너트", -XB), ("오른쪽 너트", XB)):
        out[nm] = upright(nut_local().rotate((0.0, 0.0, 360.0 * (yn - dy) / PITCH)), x, yn)
    for i in range(W_N):
        out[f"추 {i + 1}"] = weight_local().translate((XP, YP + SEAT_B - (W_IN - PEG_R) + TOUCH, AZ1 + 2.05 + i * (W_T + 0.05)))
    return out


def movers(al=0.0, wa=WANG, drop=0.0):
    return {"바퀴": on_o(_place(wheel_local(), wa, (0.0, 0.0))), **{k: on_o(m.rotate((0.0, 0.0, al))) for k, m in group(drop).items()}}


SK_AT = {"조임틀 왼쪽 꼬치": (-TL_OUT - 0.5 + SK_G / 2, TL_Y, ZG_C, 0.0, SK_G), "조임틀 오른쪽 꼬치": (TL_OUT + 0.5 - SK_G / 2, TL_Y, ZG_C, 0.0, SK_G),
         "팔 왼쪽 꼬치": (-TU_OUT - 0.1 + SK_G / 2, TU_Y, ZG_A, 0.0, SK_G), **{"창 꼬치": (x, (CS_TOP + CU_BOT) / 2, ZG_A, 90.0, SK_W) for x in SKX_W}}
BARS = tuple(SK_AT)


def post_sk(s):
    return cross_sk(ZX_W, XA_W, pol(XW, XA_W + 90.0 * s), SK_X)


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"받침판": on_o(base_local()), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    st["바퀴 기둥 꼬치"] = on_o(post_sk(1) + post_sk(-1))
    st.update({k: on_o(cross_sk(z, a, (x, y), L)) for k, (x, y, z, a, L) in SK_AT.items()})
    st.update({f"받침판 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


def all_solids(al=0.0, wa=WANG, drop=0.0):
    return {**statics(), **movers(al, wa, drop)}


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


ROOM_FROM = 26.0                                        # 평면 셈이 이 힘을 넘으면 실제 입체에서도 손가락이 들어앉는지 잼(한도보다 낮게 잡아 참된 여유가 표에 나오게)


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D, memo=None, room=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  fing: 들어가는 손가락 지름
    room: ROOM_FROM 을 넘는 자리마다 부르는 함수(짝, 힘, 자세들, 손가락 가운데들) → 실제 입체에서 눌린 손가락이 거기 들어앉을 수 있는가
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
    half, S, stride, out = squeeze / 2, 6, max(1, round(step / fine)), {}

    def slack(a, b, J, near, cum):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히)"""
        f, kc = np.full((n, len(J)), 50.0), np.arange(0, n, S)
        step_ = np.array([cum[min(k + S, n)] - cum[k] for k in kc])
        co, low, seen_ = [], np.full(len(J), -1e9), 0.0                       # low: 마지막으로 잰 틈에서 그 뒤 옮겨 간 거리를 뺀 것(참 틈은 이보다 작지 않음)
        for i, k in enumerate(kc):
            low, seen_ = low - (cum[k] - seen_), cum[k]
            q = np.nonzero(low <= max(step_[i], step_[i - 1]) + 1e-3)[0]      # 이 걸음 묶음에서 0 을 지날 수 있는 점만 다시 잼
            if len(q):
                low[q] = dist(at(a, k, J[q], np.full(len(q), half)), G[b][k]) - half
            co.append(low.copy())
        for i, k in enumerate(kc):
            e = min(k + S, n)
            f[k:e] = co[i]
            c1 = co[(i + 1) % len(kc)] if e < n or cyclic else np.zeros(len(J))
            jj = np.nonzero(np.minimum(np.abs(co[i]), np.abs(c1)) < cum[e] - cum[k] + 1e-6)[0]
            for q in range(k, e) if len(jj) else ():
                f[q, jj] = dist(at(a, q, J[jj], np.full(len(jj), half)), G[b][q]) - half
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
            got = np.zeros(len(back), bool)
            for i0 in range(0, len(back), 32):                        # 32 자세씩 거슬러 가며, 들어갈 수 있던 자세를 처음 만나면 멈춤(답은 한꺼번에 재는 것과 같음)
                bk = back[i0:i0 + 32]
                p16, gt = at(a, bk, np.full(len(bk), J[j]), np.full(len(bk), fing / 2)), np.ones(len(bk), bool)
                for o in [b] + obs:
                    if gt.any():
                        gt[gt] = dist(p16[gt], G[o][bk[gt]]) >= fing / 2 - (0.0 if o == b else 0.3)
                got[i0:i0 + 32] = gt
                if gt.any():
                    break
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
            if F > rec["F"] and room is not None and F > ROOM_FROM and not room(frozenset((a, b)), F, back, at(a, back, jj, lo / 2)):
                continue                                          # 실제 입체에서는 눌린 손가락이 들어앉을 데가 없는 자리
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip :
            continue
        go = moved(a, b)
        if go.max() < 1e-9:
            continue
        near = memo.get(("near", b, a))
        near = memo.setdefault(("near", a, b), shapely.distance(G[a], G[b])) if near is None else near
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(go)]), len(E[a][0]), E[a][2]
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J, near, cum)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2, near, cum), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}




# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
@lru_cache(None)
def masses():
    """부품마다 (무게 g, 무게 중심). 벽 4겹과 위아래 껍데기에 속 15퍼센트(0.4 mm 마다 잘라 셈)"""
    out = {}
    for nm, f in (("바퀴", wheel_local), ("팔", arm_local), ("조임틀", clamp_local), ("너트", nut_local), ("추", weight_local)):
        m = f()
        b = m.bounding_box()
        zs = np.arange(b[2] + 0.2, b[5], 0.4)
        S, M, c = [K.D.man_slice(m, float(z)).buffer(0) for z in zs], 0.0, np.zeros(3)
        for i, z in enumerate(zs):
            core = S[i].buffer(-WALL) if 3 <= i < len(S) - 3 else Polygon()
            core = core.intersection(S[i - 3]).intersection(S[i + 3]) if not core.is_empty else core
            p, q = S[i].area, (1 - FILL) * core.area
            a, cc = S[i].centroid, core.centroid if q > 1e-6 else Point(0, 0)
            M += (p - q) * 0.4
            c += np.array([a.x * p - cc.x * q, a.y * p - cc.y * q, z * (p - q)]) * 0.4
        out[nm] = (M * RHO, tuple(float(v) for v in c / M))
    return out


def loads(n, al=0.0, k=1.0):
    """추 n 개일 때 (팔을 내리는 돌림힘, 팔·너트·추의 무게, 조임틀의 무게): 뉴턴, mm. k: 무게가 어긋난 비율"""
    m, T, W = masses(), 0.0, 0.0
    c, s = math.cos(al * DEG), math.sin(al * DEG)
    rows = [(m["팔"][0], m["팔"][1][0], m["팔"][1][1] + SEAT_B), (m["너트"][0], -XB, AY1 + NUT_H / 2), (m["너트"][0], XB, AY1 + NUT_H / 2)] + [(m["추"][0], XP, YP + SEAT_B - W_IN + PEG_R)] * n
    for g, x, y in rows:
        T, W = T + g * G_ACC * k * (x * c - y * s), W + g * G_ACC * k
    g, (x, y, _) = m["조임틀"]
    return T + g * G_ACC * k * (x * c - (y - SEAT_C) * s), W, g * G_ACC * k


SPOTS = {"한가운데만": (0.0, 0.0), "블록의 두 끝": (BLK, 0.0), "조임 조각의 두 끝": (0.0, PITCH_T * 2 + TOOTH / 2), "모두 두 끝": (BLK, PITCH_T * 2 + TOOTH / 2)}
STIFFS = {"30퍼센트 늘어짐": E_LO * (1 - CREEP), "무름": E_LO, "단단함": E_HI}


def grip(mu, th):
    """곧게 누르는 힘 1 에 생기는 마찰 돌림힘 / 바퀴 반지름: 한 곳에 닿으면 마찰각만큼 옆으로 밀려나 앉고, 두 끝에 닿으면 두 힘이 옆으로도 버팀"""
    return mu / math.sqrt(1 + mu * mu) if th == 0 else mu / ((1 + mu * mu) * math.cos(th * DEG))


def leaf_k(E, dt=0.0):
    return float(1.0 / leaf_beam(E, dt)[2][J_BOLT, J_BOLT])


def balance(mu, spot, E, dt, n, k=1.0):
    """너트를 죄어 팔이 수평에 뜰 때: (조임 조각이 바퀴를 누르는 힘, 더 눌린 판 용수철이 휜 양, 너트를 처음 닿은 때부터 죈 각, 풀었을 때 내리는 힘 / 마찰, 추 하나에 해당하는 너트 각)"""
    T, Wa, Wc = loads(n, 0.0, k)
    fb, fj = grip(mu, SPOTS[spot][0]), grip(mu, SPOTS[spot][1])
    S = (T / RW - fb * Wa + fj * Wc) / (fb + fj)              # 두 볼트의 당김을 더한 것
    k_, tj = leaf_k(E, dt), RW * fj * (S - Wc)
    dT = loads(n, 0.0, k)[0] - loads(n - 1, 0.0, k)[0]
    dW = loads(1, 0.0, k)[1] - loads(0, 0.0, k)[1]
    return S - Wc, (S + tj / XB) / 2 / k_, (S - Wc) / k_ / PITCH * 360, T / (RW * fb * (Wa + Wc)), (dT / RW - fb * dW) / (fb + fj) / k_ / PITCH * 360


@lru_cache(None)
def balance_table():
    """마찰 넷, 닿는 꼴 넷, 굳기 셋, 판 두께 셋, 무게 셋, 추 1~2개를 모두 섞음"""
    return {q: balance(*q) for q in itertools.product(MU, SPOTS, STIFFS.values(), (-0.1, 0.0, 0.1), (1, 2), (0.9, 1.0, 1.1))}


def full_turn(mu, spot, E, dt, k=1.0):
    """판 용수철의 틈(0.3 작게 뽑힌 것까지)이 다 닫히기 직전까지 죄었을 때의 마찰 돌림힘 / 추를 다 건 돌림힘"""
    T, Wa, Wc = loads(W_N, 0.0, k)
    fb, fj = grip(mu, SPOTS[spot][0]), grip(mu, SPOTS[spot][1])
    # 왼쪽 볼트가 먼저 다 눌림: (S + RW fj (S - Wc) / XB) / 2 = k (틈)
    S = (2 * leaf_k(E, dt) * (SLIT_B - 0.3) + RW * fj * Wc / XB) / (1 + RW * fj / XB)
    return RW * (fb * (Wa + S) + fj * (S - Wc)) / T


def torque_range(mu, S, Wa, Wc, tilt=AM, n=181):
    """grip 의 닿는 꼴 넷에 기대지 않고, 블록과 조임 조각의 닿는 자리를 어떻게 나누어도 나올 수 있는 (가장 작은, 가장 큰) 마찰 돌림힘.
    팔(누르는 힘 Wa + S)과 조임틀(들어 올리는 힘 S - Wc)이 저마다 옆으로도 위아래로도 힘이 맞아야 함. 두 힘으로 맞추는 짝을 모두 봄(선형 계획의 꼭짓점). 작은 값은 모든 자리가 미끄러질 때, 큰 값은 덜 미끄러져도 될 때"""
    def one(a, W, up):
        a, best = np.radians(a), []
        for signs in ((1.0,), (1.0, -1.0)):
            F = np.concatenate([np.stack([np.cos(a) - g * mu * np.sin(a), np.sin(a) + g * mu * np.cos(a), g * mu * np.ones_like(a)], 1) for g in signs])
            i, j = np.triu_indices(len(F), 1)
            det = F[i, 0] * F[j, 1] - F[j, 0] * F[i, 1]
            ok = np.abs(det) > 1e-9
            i, j, det = i[ok], j[ok], det[ok]
            p, q = -F[j, 0] * up * W / det, F[i, 0] * up * W / det
            ok = (p >= -1e-12) & (q >= -1e-12)
            best.append((p * F[i, 2] + q * F[j, 2])[ok])
        return (best[0].min() if len(best[0]) else None), best[1].max()
    arm = one(np.linspace(90.0 - BLK, 90.0 + BLK, n) - tilt, Wa + S if S > Wc else Wa + Wc, 1.0)
    if S <= Wc:
        return arm[0] and RW * arm[0], RW * arm[1]
    e = PITCH_T * 2 + TOOTH / 2
    jaw = one(np.linspace(270.0 - e, 270.0 + e, n) - tilt, S - Wc, -1.0)
    return (None if None in (arm[0], jaw[0]) else RW * (arm[0] + jaw[0])), RW * (arm[1] + jaw[1])


def anywhere():
    """닿는 자리를 가리지 않은 독립 셈: (너트를 풀었을 때 추 1개의 돌림힘 / 가장 큰 마찰, 틈이 닫히기 전 가장 작은 마찰 / 추를 다 건 돌림힘, 앞뒤로 본 무게 중심). 축이 굴대 틈과 윤곽 어긋남만큼 옆으로 간 것(0.8 mm)까지"""
    ls, up = 9e9, 9e9
    for tilt in (-AM, 0.0, AM):
        for mu in MU:
            for k in (0.9, 1.1):
                T, Wa, Wc = loads(1, -AM, k)
                ls = min(ls, (T - 0.8 * (Wa + Wc)) / torque_range(mu, 0.0, Wa, Wc, tilt)[1])
                T, Wa, Wc = loads(W_N, 0.0, k)
                S = 2 * leaf_k(STIFFS["30퍼센트 늘어짐"], -0.1) * (SLIT_B - 0.3) / (1 + RW * grip(mu, 0.0) / XB)
                v = torque_range(mu, S, Wa, Wc, tilt)[0]
                up = min(up, v / (T + 0.8 * (Wa + Wc))) if v is not None else up
    m = masses()
    rows = [(m["팔"][0], m["팔"][1][2] + AZ0 - arm_local().bounding_box()[2]), (m["조임틀"][0], m["조임틀"][1][2]), (2 * m["너트"][0], ZC)] + [(m["추"][0], AZ1 + 2.05 + i * (W_T + 0.05) + m["추"][1][2]) for i in range(W_N)]
    return ls, up, sum(a * z for a, z in rows) / sum(a for a, _ in rows)


def bore_walls():
    """가로 꼬치 구멍과 기둥·멈추개 옆면 사이의 살"""
    h, t = K.FIT_D / 2, tower_plan()
    return {"멈추개": min(SW - h, CAP + SKG - SKG - h), "조임틀 꼬치 기둥": (t[0].bounds[3] - t[0].bounds[1]) / 2 - h, "팔 왼쪽 꼬치 기둥": TU_Y1 - TU_Y - h, "바퀴 기둥의 두 구멍 사이": 2 * XW - 2 * h}


FING_L, FING_NEED = 15.0, 13.2                        # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
SLANT = {"곧게": (0.0, 0.0), "옆으로 15도": (15.0, 0.0), "앞뒤로 15도": (0.0, 15.0)}


def cocked(zn, sn, e=0.0):
    """손잡이를 1 로 밀 때 (바퀴를 돌리는 팔, 마찰이 버티는 팔): 통이 기울어 구멍의 두 끝 모서리가 기둥을 짝으로 누름"""
    z = HTOP - (FING_L / 2 if zn == "가운데" else 0.0)
    a, b = SLANT[sn]
    c, q, H, d = math.cos(b * DEG), math.sin(b * DEG), WZH - BZ0, z - (BZ0 + WZH) / 2
    M = c * d + q * RK
    return RK * c * math.cos(a * DEG), (PB_R + CLR + e) * max(c, 2 * M / H) + q * PA_R


def locks():
    return {f"바퀴 손잡이 {zn} {sn}": min((lambda v: v[0] / v[1])(cocked(zn, sn, e)) for e in (-0.3, 0.0, 0.3)) for zn in ("가운데", "끝") for sn in SLANT}


def hand_force(extra, n, mu, sn, zn="가운데"):
    """추 n 개에 막대의 짐 extra 뉴턴을 더 매달아 균형을 이룬 채 바퀴를 천천히 돌리는 손 힘"""
    T, Wa, Wc = loads(n)
    a, f = cocked(zn, sn)
    return (T + extra * XP + mu * (PB_R + CLR) * (Wa + Wc + extra + masses()["바퀴"][0] * G_ACC)) / (a - mu * f)


# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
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


def shell_cut(m, x):
    """입체를 +x 쪽 x 자리에서 자른 단면(가로 = 앞뒤의 반대, 세로 = y)에서 벽 4겹(옆 1.6)과 위아래 1.2 mm 만 남긴 것"""
    q = K.D.man_slice(m.rotate((0.0, -90.0, 0.0)), float(x)).buffer(0)
    n = q.buffer(-SKIN)
    return q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))

def cut_rows(m, a, x0, x1, M, ax, skip=()):
    """입체 m 을 a 도 쪽으로 자르며 굽힘 M(x) 에 대한 가장 큰 응력과 그 자리. ax 90: 앞뒤로, 0: 위아래로 굽힘"""
    m, best = m.rotate((0.0, 0.0, -a)), (0.0, 0.0)
    for x in np.arange(x0, x1, 1.0):
        best = max(best, (M(x) / zmod_axis(shell_cut(m, x), ax), float(x)))
    return best


def leaf_shut():
    """볼트 자리의 틈이 다 닫힐 때 판의 가장 큰 응력"""
    q, t, C = leaf_beam(E_HI, 0.1)
    return float((6 * (SLIT_B + 0.3) / C[J_BOLT, J_BOLT] * np.clip(LEAF_L - q, 0.0, None) / ((AZ1 - AZ0) * t ** 2)).max())


PAD = 8.0                                               # 누르는 손끝의 폭(가는 손가락이 눌린 굵기쯤)


@lru_cache(None)
def leaf_press(F=HOLD):
    """판의 드러난 곳(지붕 끝보다 바깥) 어디든 F 로 누를 때 가장 큰 응력과 그 자리. 판이 바닥에 닿으면 바닥이 받침(닿는 점들의 힘을 풂)"""
    best = (0.0, 0.0)
    for E, dt, dg in itertools.product((E_LO * (1 - CREEP), E_LO, 2700.0, E_HI), (-0.1, 0.1), (-0.3, 0.0, 0.3)):
        q, t, C = leaf_beam(E, dt)
        g = np.maximum(slit_gap(q) + dg, 0.05)
        for a in range(int((LID_X - ROOT + PAD / 2) / 0.5), len(q), 2):
            p = (np.abs(q - q[a]) <= PAD / 2 + 1e-6) * 1.0
            p *= F / p.sum()
            y0, act, R = C @ p, [], np.zeros(0)
            for _ in range(400):
                y = y0 - (C[:, act] @ R if act else 0.0) - g
                y[0] = -1.0
                i = int(np.argmax(y))
                if y[i] < 1e-6 or i in act:
                    break
                act.append(i)
                while True:
                    R = np.linalg.solve(C[np.ix_(act, act)], (y0 - g)[act])
                    if (R >= -1e-9).all():
                        break
                    act = [k for k, v in zip(act, R) if v > 0]
            f = p.copy()
            f[act] -= R
            M = np.abs((f[None] * np.maximum(q[None] - q[:, None], 0.0)).sum(1))
            best = max(best, (float((6 * M / ((AZ1 - AZ0) * t ** 2)).max()), float(q[a])))
    return best


NUT_MU = 0.2


def nut_pull(F=HOLD, mu=NUT_MU):
    """너트 모서리를 F 로 돌려 죌 때 볼트가 당기는 힘"""
    rm, tl, m = (R_O + R_I + THR) / 2, PITCH / (math.pi * (R_O + R_I + THR)), mu / math.cos(45 * DEG)
    return F * NUT_R / (rm * (tl + m) / (1 - m * tl) + mu * (HX + NUT_R) / 2)


@lru_cache(None)
def stress_rows(lp=None):
    """(이름, 응력, 한계). lp: 이미 셈한 leaf_press"""
    lp = lp or leaf_press()
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    P = nut_pull()
    tip, xw = XP + 13.0, XS                                                   # 팔의 끝, 창의 가운데
    bare = K.prism(body_plan(), AZ0, AZ1) - bolt_hole(-XB) - bolt_hole(XB)      # 판 용수철과 지붕을 뺀 팔
    up = lambda x: HOLD * (tip - x) if x > xw else HOLD * (tip - xw) * x / xw  # noqa: E731  끝을 위아래로 밀어 멈추개에 닿음(바퀴에 닿는 곳이 받침)
    span = xw - AXL - 3.0
    fw = lambda x: HOLD * (tip - x) if x > xw else HOLD * (tip - xw) * (x - AXL - 3.0) / span      # noqa: E731  끝을 앞으로 당김
    mid = lambda x: HOLD * (xw - x) * (x - AXL - 3.0) / span                   # noqa: E731  팔의 어디든 앞으로 당김
    Rw, Ru = HOLD * (tip - AXL) / span, HOLD * tip / xw
    hw = CU_BOT - CS_TOP
    shell = lambda g: g.difference(g.buffer(-WALL))                             # noqa: E731
    zs, zf = (min(zmod_axis(shell(g), a) for g in q for a in (0.0, 90.0)) for q in (stop_plan(), foot_plan()))      # 두 멈추개 가운데 약한 쪽, 약한 방향
    # 조임틀
    jaw_h, L = -C_BOT - R_IN, 2 * R_SH * math.sin((PITCH_T * 2 + TOOTH / 2) * DEG)
    jb = P * (XB - L / 2) + 8 * E_HI * (CZ1 - CZ0) * jaw_h ** 3 / 12 / L ** 2 * max(0.6 - (RW - R_SH), 0.0) * (1 - math.cos((PITCH_T * 2 + TOOTH / 2) * DEG))
    leg = LEG_X - R_IN
    a_, b_ = AY0 + 8.0 - TL_Y, TL_Y - C_BOT                                    # 팔 구멍에서 옆 꼬치까지, 거기서 바닥까지
    Fs = HOLD * (a_ + b_) / a_
    db = drilled(PB_R, 0.0, XW)
    pw = HOLD * (RW + HUB_W) / (HUB_W + R_FR * 0.7)
    lever = math.sqrt(R_FR ** 2 - XW ** 2) - math.sqrt(PB_R ** 2 - XW ** 2) + 1.6
    zw = HTOP - FING_L / 2
    arc = 4 * math.asin(BF / ((R_O + R_I + THR) / 2)) * (R_I + THR)            # 볼트를 납작하게 깎고 남은 나사산의 둘레
    kq = circ(8.4).intersection(circ(RW, (-RK, 0.0))).difference(circ(H_BORE))      # 바퀴 테에서 잘린 손잡이 뿌리
    kq = kq.difference(kq.buffer(-WALL))
    zk = min(zmod_axis(kq, a) for a in (0.0, 90.0, 180.0, 270.0))
    turns = (NUT_H - 3.0) / PITCH
    return [
        ("팔 끝을 위나 아래로 밀어 멈추개에 닿음", cut_rows(bare, 0.0, 6.0, XP - 14.0, up, 0.0)[0], LIM_P),
        ("팔 끝을 앞으로 당김", cut_rows(bare, 0.0, AXL + 4.0, XP - 14.0, fw, 90.0)[0], LIM_P),
        ("팔의 가운데를 앞으로 당김", cut_rows(bare, 0.0, AXL + 4.0, xw, mid, 90.0)[0], LIM_P),
        ("너트를 50 뉴턴으로 죌 때 팔", cut_rows(bare, 0.0, 40.0, XB, lambda x: P * (XB - x), 0.0)[0], LIM_P),
        ("판 용수철(틈이 다 닫힘, 단단하고 두껍고 틈이 0.3 클 때)", leaf_shut(), LIM_P),
        ("판 용수철의 드러난 곳을 손으로 누름(바닥이 받침, 틈이 0.3 클 때까지)", lp[0], LIM_P),
        ("지붕 끝을 누름", max(HOLD * (LID_X - x) / slab(AZ1 - AZ0, LID_T[0] + (LID_T[1] - LID_T[0]) * min(1.0, (LID_X - x) / (LID_X - ROOT - 1.0)), SKIN, WALL) for x in np.arange(ROOT, LID_X - 1.0, 1.0)), LIM_P),
        ("지붕을 받치는 가운데 기둥", HOLD * LID_X / slab(AZ1 - AZ0, 2 * ROOT, SKIN, WALL), LIM_P),
        ("추 막대 뿌리(옆으로)", kt * HOLD * (PEG_TOP - AZ1 - 2.0) / tube(PEG_R, 0.0), LIM_X),
        ("볼트 끝을 옆으로(너트까지)", HOLD * (BOLT_TOP - AY1) / (2 * BF * (2 * R_I) ** 2 / 6), LIM_P),
        ("볼트 끝을 앞뒤로(너트까지)", HOLD * (BOLT_TOP - AY1) / (2 * R_I * (2 * BF) ** 2 / 6), LIM_P),
        ("볼트(너트를 50 뉴턴으로 죌 때 당김)", P / (2 * BF * 2 * R_I * 0.9), LIM_P),
        ("나사산(너트를 50 뉴턴으로 죌 때 밀림을 당김으로 고침)", math.sqrt(3) * P / (arc * (PITCH / 2 + CREST) * turns), LIM_X),
        ("조임틀 바닥(너트를 50 뉴턴으로 죔, 조각이 안 맞은 만큼 휘는 것까지)", jb / slab(CZ1 - CZ0, jaw_h, SKIN, WALL) + 0.0, LIM_P),
        ("조임틀 다리를 앞으로", HOLD * a_ / 4 / slab(leg, CZ1 - CZ0), LIM_P),
        ("조임틀 다리를 옆으로", HOLD * (AY0 + 45.0) * 3 / 16 / slab(CZ1 - CZ0, leg, SKIN, WALL), LIM_P),
        ("조임틀 바닥을 앞으로", HOLD * b_ / (2 * slab(leg, CZ1 - CZ0)), LIM_P),
        ("조임틀 옆 꼬치(바닥을 앞으로)", Fs / 2 * (TL_IN - LEG_X + 1.5) / skw, LIM_SK),
        ("팔 왼쪽 꼬치(왼쪽 끝을 앞으로)", HOLD * (TU_IN + AXL + 1.5) / skw, LIM_SK),
        ("창 꼬치(팔 끝을 앞으로)", Rw * hw / 4 / skw, LIM_SK),
        ("멈추개 뿌리(팔 끝을 위나 아래로)", kt * Ru * ((AZ0 + AZ1) / 2 - Z_BASE) / zf, LIM_X),
        ("멈추개 뿌리(끝을 옆으로)", kt * HOLD * (ZG_A + CAP - Z_BASE) / zf, LIM_X),
        ("멈추개의 얇아지는 곳", kt * HOLD * (ZG_A + CAP - FOOT_Z) / zs, LIM_X),
        ("조임틀 꼬치 기둥 뿌리(끝을 옆으로)", kt * HOLD * (ZG_C + CAP - Z_BASE) / slab(16.0, TL_OUT - TL_IN, WALL, WALL), LIM_X),
        ("팔 왼쪽 꼬치 기둥 뿌리(끝을 옆으로)", kt * HOLD * (ZG_A + CAP - Z_BASE) / min(zmod_axis(shell(tower_plan()[2]), a) for a in (0.0, 90.0)), LIM_X),
        ("바퀴 손잡이의 가는 곳(옆으로)", kt * HOLD * (zw - WZP) / tube(KN, H_BORE), LIM_X),
        ("바퀴 손잡이의 굵은 뿌리(옆으로)", kt * HOLD * (zw - BZ1) / zk, LIM_X),
        ("바퀴 기둥 뿌리(손잡이를 옆으로)", kt * HOLD * (zw - Z_BASE) / tube(PA_R, P_BORE), LIM_X),
        ("바퀴 기둥의 가는 곳(손잡이를 옆으로)", kt * HOLD * (zw - Z_BASE - 5.0) / tube(PB_R, P_BORE), LIM_X),
        ("바퀴 기둥의 꼬치 구멍 자리(테를 앞으로)", pw / db[1] + pw * PB_R / 2 / db[0], LIM_X),
        ("바퀴 기둥의 꼬치(테를 앞으로)", pw / 2 * lever / 2 / skw, LIM_SK),
    ]


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


# ═════════════════ 손가락 끼임 ═════════════════
R_HAND = math.hypot(XP + W_OUT, YP)                   # 팔에서 손이 닿는 가장 먼 자리


@lru_cache(None)
def nip_bodies(e=0.0, drop=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽, 앞면 높이). e: 윤곽이 둘레로 통통한 양. drop: 너트를 푼 만큼 처진 조임틀"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    up = lambda g, d: affinity.translate(g, 0.0, d)                           # noqa: E731
    bar = lambda x, y, a, L: affinity.translate(affinity.rotate(box(-L / 2, -SKR, L / 2, SKR), a, origin=(0, 0)), x, y)      # noqa: E731
    nut = NUT_R
    B = {"바퀴": ("W", fat(circ(RW, n=180)), BZ1), "바퀴 통": ("W", fat(circ(HUB_W)), WZH), "바퀴 손잡이": ("W", fat(circ(8.4, (RK, 0.0)).intersection(circ(RW, n=180))), HTOP),
         "팔": ("A", fat(up(arm_plan(), SEAT_B)), AZ1), "조임틀": ("A", fat(up(clamp_plan(), -SEAT_C - drop)), CZ1), "추": ("A", fat(circ(W_OUT, (XP, YP + SEAT_B - W_IN + PEG_R))), PEG_TOP)}
    for nm, s in (("왼쪽 볼트와 너트", -1), ("오른쪽 볼트와 너트", 1)):
        B[nm] = ("A", fat(unary_union([box(s * XB - nut, AY1 + SEAT_B, s * XB + nut, AY1 + SEAT_B + NUT_H), box(s * XB - R_O, LEG_TOP - SEAT_C - drop, s * XB + R_O, BOLT_TOP - SEAT_C - drop)])), ZC + nut)
    t = tower_plan()
    for (nm, g, z), sk in zip((("조임틀 왼쪽 기둥", t[0], ZG_C), ("조임틀 오른쪽 기둥", t[1], ZG_C), ("팔 왼쪽 기둥", t[2], ZG_A)), BARS):
        B[nm] = ("fix", fat(g.union(bar(*SK_AT[sk][:2], 0.0, SK_G))), z + CAP)
    B["멈추개와 창 꼬치"] = ("fix", fat(unary_union([*foot_plan(), *(bar(*SK_AT[k][:2], 90.0, SK_W) for k in BARS[3:])])), ZG_A + CAP)
    B.update({"받침판": ("fix", fat(base_plan()), Z_BASE + 2.0), "바닥판": ("fix", box(-85.0, -120.0, 145.0, K.BASE_TOP - O[1]), 70.0),
              "바퀴 기둥": ("fix", fat(circ(PB_R).union(unary_union([bar(*pol(XW, XA_W + 90.0 * s), XA_W, SK_X) for s in (1, -1)]))), ZX_W + POST_UP)})
    return B


def _wheel_alone(names):
    """바퀴 손잡이가 낀 짝만 볼 때 건너뛸 짝(나머지 짝은 다른 길에서 봄)"""
    return {frozenset(q) for q in itertools.combinations(names, 2) if "바퀴 손잡이" not in q}


SWING = [-AM + 0.05 * i for i in range(int(2 * AM / 0.05) + 1)] + [AM]


@lru_cache(None)
def pinch_paths():
    """손으로 움직이는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 되풀이해 도는가, 바퀴 손잡이를 어떻게 보는가, 처진 양)]. 팔은 멈추개 C 에서 C′ 까지, 손은 팔에서 가장 먼 자리. 추와 팔의 무게도 손 힘에 더함.
    손잡이 "뺌": 바퀴 손잡이가 없다고 치고(가리는 것이 줄어 더 엄함) 나머지 모든 짝. "만": 바퀴 손잡이가 낀 짝만"""
    W = lambda a: (a * DEG, (0.0, 0.0))                                       # noqa: E731
    out, more = [], 1 + loads(W_N, 0.0, 1.1)[0] / (HAND * R_HAND)
    tr = [R_HAND * abs(b - a) * DEG * more for a, b in zip(SWING, SWING[1:])] + [0.0]
    for d in (0.0, LOOSE):
        out.append((f"팔을 올리고 내림(조임틀이 {d:g} mm 처짐)", [{"W": W(0.0), "A": W(a), "fix": W(0.0)} for a in SWING], tr, False, "뺌", d))
        for wa in range(0, 360, 45):
            out.append((f"바퀴 손잡이가 {wa}도에 있을 때 팔을 올리고 내림(조임틀이 {d:g} mm 처짐)", [{"W": W(wa), "A": W(a), "fix": W(0.0)} for a in SWING], tr, False, "만", d))
    for a in (-AM, 0.0, AM):
        out.append((f"팔이 {a:.1f}도일 때 바퀴를 한 바퀴", [{"W": W(0.5 * k), "A": W(a), "fix": W(0.0)} for k in range(720)], [RK * 0.5 * DEG] * 720, True, "만", 0.0))
    out.append(("둥근 바퀴를 120도(둥글어서 어느 120도나 같음)", [{"W": W(0.5 * k), "A": W(0.0), "fix": W(0.0)} for k in range(241)], [RW * 0.5 * DEG] * 241, False, "뺌", 0.0))
    return out


PLAY_Z = 0.4                                          # 팔·조임틀·너트·추가 앞 꼬치에 닿을 때까지 앞으로 나올 수 있는 양(실제 입체로는 keep_report 가 잼)
PARTS_OF = {"바퀴": ("바퀴",), "바퀴 통": ("바퀴",), "바퀴 손잡이": ("바퀴",), "팔": ("팔",), "조임틀": ("조임틀",), "추": ("추 1", "추 2", "팔"), "왼쪽 볼트와 너트": ("조임틀", "왼쪽 너트"), "오른쪽 볼트와 너트": ("조임틀", "오른쪽 너트"),
            "조임틀 왼쪽 기둥": ("받침판", BARS[0]), "조임틀 오른쪽 기둥": ("받침판", BARS[1]), "팔 왼쪽 기둥": ("받침판", BARS[2]), "멈추개와 창 꼬치": ("받침판", *BARS[3:]), "받침판": ("받침판",), "바닥판": ("바닥판",), "바퀴 기둥": ("받침판", "바퀴 기둥 꼬치")}


@lru_cache(4)
def _still(drop):
    """실제 입체(바퀴 축이 원점, 팔도 바퀴도 0도): 이름 → (함께 움직이는 무리, 입체). 자세는 손가락을 거꾸로 돌려 맞춤"""
    m = {k: ("W" if k == "바퀴" else "A", v.translate((-O[0], -O[1], 0.0))) for k, v in movers(0.0, 0.0, drop).items()}
    m.update({k: ("fix", v.translate((-O[0], -O[1], 0.0))) for k, v in statics().items() if "받침판 꼬치" not in k and k != "뒤판"})
    return m


@lru_cache(None)
def _finger(d):
    """앞에서 들어온 손가락(둥근 끝의 가운데가 원점, 지름 d)"""
    return mf.Manifold.sphere(d / 2, 32) + _cyl(d / 2, 0.0, 80.0, n=32)


def held(pair, al, wa, drop, c, d, e=0.0):
    """지름 d 로 눌린 손가락이 평면 자리 c 에서 앞에서부터 들어갈 수 있는 데까지 들어갔을 때, 실제 입체의 두 몸에 함께 닿는가(팔이 앞으로 가장 나온 때와 안 나온 때. 0.3 mm 까지는 닿은 것으로 봄).
    손가락의 옆면은 앞으로 길게 뻗어 있어, 가장 깊이 들어간 때 닿지 않으면 덜 들어간 때에도 안 닿음"""
    slim = round(d - 1.2 - 2 * abs(e), 2)
    for dz in (0.0, PLAY_Z + 0.3):
        near = {}
        for k, (g, m) in _still(drop).items():
            a = {"A": al, "W": wa}.get(g, 0.0)
            x, y = pol(math.hypot(*c), math.degrees(math.atan2(c[1], c[0])) - a)
            w = dz if g == "A" else 0.0
            b = m.bounding_box()
            if b[0] - d <= x <= b[3] + d and b[1] - d <= y <= b[4] + d:
                near[k] = (m, x, y, w)
        A, B = ([near[k] for k in PARTS_OF[q] if k in near] for q in pair)
        if not A or not B:
            continue
        put = lambda q, r, z: _finger(r).translate((q[1], q[2], z - q[3]))      # noqa: E731
        lo, hi = d / 2, 72.0                                                     # 앞에서 들어가다 처음 막히는 깊이
        for _ in range(8):
            z = (lo + hi) / 2
            lo, hi = (z, hi) if any(hit(put(q, slim, z), q[0]) > 0.5 for q in near.values()) else (lo, z)
        if hi > 70.0:
            continue
        if all(min(float(put(q, d, hi).min_gap(q[0], 2.0)) for q in P) <= 0.6 + abs(e) for P in (A, B)):
            return True
    return False


def pinch(k, e=0.0, step=0.5):
    """공통 셈을 앞면 높이가 막아 준다고 봐주지 않고(cover=False) 봄. ROOM_FROM 을 넘는 자리는 실제 입체에서 눌린 손가락이 두 몸에 함께 닿을 수 있는지 재고, 못 닿으면 뺌. 다른 예외 없음(다른 몸이 먼저 누른 자리도, 벌어진 각이 큰 자리도 안 뺌). 지름 16(12 까지)과 가는 손가락 지름 10(7.5 까지)을 함께. 돌려줌 (길 이름, 둘씩 {짝: (힘, 벌어진 각, 점)}, 그렇게 뺀 자리의 (수, 가장 센 힘) 둘)"""
    nm, ps, tr, cyc, how, drop = pinch_paths()[k]
    B, out, memo, t, gone = dict(nip_bodies(e, drop)), [], {}, np.array(tr), [[0, 0.0], [0, 0.0]]
    if how == "뺌":
        del B["바퀴 손잡이"]
    for w, kw in enumerate(({}, dict(fing=10.0, squeeze=7.5))):
        def room(pair, F, back, cen, w=w, d=kw.get("squeeze", SQUEEZE)):
            for i in range(0, min(len(back), 9), 2):                              # back[0] 이 가장 눌린 자세
                p = ps[int(back[i])]
                wa = p["W"][0] / DEG if how == "만" else round(math.degrees(math.atan2(cen[i][1], cen[i][0])) / 30) * 30 + 180.0      # 손잡이를 뺀 길에서는 손잡이를 손가락 반대쪽으로 치움
                if held(tuple(pair), round(p["A"][0] / DEG, 3), round(wa, 3), drop, tuple(np.round(cen[i], 2)), d, e):
                    return True
            gone[w][0] += 1
            gone[w][1] = max(gone[w][1], F)
            return False
        q = pinch_ref(B, lambda gr, i: ps[i][gr], len(ps), lambda a, b: t, step=step, cyclic=cyc, skip=_wheel_alone(B) if how == "만" else (), first=False, open_max=180.0, cover=False, memo=memo, room=room, **kw)      # noqa: B023
        out.append({i: (v["F"], v["ang"], v["pt"]) for i, v in q.items()})
    return nm, out, gone


N_PATH = 22


def pinch_part(ks, e=0.0):
    return [pinch(k, e) for k in ks]


# ═════════════════ 입체로 보는 검사 ═════════════════
AL_IN = AM - 0.02                                     # 멈추개에 닿기 바로 앞(닿은 채로는 겹침이 0 이 아니라 셈 오차가 나와서)


def _over():
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수)"""
    st, worst, who = statics(), 0.0, ""
    ps = [(a, 40.0 * i, 0.0) for i, a in enumerate(np.linspace(-AL_IN, AL_IN, 9))] + [(a, 0.0, d) for a in (-AL_IN, 0.0) for d in (0.3, 0.9, 1.5, LOOSE)]
    for a, b in itertools.combinations(st, 2):
        v = hit(st[a], st[b]) if {a, b} != {"뒤판", "바닥판"} else 0.0
        if v > worst:
            worst, who = v, f"{a}~{b}"
    for p in ps:
        m = movers(*p)
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(팔 {p[0]:.1f}도, 처짐 {p[2]:g})"
    return worst, who, len(ps)


def touch_solid():
    """입체로 본 움직임: (C 와 C′ 에 닿는 팔의 각, 너트를 푼 조임틀과 바퀴의 틈, 죈 조임틀을 0.1 mm 더 올리면 바퀴와 겹치는 부피, 팔을 0.1 mm 내리면 바퀴와 겹치는 부피)"""
    b, w, g = base_local(), wheel_local(), group()
    def first(sg):
        lo, hi = 0.0, 4.0
        for _ in range(14):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if hit(g["팔"].rotate((0.0, 0.0, sg * m)), b) > 1e-4 else (m, hi)
        return lo
    return first(-1), first(1), float(group(LOOSE)["조임틀"].min_gap(w, 9.0)), hit(g["조임틀"].translate((0, 0.1, 0)), w), hit(g["팔"].translate((0, -0.1, 0)), w)


def keep_report():
    """앞으로 당길 때 부품마다 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, out = statics(), {}
    for al in (-AL_IN, 0.0, AL_IN):
        for dr in (0.0, LOOSE):
            d = movers(al, WANG, dr)
            for nm, oth in (("바퀴", ["바퀴 기둥 꼬치"]), ("팔(왼쪽)", BARS[2:3]), ("팔(오른쪽)", BARS[3:]), ("조임틀(왼쪽)", BARS[:1]), ("조임틀(오른쪽)", BARS[1:2])):
                z, v = _first(d[nm.split("(")[0]], [st[k] for k in oth])
                a, b = out.get(nm, (0.0, 1e9))
                out[nm] = (max(a, z), min(b, v))
    for k in ("바퀴 기둥 꼬치", *BARS):
        out[k + "를 앞으로"] = _first(st[k], [st["받침판"]])
    return out


TILT = min(2 * CLR / (WZH - BZ0), 0.4 / (18.0 + R_FR * 0.45)) / DEG


def tilt_gaps():
    """바퀴를 틈만큼 여덟 방향으로 기울였을 때 이웃과의 가장 가까운 거리와 짝(너트를 풀었을 때). 늘 닿아 있는 짝(제 기둥과 꼬치, 위에 얹힌 블록)은 뺌"""
    st, best = statics(), (9e9, "")
    for wa in (0.0, 90.0, 180.0, 270.0):
        d = movers(0.0, wa, LOOSE)
        for az in range(0, 360, 45):
            t = tilt_solid(d["바퀴"], TILT, az, (*O, (BZ0 + WZH) / 2)) - _cyl(18.3, 0.0, 90.0, *O)
            for o in ("받침판", "뒤판", "바닥판", "조임틀", *BARS):
                v = float(t.min_gap(d.get(o) or st[o], 6.0))
                best = min(best, (v, f"바퀴~{o}"))
    return best


def room():
    """같은 높이에서 스치는 짝의 옆 틈(팔이 기우는 동안의 최소): 두 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    arm, cl = affinity.translate(arm_plan(), 0.0, SEAT_B), affinity.translate(clamp_plan(), 0.0, -SEAT_C)
    t = tower_plan()
    leg = affinity.translate(box(-LEG_X, 0, LEG_X, LEG_TOP).difference(box(-R_IN, -1, R_IN, 99)), 0.0, -SEAT_C)
    turn = lambda g, a: affinity.rotate(g, a, origin=(0, 0))                  # noqa: E731
    A = (-AM, 0.0, AM)
    out = {"조임틀 다리와 바퀴": frame_plan().distance(circ(RW)), "볼트와 팔의 구멍": HX - R_O, "볼트와 너트의 나사 옆면": THR, "다리 끝과 팔 아랫면": leg.distance(arm), "판 용수철 끝의 틈": 1.5,
           "조임틀과 두 기둥": min(turn(cl, a).distance(q) for a in A for q in t[:2]), "팔과 왼쪽 기둥": min(turn(arm, a).distance(t[2]) for a in A),
           "왼쪽 너트와 기둥": min(turn(box(-XB - NUT_R, AY1 + SEAT_B, -XB + NUT_R, AY1 + SEAT_B + NUT_H), a).distance(t[2]) for a in A), "오른쪽 너트와 위 멈추개": min(turn(box(XB - NUT_R, AY1 + SEAT_B, XB + NUT_R, AY1 + SEAT_B + NUT_H), a).distance(foot_plan()[1]) for a in A),
           "추 구멍과 막대 끝의 턱": W_IN - PEG_LIP, "추와 멈추개": min(turn(circ(W_OUT, (XP, YP + SEAT_B - W_IN + PEG_R)), a).distance(q) for a in A for q in stop_plan())}
    return {k: float(v) for k, v in out.items()}


def seen():
    """앞에서 곧게 볼 때 안 가린 몫의 최소: 조임틀, 블록이 달린 팔, 바퀴와 조각이 맞닿는 줄"""
    st, out = statics(), [1.0, 1.0, 1.0]
    fix = unary_union([K.D.man_plan(st[k]) for k in ("바퀴 기둥 꼬치", *BARS)] + [on_o(g) for g in (*tower_plan(), *stop_plan())])
    line = circ(RW + 1.5).difference(circ(RW - 1.5)).intersection(unary_union([sector(202.0, 338.0), sector(90.0 - BLK, 90.0 + BLK)]))
    arm = affinity.translate(arm_plan(), 0.0, SEAT_B)
    for al in (-AM, 0.0, AM):
        for wa in range(0, 360, 30):
            tp = unary_union([fix, on_o(circ(9.0, pol(RK, wa)))])
            ring_ = on_o(affinity.rotate(circ(W_OUT, (XP, YP)), al, origin=(0, 0)))
            for i, (g, top) in enumerate(((clamp_plan(), unary_union([tp, on_o(affinity.rotate(arm, al, origin=(0, 0)))])), (arm, tp.union(ring_)), (line, tp))):
                g = on_o(affinity.rotate(g, al, origin=(0, 0)))
                out[i] = min(out[i], 1 - top.intersection(g).area / g.area)
    return tuple(out)


def finger_gap():
    """(바퀴 손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리와 그 부품, 손가락과 한 몸인 통 앞면까지, 너트를 앞쪽에서 쥔 손가락과 다른 것 사이)"""
    best, who = 99.0, ""
    for al, was in ((-AL_IN, range(0, 360, 15)), (AL_IN, range(0, 360, 15))):
        oth = {k: q for k, q in ((k, m.trim_by_plane((0.0, 0.0, 1.0), HTOP - FING_L - 20.0)) for k, m in {**statics(), **movers(al)}.items() if k != "바퀴") if not q.is_empty()}
        for wa in was:
            q = pol(RK, wa, O)
            fz = unary_union([circ(FING_D / 2, pol(KN + FING_D / 2, a, q), 16) for a in range(0, 360, 15)])
            fz = K.prism(big(fz).difference(circ(KN + 0.05, q)), HTOP - FING_L, HTOP)
            for k, m in oth.items():
                g = float(fz.min_gap(m, 20.0))
                if g < best and g < 19.9:
                    best, who = g, k
    r, nut = NUT_R, 99.0
    for x in (-XB, XB):
        f = K.prism(circ(r + FING_D).difference(circ(r + 0.05)).intersection(box(-40, -40, 40, 0)), 1.0, NUT_H)      # 세우면 앞쪽(z 가 큰 쪽) 절반
        f = on_o(upright(f, x, AY1 + SEAT_B))
        nut = min([nut] + [float(f.min_gap(m, 20.0)) for k, m in statics().items()])
    return best, who, HTOP - FING_L - WZH, nut


def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(0.0, WANG, LOOSE), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h=1.0: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    out.append(("팔을 바퀴 위에", slide(mv["팔"], [mv["바퀴"]], (0.0, 1.0, 0.0), 60.0)))
    out.append(("조임틀을 아래에서", slide(mv["조임틀"], [mv["바퀴"], mv["팔"]], (0.0, -1.0, 0.0), 60.0)))
    cur, fw = [st["뒤판"], st["바닥판"]], (0.0, 0.0, 1.0)
    trio = ("바퀴", "팔", "조임틀", "왼쪽 너트", "오른쪽 너트")
    todo = [("받침판", [st["받침판"]], fw, 30.0)] + [(f"받침판 꼬치 {h}", [st[f"받침판 꼬치 {h}"]], fw, 20.0) for h in H_B] + [("바퀴와 팔과 조임틀 묶음", [mv[k] for k in trio], fw, 45.0), ("바퀴 기둥 꼬치", [st["바퀴 기둥 꼬치"]], (*pol(1.0, XA_W), 0.0), 60.0)]
    todo += [(k, [st[k]], d, L_) for k, d, L_ in zip(BARS, ((-1.0, 0.0, 0.0), (1.0, 0.0, 0.0), (-1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 1.0, 0.0)), (35.0, 35.0, 35.0, 60.0, 60.0))]
    todo += [(f"추 {i + 1}", [mv[f"추 {i + 1}"].translate((0.0, W_IN - PEG_R, 0.0))], fw, 30.0) for i in range(W_N)]
    for nm, ms, d, L_ in todo:
        out.append((nm, max(slide(m, cur, d, L_) for m in ms)))
        cur += [mv[nm]] if nm in mv else ms
    return out


def extent():
    b = [m.bounding_box() for al in (-AL_IN, AL_IN) for dr in (0.0, LOOSE) for m in (*(v for k, v in statics().items() if k == "받침판" or "꼬치" in k), *movers(al, WANG, dr).values())]
    return min(q[0] for q in b), max(q[3] for q in b), min(q[1] for q in b), max(q[4] for q in b)


# ═════════════════ 꼬치 뽑힘 ═════════════════
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 손잡이 끝, 바퀴 테, 팔과 조임틀, 꼬치 기둥과 멈추개에 걸릴 때 받침판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array(Q_B)
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    pts = {"바퀴 손잡이 끝": [(*pol(RK, 15.0 * k), HTOP) for k in range(24)], "바퀴 테": [(*pol(RW, 15.0 * k), BZ1) for k in range(24)],
           "팔 끝과 추 막대": [(XP, YP, PEG_TOP), (XP + R_END, YP, AZ1), (XP, YP - R_END, AZ1), (XP, YP + R_END, AZ1)], "팔 왼쪽 끝": [(AXL, YP, AZ1), (AXL, AY1, AZ1)], "너트와 볼트": [(s * XB, BOLT_TOP, ZC + NUT_R) for s in (1, -1)],
           "조임틀": [(x, y, CZ1) for x, y in frame_plan().convex_hull.simplify(1.0).exterior.coords], "꼬치 기둥과 멈추개": [(x, y, z + CAP) for g, z in zip((*tower_plan(), *stop_plan()), (ZG_C, ZG_C, ZG_A, ZG_A, ZG_A)) for x, y in g.exterior.coords]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_local()))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))
clamp_make = lru_cache(None)(lambda: _flat(clamp_local()))
nut_make = lru_cache(None)(lambda: _flat(nut_local()))
weight_make = lru_cache(None)(lambda: _flat(weight_local()))

PARTS = [
    dict(file="244-base.stl", label="받침판(기둥과 두 멈추개, 꼬치 기둥이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="244-wheel.stl", label="바퀴(손잡이가 한 몸)", count=1, make=wheel_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="244-arm.stl", label="팔(오목한 블록과 판 용수철, 지붕, 추 막대가 한 몸)", count=1, make=arm_make, pose="평평한 뒷면을 바닥에 놓고 추 막대가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="244-clamp.stl", label="조임틀(조각 다섯과 두 볼트가 한 몸)", count=1, make=clamp_make, pose="평평한 뒷면을 바닥에 놓고 눕혀서 뽑아요(서포트 없이)"),
    dict(file="244-nut.stl", label="너트", count=2, make=nut_make, pose="평평한 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="244-weight.stl", label="추", count=W_N, make=weight_make, pose="홈이 파인 면이 위로 오게 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_W, count=1, use="창 꼬치(두 멈추개를 위아래로 이어 팔이 앞으로 못 나오게 막아요)", at=["멈추개"]),
    dict(len=SK_G, count=3, use="옆 꼬치(조임틀의 두 다리와 팔의 왼쪽 끝이 앞으로 못 나오게 막아요)", at=["꼬치 기둥"] * 3),
    dict(len=SK_X, count=2, use="기둥 꼬치(기둥 끝을 나란히 가로질러 바퀴가 못 나오게 막아요)", at=["바퀴 기둥"] * 2),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], (99.0, 0.0), 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, (K.min_wall(sl) or 99.0, z))
            z += 0.5
        out[p["file"]] = w
    return out


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
G_TXT = 12                                             # 추 하나의 무게(g). 검사에서 셈과 견줌

GUIDE = dict(
    principle="동력계는 도는 바퀴가 얼마나 세게 돌리는지 재는 장치예요. 팔에 달린 블록은 바퀴 위에 얹혀 있고, 조임틀은 바퀴를 아래에서 감싸요. 너트를 죄면 얇은 판 용수철이 휘면서 블록과 조임틀이 바퀴를 살짝 조여요. "
              "바퀴를 돌리면 바퀴와 블록 사이에 마찰이 생겨요. 마찰은 두 면이 미끄러지지 않게 붙잡는 힘이에요. 마찰은 팔도 바퀴와 같은 쪽으로 돌리려 해요. 팔 끝의 추는 팔을 반대쪽으로 내리려 해요. "
              "두 돌림힘이 같아지면 팔이 두 멈추개 사이에 떠요. 돌림힘은 물체를 돌리려는 힘의 세기예요. 이때 추가 만드는 돌림힘을 알면 바퀴의 돌림힘도 알 수 있어요. 추의 무게와, 바퀴 축에서 추까지의 거리를 곱하면 돼요. "
              "여기에 바퀴가 도는 빠르기까지 재면 기계가 내는 힘의 크기(동력)를 구할 수 있어요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 가운데 기둥이 앞을 보고, 두 멈추개가 오른쪽 위에 와야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        "책상 위에서 팔의 오목한 블록을 바퀴 위에 얹어요. 바퀴 손잡이와 추 막대가 모두 앞을 봐야 해요. 조임틀을 아래에서 올려 두 볼트를 팔의 구멍에 끼워요. 볼트 끝에 너트를 하나씩 돌려 끼워요. 위에서 볼 때 시계 방향으로 돌리면 죄어져요. 볼트 끝이 너트 위로 조금 나올 때까지만 돌려요.",
        f"뒤판을 책상에 눕혀요. 바퀴와 팔과 조임틀을 함께 들고 바퀴 구멍을 기둥에 끼워요. 팔은 두 멈추개 사이로 들어가야 해요. {SK_X} mm 꼬치 2개를 기둥 끝의 나란한 두 구멍에 밀어 넣어요. 양쪽으로 똑같이 나오게 해요.",
        f"{SK_G} mm 꼬치 3개를 꼬치 기둥 셋의 구멍에 바깥쪽에서 밀어 넣어요. 끝이 조임틀과 팔의 앞을 가로질러야 해요. {SK_W} mm 꼬치 1개는 두 멈추개의 구멍에 위에서 끝까지 내려 꽂아요. 팔이 꼬치 뒤에 있어야 해요. 뒤판을 다시 세워요.",
        f"추 한 개를 팔 끝의 막대에 걸어요. 추 하나는 {G_TXT} g쯤이에요. 막대 끝의 턱을 넘겨 걸면 저절로 안 빠져요. 두 너트를 풀어 조임틀이 바퀴에서 떨어지게 해요. 팔이 아래 멈추개에 내려앉아요. 추를 하나도 안 걸면 팔이 안 내려올 수도 있어요.",
        "바퀴 손잡이를 쥐고 시계 반대 방향으로 천천히 돌려요. 팔은 아래 멈추개에 그대로 있어요.",
        "계속 돌리면서 다른 손으로 왼쪽 너트를 조금씩 죄어요. 팔이 아래 멈추개에서 떠오르면 멈춰요. 위 멈추개에 붙으면 너트를 조금 풀어요. 두 멈추개 사이에 뜨면 추의 돌림힘과 바퀴의 돌림힘이 같은 거예요. 이때 너트의 깊은 홈이 어디를 보는지 기억해요. 바퀴와 팔 사이에는 손가락을 넣지 않아요.",
        "추를 한 개 더 걸어요. 팔이 다시 내려앉아요. 바퀴를 돌리면서 왼쪽 너트를 더 죄어 팔을 다시 띄워요. 깊은 홈이 얼마나 더 돌아갔는지 봐요. 너트 둘레의 얕은 홈 사이를 한 칸으로 세면 편해요. 더 돌아간 만큼 바퀴를 더 세게 조인 거예요. 다 쓴 다음에는 두 너트를 풀어 두어요. 판 용수철을 오래 휜 채 두면 휜 모양으로 굳어요.",
    ],
    ask=["추를 하나 빼면 팔은 어느 쪽으로 움직이나요? 다시 균형을 맞추려면 너트를 죄어야 할까요, 풀어야 할까요?",
         "바퀴를 시계 방향으로 돌리면 팔은 어떻게 되나요? 이때도 힘을 잴 수 있을까요?"],
    simplify=[],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "팔의 판 용수철과 조임틀에는 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. 채움을 바꾸면 추의 무게도 달라져요. "
         "바퀴 둘레와 블록에는 기름이나 풀을 바르지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


def _simplify():
    return [
        f"팔이 바퀴 위에 얹히고, 너트를 죄면 떠올라 두 멈추개 사이에 서는 움직임은 3D 설계 그대로예요. 너트를 풀었을 때 팔이 {TILT0:g}도 처지는 것도 같아요.",
        f"바퀴 반지름은 {R0:g} mm에서 {RW:g} mm로 키웠어요. 손잡이를 달고 손으로 돌리려는 것이에요. 바퀴를 돌리는 기계 대신 손으로 돌려요.",
        f"바퀴 축에서 추까지의 거리는 {HX0:g} mm에서 {XP:g} mm로, 멈추개까지는 {STOP0:g} mm에서 {XS:g} mm로 줄였어요. 뒤판 안에 들어가게 한 것이에요.",
        "3D 설계에서는 팔 끝의 고리에 접시를 줄로 매달고 추를 올려요. 여기서는 고리 모양 추를 팔 끝의 막대에 바로 걸어요.",
        f"3D 설계에서는 휘는 띠에 나무 조각 다섯 개가 붙어 있어요. 여기서는 조각 다섯 개가 달린 단단한 틀 하나로 만들었어요. 조각들이 바퀴를 감싸는 각은 {SHOE0[1] - SHOE0[0]:.0f}도에서 {PITCH_T * 4 + TOOTH:.0f}도로 줄었어요.",
        f"띠가 휘는 일은 팔 위의 얇은 판 용수철이 대신해요. 두께는 가운데 쪽이 {LEAF_T:.1f} mm, 끝이 {LEAF_E:.1f} mm예요. 이 판이 있어서 너트를 죌 때 조이는 힘이 천천히 세져요. 3D 설계에서는 너트를 두 바퀴 돌리지만, 여기서는 한 바퀴를 넘지 않아요.",
        f"블록이 바퀴를 덮는 각은 위에서 양쪽으로 {BLK0:.0f}도씩이던 것을 {BLK:g}도씩으로 줄였어요. 너트를 풀었을 때 팔이 잘 내려오게 하려는 것이에요.",
        "판 용수철 위의 지붕은 책의 그림에 없어요. 얇은 판의 가운데를 손으로 눌러 부러뜨리지 않게 덮은 것이에요.",
        "책에서는 나사를 죄면서 추도 더해 균형을 맞춰요. 3D 설계에서는 추를 그대로 두고 너트만 죄어요. 여기서도 너트를 죄어 맞추고, 추는 한 개와 두 개를 견주어 봐요.",
        "책의 그림에 없는 꼬치 기둥 셋과 멈추개의 꼬치는 팔과 조임틀이 앞으로 빠지지 않게 막아요.",
        "팔은 저울처럼 한 자리에 가만히 있지는 않아요. 추를 건 자리가 바퀴 축보다 높아서, 두 멈추개 사이를 천천히 오르내려요. 3D 설계도 추를 건 자리가 축보다 높아요.",
    ]


GUIDE["simplify"] = _simplify()


# ═════════════════ 검사 ═════════════════
PIN_KS = (tuple(range(0, 9)), tuple(range(9, 18)), tuple(range(18, 22)))
JOBS = tuple(f"pinch_part({ks}, {e})" for ks in PIN_KS for e in (0.0, 0.3, -0.3)) + ("_over()", "tilt_gaps()", "finger_gap()", "assembly_path()", "(keep_report(), touch_solid(), seen(), balance_table(), leaf_press(), anywhere())")


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:      # 한 번에 둘씩(환경 변수로만 늘림)
        procs = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env), JOBS))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: pickle.loads(q.stdout) for j, q in zip(JOBS, procs)}


NUT_STEP, NUT_TYP = 1.0, 4.5                                         # 추 하나에 해당하는 너트 모서리의 움직임(mm)이 적어도 이만큼(가장 예민할 때, 보통 때)은 돼야 손으로 맞추고 눈에 보임


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t.replace("-", "빼기 ")))      # noqa: E731
    keep, touch, sn, bt, lp, aw = J[JOBS[-1]]
    x0, x1, y0, y1 = extent()
    m = masses()
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        f"받침판 꼬치 {'·'.join(H_B)}. 바퀴 축은 가로 {O[0]:g}, 세로 {O[1]:g} mm(받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨). 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    add("원본과 같은 움직임: 너트를 풀면 팔이 2.188도 처져 아래 멈추개에 닿고, 죄면 두 멈추개 사이 수평에 뜸(실제 입체로 확인)", abs(touch[0] - TILT0) < 0.02 and abs(touch[1] - TILT0) < 0.02 and touch[2] > 0.6 and min(touch[3:]) > 0.1,
        f"팔 입체가 아래 멈추개에 닿는 각 {touch[0]:.3f}도, 위 멈추개에 닿는 각 {touch[1]:.3f}도(원본에서 처지는 각 {TILT0}도). 너트를 {LOOSE:g} mm 풀면 조임 조각과 바퀴의 틈 {touch[2]:.2f} mm, 죈 자리에서 0.1 mm 만 더 다가가도 조임틀은 {touch[3]:.1f}, 블록은 {touch[4]:.1f} 세제곱 mm 겹침(붙어 있다는 뜻)")
    lo = lambda i: min((v[i], k) for k, v in bt.items())                       # noqa: E731
    hi = lambda i: max((v[i], k) for k, v in bt.items())                       # noqa: E731
    say_ = lambda q: f"{q[0]:.2f}(마찰 {q[1][0]}, {q[1][1]}, 굳기 {q[1][2]:g}, 추 {q[1][4]}개)"      # noqa: E731
    L_ = [loads(n) for n in range(W_N + 1)]
    ln, l0 = lo(3), min(loads(0)[0] / (RW * max(grip(u, 0.0), grip(u, BLK)) * sum(loads(0)[1:])) for u in MU)
    add("너트를 풀면 팔이 아래 멈추개로 내려옴: 추 1~2개의 돌림힘이 블록 마찰의 1.1배 이상(마찰 0.2~0.77)", ln[0] >= 1.1,
        f"가장 나쁠 때 {say_(ln)}. 참고: 추가 없으면 마찰 0.77 에서 {l0:.2f}배라 안 내려올 수도 있음. 추 0·1·2개의 돌림힘 " + "·".join(f"{q[0]:.1f}" for q in L_) + " 뉴턴밀리미터. 블록이 한가운데만 닿거나 두 끝만 닿는 경우, 무게가 10퍼센트 다른 경우까지")
    jl, lf, tl, th = lo(0), hi(1), lo(2), hi(2)
    add("조임 블록이 바퀴를 잡아 팔이 들리고 추와 균형을 이룸: 마찰 0.2~0.77 모두에서 두 돌림힘이 같아지는 너트 자리가 있고, 그때 조임 조각이 바퀴를 누르며, 판 용수철의 틈(0.3 작게 뽑힌 것)이 아직 안 닫힘", len(bt) == 864 and jl[0] > 0 and lf[0] <= SLIT_B - 0.3 and tl[0] > 0,
        f"마찰 넷, 닿는 꼴 넷, 굳기 셋(늘 휘어 30퍼센트 늘어진 것까지), 판 두께 셋, 추 1~2개, 무게 셋을 섞은 {len(bt)}가지. 조각이 누르는 힘은 가장 작을 때 {say_(jl)} 뉴턴, 판이 휜 양은 가장 클 때 {say_(lf)} mm(쓸 수 있는 {SLIT_B - 0.3:.2f}). 처음 닿은 뒤 너트 하나로 죄는 각 {tl[0]:.0f}~{th[0]:.0f}도. 너트를 더 죄면 마찰이 추를 이겨 위 멈추개로 올라가고, 풀면 내려옴")
    fl = min((full_turn(u, s, E, d, k), u, s) for u in MU for s in SPOTS for E in STIFFS.values() for d in (-0.1, 0.0, 0.1) for k in (0.9, 1.0, 1.1))
    add("너트를 더 죄면 추를 다 걸어도 팔이 위로 들림(판 용수철의 틈이 닫히기 전에)", fl[0] > 1.0, f"가장 약할 때 마찰의 돌림힘이 추의 {fl[0]:.2f}배(마찰 {fl[1]}, {fl[2]}). 틈이 닫힌 뒤에는 더 빨리 세짐")
    add("닿는 자리를 가리지 않고 다시 풀어도 같음: 블록과 조각의 어디가 어떻게 닿든, 축이 0.8 mm 비켜나도 너트를 풀면 내려오고(1.1배) 죄면 들리며(1.0배), 무게 중심이 블록의 앞뒤 폭 안에 있어 팔이 앞으로 안 넘어짐", aw[0] >= 1.1 and aw[1] > 1.0 and AZ0 + 2.0 < aw[2] < AZ1 - 2.0,
        f"추 1개의 돌림힘이 가장 큰 마찰의 {aw[0]:.2f}배, 판 용수철의 틈이 닫히기 전 가장 작은 마찰이 추 {W_N}개의 {aw[1]:.2f}배. 무게 중심은 뒤판에서 {aw[2]:.1f} mm(블록은 {AZ0:g}~{AZ1:g})")
    dg, ty = lo(4), balance(0.35, "한가운데만", 2700.0, 0.0, 2)[4]
    edge, edge2 = dg[0] * DEG * NUT_R, ty * DEG * NUT_R
    add(f"추 하나의 차이가 너트에서 보임: 너트 둘레가 가장 예민할 때도 {NUT_STEP:g} mm, 보통 때 {NUT_TYP:g} mm 넘게 움직임", edge >= NUT_STEP and edge2 >= NUT_TYP, f"가장 예민할 때 {dg[0]:.1f}도, 둘레 {edge:.2f} mm(마찰 {dg[1][0]}, 굳기 {dg[1][2]:g}), 보통(마찰 0.35, 굳기 2700) {ty:.0f}도, 둘레 {edge2:.1f} mm, 가장 무딜 때 {hi(4)[0]:.0f}도. 너트 둘레의 홈은 {360 // NUT_N}도마다 하나. 이 한계는 스스로 정한 값")
    a, b = loads(W_N, AM)[0], loads(W_N, -AM)[0]
    lead = PITCH / (math.pi * (R_O + R_I + THR))
    add("너트가 저절로 안 풀림: 나사의 비탈보다 마찰이 큼(마찰 0.2 에서도)", 0.2 / math.cos(45 * DEG) > lead, f"비탈 {lead:.3f}, 마찰 0.2 를 45도 옆면에서 본 값 {0.2 / math.cos(45 * DEG):.3f}. 참고: 팔이 위로 갈수록 추의 돌림힘이 조금씩 줄어({b:.1f} 에서 {a:.1f}) 균형이 한 자리에 멎지 않고 두 멈추개 사이를 천천히 오르내림. 원본도 추를 건 자리가 축보다 위라 같음")
    hf = {(u, s): hand_force(1.0, 0, u, s) for u in MU for s in SLANT}
    h2 = max(hand_force(0.0, W_N, u, s) for u in MU for s in SLANT)
    add("바퀴를 돌리는 손 힘: 팔 끝에 1 뉴턴 짐을 걸고 마찰 0.5 일 때 6.67 뉴턴 아래(비스듬히 밀어도), 마찰 0.77 에서도 9.09 뉴턴 아래", max(v for (u, _), v in hf.items() if u == 0.5) <= HAND / 1.5 and max(hf.values()) <= HAND / 1.1,
        ", ".join(f"마찰 {u} {max(hf[u, s] for s in SLANT):.2f}" for u in MU) + f" 뉴턴. 추 {W_N}개로 균형을 맞춘 때는 {h2:.2f} 뉴턴까지. 균형에서는 바퀴의 돌림힘이 추의 돌림힘과 같음")
    lk = locks()
    add(f"바퀴가 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 윤곽이 0.3 크거나 작을 때까지의 최솟값")
    add("학생 글에 적은 추 무게가 셈과 같음", abs(m["추"][0] - G_TXT) < 0.6, ", ".join(f"{k} {v[0]:.1f}" for k, v in m.items()) + " g(벽 4겹, 속 15퍼센트)")
    rm = room()
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, "팔이 기우는 동안 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    ro = R_O - (R_I + THR) - 0.6
    add("너트가 볼트에서 안 벗겨짐: 볼트가 0.3 가늘고 너트 구멍이 0.3 커도 나사산이 걸림", ro > 0.3, f"걸리는 깊이 {ro:.2f} mm(치수대로면 {ro + 0.6:.2f})")
    vo, wo, nn = J["_over()"]
    add("실제 입체끼리 겹침 0(팔이 오르내리고 너트를 죄고 푸는 동안)", vo <= TOL_V, f"{nn}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 너트는 나사를 따라 돌린 자리로 봄. 서로 닿아 있는 짝은 {TOUCH:g} mm 떼어 놓고 봄")
    tg, who = J["tilt_gaps()"]
    add("바퀴가 틈만큼 기울어도 이웃에 안 닿음", tg > 0.2, f"여덟 방향으로 {TILT:.2f}도 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm. 늘 닿아 있는 짝(제 기둥, 위에 얹힌 블록)은 뺌")
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in keep.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{q:.1f} 세제곱 mm" for k, (p, q) in keep.items()) + ". 추는 손으로 걸고 빼는 부품이라 막지 않음(막대 끝의 턱에 걸려 저절로는 안 빠짐)")
    sr = stress_rows(lp)
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        "손잡이와 바퀴 테, 팔, 조임틀을 50 뉴턴으로 옆으로·앞으로, 멈추개에 닿은 채 위아래로, 너트를 50 뉴턴으로 죌 때(볼트를 " + f"{nut_pull():.0f} 뉴턴으로 당김). 벽 4겹과 위아래 1.2 mm 만 셈. 판 용수철은 손끝 폭 8 mm 로 누른다고 봄. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    bw = bore_walls()
    add("가로 꼬치 구멍 둘레의 살 2 mm 이상", min(bw.values()) >= 2.0, ", ".join(f"{k} {v:.2f}" for k, v in bw.items()) + " mm")
    fg = J["finger_gap()"]
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상, 너트를 쥘 자리", RK >= 18 and HTOP <= 60.0 and fg[0] >= FING_NEED and fg[2] >= 0 and fg[3] > 1.0,
        f"바퀴 손잡이는 축에서 {RK:g}, 앞 끝 {HTOP:g}, 굵기 {2 * KN:g} mm. 가장 가까운 것 {fg[1]} {fg[0]:.1f} mm(한 몸으로 도는 통의 앞면까지 {fg[2]:.1f}). 너트 앞쪽 절반을 지름 16 손가락으로 감싸도 멈춰 있는 부품과 {fg[3]:.1f} mm 떨어짐. 지붕 끝 위로 너트가 {NUT_H - LID_G - LID_T[0]:.1f} mm 더 솟아 안쪽에서도 손끝이 닿음")
    pj = [[r for ks in PIN_KS for r in J[f"pinch_part({ks}, {e})"]] for e in (0.0, 0.3, -0.3)]
    top = lambda q, i: max(((v, k, nm) for nm, o, _ in q for k, v in o[i].items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    gn = [(sum(g[i][0] for q in pj for _, _, g in q), max(g[i][1] for q in pj for _, _, g in q)) for i in (0, 1)]
    add(f"손가락 끼임(공통 셈, 점마다, 앞면 높이가 막아 준다고 안 봄): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(len(q) == N_PATH for q in pj) and all(v[0] < PINCH_LIM for q in pj for _, o, _ in q for w in o for v in w.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(q, 0)) for n, q in zip(nms, pj)) + ". 가는 손가락: " + "; ".join(n + say(top(q, 1)) for n, q in zip(nms, pj)) + ". 팔을 가장 먼 자리에서 잡고 올리고 내릴 때(바퀴 손잡이 여덟 자리, 너트를 죄거나 푼 때)와 바퀴를 돌릴 때를 봄. 평면 셈이 26 뉴턴을 넘은 자리 가운데 몇 곳(지름 16 에서 " + " · 가는 손가락에서 ".join(f"{a}곳, {b:.1f} 뉴턴까지" for a, b in gn) + ")는 눌린 손가락 굵기의 둥근 끝 막대를 실제 입체의 그 자리에 어느 깊이로 넣어도 두 부품에 함께 닿지 못하는 것을 재서 뺌(팔이 0.7 mm 앞으로 나온 때까지. 바퀴 앞면이 팔보다 1.5 mm 앞임)")
    nip = {"판 용수철의 틈": float(slit_gap(-AXL - 0.5 - ROOT)), "판 용수철과 지붕": LID_G, "조임 조각과 바퀴": touch[2] + (C_BOT - SEAT_C - LOOSE + O[1] - K.BASE_TOP), "너트와 팔 사이(너트가 볼트 끝까지 풀림)": BOLT_TOP - SEAT_C - AY1 - SEAT_B}
    add("너트로 여닫는 틈에는 손가락이 못 들어감: 가장 벌어져도 10 mm 아래(윤곽이 0.3 씩 작아도)", max(nip.values()) + 0.6 < 10.0, ", ".join(f"{k} {v:.1f}" for k, v in nip.items()) + " mm. 조임틀은 바닥판에 닿으면 더 안 처짐")
    add("요점이 앞에서 보임: 조임틀, 팔, 바퀴와 맞닿는 줄 50퍼센트 이상", min(sn) >= 0.5, "가장 가려질 때 " + ", ".join(f"{k} {100 * v:.0f}퍼센트" for k, v in zip(("조임틀", "블록이 달린 팔", "맞닿는 줄"), sn)))
    path = J["assembly_path()"]
    w = max(v for _, v in path)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(path)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm. 너트는 나사를 따라 돌려 끼움")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(v[0] for v in wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} " + (f"{wl[p['file']][0]:.2f}" if wl[p["file"]][0] < 90 else "안쪽 구멍 없음") for p in PARTS))
    ends = {"기둥 꼬치": SK_X / 2 - math.sqrt((PB_R + CLR) ** 2 - XW ** 2), "창 꼬치": (SK_W - (CU_BOT - CS_TOP)) / 2 - ST}
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒤로 2 mm, 가로 꼬치가 구멍 밖으로 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and min(ends.values()) >= 2.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. " + ", ".join(f"{k} {v:.1f}" for k, v in ends.items()) + " mm. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    msgs, ok = [], True
    for p in PARTS:
        q = p["make"]()
        b, tm = q.bounding_box(), K.to_mesh(q)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt_ = _watertight(q)
        ok = ok and wt_ and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(q.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt_ else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    T = GUIDE["steps"]
    cut = sorted((int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = {int(x) for t_ in T[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)}
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "바퀴": ("#93c5fd", "#1e40af"), "팔": ("#fbbf24", "#92400e"), "조임틀": ("#86efac", "#15803d"), "왼쪽 너트": ("#fca5a5", "#b91c1c"), "오른쪽 너트": ("#fca5a5", "#b91c1c"), "추 1": ("#cbd5e1", "#475569"), "추 2": ("#cbd5e1", "#475569")}
ORDER = ("받침판", *(f"받침판 꼬치 {h}" for h in H_B), "바퀴", "조임틀", "팔", "왼쪽 너트", "오른쪽 너트", "추 1", "추 2", "바퀴 기둥 꼬치", *BARS)


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0))).simplify(0.03)


def base_lines():
    """앞에서 본 꼬치 기둥과 멈추개"""
    return [on_o(g) for g in (*tower_plan(), *stop_plan())]


def _paint(f, d, al, wa, front, op=0.95):
    T = lambda g, a: on_o(affinity.rotate(g, a, origin=(0, 0)))                # noqa: E731
    for k in ORDER:
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, op)
        if not front:
            continue
        if k == "받침판":
            for g in base_lines():
                f.path(g, "#fdba74", "#b45309", 0.9, op)
        if k == "바퀴":
            for g in (circ(HUB_W), circ(KN, pol(RK, wa))):
                f.path(on_o(g), *COL[k], 0.9, op)
            f.path(on_o(circ(PB_R)), *COL["받침판"], 0.9, op)
        if k.startswith("추"):
            f.path(T(circ(PEG_LIP, (XP, YP + SEAT_B)), al), *COL["팔"], 0.9, op)


def small(al, drop):
    """작은 그림 하나에 그릴 윤곽(바퀴 축이 원점)"""
    T = lambda g, dy=0.0: affinity.rotate(affinity.translate(g, 0.0, dy), al, origin=(0, 0))      # noqa: E731
    nut = NUT_R
    bolts = [box(s * XB - R_O, LEG_TOP - 1, s * XB + R_O, BOLT_TOP) for s in (1, -1)]
    return [(unary_union([*foot_plan(), circ(PB_R)]), "받침판"), (circ(RW).difference(circ(PB_R)), "바퀴"), (T(unary_union([clamp_plan(), *bolts]), -SEAT_C - drop), "조임틀"), (T(arm_plan(), SEAT_B), "팔"),
            (T(unary_union([box(s * XB - nut, AY1, s * XB + nut, AY1 + NUT_H) for s in (1, -1)]), SEAT_B), "왼쪽 너트"), (T(circ(W_OUT, (XP, YP - 2.0)).difference(circ(W_IN, (XP, YP - 2.0))), SEAT_B), "추 1")]


def grip_curve(mu, E=2700.0):
    """왼쪽 너트를 죈 각에 따른 마찰의 돌림힘(그림에 그릴 보통 값, 한가운데만 닿는다고 봄)"""
    _, Wa, Wc = loads(W_N)
    g = grip(mu, 0.0)
    return [(d, RW * g * (Wa + Wc + 2 * leaf_k(E) * PITCH * d / 360)) for d in np.linspace(0.0, 180.0, 37)]


def balance_graph(f, x0, y0, w, h, curves, load, smax):
    """너트를 죈 각에 따른 마찰의 돌림힘 곡선들과, 추의 돌림힘(빨간 점선)이 만나는 자리"""
    def sx(deg):
        return x0 + (deg / smax) * w

    def sy(tq):
        return y0 + h - (tq / 160.0) * h

    # 수직 그리드: 45도마다 + 아래 숫자
    for deg in range(0, int(smax) + 1, 45):
        x = sx(deg)
        f.raw(f'<line x1="{x:.1f}" y1="{y0:.1f}" x2="{x:.1f}" y2="{y0 + h:.1f}" stroke="#cbd5e1" stroke-width="1"/>')
        f.text(x, y0 + h + 14, f"{deg}", "s", "middle", px=True)

    # 수평 그리드: 토크 20 간격, 숫자 없음
    for tq in range(0, 161, 20):
        y = sy(tq)
        f.raw(f'<line x1="{x0:.1f}" y1="{y:.1f}" x2="{x0 + w:.1f}" y2="{y:.1f}" stroke="#cbd5e1" stroke-width="1"/>')

    # 곡선: 토크 140 넘는 구간 잘라내고(140으로 보간), 끝점 오른쪽에 라벨
    for label, color, pts in curves:
        kept = []
        for deg, tq in pts:
            if tq <= 160:
                kept.append((deg, tq))
            elif kept:
                d0, t0 = kept[-1]
                dclip = d0 + (deg - d0) * (160.0 - t0) / (tq - t0)
                kept.append((dclip, 160.0))
                break
        if not kept:
            continue
        ptstr = " ".join(f"{sx(d):.1f},{sy(t):.1f}" for d, t in kept)
        f.raw(f'<polyline points="{ptstr}" fill="none" stroke="{color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>')
        edeg, etq = kept[-1]
        f.text(sx(edeg) + 4, sy(etq) + 4, label, "t", "start", px=True)

        # 하중선과의 교차점(선형 보간)에 작은 채운 원
        prev = None
        for deg, tq in kept:
            if prev is not None:
                d0, t0 = prev
                if t0 != tq and (t0 - load) * (tq - load) <= 0:
                    r = (load - t0) / (tq - t0)
                    xc = sx(d0 + (deg - d0) * r)
                    f.raw(f'<circle cx="{xc:.1f}" cy="{sy(load):.1f}" r="3.5" fill="{color}"/>')
            prev = (deg, tq)

    # 빨간 점선 하중선 + 왼쪽 안쪽, 선 바로 위 캡션
    yl = sy(load)
    f.raw(f'<line x1="{x0:.1f}" y1="{yl:.1f}" x2="{x0 + w:.1f}" y2="{yl:.1f}" stroke="#b91c1c" stroke-width="1.6" stroke-dasharray="6 4"/>')
    f.text(x0 + w + 4, yl + 5, "추와 팔이 누르는 세기", "t", "start", px=True)

    # 축 캡션: x축 아래 중앙, 그래프 왼쪽 위
    f.text(x0 + w / 2, y0 + h + 32, "왼쪽 너트를 죈 각(도)", "t", "middle", px=True)
    f.text(x0, y0 - 10, "바퀴의 마찰이 팔을 돌리는 세기", "t", "start", px=True)


def draw_assembly():
    f = K.Fig(1400, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 너트를 죄어 팔이 두 멈추개 사이에 뜬 모습이에요", "s", "start", px=True)
    f.at(440, 612, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d = all_solids(0.0, WANG)
    _paint(f, d, 0.0, WANG, True)
    at = lambda q: (q[0] + O[0], q[1] + O[1])                                 # noqa: E731
    f.label(*at((XP, YP - 14.0)), 120, 118, "추", "start")
    f.label(*at((XS, CU_BOT + 6.0)), 120, 166, "위 멈추개", "start")
    f.label(*at((XS, CS_TOP - 6.0)), 120, 96, "아래 멈추개", "start")
    f.label(*at((LEG_X - 5.0, 0.0)), 120, 76, "조임틀", "start")
    f.label(*at(pol(RK, WANG)), -120, 28, "바퀴 손잡이", "end")
    f.label(*at(pol(38.0, 170.0)), -120, 92, "바퀴", "end")
    f.label(*at((-XB, AY1 + 5.0)), -120, 166, "왼쪽 너트", "end")
    f.label(*at((-46.0, AY1 - 1.0)), -120, 142, "판 용수철", "end")
    f.label(*at((-20.0, AY1 + LID_G + 3.0)), -25, 180, "지붕", "middle")
    f.label(*at((-28.0, 47.0)), -120, 118, "팔의 블록", "end")
    f.label(*at((-TL_OUT + 3, TL_Y)), -120, 52, "꼬치 기둥", "end")
    f.label(*at(pol(52.0, 270.0)), 120, 24, "조임 조각", "start")
    f.text(925, 66, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(960, 600, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, 0.0, WANG, False, 0.8)
    f.label(PEG_TOP - 4, at((0, YP))[1], 68, 156, "추 막대", "start")
    f.label(HTOP - 3, at(pol(RK, WANG))[1], 68, 36, "바퀴 손잡이", "start")
    f.label(BZ1 - 1, O[1] - 20, 68, 72, "바퀴", "start")
    for i, (al, dr, cap) in enumerate(((-AM, LOOSE, ["너트를 풀었을 때: 조임틀이 바퀴에서 떨어지고", "팔이 추 무게로 아래 멈추개에 내려앉아요"]), (0.0, 0.0, ["너트를 죄고 바퀴를 돌릴 때: 마찰이 팔을 들어 올려", "팔이 두 멈추개 사이에 떠요"]))):
        f.at(200 + 420 * i, 835, 1.25)
        for g, k in small(al, dr):
            f.path(g, *COL[k], 0.8, 0.95)
        if i:
            f.raw(f'<path d="M {200 + 420 * i + 27:.0f} 815 A 34 34 0 0 0 {200 + 420 * i - 27:.0f} 815" fill="none" stroke="#dc2626" stroke-width="2.5"/><path d="M {200 + 420 * i - 33:.0f} 825 l 1 -13 l 10 7 z" fill="#dc2626"/>')
        for j, line in enumerate(cap):
            f.text(200 + 420 * i + 30, 948 + 16 * j, line, "s", "middle", px=True)
    balance_graph(f, 930, 740, 300, 180, [("미끄러움", "#0891b2", grip_curve(0.2)), ("보통", "#7c3aed", grip_curve(0.35)), ("거침", "#ea580c", grip_curve(0.6))], loads(W_N)[0], 180)
    K.notes(f, 995, ["● 추와 바퀴의 두 돌림힘이 만나는 점이 균형을 이루는 너트 자리예요. 바퀴가 거칠수록 너트를 조금만 죄어도 돼요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 1080)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.2

    def show(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(front_proj(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)).simplify(0.03), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 260, 260, "받침판", [f"기둥 지름 {2 * PB_R:g}"])
    show(clamp_make(), 690, 240, "조임틀", [f"두 볼트 사이 {2 * XB:g}, 나사 한 바퀴에 {PITCH:g}"])
    show(wheel_make(), 1130, 190, "바퀴", [f"반지름 {RW:g}, 축에서 손잡이까지 {RK:g}"])
    show(arm_make(), 300, 760, "팔", [f"바퀴 축에서 추 막대까지 {XP:g}, 판 용수철의 두께는 뿌리 {LEAF_T:.1f}, 끝 {LEAF_E:.1f}"])
    show(nut_make(), 760, 760, "너트", [f"높이 {NUT_H:g}, 홈 {NUT_N}개(하나는 깊음)"])
    show(weight_make(), 1080, 760, "추", [f"두께 {W_T:g}, 하나에 {G_TXT} g쯤"])
    K.notes(g, 1020, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    lo_, up_ = {k: front_proj(m) for k, m in all_solids(-AL_IN, WANG, LOOSE).items()}, {k: front_proj(m) for k, m in all_solids(0.0, WANG).items()}
    hs = list(H_B)
    base = [lo_["받침판"], *base_lines()]
    trio = lambda d: [d[k] for k in ("바퀴", "조임틀", "팔", "왼쪽 너트", "오른쪽 너트")] + [on_o(circ(KN, pol(RK, WANG)))]      # noqa: E731
    bars = [lo_[k] for k in BARS]
    ws = lambda d: [d["추 1"], d["추 2"]]                                      # noqa: E731
    X = lambda x, y: (x + O[0], y + O[1])                                      # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base + [on_o(circ(PB_R))], sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", SK_BACK + SK_AN, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=trio(lo_), arrows=[(*X(0, 95), *X(0, 74)), (*X(-30, -84), *X(-30, -74))]),
        dict(cap=T[3], new=[*trio(lo_), lo_["바퀴 기둥 꼬치"]], old=base, sk_old=hs),
        dict(cap=T[4], new=bars, old=base + trio(lo_), sk_old=hs, arrows=[(*X(-84, TL_Y - 14), *X(-66, TL_Y - 14)), (*X(98, TL_Y), *X(82, TL_Y)), (*X(XS + 14, 84), *X(XS + 14, 66))]),
        dict(cap=T[5], new=ws(lo_)[:1], old=base + trio(lo_) + bars, sk_old=hs),
        dict(cap=T[6], old=base + trio(lo_) + bars + ws(lo_)[:1], sk_old=hs, spin=[(O[0], O[1], 27, 30, 150)]),
        dict(cap=T[7], new=[up_["왼쪽 너트"]], old=base + trio(up_)[:3] + [up_["오른쪽 너트"]] + bars + ws(up_)[:1], sk_old=hs, spin=[(O[0], O[1], 27, 30, 150)], arrows=[(*X(136, 14), *X(136, 34))]),
        dict(cap=T[8], new=[up_["왼쪽 너트"], up_["추 2"]], old=base + trio(up_)[:3] + [up_["오른쪽 너트"]] + bars + [up_["추 1"]], sk_old=hs, spin=[(O[0], O[1], 27, 30, 150)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(-AL_IN, WANG, LOOSE), statics()
    pr = lambda f_, m: dict(kind="print", file=f"244-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침판 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2] + " " + T[3], add=[pr("wheel", mv["바퀴"]), pr("arm", mv["팔"]), pr("clamp", mv["조임틀"]), pr("nut", mv["왼쪽 너트"]), pr("nut", mv["오른쪽 너트"]), *(sk(SK_X, at, on_o(post_sk(s))) for s, at in ((1, "바퀴 기둥"), (-1, "")))]),
        dict(text=T[4], add=[*(sk(SK_G, "꼬치 기둥", st[k]) for k in BARS[:3]), *(sk(SK_W, "멈추개", st[k]) for k in BARS[3:])]),
        dict(text=T[5], add=[pr("weight", mv["추 1"])]),
        dict(text=T[6] + " " + T[7], add=[]),
        dict(text=T[8], add=[pr("weight", mv["추 2"])]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
