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
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 238
NAME = "탈진기"
MODEL = "m238"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k238.ts, 1 단위 = 50 mm 인 것을 여기서는 1.05배로) ═════════════════
SCALE = 1.05
SC = K.UNIT * SCALE
OR_D, OR_A = (-0.3496, 2.45), (0.0, 1.4476)           # 바퀴 축, 틀 축
OR_TIP, OR_VAL, OR_ROUND, OR_AMP, OR_PEN = 0.424, 0.288, 0.012, 5.0, 1.0      # 바퀴의 끝·골 반지름, 끝 둥글림, 진자 각, 진자 길이
OR_CB, OR_CC, OR_CR = 232.0, 20.0, 0.40               # 두 팔레트의 닿는 모서리(바퀴 축에서 본 방향, 반지름)
OR_FRAME = [[-0.669, -0.055], [-0.629, -0.254], [-0.551, -0.387], [-0.413, -0.469], [-0.215, -0.509], [-0.015, -0.486], [0.188, -0.396], [0.363, -0.253], [0.547, -0.037], [0.746, 0.250], [0.906, 0.523], [0.986, 0.746], [0.971, 0.904],
            [0.906, 1.066], [0.810, 1.210], [0.682, 1.306], [0.560, 1.338], [0.482, 1.322], [0.284, 1.227], [0.223, 1.173], [0.220, 1.165], [0.226, 1.157], [0.364, 1.106], [0.504, 1.028], [0.604, 0.920], [0.656, 0.816], [0.658, 0.805], [0.650, 0.692],
            [0.584, 0.611], [0.425, 0.570], [0.186, 0.554], [-0.014, 0.530], [-0.174, 0.523], [-0.269, 0.552], [-0.279, 0.558], [-0.325, 0.649], [-0.358, 0.746], [-0.376, 0.761], [-0.726, 0.653], [-0.732, 0.648], [-0.686, 0.187]]      # 틀 윤곽(틀 축에서)

A = (0.0, 96.2)                                       # 틀 축(뒤판에서)
D = ((OR_D[0] - OR_A[0]) * SC, (OR_D[1] - OR_A[1]) * SC)      # 바퀴 축(틀 축에서)
NT, PIT = 6, 60.0
RT = OR_TIP * SC

# ═════════════════ 치수(꼬치 지름을 바꿔도 안 변함. 꼬치가 꼭 끼는 구멍만 공용 값을 따름) ═════════════════
SKN = 2.6                                             # 홈과 자리를 정할 때 쓰는 꼬치 반지름(기준 꼬치 5.2)
SKR = K.SKEWER_D / 2
CLR = 0.2                                             # 도는 자리의 틈(한쪽)
Q_FL = 6.0                                            # 이의 옆면(곧은 줄)이 바퀴 축에서 떨어진 거리: 작을수록 뾰족하고 진자가 바퀴를 되밀기 쉬움
R_TIPR = 1.1                                          # 이 끝 둥글림(원본 0.63)
RC_B, RC_C = 20.15, 20.4                               # 두 팔레트 모서리의 반지름(원본은 21)
A_B, A_C = 210.0, -4.0                                # 두 팔레트 모서리의 자리(바퀴 축에서 본 방향). 원본의 232, 20도에서 시계 방향으로 22, 24도 옮김: 팔레트가 이를 옆에서 밀게 되어, 안 끼면서 바퀴를 원본처럼 뒤로 되밂
L_FACE = 8.5                                          # 이를 막는 면의 길이
L_UP = 4.0                                            # 오른쪽 팔레트 윗면이 곧게 뻗는 길이. 그 뒤로는 갈고리 쪽으로 더 누움: 바퀴를 안 밀고 진자만 흔들 때 이 끝이 윗면에 걸려 서는 일을 줄임
PAL_R = 0.4                                           # 팔레트 모서리 둥글림
FB, FC = (186.0, 268.0), (-40.9, 66.0)                # 팔레트 모서리에서 뻗는 두 면의 방향(앞의 것이 이를 막고 되미는 면)
AMP = OR_AMP                                          # 멈춤에 닿을 때까지 진자가 기우는 각(한쪽)
PEN = OR_PEN * SC                                     # 진자 손잡이 자리(틀 축에서. 원본의 추 자리)
SLOT = (12.0, -45.9, -40.1)                            # 진자 막대에 뚫은 납작한 네모 구멍의 반폭, 아래, 위: 받침판의 멈춤 턱이 이 속에 들어감. 높이 5.8 이라 0.3 홀쭉하게 뽑혀도 눌린 가는 손가락(7.5)이 못 들어감
R_STOP = 43.0                                         # 멈춤 턱 가운데까지(틀 축에서)
NECK, R_BAR = 9.5, 60.5                               # 진자 막대의 목 반폭, 막대 끝(틀 축에서)
BAR = SLOT[0] + 4.0                                   # 네모 구멍 둘레의 막대 반폭
L_ARM = ((-45.0, 41.0), (-43.5, 31.0), (-38.5, 16.0), (-34.0, 0.0), (-10.0, 0.0), (-26.8, 16.4), (-34.0, 26.6))      # 왼팔의 윤곽(바깥쪽 위에서 아래로, 다시 안쪽 위로)
BAY = 16.2                                            # 바퀴 둘레에서 만의 바닥까지
ARM_FAT, R_CLIP = 1.3, 73.5                            # 오른팔을 양쪽으로 굵게 한 양, 틀이 축에서 가장 멀리 나가는 거리
GAP_S = 1.3                                           # 닿으면 안 되는 살과 바퀴 끝 사이

# 앞뒤(z, 뒤판 앞면 = 0)
Z_B = 7.0                                             # 받침판 앞면(꼬치 끝과 같은 높이)
ZF0, ZFT = 8.8, 27.2                                  # 틀(팔레트와 한 두께): 뒷면, 앞면
Z_BOSS, R_BOSS = 8.5, 22.0                            # 틀 기둥 둘레의 둥근 받침(틀 뒷면이 여기에 기대 덜 기움)
ZS0, ZS1 = 19.2, 27.2                                 # 바퀴
Z_STOP, Z_PED = 11.3, 7.5                             # 멈춤 턱의 앞면, 턱 둘레의 낮은 받침의 앞면
HT_S, HT_P = 55.8, 42.6                               # 바퀴 손잡이, 진자 손잡이의 앞 끝

# 두 축(받침판의 기둥)
RA, RA_B, RA_G, RA_B2 = 10.8, 7.6, 8.2, 5.0           # 틀 기둥: 반지름, 속 구멍, 홈의 반지름, 홈 둘레의 속 구멍
ZA_K, ZA_T = 22.4, 26.9                               # 꼬치 높이, 기둥 끝
RD, RD_B, RD_G, RD_B2, RD_P = 8.2, 5.7, 5.4, 2.2, 9.6      # 바퀴 기둥: 반지름, 속 구멍, 홈, 홈 둘레의 속 구멍, 아래쪽 굵은 곳
ZD_K, ZD_T = 49.2, 55.4
R_HA, R_HD = 15.0, 13.5                               # 통: 틀, 바퀴(이 사이의 골도 여기까지 메움)
FIN_A = 40.0                                          # 바퀴 손잡이가 이에서 벗어난 각(온 바퀴를 돌 때 두 팔레트와 틀 사이에서 손가락이 가장 덜 눌리는 자리)
Z_FIN = 28.4                                          # 바퀴 손잡이의 날개가 통에서 갈라져 나오는 높이(여기서부터 45도로 비스듬히 넓어져, 온 바퀴를 돌아도 틀 앞면에 안 닿음)
RH, HW = 18.2, 5.8                                    # 바퀴 손잡이: 바깥쪽 둥근 끝의 자리, 반폭
R_ST = max(RT, RH + HW)                               # 바퀴에서 축과 가장 먼 곳(손잡이 바깥 끝)
KN = 6.0                                              # 진자 손잡이 반지름
SK_A, SK_D, SK_AN = 35, 25, 15                        # 꼬치 길이: 틀, 바퀴, 받침판
SK_BACK = -8.0
N_B1 = 6                                              # 받침 꼬치를 두 단계로 나눠 꽂음: 먼저 여섯, 다음 여섯
H_B = ("E3", "K3", "Q3", "E15", "K15", "Q15", "H3", "N3", "E9", "Q9", "H15", "N15")          # 앞의 것부터 꽂음(단계 그림의 이름표가 겹치지 않게 네 귀퉁이와 가운데 먼저)

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
FING_L, FING_NEED = 15.0, 13.2
LOCK_NEED = 0.77 * 1.1
E_HI, RHO, G_ACC = 3500.0, 1.24e-3, 9.81e-3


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
        if all(_watertight(_flat(q.rotate((a, 0.0, 0.0)))) for a in (0.0, 180.0)):
            break
    return q


def teardrop(r):
    """둥근 구멍에 +y 쪽 45도 지붕(눕혀 뚫은 구멍의 천장이 처지지 않게)"""
    t = r / math.sqrt(2.0)
    return circ(r, n=32).union(Polygon([(-t, t), (t, t), (0.0, 2 * t)]))


# ═════════════════ 평면 윤곽(틀은 틀 축이, 바퀴는 바퀴 축이 원점) ═════════════════
@lru_cache(None)
def star_core():
    """끝이 여섯인 별. 끝을 둥글린 뒤의 반지름이 원본과 같게"""
    rt = RT
    for _ in range(20):
        rt = RT + R_TIPR * (rt / Q_FL - 1.0)
    rv = Q_FL / math.sin(math.pi / 6 + math.asin(Q_FL / rt))
    p = [q for k in range(NT) for q in (pol(rt, k * PIT), pol(rv, (k + 0.5) * PIT))]
    return Polygon(p).buffer(-R_TIPR, 24).buffer(R_TIPR, 24)


@lru_cache(None)
def star_plan():
    return star_core().union(circ(R_HD, n=128)).buffer(1.0, 16).buffer(-1.0, 16)


@lru_cache(None)
def corner(s):
    """팔레트 모서리(틀이 가운데 있을 때). s: 'B' 왼쪽 아래, 'C' 오른쪽"""
    return pol(*((RC_B, A_B) if s == "B" else (RC_C, A_C)), D)


@lru_cache(None)
def pallet_plan(s):
    """팔레트의 닿는 덩이"""
    c = corner(s)
    a, b = FB if s == "B" else FC
    far = ((c[0] - 6.5, c[1] - 11.0), (c[0] - 1.5, c[1] - 21.0)) if s == "B" else ((c[0] + 16.0, c[1] + 11.0),)
    return Polygon([c, pol(L_FACE, a, c), *far, pol(11.0 if s == "B" else L_UP, b, c)]).buffer(-PAL_R, 16).buffer(PAL_R, 16)


def turned(g, psi):
    return rot(g, psi)


@lru_cache(None)
def sweep_star():
    """틀에서 본, 바퀴 끝이 지날 수 있는 자리"""
    return unary_union([circ(RT, rot(Point(D), -a).coords[0], 128) for a in np.linspace(-AMP - 0.6, AMP + 0.6, 25)])


@lru_cache(None)
def hook_plan():
    """오른팔 끝에서 바퀴 쪽으로 꺾여 내려온 갈고리(오른쪽 팔레트까지)"""
    return unary_union([pallet_plan("C"), box(16.0, 59.0, 24.0, 70.0)]).convex_hull


@lru_cache(None)
def left_arm():
    """왼쪽 팔레트를 받치는 왼팔"""
    return Polygon([*L_ARM, corner("B")]).union(pallet_plan("B"))


@lru_cache(None)
def body_plan():
    """틀 윤곽: 원본 윤곽에 통, 두 팔, 진자 막대를 더함"""
    fr = Polygon([(x * SC, y * SC) for x, y in OR_FRAME])
    fr = fr.union(fr.intersection(box(24.0, 0.0, 70.0, 64.0)).buffer(ARM_FAT))
    g = unary_union([fr, circ(R_HA), left_arm(), hook_plan(), bar_plan()])
    return g.buffer(2.0, 16).buffer(-2.0, 16).intersection(circ(R_CLIP, n=360))


@lru_cache(None)
def bay_plan():
    """바퀴 아래를 파낸 만: 바퀴와 바퀴 손잡이가 닿을 수 있는 자리에서 손가락 하나(16 mm)보다 멀게. 그래서 이나 손잡이가 손가락을 틀의 바닥에 누를 수 없음"""
    far = unary_union([circ(R_ST + BAY, rot(Point(D), -a).coords[0], 128) for a in np.linspace(-AMP - 0.6, AMP + 0.6, 25)])
    return far.difference(unary_union([left_arm(), hook_plan(), circ(R_HA)]).buffer(1e-3))


@lru_cache(None)
def thick_plan():
    """틀(진자와 두 팔레트가 한 몸): 바퀴 끝이 지나는 자리에서는 팔레트만 남김"""
    keep = unary_union([pallet_plan("B"), pallet_plan("C")])
    g = body_plan().difference(sweep_star().buffer(GAP_S)).difference(bay_plan()).buffer(-1.2, 16).buffer(1.2, 16).buffer(2.0, 16).buffer(-2.0, 16)
    g = g.difference(sweep_star().buffer(GAP_S)).difference(slot_plan())
    return big(unary_union([g, keep]).buffer(1e-3)).buffer(-1e-3)


@lru_cache(None)
def slot_plan():
    return box(-SLOT[0], SLOT[1], SLOT[0], SLOT[2]).buffer(-1.0, 8).buffer(1.0, 8)


@lru_cache(None)
def bar_plan():
    """진자 막대: 목, 멈춤 턱이 들어갈 네모 구멍 둘레, 손잡이 자리"""
    ring = box(-BAR, SLOT[1] - 3.0, BAR, SLOT[2] - 0.5)
    return unary_union([box(-NECK, SLOT[1], NECK, 0.0), ring.union(box(-NECK, SLOT[1], NECK, SLOT[2] + 3.6)).convex_hull, ring.union(circ(R_BAR - PEN, (0.0, -PEN))).convex_hull])


@lru_cache(None)
def stop_plan():
    """받침판의 멈춤 턱: 네모 구멍이 양쪽 끝까지 기울어도 늘 비어 있는 자리. 양쪽 끝에서 옆면끼리 닿음"""
    g = box(-SLOT[0], SLOT[1] + 0.8, SLOT[0], SLOT[2] - 0.8)
    for a in np.linspace(-AMP, AMP, 21):
        g = g.intersection(rot(box(-SLOT[0], -99.0, SLOT[0], 0.0), a))
    return g.buffer(-1.0, 8).buffer(1.0, 8)


@lru_cache(None)
def base_plan():
    pts = [Point(K.hole(h)[0] - A[0], K.hole(h)[1] - A[1]).buffer(6.5) for h in H_B]
    top = box(-54.0, 60.0, 54.0, K.BOARD_Y[1] - 0.8 - A[1]).buffer(-3.0).buffer(3.0)
    return unary_union([circ(RA + 6.0), circ(RD_P + 6.0, D), circ(R_BOSS), stop_plan().buffer(2.0), *pts, top]).convex_hull


