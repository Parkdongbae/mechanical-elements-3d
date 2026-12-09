# 312 블록섬 중력 탈진기 — 한 축에 큰 바퀴(이 12)와 작은 바퀴(이 12)를 붙이고, 팔레트 들기는 작은 바퀴가, 멈춤은 큰 바퀴의 이가
# 두 팔의 멈치 A(왼쪽)·B(오른쪽)에 걸려서 한다. 두 팔 위쪽의 포크 핀 E·F 가 진자 막대를 양쪽에서 감싼다.
# 진자가 오른쪽으로 가며 F 를 밀면 오른팔이 바깥으로 젖혀져 멈치 B 가 큰 바퀴 이를 놓는다. 바퀴가 15° 툭 돌며 작은 바퀴 이가
# 왼팔의 손가락을 밀어 들고, 큰 바퀴의 다른 이가 멈치 A 에 걸린다. 오른팔은 진자를 따라 내려오며 진자에 힘을 준다.
# 310(세 다리)과 같은 「들기·멈춤을 따로」 방식이지만, 멈춤이 이가 많은 큰 바퀴 테에서 일어나 한 번에 반 칸(15°)만 돈다.
# 설계표: docs/mm507-sheets/312.md
# 층(틀 앞면에서 앞으로): 틀(도르래) → 기둥 → 큰 바퀴(멈치 A·B 도 이 층) → 작은 바퀴·두 팔의 판·손가락 → 진자(7칸 빔).
# 받침: 11×15 틀을 세움. 두 팔 축 = 윗변 5번·7번(앞뒤 구멍). 틀 구멍(Studio 자료 39790)은 네 변 홀수 번만 틀 면에 수직이라
#   전의 가운데 15칸 빔 기둥(아랫변 6번 핀·윗변 6번 진자 축)과 윗변 2번(고무줄 핀)을 쓸 수 없다(309·310 과 같은 방법으로 고침):
#   T 빔(가로대 양 끝을 두 팔 축이 꿰어 틀 앞에 붙듦)의 가로대 가운데 구멍 = 진자 축, 기둥 가운데 구멍 = 쉼 핀,
#   11칸 빔(왼변·오른변 7번 핀)의 6번 구멍 = 바퀴 축. 축 자리는 전과 똑같다. 고무줄 핀은 윗변 3번,
#   발은 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 두 개를 앞뒤로 눕혀 단다.
# 두 팔은 판을 바닥에 두고 뽑아 판이 앞으로 오게 끼우므로(멈치가 뒤) 뽑을 때와 앞뒤가 뒤집힌다 — STL 은 앞에서 본 모양을 좌우로 뒤집어 만든다.
import math
from functools import lru_cache

import shapely
from shapely import affinity

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 312
NAME = "블록섬 중력 탈진기"

O = (40.0, 48.0)
S = (40.0, 112.0)
CB, CA = (32.0, 112.0), (48.0, 112.0)    # 왼팔(멈치 A·포크 핀 E) 축, 오른팔(멈치 B·포크 핀 F) 축
REST = (40.0, 104.0)        # 쉼 핀 = T 빔 기둥 가운데 구멍
TB_XY = S                   # T 빔 가로대 가운데(= 진자 축 S, 윗변 6번 앞) — 가로대 양 끝을 두 팔 축이 꿴다
BAND_PIN, BAND_N = (16.0, 112.0), 3      # 고무줄 핀 = 윗변 3번(앞뒤 구멍)
BEAM_ROW = 7                # 11칸 빔을 거는 왼변·오른변 구멍(6번 구멍 = 바퀴 축 O)
PIN_R = 2.4
NL = 12
STEP = 360.0 / NL           # 30°(큰 바퀴·작은 바퀴 모두 이 12)
HALF = STEP / 2             # 15°
RL, HT_B = 36.0, 9.0        # 큰 바퀴 이끝 반지름, 이 높이
TIP_R = 1.2                 # 이끝 둥글기
B_OFF = 14.0                # 큰 바퀴 이 등면 뿌리 뒤짐각
NUB_R = TIP_R
RP, LP_R, LP_H = 12.0, 1.5, 7.0     # 작은 바퀴: 이끝 반지름, 이끝 둥글기, 두께
RS_ROOT = 8.2               # 작은 바퀴 뿌리 반지름
TH_R, TH_L = 10.0, 145.0    # 멈치 B(오른쪽)·A(왼쪽) 자리 — 차이 135° = 4.5 칸
LEG0 = TH_R                 # φ = 0(B 잠김) 때 큰 바퀴 이 0 의 각
PIN0 = 0.0                  # 그때 작은 바퀴 이 0 의 각(오른팔 손가락을 받침 — 팔이 움직이는 쪽과 같은 반지름 방향)
SIG_L = 165.0               # φ = −15(A 잠김) 때 왼팔 손가락을 받치는 작은 바퀴 이의 각
BL = 1.0                    # 작은 바퀴가 팔을 드는 각(책 0.5°)
FR = 1.5                    # 손가락(둥근 혹) 반지름
DU = 2.5                    # 진자가 더 들어야 풀리는 각
STOP_W, STOP_EXT = 4.0, 4.0  # 멈춤 두께, 바깥쪽으로 더 뻗은 각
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


