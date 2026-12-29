# 320 끝없는 사슬 보조 동력 — 출력만으로 만들기
# 고리 모양 줄 하나가 위 도르래 둘(왼쪽 p: 톱니바퀴와 한 몸, 오른쪽 P: 가는 바퀴)과 아래 도르래 둘(작은 추, 큰 추)을 지난다.
# 큰 추는 늘 줄 d 로 P 의 오른쪽을 당긴다. 줄 b 를 손으로 당기면 p 만 걸쇠 밑에서 돌고 큰 추가 올라가는데, d 의 당김은 그대로라 P 는 계속 같은 쪽으로 돌려는 힘을 받는다.
# 원본(src/mm507/models/m320.ts, kit/k320.ts, docs/mm507-sheets/320.md)과 다르게 한 것은 GUIDE.simplify.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 도는 각은 반시계가 +.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 320
NAME = "끝없는 사슬 보조 동력"
MODEL = "m320"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_p, H_P, H_Q = "H13", "N13", "L15"                    # 왼쪽 톱니 도르래, 오른쪽 가는 바퀴, 걸쇠 축
CP, CG, CQ = K.hole(H_p), K.hole(H_P), K.hole(H_Q)
H_FR = ["D15", "D14", "D9", "D4", "D3", "R15", "R14", "R9", "R4", "R3"]          # 앞 틀을 붙드는 꼬치
R_TOP = 20.0                                           # 위 도르래의 줄 반지름(원본 0.31)
R_BIG, R_SM = 14.0, 9.0                                # 아래 도르래의 줄 반지름(큰 추, 작은 추)
ROPE_R = 0.35                                          # 면실 굵기의 반
G_DEPTH, G_FLAT, G_LAND = 2.0, 1.0, 1.0                # 홈 깊이, 바닥 폭, 턱 끝의 두께(홈 옆면은 45도)
PW = G_FLAT + 2 * G_DEPTH + 2 * G_LAND                 # 도르래 두께 7

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
Z_BAR0, Z_BAR1 = 31.3, 41.3                            # 앞 틀의 가로대
Z_LEG = 35.3                                           # 틀 옆 띠의 뒷면
BAR_H = 16.0                                           # 가로대의 위아래 폭(좁게 해서 바퀴와 걸쇠가 보이게)
PF = 31.0                                              # p 의 앞면
ZP_p = PF - G_LAND - G_DEPTH - G_FLAT / 2              # p 의 줄 높이 27.5
ZP_G = ZP_p - 8.0                                      # P 의 줄 높이(줄 a 와 c 가 엇갈려도 안 닿게 8 mm 뒤)
ZM = (ZP_p + ZP_G) / 2                                 # 아래 도르래의 줄 높이(두 줄의 가운데에서 저절로 자리 잡음)
RAT_T = 2.5                                            # 톱니바퀴 두께
P_Z0 = ZP_p - G_FLAT / 2 - G_DEPTH - RAT_T             # p 의 뒷면(톱니바퀴 뒷면)
G_Z0, G_Z1 = ZP_G - PW / 2, ZP_G + PW / 2              # P 도르래 몸
BOSS_F = 31.0                                          # P 의 앞 통 끝
SL_p, SL_G = P_Z0 - 0.3, G_Z0 - 0.3                    # 받침 통 길이
HUB_R = 6.0

# ═════════════════ 톱니바퀴와 걸쇠 ═════════════════
NT, PIT = 12, 30.0
RO, RI = 29.0, 24.5                                    # 이끝, 이뿌리 반지름
TIP_A = 62.0                                           # 걸쇠 끝이 쉬는 자리(p 에서 본 각)
TIP_R = RI + 0.3
TIP = (CP[0] + TIP_R * math.cos(TIP_A * DEG), CP[1] + TIP_R * math.sin(TIP_A * DEG))
A0 = 0.0                                               # 이 하나의 곧은 면의 각(φ = 0 일 때는 아래 phi0 로 맞춤)

# ═════════════════ 추 ═════════════════
COIN_D, COIN_T, COIN_G = 24.0, 1.8, 5.42
N_BIG, N_SM = 12, 6
CUP_RI, CUP_RO, CUP_F = 12.6, 14.65, 2.0
PLUG_R, PLUG_H, PIN_DN = 12.3, 10.0, 5.0               # 틀의 마개 반지름, 높이, 통 윗면에서 꼬치까지
H_BIG, H_SM = CUP_F + N_BIG * COIN_T + PLUG_H + 0.4, CUP_F + N_SM * COIN_T + PLUG_H + 0.4
ARM_UP = 19.5                                          # 통 윗면에서 도르래 꼬치까지
ARM_Z0, ARM_Z1, ARM_W = PW / 2 + 0.4, PW / 2 + 3.9, 12.0
Y_LO, Y_HI = 64.0, 95.0                                # 큰 추 도르래 가운데가 오가는 높이(가는 동안 내려오고 감으면 올라감)
Y_SUM = 150.0                                          # 두 아래 도르래 높이의 합(고리 길이를 정함)

SK_AX, SK_CUP, SK_PIN = 45, 30, 15
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def lathe(pts, n=128):
    return mf.Manifold.revolve(mf.CrossSection([[(float(a), float(b)) for a, b in pts]], mf.FillRule.NonZero), n)


def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def along_x(shape_yz, x0, x1):
    return tf(K.prism(shape_yz, x0, x1), (0, 1, 0), (0, 0, 1), (1, 0, 0))


def tear(r):
    q = r / math.sqrt(2)
    return unary_union([circ(r, n=64), Polygon([(-q, q), (0, 2 * q), (q, q), (0, 0)])])


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


# ═════════════════ 줄의 길 ═════════════════
def tangent(ca, sa, ra, cb, sb, rb):
    """도는 쪽 sa 인 원 ca 에서 sb 인 원 cb 로 가는 곧은 가닥: (떠나는 점, 닿는 점, 가는 쪽)"""
    D = np.array(cb) - np.array(ca)
    k = sb * rb - sa * ra
    th = math.atan2(D[1], D[0]) - math.asin(k / np.hypot(*D))
    u = np.array((math.cos(th), math.sin(th)))
    n = np.array((u[1], -u[0]))
    return np.array(ca) + sa * ra * n, np.array(cb) + sb * rb * n, u


def _solve_x(y, r, s_in, up_in, up_out, s_out):
    """아래 도르래의 옆 자리: 두 가닥의 당김이 같으므로 가로 힘이 0"""
    lo, hi = -50.0, 50.0

    def f(x):
        u1 = tangent(up_in, 1 if s_in == "p" else -1, R_TOP, (x, y), s_out, r)[2]
        u2 = tangent((x, y), s_out, r, up_out, 1 if s_in != "p" else -1, R_TOP)[2]
        return u2[0] - u1[0]
    a = f(lo)
    for _ in range(50):
        m = (lo + hi) / 2
        b = f(m)
        if (b > 0) == (a > 0):
            lo, a = m, b
        else:
            hi = m
    return (lo + hi) / 2


@lru_cache(None)
def x_small(y):
    # p(반시계) → 작은(반시계) → P(시계)
    return _solve_x(round(y, 6), R_SM, "p", CP, CG, 1)


@lru_cache(None)
def x_big(y):
    # P(시계) → 큰(시계) → p(반시계)
    return _solve_x(round(y, 6), R_BIG, "P", CG, CP, -1)


def loop_path(yb, ys):
    """고리의 네 바퀴와 가닥: 차례 p → 작은 → P → 큰 → p. 돌려줌 (원 목록, 가닥 목록, 감긴 각, 길이)"""
    cs = [(CP, 1, R_TOP, ZP_p), ((x_small(ys), ys), 1, R_SM, ZM), (CG, -1, R_TOP, ZP_G), ((x_big(yb), yb), -1, R_BIG, ZM)]
    seg = []
    for i in range(4):
        a, b = cs[i], cs[(i + 1) % 4]
        p, q, u = tangent(a[0], a[1], a[2], b[0], b[1], b[2])
        seg.append((np.array((*p, a[3])), np.array((*q, b[3])), u))
    wrap, L = [], 0.0
    for i, (c, s, r, _) in enumerate(cs):
        a = math.atan2(*(seg[i - 1][1][:2] - np.array(c))[::-1])
        b = math.atan2(*(seg[i][0][:2] - np.array(c))[::-1])
        w = (s * (b - a)) % (2 * math.pi)
        wrap.append(w / DEG)
        L += w * r + float(np.linalg.norm(seg[i][1] - seg[i][0]))
    return cs, seg, wrap, L


@lru_cache(None)
def loop_len():
    return loop_path((Y_LO + Y_HI) / 2, Y_SUM - (Y_LO + Y_HI) / 2)[3]


@lru_cache(None)
def y_small(yb):
    """고리 길이가 그대로일 때 작은 추 도르래의 높이"""
    L, lo, hi = loop_len(), 30.0, 110.0
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if loop_path(yb, m)[3] > L else (lo, m)
    return (lo + hi) / 2