# ═════════════════ 맞물림: 바퀴가 팔레트에 닿을 때까지 나아간 각 ═════════════════
def wall_plan(e=0.0):
    return thick_plan().buffer(e) if e else thick_plan()


class Meet:
    """윤곽이 e 만큼 통통하고 바퀴 축이 off 만큼 비켜났을 때의 맞물림"""

    def __init__(self, e=0.0, off=(0.0, 0.0)):
        self.e, self.o = e, (D[0] + off[0], D[1] + off[1])
        self.st, self.w = star_plan().buffer(e) if e else star_plan(), wall_plan(e)
        self.sc = shapely.get_coordinates(self.st) @ np.array([1.0, 1j])
        self.wn = self.w.intersection(circ(RT + 13.0, self.o))               # 바퀴 가까이만(가장 가까운 두 점은 그대로, 셈만 빨라짐)
        self.wc = {}

    def bad(self, psi, phi):
        g = self.wc.get(psi)
        if g is None:
            g = affinity.translate(rot(self.w, psi), -self.o[0], -self.o[1]).intersection(circ(RT + 4.0))
            shapely.prepare(g)
            self.wc[psi] = g
        q = self.sc * np.exp(1j * phi * DEG)
        return bool(shapely.intersects(g, shapely.Polygon(np.stack([q.real, q.imag], 1))))

    def go(self, psi, phi, most=70.0, h=0.05):
        """phi 에서 앞(반시계)으로 처음 막힐 때까지. 겹쳐 있으면 먼저 뒤로 밀려남(3도까지)"""
        k = 0
        while self.bad(psi, phi):
            phi, k = phi - h, k + 1
            if k * h > 3.0:
                return None
        k = 0
        while not self.bad(psi, phi + h):
            phi, k = phi + h, k + 1
            if k * h > most:
                return float("inf")
        return phi


def run(m, amp=AMP, n=80, laps=2, start=-20.0):
    """진자를 amp 까지 왕복시키며 바퀴를 늘 앞으로 밀 때 [(진자 각, 바퀴 각)]. 막히거나 한 이를 넘겨 헛돌면 None"""
    a, out = next((v for v in (m.go(0.0, start + 5.0 * k) for k in range(12)) if v is not None), None), []
    if a is None or a == float("inf"):
        return None
    for i in range(n * laps + 1):
        psi = round(amp * math.sin(2 * math.pi * i / n), 6)
        a = m.go(psi, a)
        if a is None or a == float("inf"):
            return None
        out.append((psi, a))
    return out


# ═════════════════ 입체 ═════════════════
def lie_hole(z, c, a, L0, L1):
    """높이 z 에서 c 를 지나 a 도 쪽으로 L0~L1 만큼 뚫은 꼭 맞는 구멍(천장은 45도 지붕)"""
    return K.prism(teardrop(K.FIT_D / 2), L0, L1).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def lie_sk(z, c, a, L0, L1):
    return _cyl(SKR, L0, L1, n=32).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


OFF_A, OFF_D = RA_G + CLR + SKN, RD_G + CLR + SKN     # 꼬치가 축에서 비켜난 양
DIR_A = -45.0                                         # 틀 꼬치의 방향: 틀의 오른쪽 아래에서 비스듬히 위로 꽂음
SPAN_A, SPAN_D = (-8.0, 27.0), (-12.5, 12.5)          # 꼬치가 놓이는 자리(축에서 꼬치 방향으로)


def post(r, b, rg, b2, z0, zk, zt):
    """꼬치 홈이 있는 기둥. 홈의 앞쪽은 45도 비탈이라 받침 없이 뽑히고 꼬치가 그 비탈에 걸림"""
    lo, hi = zk - SKN - 0.4, zk + math.sqrt(2) * (SKN + 0.2) - SKN - CLR
    zc = lo - 0.4 - (b - b2)
    return mf.Manifold.revolve(mf.CrossSection([[(b, z0), (r, z0), (r, lo), (rg, lo), (rg, hi), (r, hi + r - rg), (r, zt), (b2, zt), (b2, zc + b - b2), (b, zc)]]), 96)


@lru_cache(None)
def base_local():
    m = K.prism(base_plan(), 0.0, Z_B)
    m = m + K.prism(stop_plan(), Z_B - 0.01, Z_STOP) + K.prism(stop_plan().buffer(1.5), Z_B - 0.01, Z_PED)
    m = m + _cyl(R_BOSS, Z_B - 0.01, Z_BOSS)
    m = m + post(RA, RA_B, RA_G, RA_B2, Z_B - 0.01, ZA_K, ZA_T) - _cyl(RA_B, 1.6, Z_BOSS + 0.1)
    pd = post(RD, RD_B, RD_G, RD_B2, Z_B - 0.01, ZD_K, ZD_T) + (_cyl(RD_P, Z_B - 0.01, ZS0 - 0.2) - _cyl(RD - 1.0, 0.0, 40.0))
    m = m + pd.translate((*D, 0.0)) - _cyl(RD_B, 1.6, Z_B + 0.1, *D)
    for h in H_B:
        x, y = K.hole(h)
        m = m - _cyl(K.FIT_D / 2, -1.0, 90.0, x - A[0], y - A[1], 32)
    return tidy(m)


@lru_cache(None)
def frame_local():
    m = K.prism(thick_plan(), ZF0, ZFT) + _cyl(KN, ZFT - 0.01, HT_P, 0.0, -PEN)
    m = m - _cyl(RA + CLR, 0.0, 90.0)
    for s in (1, -1):
        m = m - lie_hole(ZA_K, pol(s * OFF_A, DIR_A + 90.0), DIR_A, SPAN_A[0] - 0.5, 60.0)
    return tidy(m)


