# 360 흔들림에서 연속 회전 — 출력만으로 만들기(구멍판, 세운 뒤판 정면 그대로)
# 왼쪽 구슬을 당기면 흔들 빔 오른쪽 활 머리가 올라가며 끈이 드럼을 반시계로 돌리고, 드럼에 달린 폴이 래칫 이를 밀어 플라이휠을 돌린다.
# 구슬을 놓으면 되감기 추가 드럼만 거꾸로 돌리고 폴은 이를 딸깍 넘는다. 원본: src/mm507/models/m360.ts, 설계표 docs/mm507-sheets/360.md.
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 반시계가 +. b: 빔 각, q: 드럼 각(0 = 추가 바닥에 앉은 자세).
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

NO = 360
NAME = "흔들림에서 연속 회전"
MODEL = "m360"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3

# ═════════════════ 자리 ═════════════════
H_P, H_F = "F14", "I7"                                  # 빔 핀, 플라이휠 축
P, F = K.hole(H_P), K.hole(H_F)                         # (-50, 150), (-20, 80)
H_PADS = [["E10", "D10", "E11"], ["N10", "O10", "N11"], ["D4", "E4", "D3"], ["O3", "P3", "O2"]]   # 살창 덮개의 발 넷(발마다 꼬치 셋)
H_LID = [h for g_ in H_PADS for h in g_]
RA, RD = 55.0, 25.0                                     # 활 머리와 드럼의 끈 가운데 반지름
RATIO = RA / RD
B_LIM = 13.0                                            # 빔 흔들림(한쪽)
QMAX = RATIO * 2 * B_LIM                                # 드럼이 한 번에 도는 각
NT, PIT = 16, 22.5
ADV = math.floor(QMAX / PIT) * PIT                      # 한 번 당길 때 플라이휠이 가는 각
XR, XL = P[0] + RA, P[0] - RA                           # 오른쪽, 왼쪽 세로 끈
ROPE_D = 1.5
V_APEX = (ROPE_D / 2) * math.sqrt(2.0)

# ═════════════════ 앞뒤 ═════════════════
Z_FW0, Z_FW1, R_FW = 1.0, 7.0, 38.0                     # 플라이휠
Z_COL = 8.0                                             # 드럼 뒤 받침 턱
Z_D0, Z_D1 = 8.2, 21.0                                  # 드럼
ZC, ZW = 12.2, 17.8                                     # 주 끈, 되감기 끈
GH = 2.4                                                # V 홈 반폭
R_FL = RD - V_APEX + GH                                 # 드럼 턱 반지름
TUBE_R, BORE_D = 7.0, 7.35                              # 플라이휠 축 통, 드럼 구멍 반지름
HEX_A = 10.4                                            # 래칫을 무는 육각
Z_R0, Z_R1 = 21.3, 25.8                                 # 래칫, 폴
Z_TUBE = 25.8
Z_L0, Z_L1 = 26.4, 31.5                                 # 덮개 앞판
Z_DOME = Z_L1                                           # 앞으로 솟은 것 없음(앞판을 바닥에 놓고 뽑음)
Z_WALL = 7.6
LID_IN, LID_OUT = 29.6, 31.8
Z_B0, Z_B1 = 9.2, 17.2                                  # 빔
Z_BUMP = 0.7
Z_CAP0, CAP_H = 17.5, 9.0
SK_F, SK_P, SK_LID = 35, 30, 35

# ═════════════════ 래칫과 폴 ═════════════════
RT, RR = 15.0, 12.5
RN = 1.2
S = (22.0 * math.cos(14.0 * DEG), 22.0 * math.sin(14.0 * DEG))           # 폴 핀(드럼 좌표)


def _seat():
    """코 원이 곧은 면(67.5도)과 그 앞 비탈에 함께 닿는 가운데"""
    u = (math.cos(3 * PIT * DEG), math.sin(3 * PIT * DEG))
    n = (u[1], -u[0])
    a = (RT * math.cos(2 * PIT * DEG), RT * math.sin(2 * PIT * DEG))
    b = (RR * u[0], RR * u[1])
    e = (b[0] - a[0], b[1] - a[1])
    m = (-e[1] / math.hypot(*e), e[0] / math.hypot(*e))
    if m[0] * a[0] + m[1] * a[1] < 0:
        m = (-m[0], -m[1])
    t = (RN + 0.02 - (RN + 0.02) * (n[0] * m[0] + n[1] * m[1]) + a[0] * m[0] + a[1] * m[1]) / (u[0] * m[0] + u[1] * m[1])
    return (t * u[0] + (RN + 0.02) * n[0], t * u[1] + (RN + 0.02) * n[1])


N0 = _seat()
KNEE = (20.4 * math.cos(46 * DEG), 20.4 * math.sin(46 * DEG))
KNEE_R, ARM_W = 4.1, 4.1                              # 폴 팔의 반폭
PIN_R, BOSS_R = 3.5, 6.0

# ═════════════════ 빔, 덮개 ═════════════════
BAR_HH = 7.8
HEAD_IN, HEAD_OUT = 47.0, RA - V_APEX + GH
A_LO, A_HI = -15.0, 22.5                                # 활 머리 각
BUMP_R, BUMP_X = 3.0, 49.0
SLOT_W, RIB = 5.8, 3.2

# ═════════════════ 공과 추 ═════════════════
BALL_R, BALL_TOP = 8.0, 7.0
BALL_LO = K.BASE_TOP + 6.0                              # 다 당겼을 때 구슬 가운데(밑이 바닥판에 닿음)
BALL_HI = BALL_LO + RA * 2 * B_LIM * DEG
WT_W, WT_H, WT_D = 28.0, 12.0, 17.0
WT_LO = K.BASE_TOP                                      # 놓았을 때 추의 밑(바닥판에 앉음)
WT_HI = WT_LO + RA * 2 * B_LIM * DEG
CORD_CM = 80


# ═════════════════ 도우미 ═════════════════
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
    """(반지름, 높이) 옆모습을 돌린 몸"""
    return mf.CrossSection([pts]).revolve(n)


# ═════════════════ 움직임 ═════════════════
def beta(q):
    return -B_LIM + q / RATIO


@lru_cache(None)
def ratchet_plan():
    pts = []
    for k in range(NT):
        pts += [pol(RR, k * PIT), pol(RT, k * PIT)]
    return Polygon(pts)


@lru_cache(None)
def pawl_plan():
    """폴(핀이 원점, 드럼 각 0 에서 닿은 자세)"""
    k, n = (KNEE[0] - S[0], KNEE[1] - S[1]), (N0[0] - S[0], N0[1] - S[1])
    g = unary_union([circ(BOSS_R), LineString([(0, 0), k]).buffer(ARM_W, 16), unary_union([circ(KNEE_R, k, 48), circ(RN, n, 48)]).convex_hull])
    return g.buffer(0.6, 16).buffer(-0.6, 16).difference(circ(PIN_R + 0.25, n=64))


