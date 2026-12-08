# 313 크로노미터 탈진기(현대식) — 탈진 바퀴의 이 하나가 긴 멈치(레버)의 잠금 돌에 걸려 있다. 밸런스 축에는 롤러가 둘:
# 큰 충격 롤러(팔레트 P)와 작은 방출 롤러(이 V). 밸런스가 반시계로 돌 때 V 가 멈치에 붙은 패싱 스프링(공용 908 판 스프링)을 밀면,
# 스프링이 멈치 뿔에 기대어 멈치 전체를 옆으로 밀어 잠금 돌이 이를 놓는다. 풀린 바퀴의 다음 이가 P 를 밀어 밸런스에 힘을 준다(충격은 P 하나뿐).
# 밸런스가 시계로 돌아올 때는 V 가 스프링만 휘게 하고 지나가 멈치는 그대로다. 밸런스가 한 번 오갈 때 바퀴는 이 하나(36°).
# 설계표: docs/mm507-sheets/313.md (밸런스 각만 시간표, 멈치 젖힘·스프링 휨·바퀴 각은 닿는 데서)
# 밸런스는 레고 진자를 36이 : 12이 기어로 3배 키워 쓴다(293 과 같은 방법): 진자 ±25° → 밸런스 ±75°.
# 받침: 11×15 틀을 세우고 11칸 빔 둘을 가로로(왼변·오른변 7번, 11번). 바퀴 축 W = 아래 빔 4번, 밸런스 축 A = 위 빔 6번,
#   진자 축 = 위 빔 9번, 멈치 축 = 틀 오른변 2번(멈치가 왼쪽 위로 비스듬히 뻗어 제 무게로 꼬리가 받침 핀 = 아랫변 11번에 기댄다).
# 층(뒤 → 앞): 틀(도르래) → 가로 빔 → 바퀴·충격 롤러·멈치 → 방출 롤러·908 스프링·뿔 → 기어 → 진자.
import math
from functools import lru_cache

import shapely
from shapely import affinity

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 313
NAME = "크로노미터 탈진기(현대식)"

W = (24.0, 48.0)            # 바퀴 축
A = (40.0, 80.0)            # 밸런스 축
PX = (64.0, 80.0)           # 진자 축(36이), A 와 24 mm
PD = (80.0, 8.0)            # 멈치 축
BANK = (80.0, 0.0)          # 받침 핀(틀 아랫변 11번) — 멈치 꼬리가 기댄다
GEAR = 3.0
Z = 10
PITCH = 360.0 / Z
R, HT = 28.0, 8.0
RR = R - HT
TIP_R = 0.8
B_OFF = 13.0
TH_L = 7.3                  # 잠긴 이의 각(W 기준) — 위쪽 이 사이 틈이 롤러 쪽(63°)에 오게
DU = 1.3                    # 잠금 깊이(멈치 각)
STONE_W = 3.0
RI0 = 7.0                   # 충격 롤러 원판 반지름
RP_TIP, P_HW = 9.6, 1.2     # 팔레트 P 끝 반지름, 반폭
GAM_P = 250.0               # P 의 각(밸런스 ψ = 0 일 때)
RV0 = 5.0                   # 방출 롤러 원판 반지름
RV_TIP, V_HW = 8.7, 1.1     # 이 V 끝 반지름, 반폭
GAM_V = -46.0               # V 의 각(ψ = 0)
AMP = 75.0
S_ROOT = 12.0               # 멈치 축에서 908 뿌리 구멍 0 까지
HUB = 4.8


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(math.radians(deg)), c[1] + r * math.sin(math.radians(deg)))


def _ang(p, c=(0.0, 0.0)):
    return math.degrees(math.atan2(p[1] - c[1], p[0] - c[0]))


DIR = ((A[0] - PD[0]) / math.dist(A, PD), (A[1] - PD[1]) / math.dist(A, PD))    # 멈치 줄기 방향(멈치 축 → 밸런스 축)
NRM = (DIR[1], -DIR[0])     # 오른쪽(뿔 쪽, 멈치가 풀리는 쪽)
DIR_DEG = math.degrees(math.atan2(DIR[1], DIR[0]))


def along(s, off=0.0):
    return (PD[0] + s * DIR[0] + off * NRM[0], PD[1] + s * DIR[1] + off * NRM[1])


def psi_of(t):
    return -AMP * math.cos(math.pi * t)


def dpsi_of(t):
    return AMP * math.pi * math.sin(math.pi * t)


# ═════════════ 바퀴(W 원점, 시계 방향) ═════════════
def _tooth(th):
    q = pol(R - TIP_R, th)
    return unary_union([Point(*q).buffer(TIP_R, 24), Polygon([q, pol(RR - 1.0, th + 1.5), pol(RR - 1.0, th + B_OFF)])]).convex_hull


@lru_cache(None)
def wheel_outline():
    return unary_union([Point(0, 0).buffer(RR, 180)] + [_tooth(TH_L - PITCH * k) for k in range(Z)])


