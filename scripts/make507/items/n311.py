# 311 겹 세 다리 중력 탈진기 — 세 다리 「잠금 바퀴」 둘(앞 A·B·C, 뒤 a·b·c)을 60° 엇갈려 한 축에 달고, 두 바퀴 사이에 들기 핀 셋을 둔다.
# 두 추 팔은 두 바퀴 사이 층에 매달려 있다. 오른팔의 멈춤 D 는 앞 바퀴 다리만, 왼팔의 멈춤 E 는 뒤 바퀴 다리만 막는다.
# 310(바퀴 하나)은 두 멈춤이 바퀴의 정반대(180°)에 있어야 했지만, 여기서는 바퀴가 둘이라 두 멈춤을 바퀴 위쪽 좌우(30°·150°)에
# 거울처럼 둘 수 있다 → 두 팔이 같은 꼴로 일한다. 바퀴는 반시계로 돌고, 한 번 흔들릴 때 60°, 한 번 오갈 때 120°.
# 설계표: docs/mm507-sheets/311.md (판화의 다리 각: 앞 A 27°·C 150°·B 270°, 뒤 a 90°·c 210°·b 330° — 여기와 같음)
# 층(틀 앞면에서 앞으로): 틀(도르래) → 기둥 → 뒤 바퀴(멈춤 E 도 이 층) → 들기 핀·두 팔·팔레트 → 앞 바퀴(멈춤 D 도 이 층) → 진자.
# 받침: 11×15 틀을 세움. 두 팔 축 = 윗변 5번·7번(앞뒤 구멍). 틀 구멍(Studio 자료 39790)은 네 변 홀수 번만 틀 면에 수직이라
#   전의 가운데 15칸 빔 기둥(아랫변 6번 핀·윗변 6번 진자 축)과 윗변 2번(고무줄 핀)을 쓸 수 없다(309·310 과 같은 방법으로 고침):
#   T 빔(가로대 양 끝을 두 팔 축이 꿰어 틀 앞에 붙듦)의 가로대 가운데 구멍 = 진자 축, 기둥 가운데 구멍 = 쉼 핀,
#   11칸 빔(왼변·오른변 7번 핀)의 6번 구멍 = 바퀴 축. 축 자리는 전과 똑같다. 고무줄 핀은 윗변 9번(전 10번),
#   발은 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 9칸 빔 두 개를 앞뒤로 눕혀 단다(진자가 다른 번호보다 한 칸 앞이라 발도 길게).
# 왼팔은 판을 바닥에 두고 뽑아 멈춤 E 가 뒤로 오게(뒤집어) 끼우므로, 왼팔 STL 은 앞에서 본 모양을 좌우로 뒤집어 만든다(오른팔은 그대로).
import math
from functools import lru_cache

import shapely
from shapely import affinity

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 311
NAME = "겹 세 다리 중력 탈진기"

O = (40.0, 48.0)
S = (40.0, 112.0)
CB, CA = (32.0, 112.0), (48.0, 112.0)    # 왼팔(B·E) 축, 오른팔(A·D) 축
REST = (40.0, 104.0)        # 쉼 핀 = T 빔 기둥 가운데 구멍
TB_XY = S                   # T 빔 가로대 가운데(= 진자 축 S, 윗변 6번 앞) — 가로대 양 끝을 두 팔 축이 꿴다
BAND_PIN, BAND_N = (64.0, 112.0), 9      # 고무줄 핀 = 윗변 9번(앞뒤 구멍)
BEAM_ROW = 7                # 11칸 빔을 거는 왼변·오른변 구멍(6번 구멍 = 바퀴 축 O)
PIN_R = 2.4
NL = 3
STEP = 360.0 / NL           # 120°
HALF = STEP / 2             # 60°
RL = 34.0                   # 다리 끝 반지름
LEG_W = 7.0
NUB_R, NUB_H = 1.8, 2.0     # 다리 끝 갈고리(둥근 혹): 반지름, 시계 방향으로 솟은 높이
HUB_R = 17.0
RP, LP_R, LP_H = 11.0, 2.5, 7.0     # 들기 핀: 원 반지름, 핀 반지름, 높이
LEG_F, LEG_B = 30.0, 90.0   # φ = 0(D 잠김) 때 앞 바퀴·뒤 바퀴 다리 0 의 각(60° 엇갈림)
PIN0 = -30.0                # 그때 들기 핀 0 의 각(A 를 받침)
TH_D, TH_E = 30.0, 150.0    # 두 멈춤 자리(바퀴 위쪽 좌우 거울)
BL = 2.5                    # 핀이 팔을 드는 각
DU = 2.5                    # 진자가 더 들어야 풀리는 각
STOP_W, STOP_EXT = 4.0, 7.0  # 멈춤 두께, 바깥쪽으로 더 뻗은 각
PAL_T = 4.0                 # 팔레트 두께
HUB = 4.8
PIN_DROP, PIN_X = 16.0, 6.3
PEND_L, ROD_W = 48.0, 7.2
AMP = 8.0
ARM_W = 7.0


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(p, c=(0.0, 0.0)):
    return math.degrees(math.atan2(p[1] - c[1], p[0] - c[0]))


def psi_of(t):
    return AMP * math.sin(math.pi * t)


def _r(p, deg, c=(0.0, 0.0)):
    x, y = p[0] - c[0], p[1] - c[1]
    a = math.radians(deg)
    return (c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a))


# ═════════════ 바퀴 둘(가운데 원점) — 반시계로 돎 ═════════════
@lru_cache(None)
def leg_local():
    """다리 하나(+x 방향): 막대 + 끝의 갈고리(반시계 쪽 = +y 로 솟음 — 앞장서는 쪽)"""
    bar = box(HUB_R - 4.0, -LEG_W / 2, RL - NUB_R, LEG_W / 2)       # 끝은 혹 중심까지(혹만 가장 바깥) — 풀린 뒤 모서리가 멈춤을 긁지 않게
    q = (RL - NUB_R, LEG_W / 2 + NUB_H - NUB_R)
    nub = unary_union([Point(*q).buffer(NUB_R, 48), box(q[0] - NUB_R, LEG_W / 2 - 0.5, q[0], q[1]),
                       Polygon([(q[0], -LEG_W / 2), (q[0], q[1]), (RL, q[1]), (RL - 0.6, -LEG_W / 2 + 2.0)]).intersection(Point(*q).buffer(NUB_R, 48).union(box(q[0] - 9, -9, q[0], 9)))])
    return unary_union([bar, nub])


@lru_cache(None)
def wheel_base(front=True):
    """원판 + 다리 셋(φ = 0: 앞 바퀴 다리 0 이 LEG_F, 뒤 바퀴 다리 0 이 LEG_B)"""
    l0 = LEG_F if front else LEG_B
    g = [Point(0, 0).buffer(HUB_R, 120)] + [rot(leg_local(), l0 + STEP * k, 0, 0) for k in range(NL)]
    return unary_union(g).buffer(1.0, 16).buffer(-1.0, 16)


@lru_cache(None)
def lift_pins():
    return unary_union([Point(*pol(RP, PIN0 + STEP * k)).buffer(LP_R, 48) for k in range(NL)])


def wheel_plan(front=True):
    g = wheel_base(front).difference(P.cross_hole())
    if front:      # 앞 바퀴: 들기 핀 끝이 들어가는 구멍(두 바퀴의 60° 엇갈림을 맞춤)
        g = g.difference(unary_union([P.round_hole(*pol(RP, PIN0 + STEP * k)) for k in range(NL)]))
    return g


