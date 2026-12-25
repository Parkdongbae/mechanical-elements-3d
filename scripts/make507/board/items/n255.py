# 255 플랜지 풀리 — 출력 부품 네 가지와 대나무 꼬치, 납작한 고무줄 하나로 만들기.
# 원본: src/mm507/models/m255.ts, 치수 kit/k255.ts(K255), 설계표 docs/mm507-sheets/255.md. 원문: A flanged pulley to drive or be driven by a flat belt.
# 요점: 큰 풀리의 축을 일부러 5.2도 앞으로 숙여 띠가 늘 앞쪽으로 쏠리게 하고, 앞 턱이 있으면 막히고 앞 턱을 빼면 벗겨지는 것을 같은 풀리·같은 띠로 견줌.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 1.14배 크기, 축의 기울기, 앞 턱이 따로 뽑은 고리, 고무줄 띠, 손잡이, 자른 단면 없음.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 0). 큰 풀리는 제 축 좌표(바닥이 받침 턱, w 가 앞쪽)에서 만들고 up() 으로 옮김.
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
from collections import deque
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

NO = 255
NAME = "플랜지 풀리"
MODEL = "m255"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k255.ts K255) ═════════════════
M_C, M_RB, M_RD, M_RF, M_W, M_FT, M_BW, M_BT, M_PB, M_PD = 1.30, 0.555, 0.22, 0.62, 0.20, 0.07, 0.16, 0.02, 0.565, 0.23      # 축 사이, 드럼, 구동 림, 턱, 드럼 폭, 턱 두께, 띠 폭·두께, 띠가 지나는 반지름 둘
RATIO0 = M_PD / M_PB                                  # 0.407
SC = 57.0                                             # mm / 단위(3D 모델은 50)

# ═════════════════ 치수 ═════════════════
C = M_C * SC                                          # 두 축 사이
RB, RD, RF = M_RB * SC, M_RD * SC, M_RF * SC          # 큰 풀리 드럼, 작은 풀리 드럼, 턱
ALPHA = 5.2                                           # 큰 풀리 축이 앞으로 숙은 각
AX_D = 0.3                                            # 작은 풀리의 앞뒤 틈
YL = 61.8                                             # 작은 풀리 축의 높이
# 큰 풀리(제 축, 풀리 뒷면이 0, w 가 앞쪽)
FT, DW, LT = 10.4, 11.4, 6.2                          # 뒤 턱 두께(속에 옆 꼬치가 지나감), 드럼 폭, 앞 턱 고리 두께
PW = FT + DW                                          # 드럼의 앞 끝
BAND_W, BAND_T = (5.5, 6.5), (0.8, 1.2)               # 고무줄의 폭과 두께(범위): 규격 64·65번(폭 6.35, 두께는 파는 곳마다 0.8~1.2)
BW, BT = 6.0, 1.0                                     # 그림과 입체에 쓰는 가운데 값
RUB, RDB = RB + BT / 2, RD + BT / 2                   # 띠 가운데가 지나는 반지름
Z_BASE = 5.0
PO, B0 = float(os.environ.get('PO', '8.0')), 4.8                                     # 작은 풀리 기둥의 반지름, 속 구멍
PF, BF, Z_F = 9.8, 6.6, 18.2                          # 작은 풀리 기둥의 굵은 뿌리: 반지름, 속 구멍, 다 가늘어지는 높이
SKR = K.SKEWER_D / 2
SKR0 = K.SKEWER_REF / 2                               # 형상은 기준 꼬치로 하나만(꼭 맞는 구멍만 꼬치에 맞춤)
ZU = 6.5                                              # 큰 풀리 받침(기울어진 둥근 단)의 높이
R_PED = 33.0                                          # 받침 단의 반지름: 턱을 세게 당기거나 눌러도 풀리 뒷면이 여기에 먼저 닿아 기둥이 안 비틀림
RT, JT = 5.7, 5.9                                     # 풀리가 도는 가는 기둥의 반지름, 풀리 구멍의 반지름(마찰의 팔)
RN, RHD, BU = 9.0, 10.3, 5.8                           # 기둥 뿌리의 홈, 홈 앞의 머리(뿌리도 같음), 속 구멍(살이 벽 4겹씩으로 꽉 차게)
WL, LOCK_PLAY = 4.9, 0.8                              # 옆 꼬치의 자리, 풀리가 앞으로 이만큼 가면 옆 꼬치가 머리에 걸림
DO = RN + 0.2 + SKR0                                  # 옆 꼬치가 축에서 비켜난 거리
WN = WL - 2.65 - 0.4                                  # 홈의 뒤 끝
HD_A = 38.0                                           # 머리 뒷면의 비탈: 축에서 벌어진 각(기둥이 5.2도 숙어도 45도보다 가파르게 뽑힘)
WA = WL + LOCK_PLAY + (SKR0 - (DO - RN) * math.cos(HD_A * DEG)) / math.sin(HD_A * DEG)      # 홈의 앞 끝: 여기부터 비탈로 머리가 됨
WHC = WA + (RHD - RN) / math.tan(HD_A * DEG)          # 비탈의 끝
WH = WHC + 1.8                                        # 머리의 앞 끝
RB0, WB = RHD + 0.35, WH + 0.5                        # 풀리 구멍의 뒤쪽(머리가 지나감): 반지름, 끝
WT = 23.9                                             # 기둥 끝(뽑을 때 똑바로 위에서 평평하게 자름)
WJ1, W2 = WB + RB0 - JT, WT - RT * math.tan(ALPHA * DEG)      # 풀리가 기둥에 얹히는 두 끝
R_SH, W_SH = 7.5, 16.1                                # 머리에서 가는 기둥으로 이어지는 어깨의 둥근 반지름, 다 가늘어지는 곳
W_SH0 = W_SH - R_SH * math.sin(math.pi / 3) - (RHD - RT - R_SH / 2) / math.tan(math.pi / 3)      # 어깨가 시작하는 곳
RWEB = 3.1                                            # 풀리 가운데 통의 앞 구멍(가운데 꼬치가 지나감)
RH, HW = 8.4, WT + 0.6 + JT - RWEB + 2.0              # 가운데 통의 반지름, 앞 끝
LG = 0.7                                              # 앞 턱 고리와 통 사이의 틈
W_BU = 9.7                                            # 기둥 속 넓은 구멍이 오므라들기 시작하는 곳(기둥의 살이 벽 4겹씩으로 꽉 차게)
BU_A = 38.0                                           # 속 구멍이 오므라드는 각(축에서)
W_IN = W_BU + (BU - K.FIT_D / 2) / math.tan(BU_A * DEG)      # 꼬치를 꼭 붙드는 가는 구멍이 시작하는 곳
AX = 0.4                                              # 멈춤 고리와 통 사이의 앞뒤 틈
RING_T, SK_AX = 2.0, 20                               # 멈춤 고리 두께, 가운데 꼬치 길이
W_AX = HW + AX + RING_T + 0.5                         # 가운데 꼬치의 앞 끝
CLR = 0.2                                             # 도는 구멍의 틈(한쪽)
W_MID = PW - BW / 2                                   # 띠가 자리 잡는 곳(두 풀리의 가운데 평면)
U0 = (0.0, YL + C + W_MID * math.sin(ALPHA * DEG), ZU)      # 큰 풀리 축 좌표의 원점
R_FIL = 2.0                                           # 기둥과 홈의 오목한 모서리를 둥글린 반지름(뿌리는 3~6)
R_GRV = 4.0                                           # 작은 풀리 기둥 홈의 뒤 모서리를 둥글린 반지름
R_NECK = 10.0                                         # 작은 풀리 기둥이 가늘어지는 자리의 둥근 반지름
R_RING = 14.4                                         # 작은 풀리 기둥 둘레의 낮은 턱
PEG_R, PEG_A, PEG_G = 5.5, 22.6, 0.3                 # 앞 턱 고리의 핀: 반지름, 축에서, 구멍 틈
PEG_X = math.sqrt(PEG_A ** 2 - DO ** 2)
PEGS = tuple((x, y) for y in (DO, -DO) for x in (PEG_X, -PEG_X))      # 핀 넷: 옆 꼬치 하나가 둘씩 꿰뚫음(반 바퀴 돌려 끼워도 같음)
PEG_L = PW + 0.2 - 0.4
N_GAP, GAP_W, GAP_D, R_GAP = 8, 20.0, 2.6, RB - 0.4   # 앞 턱 고리 뒷면의 골: 수, 폭, 깊이, 안쪽 끝(띠가 닿는 줄이 골로 들여다보임)
# 작은 풀리(제 축, z 는 조립 좌표)
ZB = 12.0                                             # 풀리 뒷면(뒤로 밀면 기둥 끝이 풀리 속 천장에 닿음)
Z_CONE, RA, ZA = 32.3, 8.5, 28.3                      # 드럼이 끝나고 팔이 벌어지기 시작하는 곳, 팔 뿌리의 반지름과 (통 속에 묻힌) 시작 높이
KN, R_K, Z_K, HTOP = 4.5, float(os.environ.get('RK', '20.0')), 45.0, 60.0            # 손잡이 반지름, 축에서, 시작, 끝
Z_DOME = 47.0                                         # 가운데 통의 꼭대기가 오므라들기 시작하는 곳
ZG0, ZS, ZG1, ZLIP, Z_STEP, ZP = 33.5, 36.7, 38.1, 42.0, 45.2, 50.4      # 기둥 홈 바닥, 가로 꼬치, 비탈 시작, 굵은 곳의 끝, 가는 곳의 시작, 기둥 끝
Z_S = Z_F - math.sqrt(R_NECK ** 2 - (R_NECK - (PF - PO)) ** 2)      # 뿌리에서 가늘어지기 시작하는 높이
PG, PN, REL, Z_REL = 6.6, 4.6, 0.2, 23.0
B1, B2 = 3.6, 1.4                                     # 기둥 속 구멍의 위쪽
RHO_S = 9.4                                          # 가로 꼬치가 축에서 비켜난 거리(손잡이 쪽)
H_BORE = 1.8                                          # 손잡이 속 구멍
SK_LOCK, SK_PL, SK_AN, SK_BACK = 60, 30, 15, -8.0
H_B = ("E15", "Q15", "D9", "R9", "G1", "O1", "D4", "R4", "G15", "O15")

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
RHO, G_ACC, FILL = 1.24e-3, 9.81e-3, 0.15
E_HI = 3500.0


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


def _place(m, a, c):
    return m.rotate((0.0, 0.0, float(a))).translate((c[0], c[1], 0.0))


def rot(g, a, o=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=o)


def put(g, a, c):
    return affinity.translate(rot(g, a), *c)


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



def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게). 어느 쪽을 바닥에 놓아도 안 새는 첫 값(n220 과 같음)"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if _watertight(_flat(q)):
            break
    return q


def teardrop(r):
    """둥근 구멍에 +y 쪽 45도 지붕(눕혀 뚫은 구멍의 천장이 처지지 않게)"""
    t = r / math.sqrt(2.0)
    return circ(r, n=32).union(Polygon([(-t, t), (t, t), (0.0, 2 * t)]))


def turned(pts):
    """옆모습(반지름, 높이)을 축 둘레로 돌린 입체"""
    return mf.CrossSection([[tuple(map(float, q)) for q in pts]]).revolve(96)


def rounded(pts, n=16):
    """(반지름, 높이, 둥글리는 반지름) 의 꺾은 줄에서 오목한 모서리를 둥글림(옆 두 변에 닿는 원호)"""
    out = []
    for i, q in enumerate(pts):
        if len(q) < 3:
            out.append(q[:2])
            continue
        p, a, b = (np.array(pts[(i + d) % len(pts)][:2], float) for d in (0, -1, 1))
        u, v = (a - p) / np.linalg.norm(a - p), (b - p) / np.linalg.norm(b - p)
        half = math.acos(float(np.clip(u @ v, -1, 1))) / 2
        m = (u + v) / np.linalg.norm(u + v)
        c = p + m * q[2] / math.sin(half)
        s, e = p + u * q[2] / math.tan(half) - c, p + v * q[2] / math.tan(half) - c
        t = math.atan2(_x(s, e), float(s @ e))
        out += [tuple(c + np.array([math.cos(t * k / n) * s[0] - math.sin(t * k / n) * s[1], math.sin(t * k / n) * s[0] + math.cos(t * k / n) * s[1]])) for k in range(n + 1)]
    return out


# 기둥의 바깥 모양: 옆으로 꺾이는 오목한 모서리는 모두 둥글림(뾰족하면 힘이 몰려 잘 부러짐)
def small_profile():
    """작은 풀리 기둥(반지름, 높이)"""
    zc = ZG0 + math.sqrt(R_GRV ** 2 - (R_GRV - (PO - REL - PG)) ** 2)        # 홈의 뒤 모서리: 원호가 홈 바닥에 닿는 높이
    arc = [(PG + R_GRV - R_GRV * math.cos(t), zc - R_GRV * math.sin(t)) for t in np.linspace(math.asin((zc - ZG0) / R_GRV), 0.0, 17)]
    return rounded([(0, 1), (R_RING, 1), (R_RING, Z_BASE), (PF, Z_BASE + R_RING - PF, 6.5), *neck_arc(), (PO, Z_REL), (PO - REL, Z_REL + 2.0, 20.0), *arc, (PG, ZG1, 3.5), (PO, ZG1 + PO - PG), (PO, ZLIP), (PN + Z_STEP - ZLIP, ZLIP), (PN, Z_STEP, 3.0), (PN, ZP - 0.6), (PN - 0.6, ZP), (0, ZP)])


def neck_arc(e=0.0):
    """굵은 뿌리(PF)에서 기둥(PO)으로 둥글게 가늘어지는 원호. e: 바깥으로 띄운 틈(풀리 구멍)"""
    return [(PO + R_NECK - (R_NECK - e) * math.cos(t), Z_F - (R_NECK - e) * math.sin(t)) for t in np.linspace(math.acos(1 - (PF - PO) / R_NECK), 0.0, 17)]


def small_bore():
    """작은 풀리 기둥의 속 구멍(높이, 반지름): 기둥의 살이 벽 4겹씩으로 꽉 차게 바깥 모양을 따라감"""
    return [(-1.0, BF), (12.4, BF), (17.2, B0), (31.0, B0), (31.0 + B0 - B1, B1), (41.6, B1), (41.6 + B1 - B2, B2), (45.8, B2), (45.8 + B2 - 0.3, 0.3)]


R_VOID, VOIDS = 0.6, ((9.0, 15), (12.4, 21))           # 큰 풀리 기둥 뿌리 둘레의 가는 구멍(반지름, (축에서, 수)): 구멍마다 둘레에 벽 4겹이 생겨 뿌리 밑이 속까지 꽉 참


def voids():
    """뿌리 밑의 가는 구멍들(제 축): 뒤에서 뚫고 끝은 뾰족해 뜬 천장이 없음"""
    q = turned([(0, -30), (R_VOID, -30), (R_VOID, -1.2 - 1.5 * R_VOID), (0, -1.2)])
    return mf.Manifold.batch_boolean([q.translate((*pol(r, 360.0 * i / n), 0.0)) for r, n in VOIDS for i in range(n)], mf.OpType.Add)


def big_bore():
    """큰 풀리 기둥의 속 구멍(제 축 높이, 반지름)"""
    return [(-30.0, BU), (W_BU, BU), (W_IN, K.FIT_D / 2), (60.0, K.FIT_D / 2)]


def big_profile():
    """큰 풀리 기둥(제 축): 뿌리의 둥글림, 홈, 머리, 둥글게 가늘어지는 어깨, 풀리가 도는 가는 곳"""
    t45 = [(RT + R_SH - R_SH * math.cos(t), W_SH - R_SH * math.sin(t)) for t in np.linspace(math.pi / 3, 0.0, 17)]
    return rounded([(0, -16), (R_PED, -16), (R_PED, 0), (RN, 0, 4.5), (RN, WA, R_FIL), (RHD, WHC), (RHD, W_SH0), *t45, (RT, WT + 3), (0, WT + 3)])


def rx(v, a):
    """점(또는 방향)을 x 축 둘레로 a 도 돌림"""
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return np.array([v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]])


def up(m):
    """큰 풀리 축 좌표 → 조립 좌표"""
    return m.rotate((ALPHA, 0.0, 0.0)).translate(U0)


def up_pt(p):
    return rx(p, ALPHA) + np.array(U0)


# ═════════════════ 입체 ═════════════════
def x_pin(L, z, y=0.0):
    return _cyl(SKR, -L / 2, L / 2, n=32).rotate((0.0, 90.0, 0.0)).translate((0.0, y, z))