# ═════════════ 바퀴(가운데 원점) — 시계 방향으로 돎 ═════════════
def _tooth(th, r_tip, r_root, tip_r, back, front=1.0):
    """이 하나: 이끝 둥근 혹(중심 r_tip − tip_r, 각 th) + 앞면 뿌리(th + front) + 등면 뿌리(th + back) — 이끝이 시계 방향으로 앞섬"""
    q = pol(r_tip - tip_r, th)
    return unary_union([Point(*q).buffer(tip_r, 32), Polygon([q, pol(r_root - 1.0, th + front), pol(r_root - 1.0, th + back)])]).convex_hull


@lru_cache(None)
def wheel_base():
    """큰 바퀴(멈춤 바퀴): 원판 + 뾰족한 이 12(φ = 0: 이 0 이 LEG0)"""
    g = [Point(0, 0).buffer(RL - HT_B, 180)] + [_tooth(LEG0 - STEP * k, RL, RL - HT_B, TIP_R, B_OFF) for k in range(NL)]
    return unary_union(g)


@lru_cache(None)
def lift_pins():
    """작은 바퀴(들기 바퀴): 이 12, 큰 바퀴 앞면에 붙어 함께 뽑음"""
    g = [Point(0, 0).buffer(RS_ROOT, 120)] + [_tooth(PIN0 - STEP * k, RP, RS_ROOT, LP_R, 13.0, 0.0) for k in range(NL)]
    return unary_union(g)


def lift_tip(k, phi):
    return mv(Point(*pol(RP - LP_R, PIN0 - STEP * k + phi)), *O).coords[0]


def wheel_plan():
    wins = []
    for j in range(4):
        a0 = 90 * j + 14
        ring = [pol(23.0, a0 + 62 * i / 16) for i in range(17)] + [pol(14.0, a0 + 62 - 62 * i / 16) for i in range(17)]
        wins.append(Polygon(ring).buffer(-1.5, 16).buffer(1.5, 16))
    return wheel_base().difference(unary_union(wins)).difference(P.cross_hole())


def nub_corner(phi):
    """φ 에서 큰 바퀴 이끝 둥근 혹의 중심들(세계)"""
    return [mv(Point(*pol(RL - TIP_R, LEG0 - STEP * k + phi)), *O).coords[0] for k in range(NL)]


# ═════════════ 팔 ═════════════
def _arc(c, r, a0, a1, n=16):
    return [pol(r, a0 + (a1 - a0) * i / n, c) for i in range(n + 1)]


def stop_lockpose(C, Q, s, inward):
    """잠김 자세 멈춤: C 중심 원호가 갈고리 혹(중심 Q)에 닿음 — 닿는 점에서 안쪽으로 DU, 바깥으로 STOP_EXT"""
    rho = math.dist(C, Q) + (-NUB_R if inward else NUB_R)
    a0 = _ang(Q, C)
    lock = _arc(C, rho, a0 - s * DU, a0 + s * STOP_EXT)
    r2 = rho - STOP_W if inward else rho + STOP_W
    back = _arc(C, r2, a0 + s * STOP_EXT, a0 - s * DU + s * 2.0)
    return Polygon(lock + back).buffer(0), LineString(_arc(C, rho, a0 - s * DU, a0))


def finger_lockpose(tc):
    """손가락: 작은 바퀴 이끝(둥근 혹 중심 tc)에 바퀴 중심 쪽에서 바깥으로 맞닿는 둥근 혹 + 바깥으로 뻗은 줄기. (손가락, 닿는 면 선)"""
    ux, uy = tc[0] - O[0], tc[1] - O[1]
    L = math.hypot(ux, uy)
    ux, uy = ux / L, uy / L
    F = (tc[0] + (LP_R + FR) * ux, tc[1] + (LP_R + FR) * uy)
    stem = LineString([F, (F[0] + 5.0 * ux, F[1] + 5.0 * uy)]).buffer(FR, 16)
    a0 = math.degrees(math.atan2(-uy, -ux))
    face = LineString([pol(FR, a0 + d, F) for d in range(-50, 51, 10)])
    return unary_union([Point(*F).buffer(FR, 32), stem]), face


def pallet_lockpose(pc, n, tin):
    """핀(중심 pc)이 닿는 면: 법선 n(면 → 핀), 핀이 들어오는 쪽 tin. (팔레트, 면 선)"""
    f0 = (pc[0] - LP_R * n[0], pc[1] - LP_R * n[1])
    a = (f0[0] - 1.5 * tin[0], f0[1] - 1.5 * tin[1])
    b = (f0[0] + 5.5 * tin[0], f0[1] + 5.5 * tin[1])
    bb = (b[0] - PAL_T * n[0], b[1] - PAL_T * n[1])
    ab = (a[0] - PAL_T * n[0], a[1] - PAL_T * n[1])
    return Polygon([a, b, bb, ab]), LineString([a, b])


ARM_S = {"A": +1, "B": -1}
ARM_C = {"A": CA, "B": CB}


