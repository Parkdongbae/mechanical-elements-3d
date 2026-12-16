# 082 두 발판으로 돌리는 래칫 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m082.ts(kit/k080.ts 의 K82·k82State), 설계표 docs/mm507-sheets/082.md 를 따라 만듦.
# 두 발판을 번갈아 누르면, 발판과 이음대로 이어진 흔들 팔 둘이 래칫 바퀴 축에서 따로 흔들리고, 팔 끝에 매달린 폴 둘이 번갈아 톱니를 밀어
# 바퀴가 거의 끊김 없이 반시계로 돌아요. 두 발판의 줄 구멍은 풀리를 넘는 끈으로 이어져 한쪽을 누르면 다른 쪽이 올라와요.
#
# 좌표(mm): x 오른쪽 +, y 위 +, z 앞 +. 이 파일의 입체는 모두 조립 좌표: 뒤판 앞면 z = 0(뒤판은 z −6~0).
# 3D 모델 자리 × 50: 바퀴 축 (−39, 111.5) → G10(−40, 110), 발판 받침축 (−69.5, 37.8) → D3(−70, 40).
# 팔·발판·이음대의 길이는 모델 값 그대로이고, 새 자리에서 모델과 같은 방법(두 팔 흔들림 합 = 톱니 2개 + 헛걸음 2번)으로 발판 진폭과 이음대 길이를 다시 풀었어요.
# 앞뒤 층(뒤 → 앞): 짧은 이음대 | 아래 팔·뒤 발판 | 뒤 폴 | 폴 꼬치 고리 | 앞 폴 | 위 팔·앞 발판 | 긴 이음대 — 모델과 같은 차례.
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

import core as K

NO = 82
NAME = "두 발판으로 돌리는 래칫"
MODEL = "m082"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(k080.ts K82_BASE, × 50 mm) ═════════════════
M_W = (-39.0, 111.5)
M_F = (-69.5, 37.8)
NT = 30
QD = 360.0 / NT                     # 톱니 간격 12°
RA, RR = 46.8, 42.5                 # 이끝·이뿌리 반지름
RT = RR + 0.25                      # 폴 코 끝이 앉는 반지름(이뿌리에서 살짝 띄움)
M_RQ = 51.5
RE1, RE2 = 64.0, 58.0               # 이음대 귀(위 팔·아래 팔)
RHO1, RHO2, RHOC = 100.0, 85.8, 117.6   # 발판: 이음대 자리(앞·뒤), 끈 자리
M_TLEN = 152.5
GTOP, ATOP1, ABOT2 = 2.97, 15.6, -26.6
KAP1_M = 18.8                       # 모델의 앞 폴 중심각
KAP1 = KAP1_M + QD                  # 톱니 하나 더 긴 폴(코가 같은 자리에 걸림): 들릴 때 코가 바퀴 둘레 쪽으로 덜 밀려 잘 떨어짐
EPS = 4.0                           # 넘겨받을 때 헛걸음(도). 모델 0.6 — 꼬치 놀음 ±0.3 mm 와 끈 길이 ±1.5 mm 가 겹쳐도 두 폴이 번갈아 걸리게 늘림
ROPE_TOL = 1.5                      # 학생이 끈을 묶을 때 길이 어긋남(mm)

# ═════════════════ 구멍판 위 자리 ═════════════════
WHEEL_H, TREAD_H = "G10", "D3"
W = K.hole(WHEEL_H)                 # (−40, 110)
F = K.hole(TREAD_H)                 # (−70, 40)
FRAME_H = ("Q6", "Q8")              # 풀리 틀 꼬치

RQ = 53.0                           # 폴 꼬치 자리(모델 51.5): 폴 고리 살 2 mm 가 이끝과 닿지 않게
DEL1, DEL2 = 0.0, 113.5             # 폴 꼬치가 팔 줄에서 비켜난 각: 아래 팔은 위로 뻗은 가지 끝(−6.5° + 톱니 10개 120°)에 —
                                    # 바퀴·팔이 모두 한 축으로 돌아 톱니 배수만큼 돌려 놓아도 움직임은 같고, 폴이 바퀴 위에 얹혀 제 무게로 눌려요
TLEN1, TLEN2 = M_TLEN, 174.0        # 앞 발판은 모델 길이, 뒤 발판은 누르는 판이 앞 발판 끝 너머에 오게 길게

# ═════════════════ 앞뒤(z) 층 ═════════════════
Z_ROD2 = (0.5, 4.5)                 # 짧은 이음대(뒤판과 아래 팔·뒤 발판 사이에 갇힘)
Z_PIN2 = (4.4, 9.5)                 # 짧은 이음대의 한 몸 굴대(지름 6)
Z_BOSS2 = (0.0, 5.0)                # 아래 팔 뒤 돋을(축 둘레)
Z_LOW = (5.0, 10.0)                 # 아래 팔, 뒤 발판
Z_PED_B, Z_PED_F = (0.0, 4.5), (10.5, 24.5)   # 발판 받침대 뒤 벽·앞 벽
Z_WHEEL = (10.5, 24.5)              # 바퀴 톱니 띠
Z_WHUB = (10.5, 25.0)
Z_WEB = (10.5, 13.5)
Z_P2 = (10.5, 15.5)                 # 뒤 폴
Z_PR = (16.0, 18.0)                 # 폴 꼬치 고리(두 폴 사이 층)
Z_P1 = (19.0, 24.0)                 # 앞 폴
Z_HIGH = (25.0, 30.0)               # 위 팔, 앞 발판
Z_FR = (30.0, 32.0)                 # 바퀴 축·발판 축 앞 고리
Z_ROD1 = (30.5, 34.5)               # 긴 이음대
Z_R1R = (35.0, 37.0)                # 긴 이음대 꼬치 고리
Z_PAD = 40.0                        # 누르는 판 앞면
Z_FPL = (0.0, 4.0)                  # 풀리 틀 판
ZL, ZH = (Z_LOW[0] + Z_LOW[1]) / 2, (Z_HIGH[0] + Z_HIGH[1]) / 2   # 끈이 지나는 두 면 7.5, 27.5
ZP = (ZL + ZH) / 2                  # 풀리 가운데 17.5

# ═════════════════ 꼬치(z 범위) ═════════════════
SK_AX = (-K.BOARD_T, 34.0)          # G10·D3: 40 mm
SK_Q1 = (16.0, 31.0)                # 위 팔 폴 꼬치 15 mm
SK_Q2 = (5.0, 20.0)                 # 아래 팔 폴 꼬치 15 mm
SK_E = (25.0, 40.0)                 # 긴 이음대 꼬치 15 mm 둘
SK_FR = (-K.BOARD_T, 9.0)           # 풀리 틀 꼬치 15 mm 둘
AXLE_L = 20.0                       # 풀리 축(가로로 꽂음)

# ═════════════════ 끈·풀리 ═════════════════
ROPE_D = 1.5
R_ROPE = (ZH - ZL) / 2              # 끈 가운데 반지름 10
GW, GRV = 1.2, 2.4                  # 홈 바닥 폭, 깊이
RB = R_ROPE - 0.45
RO = RB + GRV
PW = 8.0                            # 풀리 폭(x)
YP = 86.0                           # 풀리 축 높이(모델 1.72)
CH_T, CH_GAP = 4.0, 0.5             # 틀 볼 두께, 풀리와 틈

# ═════════════════ 부품 치수 ═════════════════
HUB_R = 8.0
BAR_W = 10.0
EAR_R = 6.0
PIN_D, PIN_HOLE = 6.0, 6.4          # 한 몸 굴대와 그 구멍(틈 한쪽 0.2)
ROD_W, ROD_EYE = 8.0, 5.5
P_HUB = K.TURN_D / 2 + 2.2          # 폴 고리 반지름
R_IN = 38.5                         # 바퀴 테 안쪽
TIE_HOLE = 2.5                      # 끈 매는 구멍
PAD_Y = (-5.0, 6.0)                 # 누르는 판 높이(발판 줄 기준)
PAD1_X, PAD2_X = (136.0, 152.5), (158.0, 174.0)
FOOT1_X, FOOT2_X = (139.0, 151.0), (161.0, 173.0)

COIN = None
G_ACC = 9.81e-3                     # N/g
RHO_PLA = 1.24e-3                   # g/mm³
FILL = 0.55

SKEWERS = [
    dict(len=40, count=2, use="바퀴 축(G10)과 발판 받침축(D3) — 뒤에서 뒤판 구멍에 꼭 끼워요", at=[WHEEL_H, TREAD_H]),
    dict(len=15, count=6, use="폴 꼬치 2(팔 구멍에 꼭 끼워요), 긴 이음대 꼬치 2(위 팔 귀·앞 발판에 꼭 끼워요), 풀리 틀 꼬치 2(Q6·Q8)", at=list(FRAME_H)),
    dict(len=20, count=1, use="풀리 축(풀리 틀의 두 볼에 가로로 꿰어요)", at=[]),
]
RINGS = {2: 6, 4: 0}                # 바퀴 축 앞 1 + 발판 축 앞 1 + 폴 꼬치 2 + 긴 이음대 꼬치 2
BUY = [("끈(지름 1.5 mm 안팎 면실 끈. 미끄러운 나일론 끈은 피해요)", "30 cm 1줄")]


# ═════════════════ 풀이(k080.ts 의 K82 를 새 자리에서) ═════════════════
def _arm(rE, rho, L, g, Wa=W, Fa=F):
    """발판 기울기 g(rad)에서 팔 각(rad): 이음대 자리 T 중심 반지름 L 과 W 중심 반지름 rE 의 교점 중 W→T 의 왼쪽"""
    tx, ty = Fa[0] + rho * math.cos(g), Fa[1] + rho * math.sin(g)
    dx, dy = tx - Wa[0], ty - Wa[1]
    d = math.hypot(dx, dy)
    a = (rE * rE - L * L + d * d) / (2 * d)
    h = math.sqrt(max(0.0, rE * rE - a * a))
    ux, uy = dx / d, dy / d
    return math.atan2(a * uy + h * ux, a * ux - h * uy)


def _rodlen(rE, rho, al, g):
    return math.hypot(W[0] + rE * math.cos(al) - F[0] - rho * math.cos(g), W[1] + rE * math.sin(al) - F[1] - rho * math.sin(g))


@lru_cache(None)
def solve():
    q, eps = QD * DEG, EPS * DEG
    gt, at1, ab2 = GTOP * DEG, ATOP1 * DEG, ABOT2 * DEG
    len1 = _rodlen(RE1, RHO1, at1, gt)

    def swing(G):
        len2 = _rodlen(RE2, RHO2, ab2, gt - 2 * G)
        s1 = at1 - _arm(RE1, RHO1, len1, gt - 2 * G)
        s2 = _arm(RE2, RHO2, len2, gt) - ab2
        return s1, s2, len2
    lo, hi = 1.5 * DEG, 6 * DEG
    for _ in range(60):
        m = (lo + hi) / 2
        s = swing(m)
        if s[0] + s[1] < 2 * q + 2 * eps:
            lo = m
        else:
            hi = m
    G = (lo + hi) / 2
    s1, s2, len2 = swing(G)
    kap2 = at1 + DEL1 * DEG + KAP1 * DEG - eps - ab2 - DEL2 * DEG
    M = 0
    while kap2 > 34 * DEG:                  # 뒤 폴 중심각을 22~34° 로(모델 24.4° + 비켜난 6.5° 근처)
        kap2 -= q
        M += 1
    while kap2 <= 22 * DEG:
        kap2 += q
        M -= 1
    lp = lambda k: math.sqrt(RQ * RQ + RT * RT - 2 * RQ * RT * math.cos(k))
    return dict(G=G / DEG, gMid=(gt - G) / DEG, len1=len1, len2=len2, s1=s1 / DEG, s2=s2 / DEG,
                kap2=kap2 / DEG, M=M, lp1=lp(KAP1 * DEG), lp2=lp(kap2))


SV = solve()
G_AMP, G_MID = SV["G"], SV["gMid"]
LEN1, LEN2 = SV["len1"], SV["len2"]
KAP2 = SV["kap2"]
LP1, LP2 = SV["lp1"], SV["lp2"]
KAP = {1: KAP1, 2: KAP2}
LP = {1: LP1, 2: LP2}
DEL = {1: DEL1, 2: DEL2}
XP = F[0] + RHOC * math.cos(G_MID * DEG)        # 풀리(끈) 자리 x = 47.6
M_XP = (-1.39 + 2.352 * math.cos((2.97 - 3.997) * DEG)) * 50


def nominal():
    return dict(Wa=W, Ow=W, Fa=F, L1=LEN1, L2=LEN2, G=G_AMP, lp1=LP1, lp2=LP2)


def treadle_g(theta, geo=None):
    """구동 누적각 theta(rad) → 앞·뒤 발판 기울기(도)"""
    geo = geo or nominal()
    G, Gm = geo["G"], geo.get("Gm", G_MID)
    c = math.cos(theta)
    return Gm + G * c, Gm - G * c


def arm_angles(theta, geo=None):
    geo = geo or nominal()
    g1, g2 = treadle_g(theta, geo)
    a1 = _arm(RE1, RHO1, geo["L1"], g1 * DEG, geo["Wa"], geo["Fa"]) / DEG
    a2 = _arm(RE2, RHO2, geo["L2"], g2 * DEG, geo["Wa"], geo["Fa"]) / DEG
    return g1, g2, a1, a2


def pin_xy(k, a, Wa=W):
    ang = (a + DEL[k]) * DEG
    return (Wa[0] + RQ * math.cos(ang), Wa[1] + RQ * math.sin(ang))


def seat_angle(k, a, geo=None):
    """폴 k 의 코 끝이 이뿌리 원(바퀴 가운데 Ow) 위에 앉을 때 그 각(도, 바퀴 가운데 기준) — 팔 각 a"""
    geo = geo or nominal()
    Q = pin_xy(k, a, geo["Wa"])
    Ow = geo["Ow"]
    lp = geo["lp1"] if k == 1 else geo["lp2"]
    dx, dy = Q[0] - Ow[0], Q[1] - Ow[1]
    d = math.hypot(dx, dy)
    c = max(-1.0, min(1.0, (RT * RT + d * d - lp * lp) / (2 * RT * d)))
    return math.degrees(math.atan2(dy, dx) + math.acos(c))


SEAT = 0.15                          # 미는 폴 코 끝과 톱니 면 사이(도)


# ═════════════════ 움직임 흉내(계산) ═════════════════
@lru_cache(None)
def drop_angle(k):
    """물러나는 폴이 이끝을 넘어 다음 골로 떨어지려면, 코의 앉는 자리가 톱니 면보다 몇 도 더 시계 쪽으로 가야 하나(실제 윤곽).
    폴을 위에서 내려앉혀 코 끝이 이끝 원보다 0.8 mm 넘게 안쪽에 들어가면 떨어진 것"""
    wp = wheel_outline()

    def dropped(d):
        a = (-KAP[k] - d) * DEG
        Q = (RQ * math.cos(a), RQ * math.sin(a))
        Nn = (RT * math.cos(-d * DEG), RT * math.sin(-d * DEG))
        bs = math.degrees(math.atan2(Nn[1] - Q[1], Nn[0] - Q[0]))
        b = _rest(k, Q, wp, bs)
        tip = (Q[0] + LP[k] * math.cos(b * DEG), Q[1] + LP[k] * math.sin(b * DEG))
        return math.hypot(*tip) < RA - 0.8
    lo, hi = 0.0, 6.0
    for _ in range(14):
        m = (lo + hi) / 2
        if dropped(m):
            hi = m
        else:
            lo = m
    return hi


@lru_cache(None)
def wheel_decel(mu=0.3):
    """바퀴가 축 마찰로만 멈출 때 감속(도/초²): 관성은 STL 로 잼"""
    mw = vol(wheel_local()) * RHO_PLA * FILL
    I = K.to_mesh(wheel_local()).moment_inertia[2][2] * RHO_PLA * FILL * 1e-9
    return mu * mw * 1e-3 * 9.81 * (K.TURN_D / 2) * 1e-3 / I / DEG


