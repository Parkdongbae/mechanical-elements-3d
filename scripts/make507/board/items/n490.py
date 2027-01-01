# 490 배의 조타 장치 — 출력만으로 만들기 (눕힌 뒤판, 위에서 본 평면도 그대로)
# 손잡이 바퀴와 통(드럼)이 한 몸으로 가로 꼬치 둘레를 돌고, 통 위에 세 바퀴 감긴 끈이 두 안내 도르래를 돌아 키 손잡이 끝에 묶임.
# 바퀴를 돌리면 한 가닥은 감기고 다른 가닥은 풀려 키 손잡이가 끌려가고, 같은 축의 키 판은 반대쪽으로 꺾임.
# 원본: src/mm507/models/m490.ts, 설계표 docs/mm507-sheets/490.md. 원본과 다른 것은 GUIDE["simplify"].
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽(배의 뒤), y 먼 쪽, z 위(뒤판 앞면 = 0).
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
import stage as ST  # noqa: E402
import stroke_font as SF  # noqa: E402

NO = 490
NAME = "배의 조타 장치"
MODEL = "m490"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H = K.hole("O8")                                        # 키 축 (40, 90)
H_PA, H_PB = "E15", "E1"                                # 안내 도르래 축(먼 쪽, 가까운 쪽)
PA, PB = K.hole(H_PA), K.hole(H_PB)
H_PIN = ["B4", "B12", "G4", "G12", "L2", "L14", "U3", "U13", "U7", "U9"]

# ═════════════════ 높이 ═════════════════
Z_PL = 5.0                                              # 눈금판 윗면
HA = 29.0                                               # 바퀴 축 높이
R_W = 21.0                                              # 손잡이 바퀴 반지름
ROPE_D = 1.5
R_DR = 14.8                                             # 통 반지름
RC = R_DR + ROPE_D / 2                                  # 끈 가운데 반지름
R_FL = 17.2                                             # 통 턱
Z_R = HA + RC                                           # 끈 높이(통 꼭대기에서 떠남)

# 가로축(x)
BL = (-101.0, -91.0)                                    # 왼쪽 축받침
WH = (-89.5, -79.5)                                     # 바퀴
FL1 = (-79.5, -77.0)
DR = (-77.0, -67.0)
FL2 = (-67.0, -64.5)
BR = (-64.0, -54.0)                                     # 오른쪽 축받침
B_HW = 9.0                                              # 축받침 반 폭(y)
B_TOP = HA + 6.0
AXY = 90.0

XU0, XD0 = -74.7, -69.3                                 # 감긴 띠의 양 끝(쉬는 자세)
TURNS, PITCH_W = 3, 1.8

# 도르래
RP = 10.0                                               # 끈 가운데가 도는 반지름
P_APEX, P_OUT, P_T = RP - 1.5 * 0.75 * math.sqrt(2.0) + 0.0, 11.75, 7.0
P_APEX = RP - (ROPE_D / 2) * math.sqrt(2.0)
P_Z0 = Z_R - P_T / 2
P_Z1 = Z_R + P_T / 2
P_POST, P_JR = 11.0, 6.0                                # 받침 기둥, 도는 목
CAP_R = 9.0
RIB_D, RIB_Z = 10.0, 26.0                               # 도르래 기둥 아래 버팀살(가운데 쪽으로)
CAP_H = 9.0
BIG_CAP_R = 19.5                                        # 키 축 마개(키 손잡이의 육각 구멍을 덮음)

# 키
L = 98.0                                                # 키 축에서 끈 구멍까지
S_R0, S_BORE, S_OUT = 14.0, 14.4, 20.0                  # 키 축 기둥, 소매 구멍, 소매 바깥
HEX = 34.0
T_Z0, T_Z1 = 38.5, 52.5                                 # 키 손잡이
TONGUE_Z1 = 43.5
HUB_R = 23.0
RS_TOP = T_Z1 + 0.4                                     # 키 축 기둥 윗면
BLADE_Z0, BLADE_Z1 = Z_PL + 0.2, 18.0
BLADE_R, BLADE_W = 58.0, 10.0
HOLE_C = 2.6                                            # 끈 구멍
HOLE_2 = 4.8                                            # 매듭 구멍(끈 구멍에서 축 쪽으로)

SK_W, SK_P, SK_R, SK_PEG = 45, 60, 65, 10
W_X0 = BL[0] + 1.0
BOARD_Z0 = -K.BOARD_T

PHI_MARK = 30.0                                         # 반 바퀴의 키 각(눈금)
PHI_END = 36.0                                          # 끈이 팽팽해져 멈추는 둘레까지 끼임을 봄
CORD_CM = 90


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def xcyl(r, x0, x1, y=AXY, z=HA, n=96):
    """x 로 누운 원기둥"""
    return mf.Manifold.cylinder(x1 - x0, r, r, n).rotate((0, 90, 0)).translate((x0, y, z))


def xz_prism(g, y0, y1):
    """(x, z) 옆모습을 y 로 뽑음"""
    return K.prism(g, 0.0, y1 - y0).rotate((90, 0, 0)).translate((0, y1, 0))


# ═════════════════ 끈 셈 ═════════════════
def _tan(p, c, r):
    dx, dy = p[0] - c[0], p[1] - c[1]
    a, b = math.atan2(dy, dx), math.acos(min(1.0, r / math.hypot(dx, dy)))
    return [(a + s * b, (c[0] + r * math.cos(a + s * b), c[1] + r * math.sin(a + s * b))) for s in (1, -1)]


def strand(p0, c, p1, top):
    """통에서 p0 → 도르래 c 의 왼쪽으로 들어가 바깥을 돌아 오른쪽으로 나와 p1. (길이, 점들)"""
    t0, q0 = min(_tan(p0, c, RP), key=lambda q: q[1][0])
    t1, q1 = max(_tan(p1, c, RP), key=lambda q: q[1][0])
    wrap = (t0 - t1) % (2 * math.pi) if top else (t1 - t0) % (2 * math.pi)
    s = -1.0 if top else 1.0
    arc = [(c[0] + RP * math.cos(t0 + s * wrap * k / 24), c[1] + RP * math.sin(t0 + s * wrap * k / 24)) for k in range(25)]
    return math.dist(p0, q0) + RP * wrap + math.dist(q1, p1), [p0, *arc, p1], wrap / DEG


def tip(phi):
    return (H[0] - L * math.cos(phi * DEG), H[1] + L * math.sin(phi * DEG))


@lru_cache(maxsize=4096)
def lengths(phi, shift=0.0):
    """키 각 phi(도, 손잡이 끝이 먼 쪽이면 +)에서 위·아래 가닥의 (통에서 구멍까지) 길이"""
    u = strand((XU0 - shift, AXY), PA, tip(phi), True)
    d = strand((XD0 - shift, AXY), PB, tip(phi), False)
    return u[0], d[0]


def travel(phi):
    u, d = lengths(phi)
    u0, d0 = lengths(0.0)
    return ((u0 - u) + (d - d0)) / 2


@lru_cache(maxsize=4096)
def phi_of(psi):
    """바퀴 각 psi(도, 윗면이 내 쪽으로 오면 +) → 키 각: 끈이 옮겨 간 길이 = 통의 끈 반지름 × 각"""
    want = RC * psi * DEG
    lo, hi = -40.0, 40.0
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if travel(m) < want else (lo, m)
    return (lo + hi) / 2


def psi_of(phi):
    return travel(phi) / RC / DEG


def slack_table():
    """키 각마다 두 가닥 길이 합이 쉬는 자세보다 늘어난 양 mm(음수면 그만큼 느슨)"""
    s0 = sum(lengths(0.0))
    return {p: sum(lengths(float(p))) - s0 for p in range(-35, 36)}


