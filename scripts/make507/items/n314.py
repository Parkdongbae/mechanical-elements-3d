# 314 레버 크로노미터 탈진기 — 팔레트 A·B 와 레버는 296 레버 탈진기와 비슷하지만, A·B 는 탈진 바퀴를 잠그기만 하고 힘을 주지 않는다
# (두 잠금면이 모두 레버 축 L 을 중심으로 한 원호라 바퀴를 밀지도 끌지도 않음). 힘은 바퀴 이가 밸런스 롤러에 박힌 팔레트 C 를 바로 밀어 준다.
# 밸런스가 반시계로 돌 때 롤러 핀이 레버 포크를 쳐 레버를 시계 방향으로 젖히면 A 가 이를 놓고, 풀린 바퀴의 이가 C 를 밀어 밸런스에 힘을 준 뒤 B 에 걸린다.
# 돌아올 때는 핀이 포크를 반대로 쳐 B 가 놓고 바퀴가 조금 떨어져 A 에 걸린다 — 이때는 힘이 없다. 한 번 오갈 때 바퀴는 이 하나(45°): 힘 주는 쪽 36°, 다른 쪽 9°.
# 설계표: docs/mm507-sheets/314.md (밸런스 각만 시간표, 레버 각은 핀–포크 닿음, 바퀴 각은 이–팔레트·C 닿음)
# 밸런스는 313 처럼 레고 진자를 36이 : 12이 기어로 3배 키워 돌린다(진자 ±25° → 밸런스 ±75°).
# 받침: 11×15 틀 + 11칸 빔 둘(왼변·오른변 7번, 11번). 바퀴 축 W = 아래 빔 4번, 레버 축 L = 아래 빔 8번, 받침 핀 = 아래 빔 9번,
#   밸런스 축 A = 위 빔 6번, 진자 축 = 위 빔 9번, 고무줄 핀 = 틀 윗변 3번(전에 쓰던 2번은 옆 구멍).
# 층(뒤 → 앞): 도르래 → 틀 → 가로 빔 → 바퀴·충격 롤러(C)·레버의 팔레트 → 레버 판·롤러 핀 → 기어 → 진자.
import math
from functools import lru_cache

import shapely
from shapely import affinity

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403

NO = 314
NAME = "레버 크로노미터 탈진기"

W = (24.0, 48.0)            # 바퀴 축
A = (40.0, 80.0)            # 밸런스 축
PX = (64.0, 80.0)           # 진자 축(36이)
L = (56.0, 48.0)            # 레버 축
BANK = (64.0, 48.0)         # 받침 핀(레버 꼬리 홈 안)
GEAR = 3.0
Z = 8
PITCH = 360.0 / Z           # 45°
R, HT = 28.0, 8.0
RR = R - HT
TIP_R = 0.8
B_OFF = 13.0
TH_A = 34.0                 # A 에 잠긴 이의 각(φ = 0)
DROP1 = 36.0                # A → B (힘 주는 쪽)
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
    pb, lb = pallet_lockpose(qb, +1, False, LAM_B + OVER)
    return rot(pa, -LAM_B, *L), rot(pb, +LAM_B, *L), rot(la, -LAM_B, *L), rot(lb, +LAM_B, *L)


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
                if self.hit_wheel(phi - d, psi, lam):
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
            rows.append((round(t, 6), psi, phi, lam, who, pushed))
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
def _lever_body():
    """조립 자세의 몸: 팔레트 층(L2)이 z 0~T(뒤), 레버 판(L3)이 T~2T(앞) — 위 그림(앞에서 본 모양) 좌표 그대로"""
    lay = lever_layers()
    body = CM.layers([(lay["L2"], 0, T), (lay["L3"], T - 0.01, 2 * T)])
    return body - CM.prism(P.round_hole(*L), -1.0, 2 * T + 1.0)


def _lever_make():
    """뽑는 자세: 조립 몸을 x 축 둘레로 뒤집어 레버 판이 바닥(z 0~T), 팔레트가 위로 선다.
    (전에는 위 그림 모양 그대로 판을 바닥에 두어, 뒤집어 팔레트를 뒤로 끼우면 앞에서 본 모양이 거울로 바뀌었다 — 고침)"""
    return _lever_body().transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]], (0.0, 0.0, 2 * T)))