@lru_cache(None)
def wheel_plan():
    wins = []
    for j in range(4):
        a0 = 90 * j + 14
        ring = [pol(16.0, a0 + 62 * i / 16) for i in range(17)] + [pol(8.0, a0 + 62 - 62 * i / 16) for i in range(17)]
        wins.append(Polygon(ring).buffer(-1.5, 16).buffer(1.5, 16))
    return wheel_outline().difference(unary_union(wins)).difference(P.cross_hole())


def tip_center(k, phi):
    return pol(R - TIP_R, TH_L - PITCH * k + phi, W)


# ═════════════ 롤러(A 원점) ═════════════
def _blade(r0, r1, hw, tip, gam):
    g = unary_union([box(r0, -hw, r1 - tip, hw), Point(r1 - tip, 0).buffer(tip, 24)])
    return rot(g, gam, 0, 0)


@lru_cache(None)
def impulse_roller():
    return unary_union([Point(0, 0).buffer(RI0, 90), _blade(RI0 - 2.0, RP_TIP, P_HW, 1.0, GAM_P)])


@lru_cache(None)
def discharge_roller():
    return unary_union([Point(0, 0).buffer(RV0, 90), _blade(RV0 - 2.0, RV_TIP, V_HW, 1.0, GAM_V)])


def roller_plan(g):
    return g.difference(P.cross_hole())


# ═════════════ 멈치 + 908 스프링(PD 원점이 아니라 세계 좌표, δ = 0 자세) ═════════════
@lru_cache(None)
def spring_world():
    """공용 908 판 스프링: 뿌리 구멍 0 을 멈치 줄기 위 S_ROOT 에, 띠가 밸런스 축 쪽으로"""
    return mv(rot(CM.leaf_spring_plan(), DIR_DEG, 0, 0), *along(S_ROOT))


def spring_band():
    """띠(뿌리 덩어리 뺀 부분) — 휘는 곳"""
    x0 = S_ROOT + STUD + 5.0
    return spring_world().intersection(Polygon([along(x0, -5), along(x0 + 70, -5), along(x0 + 70, 5), along(x0, 5)]))


BAND_ROOT = S_ROOT + STUD + 5.0 + 4.5        # 띠가 시작하는 곳(휠 때 이 점을 축으로 본다)
TIP_S = S_ROOT + STUD + 5.0 + CM.LS_FREE     # 띠 끝 공 가운데


@lru_cache(None)
def stone_geom():
    """잠금 돌: 잠긴 이끝(둥근 혹)에 멈치 축 중심 원호가 닿음. 이가 멈치 축 쪽으로 미므로 돌은 그 안쪽"""
    q = tip_center(0, 0.0)
    rho = math.dist(PD, q) - TIP_R
    a0 = _ang(q, PD)
    arc = [pol(rho, a0 - 3.0 + (DU + 3.0) * i / 16, PD) for i in range(17)]          # a0−3 → a0+DU (반시계 쪽이 안쪽)
    back = [pol(rho - STONE_W, a0 + DU - 1.5 - (DU + 1.5) * i / 8, PD) for i in range(9)]
    poly = Polygon(arc + back).buffer(0)
    lock = LineString([pol(rho, a0 + DU * i / 8, PD) for i in range(9)])
    return poly, lock


@lru_cache(None)
def detent_layers():
    """{'L2': 줄기·잠금 돌·꼬리, 'L3': 뿔} — δ = 0. 줄기는 바퀴 이끝 원 밖으로, 잠금 돌만 이 길에 들어간다"""
    stone, _ = stone_geom()
    root = unary_union([Point(*PD).buffer(HUB, 48), LineString([PD, along(S_ROOT + STUD)]).buffer(5.0, 24)])
    stem = Polygon([along(S_ROOT + STUD, -4.0), along(44.0, -4.0), along(51.0, -0.6), along(TIP_S - 10.0, 0.0),
                    along(TIP_S - 10.0, 6.0), along(S_ROOT + STUD, 6.0)])
    pad_c = (BANK[0] + 4.8 * math.cos(math.radians(160)), BANK[1] + 4.8 * math.sin(math.radians(160)))
    tail = unary_union([Point(*pad_c).buffer(2.4, 32), LineString([PD, pad_c]).buffer(2.6, 16)])
    L2 = unary_union([root, stem, tail]).buffer(0.6, 16).buffer(-0.6, 16).difference(Point(*BANK).buffer(2.4, 64))
    L2 = unary_union([L2, stone, Polygon([stone.centroid.coords[0], along(52.0, 0.0), along(58.0, 0.0)]).buffer(0)])
    L2 = unary_union([Polygon(p.exterior) for p in polys(L2)])      # 돌과 줄기 사이 작은 틈 메움
    horn = Polygon([along(TIP_S - 16.0, CM.LS_T / 2), along(TIP_S - 9.0, CM.LS_T / 2), along(TIP_S - 9.0, 4.5),
                    along(TIP_S - 16.0, 4.5)])
    return {"L2": L2, "L3": horn}, Point(*pad_c)