@lru_cache(None)
def arm_parts(which):
    """{'L2': 멈춤, 'L3': 판(팔레트 포함)}, 팔레트, 멈춤 잠금면, 팔레트 면, 박자 핀 자리 — 쉼 자세(β = 0) 세계 좌표"""
    if which == "A":       # 오른팔: φ = 0 에서 멈치 B 가 큰 바퀴 이 0 을, 손가락이 작은 바퀴 이 0 을
        C, s, side, phi = CA, +1, +1, 0.0
        nub = nub_corner(phi)[0]
        pc = lift_tip(0, phi)
        inward = False
    else:                  # 왼팔: φ = −15 에서 멈치 A 가 큰 바퀴 이(145°)를, 손가락이 작은 바퀴 이(175°)를
        C, s, side, phi = CB, -1, -1, -HALF
        nub = min(nub_corner(phi), key=lambda q: math.dist(q, pol(RL, TH_L, O)))
        pc = mv(Point(*pol(RP - LP_R, SIG_L)), *O).coords[0]
        inward = True
    stop, lock = stop_lockpose(C, nub, s, inward)
    pal, face = finger_lockpose(pc)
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
    plate = plate.difference(Point(*O).buffer(RP + 1.5, 90))     # 판은 작은 바퀴 이가 지나는 고리 밖으로
    L3 = unary_union([plate, leg, pad, pal]).buffer(0.8, 16).buffer(-0.8, 16).union(pal)
    return {"L2": stop, "L3": L3}, pal, lock, face, pin


def arm_plan(which):
    lay, _, _, _, pin = arm_parts(which)
    return lay["L3"].difference(P.round_hole(*ARM_C[which])).difference(P.round_hole(*pin))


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
    DIR = -1
    G = 2.5
    SC = 0.05

    def __init__(self):
        self.arms = ["A", "B"]
        self.wl = {"L2": Polygon(wheel_base().exterior), "L3": lift_pins()}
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
    rows, jam, run = Model().run(2.0)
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
def _wheel_make():
    return CM.layers([(wheel_plan(), 0, T), (lift_pins().difference(P.cross_hole()), T, T + LP_H)])


GAP = 0.8           # 팔 판 뒷면 ~ 바퀴 앞면 틈(허브 뒤 혹이 부시에 닿아 띄움)


def _flip(g):
    return affinity.scale(g, -1.0, 1.0, origin=(0, 0))


def _arm_make(k):
    """뽑는 자세: 판(L3)이 바닥. 끼울 때는 판이 앞, 멈치가 뒤라 앞뒤가 뒤집히므로 앞에서 본 모양을 좌우로 뒤집어 둔다"""
    lay, _, _, _, pin = arm_parts(k)
    boss = Point(*ARM_C[k]).buffer(HUB - 0.4, 48)
    body = CM.layers([(_flip(lay["L3"]), 0, T - GAP), (_flip(boss), T - GAP, T), (_flip(lay["L2"]), T - GAP, 2 * T - 0.3)])
    holes = _flip(unary_union([P.round_hole(*ARM_C[k]), P.round_hole(*pin)]))
    return body - CM.prism(holes, -1.0, 2 * T + 1.0)


PARTS = [
    dict(file=f"{NO}-wheels.stl", label="큰 바퀴(이 12) + 작은 바퀴(이 12) 한 몸", count=1, make=_wheel_make, probe=None),
    dict(file=f"{NO}-arm-right.stl", label="오른팔(멈치 B + 손가락, 포크 핀 F 자리)", count=1, make=lambda: _arm_make("A"), probe=None),
    dict(file=f"{NO}-arm-left.stl", label="왼팔(멈치 A + 손가락, 포크 핀 E 자리)", count=1, make=lambda: _arm_make("B"), probe=None),
]