PARTS = [
    dict(file=f"{NO}-escape-wheel.stl", label="탈진 바퀴(이 8)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-roller.stl", label="롤러(팔레트 C + 롤러 핀)", count=1,
         make=lambda: CM.layers([(roller_plan(impulse_roller()), 0, T), (pin_roller(), T - 0.01, 2 * T - 0.5)]), probe=None),
    dict(file=f"{NO}-lever.stl", label="레버(포크 + 잠금 팔레트 A·B)", count=1, make=_lever_make, probe=[]),
]


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래 모서리.
# 틀 구멍(Studio 자료 39790): 네 변 홀수 번만 앞뒤로 뚫려 있다. 전에 고무줄 핀을 꽂던 윗변 2번은 옆 구멍이라 윗변 3번으로 옮겼다.
# 층(뒤 → 앞): 도르래 [8, 16] → 틀(바퀴 축 부시는 틀 안 빈칸) [0, 8] → 가로 빔 [−8, 0]
#   → L2 바퀴·롤러 원판(C)·레버 팔레트 A·B·레버 축 뒤 부시 [−15.8, −8] → L3 레버 판·롤러 핀·밸런스 축 부시 [−24, −16]
#   → 12이·36이 기어·레버 축 앞 부시 [−32, −24] → 2칸 빔·밸런스 축 앞 부시 [−40, −32] → 진자(7칸 빔) [−48, −40] → 진자 축 앞 부시.
# 진자 축은 빔 + 부시 2 + 36이 + 2칸 빔 + 7칸 빔 + 부시 = 56 mm 라 7칸 축(전에 6칸 축이라 적어 8 mm 모자랐음).
# 세운 틀이 두께 8 mm 모서리로만 서면 넘어지므로 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 둘을 앞뒤로 눕혀 발로 단다.
# 추는 발(윗면 z −4)에 닿지 않게 진자 6번 구멍에 건다(7번이면 추 밑이 z −8).
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y)
BEAM_ROWS = (7, 11)                                          # 가로 11칸 빔: 틀 왼변·오른변 7번(z 48)·11번(z 80)
BEAM_Z = tuple(float(FRAME.hole("왼변", n)[2]) for n in BEAM_ROWS)
HOOK_N = 3                                                   # 고무줄 핀: 틀 윗변 3번(뒤로 반 나옴)
HOOK_P = tuple(float(v) for v in FRAME.hole("윗변", HOOK_N))
Y2 = (-8.0, -8.0 - T)
Y3 = (-16.0, -16.0 - T)
Y_PUL = (8.1, 15.9)                 # 901 큰 도르래(틀 뒤) — 고무줄 핀의 뒤로 나온 반과 같은 층
AXW_Y = (16.0, -16.0)               # 바퀴 축 4칸: 도르래 뒷면 ~ 바퀴 앞면(부시는 틀 안 빈칸 [0, 8])
AXL_Y = (0.0, -32.0)                # 레버 축 4칸: 아래 빔 뒷면 ~ 앞 부시
AXA_Y = (0.0, -40.0)                # 밸런스 축 5칸: 위 빔 뒷면 ~ 앞 부시
AXP_Y = (0.0, -56.0)                # 진자 축 7칸: 위 빔 뒷면 ~ 앞 부시
BANK_Y = (0.0, -24.0)               # 받침 3칸 핀: 아래 빔 9번 뒷면 ~ 레버 꼬리 홈 앞면
Y_G = (-32.0, -24.0)                # 12이·36이 기어
Y_B2, Y_B7 = (-40.0, -32.0), (-48.0, -40.0)
BOB_HOLE = 6                        # 추를 거는 진자 구멍
BOB_R = (BOB_HOLE - 1) * STUD
BOB_H = 40.0                        # 추(고리 + 몸) 높이 어림: 구멍에서 8 아래부터 32
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_Z = -8.0
DESK = -12.0