@lru_cache(8192)
def pawl_d(rho, e=0.0):
    """드럼이 래칫보다 rho 도 앞설 때, 제 무게로 래칫에 얹힌 폴이 핀 둘레로 돈 각(닿은 자세 0, - 는 들림)"""
    r = ratchet_plan().buffer(e) if e else ratchet_plan()
    pw = pawl_plan().buffer(e) if e else pawl_plan()
    w = rot(S, rho)

    def bad(d):
        return put(pw, rho + d, w).intersection(r).area > 1e-3
    d = -40.0
    if bad(d):
        raise RuntimeError(f"폴이 들려도 겹침 {rho}")
    while d < 14.0 and not bad(d + 1.0):
        d += 1.0
    lo, hi = d, d + 1.0
    for _ in range(9):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if bad(m) else (m, hi)
    return lo


def fly(q, pull):
    """드럼 각 q 에서 래칫(플라이휠) 각. 당길 때는 마지막 ADV 만큼 함께 가고, 돌아올 때는 서 있음"""
    return max(QMAX - ADV, q) if pull else QMAX


def state(q, pull=True, e=0.0):
    """(빔 각, 드럼 각, 플라이휠 각, 폴이 핀 둘레로 돈 각)"""
    f = fly(q, pull)
    return beta(q), q, f, pawl_d(round(q - f, 2), e)


def ball_y(q):
    return BALL_HI - RD * q * DEG


def wt_y(q):
    """추의 밑"""
    return WT_LO + RD * q * DEG


# ═════════════════ 평면 윤곽 ═════════════════
def sector(r0, r1, a0, a1, n=40):
    a = np.linspace(a0, a1, n)
    return Polygon([pol(r1, t) for t in a] + [pol(r0, t) for t in a[::-1]])


def beam_plan():
    """빔(핀이 원점, 각 0)"""
    bar = box(-HEAD_IN - 1.0, -BAR_HH, HEAD_IN + 1.0, BAR_HH)
    heads = [sector(HEAD_IN, HEAD_OUT, A_LO, A_HI), sector(HEAD_IN, HEAD_OUT, 180 - A_HI, 180 - A_LO)]
    braces = [LineString([(0.0, 6.0), (s * 46.0, 17.0)]).buffer(3.0, 16) for s in (-1, 1)]
    return unary_union([bar, *heads, *braces, circ(13.0)]).buffer(1.0, 8).buffer(-1.0, 8)


def beam_holes():
    return [pol(HEAD_IN + 3.5, A_HI - 5.0), pol(HEAD_IN + 3.5, 180 - A_HI + 5.0)]


def pad_plan(g, r=5.0):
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
        x = k * p
        g = box(x - SLOT_W / 2, -40, x + SLOT_W / 2, 40).intersection(reg).difference(box(-40, -2.0, 40, 2.0))
        out += [v for v in getattr(g, "geoms", [g]) if v.area > 20]
    return unary_union(out).buffer(-0.5, 8).buffer(0.5, 8)


def flywheel_mark():
    return affinity.rotate(box(32.4, -1.8, 40.0, 1.8), 60.0, origin=(0, 0))


def drum_mark():
    return unary_union([affinity.rotate(box(15.5, -1.6, 22.5, 1.6), a, origin=(0, 0)) for a in (100.0,)])


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def flywheel_local():
    """플라이휠과 축 통(축이 원점, z 는 뒤판 기준). 육각 끝에 래칫"""
    m = cyl(R_FW, Z_FW0, Z_FW1, n=256) + cyl(10.0, Z_FW1 - 0.01, Z_COL) + cyl(TUBE_R, Z_COL - 0.01, Z_D1, n=128)
    m += K.prism(K.hex_shape(0, 0, HEX_A), Z_D1 - 0.01, Z_TUBE)
    m -= K.prism(flywheel_mark(), Z_FW1 - 1.0, Z_FW1 + 1.0)
    return m - cyl(K.TURN_D / 2, -1.0, 40.0, n=64)


@lru_cache(None)
def ratchet_local():
    return K.prism(ratchet_plan().difference(K.hex_shape(0, 0, HEX_A + 0.15)), Z_R0, Z_R1)


def drum_slot(a):
    return affinity.rotate(unary_union([box(20.5, -0.9, 32.0, 0.9), circ(1.7, (20.5, 0.0), 32)]), a, origin=(0, 0))


@lru_cache(None)
def drum_local():
    r0 = RD - V_APEX
    prof = [(BORE_D, Z_D0), (R_FL, Z_D0), (R_FL, ZC - GH), (r0, ZC), (R_FL, ZC + GH), (R_FL, ZW - GH), (r0, ZW), (R_FL, ZW + GH), (R_FL, Z_D1), (BORE_D, Z_D1)]
    m = rev(prof)
    m += cyl(PIN_R, Z_D1 - 0.01, Z_L0 - 0.4, S, 64)
    m -= K.prism(unary_union([drum_slot(160.0), drum_slot(200.0)]), Z_D0 - 1.0, Z_D1 + 1.0)
    return m - K.prism(drum_mark(), Z_D1 - 1.0, Z_D1)


@lru_cache(None)
def pawl_local():
    return K.prism(pawl_plan(), Z_R0, Z_R1)


def groove_tool(c_r, z, a0, a1):
    """활 머리 바깥의 V 홈(핀이 원점)"""
    r0 = c_r - V_APEX
    m = rev([(r0, z), (r0 + GH + 0.6, z - GH - 0.6), (r0 + GH + 0.6, z + GH + 0.6)], 256)
    wedge = K.prism(Polygon([(0, 0)] + [pol(80.0, a) for a in np.linspace(a0, a1, 12)]), 0.0, 40.0)
    return m ^ wedge


@lru_cache(None)
def beam_local():
    m = K.prism(beam_plan(), Z_B0, Z_B1)
    for a0, a1 in ((A_LO - 3, A_HI + 3), (180 - A_HI - 3, 180 - A_LO + 3)):
        m -= groove_tool(RA, ZC, a0, a1)
    for c in beam_holes():
        m -= cyl(1.2, 0.0, 40.0, c, 32)
    for s in (-1, 1):
        m += cyl(BUMP_R, Z_BUMP, Z_B0 + 0.01, (s * BUMP_X, -3.0), 48)
    return m - cyl(K.TURN_D / 2, -1.0, 40.0, n=64)


@lru_cache(None)
def boss_local():
    return cyl(9.0, 0.0, Z_B0 - 0.2) - cyl(K.FIT_D / 2, -1.0, 40.0, n=64)


@lru_cache(None)
def cap_local():
    return cyl(9.0, Z_CAP0, Z_CAP0 + CAP_H) - cyl(K.FIT_D / 2, Z_CAP0 - 1.0, -K.BOARD_T + SK_P + 0.4, n=64)


def lid_wall_slots():
    """끈이 드나드는 틈(축이 원점)"""
    x = RD
    return unary_union([box(x - 2.0, 5.0, x + 2.0, 40.0), box(x - 2.0, -40.0, x + 2.0, -5.0)])