def side_len(yb, ys):
    """(큰 추 쪽 길이, 작은 추 쪽 길이): P 꼭대기에서 p 꼭대기까지"""
    cs, seg, wrap, L = loop_path(yb, ys)
    ang = lambda q, c: math.atan2(q[1] - c[1], q[0] - c[0]) / DEG
    s_big = (((90 - ang(seg[2][0], CG)) % 360 + (90 - ang(seg[3][1], CP)) % 360) * DEG * R_TOP
             + wrap[3] * DEG * R_BIG + float(np.linalg.norm(seg[2][1] - seg[2][0])) + float(np.linalg.norm(seg[3][1] - seg[3][0])))
    return s_big, L - s_big


def rope_points(yb, ys, step=6.0):
    """고리 전체의 점(3차원)"""
    cs, seg, wrap, _ = loop_path(yb, ys)
    out = []
    for i, (c, s, r, z) in enumerate(cs):
        a = math.atan2(*(seg[i - 1][1][:2] - np.array(c))[::-1]) / DEG
        n = max(2, int(wrap[i] / step) + 1)
        out += [(*pol(r, a + s * wrap[i] * k / (n - 1), c), z) for k in range(n)]
        p, q = seg[i][0], seg[i][1]
        m = max(2, int(np.linalg.norm(q - p) / 8))
        out += [tuple(p + (q - p) * k / m) for k in range(1, m)]
    return out


def cord(pts, r=ROPE_R):
    out = [mf.Manifold.batch_hull([mf.Manifold.sphere(r, 8).translate(tuple(map(float, p))) for p in (a, b)]) for a, b in zip(pts, pts[1:] + pts[:1]) if np.linalg.norm(np.array(a) - np.array(b)) > 1e-6]
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


# ═════════════════ 톱니바퀴와 걸쇠 ═════════════════
@lru_cache(None)
def ratchet_plan(e=0.0):
    """p 축이 원점, φ = 0. 반시계로 돌면 걸쇠가 비탈을 타고 오르고, 시계로는 곧은 면에 걸림"""
    pts = []
    for k in range(NT):
        a = TIP_A + 0.6 + PIT * k                      # 곧은 면이 걸쇠 끝 바로 앞(시계 쪽에서 막음)
        pts += [pol(RI + (RO - RI) * (PIT - d) / PIT, a + d) for d in np.arange(0.0, PIT - 0.01, 1.0)] + [pol(RI, a + PIT - 0.01)]
    g = Polygon(pts)
    return g.buffer(e, 8) if e else g


def click_plan(e=0.0):
    """걸쇠 축 Q 가 원점인 모양(쉬는 자리)"""
    t = (TIP[0] - CQ[0], TIP[1] - CQ[1])
    u = np.array(t) / math.hypot(*t)
    n = np.array((-u[1], u[0]))
    if n[1] < 0:
        n = -n                                         # n 이 위쪽
    tip = np.array(t)
    mid = tip * 0.5
    g = unary_union([circ(5.0, n=64), Polygon([tuple(n * 5.0), tuple(mid + n * 8.0), tuple(tip + n * 4.0 - u * 1.0), tuple(tip), tuple(tip - u * 3.0 + n * 0.9), tuple(mid + n * 2.0), tuple(-n * 1.5)])])
    g = g.buffer(0.01).buffer(-0.01)
    return g.buffer(e, 8) if e else g


def rest_angle(phi, e=0.0):
    """톱니바퀴가 phi 일 때 걸쇠가 제 무게로 내려앉는 각(반시계가 +, 이 쪽이 아래)"""
    w = affinity.rotate(ratchet_plan(e), phi, origin=(0, 0))
    w = affinity.translate(w, *CP)
    shapely.prepare(w)
    c = click_plan(e)

    def hit(s):
        q = affinity.translate(affinity.rotate(c, s, origin=(0, 0)), *CQ)
        return q.intersects(w) and q.intersection(w).area > 1e-4
    s = -25.0
    while s < 20.0 and not hit(s + 0.5):
        s += 0.5
    lo, hi = s, s + 0.5
    for _ in range(10):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if hit(m) else (m, hi)
    return lo


@lru_cache(None)
def click_table(e=0.0):
    """한 이(30도) 동안의 걸쇠 각(0.5도 간격)"""
    return [rest_angle(f, e) for f in np.arange(0.0, PIT + 0.01, 0.5)]


def click_at(phi, e=0.0):
    t = click_table(e)
    return float(np.interp(phi % PIT, np.arange(len(t)) * 0.5, t))


# ═════════════════ 부품(조립 좌표의 앞뒤, 축이 원점) ═════════════════
def groove_solid(r, z_mid, rf_back=None):
    """V 홈 도르래(줄 반지름 r, 줄 높이 z_mid). 홈 바닥 r - 0.4"""
    rb = r - ROPE_R - 0.05
    rf = rb + G_DEPTH
    a, b = z_mid - G_FLAT / 2, z_mid + G_FLAT / 2
    return lathe([(1.0, a - G_DEPTH - G_LAND), (rf, a - G_DEPTH - G_LAND), (rf, a - G_DEPTH), (rb, a), (rb, b), (rf, b + G_DEPTH), (rf, b + G_DEPTH + G_LAND), (1.0, b + G_DEPTH + G_LAND)])


def marks(r_at, rr, angs, z0, z1):
    out = mf.Manifold()
    for a in angs:
        out += cyl(rr, z0, z1, pol(r_at, a), 48)
    return out


@lru_cache(None)
def p_local():
    """톱니 도르래: 뒤의 톱니바퀴(뒤 턱을 겸함) + 홈 + 앞 턱"""
    rb = R_TOP - ROPE_R - 0.05
    a, b = ZP_p - G_FLAT / 2, ZP_p + G_FLAT / 2
    m = K.prism(ratchet_plan(), P_Z0, a - G_DEPTH + 0.01)
    m += lathe([(1.0, a - G_DEPTH), (rb + G_DEPTH, a - G_DEPTH), (rb, a), (rb, b), (rb + G_DEPTH, b + G_DEPTH), (rb + G_DEPTH, PF), (1.0, PF)])
    m -= cyl(K.TURN_D / 2, P_Z0 - 1, PF + 1)
    return m - marks(11.5, 3.5, (90, 210), 0, 60) - marks(11.5, 2.0, (330,), 0, 60)


@lru_cache(None)
def g_local():
    """가는 바퀴 P: 도르래 + 앞 통. 바람개비처럼 보이는 구멍 셋"""
    m = groove_solid(R_TOP, ZP_G) + cyl(HUB_R, G_Z1 - 0.01, BOSS_F)
    m -= cyl(K.TURN_D / 2, G_Z0 - 1, BOSS_F + 1)
    return m - marks(12.0, 4.5, (0, 180), 0, G_Z1 + 0.01) - marks(12.0, 2.0, (90,), 0, G_Z1 + 0.01)


def sleeve_local(L):
    return cyl(HUB_R, 0.0, L) - cyl(K.TURN_D / 2, -1, L + 1)


@lru_cache(None)
def click_local():
    """걸쇠 판 + 뒤로 뻗은 통. 걸쇠 축이 원점"""
    m = K.prism(click_plan(), P_Z0, P_Z0 + RAT_T) + cyl(5.0, 0.3, P_Z0 + 0.01)
    return m - cyl(K.TURN_D / 2, -1, 60)


@lru_cache(None)
def hp_local(r):
    """아래 도르래(축이 원점, 줄 높이가 0)"""
    m = groove_solid(r, 0.0) - cyl(K.TURN_D / 2, -20, 20)
    if r == R_BIG:
        m -= marks(8.0, 2.2, (90, 210, 330), -20, 20)
    return m


@lru_cache(None)
def fork_local():
    """도르래 틀: 마개 + 두 팔. 마개의 윗면 가운데가 원점, 위가 +y, 앞이 +z"""
    plug = tf(cyl(PLUG_R, -PLUG_H, 0.0, n=96), (1, 0, 0), (0, 0, 1), (0, 1, 0))
    plug -= along_x(affinity.translate(affinity.rotate(tear(K.FIT_D / 2), -90, origin=(0, 0)), -PIN_DN, 0.0), -30, 30)
    side = unary_union([box(-ARM_W / 2, -0.5, ARM_W / 2, ARM_UP), circ(ARM_W / 2, (0, ARM_UP), 96)]).difference(affinity.translate(tear(K.FIT_D / 2), 0.0, ARM_UP))
    for z0, z1 in ((ARM_Z0, ARM_Z1), (-ARM_Z1, -ARM_Z0)):
        plug += K.prism(side, z0, z1)
    return plug


@lru_cache(None)
def cup_local(big):
    """추 통: 바닥 가운데가 원점, 위가 +y. 옆으로 꼬치 구멍"""
    h = H_BIG if big else H_SM
    m = tf(cyl(CUP_RO, 0.0, h, n=96) - cyl(CUP_RI, CUP_F, h + 1, n=96), (1, 0, 0), (0, 0, 1), (0, 1, 0))
    return m - along_x(affinity.translate(affinity.rotate(tear(K.FIT_D / 2), -90, origin=(0, 0)), h - PIN_DN, 0.0), -30, 30)


def bosses():
    return [K.hole(h) for h in H_FR]


@lru_cache(None)
def bar_plan():
    """앞 틀의 앞에서 본 모양(가로대)"""
    g = unary_union([box(-70, CP[1] - BAR_H / 2, 70, CP[1] + BAR_H / 2), box(CQ[0] - 5.0, CP[1], CQ[0] + 5.0, CQ[1]), circ(5.0, CQ)])
    return g