def rope_path(psi):
    """끈의 점들 (x, y, z): 끈 구멍 → 먼 도르래 → 통(세 바퀴) → 가까운 도르래 → 끈 구멍"""
    phi = phi_of(psi)
    sh = PITCH_W * psi / 360.0
    u = strand((XU0 - sh, AXY), PA, tip(phi), True)[1]
    d = strand((XD0 - sh, AXY), PB, tip(phi), False)[1]
    T = tip(phi)
    pts = [(T[0], T[1], TONGUE_Z1 - 1.0), (T[0], T[1], Z_R)]
    pts += [(x, y, Z_R) for x, y in u[::-1][1:]]
    for k in range(1, TURNS * 36):
        q = 2 * math.pi * k / 36
        pts.append((XU0 - sh + (XD0 - XU0) * k / (TURNS * 36), AXY - RC * math.sin(q), HA + RC * math.cos(q)))
    pts += [(x, y, Z_R) for x, y in d[:-1]]
    pts += [(T[0], T[1], Z_R), (T[0], T[1], TONGUE_Z1 - 1.0)]
    return pts


def rope_solid(psi, links=None):
    ball = mf.Manifold.sphere(ROPE_D / 2 - 0.04, 10)
    seg = lambda a, b: mf.Manifold.batch_hull([ball.translate(tuple(float(v) for v in a)), ball.translate(tuple(float(v) for v in b))])      # noqa: E731
    pts = rope_path(psi)
    return mf.Manifold.batch_boolean([seg(a, b) for a, b in zip(pts, pts[1:])], mf.OpType.Add)


def rope_len():
    p = rope_path(0.0)
    return sum(math.dist(a, b) for a, b in zip(p, p[1:]))


# ═════════════════ 평면 윤곽 ═════════════════
def hull_line():
    """배 꼬리 윤곽(눈금판에 새기는 금)"""
    pts = [(-40.0, 165.0), (-5.0, 163.0), (25.0, 151.0), (47.0, 126.0), (61.0, 104.0), (64.0, 90.0), (61.0, 76.0), (47.0, 54.0), (25.0, 29.0), (-5.0, 17.0), (-40.0, 15.0)]
    return LineString(pts)


def plate_outline():
    g = box(-103.0, 8.5, 114.0, 171.5)
    cut = [Polygon([(70.0, 8.0), (115.0, 8.0), (115.0, 40.0), (100.0, 25.0)]), Polygon([(70.0, 172.0), (115.0, 172.0), (115.0, 140.0), (100.0, 155.0)])]
    return g.difference(unary_union(cut)).buffer(-4.0, 16).buffer(4.0, 16)


def tick_phis():
    return [0.0, phi_of(90.0), phi_of(-90.0), phi_of(180.0), phi_of(-180.0)]


def engraving():
    """눈금판의 새긴 금과 숫자(위에서 본 것)"""
    out = [hull_line().buffer(0.7, 8)]
    for i, p in enumerate(tick_phis()):
        c, s = math.cos(p * DEG), -math.sin(p * DEG)
        w = 0.9 if i == 0 else 0.6 if i in (3, 4) else 0.5
        r1 = 64.5 if i == 0 else 65.5 if i in (3, 4) else 63.5
        out.append(LineString([(H[0] + 60.0 * c, H[1] + 60.0 * s), (H[0] + r1 * c, H[1] + r1 * s)]).buffer(w, 4))
    for txt, i in (("0", 0), ("30", 3), ("30", 4)):
        p = tick_phis()[i]
        rr = 70.0 if i == 0 else 74.5
        x, y = H[0] + rr * math.cos(p * DEG), H[1] - rr * math.sin(p * DEG)
        for k, ch in enumerate(txt):                    # 글자 사이 살이 2 mm 넘게
            out.append(SF.text_shape(ch, 4.5, x + 6.0 * (k - (len(txt) - 1) / 2), y - 2.25, anchor="middle"))
    return unary_union(out).buffer(0.02, 2).simplify(0.01)


def tiller_plan(upper=True):
    """키 손잡이(키 축이 원점, 끝이 -x). upper=False 면 낮은 혀까지"""
    hub = circ(HUB_R, n=128)
    bar = Polygon([(-10.0, -9.5), (-L + 7.0, -5.5), (-L + 7.0, 5.5), (-10.0, 9.5)])
    g = unary_union([hub, bar])
    if not upper:
        g = unary_union([g, Polygon([(-L + 8.0, -5.5), (-L, -5.5), (-L, 5.5), (-L + 8.0, 5.5)]), circ(5.5, (-L, 0.0), 64)])
    return g


def hex_poly(across):
    return K.hex_shape(0.0, 0.0, across)


def blade_plan():
    return Polygon([(S_BORE + 2.0, -BLADE_W / 2), (BLADE_R - 7.0, -BLADE_W / 2), (BLADE_R, -1.0), (BLADE_R, 1.0), (BLADE_R - 7.0, BLADE_W / 2), (S_BORE + 2.0, BLADE_W / 2)])


# ═════════════════ 입체 ═════════════════
def rib_plan(c):
    """도르래 기둥의 아래 버팀살: 끈이 당기는 쪽(키 축 줄 y 90 쪽)으로 길게"""
    d = RIB_D if c[1] < AXY else -RIB_D
    return LineString([c, (c[0], c[1] + d)]).buffer(P_POST, 64)


def teardrop(r):
    """가로 구멍(y, z): 위가 45도 지붕"""
    a = r / math.sqrt(2.0)
    return unary_union([circ(r, (0, 0), 64), Polygon([(-a, a), (0.0, r * math.sqrt(2.0)), (a, a)])])


def bearing(x0, x1):
    m = K.prism(box(x0, AXY - B_HW, x1, AXY + B_HW), Z_PL - 0.01, B_TOP)
    hole = K.prism(teardrop(K.FIT_D / 2), x0 - 1.0, x1 + 1.0).rotate((90, 0, 90)).translate((0, AXY, HA))
    return m - hole


def bored(m, c, z1):
    """꼬치 구멍: 아래와 위 끝만 꼭 끼고 가운데는 헐겁게(한 번에 돌려 깎음, 지붕은 45도보다 가파르게)"""
    a, b = K.FIT_D / 2 + 0.4, K.FIT_D / 2
    mid = [(b, 12.0), (a, 12.4), (a, z1 - 14.0), (b, z1 - 13.3)] if z1 > 34.0 else []
    prof = [(0.0, -1.0), (b, -1.0), *mid, (b, z1 + 1.0), (0.0, z1 + 1.0)]
    return m - mf.CrossSection([prof]).revolve(64).translate((c[0], c[1], 0))


@lru_cache(None)
def plate_solid():
    m = K.prism(plate_outline(), 0.0, Z_PL)
    m -= K.prism(engraving(), Z_PL - 0.6, Z_PL + 1.0)
    for x0, x1 in (BL, BR):
        m += bearing(x0, x1)
    for c in (PA, PB):
        m += K.prism(rib_plan(c), Z_PL - 0.7, RIB_Z) + cyl(P_POST, Z_PL - 0.7, P_Z0 - 0.2, c) + cyl(P_JR, P_Z0 - 0.21, P_Z1 + 0.4, c)
        m = bored(m, c, P_Z1 + 0.4)
    m += cyl(S_R0, Z_PL - 0.7, RS_TOP, H, 128)
    m = bored(m, H, RS_TOP)
    for h in H_PIN:
        m -= cyl(K.FIT_D / 2, -1.0, Z_PL + 1.0, K.hole(h), 64)
    return m