def simulate(geo=None, ncyc=3, n_per=720, hz=None, drag=False):
    """발판을 사인으로 번갈아 누르며 바퀴를 돌린다. 각 폴은 앞에 있는 톱니 면 번호 f 를 기억한다.
    미는 폴은 코가 면 f 앞 골에 앉아 바퀴를 민다(바퀴 각 = 자리각 - f·12°). 물러나는 폴은 비탈을 타고 오르다,
    앉는 자리가 다음 면보다 떨어지는 각(실제 윤곽으로 잰 것)만큼 더 물러나야 비로소 그 골로 떨어진다(f 가 하나 줄어듦).
    앞으로 가다 면 f 에 닿으면 다시 민다. 바퀴는 거꾸로 가지 않는다.
    hz 를 주면 발판을 1초에 hz 번 오가는 빠르기로 보고, 밀린 바퀴가 기세로 더 돌다 축 마찰로 서는 것까지 넣는다.
    drag 를 주면 가장 나쁜 경우: 미는 폴이 없을 때 바퀴가 물러나는 폴에 끌려(미끄러짐 없이) 거꾸로 돌다가
    어느 폴 코가 앞의 톱니 면에 닿아야 선다(물러나는 폴이 끄는 힘 > 바퀴 축 마찰 — force_stats 참고)."""
    geo = geo or nominal()
    dt = 1.0 / hz / n_per if hz else 0.0
    dec = wheel_decel() if hz else 0.0
    om = 0.0
    q = QD
    drop = {1: drop_angle(1), 2: drop_angle(2)}
    log = []
    _, _, a1, a2 = arm_angles(0.0, geo)
    A = {1: seat_angle(1, a1, geo), 2: seat_angle(2, a2, geo)}
    w = A[1] + SEAT
    f = {1: 0, 2: math.floor((A[2] + SEAT - w) / q) + 1}
    eng = {1: True, 2: False}
    prevA = dict(A)
    for i in range(ncyc * n_per + 1):
        th = 2 * math.pi * i / n_per
        g1, g2, a1, a2 = arm_angles(th, geo)
        A = {1: seat_angle(1, a1, geo), 2: seat_angle(2, a2, geo)}
        w_old = w
        if hz and i:
            w += om * dt
            om = max(0.0, om - dec * dt)
        w_free = w
        for k in (1, 2):
            if eng[k] and A[k] < prevA[k] - 1e-12:
                eng[k] = False
        for _ in range(3):
            for k in (1, 2):
                if eng[k]:
                    w = max(w, A[k] - f[k] * q + SEAT)
                elif A[k] + SEAT - w >= f[k] * q - 1e-9:
                    eng[k] = True
                    w = max(w, A[k] - f[k] * q + SEAT)
        if drag and not any(eng.values()):
            # 끌려 거꾸로: 미끄러짐 없이 물러나는 폴을 따라가다(그 폴 앞 면 자리) 다른 폴 앞 면에 막힘 — 두 자리 중 앞선 것
            w_back = max(A[k] - f[k] * q + SEAT for k in (1, 2))
            if w_back < w:
                w = w_back
                for k in (1, 2):
                    if A[k] + SEAT - w >= f[k] * q - 1e-9 and A[k] >= prevA[k]:
                        eng[k] = True
        for k in (1, 2):
            if eng[k] and w - (A[k] - f[k] * q + SEAT) > 1e-7:
                eng[k] = False
            if not eng[k]:
                while A[k] + SEAT - w <= (f[k] - 1) * q - drop[k]:
                    f[k] -= 1
        push = [k for k in (1, 2) if eng[k]]
        if hz and i and w > w_free + 1e-12:
            om = (w - w_old) / dt
        log.append(dict(i=i, th=th, g1=g1, g2=g2, a1=a1, a2=a2, A1=A[1], A2=A[2], w=w, f1=f[1], f2=f[2],
                        e1=f[1] if eng[1] else None, e2=f[2] if eng[2] else None, push=push))
        prevA = A
    return log


@lru_cache(None)
def sim_nominal():
    return simulate()


def cycle_rows(k=1, n_per=720):
    lg = sim_nominal()
    return [r for r in lg if k * n_per <= r["i"] <= (k + 1) * n_per]


def per_cycle(lg, n_per=720):
    ws = [r["w"] for r in lg if r["i"] % n_per == 0]
    return [b - a for a, b in zip(ws, ws[1:])]


# ═════════════════ 바퀴 ═════════════════
@lru_cache(None)
def wheel_outline():
    pts = []
    SUB = 8
    for k in range(NT):
        for i in range(SUB + 1):
            f = i / SUB
            a = (k + f) * QD * DEG
            r = RA - (RA - RR) * f
            pts.append((r * math.cos(a), r * math.sin(a)))
    return Polygon(pts).buffer(0)


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def rot_about(m, c, deg):
    return m.translate((-c[0], -c[1], 0.0)).rotate((0.0, 0.0, deg)).translate((c[0], c[1], 0.0))


def vol(m):
    return float(m.volume())


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _com(m):
    c = K.to_mesh(m).center_mass
    return float(c[0]), float(c[1]), float(c[2])


def teardrop(cx, cy, r, up=(0.0, 1.0)):
    """구멍(옆으로 눕혀 뽑을 때 위쪽이 뾰족) — up 쪽으로 뾰족"""
    ux, uy = up
    k = r * math.sqrt(0.5)
    px, py = -uy, ux
    tip = (cx + ux * r * math.sqrt(2), cy + uy * r * math.sqrt(2))
    a = (cx + ux * k + px * k, cy + uy * k + py * k)
    b = (cx + ux * k - px * k, cy + uy * k - py * k)
    return unary_union([Point(cx, cy).buffer(r, 48), Polygon([a, tip, b])])


@lru_cache(None)
def wheel_local():
    """바퀴(가운데 원점, 각 0): 톱니 띠 z 10.5~24.5 + 뒤 쪽 판(바퀴살 창 6) + 허브 + 앞면 표시 구멍"""
    spokes = unary_union([affinity.rotate(box(0, -3.0, R_IN, 3.0), 30 + 60 * k, origin=(0, 0)) for k in range(6)])
    windows = circ(R_IN - 3.0, n=128).difference(circ(HUB_R + 3.0)).difference(spokes)
    web = wheel_outline().difference(windows).difference(K.turn_hole())
    ring = wheel_outline().difference(circ(R_IN, n=128))
    m = K.prism(web, Z_WEB[0], Z_WEB[1])
    m = m + K.prism(ring, Z_WEB[1] - 0.01, Z_WHEEL[1])
    m = m + K.prism(circ(HUB_R).difference(K.turn_hole()), Z_WEB[1] - 0.01, Z_WHUB[1])
    m = m - _cyl(1.6, Z_WHEEL[1] - 1.5, Z_WHEEL[1] + 1, R_IN + 2.0, 0.0, 24)
    return m


def wheel_solid(w, Ow=W):
    return wheel_local().rotate((0.0, 0.0, w)).translate((Ow[0], Ow[1], 0.0))


def wheel_plan(w, Ow=W):
    return affinity.translate(affinity.rotate(K.D.man_plan(wheel_local()), w, origin=(0, 0)), *Ow)


def wheel_world(w, Ow=W):
    return affinity.translate(affinity.rotate(wheel_outline(), w, origin=(0, 0)), *Ow)


# ═════════════════ 폴 ═════════════════
def _rot2(p, deg):
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


# 무게 혹: 앉은 자세에서 바퀴 가운데 기준 극좌표(각 도, 반지름 mm). 코 끝(각 0) 너머 이끝 바깥을 따라 반시계로 뻗어 무게 중심을 바퀴 쪽으로
# 뒤 폴은 바퀴 위에 얹혀 몸 자체의 무게 중심이 꼬치보다 바퀴 쪽에 있어 짧은 코 끝 혹만 둬요
EXT = {1: (-3.0, 30.0, RA + 1.6, RA + 8.5), 2: (-3.0, 8.0, RA + 1.6, RA + 6.0)}
LUMP = {1: None, 2: None}           # 끝 쪽 두꺼운 혹(각, 각, 바깥 반지름)


@lru_cache(None)
def pawl_polys(k):
    """폴 윤곽(폴 로컬: 원점 = 꼬치, 코 끝 = (Lp, 0)). 돌려줌: (전체 윤곽, 코 윤곽)"""
    kap, lp = KAP[k], LP[k]
    Qp = (RQ * math.cos(-kap * DEG), RQ * math.sin(-kap * DEG))
    b0 = math.degrees(math.atan2(-Qp[1], RT - Qp[0]))

    def loc(r, ad):
        return _rot2((r * math.cos(ad * DEG) - Qp[0], r * math.sin(ad * DEG) - Qp[1]), -b0)

    cut = -6.0
    r_in, r_out = RA + 1.0, RA + 4.25
    n = 16
    body = []
    for i in range(n + 1):
        a = -kap - 3.2 + (cut + kap + 3.2) * i / n
        body.append(loc(RQ + 2.6 + (r_out - RQ - 2.6) * i / n, a))
    for i in range(n, -1, -1):
        a = -kap - 3.2 + (cut + kap + 3.2) * i / n
        body.append(loc(RQ - 2.6 + (r_in - RQ + 2.6) * i / n, a))
    nose = Polygon([loc(r_out, cut), loc(r_out - 0.5, -1.2), (lp, 0.0), loc(r_in, cut)])
    parts = [Polygon(body).buffer(0), nose, Point(0, 0).buffer(P_HUB, 64)]
    a0, a1, e0, e1 = EXT[k]
    sec = [loc(e1, a0 + (a1 - a0) * i / 40) for i in range(41)] + [loc(e0, a1 - (a1 - a0) * i / 40) for i in range(41)]
    parts.append(Polygon(sec).buffer(0))
    if LUMP[k]:
        l0, l1, lr = LUMP[k]
        sec = [loc(lr, l0 + (l1 - l0) * i / 24) for i in range(25)] + [loc(e0, l1 - (l1 - l0) * i / 24) for i in range(25)]
        parts.append(Polygon(sec).buffer(0))
    full = unary_union(parts).buffer(0.4, 16).buffer(-0.4, 16)
    full = unary_union([full, nose]).buffer(0)
    return full, nose


def pawl_flat(k, hole=True):
    g = pawl_polys(k)[0]
    return g.difference(K.turn_hole()).buffer(0) if hole else g


def pawl_world(k, Q, beta, hole=False):
    return affinity.translate(affinity.rotate(pawl_flat(k, hole), beta, origin=(0, 0)), *Q)


@lru_cache(None)
def pawl_local(k):
    z = Z_P1 if k == 1 else Z_P2
    return K.prism(pawl_flat(k), *z)


def pawl_solid(k, Q, beta):
    return pawl_local(k).rotate((0.0, 0.0, beta)).translate((Q[0], Q[1], 0.0))


def pawl_print(k):
    return _place(pawl_local(k))


@lru_cache(None)
def pawl_cg(k):
    m = pawl_local(k)
    c = _com(m)
    return vol(m) * RHO_PLA * FILL, (c[0], c[1])


def seat_beta(k, a, w_unused=None, geo=None):
    geo = geo or nominal()
    Q = pin_xy(k, a, geo["Wa"])
    A = seat_angle(k, a, geo)
    N = (geo["Ow"][0] + RT * math.cos(A * DEG), geo["Ow"][1] + RT * math.sin(A * DEG))
    return math.degrees(math.atan2(N[1] - Q[1], N[0] - Q[0]))


def _rest(k, Q, wpoly, b_seat):
    """폴이 위에서 제 무게로 내려앉아 바퀴에 처음 닿는 각(도). 들린 쪽 = 각이 작은 쪽"""
    P = pawl_flat(k, False)
    clip = Point(*Q).buffer(60, 32)
    wp = wpoly.intersection(clip)

    def hit(b):
        return affinity.translate(affinity.rotate(P, b, origin=(0, 0)), *Q).intersects(wp)
    b = b_seat - 30.0
    if hit(b):
        return None
    step = 1.5
    while b + step <= b_seat + 2.0 and not hit(b + step):
        b += step
    lo, hi = b, b + step
    for _ in range(14):
        m = (lo + hi) / 2
        if hit(m):
            hi = m
        else:
            lo = m
    return lo


@lru_cache(None)
def pose(i):
    """기록 i 번째 자세: 폴 각(실제 윤곽으로 내려앉힌 각), 꼬치 자리"""
    return pose_r(sim_nominal()[i])


def pose_r(r):
    """흉내 기록 한 줄 r 의 자세"""
    wp = wheel_world(r["w"])
    out = dict(r)
    for k in (1, 2):
        a = r["a%d" % k]
        Q = pin_xy(k, a)
        bs = seat_beta(k, a)
        if r["e%d" % k] is not None:
            b = bs
        else:
            # 코는 앞의 면 f 뒤쪽 골에 있으므로(지나온 길), 면 f 너머 톱니는 빼고 내려앉힌다
            a0 = r["w"] + r["f%d" % k] * QD - 0.05
            fan = Polygon([W] + [(W[0] + 70 * math.cos((a0 + 11.8 * t / 12) * DEG), W[1] + 70 * math.sin((a0 + 11.8 * t / 12) * DEG)) for t in range(13)])
            b = _rest(k, Q, wp.difference(fan), bs)
        out["Q%d" % k] = Q
        out["b%d" % k] = b
        out["bs%d" % k] = bs
    return out


# ═════════════════ 팔 ═════════════════
def _arm_plan(k):
    """팔 각 0 의 평면(축 원점 W)"""
    rE = RE1 if k == 1 else RE2
    q = _rot2((RQ, 0.0), DEL[k])
    g = unary_union([K.stadium((0, 0), (rE, 0), BAR_W), K.stadium((0, 0), q, BAR_W), circ(HUB_R), circ(EAR_R, (rE, 0)), circ(EAR_R, q)])
    g = g.difference(K.turn_hole()).difference(K.fit_hole(*q))
    g = g.difference(K.fit_hole(rE, 0) if k == 1 else circ(PIN_HOLE / 2, (rE, 0), 48))
    return g.buffer(0)


@lru_cache(None)
def arm_local(k):
    if k == 1:
        return K.prism(_arm_plan(1), *Z_HIGH)
    m = K.prism(_arm_plan(2), *Z_LOW)
    return m + K.prism(circ(HUB_R - 1.0).difference(K.turn_hole()), Z_BOSS2[0], Z_LOW[0] + 0.5)


def arm_solid(k, a):
    return arm_local(k).rotate((0.0, 0.0, a)).translate((W[0], W[1], 0.0))


def arm_print(k):
    m = arm_local(k)
    if k == 2:
        m = m.rotate((180.0, 0.0, 0.0))
    return _place(m)


def arm_plan(k, a):
    return affinity.translate(affinity.rotate(_arm_plan(k), a, origin=(0, 0)), *W)


def ear_xy(k, a):
    rE = RE1 if k == 1 else RE2
    return (W[0] + rE * math.cos(a * DEG), W[1] + rE * math.sin(a * DEG))


# ═════════════════ 발판 ═════════════════
def _foot_poly(fx, gmin):
    s, c = math.sin(gmin * DEG), math.cos(gmin * DEG)
    yb = lambda x: (K.BASE_TOP - F[1] - x * s) / c
    return Polygon([(fx[0], -BAR_W / 2 + 0.5), (fx[1], -BAR_W / 2 + 0.5), (fx[1], yb(fx[1])), (fx[0], yb(fx[0]))])