@lru_cache(None)
def leg_plan():
    return unary_union([box(x - 7, 33, x + 7, 167) for x in (-70, 70)])


@lru_cache(None)
def frame_asm():
    m = K.prism(bar_plan(), Z_BAR0, Z_BAR1) + K.prism(leg_plan(), Z_LEG, Z_BAR1)
    for c in bosses():
        m += K.prism(box(c[0] - 7, c[1] - 7, c[0] + 7, c[1] + 7), 0.0, Z_LEG + 0.01)
    for c in [CP, CG, CQ, *bosses()]:
        m -= cyl(K.FIT_D / 2, -1, 60, c)
    return m


# ═════════════════ 놓인 입체 ═════════════════
def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def p_asm(phi):
    return p_local().rotate((0, 0, phi)).translate((CP[0], CP[1], 0))


def g_asm(psi):
    return g_local().rotate((0, 0, psi)).translate((CG[0], CG[1], 0))


def click_asm(sig):
    return click_local().rotate((0, 0, sig)).translate((CQ[0], CQ[1], 0))


def unit(big, y, swing=0.0):
    """아래 도르래 가운데 높이 y 일 때: 도르래, 틀, 추 통, 두 꼬치"""
    r, x = (R_BIG, x_big(y)) if big else (R_SM, x_small(y))
    top = y - ARM_UP                                   # 통 윗면
    h = H_BIG if big else H_SM
    pin = K.prism(circ(K.SKEWER_D / 2, n=32), -SK_PIN / 2, SK_PIN / 2).translate((x, y, ZM))
    cpin = along_x(circ(K.SKEWER_D / 2, (top - PIN_DN, ZM), 32), x - SK_CUP / 2, x + SK_CUP / 2)
    return {"도르래": hp_local(r).rotate((0, 0, swing)).translate((x, y, ZM)), "틀": fork_local().translate((x, top, ZM)),
            "통": cup_local(big).translate((x, top - h, ZM)), "도르래 꼬치": pin, "통 꼬치": cpin}


def coins(big, y):
    n = N_BIG if big else N_SM
    x, h = (x_big(y), H_BIG) if big else (x_small(y), H_SM)
    return tf(cyl(COIN_D / 2, 0.0, n * COIN_T), (1, 0, 0), (0, 0, 1), (0, 1, 0)).translate((x, y - ARM_UP - h + CUP_F, ZM))


RING_AT = [(P_Z0 + RAT_T + 0.2, 4.0), (P_Z0 + RAT_T + 4.2, 2.0)]


def ring(c, z, t):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


@lru_cache(None)
def statics():
    b = -K.BOARD_T
    holes = [CP, CG, CQ, *bosses()]
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, c, 32) for c in holes])), b, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 80.0)).translate((K.BOARD_X[0], 0, 0)),
         "앞 틀": frame_asm(), "p 받침 통": sleeve_local(SL_p).translate((CP[0], CP[1], 0)), "P 받침 통": sleeve_local(SL_G).translate((CG[0], CG[1], 0)),
         "걸쇠 고리 4": ring(CQ, *RING_AT[0]), "걸쇠 고리 2": ring(CQ, *RING_AT[1])}
    for nm, c in (("p", CP), ("P", CG), ("걸쇠", CQ)):
        d[f"꼬치 {nm}"] = sk(c, b, b + SK_AX)
    for h, c in zip(H_FR, bosses()):
        d[f"꼬치 {h}"] = sk(c, b, b + SK_AX)
    return d


# 움직임: s = ('가는', u) 큰 추가 u(0~1)만큼 내려온 때. p 는 멈춤, P 는 돈 만큼. ('감는', u) 는 줄 b 를 당겨 큰 추가 u 만큼 올라간 때
def poses():
    return [("가는", u) for u in (0.0, 0.25, 0.5, 0.75, 1.0)] + [("감는", u) for u in (0.0, 0.13, 0.27, 0.4, 0.55, 0.7, 0.85, 1.0)]


def state(s):
    """(큰 추 높이, 작은 추 높이, p 각, P 각) 도"""
    kind, u = s
    yb = Y_HI - (Y_HI - Y_LO) * u if kind == "가는" else Y_LO + (Y_HI - Y_LO) * u
    ys = y_small(yb)
    s0 = side_len(Y_HI, y_small(Y_HI))[0]
    ds = side_len(yb, ys)[0] - s0                      # 큰 추 쪽에 더 와 있는 줄
    if kind == "가는":
        return yb, ys, 0.0, -ds / R_TOP / DEG          # P 가 시계(빼기)로 돌며 줄을 큰 추 쪽으로 보냄
    psi = -(side_len(Y_LO, y_small(Y_LO))[0] - s0) / R_TOP / DEG      # 감는 동안 P 는 손가락이 붙잡아 그 자리(실제로는 천천히 더 돎)
    phi = (side_len(Y_LO, y_small(Y_LO))[0] - side_len(yb, ys)[0]) / R_TOP / DEG
    return yb, ys, phi, psi


def movers(s):
    yb, ys, phi, psi = state(s)
    d = {"톱니 도르래": p_asm(phi), "가는 바퀴": g_asm(psi), "걸쇠": click_asm(click_at(phi)), "줄": cord(rope_points(yb, ys))}
    for nm, big, y in (("큰", True, yb), ("작은", False, ys)):
        d.update({f"{nm} {k}": v for k, v in unit(big, y).items()})
    return d


# ═════════════════ 무게와 힘 ═════════════════
@lru_cache(None)
def mass_g(name):
    """벽 4겹에 속 15퍼센트(위아래 1 mm 는 꽉 참)일 때의 무게 g"""
    m = {"큰 도르래": lambda: hp_local(R_BIG), "작은 도르래": lambda: hp_local(R_SM), "틀": lambda: flat_fork(), "큰 통": lambda: flat_cup(True), "작은 통": lambda: flat_cup(False),
         "걸쇠": click_local, "p": p_local, "P": g_local}[name]()
    b, out = m.bounding_box(), 0.0
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            out += (g.area - (0.0 if min(z - b[2], b[5] - z) < 1.0 else 0.85 * g.buffer(-X.WALL).area)) * 0.5
    return out * RHO


def weights():
    """(큰 추 쪽, 작은 추 쪽) g"""
    wb = mass_g("큰 도르래") + mass_g("틀") + mass_g("큰 통") + N_BIG * COIN_G
    ws = mass_g("작은 도르래") + mass_g("틀") + mass_g("작은 통") + N_SM * COIN_G
    return wb, ws


def ratio_of(mu, r):
    """지름이 K.TURN_D 인 구멍으로 꼬치를 도는 도르래의 두 가닥 당김 비"""
    a = K.TURN_D / 2 * math.sin(math.atan(mu))
    return (r + a) / (r - a)


def drive(mu):
    """가는 바퀴를 돌리는 돌림힘 / 꼬치 마찰(아래 도르래의 마찰로 당김이 나빠지는 것까지)"""
    wb, ws = weights()
    kb, ks = ratio_of(mu, R_BIG), ratio_of(mu, R_SM)
    td, ta = wb / (1 + kb), ws * ks / (1 + ks)
    fr = (td + ta) * K.TURN_D / 2 * math.sin(math.atan(mu))
    return (td - ta) * R_TOP / fr, td - ta


def pull_need(mu):
    """줄 b 를 당겨 감는 힘 N: 큰 추 쪽 당김과 p 의 마찰, 걸쇠 무게를 이기고, 끝의 1 N 짐"""
    wb, ws = weights()
    kb, ks = ratio_of(mu, R_BIG), ratio_of(mu, R_SM)
    tc = wb * G9 * kb / (1 + kb)                        # 큰 추를 올릴 때 c 쪽
    tba = tc * ratio_of(mu, R_TOP) + 1.0
    click = mass_g("걸쇠") * G9 * 1.5
    return tba - ws * G9 / (1 + ks) + click


def grip():
    """줄이 안 미끄러지는 데 드는 마찰 계수(V 홈 45도: 마찰이 1.41배), 감긴 각의 가장 작은 것"""
    wb, ws = weights()
    w = []
    for u in np.linspace(0, 1, 7):
        yb = Y_LO + (Y_HI - Y_LO) * u
        wr = loop_path(yb, y_small(yb))[2]
        w.append(min(wr[0], wr[2]))
    return math.log(wb / ws) / (math.sin(45 * DEG) ** -1 * min(w) * DEG), min(w)


def rope_load_p():
    """줄 b 를 50 N 으로 당기고 큰 추가 위에 막혀 c 도 50 N 일 때 p 가 받는 힘"""
    f = 0.0
    for yb in (Y_LO, Y_HI):
        seg = loop_path(yb, y_small(yb))[1]
        ub, uc = seg[0][2], -seg[3][2]
        f = max(f, float(np.hypot(*(X.HOLD * ub + X.HOLD * uc))))
    return f


def beam(F, a, c0, c1, L, d):
    """양 끝(뒤판 면과 앞 틀 뒷면, 사이 L)에 걸친 꼬치를, 앞뒤 c0~c1 을 덮은 몸이 a 높이의 힘 F 로 누를 때의 굽힘 응력. 몸의 두 끝에서 닿는 것으로"""
    f0, f1 = F * (c1 - a) / (c1 - c0), F * (a - c0) / (c1 - c0)
    r0 = (f0 * (L - c0) + f1 * (L - c1)) / L
    M = max(r0 * c0, r0 * c1 - f0 * (c1 - c0), (F - r0) * (L - c1))
    return M / (math.pi * d ** 3 / 32)


