"""239 기어의 멈추개: 두 멈추개의 코가 이골에 떨어져 기어를 두 쪽으로 막음. 하나를 들면 그 반대쪽으로만 돎(원본 models/m239.ts, kit/k239.ts)"""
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

NO = 239
NAME = "기어의 멈추개"
MODEL = "m239"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k239.ts K239, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
NT, PIT = 14, 360.0 / 14
RT, RR, HALF_T, HALF_R, A0 = 0.94 * SC, 0.72 * SC, 3.54, 8.08, 92.0
O0 = (-0.20 * SC, 1.45 * SC)                          # 원본의 기어 축
O = (O0[0], O0[1] - 5.0)                              # 기어 축: 위 턱이 뒤판 안에 들게 모두 5 mm 아래로
PR0, PL0 = (1.398 * SC - O0[0], 2.042 * SC - O0[1]), (-1.373 * SC - O0[0], 1.865 * SC - O0[1])      # 원본의 두 받침점(기어 축에서)
HAND_R0, HAND_L0 = 20.0, 16.0                         # 원본: 손이 드는 각
RIDE_L0, RIDE_R0 = 12.162, 11.460                     # 원본: 이가 멈추개를 밀어 올리는 가장 큰 각(표 L, 표 R)
OVER0 = 2.5                                           # 원본: 이 두 개를 지나 더 돌리는 각
RH0, AH0 = 0.43 * SC, 200.0                           # 원본: 손잡이 자리(반지름, 방향)
P = {"L": (PL0[0], 57.0), "R": (PR0[0], 39.0)}        # 두 멈추개의 받침점(기어 축에서). 원본보다 위로 옮김
SG = {"L": 1.0, "R": -1.0}                            # 들리는 쪽(반시계 +)
TOOTH = {"L": A0, "R": A0 - PIT}                      # 코가 붙는 이의 가운데(원본의 92도 이와 66도 이)

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_BASE, Z_RING = 5.0, 6.5                             # 받침판, 기둥 둘레의 낮은 턱
ZB, ZT, ZD = 6.7, 14.3, 15.3                          # 기어·멈추개의 뒷면, 톱니와 코의 앞면, 기어 앞 원판의 앞면
ZBODY, ZWEB = 28.0, 20.5                              # 축 통의 곧은 곳의 앞면, 멈추개 몸통의 앞면
ZS = 22.0                                             # 가로 꼬치의 높이
Z_REL, ZG0, ZG1, ZLIP = 12.0, 18.8, 23.2, 27.0         # 기둥이 살짝 가늘어지는 곳, 기둥 홈의 바닥, 비탈이 시작하는 곳, 굵은 기둥의 끝
Z_STEP, ZP = 31.0, 34.2                               # 가는 기둥이 시작하는 곳, 기둥 끝
HTOP = {"W": 49.0, "L": 55.0, "R": 55.0}              # 손잡이 끝
ZSTOP = 20.0                                          # 위 턱의 앞면

# ═════════════════ 치수 ═════════════════
CLR = 0.2
PO, PG, PN, REL = 9.6, 7.5, 5.0, 0.5                         # 기둥: 굵은 곳, 홈, 가는 곳
B0, B1, B2 = 6.4, 4.3, 1.8                            # 기둥의 속 구멍
HUB, R_RING = 15.0, 11.5                                            # 축 통
RHO_S = 10.3                                         # 가로 꼬치가 축에서 비켜난 거리
RC = 49.4                                             # 멈추개 몸통의 아래(기어 이끝에서 2.4 바깥)
RDISC = 35.0                                          # 기어 앞 원판
KN, PIL, H_BORE = 5.5, 7.5, 1.8                       # 손잡이, 손잡이 아래의 굵은 기둥, 속 구멍
KNOB = {"W": (27.0, 0.0), "L": (38.0, 9.0), "R": (-37.0, 13.0)}      # 손잡이 자리(제 축에서). 기어는 +x 쪽(놓을 때 200도)
NW, NB = {"L": 6.8, "R": 6.8}, 37.2               # 코: 끝의 폭(이골을 거의 채움), 끝의 반지름(이골 바닥 36)
GAP = {"L": 1.5, "R": 0.0}                            # 코 앞면과 이 옆면의 틈
KNEE = {"L": (9.0, 3.5), "R": (8.0, 4.5)}               # 코 앞면이 꺾이는 곳(코 끝에서의 높이, 코 끝이 물러난 폭). 떨어질 때 이끝을 먼저 비켜 가고, 앉으면 꺾인 곳이 이에 바짝 붙음
LEAN = {"L": 12.0, "R": 9.0}                         # 코 앞면이 이 옆면에서 벌어진 각
BACK = {"L": 56.0, "R": 38.0}                         # 코 뒷면의 비탈(가로에서)
TIP = {"L": ((4.0, (-9.5, 49.0)), (12.0, (-14.0, 63.0))), "R": ((4.0, (25.0, 40.5)), (13.5, (29.0, 51.5)))}      # 몸통 끝의 둥근 모서리(반지름, 자리). 위쪽 것은 끝을 무겁게 함
RTALL, ZTALL, RFAR = 57.0, 40.0, 22.0                        # 기어 축에서 이보다 먼 끝 쪽은 더 두껍게(끝이 무거워야 제 무게로 잘 내려옴)
LIFT = {"L": (0.0, 5.0), "R": (2.0, 4.6)}                # 축 통 곁의 몸통 아래를 들어 올린 양(손가락 자리)
UP = {"L": 18.0, "R": 20.4}                           # 위 턱에 닿을 때까지 들리는 각
SK_PIN, SK_AN, SK_BACK = 30, 15, -8.0
SKR = K.SKEWER_D / 2
SKR0 = K.SKEWER_REF / 2                               # 형상은 기준 꼬치로 하나만(꼭 맞는 구멍만 꼬치에 맞춤)

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
RHO, G_ACC, FILL = 1.24e-3, 9.81e-3, 0.15
E_HI = 3500.0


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


# ═════════════════ 평면 윤곽(기어 축이 원점) ═════════════════
@lru_cache(None)
def teeth_outline():
    """사다리꼴 이 14개(원본 gearOutline239 와 같은 점). 이골 바닥은 이뿌리 원으로 채움"""
    p = []
    for k in range(NT):
        a = A0 + PIT * k
        p += [pol(RR, a - HALF_R), pol(RT, a - HALF_T), pol(RT, a + HALF_T), pol(RR, a + HALF_R), pol(RR, a + PIT / 2)]
    return Polygon(p).union(circ(RR, n=256))


@lru_cache(None)
def made_teeth():
    """실제로 만드는 이: 이끝 0.4, 이골 구석 0.3 둥글림"""
    return teeth_outline().buffer(-0.4, 8).buffer(0.4, 8).buffer(0.3, 8).buffer(-0.3, 8)


def flank(a, s):
    """가운데 각 a 인 이의 s 쪽(반시계 1, 시계 -1) 옆면: 뿌리 점, 바깥쪽 방향, 이에서 멀어지는 방향"""
    q, r = np.array(pol(RR, a + s * HALF_R)), np.array(pol(RT, a + s * HALF_T))
    u = (r - q) / np.hypot(*(r - q))
    return q, u, np.array([-u[1], u[0]]) * s


@lru_cache(None)
def nose_plan(side):
    """코(다 내려온 자세): 이 옆면과 거의 나란한 앞면, 좁은 끝, 이가 밀면 들리게 누운 뒷면"""
    s = SG[side]
    q, u, n = flank(TOOTH[side], s)
    d = u * math.cos(LEAN[side] * DEG) + n * math.sin(LEAN[side] * DEG)
    c = q + u * 2.0 + n * GAP[side]
    t = np.linspace(-4.0, 14.0, 4000)
    b = c + d * t[int(np.argmin(np.abs(np.hypot(*(c[:, None] + d[:, None] * t)) - NB)))]
    e = np.array(pol(NB, math.degrees(math.atan2(b[1], b[0])) + s * NW[side] / NB / DEG))      # 비탈은 끝의 둥근 면에서 바로 시작(턱이 있으면 이의 모서리가 걸림)
    far = e + np.array([-s * math.cos(BACK[side] * DEG), math.sin(BACK[side] * DEG)]) * 26.0
    h, w = KNEE[side]
    b, k = np.array(pol(NB, math.degrees(math.atan2(b[1], b[0])) + s * w / NB / DEG)), b + d * h
    dn = (b - k) / max(np.hypot(*(b - k)), 1e-9) if h else -d
    g = Polygon([b + dn * 1.5, k, c + d * 14.0, far + np.array([0.0, 8.0]), far, e, e - (e - b) * 0.5 - np.array(pol(1.0, TOOTH[side] + s * 10.0))]).buffer(0)
    return g.difference(circ(NB, n=256))


@lru_cache(None)
def lever_plan(side):
    """멈추개 윤곽(다 내려온 자세): (모두, 기어 이끝 밖의 두꺼운 몸통)"""
    k = P[side][0] + LIFT[side][0], P[side][1] + LIFT[side][1]
    body = unary_union([circ(HUB - math.hypot(*LIFT[side]), k), *(circ(r, c) for r, c in TIP[side])]).convex_hull.union(circ(HUB, P[side])).buffer(3.0).buffer(-3.0)
    g = unary_union([nose_plan(side).intersection(body.union(circ(RC))), body.difference(circ(RC, n=256))])
    g = big(g.buffer(-0.6).buffer(0.6)).buffer(1.0).buffer(-1.0)
    thick = big(g.difference(circ(RC + 0.6, n=256)).buffer(-1.5).buffer(1.5))
    return g, thick


def lever_loc(side, i=0):
    """받침점이 원점인 윤곽"""
    return affinity.translate(lever_plan(side)[i], -P[side][0], -P[side][1])


# ═════════════════ 움직임(윤곽끼리의 닿음) ═════════════════
class Pair:
    """기어와 멈추개 하나. e: 두 윤곽이 한쪽으로 통통한 양, off: 멈추개의 받침점이 기어 축에 대해 밀린 양"""

    def __init__(self, side, e=0.0, off=(0.0, 0.0)):
        g, t = lever_loc(side), made_teeth()
        self.s, self.P, self.side = SG[side], (P[side][0] + off[0], P[side][1] + off[1]), side
        self.xy = shapely.get_coordinates((g.buffer(e, 8) if e else g).simplify(0.002)).T
        self.T = (t.buffer(e, 8) if e else t).simplify(0.002)
        shapely.prepare(self.T)

    def lever(self, th, lam):
        """기어 좌표에서 본 멈추개(th: 기어 각, lam: 들린 각)"""
        a, b = self.s * lam * DEG, -th * DEG
        x, y = self.xy[0] * math.cos(a) - self.xy[1] * math.sin(a) + self.P[0], self.xy[0] * math.sin(a) + self.xy[1] * math.cos(a) + self.P[1]
        return Polygon(np.stack([x * math.cos(b) - y * math.sin(b), x * math.sin(b) + y * math.cos(b)], 1))

    def ov(self, th, lam):
        return bool(self.T.intersects(self.lever(th, lam)))

    def down(self, th, lam, h=0.05):
        """lam 에서 제 무게로 내려와 이에 얹히는 각. 이미 겹쳐 있으면 이에 밀려 들린 각"""
        while lam < 60.0 and self.ov(th, lam):
            lam += h
        while lam > -4.0 and not self.ov(th, lam - h):
            lam -= h
        return lam

    def push(self, th, lam, h=0.05):
        """멈추개가 내려앉은 채 기어를 막히는 쪽으로 밀어 봄: (멈춘 기어 각, 멈추개 각). 안 막히면 None"""
        for _ in range(int(2 * PIT / h)):
            t = th + self.s * h
            c = [x for x in (lam - 0.3, lam - 0.2, lam - 0.1, lam, lam + 0.05, lam + 0.1) if x > -4.0 and not self.ov(t, x)]
            if not c:
                return th, lam
            th, lam = t, min(c)
            if lam > 8.0:
                return None
        return None


SEAT = 2.0                                            # 이보다 덜 들려 있으면 코가 이골에 들어가 앉은 것으로 봄(코 끝이 이골 바닥에서 2 mm 안)


@lru_cache(None)
def pair(side, e=0.0, off=(0.0, 0.0)):
    return Pair(side, e, off)


@lru_cache(None)
def seats(side, e=0.0, off=(0.0, 0.0)):
    """멈추개가 위에서 이골로 떨어져 앉을 수 있는 기어 각의 두 끝과, 앉은 채 기어가 막히는 각"""
    p = pair(side, e, off)
    ok = [t for t in np.arange(-9.0, 9.01, 0.25).tolist() if p.down(t, 20.0, 0.1) < SEAT]
    if not ok:
        return None
    t = max(ok) if side == "L" else min(ok)
    return min(ok), max(ok), p.push(t, p.down(t, 20.0, 0.1))


@lru_cache(None)
def ride(side, turn, e=0.0, off=(0.0, 0.0), n=520, start=0.0):
    """멈추개를 놓아둔 채 기어를 안 막히는 쪽으로 turn 도 돌림: [(기어 각, 들린 각)]"""
    p, out = pair(side, e, off), []
    lam = p.down(start, 20.0)
    for i in range(n + 1):
        th = start - p.s * turn * i / n
        lam = p.down(th, lam)
        out.append((th, lam))
    return tuple(out)


