import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
import threading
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


NO = 233
NAME = "랜턴 바퀴의 멈추개"
MODEL = "m233"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k233.ts K233, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
NT, PIT = 14, 360.0 / 14
OW = (-0.15 * SC, 1.55 * SC)                      # 바퀴 축
PL = ((-1.345 + 0.15) * SC, (1.814 - 1.55) * SC)  # 롤러 레버의 받침점(바퀴 축에서)
PR = ((1.302 + 0.15) * SC, (2.124 - 1.55) * SC)   # 막대 폴의 받침점(바퀴 축에서)
DISK0, RING, A0 = 0.805 * SC, 0.66 * SC, 2.143    # 원판, 핀이 놓인 원, 첫 핀의 각
PIN0, ROLL0 = 0.06 * SC, 0.12 * SC                # 원본의 핀·롤러 반지름
BACK, TURN, FALL0, LIFTB0, LIFTR0 = 9.0, PIT + 9.0, 33.8, 13.127, 5.647      # 되돌리는 각, 한 번에 돌리는 각, 막대가 떨어지는 각, 막대와 레버가 들리는 각
BAR_TIP = [(-0.9536, 0.0253), (-0.9609, 0.0215), (-0.9641, 0.0170), (-1.0589, -0.1856), (-1.0603, -0.1915), (-1.0579, -0.2001), (-1.0537, -0.2044), (-1.0451, -0.2070)]      # 막대 폴의 왼쪽 끝
BAR_END = (BAR_TIP[-1][0] * SC, BAR_TIP[-1][1] * SC)
BAR_LOW = (0.0158, -0.1891)                       # 막대 폴 밑면의 오른쪽 끝

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE, PAD_T, AX, AXP = 5.0, 8.0, 0.2, 0.15      # 받침판, 그 두꺼운 곳, 바퀴와 두 멈추개가 앞뒤로 노는 양
DZ0, DZ1, Z_DISH = Z_BASE + AX, 11.6, 4.5         # 뒤 원판의 뒷면과 앞면, 원판 둘레 뒤에서 받침판을 파낸 높이(원판이 기울어도 안 닿게)
FZ0, FZ1 = 19.0, 29.0                             # 앞 창살판
PZ0, PIN_L = 6.2, 20                              # 핀 꼬치의 뒤 끝, 길이
MZ0, MZ1 = 12.9, 17.6                            # 두 멈추개가 바퀴 속에 들어가는 얇은 곳
MZ2, MZ3 = 24.0, 29.0                             # 바퀴 밖의 두꺼운 곳, 레버 받침 둘레 통
BZ2, BZ3, BZ4, BZX = 21.0, 31.0, 56.5, -20.0      # 막대 폴: 두꺼운 곳, 무거운 덩이, 덩이에서 손잡이와 먼 높은 곳, 덩이의 오른쪽 끝(왼쪽 끝이 무거워야 잘 내려앉음)
R_TALL = 54.0                                     # 덩이의 높은 곳은 바퀴 축에서 이만큼 밖에만 둠(손잡이를 쥔 손가락에 안 닿게)
RZ0, RZ1 = 15.1, MZ1                              # 롤러
SKR, SKR0 = K.SKEWER_D / 2, K.SKEWER_REF / 2           # 꽂는 꼬치, 부품을 그린 기준 꼬치(꼬치가 달라져도 부품의 윤곽은 그대로이고 꼬치 구멍만 달라짐)
SK_BACK = -8.0
PKT = (12.0, 21.2, 23.5)                           # 손잡이 속 빈 곳: 안쪽 통의 반지름, 빈 곳의 바깥 반지름, 빈 곳이 시작하는 높이(바퀴를 가볍게)
WIN = (18.0, 27.3, 5.0)                           # 뒤 원판의 창 일곱 개: 안쪽과 바깥 반지름, 사이 살의 폭(바퀴를 가볍게)
HTOP = 60.0                                       # 손잡이 앞 끝

# ═════════════════ 치수 ═════════════════
CLR = 0.2
DISK_R = DISK0 + 2.25                             # 두 판의 반지름(앞 창살판의 창을 바깥으로 넓혀 핀이 걸리는 자리가 보이게 원본보다 조금 크게)
PW_R, PB_R, PL_R = 9.2, 7.7, 8.6                  # 바퀴 기둥, 막대 폴의 기둥, 롤러 레버의 기둥
KN, CUP, BEAR = 25.0, 16.6, 51.0                  # 손잡이 반지름, 앞쪽 움푹한 곳, 바퀴 구멍이 기둥을 감싸는 앞 끝
SPACER, SEAT = 15.0, 15.0                                 # 두 판 사이의 가운데 통, 바퀴 뒤를 받치는 받침판의 둥근 자리
NOOK = 1.2                                           # 창살 안쪽 뿌리의 오목한 둥글기(작으면 힘이 몰림)
FLANGE, OUTER, PAD_R, SPOKE = 26.0, 40.35, SKR0 + 2.13, 3.2     # 창살판: 안쪽 원, 바깥 고리의 안쪽, 핀 둘레 살, 살의 폭
R_ROLL, STUB = 11.3, 3.4                        # 롤러, 롤러가 도는 굵은 핀
HUB_L, HUB_B, HUB_N, HUB_M = 18.0, 16.3, 17.95, 10.5           # 레버·막대의 받침 둘레, 앞쪽 통(레버: 가늘면 통과 바퀴 테 사이 골이 좁아져 레버를 내릴 때 손가락이 끌려 들어감, 막대)
INNER = RING + SKR0 + 1.25                          # 레버 밑면이 바퀴 속에서 핀을 비켜 가는 반지름
OUT_R = DISK_R + 1.6                              # 이 밖에서만 두 멈추개를 두껍게 함
COIN_D, COIN_T, COIN_G, NCOIN, COIN_B = 24.0, 1.75, 5.42, 14, 12.4      # 100원 동전: 지름, 두께, 무게, 개수, 담는 구멍 반지름
Q = (-22.95, 66.35)                                 # 동전 통의 가운데(바퀴 축에서, 롤러가 홈에 앉았을 때)
TIP_BACK = 0.3                                    # 막대 끝을 원본보다 줄인 양(롤러가 홈에 다 앉은 뒤에 핀이 걸리게)
LIFT_GAP = 1.0                                    # 걸렸을 때 막대 밑면과 아래 핀 사이(받침 턱이 대신 받침)
STOP_X = (38.0, 51.0)                             # 막대가 얹히는 받침 턱(바퀴 축에서 본 가로)
LIM_L, LIM_B = 20.0, 15.0                         # 레버와 막대가 들릴 수 있는 가장 큰 각(받침 둘레에 붙은 혀가 막이에 닿음)
RLL, RLB = 28.5, 23.5                             # 혀와 막이의 바깥 반지름(저마다 받침점에서. 받침점과 중심이 같은 활꼴이라 손가락이 낄 모서리가 없음)
LUG_L, LUG_B = (120.0, 178.0), (-5.0, 60.0)       # 혀의 두 끝(받침점에서 본 방향)
R_SOFT = 2.0                                         # 무거운 덩이의 세로 모서리 둥글기
HEAVY = ((-45.0, 19.0), (-30.0, 27.0))            # 막대 왼쪽의 무거운 덩이가 불룩한 두 모서리(제 무게로 잘 내려앉게)
END_L = 330.0                                     # 레버 막이의 끝

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01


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


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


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


# ═════════════════ 평면 윤곽 ═════════════════
def pin_xy(k, th=0.0):
    return pol(RING, A0 + PIT * k + th)


VAL_A = A0 + 4.5 * PIT                            # 롤러가 앉는 홈의 방향


def valley(r=None):
    """롤러 가운데가 앉는 자리"""
    h, r = RING * math.sin(PIT / 2 * DEG), R_ROLL + SKR if r is None else r
    return pol(RING * math.cos(PIT / 2 * DEG) + math.sqrt(r * r - h * h), VAL_A)


AXLE = (valley()[0] - PL[0], valley()[1] - PL[1])   # 롤러 핀(레버 받침점에서)
QL = (Q[0] - PL[0], Q[1] - PL[1])
ARM = math.hypot(*AXLE)


def sector(r, a0, a1):
    n = max(2, int(abs(a1 - a0)))
    return Polygon([(0.0, 0.0)] + [pol(r / math.cos((a1 - a0) / n / 2 * DEG), a0 + (a1 - a0) * i / n) for i in range(n + 1)])


@lru_cache(None)
def bar_plan():
    """막대 폴(받침점이 원점): 왼쪽 끝과 밑면은 원본, 받침 둘레는 받침점과 중심이 같은 원"""
    tip = [(x * SC + TIP_BACK, y * SC) for x, y in BAR_TIP]
    x0, y0, x1, y1 = *BAR_TIP[-1], *BAR_LOW
    mid = (-36.0, (y0 + (y1 - y0) * (-36.0 / SC - x0) / (x1 - x0)) * SC)      # 핀이 닿는 데까지는 원본의 밑면
    hub = circ(HUB_B, n=256)
    lug = circ(RLB, n=256).intersection(sector(60.0, *LUG_B))
    up = unary_union([Point(tip[0]), lug, *(circ(3.0, p, 32) for p in HEAVY)]).convex_hull.intersection(sector(200.0, LUG_B[0], 178.0))      # 혀에서 끝까지 이어지는 윗변(무거운 덩이 자리는 불룩함)
    return unary_union([Polygon(tip + [mid, tip[0]]).buffer(0), unary_union([Point(tip[0]), Point(mid), hub]).convex_hull, up])


@lru_cache(None)
def bar_thick(r=OUT_R):
    """막대 폴에서 바퀴 밖(축에서 r 밖)에 있는 두꺼운 곳: 들어 올리는 동안에도 앞 창살판에 안 닿음"""
    near = unary_union([circ(r, rot((-PR[0], -PR[1]), a), 128) for a in np.arange(-2.0, 100.0, 1.0)])
    return big(bar_plan().difference(near).buffer(-1.5, 16).buffer(1.5, 16))