def stress_rows():
    d, H = K.SKEWER_D, X.HOLD
    Fp = rope_load_p()
    out = [("톱니 도르래 꼬치(실을 당기고 큰 추가 위에 막혀 두 가닥이 다 50 뉴턴)", beam(Fp, ZP_p, P_Z0, PF, Z_BAR0, d), X.LIM_SK),
           ("가는 바퀴 꼬치(50 뉴턴)", beam(H, ZP_G, G_Z0, BOSS_F, Z_BAR0, d), X.LIM_SK),
           ("걸쇠 꼬치(걸쇠를 50 뉴턴으로 누를 때)", beam(H, P_Z0 + RAT_T / 2, 0.3, P_Z0 + RAT_T, Z_BAR0, d), X.LIM_SK)]
    # 톱니가 걸쇠에 걸려 버티는 힘(c 가닥 50 N)
    F_t = H * R_TOP / (RI + 1.0)
    out.append(("톱니 하나의 뿌리(c 가닥이 50 뉴턴일 때 걸쇠가 버티는 힘)", 1.5 * F_t * (RO - RI) / X.slab(RAT_T, RI * PIT * DEG * 0.9, ts=0.6), X.LIM_P))
    out.append(("걸쇠 막대(눌리는 힘)", F_t / (RAT_T * 3.0), X.LIM_P))
    bar_h, bar_t = BAR_H, Z_BAR1 - Z_BAR0
    z_bar = X.slab(bar_t, bar_h, X.SKIN, X.WALL)          # 가로대를 틀의 앞면으로 눕혀 뽑아 위아래 옆벽과 앞뒤 껍데기
    Fp_bar = Fp * P_load_share()
    RL = (Fp_bar * 100 + H * 40) / 140
    out.append(("앞 틀 가로대(두 도르래가 아래로 밀 때)", RL * 40 / z_bar, X.LIM_P))
    out.append(("걸쇠 꼬치를 붙드는 가지(걸쇠를 50 뉴턴으로 누를 때)", H * (CQ[1] - CP[1] - BAR_H / 2) / X.slab(bar_t, 10.0, X.SKIN, X.WALL), X.LIM_P))
    out.append(("앞 틀 가로대의 꼬치 구멍(p 꼬치가 누름)", Fp_bar / (K.SKEWER_D * (SK_AX - K.BOARD_T - Z_BAR0)), X.LIM_P))
    M = (Fp_bar + H) / 2 * (Z_LEG) / 2                  # 옆 하나에 셋 가운데 위의 둘이 받는 것으로
    out.append(("앞 틀의 네모 기둥(가로대의 힘이 넘어뜨림)", X.KT_ROOT * M / X.tube(7.0, K.FIT_D / 2), X.LIM_X))
    out.append(("도르래 꼬치(두 가닥이 50 뉴턴, 팔 사이)", 2 * H * (2 * ARM_Z0 + (ARM_Z1 - ARM_Z0)) / 4 / (math.pi * d ** 3 / 32), X.LIM_SK))
    net = (ARM_W - K.FIT_D) * (ARM_Z1 - ARM_Z0)
    out.append(("도르래 틀 팔의 꼬치 구멍 둘레(두 가닥 50 뉴턴씩)", X.KT_HOLE * H / net, X.LIM_X))
    out.append(("추 통 벽의 꼬치 구멍 위 살(통을 50 뉴턴으로 당길 때)", 1.5 * H / 2 / (2 * (CUP_RO - CUP_RI) * (PIN_DN - 0.707 * K.FIT_D)), X.LIM_X))
    out.append(("통 꼬치(벽과 마개 사이의 끊는 힘)", 4 / 3 * H / 2 / (math.pi * d * d / 4), X.LIM_SK))
    return out


def P_load_share():
    """p 의 힘 가운데 앞 틀이 받는 몫(나머지는 뒤판)"""
    return ZP_p / Z_BAR0


def pull():
    leg = unary_union([box(c[0] - 7, c[1] - 7, c[0] + 7, c[1] + 7) for c in bosses()])
    front = [(x, y, Z_BAR1) for x in (-77, 0, 77) for y in (33, 140, 167) if abs(x) > 1 or y > 100]
    more = {"실을 당겨 도르래가 아래로 밀 때": [[((CP[0], CP[1], ZP_p), np.array((0.0, -rope_load_p(), 0.0))), ((CG[0], CG[1], ZP_G), np.array((0.0, -X.HOLD / 2, 0.0)))]]}
    return X.anchor_pull(leg, bosses(), {"틀의 앞면": front}, more)


# ═════════════════ 걸쇠 검사 ═════════════════
def ratchet_row():
    """반시계로 한 바퀴: 걸쇠가 타고 넘는지, 시계로는 곧은 면이 끝을 밀어 더 파고드는지"""
    tab = click_table()
    lift = max(tab) - min(tab)
    drop = sum(1 for a, b in zip(tab, tab[1:]) if b - a > 3.0)
    n = []                                              # 곧은 면이 미는 힘의, 걸쇠를 누르는 쪽 돌림(양이 누름)
    for r in (RI + 0.3, RI + 2.0, RO - 0.3):
        t = np.array(pol(r, TIP_A, CP))
        push = np.array((math.sin(TIP_A * DEG), -math.cos(TIP_A * DEG)))      # 시계로 도는 면이 미는 쪽
        q = t - np.array(CQ)
        n.append((q[0] * push[1] - q[1] * push[0]) / np.linalg.norm(q))
    # 비탈이 걸쇠를 들 때 마찰 0.77 에서도 끼지 않음
    lifts = []
    for d in np.arange(0.5, PIT - 0.5, 1.0):
        a = TIP_A + 0.6 + PIT * (-1) + d
        r = RI + (RO - RI) * (PIT - d) / PIT
        t = np.array(pol(r, a, (0, 0)))
        tang = np.array((-math.sin(a * DEG), math.cos(a * DEG)))
        drdth = -(RO - RI) / (PIT * DEG)
        along = np.array((drdth * math.cos(a * DEG) - r * math.sin(a * DEG), drdth * math.sin(a * DEG) + r * math.cos(a * DEG)))
        along /= np.linalg.norm(along)
        nr = np.array((along[1], -along[0]))             # 밖으로
        pt = t + np.array(CP)
        q = pt - np.array(CQ)
        for mu in (0.0, 0.77):
            f = nr + mu * tang
            lifts.append(-(q[0] * f[1] - q[1] * f[0]) / np.linalg.norm(q))     # 양이 들림
    return lift, drop, min(n), min(lifts)


# ═════════════════ 끼임 ═════════════════
def unit_plan(big, e):
    """앞에서 본 아래 묶음(도르래 가운데가 원점)"""
    r = (R_BIG if big else R_SM) - ROPE_R - 0.05 + G_DEPTH
    h = H_BIG if big else H_SM
    g = unary_union([circ(r), box(-ARM_W / 2, -ARM_UP, ARM_W / 2, 0), circ(ARM_W / 2), box(-CUP_RO, -ARM_UP - h, CUP_RO, -ARM_UP), box(-SK_CUP / 2, -ARM_UP - PIN_DN - K.SKEWER_D / 2, SK_CUP / 2, -ARM_UP - PIN_DN + K.SKEWER_D / 2)])
    return g.buffer(e, 8) if e else g


def stop_y():
    """줄 b 를 계속 당기면 큰 추 묶음이 올라가 처음 닿는 높이(P 의 턱이나 톱니바퀴에)"""
    fix = unary_union([circ(R_TOP + 1.6, CG), circ(RO, CP)])
    y = Y_HI
    while y < 130 and affinity.translate(unit_plan(True, 0.0), x_big(y), y).distance(fix) > 0.05:
        y += 0.25
    return y


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g          # noqa: E731
    return {"큰 추": ("B", unit_plan(True, e), ZM + CUP_RO), "작은 추": ("S", unit_plan(False, e), ZM + CUP_RO),
            "톱니바퀴": ("W", ratchet_plan(e), PF), "걸쇠": ("C", click_plan(e), P_Z0 + RAT_T),
            "가는 바퀴": ("fix", fat(circ(R_TOP + 1.6, CG)), G_Z1),
            "앞 틀": ("fix", fat(unary_union([bar_plan(), leg_plan()])), Z_BAR1), "바닥판": ("fix", fat(box(-115, 0, 115, K.BASE_TOP)), 80.0)}