@lru_cache(None)
def star_local():
    """바퀴와 손잡이. 손잡이는 이에서 FIN_A 도 벗어나 뻗음"""
    fin = unary_union([box(0.0, -HW, RH, HW), circ(HW, (RH, 0.0))])
    m = K.prism(rot(star_plan(), -FIN_A), ZS0, ZS1) + _cyl(R_HD, ZS1 - 0.01, HT_S) - _cyl(RD + CLR, 0.0, 90.0)
    k = 1.03                                                                  # 45도보다 조금 가파르게(받침 없이 뽑히게)
    f = (K.prism(fin, Z_FIN, HT_S) ^ (_cone(R_HD - 0.2, R_HD - 0.2 + 14.0, Z_FIN, Z_FIN + 14.0 * k, n=256) + _cyl(40.0, Z_FIN + 14.0 * k - 0.01, HT_S + 1.0))) - _cyl(RD + CLR + 1.0, 0.0, 90.0)
    m = m + f
    for s in (1, -1):                                                         # 구멍은 손잡이까지 붙인 뒤에(손잡이 옆면에도 꼬치 길이 얕게 파임)
        m = m - lie_hole(ZD_K, (0.0, s * OFF_D), 0.0, -30.0, 30.0)
    return tidy(m.rotate((0.0, 0.0, FIN_A)))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"받침판": base_local().translate((*A, 0.0)), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    st.update({f"받침판 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


W_D = (A[0] + D[0], A[1] + D[1])                      # 바퀴 축(뒤판에서)


@lru_cache(None)
def frame_sks():
    return lie_sk(ZA_K, pol(OFF_A, DIR_A + 90.0), DIR_A, *SPAN_A) + lie_sk(ZA_K, pol(-OFF_A, DIR_A + 90.0), DIR_A, *SPAN_A)


@lru_cache(None)
def star_sks():
    return (lie_sk(ZD_K, (0.0, OFF_D), 0.0, *SPAN_D) + lie_sk(ZD_K, (0.0, -OFF_D), 0.0, *SPAN_D)).rotate((0.0, 0.0, FIN_A))


def movers(s):
    """s = (진자 각, 바퀴 각)"""
    return {"팔레트 틀": _place(frame_local(), s[0], A), "틀 꼬치": _place(frame_sks(), s[0], A), "탈진 바퀴": _place(star_local(), s[1], W_D), "바퀴 꼬치": _place(star_sks(), s[1], W_D)}


def all_solids(s):
    return {**statics(), **movers(s)}


# 끼임 공통 셈(scratch/pinch/pinch_ref.py 를 그대로 옮김): 손 10 뉴턴이 천천히 손가락(지름 16)을 12 까지 누르는 힘
FING_D, SQUEEZE, PINCH_LIM = 16.0, 12.0, 140.0 / 4 / 1.1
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


@lru_cache(None)
def _slim(g):
    return g.simplify(0.01)


@lru_cache(None)
def _rim(g, h):
    return rim(g, h)


@lru_cache(None)
def field(g, h=0.4, far=13.5):
    """윤곽 g 둘레의 거리 표(모눈 h mm, g 에서 far 넘게 먼 곳은 빼고): (왼쪽, 아래, 칸, 거리들). 끼임 셈에서 볼 필요 없는 점을 빨리 거르는 데만 씀"""
    x0, y0, x1, y1 = g.bounds
    X, Y = np.meshgrid(np.arange(x0 - far, x1 + far + h, h), np.arange(y0 - far, y1 + far + h, h))
    shapely.prepare(g)
    return x0 - far, y0 - far, h, shapely.distance(shapely.points(X, Y), g)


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
        g = _slim(g)
        memo.setdefault("shape", {})[nm] = g
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), _rim(g, fine)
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

    def slack(a, b, J, near):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈. 모눈 표(field)로 어림한 뒤, 부호가 갈릴 수 있는 곳과 0 을 지나는 걸음의 두 끝은 다시 곧이곧대로 잼(그래서 결과는 모두 잰 것과 같음)"""
        f = np.full((n, len(J)), 50.0)
        ks = np.nonzero(near < squeeze + 1e-6)[0]                             # 두 몸이 12 넘게 떨어진 자세에서는 닿을 수 없음
        if not len(ks):
            return f
        x0, y0, h, T = field(memo["shape"][b])
        ga, gb = bodies[a][0], bodies[b][0]
        q = E[a][0][J] + half * E[a][1][J]                                    # 가 의 자리에서 본 손가락 가운데
        w, d = A[ga][ks] - A[gb][ks], C[ga][ks] - C[gb][ks]                   # 나 의 자리에서 본 것으로 옮김
        co, si, cb, sb = np.cos(w)[:, None], np.sin(w)[:, None], np.cos(A[gb][ks]), np.sin(A[gb][ks])
        u = (co * q[:, 0] - si * q[:, 1] + (cb * d[:, 0] + sb * d[:, 1])[:, None] - x0) / h
        v = (si * q[:, 0] + co * q[:, 1] + (cb * d[:, 1] - sb * d[:, 0])[:, None] - y0) / h
        i, jj = np.rint(u).astype(np.int64), np.rint(v).astype(np.int64)
        on = (i >= 0) & (jj >= 0) & (i < T.shape[1]) & (jj < T.shape[0])      # 표 밖은 나 에서 12 넘게 먼 곳
        g = np.full(u.shape, 50.0)
        g[on] = T[jj[on], i[on]] - half
        f[ks] = g
        sure = np.abs(f) > 0.72 * h                                           # 가장 가까운 모눈점까지 0.71 칸: 거리는 그보다 많이 안 변함

        def exact(mask):
            k_, j_ = np.nonzero(mask)
            if len(k_):
                f[k_, j_] = dist(at(a, k_, J[j_], np.full(len(k_), half)), G[b][k_]) - half
                sure[k_, j_] = True
        exact(~sure)
        neg = f <= 0
        turn = neg != np.roll(neg, -1, axis=0)
        done = np.zeros(f.shape, bool)
        done[ks] = np.abs(g) <= 0.72 * h
        exact((turn | np.roll(turn, 1, axis=0)) & ~done)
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
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip :
            continue
        go = moved(a, b)
        if go.max() < 1e-9:
            continue
        near = memo.get(("near", b, a))
        near = memo.setdefault(("near", a, b), shapely.distance(G[a], G[b])) if near is None else near
        if near.min() >= squeeze:
            continue
        m = len(E[a][0])
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J, near)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2, near), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


# ═════════════════ 손가락 끼임 ═════════════════
def widest(g):
    """윤곽 g 속에 들어가는 가장 큰 동그라미의 지름"""
    return max([2 * float(shapely.maximum_inscribed_circle(q, 0.01).length) for q in getattr(g, "geoms", [g]) if q.area > 0.01] or [0.0])


@lru_cache(None)
def slot_shut():
    """진자 막대의 네모 구멍에 들어갈 수 있는 가장 굵은 것의 지름: (멈춤 턱보다 앞에서, 턱 옆에서). 만든 입체를 잘라, 진자를 끝에서 끝까지 0.5도씩 옮기며, 모든 윤곽이 0.3 작게 뽑혔을 때까지"""
    f, b, out = frame_local(), base_local(), [0.0, 0.0]
    near = circ(14.0, (0.0, (SLOT[1] + SLOT[2]) / 2))
    for i, zs in enumerate((np.arange(Z_STOP + 0.2, ZFT, 1.0), np.arange(ZF0 + 0.1, Z_STOP, 0.5))):
        for z in zs:
            hole = near.difference(K.D.man_slice(f, float(z)).buffer(-0.3))
            hole = next(q for q in getattr(hole, "geoms", [hole]) if q.contains(Point(0.0, (SLOT[1] + SLOT[2]) / 2)))
            peg = K.D.man_slice(b, float(z)).buffer(-0.3).intersection(near)
            for a in np.arange(-AMP, AMP + 0.1, 0.5):
                out[i] = max(out[i], widest(rot(hole, a).difference(peg)))
                if i == 0:
                    break
    return tuple(out)


@lru_cache(None)
def fin_plan():
    """바퀴 손잡이의 윤곽(바퀴 축이 원점, 이 0도일 때)"""
    return rot(unary_union([box(0.0, -HW, RH, HW), circ(HW, (RH, 0.0)), circ(R_HD)]), FIN_A)


@lru_cache(None)
def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽, 앞면 높이). e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    return {"바퀴": ("S", fat(star_plan()), ZS1), "바퀴 손잡이": ("S", fat(fin_plan()), HT_S), "틀": ("F", fat(thick_plan()), ZFT), "진자 손잡이": ("F", fat(circ(KN, (0.0, -PEN))), HT_P),
            "멈춤 턱": ("fix", fat(stop_plan()), Z_STOP), "바퀴 기둥": ("fix", fat(circ(RD_P, D)), ZS0), "받침판": ("fix", fat(base_plan()), Z_B),
            "바닥판": ("fix", box(-115.0, -120.0, 115.0, K.BASE_TOP - A[1]), 70.0)}


R_FR = 73.6                                           # 틀에서 축과 가장 먼 곳(검사에서 확인): 손이 여기를 밀 때가 가장 셈


PHI_H = 0.5                                            # 바퀴를 세워 두고 진자만 흔들 때 살피는 바퀴 자세의 간격(도)


def pose(s):
    return {"F": (s[0] * DEG, (0.0, 0.0)), "S": (s[1] * DEG, D), "fix": (0.0, (0.0, 0.0))}


def _swing(e=0.0, more=0):
    """윤곽이 e 만큼 통통한 부품끼리 맞물려, 진자를 흔들며 바퀴를 앞으로 밀 때의 자세들. 한 왕복에 more 걸음(240 이 한 왕복)을 더 이어, 왕복이 바뀌는 때를 걸쳐 눌리는 것도 봄"""
    c, p = run(Meet(e), stop_amp(e), n=240, laps=3)[240:481 + more], []
    for a, b in zip(c, c[1:]):                                                # 툭 떨어지는 동안에는 진자가 서 있고 바퀴만 1도씩
        k = max(1, int(abs(b[1] - a[1])))
        p += [a] if k < 3 else [a, *((b[0], a[1] + (b[1] - a[1]) * i / k) for i in range(k))]
    return p + [c[-1]]


@lru_cache(None)
def pinch_paths(e=0.0):
    """손으로 움직일 수 있는 길: [(이름, 자세들, 볼 방향)]. e: 통통하거나 홀쭉한 부품끼리 실제로 물려 가는 길도 더함"""
    m, out = Meet(), [("진자를 흔들며 바퀴를 앞으로 밂", _swing(0.0, 0 if e else 120), (1,))]
    c = run(m, n=240, laps=2)[240:]
    if e:
        out.append(("그만큼 크거나 작은 부품끼리 물려 진자를 흔들며 바퀴를 앞으로 밂", _swing(e, 120), (1,)))
    for psi in np.arange(-AMP, AMP + 0.1, 1.0).tolist():                     # 진자를 세워 두고 바퀴만 앞뒤로
        a, k = m.go(psi, c[60][1] if psi > 0 else c[180][1], h=0.05), 0
        b = a
        while not m.bad(psi, b - 0.25) and k < 400:
            b, k = b - 0.25, k + 1
        out.append((f"진자가 {psi:g}도에 서 있고 바퀴만 돌림", [(psi, float(v)) for v in np.linspace(b, a, max(3, int((a - b) / 0.25)))], (1, -1)))
    out.append(("진자만 끝에서 끝까지 흔듦", [(float(v), 0.0) for v in np.linspace(-AMP, AMP, 81)], (1, -1)))      # 진자와 받침판 사이(바퀴와 상관없는 짝)는 이 길 하나로
    for phi in np.arange(0.0, 60.0, PHI_H):                                     # 바퀴를 세워 두고 진자만
        ok = [round(v, 3) for v in np.linspace(-AMP, AMP, 81) if not m.bad(round(float(v), 3), phi)]
        for part in _runs(ok, 2 * AMP / 80 * 1.5):
            if len(part) > 2:
                out.append((f"바퀴가 {phi:g}도에 서 있고 진자만 흔듦", [(float(v), float(phi)) for v in part], (1, -1)))
    return out


def _runs(v, gap):
    out = []
    for x in v:
        if out and x - out[-1][-1] < gap:
            out[-1].append(x)
        else:
            out.append([x])
    return out


def pinch(e=0.0, turns_=(0, 1, 2, 3, 4, 5), step=0.5, cover=False):
    """공통 셈. 예외 없음: 다른 몸이 먼저 누른 자리도, 벌어진 각이 90도를 넘는 자리도, 앞의 몸에 덮인 자리도 안 뺌. 두 손이 함께 미는 것으로 두 손이 간 거리를 더함. 지름 16(12 까지)과 가는 손가락 지름 10(7.5 까지). turns_: 손잡이가 있을 자리(60도의 몇 배, 여러 파이썬에 나눠 맡길 때)"""
    out, B0 = ({}, {}), nip_bodies(e)
    turns = [(nm if k == 0 else f"{nm}(손잡이가 {60 * k}도 더 돈 채)", [(a, b + 60.0 * k) for a, b in ps], dirs, B0 if k == 0 else {q: v for q, v in B0.items() if q != "바퀴"}) for k in turns_ for nm, ps, dirs in pinch_paths(e)]      # 이는 60도마다 똑같지만 손잡이는 하나라 온 바퀴를 봄
    ss = {"바퀴", "바퀴 손잡이"}
    for nm, ps, dirs, B in turns:
        pairs = [frozenset(q) for q in itertools.combinations(B, 2)]
        if nm.startswith("진자만 끝"):                                         # 바퀴가 없는 짝만
            if B is not B0:
                continue
            skip = {q for q in pairs if q & ss}
        elif B is not B0:                                                     # 손잡이가 안 든 짝은 첫 자리에서 이미 똑같이 셈
            skip = {q for q in pairs if "바퀴 손잡이" not in q}
        else:                                                                 # 바퀴를 세워 둔 길에서 바퀴와 상관없는 짝은 위의 한 길에 모두 들어 있음
            skip = {q for q in pairs if not q & ss} if "서 있고 진자만" in nm else ()
        skip = {*skip, frozenset(("멈춤 턱", "진자 손잡이"))}                  # 멈춤 턱은 좁은 네모 구멍 속에 있어 눌린 손가락(지름 12, 7.5)이 못 들어감(slot_shut 이 입체로 확인)
        t = np.array([R_FR * abs(b[0] - a[0]) * DEG + R_ST * abs(b[1] - a[1]) * DEG for a, b in zip(ps, ps[1:])] + [0.0])
        P_, memo = [pose(s) for s in ps], {}
        for o, kw in zip(out, ({}, dict(fing=10.0, squeeze=7.5))):
            q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=step, cyclic=False, skip=skip, dirs=dirs, first=False, open_max=180.0, cover=cover, memo=memo, **kw)      # noqa: B023
            o[nm] = {k: (v["F"], v["ang"], v["pt"], ps[v["at"][0]]) for k, v in q.items()}
    return out


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
def _cr(a, b):
    return a[0] * b[1] - a[1] * b[0]


def touch(m, psi, phi):
    """맞물려 멈춘 자세에서 닿는 자리: (닿는 점, 팔레트가 바퀴를 미는 방향). 바퀴를 0.15도 물려 가장 가까운 두 점으로 찾음(틀 축이 원점)"""
    st = affinity.translate(rot(m.st, phi - 0.15), *m.o)
    p, q = nearest_points(st, rot(m.wn, psi))
    n = np.array([p.x - q.x, p.y - q.y])
    return np.array([(p.x + q.x) / 2, (p.y + q.y) / 2]), n / np.linalg.norm(n)


@lru_cache(None)
def contacts(e=0.0, off=(0.0, 0.0)):
    """한 왕복 동안 맞물린 자세마다 (진자 각, 바퀴 각, 진자가 간 각, 바퀴가 간 각, 닿는 점, 방향)"""
    m = Meet(e, off)
    c, out = run(m, stop_amp(e), n=160, laps=2)[159:], []
    for a, b in zip(c, c[1:]):
        if abs(b[1] - a[1]) < 3.0 and abs(b[0] - a[0]) > 1e-6:                # 떨어지는 걸음은 뺌
            p, n = touch(m, *b)
            out.append((b[0], b[1], b[0] - a[0], b[1] - a[1], p, n))
    return out


def stop_amp(e=0.0):
    """윤곽이 e 만큼 통통하고 자리가 0.3 어긋났을 때 진자가 멈춤 턱에 닿는 각(가장 덜 기우는 경우)"""
    return AMP - (2 * max(e, 0.0) + (0.3 if e else 0.0)) / R_STOP / DEG


def slide(c):
    """맞물려 움직이는 자세 c 에서 바퀴가 받는 마찰의 방향(미끄러지는 반대쪽)"""
    _, _, dpsi, dphi, p, n = c
    r = p - np.array(D)
    v = np.array([-dphi * r[1] + dpsi * p[1], dphi * r[0] - dpsi * p[0]])     # 팔레트에서 본 바퀴 쪽 점의 빠르기
    t = np.array([-n[1], n[0]])
    return t * -math.copysign(1.0, float(v @ t))


def push_back(c, mu, rb):
    """팔레트가 바퀴를 뒤로 미는 자세 c 에서, 닿는 힘 1(마찰 포함)이 바퀴를 뒤로 돌리는 팔에서 축 마찰 팔을 뺀 것. 0 보다 크면 안 끼임"""
    f = c[5] + mu * slide(c)
    return -_cr(c[4] - np.array(D), f) / np.linalg.norm(f) - mu * rb


@lru_cache(None)
def recoil_lock(e=0.0, off=(0.0, 0.0)):
    """진자가 바퀴를 뒤로 미는 모든 자세에서 끼이기 시작하는 마찰의 최솟값과 그 진자 각"""
    best = (9.0, 0.0)
    for c in contacts(e, off):
        if c[3] < -1e-3:
            for mu in np.arange(0.0, 3.0, 0.01):
                if push_back(c, mu, RD + CLR + max(e, 0.0)) <= 0:
                    best = min(best, (float(mu), c[0]))
                    break
    return best


SLANT = {"곧게": (0.0, 0.0), "옆으로 15도": (15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}
BEAR = {"틀": (RA + CLR, ZF0, ZA_T, PEN, R_BOSS), "바퀴": (RD + CLR, ZS0, ZD_T, RH, RD_P)}       # 구멍 반지름, 기둥에 기대는 뒤·앞 높이, 손잡이 팔, 뒤에서 받치는 턱의 반지름


def grip(nm, z, side, fwd, e=0.0):
    """손 힘 1 이 손잡이의 높이 z 에 걸릴 때 (마찰 1 에서 축 둘레 마찰 팔의 합, 돌리는 팔). 비틀려 기우는 것은 구멍의 앞뒤 두 끝이 기둥에 짝으로 기대 버팀, 앞뒤 힘은 턱이나 꼬치가 받침"""
    R, z0, z1, arm, ro = BEAR[nm]
    c, s, L = math.cos(fwd * DEG), math.sin(fwd * DEG), z1 - z0
    out = 0.0
    for sd in (side, -side):
        hx, hy = c * math.cos(sd * DEG), c * math.sin(sd * DEG)                # 도는 쪽, 축에서 바깥쪽
        a = [math.hypot(hx * (z - q), hy * (z - q) - s * arm) / L for q in (z0, z1)]      # 앞 끝, 뒤 끝이 받는 힘
        out = max(out, sum(a) * (R + e) + abs(s) * ro)
    return out, arm * c * math.cos(side * DEG)


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰: 두 손잡이(쥔 높이와 비스듬한 쪽마다, 윤곽이 0.3 크거나 작을 때까지)"""
    out = {}
    for nm, top_ in (("틀", HT_P), ("바퀴", HT_S)):
        for zn, z in (("가운데", top_ - FING_L / 2), ("끝", top_)):
            for sn, (a, b) in SLANT.items():
                f, arm = grip(nm, z, a, b, 0.3)
                out[f"{nm} 손잡이 {zn} {sn}"] = arm / f
    return out


@lru_cache(None)
def masses():
    """부품마다 (무게 g, 무게 중심, 축 둘레 관성 g 제곱 mm). 속이 꽉 찬 것으로"""
    out = {}
    for nm, m in (("틀", frame_local()), ("바퀴", star_local())):
        t = K.to_mesh(m)
        t.density = RHO
        c = t.center_mass
        out[nm] = (float(t.mass), tuple(float(v) for v in c), float(t.moment_inertia[2, 2] + t.mass * (c[0] ** 2 + c[1] ** 2)))
    return out


@lru_cache(None)
def hand_need(mu, worst=False):
    """바퀴 이 끝에 1 뉴턴 짐(되돌리는 쪽)을 단 채: (바퀴 손잡이를 미는 힘, 그 힘으로 바퀴를 밀고 있을 때 진자를 천천히 흔드는 힘의 최대). worst: 손잡이 끝을 15도 비스듬히"""
    ways = [(1.0, *v) for v in SLANT.values()] if worst else [(0.5, 0.0, 0.0)]
    best = [0.0, 0.0]
    (wf, cf, _), (ws, cs, _) = masses()["틀"], masses()["바퀴"]
    for k, a, b in ways:
        z = lambda t: t if k == 1.0 else t - FING_L / 2                       # noqa: B023,E731
        f, arm = grip("바퀴", z(HT_S), a, b)
        g = ws * G_ACC * (math.hypot(cs[0], cs[1]) + mu * (RD + CLR))
        s = (RT + mu * (RD + CLR) + g) / (arm - mu * f)
        best[0] = max(best[0], s)
        tq = s * RH                                                           # 바퀴를 미는 돌림힘(마찰이 없다고 치고 팔레트로 다 감)
        f, arm = grip("틀", z(HT_P), a, b)
        for c in contacts():
            p, u = c[4], c[5] + mu * slide(c)
            N = tq / max(-_cr(p - np.array(D), u), 1e-3)
            load = _cr(p, u * N) * math.copysign(1.0, c[2])                    # 팔레트가 받는 힘(-u N)이 진자를 막는 돌림힘
            need = max(load, 0.0) + mu * (RA + CLR) * np.linalg.norm(u) * N + wf * G_ACC * (math.hypot(cf[0], cf[1]) + mu * (RA + CLR))
            best[1] = max(best[1], need / (arm - mu * f))
    return tuple(best)


@lru_cache(None)
def pallet_force(hold=HAND, F=HOLD):
    """바퀴 손잡이를 F 로 밀 때 이 끝이 팔레트를 누르는 가장 큰 힘과 그 자세. 틀은 축 마찰(0.2·0.3·0.5)과 멈춤 턱, 그리고 다른 손 hold 뉴턴(진자 손잡이에서)이 버티는 데까지만 버팀. 닿는 힘은 마찰 원뿔 안의 모든 방향"""
    best, tq = (0.0, None), F * (RH + HW)
    for c, mu in itertools.product(contacts(), (0.2, 0.3, 0.5)):
        for m in np.linspace(-mu, mu, 21):
            u = c[5] + m * np.array([-c[5][1], c[5][0]])
            u = u / np.linalg.norm(u)
            d, turn = -_cr(c[4] - np.array(D), u), -_cr(c[4], u)               # 바퀴에서의 팔, 틀을 반시계로 돌리려는 팔
            if d <= 0 or best[0] >= tq / d:
                continue
            at_stop = abs(c[0]) > AMP - 0.02 and turn * c[0] > 0
            if at_stop or (abs(turn) - mu * (RA + CLR)) * tq / d <= hold * PEN:
                best = (tq / d, (c, float(m)))
    return best


CYC = run(Meet(), n=160, laps=2)[160:]                # 한 왕복(끝 자세까지)


# ═════════════════ 뽑기 오차 ═════════════════
def catch(m, c):
    """이가 툭 떨어져 다른 팔레트에 걸릴 때 얼마나 깊이 걸리나: 진자를 몇 도 되돌려도 여전히 걸리는지의 최소(3도까지 0.1도씩). 얕으면 부딪힌 힘에 진자가 밀려 이를 건너뜀"""
    low = 3.0
    for a, b in zip(c, c[1:]):
        if b[1] - a[1] > 3.0:
            s = 1 if b[0] > 0 else -1
            ok = lambda d: (g := m.go(round(b[0] - s * d, 6), b[1] - 1.5)) is not None and abs(g - b[1]) < 4.0      # noqa: B023, E731
            low = min(low, next((0.1 * k for k in range(31) if not ok(0.1 * k)), 3.0))
    return low


def _rob(part, of=2):
    """모든 윤곽이 한쪽으로 e 통통하고 축 사이가 0.3 어긋난 채(굴대 틈까지 여덟 쪽): [(e, 축이 밀린 양, 한 왕복에 돈 각의 최소, 최대, 이를 놓는 진자 각의 최대, 그때 멈춤에 닿는 각, 되밀 때 끼이는 마찰의 최소, 이가 걸리는 깊이(catch)의 최소)]"""
    out = []
    for e, d in ((0.3, 0.3), (-0.3, 0.3), (0.2, 0.3), (-0.2, 0.3), (0.0, 0.3), (0.3, 0.0), (-0.3, 0.0))[part::of]:
        r, got, rel, lk, am, dp = d + 2 * CLR - 2 * min(e, 0.0), [], 0.0, 9.0, stop_amp(e), 9.0
        for i in range(8):
            off = tuple(round(v, 6) for v in pol(r, 45.0 * i))
            n = 160
            mt = Meet(e, off)
            c = run(mt, am, n=n, laps=3)
            if c is None:
                got += [0.0]
                dp = 0.0
                continue
            got += [c[k + n][1] - c[k][1] for k in (n, 2 * n)]
            rel = max([rel] + [abs(b[0]) for a, b in zip(c[n:], c[n + 1:]) if b[1] - a[1] > 3.0])
            dp = min(dp, catch(mt, c[2 * n:]))
            lk = min(lk, recoil_lock(e, off)[0])
        out.append((e, d, min(got), max(got), rel, am, lk, dp))
    return out


def rob_0():
    return _rob(0)


def rob_1():
    return _rob(1)


# ═════════════════ 빠르게 흔들 때(시간 흉내) ═════════════════
def fast_sim(rps, push, solid=1.0, n=5, dt=1e-4, bounce=0.4, jerk=False):
    """진자를 1초에 rps 번 왕복, 바퀴 손잡이는 push 뉴턴으로 늘 밂. 바퀴는 제 관성(solid 배)으로 움직이고 팔레트에 닿으면 되튐. 돌려줌: 왕복마다 바퀴가 돈 각"""
    m, I = Meet(), masses()["바퀴"][2] * solid * 1e-9                         # kg m2
    phi, w, out, al = run(m, n=80, laps=1)[-1][1], 0.0, [], push * RH * 1e-3 / I
    steps = int(round(1 / rps / dt))
    for k in range(steps * n + 1):
        x = (k / steps) % 1.0
        psi = AMP * (math.sin(2 * math.pi * x) if not jerk else (4 * x if x < 0.25 else 2 - 4 * x if x < 0.75 else 4 * x - 4))
        psi = round(psi, 2)
        w += al * dt
        phi += w * dt / DEG
        if m.bad(psi, phi):
            for j in range(1, 400):
                s = next((s for s in (-1, 1) if not m.bad(psi, phi + s * j * 0.02)), 0)
                if s:
                    phi += s * j * 0.02
                    w = s * bounce * abs(w)
                    break
            else:
                return [0.0]
        if k % steps == 0:
            out.append(phi)
    return [b - a for a, b in zip(out, out[1:])]


def _grid(g, b, h=0.1):
    """윤곽 g 까지의 부호 있는 거리(속은 빼기)를 네모 b 에서 h 칸으로 잰 표"""
    x, y = np.arange(b[0], b[2] + h, h), np.arange(b[1], b[3] + h, h)
    X, Y = np.meshgrid(x, y)
    q = g.intersection(box(*b).buffer(3.0))
    shapely.prepare(q)
    d = shapely.distance(shapely.points(X, Y), q.boundary)
    return b[0], b[1], h, np.where(shapely.contains_xy(q, X, Y), -d, d)


def _sink(t, x, y):
    """점들이 표의 윤곽 속에 파고든 것: (번호, 깊이, 바깥쪽 가로, 세로)"""
    x0, y0, h, T = t
    u, v = (x - x0) / h, (y - y0) / h
    k = np.nonzero((u >= 0) & (v >= 0) & (u < T.shape[1] - 1) & (v < T.shape[0] - 1))[0]
    i, j = u[k].astype(int), v[k].astype(int)
    a, c, A_, B_, C_, D_ = u[k] - i, v[k] - j, T[j, i], T[j, i + 1], T[j + 1, i], T[j + 1, i + 1]
    d = (A_ * (1 - a) + B_ * a) * (1 - c) + (C_ * (1 - a) + D_ * a) * c
    gx, gy = (B_ - A_) * (1 - c) + (D_ - C_) * c, (C_ - A_) * (1 - a) + (D_ - B_) * a
    n, q = np.maximum(np.hypot(gx, gy), 1e-12), d < 0
    return k[q], -d[q], (gx / n)[q], (gy / n)[q]


def push_sim(e, off, push=10.0, hand=15.0, mu=0.2, rps=2.0, mh=0.05, n=7, dt=4e-5):
    """힘으로 푸는 시간 흉내(fast_sim 은 진자가 안 밀린다고 봄): 윤곽이 e 만큼 통통하고 두 축이 off 만큼 어긋나고, 축은 구멍 틈만큼 힘 쪽으로 밀림. 바퀴 손잡이는 push 뉴턴으로 늘 밀고(손 무게 mh kg 이 함께 움직임), 진자는 hand 뉴턴까지만 내는 손이 1초에 rps 번 끝에서 갑자기 되돌리며 흔듦. 닿는 곳은 단단한 용수철과 마찰 mu. 돌려줌: 진자가 오른쪽 끝에 올 때마다 잰, 왕복마다 바퀴가 돈 각"""
    fr, st = wall_plan(e), star_plan().buffer(e)
    near = fr.intersection(circ(RT + 10.0, D))
    gf, gs = _grid(near, (-50.0, 24.0, 17.0, 72.0)), _grid(st, (-23.5, -23.5, 23.5, 23.5))
    dense = lambda g: np.concatenate([shapely.get_coordinates(r.segmentize(0.35))[:-1] for p in getattr(g, "geoms", [g]) for r in (p.exterior, *p.interiors)])      # noqa: E731
    sp, fp = dense(st.simplify(0.004)), dense(near.simplify(0.004))
    sp, fp = sp[np.hypot(*sp.T) > 17.5], fp[np.hypot(*(fp - D).T) < RT + 6.5]       # 닿을 수 있는 점만(진자가 5도 기울면 팔레트가 6 mm 까지 옮겨감)
    I, Ip, cl, am = masses()["바퀴"][2] * 0.7e-3 + mh * RH ** 2, 90.0, CLR - min(e, 0.0), stop_amp(e) * DEG       # kg mm2(틀은 손까지)
    kn, kd, m = 1.2e5, 12.0, 0.007                                            # 닿는 곳의 용수철(밀리뉴턴/mm)과 잦아듦, 이 끝에서 본 무게
    O, c, f = np.array(D) + off, np.array(D) + off, np.zeros(2)
    phi, w, psi, pv, Fl, was, out, T = 12 * DEG, 0.0, 0.0, 0.0, np.zeros(2), 1, [], int(round(1 / rps / dt))
    for k in range(T * n + 1):
        x = (k % T) / T
        tgt = am * (4 * x if x < 0.25 else 2 - 4 * x if x < 0.75 else 4 * x - 4)
        cs, ss, cf, sf = math.cos(phi), math.sin(phi), math.cos(psi), math.sin(psi)
        X, Y = cs * sp[:, 0] - ss * sp[:, 1] + c[0], ss * sp[:, 0] + cs * sp[:, 1] + c[1]
        u, v = cf * (X - f[0]) + sf * (Y - f[1]), -sf * (X - f[0]) + cf * (Y - f[1])
        i, d, a, b = _sink(gf, u, v)
        got = [(X[i], Y[i], d, cf * a - sf * b, sf * a + cf * b)] if len(i) else []
        X, Y = cf * fp[:, 0] - sf * fp[:, 1] + f[0], sf * fp[:, 0] + cf * fp[:, 1] + f[1]
        i, d, a, b = _sink(gs, cs * (X - c[0]) + ss * (Y - c[1]), -ss * (X - c[0]) + cs * (Y - c[1]))
        got += [(X[i], Y[i], d, ss * b - cs * a, -ss * a - cs * b)] if len(i) else []
        G, Mw, Mf = np.zeros(2), 0.0, 0.0
        if got:
            px, py, d, ux, uy = (np.concatenate(q) for q in zip(*got))
            vx, vy = -w * (py - c[1]) + pv * (py - f[1]), w * (px - c[0]) - pv * (px - f[0])
            N = np.maximum(kn * d - kd * (vx * ux + vy * uy), 0.0)
            vt = vy * ux - vx * uy
            ft = np.minimum(mu * N, np.abs(vt) * m / was / dt / 2) * np.sign(vt)
            hx, hy = N * ux + ft * uy, N * uy - ft * ux
            G, was = np.array([hx.sum(), hy.sum()]), max(int((N > 0).sum()), 1)
            Mw, Mf = float(((px - c[0]) * hy - (py - c[1]) * hx).sum()), -float(((px - f[0]) * hy - (py - f[1]) * hx).sum())
        else:
            was = 1
        P, ha = push * 1e3, phi + FIN_A * DEG
        Fl = Fl + (G - Fl) * dt / 1e-3                                        # 축이 받는 힘(1밀리초로 고르게)
        lx, ly = Fl[0] - P * math.sin(ha), Fl[1] + P * math.cos(ha)
        L, Lf = math.hypot(lx, ly), math.hypot(*Fl)
        w += (Mw + P * RH) / I * dt
        w = math.copysign(max(abs(w) - mu * L * RD / I * dt, 0.0), w)
        hd = max(-hand * PEN * 1e3, min(hand * PEN * 1e3, 4e7 * (tgt - psi) - 3e5 * pv))
        M, over = hd + Mf, abs(psi) - am
        if over > 0:
            M -= math.copysign(3e9 * over, psi) + 3e5 * pv
        pv += M / Ip * dt
        pv = math.copysign(max(abs(pv) - mu * (Lf + abs(hd) / PEN) * RA / Ip * dt, 0.0), pv)
        phi, psi = phi + w * dt, psi + pv * dt
        c = c + (O + (np.array([lx, ly]) * cl / L if L > 50 else 0.0) - c) * dt / 1e-3
        f = f + ((-Fl * cl / Lf if Lf > 50 else 0.0) - f) * dt / 1e-3
        if k % T == T // 4:
            out.append(phi / DEG)
    return [b - a for a, b in zip(out, out[1:])]


def hard_push(i):
    """가장 나쁜 오차(윤곽 0.3 홀쭉, 축 0.3 어긋남)에서 바퀴를 10 뉴턴으로 세게 밀며 진자를 갑자기 되돌릴 때 왕복마다 돈 각"""
    a = (55.0, 100.0, 145.0)[i]
    return a, push_sim(-0.3, np.array(pol(0.3, a)))


def fast_table():
    return {(p, so, j): fast_sim(2.0, p, so, jerk=j) for p, so, j in ((0.5, 3.0, False), (2.0, 1.0, False), (10.0, 1.0, False), (2.0, 1.0, True), (10.0, 0.5, True))}


# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
def _fem(g, fixed, pt, F, b, h=0.1, near=1.0):
    """평면 응력 유한 요소(네모 칸 h mm)로 윤곽 g 를 풀어 가장 큰 폰 미제스 응력. 닿는 점에서 near mm 안(눌린 자국)은 빼고, 계단 가장자리가 튀지 않게 0.5 mm 네모 안에서 고르게 함"""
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
    used = np.zeros(N, bool)
    used[dof.ravel()] = True
    PX, PY = (v.ravel() for v in np.meshgrid(x0 + np.arange(nx + 1) * h, y0 + np.arange(ny + 1) * h))
    fr = (used & ~np.repeat(fixed(PX, PY), 2)).astype(float)
    w = (np.hypot(PX - pt[0], PY - pt[1]) < 0.35) & used[::2]
    f = np.zeros(N)
    f[0::2][w], f[1::2][w] = F[0] / w.sum(), F[1] / w.sum()
    f *= fr
    dg = np.maximum(np.bincount(dof.ravel(), np.tile(np.diag(Ke), len(dof)), N), 1e-9)
    u, r = np.zeros(N), f.copy()
    p = r / dg
    rz, r0 = r @ p, math.sqrt(f @ f)
    while math.sqrt(r @ r) > 1e-6 * r0:                                       # 켤레 기울기법
        q = np.bincount(dof.ravel(), ((p * fr)[dof] @ Ke).ravel(), N) * fr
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
    ok = on & (np.hypot(XX - pt[0], YY - pt[1]) > near) & ~fixed(XX, YY)
    return float(np.sqrt(sx * sx - sx * sy + sy * sy + 3 * t * t)[ok].max())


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


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


def post_stress(nm, extra=()):
    """한 손 50 뉴턴이 틀·바퀴의 여러 자리에 26 방향으로 걸릴 때 기둥의 뿌리·가는 홈 자리 응력의 최대: {자리: 응력}. 홈 자리는 손 힘이 두 끝에서만 기둥에 기댈 때(가장 나쁨). extra: 같은 기둥에 함께 걸리는 옆 힘 (힘, 높이)"""
    if nm == "틀":
        r, b, rg, b2, z0, z1, zk = RA, RA_B, RA_G, RA_B2, Z_BOSS, ZA_T, ZA_K
        pts = [(x, y, ZFT) for x, y in shapely.get_coordinates(thick_plan().simplify(0.3))] + [(0.0, -PEN, HT_P - FING_L / 2)]
    else:
        r, b, rg, b2, z0, z1, zk = RD, RD_B, RD_G, RD_B2, ZS0 - 0.2, ZD_T, ZD_K
        pts = [(*pol(RT, 60.0 * k), ZS1) for k in range(6)] + [(*pol(RH + HW, FIN_A), HT_S - FING_L / 2)]
    zr = BEAR[nm][1]
    a1, a2 = math.pi * (r * r - b * b), math.pi * (rg * rg - b2 * b2)
    g0, g1 = zk - SKN - 0.4, zk + math.sqrt(2) * (SKN + 0.2) - SKN - CLR
    out = {"뿌리": 0.0, "홈": 0.0}
    for p, d in itertools.product(pts, DIRS):
        f = HOLD * np.array(d)
        M = lambda z: np.array([p[1] * f[2] - (p[2] - z) * f[1], (p[2] - z) * f[0] - p[0] * f[2]])      # noqa: B023,E731  높이 z 둘레의 굽힘
        ex = sum(F * max(h - z0, 0.0) for F, h in extra)
        out["뿌리"] = max(out["뿌리"], 1.5 * (np.linalg.norm(M(z0)) + ex) / tube(r, b) + abs(f[2]) / a1)
        front = np.linalg.norm(M(zr)) / (z1 - zr)                             # 앞 끝이 받는 힘
        out["홈"] = max(out["홈"], 1.5 * front * (z1 - g0) / tube(rg, b2) + abs(f[2]) / a2)
    if nm == "바퀴":                                                          # 굵은 받침의 뿌리
        out["굵은 곳 뿌리"] = max(1.5 * np.hypot(p[1] * f[2] - (p[2] - Z_B) * f[1], (p[2] - Z_B) * f[0] - p[0] * f[2]) / tube(RD_P, RD_B) for p in pts for d in DIRS for f in [HOLD * np.array(d)])
    return out


def arm_cuts():
    """틀의 오른팔을 만(灣)의 가운데에서 뻗는 줄로 자른 단면: [(가운데 점, 폭, 팔이 뻗는 방향)]"""
    c, g, out = (12.0, 46.0), thick_plan(), []
    for a in np.arange(-75.0, 72.0, 3.0):
        q = shapely.LineString([c, pol(120.0, a, c)]).intersection(g)
        q = max(getattr(q, "geoms", [q]), key=lambda v: v.length)
        (x0, y0), (x1, y1) = q.coords[0], q.coords[-1]
        mid = ((x0 + x1) / 2, (y0 + y1) / 2)
        g2 = shapely.LineString([pol(60.0, b, mid) for b in (0, 180)])
        w = min(max((s for s in getattr(shapely.LineString([pol(60.0, b, mid), pol(60.0, b + 180, mid)]).intersection(g), "geoms", [shapely.LineString([pol(60.0, b, mid), pol(60.0, b + 180, mid)]).intersection(g)]) if s.distance(Point(mid)) < 1e-6), key=lambda v: v.length).length for b in range(0, 180, 5)) if g2 else q.length
        out.append((mid, w, a))
    return out


def left_cuts():
    """틀의 왼팔을 가로줄로 자른 단면: [(가운데 점, 폭, 높이)]"""
    out = []
    for y in np.arange(8.0, corner("B")[1] - 3.0, 1.5):
        q = shapely.LineString([(-60.0, y), (-8.0, y)]).intersection(thick_plan())
        q = min(getattr(q, "geoms", [q]), key=lambda v: v.bounds[0])
        out.append((((q.bounds[0] + q.bounds[2]) / 2, float(y)), q.length, float(y)))
    return out


def arm_stress(F, pt, fwd, cuts=None):
    """틀 두 팔 가운데 하나(cuts 가 없으면 오른팔) 끝의 점 pt 를 힘 F 로 당길 때 단면마다의 응력 최대. fwd: 앞으로(굽힘과 비틀림을 함께 큰 쪽으로), 아니면 판과 나란히 가장 나쁜 방향으로"""
    t, best = ZFT - ZF0, (0.0, 0.0)
    for mid, w, a in cuts or arm_cuts():
        L = math.hypot(pt[0] - mid[0], pt[1] - mid[1])
        if fwd:
            s = F * L / slab(w, t)
            tau = F * L / (2 * (w - WALL) * (t - SKIN) * SKIN)
            v = max(s, math.sqrt(3) * tau, math.sqrt(0.5 * s * s + 1.5 * tau * tau))
        else:
            v = F * L / slab(t, w, SKIN, WALL) + F / (2 * w * SKIN + 2 * t * WALL)
        best = max(best, (v, a))
    return best


def shell(g, tw=WALL):
    """윤곽에서 벽 4겹만 남긴 것"""
    return g.difference(g.buffer(-tw))


def zmin(g):
    return min(zmod_axis(g, a) for a in range(0, 180, 10))


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계). 한 손 50 뉴턴을 손이 닿는 모든 곳에"""
    skw, kt, t = math.pi * K.SKEWER_D ** 3 / 32, 1.5, ZFT - ZF0
    pf, (c, _) = pallet_force()
    pa, pd = post_stress("틀"), post_stress("바퀴")
    zc = (ZS0 + ZS1) / 2
    zh, zp = HT_S - FING_L / 2, HT_P - FING_L / 2
    stop = (HOLD * PEN + pf * math.hypot(*c[4])) / R_STOP             # 멈춤 턱이 받는 힘: 진자 손잡이를 밀거나, 바퀴를 밀어 팔레트가 밀릴 때(둘을 더함: 더 엄함)
    stop1 = max(HOLD * R_FR, pf * math.hypot(*c[4])) / R_STOP
    # 이 끝과 팔레트 모서리(유한 요소)
    r0 = np.array(D)
    q = affinity.rotate(affinity.translate(Point(c[4]), -r0[0], -r0[1]), -c[1], origin=(0, 0)).coords[0]
    k = round(math.degrees(math.atan2(q[1], q[0])) / PIT) * PIT
    n = pol(1.0, math.degrees(math.atan2(c[5][1], c[5][0])) - c[1])
    st = star_plan()
    tip = _fem(rot(st, -k).intersection(box(8.0, -9.0, 30.0, 9.0)), lambda x, y: x < R_HD - 0.5, tuple(rot(Point(q[0] + 0.25 * n[0], q[1] + 0.25 * n[1]), -k).coords[0]), tuple(pf * v for v in pol(1.0, math.degrees(math.atan2(n[1], n[0])) - k)), ZS1 - ZS0)
    pal = {}
    for s in "BC":                                                            # 팔레트마다 닿은 자세 가운데 모서리에 가장 가까운 것
        cs = [v for v in contacts() if (v[0] > 0) == (s == "C") and abs(v[0]) > 3.0]
        v = min(cs, key=lambda v: np.linalg.norm(rot(Point(v[4]), -v[0]).coords[0] - np.array(corner(s))))
        p, a = np.array(rot(Point(v[4]), -v[0]).coords[0]), math.degrees(math.atan2(v[5][1], v[5][0])) - v[0]
        u = np.array(pol(1.0, a))
        pal[s] = _fem(thick_plan().intersection(circ(14.0, corner(s))), lambda x, y, s=s: np.hypot(x - corner(s)[0], y - corner(s)[1]) > 13.0, tuple(p - 0.25 * u), tuple(-pf * u), ZS1 - ZS0)
    # 이를 앞으로·옆으로: 끝에서 x 만큼 안쪽 단면
    fw = sd = 0.0
    for r in np.arange(R_HD, RT - 1.5, 0.5):
        w = shapely.LineString([(r, -9), (r, 9)]).intersection(st).length
        fw, sd = max(fw, HOLD * (RT - r) / slab(w, ZS1 - ZS0)), max(sd, HOLD * (RT - r) / slab(ZS1 - ZS0, w, SKIN, WALL))
    root = shell(K.D.man_slice(star_local(), ZS1 + 0.3).buffer(0))
    neck = shell(K.D.man_slice(star_local(), ZD_K).buffer(0))
    sa, sb = HOLD * (R_FR + R_BOSS) / (OFF_A + R_BOSS), HOLD * (RH + HW + RD_P) / (OFF_D + RD_P)      # 앞으로 당기면 반대쪽 턱을 받침으로 들려 가까운 꼬치 하나가 다 받는 것으로
    span = lambda rb, o: 2 * math.sqrt((rb + CLR) ** 2 - (o - SKN) ** 2)      # noqa: E731
    L, leg, hs = R_BAR - 27.0, BAR - SLOT[0], SLOT[2] - SLOT[1]
    aA, aD = tube(RA, RA_B), tube(RD, RD_B)
    root_s = lambda z, g: kt * stop * ((ZF0 + Z_STOP) / 2 - z) * (1 / zmod_axis(shell(g), 90) + 0.5 / zmod_axis(shell(g), 0))      # noqa: E731  턱이 틀과 겹친 높이의 가운데가 눌림
    return [
        ("틀 기둥 뿌리", pa["뿌리"], LIM_X),
        ("틀 기둥의 꼬치 홈", pa["홈"], LIM_X),
        ("틀 기둥 뿌리(바퀴를 밀어 팔레트가 멈춤까지 밀린 채)", kt * (pf * (zc - Z_BOSS) + stop1 * (Z_STOP - Z_BOSS)) / aA, LIM_X),
        ("바퀴 기둥 가운데 턱", pd["뿌리"], LIM_X),
        ("바퀴 기둥의 꼬치 홈", pd["홈"], LIM_X),
        ("바퀴 기둥 뿌리", pd["굵은 곳 뿌리"], LIM_X),
        ("바퀴 기둥 가운데 턱(손잡이를 밀고 팔레트가 막을 때)", kt * (HOLD * (zh - ZS0 + 0.2) + pf * (zc - ZS0 + 0.2)) / aD, LIM_X),
        ("바퀴 기둥 뿌리(손잡이를 밀고 팔레트가 막을 때)", kt * (HOLD * (zh - Z_B) + pf * (zc - Z_B)) / tube(RD_P, RD_B), LIM_X),
        ("바퀴 손잡이 뿌리(옆으로)", kt * HOLD * (zh - ZS1) / zmin(root), LIM_X),
        ("바퀴 손잡이의 꼬치 구멍 높이(옆으로)", kt * HOLD * (HT_S - ZD_K) / zmin(neck), LIM_X),
        ("진자 손잡이 뿌리(옆으로)", kt * HOLD * (zp - ZFT) / tube(KN, 0.0), LIM_X),
        ("진자 막대의 목(끝을 앞뒤로)", HOLD * L / slab(2 * NECK, t), LIM_P),
        ("진자 막대의 목(끝을 옆으로)", HOLD * L / slab(t, 2 * NECK, SKIN, WALL), LIM_P),
        ("진자 막대의 목(멈춤에 닿은 채 틀을 밀 때)", stop * (R_STOP + 4.0 - 27.0) / slab(t, 2 * NECK, SKIN, WALL), LIM_P),
        ("진자 막대의 비틀림(전단을 당김으로 고침)", math.sqrt(3) * HOLD * (zp - (ZF0 + ZFT) / 2) / (2 * (2 * NECK - WALL) * (t - SKIN) * SKIN), LIM_P),
        ("네모 구멍 양옆 살(끝을 앞뒤로, 비틀림까지)", (HOLD * (R_BAR + SLOT[2]) / 2 + HOLD * (zp - (ZF0 + ZFT) / 2) / (2 * SLOT[0] + leg) * hs / 2) / slab(leg, t), LIM_P),
        ("네모 구멍 양옆 살(끝을 옆으로)", HOLD * (R_BAR + SLOT[2]) / (2 * SLOT[0] + leg) / (2 * SKIN * leg + 2 * WALL * (t - 2 * SKIN)) + HOLD / 2 * hs / 2 / slab(t, leg, SKIN, WALL), LIM_P),
        ("네모 구멍 옆 살(멈춤 턱에 눌릴 때. 뒤쪽만 닿고 45도로 퍼짐)", stop * hs / 8 / slab(Z_STOP - ZF0 + hs / 2, leg, SKIN, WALL), LIM_P),
        ("틀 왼팔(끝을 앞뒤로)", arm_stress(HOLD, (-46.0, 42.0), True, left_cuts())[0], LIM_P),
        ("틀 왼팔(팔레트가 이에 밀릴 때)", arm_stress(max(pf, HOLD), corner("B"), False, left_cuts())[0], LIM_P),
        ("틀 오른팔(끝을 앞뒤로)", arm_stress(HOLD, corner("C"), True)[0], LIM_P),
        ("틀 오른팔(팔레트가 이에 밀릴 때)", arm_stress(pf, corner("C"), False)[0], LIM_P),
        ("이 끝(팔레트에 밀릴 때, 유한 요소)", tip, LIM_P),
        ("왼쪽 팔레트 모서리(유한 요소)", pal["B"], LIM_P),
        ("오른쪽 팔레트 모서리(유한 요소)", pal["C"], LIM_P),
        ("이 끝을 앞뒤로", fw, LIM_P),
        ("이 끝을 옆으로", sd, LIM_P),
        ("멈춤 턱 뿌리(받침 위, 마찰 0.5 로 비스듬히 밀릴 때까지)", root_s(Z_PED, stop_plan()), LIM_X),
        ("멈춤 턱의 받침 뿌리", root_s(Z_B, stop_plan().buffer(1.5)), LIM_X),
        ("틀 꼬치(틀을 앞으로)", sa * span(RA, OFF_A) / 8 / skw, LIM_SK),
        ("바퀴 꼬치(손잡이를 앞으로)", sb * span(RD, OFF_D) / 8 / skw, LIM_SK),
        ("받침판(틀을 앞으로)", HOLD * (R_FR + RA) / slab(2 * R_BOSS + 40.0, Z_B), LIM_P),
    ]


def two_hands():
    """참고: 두 손이 다 50 뉴턴으로 맞밀 때 한계의 몇 배인가"""
    pf = pallet_force(HOLD)[0]
    return pf, {"틀 오른팔": arm_stress(pf, corner("C"), False)[0] / LIM_P, "바퀴 기둥": 1.5 * (HOLD * (HT_S - FING_L / 2 - Z_B) + pf * ((ZS0 + ZS1) / 2 - Z_B)) / tube(RD_P, RD_B) / LIM_X}


# ═════════════════ 입체로 확인 ═════════════════
ASM_S = (0.0, 14.0)                                   # 조립할 때의 자세
DRAW_S = CYC[0]
FULL = [(a, b + 60.0 * k) for k in range(6) for a, b in CYC[:160]]      # 여섯 왕복: 손잡이가 온 바퀴를 돎


@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in FULL[::5] for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def solid_shape():
    """만든 입체를 잘라 잰 것: 이 수, 이 끝 반지름, 두 팔레트 모서리까지의 거리, 틀에서 축과 가장 먼 거리"""
    g = big(K.D.man_slice(star_local(), (ZS0 + ZS1) / 2))
    w = K.D.man_slice(frame_local(), (ZS0 + ZS1) / 2)
    n = len([s for s in getattr(circ((RT + R_HD) / 2, n=256).exterior.intersection(Polygon(g.exterior)), "geoms", [])])
    seg = shapely.ops.linemerge(circ((RT + R_HD) / 2, n=256).exterior.intersection(Polygon(g.exterior)))
    n = len(getattr(seg, "geoms", [seg])) if n else 0
    return n, max(math.hypot(*p) for p in g.exterior.coords), [w.distance(Point(corner(s))) for s in "BC"], max(math.hypot(*p) for p in shapely.get_coordinates(K.D.man_plan(frame_local())))


def _over(part, of=2):
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침(맞물려 도는 길 전체): (최대, 어디, 자세 수, 걸린 자세마다 바퀴를 0.05도씩 더 밀어 입체가 팔레트에 닿기까지의 각 가운데 가장 큰 것)"""
    st, worst, who, late = statics(), 0.0, "", 0.0
    idx = list(range(0, 161, 4))[part::of]
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b]) if {a, b} != {"뒤판", "바닥판"} else 0.0
            if v > worst:
                worst, who = v, f"{a}~{b}"
    drops = [(a[0], a[1] + (b[1] - a[1]) * k / 4) for a, b in zip(CYC, CYC[1:]) if b[1] - a[1] > 3 for k in range(1, 4)]      # 툭 떨어지는 길
    more = [(a, b + 60.0 * k) for k in range(1, 6) for a, b in [CYC[i] for i in idx] + drops[part::of]]      # 손잡이가 나머지 다섯 자리에 있을 때도
    for i, s in [(i, CYC[i]) for i in idx] + [(None, s) for s in drops[part::of] + more]:
        m = movers(s)
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(진자 {s[0]:.1f}도)"
        if i is not None:
            late = max(late, next((k * 0.05 for k in range(1, 40) if hit(m["팔레트 틀"], _place(star_local(), s[1] + 0.05 * k, W_D)) > 1e-3), 9.0))
    return worst, who, len(idx) + len(drops[part::of]) + len(more), late


