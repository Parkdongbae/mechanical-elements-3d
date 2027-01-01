# 267 마찰 풀리(일방향 클러치) — 출력만으로 만들기(구멍판, 세운 뒤판 정면 그대로)
# 테(통)를 반시계로 돌리면 허브에 달린 편심 팔 넷의 끝이 테 안쪽에 쐐기처럼 끼어(이 없이 마찰로) 허브와 바늘이 함께 돌고,
# 시계로 돌리면 팔이 끌려 눕히며 미끄러져 바늘은 선다(허브는 고무줄 끌림이 붙잡음). 원본: src/mm507/models/m267.ts, 설계표 docs/mm507-sheets/267.md.
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 반시계가 +. 허브 좌표: 축이 원점.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 267
NAME = "마찰 풀리(한 방향 클러치)"
MODEL = "m267"
DEG = math.pi / 180
E_PLA = 3500.0                                          # PLA 굽힘 탄성(메가파스칼)

# ═════════════════ 자리 ═════════════════
H_O = "K8"                                              # 축 자리(받침대 가운데)
O = K.hole(H_O)                                         # (0, 90)
H_PEGS = ["F12", "P12", "F4", "P4", "K2", "K14"]               # 축 받침대를 뒤판에 꽂는 꼬치
PEG_R = 5.5
HOOK = (0.0, -44.0)                                     # 끌림 고무줄 걸이(축 기준)

# ═════════════════ 통(테)과 허브 ═════════════════
RI, RO = 56.0, 63.0                                     # 테 안, 바깥
POST_R = 8.0                                            # 축 기둥
BORE_D = 16.45                                          # 기둥 둘레를 도는 구멍
HEX = 21.0                                              # 축통의 육각(마주 보는 변)
J_R, WEB_D = 12.75, 26.0                                # 축통의 둥근 목, 통 뒷판의 구멍
Z_FL = 4.0                                              # 받침대 판 앞면
Z_BOSS = 9.3
Z_PU0, Z_PU1 = 4.2, 9.4                                 # 끌림 도르래
Z_WEB0, Z_WEB1 = 10.0, 12.4                             # 통 뒷판
Z_J0 = 9.7
Z_DISC0, Z_DISC1 = 14.0, 17.0                           # 허브 판
Z_A0, Z_A1 = 17.5, 23.5                                 # 편심 팔
LEAF_H = 3.2                                            # 스프링 살의 앞뒤 폭
Z_N0, Z_N1 = 25.0, 27.4                                 # 바늘
Z_HEXEND = 27.4
Z_LB = 27.7                                             # 덮개 가운데 통 뒤 끝
Z_L0, Z_L1 = 28.5, 33.5                                 # 덮개 살창
Z_CAP0, Z_CAP1 = 33.8, 45.0
Z_PIN = 38.4
Z_POST = 42.5
CAP_R, CAP_BORE = 13.0, 16.35
PIN_LEN = 25
SK_PEG = 15
TAB_R0, TAB_R1, Z_TAB = 58.5, 60.7, 24.5
TAB_A = (45.0, 135.0, 225.0, 315.0)
PU_R, PU_G = 21.2, 20.0                                 # 도르래 바깥, 홈 바닥
HOOK_R, HOOK_G = 10.4, 9.0
BANDS = 2                                               # 같은 홈에 나란히 거는 고무줄 수
BAND_D = 1.3

# ═════════════════ 쐐기 팔 ═════════════════
RP = 20.0                                               # 피벗 반지름
NOSE = 4.0                                              # 팔 끝 둥근 코
PHI0 = 7.5                                              # 쐐기 각(피벗과 닿는 점을 잇는 선이 반지름과 이루는 각)
MU_LO, MU_HI = 0.2, 0.4                                 # PLA 끼리 마찰(가정)
PIN_D, HOLE_D = 8.0, 8.45
PIN_TOP = 24.6
BOSS_R = 7.0
D0 = RI - NOSE                                          # 코 가운데 반지름


def _g0():
    lo, hi = 1.0, 40.0
    t = math.tan(PHI0 * DEG)
    for _ in range(60):
        m = (lo + hi) / 2
        if RP * math.sin(m * DEG) > t * (RI - RP * math.cos(m * DEG)):
            hi = m
        else:
            lo = m
    return lo


G0 = _g0()
P0 = (-RP * math.sin(G0 * DEG), RP * math.cos(G0 * DEG))
N0 = (0.0, D0)
LN = math.dist(P0, N0)


