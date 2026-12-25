"""282 원판과 톱니 부채꼴 레버: 원판의 핀이 세운 막대의 긴 홈 속을 오르내리며 막대를 흔든다. 막대 아래의 톱니 부채꼴은 가로 랙을 밀고, 위 끝에 맨 줄은 도르래를 넘어 추를 오르내린다(원본 models/m282.ts, 설계표 docs/mm507-sheets/282.md)
핵심 생각: 막대가 원판 앞을 쓸고 지나가서 손잡이를 세울 자리가 없음. 그래서 원판을 받침판과 같은 높이로 묻고 막대가 안 오는 왼쪽 아래의 테를 손끝으로 돌림(268 과 같음).
핀은 막대 뒤에서 파인 홈 속에 있고 앞에는 손가락이 못 들어가는 좁은 틈만 냄. 막대, 부채꼴, 랙, 줄의 윗가닥, 도르래를 모두 살창이 난 덮개 하나가 덮고, 덮개의 가운데 기둥이 막대의 받침점이 됨. 밖에서 움직이는 것은 원판의 테와 추뿐."""
import math
import os
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402
import core as K  # noqa: E402

NO = 282
NAME = "원판과 톱니 부채꼴 레버"
MODEL = "m282"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k282.ts K282, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
SM = 0.92                                             # 막대, 핀, 부채꼴을 원본의 비 그대로 줄인 배수(1초에 두 바퀴를 돌려도 추가 떨어지는 빠르기보다 천천히 내려가야 줄이 안 느슨함)
RC = 0.40 * SC * SM                                   # 핀이 도는 반지름 18.4
DO = 1.05 * SC * SM                                   # 원판 가운데에서 받침점까지 48.3
RS = 0.54 * SC * SM                                   # 부채꼴의 피치 반지름 24.84
D = K.hole("K10")                                     # 원판 가운데(원본 0, 100)
O = (0.0, D[1] - DO)                                  # 막대의 받침점
P = K.hole("S14")                                     # 도르래(원본 65, 148)
LT = 78.0                                             # 받침점에서 줄 매는 기둥까지(원본 100, 0.92 배 하면 92)
ORG = dict(beta=22.393, X=21.1, go=224.8, stroke=73.8)      # 원본: 막대가 기우는 각, 랙의 걸음, 막대가 오른쪽에서 왼쪽으로 가는 동안 원판이 도는 각, 추의 걸음

SKR = K.SKEWER_D / 2
ET = LT - 1.0                                         # 막대 위 끝의 둥근 데의 가운데

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
ZS0, ZS1 = 9.0, 12.4                                  # 받침판의 앞 껍데기(뒷면, 앞면)
ZW0, ZW1, ZD1 = 0.4, 8.6, 12.2                        # 원판의 뒷면, 테의 앞면, 가운데 앞면
ZR, TB = 12.9, 10.7                                   # 막대·부채꼴·랙의 뒷면, 두께
ZF = ZR + TB                                          # 막대의 앞면 23.6
ZH0 = ZF + 0.35                                       # 받침점의 턱과 랙을 앞에서 막는 데의 뒤 끝
ZS = 28.5                                             # 줄이 지나는 높이
ZP0, ZP1, ZPH = 23.9, 33.1, 10.3                      # 도르래의 테 두 면, 도르래 통의 뒤 끝(받침판의 얕은 구멍 속에 들어감: 뒤집힌 도르래는 못 들어가 떠서 덮개가 안 닫힘)
ZG0, ZG1 = 33.7, 42.5                                 # 덮개의 앞판
ZT0, ZTL = 0.4, 5.1                                   # 다리의 뒤 끝, 다리 빗장의 높이

# ═════════════════ 평면 치수 ═════════════════
RW, RDR, GW, GD = 48.4, 34.6, 1.1, 1.1                # 원판의 테, 가운데, 받침판과의 옆 틈
RP, GP, RFP, RN = 6.0, 0.65, 2.2, 2.3                 # 핀, 홈과의 틈(한쪽), 핀 뿌리의 둥글림, 앞에서 보이는 핀 코
ZPA, ZPN = 17.2, 22.4                                 # 핀이 45도로 가늘어지는 높이, 핀 코의 앞 끝
SL0, SL1, SL2 = 27.6, 67.6, 67.6                      # 막대 홈의 두 끝(가운데 줄, 원본 30, 75 의 0.92 배쯤), 앞 틈의 위 끝
SLE = 5.4                                             # 앞 틈의 위 끝을 넓힌 반지름(막대가 휠 때 힘이 안 몰리게)
CH, SLIT = RP + GP, 3.1                               # 홈의 반폭, 앞에 난 틈의 반폭
ZC0 = 4.6                                             # 홈이 45도로 좁아지기 시작하는 높이(막대 뒷면에서)
HA0, HA1, HA2 = 14.0, 60.0, 13.4                       # 막대의 반폭(아래), 여기부터 가늘어짐, 위 끝의 반폭
MOD, NT, BACK = 3.1, 5, 1.1                           # 톱니 크기(원본 3), 부채꼴 이의 수(원본 7), 이 두께에서 뺀 양(부채꼴과 랙 저마다)
PIT = math.pi * MOD                                   # 랙의 이 간격
PITS = PIT + 0.5                                      # 부채꼴의 이 간격(피치 원에서): 조금 넓어 늘 앞선 이가 밀고 나가면서 랙을 위로 쓸어 줌(랙이 바닥에 눌려 끼지 않음)
RHT = (PIT / 2 - BACK) / 2                            # 부채꼴 이의 둥근 머리의 반지름 = 랙 이의 반폭 1.88
AR, DED = 2.6, 4.0                                    # 랙의 이가 피치선 위로, 아래로 나온 양
RT = RS + RHT                                         # 부채꼴의 이끝 26.8
RRT = RS - 4.8                                        # 부채꼴의 이뿌리
NCK = 2.6                                             # 목이 가늘어지는 데의 끝(이 가운데에서)
TAU = 18.0                                            # 이의 목이 안으로 기운 각: 랙과 닿는 데가 늘 둥근 머리의 옆구리(미는 힘이 옆으로만 가서 랙이 안 끼임)
YP = O[1] - RS                                        # 랙의 피치선
YR0, YR1, XR = YP - DED - 10.0, YP - DED, 44.0        # 랙 몸의 아래와 위, 반 길이(원본 67.5)
GR = 0.75                                             # 랙과 지붕의 틈
RB, GB = 6.0, 0.35                                    # 받침점 기둥, 막대 구멍과의 틈
GBS = 0.12                                            # 기둥이나 다리와 받침판 구멍의 틈
RI, RCO = RT + 1.6, 13.0                              # 덮개: 부채꼴 둘레의 빈 자리, 받침점의 턱
TW = 2.3                                              # 덮개의 벽
XI = XR + RS * math.asin(RC / DO) + 2.3               # 덮개: 랙이 다니는 칸의 안쪽 끝
XT = 30.6                                             # 여기까지는 랙의 이가 다님(그 밖은 랙의 지붕)
LEG = ((-44.0, 50.0), (44.0, 50.0), (-37.0, 157.2))   # 덮개의 다리(가로 빗장)
RL, RLG = 7.3, 9.8                                    # 다리, 다리 둘레의 살
SLW, SLP, SLH, SLV = 6.4, 8.6, 22.0, 26.0             # 덮개의 창: 폭(손가락이 못 들어감), 가로 간격, 높이, 세로 간격
YSW = YR0 + 7.3                                       # 그 가로 틈의 가운데: 눈이 랙보다 위에 있어 랙의 가운데보다 3 mm 높음
YSL = YR0 + 5.0                                       # 랙의 끝이 보이는 가로 틈의 가운데 높이
SLOPE = 0.22                                          # 그 틈이 앞으로 가며 높아지는 비율
XS0, XS1 = 34.6, 55.4                                 # 그 틈의 두 끝
RG, RPF, RPH = 7.4, 9.4, 4.9                          # 도르래: 홈 바닥, 테, 통
RKI, RKO = 10.6, 12.9                                 # 도르래 둘레 벽의 안과 밖
LEGP = ((97.5, 144.8), (97.5, 158.6))                 # 덮개의 다리(세로 빗장 하나)
RLP, RLPG = 5.6, 7.6
XPB = 108.0                                           # 덮개의 오른쪽 끝
XB0, XB1, YB0, YB1 = -85.2, 110.0, 11.0, 167.0        # 받침판
YN = 78.0                                             # 원판의 테가 드러나는 자리의 아래 끝
H_B = ("G1", "K1", "O1", "C5", "E6", "R5", "T8", "N15", "O15", "P15", "Q15")
SK_BACK, SK_HUB, SK_AN, SK_P, SK_L, SK_LP, SK_C = -8.0, 15, 15, 45, 20, 25, 30
ZPK = 10.4                                            # 받침 꼬치 구멍의 깊이
COIN = (24.0, 1.75, 8, 5.42)                          # 100원 동전: 지름, 두께, 몇 개, 무게 g
CW, CF, CP, CR, CT = 14.5, 2.2, 15.0, 2.4, 6.1         # 추 상자: 반폭, 바닥, 동전 칸의 높이, 지붕, 줄 매는 고리의 높이
YC0 = 38.0                                            # 추의 밑면이 가장 낮을 때
STRINGS = (1.0, 2.0)                                  # 면실의 굵기


# ═════════════════ 움직임 ═════════════════
def state(phi, L=LT, rs=1.5):
    """원판이 phi 도(핀이 오른쪽이면 0)일 때. rs: 줄의 가운데가 홈 바닥에서 떨어진 거리(굵기의 반)"""
    a = phi * DEG
    x, y = RC * math.cos(a), DO + RC * math.sin(a)
    b = math.atan2(-x, y)
    T = (O[0] - L * math.sin(b), O[1] + L * math.cos(b))
    rc = RG + rs / 2
    vx, vy = T[0] - P[0], T[1] - P[1]
    d = math.hypot(vx, vy)
    q = math.atan2(vy, vx) - math.acos(rc / d)
    q2 = math.atan2(vy, vx) + math.acos(rc / d)
    w = q if math.sin(q) > math.sin(q2) else q2
    return dict(b=b / DEG, X=RS * b, d=math.hypot(x, y), pin=(D[0] + x, O[1] + y), T=T, wrap=w, tan=(P[0] + rc * math.cos(w), P[1] + rc * math.sin(w)), s=math.sqrt(d * d - rc * rc) + rc * w, rc=rc)


BMAX = math.asin(RC / DO) / DEG                       # 막대가 가장 기우는 각
PHR, PHL = 360.0 - BMAX, 180.0 + BMAX                 # 막대가 오른쪽 끝, 왼쪽 끝일 때의 원판 각
S0 = {r: state(PHR, rs=r)["s"] for r in (*STRINGS, 1.5)}


def lift(phi, rs=1.5, L=LT):
    """추가 가장 낮은 자리에서 올라간 높이"""
    return state(phi, L, rs)["s"] - (S0[rs] if L == LT and rs in S0 else state(PHR, L, rs)["s"])


# ═════════════════ 도우미 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def circ(r, c=(0.0, 0.0), n=48):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=128, r1=None):
    return mf.Manifold.cylinder(z1 - z0, r, r if r1 is None else r1, n).translate((x, y, z0))


def rev(prof, n=128):
    return mf.Manifold.revolve(mf.CrossSection([prof]), n)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def place(m, a, c, z=0.0):
    return m.rotate((0.0, 0.0, float(a))).translate((float(c[0]), float(c[1]), float(z)))


def unary(q):
    return mf.Manifold.batch_boolean(list(q), mf.OpType.Add)


def tear(r, up=1.0):
    """옆으로 난 꼬치 구멍의 단면(가로, 뽑을 때의 위쪽): 위가 45도 지붕"""
    t = r * math.sqrt(2)
    return unary_union([circ(r, n=24), Polygon([(-t / 2, up * t / 2), (0, up * t), (t / 2, up * t / 2)])])


def cross_y(g, L):
    """단면 g(가로 x, 세로 z)를 y 를 따라 길이 L 로"""
    return K.prism(g, -L / 2, L / 2).rotate((90.0, 0.0, 0.0))


def groove(seg, z, d=0.9):
    """앞면(z)에 판 세모 홈 선들"""
    c = lambda p: mf.Manifold.cylinder(d + 0.05, d + 0.05, 0.0, 12).rotate((180.0, 0.0, 0.0)).translate((*p, z + 0.05))      # noqa: E731
    return unary([mf.Manifold.batch_hull([c(a), c(b)]) for a, b in seg])


# ═════════════════ 받침판 ═════════════════
OFF = 18.4                                            # 막대가 왼쪽 끝일 때 그 가운데 줄에서 받침판의 가장자리까지: 막대가 이 가장자리를 안 넘어서 손끝이 안 눌림


def left_cut():
    """왼쪽에서 원판의 테가 드러나는 자리"""
    u, v = (-math.sin(BMAX * DEG), math.cos(BMAX * DEG)), (-math.cos(BMAX * DEG), -math.sin(BMAX * DEG))
    at = lambda t: (O[0] + t * u[0] + OFF * v[0], O[1] + t * u[1] + OFF * v[1])                       # noqa: E731
    return Polygon([at(-100.0), at(370.0), (-400.0, 400.0), (-400.0, -200.0)]).intersection(box(-300, YN, 300, 400))


@lru_cache(None)
def base_out():
    q = box(XB0, YB0, XB1, YB1).buffer(-6.0).buffer(6.0, 24)
    return q


@lru_cache(None)
def base_plan():
    """앞 껍데기의 윤곽"""
    q = base_out().difference(circ(RDR + GD, D, 96)).difference(left_cut())
    q = q.buffer(-3.0, 24).buffer(3.0, 24)                                  # 테 옆의 뾰족한 두 끝을 둥글림(찔리거나 부러지지 않게)
    return max(getattr(q, "geoms", [q]), key=lambda p: p.area)


def leg_slots():
    w = 2.8
    out = [box(min(x, x + s * 30.5) - (10.5 if s > 0 else 0), y - w, max(x, x + s * 30.5) + (10.5 if s < 0 else 0), y + w) for (x, y), s in zip(LEG, (-1, 1, -1))]
    return out + [box(LEGP[0][0] - w, 111.0, LEGP[0][0] + w, 164.7)]


@lru_cache(None)
def base_cells():
    """뒤쪽의 빈 칸"""
    w = 2.4
    keep = [circ(RW + GW + 2.8, D, 96), circ(13.0, O), circ(8.0, P), *(circ(5.2, K.hole(h)) for h in H_B), *(circ(RL + 4.5, c) for c in LEG), *(circ(RLP + 3.5, c) for c in LEGP), *(g.buffer(2.4) for g in leg_slots())]
    keep += [box(-120, y - w / 2, 120, y + w / 2) for y in (36.0, 64.0, 96.0, 124.0, 142.0)] + [box(x - w / 2, 0, x + w / 2, 200) for x in (-60.0, -20.0, 20.0, 57.0)]
    c = base_plan().buffer(-2.6).difference(unary_union(keep)).buffer(-0.8, 16).buffer(0.8, 16)
    return unary_union([p for p in getattr(c, "geoms", [c]) if p.area > 25.0])