@lru_cache(None)
def pinch():
    top = stop_y()

    # 줄의 셈은 느리므로 큰 추 높이 1 mm 쯤마다 한 번 풀어 표로 만들고 그 사이는 곧게 이음
    grid = np.linspace(Y_LO, top, 81)
    S0 = side_len(Y_LO, y_small(Y_LO))[0]
    rows_ = []
    for t in grid:
        ys = y_small(min(float(t), 101.0))
        phi = (S0 - side_len(min(float(t), 101.0), ys)[0]) / R_TOP / DEG
        rows_.append((x_big(float(t)), x_small(ys), ys, phi, click_at(phi)))
    tab = np.array(rows_).T

    def fn(t, e):
        xb, xs, ys, phi, sig = (float(np.interp(t, grid, v)) for v in tab)
        return {"B": (0.0, (xb, t)), "S": (0.0, (xs, ys)), "W": (phi, CP), "C": (sig, CQ)}
    # t 는 큰 추 높이. 손이 줄 b 를 당겨 p 를 돌리므로 손이 간 거리는 p 의 줄 반지름 점이 간 거리
    path = X.Path("줄 b 를 당겨 큰 추를 끝까지 올림", fn, Y_LO, top, "oneway", hand=[("W", (R_TOP, 0.0))], same="줄 길이로 정해지고 뽑기 오차에 안 바뀜")
    gaps = [affinity.translate(affinity.rotate(click_plan(), a, origin=(0, 0)), *CQ).distance(circ(R_TOP + 1.6, CG)) for a in np.arange(min(click_table()), max(click_table()) + 0.1, 1.0)]
    why = f"걸쇠는 제 꼬치 둘레로만 들리고 가는 바퀴 쪽은 둥근 축머리라 틈이 늘 {min(gaps):.1f}~{max(gaps):.1f} mm 로 좁아지지 않음"
    if max(gaps) - min(gaps) > 0.2:
        raise ValueError(f"걸쇠와 가는 바퀴의 틈이 바뀜 {min(gaps)} {max(gaps)}")
    return X.Pinch(pinch_bodies, [path], skip={frozenset(("걸쇠", "가는 바퀴")): why},
                   no_play={"B": "줄에 매달려 옆으로 그냥 밀려남", "S": "줄에 매달려 옆으로 그냥 밀려남", "W": "꼬치를 도는 틈 0.2 mm 라 작음", "C": "제 무게로만 놓여 손가락이 들면 들림"}), top


# ═════════════════ 부품·꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def flat_fork():
    return flat_make(fork_local().rotate((90, 0, 0)))


def flat_cup(big):
    return flat_make(cup_local(big).rotate((90, 0, 0)))