def _treadle_plan(k):
    """발판(받침축 원점, 기울기 0) 평면: 줄 + 축 고리 + 이음대 자리 돋을 + 누르는 판 + 멈춤 발"""
    L = TLEN1 if k == 1 else TLEN2
    rho = RHO1 if k == 1 else RHO2
    pad = PAD1_X if k == 1 else PAD2_X
    g = unary_union([K.stadium((0, 0), (L - BAR_W / 2, 0), BAR_W), circ(HUB_R), circ(EAR_R, (rho, 0)),
                     box(pad[0], PAD_Y[0], pad[1], PAD_Y[1])])
    g = g.difference(K.turn_hole())
    g = g.difference(K.fit_hole(rho, 0) if k == 1 else circ(PIN_HOLE / 2, (rho, 0), 48))
    g = g.difference(circ(TIE_HOLE / 2, (RHOC, 1.5), 32))
    return g.buffer(0)


def foot_plan(k):
    return _foot_poly(FOOT1_X if k == 1 else FOOT2_X, G_MID - G_AMP)


@lru_cache(None)
def treadle_local(k):
    z = Z_HIGH if k == 1 else Z_LOW
    pad = PAD1_X if k == 1 else PAD2_X
    m = K.prism(_treadle_plan(k), *z)
    m = m + K.prism(box(pad[0], PAD_Y[0], pad[1], PAD_Y[1]), z[1] - 0.5, Z_PAD)
    m = m + K.prism(foot_plan(k).union(box((FOOT1_X if k == 1 else FOOT2_X)[0], -1.0, (FOOT1_X if k == 1 else FOOT2_X)[1], 0.0)), z[0], Z_PAD)
    return m


def treadle_solid(k, g):
    return treadle_local(k).rotate((0.0, 0.0, g)).translate((F[0], F[1], 0.0))


def treadle_print(k):
    return _place(treadle_local(k))


def treadle_plan(k, g):
    pl = unary_union([_treadle_plan(k), foot_plan(k)])
    return affinity.translate(affinity.rotate(pl, g, origin=(0, 0)), *F)


def tread_pt(k, g, x, y=0.0):
    p = _rot2((x, y), g)
    return (F[0] + p[0], F[1] + p[1])


# ═════════════════ 이음대 ═════════════════
@lru_cache(None)
def rod_local(k):
    """원점 = 아래(발판) 고리, +x 로 위(팔) 고리"""
    L = LEN1 if k == 1 else LEN2
    g = unary_union([K.stadium((0, 0), (L, 0), ROD_W), circ(ROD_EYE), circ(ROD_EYE, (L, 0))])
    if k == 1:
        g = g.difference(K.turn_hole()).difference(K.turn_hole(L, 0))
        return K.prism(g.buffer(0), *Z_ROD1)
    m = K.prism(g, *Z_ROD2)
    for x in (0.0, L):
        m = m + _cyl(PIN_D / 2, Z_PIN2[0], Z_PIN2[1], x, 0.0, 48)
    return m


def rod_solid(k, T, E):
    ang = math.degrees(math.atan2(E[1] - T[1], E[0] - T[0]))
    return rod_local(k).rotate((0.0, 0.0, ang)).translate((T[0], T[1], 0.0))


def rod_print(k):
    return _place(rod_local(k))


def rod_plan(k, T, E):
    L = LEN1 if k == 1 else LEN2
    g = unary_union([K.stadium((0, 0), (L, 0), ROD_W), circ(ROD_EYE), circ(ROD_EYE, (L, 0))])
    hole = (K.turn_hole(), K.turn_hole(L, 0)) if k == 1 else ()
    for h in hole:
        g = g.difference(h)
    ang = math.degrees(math.atan2(E[1] - T[1], E[0] - T[0]))
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), *T)


# ═════════════════ 발판 받침대(ㄷ 모양) ═════════════════
PED_X = (F[0] - 9.0, F[0] + 9.0)
PED_TOP = F[1] + 9.0
PED_BR = F[1] - 12.0                # 다리(아래 이음) 윗면


@lru_cache(None)
def pedestal_solid():
    """옆에서 본 ㄷ(뒤 벽 + 앞 벽 + 아래 다리)을 x 로 18 mm 밀어 낸 것. D3 구멍(물방울 모양, +x 로 뾰족)"""
    def bx(y0, y1, z0, z1):
        return mf.Manifold.cube((PED_X[1] - PED_X[0], y1 - y0, z1 - z0)).translate((PED_X[0], y0, z0))
    m = bx(K.BASE_TOP, PED_TOP, *Z_PED_B) + bx(K.BASE_TOP, PED_TOP, *Z_PED_F) + bx(K.BASE_TOP, PED_BR, Z_PED_B[0], Z_PED_F[1])
    hole = K.prism(teardrop(F[0], F[1], K.FIT_D / 2, (1.0, 0.0)), -1.0, Z_PED_F[1] + 1.0)
    return m - hole


def pedestal_print():
    return _place(pedestal_solid().rotate((0.0, -90.0, 0.0)))


def pedestal_plan():
    return box(PED_X[0], K.BASE_TOP, PED_X[1], PED_TOP).difference(K.fit_hole(*F))


# ═════════════════ 풀리 틀·풀리 ═════════════════
FPL_X, FPL_Y = (37.0, 65.0), (62.0, 98.0)
CH_Y = (YP - 7.0, YP + 7.0)
CH_ZT = ZP + 6.5
CH_X = ((XP - PW / 2 - CH_GAP - CH_T, XP - PW / 2 - CH_GAP), (XP + PW / 2 + CH_GAP, XP + PW / 2 + CH_GAP + CH_T))
AXLE_X = (CH_X[0][0] - (AXLE_L - (CH_X[1][1] - CH_X[0][0])) / 2, CH_X[1][1] + (AXLE_L - (CH_X[1][1] - CH_X[0][0])) / 2)


def prism_x(poly_yz, x0, x1):
    """평면 모양(y, z)을 x 로 x0~x1 밀어 낸 입체"""
    m = K.prism(poly_yz, 0.0, x1 - x0)              # (y, z, x)
    return m.transform([[0, 0, 1, x0], [1, 0, 0, 0], [0, 1, 0, 0]])


@lru_cache(None)
def frame_solid():
    plate = box(FPL_X[0], FPL_Y[0], FPL_X[1], FPL_Y[1])
    for h in FRAME_H:
        plate = plate.difference(K.fit_hole(*K.hole(h)))
    m = K.prism(plate, *Z_FPL)
    cheek = box(CH_Y[0], Z_FPL[1] - 0.5, CH_Y[1], CH_ZT)
    cheek = cheek.difference(teardrop(YP, ZP, K.FIT_D / 2, (0.0, 1.0)))
    for x0, x1 in CH_X:
        m = m + prism_x(cheek, x0, x1)
    return m


def frame_print():
    return _place(frame_solid())


@lru_cache(None)
def pulley_local():
    zm, run = PW / 2, RO - RB
    prof = [(0, 0), (RO, 0), (RO, zm - GW / 2 - run), (RB, zm - GW / 2), (RB, zm + GW / 2), (RO, zm + GW / 2 + run), (RO, PW), (0, PW)]
    m = mf.Manifold.revolve(mf.CrossSection([[tuple(p) for p in prof]]), 128)
    return m - K.prism(K.turn_hole(), -1, PW + 1)


def pulley_solid():
    """축이 x 로 누운 풀리(조립 자리)"""
    return pulley_local().rotate((0.0, 90.0, 0.0)).translate((XP - PW / 2, YP, ZP))


def pulley_print():
    return _place(pulley_local())


def axle_solid():
    m = mf.Manifold.cylinder(AXLE_L, K.SKEWER_D / 2, K.SKEWER_D / 2, 32).rotate((0.0, 90.0, 0.0))
    return m.translate((AXLE_X[0], YP, ZP))


# ═════════════════ 끈 ═════════════════
def rope_top(k, g):
    """끈이 발판 윗면을 떠나는 곳(발판 가운데 면)"""
    x, y = tread_pt(k, g, RHOC, BAR_W / 2)
    return (x, y, ZH if k == 1 else ZL)


def rope_len(g1, g2):
    p1, p2 = rope_top(1, g1), rope_top(2, g2)
    l1 = math.dist((p1[0], p1[1]), (XP, YP))
    l2 = math.dist((p2[0], p2[1]), (XP, YP))
    return l1 + l2 + math.pi * R_ROPE


def _tube(pts, r):
    m = None
    for a, b in zip(pts, pts[1:]):
        cap = mf.Manifold.batch_hull([mf.Manifold.sphere(r, 16).translate(a), mf.Manifold.sphere(r, 16).translate(b)])
        m = cap if m is None else m + cap
    return m


def rope_strands(g1, g2, lift=0.3):
    out = []
    for k, g in ((1, g1), (2, g2)):
        x, y, z = rope_top(k, g)
        out.append(_tube([(x, y + lift + ROPE_D / 2, z), (XP, YP, z)], ROPE_D / 2))
    return out


def rope_solid(g1, g2):
    p1, p2 = rope_top(1, g1), rope_top(2, g2)
    arc = [(XP, YP + R_ROPE * math.sin(math.pi * i / 16), ZP + R_ROPE * math.cos(math.pi * i / 16)) for i in range(17)]
    return _tube([(p1[0], p1[1] + ROPE_D / 2, p1[2])] + arc + [(p2[0], p2[1] + ROPE_D / 2, p2[2])], ROPE_D / 2)


# ═════════════════ 자세 → 입체 ═════════════════
def state_parts(st):
    """한 자세의 움직이는 부품(이름, 입체)"""
    g1, g2, a1, a2 = st["g1"], st["g2"], st["a1"], st["a2"]
    E1, E2 = ear_xy(1, a1), ear_xy(2, a2)
    T1, T2 = tread_pt(1, g1, RHO1), tread_pt(2, g2, RHO2)
    Q1, Q2 = st["Q1"], st["Q2"]
    s1, s2 = rope_strands(g1, g2)
    return [
        ("바퀴", wheel_solid(st["w"])),
        ("위 팔", arm_solid(1, a1)), ("아래 팔", arm_solid(2, a2)),
        ("앞 폴", pawl_solid(1, Q1, st["b1"])), ("뒤 폴", pawl_solid(2, Q2, st["b2"])),
        ("앞 폴 꼬치", _sk(*Q1, *SK_Q1)), ("뒤 폴 꼬치", _sk(*Q2, *SK_Q2)),
        ("앞 폴 고리", _ring(*Q1, Z_PR[0])), ("뒤 폴 고리", _ring(*Q2, Z_PR[0])),
        ("앞 발판", treadle_solid(1, g1)), ("뒤 발판", treadle_solid(2, g2)),
        ("긴 이음대", rod_solid(1, T1, E1)), ("짧은 이음대", rod_solid(2, T2, E2)),
        ("귀 꼬치", _sk(*E1, *SK_E)), ("발판 꼬치", _sk(*T1, *SK_E)),
        ("귀 꼬치 고리", _ring(*E1, Z_R1R[0])), ("발판 꼬치 고리", _ring(*T1, Z_R1R[0])),
        ("앞 끈", s1), ("뒤 끈", s2),
    ]


def board_solid():
    holes = None
    for h in (WHEEL_H, TREAD_H) + FRAME_H:
        c = _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
        holes = c if holes is None else holes + c
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    return b - holes


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0] + 10, K.BASE_TOP, 63.0)).translate((K.BOARD_X[0] - 5, 0.0, 0.0))


@lru_cache(None)
def statics():
    s = [("뒤판", board_solid()), ("바닥판", base_solid()),
         ("바퀴 축 꼬치", _sk(*W, *SK_AX)), ("바퀴 축 고리", _ring(*W, Z_FR[0])),
         ("발판 축 꼬치", _sk(*F, *SK_AX)), ("발판 축 고리", _ring(*F, Z_FR[0])),
         ("받침대", pedestal_solid()), ("풀리 틀", frame_solid()), ("풀리", pulley_solid()), ("풀리 축", axle_solid())]
    for h in FRAME_H:
        s.append((f"틀 꼬치 {h}", _sk(*K.hole(h), *SK_FR)))
    return s


def _bb_hit(a, b, pad=0.0):
    ba, bb = a.bounding_box(), b.bounding_box()
    return not (ba[3] + pad < bb[0] or bb[3] + pad < ba[0] or ba[4] + pad < bb[1] or bb[4] + pad < ba[1] or ba[5] + pad < bb[2] or bb[5] + pad < ba[2])


SKIP = {("앞 끈", "앞 발판"), ("뒤 끈", "뒤 발판"), ("앞 끈", "풀리"), ("뒤 끈", "풀리")}


def overlaps(states):
    st = statics()
    worst, bad, n = 0.0, [], 0
    for r in states:
        mv = state_parts(r)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                if (mv[i][0], mv[j][0]) in SKIP or (mv[j][0], mv[i][0]) in SKIP:
                    continue
                n += 1
                if not _bb_hit(mv[i][1], mv[j][1]):
                    continue
                v = vol(mv[i][1] ^ mv[j][1])
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}({r['i']}) {v:.2f}")
            for sn, sm in st:
                if (mv[i][0], sn) in SKIP:
                    continue
                n += 1
                if not _bb_hit(mv[i][1], sm):
                    continue
                v = vol(mv[i][1] ^ sm)
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}({r['i']}) {v:.2f}")
    # 고정된 것끼리
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            n += 1
            if _bb_hit(st[i][1], st[j][1]):
                v = vol(st[i][1] ^ st[j][1])
                if st[i][0] == "뒤판" and "꼬치" in st[j][0] or st[i][0] == "풀리" and st[j][0] == "풀리 축":
                    continue
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{st[i][0]} · {st[j][0]} {v:.2f}")
    return bad, worst, n


def sample_states():
    """한 주기(두 번째): 발판 15° 마다 + 미는 폴이 바뀌는 때 앞뒤"""
    rows = cycle_rows(1)
    pick = [r["i"] for r in rows if r["i"] % 30 == 0]
    for a, b in zip(rows, rows[1:]):
        if a["push"] != b["push"]:
            pick += [a["i"], b["i"]]
    seen, out = set(), []
    for i in pick:
        if i not in seen:
            seen.add(i)
            out.append(pose(i))
    return out


# ═════════════════ 목록 ═════════════════
PARTS = [
    dict(file="082-wheel.stl", label="래칫 바퀴(톱니 30개, 한 몸)", count=1, make=lambda: _place(wheel_local()),
         pose="뒤판 쪽 면(바퀴살 판이 있는 쪽)을 바닥에 놓고 뽑아요(서포트 없음)"),
    dict(file="082-arm-up.stl", label="위 팔(긴 팔, 앞)", count=1, make=lambda: arm_print(1), pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="082-arm-low.stl", label="아래 팔(가지 둘, 뒤 돋을)", count=1, make=lambda: arm_print(2),
         pose="앞면을 바닥에 놓아 축 둘레 돋을이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="082-pawl-front.stl", label="앞 폴(위 팔에 달리는 폴, 코 너머 무게 혹)", count=1, make=lambda: pawl_print(1), pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="082-pawl-back.stl", label="뒤 폴(아래 팔에 달려 바퀴 위에 얹히는 폴)", count=1, make=lambda: pawl_print(2), pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="082-treadle-front.stl", label="앞 발판(누르는 판 + 멈춤 발)", count=1, make=lambda: treadle_print(1),
         pose="뒤판 쪽 면을 바닥에 놓아 누르는 판이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="082-treadle-back.stl", label="뒤 발판(긴 발판, 누르는 판 + 멈춤 발)", count=1, make=lambda: treadle_print(2),
         pose="뒤판 쪽 면을 바닥에 놓아 누르는 판이 위로 서게 뽑아요(서포트 없음)"),
    dict(file="082-rod-long.stl", label="긴 이음대(위 팔 귀와 앞 발판)", count=1, make=lambda: rod_print(1), pose="납작하게 눕혀 뽑아요(서포트 없음)"),
    dict(file="082-rod-short.stl", label="짧은 이음대(한 몸 굴대 2개)", count=1, make=lambda: rod_print(2),
         pose="굴대가 위로 서게 눕혀 뽑아요(서포트 없음)"),
    dict(file="082-pedestal.stl", label="발판 받침대(ㄷ 모양)", count=1, make=pedestal_print,
         pose="옆면을 바닥에 놓아 ㄷ 모양이 보이게 뽑아요. 구멍은 물방울 모양이라 서포트가 없어도 돼요"),
    dict(file="082-pulley-frame.stl", label="풀리 틀(판 + 볼 둘)", count=1, make=frame_print,
         pose="판을 바닥에 놓아 볼이 위로 서게 뽑아요. 축 구멍은 물방울 모양(서포트 없음)"),
    dict(file="082-pulley.stl", label="풀리(V 홈)", count=1, make=pulley_print, pose="납작하게 눕혀 뽑아요(서포트 없음)"),
]