def rack_marks():
    """랙의 왼쪽 끝과 오른쪽 끝이 지나는 틈 위의 눈금 5 mm 마다(가운데 자리가 긴 줄)"""
    return [((t * XR + 5.0 * i, YSW + 8.1), (t * XR + 5.0 * i, YSW + (9.9 if i else 11.7))) for t in (-1, 1) for i in range(-2, 3)]


def lift_marks():
    """추 밑면의 높이 눈금 10 mm 마다"""
    return [((71.0, YC0 + 10.0 * i), (64.0 if i % 3 else 60.5, YC0 + 10.0 * i)) for i in range(6)]


@lru_cache(None)
def base_asm():
    behind = base_plan().difference(circ(RW + GW, D, 96)).difference(base_cells())
    behind = behind.buffer(-0.95, 16).buffer(0.93, 16)
    m = K.prism(base_plan(), ZS0, ZS1) + K.prism(behind, 0.0, ZS0 + 0.05)
    m -= K.prism(unary_union([K.fit_hole(*K.hole(h)) for h in H_B]), -1.0, ZPK)
    h, r = ZPH + 0.1, K.TURN_D / 2
    m -= rev([(0.0, h - 5.5 + r), (r - 0.01, h - 5.5 + r), (5.5, h), (5.5, 20.0), (0.0, 20.0)]).translate((*P, 0.0))
    m -= _cyl(K.TURN_D / 2, -1.0, 20.0, *P, n=64) + _cyl(RB + GBS, -1.0, 20.0, *O)
    m -= unary([_cyl(RL + GBS, -1.0, 20.0, *c) for c in LEG] + [_cyl(RLP + GBS, -1.0, 20.0, *c) for c in LEGP])
    m -= K.prism(unary_union(leg_slots()), -1.0, ZTL + 2.8)
    return m - groove(lift_marks(), ZS1)


# ═════════════════ 원판(핀이 한 몸) ═════════════════
def pin_prof():
    """핀의 옆모습 [(반지름, 높이)]: 뿌리를 둥글리고, 앞은 45도로 가늘어져 좁은 틈에서 코만 보임"""
    f = RFP
    return [(RP + f - f * math.sin(a), ZD1 + f - f * math.cos(a)) for a in np.linspace(0.0, math.pi / 2, 9)] + [(RP, ZPA), (RN, ZPA + RP - RN), (RN, ZPN)]


BORE = 1.6                                            # 핀 가운데의 가는 구멍: 둘레에 벽 4겹이 생겨 속까지 단단함
VOIDS = ((9.4, 14, 10.4),)                            # 핀 뿌리 둘레의 가는 구멍(핀 축에서, 수, 끝 높이)
R_VOID = 0.6


@lru_cache(None)
def wheel_local():
    """핀이 오른쪽(0도)에 있는 자세, 축이 원점"""
    m = _cyl(RW - 0.8, ZW0, ZW0 + 0.8, r1=RW, n=256) + _cyl(RW, ZW0 + 0.8, ZW1, n=256) + _cyl(RDR, ZW1 - 0.05, ZD1, n=256)
    m += rev([(0.0, ZD1 - 0.05), (RP + RFP, ZD1 - 0.05), (RP + RFP, ZD1 + 0.02), *pin_prof()[1:], (0.0, ZPN)]).translate((RC, 0.0, 0.0))
    m -= rev([(0.0, -1.0), (BORE, -1.0), (BORE, ZPA - 0.6), (0.0, ZPA + 1.0)], 32).translate((RC, 0.0, 0.0))
    for a, n, z in VOIDS:
        for i in range(n):
            m -= rev([(0.0, -1.0), (R_VOID, -1.0), (R_VOID, z - 0.9), (0.0, z)], 12).translate((*pol(a, 360.0 * (i + 0.5) / n, (RC, 0.0)), 0.0))
    r = K.TURN_D / 2
    m -= _cyl(r, ZW0 - 1.0, 8.41, n=64) + _cyl(r, 8.4, 8.4 + r - 0.05, r1=0.05, n=64)
    return m - groove([(pol(RDR + 3.0, 10.0 * i), pol(RW - 2.6, 10.0 * i)) for i in range(36)], ZW1, 0.8)


# ═════════════════ 막대(톱니 부채꼴이 한 몸)와 랙 ═════════════════
FAN = ((NT - 1) / 2 * PITS + RHT) / RS                 # 부채꼴의 반 각(맨 바깥 이의 옆면까지)


def fan(r, w=FAN):
    return Polygon([(0, 0)] + [(60 * math.sin(a), -60 * math.cos(a)) for a in np.linspace(-w, w, 40)]).intersection(circ(r, n=128))


def tooth_half(r):
    """부채꼴 이의 반 각: 피치 원에 가운데를 둔 둥근 머리와, 안으로 가늘어졌다가 뿌리에서 넓어지는 목"""
    d, t = RS - r, TAU * DEG
    if d < RHT * math.sin(t):
        return math.acos(min((r * r + RS * RS - RHT * RHT) / (2 * r * RS), 1.0))
    return (RHT - min(d, NCK) * math.sin(t)) / math.cos(t) / r + max(d - 3.2, 0.0) * 0.6 / r


R_TOOTH = [RRT - 0.6, *np.linspace(RRT, RS - RHT * math.sin(TAU * DEG), 10), *[RS + RHT * math.sin(a) for a in np.linspace(-TAU * DEG + 0.05, math.pi / 2, 26)]]


@lru_cache(None)
def sector_plan():
    """부채꼴의 이와 그 뒤의 살: 받침점이 원점, 이가 아래를 봄"""
    teeth = []
    for k in range(NT):
        c = -math.pi / 2 + (k - (NT - 1) / 2) * PITS / RS
        pt = lambda r, s: (r * math.cos(c + s * tooth_half(r)), r * math.sin(c + s * tooth_half(r)))      # noqa: E731,B023
        teeth.append(Polygon([pt(r, -1) for r in R_TOOTH] + [pt(r, 1) for r in reversed(R_TOOTH)]))
    g = unary_union([fan(RRT), circ(HA0, n=96), *teeth])
    return g.buffer(0.6, 8).buffer(-0.6, 8)


def half_of(r):
    """막대의 반폭: 받침점에서 r mm"""
    return HA0 if r <= HA1 else HA0 + (HA2 - HA0) * (r - HA1) / (ET - HA1)


@lru_cache(None)
def strip_plan():
    e = ET
    return unary_union([Polygon([(-HA0, 0), (-HA0, HA1), (-HA2, e), (HA2, e), (HA0, HA1), (HA0, 0)]), circ(HA2, (0.0, e)), circ(HA0, n=96), fan(RRT)]).buffer(3.0, 24).buffer(-3.0, 24)


@lru_cache(None)
def arm_plan():
    """이까지 덮는 겉 윤곽(끼임 셈과 힘 셈)"""
    return unary_union([strip_plan(), fan(RT)])


@lru_cache(None)
def bar_plan():
    return unary_union([strip_plan(), sector_plan()]).buffer(0.0)


def slot(r, a=SL0, b=SL1):
    return LineString([(0, a), (0, b)]).buffer(r, 48)


ZTIE = ZS - ZR                                        # 줄 매는 높이(막대 뒷면에서)
ZHD = 2.7                                             # 그 머리의 앞 끝(줄에서)
RPO, RNK = 5.0, 3.4                                   # 줄 매는 기둥, 그 목


WEB, WCUT = 2.2, 3.2                                  # 랙의 가운데 골 양옆 골을 앞쪽에서 막는 얇은 막의 두께, 그 막을 피해 부채꼴의 가운데 이만 빼고 이끝의 앞을 깎은 깊이
YWEB, RCUT = YP + 0.4, RS - 1.8                       # 막의 위 끝, 깎기 시작하는 반지름


def tip_cut():
    """부채꼴의 가운데 이가 아닌 이의 끝: 앞쪽을 깎는 자리(받침점이 원점)"""
    a = PITS / RS / 2
    side = [Polygon([(0.0, 0.0), *[(60.0 * math.sin(s * t), -60.0 * math.cos(t)) for t in np.linspace(a, 1.5, 9)]]) for s in (-1, 1)]
    return unary_union(side).difference(circ(RCUT, n=96))


@lru_cache(None)
def bar_local():
    """받침점이 원점, 위가 +y, 뒷면이 0"""
    m = K.prism(bar_plan(), 0.0, TB)
    q = 1.03 * (CH - SLIT)
    m -= K.prism(slot(CH), -1.0, ZC0 + 0.001) + mf.Manifold.batch_hull([K.prism(slot(CH), ZC0, ZC0 + 0.001), K.prism(slot(SLIT, b=SL2), ZC0 + q, ZC0 + q + 0.001)]) + K.prism(slot(SLIT, b=SL2), ZC0 + q - 0.01, TB + 1.0) + K.prism(circ(SLE, (0.0, SL2 - SLE + SLIT), 64), ZC0, TB + 1.0)
    m -= mf.Manifold.batch_hull([K.prism(slot(CH + 1.0), -0.01, 0.0), K.prism(slot(CH), 1.0, 1.001)])      # 핀 뿌리의 둥글림이 안 닿게 벌림
    m -= _cyl(RB + GB, -1.0, TB + 1.0) + K.prism(tip_cut(), TB - WCUT, TB + 1.0)
    f, t = 1.6, np.linspace(0.0, math.pi / 2, 7)
    z = ZTIE
    post = [(0.0, TB - 0.05), (RPO + f, TB - 0.05), *[(RPO + f - f * math.sin(a), TB + 0.02 + f - f * math.cos(a)) for a in t], (RPO, z - 2.8), (RNK, z - 1.2), (RNK, z + 1.2), (RPO - 0.6, z + 2.2), (RPO - 0.6, z + ZHD), (0.0, z + ZHD)]
    return m + rev(post, 64).translate((0.0, LT, 0.0))


def rack_teeth():
    return [box(c - RHT, YR1 - 0.1, c + RHT, YP + AR) for c in ((k + 0.5) * PIT for k in range(-2, 2))]


@lru_cache(None)
def rack_plan():
    """X = 0 자세의 제자리 좌표"""
    q = unary_union([box(-XR, YR0, XR, YR1).buffer(-1.0).buffer(1.0, 8), *rack_teeth()])
    return q.buffer(0.4, 8).buffer(-0.4, 8)


@lru_cache(None)
def rack_local():
    """랙(제자리 좌표, 뒷면이 0). 가운데 골의 양옆 골은 앞쪽이 얇은 막으로 막혀, 한 칸 어긋나거나 앞뒤로 뒤집힌 랙은 부채꼴에 걸려 떠서 덮개가 안 닫힘"""
    web = [box(min(s * 0.5 * PIT, s * 1.5 * PIT), YR1 - 0.5, max(s * 0.5 * PIT, s * 1.5 * PIT), YWEB) for s in (-1, 1)]
    return K.prism(rack_plan(), 0.0, TB) + K.prism(unary_union(web), TB - WEB, TB)


# ═════════════════ 도르래 ═════════════════
@lru_cache(None)
def pulley_local():
    """축이 원점, 제 높이(z)"""
    w = 1.4
    m = rev([(0.0, ZPH), (RPH, ZPH), (RPH, ZP0), (RPF, ZP0), (RPF, ZS - w - 2.0), (RG, ZS - w), (RG, ZS + w), (RPF, ZS + w + 2.0), (RPF, ZP1), (0.0, ZP1)])
    m -= _cyl(K.TURN_D / 2, 0.0, 60.0, n=64)
    return m - groove([(pol(6.0, a), pol(12.0, a)) for a in (90, 210, 330)], ZP1, 0.8)


def rope_line(phi, rs=2.0):
    s = state(phi, rs=rs)
    return LineString([s["T"], s["tan"]])


@lru_cache(None)
def rope_sweep():
    """줄의 윗가닥이 쓸고 지나가는 자리(굵은 줄과 가는 줄)"""
    return unary_union([rope_line(p, r).buffer(r / 2) for p in range(0, 360, 4) for r in STRINGS])


# ═════════════════ 덮개(받침점 기둥이 한 몸) ═════════════════
BSW = BMAX + 2.8                                      # 핀과 홈의 틈까지 넣은 막대의 각


@lru_cache(None)
def arm_sweep():
    """막대가 쓸고 지나가는 자리"""
    return unary_union([put(arm_plan(), a, O) for a in np.linspace(-BSW, BSW, 41)]).buffer(0.0)


@lru_cache(None)
def cover_room():
    """덮개 안의 빈 자리(막대, 부채꼴, 랙, 줄, 도르래가 다니는 곳)"""
    x = P[0] + RG + 0.75
    return unary_union([arm_sweep().buffer(1.3, 16), circ(RI, O, 128), box(-XT, YR0, XT, YP + AR + 1.0), box(-XI, YR0, XI, YR1 + GR), circ(RKI, P, 96), rope_sweep().buffer(1.2), box(x - 2.5, 100.0, x + 2.5, P[1])])


@lru_cache(None)
def cover_plan():
    room = cover_room().difference(box(P[0] - RKO, 60.0, 130.0, P[1] - RKO + TW))
    q = unary_union([room.buffer(TW, 24), *(circ(RLG, c) for c in LEG), circ(RKO, P, 96), *(box(min(s * 30.0, s * (XI + TW)), YR0, max(s * 30.0, s * (XI + TW)), YSW + 15.0) for s in (-1, 1)), box(92.0, 138.0, XPB, 166.0).buffer(-3.0).buffer(3.0, 16)])
    q = q.buffer(5.0, 24).buffer(-5.0, 24)
    return Polygon(max(getattr(q, "geoms", [q]), key=lambda p: p.area).exterior)


@lru_cache(None)
def cover_win():
    """앞판의 창: 막대와 톱니 앞의 살창, 랙의 두 끝 앞의 가로 틈, 도르래 앞의 창"""
    see = unary_union([arm_sweep(), cover_room().intersection(box(-XT + 1, YR0 + 2.0, XT - 1, 54.0)).buffer(-0.5)]).buffer(-0.5).difference(unary_union([circ(RCO + 0.8, O), circ(RKO + 1.0, P)]))
    out = [box(SLP * i - SLW / 2, YR0 + 2.0 + SLV * j, SLP * i + SLW / 2, YR0 + 2.0 + SLV * j + SLH).intersection(see).buffer(-1.6, 12).buffer(1.6, 12) for i in range(-6, 7) for j in range(7)]
    out += [box(P[0] + s * 6.9 - 2.0, P[1] - 4.0, P[0] + s * 6.9 + 2.0, P[1] + 4.0).buffer(-0.8).buffer(0.8) for s in (-1, 1)]
    out += [box(47.0 + 9.0 * i, 130.0, 47.0 + 9.0 * i + SLW, 165.0).intersection(rope_sweep().buffer(0.6)).difference(unary_union([arm_sweep().buffer(2.0), circ(RKO, P)])).buffer(-0.9, 8).buffer(0.9, 8) for i in range(3)]
    return unary_union([p for g in out for p in getattr(g, "geoms", [g]) if p.area > 12.0])