@lru_cache(None)
def base_plan():
    pts = [Point(K.hole(h)).buffer(6.5) for h in H_B]
    return unary_union([circ(16.0, (0.0, YL)), circ(R_PED + 2.0, U0[:2]), *pts]).convex_hull.intersection(box(-113, K.BASE_TOP + 0.5, 113, K.BOARD_Y[1]))


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 곧은 기둥(작은 풀리), 5.2도 숙은 둥근 단과 가는 기둥(큰 풀리)"""
    pl = base_plan()
    m = K.prism(pl, 0.0, Z_BASE)
    lo = turned(small_profile())
    q0 = turned([(0, -1), *((r, z) for z, r in small_bore()), (0, small_bore()[-1][0])])
    m = m - up(_cyl(R_PED + 5.0, -1.3, 40.0) - _cyl(R_PED - 1.0, -2.0, 0.0))      # 풀리의 가장자리가 기울어도 안 닿게 받침판을 조금 파 둠
    hi = turned(big_profile())
    f = K.FIT_D / 2
    q1 = turned([(0, -30), *((r, z) for z, r in big_bore()), (0, 60)])                  # 가운데 꼬치는 좁아지는 자리까지 들어감
    m = m + lo.translate((0.0, YL, 0.0)) + up(hi).trim_by_plane((0.0, 0.0, 1.0), 1.0).trim_by_plane((0.0, 0.0, -1.0), -float(up_pt((0.0, 0.0, WT))[2]))
    m = m - q0.translate((0.0, YL, 0.0)) - up(q1 + voids())
    for h in H_B:                                                             # 꼬치 둘레는 꼬치 끝과 같은 높이로 돋워 튀어나온 것이 없게
        x, y = K.hole(h)
        m = m + K.prism(circ(6.0, (x, y)).intersection(pl), Z_BASE - 0.01, SK_BACK + SK_AN) - _cyl(K.FIT_D / 2, -1.0, 90.0, x, y, 32)
    return tidy(m)


def groove(z0, r0, r1):
    """돌아가는 것을 보여 주는 얕은 홈(깊이 1)"""
    return K.prism(LineString([(r0, 0.0), (r1, 0.0)]).buffer(2.0), z0 - 1.0, z0 + 1.0)


def lock_hole(r, sgn=1.0):
    """옆 꼬치의 구멍(x 쪽). 지붕은 뽑을 때 위가 되는 쪽(sgn 1 앞, -1 뒤)"""
    return K.prism(affinity.scale(teardrop(r), 1.0, sgn, origin=(0, 0)), -45.0, 45.0).rotate((90.0, 0.0, 90.0)).translate((0.0, DO, WL))


@lru_cache(None)
def pulley_local():
    """큰 풀리 몸통(제 축, 뒷면 0): 뒤 턱 + 드럼 + 가운데 통"""
    m = _cyl(RF, 0.0, FT, n=256) + _cyl(RB, FT - 0.01, PW, n=256) + _cyl(RH, PW - 0.01, HW)
    m = m - turned([(0, -1), (RB0 + 4.9, -1), (RB0, 3.9), (RB0, WB), (JT, WJ1), (JT, WT + 0.6), (RWEB, WT + 0.6 + JT - RWEB), (RWEB, 90), (0, 90)])
    for x, y in PEGS:                                                         # 끝까지 같은 틈: 앞 턱을 끼울 때 고리가 덜 기울어 손가락을 지렛대로 누르지 못함
        m = m - _cyl(PEG_R + PEG_G, -1.0, 90.0, x, y)
    f = K.FIT_D / 2
    top = mf.Manifold.cube((90.0, 2 * f + 0.3, 20.0)).translate((-45.0, DO - f - 0.15, WL)) - _cyl(RB, -1.0, 90.0, n=256)      # 드럼 밖의 턱에서는 구멍 위가 얇은 날이 안 남게 트임
    t = WL + f * math.sqrt(2.0)
    thin = K.prism(Polygon([(DO, WL - f), (DO, t), (DO - 3.0, t + 3.0), (DO - 3.0, WL - f)]), -5.5, 5.5).rotate((90.0, 0.0, 90.0))      # 구멍 지붕과 기둥 구멍 사이에 종잇장 같은 살이 안 남게 틈
    x0 = PEG_X + PEG_R + PEG_G                                                # 꼬치는 한쪽 끝의 이 바깥에서만 꼭 끼고 나머지는 헐거워 손으로 밀어 넣고 뺄 수 있음
    cut = lock_hole(f) + (lock_hole(f + 0.15) - mf.Manifold.cube((60.0, 90.0, 90.0)).translate((x0, -45.0, -45.0))) + top + thin
    return tidy(m - cut - cut.rotate((0.0, 0.0, 180.0)) - groove(PW, 11.0, 27.0))


@lru_cache(None)
def lip_local():
    """앞 턱 고리(제 축, 뒷면 0, 핀은 뒤로 나옴). 뒷면 가장자리에 골을 내어 띠가 닿는 줄이 들여다보임"""
    m = _cyl(RF, 0.0, LT, n=256) - _cyl(RH + LG, -1.0, 90.0)
    for i in range(N_GAP):
        m = m - mf.Manifold.cube((20.0, GAP_W, GAP_D + 1.0)).translate((R_GAP, -GAP_W / 2, -1.0)).rotate((0.0, 0.0, 360.0 * (i + 0.5) / N_GAP))
    L_ = PEG_L
    for x, y in PEGS:
        m = m + _cyl(PEG_R, -L_ + 0.6, 0.01, x, y) + _cone(PEG_R - 0.6, PEG_R, -L_, -L_ + 0.61, x, y)
    h = lock_hole(SKR0 + 0.3, -1.0).translate((0.0, 0.0, -PW - 0.2))
    m = m - h - h.rotate((0.0, 0.0, 180.0))
    v = K.prism(Polygon([(-1.3, 0.01), (1.3, 0.01), (0.0, -1.3)]), 14.0, 32.0).rotate((90.0, 0.0, 90.0))      # 앞면을 바닥에 놓고 뽑으므로 홈은 45도 골
    return tidy(m - v.translate((0.0, 0.0, LT)))


def arm_plan():
    return unary_union([circ(RA), circ(KN, (R_K, 0.0))]).convex_hull


@lru_cache(None)
def drive_local():
    """작은 풀리(제 축, z 는 조립 좌표, 손잡이가 +x 쪽)"""
    m = _cyl(RD, ZB, Z_K, n=192) + mf.Manifold.batch_hull([_cyl(RA, ZA, Z_K), _cyl(KN, Z_K - 0.7, Z_K, R_K, 0.0)])
    m = m + _cyl(KN, Z_K - 0.01, HTOP, R_K, 0.0)
    m = m + (turned(rounded([(0, Z_K - 0.5), (KN + 3, Z_K - 0.5), (KN + 3, Z_K), (KN, Z_K, R_FIL), (KN, Z_K + 3), (0, Z_K + 3)])).translate((R_K, 0.0, 0.0)) ^ K.prism(arm_plan(), Z_K - 0.5, Z_K + 3))
    r, q = PO + CLR, PN + CLR
    top = ZP + 0.3 + q - 0.4                                                  # 막힌 구멍의 천장
    m = m + turned([(0, Z_K - 1), (RD - 0.3, Z_K - 1), (RD - 0.3, Z_DOME), (2.4, Z_DOME + RD - 2.7), (0, Z_DOME + RD - 2.7)])
    z = ZLIP + 0.3
    b = turned([(0, 0), (PF + 0.55, 0), (PF + 0.55, Z_S - 0.6), *((max(min(q, PF + 0.55), r), h + AX_D) for q, h in neck_arc(0.55)), (r, Z_F + AX_D + 0.6), (r, z), (q, z + r - q), (q, ZP + 0.3), (0.4, top), (0, top)])
    f = K.FIT_D / 2
    t = f / math.sqrt(2.0)
    roof = Polygon([(-t, t), (t, 3 * t), (t, 0.0), (0.0, 0.0)])              # 바깥에서 안쪽 구멍 쪽으로 45도로 올라가는 지붕
    x = K.prism(unary_union([circ(f, n=32), roof, box(0.0, -f, t, 0.1)]), -30.0, 30.0).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, 90.0))
    # 상자: 구멍 바닥과 기둥 구멍 사이에 종잇장 같은 살이 안 남게 기둥 쪽을 틈
    roofed = x.translate((RHO_S, 0.0, ZS))
    return tidy(m - b - roofed - _cyl(H_BORE, 36.0 + 8.0, 90.0, R_K, 0.0, 32))


def lock_pin():
    return x_pin(SK_LOCK, WL, DO) + x_pin(SK_LOCK, WL, -DO)


def drive_pin():
    return _cyl(SKR, -SK_PL / 2, SK_PL / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((RHO_S, 0.0, ZS))


CFG = ("앞", "없음")                                  # 앞 턱 고리를 끼웠을 때와 뺐을 때


def edges(cfg):
    """띠가 놓이는 드럼의 (뒤 끝, 앞 끝): 큰 풀리 축 좌표"""
    return FT, PW


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    st.update({f"받침 꼬치 {h}": _cyl(SKR, SK_BACK, SK_BACK + SK_AN, *K.hole(h), 32) for h in H_B})
    st["가운데 꼬치"] = up(_cyl(SKR, W_AX - SK_AX, W_AX, n=32))
    st["멈춤 고리"] = up(_cyl(K.RING_OD / 2, HW + AX, HW + AX + RING_T) - _cyl(K.RING_D / 2, 0.0, 90.0, n=32))
    return st


RATIO = RDB / RUB


def movers(s):
    """s = (손잡이 각, 앞 턱이 있나). 앞뒤로는 0.1 mm 띄워 놓음"""
    th, cfg = s
    r = lambda m, d: up(m.rotate((0.0, 0.0, RATIO * th)).translate((0.0, 0.0, d)))      # noqa: E731
    out = {"큰 풀리": r(pulley_local(), 0.1), "옆 꼬치": r(lock_pin(), 0.1), "작은 풀리": _place(drive_local(), th, (0.0, YL)), "작은 풀리의 가로 꼬치": _place(drive_pin(), th, (0.0, YL))}
    if cfg == "앞":
        out["앞 턱"] = r(lip_local(), PW + 0.2)
    return out


def all_solids(s):
    return {**statics(), **movers(s)}


# ═════════════════ 띠가 지나는 길 ═════════════════
def span_angle(rb=None, rd=None, c=C):
    """바깥 접선이 세로에서 기운 각(라디안)"""
    return math.asin(((RUB if rb is None else rb) - (RDB if rd is None else rd)) / c)


def path_len(rb=None, rd=None, c=C):
    rb, rd = RUB if rb is None else rb, RDB if rd is None else rd
    b = span_angle(rb, rd, c)
    return (math.pi + 2 * b) * rb + (math.pi - 2 * b) * rd + 2 * c * math.cos(b)


L_BELT = path_len()
BETA = span_angle()
S_LIP = math.sqrt(RF ** 2 - RB ** 2)                   # 곧은 가닥이 풀리를 떠난 자리에서 턱의 바깥 모서리를 지나는 자리까지
WRAP_U, WRAP_D = math.pi + 2 * BETA, math.pi - 2 * BETA


class Axle:
    """도는 축 하나: 지나는 점 c, 방향 a(앞쪽), 띠 가운데가 지나는 반지름 r"""

    def __init__(self, c, tilt, yaw, r):
        self.c, self.r = np.array(c, float), r
        self.a = np.array([math.sin(yaw * DEG), -math.sin(tilt * DEG), 0.0])
        self.a[2] = math.sqrt(1 - self.a[0] ** 2 - self.a[1] ** 2)
        e = np.array([1.0, 0.0, 0.0]) - self.a[0] * self.a
        self.e1 = e / np.linalg.norm(e)
        self.e2 = np.cross(self.a, self.e1)

    def at(self, t, w):
        return self.c + self.r * (math.cos(t) * self.e1 + math.sin(t) * self.e2) + w * self.a


def belt_walk(cfg, w=BW, tilt=ALPHA, yaw=0.0, tl=0.0, yl=0.0, sense=1, turns=4.0, dl=0.5, start=None, lip=True, de=0.0):
    """띠가 옆으로 옮겨 가는 것을 그대로 따라감. 풀리에 얹힌 띠는 미끄러지지 않고 풀리와 함께 돌고(축 쪽 자리는 그대로), 풀리에 새로 들어오는 자리는 곧은 가닥이 축에 똑바르지 않은 만큼 옆으로 옮겨 감.
    턱이 있으면 띠의 옆이 턱을 넘지 못함. tilt·yaw: 큰 풀리 축이 앞으로 숙은 각과 옆으로 튼 각, tl·yl: 작은 풀리 축. sense: 1 이면 반시계. de: 턱 사이가 좁거나 넓어진 양
    돌려줌 [(큰 풀리가 돈 바퀴 수, 큰 풀리에 얹힌 띠 가운데의 자리 w, 작은 풀리의 자리 z, 들어오는 가닥과 나가는 가닥이 턱 모서리에서 옆으로 꺾인 각(라디안))]"""
    lo, hi = edges(cfg)
    lo, hi = lo - de / 2, hi + de / 2
    U, D = Axle(U0, tilt, yaw, RUB), Axle((0.0, YL, 0.0), tl, yl, RDB)
    nu, nd = int(WRAP_U * RUB / dl), int(WRAP_D * RDB / dl)
    s = (lo + hi) / 2 if start is None else start
    z = float(U.at(math.pi / 2, s)[2] - (U.at(math.pi / 2, s) - U.at(0.0, s))[2])
    qu, qd = deque([s] * nu), deque([z] * nd)
    # 반시계: 오른쪽 가닥이 올라가 큰 풀리의 -BETA 에 얹히고 180+BETA 에서 떠나, 왼쪽 가닥이 내려가 작은 풀리의 180+BETA 에 얹힘
    au, ad = (-BETA, math.pi + BETA), (math.pi + BETA, 2 * math.pi - BETA)
    if sense < 0:
        au, ad = au[::-1], ad[::-1]
    out, front = [], lip and cfg == "앞"
    top = hi - w / 2
    for i in range(int(turns * 2 * math.pi * RUB / dl)):
        P, Q = U.at(au[0], qu[-1]), D.at(ad[1], qd[0])
        d = P - Q
        su = float(d @ U.a) / np.linalg.norm(d)
        kin = kout = 0.0
        if front and qu[-1] - su * S_LIP > top:                               # 곧은 가닥이 턱의 바깥 모서리에 먼저 닿아 꺾임: 그 안쪽은 모서리에서 얹히는 점까지 곧음
            f = Q - P + (qu[-1] - top) * U.a
            kin = math.asin(float((Q - U.c) @ U.a - top) / np.linalg.norm(f) / (1 - S_LIP / np.linalg.norm(f)))
            su = (qu[-1] - top) / S_LIP
            kin -= math.asin(-su) if su < 0 else 0.0
        n = max(qu[-1] - su * dl, lo + w / 2)
        n = min(n, top) if front else n
        P2, Q2 = D.at(ad[0], qd[-1]), U.at(au[1], qu[0])
        d2 = (P2 - Q2) / np.linalg.norm(P2 - Q2)
        if front and qu[0] + float(d2 @ U.a) * S_LIP > top:
            g = Q2 + d2 * S_LIP
            g = g + (top - float((g - U.c) @ U.a)) * U.a
            d2 = (P2 - g) / np.linalg.norm(P2 - g)
            kout = math.asin(float(d2 @ U.a)) - math.atan((top - qu[0]) / S_LIP)
        m = qd[-1] - float(d2 @ D.a) * dl
        qu.append(n)
        qu.popleft()
        qd.append(m)
        qd.popleft()
        out.append(((i + 1) * dl / (2 * math.pi * RUB), float(n), float(m), kin, kout))
        if n - w / 2 >= hi:
            break
    return out


@lru_cache(None)
def rest(cfg="앞", w=BW):
    """띠가 자리를 잡았을 때 (큰 풀리의 w, 작은 풀리의 z)"""
    q = belt_walk(cfg, w=w)[-1]
    return q[1], q[2]


@lru_cache(None)
def band_solid(cfg="앞", t=BT, w=BW, wu=None, zd=None, n=40):
    """고무줄 띠의 입체: 큰 풀리에서는 축과 함께 기울고, 곧은 가닥에서는 비틀리며 이어짐"""
    if wu is None:
        wu, zd = rest(cfg, w)
    U, D = Axle(U0, ALPHA, 0.0, RB), Axle((0.0, YL, 0.0), 0.0, 0.0, RD)

    def rows(X, a0, a1, s, k):
        q, h = [], (a1 - a0) / k
        f = 1.0 / math.cos(h / 2)
        for i in range(k + 1):
            a = a0 + h * i
            q.append([X.c + (X.r * f + dr) * (math.cos(a) * X.e1 + math.sin(a) * X.e2) + (s + dw) * X.a for dr in (0.02, t) for dw in (-w / 2, w / 2)])
        return q
    a, b = rows(U, -BETA, math.pi + BETA, wu, n), rows(D, math.pi + BETA, 2 * math.pi - BETA, zd, n // 2)
    top = edges(cfg)[1]

    def kink(p, q):
        """큰 풀리를 떠나는 곧은 가닥이 턱의 바깥 모서리를 지나는 자리의 단면"""
        f = (S_LIP + 0.8) / np.linalg.norm(q[0] - p[0])
        g = [x + (y - x) * f for x, y in zip(p, q)]
        over = max(max(float((x - U.c) @ U.a) for x in g) - top, 0.0) if cfg == "앞" else 0.0
        return [x - over * U.a for x in g]
    st = [kink(a[0], b[-1])] + a + [kink(a[-1], b[0])] + b
    st.append(st[0])
    return mf.Manifold.batch_boolean([mf.Manifold.hull_points([tuple(map(float, p)) for p in a + b]) for a, b in zip(st, st[1:])], mf.OpType.Add)


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return math.pi * (r ** 4 - b ** 4) / (4 * r)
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


def shell_cut(m, x):
    """입체를 +x 쪽 x 자리에서 자른 단면(가로 = 앞뒤의 반대, 세로 = y)에서 벽 4겹(옆 1.6)과 위아래 1.2 mm 만 남긴 것"""
    q = K.D.man_slice(m.rotate((0.0, -90.0, 0.0)), float(x)).buffer(0)
    n = q.buffer(-SKIN)
    return q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))


def plate_rows(m, a, x0, x1, tip, F=HOLD):
    """판 m 을 a 도 쪽으로 자르며, 그 쪽 tip mm 자리를 앞으로 F 로 당길 때 가장 큰 굽힘 응력과 그 자리"""
    m, best = m.rotate((0.0, 0.0, -a)), (0.0, 0.0)
    for x in np.arange(x0, x1, 1.0):
        sh = shell_cut(m, x)
        best = max(best, (F * (tip - x) / zmod_axis(sh, 90.0), float(x)))
    return best


def beta_post(M, b, t):
    """원판 가운데의 기둥을 비틀어 넘어뜨리는 돌림힘 M 이 기둥 둘레(반지름 b)에서 두께 t 판을 굽히는 응력(Roark 의 표에서 바깥이 먼 때 0.95 M / b t t. 위아래 1.2 mm 껍데기만 셈)"""
    return 0.95 * M / b / (6 * slab(1.0, t, 0.0) / 1.0)


# ═════════════════ 고무줄의 당김 ═════════════════
BAND_NAT = (178.0, 218.0)                             # 사 올 고무줄 한 바퀴 둘레(늘이지 않고). 눌러 편 길이의 두 배(규격 64번 88.9 와 65번 101.6 이 다 들어감)
BAND_E = (1.0, 2.0)                                   # 고무 굳기(뉴턴 / 제곱밀리미터, n132 와 같은 범위)
RELAX = 0.7                                           # 오래 걸어 두면 당기는 힘이 3할 풀림(n201 과 같음)
MUS = (0.2, 0.3, 0.5, 0.77)
R_TH = K.RING_OD / 2                                  # 앞으로 쏠리는 힘을 받는 멈춤 고리의 바깥 반지름
R_C = DO - SKR0 * math.cos(HD_A * DEG)                # 옆 꼬치가 머리의 비탈에 닿는 자리의 반지름
CONE_ARM = R_C / math.sin(HD_A * DEG) + JT / math.tan(HD_A * DEG)      # 비탈에 1 로 기댈 때 마찰의 팔(비탈에 똑바로 누르는 힘은 더 크고, 옆으로도 밀어 기둥 둘레 마찰이 늚)


def pull(nat, e, a, extra=0.0):
    """한 가닥의 당김(뉴턴): 늘인 비 v 에서 응력 E/3 (v - 1/v^2)(n132 와 같은 식). extra: 손가락 따위로 더 늘어난 길이"""
    v = (L_BELT + extra) / nat
    return a * e / 3 * (v - 1 / v ** 2)


def pulls(extra=0.0):
    """(가장 약한 당김: 길고 가늘고 무르고 3할 풀림, 가장 센 당김)"""
    return (RELAX * pull(BAND_NAT[1], BAND_E[0], BAND_W[0] * BAND_T[0]), pull(BAND_NAT[0], BAND_E[1], BAND_W[1] * BAND_T[1], extra))


@lru_cache(None)
def masses(solid=False):
    """부품마다 (무게 g, 무게 중심). solid: 속이 꽉 찬 것으로, 아니면 벽 4겹과 위아래 껍데기에 속 15퍼센트로(0.4 mm 마다 잘라 셈)"""
    out = {}
    for k, m in (("큰 풀리", pulley_local()), ("앞 턱", lip_local()), ("작은 풀리", drive_local())):
        if solid:
            t = K.to_mesh(m)
            out[k] = (float(t.volume) * RHO, tuple(float(v) for v in t.center_mass))
            continue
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
        out[k] = (M * RHO, tuple(float(v) for v in c / M))
    return out


@lru_cache(None)
def lean_max():
    """띠가 턱의 모서리에서 옆으로 꺾이는 가장 큰 각(라디안): (그린 대로, 두 축이 가장 나쁘게 기울었을 때)"""
    a = max(max(q[3], q[4]) for s in (1, -1) for q in belt_walk("앞", sense=s))
    b = 0.0
    for v in WORST:
        b = max(b, max(max(q[3], q[4]) for q in belt_walk("앞", **v, turns=5.0)))
    return a, b


TILT_U = min(2 * CLR / (W2 - WJ1), AX / R_PED) / DEG   # 큰 풀리가 기우는 각: 구멍 틈보다 뒷면이 받침 단에 먼저 닿음
TILT_D = 2 * CLR / (ZP - 0.6 - Z_F - AX_D) / DEG              # 작은 풀리
AXIS_E = 0.7                                          # 뽑기 오차로 기둥이 기우는 각(기둥의 앞뒤 25 mm 에서 0.3 mm)
WORST = tuple(dict(w=w, tilt=ALPHA + a * (TILT_U + AXIS_E), yaw=b * (TILT_U + AXIS_E), tl=c * (TILT_D + AXIS_E / 2), yl=d * (TILT_D + AXIS_E / 2), sense=s, de=e)
              for w in BAND_W for a in (-1, 1) for b in (-1, 0, 1) for c in (-1, 1) for d in (-1, 1) for s in (1, -1) for e in (-0.6, 0.6))


def big_weight(solid=False):
    return (masses(solid)["큰 풀리"][0] + masses(solid)["앞 턱"][0]) * G_ACC + 2 * math.pi * SKR ** 2 * SK_LOCK * 0.8e-3 * G_ACC      # 벽 4겹·속 15퍼센트로 뽑은 무게와 옆 꼬치


def big_pushes(T, lip=True, solid=False):
    """띠와 무게가 큰 풀리를 미는 힘: (기둥을 옆으로 누르는 힘, 앞으로 미는 힘, 띠가 앞 턱을 미는 힘, 옆으로 누르는 힘이 모이는 자리 w 의 두 끝)"""
    w, a = big_weight(solid), lean_max()[0]
    side = 2 * T * math.sin(a) if lip else 0.0                                # 들어오는 쪽과 나가는 쪽
    f = (2 * T * math.cos(BETA) + w) * math.cos(ALPHA * DEG)
    ax = (2 * T * math.cos(BETA) + w) * math.sin(ALPHA * DEG) + side
    y = RUB * math.sin(BETA) + S_LIP * math.cos(BETA) / 2                     # 띠가 앞 턱을 미는 자리는 축보다 이만큼 아래(풀리를 떠나는 자리와 턱의 모서리의 가운데)
    at = (2 * T * math.cos(BETA) * rest()[0] + w * PW / 2 - side * y) / (2 * T * math.cos(BETA) + w)
    return f, ax, side, (at - ax * R_TH / f, at + ax * R_TH / f)


def turn_need(T, mu, load=0.0, lip=True, cone=False, solid=False):
    """큰 풀리를 돌리는 데 드는 돌림힘: 기둥 둘레 마찰(띠 두 가닥과 무게), 앞으로 쏠려 멈춤 고리에 기대는 마찰, 띠가 턱 모서리에 쓸리는 마찰, 턱 끝의 짐.
    cone: 세게 당겨 고리가 밀려난 뒤라 옆 꼬치가 기둥 머리의 비탈에 기댈 때(비탈이 옆으로도 밀어 기둥 둘레 마찰이 늚)"""
    f, ax, side, at = big_pushes(T, lip, solid)
    r = CONE_ARM if cone else R_TH
    P = max(WJ1 - at[0], at[1] - W2, 0.0) * f / (R_PED - R_TH)                # 누르는 힘이 기둥에 얹힌 두 끝 밖에 모이면 뒷면이 받침 단에 닿는 힘
    return mu * ((f + load) * JT + ax * r + P * (R_PED + r) + side * S_LIP / RF * RUB) + load * RF


def grip_belt(T, mu, wrap=None):
    """띠가 미끄러지기 전까지 두 가닥의 당김 차(두 가닥의 합은 그대로): 더 적게 감긴 작은 풀리에서"""
    return 2 * T * math.tanh(mu * (WRAP_D if wrap is None else wrap) / 2)


def creep(nat, e, a, relax, mu, load=0.0):
    """고무줄은 팽팽한 가닥이 더 늘어나 있어서, 큰 풀리가 반지름의 비보다 조금 덜 도는 몫(n: 느슨한 가닥과 팽팽한 가닥의 늘어난 비)"""
    T = relax * pull(nat, e, a)
    d = turn_need(T, mu, load) / RUB
    v0 = L_BELT / nat
    f = lambda t: min((abs(relax * a * e / 3 * (v - 1 / v ** 2) - t), v) for v in np.linspace(0.8, v0 * 1.6, 4000))[1]      # noqa: E731
    return f(max(T - d / 2, 0.0)) / f(T + d / 2)


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
SLANT = {"곧게": (0.0, 0.0), "바깥으로 15도": (15.0, 0.0), "안으로 15도": (-15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}
FING_L, FING_NEED = 15.0, 13.2                        # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
JD = dict(z1=(Z_F + AX_D, Z_REL), z2=(Z_STEP + 0.3, ZP - 0.6), r=(PO + CLR, PN + CLR), front=RHO_S, back=(PN - 0.3) * math.sqrt(2.0) + PN + CLR)      # 작은 풀리: 기둥이 버티는 두 곳, 구멍 반지름, 앞뒤 힘을 받는 반지름
JU = dict(z1=(WJ1, WJ1), z2=(W2, W2), r=(JT, JT), front=R_TH, back=R_PED)      # 큰 풀리(제 축 좌표). 앞으로 미는 힘은 멈춤 고리가 받음(손 10 뉴턴으로는 고리가 안 밀림)


def journals(loads, J):
    """부품에 걸리는 힘 [(힘 벡터, 자리)] → 두 버팀 자리의 높이마다 (아래 버팀 힘, 위 버팀 힘, 두 높이, 앞뒤 힘). 첫째는 기운 부품이 닿는 두 끝(가장 뒤와 가장 앞)"""
    out = []
    F = np.sum([f for f, _ in loads], axis=0)
    (a0, a1), (b0, b1) = J["z1"], J["z2"]
    for z1, z2 in ((a0, b1), (a1, b1), (a0, b0), (a1, b0)):
        M = np.sum([np.cross((p[0], p[1], p[2] - z1), f) for f, p in loads], axis=0)
        r2 = np.array([-M[1], M[0]]) / (z2 - z1)
        out.append((-F[:2] - r2, r2, z1, z2, float(F[2])))
    return out


def jfric(loads, J, e=0.0):
    """마찰 1 일 때 기둥 둘레 마찰의 돌림힘(n239 와 같음). 두 버팀 힘이 서로 반대쪽이면 구멍의 맨 뒤와 맨 앞 끝에서만 닿고, 같은 쪽이면 어디에나 닿으므로 가장 나쁜 자리로"""
    best = 0.0
    for i, (a, b, _, _, z) in enumerate(journals(loads, J)):
        if i == 0 or a @ b > 0:
            best = max(best, np.hypot(*a) * (J["r"][0] + e) + np.hypot(*b) * (J["r"][1] + e) + abs(z) * (J["back"] if z < 0 else J["front"]))
    return best


def push_at(p, z, side, fwd, sense=1.0):
    """자리 p 를 도는 쪽으로 1 로 미는 힘(비스듬한 각까지)과 그 자리"""
    a = math.degrees(math.atan2(p[1], p[0])) + 90.0 * sense - sense * side
    c = math.cos(fwd * DEG)
    return np.array([c * math.cos(a * DEG), c * math.sin(a * DEG), math.sin(fwd * DEG)]), (p[0], p[1], z)


@lru_cache(None)
def locks():
    """손으로 돌릴 때 잠기기 시작하는 마찰: {이름: (가장 작은 값, 어떻게)}. 큰 풀리는 뒤 턱이나 앞 턱의 가장자리를 손으로 바로 돌릴 때"""
    out = {}
    for nm, J, p, zs in (("손잡이", JD, (R_K, 0.0), (("가운데", HTOP - FING_L / 2), ("끝", HTOP))), ("큰 풀리의 턱", JU, (RF, 0.0), (("뒤 턱", 0.0), ("앞 턱", PW + LT)))):
        best = (99.0, "")
        for e, (zn, z), (sn, v), sense in itertools.product((-0.3, 0.0, 0.3), zs, SLANT.items(), (1.0, -1.0)):
            f, q = push_at(p, z, *v, sense)
            r = jfric([(f, q)], J, max(e, 0.0))
            if J is JU:                                                       # 풀리가 기울어 뒷면이 받침 단에 닿는 경우도(넘어뜨리는 돌림힘을 받침 단이 받음)
                A, S, M0 = (v[0] for v in gather([[(f, q)]]))
                for ws in (WJ1, W2):                                          # 앞으로 나오는 쪽의 멈춤 고리가 버티는 동안(고리가 밀릴 만큼 세면 옆 꼬치가 버팀)
                    V = float(np.linalg.norm(M0 - ws * np.array([-S[1], S[0]])))
                    P = (V - A * R_TH) / (R_PED + R_TH)
                    P, F = (P, A + P) if A + P > 0 else (-A, 0.0)
                    if F * HAND > PEG_PULL / 1.1:
                        P, F, _ = (float(v.max()) for v in seat(*gather([[(f, q)]])))
                    r = max(r, np.hypot(*S) * (JT + max(e, 0.0)) + P * R_PED + F * (R_TH if F * HAND <= PEG_PULL / 1.1 else CONE_ARM))
            best = min(best, (abs(_x(q, f)) / r, f"{zn} {sn}"))
        out[nm] = best
    return out


@lru_cache(None)
def hand_need(mu, z_end=False, side=0.0, fwd=0.0, load=1.0):
    """가장 센 고무줄을 걸고 큰 풀리의 턱 끝에 load 뉴턴 짐을 단 채 천천히 돌리는 손 힘(손잡이 자리 24곳, 두 쪽 가운데 가장 큰 것)"""
    T = pulls()[1]
    d, w = turn_need(T, mu, load) / RUB, masses(True)["작은 풀리"][0] * G_ACC
    z = HTOP - (0.0 if z_end else FING_L / 2)
    best, zb = 0.0, rest()[1]
    for k, s in itertools.product(range(24), (1.0, -1.0)):
        f, p = push_at(pol(R_K, 15.0 * k), z, side, fwd, s)
        q = abs(_x(p, f))
        still = [(np.array([0.0, 2 * T * math.cos(BETA) - w, 0.0]), (0.0, 0.0, zb))]
        lo, hi = 0.0, 200.0
        for _ in range(40):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if m * q >= d * RDB + mu * jfric(still + [(m * f, p)], JD) + w * R_K else (m, hi)
        best = max(best, hi)
    return best


# ═════════════════ 띠와 풀리 사이로 말려드는 손가락 ═════════════════


def loop_hull(circles):
    """원반 [(x, y, 반지름)] 들을 한꺼번에 감은 팽팽한 고리: (길이, 원반마다 감긴 각). 받침 함수 h(t) = max(x cos t + y sin t + r) 를 바뀌는 각마다 나눠 정확히 적분"""
    n, two_pi = len(circles), 2.0 * math.pi
    xs, ys, rs = zip(*circles)
    cuts = {0.0, two_pi}
    for i, j in itertools.combinations(range(n), 2):
        a, b, c = xs[i] - xs[j], ys[i] - ys[j], rs[j] - rs[i]
        d = math.hypot(a, b)
        if d == 0.0 or abs(c) > d:
            continue
        t, p = math.acos(c / d), math.atan2(b, a)
        cuts |= {(p + t) % two_pi, (p - t) % two_pi}
    angs, arcs, length = sorted(cuts), [0.0] * n, 0.0
    for lo, hi in zip(angs, angs[1:]):
        m = (lo + hi) / 2
        k = max(range(n), key=lambda i: xs[i] * math.cos(m) + ys[i] * math.sin(m) + rs[i])      # noqa: B023
        arcs[k] += hi - lo
        length += xs[k] * (math.sin(hi) - math.sin(lo)) - ys[k] * (math.cos(hi) - math.cos(lo)) + rs[k] * (hi - lo)
    return length, arcs


@lru_cache(None)
def nip_table(e=0.0):
    """손가락이 띠와 풀리 사이에 들어가 풀리를 따라 도는 온 바퀴에서 띠가 손가락을 누르는 힘. 띠의 길은 두 풀리와 손가락을 한꺼번에 감은 길(볼록 껍질)이고, 더 늘어난 만큼 당김이 커짐.
    손잡이를 10 뉴턴으로 밀 때 팽팽한 가닥의 당김을 두 가닥 모두에 넣음(띠는 안 미끄러지는 것으로 봄). 돌려줌 {(풀리, 손가락 지름): (힘, 각, 늘어난 길이, 팽팽한 가닥의 당김)}"""
    ru, rd, h = RB + e, RD + e, HAND * R_K / RD
    L0, out = loop_hull([(0.0, C, ru), (0.0, 0.0, rd)])[0], {}

    def force(nm, d, a):
        r, c = (ru, C) if nm == "큰 풀리" else (rd, 0.0)
        L, arcs = loop_hull([(0.0, C, ru), (0.0, 0.0, rd), (*pol(r + d / 2, a, (0.0, c)), d / 2)])
        S = 2 * pulls(L - L0 + 2 * math.pi * e)[1]
        T1 = min(S, (S + h) / 2)
        return 2 * T1 * math.sin(min(arcs[2], math.pi) / 2), a, L - L0, T1
    for nm, d in itertools.product(("큰 풀리", "작은 풀리"), (16.0, 12.0, 10.0, 7.5)):
        q = sorted((force(nm, d, a / 2) for a in range(720)), reverse=True)
        out[nm, d] = max(force(nm, d, b[1] + i * 0.05) for b in q[:3] for i in range(-12, 13))
    return out


# ═════════════════ 세기(한 손 50 뉴턴) ═════════════════
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


def big_loads():
    """큰 풀리(제 축 좌표)의 두 턱 가장자리와 드럼을 50 뉴턴으로 26 방향, 거기에 가장 센 고무줄 두 가닥"""
    T = pulls()[1]
    b = (rx((0.0, -2 * T, 0.0), -ALPHA), (0.0, 0.0, rest()[0]))
    return [[(HOLD * np.array(d), (*pol(r, 15.0 * i), z)), b] for r, z in ((RF, 0.0), (RF, FT), (RF, PW), (RF, PW + LT + 0.2), (RB, W_MID), (RH, HW)) for i in range(24) for d in DIRS]


def knob_loads():
    T = pulls()[1]
    b = (np.array([0.0, 2 * T, 0.0]), (0.0, 0.0, rest()[1]))
    z = HTOP - FING_L / 2
    return [[(HOLD * np.array(d), (*pol(R_K, 15.0 * i), z)), b] for i in range(24) for d in DIRS] + [[(HOLD * np.array(d), (*pol(RD, 15.0 * i), zz)), b] for i in range(24) for d in DIRS for zz in (ZB, Z_CONE)]


def gather(loads):
    """힘 묶음들 [[(힘, 자리)]] → (앞으로 미는 힘, 옆으로 미는 힘, 축의 원점 둘레 돌림힘의 x·y) 배열"""
    F = np.array([np.sum([f for f, _ in q], axis=0) for q in loads], float)
    M = np.array([np.sum([(p[1] * f[2] - p[2] * f[1], p[2] * f[0] - p[0] * f[2]) for f, p in q], axis=0) for q in loads], float)
    return F[:, 2], F[:, :2], M


def seat(A, S, M0, n=24):
    """큰 풀리(제 축)에 걸린 힘을 기둥과 받침 단이 나눠 받는 모습(gather 의 배열마다). 기둥 둘레에는 옆으로 미는 힘만(풀리가 기운 쪽의 끝 w = ws 에서), 넘어뜨리는 돌림힘은 뒷면이 받침 단(반지름 R_PED)에 닿는 힘 P 와 옆 꼬치가 머리에 걸리는 힘 F 의 짝이 받음
    (받침 단은 0.7~2도 기울 때 닿고 구멍 틈은 3도 넘게 기울어야 닿음). 옆 꼬치 둘은 축의 맞은편에 있고, 풀리가 앞으로 더 나오는 쪽(받침 단에 닿는 곳의 맞은편)이 먼저 걸림. 도는 데 따라 자리가 다르므로 n 곳.
    돌려줌 (P, F, M 홈의 뒤 끝에서 기둥이 받는 굽힘): 모양 (묶음, 2 * n)"""
    a = np.arange(n) * math.pi / n
    c = np.stack([np.cos(a), np.sin(a)], 1) * R_C
    out, k = [], R_PED ** 2 - R_C ** 2
    for ws in (WJ1, W2):
        M = M0 - ws * np.stack([-S[:, 1], S[:, 0]], 1)
        V = np.stack([M[:, 1], -M[:, 0]], 1)[:, None]
        got = []
        for s in (1.0, -1.0):
            W = A[:, None, None] * (s * c) + V
            g = (s * c * W).sum(2)
            P = (g + np.sqrt(g * g + k * (W * W).sum(2))) / k
            got.append((((s * c) * (P[..., None] * s * c + W)).sum(2) > 1e-6, P))
        (b1, P1), (b2, P2) = got
        one = (b1 < b2) | ((b1 == b2) & (P1 <= P2))
        P, cc = np.where(one, P1, P2), np.where(one[..., None], c, -c)
        u = P[..., None] * cc + A[:, None, None] * cc + V                     # 받침 단에 닿는 쪽: 기둥의 앞 끝이 풀리 구멍 안에서 이쪽으로 기움
        ok = (u * S[:, None, :]).sum(2) * (1.0 if ws == W2 else -1.0)         # 옆으로 미는 힘은 기운 쪽의 끝에 얹힘
        F = A[:, None] + P
        P, F = np.where(F < 0, -A[:, None], P), np.maximum(F, 0.0)           # 뒤로 눌러 받침 단 안쪽에 얹힘
        m = np.stack([cc[..., 1] * F - (ws - WN) * S[:, None, 1], -cc[..., 0] * F + (ws - WN) * S[:, None, 0]], 2)
        out.append((P, F, np.linalg.norm(m, axis=2), ok))
    (P1, F1, m1, k1), (P2, F2, m2, k2) = out
    one, two = k1 >= -1e-6, k2 >= -1e-6                                       # 어느 끝인지 가려지지 않으면 둘 다 봄
    one, two = one | ~(one | two), two | ~(one | two)
    return tuple(np.concatenate([p * one, q * two], axis=1) for p, q in ((P1, P2), (F1, F2), (m1, m2)))


def post_bends():
    """큰 풀리 기둥이 받는 굽힘의 최대: (홈, 가는 곳의 뿌리, 받침 단의 뿌리, 옆 꼬치가 머리에 걸리는 힘의 최대). 옆으로 미는 힘의 돌림힘을 기둥이 다 받는 경우와 받침 단이 나눠 받는 경우를 모두 봄"""
    Q = big_loads()
    A, S, M0 = gather(Q)
    _, _, Mf = gather([[(np.array([f[0], f[1], 0.0]), p) for f, p in q] for q in Q])      # 옆으로 미는 몫의 돌림힘
    _, F1, M1 = seat(A, S, M0)
    _, F2, _ = seat(A, 0 * S, M0 - Mf)
    at = lambda w: np.linalg.norm(Mf - w * np.stack([-S[:, 1], S[:, 0]], 1), axis=1)      # noqa: E731
    ax = F2.max(1) * R_C * (A > 0)                                            # 앞으로 당기는 몫: 옆 꼬치가 한쪽에 치우쳐 걸림
    neck, root = (max(float(np.hypot(at(w), ax).max()), float(M1.max()) + d) for w, d in ((WN, 0.0), (0.0, WN * float(np.linalg.norm(S, axis=1).max()))))
    thin = max(sum(math.hypot(f[0], f[1]) * max(p[2] - WJ1, 0.0) for f, p in q) for q in Q)
    return neck, thin, root, max(float(F1.max()), float(F2.max()))


def moment(loads, z):
    """높이 z 에서 기둥이 받는 굽힘(그 위의 모든 힘)과 앞으로 당기는 힘"""
    M = np.sum([np.cross((p[0], p[1], p[2] - z), f) for f, p in loads], axis=0)
    return float(np.hypot(M[0], M[1])), max(float(sum(f[2] for f, _ in loads)), 0.0)


def lip_hold(a):
    """앞 턱 고리의 가장자리 a 도 자리를 50 뉴턴으로 앞으로 당길 때 옆 꼬치가 핀 하나를 붙드는 가장 큰 힘. 맞은편 뒷면은 드럼의 가장자리에 눌리고, 핀 넷은 끌려 나온 만큼 나눠 받음"""
    p, r, on = pol(RF, a), pol(RB, a + 180.0), [True] * 4
    for _ in range(5):
        q = [np.array([1.0, x, y]) for (x, y), k in zip(PEGS, on) if k]
        A, b_ = np.zeros((4, 4)), np.array([HOLD, HOLD * p[0], HOLD * p[1], 0.0])
        A[:3, :3] = sum(np.outer(v, v) for v in q)
        A[:3, 3] = [-1.0, -r[0], -r[1]]
        A[3, :3] = [1.0, r[0], r[1]]
        x = np.linalg.lstsq(A, b_, rcond=None)[0]
        N = [float(x[:3] @ (1.0, *v)) for v in PEGS]
        if all((n > -1e-9) == k for n, k in zip(N, on)):
            break
        on = [n > -1e-9 for n in N]
    return max(N)


# ═════════════════ 기둥의 유한 요소(축대칭 + 옆 힘의 조화수 1) ═════════════════
FE_H, SOFT, E_VOID = 0.33, 0.05, 0.8                  # 칸 크기, 속 15퍼센트 채움의 굳기(속이 찬 것의 0.05배), 가는 구멍을 촘촘히 낸 곳의 굳기(구멍 몫 1할쯤)


def fe_post(prof, bore, zb, zlo, core, h=FE_H, r_out=20.0, arm=0.0, zone=()):
    """높이 zb 의 판 위에 선 기둥(바깥 모양 prof (반지름, 높이), 속 구멍 bore (높이, 반지름))의 꼭대기를 옆으로 밀 때의 겉면 응력 / 굽힘. 바깥 모양을 따라 휘는 네모 칸이라 둥근 모서리를 그대로 따름.
    벽 4겹(겉과 구멍 둘레 1.6)과 위아래 껍데기 1.2 는 속이 찬 것, 나머지 속은 굳기 core 배. zone: 가는 구멍으로 벽이 꽉 찬 곳 (반지름 둘, 높이 둘). 돌려줌 높이들, 겉면 응력 / 그 높이의 굽힘, 바깥 반지름, 속 반지름"""
    nu, g = 0.35, 1 / math.sqrt(3)
    lam, mu = nu / (1 + nu) / (1 - 2 * nu), 0.5 / (1 + nu)
    D = np.zeros((6, 6))
    D[:3, :3] = lam
    D[range(6), range(6)] += np.array([2 * mu] * 3 + [mu] * 3)
    p, b = np.array([q[:2] for q in prof if q[1] >= zb - 1e-9 and q[0] > 0.01], float), np.array(bore, float)
    top = p[p[:, 0] > p[-1, 0] + 0.59, 1].max() if p[-1, 1] - p[-2, 1] < 0.7 else p[-1, 1]
    rf = lambda t: np.interp(t, p[:, 1] + np.arange(len(p)) * 1e-7, p[:, 0])  # noqa: E731
    bf = lambda t: np.interp(t, b[:, 0], b[:, 1])                             # noqa: E731
    z = np.concatenate([np.linspace(zlo, zb, int(round((zb - zlo) / h)) + 1)[:-1], np.linspace(zb, top, int(round((top - zb) / (0.75 * h))) + 1)])
    nw, nc, m = max(2, round(WALL / h)), max(2, round(3.0 / h)), int(round((r_out - rf(zb)) / h / 1.5))
    ni = 2 * nw + nc
    X = []
    for t in z:
        a, c = float(rf(max(t, zb))), float(bf(t))
        w = min(WALL, (a - c) / 2 - 0.05)
        X.append(np.concatenate([np.linspace(c, c + w, nw + 1), np.linspace(c + w, a - w, nc + 1)[1:], np.linspace(a - w, a, nw + 1)[1:], a + (r_out - a) * np.linspace(0, 1, m + 1)[1:] ** 1.4]))
    X = np.array(X)
    nn, nz = X.shape[1], len(z)
    nd = 3 * nn

    def bm(P, x, y):
        """칸마다(…, 4, 2) 변형 행렬, 넓이 몫, 반지름"""
        n = np.array([(1 - x) * (1 - y), (1 + x) * (1 - y), (1 - x) * (1 + y), (1 + x) * (1 + y)]) / 4
        d = np.array([[-(1 - y), 1 - y, -(1 + y), 1 + y], [-(1 - x), -(1 + x), 1 - x, 1 + x]]) / 4
        J = d @ P
        q, r = np.linalg.solve(J, np.broadcast_to(d, J.shape[:-2] + d.shape)), P[..., 0] @ n
        B = np.zeros(P.shape[:-2] + (6, 12))
        nr = n / r[..., None]
        B[..., 0, 0::3], B[..., 1, 0::3], B[..., 1, 1::3], B[..., 2, 2::3] = q[..., 0, :], nr, nr, q[..., 1, :]
        B[..., 3, 0::3], B[..., 3, 2::3], B[..., 4, 0::3], B[..., 4, 1::3] = q[..., 1, :], q[..., 0, :], -nr, q[..., 0, :] - nr
        B[..., 5, 1::3], B[..., 5, 2::3] = q[..., 1, :], -nr
        return B, np.linalg.det(J), r
    Z = np.broadcast_to(z[:, None], X.shape)
    G = np.stack([X, Z], -1)
    P = np.stack([G[:-1, :-1], G[:-1, 1:], G[1:, :-1], G[1:, 1:]], -2)
    c, q = P[..., 0].mean(-1), P[..., 1].mean(-1)
    tt = np.linspace(z[0], z[-1], 1500)
    rr, bb = np.where(tt >= zb - 1e-9, rf(tt), 99.0), bf(tt)
    E = np.full(c.shape, core)
    for r0, r1, z0, z1 in zone:
        E[(c >= r0) & (c <= r1) & (q >= z0) & (q <= z1)] = max(core, E_VOID)
    for j in range(nz - 1):
        k = np.abs(tt - q[j, 0]) <= SKIN
        a = rr[k][np.abs(tt[k] - q[j, 0]).argmin()]
        E[j, (c[j] < bf(q[j, 0]) + WALL) | (c[j] > a - WALL) | (q[j] < zlo + SKIN) | (rr[k].min() < c[j]) | (bb[k].max() > c[j])] = 1.0
    E[z[:-1] >= zb - 1e-6, ni:] = 0.0                                         # 기둥 바깥의 빈 자리
    KE = np.zeros(P.shape[:2] + (12, 12))
    for x in (-g, g):
        for y in (-g, g):
            B, dj, r = bm(P, x, y)
            KE += (np.swapaxes(B, -1, -2) @ D @ B) * (r * dj * E * math.pi)[..., None, None]
    A, C_, f = np.zeros((nz, nd, nd)), np.zeros((nz - 1, nd, nd)), np.zeros((nz, nd))
    for i in range(nn - 1):
        s = slice(3 * i, 3 * i + 6)
        A[:-1, s, s] += KE[:, i, :6, :6]
        A[1:, s, s] += KE[:, i, 6:, 6:]
        C_[:, s, s] += KE[:, i, :6, 6:]
    A[z <= zb + 1e-6, nd - 3:, nd - 3:] += 1e7 * np.eye(3)
    A[z > zb - 1e-6, 3 * (ni + 1):, 3 * (ni + 1):] += np.eye(nd - 3 * (ni + 1))
    A += 1e-9 * np.eye(nd)
    a, c = X[-1, ni], X[-1, 0]
    I_, Ar = math.pi / 4 * (a ** 4 - c ** 4), math.pi * (a * a - c * c)
    for i in range(ni):
        for x in (-g, g):
            L, r = X[-1, i + 1] - X[-1, i], X[-1, i] + (1 + x) / 2 * (X[-1, i + 1] - X[-1, i])
            for k, n in ((0, (1 - x) / 2), (1, (1 + x) / 2)):
                w = n * r * L / 2 * math.pi
                f[-1, 3 * (i + k):3 * (i + k) + 3] += w * np.array([1 / Ar, -1 / Ar, -arm * r / I_])
    pp, qq = [], []
    a, v = A[0], f[0]
    for j in range(nz - 1):
        S = np.linalg.solve(a, np.column_stack([C_[j], v]))
        pp.append(S[:, :-1])
        qq.append(S[:, -1])
        a, v = A[j + 1] - C_[j].T @ S[:, :-1], f[j + 1] - C_[j].T @ S[:, -1]
    u = np.zeros((nz, nd))
    u[-1] = np.linalg.solve(a, v)
    for j in range(nz - 2, -1, -1):
        u[j] = qq[j] - pp[j] @ u[j + 1]
    e = np.concatenate([u[:-1, 3 * ni - 3:3 * ni + 3], u[1:, 3 * ni - 3:3 * ni + 3]], 1)
    sg = np.abs(np.einsum("k,jkl,jl->j", D[2], bm(P[:, ni - 1], 1.0, 0.0)[0], e))
    ok, zm = z[:-1] >= zb - 1e-6, (z[:-1] + z[1:]) / 2
    return zm[ok], sg[ok] / (top - zm[ok] + arm), rf(zm[ok]), bf(zm[ok])


def from_plate(pts, z):
    """돌린 옆모습에서 판의 윗면(높이 z) 위쪽만"""
    return pts[max(i for i, q in enumerate(pts) if abs(q[1] - z) < 1e-6):]


def small_env(z):
    """작은 풀리 기둥이 높이 z 들에서 받는 가장 큰 굽힘(모든 짐, 두 버팀 자리의 모든 짝)"""
    out, low = np.zeros(len(z)), z <= Z_F + AX_D
    for q in knob_loads():
        for i, (a, b, z1, z2, _) in enumerate(journals(q, JD)):
            if i == 0 or a @ b > 0:
                out = np.maximum(out, np.hypot(*(-b[:, None] * np.maximum(z2 - z, 0) - a[:, None] * np.maximum(z1 - z, 0))))
        out[low] = np.maximum(out[low], [moment(q, t)[0] for t in z[low]])
    return out


@lru_cache(None)
def post_rows(h=FE_H):
    """두 기둥의 자리마다 {이름: (고른 재료의 응력, 속을 무르게 본 응력, 높이)}"""
    out = {}
    for i, core in enumerate((1.0, SOFT)):
        z, k, r, b = fe_post(from_plate(small_profile(), Z_BASE), small_bore(), Z_BASE, 0.0, core, h, arm=6.0)
        s = k * small_env(z) + HOLD / (math.pi * (r * r - b * b))
        rows = {n: (z, s, lo, hi) for n, lo, hi in (("작은 풀리 기둥의 뿌리", Z_BASE, 14.0), ("작은 풀리 기둥이 가늘어지는 곳", 14.0, 31.0), ("작은 풀리 기둥의 홈", 31.0, ZLIP - 1.0), ("작은 풀리 기둥의 가는 곳", ZLIP, ZP - 2.5))}
        z, k, r, b = fe_post(from_plate(big_profile(), 0.0), big_bore(), 0.0, -9.0, core, h, zone=[(BU, VOIDS[-1][0] + WALL, -9.0, 0.0)])
        neck, thin, root, F = post_bends()
        s = k * np.interp(z, (0.0, WN, WJ1), (root, neck, thin)) + (z < WH) * F / (math.pi * (r * r - b * b))      # 앞으로 미는 힘은 옆 꼬치가 머리에 전함
        rows |= {n: (z, s, lo, hi) for n, lo, hi in (("큰 풀리 기둥의 뿌리와 홈", 0.0, WA + 1.0), ("큰 풀리 기둥의 가는 곳", WH, WT - 3.0))}
        for n, (z, s, lo, hi) in rows.items():
            q = (z >= lo) & (z < hi)
            out.setdefault(n, []).append((float(s[q].max()), round(float(z[q][s[q].argmax()]), 1)))
    return {n: (a[0], b[0], b[1]) for n, (a, b) in out.items()}


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    kt, rows = 1.5, []
    rows.append(("손잡이 뿌리(옆으로)", kt * HOLD * (HTOP - FING_L / 2 - Z_K) / tube(KN, H_BORE), LIM_X))
    rows += [(n, max(a, b), LIM_X) for n, (a, b, _) in post_rows().items()]                  # 고른 재료와 속을 무르게 본 것 가운데 나쁜 쪽
    lo = knob_loads()
    M1 = max(moment(q, Z_BASE)[0] for q in lo)
    # 큰 풀리의 기둥(받침 단이 먼저 받쳐 줌)
    F = post_bends()[3]
    lp = 2 * math.sqrt(RHD ** 2 - (DO - SKR0) ** 2)
    rows.append(("큰 풀리 기둥의 머리(앞으로)", kt * F * (DO - 2.4 * math.cos(HD_A * DEG) - RN) * 6 / (lp * (W_SH0 + (RHD - RN) / math.tan(math.pi / 3) - WA) ** 2), LIM_X))
    M2 = float(np.linalg.norm(gather(big_loads())[2] + ZU * np.stack([-gather(big_loads())[1][:, 1], gather(big_loads())[1][:, 0]], 1), axis=1).max())
    rows.append(("받침판이 기둥 둘레에서 굽음", max(beta_post(M1, R_RING - 2.0, Z_BASE), beta_post(M2, R_PED, Z_BASE)), LIM_P))
    zs = math.pi * K.SKEWER_D ** 3 / 32
    lp = 2 * math.sqrt(RB0 ** 2 - (DO - SKR0) ** 2)                           # 옆 꼬치가 풀리 구멍을 건너지르는 길이
    N = max(lip_hold(a) for a in range(0, 360, 5))
    rows.append(("옆 꼬치(기둥 머리에 걸릴 때)", F * lp / 4 / zs, LIM_SK))
    rows.append(("옆 꼬치(앞 턱을 앞으로)", N * 2 * (PEG_R + PEG_G + 0.4) / 4 / zs, LIM_SK))
    f = SKR0 + 0.3
    side = PEG_R - f                                                          # 핀에서 꼬치 구멍 양옆에 남는 살
    seg = math.acos(f / PEG_R) * PEG_R ** 2 - f * math.sqrt(PEG_R ** 2 - f ** 2)
    end = PEG_L - (PW + 0.2 - WL) - f                                      # 구멍 뒤에 남는 살
    rows.append(("앞 턱의 긴 핀(꼬치 구멍 옆이 당겨짐)", kt * N / (2 * seg), LIM_X))
    rows.append(("앞 턱의 긴 핀(꼬치 구멍 뒤의 살이 굽음)", N * 2 * f / 8 * 6 / (1.5 * PEG_R * end ** 2), LIM_X))
    m = lip_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, LT))       # 핀이 위를 보게(잘라 셀 때는 핀을 빼고 판만)
    m = m.trim_by_plane((0.0, 0.0, -1.0), -LT)
    rows.append(("앞 턱 고리를 앞으로(고리 판의 굽힘)", max(plate_rows(m, a, 0.0, RF - 3.0, RF)[0] for a in range(0, 360, 10)), LIM_P))
    rows.append(("앞 턱의 가장자리(골 자리의 얇은 살)", HOLD * (RF - R_GAP) / (2 * (RF - R_GAP) * slab(1.0, LT - GAP_D, 0.0)), LIM_P))
    q = RF - RB
    rows.append(("뒤 턱의 가장자리(옆 꼬치 구멍 아래의 살)", HOLD * K.FIT_D / 8 / (q * slab(1.0, WL - K.FIT_D / 2, 0.0)), LIM_P))
    rows.append(("앞 턱의 핀 하나에 다 걸릴 때(고리를 억지로 돌림)", kt * HOLD * RF / PEG_A * 5.0 / 2 / tube(PEG_R, 0.0), LIM_X))
    w = 2 * math.pi * R_GAP / N_GAP - GAP_W                                   # 골과 골 사이의 살
    rows.append(("골 사이의 살 하나에 다 걸릴 때(옆으로)", kt * HOLD * GAP_D / 2 * 6 / ((RF - R_GAP) * w ** 2), LIM_X))
    span = 2 * math.sqrt((PO + CLR) ** 2 - (RHO_S - SKR0) ** 2)
    rows.append(("작은 풀리의 가로 꼬치(앞으로)", HOLD * span / 4 / zs, LIM_SK))
    lp = 2 * math.sqrt((PO - REL) ** 2 - (RHO_S - SKR0) ** 2)
    rows.append(("작은 풀리 기둥 홈의 앞 입술(앞으로)", kt * HOLD * (PO - REL - PG) * 6 / (lp * (ZLIP - ZG1) ** 2), LIM_X))
    rows.append(("드럼 벽이 가로 꼬치 구멍 앞에서 뜯김(전단을 당김으로 고침)", math.sqrt(3) * HOLD / (2 * 2 * WALL * (Z_K - ZS - 4.0)) * kt, LIM_X))
    return rows


@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 손잡이 끝, 큰 풀리의 턱 가장자리, 작은 풀리에 걸릴 때 받침 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([K.hole(h) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    pts = {"손잡이 끝": [(*pol(R_K, 15.0 * i, (0.0, YL)), HTOP) for i in range(24)], "작은 풀리": [(*pol(RD, 15.0 * i, (0.0, YL)), Z_CONE) for i in range(24)],
           "큰 풀리의 턱": [tuple(up_pt((*pol(RF, 15.0 * i), z))) for i in range(24) for z in (0.0, PW + LT + 0.2)]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, DIRS):
            r = np.array([(p[0], p[1], p[2])]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            f = np.maximum(M, 0.0) * share
            out[nm] = max(out.get(nm, (0.0,)), (float(f.max()), tuple(np.round(p, 1)), tuple(np.round(d, 2)), tuple(np.round(hull[int(f.argmax())]))), (HOLD * max(d[2], 0.0) / len(H_B),), key=lambda v: v[0])
    return out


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
        dw, r2 = (np.roll(w, -1) - w + math.pi) % (2 * math.pi) - math.pi, np.roll(r, -1, axis=0)
        wide = np.abs(dw) * far_[b] + np.linalg.norm(r2 - r, axis=1)
        if max(np.ptp(A[gb]), np.ptp(C[gb], axis=0).max(), np.ptp(C[ga], axis=0).max()) == 0:      # 나 는 가만히 있고 가 는 제자리에서 돌기만 함: 가 에서 보면 나 가 가 의 축 둘레로 도니, 축에서 가장 먼 점까지로 더 바짝 잡은 한도
            wide = np.minimum(wide, np.abs(dw) * (max(np.hypot(*(shapely.get_coordinates(G[b][0]) - C[ga][0]).T)) + 0.01))
        return wide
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
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히). 두 몸의 자세와 점이 모두 같으면(세 번째 몸만 다른 길) 앞서 잰 것을 그대로 씀"""
        who = memo.get("same")
        if who is not None:
            key = (a, b, half, J.tobytes(), *(q[bodies[o][0]].tobytes() for o in (a, b) for q in (A, C)))
            if key not in who:
                who[key] = slack_(a, b, J, near, cum)
            return who[key]
        return slack_(a, b, J, near, cum)

    def slack_(a, b, J, near, cum):
        f, kc = np.full((n, len(J)), 50.0), np.arange(0, n, S)
        step_ = np.array([cum[min(k + S, n)] - cum[k] for k in kc])
        co, low, seen_ = [], np.zeros(len(J)), 0.0                       # low: 마지막으로 잰 틈에서 그 뒤 옮겨 간 거리만큼 0 쪽으로 당긴 것(참 틈은 0 에서 이만큼은 떨어져 있어 부호가 그대로)
        for i, k in enumerate(kc):
            low, seen_ = np.sign(low) * np.maximum(np.abs(low) - (cum[k] - seen_), 0.0), cum[k]
            q = np.nonzero(np.abs(low) <= max(step_[i], step_[i - 1]) + 1e-3)[0]      # 이 걸음 묶음에서 0 을 지날 수 있는 점만 다시 잼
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
        ds, cand, kill = travel(bodies[a][0], bodies[b][0]), [], {}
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
            last = -1                                             # 마지막으로 지름 16 손가락이 들어갈 수 있던 자세(가까운 자세부터 조금씩, 찾으면 멈춤: 온 길을 다 재는 것과 같은 답)
            for m0 in range(0, len(back), 24):
                bk = back[m0:m0 + 24]
                p16, got = at(a, bk, np.full(len(bk), J[j]), np.full(len(bk), fing / 2)), np.ones(len(bk), bool)
                for o in sorted([b] + obs, key=lambda o: -kill.get(o, 0)):    # 앞서 많이 막은 몸부터(모두 비켜야 하므로 차례는 답과 상관없음)
                    if got.any():
                        w0 = int(got.sum())
                        got[got] = dist(p16[got], G[o][bk[got]]) >= fing / 2 - (0.0 if o == b else 0.3)
                        kill[o] = kill.get(o, 0) + w0 - int(got.sum())
                if got.any():
                    last = m0 + int(np.argmax(got))
                    break
            if last < 0:
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:last + 1]                                # 마지막으로 들어갈 수 있던 자세부터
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


