# 309 머지 중력 탈진기 — 팔레트 A·B 가 한 축이 아니라 나란한 두 축 C(틀 윗변 5번·7번)에 따로 달린 「추 팔」이다.
# 바퀴 이가 팔레트 끝의 비탈을 밀어 그 팔을 조금 들어 올린 뒤, 팔 축을 중심으로 한 원호(잠금면)에 걸려 바퀴가 선다.
# 진자가 오른쪽으로 가면 막대 옆면이 A 팔의 포크 핀 P 를 밀어 A 를 더 들어 바퀴를 풀고, 풀린 바퀴는 반 칸(15°) 돌며
# 이로 B 를 들어 올리고 B 에 걸린다. 진자가 돌아올 때 A 는 진자에 얹혀 쉼 핀까지 함께 내려가며 무게로 진자를 민다.
# 설계표: docs/mm507-sheets/309.md (진자 각만 시간표, 팔 각·바퀴 각은 닿는 데서 구함)
# 받침: 11×15 틀을 세우고 가운데에 15칸 빔 기둥. 진자 축 S = 윗변 6번(= 기둥 15번), 두 팔 축 = 윗변 5번·7번,
#   쉼 핀 = 기둥 14번, 바퀴 축 = 기둥 7번. 바퀴는 뒤의 901 큰 도르래에 감은 끈을 고무줄이 당겨 늘 시계 방향으로 돌리려 한다.
# 계산(모든 중력 탈진기 공통 방식): 진자 각 ψ(t) = 8°·sin(πt). 매 순간 (1) 진자가 핀을 밀면 팔을 그만큼 들고, 아니면 팔은 무게로
#   닿는 데까지 내려간다. (2) 바퀴는 닿을 때까지 돈다 — 바퀴가 팔에 닿으면 조금 돌 때 팔이 조금만 들리면(비탈) 팔을 밀어 올리며 돌고,
#   팔을 아무리 돌려도 비켜나지 않으면(팔 축 중심 원호 = 잠금) 멈춘다. 모두 다각형 겹침(shapely)으로 구한다.
import math
from functools import lru_cache

import shapely
from shapely import affinity

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 309
NAME = "머지 중력 탈진기"

# ── 자리(그림 좌표: 틀 왼쪽 아래 구멍이 0,0, mm) ──
O = (40.0, 48.0)            # 바퀴 축(기둥 7번)
S = (40.0, 112.0)           # 진자 축(윗변 6번)
CB, CA = (32.0, 112.0), (48.0, 112.0)   # B 팔 축(윗변 5번), A 팔 축(윗변 7번)
REST = (40.0, 104.0)        # 쉼 핀(기둥 14번)
PIN_R = 2.4                 # 레고 핀 반지름
Z = 12
PITCH = 360.0 / Z           # 30°
R, HT = 36.0, 10.0          # 이끝 반지름, 이 높이
RR = R - HT
LAND, F_OFF, B_OFF = 2.0, 3.0, 15.0
TH_A = 22.5                 # A 잠금점(이끝) 각 — O 기준
TH_B = 180.0 - TH_A         # B 잠금점 각(차이 135° = 4.5 칸 → 반 칸 엇갈림)
BL = 2.5                    # 바퀴가 팔을 들어 올리는 각(쉼 → 잠김)
DU = 2.5                    # 진자가 더 들어야 풀리는 각(잠금면 길이)
WP = 3.2                    # 팔레트 두께
SIG = BL + 1.5              # 비탈이 차지하는 팔 각
HS = 3.4                    # 비탈 높이
SLANT = 3.0                 # 잠금면 끝 빗면(도) — 풀린 이가 긁지 않게
HUB = 4.8                   # 팔 허브 반지름(둥근 구멍 + 살 2.2)
PIN_DROP = 16.0             # 포크 핀은 팔 축 16 mm 아래
PIN_X = 6.3                 # 포크 핀 가로 자리(가운데에서)
PEND_L = 48.0               # 7칸 빔 진자(7번 구멍까지)
ROD_W = 7.2
AMP = 8.0
LOBE_R = 9.0
WIN = (9.0, 21.0)


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(p, c=(0.0, 0.0)):
    return math.degrees(math.atan2(p[1] - c[1], p[0] - c[0]))


def psi_of(t):
    return AMP * math.sin(math.pi * t)