@lru_cache(None)
def play():
    """두 멈추개가 다 내려 있을 때: (기어가 시계 쪽으로 막히는 각, 반시계 쪽으로 막히는 각, 둘 다 떨어져 앉을 수 있는 두 끝)"""
    a, b = seats("L"), seats("R")
    return b[2][0], a[2][0], max(a[0], b[0]), min(a[1], b[1])


@lru_cache(None)
def cycle(n=60):
    """원본의 한 주기: [(기어 각, 왼쪽 들린 각, 오른쪽 들린 각)]와 고비가 되는 순서의 번호"""
    lo, hi, w0, w1 = play()
    mid, L, R = round((w0 + w1) / 2, 2), pair("L"), pair("R")
    out, key = [], {}
    l, r = L.down(mid, 20.0), R.down(mid, 20.0)
    key["둘 다 내림"] = 0
    out += [(mid, l, r + (HAND_R0 - r) * i / n) for i in range(n + 1)]
    key["오른쪽을 듦"] = len(out) - 1
    end = mid - 2 * PIT - OVER0
    for i in range(1, 4 * n + 1):
        t = mid + (end - mid) * i / (4 * n)
        l = L.down(t, l)
        out.append((t, l, HAND_R0))
        if "왼쪽이 이를 넘음" not in key and l > 11.5:
            key["왼쪽이 이를 넘음"] = len(out) - 1
    t, q = L.push(end, l)
    for i in range(1, 21):                                                    # 마지막은 밀어 보아 멈춘 자세 그대로(막히는 각에서는 틈이 없어 한 걸음만 어긋나도 이끝으로 올라간 것처럼 셈)
        l = L.down(end + (t - end) * i / 20, l) if i < 20 else q
        out.append((end + (t - end) * i / 20, l, HAND_R0))
    key["왼쪽 코에 걸림"] = len(out) - 1
    t1 = mid - 2 * PIT
    r1 = R.down(t1, 20.0)
    for i in range(1, 11):
        l = L.down(t + (t1 - t) * i / 10, l)
        out.append((t + (t1 - t) * i / 10, l, HAND_R0))
    out += [(t1, l, HAND_R0 + (r1 - HAND_R0) * i / n) for i in range(1, n + 1)]
    out += [(t1, l + (HAND_L0 - l) * i / n, r1) for i in range(1, n + 1)]
    r = r1
    for i in range(1, 4 * n + 1):
        t = t1 + (mid + OVER0 - t1) * i / (4 * n)
        r = R.down(t, r)
        out.append((t, HAND_L0, r))
        if "오른쪽이 이를 넘음" not in key and r > 10.8:
            key["오른쪽이 이를 넘음"] = len(out) - 1
    t, q = R.push(mid + OVER0, r)
    for i in range(1, 21):
        r = R.down(mid + OVER0 + (t - mid - OVER0) * i / 20, r) if i < 20 else q
        out.append((mid + OVER0 + (t - mid - OVER0) * i / 20, HAND_L0, r))
    key["오른쪽 코에 걸림"] = len(out) - 1
    l = L.down(mid, 20.0)
    for i in range(1, 11):
        r = R.down(t + (mid - t) * i / 10, r)
        out.append((t + (mid - t) * i / 10, HAND_L0, r))
    out += [(mid, HAND_L0 + (l - HAND_L0) * i / n, r) for i in range(1, n + 1)]
    return tuple(out), key


# ═════════════════ 받침판(기어 축이 원점) ═════════════════
H_B = ("C4", "C9", "D3", "J15", "K15", "M1", "M15", "O2", "O3", "T11")


@lru_cache(None)
def lever_free(side):
    """멈추개가 지나는 자리(다 내려왔을 때부터 위 턱에 닿을 때까지)"""
    g = lever_plan(side)[0].buffer(0.02)
    return unary_union([rot(g, SG[side] * (-1.0 + (UP[side] + 1.0) * i / 50), P[side]) for i in range(51)])


@lru_cache(None)
def stop_plan(side):
    """멈추개가 너무 들리지 않게 막는 위 턱"""
    s = SG[side]
    a, b = (24.0, 100.0) if s > 0 else (80.0, 156.0)
    z = circ(54.0, P[side], 256).difference(circ(41.0, P[side], 256)).intersection(Polygon([P[side]] + [pol(99.0, a + (b - a) * i / 20, P[side]) for i in range(21)]))
    top = rot(lever_plan(side)[0], s * UP[side], P[side])
    z = z.intersection(top.buffer(11.0)).difference(lever_free(side))
    return big(z.buffer(-2.0).buffer(2.0))


def _w(x0, x1, y0, y1):
    return box(x0 - O[0], y0 - O[1], x1 - O[0], y1 - O[1])


AXES = {"W": (0.0, 0.0), "L": P["L"], "R": P["R"]}


@lru_cache(None)
def base_plan():
    pts = [Point(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]).buffer(6.5) for h in H_B]
    return unary_union([*(circ(20.0, c) for c in AXES.values()), *(stop_plan(s).buffer(3.0) for s in "LR"), *pts]).convex_hull.intersection(_w(-113, 113, K.BASE_TOP + 0.5, K.BOARD_Y[1]))


# ═════════════════ 입체 ═════════════════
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


def knob_dir(k):
    return math.degrees(math.atan2(KNOB[k][1], KNOB[k][0]))


def pin_at(k):
    """가로 꼬치의 가운데(제 축에서)와 방향: 손잡이의 반대쪽"""
    return pol(RHO_S, knob_dir(k) + 180.0), knob_dir(k) + 90.0


def turned(pts):
    """옆모습(반지름, 높이)을 축 둘레로 돌린 입체"""
    return mf.CrossSection([[tuple(map(float, q)) for q in pts]]).revolve(96)


def cross_hole(k, L=60.0):
    """축 통을 가로지르는 꼭 맞는 구멍(기둥의 홈에 걸치는 자리). 지붕 끝은 안쪽 구멍까지 넓혀 얇은 살이 안 남게"""
    c, a = pin_at(k)
    r = K.FIT_D / 2
    t = r / math.sqrt(2.0)
    roof = Polygon([(t, t), (-t, 3 * t), (-t, 0.0), (0.0, 0.0)])               # 바깥에서 안쪽 구멍 쪽으로 45도로 올라가는 지붕
    m = K.prism(circ(r, n=32).union(roof), -L / 2, L / 2).rotate((90.0, 0.0, 90.0))
    return m.rotate((0.0, 0.0, a)).translate((*c, ZS))


def pin_sk(k):
    """가로 꼬치(제 축이 원점)"""
    c, a = pin_at(k)
    return _cyl(SKR, -SK_PIN / 2, SK_PIN / 2, n=32).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, a)).translate((*c, ZS))


@lru_cache(None)
def post():
    """받침판의 기둥(축이 원점): 굵은 아래, 가로 꼬치가 걸리는 홈, 가는 위. 속은 뒤에서 뚫은 구멍"""
    m = turned([(0, 0), (PO, 0), (PO, Z_REL), (PO - REL, Z_REL + REL), (PO - REL, ZG0), (PG, ZG0), (PG, ZG1), (PO, ZG1 + PO - PG), (PO, ZLIP), (PN + Z_STEP - ZLIP, ZLIP), (PN, Z_STEP), (PN, ZP - 0.6), (PN - 0.6, ZP), (0, ZP)])
    q = turned([(0, -1), (B0, -1), (B0, 11.0), (B1, 11.0 + B0 - B1), (B1, 24.0), (B2, 24.0 + B1 - B2), (B2, 29.0), (0.3, 29.0 + B2 - 0.3), (0, 29.0 + B2 - 0.3)])
    return m, q


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표)"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    for s in "LR":
        m = m + K.prism(stop_plan(s), Z_BASE - 0.01, ZSTOP)
    a, b = post()
    for c in AXES.values():
        m = m + _cyl(R_RING, Z_BASE - 0.01, Z_RING, *c) + a.translate((*c, 0.0))
    for c in AXES.values():
        m = m - b.translate((*c, 0.0))
    for h in H_B:                                                             # 꼬치 둘레는 꼬치 끝과 같은 높이로 돋워 튀어나온 것이 없게
        x, y = K.hole(h)
        m = m + K.prism(circ(6.0, (x - O[0], y - O[1])).intersection(base_plan()).difference(unary_union([circ(RT + 1.5), *(lever_free(s).buffer(1.5) for s in "LR")])).buffer(-1.2).buffer(1.2), Z_BASE - 0.01, SK_BACK + SK_AN)
        m = m - _cyl(K.FIT_D / 2, -1.0, 90.0, x - O[0], y - O[1], 32)
    return tidy(m.translate((*O, 0.0)))


def hub_solid(k, zp):
    """축 통의 앞쪽(위로 갈수록 좁아지는 뚜껑)과 손잡이. zp: 손잡이 아래 굵은 기둥이 시작하는 높이"""
    x, y = KNOB[k]
    m = turned([(0, zp), (HUB, zp), (HUB, ZBODY), (1.4, ZBODY + HUB - 1.4), (0, ZBODY + HUB - 1.4)])
    m = m + _cyl(PIL, zp, HTOP[k] - 15.0, x, y) + _cyl(KN, HTOP[k] - 15.01, HTOP[k], x, y)
    return m


def bore(k):
    """기둥이 들어가는 막힌 구멍(천장은 45도), 가로 꼬치 구멍, 손잡이 속 구멍"""
    r, q = PO + CLR, PN + CLR
    z = ZLIP + 0.3
    m = turned([(0, 0), (r, 0), (r, z), (q, z + r - q), (q, ZP + 0.3), (0.4, ZP + 0.3 + q - 0.4), (0, ZP + 0.3 + q - 0.4)])
    return m + cross_hole(k) + _cyl(H_BORE, 16.5, 90.0, *KNOB[k], 32)


@lru_cache(None)
def wheel_local():
    """기어(손잡이가 +x 쪽)"""
    g = rot(made_teeth(), -AH0)
    m = K.prism(g, ZB, ZT) + _cyl(RDISC, ZT - 0.01, ZD) + hub_solid("W", ZD - 0.01) + K.prism(unary_union([circ(HUB + 0.2), circ(PIL + 0.2, KNOB["W"])]).convex_hull, ZD - 0.01, ZBODY)
    return tidy(m - bore("W"))


@lru_cache(None)
def lever_local(side):
    """멈추개(받침점이 원점, 다 내려온 자세)"""
    a, b = lever_loc(side), lever_loc(side, 1)
    b = b.union(circ(PIL + 0.2, KNOB[side])).buffer(3.0).buffer(-3.0).difference(affinity.translate(circ(RC + 0.6, n=256), -P[side][0], -P[side][1]))
    m = K.prism(a, ZB, ZT) + K.prism(b, ZB, ZWEB) + hub_solid(side, ZT)
    far = affinity.translate(lever_plan(side)[1].difference(circ(RTALL, n=256)), -P[side][0], -P[side][1]).difference(circ(RFAR)).buffer(-1.5).buffer(1.5)
    for i in range(20):                                                       # 받침점 쪽은 1 mm 씩 올라가는 비탈(두께가 한 번에 바뀌지 않게)
        z = ZWEB + (ZTALL - ZWEB) * i / 20
        m = m + K.prism(big(far.difference(circ(RFAR + (z - ZWEB) * 0.6)).buffer(-1.0).buffer(1.0)), z - 0.01, z + (ZTALL - ZWEB) / 20)
    return tidy(m - bore(side))


NM = {"W": "기어", "L": "왼쪽 멈추개", "R": "오른쪽 멈추개"}


def solid_of(k):
    return wheel_local() if k == "W" else lever_local(k)


def pose(s):
    """자세 (기어 각, 왼쪽 들린 각, 오른쪽 들린 각) → 부품마다 (각, 축의 자리). 기어 축이 원점"""
    return {"W": (s[0] + AH0, (0.0, 0.0)), "L": (s[1], P["L"]), "R": (-s[2], P["R"])}


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