def end_slits(front=True):
    """랙의 두 끝 앞의 가로 틈: 위에서 내려다보는 눈에 맞춰 앞으로 갈수록 높아짐(앞면에서나 뒷면에서 본 윤곽)"""
    y = YSW + (SLOPE * (ZG1 - ZG0) if front else 0.0)
    return [box(min(s * XS0, s * XS1), y - SLW / 2, max(s * XS0, s * XS1), y + SLW / 2).buffer(-0.8, 8).buffer(0.8, 8) for s in (-1, 1)]


@lru_cache(None)
def cover_asm():
    wall = cover_plan().difference(cover_room())
    wall = wall.buffer(-0.95, 16).buffer(0.95, 16).intersection(cover_plan().buffer(-0.02))
    m = K.prism(cover_plan(), ZG0, ZG1) + K.prism(wall, ZS1, ZG0 + 0.05) - K.prism(cover_win(), ZG0 - 1.0, ZG1 + 1.0)
    m -= unary([mf.Manifold.batch_hull([K.prism(a, ZG0 - 0.01, ZG0), K.prism(b, ZG1, ZG1 + 0.01)]) for a, b in zip(end_slits(False), end_slits())])
    m += rev([(0.0, ZS0 + 0.2), (RB - 0.5, ZS0 + 0.2), (RB, ZS0 + 0.7), (RB, ZH0), (RCO, ZH0), (RCO, ZG0 + 0.05), (0.0, ZG0 + 0.05)]).translate((*O, 0.0))
    m += K.prism(unary_union([box(min(s * 30.9, s * 34.0), YR0 - 1.0, max(s * 30.9, s * 34.0), YR1 + GR + 1.0) for s in (-1, 1)]), ZH0, ZG0 + 0.05)      # 랙을 앞에서 막음
    for c in LEG:
        m += rev([(0.0, ZT0), (RL - 0.5, ZT0), (RL, ZT0 + 0.5), (RL, ZS1 + 0.05), (0.0, ZS1 + 0.05)]).translate((*c, 0.0))
        m -= K.prism(tear(K.FIT_D / 2, -1.0), -30, 30).rotate((90.0, 0.0, 0.0)).rotate((0, 0, 90.0)).translate((c[0], c[1], ZTL))
    for c in LEGP:
        m += rev([(0.0, ZT0), (RLP - 0.5, ZT0), (RLP, ZT0 + 0.5), (RLP, ZS1 + 0.05), (0.0, ZS1 + 0.05)]).translate((*c, 0.0))
        m -= cross_y(tear(K.FIT_D / 2, -1.0), 60.0).translate((c[0], c[1], ZTL))
    return m - _cyl(K.FIT_D / 2, 0.0, 60.0, *P, n=64) - groove(rack_marks(), ZG1)


# ═════════════════ 추(동전 상자) ═════════════════
CZB = 2.2                                             # 뒷벽
CPC = CZB + COIN[0] / 2 + 0.3                         # 동전의 가운데(뒷면에서)
CLK = CPC + COIN[0] / 2 + 0.3 + K.SKEWER_REF / 2      # 동전을 막는 꼬치
CZL = CLK + (K.SKEWER_REF + K.FIT_ALLOW) / 2 * math.sqrt(2) + 2.1      # 앞 끝
HC = CF + CP + CR                                     # 상자의 높이
YTIE = HC + 0.2 + 1.9                                 # 줄 매는 구멍(밑면에서)


def _cup(zt):
    """밑면 가운데가 원점(가로 x, 세로 y), 뒷면이 0. zt: 줄 매는 고리의 가운데"""
    m = K.prism(box(-CW, 0, CW, HC).buffer(-1.0).buffer(1.0, 8), 0.0, CZL)
    r = COIN[0] / 2 + 0.35
    pk = K.prism(box(-r, CF, r, CF + CP), CPC, CZL + 1.0) + (cross_y(circ(r, n=48), CP).translate((0.0, CF + CP / 2, CPC)) ^ K.prism(box(-r, CF, r, CF + CP), 0.0, CPC + 0.05))
    m -= pk
    m -= K.prism(tear(K.FIT_D / 2, -1.0), -40, 40).rotate((90.0, 0.0, 0.0)).rotate((0.0, 0.0, 90.0)).rotate((180.0, 0.0, 0.0)).translate((0.0, CF + CP / 2, CLK))
    tab = K.prism(Polygon([(zt - 2.5 - CT, HC - 0.1), (zt - 2.5, HC + CT), (zt + 3.5, HC + CT), (zt + 3.5, HC - 0.1)]), -4.5, 4.5).rotate((0.0, -90.0, 0.0))
    tab = tab ^ K.prism(unary_union([circ(4.5, (0.0, HC + CT - 4.5)), box(-4.5, HC - 1.0, 4.5, HC + CT - 4.5)]), -20.0, 60.0)
    vee = K.prism(Polygon([(-1.85, -5.0), (1.85, -5.0), (1.85, zt - 2.5), (0.0, zt - 0.65), (-1.85, zt - 2.5)]), YTIE, HC + CT + 1.0).rotate((90.0, 0.0, 0.0)).mirror((0.0, 1.0, 0.0))      # 비스듬한 밑에서는 구멍의 위를 틔움(얇은 살이 안 남게)
    return (m + tab) - _cyl(1.9, -5.0, 60.0, 0.0, YTIE, n=32) - vee


@lru_cache(None)
def cup_tie():
    """줄 매는 고리의 앞뒤 자리 = 동전과 꼬치까지 넣은 무게중심(그래야 상자가 안 기움)"""
    zt = CPC
    for _ in range(3):
        t = K.to_mesh(_cup(zt))
        a, b = t.volume * 1.24e-3 * 0.75, COIN[2] * COIN[3]
        s = math.pi * 6.76 * SK_C * 0.7e-3
        zt = (a * float(t.center_mass[2]) + b * CPC + s * CLK) / (a + b + s)
    return round(zt, 2), a + b + s


@lru_cache(None)
def cup_local():
    return _cup(cup_tie()[0])


def cup_at(phi, rs=1.5):
    """추의 밑면 가운데"""
    return P[0] + RG + rs / 2, YC0 + lift(phi, rs)


# ═════════════════ 뽑는 자세 ═════════════════
def base_make():
    return _flat(base_asm().rotate((180.0, 0.0, 0.0)))


def wheel_make():
    return _flat(wheel_local())


def bar_make():
    return _flat(bar_local())


def rack_make():
    return _flat(rack_local().rotate((180.0, 0.0, 0.0)))


def pulley_make():
    return _flat(pulley_local().rotate((180.0, 0.0, 0.0)))


def cover_make():
    return _flat(cover_asm().rotate((180.0, 0.0, 0.0)))


def cup_make():
    return _flat(cup_local())


# ═════════════════ 조립한 모습 ═════════════════
def _peg(h, L):
    return _cyl(SKR, SK_BACK, SK_BACK + L, *K.hole(h), n=32)


def lying_x(L, c, z):
    return mf.Manifold.cylinder(L, SKR, SKR, 32, True).rotate((0.0, 90.0, 0.0)).translate((c[0], c[1], z))


def lying_y(L, c, z):
    return mf.Manifold.cylinder(L, SKR, SKR, 32, True).rotate((90.0, 0.0, 0.0)).translate((c[0], c[1], z))


YLP = (LEGP[0][1] + LEGP[1][1]) / 2                   # 도르래 옆 다리 빗장의 가운데 높이


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "덮개": cover_asm(), "원판 축 꼬치": _peg("K10", SK_HUB), "도르래 축 꼬치": _peg("S14", SK_P)}
    d.update({f"{n} 다리 빗장": lying_x(SK_L, c, ZTL) for n, c in zip(("왼", "오른", "위"), LEG)})
    d["도르래 옆 빗장"] = lying_y(SK_LP, (LEGP[0][0], YLP), ZTL)
    d.update({f"받침 꼬치 {h}": _peg(h, SK_AN) for h in H_B})
    return d


@lru_cache(None)
def board_solid():
    q = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, h, 12) for h in K.all_holes()]))
    return K.prism(q, -K.BOARD_T, 0.0)


@lru_cache(None)
def floor_solid():
    return K.prism(box(-115.0, 0.0, 115.0, K.BASE_TOP), 0.0, 60.0)


def cup_z():
    """추 상자 뒷면의 높이: 줄 매는 고리가 줄과 같은 높이에"""
    return ZS - cup_tie()[0]


@lru_cache(None)
def cup_set():
    """추와 함께 움직이는 것(밑면 가운데가 원점, 제 높이 z)"""
    z = cup_z()
    c = [cross_y(circ(COIN[0] / 2, n=48), COIN[1] - 0.02).translate((0.0, CF + 0.02 + COIN[1] * (i + 0.5), z + CPC)) for i in range(COIN[2])]
    return {"추 상자": cup_local().translate((0.0, 0.0, z)), "동전": unary(c), "동전 빗장": lying_x(SK_C, (0.0, CF + CP / 2), z + CLK)}


def rope_solid(a, b, r):
    d = np.array([*b, ZS]) - np.array([*a, ZS])
    L, w = float(np.hypot(*d[:2])), math.atan2(d[1], d[0]) / DEG
    return mf.Manifold.cylinder(L, r, r, 16).rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, w)).translate((*a, ZS))


def ropes(phi, rs):
    s = state(phi, rs=rs)
    (x, y), (u, v) = s["T"], s["tan"]
    L = math.hypot(u - x, v - y)
    k = (RNK + rs / 2) / L
    cx, cy = cup_at(phi, rs)
    return {"줄 윗가닥": rope_solid((x + k * (u - x), y + k * (v - y)), (u, v), rs / 2), "줄 아랫가닥": rope_solid((P[0] + s["rc"], P[1]), (P[0] + s["rc"], cy + HC + CT + 0.1), rs / 2)}


def movers(phi, rs=2.0):
    s = state(phi, rs=rs)
    d = {"원판": place(wheel_local(), phi, D), "막대": place(bar_local(), s["b"], O, ZR), "랙": rack_local().translate((s["X"], 0.0, ZR)),
         "도르래": place(pulley_local(), -(s["s"] - S0[rs]) / s["rc"] / DEG, P)}
    x, y = cup_at(phi, rs)
    d.update({k: m.translate((x, y, 0.0)) for k, m in cup_set().items()})
    d.update(ropes(phi, rs))
    return d


# ═════════════════ 손가락 끼임 ═════════════════
STR_ERR = 3.0                                         # 줄 길이를 눈금에 맞출 때의 어긋남
CUP_SW = 2.0                                          # 추가 옆으로 흔들리는 양


def nip_bodies(e=0.0):
    fat = lambda g: g.buffer(e, 16) if e else g                             # noqa: E731
    return {
        "뒤판": ("fix", box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), 0.0),
        "바닥판": ("fix", box(-115.0, -10.0, 115.0, K.BASE_TOP), 60.0),
        "받침판": ("fix", unary_union([fat(base_plan()), circ(RDR + GD + 0.31, D, 96)]), ZS1),      # 원판의 가운데는 받침판과 한 면: 손끝이 걸릴 턱이 없음
        "덮개": ("fix", fat(cover_plan()), ZG1),
        "원판의 테": ("W", fat(circ(RW, n=96)), ZW1),
        "추": ("G", fat(unary_union([box(-CW, 0.0, CW, HC), box(-4.5, HC - 1.0, 4.5, HC + CT)])), cup_z() + CZL),
    }


HANDS = [("W", (RW, 0.0)), ("G", (0.0, 0.0))]      # 손이 미는 자리(자세마다 가장 많이 가는 것)


def nip_way(t, e=0.0):
    return {"W": (t, D), "G": (0.0, cup_at(t))}


def nip_plays():
    hub = K.TURN_ALLOW / 2 + 0.05
    return {"W": [(0.0, hub, 0.0), (0.0, -hub, 0.0), (0.0, 0.0, hub), (0.0, 0.0, -hub)],
            "G": [(0.0, u, v) for u in (-CUP_SW, CUP_SW) for v in (-STR_ERR, STR_ERR)]}


def nip():
    path = X.Path("원판이나 추를 잡고 움직임", nip_way, 0.0, 360.0, "loop", hand=HANDS, same="핀의 자리만으로 추의 자리가 정해지고 틈만큼 헐거운 것은 놀음으로 봄")
    return X.Pinch(nip_bodies, [path], plays=nip_plays())


# ═════════════════ 부채꼴과 랙의 물림 ═════════════════
def mesh_play(step=0.8):
    """부채꼴을 온 길에서 세워 두고 랙을 좌우로 밀어 이에 닿을 때까지의 거리 mm: {경우: (가장 작은 폭, 가장 큰 폭)}. 경우: 윤곽이 둘레로 통통한 양 e, 랙이 떠오른 양, 받침점이 놀아 내려온 양"""
    out, j = {}, GB + GBS
    for nm, e, up in (("그린 대로", 0.0, 0.0), ("0.3 mm 통통하고 축이 가까울 때", 0.3, GR + j), ("0.3 mm 홀쭉하고 축이 멀 때", -0.3, -0.6 - j)):
        a, b, w = sector_plan().buffer(e, 8), rack_plan().buffer(e, 8), []
        b = b.intersection(box(-50, YR1 - 4.0, 50, 60))
        for t in np.arange(-BMAX, BMAX + 0.01, step):
            A = put(a, t, O)
            shapely.prepare(A)
            hit = lambda u: A.intersects(affinity.translate(b, RS * t * DEG + u, up))      # noqa: E731,B023
            u0 = next((u for u in sorted(np.arange(-3.0, 3.01, 0.05), key=abs) if not hit(u)), None)
            if u0 is None:
                w.append(0.0)
                continue
            side = []
            for s in (1, -1):
                ok = u0
                while abs(ok - u0) < PIT and not hit(ok + s * 0.2):
                    ok += s * 0.2
                on = ok + s * 0.2
                for _ in range(10):
                    m = (ok + on) / 2
                    ok, on = (ok, m) if hit(m) else (m, on)
                side.append(abs(ok - u0))
            w.append(sum(side))
        out[nm] = (min(w), max(w))
    return out


JP = GB + GBS                                         # 받침점의 놀음
MESH = ((0.0, -GR - JP), (0.0, 0.0), (0.0, JP), (0.3, -GR - JP), (0.3, JP - 0.6), (-0.3, -GR - 0.6 - JP), (-0.3, 0.0), (-0.3, 0.6), (-0.3, 0.6 + JP))      # 통통한 양과 그때 랙이 받침점에서 멀어진 양의 끝(집과 랙이 다 통통하면 랙이 0.6 떠서 앉음)


