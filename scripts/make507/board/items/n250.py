"""250 마찰 줄이는 바퀴 받침: 축이 구멍 대신 큰 바퀴 넷의 테 위에 얹혀 구름. 바퀴는 축과 거꾸로 아주 천천히 돎(원본 models/m250.ts, 설계표 docs/mm507-sheets/250.md)"""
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

NO = 250
NAME = "마찰 줄이는 바퀴 받침"
MODEL = "m250"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k250.ts K250, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
RW0, RS0, WX0, RP0 = 0.824 * SC, 0.10 * SC, 0.608 * SC, 0.64 * SC      # 바퀴 테, 축, 두 바퀴 축 사이의 반, 축에 달린 원판
RATIO0 = 0.12136                                      # 원본: 축 한 바퀴에 받침 바퀴가 도는 바퀴 수(반대 방향)

# ═════════════════ 치수 ═════════════════
BIG = 55.0 / RW0                                      # 원본의 1.33배
RW, RS = 55.0, 55.0 * RS0 / RW0                       # 받침 바퀴, 축(원본의 비율 그대로)
H_X = ("G7", "O7")                                    # 바퀴 축 꼬치의 구멍(왼쪽, 오른쪽)
H_L = ("F14", "E13", "P14", "Q13")                    # 받침 토막 꼬치의 구멍(왼쪽 둘, 오른쪽 둘)
H_F = ("C2", "B3", "D1", "D14", "S2", "T3", "R1", "R14")      # 가운데 틀판의 발(왼쪽 넷, 오른쪽 넷)
AXL, AXR = K.hole("G7"), K.hole("O7")
SKR, SKN = K.SKEWER_D / 2, K.SKEWER_REF / 2           # 꼬치, 부품 모양을 정할 때 쓰는 기준 꼬치
CB = K.TURN_ALLOW / 2                                 # 바퀴 구멍의 틈(한쪽). 바퀴는 짐에 눌려 이만큼 물러나 앉음
S = (0.0, AXR[1] + math.sqrt((RW + RS - CB) ** 2 - AXR[0] ** 2))      # 네 테 위에 얹힌 축의 가운데
RD = RP0 * BIG                                        # 축에 달린 원판
GG, GUP = 1.3, 0.3                                    # 축이 들릴 때 막는 턱과 축의 틈, 위쪽에 더 주는 틈(테와 축이 0.3 크게 뽑히면 축이 0.8 높이 앉으므로)
B_IN = 3.475                                          # 축의 속 구멍
PLUG, PLUG_Z, PLUG_L = (8.0, 4.3, 7.0), 4.4, 12.0      # 뒤쪽 축 토막이 원판에 꽂히는 데: 굵은 데와 가는 데의 반지름, 납작한 면(함께 돌게), 굵은 데의 길이, 온 길이
NECK = 0.7                                            # 토막이 굵어지기 시작하는 데(원판 뒷면에서 앞으로. 뒤 바퀴의 테가 둥글린 데에 안 걸리게)
HK_R, HK_D, HK_G, HK_V, HK_X = 17.0, 12.0, 1.4, 4.4, 5.8           # 받침 토막의 갈고리: 축 둘레로 메우는 반지름, 축 가운데보다 내려오는 깊이, 테와의 틈, 축과 테가 맞닿은 데 둘레에 비우는 반지름(살창의 살에 가린 HK_X 바깥은 안 비움)
PLUG_F = 2.5                                          # 뒤쪽 축 토막의 오목한 모서리를 둥글린 반지름(응력이 몰리지 않게)
HUB, ROOT_F = 12.5, 3.0                               # 원판 가운데 통의 반지름, 앞쪽 축의 뿌리를 둥글린 반지름
SINK = 2.6                                            # 가운데 틀판 구멍의 뒤쪽을 벌린 깊이(둥글린 뿌리가 안 닿게)
TIP_F, TIP_B, PIN = 2.0, 1.3, 4.3                     # 축의 앞 끝 꼭지와 뒤 끝의 반지름(앞뒤로 밀려도 가운데 가까이만 쓸리게), 끝 쪽 속 구멍
PFIT = 0.1                                            # 거기의 틈
RG0, RG1 = 24.0, 33.0                                 # 앞 틀 가운데 고리(이 안쪽은 살창: 손가락이 축과 테 사이로 못 들어가게)
NOTCH = 9.0                                           # 앞 틀의 고리와 살 사이를 메우는 둥근 반지름
GRILL, GBAR = 4.6, 2.4                                # 살창의 줄 창 폭(손가락이 못 들어감)과 살의 폭
RT_ = 30.0                                            # 가운데 틀판이 원판 앞을 덮는 반지름(그 위로 원판 테가 나와 손으로 돌림)
MARK_R = 37.8                                         # 원판에서 바퀴 수를 세는 구멍의 자리
SLOTN, SLOTW, SLOTR = 10, 5.0, (30.0, 45.5)           # 받침 바퀴의 줄 창: 개수, 폭, 안팎 반지름
SKT = (21.4, 24.0)                                    # 받침 바퀴 통 쪽의 둥근 턱(바퀴가 덜 기울게)

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
PLAY, TW, GM = 0.3, 5.0, 1.2                          # 바퀴의 앞뒤 놀음, 바퀴 두께, 한 쌍의 두 바퀴 사이
HL = 2 * TW + GM                                      # 바퀴 통의 길이
SL = HL + PLAY                                        # 한 쌍이 들어가는 자리의 깊이(받침 토막 두 장이 들어감)
HT = 5.6                                              # 받침 토막 한 장의 두께(두 장을 겹치면 SL 보다 0.3 얇아 앞 틀이 안 밀려남)
ZD0 = SL + 0.5                                        # 원판의 뒷면
DT, DB = 9.0, 2.6                                     # 원판의 두께, 그 가운데 뒤쪽 판의 두께(앞쪽은 무거워지게 둥근 갈비)
ZB2 = ZD0 + DT + 0.5                                  # 가운데 틀판의 뒷면(뒤쪽 받침 턱은 SL 부터)
ZT2 = ZB2 + 4.0
ZP1 = ZT2 + SL                                        # 앞 틀의 뒷면
TP = 11.0                                             # 앞 틀의 두께
ZT1 = ZP1 + TP                                        # 앞 틀의 앞면
ZEND, ZNOSE = 0.3, ZP1 - 0.25                         # 축의 뒤 끝과 앞 끝 꼭지(앞뒤로 밀리면 이 두 끝이 뒤판과 살창에 먼저 닿음)
ZFR = ZNOSE - 0.6                                     # 축의 고른 굵기가 끝나는 데
Z_WHEEL = {"뒤 오른쪽 바퀴": (PLAY / 2, 1), "뒤 왼쪽 바퀴": (PLAY / 2, -1), "앞 왼쪽 바퀴": (ZT2 + PLAY / 2, 1), "앞 오른쪽 바퀴": (ZT2 + PLAY / 2, -1)}      # 통의 뒤 끝, 테가 있는 쪽(1 이면 뒤)
Z_LOW = TW + PLAY                                     # 테가 뒤쪽에 있는 바퀴의 테를 앞에서 받치는 낮은 턱의 뒷면(그 자리의 바닥에서)
SK_BACK, SK_L, SK_X, SK_F, SK_Q = -8.0, 40, 50, 30, 20      # 꼬치: 뒤 끝, 받침 토막, 바퀴 축, 발, 틀 빗장
POSTS = ((-83.0, 140.0), (83.0, 140.0), (-99.5, 26.0), (99.5, 26.0))      # 앞 틀에서 뒤로 뻗은 기둥
PG = 0.3                                              # 기둥과 가운데 틀판 구멍의 틈(한쪽. 네 기둥을 한꺼번에 넣으니 조금 넉넉하게)
PQ, PS = 6.0, 9.0                                     # 기둥의 반지름: 가운데 틀판을 지나는 데, 두 틀 사이
Z_Q = ZB2 - 0.2 - SKN                                 # 틀 빗장의 높이(가운데 틀판의 바로 뒤)
Z_END = Z_Q - SKN - 2.4                               # 기둥의 뒤 끝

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




def _hull(*q):
    """둥근 자리(반지름, 가운데)들을 모두 감싸는 윤곽"""
    return unary_union([circ(r, c) for r, c in q]).convex_hull




def _w(x0, x1, y0, y1):
    return box(x0, y0, x1, y1)


# ═════════════════ 평면 윤곽 ═════════════════
def sector(c, r0, r1, a0, a1):
    return Polygon([pol(r1, a, c) for a in np.linspace(a0, a1, 60)] + [pol(r0, a, c) for a in np.linspace(a1, a0, 60)])


def mirror(g):
    return g.union(affinity.scale(g, -1.0, 1.0, origin=(0, 0)))


@lru_cache(None)
def leg_plan():
    """받침 토막의 다리(꼬치 둘이 지나는 데)"""
    return mirror(_hull(*((r, K.hole(h)) for r, h in zip((8.0, 6.5), H_L[2:]))))


def bore(g):
    """축이 지나는 구멍: 옆 틈 GG, 위 틈 GG + GUP"""
    return _hull((RS + g, S), (RS + g, (S[0], S[1] + GUP)))


@lru_cache(None)
def block_plan():
    """받침 토막: 두 바퀴 위쪽의 빈자리를 메워 축이 들리지 않게 막고, 손가락이 축과 테 사이로 못 들어가게 함"""
    g = mirror(sector(AXR, RW + 1.3, RW + 8.3, 72.0, 128.0)).union(circ(23.0, S)).union(leg_plan())
    g = g.difference(circ(RW + 1.3, AXL, 192)).difference(circ(RW + 1.3, AXR, 192)).difference(bore(GG)).intersection(_w(-200, 200, S[1] - 2.0, 200))
    return big(g.buffer(-1.02, 32).buffer(1.02, 32))


@lru_cache(None)
def half_plan(s=1):
    """받침 토막 한 장. s 쪽(1 이면 오른쪽)에는 옆 바퀴의 테 옆 빈 데로 내려온 갈고리: 축 옆과 밑에 손가락이 들어앉을 자리를 메움. 그 쪽 바퀴의 테는 갈고리의 앞이나 뒤로 지나가고, 반대쪽 바퀴의 테와는 틈 HK_G 를 둠"""
    g = circ(HK_R, S).intersection(_w(0.0, 200.0, S[1] - HK_D, 200.0)).union(_hull((6.0, (9.5, S[1] + 14.0)), (6.0, (HK_R - 6.0, S[1]))))
    t = np.array(S) + RS * (np.array(AXR) - np.array(S)) / math.dist(AXR, S)        # 맞닿은 자리는 앞에서 보이게 비움
    g = block_plan().union(g.difference(circ(HK_V, tuple(t)).intersection(_w(-50.0, HK_X, 0.0, 200.0)))).difference(circ(RW + HK_G, AXL, 192)).difference(bore(GG))
    g = big(g.buffer(-1.02, 32).buffer(1.02, 32))
    return g if s > 0 else flip(g)


@lru_cache(None)
def mid_plan():
    """가운데 틀판"""
    side = _hull((14.0, AXR), (10.0, POSTS[1]), (8.0, K.hole("P14")), (7.0, K.hole("R14")), (8.0, (20.0, 122.0))).union(_hull((16.0, AXR), (10.0, POSTS[3]), (7.0, K.hole("S2")), (7.0, K.hole("T3")), (7.0, K.hole("R1"))))
    g = unary_union([_hull((20.0, AXL), (20.0, AXR), (RT_, S)), mirror(side.union(circ(25.0, AXR)))])
    return big(g.buffer(8.0, 32).buffer(-8.0, 32))


def spoke(c, p, r0, r1, w):
    """c 에서 p 쪽으로 반지름 r0 에서 r1 까지 뻗은 살(폭의 반 w)"""
    a = math.degrees(math.atan2(p[1] - c[1], p[0] - c[0]))
    return _hull((w, pol(r0, a, c)), (w, pol(r1, a, c)))


@lru_cache(None)
def pad_plan():
    """가운데 틀판의 뒤쪽 받침 턱: 뒤 바퀴의 가운데와 테 가까이를 받침(원판이 도는 자리는 비움)"""
    far = circ(RD + 1.1, S, 192)
    g = mirror(unary_union([circ(24.5, AXR), spoke(AXR, POSTS[1], 0.0, 45.0, 5.0), _hull((5.0, AXR), (6.5, K.hole("S2"))), _hull(*((6.5, K.hole(h)) for h in ("S2", "T3", "R1")))])).union(box(-40.0, 62.0, 40.0, 76.0))
    return big(g.difference(far).buffer(1.0, 24).buffer(-1.0, 24).difference(far).intersection(mid_plan())).union(leg_plan())


@lru_cache(None)
def feet_plan():
    """뒤판까지 닿는 발"""
    return unary_union([circ(6.5, K.hole(h)) for h in H_F])


def low_plan(s):
    """테가 뒤쪽에 있는 바퀴(s 가 1 이면 뒤 오른쪽, -1 이면 앞 왼쪽)의 테를 앞에서 받치는 낮은 턱"""
    if s > 0:
        return spoke(AXR, POSTS[1], 34.0, 47.0, 5.0).union(spoke(AXR, K.hole("S2"), 34.0, 47.0, 5.0)).intersection(pad_plan())
    return spoke(AXL, POSTS[0], 34.0, 47.0, 6.0).union(spoke(AXL, POSTS[2], 34.0, 47.0, 6.0))


@lru_cache(None)
def front_bars():
    """앞 틀의 살: (끝, 끝, 폭)"""
    m = lambda p: (-p[0], p[1])                                               # noqa: E731
    q = [(AXR, POSTS[1], 19.0), (AXR, POSTS[3], 19.0)]
    a = math.degrees(math.atan2(AXR[1] - S[1], AXR[0]))
    q += [(AXR, pol((RG0 + RG1) / 2, a, S), 16.0)]
    return q + [(m(a_), m(b_), w) for a_, b_, w in q] + [(AXL, AXR, 16.0)]


@lru_cache(None)
def front_plan():
    """앞 틀: 두 바퀴 축과 네 기둥과 가운데 고리를 잇는 살들(살창은 따로)"""
    g = unary_union([_hull((w / 2, a), (w / 2, b)) for a, b, w in front_bars()] + [circ(RG1, S), *(circ(10.0, c) for c in POSTS), circ(12.0, AXL), circ(12.0, AXR)])
    v = g.buffer(NOTCH, 32).buffer(-NOTCH, 32).intersection(_w(-52.0, 52.0, 92.0, 130.0))      # 고리와 위쪽 살 사이의 골은 얕게(원판 테와 나란한 모서리에 가는 손가락이 물리지 않게)
    return big(g.buffer(4.0, 32).buffer(-4.0, 32).union(v).buffer(1.0, 32).buffer(-1.0, 32).difference(circ(RG0, S, 192)))


@lru_cache(None)
def grill_plan():
    """축 앞을 막는 살창: 손가락이 못 들어가는 폭의 세로 줄 창 사이로 축과 바퀴가 맞닿은 데가 보임"""
    g = circ(RG0 + 1.0, S, 192)
    for i in range(-3, 3):                                                    # 가운데에는 살이 있어 축의 꼭지를 받침
        x, r = (i + 0.5) * (GRILL + GBAR), RG0 - 0.5 - GRILL / 2
        h = math.sqrt(max(r * r - (abs(x) + GRILL / 2) ** 2, 1.0))
        g = g.difference(LineString([(x, S[1] - h), (x, S[1] + h)]).buffer(GRILL / 2, 24))
    return g


@lru_cache(None)
def wheel_plan():
    """받침 바퀴의 원판(축이 원점). 줄 창은 손가락이 못 들어가는 폭. 한 줄은 동그란 구멍 둘로 바꿔 도는 것을 세는 표시로 씀"""
    g = circ(RW, n=256)
    for k in range(SLOTN):
        a = 360.0 / SLOTN * k
        if k:
            g = g.difference(LineString([pol(SLOTR[0] + SLOTW / 2, a), pol(SLOTR[1] - SLOTW / 2, a)]).buffer(SLOTW / 2, 24))
        else:
            g = g.difference(unary_union([circ(SLOTW / 2, pol(r, a), 32) for r in (32.5, 43.0)]))
    return g.simplify(0.002)