# ═════════════════ 손가락 끼임(굳은 부품끼리) ═════════════════
def u_center(w):
    """숙은 축 위의 자리 w 를 앞에서 본 자리"""
    return (0.0, float(up_pt((0.0, 0.0, w))[1]))


def nip_bodies(cfg, e=0.0):
    # 받침 꼬치 돋움은 움직이는 것에서 손가락(16)이 넉넉히 드나드는 먼 것은 뺌(끼일 수 없음)
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽(제 축이 원점), 앞면 높이). e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    zf = lambda w, r: float(up_pt((0.0, r, w))[2])                            # noqa: E731
    out = {"작은 풀리": ("D", fat(circ(RD)), Z_K), "손잡이 팔": ("D", fat(arm_plan()), Z_DOME + RD), "손잡이": ("D", fat(circ(KN, (R_K, 0.0))), HTOP),
           "작은 풀리의 가로 꼬치": ("D", fat(box(RHO_S - SKR, -SK_PL / 2, RHO_S + SKR, SK_PL / 2)), ZS + SKR)}
    f = K.FIT_D / 2
    slot = unary_union([box(-50, y - f, 50, y + f) for y in (DO, -DO)]).difference(circ(RB))      # 뒤 턱 가장자리에 옆 꼬치가 드나드는 트임
    out["뒤 턱"] = ("U0", fat(circ(RF).difference(slot)), zf(FT, RF))
    if cfg == "앞":
        out["앞 턱"] = ("U2", fat(circ(RF).difference(circ(RH + LG))), zf(PW + LT, RF))
    else:
        pin = unary_union([circ(PEG_R + PEG_G, q) for q in PEGS])              # 끝까지 뚫린 핀 구멍(손가락이 뒤의 받침판까지 닿을 수 있음)
        out["드럼 앞면의 구멍"] = ("U1", fat(circ(RB).difference(pin)), zf(PW, RB))
        out["뒤 턱"] = ("U0", fat(circ(RF).difference(slot).difference(pin)), zf(FT, RF))
    out["큰 풀리의 가운데 통"] = ("U3", fat(circ(RH)), zf(HW, RH))
    out["멈춤 고리와 가운데 꼬치"] = ("fix", fat(circ(K.RING_OD / 2, u_center(HW + AX + RING_T))), zf(W_AX, SKR))
    out["받침 단"] = ("fix", fat(circ(R_PED, u_center(0.0))), zf(0.0, R_PED))
    out["받침판"] = ("fix", fat(base_plan()), Z_BASE)
    out["받침 꼬치 돋움"] = ("fix", fat(unary_union([circ(6.0, K.hole(h)) for h in H_B if min(math.dist(K.hole(h), U0[:2]) - RF, math.dist(K.hole(h), (0.0, YL)) - R_K - KN) < 6.0 + FING_D + 3.0])), SK_BACK + SK_AN)
    out["바닥판"] = ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0)
    return out