@lru_cache(None)
def mesh_touch(n=61):
    """이가 닿는 자리 [(막대 각, 닿는 자리 (x, y), 랙을 미는 법선, 이가 랙 면을 위로 쓸면 1 아래로 쓸면 -1, 랙이 지붕까지 떠 있나)]. 부채꼴이 랙을 +x 로 밀 때(반대쪽은 거울). 오차와 놀음(MESH)마다,
    막대를 세워 두고 랙이 이에 닿을 때까지 옆으로 갈 거리가 가장 짧은 데를 찾음"""
    out, worst = [], 0.0
    r = np.concatenate([np.linspace(RS - 5.0, RS - RHT * math.sin(TAU * DEG), 40), RS + RHT * np.sin(np.linspace(-TAU * DEG + 0.02, math.pi / 2, 90))])
    w = np.array([tooth_half(q) for q in r])
    for e, dy in MESH:
        gap = []
        for b in np.linspace(-BMAX, BMAX, n):
            best = None
            for k in range(NT):
                a = b * DEG + (k - (NT - 1) / 2) * PITS / RS + w               # 이의 앞 옆면(곧장 아래에서 +x 쪽으로)
                x, y = r * np.sin(a), -r * np.cos(a)
                u, v = np.gradient(x), np.gradient(y)
                nx, ny = -v / np.hypot(u, v), u / np.hypot(u, v)
                nx, ny = (nx, ny) if nx.mean() > 0 else (-nx, -ny)
                x, y = x + e * nx, y + e * ny
                top = -RS + AR - dy + e
                c = RS * b * DEG + (k - (NT - 1) / 2 + 0.5) * PIT             # 이 앞의 랙 이의 가운데
                side = c - RHT - e
                ok = y <= top
                if not ok.any():
                    continue
                g = np.where(ok, side - x, 99.0)
                i = int(np.argmin(g))
                q = (float(g[i]), float(x[i]), float(y[i]), (1.0, 0.0))
                if y.min() < top < y.max():                                   # 랙 이의 모서리
                    o = np.argsort(y)
                    X_, j = float(np.interp(top, y[o], x[o])), int(np.argmin(np.abs(y - top)))
                    if side - X_ <= q[0] + 1e-9:
                        q = (float(side - X_), X_, top, (float(nx[j]), float(ny[j])))
                if best is None or q[0] < best[0]:
                    best = q
            g, x, y, n_ = best
            gap.append(g)
            up = np.array([-n_[1], n_[0]])
            slip = float(np.array([-y - RS, x]) @ up)
            out.append((float(b), (x, y), n_, 1 if slip > 0 else -1, dy < -GR))
        worst = max(worst, float(np.ptp(gap)))
    return out, worst


def moved(n=720):
    """한 바퀴의 값들: (막대 각, 랙, 추 높이, 핀 거리)의 폭과 왼쪽으로 가는 동안 원판이 도는 각"""
    S = [state(360.0 * i / n) for i in range(n)]
    f = lambda k: (min(s[k] for s in S), max(s[k] for s in S))              # noqa: E731
    h = [lift(360.0 * i / n) for i in range(n)]
    b = np.array([s["b"] for s in S])
    return dict(b=f("b"), X=f("X"), d=f("d"), h=(min(h), max(h)), go=float((b.argmax() - b.argmin()) % n) * 360.0 / n, wrap=tuple(w / DEG for w in f("wrap")))


# ═════════════════ 줄과 추 ═════════════════
GRAV, RHO = 9.81, 1.24e-6


def cup_mass():
    return cup_tie()[1] * 1e-3                                              # kg


def tension(mu, rs, w, T2):
    """추 쪽 당김 T2 N 일 때 막대 쪽 당김 (추가 내려갈 때, 올라갈 때) N. 도르래가 꼬치 둘레에서 비비는 것까지. w: 감긴 각(라디안)"""
    rj, r, g = K.TURN_D / 2 + 0.3, RG + rs / 2, mass_g("도르래") * 1e-3 * GRAV
    out = []
    for s in (-1, 1):
        T = T2
        for _ in range(40):
            R = math.hypot(T * math.sin(w), T2 - T * math.cos(w)) + g       # 두 가닥과 제 무게가 꼬치를 누르는 힘
            T = max(T2 + s * mu * rj / r * R, 0.0)
        out.append(T)
    return out


@lru_cache(None)
def mass_g(name):
    m = {"도르래": pulley_local, "막대": bar_local, "랙": rack_local, "원판": wheel_local}[name]()
    return m.volume() * RHO * 1e3


def rope_len(ph, d0, dx, dy, rc):
    """원판 각 ph(라디안, 배열)에서 막대의 줄 매는 자리부터 도르래 오른쪽까지의 줄 길이. d0 축 사이의 오차, dx·dy 도르래 자리의 오차, rc 줄이 감기는 반지름"""
    b = np.arctan2(-RC * np.cos(ph), DO + d0 + RC * np.sin(ph))
    vx, vy = O[0] - LT * np.sin(b) - P[0] - dx, O[1] + LT * np.cos(b) - P[1] - dy
    d = np.hypot(vx, vy)
    w = np.arctan2(vy, vx) % (2 * math.pi) - np.arccos(rc / d)
    return np.sqrt(d * d - rc * rc) + rc * w


ROPE_ERR = [(0.0, 0.0, 0.0, 0.0), *((a, b, c, d) for a in (-0.3, 0.3) for b in (-0.3, 0.3) for c in (-0.3, 0.3) for d in (-0.3, 0.3))]      # 축 사이, 도르래 자리 가로와 세로, 홈 바닥 반지름의 오차


def rope_rows():
    """줄이 늘 팽팽한가: {마찰: 추가 내려갈 때 막대 쪽 당김 / 추 무게의 가장 작은 값}, 1초 두 바퀴에서 {마찰: 막대 쪽 당김 N 의 가장 작은 값}(자세를 반씩 촘촘히 한 값 셋, 치수가 0.3 mm 씩 어긋난 끝까지), 추의 내려가는 빠르기의 변화 m/s2"""
    W = cup_mass() * GRAV
    slow = {m: min(tension(m, r, state(p, rs=r)["wrap"], W)[0] / W for p in range(0, 360, 10) for r in STRINGS) for m in X.MUS}
    fast, acc = {m: [] for m in X.MUS}, []
    for n in (360, 720, 1440):
        h = 2 * math.pi / n
        best, ac = {m: 9.0 for m in X.MUS}, 0.0
        for r in STRINGS:
            for d0, dx, dy, dr in ROPE_ERR:
                y = rope_len(np.arange(n) * h, d0, dx, dy, RG + dr + r / 2)
                a = -(np.roll(y, -1) - 2 * y + np.roll(y, 1)) / h ** 2 * (4 * math.pi) ** 2 * 1e-3      # 내려가는 쪽
                ac = max(ac, float(a.max()))
                Ip = 0.5 * mass_g("도르래") * 1e-3 * (RPF / (RG + dr + r / 2)) ** 2
                for i in np.argsort(-a)[:4]:
                    for m in X.MUS:
                        T2 = cup_mass() * (GRAV - a[i])
                        best[m] = min(best[m], tension(m, r + 2 * min(dr, 0.0), 1.9, max(T2, 0.0))[0] - Ip * a[i] if T2 > 0 else T2)
        acc.append(ac)
        for m in X.MUS:
            fast[m].append(best[m])
    return slow, fast, acc


def rope_squeeze():
    """손가락이 줄과 추나 덮개 사이에 들었을 때 줄이 누르는 힘: 줄은 추 무게로만 당겨지므로 두 가닥이 다 눌러도 이만큼. 마찰 0.77 로 도르래가 버티는 것까지"""
    W = cup_mass() * GRAV
    return 2 * max(tension(0.77, r, state(p, rs=r)["wrap"], W)[1] for p in range(0, 360, 10) for r in STRINGS)


def drop_hit():
    """줄이 끊겨 추가 가장 높은 데서 떨어져 손가락을 칠 때의 힘 N(손가락 4 mm 눌릴 때 31.8 N 인 굳기로), 떨어지는 높이"""
    h = lift(PHL) + YC0 - YR1
    E = cup_mass() * GRAV * h * 1e-3
    x = (3 * E * 1e3 / (4.0 * X.PINCH_LIM)) ** (1 / 3)
    return X.PINCH_LIM * x * x, h


# ═════════════════ 손 힘과 잠김 ═════════════════
ZHB = (ZW0 + SK_BACK + SK_HUB) / 2                    # 원판 구멍이 꼬치를 미는 가운데 높이
R_HUB = K.TURN_D / 2 + 0.3
ZPIN = ZR + ZC0                                       # 핀이 홈의 벽을 미는 가장 앞 높이


def rack_contacts(x):
    """랙이 x 에 있을 때 집과 닿을 수 있는 자리(바닥, 지붕, 앞판, 받침판)와 끝에 걸린 짐"""
    pts = []
    for z in (ZR, ZF):
        pts += [((x + u, YR0, z), (0.0, 1.0, 0.0), 0.0) for u in (-XR, 0.0, XR)]
        pts += [((u, YR1, z), (0.0, -1.0, 0.0), GR) for u in (-XT, XT, x - XR, x + XR) if XT - 0.01 <= abs(u) <= abs(x) + XR and x - XR - 0.01 <= u <= x + XR + 0.01]
        pts += [((x + u, y, z), (0.0, 0.0, 1.0 if z == ZR else -1.0), 0.5) for u in (-XR, XR) for y in (YR0, YR1)]
    return X.Contacts(pts, load=((-1.0, 0.0, 0.0), (x + XR, (YR0 + YR1) / 2, ZF)), slide=(1.0, 0.0, 0.0))


@lru_cache(None)
def rack_push(mu, x):
    """랙이 x 에 있을 때 이가 옆으로 미는 힘 N 의 가장 큰 값(끝에 1 N 짐, 제 무게, 안내의 비빔, 이끼리 비비는 것까지). 이가 실제로 닿는 자리(mesh_touch)와 이의 앞뒤 끝에서"""
    C, w, worst = rack_contacts(x), mass_g("랙") * 1e-3 * GRAV, 0.0
    near = [q for q in mesh_touch()[0] if abs(RS * q[0] * DEG - x) < 1.0 and not (q[4] and q[2][1] + mu * q[3] * q[2][0] < 0)]      # 아래로 누르는 힘이면 랙이 떠 있을 수 없음
    key = lambda q: math.degrees(math.atan2(q[2][1], q[2][0])) + q[3] * math.degrees(math.atan(mu))      # noqa: E731
    for q in {min(near, key=key), max(near, key=key), min(near, key=lambda q: q[1][0]), max(near, key=lambda q: q[1][0])}:
        (a, b), s = q[2], q[3]
        f = (a - mu * s * b, b + mu * s * a, 0.0)
        for z in (ZR + 1.0, ZF - 1.0):
            v = C.need(mu, {"이": ((q[1][0], O[1] + q[1][1], z), tuple(c / f[0] for c in f))}, loads=[((-1.0, 0.0, 0.0), (x + XR, (YR0 + YR1) / 2, ZF)), ((0.0, -w, 0.0), (x, (YR0 + YR1) / 2, ZR + TB / 2))]) if f[0] > 0 else {"이": math.inf}
            worst = max(worst, v["이"])
    return worst


def bar_moment(phi, mu, dirn):
    """막대를 돌리는 데 드는 돌림힘 N mm(랙 끝의 1 N, 추, 막대 무게, 받침점의 비빔). 돕는 힘은 세지 않음. dirn: 원판이 도는 쪽(1 이면 위에서 볼 때 원본과 같은 시계 반대쪽)"""
    s, h = state(phi), 0.05
    db = (state(phi + h)["b"] - state(phi - h)["b"]) / (2 * h) * dirn
    dy = (lift(phi + h) - lift(phi - h)) / (2 * h * DEG) * dirn
    F = rack_push(mu, round(s["X"] / 5.0) * 5.0)
    T = tension(mu, 2.0, s["wrap"], cup_mass() * GRAV)
    M = F * RS
    if dy > 0:
        M += T[1] * dy / max(abs(db), 1e-6)
    w = mass_g("막대") * 1e-3 * GRAV
    if db * s["b"] < 0:                                                     # 기운 막대를 세우는 쪽
        M += w * 32.0 * abs(math.sin(s["b"] * DEG))
    P_ = M / s["d"]
    for _ in range(30):                                                     # 받침점의 비빔은 핀의 힘에 매임
        N = P_ + F + T[1] + w
        P_ = (M + mu * (N * (RB + GB + 0.3) + T[1] * (ZTIE - TB / 2) + F * TB / 2)) / s["d"]
    return P_ * s["d"], P_, db


def turn_state(phi, mu, dirn, H, slant, load=True):
    """테를 H N 으로 밀 때 (드는 돌림힘 - 손이 주는 돌림힘) N mm. 핀이 홈을 미는 자리의 비빔과 원판이 기울어 비비는 것까지 모두 같은 마찰"""
    M, P_, db = bar_moment(phi, mu, dirn) if load else (0.0, 0.0, 0.0)
    h = 0.05
    dd = abs(state(phi + h)["d"] - state(phi - h)["d"]) / (2 * h * DEG)
    c, t = math.cos(slant * DEG), math.sin(slant * DEG)
    need = M * abs(db) + mu * P_ * dd
    rub = mu * ((P_ + H * c + mass_g("원판") * 1e-3 * GRAV) * R_HUB + P_ * (ZPIN - ZHB) + H * c * (ZW1 - ZHB) + H * t * RW * 2)
    return need + rub - H * c * RW


def hand_need(phi, mu, dirn, slant, load=True):
    a, b = turn_state(phi, mu, dirn, 0.0, slant, load), turn_state(phi, mu, dirn, 1.0, slant, load)
    return a / (a - b) if a > b else math.inf


def need_table():
    """가장 나쁜 자세의 손 힘 N {마찰: {경우: 값}}"""
    return {mu: {f"{'곧게' if q == 0 else '15도 비스듬히'}": max(hand_need(p, mu, v, q) for p in range(0, 360, 5) for v in (1, -1)) for q in (0.0, 15.0)} for mu in (*X.MUS, X.LOCK_NEED)}


def lock_table():
    """잠기기 시작하는 마찰: 테를 짐 없이 손 힘만으로, 짐을 다 단 채, 랙을 이로 밀 때"""
    rim_ = {("곧게" if q == 0 else "15도 비스듬히"): min(math.cos(q * DEG) * RW / (math.cos(q * DEG) * (R_HUB + ZW1 - ZHB) + math.sin(q * DEG) * RW * 2), X.LOCK_NEED * 4) for q in (0.0, 15.0)}
    held = min(X.first_lock(lambda m: hand_need(p, m, v, 15.0) < 100.0, top=1.6, step=0.1) for p in range(0, 360, 20) for v in (1, -1))      # noqa: B023
    rk = min(X.first_lock(lambda m: rack_push(round(m, 4), x) < 100.0, top=1.6, step=0.1) for x in (-10.0, 0.0, 10.0))      # noqa: B023
    return rim_, held, rk