@lru_cache(None)
def statics():
    st = {"받침판": base_asm(), "뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    st.update({f"받침 꼬치 {h}": _cyl(SKR, SK_BACK, SK_BACK + SK_AN, *K.hole(h), 32) for h in H_B})
    return st


def movers(s):
    out = {}
    for k, (a, c) in pose(s).items():
        c = (c[0] + O[0], c[1] + O[1])
        out[NM[k]] = _place(solid_of(k), a, c)
        out[NM[k] + "의 가로 꼬치"] = _place(pin_sk(k), a, c)
    return out


def all_solids(s):
    return {**statics(), **movers(s)}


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


# ═════════════════ 꼬치 뽑힘 ═════════════════
def lever_end(side):
    """받침점에서 가장 먼 코 끝(제 좌표)"""
    return max(shapely.get_coordinates(lever_loc(side)).tolist(), key=lambda q: math.hypot(*q))


@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 세 손잡이의 끝, 기어 이끝(24곳), 멈추개 끝에 걸릴 때 받침 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(base_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    pts = {"기어 손잡이": [(*pol(RH0, 30.0 * i), HTOP["W"]) for i in range(12)], "기어 이끝": [(*pol(RT, 15.0 * i), ZT) for i in range(24)]}
    for s in "LR":
        at = lambda q, l: put(Point(q), SG[s] * l, P[s]).coords[0]            # noqa: B023,E731
        pts[NM[s] + " 손잡이"] = [(*at(KNOB[s], l), HTOP[s]) for l in (0.0, UP[s] / 2, UP[s])]
        pts[NM[s] + " 끝"] = [(*at(lever_end(s), l), ZBODY) for l in (0.0, UP[s])]
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, dirs):
            r = np.array([(p[0], p[1], p[2])]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


# ═════════════════ 손가락 끼임 ═════════════════
def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 앞에서 본 윤곽(제 축이 원점), 앞면 높이). e: 윤곽이 한쪽으로 통통한 양"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    out = {"톱니": ("W", fat(made_teeth()), ZT), "기어 원판": ("W", fat(circ(RDISC)), ZD), "기어 손잡이": ("W", fat(rot(unary_union([circ(HUB), circ(PIL, KNOB["W"])]).convex_hull, AH0)), HTOP["W"])}
    for s in "LR":
        out[NM[s] + "의 코"] = (s, fat(lever_loc(s)), ZT)
        out[NM[s] + "의 몸통"] = (s, fat(lever_loc(s, 1)), ZBODY)
        out[NM[s] + "의 손잡이"] = (s, fat(unary_union([circ(HUB), circ(PIL, KNOB[s])]).convex_hull), HTOP[s])
        out[NM[s] + "의 위 턱"] = ("fix", fat(stop_plan(s)), ZSTOP)
    out["받침판"] = ("fix", fat(base_plan()), Z_BASE)
    out["바닥판"] = ("fix", _w(K.BOARD_X[0], K.BOARD_X[1], -20.0, K.BASE_TOP), 70.0)
    return out


def up_lim(side, e=0.0):
    return UP[side] - 2 * e / 46.0 / DEG


@lru_cache(None)
def pinch_paths(e=0.0):
    """손으로 움직일 수 있는 길: [(이름, 자세들, 손이 간 거리(걸음마다), 볼 방향)]"""
    ul, ur, out = up_lim("L", e), up_lim("R", e), []
    end = {s: math.hypot(*lever_end(s)) for s in "LR"}

    def add(nm, ps, by, dirs):
        """by: 손이 미는 것(기어는 이끝에서, 멈추개는 가장 먼 끝에서)"""
        i, r = {"W": (0, RT), "L": (1, end["L"]), "R": (2, end["R"])}[by]
        out.append((nm, ps, [r * abs(b[i] - a[i]) * DEG for a, b in zip(ps, ps[1:])] + [0.0], dirs))
    for h in (HAND_R0, ur):
        add(f"오른쪽을 {h:.0f}도 들고 기어를 시계로", [(t, v, h) for t, v in ride("L", PIT, e, (0.0, 0.0), 260, 1.0)], "W", (1,))
    for h in (HAND_L0, ul):
        add(f"왼쪽을 {h:.0f}도 들고 기어를 반시계로", [(t, h, v) for t, v in ride("R", PIT, e, (0.0, 0.0), 260, -0.5)], "W", (1,))
    add("둘 다 들고 기어를 돌림", [(t, ul, ur) for t in np.linspace(0.0, PIT, 150)], "W", (1, -1))
    for i in range(8):
        t = i * PIT / 8
        a, b = pair("L", e).down(t, ul - 0.5), pair("R", e).down(t, ur - 0.5)
        for h in (b, ur):
            add(f"기어 {t:.0f}도에서 왼쪽을 내리거나 듦(오른쪽 {h:.0f}도)", [(t, v, h) for v in np.linspace(ul, a, 120)], "L", (1, -1))
        for h in (a, ul):
            add(f"기어 {t:.0f}도에서 오른쪽을 내리거나 듦(왼쪽 {h:.0f}도)", [(t, h, v) for v in np.linspace(ur, b, 120)], "R", (1, -1))
    return out


def pinch(e=0.0, part=0, of=1, step=0.5):
    """공통 셈. 예외 없음: 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌. 지름 16(12 까지)과 가는 손가락 지름 10(7.5 까지)을 함께. 돌려줌 둘씩 {짝: (힘, 벌어진 각, 점, 자세, 길)}"""
    out, B, same = ({}, {}), nip_bodies(e), {}
    for i_, (nm, ps, tr, dirs) in enumerate(pinch_paths(e)):
        if (i_ if i_ < 5 else 5 + (i_ - 5) // 2) % of != part:                # 뒤쪽은 둘씩(건너편 멈추개의 자리만 다른 두 길) 한 일꾼이 맡아 같은 틈을 두 번 안 잼
            continue
        if i_ < 5 or i_ % 2:
            same.clear()
        P_, t, memo = [{**{k: (v[0] * DEG, v[1]) for k, v in pose((s[0] - AH0, s[1], s[2])).items()}, "fix": (0.0, (0.0, 0.0))} for s in ps], np.array(tr), {"same": same}
        for o, kw in zip(out, ({}, dict(fing=10.0, squeeze=7.5))):
            q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: t, step=step, cyclic=False, dirs=dirs, first=False, open_max=180.0, memo=memo, **kw)      # noqa: B023
            for k, v in q.items():
                if v["F"] > o.get(k, (0.0,))[0]:
                    o[k] = (v["F"], v["ang"], v["pt"], tuple(round(float(x), 1) for x in ps[v["at"][0]]), nm)
    return out


def nip_fine(side, e=0.0, n=64, step=0.35):
    """멈추개를 내릴 때 코와 톱니 사이만 기어를 더 촘촘히(이 하나를 예순넷으로) 세워 두고 다시 봄. 힘은 기어 각에 따라 뾰족하게 커지므로, 손가락마다 가장 센 두 각의 둘레를 0.13도, 0.05도 간격으로 좁혀 가며 또 봄. 톱니는 멈추개가 지나는 자리에서 20 mm 안만(그 밖에는 손가락이 둘에 함께 안 닿음). 돌려주는 꼴은 pinch 와 같음"""
    B = {k: v for k, v in nip_bodies(e).items() if k == "톱니" or v[0] == side}
    teeth, zone = B["톱니"][1], lever_free(side).buffer(20.0)
    i, r, out, top = "WLR".index(side), math.hypot(*lever_end(side)), ({}, {}), {}
    hi = up_lim(side, e)

    def at(t, fs=(0, 1)):
        t = round(t % PIT, 3)
        fs = [f for f in fs if (t, f) not in top]
        if not fs:
            return
        ps = [tuple(t if q == 0 else (v if q == i else 0.0) for q in range(3)) for v in np.linspace(hi, pair(side, e).down(t, hi - 0.5), 100)]
        P_ = [{k: (v[0] * DEG, v[1]) for k, v in pose((s[0] - AH0, s[1], s[2])).items()} for s in ps]
        wh = P_[0]["W"][0] / DEG
        B["톱니"] = ("W", rot(rot(teeth, wh).intersection(zone), -wh), ZT)
        tr = np.array([r * abs(b[i] - a[i]) * DEG for a, b in zip(ps, ps[1:])] + [0.0])
        memo = {}
        for f in fs:
            o, kw = out[f], ({}, dict(fing=10.0, squeeze=7.5))[f]
            q = pinch_ref(B, lambda gr, k: P_[k][gr], len(ps), lambda a, b: tr, step=step, cyclic=False, dirs=(1,), first=False, open_max=180.0, memo=memo, **kw)
            top[t, f] = max([v["F"] for v in q.values()] or [0.0])
            for k, v in q.items():
                if v["F"] > o.get(k, (0.0,))[0]:
                    o[k] = (v["F"], v["ang"], v["pt"], tuple(round(float(x), 1) for x in ps[v["at"][0]]), f"기어 {t:.1f}도에서 {NM[side]}만 내림")
    for j in range(n):
        at(j * PIT / n)
    for h in (0.13, 0.05):
        for f in (0, 1):
            for t in sorted((t for t, i_ in top if i_ == f), key=lambda t: -top[t, f])[:2]:
                for d in (-2, -1, 1, 2):
                    at(t + d * h, (f,))
    return out


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
R1, R2 = PO + CLR, PN + CLR                           # 구멍 반지름: 아래, 위
Z1, Z2 = (ZB + 0.3, Z_REL), (Z_STEP + 0.3, ZP - 0.6)      # 기둥이 버티는 두 곳의 범위
ZC = (ZB + ZT) / 2                                    # 코와 톱니가 닿는 높이


def journals(loads):
    """부품에 걸리는 힘 [(힘 벡터, 자리)] → 두 버팀 자리의 높이마다 (아래 버팀 힘, 위 버팀 힘, 두 높이, 앞뒤 힘). 첫째는 기운 부품이 닿는 두 끝(가장 뒤와 가장 앞)"""
    out = []
    F = np.sum([f for f, _ in loads], axis=0)
    for z1, z2 in ((Z1[0], Z2[1]), (Z1[1], Z2[1]), (Z1[0], Z2[0]), (Z1[1], Z2[0])):
        M = np.sum([np.cross((p[0], p[1], p[2] - z1), f) for f, p in loads], axis=0)
        r2 = np.array([-M[1], M[0]]) / (z2 - z1)
        out.append((-F[:2] - r2, r2, z1, z2, float(F[2])))
    return out


def jfric(loads, e=0.0):
    """마찰 1 일 때 기둥 둘레 마찰의 돌림힘. 두 버팀 힘이 서로 반대쪽이면 부품이 기울어 구멍의 맨 뒤와 맨 앞 끝에서만 닿고, 같은 쪽이면 어디에나 닿으므로 가장 나쁜 자리로. 앞뒤 힘은 가로 꼬치(앞으로)나 뒤 턱(뒤로)이 받음"""
    best = 0.0
    for i, (a, b, _, _, z) in enumerate(journals(loads)):
        if i == 0 or a @ b > 0:
            best = max(best, np.hypot(*a) * (R1 + e) + np.hypot(*b) * (R2 + e) + abs(z) * (R_RING if z < 0 else RHO_S))
    return best


SLANT = {"곧게": (0.0, 0.0), "바깥으로 15도": (15.0, 0.0), "안으로 15도": (-15.0, 0.0), "앞으로 15도": (0.0, 15.0), "뒤로 15도": (0.0, -15.0)}
FING_L, FING_NEED = 15.0, 13.2                        # 손잡이를 쥔 손가락 끝 길이, 다른 것과의 거리
LOCK_NEED = 0.77 * 1.1


def push_at(k, z, side, fwd, sense=1.0):
    """손잡이 k 를 돌리는 쪽으로 1 로 미는 힘(비스듬한 각까지)과 그 자리"""
    p, a = KNOB[k], (knob_dir(k) + 90.0 * sense - sense * side)
    c = math.cos(fwd * DEG)
    return np.array([c * math.cos(a * DEG), c * math.sin(a * DEG), math.sin(fwd * DEG)]), (p[0], p[1], z)


@lru_cache(None)
def locks():
    """손잡이로 돌릴 때 잠기기 시작하는 마찰: 부품마다 (가장 작은 값, 어떻게)"""
    out = {}
    for k in "WLR":
        best = (99.0, "")
        for e, (zn, z), (sn, v), sense in itertools.product((-0.3, 0.0, 0.3), (("가운데", HTOP[k] - FING_L / 2), ("끝", HTOP[k])), SLANT.items(), (1.0, -1.0)):
            f, p = push_at(k, z, *v, sense)
            best = min(best, (abs(_x(p, f)) / jfric([(f, p)], max(e, 0.0)), f"{zn} {sn}"))
        out[k] = best
    return out


def contact(p, th, lam, back=False):
    """기어와 멈추개가 닿는 점과, 기어가 멈추개를 미는 방향(기어 축이 원점, 기어는 돌리지 않은 좌표로 되돌림). back: 막히는 옆면(코 끝이 바닥에 닿는 자리는 빼고)"""
    T = rot(p.T, th)
    if back:                                                                  # 코를 0.3도 들어 바닥에서 떼고, 기어를 조금 물려서 가장 가까운 두 점
        lam, t = lam + 0.3, th
        while p.ov(t, lam):
            t -= p.s * 0.02
        T, th = rot(p.T, t - p.s * 0.02), t
        g = rot(p.lever(t, lam), t)
        q = g.difference(circ(NB + 0.6))
        a, b = shapely.get_coordinates(shapely.shortest_line(T, q))
    else:
        a, b = shapely.get_coordinates(shapely.shortest_line(T, rot(p.lever(th, lam + 0.12), th)))
    n = (b - a) / max(np.hypot(*(b - a)), 1e-9)
    return b, n


@lru_cache(None)
def draw_in(side, e=0.0, off=(0.0, 0.0)):
    """앉은 멈추개에 기어가 막힐 때: (마찰이 없어도 코가 이골 안으로 끌려드는 각, 기어 돌림힘에 대한 팔, 닿는 반지름)"""
    p = pair(side, e, off)
    th, lam = seats(side, e, off)[2]
    c, n = contact(p, th, lam, True)
    r = c - np.array(p.P)
    return math.degrees(math.asin(-p.s * _x(r, n) / np.hypot(*r))), abs(_x(c, n)), float(np.hypot(*c))


@lru_cache(None)
def ride_rows(side, e=0.0):
    """이가 멈추개를 밀어 올리며 지나가는 동안 닿는 자리마다: [(기어 각, 들린 각, 닿는 점, 미는 방향, 기어에 대해 멈추개가 미끄러지는 방향)]"""
    p, q, out = pair(side, e), ride(side, PIT, e, (0.0, 0.0), 260, p_start(side)), []
    for (t0, l0), (t1, l1) in zip(q[::3], q[3::3]):
        if l1 < l0 - 0.02 or l0 < 0.3:                                        # 떨어지는 동안과 앉아 있는 동안은 밀지 않음
            continue
        c, n = contact(p, t0, l0)
        w, v = p.s * (l1 - l0), t1 - t0
        r = c - np.array(p.P)
        rel = np.array([-r[1], r[0]]) * w - np.array([-c[1], c[0]]) * v
        rel = rel - (rel @ n) * n
        out.append((t0, l0, c, n, rel / max(np.hypot(*rel), 1e-9)))
    return tuple(out)


def p_start(side):
    return 1.0 if side == "L" else -0.5


def ride_lock(side, e=0.0):
    """기어가 멈추개를 밀어 올릴 때 잠기기 시작하는 마찰의 최솟값과 그 자리(들린 각)"""
    p, best = pair(side, e), (99.0, 0.0)
    for _, lam, c, n, t in ride_rows(side, e):
        r = c - np.array(p.P)

        def lift(m):
            f = n - m * t
            return p.s * _x(r, f) - m * jfric([(np.array([*f, 0.0]), (*r, ZC))], max(e, 0.0))      # noqa: B023
        lo, hi = 0.0, 3.0
        if lift(hi) > 0:
            continue
        for _ in range(30):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if lift(m) > 0 else (lo, m)
        best = min(best, (lo, lam))
    return best


@lru_cache(None)
def masses(solid=False):
    """부품마다 (무게 g, 무게 중심). solid: 속이 꽉 찬 것으로, 아니면 벽 4겹과 위아래 껍데기에 속 15퍼센트로(0.4 mm 마다 잘라 셈)"""
    out = {}
    for k in "WLR":
        m = solid_of(k)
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


def weigh(side, lam, solid):
    """멈추개 무게가 내려가는 쪽으로 돌리는 돌림힘과, 마찰 1 일 때 축이 붙잡는 돌림힘"""
    w, c = masses(solid)[side]
    x, y = rot(Point(c[0], c[1]), SG[side] * lam).coords[0]
    f = w * G_ACC
    return SG[side] * x * f, jfric([(np.array([0.0, -f, 0.0]), (x, y, c[2]))])


def drop_ratio(side, mu):
    """제 무게로 내려오는 힘과 축 마찰의 비(들린 각 전체에서 가장 작은 값)"""
    return min(a / (mu * b) for so in (False, True) for lam in np.linspace(-0.5, UP[side], 10) for a, b in [weigh(side, lam, so)])


@lru_cache(None)
def hand_need(mu, z_end=False, side=0.0, fwd=0.0, load=1.0):
    """기어 이끝에 load 뉴턴 짐을 단 채 천천히 움직이는 손 힘: (기어 손잡이로 돌리며 멈추개를 넘김, 왼쪽을 듦, 오른쪽을 듦)"""
    out = []
    ms = masses(True)
    for k in "WLR":
        need, best = 0.0, 0.0
        if k == "W":
            for s in "LR":
                p = pair(s)
                for _, lam, c, n, t in ride_rows(s):
                    r, f = c - np.array(p.P), n - mu * t
                    a, b = weigh(s, lam, True)
                    up = p.s * _x(r, f) - mu * jfric([(np.array([*f, 0.0]), (*r, ZC))])
                    N = (a + mu * b) / max(up, 1e-9)
                    need = max(need, N * (abs(_x(c, f)) + mu * np.hypot(*f) * R1 * 1.2))
            w = ms["W"][0] * G_ACC
            need += load * (RT + mu * R1 * 1.2) + mu * w * R1 * 1.6 + w * math.hypot(*ms["W"][1][:2])
        else:
            a, b = weigh(k, 0.0, True)
            ang, arm, r = draw_in(k)
            N, d = load * RT / arm, np.hypot(*lever_end(k))
            need = a + mu * b + N * d * (mu + math.sin(max(ang, 0.0) * DEG)) + mu * N * (1 + mu) * R1 * 1.2      # 짐이 코를 옆면에 누르는 마찰과, 끌려드는 힘
        for sense in (1.0, -1.0):
            f, p = push_at(k, HTOP[k] - (0.0 if z_end else FING_L / 2), side, fwd, sense)
            q = abs(_x(p, f)) - mu * jfric([(f, p)])
            best = max(best, need / q if q > 0 else float("inf"))
        out.append(best)
    return tuple(out)


# ═════════════════ 기둥의 세기 ═════════════════
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return math.pi * (r ** 4 - b ** 4) / (4 * r)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


def post_stress(loads_list):
    """기둥의 세 자리(뿌리, 홈, 가는 곳)에서 가장 큰 층 사이 당김. 부품이 기울어 구멍의 두 끝에서 기둥을 미는 것으로 봄(두 힘이 같은 쪽이면 어느 자리나)"""
    out = [0.0, 0.0, 0.0]
    for loads in loads_list:
        for i, (a, b, z1, z2, fz) in enumerate(journals(loads)):
            if i and a @ b <= 0:
                continue
            a, b = -a, -b
            for k, (z, r, q) in enumerate(((Z_BASE, PO, B0), (ZG0, PG, B1), (Z_STEP, PN, B2))):
                M = b * max(z2 - z, 0.0) + a * max(z1 - z, 0.0)
                pull = max(fz, 0.0) / (math.pi * (r * r - q * q)) if k < 2 else 0.0
                out[k] = max(out[k], 1.5 * float(np.hypot(*M)) / tube(r, q) + pull)
    return out


def grip(k, z=None):
    """손잡이 k 를 50 뉴턴으로 26 방향(손가락 가운데 높이)"""
    p = (*KNOB[k], HTOP[k] - FING_L / 2 if z is None else z)
    return [[(HOLD * np.array(d), p)] for d in DIRS]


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


# ═════════════════ 세기(한 손 50 뉴턴) ═════════════════
def stop_mid(side):
    """위 턱에 닿는 점(다 들었을 때 가장 가까운 곳)과 받침점에서의 거리"""
    a, b = shapely.get_coordinates(shapely.shortest_line(rot(lever_plan(side)[0], SG[side] * (UP[side] - 0.05), P[side]), stop_plan(side)))
    return b, math.hypot(b[0] - P[side][0], b[1] - P[side][1])


def beta_post(M, b, t):
    """원판 가운데의 기둥을 비틀어 넘어뜨리는 돌림힘 M 이 기둥 둘레(반지름 b)에서 두께 t 판을 굽히는 응력(Roark 의 표에서 바깥이 먼 때 0.95 M / b t t. 위아래 1.2 mm 껍데기만 셈)"""
    return 0.95 * M / b / (6 * slab(1.0, t, 0.0) / 1.0)


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    kt, rows = 1.5, []
    up = {"W": ZBODY, "L": ZTALL, "R": ZTALL}
    for k in "WLR":
        zh = HTOP[k] - FING_L / 2
        rows.append((f"{NM[k]} 손잡이 뿌리(옆으로)", kt * HOLD * (zh - (HTOP[k] - 15.0)) / tube(KN, H_BORE), LIM_X))
        rows.append((f"{NM[k]} 손잡이 아래 굵은 기둥(옆으로)", kt * HOLD * (zh - up[k]) / tube(PIL, H_BORE), LIM_X))
    load = {k: grip(k) for k in "WLR"}
    fem = []
    for s in "LR":
        p, (th, lam) = pair(s), seats(s)[2]
        c, n = contact(p, th, lam, True)
        arm = abs(_x(c, n))
        F = HOLD * RT / arm                                                   # 이끝을 50 뉴턴으로 막히는 쪽으로 억지로 돌릴 때(손잡이로는 이보다 약함)
        r = c - np.array(p.P)
        load[s].append([(np.array([*(n * F), 0.0]), (*rot(Point(*r), -SG[s] * lam).coords[0], ZC))])
        # 기어: 손잡이를 막히는 쪽으로 50 뉴턴, 되미는 힘은 코에서. 손잡이는 어느 자리에나 올 수 있음
        N = HOLD * KNOB["W"][0] / arm
        for a in range(0, 360, 30):
            h = np.array(pol(KNOB["W"][0], a))
            t = np.array([-h[1], h[0]]) / np.hypot(*h) * SG[s]
            load["W"].append([(np.array([*(t * HOLD), 0.0]), (*h, HTOP["W"] - FING_L / 2)), (np.array([*(-n * N), 0.0]), (*c, ZC))])
        # 멈추개: 위 턱에 닿은 채 손잡이를 더 듦(되미는 힘은 턱에서)
        q, R_ = stop_mid(s)
        q = q - np.array(P[s])
        u = np.array([-q[1], q[0]]) / R_ * SG[s]
        k = np.array(rot(Point(KNOB[s]), SG[s] * UP[s]).coords[0])
        v = np.array([-k[1], k[0]]) / np.hypot(*k) * SG[s]
        Fs = HOLD * np.hypot(*k) / R_
        load[s].append([(np.array([*(v * HOLD), 0.0]), (*k, HTOP[s] - FING_L / 2)), (np.array([*(-u * Fs), 0.0]), (*q, (ZB + ZSTOP) / 2))])
        sp = stop_plan(s)
        rows.append((f"{NM[s]} 위 턱의 뿌리(턱에 닿은 채 손잡이를 더 듦)", kt * Fs * (ZSTOP - Z_BASE) / zmod_axis(rot(sp.difference(sp.buffer(-WALL)), -math.degrees(math.atan2(u[1], u[0]))), 90.0), LIM_X))
        rows.append((f"{NM[s]} 위 턱의 꼭대기를 옆으로(모든 방향)", max(kt * HOLD * (ZSTOP - Z_BASE) / zmod_axis(rot(sp.difference(sp.buffer(-WALL)), a), 90.0) for a in range(0, 180, 5)), LIM_X))
        g = rot(lever_plan(s)[0], SG[s] * lam, P[s]).intersection(circ(RC + 4.0))
        fem.append((f"{NM[s]}의 코(이끝을 억지로 돌릴 때, 유한 요소)", _fem(g, lambda x, y: np.hypot(x, y) > RC + 2.5, tuple(c + n * 0.2), tuple(n * F), ZT - ZB), LIM_P))
        a0 = math.degrees(math.atan2(c[1], c[0]))
        w = rot(made_teeth(), th).intersection(Polygon([pol(30.0, a0 - 17), pol(60.0, a0 - 17), pol(60.0, a0 + 17), pol(30.0, a0 + 17)]))
        fem.append((f"기어의 이({NM[s]}에 걸려 억지로 돌릴 때, 유한 요소)", _fem(w, lambda x, y: np.hypot(x, y) < RR - 4.0, tuple(c - n * 0.2), tuple(-n * F), ZT - ZB), LIM_P))
    rows += fem
    root = 0.0
    for k in "WLR":
        q = post_stress(load[k])
        root = max(root, q[0] * tube(PO, B0) / 1.5)
        rows += [(f"{NM[k]} 기둥의 {nm}(26방향과 억지로)", v, LIM_X) for nm, v in zip(("뿌리", "홈", "가는 곳"), q)]
    rows.append(("받침판이 기둥 둘레에서 굽음", max(beta_post(root, PO, Z_RING), beta_post(root, R_RING, Z_BASE)), LIM_P))
    m = wheel_local()
    rows.append(("기어의 이끝을 앞이나 뒤로", max(plate_rows(m, a, HUB, RT - 3.0, RT)[0] for a in (90.0, 180.0, 180.0 + PIT / 2)), LIM_P))
    rows.append(("기어 손잡이를 앞으로", plate_rows(m, 0.0, HUB, KNOB["W"][0] - PIL, KNOB["W"][0])[0], LIM_P))
    for s in "LR":
        e = lever_end(s)
        m, a = lever_local(s), math.degrees(math.atan2(e[1], e[0]))
        rows.append((f"{NM[s]}의 끝을 앞이나 뒤로", plate_rows(m, a, HUB, math.hypot(*e) - 6.0, math.hypot(*e))[0], LIM_P))
        w = min(b[3] - b[1] for x in (18.0, 22.0, 26.0) for b in [K.D.man_slice(m.rotate((0.0, 0.0, -knob_dir(s))).rotate((0.0, -90.0, 0.0)), x).bounds])
        T = HOLD * (HTOP[s] - FING_L / 2 - (ZB + ZWEB) / 2)
        rows.append((f"{NM[s]} 몸통의 비틀림(전단을 당김으로 고침)", math.sqrt(3) * T / (2 * (w - WALL) * (ZWEB - ZB - SKIN) * SKIN), LIM_P))
    span = 2 * math.sqrt((PO + CLR) ** 2 - (RHO_S - SKR0) ** 2)
    rows.append(("가로 꼬치(부품을 앞으로)", HOLD * span / 4 / (math.pi * K.SKEWER_D ** 3 / 32), LIM_SK))
    lip = 2 * math.sqrt((PO - REL) ** 2 - (RHO_S - SKR0) ** 2)
    rows.append(("기둥 홈의 앞 입술(부품을 앞으로)", kt * HOLD * (PO - REL - PG) * 6 / (lip * (Z_STEP - ZG1 - 2.0) ** 2), LIM_X))
    return rows


# ═════════════════ 입체로 확인 ═════════════════
KEYS = ("둘 다 내림", "오른쪽을 듦", "왼쪽이 이를 넘음", "왼쪽 코에 걸림", "오른쪽이 이를 넘음", "오른쪽 코에 걸림")
ASM = 0
DRAW = "왼쪽이 이를 넘음"


def at_key(k):
    c, q = cycle()
    return c[q[k]]


@lru_cache(None)
def extent():
    bs = [m.bounding_box() for s in cycle()[0][::15] + ((0.0, UP["L"], UP["R"]),) for m in movers(s).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def solid_teeth():
    """만든 기어 입체를 잘라 이를 세고, 이끝과 이뿌리 반지름, 이 높이 가운데의 두께를 잼"""
    g = big(K.D.man_slice(wheel_local(), (ZB + ZT) / 2))
    r = np.hypot(*np.array(g.exterior.coords).T)
    seg = [s.length for s in getattr(circ((RT + RR) / 2, n=256).exterior.intersection(Polygon(g.exterior)), "geoms", [])]
    mid = [v for v in seg if v > 0.2]
    return len(mid) - (len(mid) > NT), float(r.max()), float(r.min()), float(np.median(mid))


def _over(part, of=2):
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수)"""
    c, st = cycle(), statics()
    idx = sorted({*range(0, len(c[0]), 12), *c[1].values()})
    ps = [c[0][i] for i in idx] + [(t, UP["L"] - 0.05, UP["R"] - 0.05) for t in (0.0, 9.0, 18.0)]
    worst, who = 0.0, ""
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b]) if {a, b} != {"뒤판", "바닥판"} else 0.0
            if v > worst:
                worst, who = v, f"{a}~{b}"
    ps = ps[part::of]
    for s in ps:
        m = movers(s)
        for a, b in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[a], st[b] if b in st else m[b])
            if v > worst:
                worst, who = v, f"{a}~{b}(기어 {s[0]:.1f}도)"
    return worst, who, len(ps)


@lru_cache(None)
def solid_lock():
    """걸린 자세에서 기어 입체를 막히는 쪽으로 1도 더 돌리면 코와 겹치는 부피, 반대쪽으로 1도 돌리면(멈추개는 따라 들림) 안 겹침: 쪽마다. 한쪽만 내려 있을 때"""
    out = {}
    for s in "LR":
        th, lam = seats(s)[2]
        d = lambda t, v: hit(_place(wheel_local(), t + AH0, O), _place(lever_local(s), SG[s] * v, (P[s][0] + O[0], P[s][1] + O[1])))      # noqa: B023,E731
        t = th - SG[s] * 1.0
        out[s] = (d(th, lam), min(d(th + SG[s] * 1.0, lam + x) for x in np.arange(-0.6, 0.61, 0.1)), d(t, pair(s).down(t, lam)))
    return out


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


@lru_cache(None)
def keep_report():
    """앞으로 당길 때(가로 꼬치와 함께) 부품마다 (처음 닿는 거리의 최대, 0.4 더 갔을 때 막힌 부피의 최소)와 뒤로 밀 때 처음 닿는 거리"""
    st, out = statics(), {}
    for s in (at_key(k) for k in KEYS):
        d = movers(s)
        for k in "WLR":
            m = d[NM[k]] + d[NM[k] + "의 가로 꼬치"]
            z, v = _first(m, [st["받침판"]])
            b, _ = _first(m, [st["받침판"]], (0.0, 0.0, -1.0))
            q = out.get(k, (0.0, 1e9, 0.0))
            out[k] = (max(q[0], z), min(q[1], v), max(q[2], b))
    return out


TILT = 2 * CLR / (ZP - 0.6 - ZB) / DEG                                        # 구멍 틈만큼 기우는 각


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def tilt_gaps():
    """세 부품을 구멍 틈만큼 여덟 방향으로 기울였을 때 (이웃과의 가장 가까운 거리, 짝), 코와 톱니가 앞뒤로 겹쳐 무는 두께의 최소. 제 기둥 둘레는 늘 닿으므로 빼고, 기어와 멈추개는 서로 얹히는 짝이라 앞뒤로만 봄"""
    st, best = statics(), (9e9, "")
    for s in (*(at_key(k) for k in KEYS), *((0.0, UP["L"] * q, UP["R"] * q) for q in (0.3, 0.6, 0.85))):      # 뒤의 셋은 손으로 들어 올리는 길의 가운데
        d = movers(s)
        for k in "WLR":
            bare = st["받침판"]
            if k != "W" and s["WLR".index(k)] > UP[k] - 0.5:                  # 위 턱에 닿아 있는 자세에서만 제 위 턱을 뺌(n232 처럼)
                bare = bare - K.prism(on_o(stop_plan(k)).buffer(0.02), Z_BASE + 0.01, 90.0)
            c = (AXES[k][0] + O[0], AXES[k][1] + O[1])
            for az in range(0, 360, 45):
                t = tilt_solid(d[NM[k]] - _cyl(R_RING + 1.0, 0.0, 90.0, *c), TILT, az, (*c, (ZB + ZP) / 2)).translate((0.0, 0.0, Z_RING - ZB))      # 뒤로 끝까지 밀린 채
                for nm, o in [(q, bare if q == "받침판" else m) for q, m in st.items()] + [(NM[j], d[NM[j]]) for j in "LR" if k != "W" and j != k] + [(NM[j] + "의 가로 꼬치", d[NM[j] + "의 가로 꼬치"]) for j in "WLR" if j != k]:
                    if not _bb_hit(t, o, min(best[0], 6.0)):                  # 겉 상자끼리 이미 더 멀면 볼 것 없음
                        continue
                    v = float(t.min_gap(o, min(best[0], 6.0)))                 # 이미 찾은 것보다 먼 거리는 잴 것 없음(최솟값은 같음)
                    if v < best[0]:
                        best = (v, f"{NM[k]}~{nm}")
    fw = max(v[0] for v in keep_report().values()) + Z_ALL_BACK
    return best, ZT - ZB - fw - 2 * TILT * DEG * RT


Z_ALL_BACK = ZB - Z_RING


@lru_cache(None)
def room():
    """같은 높이에서 서로 스치는 짝의 옆 틈(한 주기의 최소): 부품이 둘레로 0.3 씩 통통해도(0.6) 남아야 함"""
    out = {}
    put_ = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), float(v)))   # noqa: E731
    bs = unary_union([Point(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]).buffer(SKR) for h in H_B])
    put_("두 멈추개", lever_free("L").distance(lever_free("R")))
    put_("기어와 받침 꼬치", circ(RT).distance(bs))
    lump = unary_union([circ(HUB), circ(PIL, KNOB["W"])]).convex_hull
    for s in "LR":
        put_("멈추개와 받침 꼬치", lever_free(s).distance(bs))
        put_("멈추개와 건너편 위 턱", lever_free(s).distance(stop_plan("R" if s == "L" else "L")))
        put_("기어와 위 턱", circ(RT).distance(stop_plan(s)))
        put_("기어와 멈추개의 통", circ(RT).distance(circ(HUB, P[s])))
        for t, l, r in cycle()[0][::4]:
            v = l if s == "L" else r
            g, b = (rot(lever_plan(s)[i], SG[s] * v, P[s]) for i in (0, 1))
            put_("멈추개의 두꺼운 몸통과 이끝", b.distance(circ(RT)))
            put_("코와 기어 앞 원판", g.distance(circ(RDISC)))
            put_("멈추개와 기어 손잡이 덩이", b.distance(rot(lump, t + AH0)))
    return out


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 안 가린 몫의 한 주기 최소: 두 코 끝 둘레 5 mm 원(그보다 앞에 있는 모든 것이 가림)"""
    out = [1.0, 1.0]
    for i, s in enumerate(cycle()[0][::20]):
        top = unary_union([K.D.man_plan(m.trim_by_plane((0.0, 0.0, 1.0), ZT + 0.05)) for m in movers(s).values()])
        for j, k in enumerate("LR"):
            q = nose_plan(k).intersection(circ(NB + 0.5)).centroid
            z = affinity.translate(rot(q, SG[k] * s[1 + j], P[k]), *O).buffer(5.0)
            out[j] = min(out[j], 1 - top.intersection(z).area / z.area)
    return tuple(out)


@lru_cache(None)
def finger_gap():
    """세 손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 부품·꼬치 사이의 가장 가까운 거리(손잡이마다), 그리고 제 몸의 앞면까지 손가락 끝에서의 앞뒤 거리"""
    out, bare = {}, {k: statics()["받침판"] - _cyl(PO + 0.1, ZB, 90.0, AXES[k][0] + O[0], AXES[k][1] + O[1]) for k in "WLR"}
    for i in range(0, len(cycle()[0]), 40):
        s = cycle()[0][i]
        d, p = all_solids(s), pose(s)
        for k in "WLR":
            q = put(Point(KNOB[k]), *p[k]).coords[0]
            for a in range(0, 360, 45):
                fz = _cyl(FING_D / 2, HTOP[k] - FING_L, HTOP[k], *pol(KN + FING_D / 2, a, (q[0] + O[0], q[1] + O[1])), 32)
                for nm, m in d.items():
                    if nm.startswith(NM[k]) or not _bb_hit(fz, m, min(out.get(k, (40.0,))[0], 40.0)):      # 겉 상자끼리 이미 더 멀면 볼 것 없음
                        continue
                    if nm == "받침판":                                        # 제 기둥은 앞이 막힌 통 속에 들어 있어 손가락이 못 닿음
                        m = bare[k]
                    g = float(fz.min_gap(m, min(out.get(k, (40.0,))[0], 40.0)))
                    if g < out.get(k, (99.0,))[0]:
                        out[k] = (g, nm)
    return out, {k: HTOP[k] - FING_L - (ZBODY if k == "W" else ZTALL) for k in "WLR"}


@lru_cache(None)
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, s = statics(), cycle()[0][ASM]
    mv, out = movers(s), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur, fw = [st["뒤판"], st["바닥판"]], (0.0, 0.0, 1.0)
    todo = [("받침판", st["받침판"], fw, 40.0)] + [(f"받침 꼬치 {h}", st[f"받침 꼬치 {h}"], fw, 20.0) for h in H_B]
    for k in "WLR":
        todo += [(NM[k], mv[NM[k]], fw, 60.0), (NM[k] + "의 가로 꼬치", mv[NM[k] + "의 가로 꼬치"], (*pin_way(k, s), 0.0), 42.0)]
    for nm, m, d, L_ in todo:
        v = slide(m, cur, d, L_, 1.0)
        if "가로" in nm:                                                       # 통 밖으로 다 빠진 꼬치를 이어서 앞으로 40 mm 빼냄(넣을 때는 거꾸로)
            v = max(v, slide(m.translate(tuple(L_ * x for x in d)), cur, fw, 40.0, 1.0))
        out.append((nm, v))
        cur.append(m)
    return out


def pin_way(k, s):
    """가로 꼬치를 빼는 쪽: 기어는 오른쪽 아래, 멈추개는 위"""
    a = pin_at(k)[1] + pose(s)[k][0]
    v = pol(1.0, a)
    return v if (v[1] > 0) == (k != "W") else (-v[0], -v[1])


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


# ═════════════════ 뽑기 오차 ═════════════════
def rob(i):
    """윤곽이 한쪽으로 e 통통하고 축이 d 어긋날 때(구멍 틈까지, 여덟 방향): (e, d, 앉는 창의 최소, 헛도는 각의 최소, 최대, 끌려드는 각의 최소, 다 앉아서 막힘, 풀린 쪽으로 이 두 개를 넘기며 다시 앉음)"""
    e, d = ROB[i]
    q = {s: [] for s in "LR"}
    ok = turn = True
    for s in "LR":
        for a in range(8):
            o = tuple(np.round(pol(d + CLR, 45.0 * a), 3).tolist())
            b = seats(s, e, o)
            if b is None or b[2] is None:
                ok = False
                continue
            q[s].append((b[0], b[1], b[2][0], draw_in(s, e, o)[0]))
            if a % 2 == 0:
                r = ride(s, 2.4 * PIT, e, o, 624, b[2][0])              # 막힌 자리에서 이 두 개를 넘겨 다시 떨어질 때까지
                low = [t for t, v in r if v < SEAT]
                turn = turn and any(abs(t - b[2][0]) > PIT * 0.8 for t in low) and any(abs(t - b[2][0]) > PIT * 1.8 for t in low) and max(v for _, v in r) < UP[s] - 1.0
    if not ok:
        return e, d, -9.0, 0.0, 99.0, -9.0, False, turn
    win = min(min(l[1], r[1]) - max(l[0], r[0]) for l in q["L"] for r in q["R"])
    pl = [l[2] - r[2] for l in q["L"] for r in q["R"]]
    return e, d, win, min(pl), max(pl), min(x[3] for v in q.values() for x in v), ok, turn


ROB = ((0.0, 0.3), (0.3, 0.0), (-0.3, 0.0), (0.2, 0.3), (-0.2, 0.3), (0.3, 0.3), (-0.3, 0.3))


# ═════════════════ 빠르게 돌릴 때(시간 흉내) ═════════════════
@lru_cache(None)
def floor_of(side, e=0.0):
    """기어 각(이 하나를 0.1도마다)에 따라 멈추개가 얹히는 각"""
    p, n = pair(side, e), 257
    return tuple(p.down(PIT * i / n, 20.0, 0.02) for i in range(n))


@lru_cache(None)
def swing_of(side, solid):
    """받침점 둘레로 도는 관성(g 제곱 mm)"""
    m = lever_local(side)
    t = K.to_mesh(m)
    t.density = RHO
    c, (w, _), (w1, _) = t.center_mass, masses(solid)[side], masses(True)[side]
    return float(t.moment_inertia[2, 2] + t.mass * (c[0] ** 2 + c[1] ** 2)) * w / w1


def fast_sim(side, mu, solid, back, wait, rps=2.0, e=0.0, dt=2e-5, bounce=0.4):
    """기어를 1초에 rps 바퀴로 0.5초 넘게 돌리다 갑자기 멈춤(멈추는 자리는 이 하나를 여덟로 나눈 자리마다). wait 초 기다린 뒤 거꾸로 back(1초에 몇 바퀴)로 돌림. 멈추개는 제 관성과 무게로 튀고 위 턱에도 부딪힘.
    자리마다 돌려줌: (멈춘 뒤 멈추개가 가만히 얹힐 때까지 걸린 초, 거꾸로 막힐 때까지 돈 각(두 이를 넘게 돌면 99), 가장 많이 들린 각)"""
    F, s, I, u = floor_of(side, e), SG[side], swing_of(side, solid) * 1e-6, UP[side]
    n = len(F)
    lam_t = np.linspace(-4.0, u + 1.0, 60)
    G = [weigh(side, float(v), solid) for v in lam_t]
    c4, c3, c2, c1, c0 = (float(v) / I * dt for v in np.polyfit(lam_t, [g[0] for g in G], 4))
    d = mu * max(g[1] for g in G) / I * dt

    def low(th):
        x = th % PIT / PIT * n
        i = int(x)
        p, q = F[i % n], F[(i + 1) % n]
        return p + (q - p) * (x - i) if abs(q - p) < 1.5 else max(p, q)

    def step(lam, w, f, vf):
        v = w - ((((c4 * lam + c3) * lam + c2) * lam + c1) * lam + c0)
        w = v - d if v > d else (v + d if v < -d else 0.0)
        lam += w * dt / DEG
        if lam < f:
            return f, (vf + bounce * (vf - w) if vf - w > 0.05 else vf)
        if lam > u:
            return u, -bounce * max(w, 0.0)
        return lam, w

    marks = [PIT * (int(0.5 * rps * NT) + x / 8) for x in range(8)]
    lam, w, top, i, out = low(0.0), 0.0, 0.0, 0, []
    for total in marks:                                                       # 돌리는 동안은 여덟 자리가 같은 길이라 이어서 셈
        while (i + 1) * dt <= total / (360.0 * rps):
            i += 1
            th = -s * 360.0 * rps * i * dt
            f = low(th)
            lam, w = step(lam, w, f, max((low(th - s * 360.0 * rps * 1e-4) - f) * DEG / 1e-4, 0.0))      # 이가 밀어 올리는 빠르기
            top = max(top, lam)
        l, v, hi, quiet, still, f = lam, w, top, None, 0, low(-s * total)
        for k in range(1, int(wait / dt) + 1):
            l, v = step(l, v, f, 0.0)
            hi = max(hi, l)
            still = still + 1 if l < f + 0.05 and abs(v) < 0.05 else 0
            if still * dt > 0.01:                                             # 0.01초 동안 가만히 있으면 그대로 멈춘 것
                quiet = (k - still) * dt
                break
        k, stop = 0, 99.0
        while 360.0 * back * k * dt < 2.2 * PIT:
            k += 1
            nx = -s * total + s * 360.0 * back * k * dt
            f = low(nx)
            if f > l + 0.35:                                                  # 코가 이보다 낮게 있으면 이 옆면에 걸림
                stop = 360.0 * back * k * dt
                break
            l, v = step(l, v, f, max((low(nx + s * 360.0 * back * 1e-4) - f) * DEG / 1e-4, 0.0))
        out.append((9.0 if quiet is None else quiet, stop, hi))
    return out


def fast_table(side):
    """{(마찰, 속을 꽉 채움): (내려앉는 데 걸리는 가장 긴 초, 천천히 되돌릴 때(1초에 반 바퀴) 막힐 때까지의 가장 큰 각, 쉬지 않고 같은 빠르기로 되돌릴 때의 각(이 둘을 넘게 돌면 99), 가장 많이 들린 각)}"""
    out = {}
    for mu, so in itertools.product((0.2, 0.5, 0.77), (False, True)):
        a, b = fast_sim(side, mu, so, 0.5, 0.4), fast_sim(side, mu, so, 2.0, 0.0)
        out[mu, so] = (max(q[0] for q in a), max(q[1] for q in a), max(q[1] for q in b), max(q[2] for q in a))
    return out


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
left_make = lru_cache(None)(lambda: _flat(lever_local("L")))
right_make = lru_cache(None)(lambda: _flat(lever_local("R")))

PARTS = [
    dict(file="239-base.stl", label="받침판(기둥 세 개와 위 턱 두 개가 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="239-gear.stl", label="기어(손잡이가 한 몸)", count=1, make=wheel_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="239-left.stl", label="왼쪽 멈추개(손잡이가 한 몸)", count=1, make=left_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="239-right.stl", label="오른쪽 멈추개(손잡이가 한 몸)", count=1, make=right_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_PIN, count=3, use="가로 꼬치(기어와 두 멈추개의 굵은 통을 가로질러, 부품이 기둥에서 못 나오게 막아요)", at=["기어", "왼쪽", "오른쪽"]),
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)
LOST_MM, LOST_DEG = 3, 7                             # 둘 다 내렸을 때 기어 손잡이가 노는 거리와 각(검사에서 입체로 잼)

GUIDE = dict(
    principle="기어는 둘레에 이가 난 바퀴예요. 멈추개는 이와 이 사이의 골에 코를 넣어 기어를 멈추게 하는 막대예요. "
              "왼쪽 멈추개는 기어가 시계 반대 방향으로 도는 것을 막아요. 오른쪽 멈추개는 시계 방향으로 도는 것을 막아요. 그래서 둘 다 내려오면 기어는 어느 쪽으로도 못 돌아요. "
              "코의 두 옆은 모양이 달라요. 한쪽은 거의 곧게 서 있어서 이가 밀어도 코가 골 안으로 더 끌려 들어가요. 다른 쪽은 비탈이라서 이가 밀면 코가 비탈을 타고 들려요. "
              "오른쪽 멈추개를 들면 기어는 시계 방향으로만 돌아요. 이때 왼쪽 멈추개는 이를 하나씩 타고 넘으며 딸깍거려요. 손을 멈추고 거꾸로 돌리면 바로 걸려요. 왼쪽을 들면 반대가 돼요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 세 기둥이 앞을 보고, 기둥 두 개가 위에 와야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"기어를 손잡이가 앞으로 오게 들고 아래 기둥에 끝까지 끼워요. 손잡이는 왼쪽 아래에 두어요. {SK_PIN} mm 꼬치 1개를 기어 가운데 굵은 통의 옆 구멍에 밀어 넣어요. 양쪽으로 똑같이 나오게 해요.",
        f"왼쪽 멈추개를 왼쪽 위 기둥에 끝까지 끼워요. 뾰족한 코가 오른쪽에서 아래를 봐야 해요. {SK_PIN} mm 꼬치 1개를 굵은 통의 옆 구멍에 위에서 밀어 넣어요. 양쪽으로 똑같이 나오게 해요.",
        f"오른쪽 멈추개를 오른쪽 위 기둥에 끝까지 끼워요. 뾰족한 코가 왼쪽에서 아래를 봐야 해요. {SK_PIN} mm 꼬치 1개를 굵은 통의 옆 구멍에 위에서 밀어 넣어요. 양쪽으로 똑같이 나오게 해요.",
        f"두 멈추개를 살짝 들었다 놓아요. 코가 골에 떨어지지 않으면 기어를 조금 돌려요. 이제 기어 손잡이를 양쪽으로 밀어 봐요. {LOST_MM} mm쯤 흔들리다가 걸리면 잘된 것이에요.",
        "한 손으로 오른쪽 멈추개를 위 턱에 닿을 때까지 들고 있어요. 다른 손으로 기어 손잡이를 시계 방향으로 천천히 돌려요. 이 두 개를 넘긴 뒤 거꾸로 밀어 봐요. 왼쪽 코에 걸려 멈춰요.",
        "오른쪽을 내려놓고 이번에는 왼쪽 멈추개를 들어요. 기어를 시계 반대 방향으로 천천히 돌려요. 거꾸로 밀면 오른쪽 코에 걸려요. 도는 이와 코 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["두 멈추개를 다 내리면 기어가 왜 어느 쪽으로도 못 돌까요? 어느 코가 어느 쪽을 막는지 손가락으로 가리켜 보세요.",
         "멈추개를 하나 들고 기어를 돌려 보세요. 내려 있는 멈추개는 이 하나를 지날 때마다 몇 번 오르내리나요? 코의 어느 옆이 이를 타고 넘나요?"],
    simplify=[
        "기어의 이 14개와 이 모양, 크기는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 두 코가 들어가는 골도 같아요.",
        "기어에서 보면 왼쪽 멈추개가 도는 자리는 모델보다 36 mm 위에 있어요. 모델 자리에서는 이가 코를 밀 때 코가 골 밖으로 밀려 나와요. 위로 옮기면 코가 골 안으로 끌려 들어가서 잘 걸려요. 오른쪽 멈추개가 도는 자리는 9 mm만 위로 옮겼어요. 내려오는 코와 이 사이에 손가락이 세게 끼지 않게 하려는 것이에요.",
        "기어의 축은 모델보다 5 mm 아래에 있어요. 위 턱이 뒤판 밖으로 나가지 않게 전체를 조금 내렸어요.",
        f"모델은 코와 이 사이에 틈이 거의 없어요. 여기서는 뽑은 크기가 조금 달라도 코가 골에 떨어지게 2 mm쯤 틈을 두었어요. 그래서 둘 다 내려도 기어가 {LOST_DEG}도쯤 흔들려요.",
        "이가 코를 밀어 올리는 각은 13도에서 14도쯤이에요. 모델의 12도보다 조금 커요. 코는 모델보다 넓어서 골을 거의 채워요. 그래야 덜 흔들려요.",
        "멈추개는 모델보다 굵고, 끝을 두껍고 무겁게 했어요. 제 무게로 내려와야 하기 때문이에요.",
        "모델에서는 손이 멈추개를 들어요. 여기서는 멈추개에 손잡이를 달았어요. 너무 높이 들리지 않게 받침판에 위 턱도 세웠어요. 왼쪽은 18도쯤, 오른쪽은 20도쯤 들려요. 모델에서는 16도와 20도예요.",
        "기어의 손잡이는 모델보다 5 mm쯤 바깥에 있어요. 바깥에 있으면 작은 힘으로도 돌아가요. 쇠 축은 굵은 플라스틱 기둥으로 바꿨어요.",
        "빠르게 돌리면 멈추개가 튀어 올라요. 그때 바로 거꾸로 돌리거나, 멈췄다가도 아주 빠르게 거꾸로 돌리면 이를 건너뛸 수 있어요. 잠깐 멈췄다가 천천히 거꾸로 돌리면 이 하나쯤 돌고 걸려요.",
    ],
    note="네 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "기둥과 코에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
PJ = 3                                                # 끼임 셈을 나누는 수
JOBS = (*(f"pinch({e}, {i}, {PJ})" for e in (0.0, 0.3, -0.3) for i in range(PJ)), *(f'nip_fine("{s}", {e})' for e in (0.0, 0.3, -0.3) for s in "LR"), *(f"rob({i})" for i in range(len(ROB))), 'fast_table("L")', 'fast_table("R")', "tilt_gaps()", "finger_gap()", "_over(0)", "_over(1)", "stress_rows()", "room()", "force_rows()", "assembly_path()")
SAME = (("tilt_gaps()", "finger_gap()", "room()"), ("_over(0)", "_over(1)", "assembly_path()"), ("force_rows()", "stress_rows()", 'fast_table("L")', 'fast_table("R")'))      # 같은 입체를 쓰는 셈은 한 파이썬이 이어서(입체를 여러 번 안 만들게)


def force_rows():
    """잠김, 끌려드는 각, 내려오는 힘, 손 힘을 한꺼번에"""
    hn = {m: [(max(float(hand_need(m)[i]), 0.0), max(float(hand_need(m, z, *v)[i]) for z in (False, True) for v in SLANT.values())) for i in range(3)] for m in (0.0, 0.2, 0.3, 0.5)}
    return dict(lock={NM[k]: float(v[0]) for k, v in locks().items()}, ride={NM[s]: min(float(ride_lock(s, e)[0]) for e in (0.0, 0.3, -0.3)) for s in "LR"}, draw={NM[s]: float(draw_in(s)[0]) for s in "LR"}, drop={(s, m): float(drop_ratio(s, m)) for s in "LR" for m in (0.2, 0.3, 0.5, 0.77)}, hand=hn)


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n206 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    one = [(j,) for j in JOBS if not any(j in g for g in SAME)]
    todo = one[:len(one) // 2] + list(SAME) + one[len(one) // 2:]
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:      # 한 번에 둘씩(컴퓨터를 다른 일에도 쓸 수 있게. 환경 변수로만 늘림)
        procs = list(ex.map(lambda g: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", f"[{', '.join(g)}]"], stdout=subprocess.PIPE, env=env), todo))
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: v for g, q in zip(todo, procs) for j, v in zip(g, pickle.loads(q.stdout))}


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t.replace("-", "빼기 ")))      # noqa: E731
    x0, x1, y0, y1 = extent()
    c, key = cycle()
    nt, rt, rr, tw = solid_teeth()
    need = {0.77: 1.1}
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP,
        f"받침 꼬치 {'·'.join(H_B)}. 세 축은 받침판의 기둥이라 뒤판 구멍에 안 맞아도 됨. 한 주기와 다 들었을 때까지 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    lL, lR = max(v for _, v in ride("L", 2 * PIT, 0.0, (0.0, 0.0), 520, 1.0)), max(v for _, v in ride("R", 2 * PIT, 0.0, (0.0, 0.0), 520, -0.5))
    a, b = c[key["왼쪽 코에 걸림"]], c[key["오른쪽 코에 걸림"]]
    ln = {s: math.hypot(*lever_end(s)) for s in "LR"}
    add("원본과 같은 모양과 움직임: 이 14개, 한쪽을 들면 반대쪽으로만 돌고 내려 있는 코가 이를 타고 넘음, 거꾸로는 걸림", nt == NT and abs(rt - RT) < 0.5 and abs(rr - RR) < 0.1 and abs(lL - RIDE_L0) < 2.5 and abs(lR - RIDE_R0) < 2.5 and a[1] < SEAT and b[2] < SEAT and "왼쪽이 이를 넘음" in key and "오른쪽이 이를 넘음" in key,
        f"만든 기어를 잘라 센 이 {nt}개, 이끝 반지름 {rt:.2f}(원본 {RT:.2f}), 이뿌리 {rr:.2f}(원본 {RR:.2f}). 윤곽끼리 닿음을 풀어 이가 밀어 올리는 각 왼쪽 {lL:.1f}도(원본 {RIDE_L0:.1f}), 오른쪽 {lR:.1f}도(원본 {RIDE_R0:.1f}). 이 두 개를 지나 {OVER0:g}도 더 돌린 뒤 되돌리면 왼쪽 코에 기어 {a[0]:.1f}도에서, 오른쪽 코에 {b[0]:.1f}도에서 걸림. 받침점은 원본보다 왼쪽 {P['L'][1] - PL0[1]:.1f}, 오른쪽 {P['R'][1] - PR0[1]:.1f} mm 위(받침점에서 코 끝까지 왼쪽 {ln['L']:.0f}, 오른쪽 {ln['R']:.0f} mm)")
    sl = solid_lock()
    add("걸림과 풀림이 실제 입체에서도 맞음", all(v[0] <= TOL_V and v[1] > 0.3 and v[2] <= TOL_V for v in sl.values()), "; ".join(f"{NM[s]}: 걸린 자세에서 겹침 {v[0]:.4f}, 막히는 쪽으로 1도 더 돌리면 멈추개를 위아래 0.6도 안에서 어떻게 두어도 {v[1]:.1f} 세제곱 mm 넘게 겹침, 풀린 쪽으로 1도 돌리면 {v[2]:.4f}" for s, v in sl.items()))
    rb = [J[f"rob({i})"] for i in range(len(ROB))]
    add("뽑기 오차: 모든 윤곽이 한쪽으로 0.3 크거나 작고 축이 0.3 어긋나도(0.2·0.3 과 겹친 것도, 구멍 틈까지 여덟 방향) 두 코가 함께 떨어져 앉고, 걸리고, 이 두 개를 넘기며 다시 앉음", all(r[2] > 0 and r[3] > 0 and r[5] >= 5.0 and r[6] and r[7] for r in rb),
        "; ".join(f"윤곽 {e:+.1f}·축 {d:.1f}: 둘 다 떨어져 앉는 기어 각의 폭 {w:.2f}도, 헛도는 각 {p0:.1f}~{p1:.1f}도, 끌려드는 각 {di:.1f}도" for e, d, w, p0, p1, di, _, _ in rb).replace("-", "빼기 ").replace("+", "더하기 "))
    f = J["force_rows()"]
    add("걸린 코가 안 튕겨 나옴: 이가 밀면 마찰이 없어도 코가 골 안으로 끌려듦(5도 넘음)", min(f["draw"].values()) >= 5.0, ", ".join(f"{k} {v:.1f}도" for k, v in f["draw"].items()) + ". 뽑기 오차를 모두 겹쳐도 위 줄의 값까지만 줄어듦")
    lk = {**{k + "(손잡이로)": v for k, v in f["lock"].items()}, **{k + "(이가 밀어 올릴 때)": v for k, v in f["ride"].items()}}
    add(f"안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(손잡이 끝만 15도 비스듬히 밀어도, 이가 멈추개를 밀어 올릴 때도)", min(lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + ". 모든 닿는 자리에 같은 마찰, 윤곽이 0.3 크거나 작을 때까지, 닿는 자리마다의 최솟값")
    dr = f["drop"]
    add("멈추개가 제 무게로 내려옴: 내려오는 힘이 축 마찰보다 마찰 0.2·0.3·0.5에서 5배, 0.77에서 1.1배 이상", all(v >= need.get(m, 5.0) for (s, m), v in dr.items()), ", ".join(f"{NM[s]} 마찰 {m:g} 에서 {v:.1f}배" for (s, m), v in dr.items()) + ". 들린 각 전체의 최솟값, 속을 15퍼센트 채울 때와 꽉 채울 때 가운데 나쁜 쪽. 원본도 제 무게로 얹힘")
    ft = {s: J[f'fast_table("{s}")'] for s in "LR"}
    wt = max(v[0] for q in ft.values() for v in q.values())
    bk = max(v[1] for q in ft.values() for v in q.values())
    sk = max(v[2] for q in ft.values() for v in q.values())
    add("1초에 두 바퀴로 돌리다 멈춰도 코가 0.4초 안에 다시 앉고, 되돌리면 이 하나 안에서 걸림(시간 흉내 0.00002초마다)", wt < 0.4 and bk <= PIT + 1.0,
        f"마찰 0.2·0.5·0.77, 속 15퍼센트와 꽉 채움, 멈추는 자리 여덟 군데: 가장 늦게 앉는 데 {wt:.2f}초, 되돌려 걸릴 때까지 많아야 {bk:.1f}도(이 하나 {PIT:.1f}도). 도는 동안 멈추개는 위 턱까지 튀기도 함. 쉬지 않고 같은 빠르기로 곧장 되돌리면 " + ("이 두 개를 넘게 건너뛸 때가 있어 학생 글에 적음" if sk > 90 else f"많아야 {sk:.1f}도에서 걸림"))
    hn = f["hand"]
    add("손 힘: 기어 이끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 손잡이 끝을 15도 비스듬히 밀어도", max(v[1] for q in hn.values() for v in q) <= 6.67,
        "손잡이 가운데를 곧게, 가장 나쁘게 밀 때(기어를 돌리며 멈추개 넘기기, 왼쪽 들기, 오른쪽 들기): " + "; ".join(f"마찰 {m:g} 에서 " + ", ".join(f"{p:.1f}·{q:.1f}" for p, q in v) for m, v in hn.items()) + " 뉴턴. 속을 꽉 채운 무게로, 짐이 코를 이 옆면에 누르는 마찰과 끌려드는 힘까지")
    a, b = J["_over(0)"], J["_over(1)"]
    vo, wo = max(a[:2], b[:2])
    add("실제 입체끼리 겹침 0(한 주기와 다 들고 돌릴 때)", vo <= TOL_V, f"{a[2] + b[2]}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}")
    rm = J["room()"]
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(rm.values()) > 0.6, "한 주기에서 가장 좁을 때 " + ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    (tg, who), bite = J["tilt_gaps()"]
    add("부품이 구멍 틈만큼 기울고 뒤로 밀려도 이웃에 안 닿고, 코와 톱니가 앞뒤로 벗어나지 않음", tg > 0.2 and bite > 4.0, f"{TILT:.2f}도씩 여덟 방향으로 기울였을 때 가장 가까운 짝 {who} {tg:.2f} mm(제 기둥 둘레는 늘 닿아 뺌). 한쪽이 앞으로 끝까지 나오고 둘이 서로 반대로 기울어도 겹쳐 무는 두께 {bite:.1f} mm")
    kp = keep_report()
    add("앞으로 안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.5 for v in kp.values()), "가로 꼬치가 기둥 홈의 입술에 처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{NM[k]} {p:.2f} mm·{v:.1f} 세제곱 mm" for k, (p, v, _) in kp.items()) + ". 뒤로는 " + ", ".join(f"{q:.2f}" for _, _, q in kp.values()) + " mm 에서 기둥 둘레의 낮은 턱에 닿음")
    mid = [_place(solid_of("W"), t + AH0, O) for t in (play()[0] - 1.0, play()[0], play()[1], play()[1] + 1.0)]
    lv = [movers((0.0, 0.0, seats("R")[2][1]))[NM["R"]], movers((0.0, seats("L")[2][1], 0.0))[NM["L"]]]
    q = [hit(mid[0], lv[0]), hit(mid[1], lv[0]), hit(mid[2], lv[1]), hit(mid[3], lv[1])]
    pd = play()[1] - play()[0]
    mm = pd * DEG * KNOB["W"][0]
    add("둘 다 내렸을 때 헛도는 양을 입체로 재서 학생 글에 적음", abs(pd - LOST_DEG) < 1.0 and abs(mm - LOST_MM) < 1.0 and q[1] <= TOL_V and q[2] <= TOL_V and min(q[0], q[3]) > 0.3 and f"{LOST_MM} mm쯤 흔들리" in GUIDE["steps"][5] and f"{LOST_DEG}도쯤 흔들려요" in GUIDE["simplify"][3],
        f"기어가 {pd:.1f}도, 손잡이에서 {mm:.1f} mm 놂. 두 끝에서 입체 겹침 {max(q[1], q[2]):.4f}, 1도 더 가면 {min(q[0], q[3]):.1f} 세제곱 mm")
    sr = J["stress_rows()"]
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        "세 손잡이를 앞·뒤·옆·비스듬히 26방향으로, 걸린 채 기어를 손잡이나 이끝에서 억지로, 위 턱에 닿은 채 멈추개를 더 들 때, 이끝과 멈추개 끝을 앞뒤로. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    fg, own = J["finger_gap()"]
    rh = {k: math.hypot(*KNOB[k]) for k in "WLR"}
    add(f"손잡이 셋: 축에서 18 mm 이상, 앞 끝 60 mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 부품과 {FING_NEED:.1f} mm 이상", min(rh.values()) >= 18 and max(HTOP.values()) <= 60.0 and min(v[0] for v in fg.values()) >= FING_NEED and min(own.values()) >= 0.0,
        ", ".join(f"{NM[k]} 축에서 {rh[k]:.1f}, 앞 끝 {HTOP[k]:g}, 가장 가까운 것 {fg[k][1]} {fg[k][0]:.1f} mm, 제 몸의 앞면은 손가락 끝에서 {own[k]:.1f} mm 뒤" for k in "WLR") + f". 굵기 {2 * KN:g} mm. 제 몸은 함께 움직여 끼일 일이 없음")
    pq = []
    for e in (0.0, 0.3, -0.3):
        two = ({}, {})
        for q in (*(J[f"pinch({e}, {i}, {PJ})"] for i in range(PJ)), *(J[f'nip_fine("{s}", {e})'] for s in "LR")):
            for o, d in zip(two, q):
                for k, v in d.items():
                    if v[0] > o.get(k, (0.0,))[0]:
                        o[k] = v
        pq.append(two)
    top = lambda d: max(d.items(), key=lambda t: t[1][0])                     # noqa: E731
    say = lambda t: f"{t[0][0]}~{t[0][1]} {t[1][0]:.1f} 뉴턴(벌어진 각 {t[1][1]:.0f}도, {t[1][4]})"      # noqa: E731
    nms = ("", "0.3 mm 클 때 ", "0.3 mm 작을 때 ")
    add(f"손가락 끼임(공통 셈, 점마다, 예외 없음): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(v[0] < PINCH_LIM for t in pq for d in t for v in d.values()),
        "가장 센 것, 지름 16: " + "; ".join(n + say(top(t[0])) for n, t in zip(nms, pq)) + ". 가는 손가락: " + "; ".join(n + say(top(t[1])) for n, t in zip(nms, pq)) + ". 한쪽을 들고 기어를 돌릴 때, 둘 다 들고 돌릴 때, 기어를 여덟 자리에 두고 멈추개를 들고 내릴 때를 모두 보고, 코와 톱니 사이는 기어를 예순네 자리에 두고 다시 보고 가장 센 각 둘레는 0.05도 간격까지 좁혀 봄. 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음")
    sn = seen()
    add("요점이 앞에서 보임: 두 코가 이골에 드나드는 자리 50퍼센트 이상", min(sn) >= 0.5, f"한 주기에서 가장 가려질 때 코 끝 둘레 5 mm 원의 왼쪽 {100 * sn[0]:.0f}퍼센트, 오른쪽 {100 * sn[1]:.0f}퍼센트")
    pt = J["assembly_path()"]
    w = max(v for _, v in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음(가로 꼬치는 앞에서 통 옆으로 가져와 옆으로 밀어 넣음): 겹침 최대 {w:.4f} 세제곱 mm")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 이 높이 가운데 두께 2 mm 이상", min(wl.values()) >= K.MIN_WALL and tw >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p["file"]] < 90) + f", 이 {tw:.2f}")
    end = SK_PIN / 2 - math.sqrt(HUB ** 2 - (RHO_S - SKR) ** 2)
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치는 뒤판 뒤로 2 mm, 가로 꼬치가 구멍 밖으로 양쪽 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and end >= 2.0 and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. 가로 꼬치 양쪽으로 {end:.1f} mm 넘게. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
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
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) == sorted(by.items()) and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {by}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "기어": ("#93c5fd", "#1e40af"), "왼쪽 멈추개": ("#fca5a5", "#b91c1c"), "오른쪽 멈추개": ("#86efac", "#15803d"), "위 턱": ("#fdba74", "#b45309")}


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def on_o(g):
    return affinity.translate(g, *O)