GUIDE = dict(
    principle=("한 축에 큰 바퀴와 작은 바퀴가 붙어 함께 돌아요. 두 추 팔의 위쪽 포크 핀 E·F 가 진자 막대를 양쪽에서 감싸요. "
               "진자가 오른쪽으로 가며 F 를 밀면 오른팔이 바깥으로 젖혀져 멈치 B 가 큰 바퀴 이를 놓아요. 바퀴가 반 칸(15°) 툭 돌며 작은 바퀴의 이가 왼팔의 손가락을 밀어 팔을 조금 들고, "
               "큰 바퀴의 다른 이가 왼팔의 멈치 A 에 걸려요. 오른팔은 진자를 따라 내려오며 제 무게로 진자를 밀어요. "
               "드는 일(작은 바퀴)과 세우는 일(큰 바퀴 테)이 따로라, 진자는 바퀴 힘이 아니라 늘 같은 팔 무게로 밀려요."),
    lego=[("frame11x15", 1, "세운 받침"), ("tbeam_dark", 1, "진자 축·쉼 핀 받침"), ("beam11", 1, "바퀴 축 가로 빔"),
          ("axle5", 4, "바퀴 축·두 팔 축·진자 축"),
          ("bush", 6), ("pin", 7, "가로 빔 2·고무줄 걸이·포크 핀 E·F·발 2"), ("pin3", 1, "쉼 핀"), ("beam7", 3, "진자 1·발 2"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번(홀수 번은 앞뒤로, 짝수 번은 옆으로 뚫린 구멍). 아랫변 2번·10번에 핀(검정)을 아래로 꽂아 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 달아요. 11칸 빔(자홍)을 틀 앞에 가로로 대고 1번·11번 구멍을 왼변·오른변 7번에 핀으로 꽂아요.",
        "5칸 축(연회색)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 가로 빔 6번 → 바퀴(큰 바퀴가 뒤, 작은 바퀴가 앞) 차례로 꽂아요. 이끝이 시계 방향으로 앞서게 끼워요.",
        "T 빔(검정)을 기둥이 아래로 가게 틀 앞 윗변 5·6·7번에 대요. 5칸 축을 뒤에서 틀 윗변 7번 → T 빔 가로대 오른끝 → 부시 → 오른팔(판이 앞, 멈치 B 가 뒤로 튀어나오게) → 부시 차례로 꽂아요. 왼팔(멈치 A)은 윗변 5번에 똑같이. T 빔 기둥 가운데 구멍에 3칸 핀(파랑)을 앞으로 꽂아 쉼 핀으로 쓰고, 두 팔 다리의 둥근 구멍에 핀(검정)을 앞으로 꽂아 포크 핀 F(오른팔)·E(왼팔)로 써요.",
        "7칸 빔(하늘색) 1번 구멍에 5칸 축을 꿰어 T 빔 가로대 가운데 구멍에 앞에서 끝까지 꽂고(빔과 T 빔 사이 두 칸은 비워 둠), 축 앞 끝에 부시를 끼워 진자를 매달아요. 7칸 빔이 포크 핀 E·F 사이로 지나요. 7번 구멍에 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), 끝을 노랑 고무줄에 묶어 윗변 3번 구멍에 앞에서 꽂아 뒤로 나온 핀에 걸어요. 진자를 흔들어 작은 바퀴 이가 손가락을 들고, 큰 바퀴 이가 멈치에 걸리는 것을 봐요.",
    ],
    ask=["작은 바퀴가 팔을 들고 큰 바퀴가 멈춰요. 둘을 한 바퀴로 하면 어떤 점이 나쁠까요? 310(세 다리)과 견줘 봐요.",
         "진자가 한 번 오갈 때 바퀴는 몇 도 도나요? 큰 바퀴의 이 수(12)와 견줘 봐요."],
    note="두 바퀴는 한 몸으로, 큰 바퀴를 바닥에 두면 작은 바퀴가 위에 서서 지지대가 필요 없어요. 두 팔은 판(앞면)을 바닥에 두면 멈치와 허브 뒤 혹(0.8 mm)이 위로 서요.",
    common=["901"],
    simplify=["판화의 큰 바퀴는 이가 많고 작은 바퀴는 아주 작아요. 큰 바퀴 이끝 반지름 36 mm·이 12, 작은 바퀴 이끝 반지름 12 mm·이 12 로 정했어요(설계표와 같은 이 수).",
              f"작은 바퀴가 팔을 드는 각은 {BL:.1f}°(책 0.5°)로 키웠어요. 레고 구멍의 헐거움이 있어도 들림이 보이게요.",
              "책의 포크 핀은 팔 아래 끝에 있어요. 레고 진자는 짧아서 팔 위쪽(팔 축 16 mm 아래)의 포크 핀이 진자 막대를 감싸게 했어요.",
              "책의 팔은 한 곳(C)에 매달렸지만, 레고 구멍 간격 때문에 두 축(윗변 5번·7번)으로 나눴어요. 하는 일은 같아요.",
              "틀 윗변 6번은 옆으로 뚫린 구멍이라 축을 앞뒤로 꽂을 수 없어요. 그래서 두 팔 축이 꿰어 붙드는 T 빔에 진자 축과 쉼 핀을 달고, 바퀴 축은 가로로 건 11칸 빔에 달았어요.",
              "판화에 없는 쉼 핀을 더했고, 책의 태엽 대신 도르래에 감은 끈을 고무줄이 당겨요. 진자 흔들림은 ±8°(책 ±2.5°)."],
)


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래 모서리.
# 받침: 틀 윗변 5번·7번(앞뒤 구멍) = 두 팔 축. 그 축이 T 빔 가로대 양 끝도 꿰어 T 빔을 틀 앞에 붙든다
#   (가로대 가운데 구멍 = 진자 축 S, 기둥 가운데 구멍 = 쉼 핀). 바퀴 축 = 왼변·오른변 7번에 건 11칸 빔의 6번.
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y), 윗변 5번 = (32, 4, 112)
FOOT_N = (2, 10)                    # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)     # 7칸 빔 끝 구멍 y −36 ~ 12 (핀이 앞에서 6번째 구멍)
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
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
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
    return ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음(앞 끝 ~ 가장 앞 부품)", f0 <= front + 4.0 and f1 >= 12.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD
            and FOOT_X[0] - 3.6 <= S[0] <= FOOT_X[1] + 3.6,
            f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 가장 앞 부품 {front:.0f}), 두 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}(진자 x {S[0]:.0f})")


def _stand(f, num=True):
    """11×15 틀(뒤, 흐리게) + 발 + T 빔 + 11칸 빔"""
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, DESK + STUD), "beam7", 0.35, 0.9, dash="4 2")
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    if num:
        hole_numbers(f, top, dy=6.2)
        hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    g, _ = beam(11, 0, O[1])
    f.lego(g, "beam11", 0.45, 0.8)
    f.lego(tbeam_plan(), "tbeam_dark", 0.55, 0.9)
Y_PR = (-8.0, -8.0 - T)             # 큰 바퀴(출력, 두께 7.8) — 작은 바퀴는 그 앞 LP_H
ARM_BACK = -8.5                     # 팔 멈춤(L2) 뒷면 — 팔 판(L3) 앞면 −23.8, 허브 뒤 혹 뒷면 −16(뒤 부시 앞면)
Y_BR = (-8.0, -16.0)                # 팔 축 뒤 부시(T 빔과 팔 사이)
Y_BAF = (-24.0, -32.0)              # 팔 축 앞 부시
Y_B7 = (-24.0, -32.0)               # 7칸 빔(진자)
Y_BF = (-32.0, -40.0)               # 진자 축 앞 부시
AXW_Y = (16.0, -24.0)               # 바퀴 축(5칸): 뒤 부시 ~ 작은 바퀴 앞면(1.2 나옴)
AXA_Y = (8.0, -32.0)                # 팔 축(5칸): 틀 뒷면 ~ 앞 부시
AXS_Y = (0.0, -40.0)                # 진자 축(5칸): T 빔 뒷면 ~ 앞 부시