# ═════════════════ 응력 ═════════════════

def pin_loads():
    """추를 50 N 으로 당기고(줄이 막대의 위 끝을 당김) 다른 손이 원판의 테를 50 N 으로 버틸 때 [(핀 거리, 위 끝의 힘, 핀의 힘)]. 막대와 랙은 덮개 속이라 손이 안 닿음"""
    out = []
    for p in range(0, 360, 2):
        s, h = state(p), 0.05
        db = abs(state(p + h)["b"] - state(p - h)["b"]) / (2 * h)
        M = min(X.HOLD * LT, X.HOLD * RW / max(db, 1e-6))
        out.append((s["d"], M / LT, M / s["d"]))
    return out


def pin_fe():
    """핀의 유한 요소: 홈의 벽이 핀을 미는 힘이 홈의 앞 끝에 몰릴 때"""
    F = max(q[2] for q in pin_loads())
    prof = [*pin_prof()]
    bore = [(ZW0 - 1.0, BORE), (ZPA - 0.6, BORE), (ZPA + 1.0, 0.02), (ZPN, 0.02)]
    r = X.post_fe(prof, bore, ZD1, ZW0, lambda z: F * np.maximum(ZPIN - z, 0.0), {"핀의 뿌리": (ZD1 + 0.05, ZPA - 0.6)}, zone=[(0.0, 10.0, ZW0, ZD1)])
    return {k: (v["ok"], v["s"], v["lim"], v["text"]) for k, v in r.items()}, F


def bar_thick(x, y):
    """막대의 두께(평면 유한 요소용): 홈 둘레는 앞의 입술만"""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    q = shapely.distance(shapely.points(x, y), LineString([(0, SL0), (0, SL1)]))
    return np.where(q < CH, np.clip(TB - ZC0 - (CH - np.maximum(q, SLIT)), 0.5, TB), TB)


def bar_fe():
    """막대의 위 끝을 옆으로 당길 때(핀과 받침점이 버팀): 핀이 받침점에 가장 가까운 자세가 핀의 힘도 굽힘도 가장 큼"""
    L = pin_loads()
    d, F, R = max(L, key=lambda q: q[2])
    assert R * d >= 0.998 * max(q[1] * LT for q in L) and F * (LT - d) >= 0.995 * max(q[1] * (LT - q[0]) for q in L)
    g = arm_plan().difference(unary_union([slot(SLIT, b=SL2), circ(SLE, (0.0, SL2 - SLE + SLIT), 64)]).buffer(1.5).buffer(-1.5)).difference(circ(RB + GB)).intersection(box(-60.0, -24.0, 60.0, 200.0))
    r = X.plane_fe(g, [("edge", (-half_of(ET), ET), (F, 0.0), 3.0), ("edge", (CH + 1.0, d), (-R, 0.0), 2.5), ("bore", (0.0, 0.0), (R - F, 0.0), RB + GB)], [(box(-12.0, -24.0, 12.0, -18.0), True, True)], bar_thick)      # 부채꼴은 짐 자리의 어긋남만 받음
    return r["ok"], r["s"], r["lim"], r["text"]


@lru_cache(None)
def leg_pull():
    """덮개를 어느 가장자리에서든 앞으로 50 N 으로 당길 때(창에 손끝이나 막대기를 걸어서) 다리 하나가 받는 가장 큰 힘 N"""
    q = shapely.get_coordinates(cover_plan().convex_hull)
    return X.anchor_pull(cover_plan(), [*LEG, *LEGP], {"덮개": [(x, y, ZG1) for x, y in q[::4]]})["덮개"]


@lru_cache(None)
def cover_parts():
    """판 셈(checks_plate)에 줄 것: 덮개 앞판의 윤곽, 창(실제로 뽑는 둥글림 그대로), 두께(받침점의 턱과 속까지 찬 넓은 벽은 두꺼움), 받침(뒤에 받침판이 정말 있는 벽은 밀 때만 받침, 다리와 받침점 기둥은 앞뒤로 붙듦). 원판의 테가 드러난 데의 벽은 받침이 아님"""
    wall = cover_plan().difference(cover_room())
    wall = wall.buffer(-0.95, 16).buffer(0.95, 16).intersection(cover_plan().buffer(-0.02))
    q = wall.buffer(-1.8, 8).buffer(1.6, 8)
    big = unary_union([p for p in getattr(q, "geoms", [q]) if p.area > 12.0])
    q = wall.intersection(base_plan()).buffer(-0.3).buffer(0.25)
    seat = unary_union([p for p in getattr(q, "geoms", [q]) if p.area > 4.0])
    return cover_plan(), [cover_win(), *end_slits(False)], [(None, ZG1 - ZG0), (circ(RCO, O), ZG1 - ZH0), (big, ZG1 - ZS1)], [("얹힘", seat), *(("받침", Point(*c), 1.5) for c in (*LEG, *LEGP)), ("받침", circ(RB, O))]


def cover_fe():
    """손끝(지름 10)이 50 뉴턴으로 덮개 앞판의 살 어디를 누르든 겉면의 가장 큰 응력"""
    r = XP.worst_poke(*cover_parts())
    return r["ok"], r["s"], r["lim"], r["text"]


def stress_rows():
    d, out, H = K.SKEWER_D, [], X.HOLD
    T = max(tension(m, r, state(p, rs=r)["wrap"], H)[1] for m in X.MUS[:3] for r in STRINGS for p in range(0, 360, 10))      # 추를 50 뉴턴으로 붙들고 테를 돌릴 때 막대 쪽 줄(도르래의 비빔까지)
    nk = 2 * tooth_half(RS - NCK) * (RS - NCK)
    out.append(("부채꼴 이의 목(20 뉴턴, 랙이 걸렸을 때)", 20.0 * (NCK + RHT) / X.slab(TB, nk, X.SKIN, X.WALL), X.LIM_P))
    out.append(("랙 이의 뿌리(20 뉴턴)", 20.0 * (AR + DED) / X.slab(TB, 2 * RHT, X.SKIN, X.WALL), X.LIM_P))
    out.append((f"줄 매는 기둥의 뿌리(추를 50 뉴턴으로 붙들어 줄이 {T:.0f} 뉴턴)", X.post_stress(T * (ZTIE - TB), RPO, kt=X.shoulder_kt(2 * RPO + 3.2, 2 * RPO, 1.6)), X.LIM_X))
    out.append(("줄 매는 기둥의 목", X.post_stress(T * 1.2, RNK, kt=1.5), X.LIM_X))
    rail = HA0 + (HA2 - HA0) * (SL1 - HA1) / (ET - HA1) - CH
    out.append(("막대를 비틂(줄이 막대보다 앞에 있어서)", T * (ZTIE - TB / 2) / (2 * CH + rail) * (SL1 - SL0) / 2 / X.slab(rail, TB), X.LIM_P))
    P_ = max(q[2] for q in pin_loads())
    out.append(("받침점 기둥(앞뒤 끝이 물림)", X.post_stress(P_ * (ZH0 - ZS0) / 4, RB, kt=1.5), X.LIM_X))
    F = leg_pull()
    out.append((f"덮개의 다리(하나에 {F:.0f} 뉴턴)", X.hole_stress(0.0, RL, 0.0, K.FIT_D, F=F), X.LIM_X))
    out.append(("덮개의 오른쪽 다리", X.hole_stress(0.0, RLP, 0.0, K.FIT_D, F=F), X.LIM_X))
    out.append(("다리 빗장 꼬치", X.skewer(F / 2, 3.0, d, "외팔"), X.LIM_SK))
    ax = (H + T) * (ZG0 - ZS1) / 8 / (math.pi * d ** 3 / 32)                    # 도르래의 긴 통이 꼬치를 길이 전체로 누름
    out.append(("도르래 축 꼬치(추를 50 뉴턴으로 당김)", ax, X.LIM_SK))
    r = COIN[0] / 2
    out.append(("추 상자의 고리(당김)", H / (2 * 2.5 * (2 * 1.6)), X.LIM_P))
    out.append(("추 상자의 지붕", H * 2 * r / 4 / X.slab(CZL, CR, 0.0), X.LIM_P))
    e = H * 2 * RW / (RW * math.cos(42 * DEG) + RW)
    out.append(("받침판의 모서리(원판의 테를 앞으로)", e * (GW + 3.0) / X.slab(12.0, ZS1 - ZS0), X.LIM_P))
    out.append(("원판 축 꼬치", X.skewer(H, ZHB, d, "외팔") + H / (math.pi * (d / 2) ** 2), X.LIM_SK))
    return out


def pegs_pull():
    return X.anchor_pull(base_plan(), [K.hole(h) for h in H_B], {
        "원판의 테": [(*pol(RW, a, D), z) for a in range(140, 232, 10) for z in (ZW0, ZW1)],
        "덮개": [(x, y, ZG1) for x, y in shapely.get_coordinates(cover_plan().convex_hull)[::6]],
        "추": [(cup_at(p)[0], cup_at(p)[1], cup_z() + CZL) for p in range(0, 360, 30)]})


# ═════════════════ 틈, 빠짐, 조립 ═════════════════
def over(k):
    """모든 짝의 겹침. k: 나눈 몫"""
    st = {**statics(), "뒤판": board_solid(), "바닥판": floor_solid()}
    w = X.overlap(st, movers, range(k * 3, 360, 6))
    dz = lambda p, z: {n: (m.translate((0.0, 0.0, z)) if n in ("막대", "랙") else m) for n, m in movers(p).items()}      # noqa: E731
    return w, max(X.overlap(st, lambda p: dz(p, z), range(k * 15, 360, 30))[0] for z in (0.3, -0.45))      # noqa: B023


def room():
    """둘레로 0.3 mm 씩 통통하고 놀음이 나쁜 쪽일 때, 스치면 안 되는 짝의 남는 틈"""
    t, sl = K.TURN_ALLOW / 2, JP - 0.1                                      # 둥근 구멍은 시험 출력에서 지름이 0.15~0.2 작게 나옴
    swing = min(cover_room().exterior.distance(put(arm_plan(), a, O)) for a in np.linspace(-BMAX, BMAX, 31))
    return {"막대와 덮개의 벽(핀의 틈만큼 더 돌아도)": swing - 0.6 - sl if swing < 1.3 else 1.3 - 0.6 - sl, "부채꼴과 덮개": RI - RT - 0.6 - sl, "랙과 지붕": GR - 0.6, "랙의 끝과 덮개": XI - XR - RS * BMAX * DEG - 0.6 - sl - 0.4,
            "부채꼴 이끝과 랙의 골": DED - RHT - GR - JP, "랙 이끝과 부채꼴의 골": RS - RRT - AR - GR - JP, "핀과 홈": GP - 0.15, "핀과 홈의 위 끝": SL1 + CH - (DO + RC) - RP - 0.6 - t - sl, "핀과 홈의 아래 끝": DO - RC - RP - (SL0 - CH) - 0.6 - t - sl,
            "핀 코와 앞 틈의 끝": SL2 + SLIT - (DO + RC) - RN - 0.3 - t - sl, "핀 코와 앞 틈의 옆": SLIT - RN - 0.6 + 0.0, "원판의 테와 받침판": GW - 0.6 - t, "원판의 가운데와 받침판": GD - 0.6 - t, "도르래와 덮개의 벽": RKI - RPF - 0.6 - t, "받침점": GB - 0.1}


def keep_report():
    """앞으로 당길 때 처음 걸리는 데까지의 거리와 1 mm 갔을 때의 겹침"""
    st, mv, out = statics(), movers(60.0), {}
    fix = [st["받침판"], st["덮개"]]
    for k, m, o in (("원판", mv["원판"], [st["받침판"]]), ("막대", mv["막대"], [st["덮개"]]), ("랙", mv["랙"], [st["덮개"]]), ("도르래", mv["도르래"], [st["덮개"]]),
                    ("덮개", st["덮개"], [v for q, v in st.items() if "빗장" in q]), ("동전", mv["동전"], [mv["동전 빗장"]])):
        out[k] = X.first_stop(m, o), sum(X.hit(m.translate((0.0, 0.0, 1.5)), q) for q in o)
    out["다리 빗장"] = X.first_stop(unary([v for q, v in st.items() if "빗장" in q]), [st["받침판"]]), sum(X.hit(v.translate((0.0, 0.0, 3.5)), fix[0]) for q, v in st.items() if "빗장" in q)
    return out


PHI0 = 60.0                                           # 조립할 때와 그림의 자세(핀이 위쪽)


def wrong_fit():
    """랙이나 도르래를 틀리게 놓았을 때(한 칸 어긋남, 앞뒤 뒤집음) 부채꼴이나 받침판이나 덮개와 겹치는 부피의 가장 작은 값: 막대의 온 각에서 랙을 옆으로 3 mm, 위아래로 덮개 속에서 놀 수 있는 만큼, 앞뒤 틈만큼 옮겨 봐도 0 이 안 되면 덮개가 안 닫힘.
    바르게 놓았을 때 막대와 랙이 앞뒤 틈만큼 서로 반대로 가도 막에 안 닿는지(겹침의 가장 큰 값)"""
    good, turn = rack_local(), rack_local().rotate((0.0, 180.0, 0.0)).translate((0.0, 0.0, TB))
    cov, slack, out = statics()["덮개"], (ZR - ZS1) + (ZH0 - ZF), {}
    for nm, m, sh in (("오른쪽으로 한 칸", good, PIT), ("왼쪽으로 한 칸", good, -PIT), ("앞뒤로 뒤집음", turn, 0.0), ("뒤집고 한 칸", turn, PIT)):
        low = 99.0
        for b in np.linspace(-BMAX, BMAX, 7):
            bar = place(bar_local(), b, O, ZR)
            for u in np.arange(-3.0, 3.01, 0.5):
                for v in (-0.3, GR + 0.3):
                    for z in (-slack, slack):
                        r = m.translate((RS * b * DEG + sh + u, v, ZR + z))
                        low = min(low, X.hit(r, bar) + X.hit(r.translate((0.0, 0.0, -z)), cov))
        out[nm] = low
    c = pulley_local().rotate((180.0, 0.0, 0.0)).translate((*P, ZS1 + ZP1))
    out["도르래를 뒤집음"] = min(X.hit(c.translate((u, v, 0.0)), cov) for u in (-1.0, 0.0, 1.0) for v in (-1.0, 0.0, 1.0))
    fit = max(X.hit(movers(p)["랙"].translate((0.0, v, z)), movers(p)["막대"]) for p in range(0, 360, 10) for v in (0.0,) for z in (-slack, slack))
    return out, fit