U_AT = {"U0": FT / 2, "U1": PW, "U2": PW + LT / 2, "U3": HW}


LEAN = {"마주": (0.0, -1.0), "벌어짐": (0.0, 1.0), "왼쪽": (-1.0, 0.0)}      # 큰 풀리가 기우는 쪽(손잡이는 늘 그 반대쪽). 앞에서 본 모양이 모두 좌우 대칭이라(mirror_gap 로 잼) 오른쪽은 왼쪽과 같음


def lean_at(gr, w, lean):
    """구멍 틈과 뽑기 오차만큼 기운 부품의 가운데가 옮겨 간 자리: 큰 풀리는 제 축 자리 w, 작은 풀리는 손잡이 끝에서"""
    if not lean:
        return 0.0, 0.0
    a = TILT_U * DEG * (w - HW / 2) + AXIS_E * DEG * w if gr[0] == "U" else -(TILT_D * DEG * (HTOP - (Z_F + ZP) / 2) + AXIS_E / 2 * DEG * HTOP)
    return a * LEAN[lean][0], a * LEAN[lean][1]


def pinch(cfg, e=0.0, lean=""):
    """공통 셈(예외 없음: first=False, open_max=180). 앞 턱이 있을 때와 없을 때 모두 손잡이 한 바퀴와 큰 풀리 반 바퀴를 넘게(손잡이 0.5도마다) 본 뒤, 가장 센 자리마다 앞뒤 15도를 0.05도, 점 간격 0.03 mm 로 다시. 지름 16(12 까지)과 10(7.5 까지). 돌려줌 둘씩 {짝: (힘, 벌어진 각, 점, 손잡이 각)}"""
    B, out = nip_bodies(cfg, e), ({}, {})
    full = 190.0 / RATIO                                                      # 큰 풀리와 앞 턱은 반 바퀴 돌리면 똑같은 모양(turn_twice 로 잼)이라 반 바퀴 남짓이 온 바퀴와 같음. 손잡이로는 한 바퀴를 넘음(467도)

    def run(ths, bodies, cyc, kw, o, **fine):
        def place(gr, k):
            if gr == "fix":
                return 0.0, (0.0, 0.0)
            c, q = (0.0, YL) if gr == "D" else u_center(U_AT[gr]), lean_at(gr, U_AT.get(gr, 0.0), lean)
            return (1.0 if gr == "D" else RATIO) * ths[k] * DEG, (c[0] + q[0], c[1] + q[1])
        d = abs(ths[1] - ths[0]) * DEG * R_K
        same = {frozenset((a, b)) for a in bodies for b in bodies if bodies[a][0][0] == "U" == bodies[b][0][0] or cfg == "앞" and "앞 턱" not in (a, b)}      # 큰 풀리와 앞 턱은 한 몸처럼 같이 돎(숙은 축 때문에 앞에서 본 가운데만 조금씩 다름). 앞 턱이 안 든 짝은 앞 턱을 뺐을 때(가리는 것이 없어 더 엄함) 봄
        q = pinch_ref(bodies, place, len(ths), lambda a, b: np.full(len(ths), d), step=fine.get("step", 0.5), fine=fine.get("fine", FINE), cyclic=cyc, skip=same, first=False, open_max=180.0, **kw)
        for k, v in q.items():
            if v["F"] > o.get(k, (0.0,))[0]:
                o[k] = (float(v["F"]), float(v["ang"]), v["pt"], round(float(ths[v["at"][0]]), 2))
    for o, kw in zip(out, ({}, dict(fing=10.0, squeeze=7.5))):
        n = int(round(full / (1.0 if lean else 0.5)))                          # 기울기 끝은 손잡이 1도마다 훑고, 다시 보기는 똑같이 촘촘히
        run(np.arange(n) * full / n, B, False, kw, o)
        for k in list(o):
            c = o[k][3]
            run(np.arange(c - 15.0, c + 15.0, 0.05), {q: B[q] for q in k}, False, kw, o, step=0.03, fine=0.03)
    return out