def rot(p, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return p[0] * c - p[1] * s, p[0] * s + p[1] * c


@lru_cache(None)
def lever_full():
    """롤러 레버의 앞에서 본 윤곽(받침점이 원점): 받침 둘레, 롤러 핀, 동전 통을 이은 넓은 판. 밑면은 바퀴와 중심이 같은 활꼴"""
    g = unary_union([circ(HUB_L, n=256), circ(6.0, AXLE), circ(COIN_B + 2.4, QL, 128)]).convex_hull
    g = g.union(unary_union([circ(RLL, n=256).intersection(sector(60.0, *LUG_L)), circ(COIN_B + 2.4, QL, 128)]).convex_hull.intersection(sector(200.0, 20.0, LUG_L[1])))
    g = g.difference(circ(INNER, (-PL[0], -PL[1]), 512))
    return big(g.buffer(-1.0, 16).buffer(1.0, 16)).union(circ(HUB_L, n=256))


@lru_cache(None)
def lever_thick():
    near = unary_union([circ(OUT_R, rot((-PL[0], -PL[1]), -a), 128) for a in np.arange(-2.0, 100.0, 1.0)])
    return big(lever_full().difference(near).difference(circ(R_ROLL + 0.9, AXLE, 128)).buffer(-1.5, 16).buffer(1.5, 16))


@lru_cache(None)
def lim_l():
    """레버의 혀를 받아 더 못 들리게 막는 막이(레버 받침점이 원점). 받침 둘레를 따라 바퀴 테 옆까지 이어짐"""
    g = circ(RLL, n=256).difference(circ(HUB_L + 0.9, n=256)).intersection(sector(60.0, LUG_L[1] + LIM_L, END_L))
    return big(g.difference(circ(DISK_R + 1.0, (-PL[0], -PL[1]), 256))).buffer(-0.5, 16).buffer(0.5, 16)


# ═════════════════ 움직임(핀과 막대·롤러의 닿음을 풂) ═════════════════
@lru_cache(None)
def _fat(e):
    b = bar_plan().buffer(SKR + 2 * e - 0.002, 32)
    shapely.prepare(b)
    return b


class Sim:
    """바퀴 각 th 를 조금씩 옮기며 막대 폴(lb, + 가 끝이 내려가는 쪽)과 롤러 레버(lr, + 가 롤러가 들리는 쪽)가 제 무게로 내려앉는 각을 풂.
    e: 윤곽이 저마다 한쪽으로 통통한 양, ob·ol: 두 받침점이 바퀴 축에 대해 밀린 양"""

    def __init__(self, e=0.0, th=0.0, ob=(0.0, 0.0), ol=(0.0, 0.0), lb=None):
        self.fat, self.th, self.e = _fat(e), th, e
        self.pr, self.pl = (PR[0] + ob[0], PR[1] + ob[1]), (PL[0] + ol[0], PL[1] + ol[1])
        self.rr, self.rest = R_ROLL + SKR + 2 * e - 0.002, bar_rest(e, ob)
        self.lb = self.rest if lb is None else lb
        self.settle()

    def pins(self, c):
        a = (A0 + PIT * np.arange(NT) + self.th) * DEG
        return RING * np.cos(a) - c[0], RING * np.sin(a) - c[1]

    def hit(self, lb):
        x, y = self.pins(self.pr)
        c, s = math.cos(-lb * DEG), math.sin(-lb * DEG)
        return bool(shapely.contains_xy(self.fat, x * c - y * s, x * s + y * c).any())

    def roll(self):
        """롤러 레버의 각: 가장 가까운 핀들이 받치는 가장 낮은 자리(닫힌 식)"""
        x, y = self.pins(self.pl)
        d = np.hypot(x, y)
        cs = (d * d + ARM * ARM - self.rr ** 2) / (2 * d * ARM)
        ok = np.abs(cs) < 1.0
        up = np.degrees(np.arctan2(y[ok], x[ok]) + np.arccos(cs[ok]))      # 핀 위로 얹힌 팔의 방향
        return float(up.max()) - math.degrees(math.atan2(AXLE[1], AXLE[0]))

    def settle(self):
        a = self.lb
        if self.hit(a):
            n = 0
            while self.hit(a):
                a, n = a - 0.02, n + 1
                if n > 4000:
                    raise RuntimeError("막대가 못 들림")
            lo, hi = a + 0.02, a
        else:
            while a + 0.02 < self.rest and not self.hit(a + 0.02):
                a += 0.02
            lo, hi = min(a + 0.02, self.rest), a
            if not self.hit(lo):
                self.lb, self.lr = lo, self.roll()
                return
        for _ in range(9):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if self.hit(m) else (lo, m)
        self.lb, self.lr = hi, self.roll()

    def step(self, th):
        """바퀴를 th 로. 시계 쪽으로 갈 때 핀이 막대 끝면에 걸리면(조금 들어서는 안 풀리면) False"""
        old, self.th = self.th, th
        if th < old and self.hit(self.lb) and all(self.hit(self.lb - d) for d in (0.05, 0.1, 0.2)):
            self.th = old
            return False
        self.settle()
        return True

    def go(self, b, h=0.05):
        """b 까지 h 도씩. 걸리면 거기서 멈춤"""
        out, n = [], max(1, int(round(abs(b - self.th) / h)))
        a = self.th
        for i in range(1, n + 1):
            if not self.step(a + (b - a) * i / n):
                break
            out.append((self.th, self.lb, self.lr))
        return out


@lru_cache(None)
def _low_ang():
    """홈에 앉은 자세(th = 0)에서 막대 밑면이 아래 핀에 닿는 각"""
    x, y = pin_xy(1)
    g, p = _fat(0.0), (x - PR[0], y - PR[1])
    return next(a for a in np.arange(6.0, -9.0, -0.005) if not shapely.contains_xy(g, *rot(p, -a)))


@lru_cache(None)
def rest_ang():
    """받침 턱에 얹힌 막대의 각"""
    return float(_low_ang()) - math.degrees(LIFT_GAP / (PR[0] - pin_xy(1)[0]))


def bar_rest(e=0.0, ob=(0.0, 0.0)):
    """막대와 턱이 저마다 e 통통하고 막대 받침점이 밀렸을 때 얹히는 각"""
    return rest_ang() - math.degrees((2 * e - ob[1]) / (PR[0] - STOP_X[0]))


@lru_cache(None)
def cycle(e=0.0, ob=(0.0, 0.0), ol=(0.0, 0.0), h=0.05, turn=TURN):
    """되풀이되는 한 박자(둘째): [(바퀴 각, 막대 각, 레버 각)], 앞으로 turn 까지 간 걸음 수, 걸린 각"""
    s = Sim(e, 0.0, ob, ol)
    s.go(-6.0, h)
    s.go(turn, h)
    s.go(turn - 15.0, h)
    a = s.th
    f = [(s.th, s.lb, s.lr)] + s.go(PIT + turn, h)
    b = s.go(PIT + turn - 15.0, h)
    return tuple(f + b), len(f), a - PIT, s.th - 2 * PIT


# ═════════════════ 입체 ═════════════════
ZX_W, ZX_L, ZX_B = BEAR + AX + SKR, MZ3 + AXP + SKR, BZ2 + AXP + SKR      # 가로 꼬치 가운데의 높이(바퀴, 레버, 막대 기둥)
POST_UP = SKR + 3.4                               # 가로 꼬치 가운데에서 기둥 끝까지
COIN_Z = MZ0 + 2.4                                # 동전이 놓이는 바닥
ZX_Q = COIN_Z + NCOIN * COIN_T + 0.35 + SKR       # 동전을 막는 꼬치
TOP_Q = ZX_Q + SKR + 2.4
SK_X, SK_Y, SK_Q, SK_AN = 30, 25, 35, 15          # 가로 꼬치 길이(바퀴 기둥, 두 멈추개 기둥, 동전 통), 받침판 꼬치
XA_W, XA_P, XA_L, XA_Q = 0.0, 90.0, 143.0, 139.0                 # 가로 꼬치의 방향(XA_L 은 레버가 뻗은 쪽과 직각에 가까워 꼬치 양쪽이 나눠 버티고, 손잡이를 쥔 손가락에서도 멂. XA_Q 는 레버 좌표)
BORE_W, BORE_L, BORE_B = PW_R - 2 * WALL, PL_R - 2 * WALL, PB_R - 2 * WALL
SLOT_W = 6.6                                      # 손잡이 벽의 꼬치 넣는 홈
H_B = ("B8", "E5", "F4", "G11", "G12", "H14", "K15", "L13", "O5", "Q6", "R7")


def teardrop(r):
    """둥근 구멍에 +y 쪽 45도 지붕(눕혀 뚫은 구멍의 천장이 처지지 않게)"""
    t = r / math.sqrt(2.0)
    return circ(r, n=32).union(Polygon([(-t, t), (t, t), (0.0, 2 * t)]))


def cross_hole(z, a, c=(0.0, 0.0), L=60.0):
    """높이 z 에서 a 도 쪽으로 가로지르는 꼭 맞는 구멍"""
    return K.prism(teardrop(K.FIT_D / 2), -L / 2, L / 2).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def cross_sk(z, a, c, L):
    return _cyl(SKR, -L / 2, L / 2, n=32).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


@lru_cache(None)
def stop_plan():
    """막대가 얹히는 받침 턱(바퀴 축이 원점): 윗면은 얹힌 막대의 밑면과 같은 비탈이고, 받침 둘레를 따라 돌아 막대의 혀를 막는 막이까지 이어짐"""
    bar = put(bar_plan(), rest_ang(), PR)
    ring = put(circ(RLB, n=256).difference(circ(HUB_B + 0.9, n=256)).intersection(sector(60.0, LUG_B[0] - LIM_B - 180.0, LUG_B[0] - LIM_B)), rest_ang(), PR)
    g = unary_union([ring, box(STOP_X[0], 3.0, PR[0], 26.0).intersection(unary_union([ring, box(STOP_X[0], 3.0, STOP_X[0] + 10.0, 26.0)]).convex_hull)])
    g = g.difference(circ(DISK_R + 1.0, n=256)).difference(circ(HUB_B + 0.9, PR, 256)).difference(bar)
    return min(getattr(g, "geoms", [g]), key=lambda q: q.centroid.y).buffer(-0.5, 16).buffer(0.5, 16)


@lru_cache(None)
def sweep_plan():
    """두 멈추개가 손으로 끝까지 들릴 때까지 지나가는 자리(바퀴 축이 원점). 받침판이 이보다 커야 받침판 가장자리와의 사이에 손가락이 안 낌"""
    coin = put(box(-SK_Q / 2, -SKR, SK_Q / 2, SKR), XA_Q, QL)
    return unary_union([put(lever_full().union(coin), a, PL) for a in np.arange(-1.0, LIM_L + 1.1, 3.0)] + [put(bar_plan(), rest_ang() - a, PR) for a in np.arange(0.0, LIM_B + 0.1, 4.0)])


@lru_cache(None)
def base_plan():
    """받침판(바퀴 축이 원점)"""
    pegs = [circ(8.0, (K.hole(h)[0] - OW[0], K.hole(h)[1] - OW[1])) for h in H_B]
    return unary_union([circ(DISK_R + 3.7), sweep_plan().convex_hull.buffer(1.0), stop_plan(), affinity.translate(lim_l(), *PL), *pegs]).convex_hull.intersection(box(-200.0, K.BASE_TOP + 0.6 - OW[1], 200.0, K.BOARD_Y[1] - OW[1]))


@lru_cache(None)
def pad_plan():
    """받침판의 두꺼운 곳: 바퀴 뒤만 얇음"""
    return base_plan().buffer(-0.02).difference(circ(DISK_R + 1.2, n=256))


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, Z_BASE) - K.prism(circ(DISK_R + 0.9, n=256).difference(circ(SEAT, n=256)), Z_DISH, 9.0) + K.prism(pad_plan(), Z_BASE - 0.01, PAD_T) + K.prism(stop_plan(), Z_BASE - 0.01, MZ2) + K.prism(affinity.translate(lim_l(), *PL), Z_BASE - 0.01, MZ2)
    m = m + _cyl(HUB_L, Z_BASE - 0.01, MZ0 - AXP, *PL) + _cyl(HUB_B, Z_BASE - 0.01, MZ0 - AXP, *PR)
    for r, z0, zx, a, c, b in ((PW_R, Z_BASE, ZX_W, XA_W, (0.0, 0.0), BORE_W), (PL_R, MZ0 - AXP, ZX_L, XA_L, PL, BORE_L), (PB_R, MZ0 - AXP, ZX_B, XA_P, PR, BORE_B)):
        m = m + _cyl(r, z0 - 0.01, zx + POST_UP, *c) + _cone(r + 0.15, r, z0 - 0.01, z0 + 0.15, *c)
        m = m - cross_hole(zx, a, c) - _cyl(b, 1.6, 70.0, *c)
    m = m.translate((*OW, 0.0))
    for h in H_B:
        m = m - _cyl(K.FIT_D / 2, -1.0, PAD_T + 1.0, *K.hole(h), 32)
    return tidy(m)


def tidy(m):
    return m.simplify(1e-3)


@lru_cache(None)
def pins_plan(r):
    return unary_union([circ(r, pin_xy(k), 32) for k in range(NT)])


@lru_cache(None)
def grille_plan():
    """앞 창살판: 안쪽 원과 바깥 고리를 핀 둘레 살이 이음"""
    hole = circ(OUTER, n=256).difference(circ(FLANGE, n=256)).difference(pins_plan(PAD_R)).difference(unary_union([affinity.rotate(box(FLANGE - 1.0, -SPOKE / 2, OUTER + 1.0, SPOKE / 2), A0 + PIT * k, origin=(0, 0)) for k in range(NT)]))
    soft = lambda r: hole.buffer(-r, 16).buffer(r, 16)                       # noqa: E731
    return circ(DISK_R, n=256).difference(soft(NOOK).union(soft(0.6).difference(circ(28.3, n=256))))        # 힘이 몰리는 안쪽 뿌리만 크게 둥글림(바깥까지 키우면 창이 좁아짐)


@lru_cache(None)
def back_local():
    """뒤 원판(가운데 통이 한 몸)"""
    m = K.prism(circ(DISK_R, n=256), DZ0, DZ1) + _cyl(SPACER, DZ1 - 0.01, FZ0)
    win = circ(WIN[1], n=128).difference(circ(WIN[0], n=128)).difference(unary_union([affinity.rotate(box(0.0, -WIN[2] / 2, 60.0, WIN[2] / 2), 360.0 / 7 * i, origin=(0, 0)) for i in range(7)]))
    return tidy(m - K.prism(win.buffer(-0.8, 16).buffer(0.8, 16), 0.0, 40.0) - _cyl(PW_R + CLR, 0.0, 70.0) - K.prism(pins_plan(K.FIT_D / 2), PZ0 + 0.8, 40.0))


@lru_cache(None)
def front_local():
    """앞 창살판과 손잡이"""
    grip = circ(KN, n=128).difference(unary_union([circ(4.0, pol(KN + 2.8, 30.0 * i + 15.0), 32) for i in range(12)])).buffer(-0.5, 16).buffer(0.5, 16)
    m = K.prism(grille_plan(), FZ0, FZ1) + K.prism(grip, FZ1 - 0.01, HTOP)
    m = m - _cyl(PW_R + CLR, 0.0, BEAR + 1.0) - _cyl(CUP, BEAR, 70.0) - K.prism(box(-40.0, -SLOT_W / 2, 40.0, SLOT_W / 2), BEAR, 70.0)
    zr = BEAR - (PKT[1] - CUP)                                                # 빈 곳의 지붕은 45도로 좁아져 앞쪽 움푹한 곳으로 이어짐
    void = _cyl(PKT[1], PKT[2], zr) + _cone(PKT[1], CUP, zr - 0.001, BEAR + 0.001) - _cyl(PKT[0], 0.0, 70.0)
    return tidy(m - void - K.prism(pins_plan(K.FIT_D / 2), 0.0, 40.0))


@lru_cache(None)
def bar_local():
    t = bar_thick()
    soft = lambda g, d: big(g.intersection(box(-99.0, -99.0, BZX, 99.0)).buffer(-R_SOFT, 16).buffer(R_SOFT - d, 16))      # noqa: E731  손에 닿는 덩이의 세로 모서리를 둥글게(뽑는 쪽으로 곧아 받침이 필요 없음)
    m = K.prism(bar_plan(), MZ0, MZ1) + K.prism(big(t.intersection(box(-99.0, -99.0, 0.0, 99.0)).union(circ(HUB_M))).buffer(-0.02), MZ1 - 0.01, BZ2) + K.prism(soft(t, 0.04), BZ2 - 0.01, BZ3) + K.prism(soft(bar_thick(R_TALL), 0.06), BZ3 - 0.01, BZ4)
    return tidy(m - _cyl(PB_R + CLR, 0.0, 60.0))


@lru_cache(None)
def lever_local():
    m = K.prism(lever_full(), MZ0, RZ0 - 0.2) + K.prism(big(lever_full().difference(circ(R_ROLL + 0.9, AXLE, 128)).buffer(-1.0, 16).buffer(0.98, 16)), RZ0 - 0.21, MZ1)
    m = m + K.prism(big(lever_thick().difference(sector(60.0, LUG_L[1] - 30.0, LUG_L[1] + 4.0).difference(circ(HUB_L, n=256))).buffer(-1.0, 16).buffer(0.96, 16)), MZ1 - 0.01, MZ2) + _cyl(HUB_N, MZ1 - 0.01, MZ3) + _cyl(STUB, RZ0 - 0.21, RZ1, *AXLE) + _cyl(COIN_B + 2.36, MZ0 + 0.5, TOP_Q, *QL)
    return tidy(m - _cyl(PL_R + CLR, 0.0, 60.0) - _cyl(COIN_B, COIN_Z, 60.0, *QL) - cross_hole(ZX_Q, XA_Q, QL, 50.0))


@lru_cache(None)
def roller_local():
    return tidy(_cyl(R_ROLL, RZ0, RZ1) - _cyl(STUB + CLR, 0.0, 40.0))


@lru_cache(None)
def coins_local():
    return _cyl(COIN_D / 2, COIN_Z, COIN_Z + NCOIN * COIN_T, *QL)


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def _w(p):
    return p[0] + OW[0], p[1] + OW[1]


OL, OB = _w(PL), _w(PR)


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T)),
          "바퀴 축 꼬치": cross_sk(ZX_W, XA_W, OW, SK_X), "레버 축 꼬치": cross_sk(ZX_L, XA_L, OL, SK_Y), "막대 축 꼬치": cross_sk(ZX_B, XA_P, OB, SK_Y)}
    st.update({f"받침판 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


def movers(s):
    th, lb, lr = s
    pins = mf.Manifold.compose([_sk(*pin_xy(k), PZ0 + 0.8, PZ0 + 0.8 + PIN_L) for k in range(NT)])
    return {"뒤 원판": _place(back_local(), th, OW), "핀 꼬치": _place(pins, th, OW), "앞 창살판": _place(front_local(), th, OW), "막대 폴": _place(bar_local(), lb, OB),
            "롤러 레버": _place(lever_local(), lr, OL), "롤러": _place(roller_local(), 0.0, _w((PL[0] + rot(AXLE, lr)[0], PL[1] + rot(AXLE, lr)[1]))),
            "동전": _place(coins_local(), lr, OL), "동전 꼬치": _place(cross_sk(ZX_Q, XA_Q, QL, SK_Q), lr, OL)}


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


# ═════════════════ 손가락 끼임 ═════════════════
@lru_cache(None)
def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽, 앞면 높이). e: 윤곽이 한쪽으로 통통한 양.
    두 판 사이(7.4 mm)와 창살(7.5 공이 못 들어감, reach 검사)로는 손가락이 못 들어가므로 바퀴는 바깥 테로 봄"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    ex = lambda c, a, L: put(box(-L / 2, -SKR, L / 2, SKR), a, c)             # noqa: E731
    w = lambda g: affinity.translate(g, *OW)                                  # noqa: E731
    hub = lambda g, r: g.difference(circ(r - 0.02, n=256))                    # noqa: E731  (축과 중심이 같은 원은 돌아도 모양이 그대로라 가만히 있는 것으로 셈. 마찰로 손가락을 끌고 가는 것은 hub_bodies 로 따로 봄)
    return {"바퀴": ("fix", fat(circ(DISK_R, OW, 256)), FZ1), "손잡이": ("fix", fat(circ(KN, OW, 256)), HTOP),
            "막대 폴": ("B", hub(fat(bar_plan()), HUB_B + e), BZ4), "막대 받침 둘레": ("fix", fat(circ(HUB_B, OB, 256)), BZ2),
            "롤러 레버": ("L", hub(fat(lever_full().union(circ(R_ROLL, AXLE))), HUB_L + e), MZ2), "동전 통": ("L", fat(circ(COIN_B + 2.4, QL)).union(ex(QL, XA_Q, SK_Q)), TOP_Q), "레버 받침 둘레": ("fix", fat(circ(HUB_L, OL, 256)), MZ3),
            "받침 턱": ("fix", fat(w(stop_plan())), MZ2), "막대 기둥": ("fix", fat(circ(PB_R, OB)).union(ex(OB, XA_P, SK_Y)), ZX_B + POST_UP), "레버 기둥": ("fix", fat(circ(PL_R, OL)).union(ex(OL, XA_L, SK_Y)), ZX_L + POST_UP),
            "레버 막이": ("fix", fat(affinity.translate(lim_l(), *OL)), MZ2), "받침판": ("fix", fat(w(base_plan())), PAD_T), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0)}