def assembly_path():
    """조립 순서: 책상에서 받침판에 막대, 랙, 도르래, 덮개를 얹고 뒤에서 빗장을 끼워, 뒤판의 원판에 씌움. 줄은 휘므로 뺌"""
    st, mv = statics(), movers(PHI0)
    up, back = (0, 0, 1.0), (0, 0, -1.0)
    pins = [("왼 다리 빗장", (-1.0, 0, 0), 20.0), ("오른 다리 빗장", (1.0, 0, 0), 20.0), ("위 다리 빗장", (-1.0, 0, 0), 20.0), ("도르래 옆 빗장", (0, -1.0, 0), 27.0)]
    desk = X.assembly([st["받침판"]], [("막대", mv["막대"], up, 40.0), ("랙", mv["랙"], up, 40.0), ("도르래", mv["도르래"], up, 40.0), ("덮개", st["덮개"], up, 45.0)] + [(n, st[n], d, a, back, 20.0) for n, d, a in pins])
    unit = unary([st["받침판"], mv["막대"], mv["랙"], mv["도르래"], st["덮개"], *(st[n] for n, _, _ in pins)])
    wall = [board_solid(), st["원판 축 꼬치"], *(st[f"받침 꼬치 {h}"] for h in H_B)]
    hang = X.assembly(wall, [("원판", mv["원판"], up, 20.0), ("받침판 묶음", unit, up, 40.0), ("도르래 축 꼬치", st["도르래 축 꼬치"], up, 60.0)])
    cup = X.assembly([mv["추 상자"]], [("동전", mv["동전"], up, 40.0), ("동전 빗장", mv["동전 빗장"], (1.0, 0, 0), 40.0)])
    return desk + hang + cup


def window_gap():
    """손끝이 덮개 속으로 못 들어가는가: 지름 7.5 공(눌린 가는 손끝)이 앞판의 창과 줄이 나오는 틈으로 들어가 막대, 랙, 부채꼴에 닿는 데까지 남는 거리 mm 의 가장 작은 값과 자리"""
    r, best = 3.75, (99.0, "")
    st = statics()["덮개"].simplify(0.01)
    see = unary([mf.Manifold.batch_boolean([m for k, m in movers(p).items() if k in ("막대", "랙", "원판")], mf.OpType.Add) for p in (0.0, 157.6, 337.6)])
    pts = [(p.centroid.x + dx, p.centroid.y + dy) for p in (*getattr(cover_win(), "geoms", [cover_win()]), *end_slits()) for dx, dy in ((0, 0), (0, 4.0), (0, -4.0))]
    for x, y in pts:
        hi = ZG1 + 6.0
        while hi > ZF - 5.0 and X.hit(_ball(r - 0.3).translate((x, y, hi - 0.25)), st) <= 0.02:      # 앞에서부터 내려와 창에 걸려 멈추는 높이
            hi -= 0.25
        g = X.gap_of(_ball(r - 0.3).translate((x, y, hi)), see, 12.0)
        if g < best[0]:
            best = (g, f"{x:.0f}, {y:.0f}")
    return best


def _ball(r):
    return mf.Manifold.sphere(r, 24)


def rim_room():
    """드러난 테: 덮개와 받침판 밖으로 테가 가장 넓게 나온 폭, 드러난 각의 폭(3 mm 넘게 나온 데)"""
    solid = unary_union([base_plan(), cover_plan()])
    out = []
    for a in np.arange(120.0, 260.0, 0.5):
        ln = LineString([pol(RDR, a, D), pol(RW, a, D)]).difference(solid)
        out.append((a, ln.length))
    q = [a for a, w in out if w > 3.0]
    return max(w for _, w in out), min(q), max(q)


def tilt():
    """놀음만큼 기운 자세의 겹침: 원판은 테가 뒤판이나 받침판에 닿기 직전까지 열두 방향으로, 막대는 앞뒤 틈만큼. 막대가 앞으로 기울 때 줄 매는 기둥과 덮개 사이에 남는 틈"""
    st, bd = statics(), board_solid()
    lift_ = min(ZW0, ZS0 - ZW1) - 0.02
    th, zc = math.degrees(lift_ / RW), (ZW0 + ZW1) / 2
    w = wheel_local().translate((0.0, 0.0, -zc))
    a = max(X.hit(place(w.rotate((0, 0, -d)).rotate((0.0, th, 0.0)).rotate((0, 0, d)).translate((0.0, 0.0, zc)), 0.0, D), f) for d in range(0, 360, 30) for f in (st["받침판"], bd))
    slack = (ZR - ZS1) + (ZH0 - ZF)
    g = slack / (RCO + RT)                                                  # 부채꼴이 받침판에, 받침점의 턱이 막대 앞면에 닿을 때의 기울기
    return a, th, math.degrees(g), ZG0 - (ZS + ZHD) - g * (LT + RCO) - (ZH0 - ZF)


# ═════════════════ 보임 ═════════════════
EYE = X.model_eye((0.2, 1.7, 6.2), (0.0, 2.0, 0.0), (0.0, D[1], ZR + 5.0), SC)      # 원본 모델을 처음 볼 때의 눈 자리


def _on_bar(p, P_):
    b = state(p)["b"]
    c, d = math.cos(b * DEG), math.sin(b * DEG)
    return [(O[0] + x * c - y * d, O[1] + x * d + y * c, z) for x, y, z in P_]


ITEMS = {
    "원판의 핀": lambda p: [(D[0] + RC * math.cos(p * DEG) + r * math.cos(t), D[1] + RC * math.sin(p * DEG) + r * math.sin(t), ZPN + 0.05) for r in (0.0, 1.8) for t in np.arange(0, 6.28, 0.8 if r else 7)],
    "막대": lambda p: _on_bar(p, [(s * (CH + 1.6), r, ZF + 0.05) for s in (-1, 1) for r in np.arange(18.0, 68.0, 3.0)]),
    "부채꼴의 이": lambda p: _on_bar(p, [(r * math.sin(k * PITS / RS), -r * math.cos(k * PITS / RS), ZF + 0.05) for k in (-1, 0, 1) for r in (RS - 3.0, RS - 1.5, RS, RS + 1.2)]),
    "랙의 이": lambda p: [(state(p)["X"] + (k + 0.5) * PIT + u, YP + v, ZF + 0.05) for k in range(-2, 2) for u in (-1.2, 0.0, 1.2) for v in (-3.0, -0.5, 2.0)],
    "랙의 두 끝": lambda p: [(state(p)["X"] + s * (XR - u), YSL + v, ZF + 0.05) for s in (-1, 1) for u in (0.5, 2.0, 4.0) for v in (-1.8, 0.0, 1.8)],
    "추": lambda p: [(cup_at(p)[0] + u, cup_at(p)[1] + v, cup_z() + CZL + 0.05) for u in (-13.0, 0.0, 13.0) for v in (1.0, HC - 1.0)],
    "줄": lambda p: [(P[0] + RG + 1.0, y, ZS + 1.05) for y in np.linspace(cup_at(p)[1] + HC + CT + 1, P[1] - RKO - 1, 6)] + [((1 - t) * state(p)["T"][0] + t * state(p)["tan"][0], (1 - t) * state(p)["T"][1] + t * state(p)["tan"][1], ZS + 1.05) for t in np.linspace(0.15, 0.85, 6)],
}


def seen_all():
    return X.seen(ITEMS, lambda p: [*movers(p).values(), *statics().values()], range(0, 360, 10), EYE)


# ═════════════════ 부품과 꼬치 ═════════════════
PARTS = [
    dict(file="282-base.stl", label="받침판(추의 눈금이 새겨짐)", count=1, make=base_make, pose="눈금이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="282-wheel.stl", label="원판(핀이 한 몸)", count=1, make=wheel_make, pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="282-lever.stl", label="흔들막대(톱니 부채꼴이 한 몸)", count=1, make=bar_make, pose="홈이 넓은 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="282-rack.stl", label="랙(곧은 톱니 막대)", count=1, make=rack_make, pose="톱니 사이에 얇은 막이 있는 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="282-cover.stl", label="살창 덮개(랙의 눈금이 새겨짐)", count=1, make=cover_make, pose="창이 난 넓은 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="282-pulley.stl", label="도르래", count=1, make=pulley_make, pose="가는 홈 세 개가 있는 넓은 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="282-weight.stl", label="추 상자", count=1, make=cup_make, pose="동전 칸이 위로 열리게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_HUB, count=1, use="원판 축 꼬치", at=["K10"]),
    dict(len=SK_P, count=1, use="도르래 축 꼬치", at=["S14"]),
    dict(len=SK_L, count=3, use="다리 빗장(덮개의 다리를 받침판 뒤에서 가로질러 붙드는 꼬치)", at=["덮개 다리"]),
    dict(len=SK_LP, count=1, use="도르래 옆 빗장(오른쪽 다리 둘을 함께 꿰는 꼬치)", at=["덮개 오른쪽 다리"]),
    dict(len=SK_C, count=1, use="동전 빗장(동전이 안 쏟아지게 해요)", at=["추 상자"]),
]
RINGS = {2: 0, 4: 0}
ROPE_CUT = 40                                         # 자를 실의 길이 cm
BUY = [("면실(굵기 1~2 mm. 미끄러운 나일론 끈은 피해요)", f"{ROPE_CUT} cm 1줄"), ("100원 동전(추로 써요)", f"{COIN[2]}개")]

_n = {}
for _q in SKEWERS:
    _n[_q["len"]] = _n.get(_q["len"], 0) + _q["count"]
CUT_TXT = ", ".join(f"{a} mm {b}개" for a, b in sorted(_n.items()))
GO, BACK_, RACK_W, RACK_REAL, LIFT_W, TILT_W = 225, 135, 19, 17, 56, 22      # 학생 글의 숫자(검사에서 맞는지 봄)
GUIDE = dict(
    principle="동그랗게 도는 움직임 하나를 두 가지 움직임으로 바꾸는 장치예요. 원판의 핀이 막대의 긴 홈 속을 오르내리며 막대를 시소처럼 흔들어요. "
              "막대 아래에는 톱니 부채꼴(둥근 톱니바퀴의 한 조각)이 있어요. 부채꼴이 흔들리면 랙(곧은 톱니 막대)이 좌우로 움직여요. "
              "막대의 위 끝에는 줄이 매여 있어요. 줄은 도르래를 넘어 추를 끌어 올리고 내려요. "
              f"막대는 한쪽으로는 천천히, 반대쪽으로는 빨리 가요. 원판을 고르게 돌리면 추가 올라가는 데 {GO}도, 내려오는 데 {BACK_}도가 걸려요. 이렇게 돌아올 때 빠른 움직임을 빠른 되돌림이라고 해요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {ROPE_CUT} cm로 잘라요. 눈금을 색칠하면 더 잘 보여요.",
        f"뒤판에 {SK_AN} mm 꼬치 {len(H_B) + 1}개를 꽂아요. 자리는 {', '.join(H_B)}과 K10이에요. 모두 뒤판 뒤로 2 mm 나오게 해요. K10 꼬치에 원판을 끼워요. 핀이 앞을 보고 위쪽에 오게 해요.",
        "이제 책상에서 해요. 받침판을 눈금이 위로 보게 놓아요. 막대의 둥근 구멍을 받침판의 구멍에 맞춰 놓고 곧게 세워요. 랙은 얇은 막이 위로 보게 들고, 막이 없는 가운데 골을 부채꼴의 키 큰 가운데 이에 맞춰 내려놓아요. 랙이 막대와 같은 높이로 눕지 않으면 잘못 끼운 것이에요. 도르래는 가는 통 쪽을 아래로 해서 작은 구멍에 끼워요.",
        "막대 위 끝의 기둥에 가는 목이 있어요. 그 목에 실의 한 끝을 두 번 감고 풀리지 않게 묶어요. 실을 도르래의 홈 위로 넘겨 오른쪽 아래로 늘어뜨려요.",
        "살창 덮개(가는 창이 줄지어 난 덮개)를 위에서 덮어요. 가운데 기둥이 막대의 둥근 구멍을 지나 받침판에 들어가요. 다리 다섯 개도 받침판의 구멍에 끝까지 넣어요. 실은 도르래 아래의 열린 데로 나오게 해요.",
        f"덮개와 받침판을 함께 쥐고 뒤집어요. 다리마다 구멍이 있어요. 왼쪽 다리, 오른쪽 다리, 위쪽 다리에 {SK_L} mm 꼬치를 옆에서 끼워요. 도르래 옆의 다리 두 개에는 {SK_LP} mm 꼬치 하나를 함께 꿰어요.",
        f"묶음을 바로 들고 막대의 긴 홈에 원판의 핀이 들어가게 맞춰요. 받침판 뒤의 구멍을 꼬치들에 맞춰 뒤판에 닿을 때까지 밀어요. 그다음 덮개 앞의 둥근 구멍으로 {SK_P} mm 꼬치를 넣어요. 도르래를 지나 뒤판의 S14에 꽂아요. 이 꼬치도 뒤판 뒤로 2 mm 나오게 해요.",
        f"추 상자를 열린 쪽이 위로 오게 놓고, 동전 {COIN[2]}개를 한 줄로 겹쳐 넣어요. 상자 옆의 구멍에 {SK_C} mm 꼬치를 끼워 동전을 막아요. 원판을 돌려 막대를 오른쪽으로 끝까지 기울여요. 실의 끝을 상자 위의 구멍에 넣고, 상자의 밑면이 맨 아래 눈금에 오게 묶어요. 남는 실은 잘라요.",
        "왼쪽에 드러난 원판의 테를 손끝으로 밀어 천천히 돌려요. 테를 아래로 밀면 막대가 왼쪽으로 천천히 기울고 추가 올라가요. 계속 밀면 막대가 빨리 돌아오고 추가 내려와요. 랙의 끝과 추의 밑면이 눈금을 얼마나 지나가는지 봐요.",
    ],
    ask=["추가 올라가는 동안과 내려오는 동안 가운데 어느 쪽에서 원판을 더 많이 돌리나요? 왜 그럴까요?",
         "랙과 추는 같은 막대가 움직여요. 그런데 추가 더 많이 움직여요. 막대의 어느 길이가 달라서 그럴까요?"],
    simplify=[
        "막대와 톱니와 줄이 움직이는 데에 손가락이 끼면 아주 세게 눌려요. 그래서 모두 덮개 속에 넣고, 앞은 손가락이 안 들어가는 가는 창으로 만들었어요. 모델(책의 그림을 본뜬 3D 설계)에서는 앞이 트여 있어요.",
        "핀과 막대와 부채꼴을 모두 모델의 0.92배로 줄였어요. 모델과 같은 비율이라서 막대가 기우는 각과 빠른 되돌림은 그대로예요.",
        f"막대의 줄 매는 자리는 받침점(막대가 도는 가운데)에서 {LT:.0f} mm예요. 모델은 100 mm예요. 짧게 해야 원판을 빨리 돌려도 추가 줄을 늘 팽팽하게 당겨요. 그래서 추가 움직이는 거리가 모델의 74 mm에서 {LIFT_W} mm로 줄었어요.",
        f"부채꼴의 이는 모델의 7개에서 5개로 줄였어요. 이의 머리는 둥글게 하고, 부채꼴의 이 사이를 랙보다 0.5 mm 넓게 했어요. 랙이 안내 홈에서 뻑뻑하게 끼지 않게 하려는 것이에요. 그래서 랙이 가다가 1 mm쯤 빨라졌다 느려졌다 할 수 있어요.",
        "부채꼴의 가운데 이만 앞까지 두껍고, 랙의 가운데 골 양옆에는 얇은 막이 있어요. 랙을 한 칸 어긋나게 놓거나 뒤집으면 걸려서 덮개가 안 닫혀요. 모델에는 없는 것이에요.",
        f"랙은 셈으로는 {RACK_W} mm 움직여요. 모델은 21 mm예요. 톱니 사이에 틈이 있어서 방향을 바꿀 때 랙이 잠깐 쉬어요. 그래서 눈금으로 재면 {RACK_REAL} mm쯤이에요. 출력한 크기에 따라 1 mm쯤 더하거나 덜할 수 있어요.",
        "랙의 길이는 모델의 135 mm에서 88 mm로 줄였어요. 도르래는 오른쪽으로 15 mm, 위로 2 mm 옮겨 추와 덮개 사이를 넓혔어요. 장치 전체는 모델보다 10 mm 높아요.",
        "손잡이 대신 원판의 테를 밀어요. 막대와 덮개가 원판의 앞을 지나가서 손잡이를 세울 자리가 없어요.",
        "핀은 막대의 홈 속에 있고, 앞에서는 가는 틈으로 핀의 코만 보여요. 원판 뒤에 난 가는 구멍은 핀을 단단하게 하는 것이에요. 그대로 두면 돼요.",
    ],
    note="일곱 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)