def nub_corner(phi, front=True):
    """φ 에서 갈고리 둥근 혹의 중심들(세계)"""
    l0 = LEG_F if front else LEG_B
    return [mv(Point(*_r((RL - NUB_R, LEG_W / 2 + NUB_H - NUB_R), l0 + STEP * k + phi)), *O).coords[0] for k in range(NL)]


# ═════════════ 팔 ═════════════
def _arc(c, r, a0, a1, n=16):
    return [pol(r, a0 + (a1 - a0) * i / n, c) for i in range(n + 1)]


def stop_lockpose(C, Q, s, inward):
    """잠김 자세 멈춤: C 중심 원호가 갈고리 혹(중심 Q)에 닿음 — 닿는 점에서 안쪽으로 DU, 바깥으로 STOP_EXT"""
    rho = math.dist(C, Q) + (-NUB_R if inward else NUB_R)
    a0 = _ang(Q, C)
    lock = _arc(C, rho, a0 - s * DU, a0 + s * STOP_EXT)
    r2 = rho - STOP_W if inward else rho + STOP_W
    back = _arc(C, r2, a0 + s * STOP_EXT, a0 - s * DU + s * 5.0)
    return Polygon(lock + back).buffer(0), LineString(_arc(C, rho, a0 - s * DU, a0))


def pallet_lockpose(pc, n, tin):
    """핀(중심 pc)이 닿는 면: 법선 n(면 → 핀), 면 방향 tin. (팔레트, 면 선)"""
    f0 = (pc[0] - LP_R * n[0], pc[1] - LP_R * n[1])
    a = (f0[0] - 3.5 * tin[0], f0[1] - 3.5 * tin[1])
    b = (f0[0] + 3.5 * tin[0], f0[1] + 3.5 * tin[1])
    bb = (b[0] - PAL_T * n[0], b[1] - PAL_T * n[1])
    ab = (a[0] - PAL_T * n[0], a[1] - PAL_T * n[1])
    return Polygon([a, b, bb, ab]), LineString([a, b])


ARM_S = {"A": +1, "B": -1}
ARM_C = {"A": CA, "B": CB}


@lru_cache(None)
def arm_parts(which):
    """{'L4' 또는 'L2': 멈춤, 'L3': 판(팔레트 포함)}, 팔레트, 멈춤 잠금면, 팔레트 면, 박자 핀 자리 — 쉼 자세(β = 0)"""
    if which == "A":       # 오른팔: φ = 0 에서 D 가 앞 바퀴 다리 0 을(30°), A 가 핀 0 을
        C, s, side, phi, LS = CA, +1, +1, 0.0, "L4"
        nub = nub_corner(phi, True)[0]
        pc = mv(Point(*pol(RP, PIN0 + phi)), *O).coords[0]
        n, tin = (-0.966, 0.259), (0.259, 0.966)
        inward = True
    else:                  # 왼팔: φ = +60 에서 E 가 뒤 바퀴 다리 0 을(150°), B 가 핀 1 을
        C, s, side, phi, LS = CB, -1, -1, HALF, "L2"
        nub = nub_corner(phi, False)[0]
        pc = mv(Point(*pol(RP, PIN0 + STEP + phi)), *O).coords[0]
        n, tin = (0.966, -0.259), (-0.259, -0.966)
        inward = False
    stop, lock = stop_lockpose(C, nub, s, inward)
    pal, face = pallet_lockpose(pc, n, tin)
    stop, lock, pal, face = (rot(g, -s * BL, *C) for g in (stop, lock, pal, face))
    pin = (S[0] + side * PIN_X, C[1] - PIN_DROP)
    hub = Point(*C).buffer(HUB, 48)
    leg = unary_union([hub, Point(*pin).buffer(HUB, 48), LineString([C, pin]).buffer(3.0, 16)])
    pad = Point(REST[0] + side * (PIN_R + 2.5), REST[1]).buffer(2.5, 32)
    sc = stop.centroid.coords[0]
    pb = pal.centroid.coords[0]
    mid = (C[0] + side * 14.0, C[1] - 16.0)
    plate = unary_union([LineString([C, mid, sc]).buffer(ARM_W / 2, 16), LineString([sc, pb]).buffer(3.2, 16),
                         stop.buffer(1.2, 16)])
    plate = plate.difference(Point(*O).buffer(RP + LP_R + 1.5, 90))     # 판은 들기 핀이 지나는 고리 밖으로
    L3 = unary_union([plate, leg, pad, pal]).buffer(0.8, 16).buffer(-0.8, 16).union(pal)
    return {LS: stop, "L3": L3}, pal, lock, face, pin


def arm_plan(which):
    lay, _, _, _, pin = arm_parts(which)
    return lay["L3"].difference(P.round_hole(*ARM_C[which])).difference(P.round_hole(*pin))


def stop_of(which):
    lay = arm_parts(which)[0]
    return lay["L4" if which == "A" else "L2"]


def arm_world(which, beta, g):
    return rot(g, ARM_S[which] * beta, *ARM_C[which])


def wheel_world(phi, g):
    return mv(rot(g, phi, 0, 0), *O)


def rod0():
    return LineString([S, (S[0], S[1] - PEND_L)]).buffer(ROD_W / 2, 24)


# ═════════════ 움직임 계산(중력 탈진기 공통 — 309 와 같은 방식, 층마다) ═════════════
def _M(deg, c):
    a = math.radians(deg)
    ca, sa = math.cos(a), math.sin(a)
    return (ca, -sa, sa, ca, c[0] - ca * c[0] + sa * c[1], c[1] - sa * c[0] - ca * c[1])


def _mul(m2, m1):
    a2, b2, d2, e2, x2, y2 = m2
    a1, b1, d1, e1, x1, y1 = m1
    return (a2 * a1 + b2 * d1, a2 * b1 + b2 * e1, d2 * a1 + e2 * d1, d2 * b1 + e2 * e1,
            a2 * x1 + b2 * y1 + x2, d2 * x1 + e2 * y1 + y2)


def _tf(g, m):
    a, b, d, e, x, y = m
    return affinity.affine_transform(g, [a, b, d, e, x, y])


