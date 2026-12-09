# 396 리드의 앵커·레버 탈진기 — 레버(앵커)를 크로노미터 탈진기와 함께 써서, 밸런스가 한쪽(반시계)으로 받는 힘은 바퀴 이가 밸런스 롤러의
# 크로노미터 팔레트 C 를 곧바로 밀어 주고, 반대쪽(시계)으로 받는 힘은 바퀴 이가 아래 팔레트의 비스듬한 충격 면을 밀어 레버 → 포크 → 롤러 핀으로 준다.
# 바퀴는 힘을 한 번 줄 때마다 한 번 풀리고 한 번 잠긴다. 위 팔레트 A 는 잠그기만(레버 축 중심 원호), 아래 팔레트 B 는 원호 잠금면 + 충격 면.
# 314 레버 크로노미터와 같은 틀에, B 에 충격 면을 더해 시계 쪽에도 힘을 준다. 한 번 오갈 때 바퀴는 이 하나(51.4°): 크로노미터 쪽 36°, 레버 쪽 15.4°.
# 설계표: docs/mm507-sheets/396.md (밸런스 각만 시간표, 레버 각은 핀–포크, 바퀴 각은 이–팔레트·C 닿음)
# 밸런스는 레고 진자를 36이 : 12이 기어로 3배 키워 돌린다(진자 ±25° → 밸런스 ±75°).
# 받침: 11×15 틀 + 11칸 빔 둘(왼변·오른변 7번, 11번). 바퀴 축 = 아래 빔 4번, 레버 축 = 아래 빔 8번, 받침 핀 = 아래 빔 9번,
#   밸런스 축 = 위 빔 6번, 진자 축 = 위 빔 9번.
# 층(뒤 → 앞): 틀(도르래) → 가로 빔 → 바퀴·롤러(C)·레버 팔레트 → 레버 판·롤러 핀 → 기어 → 진자.
# 틀 구멍(Studio 자료 39790): 세운 11×15 틀은 네 변 홀수 번만 앞뒤로 뚫린 구멍, 짝수 번은 옆 구멍(아랫변·윗변 짝수 번은 위아래).
#   가로 빔 핀(왼변·오른변 7·11번)은 앞뒤 구멍 그대로. 고무줄 거는 핀은 윗변 2번(위아래 옆 구멍) → 윗변 3번(앞뒤 구멍)으로 옮겼다.
#   틀이 8 mm 모서리로만 서면 넘어지므로 아랫변 2·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 둘을 앞뒤로 눕혀 발로 단다.
#   발이 진자 추 밑을 지나 앞으로 길게 나오도록(추가 맨 앞에 있어 앞으로 넘어지려 함) 추는 7칸 빔 6번 구멍에 건다.
# 레버는 팔레트가 뒤로 가게 뒤집어 끼우므로, 뽑는 STL 은 앞에서 본 모양의 좌우 거울 꼴로 만든다(뒤집으면 앞에서 본 모양이 됨).
import math
from functools import lru_cache

import manifold3d as mf
import shapely
from shapely import affinity

import common as CM
import holes as HOL
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403

NO = 396
NAME = "리드의 앵커·레버 탈진기"

W = (24.0, 48.0)            # 바퀴 축
A = (40.0, 80.0)            # 밸런스 축
PX = (64.0, 80.0)           # 진자 축(36이)
L = (56.0, 48.0)            # 레버 축
BANK = (64.0, 48.0)         # 받침 핀(레버 꼬리 홈 안)
GEAR = 3.0
Z = 7
PITCH = 360.0 / Z           # 51.4°
R, HT = 28.0, 8.0
RR = R - HT
TIP_R = 0.8
B_OFF = 13.0
TH_A = 27.5                 # A 에 잠긴 이의 각(φ = 0) — 두 잠김 자리 모두에서 롤러 쪽(63°)에 이 사이가 오게
DROP1 = 36.0                # A → B (크로노미터 쪽)
IMP_H, IMP_D = 2.4, 7.0     # 아래 팔레트 충격 면: 반지름 방향 높이, 레버 각
OVER_B = -1.5               # B 는 레버가 가운데를 1.5° 지나서야 이 길에 들어감(A 가 놓은 뒤)
LAM_B = 10.0                # 레버 받침 각(±)
OVER = 2.0                  # 가운데에서 두 팔레트가 함께 이 길에 있는 각(±)
PAL_W = 3.0
RC0 = 7.0                   # 충격 롤러 원판
RC_TIP, C_HW = 9.3, 1.2     # 팔레트 C 끝 반지름, 반폭
GAM_C = 223.0               # C 의 각(ψ = 0)
RPIN, PIN_RR = 8.0, 2.0     # 롤러 핀: A 에서 거리, 핀 반지름
PIN_DISC = 4.7
GAM_PIN = math.degrees(math.atan2(L[1] - A[1], L[0] - A[0]))   # ψ = 0 에서 핀이 L 쪽을 봄(−63.4°)
AMP = 75.0
HUB = 4.8
SLOT_HW = PIN_RR + 0.25     # 포크 홈 반폭
PRONG = 2.2                 # 포크 갈래 두께


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(p, c=(0.0, 0.0)):
    return math.degrees(math.atan2(p[1] - c[1], p[0] - c[0]))


LA = math.dist(L, A)
AX0 = _ang(A, L)            # 레버 축선(λ = 0)이 밸런스 축을 봄


def psi_of(t):
    return -AMP * math.cos(math.pi * t)


# ═════════════ 바퀴 ═════════════
def _tooth(th):
    q = pol(R - TIP_R, th)
    return unary_union([Point(*q).buffer(TIP_R, 24), Polygon([q, pol(RR - 1.0, th + 1.5), pol(RR - 1.0, th + B_OFF)])]).convex_hull


@lru_cache(None)
def wheel_outline():
    return unary_union([Point(0, 0).buffer(RR, 180)] + [_tooth(TH_A - PITCH * k) for k in range(Z)])


@lru_cache(None)
def wheel_plan():
    wins = []
    for j in range(4):
        a0 = 90 * j + 14
        ring = [pol(16.0, a0 + 62 * i / 16) for i in range(17)] + [pol(8.0, a0 + 62 - 62 * i / 16) for i in range(17)]
        wins.append(Polygon(ring).buffer(-1.5, 16).buffer(1.5, 16))
    return wheel_outline().difference(unary_union(wins)).difference(P.cross_hole())


def tip_center(k, phi):
    return pol(R - TIP_R, TH_A - PITCH * k + phi, W)


# ═════════════ 롤러 ═════════════
@lru_cache(None)
def impulse_roller():
    blade = rot(unary_union([box(RC0 - 2.0, -C_HW, RC_TIP - 1.0, C_HW), Point(RC_TIP - 1.0, 0).buffer(1.0, 24)]), GAM_C, 0, 0)
    return unary_union([Point(0, 0).buffer(RC0, 90), blade])


@lru_cache(None)
def pin_roller():
    """롤러 핀: 충격 롤러 앞면에 선 기둥(레버 층에는 이것만 있음)"""
    return Point(*pol(RPIN, GAM_PIN)).buffer(PIN_RR, 32)


def roller_plan(g):
    return g.difference(P.cross_hole())


# ═════════════ 레버(λ = 0 자세, 세계 좌표) ═════════════
def _arc(c, r, a0, a1, n=20):
    return [pol(r, a0 + (a1 - a0) * i / n, c) for i in range(n + 1)]