@lru_cache(None)
def wheel_local():
    """손잡이 바퀴와 통(제 좌표: 축이 z, 바퀴 왼쪽 면이 z 0, +y 가 쉬는 자세의 위쪽)"""
    x0 = WH[0]
    g = circ(R_W, n=256)
    marks = []
    for a, gap in ((90.0, (0.0,)), (0.0, (0.0,)), (180.0, (0.0,)), (270.0, (-4.0, 4.0))):
        for d in gap:
            w = 2.4 if a == 90.0 else 1.2
            r = box(R_W - 0.9, -w / 2, R_W + 1.0, w / 2)
            marks.append(affinity.rotate(r, a + d, origin=(0, 0)))
    g = g.difference(unary_union(marks))
    m = K.prism(g, WH[0] - x0, WH[1] - x0)
    cone = lambda z0, z1, r0, r1: mf.Manifold.cylinder(z1 - z0, r0, r1, 128).translate((0, 0, z0))      # noqa: E731
    m += cone(FL1[0] - x0 - 0.01, FL1[1] - x0, R_FL, R_FL) + cone(DR[0] - x0 - 0.01, DR[1] - x0 + 0.01, R_DR, R_DR)
    m += cone(FL2[0] - x0, FL2[0] - x0 + 2.4, R_DR, R_DR + 2.2) + cone(FL2[0] - x0 + 2.39, FL2[1] - x0, R_DR + 2.2, R_DR + 2.2)
    m -= cyl(K.TURN_D / 2, -1.0, 40.0, n=64)
    return m


def wheel_at(psi):
    """x 로 눕히고 psi 만큼 돌림. 바퀴 왼쪽 면이 x = WH[0]"""
    m = wheel_local().rotate((90, 0, 90))               # 제 z → 세계 x, 제 y → 세계 z
    return m.rotate((psi, 0, 0)).translate((WH[0], AXY, HA))


@lru_cache(None)
def stock_local():
    """키 축 소매와 키 판(키 축이 원점, 판은 +x)"""
    m = cyl(S_OUT, BLADE_Z0, T_Z0, n=128) + K.prism(hex_poly(HEX), T_Z0 - 0.01, T_Z1)
    m += K.prism(blade_plan().difference(circ(S_OUT - 1.0)), BLADE_Z0, BLADE_Z1)
    return m - cyl(S_BORE, 0.0, 80.0, n=128)


@lru_cache(None)
def tiller_local():
    m = K.prism(tiller_plan(), T_Z0, T_Z1) + K.prism(tiller_plan(False), T_Z0, TONGUE_Z1)
    m -= K.prism(hex_poly(HEX + 0.2), 0.0, 80.0)
    return m - cyl(HOLE_C / 2, 0.0, 80.0, (-L, 0.0), 48) - cyl(HOLE_C / 2, 0.0, 80.0, (-L + HOLE_2, 0.0), 48)


def place(m, phi):
    return m.rotate((0, 0, -phi)).translate((H[0], H[1], 0))


@lru_cache(None)
def pulley_local():
    """V 홈 도르래(제 좌표: 가운데, z 0 이 아랫면)"""
    d = P_OUT - P_APEX
    half = P_T / 2
    pts = [(P_JR + 0.4, 0.0), (P_OUT, 0.0), (P_OUT, half - d), (P_APEX, half), (P_OUT, half + d), (P_OUT, P_T), (P_JR + 0.4, P_T)]
    return mf.CrossSection([pts]).revolve(128)


def pulley_at(c, a=0.0):
    return pulley_local().rotate((0, 0, a)).translate((c[0], c[1], P_Z0))


@lru_cache(None)
def cap_solid():
    return cyl(CAP_R, 0.0, CAP_H) - cyl(K.FIT_D / 2, -1.0, CAP_H - 3.0 + 0.2, n=64)


@lru_cache(None)
def big_cap_solid():
    return cyl(BIG_CAP_R, 0.0, CAP_H) - cyl(K.FIT_D / 2, -1.0, CAP_H - 3.0 + 0.2, n=64)


def cap_of(n):
    return big_cap_solid() if n == "키 축 마개" else cap_solid()


CAP_AT = {"키 축 마개": (H, RS_TOP + 0.2), "먼 도르래 마개": (PA, P_Z1 + 0.6), "가까운 도르래 마개": (PB, P_Z1 + 0.6)}
SK_Z = {"키 축 꼬치": (H, BOARD_Z0, BOARD_Z0 + SK_R), "먼 도르래 꼬치": (PA, BOARD_Z0, BOARD_Z0 + SK_P), "가까운 도르래 꼬치": (PB, BOARD_Z0, BOARD_Z0 + SK_P)}


@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "눈금판": plate_solid(), "바퀴 축 꼬치": xcyl(K.SKEWER_D / 2, W_X0, W_X0 + SK_W, n=32)}
    for n, (c, z0, z1) in SK_Z.items():
        d[n] = sk(c, z0, z1)
    for n, (c, z) in CAP_AT.items():
        d[n] = cap_of(n).translate((c[0], c[1], z))
    for h in H_PIN:
        d[f"판 꼬치 {h}"] = sk(K.hole(h), BOARD_Z0, BOARD_Z0 + SK_PEG)
    return d


def movers(psi):
    phi = phi_of(psi)
    a = (RC * psi) / RP
    return {"바퀴와 통": wheel_at(psi), "키 축과 키": place(stock_local(), phi), "키 손잡이": place(tiller_local(), phi),
            "먼 도르래": pulley_at(PA, a), "가까운 도르래": pulley_at(PB, a)}


ASM = 0.0


# ═════════════════ 끼임 ═════════════════
# 위에서 본 평면 셈. 가로축 둘레로 도는 바퀴와 통은 둥근 몸이라 위에서 본 윤곽이 안 바뀌어 고정된 윤곽으로 넣음(다가오는 면이 없음).
# 도르래도 둥글어 같음. 움직이는 윤곽은 키 손잡이, 키 축 소매, 키 판(한 몸으로 돎). 손은 바퀴 둘레, 키 손잡이 끝, 키 판 끝의 세 길.
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    at = lambda g: affinity.translate(g, *H)                                    # noqa: E731
    d = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "눈금판": ("fix", fat(plate_outline()), Z_PL),
         "왼쪽 축받침": ("fix", fat(box(BL[0], AXY - B_HW, BL[1], AXY + B_HW)), B_TOP),
         "오른쪽 축받침": ("fix", fat(box(BR[0], AXY - B_HW, BR[1], AXY + B_HW)), B_TOP),
         "바퀴 축 꼬치": ("fix", fat(box(W_X0, AXY - K.SKEWER_D / 2, W_X0 + SK_W, AXY + K.SKEWER_D / 2)), HA + K.SKEWER_D / 2),
         "손잡이 바퀴": ("fix", fat(box(WH[0], AXY - R_W, WH[1], AXY + R_W)), HA + R_W),
         "통과 턱": ("fix", fat(unary_union([box(FL1[0], AXY - R_FL, FL1[1], AXY + R_FL), box(DR[0], AXY - R_DR, DR[1], AXY + R_DR),
                                         box(FL2[0], AXY - R_DR - 2.2, FL2[1], AXY + R_DR + 2.2)])), HA + R_FL),
         "먼 버팀살": ("fix", fat(rib_plan(PA)), RIB_Z),
         "가까운 버팀살": ("fix", fat(rib_plan(PB)), RIB_Z),
         "먼 도르래": ("fix", fat(circ(P_OUT, PA)), P_Z1),
         "가까운 도르래": ("fix", fat(circ(P_OUT, PB)), P_Z1),
         "먼 마개": ("fix", fat(circ(CAP_R, PA)), P_Z1 + 0.6 + CAP_H),
         "가까운 마개": ("fix", fat(circ(CAP_R, PB)), P_Z1 + 0.6 + CAP_H),
         "키 축 마개": ("fix", fat(circ(BIG_CAP_R, H)), RS_TOP + 0.2 + CAP_H),
         "키 손잡이": ("T", fat(tiller_plan(False)), T_Z1),
         "키 판": ("T", fat(unary_union([circ(S_OUT), blade_plan()])), BLADE_Z1)}
    return d