def grill(slots, spokes, spoke_w, pads):
    """원점 둘레의 둥근 줄 창. slots: [(안쪽, 바깥 반지름)], spokes: 살이 지나는 방향(도), pads: 창을 내지 않을 동그란 자리 [(x, y, r)]. 넓이 3 아래인 조각은 버림"""
    max_r = max(outer for _, outer in slots)

    # 각 고리(annulus) = 외곽 원 - 내곽 원, 그 합이 창의 바탕
    rings = []
    for inner_r, outer_r in slots:
        ring = Point(0, 0).buffer(outer_r, 96)
        if inner_r > 0:
            ring = ring.difference(Point(0, 0).buffer(inner_r, 96))
        rings.append(ring)
    window = unary_union(rings)

    # 살: 원점에서 지정 방향(한쪽으로만) 바깥까지 뻗는 폭 spoke_w 의 띠
    half = spoke_w / 2.0
    if spokes and half > 0:
        bars = []
        for ang in spokes:
            a = math.radians(ang)
            dx, dy = math.cos(a), math.sin(a)
            px, py = -dy * half, dx * half  # 진행 방향에 수직인 오프셋
            bars.append(Polygon([
                (-px, -py),
                (max_r * dx - px, max_r * dy - py),
                (max_r * dx + px, max_r * dy + py),
                (px, py),
            ]))
        window = window.difference(unary_union(bars))

    # pads: 창을 내지 않을 동그란 자리
    if pads:
        circles = [Point(x, y).buffer(r, 96) for x, y, r in pads]
        window = window.difference(unary_union(circles))

    # 모서리 둥글리기
    window = window.buffer(-0.9, 12).buffer(0.9, 12)

    # 잘게 쪼개진 조각(넓이 3 mm2 미만)은 버림
    if window.is_empty:
        return Polygon()
    geoms = window.geoms if window.geom_type == "MultiPolygon" else [window]
    pieces = [g for g in geoms if g.area >= 3.0]
    if not pieces:
        return Polygon()
    if len(pieces) == 1:
        return pieces[0]
    return unary_union(pieces)


@lru_cache(None)
def rib_plan():
    """원판 앞쪽의 둥근 갈비: 벽만으로 꽉 차게 찍혀 무거움"""
    return unary_union([circ(RD - 4.2 * i, n=192).difference(circ(RD - 4.2 * i - 3.2, n=192)) for i in range(7)] + [LineString([pol(10.0, a), pol(RD - 3.0, a)]).buffer(1.6) for a in (90, 180, 270)] + [_hull((4.7, (MARK_R, 0.0)), (1.6, (10.0, 0.0)))]).intersection(circ(RD, n=192)).buffer(-0.5).buffer(0.5)


# ═════════════════ 입체 ═════════════════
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


def cross_hole(z, a, c=(0.0, 0.0), L=60.0, flip=False):
    """높이 z 에서 a 도 쪽으로 가로지르는 구멍(꼬치에 꼭 맞음). flip: 뒤집어 뽑는 부품이라 지붕이 뒤쪽"""
    t = teardrop(K.FIT_D / 2)
    return K.prism(affinity.scale(t, 1.0, -1.0, origin=(0, 0)) if flip else t, -L / 2, L / 2).rotate((90.0, 0.0, 90.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def cross_sk(z, a, c, L):
    return _cyl(SKR, -L / 2, L / 2, n=32).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, a)).translate((c[0], c[1], z))


def _pegs(m, hs):
    for h in hs:
        m = m - _cyl(K.FIT_D / 2, -90.0, 90.0, *K.hole(h), 48)
    return m


@lru_cache(None)
def block_local(s=1):
    """받침 토막 한 장(뒷면이 z = 0). 네 장이 똑같고, s 가 -1 이면 앞뒤로 뒤집어 놓은 것"""
    if s < 0:
        return block_local().rotate((0.0, 180.0, 0.0)).translate((0.0, 0.0, HT))
    return tidy(_pegs(K.prism(half_plan(), 0.0, HT), H_L))


# 받침 토막 네 장: 이름 → (뒷면 높이, 갈고리가 있는 쪽). 갈고리는 테가 뒤쪽인 바퀴의 앞, 테가 앞쪽인 바퀴의 뒤
Z_BLOCK = {"뒤 받침 토막 1": (0.0, -1), "뒤 받침 토막 2": (SL / 2, 1), "앞 받침 토막 1": (ZT2, 1), "앞 받침 토막 2": (ZT2 + SL / 2, -1)}


@lru_cache(None)
def mid_asm():
    m = K.prism(mid_plan(), ZB2, ZT2) - K.prism(bore(GG), 0.0, 90.0) - mf.Manifold.batch_hull([_cone(RS + GG + SINK, RS + GG, ZB2 - 0.01, ZB2 + SINK, S[0], S[1] + y) for y in (0.0, GUP)]) + K.prism(pad_plan(), SL, ZB2 + 0.01) + K.prism(low_plan(1), Z_LOW, SL + 0.01)
    for h in H_F:
        m = m + _cyl(6.5, 0.0, ZB2 + 0.01, *K.hole(h))
    for c in POSTS:
        m = m - _cyl(PQ + PG, 0.0, 90.0, *c)
    return tidy(_pegs(m, (*H_X, *H_L, *H_F)))


@lru_cache(None)
def front_asm():
    m = K.prism(front_plan().union(grill_plan()), ZP1, ZT1) + K.prism(low_plan(-1), ZT2 + Z_LOW, ZP1 + 0.01)
    for c in POSTS:
        m = m + _cyl(PS, ZT2, ZP1 + 0.01, *c) + _cyl(PQ, Z_END, ZT2 + 0.01, *c) - cross_hole(Z_Q, 0.0, c, 40.0, flip=True)
    return tidy(_pegs(m, H_X))


@lru_cache(None)
def wheel_local():
    """받침 바퀴(네 개가 똑같음): 테가 있는 납작한 면이 z = 0, 통이 +z 쪽"""
    m = K.prism(wheel_plan(), 0.0, TW) + K.prism(circ(SKT[1]).difference(circ(SKT[0])), TW - 0.01, HL) + _cyl(6.6, TW - 0.01, HL)
    return tidy(m - _cyl(K.TURN_D / 2, -1.0, 90.0, n=64))


def spin(g):
    """(반지름, 높이) 윤곽을 돌린 입체"""
    return mf.Manifold.revolve(mf.CrossSection([np.array(orient(big(g.intersection(box(0.0, -99.0, 99.0, 99.0)))).exterior.coords)[:-1]]), 96)


@lru_cache(None)
def stub_prof(e=0.0):
    """뒤쪽 축 토막의 겉 윤곽(반지름, 원판 뒷면에서 앞으로 잰 높이). e 만큼 통통함"""
    (a, b, _), z, r = PLUG, PLUG_Z, PLUG_F
    g = Polygon([(-30.0, -30.0), (RS, -30.0), (RS, NECK), (a, NECK + a - RS), (a, z), (b, z + a - b), (b, PLUG_L), (-30.0, PLUG_L)])
    return g.buffer(r, 64).buffer(-r, 64).buffer(e, join_style="mitre")


def key_cut(e):
    """굵은 데의 한쪽을 납작하게 깎는 데"""
    return K.prism(box(PLUG[2] + e, -20.0, 20.0, 20.0), ZD0, ZD0 + PLUG_Z + PLUG[0] - PLUG[1])


@lru_cache(None)
def shaft_local():
    """축과 원판(한 몸). z 는 조립한 높이 그대로. 속 구멍은 앞 끝에서 좁아져 꼭지만 막힘"""
    top, zt, f = ZD0 + DT, ZD0 + PLUG_L + PFIT, ROOT_F
    m = _cyl(RD, ZD0, ZD0 + DB, n=256) + K.prism(rib_plan(), ZD0 + DB - 0.01, top) + _cyl(HUB, ZD0, top) + _cyl(RS, ZD0, ZFR, n=192) + _cyl(TIP_F, ZFR - 0.01, ZNOSE, n=64)
    m = m + spin(box(0.0, top - 0.2, RS + f, top + f).difference(Point(RS + f, top + f).buffer(f, 64)))
    m = m - (spin(stub_prof(PFIT).intersection(box(0.0, -2.0, 30.0, 30.0))).translate((0.0, 0.0, ZD0)) - key_cut(PFIT)) - K.prism(circ(PLUG[0] + PFIT).intersection(box(-20.0, -20.0, PLUG[2] + PFIT, 20.0)), ZD0 - 1.0, ZD0 + NECK + 1.4)
    h, zc = PLUG[1] + PFIT - B_IN, ZNOSE - 2.0 - (B_IN - 0.4)
    m = m - _cone(PLUG[1] + PFIT, B_IN, zt - 0.01, zt + h, n=64) - _cyl(B_IN, zt + h - 0.01, zc, n=64) - _cone(B_IN, 0.4, zc - 0.01, zc + B_IN - 0.4, n=64)
    return tidy(m - _cyl(2.4, 0.0, 90.0, MARK_R, 0.0, 32) - K.prism(box(3.2, -0.8, 9.0, 0.8), ZFR - 1.0, 90.0))


@lru_cache(None)
def stub_local():
    """뒤쪽 축 토막. 뒤 끝은 좁고, 속 구멍은 뒤쪽 축에서 넓음(벽이 두 겹이라 튼튼함)"""
    z0, z1, w = ZEND, ZD0 + 1.0, B_IN - TIP_B
    m = (spin(stub_prof().intersection(box(0.0, ZEND - ZD0, 30.0, 30.0))).translate((0.0, 0.0, ZD0)) - key_cut(0.0)) - (_cyl(20.0, z0 - 1.0, z0 + RS - PIN) - _cone(PIN, RS, z0, z0 + RS - PIN) - _cyl(PIN, z0 - 1.0, z0 + 0.01))
    return tidy(m - _cyl(TIP_B, 0.0, 90.0, n=48) - _cone(TIP_B, B_IN, z0 + 0.8, z0 + 0.8 + w, n=64) - _cyl(B_IN, z0 + 0.8 + w - 0.01, z1, n=64) - _cone(B_IN, TIP_B, z1 - 0.01, z1 + w, n=64))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    return _pegs(b, (*H_X, *H_L, *H_F))


def rest(e=0.0):
    """부품이 둘레로 e 만큼 크게(빼기면 작게) 뽑혔을 때: (축이 실제로 내려앉는 가운데, 바퀴가 제 꼬치에서 노는 양). 크게 뽑히면 축이 높이 앉고 작으면 낮게 앉음. 바퀴 구멍은 작게 뽑힐 때 e 만큼 더 헐겁고, 크게 뽑힐 때는 시험 조각으로 구멍을 고르니 그대로"""
    d = CB + max(-e, 0.0)
    return (0.0, AXR[1] + math.sqrt((RW + RS + 2 * e - d) ** 2 - AXR[0] ** 2)), d


def seat_of(c, d=CB):
    """축에 눌려 d 만큼 물러난 바퀴의 가운데"""
    u = np.array(c) - np.array(S)
    return tuple(np.array(c) + d * u / np.linalg.norm(u))


SK_LEN = {**{h: SK_X for h in H_X}, **{h: SK_L for h in H_L}, **{h: SK_F for h in H_F}}


@lru_cache(None)
def statics():
    st = {**{nm: block_local(s).translate((0.0, 0.0, z)) for nm, (z, s) in Z_BLOCK.items()}, "가운데 틀판": mid_asm(), "앞 틀": front_asm(), "뒤판": board_solid(),
          "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    st.update({("바퀴 꼬치 " if h in H_X else "받침 꼬치 ") + h: _cyl(SKR, SK_BACK, SK_BACK + SK_LEN[h], *K.hole(h), 32) for h in (*H_X, *H_L, *H_F)})
    st.update({f"틀 빗장 {i + 1}": cross_sk(Z_Q, 0.0, c, SK_Q) for i, c in enumerate(POSTS)})
    return st


@lru_cache(None)
def wheel_at0(nm):
    z, s = Z_WHEEL[nm]
    m = wheel_local() if s > 0 else wheel_local().rotate((0.0, 180.0, 0.0)).translate((0.0, 0.0, HL))
    return m.translate((0.0, 0.0, z))


def movers(th):
    """축을 th 도 돌린 자세"""
    out = {nm: _place(wheel_at0(nm), -RS / RW * th, seat_of(AXL if "왼쪽" in nm else AXR)) for nm in Z_WHEEL}
    out.update({"축과 원판": _place(shaft_local(), th, S), "뒤쪽 축 토막": _place(stub_local(), th, S)})
    return out


SHAFT = ("축과 원판", "뒤쪽 축 토막")      # 함께 도는 것


def all_solids(th=0.0):
    return {**statics(), **movers(th)}


# ═════════════════ 무게 ═════════════════
RHO, FILL, G_ACC = 1.24e-3, 0.15, 9.81e-3             # PLA 무게(g/세제곱 mm), 채움, g → 뉴턴


def _polar(p):
    """넓이와 원점 둘레의 극관성"""
    A = J = 0.0
    p = orient(p)
    for r in (p.exterior, *p.interiors):
        q = shapely.get_coordinates(r)
        x0, y0, x1, y1 = q[:-1, 0], q[:-1, 1], q[1:, 0], q[1:, 1]
        k = x0 * y1 - x1 * y0
        A += k.sum() / 2
        J += (k * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1)).sum() / 12
    return float(A), float(J)


@lru_cache(None)
def masses(solid=False):
    """부품마다 (무게 g, 무게 중심, 제 축 둘레의 관성 g 제곱 mm). solid: 속이 꽉 찬 것으로, 아니면 벽 4겹과 위아래 껍데기에 속 15퍼센트로(0.4 mm 마다 잘라 셈, n241 과 같음)"""
    out = {}
    for nm, f in (("받침 바퀴", wheel_local), ("축과 원판", shaft_local), ("뒤쪽 축 토막", stub_local)):
        m, M, c, I = f(), 0.0, np.zeros(3), 0.0
        b = m.bounding_box()
        zs = np.arange(b[2] + 0.2, b[5], 0.4)
        cut = [K.D.man_slice(m, float(z)).buffer(0) for z in zs]
        for i, z in enumerate(zs):
            core = cut[i].buffer(-WALL) if 3 <= i < len(cut) - 3 and not solid else Polygon()
            core = core.intersection(cut[i - 3]).intersection(cut[i + 3]) if not core.is_empty else core
            for g, k in ((cut[i], 1.0), (core, -(1 - FILL))):
                for p in getattr(g, "geoms", [g]):
                    if p.geom_type == "Polygon" and not p.is_empty:
                        a, j = _polar(p)
                        M, I, c = M + k * a * 0.4, I + k * j * 0.4, c + k * a * 0.4 * np.array([p.centroid.x, p.centroid.y, z])
        out[nm] = (M * RHO, tuple(float(v) for v in c / M), I * RHO)
    return out


@lru_cache(None)
def shaft_mass(solid=False):
    """함께 도는 것(축과 원판, 축 토막)의 무게 g, 무게 중심, 관성"""
    q = [masses(solid)[k] for k in SHAFT]
    M = sum(v[0] for v in q)
    return M, tuple(sum(v[0] * v[1][i] for v in q) / M for i in range(3)), sum(v[2] for v in q)


# ═════════════════ 축을 받치는 힘 ═════════════════
Z_RIM = {nm: (max(z + (0.0 if s > 0 else HL - TW), ZEND + RS - PIN) + min(z + (TW if s > 0 else HL), ZFR)) / 2 for nm, (z, s) in Z_WHEEL.items()}      # 바퀴 테와 축이 맞닿는 줄의 가운데 높이
RING, FACE = HUB - 0.5, RT_ - 2.0                                           # 원판 앞의 턱과 원판이 가운데 틀판에 닿는 반지름
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]      # 26 방향