# ═════════════ 바퀴(바퀴 중심 원점, 시계 방향으로 돎 — 이끝 앞 모서리가 시계 방향으로 앞섬) ═════════════
@lru_cache(None)
def wheel_outline():
    pts = []
    for k in range(Z):
        th = TH_A - PITCH * k
        pts.append(pol(RR, th + B_OFF))
        pts.append(pol(R, th + LAND))
        pts.append(pol(R, th))
        pts.append(pol(RR, th + F_OFF))
        a0, a1 = th + F_OFF, th - PITCH + B_OFF
        for i in range(1, 6):
            pts.append(pol(RR, a0 + (a1 - a0) * i / 6))
    return Polygon(pts[::-1]).buffer(0)


def tips_local():
    return [pol(R, TH_A - PITCH * k) for k in range(Z)]


@lru_cache(None)
def wheel_plan():
    wins = []
    for j in range(4):
        a0 = 90 * j + 14
        ring = [pol(WIN[1], a0 + 62 * i / 16) for i in range(17)] + [pol(WIN[0], a0 + 62 - 62 * i / 16) for i in range(17)]
        wins.append(Polygon(ring).buffer(-1.5, 16).buffer(1.5, 16))
    return wheel_outline().difference(unary_union(wins)).difference(P.cross_hole())


def wheel_world(phi, g=None):
    return mv(rot(wheel_outline() if g is None else g, phi, 0, 0), *O)


# ═════════════ 팔(추 팔) — 잠김 자세에서 지은 뒤 쉼 자세(β = 0)로 돌려 둔다 ═════════════
def _arc(c, r, a0, a1, n=16):
    return [pol(r, a0 + (a1 - a0) * i / n, c) for i in range(n + 1)]


def pallet_lockpose(C, T, s, inward):
    """잠김 자세의 팔레트. s: 팔이 들릴 때 도는 쪽(+1 반시계), inward: 이가 팔 축 쪽으로 미는가(B) / 바깥으로(A, 갈고리)
    잠금면 = C 중심 반지름 ρ 원호(길이 DU), 비탈 = 쉼 자세의 팔을 BL 만큼 밀어 올리는 면. (팔레트, 잠금면 선, 비탈 선)"""
    rho, a0 = math.dist(C, T), _ang(T, C)
    lock = _arc(C, rho, a0 - s * DU, a0)                # 끝 → 잠금점
    if inward:
        slope_end = pol(rho + HS, a0 + s * SIG, C)
        flat = pol(rho + HS, a0 + s * (SIG + 1.5), C)
        back = pol(rho - WP, a0 + s * (SIG + 1.5), C)
        inner = _arc(C, rho - WP, a0 + s * (SIG + 1.5), a0 - s * DU + s * SLANT)
    else:
        slope_end = pol(rho - HS, a0 + s * SIG, C)
        flat = pol(rho - HS, a0 + s * (SIG + 1.5), C)
        back = pol(rho + WP, a0 + s * (SIG + 1.5), C)
        inner = _arc(C, rho + WP, a0 + s * (SIG + 1.5), a0 - s * DU + s * SLANT)
    poly = Polygon(lock + [slope_end, flat, back] + inner).buffer(0)
    return poly, LineString(lock), LineString([T, slope_end])


def _rest_pose(g, C, s):
    return rot(g, -s * BL, *C)


@lru_cache(None)
def arm_parts(which):
    """(몸 — 바퀴 층, 팔레트, 잠금면, 비탈, 포크 핀 자리, 추 혹 중심) — 쉼 자세(β = 0) 세계 좌표"""
    if which == "A":
        C, T, s, inward, side = CA, pol(R, TH_A, O), +1, False, +1
    else:
        C, T, s, inward, side = CB, pol(R, TH_B, O), -1, True, -1
    pal, lock, slope = pallet_lockpose(C, T, s, inward)
    rho, a0 = math.dist(C, T), _ang(T, C)
    # 팔: 허브 → 꺾인 곳(바퀴에서 먼 쪽) → 팔레트 등
    elbow = pol(rho * 0.55, a0 + s * 15.0, C)
    attach = pol(rho + (WP if not inward else -WP) * 0.3, a0 + s * (SIG + 0.5), C)
    bar = unary_union([LineString([C, elbow]).buffer(3.2, 16), LineString([elbow, attach]).buffer(3.0, 16)])
    lock_body = unary_union([pal, bar])
    body_lock = _rest_pose(lock_body, C, s)
    pal_r, lock_r, slope_r = (_rest_pose(g, C, s) for g in (pal, lock, slope))
    # 포크 다리 + 쉼 받침 + 추 혹(쉼 자세에서 바로 짓는다)
    pin = (S[0] + side * PIN_X, C[1] - PIN_DROP)
    hub = Point(*C).buffer(HUB, 48)
    leg = unary_union([hub, Point(*pin).buffer(HUB, 48), LineString([C, pin]).buffer(3.0, 16)])
    pad_c = (REST[0] + side * (PIN_R + 2.5), REST[1])
    pad = Point(*pad_c).buffer(2.5, 32)
    lobe_c = (C[0] + side * 20.0, C[1] - 7.0)
    lobe = unary_union([Point(*lobe_c).buffer(LOBE_R, 64), LineString([C, lobe_c]).buffer(3.2, 16)])
    body = unary_union([body_lock, leg, pad, lobe]).buffer(0.8, 16).buffer(-0.8, 16).union(pal_r)
    return body, pal_r, lock_r, slope_r, pin, lobe_c