PARTS = [
    dict(file="320-frame.stl", label="앞 틀(가로대와 옆 띠, 네모 기둥이 한 몸)", count=1, make=lambda: flat_make(frame_asm().rotate((180, 0, 0))), pose="앞면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="320-ratchet.stl", label="톱니 도르래(왼쪽 바퀴, 톱니와 한 몸)", count=1, make=lambda: flat_make(p_local()), pose="톱니가 있는 넓은 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="320-going.stl", label="가는 바퀴(오른쪽 도르래, 앞 통과 한 몸)", count=1, make=lambda: flat_make(g_local()), pose="통이 위로 가게 뽑아요(서포트 없이)"),
    dict(file="320-sleeve-long.stl", label="긴 받침 통(왼쪽 바퀴 뒤)", count=1, make=lambda: flat_make(sleeve_local(SL_p)), pose="세워서 뽑아요(서포트 없이)"),
    dict(file="320-sleeve-short.stl", label="짧은 받침 통(오른쪽 바퀴 뒤)", count=1, make=lambda: flat_make(sleeve_local(SL_G)), pose="세워서 뽑아요(서포트 없이)"),
    dict(file="320-click.stl", label="걸쇠(뒤 통과 한 몸)", count=1, make=lambda: flat_make(click_local().rotate((180, 0, 0))), pose="납작한 걸쇠 면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="320-pulley-big.stl", label="큰 아래 도르래", count=1, make=lambda: flat_make(hp_local(R_BIG)), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="320-pulley-small.stl", label="작은 아래 도르래", count=1, make=lambda: flat_make(hp_local(R_SM)), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="320-fork.stl", label="도르래 틀(마개와 두 팔이 한 몸)", count=2, make=flat_fork, pose="둥근 마개를 바닥에 놓고 팔이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="320-cup-big.stl", label="큰 추 통", count=1, make=lambda: flat_cup(True), pose="바닥을 아래로 놓고 세워서 뽑아요(서포트 없이)"),
    dict(file="320-cup-small.stl", label="작은 추 통", count=1, make=lambda: flat_cup(False), pose="바닥을 아래로 놓고 세워서 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AX, count=3, use="세 축 꼬치(왼쪽 바퀴, 오른쪽 바퀴, 걸쇠)", at=[H_p, H_P, H_Q]),
    dict(len=SK_AX, count=len(H_FR), use="앞 틀 꼬치", at=list(H_FR)),
    dict(len=SK_CUP, count=2, use="추 통 꼬치(틀의 마개를 통에 붙들어요)", at=["큰 추 통", "작은 추 통"]),
    dict(len=SK_PIN, count=2, use="아래 도르래 꼬치", at=["큰 도르래 틀", "작은 도르래 틀"]),
]
RINGS = {2: 1, 4: 1}


def thread_cm():
    return int(round(loop_len() / 10.0))


L_CM = thread_cm()
BUY = [("면실(굵기 0.7 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{L_CM + 12} cm 1줄"), ("100원 동전", f"{N_BIG + N_SM}개")]


def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()

GUIDE = dict(
    principle="큰 추는 오른쪽 가닥으로 가는 바퀴를 늘 아래로 당겨요. 그래서 바퀴는 시계 방향(시곗바늘이 도는 쪽)으로 돌려고 해요. "
              "추가 다 내려오면 줄을 감아야 해요. 보통 시계는 감는 동안 추의 힘이 바퀴에서 빠져서 멈춰요. "
              "여기서는 고리 모양 줄의 왼쪽 가닥을 당겨요. 왼쪽 톱니바퀴만 걸쇠 밑에서 헛돌고, 큰 추는 올라가요. "
              "그동안에도 큰 추는 오른쪽 바퀴를 똑같이 당기고 있어서 가는 바퀴의 힘은 조금도 빠지지 않아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실 {L_CM + 12} cm를 잘라요. {L_CM} cm 떨어진 두 곳에 사인펜으로 표시해요.",
        f"뒤판의 {H_p} 구멍에 {SK_AX} mm 꼬치 1개를 뒤쪽 끝이 뒤판 뒷면과 나란해질 때까지 꽂아요. 긴 받침 통을 끼우고, 톱니 도르래를 톱니가 뒤로 가게 끼워요. {H_P} 구멍에도 {SK_AX} mm 꼬치 1개를 꽂고 짧은 받침 통, 가는 바퀴를 통이 앞으로 가게 끼워요.",
        f"{H_Q} 구멍에 {SK_AX} mm 꼬치 1개를 꽂아요. 걸쇠를 통이 뒤로 가게 끼워요. 앞에 4 mm 멈춤 고리와 2 mm 멈춤 고리를 차례로 끼워요. 걸쇠 끝이 왼쪽 톱니 위에 얹혀야 해요.",
        f"큰 도르래와 작은 도르래를 도르래 틀의 두 팔 사이에 넣고 {SK_PIN} mm 꼬치 1개씩 꽂아요. 실을 왼쪽 바퀴 위, 왼쪽으로 내려 작은 도르래 밑, 올라가 오른쪽 바퀴 위, 오른쪽으로 내려 큰 도르래 밑, 다시 왼쪽 바퀴 위로 걸쳐요. 두 표시가 만나게 묶어 고리를 만들어요.",
        f"큰 통에는 100원 동전 {N_BIG}개, 작은 통에는 {N_SM}개를 넣어요. 통마다 도르래 틀의 마개를 넣고, 구멍을 맞춰 {SK_CUP} mm 꼬치 1개씩 옆으로 끝까지 밀어 넣어요. 그때까지 손으로 받쳐요.",
        "앞 틀을 세 축 꼬치 끝에 끼워요. 옆 띠의 네모 기둥들가 뒤판에 닿게 눌러요. 줄이 도르래 홈에 그대로 있는지 봐요.",
        f"{SK_AX} mm 꼬치 5개를 앞에서 D15, D14, D9, D4, D3 구멍에 꽂아요.",
        f"{SK_AX} mm 꼬치 5개를 R15, R14, R9, R4, R3 구멍에도 똑같이 꽂아요. 틀이 흔들리지 않으면 잘된 거예요.",
        "오른쪽 바퀴의 아래쪽에 손가락을 살짝 대고 천천히 돌게 해요. 큰 추가 내려와요. 이제 다른 손으로 왼쪽 가닥을 잡고 아래로 당겨요. 왼쪽 바퀴는 걸쇠가 딸깍딸깍 넘어가며 돌고 큰 추가 올라가요. 손가락에 닿는 바퀴의 힘은 그대로예요.",
    ],
    ask=["줄을 당기는 동안 오른쪽 바퀴에 댄 손가락에 바퀴의 힘이 그대로 느껴지나요? 줄을 당기지 않을 때와 견주어 보세요.",
         "작은 추를 빼면 줄은 어떻게 될까요? 작은 추는 왜 가벼워도 될까요?"],
    simplify=[
        "진짜 시계에는 바퀴를 일정한 빠르기로 놓아 주는 장치가 있어요. 여기서는 손가락이 그 일을 해요. 손가락을 떼면 큰 추가 빨리 내려와요.",
        "가는 바퀴와 치는 바퀴의 큰 톱니바퀴는 만들지 않았어요. 위 도르래 두 개만 있어요.",
        "모델(책의 기계를 본뜬 3D 설계)의 1을 약 70 mm로 키우고 구멍 자리에 맞췄어요. 두 위 도르래 사이는 모델 0.85에서 60 mm가 됐고 위 도르래의 줄 반지름은 20 mm예요. 아래 도르래는 14 mm와 9 mm예요.",
        "모델의 걸쇠는 바퀴 위쪽 팔에 달렸어요. 여기서는 오른쪽 위의 구멍에 꼬치를 꽂아 달고, 톱니는 왼쪽 바퀴 뒤에 크게 만들었어요.",
        "앞에 틀을 하나 더 달아서 꼬치의 앞 끝을 붙들어요. 줄을 세게 당겨도 꼬치가 휘지 않게 하려는 거예요.",
        "모델의 사슬은 면실로 바꿨고, 추는 동전을 담은 통이에요. 줄 두 가닥이 엇갈리는 곳은 앞뒤로 8 mm 떨어져 있어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         "도르래의 홈에 실오라기나 덩어리가 있으면 사포로 살짝 문질러요. 걸쇠 끝과 톱니는 많이 깎지 않아요. "
         "실이 홈에서 미끄러져 큰 추가 작은 추를 끌어올리면 동전을 작은 통에 1개 더 넣어요. "
         "줄을 당길 때는 천천히 당기고, 큰 추가 바퀴에 닿기 전에 멈춰요. 바닥에 닿기 전에 감아요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def seen():
    def teeth_(s):
        yb, ys, phi, psi = state(s)
        return [np.array([*pol(RI + k, TIP_A + 0.6 + PIT * j + 4 + phi, CP), P_Z0 + RAT_T + 0.05]) for j in range(NT) for k in (0.6, 2.0)]

    def clk(s):
        sig = click_at(state(s)[2])
        g = affinity.translate(affinity.rotate(click_plan(), sig, origin=(0, 0)), *CQ).buffer(-0.6)
        b = g.bounds
        return [np.array([x, y, P_Z0 + RAT_T + 0.05]) for x in np.arange(b[0], b[2], 1.2) for y in np.arange(b[1], b[3], 1.2) if g.contains(Point(x, y))]

    def wheel(s):
        psi = state(s)[3]
        return [np.array([*pol(r, a + psi, CG), G_Z1 + 0.05]) for a in range(0, 360, 15) for r in (16.0, 19.0)]

    def cups(s):
        yb, ys = state(s)[:2]
        return [np.array([x_big(y) + dx if big else x_small(y) + dx, y - ARM_UP - 14 + dy, ZM + CUP_RO + 0.05]) for big, y in ((True, yb), (False, ys)) for dx in (-6, 0, 6) for dy in (-3, 3)]

    def ropes(s):                                              # 네 가닥의 곧은 부분(바퀴를 감은 곳은 홈 속)
        yb, ys = state(s)[:2]
        out = []
        for p, q, _ in loop_path(yb, ys)[1]:
            n_ = int(np.linalg.norm(q - p) / 4) + 1
            out += [p + (q - p) * k / n_ + (0, 0, ROPE_R + 0.05) for k in range(n_ + 1)]
        return out

    def solids(s):
        return [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판", "줄")]
    eye = X.model_eye((-0.1, 1.78, 4.4), (-0.1, 1.78, 0.0), (0.0, 115.0, ZM), 70.0)
    return X.seen({"톱니": teeth_, "걸쇠": clk, "가는 바퀴의 테": wheel, "두 추 통": cups, "줄의 네 가닥": ropes}, solids, [("가는", 0.0), ("가는", 0.5), ("감는", 0.3), ("감는", 0.8)], eye)


def gap3(a, b, c, d, n=200):
    """두 선분의 3차원 거리"""
    s = np.linspace(0, 1, n)[:, None]
    P, Q = a + s * (b - a), c + s * (d - c)
    return float(np.sqrt(((P[:, None] - Q[None]) ** 2).sum(-1)).min())


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    holes_ok = all(K.name_of(*K.hole(h)) == h for h in (H_p, H_P, H_Q, *H_FR))
    bb = [m.bounding_box() for k, m in statics().items() if k == "앞 틀"] + [v.bounding_box() for s in (("가는", 0), ("가는", 1)) for k, v in movers(s).items() if "통" in k]
    rows.add("자리: 꼬치가 뒤판 구멍에, 모든 것이 뒤판 가로 폭 안과 바닥판 위", holes_ok and min(b[0] for b in bb) >= K.BOARD_X[0] and max(b[3] for b in bb) <= K.BOARD_X[1] and min(b[1] for b in bb) >= K.BASE_TOP,
             f"왼쪽 바퀴 {H_p}, 오른쪽 {H_P}, 걸쇠 {H_Q}, 앞 틀 {'·'.join(H_FR)}. 가로 {min(b[0] for b in bb):.0f}~{max(b[3] for b in bb):.0f}, 아래 끝 {min(b[1] for b in bb):.1f}(바닥판 윗면 {K.BASE_TOP:g})")
    # 요점: 감는 동안에도 d 의 당김이 그대로, p 만 반시계
    st = [state(s) for s in poses()]
    go = [q for s, q in zip(poses(), st) if s[0] == "가는"]
    wi = [q for s, q in zip(poses(), st) if s[0] == "감는"]
    wb, ws = weights()
    turns_g = go[-1][3] - go[0][3]
    turns_w = wi[-1][2] - wi[0][2]
    mono = all(b[3] < a[3] for a, b in zip(go, go[1:])) and all(b[2] > a[2] for a, b in zip(wi, wi[1:]))
    travel = Y_HI - Y_LO
    rows.add("요점: 큰 추가 내려오면 가는 바퀴가 시계 방향으로, 줄 b 를 당기면 톱니 도르래만 반시계로 돌며 큰 추가 올라감", mono and turns_g < -90 and turns_w > 90 and all(abs(q[2]) < 1e-6 for q in go),
             f"큰 추 {travel:g} mm 오르내림, 가는 바퀴는 {-turns_g:.0f}도(도르래 반지름 {R_TOP:g}, 움직 도르래라 줄은 추의 두 배), 톱니 도르래는 {turns_w:.0f}도(톱니 {turns_w / PIT:.1f}개)")
    n_d = [float(wb) / 2 * G9 for _ in wi]
    hang = []
    for s_ in poses():
        yb, ys = state(s_)[:2]
        seg = loop_path(yb, ys)[1]
        hang.append(wb * G9 / (abs(seg[2][2][1]) + abs(seg[3][2][1])))
    rows.add("감는 동안에도 오른쪽 가닥 d 의 당김이 큰 추의 절반 그대로(고리를 끊지 않음)", max(hang) - min(hang) < 0.06 * max(hang),
             f"큰 추 쪽 {wb:.0f} g(동전 {N_BIG}개), 작은 추 쪽 {ws:.0f} g(동전 {N_SM}개). d 의 당김은 모든 자세에서 {min(hang):.2f}~{max(hang):.2f} 뉴턴(가닥이 기운 것까지)")
    # 원본 비율과 이름
    cs, seg, wrap, L = loop_path(Y_HI - travel / 2, y_small(Y_HI - travel / 2))
    cross = min(gap3(*(loop_path(y, y_small(y))[1][1][:2]), *(loop_path(y, y_small(y))[1][3][:2])) for y in np.linspace(Y_LO, stop_y(), 6))
    rows.add("엇갈리는 가닥 a 와 c 가 안 닿음(앞뒤로 떨어짐)", cross - 2 * ROPE_R >= 2.0, f"두 가닥의 가장 가까운 틈 {cross - 2 * ROPE_R:.1f} mm(큰 추의 모든 높이). a 는 오른쪽 바퀴 높이 {ZP_G:g}, c 는 왼쪽 바퀴 높이 {ZP_p:g}")
    lift, drop, lock, ride = ratchet_row()
    rows.add("걸쇠: 반시계로는 비탈을 타고 넘고(마찰 0.77 에서도 들림), 시계로는 곧은 면이 끝을 더 눌러 잠금", drop >= 1 and lift > 5 and lock > 0 and ride > 0,
             f"이 {NT}개(높이 {RO - RI:g} mm), 걸쇠가 {lift:.1f}도 들렸다 떨어짐. 거꾸로 밀 때 누르는 쪽 지렛대 {lock:.2f}(0 보다 커야 함), 타고 넘을 때 들리는 쪽 {ride:.2f}. 감기를 놓으면 톱니 하나(30도, 큰 추 {R_TOP * PIT * DEG / 2:.1f} mm) 안에서 걸림")
    mu_need, wmin = grip()
    rows.add("실이 위 도르래에서 안 미끄러짐(V 홈 45도, 필요한 마찰 0.2 아래)", mu_need < 0.2, f"추의 비 {wb / ws:.2f}, 감긴 각 가장 작은 {wmin:.0f}도, 필요한 마찰 {mu_need:.2f}(면실과 플라스틱은 0.2 안팎 이상)")
    d5, d77 = drive(0.5), drive(0.77)
    rows.add("큰 추가 가는 바퀴를 돌리는 힘이 꼬치 마찰을 이김(마찰 0.5 에서 2배, 0.77 에서 1.1배 넘게)", d5[0] >= 2.0 and d77[0] >= 1.1,
             f"당김 차 {d5[1]:.0f} g(마찰 0.5), 마찰의 {d5[0]:.1f}배와 {d77[0]:.1f}배. 아래 도르래의 마찰로 당김이 나빠지는 것까지")
    need = {m: pull_need(m) for m in X.MUS}
    rows.add(*X.hand_row({"줄 b 를 당겨 감기(끝의 1 뉴턴까지)": {m: {"가장 센 자세": float(v)} for m, v in need.items()}}))
    e_drop = wb * G9 * travel
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래", math.sqrt(20 * e_drop) < X.PINCH_LIM, f"줄이 끊겨 {travel:g} mm 떨어질 때 {e_drop:.0f} 밀리줄, 손가락 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20 * e_drop):.1f} 뉴턴")
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("pinch()[0]", 4)])
    pn, top = pinch()
    rows.pinch(pn.merge([J[j] for j in X.pinch_jobs("pinch()[0]", 4)]), "손가락 끼임: 줄을 당길 때 두 추 묶음, 톱니바퀴, 걸쇠, 앞 틀, 바닥판")
    rows.stress(stress_rows(), note=f"위 도르래와 걸쇠의 꼬치는 뒤판과 앞 틀의 두 곳에 걸침. 실은 {X.HOLD:g} 뉴턴으로 당김(면실은 그 전에 끊어질 수 있음)")
    rows.pegs(pull(), len(H_FR))
    v, who, n = X.overlap(statics(), movers, poses(), skip=[("큰 틀", "큰 통 꼬치"), ("작은 틀", "작은 통 꼬치")])
    rows.add("실제 입체끼리 겹침 0(줄까지)", v <= X.TOL_V, f"{n}자세(가는 다섯, 감는 여덟), 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")
    # 여유 틈
    S, m = statics(), movers(("감는", 0.55))
    fix = [S["앞 틀"], S["p 받침 통"], S["P 받침 통"]]
    gaps = dict(앞뒤_톱니도르래=Z_BAR0 - PF, 앞뒤_가는바퀴=Z_BAR0 - BOSS_F, 뒤_추=ZM - CUP_RO, 두_추_옆=(x_big(Y_LO) - CUP_RO) - (x_small(y_small(Y_LO)) + SK_CUP / 2),
                추와_기둥=63.0 - (x_big(Y_LO) + SK_CUP / 2), 톱니와_기둥=(CP[0] - RO) - (-63.0), 팔과_도르래=ARM_Z0 - PW / 2)
    rows.add("스치는 짝의 틈: 0.3 mm 넘게 남음(추 통, 기둥, 팔, 앞 틀)", gaps["앞뒤_톱니도르래"] >= 0.3 and gaps["앞뒤_가는바퀴"] >= 0.3 and gaps["두_추_옆"] > 1.0 and gaps["뒤_추"] > 2.0 and gaps["추와_기둥"] > 5 and gaps["톱니와_기둥"] > 2 and gaps["팔과_도르래"] >= 0.3,
             ", ".join(f"{k.replace('_', ' ')} {v_:.1f}" for k, v_ in gaps.items()) + " mm")
    al = {k: m[k] for k in ("톱니 도르래", "가는 바퀴")}
    w_row = {nm: X.first_stop(al[nm], fix, (0, 0, 1)) for nm in al}
    w_row["걸쇠"] = X.first_stop(m["걸쇠"], [S["걸쇠 고리 4"]], (0, 0, 1))
    w_row["큰 통이 틀에서 아래로"] = X.first_stop(m["큰 통"], [m["큰 통 꼬치"]], (0, -1, 0))
    w_row["작은 통이 틀에서 아래로"] = X.first_stop(m["작은 통"], [m["작은 통 꼬치"]], (0, -1, 0))
    w_row["큰 도르래가 틀에서 앞으로"] = X.first_stop(m["큰 도르래"], [m["큰 틀"]], (0, 0, 1))
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v_[1] > 0.05 and v_[0] < 1.6 for v_ in w_row.values()),
             "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w:.1f} 세제곱 mm" for k, (p, w) in w_row.items()))
    # 조립
    up = (0, 0, 1)
    b0 = movers(("가는", 0.0))
    todo = [("꼬치 p", S["꼬치 p"], up, 50), ("p 받침 통", S["p 받침 통"], up, 45), ("톱니 도르래", b0["톱니 도르래"], up, 45), ("꼬치 P", S["꼬치 P"], up, 50), ("P 받침 통", S["P 받침 통"], up, 45),
            ("가는 바퀴", b0["가는 바퀴"], up, 45), ("꼬치 걸쇠", S["꼬치 걸쇠"], up, 50), ("걸쇠", b0["걸쇠"], up, 45), ("걸쇠 고리 4", S["걸쇠 고리 4"], up, 45), ("걸쇠 고리 2", S["걸쇠 고리 2"], up, 45),
            ("큰 도르래", b0["큰 도르래"], up, 20), ("작은 도르래", b0["작은 도르래"], up, 20), ("앞 틀", S["앞 틀"], up, 45), *((f"꼬치 {h}", S[f"꼬치 {h}"], up, 50) for h in H_FR)]
    od = X.assembly([S["뒤판"]], todo)
    od += X.assembly([b0["큰 도르래"]], [("큰 틀", b0["큰 틀"], (0, -1, 0), 25)]) + X.assembly([b0["큰 틀"], b0["큰 도르래"]], [("큰 도르래 꼬치", b0["큰 도르래 꼬치"], up, 25)])
    od += X.assembly([b0["큰 틀"]], [("큰 통", b0["큰 통"], (0, -1, 0), 40)]) + X.assembly([b0["큰 통"], b0["큰 틀"]], [("큰 통 꼬치", b0["큰 통 꼬치"], (1, 0, 0), 35)])
    od += X.assembly([b0["작은 틀"]], [("작은 통", b0["작은 통"], (0, -1, 0), 30)]) + X.assembly([b0["작은 통"], b0["작은 틀"]], [("작은 통 꼬치", b0["작은 통 꼬치"], (1, 0, 0), 35)])
    # 통 꼬치와 틀은 꼭 끼는 구멍이라 겹침 없음
    worst = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", worst[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {worst[1]:.4f} 세제곱 mm({worst[0]})")
    # 추가 바닥·바퀴에 안 닿음
    low = Y_LO - ARM_UP - H_BIG
    low_s = min(y_small(Y_HI) - ARM_UP - H_SM, y_small(Y_LO) - ARM_UP - H_SM)
    rows.add("추가 바닥판에 안 닿고 올라가도 바퀴에 안 닿음", low > K.BASE_TOP + 0.5 and low_s > K.BASE_TOP + 0.5 and top > Y_HI + 3,
             f"큰 추 바닥 가장 낮은 곳 {low:.1f}, 작은 추 {low_s:.1f}(바닥판 {K.BASE_TOP:g}). 큰 추는 {Y_HI:g}까지 올리고 {top:.0f}에서 바퀴에 닿음(여유 {top - Y_HI:.0f} mm)")
    # 손가락이 가는 바퀴 아래에 닿음
    finger = X.cyl(X.FING_D / 2, G_Z1 + 0.2, G_Z1 + 20, CG[0], CG[1] - 17.0)
    fg = min((X.gap_of(finger, o, 6.0), k) for k, o in {**S, **movers(("가는", 0.0))}.items() if k not in ("가는 바퀴", "줄"))
    fg2 = min((X.gap_of(finger, o, 6.0), k) for k, o in {**S, **movers(("감는", 1.0))}.items() if k not in ("가는 바퀴", "줄"))
    rows.add("손가락(지름 16)을 가는 바퀴 아래 면에 앞에서 댈 수 있음", min(fg[0], fg2[0]) > 0.5, f"가장 가까운 것 {fg[1]} {fg[0]:.1f} mm, {fg2[1]} {fg2[0]:.1f} mm")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 뒤판 앞 60 mm 이내, 앞 틀 꼬치가 가로대에 6 mm 넘게 듦",
             all(v_["len"] % 5 == 0 and v_["len"] >= 15 for v_ in SKEWERS) and SK_AX - K.BOARD_T <= 60 and SK_AX - K.BOARD_T - Z_BAR0 >= 6 and SK_AX - K.BOARD_T <= Z_BAR1,
             f"{CUT_TXT}. 앞 틀의 가로대에 {SK_AX - K.BOARD_T - Z_BAR0:.1f} mm 들어가고 앞으로 안 나옴. 멈춤 고리 2 mm 1개와 4 mm 1개")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = []
    for t_ in T[1:]:
        for m_ in re.finditer(r"(\d+) mm 꼬치 (\d+)개(씩)?", t_):
            used.append((int(m_.group(1)), int(m_.group(2)) * (2 if m_.group(3) else 1)))
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [v_ for u in BUY for v_ in u]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    ok = not bad and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and set(named) == {H_p, H_P, H_Q, *H_FR}
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"앞 틀": ("#e2e8f0", "#475569"), "톱니": ("#fb923c", "#9a3412"), "가는": ("#fbbf24", "#92400e"), "걸쇠": ("#93c5fd", "#1e40af"),
       "큰": ("#86efac", "#15803d"), "작은": ("#c4b5fd", "#6d28d9"), "꼬치": ("#c8a165", "#6b4f2a")}