def base_lines():
    """앞에서 본 받침판의 위 턱과 기둥"""
    return [on_o(stop_plan(s)) for s in "LR"] + [on_o(circ(PO, c)) for c in AXES.values()]


def details(k, s):
    """앞에서 보이는 통과 손잡이, 두꺼운 끝의 윤곽"""
    g = [circ(HUB), circ(KN, KNOB[k])]
    if k == "W":
        g.insert(0, unary_union([circ(HUB), circ(PIL, KNOB["W"])]).convex_hull)
    else:
        g.insert(0, big(affinity.translate(lever_plan(k)[1].difference(circ(RTALL, n=256)), -P[k][0], -P[k][1]).difference(circ(RFAR)).buffer(-1.5).buffer(1.5)))
    return [on_o(put(q, *pose(s)[k])) for q in g]


def _paint(f, s, front, op=0.95):
    d = all_solids(s)
    pj = front_proj if front else side_proj
    f.path(pj(d["받침판"]), *COL["받침판"], 0.9, op)
    if front:
        for g in base_lines()[:2]:
            f.path(g, *COL["위 턱"], 0.9, op)
        for h in H_B:
            f.path(pj(d[f"받침 꼬치 {h}"]), *SKC, 0.9, op)
    for k in "WLR":
        f.path(pj(d[NM[k] + "의 가로 꼬치"]), *SKC, 0.9, op)
        f.path(pj(d[NM[k]]), *COL[NM[k]], 0.9, op)
        if front:
            for g in details(k, s):
                f.path(g, *COL[NM[k]], 0.9, op)