def arm_plan(which):
    body, _, _, _, pin, _ = arm_parts(which)
    C = CA if which == "A" else CB
    return body.difference(P.round_hole(*C)).difference(P.round_hole(*pin))


ARM_S = {"A": +1, "B": -1}
ARM_C = {"A": CA, "B": CB}


def arm_world(which, beta, g=None):
    g = arm_plan(which) if g is None else g
    return rot(g, ARM_S[which] * beta, *ARM_C[which])


def rod0():
    return LineString([S, (S[0], S[1] - PEND_L)]).buffer(ROD_W / 2, 24)


# ═════════════ 움직임 계산(중력 탈진기 공통) ═════════════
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
    """팔 여럿 + 바퀴 하나 + 진자. 팔 각 β 는 들릴수록 +, 바퀴는 DIR 쪽으로 돌려 한다"""
    DIR = -1
    G = 2.5            # 바퀴가 조금(dφ) 돌 때 팔을 G·dφ 보다 많이 들어야 하면 바퀴가 막힌다(잠금)
    SC = 0.05

    def __init__(self):
        self.arms = ["A", "B"]
        wl = Polygon(wheel_outline().exterior)
        shapely.prepare(wl)
        self.wl = wl
        core = {k: arm_parts(k)[0].difference(Point(*ARM_C[k]).buffer(math.dist(ARM_C[k], O) - R - 2.0, 64)) for k in self.arms}
        self.core = core
        self.pins = {k: Point(*arm_parts(k)[4]).buffer(PIN_R, 32) for k in self.arms}
        self.rest = Point(*REST).buffer(PIN_R, 32)
        shapely.prepare(self.rest)
        self.pads = {k: arm_parts(k)[0].intersection(Point(*REST).buffer(12.0, 32)) for k in self.arms}
        r0 = rod0()
        shapely.prepare(r0)
        self.rod = r0

    def hit_wheel(self, k, beta, phi):
        m = _mul(_M(-phi, (0, 0)), _mul((1, 0, 0, 1, -O[0], -O[1]), _M(ARM_S[k] * beta, ARM_C[k])))
        return shapely.intersects(self.wl, _tf(self.core[k], m))

    def hit_pend(self, k, beta, psi):
        m = _mul(_M(-psi, S), _M(ARM_S[k] * beta, ARM_C[k]))
        return shapely.intersects(self.rod, _tf(self.pins[k], m))

    def hit_rest(self, k, beta):
        return shapely.intersects(self.rest, _tf(self.pads[k], _M(ARM_S[k] * beta, ARM_C[k])))

    def blocked_down(self, k, beta, phi, psi):
        return self.hit_wheel(k, beta, phi) or self.hit_pend(k, beta, psi) or self.hit_rest(k, beta)

    def settle_arm(self, k, beta, phi, psi):
        """진자가 밀면 들고(겹침이 풀릴 때까지), 아니면 무게로 닿을 때까지 내린다"""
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
        """바퀴를 phi_new 로: 닿는 팔은 조금 들어 보고, 못 들면 None"""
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
        d, who = 0.0, None
        while d < max_adv - 1e-9:
            step = min(self.SC, max_adv - d)
            nb, who = self.try_wheel(phi + self.DIR * (d + step), phi + self.DIR * d, betas)
            if nb is None:
                lo, hi = 0.0, step
                for _ in range(10):
                    m = (lo + hi) / 2
                    nb2, _ = self.try_wheel(phi + self.DIR * (d + m), phi + self.DIR * d, betas)
                    if nb2 is None:
                        hi = m
                    else:
                        lo = m
                        nb_lo = nb2
                if lo > 0:
                    betas = nb_lo
                    d += lo
                return phi + self.DIR * d, betas, who, False
            betas = nb
            d += step
        return phi + self.DIR * d, betas, None, True

    def run(self, t1=4.6, dt=0.004):
        betas = {k: 0.0 for k in self.arms}
        phi = 0.0
        # 처음: A 쪽 이가 A 를 들어 걸린 자세를 찾는다(바퀴를 거꾸로 조금 물렸다 앞으로)
        phi = -self.DIR * 6.0
        rows, jam, runaway = [], False, False
        t = 0.0
        while t <= t1 + 1e-9:
            psi = psi_of(t)
            how = {}
            for k in self.arms:
                betas[k], how[k] = self.settle_arm(k, betas[k], phi, psi)
            phi, betas, who, ran = self.advance(phi, betas, PITCH)
            runaway |= ran
            rows.append((round(t, 6), psi, phi, dict(betas), who, how))
            t += dt
        return rows, jam, runaway


