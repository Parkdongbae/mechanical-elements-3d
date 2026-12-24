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

NO = 225
NAME = "폴이 달린 래칫"
MODEL = "m225"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k225.ts K225, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
NT, PIT = 20, 18.0
RT, RR, D_TIP = 0.85 * SC, 0.72 * SC, 3.159334
F_ = ((0.616 + 0.609) * SC, (0.292 - 1.44) * SC)      # 바퀴 축에서 본 팔 받침점
LP = 2.45 * SC                                    # 팔 받침점에서 폴 핀까지
L_NOSE = 1.505342 * SC                            # 폴 핀에서 코 원 가운데까지
RN = 0.014 * SC                                   # 코 원 반지름
RC, EPS = 0.739936 * SC, 1.706522                 # 이골 구석에 앉은 코 가운데
RHO0 = 95.5065
PAWL_PTS = [
    (1.3597, -0.0617), (1.3539, -0.0635), (1.3470, -0.0635), (1.2566, -0.0467), (1.2201, -0.0546), (1.2174, -0.0535), (1.2138, -0.0486), (1.2099, -0.0477), (0.9723, -0.1003), (0.6805, -0.1153), (0.3851, -0.0714), (0.0511, 0.0290),
    (0.0452, 0.0323), (0.0362, 0.0414), (0.0283, 0.0472), (0.0186, 0.0518), (0.0083, 0.0544), (-0.0037, 0.0549), (-0.0147, 0.0530), (-0.0259, 0.0485), (-0.0359, 0.0417), (-0.0440, 0.0330), (-0.0501, 0.0226), (-0.0539, 0.0111),
    (-0.0550, 0.0000), (-0.0542, -0.0091), (-0.0522, -0.0172), (-0.0486, -0.0257), (-0.0436, -0.0336), (-0.0379, -0.0398), (-0.0308, -0.0456), (-0.0235, -0.0497), (-0.0147, -0.0530), (0.0010, -0.0550), (0.0197, -0.0519),
    (0.0266, -0.0524), (0.3678, -0.1548), (0.6776, -0.2005), (0.9834, -0.1848), (1.2342, -0.1296), (1.3682, -0.1538), (1.3766, -0.1542), (1.3849, -0.1529), (1.3964, -0.1480), (1.4058, -0.1401), (1.4829, -0.0483), (1.5033, -0.0199),
    (1.5082, -0.0182), (1.5170, -0.0078), (1.5189, -0.0036), (1.5193, 0.0010), (1.5182, 0.0056), (1.5157, 0.0094), (1.5121, 0.0122), (1.5078, 0.0138), (1.5032, 0.0138), (1.4988, 0.0124)]
SWING0 = (-4.568, 2.910)                          # 원본에서 팔이 흔들리는 두 끝(도, + 는 왼쪽)

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE = 5.0
AXP, WZR, TZ0 = 0.15, 6.2, 6.2                     # 폴이 앞뒤로 노는 양(한쪽), 바퀴 테의 뒷면(통보다 앞이라 기울어도 받침판에 안 닿음), 바깥 톱니의 뒷면
AX = 0.2                                          # 바퀴·팔·폴이 앞뒤로 노는 양
WZ0, WZ1 = Z_BASE + AX, 17.4                     # 바퀴
WEB_T = 2.6                                       # 바퀴 앞판
AZ0, AZ1, AZ2 = Z_BASE + AX, 11.8, 15.0          # 팔: 뒷면, 폴이 얹히는 끝의 앞면, 나머지 앞면
PZ0, PZ1 = AZ1 + AXP, 26.3                        # 폴 몸통
FZ0, APZ0 = TZ0, WZ1 + 3.3                  # 폴의 발(톱니와 같은 높이) 뒷면, 앞 가리개 뒷면
SKR = K.SKEWER_D / 2
SK_BACK = -8.0
HTOP = 60.0                                       # 손잡이 끝

# ═════════════════ 치수 ═════════════════
CLR = 0.2                                         # 도는 자리의 틈(한쪽)
OW = (-30.0, 86.0)                                # 바퀴 축
OB = (OW[0] + F_[0], OW[1] + F_[1])               # 팔 받침점
SWING = (-7.0, 2.91)                              # 여기서 팔이 흔들리는 두 끝
MID = sum(SWING) / 2
PW_R, PB_R, PIN_R = 9.0, 8.5, 9.5               # 바퀴 기둥, 팔 기둥, 폴 핀(팔 끝의 굵은 핀)
HUB_W, HUB_B = 20.5, 17.0                         # 바퀴 뒤 받침 고리, 팔 아래 둥근 끝
RIM_IN = 34.0                                     # 바퀴 테 안쪽
WAIST, NECK, NECK_Y = 9.8, 8.4, (84.0, 96.0)     # 팔의 반폭, 폴 통 아래 가는 목의 반폭(폴 통 둘레와 팔 옆면 사이에 손가락이 안 물리게), 가늘어지는 자리
FEN_T, FEN_G = 15.0, 0.9                          # 두 벽(팔이 지나는 길의 양옆)의 낮은 곳 앞면, 바퀴·팔과의 틈
STOP = (69.6, 81.6)                               # 팔이 벽에 닿아 멈추는 자리(팔 받침점에서)
BAR_R = (65.6, 73.4, 81.2)                        # 팔 앞을 가로지르는 꼬치 셋
TOWER = (87.0, 115.6)                            # 벽의 높은 곳: 아래, 위(뒤판에서 잰 높이)
BOSS_R, DRUM, DRUM_IN, DRUM_T = 18.4, 18.0, (12.9, 15.0), 2.8      # 팔 끝의 둥근 판, 폴 통(팔 끝의 판보다 조금 작아 앞에서 보면 그 안에 숨음. 둘 다 폴 핀과 같은 중심), 통 속의 빈 고리, 통 앞판 두께
BODY_H, BODY_T = 15.9, 17.4                       # 폴 몸통 아랫면이 폴 핀 가운데에서 비켜 난 양(팔 끝 판과 폴 몸통 아랫면 사이에 손가락이 안 물리게), 몸통 폭
KN = (9.5, 8.6)                                   # 손잡이: 아래, 끝 반지름
SK_X, SK_P, SK_AN = 30, 25, 15                    # 가로 꼬치(두 기둥), 폴 핀의 가로 꼬치, 받침판 꼬치
APRON = (59.5, 81.5, 8.5)                         # 앞 가리개: 두 끝, 아래 변
HOOD = (63.0, 81.0)                               # 폴 발의 두 끝(폴 핀에서)
HOOD_CLR = 1.0                                    # 발과 이끝 사이(가장 가까울 때)
SLOT_W, RIB = 6.6, 2.6                            # 앞 가리개의 보는 창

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


# ═════════════════ 움직임(바퀴 윤곽과 코 원의 닿음을 풂) ═════════════════
@lru_cache(None)
def teeth_outline():
    """이 20개 둘레(원본 wheelOutline225 와 같은 식)"""
    p = []
    for k in range(NT):
        p += [pol(RR, k * PIT), pol(RT, k * PIT - D_TIP)]
    return Polygon(p)


@lru_cache(None)
def made_teeth():
    """실제로 만드는 이: 이끝 0.25, 이골 구석 0.2 둥글림(코 원 0.7 보다 작아 코가 앉는 자리는 그대로)"""
    return teeth_outline().buffer(-0.25, 8).buffer(0.25, 8).buffer(0.2, 16).buffer(-0.2, 16)


@lru_cache(None)
def _fat(e):
    b = teeth_outline().buffer(RN + 2 * e - 0.002, 32)
    shapely.prepare(b)
    return b


def pin_at(g, off=(0.0, 0.0)):
    """폴 핀(바퀴 축이 원점). g: 팔 각(도, + 는 왼쪽)"""
    return F_[0] - LP * math.sin(g * DEG) + off[0], F_[1] + LP * math.cos(g * DEG) + off[1]


class Sim:
    """팔 각 g 를 조금씩 옮기며 폴(제 무게로 내려앉음)과 바퀴를 풂. 왼쪽으로 갈 때 코가 이의 곧은 면을 밂.
    e: 폴과 바퀴의 윤곽이 저마다 한쪽으로 통통한 양, off: 폴 핀이 바퀴에 대해 밀린 양"""

    def __init__(self, e=0.0, g=SWING[0], off=(0.0, 0.0), rho=RHO0):
        self.fat, self.g, self.rho, self.off = _fat(e), g, rho, off
        q = pin_at(g, off)
        self.lam = (math.degrees(math.atan2(-q[1], -q[0])) - 20.0) % 360.0
        self.settle()

    def hit(self, lam=None, rho=None):
        q = pin_at(self.g, self.off)
        x, y = pol(L_NOSE, self.lam if lam is None else lam, q)
        r = -(self.rho if rho is None else rho) * DEG
        return bool(shapely.contains_xy(self.fat, x * math.cos(r) - y * math.sin(r), x * math.sin(r) + y * math.cos(r)))

    def settle(self):
        """폴이 제 무게로 닿는 데까지 내려옴(반시계가 아래쪽)"""
        a = self.lam
        if self.hit(a):
            while self.hit(a):
                a -= 0.02
            lo, hi = a + 0.02, a
        else:
            while not self.hit(a + 0.02):
                a += 0.02
            lo, hi = a + 0.02, a
        for _ in range(9):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if self.hit(m) else (lo, m)
        self.lam = hi

    def step(self, g):
        push, self.g = g > self.g, g
        if push and self.hit() and self.hit(self.lam - 0.5):      # 살짝 들어도 안 풀리면 이의 곧은 면을 민 것
            for e in (0.0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3):
                r = next((0.01 * i for i in range(1, 80) if not self.hit(self.lam - e, self.rho + 0.01 * i)), None)
                if r:
                    self.lam -= e
                    self.rho += r
                    break
            else:
                raise RuntimeError("못 풂")
        self.settle()

    def stroke(self, a, b, n):
        out = []
        for i in range(1, n + 1):
            self.step(a + (b - a) * i / n)
            out.append((self.g, self.rho, self.lam))
        return out


NS = 188                                          # 한쪽으로 가는 걸음 수(0.05도마다)


@lru_cache(None)
def cycle(e=0.0, off=(0.0, 0.0), sw=SWING, n=NS):
    """되풀이되는 한 왕복(둘째 왕복): [(팔 각, 바퀴 각, 폴 각)]. 앞 n 개는 왼쪽으로(미는 쪽), 뒤 n 개는 되돌아옴"""
    s = Sim(e, sw[0], off)
    s.stroke(*sw, n)
    s.stroke(*sw[::-1], n)
    return tuple(s.stroke(*sw, n) + s.stroke(*sw[::-1], n))


def wheel_c(s, off=(0.0, 0.0)):
    """폴에서 본 바퀴 축"""
    q = pin_at(s[0], off)
    return shapely.get_coordinates(affinity.rotate(Point(-q[0], -q[1]), -s[2], origin=(0, 0)))[0]


# ═════════════════ 평면 윤곽 ═════════════════
SPINE = ((24.0, -BODY_H - BODY_T / 2 + 0.2, BODY_T / 2 - 0.2), (40.0, -BODY_H - BODY_T / 2 + 1.0, BODY_T * 0.465), (54.0, -BODY_H - BODY_T / 2 + 4.0, BODY_T * 0.36), (70.0, -13.0, 5.0), (78.0, -11.5, 4.2))      # 폴 몸통의 등뼈(폴 핀이 원점, +x 가 코 쪽, -y 가 위): 자리와 반폭


@lru_cache(None)
def tip_sweep():
    """폴에서 본, 바퀴 이끝 원이 한 왕복 동안 지나는 자리"""
    return unary_union([circ(RT + HOOD_CLR, wheel_c(s), 128) for s in cycle()[::3]])


@lru_cache(None)
def nose_plan():
    """이골로 내려가는 코: 원본 점열 그대로"""
    return Polygon([(x * SC, y * SC) for x, y in PAWL_PTS]).buffer(0).intersection(box(1.27 * SC, -9.0, 80.0, 5.0))


@lru_cache(None)
def spine_plan():
    # 폴 몸통. 윗면은 팔 끝 판의 둘레에 접하게 이어져 손가락이 물릴 모서리가 없음
    top = unary_union([circ(BOSS_R - 0.1, n=256), circ(SPINE[0][2], SPINE[0][:2])]).convex_hull.intersection(box(-99.0, -99.0, 99.0, -BODY_H))
    g = unary_union([top] + [unary_union([circ(a[2], a[:2]), circ(b[2], b[:2])]).convex_hull for a, b in zip(SPINE, SPINE[1:])])
    for q in cycle()[::9]:                                                    # 한 왕복 내내 뒤판 위 끝을 안 넘게 윗면을 평평하게 깎음
        g = g.intersection(put(box(-200.0, -300.0, 200.0, K.BOARD_Y[1] - 0.3 - OW[1] - pin_at(q[0])[1]), -q[2], (0.0, 0.0)))
    return g


@lru_cache(None)
def body_plan():
    return unary_union([circ(DRUM, n=256), spine_plan()]).buffer(1.0, 32).buffer(-1.0, 32)


@lru_cache(None)
def foot_plan():
    """톱니와 같은 높이에 있는 발: 코와, 코 양옆에서 이끝을 따라 덮는 지붕(이끝에서 늘 HOOD_CLR 넘게 떨어짐)"""
    roof = box(HOOD[0], -20.0, HOOD[1], 12.0).intersection(body_plan().union(box(HOOD[0], -14.0, HOOD[1], 12.0))).difference(tip_sweep())
    return big(unary_union([big(roof), nose_plan()]))


SLOT_A = 40.0                                     # 보는 창이 기운 각(코와 나란히)


@lru_cache(None)
def slots():
    out = []
    for i in (-1, 0, 1):
        g = put(box(-SLOT_W / 2, -30.0, SLOT_W / 2, 30.0), -SLOT_A, (73.6 + i * (SLOT_W + RIB) / math.cos(SLOT_A * DEG), -2.0))
        out.append(g.intersection(box(APRON[0] + 2.6, -9.0, APRON[1] - 2.6, APRON[2] - 2.6)).buffer(-1.0).buffer(1.0))
    return out


@lru_cache(None)
def apron_plan():
    """바퀴 앞을 덮는 가리개(보는 창은 뺌)"""
    return box(APRON[0], -14.0, APRON[1], APRON[2]).buffer(-3.0).buffer(3.0)


LIGHT = (31.0, 58.0, 2.4)                         # 폴 몸통 가운데의 긴 창(무게를 덜어 냄): 두 끝, 반폭


@lru_cache(None)
def light_plan():
    """몸통 등뼈를 따라가는 긴 창"""
    a, b, h = LIGHT
    mid = [(p[0], p[1]) for p in SPINE if a < p[0] < b]
    at = lambda x: float(np.interp(x, [p[0] for p in SPINE], [p[1] for p in SPINE]))      # noqa: E731
    return LineString([(a + h, at(a + h)), *mid, (b - h, at(b - h))]).buffer(h, 16)


@lru_cache(None)
def pawl_front():
    return unary_union([body_plan(), apron_plan(), foot_plan()]).buffer(2.0).buffer(-2.0).difference(light_plan())