def pallet_lockpose(Q, s, inward, span):
    """잠김 자세 팔레트: L 중심 원호가 이끝 혹(중심 Q)에 닿음. s = 놓는 쪽으로 레버가 도는 쪽(+1 반시계), span = 놓을 때까지 레버 각"""
    rho = math.dist(L, Q) + (-TIP_R if inward else TIP_R)
    a0 = _ang(Q, L)
    span = span - math.degrees(math.asin(TIP_R / rho))       # 이끝 혹의 반쪽만큼 덜 — 가운데(±OVER)에서 놓게
    lock = _arc(L, rho, a0 - s * span, a0 + s * 3.0)
    r2 = rho - PAL_W if inward else rho + PAL_W
    back = _arc(L, r2, a0 + s * 3.0, a0 - s * span + s * 6.0)
    return Polygon(lock + back).buffer(0), LineString(_arc(L, rho, a0 - s * span, a0))


@lru_cache(None)
def pallets():
    """(A, B, A 잠금면, B 잠금면) — λ = 0 자세"""
    qa = tip_center(0, 0.0)                    # A 잠김: φ = 0, 레버 λ = +LAM_B
    pa, la = pallet_lockpose(qa, -1, True, LAM_B + OVER)
    qb = tip_center(1, -DROP1)                 # B 잠김: φ = −36, 레버 λ = −LAM_B
    pb, lb = pallet_lockpose(qb, +1, False, LAM_B + OVER_B)
    # 충격 면: 잠금면이 끝나는 모서리에서 바깥쪽·시계 쪽으로 비스듬히 — 풀린 이가 이 면을 밀면 레버가 반시계로 더 돈다
    rho = math.dist(L, qb) + TIP_R
    a0 = _ang(qb, L)
    a1 = a0 - (LAM_B + OVER_B - math.degrees(math.asin(TIP_R / rho)))
    p1, p2 = pol(rho, a1, L), pol(rho + IMP_H, a1 - IMP_D, L)
    wedge = Polygon([p1, p2, pol(rho + PAL_W + 0.8, a1 - IMP_D, L)] + _arc(L, rho + PAL_W + 0.8, a1 - IMP_D, a1 + 4.0)[1:]
                    + _arc(L, rho, a1 + 4.0, a1)[1:-1]).buffer(0)       # 안쪽은 원호 그대로(잠금면을 바꾸지 않게)
    pb = unary_union([pb, wedge])
    imp = LineString([p1, p2])
    IMPFACE["B"] = rot(imp, +LAM_B, *L)
    return rot(pa, -LAM_B, *L), rot(pb, +LAM_B, *L), rot(la, -LAM_B, *L), rot(lb, +LAM_B, *L)


IMPFACE = {}


def along(s, off=0.0):
    d = (math.cos(math.radians(AX0)), math.sin(math.radians(AX0)))
    n = (d[1], -d[0])
    return (L[0] + s * d[0] + off * n[0], L[1] + s * d[1] + off * n[1])


FORK_IN = LA - RPIN - PIN_RR - 0.6           # 홈 바닥
def _exit_dist():
    """레버가 받침 각(LAM_B)에 이를 때 핀 가운데 ~ 레버 축 거리"""
    lo, hi = 0.0, 90.0
    for _ in range(50):
        m = (lo + hi) / 2
        p = pol(RPIN, GAM_PIN + m, A)
        if abs(_ang(p, L) - AX0) < LAM_B:
            lo = m
        else:
            hi = m
    return math.dist(pol(RPIN, GAM_PIN + lo, A), L)


FORK_OUT = _exit_dist() - 0.6                # 갈래 끝 — 레버가 받침에 닿기 조금 전에 핀이 홈을 빠져나감(갈래에 걸리지 않게)


@lru_cache(None)
def lever_layers():
    """{'L2': 팔레트 A·B(+받침 기둥), 'L3': 레버 판(허브·팔·포크·꼬리)} — λ = 0"""
    pa, pb, la, lb = pallets()
    hub = Point(*L).buffer(HUB, 48)
    arm = Polygon([along(0, -3.5), along(FORK_IN, -SLOT_HW - PRONG), along(FORK_OUT, -SLOT_HW - PRONG), along(FORK_OUT, -SLOT_HW),
                   along(FORK_IN, -SLOT_HW), along(FORK_IN, SLOT_HW), along(FORK_OUT, SLOT_HW), along(FORK_OUT, SLOT_HW + PRONG),
                   along(FORK_IN, SLOT_HW + PRONG), along(0, 3.5)])
    # 꼬리: 받침 핀이 지나는 홈(레버가 ±LAM_B 에서 홈 벽이 핀에 닿음)
    rb, ab = math.dist(L, BANK), _ang(BANK, L)
    half = LAM_B + math.degrees(math.asin(2.4 / rb))
    slot = Polygon(_arc(L, rb - 2.9, ab - half, ab + half) + _arc(L, rb + 2.9, ab + half, ab - half))
    tail = Polygon(_arc(L, 2.0, ab - half - 24, ab + half + 24) + _arc(L, rb + 5.2, ab + half + 24, ab - half - 24)).difference(slot)
    # 팔레트까지 받치는 팔(L3) — 바퀴 앞을 지나 팔레트 위로
    ca, cb = pa.centroid.coords[0], pb.centroid.coords[0]
    sup = unary_union([LineString([L, ca]).buffer(3.0, 16), LineString([L, cb]).buffer(3.0, 16), pa.buffer(0.8), pb.buffer(0.8)])
    L3 = unary_union([hub, arm, tail, sup]).buffer(0.6, 16).buffer(-0.6, 16)
    L3 = L3.difference(slot)
    L3 = L3.difference(Polygon([along(FORK_IN, -SLOT_HW), along(FORK_OUT + 3, -SLOT_HW), along(FORK_OUT + 3, SLOT_HW), along(FORK_IN, SLOT_HW)]))
    return {"L2": unary_union([pa, pb]), "L3": L3}


def lever_plan():
    return lever_layers()["L3"].difference(P.round_hole(*L))


# ═════════════ 움직임 계산 ═════════════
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


def _T(dx, dy):
    return (1, 0, 0, 1, dx, dy)