@lru_cache(None)
def simulate():
    rows, jam, run = Model().run()
    return tuple(rows), jam, run


def events():
    """두 번째 주기(t 2~4): 드롭, 잠김 동안 바퀴 움직임, 진자가 팔을 집는 각·푸는 각, 진자에 얹혀 내려간 각"""
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    drops = []
    for i in range(1, len(sec)):
        d = abs(sec[i][2] - sec[i - 1][2])
        if d > 1.0:
            drops.append(dict(t=sec[i][0], psi=sec[i][1], drop=d, phi=sec[i][2], who=sec[i][4], b=sec[i][3], b0=sec[i - 1][3]))
    locks = []
    for dr in drops:
        seg = [r for r in sec if r[0] >= dr["t"]]
        nxt = next((x for x in drops if x["t"] > dr["t"]), None)
        seg = [r for r in seg if nxt is None or r[0] < nxt["t"]]
        phis = [r[2] for r in seg]
        locks.append(dict(who=dr["who"], spread=max(phis) - min(phis), n=len(seg)))
    ride = {}
    for k in ("A", "B"):
        pend = [r for r in sec if r[5][k] == "pend"]
        if pend:
            first = pend[0]
            top = max(pend, key=lambda r: r[3][k])
            after = [r for r in sec if r[0] > top[0]]
            low = next((r for r in after if r[5][k] != "pend"), None)
            ride[k] = dict(psi_pick=first[1], beta_pick=first[3][k], beta_max=top[3][k], psi_max=top[1],
                           beta_end=low[3][k] if low else None, psi_end=low[1] if low else None)
    return drops, locks, ride


# ═════════════ 레고·조립 ═════════════
PARTS = [
    dict(file=f"{NO}-escape-wheel.stl", label="탈진 바퀴(이 12)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-arm-a.stl", label="A 추 팔(갈고리 팔레트)", count=1, make=lambda: CM.layers([(arm_plan("A"), 0, T)]), probe=None),
    dict(file=f"{NO}-arm-b.stl", label="B 추 팔(팔레트)", count=1, make=lambda: CM.layers([(arm_plan("B"), 0, T)]), probe=None),
]