class Model:
    DIR = +1
    G = 2.5
    SC = 0.05

    def __init__(self):
        self.arms = ["A", "B"]
        self.wl = {"L2": Polygon(wheel_base(False).exterior), "L3": lift_pins(), "L4": Polygon(wheel_base(True).exterior)}
        for g in self.wl.values():
            shapely.prepare(g)
        self.core = {k: arm_parts(k)[0] for k in self.arms}
        self.pins = {k: Point(*arm_parts(k)[4]).buffer(PIN_R, 32) for k in self.arms}
        self.rest = Point(*REST).buffer(PIN_R, 32)
        shapely.prepare(self.rest)
        self.pads = {k: arm_parts(k)[0]["L3"].intersection(Point(*REST).buffer(12.0, 32)) for k in self.arms}
        self.rod = rod0()
        shapely.prepare(self.rod)

    def hit_wheel(self, k, beta, phi):
        m = _mul(_M(-phi, (0, 0)), _mul((1, 0, 0, 1, -O[0], -O[1]), _M(ARM_S[k] * beta, ARM_C[k])))
        return any(shapely.intersects(self.wl[L], _tf(g, m)) for L, g in self.core[k].items())

    def hit_pend(self, k, beta, psi):
        m = _mul(_M(-psi, S), _M(ARM_S[k] * beta, ARM_C[k]))
        return shapely.intersects(self.rod, _tf(self.pins[k], m))

    def hit_rest(self, k, beta):
        return shapely.intersects(self.rest, _tf(self.pads[k], _M(ARM_S[k] * beta, ARM_C[k])))

    def blocked_down(self, k, beta, phi, psi):
        return self.hit_wheel(k, beta, phi) or self.hit_pend(k, beta, psi) or self.hit_rest(k, beta)

    def settle_arm(self, k, beta, phi, psi):
        if self.hit_pend(k, beta, psi):
            lo, hi = beta, beta + 0.2
            while self.hit_pend(k, hi, psi):
                lo, hi = hi, hi + 0.5
            for _ in range(20):
                m = (lo + hi) / 2
                if self.hit_pend(k, m, psi):
                    lo = m
                else:
                    hi = m
            return hi, "pend"
        lo, d = beta, 0.0
        while d < 3.0:
            d += 0.1
            if self.blocked_down(k, beta - d, phi, psi):
                hi = beta - d
                for _ in range(20):
                    m = (lo + hi) / 2
                    if self.blocked_down(k, m, phi, psi):
                        hi = m
                    else:
                        lo = m
                if self.hit_pend(k, lo - 0.02, psi):
                    return lo, "pend"
                return lo, ("rest" if self.hit_rest(k, lo - 0.02) else "wheel")
            lo = beta - d
        return lo, "fall"

    def try_wheel(self, phi_new, phi_old, betas):
        nb = dict(betas)
        lim = self.G * abs(phi_new - phi_old) + 0.02
        for k in self.arms:
            if self.hit_wheel(k, nb[k], phi_new):
                if self.hit_wheel(k, nb[k] + lim, phi_new):
                    return None, k
                lo, hi = nb[k], nb[k] + lim
                for _ in range(16):
                    m = (lo + hi) / 2
                    if self.hit_wheel(k, m, phi_new):
                        lo = m
                    else:
                        hi = m
                nb[k] = hi
        return nb, None

    def advance(self, phi, betas, max_adv):
        d = 0.0
        while d < max_adv - 1e-9:
            step = min(self.SC if d > 0 else self.SC, max_adv - d)
            nb, who = self.try_wheel(phi + self.DIR * (d + step), phi + self.DIR * d, betas)
            if nb is None:
                lo, hi, nb_lo = 0.0, step, None
                for _ in range(10):
                    m = (lo + hi) / 2
                    nb2, _ = self.try_wheel(phi + self.DIR * (d + m), phi + self.DIR * d, betas)
                    if nb2 is None:
                        hi = m
                    else:
                        lo, nb_lo = m, nb2
                if nb_lo is not None:
                    betas = nb_lo
                    d += lo
                return phi + self.DIR * d, betas, who, False
            betas = nb
            d += step
        return phi + self.DIR * d, betas, None, True

    def run(self, phi0, t1=4.6, dt=0.004):
        betas = {k: 0.0 for k in self.arms}
        phi = phi0
        rows, runaway = [], False
        t = 0.0
        while t <= t1 + 1e-9:
            psi = psi_of(t)
            how = {}
            for k in self.arms:
                betas[k], how[k] = self.settle_arm(k, betas[k], phi, psi)
            phi, betas, who, ran = self.advance(phi, betas, STEP)
            runaway |= ran
            rows.append((round(t, 6), psi, phi, dict(betas), who, how))
            t += dt
        return rows, False, runaway


@lru_cache(None)
def simulate():
    rows, jam, run = Model().run(-25.0)
    return tuple(rows), jam, run


def events():
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    drops = []
    for i in range(1, len(sec)):
        d = abs(sec[i][2] - sec[i - 1][2])
        if d > 3.0:
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, phi=sec[i][2], who=sec[i][4], b=sec[i][3], b0=sec[i - 1][3]))
    locks = []
    for dr in drops:
        nxt = next((x for x in drops if x["t"] > dr["t"]), None)
        seg = [r for r in sec if r[0] >= dr["t"] and (nxt is None or r[0] < nxt["t"] - 0.02)]
        phis = [r[2] for r in seg]
        full = [r[2] for r in sec if r[0] >= dr["t"] and (nxt is None or r[0] < nxt["t"])]
        locks.append(dict(who=dr["who"], spread=max(phis) - min(phis), edge=max(full) - min(full)))
    ride = {}
    for k in ("A", "B"):
        pend = [r for r in sec if r[5][k] == "pend"]
        if pend:
            first = pend[0]
            top = max(pend, key=lambda r: r[3][k])
            low = next((r for r in sec if r[0] > top[0] and r[5][k] != "pend"), None)
            ride[k] = dict(psi_pick=first[1], beta_pick=first[3][k], beta_max=top[3][k],
                           beta_end=low[3][k] if low else None, psi_end=low[1] if low else None)
    return drops, locks, ride


# ═════════════ 레고·조립 ═════════════
PIN_UP = 3.0        # 들기 핀이 앞 바퀴 구멍에 들어가는 길이


def _back_make():
    return CM.layers([(wheel_plan(False), 0, T), (lift_pins(), T, 2 * T + PIN_UP)])


def _front_make():
    return CM.layers([(wheel_plan(True), 0, T)])


ARM_T = T - 1.2     # 팔 판 두께(두 바퀴 사이 7.8 칸에 앞뒤 0.6 씩 틈)


def _flip(g):
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def _arm_make(k):
    """뽑는 자세: 판이 바닥, 멈춤이 위. 왼팔은 멈춤 E 가 뒤로 가게 뒤집어 끼우므로 앞에서 본 모양을 좌우로 뒤집어 둔다"""
    f = _flip if k == "B" else (lambda g: g)
    return CM.layers([(f(arm_plan(k)), 0, ARM_T), (f(stop_of(k)), ARM_T, ARM_T + 0.6 + T - 0.3)])


PARTS = [
    dict(file=f"{NO}-back-wheel.stl", label="뒤 잠금 바퀴(a·b·c) + 들기 핀 3", count=1, make=_back_make, probe=None),
    dict(file=f"{NO}-front-wheel.stl", label="앞 잠금 바퀴(A·B·C)", count=1, make=_front_make, probe=None),
    dict(file=f"{NO}-arm-right.stl", label="오른팔(팔레트 A + 멈춤 D)", count=1, make=lambda: _arm_make("A"), probe=None),
    dict(file=f"{NO}-arm-left.stl", label="왼팔(팔레트 B + 멈춤 E)", count=1, make=lambda: _arm_make("B"), probe=None),
]