def _fn(psi, e):
    return {"T": (-phi_of(psi), H), "H": (psi, (0.0, 0.0))}


@lru_cache(None)
def psi_end():
    return (psi_of(-PHI_END), psi_of(PHI_END))


def pinch_paths():
    same = "끈과 둥근 통으로 이어진 길이라 윤곽이 통통해져도 자세가 같음"
    a, b = psi_end()
    # 세 손 자리를 한 길에 함께 넣음: 걸음마다 가장 멀리 가는 손의 거리를 씀(길 셋을 따로 셈한 값보다 작아지지 않는 쪽)
    return [X.Path("바퀴 둘레, 키 손잡이 끝, 키 판 끝을 손으로 밈", _fn, a, b, "swing", hand=(("H", (R_W, 0.0)), ("T", (-L, 0.0)), ("T", (BLADE_R, 0.0))), same=same)]


def plays():
    g = S_BORE - S_R0 + 0.1
    return {"T": [(0.6, 0.0, 0.0), (-0.6, 0.0, 0.0), (0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]}


def finger_solids(path, t, e):
    return [*statics().values(), *movers(t).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, pinch_paths(), plays=plays(), rules=True, confirm=X.no_finger(finger_solids))


def rope_force(mu=0.0):
    """손 10 N 이 바퀴 둘레, 키 손잡이 끝, 키 판 끝에서 낼 수 있는 끈 당김의 윗값(축 마찰을 빼지 않음). 끈이 가는 1 mm 일 때"""
    rc = R_DR + 0.5
    return {"바퀴 둘레": X.HAND_LIM * 0 + 10.0 * R_W / rc, "키 손잡이 끝": 10.0, "키 판 끝": 10.0 * BLADE_R / (L * math.cos(PHI_END * DEG))}


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="490-plate.stl", label="눈금판(축받침 둘, 도르래 기둥 둘, 키 축 기둥이 한 몸)", count=1, make=lambda: flat_make(plate_solid()),
         pose="넓은 판을 바닥에 눕혀 뽑아요(서포트 없이). 벽 4겹, 채움 25퍼센트, 밝은 색"),
    dict(file="490-wheel.stl", label="손잡이 바퀴와 통(한 몸)", count=1, make=lambda: flat_make(wheel_local()),
         pose="큰 바퀴를 바닥에 놓고 세워 뽑아요(서포트 없이). 벽 4겹, 채움 30퍼센트, 눈에 띄는 색"),
    dict(file="490-pulley.stl", label="안내 도르래", count=2, make=lambda: flat_make(pulley_local()), pose="눕혀 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="490-rudder.stl", label="키(키 축 소매와 키 판이 한 몸)", count=1, make=lambda: flat_make(stock_local()),
         pose="키 판 아랫면을 바닥에 놓고 소매를 세워 뽑아요. 벽 4겹, 채움 30퍼센트, 빨간색"),
    dict(file="490-tiller.stl", label="키 손잡이", count=1, make=lambda: flat_make(tiller_local()),
         pose="납작한 아랫면을 바닥에 눕혀 뽑아요. 벽 4겹, 채움 30퍼센트, 파란색"),
    dict(file="490-bigcap.stl", label="넓은 마개(키 축)", count=1, make=lambda: flat_make(big_cap_solid().rotate((180, 0, 0))), pose="막힌 윗면을 바닥에 놓고 뽑아요"),
    dict(file="490-cap.stl", label="마개(도르래)", count=2, make=lambda: flat_make(cap_solid().rotate((180, 0, 0))), pose="막힌 윗면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_R, count=1, use="키 축(기둥 속)", at=["O8"]),
    dict(len=SK_P, count=2, use="도르래 축(기둥 속)", at=[H_PA, H_PB]),
    dict(len=SK_W, count=1, use="손잡이 바퀴의 가로축(두 축받침)", at=[]),
    dict(len=SK_PEG, count=len(H_PIN), use="눈금판을 뒤판에", at=list(H_PIN)),
]
RINGS = {}
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 늘어나는 끈은 안 돼요)", f"{CORD_CM} cm 1줄")]
CUT_TXT = f"{SK_R} mm 1개, {SK_P} mm 2개, {SK_W} mm 1개, {SK_PEG} mm {len(H_PIN)}개"


# ═════════════════ 학생 글 ═════════════════
def guide():
    q, h = phi_of(90.0), phi_of(180.0)
    return dict(
        principle="배의 손잡이 바퀴를 돌리면 같은 축의 둥근 통이 함께 돌아요. 통에 감긴 끈은 한쪽 가닥이 감기는 만큼 다른 쪽 가닥이 풀려요. "
                  "감기는 가닥이 도르래를 돌아 키 손잡이 끝을 끌어당기고, 키 손잡이와 한 몸으로 도는 키는 손잡이와 반대쪽으로 꺾여요. 바퀴를 거꾸로 돌리면 모두 거꾸로 움직여요. "
                  f"바퀴를 4분의 1 바퀴 돌리면 키가 약 {q:.0f}도, 반 바퀴 돌리면 약 {h:.0f}도 돌아요.",
        steps=[
            f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라 끝을 사포로 다듬어요. 끈 {CORD_CM} cm 를 준비해요. 뒤판은 바닥판에서 빼서 구멍 면이 위를 보게 책상에 눕혀요(이 기계는 눕힌 뒤판에서 써요. 입체 그림은 뒤판을 세운 모습이에요).",
            f"눈금판을 도르래 기둥이 E열에 오게 올려요. {SK_PEG} mm 꼬치 {len(H_PIN)}개를 {', '.join(H_PIN)} 구멍에 끝까지 꽂아요.",
            f"손잡이 바퀴를 두 축받침 사이에 넣어요(큰 바퀴가 왼쪽, 넓은 홈이 위). {SK_W} mm 꼬치 1개를 왼쪽 축받침 구멍으로 밀어 오른쪽 축받침까지 끼워요.",
            f"도르래 2개를 기둥의 가는 목에 끼워요. {SK_P} mm 꼬치를 {H_PA} 구멍과 {H_PB} 구멍 기둥 속에 끝까지 꽂고 작은 마개를 하나씩 눌러 끼워요.",
            f"{SK_R} mm 꼬치 1개를 O8 구멍의 굵은 기둥 속에 끝까지 꽂아요. 빨간 키를 판이 오른쪽을 보게 기둥에 끼워요.",
            "파란 키 손잡이를 끝이 왼쪽을 보게 육각 머리에 눌러 끼우고, 넓은 마개를 꼬치에 눌러 끼워요.",
            "끈의 가운데를 통 위에 놓고 세 바퀴 겹치지 않게 감아요. 왼쪽에서 나가는 가닥은 먼 쪽 도르래로, 오른쪽에서 나가는 가닥은 가까운 쪽 도르래로 보내요. 두 가닥 모두 도르래의 왼쪽으로 들어가 바깥을 돌아 오른쪽으로 나와요.",
            "바퀴의 넓은 홈을 위로, 키를 눈금 0에 맞춰요. 끈 두 끝을 키 손잡이 맨 끝 구멍에 위에서 아래로 함께 꿰고 옆 구멍으로 다시 올려요. 살짝만 팽팽하게 당겨 손잡이 위에서 두 번 매듭지어요. 세게 당기지 않아요.",
            "바퀴의 둥근 둘레를 잡고 윗면을 내 쪽으로 굴려요. 키 손잡이는 먼 쪽으로 가고 키는 내 쪽으로 꺾여요. 거꾸로도 굴려 보고, 끈이 팽팽해지면 더 돌리지 않아요.",
        ],
        ask=["바퀴의 윗면을 내 쪽으로 굴리면 키는 어느 쪽으로 꺾일까요? 거꾸로 굴리면요?",
             "바퀴를 4분의 1 바퀴, 반 바퀴 돌릴 때 키는 눈금의 어디까지 갈까요?",
             "한쪽 가닥이 감길 때 다른 쪽 가닥이 풀리지 않으면 어떻게 될까요?"],
        simplify=[
            "원래 그림은 위에서 본 평면도예요. 그대로 눕힌 뒤판 위에 만들었어요. 눈금판, 눈금, 배 꼬리 윤곽 금, 도르래 기둥, 물속의 키 판은 그림에 없어 보탰어요. 실제 배에서는 키가 갑판 아래 물속에 있어요.",
            "손잡이 바퀴는 원래 손잡이가 여덟 개 달린 큰 바퀴예요. 여기서는 손가락이 끈에 끼어도 세게 눌리지 않도록 손잡이 없는 둥근 바퀴를 작게 만들고 통을 굵게 했어요.",
            "원래는 축받침이 바퀴와 통 사이에도 있어요. 여기서는 바퀴와 통을 한 몸으로 하고 축받침을 양쪽 끝에 두었어요.",
            "원래의 도르래 막대 받침 대신 받침 기둥과 마개로 도르래를 잡아요. 키 손잡이는 훨씬 굵어요.",
            "끈은 통에 네 바퀴가 아니라 세 바퀴 감고, 두 끝을 키 손잡이 끝의 한 구멍에 묶어요.",
            f"키 손잡이 끝이 둥근 길을 가서 두 가닥 길이의 합이 조금 변해요. 양쪽 30도 안에서는 많아야 {-min(v for k, v in slack_table().items() if abs(k) <= 30):.1f} mm 느슨해지고, 30도를 넘으면 끈이 팽팽해지며 멈춰요.",
        ],
        note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 바퀴 둘레의 넓은 홈은 가운데, 한 줄 홈은 4분의 1 바퀴, 두 줄 홈은 반 바퀴 자리예요. 끈이 감겨 드는 도르래와 통에는 손가락을 대지 않아요. "
             "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
    )


