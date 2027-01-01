# 390 흔들림을 회전으로 바꾸는 장치 — 출력만으로 만들기(구멍판, 세운 뒤판 정면 그대로)
# 레버를 흔들면 아래 반원 A 에 맨 끈 C(바르게)가 앞 도르래를 같은 쪽으로, 끈 D(엇걸어)가 뒤 도르래를 반대쪽으로 돌린다.
# 두 도르래는 플라이휠 축에 헐겁고, 걸쇠 둘이 축에 꽉 끼운 래칫 둘을 반시계로만 민다: 레버가 갈 때도 올 때도 플라이휠은 반시계.
# 원본: src/mm507/models/m390.ts, 설계표 docs/mm507-sheets/390.md.
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 반시계가 +. x: 앞 도르래 각(레버 각 = x / RATIO), f: 플라이휠 각.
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

NO = 390
NAME = "흔들림을 회전으로 바꾸는 장치"
MODEL = "m390"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_A, H_F = "K15", "K4"                                  # 받침점 a, 플라이휠 축
A, F = K.hole(H_A), K.hole(H_F)                         # (0, 160), (0, 50)
H = A[1] - F[1]
H_PADS = [["F7", "E7", "F8"], ["P7", "Q7", "P8"], ["F2", "E2", "F1"], ["P2", "Q2", "P1"]]     # 살창 덮개의 발 넷
H_LID = [h for g_ in H_PADS for h in g_]
H_BASE = ["D15", "R15", "D14", "R14", "H15", "N15", "G14", "O14", "H13", "N13", "I12", "M12", "K13", "K11"]    # 받침판
RA, RD = 60.0, 25.0                                     # 반원 A 와 도르래의 끈 가운데 반지름
RATIO = RA / RD
PIT, NT = 30.0, 12                                      # 래칫 이
HALF = 37.5                                             # 도르래가 가운데에서 한쪽으로 도는 각
SWING = 2 * HALF                                        # 도르래가 한 번에 도는 각(이 2.5 칸)
B_LIM = HALF / RATIO                                    # 레버 흔들림(한쪽)
ROPE_D = 1.5
V_APEX = (ROPE_D / 2) * math.sqrt(2.0)
G_OPEN = math.degrees(math.acos((RA - RD) / H))         # 바르게 건 끈의 접점 각(아래에서)
G_CROSS = math.degrees(math.acos((RA + RD) / H))        # 엇건 끈의 접점 각
K_CL, K_CR, K_DL, K_DR = 180.5, 359.5, 190.0, 350.0     # 반원에 끈을 묶는 각

# ═════════════════ 앞뒤 ═════════════════
Z_FW0, Z_FW1, R_FW = 1.0, 7.0, 35.0                     # 플라이휠
Z_COL = 8.0
Z_D0, Z_D1 = 8.2, 21.0                                  # 뒤 도르래(끈 D, 홈 둘)
ZC, ZW = 12.2, 17.8                                     # 끈 D 의 두 가닥
GH = 2.4
R_FL = RD - V_APEX + GH
RIM_IN = 18.7                                           # 앞 도르래 테의 안 반지름
TUBE_R, BORE2 = 7.0, 7.35
HEX_A, HEX_CUT = 10.0, 10.15
Z_R20, Z_R21 = 21.3, 25.8                               # 뒤 래칫과 뒤 걸쇠
PIN2_TOP = 25.7
BUSH_R, BORE1 = 8.0, 8.35
Z_BU0, Z_BU1 = 25.8, 33.3                               # 사이 통
Z_E0, Z_E1 = 26.1, 33.0                                 # 앞 도르래(끈 C)
ZF = 29.6
Z_R10, Z_R11 = 33.3, 38.3                               # 앞 래칫과 앞 걸쇠
JR, JB, Z_J1 = 5.0, 5.35, 42.3                          # 축 끝 돌기와 덮개의 받침 구멍
Z_L0, Z_L1 = 39.0, 48.0                                 # 덮개 앞판
Z_WALL = 7.6
LID_IN, LID_OUT = 30.0, 32.2
SLOT_W, RIB, SLOT_OFF = 9.2, 2.4, 0.12
PAD_R = 5.2                                             # 덮개 발 둥근 끝
Z_A0, Z_A1 = 8.6, 34.4                                  # 반원 A
Z_BAR = 22.0                                            # 레버 막대 뒤
R_IN, R_OUT = 49.0, RA - V_APEX + GH
BAR_X, BAR_Y0, BAR_Y1, HUB_R = 64.0, 2.6, 15.0, 16.0
AX_R, AX_BORE = 11.0, 11.35                             # 받침점 통
Z_AX1, Z_PIN, PIN_L = 44.0, 37.75, 30                      # 받침점 통 앞 끝, 레버를 막는 빗장 꼬치
Z_PL, PL_R, PL_TOP = 6.0, 46.0, 11.5                    # 받침판
WING_X = 76.0                                           # 레버 끝 아래까지 뻗은 날개
SK_F, SK_P, SK_LID, SK_BASE = 40, 35, 50, 15