def lift_graph(f, x0, y0, w, h, left, right, pit):
    """기어가 돈 각에 따라 두 멈추개가 들린 각.

    Args:
        f: SVG helper with raw(svg_string) and text(x, y, s, 's', anchor, px=True).
        x0 (float): Plot box top-left x in pixels.
        y0 (float): Plot box top-left y in pixels.
        w (float): Plot box width in pixels.
        h (float): Plot box height in pixels.
        left (list): [(turn_deg, lift_deg)] for left stopper, turn in 0..2*pit.
        right (list): [(turn_deg, lift_deg)] for right stopper.
        pit (float): Tooth pitch in degrees (e.g. 25.714).
    """
    span = 2.0 * pit

    def px(t: float) -> float:
        return x0 + (t / span) * w

    def py(lift: float) -> float:
        # Clamp lift to >= 0 so negative lifts sit on the baseline
        return y0 + h - (max(lift, 0.0) / 15.0) * h

    def seg(x1: float, y1: float, x2: float, y2: float, color: str) -> str:
        return (f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" '
                f'y2="{y2:.1f}" stroke="{color}" stroke-width="1"/>')

    def poly(data: list, color: str, dash: str) -> str:
        if not data:
            return ''
        pts = ' '.join(f'{px(t):.1f},{py(l):.1f}' for t, l in data)
        d = f' stroke-dasharray="{dash}"' if dash else ''
        return (f'<polyline points="{pts}" fill="none" stroke="{color}" '
                f'stroke-width="2.4"{d}/>')

    f.raw(f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{w:.1f}" height="{h:.1f}" '
          f'fill="none" stroke="#cbd5e1"/>')
    for t, label in ((0.0, '0'), (pit, '이 1개'), (span, '이 2개')):
        gx = px(t)
        f.raw(seg(gx, y0, gx, y0 + h, '#e2e8f0'))
        f.text(gx, y0 + h + 16, label, 's', 'middle', px=True)
    for lift in (0, 5, 10, 15):
        gy = py(lift)
        f.raw(seg(x0, gy, x0 + w, gy, '#e2e8f0'))
        f.text(x0 - 8, gy + 4, f'{lift}', 's', 'end', px=True)
    f.raw(poly(left, '#b91c1c', ''))
    f.raw(poly(right, '#15803d', '6,4'))
    f.text(x0, y0 - 8, '도', 's', 'start', px=True)
    f.text(x0 + w / 2, y0 + h + 34, '기어가 돈 각', 's', 'middle', px=True)