@lru_cache(None)
def arm_plan():
    """팔(받침점이 원점, +y 가 폴 핀 쪽)"""
    return unary_union([circ(HUB_B, n=256), Polygon([(-WAIST, 0.0), (WAIST, 0.0), (WAIST, NECK_Y[0]), (NECK, NECK_Y[1]), (NECK, LP), (-NECK, LP), (-NECK, NECK_Y[1]), (-WAIST, NECK_Y[0])]), circ(BOSS_R, (0.0, LP), 256)]).buffer(6.0, 32).buffer(-6.0, 32)


@lru_cache(None)
def arm_sweep():
    return unary_union([put(arm_plan(), SWING[0] + (SWING[1] - SWING[0]) * i / 40, F_) for i in range(41)])


@lru_cache(None)
def wall_plans():
    """팔이 지나는 길 양옆의 벽(바퀴 축이 원점): (왼 벽, 오른 벽). 바퀴와 팔 사이, 팔 아래 둥근 끝 둘레까지 메움. STOP 자리에서만 팔 옆면이 벽에 닿아 멈춤"""
    w = lambda *p: Polygon([(x - OW[0], y - OW[1]) for x, y in p])            # noqa: E731
    g = w((5, TOWER[1]), (62.5, TOWER[1]), (62.5, 88), (52, 58), (52, 8.6), (22, 8.6), (11, 24), (-4, 46), (2, 60))
    g = g.intersection(unary_union([circ(HUB_B + FEN_G + 2.4, F_, 256), w((-20, 28.6), (90, 28.6), (90, 130), (-20, 130))]))
    pads = unary_union([affinity.rotate(box(-WAIST - FEN_G - 0.02, STOP[0], WAIST + FEN_G + 0.02, STOP[1]), a, origin=(0, 0)) for a in SWING])
    far = arm_sweep().buffer(FEN_G, 64)
    touch = unary_union([affinity.rotate(box(-WAIST, 0, WAIST, LP), SWING[0] + (SWING[1] - SWING[0]) * i / 40, origin=(0, 0)) for i in range(41)])
    free = far.difference(affinity.translate(pads.difference(touch.buffer(0.03, join_style=2)), *F_))
    g = g.difference(circ(RT + FEN_G, n=256)).difference(free)
    q = sorted((q for q in getattr(g, "geoms", [g]) if q.area > 15.0), key=lambda q: q.centroid.x)
    return tuple(q)


def fence_plan():
    return unary_union(wall_plans())


@lru_cache(None)
def tower_plan():
    return fence_plan().intersection(box(-200.0, TOWER[0] - OW[1], 200.0, TOWER[1] - OW[1]))


BASE_R = 33.0                                     # 받침판: 바퀴 둘레
PAD_T = 7.0                                       # 받침판 오른쪽의 두꺼운 곳: 꼬치 끝(7 mm)과 같은 높이라 튀어나온 것이 없음
FOOT, BASE_LOW = (-60.0, 20.0, 9.0), 11.0                         # 왼쪽 아래 발(가운데, 반지름)
BASE_X = (83.0, 107.0, 80.0, 156.0)               # 받침판 오른쪽 끝: 왼 끝, 오른 끝, 아래, 위
H_B = ("F2", "F3", "F6", "G2", "H2", "J9", "T13", "T14", "U13", "U14")


@lru_cache(None)
def base_plan():
    """받침판(바퀴 축이 원점)"""
    w = lambda x0, x1, y0, y1: box(x0 - OW[0], y0 - OW[1], x1 - OW[0], y1 - OW[1])      # noqa: E731
    low = unary_union([circ(BASE_R), fence_plan(), circ(FOOT[2], (FOOT[0] - OW[0], FOOT[1] - OW[1])), w(60.0, BASE_X[1], BASE_X[2], TOWER[1] - 12.0), w(60.0, 86.0, 60.0, TOWER[1]), w(60.0, BASE_X[1], BASE_LOW, 60.0)]).convex_hull
    return low.union(w(BASE_X[0], BASE_X[1], BASE_X[2], BASE_X[3])).buffer(-5.0).buffer(5.0)


@lru_cache(None)
def pad_plan():
    """받침판의 두꺼운 곳(바퀴 축이 원점)"""
    g = base_plan().intersection(box(50.0 - OW[0], -200.0, 200.0, 200.0).union(box(-200.0, -200.0, 20.0, -20.0))).difference(circ(RT + FEN_G, n=256)).difference(arm_sweep().buffer(FEN_G, 64))
    return unary_union([q for q in getattr(g, "geoms", [g]) if q.area > 30.0]).buffer(0)


# ═════════════════ 바퀴 속 멈춤 폴(제 무게로 바퀴 테 안쪽의 작은 톱니에 걸려 되돌이를 막음) ═════════════════
NN, ND, NLEAN, NZ0 = 100, 0.7, 28.0, 7.7           # 바퀴 테 안쪽의 작은 톱니: 수, 깊이, 가파른 면이 누운 각, 톱니 띠의 뒷면
SP_A = (256.4, 302.4)                             # 멈춤 폴의 굴대, 코가 있는 쪽(바퀴 축에서 본 방향)
SP_R, SP_H, SP_C = 26.2, 3.6, 0.5                 # 멈춤 폴의 둥근 뿌리: 자리, 반지름, 받침 홈과의 틈
SP_Z = (Z_BASE + 0.2, 14.1)                       # 멈춤 폴의 앞뒤
SP_CH = (2.9, 1.5)                                # 코 앞쪽 비탈(바퀴를 씌울 때 코가 들림): 깊이, 높이
SP_O = pol(SP_R, SP_A[0])


@lru_cache(None)
def notch_void():
    """바퀴 테 안쪽의 빈 곳: 골 바닥에서 반시계 쪽으로 가파른 면, 그다음 완만한 비탈"""
    p, a = [], math.degrees(ND * math.tan(NLEAN * DEG) / RIM_IN)
    for k in range(NN):
        p += [pol(RIM_IN, k * 360.0 / NN), pol(RIM_IN - ND, k * 360.0 / NN + a)]
    return Polygon(p).buffer(-0.12, 8).buffer(0.24, 8).buffer(-0.12, 8)


@lru_cache(None)
def stop_plan(cut=0.0):
    """멈춤 폴 윗모습(바퀴 축이 원점, 코가 골 바닥에 앉은 자세). cut: 코 바깥쪽을 깎은 양"""
    a = SP_A[1]
    at = lambda r, s: (r * math.cos(a * DEG) - s * math.sin(a * DEG), r * math.sin(a * DEG) + s * math.cos(a * DEG))      # noqa: E731
    k, low = math.tan(NLEAN * DEG), math.tan(26.0 * DEG)
    nose = [at(RIM_IN, -0.12), at(RIM_IN - 5.5, 5.5 * k - 0.12), at(RIM_IN - 11.0, 2.5), at(RIM_IN - 5.5 * low, -5.5)]
    g = unary_union([Polygon(nose), circ(2.4, SP_O)]).convex_hull.union(circ(SP_H, SP_O, 64))
    g = g.buffer(-0.3, 16).buffer(0.3, 16)
    return g.difference(affinity.translate(circ(99.0).difference(circ(RIM_IN - cut, n=256)), 0.0, 0.0)) if cut else g


@lru_cache(None)
def _rim_metal():
    g = circ(RIM_IN + 1.5, n=256).difference(notch_void())
    shapely.prepare(g)
    return g


@lru_cache(4096)
def stop_ang(rho):
    """바퀴 각이 rho 일 때 멈춤 폴이 코가 골 바닥에 앉은 자세에서 들린 각(도, + 는 코가 들림)"""
    r = rho % (360.0 / NN)
    f = lambda q: affinity.rotate(affinity.rotate(stop_plan(), q, origin=SP_O), -r, origin=(0, 0)).intersection(_rim_metal()).area > 1e-5      # noqa: E731
    lo, hi = -1.5, 6.0
    if f(hi):
        raise RuntimeError("멈춤 폴이 안 들림")
    while hi - lo > 0.002:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) else (lo, m)
    return hi + 0.01


@lru_cache(None)
def stop_local():
    """멈춤 폴 입체(바퀴 축이 원점)"""
    d, h = SP_CH
    m = K.prism(stop_plan(), SP_Z[0], SP_Z[1] - h)
    for i in range(8):
        m = m + K.prism(big(stop_plan(d * (i + 1) / 8 + 0.6)), SP_Z[1] - h - 0.01 + h * i / 8, SP_Z[1] - h + h * (i + 1) / 8)
    return tidy(m)


@lru_cache(None)
def cup_plan():
    """받침판에 솟은 홈: 멈춤 폴의 둥근 뿌리를 감싸고 바퀴가 되돌려 할 때 폴을 버팀(바퀴 축이 원점)"""
    o = (SP_O[0], SP_O[1] + SP_C - 0.05)
    n = pol(RIM_IN, SP_A[1])
    a = math.degrees(math.atan2(n[1] - SP_O[1], n[0] - SP_O[0]))
    ring = circ(RIM_IN - ND - 1.0, n=256).difference(circ(HUB_W + 0.7, n=256))
    g = unary_union([circ(SP_H + SP_C + 5.0, o), affinity.translate(circ(SP_H + SP_C + 5.0, o), -4.0, 0.0)]).intersection(ring).difference(circ(SP_H + SP_C, o, 64))
    slot = Polygon([o, pol(30, a - 7.0, o), pol(30, a + 9.0, o)]).buffer(2.4 + 0.65)
    lip = ring.intersection(Polygon([(0, 0), pol(60, 250.0), pol(60, 265.0), pol(60, 280.0)])).difference(circ(24.0))       # 아래 입술: 바퀴를 씌우기 전에 멈춤 폴의 코가 3도쯤만 처지게 받침
    swept = unary_union([affinity.rotate(stop_plan(), q, origin=SP_O) for q in (-2.2, -1.5, -0.7, 0.0, 3.0, 6.0)]).buffer(0.25)
    lip = lip.difference(swept).difference(Polygon([SP_O, pol(60, a - 3.0, SP_O), pol(60, 80.0, SP_O), pol(60, 170.0, SP_O)]))
    return big(g.difference(slot).union(lip).difference(circ(SP_H + SP_C, o, 64)).buffer(-0.5, 16).buffer(0.5, 16))


# ═════════════════ 입체 ═════════════════
BAR_G = 1.0                                       # 팔 앞면과 두 벽을 가로지르는 꼬치 사이의 틈
ZX_W, ZX_B, ZX_S = WZ1 + AX + SKR, AZ2 + AX + SKR, AZ2 + BAR_G + SKR      # 가로 꼬치 가운데의 높이(바퀴 기둥, 팔 기둥, 두 벽)
BAR_X, BAR_L = 14.6, 50                            # 두 벽을 가로지르는 꼬치의 왼 끝(뒤판에서 잰 가로 자리), 길이
ZX_P = PZ1 + AXP + SKR                             # 폴 핀의 가로 꼬치
POST_UP = SKR + 3.4                               # 가로 꼬치 가운데에서 기둥 끝까지
XA_W, XA_B = 0.0, 0.0                            # 가로 꼬치가 놓인 방향(바퀴 기둥, 팔 기둥)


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


H_BORE = 5.6                                      # 손잡이 속 구멍: 벽 4겹과 구멍 둘레 벽 4겹이 거의 맞닿음
NECK_Z = 4.2                                      # 팔이 지나는 자리의 받침판 두께(팔이 기울어도 여기 안 닿음)
P_BORE = {"바퀴": PW_R - 2 * WALL, "팔": PB_R - 2 * WALL}


@lru_cache(None)
def neck_plan():
    return arm_sweep().buffer(FEN_G).difference(circ(HUB_B + FEN_G + 0.05, F_)).intersection(circ(200.0, F_))


@lru_cache(None)
def base_core():
    """받침판(조립 좌표, 누름 판은 뺌)"""
    m = K.prism(big(base_plan().difference(leaf_cut()).buffer(-1.5).buffer(1.5)), 0.0, Z_BASE) + K.prism(pad_plan(), Z_BASE - 0.01, PAD_T) + K.prism(fence_plan(), Z_BASE - 0.01, FEN_T) + K.prism(tower_plan(), FEN_T - 0.01, ZX_S + POST_UP)
    m = m - K.prism(neck_plan().difference(fence_plan()), NECK_Z, Z_BASE + 0.02)
    for r, zx, a, c, b in ((PW_R, ZX_W, XA_W, (0.0, 0.0), P_BORE["바퀴"]), (PB_R, ZX_B, XA_B, F_, P_BORE["팔"])):
        m = m + _cyl(r, Z_BASE - 0.01, zx + POST_UP, *c) + _cone(r + 0.15, r, Z_BASE - 0.01, Z_BASE + 0.15, *c)
        m = m - cross_hole(zx, a, c) - _cyl(b, 1.6, 60.0, *c)
    m = m + K.prism(cup_plan(), Z_BASE - 0.01, SP_Z[1] - 0.3)
    m = m.translate((*OW, 0.0))
    for r in BAR_R:
        m = m - K.prism(teardrop(K.FIT_D / 2), 0.0, 90.0).rotate((90.0, 0.0, 90.0)).translate((BAR_X - 0.3, OB[1] + r, ZX_S))
    for h in H_B:
        m = m - _cyl(K.FIT_D / 2, -1.0, PAD_T + 1.0, *K.hole(h), 32)
    return m


@lru_cache(None)
def base_asm(bent=True):
    return tidy(base_core() + leaf_solid(bent).translate((*OW, 0.0)))


@lru_cache(None)
def wheel_local():
    m = K.prism(made_teeth().difference(circ(RIM_IN)), TZ0, WZ1) + K.prism(circ(RR, n=256).difference(circ(RIM_IN)), WZR, TZ0 + 0.01) + _cyl(RIM_IN + 0.5, WZ1 - WEB_T, WZ1) + _cyl(HUB_W, WZ0, WZ1)
    m = m + K.prism(circ(RIM_IN + 0.5, n=256).difference(notch_void()), NZ0, WZ1 - WEB_T + 0.01)
    return tidy(m - _cyl(PW_R + CLR, 0.0, 40.0) - _cyl(2.6, 0.0, 40.0, *pol(28.6, 90.0), 32))


@lru_cache(None)
def arm_local():
    g = arm_plan()
    step = Polygon([(-60, LP - BOSS_R - 1.2), (60, LP - BOSS_R - 1.2), (60, LP + 40), (-60, LP + 40)])
    m = K.prism(g, AZ0, AZ1) + K.prism(g.difference(step), AZ1 - 0.01, AZ2)
    m = m + _cyl(PIN_R, AZ1 - 0.01, ZX_P + POST_UP + 0.01, 0.0, LP) + _cone(KN[0], KN[1], ZX_P + POST_UP, ZX_P + POST_UP + 6.0, 0.0, LP) + _cyl(KN[1], ZX_P + POST_UP + 5.99, HTOP, 0.0, LP) - _cyl(H_BORE, AZ0 + 2.4, 60.0, 0.0, LP)
    return tidy(m - _cyl(PB_R + CLR, 0.0, 40.0) - cross_hole(ZX_P, 90.0, (0.0, LP)))