def mirror_gap():
    """끼임 셈의 윤곽을 좌우로(손잡이 쪽은 제 축 둘레로) 뒤집었을 때 다른 넓이의 최대"""
    flip = lambda g, sx, sy: affinity.scale(g, sx, sy, origin=(0, 0))         # noqa: E731
    return max(float(g.symmetric_difference(flip(g, 1, -1) if gr == "D" else flip(g, -1, 1)).area) for c in CFG for gr, g, _ in nip_bodies(c).values())


def near_pair():
    """앞에서 본 손잡이와 앞 턱의 가장 가까운 틈: 그린 대로, 기울기 끝, 기울기 끝에 0.3 mm 큰 부품까지"""
    y = u_center(U_AT["U2"])[1] - RF - (YL + R_K + KN)
    d = lean_at("U2", U_AT["U2"], "벌어짐")[1] - lean_at("D", 0.0, "벌어짐")[1]
    return y, y - d, y - d - 0.6


def lip_nip(e=0.0):
    """앞 턱 고리를 끼우거나 빼다가 고리와 드럼 사이의 손가락(16 → 12, 10 → 7.5)을 누르는 힘. 손 10 뉴턴이 고리 가장자리 한 곳을 누르거나(뺄 때는 당기거나) 15도 비스듬히.
    핀이 구멍에 들어간 동안 고리는 틈만큼만 기울고, 손가락 맞은편 핀이 구멍 벽에 걸려(누르는 힘 N 의 마찰 2 μ N) 지렛대가 됨. 손가락에서 핀까지의 거리 d 는 한 번 기우는 동안 16 이 들어가고 12 까지 눌릴 수 있는 만큼 멀어야 함.
    핀이 안 들어간 동안은 고리를 아래로 붙드는 것이 없어 손 힘보다 세게 못 누름. 돌려줌 (힘, 손가락, 핀에서 손가락, 끼울 때·뺄 때, 마찰)"""
    c, best = PEG_G + e / 2, (HAND, 16.0, 0.0, "곧게", 0.0)
    for (big_, small_), ang in itertools.product(((16.0, 12.0), (10.0, 7.5)), range(0, 180, 5)):
        for x, y in PEGS:
            p = x * math.cos(ang * DEG) + y * math.sin(ang * DEG)
            for g in np.arange(small_, big_ + 1e-9, 0.1):                     # 걸린 핀 자리에서 고리와 드럼의 틈
                L = PEG_L + 0.2 - g
                if L <= 0.5:
                    continue
                lim = math.tan(min(2 * c / L, 0.7))
                d = max((g - small_) / lim, (big_ - g) / lim, 0.1)
                for side, tip in itertools.product((1.0, -1.0), (0.0, 15.0, -15.0)):
                    if d > RF + side * -p:
                        continue                                              # 그쪽에는 그만큼 먼 자리가 없음
                    for up_, mu in itertools.product((1.0, -1.0), MUS):
                        arm = (RF - side * p) if up_ > 0 else (RF + side * p)  # 누르는 자리(손가락 쪽 가장자리), 당기는 자리(맞은편 가장자리)
                        M = HAND * (arm * math.cos(tip * DEG) + (g + LT) * abs(math.sin(tip * DEG)))
                        if up_ > 0:
                            n = max(M - HAND * d, 0.0) / (L + 2 * mu * d)
                            F = HAND + 2 * mu * n
                        else:
                            F = max((M - HAND * L / (2 * mu)) / (d + L / (2 * mu)), 0.0)
                        best = max(best, (F, big_, d, "끼울 때" if up_ > 0 else "뺄 때", mu))
    return best


def strand_rows(e=0.0):
    """곧은 가닥에 걸린 손가락: 가닥의 어느 자리에서든 손가락 하나 굵기만큼 가닥을 밀어낸 채 풀리와 가닥 사이에 끼일 때 누르는 힘의 최대(가장 짧고 넓고 두껍고 굳은 고무줄, 손 10 뉴턴). 돌려줌 (힘, 손가락, 작은 풀리 쪽 끝에서의 거리, 가닥의 당김)"""
    ru, rd, h, best = RB + e, RD + e, HAND * R_K / RD, (0.0,)
    L0 = loop_hull([(0.0, C, ru), (0.0, 0.0, rd)])[0]
    b = math.asin((ru - rd) / C)
    n, t = np.array([math.cos(b), -math.sin(b)]), np.array([math.sin(b), math.cos(b)])      # 가닥의 바깥쪽, 가닥을 따라 위쪽
    for d in (16.0, 12.0, 10.0, 7.5):
        for u in np.arange(0.0, C * math.cos(b) + 0.01, 0.25):
            q = n * (rd + d / 2) + t * u                                      # 안쪽 면이 가닥이 있던 줄에 닿은 손가락
            L, arcs = loop_hull([(0.0, C, ru), (0.0, 0.0, rd), (float(q[0]), float(q[1]), d / 2)])
            S = 2 * pulls(L - L0 + 2 * math.pi * e)[1]
            T1 = min(S, (S + h) / 2)
            best = max(best, (2 * T1 * math.sin(min(arcs[2], math.pi) / 2), d, float(u), T1))
    return best


def strand_max():
    """곧은 가닥에 손가락이 걸릴 때: 줄은 두 쪽으로 당기는 힘의 합보다 세게 못 누름(손가락 하나 굵기만큼 더 늘어난 것까지 넣은 가장 센 당김의 두 배)"""
    return max(2 * v[3] for e in (0.0, 0.3, -0.3) for v in nip_table(e).values())


# ═════════════════ 입체로 확인 ═════════════════
def off_band():
    """앞 턱이 없을 때 띠가 드럼 앞 끝에 반쯤 걸친 모습"""
    q = [v for v in belt_walk("없음") if v[1] < PW][-1]
    return band_solid("없음", wu=float(q[1]), zd=float(q[2]))


@lru_cache(None)
def extent():
    bs = [m.bounding_box() for t in range(0, 360, 30) for m in movers((t, "앞")).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def _over():
    """모든 부품·꼬치·고무줄·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수)"""
    st, worst, who, n = statics(), 0.0, "", 0
    todo = [(f"{a}~{b}", st[a], st[b]) for a, b in itertools.combinations(st, 2) if {a, b} != {"뒤판", "바닥판"}]
    band = {"앞": [band_solid("앞"), band_solid("앞", t=BAND_T[1], w=BAND_W[1])], "없음": [off_band(), band_solid("없음", wu=W_MID, zd=rest()[1])]}
    for c in CFG:
        todo += [(f"고무줄~{k}", b, m) for b in band[c] for k, m in st.items()]
        for t in np.arange(0.0, 360.0, 7.5):
            m = movers((float(t), c))
            n += 1
            todo += [(f"{a}~{b}(손잡이 {t:.0f}도, {c})", m[a], st[b]) for a in m for b in st] + [(f"{a}~{b}(손잡이 {t:.0f}도, {c})", m[a], m[b]) for a, b in itertools.combinations(m, 2)]
            todo += [(f"고무줄~{a}(손잡이 {t:.0f}도, {c})", b, m[a]) for b in band[c] for a in m]
    for nm, a, b in todo:
        v = hit(a, b)
        if v > worst:
            worst, who = v, nm
    return worst, who, n


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


def keep_report():
    """앞으로 당길 때 부품마다 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, out, ax = statics(), {}, tuple(rx((0.0, 0.0, 1.0), ALPHA))
    for c, t in itertools.product(CFG, range(0, 360, 60)):
        d = movers((float(t), c))
        todo = [("작은 풀리", d["작은 풀리"] + d["작은 풀리의 가로 꼬치"], (0.0, 0.0, 1.0), [st["받침판"]]), ("큰 풀리(고리가 밀려도 옆 꼬치로)", d["큰 풀리"] + d["옆 꼬치"], ax, [st["받침판"]]), ("큰 풀리(살살, 고리로)", d["큰 풀리"], ax, [st["멈춤 고리"]])]
        if c == "앞":
            todo.append(("앞 턱", d["앞 턱"], ax, [d["옆 꼬치"]]))
        for k, m, w, oth in todo:
            z, v = _first(m, oth, w)
            q = out.get(k, (0.0, 1e9))
            out[k] = (max(q[0], z), min(q[1], v))
    return out


def lip_report():
    """띠를 앞으로 0.5 mm 밀었을 때 앞 턱과 겹치는 부피, 앞 턱이 없을 때 띠가 드럼을 다 벗어날 때까지 앞에서 막는 것과 겹치는 부피의 최대"""
    st = statics()
    a = hit(band_solid("없음", wu=rest()[0] + 0.5, zd=rest()[1]), movers((0.0, "앞"))["앞 턱"])
    m, b = movers((0.0, "없음")), 0.0
    for q in belt_walk("없음")[::25]:
        s = band_solid("없음", wu=float(q[1]), zd=float(q[2]))
        b = max(b, *(hit(s, o) for o in (*m.values(), *(v for k, v in st.items()))))
    return a, b


def tilt_solid(m, th, az, c):
    m = m.translate(tuple(-x for x in c)).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


def tilt_gaps():
    """두 풀리를 구멍 틈만큼 여덟 방향으로 기울이고 뒤로 끝까지 밀었을 때 이웃과의 가장 가까운 거리. 제 기둥과 낮은 턱, 가로 꼬치 둘레는 늘 닿으므로 뺌. 큰 풀리는 기둥이 뽑기 오차만큼 더 기운 것까지"""
    st, best = dict(statics()), (9e9, "")
    st["받침판"] = st["받침판"] - up(_cyl(R_PED + 0.01, -3.0, 0.01))              # 받침 단은 풀리의 기울기를 받아 주는 자리라 뺌
    cu, cd = tuple(up_pt((0.0, 0.0, HW / 2))), (0.0, YL, (Z_F + ZP) / 2)
    core_u = up(_cyl(RB0 + 0.1, -9.0, W2 + 6.0) + _cyl(RWEB + 0.1, 0.0, HW + 0.1))
    for c, t in itertools.product(CFG[:1], range(0, 360, 30)):                  # 앞 턱을 뺀 모습은 끼운 모습의 일부라 더 가까울 수 없음
        d = movers((float(t), c))
        U = d["큰 풀리"] + d["옆 꼬치"] + d["앞 턱"] if c == "앞" else d["큰 풀리"] + d["옆 꼬치"]
        D = d["작은 풀리"] + d["작은 풀리의 가로 꼬치"]
        for az in range(0, 360, 45):
            for nm, m, c_, th, core, back in (("큰 풀리", U, cu, TILT_U + AXIS_E, core_u, 0.1), ("작은 풀리", D, cd, TILT_D + AXIS_E / 2, _cyl(PF + 0.6, 0.0, 90.0, 0.0, YL), 0.3)):
                x = tilt_solid(m, th, az, c_).translate((0.0, 0.0, -back)) - core
                for k, o in [(k, o) for k, o in st.items() if k not in ("멈춤 고리", "가운데 꼬치") or nm == "작은 풀리"] + ([("작은 풀리", D)] if nm == "큰 풀리" else []):
                    if _bb_hit(x, o, min(best[0], 6.0)):
                        v = float(x.min_gap(o, min(best[0], 6.0)))
                        best = (v, f"{nm}~{k}") if v < best[0] else best
    return best


def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리(한 바퀴)"""
    st, best = statics(), (99.0, "")
    bare = st["받침판"] - _cyl(PF + 0.2, ZB, 90.0, 0.0, YL)                    # 작은 풀리의 기둥은 앞이 막힌 통 속
    for t in range(0, 360, 10):
        d = {**st, "받침판": bare, "고무줄": band_solid(), **{k: m for k, m in movers((float(t), "앞")).items() if not k.startswith("작은")}}
        q = pol(R_K, t, (0.0, YL))
        for a in range(0, 360, 45):
            f = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN + FING_D / 2, a, q), 32)
            for nm, m in d.items():
                if _bb_hit(f, m, min(best[0], 40.0)):
                    best = min(best, (float(f.min_gap(m, min(best[0], 40.0))), nm))
    return best