class Model:
    def __init__(self):
        self.wl = Polygon(wheel_outline().exterior)
        shapely.prepare(self.wl)
        self.imp = impulse_roller()
        lay = lever_layers()
        self.pal = lay["L2"]
        self.lev = lay["L3"]
        self.pin = Point(*pol(RPIN, GAM_PIN)).buffer(PIN_RR, 32)

    def hit_wheel(self, phi, psi, lam):
        m = _mul(_M(-phi, (0, 0)), _T(-W[0], -W[1]))
        if shapely.intersects(self.wl, _tf(self.imp, _mul(m, _mul(_T(*A), _M(psi, (0, 0)))))):
            return "C"
        g = _tf(self.pal, _mul(m, _M(lam, L)))
        if shapely.intersects(self.wl, g):
            # 어느 팔레트인가
            pa, pb, _, _ = pallets()
            return "A" if shapely.intersects(self.wl, _tf(pa, _mul(m, _M(lam, L)))) else "B"
        return None

    def pin_hit(self, psi, lam):
        p = _tf(self.pin, _mul(_T(*A), _M(psi, (0, 0))))
        return shapely.intersects(p, _tf(self.lev, _M(lam, L)))

    def lever_of(self, psi, lam):
        """핀이 포크를 밀면 레버가 비켜 돈다(받침 ±LAM_B 안에서). 못 비키면 걸림"""
        if not self.pin_hit(psi, lam):
            return lam, False
        best = None
        for sg in (+1, -1):
            lo, hi = 0.0, None
            d = 0.0
            while d < 2 * LAM_B + 1:
                d += 0.2
                if not self.pin_hit(psi, lam + sg * d):
                    hi = d
                    break
                lo = d
            if hi is None:
                continue
            for _ in range(20):
                m = (lo + hi) / 2
                if self.pin_hit(psi, lam + sg * m):
                    lo = m
                else:
                    hi = m
            if abs(lam + sg * hi) > LAM_B + 0.05:
                continue                      # 받침을 넘어야 비킨다 → 그쪽으로는 못 감
            hi = min(hi, LAM_B - sg * lam) if abs(lam + sg * hi) > LAM_B else hi
            if best is None or hi < abs(best):
                best = sg * hi
        if best is None:
            return lam, True
        return lam + best, False

    def push_lever(self, phi, psi, lam, dphi):
        """바퀴를 phi 로 돌릴 때 B 에서 비키려면 레버를 얼마나 반시계로 돌려야 하나 — G 배 안이고 핀·받침에 안 걸리면 그 각"""
        lim = 2.5 * dphi + 0.02
        if self.hit_wheel(phi, psi, lam + lim) == "B" or lam + lim > LAM_B:
            return None
        lo, hi = 0.0, lim
        for _ in range(16):
            m = (lo + hi) / 2
            if self.hit_wheel(phi, psi, lam + m) == "B":
                lo = m
            else:
                hi = m
        if self.pin_hit(psi, lam + hi) or self.hit_wheel(phi, psi, lam + hi):
            return None
        self.lever_push = getattr(self, "lever_push", 0.0) + hi
        return lam + hi

    def run(self, phi0=0.0, t1=4.6, dt=0.002, sc=0.1):
        phi, lam = phi0, LAM_B
        rows, jam, runaway, pinjam = [], False, False, False
        self.recoil = 0.0
        t = 0.0
        while t <= t1 + 1e-9:
            psi = psi_of(t)
            lam, pj = self.lever_of(psi, lam)
            pinjam |= pj
            who = self.hit_wheel(phi, psi, lam)
            pushed = 0.0
            if who:
                d = 0.0
                while d < 3.0 and self.hit_wheel(phi - d, psi, lam) == "C":
                    d += 0.02
                if d < 3.0 and not self.hit_wheel(phi - d, psi, lam):
                    phi -= d
                    pushed = d
                else:
                    b = 0.0
                    while b < 8.0 and self.hit_wheel(phi + b, psi, lam):
                        b += 0.002
                    phi += b
                    self.recoil = max(self.recoil, b)
                    jam |= b > 0.05
            lo, hi, d = 0.0, None, 0.0
            while d < PITCH:
                d = min(d + sc, PITCH)
                h = self.hit_wheel(phi - d, psi, lam)
                if h == "B":
                    # 이가 B 의 충격 면을 밀면 레버가 반시계로 비켜 돈다(핀·받침이 허락하는 만큼)
                    nl = self.push_lever(phi - d, psi, lam, sc)
                    if nl is not None:
                        lam = nl
                        lo = d
                        continue
                if h:
                    hi = d
                    break
                lo = d
            if hi is None:
                runaway, adv = True, PITCH
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if self.hit_wheel(phi - m, psi, lam):
                        hi = m
                    else:
                        lo = m
                adv = lo
            phi -= adv
            who = self.hit_wheel(phi - 0.05, psi, lam)
            if who is None and not runaway:
                pass
            rows.append((round(t, 6), psi, phi, lam, who, pushed, getattr(self, "lever_push", 0.0)))
            t += dt
        return rows, jam or pinjam, runaway


RECOIL = {}


@lru_cache(None)
def simulate():
    M = Model()
    rows, jam, run = M.run()
    RECOIL["max"] = M.recoil
    return tuple(rows), jam, run


def events():
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ccw = [r for r in sec if r[0] < 3.0]
    cw = [r for r in sec if r[0] >= 3.0]
    c_rows = [r for r in sec if r[4] == "C"]
    rel_a = next((r for r in ccw if r[2] < sec[0][2] - 0.05), None)
    rel_b = next((r for r in cw if r[2] < cw[0][2] - 0.05), None)
    return dict(sec=sec, ccw=ccw, cw=cw, c_rows=c_rows, rel_a=rel_a, rel_b=rel_b,
                d_ccw=sec[0][2] - cw[0][2], d_cw=cw[0][2] - sec[-1][2])


# ═════════════ 레고·조립 ═════════════
def _lever_make():
    """뽑는 자세: 판(L3)이 바닥, 팔레트(L2)가 위. 끼울 때 뒤집어 팔레트가 뒤로 가므로 앞에서 본 모양의 좌우 거울 꼴로 만든다."""
    lay = lever_layers()
    mir = lambda g: affinity.scale(g, -1.0, 1.0, origin=L)   # noqa: E731
    body = CM.layers([(mir(lay["L3"]), 0, T), (mir(lay["L2"]), T - 0.01, 2 * T)])
    return body - CM.prism(P.round_hole(*L), -1.0, 2 * T + 1.0)


def _wheel_make():
    return CM.layers([(wheel_plan(), 0, T)])


def _roller_make():
    return CM.layers([(roller_plan(impulse_roller()), 0, T), (pin_roller(), T - 0.01, 2 * T - 0.5)])


PARTS = [
    dict(file=f"{NO}-escape-wheel.stl", label="탈진 바퀴(이 7)", count=1, make=_wheel_make, probe=None),
    dict(file=f"{NO}-roller.stl", label="롤러(팔레트 C + 롤러 핀)", count=1, make=_roller_make, probe=None),
    dict(file=f"{NO}-lever.stl", label="레버(포크 + 위 팔레트 A + 아래 팔레트 B·충격 면)", count=1, make=_lever_make, probe=[]),
]