class _Lazy(dict):
    def __init__(self):
        super().__init__()
        self._done = False

    def _fill(self):
        if not self._done:
            self._done = True
            self.update(guide())

    def __getitem__(self, k):
        self._fill()
        return super().__getitem__(k)

    def get(self, k, d=None):
        self._fill()
        return super().get(k, d)


GUIDE = _Lazy()


# ═════════════════ 부러짐 ═════════════════
def stress_rows():
    F = X.HOLD
    out = []

    def bar_w(x):                                       # 손잡이 막대의 폭(축에서 x)
        return 19.0 + (11.0 - 19.0) * (x - 10.0) / (L - 17.0)
    sec = lambda b, h: box(-b / 2, -h / 2, b / 2, h / 2)                        # noqa: E731
    th = T_Z1 - T_Z0
    worst_v = max((F * (L - x) / X.zmod_axis(X.shell(sec(bar_w(x), th))), x) for x in np.arange(HUB_R - 1.0, L - 8.0, 2.0))
    worst_h = max((F * (L - x) / X.zmod_axis(X.shell(sec(th, bar_w(x)))), x) for x in np.arange(HUB_R - 1.0, L - 8.0, 2.0))
    out.append((f"키 손잡이 막대(끝을 위아래로 50 뉴턴, 축에서 {worst_v[1]:.0f})", worst_v[0], X.LIM_P))
    out.append((f"키 손잡이 막대(끝을 옆으로 50 뉴턴, 축에서 {worst_h[1]:.0f})", worst_h[0], X.LIM_P))
    out.append(("키 손잡이 혀의 뿌리(끝 구멍을 위아래로 50 뉴턴)", F * 8.0 / ((11.0 - HOLE_C) * (TONGUE_Z1 - T_Z0) ** 2 / 6), X.LIM_P))
    hub = 2 * (HUB_R - (HEX + 0.2) / 2 / math.cos(math.pi / 6))
    out.append(("키 손잡이 머리 고리(끝을 50 뉴턴, 고리 두 살이 비틀림 대신 굽힘으로 받는다고 봄)", F * (L - HUB_R) / (2 * (HUB_R - 19.7) * th ** 2 / 6 + 2 * 19.7 * th * (HUB_R - 19.7)), X.LIM_P))
    out.append(("키 판 뿌리(끝을 옆으로 50 뉴턴)", F * (BLADE_R - S_OUT) / X.zmod_axis(X.shell(sec(BLADE_Z1 - BLADE_Z0, BLADE_W))), X.LIM_P))
    M = F * (L - S_R0)
    out.append(("키 축 기둥 뿌리(키 손잡이 끝을 위아래로 50 뉴턴)", X.post_stress(M, S_R0, K.FIT_D / 2), X.LIM_X))
    out.append(("키 축 기둥 밑 눈금판(같은 힘)", X.beta_post(M, S_R0 + 0.0, Z_PL), X.LIM_P))
    out.append(("키 축 마개를 옆으로 50 뉴턴", X.post_stress(F * (RS_TOP + CAP_H - Z_PL), S_R0, K.FIT_D / 2), X.LIM_X))
    out.append(("도르래 기둥 뿌리(마개를 옆으로 50 뉴턴)", X.post_stress(F * (P_Z1 + 0.6 + CAP_H / 2 - Z_PL), P_POST, K.FIT_D / 2), X.LIM_X))
    T = F * R_W / (R_DR + 0.5)                          # 바퀴를 50 뉴턴으로 돌릴 때의 끈 당김(가는 끈)
    rib = LineString([(0.0, 0.0), (0.0, RIB_D)]).buffer(P_POST, 64).difference(circ(K.FIT_D / 2))
    out.append((f"도르래 기둥 뿌리(바퀴를 50 뉴턴으로 돌려 끈이 팽팽할 때: 가닥마다 {T:.0f}, 버팀살)", 1.5 * 2 * T * (Z_R - Z_PL) / X.zmod_axis(X.shell(rib)), X.LIM_X))
    out.append(("도르래 기둥(같은 힘, 버팀살 윗면)", X.post_stress(2 * T * (Z_R - RIB_Z), P_POST, K.FIT_D / 2), X.LIM_X))
    out.append(("키 축 기둥 뿌리(같은 힘으로 끈이 키 손잡이를 당김)", X.post_stress(T * (Z_R - Z_PL), S_R0, K.FIT_D / 2), X.LIM_X))
    out.append(("키 손잡이 막대(같은 힘)", T * (L - HUB_R) / X.zmod_axis(X.shell(sec(th, bar_w(HUB_R)))), X.LIM_P))
    out.append(("도르래 기둥 목(마개를 옆으로 50 뉴턴)", X.post_stress(F * (P_Z1 + 0.6 + CAP_H / 2 - P_Z0), P_JR, K.FIT_D / 2), X.LIM_X))
    out.append(("축받침 뿌리(바퀴를 축 방향으로 50 뉴턴)", 1.5 * F * (HA - Z_PL) / X.zmod_axis(X.shell(sec(2 * B_HW, BL[1] - BL[0]))), X.LIM_X))
    a, s = (WH[0] + WH[1]) / 2 - BL[1], BR[0] - BL[1]
    out.append(("바퀴 가로축 꼬치(바퀴를 50 뉴턴으로 누름)", F * a * (s - a) / s / (math.pi * K.SKEWER_D ** 3 / 32), X.LIM_SK))
    a = (DR[0] + DR[1]) / 2 - BL[1]
    out.append(("바퀴 가로축 꼬치(통을 50 뉴턴으로 누름)", F * a * (s - a) / s / (math.pi * K.SKEWER_D ** 3 / 32), X.LIM_SK))
    return out