def turn_twice():
    """끼임 셈에 넣은 큰 풀리와 앞 턱의 윤곽을 축 둘레로 반 바퀴 돌렸을 때 처음과 다른 넓이의 최대"""
    return max(float(g.symmetric_difference(rot(g, 180.0)).area) for c in CFG for gr, g, _ in nip_bodies(c).values() if gr[0] == "U")


def grip_side():
    """손잡이를 옆에서 쥔 손가락(지름 16, 끝 15 mm)과 작은 풀리 자신의 거리: 손잡이를 도는 쪽으로 미는 두 자리의 작은 것, 손잡이 둘레 가운데 손가락이 들어가는 몫"""
    m = drive_local().trim_by_plane((0.0, 0.0, 1.0), Z_K + 0.05) - _cyl(KN + 0.01, Z_K, HTOP + 1, R_K, 0.0)      # 손가락 끝은 팔의 앞면에 얹힘
    tip = _cone(FING_D / 2 - 2.0, FING_D / 2, HTOP - FING_L + 0.1, HTOP - FING_L + 2.1, n=32) + _cyl(FING_D / 2, HTOP - FING_L + 2.0, HTOP, n=32)      # 손가락 끝은 둥글어 끝 2 mm 를 좁힘(손잡이 뿌리를 둥글린 살과 안 겹치게)
    g = {a: float(tip.translate((*pol(KN + FING_D / 2, a, (R_K, 0.0)), 0.0)).min_gap(m, 20.0)) for a in range(0, 360, 5)}
    return min(g[90], g[270]), sum(v > 0 for v in g.values()) / len(g)


def pin_grip():
    """만든 입체에서 잰, 옆 꼬치가 꼭 끼는 길이(꼬치보다 가늘게 뚫린 데가 없는지와 함께): 꼬치를 조금 굵게(꼭 맞는 구멍보다 한쪽 0.05 더) 했을 때 걸리는 x 의 (처음, 끝), 꼬치 끝"""
    m = pulley_local()
    r = K.FIT_D / 2 + 0.05
    x = [float(a) for a in np.arange(-32.0, 32.0, 0.25) if (_cyl(r, a, a + 0.25, n=32).rotate((0.0, 90.0, 0.0)).translate((0.0, DO, WL)) ^ m).volume() > 0.05]
    return min(x), max(x) + 0.25


# ═════════════════ 보임(실제 입체에 눈길을 쏘아 셈) ═════════════════
EYE = tuple(np.array([3.3, 2.5 - 2.12, 1.6]) * SC + np.array([0.0, U0[1], 0.0]))      # 원본 모델에서 처음 보는 눈의 자리(큰 풀리 축에서 본 자리를 같은 비로)


def visible(P, solids, eye):
    """점마다 눈에서 곧게 그은 줄이 입체에 안 막히는가(세모마다 셈)"""
    tri = np.concatenate([(lambda m: np.asarray(m.vert_properties, float)[:, :3][np.asarray(m.tri_verts)])(m.to_mesh()) for m in solids])
    o, out, P = np.array(eye, float), [], np.asarray(P, float)
    z = P.mean(0) - o
    z = z / np.linalg.norm(z)
    x = np.cross(z, (0.3, 0.9, 0.1))
    x = x / np.linalg.norm(x)
    flat = lambda v: (v @ np.stack([x, np.cross(z, x)], 1)) / np.maximum(v @ z, 1e-9)[..., None]      # noqa: E731  눈에서 본 그림판 위의 자리
    side, lo, hi = ((tri - o) @ z).min(1) <= 1e-6, flat(tri - o).min(1) - 1e-6, flat(tri - o).max(1) + 1e-6      # 눈 옆이나 뒤까지 걸친 세모는 늘 셈
    F = flat(P - o)
    for k, (p, f) in enumerate(zip(P, F)):
        if k % 16 == 0:                                                       # 이웃한 점 열여섯 개마다 먼저 한꺼번에 추림
            g = np.nonzero(side | ((lo <= F[k:k + 16].max(0)) & (F[k:k + 16].min(0) <= hi)).all(1))[0]
        w = tri[g[side[g] | ((lo[g] <= f) & (f <= hi[g])).all(1)]]                        # 그림판에서 그 점을 품을 수 있는 세모만(줄이 뚫는 세모는 모두 여기 듦: 답은 같음)
        a, e1, e2 = w[:, 0], w[:, 1] - w[:, 0], w[:, 2] - w[:, 0]
        d = p - o
        h = np.cross(d, e2)
        det = (e1 * h).sum(1)
        ok = np.abs(det) > 1e-12
        inv = np.where(ok, 1.0 / np.where(ok, det, 1.0), 0.0)
        s = o - a
        u = (s * h).sum(1) * inv
        q = np.cross(s, e1)
        v, t = q @ d * inv, (e2 * q).sum(1) * inv
        out.append(not bool((ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-6) & (t < 1 - 2e-3)).any()))
    return np.array(out)


def seen(turns=12):
    """요점마다 보이는 몫의 한 바퀴 최소. 모두 원본 모델을 처음 볼 때의 눈 자리에서. 눈 쪽을 보는 면(감긴 띠의 겉면이 눈을 향하는 곳)에서 셈: 띠의 앞 옆이 앞 턱에 닿는 줄, 드럼에 얹힌 띠의 겉면, 띠와 뒤 턱 사이의 빈 드럼, 앞 턱이 없을 때 드럼 밖으로 나온 띠"""
    X = Axle(U0, ALPHA, 0.0, RB)
    s, out = rest()[0], {}
    half = off_w()

    def line(r, w, eye=EYE):
        """반지름 r, 자리 w 의 감긴 둘레 가운데 눈을 향하는 점들"""
        P = []
        for a in np.arange(-BETA / DEG, 180 + BETA / DEG, 2.0):
            n = math.cos(a * DEG) * X.e1 + math.sin(a * DEG) * X.e2
            p = X.c + r * n + w * X.a
            if n @ (np.array(eye) - p) > 0:
                P.append(p)
        return P
    many = lambda r, a, b: [p for w in np.linspace(a, b, 7) for p in line(r, w)]      # noqa: E731
    items = {"띠가 앞 턱에 닿는 줄": ("앞", line(RB + BT + 0.05, s + BW / 2 - 0.05), EYE), "드럼에 얹힌 띠": ("앞", many(RB + BT + 0.05, s - BW / 2, s + BW / 2), EYE),
             "띠와 뒤 턱 사이의 빈 드럼": ("앞", many(RB + 0.05, FT + 0.1, s - BW / 2 - 0.1), EYE), "앞 턱이 없을 때 드럼 밖으로 나온 띠": ("없음", many(RB + BT + 0.05, PW, half + BW / 2), EYE)}
    for t in range(turns):
        for nm, (c, P, eye) in items.items():
            m = [*movers((360.0 * t / turns, c)).values(), *(v for k, v in statics().items() if k not in ("바닥판", "뒤판")), band_solid() if c == "앞" else off_band()]
            out[nm] = min(out.get(nm, 1.0), float(visible(P, m, eye).mean()))
    return out


@lru_cache(None)
def off_w():
    return float([v for v in belt_walk("없음") if v[1] < PW][-1][1])