def over_0():
    return _over(0)


def over_1():
    return _over(1)


@lru_cache(None)
def keep_report():
    """앞으로 당길 때 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소). 꼬치는 제 부품과 함께 움직임"""
    st, out = statics()["받침판"], {}
    for s in (CYC[0], CYC[40], CYC[120], (0.0, 30.0)):
        d = movers(s)
        for nm, a, b in (("팔레트 틀", "팔레트 틀", "틀 꼬치"), ("탈진 바퀴", "탈진 바퀴", "바퀴 꼬치")):
            z, v = _first(d[b], [st])
            w, x = _first(d[b], [d[a]])                                       # 꼬치가 제 부품의 구멍에 갇혀 있는지
            p = out.get(nm, (0.0, 1e9, 0.0, 1e9))
            out[nm] = (max(p[0], z), min(p[1], v), max(p[2], w), min(p[3], x))
    return out


@lru_cache(None)
def tilt_gaps():
    """틀과 바퀴를 틈만큼 여덟 방향으로 기울였을 때 이웃과의 가장 가까운 거리와 짝(기둥·턱과는 늘 닿아 있으므로 그 둘레와, 멈춤에 닿은 자세의 멈춤 턱은 뺌), 이와 팔레트가 앞뒤로 겹쳐 무는 두께의 최소"""
    st, best = dict(statics()), (9e9, "")
    axial = 0.3 + 0.2 * math.sqrt(2)
    th = {"팔레트 틀": min(2 * CLR / (ZA_T - ZF0), axial / (R_BOSS + OFF_A)) / DEG, "탈진 바퀴": min(2 * CLR / (ZD_T - ZS0), axial / (RD_P + OFF_D)) / DEG}
    core = _cyl(R_BOSS + 0.5, 0.0, 90.0, *A) + _cyl(RD_P + 0.5, 0.0, 90.0, *W_D)
    st["받침판"] = st["받침판"] - core
    for s in (CYC[0], CYC[20], CYC[40], CYC[100], CYC[120], (0.0, 25.0)):
        d = movers(s)
        for nm, o, oth in (("팔레트 틀", (*A, (ZF0 + ZFT) / 2), ("받침판", "뒤판", "바닥판")), ("탈진 바퀴", (*W_D, (ZS0 + ZD_T) / 2), ("받침판", "뒤판", "바닥판"))):
            for az in range(0, 360, 45):
                t = tilt_solid(d[nm], th[nm], az, o)
                for k in oth:
                    g = st[k]
                    if k == "받침판" and abs(s[0]) > AMP - 0.5:
                        g = g.trim_by_plane((0.0, 0.0, -1.0), -Z_B - 0.001)
                    v = float(t.min_gap(g, 6.0))
                    if v < best[0]:
                        best = (v, f"{nm}~{k}")
    fin = star_local().trim_by_plane((0.0, 0.0, 1.0), ZS1 + 0.02)              # 틀 앞을 지나가는 손잡이와 통: 틀은 앞으로 밀리고 둘이 서로 가까워지게 기운 채로
    for s in FULL[::16]:
        for az in range(0, 360, 45):
            a = tilt_solid(_place(frame_local(), s[0], A), th["팔레트 틀"], az, (*A, (ZF0 + ZFT) / 2)).translate((0.0, 0.0, axial))
            b = tilt_solid(_place(fin, s[1], W_D), th["탈진 바퀴"], az + 180.0, (*W_D, (ZS0 + ZD_T) / 2))
            v = float(a.min_gap(b, 6.0)) if hit(a, b) < 1e-6 else 0.0
            if v < best[0]:
                best = (v, "탈진 바퀴 손잡이~팔레트 틀")
    dz = math.sin(th["팔레트 틀"] * DEG) * R_FR + math.sin(th["탈진 바퀴"] * DEG) * RT + axial
    return best, ZS1 - ZS0 - dz, max(th.values())


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리, 손잡이와 한 몸인 판의 앞면까지의 거리(따로, n227·n232 처럼), 본 자리 수. 손가락은 만든 입체의 손잡이 옆면을 빙 돌아가며 3 mm 마다 댐(통을 함께 쥘 때까지). 바퀴 통 속에 든 기둥은 통 벽에 가려 손가락이 못 닿으므로(post_hidden 이 입체로 확인) 뺌"""
    best, who, own, num = 99.0, "", 99.0, 0
    for nm, m, top_, zp in (("팔레트 틀", frame_local(), HT_P, ZFT), ("탈진 바퀴", star_local(), HT_S, ZS1)):
        side = big(front_proj(m.trim_by_plane((0.0, 0.0, 1.0), top_ - FING_L)))      # 손가락이 닿는 높이에서 가장 튀어나온 옆면
        line = side.buffer(FING_D / 2 + 0.01, 32).exterior
        num += (n := int(line.length / 3.0) + 1)
        hold = mf.Manifold.batch_boolean([_cyl(FING_D / 2, top_ - FING_L, top_, *line.interpolate(k / n, normalized=True).coords[0], 32) for k in range(n)], mf.OpType.Add)      # 그 모든 자리의 손가락을 한 덩어리로
        own = min(own, float(hold.min_gap(m.trim_by_plane((0.0, 0.0, -1.0), -zp - 0.01), 40.0)))
        for s in FULL[::20]:
            a, c = (s[0], A) if nm == "팔레트 틀" else (s[1], W_D)
            for k, q in all_solids(s).items():
                if k == nm or k == {"팔레트 틀": "틀 꼬치", "탈진 바퀴": "바퀴 꼬치"}[nm]:
                    continue
                if k == "받침판" and nm == "탈진 바퀴":
                    q = q - _cyl(R_HD - 0.5, ZS1, 90.0, *W_D)
                q = q.translate((-c[0], -c[1], 0.0)).rotate((0.0, 0.0, -a))      # 손잡이에서 본 자리로
                if _bb_hit(hold, q, best):
                    g = float(hold.min_gap(q, min(best, 40.0)))
                    if g < best:
                        best, who = g, f"{nm} 손잡이~{k}"
    return best, who, own, num


@lru_cache(None)
def post_hidden():
    """바퀴 통 속의 기둥에 손가락이 닿을 수 있는가: 눌린 가는 손가락 굵기(지름 7.5)의 공을 기둥 옆면에 댄 채 바퀴 뒷면 높이부터 기둥 끝까지 둘레 10도, 높이 1 mm 마다 놓아 볼 때 바퀴와 겹치는 부피의 최솟값, 기둥 끝이 통의 앞 끝보다 들어간 깊이"""
    r, m, low = 3.75, star_local(), 9e9
    ball = mf.Manifold.sphere(r, 32)
    for z in np.arange(ZS0 + r, ZD_T + 0.01, 1.0):
        for a in range(0, 360, 10):
            low = min(low, hit(ball.translate((*pol(RD + r, a), float(z))), m))
    return low, HT_S - base_local().bounding_box()[5]


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(ASM_S), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide_ = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur, fw = [st["뒤판"], st["바닥판"]], (0.0, 0.0, 1.0)
    todo = [("받침판", st["받침판"], fw, 30.0)] + [(f"받침판 꼬치 {h}", st[f"받침판 꼬치 {h}"], fw, 20.0) for h in H_B]
    todo += [("팔레트 틀", mv["팔레트 틀"], fw, 45.0), ("틀 꼬치", mv["틀 꼬치"], (*pol(1.0, DIR_A), 0.0), 44.0), ("탈진 바퀴", mv["탈진 바퀴"], fw, 45.0), ("바퀴 꼬치", mv["바퀴 꼬치"], (*pol(1.0, ASM_S[1] + FIN_A), 0.0), 45.0)]
    for nm, m, d, L_ in todo:
        out.append((nm, slide_(m, cur, d, L_, 1.0)))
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


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 안 가린 몫의 온 바퀴 평균: 두 팔레트가 이를 막는 자리 둘레 5 mm 원, 이 끝 여섯, 두 팔레트"""
    out = np.zeros(3)
    pal = unary_union([pallet_plan("B"), pallet_plan("C")])
    for s in FULL[::8]:
        f = affinity.translate(rot(fin_plan(), s[1]), *D)
        z = unary_union([rot(Point(corner(k)).buffer(5.0), s[0]) for k in "BC"])
        t = affinity.translate(rot(star_plan().difference(circ(R_HD)), s[1]), *D)
        q = rot(pal, s[0])
        out += [1 - f.intersection(g).area / g.area for g in (z, t, q)]
    return tuple(float(v) for v in out / len(FULL[::8]))