GUIDE = dict(
    principle=("세 다리 잠금 바퀴 두 개가 60° 엇갈려 한 축에 붙어 있고(앞에서 보면 여섯 갈래 별), 두 바퀴 사이에 들기 핀 셋이 있어요. "
               "두 추 팔은 두 바퀴 사이에 매달려 있어요. 오른팔의 멈춤 D 는 앞 바퀴 다리만, 왼팔의 멈춤 E 는 뒤 바퀴 다리만 막아요. "
               "진자가 오른팔을 밀어 D 를 비키면 바퀴가 반시계로 60° 툭 돌며 핀이 왼팔을 들어 올리고, 뒤 바퀴 다리가 E 에 걸려요. "
               "들렸던 팔은 진자에 얹혀 내려가며 제 무게로 진자를 밀어요. 바퀴가 둘이라 두 멈춤을 바퀴 위쪽 좌우에 똑같이 둘 수 있어요."),
    lego=[("frame11x15", 1, "세운 받침"), ("tbeam_dark", 1, "진자 축·쉼 핀 받침"), ("beam11", 1, "바퀴 축 가로 빔"),
          ("axle6", 2, "바퀴 축·진자 축"), ("axle5", 2, "두 팔 축"),
          ("bush", 6), ("pin", 5, "가로 빔 2·고무줄 걸이·발 2"), ("pin3", 3, "쉼 핀·박자 핀 2"), ("beam7", 1, "진자"), ("beam9", 2, "발"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번(홀수 번은 앞뒤로, 짝수 번은 옆으로 뚫린 구멍). 아랫변 2번·10번에 핀(검정)을 아래로 꽂아 9칸 빔(검정) 두 개를 앞뒤로 눕혀 발로 달아요(앞으로 여섯 칸, 뒤로 두 칸). 11칸 빔(자홍)을 틀 앞에 가로로 대고 1번·11번 구멍을 왼변·오른변 7번에 핀으로 꽂아요.",
        "6칸 축(빨강)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 가로 빔 6번 → 뒤 잠금 바퀴(들기 핀이 앞) 차례로 꽂아요. 두 팔을 끼운 뒤(3번) 앞 잠금 바퀴의 구멍 셋을 들기 핀 끝에 맞춰 축에 끼워요(다리가 뒤 바퀴 다리 사이에 오게, 갈고리는 반시계 쪽).",
        "T 빔(검정)을 기둥이 아래로 가게 틀 앞 윗변 5·6·7번에 대요. 5칸 축(연회색)을 뒤에서 틀 윗변 7번 → T 빔 가로대 오른끝 → 부시 → 오른팔(판이 뒤, 멈춤 D 가 앞으로 튀어나오게) → 부시 차례로 꽂아요. 왼팔은 윗변 5번에, 멈춤 E 가 뒤로 튀어나오게. 두 팔의 판은 두 바퀴 사이에 들어가요. T 빔 기둥 가운데 구멍에 3칸 핀(파랑)을 앞으로 꽂아 쉼 핀으로 쓰고, 두 팔 다리 아래 구멍에 3칸 핀을 앞으로 꽂아 박자 핀으로 써요.",
        "7칸 빔(하늘색) 1번 구멍에 6칸 축을 꿰어 T 빔 가로대 가운데 구멍에 앞에서 끝까지 꽂고(빔과 T 빔 사이 세 칸은 비워 둠), 축 앞 끝에 부시를 끼워 진자를 매달아요. 7칸 빔이 두 박자 핀 사이로 지나요. 7번 구멍에 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 시계 방향으로 3바퀴 감고(끈이 도르래 오른쪽에서 위로), 끝을 노랑 고무줄에 묶어 윗변 9번 구멍에 앞에서 꽂아 뒤로 나온 핀에 걸어요. 진자를 흔들어 앞 바퀴 다리는 D 에, 뒤 바퀴 다리는 E 에 번갈아 걸리는 것을 봐요.",
    ],
    ask=["앞 바퀴와 뒤 바퀴의 다리는 왜 60° 엇갈려 있을까요? 310(바퀴 하나)에서는 두 멈춤이 어디에 있었는지 견줘 봐요.",
         "진자가 한 번 오갈 때 바퀴는 몇 도 도나요? 다리는 모두 몇 개가 멈춤에 걸렸나요?"],
    note="뒤 바퀴는 원판을 바닥에 두고 들기 핀이 위로 서게, 앞 바퀴는 그대로 눕혀 뽑아요. 팔 판은 6.6 mm 로 얇게 해 두 바퀴 사이에 앞뒤 0.6 mm 틈이 남아요. 오른팔은 판을 바닥에 두면 멈춤 D 가, 왼팔도 판을 바닥에 두면 멈춤 E 가 위로 서요(왼팔은 뒤집어 끼우므로 좌우가 뒤집힌 모양으로 뽑아요).",
    common=["901"],
    simplify=[
              "틀 윗변 6번은 옆으로 뚫린 구멍이라 축을 앞뒤로 꽂을 수 없어요. 그래서 두 팔 축이 꿰어 붙드는 T 빔에 진자 축과 쉼 핀을 달고, 바퀴 축은 가로로 건 11칸 빔에 달았어요.","판화의 바퀴·핀은 아주 작아요. 다리 끝 반지름 34 mm, 핀 원 반지름 11 mm 로 키웠어요.",
              "판화의 플라이(공기 날개)는 넣지 않았어요. 바퀴가 풀릴 때 너무 빨리 돌지 않게 하는 것이라, 이 모형에서는 고무줄을 약하게 걸어 대신해요.",
              "책의 긴 팔은 진자 막대 아래쪽에 닿아요. 레고 진자는 짧아서 팔 위쪽(팔 축 16 mm 아래)의 박자 핀이 진자 막대 옆에 닿게 했어요.",
              "두 바퀴는 따로 뽑아, 앞 바퀴의 구멍 셋을 뒤 바퀴의 들기 핀 끝에 끼워 60° 엇갈림을 맞춰요(책은 한 몸).",
              "판화에 없는 쉼 핀을 더했고, 책의 태엽 대신 도르래에 감은 끈을 고무줄이 당겨요. 진자 흔들림은 ±8°(책 ±3.5°)."],
)


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래 모서리.
# 받침: 틀 윗변 5번·7번(앞뒤 구멍) = 두 팔 축. 그 축이 T 빔 가로대 양 끝도 꿰어 T 빔을 틀 앞에 붙든다
#   (가로대 가운데 구멍 = 진자 축 S, 기둥 가운데 구멍 = 쉼 핀). 바퀴 축 = 왼변·오른변 7번에 건 11칸 빔의 6번.
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y), 윗변 5번 = (32, 4, 112)
FOOT_N = (2, 10)                    # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 6 * STUD, FOOT_YC + 2 * STUD)  # 9칸 빔 끝 구멍 y −44 ~ 20 (핀이 앞에서 7번째 구멍) — 311 은 진자가 한 칸 더 앞이라 9칸 빔
FOOT_KEY = "beam9"
FOOT_Z = -4.0 - 4.0                 # 발 빔 가운데 z −8 (틀 아랫면 −4 바로 밑)
DESK = -12.0                        # 책상 = 발 빔 아랫면
Y_BB = (8.0, 16.0)                  # 뒤 부시(틀 뒤)
Y_PUL = (0.1, 7.9)                  # 901 큰 도르래(틀 안 빈칸)
Y_BM = (-8.0, 0.0)                  # T 빔·11칸 빔 층
KNOT_Z = 90.0                       # 끈과 고무줄 매듭 높이


def tbeam_plan():
    """앞에서 본 T 빔(가로대 윗변 5·6·7번 앞, 기둥이 아래로) — 그림 좌표"""
    x0, y0 = TB_XY
    g = unary_union([beam(3, x0 - STUD, y0)[0], beam(3, x0, y0 - 2 * STUD, 90)[0]])
    hs = [Point(x0 + dx, y0).buffer(2.4, 24) for dx in (-STUD, 0, STUD)] + [Point(x0, y0 - dy).buffer(2.4, 24) for dy in (STUD, 2 * STUD)]
    return g.difference(unary_union(hs))