# ═════════════════ 래칫과 걸쇠(1 앞, 2 뒤) ═════════════════
RN = 1.2
PIN_R, BOSS_R, KNEE_R, ARM_W = 4.0, 6.5, 4.25, 4.25
PW = {1: dict(rt=12.2, rr=10.0, s=20.0, pa=5.0, knee=18.0, psi=0.0, z=(Z_R10, Z_R11)),
      2: dict(rt=14.6, rr=12.4, s=22.0, pa=10.0, knee=20.4, psi=45.0, z=(Z_R20, Z_R21))}


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def rot(p, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def rev(pts, n=160):
    return mf.CrossSection([pts]).revolve(n)


def pin_of(i):
    """걸쇠 핀(도르래 좌표, 돌리기 전)"""
    return pol(PW[i]["s"], PW[i]["pa"])


def seat(i):
    """코 원이 곧은 면(60도)과 그 앞 비탈에 함께 닿는 가운데"""
    rt, rr = PW[i]["rt"], PW[i]["rr"]
    u = (math.cos(2 * PIT * DEG), math.sin(2 * PIT * DEG))
    n = (u[1], -u[0])
    a = (rt * math.cos(PIT * DEG), rt * math.sin(PIT * DEG))
    b = (rr * u[0], rr * u[1])
    e = (b[0] - a[0], b[1] - a[1])
    m = (-e[1] / math.hypot(*e), e[0] / math.hypot(*e))
    if m[0] * a[0] + m[1] * a[1] < 0:
        m = (-m[0], -m[1])
    t = (RN + 0.02 - (RN + 0.02) * (n[0] * m[0] + n[1] * m[1]) + a[0] * m[0] + a[1] * m[1]) / (u[0] * m[0] + u[1] * m[1])
    return (t * u[0] + (RN + 0.02) * n[0], t * u[1] + (RN + 0.02) * n[1])


N0 = {i: seat(i) for i in (1, 2)}


@lru_cache(None)
def ratchet_plan(i):
    pts = []
    for k in range(NT):
        pts += [pol(PW[i]["rr"], k * PIT), pol(PW[i]["rt"], k * PIT)]
    return Polygon(pts)


@lru_cache(None)
def pawl_plan(i):
    """걸쇠(핀이 원점, 도르래 각 0 에서 닿은 자세)"""
    s, knee = pin_of(i), pol(PW[i]["knee"], PW[i]["pa"] + 30.0)
    k, n = (knee[0] - s[0], knee[1] - s[1]), (N0[i][0] - s[0], N0[i][1] - s[1])
    g = unary_union([circ(BOSS_R), LineString([(0, 0), k]).buffer(ARM_W, 16), unary_union([circ(KNEE_R, k, 48), circ(RN, n, 48)]).convex_hull])
    return g.buffer(0.6, 16).buffer(-0.6, 16).difference(circ(PIN_R + 0.25, n=64))


@lru_cache(8192)
def pawl_d(i, rho, e=0.0):
    """도르래가 래칫보다 rho 도 앞설 때, 제 무게로 래칫에 얹힌 걸쇠가 핀 둘레로 돈 각(닿은 자세 0, - 는 들림)"""
    r = ratchet_plan(i).buffer(e) if e else ratchet_plan(i)
    pw = pawl_plan(i).buffer(e) if e else pawl_plan(i)
    w = rot(pin_of(i), rho)

    def bad(d):
        return put(pw, rho + d, w).intersection(r).area > 1e-3
    d = -40.0
    if bad(d):
        raise RuntimeError(f"걸쇠 {i} 가 들려도 겹침 {rho}")
    while d < 14.0 and not bad(d + 1.0):
        d += 1.0
    lo, hi = d, d + 1.0
    for _ in range(9):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if bad(m) else (m, hi)
    return lo


# ═════════════════ 움직임 ═════════════════
def drive(t, up=True):
    """(앞 도르래 각 x, 플라이휠 각 f). up: 레버가 반시계로(오른쪽 끝이 올라감), 아니면 시계로. t = 0 에서 SWING"""
    return (-HALF + t, -HALF + t) if up else (HALF - t, HALF + t)


def rho_of(i, t, up=True):
    x, f = drive(t, up)
    q = x if i == 1 else -x
    return PW[i]["psi"] + q - f


RHO_STEP = 0.2


@lru_cache(None)
def lift_table(i, e):
    """한 이 칸(30도)을 0.2도마다 푼 걸쇠 각"""
    rs = np.arange(0.0, PIT + RHO_STEP / 2, RHO_STEP)
    return rs, np.array([pawl_d(i, float(r), e) for r in rs])


def lift(i, t, up=True, e=0.0):
    rs, ds = lift_table(i, e)
    r = round(rho_of(i, t, up) % PIT, 6) % PIT
    return float(np.interp(r, rs, ds))


def qq(i, x):
    return x if i == 1 else -x


def pawl_pose(i, t, up=True, e=0.0):
    """(돌린 각, 핀 자리)"""
    a = PW[i]["psi"] + qq(i, drive(t, up)[0])
    w = rot(pin_of(i), a)
    return a + lift(i, t, up, e), (F[0] + w[0], F[1] + w[1])


def beta(x):
    return x / RATIO


# ═════════════════ 평면 윤곽 ═════════════════
def sector(r0, r1, a0, a1, n=60):
    a = np.linspace(a0, a1, n)
    return Polygon([pol(r1, t) for t in a] + [pol(r0, t) for t in a[::-1]])


def lever_ring():
    return sector(R_IN, R_OUT, 166.0, 374.0, 90)


def lever_bar():
    return unary_union([box(-BAR_X, BAR_Y0, BAR_X, BAR_Y1), circ(HUB_R)]).buffer(1.0, 8).buffer(-1.0, 8)


def lever_plan():
    return unary_union([lever_ring(), lever_bar()])


def knot_slot(a, r0=53.0, r1=70.0):
    return affinity.rotate(unary_union([box(r0, -0.9, r1, 0.9), circ(1.7, (r0, 0.0), 32)]), a, origin=(0, 0))


def pad_plan(g, r=PAD_R):
    return unary_union([circ(r, (K.hole(h)[0] - F[0], K.hole(h)[1] - F[1])) for h in g]).convex_hull


def lid_outline():
    """덮개 앞판의 바깥(플라이휠 축이 원점)"""
    arms = []
    for g in H_PADS:
        p = pad_plan(g, 5.5)
        c = (p.centroid.x, p.centroid.y)
        arms.append(unary_union([LineString([pol(LID_IN - 1.0, math.degrees(math.atan2(c[1], c[0]))), c]).buffer(4.5, 16), p]))
    return unary_union([circ(LID_OUT, n=192), *arms])


def lid_slots():
    reg = circ(LID_IN - 1.0).difference(circ(9.5))
    out, p = [], SLOT_W + RIB
    for k in range(-4, 5):
        x = (k + SLOT_OFF) * p
        g = box(x - SLOT_W / 2, -40, x + SLOT_W / 2, 40).intersection(reg)
        out += [v for v in getattr(g, "geoms", [g]) if v.area > 20]
    return unary_union(out).buffer(-0.5, 8).buffer(0.5, 8)


def strands():
    """곧은 끈 네 가닥(세계 좌표 평면): (이름, 반원 쪽 접점, 도르래 쪽 접점, z)"""
    return [("C 왼", pol(RA, 270 - G_OPEN, A), pol(RD, 270 - G_OPEN, F), ZF), ("C 오른", pol(RA, 270 + G_OPEN, A), pol(RD, 270 + G_OPEN, F), ZF),
            ("D 왼", pol(RA, 270 - G_CROSS, A), pol(RD, 90 - G_CROSS, F), ZC), ("D 오른", pol(RA, 270 + G_CROSS, A), pol(RD, 90 + G_CROSS, F), ZW)]


def lid_wall_slots():
    """덮개 벽의 끈 틈(축이 원점)"""
    out = [LineString([(b[0] - F[0], b[1] - F[1]), (a[0] - F[0], a[1] - F[1])]).buffer(2.4, 8) for _, a, b, _ in strands()]
    return unary_union(out).intersection(circ(LID_OUT + 2.0).difference(circ(LID_IN - 2.0)))


def flywheel_mark():
    return affinity.rotate(box(30.8, -1.8, 37.0, 1.8), 12.0, origin=(0, 0))


def drum1_mark():
    return affinity.rotate(box(21.0, -1.6, 24.0, 1.6), 100.0, origin=(0, 0))


def drum2_mark():
    return affinity.rotate(box(15.6, -1.8, 20.0, 1.8), 285.0, origin=(0, 0))


def spokes():
    s = [affinity.rotate(box(BORE1 + 1.0, -2.0, 21.0, 2.0), a, origin=(0, 0)) for a in (PW[1]["pa"], 200.0)]
    return unary_union([circ(11.5), *s, circ(PIN_R, pin_of(1)).intersection(circ(23.8))])


def drum_slot(a, r0):
    return affinity.rotate(unary_union([box(r0, -0.9, 32.0, 0.9), circ(1.7, (r0, 0.0), 32)]), a, origin=(0, 0))


def plate_plan():
    """받침판(받침점이 원점)"""
    return unary_union([circ(PL_R, n=192).intersection(box(-60, -60, 60, PL_TOP)), box(-WING_X, -15.0, WING_X, PL_TOP).buffer(-3, 8).buffer(3, 8)])


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def flywheel_local():
    m = cyl(R_FW, Z_FW0, Z_FW1, n=256) + cyl(10.0, Z_FW1 - 0.01, Z_COL) + cyl(TUBE_R, Z_COL - 0.01, Z_D1, n=128)
    m += K.prism(K.hex_shape(0, 0, HEX_A), Z_D1 - 0.01, Z_R11) + cyl(JR, Z_R11 - 0.01, Z_J1)
    m -= K.prism(flywheel_mark(), Z_FW1 - 1.0, Z_FW1 + 1.0)
    return m - cyl(K.TURN_D / 2, -1.0, 60.0, n=64)


@lru_cache(None)
def ratchet_local(i):
    z0, z1 = PW[i]["z"]
    return K.prism(ratchet_plan(i).difference(K.hex_shape(0, 0, HEX_CUT)), z0, z1)


@lru_cache(None)
def bush_local():
    return K.prism(circ(BUSH_R, n=128).difference(K.hex_shape(0, 0, HEX_CUT)), Z_BU0, Z_BU1)


@lru_cache(None)
def drum2_local():
    r0 = RD - V_APEX
    prof = [(BORE2, Z_D0), (R_FL, Z_D0), (R_FL, ZC - GH), (r0, ZC), (R_FL, ZC + GH), (R_FL, ZW - GH), (r0, ZW), (R_FL, ZW + GH), (R_FL, Z_D1), (BORE2, Z_D1)]
    m = rev(prof)
    m += cyl(PIN_R, Z_D1 - 0.01, PIN2_TOP, rot(pin_of(2), PW[2]["psi"]), 64)
    m -= K.prism(unary_union([drum_slot(230.0, 20.5), drum_slot(310.0, 20.5)]), Z_D0 - 1.0, Z_D1 + 1.0)
    return m - K.prism(drum2_mark(), Z_D1 - 1.0, Z_D1 + 1.0) ^ cyl(40.0, 0.0, PIN2_TOP)


@lru_cache(None)
def drum1_local():
    r0 = RD - V_APEX
    prof = [(RIM_IN, Z_E0), (R_FL, Z_E0), (R_FL, ZF - GH), (r0, ZF), (R_FL, ZF + GH), (R_FL, Z_E1), (RIM_IN, Z_E1)]
    m = rev(prof) + K.prism(spokes(), Z_E0, Z_E1)
    m -= cyl(BORE1, 0.0, 60.0, n=96)
    m += cyl(PIN_R, Z_E1 - 0.01, Z_L0 - 0.4, pin_of(1), 64)
    m -= K.prism(drum_slot(270.0, 22.5), Z_E0 - 1.0, Z_E1 + 0.005)
    return m - K.prism(drum1_mark(), Z_E1 - 1.0, Z_E1 + 0.005)


@lru_cache(None)
def pawl_local(i):
    return K.prism(pawl_plan(i), *PW[i]["z"])


def groove_tool(c_r, z, a0, a1):
    r0 = c_r - V_APEX
    m = rev([(r0, z), (r0 + GH + 0.6, z - GH - 0.6), (r0 + GH + 0.6, z + GH + 0.6)], 256)
    wedge = K.prism(Polygon([(0, 0)] + [pol(90.0, a) for a in np.linspace(a0, a1, 24)]), 0.0, 50.0)
    return m ^ wedge


@lru_cache(None)
def lever_local():
    """레버와 반원 A 한 몸(받침점이 원점)"""
    m = K.prism(lever_ring(), Z_A0, Z_A1) + K.prism(lever_bar(), Z_BAR, Z_A1)
    for z in (ZC, ZW, ZF):
        m -= groove_tool(RA, z, 178.0, 362.0)
    for a in (K_CL, K_CR, K_DL, K_DR):
        m -= K.prism(knot_slot(a), 0.0, 50.0)
    return m - cyl(AX_BORE, -1.0, 60.0, n=128)


def teardrop_x(r, half):
    """x 축 방향의 가로 구멍. 뽑을 때 위(+z)가 45도 지붕이 되는 물방울 꼴"""
    c = r * math.cos(45.0 * DEG)
    g = unary_union([circ(r, n=64), Polygon([(-c, c), (-r * math.sqrt(2.0), 0.0), (-c, -c)])])
    return K.prism(g, -half, half).rotate((0.0, 90.0, 0.0))


@lru_cache(None)
def base_local():
    """받침판과 받침점 통(받침점이 원점)"""
    m = K.prism(plate_plan(), 0.0, Z_PL) + cyl(AX_R, Z_PL - 0.01, Z_AX1, n=128)
    for h in H_BASE:
        c = (K.hole(h)[0] - A[0], K.hole(h)[1] - A[1])
        m -= cyl(K.FIT_D / 2, -1.0, -K.BOARD_T + SK_BASE + 0.3, c, 64)
    m -= teardrop_x(K.FIT_D / 2, 20.0).translate((0.0, 0.0, Z_PIN))
    return m - cyl(K.FIT_D / 2, -1.0, 60.0, n=64)


@lru_cache(None)
def lid_local():
    """살창 덮개(축이 원점): 앞판, 둘레벽, 발 넷, 축 끝을 받는 가운데 통"""
    face = lid_outline().difference(lid_slots())
    m = K.prism(face, Z_L0, Z_L1)
    ring = circ(LID_OUT, n=192).difference(circ(LID_IN, n=192))
    m += K.prism(ring, Z_WALL, Z_L0 + 0.01) - K.prism(lid_wall_slots(), 0.0, ZF + 2.0)
    m += cyl(9.0, Z_L0 - 0.4, Z_L0 + 0.01)
    for g in H_PADS:
        m += K.prism(pad_plan(g), 0.0, Z_L0 + 0.01)
    for h in H_LID:
        c = (K.hole(h)[0] - F[0], K.hole(h)[1] - F[1])
        m -= cyl(K.FIT_D / 2, -1.0, Z_L1 + 1.0, c, 64)
    return m - cyl(JB, 0.0, Z_J1 + 0.5, n=96)


def pin_solid():
    """받침점 통의 가로 구멍에 꽂는 빗장 꼬치(세계 좌표)"""
    return sk((0.0, 0.0), 0.0, float(PIN_L)).rotate((0.0, 90.0, 0.0)).translate((A[0] - PIN_L / 2, A[1], Z_PIN))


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


def at_f(m, a=0.0):
    return m.rotate((0.0, 0.0, a)).translate((F[0], F[1], 0.0))


def at_a(m, a=0.0):
    return m.rotate((0.0, 0.0, a)).translate((A[0], A[1], 0.0))


def pawl_at(i, t, up):
    a, c = pawl_pose(i, t, up)
    return pawl_local(i).rotate((0.0, 0.0, a)).translate((c[0], c[1], 0.0))


# ── 끈 ──
def cords(x):
    """끈 세 가닥의 점들: C(바르게, 한 가닥), D 왼, D 오른"""
    b = beta(x)

    def arc(c, r, a0, a1, z, n=24):
        return [(*pol(r, a, c), z) for a in np.linspace(a0, a1, n)]
    c = arc(A, RA, K_CL + b, 270 - G_OPEN, ZF, 10) + arc(F, RD, 270 - G_OPEN, 270 + G_OPEN, ZF, 30) + arc(A, RA, 270 + G_OPEN, K_CR + b, ZF, 10)
    dl = arc(A, RA, K_DL + b, 270 - G_CROSS, ZC, 14) + arc(F, RD, 90 - G_CROSS, -50.0 - x, ZC, 30)
    dr = arc(A, RA, K_DR + b, 270 + G_CROSS, ZW, 14) + arc(F, RD, 90 + G_CROSS, 230.0 - x, ZW, 30)
    return {"끈 C": c, "끈 D 왼": dl, "끈 D 오른": dr}


def cord_halves(x):
    """도르래에 묶은 곳에서 양쪽 매듭까지의 길이(레버가 돌아도 같아야 팽팽함)"""
    b = beta(x)
    st = {n: math.dist(a, c) for n, a, c, _ in strands()}
    q1, q2 = x, -x
    return [RA * (270 - G_OPEN - (K_CL + b)) * DEG + st["C 왼"] + RD * (270 + q1 - (270 - G_OPEN)) * DEG,
            RA * (K_CR + b - (270 + G_OPEN)) * DEG + st["C 오른"] + RD * ((270 + G_OPEN) - (270 + q1)) * DEG,
            RA * (270 - G_CROSS - (K_DL + b)) * DEG + st["D 왼"] + RD * ((90 - G_CROSS) - (-50.0 + q2)) * DEG,
            RA * (K_DR + b - (270 + G_CROSS)) * DEG + st["D 오른"] + RD * ((230.0 + q2) - (90 + G_CROSS)) * DEG]


def rope_solid(pts):
    s = mf.Manifold.sphere(ROPE_D / 2 - 0.06, 10)
    parts = [mf.Manifold.batch_hull([s.translate(tuple(float(v) for v in a)), s.translate(tuple(float(v) for v in b))]) for a, b in zip(pts, pts[1:])]
    return mf.Manifold.batch_boolean(parts, mf.OpType.Add)


# ═════════════════ 서 있는 것, 움직이는 것 ═════════════════
@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "살창 덮개": at_f(lid_local()), "받침판": at_a(base_local()), "빗장 꼬치": pin_solid(),
         "플라이휠 축 꼬치": sk(F, -K.BOARD_T, -K.BOARD_T + SK_F), "받침점 꼬치": sk(A, -K.BOARD_T, -K.BOARD_T + SK_P)}
    for h in H_LID:
        d[f"덮개 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_LID)
    for h in H_BASE:
        d[f"받침 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_BASE)
    return d


def movers(s):
    """s: (t, 반시계로 가는 중)"""
    t, up = s
    x, f = drive(t, up)
    return {"레버": at_a(lever_local(), beta(x)), "플라이휠": at_f(flywheel_local(), f), "뒤 도르래": at_f(drum2_local(), -x), "뒤 래칫": at_f(ratchet_local(2), f),
            "뒤 걸쇠": pawl_at(2, t, up), "사이 통": at_f(bush_local(), f), "앞 도르래": at_f(drum1_local(), x), "앞 걸쇠": pawl_at(1, t, up), "앞 래칫": at_f(ratchet_local(1), f)}


ASM = (HALF, True)                                      # 조립 그림 자세: 레버 가운데


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """플라이휠과 도르래는 둥근 몸이라 서 있는 원으로 넣음(앞 도르래의 창과 살은 덮개 속). 걸쇠 핀은 도르래 원 안, 받침 꼬치는 받침판 안"""
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    atF = lambda g: affinity.translate(g, *F)                                   # noqa: E731
    atA = lambda g: affinity.translate(g, *A)                                   # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "살창 덮개": ("fix", fat(atF(lid_outline())), Z_L1),
            "받침판": ("fix", fat(atA(plate_plan())), Z_PL),
            "받침점 통": ("fix", fat(circ(AX_R, A)), Z_AX1),
            "빗장 꼬치": ("fix", fat(box(A[0] - PIN_L / 2, A[1] - K.SKEWER_D / 2, A[0] + PIN_L / 2, A[1] + K.SKEWER_D / 2)), Z_PIN + K.SKEWER_D / 2),
            "레버": ("B", fat(lever_plan()), Z_A1),
            "앞 도르래": ("fix", fat(circ(R_FL, F)), Z_E1),
            "앞 걸쇠": ("P", fat(pawl_plan(1)), Z_R11),
            "뒤 걸쇠": ("Q", fat(pawl_plan(2)), Z_R21),
            "앞 래칫": ("W", fat(ratchet_plan(1)), Z_R11),
            "뒤 래칫": ("W", fat(ratchet_plan(2)), Z_R21),
            "플라이휠": ("fix", fat(circ(R_FW, F, n=192)), Z_FW1)}


def pose(t, up, e):
    x, f = drive(t, up)
    return {"B": (beta(x), A), "P": pawl_pose(1, t, up, e), "Q": pawl_pose(2, t, up, e), "W": (f, F)}


# 손이 가장 멀리 가는 자리: 플라이휠 둘레를 거꾸로 돌릴 때 = 레버 좌표에서 반지름 R_FW * RATIO(레버 끝 64 보다 큼)
R_HAND = R_FW * RATIO
SAME = "레버 각, 도르래 각, 플라이휠 각은 끈 길이와 이 칸으로 정해지고 뽑기 오차에 안 바뀜(걸쇠만 오차마다 풂)"


def pinch_paths():
    hand = [("B", (R_HAND, 0.0))]
    return [X.Path("레버가 반시계로", lambda t, e: pose(t, True, e), 0.0, SWING, "oneway", hand=hand, same=SAME),
            X.Path("레버가 시계로", lambda t, e: pose(t, False, e), 0.0, SWING, "oneway", hand=hand, same=SAME)]


def finger_solids(path, t, e):
    s = (t, path == "레버가 반시계로")
    return [*statics().values(), *movers(s).values()]


WHY_FREE = "꼬치와 통, 끈으로 정해진 자리. 놀음은 윤곽 오차 0.3 안"
G_PLAY = [(0.0, 0.25, 0.0), (0.0, -0.25, 0.0), (0.0, 0.0, 0.25), (0.0, 0.0, -0.25)]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, pinch_paths(), plays={"B": G_PLAY}, no_play={g: WHY_FREE for g in "PQW"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 부품, 꼬치 ═════════════════
PARTS = [
    dict(file="390-flywheel.stl", label="플라이휠(원판, 축 통, 육각 축이 한 몸)", count=1, make=lambda: flat_make(flywheel_local()), pose="원판을 바닥에 놓고 축이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 40퍼센트"),
    dict(file="390-drum2.stl", label="뒤 도르래(홈 둘, 걸쇠 핀과 한 몸)", count=1, make=lambda: flat_make(drum2_local()), pose="핀이 위로 서게 눕혀 뽑아요(서포트 없이). 벽 6겹, 채움 30퍼센트, 파란색"),
    dict(file="390-ratchet2.stl", label="뒤 래칫 바퀴(큰 것)", count=1, make=lambda: flat_make(ratchet_local(2)), pose="눕혀 뽑아요. 벽 4겹, 채움 60퍼센트, 밝은 색"),
    dict(file="390-pawl2.stl", label="뒤 걸쇠(긴 것)", count=1, make=lambda: flat_make(pawl_local(2)), pose="눕혀 뽑아요. 벽 4겹, 채움 60퍼센트, 빨간색"),
    dict(file="390-bush.stl", label="사이 통", count=1, make=lambda: flat_make(bush_local()), pose="세워 뽑아요. 벽 4겹"),
    dict(file="390-drum1.stl", label="앞 도르래(살 둘, 걸쇠 핀과 한 몸)", count=1, make=lambda: flat_make(drum1_local()), pose="뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이). 벽 6겹, 채움 40퍼센트, 주황색"),
    dict(file="390-pawl1.stl", label="앞 걸쇠(짧은 것)", count=1, make=lambda: flat_make(pawl_local(1)), pose="눕혀 뽑아요. 벽 4겹, 채움 60퍼센트, 빨간색"),
    dict(file="390-ratchet1.stl", label="앞 래칫 바퀴(작은 것)", count=1, make=lambda: flat_make(ratchet_local(1)), pose="눕혀 뽑아요. 벽 4겹, 채움 60퍼센트, 밝은 색"),
    dict(file="390-lid.stl", label="살창 덮개(발 넷과 한 몸)", count=1, make=lambda: flat_make(flip(lid_local())), pose="앞판을 바닥에 놓고 벽과 발이 위로 가게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="390-base.stl", label="받침판(받침점 통과 한 몸)", count=1, make=lambda: flat_make(base_local()), pose="판을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이). 벽 6겹, 채움 40퍼센트"),
    dict(file="390-lever.stl", label="레버와 반원 A(한 몸)", count=1, make=lambda: flat_make(flip(lever_local())), pose="앞면을 바닥에 놓고 반원이 위로 솟게 뽑아요(서포트 없이). 벽 4겹, 채움 30퍼센트, 나무색"),
]
SKEWERS = [
    dict(len=SK_F, count=1, use="플라이휠 축", at=[H_F]),
    dict(len=SK_LID, count=len(H_LID), use="살창 덮개를 뒤판에", at=list(H_LID)),
    dict(len=SK_P, count=1, use="받침점 a", at=[H_A]),
    dict(len=PIN_L, count=1, use="레버를 막는 빗장(받침점 통의 가로 구멍)"),
    dict(len=SK_BASE, count=len(H_BASE), use="받침판을 뒤판에", at=list(H_BASE)),
]
RINGS = {}
CORD_CM = 100
BUY = [("끈(지름 1.5 mm 안팎의 안 늘어나는 면실)", f"{CORD_CM} cm(세 가닥으로 잘라 써요)")]
N_LONG = len(H_LID)
CUT_TXT = f"{SK_LID} mm {N_LONG}개, {SK_F} mm 1개, {SK_P} mm 1개, {PIN_L} mm 1개, {SK_BASE} mm {len(H_BASE)}개"


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="레버를 흔들면 아래의 반원 A 도 함께 흔들려요. 반원에서 끈 두 벌이 내려와 플라이휠 축에 헐겁게 끼운 도르래 두 개를 돌아요. "
              "끈 C 는 바르게 걸려 앞 도르래를 레버와 같은 쪽으로, 끈 D 는 엇걸려 뒤 도르래를 반대쪽으로 돌려요. 그래서 두 도르래는 늘 서로 반대로 돌아요. "
              "도르래마다 걸쇠가 있고, 축에는 래칫 바퀴 두 개가 꽉 끼워져 있어요. 걸쇠는 반시계로 갈 때만 이를 밀고, 거꾸로 갈 때는 딸깍 넘어가요. "
              "레버를 왼쪽으로 기울일 때는 앞 걸쇠가, 오른쪽으로 기울일 때는 뒤 걸쇠가 밀어서 플라이휠은 갈 때도 올 때도 반시계로 돌아요.",
    steps=[
        f"꼬치를 {CUT_TXT}로 잘라 끝을 사포로 다듬어요. 플라이휠 원판의 홈과 두 도르래 앞면의 홈을 사인펜으로 칠해 눈금을 만들어요.",
        f"{SK_F} mm 꼬치 1개를 {H_F} 구멍에 끝까지 꽂고 플라이휠을 원판이 뒤로 가게 끼워요. 끈 30 cm 두 가닥(끈 D)의 끝에 매듭을 지어 뒤 도르래의 두 틈에 하나씩 걸고, 뒤 도르래를 핀이 앞으로 가게 축 통에 끼워요.",
        "육각 축에 큰 래칫 바퀴를 끼우고, 긴 빨간 걸쇠를 뒤 도르래 핀에 끼워 코가 이에 얹히게 해요. 이어서 사이 통을 끼워요.",
        "끈 40 cm(끈 C)의 가운데에 매듭을 지어 앞 도르래 아래 틈에 매듭이 앞으로 오게 걸어요. 앞 도르래를 사이 통에 끼우고, 짧은 걸쇠를 앞 핀에 끼운 뒤 작은 래칫 바퀴를 육각 축에 눌러 끼워요.",
        f"살창 덮개를 앞에서 씌우며 끈을 덮개 벽의 틈으로 빼요. 축 끝이 덮개 가운데 구멍에 들어가요. {SK_LID} mm 꼬치 12개를 {', '.join(H_LID)} 구멍에 덮개 발을 지나 끝까지 꽂아요.",
        f"받침판을 통이 {H_A} 구멍에 맞게 대고 {SK_BASE} mm 꼬치 14개를 {', '.join(H_BASE)} 구멍에 꽂아요.",
        f"{SK_P} mm 꼬치 1개를 받침판 통 가운데로 {H_A} 구멍에 끝까지 꽂아요. 레버를 통에 끼우고, {PIN_L} mm 꼬치 1개를 통의 가로 구멍에 양쪽이 같게 나오도록 꽂아 레버를 막아요.",
        "끈 D 는 도르래 오른쪽에서 나온 가닥을 반원의 왼쪽 끝에, 도르래 왼쪽에서 나온 가닥을 오른쪽 끝에 매서 앞뒤로 엇갈리게 해요(반원의 뒤 홈). 끈 C 는 왼쪽 가닥을 왼쪽 끝에, 오른쪽 가닥을 오른쪽 끝에 매요(앞 홈). 레버를 수평으로 두고 모두 팽팽하게 매요.",
        "레버의 양쪽 끝을 번갈아 천천히 눌러 살짝 흔들어요. 앞 도르래와 뒤 도르래 눈금이 서로 반대로 가고, 플라이휠 눈금이 늘 같은 쪽으로 가는지 봐요.",
    ],
    ask=["레버를 오른쪽으로 내릴 때와 왼쪽으로 내릴 때, 플라이휠 눈금은 각각 어느 쪽으로 갈까요?",
         "두 도르래가 서로 반대로 도는 것은 어느 끈 때문일까요?",
         "걸쇠 하나를 빼면 플라이휠은 어떻게 움직일까요?"],
    simplify=[
        "원본의 띠는 끈으로 바꾸고, 미끄러지지 않게 반원과 도르래에 매듭으로 걸었어요. 엇건 끈은 두 가닥으로 나누어 앞뒤 홈에 두어 서로 닿지 않게 했어요.",
        "원본의 바퀴살 넷인 큰 플라이휠은 손가락이 살에 걸리지 않게 살 없는 작은 원판으로 바꿨어요. 그래서 혼자 오래 돌지는 않아요.",
        "원본의 말린 스프링은 빼고 걸쇠가 제 무게로 이에 내려앉게 했어요.",
        "앞 도르래는 살 둘만 남겨 뒤 걸쇠가 보이게 하고, 뒤 래칫은 앞 래칫보다 크게 했어요.",
        "손가락이 끼지 않게 도르래와 걸쇠에는 살창 덮개를 씌웠어요.",
        "원본에 없는 받침판, 통, 빗장 꼬치로 받침점을 튼튼하게 했어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 끈이 감기는 곳과 덮개 틈에는 손가락을 넣지 않아요. 플라이휠을 손으로 억지로 거꾸로 돌리지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 힘, 부러짐 ═════════════════
T_STALL = X.HOLD * BAR_X / RA                           # 플라이휠이 붙잡힌 채 레버 끝을 한 손으로 누를 때 끈 당김
L_SUP = (Z_L0 + Z_L1) / 2                               # 축 앞 받침(덮개)


def zsec(w, t):
    return X.zmod_axis(X.shell(box(-t / 2, -w / 2, t / 2, w / 2)))


def tooth_arm(i):
    """걸쇠가 이를 미는 반지름"""
    return math.hypot(*N0[i])


def knee_off(i):
    s, knee = pin_of(i), pol(PW[i]["knee"], PW[i]["pa"] + 30.0)
    a, b = (N0[i][0] - s[0], N0[i][1] - s[1]), (knee[0] - s[0], knee[1] - s[1])
    return abs(a[0] * b[1] - a[1] * b[0]) / math.hypot(*a)


def rib_span():
    g = lid_slots()
    return max(p.bounds[3] - p.bounds[1] for p in getattr(g, "geoms", [g]))


def stress_rows():
    H_, T = X.HOLD, T_STALL
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    out = [("레버 막대(끝을 50 뉴턴, 통 둘레에서)", H_ * (BAR_X - HUB_R) / zsec(BAR_Y1 - BAR_Y0, Z_A1 - Z_BAR), X.LIM_P),
           ("반원과 막대 이음(끈 당김이 도르래 반지름만큼 비틂)", T * RD / zsec(R_OUT - R_IN, Z_A1 - Z_BAR), X.LIM_P),
           ("레버 빗장 꼬치(레버를 앞으로 50 뉴턴, 통 밖 2 mm 두 곳이 나눔)", H_ / 2 * 2.0 / zsk, X.LIM_SK),
           ("받침점 통 뿌리(끈 당김과 손 50 뉴턴이 같은 쪽)", X.post_stress(T * ZF + H_ * 28.0, AX_R, K.FIT_D / 2), X.LIM_X)]
    for i, nm, face in ((1, "앞", Z_E1), (2, "뒤", Z_D1)):
        z0, z1 = PW[i]["z"]
        Fp = T * RD / tooth_arm(i)
        root = 2 * PW[i]["rr"] * math.sin(PIT / 2 * DEG)
        out += [(f"{nm} 걸쇠 핀 뿌리", Fp * ((z0 + z1) / 2 - face) / (math.pi * (2 * PIN_R) ** 3 / 32), X.LIM_X),
                (f"{nm} 걸쇠 팔 굽은 곳", Fp / (2 * KNEE_R * (z1 - z0)) + Fp * knee_off(i) / ((z1 - z0) * (2 * KNEE_R) ** 2 / 6), X.LIM_P),
                (f"{nm} 래칫 이 뿌리", Fp * (PW[i]["rt"] - PW[i]["rr"]) / ((z1 - z0) * root ** 2 / 6), X.LIM_P)]
    m_tube = T * ZF * (L_SUP - ZF) / L_SUP
    z_hex = math.pi * (HEX_A ** 4 - K.TURN_D ** 4) / (32 * HEX_A)
    out += [("육각 축 비틀림", T * RD / (2 * z_hex), X.LIM_X),
            ("육각 축 굽힘(뒤 꼬치와 앞 덮개 두 끝에서 받침)", m_tube / z_hex, X.LIM_X),
            ("플라이휠 축 꼬치(뒤 도르래 쪽 당김, 뒤판에서 7 mm)", T * (L_SUP - ZC) / L_SUP * 7.0 / zsk, X.LIM_SK),
            ("덮개 발 기둥 뿌리(덮개를 옆에서 50 뉴턴, 발 넷이 나눔, 발마다 기둥 하나로만 셈)", X.post_stress(H_ / 4 * Z_L1, PAD_R, K.FIT_D / 2), X.LIM_X),
            ("덮개 살(살 하나를 50 뉴턴으로 누름)", H_ * rib_span() / 8 / (RIB * (Z_L1 - Z_L0) ** 2 / 6), X.LIM_P),
            ("레버 끝을 앞에서 50 뉴턴(막대 비틀지 않고 굽힘)", H_ * (BAR_X - HUB_R) / zsec(Z_A1 - Z_BAR, BAR_Y1 - BAR_Y0), X.LIM_P)]
    return out


def lid_pull():
    pts = {"덮개": [(*K.hole(h), Z_L1) for h in H_LID] + [(F[0], F[1], Z_L1), (F[0], F[1] + LID_OUT, Z_L1), (F[0], F[1] - LID_OUT, Z_L1)]}
    foot = unary_union([circ(5.0, K.hole(h)) for h in H_LID])
    return X.anchor_pull(foot, [K.hole(h) for h in H_LID], pts)


def base_pull():
    """받침판: 레버 끝과 마개를 26방향 50 뉴턴, 그리고 플라이휠이 붙잡힌 채 누를 때(손 50 뉴턴 + 반원의 끈 당김)"""
    pts = {"레버 끝": [(A[0] + s * BAR_X, A[1] + 7.0, Z_A1) for s in (-1, 1)], "받침점 통 앞": [(A[0], A[1], Z_AX1)]}
    more = []
    for s in (-1, 1):
        hand = ((A[0] + s * BAR_X, A[1] + 7.0, 28.0), (0.0, -X.HOLD, 0.0))
        for nm, a, b, z in strands():
            d = np.array((b[0] - a[0], b[1] - a[1], 0.0))
            d = T_STALL * d / np.linalg.norm(d)
            more.append([hand, ((a[0], a[1], z), tuple(d))])
    return X.anchor_pull(plate_plan_world(), [K.hole(h) for h in H_BASE] + [A], pts, more={"붙잡힌 채 누름": more})


def plate_plan_world():
    return affinity.translate(plate_plan(), *A)


# ═════════════════ 검사 ═════════════════
def grid_pts(g, step=1.2):
    x0, y0, x1, y1 = g.bounds
    return [(x, y) for x in np.arange(x0, x1, step) for y in np.arange(y0, y1, step) if g.contains(Point(x, y))]


def seen():
    def pawl_(i):
        def f(s):
            a, c = pawl_pose(i, *s)
            # 코 쪽(이에 닿는 끝)
            n, p = N0[i], pin_of(i)
            tip = circ(5.0, (n[0] - p[0], n[1] - p[1]))
            return [np.array((*rot_add(q, a, c), PW[i]["z"][1] + 0.05)) for q in grid_pts(pawl_plan(i).buffer(-0.4).intersection(tip), 1.0)]
        return f

    def teeth_(i):
        def f(s):
            ang = drive(*s)[1]
            pts = [pol(PW[i]["rt"] - 1.1, k * PIT + da, F) for k in range(NT) for da in (3.0, 7.0)]
            pts = [rot_add((p[0] - F[0], p[1] - F[1]), ang, F) for p in pts]
            return [np.array((*p, PW[i]["z"][1] + 0.05)) for p in pts]
        return f

    def fly_(s):
        f = drive(*s)[1]
        return [np.array((*pol(r, 12 + f + a, F), Z_FW1 + 0.05)) for r in (32.6, 33.5, 34.4) for a in (-1.5, 0.0, 1.5)]

    def mark1(s):
        x = drive(*s)[0]
        return [np.array((*pol(r, 100 + x + a, F), Z_E1 - 0.95)) for r in (21.5, 22.5, 23.5) for a in (-2.0, 0.0, 2.0)]

    def mark2(s):
        x = drive(*s)[0]
        return [np.array((*pol(r, 285 - x + a, F), Z_D1 - 0.95)) for r in (16.2, 17.6, 19.2) for a in (-3.0, 0.0, 3.0)]

    def lever_(s):
        b = beta(drive(*s)[0])
        return [np.array((*pol(r, b + a, A), Z_A1 + 0.05)) for r in (24.0, 40.0, 55.0) for a in (8.0, 172.0)]

    def solids(s):
        return [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.0, 1.80, 7.6), (0.0, 1.75, 0.0), (0.0, 95.0, 20.0), 50.0)
    poses = [(float(v), True) for v in np.linspace(0, SWING, 6)] + [(float(v), False) for v in np.linspace(0, SWING, 6)]
    return X.seen({"앞 걸쇠 끝": pawl_(1), "뒤 걸쇠 끝": pawl_(2), "앞 래칫 이": teeth_(1), "뒤 래칫 이": teeth_(2), "플라이휠 눈금": fly_,
                   "앞 도르래 눈금": mark1, "뒤 도르래 눈금": mark2, "레버": lever_}, solids, poses, eye)


def rot_add(p, a, c):
    q = rot(p, a)
    return (c[0] + q[0], c[1] + q[1])


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_F, H_A, *H_LID, *H_BASE]
    low = min(F[1] - R_FW, F[1] - LID_OUT, min(K.hole(h)[1] for h in H_LID) - 5.0)
    top = A[1] + BAR_X * math.sin(B_LIM * DEG) + BAR_Y1 * math.cos(B_LIM * DEG)
    rows.add("자리: 꼬치가 뒤판 구멍에, 부품이 바닥판 윗면 위, 가로는 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in holes) and low > K.BASE_TOP and BAR_X + 8 < K.BOARD_X[1] and top - K.BOARD_Y[1] < 20,
             f"플라이휠 축 {H_F}, 받침점 {H_A}, 덮개 {', '.join(H_LID)}, 받침판 {', '.join(H_BASE)}. 가장 낮은 것 y {low:.1f}(바닥판 윗면 {K.BASE_TOP:g}). "
             f"레버 끝 위는 다 기울 때 y {top:.0f}로 뒤판 위 끝보다 {top - K.BOARD_Y[1]:.0f} mm 위")
    # 요점
    seq = [drive(float(t), True) for t in np.linspace(0, SWING, 100)] + [drive(float(t), False) for t in np.linspace(0, SWING, 100)]
    fs = [f for _, f in seq]
    rows.add("요점 1: 레버가 갈 때도 올 때도 플라이휠은 같은 쪽으로 같은 만큼, 두 도르래는 서로 반대", all(b >= a - 1e-9 for a, b in zip(fs, fs[1:])) and abs(fs[99] - fs[0] - SWING) < 1e-6 and abs(fs[-1] - fs[100] - SWING) < 1e-6,
             f"레버 {2 * B_LIM:.1f}도를 한 번 기울일 때마다 도르래는 {SWING:g}도, 플라이휠은 {SWING:g}도 반시계(왕복에 {2 * SWING:g}도). 앞 도르래 각은 레버의 {RATIO:g}배, 뒤 도르래는 빼기 {RATIO:g}배")
    info, ok2 = [], True
    for i, nm, up_drive in ((1, "앞", True), (2, "뒤", False)):
        r_push = [rho_of(i, float(t), up_drive) for t in np.linspace(0, SWING, 9)]
        const = max(abs(((r + PIT / 2) % PIT) - PIT / 2) for r in r_push)
        over = [lift(i, float(t), not up_drive) for t in np.linspace(0, SWING, 301)]
        drops, upf = 0, False
        for v in over:
            upf, drops = (True, drops) if v < -4.0 else (False, drops + 1) if upf and v > -0.5 else (upf, drops)
        stop = all(put(pawl_plan(i), a + pawl_d(i, 0.0), rot(pin_of(i), a)).intersection(ratchet_plan(i)).area > 0.05 for a in (1.5, 3.0))
        ok2 &= const < 1e-6 and abs(pawl_d(i, 0.0)) < 1.5 and min(over) < -6.0 and drops >= 2 and stop
        info.append(f"{nm} 걸쇠: 미는 동안 닿은 자세 {pawl_d(i, 0.0):.2f}도, 반대 길에서 {-min(over):.1f}도까지 들리고 딸깍 {drops}번")
    rows.add("요점 2: 걸쇠 둘이 번갈아 이의 곧은 면을 밀고, 쉬는 걸쇠는 비탈을 타고 넘음(처음 한 번 말고는 헛도는 각 없음)", ok2, "; ".join(info))
    halves = np.array([cord_halves(float(x)) for x in np.linspace(-HALF, HALF, 9)])
    wr = [270 - G_OPEN - K_CL - B_LIM, 270 - G_CROSS - K_DL - B_LIM, G_OPEN - HALF, 270 + HALF - (270 + G_OPEN)]
    ends = [(270 + q) for q in (-HALF, HALF)]
    ok3 = np.ptp(halves, axis=0).max() < 1e-6 and wr[0] > 1 and wr[1] > 1 and min(ends) > 270 - G_OPEN + 5 and max(ends) < 270 + G_OPEN - 5 and (-50 + HALF) < 90 - G_CROSS - 5 and (230 - HALF) > 90 + G_CROSS + 5
    rows.add("끈: 레버가 어느 각이어도 네 가닥 길이가 그대로(팽팽함), 매듭이 접점을 안 넘음", ok3,
             f"길이 바뀜 {np.ptp(halves, axis=0).max():.6f} mm. 다 기울 때 반원에 남는 감김 C {wr[0]:.1f}도, D {wr[1]:.1f}도")
    gang = []
    for i in (1, 2):
        n, p = N0[i], pin_of(i)
        base = math.degrees(math.atan2(n[1] - p[1], n[0] - p[0]))
        for up in (True, False):
            for t in np.linspace(0, SWING, 16):
                a, _ = pawl_pose(i, float(t), up)
                gang.append(-math.cos((base + a) * DEG))
    rows.add("두 걸쇠가 제 무게로 이에 내려앉음: 온 움직임에서 걸쇠 코가 핀보다 왼쪽", min(gang) > 0.15, f"무게 팔의 몫 가장 작을 때 {min(gang):.2f}")
    T_back = 10.0 * R_FW / RD
    T_lever = 10.0 * BAR_X / RA
    rows.add(f"끈이 감겨 드는 자리: 손가락 힘 윗값(끈 당김의 두 배)이 {X.PINCH_LIM:.1f} 뉴턴 아래", 2 * max(T_lever, T_back) <= X.PINCH_LIM,
             f"레버 끝을 10 뉴턴: 끈 당김 {T_lever:.1f}, 두 배 {2 * T_lever:.1f}. 플라이휠 둘레를 거꾸로 10 뉴턴: {T_back:.1f}, 두 배 {2 * T_back:.1f}. 플라이휠이 혼자 돌 때는 걸쇠가 넘어가 끈에 힘을 안 줌")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge(list(J.values())), "손가락 끼임: 뒤판, 바닥판, 덮개, 받침판, 받침점 통, 빗장 꼬치, 레버, 도르래 둘, 걸쇠 둘, 래칫 둘, 플라이휠(뺀 짝 없음. 손은 가장 멀리 가는 플라이휠 둘레)")
    rows.stress(stress_rows(), note=f"잡고 누르거나 당기는 힘은 50 뉴턴. 플라이휠이 붙잡힌 채 레버 끝을 누르는 나쁜 경우의 끈 당김 {T_STALL:.0f} 뉴턴으로 셈")
    rows.pegs(lid_pull(), len(H_LID))
    rows.pegs(base_pull(), len(H_BASE) + 1)
    poses = [(float(v), True) for v in np.linspace(0, SWING, 31)] + [(float(v), False) for v in np.linspace(0, SWING, 31)]
    v, who, n = X.overlap(S0, movers, poses)
    v2, who2 = 0.0, ""
    for s in poses[::6]:
        solids = {**S0, **movers(s)}
        cs = {k: rope_solid(p) for k, p in cords(drive(*s)[0]).items()}
        for nm, rp in cs.items():
            for on, o in solids.items():
                vv = X.hit(rp, o)
                if vv > v2:
                    v2, who2 = vv, f"{nm}~{on}(자세 {s[0]:.0f})"
        for a_, b_ in (("끈 C", "끈 D 왼"), ("끈 C", "끈 D 오른"), ("끈 D 왼", "끈 D 오른")):
            vv = X.hit(cs[a_], cs[b_])
            if vv > v2:
                v2, who2 = vv, f"{a_}~{b_}"
    rows.add("실제 입체끼리 겹침 0(두 쪽으로 움직일 때 모두), 끈도 부품과 다른 끈을 안 뚫음", v <= X.TOL_V and v2 <= 1.0,
             f"{n}자세, 부품 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''}, 끈 {v2:.3f}{'(' + who2 + ')' if v2 > 1e-6 else ''} 세제곱 mm")
    m = movers(ASM)
    z = (0, 0, 1)
    order = [("플라이휠 축 꼬치", S0["플라이휠 축 꼬치"], z, 40.0), ("플라이휠", m["플라이휠"], z, 45.0), ("뒤 도르래", m["뒤 도르래"], z, 45.0), ("뒤 래칫", m["뒤 래칫"], z, 30.0),
             ("뒤 걸쇠", m["뒤 걸쇠"], z, 25.0), ("사이 통", m["사이 통"], z, 25.0), ("앞 도르래", m["앞 도르래"], z, 25.0), ("앞 걸쇠", m["앞 걸쇠"], z, 20.0), ("앞 래칫", m["앞 래칫"], z, 20.0),
             ("살창 덮개", S0["살창 덮개"], z, 45.0), *((f"덮개 꼬치 {h}", S0[f"덮개 꼬치 {h}"], z, 45.0) for h in H_LID),
             ("받침판", S0["받침판"], z, 40.0), *((f"받침 꼬치 {h}", S0[f"받침 꼬치 {h}"], z, 35.0) for h in H_BASE),
             ("받침점 꼬치", S0["받침점 꼬치"], z, 45.0), ("레버", m["레버"], z, 40.0), ("빗장 꼬치", S0["빗장 꼬치"], (1, 0, 0), 40.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    st = {"플라이휠 앞": X.first_stop(m["플라이휠"], [S0["살창 덮개"], m["뒤 도르래"]], z), "뒤 걸쇠 앞": X.first_stop(m["뒤 걸쇠"], [m["앞 도르래"]], z),
          "앞 걸쇠 앞": X.first_stop(m["앞 걸쇠"], [S0["살창 덮개"]], z), "앞 래칫 앞": X.first_stop(m["앞 래칫"], [S0["살창 덮개"]], z),
          "앞 도르래 앞": X.first_stop(m["앞 도르래"], [m["앞 래칫"], S0["살창 덮개"]], z), "레버 앞": X.first_stop(m["레버"], [S0["빗장 꼬치"]], z)}
    rows.add("안 빠짐: 덮개, 앞 도르래, 빗장 꼬치가 막음", all(t_ < 2.0 and w > 0.02 for t_, w in st.values()), ", ".join(f"{k} {t_:.2f} mm" for k, (t_, w) in st.items()) + ". 꼬치의 빠짐은 마찰로 버팀")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 하나가 300 세제곱 cm 아래", max(vol.values()) < 300, ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    ok_len = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    rows.add("꼬치 길이 5 mm 단위, 끝이 덮개 속, 받침점 꼬치는 빗장 아래", ok_len and -K.BOARD_T + SK_F < Z_L0 and -K.BOARD_T + SK_LID <= Z_L1 and -K.BOARD_T + SK_P < Z_PIN - K.SKEWER_D / 2 and -K.BOARD_T + SK_BASE <= Z_A0 + 0.5,
             f"{CUT_TXT}. 축 꼬치 끝 {-K.BOARD_T + SK_F}, 덮개 꼬치 끝 {-K.BOARD_T + SK_LID}, 받침점 꼬치 끝 {-K.BOARD_T + SK_P}, 받침 꼬치 끝 {-K.BOARD_T + SK_BASE}")
    used = {}
    for t_ in T[1:]:
        for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x_)] = used.get(int(x_), 0) + int(y_)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS], *[b[0] + b[1] for b in BUY]]
    wrong = [w for w in (*X.Rows.BAD, "뉴턴", "파스칼") if any(w in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    need = sum(sum(math.dist(a, b) for a, b in zip(p, p[1:])) for p in cords(0.0).values()) / 10 + 30
    ok = not wrong and used == want and 5 <= len(T) <= 9 and named == set(holes) and need <= CORD_CM
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok, f"맞음. 끈은 길과 매듭 {need:.0f} cm, 준비 {CORD_CM} cm" if ok else f"틀림 {wrong} {used} {want} {named ^ set(holes)} {need:.0f}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(lid=("#cbd5e1", "#475569"), fly=("#94a3b8", "#334155"), drum2=("#7cc4e8", "#1d5f86"), drum1=("#f2b057", "#8a4f0a"), ratchet=("#e2e8f0", "#475569"),
           pawl=("#dc4a3a", "#7f1d1d"), lever=("#c79a5f", "#7a5426"), base=("#b7a48a", "#6b5836"), cap=("#cbd5e1", "#475569"))
CC, CD = "#e06a00", "#0f8a9d"


def front(t=HALF, up=True):
    x, fa = drive(t, up)
    atF = lambda g: affinity.translate(g, *F)                                   # noqa: E731
    d = dict(fly=atF(circ(R_FW)), mark=atF(affinity.rotate(flywheel_mark().intersection(circ(R_FW)), fa, origin=(0, 0))),
             drum2=atF(affinity.rotate(circ(R_FL).difference(circ(BORE2)), 0, origin=(0, 0))), mark2=atF(affinity.rotate(drum2_mark(), -x, origin=(0, 0))),
             ratchet2=atF(affinity.rotate(ratchet_plan(2), fa, origin=(0, 0))),
             drum1=atF(affinity.rotate(unary_union([circ(R_FL).difference(circ(RIM_IN)), spokes()]).difference(circ(BORE1)), x, origin=(0, 0))),
             mark1=atF(affinity.rotate(drum1_mark(), x, origin=(0, 0))),
             ratchet1=atF(affinity.rotate(ratchet_plan(1), fa, origin=(0, 0))), lid=atF(lid_outline().difference(lid_slots())),
             lever=put(lever_plan().difference(circ(AX_BORE)), beta(x), A), base=plate_plan_world(), boss=circ(AX_R, A),
             cap=box(A[0] - PIN_L / 2, A[1] - K.SKEWER_D / 2, A[0] + PIN_L / 2, A[1] + K.SKEWER_D / 2))
    for i in (1, 2):
        a, c = pawl_pose(i, t, up)
        d[f"pawl{i}"] = put(pawl_plan(i), a, c)
        w = rot(pin_of(i), PW[i]["psi"] + qq(i, x))
        d[f"pin{i}"] = circ(PIN_R, (F[0] + w[0], F[1] + w[1]))
    for k, pts in cords(x).items():
        d["c" + k] = LineString([(p[0], p[1]) for p in pts]).buffer(ROPE_D / 2 + 0.2, 4)
    return d


def along(a, b, k):
    return (a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1]))