def meet_play():
    """입체로 잰 빈틈: 바퀴가 이에 걸린 채 앞뒤로 노는 각(걸린 자세에서 뒤로), 두 축의 틈"""
    s = CYC[40]
    w = _place(frame_local(), s[0], A)
    k = next(i for i in range(1, 400) if hit(w, _place(star_local(), s[1] - 0.1 * i, W_D)) > 1e-3)
    return 0.1 * k


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 두 손잡이 끝, 틀 둘레, 이 끝에 걸릴 때 받침판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([(K.hole(h)[0] - A[0], K.hole(h)[1] - A[1]) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    fr = shapely.get_coordinates(thick_plan().simplify(0.5))
    pts = {"진자 손잡이 끝": [(*pol(PEN, a - 90.0), HT_P) for a in (-AMP, 0.0, AMP)], "바퀴 손잡이 끝": [(*pol(RH + HW, 15.0 * k, D), HT_S) for k in range(24)],
           "틀 둘레": [(*rot(Point(p), a).coords[0], ZFT) for p in fr for a in (-AMP, AMP)], "이 끝": [(*pol(RT, 15.0 * k, D), ZS1) for k in range(24)]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, DIRS):
            r = np.array([(p[0], p[1], p[2])]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_local()))
frame_make = lru_cache(None)(lambda: _flat(frame_local()))
star_make = lru_cache(None)(lambda: _flat(star_local()))

PARTS = [
    dict(file="238-base.stl", label="받침판(두 기둥과 멈춤 턱이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="238-frame.stl", label="팔레트 틀(두 팔레트와 진자가 한 몸)", count=1, make=frame_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="238-star.stl", label="탈진 바퀴(손잡이가 한 몸)", count=1, make=star_make, pose="별 모양 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_A, count=2, use="틀 꼬치(틀 속에서 기둥의 홈에 걸려 틀이 못 나오게 막아요)", at=["팔레트 틀", "팔레트 틀"]),
    dict(len=SK_D, count=2, use="바퀴 꼬치(바퀴 속에서 기둥의 홈에 걸려 바퀴가 못 나오게 막아요)", at=["탈진 바퀴", "탈진 바퀴"]),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


@lru_cache(None)
def sk_out():
    """틀 꼬치 둘이 틀 밖으로 나온 길이: (왼쪽 아래 것, 오른쪽 위 것)"""
    out = []
    for s in (-1, 1):
        c = pol(s * OFF_A, DIR_A + 90.0)
        q = shapely.LineString([c, pol(80.0, DIR_A, c)]).intersection(thick_plan())
        q = min(getattr(q, "geoms", [q]), key=lambda v: v.distance(Point(c)))
        out.append(SPAN_A[1] - max(Point(c).distance(Point(p)) for p in q.coords))
    return tuple(out)


@lru_cache(None)
def moves():
    """한 왕복의 (툭 떨어지는 두 걸음 [(진자 각, 돈 각)], 그 뒤 두 팔레트가 바퀴를 뒤로 민 각 [오른쪽 팔레트, 왼쪽 팔레트])"""
    n = len(CYC) - 1
    drop = [i for i in range(n) if CYC[i + 1][1] - CYC[i][1] > 3.0]
    at_ = lambda i: CYC[i % n][1] + (CYC[-1][1] - CYC[0][1]) * (i // n)       # noqa: E731
    back = []
    for i, k in zip(drop, [*drop[1:], drop[0] + n]):
        v = [at_(j) for j in range(i + 1, k + 1)]
        back.append(v[0] - min(v))
    return [(CYC[i + 1][0], CYC[i + 1][1] - CYC[i][1]) for i in drop], back


# ═════════════════ 학생 글 ═════════════════
OUT_A, (DROPS, BACKS) = [round(v) for v in sk_out()], moves()
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)

GUIDE = dict(
    principle="탈진기는 시계에서 바퀴를 한 칸씩만 보내 주는 장치예요. 바퀴를 돌리는 힘은 늘 걸려 있는데, 바퀴는 툭, 툭 끊어서 돌아요. "
              "별 모양 바퀴가 탈진 바퀴예요. 갈고리처럼 생긴 틀의 두 끝이 팔레트예요. 팔레트는 바퀴의 이를 걸어 세우는 턱이에요. 틀 아래로는 진자(좌우로 흔들리는 막대)가 뻗어 있어서, 진자가 흔들리면 두 팔레트도 함께 움직여요. "
              "진자가 오른쪽으로 가면 왼쪽 팔레트가 이를 놓아줘요. 바퀴가 툭 돌다가 오른쪽 팔레트에 걸려요. 진자가 왼쪽으로 가면 오른쪽 팔레트가 이를 놓고, 왼쪽 팔레트가 다른 이를 붙잡아요. "
              "이를 붙잡은 뒤에도 진자는 끝까지 더 가요. 그동안 팔레트가 이를 밀어서 바퀴가 조금 뒤로 돌아요. 이것을 되밀림이라고 해요. "
              "그래서 진자가 한 번 갔다 올 때마다 바퀴는 이 하나만큼, 곧 한 바퀴의 6분의 1만 돌아요. 진자가 일정한 빠르기로 흔들리면 바퀴도 일정한 빠르기로 돌아요. 시계는 이렇게 시간을 똑같이 나눠요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 가늘고 긴 기둥이 왼쪽 위에, 네모난 멈춤 턱이 아래에 와야 해요. {SK_AN} mm 꼬치 {N_B1}개를 {', '.join(H_B[:N_B1])} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"{SK_AN} mm 꼬치 {len(H_B) - N_B1}개를 {', '.join(H_B[N_B1:])} 구멍에도 똑같이 꽂아요. 받침판이 뒤판에 딱 붙어서 흔들리지 않아야 해요.",
        "팔레트 틀을 손잡이가 앞을 보게 들어요. 가운데 큰 구멍을 굵은 기둥에 끼우고, 진자 막대의 네모 구멍에 멈춤 턱이 들어가게 해요. 끝까지 밀어요.",
        f"{SK_A} mm 꼬치 2개를 틀 오른쪽 아래의 두 구멍에 하나씩 밀어 넣어요. 왼쪽 위를 보고 비스듬히 끝까지 밀어요. 다 들어가면 아래 꼬치는 {OUT_A[0]} mm쯤, 위 꼬치는 {OUT_A[1]} mm쯤 밖에 남아요. 틀을 앞으로 살짝 당겨 보고, 안 빠지면 잘 끼운 거예요.",
        "탈진 바퀴를 긴 기둥에 끝까지 끼워요. 이 끝이 팔레트에 걸리면 바퀴를 조금 돌려서 넣어요.",
        f"{SK_D} mm 꼬치 2개를 바퀴 손잡이 양옆의 두 구멍에 하나씩 밀어 넣어요. 양쪽으로 똑같이 나오게 해요.",
        "왼손으로 바퀴 손잡이를 시계 반대 방향으로 가볍게 밀고 있어요. 이 힘이 시계의 태엽 노릇을 해요. 오른손으로 진자 손잡이를 쥐고 턱에 닿을 때까지 좌우로 천천히 흔들어요. "
        "바퀴가 툭, 툭 돌아요. 진자가 끝으로 갈 때는 바퀴가 조금 뒤로 밀려요. 왼손은 버티지 말고 함께 물러나요. 이 끝과 팔레트 끝이 딱 마주쳐서 진자가 안 움직이면, 바퀴를 살짝 뒤로 돌렸다가 다시 해요. 1초에 두 번보다 빠르게 흔들지 않아요. 바퀴와 팔레트 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["바퀴의 이 하나를 눈으로 따라가 보세요. 툭 돈 다음에 어느 쪽으로 움직이나요? 무엇이 이를 밀고 있나요?",
         "진자를 한쪽 끝에 세워 두고 바퀴를 계속 밀어 보세요. 바퀴가 더 도나요? 무엇이 막고 있나요?",
         "진자를 여섯 번 갔다 오게 하면 바퀴는 몇 바퀴 돌까요? 바퀴를 더 세게 밀면 그 수가 달라질까요?"],
    simplify=[
        f"이 6개인 별 모양 바퀴, 한쪽으로 5도씩 흔들리는 진자, 갈고리 모양 틀, 한 번 오갈 때 이 하나라는 규칙은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 크기는 모델의 부품보다 {round((SCALE - 1) * 100)}퍼센트 크게 했어요.",
        "모델에는 바퀴 뒤에 태엽통(감아 둔 태엽이 바퀴를 돌리는 통)이 있어요. 여기서는 고무줄이나 용수철 없이 만들려고 태엽통을 뺐어요. 대신 손으로 바퀴를 밀어요.",
        "진짜 시계에서는 바퀴가 진자를 조금씩 밀어 주어서 진자가 멈추지 않아요. 플라스틱끼리는 마찰이 커서 이 장치는 스스로 흔들리지 못해요. 그래서 진자도 손으로 흔들어요.",
        f"모델 모양 그대로 플라스틱으로 만들면, 진자가 바퀴를 뒤로 밀 때 뻑뻑해서 꽉 끼어요. 그래서 이를 더 뾰족하게 했어요. 두 팔레트는 바퀴 둘레를 따라 시계 방향으로 {OR_CB - A_B:.0f}도와 {OR_CC - A_C:.0f}도 옮기고, 이를 미는 면을 비스듬하게 했어요. 팔레트 끝은 바퀴 쪽으로 {OR_CR * SC - RC_B:.1f} mm 더 들어가요.",
        f"모델에서는 팔레트가 이를 붙잡은 뒤에 바퀴가 10도쯤 뒤로 밀려요. 여기서는 그 절반쯤인 {BACKS[0]:.0f}도와 {BACKS[1]:.0f}도쯤 밀려요. 더 많이 밀리게 하면 플라스틱끼리 끼어서예요. 모델에서 바퀴는 25도와 29도를 툭 도는데, 여기서는 {DROPS[0][1]:.0f}도와 {DROPS[1][1]:.0f}도쯤 돌아요.",
        "모델의 진자 끝에는 둥근 추가 있어요. 여기서는 추 대신 손잡이를 달았어요. 막대에는 네모 구멍을 뚫었어요. 받침판의 멈춤 턱이 이 구멍 속에서 막대를 5도에 세워요.",
        "틀의 오른팔을 조금 굵게 하고, 왼팔은 옮긴 팔레트를 받치도록 위로 늘였어요. 바퀴 아래쪽 틀은 더 깊게 팠어요. 손가락이 바퀴와 틀 사이에 끼지 않게 하려는 것이에요.",
        "모델에서는 팔레트만 바퀴 높이까지 솟아 있어요. 여기서는 틀 전체가 팔레트와 같은 두께예요. 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요.",
    ],
    note="세 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "이와 팔레트에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
PJ = [[f"pinch({e}, {q})" for q in ("(0, 1, 2)", "(3, 4, 5)")] for e in (0.0, 0.3, -0.3)]      # 손잡이의 여섯 자리를 셋씩 둘로 나눔
JOBS = (*PJ[0], *PJ[1], *PJ[2], "rob_0()", "rob_1()", "hard_push(0)", "hard_push(1)", "hard_push(2)", "fast_table()", "over_0()", "over_1()", "stress_rows()", "tilt_gaps()", "finger_gap()", "slot_shut()", "post_hidden()", "keep_report()")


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
    x0, x1, y0, y1 = extent()
    MU = (0.0, 0.2, 0.3, 0.5)
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        f"받침판 꼬치 {'·'.join(H_B)}. 틀 축은 가로 {A[0]:g}, 세로 {A[1]:g}, 바퀴 축은 가로 {W_D[0]:.2f}, 세로 {W_D[1]:.2f} mm(둘 다 받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨). 온 바퀴를 도는 동안 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    nt, rt, near, far = solid_shape()
    go = CYC[-1][1] - CYC[0][1]
    drop, back = moves()
    add("원본과 같은 모양과 움직임: 이 6개, 이 끝 반지름, 진자 한쪽 5도, 한 왕복에 60도, 두 팔레트가 한 번씩 번갈아 놓고, 붙잡은 뒤 바퀴를 뒤로 되밂", nt == NT and abs(rt - RT) < 0.1 and max(near) < 0.5 and abs(go - PIT) < 0.2 and len(drop) == 2 and drop[0][0] > 0 > drop[1][0] and min(back) > 4.0 and far <= R_FR,
        f"만든 바퀴를 잘라 센 이 {nt}개, 이 끝 반지름 {rt:.2f}(원본 {RT:.2f}). 윤곽끼리 닿음을 풀어 한 왕복에 {go:.2f}도. 진자가 오른쪽으로 {drop[0][0]:.1f}도일 때 왼쪽 팔레트가 놓아 {drop[0][1]:.1f}도, 왼쪽으로 {abs(drop[1][0]):.1f}도일 때 오른쪽 팔레트가 놓아 {drop[1][1]:.1f}도 툭 돎(원본 24.8, 28.9도). 붙잡은 뒤 진자가 끝까지 가는 동안 오른쪽 팔레트가 {back[0]:.1f}도, 왼쪽 팔레트가 {back[1]:.1f}도 뒤로 되밂(원본 10.7, 9.0도). 틀이 축에서 가장 먼 곳 {far:.1f} mm")
    rb = sorted(J["rob_0()"] + J["rob_1()"])
    add("뽑기 오차: 모든 윤곽이 한쪽으로 0.3 크거나 작고 두 축이 0.3 어긋나고 굴대 틈만큼 밀려도(0.2 와 겹친 것도) 왕복마다 이 하나, 멈춤에 닿기 전에 이를 놓고, 떨어진 이를 진자 각으로 1.5도 넘게 깊이 받고, 안 끼임", all(abs(q[2] - PIT) < 0.2 and abs(q[3] - PIT) < 0.2 and q[4] < q[5] - 0.3 and q[6] >= 0.77 and q[7] >= 1.5 for q in rb),
        "; ".join(f"윤곽 {q[0]:+.1f}·축 {q[1]:.1f}: 왕복마다 {q[2]:.2f}~{q[3]:.2f}도, 가장 늦게 놓는 각 {q[4]:.1f}도(멈춤 {q[5]:.1f}도), 끼이는 마찰 {q[6]:.2f}, 받는 깊이 {q[7]:.1f}도" for q in rb).replace("+", "더하기 ") + ". 축이 밀린 쪽은 여덟 방향 모두")
    a, b = J["over_0()"], J["over_1()"]
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(손잡이가 온 바퀴를 도는 여섯 왕복과 툭 떨어지는 길), 흉내 계산과 입체가 맞음", vo <= TOL_V and max(a[3], b[3]) <= 0.31, f"{a[2] + b[2]}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 걸린 자세마다 바퀴를 조금씩 더 밀어 보면 {max(a[3], b[3]):.2f}도 안에 입체의 이가 팔레트에 닿음(한도 0.3도. 풀어 낸 자리와 입체가 맞다는 뜻)")
    (tg, who), grip_, th = J["tilt_gaps()"]
    add("부품이 틈만큼 기울어도 이웃에 안 닿고, 이와 팔레트가 앞뒤로 안 벗어남", tg > 0.1 and grip_ > 2.0, f"여덟 방향으로 {th:.2f}도까지 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm(기둥 둘레의 받침과, 멈춤에 닿은 자세의 멈춤 턱은 원래 닿는 곳이라 뺌). 둘 다 가장 나쁜 쪽으로 기울고 밀려도 이와 팔레트가 겹쳐 무는 두께 {grip_:.1f} mm")
    kp = J["keep_report()"]
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 and v[3] > 0.3 and v[2] <= 1.0 for v in kp.values()), ", ".join(f"{k}은(는) 꼬치가 기둥 홈에 {v[0]:.2f} mm 만에 닿고 0.4 mm 더 가면 {v[1]:.1f} 세제곱 mm 막힘, 꼬치는 제 구멍 벽에 {v[2]:.2f} mm 만에 닿음({v[3]:.1f} 세제곱 mm)" for k, v in kp.items()))
    lk, rl = locks(), recoil_lock()
    add(f"두 손잡이가 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 클 때까지")
    add(f"진자가 바퀴를 되밀 때 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", rl[0] >= LOCK_NEED, f"바퀴가 뒤로 밀리는 모든 자세에서 가장 작은 값 {rl[0]:.2f}(진자 {rl[1]:.1f}도). 닿는 점과 방향을 자세마다 윤곽에서 풀고, 바퀴 축 마찰까지 셈")
    ft = J["fast_table()"]
    add("1초에 두 왕복해도 이를 건너뛰거나 더 돌지 않음(시간 흉내 0.0001초마다)", all(abs(x - PIT) < 4.0 for v in ft.values() for x in v) and all(abs(sum(v) - PIT * len(v)) < 4.0 and len(v) == 5 for v in ft.values()),
        "; ".join(f"바퀴를 {p:g} 뉴턴으로 밀고 관성 {so:g}배{' 끝에서 갑자기 되돌림' if j else ''}: {'·'.join(f'{x:.1f}' for x in v)}도" for (p, so, j), v in ft.items()) + ". 바퀴는 제 관성으로 움직이고 팔레트에서 되튐")
    hp = [J[f"hard_push({i})"] for i in range(3)]
    add("가장 나쁜 오차에서 세게 밀며 갑자기 되돌려도 이를 안 건너뜀(힘으로 푸는 시간 흉내: 진자도 밀리면 비켜남)", all(len(v) == 6 and all(abs(x - PIT) < 4.0 for x in v) for _, v in hp),
        "모든 윤곽이 0.3 홀쭉하고 두 축이 0.3 어긋나고 틈만큼 밀리고 마찰 0.2 일 때, 바퀴를 10 뉴턴으로 밀고 진자는 15 뉴턴까지만 내는 손으로 1초에 두 번 왕복: " + "; ".join(f"어긋난 쪽 {a:.0f}도: {'·'.join(f'{x:.1f}' for x in v)}도" for a, v in hp))
    hn = {m: (hand_need(m), hand_need(m, True)) for m in MU}
    add("손 힘: 바퀴 이 끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(max(q) for q in v) for v in hn.values()) <= 6.67,
        "바퀴 손잡이·진자 손잡이: " + ", ".join(f"마찰 {m:g} 에서 {p[0]:.1f}·{p[1]:.1f}(비스듬히 {q[0]:.1f}·{q[1]:.1f}) 뉴턴" for m, (p, q) in hn.items()) + ". 진자 힘은 바퀴를 미는 힘이 모두 팔레트로 간다고 보고 한 왕복의 최대")
    sr, (tf, tw) = J["stress_rows()"], two_hands()
    add(f"부러지지 않음(한 손 50 뉴턴, 마찰 0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        f"틀 둘레·두 손잡이·이 끝을 26방향으로, 멈춤에 닿은 채, 다른 손이 진자를 10 뉴턴으로 쥔 채 바퀴를 밀어 이가 팔레트를 {pallet_force()[0]:.0f} 뉴턴으로 누를 때. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr) + f". 참고로 두 손이 다 50 뉴턴으로 맞밀면 이가 팔레트를 {tf:.0f} 뉴턴으로 눌러 " + ", ".join(f"{k} 한계의 {v:.2f}배" for k, v in tw.items()))
    ap = anchor_pull()
    add(f"받침판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    (fd, fw, own, fn), (ph, pin) = J["finger_gap()"], J["post_hidden()"]
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", min(RH, PEN) >= 18 and max(HT_S, HT_P) <= 60.0 and fd >= FING_NEED and own >= 0.0 and min(HT_P - ZFT, HT_S - ZS1) >= FING_L and ph > 1.0 and pin >= 0.0, f"바퀴 손잡이는 축에서 {RH:g}, 앞 끝 {HT_S:g}, 진자 손잡이는 {PEN:.1f}, 앞 끝 {HT_P:g}. 온 바퀴를 도는 동안 가장 가까운 것 {fw} {fd:.1f} mm. 손가락은 손잡이 옆면을 빙 돌아 3 mm 마다 {fn}자리. 바퀴 통 속의 기둥은 뺐는데, 눌린 가는 손가락 굵기(지름 7.5)의 공을 기둥 옆면 어디에 대도 통 벽과 {ph:.0f} 세제곱 mm 넘게 겹쳐 못 닿음(기둥 끝은 통 앞 끝보다 {pin:.1f} mm 안쪽). 손잡이와 한 몸인 판에서는 손가락 끝까지 {own:.1f} mm")
    sh = J["slot_shut()"]
    pj = [{**J[k][i], **J[k2][i]} for i in (0, 1) for k, k2 in PJ]
    top = lambda q: max(((v, k, p) for p, d in q.items() for k, v in d.items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 손가락이 못 들어가는 구멍 속 턱 말고는 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", max(sh) < 6.5 and all(v[0] < PINCH_LIM for q in pj for d in q.values() for v in d.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[:3])) + ". 가는 손가락: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[3:])) + ". 두 손으로 함께 돌릴 때(두 손이 간 거리를 더함), 진자만, 바퀴만 움직일 때를 손잡이가 있을 수 있는 여섯 자리마다 모두 봄. 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음. 멈춤 턱과 진자 손잡이 짝만 안 셈: 턱은 진자 막대의 네모 구멍 속에 있는데, 만든 입체를 잘라 보면 0.3 작게 뽑혀도 그 구멍에는 지름 {sh[0]:.1f}, 턱 옆에는 {sh[1]:.1f} mm 까지만 들어가, 눌린 손가락(지름 12)도 눌린 가는 손가락(지름 7.5)도 구멍 앞면에서 막힘".format(sh=sh))
    vz, vt, vp = seen()
    add("요점이 앞에서 보임: 이가 팔레트에 걸리는 자리와 이 끝, 두 팔레트가 온 바퀴 평균 50퍼센트 이상", min(vz, vt, vp) >= 0.5, f"걸리는 자리 둘레 5 mm 원 {100 * vz:.0f}퍼센트, 이 끝 {100 * vt:.0f}퍼센트, 팔레트 {100 * vp:.0f}퍼센트(가리는 것은 바퀴 손잡이뿐)")
    pt = assembly_path()
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} " + (f"{wl[p['file']]:.2f}" if wl[p["file"]] < 90 else "모두 넘음") for p in PARTS))
    ends = {**dict(zip(("틀 아래 꼬치", "틀 위 꼬치"), sk_out())), "바퀴 꼬치": SK_D / 2 - math.sqrt(R_HD ** 2 - OFF_D ** 2)}
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒤로 2 mm, 다른 꼬치는 구멍 밖으로 1.5 mm 넘게 나와 뺄 수 있음", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and min(ends.values()) >= 1.5 and SPAN_A[1] - SPAN_A[0] == SK_A and SPAN_D[1] - SPAN_D[0] == SK_D and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. " + ", ".join(f"{k} {v:.1f}" for k, v in ends.items()) + " mm 나옴. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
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
    used = {int(x) for t_ in T[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)}
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", " ".join(T)) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "팔레트 틀": ("#a7c7f0", "#1e40af"), "탈진 바퀴": ("#fbbf24", "#92400e")}
ORDER = ("받침판", *(f"받침판 꼬치 {h}" for h in H_B), "틀 꼬치", "팔레트 틀", "바퀴 꼬치", "탈진 바퀴")