# ═════════════════ 띠의 쏠림 표 ═════════════════
def walk_rows(part=0, of=2):
    """두 축이 구멍 틈과 뽑기 오차만큼 가장 나쁘게 기울고 띠의 폭·턱 사이가 달라도: (앞 턱이 있을 때 앞 턱에 닿기까지 가장 늦은 바퀴 수, 자리를 잡은 뒤 앞 턱에서 떨어진 거리의 최대, 작은 풀리에서 띠가 앞뒤 끝에 남긴 여유의 최소, 앞 턱이 없을 때 다 벗겨지기까지 가장 늦은 바퀴 수(안 벗겨지면 999), 수)"""
    hold, gap, side, off, n = 0.0, 0.0, 99.0, 0.0, 0
    for v in WORST[part::of]:
        w, de = v["w"], v["de"]
        q = belt_walk("앞", **v, turns=14.0, start=FT - de / 2 + w / 2)
        top = PW + de / 2 - w / 2
        t = [i for i, x in enumerate(q) if x[1] >= top - 0.05]
        hold = max(hold, q[t[0]][0] if t else 999.0)
        gap = max(gap, top - min(x[1] for x in q[len(q) // 2:]))
        z = [x[2] for x in q]
        side = min(side, min(z) - w / 2 - ZB, Z_CONE - max(z) - w / 2)
        q = belt_walk("없음", **v, turns=25.0, start=FT - de / 2 + w / 2)
        off = max(off, q[-1][0] if q[-1][1] - w / 2 >= PW + de / 2 - 1e-6 else 999.0)
        n += 1
    return hold, gap, side, off, n


def climb():
    """앞 턱에 옆이 눌린 띠가 턱을 타고 오르지 않나: 턱 높이에서, 가장 두꺼운 띠와 턱에 쓸리는 마찰(0.77)이 띠를 들어 올릴 수 있는 높이의 한도를 뺀 것(그린 대로, 가장 나쁘게 기울었을 때)"""
    return tuple(RF - RB - BAND_T[1] - S_LIP * 0.77 * math.sin(a) for a in lean_max())


def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers((0.0, "앞")), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_: max(most(m.translate(tuple(float(t) * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, 1.0))      # noqa: E731
    fw, ax, si = (0.0, 0.0, 1.0), tuple(rx((0.0, 0.0, 1.0), ALPHA)), (1.0, 0.0, 0.0)
    cur = [st["뒤판"], st["바닥판"]]
    todo = [("받침판", st["받침판"], fw, 40.0)] + [(f"받침 꼬치 {h}", st[f"받침 꼬치 {h}"], fw, 20.0) for h in H_B]
    todo += [("작은 풀리", mv["작은 풀리"], fw, 60.0), ("작은 풀리의 가로 꼬치", mv["작은 풀리의 가로 꼬치"], (0.0, 1.0, 0.0), 42.0), ("가운데 꼬치", st["가운데 꼬치"], ax, 50.0), ("큰 풀리", mv["큰 풀리"], ax, 60.0), ("멈춤 고리", st["멈춤 고리"], ax, 40.0),
             ("옆 꼬치", mv["옆 꼬치"], si, 90.0), ("고무줄", None, None, 0.0), ("앞 턱", mv["앞 턱"], ax, 50.0), ("옆 꼬치(다시)", mv["옆 꼬치"], si, 90.0)]
    for nm, m, d, L_ in todo:
        if nm == "앞 턱":                                                       # 앞 턱을 끼울 때는 옆 꼬치를 빼 둠
            cur = [o for o in cur if o is not mv["옆 꼬치"]]
        if m is None:                                                         # 고무줄은 늘여서 걸므로 다 걸린 자리의 겹침만
            m, v = band_solid(), most(band_solid(), cur)
        else:
            v = slide(m, cur, d, L_)
            if "가로" in nm or "옆" in nm:
                v = max(v, slide(m.translate(tuple(L_ * x for x in d)), cur, fw, 40.0))
        out.append((nm, v))
        cur.append(m)
    return out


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


def force_rows():
    """잠김, 손 힘, 띠의 여유, 덜 도는 몫을 한꺼번에"""
    weak, strong = pulls()
    slip = {m: min(grip_belt(T, m) * RUB / turn_need(T, m) for T in (weak, strong)) for m in MUS}
    mix = min(grip_belt(T, 0.2) * RUB / turn_need(T, 0.77) for T in (weak, strong))
    cone = min(grip_belt(T, 0.2) * RUB / turn_need(T, 0.77, cone=True) for T in (weak, strong))
    mix_solid = min(grip_belt(T, 0.2) * RUB / turn_need(T, 0.77, solid=True) for T in (weak, strong))
    cr = [creep(n, e, a, r, m) for n, e, a, r in ((BAND_NAT[1], BAND_E[0], BAND_W[0] * BAND_T[0], RELAX), (BAND_NAT[0], BAND_E[1], BAND_W[1] * BAND_T[1], 1.0)) for m in (0.2, 0.3, 0.5)]
    hand = {m: (hand_need(m), max(hand_need(m, z, *v) for z in (False, True) for v in SLANT.values())) for m in (0.0, 0.2, 0.3, 0.5)}
    return dict(lock={k: (float(v[0]), v[1]) for k, v in locks().items()}, slip=slip, mix=mix, creep=(float(min(cr)), float(max(cr))), hand=hand, mix_solid=mix_solid, cone=cone, nip={e: nip_table(e) for e in (0.0, 0.3, -0.3)}, strand=strand_max(), climb=climb())


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
pulley_make = lru_cache(None)(lambda: _flat(pulley_local()))
lip_make = lru_cache(None)(lambda: _flat(lip_local().rotate((180.0, 0.0, 0.0))))
drive_make = lru_cache(None)(lambda: _flat(drive_local()))

PARTS = [
    dict(file="255-base.stl", label="받침판(기둥 두 개가 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 위쪽 기둥은 조금 기운 것이 맞아요(서포트 없이)"),
    dict(file="255-pulley.stl", label="큰 풀리(뒤 턱이 한 몸)", count=1, make=pulley_make, pose="넓은 뒤 턱을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="255-lip.stl", label="앞 턱 고리(핀 네 개가 한 몸)", count=1, make=lip_make, pose="가는 골 하나만 있는 앞면을 바닥에 놓고 핀 네 개가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="255-drive.stl", label="작은 풀리(손잡이가 한 몸)", count=1, make=drive_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_LOCK, count=2, use="옆 꼬치(큰 풀리의 뒤 턱 옆 구멍에 끼워 큰 풀리와 앞 턱 고리가 못 빠지게 막아요)", at=["큰 풀리", "큰 풀리"]),
    dict(len=SK_PL, count=1, use="가로 꼬치(작은 풀리의 옆 구멍에 끼워 못 빠지게 막아요)", at=["작은 풀리"]),
    dict(len=SK_AX, count=1, use="가운데 꼬치(위 기둥 끝에 꽂고 멈춤 고리를 끼워요)", at=["위 기둥"]),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 1, 4: 0}
BUY = [(f"넓적한 고무줄(집이나 문구점에 있는 것): 폭 6 mm쯤({BAND_W[0]:g}~{BAND_W[1]:g} mm), 두께 1 mm쯤({BAND_T[0]:g}~{BAND_T[1]:g} mm), 눌러 편 길이 {BAND_NAT[0] / 20:g}~{BAND_NAT[1] / 20:g} cm(고리를 납작하게 눌러 폈을 때 한쪽 끝에서 끝까지 자로 재요). "
        "규격이 적혀 있으면 64번이나 65번이에요. 가늘고 둥근 고무줄은 쓰지 않아요", "1개")]


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)

GUIDE = dict(
    principle="풀리는 띠를 감아 돌리는 바퀴예요. 플랜지는 바퀴 가장자리에 빙 둘러 세운 턱이에요. "
              "납작한 띠는 두 풀리의 축이 조금만 비뚤어져도 한쪽으로 자꾸 옮겨 가요. 턱이 없으면 띠가 바퀴 밖으로 벗겨져요. 턱이 있으면 띠의 옆이 턱에 막혀서 바퀴 위에 남아요. "
              "여기서는 큰 풀리의 축을 일부러 앞으로 5.2도 숙였어요. 그래서 손잡이를 어느 쪽으로 돌려도 띠가 늘 앞으로 옮겨 가요. 앞 턱을 끼웠을 때와 뺐을 때를 견주면 턱이 하는 일을 볼 수 있어요. "
              "두 풀리는 띠로 이어져서 같은 쪽으로 돌고, 작은 풀리가 빠르고 큰 풀리가 느려요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 두 기둥이 앞을 보고, 넓은 단 위의 조금 숙은 기둥이 위에 와야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"작은 풀리를 아래 기둥에 끝까지 끼워요. 손잡이는 오른쪽에 두어요. {SK_PL} mm 꼬치 1개를 작은 풀리의 옆 구멍에 위에서 밀어 넣어요. 양쪽으로 똑같이 나오게 해요.",
        f"{SK_AX} mm 꼬치 1개를 위 기둥 끝의 구멍에 꽂아요. {W_AX - WT:.0f} mm쯤 나와 있게 해요. 큰 풀리를 위 기둥에 끝까지 끼워요. 넓은 턱이 뒤로 가야 해요. 앞 턱 고리는 아직 끼우지 않아요.",
        f"두께 2 mm 멈춤 고리 1개를 가운데 꼬치에 끼워요. 꼬치 끝이 0.5 mm쯤 나올 때까지만 밀어서 풀리가 가볍게 돌게 해요. {SK_LOCK} mm 꼬치 2개를 뒤 턱의 옆 구멍 두 줄에 하나씩, 헐겁게 들어가는 쪽에서 밀어 넣어요. 양쪽 끝이 턱 밖으로 나오지 않게 해요.",
        "넓적한 고무줄을 작은 풀리에 먼저 걸어요. 꼬이지 않게 위로 늘여서 큰 풀리에 걸고, 뒤 턱 쪽으로 붙여요. 놓치지 않게 두 손으로 천천히 해요.",
        "손잡이를 천천히 돌리면서 옆에서 봐요. 앞 턱이 없으니 고무줄이 앞으로 옮겨 가다가 큰 풀리에서 벗겨져요. 거꾸로 돌려도 앞으로 가요. 도는 고무줄과 풀리 사이에는 손가락을 넣지 않아요.",
        "이제 앞 턱을 끼워요. 옆 꼬치 두 개를 남은 꼬치 토막으로 반대쪽에서 밀어 빼요. 고무줄을 다시 걸고, 앞 턱 고리의 핀 네 개를 큰 풀리의 구멍 네 개에 맞춰 끝까지 끼워요. 옆 꼬치 두 개를 다시 끝까지 밀어 넣어요. 꼬치가 핀의 구멍도 꿰어요.",
        "손잡이를 다시 돌려요. 고무줄이 앞으로 옮겨 가다가 앞 턱에 닿아 멈춰요. 앞 턱 뒷면의 골 사이로 닿은 자리가 보여요. 거꾸로 돌려도 앞 턱에 붙어 있어요.",
    ],
    ask=["앞 턱이 없을 때 고무줄은 큰 풀리가 몇 바퀴 돈 뒤에 벗겨졌나요? 거꾸로 돌리면 뒤로 갈까요, 그래도 앞으로 갈까요?",
         "앞 턱은 작은 풀리가 아니라 큰 풀리에만 있어요. 작은 풀리에 걸린 고무줄은 왜 벗겨지지 않을까요? 옆에서 두 가닥을 따라가며 살펴보세요."],
    simplify=[
        "두 풀리와 턱의 크기, 두 축 사이, 드럼(띠가 감기는 둥근 통)의 폭은 모델(책의 기계를 본뜬 3D 설계)과 같은 비예요. 손으로 만지기 좋게 모두 1.14배로 키웠어요.",
        f"모델은 두 축이 나란해서 띠가 옆으로 가지 않아요. 여기서는 큰 풀리의 축을 앞으로 {ALPHA:g}도 숙였어요. 띠가 턱에 닿는 모습을 보려고 일부러 크게 비뚤게 한 것이에요. 진짜 기계의 축은 이렇게 크게 비뚤지 않아요.",
        "모델의 두 턱은 바퀴와 한 몸이에요. 여기서는 앞 턱을 따로 뽑아서 끼우고 뺄 수 있어요. 가운데에는 풀리가 기둥에서 도는 통이 있어요.",
        f"두 턱은 모델보다 두꺼워요. 뒤 턱은 {FT:g} mm(속으로 꼬치가 지나가요), 앞 턱은 {LT:g} mm예요. 모델의 비대로면 4 mm예요. 앞 턱 뒷면에는 띠가 닿는 자리가 보이게 골 {N_GAP}개를 팠어요. 띠는 폭 6 mm쯤인 고무줄이라 모델보다 좁아요.",
        "모델의 평평한 띠 대신 넓적한 고무줄을 써요. 고무줄은 당겨지는 쪽이 더 늘어나요. 그래서 큰 풀리는 크기의 비로 셈한 것보다 조금, 많으면 1할 남짓 덜 돌아요. 손잡이를 두 바퀴 반에서 세 바퀴 돌리면 큰 풀리가 한 바퀴쯤 돌아요.",
        "모델에는 손잡이가 없어요. 여기서는 작은 풀리에 손잡이를 달아 손으로 돌려요. 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요.",
        "모델은 안이 보이게 앞쪽 일부를 잘라 보여 줘요. 여기서는 자르지 않았어요. 옆에서 보면 두 턱 사이의 띠가 보여요.",
        "앞 턱이 없으면 고무줄은 큰 풀리가 한두 바퀴 돌 때 벗겨져요. 뽑은 기둥이 조금 덜 숙었거나 고무줄이 좁으면 열한 바퀴쯤까지 걸릴 수도 있어요.",
    ],
    note="네 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "기둥과 턱에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "큰 풀리를 세게 당기면 멈춤 고리가 밀려요. 그러면 꼬치 끝이 0.5 mm쯤 나오게 다시 밀어요. 고무줄이 작은 풀리에서 헛돌면 기둥과 구멍, 고무줄의 먼지를 닦아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
WJ = 4
JOBS = (*(f"pinch('{c}', {e})" for c in CFG for e in (0.0, 0.3, -0.3)), *(f"pinch('{c}', {e}, '{k}')" for k in LEAN for e in (0.3, -0.3) for c in CFG), *(f"walk_rows({i}, {WJ})" for i in range(WJ)), "force_rows()", "stress_rows()", "post_rows()", "tilt_gaps()", "finger_gap()", "grip_side()", "pin_grip()", "_over()", "seen()", "assembly_path()", "keep_report()", "lip_report()")
SAME = (("tilt_gaps()", "finger_gap()", "grip_side()", "pin_grip()", "_over()", "assembly_path()", "keep_report()", "lip_report()"), ("force_rows()", "stress_rows()", "post_rows()"))      # 같은 입체를 쓰는 셈은 한 파이썬이 이어서


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n206 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    todo = [(j,) for j in JOBS if not any(j in g for g in SAME)] + list(SAME)
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:      # 한 번에 둘씩(환경 변수로만 늘림)
        procs = list(ex.map(lambda g: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", f"[{', '.join(g)}]"], stdout=subprocess.PIPE, env=env), todo))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: v for g, q in zip(todo, procs) for j, v in zip(g, pickle.loads(q.stdout))}


def radius(m, z):
    """만든 입체를 높이 z 에서 잘라 잰 둥근 바깥 반지름"""
    return math.sqrt(Polygon(big(K.D.man_slice(m, z)).exterior).area / math.pi)


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t.replace("-", "빼기 ")))      # noqa: E731
    x0, x1, y0, y1 = extent()
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        f"받침 꼬치 {'·'.join(H_B)}. 두 축은 받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨. 한 바퀴 동안 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    rb, rf, rd, rl = radius(pulley_local(), W_MID), radius(pulley_local(), 1.0), radius(drive_local(), 20.0), radius(lip_local(), LT / 2)
    R1 = (rd + BT / 2) / (rb + BT / 2)
    a, b = walks_mid("앞"), walks_mid("없음")
    f = J["force_rows()"]
    c0, c1 = f["creep"]
    add("원본과 같은 비와 움직임: 두 풀리와 턱의 반지름, 축 사이, 두 풀리가 도는 비(반지름의 비), 같은 쪽으로 돎", max(abs(rb / SC - M_RB), abs(rf / SC - M_RF), abs(rl / SC - M_RF), abs(rd / SC - M_RD)) < 0.002 and abs(C / SC - M_C) < 1e-9 and abs(R1 / RATIO0 - 1) < 0.01,
        f"만든 입체를 잘라 잰 반지름 드럼 {rb:.2f}, 뒤 턱 {rf:.2f}, 앞 턱 {rl:.2f}, 작은 풀리 {rd:.2f} mm(원본의 {SC / 50:.2f}배). 반지름의 비로 큰 풀리가 {R1:.4f}배(원본 {RATIO0:.4f}). 열린 띠라 같은 쪽. 고무줄이 늘어나 짐 없이도 큰 풀리는 이보다 {100 * (1 - c1):.0f}~{100 * (1 - c0):.0f}퍼센트 덜 돎(마찰 0.2~0.5). 띠가 감긴 각 {WRAP_U / DEG:.1f}도와 {WRAP_D / DEG:.1f}도(원본과 같음)")
    add("요점: 그린 대로 돌리면 띠가 어느 쪽으로 돌려도 앞으로 쏠려 앞 턱에서 멈추고, 앞 턱을 빼면 벗겨짐", all(q[2] < 1e-6 and q[1] < 3 for q in a) and all(q[0] < 3 for q in b),
        "; ".join(f"{s} 돌릴 때 큰 풀리 {x[1]:.1f}바퀴에 앞 턱에 닿아 그대로 남고(그 뒤 떨어진 거리 {x[2]:.3f} mm), 앞 턱이 없으면 {y[0]:.1f}바퀴에 다 벗겨짐" for s, x, y in zip(("시계 반대로", "시계로"), a, b)) + ". 띠가 풀리에 새로 얹히는 자리를 0.5 mm 씩 따라간 셈")
    w = [J[f"walk_rows({i}, {WJ})"] for i in range(WJ)]
    hold, gap, side, off = max(q[0] for q in w), max(q[1] for q in w), min(q[2] for q in w), max(q[3] for q in w)
    add("요점(가장 나쁜 쪽): 두 기둥이 뽑기 오차와 구멍 틈만큼 가장 나쁘게 기울고, 띠의 폭과 턱 사이가 0.6 mm 까지 달라도 같은 결과", hold < 14 and gap < 0.05 and off < 25 and side > 0,
        f"큰 풀리 축이 앞뒤와 옆으로 {TILT_U + AXIS_E:.2f}도, 작은 풀리 축이 {TILT_D + AXIS_E / 2:.2f}도까지 어긋난 {sum(q[4] for q in w)}가지. 띠를 뒤 턱에 붙여 걸어도 늦어도 {hold:.1f}바퀴에 앞 턱에 닿아 남고, 앞 턱이 없으면 늦어도 {off:.1f}바퀴에 벗겨짐. 작은 풀리에서는 띠가 드럼 앞뒤 끝에서 {side:.2f} mm 넘게 안쪽")
    cl = f["climb"]
    add("띠가 앞 턱을 타고 넘지 않음: 마찰 0.77 로 턱에 쓸려 들려도 턱 끝 아래", min(cl) > 0, f"턱 높이 {RF - RB:.1f} mm 에서 가장 두꺼운 띠 {BAND_T[1]:g} 와 들릴 수 있는 높이의 한도를 뺀 여유: 그린 대로 {cl[0]:.2f}, 두 축이 가장 나쁘게 기울었을 때 {cl[1]:.2f} mm")
    la, lb = J["lip_report()"]
    add("실제 입체에서도 앞 턱이 막고, 앞 턱이 없으면 벗겨지는 길이 트임", la > 0.3 and lb <= TOL_V, f"자리 잡은 띠를 앞으로 0.5 mm 밀면 앞 턱과 {la:.1f} 세제곱 mm 겹침. 앞 턱이 없을 때 벗겨지는 길에서 겹침 최대 {lb:.4f}")
    add("띠가 안 미끄러짐: 띠가 끌 수 있는 돌림힘이 큰 풀리를 돌리는 데 드는 돌림힘의 1.5배 이상(모든 닿는 자리에 같은 마찰 0.2·0.3·0.5·0.77), 고무줄만 0.2 로 미끄럽고 기둥은 0.77 로 빡빡해도 1배 넘게. 가장 약한 고무줄과 가장 센 고무줄 모두", min(f["slip"].values()) >= 1.5 and f["mix"] > 1.0,
        ", ".join(f"마찰 {m:g} 에서 {v:.2f}배" for m, v in f["slip"].items()) + f". 한 가닥의 당김 {pulls()[0]:.1f}(오래 걸어 3할 풀림)~{pulls()[1]:.1f} 뉴턴. 고무줄만 0.2 로 미끄럽고 기둥은 0.77 로 빡빡하면 {f['mix']:.2f}배(벽 4겹, 속 15퍼센트로 뽑은 무게). 여유가 얇아 실제 출력 확인 항목으로 둠: 기름기 없는 고무줄로 손잡이를 돌려 고무줄이 작은 풀리에서 헛돌지 않는지. 참고로 이 섞인 마찰에서 큰 풀리의 속까지 꽉 채워 뽑으면 {f['mix_solid']:.2f}배, 세게 당겨 고리가 밀려 옆 꼬치가 머리에 기댄 채면 {f['cone']:.2f}배라 학생 글에 속 채움과 고리를 다시 미는 것을 적음")
    lk = f["lock"]
    add(f"안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝을 15도 비스듬히 밀어도, 큰 풀리의 턱을 손으로 바로 돌려도)", min(v[0] for v in lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}({w_})" for k, (v, w_) in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 양쪽으로 돌릴 때, 구멍이 0.3 클 때까지. 앞 턱은 핀 네 개로 곧게 끼고 빼며 도는 자리가 아님")
    hn = f["hand"]
    add("손 힘: 큰 풀리의 턱 끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(v[1] for v in hn.values()) <= 6.67, "손잡이 가운데를 곧게, 가장 나쁘게 밀 때: " + "; ".join(f"마찰 {m:g} 에서 {p:.1f}·{q:.1f}" for m, (p, q) in hn.items()) + " 뉴턴. 가장 센 고무줄, 속을 꽉 채운 무게로")
    vo, wo, n = J["_over()"]
    add("실제 입체끼리 겹침 0(한 바퀴, 앞 턱이 있을 때와 없을 때, 고무줄까지)", vo <= TOL_V, f"{n}자세 모든 부품·꼬치·고무줄·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}")
    tg, who = J["tilt_gaps()"]
    add("풀리가 구멍 틈과 뽑기 오차만큼 기울고 뒤로 밀려도 이웃에 안 닿음", tg > 0.2, f"큰 풀리 {TILT_U + AXIS_E:.2f}도, 작은 풀리 {TILT_D + AXIS_E / 2:.2f}도씩 여덟 방향으로 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm(제 기둥 둘레는 늘 닿아 뺌)")
    kp = J["keep_report()"]
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.5 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{v:.1f} 세제곱 mm" for k, (p, v) in kp.items()))
    sr = J["stress_rows()"]
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        "손잡이, 작은 풀리, 큰 풀리의 두 턱과 드럼을 앞·뒤·옆·비스듬히 26방향으로, 가장 센 고무줄의 당김과 함께. 벽 4겹과 위아래 1.2 mm 만 셈. 두 기둥은 유한 요소(칸 0.33 mm)로 고른 재료와, 벽 4겹 속의 15퍼센트 채움을 굳기 0.05배로 무르게 본 것을 둘 다 재어 나쁜 쪽으로 판정(고른 재료 / 무른 속): " + ", ".join(f"{n} {a:.2f} / {b:.2f}" for n, (a, b, _) in J["post_rows()"].items()) + ". 모두: " + "; ".join(f"{nm} {s:.2f}(한계 {l_:.2f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(v[0] for v in ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v[0]:.1f} 뉴턴" for k, v in ap.items()))
    fg, fw = J["finger_gap()"]
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", R_K >= 18 and HTOP <= 60.0 and fg >= FING_NEED and J["grip_side()"][0] > 0.0 and HTOP - FING_L >= Z_K, f"축에서 {R_K:g}, 앞 끝 {HTOP:g}, 굵기 {2 * KN:g} mm. 손잡이 둘레의 {100 * J['grip_side()'][1]:.0f}퍼센트에서 손가락이 작은 풀리 자신에도 안 닿고, 도는 쪽으로 미는 두 자리는 {J['grip_side()'][0]:.1f} mm 떨어짐. 한 바퀴에서 가장 가까운 것 {fw} {fg:.1f} mm")
    sr_ = {e: strand_rows(e) for e in (0.0, 0.3, -0.3)}
    nips = {e: max((v[0], k, v[1]) for k, v in f["nip"][e].items() if k[1] >= 12) for e in f["nip"]}
    thin = {e: max((v[0], k, v[1]) for k, v in f["nip"][e].items() if k[1] < 12) for e in f["nip"]}
    nm3 = {0.0: "", 0.3: "0.3 mm 클 때 ", -0.3: "0.3 mm 작을 때 "}
    say = lambda d: "; ".join(f"{nm3[e]}{k[0]} {v:.1f} 뉴턴({a_:.0f}도 자리)" for e, (v, k, a_) in d.items())      # noqa: E731
    add(f"띠와 풀리 사이로 말려드는 손가락(온 바퀴, 가장 센 자리 둘레는 0.05도마다): 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 0.3 mm 크거나 작아도", max(v[0] for q in f["nip"].values() for v in q.values()) < PINCH_LIM and f["strand"] < PINCH_LIM,
        f"손을 10 뉴턴으로 밀며 가장 센 고무줄이 손가락만큼 더 늘어난 채 감쌀 때. 지름 16(12 까지): {say(nips)}. 가는 손가락 10(7.5 까지): {say(thin)}. 곧은 가닥에 걸린 손가락은 줄 두 쪽의 당김을 합친 {f['strand']:.1f} 뉴턴을 못 넘고, 가닥의 자리마다 잰 값은 " + "; ".join(f"{nm3[e]}{v[0]:.1f} 뉴턴(지름 {v[1]:g}, 작은 풀리를 떠난 자리에서 {v[2]:.0f} mm, 그때 한 가닥 {v[3]:.1f} 뉴턴)" for e, v in sr_.items()))
    pq = {(c, e): J[f"pinch('{c}', {e})"] for c in CFG for e in (0.0, 0.3, -0.3)}
    lq = {(c, e, k): J[f"pinch('{c}', {e}, '{k}')"] for c in CFG for e in (0.3, -0.3) for k in LEAN}

    def top(i):
        s = []
        for e in (0.0, 0.3, -0.3):
            v, k = max(((v[0], k) for c in CFG for k, v in pq[c, e][i].items()), default=(0.0, ("없음", "없음")))
            s.append(f"{nm3[e]}{k[0]}~{k[1]} {v:.1f} 뉴턴")
        return "; ".join(s)
    add(f"손가락 끼임(굳은 부품끼리, 공통 셈, 점마다, 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for t in pq.values() for d in t for v in d.values()) and turn_twice() < 0.05,
        f"가장 센 것, 지름 16: {top(0)}. 가는 손가락: {top(1)}. 앞 턱이 있을 때와 없을 때(핀 구멍이 드러남) 모두, 손잡이가 한 바퀴를 넘고 큰 풀리가 반 바퀴를 넘게 도는 동안 모든 짝을(큰 풀리와 앞 턱은 반 바퀴 돌리면 처음과 같은 윤곽: 다른 넓이 {turn_twice():.3f} 제곱 mm) 손잡이 0.5도마다 본 뒤 가장 센 자리마다 앞뒤 15도를 0.05도와 점 0.03 mm 로 다시. 한 몸처럼 같이 도는 짝(큰 풀리와 앞 턱, 한 부품의 두 곳)은 서로 다가오지 않아 짝이 아님")
    tq = [max(((v[0], k, e, l_) for (c, e, l_), t in lq.items() for k, v in t[i].items()), default=(0.0, ("없음", "없음"), 0.0, "")) for i in (0, 1)]
    hq = max((v[0] for t in lq.values() for d in t for k, v in d.items() if "앞 턱" in k and any("손잡이" in q for q in k)), default=0.0)
    ng = near_pair()
    add(f"손가락 끼임(기울기 끝): 두 풀리가 구멍 틈과 뽑기 오차만큼 서로 반대로 가장 많이 기울고 부품이 0.3 mm 크거나 작아도 {PINCH_LIM:.1f} 뉴턴 아래", all(v[0] < PINCH_LIM for t in lq.values() for d in t for v in d.values()) and mirror_gap() < 0.05,
        "가장 센 것, " + "; ".join(f"{n} {k[0]}~{k[1]} {v:.1f} 뉴턴({l_}, {e:+g})".replace("+", "더하기 ") for n, (v, k, e, l_) in zip(("지름 16:", "가는 손가락:"), tq)) + f". 손잡이~앞 턱: 앞에서 본 틈이 그린 대로 {ng[0]:.1f}, 서로 마주 기울면 {ng[1]:.1f}, 0.3 큰 부품까지 겹치면 {ng[2]:.1f} mm 이고 그때 누르는 힘 {hq:.1f} 뉴턴. 마주·벌어짐·옆(좌우는 거울 모양: 다른 넓이 {mirror_gap():.3f} 제곱 mm), 앞 턱이 있을 때와 없을 때, 손잡이 1도마다 본 뒤 가장 센 자리마다 0.05도로 다시")
    ln = {e: lip_nip(e) for e in (0.0, 0.3, -0.3)}
    add(f"앞 턱을 끼우고 뺄 때의 끼임: 고리와 드럼 사이의 손가락(16 이 12 까지, 10 이 7.5 까지)을 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 가장자리 한 곳만 누르거나 당기고 15도 비스듬해도, 핀 틈이 0.3 다르게 뽑혀도", max(v[0] for v in ln.values()) < PINCH_LIM,
        "; ".join(f"{nm3[e]}{v[0]:.1f} 뉴턴({v[3]}, 지름 {v[1]:g}, 걸린 핀에서 {v[2]:.0f} mm, 마찰 {v[4]:g})" for e, v in ln.items()) + f". 곧게 누르면 손 힘 {HAND:g} 뉴턴 그대로. 핀이 구멍에 들어가 있으면 고리가 틈만큼 기울다가 맞은편 핀이 벽에 걸려 지렛대가 되는 것까지 셈. 핀이 들어가기 전에는 고리를 붙드는 것이 없어 손 힘보다 세지 않음")
    sn = J["seen()"]
    add("요점이 보임: 항목마다 50퍼센트 이상", min(sn.values()) >= 0.5, ", ".join(f"{k} {100 * v:.0f}퍼센트" for k, v in sn.items()) + ". 모두 원본 모델을 처음 볼 때의 눈 자리에서, 눈을 향한 면 가운데 안 가린 몫의 한 바퀴 최소")
    pt = J["assembly_path()"]
    v = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", v <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음(고무줄은 늘여 걸므로 다 걸린 자리만): 겹침 최대 {v:.4f} 세제곱 mm")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90))
    sec = K.D.man_slice(drive_local(), ZS)
    sec = shapely.geometry.MultiPolygon([Polygon(big(sec).exterior)]) if not hasattr(sec, "geoms") else unary_union([Polygon(g.exterior) for g in sec.geoms]).convex_hull
    ys = sec.intersection(LineString([(RHO_S - SKR, -50), (RHO_S - SKR, 50)])).bounds
    end, eu, dep = SK_PL / 2 - ys[3], math.sqrt(RF ** 2 - (DO + SKR) ** 2) - SK_LOCK / 2, WT - max(W_AX - SK_AX, W_IN)
    g0, g1 = J["pin_grip()"]
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒤로 2 mm, 가로 꼬치는 양쪽 2 mm 넘게 걸치고 옆 꼬치는 턱 밖으로 안 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and end >= 2.0 and eu >= 0.2 and dep >= 9.0 and min(g1, SK_LOCK / 2) - g0 >= 4.0 and RINGS == {2: 1, 4: 0},
        f"{CUT_TXT}. 작은 풀리의 가로 꼬치는 옆으로 {end:.1f} mm 나오고, 옆 꼬치 끝은 턱의 가장자리보다 {eu:.1f} mm 안쪽(한쪽 끝 {min(g1, SK_LOCK / 2) - g0:.1f} mm 만 꼭 끼고 나머지는 헐거워 손으로 넣고 뺌), 가운데 꼬치는 기둥에 {dep:.1f} mm 박힘. 2 mm 멈춤 고리 1개")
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
    T = GUIDE["steps"]
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", T[0]))
    by = {}
    for t_ in T[1:]:
        for a, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            by[int(a)] = by.get(int(a), 0) + int(b)
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS] + [q[0] for q in BUY]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    num = f"앞으로 {ALPHA:g}도 숙였어요" in GUIDE["principle"] and f"{SC / 50:.2f}배로" in GUIDE["simplify"][0] and abs(DW / SC - M_W) < 1e-9 and abs(4.0 / SC - M_FT) < 0.001 and ("열한 바퀴쯤" in GUIDE["simplify"][7] and abs(off - 11.0) < 1.0) and 1.0 <= min(q[0] for q in b_turns()) and max(q[0] for q in b_turns()) <= 2.0 and 2.5 <= 1 / R1 / c1 and 1 / R1 / c0 <= 3.05 and 0.85 <= c0 and "2 mm 멈춤 고리 1개" in T[4]
    ok = not bad and num and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) == sorted(by.items()) and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개, 글 속 숫자가 셈과 맞음", ok, "맞음" if ok else f"틀림 {bad} {cut} {by} {num} {off:.1f} {1 / R1 / c1:.2f} {1 / R1 / c0:.2f}")
    return rows