@lru_cache(None)
def pawl_local():
    f = pawl_front()
    for g in slots():                                                        # 코 앞은 앞면까지 메움(뽑을 때 허공에 안 뜨게)
        f = f.difference(g.difference(foot_plan()).buffer(-0.5).buffer(0.5))
    m = K.prism(f, APZ0, PZ1) + K.prism(body_plan().difference(box(HOOD[0] + 3.0, -40, 120, 40)).difference(tip_sweep()).difference(light_plan()), PZ0, APZ0 + 0.01) + K.prism(foot_plan(), FZ0, APZ0 + 0.01)
    hole = circ(DRUM_IN[1], n=256).difference(circ(DRUM_IN[0], n=256)).difference(spine_plan()).buffer(-0.6, 16).buffer(0.6, 16)      # 통 속(뒤쪽이 열린 빈 고리): 무게를 덜어 냄
    return tidy(m - _cyl(PIN_R + CLR, 0.0, 40.0) - K.prism(hole, 0.0, PZ1 - DRUM_T))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def pin_xy(g):
    q = pin_at(g)
    return q[0] + OW[0], q[1] + OW[1]


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T)),
          "바퀴 축 꼬치": cross_sk(ZX_W, XA_W, OW, SK_X), "팔 축 꼬치": cross_sk(ZX_B, XA_B, OB, SK_X), **{f"가로막이 꼬치 {i + 1}": cross_sk(ZX_S, 0.0, (BAR_X + BAR_L / 2, OB[1] + r), BAR_L) for i, r in enumerate(BAR_R)}}
    st.update({f"받침판 꼬치 {h}": _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN) for h in H_B})
    return st


def stop_at(rho):
    """멈춤 폴(조립 좌표): 제 무게로 바퀴 테 안쪽에 얹힌 자세"""
    return stop_local().translate((-SP_O[0], -SP_O[1], 0.0)).rotate((0.0, 0.0, stop_ang(round(rho, 4)))).translate((SP_O[0] + OW[0], SP_O[1] + OW[1], 0.0))


def movers(s):
    g, rho, lam = s
    q = pin_xy(g)
    return {"바퀴": _place(wheel_local(), rho, OW), "멈춤 폴": stop_at(rho), "팔": _place(arm_local(), g, OB), "폴": _place(pawl_local(), lam, q), "폴 핀 꼬치": _place(cross_sk(ZX_P, 90.0, (0.0, LP), SK_P), g, OB)}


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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  fing: 들어가는 손가락 지름
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    G, E, mv = {}, {}, {}
    for nm, (gr, g, _) in bodies.items():
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), rim(g, fine)
        far = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 8.0
        mv[nm] = np.abs((np.roll(A[gr], -1) - A[gr] + math.pi) % (2 * math.pi) - math.pi) * far + np.linalg.norm(np.roll(C[gr], -1, axis=0) - C[gr], axis=1)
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
        co = [dist(at(a, k, J, np.full(len(J), half)), G[b][k]) - half for k in kc]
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
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
            continue
        near = shapely.distance(G[a], G[b])
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(mv[a] + mv[b])]), len(E[a][0]), E[a][2]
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
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽, 앞면 높이). e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    ex = lambda c, a, L: put(box(-L / 2, -SKR, L / 2, SKR), a, c)             # noqa: E731
    w = lambda g: affinity.translate(g, *OW)                                  # noqa: E731
    bars = unary_union([box(BAR_X, OB[1] + r - SKR, BAR_X + BAR_L, OB[1] + r + SKR) for r in BAR_R])
    return {"바퀴": ("W", fat(made_teeth()), WZ1), "팔": ("A", fat(arm_plan()), AZ2), "폴": ("P", fat(pawl_front()), PZ1),
            "손잡이": ("A", fat(circ(PIN_R, (0.0, LP))), HTOP), "폴 핀 꼬치": ("A", ex((0.0, LP), 90.0, SK_P), ZX_P + SKR),
            "높은 벽": ("fix", fat(w(tower_plan())), ZX_S + POST_UP), "가로막이 꼬치": ("fix", bars, ZX_S + SKR),
            "받침판 두꺼운 곳": ("fix", fat(w(pad_plan())), PAD_T),
            "바퀴 기둥": ("fix", fat(circ(PW_R, OW)).union(ex(OW, XA_W, SK_X)), ZX_W + POST_UP), "팔 기둥": ("fix", fat(circ(PB_R, OB)).union(ex(OB, XA_B, SK_X)), ZX_B + POST_UP),
            "울": ("fix", fat(w(fence_plan())), FEN_T), "받침판": ("fix", fat(w(base_plan())), Z_BASE), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0)}


@lru_cache(None)
def pinch_paths():
    """손으로 움직일 수 있는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 볼 방향)]"""
    c, out = cycle(), []
    tr = lambda p, own: [max(LP * abs(b[0] - a[0]), RT * abs(b[1] - a[1]) if own else 0.0) * DEG for a, b in zip(p, p[1:])] + [0.0]   # noqa: E731
    out.append(("손잡이로 한 왕복", c[NS - 1:] + c[:NS], tr(c[NS - 1:] + c[:NS], True), (1,)))
    back = c[NS - 1:]
    cut = next(i for i in range(len(back) - 1, 0, -1) if back[i][2] - back[i - 1][2] > 0.8) if any(b[2] - a[2] > 0.8 for a, b in zip(back, back[1:])) else len(back)
    out.append(("되돌아오다 말고 다시 밂", back[:cut], tr(back[:cut], False), (-1,)))
    for g in (SWING[0], MID, SWING[1]):                                       # 바퀴를 손으로 돌림(팔은 가만히)
        s = Sim(0.0, g)
        s.stroke(SWING[0], SWING[1], NS)
        s.stroke(SWING[1], g, NS)
        p = [(g, s.rho, s.lam)]
        for _ in range(400):
            s.rho += 0.1
            s.settle()
            p.append((g, s.rho, s.lam))
        k = [0] + [i + 1 for i in range(len(p) - 1) if p[i + 1][2] - p[i][2] > 0.8] + [len(p)]
        out.append((f"팔이 {g:.1f}도일 때 바퀴를 손으로 돌림", p, [RT * 0.1 * DEG] * len(p), (1,)))
        for a, b in zip(k, k[1:]):
            if b - a > 20:
                out.append((f"팔이 {g:.1f}도일 때 바퀴를 손으로 되돌림", p[a:b], [RT * 0.1 * DEG] * (b - a), (-1,)))
                break
        q = [(g, p[0][1], p[0][2] - 0.25 * i) for i in range(280)]            # 폴을 손으로 들었다 내림
        out.append((f"팔이 {g:.1f}도일 때 폴을 손으로 들었다 내림", q, [APRON[1] * 0.25 * DEG] * len(q), (1, -1)))
    return out


def pinch(e=0.0, thin=False, step=0.5):
    """공통 셈. 예외 없음: 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌. 돌려줌 {길: {짝: (힘, 벌어진 각, 점, 팔 각)}}"""
    out, B = {}, nip_bodies(e)
    kw = dict(fing=10.0, squeeze=7.5) if thin else {}
    for nm, ps, tr, dirs in pinch_paths():
        P_ = [dict(W=(s[1] * DEG, OW), A=(s[0] * DEG, OB), P=(s[2] * DEG, pin_xy(s[0])), fix=(0.0, (0.0, 0.0))) for s in ps]
        t = np.array(tr)
        q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=step, cyclic=False, dirs=dirs, first=False, open_max=180.0, **kw)      # noqa: B023
        out[nm] = {k: (v["F"], v["ang"], v["pt"], ps[v["at"][0]][0]) for k, v in q.items()}
    return out


# ═════════════════ 누름 판(휘는 판) ═════════════════
LEAF_R, LEAF_T, LEAF_H, LEAF_F = 30.8, 2.4, 12.6, 7.3      # 자리, 두께, 높이, 머리가 테에 닿는 높이
LEAF_A = (60.0, 185.0)                            # 뿌리, 끝(바퀴 축에서 본 방향)
LEAF_D = 1.55                                     # 끼웠을 때 휘는 양
PAD_W = 5.0
LEAF_TOL = (0.1, 0.35)                            # 두께가 얇거나 두껍게 뽑히는 양, 자리가 어긋나 휨이 달라지는 양
E_LO, E_HI, CREEP = 2000.0, 3500.0, 0.3
RHO, G_ACC = 1.24e-3, 9.81e-3
LIM_R = 10.0 / 1.1


def curved_leaf(pts, t, h, E, f_tip, m_tip=0.0):
    """굽은 얇은 판(뿌리 고정)의 평면 뼈대 풀이: (마디마다 옮긴 양과 돈 각, 조각마다 가장 큰 응력)"""
    pts = np.asarray(pts, dtype=float)
    n, A, I = len(pts), t * h, h * t ** 3 / 12.0
    M, el = np.zeros((3 * n, 3 * n)), []
    for e in range(n - 1):
        dx, dy = pts[e + 1] - pts[e]
        L = math.hypot(dx, dy)
        c, s, ea, ei = dx / L, dy / L, E * A / L, E * I
        a, b = 12 * ei / L ** 3, 6 * ei / L ** 2
        kl = np.array([[ea, 0, 0, -ea, 0, 0], [0, a, b, 0, -a, b], [0, b, 4 * ei / L, 0, -b, 2 * ei / L],
                       [-ea, 0, 0, ea, 0, 0], [0, -a, -b, 0, a, -b], [0, b, 2 * ei / L, 0, -b, 4 * ei / L]])
        T = np.zeros((6, 6))
        T[:2, :2] = T[3:5, 3:5] = [[c, s], [-s, c]]
        T[2, 2] = T[5, 5] = 1.0
        ix = np.arange(3 * e, 3 * e + 6)
        M[np.ix_(ix, ix)] += T.T @ kl @ T
        el.append((kl, T, ix))
    F, u = np.zeros(3 * n), np.zeros(3 * n)
    F[-3:] = f_tip[0], f_tip[1], m_tip
    u[3:] = np.linalg.solve(M[3:, 3:], F[3:])
    sg = []
    for kl, T, ix in el:
        f = kl @ (T @ u[ix])
        sg.append(max(abs(m) * t / 2 / I + abs(q) / A for m, q in ((f[2], f[0]), (f[5], f[3]))))
    return u.reshape(n, 3), np.array(sg)


LEAF_PTS = [pol(LEAF_R, LEAF_A[0] + (LEAF_A[1] - LEAF_A[0]) * i / 60) for i in range(61)]


@lru_cache(None)
def leaf_state(E=E_LO, fr=0.0, t=LEAF_T, d=LEAF_D, h=LEAF_H):
    """누름 판을 d mm 눌러 넣었을 때: (바퀴 테를 미는 힘, 옮긴 모양, 뿌리 쪽 가장 큰 응력). fr: 테와의 마찰(+ 는 바퀴가 시계 방향으로 돌 때)"""
    a = LEAF_A[1] * DEG
    er, et = (math.cos(a), math.sin(a)), (math.sin(a), -math.cos(a))
    f = (-er[0] + fr * et[0], -er[1] + fr * et[1])
    arm = RIM_IN - LEAF_R
    u, sg = curved_leaf(LEAF_PTS, t, h, E, f, arm * _x(er, f))
    q = (u[-1, 0] - u[-1, 2] * arm * er[1], u[-1, 1] + u[-1, 2] * arm * er[0])
    N = d / -(q[0] * er[0] + q[1] * er[1])
    return N, u * N, float(sg.max()) * N


@lru_cache(None)
def _bend():
    """눌린 꼴에서 머리가 바퀴 테에 겹치지 않고 닿을 때까지의 배수"""
    lo, hi = 0.8, 1.3
    for _ in range(20):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if leaf_plan(m).within(circ(RIM_IN - 0.002, n=256)) else (m, hi)
    return hi


def leaf_plan(bent=True, cut=0.0):
    """누름 판 윗모습(바퀴 축이 원점). bent: 바퀴를 끼워 눌린 꼴, cut: 머리를 깎은 양(윗면 비탈)"""
    pts, a = np.array(LEAF_PTS), LEAF_A[1]
    u = leaf_state()[1] * (_bend() if bent is True else float(bent))
    line = LineString(pts + u[:, :2]).buffer(LEAF_T / 2, cap_style=2)
    top = RIM_IN + LEAF_D - cut
    pad = affinity.rotate(box(LEAF_R - LEAF_T / 2, -PAD_W / 2, top, PAD_W / 2).intersection(circ(PAD_W, (top - PAD_W, 0.0)).union(box(0, -9, top - PAD_W + 1.0, 9))), a, origin=(0, 0)) if top > LEAF_R + 1.2 else Point(pol(LEAF_R, a)).buffer(LEAF_T / 2)
    c = pts[-1]
    pad = affinity.translate(affinity.rotate(pad, u[-1, 2], origin=tuple(c), use_radians=True), u[-1, 0], u[-1, 1])
    return unary_union([line, pad])


@lru_cache(None)
def leaf_cut():
    """누름 판 둘레로 받침판을 도려낸 자리(바퀴 축이 원점)"""
    a0, a1 = LEAF_A[0] - 1.0, LEAF_A[1] + 11.0
    a = [a0 + (a1 - a0) * i / 60 for i in range(61)]
    g = Polygon([pol(RIM_IN + LEAF_D + 2.0, q) for q in a] + [pol(LEAF_R - LEAF_T / 2 - 2.4, q) for q in a[::-1]])
    return g


@lru_cache(None)
def leaf_root():
    a0, r0, r1 = LEAF_A[0], LEAF_R - LEAF_T / 2 - 3.0, RIM_IN - 2.0
    g = Polygon([pol(r, a0 + d) for r, d in ((r0, 0.6), (r1, 0.6), (r1 + 0.2, -6.0), (r1, -14.0), (r0, -14.0))])
    return g


@lru_cache(None)
def leaf_solid(bent=True):
    """누름 판과 뿌리 덩이(바퀴 축이 원점). 머리는 작은 톱니 띠보다 아래에서만 테에 닿고, 그 위쪽은 깎아 바퀴가 위에서 밀어 넣어지게"""
    m, n = K.prism(leaf_plan(bent), 0.0, LEAF_F), 10
    h = (LEAF_H - LEAF_F) / n
    for i in range(n):
        m = m + K.prism(leaf_plan(bent, ND + 0.8 + h * i), LEAF_F - 0.01 + h * i, LEAF_F + h * (i + 1))
    return m + K.prism(leaf_root(), 0.0, LEAF_H)


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
R_J, R_B, R_P = PW_R + CLR, PB_R + CLR, PIN_R + CLR   # 바퀴·팔·폴 구멍 반지름


@lru_cache(None)
def masses():
    """속이 꽉 찬 무게(g)와 무게 중심(부품 좌표)"""
    out = {}
    for nm, m in (("바퀴", wheel_local()), ("팔", arm_local()), ("폴", pawl_local())):
        t = K.to_mesh(m)
        out[nm] = (float(t.volume) * RHO, tuple(float(v) for v in t.center_mass))
    return out


def cg_arm(lam):
    """폴 무게가 코를 바퀴 쪽으로 누르는 팔(mm)"""
    c = masses()["폴"][1]
    return -(c[0] * math.cos(lam * DEG) - c[1] * math.sin(lam * DEG))