def on_a(g):
    return affinity.translate(g, *A)


def details(s):
    """앞면에서 보이는 턱·기둥·손잡이의 윤곽: 부품 이름 → [(윤곽, 색을 빌릴 부품)]"""
    return {"받침판": [(on_a(stop_plan()), "받침판")],
            "팔레트 틀": [(on_a(circ(RA)), "받침판"), (on_a(rot(circ(KN, (0.0, -PEN)), s[0])), "팔레트 틀")],
            "탈진 바퀴": [(on_a(affinity.translate(rot(fin_plan(), s[1]), *D)), "탈진 바퀴"), (on_a(circ(RD, D)), "받침판")]}


def _paint(f, d, s, front, op=0.95):
    q = details(s)
    for k in ORDER:
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, op)
        if front:
            for g, c in q.get(k, ()):
                f.path(g, *COL[c], 0.9, op)
            if k == "팔레트 틀":                                               # 두 팔레트는 빨갛게
                for w in "BC":
                    f.path(on_a(rot(pallet_plan(w).intersection(thick_plan()), s[0])), "#fca5a5", "#b91c1c", 0.9, op)


def cycle_graph(f, x0, y0, w, h, rows):
    """한 왕복(자리 0~1)에 대한 진자 각과 바퀴 각을 두 칸 꺾은선 그래프로 그린다."""
    top_h = h * 0.40
    bot_h = h * 0.55
    top_y1 = y0 + top_h
    bot_y0 = y0 + h - bot_h
    bot_y1 = y0 + h
    grid = '#cbd5e1'

    def px(v):
        return f"{v:.1f}"

    # 두 칸 테두리
    f.raw(f"<rect x='{px(x0)}' y='{px(y0)}' width='{px(w)}' height='{px(top_h)}' fill='none' stroke='{grid}'/>")
    f.raw(f"<rect x='{px(x0)}' y='{px(bot_y0)}' width='{px(w)}' height='{px(bot_h)}' fill='none' stroke='{grid}'/>")

    # 위 칸 가로 눈금 선과 글 (-5, 0, 5)
    for ang, lab in ((-5.0, '왼쪽'), (0.0, '가운데'), (5.0, '오른쪽')):
        gy = top_y1 - (ang + 5.0) / 10.0 * top_h
        f.raw(f"<line x1='{px(x0)}' y1='{px(gy)}' x2='{px(x0 + w)}' y2='{px(gy)}' stroke='{grid}'/>")
        f.text(x0 - 8, gy + 4, lab, 's', 'end', px=True)

    # 아래 칸 가로 눈금 선과 숫자 (0, 30, 60)
    for ang in (0.0, 30.0, 60.0):
        gy = bot_y1 - ang / 60.0 * bot_h
        f.raw(f"<line x1='{px(x0)}' y1='{px(gy)}' x2='{px(x0 + w)}' y2='{px(gy)}' stroke='{grid}'/>")
        f.text(x0 - 8, gy + 4, f"{ang:.0f}", 's', 'end', px=True)

    # 꺾은선 (자리 0~1 을 x 로, 각도를 y 로 사상)
    pts = sorted(rows)
    if pts:
        p_pts = ' '.join(
            f"{px(x0 + s * w)},{px(top_y1 - (a + 5.0) / 10.0 * top_h)}"
            for s, a, _k in pts
        )
        w_pts = ' '.join(
            f"{px(x0 + s * w)},{px(bot_y1 - k / 60.0 * bot_h)}"
            for s, _a, k in pts
        )
        f.raw(f"<polyline points='{p_pts}' fill='none' stroke='#15803d' stroke-width='2'/>")
        f.raw(f"<polyline points='{w_pts}' fill='none' stroke='#1e40af' stroke-width='2'/>")

    # 아래 칸 밑에 가운데 정렬 제목
    f.text(x0 + w / 2.0, y0 + h + 18, '한 왕복', 's', 'middle', px=True)