def walks_mid(cfg):
    """그린 대로일 때 두 쪽으로 돌림: (마지막 바퀴 수, 앞 턱에 처음 닿는 바퀴 수, 닿은 뒤 떨어진 거리의 최대)"""
    out = []
    for s in (1, -1):
        q = belt_walk(cfg, sense=s, turns=12.0)
        i = next((i for i, x in enumerate(q) if x[1] >= PW - BW / 2 - 0.05), None)
        out.append((q[-1][0] if q[-1][1] - BW / 2 >= PW or cfg == "앞" else 999.0, q[i][0] if i is not None else 999.0, max(PW - BW / 2 - x[1] for x in q[len(q) // 2:])))
    return out


def b_turns():
    return walks_mid("없음")


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "큰 풀리": ("#93c5fd", "#1e40af"), "앞 턱": ("#86efac", "#15803d"), "작은 풀리": ("#fca5a5", "#b91c1c"), "고무줄": ("#475569", "#0f172a"), "멈춤 고리": ("#dbe3ec", "#64748b")}


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0))).buffer(0.02).buffer(-0.02)


def base_lines():
    return [circ(PO, (0.0, YL)), circ(RT, u_center(WT))]


def details(k, th):
    """앞에서 보이는 통과 손잡이, 홈의 윤곽"""
    if k == "작은 풀리":
        return [affinity.translate(rot(g, th), 0.0, YL) for g in (circ(RD), circ(KN, (R_K, 0.0)))]
    if k == "큰 풀리":
        pegs = [affinity.translate(rot(circ(PEG_R + PEG_G, q), RATIO * th), *u_center(PW)) for q in PEGS]
    else:
        pegs = []
    c, r0, r1, w = {"큰 풀리": (u_center(PW), 13.5, 27.0, 2.0), "앞 턱": (u_center(PW + LT), 14.0, 32.0, 1.3)}[k]
    return pegs + [affinity.translate(rot(LineString([(r0, 0.0), (r1, 0.0)]).buffer(w, cap_style="flat"), RATIO * th), *c)]


def _paint(f, s, front, band=None, op=0.95):
    d, pj = all_solids(s), front_proj if front else side_proj
    f.path(pj(d["받침판"]), *COL["받침판"], 0.9, op)
    if front:
        for h in H_B:
            f.path(pj(d[f"받침 꼬치 {h}"]), *SKC, 0.9, op)
    order = ["큰 풀리", "고무줄", "앞 턱", "가운데 꼬치", "멈춤 고리", "가운데 꼬치", "작은 풀리의 가로 꼬치", "작은 풀리"]
    if not front:
        order = ["가운데 꼬치", "작은 풀리의 가로 꼬치", "작은 풀리", "멈춤 고리", "큰 풀리", "옆 꼬치", "앞 턱", "고무줄"]
    for k in order:
        m = (band_solid() if band is None else band) if k == "고무줄" else d.get(k)
        if m is None:
            continue
        f.path(pj(m), *(SKC if "꼬치" in k else COL[k]), 0.9, op)
        if front and k in ("큰 풀리", "앞 턱", "작은 풀리") and not (k == "큰 풀리" and "앞 턱" in d):
            for g in details(k, s[0]):
                f.path(g, *COL[k], 0.9, op)


def walk_graph(f, x0, y0, w, h, with_lip, no_lip, lim, off, xmax, ymax):
    """큰 풀리가 돈 바퀴 수에 따라 띠가 앞으로 간 거리(파란 줄: 앞 턱이 있을 때, 빨간 점선: 없을 때, 가로 점선 둘: 앞 턱에 닿는 자리와 다 벗겨지는 자리)"""
    if xmax <= 0 or ymax <= 0:
        raise ValueError("그래프 범위가 0보다 커야 함")

    def sx(t):
        return x0 + (t / xmax) * w

    def sy(m):
        return y0 + h - (m / ymax) * h

    f.raw(f'<defs><clipPath id="walkclip"><rect x="{x0}" y="{y0}" width="{w}" height="{h}"/></clipPath></defs>')

    for i in range(int(round(xmax / 0.5)) + 1):
        t = i * 0.5
        px = sx(t)
        f.raw(f'<line x1="{px:.2f}" y1="{y0}" x2="{px:.2f}" y2="{y0 + h}" stroke="#e2e8f0" stroke-width="1"/>')
        f.text(px, y0 + h + 16, f"{t:g}", 's', 'middle', px=True)

    for i in range(int(round(ymax / 2)) + 1):
        m = i * 2.0
        py = sy(m)
        f.raw(f'<line x1="{x0}" y1="{py:.2f}" x2="{x0 + w}" y2="{py:.2f}" stroke="#e2e8f0" stroke-width="1"/>')
        f.text(x0 - 6, py + 4, f"{m:g}", 's', 'end', px=True)

    def pts(data):
        return ' '.join(f"{sx(t):.2f},{sy(m):.2f}" for t, m in data)

    f.raw('<g clip-path="url(#walkclip)">')
    f.raw(f'<line x1="{x0}" y1="{sy(lim):.2f}" x2="{x0 + w}" y2="{sy(lim):.2f}" stroke="#1e40af" stroke-width="1" stroke-dasharray="4,4"/>')
    f.raw(f'<line x1="{x0}" y1="{sy(off):.2f}" x2="{x0 + w}" y2="{sy(off):.2f}" stroke="#b91c1c" stroke-width="1" stroke-dasharray="4,4"/>')
    if with_lip:
        f.raw(f'<polyline points="{pts(with_lip)}" fill="none" stroke="#1e40af" stroke-width="2.4"/>')
    if no_lip:
        f.raw(f'<polyline points="{pts(no_lip)}" fill="none" stroke="#b91c1c" stroke-width="2.4" stroke-dasharray="6,4"/>')
    f.raw('</g>')

    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#cbd5e1"/>')

    f.text(x0, y0 - 8, '앞으로 간 거리(mm)', 's', 'start', px=True)
    f.text(x0 + w / 2, y0 + h + 34, '큰 풀리가 돈 바퀴 수', 's', 'middle', px=True)


def draw_assembly():
    f = K.Fig(1400, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 손잡이로 작은 풀리를 돌리면 고무줄이 큰 풀리를 돌려요. 고무줄은 앞으로 쏠려 앞 턱에 붙어 있어요", "s", "start", px=True)
    f.at(400, 590, 2.9)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    s = (30.0, "앞")
    _paint(f, s, True)
    q = pol(R_K, s[0], (0.0, YL))
    f.label(*q, 84, 88, "손잡이", "start")
    f.label(-9, YL - 6, -70, 44, "작은 풀리", "end")
    f.label(20, YL + C + 22, 62, 181, "앞 턱 고리", "start")
    f.label(-22, 98, -84, 104, "고무줄", "end")
    f.label(4, u_center(HW)[1], 84, 134, "멈춤 고리와 가운데 꼬치", "start")
    f.label(-60, 60, -92, 72, "받침판", "end")
    f.text(790, 66, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 590, 2.9)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, (0.0, "앞"), False, op=0.85)
    f.label(float(up_pt((0, 0, PW + LT))[2]), YL + C + 14, 62, 148, "앞 턱 고리", "start")
    f.label(float(up_pt((0, 0, FT / 2))[2]), YL + C + 33, 62, 166, "뒤 턱", "start")
    f.label(HTOP - 3, YL, 64, 84, "손잡이", "start")
    f.label(rest()[1], 95, 50, 106, "고무줄", "start")
    # 옮겨 간 거리 그래프
    f.text(1090, 200, "돌리는 동안 고무줄이 간 거리", "t", "start", px=True)
    w0 = FT + BW / 2
    qa, qb = belt_walk("앞", start=w0, turns=2.5), belt_walk("없음", start=w0, turns=6.0)
    pts = lambda q: [(0.0, 0.0)] + [(x[0], float(x[1]) - w0) for x in q[::10] + q[-1:]]      # noqa: E731
    walk_graph(f, 1130, 250, 230, 230, pts(qa), pts(qb), PW - BW / 2 - w0, PW + BW / 2 - w0, 2.5, 12.0)
    f.text(1090, 550, "파란 줄: 앞 턱이 있을 때(턱에서 멈춤)", "s", "start", px=True)
    f.text(1090, 568, "빨간 점선: 앞 턱을 뺐을 때(벗겨짐)", "s", "start", px=True)
    f.text(1090, 586, "뒤 턱 쪽에 붙여 걸고 돌린 셈이에요", "s", "start", px=True)
    # 옆에서 크게
    cap = (("앞 턱이 있을 때", "옆이 앞 턱에 막혀요", (0.0, "앞"), band_solid()), ("앞 턱을 뺐을 때", "드럼 앞 끝을 넘어가요", (0.0, "없음"), off_band()))
    for i, (a, b, st, bd) in enumerate(cap):
        x, y = 90 + 640 * i, 650
        g = f'x="{x}" y="{y}" width="560" height="280" rx="14"'
        f.raw(f'<rect {g} fill="#f8fafc" stroke="#cbd5e1"/><clipPath id="sd{i}"><rect {g}/></clipPath><g clip-path="url(#sd{i})">')
        f.at(x + 190, y + 145 + 5.2 * (YL + C + 18), 5.2)
        _paint(f, st, False, bd, 0.95)
        f.raw('</g>')
        f.text(x + 400, y + 60, a, "t", "start", px=True)
        f.text(x + 400, y + 84, b, "s", "start", px=True)
    K.notes(f, 965, ["● 아래 두 그림: 큰 풀리의 위쪽을 오른쪽에서 크게 본 모습이에요. 검은 것이 고무줄이에요.", "● 뒤에서 앞으로: 받침판, 큰 풀리와 작은 풀리, 고무줄, 앞 턱 고리. 뒤 턱 속의 옆 꼬치 두 개와 작은 풀리의 가로 꼬치가 풀리와 앞 턱이 빠지지 않게 막아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1040)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.5

    def show(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh, x0, y0 = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[0] + b[3]) / 2, (b[1] + b[4]) / 2
        m = m.translate((-x0, -y0, 0.0))
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 330, 300, "받침판", [f"아래 기둥 지름 {2 * PO:g}(뿌리 {2 * PF:g}), 위 기둥의 가는 곳 지름 {2 * RT:g}", f"위 기둥은 앞으로 {ALPHA:g}도 숙어 있어요"])
    show(pulley_make(), 920, 230, "큰 풀리", [f"드럼 지름 {2 * RB:.1f}, 뒤 턱 지름 {2 * RF:.1f}", f"드럼 폭 {DW:g}, 핀 구멍 지름 {2 * (PEG_R + PEG_G):g}"])
    show(lip_make(), 330, 740, "앞 턱 고리", [f"지름 {2 * RF:.1f}, 두께 {LT:g}", f"핀 지름 {2 * PEG_R:g}, 길이 {PEG_L:g}"])
    show(drive_make(), 920, 740, "작은 풀리", [f"드럼 지름 {2 * RD:.1f}", f"가운데에서 손잡이까지 {R_K:g}"])
    K.notes(g, 965, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 두께 2 mm 1개.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS),
                     f"준비물: 넓적한 고무줄 1개(폭 6 mm쯤, 두께 1 mm쯤, 눌러 편 길이 {BAND_NAT[0] / 20:g}~{BAND_NAT[1] / 20:g} cm)"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    ds = {c: {k: front_proj(m) for k, m in all_solids((0.0, c)).items()} for c in CFG}
    T, hs, d = GUIDE["steps"], list(H_B), ds["앞"]
    base = [d["받침판"], *base_lines()]
    low = [d["작은 풀리의 가로 꼬치"], d["작은 풀리"], *details("작은 풀리", 0.0)]
    bigp, band = [d["큰 풀리"], *details("큰 풀리", 0.0)], [front_proj(band_solid())]
    ring, pins = [d["멈춤 고리"], d["가운데 꼬치"]], [d["옆 꼬치"]]
    lip = [d["앞 턱"], *details("앞 턱", 0.0)]
    o3, y = base + low, u_center(WL)[1]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", SK_BACK + SK_AN, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=low, old=base, sk_old=hs, arrows=[(RHO_S, YL + 48, RHO_S, YL + 20)]),
        dict(cap=T[3], new=bigp + [d["가운데 꼬치"]], old=o3, sk_old=hs),
        dict(cap=T[4], new=ring + pins, old=o3 + bigp, sk_old=hs, arrows=[(62, y + DO, 36, y + DO), (62, y - DO, 36, y - DO)]),
        dict(cap=T[5], new=band, old=o3 + bigp + ring, sk_old=hs, arrows=[(-46, YL + 30, -46, YL + 60)]),
        dict(cap=T[6], old=base + bigp + ring + [front_proj(off_band())] + low, sk_old=hs, spin=[(0.0, YL, 33, -50, 40)]),
        dict(cap=T[7], new=lip + pins, old=o3 + bigp + band + ring, sk_old=hs, arrows=[(62, y + DO, 36, y + DO), (62, y - DO, 36, y - DO)]),
        dict(cap=T[8], old=base + bigp + band + lip + ring + low, sk_old=hs, spin=[(0.0, YL, 33, -50, 40)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("B", "T"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers((0.0, "앞")), statics()
    pr = lambda f_, m: dict(kind="print", file=f"255-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=50, el=14, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("drive", mv["작은 풀리"]), sk(SK_PL, "작은 풀리", mv["작은 풀리의 가로 꼬치"])]),
        dict(text=T[3], add=[sk(SK_AX, "위 기둥", st["가운데 꼬치"]), pr("pulley", mv["큰 풀리"])]),
        dict(text=T[4], add=[dict(kind="ring", t=2, solid=st["멈춤 고리"]), *(sk(SK_LOCK, a, q) for a, q in zip(("뒤 턱의 옆 구멍", ""), mv["옆 꼬치"].decompose()))]),
        dict(text=T[5], add=[dict(kind="buy", label="넓적한 고무줄(폭 6 mm쯤)", solid=band_solid())]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[pr("lip", mv["앞 턱"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