def phase_panels(f, x0, y0, w, gap, s, frames, cols, caps):
    """네 순간을 작은 그림 넷으로 나란히"""
    if len(caps) != len(frames):
        raise ValueError(
            f"caps length {len(caps)} does not match frames length {len(frames)}"
        )
    for i, frame in enumerate(frames):
        x = x0 + i * (w + gap)
        geom = f'x="{x}" y="{y0}" width="{w}" height="{w}" rx="14"'
        f.raw(f'<rect {geom} fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<clipPath id="ph{i}"><rect {geom}/></clipPath>')
        f.raw(f'<g clip-path="url(#ph{i})">')
        f.at(x + 0.47 * w, y0 + 0.66 * w, s)
        for name, shape in frame.items():
            if name not in cols:
                raise KeyError(
                    f"Frame key '{name}' (panel {i}) missing from cols"
                )
            fill, stroke = cols[name]
            f.path(shape, fill, stroke, 0.8, 0.95)
        f.raw('</g>')
        # Redraw border on top so the clipped geometry never covers the frame
        f.raw(f'<rect {geom} fill="none" stroke="#cbd5e1"/>')
        cx = x + w / 2
        for j, line in enumerate(caps[i]):
            f.text(cx, y0 + w + 18 + 16 * j, line, 's', 'middle', px=True)