# ═════════════ 조립 자리(단계 그림·겹침 검사용, 틀 좌표 mm) ═════════════
# x 오른쪽, y 뒤(앞 = −y), z 위. 앞에서 본 그림(위 2D)의 (x, 세로) = (x, z). 틀 구멍 (0,0) = (0, 4, 0).
# 층(뒤 → 앞): 바퀴 축 부시 [8, 16] → 틀·도르래 [0, 8] → 가로 빔 [−8, 0] → 바퀴·롤러 원판·팔레트 [−16, −8]
#   → 레버 판·롤러 핀 [−24, −16] → 12이·36이 기어 [−32, −24] → 2칸 빔 [−40, −32] → 진자 7칸 빔 [−48, −40]
FT = HOL.THICK
FRAME = HOL.Frame("frame11x15", at=(0.0, FT / 2, 0.0), i="+x", j="+z")   # 세운 11×15 틀(긴 변이 세로), 구멍 축 y
BEAM_Z = (48.0, 80.0)               # 아래·위 가로 빔(왼변·오른변 7·11번)
Y_BACK = -FT                        # 가로 빔 앞면 = 바퀴·롤러 뒷면
Y_LEV = -8.2                        # 레버 뒷면(팔레트 층 [−16, −8.2], 판 [−23.8, −16])
AX_W = (16.0, -16.0)                # 바퀴 4칸 축: 뒤 부시 [8, 16] → 도르래 → 빔 → 바퀴
AX_L = (0.0, -32.0)                 # 레버 4칸 축: 빔 → 부시 → 레버 판 → 부시
AX_A = (0.0, -40.0)                 # 밸런스 5칸 축: 빔 → 롤러 → 부시 → 12이 → 부시
AX_P = (0.0, -48.0)                 # 진자 6칸 축: 빔 → 부시 2 → 36이 → 2칸 빔 → 7칸 빔(앞면에서 끝남)
BUSHES = {"W": [12.0], "L": [-12.0, -27.8], "A": [-20.0, -36.0], "P": [-12.0, -20.0]}   # 부시 가운데 y
Y_G = -28.0                         # 12이·36이 기어 가운데
Y_B2, Y_B7 = -36.0, -44.0           # 2칸 빔·진자 7칸 빔 가운데
BANK_Y = (0.0, -24.0)               # 받침 3칸 핀: 빔 → 팔레트 층 → 레버 꼬리 홈
PUL_Y = (7.9, 0.1)                  # 901 큰 도르래(틀 안 빈칸)
BAND_PIN = ("윗변", 3)               # 고무줄 거는 핀(뒤로 반 나옴)
BOB_HOLE = 6                        # 추를 거는 진자 7칸 빔 구멍
BOB_DROP = (8.0, 40.0)              # 추(고리 포함): 구멍 아래 8 ~ 40 mm (그림과 같은 어림)
FOOT_N = (2, 10)                    # 발 핀: 아랫변 2·10번(위아래로 뚫린 옆 구멍)
RIM_Z = -STUD / 2                   # 틀 아랫변 바닥 z −4
FOOT_Z = RIM_Z - FT / 2             # 발 빔 가운데 −8
DESK = RIM_Z - FT                   # 책상 −12
FOOT_YC = FT / 2                    # 발 핀(틀 가운데 면) y 4 = 발 7칸 빔 맨 뒤(7번) 구멍
FOOT_Y = (FOOT_YC - 6 * STUD, FOOT_YC)   # 발 빔 끝 구멍 y −44 ~ 4 (앞으로 길게)
STR_PT = (W[0] - (CM.PUL_R["big"] - CM.PUL_DEPTH), FT / 2)   # 끈이 도르래 왼쪽에서 위로 떠나는 곳(x, y)
KNOT = (STR_PT[0], 12.0, 92.0)      # 끈 끝 = 고무줄 고리(틀 뒤)


def foot_x():
    return tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)


def band_pin_c():
    return tuple(FRAME.out(*BAND_PIN, FT / 2, "+y"))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    out = [(f"가로 빔 핀 {s} {n}번", (s, n), "y") for s in ("왼변", "오른변") for n in (7, 11)]
    out += [("고무줄 거는 핀", BAND_PIN, "y")] + [(f"발 핀 아랫변 {n}번", ("아랫변", n), "z") for n in FOOT_N]
    return out