def _front(m, cx, cz, y_back):
    """평면 모양(제 x, y, 두께 z 0~)을 앞에서 보이게 세움: 제 (u, v, w) → (cx + u, y_back − w, cz + v) (돌림, 거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (cx, y_back, cz)))


def pulley_at(phi):
    c, s_ = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    return _front(CM.pulley("big").transform(CM.mat([[c, -s_, 0], [s_, c, 0], [0, 0, 1]])), O[0], O[1], Y_PUL[1])


def _beam_solid(p0, p1, hole):
    """곧은 빔(끝 구멍 p0·p1, 두 점은 한 축으로만 다름), 구멍 축 hole('y'|'z')"""
    import solids as SD
    p0, p1 = [float(v) for v in p0], [float(v) for v in p1]
    k = [i for i in range(3) if abs(p0[i] - p1[i]) > 1e-9][0]
    h = "xyz".index(hole)
    lo, hi = list(p0), list(p0)
    for i in range(3):
        if i == k:
            lo[i], hi[i] = min(p0[k], p1[k]) - 3.6, max(p0[k], p1[k]) + 3.6
        elif i == h:
            lo[i], hi[i] = p0[i] - 4.0, p0[i] + 4.0
        else:
            lo[i], hi[i] = p0[i] - 3.6, p0[i] + 3.6
    m = SD.box(lo, hi)
    n = int(round(abs(p1[k] - p0[k]) / STUD)) + 1
    for j in range(n):
        c = list(p0)
        c[k] = min(p0[k], p1[k]) + STUD * j
        a, b = list(c), list(c)
        a[h], b[h] = c[h] - 5, c[h] + 5
        m = m - SD.cylinder(a, b, 2.45, 24)
    return m


def _tbeam_solid():
    """T 빔: 가로대(윗변 5·6·7번 앞), 기둥이 아래로(구멍 z 104·96), 구멍 축 y"""
    import solids as SD
    x0, z0 = TB_XY
    y0, y1 = Y_BM
    m = SD.box((x0 - STUD - 3.6, y0, z0 - 3.6), (x0 + STUD + 3.6, y1, z0 + 3.6)) + SD.box((x0 - 3.6, y0, z0 - 2 * STUD - 3.6), (x0 + 3.6, y1, z0))
    for x, z in ((x0 - STUD, z0), (x0, z0), (x0 + STUD, z0), (x0, z0 - STUD), (x0, z0 - 2 * STUD)):
        m = m - SD.cylinder((x, y0 - 1, z), (x, y1 + 1, z), 2.45, 24)
    return m


def _axle_y(x, z, y0, y1, deg=0.0):
    """y 방향 십자 축(팔 4.8 × 1.8, 바깥 r 2.4 로 깎음) — 출력 부품 십자 구멍(4.9 × 1.9)에 맞춰 deg 만큼 돌림"""
    import solids as SD
    lo, hi = min(y0, y1), max(y0, y1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, hi - lo)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, hi - lo))
    cr = cr ^ SD.cylinder((0, 0, 0), (0, 0, hi - lo), 2.4, 32)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return cr.transform([[c, -s, 0, x], [0, 0, -1, hi], [s, c, 0, z]])


def _pend_solid(psi, y_mid):
    """7칸 빔 진자(1번 구멍 = S, ψ 만큼 기움)"""
    c, s = math.cos(math.radians(psi)), math.sin(math.radians(psi))
    m7 = _beam_solid((0, y_mid, 0), (0, y_mid, -6 * STUD), "y")
    return m7.transform([[c, 0, -s, S[0]], [0, 1, 0, 0], [s, 0, c, S[1]]])


def stand_solids():
    """받침(틀·T 빔·11칸 빔·핀·발) 입체"""
    import solids as SD
    out = [("틀", SD.frame(FRAME)), ("T 빔", _tbeam_solid()),
           ("11칸 빔", _beam_solid((0, -4, O[1]), (80, -4, O[1]), "y")),
           ("고무줄 핀", SD.cylinder((BAND_PIN[0], 0, BAND_PIN[1]), (BAND_PIN[0], 16, BAND_PIN[1]), 2.4))]
    for x in (0.0, 80.0):
        out.append((f"가로 빔 핀 x{x:.0f}", SD.cylinder((x, 8, O[1]), (x, -8, O[1]), 2.4)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 9칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
    return out


def stand_inserts():
    side = "왼변"
    return [("가로 빔 1번 핀", ("왼변", BEAM_ROW), "y"), ("가로 빔 11번 핀", ("오른변", BEAM_ROW), "y"),
            ("고무줄 핀", ("윗변", BAND_N), "y"),
            ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _overlap_rows(poses, solids_at):
    bad, worst, n = [], 0.0, 0
    for k, pose in enumerate(poses):
        sol = solids_at(*pose)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v = (sol[i][1] ^ sol[j][1]).volume()
                n += 1
                worst = max(worst, v)
                if v > 0.5:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]}(자세 {k + 1}) {v:.2f}")
    return ("레고·출력 부품끼리 겹치지 않음(여러 자세, 입체)", not bad,
            "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)")


def feet_row(front):
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    return ("발: 9칸 빔 둘이 앞뒤로 받쳐 서 있음(앞 끝 ~ 가장 앞 부품)", f0 <= front + 4.0 and f1 >= 12.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD
            and FOOT_X[0] - 3.6 <= S[0] <= FOOT_X[1] + 3.6,
            f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 가장 앞 부품 {front:.0f}), 두 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}(진자 x {S[0]:.0f})")


def _stand(f, num=True):
    """11×15 틀(뒤, 흐리게) + 발 + T 빔 + 11칸 빔"""
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, DESK + STUD), FOOT_KEY, 0.35, 0.9, dash="4 2")
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    if num:
        hole_numbers(f, top, dy=6.2)
        hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    g, _ = beam(11, 0, O[1])
    f.lego(g, "beam11", 0.45, 0.8)
    f.lego(tbeam_plan(), "tbeam_dark", 0.55, 0.9)
Y_PR = (-8.0, -8.0 - T)             # 뒤 잠금 바퀴(출력) — 들기 핀은 그 앞 T + PIN_UP
Y_FW = (-8.0 - 2 * T, -8.0 - 3 * T)  # 앞 잠금 바퀴(출력) −23.6 ~ −31.4
Y_ARM = (-16.4, -16.4 - ARM_T)      # 두 팔의 판(두 바퀴 사이, 앞뒤 0.6 틈)
Y_BR = (-8.0, -16.0)                # 팔 축 뒤 부시(T 빔과 팔 사이)
Y_BAF = (-24.0, -32.0)              # 팔 축 앞 부시
Y_B7 = (-32.0, -40.0)               # 7칸 빔(진자)
Y_BF = (-40.0, -48.0)               # 진자 축 앞 부시
AXW_Y = (16.0, -32.0)               # 바퀴 축(6칸): 뒤 부시 ~ 앞 바퀴 앞면(0.6 나옴)
AXA_Y = (8.0, -32.0)                # 팔 축(5칸): 틀 뒷면 ~ 앞 부시
AXS_Y = (0.0, -48.0)                # 진자 축(6칸): T 빔 뒷면 ~ 앞 부시
STOP_T = 0.6 + T - 0.3              # 멈춤 두께 8.1


def show_pose():
    """그림·겹침 검사 자세: 진자가 가운데(ψ 0)를 지날 때(두 번째 주기 시작) — (ψ, φ, β)"""
    rows, _, _ = simulate()
    r = min(rows, key=lambda q: abs(q[0] - 2.0))
    return r[1], r[2], dict(r[3])


def back_wheel_at(phi):
    """뒤 잠금 바퀴: 원판이 뒤, 들기 핀이 앞(뽑은 STL 그대로 — 위가 앞)"""
    return _front(CM.layers([(rot(wheel_plan(False), phi, 0, 0), 0, T), (rot(lift_pins(), phi, 0, 0), T, 2 * T + PIN_UP)]), O[0], O[1], Y_PR[0])


def front_wheel_at(phi):
    return _front(CM.layers([(rot(wheel_plan(True), phi, 0, 0), 0, T)]), O[0], O[1], Y_FW[0])


def arm_at(k, beta):
    """끼운 자세: 오른팔 = 판이 뒤·멈춤 D 가 앞(STL 그대로), 왼팔 = 멈춤 E 가 뒤·판이 앞(STL 을 뒤집은 것)"""
    a = ARM_S[k] * beta
    plate, stop = arm_world(k, beta, arm_plan(k)), arm_world(k, beta, stop_of(k))
    if k == "A":
        return _front(CM.layers([(plate, 0, ARM_T), (stop, ARM_T, ARM_T + STOP_T)]), 0.0, 0.0, Y_ARM[0])
    return _front(CM.layers([(stop, 0, STOP_T), (plate, STOP_T, STOP_T + ARM_T)]), 0.0, 0.0, Y_ARM[0] + STOP_T)


def fork_xz(k, beta):
    q = rot(Point(*arm_parts(k)[4]), ARM_S[k] * beta, *ARM_C[k])
    return q.x, q.y


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("왼팔 축(5칸 축)", ("윗변", 5), "y"), ("오른팔 축(5칸 축)", ("윗변", 7), "y")] + stand_inserts()


def solids_at(psi, phi, betas):
    import solids as SD
    out = stand_solids() + [
        ("바퀴 축", _axle_y(*O, *AXW_Y, deg=phi)),
        ("바퀴 축 뒤 부시", SD.tube((O[0], Y_BB[0], O[1]), (O[0], Y_BB[1], O[1]), 3.6)),
        ("901 큰 도르래", pulley_at(phi)), ("뒤 잠금 바퀴", back_wheel_at(phi)), ("앞 잠금 바퀴", front_wheel_at(phi)),
        ("쉼 3칸 핀", SD.cylinder((REST[0], 0, REST[1]), (REST[0], -24, REST[1]), 2.4)),
        ("진자 축", _axle_y(*S, *AXS_Y)),
        ("진자 축 앞 부시", SD.tube((S[0], Y_BF[0], S[1]), (S[0], Y_BF[1], S[1]), 3.6)),
        ("7칸 빔(진자)", _pend_solid(psi, sum(Y_B7) / 2))]
    for k in ("A", "B"):
        cx, cz = ARM_C[k]
        out += [(f"{k} 팔 축", _axle_y(cx, cz, *AXA_Y)),
                (f"{k} 팔 축 뒤 부시", SD.tube((cx, Y_BR[0], cz), (cx, Y_BR[1], cz), 3.6)),
                (f"{k} 팔 축 앞 부시", SD.tube((cx, Y_BAF[0], cz), (cx, Y_BAF[1], cz), 3.6)),
                (f"{k} 팔", arm_at(k, betas[k]))]
        fx, fz = fork_xz(k, betas[k])
        out.append((f"{k} 박자 3칸 핀", SD.cylinder((fx, -16.0, fz), (fx, -40.0, fz), 2.4)))
    return out


def stand_rows():
    rows, _, _ = simulate()
    sec = [r for r in rows if r[0] >= 2.0]
    poses = [show_pose()] + [(r[1], r[2], dict(r[3])) for r in (max(sec, key=lambda q: q[1]), min(sec, key=lambda q: q[1]),
                                                                    max(sec, key=lambda q: q[3]["A"]), max(sec, key=lambda q: q[3]["B"]))]
    return [
        FRAME.check_row(inserts()),
        _overlap_rows(poses, solids_at),
        ("바퀴 축 6칸 48 = 뒤 부시 + 도르래(틀 안) + 가로 빔 + 뒤 바퀴 + 팔 층 + 앞 바퀴", abs(AXW_Y[0] - AXW_Y[1] - 6 * STUD) < 1e-9 and Y_FW[1] - 1.0 <= AXW_Y[1] <= Y_FW[1],
         f"축 y {AXW_Y[0]:.0f} ~ {AXW_Y[1]:.0f}, 앞 바퀴 앞면 {Y_FW[1]:.1f}"),
        ("팔 축 5칸 40 = 틀 + T 빔 + 부시 + 팔 판 + 앞 부시(팔을 앞뒤에서 잡음)", abs(AXA_Y[0] - AXA_Y[1] - 5 * STUD) < 1e-9 and AXA_Y[1] == Y_BAF[1]
         and Y_BR[1] >= Y_ARM[0] and Y_ARM[1] >= Y_BAF[0], f"축 y {AXA_Y[0]:.0f} ~ {AXA_Y[1]:.0f}, 팔 판 y {Y_ARM[0]:.1f} ~ {Y_ARM[1]:.1f}"),
        ("진자 축 6칸 48 = T 빔 + 빈칸 셋(팔·앞 바퀴 자리) + 7칸 빔 + 앞 부시", abs(AXS_Y[0] - AXS_Y[1] - 6 * STUD) < 1e-9 and AXS_Y[0] == Y_BM[1] and AXS_Y[1] == Y_BF[1],
         f"축 y {AXS_Y[0]:.0f} ~ {AXS_Y[1]:.0f}"),
        feet_row(min(Y_BF)),
    ]



# ═════════════ 그림 ═════════════
def _scene(f, row, title):
    t, psi, phi, betas, _, _ = row
    _stand(f)
    ox, oy = O
    f.path(Point(ox, oy).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    bx, by = BAND_PIN
    f.polyline([(ox + 14.3, oy), (ox + 14.3, KNOT_Z), (bx, by)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(ox + 14.3, KNOT_Z), (bx, by - 2)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(bx, by)
    f.printed(wheel_world(phi, wheel_plan(False)), 0.45, "hp", sw=0.9, dash="3 2")
    f.printed(arm_world("B", betas["B"], stop_of("B")), 0.8, "hp", dash="3 2")
    f.printed(wheel_world(phi, lift_pins()), 1.0, "hp")
    for k in ("A", "B"):
        f.printed(arm_world(k, betas[k], arm_plan(k)), 0.5, "hp2", sw=1.0)
    f.printed(wheel_world(phi, wheel_plan(True)), 0.85)
    f.printed(arm_world("A", betas["A"], stop_of("A")), 1.0, "hp2")
    f.axle(ox, oy, phi, key="axle6")
    f.pin(*REST, "pin3")
    g, _ = beam(7, 0, 0, -90)
    f.lego(mv(rot(g, psi, 0, 0), *S), "beam7", 0.75, 0.9)
    for k in ("A", "B"):
        pc = rot(Point(*arm_parts(k)[4]), ARM_S[k] * betas[k], *ARM_C[k])
        f.pin(pc.x, pc.y, "pin3")
        f.axle(*ARM_C[k], 0, key="axle5")
    bob = pol(PEND_L, -90 + psi, S)
    f.line(bob[0], bob[1], bob[0], bob[1] - 8, "dim")
    f.path(box(bob[0] - 9, bob[1] - 40, bob[0] + 9, bob[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.6)
    f.text(bob[0], bob[1] - 26, "50 g", "n")
    f.axle(*S, psi, key="axle6")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 22, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ph0 = sec[0][2]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::4])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    bmax = max(max(r[3].values()) for r in sec)
    for k, col in (("A", C["red"]), ("B", C["blue"])):
        pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 6 - r[3][k] / bmax * h * 0.45:.1f}" for r in sec[::3])
        f.raw(f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="1.3" stroke-dasharray="4 2"/>')
    sy = (h - 16) / (STEP + 8)
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + 8 + (r[2] - ph0 + 4) * sy * 0.5:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 바퀴가 반시계로 나아간 각(한 번 오갈 때 {STEP:.0f}°)  "
           f"빨강·파랑 점선: 오른팔·왼팔이 들린 각(최대 {bmax:.1f}°)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, locks, ride = events()
    rows, _, _ = simulate()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 잠금 바퀴 둘(앞·뒤) + 오른팔(A·D) + 왼팔(B·E) — 1개씩 뽑기", "h", "start", px=True)
    for front, cx in ((False, 95), (True, 255)):
        f.at(cx, 175, 1.9)
        f.printed(wheel_plan(front), 1.0, "hp" if front else "hp2")
        if not front:
            f.printed(lift_pins(), 1.0, "hp")
        cross_mark(f, 0, 0)
        f.text(cx, 175 - 1.9 * 40 - 8, "뒤 바퀴(a·b·c) + 들기 핀" if not front else "앞 바퀴(A·B·C)", "s", px=True)
    f.at(95, 175, 1.9)
    f.dimension(-RL, -RL - 8, RL, -RL - 8, f"다리 끝 지름 {2 * RL:.0f}", (0, -8))
    f.at(255, 175, 1.9)
    f.text(255, 175 + 1.9 * 34 + 30, "구멍 셋에 들기 핀 끝이 들어가요", "s", px=True)
    for k, px in (("B", 360), ("A", 520)):
        g = arm_plan(k)
        lay, pal, lock, face, pin = arm_parts(k)
        st = stop_of(k)
        x0, y0, x1, y1 = g.union(st).bounds
        sc = 2.4
        f.at(px - sc * x0, 70 + sc * y1, sc)
        f.printed(g, 0.8, "hp2" if k == "A" else "hp")
        f.printed(st, 1.0, "hp", sw=1.4)
        f.polyline(list(lock.coords), C["red"], 2.6)
        f.polyline(list(face.coords), C["blue"], 2.6)
        round_mark(f, *ARM_C[k])
        round_mark(f, *pin)
        X, Y = f.xy((x0 + x1) / 2, y1)
        f.text(X, Y - 10, "오른팔(A·D)" if k == "A" else "왼팔(B·E)", "t", px=True)
        sx, sy_ = st.centroid.coords[0]
        px_, py_ = pal.centroid.coords[0]
        if k == "A":
            f.label(sx, sy_, sx + 2, sy_ - 12, "멈춤 D(앞 층)", "start", "s")
            f.label(px_, py_, px_ + 2, py_ - 10, "팔레트 A", "start", "s")
        else:
            f.label(sx, sy_, sx - 2, sy_ - 12, "멈춤 E(뒤 층)", "end", "s")
            f.label(px_, py_, px_ - 2, py_ - 10, "팔레트 B", "end", "s")
    lockrow = next(r for r in rows if r[0] >= 2.0 and r[4] == "A" and r[5]["A"] != "pend")
    nub = min(nub_corner(lockrow[2], True), key=lambda q: math.dist(q, pol(RL, TH_D, O)))
    win = box(nub[0] - 8, nub[1] - 8, nub[0] + 8, nub[1] + 8)
    f.at(770 - 7 * nub[0], 175 + 7 * nub[1], 7.0)
    f.path(win, "#f8fafc", "#cbd5e1", 1.0)
    f.printed(wheel_world(lockrow[2], wheel_plan(True)).intersection(win), 0.9)
    f.printed(arm_world("A", lockrow[3]["A"], stop_of("A")).intersection(win), 1.0, "hp2")
    ln = rot(arm_parts("A")[2], lockrow[3]["A"], *CA).intersection(win)
    if not ln.is_empty:
        f.polyline(list(ln.coords), C["red"], 2.8)
    f.text(770, 175 - 7 * 8 - 10, "확대: 앞 바퀴 다리가 D 에 걸림", "s", px=True)
    f.text(770, 175 + 7 * 8 + 18, "D 아랫면(빨강) = 팔 축 중심 원호", "s", px=True)
    notes(f, 405, [
        f"앞 바퀴와 뒤 바퀴는 60° 엇갈려 있어요. 멈춤 D(오른팔)는 앞 바퀴 다리만, 멈춤 E(왼팔)는 뒤 바퀴 다리만 막아요. 두 멈춤은 바퀴 위쪽 {TH_D:.0f}°·{TH_E:.0f}° 에 거울처럼 놓여요.",
        f"들기 핀(파랑 면): 바퀴가 돌면 핀이 팔레트를 밀어 팔을 {BL:.1f}° 쯤 바깥으로 들어요. 그 순간 다리 끝이 멈춤에 닿아 바퀴가 서요.",
        f"멈춤의 닿는 면(빨강)은 팔 축을 중심으로 한 원호라, 진자가 팔을 더 들어도 바퀴는 꼼짝 않다가 {DU:.1f}° 더 들리면 풀려요.",
        "두 팔의 판은 두 바퀴 사이 층에 있어요. D 는 앞 바퀴 층으로, E 는 뒤 바퀴 층으로 튀어나와요.",
    ], x=20)
    _chart(f, 20, 530, 840, 110)
    f.h = 680
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    sec = [r for r in rows if r[0] >= 2.0]
    r1 = min((r for r in sec if r[5]["A"] == "pend" and r[1] > 0), key=lambda r: abs(r[1] - (AMP - 1.0)))
    r2 = min((r for r in sec if r[5]["A"] == "pend" and r[1] > 0 and r[0] > 2.5), key=lambda r: abs(r[1] - 2.0))
    f = Fig(880, 940)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(뒤 바퀴·E 는 점선, 두 팔의 판은 반투명)", "h", "start", px=True)
    f.at(85, 390, 2.45)
    _scene(f, r1, "진자가 오른팔을 들어 D 가 풀림 → 뒤 바퀴가 E 에 걸림")
    hole_tag(f, 32, 112, "5번", dx=-7, dy=13)
    hole_tag(f, 48, 112, "7번", dx=8, dy=13)
    hole_tag(f, 80, 48, "7번", dx=9, dy=-9)
    f.at(510, 390, 2.45)
    _scene(f, r2, "돌아올 때: 오른팔이 진자에 얹혀 내려가며 진자를 밂")
    f.label(*REST, 70, 132, "쉼 핀(T 빔 기둥)", "start")
    f.label(*BAND_PIN, 30, 132, "고무줄 걸이(윗변 9번)", "end")
    y = notes(f, 480, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → T 빔·가로 빔 → 뒤 바퀴·멈춤 E → 들기 핀·두 팔의 판·팔레트 → 앞 바퀴·멈춤 D → 진자(7칸 빔). 틀 밑에 발(9칸 빔 둘).",
        "바퀴 축 = 가로 빔 6번(왼변·오른변 7번 높이), 진자 축 = T 빔 가로대 가운데, 오른팔 축 = 윗변 7번, 왼팔 축 = 윗변 5번(두 축이 T 빔도 붙듦). 쉼 핀 = T 빔 기둥 가운데(3칸 핀).",
        "진자가 한 번 흔들릴 때 바퀴가 반시계로 60°씩: 드롭 " + ", ".join(f"{d['drop']:.1f}°" for d in drops) + ".",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "뒤 잠금 바퀴", "1개", wheel_plan(False)), ("print", "앞 잠금 바퀴", "1개", wheel_plan(True)),
             ("print", "오른팔", "1개", arm_plan("A")), ("print", "왼팔", "1개", arm_plan("B")),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    drops, locks, ride = events()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    per = abs(sec[-1][2] - sec[0][2])
    whos = [d["who"] for d in drops]
    lifted = [(d["who"], d["b"][d["who"]] - d["b0"][d["who"]], d["b"][d["who"]]) for d in drops]
    wf, wbk, lp = wheel_base(True), wheel_base(False), lift_pins()
    ovD, ovE, ov3, pend_ov, rest_ov, aa, sax = 0.0, 0.0, 0.0, 0.0, 0.0, 9e9, 9e9
    s_axle = Point(*S).buffer(2.45, 32)
    for r in sec[::4]:
        WF, WB, W3 = wheel_world(r[2], wf), wheel_world(r[2], wbk), wheel_world(r[2], lp)
        ovD = max(ovD, arm_world("A", r[3]["A"], stop_of("A")).intersection(WF).area)
        ovE = max(ovE, arm_world("B", r[3]["B"], stop_of("B")).intersection(WB).area)
        for k in ("A", "B"):
            a3 = arm_world(k, r[3][k], arm_parts(k)[0]["L3"])
            ov3 = max(ov3, a3.intersection(W3).area)
            rest_ov = max(rest_ov, a3.intersection(Point(*REST).buffer(PIN_R, 32)).area)
            sax = min(sax, a3.distance(s_axle))
            pc = rot(Point(*arm_parts(k)[4]).buffer(PIN_R, 32), ARM_S[k] * r[3][k], *ARM_C[k])
            pend_ov = max(pend_ov, pc.intersection(rot(rod0(), r[1], *S)).area)
        aa = min(aa, arm_world("A", r[3]["A"], arm_parts("A")[0]["L3"]).distance(arm_world("B", r[3]["B"], arm_parts("B")[0]["L3"])))
    free, restd = 9e9, 9e9
    for r in sec[::3]:
        if any(0 <= r[0] - d["t"] < 0.05 for d in drops):
            continue
        WF, WB, W3 = wheel_world(r[2], wf), wheel_world(r[2], wbk), wheel_world(r[2], lp)
        for k in ("A", "B"):
            dd = min(arm_world(k, r[3][k], stop_of(k)).distance(WF if k == "A" else WB),
                     arm_world(k, r[3][k], arm_parts(k)[0]["L3"]).distance(W3))
            if r[5][k] == "pend" and r[4] != k:
                free = min(free, dd)
            if r[3][k] < 0.01 and r[4] != k:
                restd = min(restd, dd)
    leg_w = min(p.length / 2 for p in polys(wf.intersection(Point(0, 0).buffer(RL - 2.0, 360).exterior.buffer(0.05))) if p.length < 40)
    pa, pb = arm_plan("A"), arm_plan("B")
    com = {k: arm_plan(k).union(stop_of(k)).centroid.x - ARM_C[k][0] for k in ("A", "B")}
    rA, rB = ride.get("A", {}), ride.get("B", {})
    # 두 바퀴 다리 엇갈림(앞에서 보면 여섯 갈래)
    offs = sorted(((LEG_B - LEG_F) % STEP, STEP - (LEG_B - LEG_F) % STEP))
    sym = abs((TH_D + TH_E) - 180.0)
    out = [
        ("한 번 오갈 때 바퀴가 120°(앞·뒤 다리 하나씩)", abs(per - STEP) < 0.05, f"{per:.3f}°"),
        ("한 번 흔들 때마다 60°, 앞 바퀴는 D·뒤 바퀴는 E 에 번갈아", len(drops) == 2 and set(whos) == {"A", "B"} and all(abs(d["drop"] - HALF) < 6.0 for d in drops),
         " · ".join(f"{d['drop']:.2f}° → {'앞 바퀴가 D' if d['who'] == 'A' else '뒤 바퀴가 E'} 에 걸림(ψ {d['psi']:+.2f}°)" for d in drops)),
        ("두 바퀴 다리가 60° 엇갈림, 두 멈춤이 좌우 거울 자리", abs(offs[0] - 60) < 1e-6 and sym < 1e-6, f"엇갈림 {offs[0]:.0f}°, 멈춤 {TH_D:.0f}° · {TH_E:.0f}°"),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("들기 핀이 팔을 들어 올림(드롭 때)", all(dl > 1.0 for _, dl, _ in lifted),
         " · ".join(f"{'오른' if k == 'A' else '왼'}팔 {dl:.2f}° 들림 → {b:.2f}°" for k, dl, b in lifted)),
        ("정지: 걸린 동안 바퀴가 꼼짝 않음(풀리기 직전 0.02 빼고)", all(l["spread"] < 0.02 for l in locks),
         " · ".join(f"{'D' if l['who'] == 'A' else 'E'} {l['spread']:.4f}°(풀릴 때 모서리에서 {l['edge']:.3f}°)" for l in locks)),
        ("진자가 걸린 팔을 더 들어 풂", bool(rA) and bool(rB) and rA["beta_max"] > BL + DU - 0.5 and rB["beta_max"] > BL + DU - 0.5,
         f"오른팔: ψ {rA.get('psi_pick', 0):+.2f}° 에 {rA.get('beta_pick', 0):.2f}° 로 집어 최대 {rA.get('beta_max', 0):.2f}° · 왼팔: 최대 {rB.get('beta_max', 0):.2f}°"),
        ("돌아올 때 팔이 진자에 얹혀 쉼 핀까지 내려감(무게 충격)", bool(rA) and (rA.get("beta_end") or 9) < 0.05 and (rB.get("beta_end") or 9) < 0.05,
         f"오른팔 {rA.get('beta_max', 0):.2f}° → {rA.get('beta_end') or 9:.2f}° · 왼팔 → {rB.get('beta_end') or 9:.2f}°"),
        ("진자가 푸는 각보다 넉넉히 흔들림", all(AMP - abs(d["psi"]) >= 1.5 for d in drops), f"±{AMP:.0f}°, 풀림 ψ " + " · ".join(f"{d['psi']:+.2f}°" for d in drops)),
        ("앞 바퀴 × D, 뒤 바퀴 × E, 들기 핀 × 판 겹침", ovD < 1e-3 and ovE < 1e-3 and ov3 < 1e-3, f"{ovD:.5f} / {ovE:.5f} / {ov3:.5f} mm²"),
        ("진자 × 박자 핀, 판 × 쉼 핀 겹침", pend_ov < 1e-3 and rest_ov < 1e-3, f"{pend_ov:.5f} / {rest_ov:.5f} mm²"),
        ("들린 팔 ~ 바퀴(진자에 얹혀 있는 동안)", free >= 0.3, f"{free:.2f} mm"),
        ("쉬는 팔 ~ 바퀴", restd >= 0.3, f"{restd:.2f} mm"),
        ("두 팔 사이, 팔 ~ 진자 축", aa >= 1.0 and sax >= 0.5, f"{aa:.2f} / {sax:.2f} mm"),
        ("무게 중심이 축 바깥(팔이 쉼 핀으로 눌림)", com["A"] > 3 and com["B"] < -3, f"오른팔 {com['A']:+.1f} mm, 왼팔 {com['B']:+.1f} mm"),
        ("다리 굵기(끝 2 mm 안쪽)", leg_w >= 2.0, f"{leg_w:.2f} mm"),
        ("들기 핀 굵기·길이(앞 바퀴 구멍에 3 mm)", 2 * LP_R >= 4.5 and T + PIN_UP <= 2.4 * 2 * LP_R, f"지름 {2 * LP_R:.0f}, 길이 {T + PIN_UP:.1f} mm"),
        ("팔 판 ~ 두 바퀴 면 틈(앞뒤)", (T - ARM_T) / 2 >= 0.5, f"{(T - ARM_T) / 2:.1f} mm 씩(판 두께 {ARM_T:.1f})"),
        ("살 두께: 팔 판(2 mm 보다 얇은 곳)", thin_area(pa) < 1.0 and thin_area(pb) < 1.0, f"{thin_area(pa):.2f} / {thin_area(pb):.2f} mm²"),
        ("살 두께: 팔 구멍 둘레", min_wall(pa) >= 2.0 and min_wall(pb) >= 2.0, f"{min_wall(pa):.2f} / {min_wall(pb):.2f} mm"),
        ("살 두께: 멈춤(2 mm 보다 얇은 곳)", thin_area(stop_of("A")) < 0.5 and thin_area(stop_of("B")) < 0.5, f"{thin_area(stop_of('A')):.2f} / {thin_area(stop_of('B')):.2f} mm²"),
        ("살 두께: 앞 바퀴 구멍 둘레", min_wall(wheel_plan(True)) >= 2.0, f"{min_wall(wheel_plan(True)):.2f} mm"),
        ("바퀴 아래 ~ 책상(발 빔 아랫면)", O[1] - RL - NUB_H - DESK >= 3.0, f"{O[1] - RL - NUB_H - DESK:.1f} mm"),
    ]
    return stand_rows() + out