GUIDE = dict(
    principle=("두 팔레트가 나란한 두 축에 따로 매달린 무거운 「추 팔」이에요. 바퀴 이가 팔레트 끝 비탈을 밀어 팔을 조금 들어 올린 뒤, "
               "팔 축을 중심으로 한 둥근 면에 걸려 바퀴가 멈춰요. 진자가 한쪽으로 가면 막대가 그 팔의 핀을 밀어 팔을 더 들고, 그러면 바퀴가 풀려 반 칸 돌며 "
               "반대쪽 팔을 들어 올리고 걸려요. 진자가 돌아올 때 들려 있던 팔은 진자에 얹혀 함께 내려가며 제 무게로 진자를 밀어 줘요. "
               "그래서 진자가 받는 힘은 바퀴의 힘이 아니라 늘 같은 팔의 무게예요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam15", 1, "가운데 기둥"), ("axle4", 3, "바퀴 축·두 팔 축"), ("axle5", 1, "진자 축"),
          ("bush", 6), ("pin", 5, "기둥 아래·쉼 핀·고무줄 걸이·포크 핀 2"), ("beam7", 1, "진자"), ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이에요. 15칸 빔(검정)을 틀 앞 가운데에 세로로 대고 1번 구멍을 아랫변 6번에 핀(검정)으로 꽂아요. 빔 구멍은 아래부터 1~15번.",
        "4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 기둥 7번 → 탈진 바퀴 차례로 꽂아요. 바퀴는 이끝이 시계 방향으로 앞서게 끼워요. 기둥 14번 구멍에 핀(검정)을 앞으로 꽂아 쉼 핀으로 써요.",
        "4칸 축을 뒤에서 틀 윗변 7번 → 부시 → A 추 팔(둥근 구멍) → 부시 차례로 꽂아요. B 추 팔은 윗변 5번에 똑같이. 두 팔의 다리 아래 둥근 구멍에 핀(검정)을 앞으로 꽂아요(포크 핀 P·Q). 두 팔의 안쪽 혹이 쉼 핀에 얹혀요.",
        "5칸 축(연회색)을 뒤에서 틀 윗변 6번 → 기둥 15번 → (빈칸) → 7칸 빔(하늘색) 1번 구멍 → 부시 차례로 꽂아 진자를 매달아요. 7칸 빔이 두 포크 핀 사이로 지나요. 7번 구멍에 50 g 추를 걸어요.",
        "끈을 도르래에 묶어 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로), 끝을 노랑 고무줄에 묶어 윗변 2번 구멍에 뒤로 꽂은 핀에 걸어요. 진자를 흔들어 팔이 이에 들렸다가, 진자에 얹혀 함께 내려가는 것을 봐요.",
    ],
    ask=["바퀴를 돌리는 고무줄을 세게 당겨도 진자가 받는 힘은 왜 거의 같을까요? 진자를 미는 것이 무엇인지 생각해 봐요.",
         "팔이 진자에 얹혀 내려갈 때와, 진자가 팔을 들어 올릴 때 진자는 각각 힘을 얻나요, 잃나요? 둘의 높이를 견줘 봐요."],
    note="바퀴와 두 팔 모두 넓은 면을 바닥에 눕혀 지지대 없이 뽑아요(두께 7.8). A 팔과 B 팔은 팔레트 모양이 달라요(A 는 갈고리, B 는 이 위에 얹힘). 둥근 혹이 추 노릇을 해요.",
    common=["901"],
    simplify=["책의 판화는 이가 30개쯤이에요. 팔레트가 이 사이에 들어가도 지나간 이와 부딪히지 않게 12개로 줄였어요(반 칸 15°).",
              "책의 태엽 대신 바퀴 뒤 901 큰 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요.",
              "판화에 없는 진자·쉼 핀을 더했어요. 진자는 두 팔 축 사이 구멍에 매달고, 포크 핀은 막대 옆 위쪽(팔 축 16 mm 아래)에 두었어요.",
              "책의 팔은 금속에 둥근 추를 달았지만, 여기서는 팔에 둥근 혹을 함께 뽑아 추로 써요(가벼우니 고무줄을 너무 세게 당기지 않아요).",
              "진자 흔들림은 ±8° 로 책(±4°)보다 크게 잡았어요. 레고 구멍의 헐거움이 있어도 잠김이 넉넉하게요."],
)


# ═════════════ 그림 ═════════════
def _stand(f, num=True):
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    if num:
        hole_numbers(f, top, dy=6.2)
    g, pts = beam(15, 40, 0, 90)
    f.lego(g, "beam15", 0.5, 0.9)
    if num:
        hole_numbers(f, pts, dx=-6.8, dy=-1.2, every=2)