def draw_assembly():
    f = K.Fig(2100, 1060)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(덮개는 투명하게)", "h", "start", px=True)
    f.text(20, 52, "레버를 흔들면 두 도르래는 서로 반대로 돌고, 걸쇠가 번갈아 밀어 플라이휠은 늘 반시계로 돌아요.", "s", "start", px=True)
    f.at(860, 985, 4.4)
    f.board()
    f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(HALF * 0.6)
    order = [("fly", COL["fly"], 1.0), ("mark", ("#facc15", "#854d0e"), 1.0), ("base", COL["base"], 1.0), ("drum2", COL["drum2"], 1.0), ("mark2", ("#0b2f45", "#0b2f45"), 1.0),
             ("c끈 D 왼", (CD, CD), 1.0), ("c끈 D 오른", (CD, CD), 1.0), ("ratchet2", COL["ratchet"], 1.0), ("pawl2", COL["pawl"], 1.0), ("pin2", COL["drum2"], 1.0),
             ("drum1", COL["drum1"], 0.92), ("mark1", ("#5b2d00", "#5b2d00"), 1.0), ("c끈 C", (CC, CC), 1.0), ("ratchet1", COL["ratchet"], 1.0), ("pawl1", COL["pawl"], 1.0),
             ("pin1", COL["drum1"], 1.0), ("lid", COL["lid"], 0.28), ("boss", COL["cap"], 1.0), ("lever", COL["lever"], 0.75), ("cap", ("#c8a165", "#6b4f2a"), 1.0)]
    for k, col, op in order:
        f.path(g[k], *col, 1.0, op)
    for nm in ("c끈 D 왼", "c끈 D 오른", "c끈 C"):
        f.path(g[nm].difference(affinity.translate(circ(LID_OUT), *F)), *((CD, CD) if "D" in nm else (CC, CC)), 1.0, 1.0)
    for h in (H_F, H_A, *H_LID, *H_BASE):
        f.skewer_end(*K.hole(h), name="")
    L, R = -132.0, 132.0
    for (px, py), (tx, ty), s, side in (
            ((-56.0, A[1] + 6.0), (L, 178.0), "레버", "end"),
            (pol(55.0, 222.0, A), (L, 128.0), "A 반원 조각", "end"),
            (along(pol(RA, 270 - G_CROSS, A), pol(RD, 90 - G_CROSS, F), 0.45), (L, 106.0), "D 엇건 끈(청록)", "end"),
            (pol(16.5, 210.0, F), (L, 74.0), "뒤 도르래(끈 D)", "end"),
            ((F[0] - 4.0, F[1] - 13.5), (L, 40.0), "뒤 래칫(큰 것)", "end"),
            (pol(33.8, 235.0, F), (L, 16.0), "B 플라이휠", "end"),
            ((A[0], A[1]), (R, 180.0), f"a 받침점({H_A})", "start"),
            ((30.0, A[1] - 28.0), (R, 150.0), "받침판(뒤)", "start"),
            ((12.0, A[1]), (R, 165.0), "빗장 꼬치", "start"),
            ((pol(RD + 11, 270 + G_OPEN, F)[0] + 9.5, 103.0), (R, 118.0), "C 바른 끈(주황)", "start"),
            ((g["pawl1"].centroid.x, g["pawl1"].centroid.y), (R, 92.0), "걸쇠(빨강)", "start"),
            ((F[0] + 21.0, F[1] + 11.0), (R, 70.0), "앞 도르래(끈 C)", "start"),
            ((F[0] + 10.0, F[1] - 3.0), (R, 48.0), "앞 래칫(작은 것)", "start"),
            ((F[0] + 46.0, F[1] - 22.0), (R, 22.0), f"살창 덮개(축 {H_F})", "start")):
        f.label(px, py, tx, ty, s, side, "s")
    f.text(1760, 130, "앞뒤 차례(뒤판에서 앞으로, mm)", "t", "start", px=True)
    for i, t_ in enumerate((f"플라이휠 {Z_FW0:g}에서 {Z_FW1:g}", f"뒤 도르래 {Z_D0:g}에서 {Z_D1:g}(끈 D 홈 둘)", f"큰 래칫과 뒤 걸쇠 {Z_R20:g}에서 {Z_R21:g}",
                            f"앞 도르래 {Z_E0:g}에서 {Z_E1:g}(끈 C)", f"작은 래칫과 앞 걸쇠 {Z_R10:g}에서 {Z_R11:g}", f"덮개 앞판 {Z_L0:g}에서 {Z_L1:g}", f"레버와 반원 {Z_A0:g}에서 {Z_A1:g}",
                            f"꼬치: {SK_LID} mm {N_LONG}개, {SK_F} mm 1개,", f"{SK_P} mm 1개, {PIN_L} mm 1개, {SK_BASE} mm {len(H_BASE)}개")):
        f.text(1760, 162 + 26 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1700, 1200)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 3.0
    at = dict(flywheel=(160, 250), drum2=(430, 250), ratchet2=(620, 250), pawl2=(760, 250), bush=(880, 250), drum1=(1030, 250), pawl1=(1200, 250), ratchet1=(1330, 250),
              lid=(260, 640), base=(750, 640), lever=(1300, 660))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 34, p["label"].split("(")[0], "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 30, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 1100, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", f"더 살 것: 끈 {CORD_CM} cm."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front(HALF)
    fly_ = [g["fly"].difference(g["mark"])]
    d2 = [g["drum2"].difference(g["mark2"])]
    r2 = [g["ratchet2"], g["pawl2"]]
    d1 = [g["drum1"].difference(g["mark1"])]
    r1 = [g["pawl1"], g["ratchet1"]]
    a2 = [*fly_, *d2]
    a3 = [*a2, *r2]
    a4 = [*a3, *d1, *r1]
    a5 = [*a4, g["lid"]]
    a6 = [*a5, g["base"]]
    a7 = [*a6, g["lever"], g["cap"]]
    dd = [g["c끈 D 왼"], g["c끈 D 오른"]]
    lid_text = [(sum(K.hole(h)[0] for h in g_) / 3, max(K.hole(h)[1] for h in g_) + 5.5, " ".join(g_)) for g_ in H_PADS]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=[*a2, *dd], sk=[H_F]),
        dict(cap=T[2], old=a2, new=r2, sk_old=[H_F]),
        dict(cap=T[3], old=a3, new=[*d1, *r1, g["c끈 C"]], sk_old=[H_F]),
        dict(cap=T[4], old=a4, new=[g["lid"]], sk_old=[H_F, *H_LID], text=lid_text),
        dict(cap=T[5], old=a5, new=[g["base"]], sk=H_BASE, sk_old=[H_F, *H_LID]),
        dict(cap=T[6], old=a6, new=[g["lever"], g["cap"]], sk=[H_A], sk_old=[H_F, *H_LID, *H_BASE]),
        dict(cap=T[7], old=a7, new=[*dd, g["c끈 C"]], sk_old=[H_F, *H_LID]),
        dict(cap=T[8], old=[*a7, *dd, g["c끈 C"]], arrows=[(-70.0, 165.0, -70.0, 140.0), (70.0, 165.0, 70.0, 140.0)], spin=[(F[0], F[1], 42.0, 200.0, 300.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    c = cords(drive(*ASM)[0])
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    buy = lambda lab, solid: dict(kind="buy", label=lab, solid=solid)                  # noqa: E731
    return dict(turn=0, view=dict(az=30, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[sk_(SK_F, H_F, S_["플라이휠 축 꼬치"]), pr("flywheel", m["플라이휠"]), pr("drum2", m["뒤 도르래"])]),
        dict(text=T[2], add=[pr("ratchet2", m["뒤 래칫"]), pr("pawl2", m["뒤 걸쇠"]), pr("bush", m["사이 통"])]),
        dict(text=T[3], add=[pr("drum1", m["앞 도르래"]), pr("pawl1", m["앞 걸쇠"]), pr("ratchet1", m["앞 래칫"])]),
        dict(text=T[4], add=[pr("lid", S_["살창 덮개"]), *(sk_(SK_LID, h, S_[f"덮개 꼬치 {h}"]) for h in H_LID)]),
        dict(text=T[5], add=[pr("base", S_["받침판"]), *(sk_(SK_BASE, h, S_[f"받침 꼬치 {h}"]) for h in H_BASE)]),
        dict(text=T[6], add=[sk_(SK_P, H_A, S_["받침점 꼬치"]), pr("lever", m["레버"]), sk_(PIN_L, "빗장", S_["빗장 꼬치"])]),
        dict(text=T[7], add=[buy("끈 D 30 cm", rope_solid(c["끈 D 왼"])), buy("끈 D 30 cm", rope_solid(c["끈 D 오른"])), buy("끈 C 40 cm", rope_solid(c["끈 C"]))]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