def phase_panels(f, x0, y0, w, gap, s, states, caps):
    """네 순간을 작은 그림 넷으로 나란히"""
    for i, st in enumerate(states):
        x = x0 + i * (w + gap)
        f.raw(f"<clipPath id='ph{i}'><rect x='{x}' y='{y0}' width='{w}' height='{w}' rx='14'/></clipPath>")
        f.raw(f"<rect x='{x}' y='{y0}' width='{w}' height='{w}' rx='14' fill='#f8fafc' stroke='#cbd5e1'/>")
        f.raw(f"<g clip-path='url(#ph{i})'>")
        f.at(x + 0.47 * w, y0 + 0.9 * w, s)
        f.path(rot(thick_plan(), st[0]), *COL["팔레트 틀"], 0.9, 0.95)
        for k in "BC":
            f.path(rot(pallet_plan(k).intersection(thick_plan()), st[0]), "#fca5a5", "#b91c1c", 0.9, 0.95)
        f.path(affinity.translate(rot(star_plan(), st[1]), *D), *COL["탈진 바퀴"], 0.9, 0.95)
        f.path(circ(2.2, pol(17.5, st[1] - 60.0 * st[2], D)), "#b91c1c", "#7f1d1d", 0.8)      # 같은 이를 따라가는 빨간 점
        f.path(circ(RD, D), *COL["받침판"], 0.9)
        f.raw("</g>")
        for j, line in enumerate(caps[i]):
            f.text(x + w / 2, y0 + w + 20 + 17 * j, line, "s", "middle", px=True)