def small(s):
    """작은 그림 하나에 그릴 윤곽(기어 축이 원점)"""
    p = pose(s)
    return {"위 턱": unary_union([stop_plan(q) for q in "LR"]), "기어": put(rot(made_teeth(), -AH0), *p["W"]), "기어 손잡이": put(circ(KN, KNOB["W"]), *p["W"]), "왼쪽 멈추개": put(lever_loc("L"), *p["L"]), "오른쪽 멈추개": put(lever_loc("R"), *p["R"]), "축": unary_union([circ(4.0, q) for q in AXES.values()])}


def draw_assembly():
    f = K.Fig(1400, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 오른쪽 멈추개를 들고 기어를 시계 방향으로 돌리는 모습이에요. 왼쪽 코가 이를 타고 넘어요", "s", "start", px=True)
    f.at(400, 590, 2.9)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    s = at_key(DRAW)
    _paint(f, s, True)
    p = pose(s)
    at = lambda q, k: tuple(a + b for a, b in zip(put(Point(q), *p[k]).coords[0], O))      # noqa: E731
    f.label(*at(KNOB["L"], "L"), -34, 181, "왼쪽 멈추개의 손잡이", "middle")
    f.label(*at(KNOB["R"], "R"), 58, 181, "오른쪽 멈추개의 손잡이", "start")
    f.label(*at(KNOB["W"], "W"), -84, 36, "기어의 손잡이", "end")
    for k, x, y, sd in (("L", -84, 90, "end"), ("R", 14, 181, "middle")):
        q = nose_plan(k).intersection(circ(NB + 2.0)).centroid
        q = rot(q, SG[k] * s[1 if k == "L" else 2], P[k])
        f.label(q.x + O[0], q.y + O[1], x, y, f"{NM[k].split()[0]} 코", sd)
        z = stop_plan(k).centroid
        f.label(z.x + O[0], z.y + O[1], -84 if k == "L" else 98, 172 if k == "L" else 160, "위 턱", "end" if k == "L" else "start")
    f.label(O[0] + 40, O[1] - 18, 98, 48, "기어(이 14개)", "start")
    f.label(O[0] + 55, O[1] - 38, 98, 26, "받침판", "start")
    f.text(790, 66, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 590, 2.9)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, s, False, 0.8)
    f.label(HTOP["R"] - 3, at(KNOB["R"], "R")[1], 62, 158, "멈추개", "start")
    f.label(HTOP["W"] - 3, at(KNOB["W"], "W")[1], 62, 48, "기어의 손잡이", "start")
    f.label(ZT - 2, 27, 62, 24, "기어", "start")
    f.text(1130, 250, "이 두 개를 넘는 동안 들린 각", "t", "start", px=True)
    q = {k: [(abs(t - seats(k)[2][0]), v) for t, v in ride(k, 2 * PIT, 0.0, (0.0, 0.0), 520, seats(k)[2][0])] for k in "LR"}
    lift_graph(f, 1160, 290, 210, 170, q["L"], q["R"], PIT)
    f.text(1130, 542, "빨간 줄: 왼쪽 멈추개(시계 방향으로 돌릴 때)", "s", "start", px=True)
    f.text(1130, 560, "초록 점선: 오른쪽(시계 반대 방향으로 돌릴 때)", "s", "start", px=True)
    cols = {"위 턱": COL["위 턱"], "기어": COL["기어"], "기어 손잡이": ("#1e40af", "#1e3a8a"), "왼쪽 멈추개": COL["왼쪽 멈추개"], "오른쪽 멈추개": COL["오른쪽 멈추개"], "축": COL["받침판"]}
    phase_panels(f, 50, 660, 280, 50, 1.55, [small(at_key(k)) for k in ("둘 다 내림", "왼쪽이 이를 넘음", "왼쪽 코에 걸림", "오른쪽 코에 걸림")], cols,
                 [["둘 다 내림:", "어느 쪽으로도 못 돌아요"], ["오른쪽을 들고 시계 방향으로 돌림:", "왼쪽 코가 이를 타고 넘어요"], ["거꾸로 밀면", "왼쪽 코에 걸려 멈춰요"], ["왼쪽을 들고 돌린 뒤 거꾸로 밀면", "오른쪽 코에 걸려 멈춰요"]])
    K.notes(f, 1005, ["● 뒤에서 앞으로: 받침판, 기어와 두 멈추개. 세 부품은 저마다 받침판의 기둥에 끼워지고, 가로 꼬치가 빠지지 않게 막아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 1000)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.5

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

    show(base_make(), 330, 290, "받침판", [f"세 기둥의 지름 {2 * PO:g}, 앞쪽 가는 곳은 {2 * PN:g}", "기둥 둘레의 홈에 가로 꼬치가 걸려요"])
    show(wheel_make(), 920, 230, "기어", [f"이끝 반지름 {RT:.0f}, 이 {NT}개", f"가운데에서 손잡이까지 {KNOB['W'][0]:g}"])
    show(left_make(), 330, 720, "왼쪽 멈추개", ["두꺼운 끝의 무게로 내려와요", f"가운데에서 손잡이까지 {math.hypot(*KNOB['L']):.0f}"])
    show(right_make(), 920, 720, "오른쪽 멈추개", ["왼쪽 것과 모양이 달라요", f"가운데에서 손잡이까지 {math.hypot(*KNOB['R']):.0f}"])
    K.notes(g, 945, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    ps = cycle()[0][ASM], at_key("왼쪽이 이를 넘음"), at_key("오른쪽이 이를 넘음")
    ds = [{k: front_proj(m) for k, m in all_solids(s).items()} for s in ps]
    T, hs = GUIDE["steps"], list(H_B)
    base = [ds[0]["받침판"], *base_lines()]
    part = lambda i, k: [ds[i][NM[k] + "의 가로 꼬치"], ds[i][NM[k]], *details(k, ps[i])]      # noqa: E731
    o3 = base + part(0, "W")
    o4 = o3 + part(0, "L")
    full = [base + [g for k in "WLR" for g in part(i, k)] for i in range(3)]
    kn = lambda i, k: on_o(put(Point(KNOB[k]), *pose(ps[i])[k])).coords[0]     # noqa: E731

    def way(k):
        c, _ = pin_at(k)
        c, v = on_o(put(Point(c), *pose(ps[0])[k])).coords[0], pin_way(k, ps[0])
        return [(c[0] + 42 * v[0], c[1] + 42 * v[1], c[0] + 19 * v[0], c[1] + 19 * v[1])]
    lift = lambda i, k: [(kn(i, k)[0], kn(i, k)[1] - 24, kn(i, k)[0], kn(i, k)[1] - 7)]      # noqa: E731
    pin_stack = [("뒤판", K.BOARD_T, "board"), ("받침판", Z_BASE, "old"), ("부품의 통", ZBODY + HUB - Z_BASE, "new")]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", SK_BACK + SK_AN, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=part(0, "W"), old=base, sk_old=hs, arrows=way("W"), stack=pin_stack, stack_title="기어 옆모습(왼쪽 뒤판, 오른쪽 앞)", rod=False),
        dict(cap=T[3], new=part(0, "L"), old=o3, sk_old=hs, arrows=way("L")),
        dict(cap=T[4], new=part(0, "R"), old=o4, sk_old=hs, arrows=way("R")),
        dict(cap=T[5], old=full[0], sk_old=hs),
        dict(cap=T[6], old=full[1], sk_old=hs, arrows=lift(1, "R"), spin=[(O[0], O[1], 41, 60, -20)]),
        dict(cap=T[7], old=full[2], sk_old=hs, arrows=lift(2, "L"), spin=[(O[0], O[1], 41, -20, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("B", "T"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(cycle()[0][ASM]), statics()
    pr = lambda f_, m: dict(kind="print", file=f"239-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    one = lambda k, f_, at: [pr(f_, mv[NM[k]]), sk(SK_PIN, at, mv[NM[k] + "의 가로 꼬치"])]      # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=one("W", "gear", "기어")),
        dict(text=T[3], add=one("L", "left", "왼쪽")),
        dict(text=T[4], add=one("R", "right", "오른쪽")),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