@lru_cache(None)
def lid_local():
    """살창 덮개(축이 원점, z 는 뒤판 기준): 앞판, 둘레벽, 기둥 넷, 축 끝을 받는 가운데 통"""
    face = lid_outline().difference(lid_slots())
    m = K.prism(face, Z_L0, Z_L1)
    ring = circ(LID_OUT, n=192).difference(circ(LID_IN, n=192))
    m += K.prism(ring, Z_WALL, Z_L0 + 0.01) - K.prism(lid_wall_slots(), 0.0, ZW + 2.0)
    m += cyl(6.0, Z_L0 - 0.4, Z_L0 + 0.01)
    for g in H_PADS:
        m += K.prism(pad_plan(g), 0.0, Z_L0 + 0.01)
    for h in H_LID:
        c = (K.hole(h)[0] - F[0], K.hole(h)[1] - F[1])
        m -= cyl(K.FIT_D / 2, -1.0, Z_L1 + 1.0, c, 64)
    return m - cyl(K.FIT_D / 2, 0.0, -K.BOARD_T + SK_F + 0.3, n=64)


@lru_cache(None)
def ball_local():
    """구슬(가운데가 원점, 세로축이 z): 아래는 45도 원뿔, 끈 구멍과 매듭 자리"""
    R = BALL_R
    a = R / math.sqrt(2.0)
    th = math.degrees(math.asin(BALL_TOP / R))
    pts = [(0.0, -6.0), (2 * a - 6.0, -6.0), (a, -a)] + [pol(R, t) for t in np.linspace(-40.0, th, 20)] + [(0.0, BALL_TOP)]
    m = rev(pts, 96)
    hole = cyl(1.2, -10.0, 10.0, n=32) + mf.Manifold.cylinder(3.5, 2.8, 2.8, 40).translate((0, 0, -7.0)) + mf.Manifold.cylinder(1.9, 2.8, 0.9, 40).translate((0, 0, -3.51))
    return m - hole


@lru_cache(None)
def wt_local():
    """되감기 추(밑면 가운데가 원점, 세로축이 z)"""
    m = K.prism(box(-WT_W / 2, -WT_D / 2, WT_W / 2, WT_D / 2).buffer(-2, 8).buffer(2, 8), 0.0, WT_H)
    hole = cyl(1.2, -1.0, 30.0, n=32) + mf.Manifold.cylinder(4.0, 2.8, 2.8, 40).translate((0, 0, -0.5)) + mf.Manifold.cylinder(1.9, 2.8, 0.9, 40).translate((0, 0, 3.49))
    return m - hole


def upright(m, c):
    """세로축이 z 인 몸을 세워(세로축이 y) c 에"""
    return m.rotate((-90.0, 0.0, 0.0)).translate(c)


def ball_at(q):
    return upright(ball_local(), (XL, ball_y(q), ZC))


def wt_at(q):
    return upright(wt_local(), (XR, wt_y(q), ZW))


def at_f(m, a=0.0):
    return m.rotate((0.0, 0.0, a)).translate((F[0], F[1], 0.0))


def at_p(m, a=0.0):
    return m.rotate((0.0, 0.0, a)).translate((P[0], P[1], 0.0))


def pawl_at(q, d):
    w = rot(S, q)
    return pawl_local().rotate((0.0, 0.0, q + d)).translate((F[0] + w[0], F[1] + w[1], 0.0))


# ── 끈 ──
def cords(q):
    """끈 세 가닥의 점들"""
    b = beta(q)
    main = [(*pol(RA, a, P), ZC) for a in np.linspace(A_HI - 5.0 + b, 0.0, 14)] + [(XR, F[1], ZC)]
    main += [(*pol(RD, a, F), ZC) for a in np.linspace(0.0, -(160.0 - q), 24)]
    ball = [(*pol(RA, a, P), ZC) for a in np.linspace(180 - A_HI + 5.0 + b, 180.0, 14)] + [(XL, ball_y(q) + BALL_TOP - 0.3, ZC)]
    rew = [(*pol(RD, a, F), ZW) for a in np.linspace(160.0 + q, 0.0, 24)] + [(XR, wt_y(q) + WT_H, ZW)]
    return dict(main=main, ball=ball, rew=rew)


def rope_solid(pts):
    s = mf.Manifold.sphere(ROPE_D / 2 - 0.06, 10)
    parts = [mf.Manifold.batch_hull([s.translate(tuple(float(v) for v in a)), s.translate(tuple(float(v) for v in b))]) for a, b in zip(pts, pts[1:])]
    return mf.Manifold.batch_boolean(parts, mf.OpType.Add)


# ═════════════════ 움직이는 것, 서 있는 것 ═════════════════
@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "살창 덮개": at_f(lid_local()), "받침 통": at_p(boss_local()), "빔 마개": at_p(cap_local()),
         "플라이휠 축 꼬치": sk(F, -K.BOARD_T, -K.BOARD_T + SK_F), "빔 핀 꼬치": sk(P, -K.BOARD_T, -K.BOARD_T + SK_P)}
    for h in H_LID:
        d[f"덮개 꼬치 {h}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_LID)
    return d


def movers(s):
    """s: (드럼 각, 당기는 중)"""
    q, pull = s if isinstance(s, tuple) else (s, True)
    b, q, f, d = state(q, pull)
    return {"흔들 빔": at_p(beam_local(), b), "플라이휠": at_f(flywheel_local(), f), "래칫": at_f(ratchet_local(), f),
            "드럼": at_f(drum_local(), q), "폴": pawl_at(q, d), "구슬": ball_at(q), "되감기 추": wt_at(q)}


ASM = 0.0


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    """플라이휠과 드럼은 둥글어 돌아도 윤곽이 같으므로 서 있는 몸으로 넣음(스침 마찰이 빠져 힘이 더 크게 나오는 쪽). 폴 핀은 드럼 원 안, 덮개 가운데 통은 덮개 윤곽 안"""
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    atF = lambda g: affinity.translate(g, *F)                                   # noqa: E731
    d = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
         "살창 덮개": ("fix", fat(atF(lid_outline())), Z_L1),
         "받침 통과 빔 마개": ("fix", fat(circ(9.0, P)), Z_CAP0 + CAP_H),
         "흔들 빔": ("B", fat(beam_plan()), Z_B1),
         "드럼": ("fix", fat(circ(R_FL, F)), Z_D1),
         "폴": ("P", fat(pawl_plan()), Z_R1),
         "플라이휠": ("fix", fat(circ(R_FW, F, n=192)), Z_FW1),
         "래칫": ("W", fat(ratchet_plan()), Z_R1),
         "구슬": ("K", fat(circ(BALL_R)), ZC + BALL_R),
         "되감기 추": ("T", fat(box(-WT_W / 2, 0.0, WT_W / 2, WT_H)), ZW + WT_D / 2)}
    return d


def pose(q, pull, e):
    b, q, f, d = state(q, pull, e)
    w = rot(S, q)
    return {"B": (b, P), "P": (q + d, (F[0] + w[0], F[1] + w[1])), "W": (f, F), "K": (0.0, (XL, ball_y(q))), "T": (0.0, (XR, wt_y(q)))}


# 손이 가장 멀리 가는 자리: 플라이휠 둘레를 거꾸로 돌릴 때(드럼 1 도에 플라이휠도 1 도) = 빔 좌표에서 반지름 R_FW * RATIO
R_HAND = R_FW * RATIO
SAME = "빔 각, 드럼 각, 끈에 매달린 자리는 끈 길이로 정해지고 뽑기 오차에 안 바뀜(폴만 오차마다 풂)"