def draw_assembly():
    f = K.Fig(1400, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 왼쪽 팔레트가 이 하나를 막고 있는 모습이에요", "s", "start", px=True)
    f.at(400, 600, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    s = DRAW_S
    d = all_solids(s)
    _paint(f, d, s, True)
    at = lambda p, k: tuple(a + b for a, b in zip(rot(Point(p), s[0]).coords[0] if k == "F" else pol(math.hypot(*p), math.degrees(math.atan2(p[1], p[0])) + s[1], D), A))      # noqa: E731
    f.label(*at(pol(RH, FIN_A), "S"), -82, 166, "바퀴 손잡이", "end")
    f.label(*at(pol(19.0, 120.0), "S"), -82, 128, "탈진 바퀴의 이", "end")
    f.label(*at((-40.0, 36.0), "F"), -82, 112, "왼쪽 팔레트", "end")
    f.label(*at((8.0, 53.0), "F"), 82, 166, "오른쪽 팔레트", "start")
    f.label(*at((47.0, 40.0), "F"), 82, 128, "팔레트 틀", "start")
    f.label(A[0], A[1], 82, 88, "틀 기둥", "start")
    f.label(*at((0.0, -PEN), "F"), 82, 24, "진자 손잡이", "start")
    f.label(A[0], A[1] - R_STOP, 82, 56, "멈춤 턱", "start")
    f.label(A[0] - 50, A[1] - 45, -82, 40, "받침판", "end")
    f.text(790, 66, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 600, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, s, False, 0.8)
    f.label(HT_S - 2, W_D[1] + 6, 62, 160, "바퀴 손잡이", "start")
    f.label(HT_P - 2, A[1] - PEN, 62, 52, "진자 손잡이", "start")
    f.label(ZFT - 1, A[1] + 5, 62, 100, "팔레트 틀", "start")
    f.text(1140, 230, "한 왕복 동안의 움직임", "t", "start", px=True)
    c0 = CYC[0][1]
    cycle_graph(f, 1180, 260, 190, 260, [(i / 160, q[0], q[1] - c0) for i, q in enumerate(CYC)])
    f.text(1130, 566, "초록 줄: 진자가 기운 쪽", "s", "start", px=True)
    f.text(1130, 584, "파란 줄: 바퀴가 돈 각(도)", "s", "start", px=True)
    f.text(1130, 602, "가파른 곳이 툭 도는 때예요", "s", "start", px=True)
    n1, n2 = (next(i for i in range(160) if CYC[i + 1][1] - CYC[i][1] > 3 and CYC[i][0] * sg > 0) for sg in (1, -1))
    phase_panels(f, 50, 650, 280, 50, 2.7, [(*CYC[n1], 0), (*CYC[40], 0), (*CYC[n2], 0), (*CYC[120], 0)],
                 [["왼쪽 팔레트가 이를 막고 있어요"], ["바퀴가 툭 돌아 오른쪽 팔레트에 걸리고,", "진자가 끝까지 가며 바퀴를 조금 뒤로 밀어요"], ["진자가 왼쪽으로 돌아와요", "아직 오른쪽 팔레트가 막아요"], ["바퀴가 툭 돌아 왼쪽 팔레트에 걸리고,", "진자가 끝까지 가며 바퀴를 조금 뒤로 밀어요"]])
    K.notes(f, 1010, ["● 뒤에서 앞으로: 받침판, 팔레트 틀, 탈진 바퀴. 빨간 점은 같은 이를 따라가요. 한 왕복이 끝나면 이 하나만큼 나아가요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.7

    def show(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 230, 320, "받침판", [f"굵은 기둥 지름 {2 * RA:g}, 긴 기둥 지름 {2 * RD:g}", "기둥 둘레의 홈에 꼬치가 걸려요"])
    show(frame_make(), 680, 320, "팔레트 틀", ["평평한 뒷면이 바닥에 가게 뽑아요", f"큰 구멍에서 진자 손잡이까지 {PEN:.1f}"])
    show(star_make(), 1080, 320, "탈진 바퀴", ["별 모양 뒷면이 바닥에 가게 뽑아요", f"이 끝까지 반지름 {RT:.1f}"])
    K.notes(g, 690, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    da = {k: front_proj(m) for k, m in all_solids(ASM_S).items()}
    sz = CYC[0]
    dz = {k: front_proj(m) for k, m in all_solids(sz).items()}
    T, qa, qz = GUIDE["steps"], details(ASM_S), details(sz)
    post_a, post_d = on_a(circ(RA)), on_a(circ(RD, D))
    base = [da["받침판"], *(g for g, _ in qa["받침판"]), post_a, post_d]
    fr = [da["팔레트 틀"], *(g for g, _ in qa["팔레트 틀"])]
    st = [da["탈진 바퀴"], *(g for g, _ in qa["탈진 바퀴"])]
    hs, wa = list(H_B), pol(1.0, ASM_S[1] + FIN_A)
    end = [dz["받침판"], *(g for g, _ in qz["받침판"]), dz["틀 꼬치"], dz["팔레트 틀"], *(g for g, _ in qz["팔레트 틀"]), dz["바퀴 꼬치"], dz["탈진 바퀴"], *(g for g, _ in qz["탈진 바퀴"])]
    side = [pol(OFF_D, ASM_S[1] + FIN_A + 90.0 * k, W_D) for k in (1, -1)]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=hs[:N_B1], stack=[("뒤판", K.BOARD_T, "board"), ("받침판", SK_BACK + SK_AN, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], old=base, sk_old=hs[:N_B1], sk=hs[N_B1:]),
        dict(cap=T[3], new=fr, old=base, sk_old=hs),
        dict(cap=T[4], new=[da["틀 꼬치"]], old=base + fr, sk_old=hs, arrows=[(A[0] + c[0] + 44 * v[0], A[1] + c[1] + 44 * v[1], A[0] + c[0] + 29 * v[0], A[1] + c[1] + 29 * v[1]) for v in [pol(1.0, DIR_A)] for c in (pol(OFF_A, DIR_A + 90.0), pol(-OFF_A, DIR_A + 90.0))]),
        dict(cap=T[5], new=st, old=base + fr, sk_old=hs),
        dict(cap=T[6], new=[da["바퀴 꼬치"]], old=base + fr + st, sk_old=hs, arrows=[(p[0] + 34 * wa[0], p[1] + 34 * wa[1], p[0] + 16 * wa[0], p[1] + 16 * wa[1]) for p in side]),
        dict(cap=T[7], old=end, sk_old=hs, spin=[(*W_D, 29, 100, 170)], arrows=[(A[0] - 9, A[1] - 44, A[0] - 27, A[1] - 44), (A[0] + 9, A[1] - 44, A[0] + 27, A[1] - 44)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("D", "R"), rows=(1, 16), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(ASM_S), statics()
    pr = lambda f_, m: dict(kind="print", file=f"238-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    fs, ss = mv["틀 꼬치"].decompose(), mv["바퀴 꼬치"].decompose()
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침판 꼬치 {h}"]) for h in H_B[:N_B1])]),
        dict(text=T[2], add=[sk(SK_AN, h, st[f"받침판 꼬치 {h}"]) for h in H_B[N_B1:]]),
        dict(text=T[3], add=[pr("frame", mv["팔레트 틀"])]),
        dict(text=T[4], add=[sk(SK_A, "팔레트 틀", m) for m in fs]),
        dict(text=T[5], add=[pr("star", mv["탈진 바퀴"])]),
        dict(text=T[6], add=[sk(SK_D, "탈진 바퀴", m) for m in ss]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