def detent_plan():
    lay, _ = detent_layers()
    holes = unary_union([P.round_hole(*PD), P.round_hole(*along(S_ROOT)), P.round_hole(*along(S_ROOT + STUD))])
    return lay["L2"].difference(holes)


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
        self.dis = discharge_roller()
        lay, _ = detent_layers()
        self.stone = stone_geom()[0]
        self.det2 = lay["L2"]
        self.band = spring_band()
        self.horn = lay["L3"]

    # 바퀴 좌표로 옮겨 겹침
    def _to_wheel(self, phi):
        return _mul(_M(-phi, (0, 0)), _T(-W[0], -W[1]))

    def hit_wheel(self, phi, psi, delta):
        m = self._to_wheel(phi)
        if shapely.intersects(self.wl, _tf(self.imp, _mul(m, _mul(_T(*A), _M(psi, (0, 0)))))):
            return "P"
        if shapely.intersects(self.wl, _tf(self.det2, _mul(m, _M(-delta, PD)))):
            return "D"
        return None

    def v_band(self, psi, delta, sigma):
        v = _tf(self.dis, _mul(_T(*A), _M(psi, (0, 0))))
        b = _tf(self.band, _mul(_M(-delta, PD), _M(sigma, along(BAND_ROOT))))
        return shapely.intersects(v, b)

    def detent_of(self, psi, dpsi):
        """반시계로 갈 때: V 가 띠를 밀면 띠·뿔·멈치가 한 몸으로 시계 방향(풀리는 쪽)으로 돈다. 시계로 갈 때: 띠만 휜다"""
        if not self.v_band(psi, 0.0, 0.0):
            return 0.0, 0.0
        if dpsi > 0:
            lo, hi = 0.0, 1.0
            while self.v_band(psi, hi, 0.0):
                lo, hi = hi, hi + 1.0
                if hi > 20:
                    break
            for _ in range(22):
                m = (lo + hi) / 2
                if self.v_band(psi, m, 0.0):
                    lo = m
                else:
                    hi = m
            return hi, 0.0
        lo, hi = 0.0, 1.0
        while self.v_band(psi, 0.0, hi):
            lo, hi = hi, hi + 1.0
            if hi > 30:
                break
        for _ in range(22):
            m = (lo + hi) / 2
            if self.v_band(psi, 0.0, m):
                lo = m
            else:
                hi = m
        return 0.0, hi

    def run(self, phi0=0.0, t1=4.6, dt=0.002, sc=0.1):
        phi = phi0
        rows, jam, runaway = [], False, False
        t = 0.0
        while t <= t1 + 1e-9:
            psi, dps = psi_of(t), dpsi_of(t)
            delta, sigma = self.detent_of(psi, dps)
            who = self.hit_wheel(phi, psi, delta)
            pushed = 0.0
            if who:
                # 롤러가 이를 앞쪽(시계 방향)으로 밀면 바퀴가 앞으로 밀려 간다(멈치가 막으면 못 감); 못 가면 뒤로(되튐 — 일어나면 안 됨)
                d = 0.0
                while d < 3.0 and self.hit_wheel(phi - d, psi, delta) == "P":
                    d += 0.02
                if d < 3.0 and not self.hit_wheel(phi - d, psi, delta):
                    phi -= d
                    pushed = d
                else:
                    b = 0.0
                    while b < 8.0 and self.hit_wheel(phi + b, psi, delta):
                        b += 0.002
                    phi += b
                    self.recoil = max(getattr(self, "recoil", 0.0), b)
                    jam |= b > 0.05
            lo, hi, d = 0.0, None, 0.0
            while d < PITCH:
                d = min(d + sc, PITCH)
                if self.hit_wheel(phi - d, psi, delta):
                    hi = d
                    break
                lo = d
            if hi is None:
                runaway = True
                adv = PITCH
            else:
                for _ in range(12):
                    m = (lo + hi) / 2
                    if self.hit_wheel(phi - m, psi, delta):
                        hi = m
                    else:
                        lo = m
                adv = lo
            phi -= adv
            who = self.hit_wheel(phi - 0.05, psi, delta)
            rows.append((round(t, 6), psi, phi, delta, sigma, who, pushed))
            t += dt
        return rows, jam, runaway


RECOIL = {}


@lru_cache(None)
def simulate():
    M = Model()
    rows, jam, run = M.run()
    RECOIL["max"] = getattr(M, "recoil", 0.0)
    return tuple(rows), jam, run


def events():
    rows, _, _ = simulate()
    sec = [r for r in rows if 2.0 - 1e-9 <= r[0] <= 4.0 + 1e-9]
    ccw = [r for r in sec if r[0] < 3.0]
    cw = [r for r in sec if r[0] >= 3.0]
    p_rows = [r for r in ccw if r[5] == "P"]
    unlock = next((r for r in ccw if r[3] > 1e-6 and r[2] < sec[0][2] - 0.02), None)
    d_max = max(r[3] for r in sec)
    s_max = max(r[4] for r in sec)
    d_cw = max(r[3] for r in cw)
    return dict(sec=sec, p_rows=p_rows, unlock=unlock, d_max=d_max, s_max=s_max, d_cw=d_cw,
                fwd=sec[0][2] - cw[0][2], back=cw[0][2] - sec[-1][2])