def pinch_paths():
    def up(t, e):
        return pose(t, True, e)

    def down(t, e):
        return pose(QMAX - t, False, e)
    hand = [("B", (R_HAND, 0.0))]
    return [X.Path("당기는 길", up, 0.0, QMAX, "oneway", hand=hand, same=SAME),
            X.Path("되돌아오는 길", down, 0.0, QMAX, "oneway", hand=hand, same=SAME)]


def finger_solids(path, t, e):
    s = (t, True) if path == "당기는 길" else (QMAX - t, False)
    return [*statics().values(), *movers(s).values()]


WHY_FREE = "꼬치와 통, 끈으로 정해진 자리. 놀음은 윤곽 오차 0.3 안"
G_PLAY = [(0.0, 0.25, 0.0), (0.0, -0.25, 0.0), (0.0, 0.0, 0.25), (0.0, 0.0, -0.25)]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, pinch_paths(), plays={"B": G_PLAY}, no_play={g: WHY_FREE for g in "PWKT"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 무게, 힘, 관성 ═════════════════
def mass_g(m):
    """벽 4겹, 위아래 1.2, 속 15퍼센트일 때의 무게 g"""
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.2 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHO


@lru_cache(None)
def masses():
    return dict(beam=mass_g(beam_local()), drum=mass_g(drum_local()), pawl=mass_g(pawl_local()), ball=mass_g(ball_local()),
                wt=wt_local().volume() * RHO, fly=mass_g(flywheel_local()) + mass_g(ratchet_local()))


def rewind_balance(mu=0.3):
    """되감는 힘과 버티는 것(모두 드럼 끈 반지름에서의 힘 N): (추, {이름: 값})"""
    M = masses()
    W, Wb = M["wt"] * G9, M["ball"] * G9
    ps = K.SKEWER_D / 2
    res = {"구슬 무게": Wb,
           "드럼 구멍 마찰": mu * (M["drum"] + M["pawl"]) * G9 * BORE_D / RD,
           "빔 핀 마찰": mu * (M["beam"] * G9 + W + Wb) * ps / RA,
           "폴이 이를 타는 마찰": M["pawl"] * G9 * (1.0 + mu) * (RT + mu * BORE_D) / RD,
           "빔 무게중심이 핀 위에 있어 기우는 힘": M["beam"] * G9 * abs(beam_plan().centroid.y) * math.sin(B_LIM * DEG) / RA}
    return W, res


def coast(T_pull=0.5, mu=0.3):
    """구슬을 T_pull 초에 당겼다 놓을 때: (플라이휠이 끝에 가진 빠르기 도/초, 손을 뗀 뒤 더 가는 각 도)"""
    ms = masses()["fly"] * 1e-3
    I = 0.5 * ms * (R_FW * 1e-3) ** 2
    om = 2 * QMAX / T_pull * DEG                                               # 끝에서의 빠르기(고르게 빨라진다고 봄)
    tq = mu * ms * 9.81 * K.SKEWER_D / 2 * 1e-3 + mu * masses()["pawl"] * 1e-3 * 9.81 * RT * 1e-3
    return om / DEG, om * om / (2 * tq / I) / DEG


# ═════════════════ 부품, 꼬치 ═════════════════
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
    dict(file="360-flywheel.stl", label="플라이휠(원판과 축 통이 한 몸)", count=1, make=lambda: flat_make(flywheel_local()), pose="원판을 바닥에 놓고 축 통이 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 40퍼센트"),
    dict(file="360-ratchet.stl", label="래칫 바퀴", count=1, make=lambda: flat_make(ratchet_local()), pose="눕혀 뽑아요. 벽 4겹, 채움 50퍼센트, 밝은 색"),
    dict(file="360-drum.stl", label="드럼(폴 핀과 한 몸)", count=1, make=lambda: flat_make(drum_local()), pose="핀이 위로 서게 눕혀 뽑아요(서포트 없이). 벽 6겹, 채움 30퍼센트, 노란색"),
    dict(file="360-pawl.stl", label="폴(걸쇠)", count=1, make=lambda: flat_make(pawl_local()), pose="눕혀 뽑아요. 벽 4겹, 빨간색"),
    dict(file="360-lid.stl", label="살창 덮개(발 넷과 한 몸)", count=1, make=lambda: flat_make(flip(lid_local())), pose="앞판을 바닥에 놓고 벽과 발이 위로 가게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="360-beam.stl", label="흔들 빔(활 머리 둘)", count=1, make=lambda: flat_make(flip(beam_local())), pose="앞면을 바닥에 놓고 작은 돌기 둘이 위로 가게 뽑아요(서포트 없이). 벽 4겹, 채움 30퍼센트"),
    dict(file="360-boss.stl", label="받침 통(빔 뒤)", count=1, make=lambda: flat_make(boss_local()), pose="세워 뽑아요. 벽 4겹"),
    dict(file="360-cap.stl", label="빔 마개", count=1, make=lambda: flat_make(flip(cap_local())), pose="막힌 면을 바닥에 놓고 뽑아요"),
    dict(file="360-ball.stl", label="손잡이 구슬", count=1, make=lambda: flat_make(ball_local()), pose="납작한 아랫면을 바닥에 놓고 뽑아요. 파란색"),
    dict(file="360-weight.stl", label="되감기 추", count=1, make=lambda: flat_make(wt_local()), pose="밑면을 바닥에 놓고 뽑아요. 채움 100퍼센트(속을 꽉 채워야 해요)"),
]
SKEWERS = [
    dict(len=SK_F, count=1, use="플라이휠 축", at=[H_F]),
    dict(len=SK_LID, count=len(H_LID), use="살창 덮개를 뒤판에", at=list(H_LID)),
    dict(len=SK_P, count=1, use="빔 핀", at=[H_P]),
]
RINGS = {}
BUY = [("끈(지름 1.5 mm 안팎의 안 늘어나는 면실)", f"{CORD_CM} cm(세 가닥으로 잘라 써요)")]
CUT_TXT = f"{SK_F} mm {len(H_LID) + 1}개, {SK_P} mm 1개"


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="구슬을 당기면 흔들 빔의 오른쪽이 올라가며 끈이 드럼을 돌려요. 드럼은 플라이휠 축에 헐겁게 끼워져 있고, 축에는 래칫 바퀴가 꽉 끼워져 있어요. "
              "드럼에 달린 폴이 래칫 이의 곧은 면을 밀 때만 플라이휠이 함께 돌아요. 구슬을 놓으면 추가 드럼을 거꾸로 돌려요. 이때 폴은 이의 비탈을 타고 딸깍 넘어가서 플라이휠을 끌지 않아요. "
              f"그래서 빔은 왔다 갔다 해도 플라이휠은 한 번 당길 때마다 한 걸음({ADV:.0f}도)씩 늘 같은 쪽으로만 가요.",
    steps=[
        f"꼬치를 {CUT_TXT}로 잘라 끝을 사포로 다듬어요. 플라이휠 원판의 홈, 드럼 앞면의 홈을 사인펜으로 칠해 눈금을 만들어요.",
        f"{SK_F} mm 꼬치 1개를 {H_F} 구멍에 끝까지 꽂고 플라이휠을 원판이 뒤로 가게 끼워요. 축 통에 드럼을 핀이 앞으로 가게 헐겁게 끼워요.",
        "끈 25 cm 두 가닥을 드럼의 두 틈에 하나씩 끼우고 드럼 앞면 쪽에 매듭을 지어 걸어요. 주 끈은 뒤쪽 홈에 시계 쪽으로 반 바퀴 감아 오른쪽 위로, 되감기 끈은 앞쪽 홈에 반시계 쪽으로 반 바퀴 감아 오른쪽 아래로 빼요.",
        "축 통 끝의 육각에 래칫 바퀴를 곧은 면이 그림처럼 가게 눌러 끼워요. 빨간 폴을 드럼 핀에 끼우고 코가 이에 얹히게 해요.",
        f"살창 덮개를 앞에서 씌워요. 끈 두 가닥은 덮개 벽의 틈으로 빼요. {SK_LID} mm 꼬치 12개를 {', '.join(H_LID)} 구멍에 덮개 발을 지나 끝까지 꽂아요.",
        f"{SK_P} mm 꼬치 1개를 {H_P} 구멍에 꽂고 받침 통, 흔들 빔(돌기가 뒤로), 빔 마개 순서로 끼워요.",
        "주 끈을 빔 오른쪽 활 머리 홈을 따라 올려 머리의 작은 구멍에 묶어요. 되감기 끈 끝에는 추를 꿰어 매듭지어요. 빔을 왼쪽 끝이 올라간 자세로 두면 추가 바닥판에 살짝 앉게 길이를 맞춰요.",
        "남은 끈을 빔 왼쪽 활 머리의 구멍에 묶고 홈을 따라 내려 구슬을 꿰어 매듭지어요. 구슬을 바닥판까지 당겼을 때 추가 가장 높이 올라가면 길이가 맞아요.",
        "구슬을 잡고 바닥판까지 천천히 당겼다가 살며시 놓기를 되풀이해요. 빔, 드럼 눈금, 플라이휠 눈금이 어느 쪽으로 움직이는지 견주어 봐요.",
    ],
    ask=["구슬을 놓아 빔이 되돌아올 때 드럼 눈금과 플라이휠 눈금은 각각 어떻게 될까요?",
         "빔을 한 번 조금만 흔들면 플라이휠이 하나도 안 갈 수 있어요. 왜 그럴까요?",
         "폴을 빼면 플라이휠은 돌까요?"],
    simplify=[
        "원본에는 나무 기둥과 받침대가 있지만 여기서는 빔 핀을 뒤판에 바로 세웠어요.",
        "되돌아올 때 드럼을 되감는 추와 끈은 원본 그림에 없어 더했어요.",
        "원본의 말린 스프링은 빼고 폴이 제 무게로 이에 내려앉게 했어요.",
        "원본의 바퀴살 넷인 큰 플라이휠은 손가락이 살에 걸리지 않게 살 없는 작은 원판으로 바꿨어요. 그래서 혼자 오래 돌지는 않아요. 손을 빨리 당기면 조금 더 돌아요.",
        "원본의 드럼과 래칫은 훤히 보이지만 손가락이 끼지 않게 살창 덮개를 씌웠어요. 살 사이로 폴이 보여요.",
        "원본보다 빔의 활 머리, 드럼, 래칫의 크기 비를 조금 바꿨어요(빔 1도에 드럼 2.2도).",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 추는 속을 꽉 채워 뽑아야 드럼이 잘 되감겨요. 끈이 감기는 곳과 덮개 틈에는 손가락을 넣지 않아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 부러짐 ═════════════════
def zsec(w, t):
    """폭 w(굽는 쪽), 두께 t 인 네모 살의 단면 계수(겉만)"""
    return X.zmod_axis(X.shell(box(-t / 2, -w / 2, t / 2, w / 2)))


def knee_off():
    """폴 핀과 코를 잇는 줄에서 굽은 곳까지"""
    a, b = (N0[0] - S[0], N0[1] - S[1]), (KNEE[0] - S[0], KNEE[1] - S[1])
    return abs(a[0] * b[1] - a[1] * b[0]) / math.hypot(*a)


def rib_span():
    g = lid_slots()
    return max(p.bounds[3] - p.bounds[1] for p in getattr(g, "geoms", [g]))


def stress_rows():
    H = X.HOLD
    zsk = math.pi * K.SKEWER_D ** 3 / 32
    t = Z_B1 - Z_B0
    Fp = H * RD / 13.3                                                          # 끈을 50 뉴턴으로 당길 때 폴이 받는 힘
    zb = zsec(2 * BAR_HH, t) * (1 - (K.TURN_D / (2 * BAR_HH)) ** 3)
    out = [("흔들 빔 가운데(구슬 쪽을 50 뉴턴, 핀 구멍 빼고 띠만)", H * RA / zb, X.LIM_P),
           ("폴 핀 뿌리(끈을 50 뉴턴으로 당길 때)", Fp * ((Z_R0 + Z_R1) / 2 - Z_D1) / (math.pi * (2 * PIN_R) ** 3 / 32), X.LIM_X),
           ("폴 팔 굽은 곳(같은 힘, 핀과 코를 잇는 줄에서 벗어난 만큼 굽음)", Fp / (2 * KNEE_R * (Z_R1 - Z_R0)) + Fp * knee_off() / ((Z_R1 - Z_R0) * (2 * KNEE_R) ** 2 / 6), X.LIM_P),
           ("래칫 이 뿌리(같은 힘)", Fp * (RT - RR) / ((Z_R1 - Z_R0) * 4.9 ** 2 / 6), X.LIM_P),
           ("육각 축 통 비틀림(같은 힘)", Fp * 13.3 / (math.pi * (HEX_A ** 4 - K.TURN_D ** 4) / (16 * HEX_A)), X.LIM_X),
           ("빔 핀 꼬치(양쪽 끈을 50 뉴턴씩, 받침 통 앞면에서)", 2 * H * (ZC - (Z_B0 - 0.2)) / zsk, X.LIM_SK),
           ("플라이휠 축 꼬치(드럼을 50 뉴턴으로 당김, 뒤판과 덮개 두 끝에서 받침)", H * ZC * (Z_L0 - ZC) / Z_L0 / zsk, X.LIM_SK),
           ("덮개 발 기둥 뿌리(덮개를 옆에서 50 뉴턴, 발 넷이 나눔, 발마다 기둥 하나로만 셈)", X.post_stress(H / 4 * Z_L1, 5.0, K.FIT_D / 2), X.LIM_X),
           ("덮개 살(살 하나를 50 뉴턴으로 누름, 벽에서 벽까지)", H * rib_span() / 8 / (RIB * (Z_L1 - Z_L0) ** 2 / 6), X.LIM_P),
           ("빔 끝을 앞에서 50 뉴턴(뒤 돌기가 뒤판에 닿아 받침)", H * 6.0 / (2 * BAR_HH * t ** 2 / 6), X.LIM_P)]
    return out


def anchor_rows():
    pts = {"덮개": [(*K.hole(h), Z_L1) for h in H_LID] + [(F[0], F[1], Z_L1), (F[0], F[1] + LID_OUT, Z_L1), (F[0], F[1] - LID_OUT, Z_L1)]}
    foot = unary_union([circ(5.0, K.hole(h)) for h in H_LID])
    return X.anchor_pull(foot, [K.hole(h) for h in H_LID], pts)


# ═════════════════ 검사 ═════════════════
def seen():
    def pawl_(s):
        q, pull = s
        _, _, _, d = state(q, pull)
        w = rot(S, q)
        g = pawl_plan().buffer(-0.5)
        x0, y0, x1, y1 = g.bounds
        pts = [(x, y) for x in np.arange(x0, x1, 1.3) for y in np.arange(y0, y1, 1.3) if g.contains(Point(x, y))]
        return [np.array((F[0] + w[0] + rot(p, q + d)[0], F[1] + w[1] + rot(p, q + d)[1], Z_R1 + 0.05)) for p in pts]

    def fly_(s):
        f = fly(*s)
        return [np.array((F[0] + pol(r, 60 + f + a)[0], F[1] + pol(r, 60 + f + a)[1], Z_FW1 + 0.05)) for r in (33.0, 34.8, 36.6) for a in (-1.5, 0.0, 1.5)]

    def drum_(s):
        q = s[0]
        return [np.array((F[0] + pol(r, 100 + q + a)[0], F[1] + pol(r, 100 + q + a)[1], Z_D1 - 0.95)) for r in (16.5, 18.5, 20.5, 22.0) for a in (-2.0, 0.0, 2.0)]

    def beam_(s):
        b = beta(s[0])
        return [np.array((*pol(r, b + a, P), Z_B1 + 0.05)) for r in (20.0, 35.0, 50.0) for a in (0.0, 180.0)]

    def solids(s):
        return [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.2, 1.75, 6.4), (-0.15, 1.62, 0.0), (-40.0, 85.0, 15.0), 50.0)
    poses = [(float(v), True) for v in np.linspace(0, QMAX, 5)] + [(float(v), False) for v in np.linspace(QMAX, 0, 5)]
    return X.seen({"폴": pawl_, "플라이휠 눈금": fly_, "드럼 눈금": drum_, "흔들 빔": beam_}, solids, poses, eye)


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [H_F, H_P, *H_LID]
    rows.add("자리: 꼬치가 뒤판 구멍에, 구슬과 추가 뒤판과 바닥판 안", all(K.name_of(*K.hole(h)) == h for h in holes) and XL - BALL_R >= K.BOARD_X[0] and min(BALL_LO - 6.0, WT_LO) >= K.BASE_TOP - 1e-9
             and P[1] + HEAD_OUT * math.sin((A_HI + B_LIM) * DEG) <= K.BOARD_Y[1] + 11.0,
             f"플라이휠 축 {H_F}, 빔 핀 {H_P}, 덮개 {', '.join(H_LID)}. 다 당기면 구슬 밑이 바닥판에 닿고, 놓으면 추가 바닥판에 앉음(멈춤은 바닥판). 활 머리 위 끝은 다 기울 때 뒤판 위로 10 mm 쯤 나옴")
    # 요점: 두 왕복
    fl = [fly(float(q), True) for q in np.linspace(0, QMAX, 200)]
    rows.add("요점 1: 빔이 왔다 갔다 해도 플라이휠은 한 방향으로만, 한 번 당길 때 한 걸음", all(b >= a - 1e-9 for a, b in zip(fl, fl[1:])) and abs(fl[-1] - fl[0] - ADV) < 1e-6 and ADV >= PIT and ADV % PIT == 0,
             f"빔 {2 * B_LIM:g}도 흔들면 드럼 {QMAX:.1f}도 갔다가 돌아오고(빔 각의 {RATIO:g}배), 플라이휠은 {ADV:g}도 감. 당길 때 처음 {QMAX - ADV:.1f}도는 폴이 이에 닿으러 가는 몫")
    ds = [pawl_d(round(float(r), 2)) for r in np.linspace(-ADV - (QMAX - ADV), 0, 233)]
    push = [abs(pawl_d(0.0)), abs(pawl_d(-PIT))]
    stop_ok = all(put(pawl_plan(), a + pawl_d(0.0), rot(S, a)).intersection(ratchet_plan()).area > 0.05 for a in (1.5, 3.0))
    up, drops = False, 0
    for v_ in ds[::-1]:
        up, drops = (True, drops) if v_ < -4.0 else (False, drops + 1) if up and v_ > -0.5 else (up, drops)
    rows.add("요점 2: 드럼이 밀 때는 폴 코가 이의 곧은 면에 걸리고, 거꾸로 갈 때는 비탈을 타고 들렸다 떨어짐", stop_ok and max(push) < 1.5 and min(ds) < -6.0 and drops >= 2,
             f"닿은 자세 각 {push[0]:.2f}도, 가장 들림 {-min(ds):.1f}도, 한 번 돌아올 때 딸깍 {drops}번. 드럼을 1.5도 더 밀면 폴이 이에 파고들 자리라 이를 밈")
    gang = []
    for q in np.linspace(0, QMAX, 12):
        for pull in (True, False):
            _, qq, _, d = state(float(q), pull)
            c = (N0[0] - S[0], N0[1] - S[1])
            gang.append(-math.cos((math.degrees(math.atan2(c[1], c[0])) + qq + d) * DEG))
    rows.add("폴이 제 무게로 이에 내려앉음: 온 움직임에서 폴 코가 핀보다 왼쪽", min(gang) > 0.15, f"무게 팔의 몫 가장 작을 때 {min(gang):.2f}")
    W, res = rewind_balance()
    rows.add("추가 드럼과 빔을 되돌림: 추 무게가 버티는 힘 합의 1.2배 넘음(마찰 0.3 으로 어림)", W >= 1.2 * sum(res.values()),
             f"추 {masses()['wt']:.1f} g({W * 100:.1f} 센티뉴턴), 버티는 것 {sum(res.values()) * 100:.1f} 센티뉴턴: " + ", ".join(f"{k} {v * 100:.1f}" for k, v in res.items()))
    om, ang = coast()
    rows.add("참고: 플라이휠이 혼자 더 도는 각(0.5초에 당길 때, 마찰 0.3 으로 어림, 합격 기준 아님)", True,
             f"플라이휠 {masses()['fly']:.0f} g, 끝 빠르기 {om:.0f}도 매 초, 손이 멈춘 뒤 {ang:.0f}도. 한 걸음씩 가는 것으로 안내하고 계속 돈다고 쓰지 않음")
    T_back = 10.0 * R_FW / RD
    rows.add(f"끈이 감겨 드는 자리: 손가락 힘 윗값(끈 당김의 두 배)이 {X.PINCH_LIM:.1f} 뉴턴 아래", 2 * max(10.0, T_back) <= X.PINCH_LIM,
             f"구슬이나 빔 끝을 10 뉴턴으로: 끈 당김 10, 두 배 20.0. 플라이휠 둘레를 거꾸로 10 뉴턴으로: 끈 당김 {T_back:.1f}, 두 배 {2 * T_back:.1f}(드럼 쪽은 덮개 속). "
             "플라이휠이 혼자 돌 때는 폴이 이를 넘어가 드럼과 끈에 힘을 안 줌")
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge(list(J.values())), "손가락 끼임: 뒤판, 바닥판, 덮개, 받침 통과 마개, 빔, 드럼, 폴, 플라이휠, 래칫, 구슬, 추(뺀 짝 없음. 손은 가장 멀리 가는 플라이휠 둘레)")
    rows.stress(stress_rows(), note="잡고 누르거나 당기는 힘은 50 뉴턴")
    rows.pegs(anchor_rows(), len(H_LID))
    poses = [(float(v), True) for v in np.linspace(0, QMAX, 30)] + [(float(v), False) for v in np.linspace(QMAX, 0, 45)]
    v, who, n = X.overlap(S0, movers, poses)
    v2, who2 = 0.0, ""
    for s in poses[::8]:
        c = cords(s[0])
        solids = {**S0, **movers(s)}
        for nm, pts in c.items():
            rp = rope_solid(pts)
            for on, o in solids.items():
                if on in ("구슬", "되감기 추") or (on == "흔들 빔" and nm != "rew"):
                    rr = rp
                    for h in beam_holes():
                        rr = rr - cyl(2.6, 0.0, 40.0, (P[0] + rot(h, beta(s[0]))[0], P[1] + rot(h, beta(s[0]))[1]), 24)
                    end = pts[-1]
                    rr = rr - mf.Manifold.sphere(2.0, 16).translate(tuple(float(x) for x in end))
                else:
                    rr = rp
                vv = X.hit(rr, o)
                if vv > v2:
                    v2, who2 = vv, f"{nm}~{on}(드럼 {s[0]:.0f}도)"
    rows.add("실제 입체끼리 겹침 0(당길 때와 돌아올 때 모두), 끈도 부품을 안 뚫음", v <= X.TOL_V and v2 <= 1.0,
             f"{n}자세, 부품 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''}, 끈 {v2:.3f}{'(' + who2 + ')' if v2 > 1e-6 else ''} 세제곱 mm")
    m = movers((ASM, True))
    z = (0, 0, 1)
    order = [("플라이휠 축 꼬치", S0["플라이휠 축 꼬치"], z, 45.0), ("플라이휠", m["플라이휠"], z, 45.0), ("드럼", m["드럼"], z, 40.0), ("래칫", m["래칫"], z, 30.0), ("폴", m["폴"], z, 25.0),
             ("살창 덮개", S0["살창 덮개"], z, 45.0), *((f"덮개 꼬치 {h}", S0[f"덮개 꼬치 {h}"], z, 35.0) for h in H_LID),
             ("빔 핀 꼬치", S0["빔 핀 꼬치"], z, 30.0), ("받침 통", S0["받침 통"], z, 30.0), ("흔들 빔", m["흔들 빔"], z, 30.0), ("빔 마개", S0["빔 마개"], z, 25.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    st = {"플라이휠 앞": X.first_stop(m["플라이휠"], [S0["살창 덮개"], m["드럼"]], z), "드럼 앞": X.first_stop(m["드럼"], [m["래칫"], S0["살창 덮개"]], z),
          "폴 앞": X.first_stop(m["폴"], [S0["살창 덮개"]], z, 4.0), "빔 앞": X.first_stop(m["흔들 빔"], [S0["빔 마개"]], z), "빔 뒤": X.first_stop(m["흔들 빔"], [S0["받침 통"]], (0, 0, -1))}
    rows.add("안 빠짐: 덮개, 래칫, 마개, 받침 통이 막음", all(t < 2.0 and w > 0.02 for t, w in st.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in st.items()) + ". 마개와 래칫의 빠짐은 마찰로 버팀")
    # 참고(합격 기준 아님): 판정에 넣지 않은 나쁜 경우
    foot = unary_union([circ(5.0, K.hole(h)) for h in H_LID])
    cp = X.anchor_pull(foot, [K.hole(h) for h in H_LID], {"끈": [(XR, F[1], ZC)]})["끈"]
    rows.add("참고: 판정에 넣지 않은 값(합격 기준 아님)", True,
             f"끈을 50 뉴턴으로 당기는 힘을 덮개 꼬치 12개만으로 받는다고 칠 때 꼬치 하나 {cp:.1f} 뉴턴(실제로는 드럼 축 꼬치가 받음). "
             f"흔들 빔 끝을 앞으로 50 뉴턴으로 잡아당기면 마개 모서리를 받침으로 빔 핀 쪽에 {X.HOLD * (RA - 9.0) / 9.0:.0f} 뉴턴이 걸려, 마찰로만 버티는 마개가 빠질 수 있음")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 하나가 300 세제곱 cm 아래", max(vol.values()) < 300, ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    ok_len = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    rows.add("꼬치 길이 5 mm 단위, 끝이 덮개 앞면보다 속(덮개 발 꼬치는 앞판 구멍 속에서 끝남)과 마개 속", ok_len and -K.BOARD_T + SK_F < Z_L1 and -K.BOARD_T + SK_LID <= Z_L1 and -K.BOARD_T + SK_P < Z_CAP0 + CAP_H,
             f"{CUT_TXT}. 축 꼬치 끝 {-K.BOARD_T + SK_F}, 덮개 꼬치 끝 {-K.BOARD_T + SK_LID}, 빔 핀 끝 {-K.BOARD_T + SK_P}")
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
    need = sum(sum(math.dist(a, b) for a, b in zip(p, p[1:])) for p in cords(0.0).values()) / 10 + 24
    ok = not wrong and used == want and 5 <= len(T) <= 9 and named == set(holes) and need <= CORD_CM
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 길이와 개수, 끈 길이, 구멍 이름이 표와 같음", ok, f"맞음. 끈은 길과 매듭 {need:.0f} cm, 준비 {CORD_CM} cm" if ok else f"틀림 {wrong} {used} {want} {named} {need:.0f}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = dict(lid=("#cbd5e1", "#475569"), fly=("#94a3b8", "#334155"), drum=("#e8c25a", "#8a6a1a"), ratchet=("#e2e8f0", "#475569"),
           pawl=("#dc4a3a", "#7f1d1d"), beam=("#c79a5f", "#7a5426"), ball=("#4f86c6", "#1e3a5f"), wt=("#6b7280", "#1f2937"), cap=("#cbd5e1", "#475569"))
CORD_COL = "#8b5e2a"


def front(q, pull=True):
    b, q, fa, d = state(q, pull)
    atF = lambda g: affinity.translate(g, *F)                                   # noqa: E731
    w = rot(S, q)
    c = cords(q)
    return dict(fly=atF(circ(R_FW)), mark=atF(affinity.rotate(flywheel_mark(), fa, origin=(0, 0))),
                drum=atF(circ(R_FL).difference(circ(BORE_D))), dmark=atF(affinity.rotate(drum_mark(), q, origin=(0, 0))),
                ratchet=atF(affinity.rotate(ratchet_plan(), fa, origin=(0, 0))), pawl=put(pawl_plan(), q + d, (F[0] + w[0], F[1] + w[1])),
                pin=circ(PIN_R, (F[0] + w[0], F[1] + w[1])), lid=atF(lid_outline().difference(lid_slots())),
                beam=put(beam_plan(), b, P), boss=circ(9.0, P), ball=circ(BALL_R, (XL, ball_y(q))),
                wt=box(XR - WT_W / 2, wt_y(q), XR + WT_W / 2, wt_y(q) + WT_H),
                cords=unary_union([LineString([(p[0], p[1]) for p in pts]).buffer(ROPE_D / 2, 4) for pts in c.values()]))


def draw_assembly():
    f = K.Fig(1900, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(덮개는 투명하게)", "h", "start", px=True)
    f.text(20, 52, "구슬을 당기면 빔 오른쪽이 올라가 드럼을 돌리고, 폴이 래칫을 밀어 플라이휠이 한 걸음 가요. 놓으면 드럼만 되돌아와요.", "s", "start", px=True)
    f.at(760, 850, 4.4)
    f.board()
    f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(QMAX * 0.5)
    for k, col, op in (("fly", COL["fly"], 1.0), ("mark", ("#facc15", "#854d0e"), 1.0), ("drum", COL["drum"], 1.0), ("dmark", ("#7f1d1d", "#7f1d1d"), 1.0), ("ratchet", COL["ratchet"], 1.0),
                       ("pin", COL["drum"], 1.0), ("pawl", COL["pawl"], 1.0), ("lid", COL["lid"], 0.35), ("boss", COL["cap"], 1.0), ("beam", COL["beam"], 0.95),
                       ("cords", (CORD_COL, CORD_COL), 1.0), ("ball", COL["ball"], 1.0), ("wt", COL["wt"], 1.0)):
        f.path(g[k], *col, 1.0, op)
    f.path(circ(9.0, P), *COL["cap"], 1.0)
    f.path(circ(6.0, F), *COL["cap"], 0.9)
    for h in (H_F, H_P, *H_LID):
        f.skewer_end(*K.hole(h), name="")
    L, R = -150.0, 125.0
    f.label(-85.0, 133.0, L, 150, f"흔들 빔(핀 {H_P})", "end", "s")
    f.label(XL, 110.0, L, 112, "끈", "end", "s")
    f.label(XL - 3, ball_y(QMAX * 0.5), L, 55, "손잡이 구슬(당겨요)", "end", "s")
    f.label(F[0] - 33, F[1] - 16, L, 30, "플라이휠(눈금 홈)", "end", "s")
    f.label(F[0] - 20, F[1] + 14, L, 90, "살창 덮개", "end", "s")
    f.label(XR, 120.0, R, 152, "주 끈", "start", "s")
    f.label(F[0] + 14, F[1] + 19, R, 130, "빨간 폴", "start", "s")
    f.label(F[0] + 8, F[1] + 2, R, 108, f"래칫 바퀴(축 {H_F})", "start", "s")
    f.label(F[0] + 12, F[1] - 18, R, 66, "드럼(축에 헐거움)", "start", "s")
    f.label(XR + 6, wt_y(QMAX * 0.5) + 6, R, 24, "되감기 추", "start", "s")
    for h in H_LID:
        c = K.hole(h)
        f.text(c[0], c[1] + 7.5, h, "hn")
    f.text(1520, 130, "옆에서 본 앞뒤 차례(뒤판에서 앞으로)", "t", "start", px=True)
    for i, t_ in enumerate((f"플라이휠 {Z_FW0:g}에서 {Z_FW1:g} mm", f"드럼 {Z_D0:g}에서 {Z_D1:g} mm(뒤 홈 주 끈, 앞 홈 되감기 끈)", f"래칫과 폴 {Z_R0:g}에서 {Z_R1:g} mm",
                            f"덮개 앞판 {Z_L0:g}에서 {Z_L1:g} mm", f"흔들 빔 {Z_B0:g}에서 {Z_B1:g} mm", f"꼬치: {CUT_TXT}")):
        f.text(1520, 162 + 26 * i, t_, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1600, 1150)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 3.4
    at = dict(flywheel=(220, 260), ratchet=(500, 260), drum=(730, 260), pawl=(950, 260), lid=(1300, 320), beam=(420, 700), boss=(940, 680), cap=(1070, 680), ball=(1200, 680), weight=(1400, 680))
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
    K.notes(f, 1060, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.", f"더 살 것: 끈 {CORD_CM} cm."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front(0.0)
    fly_ = [g["fly"].difference(g["mark"])]
    drum_ = [g["drum"].difference(g["dmark"])]
    rp = [g["ratchet"], g["pawl"]]
    lid_ = [g["lid"]]
    beam_ = [g["beam"], g["boss"]]
    ys = front(0.0)
    c = cords(0.0)
    line = lambda n: LineString([(p[0], p[1]) for p in c[n]]).buffer(1.0, 4)     # noqa: E731
    a1 = [*fly_]
    a2 = [*a1, *drum_]
    a3 = [*a2]
    a4 = [*a3, *rp]
    a5 = [*a4, *lid_]
    a6 = [*a5, *beam_]
    a7 = [*a6, line("main"), line("rew"), ys["wt"]]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=[*fly_, *drum_], sk=[H_F]),
        dict(cap=T[2], old=a2, new=[line("main"), line("rew")], sk_old=[H_F]),
        dict(cap=T[3], old=a3, new=rp, sk_old=[H_F]),
        dict(cap=T[4], old=a4, new=lid_, sk=[], sk_old=[H_F, *H_LID],
             text=[(sum(K.hole(h)[0] for h in g_) / 3, max(K.hole(h)[1] for h in g_) + 5.5, " ".join(g_)) for g_ in H_PADS]),
        dict(cap=T[5], old=a5, new=beam_, sk=[H_P], sk_old=[H_F, *H_LID]),
        dict(cap=T[6], old=a6, new=[line("main"), ys["wt"]], sk_old=[H_F, *H_LID]),
        dict(cap=T[7], old=a7, new=[line("ball"), ys["ball"]], sk_old=[H_F, *H_LID]),
        dict(cap=T[8], old=[*a7, line("ball"), ys["ball"]], arrows=[(-108.0, 55.0, -108.0, 22.0), (14.0, 120.0, 14.0, 150.0)], spin=[(F[0], F[1], 36.0, 120.0, 200.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers((ASM, True))
    c = cords(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, h, solid: dict(kind="skewer", len=n, at=h, solid=solid)           # noqa: E731
    buy = lambda lab, solid: dict(kind="buy", label=lab, solid=solid)                  # noqa: E731
    return dict(turn=0, view=dict(az=30, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[sk_(SK_F, H_F, S_["플라이휠 축 꼬치"]), pr("flywheel", m["플라이휠"]), pr("drum", m["드럼"])]),
        dict(text=T[2], add=[buy("끈 25 cm", rope_solid(c["main"])), buy("끈 25 cm", rope_solid(c["rew"]))]),
        dict(text=T[3], add=[pr("ratchet", m["래칫"]), pr("pawl", m["폴"])]),
        dict(text=T[4], add=[pr("lid", S_["살창 덮개"]), *(sk_(SK_LID, h, S_[f"덮개 꼬치 {h}"]) for h in H_LID)]),
        dict(text=T[5], add=[sk_(SK_P, H_P, S_["빔 핀 꼬치"]), pr("boss", S_["받침 통"]), pr("beam", m["흔들 빔"]), pr("cap", S_["빔 마개"])]),
        dict(text=T[6], add=[pr("weight", m["되감기 추"])]),
        dict(text=T[7], add=[buy("끈 30 cm", rope_solid(c["ball"])), pr("ball", m["구슬"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