def _front(m, cx, cz, y_back):
    """평면 모양(제 x, y, 두께 z 0~)을 앞에서 보이게 세움: 제 (u, v, w) → (cx + u, y_back − w, cz + v) (돌림, 거울 아님)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (cx, y_back, cz)))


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


def _axle_y(x, z, y0, y1, deg=0.0):
    """y 방향 십자 축(팔 4.8 × 1.8, 바깥 r 2.4 로 깎음) — 출력 부품 십자 구멍(4.9 × 1.9)에 맞춰 deg 만큼 돌림"""
    import solids as SD
    lo, hi = min(y0, y1), max(y0, y1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, hi - lo)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, hi - lo))
    cr = cr ^ SD.cylinder((0, 0, 0), (0, 0, hi - lo), 2.4, 32)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return cr.transform([[c, -s, 0, x], [0, 0, -1, hi], [s, c, 0, z]])


def show_pose():
    """그림·겹침 검사 자세: 두 번째 주기에서 밸런스가 가운데(ψ ≈ 0)를 지나며 바퀴가 A 에 잠겨 있을 때 — (ψ, φ, λ)"""
    rows, _, _ = simulate()
    r = min((q for q in rows if 2.0 <= q[0] <= 3.0 and q[4] == "A"), key=lambda q: abs(q[1]))
    return r[1], r[2], r[3]


def wheel_at(phi):
    return _front(CM.layers([(rot(wheel_plan(), phi, 0, 0), 0, T)]), W[0], W[1], Y2[0])


def roller_at(psi):
    """원판(C) 층이 뒤(L2), 롤러 핀이 앞(L3) — 뽑는 자세(원판이 바닥)와 같은 몸"""
    return _front(CM.layers([(rot(roller_plan(impulse_roller()), psi, 0, 0), 0, T), (rot(pin_roller(), psi, 0, 0), T - 0.01, 2 * T - 0.5)]),
                  A[0], A[1], Y2[0])


def lever_at(lam):
    """팔레트 층이 뒤(L2), 레버 판이 앞(L3) — 앞에서 본 모양이 위 그림과 같다.
    팔레트 층(7.8)보다 레버 축 뒤 부시(8)가 0.2 두꺼워 레버 전체가 0.2 앞(판 뒷면 = 부시 앞면 y −16)"""
    body = _lever_body().translate((-L[0], -L[1], 0)).rotate((0, 0, lam)).translate((L[0], L[1], 0))
    return _front(body, 0.0, 0.0, Y2[0] - 0.2)


def pulley_at(phi):
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    return _front(CM.pulley("big").transform(CM.mat([[c, -s, 0], [s, c, 0], [0, 0, 1]])), W[0], W[1], Y_PUL[1])


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return ([(f"가로 빔 핀 {s} {n}번", (s, n), "y") for n in BEAM_ROWS for s in ("왼변", "오른변")] +
            [("고무줄 핀", ("윗변", HOOK_N), "y")] + [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N])


def solids_at(psi, phi, lam):
    """[(이름, 입체)] — 진자는 곧게 아래로(ψ ≈ 0 자세)"""
    import solids as SD
    out = [("틀", SD.frame(FRAME))]
    for z in BEAM_Z:
        out.append((f"가로 빔 z{z:.0f}", _beam_solid((0, -4, z), (80, -4, z), "y")))
        out += [(f"가로 빔 핀 x{x:.0f} z{z:.0f}", SD.cylinder((x, 8, z), (x, -8, z), 2.4)) for x in (0.0, 80.0)]
    out += [("바퀴 축", _axle_y(W[0], W[1], *AXW_Y, deg=phi)), ("바퀴 축 부시(틀 안)", SD.tube((W[0], 0, W[1]), (W[0], 8, W[1]), 3.6)),
            ("901 큰 도르래", pulley_at(phi)), ("탈진 바퀴", wheel_at(phi)),
            ("레버 축", SD.axle((L[0], AXL_Y[0], L[1]), (L[0], AXL_Y[1], L[1]))),
            ("레버 축 뒤 부시", SD.tube((L[0], -16, L[1]), (L[0], -8, L[1]), 3.6)), ("레버", lever_at(lam)),
            ("레버 축 앞 부시", SD.tube((L[0], -32, L[1]), (L[0], -24, L[1]), 3.6)),
            ("받침 3칸 핀", SD.cylinder((BANK[0], BANK_Y[0], BANK[1]), (BANK[0], BANK_Y[1], BANK[1]), 2.4)),
            ("밸런스 축", _axle_y(A[0], A[1], *AXA_Y, deg=psi)), ("롤러", roller_at(psi)),
            ("밸런스 축 부시", SD.tube((A[0], -24, A[1]), (A[0], -16, A[1]), 3.6)),
            ("12이 기어", SD.tube((A[0], Y_G[0], A[1]), (A[0], Y_G[1], A[1]), 6 - 1.25)),
            ("밸런스 축 앞 부시", SD.tube((A[0], -40, A[1]), (A[0], -32, A[1]), 3.6)),
            ("진자 축", SD.axle((PX[0], AXP_Y[0], PX[1]), (PX[0], AXP_Y[1], PX[1]))),
            ("진자 축 부시 2개", SD.tube((PX[0], -24, PX[1]), (PX[0], -8, PX[1]), 3.6)),
            ("36이 기어", SD.tube((PX[0], Y_G[0], PX[1]), (PX[0], Y_G[1], PX[1]), 18 - 1.25)),
            ("2칸 빔", _beam_solid((PX[0], sum(Y_B2) / 2, PX[1]), (PX[0], sum(Y_B2) / 2, PX[1] - STUD), "y")),
            ("진자 7칸 빔", _beam_solid((PX[0], sum(Y_B7) / 2, PX[1]), (PX[0], sum(Y_B7) / 2, PX[1] - 6 * STUD), "y")),
            ("진자 잇는 핀", SD.cylinder((PX[0], Y_B2[1], PX[1] - STUD), (PX[0], Y_B7[0], PX[1] - STUD), 2.4)),
            ("진자 축 앞 부시", SD.tube((PX[0], -56, PX[1]), (PX[0], -48, PX[1]), 3.6)),
            ("고무줄 핀", SD.cylinder((HOOK_P[0], 0, HOOK_P[2]), (HOOK_P[0], 16, HOOK_P[2]), 2.4))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
    return out


def overlaps():
    sol = solids_at(*show_pose())
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            v = (sol[i][1] ^ sol[j][1]).volume()
            n += 1
            worst = max(worst, v)
            if v > 0.5:
                bad.append(f"{sol[i][0]}↔{sol[j][0]} {v:.2f}")
    return bad, worst, n


def stand_rows():
    bad, worst, n = overlaps()
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    bob_low = PX[1] - BOB_R - BOB_H
    lens = [(AXW_Y, 4), (AXL_Y, 4), (AXA_Y, 5), (AXP_Y, 7), (BANK_Y, 3)]
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(바퀴가 A 에 잠긴 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("축·핀 길이: 바퀴 4칸·레버 4칸·밸런스 5칸·진자 7칸·받침 3칸 핀(부시가 앞뒤에서 잡음)",
         all(abs(abs(a - b) - k * STUD) < 1e-9 for (a, b), k in lens), ", ".join(f"y {a:.0f}~{b:.0f}" for (a, b), _ in lens)),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= -36.0 and f1 >= 12.0,
         f"발 y {f0:.1f} ~ {f1:.1f}(진자 y {Y_B7[0]:.0f}~{Y_B7[1]:.0f}, 추가 진자 앞뒤로 걸림), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
        ("추(진자 6번 구멍) 밑 ~ 발 윗면·책상", bob_low > FOOT_Z + 4.0, f"추 밑 z {bob_low:.0f} (발 윗면 {FOOT_Z + 4:.0f}, 책상 {DESK:.0f})"),
    ]

GUIDE = dict(
    principle=("레버의 팔레트 A·B 는 탈진 바퀴를 잠그기만 해요. 두 잠금면이 레버 축을 중심으로 한 원호라 바퀴를 밀지도 끌지도 않아요. "
               "밸런스(진자로 돌림)가 반시계로 돌 때 롤러 핀이 레버 포크를 쳐 레버를 젖히면 A 가 이를 놓고, 풀린 바퀴의 이가 밸런스 롤러의 팔레트 C 를 바로 밀어 힘을 준 뒤 B 에 걸려요. "
               "밸런스가 시계로 돌아올 때는 핀이 레버를 되젖혀 B 가 놓고, 바퀴가 조금 떨어져 A 에 걸려요 — 이때는 힘을 주지 않아요. 힘은 바퀴에서 밸런스로 곧바로, 한 번 오갈 때 한 번."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam11", 2, "가로 빔(아래·위)"), ("pin", 8, "가로 빔 4·진자 1·고무줄 걸이 1·발 2"), ("pin3", 1, "받침 핀"),
          ("axle4", 2, "바퀴 축·레버 축"), ("axle5", 1, "밸런스 축"), ("axle7", 1, "진자 축"), ("bush", 8),
          ("gear12", 1, "밸런스 축"), ("gear36", 1, "진자 축"), ("beam2", 1, "진자를 축에 묶음"), ("beam7", 3, "진자 1·발 2"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요. "
        "11칸 빔(자홍) 두 개를 틀 앞에 가로로 대고 아래 빔은 왼변·오른변 7번, 위 빔은 11번 구멍(앞뒤로 뚫린 구멍)에 핀으로 꽂아요. 빔 구멍은 왼쪽부터 1~11번. 아래 빔 9번에 3칸 핀(파랑)을 뒤에서 꽂아 두 칸이 앞으로 나오게 해 받침 핀으로 써요.",
        "4칸 축(검정)에 901 큰 도르래 → 부시(연회색)를 끼워 틀 뒤에서 아래 빔 4번에 꽂고(부시는 틀 안 빈칸), 앞에 탈진 바퀴를 끼워요(이끝이 시계 방향으로 앞서게).",
        "4칸 축을 뒤에서 아래 빔 8번 → 부시 → 레버(팔레트가 뒤, 판이 앞) → 부시 차례로 꽂아요. 레버 꼬리 홈에 받침 핀이 들어가고, 팔레트 A·B 가 바퀴 오른쪽 이 사이로 들어가요.",
        "5칸 축(연회색)을 뒤에서 위 빔 6번 → 롤러(팔레트 C 원판이 뒤, 롤러 핀이 앞으로 서서 레버 포크 홈에 들어감) → 부시 → 12이 기어(검정) → 부시 차례로 꽂아요. 7칸 축(노랑)을 뒤에서 위 빔 9번 → 부시 2개 → 36이 기어 → 2칸 빔 → 7칸 빔(1번 구멍) → 부시 차례로 꽂고, 2칸 빔과 7칸 빔 둘째 구멍을 핀으로 이어 7칸 빔 6번 구멍에 50 g 추를 걸어요(7번이면 추가 발에 닿아요).",
        "진자가 가운데일 때 롤러 핀이 포크 홈 한가운데, 팔레트 C 가 바퀴 쪽(왼쪽 아래)을 보게 맞춰요. 끈을 도르래에 앞에서 볼 때 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로) 노랑 고무줄로 윗변 3번 구멍 뒤로 나온 핀에 걸어요. 진자를 ±25° 쯤 흔들어 봐요.",
    ],
    ask=["팔레트 A·B 의 면이 레버 축을 중심으로 한 원호이면 왜 바퀴가 레버를 밀지 못할까요? 296 레버 탈진기의 팔레트와 견줘 봐요.",
         "반시계로 갈 때와 시계로 갈 때 바퀴가 도는 각을 세어 봐요. 왜 한쪽이 더 클까요?"],
    note="바퀴는 그대로, 롤러는 원판을 바닥에 두면 롤러 핀이 위로 서요. 레버는 판을 바닥에 두면 팔레트 A·B 가 위로 서서 지지대가 필요 없어요(STL 은 뒤집어 끼울 것을 생각해 거울 모양으로 놓았어요 — 레버를 뒤집어 팔레트가 뒤로 가게 끼우면 조립 그림과 같아요).",
    common=["901"],
    simplify=["책의 밸런스 바퀴와 머리카락 태엽 대신, 레고 진자를 36이 : 12이 기어로 3배 키워 밸런스 축을 돌려요(진자 ±25° → 밸런스 ±75°, 책 ±220°).",
              "이 15개 대신 8개로 줄였어요. 밸런스가 돌아올 때 팔레트 C 가 두 잠김 자리 모두에서 이 사이로 지나가려면 이 사이가 넓어야 해요. 그래서 힘 주는 쪽 36°, 다른 쪽 9°(책 16°·8°)예요.",
              "책의 안전 롤러는 넣지 않았어요. 레버는 꼬리 홈의 받침 핀(±10°)으로만 막혀요.",
              "책의 태엽 대신 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요."],
)


# ═════════════ 그림 ═════════════
def _gear(z, deg):
    g = CM.involute_gear(z, 1.0).difference(P.cross_hole(0, 0, 4.8, 1.8))
    return rot(g, deg, 0, 0)


def _scene(f, row, title, gears=True):
    t, psi, phi, lam, who, _ = row
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    for yy in BEAM_Z:
        g, pts = beam(11, 0, yy)
        f.lego(g, "beam11", 0.45, 0.8)
    for x in FOOT_X:                             # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, -4.0), "beam7", 0.45, 0.9)
    f.path(Point(*W).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(W[0] - 14.3, W[1]), (W[0] - 14.3, 90), (HOOK_P[0], HOOK_P[2])], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(W[0] - 14.3, 88), (HOOK_P[0], HOOK_P[2] - 2)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(HOOK_P[0], HOOK_P[2])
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
        bob = pol(BOB_R, -90 + pend, PX)
        f.line(bob[0], bob[1], bob[0], bob[1] - 8, "dim")
        f.path(box(bob[0] - 9, bob[1] - 40, bob[0] + 9, bob[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.6)
        f.text(bob[0], bob[1] - 26, "50 g", "n")
        f.axle(*PX, pend, key="axle7")
    f.axle(*A, psi, key="axle5")
    X, _ = f.xy(40, 0)
    f.text(X, f.oy + f.s * 14, title, "t", px=True)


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
    f.text(x0, y0 - 8, f"회색: 밸런스 각(±{AMP:.0f}°)  빨강: 레버 각(±{LAM_B:.0f}°)  주황: 바퀴가 나아간 각(아래로, 한 번 오갈 때 {PITCH:.0f}° = 반시계 {ev['d_ccw']:.0f}° + 시계 {ev['d_cw']:.0f}°)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안) — 앞 절반: 반시계(C 에 힘), 뒤 절반: 시계(힘 없음)", "s", px=True)


def draw():
    out = []
    ev = events()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 탈진 바퀴 + 롤러(팔레트 C·롤러 핀) + 레버(포크·잠금 팔레트 A·B)", "h", "start", px=True)
    f.at(120, 190, 2.4)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R, -R - 6, R, -R - 6, f"이끝 지름 {2 * R:.0f}", (0, 15))
    f.text(120, 100, "이 8개(끝이 시계 방향으로 앞섬)", "s", px=True)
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
    round_mark(f, *L)
    f.label(*pa.centroid.coords[0], pa.centroid.x - 8, pa.centroid.y + 8, "팔레트 A", "end", "s")
    f.label(*pb.centroid.coords[0], pb.centroid.x - 8, pb.centroid.y - 6, "팔레트 B", "end", "s")
    f.label(*along(FORK_OUT - 1.5), *along(FORK_OUT + 6, -8), "포크", "start", "s")
    f.label(*BANK, BANK[0] + 6, BANK[1] - 9, "받침 핀 홈", "start", "s")
    f.text(*f.xy(L[0] + 2, L[1] + 7), "레버 축", "s", px=True)
    notes(f, 410, [
        f"팔레트 A·B(진한 빗금, 레버 뒤 층)의 잠금면(빨강)은 레버 축 중심 원호라 이가 밀어도 레버가 돌지 않아요. 레버가 {LAM_B + OVER:.1f}° 돌아야 놓아요.",
        f"포크 홈(폭 {2 * SLOT_HW:.1f})에 롤러 핀(지름 {2 * PIN_RR:.0f})이 들어와 레버를 ±{LAM_B:.0f}° 젖혀요. 꼬리 홈의 받침 핀이 그 이상 못 가게 막아요.",
        f"충격 롤러의 팔레트 C 만 바퀴 이에 밀려 힘을 받아요(반시계로 갈 때만). 시계로 돌아올 때 C 는 이 사이를 지나가요.",
        "롤러는 팔레트 C 와 롤러 핀을 한 번에 뽑아 둘의 각이 저절로 맞아요.",
    ], x=20)
    _chart(f, 20, 530, 840, 110)
    f.h = 680
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    sec = ev["sec"]
    c = ev["c_rows"]
    r1 = c[len(c) // 3] if c else sec[len(sec) // 4]
    r2 = min((r for r in ev["cw"]), key=lambda r: abs(r[1] - 0.0))
    f = Fig(880, 820)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(레버 판은 반투명, 진자·기어는 왼쪽 그림에만)", "h", "start", px=True)
    f.at(60, 395, 2.45)
    _scene(f, r1, "반시계: A 가 놓고 이가 C 를 밀어 힘을 줌")
    hole_tag(f, 24, 48, "아래 빔 4번", dx=-4, dy=-8)
    hole_tag(f, 56, 48, "8번", dx=2, dy=-8)
    hole_tag(f, 40, 80, "위 빔 6번", dx=-12, dy=9)
    f.at(500, 395, 2.45)
    _scene(f, r2, "시계로 돌아올 때: B 가 놓고 A 에 걸림(힘 없음)", gears=False)
    y = notes(f, 470, [
        "층(뒤 → 앞): 도르래(틀 뒤) → 틀(발: 7칸 빔 둘) → 가로 빔 → 바퀴·충격 롤러·레버 팔레트 A·B → 레버 판·롤러 핀 → 12이·36이 기어 → 진자.",
        "바퀴 축 = 아래 빔 4번, 레버 축 = 아래 빔 8번, 받침 핀 = 아래 빔 9번, 밸런스 축 = 위 빔 6번, 진자 축 = 위 빔 9번, 고무줄 핀 = 틀 윗변 3번.",
        f"한 번 오갈 때 바퀴는 이 하나({PITCH:.0f}°): 반시계로 갈 때 {ev['d_ccw']:.1f}°(C 에 힘), 시계로 올 때 {ev['d_cw']:.1f}°.",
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
    midb = [r for r in sec if (ra and r[0] > ra[0] + 0.1) and (rb is None or r[0] < rb[0] - 0.02) and r[4] == "B"]
    b_spread = (max(r[2] for r in midb) - min(r[2] for r in midb)) if midb else 9
    pre_e = [r for r in ccw if ra is None or r[0] < ra[0]]
    edge_a = max(r[2] for r in pre_e) - min(r[2] for r in pre_e)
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
        ("반시계(힘 주는 쪽)·시계 쪽 나아간 각", abs(ev["d_ccw"] - DROP1) < 0.5 and abs(ev["d_cw"] - (PITCH - DROP1)) < 0.5,
         f"반시계 {ev['d_ccw']:.2f}°, 시계 {ev['d_cw']:.2f}°"),
        ("걸림·헛돎 없음(되튐 0.05° 아래, 핀이 갈래에 걸리지 않음)", not jam and not run, ("없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}") + f", 되튐 최대 {RECOIL.get('max', 0):.3f}°"),
        ("A 가 놓는 레버 각(가운데 근처)", ra is not None and abs(ra[3]) < 1.5, f"λ {ra[3]:+.2f}°, 밸런스 {ra[1]:+.1f}°" if ra else "없음"),
        ("B 가 놓는 레버 각(가운데 근처)", rb is not None and abs(rb[3]) < 1.5, f"λ {rb[3]:+.2f}°, 밸런스 {rb[1]:+.1f}°" if rb else "없음"),
        ("잠긴 동안 바퀴가 꼼짝 않음(A·B, 풀리기 직전 0.02 빼고)", pre_spread < 0.02 and b_spread < 0.02, f"A {pre_spread:.4f}°, B {b_spread:.4f}°(풀릴 때 모서리에서 A {edge_a:.3f}°)"),
        ("힘은 C 로만, 반시계로 갈 때만", c_span > 5.0 and c_ccw, f"밸런스 {c[0][1]:+.1f}° → {c[-1][1]:+.1f}° 동안 바퀴 {c_span:.1f}°" if c else "없음"),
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
    ] + stand_rows()