def anchor_rows():
    pts = {"키 손잡이 끝": [(*tip(p), T_Z1) for p in range(-36, 37, 12)],
           "마개": [(c[0], c[1], z + CAP_H) for c, z in CAP_AT.values()],
           "바퀴": [(WH[0], AXY, HA + R_W), ((WH[0] + WH[1]) / 2, AXY - R_W, HA), ((WH[0] + WH[1]) / 2, AXY + R_W, HA)],
           "키 판 끝": [(H[0] + BLADE_R, H[1], BLADE_Z1)]}
    return X.anchor_pull(plate_outline(), [K.hole(h) for h in H_PIN] + [PA, PB, H], pts)


# ═════════════════ 검사 ═════════════════
def seen():
    def rope_(psi):
        sh = PITCH_W * psi / 360.0
        return [np.array((XU0 - sh + 0.9 * k, AXY, Z_R + ROPE_D / 2 + 0.05)) for k in range(7)]

    def till_(psi):
        p = phi_of(psi)
        return [np.array((H[0] - r * math.cos(p * DEG), H[1] + r * math.sin(p * DEG), T_Z1 + 0.05)) for r in (40.0, 55.0, 70.0, 85.0)]

    def blade_(psi):
        p = phi_of(psi)
        return [np.array((H[0] + r * math.cos(p * DEG), H[1] - r * math.sin(p * DEG), BLADE_Z1 + 0.05)) for r in (28.0, 38.0, 48.0, 54.0)]

    def solids(psi):
        return [*(m for n, m in statics().items() if n != "뒤판"), *movers(psi).values()]
    eye = X.model_eye((0.2, -5.5, 3.55), (0.0, 0.0, 0.0), (-10.0, 90.0, 35.0), 98.0 / 1.33)
    return X.seen({"통에 감긴 끈": rope_, "키 손잡이": till_, "키 판": blade_}, solids, [-180.0, -90.0, 0.0, 90.0, 180.0], eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = ["O8", H_PA, H_PB, *H_PIN]
    po = plate_outline()
    b = po.bounds
    rows.add("자리: 꼬치가 뒤판 구멍에, 구멍 둘레 살 2 mm 이상, 눈금판이 바닥판 윗면 위와 뒤판 안",
             all(K.name_of(*K.hole(h)) == h for h in holes) and len(set(holes)) == len(holes) and all(po.contains(circ(K.FIT_D / 2 + K.MIN_WALL, K.hole(h))) for h in holes)
             and b[1] >= K.BASE_TOP and b[3] <= K.BOARD_Y[1] and b[0] >= K.BOARD_X[0] and b[2] <= K.BOARD_X[1] and PB[1] - P_OUT >= K.BASE_TOP,
             f"키 축 O8, 도르래 {H_PA}, {H_PB}, 눈금판 {', '.join(H_PIN)}. 눈금판 가로 {b[0]:.0f}에서 {b[2]:.0f}, 세로 {b[1]:.1f}에서 {b[3]:.1f} mm")
    q, h = phi_of(90.0), phi_of(180.0)
    ps = [phi_of(float(p)) for p in range(-180, 181, 15)]
    rows.add("요점 1: 바퀴를 돌리는 방향대로 키가 이쪽저쪽으로 꺾이고, 반 바퀴에 30도 둘레", all(a < b_ for a, b_ in zip(ps, ps[1:])) and abs(h - PHI_MARK) < 1.5 and abs(phi_of(-180.0) + PHI_MARK) < 1.5 and abs(phi_of(0.0)) < 0.05,
             f"바퀴 윗면이 내 쪽으로 가면 먼 쪽 가닥이 감겨 손잡이 끝이 먼 쪽, 키는 내 쪽. 바퀴 4분의 1 바퀴에 키 {q:.1f}도, 반 바퀴에 {h:.1f}도, 반대로 {abs(phi_of(-90.0)):.1f}도와 {abs(phi_of(-180.0)):.1f}도")
    st = slack_table()
    in30 = [v for k, v in st.items() if abs(k) <= 30]
    u0, d0 = lengths(0.0)
    uu, dd = lengths(h)
    rows.add("요점 2: 감긴 만큼 풀림: 키 30도 안에서 두 가닥 길이의 합이 쉬는 자세보다 길어지지 않고(끈이 억지로 안 늘어남) 느슨해지는 양이 1.5 mm 아래",
             max(in30) <= 0.05 and min(in30) >= -1.5 and st[35] > 1.0 and st[-35] > 1.0,
             f"반 바퀴에 감기는 가닥은 {u0 - uu:.1f} mm 짧아지고 풀리는 가닥은 {dd - d0:.1f} mm 길어짐. 합의 변화(키 각마다): "
             + ", ".join(f"{k}도 {st[k]:.2f}" for k in (0, 10, 20, 25, 30, 33, 35)) + " mm(반대쪽도 같음). 33도를 넘으면 길어져 끈이 팽팽해지며 멈춤")
    fr = rope_force()
    Fm = max(fr.values())
    rows.add(f"끈이 통과 도르래를 무는 자리: 손 10 뉴턴(바퀴 둘레, 손잡이 끝, 키 판 끝)일 때 손가락 힘 윗값(끈 당김의 두 배)이 {X.PINCH_LIM:.1f} 뉴턴 아래(끈은 휘어서 굳은 몸으로 셈하지 않음)", 2 * Fm <= X.PINCH_LIM,
             ", ".join(f"{k}에서 밀면 끈 당김 {v:.1f}" for k, v in fr.items()) + f" 뉴턴(가는 끈 1 mm, 축 마찰 0 으로 본 윗값). 두 배 {2 * Fm:.1f} 뉴턴. "
             f"묶을 때의 처음 당김이 {X.PINCH_LIM / 2 - Fm / 2:.1f} 뉴턴 아래일 때. 30도를 넘겨 끈이 팽팽해진 뒤에도 당김은 손 힘의 지렛대 몫을 넘지 않음")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge(list(J.values())), "손가락 끼임: 뒤판, 눈금판, 축받침, 가로축 꼬치, 바퀴, 통과 턱, 도르래, 마개, 키 손잡이, 키 소매와 판(손은 바퀴 둘레, 손잡이 끝, 키 판 끝 가운데 가장 멀리 가는 것)")
    rows.stress(stress_rows(), note="잡고 누르거나 밀고 당기는 힘은 모두 50 뉴턴. 바퀴를 세게 돌려 생기는 끈 당김에서 면실 끈이 먼저 끊어질 수 있음(부품은 버팀으로 셈)")
    rows.pegs(anchor_rows(), len(H_PIN) + 3)
    a0, a1 = psi_of(-33.0), psi_of(33.0)
    poses = [float(v) for v in np.linspace(a0, a1, 45)]
    v, who, n = X.overlap(S0, movers, poses)
    v2, who2 = 0.0, ""
    for p in (-180.0, -90.0, 0.0, 90.0, 180.0):
        t_ = tip(phi_of(p))                              # 끈 구멍 자리(끈이 손잡이를 꿰는 곳)는 잘라 내고 셈
        rp = rope_solid(p) - cyl(HOLE_C, TONGUE_Z1 - 3.0, TONGUE_Z1 + 0.5, t_, 48)
        for nm, o in [*S0.items(), *movers(p).items()]:
            vv = X.hit(rp, o)
            if vv > v2:
                v2, who2 = vv, f"{nm}(바퀴 {p:.0f}도)"
    rows.add("실제 입체끼리 겹침 0(바퀴를 끝에서 끝까지, 끈 다섯 자세)", v <= X.TOL_V and v2 <= 1.0,
             f"{n}자세, 부품 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''}, 끈과 부품 {v2:.3f}{'(' + who2 + ')' if v2 > 1e-6 else ''} 세제곱 mm(도르래 V 홈과 통에 닿는 자리. 끈 구멍 둘레 반지름 2.6 은 잘라 내고 셈)")
    z, xx = (0, 0, 1), (-1, 0, 0)
    m = movers(ASM)
    order = [("눈금판", S0["눈금판"], z, 30.0), *((f"판 꼬치 {h_}", S0[f"판 꼬치 {h_}"], z, 30.0) for h_ in H_PIN),
             ("바퀴와 통", m["바퀴와 통"], z, 50.0), ("바퀴 축 꼬치", S0["바퀴 축 꼬치"], xx, 50.0),
             ("먼 도르래", m["먼 도르래"], z, 20.0), ("가까운 도르래", m["가까운 도르래"], z, 20.0),
             *((n_, S0[n_], z, 70.0) for n_ in ("먼 도르래 꼬치", "먼 도르래 마개", "가까운 도르래 꼬치", "가까운 도르래 마개", "키 축 꼬치")),
             ("키 축과 키", m["키 축과 키"], z, 60.0), ("키 손잡이", m["키 손잡이"], z, 30.0), ("키 축 마개", S0["키 축 마개"], z, 20.0)]
    od = X.assembly([S0["뒤판"]], order)
    bad_ = max(od, key=lambda q_: q_[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    stop = {"바퀴 왼쪽": X.first_stop(m["바퀴와 통"], [S0["눈금판"]], (-1, 0, 0), 4.0), "바퀴 오른쪽": X.first_stop(m["바퀴와 통"], [S0["눈금판"]], (1, 0, 0), 4.0),
            "도르래 위": X.first_stop(m["먼 도르래"], [S0["먼 도르래 마개"]], (0, 0, 1)), "손잡이 위": X.first_stop(m["키 손잡이"], [S0["키 축 마개"]], (0, 0, 1))}
    rows.add("안 빠짐: 축받침이 바퀴를, 마개가 도르래와 키 손잡이를 막음", all(t < 2.0 and w > 0.02 for t, w in stop.values()),
             ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()) + ". 마개와 꼬치의 빠짐은 마찰로 버팀")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 하나가 300 세제곱 cm 아래", max(vol.values()) < 300, ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    ok_len = (all(s_["len"] % 5 == 0 and s_["len"] >= 10 for s_ in SKEWERS) and BOARD_Z0 + SK_PEG <= Z_PL + 1e-6
              and all(SK_Z[n_][2] > CAP_AT[c_][1] + 3.0 and SK_Z[n_][2] < CAP_AT[c_][1] + CAP_H - 3.0 + 0.2 + 1e-6 for n_, c_ in (("키 축 꼬치", "키 축 마개"), ("먼 도르래 꼬치", "먼 도르래 마개"), ("가까운 도르래 꼬치", "가까운 도르래 마개")))
              and W_X0 >= BL[0] and W_X0 + SK_W <= BR[1] and W_X0 + SK_W >= BR[0] + 6.0)
    rows.add("꼬치 길이 5 mm 단위, 마개에 3 mm 넘게 물림, 가로축이 두 축받침에 6 mm 넘게 물림, 판 꼬치는 눈금판 윗면 밖으로 안 나옴", ok_len,
             f"{CUT_TXT}. 키 축 꼬치 끝 {BOARD_Z0 + SK_R}, 도르래 꼬치 끝 {BOARD_Z0 + SK_P}, 가로축 {W_X0:g}에서 {W_X0 + SK_W:g}")
    need = rope_len() / 10 + 16
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    used[SK_P] = used.get(SK_P, 0) + (2 if f"{SK_P} mm 꼬치를" in T[3] else 0)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q_["label"] + " " + q_["pose"] for q_ in PARTS], *[q_["use"] for q_ in SKEWERS], *[b_[0] + b_[1] for b_ in BUY]]
    wrong = [w for w in (*X.Rows.BAD, "뉴턴", "파스칼") if any(w in t_ for t_ in texts)]
    named = {h_ for t_ in T for h_ in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == want and 4 <= len(T) <= 9 and named == set(holes) and need <= CORD_CM
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok,
             f"맞음. 끈은 길 {rope_len() / 10:.0f} cm 와 매듭 16 cm, 준비 {CORD_CM} cm" if ok else f"틀림 {wrong} {used} {want} {named} {need}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(plate=("#dbe3ec", "#475569"), post=("#94a3b8", "#334155"), wheel=("#c79a5f", "#7a5426"), drum=("#8a5a33", "#4a2f18"),
           pulley=("#e8c25a", "#8a6a1a"), cap=("#cbd5e1", "#475569"), tiller=("#4f86c6", "#1e3a5f"), rudder=("#dc4a3a", "#7f1d1d"))