# ═════════════════ 검사 ═════════════════
NIP = X.pinch_jobs("nip()", 6)
OVER = [f"over({i})" for i in range(2)]
JOBS = (*NIP, *OVER, "need_table()", "lock_table()", "rope_rows()", "rope_squeeze()", "drop_hit()", "mesh_play()", "moved()", "stress_rows()", "pegs_pull()", "room()", "keep_report()", "assembly_path()", "wrong_fit()", "window_gap()", "tilt()", "seen_all()", "pin_fe()", "bar_fe()", "cover_fe()")
SAME = [("need_table()", "lock_table()", "rope_rows()", "rope_squeeze()", "drop_hit()", "mesh_play()", "moved()"), ("stress_rows()", "pegs_pull()", "room()", "keep_report()", "assembly_path()", "wrong_fit()", "window_gap()", "tilt()")]


def check():
    rows = X.Rows()
    J, cpu = X.run_jobs(__file__, JOBS, groups=SAME)
    mv, hs = J["moved()"], (*H_B, "K10", "S14")
    xs, ys = max(abs(XB0), XB1, XPB), (YB0, YB1)
    top = P[1] + RKO
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침판과 덮개와 추가 모두 뒤판 안, 앞으로 60 mm 안", all(K.name_of(*K.hole(h)) == h for h in hs) and xs <= K.BOARD_X[1] and min(*ys, YR0 - TW, YC0) >= K.BASE_TOP and max(*ys, top) <= K.BOARD_Y[1] and max(ZG1, cup_z() + CZL) < 60.0,
             f"꼬치 {', '.join(hs)}. 추의 밑면은 바닥판에서 {YC0 - K.BASE_TOP:.0f} mm 위까지 내려옴. 맨 앞은 뒤판에서 덮개 {ZG1:.1f}, 추 {cup_z() + CZL:.1f} mm")
    st = mv["h"][1] - mv["h"][0]
    rk = mv["X"][1] - mv["X"][0]
    rows.add("움직임이 원본과 같음: 막대가 기우는 각 0.1도, 빠른 되돌림의 각 1.5도 안, 랙은 원본의 0.92배", abs(mv["b"][1] - ORG["beta"]) < 0.1 and abs(mv["b"][0] + ORG["beta"]) < 0.1 and abs(mv["go"] - ORG["go"]) < 1.5 and abs(rk - SM * ORG["X"]) < 0.2,
             f"막대 {mv['b'][0]:.2f}~{mv['b'][1]:.2f}도(원본 {ORG['beta']}), 천천히 가는 쪽 {mv['go']:.1f}도, 돌아오는 쪽 {360 - mv['go']:.1f}도(원본 {ORG['go']}), 랙 {rk:.2f} mm(원본 {ORG['X']}), 추 {st:.1f} mm(원본 {ORG['stroke']}, 줄 매는 팔을 짧게 함). 핀에서 받침점까지 {mv['d'][0]:.1f}~{mv['d'][1]:.1f} mm")
    ov = [J[j] for j in OVER]
    rows.add("겹침 없음: 한 바퀴 3도마다, 막대와 랙을 앞뒤로 틈 끝까지 밀어도", max(max(o[0][0], o[1]) for o in ov) <= X.TOL_V, f"{sum(o[0][2] for o in ov)}자세 가장 큰 겹침 {max(o[0][0] for o in ov):.4f}, 앞뒤로 민 자세 {max(o[1] for o in ov):.4f} 세제곱 mm")
    rm = J["room()"]
    rows.add("0.3 mm 씩 통통하게 뽑히고 놀음이 나쁜 쪽이어도 돎: 남는 틈이 0 보다 큼", min(rm.values()) > 0, ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    mp, ripple = J["mesh_play()"], mesh_touch()[1]
    lose = max(v[1] for v in mp.values())
    rows.add("톱니: 0.3 mm 통통하고 축이 가까워도 안 끼고, 홀쭉하고 멀어도 이가 안 건너뜀(헐거움이 이 간격의 반보다 작음)", min(v[0] for v in mp.values()) > 0.2 and lose < PIT / 2,
             "랙이 노는 폭 " + ", ".join(f"{k} {v[0]:.2f}~{v[1]:.2f}" for k, v in mp.items()) + f" mm(이 간격 {PIT:.2f}). 이가 바뀔 때 랙이 앞서거나 뒤처지는 양 {ripple:.2f} mm")
    slow, fast, acc = J["rope_rows()"]
    rows.add("줄이 늘 팽팽함: 굵기 1과 2 mm 실, 마찰 0.2~0.77, 치수가 0.3 mm 씩 어긋나도, 1초 두 바퀴까지 막대 쪽 당김이 0 보다 큼. 자세를 반씩 촘촘히 해도 값이 멈춤", min(slow.values()) > 0 and min(v[-1] for v in fast.values()) > 0 and abs(acc[-1] - acc[-2]) < 0.05,
             f"추 {1000 * cup_mass():.1f} g. 천천히 돌릴 때 추 무게의 " + ", ".join(f"마찰 {m:g} 에서 {v:.2f}" for m, v in slow.items()) + "배. 1초 두 바퀴 " + ", ".join(f"마찰 {m:g} 에서 {v[-1]:.4f}" for m, v in fast.items()) + f" 뉴턴. 추가 내려갈 때 빨라지는 정도 {acc[-1]:.2f}(떨어질 때 9.81) m/s2")
    r = nip().merge([J[j] for j in NIP])
    rows.pinch(r)
    wg = J["window_gap()"]
    rows.add("손끝이 덮개 속으로 안 들어감: 지름 7.5 로 눌린 가는 손끝을 창마다 넣어도 막대, 랙, 원판에 안 닿음", wg[0] > 0 and SLW + 0.6 < 7.5, f"남는 거리 {wg[0]:.1f} mm(가로와 높이 {wg[1]}). 창의 폭 {SLW:.1f} mm(0.3 mm 씩 홀쭉하게 뽑히면 {SLW + 0.6:.1f}). 랙의 이와 막대는 창에 손끝이 걸려 멈추는 데보다 뒤에 있음")
    dh, sq = J["drop_hit()"], J["rope_squeeze()"]
    rows.add(f"추와 줄에 다치지 않음: 줄이 끊겨 추가 가장 높은 데서 떨어져도, 줄이 손가락을 눌러도 {X.PINCH_LIM:.1f} 뉴턴 아래", max(dh[0], sq) < X.PINCH_LIM, f"떨어지는 높이 {dh[1]:.0f} mm 에서 {dh[0]:.1f} 뉴턴, 줄이 누르는 힘 {sq:.2f} 뉴턴")
    rr = rim_room()
    rows.add("손끝 자리: 드러난 테의 폭 10 mm 이상, 가운데에서 45도 넘게 드러남", rr[0] >= 10.0 and rr[2] - rr[1] >= 45.0, f"폭 {rr[0]:.1f} mm, {rr[1]:.0f}~{rr[2]:.0f}도. 움직이는 다른 것은 모두 덮개 벽 안에 있어 손끝에 안 닿음")
    rim_, held, rl = J["lock_table()"]
    rows.add(f"안 끼임: 잠기기 시작하는 마찰 계수 {X.LOCK_NEED:.3f} 이상(테를 비스듬히 밀 때, 랙과 추의 짐을 다 단 채, 랙이 안내 홈에서)", min(*rim_.values(), held, rl) >= X.LOCK_NEED, ", ".join(f"테를 {k} {v:.2f}" for k, v in rim_.items()) + f", 짐을 단 채 {held:.2f}, 랙 {rl:.2f}")
    nd = J["need_table()"]
    rows.add(f"손 힘: 랙 끝에 1 뉴턴 짐과 추를 달고 마찰 0.5 여도 {X.HAND_LIM} 뉴턴 아래, 15도 비스듬히 밀어도", max(nd[0.5].values()) <= X.HAND_LIM, ", ".join(f"마찰 {m:.2f} 에서 {max(v.values()):.2f}" for m, v in nd.items()) + " 뉴턴")
    rows.stress(J["stress_rows()"], note="테와 추와 덮개를 아무 데나 50 뉴턴으로 밀거나 당김. 랙은 덮개 속이고 두 끝에 닿는 멈춤이 없어 손의 힘이 이로 가지 않음(이에는 20 뉴턴을 얹어 봄). 추를 50 뉴턴으로 붙들고 테를 50 뉴턴으로 밀 때가 막대와 핀에 가장 셈")
    pf = J["pin_fe()"]
    fe = {**{f"{k}(한계 9.1)": v for k, v in pf[0].items()}, "막대(한계 13.6)": J["bar_fe()"], "덮개 앞판(한계 13.6, 손끝이 50 뉴턴으로 누름)": J["cover_fe()"]}
    rows.add("부러지지 않음(유한 요소): 핀과 막대와 덮개, 고른 재료와 속을 무르게 본 것 가운데 나쁜 쪽이 한계 아래이고 칸을 줄여도 값이 멈춤", all(v[0] for v in fe.values()), f"추를 50 뉴턴으로 당기고 테를 붙들 때 핀이 받는 힘 {pf[1]:.0f} 뉴턴까지. " + "; ".join(f"{k} {v[3]}" for k, v in fe.items()))
    rows.pegs(J["pegs_pull()"], len(H_B))
    kp = J["keep_report()"]
    rows.add("당겨도 안 빠짐: 1 mm 안에서 닿고 0.3 세제곱 mm 넘게 걸림", all(a[0] < 1.0 and a[1] > 0.3 and b > 0.3 for a, b in kp.values()), ", ".join(f"{k} {a[0]:.2f} mm 에서 {a[1]:.1f}" for k, (a, b) in kp.items()))
    tl = J["tilt()"]
    rows.add("틈만큼 기울어도 안 걸림: 원판은 테가 뒤판이나 받침판에 닿을 때까지, 막대는 앞뒤 틈 끝까지", tl[0] <= X.TOL_V and tl[3] > 0, f"원판 {tl[1]:.2f}도에서 겹침 {tl[0]:.4f} 세제곱 mm, 막대 {tl[2]:.2f}도에서 줄 매는 기둥과 덮개 사이 {tl[3]:.2f} mm 남음")
    asm = J["assembly_path()"]
    rows.add("조립 글의 차례대로 끼울 수 있음(길에서 겹침 없음)", max(v for _, v in asm) <= X.TOL_V, ", ".join(f"{k} {v:.3f}" for k, v in asm))
    wf, fit = J["wrong_fit()"]
    rows.add("랙이나 도르래를 틀리게 끼우면 덮개가 안 닫힘: 놀 수 있는 만큼 옮겨 봐도 0.3 세제곱 mm 넘게 걸리고, 바르게 끼우면 앞뒤로 쏠려도 안 걸림", min(wf.values()) > 0.3 and fit <= X.TOL_V, ", ".join(f"{k} {v:.1f}" for k, v in wf.items()) + f" 세제곱 mm 걸림, 바르게 끼웠을 때 {fit:.4f}")
    X.seen_row(rows, J["seen_all()"])
    draw_ = mp["그린 대로"]
    rows.add("학생 글의 숫자가 셈과 맞음", abs(mv["go"] - GO) < 1 and abs(360 - mv["go"] - BACK_) < 1 and abs(rk - RACK_W) < 0.6 and abs(rk - np.mean(draw_) - RACK_REAL) < 1.0 and rk - lose > RACK_REAL - 1.6 and abs(st - LIFT_W) < 0.6 and abs(BMAX - TILT_W) < 0.6 and ripple < 1.2,
             f"천천히 {mv['go']:.0f}도, 빨리 {360 - mv['go']:.0f}도, 랙 {rk:.1f} mm(틈을 빼면 {rk - np.mean(draw_):.1f}, 가장 헐거울 때 {rk - lose:.1f}), 추 {st:.1f} mm")
    X.print_rows(rows, PARTS)
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "원판": ("#fcd34d", "#a16207"), "원판의 테": ("#fbbf24", "#a16207"), "핀": ("#f97316", "#9a3412"), "막대": ("#93c5fd", "#1e40af"), "랙": ("#86efac", "#15803d"),
       "덮개": ("#dbeafe", "#64748b"), "도르래": ("#c4b5fd", "#6d28d9"), "추 상자": ("#fca5a5", "#b91c1c"), "줄": ("#111827", "#111827")}


@lru_cache(None)
def flat_of(k):
    m = {"막대": bar_local, "덮개": cover_asm, "도르래": pulley_local, "추 상자": cup_local}[k]()
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


def cover_face():
    """앞에서 본 덮개: 창이 뚫린 앞판"""
    return cover_plan().difference(unary_union([cover_win(), *end_slits()]))


def rope_flat(phi, w=0.8):
    s = state(phi)
    x, y = cup_at(phi)
    a = [(P[0] + s["rc"] * math.cos(t), P[1] + s["rc"] * math.sin(t)) for t in np.linspace(math.atan2(s["tan"][1] - P[1], s["tan"][0] - P[0]), 0.0, 24)]
    return LineString([s["T"], *a, (x, y + HC + CT - 2.0)]).buffer(w)