def rot(p, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def about(p, a, c):
    q = rot((p[0] - c[0], p[1] - c[1]), a)
    return (q[0] + c[0], q[1] + c[1])


def wedge(d):
    """코 가운데가 반지름 d 에 올 때: (팔이 돈 각, 쐐기 각 φ). 닿지 못하면 None"""
    c = (RP ** 2 + d ** 2 - LN ** 2) / (2 * RP * d)
    if abs(c) > 1:
        return None
    g = math.degrees(math.acos(c))
    n = (-d * math.sin((G0 - g) * DEG), d * math.cos((G0 - g) * DEG))
    p = P0
    da = math.degrees(math.atan2(n[1] - p[1], n[0] - p[0]) - math.atan2(N0[1] - p[1], N0[0] - p[0]))
    ct = (n[0] * (d + NOSE) / d, n[1] * (d + NOSE) / d)
    v = (ct[0] - p[0], ct[1] - p[1])
    u = (ct[0] / (d + NOSE), ct[1] / (d + NOSE))
    phi = math.degrees(math.asin(abs(u[0] * v[1] - u[1] * v[0]) / math.hypot(*v)))
    return da, phi


def delta_of(e):
    """윤곽이 e 통통할 때 팔이 닿는 자세(테 안은 e 작고 코는 e 큼)"""
    w = wedge(D0 - 2 * e)
    return (w[0], w[1]) if w else (0.0, 0.0)


# ═════════════════ 스프링 살 ═════════════════
LEAF_R, LEAF_T = 44.0, 0.8
TH0, TH1 = 92.0, 20.0                                   # 살의 뿌리 각, 끝 각
POST_RAD = 2.4
M_SPRING = 1.54                                         # 스프링이 팔을 돌리는 힘(뉴턴 밀리미터, 그린 대로)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


TIP = pol(LEAF_R, TH1)
UT = (math.cos(TH1 * DEG), math.sin(TH1 * DEG))
POST_C = pol(LEAF_R - LEAF_T / 2 - POST_RAD, TH1)
LEVER = (TIP[0] - P0[0]) * UT[1] - (TIP[1] - P0[1]) * UT[0]


def _leaf_flex():
    """끝에 바깥쪽 1 뉴턴일 때 휨(mm)과 살 따라의 휨 모양(0 뿌리 .. 1 끝)"""
    th = np.linspace(TH0, TH1, 201)
    pts = np.stack([LEAF_R * np.cos(th * DEG), LEAF_R * np.sin(th * DEG)], 1)
    I = LEAF_H * LEAF_T ** 3 / 12
    ds = LEAF_R * abs(TH0 - TH1) * DEG / 200
    m = (TIP[0] - pts[:, 0]) * UT[1] - (TIP[1] - pts[:, 1]) * UT[0]
    w = []
    for i in range(201):
        q = pts[i]
        mi = (q[0] - pts[:i + 1, 0]) * UT[1] - (q[1] - pts[:i + 1, 1]) * UT[0]
        w.append(float((m[:i + 1] * mi).sum() * ds / (E_PLA * I)))
    return w[-1], np.array(w) / w[-1], float(np.abs(m).max())


COMP, SHAPE, MMAX = _leaf_flex()                        # 1 뉴턴에 COMP mm
K_LEAF = 1.0 / COMP
DEF0 = M_SPRING / LEVER / K_LEAF                        # 그린 대로 눌리는 깊이


def spring(d_arm, de=None, creep=0.0):
    """팔이 d_arm 도 돈 자세의 (눌린 깊이 mm, 팔을 돌리는 힘 N mm, 살 응력 MPa)"""
    tip = about(TIP, d_arm, P0)
    moved = (tip[0] - TIP[0]) * UT[0] + (tip[1] - TIP[1]) * UT[1]
    dv = DEF0 * (1 - creep) - moved + (de or 0.0)          # 늘어짐은 눌러 둔 깊이를 잃는 것
    f = max(dv, 0.0) * K_LEAF
    return dv, f * LEVER, f * MMAX * (LEAF_T / 2) / (LEAF_H * LEAF_T ** 3 / 12)


def leaf_line(defl, e=0.0):
    """살의 가운데 줄(팔 좌표). defl: 끝이 제 모양에서 바깥으로 눌려 나간 양(음수 = 뽑은 그대로의 안쪽 모양에서 잰 값)"""
    th = np.linspace(TH0, TH1, 61)
    r = LEAF_R - defl * np.interp(np.linspace(0, 1, 61), np.linspace(0, 1, 201), SHAPE)
    return [(float(a * math.cos(t * DEG)), float(a * math.sin(t * DEG))) for a, t in zip(r, th)]


def leaf_plan(free):
    """free=True: 뽑는 모양(눌리지 않음, 끝이 DEF0 만큼 안쪽). False: 끼운 모양(기둥에 눌려 제자리)"""
    return LineString(leaf_line(DEF0 if free else 0.0)).buffer(LEAF_T / 2, 8)


# ═════════════════ 평면 윤곽 ═════════════════
def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def body_line():
    """팔 몸의 가운데 줄: 피벗에서 코까지 반시계 쪽으로 휜 초승달"""
    u = ((N0[0] - P0[0]) / LN, (N0[1] - P0[1]) / LN)
    nl = (-u[1], u[0])
    c = ((P0[0] + N0[0]) / 2 + 9.0 * nl[0], (P0[1] + N0[1]) / 2 + 9.0 * nl[1])
    return [tuple((1 - t) ** 2 * P0[i] + 2 * t * (1 - t) * c[i] + t * t * N0[i] for i in range(2)) for t in np.linspace(0, 1, 30)]


@lru_cache(None)
def arm_body():
    """팔(스프링 살 빼고), 허브 좌표의 0 번 팔"""
    ln = body_line()
    seg = [unary_union([circ(5.0 - 1.0 * i / 29, ln[i], 48), circ(5.0 - 1.0 * (i + 1) / 29, ln[i + 1], 48)]).convex_hull for i in range(29)]
    g = unary_union([circ(BOSS_R, P0, 96), circ(NOSE, N0, 192), *seg])
    # 살 뿌리가 붙는 자리
    root = LineString([pol(LEAF_R, TH0), min(ln, key=lambda q: math.dist(q, pol(LEAF_R, TH0)))]).buffer(1.6, 8)
    g = unary_union([g, root])
    return g.difference(circ(HOLE_D / 2, P0, 96))


def arm_plan(free=False):
    return unary_union([arm_body(), leaf_plan(free)])


STOP_SWING = 5.0                                        # 팔이 밖으로 더 갈 수 있는 각(멈춤 기둥)
STOP_R = 2.2


@lru_cache(None)
def stop_center():
    """팔이 밖으로 STOP_SWING 만큼(0.3 작게 뽑혀 간 자세에서 더) 돌면 왼쪽 옆구리가 닿는 기둥 자리"""
    d = delta_of(-0.3)[0] + STOP_SWING - 2.0
    g = affinity.rotate(arm_body(), d, origin=P0)
    u = ((N0[0] - P0[0]) / LN, (N0[1] - P0[1]) / LN)
    nl = (-u[1], u[0])
    base = (P0[0] + 13.0 * u[0], P0[1] + 13.0 * u[1])
    lo, hi = 0.0, 30.0
    for _ in range(40):
        m = (lo + hi) / 2
        c = (base[0] + m * nl[0], base[1] + m * nl[1])
        lo, hi = (m, hi) if circ(STOP_R, c).intersects(g) else (lo, m)
    return (base[0] + hi * nl[0], base[1] + hi * nl[1])


def hex_(across, ang=0.0):
    return K.hex_shape(0, 0, across, ang)


def quad(g, k):
    return affinity.rotate(g, 90 * k, origin=(0, 0))


def disc_plan():
    arms = [LineString([(0, 0), rot(POST_C, 90 * k)]).buffer(4.0, 8) for k in range(4)]
    stops = [LineString([(0, 0), rot(stop_center(), 90 * k)]).buffer(3.5, 8) for k in range(4)]
    pins = [circ(6.5, rot(P0, 90 * k)) for k in range(4)]
    pil = [circ(PILLAR_R + 1.5, pol(*q)) for q in PILLAR]
    return unary_union([circ(RP + 5.0), *arms, *stops, *pins, *pil]).difference(hex_(HEX + 0.15))


NEEDLE_R = 19.0
PILLAR = [(16.0, 149.0), (16.0, 329.0)]                # 바늘이 앉는 기둥(반지름, 각)
PILLAR_R = 2.5
NEEDLE_A = 62.0                                         # 바늘 각(허브 좌표)


def needle_plan():
    d = (math.cos(NEEDLE_A * DEG), math.sin(NEEDLE_A * DEG))
    n = (-d[1], d[0])
    p = lambda r, w: (r * d[0] + w * n[0], r * d[1] + w * n[1])       # noqa: E731
    ptr = Polygon([p(8, 5), p(38, 2.6), p(38, 5.5), p(49, 0), p(38, -5.5), p(38, -2.6), p(8, -5)])
    return unary_union([circ(NEEDLE_R), ptr]).difference(hex_(HEX + 0.15))


def grid_holes():
    """덮개 살창: 세로 틈 5.8, 살 2.6, 가로 보강 22 mm 마다"""
    reg = circ(RI, n=192).difference(circ(14.0))
    out, p = [], 5.8 + 2.6
    for i in range(-8, 9):
        x = i * p
        for j in range(-3, 4):
            y = j * 22.0
            g = box(x - 2.9, y + 1.3, x + 2.9, y + 20.7).intersection(reg)
            out += [v for v in getattr(g, "geoms", [g]) if v.area > 12]
    return unary_union(out).buffer(-0.6, 8).buffer(0.6, 8)


@lru_cache(None)
def lid_face():
    return circ(RO, n=256).difference(grid_holes()).difference(circ(BORE_D / 2))


def lock_arrow():
    """덮개 테두리의 반시계 화살표(뚫린 틈)"""
    a = np.linspace(70, 106, 30)
    line = LineString([pol(59.5, t) for t in a]).buffer(0.7, 4)
    head = Polygon([pol(58.1, 106), pol(60.9, 106), pol(59.5, 113)])
    return unary_union([line, head])


STAND_R = 70.0                                          # 둥근 받침판(가장자리에 손가락이 걸릴 모서리가 없게)


def stand_plan():
    return circ(STAND_R, n=256)


def peg_rel(h):
    return (K.hole(h)[0] - O[0], K.hole(h)[1] - O[1])


# ═════════════════ 입체 ═════════════════
def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def rev(pts, n=128):
    return mf.CrossSection([pts]).revolve(n)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def drop_x(x0, x1, z, d, up=1.0, y=0.0):
    """x 축 방향 구멍(눈물방울 꼴, 뾰족한 쪽 = up z)"""
    r = d / 2
    a = np.linspace(45.0, 135.0, 2)
    pts = [(r * math.cos(t * DEG), r * math.sin(t * DEG)) for t in np.linspace(135.0, 405.0, 48)] + [(0.0, r * math.sqrt(2.0))]
    pts = [(u, v * up) for u, v in pts]
    if up < 0:
        pts = pts[::-1]
    m = mf.CrossSection([pts]).extrude(x1 - x0)
    return m.transform([[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


@lru_cache(None)
def stand_local():
    """축 받침대: 판, 꼬치 기둥, 가운데 축, 고무줄 걸이(축이 원점)"""
    m = K.prism(stand_plan(), 0.0, Z_FL)
    for h in H_PEGS:
        m += cyl(PEG_R, Z_FL - 0.01, Z_BOSS - 0.5, peg_rel(h))
    m += rev([(0.0, Z_FL - 0.01), (POST_R, Z_FL - 0.01), (POST_R, Z_POST - 0.8), (POST_R - 0.8, Z_POST), (0.0, Z_POST)])
    g = HOOK_G
    m += rev([(0.0, Z_FL - 0.01), (g, Z_FL - 0.01), (g, 5.6), (HOOK_R, 7.1), (HOOK_R, 7.7), (g, 7.7), (g, 7.8), (HOOK_R, 9.3), (0.0, 9.3)] if False else
             [(0.0, Z_FL - 0.01), (HOOK_R, Z_FL - 0.01), (HOOK_R, 4.0), (g, 5.4), (g, 8.1), (HOOK_R, 9.5), (HOOK_R, 9.7), (0.0, 9.7)]).translate((HOOK[0], HOOK[1], 0.0))
    for h in H_PEGS:
        m -= cyl(K.FIT_D / 2, -1.0, 20.0, peg_rel(h), 64)
    return m - drop_x(-20.0, 20.0, Z_PIN, K.FIT_D)


@lru_cache(None)
def axle_local():
    """축통(허브): 뒤 육각(도르래) + 둥근 목(통 뒷판) + 앞 육각(허브 판, 바늘)"""
    z_c = Z_J0 - (J_R - HEX / 2)
    m = K.prism(hex_(HEX), Z_PU0, z_c + 0.01)
    m += rev([(0.0, z_c), (HEX / 2, z_c), (J_R, Z_J0), (J_R, Z_DISC0), (0.0, Z_DISC0)])
    m += K.prism(hex_(HEX), Z_DISC0 - 0.01, Z_HEXEND)
    return m - cyl(BORE_D / 2, -1.0, 40.0)


@lru_cache(None)
def pulley_local():
    r, g = PU_R, PU_G
    zm = (Z_PU0 + Z_PU1) / 2
    m = rev([(0.0, Z_PU0), (r, Z_PU0), (r, zm - 2.6), (g, zm - 1.4), (g, zm + 1.4), (r, zm + 2.6), (r, Z_PU1), (0.0, Z_PU1)])
    zc = Z_J0 - (J_R - HEX / 2)                                   # 축통 목의 비탈을 받는 접시 자리
    m -= rev([(0.0, zc - 0.2), (HEX / 2 - 0.2, zc - 0.2), (J_R + 0.6, Z_J0 + 0.6), (0.0, Z_J0 + 0.6)])
    return m - K.prism(hex_(HEX + 0.15), -1.0, 40.0)


@lru_cache(None)
def disc_local():
    """허브 판: 피벗 핀, 스프링 기둥, 멈춤 기둥과 한 몸"""
    m = K.prism(disc_plan(), Z_DISC0, Z_DISC1)
    for k in range(4):
        m += cyl(PIN_D / 2, Z_DISC1 - 0.01, PIN_TOP, rot(P0, 90 * k), 64)
        m += cyl(POST_RAD, Z_DISC1 - 0.01, 27.4, rot(POST_C, 90 * k), 48)
        m += cyl(STOP_R, Z_DISC1 - 0.01, Z_A1, rot(stop_center(), 90 * k), 48)
    for q in PILLAR:
        m += cyl(PILLAR_R, Z_DISC1 - 0.01, Z_N0, pol(*q), 48)
    return m - K.prism(hex_(HEX + 0.15), -1.0, 40.0)


@lru_cache(None)
def needle_local():
    """바늘"""
    return K.prism(needle_plan(), Z_N0, Z_N1)


@lru_cache(None)
def arm_local(free=False):
    """0 번 팔(허브 좌표, 자세 0). free=True 면 뽑는 모양"""
    return K.prism(arm_body(), Z_A0, Z_A1) + K.prism(leaf_plan(free), Z_A0, Z_A0 + LEAF_H)


@lru_cache(4096)
def arm_posed(d):
    """팔이 피벗 둘레로 d 도 돈 입체(스프링 살은 기둥에 닿는 모양으로 다시 휨)"""
    def tip_gap(a):
        ln = LineString([about(q, d, P0) for q in leaf_line(-a)])
        return ln.distance(Point(*POST_C)) - (POST_RAD + LEAF_T / 2)
    lo, hi = -6.0, 6.0
    for _ in range(30):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if tip_gap(m) > 0 else (m, hi)
    leaf = LineString(leaf_line(-hi - 0.02)).buffer(LEAF_T / 2, 8)
    m = K.prism(arm_body(), Z_A0, Z_A1) + K.prism(leaf, Z_A0, Z_A0 + LEAF_H)
    return m.translate((-P0[0], -P0[1], 0.0)).rotate((0.0, 0.0, d)).translate((P0[0], P0[1], 0.0))


def wall_slots(extra=0.0):
    return unary_union([Polygon([(0, 0)] + [pol(70.0, a) for a in np.linspace(c - 7 - extra, c + 7 + extra, 8)]).intersection(circ(TAB_R1 + 0.2, n=256).difference(circ(TAB_R0 - 0.2, n=256))) for c in TAB_A])


@lru_cache(None)
def cup_local():
    """통: 뒷판과 테(안쪽 면에 팔 끝이 닿음)"""
    m = K.prism(circ(RO, n=256).difference(circ(WEB_D / 2)), Z_WEB0, Z_WEB1)
    m += K.prism(circ(RO, n=256).difference(circ(RI, n=256)), Z_WEB1 - 0.01, Z_L0)
    return m - K.prism(wall_slots(0.4), Z_TAB - 0.4, 40.0)


@lru_cache(None)
def lid_local():
    m = K.prism(lid_face(), Z_L0, Z_L1)
    m += K.prism(circ(11.5).difference(circ(BORE_D / 2)), Z_LB, Z_L0 + 0.01)
    for c in TAB_A:
        tab = Polygon([(0, 0)] + [pol(70.0, a) for a in np.linspace(c - 6.5, c + 6.5, 8)]).intersection(circ(TAB_R1, n=256).difference(circ(TAB_R0, n=256)))
        m += K.prism(tab, Z_TAB, Z_L0 + 0.01)
    return m - K.prism(lock_arrow(), Z_L0 - 1.0, Z_L1 + 1.0)


@lru_cache(None)
def cap_local():
    m = cyl(CAP_R, Z_CAP0, Z_CAP1) - cyl(CAP_BORE / 2, 0.0, Z_POST + 0.25)
    return m - drop_x(-20.0, 20.0, Z_PIN, K.FIT_D, up=-1.0)


def pin_solid():
    h = PIN_LEN / 2
    return mf.Manifold.cylinder(PIN_LEN, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).rotate((0.0, 90.0, 0.0)).translate((-h, 0.0, Z_PIN))


# ── 고무줄 ──
def band_line():
    c1, r1 = (0.0, 0.0), PU_G + BAND_D / 2 + 0.04
    c2, r2 = HOOK, HOOK_G + BAND_D / 2 + 0.04
    return unary_union([circ(r1, c1), circ(r2, c2)]).convex_hull.exterior


def band_solid():
    ring = LineString(band_line().coords).buffer(BAND_D / 2, 6)
    zm = (Z_PU0 + Z_PU1) / 2
    return sum((K.prism(ring, zm + d - BAND_D / 2 + 0.05, zm + d + BAND_D / 2 - 0.05) for d in (-0.68, 0.68)), mf.Manifold())


def put3(m, ang=0.0):
    return m.rotate((0.0, 0.0, ang)).translate((O[0], O[1], 0.0))


# ═════════════════ 움직임 ═════════════════
LIFT_FREE = -0.8                                        # 거꾸로 돌 때 팔이 끌려 눕는 각


def motion(mode, t, e=0.0):
    """(통 각, 허브 각, 팔이 피벗 둘레로 돈 각)"""
    d = delta_of(e)[0]
    if mode == "lock":
        return t, t, d
    lift = LIFT_FREE * min(1.0, t / 5.0)
    return -t, 0.0, d + lift


@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "축 받침대": put3(stand_local()), "마개": put3(cap_local()), "마개 핀": put3(pin_solid()), "고무줄": put3(band_solid())}
    for h in H_PEGS:
        d[f"받침 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_PEG)
    return d


def movers(s):
    mode, t = s
    drum, hub, d = motion(mode, t)
    out = {"통": put3(cup_local(), drum), "덮개": put3(lid_local(), drum), "축통": put3(axle_local(), hub), "도르래": put3(pulley_local(), hub),
           "허브 판": put3(disc_local(), hub), "바늘": put3(needle_local(), hub)}
    a = arm_posed(round(d, 2))
    for k in range(4):
        out[f"팔 {k + 1}"] = put3(a.rotate((0.0, 0.0, 90.0 * k)), hub)
    return out


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """서 있는 몸은 세계 좌표, 도는 몸(테, 허브, 팔)은 축이 원점"""
    fat = lambda g: g.buffer(e, 8) if e else g                                    # noqa: E731
    atO = lambda g: affinity.translate(g, *O)                                     # noqa: E731
    d = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
         "축 받침대": ("fix", fat(atO(stand_plan())), Z_BOSS),
         "마개": ("fix", fat(circ(CAP_R, O, 256)), Z_CAP1),
         "고무줄": ("fix", fat(atO(LineString(band_line().coords).buffer(BAND_D / 2, 6))), Z_PU1),
         "테": ("D", fat(circ(RO, n=512).difference(circ(RI, n=512))), Z_L0),
         "덮개": ("D", fat(circ(RO, n=512)), Z_L1),
         "허브 판과 기둥": ("H", fat(unary_union([disc_plan(), *[circ(POST_RAD, rot(POST_C, 90 * k)) for k in range(4)]])), 27.4),
         "바늘": ("H", fat(needle_plan()), Z_N1),
         "도르래": ("H", fat(circ(PU_R, n=256)), Z_PU1)}
    for k in range(4):
        d[f"팔 {k + 1}"] = (f"A{k}", fat(quad(arm_plan(), k)), Z_A1)
    return d


def pose(mode, t, e):
    drum, hub, d = motion(mode, t, e)
    out = {"D": (drum, O), "H": (hub, O)}
    for k in range(4):
        p = rot(P0, 90 * k)
        q = rot(p, d)
        c = rot((p[0] - q[0], p[1] - q[1]), hub)                 # 피벗 둘레로 d 돈 뒤 허브와 함께 돎
        out[f"A{k}"] = (hub + d, (O[0] + c[0], O[1] + c[1]))
    return out


SPAN = 360.0


def pinch_paths():
    def lock(t, e):
        return pose("lock", t, e)

    def free(t, e):
        return pose("free", t, e)
    why = "통과 허브는 한 축 둘레를 도는 것이라 뽑기 오차에 길이 안 바뀜(팔만 오차마다 닿는 각을 다시 풂)"
    return [X.Path("함께 도는 길", lock, 0.0, SPAN, "oneway", hand=[("D", (0.0, RO))], same=why),
            X.Path("테만 도는 길", free, 0.0, SPAN, "oneway", hand=[("D", (0.0, RO))], same=why)]


def finger_solids(path, t, e):
    s = ("lock" if path == "함께 도는 길" else "free", t)
    return [*statics().values(), *movers(s).values()]


@lru_cache(None)
def nip():
    why = "기둥 둘레의 도는 틈만큼 놂. 둥근 통과 허브의 놀음은 덮개 속 틈을 바꾸지 않음"
    arm = "스프링 살이 팔 끝을 테에 눌러 자세가 정해짐. 핀 구멍 놀음 0.25 는 윤곽 오차 0.3 안"
    return X.Pinch(pinch_bodies, pinch_paths(), no_play={"D": why, "H": why, **{f"A{k}": arm for k in range(4)}}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 힘 ═════════════════
def lock_ok(phi, mu):
    return math.tan(phi * DEG) < mu


def contact(M, mu, free):
    """팔 하나의 누르는 힘 N: 스프링 힘 M 일 때 (free: 거꾸로 돌 때)"""
    phi = delta_of(0.0)[1] * DEG
    ct = (0.0, RI)
    L = math.dist(ct, P0)
    return M / (L * (math.sin(phi) + mu * math.cos(phi)))


@lru_cache(None)
def masses():
    def g(m):
        b, out = m.bounding_box(), 0.0
        for z in np.arange(b[2] + 0.25, b[5], 0.5):
            s = K.D.man_slice(m, float(z))
            if not s.is_empty:
                out += (s.area - (0.0 if min(z - b[2], b[5] - z) < 1.2 else 0.85 * s.buffer(-X.WALL).area)) * 0.5
        return out * 1.24e-3
    return dict(arm=g(arm_local(True)), drum=g(cup_local()) + g(lid_local()), hub=g(disc_local()) + g(axle_local()) + g(pulley_local()), needle=g(needle_local()))


def gravity_arm(m_g):
    """팔 무게가 피벗 둘레로 주는 가장 큰 돌림 N mm(어느 쪽으로 놓여도)"""
    c = arm_plan(True).centroid
    return m_g * 9.81e-3 * math.dist((c.x, c.y), P0)


def theta_wrap():
    r1, r2, d = PU_G + BAND_D / 2, HOOK_G + BAND_D / 2, math.hypot(*HOOK)
    return math.pi + 2 * math.asin((r1 - r2) / d)


def theta_min():
    """적게 감긴 쪽(걸이)의 감긴 각. 여기서 먼저 미끄러지므로 붙잡는 힘은 이 각으로 셈"""
    return min(theta_wrap(), 2 * math.pi - theta_wrap())


def brake(T0, mu):
    """고무줄 한 가닥 당김 T0 N, 마찰 mu 일 때 허브를 붙잡는 돌림 N mm"""
    return BANDS * 2 * T0 * (PU_G + BAND_D / 2) * math.tanh(mu * theta_min() / 2)


BAND_T = (0.5, 0.8, 1.5)                                # 고무줄 당김의 아랫값, 보통, 윗값(잡은 값, 재어 보지 않음)


def drag_free(mu, M):
    """거꾸로 돌 때 허브를 끄는 돌림 N mm: 팔 끝 넷 + 통 뒷판이 축통 목에 얹히는 마찰"""
    web = mu * masses()["drum"] * 9.81e-3 * J_R
    return 4 * mu * contact(M, mu, True) * RI + web


# ═════════════════ 부품 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.002, 0.004, 0.008, 0.012, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flip(m):
    return m.rotate((180.0, 0.0, 0.0))


PARTS = [
    dict(file="267-stand.stl", label="축 받침대(둥근 판, 꼬치 기둥, 고무줄 걸이와 한 몸)", count=1, make=lambda: flat_make(stand_local()), pose="판을 바닥에 놓고 축이 위로 서게 뽑아요(서포트 없이). 벽 6겹, 채움 60퍼센트"),
    dict(file="267-pulley.stl", label="끌림 도르래", count=1, make=lambda: flat_make(pulley_local()), pose="눕혀 뽑아요. 벽 4겹"),
    dict(file="267-axle.stl", label="허브 축통", count=1, make=lambda: flat_make(axle_local()), pose="도르래를 끼우는 육각 끝을 바닥에 놓고 세워 뽑아요. 벽 4겹, 채움 40퍼센트"),
    dict(file="267-drum.stl", label="테(뒤판 달린 통)", count=1, make=lambda: flat_make(cup_local()), pose="뒷판을 바닥에 놓고 테가 위로 서게 뽑아요. 벽 4겹. 안쪽 면에 이음 자국이 한 곳에 몰리지 않게 해요(이음 위치 흩뿌리기)"),
    dict(file="267-disc.stl", label="허브 판(피벗 핀과 스프링 기둥)", count=1, make=lambda: flat_make(disc_local()), pose="판을 바닥에 놓고 핀이 위로 서게 뽑아요. 벽 6겹, 채움 60퍼센트"),
    dict(file="267-arm.stl", label="편심 팔(스프링 살과 한 몸)", count=4, make=lambda: flat_make(arm_local(True)), pose="스프링 살이 바닥에 닿게 눕혀 뽑아요. 벽 4겹, 층 0.2 mm, 선 너비 0.4 mm(살이 두 줄), 밝은 색"),
    dict(file="267-needle.stl", label="바늘", count=1, make=lambda: flat_make(needle_local()), pose="눕혀 뽑아요. 빨간색"),
    dict(file="267-lid.stl", label="살창 덮개", count=1, make=lambda: flat_make(flip(lid_local())), pose="앞면을 바닥에 놓고 가운데 통과 걸림 조각이 위로 가게 뽑아요. 벽 4겹, 채움 40퍼센트"),
    dict(file="267-cap.stl", label="앞 마개", count=1, make=lambda: flat_make(flip(cap_local())), pose="막힌 면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_PEG, count=len(H_PEGS), use="축 받침대를 뒤판에", at=list(H_PEGS)),
    dict(len=PIN_LEN, count=1, use="앞 마개 빗장(마개와 축을 옆으로 꿰어요)", at=[]),
]
RINGS = {}
BUY = [("노란 고무줄(둘레 13 cm 안팎, 지름 4 cm)", "2개(끊어지면 바꿀 것 두어 개)")]
CUT_TXT = f"{SK_PEG} mm {len(H_PEGS)}개, {PIN_LEN} mm 1개"

GUIDE = dict(
    principle="테를 화살표(반시계) 쪽으로 돌리면 팔 끝이 테 안쪽에 비스듬히 버티며 끼어요. 그래서 이가 하나도 없는데도 허브와 빨간 바늘이 테와 함께 돌아요. "
              "반대로 돌리면 테가 팔 끝을 안쪽으로 끌어 눕히니 끼지 못하고 미끄러져요. 허브는 뒤의 고무줄이 살짝 붙잡고 있어 바늘은 서 있어요. "
              "팔 끝이 테에 닿는 선이 조금만 비스듬해야 끼고, 이 힘은 마찰에서만 나와요. 얇은 살은 팔을 테 쪽으로 늘 살짝 미는 스프링이에요.",
    steps=[
        f"꼬치를 {CUT_TXT}로 잘라 끝을 사포로 다듬어요.",
        f"{SK_PEG} mm 꼬치 {len(H_PEGS)}개로 둥근 축 받침대를 {', '.join(H_PEGS)} 구멍에 꽂아 붙여요. 축은 K8 자리에 서요.",
        "고무줄 두 개를 받침대 아래 걸이의 홈에 걸고, 위쪽은 축에 헐겁게 걸쳐 둬요.",
        "허브 축통의 둥근 목에 테를 뒤판 쪽에서 끼우고 뒤로 나온 육각에 끌림 도르래를 눌러 끼워요. 걸쳐 둔 고무줄을 도르래 홈에 옮겨 걸며 이 묶음을 축에 끝까지 밀어 넣어요.",
        "앞 육각에 허브 판을 핀이 앞으로 가게 끼우고, 팔 넷을 핀에 얹어요. 팔마다 얇은 살의 끝을 같은 쪽 스프링 기둥 바깥에 걸어요.",
        "빨간 바늘을 앞 육각에 끼워 허브 판의 작은 기둥 둘에 앉혀요. 테를 한 바퀴씩 양쪽으로 돌려 팔이 걸리지 않는지 봐요.",
        "살창 덮개의 걸림 조각 넷을 테의 홈에 맞춰 씌워요.",
        f"앞 마개를 축 끝에 씌우고 {PIN_LEN} mm 꼬치 1개를 마개와 축의 옆 구멍에 꿰어요.",
        "테의 바깥 둘레를 잡고 화살표 쪽으로 돌려 바늘을 보고, 반대로도 돌려 견주어 봐요.",
    ],
    ask=["테를 어느 쪽으로 돌릴 때 바늘이 함께 돌까요? 팔 끝이 테에 닿는 모양에서 까닭을 찾아보세요.",
         "고무줄을 모두 벗기면 거꾸로 돌릴 때 바늘은 어떻게 될까요?",
         "이가 있는 래칫과 견주면 딸깍 소리와 걸리는 자리가 어떻게 다를까요?"],
    simplify=[
        "원본의 벨트와 돌리는 작은 바퀴는 빼고 손으로 테를 잡아 돌려요.",
        "원본의 코일 스프링 대신 팔과 한 몸인 얇은 살을 썼어요.",
        "원본에는 없는 끌림 고무줄을 뒤에 더해 거꾸로 돌릴 때 허브가 서 있게 했어요.",
        "손가락이 끼지 않게 테를 통 모양으로 만들고 앞에 살창을 씌웠어요. 살창은 테와 함께 돌아요.",
        "원본의 팔 비례를 바꿔 닿는 선의 비스듬한 각을 작게 했어요. 그래야 미끄러운 플라스틱끼리도 끼어요.",
    ],
    note="쐐기가 끼는지는 마찰에 달려 있어요. 매끈한 플라스틱끼리의 마찰을 작게 잡아 그렸지만 실제로 뽑아 확인하기 전에는 장담할 수 없어요. 미끄러지면 팔 끝과 테 안쪽을 고운 사포로 살짝 거칠게 하고, 기름은 절대 바르지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 부러짐 ═════════════════
def phi_table():
    out = {}
    for e in (0.0, 0.3, -0.3):
        d = D0 - 2 * e
        vals = []
        for dd in (-0.25, 0.0, 0.25):
            w = wedge(d + dd)
            vals.append(w[1] if w else 0.0)
        out[e] = vals
    return out


def jam_forces():
    """(참고) 허브가 억지로 붙잡힌 채 테를 50 뉴턴으로 돌릴 때: 팔 하나의 누르는 힘, 핀 힘"""
    phi = delta_of(0.0)[1]
    ft = X.HOLD * RO / (4 * RI)
    N = ft / math.tan(phi * DEG)
    return ft, N, math.hypot(ft, N)


def stress_rows():
    H = X.HOLD
    zr = lambda r: math.pi * (2 * r) ** 3 / 32                                   # noqa: E731
    _, N, R = jam_forces()
    zpost = math.pi * ((2 * POST_R) ** 4 - 0) / (32 * 2 * POST_R)
    h_, b_ = Z_TAB - Z_WEB1, RO - RI                                        # 걸림 홈 아래(팔이 닿는 높이)의 테 단면
    ring = 0.137 * N * (RI + RO) / 2 / ((h_ * b_ ** 3 - (h_ - 2 * X.SKIN) * (b_ - 2 * X.WALL) ** 3) / (6 * b_))
    bmax = 9.0 / 2
    arm_s = R * bmax / (6.0 * 8.4 ** 2 / 6) + R / (6.0 * 8.4)
    return [("축 뿌리(덮개 테두리를 앞에서나 옆에서 50 뉴턴, 지레 길이는 테 반지름과 앞 돌출 가운데 큰 것)", H * RO / zpost, X.LIM_X),
            ("마개 빗장 꼬치 자름(덮개를 앞으로 50 뉴턴, 두 곳에서 나눔)", H / (2 * math.pi * K.SKEWER_D ** 2 / 4), X.LIM_SK),
            ("피벗 핀 뿌리(허브가 억지로 붙잡힌 채 테 둘레를 50 뉴턴, 팔 넷이 나눔)", R * ((Z_A0 + Z_A1) / 2 - Z_DISC1) / zr(PIN_D / 2), X.LIM_X),
            ("테 둘레 굽힘(같은 때, 네 곳에서 벌리는 힘)", ring, X.LIM_P),
            ("팔 몸(같은 때, 휜 만큼 굽음과 눌림)", arm_s, X.LIM_P),
            ("덮개 살 한 가닥(앞에서 50 뉴턴, 가로 보강 사이)", H * 19.4 / 8 / (2.6 * (Z_L1 - Z_L0) ** 2 / 6), X.LIM_P),
            ("바늘 뿌리(살 사이로는 손이 안 닿아 참고, 2 뉴턴)", 2.0 * 30 / (2.4 * 10.0 ** 2 / 6), X.LIM_P),
            ("스프링 살(가장 눌릴 때)", max(spring(delta_of(e)[0] + a)[2] for e in (0.0, 0.3, -0.3) for a in (0.0, LIFT_FREE)), X.LIM_P)]


def anchor_points():
    pts = {"덮개 가운데와 마개(모든 쪽)": [(O[0], O[1], z) for z in (Z_L1, Z_CAP1)],
           "테 옆구리를 둘레 안쪽으로 밀 때(앞뒤 힘 포함)": [(O[0], O[1], (Z_WEB0 + Z_L0) / 2)]}
    return pts


def foot_plan():
    return affinity.translate(unary_union([circ(PEG_R + 1.0, peg_rel(h)) for h in H_PEGS] + [circ(HOOK_R + 2.0, HOOK)]), *O)


def anchor_rows():
    return X.anchor_pull(foot_plan(), [K.hole(h) for h in H_PEGS], anchor_points())


def seen():
    def nose_(s):
        drum, hub, d = motion(*s)
        out = []
        for k in range(4):
            for a in (-40.0, 0.0, 40.0):
                for r in (NOSE - 0.6, NOSE - 2.0):
                    q = (N0[0] + r * math.sin(a * DEG), N0[1] + r * math.cos(a * DEG))
                    q = about(q, d, P0)
                    q = rot(q, 90 * k + hub)
                    out.append(np.array((O[0] + q[0], O[1] + q[1], Z_A1 + 0.05)))
        return out

    def needle_(s):
        _, hub, _ = motion(*s)
        return [np.array((*[O[i] + pol(r, NEEDLE_A + hub)[i] for i in (0, 1)], Z_N1 + 0.05)) for r in (16.0, 22.0, 28.0, 34.0, 40.0, 44.0)]

    def solids(s):
        return [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.6, 2.1, 5.0), (0.0, 1.85, 0.0), (O[0], O[1], 25.0), 65.0)
    poses = [("lock", float(v)) for v in np.linspace(0, 90, 6)] + [("free", float(v)) for v in np.linspace(0, 90, 6)]
    return X.seen({"팔 끝(닿는 자리)": nose_, "바늘": needle_}, solids, poses, eye)


def lid_proof():
    """살창 틈 어디로도 지름 10 손가락이 덮개 뒤로 못 들어감: 덮개 앞에서 곧게 넣어 봄"""
    lid = lid_local()
    r, worst = 5.0 - 0.3, 99.0
    n = 0
    holes = grid_holes()
    for g in getattr(holes, "geoms", [holes]):
        c = g.representative_point()
        for dx in (-1.0, 0.0, 1.0):
            ball = mf.Manifold.sphere(r, 32)
            f = mf.Manifold.batch_hull([ball.translate((c.x + dx, c.y, Z_L0 - 0.5 + r)), ball.translate((c.x + dx, c.y, 60.0))])
            worst = min(worst, X.hit(f, lid))
            n += 1
    return worst, n


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    ms = masses()
    da0, phi0 = delta_of(0.0)
    tb = phi_table()
    rows.add("자리: 축과 받침 꼬치가 뒤판 구멍에, 통이 바닥판 위", all(K.name_of(*K.hole(h)) == h for h in [H_O, *H_PEGS]) and O[1] - RO >= K.BASE_TOP + 10,
             f"축 {H_O}, 받침 {', '.join(H_PEGS)}. 통 바깥 지름 {2 * RO:.0f} mm, 통 밑에서 바닥판까지 {O[1] - RO - K.BASE_TOP:.0f} mm")
    rows.add("요점 1: 쐐기 조건(마찰 0.2 에서도 성립). 닿는 점과 피벗을 잇는 선이 반지름과 이루는 각의 탄젠트가 마찰 계수보다 작음", all(0 < v and math.tan(v * DEG) < MU_LO for q in tb.values() for v in q),
             f"그린 대로 {phi0:.1f}도(탄젠트 {math.tan(phi0 * DEG):.3f}, 마찰 0.2 에 여유 {MU_LO / math.tan(phi0 * DEG):.2f}배). 윤곽이 0.3 통통하면 {tb[0.3][1]:.1f}도, 0.3 작으면 {tb[-0.3][1]:.1f}도. "
             f"여기에 축 놀음 0.25 를 더하거나 빼면 {min(min(v) for v in tb.values()):.1f}도에서 {max(max(v) for v in tb.values()):.1f}도. 마찰 계수 0.2 에서 0.4 는 가정이며 뽑아서 확인해야 함. 이 없이 마찰만으로 끼는 꼴")
    reach = [wedge(D0 - 2 * e + d) for e in (0.3, -0.3) for d in (-0.25, 0.25)]
    maxd = RP + LN
    rows.add("팔 끝이 늘 테에 닿음: 팔을 곧게 뻗어도 남는 여유가 있음(지나쳐 반대로 끼지 않음)", all(w is not None and w[1] > 2.0 for w in reach) and maxd - (D0 + 0.6 + 0.25) > 0,
             f"팔을 곧게 뻗으면 코 가운데가 {maxd:.2f} mm 까지 감(그린 대로 {D0:.2f}, 가장 나쁜 때 {D0 + 0.85:.2f}). 팔이 도는 각 윤곽 0.3 에 {delta_of(0.3)[0]:.1f}도, 0.3 작게 {delta_of(-0.3)[0]:.1f}도. 멈춤 기둥이 그보다 더 도는 것을 막음")
    sp = [spring(delta_of(e)[0] + a, None, c) for e in (0.0, 0.3, -0.3) for a in (0.0, LIFT_FREE) for c in (0.0, 0.3)]
    ga = gravity_arm(ms["arm"])
    Ms = [q[1] for q in sp]
    rows.add("스프링 살이 팔 무게를 이기고 늘 테 쪽으로 밂(뽑기 오차 0.3, 30퍼센트 늘어진 때까지)", min(Ms) > 1.2 * ga and min(q[0] for q in sp) > 0.3,
             f"살 두께 {LEAF_T} 폭 {LEAF_H} mm, 둥근 길이 {LEAF_R * (TH0 - TH1) * DEG:.0f} mm, 굳기 {K_LEAF * 1000:.1f} 밀리뉴턴 매 mm, 눌리는 깊이 그린 대로 {DEF0:.1f} mm(윤곽 오차와 늘어짐에 {min(q[0] for q in sp):.1f}에서 {max(q[0] for q in sp):.1f}). "
             f"팔을 돌리는 힘 {min(Ms):.2f}에서 {max(Ms):.2f} 뉴턴밀리미터, 팔 무게({ms['arm']:.1f} g)는 가장 크게 {ga:.2f}. 살 응력 가장 큰 값 {max(q[2] for q in sp):.1f}")
    drag_hi = max(drag_free(mu, max(Ms)) for mu in (MU_LO, MU_HI))
    b_lo = brake(BAND_T[0], 0.3)
    b_typ = brake(BAND_T[1], 0.5)
    rows.add("요점 2: 거꾸로 돌릴 때 바늘이 섬. 고무줄이 허브를 붙잡는 힘이 팔 끝과 통이 끄는 힘보다 큼", b_lo > drag_hi,
             f"끄는 힘 가장 큰 때 {drag_hi:.1f}(팔 끝 넷과 통 뒷판), 붙잡는 힘 가장 작게 잡아 {b_lo:.1f}, 보통 {b_typ:.1f}, 윗값 {brake(BAND_T[2], 0.8):.1f} 뉴턴밀리미터. "
             f"고무줄 당김 {BAND_T[0]}에서 {BAND_T[2]} 뉴턴, 고무와 플라스틱 마찰 0.3에서 0.8 은 가정. 감긴 각 도르래 {theta_wrap() / DEG:.0f}도, 걸이 {theta_min() / DEG:.0f}도(적은 쪽으로 셈), 늘인 둘레 {LineString(band_line().coords).length:.0f} mm")
    Fn = [brake(T, mu) / (4 * RI * math.tan(phi0 * DEG)) for T, mu in ((BAND_T[1], 0.5), (BAND_T[2], 0.8))]
    ft, N, R = jam_forces()
    rows.add("참고: 쐐기에 실제로 걸리는 힘과 억지로 붙잡을 때(합격 기준 아님)", True,
             f"허브는 덮개 속이라 손으로 못 잡음. 함께 돌 때 팔 하나의 누르는 힘 보통 {Fn[0]:.1f}, 윗값 {Fn[1]:.1f} 뉴턴(고무줄이 미끄러지는 힘까지만 걸림). "
             f"막대를 꽂아 억지로 잡고 50 뉴턴으로 돌리면 팔 끝 하나 접선 {ft:.0f}, 누름 {N:.0f} 뉴턴(두 팔만 닿으면 두 배로 한계를 넘을 수 있음)")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge(list(J.values())), "손가락 끼임: 뒤판, 바닥판, 축 받침대, 마개, 고무줄, 테, 덮개, 허브 판, 바늘, 도르래, 팔 넷(뺀 짝 없음)")
    worst, n = lid_proof()
    rows.add("살창 틈으로 지름 10 손가락이 덮개 뒤(팔과 테 사이)로 못 들어감", worst > 0.5, f"{n}곳에 곧게 넣어 봄, 덮개에 걸리는 부피 가장 작은 것 {worst:.1f} 세제곱 mm. 틈 폭 5.8 mm")
    rows.stress(stress_rows(), note="잡고 누르거나 당기는 힘은 50 뉴턴")
    rows.pegs(anchor_rows(), len(H_PEGS))
    rim = X.anchor_pull(foot_plan(), [K.hole(h) for h in H_PEGS], {"테 앞 모서리를 어느 쪽으로든 50 뉴턴": [(*pol(RO, a, O), Z_L1) for a in range(0, 360, 30)]})
    rows.add("참고: 판정에 넣지 않은 값(합격 기준 아님). 테 앞 모서리를 잡고 앞으로 당길 때", True, ", ".join(f"{k} 꼬치 하나 {v:.1f} 뉴턴(한도 {X.PEG_LIM:.1f})" for k, v in rim.items()))
    # 겹침
    poses = [("lock", float(v)) for v in np.linspace(0, 360, 25)] + [("free", float(v)) for v in np.linspace(0, 360, 49)]
    v, who, cnt = X.overlap(S0, movers, poses)
    rows.add("실제 입체끼리 겹침 0(함께 돌 때와 테만 돌 때)", v <= X.TOL_V, f"{cnt}자세, 가장 큰 겹침 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    m = movers(("lock", 0.0))
    z = (0, 0, 1)
    order = [("축 받침대", S0["축 받침대"], z, 45.0), *((f"받침 꼬치 {h}", S0[f"받침 꼬치 {h}"], z, 20.0) for h in H_PEGS),
             ("축통", m["축통"], z, 50.0), ("통", m["통"], (0, 0, -1), 20.0, z, 50.0), ("도르래", m["도르래"], (0, 0, -1), 10.0, z, 50.0),
             ("허브 판", m["허브 판"], z, 30.0), *((f"팔 {k}", m[f"팔 {k}"], z, 25.0) for k in range(1, 5)),
             ("바늘", m["바늘"], z, 20.0), ("덮개", m["덮개"], z, 20.0), ("마개", S0["마개"], z, 20.0)]
    base = [S0["뒤판"], S0["바닥판"]]
    od = X.assembly(base, order[:6])
    # 통과 도르래는 축통에 뒤에서 끼운 뒤 묶음째 축에 넣음
    sub = [m["축통"], m["통"], m["도르래"]]
    vsub = max(X.slide_in(m["통"], [m["축통"]], (0, 0, -1), 20.0), X.slide_in(m["도르래"], [m["축통"], m["통"]], (0, 0, -1), 12.0),
               max(X.slide_in(p, [S0["축 받침대"], S0["뒤판"]], z, 50.0) for p in sub))
    od = [q for q in od if q[0] not in ("통", "도르래", "축통")] + [("통과 도르래 묶음", vsub)]
    od += X.assembly(base + [S0["축 받침대"], *sub], [o for o in order if o[0] in ("허브 판", "팔 1", "팔 2", "팔 3", "팔 4", "바늘", "덮개", "마개")])
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    st = {"덮개 앞": X.first_stop(m["덮개"], [S0["마개"]], z), "통 앞": X.first_stop(m["통"], [m["허브 판"]], z), "도르래 뒤": X.first_stop(m["도르래"], [S0["축 받침대"]], (0, 0, -1)),
          "마개 앞": X.first_stop(S0["마개"], [S0["마개 핀"]], z), "팔 앞": X.first_stop(m["팔 1"], [m["덮개"]], z, 8.0)}
    rows.add("안 빠짐: 마개는 빗장 꼬치가, 덮개는 마개가, 통은 허브 판이, 팔은 덮개가 막음", all(w > 0.02 for t, w in st.values()) and st["팔 앞"][0] < 6.0,
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in st.items()) + ". 팔이 앞으로 밀려도 핀과 스프링 기둥에 걸친 채(핀 끝 24.6, 기둥 끝 27.4)")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 하나가 300 세제곱 cm 아래", max(vol.values()) < 300, ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    ok_len = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    rows.add("꼬치 길이 5 mm 단위, 받침 꼬치 끝은 통 뒤, 빗장 꼬치는 마개 안", ok_len and -K.BOARD_T + SK_PEG < Z_WEB0 and PIN_LEN < 2 * CAP_R, f"{CUT_TXT}. 받침 꼬치 끝 {-K.BOARD_T + SK_PEG}, 빗장 길이 {PIN_LEN}, 마개 지름 {2 * CAP_R:.0f}")
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS], *[b[0] + b[1] for b in BUY]]
    wrong = [w for w in (*X.Rows.BAD, "뉴턴", "파스칼") if any(w in t_ for t_ in texts)]
    wrong = [w for w in wrong if w != "%"]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == want and 5 <= len(T) <= 9 and named == set([H_O, *H_PEGS])
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(stand=("#cbd5e1", "#475569"), drum=("#94a3b8", "#334155"), disc=("#6b7280", "#1f2937"), arm=("#e8c25a", "#8a6a1a"),
           needle=("#dc4a3a", "#7f1d1d"), lid=("#e2e8f0", "#475569"), cap=("#cbd5e1", "#475569"), pulley=("#a9b8c8", "#475569"), band=("#c2410c", "#7c2d12"))


def front():
    atO = lambda g: affinity.translate(g, *O)                                    # noqa: E731
    d = delta_of(0.0)[0]
    arms = [atO(quad(affinity.rotate(arm_plan(), d, origin=P0), k)) for k in range(4)]
    return dict(stand=atO(stand_plan()), pulley=atO(circ(PU_R)), band=atO(LineString(band_line().coords).buffer(BAND_D / 2, 4)),
                ring=atO(circ(RO).difference(circ(RI))), web=atO(circ(RO).difference(circ(WEB_D / 2))), disc=atO(disc_plan()), arms=unary_union(arms),
                pins=atO(unary_union([circ(PIN_D / 2, rot(P0, 90 * k)) for k in range(4)])), posts=atO(unary_union([circ(POST_RAD, rot(POST_C, 90 * k)) for k in range(4)])),
                needle=atO(needle_plan()), lid=atO(lid_face()), arrow=atO(lock_arrow()), cap=circ(CAP_R, O))


def draw_assembly():
    f = K.Fig(1600, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(살창 덮개는 투명하게)", "h", "start", px=True)
    f.text(20, 52, "테를 화살표 쪽(반시계)으로 돌리면 팔 끝이 끼어 바늘이 함께 돌고, 반대로 돌리면 테만 돌아요.", "s", "start", px=True)
    f.at(760, 790, 4.0)
    f.board()
    f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front()
    f.path(g["stand"], *COL["stand"], 1.0, 1.0)
    for h in H_PEGS:
        f.skewer_end(*K.hole(h), name="")
    for k, col, op in (("stand_", COL["stand"], 1.0), ("ring", COL["drum"], 1.0), ("disc", COL["disc"], 1.0), ("pins", COL["cap"], 1.0), ("arms", COL["arm"], 1.0),
                       ("posts", COL["cap"], 1.0), ("needle", COL["needle"], 1.0), ("lid", COL["lid"], 0.22), ("arrow", COL["needle"], 1.0), ("cap", COL["cap"], 1.0)):
        if k in g:
            f.path(g[k], *col, 1.0, op)
    L, R = -148.0, 138.0
    for x, y, tx, ty, s, a in ((pol(RO - 3, 135, O)[0], pol(RO - 3, 135, O)[1], L, 158, "테(바깥을 잡고 돌려요)", "end"),
                               (pol(45, 178, O)[0], pol(45, 178, O)[1], L, 116, "편심 팔(4개)", "end"),
                               (pol(LEAF_R, 150, O)[0], pol(LEAF_R, 150, O)[1], L, 82, "얇은 살 스프링", "end"),
                               (pol(22, 220, O)[0], pol(22, 220, O)[1], L, 46, "허브 판", "end"),
                               (pol(38, NEEDLE_A, O)[0], pol(38, NEEDLE_A, O)[1], R, 158, "빨간 바늘(허브와 함께)", "start"),
                               (pol(RI - 1, 5, O)[0], pol(RI - 1, 5, O)[1], R, 112, "끼는 자리(팔 끝)", "start"),
                               (O[0] + 10, O[1], R, 78, "앞 마개와 빗장", "start"),
                               (pol(59.6, 100, O)[0], pol(59.6, 100, O)[1], R, 136, "화살표(함께 도는 쪽)", "start"),
                               (pol(50, -45, O)[0], pol(50, -45, O)[1], R, 45, "살창 덮개(테와 함께 돎)", "start")):
        f.label(x, y, tx, ty, s, a, "s")
    for h in H_PEGS:
        c = K.hole(h)
        f.text(c[0], c[1] + 7.5, h, "hn")
    f.text(20, 870, f"꼬치: {CUT_TXT}. 뒤에는 축 받침대, 끌림 도르래와 고무줄이 있어요(조립 순서 그림).", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1700, 1180)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 2.7
    at = dict(stand=(190, 300), pulley=(470, 300), axle=(640, 300), drum=(940, 320), lid=(1360, 320), disc=(250, 770), arm=(620, 760), needle=(1070, 760), cap=(1300, 760))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 34, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 30, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1090, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", "더 살 것: 노란 고무줄 2개."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front()
    st_ = [g["stand"]]
    cup = [g["web"], g["pulley"].difference(affinity.translate(circ(13), *O))]
    band = [g["band"]]
    hub_ = [g["disc"], g["arms"]]
    nd = [g["needle"]]
    lid_ = [g["lid"]]
    cap_ = [g["cap"]]
    a2 = [*st_]
    a3 = [*a2, *band]
    a4 = [*a3, *cup]
    a5 = [*a4, *hub_]
    a6 = [*a5, *nd]
    a7 = [*a6, *lid_]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=st_, sk=list(H_PEGS)),
        dict(cap=T[2], old=a2, new=band, sk_old=list(H_PEGS)),
        dict(cap=T[3], old=a3, new=cup, sk_old=list(H_PEGS)),
        dict(cap=T[4], old=a4, new=hub_, sk_old=list(H_PEGS)),
        dict(cap=T[5], old=a5, new=nd, sk_old=list(H_PEGS)),
        dict(cap=T[6], old=a6, new=lid_, sk_old=list(H_PEGS)),
        dict(cap=T[7], old=a7, new=cap_, sk_old=list(H_PEGS)),
        dict(cap=T[8], old=[*a7, *cap_], spin=[(O[0], O[1], 66.0, 40.0, 140.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(("lock", 0.0))
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=30, el=18), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("stand", S_["축 받침대"]), *(sk_(SK_PEG, h, S_[f"받침 꼬치 {h}"]) for h in H_PEGS)]),
        dict(text=T[2], add=[dict(kind="buy", label="노란 고무줄", solid=S_["고무줄"])]),
        dict(text=T[3], add=[pr("axle", m["축통"]), pr("drum", m["통"]), pr("pulley", m["도르래"])]),
        dict(text=T[4], add=[pr("disc", m["허브 판"]), *(pr("arm", m[f"팔 {k}"]) for k in range(1, 5))]),
        dict(text=T[5], add=[pr("needle", m["바늘"])]),
        dict(text=T[6], add=[pr("lid", m["덮개"])]),
        dict(text=T[7], add=[pr("cap", S_["마개"]), sk_(PIN_LEN, H_O, S_["마개 핀"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