# ═════════════════ 끈 길이 ═════════════════
TIE = 70.0                           # 매듭 두 곳(발판에 꿰어 두 번 묶기) 몫


def rope_cut():
    L = rope_len(G_MID, G_MID)
    return L, int(math.ceil((L + 2 * TIE) / 50.0) * 50)


def rope_gauge(rope=0.0):
    """끈 길이 맞추기: 앞 발판을 멈춤 발까지 누른 채 뒤 발판 멈춤 발 밑(가장 낮은 곳)이 바닥판 위 몇 mm 인가.
    rope = 끈이 바른 길이보다 긴 mm(실제 끈 길이 식을 풀어 잼)"""
    gmin = G_MID - G_AMP
    L0 = rope_len(gmin, G_MID + G_AMP) + rope
    lo, hi = gmin, G_MID + G_AMP + 3.0
    for _ in range(60):
        m = (lo + hi) / 2
        if rope_len(gmin, m) > L0:
            lo = m
        else:
            hi = m
    fp = affinity.translate(affinity.rotate(foot_plan(2), (lo + hi) / 2, origin=(0, 0)), *F)
    return fp.bounds[1] - K.BASE_TOP


def still_frac():
    one = cycle_rows(1)
    return 100.0 * sum(1 for a, b in zip(one, one[1:]) if b["w"] <= a["w"] + 1e-9) / (len(one) - 1)


STILL = still_frac()
GAUGE = rope_gauge()
GAUGE_LO, GAUGE_HI = math.ceil(rope_gauge(ROPE_TOL)), math.floor(rope_gauge(-ROPE_TOL))   # 끈이 길면 낮아요


# ═════════════════ 안내 글 ═════════════════
def _guide():
    L, cut = rope_cut()
    return dict(
        principle=f"래칫은 톱니바퀴가 한쪽으로만 돌게 하는 장치예요. 폴은 톱니를 밀거나 막는 갈고리예요. "
                  "두 발판을 손가락으로 번갈아 눌러요. 발판은 이음대(양 끝에 구멍이 있는 막대)로 흔들 팔과 이어져 있고, 두 팔은 바퀴 축 하나에서 따로 흔들려요. "
                  "팔이 올라갈 때 팔에 달린 폴이 톱니를 밀어 바퀴를 반시계로 돌리고, 팔이 내려갈 때는 폴이 톱니 비탈을 타 넘어 물러나요. "
                  "두 발판의 끈은 풀리(홈 바퀴)를 넘어 서로 이어져 있어서, 한쪽 발판을 누르면 끈이 다른 쪽 발판을 끌어 올려요. "
                  f"그래서 한 팔이 물러나는 동안 다른 팔이 밀고, 바퀴는 한 폴이 다음 폴에게 일을 넘길 때 쉬어요(한 왕복의 약 {STILL:.0f} %). 나머지 때에는 계속 돌아요. 발판을 한 번 오가면 톱니 2개(24도) 가요. "
                  "바퀴를 손으로 거꾸로(시계 방향) 돌리려 하면 폴 끝이 톱니 면에 걸려 돌지 않아요.",
        steps=[
            f"꼬치를 표대로 잘라요: 40 mm 2개, 15 mm 6개, 20 mm 1개. 끈은 {cut // 10} cm 잘라요. 무대는 똑바로 세워요.",
            f"아래 팔(가지가 둘인 팔)의 위로 뻗은 가지 끝 작은 구멍에 15 mm 꼬치를 꽂아, 꼬치 끝이 팔 뒷면과 맞게 꼭 끼워요. 앞으로 나온 꼬치에 뒤 폴(아래 팔에 달리는 폴)과 얇은 고리를 끼워요. "
            f"짧은 이음대의 위 굴대를 아래 팔 귀 구멍에 뒤에서 꽂아요. {WHEEL_H} 구멍에 40 mm 꼬치를 뒤에서 꼭 끼우고, 아래 팔을 뒤쪽 돋을(축 둘레에 동그랗게 튀어나온 곳)이 뒤판에 닿을 때까지 밀어 넣어요.",
            f"뒤 발판(긴 발판)의 축 고리(발판 한쪽 끝의 동그란 구멍 부분)를 발판 받침대의 홈에 넣어요. 짧은 이음대의 아래 굴대가 뒤 발판 구멍에 들어가게 하면서 받침대를 바닥판 위 {TREAD_H} 자리에 세워요. "
            f"{TREAD_H} 구멍에 40 mm 꼬치를 뒤에서 받침대와 뒤 발판을 꿰어 꽂아요.",
            f"뒤 폴 끝을 손가락으로 살짝 들고 바퀴를 {WHEEL_H} 꼬치에 밀어 넣어요. 놓으면 뒤 폴이 바퀴 위에 얹혀 폴 끝이 톱니 사이 홈에 들어가요.",
            f"위 팔의 작은 구멍(축에서 가까운 쪽)에 15 mm 꼬치를 앞에서 꽂아 뒤로 9 mm 나오게 하고, 앞 폴(위 팔에 달리는 폴)과 얇은 고리를 뒤쪽에 끼워요. "
            f"앞 폴 끝을 들고 위 팔을 {WHEEL_H} 꼬치에 끼운 뒤 앞에 얇은 고리를 끼워요.",
            f"앞 발판을 {TREAD_H} 꼬치에 끼우고 얇은 고리를 끼워요. 15 mm 꼬치 두 개를 위 팔 귀 구멍과 앞 발판 구멍에 각각 앞에서 꽂아 뒷면과 맞추고, 긴 이음대를 걸고 얇은 고리를 끼워요.",
            f"{FRAME_H[0]}·{FRAME_H[1]} 구멍에 15 mm 꼬치를 뒤에서 꼭 끼우고 풀리 틀을 끼워요. 풀리를 풀리 틀의 두 볼(판에서 앞으로 선 두 기둥) 사이에 넣고 20 mm 꼬치를 두 볼의 구멍으로 가로로 꿰어요.",
            f"끈 한쪽 끝을 뒤 발판의 끈 구멍에 꿰어 두 번 묶고, 풀리 홈 위로 넘겨 앞 발판의 끈 구멍에 꿰어요. 앞 발판을 멈춤 발이 바닥판에 닿게 누른 채, "
            f"뒤 발판을 손으로 들어 멈춤 발 밑이 바닥판에서 {GAUGE:.0f} mm 떨어지게 하고(자로 재요) 끈을 팽팽히 당겨 두 번 묶어요. 묶은 뒤 다시 재어 {GAUGE_LO:.0f}~{GAUGE_HI:.0f} mm 이면 돼요. "
            "끈이 길면 한 번 오가도 톱니가 하나만 갈 수 있어요.",
            "오른쪽 끝의 두 누르는 판을 손가락으로 번갈아 끝까지(멈춤 발이 바닥판에 닿을 때까지) 눌러요. 앞 발판을 누르면 끈이 뒤 발판을 끌어 올려 뒤 폴이 밀고, "
            "뒤 발판을 누르면 앞 발판이 올라와 앞 폴이 밀어요. 한 번 오가면 톱니 2개 가고, 바퀴는 늘 반시계로만 돌아요. "
            "바퀴를 손으로 시계 방향(거꾸로)으로 돌려 보세요. 폴 끝이 톱니 면에 걸려 돌지 않아요.",
        ],
        ask=["발판을 한 번 오가면 바퀴는 톱니 몇 개, 몇 도 돌까요? 바퀴가 한 바퀴 돌려면 발판을 몇 번 오가야 할까요?",
             "끈을 풀어 두 발판을 따로 놀게 하면 어떻게 될까요? 한쪽만 누르면 다른 팔은 무슨 일을 할지 생각해 봐요.",
             "바퀴를 손으로 거꾸로(시계 방향) 돌려 보면 어떻게 될까요? 왜 그런지 폴 끝을 보며 알아봐요."],
        simplify=_simplify(),
        note="바퀴는 뒤판 쪽 면, 아래 팔은 앞면을 바닥에 놓고 뽑아요. 발판 둘은 누르는 판이 위로 서게, 받침대는 옆으로 눕혀 뽑아요. 채움 20% 이상, 벽 3겹으로 해요. "
             "폴은 꼬치 둘레를 아주 가볍게 돌아야 해요. 안 돌면 구멍을 꼬치로 한 번 돌려 다듬어요. 짧은 이음대 굴대는 팔·발판 구멍에서 가볍게 돌아야 해요.",
    )


def _simplify():
    return [
        f"바퀴 축과 발판 받침축은 3D 모델 자리에서 가장 가까운 구멍 {WHEEL_H}({math.dist(W, M_W):.1f} mm 옮김), {TREAD_H}({math.dist(F, M_F):.1f} mm 옮김)로 옮겼어요. "
        f"팔·발판의 길이는 모델 그대로 두고, 모델과 같은 방법(두 팔이 흔들리는 각의 합 = 톱니 2개 + 넘겨받는 헛걸음 2번)으로 다시 풀었어요.",
        f"넘겨받는 헛걸음은 모델 0.6° 에서 {EPS:g}° 로 늘렸어요. 꼬치 구멍 놀음(바퀴 가운데, 이음대 길이, 폴 길이가 0.3 mm 씩 어긋남)에 끈 길이가 {ROPE_TOL:g} mm 어긋난 것까지 겹치면 "
        f"두 폴의 박자가 몇 도 어긋나, 헛걸음이 작으면 한 폴이 다음 골로 떨어지지 못해 바퀴가 반만 돌아요(헛걸음 2°·3° 로는 어긋난 조합 몇 가지에서 실제로 반만 돌았어요). "
        f"그래서 발판 흔들림은 ±{G_AMP:.2f}°(모델 ±4.00°), 긴 이음대 {LEN1:.1f} mm(모델 86.1), "
        f"짧은 이음대 {LEN2:.1f} mm(모델 55.3), 팔 흔들림 {SV['s1']:.1f}°·{SV['s2']:.1f}°(모델 12.5°·12.7°)가 되었어요. 바퀴가 서 있는 때가 한 왕복의 약 {STILL:.0f} % 로 모델(약 14 %)보다 길어요.",
        f"폴 꼬치 자리는 바퀴 축에서 {RQ:g} mm(모델 {M_RQ:g} mm)로 조금 멀리 했어요. 출력 폴은 꼬치 구멍 둘레 살이 2 mm 있어야 해서, 모델 자리 그대로면 폴 고리가 이끝에 닿아요.",
        "모델은 두 폴이 모두 바퀴 오른쪽에 매달려요. 출력 폴은 가벼워서 꼬치 마찰을 이기고 톱니로 내려앉으려면 무게 중심이 꼬치보다 바퀴 쪽으로 넉넉히 나가야 해요. "
        "바퀴 오른쪽 아래에 매달린 폴은 무게가 바깥으로 쏠려 톱니에서 떨어지려 해요. 그래서 아래 팔에 위로 뻗은 가지를 달고 뒤 폴을 바퀴 위에 얹었어요. "
        f"바퀴와 두 팔은 모두 한 축으로 돌기 때문에, 폴을 톱니 10개(120°)만큼 돌려 놓아도 톱니에 걸리고 떨어지는 때는 모델과 똑같아요. "
        "앞 폴(바퀴 오른쪽)에는 코 너머로 이끝 바깥을 따라가는 무게 혹을 붙였어요.",
        f"앞 폴은 모델보다 톱니 하나(12°)만큼 길게 했어요(꼬치에서 코까지 {LP1:.1f} mm, 모델 비율로는 {math.sqrt(M_RQ ** 2 + RR ** 2 - 2 * M_RQ * RR * math.cos(KAP1_M * DEG)):.1f} mm). "
        f"코는 모델과 같은 때에 톱니에 걸리고, 들릴 때 코가 바퀴 둘레 쪽으로 덜 밀려 물러날 때 이끝을 넘고 {drop_angle(1):.1f}° 만 더 물러나면 다음 골로 떨어져요(실제 윤곽으로 잼).",
        f"모델은 사람이 발로 밟지만, 여기서는 손가락으로 눌러요. 뒤 발판은 누르는 판이 앞 발판 끝 너머에 오게 {TLEN2:.0f} mm 로 늘였고(모델 {M_TLEN:g} mm), 두 발판 끝에 앞으로 나온 누르는 판과 "
        f"바닥판에 닿는 멈춤 발을 붙였어요. 멈춤 발이 발판이 흔들리는 범위(±{G_AMP:.1f}°)를 정해 줘요.",
        f"모델의 사슬(띠)은 면실 끈으로, 바닥에 선 풀리 틀은 뒤판에 꽂는 틀로 했어요. 끈은 두 발판 가운데 면(뒤판에서 {ZL:g}·{ZH:g} mm)을 지나고, 풀리 끈 반지름은 그 간격의 절반인 {R_ROPE:g} mm 예요(모델 6.1 mm). "
        f"풀리는 발판 끈 구멍 바로 위에 두었어요(발판 받침축에서 오른쪽으로 {XP - F[0]:.1f} mm, 모델 {M_XP - M_F[0]:.1f} mm).",
        "모델의 발판 받침대(두 발판 사이)는 뒤 발판 뒤까지 감싸는 ㄷ 모양으로 했어요. 뒤 발판이 뒤판 쪽으로 밀리지 않게 하는 뒤 벽이 함께 있어요.",
        "모델처럼 짧은 이음대는 맨 뒤, 긴 이음대는 맨 앞에 있어요. 짧은 이음대는 한 몸 굴대 2개로 아래 팔과 뒤 발판에 꽂히고 뒤판과 그 사이에 갇혀 빠지지 않아요.",
        "모델 바퀴의 가벼운 구멍 6개 대신 바퀴살 창 6개를 두고, 앞면에 표시 구멍 하나를 뚫어 몇 칸 돌았는지 보게 했어요.",
    ]


GUIDE = _guide()


# ═════════════════ 그림 ═════════════════
def _show():
    rows = cycle_rows(1)
    best = min(rows, key=lambda r: abs(r["th"] - 2 * math.pi - 2.2))
    return pose(best["i"])


def _scene(f, st, op=0.95):
    g1, g2, a1, a2 = st["g1"], st["g2"], st["a1"], st["a2"]
    E1, E2 = ear_xy(1, a1), ear_xy(2, a2)
    T1, T2 = tread_pt(1, g1, RHO1), tread_pt(2, g2, RHO2)
    C = K.D.C
    f.path(rod_plan(2, T2, E2), "#fde7c7", C["part_s"], 0.9, 0.9)
    f.printed(arm_plan(2, a2), 0.6)
    f.printed(treadle_plan(2, g2), 0.6)
    f.printed(pedestal_plan(), 0.7)
    f.printed(wheel_plan(st["w"]), 0.85)
    f.printed(pawl_world(2, st["Q2"], st["b2"], True), op)
    f.printed(pawl_world(1, st["Q1"], st["b1"], True), op)
    f.printed(arm_plan(1, a1), op)
    f.printed(treadle_plan(1, g1), op)
    f.printed(rod_plan(1, T1, E1), op)
    # 풀리 틀·풀리(앞에서 보면 네모)
    f.printed(box(FPL_X[0], FPL_Y[0], FPL_X[1], FPL_Y[1]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in FRAME_H])), 0.5)
    for x0, x1 in CH_X:
        f.printed(box(x0, CH_Y[0], x1, CH_Y[1]), 0.8)
    f.printed(box(XP - PW / 2, YP - RO, XP + PW / 2, YP + RO), 0.95)
    f.path(box(AXLE_X[0], YP - K.SKEWER_D / 2, AXLE_X[1], YP + K.SKEWER_D / 2), "#d9b47a", "#6b4f2a", 0.8)
    p1, p2 = rope_top(1, g1), rope_top(2, g2)
    f.polyline([(p1[0], p1[1]), (XP, YP + RO - 1.5)], "#8b5a2b", 1.8)
    f.polyline([(p2[0], p2[1]), (XP, YP + RO - 1.5)], "#8b5a2b", 1.2, "3 2")
    return dict(E1=E1, E2=E2, T1=T1, T2=T2)