def _scene(f, row, title):
    t, psi, phi, betas, _, _ = row
    _stand(f)
    ox, oy = O
    f.path(Point(ox, oy).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(ox - 14.3, oy), (ox - 14.3, 84), (8, 112)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(ox - 14.3, 86), (8, 110)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(8, 112)
    f.printed(wheel_world(phi, wheel_plan()), 0.9)
    f.axle(ox, oy, phi, key="axle4")
    for k in ("A", "B"):
        f.printed(arm_world(k, betas[k]), 1.0, "hp2" if k == "A" else "hp")
        f.axle(*ARM_C[k], 0, key="axle4")
    f.pin(*REST)
    g, _ = beam(7, 0, 0, -90)
    f.lego(mv(rot(g, psi, 0, 0), *S), "beam7", 0.75, 0.9)
    for k in ("A", "B"):
        pc = rot(Point(*arm_parts(k)[4]), ARM_S[k] * betas[k], *ARM_C[k])
        f.pin(pc.x, pc.y)
    bob = pol(PEND_L, -90 + psi, S)
    f.line(bob[0], bob[1], bob[0], bob[1] - 8, "dim")
    f.path(box(bob[0] - 9, bob[1] - 40, bob[0] + 9, bob[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.7)
    f.text(bob[0], bob[1] - 26, "50 g", "n")
    f.axle(*S, psi, key="axle5")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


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
    sy = (h - 16) / (PITCH + 4)
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + 8 + (ph0 - r[2] + 2) * sy * 0.5:.1f}" for r in sec[::2])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 진자 각(±{AMP:.0f}°)  주황: 바퀴가 나아간 각(한 번 오갈 때 {PITCH:.0f}°, 아래로 갈수록 나아감)  "
           f"빨강·파랑 점선: A·B 팔이 들린 각(최대 {bmax:.1f}°)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안)", "s", px=True)


def draw():
    out = []
    drops, locks, ride = events()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 탈진 바퀴(이 12) + A·B 추 팔 — 1개씩 뽑기(두께 7.8)", "h", "start", px=True)
    f.at(130, 215, 2.3)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R, -R - 6, R, -R - 6, f"이끝 지름 {2 * R:.0f}", (0, 15))
    f.text(130, 80, f"이 12개, 이 높이 {HT:.0f}", "s", px=True)
    f.text(130, 94, "(끝이 시계 방향으로 앞섬)", "s", px=True)
    for k, px in (("B", 270), ("A", 440)):
        g = arm_plan(k)
        x0, y0, x1, y1 = g.bounds
        sc = 2.7
        f.at(px - sc * x0, 75 - 0 + sc * y1, sc)
        f.printed(g, 1.0, "hp2" if k == "A" else "hp")
        _, pal, lock, slope, pin, lobe_c = arm_parts(k)
        f.polyline(list(lock.coords), C["red"], 2.4)
        f.polyline(list(slope.coords), C["blue"], 2.4)
        round_mark(f, *ARM_C[k])
        round_mark(f, *pin)
        X, Y = f.xy((x0 + x1) / 2, y0)
        f.text(X, Y + 22, f"{k} 추 팔", "t", px=True)
        f.text(*f.xy(lobe_c[0], lobe_c[1] - 1.5), "추", "s", px=True)
    # 확대: A 가 잠긴 순간(바퀴 이 + 팔레트)
    rows, _, _ = simulate()
    lockrow = next(r for r in rows if r[0] >= 2.0 and r[4] == "A" and r[5]["A"] != "pend")
    TA = pol(R, TH_A, O)
    win = box(TA[0] - 11, TA[1] - 9, TA[0] + 11, TA[1] + 9)
    f.at(740 - 8 * TA[0], 190 + 8 * TA[1], 8.0)
    f.path(win, "#f8fafc", "#cbd5e1", 1.0)
    f.printed(wheel_world(lockrow[2]).intersection(win), 0.9)
    aw = arm_world("A", lockrow[3]["A"], arm_parts("A")[0]).intersection(win)
    f.printed(aw, 1.0, "hp2")
    b = lockrow[3]["A"]
    for g, col in ((arm_parts("A")[2], C["red"]), (arm_parts("A")[3], C["blue"])):
        ln = rot(g, b, *CA).intersection(win)
        if not ln.is_empty:
            f.polyline(list(ln.coords), col, 2.6)
    f.text(740, 190 - 8 * 9 - 8, "확대: A 에 이가 걸린 순간", "s", px=True)
    f.text(740, 190 + 8 * 9 + 16, f"이끝이 원호(빨강)를 밀어도 팔은 안 돌아요", "s", px=True)
    notes(f, 410, [
        f"잠금면(빨강)은 팔 축을 중심으로 한 원호예요. 이가 밀어도 팔이 돌지 않고, 팔이 더 들려도 바퀴가 움직이지 않아요(잠금 길이 {DU:.1f}° = {math.radians(DU) * math.dist(CA, TA):.1f} mm).",
        f"비탈(파랑): 바퀴 이가 이 면을 밀어 쉬고 있던 팔을 {BL:.1f}° 쯤 들어 올린 뒤 잠금면에 걸려요. 둥근 혹(추)이 무게를 더해요.",
        "A 는 이가 바깥으로 미는 갈고리, B 는 이가 위에서 받쳐 미는 팔레트예요. 두 팔은 축이 따로예요(틀 윗변 5번·7번).",
        "아래 둥근 구멍에 핀을 꽂아 포크 핀(P·Q)으로 써요. 진자 막대가 이 핀을 밀어 팔을 더 들어요.",
    ], x=20)
    _chart(f, 20, 530, 840, 110)
    f.h = 680
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    rows, _, _ = simulate()
    sec = [r for r in rows if r[0] >= 2.0]
    r1 = min((r for r in sec if r[5]["A"] == "pend" and r[1] > 0), key=lambda r: abs(r[1] - (AMP - 1.0)))
    r2 = min((r for r in sec if r[5]["A"] == "pend" and r[1] > 0 and r[0] > 2.5), key=lambda r: abs(r[1] - 2.0))
    f = Fig(880, 740)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(틀은 뒤라 흐리게, 도르래는 기둥 뒤라 점선)", "h", "start", px=True)
    f.at(85, 390, 2.45)
    _scene(f, r1, "진자가 P 를 밀어 A 를 풂 → 바퀴가 B 를 들고 걸림")
    hole_tag(f, 32, 112, "5번", dx=-7, dy=13)
    hole_tag(f, 48, 112, "7번", dx=8, dy=13)
    hole_tag(f, 40, 48, "7번", dx=-9, dy=-7)
    f.at(510, 390, 2.45)
    _scene(f, r2, "돌아올 때: A 가 진자에 얹혀 내려가며 진자를 밂")
    f.label(*REST, 96, 128, "쉼 핀(기둥 14번)", "start")
    f.label(8, 112, -6, 128, "고무줄 걸이", "end")
    y = notes(f, 450, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → 기둥 → 바퀴·두 추 팔(같은 층) → 진자(7칸 빔). 포크 핀 P·Q 는 팔에 꽂혀 진자 층까지 나와요.",
        f"바퀴 축 = 기둥 7번, 진자 축 = 윗변 6번, A 팔 축 = 윗변 7번, B 팔 축 = 윗변 5번. 바퀴 ~ 팔 축 {CA[1] - O[1]:.0f} mm.",
        "진자가 한 번 흔들릴 때 바퀴가 반 칸(15°)씩: 드롭 " + ", ".join(f"{d['drop']:.1f}°" for d in drops) + ".",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "A 추 팔", "1개", arm_plan("A")), ("print", "B 추 팔", "1개", arm_plan("B")),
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
    # 드롭 뒤 걸린 팔의 들림(바퀴가 들어 올린 각)
    lifted = []
    for d in drops:
        k = d["who"]
        lifted.append((k, d["b"][k] - d["b0"][k], d["b"][k]))
    wl = wheel_outline()
    ovmax, armd, pend_ov, rest_ov, aa, sax = 0.0, 9e9, 0.0, 0.0, 9e9, 9e9
    s_axle = Point(*S).buffer(2.45, 32)
    for r in sec[::4]:
        ww = wheel_world(r[2])
        aw = {k: arm_world(k, r[3][k], arm_parts(k)[0]) for k in ("A", "B")}
        for k in ("A", "B"):
            ovmax = max(ovmax, aw[k].intersection(ww).area)
            rest_ov = max(rest_ov, aw[k].intersection(Point(*REST).buffer(PIN_R, 32)).area)
            sax = min(sax, aw[k].distance(s_axle))
            pc = rot(Point(*arm_parts(k)[4]).buffer(PIN_R, 32), ARM_S[k] * r[3][k], *ARM_C[k])
            pend_ov = max(pend_ov, pc.intersection(rot(rod0(), r[1], *S)).area)
        aa = min(aa, aw["A"].distance(aw["B"]))
    # 풀린(들린) 팔 ~ 이 : 드롭 직후 0.05 동안을 빼고, 걸리지 않은 팔이 진자에 얹혀 있을 때
    free = 9e9
    for r in sec[::3]:
        if any(0 <= r[0] - d["t"] < 0.05 for d in drops):
            continue
        for k in ("A", "B"):
            if r[5][k] == "pend" and r[4] != k:
                free = min(free, arm_world(k, r[3][k], arm_parts(k)[1]).distance(wheel_world(r[2])))
    # 쉬는 팔(쉼 핀) ~ 이
    restd = 9e9
    for r in sec[::3]:
        for k in ("A", "B"):
            if r[3][k] < 0.01:
                restd = min(restd, arm_world(k, 0.0, arm_parts(k)[1]).distance(wheel_world(r[2])))
    ring = Point(0, 0).buffer(R - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(p.length / 2 for p in polys(wl.intersection(ring)) if p.length < 30)
    pa, pb = arm_plan("A"), arm_plan("B")
    # 무게: 팔 무게 중심이 축의 바깥쪽(쉼 핀으로 눌림)
    com = {k: arm_plan(k).centroid.x - ARM_C[k][0] for k in ("A", "B")}
    lob_r = math.dist(ARM_C["A"], arm_parts("A")[5])
    rA = ride.get("A", {})
    rB = ride.get("B", {})
    out = [
        ("한 번 오갈 때 바퀴가 이 한 칸", abs(per - PITCH) < 0.05, f"{per:.3f}° (이 간격 {PITCH:.0f}°)"),
        ("한 번 흔들 때마다 반 칸, A·B 번갈아 걸림", len(drops) == 2 and set(whos) == {"A", "B"} and all(abs(d["drop"] - PITCH / 2) < 4.0 for d in drops),
         " · ".join(f"{d['drop']:.2f}° → {d['who']} 에 걸림(ψ {d['psi']:+.2f}°)" for d in drops)),
        ("걸림·헛돎 없음", not jam and not run, "없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}"),
        ("바퀴가 추 팔을 들어 올림(드롭 때)", all(abs(b - BL) < 1.0 and dl > 1.0 for _, dl, b in lifted),
         " · ".join(f"{k} {dl:.2f}° 들림 → {b:.2f}°(혹 자리 {math.radians(b) * lob_r:.1f} mm)" for k, dl, b in lifted)),
        ("정지: 걸린 동안 바퀴가 꼼짝 않음(진자가 팔을 더 들어도)", all(l["spread"] < 0.02 for l in locks), " · ".join(f"{l['who']} {l['spread']:.4f}°" for l in locks)),
        ("진자가 걸린 팔을 집어 더 들어 풂", bool(rA) and bool(rB) and rA["beta_max"] > BL + DU and rB["beta_max"] > BL + DU,
         f"A: ψ {rA.get('psi_pick', 0):+.2f}° 에 {rA.get('beta_pick', 0):.2f}° 로 집어 최대 {rA.get('beta_max', 0):.2f}° · B: ψ {rB.get('psi_pick', 0):+.2f}° → 최대 {rB.get('beta_max', 0):.2f}°"),
        ("돌아올 때 팔이 진자에 얹혀 쉼 핀까지 내려감(무게 충격)", bool(rA) and rA["beta_end"] is not None and rA["beta_end"] < 0.05 and rB["beta_end"] is not None and rB["beta_end"] < 0.05,
         f"A: {rA.get('beta_max', 0):.2f}° → {rA.get('beta_end', 9):.2f}°(ψ {rA.get('psi_end') or 0:+.2f}°), 집은 각보다 {rA.get('beta_pick', 0):.2f}° 더 내려감 · B: → {rB.get('beta_end', 9):.2f}°"),
        ("진자가 푸는 각보다 넉넉히 흔들림", all(AMP - abs(d["psi"]) >= 1.5 for d in drops), f"±{AMP:.0f}°, 풀림 ψ " + " · ".join(f"{d['psi']:+.2f}°" for d in drops)),
        ("바퀴 × 팔 겹침", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("진자 × 포크 핀, 팔 × 쉼 핀 겹침", pend_ov < 1e-3 and rest_ov < 1e-3, f"{pend_ov:.5f} / {rest_ov:.5f} mm²"),
        ("들린 팔레트 ~ 이(진자에 얹혀 있는 동안)", free >= 0.3, f"{free:.2f} mm"),
        ("쉬는 팔레트 ~ 이", restd >= 0.3, f"{restd:.2f} mm"),
        ("A 팔 ~ B 팔, 팔 ~ 진자 축", aa >= 1.0 and sax >= 0.5, f"{aa:.2f} / {sax:.2f} mm"),
        ("무게 중심이 축 바깥(팔이 쉼 핀으로 눌림)", com["A"] > 3 and com["B"] < -3, f"A {com['A']:+.1f} mm, B {com['B']:+.1f} mm"),
        ("이 굵기(이끝 2 mm 안쪽)", tooth_w >= 2.0, f"{tooth_w:.2f} mm"),
        ("살 두께: 팔(2 mm 보다 얇은 곳)", thin_area(pa) < 1.0 and thin_area(pb) < 1.0, f"{thin_area(pa):.2f} / {thin_area(pb):.2f} mm²"),
        ("살 두께: 팔 구멍 둘레", min_wall(pa) >= 2.0 and min_wall(pb) >= 2.0, f"{min_wall(pa):.2f} / {min_wall(pb):.2f} mm"),
        ("살 두께: 팔레트 두께", WP >= 2.0, f"{WP:.1f} mm"),
        ("살 두께: 바퀴 구멍 ~ 창", min_wall(wheel_plan()) >= 2.0, f"{min_wall(wheel_plan()):.2f} mm"),
        ("바퀴 아래 ~ 책상(틀 아래 끝)", O[1] - R + 3.6 >= 3.0, f"{O[1] - R + 3.6:.1f} mm"),
    ]
    return out