def contact(s, off=(0.0, 0.0), e=0.0):
    """그 자세에서 코가 바퀴에 닿은 점과 폴이 받는 쪽 법선, 폴 핀(바퀴 축이 원점), 남은 틈"""
    q = pin_at(s[0], off)
    c = pol(L_NOSE, s[2], q)
    a = affinity.rotate(Point(c), -s[1], origin=(0, 0))
    b = teeth_outline().exterior
    p = b.interpolate(b.project(a))
    d = math.hypot(a.x - p.x, a.y - p.y)
    n = pol(1.0, math.degrees(math.atan2(a.y - p.y, a.x - p.x)) + s[1])
    return (c[0] - n[0] * d, c[1] - n[1] * d), n, q, d - RN - 2 * e


def slide_rows(c=None, off=(0.0, 0.0), e=0.0):
    """되돌아올 때 폴이 이를 타고 넘는 자세마다: (팔 각, 이 힘 1 이 폴을 드는 팔, 마찰 1 이 드는 팔, 이 힘이 바퀴를 거꾸로(시계) 끄는 팔, 마찰의 그 팔, 무게 팔)"""
    c, out = c or cycle(), []
    for s0, s1 in zip(c[NS - 1:], c[NS:]):
        p, n, q, gap = contact(s1, off, e)
        if gap > 0.03 or s0[2] - s1[2] < 0.002:                               # 들리는 걸음만(내려앉는 걸음은 무게가 함)
            continue
        t = (n[1], -n[0])                                                     # 폴이 받는 마찰: 코가 시계 쪽으로 가므로 반시계 쪽
        if _x(p, t) < 0:
            t = (-t[0], -t[1])
        r = (p[0] - q[0], p[1] - q[1])
        out.append((s1[0], -_x(r, n), -_x(r, t), _x(p, n), _x(p, t), cg_arm(s1[2])))
    return tuple(out)


ALL_OFF = [(0.0, 0.0)] + [pol(2 * CLR, 45.0 * i) for i in range(8)]


@lru_cache(None)
def slide_lock():
    """되돌아올 때 폴이 이를 타 넘지 못하고 버티기 시작하는 마찰 계수(굴대 틈이 여덟 방향으로 몰렸을 때까지)"""
    v = 99.0
    for o in ALL_OFF:
        for _, b, f, *_ in slide_rows(cycle(0.0, o), o):
            v = min(v, b / (R_P - f) if f < R_P and b > 0 else (0.0 if b <= 0 else 99.0))
    return v


@lru_cache(None)
def drag(mu):
    """이를 타고 넘는 폴이 바퀴를 거꾸로(시계) 끄는 돌림힘의 가장 큰 값"""
    best = 0.0
    for _, b, f, bn, bt, arm in slide_rows():
        den = b + mu * f - mu * R_P
        if den <= 0:
            return float("inf")
        best = max(best, masses()["폴"][0] * G_ACC * arm / den * abs(bn + mu * bt))
    return best


@lru_cache(None)
def drop_margin(mu):
    """폴이 제 무게로 내려오는 힘과 핀 마찰의 비(가장 나쁜 자세)"""
    return min(cg_arm(s[2]) / (mu * R_P) for s in cycle())


# ── 바퀴 속 멈춤 폴 ──
def stop_roll(e=0.0):
    """되돌아오는 폴에 끌려 바퀴가 뒤로 밀릴 수 있는 가장 큰 각(도): 작은 톱니 한 칸과, 멈춤 폴의 뿌리가 받침 홈에서 노는 양(e: 윤곽이 한쪽으로 통통한 양)"""
    return 360.0 / NN + max(SP_C - 2 * e, 0.0) / (RIM_IN - ND) / DEG


@lru_cache(None)
def stop_mass():
    t = K.to_mesh(stop_local())
    return float(t.volume) * RHO, tuple(float(v) for v in t.center_mass)


def stop_line():
    """코 끝에서 본 뿌리의 방향이 바퀴 둘레 방향(접선)과 이루는 각(도), 코와 뿌리 사이"""
    n = pol(RIM_IN - ND / 2, SP_A[1])
    v, t = (SP_O[0] - n[0], SP_O[1] - n[1]), pol(1.0, SP_A[1] - 90.0)
    L = math.hypot(*v)
    return math.degrees(math.acos((v[0] * t[0] + v[1] * t[1]) / L)), L


def stop_drop(mu):
    """멈춤 폴이 제 무게로 내려앉는 힘과 뿌리 마찰의 비(코가 가장 높이 들렸을 때와 앉았을 때의 작은 값)"""
    c = stop_mass()[1]
    v = [c[0] - SP_O[0], c[1] - SP_O[1]]
    return min((v[0] * math.cos(a * DEG) - v[1] * math.sin(a * DEG)) / (mu * SP_H) for a in (-1.0, 0.0, 2.0))


def stop_drag(mu):
    """바퀴가 제 방향으로 돌 때 멈춤 폴이 붙잡는 돌림힘(가장 가파르게 볼 때)"""
    g, L = stop_line()
    f = math.atan(ND / (2 * math.pi * (RIM_IN - ND) / NN - ND * math.tan(NLEAN * DEG)))
    N = stop_mass()[0] * G_ACC * (stop_mass()[1][0] - SP_O[0] + mu * SP_H) / (L * math.cos(g * DEG - f))
    return N * (math.sin(f) + mu * math.cos(f)) * RIM_IN