# ═════════════ 레고·조립 ═════════════
def _detent_make():
    lay, _ = detent_layers()
    body = CM.layers([(lay["L2"], 0, T), (lay["L3"], T - 0.01, 2 * T)])
    holes = unary_union([P.round_hole(*PD), P.round_hole(*along(S_ROOT)), P.round_hole(*along(S_ROOT + STUD))])
    return body - CM.prism(holes, -1.0, 2 * T + 1.0)


PARTS = [
    dict(file=f"{NO}-escape-wheel.stl", label="탈진 바퀴(이 10)", count=1, make=lambda: CM.layers([(wheel_plan(), 0, T)]), probe=None),
    dict(file=f"{NO}-impulse-roller.stl", label="충격 롤러(팔레트 P)", count=1, make=lambda: CM.layers([(roller_plan(impulse_roller()), 0, T)]), probe=None),
    dict(file=f"{NO}-discharge-roller.stl", label="방출 롤러(이 V)", count=1, make=lambda: CM.layers([(roller_plan(discharge_roller()), 0, T)]), probe=None),
    dict(file=f"{NO}-detent.stl", label="멈치(잠금 돌 + 뿔)", count=1, make=_detent_make, probe=[]),
]

GUIDE = dict(
    principle=("탈진 바퀴의 이 하나가 긴 멈치의 잠금 돌에 걸려 바퀴가 서 있어요. 밸런스(진자로 돌림)가 반시계로 돌 때 작은 롤러의 이 V 가 멈치에 붙은 판 스프링을 밀면, "
               "스프링이 멈치 뿔에 기대어 멈치 전체를 옆으로 밀어 잠금 돌이 이를 놓아요. 풀린 바퀴의 다음 이가 큰 롤러의 팔레트 P 를 밀어 밸런스에 힘을 주고, "
               "멈치는 제 무게로 돌아와 그다음 이를 막아요. 밸런스가 시계로 돌아올 때는 V 가 스프링만 휘게 하고 지나가요. 힘은 P 하나로만, 한 번 오갈 때 한 번 줘요."),
    lego=[("frame11x15", 1, "세운 받침"), ("beam11", 2, "가로 빔(아래·위)"), ("pin", 6, "가로 빔 4·908 뿌리 2"), ("pin3", 1, "받침 핀"),
          ("axle4", 2, "바퀴 축·멈치 축"), ("axle5", 1, "밸런스 축"), ("axle6", 1, "진자 축"), ("bush", 8),
          ("gear12", 1, "밸런스 축"), ("gear36", 1, "진자 축"), ("beam2", 1, "진자를 축에 묶음"), ("beam7", 1, "진자"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("50 g 고리 추", "1개(진자 추)"), ("끈", "30 cm")],
    steps=[
        "11×15 틀(하늘색)을 긴 변이 세로가 되게 세워요. 11칸 빔(자홍) 두 개를 틀 앞에 가로로 대고 아래 빔은 왼변·오른변 7번, 위 빔은 11번 구멍에 핀(검정)으로 꽂아요. 빔 구멍은 왼쪽부터 1~11번. 틀 아랫변 11번(오른쪽 끝)에 3칸 핀(파랑)을 앞으로 꽂아 받침 핀으로 써요.",
        "4칸 축(검정)을 뒤에서 부시(연회색) → 901 큰 도르래(틀 안 빈칸) → 아래 빔 4번 → 탈진 바퀴 차례로 꽂아요(이끝이 시계 방향으로 앞서게).",
        "공용 908 판 스프링의 뿌리 두 구멍을 멈치의 두 구멍에 핀(검정)으로 붙여요(띠가 멈치 끝 쪽, 뿔의 왼쪽을 지나게). 4칸 축을 뒤에서 틀 오른변 2번 → 부시 → 멈치 → 부시 차례로 꽂아요. 멈치는 제 무게로 왼쪽으로 기울어 꼬리가 받침 핀에 닿아요.",
        "5칸 축(연회색)을 뒤에서 위 빔 6번 → 충격 롤러 → 방출 롤러 → 12이 기어(검정) → 부시 차례로 꽂아요. 6칸 축(빨강)을 뒤에서 위 빔 9번 → 부시 2개 → 36이 기어(검정, 12이와 맞물림) → 2칸 빔 → 7칸 빔(1번 구멍) → 부시 차례로 꽂고, 2칸 빔과 7칸 빔 둘째 구멍을 핀으로 이어요. 7칸 빔 7번 구멍에 50 g 추를 걸어요.",
        "롤러 두 개는 조립 그림의 각에 맞춰 끼워요(진자가 가운데일 때 P 는 바퀴 쪽 왼쪽 아래, V 는 오른쪽 아래). 끈을 도르래에 묶어 반시계로 3바퀴 감고(끈이 도르래 왼쪽에서 위로) 노랑 고무줄로 윗변 2번 구멍 뒤 핀에 걸어요. 진자를 ±25° 쯤 흔들어 봐요.",
    ],
    ask=["밸런스가 반시계로 갈 때와 시계로 갈 때, V 가 스프링을 밀면 각각 어떻게 되나요? 왜 한쪽으로만 멈치가 움직일까요?",
         "충격을 주는 곳이 P 하나뿐이면 무엇이 좋을까요? 밸런스가 방해받는 때가 언제인지 세어 봐요."],
    note="바퀴·롤러 둘은 그대로 눕혀 뽑아요. 멈치는 줄기 층을 바닥에 두면 뿔이 위로 서서 지지대가 필요 없어요. 패싱 스프링은 공용 908 판 스프링을 써요(띠가 휘어야 해요).",
    common=["901", "908"],
    simplify=["책의 밸런스 바퀴와 머리카락 태엽 대신, 레고 진자를 36이 : 12이 기어로 3배 키워 밸런스 축을 돌려요(진자 ±25° → 밸런스 ±75°, 책 ±220°).",
              "책의 멈치는 얇은 판 스프링 다리로 버티지만, 여기서는 틀 오른변 2번 축에 매단 레버가 제 무게로 받침 핀에 기대요.",
              "패싱 스프링은 공용 908 판 스프링이에요. 계산에서는 휠 때 띠가 시작하는 곳을 축으로 돈다고 보았어요.",
              "이 15개 대신 10개로 줄여 이를 굵게 했고(한 번에 36°), 롤러는 시계로 돌아올 때 팔레트가 바퀴 이 사이로 지나가게 작게(팔레트 끝 반지름 9.6 mm) 했어요.",
              "책의 태엽 대신 도르래에 감은 끈을 고무줄이 당겨 바퀴를 돌려요."],
)


# ═════════════ 그림 ═════════════
def _gear(z, deg):
    g = CM.involute_gear(z, 1.0).difference(P.cross_hole(0, 0, 4.8, 1.8))
    return rot(g, deg, 0, 0)


def _scene(f, row, title, gears=True):
    t, psi, phi, delta, sigma, who, _ = row
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.3, 0.8, dash="4 2")
    hole_numbers(f, right, dx=7.0, dy=-1.2, every=2)
    for yy in (48, 80):
        g, pts = beam(11, 0, yy)
        f.lego(g, "beam11", 0.45, 0.8)
    f.path(Point(*W).buffer(16, 64), "none", LC.PRINT_STROKE, 1.0, dash="3 2")
    f.polyline([(W[0] - 14.3, W[1]), (W[0] - 14.3, 90), (8, 112)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(W[0] - 14.3, 88), (8, 110)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(8, 112)
    f.printed(mv(rot(wheel_plan(), phi, 0, 0), *W), 0.85)
    f.axle(*W, phi, key="axle4")
    f.printed(rot(detent_plan(), -delta, *PD), 0.9, "hp2")
    f.pin(*BANK, "pin3")
    f.printed(mv(rot(roller_plan(impulse_roller()), psi, 0, 0), *A), 1.0)
    f.printed(rot(detent_layers()[0]["L3"], -delta, *PD), 1.0, "hp")
    band = rot(rot(spring_band(), sigma, *along(BAND_ROOT)), -delta, *PD)
    root = rot(spring_world().difference(spring_band().buffer(0.3)), -delta, *PD)
    f.path(root, "#d4d4d8", "#52525b", 1.0, 0.9)
    f.path(band, "#a1a1aa", "#3f3f46", 1.0, 1.0)
    f.printed(mv(rot(roller_plan(discharge_roller()), psi, 0, 0), *A), 1.0, "hp2")
    for q in (along(S_ROOT), along(S_ROOT + STUD)):
        f.pin(*rot(Point(*q), -delta, *PD).coords[0])
    f.axle(*PD, 0, key="axle4")
    if gears:
        f.lego(mv(_gear(12, psi), *A), "gear12", 0.3, 0.8)
        pend = -psi / GEAR
        f.lego(mv(_gear(36, pend + 5), *PX), "gear36", 0.25, 0.8)
        g7, _ = beam(7, 0, 0, -90)
        f.lego(mv(rot(g7, pend, 0, 0), *PX), "beam7", 0.8, 0.9)
        bob = pol(48.0, -90 + pend, PX)
        f.line(bob[0], bob[1], bob[0], bob[1] - 8, "dim")
        f.path(box(bob[0] - 9, bob[1] - 40, bob[0] + 9, bob[1] - 8).buffer(2), "#9ca3af", "#374151", 1.0, op=0.75)
        f.text(bob[0], bob[1] - 26, "50 g", "n")
        f.axle(*PX, pend, key="axle6")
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
    dm = max(ev["d_max"], 0.1)
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 6 - r[3] / dm * h * 0.3:.1f}" for r in sec[::3])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{C["red"]}" stroke-width="1.3" stroke-dasharray="4 2"/>')
    sm = max(ev["s_max"], 0.1)
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + h - 6 - r[4] / sm * h * 0.3:.1f}" for r in sec[::3])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{C["blue"]}" stroke-width="1.3" stroke-dasharray="2 2"/>')
    pts = " ".join(f"{x0 + (r[0] - 2) * sx:.1f},{y0 + 8 + (ph0 - r[2] + 1) * (h - 16) / (PITCH + 2):.1f}" for r in sec[::3])
    f.raw(f'<polyline points="{pts}" fill="none" stroke="{LC.PRINT_STROKE}" stroke-width="2"/>')
    f.text(x0, y0 - 8, f"회색: 밸런스 각(±{AMP:.0f}°)  주황: 바퀴가 나아간 각(아래로, 한 번 오갈 때 {PITCH:.0f}°)  빨강: 멈치 젖힘(최대 {ev['d_max']:.1f}°)  "
           f"파랑: 스프링만 휨(최대 {ev['s_max']:.1f}°)", "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 14, "시간(진자가 한 번 오가는 동안) — 앞 절반: 반시계, 뒤 절반: 시계", "s", px=True)


def draw():
    out = []
    ev = events()
    rows, _, _ = simulate()
    f = Fig(880, 700)
    f.text(20, 32, f"{NO} 탈진 바퀴 + 충격 롤러(P) + 방출 롤러(V) + 멈치(+ 공용 908 판 스프링)", "h", "start", px=True)
    f.at(120, 190, 2.4)
    f.printed(wheel_plan())
    cross_mark(f, 0, 0)
    f.dimension(-R, -R - 6, R, -R - 6, f"이끝 지름 {2 * R:.0f}", (0, 15))
    f.text(120, 100, f"이 10개(끝이 시계 방향으로 앞섬)", "s", px=True)
    for g, cx, cap, cap2 in ((impulse_roller(), 300, "충격 롤러(팔레트 P)", f"P 끝 반지름 {RP_TIP:.1f}"),
                             (discharge_roller(), 430, "방출 롤러(이 V)", f"V 끝 반지름 {RV_TIP:.1f}")):
        f.at(cx, 160, 5.0)
        f.printed(roller_plan(g), 1.0, "hp2")
        cross_mark(f, 0, 0)
        f.text(cx, 160 + 5.0 * 11 + 18, cap, "s", px=True)
        f.text(cx, 160 + 5.0 * 11 + 32, cap2, "s", px=True)
    lay, _ = detent_layers()
    dp = detent_plan()
    x0, y0, x1, y1 = dp.bounds
    f.at(590 - 3.4 * x0, 60 + 3.4 * y1, 3.4)
    f.printed(dp, 0.85, "hp2")
    f.printed(lay["L3"], 1.0, "hp")
    sw = spring_world()
    f.path(sw.difference(P.round_hole(*along(S_ROOT))).difference(P.round_hole(*along(S_ROOT + STUD))), "#a1a1aa", "#3f3f46", 1.0, 0.9)
    f.polyline(list(stone_geom()[1].coords), C["red"], 2.6)
    round_mark(f, *PD)
    sc = stone_geom()[0].centroid
    f.label(sc.x, sc.y, sc.x - 16, sc.y + 6, "잠금 돌", "end", "s")
    hc = lay["L3"].centroid
    f.label(hc.x, hc.y, hc.x + 10, hc.y + 6, "뿔(앞 층)", "start", "s")
    f.label(*along(TIP_S - 22.0), *along(TIP_S - 22.0, -14.0), "908 판 스프링", "end", "s")
    f.label(*detent_layers()[1].coords[0], BANK[0] - 14, BANK[1] - 6, "꼬리(받침 핀에 기댐)", "end", "s")
    f.text(*f.xy(PD[0], PD[1] - 9), "멈치 축", "s", px=True)
    notes(f, 420, [
        "멈치(레버)는 틀 오른변 2번 축에 매달려 왼쪽 위로 뻗어요. 제 무게로 받침 핀에 기대 잠금 돌이 바퀴 이를 막아요. 잠금 돌 윗면(빨강)은 멈치 축 중심 원호예요.",
        "908 판 스프링은 멈치의 두 구멍에 핀으로 붙이고, 띠 끝이 방출 롤러 쪽으로 뻗어요. 뿔은 띠의 오른쪽에 붙어 띠가 오른쪽으로 휘지 못하게 받쳐요.",
        f"반시계로 갈 때 V 가 띠 끝을 오른쪽으로 밀면 멈치가 {ev['d_max']:.1f}° 젖혀져 이를 놓고(잠금 {DU:.1f}°), 시계로 올 때는 띠만 {ev['s_max']:.1f}° 휘어요.",
        "충격 롤러와 방출 롤러는 같은 밸런스 축(십자 구멍)에 끼우고 조립 그림의 각을 맞춰요.",
    ], x=20)
    _chart(f, 20, 530, 840, 110)
    f.h = 680
    out.append(f.save(f"{NO}-parts.svg", f"{NO} {NAME} 부품 그림"))

    sec = ev["sec"]
    r1 = max((r for r in sec if r[0] < 3.0), key=lambda r: r[3])
    p = ev["p_rows"]
    r2 = p[len(p) // 2] if p else sec[len(sec) // 4]
    r3 = max((r for r in sec if r[0] >= 3.0), key=lambda r: r[4])
    f = Fig(880, 820)
    f.text(20, 32, f"{NO} 조립 — 앞에서 본 모습(진자·기어는 왼쪽 그림에만)", "h", "start", px=True)
    f.at(60, 395, 2.45)
    _scene(f, r1, "반시계: V 가 스프링 → 뿔 → 멈치를 밀어 풂")
    hole_tag(f, 24, 48, "아래 빔 4번", dx=-4, dy=-8)
    hole_tag(f, 40, 80, "위 빔 6번", dx=-12, dy=9)
    hole_tag(f, 80, 8, "오른변 2번", dx=16, dy=-3)
    f.at(500, 395, 2.45)
    _scene(f, r2 if r2 else r3, "다음 이가 P 를 밀어 밸런스에 힘을 줌", gears=False)
    y = notes(f, 470, [
        "층(뒤 → 앞): 틀(도르래는 틀 안) → 가로 빔 → 바퀴·충격 롤러·멈치 → 방출 롤러·908 띠·뿔 → 12이·36이 기어 → 진자.",
        f"바퀴 축 = 아래 빔 4번, 밸런스 축 = 위 빔 6번, 진자 축 = 위 빔 9번, 멈치 축 = 틀 오른변 2번, 받침 핀 = 틀 아랫변 11번.",
        f"시계로 돌아올 때(오른쪽 그림과 반대 쪽) V 는 띠만 휘게 하고 멈치는 그대로(젖힘 {ev['d_cw']:.2f}°).",
    ])
    f.table(20, y + 10, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "탈진 바퀴", "1개", wheel_plan()), ("print", "충격 롤러", "1개", roller_plan(impulse_roller())),
             ("print", "방출 롤러", "1개", roller_plan(discharge_roller())), ("print", "멈치", "1개", detent_plan()),
             ("print", "908 판 스프링", "1개", CM.leaf_spring_plan()), ("print", "901 큰 도르래", "1개", CM.pulley_plan("big")),
             ("buy", "50 g 고리 추", "1개"), ("buy", "끈", "30 cm")])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} {NAME} 조립 그림"))
    return out