THR = "#be123c"


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def front(s):
    """앞에서 본 윤곽(뒤에 있는 것부터)"""
    S, m = statics(), movers(s)
    out = [("받침 통", flat(S["p 받침 통"] + S["P 받침 통"]), COL["앞 틀"]), ("톱니", flat(m["톱니 도르래"]), COL["톱니"]), ("가는", flat(m["가는 바퀴"]), COL["가는"]), ("걸쇠", flat(m["걸쇠"]), COL["걸쇠"])]
    for nm in ("큰", "작은"):
        out += [(f"{nm} 통", flat(m[f"{nm} 통"]), COL[nm]), (f"{nm} 틀", flat(m[f"{nm} 틀"]), COL[nm]), (f"{nm} 도르래", flat(m[f"{nm} 도르래"]), COL[nm])]
    out.append(("앞 틀", flat(S["앞 틀"]), COL["앞 틀"]))
    return out


def thread_lines(s):
    yb, ys = state(s)[:2]
    pts = [(p[0], p[1]) for p in rope_points(yb, ys, 4.0)]
    return LineString(pts + pts[:1]).buffer(0.55)


def board(f):
    f.board()


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "큰 추가 오른쪽 가닥 d 로 가는 바퀴를 늘 당겨요. 왼쪽 가닥 b 를 당기면 톱니 바퀴만 돌며 큰 추가 올라가요", "s", "start", px=True)
    f.at(505, 790, 3.5)
    board(f)
    s = ("가는", 0.5)
    for k, g, c in front(s):
        if k == "앞 틀":
            f.path(thread_lines(s), THR, THR, 0.6)
        f.path(g, *c, 0.9, 0.45 if k == "앞 틀" else 0.95)
    for c, nm in ((CP, H_p), (CG, H_P), (CQ, H_Q), *((K.hole(h), h) for h in H_FR)):
        f.skewer_end(*c, name=nm)
    yb, ys = state(s)[:2]
    f.arc_arrow(CG[0], CG[1], 27.0, 40, -40)
    f.arc_arrow(CP[0], CP[1], 33.0, 120, 180)
    f.line(-47.0, 100.0, -44.0, 82.0, "arr", False, True)
    f.label(CP[0] - 18, CP[1] + 22, -84, 184, "톱니 바퀴 p", "end")
    f.label(CG[0] + 12, CG[1] + 14, 56, 184, "가는 바퀴 P", "start")
    f.label(-2.0, 164.0, -18, 184, "걸쇠", "start")
    f.label(-46.0, 112.0, -121, 112, "줄 b", "end")
    f.label(44.0, 112.0, 92, 112, "줄 d", "start")
    f.label(2.0, 98.0, 92, 88, "줄 c", "start")
    f.label(x_big(yb) + 8, yb - ARM_UP - 16, 92, 50, "큰 추", "start")
    f.label(x_small(ys) - 8, ys - ARM_UP - 10, -121, 50, "작은 추", "end")
    K.notes(f, 840, ["● 줄을 당기는 동안에도 큰 추가 d 로 당기는 힘은 그대로예요.", "● 걸쇠는 제 무게로 톱니에 얹혀 톱니 바퀴가 거꾸로 못 돌게 해요."], x=930)
    f.text(930, 90, "톱니 바퀴와 걸쇠를 크게 본 모습", "t", "start", px=True)
    f.at(1150 + 23 * 5.0, 270 + 140 * 5.0, 5.0)
    win = box(-66, 108, 20, 176)
    f.path(affinity.translate(ratchet_plan(), *CP).intersection(win), *COL["톱니"], 1.0, 0.95)
    f.path(circ(R_TOP + 1.6, CP).intersection(win), "#fdba74", "#9a3412", 1.0, 0.9)
    f.path(affinity.translate(affinity.rotate(click_plan(), click_at(0), origin=(0, 0)), *CQ), *COL["걸쇠"], 1.0, 0.95)
    f.arc_arrow(CP[0], CP[1], 33.0, 100, 150)
    f.text(1150, 500, "반시계로는 넘어가고, 시계로는 곧은 면에 걸려요", "s", "middle", px=True)
    f.text(930, 560, "감을 때 줄의 흐름", "t", "start", px=True)
    for i, t in enumerate(["1. 손이 b 를 아래로 당겨요.", "2. 톱니 바퀴 p 가 돌며 c 쪽 줄을 당겨 큰 추가 올라가요.", "3. 작은 추는 내려가요.", "4. 가는 바퀴 P 를 당기는 d 의 힘은 그대로예요."]):
        f.text(930, 590 + 22 * i, t, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 980)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (230, 260, 2.0), "ratchet": (590, 240, 2.6), "going": (850, 240, 2.6), "sleeve-long": (1040, 240, 3.0), "sleeve-short": (1180, 240, 3.0), "click": (1310, 240, 3.0),
          "pulley-big": (560, 600, 3.0), "pulley-small": (730, 600, 3.0), "fork": (900, 600, 3.0), "cup-big": (1070, 600, 3.0), "cup-small": (1250, 600, 3.0)}
    more = {"frame": ["네모 기둥이 뒤판에 닿아요"], "ratchet": [f"이 {NT}개, 이끝 지름 {2 * RO:g}"], "going": [f"줄 지름 {2 * R_TOP:g}"], "sleeve-long": [f"길이 {SL_p:.1f}"], "sleeve-short": [f"길이 {SL_G:.1f}"],
            "click": [f"통 길이 {P_Z0 - 0.3:.0f}"], "pulley-big": [f"줄 지름 {2 * R_BIG:g}"], "pulley-small": [f"줄 지름 {2 * R_SM:g}"], "fork": ["2개 뽑아요"], "cup-big": [f"동전 {N_BIG}개"], "cup-small": [f"동전 {N_SM}개"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, p["label"].split("(")[0], "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 2.0, b[5] - 0.2, 5.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 3, hw, -hh - 3, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5]:.0f}", *more[k]]):
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 840, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 1개, 4 mm 1개.", "준비물: " + ", ".join(f"{a.split('(')[0]} {b}" for a, b in BUY) + ".",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS[:6]),
                     ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS[6:])])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    s = ("가는", 0.0)
    q = {k: g for k, g, _ in front(s)}
    only = lambda *ks: [q[k] for k in ks]                                   # noqa: E731
    wheels = only("받침 통", "톱니", "가는")
    clk = only("걸쇠")
    hp = only("큰 도르래", "큰 틀", "작은 도르래", "작은 틀")
    cups = only("큰 통", "작은 통")
    fr = only("앞 틀")
    th = [thread_lines(s)]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=wheels, sk=[H_p, H_P]),
        dict(cap=T[2], new=clk, old=wheels, sk=[H_Q], sk_old=[H_p, H_P]),
        dict(cap=T[3], new=hp + th, old=wheels + clk),
        dict(cap=T[4], new=cups, old=wheels + clk + hp + th),
        dict(cap=T[5], new=fr, old=wheels + clk + hp + cups + th),
        dict(cap=T[6], old=fr + cups, sk=H_FR[:5], sk_old=[H_p, H_P, H_Q]),
        dict(cap=T[7], old=fr + cups, sk=H_FR[5:], sk_old=[H_p, H_P, H_Q, *H_FR[:5]]),
        dict(cap=T[8], old=wheels + clk + hp + cups + th + fr, arrows=[(-47, 100, -44, 80), (20, 75, 20, 95)], spin=[(CG[0], CG[1], 28.0, 20, -50)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("B", "T"), rows=(1, 15), per_row=3, pw=440,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    s = ("가는", 0.0)
    m = movers(s)
    yb, ys = state(s)[:2]
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda k: dict(kind="ring", t=k, solid=S[f"걸쇠 고리 {k}"])                    # noqa: E731
    thread = cord(rope_points(yb, ys, 8.0), 0.6)
    return dict(turn=0, view=dict(az=-22, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[sk_(SK_AX, H_p, S["꼬치 p"]), pr("sleeve-long", S["p 받침 통"]), pr("ratchet", m["톱니 도르래"]), sk_(SK_AX, H_P, S["꼬치 P"]), pr("sleeve-short", S["P 받침 통"]), pr("going", m["가는 바퀴"])]),
        dict(text=T[2], add=[sk_(SK_AX, H_Q, S["꼬치 걸쇠"]), pr("click", m["걸쇠"]), rg(4), rg(2)]),
        dict(text=T[3], add=[pr("pulley-big", m["큰 도르래"]), pr("fork", m["큰 틀"]), sk_(SK_PIN, "큰 도르래 틀", m["큰 도르래 꼬치"]), pr("pulley-small", m["작은 도르래"]), pr("fork", m["작은 틀"]), sk_(SK_PIN, "작은 도르래 틀", m["작은 도르래 꼬치"]),
                             dict(kind="buy", label=f"면실 {L_CM + 12} cm", solid=thread)]),
        dict(text=T[4], add=[dict(kind="buy", label=f"100원 동전 {N_BIG + N_SM}개", solid=coins(True, yb) + coins(False, ys)), pr("cup-big", m["큰 통"]), sk_(SK_CUP, "큰 추 통", m["큰 통 꼬치"]), pr("cup-small", m["작은 통"]), sk_(SK_CUP, "작은 추 통", m["작은 통 꼬치"])]),
        dict(text=T[5], add=[pr("frame", S["앞 틀"])]),
        dict(text=T[6], add=[sk_(SK_AX, h, S[f"꼬치 {h}"]) for h in H_FR[:5]]),
        dict(text=T[7], add=[sk_(SK_AX, h, S[f"꼬치 {h}"]) for h in H_FR[5:]]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