def _to_world(m, y_back):
    """앞에서 본 그림 좌표(x, 세로, h)의 입체 → 틀 좌표. h = 0 이 y_back(뒤), h 가 늘면 앞으로(돌림, 거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (0.0, y_back, 0.0)))


def wheel_at(phi):
    return _to_world(_wheel_make().rotate((0, 0, phi)).translate((W[0], W[1], 0)), Y_BACK)


def roller_at(psi):
    return _to_world(_roller_make().rotate((0, 0, psi)).translate((A[0], A[1], 0)), Y_BACK)


def lever_at(lam):
    """팔레트(L2) 가 뒤(y −8.2 ~ −16), 판(L3) 이 앞 — 뽑은 STL(_lever_make)을 뒤집은 것과 같은 입체"""
    lay = lever_layers()
    body = CM.layers([(lay["L2"], 0, T), (lay["L3"], T - 0.01, 2 * T)]) - CM.prism(P.round_hole(*L), -1.0, 2 * T + 1.0)
    return _to_world(body.translate((-L[0], -L[1], 0)).rotate((0, 0, lam)).translate((L[0], L[1], 0)), Y_LEV)


def pulley_at():
    return CM.pulley("big").transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (W[0], PUL_Y[0], W[1])))


def pend_angle(psi):
    return -psi / GEAR


def pend_holes(psi):
    """진자 7칸 빔 구멍 1~7 (x, z) — 1번이 진자 축"""
    pe = pend_angle(psi)
    return [pol(STUD * k, -90 + pe, PX) for k in range(7)]


POSE_T = 2.5                        # 그림 자세: 진자가 가운데를 지날 때(밸런스 0°)


def pose(t=POSE_T):
    rows, _, _ = simulate()
    r = min(rows, key=lambda q: abs(q[0] - t))
    return r[1], r[2], r[3]          # psi, phi, lam


# ── 겹침 검사 입체 ──
def _beam_solid(p0, p1, y0, y1, n, holes="y"):
    """곧은 빔: 끝 구멍 p0·p1 (x, z) 를 잇고 두께 y0 ~ y1(구멍 축 y). holes='z' 면 p 가 (x, y) 이고 z0~z1 두께(눕힌 빔)"""
    def P3(p, t):
        return (p[0], t, p[1]) if holes == "y" else (p[0], p[1], t)
    a = SD.cylinder(P3(p0, y0), P3(p0, y1), 3.6)
    b = SD.cylinder(P3(p1, y0), P3(p1, y1), 3.6)
    m = mf.Manifold.batch_hull([a, b])
    for k in range(n):
        q = (p0[0] + (p1[0] - p0[0]) * k / (n - 1), p0[1] + (p1[1] - p0[1]) * k / (n - 1))
        m = m - SD.cylinder(P3(q, min(y0, y1) - 1), P3(q, max(y0, y1) + 1), 2.45)
    return m


def _ax(c, ys, r=2.4):
    return SD.cylinder((c[0], ys[0], c[1]), (c[0], ys[1], c[1]), r)


def _ring(c, yc, h, ro, ri=2.45):
    return SD.tube((c[0], yc + h / 2, c[1]), (c[0], yc - h / 2, c[1]), ro, ri)


@lru_cache(None)
def static_solids():
    """움직이지 않는 레고·도르래(진자 쪽은 따로)"""
    fx = foot_x()
    out = [("틀", SD.frame(FRAME))]
    for z in BEAM_Z:
        out.append((f"가로 빔 z{z:.0f}", _beam_solid((0.0, z), (80.0, z), -FT, 0.0, 11)))
        for x in (0.0, 80.0):
            out.append((f"빔 핀 x{x:.0f} z{z:.0f}", _ax((x, z), (FT, -FT))))
    out += [("바퀴 축", _ax(W, AX_W)), ("레버 축", _ax(L, AX_L)), ("밸런스 축", _ax(A, AX_A)), ("진자 축", _ax(PX, AX_P)),
            ("받침 3칸 핀", _ax(BANK, BANK_Y)), ("901 큰 도르래", pulley_at()),
            ("12이 기어", _ring(A, Y_G, FT, 6 - 1.25)), ("36이 기어", _ring(PX, Y_G, FT, 18 - 1.25))]
    for k, ys in BUSHES.items():
        c = {"W": W, "L": L, "A": A, "P": PX}[k]
        out += [(f"부시 {k} y{y:.0f}", _ring(c, y, FT, 3.6)) for y in ys]
    bp = band_pin_c()
    out.append(("고무줄 핀", SD.cylinder((bp[0], bp[1] - FT, bp[2]), (bp[0], bp[1] + FT, bp[2]), 2.4)))
    for x in fx:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, DESK), (x, FOOT_YC, RIM_Z + FT), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0]), (x, FOOT_Y[1]), DESK, RIM_Z, 7, holes="z")))
    return out


def moving_solids(psi, phi, lam):
    h = pend_holes(psi)
    return [("탈진 바퀴", wheel_at(phi)), ("롤러", roller_at(psi)), ("레버", lever_at(lam)),
            ("2칸 빔", _beam_solid(h[0], h[1], Y_B2 + 4, Y_B2 - 4, 2)), ("진자 7칸 빔", _beam_solid(h[0], h[6], Y_B7 + 4, Y_B7 - 4, 7)),
            ("진자 핀", _ax(h[1], (Y_B7 - 4, Y_B2 + 4)))]


ALLOWED = {("바퀴 축", "탈진 바퀴"), ("바퀴 축", "901 큰 도르래"), ("밸런스 축", "롤러"),   # 십자 구멍에 꿴 축(구멍을 둥글게 어림하지 않아서)
           ("12이 기어", "36이 기어")}


def overlaps(n_pose=6):
    st = static_solids()
    rows = events()["sec"]
    poses = [pose()] + [(r[1], r[2], r[3]) for r in rows[:: max(1, len(rows) // n_pose)]]
    bad, worst, cnt = [], 0.0, 0
    seen = set()

    def one(a, ma, b, mb, tag=""):
        nonlocal worst, cnt
        if (a, b) in ALLOWED or (b, a) in ALLOWED:
            return
        v, hit = SD.overlap(ma, mb)
        cnt += 1
        worst = max(worst, v)
        if hit and (a, b) not in seen:
            seen.add((a, b))
            bad.append(f"{a}↔{b}{tag} {v:.2f}")
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            one(*st[i], *st[j])
    for k, (psi, phi, lam) in enumerate(poses):
        mv_ = moving_solids(psi, phi, lam)
        for i in range(len(mv_)):
            for j in range(i + 1, len(mv_)):
                if {mv_[i][0], mv_[j][0]} <= {"2칸 빔", "진자 7칸 빔", "진자 핀"}:
                    continue          # 진자끼리는 한 몸(핀으로 이음)
                one(*mv_[i], *mv_[j], f"(자세 {k})")
            for q in st:
                one(*mv_[i], *q, f"(자세 {k})")
    return bad, worst, cnt

GUIDE = dict(
    principle=("밸런스(진자로 돌림)가 반시계로 돌 때는 롤러 핀이 레버를 젖혀 위 팔레트 A 가 이를 놓고, 풀린 바퀴의 이가 밸런스 롤러의 팔레트 C 를 곧바로 밀어 힘을 줘요(크로노미터처럼). "
               "그다음 이는 아래 팔레트 B 에 걸려요. 시계로 돌아올 때는 핀이 레버를 되젖혀 B 가 놓고, 그 이가 B 의 비스듬한 충격 면을 밀어 레버를 더 젖히면 "
               "레버 포크가 롤러 핀을 밀어 밸런스에 반대쪽 힘을 줘요(레버처럼). 그다음 이는 A 에 걸려요. 힘을 줄 때마다 바퀴는 한 번 풀리고 한 번 잠겨요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam11", 2, "가로 빔(아래·위)"), ("pin", 8, "가로 빔 4·고무줄 걸이 1·진자 1·발 2"), ("pin3", 1, "받침 핀"),
          ("axle4", 2, "바퀴 축·레버 축"), ("axle5", 1, "밸런스 축"), ("axle6", 1, "진자 축"), ("bush", 7),
          ("gear12", 1, "밸런스 축"), ("gear36", 1, "진자 축"), ("beam2", 1, "진자를 축에 묶음"), ("beam7", 3, "진자 1·발 2"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요(아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변은 아래부터 1~15번, 홀수 번만 앞뒤로 뚫림). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 맨 뒤 구멍을 끼워 앞으로 길게 나온 발로 써요. "
        "11칸 빔(자홍) 두 개를 틀 앞에 가로로 대고 아래 빔은 왼변·오른변 7번, 위 빔은 11번 구멍에 핀(검정)으로 꽂아요. 빔 구멍은 왼쪽부터 1~11번. 아래 빔 9번에 3칸 핀(파랑)을 앞으로 꽂아 받침 핀으로 써요.",
        "4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 아래 빔 4번 → 탈진 바퀴 차례로 꽂아요(이끝이 시계 방향으로 앞서게).",
        "4칸 축을 뒤에서 아래 빔 8번 → 부시 → 레버(팔레트가 뒤, 판이 앞) → 부시 차례로 꽂아요. 레버 꼬리 홈에 받침 핀이 들어가고, 위 팔레트 A·아래 팔레트 B 가 바퀴 오른쪽 이 사이로 들어가요.",
        "5칸 축(연회색)을 뒤에서 위 빔 6번 → 롤러(팔레트 C 원판이 뒤, 롤러 핀이 앞으로 서서 레버 포크 홈에 들어감) → 부시 → 12이 기어(검정) → 부시 차례로 꽂아요. 6칸 축(빨강)을 뒤에서 위 빔 9번 → 부시 2개 → 36이 기어 → 2칸 빔 → 7칸 빔(1번 구멍) 차례로 꽂고, 2칸 빔 둥근 구멍과 7칸 빔 2번 구멍을 핀으로 이어요. 7칸 빔 6번 구멍에 50 g 추를 걸어요(추가 발 위로 지나가요).",
        "진자가 가운데일 때 롤러 핀이 포크 홈 한가운데, 팔레트 C 가 바퀴 쪽(왼쪽 아래)을 보게 맞춰요. 윗변 3번 구멍(앞뒤로 뚫림)에 핀(검정)을 꽂아 뒤로 반 나오게 하고, 끈을 도르래에 반시계로 3바퀴 감아(끈이 도르래 왼쪽에서 위로) 노랑 고무줄로 그 핀에 걸어요. 진자를 ±25° 쯤 흔들어 봐요.",
    ],
    ask=["반시계로 갈 때와 시계로 갈 때 밸런스는 각각 어디로 힘을 받나요(C 로 곧바로 / 레버를 거쳐)?",
         "314 레버 크로노미터와 견주면 무엇이 더해졌나요? 아래 팔레트 B 의 모양을 살펴봐요."],
    note="바퀴는 그대로(바닥에 닿았던 면이 뒤), 롤러는 원판을 바닥에 두면 롤러 핀이 위로 서요. 레버는 판을 바닥에 두면 팔레트 A·B 가 위로 서서 지지대가 필요 없어요. "
         "레버는 뒤집어 팔레트가 뒤로 가게 끼우므로 STL 은 앞에서 본 그림의 좌우 거울 꼴이에요(뒤집으면 그림과 같아져요).",
    common=["901"],
    simplify=["책의 밸런스 바퀴와 머리카락 태엽 대신, 레고 진자를 36이 : 12이 기어로 3배 키워 밸런스 축을 돌려요(진자 ±25° → 밸런스 ±75°, 책 ±220°).",
              "이 12개 대신 7개로 줄였어요. 밸런스가 돌아올 때 팔레트 C 가 두 잠김 자리 모두에서 이 사이로 지나가려면 이 사이가 넓어야 해요. 그래서 크로노미터 쪽 36°, 레버 쪽 15.4°(책 16°·14°)예요.",
              "판화의 앵커는 바퀴를 네모 틀로 감싸지만, 여기서는 레버 하나에 위·아래 팔레트를 달았어요. 레버가 꼬리 홈의 받침 핀(±10°)으로만 막히고, 안전 롤러는 넣지 않았어요.",
              "책의 태엽 대신 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요."],
)


# ═════════════ 그림 ═════════════
def _gear(z, deg):
    g = CM.involute_gear(z, 1.0).difference(P.cross_hole(0, 0, 4.8, 1.8))
    return rot(g, deg, 0, 0)


def _scene(f, row, title, gears=True):
    t, psi, phi, lam, who = row[:5]
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    for yy in (48, 80):
        g, pts = beam(11, 0, yy)
        f.lego(g, "beam11", 0.45, 0.8)
    for x in foot_x():
        f.lego(box(x - 3.6, DESK, x + 3.6, RIM_Z), "beam7", 0.45, 0.9, dash="4 2")
    f.line(-12, DESK, 92, DESK, "dim")
    bx = band_pin_c()[0]
    f.path(Point(*W).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(STR_PT[0], W[1]), (STR_PT[0], KNOT[2])], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(STR_PT[0], KNOT[2]), (bx, 110)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(bx, 112)
    lay = lever_layers()
    f.printed(rot(lay["L2"], lam, *L), 1.0, "hp")
    f.printed(mv(rot(wheel_plan(), phi, 0, 0), *W), 0.85)
    f.axle(*W, phi, key="axle4")
    f.printed(mv(rot(roller_plan(impulse_roller()), psi, 0, 0), *A), 1.0)
    f.printed(rot(lever_plan(), lam, *L), 0.55, "hp2", sw=1.0)
    f.pin(*BANK, "pin3")
    f.printed(mv(rot(pin_roller(), psi, 0, 0), *A), 1.0, "hp2")
    f.axle(*L, lam, key="axle4")
    if gears:
        f.lego(mv(_gear(12, psi), *A), "gear12", 0.3, 0.8)
        pend = -psi / GEAR
        f.lego(mv(_gear(36, pend + 5), *PX), "gear36", 0.25, 0.8)
        g7, _ = beam(7, 0, 0, -90)
        f.lego(mv(rot(g7, pend, 0, 0), *PX), "beam7", 0.8, 0.9)
        bob = pol(STUD * (BOB_HOLE - 1), -90 + pend, PX)
        f.line(bob[0], bob[1], bob[0], bob[1] - BOB_DROP[0], "dim")
        f.path(box(bob[0] - 9, bob[1] - BOB_DROP[1], bob[0] + 9, bob[1] - BOB_DROP[0]).buffer(2), "#9ca3af", "#374151", 1.0, op=0.6)
        f.text(bob[0], bob[1] - 26, "50 g", "n")
        f.axle(*PX, pend, key="axle6")
    f.axle(*A, psi, key="axle5")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 22, title, "t", px=True)


def _chart(f, x0, y0, w, h):
    ev = events()
    sec = ev["sec"]
    ph0 = sec[0][2]
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#f8fafc" stroke="#cbd5e1"/>')
    mid = y0 + h * 0.5
    sx = w / 2.0
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[1] / AMP * h * 0.42:.1f}" for r in sec[::6])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#64748b" stroke-width="1.4"/>')
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{mid - r[3] / LAM_B * h * 0.3:.1f}" for r in sec[::3])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{C["red"]}" stroke-width="1.3" stroke-dasharray="4 2"/>')
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + 8 + (ph0 - r[2] + 1) * (h - 16) / (PITCH + 2):.1f}" for r in sec[::3])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 밸런스 각(±{AMP:.0f}°)  빨강: 레버 각(±{LAM_B:.0f}°)  주황: 바퀴가 나아간 각(아래로, 한 번 오갈 때 {PITCH:.1f}° = 반시계 {ev['d_ccw']:.1f}° + 시계 {ev['d_cw']:.1f}°)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안) — 앞 절반: 반시계(C 로 힘), 뒤 절반: 시계(레버로 힘)", "s", px=True)


def draw():
    out = []
    ev = events()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 탈진 바퀴 + 롤러(팔레트 C·롤러 핀) + 레버(포크·위 팔레트 A·아래 팔레트 B 와 충격 면)", "h", "start", px=True)
    f.at(120, 190, 2.4)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R, -R - 6, R, -R - 6, f"이끝 지름 {2 * R:.0f}", (0, 15))
    f.text(120, 100, "이 7개(끝이 시계 방향으로 앞섬)", "s", px=True)
    f.at(330, 160, 5.5)
    f.printed(roller_plan(impulse_roller()), 1.0, "hp2")
    f.printed(pin_roller(), 1.0, "hp")
    cross_mark(f, 0, 0)
    f.text(330, 160 + 5.5 * 11 + 18, "롤러: 팔레트 C(원판 층) + 롤러 핀(앞 층)", "s", px=True)
    f.text(330, 160 + 5.5 * 11 + 32, f"C 끝 반지름 {RC_TIP:.1f}, 핀 지름 {2 * PIN_RR:.0f}(축에서 {RPIN:.0f})", "s", px=True)
    lay = lever_layers()
    lp = lever_plan()
    x0, y0, x1, y1 = lp.union(lay["L2"]).bounds
    sc = 4.2
    f.at(560 - sc * x0, 60 + sc * y1, sc)
    f.printed(lp, 0.75, "hp2")
    f.printed(lay["L2"], 1.0, "hp", sw=1.4)
    pa, pb, la, lb = pallets()
    f.polyline(list(la.coords), C["red"], 2.6)
    f.polyline(list(lb.coords), C["red"], 2.6)
    f.polyline(list(IMPFACE["B"].coords), C["blue"], 2.8)
    round_mark(f, *L)
    f.label(*pa.centroid.coords[0], pa.centroid.x - 8, pa.centroid.y + 8, "팔레트 A", "end", "s")
    f.label(*pb.centroid.coords[0], pb.centroid.x - 8, pb.centroid.y - 6, "팔레트 B", "end", "s")
    f.label(*along(FORK_OUT - 1.5), *along(FORK_OUT + 6, -8), "포크", "start", "s")
    f.label(*BANK, BANK[0] + 6, BANK[1] - 9, "받침 핀 홈", "start", "s")
    f.text(*f.xy(L[0] + 2, L[1] + 7), "레버 축", "s", px=True)
    notes(f, 410, [
        "위 팔레트 A·아래 팔레트 B(진한 빗금, 레버 뒤 층)의 잠금면(빨강)은 레버 축 중심 원호라 잠긴 동안 이가 레버를 밀지 못해요.",
        f"아래 팔레트 B 끝의 충격 면(파랑, {IMP_D:.0f}°): B 가 놓은 이가 이 면을 밀어 레버를 더 젖히고, 레버 포크가 롤러 핀을 밀어 밸런스에 힘을 줘요(시계 쪽).",
        f"포크 홈(폭 {2 * SLOT_HW:.1f})에 롤러 핀(지름 {2 * PIN_RR:.0f})이 들어와 레버를 ±{LAM_B:.0f}° 젖혀요. 꼬리 홈의 받침 핀이 그 이상 못 가게 막아요.",
        "반시계 쪽 힘은 롤러의 팔레트 C 가 바퀴 이에 바로 밀려서 받아요. 시계로 돌아올 때 C 는 이 사이를 지나가요.",
    ], x=20)
    _chart(f, 20, 530, 840, 110)
    f.h = 680
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    sec = ev["sec"]
    c = ev["c_rows"]
    r1 = c[len(c) // 3] if c else sec[len(sec) // 4]
    bi = [r for r in ev["cw"] if r[4] == "B" and ev["rel_b"] and r[0] >= ev["rel_b"][0]]
    r2 = bi[len(bi) // 2] if bi else min((r for r in ev["cw"]), key=lambda r: abs(r[1] - 0.0))
    f = Fig(880, 820)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(레버 판은 반투명, 진자·기어는 왼쪽 그림에만)", "h", "start", px=True)
    f.at(60, 395, 2.45)
    _scene(f, r1, "반시계: A 가 놓고 이가 C 를 바로 밀어 힘을 줌")
    hole_tag(f, 24, 48, "아래 빔 4번", dx=-4, dy=-8)
    hole_tag(f, 56, 48, "8번", dx=2, dy=-8)
    hole_tag(f, 40, 80, "위 빔 6번", dx=-12, dy=9)
    f.at(500, 395, 2.45)
    _scene(f, r2, "시계: B 가 놓은 이가 충격 면을 밀어 레버 → 핀으로 힘", gears=False)
    y = notes(f, 470, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → 가로 빔 → 바퀴·충격 롤러·레버 팔레트 A·B → 레버 판·롤러 핀 → 12이·36이 기어 → 진자.",
        "바퀴 축 = 아래 빔 4번, 레버 축 = 아래 빔 8번, 받침 핀 = 아래 빔 9번, 밸런스 축 = 위 빔 6번, 진자 축 = 위 빔 9번. 고무줄 핀 = 틀 윗변 3번(뒤).",
        "발: 틀 아랫변 2·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로, 7칸 빔 둘을 앞뒤로 눕혀 앞으로 길게(추가 발 위를 지나요).",
        f"한 번 오갈 때 바퀴는 이 하나({PITCH:.1f}°): 반시계로 갈 때 {ev['d_ccw']:.1f}°(C 로 힘), 시계로 올 때 {ev['d_cw']:.1f}°(B 충격 면 → 레버로 힘).",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "롤러(C + 핀)", "1개", roller_plan(impulse_roller())),
             ("print", "레버", "1개", lever_plan()),
             ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")), ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    ev = events()
    sec, ccw, cw = ev["sec"], ev["ccw"], ev["cw"]
    per = sec[0][2] - sec[-1][2]
    c = ev["c_rows"]
    c_span = (c[0][2] - c[-1][2]) if c else 0.0
    c_ccw = all(r[0] < 3.0 for r in c)
    ra, rb = ev["rel_a"], ev["rel_b"]
    pre = [r for r in ccw if ra is None or r[0] < ra[0] - 0.02]
    pre_spread = max(r[2] for r in pre) - min(r[2] for r in pre)
    midb = [r for r in sec if (ra and r[0] > ra[0] + 0.1) and (rb is None or r[0] < rb[0] - 0.02) and r[4] == "B" and r[3] < OVER_B - 1.5]
    b_spread = (max(r[2] for r in midb) - min(r[2] for r in midb)) if midb else 9
    pre_e = [r for r in ccw if ra is None or r[0] < ra[0]]
    edge_a = max(r[2] for r in pre_e) - min(r[2] for r in pre_e)
    cwb = [r for r in cw if rb and r[0] >= rb[0] and r[4] == "B"]
    lev_imp_deg = (cwb[-1][6] - cwb[0][6]) if cwb else 0.0
    b_imp_wheel = (cwb[0][2] - cwb[-1][2]) if cwb else 0.0
    n_rel = sum(1 for i in range(1, len(sec)) if sec[i - 1][4] in ("A", "B") and sec[i][4] not in (sec[i - 1][4],) and sec[i][4] in ("C", None, "A") and sec[i - 1][4] == "A") + (1 if rb else 0)
    n_lock = sum(1 for i in range(1, len(sec)) if sec[i][4] in ("A", "B") and sec[i - 1][4] not in ("A", "B"))
    n_lock += sum(1 for i in range(1, len(sec)) if sec[i][4] == "A" and sec[i - 1][4] == "B")
    lay = lever_layers()
    wl = wheel_outline()
    ovmax, pin_ov, c_gap = 0.0, 0.0, 9e9
    for r in sec[::3]:
        ww = mv(rot(wl, r[2], 0, 0), *W)
        ovmax = max(ovmax, ww.intersection(mv(rot(impulse_roller(), r[1], 0, 0), *A)).area, ww.intersection(rot(lay["L2"], r[3], *L)).area)
        pin_ov = max(pin_ov, mv(rot(pin_roller(), r[1], 0, 0), *A).intersection(rot(lay["L3"], r[3], *L)).area)
    for r in cw[::2]:
        c_gap = min(c_gap, mv(rot(wl, r[2], 0, 0), *W).distance(mv(rot(impulse_roller(), r[1], 0, 0), *A)))
    lev_imp = min(rot(lay["L3"], r[3], *L).distance(Point(*A).buffer(2.6)) for r in sec[::4])
    pal_imp = min(rot(lay["L2"], r[3], *L).distance(mv(rot(impulse_roller(), r[1], 0, 0), *A)) for r in sec[::4])
    bank_ov = max(Point(*BANK).buffer(2.4, 32).intersection(rot(lay["L3"], r[3], *L)).area for r in sec[::4])
    bank_touch = [Point(*BANK).buffer(2.4, 32).distance(rot(lay["L3"], s * LAM_B, *L)) for s in (+1, -1)]
    lams = [r[3] for r in sec]
    ring = Point(0, 0).buffer(R - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(q.length / 2 for q in polys(wl.intersection(ring)) if q.length < 30)
    lp = lever_plan()
    return [
        ("한 번 오갈 때 바퀴가 이 하나", abs(per - PITCH) < 0.05, f"{per:.3f}°"),
        ("크로노미터 쪽(반시계)·레버 쪽(시계) 나아간 각", abs(ev["d_ccw"] - DROP1) < 0.5 and abs(ev["d_cw"] - (PITCH - DROP1)) < 0.5,
         f"반시계 {ev['d_ccw']:.2f}°, 시계 {ev['d_cw']:.2f}°"),
        ("시계 쪽: 풀린 이가 B 충격 면을 밀어 레버를 젖힘(레버 → 핀으로 힘)", lev_imp_deg > 2.0 and b_imp_wheel > 2.0,
         f"이가 레버를 {lev_imp_deg:.2f}° 밀고 그동안 바퀴 {b_imp_wheel:.1f}°"),
        ("걸림·헛돎 없음(되튐 0.05° 아래, 핀이 갈래에 걸리지 않음)", not jam and not run, ("없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}") + f", 되튐 최대 {RECOIL.get('max', 0):.3f}°"),
        ("A 가 놓는 레버 각(가운데 근처)", ra is not None and abs(ra[3]) < 1.5, f"λ {ra[3]:+.2f}°, 밸런스 {ra[1]:+.1f}°" if ra else "없음"),
        ("B 가 놓는 레버 각(가운데를 조금 지나 — A 가 먼저 이 길에 들어간 뒤)", rb is not None and abs(rb[3] - OVER_B) < 1.0, f"λ {rb[3]:+.2f}°, 밸런스 {rb[1]:+.1f}°" if rb else "없음"),
        ("잠긴 동안 바퀴가 꼼짝 않음(A·B, 풀리기 직전 0.02 빼고)", pre_spread < 0.02 and b_spread < 0.02, f"A {pre_spread:.4f}°, B {b_spread:.4f}°(풀릴 때 모서리에서 A {edge_a:.3f}°)"),
        ("반시계 쪽 힘은 C 로 곧바로", c_span > 5.0 and c_ccw, f"밸런스 {c[0][1]:+.1f}° → {c[-1][1]:+.1f}° 동안 바퀴 {c_span:.1f}°" if c else "없음"),
        ("힘 한 번마다 풀림 한 번·잠김 한 번", n_rel == 2 and n_lock == 2, f"한 번 오갈 때 풀림 {n_rel}번, 잠김 {n_lock}번"),
        ("레버 각이 받침 ±10° 안", max(abs(x) for x in lams) <= LAM_B + 1e-6, f"{min(lams):+.2f}° ~ {max(lams):+.2f}°"),
        ("겹침(바퀴 × C·팔레트, 핀 × 레버)", ovmax < 1e-3 and pin_ov < 1e-3, f"{ovmax:.5f} / {pin_ov:.5f} mm²"),
        ("시계로 올 때 C 가 이 사이를 지남", c_gap >= 0.2, f"{c_gap:.2f} mm"),
        ("받침: ±10° 에서 홈 벽이 핀에 닿고 파고들지 않음", max(bank_touch) < 0.05 and bank_ov < 1e-3, f"닿음 {bank_touch[0]:.3f} / {bank_touch[1]:.3f} mm, 겹침 {bank_ov:.4f}"),
        ("레버 판 ~ 밸런스 축, 팔레트 ~ 충격 롤러", lev_imp >= 0.5 and pal_imp >= 0.5, f"{lev_imp:.2f} / {pal_imp:.2f} mm"),
        ("이 굵기(이끝 2 mm 안쪽)", tooth_w >= 2.0, f"{tooth_w:.2f} mm"),
        ("팔레트 C·롤러 핀·포크 갈래 굵기", 2 * C_HW >= 2.0 and 2 * PIN_RR >= 3.0 and PRONG >= 2.0, f"{2 * C_HW:.1f} / {2 * PIN_RR:.0f} / {PRONG:.1f} mm"),
        ("살 두께: 레버(2 mm 보다 얇은 곳·구멍 둘레)", thin_area(lp) < 1.0 and min_wall(lp) >= 2.0, f"{thin_area(lp):.2f} mm², {min_wall(lp):.2f} mm"),
        ("살 두께: 팔레트 두께, 롤러 구멍 둘레, 핀 ~ 원판 끝", PAL_W >= 2.0 and min_wall(roller_plan(impulse_roller())) >= 2.0 and RC0 - RPIN + PIN_RR >= 0.0,
         f"{PAL_W:.0f} mm, {min_wall(roller_plan(impulse_roller())):.2f} mm, 핀이 원판에 {RC0 - RPIN + PIN_RR:.1f} mm 얹힘"),
        ("살 두께: 바퀴 구멍 ~ 창", min_wall(wheel_plan()) >= 2.0, f"{min_wall(wheel_plan()):.2f} mm"),
        ("기어 맞물림 거리 = (12 + 36)/2", abs(math.dist(A, PX) - 24.0) < 1e-6, f"{math.dist(A, PX):.0f} mm"),
        ("바퀴 아래 ~ 책상", W[1] - R - DESK >= 3.0, f"{W[1] - R - DESK:.1f} mm"),
    ] + check3d()


def check3d():
    bad, worst, n = overlaps()
    fx = foot_x()
    # 축 길이: 꿴 것들 실제 두께
    need = {
        "바퀴 4칸 축(부시·도르래·빔·바퀴)": (AX_W, (BUSHES["W"][0] + FT / 2, Y_BACK - T), 4),
        "레버 4칸 축(빔·부시·레버 판·부시)": (AX_L, (0.0, BUSHES["L"][1] - FT / 2), 4),
        "밸런스 5칸 축(빔·롤러·부시·12이·부시)": (AX_A, (0.0, BUSHES["A"][1] - FT / 2), 5),
        "진자 6칸 축(빔·부시 2·36이·2칸 빔·7칸 빔)": (AX_P, (0.0, Y_B7 - FT / 2), 6),
    }
    ax_ok = all(abs(a[0] - a[1]) <= k * STUD + 1e-9 and a[0] >= s[0] - 1e-9 and a[1] <= s[1] + 0.25 for a, s, k in need.values())
    ax_txt = "; ".join(f"{nm} y {a[0]:.0f}~{a[1]:.0f}, 꿴 것 {s[0]:.1f}~{s[1]:.1f}" for nm, (a, s, k) in need.items())
    # 진자 추: 책상·발 위를 지나감
    pz = []
    for psi in np.linspace(-AMP, AMP, 31):
        b = pend_holes(psi)[BOB_HOLE - 1]
        pz.append((b[0], b[1] - BOB_DROP[1]))
    bob_low = min(z for _, z in pz)
    foot_top = RIM_Z
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    front = Y_B7 - 4.0 - 10.0               # 추 앞면 어림(진자 빔 앞면 −48, 추 반지름 10)
    return [
        FRAME.check_row(inserts()),          # 앞뒤로 꽂는 핀은 앞뒤 구멍에만, 발 핀은 아랫변 위아래 옆 구멍에(holes.py)
        ("레고·도르래·출력 부품끼리 겹치지 않음(그림 자세 + 한 번 오가는 동안 6 자세)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축 길이 = 꿴 것들 두께(축 끝이 남거나 모자라지 않음)", ax_ok, ax_txt),
        ("발 핀 길이 = 틀 아랫변 8 + 발 빔 8 (2칸 핀)", abs((RIM_Z + FT) - DESK - 2 * STUD) < 1e-9, f"z {DESK:.0f} ~ {RIM_Z + FT:.0f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 섬(앞 끝이 추보다 앞)", f0 <= Y_B7 and f1 >= FT / 2 + 3 and fx[1] - fx[0] >= 6 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 진자 빔·추 가운데 y {Y_B7:.0f}, 추 앞면 어림 {front:.0f}), 두 발 사이 {fx[1] - fx[0]:.0f} mm — 추 가운데 ~ 발 앞 끝 {Y_B7 - f0:.1f} mm, 뒤 끝은 틀 가운데 면보다 {f1 - FT / 2:.1f} mm 뒤"),
        ("진자 추(6번 구멍, 고리 포함 40 mm 어림)가 발·책상 위를 지나감(±75° 밸런스 = 진자 ±25°)", bob_low - foot_top >= 3.0,
         f"추 맨 아래 z {bob_low:.1f}, 발 빔 윗면 {foot_top:.0f}, 책상 {DESK:.0f}"),
    ]