# ── 손잡이로 팔을 밀기 ──
FING_L, FING_NEED = 15.0, 13.2                    # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1
Z_H = HTOP - FING_L / 2                           # 손가락이 미는 높이
SLANT = {"곧게": (0.0, 0.0), "위로 15도": (15.0, 0.0), "아래로 15도": (-15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}


def arm_fric(z, side, fwd, e=0.0):
    """손 힘 1 이 만드는 마찰 팔의 합(마찰 1 에)과 돌리는 팔. 손잡이가 앞으로 나와 있어 팔이 비틀려 기우는 것은 팔 아래 둥근 끝의 뒷면 가장자리(반지름 HUB_B)와 그 앞을 가로지르는 꼬치의 끝(가운데에서 SK_X / 2)이 짝으로 버티고(가로막이 꼬치보다 먼저 닿음), 앞뒤로 미는 힘은 두 벽의 꼬치(먼 쪽)와 둥근 끝이 나눠 받음"""
    c, s = math.cos(fwd * DEG), abs(math.sin(fwd * DEG))
    far = SK_X / 2
    twist = c * (z - (AZ0 + AZ2) / 2) / (HUB_B + far)
    bar = s * (LP + HUB_B) / (BAR_R[0] + HUB_B)
    return c * (R_B + e) + twist * (HUB_B + far) + bar * BAR_R[-1] + abs(bar - s) * HUB_B, LP * c * math.cos(side * DEG)


@lru_cache(None)
def push_rows():
    """왼쪽으로 미는 동안 폴이 이를 미는 자세마다: (팔 각, 미는 힘 줄에서 팔 받침점까지, 바퀴 축까지, 이의 곧은 면이 코를 이골 안으로 끌어들이는 각)"""
    out, c = [], cycle()
    a, b = np.array([RR, 0.0]), np.array(pol(RT, -D_TIP))
    f = (b - a) / np.hypot(*(b - a))
    for s0, s1 in zip(c[:NS], c[1:NS]):
        if s1[1] - s0[1] < 0.01:
            continue
        q = pin_at(s1[0])
        n = pol(L_NOSE, s1[2], q)
        u = ((n[0] - q[0]) / L_NOSE, (n[1] - q[1]) / L_NOSE)
        k = round((math.degrees(math.atan2(n[1], n[0])) - s1[1]) / PIT)
        g = pol(1.0, math.degrees(math.atan2(f[1], f[0])) + s1[1] + k * PIT)
        out.append((s1[0], abs(_x((F_[0] - q[0], F_[1] - q[1]), u)), abs(_x(n, u)), math.degrees(math.asin(-(u[0] * g[0] + u[1] * g[1])))))
    return tuple(out)


def pawl_force(mu, hand=HOLD, hold=HOLD, brake_=0.0):
    """폴이 이를 미는 가장 큰 힘: 손잡이를 hand 로 밀고 바퀴 이끝을 hold 까지 붙잡음. 거꾸로 바퀴를 손으로 돌려 폴을 미는 때까지"""
    best = 0.0
    for _, al, aw, _ in push_rows():
        a = min(hand * LP / max(al - mu * (R_P + R_B), 1.0), (hold * (RT + mu * R_J) + brake_) / max(aw - mu * (R_P + R_J), 1.0))
        best = max(best, a)
    return best


def leaf_n(mu, weak, cw):
    """누름 판이 바퀴 테를 미는 힘. weak: 무른 플라스틱, 얇게 뽑힘, 자리가 어긋나 덜 휨, 30퍼센트 늘어짐이 모두 겹친 때. cw: 바퀴가 거꾸로(시계 방향) 돌려 할 때"""
    t, d = LEAF_TOL
    s = mu if cw else -mu
    return float(leaf_state(E_LO, s, LEAF_T - t, LEAF_D * (1 - CREEP) - d)[0] if weak else leaf_state(E_HI, s, LEAF_T + t, LEAF_D + d)[0])


def brake(mu, weak, cw):
    """누름 판이 바퀴를 붙잡는 돌림힘: 테 마찰, 그 힘이 굴대에서 만드는 마찰(n206 과 같음), 바퀴 무게가 누르는 축 마찰(약하게 볼 때는 속을 덜 채우므로 절반만)"""
    return mu * (leaf_n(mu, weak, cw) * (RIM_IN + R_J) + (0.5 if weak else 1.0) * masses()["바퀴"][0] * G_ACC * R_J)


@lru_cache(None)
def hand_need(mu, z, side=0.0, fwd=0.0, load=1.0, e=0.0):
    """바퀴 이끝에 load 뉴턴 짐을 단 채 천천히 미는 손 힘의 가장 큰 값(누름 판, 핀, 두 굴대 마찰, 무게까지)"""
    f, arm = arm_fric(z, side, fwd, e)
    w = {k: v[0] * G_ACC for k, v in masses().items()}
    wt = (w["팔"] * masses()["팔"][1][1] + w["폴"] * LP) * math.sin(-SWING[0] * DEG)
    tb = brake(mu, False, False) + stop_drag(mu) + load * (RT + mu * R_J)
    best = 0.0
    for _, al, aw, _ in push_rows():
        p = tb / max(aw - mu * (R_P + R_J + 2 * e), 1e-3)
        best = max(best, p * (al + mu * (R_P + R_B)) + mu * R_B * (w["팔"] + w["폴"]) + wt)
    return best / (arm - mu * f) if arm > mu * f else float("inf")


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰: 손잡이(쥔 높이와 비스듬한 쪽마다), 폴이 바퀴를 미는 동안"""
    out = {}
    for e in (-0.3, 0.0, 0.3):
        for zn, z in (("손잡이 가운데", Z_H), ("손잡이 끝", HTOP)):
            for sn, (a, b) in SLANT.items():
                f, arm = arm_fric(z, a, b, e)
                out[zn + " " + sn] = min(out.get(zn + " " + sn, 99.0), arm / f)
        out["폴이 바퀴를 밀 때"] = min(out.get("폴이 바퀴를 밀 때", 99.0), min(r[2] for r in push_rows()) / (R_P + R_J + 2 * e))
    return out


# ═════════════════ 뽑기 오차 ═════════════════
def _rob(part, of=2):
    """모든 윤곽이 한쪽으로 e 통통하고 축 사이가 d 어긋난 채(굴대 틈까지 여덟 쪽) 한 왕복: [(e, 축이 밀린 양, 한 왕복에 돈 각의 최소, 최대, 타 넘을 때 버티기 시작하는 마찰의 최소)]. 팔이 벽에 먼저 닿는 만큼 흔들림도 줄임"""
    out = []
    for e, d in ((0.3, 0.3), (-0.3, 0.3), (0.2, 0.3), (-0.2, 0.3), (0.0, 0.3), (0.3, 0.0), (-0.3, 0.0))[part::of]:
        cut = 2 * e / STOP[0] / DEG
        sw, got, lk = (SWING[0] + cut, SWING[1] - cut), [], 99.0
        r = d + 2 * CLR - 2 * min(e, 0.0)
        for i in range(8):
            o = pol(r, 45.0 * i)
            s = Sim(e, sw[0], o)
            s.stroke(*sw, NS)
            s.stroke(*sw[::-1], NS)
            back = 0.0
            for roll in (0.0, stop_roll(e), 0.0, stop_roll(e)):                 # 되돌아올 때 바퀴가 가만히 있거나, 멈춤 폴에 걸릴 때까지 끝까지 뒤로 밀리거나
                r0, c = s.rho, s.stroke(*sw, NS)
                got.append(s.rho - r0 + back)
                s.rho -= roll
                s.settle()
                c, back = c + s.stroke(*sw[::-1], NS), -roll
            for _, b, f, *_ in slide_rows(tuple(c), o, e):
                lk = min(lk, b / (R_P - f) if f < R_P and b > 0 else (0.0 if b <= 0 else 99.0))
        out.append((e, d, min(got), max(got), lk))
    return out


def rob_0():
    return _rob(0)


def rob_1():
    return _rob(1)


# ═════════════════ 빠르게 흔들 때(시간 흉내) ═════════════════
def fast_sim(rps, mu, slam, n=4, dt=5e-4, e=0.0, off=(0.0, 0.0), roll=0.0):
    """팔을 1초에 rps 번 왕복(slam: 고른 빠르기로 가다 끝에서 갑자기 되돌아옴): 폴은 무게로 떨어지고(핀 마찰과 폴 핀이 휘두르는 관성을 뺌), 바퀴는 제 힘으로 더 돌다 누름 판에 멈춤(n206 의 셈). roll: 폴이 되돌아올 때 바퀴를 멈춤 폴에 걸리는 데까지 그만큼 뒤로 끎. 돌려줌: 왕복마다 돈 각(팔이 왼쪽 끝에 닿은 때부터 다음에 닿은 때까지가 아니라 오른쪽 끝에서 오른쪽 끝까지)"""
    def about(m):
        t = K.to_mesh(m)
        t.density = RHO
        return float(t.moment_inertia[2, 2] + t.mass * (t.center_mass[0] ** 2 + t.center_mass[1] ** 2))
    Iw, Ip, (mp, cp) = about(wheel_local()), about(pawl_local()), masses()["폴"]
    s = Sim(e, SWING[0], off)
    s.stroke(*SWING, NS)
    s.stroke(*SWING[::-1], NS)
    top = s.rho
    s.rho -= roll
    s.settle()
    A, N = (SWING[1] - SWING[0]) / 2, int(round(1.0 / rps / dt))
    gg = lambda t: MID + A * (1 - 2 * abs(1 - 2 * (t % 1.0))) if slam else MID - A * math.cos(2 * math.pi * t)      # noqa: E731
    tb, v, vw, marks, w0, past = brake(mu, True, False), 0.0, 0.0, [s.rho], 2 * math.pi * rps, [s.rho] * 10      # tb: 누름 판이 가장 약할 때
    for i in range(1, n * N + 1):
        r0, lam = s.rho, s.lam
        if vw > 0:
            vw = max(0.0, vw - tb * 1e6 / Iw * dt)
            s.rho += vw * dt / DEG
        r1 = s.rho
        acc = (0.0, 0.0)
        if not slam:
            ph = 2 * math.pi * i / N
            al, om, g_ = A * DEG * w0 * w0 * math.cos(ph), A * DEG * w0 * math.sin(ph), gg(i / N) * DEG
            q = (-LP * math.sin(g_), LP * math.cos(g_))
            acc = (-al * q[1] - om * om * q[0], al * q[0] - om * om * q[1])
        f = (-acc[0], -9810.0 - acc[1])
        r = pol(math.hypot(cp[0], cp[1]), math.degrees(math.atan2(cp[1], cp[0])) + lam)
        tq = mp * _x(r, f)                                                    # + 면 반시계(내려앉는 쪽)
        fr = mu * R_P * mp * math.hypot(*f)
        v += (tq - (fr if v >= 0 else -fr)) / Ip * dt
        want = lam + v * dt / DEG
        top = max(top, s.rho)
        if roll and vw <= 0 and gg(i / N) < s.g:                             # 되돌아오는 폴이 바퀴를 뒤로 끎(멈춤 폴에 걸리는 데까지)
            s.rho = r1 = max(top - roll, s.rho - 0.1)
        s.step(gg(i / N))                                                     # step 은 닿는 데까지 내려앉힘
        if s.lam > want:                                                      # 아직 떨어지는 중
            s.lam = max(want, lam) if not s.hit(max(want, lam)) else s.lam
        else:
            v = 0.0
        if s.rho > r1 + 1e-9:
            vw = max(vw, (s.rho - past[-10]) * DEG / (10 * dt))              # 0.005초 동안의 고른 빠르기(닿음을 0.01도 칸으로 풀어 한 걸음만 보면 튐)
        past.append(s.rho)
        if i % N == 0:
            marks.append(s.rho)
    return [b - a for a, b in zip(marks, marks[1:])]


def fast_table():
    return {(mu, sl, roll): fast_sim(2.0, mu, sl, roll=roll) for mu in (0.2, 0.5, 0.77) for sl in (False, True) for roll in (0.0, stop_roll())}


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


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return _w(2 * r, 2 * b)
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


@lru_cache(None)
def pawl_rows(fp):
    """폴의 실제 입체를 1 mm 마다 잘라(겉 1.2 mm 만 세고 속은 빈 것으로) (발 끝을 앞으로 50 뉴턴 당길 때, 이를 fp 로 밀 때)의 가장 큰 응력과 자리"""
    m, a, b = pawl_local().rotate((0.0, -90.0, 0.0)), (0.0, 0.0), (0.0, 0.0)
    for x in np.arange(PIN_R + CLR + 1.0, HOOD[1] - 1.5, 1.0):
        q = K.D.man_slice(m, float(x)).buffer(0)
        n = q.buffer(-SKIN)
        sh = q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))      # 앞뒤 1.2, 옆 1.6 만 셈
        fw = HOLD * (APRON[1] - x) / zmod_axis(sh, 90.0)
        a = max(a, (fw, float(x)))
        if x < L_NOSE - 4.0:
            ps = [p for p in getattr(q, "geoms", [q])]
            y = sum(p.centroid.y * p.area for p in ps) / q.area
            b = max(b, (fp * (abs(y) + 0.5 * R_P) / zmod_axis(sh, 0.0) + fp / sh.area, float(x)))
    return a, b


def web_plate(F, t):
    """바퀴 앞판: 안쪽은 통에, 바깥쪽은 두꺼운 테에 붙은 고리판. 테의 한 곳을 앞으로 F 로 당길 때(테가 통에 대해 기울며 밀림) 안쪽 가장자리의 응력"""
    a, b = RIM_IN, HUB_W
    L = a - b
    m, v = 6 * a / L ** 2 - 2 / L, 12 * a / L ** 3 - 6 / L ** 2               # 기운 각 1 에 안쪽 가장자리의 굽힘과 전단(너비 1 의 띠)
    top = F * RT / (math.pi * b * (v * b + m)) * m + F / (2 * math.pi * b) * L / 2
    return 6 * top / t ** 2


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.5
    fp = max(pawl_force(m, brake_=brake(m, False, False)) for m in (0.0, 0.2, 0.3, 0.5))
    zb, nz = (max(FZ0, TZ0) + WZ1) / 2, WZ1 - FZ0
    a, b = np.array([RR, 0.0]), np.array(pol(RT, -D_TIP))
    d = (b - a) / np.hypot(*(b - a))
    n = np.array([d[1], -d[0]]) if d[0] * a[1] - d[1] * a[0] <= 0 else np.array([-d[1], d[0]])
    n = n if n[1] > 0 else -n                                                 # 이의 곧은 면을 미는 쪽(반시계)
    pt = a + d * (RC - RR) / max(d[0], 1e-9)
    tooth = _fem(made_teeth().intersection(box(RR - 3.0, -8.0, 60.0, 12.0)), lambda x, y: x < RR - 2.2, tuple(pt + n * 0.2), tuple(n * fp), nz)
    nose = _fem(foot_plan().intersection(box(60.0, -14.0, 80.0, 6.0)), lambda x, y: y < -11.5, (L_NOSE + RN * 0.7, 0.0), (-fp, 0.0), nz)
    dp, da = drilled(PIN_R, H_BORE), drilled(PW_R, P_BORE["바퀴"])
    pn = HOLD * (APRON[1] + BOSS_R) / (BOSS_R + SKR / 2)                      # 폴 코를 앞으로 당길 때 핀의 가로 꼬치
    wn = max(HOLD * (RT + HUB_W) / HUB_W, HOLD * (RT + HUB_W) / (HUB_W + PW_R) * 2)      # 바퀴 테를 앞으로 당길 때 가로 꼬치(양쪽으로 받을 때, 한쪽만 받을 때의 두 배)
    bw = [q + HUB_B for q in BAR_R]
    bn = HOLD * (LP + HUB_B) * sum(bw) / sum(q * q for q in bw)               # 손잡이를 앞으로 당길 때 가로막이 꼬치 셋이 받는 힘(팔 아래 끝을 축으로 기울며 나눠 받음)
    b1 = 1.15 * HOLD * (LP + HUB_B) * bw[-1] / sum(q * q for q in bw)         # 맨 위 꼬치가 받는 몫(15퍼센트 더)
    span = 2 * (WAIST + FEN_G) + (BAR_R[-1] * (SWING[1] - SWING[0]) * DEG)
    # 바퀴를 거꾸로 50 뉴턴으로 비틀 때: 작은 톱니가 멈춤 폴의 코를 미는 힘
    fb, sb = HOLD * RT / (RIM_IN - ND), SP_Z[1] - SP_CH[1] - max(NZ0, SP_Z[0])
    rim_ = circ(RR, n=256).difference(notch_void()).intersection(affinity.rotate(box(28, -7, 40, 7), 0.0, origin=(0, 0)))
    fd = (math.sin(NLEAN * DEG) * fb, math.cos(NLEAN * DEG) * fb)
    notch = _fem(rim_, lambda x, y: x > RR - 0.3, (RIM_IN - ND * 0.5, ND * 0.5 * math.tan(NLEAN * DEG) + 0.1), fd, sb, 0.05)
    sp = affinity.rotate(stop_plan(), -SP_A[1], origin=(0, 0))
    tip = _fem(sp.intersection(box(20, -9.0, 40, 9)), lambda x, y: y < -8.6, (RIM_IN - ND * 0.6, ND * 0.6 * math.tan(NLEAN * DEG) - 0.1), (-fd[0], -fd[1]), sb)
    ga, Ls = stop_line()
    cw = zmod_axis(cup_plan(), 90.0)
    return [
        ("손잡이 뿌리(옆으로)", kt * HOLD * (Z_H - AZ1) / tube(PIN_R, H_BORE), LIM_X),
        ("손잡이의 가로 꼬치 구멍 자리(옆으로, 폴을 앞으로 당기는 힘까지)", HOLD * (Z_H - ZX_P) / dp[0] + pn / dp[1], LIM_X),
        ("손잡이 가는 곳", kt * HOLD * (Z_H - ZX_P - POST_UP) / tube(KN[1], H_BORE), LIM_X),
        ("폴 핀 뿌리(폴이 미는 힘과 손 힘)", kt * (HOLD * (Z_H - AZ1) + fp * ((PZ0 + PZ1) / 2 - AZ1)) / tube(PIN_R, H_BORE), LIM_X),
        ("팔을 앞으로 당김(가로막이 꼬치 자리)", HOLD * (LP - BAR_R[-1]) / slab(2 * WAIST, AZ2 - AZ0), LIM_P),
        ("팔 끝의 얇은 곳(앞이나 뒤로)", HOLD * (BOSS_R + 1.2) / slab(2 * NECK, AZ1 - AZ0), LIM_P),
        ("팔을 뒤로 밂(받침판 위 끝에 걸림)", HOLD * (LP - (TOWER[1] - OB[1])) / slab(2 * WAIST, AZ2 - AZ0), LIM_P),
        ("팔이 벽에 닿은 채 옆으로", kt * HOLD * (LP - STOP[0]) / slab(AZ2 - AZ0, 2 * WAIST, SKIN, WALL), LIM_P),
        ("팔의 비틀림(전단을 당김으로 고침)", math.sqrt(3) * HOLD * (Z_H - (AZ0 + AZ2) / 2) / (2 * (2 * NECK - WALL) * (AZ2 - AZ0 - SKIN) * SKIN), LIM_P),
        ("가로막이 꼬치(손잡이를 앞으로)", b1 * span / 4 / skw, LIM_SK),
        ("높은 벽 뿌리(팔이 멈춤에 닿은 채 옆으로)", kt * HOLD * LP / STOP[0] * (AZ2 - Z_BASE) / slab(STOP[1] - STOP[0] + 8.0, 9.0, WALL, WALL), LIM_X),
        ("바퀴 기둥 뿌리(폴이 미는 힘과 바퀴를 옆으로 미는 손)", kt * ((fp + HOLD) * (zb - Z_BASE) + HOLD * 5.0) / tube(PW_R, P_BORE["바퀴"]), LIM_X),
        ("팔 기둥 뿌리(손잡이를 옆으로)", kt * (2 * HOLD * ((AZ0 + AZ2) / 2 - Z_BASE) + HOLD * 5.0) / tube(PB_R, P_BORE["팔"]), LIM_X),
        ("바퀴 기둥의 가로 꼬치 구멍 자리(바퀴 테를 앞으로)", wn / da[1] + wn / 2 * PW_R / da[0], LIM_X),
        ("바퀴 축 꼬치(바퀴 테를 앞으로)", wn / 2 * 1.5 / skw, LIM_SK),
        ("폴 핀 꼬치(폴 코를 앞으로)", pn / 2 * 1.5 / skw, LIM_SK),
        ("폴 몸통(코를 앞으로)", pawl_rows(fp)[0][0], LIM_P),
        ("폴 몸통(이를 미는 힘)", pawl_rows(fp)[1][0], LIM_P),
        ("폴 코(유한 요소)", nose, LIM_P),
        ("바퀴 이(유한 요소)", tooth, LIM_P),
        ("바퀴 앞판(테를 앞이나 뒤로)", web_plate(HOLD, WEB_T), LIM_P),
        ("받침판(손잡이를 앞으로 당길 때 높은 벽과 꼬치 사이)", bn / 2 * 20.0 / slab(40.0, Z_BASE, 0.0), LIM_P),
        ("바퀴 속 작은 톱니(바퀴를 거꾸로, 유한 요소)", notch, LIM_P),
        ("멈춤 폴의 코(바퀴를 거꾸로, 유한 요소)", tip, LIM_P),
        ("멈춤 폴 몸통(바퀴를 거꾸로)", fb * math.sin(max(ga - NLEAN, 0.0) * DEG) * Ls / slab(SP_Z[1] - SP_Z[0], 2 * SP_H - 1.6, SKIN, WALL) + fb / (2 * WALL * (SP_Z[1] - SP_Z[0])), LIM_P),
        ("멈춤 폴 받침 홈의 뿌리(바퀴를 거꾸로)", kt * fb * (sum(SP_Z) / 2 - Z_BASE + 1.5) / cw, LIM_X),
        ("바퀴 기둥 뿌리(바퀴를 거꾸로)", kt * (HOLD + fb) * (WZ1 - Z_BASE) / tube(PW_R, P_BORE["바퀴"]), LIM_X),
        ("누름 판이 늘 휘어 있을 때", max(float(leaf_state(E_HI, s * m, LEAF_T + LEAF_TOL[0], LEAF_D + LEAF_TOL[1])[2]) for s in (1, -1) for m in (0.0, 0.2, 0.3, 0.5)), LIM_R),
    ]


# ═════════════════ 입체로 확인 ═════════════════
ASM = NS + 90                                     # 조립할 때의 자세(되돌아오는 길 가운데)
DRAW = NS + 60


BARS = tuple(f"가로막이 꼬치 {i + 1}" for i in range(len(BAR_R)))


def all_solids(s):
    return {**statics(), **movers(s)}


def _over(part, of=2):
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수, 바퀴를 1.5도 되돌렸을 때 폴이 파고드는 부피의 최솟값(미는 자세만))"""
    c, st = cycle(), statics()
    idx = sorted({*range(0, 2 * NS, 9), 0, NS - 1, NS, 2 * NS - 1})[part::of]
    worst, who, bite = 0.0, "", 1e9
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b]) if {a, b} != {"뒤판", "바닥판"} else 0.0
            if v > worst:
                worst, who = v, f"{a}~{b}"
    for i in idx:
        m = movers(c[i])
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(팔 {c[i][0]:.1f}도)"
        if i < NS and c[i][1] > c[0][1] + 0.1:                                # 폴이 바퀴를 밀고 있는 자세
            bite = min(bite, hit(m["폴"], _place(wheel_local(), c[i][1] - 1.5, OW)))
    return worst, who, len(idx), bite


def over_0():
    return _over(0)


def over_1():
    return _over(1)


@lru_cache(None)
def stop_fall():
    """바퀴가 없을 때 멈춤 폴의 코가 받침 입술에 얹힐 때까지 처지는 각(도)"""
    return next(q * 0.1 for q in range(150) if affinity.rotate(stop_plan(), -q * 0.1, origin=SP_O).intersection(cup_plan()).area > 0.02)