@lru_cache(None)
def contacts(e=0.0):
    """축이 기댈 수 있는 데: (이름, 닿는 자리(축의 가운데가 원점, z 는 그대로), 축을 미는 쪽, 처음 틈, 1 mm 눌릴 때의 힘). e: 윤곽이 통통한 양"""
    out, rs, dy = [], RS + e, rest(e)[0][1] - S[1]
    gg = lambda a: GG - 2 * e + GUP * max(math.sin(a * DEG), 0.0) - dy * math.sin(a * DEG)      # noqa: E731  그 쪽으로 축이 갈 수 있는 거리
    for nm, z in Z_RIM.items():
        n = np.array(S) - np.array(AXL if "왼쪽" in nm else AXR)
        n = n / np.linalg.norm(n)
        out.append((nm, (*(-rs * n), z), (*n, 0.0), 0.0, 300.0))
    arc = {s: [a for a in range(0, 360, 5) if half_plan(s).intersects(LineString([S, pol(RS + GG + 1.0, a, S)]))] for s in (1, -1)}
    for nm, z0, z1, angs in (*((nm[:-2], z, z + HT, arc[s]) for nm, (z, s) in Z_BLOCK.items()), ("가운데 틀판", ZB2, ZT2, range(0, 360, 5))):
        out += [(nm, (*pol(rs, a), z), (-math.cos(a * DEG), -math.sin(a * DEG), 0.0), gg(a), 300.0) for a in angs for z in (z0, z1)]
    out += [("가운데 틀판 뒷면", (*pol(r, a), z), (0.0, 0.0, -1.0), ZB2 - z, 300.0) for a in range(0, 360, 15) for r, z in ((RING, ZD0 + DT), (FACE, ZD0 + DT))]
    out += [("뒤판", (*pol(PIN, a), ZEND), (0.0, 0.0, 1.0), ZEND, 300.0) for a in range(0, 360, 15)]
    out += [("앞 틀", (*pol(TIP_F, a), ZNOSE), (0.0, 0.0, -1.0), ZP1 - ZNOSE, 300.0) for a in range(0, 360, 30)]
    out += [("뒤 받침 토막", (*pol(22.0, a), ZD0), (0.0, 0.0, 1.0), ZD0 - SL, 300.0) for a in range(20, 161, 10)]                       # 원판의 뒷면이 토막의 앞면에
    out += [("뒤 왼쪽 바퀴의 앞면", (*pol(r, a), ZD0), (0.0, 0.0, 1.0), ZD0 - HL, 300.0) for r in (20.0, RD) for a in range(0, 360, 10) if math.dist(pol(r, a, S), AXL) < RW - 1.0]
    return out


def hold(loads, e=0.0):
    """힘들 [(자리, 힘)] 을 축에 걸 때(무게는 따로 넣어야 함) 기대는 데마다의 힘과 축이 밀린 양(x, y, z, 기운 각 둘). 축은 안 휘고 기댄 데만 살짝 눌리는 것으로: 눌린 에너지가 가장 작은 자리를 뉴턴 방법으로 풂"""
    C = contacts(e)
    p, n, g, k = np.array([c[1] for c in C]), np.array([c[2] for c in C]), np.array([c[3] for c in C]), np.array([c[4] for c in C])
    row = lambda q, d: np.concatenate([d, np.cross(q, d)[..., :2]], -1)       # noqa: E731
    A, f = row(p, n), sum(row(np.array(q, float), np.array(d, float)) for q, d in loads)
    u, eps = np.zeros(5), np.array([1e-4, 1e-4, 1e-4, 1e-2, 1e-2])
    en = lambda u: float((k * np.maximum(-(A @ u + g), 0.0) ** 2).sum() / 2 - f @ u + (eps * u * u).sum() / 2)      # noqa: E731
    for _ in range(200):
        d = np.maximum(-(A @ u + g), 0.0)
        G = -(A.T @ (k * d)) - f + eps * u
        if np.linalg.norm(G[:3]) < 1e-7 and np.linalg.norm(G[3:]) < 1e-5:
            break
        on = d > 0
        s, t, e0 = np.linalg.solve((A[on].T * k[on]) @ A[on] + np.diag(eps), -G), 1.0, en(u)
        while en(u + t * s) > e0 + 1e-4 * t * float(G @ s) and t > 1e-6:
            t /= 2
        u = u + t * s
    d = np.maximum(-(A @ u + g), 0.0) * k
    out = {}
    for c, v in zip(C, d):
        out.setdefault(c[0], []).append((float(v), c[1], c[2])) if v > 1e-9 else out.setdefault(c[0], [])
    return out, u


def weight(solid=False):
    M, c, _ = shaft_mass(solid)
    return (tuple(c), (0.0, -M * G_ACC, 0.0))


def total(v):
    return float(sum(q[0] for q in v))


@lru_cache(None)
def grab(F):
    """손이 원판 테(열두 자리)를 F 로 26 방향으로 밀고 당길 때마다: (어디, 방향, 기대는 힘들, 밀린 양)"""
    out = []
    for a in range(0, 360, 30):
        for nm, q in (("원판 테", (*pol(RD, a), ZD0 + DT / 2)),):
            for d in DIRS:
                out.append((nm, a, d, *hold([weight(), (q, tuple(F * x for x in d))])))
    return out