def marks_flat(seg, w=0.45):
    return unary_union([LineString(q).buffer(w) for q in seg])


def paint_front(f, phi, op=1.0, cover=True, inside=True):
    s = state(phi)
    f.path(put(circ(RW, n=96), 0, D), *COL["원판의 테"], 0.9, op)
    f.path(base_plan(), *COL["받침판"], 0.9, op)
    f.path(marks_flat(lift_marks()), "#b45309", "none", 0, op)
    f.path(circ(RDR, D, 96), *COL["원판"], 0.9, op)
    pin = pol(RC, phi, D)
    if inside:
        f.path(affinity.translate(rack_plan(), s["X"], 0.0), *COL["랙"], 0.9, op)
        f.path(circ(RP, pin), *COL["핀"], 0.9, op)
        f.path(put(flat_of("막대"), s["b"], O), *COL["막대"], 1.0, op)
        f.path(circ(RN, pin), *COL["핀"], 0.7, op)
        f.path(circ(RB, O), *COL["덮개"], 0.8, op)
        f.path(affinity.translate(flat_of("도르래"), *P), *COL["도르래"], 0.9, op)
    f.path(rope_flat(phi), *COL["줄"], 0, op)
    if inside:
        f.path(circ(RPO, s["T"]), *COL["막대"], 0.8, op)
    if cover:
        f.path(cover_face(), *COL["덮개"], 0.8, 0.80 * op)
        f.path(marks_flat(rack_marks()), "#15803d", "none", 0, op)
        f.path(circ(SKR, P), *SKC, 0.8, op)
    f.path(affinity.translate(flat_of("추 상자"), *cup_at(phi)), *COL["추 상자"], 0.9, op)


def turn_graph(f, x0, y0, w, h, curves, ylab):
    """원판을 돌린 각(0~360도)에 따른 꺾은선 그래프. curves: [(이름, 색, [(각, 값), ...])]"""
    vals = [v for _, _, p in curves for _, v in p]
    pad = 0.08 * (max(vals) - min(vals))
    lo, hi = min(vals) - pad, max(vals) + pad
    fx = lambda a: x0 + a / 360.0 * w                                       # noqa: E731
    fy = lambda v: y0 + h - (v - lo) / (hi - lo) * h                        # noqa: E731
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#cbd5e1"/>')
    for a in (0, 90, 180, 270, 360):
        f.raw(f'<line x1="{fx(a):.1f}" y1="{y0}" x2="{fx(a):.1f}" y2="{y0 + h}" stroke="#e2e8f0"/>')
        f.text(fx(a), y0 + h + 14, str(a), "n", "middle", px=True)
    f.raw(f'<line x1="{fx(GO):.1f}" y1="{y0}" x2="{fx(GO):.1f}" y2="{y0 + h}" stroke="#f97316" stroke-dasharray="5 4"/>')
    f.text(fx(GO / 2), y0 + h - 6, f"천천히 {GO}도", "s", "middle", px=True)
    f.text(fx(GO + BACK_ / 2), y0 + h - 6, f"빨리 {BACK_}도", "s", "middle", px=True)
    for i, (nm, c, p) in enumerate(curves):
        f.raw(f'<polyline fill="none" stroke="{c}" stroke-width="2.2" points="{" ".join(f"{fx(a):.1f},{fy(v):.1f}" for a, v in p)}"/>')
        yy = y0 + h + 50 + 16 * i
        f.raw(f'<line x1="{x0}" y1="{yy - 4}" x2="{x0 + 18}" y2="{yy - 4}" stroke="{c}" stroke-width="3"/>')
        f.text(x0 + 24, yy, nm, "s", "start", px=True)
        f.text(x0 - 6, fy(max(v for _, v in p)) + 4, f"{max(v for _, v in p):.0f}", "n", "end", px=True)
    f.text(x0 - 6, fy(0.0) + 4, "0", "n", "end", px=True)
    f.text(x0, y0 - 8, ylab, "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 31, "막대가 오른쪽 끝일 때부터 원판을 돌린 각(도)", "s", "middle", px=True)


def cut_at(m, x):
    """가로 자리 x 를 지나는 세로 단면(가로 앞뒤, 세로 높이)"""
    return K.D.man_slice(m.translate((-x, 0.0, 0.0)).rotate((0.0, 90.0, 0.0)), 0.0)


class _Clip:
    """그림 도구에 그리기 앞서 네모로 자름"""

    def __init__(self, f, b):
        self.f, self.b = f, b

    def path(self, g, *a):
        g = g.intersection(self.b)
        if not g.is_empty:
            self.f.path(g, *a)


def side_cut(f, phi, x):
    st, mv = statics(), movers(phi)
    for k, m in [("받침판", st["받침판"]), ("원판", mv["원판"]), ("막대", mv["막대"]), ("랙", mv["랙"]), ("덮개", st["덮개"]), (None, st["원판 축 꼬치"])]:
        g = cut_at(m, x)
        if not g.is_empty:
            f.path(g, *(COL[k] if k else SKC), 0.9, 1.0)


def draw_assembly():
    f = K.Fig(1400, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 왼쪽에 드러난 원판의 테를 밀어서 돌려요. 랙은 좌우로, 추는 위아래로 움직여요", "s", "start", px=True)
    f.at(420, 590, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    p = 60.0
    s = state(p)
    paint_front(f, p)
    f.arc_arrow(D[0], D[1], RW + 4, 172, 222)
    f.label(D[0] - 42, D[1] - 14, -94, 128, "원판의 테(여기를 밀어요)", "middle")
    f.label(*pol(RC, p, D), 28, 168, "핀", "middle")
    f.label(*pol(46.0, 90 + s["b"], O), -34, 168, "흔들막대(살창 속)", "middle")
    f.label(O[0] - 8, YP + 1, -72, 14, "톱니 부채꼴", "middle")
    f.label(s["X"] + XR - 3, YSL, 60, 14, "랙의 끝과 눈금", "middle")
    f.label(P[0], P[1] + 8, 96, 169, "도르래", "middle")
    f.label(cup_at(p)[0] + 6, cup_at(p)[1] + 4, 100, cup_at(p)[1] - 14, "추", "middle")
    f.text(860, 86, "막대 가운데의 세로 단면(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(900, 156 * 4.4 + 100, 4.4)
    f.path(box(-K.BOARD_T, 22, 0, 156), "#e8d3b0", "#9a7b4f", 1.0)
    side_cut(_Clip(f, box(-10, 22, 46, 156)), 90.0, 0.0)
    f.label(20.0, D[1] + RC, 58, 138, "핀이 홈 속을 오르내려요", "start")
    f.label(20.0, O[1] + 16, 58, 84, "막대", "start")
    f.label(20.0, O[1], 58, 66, "받침점 기둥", "start")
    f.label(20.0, YR0 + 5, 58, 34, "랙", "start")
    f.label(38.0, D[1] + 13, 58, 108, "살창 덮개", "start")
    f.label(5.0, D[1] + 38, 58, 154, "원판", "start")
    a = [i * 3.0 for i in range(121)]
    X0_, H0 = state(PHR)["X"], lift(PHR)
    turn_graph(f, 960, 735, 380, 150, [("추가 올라간 높이(mm)", "#b91c1c", [(q, lift(PHR + q) - H0) for q in a]), ("랙이 간 거리(mm)", "#15803d", [(q, state(PHR + q)["X"] - X0_) for q in a])], "한 바퀴 동안 추와 랙의 움직임")
    for i, (q, cap, sub) in enumerate(((PHR, "막대가 오른쪽 끝", "추가 가장 낮아요"), (90.0, "핀이 위", "천천히 왼쪽으로 가요"), (PHL, "막대가 왼쪽 끝", "추가 가장 높아요"), (270.0, "핀이 아래", "빨리 돌아와요"))):
        x = 30 + i * 220
        f.raw(f'<rect x="{x}" y="700" width="205" height="160" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.at(x + 97, 700 + 152, 0.86)
        paint_front(f, float(q), cover=False)
        f.text(x + 102, 880, cap, "s", "middle", px=True)
        f.text(x + 102, 898, sub, "s", "middle", px=True)
    K.notes(f, 960, ["● 작은 그림 네 개는 덮개를 떼고 그렸어요. ● 원판을 고르게 돌려도 추는 천천히 올라가고 빨리 내려와요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 1060)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, S, cx, cy, title, lines, zs):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in zs:
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4 / S * 2, hw, -hh - 4 / S * 2, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 46 + 15 * i, tx, "s", "middle", px=True)
    show(base_make(), 1.75, 220, 250, "받침판", [f"세로 {YB1 - YB0:.0f}, 두께 {ZS1:.1f}", "눈금은 바닥에 닿는 앞면에 있어요"], (6.0,))
    show(cover_make(), 1.75, 650, 250, "살창 덮개", [f"높이 {ZG1 - ZT0:.1f}, 창의 폭 {SLW:.1f}(손가락이 안 들어가요)"], (3.0, 15.0))
    show(wheel_make(), 2.0, 1030, 250, "원판(핀이 한 몸)", [f"높이 {ZPN - ZW0:.0f}, 핀의 지름 {2 * RP:.0f}", f"핀이 도는 반지름 {RC:.1f}"], (10.0, 14.0))
    show(bar_make(), 2.2, 160, 700, "흔들막대(부채꼴이 한 몸)", [f"두께 {TB:.1f}, 받침점에서 줄까지 {LT:.0f}"], (2.0, TB - 1.0))
    show(rack_make(), 2.6, 480, 700, "랙", [f"두께 {TB:.1f}, 이 사이 {PIT:.1f}"], (3.0,))
    show(pulley_make(), 4.0, 760, 700, "도르래", [f"높이 {ZP1 - ZPH:.1f}, 줄이 감기는 데 지름 {2 * RG:.1f}"], (5.0,))
    show(cup_make(), 4.0, 970, 700, "추 상자", [f"높이 {CZL:.1f}, 동전 {COIN[2]}개가 들어가요"], (CPC + 2.0,))
    g.text(1230, 460, "가운데의 세로 단면(왼쪽 뒤, 오른쪽 앞)", "t", "middle", px=True)
    g.at(1170, 480 + 156 * 2.9, 2.9)
    side_cut(_Clip(g, box(-5, 26, 46, 156)), 90.0, 0.0)
    K.notes(g, 1000, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + f".   따로 준비: 면실 {ROPE_CUT} cm, 100원 동전 {COIN[2]}개"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, s, q = GUIDE["steps"], state(PHI0), state(90.0)
    base = [base_plan(), marks_flat(lift_marks())]
    desk = [box(-116.0, 3.0, 116.0, 173.0)]                                 # 책상에서 하는 단계는 뒤판을 가림
    on = [(-84.0, 112.0, "책상에 놓고 해요")]
    bar = lambda t: put(flat_of("막대"), t["b"], O)                         # noqa: E731
    pul, rack = affinity.translate(flat_of("도르래"), *P), lambda t: affinity.translate(rack_plan(), t["X"], 0.0)      # noqa: E731
    whl = [circ(RW, D, 96), circ(RDR, D, 96), circ(RP, pol(RC, PHI0, D))]
    end = (P[0] + q["rc"], 60.0)
    arc = [(P[0] + q["rc"] * math.cos(t), P[1] + q["rc"] * math.sin(t)) for t in np.linspace(math.atan2(q["tan"][1] - P[1], q["tan"][0] - P[0]), 0.0, 16)]
    rope = LineString([q["T"], *arc, end]).buffer(1.0)
    flip = lambda g: affinity.scale(g, -1.0, 1.0, origin=(0, 0))            # noqa: E731
    bars = [box(x - SK_L / 2, y - SKR, x + SK_L / 2, y + SKR) for x, y in LEG] + [box(LEGP[0][0] - SKR, YLP - SK_LP / 2, LEGP[0][0] + SKR, YLP + SK_LP / 2)]
    cup = affinity.translate(flat_of("추 상자"), *cup_at(PHR))
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], sk=[*H_B, "K10"], new=whl, stack=[("뒤판", K.BOARD_T, "board"), ("꼬치가 나온 데", SK_AN + SK_BACK, "gap")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], old=desk + base, new=[rack(q), bar(q), pul], text=on),
        dict(cap=T[3], old=desk + base + [rack(q), bar(q), pul], new=[rope], text=on),
        dict(cap=T[4], old=desk + base + [rope], new=[cover_face()], text=on),
        dict(cap=T[5], old=[*desk, flip(base_plan()), *(flip(circ(RL, c)) for c in LEG), *(flip(circ(RLP, c)) for c in LEGP)], new=[flip(b) for b in bars], text=[(84.0, 112.0, "뒤집어 놓고"), (84.0, 102.0, "뒤에서 본 모습")]),
        dict(cap=T[6], old=whl[:1], new=[base_plan(), cover_face()], sk=["S14"]),
        dict(cap=T[7], old=whl[:1] + base + [cover_face(), rope_flat(PHR)], new=[cup]),
        dict(cap=T[8], old=whl[:1] + base + [cover_face(), rope_flat(PHI0), affinity.translate(flat_of("추 상자"), *cup_at(PHI0))], spin=[(*D, RW - 5.0, 175, 222)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 16), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 따로 적지 않은 것은 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(PHI0)
    pr = lambda f_, m: dict(kind="print", file=f"282-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    s = state(PHI0)
    arc = [(P[0] + s["rc"] * math.cos(t), P[1] + s["rc"] * math.sin(t)) for t in np.linspace(math.atan2(s["tan"][1] - P[1], s["tan"][0] - P[0]), 0.0, 9)]
    rope = unary([mv["줄 윗가닥"], mv["줄 아랫가닥"], *(rope_solid(a, b, 1.0) for a, b in zip(arc, arc[1:]))])
    return dict(turn=0, view=dict(az=-24, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[*(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B), sk(SK_HUB, "K10", st["원판 축 꼬치"]), pr("wheel", mv["원판"])]),
        dict(text=T[2], add=[pr("base", st["받침판"]), pr("lever", mv["막대"]), pr("rack", mv["랙"]), pr("pulley", mv["도르래"])]),
        dict(text=T[3], add=[dict(kind="buy", label=f"면실 {ROPE_CUT} cm", solid=rope)]),
        dict(text=T[4], add=[pr("cover", st["덮개"])]),
        dict(text=T[5], add=[*(sk(SK_L, "덮개 다리", st[f"{n} 다리 빗장"]) for n in ("왼", "오른", "위")), sk(SK_LP, "덮개 오른쪽 다리", st["도르래 옆 빗장"])]),
        dict(text=T[6], add=[sk(SK_P, "S14", st["도르래 축 꼬치"])]),
        dict(text=T[7], add=[pr("weight", mv["추 상자"]), dict(kind="buy", label=f"100원 동전 {COIN[2]}개", solid=mv["동전"]), sk(SK_C, "추 상자", mv["동전 빗장"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