def hub_bodies(e=0.0):
    """도는 통의 둘레가 마찰로 손가락을 끌고 가 다른 몸 사이에 무는 경우: 통을 움직이는 몸으로 봄"""
    B = nip_bodies(e)
    return {**{k: B[k] for k in ("바퀴", "손잡이", "받침 턱", "레버 막이")}, "레버 통": ("L", circ(HUB_L + e, n=256), MZ3), "막대 통": ("B", circ(HUB_B + e, n=256), BZ2)}


def far(g):
    return max(math.hypot(*p) for p in shapely.get_coordinates(g))


@lru_cache(None)
def pinch_paths():
    """손으로 움직일 수 있는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 볼 방향)]"""
    c, n, *_ = cycle()
    c, out = c[::2], []
    out.append(("바퀴를 돌림", c, [DISK_R * abs(b[0] - a[0]) * DEG for a, b in zip(c, c[1:])] + [0.0], (1,)))
    s, q = Sim(0.0, PIT + 0.0), []
    for th in np.arange(PIT, -0.01, -0.1):                                    # 막대를 손으로 끝까지 든 채 거꾸로 돌림(롤러만 핀을 넘음)
        s.th = float(th)
        q.append((float(th), rest_ang() - LIM_B, s.roll()))
    out.append(("막대를 든 채 바퀴를 거꾸로 돌림", q, [DISK_R * 0.1 * DEG] * len(q), (1,)))
    lb, ll = far(bar_plan()) * DEG, max(far(lever_full()), far(put(box(-SK_Q / 2, -SKR, SK_Q / 2, SKR), XA_Q, QL))) * DEG
    for th in (0.0, 8.0, 16.0, 24.0, 31.0):
        s = Sim(0.0, 0.0)
        s.go(th)
        q = [(th, a, s.lr) for a in np.arange(s.lb, rest_ang() - LIM_B - 0.01, -0.1)]
        out.append((f"바퀴가 {th:g}도일 때 막대 폴을 손으로 들었다 내림", q, [lb * 0.1] * len(q), (1, -1)))
        q = [(th, s.lb, a) for a in np.arange(s.lr, LIM_L + 0.01, 0.1)]
        out.append((f"바퀴가 {th:g}도일 때 롤러 레버를 손으로 들었다 내림", q, [ll * 0.1] * len(q), (1, -1)))
    return out


def pinch(e=0.0, step=0.5, cover=False):
    """공통 셈. 예외 없음: 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180), 앞으로 나온 다른 몸이 가로막은 자리도(cover=False) 셈.
    한도를 넘는 자리는 실제 입체에서 눌린 손가락 굵기의 공이 들어앉을 데가 아예 없을 때만 뺌(room, n232 와 같음).
    돌려줌 (지름 16 이 12 까지, 가는 손가락 지름 10 이 7.5 까지: 저마다 {길: {짝: (힘, 벌어진 각, 점, 바퀴 각)}}, 그렇게 뺀 자리의 가장 센 힘 {(굵기 번째, 짝): 힘})"""
    out, gone = ({}, {}), {}
    for B, om in ((nip_bodies(e), 180.0),) if cover else ((nip_bodies(e), 180.0), (hub_bodies(e), OPEN_MAX)):      # 통은 공통 셈의 기본값대로: 벌어진 각이 90도를 넘으면 마찰 1 이 넘어야 끌려 들어감
        for nm, ps, tr, dirs in pinch_paths():
            P_ = [dict(W=(s[0] * DEG, OW), B=(s[1] * DEG, OB), L=(s[2] * DEG, OL), fix=(0.0, (0.0, 0.0))) for s in ps]
            t, memo = np.array(tr), {}
            for w, kw in enumerate(({}, dict(fing=10.0, squeeze=7.5))):
                def room(pair, F, back, cen, w=w, ps=ps, B=B, r=kw.get("squeeze", SQUEEZE) / 2):
                    z = [NIP_Z0[k] for k in pair], [B[k][2] for k in pair]
                    if any(seat_near(tuple(map(float, ps[back[i]])), tuple(map(float, cen[i])), r, max(z[0]) - r, min(z[1]) + r, e) for i in sorted(set(np.linspace(0, len(back) - 1, 5).round().astype(int).tolist()))):
                        return True
                    k = (w, "~".join(sorted(pair)))
                    gone[k] = max(gone.get(k, 0.0), F)
                    return False
                q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=step, cyclic=False, dirs=dirs, first=False, open_max=om, cover=cover, memo=memo, room=None if cover else room, **kw)      # noqa: B023
                out[w].setdefault(nm, {}).update({k: (v["F"], v["ang"], v["pt"], ps[v["at"][0]]) for k, v in q.items()})
    return (*out, gone)


# nip_bodies 의 몸마다 뒤쪽 끝 높이(앞쪽 끝은 nip_bodies 에 있음)
NIP_Z0 = {"바퀴": DZ0, "손잡이": FZ1, "막대 폴": MZ0, "막대 받침 둘레": MZ0, "롤러 레버": MZ0, "동전 통": MZ1, "레버 받침 둘레": MZ0, "레버 통": MZ0, "막대 통": MZ0, "받침 턱": PAD_T, "막대 기둥": Z_BASE, "레버 기둥": Z_BASE, "레버 막이": PAD_T, "받침판": 0.0, "바닥판": -K.BOARD_T}


@lru_cache(None)
def _group(k):
    """함께 움직이는 입체들(제 받침점이 원점)"""
    st = lambda: statics()                                                    # noqa: E731
    return {"fix": lambda: [m for n, m in st().items() if n not in ("뒤판",) and not n.startswith("받침판 꼬치")], "W": lambda: [back_local(), front_local(), mf.Manifold.compose([_sk(*pin_xy(i), PZ0 + 0.8, PZ0 + 0.8 + PIN_L) for i in range(NT)])],
            "B": lambda: [bar_local()], "L": lambda: [lever_local(), roller_local().translate((*AXLE, 0.0)), coins_local(), cross_sk(ZX_Q, XA_Q, QL, SK_Q)]}[k]()


@lru_cache(None)
def _group_cut(k, z, e=0.0):
    """무리 k 를 높이 z 에서 자른 것(제 좌표). e 만큼 통통하거나 홀쭉함"""
    if e:
        g = _group_cut(k, z).buffer(e)
    else:
        g = unary_union([K.D.man_slice(m, z).buffer(0).simplify(0.01) for m in _group(k) if m.bounding_box()[2] <= z <= m.bounding_box()[5]])
    shapely.prepare(g)
    return g


SEAT_OFF = [(0.0, 0.0)] + [pol(0.4, 45.0 * i) for i in range(8)]              # 축이 기둥 틈만큼 어긋난 자리
SEAT_XY, SEAT_Z = 0.2, 0.4                                                    # 공 가운데를 놓아 보는 간격(옆, 높이)
SEAT_EPS = 0.03 + math.hypot(SEAT_XY / math.sqrt(2), SEAT_Z / 2)              # 간격 사이에 놓인 공도 놓치지 않게 공을 이만큼 작게 봄(더 엄함)


@lru_cache(None)
def ball_seat(s, c, r, z0, z1, e=0.0, tol=1.5):
    """실제 입체에서 지름 2r 공(눌린 손가락)이 평면의 그 자리 c 의 tol 안 어디엔가, 가운데 높이 z0~z1(두 몸에 함께 닿을 수 있는 높이)로 들어앉을 수 있는가. 두 멈추개의 축이 0.4 어긋난 여덟 쪽까지.
    바깥에서 거기까지 길이 있는지는 안 봄(더 엄함). e: 모든 입체가 둘레로 통통한 양. """
    n, h = math.ceil(tol / SEAT_XY), SEAT_Z
    g = SEAT_XY * np.arange(-n, n + 1)
    p = np.stack(np.meshgrid(g, g), -1).reshape(-1, 2)
    p = p[np.hypot(p[:, 0], p[:, 1]) <= tol + SEAT_XY / 2] + np.array(c)
    m = int((r - SEAT_EPS) / h)
    rad = [(i, math.sqrt((r - SEAT_EPS) ** 2 - (i * h) ** 2)) for i in sorted(range(-m, m + 1), key=abs)]

    def shut(k, z, more):
        """한 점만 봐서, 놓아 볼 자리 모두가 걸리는 높이인가(가운데에서 살까지가 공의 반지름에서 놓아 볼 넓이를 뺀 것보다 가까움)"""
        a, q = {"fix": (0.0, (0.0, 0.0)), "W": (s[0], OW), "B": (s[1], OB), "L": (s[2], OL)}[k]
        pt = Point(rot((c[0] - q[0], c[1] - q[1]), -a))
        return any(w > far_ + more and shapely.dwithin(_group_cut(k, round((z + i) * h, 3), e), pt, w - far_ - more) for i, w in rad)
    far_ = tol + SEAT_XY / 2 + 1e-6

    def free(k, z, o, live):
        """가운데 높이 z*h 에서 무리 k 에 안 겹치는 자리(가운데 높이의 면부터 봐서 걸린 자리는 더 안 봄)"""
        a, q = {"fix": (0.0, (0.0, 0.0)), "W": (s[0], OW), "B": (s[1], OB), "L": (s[2], OL)}[k]
        d, co, si, live = p - np.array(q) - np.array(o), math.cos(a * DEG), math.sin(a * DEG), live.copy()
        pt = shapely.points(np.stack([co * d[:, 0] + si * d[:, 1], co * d[:, 1] - si * d[:, 0]], 1))
        for i, w in rad:
            g = _group_cut(k, round((z + i) * h, 3), e)
            if not live.any():
                break
            if not g.is_empty:
                live[live] = ~shapely.dwithin(g, pt[live], w - 1e-9)
        return live
    for z in range(math.floor(max(z0, r) / h), math.ceil(z1 / h) + 1):         # 공은 뒤판 앞에
        if shut("fix", z, 0.0) or shut("W", z, 0.0) or shut("L", z, 0.4) or shut("B", z, 0.4):
            continue
        live = free("W", z, (0.0, 0.0), free("fix", z, (0.0, 0.0), np.ones(len(p), bool)))
        if live.any() and any(free("L", z, o, free("B", z, o, live)).any() for o in SEAT_OFF):
            return True
    return False


def seat_near(s, c, r, z0, z1, e):
    """ball_seat 을 0.5 mm 눈금으로 맞춘 자리에서 먼저(그만큼 더 넓게) 봐서 되쓰고, 거기서 들어앉을 수 있으면 제자리에서 다시"""
    q = (round(2 * c[0]) / 2, round(2 * c[1]) / 2)
    return ball_seat(s, q, r, z0, z1, e, 1.5 + 0.36) and ball_seat(s, c, r, z0, z1, e)


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
RHO, G_ACC = 1.24e-3, 9.81e-3
PIN_G = 0.75e-3 * math.pi * SKR ** 2 * PIN_L      # 핀 꼬치 하나의 무게(대나무)
R_J, R_B, R_L, R_S = PW_R + CLR, PB_R + CLR, PL_R + CLR, STUB + CLR      # 바퀴, 막대, 레버, 롤러 구멍 반지름
MUS = (0.2, 0.3, 0.5)
LOCK_NEED = 0.77 * 1.1
E_HI = 3500.0                                     # 플라스틱의 뻣뻣함(메가파스칼)


@lru_cache(None)
def mass_of(nm, full=True):
    """(무게 g, 무게 중심). full 이 아니면 벽 4겹과 위아래 1.2 mm 밖의 속을 15퍼센트만 채운 것"""
    m = {"뒤 원판": back_local, "앞 창살판": front_local, "막대 폴": bar_local, "롤러 레버": lever_local, "롤러": roller_local}[nm]()
    b, h = m.bounding_box(), 0.6
    zs = np.arange(b[2] + h / 2, b[5], h)
    sl = [K.D.man_slice(m, float(z)).buffer(0) for z in zs]
    tot, mom = 0.0, np.zeros(3)
    for i, (z, g) in enumerate(zip(zs, sl)):
        parts = [(g, 1.0)]
        if not full and 2 <= i < len(sl) - 2:
            inn = g.buffer(-WALL).intersection(sl[i - 2]).intersection(sl[i + 2])
            parts.append((inn, -0.85))
        for q, k in parts:
            if not q.is_empty and q.area > 0:
                tot += k * q.area * h
                mom += k * q.area * h * np.array([q.centroid.x, q.centroid.y, z])
    return tot * RHO, tuple(mom / tot)


@lru_cache(None)
def lever_mass(full=True):
    """롤러 레버와 롤러, 동전, 동전 꼬치를 합친 (무게 g, 무게 중심(레버 좌표))"""
    rows = [mass_of("롤러 레버", full), (mass_of("롤러", full)[0], (*AXLE, (RZ0 + RZ1) / 2)), (NCOIN * COIN_G, (*QL, COIN_Z + NCOIN * COIN_T / 2))]
    w = sum(r[0] for r in rows)
    return w, tuple(sum(r[0] * r[1][i] for r in rows) / w for i in range(3))


@lru_cache(None)
def parts_mass():
    """(막대 폴, 롤러 레버와 동전)의 (무게 g, 무게 중심). 속을 다 채운 것과 15퍼센트만 채운 것"""
    return tuple((mass_of("막대 폴", f), lever_mass(f)) for f in (True, False))


@lru_cache(None)
def drop_margin(mu):
    """제 무게로 내려앉는 돌림힘과 기둥 마찰의 비의 최소(속을 덜 채운 것까지): (막대 폴, 롤러 레버: 바퀴가 돌 때 움직이는 자세), (막대 폴, 롤러 레버: 손으로 끝까지 들었을 때)"""
    lb, lr = min(s[1] for s in cycle()[0]), max(s[2] for s in cycle()[0])
    b = lambda q: min(-rot(m[0][1][:2], a)[0] for m in parts_mass() for a in (0.0, q)) / (mu * R_B)      # noqa: E731
    v = lambda q: min(rot(m[1][1][:2], a)[0] for m in parts_mass() for a in (-0.5, q)) / (mu * R_L)      # noqa: E731
    return (b(lb), v(lr)), (b(rest_ang() - LIM_B), v(LIM_L))


def touch(s, e=0.0, ob=(0.0, 0.0), ol=(0.0, 0.0)):
    """자세 s 에서 핀과 닿은 자리: [(누구, 닿은 점(바퀴 축에서), 핀이 미는 쪽)]"""
    th, lb, lr = s
    out, c = [], (PL[0] + ol[0] + rot(AXLE, lr)[0], PL[1] + ol[1] + rot(AXLE, lr)[1])
    ring, tol = put(bar_plan().buffer(e, 32) if e else bar_plan(), lb, (PR[0] + ob[0], PR[1] + ob[1])).exterior, 0.012
    for k in range(NT):
        p = pin_xy(k, th)
        d = math.dist(p, c)
        if d < R_ROLL + SKR + 2 * e + tol:
            n = ((c[0] - p[0]) / d, (c[1] - p[1]) / d)
            out.append(("L", (p[0] + n[0] * (SKR + e), p[1] + n[1] * (SKR + e)), n))
        if math.dist(p, PR) < 62.0 and ring.distance(Point(p)) < SKR + e + tol:
            q = ring.interpolate(ring.project(Point(p)))
            g = math.dist(p, (q.x, q.y))
            out.append(("B", (q.x, q.y), ((q.x - p[0]) / g, (q.y - p[1]) / g)))
    return out