def draw():
    st = _show()
    C = K.D.C
    f = K.Fig(1100, 760)
    f.at(400, 650, 3.2)
    f.text(20, 28, f"{NO:03d} 두 발판으로 돌리는 래칫 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board()
    f.path(box(K.BOARD_X[0] - 5, 0, K.BOARD_X[1] + 5, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    pts = _scene(f, st)
    f.skewer_end(*W, name=WHEEL_H, dy=-11)
    f.skewer_end(*F, name=TREAD_H, dy=-12)
    for h in FRAME_H:
        f.skewer_end(*K.hole(h), name=h, dy=-9)
    for p in (st["Q1"], st["Q2"], pts["E1"], pts["T1"]):
        f.skewer_end(*p, name="")
    f.arc_arrow(W[0], W[1], RA + 12, 195, 240)
    t1 = tread_pt(1, st["g1"], sum(PAD1_X) / 2, PAD_Y[1])
    t2 = tread_pt(2, st["g2"], sum(PAD2_X) / 2, PAD_Y[1])
    for t_, nm in ((t1, "누름 1"), (t2, "누름 2")):
        f.line(t_[0], t_[1] + 15, t_[0], t_[1] + 1.5, "arr", False, True)
        f.text(t_[0], t_[1] + 17.5, nm, "s")
    f.label(W[0] - 22, W[1] + 18, -112, 166, "래칫 바퀴(톱니 30)", "start")
    pw2 = pawl_world(2, st["Q2"], st["b2"])
    far = min(pw2.exterior.coords, key=lambda c: c[0])
    f.label(far[0] + 2, far[1], -112, 152, "뒤 폴(바퀴 위에 얹힘)", "start")
    pc1 = pawl_world(1, st["Q1"], st["b1"]).centroid
    f.label(pc1.x, pc1.y, 0, 166, "앞 폴(코 너머 무게 혹)", "start")
    f.label(*ear_xy(1, st["a1"]), 40, 150, "위 팔(앞)", "start")
    e2 = ear_xy(2, st["a2"])
    f.label(e2[0] + 3, e2[1] - 3, 40, 136, "아래 팔(뒤)", "start")
    f.label(XP + PW / 2, YP + 6, 68, 120, "풀리와 풀리 틀", "start")
    f.label(XP, 66, 68, 104, "끈(뒤 가닥은 점선)", "start")
    m1 = ((pts["E1"][0] + pts["T1"][0]) / 2, (pts["E1"][1] + pts["T1"][1]) / 2)
    f.label(m1[0] + 2, m1[1], 68, 80, "긴 이음대(앞)", "start")
    m2 = ((pts["E2"][0] + pts["T2"][0]) / 2, (pts["E2"][1] + pts["T2"][1]) / 2)
    f.label(m2[0] - 2, m2[1], -30, 54, "짧은 이음대(맨 뒤)", "end")
    f.label(F[0] + 6, K.BASE_TOP + 12, -112, 26, "발판 받침대", "start")
    f.label(*tread_pt(1, st["g1"], 115, -5), -40, 24, "앞 발판", "start")
    f.label(*tread_pt(2, st["g2"], 150, -5), -40, 14, "뒤 발판(긴 것)", "start")
    K.notes(f, 684, [
        "● 파란 글자 = 꼬치를 꽂는 구멍. 주황 빗금 = 출력 부품(옅을수록 뒤쪽). 갈색 선 = 끈. 빨간 아래 화살표 = 손가락으로 누르는 곳.",
        "● 누름 1(앞 발판)을 누르면 뒤 발판이 올라와 뒤 폴이 밀고, 누름 2(뒤 발판)를 누르면 앞 발판이 올라와 앞 폴이 밀어요. 한 번 오가면 톱니 2개(24도).",
        f"● 바퀴 축 {WHEEL_H}·발판 축 {TREAD_H} 은 40 mm, 풀리 틀 {FRAME_H[0]}·{FRAME_H[1]} 는 15 mm 꼬치. 앞뒤 차례는 오른쪽 옆모습의 번호를 보세요.",
    ])
    # 옆모습(오른쪽에서 본 층): 가로 = z(왼쪽이 뒤판), 세로 = y
    f.at(850, 650, 2.4)
    f.text(890, 70, "옆에서 본 앞뒤 차례", "t", "middle", px=True)
    f.text(890, 88, "(왼쪽이 뒤판)", "s", "middle", px=True)
    f.path(box(-6, 8, 0, 170), "#e8d3b0", "#9a7b4f", 0.8)
    lay = [(Z_ROD2, "짧은 이음대(맨 뒤)"), (Z_LOW, "아래 팔·뒤 발판"), (Z_P2, "뒤 폴"), (Z_PR, "폴 꼬치 고리"),
           (Z_P1, "앞 폴"), (Z_HIGH, "위 팔·앞 발판"), (Z_ROD1, "긴 이음대(맨 앞)")]
    for k_, ((z0, z1), nm) in enumerate(lay):
        f.printed(box(z0, 124, z1, 150), 0.9)
        f.text((z0 + z1) / 2, 152 + (k_ % 2) * 6.5, str(k_ + 1), "n")
        f.text(962, 300 + 17 * k_, f"{k_ + 1} {nm}", "s", "start", px=True)
    f.path(box(Z_WHEEL[0], 112, Z_WHEEL[1], 118), "#fde7c7", C["part_s"], 0.8)
    f.text((Z_WHEEL[0] + Z_WHEEL[1]) / 2, 105, "바퀴 톱니 띠", "s")
    f.path(circ(RO, (ZP, YP)), "#fbd7a6", C["part_s"], 0.9)
    f.path(LineString([(ZL, 45), (ZL, YP)] + [(ZP - R_ROPE * math.cos(math.pi * i / 16), YP + R_ROPE * math.sin(math.pi * i / 16)) for i in range(17)] + [(ZH, YP), (ZH, 45)]).buffer(0.75), "#8b5a2b", "#8b5a2b", 0.5)
    f.text(ZP + RO + 2, YP - 1, "풀리", "s", "start")
    f.printed(box(Z_LOW[0], 38, Z_LOW[1], 46), 0.8)
    f.printed(box(Z_HIGH[0], 38, Z_HIGH[1], 46), 0.8)
    f.text(ZP, 30, "두 발판(끈은 가운데 면)", "s")
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 두 발판으로 돌리는 래칫 조립 그림")
    return [a1, draw_parts(), draw_steps()]


def draw_parts():
    C = K.D.C
    g = K.Fig(1100, 960)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 12가지 + 꼬치 자르기 표", "h", "start", px=True)

    def put(geoms, cx, cy, sc, title, below=False):
        """여러 모양을 (cx, cy) px 가운데에 sc 배로 놓고 제목을 위(아래)에 단다"""
        bx0, by0, bx1, by1 = unary_union(geoms).bounds
        g.at(cx - sc * (bx0 + bx1) / 2, cy + sc * (by0 + by1) / 2, sc)
        ty = cy + sc * (by1 - by0) / 2 + 16 if below else cy - sc * (by1 - by0) / 2 - 9
        g.text(cx, ty, title, "s", "middle", px=True)

    wp = K.D.man_plan(wheel_local())
    put([wp], 140, 215, 1.7, f"래칫 바퀴 — 톱니 30, 지름 {2 * RA:.1f}, 두께 {Z_WHEEL[1] - Z_WHEEL[0]:g}")
    g.printed(wp, 1.0)
    put([_arm_plan(1)], 400, 150, 1.8, f"위 팔 — 두께 5, 귀 {RE1:g}, 폴 꼬치 {RQ:g}")
    g.printed(_arm_plan(1), 1.0)
    put([_arm_plan(2)], 400, 260, 1.8, f"아래 팔 — 귀 {RE2:g}(굴대 구멍 {PIN_HOLE:g}), 뒤 돋을", below=True)
    g.printed(_arm_plan(2), 1.0)
    g.path(circ(HUB_R - 1.0).difference(K.turn_hole()), "#fbbf24", C["part_s"], 1.0)
    put([pawl_flat(1)], 640, 215, 2.2, f"앞 폴 — 꼬치에서 코 끝 {LP1:.1f}")
    g.printed(pawl_flat(1), 1.0)
    put([pawl_flat(2)], 920, 215, 1.75, f"뒤 폴 — 꼬치에서 코 끝 {LP2:.1f}")
    g.printed(pawl_flat(2), 1.0)
    for k_, cy in ((1, 400), (2, 510)):
        tp = _treadle_plan(k_).union(foot_plan(k_))
        put([tp], 230, cy, 1.85, f"{'앞' if k_ == 1 else '뒤'} 발판 — 길이 {TLEN1 if k_ == 1 else TLEN2:g}, 누르는 판은 앞으로 {Z_PAD - (Z_HIGH if k_ == 1 else Z_LOW)[0]:g} 나옴")
        g.printed(tp, 1.0)
        g.label(RHOC, 1.5, RHOC - 22, -16, "끈 구멍", "end")
    put([rod_plan(1, (0, 0), (LEN1, 0))], 720, 400, 2.0, f"긴 이음대 — 구멍 사이 {LEN1:.1f}")
    g.printed(rod_plan(1, (0, 0), (LEN1, 0)), 1.0)
    put([rod_plan(2, (0, 0), (LEN2, 0))], 720, 490, 2.0, f"짧은 이음대 — 굴대 사이 {LEN2:.1f}, 굴대 지름 {PIN_D:g}")
    g.printed(rod_plan(2, (0, 0), (LEN2, 0)), 1.0)
    for x in (0.0, LEN2):
        g.path(circ(PIN_D / 2, (x, 0)), "#fbbf24", C["part_s"], 1.0)
    # 받침대 옆모습(가로 = 뒤판에서 앞으로)
    ped = [box(z0, y0, z1, y1) for z0, z1, y0, y1 in ((*Z_PED_B, K.BASE_TOP, PED_TOP), (*Z_PED_F, K.BASE_TOP, PED_TOP), (Z_PED_B[0], Z_PED_F[1], K.BASE_TOP, PED_BR))]
    put(ped, 140, 680, 2.6, "발판 받침대 옆모습(가운데 홈에 뒤 발판)")
    for b_ in ped:
        g.printed(b_, 1.0)
    fr = [box(FPL_X[0], FPL_Y[0], FPL_X[1], FPL_Y[1]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in FRAME_H]))] + [box(x0, CH_Y[0], x1, CH_Y[1]) for x0, x1 in CH_X]
    put(fr, 440, 680, 2.6, f"풀리 틀(앞에서 본 것) — 판 4, 볼 높이 {CH_ZT:g}")
    g.printed(fr[0], 0.6)
    for b_ in fr[1:]:
        g.printed(b_, 1.0, "hp2")
    side = box(-RO, 0, RO, PW)
    zm, ext = PW / 2, RO + 0.5
    run = ext - RB
    for sg in (-1, 1):
        side = side.difference(Polygon([(sg * RB, zm - GW / 2), (sg * ext, zm - GW / 2 - run), (sg * ext, zm + GW / 2 + run), (sg * RB, zm + GW / 2)]))
    put([side], 760, 680, 3.2, f"풀리 옆모습 — 지름 {2 * RO:.1f}, 홈 깊이 {GRV:g}")
    g.printed(side, 1.0)
    # 표
    y0 = 800
    L, cut = rope_cut()
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"얇은 멈춤 고리(2 mm) {RINGS[2]}개(공용 부품). 끈(지름 1.5 mm 면실) {cut // 10} cm 1줄 — 가운데 길이 약 {L:.0f} mm 에 매듭 몫을 더해요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 두 발판으로 돌리는 래칫 부품 그림")