def show_pose():
    """그림·겹침 검사 자세: 진자가 가운데(ψ 0)를 지날 때(두 번째 주기 시작) — (ψ, φ, β)"""
    rows, _, _ = simulate()
    r = min(rows, key=lambda q: abs(q[0] - 2.0))
    return r[1], r[2], dict(r[3])


def wheel_at(phi):
    """큰 바퀴가 뒤, 작은 바퀴가 앞(뽑은 STL 그대로 — 위가 앞)"""
    return _front(CM.layers([(rot(wheel_plan(), phi, 0, 0), 0, T), (rot(lift_pins().difference(P.cross_hole()), phi, 0, 0), T, T + LP_H)]),
                  O[0], O[1], Y_PR[0])


def arm_at(k, beta):
    """끼운 자세: 멈춤(L2)이 뒤, 판(L3)이 앞(뽑은 STL 을 뒤집은 것)"""
    lay, _, _, _, pin = arm_parts(k)
    boss = Point(*ARM_C[k]).buffer(HUB - 0.4, 48)
    body = CM.layers([(lay["L2"], 0, T + 0.5), (boss, T - 0.3, T + 0.5), (lay["L3"], T + 0.5, 2 * T - 0.3)])
    body = body - CM.prism(unary_union([P.round_hole(*ARM_C[k]), P.round_hole(*pin)]), -1.0, 2 * T + 1.0)
    c, s_ = math.cos(math.radians(ARM_S[k] * beta)), math.sin(math.radians(ARM_S[k] * beta))
    cx, cy = ARM_C[k]
    body = body.transform(CM.mat([[c, -s_, 0], [s_, c, 0], [0, 0, 1]], (cx - c * cx + s_ * cy, cy - s_ * cx - c * cy, 0.0)))
    return _front(body, 0.0, 0.0, ARM_BACK)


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
        ("901 큰 도르래", pulley_at(phi)), ("두 바퀴", wheel_at(phi)),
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
        out.append((f"{k} 포크 핀", SD.cylinder((fx, -16.0, fz), (fx, -32.0, fz), 2.4)))
    return out