@lru_cache(None)
def contacts(e=0.0, ob=(0.0, 0.0), ol=(0.0, 0.0)):
    """되풀이되는 한 박자에서 핀이 막대나 롤러를 움직이는 자리마다: (누구, 바퀴 각, 앞으로 가나, 들리나, 닿은 점, 핀이 미는 쪽, 핀이 미끄러지는 쪽)"""
    c, n, *_ = cycle(e, ob, ol)
    out = []
    for i in range(0, len(c) - 2, 4):
        if i <= n - 1 < i + 2:
            continue
        a, b = c[i], c[i + 2]
        dt = b[0] - a[0]
        for who, q, f in touch(a, e, ob, ol):
            o, d, up = (PR, b[1] - a[1], -1) if who == "B" else (PL, b[2] - a[2], 1)
            if abs(d) > 2.0 * abs(dt) + 1e-9 or dt == 0:                      # 툭 떨어지는 순간
                continue
            v = (-q[1] * dt + (q[1] - o[1]) * d, q[0] * dt - (q[0] - o[0]) * d)
            t = (-f[1], f[0])
            sg = 1.0 if v[0] * t[0] + v[1] * t[1] >= 0 else -1.0
            out.append((who, a[0], dt > 0, d * up > 1e-7, q, f, (sg * t[0], sg * t[1])))
    return tuple(out)


def push(c, mu, load, slide=True):
    """닿은 자리 c 에서 핀이 미는 힘과, 바퀴가 받는 거스르는 돌림힘. load: 부품을 내리는 돌림힘과 무게"""
    who, _, _, up, q, f, t = c
    o, sg, r = (PR, -1, R_B) if who == "B" else (PL, 1, R_L)
    m = mu if who == "B" or slide else min(mu, mu * R_S / R_ROLL)
    u = (f[0] + m * t[0], f[1] + m * t[1])
    arm = sg * _x((q[0] - o[0], q[1] - o[1]), u)
    fr = mu * r * (1.0 if up else -1.0)
    if not up and arm <= 0:                                                    # 내려앉는 부품을 받치는 닿음이 아님(막대가 턱에 얹힌 채 끝면이 핀에 스침)
        return 0.0, 0.0, 99.0
    N = max(0.0, (load[0] + fr * load[1]) / max(arm - fr * math.hypot(*u), 1e-6))
    return N, N * _x(q, u), arm / (r * math.hypot(*u)) if mu else 99.0


def loads(full=True):
    b, v = parts_mass()[0 if full else 1]
    return {"B": (-b[1][0] * b[0] * G_ACC, b[0] * G_ACC), "L": (v[1][0] * v[0] * G_ACC, v[0] * G_ACC)}


@lru_cache(None)
def wheel_need(mu, slide=False):
    """바퀴를 앞으로 돌릴 때 거스르는 돌림힘의 최대(뉴턴밀리미터): 두 멈추개를 들어 올리는 몫(도와주는 자리는 0 으로 봄)과, 그 힘과 바퀴 무게가 바퀴 축에 만드는 마찰. 롤러는 구름(slide 면 미끄러짐)"""
    ld, by, w = loads(), {}, (sum(mass_of(k)[0] for k in ("뒤 원판", "앞 창살판")) + NT * PIN_G) * G_ACC
    for c in contacts():
        if c[2]:
            N, t, _ = push(c, mu, ld[c[0]], slide)
            by.setdefault(round(c[1], 3), []).append((max(t, 0.0), N * math.hypot(1.0, mu)))
    return max(sum(t for t, _ in v) + mu * R_J * (w + sum(n for _, n in v)) for v in by.values())


@lru_cache(None)
def seat(mu, o=(0.0, 0.0)):
    """손을 놓았을 때 두 멈추개가 바퀴를 홈으로 되돌리는 돌림힘과 바퀴 축 마찰의 비: 홈에서 벗어난 각마다 {각: 비}. 막대가 떨어진 뒤 원본처럼 9도 더 간 데서 홈까지.
    롤러는 구르며 짧은 핀에서 마찰을 받고, 막대는 핀에 미끄러짐. 레버 기둥·막대 기둥·바퀴 축의 마찰까지. 속을 다 채운 것과 15퍼센트만 채운 것 가운데 작은 쪽. o: 두 받침점이 바퀴 축에 대해 밀린 양"""
    out, home = {}, min((s for s in cycle(0.0, o, o)[0] if abs(s[0] - 2 * PIT) < 3.0), key=lambda s: s[2])[0]      # 롤러가 가장 깊이 앉는 바퀴 각
    for full in (True, False):
        ld, w, by = loads(full), (sum(mass_of(k, full)[0] for k in ("뒤 원판", "앞 창살판")) + NT * PIN_G) * G_ACC, {}
        for c in contacts(0.0, o, o):
            if not c[2] and c[1] > home + 0.3:
                N, t, _ = push(c, mu, ld[c[0]], False)
                by.setdefault(round(c[1] - home, 2), []).append((t, N * math.hypot(1.0, mu)))
        for a, v in by.items():
            q = sum(x for x, _ in v) / (mu * R_J * (w + sum(n for _, n in v)))
            out[a] = min(out.get(a, 99.0), float(q))
    return out