ROPE_COL = "#a0742c"


def top(psi):
    phi = phi_of(psi)
    at = lambda g: affinity.translate(affinity.rotate(g, -phi, origin=(0, 0)), *H)       # noqa: E731
    holes = unary_union([K.fit_hole(*K.hole(h)) for h in H_PIN])
    sh = PITCH_W * psi / 360.0
    pts = rope_path(psi)
    bbox = lambda x, r: box(x[0], AXY - r, x[1], AXY + r)                            # noqa: E731
    return dict(plate=plate_outline().difference(holes), eng=engraving(),
                bearings=unary_union([bbox(BL, B_HW), bbox(BR, B_HW)]),
                wheel=bbox(WH, R_W), drum=unary_union([bbox(FL1, R_FL), bbox(DR, R_DR), bbox(FL2, R_DR + 2.2)]),
                shaft=box(W_X0, AXY - K.SKEWER_D / 2, W_X0 + SK_W, AXY + K.SKEWER_D / 2),
                pulleys=unary_union([circ(P_OUT, PA), circ(P_OUT, PB)]),
                caps=unary_union([circ(CAP_R, PA), circ(CAP_R, PB)]),
                rcap=circ(BIG_CAP_R, H),
                stock=at(circ(S_OUT)), blade=at(blade_plan().difference(circ(S_OUT - 0.5))),
                tiller=at(tiller_plan(False).difference(unary_union([circ(HOLE_C / 2, (-L, 0.0)), circ(HOLE_C / 2, (-L + HOLE_2, 0.0))]))),
                rope=LineString([(p[0], p[1]) for p in pts]).buffer(ROPE_D / 2, 4), sh=sh)


def draw_top(f, g):
    f.path(g["plate"], *COL["plate"], 1.0, 0.95)
    f.path(g["eng"], "#1f2937", "#1f2937", 0.2, 0.85)
    f.path(g["bearings"], *COL["post"], 1.0)
    f.path(g["shaft"], "#d9b47a", "#6b4f2a", 0.8)
    f.path(g["pulleys"], *COL["pulley"], 1.0)
    f.path(g["wheel"], *COL["wheel"], 1.2)
    f.path(g["drum"], *COL["drum"], 1.0)
    f.path(g["blade"], *COL["rudder"], 1.0)
    f.path(g["stock"], *COL["rudder"], 1.0)
    f.path(g["tiller"], *COL["tiller"], 1.0, 0.92)
    f.path(g["rope"], ROPE_COL, "#5c3d0e", 0.6, 1.0)
    f.path(g["caps"], *COL["cap"], 1.0)
    f.path(g["rcap"], *COL["cap"], 1.0)