def stand_rows():
    rows, _, _ = simulate()
    sec = [r for r in rows if r[0] >= 2.0]
    poses = [show_pose()] + [(r[1], r[2], dict(r[3])) for r in (max(sec, key=lambda q: q[1]), min(sec, key=lambda q: q[1]),
                                                                    max(sec, key=lambda q: q[3]["A"]), max(sec, key=lambda q: q[3]["B"]))]
    return [
        FRAME.check_row(inserts()),
        _overlap_rows(poses, solids_at),
        ("바퀴 축 5칸 40 = 뒤 부시 + 도르래(틀 안) + 가로 빔 + 큰 바퀴 + 작은 바퀴", abs(AXW_Y[0] - AXW_Y[1] - 5 * STUD) < 1e-9 and AXW_Y[1] <= Y_PR[1] - LP_H + 0.3
         and AXW_Y[1] >= Y_PR[1] - LP_H - 2.0, f"축 y {AXW_Y[0]:.0f} ~ {AXW_Y[1]:.0f}, 작은 바퀴 앞면 {Y_PR[1] - LP_H:.1f}"),
        ("팔 축 5칸 40 = 틀 + T 빔 + 부시 + 팔 허브 + 앞 부시(팔을 앞뒤에서 잡음)", abs(AXA_Y[0] - AXA_Y[1] - 5 * STUD) < 1e-9 and AXA_Y[1] == Y_BAF[1]
         and abs(ARM_BACK - (2 * T - 0.3) - (Y_BR[1] - T)) < 0.25, f"축 y {AXA_Y[0]:.0f} ~ {AXA_Y[1]:.0f}, 팔 앞면 {ARM_BACK - (2 * T - 0.3):.1f}"),
        ("진자 축 5칸 40 = T 빔 + 빈칸 둘(팔 허브 자리) + 7칸 빔 + 앞 부시", abs(AXS_Y[0] - AXS_Y[1] - 5 * STUD) < 1e-9 and AXS_Y[0] == Y_BM[1] and AXS_Y[1] == Y_BF[1],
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
    f.polyline([(ox - 14.3, oy), (ox - 14.3, KNOT_Z), (bx, by)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(ox - 14.3, KNOT_Z), (bx, by - 2)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(bx, by)
    for k in ("A", "B"):
        f.printed(arm_world(k, betas[k], arm_parts(k)[0]["L2"]), 0.9, "hp")
    f.printed(wheel_world(phi, wheel_plan()), 0.85)
    f.axle(ox, oy, phi, key="axle5")
    for k in ("A", "B"):
        f.printed(arm_world(k, betas[k], arm_plan(k)), 0.55, "hp2", sw=1.0)
    f.printed(wheel_world(phi, lift_pins()), 1.0, "hp")
    f.pin(*REST, "pin3")
    g, _ = beam(7, 0, 0, -90)
    f.lego(mv(rot(g, psi, 0, 0), *S), "beam7", 0.75, 0.9)
    for k in ("A", "B"):
        pc = rot(Point(*arm_parts(k)[4]), ARM_S[k] * betas[k], *ARM_C[k])
        f.pin(pc.x, pc.y)
        f.axle(*ARM_C[k], 0, key="axle5")
    bob = pol(PEND_L, -90 + psi, S)
    f.line(bob[0], bob[1], bob[0], bob[1] - 8, "dim")
    f.path(box(bob[0] - 9, bob[1] - 40, bob[0] + 9, bob[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.6)
    f.text(bob[0], bob[1] - 26, "50 g", "n")
    f.axle(*S, psi, key="axle5")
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
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + 8 + (ph0 - r[2] + 4) * sy * 0.5:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 바퀴가 나아간 각(한 번 오갈 때 {STEP:.0f}°, 아래로 갈수록 나아감)  "
           f"빨강·파랑 점선: 오른팔·왼팔이 들린 각(최대 {bmax:.1f}°)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, locks, ride = events()
    rows, _, _ = simulate()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 큰·작은 바퀴(한 몸) + 오른팔(멈치 B) + 왼팔(멈치 A) — 1개씩 뽑기", "h", "start", px=True)
    f.at(130, 220, 2.4)
    f.printed(wheel_plan())
    f.printed(lift_pins(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.dimension(-RL, -RL - 8, RL, -RL - 8, f"큰 바퀴 이끝 지름 {2 * RL:.0f}", (0, -8))
    f.text(130, 75, f"큰 바퀴 이 12(멈춤), 앞면에 작은 바퀴 이 12(들기)", "s", px=True)
    f.label(*pol(RP - 1, PIN0 - 6 * STEP), -30, -50, f"작은 바퀴(이끝 지름 {2 * RP:.0f}, 두께 {LP_H:.0f})", "start", "s")
    for k, px in (("B", 260), ("A", 450)):
        g = arm_plan(k)
        lay, pal, lock, face, pin = arm_parts(k)
        x0, y0, x1, y1 = g.union(lay["L2"]).bounds
        sc = 2.25
        f.at(px - sc * x0, 70 + sc * y1, sc)
        f.printed(g, 0.8, "hp2" if k == "A" else "hp")
        f.printed(lay["L2"], 1.0, "hp", sw=1.4)
        f.polyline(list(lock.coords), C["red"], 2.6)
        f.polyline(list(face.coords), C["blue"], 2.6)
        round_mark(f, *ARM_C[k])
        round_mark(f, *pin)
        X, Y = f.xy((x0 + x1) / 2, y1)
        f.text(X, Y - 10, "오른팔(멈치 B)" if k == "A" else "왼팔(멈치 A)", "t", px=True)
        sx, sy_ = lay["L2"].centroid.coords[0]
        px_, py_ = pal.centroid.coords[0]
        if k == "A":
            f.label(sx, sy_, sx + 2, sy_ - 13, "멈치 B(뒤 층)", "start", "s")
            f.label(px_, py_, px_ - 4, py_ - 13, "손가락", "end", "s")
        else:
            f.label(sx, sy_, sx - 9, sy_ + 3, "멈치 A(뒤 층)", "end", "s")
            f.label(px_, py_, px_ + 4, py_ - 13, "손가락", "start", "s")
    # 확대: E 에 다리 끝이 걸린 순간
    lockrow = next(r for r in rows if r[0] >= 2.0 and r[4] == "A" and r[5]["A"] != "pend")
    nub = nub_corner(lockrow[2])
    nE = min(nub, key=lambda q: math.dist(q, pol(RL, TH_R, O)))
    win = box(nE[0] - 10, nE[1] - 7, nE[0] + 6, nE[1] + 9)
    f.at(745 - 8 * (nE[0] - 2), 175 + 8 * (nE[1] + 1), 8.0)
    f.path(win, "#f8fafc", "#cbd5e1", 1.0)
    f.printed(wheel_world(lockrow[2], wheel_plan()).intersection(win), 0.9)
    f.printed(arm_world("A", lockrow[3]["A"], arm_parts("A")[0]["L2"]).intersection(win), 1.0, "hp2")
    ln = rot(arm_parts("A")[2], lockrow[3]["A"], *CA).intersection(win)
    if not ln.is_empty:
        f.polyline(list(ln.coords), C["red"], 2.8)
    f.text(745, 175 - 8 * 8 - 10, "확대: 큰 바퀴 이가 멈치 B 에 걸림", "s", px=True)
    f.text(745, 175 + 8 * 8 + 18, "B 윗면(빨강)은 팔 축 중심 원호", "s", px=True)
    notes(f, 405, [
        f"손가락(파랑 면): 바퀴가 돌면 작은 바퀴 이가 손가락을 밀어 팔을 {BL:.1f}° 쯤 바깥으로 들어요. 그 순간 큰 바퀴 이가 멈치에 닿아 바퀴가 서요.",
        f"멈치 A·B 의 닿는 면(빨강)은 팔 축을 중심으로 한 원호라, 진자가 팔을 더 들어도 바퀴는 꼼짝 않다가 {DU:.1f}° 더 들리면 풀려요.",
        "두 팔은 판(앞)과 멈치(뒤로 튀어나옴) 두 층이에요. 판은 큰 바퀴 앞을 지나고, 멈치만 큰 바퀴 층에 들어가요.",
        "다리 아래 둥근 구멍에 핀을 꽂아 포크 핀 E·F 로 써요. 진자 막대가 이 핀을 밀어 팔을 더 들어요.",
    ], x=20)
    _chart(f, 20, 530, 840, 110)
    f.h = 680
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    sec = [r for r in rows if r[0] >= 2.0]
    r1 = min((r for r in sec if r[5]["A"] == "pend" and r[1] > 0), key=lambda r: abs(r[1] - (AMP - 1.0)))
    r2 = min((r for r in sec if r[5]["A"] == "pend" and r[1] > 0 and r[0] > 2.5), key=lambda r: abs(r[1] - 2.0))
    f = Fig(880, 900)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(팔의 판은 반투명, 멈치는 큰 바퀴 층, 도르래는 점선)", "h", "start", px=True)
    f.at(85, 390, 2.45)
    _scene(f, r1, "진자가 F 를 밀어 B 가 풀림 → 왼팔이 들려 A 에 걸림")
    hole_tag(f, 32, 112, "5번", dx=-7, dy=13)
    hole_tag(f, 48, 112, "7번", dx=8, dy=13)
    hole_tag(f, 80, 48, "7번", dx=9, dy=-9)
    f.at(510, 390, 2.45)
    _scene(f, r2, "돌아올 때: 오른팔이 진자에 얹혀 내려가며 진자를 밂")
    f.label(*REST, 70, 132, "쉼 핀(T 빔 기둥)", "start")
    f.label(*BAND_PIN, -6, 128, "고무줄 걸이(윗변 3번)", "end")
    y = notes(f, 480, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → T 빔·가로 빔 → 큰 바퀴·멈치 A·B → 작은 바퀴·두 팔의 판·손가락 → 진자(7칸 빔). 포크 핀 E·F 는 진자 층. 틀 밑에 발(7칸 빔 둘).",
        f"바퀴 축 = 가로 빔 6번(왼변·오른변 7번 높이), 진자 축 = T 빔 가로대 가운데, 오른팔 축 = 윗변 7번, 왼팔 축 = 윗변 5번(두 축이 T 빔도 붙듦). 쉼 핀 = T 빔 기둥 가운데(3칸 핀).",
        "진자가 한 번 흔들릴 때 바퀴가 반 칸(15°)씩: 드롭 " + ", ".join(f"{d['drop']:.1f}°" for d in drops) + ".",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "큰·작은 바퀴", "1개", wheel_plan()), ("print", "오른팔", "1개", arm_plan("A")), ("print", "왼팔", "1개", arm_plan("B")),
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
    wb, lp = wheel_base(), lift_pins()
    ov2, ov3, pend_ov, rest_ov, aa, sax = 0.0, 0.0, 0.0, 0.0, 9e9, 9e9
    s_axle = Point(*S).buffer(2.45, 32)
    for r in sec[::4]:
        w2, w3 = wheel_world(r[2], wb), wheel_world(r[2], lp)
        lay = {k: arm_parts(k)[0] for k in ("A", "B")}
        for k in ("A", "B"):
            ov2 = max(ov2, arm_world(k, r[3][k], lay[k]["L2"]).intersection(w2).area)
            a3 = arm_world(k, r[3][k], lay[k]["L3"])
            ov3 = max(ov3, a3.intersection(w3).area)
            rest_ov = max(rest_ov, a3.intersection(Point(*REST).buffer(PIN_R, 32)).area)
            sax = min(sax, a3.distance(s_axle))
            pc = rot(Point(*arm_parts(k)[4]).buffer(PIN_R, 32), ARM_S[k] * r[3][k], *ARM_C[k])
            pend_ov = max(pend_ov, pc.intersection(rot(rod0(), r[1], *S)).area)
        aa = min(aa, arm_world("A", r[3]["A"], lay["A"]["L3"]).distance(arm_world("B", r[3]["B"], lay["B"]["L3"])))
    # 들린 팔(진자에 얹힘) ~ 바퀴(다리·핀), 쉬는 팔 ~ 바퀴
    free, restd = 9e9, 9e9
    for r in sec[::3]:
        if any(0 <= r[0] - d["t"] < 0.05 for d in drops):
            continue
        w2, w3 = wheel_world(r[2], wb), wheel_world(r[2], lp)
        for k in ("A", "B"):
            lay = arm_parts(k)[0]
            dd = min(arm_world(k, r[3][k], lay["L2"]).distance(w2), arm_world(k, r[3][k], lay["L3"]).distance(w3))
            if r[5][k] == "pend" and r[4] != k:
                free = min(free, dd)
            if r[3][k] < 0.01 and r[4] != k:
                restd = min(restd, dd)
    # 다리 끝이 멈춤에 걸린 동안 들기 핀은 팔레트를 받치고 있는가(팔이 들린 각 = 핀이 든 각)
    leg_w = min(p.length / 2 for p in polys(wb.intersection(Point(0, 0).buffer(RL - 2.0, 360).exterior.buffer(0.05))) if p.length < 40)
    sw_w = min(p.length / 2 for p in polys(lp.intersection(Point(0, 0).buffer(RP - 2.0, 360).exterior.buffer(0.05))) if p.length < 20)
    pa, pb = arm_plan("A"), arm_plan("B")
    com = {k: arm_plan(k).union(arm_parts(k)[0]["L2"]).centroid.x - ARM_C[k][0] for k in ("A", "B")}
    rA, rB = ride.get("A", {}), ride.get("B", {})
    out = [
        ("한 번 오갈 때 바퀴가 큰 바퀴 이 한 칸(30°)", abs(per - STEP) < 0.05, f"{per:.3f}°"),
        ("한 번 흔들 때마다 반 칸(15°), 멈치 B·A 번갈아 걸림", len(drops) == 2 and set(whos) == {"A", "B"} and all(abs(d["drop"] - HALF) < 3.0 for d in drops),
         " · ".join(f"{d['drop']:.2f}° → {'B' if d['who'] == 'A' else 'A'} 에 걸림(ψ {d['psi']:+.2f}°)" for d in drops)),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("작은 바퀴가 팔을 들어 올림(드롭 때)", all(dl > 0.8 for _, dl, _ in lifted),
         " · ".join(f"{'오른' if k == 'A' else '왼'}팔 {dl:.2f}° 들림 → {b:.2f}°" for k, dl, b in lifted)),
        ("정지: 걸린 동안 바퀴가 꼼짝 않음(풀리기 직전 0.02 빼고)", all(l["spread"] < 0.02 for l in locks),
         " · ".join(f"{'B' if l['who'] == 'A' else 'A'} {l['spread']:.4f}°(풀릴 때 모서리에서 {l['edge']:.3f}°)" for l in locks)),
        ("진자가 걸린 팔을 더 들어 풂", bool(rA) and bool(rB) and rA["beta_max"] > BL + DU - 0.5 and rB["beta_max"] > BL + DU - 0.5,
         f"오른팔: ψ {rA.get('psi_pick', 0):+.2f}° 에 {rA.get('beta_pick', 0):.2f}° 로 집어 최대 {rA.get('beta_max', 0):.2f}° · 왼팔: 최대 {rB.get('beta_max', 0):.2f}°"),
        ("돌아올 때 팔이 진자에 얹혀 쉼 핀까지 내려감(무게 충격)", bool(rA) and (rA.get("beta_end") or 9) < 0.05 and (rB.get("beta_end") or 9) < 0.05,
         f"오른팔 {rA.get('beta_max', 0):.2f}° → {rA.get('beta_end') or 9:.2f}° · 왼팔 → {rB.get('beta_end') or 9:.2f}°"),
        ("진자가 푸는 각보다 넉넉히 흔들림", all(AMP - abs(d["psi"]) >= 1.5 for d in drops), f"±{AMP:.0f}°, 풀림 ψ " + " · ".join(f"{d['psi']:+.2f}°" for d in drops)),
        ("큰 바퀴 × 멈치, 작은 바퀴 × 판·손가락 겹침", ov2 < 1e-3 and ov3 < 1e-3, f"{ov2:.5f} / {ov3:.5f} mm²"),
        ("진자 × 포크 핀, 판 × 쉼 핀 겹침", pend_ov < 1e-3 and rest_ov < 1e-3, f"{pend_ov:.5f} / {rest_ov:.5f} mm²"),
        ("들린 팔 ~ 바퀴(진자에 얹혀 있는 동안)", free >= 0.3, f"{free:.2f} mm"),
        ("쉬는 팔 ~ 바퀴", restd >= 0.3, f"{restd:.2f} mm"),
        ("두 팔 사이, 팔 ~ 진자 축", aa >= 1.0 and sax >= 0.5, f"{aa:.2f} / {sax:.2f} mm"),
        ("무게 중심이 축 바깥(팔이 쉼 핀으로 눌림)", com["A"] > 3 and com["B"] < -3, f"오른팔 {com['A']:+.1f} mm, 왼팔 {com['B']:+.1f} mm"),
        ("큰 바퀴 이 굵기(이끝 2 mm 안쪽)", leg_w >= 2.0, f"{leg_w:.2f} mm"),
        ("작은 바퀴 이 굵기(이끝 2 mm 안쪽)", sw_w >= 2.0, f"{sw_w:.2f} mm"),
        ("손가락 굵기", 2 * FR >= 3.0, f"지름 {2 * FR:.0f} mm"),
        ("팔 판 뒷면 ~ 바퀴 앞면 틈", GAP >= 0.5, f"{GAP:.1f} mm(허브 뒤 혹 {GAP:.1f})"),
        ("살 두께: 팔 판(2 mm 보다 얇은 곳)", thin_area(pa) < 1.0 and thin_area(pb) < 1.0, f"{thin_area(pa):.2f} / {thin_area(pb):.2f} mm²"),
        ("살 두께: 팔 구멍 둘레", min_wall(pa) >= 2.0 and min_wall(pb) >= 2.0, f"{min_wall(pa):.2f} / {min_wall(pb):.2f} mm"),
        ("살 두께: 멈치", STOP_W >= 2.0 and thin_area(arm_parts("A")[0]["L2"]) < 0.5 and thin_area(arm_parts("B")[0]["L2"]) < 0.5, f"멈치 두께 {STOP_W:.0f} mm"),
        ("살 두께: 바퀴 구멍 둘레", min_wall(wheel_plan()) >= 2.0, f"{min_wall(wheel_plan()):.2f} mm"),
        ("바퀴 아래 ~ 책상(발 빔 아랫면)", O[1] - RL - DESK >= 3.0, f"{O[1] - RL - DESK:.1f} mm"),
    ]
    return stand_rows() + out