SLANT = {"곧게": 0.0, "앞이나 뒤로 15도": 15.0}


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰: 손잡이 둘레를 한 손가락으로 밀 때(쥔 높이와 비스듬한 쪽마다), 핀이 막대나 롤러를 들어 올릴 때(롤러가 안 구르고 미끄러진다고 봄)"""
    out = {}
    lim = lambda f: next((m for m in np.arange(0.02, 6.0, 0.01) if not f(m)), 6.0)      # noqa: E731
    for e in (-0.3, 0.0, 0.3):
        for zn, z in (("손잡이 가운데", HTOP - 7.5), ("손잡이 끝", HTOP)):
            for sn, a in SLANT.items():
                k, sh = (z - DZ0) / (BEAR - DZ0), (PW_R + CUP) / 2
                f = math.cos(a * DEG) * (2 * k - 1) * (R_J + e) + math.sin(a * DEG) * max(sh, (PW_R + SEAT) / 2)
                key = f"{zn} {sn}"
                out[key] = min(out.get(key, 99.0), (KN - abs(e)) * math.cos(a * DEG) / f)
        for who, nm in (("B", "핀이 막대를 들 때"), ("L", "핀이 롤러를 들 때")):
            for off in ((0.0, 0.0), (0.4, 0.0), (-0.4, 0.0), (0.0, 0.4), (0.0, -0.4)):
                if e and off != (0.0, 0.0):
                    continue
                rows = [c for c in contacts(e, off, off) if c[0] == who and c[3]]
                out[nm] = min(out.get(nm, 99.0), min(lim(lambda m: push(c, m, (1.0, 0.0))[2] > m * (1 + abs(e) / 7.0)) for c in rows))      # noqa: B023
    return out


@lru_cache(None)
def hand_need(mu, a=0.0):
    """바퀴 테에 1 뉴턴 짐을 단 채 손잡이 둘레를 돌리는 힘"""
    k = 2 * (HTOP - DZ0) / (BEAR - DZ0) - 1
    f = mu * (math.cos(a * DEG) * k * R_J + math.sin(a * DEG) * max(PW_R + CUP, PW_R + SEAT) / 2)
    return (DISK_R + mu * R_J + wheel_need(mu)) / (KN * math.cos(a * DEG) - f)


# ═════════════════ 막대가 바퀴를 막을 때 ═════════════════
@lru_cache(None)
def catch(e=0.0, o=(0.0, 0.0)):
    """걸린 자세: (바퀴 각, 닿은 점, 핀이 미는 쪽, 핀이 막대 끝을 턱 쪽으로 내리누르는 각(0 보다 크면 마찰이 없어도 안 빠짐), 그 팔, 핀 가운데)"""
    s, c = Sim(e, 6.0, o, o), (PR[0] + o[0], PR[1] + o[1])
    s.go(-9.0, 0.01)
    ring = put(bar_plan().buffer(e, 32) if e else bar_plan(), s.lb, c).exterior
    p = min((pin_xy(k, s.th) for k in range(NT)), key=lambda p: ring.distance(Point(p)))
    q = ring.interpolate(ring.project(Point(p)))
    d = math.dist(p, (q.x, q.y))
    f = ((q.x - p[0]) / d, (q.y - p[1]) / d)
    arm = _x((q.x - c[0], q.y - c[1]), f)
    return s.th, (q.x, q.y), f, math.degrees(math.asin(arm / math.dist((q.x, q.y), c))), arm, p


def catch_force(mu, tq):
    """바퀴에 거꾸로 tq 뉴턴밀리미터가 걸릴 때 핀이 막대 끝을 미는 힘(마찰이 핀 쪽을 덜 받치는 가장 센 때)"""
    _, q, f, *_ = catch()
    t = (-f[1], f[0])
    return max(tq / max(abs(_x(q, (f[0] + s * mu * t[0], f[1] + s * mu * t[1]))), 1.0) for s in (1, -1))


# ═════════════════ 뽑기 오차 ═════════════════
def _rob(part, of=2):
    """모든 윤곽이 한쪽으로 e 통통하고 축 사이가 d 어긋난 채(기둥 틈까지 여덟 쪽) 한 박자: [(e, d, 걸리는 각의 최소, 최대, 한 박자에 나아간 각의 최소, 최대, 막대가 떨어지는 각의 최대, 걸린 핀이 막대를 끌어내리는 각의 최소, 막대와 레버가 들리는 각의 최대)]"""
    out = []
    for e, d in ((0.3, 0.3), (-0.3, 0.3), (0.2, 0.3), (-0.2, 0.3), (0.0, 0.3), (0.3, 0.0), (-0.3, 0.0))[part::of]:
        r, A, G, F, Q, UB, UL = d + 2 * CLR - 2 * min(e, 0.0), [], [], [], [], [], []
        for i in range(8):
            o = pol(r, 45.0 * i)
            c, n, a, b = cycle(e, o, o, 0.1, 37.0)
            A += [a, b]
            G.append(PIT + b - a)
            f = c[:n]
            F.append(next((q[0] - PIT for p, q in zip(f, f[1:]) if q[0] > PIT + 20.0 and q[1] - p[1] > 2.0), 99.0))
            Q.append(catch(e, o)[3])
            UB.append(bar_rest(e, o) - min(s[1] for s in c))
            UL.append(max(s[2] for s in c))
        out.append((e, d, min(A), max(A), min(G), max(G), max(F), min(Q), max(UB), max(UL)))
    return out


def rob_0():
    return _rob(0)


def rob_1():
    return _rob(1)


# ═════════════════ 빠르게 돌릴 때(시간 흉내) ═════════════════
@lru_cache(None)
def inertia():
    """받침점 둘레의 관성(막대 폴, 롤러 레버와 롤러·동전)"""
    def about(m):
        t = K.to_mesh(m)
        t.density = RHO
        return float(t.moment_inertia[2, 2] + t.mass * (t.center_mass[0] ** 2 + t.center_mass[1] ** 2))
    return about(bar_local()), about(lever_local()) + mass_of("롤러")[0] * ARM ** 2 + NCOIN * COIN_G * (QL[0] ** 2 + QL[1] ** 2 + COIN_D ** 2 / 8)


def fast_sim(mu, slam, beat=0.5, n=4, dt=2.5e-4, spin=0.0):
    """바퀴를 beat 초에 한 칸(앞으로 34.7도, 뒤로 걸릴 때까지)씩 돌림. slam: 끝에서 갑자기 되돌림. 막대와 레버는 무게로 떨어지고 기둥 마찰과 관성을 받으며, 핀에 채이면 그 빠르기로 튀어 오름. 돌려줌: 박자마다 걸린 각(못 걸리면 None).
    spin: 그 대신 1초에 spin 바퀴로 1초 동안 이어 돌리다 0.3초 멈춘 뒤 되돌림"""
    (Ib, Il), ((mb, cb), (ml, cl)) = inertia(), parts_mass()[0]
    s = Sim(0.0, 0.0)
    lb, lr, vb, vl, caught, got = s.lb, s.lr, 0.0, 0.0, False, []
    ease = (lambda x: x) if slam else (lambda x: x * x * (3 - 2 * x))
    N = int(round((1.6 if spin else beat) / dt))
    hb, hl = [lb] * 9, [lr] * 9
    for k in range(1 if spin else n):
        caught, th0 = None, s.th
        for i in range(1, N + 1):
            u = i / N
            if spin:
                t = i * dt
                th = min(t, 1.0) * 360.0 * spin + (0.0 if t < 1.3 else -(t - 1.3) / 0.3 * (PIT + 3.0))
            else:
                th = PIT * k + (TURN - (TURN + th0 - PIT * k) * (1 - ease(u / (2 / 3))) if u <= 2 / 3 else TURN - 11.0 * ease(min((u - 2 / 3) * 6, 1.0)))
            if caught is not None and th < s.th:
                th = s.th
            back, old, s.th = th < s.th, s.th, th
            g = mb * 9810.0
            vb += (-g * rot(cb, lb)[0] - math.copysign(mu * R_B * g, vb if vb else 1.0)) / Ib * dt / DEG
            want = min(max(lb + vb * dt, s.rest - LIM_B), s.rest)
            if want in (s.rest, s.rest - LIM_B):
                vb = 0.0
            if s.hit(want):
                if back and all(s.hit(want - q) for q in (0.05, 0.1, 0.2, 0.4)):
                    s.th, caught, want = old, old, lb
                else:
                    while s.hit(want) and want > s.rest - LIM_B - 1.0:
                        want -= 0.01
                    vb = min(vb, 0.0) if want >= lb else (want - hb[-8]) / (8 * dt)
            lb = want
            hb.append(lb)
            g = ml * 9810.0
            vl += (-g * rot(cl, lr)[0] + math.copysign(mu * R_L * g, -vl if vl else 1.0)) / Il * dt / DEG
            want, low = min(lr + vl * dt, LIM_L), s.roll()
            if want <= low:
                want, vl = low, max((low - hl[-8]) / (8 * dt), 0.0)
            elif want == LIM_L:
                vl = 0.0
            lr = want
            hl.append(lr)
        got.append(None if caught is None else caught - PIT * (round((caught + 0.95) / PIT) if spin else k + 1))
    return got


def fast_table():
    return {(mu, sl): fast_sim(mu, sl) for mu in (0.2, 0.5, 0.77) for sl in (False, True)}


def spin_table():
    return {(mu, v): fast_sim(mu, True, spin=v) for mu in (0.2, 0.5) for v in (0.5, 1.0, 2.0)}


# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
def _fem(g, fixed, pt, F, b, h=0.1, near=1.0, thin=2 * SKIN):
    """평면 응력 유한 요소(네모 칸 h mm)로 윤곽 g 를 풀어 가장 큰 폰 미제스 응력. 닿는 점에서 near mm 안(눌린 자국)은 빼고, 둘레에서 1.6 mm(벽 4겹) 안쪽은 위아래 껍데기(thin)만 있다고 보고, 계단 가장자리가 튀지 않게 0.5 mm 네모 안에서 고르게 함"""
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
    Ke = sum(B(s, t).T @ D @ B(s, t) for s in (-gp, gp) for t in (-gp, gp)) * h * h / 4
    jj, ii = np.nonzero(on)
    th = np.where(shapely.contains_xy(g.buffer(-WALL), XX, YY), thin, b)[jj, ii]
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
    dg = np.maximum(np.bincount(dof.ravel(), np.outer(th, np.diag(Ke)).ravel(), N), 1e-9)
    u, r = np.zeros(N), f.copy()
    p = r / dg
    rz, r0 = r @ p, math.sqrt(f @ f)
    while math.sqrt(r @ r) > 1e-6 * r0:                                       # 켤레 기울기법
        q = np.bincount(dof.ravel(), (((p * fr)[dof] @ Ke) * th[:, None]).ravel(), N) * fr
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


def _wr(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return _wr(2 * r, 2 * b)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


def slab(w, t, tw=WALL, ts=SKIN):
    wi, ti = max(w - 2 * tw, 0.0), max(t - 2 * ts, 0.0)
    return (w * t ** 3 - wi * ti ** 3) / (6 * t)


def drilled(r, b):
    """가로 꼬치 구멍이 지나는 높이의 단면 계수(약한 쪽)"""
    q = circ(r).difference(circ(b)).difference(box(-99, -K.FIT_D / 2, 99, K.FIT_D / 2))
    if r - b > 2 * WALL:
        q = q.difference(q.buffer(-WALL))
    c = [zmod_axis(q, a) for a in (0.0, 90.0)]
    return min(c), q.area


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


def shell_z(g, c, a, r=14.0):
    """세운 벽 g 의 밑동에서 점 c 둘레 r mm 만 버틴다고 볼 때, a 도 쪽으로 밀리는 단면 계수(벽 4겹만)"""
    q = g.intersection(circ(r, c))
    return zmod_axis(affinity.translate(q.difference(q.buffer(-WALL)), -c[0], -c[1]), 90.0 - a)


def plate(M, F, a, b, t):
    """안쪽 반지름 b 에 붙고 바깥 a 에 붙은 고리판에 돌림힘 M 과 당기는 힘 F 가 걸릴 때 안쪽 가장자리의 응력"""
    L = a - b
    m, v = 6 * a / L ** 2 - 2 / L, 12 * a / L ** 3 - 6 / L ** 2
    return 6 * (M / (math.pi * b * (v * b + m)) * m + F / (2 * math.pi * b) * L / 2) / t ** 2


@lru_cache(None)
def bar_bend(fc):
    """걸린 핀이 막대 끝을 fc 로 밀 때 막대를 0.5 mm 마다 자른 단면의 가장 큰 응력(얇은 층 5.1 mm 만, 턱이 받치는 힘까지)"""
    _, q, f, _, arm, _ = catch()
    g, top, xs = put(bar_plan(), rest_ang(), PR), 0.0, (STOP_X[0] + 5.0)
    Nq = fc * arm / (PR[0] - xs)
    for x in np.arange(q[0] + 4.0, PR[0] - HUB_B, 0.5):
        y0, y1 = g.intersection(LineString([(x, -99), (x, 199)])).bounds[1::2]
        yc, h = (y0 + y1) / 2, y1 - y0
        M = fc * _x((q[0] - x, q[1] - yc), f) + (Nq * (x - xs) * -1.0 if x > xs else 0.0)
        top = max(top, abs(M) / slab(MZ1 - MZ0, h, SKIN, WALL) + fc / (2 * SKIN * h + 2 * WALL * (MZ1 - MZ0 - 2 * SKIN)))
    return top, Nq


def post_pull(pts, rb, rp, bore, az):
    """멈추개의 점 pts(받침점에서)를 앞으로 50 뉴턴으로 당길 때: 딱딱한 받침 둘레가 뒤로는 둥근 받침(누르는 쪽만), 앞으로는 az 도로 놓인 가로 꼬치의 양쪽(누르는 쪽만)에 기댐.
    돌려줌 (꼬치 한쪽이 받는 가장 큰 힘, 꼬치 구멍 자리에서 기둥의 가장 큰 응력: 당김과 양쪽이 고르지 않아 생기는 굽힘)"""
    z, area = drilled(rp, bore)
    a, rs = np.arange(120) * math.pi / 60, np.linspace(rp + 0.5, rb - 0.2, 6)
    heel = np.array([(r * math.cos(q), r * math.sin(q)) for r in rs for q in a])
    pin = np.array([pol(s * r, az) for s in (1, -1) for r in np.linspace(rp + 0.2, rp + 2.6, 4)])
    A, k = np.column_stack([np.ones(len(heel) + 8), np.vstack([heel, pin])]), np.concatenate([np.full(len(heel), 4e4 / len(heel)), np.full(8, 1500.0)])
    sg, top, st_ = np.concatenate([-np.ones(len(heel)), np.ones(8)]), 0.0, 0.0
    for p in pts:
        on = np.ones(len(k), bool)
        for _ in range(200):
            u = np.linalg.solve((A[on] * k[on][:, None]).T @ A[on] + 1e-9 * np.eye(3), HOLD * np.array([1.0, *p]))
            new = sg * (A @ u) > 0
            if (new == on).all():
                break
            on = new
        r = np.maximum(k * (A @ u), 0.0)[len(heel):]
        r1, r2 = r[:4].sum(), r[4:].sum()
        top, st_ = max(top, r1, r2), max(st_, (r1 + r2) / area + abs(r1 - r2) * (rp + 1.0) / z)
    return float(top), float(st_)


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    fc = max(catch_force(m, HOLD * DISK_R) for m in (0.0, 0.2, 0.3, 0.5))
    ld = loads()
    _, q, f, *_ = catch()
    ql, fl = rot((q[0] - PR[0], q[1] - PR[1]), -rest_ang()), rot(f, -rest_ang())
    inn = (ql[0] + 0.3 * fl[0], ql[1] + 0.3 * fl[1])
    tip = _fem(bar_plan().intersection(box(-60, -20, -30, 20)), lambda x, y: x > -31.0, inn, (fc * fl[0], fc * fl[1]), MZ1 - MZ0)
    bend, nq = bar_bend(fc)
    cut = big(affinity.rotate(grille_plan().difference(pins_plan(K.FIT_D / 2)), -A0, origin=(0, 0)).intersection(sector(60.0, -1.5 * PIT, 1.5 * PIT)))      # 살 셋과 그 바깥 고리
    rib = _fem(cut, lambda x, y: np.hypot(x, y) < FLANGE - 0.5, (RING, K.FIT_D / 2 + 0.3), (0.0, fc), FZ1 - FZ0, 0.2)      # 핀이 헐거워 앞판 하나가 힘을 다 받을 때
    Lb, Ll = math.hypot(*HEAVY[0]) + 3.0, math.hypot(*QL) + COIN_B + 2.4                      # 손이 거는 가장 먼 자리
    rb, rl = (HUB_B + RLB) / 2, (HUB_L + RLL) / 2
    sb, sl = HOLD * Lb / rb, HOLD * Ll / rl                                                  # 끝까지 들고 더 밀 때 막이가 받는 힘
    nd = nq + HOLD * Lb / (PR[0] - STOP_X[0] - 5.0)                                          # 막대를 턱으로 내리누르면서 바퀴를 거꾸로
    bl = (STOP_X[0] + 5.0, 14.0)
    ab = LUG_B[0] - LIM_B + rest_ang()
    cb, cl = pol(rb + 1.0, ab - 12.0, PR), pol(rl + 1.0, LUG_L[1] + LIM_L + 12.0)
    zp, zw = (MZ0 + MZ1) / 2, HTOP - Z_BASE
    wn = max(HOLD * (DISK_R + SEAT) / (SEAT + PW_R) * 2, HOLD * 2)
    dw = drilled(PW_R, BORE_W)
    pb, pl = 2 * HOLD * (Lb + HUB_B) / (HUB_B + PB_R), 2 * HOLD * (Ll + HUB_L) / (HUB_L + PL_R)
    lift = [rot((QL[0] + dx, QL[1] + dy), a) for a in (0.0, LIM_L) for dx, dy in ((0.0, 0.0), (14.8, 0.0), (-14.8, 0.0), (0.0, 14.8), (10.5, 10.5))]
    pb2, eb = post_pull([rot(q, rest_ang() - a) for a in (0.0, LIM_B) for q in (*HEAVY, BAR_END, (0.0, RLB))], HUB_B, PB_R, BORE_B, XA_P)
    pl2, el = post_pull(lift, HUB_L, PL_R, BORE_L, XA_L)
    pb2, pl2 = max(pb2, pb / 2), max(pl2, pl / 2)
    roll = HOLD * Ll / 38.0                                                                  # 레버를 손으로 눌러 놓고 바퀴를 돌릴 때 롤러가 받는 힘
    return [
        ("막대 폴의 끝(바퀴를 거꾸로, 유한 요소)", tip, LIM_P),
        ("막대 폴 몸통(바퀴를 거꾸로)", bend, LIM_P),
        ("막대 폴 뿌리(왼쪽 끝을 앞으로)", HOLD * (Lb - HUB_M) / slab(30.0, BZ2 - MZ0), LIM_P),
        ("롤러 레버 뿌리(동전 통을 앞으로)", HOLD * (Ll - HUB_N) / slab(36.0, MZ2 - MZ0), LIM_P),
        ("롤러 핀(레버를 누른 채 바퀴를 돌림)", kt * roll * (RZ1 - RZ0 + 0.2) / 2 / _wr(2 * STUB), LIM_X),
        ("핀 꼬치(바퀴를 거꾸로)", fc * (FZ0 - DZ1 + 2.0) / 4 / skw, LIM_SK),
        ("핀 꼬치(헐거워 앞판 하나로만 버틸 때)", fc * (FZ0 - (MZ0 + MZ1) / 2) / skw, LIM_SK),
        ("앞 창살판의 핀 둘레(바퀴를 거꾸로, 앞판 하나로만, 유한 요소)", rib, LIM_P),
        ("앞 창살판의 살(테를 앞으로, 살 하나로만)", HOLD * (DISK_R - RING) / slab(2 * PAD_R - K.FIT_D, FZ1 - FZ0, 99.0), LIM_P),
        ("앞 창살판의 바깥 고리(테를 안으로)", HOLD * (math.pi * (DISK_R + OUTER) / NT - SPOKE) / 8 / ((FZ1 - FZ0) * (DISK_R - OUTER) ** 2 / 6), LIM_P),
        ("바퀴 기둥 뿌리(손잡이 끝을 옆으로)", kt * HOLD * zw / tube(PW_R, BORE_W), LIM_X),
        ("바퀴 기둥 뿌리(바퀴를 거꾸로)", kt * (HOLD * (FZ1 - Z_BASE) + fc * (zp - Z_BASE)) / tube(PW_R, BORE_W), LIM_X),
        ("바퀴 기둥의 가로 꼬치 구멍 자리(테를 앞으로)", wn / 2 / dw[1] + wn / 2 * PW_R / dw[0], LIM_X),
        ("바퀴 축 꼬치(테를 앞으로)", wn / 2 * 1.5 / skw, LIM_SK),
        ("막대 축 꼬치(왼쪽 끝을 앞으로)", pb2 * 1.5 / skw, LIM_SK),
        ("레버 축 꼬치(동전 통을 앞으로)", pl2 * 1.5 / skw, LIM_SK),
        ("막대 기둥의 가로 꼬치 구멍 자리", max(eb, pb / 2 / drilled(PB_R, BORE_B)[1] + pb / 2 * PB_R / drilled(PB_R, BORE_B)[0]), LIM_X),
        ("레버 기둥의 가로 꼬치 구멍 자리", max(el, pl / 2 / drilled(PL_R, BORE_L)[1] + pl / 2 * PL_R / drilled(PL_R, BORE_L)[0]), LIM_X),
        ("막대 기둥 뿌리(걸린 채, 또는 끝까지 들고 더 밂)", kt * max(fc + nd, sb + HOLD) * ((MZ0 + BZ2) / 2 - MZ0 + AXP) / tube(PB_R, BORE_B), LIM_X),
        ("레버 기둥 뿌리(끝까지 들고 더 밂)", kt * ((sl + HOLD) * ((MZ0 + MZ1) / 2 - MZ0 + AXP) + HOLD * (TOP_Q - MZ2) / 2) / tube(PL_R, BORE_L), LIM_X),
        ("받침 턱의 뿌리(막대를 누르며 바퀴를 거꾸로)", kt * nd * ((MZ0 + BZ2) / 2 - PAD_T) / shell_z(stop_plan(), bl, 90.0), LIM_X),
        ("막대 막이의 뿌리(끝까지 들고 더 밂)", kt * sb * ((MZ0 + MZ1) / 2 - PAD_T) / shell_z(stop_plan(), cb, ab + 90.0), LIM_X),
        ("레버 막이의 뿌리(끝까지 들고 더 밂)", kt * sl * ((MZ0 + MZ1) / 2 - PAD_T) / shell_z(lim_l(), cl, LUG_L[1] + LIM_L + 90.0), LIM_X),
        ("받침판의 얇은 둘레(손잡이 끝을 옆으로)", plate(HOLD * HTOP, HOLD, DISK_R + 1.2, SEAT, Z_DISH), LIM_P),
    ]


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 손잡이 끝, 바퀴 테(24곳), 동전 통 끝, 막대 끝에 걸릴 때 받침판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([(K.hole(h)[0] - OW[0], K.hole(h)[1] - OW[1]) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    at = lambda p, a, c: (c[0] + rot(p, a)[0], c[1] + rot(p, a)[1])           # noqa: E731
    pts = {"손잡이 끝": [(*pol(KN, 45.0 * k), HTOP) for k in range(8)], "바퀴 테": [(*pol(DISK_R, 15.0 * k), FZ1) for k in range(24)],
           "동전 통 끝": [(*at((QL[0] + dx, QL[1] + dy), a, PL), TOP_Q) for a in (0.0, LIM_L) for dx, dy in ((0, 0), (0, 14.8), (-14.8, 0), (14.8, 0))],
           "막대 끝": [(*at(HEAVY[0], a, PR), BZ4) for a in (rest_ang(), rest_ang() - LIM_B)]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([(p[0], p[1], p[2])]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


# ═════════════════ 입체로 확인 ═════════════════
S0 = (0.0, rest_ang(), Sim(0.0, 0.0).lr)          # 조립할 때, 그리고 걸려 있을 때의 자세(롤러가 홈에, 막대가 턱에)
AXES = ("바퀴 축 꼬치", "레버 축 꼬치", "막대 축 꼬치")


@lru_cache(None)
def fall_at():
    """막대가 핀 뒤로 툭 떨어지는 바퀴 각"""
    c, n, *_ = cycle()
    return next(b[0] - PIT for a, b in zip(c[:n], c[1:n]) if b[0] > PIT + 20.0 and b[1] - a[1] > 2.0)


def poses(k=24):
    c, n, *_ = cycle()
    return list(c[::k]) + [c[n - 1], c[-1], S0]


def lifted():
    """손으로 끝까지 든 자세"""
    return [(0.0, rest_ang() - LIM_B + 0.02, S0[2]), (0.0, S0[1], LIM_L - 0.02), (16.0, rest_ang() - LIM_B + 0.02, LIM_L - 0.02)]


def all_solids(s):
    return {**statics(), **movers(s)}


def _over(part, of=2):
    """모든 부품·꼬치·동전·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수)"""
    st, worst, who = statics(), 0.0, ""
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b]) if {a, b} != {"뒤판", "바닥판"} else 0.0
            if v > worst:
                worst, who = v, f"{a}~{b}"
    ps = (poses() + lifted())[part::of]
    for s in ps:
        m = movers(s)
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(바퀴 {s[0]:.1f}도)"
    return worst, who, len(ps)


def over_0():
    return _over(0)


def over_1():
    return _over(1)


@lru_cache(None)
def solid_catch():
    """걸린 자세를 입체로: (겹침, 바퀴만 0.6도 더 되돌리면 핀과 막대가 겹치는 부피, 막대를 턱에서 1도 더 내리면 턱과 겹치는 부피, 막이 자리에서 1도 더 들면 겹치는 부피(막대, 레버))"""
    s = Sim(0.0, 6.0)
    s.go(-9.0, 0.01)
    p, m, b = (s.th, s.lb, s.lr), movers((s.th, s.lb, s.lr)), statics()["받침판"]
    g = hit(m["막대 폴"], m["핀 꼬치"])
    return g, hit(m["막대 폴"], movers((p[0] - 0.6, p[1], p[2]))["핀 꼬치"]), hit(movers((0.0, rest_ang() + 1.0, 0.0))["막대 폴"], b), hit(movers((0.0, rest_ang() - LIM_B - 1.0, 0.0))["막대 폴"], b), hit(movers((0.0, 0.0, LIM_L + 1.0))["롤러 레버"], b)


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


@lru_cache(None)
def keep_report():
    """앞으로 당길 때 부품마다 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)"""
    st, out = statics(), {}
    for s in (S0, poses()[7], cycle()[0][cycle()[1] - 1]):
        d = movers(s)
        for nm, oth in (("뒤 원판", [d["앞 창살판"]]), ("앞 창살판", [st["바퀴 축 꼬치"]]), ("막대 폴", [st["막대 축 꼬치"]]), ("롤러 레버", [st["레버 축 꼬치"]]), ("롤러", [d["앞 창살판"]]), ("동전", [d["동전 꼬치"]])):
            z, v = _first(d[nm], oth)
            a, b = out.get(nm, (0.0, 1e9))
            out[nm] = (max(a, z), min(b, v))
    for nm in AXES:
        out[nm] = _first(st[nm], [st["받침판"]])
    out["동전 꼬치"] = _first(movers(S0)["동전 꼬치"], [movers(S0)["롤러 레버"]])
    return out


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


TILT = {"바퀴": min(2 * CLR / (BEAR - DZ0), 2 * AX / (SEAT + PW_R)) / DEG, "막대 폴": min(2 * CLR / (BZ2 - MZ0), 2 * AXP / (HUB_B + PB_R)) / DEG, "롤러 레버": min(2 * CLR / (MZ3 - MZ0), 2 * AXP / (HUB_L + PL_R)) / DEG}


@lru_cache(None)
def tilt_gaps():
    """바퀴와 두 멈추개를 틈만큼 여덟 방향으로 함께 기울였을 때 서로, 그리고 이웃과의 가장 가까운 거리와 짝(늘 맞닿는 자리는 뺌). 이미 찾은 거리보다 먼 짝은 거리를 끝까지 안 잼"""
    st, best = statics(), (9e9, "")
    rim = st["받침판"] - _cyl(SEAT + 1.0, 0.0, 70.0, *OW) - _cyl(HUB_L + 0.3, 0.0, 70.0, *OL) - _cyl(HUB_B + 0.3, 0.0, 70.0, *OB)
    for s in (S0, poses()[5], poses()[10]):
        d = movers(s)
        disc = (d["뒤 원판"] + d["앞 창살판"].trim_by_plane((0.0, 0.0, -1.0), -FZ1 - 1.0)).simplify(0.01)      # 두 멈추개 옆에 오는 곳만(손잡이는 아래 finger_gap 이 봄)
        d = {k: m.simplify(0.01) for k, m in d.items()}
        wheel = {az: tilt_solid(disc, TILT["바퀴"], az, (*OW, (DZ0 + BEAR) / 2)) for az in range(0, 360, 45)}
        for az, w in wheel.items():
            v = float(w.min_gap(rim, min(6.0, best[0] + 1e-3)))
            best = min(best, (v, "바퀴~받침판"))
        for nm, c in (("막대 폴", (*OB, (MZ0 + BZ2) / 2)), ("롤러 레버", (*OL, (MZ0 + MZ3) / 2))):
            for az in range(0, 360, 45):
                t = tilt_solid(d[nm] + d["롤러"] if nm == "롤러 레버" else d[nm], TILT[nm], az, c)
                for w in wheel.values():
                    v = float(t.min_gap(w, min(6.0, best[0] + 1e-3)))
                    best = min(best, (v, nm + "~바퀴"))
                for k in ("뒤판", "바퀴 축 꼬치", "막대 축 꼬치" if nm == "롤러 레버" else "레버 축 꼬치"):
                    best = min(best, (float(t.min_gap(st[k], min(6.0, best[0] + 1e-3))), f"{nm}~{k}"))
    return best


@lru_cache(None)
def room():
    """같은 높이에서 서로 스치는 짝의 옆 틈(한 박자의 최소): 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    out, disk, sp = {}, circ(DISK_R, n=256), circ(SPACER, n=256)
    put_ = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), float(v)))   # noqa: E731
    ll = affinity.translate(lim_l(), *PL)
    put_("바퀴와 받침 턱", disk.distance(stop_plan()))
    put_("바퀴와 레버 막이", disk.distance(ll))
    put_("바퀴와 레버 받침 둘레", disk.distance(circ(HUB_L, PL, 256)))
    for th, lb, lr in poses(12):
        pins = pins_plan(SKR)
        pins = affinity.rotate(pins, th, origin=(0, 0))
        bar, lev = put(bar_plan(), lb, PR), put(lever_full(), lr, PL)
        rol = circ(R_ROLL, _r(lr))
        put_("막대의 두꺼운 곳과 앞 창살판", put(bar_thick(), lb, PR).distance(disk))
        put_("레버의 두꺼운 곳과 앞 창살판", put(lever_thick(), lr, PL).distance(disk))
        put_("레버와 핀", lev.distance(pins))
        put_("막대와 가운데 통", bar.distance(sp))
        put_("롤러와 가운데 통", rol.distance(sp))
        put_("막대와 롤러", bar.distance(rol.union(lev)))
    return out