def side_view(f, ox, oy, s):
    """가까운 쪽에서 본 모습: 가로 x, 세로 z"""
    f.at(ox, oy, s)
    f.path(box(K.BOARD_X[0], -K.BOARD_T, K.BOARD_X[1], 0.0), "#e8d3b0", "#9a7b4f", 1.2)
    f.path(box(-103.0, 0.0, 114.0, Z_PL), *COL["plate"], 1.0)
    for x0, x1 in (BL, BR):
        f.path(box(x0, Z_PL, x1, B_TOP), *COL["post"], 1.0)
    f.path(box(WH[0], HA - R_W, WH[1], HA + R_W), *COL["wheel"], 1.0)
    f.path(box(DR[0], HA - R_DR, DR[1], HA + R_DR), *COL["drum"], 1.0)
    for x0, x1 in (FL1, FL2):
        f.path(box(x0, HA - R_FL, x1, HA + R_FL), *COL["drum"], 1.0)
    f.path(box(PA[0] - P_POST, Z_PL, PA[0] + P_POST, P_Z0), *COL["post"], 1.0, 0.7)
    f.path(box(PA[0] - P_OUT, P_Z0, PA[0] + P_OUT, P_Z1), *COL["pulley"], 1.0)
    f.path(box(H[0] - S_OUT, BLADE_Z0, H[0] + S_OUT, T_Z0), *COL["rudder"], 1.0)
    f.path(box(H[0] + S_OUT - 1, BLADE_Z0, H[0] + BLADE_R, BLADE_Z1), *COL["rudder"], 1.0)
    f.path(box(H[0] - L - 5.5, T_Z0, H[0] - L + 8, TONGUE_Z1), *COL["tiller"], 1.0)
    f.path(box(H[0] - L + 7, T_Z0, H[0] + HUB_R, T_Z1), *COL["tiller"], 1.0, 0.92)
    f.path(box(H[0] - BIG_CAP_R, RS_TOP + 0.2, H[0] + BIG_CAP_R, RS_TOP + 0.2 + CAP_H), *COL["cap"], 1.0)
    f.path(LineString([(H[0] - L, Z_R), (XD0, Z_R)]).buffer(ROPE_D / 2, 4), ROPE_COL, ROPE_COL, 0.4)


def draw_assembly():
    f = K.Fig(1600, 1040)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "바퀴의 윗면을 내 쪽으로 굴리면 먼 쪽 가닥이 감기고 가까운 가닥이 풀려, 키 손잡이는 먼 쪽으로, 키는 내 쪽으로 가요.", "s", "start", px=True)
    f.at(760, 700, 3.4)
    f.board()
    g = top(ASM)
    draw_top(f, g)
    for h in H_PIN:
        f.skewer_end(*K.hole(h), name=h, dy=5.0)
    f.label((WH[0] + WH[1]) / 2, AXY - R_W + 3, -150, 50, "손잡이 바퀴", "end", "s")
    f.label((DR[0] + DR[1]) / 2, AXY - R_DR + 2, -150, 30, "통(드럼)", "end", "s")
    f.label((BL[0] + BL[1]) / 2, AXY + 6, -150, 112, "축받침", "end", "s")
    f.label(PA[0] - 9, PA[1], -150, 160, f"안내 도르래({H_PA})", "end", "s")
    f.label(PB[0] - 9, PB[1], -150, 12, f"안내 도르래({H_PB})", "end", "s")
    f.label(-57.0, 128.0, -150, 134, "끈", "end", "s")
    f.label(-20.0, 94.0, -10, 130, "키 손잡이", "start", "s")
    f.label(H[0], H[1], 134, 130, "넓은 마개와 키 축(O8)", "start", "s")
    f.label(PA[0] + 6, PA[1], -10, 168, "마개", "start", "s")
    f.label(H[0] + 45, H[1], 134, 68, "키", "start", "s")
    f.label(H[0] + 66, H[1], 134, 100, "눈금", "start", "s")
    f.label(47.0, 54.0, 134, 36, "배 꼬리 윤곽 금", "start", "s")
    f.text(40, 790, "가까운 쪽에서 본 모습: 끈은 통 꼭대기 높이로 나가요", "t", "start", px=True)
    side_view(f, 760, 990, 3.0)
    f.label(-84.0, HA + R_W, -130, 62, "바퀴 둘레를 잡아요", "end", "s")
    f.label(-20.0, T_Z1, 0, 68, "키 손잡이", "start", "s")
    f.label(H[0] + 45, BLADE_Z1, 120, 40, "키", "start", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1150)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = dict(bigcap=(850, 850, 4.0), plate=(470, 375, 3.2), wheel=(1000, 250, 4.0), pulley=(1330, 250, 4.0), rudder=(1180, 520, 3.4), tiller=(420, 850, 4.0), cap=(1100, 850, 4.0))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 34, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 40, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1060, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", f"더 살 것: 끈 {CORD_CM} cm 1줄."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = top(ASM)
    plate = [g["plate"].difference(g["eng"]), g["bearings"]]
    wheel = [g["wheel"], g["drum"], g["shaft"]]
    pul = [g["pulleys"].difference(g["caps"]), g["caps"]]
    rud = [g["stock"], g["blade"]]
    till = [g["tiller"].difference(g["rcap"]), g["rcap"]]
    a1 = [*plate]
    a2 = [*a1, *wheel]
    a3 = [*a2, *pul]
    a4 = [*a3, *rud]
    a5 = [*a4, *till]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=plate, sk=H_PIN),
        dict(cap=T[2], old=a1, sk_old=H_PIN, new=wheel, arrows=[(-112.0, 90.0, -101.0, 90.0)]),
        dict(cap=T[3], old=a2, new=pul, sk=[H_PA, H_PB]),
        dict(cap=T[4], old=a3, new=rud, sk=["O8"]),
        dict(cap=T[5], old=a4, new=till),
        dict(cap=T[6], old=a5, new=[g["rope"]]),
        dict(cap=T[7], old=[*a5, g["rope"]], arrows=[(-72.0, 62.0, -60.0, 84.0)], text=[(-30, 62, "끈 두 끝을 위에서 매듭")]),
        dict(cap=T[8], old=[*a5, g["rope"]], arrows=[(-95.0, 112.0, -95.0, 68.0), (-44.0, 100.0, -40.0, 130.0), (104.0, 80.0, 100.0, 55.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(눕힌 뒤판)", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    return dict(turn=0, view=dict(az=24, el=20), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("plate", S_["눈금판"]), *(sk_(SK_PEG, h, S_[f"판 꼬치 {h}"]) for h in H_PIN)]),
        dict(text=T[2], add=[pr("wheel", m["바퀴와 통"]), sk_(SK_W, "", S_["바퀴 축 꼬치"])]),
        dict(text=T[3], add=[pr("pulley", m["먼 도르래"]), pr("pulley", m["가까운 도르래"]), sk_(SK_P, H_PA, S_["먼 도르래 꼬치"]), sk_(SK_P, H_PB, S_["가까운 도르래 꼬치"]),
                             pr("cap", S_["먼 도르래 마개"]), pr("cap", S_["가까운 도르래 마개"])]),
        dict(text=T[4], add=[sk_(SK_R, "O8", S_["키 축 꼬치"]), pr("rudder", m["키 축과 키"])]),
        dict(text=T[5], add=[pr("tiller", m["키 손잡이"]), pr("bigcap", S_["키 축 마개"])]),
        dict(text=T[6], add=[dict(kind="buy", label=f"끈 {CORD_CM} cm", solid=rope_solid(ASM))]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