def draw_steps():
    st = _show()
    g1, g2, a1, a2 = st["g1"], st["g2"], st["a1"], st["a2"]
    E1, E2 = ear_xy(1, a1), ear_xy(2, a2)
    T1, T2 = tread_pt(1, g1, RHO1), tread_pt(2, g2, RHO2)
    wh = wheel_plan(st["w"])
    ar1, ar2 = arm_plan(1, a1), arm_plan(2, a2)
    pw1, pw2 = pawl_world(1, st["Q1"], st["b1"], True), pawl_world(2, st["Q2"], st["b2"], True)
    tr1, tr2 = treadle_plan(1, g1), treadle_plan(2, g2)
    rd1, rd2 = rod_plan(1, T1, E1), rod_plan(2, T2, E2)
    ped = pedestal_plan()
    fr = unary_union([box(FPL_X[0], FPL_Y[0], FPL_X[1], FPL_Y[1])] + [box(x0, CH_Y[0], x1, CH_Y[1]) for x0, x1 in CH_X]).difference(unary_union([K.fit_hole(*K.hole(h)) for h in FRAME_H]))
    pu = box(XP - PW / 2, YP - RO, XP + PW / 2, YP + RO)
    p1, p2 = rope_top(1, g1), rope_top(2, g2)
    rope = LineString([(p1[0], p1[1]), (XP, YP + RO - 1.5)]).buffer(0.9)
    L, cut = rope_cut()
    s1 = [ar2, pw2, rd2]
    s2 = s1 + [ped, tr2]
    s3 = s2 + [wh]
    s4 = s3 + [ar1, pw1]
    s5 = s4 + [tr1, rd1]
    s6 = s5 + [fr, pu]
    steps = [
        dict(cap=f"꼬치를 잘라요: 40 mm 2개, 15 mm 6개, 20 mm 1개. 끈 {cut // 10} cm. 무대는 똑바로 세워요."),
        dict(cap=f"아래 팔에 폴 꼬치·뒤 폴·고리를 끼우고 짧은 이음대 위 굴대를 귀에 꽂아요. {WHEEL_H} 에 40 mm 꼬치를 꽂고 아래 팔을 끝까지 밀어 넣어요.",
             new=s1, sk=[WHEEL_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("돋을 5", 5, "new"), ("팔 5", 5, "new")], stack_title=f"{WHEEL_H} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"뒤 발판을 받침대 홈에 넣고, 이음대 아래 굴대가 발판 구멍에 들어가게 {TREAD_H} 자리에 세워요. {TREAD_H} 에 40 mm 꼬치를 뒤에서 꿰어요.",
             new=[ped, tr2], old=s1, sk=[TREAD_H], sk_old=[WHEEL_H],
             stack=[("뒤판", K.BOARD_T, "board"), ("뒤 벽", 4.5, "new"), ("발판", 5, "new"), ("앞 벽 14", 14, "new")], stack_title=f"{TREAD_H} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"뒤 폴 끝을 살짝 들고 바퀴를 {WHEEL_H} 꼬치에 끼워요. 놓으면 폴 끝이 톱니에 얹혀요.",
             new=[wh], old=s2, sk_old=[WHEEL_H, TREAD_H]),
        dict(cap="위 팔에 폴 꼬치를 앞에서 꽂아 뒤로 9 mm 내고 앞 폴·고리를 끼워요. 앞 폴 끝을 들고 위 팔을 끼운 뒤 앞에 고리를 끼워요.",
             new=[ar1, pw1], old=s3, sk_old=[WHEEL_H, TREAD_H],
             stack=[("아래 팔", 10, "old"), ("바퀴 14.5", 14.5, "old"), ("위 팔 5", 5, "new"), ("고리 2", 2, "ring")], stack_title=f"{WHEEL_H} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap=f"앞 발판을 {TREAD_H} 에 끼우고 고리. 위 팔 귀와 앞 발판에 15 mm 꼬치를 꽂아 긴 이음대를 걸고 고리를 끼워요.",
             new=[tr1, rd1], old=s4, sk_old=[WHEEL_H, TREAD_H]),
        dict(cap=f"{FRAME_H[0]}·{FRAME_H[1]} 에 15 mm 꼬치를 꽂고 풀리 틀을 끼워요. 풀리를 볼 사이에 넣고 20 mm 꼬치를 가로로 꿰어요.",
             new=[fr, pu], old=s5, sk=list(FRAME_H), sk_old=[WHEEL_H, TREAD_H]),
        dict(cap=f"끈을 뒤 발판 구멍에 묶고 풀리 위로 넘겨 앞 발판 구멍에 꿰어요. 앞 발판을 끝까지 누른 채 뒤 발판 멈춤 발 밑을 바닥판에서 {GAUGE:.0f} mm 띄우고 팽팽히 묶어요({GAUGE_LO}~{GAUGE_HI} mm).",
             new=[rope], old=s6, sk_old=[WHEEL_H, TREAD_H] + list(FRAME_H)),
        dict(cap="오른쪽 끝의 두 누르는 판을 번갈아 끝까지 눌러요. 한 번 오가면 톱니 2개, 바퀴는 늘 반시계로만 돌아요.",
             old=s6 + [rope], sk_old=[WHEEL_H, TREAD_H] + list(FRAME_H),
             spin=[(W[0], W[1], RA + 12, 160, 215)],
             arrows=[(tread_pt(1, g1, 147)[0], tread_pt(1, g1, 147)[1] + 28, tread_pt(1, g1, 147)[0], tread_pt(1, g1, 147)[1] + 8),
                     (tread_pt(2, g2, 168)[0], tread_pt(2, g2, 168)[1] + 28, tread_pt(2, g2, 168)[0], tread_pt(2, g2, 168)[1] + 8)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 두 발판으로 돌리는 래칫 — 만드는 순서", steps,
                        cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 힘 따지기 ═════════════════
def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def gravity_arms(rows):
    """폴 무게 중심이 꼬치보다 바퀴 쪽(왼쪽)으로 나간 거리(mm, + 가 코를 누르는 쪽)"""
    out = {1: [], 2: []}
    for r in rows:
        p = pose(r["i"])
        for k in (1, 2):
            if p["b%d" % k] is None:
                continue
            _, c = pawl_cg(k)
            out[k].append(-_rot2(c, p["b%d" % k])[0])
    return out


def _contact(k, p):
    """얹힌 폴 k 의 코가 톱니에 닿은 곳, 바깥 법선, 시계 쪽 접선"""
    wpoly = wheel_world(p["w"])
    paw = pawl_world(k, p["Q%d" % k], p["b%d" % k])
    a, b = nearest_points(paw, wpoly.exterior)
    C = (b.x, b.y)
    s = wpoly.exterior.project(b)
    ta = wpoly.exterior.interpolate(max(0.0, s - 0.05))
    tb = wpoly.exterior.interpolate(s + 0.05)
    t = (tb.x - ta.x, tb.y - ta.y)
    n_ = math.hypot(*t)
    t = (t[0] / n_, t[1] / n_)
    rel = (C[0] - W[0], C[1] - W[1])
    nrm = (t[1], -t[0])
    if nrm[0] * rel[0] + nrm[1] * rel[1] < 0:
        nrm = (-nrm[0], -nrm[1])
    cw = (rel[1], -rel[0])
    if t[0] * cw[0] + t[1] * cw[1] < 0:
        t = (-t[0], -t[1])
    return C, nrm, t, a.distance(b)


@lru_cache(None)
def force_stats():
    rows = cycle_rows(1)
    mw = vol(wheel_local()) * RHO_PLA * FILL
    out = dict(mw=mw)
    for mu in (0.3, 0.5):
        t_ax = mu * mw * G_ACC * K.TURN_D / 2
        drag_max, seat_min, seat_n, n_c = 0.0, math.inf, math.inf, 0
        for r in rows[::4]:
            p = pose(r["i"])
            for k in (1, 2):
                Q = p["Q%d" % k]
                m, cg = pawl_cg(k)
                dx = _rot2(cg, p["b%d" % k])[0]
                Mg = -m * G_ACC * dx                       # 코를 바퀴 쪽으로 누르는 무게 돌림힘(+ 반시계)
                if p["e%d" % k] is None:
                    C, nrm, t, gap = _contact(k, p)
                    if gap > 0.3:
                        continue
                    # 물러나는 폴: 코가 바퀴에 대해 시계 쪽으로 미끄러져 마찰이 폴을 반시계 쪽(-t)으로, 바퀴를 시계 쪽(+t)으로 끈다
                    moving_back = (k in r["push"]) is False
                    Fp_dir = (nrm[0] - mu * t[0], nrm[1] - mu * t[1])
                    arm = _cross((C[0] - Q[0], C[1] - Q[1]), Fp_dir)
                    if abs(arm) < 1e-9:
                        continue
                    N = -Mg / arm
                    if N <= 0:
                        continue
                    n_c += 1
                    tau = _cross((C[0] - W[0], C[1] - W[1]), (-Fp_dir[0] * N, -Fp_dir[1] * N))
                    if moving_back:
                        drag_max = max(drag_max, -tau)
                else:
                    # 미는 폴: 톱니 면이 코를 미는 힘(면에 수직 = 바퀴의 시계 쪽 접선)이 꼬치 둘레로 폴을 바퀴 쪽(반시계)으로 돌리는지.
                    # 코가 면을 따라 바깥으로 빠지려 하면 마찰은 코를 안쪽으로 붙잡는다 — 그 둘을 함께
                    A = p["A%d" % k] * DEG
                    Nn = (W[0] + RT * math.cos(A), W[1] + RT * math.sin(A))
                    rad = (math.cos(A), math.sin(A))
                    cwt = (math.sin(A), -math.cos(A))
                    rq = (Nn[0] - Q[0], Nn[1] - Q[1])
                    L_ = math.hypot(*rq)
                    seat_n = min(seat_n, _cross(rq, cwt) / L_)
                    seat_min = min(seat_min, _cross(rq, (cwt[0] - mu * rad[0], cwt[1] - mu * rad[1])) / L_)
        out[mu] = dict(t_ax=t_ax, drag=drag_max, seat=seat_min, seat_n=seat_n, n=n_c)
    return out


def back_room(rows):
    """바퀴를 거꾸로 돌리면 어느 폴의 코가 앞의 톱니 면에 닿기까지 돌 수 있는 각(도) — 자세마다 두 폴 중 작은 것"""
    out = []
    for r in rows:
        best = min(r["f%d" % k] * QD - (r["A%d" % k] + SEAT - r["w"]) for k in (1, 2))
        out.append((best, bool(r["push"])))
    return out


def coast_overshoot(f_hz):
    """발판을 1초에 f_hz 번 오갈 때: 왕복마다 바퀴가 도는 각, 바퀴가 미는 폴보다 앞서 나간 가장 큰 각(도)"""
    lg = simulate(None, 4, 1440, hz=f_hz)
    qs = simulate(None, 4, 1440)
    lead = max(a["w"] - b["w"] for a, b in zip(lg, qs) if a["i"] >= 1440)
    return per_cycle(lg, 1440), lead


# ═════════════════ 검사 도우미 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if not sec.contains(Point(*xy)) else 0.0


def _section_Z(sec):
    """평면 단면의 가장 작은 단면 계수(mm³) — 굽힘 응력 = M / Z"""
    from shapely.geometry import MultiPolygon
    c = sec.centroid
    best = math.inf
    for ang in range(0, 180, 15):
        g = affinity.rotate(affinity.translate(sec, -c.x, -c.y), -ang, origin=(0, 0))
        polys = list(g.geoms) if isinstance(g, MultiPolygon) else [g]
        I, ymax = 0.0, 0.0
        for p in polys:
            for ring, sg in [(p.exterior, 1)] + [(h, -1) for h in p.interiors]:
                xs, ys = ring.xy
                s_ = 0.0
                for i in range(len(xs) - 1):
                    cr = xs[i] * ys[i + 1] - xs[i + 1] * ys[i]
                    s_ += cr * (ys[i] ** 2 + ys[i] * ys[i + 1] + ys[i + 1] ** 2)
                I += sg * abs(s_) / 12.0
                ymax = max(ymax, max(abs(v) for v in ys))
        best = min(best, I / ymax)
    return best


def sweep_hit(moving, fixed, d, steps=24, dist=60.0):
    """moving(입체 목록)을 방향 d 로 dist 만큼 떨어진 곳에서 제자리까지 옮기며 fixed 와 겹친 부피의 최대"""
    worst, who = 0.0, ""
    for i in range(steps + 1):
        s = dist * (1 - i / steps)
        for nm, m in moving:
            mm = m.translate((d[0] * s, d[1] * s, d[2] * s))
            for fn, fm in fixed:
                if not _bb_hit(mm, fm):
                    continue
                v = vol(mm ^ fm)
                if v > worst:
                    worst, who = v, f"{nm} · {fn}"
    return worst, who


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    lg = sim_nominal()
    one = cycle_rows(1)
    # 1. 자리
    names = [K.name_of(*K.hole(h)) for h in (WHEEL_H, TREAD_H) + FRAME_H]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위", all(names),
                      f"바퀴 축 {WHEEL_H}(모델에서 {math.dist(W, M_W):.1f} mm 옮김), 발판 받침축 {TREAD_H}({math.dist(F, M_F):.1f} mm 옮김), 풀리 틀 {FRAME_H[0]}·{FRAME_H[1]}. "
                      f"새 자리에서 다시 푼 발판 흔들림 ±{G_AMP:.3f}°, 긴 이음대 {LEN1:.2f} mm, 짧은 이음대 {LEN2:.2f} mm, 뒤 폴 중심각 {KAP2:.1f}°"))
    # 2. 한 왕복에 톱니 2개
    adv = per_cycle(lg)
    mono = all(b["w"] >= a["w"] - 1e-9 for a, b in zip(lg, lg[1:]))
    ok2 = mono and len(adv) >= 2 and all(abs(x - 2 * QD) < 1e-6 for x in adv[1:])
    rows.append(K.row("발판 한 왕복에 톱니 2개(24°), 바퀴는 반시계로만", ok2,
                      f"발판을 세 번 오가게 흉내 내면 왕복마다 바퀴가 {', '.join(f'{x:.3f}°' for x in adv)} 돌아요(첫 왕복은 시작 자세 때문에 다를 수 있어요). 바퀴가 한 번도 거꾸로 가지 않아요"))
    # 3. 두 폴이 번갈아
    push1 = sum(1 for a, b in zip(one, one[1:]) if b["w"] > a["w"] + 1e-9 and 1 in a["push"] + b["push"] and 2 not in b["push"])
    push2 = sum(1 for a, b in zip(one, one[1:]) if b["w"] > a["w"] + 1e-9 and 2 in b["push"])
    still = sum(1 for a, b in zip(one, one[1:]) if b["w"] <= a["w"] + 1e-9)
    half = {}
    for a, b in zip(one, one[1:]):
        key = 0 if (a["th"] % (2 * math.pi)) < math.pi else 1
        half[key] = half.get(key, 0.0) + b["w"] - a["w"]
    frac = still / max(len(one) - 1, 1)
    rows.append(K.row("두 폴이 번갈아 밂(한 팔이 물러나는 동안 다른 팔이 밂), 바꿀 때 잠깐 섬", push1 > 0 and push2 > 0 and all(abs(v - QD) < 0.5 for v in half.values()),
                      f"한 왕복에서 앞 발판을 누르는 동안(뒤 폴이 밂) {half.get(0, 0):.2f}°, 뒤 발판을 누르는 동안(앞 폴이 밂) {half.get(1, 0):.2f}°. "
                      f"바퀴가 서 있는 때는 한 왕복의 {frac * 100:.0f} %(넘겨받는 헛걸음 {EPS:g}°씩)"))
    # 4. 실제 윤곽으로: 얹힌 폴이 내려와 구석에 앉음, 코 말고 다른 곳은 톱니에 닿지 않음
    eng_err, body_gap, n_eng = 0.0, math.inf, 0
    prev = None
    for r in one:
        p = pose(r["i"])
        for k in (1, 2):
            if prev is not None and prev["e%d" % k] is None and r["e%d" % k] is not None:
                pp = pose(prev["i"])
                b_r = pp["b%d" % k]
                n_eng += 1
                eng_err = max(eng_err, abs(b_r - pp["bs%d" % k]))
            b = p["b%d" % k]
            full, nose = pawl_polys(k)
            body = full.difference(nose.buffer(1.0)).difference(Point(LP[k], 0).buffer(4.0))
            bw = affinity.translate(affinity.rotate(body, b, origin=(0, 0)), *p["Q%d" % k])
            body_gap = min(body_gap, bw.distance(wheel_world(p["w"])))
        prev = r
    ok4 = n_eng >= 2 and eng_err < 1.5 and body_gap > 0.3
    rows.append(K.row("실제 윤곽: 얹힌 폴이 비탈을 타고 내려와 구석에 앉고, 코 말고는 톱니에 닿지 않음", ok4,
                      f"한 왕복 {len(one)} 자세에서 폴을 제 무게로 내려앉힌 윤곽으로 재요. 폴이 밀기 시작하기 바로 전({n_eng}번) 실제 윤곽 각과 앉은 각의 차 최대 {eng_err:.2f}°, "
                      f"폴의 몸·무게 혹과 톱니 사이 가장 가까운 거리 {body_gap:.2f} mm"))
    # 5. 놀음 ±0.3 mm
    bad_j, nj = [], 0
    for rope in (-ROPE_TOL, 0.0, ROPE_TOL):
        dr = -rope / RHOC / DEG                  # 끈이 rope mm 길면 두 발판 기울기의 합이 이만큼 줄어요(누른 쪽은 멈춤 발에 닿음)
        for ox in (-0.3, 0.3):
            for oy in (-0.3, 0.3):
                for dl in (-0.3, 0.3):
                    for dp in (-0.3, 0.3):
                        for dg in (-0.12, 0.12):
                            geo = dict(Wa=W, Ow=(W[0] + ox, W[1] + oy), Fa=F, L1=LEN1 + dl, L2=LEN2 - dl, G=G_AMP + dg + dr / 2, Gm=G_MID + dr / 2,
                                       lp1=LP1 + dp, lp2=LP2 - dp)
                            lgj = simulate(geo, ncyc=4, n_per=360, drag=True)
                            d = per_cycle(lgj, 360)
                            nj += 1
                            if any(abs(x - 2 * QD) > 1e-6 for x in d[1:]):
                                bad_j.append((rope, ox, oy, dl, dp, dg, [round(x, 2) for x in d]))
    rows.append(K.row(f"꼬치 놀음 ±0.3 mm(바퀴 가운데·이음대 길이·폴 길이·멈춤 발 자리)와 끈 길이 ±{ROPE_TOL:g} mm, 바퀴가 거꾸로 끌리는 가장 나쁜 경우에도 한 왕복에 톱니 2개", not bad_j,
                      f"{nj} 가지 어긋남을 조합해 네 번 오가게 했어요. 미는 폴이 없는 동안은 바퀴가 물러나는 폴에 끌려 다른 폴 코에 막힐 때까지 거꾸로 돈다고 했어요: 모두 왕복마다 24°"
                      if not bad_j else f"어긋난 조합 {len(bad_j)}: {bad_j[:2]}"))
    # 6. 거꾸로
    br = back_room(one)
    br_push = max(b for b, pu in br if pu)
    br_free = max(b for b, pu in br if not pu) if any(not pu for _, pu in br) else 0.0
    ok6 = br_push < 0.01 and br_free <= EPS + 0.1
    rows.append(K.row("바퀴를 거꾸로 돌리면 막힘(폴이 톱니 면을 막음)", ok6,
                      f"폴이 미는 동안에는 바퀴를 거꾸로 돌리려 하면 곧바로({br_push:.2f}° 안에), 두 폴이 넘겨받는 동안에도 {br_free:.2f}° 안에 어느 한 폴 코가 앞의 톱니 면에 닿아 막혀요. "
                      f"막은 폴은 팔과 이음대를 거쳐 발판을 밀고, 끈으로 이어진 다른 발판과 팔이 다른 폴을 앞으로 눌러 바퀴가 꼼짝 못 해요. 손으로 바퀴를 시계 방향으로 돌려도 안 돌아요"))
    # 7. 폴 무게
    ga = gravity_arms(one[::6])
    mU, _ = pawl_cg(1)
    mL, _ = pawl_cg(2)
    gmin = {k: min(v) for k, v in ga.items()}
    rr = K.TURN_D / 2
    ratio = {mu: {k: gmin[k] / (mu * rr) for k in gmin} for mu in (0.3, 0.5)}
    ok7 = min(ratio[0.5].values()) >= 5.0
    rows.append(K.row("폴이 제 무게로 톱니에 내려앉음(무게 돌림힘이 꼬치 마찰의 5배 이상, 마찰 계수 0.3·0.5)", ok7,
                      f"앞 폴 약 {mU:.1f} g, 뒤 폴 약 {mL:.1f} g. 무게 중심이 폴 꼬치보다 늘 바퀴 쪽으로 앞 폴 {gmin[1]:.1f}~{max(ga[1]):.1f}, 뒤 폴 {gmin[2]:.1f}~{max(ga[2]):.1f} mm 나가요(앞 폴은 코 너머 무게 혹, 뒤 폴은 바퀴 위에 얹힌 자리 덕분). "
                      f"구멍 마찰(반지름 {rr:.2f} mm)의 앞 폴 {ratio[0.3][1]:.1f}·{ratio[0.5][1]:.1f}배, 뒤 폴 {ratio[0.3][2]:.1f}·{ratio[0.5][2]:.1f}배(마찰 0.3·0.5)"))
    # 8. 힘: 미는 폴이 이뿌리 쪽으로 눌림, 물러나는 폴이 끄는 힘
    fs = force_stats()
    f3, f5 = fs[0.3], fs[0.5]
    ok8 = min(f3["seat_n"], f3["seat"], f5["seat"]) > 0 and f5["n"] > 20
    rows.append(K.row("힘: 미는 폴은 톱니 면에 밀려 더 깊이 걸리고, 물러나는 폴이 끄는 힘은 다른 폴이 받음", ok8,
                      f"미는 동안 톱니 면이 코를 미는 힘은 꼬치 둘레로 폴을 늘 바퀴 쪽으로 돌려요(1 N 마다 최소 {f3['seat_n']:.2f} N·mm). 코가 면을 따라 빠지려 할 때 붙잡는 마찰(0.3·0.5)까지 넣으면 "
                      f"{f3['seat']:.2f}·{f5['seat']:.2f} N·mm — 밀수록 더 깊이 걸려요. "
                      f"물러나는 폴이 비탈을 타며 바퀴를 거꾸로 끄는 돌림힘은 가장 클 때 {f3['drag']:.3f}·{f5['drag']:.3f} N·mm 로 바퀴 축 마찰({f3['t_ax']:.3f}·{f5['t_ax']:.3f} N·mm)보다 커요. "
                      f"그래도 그동안 다른 폴이 밀고 있거나, 넘겨받는 잠깐은 바퀴가 {br_free:.2f}° 안에서 다른 폴 코에 막혀요(앞 검사). 그만큼 뒤로 갔다면 다음 폴이 그만큼 먼저 걸려 같은 자리까지 밀어서 한 왕복 24° 는 그대로예요"))
    # 9. 기세로 넘쳐 돎
    ov = {f_: coast_overshoot(f_) for f_ in (1.0, 2.0)}
    avg = {f_: sum(d[1:]) / len(d[1:]) for f_, (d, _) in ov.items()}
    ok9 = all(abs(v - 2 * QD) < 0.2 for v in avg.values())
    rows.append(K.row("발판을 빨리 눌러도 바퀴가 기세로 넘쳐 톱니를 더 건너뛰지 않음", ok9,
                      f"바퀴(관성은 STL 로 잼)가 축 마찰(0.3)로만 선다고 하고 시간으로 흉내 냈어요. 1초에 1·2번 오가면 바퀴가 천천히 누를 때보다 가장 많이 "
                      f"{ov[1.0][1]:.2f}·{ov[2.0][1]:.2f}° 앞서 나가지만, 물러나는 폴이 다음 골을 건너뛰지 않아 왕복마다 평균 {avg[1.0]:.2f}·{avg[2.0]:.2f}° 로 톱니 2개씩 그대로예요"))
    # 10. 겹침
    states = sample_states()
    bad, worst, n = overlaps(states)
    # 끈이 짧게 묶이면 올라오는 발판이 더 올라가 팔이 더 흔들려요: 그 자세도
    dr = ROPE_TOL / RHOC / DEG
    lg_s = simulate(dict(nominal(), G=G_AMP + dr / 2, Gm=G_MID + dr / 2), ncyc=2, n_per=720)
    st_s = [pose_r(r) for r in lg_s if r["i"] >= 720 and r["i"] % 60 == 0]
    bad_s, worst_s, n_s = overlaps(st_s)
    bad += bad_s
    rows.append(K.row(f"한 왕복을 입체로 움직여 겹침 0({len(states)} 자세 + 끈이 {ROPE_TOL:g} mm 짧을 때 {len(st_s)} 자세, 부품 쌍마다 따로: 끈 가닥 포함)", not bad,
                      "; ".join(bad[:5]) if bad else f"{n + n_s}쌍 재어 겹친 부피 최대 {max(worst, worst_s):.4f} 세제곱 mm"))
    # 11. 끈
    lens = []
    for r in one[::10]:
        lens.append(rope_len(r["g1"], r["g2"]))
    dlen = max(lens) - min(lens)
    L, cut = rope_cut()
    ok11 = dlen < 0.3 and RO - RB >= 2.0 and cut <= 300
    rows.append(K.row("끈: 두 발판 끈 구멍을 풀리 위로 이음, 길이가 늘 같음, 홈 깊이 2 mm 이상", ok11,
                      f"끈 양 끝은 앞 발판·뒤 발판의 끈 구멍(받침축에서 {RHOC:g} mm)에 꿰어 묶어요. 가운데 길이 {L:.1f} mm 가 한 왕복 내내 {dlen:.3f} mm 안에서 같아 늘 팽팽해요. "
                      f"끈 {cut} mm(매듭 몫 {2 * TIE:.0f} mm 포함). 풀리 홈 깊이 {RO - RB:.1f} mm, 홈 바닥 폭 {GW:g} mm, 끈 지름 {ROPE_D:g} mm. 두 가닥은 풀리 홈 면과 같은 x 에서 곧게 내려와요"))
    # 12. 풀리가 끈과 같이 돎
    m_t = vol(treadle_local(1)) * RHO_PLA * FILL
    T = m_t * 0.5                             # 끈 힘(어림, g): 발판 무게 절반이 끈 구멍에 걸림
    need = {mu: 2 * mu * (K.TURN_D / 2) / RB * T for mu in (0.3, 0.5)}
    grip = T * (math.exp(0.25 * math.pi) - 1)
    rows.append(K.row("끈이 풀리에서 미끄러지지 않고 풀리가 함께 돎", grip >= 2 * need[0.5],
                      f"끈 힘 약 {T:.1f} g 일 때 풀리 축 마찰(0.3·0.5)을 이기려면 두 가닥 힘 차가 {need[0.3]:.2f}·{need[0.5]:.2f} g 이면 되고, "
                      f"끈이 반 바퀴 감겨 미끄러지지 않고 버티는 힘 차는 {grip:.1f} g(끈과 홈 마찰 0.25)이라 {grip / need[0.5]:.1f}배 넉넉해요. 혹시 미끄러져도 끈이 홈 위로 미끄러질 뿐 발판은 그대로 서로 이어져 움직여요"))
    # 13. 누르는 판·멈춤 발
    clear = math.inf
    lowest = math.inf
    for p in states:
        mv = dict(state_parts(p))
        for k, x in ((1, sum(PAD1_X) / 2), (2, sum(PAD2_X) / 2)):
            g = p["g%d" % k]
            cx, cy = tread_pt(k, g, x, PAD_Y[1] + 1.0)
            cz = (Z_PAD + (Z_HIGH if k == 1 else Z_LOW)[0]) / 2
            sph = mf.Manifold.sphere(12.0, 48).translate((cx, cy, cz))
            others = [m for nm, m in mv.items() if nm != ("앞 발판" if k == 1 else "뒤 발판")] + [m for _, m in statics()]
            v = sum(vol(sph ^ m) for m in others if _bb_hit(sph, m))
            clear = min(clear, -v)
            lowest = min(lowest, cy - K.BASE_TOP)
    gmin = G_MID - G_AMP
    foot_y = []
    for k in (1, 2):
        fp = affinity.translate(affinity.rotate(foot_plan(k), gmin, origin=(0, 0)), *F)
        foot_y.append(fp.bounds[1])
    ok13 = clear > -0.01 and all(abs(y - K.BASE_TOP) < 0.05 for y in foot_y) and lowest >= 12
    rows.append(K.row("누르는 판: 둘레 12 mm 비움, 멈춤 발이 흔들림 끝을 정함", ok13,
                      f"누르는 곳(판 윗면 가운데) 둘레 반지름 12 mm 공에 다른 부품·뒤판·바닥판이 들어오지 않아요(한 왕복 {len(states)} 자세). 누르는 곳은 가장 낮을 때도 바닥판 위 {lowest:.0f} mm. "
                      f"발판이 {gmin:.2f}° 까지 내려가면 멈춤 발 밑면이 바닥판(높이 {K.BASE_TOP:g})에 닿아요: {foot_y[0]:.2f}·{foot_y[1]:.2f} mm. 끈 때문에 그때 다른 발판은 가장 높이 올라가요"))
    # 13b. 세게 눌러도: 누르는 판 바로 밑이 멈춤 발이라 힘이 바닥판으로 곧장 감
    gmin_ = G_MID - G_AMP
    under = []
    for k in (1, 2):
        pad = PAD1_X if k == 1 else PAD2_X
        fp = affinity.translate(affinity.rotate(foot_plan(k), gmin_, origin=(0, 0)), *F)
        sole = fp.intersection(box(-1e3, K.BASE_TOP - 1e3, 1e3, K.BASE_TOP + 0.05))
        xs_ = [tread_pt(k, gmin_, x, PAD_Y[1])[0] for x in (pad[0], pad[1])]
        xc = tread_pt(k, gmin_, sum(pad) / 2, PAD_Y[1])[0]
        under.append((sole.bounds[0] + 2.0 <= xc <= sole.bounds[2] - 2.0, sole.bounds[2] - sole.bounds[0], xs_, sole.bounds))
    # 멈춤 발에 닿기 전에는 손가락 힘이 팔·폴·바퀴만 움직여요: 그때 발판 뿌리(받침축 고리 옆)에 걸리는 굽힘
    Zr = BAR_W ** 2 * (Z_LOW[1] - Z_LOW[0]) / 6
    F_move = 1.0                             # 움직이는 동안 누르는 힘(넉넉히 1 N: 실제는 몇 그램)
    sig_r = F_move * (sum(PAD2_X) / 2) / Zr
    ok13b = all(u[0] for u in under) and sig_r < 15.0
    rows.append(K.row("세게 눌러도 괜찮음: 누르는 판 바로 밑이 멈춤 발이라 힘이 바닥판으로 곧장 감", ok13b,
                      f"끝까지 누른 자세에서 앞·뒤 누르는 판 가운데가 멈춤 발 밑면 안쪽에 와요. 누르는 판(가로 {under[0][2][0]:.0f}~{under[0][2][1]:.0f}, {under[1][2][0]:.0f}~{under[1][2][1]:.0f})이 멈춤 발 밑면"
                      f"({under[0][3][0]:.0f}~{under[0][3][2]:.0f}, {under[1][3][0]:.0f}~{under[1][3][2]:.0f}) 바로 위에 있고, 멈춤 발은 발판 뒷면부터 누르는 판 앞면까지 통째로 바닥판에 앉아요. "
                      f"그래서 10 N 으로 세게 눌러도 발판 줄기와 받침축 꼬치에는 굽힘이 거의 걸리지 않아요. 멈추기 전 움직이는 동안 1 N 으로 눌러도 발판 뿌리 굽힘 응력은 {sig_r:.1f}(한계 15, 1제곱 mm 당 뉴턴)"))
    # 14. 꼬치 구멍
    hr = {}
    hr["바퀴 허브(도는)"] = (_hole_r(wheel_local(), 18.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["위 팔 축(도는)"] = (_hole_r(arm_local(1), 27.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["위 팔 폴 꼬치(꼭)"] = (_hole_r(arm_local(1), 27.0, (RQ, 0.0)), K.FIT_D / 2)
    hr["위 팔 귀(꼭)"] = (_hole_r(arm_local(1), 27.0, (RE1, 0.0)), K.FIT_D / 2)
    hr["아래 팔 축(도는)"] = (_hole_r(arm_local(2), 2.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["아래 팔 폴 꼬치(꼭)"] = (_hole_r(arm_local(2), 7.0, _rot2((RQ, 0.0), DEL2)), K.FIT_D / 2)
    hr["아래 팔 굴대 구멍"] = (_hole_r(arm_local(2), 7.0, (RE2, 0.0)), PIN_HOLE / 2)
    hr["폴(도는)"] = (_hole_r(pawl_local(1), 21.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["발판 축(도는)"] = (_hole_r(treadle_local(1), 27.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["앞 발판 꼬치(꼭)"] = (_hole_r(treadle_local(1), 27.0, (RHO1, 0.0)), K.FIT_D / 2)
    hr["뒤 발판 굴대 구멍"] = (_hole_r(treadle_local(2), 7.0, (RHO2, 0.0)), PIN_HOLE / 2)
    hr["긴 이음대(도는)"] = (_hole_r(rod_local(1), 32.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["풀리(도는)"] = (_hole_r(pulley_local(), 1.0, (0.0, 0.0)), K.TURN_D / 2)
    hr["틀 판(꼭)"] = (_hole_r(frame_solid(), 2.0, K.hole(FRAME_H[0])), K.FIT_D / 2)
    ped_r = Point(F[1], ZP).distance(K.D.man_slice(pedestal_solid().transform([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -F[0]]]), 0.0).boundary)
    ok14 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    rows.append(K.row("꼬치·굴대가 구멍에 들어감(부품을 잘라 구멍 크기를 잼)", ok14,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 지름 {K.SKEWER_D:g}, 굴대 {PIN_D:g}"))
    # 15. 앞뒤 쌓기
    st_g = [(*Z_BOSS2, "아래 팔 돋을"), (Z_LOW[1], Z_LOW[1], ""), (*Z_WHUB, "바퀴"), (*Z_HIGH, "위 팔"), (*Z_FR, "고리")]
    st_d = [(*Z_PED_B, "받침대 뒤 벽"), (*Z_LOW, "뒤 발판"), (*Z_PED_F, "받침대 앞 벽"), (*Z_HIGH, "앞 발판"), (*Z_FR, "고리")]
    ok15 = True
    ok15 &= Z_LOW[1] <= Z_WHUB[0] and Z_WHUB[1] <= Z_HIGH[0] and Z_HIGH[1] <= Z_FR[0] and SK_AX[1] - Z_FR[1] >= 1.5
    ok15 &= Z_PED_B[1] <= Z_LOW[0] and Z_LOW[1] <= Z_PED_F[0] and Z_PED_F[1] <= Z_HIGH[0]
    ok15 &= Z_P2[0] >= Z_WHEEL[0] - 1e-9 and Z_P1[1] <= Z_WHEEL[1] and Z_P2[1] < Z_PR[0] and Z_PR[1] < Z_P1[0] and Z_LOW[1] <= Z_P2[0] and Z_P1[1] < Z_HIGH[0]
    ok15 &= SK_Q2[0] == Z_LOW[0] and SK_Q2[1] >= Z_PR[1] + 1.5 and SK_Q2[1] <= Z_P1[0] + 1.5
    ok15 &= SK_Q1[0] == Z_PR[0] and SK_Q1[1] <= Z_ROD1[0] + 1.0 and SK_Q1[1] >= Z_HIGH[1]
    ok15 &= Z_ROD2[1] <= Z_LOW[0] and Z_PIN2[1] < Z_LOW[1] and Z_ROD1[0] >= Z_HIGH[1] and Z_R1R[0] >= Z_ROD1[1] and SK_E[1] - Z_R1R[1] >= 2.0
    ok15 &= abs((ZL + ZH) / 2 - ZP) < 1e-9 and ZP - RO > Z_FPL[1] + 1.0
    rows.append(K.row("앞뒤(z) 쌓기: 폴이 톱니 띠 안, 고리·이음대 층이 맞음, 끈 두 면이 풀리 지름과 맞음", ok15,
                      "G10: " + " · ".join(f"{c} {a:g}~{b:g}" for a, b, c in st_g if c) + f", 꼬치 끝 {SK_AX[1]:g}; D3: " + " · ".join(f"{c} {a:g}~{b:g}" for a, b, c in st_d) +
                      f"; 톱니 띠 {Z_WHEEL[0]:g}~{Z_WHEEL[1]:g} 안에 뒤 폴 {Z_P2[0]:g}~{Z_P2[1]:g}, 폴 고리 {Z_PR[0]:g}~{Z_PR[1]:g}, 앞 폴 {Z_P1[0]:g}~{Z_P1[1]:g}; "
                      f"짧은 이음대 {Z_ROD2[0]:g}~{Z_ROD2[1]:g}(굴대 끝 {Z_PIN2[1]:g}), 긴 이음대 {Z_ROD1[0]:g}~{Z_ROD1[1]:g}(고리 {Z_R1R[0]:g}~{Z_R1R[1]:g}, 꼬치 끝 {SK_E[1]:g}); "
                      f"끈 면 {ZL:g}·{ZH:g}, 풀리 가운데 {ZP:g}, 풀리 뒤 끝 {ZP - RO:.1f}(틀 판 앞면 {Z_FPL[1]:g})"))
    # 16. 꼬치 길이
    sk_all = [SK_AX, SK_Q1, SK_Q2, SK_E, SK_FR]
    ok16 = all(abs((b - a) % 5) < 1e-9 for a, b in sk_all) and max(b for a, b in sk_all) <= 60 and AXLE_L % 5 == 0 \
        and sorted(round(b - a) for a, b in sk_all) == [15, 15, 15, 15, 40] and sum(s["count"] for s in SKEWERS) == 9
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판 앞으로 60 mm 이내, 15 mm 이상", ok16,
                      f"축 둘 40(앞 끝 {SK_AX[1]:g}), 폴 꼬치 15(위 {SK_Q1[0]:g}~{SK_Q1[1]:g}, 아래 {SK_Q2[0]:g}~{SK_Q2[1]:g}), 긴 이음대 꼬치 15({SK_E[0]:g}~{SK_E[1]:g}), "
                      f"틀 꼬치 15(앞 끝 {SK_FR[1]:g}), 풀리 축 {AXLE_L:g}(가로). 힘 받는 꼬치의 가장 먼 앞 끝 {SK_E[1]:g} mm"))
    # 17. 굴대 층 사이 응력
    pin_sec = K.D.man_slice(rod_local(2), Z_PIN2[0] + 0.15)
    pin_sec = pin_sec.intersection(Point(0, 0).buffer(PIN_D / 2 + 0.5, 32))
    Zs = _section_Z(pin_sec)
    arm_ = (Z_LOW[0] + Z_PIN2[1]) / 2 - Z_ROD2[1]
    sig = 10.0 * arm_ / Zs
    rows.append(K.row("세워 뽑는 굴대(짧은 이음대 굴대)의 층 사이 응력", sig < 12.0,
                      f"굴대 뿌리를 잘라 잰 단면 계수 {Zs:.1f} 세제곱 mm, 옆으로 10 N 이 팔·발판 구멍 가운데(뿌리에서 {arm_:.2f} mm)에 걸리면 {sig:.1f}(한계 12, 1제곱 mm 당 뉴턴)"))
    # 18. 살 두께
    walls = {}
    walls["바퀴"] = K.min_wall(K.D.man_slice(wheel_local(), 12.0))
    walls["위 팔"] = K.min_wall(_arm_plan(1))
    walls["아래 팔"] = K.min_wall(_arm_plan(2))
    walls["앞 발판"] = K.min_wall(_treadle_plan(1))
    walls["뒤 발판"] = K.min_wall(_treadle_plan(2))
    walls["긴 이음대"] = K.min_wall(K.D.man_slice(rod_local(1), 32.0))
    walls["앞 폴"] = K.min_wall(pawl_flat(1))
    walls["뒤 폴"] = K.min_wall(pawl_flat(2))
    walls["틀 판"] = K.min_wall(K.D.man_slice(frame_solid(), 2.0))
    walls["풀리"] = K.min_wall(K.D.man_slice(pulley_local(), 1.0))
    walls = {k: v for k, v in walls.items() if v is not None}
    cheek_top = CH_ZT - (ZP + K.FIT_D / 2 * math.sqrt(2))
    ped_wall = min(PED_TOP - F[1], F[0] - PED_X[0], PED_X[1] - F[0] - K.FIT_D / 2 * math.sqrt(2) + K.FIT_D / 2) - K.FIT_D / 2
    thin = {}
    thin["앞 폴"] = K.D.thin_area(pawl_flat(1), 2.0)
    thin["뒤 폴"] = K.D.thin_area(pawl_flat(2), 2.0)
    thin["바퀴"] = K.D.thin_area(K.D.man_slice(wheel_local(), 20.0), 2.0)
    thin["팔"] = max(K.D.thin_area(_arm_plan(1), 2.0), K.D.thin_area(_arm_plan(2), 2.0))
    thin["발판"] = max(K.D.thin_area(_treadle_plan(1), 2.0), K.D.thin_area(_treadle_plan(2), 2.0))
    ok18 = min(walls.values()) >= K.MIN_WALL - 1e-6 and cheek_top >= 2.0 and ped_wall >= 2.0 and max(thin.values()) < 3.0
    rows.append(K.row("살 두께 2 mm 이상(구멍 둘레·가장 얇은 곳)", ok18,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + f"; 틀 볼 축 구멍 위 {cheek_top:.1f}, 받침대 구멍 둘레 {ped_wall:.1f}; 2 mm 보다 얇은 곳 넓이(제곱 mm, 톱니·코 끝 모서리) "
                      + ", ".join(f"{k} {v:.1f}" for k, v in thin.items())))
    # 19. 서포트
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 40.0
        rep.append(f"{p['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면이 거의 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z) < 1e-6 for _, s, z in sizes), ", ".join(f"{n} {s:.0f}" for n, s, _ in sizes) + " mm"))
    # 20. 무대 안
    lows, xs, ys = [], [], []
    for p in states:
        for nm, m in state_parts(p):
            b = m.bounding_box()
            lows.append(b[1])
            xs += [b[0], b[3]]
            ys.append(b[4])
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", min(lows) >= K.BASE_TOP - 1e-6 and min(xs) > K.BOARD_X[0] and max(xs) < K.BOARD_X[1] and max(ys) < K.BOARD_Y[1] - 3,
                      f"가장 낮은 곳 y {min(lows):.2f}(멈춤 발이 바닥판에 닿을 때), 가로 {min(xs):.0f} ~ {max(xs):.0f}, 가장 높은 곳 y {max(ys):.0f}"))
    # 21. 조립 순서(입체 경로)
    p0 = pose(one[0]["i"])
    lifted = dict(p0)
    a1, a2 = p0["a1"], p0["a2"]
    b2_up = p0["bs2"] - 25.0
    b1_up = p0["bs1"] - 25.0
    board_base = [("뒤판", board_solid()), ("바닥판", base_solid())]
    skG = ("바퀴 축 꼬치", _sk(*W, *SK_AX))
    skD = ("발판 축 꼬치", _sk(*F, *SK_AX))
    E1, E2 = ear_xy(1, a1), ear_xy(2, a2)
    T1, T2 = tread_pt(1, p0["g1"], RHO1), tread_pt(2, p0["g2"], RHO2)
    grpA = [("아래 팔", arm_solid(2, a2)), ("뒤 폴", pawl_solid(2, p0["Q2"], b2_up)), ("뒤 폴 꼬치", _sk(*p0["Q2"], *SK_Q2)),
            ("뒤 폴 고리", _ring(*p0["Q2"], Z_PR[0])), ("짧은 이음대", rod_solid(2, T2, E2))]
    res = []
    res.append(("2 아래 팔 묶음", *sweep_hit(grpA, board_base + [skG], (0, 0, 1))))
    grpB = [("받침대", pedestal_solid()), ("뒤 발판", treadle_solid(2, p0["g2"]))]
    res.append(("3 받침대 + 뒤 발판", *sweep_hit(grpB, board_base + [skG] + grpA, (0, 0, 1))))
    res.append(("3 발판 축 꼬치(뒤에서)", *sweep_hit([skD], board_base + grpA + grpB, (0, 0, -1))))
    placed = board_base + [skG, skD] + grpA + grpB
    res.append(("4 바퀴(뒤 폴을 든 채)", *sweep_hit([("바퀴", wheel_solid(p0["w"]))], placed, (0, 0, 1))))
    placed = placed + [("바퀴", wheel_solid(p0["w"])), ("뒤 폴", pawl_solid(2, p0["Q2"], p0["b2"]))]
    grpC = [("위 팔", arm_solid(1, a1)), ("앞 폴", pawl_solid(1, p0["Q1"], b1_up)), ("앞 폴 꼬치", _sk(*p0["Q1"], *SK_Q1)), ("앞 폴 고리", _ring(*p0["Q1"], Z_PR[0]))]
    res.append(("5 위 팔 묶음(앞 폴을 든 채)", *sweep_hit(grpC, [x for x in placed if x[0] != "뒤 폴"] + [("뒤 폴", pawl_solid(2, p0["Q2"], p0["b2"]))], (0, 0, 1))))
    placed = placed + grpC[:1] + [("앞 폴", pawl_solid(1, p0["Q1"], p0["b1"]))] + grpC[2:] + [("바퀴 축 고리", _ring(*W, Z_FR[0]))]
    grpD = [("앞 발판", treadle_solid(1, p0["g1"]))]
    res.append(("6 앞 발판", *sweep_hit(grpD, placed, (0, 0, 1))))
    placed = placed + grpD + [("발판 축 고리", _ring(*F, Z_FR[0])), ("귀 꼬치", _sk(*E1, *SK_E)), ("발판 꼬치", _sk(*T1, *SK_E))]
    res.append(("6 긴 이음대", *sweep_hit([("긴 이음대", rod_solid(1, T1, E1))], placed, (0, 0, 1))))
    frs = [(f"틀 꼬치 {h}", _sk(*K.hole(h), *SK_FR)) for h in FRAME_H]
    res.append(("7 풀리 틀", *sweep_hit([("풀리 틀", frame_solid())], placed + frs, (0, 0, 1))))
    res.append(("7 풀리", *sweep_hit([("풀리", pulley_solid())], placed + frs + [("풀리 틀", frame_solid())], (0, 0, 1))))
    res.append(("7 풀리 축(옆에서)", *sweep_hit([("풀리 축", axle_solid())], placed + frs + [("풀리 틀", frame_solid())], (1, 0, 0), dist=30.0)))
    ok21 = all(v <= 0.01 for _, v, _ in res)
    rows.append(K.row("조립 순서대로 부품을 꼬치 방향으로 밀어 넣을 수 있음(입체 경로)", ok21,
                      "; ".join(f"{nm} {v:.3f}" + (f"({who})" if v > 0.01 else "") for nm, v, who in res) + " — 겹친 부피(세제곱 mm). 폴은 끼울 때 코를 들어요"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    p = _show()
    g1, g2, a1, a2 = p["g1"], p["g2"], p["a1"], p["a2"]
    E1, E2 = ear_xy(1, a1), ear_xy(2, a2)
    T1, T2 = tread_pt(1, g1, RHO1), tread_pt(2, g2, RHO2)
    L, cut = rope_cut()
    gd = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-30, el=20, zoom=1.0),
        steps=[
            dict(text=gd[0], add=[]),
            dict(text=gd[1],
                 add=[dict(kind="skewer", len=40, at=WHEEL_H, solid=_sk(*W, *SK_AX)),
                      dict(kind="print", file="082-arm-low.stl", solid=arm_solid(2, a2)),
                      dict(kind="skewer", len=15, solid=_sk(*p["Q2"], *SK_Q2)),
                      dict(kind="print", file="082-pawl-back.stl", solid=pawl_solid(2, p["Q2"], p["b2"])),
                      dict(kind="ring", t=2, solid=_ring(*p["Q2"], Z_PR[0])),
                      dict(kind="print", file="082-rod-short.stl", solid=rod_solid(2, T2, E2))]),
            dict(text=gd[2],
                 add=[dict(kind="print", file="082-pedestal.stl", solid=pedestal_solid()),
                      dict(kind="print", file="082-treadle-back.stl", solid=treadle_solid(2, g2)),
                      dict(kind="skewer", len=40, at=TREAD_H, solid=_sk(*F, *SK_AX))]),
            dict(text=gd[3], add=[dict(kind="print", file="082-wheel.stl", solid=wheel_solid(p["w"]))]),
            dict(text=gd[4],
                 add=[dict(kind="skewer", len=15, solid=_sk(*p["Q1"], *SK_Q1)),
                      dict(kind="print", file="082-pawl-front.stl", solid=pawl_solid(1, p["Q1"], p["b1"])),
                      dict(kind="ring", t=2, solid=_ring(*p["Q1"], Z_PR[0])),
                      dict(kind="print", file="082-arm-up.stl", solid=arm_solid(1, a1)),
                      dict(kind="ring", t=2, solid=_ring(*W, Z_FR[0]))]),
            dict(text=gd[5],
                 add=[dict(kind="print", file="082-treadle-front.stl", solid=treadle_solid(1, g1)),
                      dict(kind="ring", t=2, solid=_ring(*F, Z_FR[0])),
                      dict(kind="skewer", len=15, solid=_sk(*E1, *SK_E)),
                      dict(kind="skewer", len=15, solid=_sk(*T1, *SK_E)),
                      dict(kind="print", file="082-rod-long.stl", solid=rod_solid(1, T1, E1)),
                      dict(kind="ring", t=2, solid=_ring(*E1, Z_R1R[0])),
                      dict(kind="ring", t=2, solid=_ring(*T1, Z_R1R[0]))]),
            dict(text=gd[6],
                 add=[dict(kind="skewer", len=15, at=FRAME_H[0], solid=_sk(*K.hole(FRAME_H[0]), *SK_FR)),
                      dict(kind="skewer", len=15, at=FRAME_H[1], solid=_sk(*K.hole(FRAME_H[1]), *SK_FR)),
                      dict(kind="print", file="082-pulley-frame.stl", solid=frame_solid()),
                      dict(kind="print", file="082-pulley.stl", solid=pulley_solid()),
                      dict(kind="skewer", len=20, solid=axle_solid())]),
            dict(text=gd[7], add=[dict(kind="buy", label=f"끈(지름 1.5 mm 면실) {cut // 10} cm", solid=rope_solid(g1, g2))]),
            dict(text=gd[8], add=[]),
        ])