def _r(lr):
    a = rot(AXLE, lr)
    return PL[0] + a[0], PL[1] + a[1]


GROUP_AT = {"fix": (0.0, 0.0), "W": OW, "B": OB, "L": OL}


@lru_cache(None)
def _part_cuts(k, z):
    """무리 k 의 입체마다 높이 z 에서 자른 면(제 좌표). 자세마다 다시 자르지 않고 돌려 씀"""
    more = [m for n, m in statics().items() if n == "뒤판" or n.startswith("받침판 꼬치")] if k == "fix" else []
    return [K.D.man_slice(m, z) for m in _group(k) + more if m.bounding_box()[2] <= z <= m.bounding_box()[5]]


@lru_cache(None)
def reach():
    """실제 입체에 지름 7.5 공(눌린 가는 손가락 끝. 더 굵은 손가락은 이 공이 간 데까지만 감)을 바깥에서 굴려 넣어 봄(n220 의 셈): 핀이 막대와 롤러에 닿는 자리에 공이 다가간 가장 가까운 거리와 본 자리 수"""
    r, dz, near, n = 3.75, 0.75, 99.0, 0
    for s in [S0] + poses(90)[:-1]:
        for _, q, _ in touch(s):
            p = _w(q)
            win = Point(p).buffer(34.0)
            d = {"fix": 0.0, "W": s[0], "B": s[1], "L": s[2]}
            zc = np.array(sorted({*np.arange(-0.75, HTOP - 20.0, dz)} | {0.01, -0.01, DZ1 - 0.01, DZ1 + 0.01, FZ0 + 0.01, FZ0 - 0.01, FZ1 - 0.01, MZ0 + 0.01, MZ1 - 0.01}))
            lay = [unary_union([put(g, a, GROUP_AT[k]).intersection(win) for k, a in d.items() for g in _part_cuts(k, float(z))]).buffer(0).simplify(0.02) for z in zc]
            lay = [Point(p).buffer(200.0) if z < 0 else g for z, g in zip(zc, lay)]
            free = []
            for a, z in enumerate(zc):
                fat = unary_union([lay[b].buffer(math.sqrt(max((r - 0.03) ** 2 - (zc[b] - z) ** 2, 0.0)), 8) for b in range(len(zc)) if abs(zc[b] - z) < r - 0.03 and not lay[b].is_empty])
                g = win.difference(fat)
                free.append([h for h in getattr(g, "geoms", [g]) if not h.is_empty and h.area > 1e-4])
            edge = win.boundary
            go = [(a, b) for a, x in enumerate(free) for b, g in enumerate(x) if a == len(zc) - 1 or g.intersects(edge)]
            got = set(go)
            while go:
                a, b = go.pop()
                for a2 in (a - 1, a + 1):
                    for b2, g in enumerate(free[a2]) if 0 <= a2 < len(zc) else ():
                        if (a2, b2) not in got and g.intersects(free[a][b]):
                            got.add((a2, b2))
                            go.append((a2, b2))
            for a, b in got:
                h = max(MZ0 - zc[a], zc[a] - MZ1, 0.0)
                near = min(near, math.hypot(free[a][b].distance(Point(p)), h) - r)
            n += 1
    return near, n


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 (롤러가 핀에 닿는 자리, 막대가 핀에 닿는 자리) 둘레 6 mm 원이 앞 창살판의 살에 안 가린 몫: 걸려 있을 때와 한 박자 평균. 핀 앞 끝은 창살판의 구멍으로 보임"""
    g = grille_plan().difference(pins_plan(SKR))
    out = {"L": [], "B": []}
    for s in [(catch()[0], rest_ang(), S0[2])] + poses(36):
        t = touch(s)
        q = affinity.rotate(g, s[0], origin=(0, 0))
        for k in out:
            v = [1 - q.intersection(Point(p).buffer(6.0)).area / Point(p).buffer(6.0).area for w, p, _ in t if w == k]
            if v:
                out[k].append(min(v))
    return tuple((v[0], sum(v) / len(v)) for v in out.values())


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리"""
    best, who = 99.0, ""
    cut = lambda k, m: (m - _cyl(CUP, 20.0, 70.0, *OW) if k == "받침판" else m).simplify(0.01)      # noqa: E731  (바퀴 기둥의 앞 끝은 손잡이 속에 있어 뺌)
    fz = [_cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN + FING_D / 2, a, OW), 32) for a in range(0, 360, 15)]
    for ms in [{k: cut(k, m) for k, m in statics().items() if k != "바퀴 축 꼬치"}] + [{k: cut(k, m) for k, m in movers(s).items() if k != "앞 창살판"} for s in poses(60)]:
        for f, (k, m) in itertools.product(fz, ms.items()):
            if _bb_hit(f, m, best):                                            # 둘레 상자끼리 이미 더 먼 짝은 건너뜀
                g = float(f.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who


FING_L, FING_NEED = 15.0, 13.2                    # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리


@lru_cache(None)
def assembly_path():
    """조립 순서대로 1 mm 씩 옮겨 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(S0), []
    cur, fw = [st["뒤판"], st["바닥판"]], (0.0, 0.0, 1.0)
    todo = [("받침판", st["받침판"], fw, 30)] + [(f"받침판 꼬치 {h}", st[f"받침판 꼬치 {h}"], fw, 20) for h in H_B]
    todo += [("뒤 원판", mv["뒤 원판"], fw, 60), ("핀 꼬치", mv["핀 꼬치"], fw, 30), ("롤러 레버와 롤러", mv["롤러 레버"] + mv["롤러"], fw, 40), ("막대 폴", mv["막대 폴"], fw, 40)]
    todo += [(k, st[k], (*pol(1.0, a), 0.0), 60) for k, a in zip(AXES[1:], (XA_L, XA_P))] + [("앞 창살판", mv["앞 창살판"], fw, 60), (AXES[0], st[AXES[0]], (1.0, 0.0, 0.0), 60), ("동전", mv["동전"], fw, 40)]
    a = (XA_Q + S0[2]) * DEG
    todo.append(("동전 꼬치", mv["동전 꼬치"], (math.cos(a), math.sin(a), 0.0), 50))
    for nm, m, d, L in todo:
        out.append((nm, max(hit(m.translate(tuple(t * x for x in d)), o) for t in range(L + 1) for o in cur)))
        cur.append(m)
    return out


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
back_make = lru_cache(None)(lambda: _flat(back_local()))
front_make = lru_cache(None)(lambda: _flat(front_local()))
bar_make = lru_cache(None)(lambda: _flat(bar_local()))
lever_make = lru_cache(None)(lambda: _flat(lever_local()))
roller_make = lru_cache(None)(lambda: _flat(roller_local()))

PARTS = [
    dict(file="233-base.stl", label="받침판(세 기둥과 막대 받침 턱, 두 막이가 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="233-back.stl", label="뒤 원판(가운데 통이 한 몸)", count=1, make=back_make, pose="평평한 뒷면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="233-front.stl", label="앞 창살판(손잡이가 한 몸)", count=1, make=front_make, pose="창살이 있는 면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="233-lever.stl", label="롤러 레버(동전 통이 한 몸)", count=1, make=lever_make, pose="평평한 뒷면을 바닥에 놓고 동전 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="233-roller.stl", label="롤러", count=1, make=roller_make, pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="233-bar.stl", label="막대 폴", count=1, make=bar_make, pose="평평한 뒷면을 바닥에 놓고 두꺼운 덩이가 위로 오게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_Q, count=1, use="동전 막이 꼬치(동전 통을 가로질러 동전이 못 나오게 막아요)", at=["동전 통"]),
    dict(len=SK_X, count=1, use="바퀴 축 꼬치(손잡이 속에서 바퀴 기둥을 가로질러요)", at=["바퀴 기둥"]),
    dict(len=SK_Y, count=2, use="멈추개 축 꼬치(두 멈추개의 기둥을 가로질러요)", at=["왼쪽 기둥", "오른쪽 기둥"]),
    dict(len=PIN_L, count=NT, use="핀 꼬치(랜턴 바퀴의 핀이 돼요)", at=["뒤 원판"] * NT),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = [("100원 동전", f"{NCOIN}개")]


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
BACK_DEG = 7                                      # 막대가 떨어진 뒤 되돌아가 걸릴 때까지 바퀴가 헛도는 각(검사에서 입체로 잼)

GUIDE = dict(
    principle="두 원판 사이에 둥근 핀을 빙 둘러 꽂은 바퀴를 랜턴 바퀴라고 해요. 옛날 등불(랜턴)의 창살을 닮았어요. 이 바퀴에 서로 다른 멈추개 두 개를 달았어요. "
              "왼쪽은 롤러 멈추개예요. 롤러는 구르는 동그란 바퀴예요. 롤러가 두 핀 사이의 홈에 내려앉아 바퀴의 자리를 잡아요. 양쪽 다 잡지만 손으로 세게 돌리면 핀을 타고 넘어가요. "
              "오른쪽은 막대 폴이에요. 폴은 한쪽으로만 돌게 하는 걸쇠예요. 시계 반대 방향으로 돌리면 핀이 막대를 밀어 올리고 지나가요. 핀이 다 지나가면 막대가 제 무게로 툭 떨어져요. "
              "시계 방향으로 돌리면 막대의 끝에 핀이 걸려요. 아무리 돌려도 더는 안 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 100원 동전 {NCOIN}개도 준비해요.",
        f"받침판을 뒤판 앞에 대요. 세 기둥이 앞을 봐야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"뒤판을 책상에 눕혀요. 뒤 원판을 가운데 기둥에 끼워요. 통이 앞을 봐야 해요. {PIN_L} mm 꼬치 {NT}개를 원판의 구멍에 하나씩 끝까지 꽂아요. 이 꼬치들이 바퀴의 핀이에요.",
        "롤러를 롤러 레버의 짧은 핀에 끼워요. 레버의 큰 구멍을 왼쪽 기둥에 끼워요. 이때 원판을 살살 돌려서 롤러가 위쪽 두 핀 사이로 들어가게 해요.",
        f"막대 폴을 오른쪽 기둥에 끼워요. 뾰족한 끝이 두 핀 사이로 들어가고, 막대가 아래의 받침 턱에 얹혀야 해요. {SK_Y} mm 꼬치 두 개를 두 기둥의 옆 구멍에 하나씩 밀어 넣어요. 오른쪽 기둥은 위에서, 왼쪽 기둥은 왼쪽 위에서 비스듬히 넣어요. 양쪽으로 똑같이 나오게 해요.",
        f"앞 창살판의 작은 구멍 {NT}개를 핀에 맞춰요. 뒤 원판의 통에 닿을 때까지 고르게 눌러요. {SK_X} mm 꼬치를 손잡이 옆의 홈으로 넣어 가운데 기둥의 구멍에 끼워요. 양쪽으로 똑같이 나오게 해요. 이제 바퀴가 못 빠져요.",
        f"동전 {NCOIN}개를 동전 통에 넣어요. {SK_Q} mm 꼬치를 통의 옆 구멍에 밀어 넣어 동전을 막아요. 양쪽으로 똑같이 나오게 해요. 뒤판을 다시 세워요. 막대를 손으로 살짝 들었다 놓아 보세요. 제 무게로 툭 떨어지면 잘 된 거예요.",
        "손잡이를 시계 반대 방향으로 천천히 돌려요. 롤러가 핀 하나를 넘고, 막대가 들렸다가 툭 떨어져요. "
        f"이제 손을 놓아 보세요. 롤러가 다음 홈에 앉으면서 바퀴를 되돌려요. 뻑뻑해서 안 돌아가면 손으로 조금 되돌려 주세요. 홈 가까이 오면 롤러가 마저 끌어요. 손잡이를 거꾸로 더 돌리면 막대 끝에 핀이 걸려 딱 멈춰요. 툭 떨어진 자리에서 {BACK_DEG}도쯤 되돌아간 자리예요. 멈춘 바퀴를 더 세게 비틀지 않아요. 두 원판 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["막대 폴을 손으로 들고 손잡이를 거꾸로 돌려 보세요. 롤러만 있을 때 바퀴는 어떻게 되나요?",
         "막대 폴은 핀이 얼마나 더 지나가야 떨어지나요? 툭 소리가 날 때와 바퀴가 딱 멈출 때 핀의 자리를 견주어 보세요."],
    simplify=[
        "핀 14개와 핀이 놓인 원의 크기, 세 축의 자리, 막대 폴의 끝 모양과 밑면은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 핀 하나가 25.7도인 것도 같아요.",
        f"모델의 바퀴는 원판이 하나이고 핀이 앞으로 솟아 있어요. 여기서는 앞에 창살판을 더해 핀의 양 끝을 붙들었어요. 핀이 잘 안 부러지고, 핀과 멈추개 사이에 손가락이 못 들어가요. 창으로는 걸리는 모습이 보여요. 원판의 반지름은 {DISK0:.1f} mm에서 {DISK_R:.1f} mm로 조금 키웠어요. 창을 넓히려는 것이에요.",
        f"핀은 꼬치로 했어요. 모델의 핀보다 가늘어서 막대가 들리는 각이 13.1도에서 11.7도로 조금 줄었어요. 막대가 떨어지는 때도 33.8도에서 32.3도로 조금 빨라졌어요.",
        f"롤러의 반지름을 {ROLL0:g} mm에서 {R_ROLL:g} mm로 키웠어요. 작은 롤러는 뻑뻑할 때 핀 앞에서 걸려 못 넘을 수 있어요. 큰 롤러는 핀을 부드럽게 넘어요. 그래서 레버가 들리는 각은 5.6도에서 3.6도로 줄었어요.",
        f"롤러 레버에 동전 통을 붙였어요. 플라스틱은 가벼워서 100원 동전 {NCOIN}개로 롤러를 눌러요. 막대 폴의 왼쪽도 두껍게 해서 제 무게로 잘 떨어지게 했어요. 모두 책에는 없어요.",
        "막대 폴 아래에 받침 턱을 두었어요. 모델에서는 막대가 아래 핀에 얹혀 있어요. 여기서는 턱이 막대를 받쳐요. 바퀴를 거꾸로 비틀면 막대가 아래로 세게 눌리는데, 그 힘을 가는 핀 대신 턱이 받아요.",
        f"막대 끝을 {TIP_BACK:g} mm 줄였어요. 롤러가 홈에 다 앉은 뒤에 막대가 걸리게 하려는 것이에요. 모델은 두 가지가 한꺼번에 돼요.",
        "두 멈추개의 기둥 옆에 막이를 세웠어요. 손으로 너무 높이 들지 못하게 해서 손가락이 끼는 것을 막아요. 책에는 없는 부품이에요.",
        "손잡이 속은 비웠어요. 바퀴가 가벼워야 롤러가 바퀴를 홈으로 끌 수 있어요.",
        "책의 그림에는 바퀴를 돌리는 것이 없어요. 모델은 크랭크(축에서 벗어난 손잡이)를 달았지만 여기서는 둥근 손잡이로 바꿨어요. 돌리는 손가락이 멈추개에 닿지 않아요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "핀과 막대에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "빠르게 이어 돌리면 막대가 떠서 툭 소리가 안 날 수 있어요. 멈추면 곧 다시 내려앉아 걸려요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in poses() + lifted() for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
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


def solid_pins():
    """만든 뒤 원판을 잘라 핀 구멍의 수와 놓인 반지름을 셈"""
    g = big(K.D.man_slice(back_local(), (PZ0 + 0.8 + DZ1) / 2))
    c = [Polygon(r).centroid for r in g.interiors if Polygon(r).area < 60.0]
    r = [math.hypot(p.x, p.y) for p in c]
    return len(c), min(r), max(r)


JOBS = ("pinch()", "pinch(0.3)", "pinch(-0.3)", "tilt_gaps()", "reach()", "finger_gap()", "stress_rows()", "rob_0()", "rob_1()", "over_0()", "over_1()", "assembly_path()", "locks()", "fast_table()", "spin_table()")


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로). 일꾼은 둘(MM507_JOBS 로 늘림)이고, 저마다 입체를 한 번만 만들어 되씀"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    todo, out, lock = list(JOBS), {}, threading.Lock()

    def work(_):
        with subprocess.Popen([sys.executable, os.path.abspath(__file__), "--serve"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, env=env) as q:
            while True:
                with lock:
                    j = todo.pop(0) if todo else None
                if j is None:
                    q.stdin.close()
                    return
                q.stdin.write((j + "\n").encode())
                q.stdin.flush()
                out[j] = pickle.load(q.stdout)                                # 일꾼이 멈추면 여기서 EOFError 로 드러남
    n = int(os.environ.get("MM507_JOBS") or 2)
    with ThreadPoolExecutor(n) as ex:
        list(ex.map(work, range(n)))
    return out


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, ok, t))                       # noqa: E731
    neg = lambda t: re.sub(r"(?<![\d~])-(?=\d)", "빼기 ", t)                   # noqa: E731
    x0, x1, y0, y1 = extent()
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        neg(f"받침판 꼬치 {'·'.join(H_B)}. 바퀴 축은 가로 {OW[0]:g}, 세로 {OW[1]:g}, 레버 받침점은 가로 {OL[0]:.2f}, 세로 {OL[1]:.2f}, 막대 받침점은 가로 {OB[0]:.2f}, 세로 {OB[1]:.2f} mm(모두 받침판의 기둥). 두 멈추개를 손으로 끝까지 들었을 때까지 가로 {x0:.1f} 에서 {x1:.1f}, 세로 {y0:.1f} 에서 {y1:.1f} mm(뒤판 {K.BOARD_X[0]:g} 에서 {K.BOARD_X[1]:g}, {K.BASE_TOP:g} 에서 {K.BOARD_Y[1]:g})"))
    c, n, a0, a1 = cycle()
    np_, ra, rb_ = solid_pins()
    ub, ul, fa = rest_ang() - min(s[1] for s in c), max(s[2] for s in c), fall_at()
    add("원본과 같은 모양과 움직임: 핀 14개, 한 박자에 25.71도, 롤러와 막대가 들렸다 내려앉음, 시계 쪽은 막대가 막음", np_ == NT and abs(ra - RING) < 0.05 and abs(rb_ - RING) < 0.05 and abs(PIT + a1 - a0 - PIT) < 1e-6 and n > 690 and abs(ub - LIFTB0) < 2.0 and abs(ul - LIFTR0) < 2.5 and abs(fa - FALL0) < 2.5 and -1.5 < a1 < 0.0,
        neg(f"만든 원판을 잘라 센 핀 구멍 {np_}개, 놓인 반지름 {ra:.2f}(원본 {RING:g}). 윤곽끼리 닿음을 0.05도마다 풀어, 앞으로 {TURN:.1f}도 돌렸다 되돌리면 홈에서 {a1:.2f}도 자리에서 막대에 걸림(원본 0도). 막대는 {ub:.1f}도(원본 {LIFTB0:.1f}), 레버는 {ul:.1f}도(원본 {LIFTR0:.1f}) 들리고 막대는 {fa:.1f}도에서 떨어짐(원본 {FALL0:g})"))
    rb = sorted(J["rob_0()"] + J["rob_1()"])
    add("뽑기 오차: 모든 윤곽이 한쪽으로 0.3 크거나 작고 축 사이가 0.3 어긋나도(0.2 와 겹친 것도) 한 박자에 꼭 한 칸, 걸린 핀이 막대를 턱 쪽으로 누름",
        all(abs(g0 - PIT) < 0.01 and abs(g1 - PIT) < 0.01 and f < PIT * 1.5 - 1.0 and q > 5.0 and ub_ < LIM_B - math.degrees(2 * max(e, 0.0) / HUB_B) and ul_ < LIM_L - 3.0 and abs(p) < PIT / 2 and abs(r) < PIT / 2 for e, d, p, r, g0, g1, f, q, ub_, ul_ in rb),
        "; ".join(neg(f"윤곽 {e:g}·축 {d:.1f}: 걸리는 자리 {p:.1f} 에서 {r:.1f}도, 한 박자 {g0:.2f}도, 막대가 떨어지는 각 {f:.1f}도까지, 끌어내리는 각 {q:.0f}도, 막대 {ub_:.1f}도 들림") for e, d, p, r, g0, g1, f, q, ub_, ul_ in rb) + ". 기둥 틈까지 여덟 방향으로 몰고 셈. 떨어지는 각은 다음 핀이 오기 전(한 칸 반보다 1도 앞)이면 됨")
    rm = room()
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, "한 박자에서 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    a, b, sc = J["over_0()"], J["over_1()"], solid_catch()
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(한 박자, 손으로 끝까지 든 자세), 흉내 계산과 입체가 맞음", vo <= TOL_V and sc[0] <= TOL_V and min(sc[1:]) > 0.3, f"{a[2] + b[2]}자세 모든 부품·꼬치·동전·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 걸린 자세에서 바퀴만 0.6도 더 되돌리면 핀과 막대가 {sc[1]:.1f}, 막대를 1도 더 내리면 받침 턱과 {sc[2]:.0f}, 막이에서 1도 더 들면 막대 {sc[3]:.0f}·레버 {sc[4]:.0f} 세제곱 mm 겹침(모두 닿아서 막힌다는 뜻)")
    tg, who = J["tilt_gaps()"]
    add("부품이 틈만큼 기울어도 이웃에 안 닿음(바퀴와 멈추개가 서로 나쁜 쪽으로 함께 기울 때까지)", tg > 0.2, f"여덟 방향씩 짝지어 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm(기우는 각 " + ", ".join(f"{k} {v:.2f}" for k, v in TILT.items()) + "도)")
    kp = keep_report()
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= (RZ1 - RZ0 - 1.0 if k == "롤러" else 1.0) for k, v in kp.items()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {a:.2f} mm·{b:.1f} 세제곱 mm" for k, (a, b) in kp.items()) + f". 롤러는 짧은 핀에 {RZ1 - RZ0:.1f} mm 끼워져 있어 그만큼 밀리기 전에 앞 창살판이 막음. 핀 꼬치는 두 판의 꼭 맞는 구멍이 붙듦")
    lk = J["locks()"]
    add(f"안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝을 비스듬히 밀어도, 롤러가 안 구르고 미끄러져도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 크거나 작을 때와 축이 0.4 밀렸을 때까지의 최솟값")
    ct = catch()
    add("시계 쪽은 완전히 막음: 걸린 핀이 막대를 턱 쪽으로 끌어내림(마찰이 없어도 안 빠짐)", ct[3] > 5.0, f"핀이 막대 끝을 아래로 누르는 각 {ct[3]:.0f}도. 바퀴 테를 50 뉴턴으로 거꾸로 비틀면 막대 끝에 {max(catch_force(m, HOLD * DISK_R) for m in (0.0, 0.2, 0.3, 0.5)):.0f} 뉴턴")
    dm = {m: drop_margin(m) for m in (0.5, 0.77)}
    add("두 멈추개가 제 무게로 내려앉음(원본도 무게로만 내려앉음): 바퀴가 돌 때 마찰 0.5에서 5배, 손으로 끝까지 들었을 때도 0.77에서 1.1배 이상", min(dm[0.5][0]) >= 5.0 and min(dm[0.77][1]) >= 1.1, "무게가 내리는 힘과 기둥 마찰의 비(막대·레버): " + ", ".join(f"마찰 {m} 에서 바퀴가 돌 때 {v[0][0]:.2f}·{v[0][1]:.2f}배, 손으로 끝까지 들었을 때 {v[1][0]:.2f}·{v[1][1]:.2f}배" for m, v in dm.items()) + ". 속을 다 채운 것과 15퍼센트만 채운 것 가운데 작은 쪽")
    near = lambda m, a, o=(0.0, 0.0): min(v for k, v in seat(m, o).items() if k <= a)      # noqa: E731
    af, slip = fa - PIT, 2 * CLR
    se = {(m, a): (near(m, a), min(near(m, a, pol(slip, 45.0 * i)) for i in range(8))) for m, a in ((0.2, BACK), (0.3, af), (0.5, 4.0))}
    add("롤러가 바퀴의 자리를 잡음: 손을 놓으면 롤러가 바퀴를 홈까지 끄는 힘이 마찰보다 큼(마찰 0.5 에서도 홈에서 4도 안, 0.3 이면 막대가 떨어진 자리부터, 0.2 면 원본처럼 9도 더 간 데서부터)", min(min(v) for v in se.values()) > 1.0,
        "끄는 힘과 바퀴 축 마찰의 비의 최소: " + "; ".join(f"마찰 {m} 홈에서 {a:.1f}도까지 {v:.2f}배, 축이 틈만큼 여덟 쪽으로 처졌을 때 {u:.2f}배" for (m, a), (v, u) in se.items()) + f". 참고: 마찰 0.5 면 막대가 떨어진 자리에서 {near(0.5, af):.2f}배라 4도 자리까지는 손으로 도와야 함(학생 글에 적음). 두 멈추개와 롤러 핀의 마찰까지 넣고, 속을 다 채운 것과 15퍼센트만 채운 것 가운데 작은 쪽")
    hn = {m: (hand_need(m), hand_need(m, 15.0)) for m in (0.0, 0.2, 0.3, 0.5)}
    add("손 힘: 바퀴 테에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(v) for v in hn.values()) <= 6.67,
        "한 손가락으로 손잡이 끝을 곧게, 비스듬히 밀 때: " + ", ".join(f"마찰 {m:g} 에서 {a:.1f}·{b:.2f} 뉴턴" for m, (a, b) in hn.items()) + ". 롤러는 구른다고 보고, 두 멈추개를 들어 올리는 힘과 바퀴 축 마찰까지")
    ft, sp = J["fast_table()"], J["spin_table()"]
    add("1초에 두 칸(한 칸마다 앞으로 34.7도, 뒤로 걸릴 때까지)을 돌려도 칸마다 걸림(시간 흉내 0.00025초마다)", all(x is not None and abs(x) < 2.0 for v in ft.values() for x in v),
        "; ".join(neg(f"마찰 {m}{' 끝에서 갑자기 되돌림' if sl else ''} 걸린 자리 {', '.join(f'{x:.2f}' if x is not None else '못 걸림' for x in v)}도") for (m, sl), v in ft.items()) + ". 참고: 이어서 돌리다 0.3초 멈춘 뒤 되돌리면 " + "; ".join(f"마찰 {m} 1초 {v:g}바퀴 {'걸림' if x[0] is not None else '못 걸림'}" for (m, v), x in sp.items()) + "(1초에 2바퀴면 핀이 1초에 28개 지나가 막대가 뜬 채로 있음. 멈추면 다시 내려앉음)")
    back = fa - (PIT + a1)
    add("헛도는 양을 재서 학생 글에 적음", abs(back - BACK_DEG) < 1.0 and f"{BACK_DEG}도쯤" in GUIDE["steps"][7], f"막대가 떨어진 뒤 바퀴를 되돌리면 {back:.1f}도 뒤에 걸림(원본 {FALL0 - PIT:.1f}도). 걸린 자세는 위의 입체 검사로 확인")
    sr = J["stress_rows()"]
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        "손잡이·바퀴 테·동전 통·막대 끝을 50 뉴턴으로 옆으로·앞으로, 바퀴를 거꾸로, 막이에 닿은 채 더 들 때. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fd, fw = J["finger_gap()"]
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", KN >= 18 and HTOP <= 60.0 and fd >= FING_NEED, f"둥근 손잡이 반지름 {KN:g}, 앞 끝 {HTOP:g}, 한 박자 가장 가까운 것 {fw} {fd:.1f} mm")
    pj = [J[k][w] for w in (0, 1) for k in JOBS[:3]]
    top = lambda q: max(((v, k, p) for p, d in q.items() for k, v in d.items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for q in pj for d in q.values() for v in d.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[:3])) + ". 가는 손가락: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[3:])) + ". 바퀴를 앞으로 돌렸다 되돌릴 때, 막대를 손으로 든 채 거꾸로 돌릴 때, 바퀴의 다섯 자세에서 두 멈추개를 손으로 막이까지 들었다 내릴 때를 모두 봄. 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음(통은 마찰로만 끌므로 벌어진 각 90도까지. 참고: 레버 막이~레버 통은 약 100도로 벌어져 마찰이 1.2는 되어야 끌리는 자리라 범위 밖이고, 셈하면 35에서 38 뉴턴)" + ("" if not any(J[k][2] for k in JOBS[:3]) else ". 평면 셈이 한도를 넘었지만 실제 입체에서 눌린 손가락 굵기의 공(지름 12, 7.5)이 그 둘레 1.5 mm 안 어디에도(두 멈추개의 축이 0.4 어긋난 여덟 쪽까지, 다섯 자세씩) 들어앉지 못해 뺀 자리: " + ", ".join(f"{n}{('지름 16', '가는 손가락')[w]} {k} {v:.1f} 뉴턴" for n, j in zip(nms, JOBS[:3]) for (w, k), v in J[j][2].items())))
    nr, nn = J["reach()"]
    add("핀이 막대와 롤러에 닿는 자리에 손가락이 못 닿음(실제 입체에 지름 7.5 공을 앞·옆에서 굴려 넣어 봄)", nr > 0.0, f"공이 닿는 자리에 가장 가까이 간 거리 {nr:.2f} mm({nn}자리). 두 판 사이 {FZ0 - DZ1:.1f} mm. 지름 7.5 는 가는 손가락이 눌린 굵기")
    sn = seen()
    add("요점이 앞에서 보임: 롤러와 막대가 핀에 닿는 자리가 한 박자 평균으로도, 걸려 있을 때도 50퍼센트 이상", min(min(v) for v in sn) >= 0.5, f"앞 창살판의 창으로 닿는 자리 둘레 6 mm 원의 한 박자 평균 롤러 {100 * sn[0][1]:.0f}, 막대 {100 * sn[1][1]:.0f}퍼센트, 걸려 있을 때 {100 * sn[0][0]:.0f}, {100 * sn[1][0]:.0f}퍼센트가 보임. 핀의 앞 끝은 창살판의 구멍으로 보임")
    pt = J["assembly_path()"]
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90))
    ends = {"바퀴 축 꼬치": SK_X - 2 * (PW_R + CLR), "멈추개 축 꼬치": SK_Y - 2 * (PL_R + CLR), "동전 막이 꼬치": SK_Q - 2 * (COIN_B + 2.4)}
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒤로 2 mm, 가로 꼬치가 구멍 밖으로 양쪽 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and min(ends.values()) / 2 >= 2.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. " + ", ".join(f"{k} 양쪽으로 {v / 2:.1f}" for k, v in ends.items()) + " mm. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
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
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC, COINC = ("#c8a165", "#6b4f2a"), ("#d1d5db", "#4b5563")
COL = {"받침판": ("#fde3c4", "#b45309"), "뒤 원판": ("#bfdbfe", "#1e40af"), "앞 창살판": ("#93c5fd", "#1e40af"), "롤러 레버": ("#fbbf24", "#92400e"), "롤러": ("#86efac", "#15803d"), "막대 폴": ("#fca5a5", "#b91c1c"), "동전": COINC}
ORDER = ("받침판", *(f"받침판 꼬치 {h}" for h in H_B), "뒤 원판", "핀 꼬치", "롤러 레버", "롤러", "막대 폴", *AXES[1:], "동전", "동전 꼬치", "앞 창살판", AXES[0])


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def ridges():
    """받침판에서 앞으로 솟은 턱과 막이"""
    return [affinity.translate(stop_plan(), *OW), affinity.translate(lim_l(), *OL)]


def posts():
    return circ(PW_R, OW), circ(PL_R, OL), circ(PB_R, OB)


def _paint(f, d, front, op=0.95):
    for k in ORDER:
        if front and k in AXES:
            f.path(posts()[AXES.index(k)], *COL["받침판"], 0.9, op)
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, op)
        if front and k == "받침판":
            for g in ridges():
                f.path(g, "#fdba74", "#b45309", 0.9, op)
        if front and k == "앞 창살판":
            f.path(circ(KN, OW), "#dbeafe", "#1e40af", 0.9, op)
            f.path(circ(CUP, OW), "#93c5fd", "#1e40af", 0.9, op)
            f.path(front_proj(d["핀 꼬치"]), *SKC, 0.9, 1.0)


def turn_graph(f, x0, y0, w, h, bar, lev):
    """바퀴가 돈 각과 두 멈추개가 들린 각"""
    sx, sy = lambda a: x0 + a / 35.0 * w, lambda v: y0 + h - v / 14.0 * h      # noqa: E731
    for a in (0, 10, 20, 30):
        f.raw(f'<line x1="{sx(a):.1f}" y1="{y0:.1f}" x2="{sx(a):.1f}" y2="{y0 + h:.1f}" stroke="#cbd5e1"/>')
        f.text(sx(a), y0 + h + 14, str(a), "s", "middle", px=True)
    for v in (0, 4, 8, 12):
        f.raw(f'<line x1="{x0:.1f}" y1="{sy(v):.1f}" x2="{x0 + w:.1f}" y2="{sy(v):.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 4, sy(v) + 3, str(v), "s", "end", px=True)
    f.text(x0 + w / 2, y0 + h + 32, "바퀴가 돈 각(도)", "s", "middle", px=True)
    f.text(x0 - 16, y0 - 10, "들린 각(도)", "s", "start", px=True)
    for pts, color, dash in ((bar, "#b91c1c", ""), (lev, "#1e40af", ' stroke-dasharray="6,4"')):
        s = " ".join(f"{sx(a):.1f},{sy(v):.1f}" for a, v in pts)
        f.raw(f'<polyline points="{s}" fill="none" stroke="{color}" stroke-width="2.4"{dash}/>')


def draw_assembly():
    f = K.Fig(1400, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 막대 폴의 끝에 핀이 걸려 멈춘 모습이에요", "s", "start", px=True)
    f.at(400, 650, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d = all_solids(S0)
    _paint(f, d, True)
    q, t = _w(QL), _w(_r(S0[2]))
    q = (q[0] + PL[0], q[1] + PL[1])
    f.label(q[0], q[1] + 6, -20, 168, "동전 통", "start")
    f.label(OL[0] + 6, OL[1] + 24, -88, 150, "롤러 레버", "end")
    f.label(t[0], t[1] + 6, 12, 160, "롤러", "start")
    f.label(OB[0] - 30, OB[1] + 14, 76, 150, "막대 폴", "start")
    f.label(OB[0], OB[1], 92, 132, "오른쪽 기둥", "start")
    f.label(OW[0] + 46, OW[1] + 12, 92, 66, "받침 턱", "start")
    f.label(OW[0] + 36, OW[1] - 14, 92, 40, "앞 창살판", "start")
    f.label(*pol(RING, A0 + PIT * 11, OW), 60, 24, "핀(꼬치 14개)", "start")
    f.label(OW[0] - 12, OW[1] - 14, -88, 30, "손잡이", "end")
    f.label(OL[0], OL[1], -88, 60, "왼쪽 기둥", "end")
    f.arc_arrow(OW[0], OW[1], 12, 110, 220)
    f.text(790, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 650, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, False, 0.8)
    f.label(HTOP - 2, OW[1] + 12, 66, OW[1] + 22, "손잡이", "start")
    f.label(TOP_Q - 1, q[1] + 8, 62, q[1] + 14, "동전 통", "start")
    f.label(BZ4 - 1, OB[1] + 18, 62, OB[1] + 22, "막대 폴", "start")
    f.label(FZ1 - 1, OW[1] - 36, 62, OW[1] - 40, "앞 창살판", "start")
    c, n, *_ = cycle()
    p = [s for s in c[:n] if s[0] >= PIT - 0.95]
    f.text(1130, 330, "한 칸 도는 동안 멈추개가 들리는 각", "t", "start", px=True)
    turn_graph(f, 1160, 370, 210, 170, [(max(s[0] - PIT, 0.0), max(rest_ang() - s[1], 0.0)) for s in p[::3]], [(max(s[0] - PIT, 0.0), max(s[2], 0.0)) for s in p[::3]])
    f.text(1130, 610, "빨간 줄: 막대 폴(32도에서 툭 떨어져요)", "s", "start", px=True)
    f.text(1130, 628, "파란 점선: 롤러 레버(26도에서 홈에 앉아요)", "s", "start", px=True)
    K.notes(f, 700, ["● 손잡이를 시계 반대 방향으로 돌리면 핀이 롤러와 막대를 밀어 올리고 지나가요. 거꾸로 돌리면 막대 끝에 핀이 걸려 멈춰요.",
                     "● 뒤에서 앞으로: 받침판, 뒤 원판, 두 멈추개, 앞 창살판, 손잡이. 핀은 두 판 사이를 이어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1010)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.5

    def show(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 1.0, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 290, 270, "받침판", [f"기둥 지름 가운데 {2 * PW_R:g}, 왼쪽 {2 * PL_R:g}, 오른쪽 {2 * PB_R:g}"])
    show(back_make(), 700, 220, "뒤 원판", [f"핀 구멍 {NT}개, 핀이 놓인 원 반지름 {RING:g}"])
    show(front_make(), 1010, 220, "앞 창살판", [f"손잡이 지름 {2 * KN:g}, 원판 지름 {2 * DISK_R:.1f}"])
    show(lever_make(), 300, 730, "롤러 레버", [f"큰 구멍에서 롤러 핀까지 {ARM:.1f}, 동전 통 안지름 {2 * COIN_B:g}"])
    show(bar_make(), 730, 730, "막대 폴", ["왼쪽의 두꺼운 덩이가 무게 노릇을 해요"])
    show(roller_make(), 1040, 730, "롤러", [f"지름 {2 * R_ROLL:g}, 구멍 지름 {2 * (STUB + CLR):g}"])
    K.notes(g, 950, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요. 따로 준비: 100원 동전 {NCOIN}개.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    d = {k: front_proj(m) for k, m in all_solids(S0).items()}
    T, (p0, p1, p2), hs = GUIDE["steps"], posts(), list(H_B)
    base = [d["받침판"], *ridges()]
    o3 = base + [d["뒤 원판"], p0, d["핀 꼬치"]]
    o4 = o3 + [d["롤러 레버"], d["롤러"], p1]
    o5 = o4 + [d["막대 폴"], p2, d[AXES[1]], d[AXES[2]]]
    knob = [circ(KN, OW), circ(CUP, OW), p0]
    o6 = o5 + [d["앞 창살판"], *knob, d["핀 꼬치"], d[AXES[0]]]
    q = _w((PL[0] + QL[0], PL[1] + QL[1]))
    a = (XA_Q + S0[2]) * DEG
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base + [p0, p1, p2], sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", PAD_T, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=[d["뒤 원판"], p0, d["핀 꼬치"]], old=base + [p1, p2], sk_old=hs),
        dict(cap=T[3], new=[d["롤러 레버"], d["롤러"], p1], old=o3 + [p2], sk_old=hs),
        dict(cap=T[4], new=[d["막대 폴"], p2, d[AXES[1]], d[AXES[2]]], old=o4, sk_old=hs, arrows=[(OB[0], OB[1] + 34, OB[0], OB[1] + 15), (*pol(34.0, XA_L, OL), *pol(15.0, XA_L, OL))]),
        dict(cap=T[5], new=[d["앞 창살판"], *knob, d["핀 꼬치"], d[AXES[0]]], old=o5, sk_old=hs, arrows=[(OW[0] - 52, OW[1], OW[0] - 26, OW[1])]),
        dict(cap=T[6], new=[d["동전"], d["동전 꼬치"]], old=o6, sk_old=hs, arrows=[(q[0] + 40 * math.cos(a), q[1] + 40 * math.sin(a), q[0] + 21 * math.cos(a), q[1] + 21 * math.sin(a))]),
        dict(cap=T[7], old=o6 + [d["동전"], d["동전 꼬치"]], sk_old=hs, spin=[(OW[0], OW[1], 27, 200, 320)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(2, 16), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(S0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"233-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    pins = [_sk(*_w(pin_xy(k)), PZ0 + 0.8, PZ0 + 0.8 + PIN_L) for k in range(NT)]
    coins = [_cyl(COIN_D / 2, COIN_Z + i * COIN_T, COIN_Z + (i + 1) * COIN_T - 0.05, PL[0] + OW[0] + QL[0], PL[1] + OW[1] + QL[1], 64) for i in range(NCOIN)]
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침판 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("back", mv["뒤 원판"]), *(sk(PIN_L, None if i else "뒤 원판", m) for i, m in enumerate(pins))]),
        dict(text=T[3], add=[pr("lever", mv["롤러 레버"]), pr("roller", mv["롤러"])]),
        dict(text=T[4], add=[pr("bar", mv["막대 폴"]), sk(SK_Y, "왼쪽 기둥", st[AXES[1]]), sk(SK_Y, "오른쪽 기둥", st[AXES[2]])]),
        dict(text=T[5], add=[pr("front", mv["앞 창살판"]), sk(SK_X, "바퀴 기둥", st[AXES[0]])]),
        dict(text=T[6], add=[*(dict(kind="buy", label="100원 동전", solid=m) for m in coins), sk(SK_Q, "동전 통", mv["동전 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--serve"]:
    for line in sys.stdin:
        sys.stdout.buffer.write(pickle.dumps(eval(line)))
        sys.stdout.buffer.flush()