@lru_cache(None)
def stop_solid():
    """멈춤 폴을 입체로: (바퀴가 도는 여러 자세에서 바퀴·받침판과 겹친 부피의 최대, 골에 앉은 채 바퀴만 뒤로 0.6도 돌렸을 때 겹치는 부피의 최소, 바퀴를 씌울 때 코 앞쪽 비탈의 맨 앞이 톱니 이마보다 안쪽에 있는 양)"""
    a, b = 0.0, 1e9
    w, base = wheel_local(), base_asm()
    for k in range(0, 17):
        rho = 0.25 * k
        p, wh = stop_at(rho), _place(w, rho, OW)
        a = max(a, hit(p, wh), hit(p, base))
    for rho in (0.0, 360.0 / NN, 180.0):
        b = min(b, hit(stop_at(rho), _place(w, rho - 0.6, OW)))
    c = np.array(K.to_mesh(stop_local().trim_by_plane((0.0, 0.0, 1.0), SP_Z[1] - 0.05)).vertices)
    lim = affinity.rotate(big(stop_plan(SP_CH[0])), -stop_fall(), origin=SP_O)
    return a, b, RIM_IN - ND - max(math.hypot(*q) for q in shapely.get_coordinates(lim)), len(c)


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
    for i in (0, NS // 2, NS - 1, NS + 90):
        d = movers(cycle()[i])
        for nm, oth in (("바퀴", [st["바퀴 축 꼬치"]]), ("팔", [st["팔 축 꼬치"], *(st[k] for k in BARS)]), ("폴", [d["폴 핀 꼬치"]]), ("멈춤 폴", [d["바퀴"]])):
            z, v = _first(d[nm], oth)
            a, b = out.get(nm, (0.0, 1e9))
            out[nm] = (max(a, z), min(b, v))
        for nm, own in (("폴 핀 꼬치", d["팔"]),):
            out[nm + "를 앞으로"] = _first(d[nm], [own])
    for nm in ("바퀴 축 꼬치", "팔 축 꼬치", *BARS):
        out[nm + "를 앞으로"] = _first(st[nm], [st["받침판"]])
    return out


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


TILT = {"바퀴": min(2 * CLR / (WZ1 - WZ0), 2 * AX / (HUB_W + SKR)) / DEG, "폴": min(2 * CLR / (PZ1 - PZ0), 2 * AXP / (BOSS_R + SKR)) / DEG}


@lru_cache(None)
def tilt_gaps():
    """바퀴와 폴을 틈만큼 여덟 방향으로 기울였을 때: (이웃과의 가장 가까운 거리와 짝, 이와 발이 겹쳐 무는 두께의 최소, 앞 가리개와 바퀴 앞면 사이의 최소. 뒤의 둘은 바퀴와 폴이 서로 나쁜 쪽으로 함께 기울 때)"""
    st, best = statics(), (9e9, "")
    dw, dp = math.sin(TILT["바퀴"] * DEG), math.sin(TILT["폴"] * DEG)
    for i in (0, NS - 1, NS + 60, NS + 150):
        s = cycle()[i]
        d = movers(s)
        q = pin_xy(s[0])
        for nm, c, oth in (("바퀴", (*OW, (WZ0 + WZ1) / 2), ("팔", "뒤판", "바닥판", "팔 축 꼬치", *BARS)), ("폴", (*q, (PZ0 + PZ1) / 2), ("받침판", "뒤판", "바퀴 축 꼬치", *BARS, "바닥판"))):
            for az in range(0, 360, 45):
                t = tilt_solid(d[nm], TILT[nm], az, c)
                for o in oth:
                    v = float(t.min_gap(d.get(o) or st[o], 6.0))
                    if v < best[0]:
                        best = (v, f"{nm}~{o}")
    s, face = cycle()[NS - 1], 99.0                                           # 가리개와 바퀴: 폴과 바퀴를 서로 가까워지는 끝까지 밀고 함께 기울인 입체로
    d, q = movers(s), pin_xy(s[0])
    flap_ = d["폴"].trim_by_plane((0.0, 0.0, 1.0), APZ0 - 0.005).translate((0.0, 0.0, -AXP))
    wh = d["바퀴"].translate((0.0, 0.0, AX))
    for a, b in itertools.product(range(0, 360, 30), repeat=2):
        face = min(face, float(tilt_solid(flap_, TILT["폴"], a, (*q, (PZ0 + PZ1) / 2)).min_gap(tilt_solid(wh, TILT["바퀴"], b, (*OW, (WZ0 + WZ1) / 2)), 9.0)))
    move = L_NOSE * dp + RT * dw + AXP + AX                                   # 코 자리에서 폴과 바퀴가 서로 반대로 가는 양
    return best, WZ1 - max(FZ0, TZ0) - max(0.0, move - (FZ0 - TZ0)), face


@lru_cache(None)
def room():
    """같은 높이에서 서로 스치는 짝의 옆 틈(한 왕복의 최소): 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    out, c = {}, cycle()
    put_ = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), float(v)))   # noqa: E731
    roof = foot_plan().difference(nose_plan().buffer(0.8))
    fr, pads, body = fence_plan(), pad_plan(), pawl_front()
    arm = lambda g: put(arm_plan(), g, F_)                                    # noqa: E731
    away = fr.difference(unary_union([put(box(-99, STOP[0] - 1.0, 99, STOP[1] + 1.0), g, F_) for g in (SWING[0], MID, SWING[1])]))
    for s in c[::6]:
        q = pin_at(s[0])
        w = affinity.rotate(made_teeth(), s[1], origin=(0, 0))
        put_("폴의 지붕과 이끝", put(roof, s[2], q).distance(w))
        put_("바퀴와 가운데 벽", w.distance(fr))
        put_("바퀴와 받침판의 두꺼운 곳", w.distance(pads))
        put_("팔과 벽(멈춤 자리 말고)", arm(s[0]).distance(away))
        put_("팔과 바퀴", arm(s[0]).distance(w))
        put_("폴과 높은 벽", put(body, s[2], q).distance(tower_plan()))
    return out





@lru_cache(None)
def reach():
    """실제 입체에 지름 7.5 공(눌린 가는 손가락 끝. 더 굵은 손가락은 이 공이 간 데까지만 감)을 바깥에서 굴려 넣어 봄(n220 의 셈): 폴이 이를 무는 자리(코 끝 둘레 4 mm, 폴 코의 두께만큼)에 공이 다가간 가장 가까운 거리와 자세 수"""
    r, dz, near, n = 3.75, 0.75, 99.0, 0
    for i in (0, 60, 120, NS - 1, NS + 70, NS + 150):
        s = cycle()[i]
        nose = pol(L_NOSE, s[2], pin_xy(s[0]))
        win = Point(nose).buffer(45.0)
        d = all_solids(s)
        zc = np.array(sorted({*np.arange(-0.75, PZ1 + 6.0, dz)} | {0.01, -0.01, FZ0 + 0.01, FZ0 - 0.01, WZ1 - 0.01, TZ0 + 0.01, WZR + 0.01, APZ0 + 0.01, PZ1 - 0.01, Z_BASE - 0.01}))
        lay = [unary_union([K.D.man_slice(m, float(z)).intersection(win) for m in d.values() if m.bounding_box()[2] <= z <= m.bounding_box()[5]]).buffer(0).simplify(0.02) for z in zc]
        lay = [Point(nose).buffer(200.0) if z < 0 else g for z, g in zip(zc, lay)]
        free = []
        for a, z in enumerate(zc):
            fat = unary_union([lay[b].buffer(math.sqrt(max((r - 0.03) ** 2 - (zc[b] - z) ** 2, 0.0)), 8) for b in range(len(zc)) if abs(zc[b] - z) < r - 0.03 and not lay[b].is_empty])
            g = win.difference(fat)
            free.append([q for q in getattr(g, "geoms", [g]) if not q.is_empty and q.area > 1e-4])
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
            h = max(FZ0 - zc[a], zc[a] - WZ1, 0.0)
            v = math.hypot(max(free[a][b].distance(Point(nose)) - 4.0, 0.0), h) - r
            if v < near:
                near = v

        n += 1
    return near, n


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 폴이 이를 무는 자리가 앞 가리개의 살에 안 가린 몫: (코 끝 둘레 6 mm 원, 코 자체). 실제 폴 입체의 앞면을 잘라 봄. 폴과 한 몸이라 자세와 무관함"""
    f = K.D.man_slice(pawl_local(), PZ1 - 0.3)
    a = circ(6.0, (L_NOSE - 1.0, -1.0))
    nose = nose_plan().intersection(box(66.0, -6.0, 80.0, 5.0))
    ribs = pawl_front().difference(unary_union(slots()))                      # 코 앞은 메워 앞면에 그대로 드러남
    return 1 - f.difference(nose).intersection(a).area / a.area, 1 - nose.intersection(ribs).area / nose.area


@lru_cache(None)
def finger_gap():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리"""
    best, who = 99.0, ""
    for i in range(0, 2 * NS, 25):
        s = cycle()[i]
        q = pin_xy(s[0])
        for a in range(0, 360, 45):
            fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *pol(KN[1] + FING_D / 2, a, q), 32)
            for k, m in all_solids(s).items():
                if k == "팔":
                    m = m.trim_by_plane((0.0, 0.0, -1.0), -AZ2 - 0.01) - _cyl(PIN_R + 0.1, AZ1, 70.0, *q, 64)
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(cycle()[ASM]), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    fw, rt, lf = (0.0, 0.0, 1.0), (1.0, 0.0, 0.0), (-1.0, 0.0, 0.0)
    todo = [("받침판", st["받침판"], fw, 30.0)] + [(f"받침판 꼬치 {h}", st[f"받침판 꼬치 {h}"], fw, 20.0) for h in H_B]
    todo += [("멈춤 폴", mv["멈춤 폴"], fw, 30.0), ("바퀴", mv["바퀴"], fw, 30.0), ("바퀴 축 꼬치", st["바퀴 축 꼬치"], lf, 60.0), ("팔", mv["팔"], fw, 30.0), ("팔 축 꼬치", st["팔 축 꼬치"], rt, 60.0)]
    todo += [(k, st[k], rt, 70.0) for k in BARS] + [("폴", mv["폴"], fw, 60.0)]
    a = (90.0 + cycle()[ASM][0]) * DEG
    todo.append(("폴 핀 꼬치", mv["폴 핀 꼬치"], (math.cos(a), math.sin(a), 0.0), 40.0))
    for nm, m, d, L_ in todo:
        out.append((nm, slide(m, cur, d, L_, 1.0)))
        cur.append(m)
    return out


def lead_in():
    """바퀴를 누름 판 위로 내릴 때 판 머리 맨 위가 바퀴 테 안쪽보다 안에 있는 양(비탈이 받아 안으로 밀림)"""
    return RIM_IN - ND - max(math.hypot(x, y) for x, y in leaf_plan(False, ND + 0.8 + (LEAF_H - LEAF_F) * 0.9).exterior.coords)


@lru_cache(None)
def lost_motion():
    """되돌리기 시작해서 다시 바퀴가 돌기 시작할 때까지: (되돌아오는 각, 폴이 다음 이에 내려앉는 팔 각, 밀기 시작해서 바퀴가 돌기까지의 팔 각), 거기서 입체 확인(그 자리의 겹침, 바퀴를 붙잡고 1도 더 갔을 때)"""
    c = cycle()
    k = next(i for i in range(1, NS) if c[i][1] - c[0][1] > 0.05)
    s = c[k - 1]
    drop = next(b[0] for a, b in zip(c[NS:], c[NS + 1:]) if b[2] - a[2] > 0.8)
    q, w = pin_xy(s[0]), _place(wheel_local(), s[1], OW)
    a = hit(_place(pawl_local(), s[2], q), w)
    b = hit(_place(pawl_local(), s[2], pin_xy(s[0] + 1.0)), w)
    return s[0] - SWING[0], drop, a, b


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 손잡이 끝, 바퀴 테(24곳), 폴 끝, 팔 가운데에 걸릴 때 받침판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().union(leaf_plan(False)).convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([(K.hole(h)[0] - OW[0], K.hole(h)[1] - OW[1]) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    pts = {"손잡이 끝": [(*pin_at(g), HTOP) for g in (SWING[0], MID, SWING[1])], "바퀴 테": [(*pol(RT, 15.0 * k), WZ1) for k in range(24)],
           "폴 끝": [(*pol(APRON[1], cycle()[i][2], pin_at(cycle()[i][0])), PZ1) for i in (0, NS - 1)], "팔 가운데": [(*pol(LP / 2, 90 + g, F_), AZ2) for g in SWING]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([(p[0], p[1], p[2])]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm(False)))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local().rotate((180.0, 0.0, 0.0))))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))
stop_make = lru_cache(None)(lambda: _flat(stop_local()))
pawl_make = lru_cache(None)(lambda: _flat(pawl_local().rotate((180.0, 0.0, 0.0))))

PARTS = [
    dict(file="225-base.stl", label="받침판(두 기둥과 양옆 벽, 누름 판, 멈춤 폴 홈이 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="225-wheel.stl", label="래칫 바퀴(톱니 20개)", count=1, make=wheel_make, pose="막힌 앞면을 바닥에 놓고 움푹한 뒤쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="225-stop.stl", label="멈춤 폴(바퀴 속에 들어가요)", count=1, make=stop_make, pose="코 끝이 비스듬히 깎인 쪽이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="225-arm.stl", label="팔(손잡이가 한 몸)", count=1, make=arm_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="225-pawl.stl", label="폴(앞 가리개가 한 몸)", count=1, make=pawl_make, pose="창살이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=BAR_L, count=len(BAR_R), use="가로막이 꼬치(두 벽을 가로질러 팔이 앞으로 못 나오게 막아요)", at=["높은 벽"] * len(BAR_R)),
    dict(len=SK_X, count=2, use="축 꼬치(바퀴 기둥과 팔 기둥을 가로질러요)", at=["바퀴 기둥", "팔 기둥"]),
    dict(len=SK_P, count=1, use="폴 꼬치(손잡이 아래쪽 구멍을 가로질러 폴이 못 나오게 막아요)", at=["손잡이"]),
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
LOST_MM = 9                                       # 왼쪽으로 밀기 시작해 바퀴가 돌 때까지 손잡이가 헛가는 거리(검사에서 입체로 잼)

GUIDE = dict(
    principle="팔(흔드는 막대) 끝에 폴이 달려 있어요. 폴은 톱니를 한쪽으로만 미는 갈고리예요. 폴과 톱니바퀴로 한쪽으로만 돌게 한 장치를 래칫이라고 해요. "
              "손잡이를 왼쪽으로 밀면 폴의 뾰족한 코가 톱니의 가파른 면을 밀어요. 그래서 바퀴가 시계 반대 방향으로 돌아요. "
              "손잡이를 오른쪽으로 되돌리면 폴은 톱니의 비스듬한 면을 타고 넘어가요. 이때 바퀴는 멈춰 있어요. 톱니 하나를 넘으면 폴은 제 무게로 다음 톱니 사이에 툭 떨어져요. "
              "한 번 왕복할 때마다 바퀴는 톱니 하나만큼 돌아요. 톱니가 20개라서 20번 왕복하면 한 바퀴예요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 두 기둥이 앞을 봐야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        "뒤판을 책상에 눕혀요. 왼쪽 기둥 아래에 옆으로 트인 둥근 홈이 있어요. 멈춤 폴의 둥근 머리를 이 홈에 앞에서 넣어요. 비스듬히 깎인 코 끝은 오른쪽에 오고, 깎인 쪽이 앞을 봐야 해요.",
        f"톱니바퀴를 막힌 면이 앞으로 오게 들고 왼쪽 기둥에 끼워요. 멈춤 폴과 누름 판(얇고 휘어지는 판)이 바퀴 속으로 들어가요. 바퀴를 시계 반대 방향으로 살살 돌리며 끝까지 눌러요. {SK_X} mm 꼬치 하나를 왼쪽 기둥의 옆 구멍에 왼쪽에서 밀어 넣어요. 양쪽으로 똑같이 나오게 해요. 이제 바퀴가 못 빠져요. 뒤판을 다시 세워요.",
        f"팔을 두 벽 사이에 넣고 동그란 구멍을 오른쪽 기둥에 끼워요. 손잡이가 위에 오고 앞을 봐야 해요. 남은 {SK_X} mm 꼬치를 이 기둥의 옆 구멍에 오른쪽에서 밀어 넣어요. 양쪽으로 똑같이 나오게 해요.",
        f"{BAR_L} mm 꼬치 세 개를 오른쪽 높은 벽의 세 구멍에 하나씩 넣어요. 팔 앞을 지나 왼쪽 높은 벽 속 끝까지 밀어요. 이 꼬치들은 팔이 앞으로 못 나오게 막아요.",
        "폴의 동그란 구멍을 손잡이에 끼워 팔까지 밀어요. 창살이 있는 면이 앞을 봐야 해요. 폴의 뾰족한 코를 바퀴 위쪽 톱니 사이에 내려놓아요.",
        f"{SK_P} mm 꼬치를 손잡이의 옆 구멍에 위에서 밀어 넣어요. 위아래로 똑같이 나오게 해요. 폴이 앞으로 못 빠져요. 폴을 손으로 살짝 들었다 놓아 보세요. 제 무게로 떨어지면 잘 된 거예요.",
        "손잡이를 두 손가락으로 쥐고 팔이 벽에 닿을 때까지 왼쪽으로 천천히 밀어요. 바퀴가 톱니 하나만큼 돌아요. 이제 오른쪽 벽에 닿을 때까지 되돌려요. 폴만 톱니를 타고 넘고 바퀴는 멈춰 있어요. 바퀴가 폴에 끌려 조금 되돌아가도 속의 멈춤 폴이 곧 붙잡아요. "
        f"다시 밀기 시작하면 처음 {LOST_MM} mm쯤은 손잡이가 헛가요. 폴의 코가 톱니에 닿으러 가는 거리예요. 1초에 두 번보다 빠르게 흔들지 않아요. 톱니와 폴 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["앞 가리개의 창으로 폴의 코를 보며 천천히 되돌려 보세요. 코는 언제 가장 높이 올라가고, 언제 툭 떨어지나요?",
         "손잡이를 절반만 흔들면 바퀴는 어떻게 될까요? 톱니 하나를 다 넘지 못하면 바퀴가 도는지 살펴보세요."],
    simplify=[
        "톱니 20개와 톱니 모양, 폴의 길이, 팔의 길이, 두 축의 자리는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 폴의 코 모양도 그대로예요. 한 번 왕복에 톱니 하나, 곧 18도만큼 도는 것도 같아요.",
        f"팔이 흔들리는 각은 모델이 7.5도이고 여기서는 {SWING[1] - SWING[0]:.1f}도예요. 오른쪽으로 2도 넘게 더 가요. 부품이 조금 크거나 작게 뽑히거나 바퀴가 조금 되돌아가도 폴이 다음 톱니를 꼭 넘게 하려는 것이에요. 그래서 손잡이가 헛가는 거리도 조금 늘었어요.",
        "3D 설계에는 팔을 흔들어 주는 크랭크(돌리는 원판)와 연결봉이 있어요. 책의 그림에는 없는 부품이라 뺐어요. 책은 팔이 흔들린다고만 해요. 그래서 여기서는 손으로 팔을 바로 흔들어요.",
        f"책에 없는 멈춤 폴을 바퀴 속에 숨겨 두었어요. 플라스틱 바퀴는 가벼워서 되돌아가는 폴에 끌려 거꾸로 돌 수 있어요. 멈춤 폴은 제 무게로 바퀴 안쪽의 작은 톱니 {NN}개에 걸려 이것을 막아요. 바퀴를 손으로 거꾸로 돌려도 작은 톱니 하나쯤만 가고 멈춰요.",
        "바퀴 속에는 누름 판도 있어요. 바퀴 안쪽을 가볍게 눌러서, 빠르게 흔들 때 바퀴가 제 힘으로 더 도는 것을 막아요. 책에는 없는 부품이에요.",
        "팔과 폴을 굵게 했어요. 플라스틱이라 모델 굵기로는 부러질 수 있어요. 폴 몸통을 위로 굽혀 팔과 폴 사이에 손가락이 끼지 않게 했어요. 폴 몸통에는 긴 창을 뚫어 무게를 덜었어요. 폴이 가벼워야 바퀴를 덜 끌어요.",
        "폴의 코 둘레에 지붕을 만들고, 바퀴 앞으로 드리운 가리개를 붙였어요. 코가 톱니를 무는 자리에 손가락이 끼지 않게 하려는 것이에요. 코가 보이도록 가리개에 창을 냈어요.",
        "팔 양옆에 벽을 세웠어요. 팔이 벽에 닿으면 멈춰요. 두 벽을 가로지른 꼬치는 손잡이를 앞으로 당겨도 팔이 안 빠지게 막아요. 책의 종 모양 받침은 이 벽과 받침판으로 바꿨어요.",
        "손잡이는 폴이 도는 굵은 핀을 앞으로 길게 늘인 것이에요. 바퀴 앞면은 막고 뒤쪽을 비웠어요. 모델의 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요.",
    ],
    note="다섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "톱니와 폴에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in cycle()[::9] + (cycle()[NS - 1], cycle()[-1]) for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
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


def solid_teeth():
    """만든 바퀴 입체를 잘라 이를 세고, 이끝과 이뿌리 반지름, 이 높이 가운데의 두께를 잼"""
    g = big(K.D.man_slice(wheel_local(), (WZR + WZ1) / 2))
    r = np.hypot(*np.array(g.exterior.coords).T)
    seg = [s.length for s in getattr(circ((RT + RR) / 2, n=256).exterior.intersection(Polygon(g.exterior)), "geoms", [])]
    mid = [v for v in seg if v > 0.2]
    return len(mid) - (len(mid) > NT), float(r.max()), float(r.min()), float(np.median(mid))


JOBS = ("pinch()", "pinch(0.3)", "pinch(-0.3)", "pinch(0.0, True)", "pinch(0.3, True)", "pinch(-0.3, True)", "fast_table()", "rob_0()", "rob_1()", "reach()", "tilt_gaps()", "room()", "finger_gap()", "over_0()", "over_1()")


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n206 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    with ThreadPoolExecutor(2) as ex:                                         # 한 번에 둘씩(컴퓨터를 다른 일에도 쓸 수 있게)
        procs = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env), JOBS))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: pickle.loads(q.stdout) for j, q in zip(JOBS, procs)}


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, ok, t))                       # noqa: E731
    x0, x1, y0, y1 = extent()
    nt, rt, rr, tw = solid_teeth()
    c = cycle()
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        f"받침판 꼬치 {'·'.join(H_B)}. 바퀴 축은 가로 {OW[0]:g}, 세로 {OW[1]:g}, 팔 받침점은 가로 {OB[0]:.2f}, 세로 {OB[1]:.2f} mm(둘 다 받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨). 한 왕복 동안 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    go, stay = c[NS - 1][1] - c[0][1], max(s[1] for s in c[NS:]) - min(s[1] for s in c[NS - 1:])
    c0 = cycle(0.0, (0.0, 0.0), SWING0)
    g0 = c0[NS - 1][1] - c0[0][1]
    add("원본과 같은 모양과 움직임: 이 20개, 왼쪽으로 밀 때 반시계 18도, 되돌아올 때 멈춤", nt == NT and abs(rt - RT) < 0.5 and abs(rr - RR) < 0.1 and abs(go - PIT) < 0.05 and stay < 1e-6 and abs(g0 - PIT) < 0.05,
        f"만든 바퀴를 잘라 센 이 {nt}개, 이끝 반지름 {rt:.2f}(원본 {RT:.2f}, 끝을 0.25 둥글림), 이뿌리 {rr:.2f}(원본 {RR:.2f}). 윤곽끼리 닿음을 0.05도마다 풀어 밀 때 {go:.2f}도, 되돌아올 때 {stay:.2f}도. 팔은 {SWING[0]:g}~{SWING[1]:g}도(원본 {SWING0[0]:g}~{SWING0[1]:g}도), 원본의 각으로 흔들어도 {g0:.2f}도")
    rb = sorted(J["rob_0()"] + J["rob_1()"])
    add("뽑기 오차: 모든 윤곽이 한쪽으로 0.3 크거나 작고 축 사이가 0.3 어긋나도(0.2 와 겹친 것도) 한 왕복에 이 하나, 안 버팀", all(abs(a - PIT) < 0.05 and abs(b - PIT) < 0.05 and k >= LOCK_NEED for _, _, a, b, k in rb),
        "; ".join(f"윤곽 {e:+.1f}·축 {d:.1f}: 왕복마다 {a:.2f}~{b:.2f}도, 타 넘을 때 버티기 시작하는 마찰 {k:.2f}" for e, d, a, b, k in rb).replace("-", "빼기 ").replace("+", "더하기 ") + f". 되돌아올 때 바퀴가 가만히 있는 왕복과 멈춤 폴에 걸리는 데까지 {stop_roll():.1f}도(0.3 크면 {stop_roll(0.3):.1f}, 작으면 {stop_roll(-0.3):.1f}도) 뒤로 끌려가는 왕복을 섞음. 굴대 틈까지 여덟 방향으로 몰고, 벽에 먼저 닿아 줄어드는 흔들림까지 셈")
    rm = J["room()"]
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, "한 왕복에서 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    a, b = J["over_0()"], J["over_1()"]
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(한 왕복), 흉내 계산과 입체가 맞음", vo <= TOL_V and min(a[3], b[3]) > 0.3, f"{a[2] + b[2]}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 미는 동안 바퀴만 1.5도 되돌려 보면 폴과 바퀴 입체가 {min(a[3], b[3]):.1f} 세제곱 mm 넘게 겹침(코가 이에 닿아 있다는 뜻)")
    (tg, who), grip, face = J["tilt_gaps()"]
    add("부품이 틈만큼 기울어도 이웃에 안 닿고 폴이 이에서 앞뒤로 안 벗어남", tg > 0.2 and grip > 2.0 and face > 1.0, f"여덟 방향으로 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm. 바퀴와 폴이 서로 나쁜 쪽으로 함께 기울고 앞뒤로 끝까지 밀려도 겹쳐 무는 두께 {grip:.1f} mm, 앞 가리개와 바퀴 앞면 사이 {face:.2f} mm")
    kp = keep_report()
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {a:.2f} mm·{b:.1f} 세제곱 mm" for k, (a, b) in kp.items()))
    lk = locks()
    add(f"팔이 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 비스듬히 밀어도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 크거나 작을 때까지의 최솟값")
    sl = slide_lock()
    add(f"되돌아오는 폴이 이를 타 넘음: 버티기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", sl >= LOCK_NEED, f"{sl:.2f}(0.05도마다, 굴대 틈이 여덟 방향으로 몰렸을 때까지)")
    st = min(r[3] for r in push_rows())
    add("힘을 받는 폴이 이에서 안 미끄러짐", st > 0.0, f"이의 곧은 면이 코를 이골 안으로 끌어들이는 각 {st:.1f}도 이상(0 보다 크면 마찰이 없어도 안 빠짐). 폴 무게도 이골 쪽으로 누름")
    dm, fl = {m: drop_margin(m) for m in (0.5, 0.77)}, (SWING[1] - SWING[0]) / 2 * DEG * LP * (4 * math.pi) ** 2 / 9810.0
    add("폴이 제 무게로 내려앉음(원본도 무게로만 내려앉음): 마찰 0.5에서 5배, 0.77에서 1.1배 이상, 1초에 두 왕복에도 안 뜸", dm[0.5] >= 5.0 and dm[0.77] >= 1.1 and fl < 0.5, f"무게가 내리는 힘과 핀 마찰의 비가 마찰 0.5 에서 {dm[0.5]:.1f}배, 0.77 에서 {dm[0.77]:.1f}배(가장 나쁜 자세). 속을 얼마나 채우든 거의 같음. 폴 핀이 휘두르는 빨라짐은 떨어지는 빨라짐의 {fl:.2f}배(옆 방향)")
    sr = stress_rows()
    br = {m: (brake(m, True, True), drag(m)) for m in (0.2, 0.3, 0.5, 0.77)}
    cap = HOLD * RT * min([1.0] + [l_ / s_ for n_, s_, l_ in sr if "바퀴를 거꾸로" in n_])      # 부품이 안 부러지는 데까지 거꾸로 버티는 돌림힘(한 손 50 뉴턴까지만 셈)
    so, sg, sd = stop_solid(), stop_line()[0] - NLEAN, {m: stop_drop(m) for m in (0.5, 0.77)}
    add("바퀴가 거꾸로 안 돎: 바퀴 속 멈춤 폴이 작은 톱니에 걸림(마찰이 아니라 모양으로 막음). 버티는 힘이 폴이 거꾸로 끄는 힘보다 마찰 0.2·0.3·0.5에서 5배, 0.77에서 1.1배 이상",
        all(cap >= b * {0.77: 1.1}.get(m, 5.0) for m, (a, b) in br.items()) and sd[0.5] >= 5.0 and sd[0.77] >= 1.1 and sg >= 5.0 and so[0] <= TOL_V and so[1] > 0.3 and so[2] > 0.3,
        f"거꾸로 {cap:.0f} 뉴턴밀리미터까지 버팀(이끝에서 한 손 50 뉴턴), 폴이 끄는 힘은 " + ", ".join(f"마찰 {m} 에서 {b:.1f}({cap / b:.0f}배)" for m, (a, b) in br.items())
        + f". 되돌이는 많아야 {stop_roll():.1f}도. 멈춤 폴이 제 무게로 내려앉는 힘과 뿌리 마찰의 비는 0.5 에서 {sd[0.5]:.1f}배, 0.77 에서 {sd[0.77]:.1f}배. 바퀴가 거꾸로 밀면 코가 골 안으로 끌려드는 각 {sg:.1f}도(마찰이 없어도 안 튕겨 나옴). 한 칸을 0.25도마다 돌려 본 겹침 {so[0]:.4f}, 0.6도 되돌리면 {so[1]:.2f} 세제곱 mm. 바퀴를 씌울 때 코의 비탈이 {so[2]:.1f} mm 안쪽에서 받아 줌(처지는 각 {stop_fall():.1f}도)")
    add("누름 판은 바퀴가 제 힘으로 더 도는 것만 막음: 늘 가볍게 닿아 있음(무르고 얇게 뽑히고 어긋나고 30퍼센트 늘어져도)", all(brake(m, True, False) > 0 for m in br) and leaf_state(E_LO, -0.2, LEAF_T - 0.1, LEAF_D * (1 - CREEP) - 0.35)[0] > 0 and lead_in() > 1.0,
        "가장 약할 때 붙잡는 힘 " + ", ".join(f"마찰 {m} 에서 앞으로 돌 때 {brake(m, True, False):.1f}, 거꾸로 돌 때 {a:.1f}" for m, (a, b) in br.items()) + f" 뉴턴밀리미터(되돌이는 멈춤 폴이 막으므로 거꾸로 쪽은 참고). 바퀴를 씌울 때 머리 비탈이 {lead_in():.1f} mm 안쪽에서 받아 줌")
    hn = {m: (hand_need(m, Z_H), max(hand_need(m, z, *v) for z in (Z_H, HTOP) for v in SLANT.values())) for m in (0.0, 0.2, 0.3, 0.5)}
    add("손 힘: 바퀴 이끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(max(v) for v in hn.values()) <= 6.67,
        "손잡이 가운데를 곧게, 가장 나쁘게 밀 때: " + ", ".join(f"마찰 {m:g} 에서 {a:.1f}·{b:.1f} 뉴턴" for m, (a, b) in hn.items()) + ". 단단하고 두껍게 뽑힌 누름 판, 폴, 핀, 두 굴대 마찰과 부품 무게까지")
    ft = J["fast_table()"]
    add("1초에 두 왕복해도 이를 건너뛰거나 더 돌지 않음(시간 흉내 0.0005초마다)", all(abs(x - PIT) < 1.0 for v in ft.values() for x in v), "; ".join(f"마찰 {m}{' 끝에서 갑자기 되돌림' if sl_ else ''}{' 바퀴가 멈춤 폴까지 뒤로 끌림' if rl_ else ''} 왕복마다 {'·'.join(f'{x:.1f}' for x in v)}도" for (m, sl_, rl_), v in ft.items()) + ". 누름 판은 가장 약할 때로 봄")
    lm = lost_motion()
    mm = lm[0] * DEG * LP
    add("헛가는 양을 입체로 재서 학생 글에 적음", abs(mm - LOST_MM) < 1.0 and lm[2] <= TOL_V and lm[3] > 0.3 and f"처음 {LOST_MM} mm쯤" in GUIDE["steps"][8], f"왼쪽으로 밀기 시작해 {lm[0]:.2f}도({mm:.1f} mm) 뒤에 바퀴가 돎. 그 자리에서 폴과 바퀴 입체 겹침 {lm[2]:.4f}, 바퀴를 붙잡고 1도 더 밀면 {lm[3]:.1f} 세제곱 mm. 되돌아올 때 폴은 팔이 {lm[1]:.1f}도일 때 떨어짐(끝에서 {lm[1] - SWING[0]:.1f}도 앞)".replace("-", "빼기 "))
    fp = max(pawl_force(m, brake_=brake(m, False, False)) for m in (0.0, 0.2, 0.3, 0.5))
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        f"손잡이·바퀴 테·폴 끝을 50 뉴턴으로 옆으로·앞으로·뒤로, 멈춤에 닿은 채, 바퀴를 50 뉴턴까지 붙잡고 손잡이를 50 뉴턴으로(폴이 이를 {fp:.0f} 뉴턴으로 밂), 바퀴를 거꾸로 50 뉴턴으로 비틀 때(작은 톱니가 멈춤 폴을 {HOLD * RT / (RIM_IN - ND):.0f} 뉴턴으로 밂). 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fd, fw = J["finger_gap()"]
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", LP >= 18 and HTOP <= 60.0 and fd >= FING_NEED, f"축에서 {LP:.1f}, 앞 끝 {HTOP:g}, 굵기 {2 * KN[1]:.1f}(폴 핀까지 한 몸), 한 왕복 가장 가까운 것 {fw} {fd:.1f} mm")
    pj = [J[k] for k in JOBS[:6]]
    top = lambda q: max(((v, k, p) for p, d in q.items() for k, v in d.items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도, {t[2]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for q in pj for d in q.values() for v in d.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[:3])) + ". 가는 손가락: " + "; ".join(n + say(top(q)) for n, q in zip(nms, pj[3:])) + ". 손잡이로 흔들 때, 되돌아오다 말고 다시 밀 때, 바퀴를 손으로 앞뒤로 돌릴 때, 폴을 손으로 70도 들었다 내릴 때를 모두 봄. 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음")
    nr, nn = J["reach()"]
    add("폴이 이를 무는 자리에 손가락이 못 닿음(실제 입체에 지름 7.5 공을 앞·옆·뒤에서 굴려 넣어 봄)", nr > 0.0, f"코 끝 둘레 4 mm 까지 공이 가장 가까이 간 거리 {nr:.2f} mm({nn}자세). 지름 7.5 는 가는 손가락이 눌린 굵기")
    sa, sn = seen()
    add("요점이 앞에서 보임: 폴이 이를 무는 자리 50퍼센트 이상", min(sa, sn) >= 0.5, f"앞 가리개의 창(폭 {SLOT_W:g} mm)으로 코 끝 둘레 6 mm 원의 {100 * sa:.0f}퍼센트, 코의 {100 * sn:.0f}퍼센트가 보임. 가리개가 폴과 한 몸이라 한 왕복 내내 같음")
    pt = assembly_path()
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm(누름 판은 바퀴에 눌려 휜 꼴로 봄)")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 이 높이 가운데 두께 2 mm 이상", min(wl.values()) >= K.MIN_WALL and tw >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90) + f", 이 {tw:.2f}, 누름 판 {LEAF_T:g}")
    ends = {"폴 꼬치": SK_P - 2 * (PIN_R + CLR), "축 꼬치": SK_X - 2 * (max(PW_R, PB_R) + CLR)}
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
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "바퀴": ("#93c5fd", "#1e40af"), "팔": ("#fbbf24", "#92400e"), "폴": ("#fca5a5", "#b91c1c"), "멈춤 폴": ("#86efac", "#15803d")}
ORDER = ("받침판", *(f"받침판 꼬치 {h}" for h in H_B), "멈춤 폴", "바퀴", "바퀴 축 꼬치", "팔", "팔 축 꼬치", *BARS, "폴", "폴 핀 꼬치")


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)



def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def base_lines():
    """앞에서 본 받침판의 두 벽과 기둥"""
    return [affinity.translate(fence_plan(), *OW), affinity.translate(tower_plan(), *OW)]


def posts():
    return circ(PW_R, OW), circ(PB_R, OB)


def knob(s):
    return circ(KN[1], pin_xy(s[0]))


def _paint(f, d, front, op=0.95):
    for k in ORDER:
        if k == "바퀴 축 꼬치" and front:
            f.path(posts()[0], *COL["받침판"], 0.9, op)
        if k == "팔 축 꼬치" and front:
            f.path(posts()[1], *COL["받침판"], 0.9, op)
        f.path((front_proj if front else side_proj)(d[k]), *COL.get(k, SKC), 0.9, op)
        if front and k == "받침판":
            for g in base_lines():
                f.path(g, "#fdba74", "#b45309", 0.9, op)
        if front and k == "폴":
            f.path(circ(PIN_R, pin_xy(DRAW_S[0])), *COL["팔"], 0.9, op)
    if front:                                                                # 바퀴 속에 숨은 멈춤 폴은 점선으로
        f.path(front_proj(d["멈춤 폴"]), "none", COL["멈춤 폴"][1], 1.6, 1.0, "4,3")


def stroke_graph(f, x0, y0, w, h, push, back):
    """팔이 기운 각과 바퀴가 돈 각"""
    px, py = lambda a: x0 + (a + 7.0) / 10.5 * w, lambda v: y0 + h * (1.0 - v / 20.0)      # noqa: E731
    for t in (-6, -3, 0, 3):
        f.raw(f'<line x1="{px(t):.1f}" y1="{y0:.1f}" x2="{px(t):.1f}" y2="{y0 + h:.1f}" stroke="#cbd5e1"/>')
        f.text(px(t), y0 + h + 14, str(abs(t)), "s", "middle", px=True)
    for v in (0, 6, 12, 18):
        f.raw(f'<line x1="{x0:.1f}" y1="{py(v):.1f}" x2="{x0 + w:.1f}" y2="{py(v):.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 4, py(v) + 3, str(v), "s", "end", px=True)
    f.text(x0, y0 + h + 30, "오른쪽으로 기움", "s", "start", px=True)
    f.text(x0 + w, y0 + h + 30, "왼쪽으로", "s", "end", px=True)
    f.text(x0 + w / 2.0, y0 + h + 48, "팔이 기운 각(도)", "s", "middle", px=True)
    f.text(x0 - 16, y0 - 10, "바퀴가 돈 각(도)", "s", "start", px=True)
    for pts, color, dash in ((push, "#b91c1c", ""), (back, "#1e40af", ' stroke-dasharray="6,4"')):
        s = " ".join(f"{px(a):.1f},{py(v):.1f}" for a, v in pts)
        f.raw(f'<polyline points="{s}" fill="none" stroke="{color}" stroke-width="2.4"{dash}/>')


DRAW_S, ASM_S = cycle()[DRAW], cycle()[ASM]


def draw_assembly():
    f = K.Fig(1400, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 폴이 되돌아가며 톱니의 비탈을 타고 오르는 모습이에요", "s", "start", px=True)
    f.at(400, 650, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d = all_solids(DRAW_S)
    _paint(f, d, True)
    q = pin_xy(DRAW_S[0])
    f.path(knob(DRAW_S), "#fde68a", "#92400e", 0.9)
    n = pol(L_NOSE, DRAW_S[2], q)
    f.label(q[0] + 4, q[1], 74, 160, "손잡이(폴 핀)", "start")
    f.label(*pol(38, DRAW_S[2] - 20, q), -30, 168, "폴", "end")
    f.label(n[0], n[1], -70, 150, "폴의 코", "end")
    f.label(OW[0] - 25, OW[1] + 20, -82, 120, "래칫 바퀴", "end")
    f.label(OW[0], OW[1], -82, 72, "왼쪽 기둥", "end")
    f.label(OW[0] + SP_O[0] + 6, OW[1] + SP_O[1] + 2, -82, 50, "멈춤 폴(바퀴 속)", "end")
    f.label(OB[0] + 4, OB[1] + 45, 92, 60, "팔(손으로 흔들어요)", "start")
    f.label(OB[0], OB[1], 92, 30, "오른쪽 기둥", "start")
    f.label(BAR_X + BAR_L - 2, OB[1] + BAR_R[2], 92, 118, "가로막이 꼬치", "start")
    f.label(57, 96, 92, 90, "벽(팔 멈춤)", "start")
    f.label(-62, 40, -82, 24, "받침판", "end")
    f.arc_arrow(OW[0], OW[1], 28, 110, 200)
    f.text(790, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 650, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, False, 0.8)
    f.label(50, q[1], 62, q[1] - 14, "손잡이", "start")
    f.label(PZ1 - 1, 142, 62, 124, "폴", "start")
    f.label(ZX_S + POST_UP - 1, 104, 62, 104, "높은 벽", "start")
    f.label(WZ1 - 1, 60, 62, 60, "래칫 바퀴와 팔", "start")
    c = cycle()
    r0 = c[NS - 1][1] - PIT
    f.text(1130, 330, "한 왕복 동안 바퀴가 도는 양", "t", "start", px=True)
    stroke_graph(f, 1160, 370, 210, 170, [(s[0], s[1] - r0) for s in c[:NS:3]], [(s[0], s[1] - r0) for s in c[NS - 1::6]])
    f.text(1130, 620, "빨간 줄: 왼쪽으로 밀 때(바퀴가 돌아요)", "s", "start", px=True)
    f.text(1130, 638, "파란 점선: 되돌릴 때(바퀴가 멈춰요)", "s", "start", px=True)
    K.notes(f, 700, ["● 손잡이를 왼쪽으로 밀면 폴의 코가 톱니를 밀어 바퀴가 시계 반대 방향으로 돌아요. 되돌리면 폴만 톱니를 타고 넘어요.",
                     "● 뒤에서 앞으로: 받침판, 바퀴와 팔, 폴, 손잡이. 바퀴 속에는 멈춤 폴(초록 점선)과 누름 판이 숨어 있어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1260, 960)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.9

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

    show(base_make(), 275, 285, "받침판", [f"두 기둥 지름 {2 * PW_R:g}과 {2 * PB_R:g}, 사이 {math.hypot(*F_):.1f}", "왼쪽의 얇고 굽은 판이 누름 판이에요. 건드려 꺾지 않아요"])
    show(wheel_make(), 700, 230, "래칫 바퀴", [f"이끝 반지름 {RT:.1f}, 톱니 {NT}개", "움푹한 뒤쪽이 위로 오게 뽑아요"])
    show(arm_make(), 1040, 330, "팔", [f"기둥 구멍에서 손잡이까지 {LP:.1f}"])
    show(stop_make(), 700, 710, "멈춤 폴", ["비스듬히 깎인 코 끝이 위로 오게 뽑아요"])
    show(pawl_make(), 330, 710, "폴", [f"구멍에서 코 끝까지 {L_NOSE + RN:.1f}, 구멍 지름 {2 * (PIN_R + CLR):.1f}", "창살이 있는 앞면이 바닥에 가게 뽑아요"])
    K.notes(g, 910, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    da, dz = ({k: front_proj(m) for k, m in all_solids(s).items()} for s in (ASM_S, cycle()[NS - 1]))
    T, (p1, p2) = GUIDE["steps"], posts()
    base = [da["받침판"], *base_lines()]
    h1, h2 = circ(PIN_R, pin_xy(ASM_S[0])), circ(PIN_R, pin_xy(cycle()[NS - 1][0]))
    o4 = base + [da["바퀴"], p1, da["바퀴 축 꼬치"]]
    o5 = o4 + [da["팔"], h1, p2, da["팔 축 꼬치"]]
    bars = [da[k] for k in BARS]
    o6 = o5 + bars
    z = base + [dz["바퀴"], p1, dz["바퀴 축 꼬치"], dz["팔"], p2, dz["팔 축 꼬치"], *bars, dz["폴"], h2, dz["폴 핀 꼬치"]]
    q = pin_xy(ASM_S[0])
    hs = list(H_B)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, old=[p1, p2], sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", PAD_T, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=[da["멈춤 폴"]], old=base + [p1, p2, affinity.translate(cup_plan(), *OW)], sk_old=hs),
        dict(cap=T[3], new=[da["바퀴"], p1, da["바퀴 축 꼬치"]], old=base + [p2], sk_old=hs, arrows=[(OW[0] - 36, OW[1], OW[0] - 17, OW[1])]),
        dict(cap=T[4], new=[da["팔"], h1, da["팔 축 꼬치"]], old=o4 + [p2], sk_old=hs, arrows=[(OB[0] + 40, OB[1], OB[0] + 18, OB[1])]),
        dict(cap=T[5], new=bars, old=o5, sk_old=hs, arrows=[(94, OB[1] + r, 68, OB[1] + r) for r in BAR_R]),
        dict(cap=T[6], new=[da["폴"]], old=o6 + [h1], sk_old=hs),
        dict(cap=T[7], new=[da["폴 핀 꼬치"]], old=o6 + [da["폴"], h1], sk_old=hs, arrows=[(q[0], q[1] + 24, q[0], q[1] + 14)],
             stack=[("팔", AZ1 - AZ0, "old"), ("폴", PZ1 - PZ0, "old"), ("꼬치", K.SKEWER_D, "new"), ("손잡이", HTOP - ZX_P - SKR, "gap")], stack_title="손잡이 옆모습(왼쪽 뒤, 오른쪽 앞)", rod=False),
        dict(cap=T[8], old=z, sk_old=hs, spin=[(OW[0], OW[1], 26, 120, 200)], arrows=[(q[0] + 10, 168, q[0] - 20, 168)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("D", "U"), rows=(1, 16), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(ASM_S), statics()
    pr = lambda f_, m: dict(kind="print", file=f"225-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침판 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("stop", mv["멈춤 폴"])]),
        dict(text=T[3], add=[pr("wheel", mv["바퀴"]), sk(SK_X, "왼쪽 기둥", st["바퀴 축 꼬치"])]),
        dict(text=T[4], add=[pr("arm", mv["팔"]), sk(SK_X, "오른쪽 기둥", st["팔 축 꼬치"])]),
        dict(text=T[5], add=[sk(BAR_L, "높은 벽", st[k]) for k in BARS]),
        dict(text=T[6], add=[pr("pawl", mv["폴"])]),
        dict(text=T[7], add=[sk(SK_P, "손잡이", mv["폴 핀 꼬치"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