# ═════════════════ 손가락 끼임 ═════════════════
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

    same = {}                                                     # 윤곽과 모든 자세가 똑같은 몸(앞뒤 바퀴, 앞뒤 받침 토막)은 첫 이름으로: 남는 틈(slack)을 두 번 셈하지 않고 다시 씀
    for nm, (gr, g, _) in bodies.items():
        same[nm] = next((o for o in same if g.equals_exact(bodies[o][1], 0.0) and np.array_equal(A[gr], A[bodies[o][0]]) and np.array_equal(C[gr], C[bodies[o][0]])), nm)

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
        key, twins = ("slack", squeeze, same[a], same[b], J.tobytes()), list(same.values())
        if key in memo:
            return memo[key]
        f = slack_(a, b, J)
        if twins.count(same[a]) * twins.count(same[b]) > 1:
            memo[key] = f
        return f

    def slack_(a, b, J):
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

    def squash(a, b, k, j_, dr, shut_, v, ds, obs):
        """자세 k 에서 둘레 점 j_ 의 손가락이 지름 12 가 되는 길을 거슬러: (누르는 힘, 자세들, 지름들, 다가온 거리, 스친 거리, 손의 일). 들어간 적이 없으면 None"""
        back = k - dr * np.arange(n)
        back = back % n if cyclic else back[(back >= 0) & (back < n)]
        shut = np.nonzero(shut_[back])[0]
        back = back[:shut[0]] if len(shut) else back
        p16, got = at(a, back, np.full(len(back), j_), np.full(len(back), fing / 2)), np.ones(len(back), bool)
        for o in [b] + obs:
            got[got] = dist(p16[got], G[o][back[got]]) >= fing / 2 - (0.0 if o == b else 0.3)
        if not got.any():
            return None                                       # 지름 16 손가락이 들어간 적이 없음
        back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
        jj, lo, hi = np.full(len(back), j_), np.full(len(back), squeeze), np.full(len(back), fing)
        for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
            m = (lo + hi) / 2
            ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
            lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
        x, nxt = (fing - hi) / (fing - squeeze), (back + dr) % n
        vn, vt, cs = closing(a, b, back, nxt, jj, lo)
        w = HAND * ds[back if dr == 1 else (back - 1) % n]
        q = (vn > 1e-6) & (x > 1e-3) & (back != k)
        F = min(v, float((w[q] / (x[q] ** stiff * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
        return F, back, jj, lo, vn, vt, w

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
            key = ("squash", squeeze, same[a], same[b], k, int(J[j]), dr) if obs == [a] else None      # 똑같은 짝(앞뒤 바퀴)에서는 다시 씀
            if key is None or key not in memo:
                got_ = squash(a, b, k, J[j], dr, f[:, j] <= 0, v, ds, obs)
                if key is not None:
                    memo[key] = got_
            else:
                got_ = memo[key]
            if got_ is None:
                continue
            F, back, jj, lo, vn, vt, w = got_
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


ROLL = "축을 돌림(바퀴가 구름)"
TRAC = 1.5                                            # 축이 마찰로 바퀴를 끄는 힘의 한도(손 힘 10 뉴턴의 몇 배): 손이 축을 바퀴에 누르는 힘(검사에서 잼)에 마찰 1 을 곱한 것보다 크게
WHEELS = tuple(Z_WHEEL)
TOPS = {"뒤 오른쪽 바퀴": PLAY / 2 + TW, "뒤 왼쪽 바퀴": PLAY / 2 + HL, "앞 왼쪽 바퀴": ZT2 + PLAY / 2 + TW, "앞 오른쪽 바퀴": ZT2 + PLAY / 2 + HL}      # 테의 앞면
AXW = {nm: AXL if "왼쪽" in nm else AXR for nm in WHEELS}


@lru_cache(None)
def nip_bodies(e=0.0):
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (함께 움직이는 무리, 제 자리의 윤곽, 앞면 높이). e: 윤곽이 한쪽으로 통통한 양. 바퀴의 줄 창(폭 5)과 앞 틀 살창의 줄 창(폭 4.6)은 눌린 가는 손가락(7.5)도 못 들어가 막힌 것으로 봄"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    out = {nm: (nm, circ(RW + e, n=256), TOPS[nm]) for nm in WHEELS}
    out.update({"축": ("축", circ(RS + e), ZFR), "원판": ("축", circ(RD + e, n=192), ZD0 + DT)})
    out.update({**{nm: ("틀", fat(half_plan(s)), z + HT) for nm, (z, s) in Z_BLOCK.items()}, "가운데 틀판": ("틀", fat(mid_plan()), ZT2), "앞 틀": ("틀", fat(front_plan().union(circ(RG0 + 1.0, S))), ZT1), "가운데 틀판의 턱": ("틀", fat(pad_plan().union(feet_plan())), ZB2), "앞 틀의 기둥": ("틀", unary_union([circ(PS + e, c) for c in POSTS]), ZP1), "틀 빗장": ("틀", unary_union([fat(box(c[0] - SK_Q / 2, c[1] - SKR, c[0] + SK_Q / 2, c[1] + SKR)) for c in POSTS]), ZB2),
                "바닥판": ("틀", _w(K.BOARD_X[0], K.BOARD_X[1], -20.0, K.BASE_TOP), 70.0)})
    return out


NUDGE = 8                                              # 놀음 끝까지 밀린 자리의 수


@lru_cache(None)
def lift_way(a, e=0.0):
    """내려앉은 자리에서 a 도 쪽으로 축을 밀 때 받침 토막이나 네 테에 막힐 때까지 갈 수 있는 거리(바퀴도 제 놀음만큼 물러남)"""
    (c, d), rs, t, u = rest(e), RS + e, 0.0, np.array(pol(1.0, a))
    bl = [half_plan(s).buffer(e) if e else half_plan(s) for s in (1, -1)]
    ok = lambda q: all(g.distance(Point(*q)) >= rs - 1e-6 for g in bl) and all(math.dist(q, x) + d >= RW + RS + 2 * e - 1e-6 for x in (AXL, AXR))      # noqa: E731
    while t < 8.0 and ok(np.array(c) + (t + 0.05) * u):
        t += 0.05
    return t


@lru_cache(None)
def places(e=0.0, k=0):
    """(축의 가운데, 바퀴마다 가운데). k = 0 은 내려앉은 자리. 그 밖은 축을 여섯 쪽으로 놀음의 반과 끝까지 들고, 바퀴는 45도씩 다른 쪽으로 제 꼬치에서 놀음 끝까지 민 자리"""
    c, d = rest(e)
    if k == 0:
        return c, {nm: tuple(np.array(AXW[nm]) + d * (np.array(AXW[nm]) - np.array(c)) / math.dist(AXW[nm], c)) for nm in WHEELS}
    a, f = ((90, 0.5), (90, 1.0), (60, 0.5), (60, 1.0), (120, 0.5), (120, 1.0), (75, 1.0), (105, 1.0))[k - 1]
    return pol(f * lift_way(a, e), a, c), {nm: pol(d, 45.0 * k, AXW[nm]) for nm in WHEELS}


@lru_cache(None)
def pinch_paths(h=1.0, e=0.0, k=0):
    """손으로 움직일 수 있는 길: 이름 → (자세마다 {무리: (각 도, 가운데)}, 걸음마다 손이 간 거리를 두 무리에서 셈하는 함수). h: 축이 도는 걸음(도). e: 통통한 양(내려앉는 자리가 달라짐), k: 놀음 끝까지 밀린 자리"""
    n, (S_, at) = int(round(360 / h)), places(e, k)
    far = RD * h * DEG                                                        # 손이 원판 테를 돌리는 것이 지렛대가 가장 큼
    base = {"틀": (0.0, (0.0, 0.0)), "축": (0.0, S_), **{nm: (0.0, at[nm]) for nm in WHEELS}}
    roll = [{**base, "축": (h * k_, S_), **{nm: (-RS / RW * h * k_, at[nm]) for nm in WHEELS}} for k_ in range(int(1.25 * n))]      # 바퀴는 축이 한 바퀴 돌아도 제자리로 안 오니 되풀이로 안 보고 더 길게
    out = {ROLL: (roll, lambda a, b: far if "축" in (a, b) else TRAC * RS * h * DEG)}
    if k == 0:
        out["바퀴를 붙잡고 축을 돌림"] = ([{**base, "축": (h * k_, S_)} for k_ in range(n)], lambda a, b: far)
        for nm in WHEELS[:2]:                                                 # 앞 바퀴는 뒤 바퀴와 평면에서 똑같은 자리라 값도 같음
            out[nm + "를 손으로 돌림"] = ([{**base, nm: (h * k_, at[nm])} for k_ in range(n)], lambda a, b: RW * h * DEG)
    out["왼쪽과 오른쪽 바퀴를 서로 거꾸로 돌림"] = ([{**base, **{nm: (h * k_ * (1 if "왼쪽" in nm else -1), at[nm]) for nm in WHEELS}} for k_ in range(n)], lambda a, b: RW * h * DEG)
    return out


BALL_MAX = 6.8                                         # 축에 닿는 가장 큰 공은 이보다 작아야 함(눌린 가는 손가락 7.5 보다 0.7 작게)


@lru_cache(None)
def shaft_ball(e=0.0, h=0.25):
    """축에 닿은 채 들어앉을 수 있는 가장 큰 공의 지름과 그 자리(실제 입체의 각기둥까지의 거리를 h 눈금마다, 눈금 사이 몫 0.43 h 를 반지름에 더함).
    모든 부품의 면이 앞뒤로도 둘레로도 e 만큼 나오거나 들어간 때, 축은 내려앉은 자리에서 30도마다 놀음의 반과 끝까지, 앞뒤로도 끝까지, 바퀴도 물러나고 앞뒤로 끝까지 밀린 때를 모두 봄. 바깥에서 거기까지 길이 있는지는 안 봄(더 엄함)"""
    (c0, d), rs, fat = rest(e), RS + e, (lambda g: g.buffer(e) if e else g)
    x = np.arange(-16.0, 16.01, h)
    X, Y = (q.ravel() for q in np.meshgrid(x, x))
    k = np.hypot(X, Y) < 16.0
    P_, zs = np.stack([X[k], Y[k]], 1) + np.array(S), np.arange(0.0, ZP1 + 0.5, h)
    away = lambda q, u, v: np.hypot(np.maximum(q, 0.0)[:, None], np.maximum(np.maximum(u - e - zs, zs - v - e), 0.0)[None])      # noqa: E731
    still = [(half_plan(s), z, z + HT) for z, s in Z_BLOCK.values()]
    still += [(mid_plan().difference(bore(GG + SINK)), ZB2, ZB2 + SINK), (mid_plan().difference(bore(GG)), ZB2 + SINK, ZT2), (grill_plan(), ZP1, ZT1), (front_plan(), ZP1, ZT1), (low_plan(1), Z_LOW, SL), (pad_plan(), SL, ZB2)]
    base, pts = np.tile(zs, (len(P_), 1)), shapely.points(P_)                 # 뒤판
    for g, u, v in still:
        base = np.minimum(base, away(shapely.distance(fat(g), pts), u, v))
    best, ws, wz = (0.0,), 0.3 + max(-e, 0.0), PLAY / 2 + max(-2 * e, 0.0)
    ways = [(a, f * lift_way(a, e)) for a in range(0, 360, 30) for f in (0.5, 1.0) if lift_way(a, e) > 0.0]
    for a, t in [(0, 0.0), *ways]:
        c = np.array(pol(t, a, c0))
        rad = np.linalg.norm(P_ - c, axis=1)
        far = {nm: np.linalg.norm(P_ - np.array(AXW[nm]) - d * (np.array(AXW[nm]) - c) / math.dist(AXW[nm], c), axis=1) - RW - e for nm in WHEELS}
        for sz, w in itertools.product((-ws, ws), (-wz, wz)):
            sd = np.hypot(np.maximum(rad - rs, 0.0)[:, None], np.maximum(np.maximum(ZEND + sz - zs, zs - ZNOSE - sz), 0.0)[None])
            m = np.minimum(base, away(rad - RD - e, ZD0 + sz, ZD0 + DT + sz))
            for nm, (z, s) in Z_WHEEL.items():
                z = z + w + (0.0 if s > 0 else HL - TW)
                m = np.minimum(m, away(far[nm], z, z + TW))
            f = np.where((m >= sd - 0.87 * h) & (sd > 0), np.minimum(sd, m) + 0.43 * h, 0.0)
            i = np.unravel_index(f.argmax(), f.shape)
            if f[i] > best[0]:
                best = (float(f[i]), a, t, *(P_[i[0]] - np.array(S)).tolist(), float(zs[i[1]]))
    return 2 * best[0], best[1:], max(q[1] for q in ways) if ways else 0.0


def pinch_one(i, e=0.0, h=1.0, step=0.5, k=0):
    """공통 셈. 다른 몸이 손가락 길을 막아 준다고도 안 보고(cover=False, 더 엄함), 다른 몸이 먼저 누른 자리도(first=False), 벌어진 각이 90도를 넘는 자리도(open_max=180) 안 뺌. 지름 16(12 까지)과 가는 손가락 지름 10(7.5 까지)을 함께. i 번째 길만, k 번째로 밀린 자리.
    축에 닿는 짝은 따로 돌려줌: 손가락이 축에 닿을 수 있는지(shaft_ball)를 보고 check 에서 판정"""
    nm, (ps, tr) = list(pinch_paths(h, e, k).items())[i]
    P_, memo, out, B, own = [{q: (v[0] * DEG, v[1]) for q, v in s.items()} for s in ps], {}, [], nip_bodies(e), ({}, {})
    if k:
        B = {q: v for q, v in B.items() if (q in WHEELS or i == 0) and q != "축"}      # 밀린 자리에서는 원판과 바퀴의 짝만(축의 짝은 내려앉은 자리에서 봄)
    for w, kw in enumerate(({}, dict(fing=10.0, squeeze=7.5))):
        q = pinch_ref(B, lambda gr, j: P_[j][gr], len(ps), lambda a, b: np.full(len(ps), tr(a, b)), step=step, cyclic=nm != ROLL, cover=False, first=False, open_max=180.0, memo=memo, **kw)
        own[w].update({p: q.pop(p)["F"] for p in [p for p in q if "축" in p]})
        out.append({p: (v["F"], v["ang"], v["pt"], v["at"][0] * h) for p, v in q.items()})
    return nm, out, own


def pinch_nudge(e):
    """축과 바퀴가 놀음 끝까지 밀린 자리마다"""
    return [pinch_one(i, e, 4.0, 1.0, k=k) for k in range(1, NUDGE + 1) for i in (0, 1)]


# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
def _wmod(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if b == 0.0:                                                              # 속 구멍이 없으면 바깥 벽 4겹만
        return _wmod(2 * r, 2 * max(r - WALL, 0.0))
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


def plate_rows(m, a, x0, x1, tip, F=HOLD):
    """판 m 을 a 도 쪽으로 자르며, 그 쪽 tip mm 자리를 앞으로 F 로 당길 때 가장 큰 굽힘 응력과 그 자리(제 축이 원점)"""
    m, best = m.rotate((0.0, 0.0, -a)), (0.0, 0.0)
    for x in np.arange(x0, x1, 1.0):
        sh = shell_cut(m, x)
        best = max(best, (F * (tip - x) / zmod_axis(sh, 90.0), float(x)))
    return best


# ═════════════════ 구름과 마찰 ═════════════════
RB = K.TURN_D / 2                                     # 바퀴 구멍의 반지름(여기서 꼬치와 비빔)
MUS = (0.2, 0.3, 0.5, 0.77)


@lru_cache(None)
def roll_state(solid=False):
    """손을 놓았을 때 바퀴마다 (축이 누르는 힘, 바퀴 구멍이 꼬치를 누르는 힘)"""
    w, out = masses(solid)["받침 바퀴"][0] * G_ACC, {}
    for nm, v in hold([weight(solid)])[0].items():
        if nm in WHEELS:
            f = -sum((q[0] * np.array(q[2]) for q in v), np.zeros(3)) + np.array([0.0, -w, 0.0])
            out[nm] = (total(v), float(np.linalg.norm(f)))
    return out


def roll_need(solid=False):
    """바퀴가 미끄러지지 않고 따라 구르는 데 드는 테의 마찰 계수를 구멍의 마찰 계수로 나눈 값: 바퀴마다. 1 보다 작으면 두 마찰이 같을 때 언제나 구름"""
    return {nm: L * RB / (N * RW) if N > 0 else float("inf") for nm, (N, L) in roll_state(solid).items()}


def drag(mu, solid=False, load=0.0, skew=0.0):
    """축을 천천히 돌리는 데 드는 돌림힘(뉴턴 mm): (바퀴가 구를 때, 바퀴를 못 돌게 붙잡아 축이 테 위에서 미끄러질 때, 같은 무게의 축을 그냥 구멍에 꽂았을 때). load: 무게 말고 축을 아래로 더 누르는 힘(네 바퀴의 가운데에서). skew: 1 이면 축과 바퀴가 비뚤어져 네 테의 마찰이 모두 한쪽으로 축을 밀고, 축의 끝(반지름 PIN)이 뒤판에 쓸릴 때(가장 나쁨)"""
    st, cs = roll_state(solid), (S[1] - AXR[1]) / math.hypot(AXR[0], S[1] - AXR[1])
    W, add_ = shaft_mass(solid)[0] * G_ACC + load, load / 4 / cs
    return mu * sum(L + add_ for _, L in st.values()) * RB * RS / RW + skew * mu * mu * sum(N + add_ for N, _ in st.values()) * PIN, mu * sum(N + add_ for N, _ in st.values()) * RS, mu * W * (RS + CB)


def coast(mu, held=False, solid=False, dt=2e-4, skew=0.0):
    """원판을 1초에 두 바퀴로 튕겨 놓았을 때 멈출 때까지: (걸린 초, 돈 바퀴 수, [(초, 바퀴 수)], 바퀴가 미끄러진 초). 바퀴는 멈춰 있다가 축에 끌려 돎"""
    st, Is, Iw = list(roll_state(solid).values()), shaft_mass(solid)[2] * 1e-6, masses(solid)["받침 바퀴"][2] * 1e-6
    w, om, th, t, slip, out = 4 * math.pi, [0.0] * 4, 0.0, 0.0, 0.0, [(0.0, 0.0)]
    while w > 0 and t < 60.0:
        T, sl = (0.0 if held else skew * mu * mu * sum(N for N, _ in st) * PIN), False
        for i, (N, L) in enumerate(st):
            if held:
                T += mu * N * RS
                continue
            v = w * RS - om[i] * RW
            if v > 1e-3:                                                      # 아직 테 위에서 미끄러짐: 축은 늦어지고 바퀴는 빨라짐
                T, sl = T + mu * N * RS, True
                om[i] = min(om[i] + max(mu * N * RW - mu * L * RB, 0.0) / Iw * dt, w * RS / RW)
            else:                                                             # 함께 구름: 바퀴의 구멍 마찰과 바퀴의 관성
                T += mu * L * RB * RS / RW
        I = Is if held else Is + sum(Iw * (RS / RW) ** 2 for i in range(4) if w * RS - om[i] * RW <= 1e-3)
        w2 = max(w - T / I * dt, 0.0)
        om = [min(o, w2 * RS / RW) if w * RS - o * RW <= 1e-3 else o for o in om]
        th, w, t, slip = th + (w + w2) / 2 * dt, w2, t + dt, slip + dt * sl
        if len(out) * 0.05 <= t:
            out.append((t, th / (2 * math.pi)))
    return t, th / (2 * math.pi), out + [(t, th / (2 * math.pi))], slip


@lru_cache(None)
def fast_hold(solid=False):
    """1초에 두 바퀴 돌 때 치우친 무게가 바깥으로 당기는 힘까지 넣어, 한 바퀴에서 바퀴마다 축이 누르는 힘의 최소"""
    w2, out = (4 * math.pi) ** 2 * 1e-6, {}
    for a in range(0, 360, 15):
        ls = [weight(solid)] + [((*c[:2], c[2]), (*(m * w2 * math.hypot(*c[:2]) * np.array(pol(1.0, a + math.degrees(math.atan2(c[1], c[0]))))), 0.0)) for m, c, _ in (masses(solid)[k] for k in SHAFT)]
        r = hold(ls)[0]
        for nm in WHEELS:
            out[nm] = min(out.get(nm, 9e9), total(r[nm]))
    return out


# ═════════════════ 안 잠김 ═════════════════
LOCK_NEED = 0.77 * 1.1
SLANT = {"곧게": ((0.0, 0.0),), "안팎으로 15도": ((15.0, 0.0), (-15.0, 0.0)), "앞뒤로 15도": ((0.0, 15.0), (0.0, -15.0))}


@lru_cache(None)
def arm_fric(z, side, fwd, a, way, e=0.0):
    """원판 테(a 도 자리)를 way 쪽으로 힘 1 로 밀 때 (마찰이 드는 팔의 합(마찰 1 에), 돌리는 팔). 축이 막는 턱에 닿은 데는 미끄러지고, 바퀴에 닿은 데는 바퀴 구멍의 마찰로 구름. 축의 무게는 뺌"""
    t, f = a + 90.0 * way + side, math.cos(fwd * DEG)
    d = (f * math.cos(t * DEG), f * math.sin(t * DEG), math.sin(fwd * DEG))
    r, _ = hold([((*pol(RD, a), z), d)], e)
    s = 0.0
    for nm, v in r.items():
        for N, p, _ in v:
            s += N * (RB * RS / RW if nm in WHEELS else math.hypot(*p[:2]))
    return s, RD * f * math.cos(side * DEG)


@lru_cache(None)
def locks():
    """(손 높이, 비스듬한 정도) → 잠기기 시작하는 마찰 계수의 최소, 그리고 그때 팔"""
    out = {}
    for e, (zn, z), (sn, vs), a, w in itertools.product((-0.3, 0.0, 0.3), (("원판 테의 앞쪽", ZD0 + DT), ("원판 테의 뒤쪽", ZD0)), SLANT.items(), range(0, 360, 10), (1, -1)):
        for v in vs:
            f, arm = arm_fric(z, *v, a, w, e)
            q = out.get(zn + " " + sn, (99.0, 0.0, 1.0))
            out[zn + " " + sn] = min(q, (arm / max(f, 1e-9), f, arm))
    return out


def hand_need(mu, f, arm, load=1.0):
    """원판 테에 load 뉴턴 짐을 단 채 천천히 돌리는 손 힘"""
    W = shaft_mass(True)[0] * G_ACC
    return (load * RD + mu * (W + load) * 1.5 * RS) / (arm - mu * f) if arm > mu * f else float("inf")


# ═════════════════ 바퀴를 앞으로 당길 때: 두 틀이 받는 힘 ═════════════════
BEAM_E, BEAM_G = 3500.0, 1250.0


@lru_cache(None)
def frame_beams():
    """앞 틀을 가는 막대로: (마디 자리들, [(마디, 마디, 폭)], 기둥 마디 넷)"""
    P_, Q = [], []

    def run(pts, w):
        i0 = None
        for p in pts:
            k = next((i for i, q in enumerate(P_) if math.dist(p, q) < 0.3), None)
            if k is None:
                P_.append(tuple(float(v) for v in p))
                k = len(P_) - 1
            if i0 is not None and i0 != k:
                Q.append((i0, k, w))
            i0 = k
    for a, b, w in front_bars():
        n = max(int(math.dist(a, b) / 5.0), 2)
        run([tuple(np.array(a) + (np.array(b) - np.array(a)) * i / n) for i in range(n + 1)], w)
    r, a0 = (RG0 + RG1) / 2, math.degrees(math.atan2(AXR[1] - S[1], AXR[0]))
    run([pol(r, a0 - (180.0 + 2 * a0) * i / 12, S) for i in range(13)], RG1 - RG0)      # 가운데 고리의 아래쪽
    run([pol(r, a0 + (180.0 - 2 * a0) * i / 32, S) for i in range(33)], RG1 - RG0)      # 위쪽
    ix = [min(range(len(P_)), key=lambda i: math.dist(P_[i], c)) for c in POSTS]
    return np.array(P_), Q, ix


@lru_cache(None)
def frame_K():
    """막대 틀의 강성(마디마다 앞으로 밀린 양, 두 기운 각)과 막대마다의 (자리 옮김, 강성)"""
    P_, Q, _ = frame_beams()
    A, parts = np.zeros((3 * len(P_),) * 2), []
    for i, j, w in Q:
        d = P_[j] - P_[i]
        L = float(np.linalg.norm(d))
        c, s = d / L
        I, J = w * TP ** 3 / 12, 0.25 * w * TP ** 3
        EI, GJ = BEAM_E * I, BEAM_G * J
        k = np.zeros((6, 6))                                                  # 제 자리: w, 비틀림 각, 굽힘 각(dw/dx)
        b = EI / L ** 3 * np.array([[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]])
        ix = [0, 2, 3, 5]
        k[np.ix_(ix, ix)] = b
        k[np.ix_([1, 4], [1, 4])] += GJ / L * np.array([[1, -1], [-1, 1]])
        t = np.array([[1, 0, 0], [0, -s, c], [0, c, s]])                      # (w, dw/dx, dw/dy) → (w, 옆으로 기운 각, 길이 쪽 기운 각)
        T, g = np.zeros((6, 6)), [3 * i, 3 * i + 1, 3 * i + 2, 3 * j, 3 * j + 1, 3 * j + 2]
        T[:3, :3], T[3:, 3:] = t, t
        A[np.ix_(g, g)] += T.T @ k @ T
        parts.append((g, k @ T, w))
    return A, parts


def _touch(nm):
    """바퀴가 앞과 뒤에서 기댈 수 있는 점: 앞 [(x, y)], 뒤 [(x, y)]. 테가 있는 쪽은 테까지, 통 쪽은 둥근 턱까지. 테가 뒤쪽인 바퀴도 낮은 턱이 있는 데서는 앞에서 테가 받쳐짐"""
    c, fr = np.array(AXW[nm]), Z_WHEEL[nm][1] < 0
    far, near = [pol(r, a, c) for r in (12.0, 24.0, 36.0, 46.0, 54.0) for a in range(0, 360, 10)], [pol(r, a, c) for r in (6.0, SKT[1] - 0.5) for a in range(0, 360, 10)]
    lp = low_plan(1 if "뒤" in nm else -1)
    low = [p for p in (pol(r, a, c) for r in (36.0, 46.0, 51.0) for a in range(0, 360, 5)) if lp.contains(Point(p))]
    return (far, near) if fr else (near + low, far)


@lru_cache(None)
def pull_wheel(nm, a, F=HOLD):
    """바퀴 테의 a 도 자리를 앞으로 F 로 당길 때: (앞에서 막는 점마다의 힘 [(자리, 힘)], 기둥 넷이 받는 힘, 앞 틀의 굽힘과 비틀림을 합친 응력). 앞 바퀴는 휘는 앞 틀(기둥 넷이 붙듦)이, 뒤 바퀴는 안 휘는 가운데 틀판이 막음"""
    fp, bp = _touch(nm)
    front = "앞" in nm
    fr = front_plan() if front else pad_plan()
    fp = [p for p in fp if fr.contains(Point(p))]
    bp = [p for p in bp if not front or mid_plan().contains(Point(p))]
    P_, Q, ix = frame_beams()
    n, kc, c = 3 * len(P_) if front else 0, 2000.0, np.array(AXW[nm])
    A0 = np.zeros((n + 3, n + 3))
    if front:
        A0[:n, :n] = frame_K()[0]
        for i in ix:
            A0[3 * i, 3 * i] += 1e6
    A0[n:, n:] += np.eye(3) * 1e-6
    q = pol(RW, a)
    f = np.zeros(n + 3)
    f[n:] = F, F * q[0], F * q[1]                                             # 바퀴의 몸: 앞으로 밀린 양, x 와 y 쪽 기울기
    rows = []
    for p in fp:
        r = np.zeros(n + 3)
        r[n:] = 1.0, *(np.array(p) - c)
        if front:
            i = int(np.argmin(np.linalg.norm(P_ - np.array(p), axis=1)))
            r[3 * i], r[3 * i + 1], r[3 * i + 2] = -1.0, *(-(np.array(p) - P_[i]))
        rows.append(r)
    for p in bp:
        r = np.zeros(n + 3)
        r[n:] = -1.0, *(-(np.array(p) - c))
        rows.append(r)
    R, gap = np.array(rows), np.array([PLAY / 2] * len(rows))
    u = np.zeros(n + 3)
    en = lambda u: float(u @ A0 @ u / 2 - f @ u + kc * (np.maximum(R @ u - gap, 0.0) ** 2).sum() / 2)      # noqa: E731
    for _ in range(100):
        d = np.maximum(R @ u - gap, 0.0)
        G = A0 @ u - f + kc * R.T @ d
        on = d > 0
        s = np.linalg.solve(A0 + kc * R[on].T @ R[on] + np.eye(n + 3) * 1e-9, -G)
        t, e0 = 1.0, en(u)
        while en(u + t * s) > e0 and t > 1e-9:
            t /= 2
        u = u + t * s
        if np.abs(t * s).max() < 1e-9:
            break
    d = kc * np.maximum(R @ u - gap, 0.0)
    push = [(p, float(v)) for p, v in zip(fp, d) if v > 1e-6]
    if not front:
        return push, (), 0.0
    sig = 0.0
    for g, B, w in frame_K()[1]:
        k = B @ u[g]
        tau = lambda T: abs(T) / (2 * (w - WALL) * (TP - SKIN) * SKIN)        # noqa: E731
        sig = max(sig, *(math.sqrt((abs(k[i + 2]) / slab(w, TP)) ** 2 + 3 * tau(k[i + 1]) ** 2) for i in (0, 3)))
    return push, tuple(float(1e6 * u[3 * i]) for i in ix), sig


@lru_cache(None)
def pulls():
    """네 바퀴의 테를 15도마다 앞으로 당길 때: (앞 틀의 응력, 기둥 하나가 받는 힘의 최대, 뒤 바퀴가 가운데 틀판을 미는 힘들)"""
    q = {(nm, a): pull_wheel(nm, a) for nm in WHEELS for a in range(0, 360, 15)}
    return max(v[2] for v in q.values()), max(max(v[1]) for v in q.values() if v[1]), {k: v[0] for k, v in q.items() if "뒤" in k[0]}


# ═════════════════ 꼬치 뽑힘 ═════════════════
H_B = (*H_X, *H_L, *H_F)                              # 뒤판에 꽂는 꼬치


@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 앞으로·옆으로·비스듬히(26 방향) 원판 테, 네 바퀴 테, 틀의 끝에 걸릴 때 뒤판 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈). 뒤 바퀴를 앞으로 당길 때는 바퀴가 뒤판을 디디고 틀을 더 세게 미는 것까지"""
    foot = unary_union([half_plan(1), half_plan(-1), *(circ(6.5, K.hole(h)) for h in H_F)])
    hull = np.array(list(orient(foot.convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array([K.hole(h) for h in H_B])
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)

    def one(fs):
        """힘들 [(자리, 힘)] 을 함께"""
        M = sum((np.cross(np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1), np.array(d))[:, :2] * e).sum(1) for p, d in fs)
        return max(float((np.maximum(M, 0.0) * share).max()), max(sum(d[2] for _, d in fs), 0.0) / len(H_B))
    pts = {"원판 테": [(*pol(RD, 30.0 * k, S), ZD0 + DT) for k in range(12)],
           "앞 바퀴 테": [(*pol(RW, 15.0 * k, c), ZP1) for k in range(24) for c in (AXL, AXR)], "앞 틀의 끝": [(*c, ZT1) for c in POSTS]}
    out = {nm: max(one([(p, HOLD * np.array(d))]) for p in ps for d in DIRS) for nm, ps in pts.items()}
    out["뒤 바퀴 테"] = max(one([((*p, SL), (0.0, 0.0, v)) for p, v in q]) for q in pulls()[2].values())
    return out


# ═════════════════ 부러짐 ═════════════════
def shaft_moment(z, q, r):
    """grab 의 한 경우에서 높이 z 의 단면이 받는 굽힘 모멘트(뒤쪽에 걸린 힘으로)"""
    _, a, d = q
    fs = [(np.array(p), N * np.array(n)) for v in r.values() for N, p, n in v if p[2] < z]
    if ZD0 + DT / 2 < z:
        fs.append((np.array((*pol(RD, a), ZD0 + DT / 2)), HOLD * np.array(d)))
    return float(np.linalg.norm(sum((np.cross(p - np.array([0.0, 0.0, z]), f) for p, f in fs), np.zeros(3))[:2]))


def block_stress(G):
    """축이 들려 받침 토막을 밀 때 한 장의 팔이 휘는 응력. 팔 뿌리의 모멘트는 한 장이 받는 힘의 7 mm 배(꼬치에 꽂힌 토막을 평면 유한 요소로 따로 재니 6.2~6.5), 모서리에 몰리는 몫 1.3배"""
    F = max(sum(v for v, p, d in q[3][nm[:-2]] if abs(d[2]) < 0.5 and z - 0.01 <= p[2] <= z + HT + 0.01) for q in G for nm, (z, _) in Z_BLOCK.items())
    w, b = 7.0 - 0.1, HT - 2.4                                                # 팔의 폭, 위아래 1.2 mm 껍데기를 뺀 속
    Z, A = (HT * w ** 3 - 0.85 * b * (w - 3.2) ** 3) / 6 / w, HT * w - 0.85 * b * (w - 3.2)
    return 1.3 * F * (7.0 / Z + 1.0 / A)


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw, kt = math.pi * K.SKEWER_D ** 3 / 32, 1.6                              # kt: 둥글린 뿌리에서 응력이 몰리는 배(축대칭 유한 요소로 칸을 줄이며 따로 잰 값, 앞 뿌리 1.5). 원판에 꽂힌 토막은 꽂힌 자리에서 더 몰려 거기에 1.6과 1.3을 더 곱함(목 6.7, 가는 데 7.3 메가파스칼로 잰 값에 맞춤)
    G = grab(HOLD)
    m = lambda z: max(shaft_moment(z, q[:3], q[3]) for q in G)                # noqa: E731
    zr = ZD0 + DT + 0.01
    rim_ = max(total(v) for q in G for k, v in q[3].items() if k in WHEELS)
    face = max(total(q[3]["뒤 왼쪽 바퀴의 앞면"]) for q in G)                  # 원판이 뒤로 밀려 바퀴의 테를 누르는 힘
    # 바퀴 원판: 줄 창 끝과 둥근 턱 둘레에 몰리는 몫(닿는 데까지 넣은 판 유한 요소로 따로 재니 단면 셈의 1.14배)
    whl = max((plate_rows(wheel_local(), a, 7.0, 53.0, RW, max(HOLD, face)) for a in (0.0, 9.0, 18.0, 27.0, 36.0)), key=lambda t: t[0])
    dsk = plate_rows(shaft_local().translate((0.0, 0.0, -ZD0)).trim_by_plane((0.0, 0.0, -1.0), -DT), 45.0, 11.0, RD - 2.0, RD)
    fr, post, _ = pulls()
    dq, aq = drilled(PQ, 0.0)
    return [
        ("축(원판의 테를 50 뉴턴으로, 26방향. 원판 바로 앞)", kt * m(zr) / tube(RS, PLUG[1] + PFIT), LIM_X),
        ("축(두 받침 사이의 앞쪽)", max(m(z) for z in np.arange(zr, ZFR, 0.5)) / tube(RS, PLUG[1] + PFIT), LIM_X),
        ("뒤쪽 축 토막(원판 바로 뒤)", 1.6 * kt * m(ZD0) / tube(RS, B_IN), LIM_X),
        ("뒤쪽 축 토막의 가는 데", 1.3 * kt * m(ZD0) * (PLUG_L - PLUG_Z - PLUG[0] + PLUG[1]) / (PLUG_L - NECK - PLUG[0] + RS) / tube(PLUG[1], TIP_B), LIM_X),
        ("원판(테를 앞이나 뒤로)", dsk[0], LIM_P),
        ("바퀴 원판(테를 앞이나 뒤로)", 1.15 * whl[0], LIM_P),
        ("받침 토막의 팔(축이 들려 밀 때)", block_stress(G), LIM_P),
        ("바퀴 축 꼬치(축이 바퀴를 누름)", rim_ * SL / 4 / skw, LIM_SK),
        ("앞 틀(앞 바퀴의 테를 앞으로)", fr, LIM_P),
        ("앞 틀 기둥의 가로 구멍 자리", post / aq + post * PQ / 2 / dq, LIM_X),
        ("틀 빗장 꼬치", post / 2 * 0.5 * 1.5 / skw, LIM_SK),
    ]


# ═════════════════ 입체로 확인 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 30) for m in movers(a).values()] + [m.bounding_box() for k, m in statics().items() if k not in ("뒤판", "바닥판")]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs), max(b[5] for b in bs)


@lru_cache(None)
def made():
    """만든 입체를 잘라 잰 것: (바퀴 테, 축, 원판의 반지름, 두 바퀴 축 사이, 축에서 바퀴 축까지, 테와 축이 겹치는 깊이(바퀴마다))"""
    r = lambda m, z: float(np.hypot(*np.array(big(K.D.man_slice(m, z)).exterior.coords).T).max())      # noqa: E731
    m = movers(0.0)
    cen = {nm: K.D.man_slice(m[nm], z).convex_hull.centroid for nm, z in Z_RIM.items()}
    ax = K.D.man_slice(m["축과 원판"], ZT2 + 2.0).convex_hull.centroid
    rw, rs = r(wheel_local(), 1.0), r(shaft_local(), ZT2 + 2.0)
    return rw, rs, r(shaft_local(), ZD0 + 1.0), cen["앞 오른쪽 바퀴"].x - cen["앞 왼쪽 바퀴"].x, {nm: c.distance(ax) for nm, c in cen.items()}, {nm: rw + rs - c.distance(ax) for nm, c in cen.items()}


@lru_cache(None)
def over():
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침: (최대, 어디, 자세 수, 축을 바퀴 쪽으로 0.3 내렸을 때 바퀴마다 겹치는 부피의 최소)"""
    st, worst, who, ths = statics(), 0.0, "", [15.0 * k for k in range(24)] + [360.0 * k + 7.0 for k in range(1, 9)]
    for x, y in itertools.combinations(st, 2):
        v = hit(st[x], st[y]) if {x, y} != {"뒤판", "바닥판"} else 0.0
        if v > worst:
            worst, who = v, f"{x}~{y}"
    for th in ths:
        m = movers(th)
        for x, y in [*itertools.product(m, st), *itertools.combinations(m, 2)]:
            v = hit(m[x], st[y] if y in st else m[y])
            if v > worst:
                worst, who = v, f"{x}~{y}(축 {th:.0f}도)"
    m = movers(0.0)
    low = [hit((m["축과 원판"] if "앞" in nm else m["뒤쪽 축 토막"]).translate((0.0, -0.3, 0.0)), m[nm]) for nm in WHEELS]
    return worst, who, len(ths), min(low)


@lru_cache(None)
def room_gaps(e=0.0):
    """스쳐 지나가는(늘 닿아 있지 않은) 짝의 옆 틈: 평면 윤곽 사이 거리의 최소. e: 모든 부품이 둘레로 통통한 양(축과 바퀴는 그때 실제로 내려앉는 자리)"""
    c, at = places(e)
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    d, sh, L_, R_ = circ(RD + e, c, 256), circ(RS + e, c), circ(RW + e, at["앞 왼쪽 바퀴"], 256), circ(RW + e, at["앞 오른쪽 바퀴"], 256)
    posts, top, hook = fat(unary_union([circ(PS, q) for q in POSTS])), fat(block_plan()), {q: fat(half_plan(q)) for q in (1, -1)}
    return {"받침 바퀴와 받침 토막": min(L_.distance(hook[1]), R_.distance(hook[-1]), *(g.distance(top) for g in (L_, R_))), "받침 바퀴와 옆 바퀴의 턱": min(L_.distance(circ(SKT[1] + e, at["앞 오른쪽 바퀴"])), R_.distance(circ(SKT[1] + e, at["앞 왼쪽 바퀴"]))),
            "받침 바퀴와 발": min(g.distance(fat(feet_plan())) for g in (L_, R_)), "받침 바퀴와 앞 틀의 기둥": min(g.distance(posts) for g in (L_, R_)), "받침 바퀴와 바닥판": min(g.bounds[1] for g in (L_, R_)) - K.BASE_TOP,
            "원판과 받침 턱": d.distance(fat(pad_plan().union(feet_plan()))), "원판과 꼬치": min(d.distance(circ(SKR, K.hole(h))) for h in H_B), "축과 막는 턱(받침 토막)": min(sh.distance(g) for g in hook.values()), "축과 가운데 틀판의 구멍": sh.distance(fat(mid_plan().difference(bore(GG))))}


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def tilt_gaps():
    """바퀴를 제 꼬치와 앞뒤 턱에 닿을 때까지 여덟 방향으로 기울였을 때(앞뒤 놀음의 세 자리에서) (다른 것과의 가장 가까운 거리, 짝, 가장 크게 기운 각, 바퀴마다 테가 앞뒤로 움직이는 양의 최대, 옆 바퀴도 함께 기울 때 두 바퀴 사이의 틈)"""
    st, m0, best, big_t, mv = statics(), movers(0.0), (9e9, ""), 0.0, {}
    pair = {}
    for nm in WHEELS:
        c, z0 = seat_of(AXW[nm]), Z_WHEEL[nm][0]
        rear = "뒤" in nm
        own = [st["바퀴 꼬치 " + (H_X[0] if "왼쪽" in nm else H_X[1])], st["가운데 틀판"], st["뒤판"] if rear else st["앞 틀"]]
        oth = {k: v for k, v in {**st, **m0}.items() if k not in (nm, "바닥판") and not any(v is o for o in own) and (rear == ("뒤" in k) or k in ("축과 원판",)) and k not in ("뒤판",)}
        for dz, az in itertools.product((-PLAY / 2 + 0.01, 0.0, PLAY / 2 - 0.01), range(0, 360, 45)):
            w = lambda t: tilt_solid(m0[nm], t, az, (*c, z0 + HL / 2)).translate((0.0, 0.0, dz))      # noqa: E731,B023
            lo, hi = 0.0, 3.0
            for _ in range(9):
                t = (lo + hi) / 2
                lo, hi = (t, hi) if sum(hit(w(t), o) for o in own) < 0.02 else (lo, t)
            big_t, b = max(big_t, lo), w(lo).bounding_box()
            mv[nm] = max(mv.get(nm, 0.0), z0 - b[2], b[5] - z0 - HL)
            for k, o in oth.items():
                if k in SHAFT and not (k == "축과 원판" and rear):
                    continue                                                  # 축은 테에 늘 얹혀 있음
                g = float(w(lo).min_gap(o.trim_by_plane((0.0, 0.0, -1.0), -(ZD0 + DT)) if k == "축과 원판" else o, 2.0))      # 2 mm 넘게 떨어지면 2 로 봄(더 엄함)
                if "바퀴" in k and k in WHEELS:
                    pair[nm] = min(pair.get(nm, 9e9), g)
                elif g < best[0]:
                    best = (g, f"{nm}~{k}")
    both = min(v - mv[k.replace("왼쪽", "X").replace("오른쪽", "왼쪽").replace("X", "오른쪽")] for k, v in pair.items())
    return best, big_t, mv, both


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=4.0):
    """d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피"""
    mv = lambda z: m.translate(tuple(z * x for x in d))                       # noqa: E731
    for z in np.arange(0.0, zmax, 0.05):
        if sum(hit(mv(z), o) for o in others) > 1e-3:
            return float(z), sum(hit(mv(z + 0.4), o) for o in others)
    return zmax, 0.0


@lru_cache(None)
def keep_report():
    """앞으로 당기거나 축을 들 때 부품마다 (처음 닿는 거리, 0.4 더 갔을 때 막힌 부피)"""
    st, m = statics(), movers(20.0)
    out = {nm: _first(m[nm], [st["앞 틀" if "앞" in nm else "가운데 틀판"]]) for nm in WHEELS}
    lk = st["앞 틀"] + st["틀 빗장 1"] + st["틀 빗장 2"] + st["틀 빗장 3"] + st["틀 빗장 4"]
    out["앞 틀(빗장 꼬치가 막음)"] = _first(lk, [st["가운데 틀판"]])
    out["앞 받침 토막"] = _first(st["앞 받침 토막 2"], [st["앞 틀"]])
    sh = m["축과 원판"] + m["뒤쪽 축 토막"]
    out["축을 앞으로"] = _first(sh, [st["가운데 틀판"], st["앞 틀"]])
    out["축을 뒤로"] = _first(sh, [st["뒤판"]], (0.0, 0.0, -1.0))
    for nm, bl, z0, z1 in (("축의 뒤쪽", "뒤 받침 토막", 0.0, SL), ("축의 앞쪽", "앞 받침 토막", ZT2, ZP1)):
        for wn, a in (("위로", 90.0), ("왼쪽 위로", 135.0), ("오른쪽 위로", 45.0), ("왼쪽으로", 180.0), ("오른쪽으로", 0.0)):
            u = pol(1.0, a)
            part = sh.trim_by_plane((0.0, 0.0, 1.0), z0).trim_by_plane((0.0, 0.0, -1.0), -z1)
            out[nm + "을 " + wn] = _first(part, [st[bl + " 1"], st[bl + " 2"], *(m[k] for k in WHEELS if k[0] == bl[0])], (*u, 0.0))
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
def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, mv, out = statics(), movers(0.0), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    slide = lambda m, oth, d, L_, h: max(most(m.translate(tuple(t * x for x in d)), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur, fw = [st["뒤판"], st["바닥판"]], (0.0, 0.0, 1.0)
    todo = [(f"바퀴 꼬치 {h}", st[f"바퀴 꼬치 {h}"], fw, 50.0) for h in H_X] + [(f"받침 꼬치 {h}", st[f"받침 꼬치 {h}"], fw, 40.0) for h in H_L]
    todo += [("뒤 오른쪽 바퀴", mv["뒤 오른쪽 바퀴"], fw, 45.0), ("뒤 받침 토막 1", st["뒤 받침 토막 1"], fw, 45.0), ("뒤 왼쪽 바퀴", mv["뒤 왼쪽 바퀴"], fw, 45.0), ("뒤 받침 토막 2", st["뒤 받침 토막 2"], fw, 45.0), ("축과 원판", mv["축과 원판"] + mv["뒤쪽 축 토막"], fw, 45.0), ("가운데 틀판", st["가운데 틀판"], fw, 45.0)]
    todo += [(f"받침 꼬치 {h}", st[f"받침 꼬치 {h}"], fw, 40.0) for h in H_F]
    todo += [("앞 왼쪽 바퀴", mv["앞 왼쪽 바퀴"], fw, 40.0), ("앞 받침 토막 1", st["앞 받침 토막 1"], fw, 40.0), ("앞 오른쪽 바퀴", mv["앞 오른쪽 바퀴"], fw, 40.0), ("앞 받침 토막 2", st["앞 받침 토막 2"], fw, 40.0), ("앞 틀", st["앞 틀"], fw, 40.0)]
    todo += [(f"틀 빗장 {i + 1}", st[f"틀 빗장 {i + 1}"], (-1.0 if c[0] < 0 else 1.0, 0.0, 0.0), 40.0) for i, c in enumerate(POSTS)]
    for nm, m, d, L_ in todo:
        out.append((nm, slide(m, cur, d, L_, 1.0)))
        cur.append(m)
    out.append(("축 토막을 원판에", slide(mv["뒤쪽 축 토막"], [mv["축과 원판"]], (0.0, 0.0, -1.0), 20.0, 0.5)))
    return out


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때 안 가린 몫: (축과 앞 바퀴 테가 맞닿은 두 자리 둘레 5 mm 원의 작은 쪽, 앞 바퀴 둘의 앞면, 앞 바퀴마다 세는 구멍이 한 바퀴 도는 동안의 평균의 작은 쪽)"""
    top = front_plan().union(grill_plan())
    z = [Point(*(np.array(S) + RS * (np.array(c) - np.array(S)) / math.dist(c, S))).buffer(5.0) for c in (AXL, AXR)]
    a = min(1 - top.union(half_plan(s)).intersection(q).area / q.area for q, s in zip(z, (-1, 1)))      # 왼쪽은 맨 앞 토막의 갈고리까지, 오른쪽은 앞에 갈고리가 없지만 똑같이 봄
    w = circ(RW, AXL).union(circ(RW, AXR))
    c = min(np.mean([1 - top.union(circ(RW, AXR) if s < 0 else Point(0, -999)).intersection(q).area / q.area for q in (circ(SLOTW / 2, pol(43.0, 5.0 * k, ax), 24) for k in range(72))]) for s, ax in ((-1, AXL), (1, AXR)))
    return a, 1 - top.intersection(w).area / w.area, float(c)


# ═════════════════ 출력 부품 ═════════════════
block_make = lru_cache(None)(lambda: _flat(block_local()))
mid_make = lru_cache(None)(lambda: _flat(mid_asm().rotate((180.0, 0.0, 0.0))))
front_make = lru_cache(None)(lambda: _flat(front_asm().rotate((180.0, 0.0, 0.0))))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
shaft_make = lru_cache(None)(lambda: _flat(shaft_local()))
stub_make = lru_cache(None)(lambda: _flat(stub_local()))

PARTS = [
    dict(file="250-wheel.stl", label="받침 바퀴(네 개가 똑같아요)", count=4, make=wheel_make, pose="납작한 면을 바닥에 놓고 둥근 턱이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="250-shaft.stl", label="축과 원판(한 몸)", count=1, make=shaft_make, pose="원판의 매끈한 면을 바닥에 놓고 축이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="250-stub.stl", label="뒤쪽 축 토막", count=1, make=stub_make, pose="한쪽 옆이 납작하게 깎인 끝이 위로 가게 세워 뽑아요(서포트 없이)"),
    dict(file="250-block.stl", label="받침 토막(네 장이 똑같아요)", count=4, make=block_make, pose="넓은 면을 바닥에 눕혀 뽑아요(서포트 없이)"),
    dict(file="250-mid.stl", label="가운데 틀판", count=1, make=mid_make, pose="납작한 앞면을 바닥에 놓고 발이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="250-front.stl", label="앞 틀(기둥 네 개가 한 몸)", count=1, make=front_make, pose="납작한 앞면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_X, count=2, use="바퀴 축 꼬치(받침 바퀴 네 개가 둘씩 돌아요)", at=list(H_X)),
    dict(len=SK_L, count=len(H_L), use="받침 토막 꼬치(받침 토막 네 장과 가운데 틀판을 뒤판에 붙들어요)", at=list(H_L)),
    dict(len=SK_F, count=len(H_F), use="발 꼬치(가운데 틀판의 발을 뒤판에 붙들어요)", at=list(H_F)),
    dict(len=SK_Q, count=len(POSTS), use="빗장 꼬치(앞 틀의 기둥을 가로질러 앞 틀이 못 빠지게 막아요)", at=["앞 틀 기둥"] * len(POSTS)),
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
TURNS, TIMES = 8, 5                                   # 바퀴가 한 바퀴 도는 동안 축이 도는 바퀴 수, 바퀴를 붙잡을 때보다 오래 도는 배(검사에서 셈)

GUIDE = dict(
    principle="축을 구멍에 꽂으면 축이 돌 때 구멍 벽에 쓸려요. 쓸리면 돌기를 막는 힘이 생겨요. 이 힘을 마찰이라고 해요. "
              "여기서는 축을 구멍에 꽂지 않았어요. 큰 바퀴 두 개의 테가 만나는 골짜기 위에 얹었어요. 테는 바퀴의 둥근 바깥 둘레예요. 이런 자리가 뒤쪽과 앞쪽에 하나씩 있어서 받침 바퀴가 모두 네 개예요. "
              "축이 돌면 받침 바퀴가 맞닿은 데서 미끄러지지 않고 따라 굴러요. 축은 가늘고 바퀴는 커요. "
              f"그래서 축이 {TURNS}바퀴쯤 돌 때 바퀴는 한 바퀴만 천천히 돌아요. 도는 쪽은 서로 반대예요. "
              "쓸리는 데는 바퀴 가운데의 작은 구멍뿐이에요. 거기는 가늘고 아주 천천히 돌아서 마찰이 하는 방해가 작아요. 그래서 축이 가볍게 오래 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"{SK_X} mm 꼬치 2개를 {', '.join(H_X)} 구멍에 하나씩 꽂아요. {SK_L} mm 꼬치 {len(H_L)}개를 {', '.join(H_L)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요. 뒤판을 책상에 눕혀요. 뒤로 나온 꼬치 끝이 눌리지 않게 뒤판 양쪽 밑에 얇은 책을 받쳐요.",
        "받침 바퀴 하나를 납작한 면이 뒤판 쪽을 보게 오른쪽 꼬치에 끼워요. 받침 토막 한 장을 아래로 내려온 갈고리가 왼쪽에 오게 위쪽 꼬치 네 개에 끼워요. 다른 바퀴를 납작한 면이 앞을 보게 왼쪽 꼬치에 끼워요. 받침 토막 한 장을 더, 이번에는 뒤집어서 갈고리가 오른쪽에 오게 끼워요. 두 바퀴가 겹쳐 보이지만 서로 닿지 않아요. 손으로 돌려서 가볍게 도는지 봐요.",
        "뒤쪽 축 토막에서 한쪽 옆이 납작하게 깎인 끝을 원판의 구멍에 끝까지 넣어요. 납작한 쪽을 구멍의 납작한 쪽에 맞춰야 들어가요. 빡빡하면 사포로 조금 다듬어요. 축 토막이 뒤로 가게 들고 두 바퀴와 받침 토막 사이의 골짜기에 넣어요.",
        f"가운데 틀판을 발이 뒤로 가게 들고 꼬치 여섯 개와 축에 끼워요. {SK_F} mm 꼬치 {len(H_F)}개를 {', '.join(H_F)} 구멍에 하나씩 꽂아요. 모두 뒤판 뒤로 2 mm 나오게 밀어요.",
        "앞쪽도 같은 차례로 끼워요. 이번에는 왼쪽 바퀴가 먼저예요. 납작한 면이 뒤를 보게 왼쪽 꼬치에 끼워요. 받침 토막 한 장을 갈고리가 오른쪽에 오게 끼워요. 다른 바퀴를 납작한 면이 앞을 보게 오른쪽 꼬치에 끼워요. 마지막 받침 토막은 갈고리가 왼쪽에 오게 끼워요. 갈고리가 바퀴에 걸리면 뒤집어 끼워요.",
        f"앞 틀의 기둥 네 개를 가운데 틀판의 큰 구멍 네 개에 끝까지 넣어요. 기둥 끝이 가운데 틀판 뒤로 나와요. {SK_Q} mm 꼬치 {len(POSTS)}개를 기둥 끝의 가로 구멍에 왼쪽과 오른쪽 바깥에서 하나씩 밀어 넣어요. 양쪽으로 똑같이 나오게 해요. 이 꼬치가 앞 틀을 잠가요.",
        "뒤판을 다시 세워요. 위로 나온 원판의 테를 손가락으로 살짝 튕겨요. 축이 돌면 앞 바퀴의 작은 구멍 두 개가 거꾸로 천천히 돌아요. "
        f"이번에는 친구가 양쪽에서 받침 바퀴 네 개를 모두 붙잡고 같은 세기로 튕겨 보세요. 축이 테 위에서 미끄러져서 금방 멈춰요. 바퀴가 구를 때는 {TIMES}배쯤 오래 돌아요. 축과 바퀴가 조금 비뚤어져 있으면 두세 배쯤이에요. 1초에 두 바퀴보다 빠르게 돌리지 않아요. 도는 원판과 바퀴 옆 틈에는 손가락을 넣지 않아요.",
    ],
    ask=["원판의 작은 구멍을 보면서 세어 보세요. 받침 바퀴가 한 바퀴 돌 때 축은 몇 바퀴 도나요?",
         "받침 바퀴를 더 크게 만들면 바퀴는 더 빨리 돌까요, 더 천천히 돌까요? 축은 더 가볍게 돌까요?"],
    simplify=[
        f"크기는 모델(책의 기계를 본뜬 3D 설계)의 {BIG:.2f}배예요. 받침 바퀴, 축, 원판의 굵기 비율은 모델 그대로예요. 그래서 바퀴가 도는 빠르기의 비율도 같아요.",
        f"두 바퀴 축 사이는 {AXR[0] - AXL[0]:.0f} mm예요. 모델의 비율대로면 {2 * WX0 * BIG:.0f} mm쯤이에요. 뒤판 구멍에 맞추려고 조금 좁혔어요.",
        "모델에는 틀판이 세 장 있어요. 여기서는 맨 뒤 틀판을 뒤판이 대신해요. 앞 틀은 축 앞을 살창(가는 살을 세운 창)으로 막았어요. 축과 바퀴 사이로 손가락이 들어가지 않게 하려는 거예요.",
        "모델의 축은 제 무게로 얹혀 있기만 해요. 여기서는 축 위에 받침 토막을 두었어요. 토막의 갈고리는 축 옆으로 손가락이 들어가지 않게 막아요. 축을 위로 당겨도 골짜기에서 빠지지 않아요. 받침 토막은 평소에 축에 닿지 않아요.",
        "모델에서는 축이 저절로 돌아요. 여기서는 원판의 테를 손으로 튕겨서 돌려요. 원판은 무거울수록 오래 돌아서 두껍게 했어요.",
        "모델의 바퀴에는 살이 네 개 있어요. 여기서는 손가락이 살 사이에 끼지 않게 좁은 창만 냈어요. 노란 살 대신 작은 구멍 두 개로 바퀴가 도는 것을 알아봐요.",
        "모델의 축에 있는 고리 두 개는 뺐어요. 뒤판과 앞 틀의 살창이 축이 앞뒤로 빠지는 것을 막아요. 축은 뒤쪽 토막을 따로 뽑아서 원판에 꽂아요. 그래야 서포트 없이 뽑을 수 있어요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. 바퀴 테와 축에 붙은 실밥은 깨끗이 떼요. 실밥이 있으면 덜컹거려요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
WAYS = 5


def pinch_job(i, e):
    return pinch_one(i, e, 1.0 if i == 0 else 2.0)


def pinch_fine(e):
    """가장 센 자리가 걸음에 안 매이는가: 축을 돌려 바퀴가 구르는 길을 걸음 반(0.5도)으로, 둘레 점도 두 배로 촘촘히(테와 원판은 둥그니 다른 길의 짝도 여기 다 있음)"""
    return [pinch_one(0, e, 0.5, 0.25)]


def roll_all():
    return {s: (roll_state(s), roll_need(s), fast_hold(s), {m: drag(m, s) for m in MUS}, {m: drag(m, s, 1.0) for m in MUS}, {m: (coast(m, False, s), coast(m, True, s), coast(m, False, s, 1e-4)[1], coast(m, False, s, skew=1.0)[1]) for m in MUS}, shaft_mass(s), {m: drag(m, s, 0.0, 1.0) for m in MUS}) for s in (False, True)}


def grab_all():
    G = grab(HOLD)
    off = max(math.hypot(q[4][0] + z * q[4][4], q[4][1] - z * q[4][3]) for q in G for z in (ZEND, ZFR))
    push = max(total(v) for q in grab(HAND) for k, v in q[3].items() if k in WHEELS)
    return off, max(abs(q[4][2]) for q in G), push, len(G)


JOBS = ("(stress_rows(), pulls()[1], anchor_pull())", "pinch_fine(0.0)", "pinch_fine(-0.3)", *(f"pinch_job(0, {e})" for e in (0.0, 0.3, -0.3)), *(f"pinch_nudge({e})" for e in (0.0, 0.3, -0.3)), *(f"shaft_ball({e})" for e in (-0.3, 0.0, 0.3)), "tilt_gaps()", "assembly_path()", "over()", *(f"[pinch_job(i, {e}) for i in range(1, WAYS)]" for e in (0.0, 0.3, -0.3)), "locks()", "roll_all()", "keep_report()", "grab_all()", "walls()", "seen()")      # 오래 걸리는 것부터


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
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t))                 # noqa: E731
    neg = lambda t: re.sub(r"(?<![\d.])-(?=\d)", "빼기 ", t)                   # noqa: E731
    x0, x1, y0, y1, z1 = extent()
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 틀이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BASE_TOP and z1 <= 60.0,
        neg(f"꼬치 {'·'.join(H_B)}. 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g}), 앞 끝 {z1:.1f} mm").replace("~-", "~빼기 "))
    rw, rs, rd, dx, cd, deep = made()
    ratio, err = rs / rw, [(RS + a) / (RW + b) for a in (-0.3, 0.3) for b in (-0.3, 0.3)]
    add("원본과 같은 비율과 움직임: 네 바퀴가 축에 닿아 거꾸로, 축 한 바퀴에 0.121 바퀴", abs(ratio - RATIO0) < 0.0005 and abs(rd / rw - RP0 / RW0) < 0.002 and all(-0.02 < v < 0.02 for v in deep.values()) and round(1 / ratio) == TURNS and all(abs(1 / v - TURNS) < 0.75 for v in err),
        f"만든 입체를 잘라 잰 테 반지름 {rw:.2f}, 축 {rs:.3f}, 원판 {rd:.2f}(원본의 {BIG:.3f}배). 비율 {ratio:.4f}(원본 {RATIO0}). 바퀴 한 바퀴에 축 {1 / ratio:.2f}바퀴(둘레가 0.3 크거나 작게 뽑혀도 {min(1 / v for v in err):.1f}~{max(1 / v for v in err):.1f}). 두 바퀴 축 사이 {dx:.1f}, 축이 네 테에 닿은 자리의 틈은 많아야 {max(abs(v) for v in deep.values()):.3f} mm")
    Q = J["roll_all()"]
    need = max(v for s in Q for v in Q[s][1].values())
    lo = min(v[0] for s in Q for v in Q[s][0].values())
    add("축이 돌면 네 바퀴가 미끄러지지 않고 따라 구름: 마찰 0.2~0.77, 구멍은 0.77 인데 테는 0.2 여도", need * 0.77 < 0.2 and lo > 0.02,
        f"손을 놓고 돌 때 축이 바퀴를 누르는 힘은 네 바퀴 모두 {lo:.3f} 뉴턴 이상(가장 작은 바퀴). 구르는 데 드는 테의 마찰은 구멍 마찰의 {need:.3f}배 이상이면 됨(0.2 를 0.77 로 나누면 {0.2 / 0.77:.3f}). 바퀴 무게까지, 속을 15퍼센트 채울 때와 꽉 채울 때")
    pl, hd = min(Q[s][3][m][2] / Q[s][3][m][0] for s in Q for m in MUS), min(Q[s][3][m][1] / Q[s][3][m][0] for s in Q for m in MUS)
    ld = min(Q[s][4][m][2] / Q[s][4][m][0] for s in Q for m in MUS)
    add("축을 돌리는 힘이 그냥 구멍에 꽂은 때의 3분의 1 아래(같은 무게, 같은 마찰)", pl > 3.0 and hd > 3.0,
        f"그냥 구멍의 {pl:.1f}분의 1, 바퀴를 모두 붙잡았을 때의 {hd:.1f}분의 1. 축을 1 뉴턴으로 더 누르면 그냥 구멍의 {ld:.1f}분의 1. 마찰 0.3 일 때 원판 테에서 " + ", ".join(f"{n} {Q[False][3][0.3][i] / RD * 1000:.1f}" for i, n in enumerate(("구를 때", "바퀴를 붙잡을 때", "그냥 구멍"))) + " 밀리뉴턴"
        + f". 축과 바퀴가 비뚤어져 네 테가 모두 한쪽으로 축을 밀어 축 끝이 뒤판에 쓸리는 가장 나쁜 때에는 그냥 구멍의 {min(Q[s][7][0.2][2] / Q[s][7][0.2][0] for s in Q):.1f}분의 1(마찰 0.2), {min(Q[s][7][0.5][2] / Q[s][7][0.5][0] for s in Q):.1f}분의 1(마찰 0.5)")
    co = {(s, m): (v[0][1] / v[1][1], v[0], v[1]) for s in Q for m, v in Q[s][5].items()}
    sk_, half = [Q[s][5][m][3] / Q[s][5][m][1][1] for s in Q for m in (0.2, 0.3, 0.5)], max(abs(Q[s][5][m][2] / Q[s][5][m][0][1] - 1) for s in Q for m in MUS)
    add(f"튕기면 바퀴가 구를 때가 붙잡을 때보다 {TIMES}배쯤 오래 돎(시간 흉내, 학생 글과 같음)", all(TIMES - 0.5 <= v[0] <= TIMES + 1.5 for v in co.values()) and 1.5 <= min(sk_) and max(sk_) <= 3.5 and half < 0.01 and f"{TIMES}배쯤 오래" in GUIDE["steps"][7] and min(v[1][1] for v in co.values()) > 0.5,
        "1초에 두 바퀴로 튕긴 뒤 돈 바퀴 수(구를 때·붙잡을 때): " + ", ".join(f"마찰 {m:g} 에서 {v[1][1]:.1f}·{v[2][1]:.1f}" for (s, m), v in co.items() if not s) + f". 비는 {min(v[0] for v in co.values()):.1f}~{max(v[0] for v in co.values()):.1f}배(축과 바퀴가 비뚤어져 축 끝이 뒤판에 가장 세게 쓸리면 마찰 0.2~0.5 에서 {min(sk_):.1f}~{max(sk_):.1f}배). 시간 걸음을 반으로 줄여도 {100 * half:.2f}퍼센트 안에서 같음. 멈춰 있던 바퀴가 따라 구르기까지 미끄러지는 시간은 많아야 {max(v[1][3] for v in co.values()):.2f}초")
    fh = min(v for s in Q for v in Q[s][2].values())
    add("1초에 두 바퀴 돌려도 축이 바퀴에서 안 뜸", fh > 0.0, f"치우친 무게가 당기는 힘까지 넣어도 네 바퀴를 누르는 힘이 {fh:.3f} 뉴턴 이상")
    off, ax_, push, ng = J["grab_all()"]
    add("축이 안 빠지고 안 들림: 원판 테를 한 손 50 뉴턴으로 밀고 당기고 들어도(26방향, 열두 자리)", off <= GG + GUP + 0.15 and ax_ <= 0.45 and push <= TRAC * HAND,
        f"{ng}가지에서 축이 골짜기에서 벗어나는 거리 {off:.2f} mm(받침 토막의 턱에서 멈춤, 처음 틈 {GG + GUP:g}), 앞뒤 {ax_:.2f} mm. 놓으면 골짜기로 다시 내려앉음. 손 10 뉴턴이면 한 바퀴를 누르는 힘은 {push:.1f} 뉴턴(끼임 셈에 쓴 {TRAC * HAND:g} 보다 작음)")
    kp = J["keep_report()"]
    add("모양이 막음(입체를 0.05 mm 씩 움직여 봄): 앞으로 1 mm, 축을 들 때 2.5 mm 안에서 막힘", all(v[1] > 0.3 and v[0] <= (2.5 if "축의" in k else 1.0) for k, v in kp.items()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{q:.1f} 세제곱 mm" for k, (p, q) in kp.items()))
    vo, wo, no, low = J["over()"]
    add("실제 입체끼리 겹침 0(바퀴가 한 바퀴 돌 때까지), 축이 네 테에 실제로 닿음", vo <= TOL_V and low > 0.05, f"{no}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 축만 0.3 mm 내려 보면 네 바퀴와 저마다 {low:.2f} 세제곱 mm 넘게 겹침(얹혀 있다는 뜻)")
    rm = room_gaps()
    rb = room_gaps(0.3)
    add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음). 그때 축이 높이 앉는 자리에서도 0.15 넘게 남음", min(rm.values()) > 0.6 and min(rb.values()) > 0.15, ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + f" mm. 0.3 크면 축이 {rest(0.3)[0][1] - S[1]:.2f} mm 높이 앉고, 그때는 " + ", ".join(f"{k} {v:.2f}" for k, v in rb.items() if v < 1.0) + " mm")
    (tg, who), bt, mv_, both = J["tilt_gaps()"]
    add("바퀴가 틈만큼 기울어도 이웃에 안 닿음(0.2 넘음)", tg > 0.2 and both > 0.2, f"꼬치와 앞뒤 턱에 닿을 때까지 여덟 방향으로 기울이면 많아야 {bt:.2f}도. 가장 가까운 짝 {who} {tg:.2f} mm, 겹쳐 놓인 두 바퀴가 서로 반대로 기울어도 {both:.2f} mm")
    lk = J["locks()"]
    add(f"원판이 안 잠김: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(원판 테를 비스듬히 밀어도)", min(v[0] for v in lk.values()) >= LOCK_NEED, ", ".join(f"{k} {v[0]:.2f}" for k, v in lk.items()) + ". 축이 받침 토막의 턱에 닿은 데는 같은 마찰로 미끄러짐. 원판 둘레 10도마다 두 쪽으로, 윤곽이 0.3 크거나 작을 때까지의 최솟값")
    hn = {m: max(hand_need(m, v[1], v[2]) for v in lk.values()) for m in (0.0, 0.2, 0.3, 0.5)}
    add("손 힘: 원판 테에 1 뉴턴 짐을 달고 마찰 0.5 여도 6.67 뉴턴 아래(10 뉴턴의 1.5배 여유), 15도 비스듬히 밀어도", max(hn.values()) <= 6.67, ", ".join(f"마찰 {m:g} 에서 {v:.2f}" for m, v in hn.items()) + " 뉴턴")
    sr, post, ap = J["(stress_rows(), pulls()[1], anchor_pull())"]
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        "원판 테를 26방향으로, 네 바퀴의 테를 15도마다 앞으로 당길 때. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    add(f"뒤판 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()) + f". 앞 틀은 기둥을 가로지른 빗장 꼬치가 붙듦(기둥 하나에 {post:.0f} 뉴턴까지)")
    pn = {e: [J[f"pinch_job(0, {e})"], *J[f"[pinch_job(i, {e}) for i in range(1, WAYS)]"]] for e in (0.0, 0.3, -0.3)}
    pf, pd_, bl = {e: J[f"pinch_fine({e})"] for e in (0.0, -0.3)}, {e: J[f"pinch_nudge({e})"] for e in pn}, {e: J[f"shaft_ball({e})"] for e in pn}
    top = lambda qs, w: max(((v, k, q[0]) for q in qs for k, v in q[1][w].items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴({t[2]}, 벌어진 각 {t[0][1]:.0f}도)"      # noqa: E731
    own, nms = {}, {0.0: "제 크기", 0.3: "0.3 mm 클 때", -0.3: "0.3 mm 작을 때"}
    for q in itertools.chain(*pn.values(), *pf.values()):
        for w, d in enumerate(q[2]):
            for k, v in d.items():
                k = (w, *(re.sub("^(앞|뒤) (왼쪽|오른쪽) ", "", re.sub("^(앞|뒤) 받침 토막 .", "받침 토막", t)) for t in k))
                own[k] = max(own.get(k, 0.0), v)
    shut = max(v[0] for v in bl.values()) <= BALL_MAX
    every = [v[0] for q in itertools.chain(*pn.values(), *pf.values(), *pd_.values()) for d in q[1] for v in d.values()] + ([] if shut else list(own.values()))
    add(f"손가락 끼임(공통 셈, 점마다): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래. 부품이 둘레로 0.3 mm 크거나 작아 축과 바퀴가 다른 자리에 앉아도, 축과 바퀴가 놀음 끝까지 밀려도", max(every) < PINCH_LIM,
        "가장 센 것, 지름 16: " + "; ".join(f"{n} {say(top(pn[e], 0))}, 놀음 끝에서 {say(top(pd_[e], 0))}" for e, n in nms.items()) + ". 가는 손가락: " + "; ".join(f"{n} {say(top(pn[e], 1))}, 놀음 끝에서 {say(top(pd_[e], 1))}" for e, n in nms.items())
        + f". 길 {WAYS}가지(바퀴가 구르며 축을 한 바퀴 넘게 돌림, 바퀴를 붙잡고 축을 돌림, 왼쪽이나 오른쪽 바퀴 하나를 손으로 돌림(앞뒤 바퀴는 앞에서 보아 같은 자리), 왼쪽과 오른쪽 바퀴를 거꾸로 돌림)를 두 쪽으로 1도마다(놀음 끝에서는 4도). 걸음과 둘레 점을 반으로 줄이면 가장 센 것 {max(v[0] for q in itertools.chain(*pf.values()) for d in q[1] for v in d.values()):.1f}. 놀음 끝: 축을 {NUDGE}자리로 반과 끝까지(제 크기 {bl[0.0][2]:.2f}, 0.3 작으면 {bl[-0.3][2]:.2f} mm) 들고 바퀴도 제 꼬치에서 여덟 쪽으로 끝까지 밂. "
        + f"손은 공통 셈의 10 뉴턴, 축이 마찰로 바퀴를 끄는 힘은 {TRAC * HAND:g} 뉴턴까지로 봄(손 10 뉴턴이 축을 바퀴에 누르는 힘과 마찰로 정해짐. 마찰 1 이어도 이보다 작음). 다른 몸에 덮였다고도, 벌어진 각이 크다고도 뺀 자리 없음. "
        + ("축의 짝은 손가락이 닿을 데가 없어 뺌(아래 검사). 그 평면 셈 값: " if shut else "축의 짝도 셈에 넣음: ") + ", ".join(f"{'가는 손가락 ' if k[0] else ''}{k[1]}~{k[2]} {v:.1f}" for k, v in sorted(own.items())) + " 뉴턴까지")
    add(f"축에 손가락이 안 닿음: 축에 닿은 채 들어앉을 수 있는 가장 큰 공이 지름 {BALL_MAX:g} 아래(눌린 가는 손가락은 7.5, 눌린 손가락은 12)", shut,
        ", ".join(f"{n} {bl[e][0]:.2f}" for e, n in nms.items()) + " mm. 0.3 크거나 작은 것은 앞뒤 면까지 넣고, 축은 내려앉은 자리에서 놀음의 반과 끝까지 30도마다 들고 앞뒤로도 끝까지, 바퀴도 앞뒤와 옆으로 끝까지 밀림. 공이 거기까지 들어갈 길이 있는지는 안 봄(더 엄함)")
    sa, sw, sm = J["seen()"]
    add("요점이 앞에서 보임: 축과 바퀴가 맞닿은 자리, 앞 바퀴의 앞면, 도는 표시 저마다 50퍼센트 이상", min(sa, sw, sm) >= 0.5, f"앞에서 곧게 볼 때 맞닿은 자리 둘레 5 mm 원의 {100 * sa:.0f}퍼센트(살창 사이로), 앞 바퀴 앞면의 {100 * sw:.0f}퍼센트, 세는 구멍은 한 바퀴 평균 {100 * sm:.0f}퍼센트")
    pt = J["assembly_path()"]
    w = max(pt, key=lambda t: t[1])
    add("조립 순서대로 끼울 때 걸리는 데 없음", w[1] <= TOL_V, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w[1]:.4f} 세제곱 mm" + (f"({w[0]})" if w[1] > 1e-6 else ""))
    wl = J["walls()"]
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} " + (f"{wl[p['file']]:.2f}" if wl[p["file"]] < 90 else "3 넘음") for p in PARTS))
    end = SK_Q / 2 - PQ - PG
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 꼬치는 뒤로 2 mm, 빗장 꼬치가 기둥 밖으로 양쪽 2 mm 넘게 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and end >= 2.0 and SK_X + SK_BACK - ZP1 >= 4.0 and RINGS == {2: 0, 4: 0},
        f"{CUT_TXT}. 빗장 꼬치는 구멍 밖으로 양쪽 {end:.1f} mm, 바퀴 축 꼬치는 앞 틀에 {SK_X + SK_BACK - ZP1:.1f} mm 들어감. 멈춤 고리는 쓰지 않음")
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
    cut = sorted((int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(q)) for t_ in T[1:] for p, q in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    tally = sorted((L, sum(q for p, q in used if p == L)) for L in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == tally == sorted((q["len"], q["count"]) for q in SKEWERS) and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", " ".join(T)) == list(H_B)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"앞 왼쪽 바퀴": ("#93c5fd", "#1e40af"), "앞 오른쪽 바퀴": ("#a5f3fc", "#0e7490"), "뒤 왼쪽 바퀴": ("#93c5fd", "#1e40af"), "뒤 오른쪽 바퀴": ("#a5f3fc", "#0e7490"), "축과 원판": ("#fbbf24", "#92400e"), "뒤쪽 축 토막": ("#fcd34d", "#92400e"),
       "가운데 틀판": ("#e2e8f0", "#64748b"), "앞 틀": ("#fde3c4", "#b45309"), **{k: ("#bbf7d0", "#15803d") for k in Z_BLOCK}}
ORDER = ("뒤 오른쪽 바퀴", "뒤 받침 토막 1", "뒤 왼쪽 바퀴", "뒤 받침 토막 2", "뒤쪽 축 토막", "축과 원판", "가운데 틀판", "앞 왼쪽 바퀴", "앞 받침 토막 1", "앞 오른쪽 바퀴", "앞 받침 토막 2", "앞 틀")


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0))).simplify(0.03)


def coast_graph(f, x0, y0, w, h, curves, tmax, nmax):
    """튕긴 뒤 돈 바퀴 수의 그래프. curves: [(색, 굵기, [(초, 바퀴 수)])]"""
    def px_x(t):
        return x0 + w * t / tmax

    def px_y(n):
        return y0 + h - h * n / nmax

    shapes = []

    # 바깥 네모 테두리
    shapes.append(
        '<rect x="{:g}" y="{:g}" width="{:g}" height="{:g}" '
        'fill="none" stroke="#cbd5e1"/>'.format(x0, y0, w, h)
    )

    # 가로축(시간) 4등분: 세로 눈금선 + 아래 숫자
    for i in range(5):
        t = tmax * i / 4
        gx = px_x(t)
        shapes.append(
            '<line x1="{:.2f}" y1="{:g}" x2="{:.2f}" y2="{:g}" '
            'stroke="#e2e8f0"/>'.format(gx, y0, gx, y0 + h)
        )
        f.text(gx, y0 + h + 16, f"{round(t, 1):g}", "s", "middle", px=True)

    # 세로축(바퀴 수) 4등분: 가로 눈금선 + 왼쪽 숫자
    for j in range(5):
        n = nmax * j / 4
        gy = px_y(n)
        shapes.append(
            '<line x1="{:g}" y1="{:.2f}" x2="{:g}" y2="{:.2f}" '
            'stroke="#e2e8f0"/>'.format(x0, gy, x0 + w, gy)
        )
        f.text(x0 - 8, gy, f"{round(n, 1):g}", "s", "end", px=True)

    # 곡선: polyline (SVG y축은 아래로 증가하므로 위 반전)
    for color, thick, pts in curves:
        points = " ".join(
            "{:.2f},{:.2f}".format(px_x(t), px_y(n)) for t, n in pts
        )
        shapes.append(
            '<polyline points="{}" fill="none" stroke="{}" '
            'stroke-width="{}"/>'.format(points, color, thick)
        )

    f.raw("".join(shapes))

    # 축 제목
    f.text(x0 + w / 2, y0 + h + 34, "튕긴 뒤 지난 시간(초)", "s", "middle", px=True)
    f.text(x0, y0 - 8, "축이 돈 바퀴 수", "s", "start", px=True)


def zoom_contact(f, x, y, w, s):
    """축과 앞 바퀴 둘이 맞닿은 자리를 크게(앞 틀을 뺀 모습)와 도는 쪽"""
    f.raw(f"<clipPath id='zc'><rect x='{x}' y='{y}' width='{w}' height='{w}' rx='14'/></clipPath><rect x='{x}' y='{y}' width='{w}' height='{w}' rx='14' fill='#f8fafc'/><g clip-path='url(#zc)'>")
    f.at(x + w / 2 - S[0] * s, y + 0.42 * w + S[1] * s, s)
    m = movers(0.0)
    for k in ("앞 왼쪽 바퀴", "앞 받침 토막 1", "앞 오른쪽 바퀴", "앞 받침 토막 2"):
        f.path(front_proj(m[k]) if k in m else half_plan(Z_BLOCK[k][1]), *COL[k], 1.2, 0.85)
    f.path(circ(RS, S).difference(circ(B_IN, S)), *COL["축과 원판"], 1.2)
    f.raw(f"</g><rect x='{x}' y='{y}' width='{w}' height='{w}' rx='14' fill='none' stroke='#cbd5e1'/>")
    q = [tuple(np.array(S) + RS * (np.array(c) - np.array(S)) / math.dist(c, S)) for c in (AXL, AXR)]
    for p in q:
        f.path(Point(p).buffer(0.8), "#dc2626", "#7f1d1d", 0.8)
    f.text(x + w / 2, y + w + 18, "빨간 점: 축이 바퀴와 맞닿아 구르는 자리", "s", "middle", px=True)
    f.text(x + w / 2, y + w + 34, "초록: 받침 토막(평소에는 축에 안 닿음)", "s", "middle", px=True)


def draw_assembly():
    f = K.Fig(1400, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 노란 축이 바퀴 네 개의 테 위에 얹혀 있어요", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d = all_solids(70.0)
    sk = [k for k in d if "꼬치" in k or "빗장" in k]
    for k in (*ORDER[:7], *(q for q in sk if "바퀴" not in q), *ORDER[7:], *(q for q in sk if "바퀴" in q)):
        f.path(front_proj(d[k]), *COL.get(k, SKC), 0.9, 0.95)
    f.label(0.0, S[1] + RD - 3.0, -86, 169, "원판(여기를 튕겨요)", "end")
    f.label(-30.0, S[1] + 9.0, -86, 158, "살창", "end")
    f.label(-88.0, 80.0, -86, 104, "앞 왼쪽 바퀴", "end")
    f.label(88.0, 80.0, 85, 100, "앞 오른쪽 바퀴", "start")
    f.label(*POSTS[3], 85, 12, "앞 틀", "start")
    f.label(68.0, 153.0, 85, 160, "가운데 틀판", "start")
    f.label(K.hole("Q13")[0] - 14, K.hole("Q13")[1] + 2.0, 85, 148, "받침 토막", "start")
    f.label(*AXR, 85, 60, "바퀴 축 꼬치", "start")
    f.text(800, 86, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(850, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for k in (*sk, "앞 틀", "가운데 틀판", *Z_BLOCK, "뒤쪽 축 토막", "축과 원판", "뒤 왼쪽 바퀴", "뒤 오른쪽 바퀴", "앞 왼쪽 바퀴", "앞 오른쪽 바퀴"):
        f.path(side_proj(d[k]), *COL.get(k, SKC), 0.9, 0.75)
    f.label(ZD0 + 3, S[1] + RD - 2, 46, 168, "원판", "start")
    f.label(ZT1 - 2, 150, 48, 156, "앞 틀", "start")
    f.label(ZT2 + 6, 60, 48, 66, "앞 바퀴 둘", "start")
    f.label(5, 50, 48, 46, "뒤 바퀴 둘", "start")
    f.label(ZT2 - 2, 20, 48, 20, "가운데 틀판", "start")
    zoom_contact(f, 1090, 110, 270, 6.0)
    c = [coast(0.3, h) for h in (False, True)]
    coast_graph(f, 1120, 480, 220, 150, [("#1e40af", 2.4, [q for q in c[0][2]]), ("#dc2626", 2.4, [q for q in c[1][2]])], 4, 4)
    f.text(1100, 690, "파란 줄: 바퀴가 구를 때", "s", "start", px=True)
    f.text(1100, 708, "빨간 줄: 바퀴를 모두 붙잡을 때", "s", "start", px=True)
    f.text(1100, 726, "(1초에 두 바퀴로 튕겼을 때 셈한 것)", "s", "start", px=True)
    # 바퀴가 도는 모습 넷
    for i, th in enumerate((0.0, 360.0, 720.0)):
        x, w = 60 + 330 * i, 250
        f.raw(f"<clipPath id='ph{i}'><rect x='{x}' y='700' width='{w}' height='220' rx='14'/></clipPath><rect x='{x}' y='700' width='{w}' height='220' rx='14' fill='#f8fafc'/><g clip-path='url(#ph{i})'>")
        f.at(x + w / 2, 700 + 262, 1.35)
        m = movers(th + 90.0)
        for k in ("축과 원판", "앞 왼쪽 바퀴", "앞 오른쪽 바퀴"):
            f.path(front_proj(m[k]), *COL[k], 0.8, 0.9)
        f.path(circ(RS, S), *COL["축과 원판"], 0.8)
        f.raw(f"</g><rect x='{x}' y='700' width='{w}' height='220' rx='14' fill='none' stroke='#cbd5e1'/>")
        f.text(x + w / 2, 938, ("처음", "축이 한 바퀴 돈 뒤", "축이 두 바퀴 돈 뒤")[i], "s", "middle", px=True)
    K.notes(f, 975, ["● 작은 그림에서는 틀을 뺐어요. 바퀴의 작은 구멍 두 개를 보면 축이 한 바퀴 돌 때 바퀴가 조금씩만 거꾸로 도는 것을 알 수 있어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 1180)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=(), step=2.0):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, step):
            g.path(K.D.man_slice(m, float(z)).simplify(0.03), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 15 * i, tx, "s", "middle", px=True)

    show(front_make(), 340, 260, 2.6, "앞 틀", [f"기둥 지름 {2 * PS:g}(뒤쪽 {2 * PQ:g}), 살창의 틈 {GRILL:g}", f"두께 {TP:g}, 기둥까지 높이 {front_make().bounding_box()[5]:.1f}"], 4.0)
    show(mid_make(), 1000, 260, 2.6, "가운데 틀판", ["발이 위로 서게 뽑아요", f"판 두께 {ZT2 - ZB2:g}, 발까지 높이 {ZT2:.1f}"], 4.0)
    show(wheel_make(), 230, 790, 2.6, "받침 바퀴(4개)", [f"테의 반지름 {RW:g}, 구멍 지름 {K.TURN_D:.1f}", "납작한 면이 바닥에 가게 뽑아요"], 4.0)
    show(shaft_make(), 600, 760, 2.6, "축과 원판", [f"원판 반지름 {RD:.1f}, 축 반지름 {RS:.2f}"], 4.0)
    show(stub_make(), 850, 760, 2.6, "뒤쪽 축 토막", [f"반지름 {RS:.2f}, 길이 {stub_make().bounding_box()[5]:.1f}"], 4.0)
    show(block_make(), 1150, 760, 2.6, "받침 토막(4장)", [f"두께 {HT:g}"], 4.0)
    K.notes(g, 1120, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    d, T = {k: front_proj(m) for k, m in all_solids(90.0).items()}, GUIDE["steps"]
    pins = [d[f"틀 빗장 {i + 1}"] for i in range(len(POSTS))]
    rear = [d["뒤 오른쪽 바퀴"], d["뒤 받침 토막 1"], d["뒤 왼쪽 바퀴"], d["뒤 받침 토막 2"]]
    sh = [d["뒤쪽 축 토막"], d["축과 원판"]]
    fr = [d["앞 왼쪽 바퀴"], d["앞 받침 토막 1"], d["앞 오른쪽 바퀴"], d["앞 받침 토막 2"]]
    low = [*H_X, *H_L, *H_F]
    far = lambda c, s: (c[0] + 26.0 * s, c[1], c[0] + 13.0 * s, c[1]) if abs(c[0]) < 90 else (112.0 * s, c[1] + 13.0, 97.0 * s, c[1] + 13.0)         # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], sk=[*H_X, *H_L], stack=[("뒤판", K.BOARD_T, "board"), ("나중에 바퀴와 틀이 끼워질 자리", SK_X + SK_BACK, "gap")], stack_title="바퀴 축 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=rear, sk_old=[*H_X, *H_L]),
        dict(cap=T[3], new=sh, old=rear, sk_old=[*H_X, *H_L]),
        dict(cap=T[4], new=[d["가운데 틀판"]], old=rear + sh, sk=list(H_F), sk_old=[*H_X, *H_L]),
        dict(cap=T[5], new=fr, old=[*sh, d["가운데 틀판"]], sk_old=low),
        dict(cap=T[6], new=[d["앞 틀"], *pins], old=[*sh, d["가운데 틀판"], *fr], sk_old=low, arrows=[far(c, -1.0 if c[0] < 0 else 1.0) for c in POSTS]),
        dict(cap=T[7], old=[*sh, d["가운데 틀판"], *fr, d["앞 틀"]], sk_old=low, spin=[(S[0], S[1], 36, 60, 120), (*AXL, 48, 230, 190), (*AXR, 48, 350, 310)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(90.0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"250-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[sk(SK_X, h, st[f"바퀴 꼬치 {h}"]) for h in H_X] + [sk(SK_L, h, st[f"받침 꼬치 {h}"]) for h in H_L]),
        dict(text=T[2], add=[pr("wheel", mv["뒤 오른쪽 바퀴"]), pr("block", st["뒤 받침 토막 1"]), pr("wheel", mv["뒤 왼쪽 바퀴"]), pr("block", st["뒤 받침 토막 2"])]),
        dict(text=T[3], add=[pr("stub", mv["뒤쪽 축 토막"]), pr("shaft", mv["축과 원판"])]),
        dict(text=T[4], add=[pr("mid", st["가운데 틀판"]), *(sk(SK_F, h, st[f"받침 꼬치 {h}"]) for h in H_F)]),
        dict(text=T[5], add=[pr("wheel", mv["앞 왼쪽 바퀴"]), pr("block", st["앞 받침 토막 1"]), pr("wheel", mv["앞 오른쪽 바퀴"]), pr("block", st["앞 받침 토막 2"])]),
        dict(text=T[6], add=[pr("front", st["앞 틀"]), *(sk(SK_Q, "앞 틀 기둥", st[f"틀 빗장 {i + 1}"]) for i in range(len(POSTS)))]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