# ═════════════ 검사 ═════════════
def check():
    rows, jam, run = simulate()
    ev = events()
    sec = ev["sec"]
    per = sec[0][2] - sec[-1][2]
    p = ev["p_rows"]
    p_span = (p[0][2] - p[-1][2]) if p else 0.0
    # 잠긴 동안(풀림 전) 바퀴 움직임
    unl = ev["unlock"]
    pre = [r for r in sec if unl is None or r[0] < unl[0]]
    pre_spread = max(r[2] for r in pre) - min(r[2] for r in pre)
    cw = [r for r in sec if r[0] >= 3.0]
    cw_spread = max(r[2] for r in cw) - min(r[2] for r in cw)
    wl = wheel_outline()
    ovmax, d_wheel_det = 0.0, 9e9
    lay, pad = detent_layers()
    for r in sec[::4]:
        ww = mv(rot(wl, r[2], 0, 0), *W)
        ovmax = max(ovmax, ww.intersection(mv(rot(impulse_roller(), r[1], 0, 0), *A)).area,
                    ww.intersection(rot(lay["L2"], -r[3], *PD)).area)
    # 시계로 돌아올 때 P 가 이 사이로 지나가는 틈
    p_gap = min(mv(rot(wl, r[2], 0, 0), *W).distance(mv(rot(impulse_roller(), r[1], 0, 0), *A)) for r in cw[::2])
    # 받침 핀 ~ 창
    pinb = Point(*BANK).buffer(2.4, 32)
    bank_d = min(pinb.distance(rot(pad.buffer(2.4, 32), -r[3], *PD)) for r in sec[::4])
    bank_max = max(pinb.distance(rot(pad.buffer(2.4, 32), -r[3], *PD)) for r in sec if r[3] > 0.5 * ev["d_max"])
    bank_ov = max(pinb.intersection(rot(lay["L2"], -r[3], *PD)).area for r in sec[::4])
    # 띠 ~ 바퀴·롤러 원판, 뿔 ~ 방출 롤러
    horn_v = min(rot(lay["L3"], -r[3], *PD).distance(mv(rot(discharge_roller(), r[1], 0, 0), *A)) for r in sec[::4])
    band_disc = min(rot(rot(spring_band(), r[4], *along(BAND_ROOT)), -r[3], *PD).distance(Point(*A).buffer(RV0)) for r in sec[::4])
    det_imp = min(rot(lay["L2"], -r[3], *PD).distance(mv(rot(impulse_roller(), r[1], 0, 0), *A)) for r in sec[::4])
    com = detent_plan().centroid
    ring = Point(0, 0).buffer(R - 2.0, 360).exterior.buffer(0.05)
    tooth_w = min(q.length / 2 for q in polys(wl.intersection(ring)) if q.length < 30)
    dp = detent_plan()
    k908, s10 = CM.leaf_numbers()
    lock_mm = math.radians(DU) * (math.dist(PD, tip_center(0, 0)) - TIP_R)
    return [
        ("한 번 오갈 때 바퀴가 이 하나", abs(per - PITCH) < 0.05, f"{per:.3f}°"),
        ("반시계로 갈 때만 나아감(시계로 올 때 0)", abs(ev["fwd"] - PITCH) < 0.05 and abs(ev["back"]) < 0.05, f"반시계 {ev['fwd']:.2f}°, 시계 {ev['back']:+.2f}°"),
        ("걸림·헛돎 없음(되튐 0.05° 아래)", not jam and not run, ("없음" if not (jam or run) else f"걸림 {jam}, 헛돎 {run}") + f", 되튐 최대 {RECOIL.get('max', 0):.3f}°"),
        ("잠긴 동안 바퀴가 꼼짝 않음", pre_spread < 0.02 and cw_spread < 0.02, f"풀리기 전 {pre_spread:.4f}°, 시계로 오는 동안 {cw_spread:.4f}°"),
        ("V 가 멈치를 젖혀 풂(젖힘 > 잠금)", ev["d_max"] > DU + 0.3, f"젖힘 최대 {ev['d_max']:.2f}° > 잠금 {DU:.1f}°({lock_mm:.2f} mm)"
         + (f", 풀린 밸런스 각 {ev['unlock'][1]:+.1f}°" if ev["unlock"] else "")),
        ("시계로 올 때 멈치는 그대로, 띠만 휨", ev["d_cw"] < 1e-6 and ev["s_max"] > 0.5, f"젖힘 {ev['d_cw']:.3f}°, 띠 휨 {ev['s_max']:.2f}°"),
        ("다음 이가 P 를 밀어 충격(P 만)", p_span > 4.0 and all(r[1] > -AMP + 5 for r in p),
         f"밸런스 {p[0][1]:+.1f}° → {p[-1][1]:+.1f}° 동안 바퀴 {p_span:.1f}°" if p else "없음"),
        ("겹침(바퀴 × 롤러·멈치)", ovmax < 1e-3, f"최대 {ovmax:.5f} mm²"),
        ("시계로 올 때 P 가 이 사이를 지남(닿지 않음)", p_gap >= 0.2, f"가장 가까운 거리 {p_gap:.2f} mm"),
        ("멈치 ~ 충격 롤러, 뿔 ~ 방출 롤러, 띠 ~ 롤러 원판", det_imp >= 0.5 and horn_v >= 0.5 and band_disc >= 0.3, f"{det_imp:.2f} / {horn_v:.2f} / {band_disc:.2f} mm"),
        ("받침: 쉴 때 꼬리가 받침 핀에 닿고, 젖히면 떨어짐(파고듦 없음)", bank_d < 0.05 and bank_max > 0.1 and bank_ov < 1e-3, f"쉴 때 {bank_d:.3f} mm, 가장 멀 때 {bank_max:.2f} mm, 겹침 {bank_ov:.4f} mm²"),
        ("멈치 무게 중심이 축 왼쪽(제 무게로 받침 핀에 기댐)", com.x < PD[0] - 5, f"축보다 {PD[0] - com.x:.1f} mm 왼쪽"),
        ("908 띠 휨(힘·굽힘 응력)", s10 < 60.0, f"끝 1 mm 에 {k908:.3f} N, 10 mm 휠 때 응력 {s10:.0f} N/mm²(띠 휨 최대 {math.radians(ev['s_max']) * CM.LS_FREE:.1f} mm)"),
        ("이 굵기(이끝 2 mm 안쪽)", tooth_w >= 2.0, f"{tooth_w:.2f} mm"),
        ("팔레트 P·이 V 굵기", 2 * P_HW >= 2.0 and 2 * V_HW >= 2.0, f"{2 * P_HW:.1f} / {2 * V_HW:.1f} mm"),
        ("살 두께: 멈치(2 mm 보다 얇은 곳·구멍 둘레)", thin_area(dp) < 1.0 and min_wall(dp) >= 2.0, f"{thin_area(dp):.2f} mm², 구멍 둘레 {min_wall(dp):.2f} mm"),
        ("살 두께: 롤러 구멍 둘레", min(min_wall(roller_plan(impulse_roller())), min_wall(roller_plan(discharge_roller()))) >= 2.0,
         f"{min_wall(roller_plan(impulse_roller())):.2f} / {min_wall(roller_plan(discharge_roller())):.2f} mm"),
        ("살 두께: 바퀴 구멍 ~ 창", min_wall(wheel_plan()) >= 2.0, f"{min_wall(wheel_plan()):.2f} mm"),
        ("기어 맞물림 거리 = (12 + 36)/2", abs(math.dist(A, PX) - 24.0) < 1e-6, f"{math.dist(A, PX):.0f} mm"),
        ("바퀴 아래 ~ 책상", W[1] - R + 3.6 >= 3.0, f"{W[1] - R + 3.6:.1f} mm"),
    ]
