"""268 크랭크와 흔들막대: 원판을 돌리면 핀이 막대의 한쪽 끝을 원으로 끌고 다님. 막대는 받침 도르래 위에 얹혀 미끄러지며 기울어, 먼 끝이 찌그러진 고리를 그림(원본 models/m268.ts, 설계표 docs/mm507-sheets/268.md)
핵심 생각: 막대가 도르래에 닿는 곳 둘레에는 손가락이 못 들어가야 함(지렛목 가까이라 아주 세게 눌림). 그래서 도르래를 막대의 상자 속에 넣고 앞은 좁은 살창 덮개로 막음.
원판은 받침판과 같은 높이로 묻고, 손은 막대가 안 지나가는 오른쪽 테에서만 돌림."""
import io
import itertools
import math
import os
import pickle
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
import shapely.affinity
from shapely import affinity
from shapely.geometry import MultiPoint, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 268
NAME = "크랭크와 흔들막대"
MODEL = "m268"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k268.ts K268, 1 단위 = 50 mm) ═════════════════
SC = K.UNIT
RC = 0.336 * SC                                       # 핀이 도는 반지름 16.8
RHO = 0.208 * SC                                      # 도르래가 막대에 닿는 반지름 10.4
HB = 0.048 * SC                                       # 막대의 가운데 줄에서 밑면까지 2.4
RT = RHO + HB                                         # 도르래 가운데에서 막대 가운데 줄까지
RODL = 3.10 * SC                                      # 핀에서 먼 끝까지 155
SHX = 2.0                                             # 원판 축을 뒤판 구멍에 맞추려고 전체를 오른쪽으로 옮긴 거리
D = K.hole("R7")                                      # 원판 가운데(원본 68, 80)
O = (-0.94 * SC + SHX, 1.56 * SC)                     # 도르래 가운데(받침판에만 매임)
PHI0 = 71.0
ORG = dict(a=(-13.97, 2.94), tipx=33.5, tipy=13.3, roll=3.232)      # 원본: 막대 기울기의 두 끝, 먼 끝의 가로·세로 폭, 도르래가 앞뒤로 도는 각(라디안)

SKR, SKN = K.SKEWER_D / 2, K.SKEWER_REF / 2           # 꼬치, 부품 모양을 정할 때 쓰는 기준 꼬치
HOL = (K.SKEWER_REF + K.FIT_ALLOW) / 2                # 자리를 잡을 때 쓰는 기준 꼬치 구멍

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
ZS0, ZS1 = 9.0, 12.4                                  # 받침판의 앞 껍데기(뒷면, 앞면). 그 뒤는 빈 칸
ZW0, ZW1, ZD1, ZSH = 0.4, 8.6, 12.4, 13.2             # 원판의 뒷면, 테의 앞면, 가운데 앞면(받침판과 같은 높이), 핀 밑의 낮은 턱
ZR = 13.4                                             # 막대의 뒷면
LIP, RAIL, FLG, CVT = 3.6, 9.9, 13.0, 18.5            # 막대 뒷면에서 잰 높이: 뒤 턱, 도르래에 얹히는 벽의 끝(여기부터 도르래의 앞 테), 덮개가 놓이는 면, 맨 앞
EYE_T, EYE_C = 10.4, 1.3                              # 핀을 감싸는 데의 두께, 그 고리의 앞 모서리를 45도로 깎은 양
ROZ = (LIP + 0.2, 10.15, 12.65)                       # 도르래: 뒷면, 앞 테의 뒷면, 앞면(막대 뒷면에서 잼)

# ═════════════════ 평면 치수 ═════════════════
RW, RDR = 42.0, 29.5                                  # 원판의 테, 받침판과 같은 높이로 올라온 가운데
GW, GD = 1.1, 1.1                                     # 원판과 받침판의 옆 틈(테, 가운데)
RP, RPS, RFP = 8.0, 11.6, 0.8                          # 핀, 핀 밑의 턱, 핀 뿌리의 둥글림
R_VOID, R_CORE, VOIDS = 0.6, 2.3, ((5.0, 8, 14.8), (8.3, 14, ZD1 - 1.2))      # 핀 뿌리 둘레의 가는 구멍(반지름, 핀 가운데 구멍의 반지름, (핀 축에서, 수, 끝 높이)): 구멍마다 둘레에 벽 4겹이 생겨 속까지 꽉 참
GP_ = 0.3                                             # 핀과 막대 구멍의 틈
REY = 11.7                                            # 핀을 감싸는 고리
RF = 13.0                                             # 도르래의 앞 테(원본 12)
RJ, GJ, GB = 5.6, 0.25, 0.12                          # 도르래 못, 도르래와의 틈, 받침판 구멍과의 틈
RH, RHC = 7.6, 7.95                                   # 못 머리, 도르래의 오목한 자리
KEEP = 1.3                                            # 막대가 들릴 수 있는 틈(도르래 아래의 지킴이)
LMIN, LMAX = 97.35, 131.2                             # 핀에서 닿는 데까지의 거리의 두 끝
CX0, CX1 = -LMAX - 15.2, -LMIN + 15.2                 # 막대 상자의 속(앞 테가 다니는 곳)
CY0, CY1 = -RT - 15.2, -RT + 14.2
SX0, SX1 = -149.7, -71.6                              # 막대 상자의 겉
SY0, SY1 = -33.1, 7.5
COV = (-147.0, -71.6, -30.4, 4.8)                     # 덮개의 넓은 뒷면
DV0, DV = 1.2, 2.05                                   # 덮개의 비스듬한 옆: 시작 높이, 좁아지는 양
GV = 0.25                                             # 덮개와 막대 홈의 틈
SLW, SLP, SLH = 5.7, 7.8, 13.4                        # 살창의 줄 창: 폭(손가락이 못 들어감), 간격, 세로 길이의 반
SLOTS = [-140.6 + SLP * i for i in range(8)]          # 줄 창의 가운데(덮개의 뒷면에서)
SLT = 0.23                                            # 줄 창을 보는 사람 쪽으로 비스듬히 낸 기울기(앞으로 1 mm 에 오른쪽으로)
CPIN = (-76.9, -RT)                                   # 덮개를 붙드는 꼬치
XST = -29.0                                           # 핀 둘레의 낮은 데가 끝나는 자리(핀 빗장 끝과 높은 데 사이에 손가락이 안 끼게 멀리)
ARM = 7.0                                             # 막대 폭의 반
XB0, XB1, YB0, YB1 = -110.0, 113.0, 24.0, 136.0       # 받침판
YL0, YL1 = 42.0, 118.0                                # 받침판 왼쪽의 세로 범위
OPEN = 45.0                                           # 오른쪽에서 원판의 테가 드러나는 각(위아래로)
H_B = ("A4", "A7", "A10", "I4", "I10", "N4", "N10", "S2", "S12", "T3", "T11")      # 받침 꼬치
SK_HUB, SK_AN, SK_X, SK_P, SK_C, SK_BACK = 16, 16, 20, 14, 14, -8.0
ZPH, XLK, ZLK = 10.4, -8.5, ZR + 2.0 + 2.65          # 받침 꼬치 구멍의 깊이, 핀 빗장(막대 고리 속을 가로지르며 핀의 목에 걸리는 꼬치)의 자리와 높이
ZPT = ZR + EYE_T - 1.1                                # 핀의 앞 끝. 막대의 고리보다 낮아 옆에서 잡거나 밀 수 없음
VOID_F = (5.0, 21.2)                                  # 핀의 앞면에서 낸 가는 구멍 여덟(핀 축에서, 바닥 높이)
RNK, ZN0 = 5.4, 15.0                                  # 핀의 목(빗장이 지나는 가는 데)의 반지름, 시작 높이
ZN1 = ZLK + XLK + RNK + math.sqrt(2) * (SKN + 0.25)   # 목이 끝나고 45도로 다시 굵어지는 높이(빗장과의 틈 0.25)
ZTL = ZS0 - 0.1 - SKN                                # 못 빗장의 높이
ZT0 = 0.4                                             # 못의 뒤 끝

HAND, HOLD = 10.0, 50.0
PEG_LIM = 15.0 / 1.1
TOL_V = 0.01


# ═════════════════ 움직임 ═════════════════
def state(phi, rt=RT, dA=(0.0, 0.0), dO=(0.0, 0.0), L=RODL):
    """핀이 phi 도에 있을 때. rt: 도르래 가운데에서 막대 가운데 줄까지, dA·dO: 핀과 도르래가 틈만큼 밀린 양"""
    a = phi * DEG
    A = (D[0] + RC * math.cos(a) + dA[0], D[1] + RC * math.sin(a) + dA[1])
    vx, vy = O[0] + dO[0] - A[0], O[1] + dO[1] - A[1]
    d = math.hypot(vx, vy)
    b = math.atan2(vy, vx) - math.asin(rt / d)
    al = (b / DEG - 180.0 + 180.0) % 360.0 - 180.0
    lam = math.sqrt(d * d - rt * rt)
    return dict(A=A, al=al, lam=lam, tip=(A[0] + L * math.cos(b), A[1] + L * math.sin(b)), con=(A[0] + lam * math.cos(b), A[1] + lam * math.sin(b)))


_S0 = state(PHI0)


def roller_deg(phi, rho=RHO):
    """도르래가 막대에 미끄러지지 않고 구를 때의 각(도)"""
    s = state(phi)
    return (s["al"] - _S0["al"]) - (s["lam"] - _S0["lam"]) / rho / DEG


# ═════════════════ 도우미 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def circ(r, c=(0.0, 0.0), n=48):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=128, r1=None):
    return mf.Manifold.cylinder(z1 - z0, r, r if r1 is None else r1, n).translate((x, y, z0))


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def place(m, a, c):
    return m.rotate((0.0, 0.0, float(a))).translate((float(c[0]), float(c[1]), 0.0))


def tear(r, up=1.0):
    """옆으로 난 꼬치 구멍의 단면(가로, 뽑을 때의 위쪽): 위가 45도 지붕"""
    t = r * math.sqrt(2)
    return unary_union([circ(r, n=24), Polygon([(-t / 2, up * t / 2), (0, up * t), (t / 2, up * t / 2)])])


def cross_hole(z, L, up):
    """y 축을 따라 지나가는 꼬치 구멍(가운데 높이 z, 지붕이 up 쪽)"""
    return K.prism(tear(K.FIT_D / 2, up), -L / 2, L / 2).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, z))


def cross_sk(z, L):
    return mf.Manifold.cylinder(L, SKR, SKR, 32, True).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, z))


# ═════════════════ 받침판 ═════════════════
def base_out():
    q = unary_union([box(XB0, YL0, 20.0, YL1), box(12.0, YB0, XB1, YB1)])
    return q.buffer(6.0, 24).buffer(-12.0, 24).buffer(6.0, 24)


def notch():
    """오른쪽에서 원판의 테가 드러나는 자리(부채꼴)"""
    q = Polygon([(0, 0), pol(90, -OPEN), pol(90, 0), pol(90, OPEN)])
    return affinity.translate(q, *D)


def base_plan():
    """앞 껍데기의 윤곽"""
    q = base_out().difference(circ(RDR + GD, D, 96)).difference(notch())
    return q.buffer(-1.0, 16).buffer(1.0, 16)


def base_cells():
    """뒤쪽의 빈 칸"""
    w = 2.4
    keep = [circ(RW + GW + 2.6, D, 96), circ(12.5, O), *(circ(5.2, K.hole(h)) for h in H_B)]
    keep += [box(-120, y - w / 2, 40, y + w / 2) for y in (60.0, 97.0)] + [box(x - w / 2, 0, x + w / 2, 200) for x in (-82.0, -8.0)]
    keep += [box(-120, 0, 120, 200).difference(base_out().buffer(-2.6))]
    c = base_out().difference(unary_union(keep)).buffer(-0.8, 16).buffer(0.8, 16)
    return unary_union([p for p in getattr(c, "geoms", [c]) if p.area > 25.0])


def tip_path(n=180):
    return [state(360.0 * i / n)["tip"] for i in range(n)]


def groove(d=0.9):
    """먼 끝의 길을 따라 앞면에 판 세모 홈"""
    P = tip_path()
    c = [mf.Manifold.cylinder(d + 0.05, d + 0.05, 0.0, 12).rotate((180.0, 0.0, 0.0)).translate((x, y, ZS1 + 0.05)) for x, y in P]
    return mf.Manifold.batch_boolean([mf.Manifold.batch_hull([c[i], c[(i + 1) % len(c)]]) for i in range(len(c))], mf.OpType.Add)


@lru_cache(None)
def base_asm():
    behind = base_plan().difference(circ(RW + GW, D, 96)).difference(base_cells()).difference(notch())
    behind = behind.buffer(-0.93, 16).buffer(0.9, 16)
    m = K.prism(base_plan(), ZS0, ZS1) + K.prism(behind, 0.0, ZS0 + 0.05)
    m -= K.prism(unary_union([K.fit_hole(*K.hole(h)) for h in H_B]), -1.0, ZPH)
    m -= _cyl(RJ + GB, -1.0, 20.0, *O) + K.prism(box(O[0] - 32.0, O[1] - 2.8, O[0] + 32.0, O[1] + 2.8), -1.0, ZS0)
    return m - groove()


# ═════════════════ 원판(핀이 한 몸) ═════════════════
def neck_prof():
    """핀의 옆모습 [(반지름, 높이)]: 목의 아래는 반지름 2.4, 위는 반지름 2 로 둥글고 45도로 굵어짐(뜬 면 없음)"""
    f, g = 2.4, 2.0
    zg = ZN1 - g * math.tan(math.pi / 8)
    return [(RP, ZN0), *[(RNK + f - f * math.sin(a), ZN0 + f - f * math.cos(a)) for a in np.linspace(0.0, math.pi / 2, 9)],
            *[(RNK + g - g * math.cos(a), zg + g * math.sin(a)) for a in np.linspace(0.0, math.pi / 4, 7)], (RP, ZN1 + RP - RNK), (RP, ZPT - 0.4)]


@lru_cache(None)
def wheel_local():
    """핀이 오른쪽(0도)에 있는 자세, 축이 원점"""
    m = _cyl(RW - 0.8, ZW0, ZW0 + 0.8, r1=RW, n=256) + _cyl(RW, ZW0 + 0.8, ZW1, n=256) + _cyl(RDR, ZW1 - 0.05, ZD1, n=256)
    m += _cyl(RPS, ZD1 - 0.05, ZSH, RC) + mf.Manifold.revolve(mf.CrossSection([[(0.0, ZSH - 0.05), (RP, ZSH - 0.05), *neck_prof(), (RP - 0.4, ZPT), (0.0, ZPT)]]), 128).translate((RC, 0.0, 0.0))
    t = np.linspace(0.0, math.pi / 2, 9)                                    # 핀의 뿌리를 둥글게(막대 구멍의 뒤쪽도 벌림)
    m += mf.Manifold.revolve(mf.CrossSection([[(0.0, ZSH - 0.02), (RP + RFP, ZSH - 0.02), *[(RP + RFP - RFP * math.sin(a), ZSH + RFP - RFP * math.cos(a)) for a in t[1:]], (0.0, ZSH + RFP)]]), 96).translate((RC, 0.0, 0.0))
    for a, n, z in VOIDS:
        for i in range(n):
            x, y = pol(a, 360.0 * (i + 0.5) / n, (RC, 0.0))
            m -= mf.Manifold.revolve(mf.CrossSection([[(0.0, -1.0), (R_VOID, -1.0), (R_VOID, z - 1.5 * R_VOID), (0.0, z)]]), 12).translate((x, y, 0.0))
    for i in range(8):                                                      # 핀의 앞쪽 굵은 데도 앞에서 낸 가는 구멍으로 속을 채움
        m -= _cyl(R_VOID, VOID_F[1], ZPT + 1.0, *pol(VOID_F[0], 45.0 * i, (RC, 0.0)), n=12)
    zc = ZPT - 1.4 - R_CORE
    m -= mf.Manifold.revolve(mf.CrossSection([[(0.0, -1.0), (R_CORE, -1.0), (R_CORE, zc), (0.0, zc + R_CORE)]]), 32).translate((RC, 0.0, 0.0))
    r = K.TURN_D / 2
    m -= _cyl(r, ZW0 - 1.0, 8.45, n=64) + _cyl(r, 8.4, 8.4 + r - 0.05, r1=0.05, n=64)
    return m


# ═════════════════ 막대 ═════════════════
def corner(d):
    """상자의 왼쪽 두 모서리를 비스듬히 깎는 자리(도르래가 가장 왼쪽에 왔을 때의 가운데에서 45도로 d). 먼 끝 둘레의 길 선이 더 잘 보이게"""
    s, a = d * math.sqrt(2), 60.0
    return Polygon([(-LMAX - s, -RT), (-LMAX - s + a, -RT + a), (99, -RT + a), (99, -RT - a), (-LMAX - s + a, -RT - a)])


def rod_out():
    q = unary_union([box(SX0, SY0, SX1, SY1).intersection(corner(19.3)), box(SX1 - 5, -ARM, 0, ARM), circ(REY), Polygon([(-143.0, -6.0), (-RODL - 1.0, -0.3), (-RODL - 1.0, 0.3), (-143.0, 6.0)]).buffer(0)])
    q = q.buffer(3.0, 24).buffer(-3.0, 24)                                # 오목한 모서리를 둥글림
    tip = box(-RODL - 1, -4.4, -144.0, 4.4)
    return unary_union([q.buffer(-3.0, 24).buffer(3.0, 24), q.intersection(tip).buffer(-1.0, 24).buffer(1.0, 24)])


def lip_slot():
    return box(-LMAX - RJ - 2.0, -RT - RJ - 2.4, -LMIN + RJ + 2.0, -RT + RJ + 1.6).buffer(-6, 16).buffer(6, 16)


def core_room():
    return box(-LMAX - RHO - 2.2, -RT - RHO - KEEP, -LMIN + RHO + 2.2, -HB).intersection(corner(15.2)).buffer(-3, 16).buffer(3, 16)


def flange_room():
    return box(CX0, CY0, CX1, CY1).intersection(corner(15.2)).buffer(-3, 16).buffer(3, 16)


def cover_solid(g=0.0, long=0.0):
    """덮개(또는 g 만큼 큰 막대의 홈)의 겉. 뒷면이 넓고 양옆이 45도로 좁아짐. 막대 뒷면이 0"""
    x0, x1, y0, y1 = COV
    y0, y1, x0, x1 = y0 - g, y1 + g, x0 - g, x1 + long
    z0, za, zb, z1 = FLG + (0.15 if g == 0 else -0.02), FLG + 0.15 + DV0, FLG + 0.15 + DV0 + DV, CVT + (0.0 if g == 0 else 1.0)
    q = Polygon([(y0, z0), (y1, z0), (y1, za), (y1 - DV, zb), (y1 - DV, z1), (y0 + DV, z1), (y0 + DV, zb), (y0, za)])
    return K.prism(q, 0.0, x1 - x0).rotate((90.0, 0.0, 0.0)).rotate((0.0, 0.0, 90.0)).translate((x0, 0.0, 0.0)) ^ K.prism(corner(16.4 + g), 0.0, 60.0)


@lru_cache(None)
def rod_local():
    """막대(핀이 원점, 먼 끝이 왼쪽, 뒷면이 0)"""
    m = K.prism(rod_out(), 0.0, FLG) + K.prism(rod_out().buffer(-0.02).intersection(box(-200, -99, SX1 - 0.02, 99)), FLG - 0.05, CVT)
    m -= K.prism(Polygon([(-RODL - 3.0, 6.0), (-RODL, 6.0), (SX0 + 0.3, CVT), (SX0 + 0.3, 40.0), (-RODL - 3.0, 40.0)]), -60.0, 60.0).rotate((90.0, 0.0, 0.0))      # 먼 끝은 앞을 비스듬히 깎아 길 선 가까이까지 보이게
    m -= K.prism(lip_slot(), -1.0, 20.0) + K.prism(core_room(), LIP, 20.0) + K.prism(flange_room(), RAIL, 20.0)
    m -= cover_solid(GV, 3.0)
    m -= K.prism(box(XST, -30, 30, 30), EYE_T, 40.0)
    m -= (_cyl(30.0, EYE_T - EYE_C, 40.0) - _cyl(REY + 0.02, EYE_T - EYE_C - 0.01, EYE_T + 0.01, r1=REY - EYE_C)) ^ mf.Manifold.cube((40.0, 60.0, 60.0)).translate((-7.0, -30.0, -1.0))      # 고리의 앞 모서리를 비스듬히: 손끝이 높은 데를 옆으로 못 밂
    m -= cross_hole(ZLK - ZR, 60.0, 1.0).translate((XLK, 0.0, 0.0)) + mf.Manifold.batch_hull([cross_hole(ZLK - ZR, 2.4, 1.0).translate((XLK + q, 0.0, 0.0)) for q in (0.0, 0.6)])          # 핀 빗장이 지나는 구멍(고리를 위아래로 꿰뚫음). 지붕 꼭대기와 핀 구멍 사이에 얇은 살이 안 남게 가운데만 조금 넓힘
    m -= _cyl(RP + GP_, -1.0, 20.0) + _cyl(RP + GP_ + 0.9, -0.01, 0.9, r1=RP + GP_)
    return m - _cyl(K.FIT_D / 2, FLG - 10.0, 30.0, *CPIN, n=64)


@lru_cache(None)
def cover_local():
    win = [box(x - SLW / 2, -RT - SLH, x + SLW / 2, -RT + SLH).intersection(corner(14.1)).buffer(-0.8, 8).buffer(0.8, 8) for x in SLOTS]
    return cover_solid() - K.prism(unary_union(win), 0.0, 12.0).transform(((1, 0, SLT, 0), (0, 1, 0, 0), (0, 0, 1, 0))).translate((0, 0, FLG - 1.0)) - _cyl(K.FIT_D / 2, 0.0, 40.0, *CPIN, n=64)


# ═════════════════ 도르래와 못 ═════════════════
@lru_cache(None)
def roller_local():
    """받침 도르래(축이 원점, 막대 뒷면이 0). 앞 테에 홈 셋(도는 표시)"""
    a, b, c = ROZ
    m = _cyl(RHO, a, b + 0.05, n=256) + _cyl(RF, b, c, n=256)
    m -= _cyl(RJ + GJ, 0.0, 20.0) + _cyl(RJ + GJ, c - 2.3, c + 0.05, r1=RHC + 0.0)
    return m - K.prism(unary_union([affinity.rotate(box(RHO + 0.05, -2.0, 20.0, 2.0), a, origin=(0, 0)) for a in (0, 120, 240)]), b - 0.1, 20.0)


@lru_cache(None)
def stud_asm():
    """도르래 못(제자리, 가운데가 원점). 머리는 도르래 앞의 오목한 자리에 잠김"""
    zt = ZR + ROZ[2]
    m = _cyl(RJ, ZT0, zt) + _cyl(RJ, zt - 2.0, zt, r1=RH)
    return m - cross_hole(ZTL, 40.0, 1.0)


# ═════════════════ 뽑는 자세 ═════════════════
def base_make():
    return _flat(base_asm().rotate((180.0, 0.0, 0.0)))


def wheel_make():
    return _flat(wheel_local())


def rod_make():
    return _flat(rod_local())


def cover_make():
    return _flat(cover_local())


def roller_make():
    return _flat(roller_local().rotate((180.0, 0.0, 0.0)))


def stud_make():
    return _flat(stud_asm())


# ═════════════════ 조립한 모습 ═════════════════
def _peg(h, L):
    return _cyl(SKR, SK_BACK, SK_BACK + L, *K.hole(h), n=32)


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "도르래 못": stud_asm().translate((*O, 0.0)), "못 빗장": cross_sk(ZTL, SK_X).rotate((0, 0, 90.0)).translate((*O, 0.0)), "원판 축 꼬치": _peg("R7", SK_HUB)}
    d["도르래 못"] = place(stud_asm(), 90.0, O)
    d.update({f"받침 꼬치 {h}": _peg(h, SK_AN) for h in H_B})
    return d


@lru_cache(None)
def board_solid():
    q = box(*K.BOARD_X[:1], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, h, 12) for h in K.all_holes()]))
    return K.prism(q, -K.BOARD_T, 0.0)


@lru_cache(None)
def rod_set():
    """막대와 함께 움직이는 것(막대 뒷면이 ZR)"""
    up = lambda m: m.translate((0.0, 0.0, ZR))                            # noqa: E731
    return {"막대": up(rod_local()), "살창 덮개": up(cover_local()), "덮개 꼬치": up(_cyl(SKR, CVT - 0.4 - SK_C, CVT - 0.4, *CPIN, n=32)), "핀 빗장": cross_sk(ZLK, SK_P).translate((XLK, 0.0, 0.0))}


@lru_cache(None)
def wheel_set():
    return {"원판": wheel_local()}


def movers(phi):
    s = state(phi)
    d = {k: place(m, phi, D) for k, m in wheel_set().items()}
    d.update({k: place(m, s["al"], s["A"]) for k, m in rod_set().items()})
    d["받침 도르래"] = place(roller_local().translate((0, 0, ZR)), roller_deg(phi), O)
    return d

# ═════════════════ 함께 쓰는 셈(끼임·응력·손 힘·입체로 재는 것. 이 파일이 혼자 돌게 옮겨 둠) ═════════════════
PINCH_LIM = 140.0 / 4 / 1.1                           # 31.8 N
FINGERS = {"16": (16.0, 12.0), "10": (10.0, 7.5)}     # 들어가는 지름 → 눌린 지름(뒤의 것이 가는 손가락)
MU_MIN, STIFF = 0.2, 2.0                              # 손가락이 머무는 마찰의 바닥값, 손가락이 굳는 꼴
OPEN_MAX = 90.0                                       # 「밀려남」으로 뺄 수 있는 각은 이것을 넘을 때만
E3 = (0.0, 0.3, -0.3)                                 # 뽑기 오차(윤곽 한쪽)
STEP_T, STEP_P, FINE_P = 0.5, 1.0, 0.1                # 훑을 때: 몸이 움직이는 걸음, 둘레 점 간격, 경계 둘레의 점 간격
FINE_T, FINE_A, FINE_Q = 0.03, 0.05, 0.03             # 봉우리 둘레: 몸이 움직이는 걸음 mm, 각 걸음 도, 둘레 점 간격 mm
WATCH = 0.6                                           # 훑은 값이 한도의 이 몫을 넘는 자리는 모두 좁혀 다시 봄


def rim(g, h, squeeze):
    """윤곽 g 의 둘레 점, 바깥쪽 방향. 간격 h 는 눌린 손가락(지름 squeeze) 가운데가 지나는 길로 잼(볼록한 모서리에서는 점은 그대로, 방향만 돎)"""
    P, N = [], []
    for r in [r for q in getattr(g, "geoms", [g]) if not q.is_empty for q in [orient(q)] for r in (q.exterior, *q.interiors)]:
        c = shapely.get_coordinates(r)
        c = c[:-1][np.linalg.norm(np.diff(c, axis=0), axis=1) > 1e-6]
        t = np.roll(c, -1, axis=0) - c
        ln, an = np.linalg.norm(t, axis=1), np.arctan2(t[:, 1], t[:, 0])
        turn = np.maximum((np.roll(an, -1) - an + math.pi) % (2 * math.pi) - math.pi, 0.0)
        e = np.concatenate([[0.0], np.cumsum(np.stack([ln, squeeze / 2 * turn], 1).ravel())])
        n = max(8, int(e[-1] / h))
        s = (np.arange(n) + 0.5) * e[-1] / n
        k = np.minimum(np.searchsorted(e, s, side="right") - 1, 2 * len(c) - 1)
        i, on, u = k // 2, k % 2 == 0, s - e[k]
        a = an[i] + np.where(on, 0.0, u / (squeeze / 2))
        P.append(np.where(on[:, None], c[i] + t[i] / ln[i][:, None] * u[:, None], np.roll(c, -1, axis=0)[i]))
        N.append(np.stack([np.sin(a), -np.cos(a)], 1))
    return np.concatenate(P), np.concatenate(N)


class Shape:
    """한 몸의 윤곽(제 좌표): 둘레 점, 눈금 거리, 참 거리를 한 번만 만들어 다시 씀"""
    GRID = 0.5

    def __init__(self, g):
        self.g = g.simplify(0.01)
        shapely.prepare(self.g)
        c = shapely.get_coordinates(self.g)
        self.far = float(np.hypot(c[:, 0], c[:, 1]).max())
        h = shapely.get_coordinates(self.g.convex_hull.simplify(0.2))
        self.hull = h
        self._rim, self._field = {}, None

    def rim(self, h, squeeze):
        if (h, squeeze) not in self._rim:
            self._rim[h, squeeze] = rim(self.g, h, squeeze)
        return self._rim[h, squeeze]

    def fits(self, h, finger):
        """둘레 점마다 들어가는 지름의 손가락이 이 몸 자신에 안 걸리고 붙을 수 있나(좁은 홈 속은 아님. 0.3 mm 는 봐줌)"""
        k = "fit", h, finger
        if k not in self._rim:
            P, N = self.rim(h, finger[1])
            self._rim[k] = self.dist(P + finger[0] / 2 * N) >= finger[0] / 2 - 0.3
        return self._rim[k]

    def dist(self, q):
        """점들까지의 참 거리(속이면 0)"""
        return shapely.distance(shapely.points(q), self.g)

    def near(self, q):
        """점들에서 가장 가까운 점"""
        return shapely.get_coordinates(shapely.shortest_line(shapely.points(q), self.g))[1::2]

    def rough(self, x, y, reach=9.5):
        """눈금 거리: 참값과 GRID * 0.708 넘게 다르지 않음. reach 보다 먼 곳은 reach"""
        if self._field is None:
            x0, y0, x1, y1 = self.g.bounds
            s = self.GRID
            xs, ys = np.arange(x0 - reach, x1 + reach + s, s), np.arange(y0 - reach, y1 + reach + s, s)
            self._field = shapely.distance(shapely.points(*np.meshgrid(xs, ys, indexing="ij")), self.g).astype(np.float32), xs[0], ys[0]
        D, ox, oy = self._field
        i, j = np.rint((x - ox) / self.GRID).astype(np.int32), np.rint((y - oy) / self.GRID).astype(np.int32)
        on = (i >= 0) & (j >= 0) & (i < D.shape[0]) & (j < D.shape[1])
        return np.where(on, D[np.where(on, i, 0), np.where(on, j, 0)], reach)


class Rel:
    """몸 a 에서 본 몸 b 의 움직임. A, C: 자세마다 각(라디안)과 가운데"""

    def __init__(self, Aa, Ca, Ab, Cb):
        self.f = Aa - Ab
        d = Ca - Cb
        co, si = np.cos(Ab), np.sin(Ab)
        self.t = np.stack([co * d[:, 0] + si * d[:, 1], co * d[:, 1] - si * d[:, 0]], 1)
        self.co, self.si = np.cos(self.f), np.sin(self.f)

    def to_b(self, k, q):
        """a 의 점 q 가 자세 k 에서 b 의 좌표로 어디인가"""
        c, s, t = self.co[k], self.si[k], self.t[k]
        return np.stack([c * q[..., 0] - s * q[..., 1] + t[..., 0], s * q[..., 0] + c * q[..., 1] + t[..., 1]], -1)

    def to_a(self, k, q):
        c, s, d = self.co[k], self.si[k], q - self.t[k]
        return np.stack([c * d[..., 0] + s * d[..., 1], c * d[..., 1] - s * d[..., 0]], -1)

    def turn(self, k, v):
        c, s = self.co[k], self.si[k]
        return np.stack([c * v[..., 0] - s * v[..., 1], s * v[..., 0] + c * v[..., 1]], -1)


def _nip(sa, sb, R, ds, cyclic, dirs, finger, P, N, top, floor, cover=None):
    """몸 a 의 둘레 점(P, N)에 붙은 손가락이 b 에 눌리는 자리 가운데 센 것들.
    R: Rel, ds: 걸음마다 손이 간 거리, finger: (들어가는 지름, 눌린 지름), top: 서로 떨어진 센 자리를 몇 곳까지 남기나, floor: 이보다 약한 것은 가장 센 하나만.
    cover: 규칙의 예외를 쓸 때 (자세 k 들, 점들 a 좌표, 반지름) → (들어갈 수 있나, 다른 무리의 몸이 덮나). None 이면 예외 없음.
    돌려줌 (센 자리 목록, 뺀 자리 목록, 닫힌 적 있는 점, 센 점 번호)"""
    big, small = finger
    n, half = len(ds), small / 2
    if len(P) == 0:
        return [], [], np.zeros(0, bool), []
    c12 = P + half * N
    f = np.empty((n, len(P)), np.float32)
    for s in range(0, n, 64):
        k = np.arange(s, min(s + 64, n))[:, None]
        q = R.to_b(k, c12[None])
        f[s:s + 64] = sb.rough(q[..., 0], q[..., 1]) - half
    k, j = np.nonzero(np.abs(f) <= Shape.GRID * 0.71)
    f[k, j] = sb.dist(R.to_b(k, c12[j])) - half
    shut, cand = f <= 0, []

    def closing(k, k2, j, d):
        """지름 d(점마다)로 눌린 손가락에 k → k2 에서 (다가온 거리, 스친 거리, 벌어진 각의 cos)"""
        c = P[j] + (d / 2)[:, None] * N[j]
        cb = R.to_b(k, c)
        q = sb.near(cb)
        u = (q - cb) / np.maximum(np.linalg.norm(q - cb, axis=1), 1e-9)[:, None]
        ua = np.stack([R.co[k] * u[:, 0] + R.si[k] * u[:, 1], R.co[k] * u[:, 1] - R.si[k] * u[:, 0]], 1)
        rel = R.to_a(k2, q) - R.to_a(k, q)
        cs = np.clip((N[j] * ua).sum(1), -1.0, 1.0)
        return d / 2 - sb.dist(R.to_b(k2, c)), np.linalg.norm(rel - (rel * ua).sum(1)[:, None] * ua, axis=1), cs
    fric = lambda cs: np.maximum(MU_MIN, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731
    for dr in dirs:
        nx = np.roll(shut, -dr, axis=0)
        k, j = np.nonzero(~shut & nx)
        if not cyclic:
            q = (k + dr >= 0) & (k + dr < n)
            k, j = k[q], j[q]
        if len(k):
            k2 = (k + dr) % n
            _, vt, cs = closing(k, k2, j, np.full(len(k), small))
            a0, a1 = (sb.dist(R.to_b(v, c12[j])) for v in (k, k2))
            w = HAND * ds[k if dr == 1 else (k - 1) % n]
            v = w / (np.maximum(a0 - a1, 1e-9) + fric(cs) * vt)
            cand += list(zip(v.tolist(), k.tolist(), j.tolist(), [dr] * len(k), np.degrees(np.arccos(cs)).tolist()))
    hits, cut, strong = [], [], []
    for v, k, j, dr, ang in sorted(cand, reverse=True):
        lead = hits[0]["F"] if hits else 0.0
        third = hits[top - 1]["F"] if len(hits) >= top else 0.0
        if v <= max(third, min(lead, floor)):
            break                                                     # 길 전체의 최솟값은 12 를 지날 때의 값(v)을 넘지 못함
        back = k - dr * np.arange(n)
        back = back % n if cyclic else back[(back >= 0) & (back < n)]
        z = np.nonzero(shut[back, j])[0]
        back = back[:z[0]] if len(z) else back
        c16, i16 = P[j] + big / 2 * N[j], -1
        for s in range(0, len(back), 32):                             # 마지막으로 지름 16 이 들어갈 수 있던 자세
            bk = back[s:s + 32]
            got = sb.dist(R.to_b(bk, np.broadcast_to(c16, (len(bk), 2)))) >= big / 2
            if got.any():
                i16 = s + int(np.argmax(got))
                break
        if i16 < 0:
            continue                                                  # 들어간 적이 없음
        way = back[:i16 + 1]
        jj, lo, hi = np.full(len(way), j), np.full(len(way), small), np.full(len(way), big)
        for _ in range(12):                                           # 자세마다 손가락이 눌려 있는 지름
            m = (lo + hi) / 2
            ok = sb.dist(R.to_b(way, P[jj] + (m / 2)[:, None] * N[jj])) >= m / 2 - 1e-7
            lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
        x = (big - hi) / (big - small)
        vn, vt, cs = closing(way, (way + dr) % n, jj, lo)
        w = HAND * ds[way if dr == 1 else (way - 1) % n]
        q = (vn > 1e-6) & (x > 1e-3) & (way != k)
        F = min(v, float((w[q] / (x[q] ** STIFF * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
        if F <= max(third, min(lead, floor)):
            continue
        angs = np.degrees(np.arccos(cs[q])) if q.any() else np.array([ang])
        spot = dict(F=F, ang=ang, amin=float(min(ang, angs.min())), k=k, dr=dr, p=tuple(P[j]), nrm=tuple(N[j]), k0=int(way[-1]))
        if cover is not None:
            why = ""
            free, over = cover(back, P[j], N[j], big, half, k)
            if min(ang, spot["amin"]) > OPEN_MAX + 0.05:              # 들어갈 때부터 내내 90도를 넘을 때만(90도 이하였다가 벌어지는 자리는 안 뺌)
                why = "벌어진 각 90도 초과"
            elif not free:
                why = "가려서 못 들어감"
            elif over:
                why = "다른 몸이 먼저 누름"
            if why:
                cut.append({**spot, "why": why})
                continue
        same = next((h for h in hits if math.dist(h["p"], spot["p"]) < 3.0 and abs(h["k"] - k) * 1.0 < 0.03 * n + 3), None)
        if same is None:
            hits.append(spot)
        elif F > same["F"]:
            same.update(spot)
        else:
            continue
        strong.append(j)
        hits.sort(key=lambda h: -h["F"])
        del hits[top:]
    return hits, cut, shut.any(axis=0), strong


class Path:
    """손으로 움직이는 길 하나.
    fn(t, e) → {무리: (돌린 각 도, (x, y))}: t 자리에서 무리마다의 자세. e 는 윤곽이 한쪽으로 통통한 양(0, 0.3, -0.3). 물리는 부품의 길은 e 마다 실제로 닿는 자리로 풀어서 돌려줄 것. 안 움직이는 무리는 안 넣어도 됨.
    t0, t1: 두 끝(수 또는 e 의 함수).
    kind: "swing" 끝에서 끝까지 갔다가 같은 길로 되돌아옴 / "oneway" 한쪽으로만(걸쇠처럼 되돌아오는 길이 다를 때, 길을 따로 줄 것) /
          "loop" t1 에서 처음 자세로 꼭 돌아옴(셈이 확인하고, 아니면 멈춤) / "repeat" 되풀이되지만 자세 수는 안 돌아옴(기어 비 따위): t1 뒤로 반 바퀴 더 봄(fn 은 t1 을 넘어도 맞아야 함)
    hand: 손이 미는 자리 [(무리, (제 좌표 x, y))]. 안 주면 움직이는 무리마다 가장 먼 점(가장 센 쪽).
    weight: {무리: 그 무리를 내리는 무게의 돌림힘 N mm}. 무게만으로 닫히는 길일 때만. 같은 무리를 손으로 움직이는 길이 따로 없으면 판정이 실패.
    mates: 움직임을 정하는 맞닿은 짝 [(몸 이름, 몸 이름)]. e 마다 이 짝이 mate_gap 넘게 파고들거나 떨어지면 「그 치수의 진짜 길이 아님」으로 실패.
    hold: (s0, s1, 수, 이름): 다른 부품을 어떤 자리에 세워 두고 움직이는 길(기어를 s 도에 두고 멈추개만 내림 따위). fn 은 fn(t, e, s), 두 끝 함수도 (e, s). s 를 수만큼 나눠 훑고, 센 세 곳은 사이를 반씩 네 번 좁힘.
    same: 길이 e 에 안 매이는 까닭(꼬치 둘레로 그냥 도는 것 따위). mates 도 same 도 없이 길이 e 마다 똑같으면 실패."""

    def __init__(self, name, fn, t0, t1, kind="swing", hand=None, weight=None, mates=(), same="", mate_gap=(0.08, 1.0), hold=None):
        self.hold = hold
        self.name, self.fn, self.kind, self.hand, self.weight, self.mates, self.same, self.mate_gap = name, fn, kind, hand, weight, tuple(mates), same, mate_gap
        self.lim = lambda *e: tuple(float(v(*e) if callable(v) else v) for v in (t0, t1))
        if kind not in ("swing", "oneway", "loop", "repeat"):
            raise ValueError(f"길의 갈래를 모름: {kind}")

    def at(self, s):
        """hold 가 있는 길을 s 자리에 세운 것"""
        q = Path(f"{self.name}({self.hold[3]} {s:.2f})", lambda t, e: self.fn(t, e, s), 0.0, 1.0, self.kind, self.hand, self.weight, self.mates, self.same, self.mate_gap)
        q.lim = lambda e: self.lim(e, s)
        return q

    def some(self):
        """길의 잘못을 볼 때 쓰는 보기들"""
        return [self] if self.hold is None else [self.at(s) for s in np.linspace(self.hold[0], self.hold[1], 4)[:-1]]

    @staticmethod
    def table(name, rows, kind="swing", **kw):
        """자세 표로 만든 길. rows: e → [자세 dict, ...](움직이는 차례). 사이는 곧게 이음. 표가 성기거나 칸으로 끊기면 stairs 가 잡음"""
        memo = {}

        def get(e):
            if e not in memo:
                memo[e] = list(rows(e) if callable(rows) else rows[e])
            return memo[e]

        def fn(t, e):
            q = get(e)
            i = min(max(int(math.floor(t)), 0), len(q) - 2)
            f, a, b = t - i, q[i], q[i + 1]
            return {g: (a[g][0] + f * (b[g][0] - a[g][0]), tuple(u + f * (v - u) for u, v in zip(a[g][1], b[g][1]))) for g in a}
        return Path(name, fn, 0.0, lambda e: len(get(e)) - 1, kind, **kw)


class Pinch:
    """끼임 셈 한 벌.
    bodies(e) → {이름: (무리, 제 좌표의 윤곽(shapely), 앞면 높이)}: 윤곽이 한쪽으로 e 통통할 때. 손가락이 만나는 것 모두(뒤판·바닥판·꼬치도). 안 움직이는 것의 무리는 "fix".
    paths: Path 목록.  plays: {무리나 몸 이름, 또는 함께 밀리는 무리들의 묶음 ("가", "나"): 놀음과 기울기의 끝 [(각 도, 가로, 세로)] 또는 e 의 함수}. 몸 이름으로 주면 그 높이에서 기울어 옮겨 간 양까지 넣을 수 있음.
    no_play: {무리: 놀음을 안 보는 까닭}. 움직이는 무리는 plays 나 no_play 에 꼭 있어야 함.
    skip: {frozenset((가, 나)): 까닭}: 셈을 안 하는 짝(이름과 까닭이 검사 글에 나옴).
    rules: True 면 한도를 넘는 짝에만 PINCH-APPLY 의 예외(벌어진 각 90도 초과, 가림)를 쓰고 뺀 자리를 모두 돌려줌. confirm(자리 dict) → 실제 입체에서도 손가락이 못 들어가는가. confirm 이 없으면 예외를 써도 판정은 실패."""

    def __init__(self, bodies, paths, plays=None, no_play=None, skip=None, rules=False, confirm=None, errors=E3, fingers=("16", "10")):
        self.bodies, self.paths, self.plays, self.no_play, self.skip = bodies, list(paths), plays or {}, no_play or {}, skip or {}
        self.rules, self.confirm, self.errors, self.fingers = rules, confirm, tuple(errors), tuple(fingers)
        if set(E3) - set(self.errors):
            raise ValueError("뽑기 오차 0, 0.3, -0.3 은 뺄 수 없음(더하는 것만 됨)")
        if set(FINGERS) - set(self.fingers):
            raise ValueError("굵은 손가락과 가는 손가락을 다 봐야 함")
        self._B, self._S = {}, {}

    # ── 몸과 자세 ──
    def body(self, e):
        if e not in self._B:
            self._B[e] = self.bodies(e)
        return self._B[e]

    def shape(self, nm, e):
        if (nm, e) not in self._S:
            g = self.body(e)[nm][1]
            if isinstance(g, (list, tuple)):
                g = shapely.union_all(list(g))
            self._S[nm, e] = Shape(g)
        return self._S[nm, e]

    def poses(self, path, e, ts):
        """(각 라디안, 가운데) 를 무리마다 배열로"""
        t0, t1 = path.lim(e)
        if path.kind == "loop":
            ts = t0 + (np.asarray(ts) - t0) % (t1 - t0)
        rows = [path.fn(float(t), e) for t in ts]
        A, C = {}, {}
        for g in rows[0]:
            A[g] = np.unwrap(np.array([r[g][0] for r in rows], float) * DEG) if path.kind != "loop" else np.array([r[g][0] for r in rows], float) * DEG
            C[g] = np.array([r[g][1] for r in rows], float)
        A["fix"], C["fix"] = np.zeros(len(ts)), np.zeros((len(ts), 2))
        for nm, (g, _, _) in self.body(e).items():
            if g not in A:
                raise ValueError(f"「{path.name}」 길에 무리 {g}({nm})의 자세가 없음")
        return A, C

    def groups(self, e):
        out = {}
        for nm, (g, _, _) in self.body(e).items():
            out.setdefault(g, []).append(nm)
        return out

    def hull(self, g, e):
        return np.concatenate([self.shape(nm, e).hull for nm in self.groups(e)[g]])

    @staticmethod
    def _go(A, C, g, pts):
        """점들이 한 걸음에 가는 거리(걸음, 점)"""
        co, si = np.cos(A[g])[:, None], np.sin(A[g])[:, None]
        x, y = co * pts[:, 0] - si * pts[:, 1] + C[g][:, :1], si * pts[:, 0] + co * pts[:, 1] + C[g][:, 1:]
        return np.hypot(np.diff(x, axis=0), np.diff(y, axis=0))

    def travel(self, path, e, A, C):
        """걸음마다 손이 간 거리(마지막 걸음은 다음 되풀이가 이어 받음: 0)"""
        n = len(A["fix"])
        if path.weight:
            return np.append(sum(abs(m) * np.abs(np.diff(A[g])) for g, m in path.weight.items()) / HAND, 0.0)
        if path.hand:
            d = np.array([self._go(A, C, g, np.array([p], float)).max(1) for g, p in path.hand])
        else:
            d = np.array([self._go(A, C, g, self.hull(g, e)).max(1) for g in A if g != "fix" and g in self.groups(e)] or [np.zeros(n - 1)])
        return np.append(d.max(0), 0.0)

    def times(self, path, e, step, a=None, b=None, ang=0.5):
        """몸이 가장 많이 가는 데서도 한 걸음에 step mm·ang 도를 안 넘게 고른 t 들"""
        t0, t1 = path.lim(e)
        a, b = t0 if a is None else a, (t0 + (1.5 if path.kind == "repeat" else 1.0) * (t1 - t0)) if b is None else b
        ts = np.linspace(a, b, 241)
        for _ in range(2):
            A, C = self.poses(path, e, ts)
            go = np.zeros(len(ts) - 1)
            for g in self.groups(e):
                if g != "fix":
                    go = np.maximum(go, np.maximum(self._go(A, C, g, self.hull(g, e)).max(1) / step, np.abs((np.diff(A[g]) + math.pi) % (2 * math.pi) - math.pi) / DEG / ang))
            s = np.concatenate([[0.0], np.cumsum(go + 1e-9 + go.sum() * 1e-4)])
            n = int(min(max(s[-1], 24), 12000)) + 1
            ts2 = np.interp(np.linspace(0, s[-1], n), s, ts)
            if len(ts) >= n / 2:
                break
            ts = np.interp(np.linspace(0, s[-1], 1500), s, ts)
        return ts2

    # ── 길이 제대로인가 ──
    def path_faults(self, path, e):
        """길의 잘못 목록(글). 빈 목록이면 괜찮음"""
        out, (t0, t1) = [], path.lim(e)
        P0 = path.fn(t0, e)
        if path.kind == "loop":
            P1 = path.fn(t1, e)
            for g in P0:
                far = max(self.shape(nm, e).far for nm in self.groups(e).get(g, [])) if g in self.groups(e) else 0.0
                da = abs((P1[g][0] - P0[g][0] + 180) % 360 - 180) * DEG * far + math.dist(P0[g][1], P1[g][1])
                if da > 0.05:
                    out.append(f"「{path.name}」 길이 처음 자리로 안 돌아옴({g} {da:.2f} mm): kind 를 repeat 로")
        ts = np.linspace(t0, t1, 2001)                                # 칸으로 끊긴 길: 거의 안 가는 걸음과 몰아서 가는 걸음이 섞임
        A, C = self.poses(path, e, ts)
        for g in self.groups(e):
            if g == "fix":
                continue
            d = self._go(A, C, g, self.hull(g, e)).max(1)
            if d.sum() < 0.5:
                continue
            w = 20
            m = np.convolve(d, np.ones(w) / w, "same")
            jump = (d > 6 * np.maximum(m, 1e-9) * 1.0) & (d > 0.02)
            if jump.sum() >= 8:
                out.append(f"「{path.name}」 길에서 {g} 가 칸으로 끊겨 움직임(한 번에 {d.max():.2f} mm, {int(jump.sum())}곳): 표를 이어지게 풀 것")
        if path.mates:
            deep, wide = path.mate_gap
            Bd = self.body(e)
            ts = np.linspace(t0, t1, 61)
            for a, b in path.mates:
                worst, far = 0.0, 0.0
                for t in ts:
                    ps = {**path.fn(float(t), e), "fix": (0.0, (0.0, 0.0))}
                    ga, gb = (shapely.affinity.translate(shapely.affinity.rotate(self.shape(nm, e).g, ps[Bd[nm][0]][0], origin=(0, 0)), *ps[Bd[nm][0]][1]) for nm in (a, b))
                    x = ga.intersection(gb)
                    if x.area > 1e-9:                                 # 파고든 깊이: 겹친 데를 다 지우는 데 드는 부풀림의 두 배
                        lo, hi = 0.0, 2.0
                        for _ in range(9):
                            m = (lo + hi) / 2
                            lo, hi = (m, hi) if not x.buffer(-m).is_empty else (lo, m)
                        worst = max(worst, 2 * lo)
                    far = max(far, ga.distance(gb))
                if worst > deep:
                    out.append(f"「{path.name}」 윤곽 {e:+.1f} 에서 {a}~{b} 가 {worst:.2f} mm 파고듦: 그 치수의 진짜 길로 풀 것")
                if far > wide:
                    out.append(f"「{path.name}」 윤곽 {e:+.1f} 에서 {a}~{b} 가 {far:.2f} mm 까지 떨어짐: 정말 닿아 움직이는 길인지")
        return out

    def faults(self):
        """셈을 믿을 수 없게 하는 잘못 목록: 놀음을 안 줌, 오차마다 같은 길, 끊긴 길, 손으로 미는 길이 없는 무게 길"""
        out, moving, bad = [], set(), 1e-6
        for p in [q for p in self.paths for q in p.some()]:
            ts = {e: np.linspace(*p.lim(e), 61) for e in self.errors}
            P = {e: self.poses(p, e, ts[e]) for e in self.errors}
            for g in self.groups(0.0):
                if g != "fix" and self._go(*P[0.0], g, self.hull(g, 0.0)).max() > 1e-6:
                    moving.add(g)
            same = all(np.abs(P[e][0][g] - P[0.0][0][g]).max() < bad and np.abs(P[e][1][g] - P[0.0][1][g]).max() < bad for e in self.errors for g in P[0.0][0])
            if same and not p.same:
                out.append(f"「{p.name}」 길이 뽑기 오차에 안 바뀜: 오차마다 실제로 물리는 길을 풀거나, 안 매이는 까닭을 same 에 적을 것")
            if p.weight and not any(not q.weight and any(np.ptp(self.poses(q, 0.0, np.linspace(*q.lim(0.0), 61))[0][g]) > 1e-3 for g in p.weight) for h in self.paths for q in h.some()):
                out.append(f"「{p.name}」 무게로만 닫히는 길인데 같은 것을 손으로 움직이는 길이 없음")
            for e in self.errors:
                out += self.path_faults(p, e)
        B = self.body(0.0)
        for g in sorted(moving):
            if g not in self.no_play and not all(self._key(nm) is not None for nm in self.groups(0.0)[g]):
                out.append(f"무리 {g} 의 놀음이 없음: plays 에 끝 자리를 주거나 no_play 에 까닭을 적을 것")
        out += [f"없는 몸을 뺌: {'~'.join(k)}" for k in self.skip if not all(nm in B for nm in k)]
        return list(dict.fromkeys(out))

    # ── 놀음 ──
    def _key(self, nm):
        """몸 이름, 무리, 무리들의 묶음(함께 밀리는 것) 차례로 놀음을 찾음"""
        g = self.body(0.0)[nm][0]
        return next((k for k in (nm, g) if k in self.plays), next((k for k in self.plays if isinstance(k, tuple) and (g in k or nm in k)), None))

    def _ends(self, nm, e):
        k = self._key(nm)
        q = self.plays[k] if k is not None else ()
        return [tuple(float(x) for x in v) for v in (q(e) if callable(q) else q)]

    def combos(self, a, b, e):
        """두 몸의 놀음을 함께 본 것 [(a 의 놀음, b 의 놀음)]. 옆으로만 놀면 두 몸 사이의 옮겨 간 차이만 값을 바꾸므로, 차이들의 볼록 껍질 꼭짓점과 그 반, 그리고 0. 각도 놀면 끝과 0 을 모두 짝지음(사이는 봉우리에서 다시 봄)"""
        z = (0.0, 0.0, 0.0)
        ea, eb = [z] + self._ends(a, e), [z] + self._ends(b, e)
        if isinstance(self._key(a), tuple) and self._key(a) == self._key(b):      # 한 덩어리로 함께 밀리는 두 무리
            return list(dict.fromkeys(zip(ea, eb)))
        if all(v[0] == 0.0 for v in ea + eb):
            D = {(round(q[1] - p[1], 4), round(q[2] - p[2], 4)): (p, q) for p in ea for q in eb}
            if len(D) > 3:
                h = MultiPoint(list(D)).convex_hull
                v = [tuple(np.round(c, 4)) for c in shapely.get_coordinates(h)]
                D = {k: D[k] for k in dict.fromkeys(v) if k in D}
            out = [(z, z)] + [w for w in D.values() if w != (z, z)]
            return out + [tuple(tuple(x / 2 for x in s) for s in w) for w in out[1:]]
        return list(dict.fromkeys(itertools.product(ea, eb)))

    # ── 한 짝 ──
    def _rel(self, a, b, e, A, C, play):
        ga, gb = self.body(e)[a][0], self.body(e)[b][0]
        (pa, xa, ya), (pb, xb, yb) = play
        return Rel(A[ga] + pa * DEG, C[ga] + np.array([xa, ya]), A[gb] + pb * DEG, C[gb] + np.array([xb, yb]))

    def _cover(self, a, b, e, A, C, play):
        """규칙의 「가림」: 두 몸 가운데 낮은 앞면보다 앞으로 나온 다른 몸들"""
        B = self.body(e)
        tip = min(B[a][2], B[b][2])
        obs = [o for o in B if o not in (a, b) and B[o][2] >= tip]
        Rs = {o: self._rel(a, o, e, A, C, (play[0], (0.0, 0.0, 0.0))) for o in obs}

        def cover(back, p, nrm, big, half, k):
            c = np.asarray(p) + big / 2 * np.asarray(nrm)
            cc, ok = np.broadcast_to(c, (len(back), 2)), self.shape(a, e).dist(c[None])[0] >= big / 2 - 0.3
            ok = np.full(len(back), ok) & (self.shape(b, e).dist(self._R.to_b(back, cc)) >= big / 2)
            for o in obs:
                if ok.any():
                    i = np.nonzero(ok)[0]
                    ok[i] = self.shape(o, e).dist(Rs[o].to_b(back[i], cc[i])) >= big / 2 - 0.3
            c12 = np.asarray(p) + half * np.asarray(nrm)
            over = any(B[o][0] not in (B[a][0], B[b][0]) and frozenset((a, o)) not in self.skip and frozenset((o, b)) not in self.skip and self.shape(o, e).dist(Rs[o].to_b(np.array([k]), c12[None]))[0] < half - 0.3 for o in obs)
            return bool(ok.any()), over
        return cover

    def _scan(self, path, e, ts, a, b, fing, play, rules, A=None, C=None, ds=None, zone=None, h=(STEP_P, FINE_P), cyclic=False):
        """한 짝을 두 몸을 바꿔 두 번. zone: (손가락 가운데 a 좌표, 자세 번호, 반지름): 봉우리 둘레만 볼 때"""
        if A is None:
            A, C = self.poses(path, e, ts)
            ds = self.travel(path, e, A, C)
        dirs, hits, cut = ((1,) if path.kind == "oneway" else (1, -1)), [], []
        for x, y, pl in ((a, b, play), (b, a, play[::-1])):
            R, sx, sy = self._rel(x, y, e, A, C, pl), self.shape(x, e), self.shape(y, e)
            reach = max(float((np.hypot(np.diff(R.t[:, 0]), np.diff(R.t[:, 1])) + np.abs(np.diff(R.f)) * sx.far).max(initial=0.0)), 0.0)
            if reach < 1e-9:
                continue
            self._R = R
            cv = self._cover(x, y, e, A, C, pl) if rules else None
            small = FINGERS[fing][1]
            P, N = sx.rim(h[1], small)
            fit = sx.fits(h[1], FINGERS[fing])
            if zone is not None:
                c, k, r = zone
                c = np.asarray(c) if x == a else self._rel(a, b, e, A, C, play).to_b(np.array([k]), np.asarray(c)[None])[0]
                J = np.nonzero((np.hypot(*(P + small / 2 * N - c).T) < r) & fit)[0]
                got, ct, _, _ = _nip(sx, sy, R, ds, cyclic, dirs, FINGERS[fing], P[J], N[J], 1, 0.0, cover=cv)
            else:
                s = max(1, round(h[0] / h[1]))
                J = np.arange(0, len(P), s)
                J = J[fit[J]]
                got, ct, shut, strong = _nip(sx, sy, R, ds, cyclic, dirs, FINGERS[fing], P[J], N[J], 3, WATCH * PINCH_LIM, cover=cv)
                m, edge = len(P), np.nonzero(shut != np.roll(shut, -1))[0]        # 닫히는 점과 안 닫히는 점의 경계, 센 자리 둘레는 촘촘히
                J2 = {(J[i] + t) % m for i in edge for t in range(s + 1)} | {(J[i] + t) % m for i in strong[-4:] for t in range(-s, s + 1)}
                gate = np.nonzero(fit != np.roll(fit, -1))[0]         # 손가락이 붙을 수 있는 데의 끝
                J2 |= {(i + t) % m for i in gate for t in (0, 1)}
                J2 = np.array(sorted(i for i in J2 if fit[i]), int)
                if len(J2) and s > 1:
                    g2, c2, _, _ = _nip(sx, sy, R, ds, cyclic, dirs, FINGERS[fing], P[J2], N[J2], 3, WATCH * PINCH_LIM, cover=cv)
                    got, ct = got + g2, ct + c2
            for q in got + ct:
                q.update(pair=(x, y), t=float(ts[q["k"]]), tin=float(ts[q["k0"]]), play=play, e=e, path=path.name, fing=fing, base=(a, b),
                         c=tuple(np.array(q["p"]) + small / 2 * np.array(q["nrm"])))
                g, (_, dx, dy) = self.body(e)[x][0], pl[0]
                w, pp = A[g][q["k"]] + pl[0][0] * DEG, q["p"]
                q["at"] = (round(float(math.cos(w) * pp[0] - math.sin(w) * pp[1] + C[g][q["k"]][0] + dx), 1), round(float(math.sin(w) * pp[0] + math.cos(w) * pp[1] + C[g][q["k"]][1] + dy), 1))
                if rules:                                             # 입체로 확인할 때 쓸 것: 들어갈 때의 손가락 가운데(앞에서 본 자리), 두 몸의 낮은 앞면
                    j, B = q["k0"], self.body(e)
                    w, pp = A[g][j] + pl[0][0] * DEG, np.array(q["p"]) + FINGERS[fing][0] / 2 * np.array(q["nrm"])
                    q["center"] = (float(math.cos(w) * pp[0] - math.sin(w) * pp[1] + C[g][j][0] + dx), float(math.sin(w) * pp[0] + math.cos(w) * pp[1] + C[g][j][1] + dy))
                    q["tip"], q["d"], q["span"] = float(min(B[x][2], B[y][2])), FINGERS[fing][0], path.lim(e)[1] - path.lim(e)[0]
            hits += got
            cut += ct
        return hits, cut

    def _peak(self, path, e, spot, rules):
        """봉우리 둘레만 잘게(몸 0.03 mm 와 0.05 도 걸음, 점 0.03 mm). 걸음을 반씩 줄여 값이 2퍼센트 안에서 멈출 때까지. (자리, 멈췄나)"""
        a, b = spot["base"]
        t0, t1 = path.lim(e)
        T = t1 - t0
        lo, hi = min(spot["t"], spot["tin"]), max(spot["t"], spot["tin"])
        if path.kind == "loop" and hi - lo > T / 2:                   # 이음 자리를 걸친 끼임
            lo, hi = hi - T, lo
        pad = 0.15 * (hi - lo) + T * 0.004
        lo, hi = lo - pad, hi + pad
        if path.kind in ("swing", "oneway"):
            lo, hi = max(lo, t0), min(hi, t1)
        elif path.kind == "repeat":
            lo, hi = max(lo, t0), min(hi, t0 + 1.5 * T)
        last, cur, done = None, spot, False
        for i in range(4):
            f = 0.5 ** i
            ts = self.times(path, e, FINE_T * f, lo, hi, FINE_A * f)
            tk = cur["t"] + (T if path.kind == "loop" and cur["t"] < lo else -T if path.kind == "loop" and cur["t"] > hi else 0.0)
            k = int(np.abs(ts - tk).argmin())
            x = np.array(cur["c"])
            if cur["pair"][0] != a:                                   # 손가락 가운데를 늘 a 의 좌표로
                A, C = self.poses(path, e, ts[k:k + 1])
                x = self._rel(b, a, e, A, C, cur["play"][::-1]).to_b(np.array([0]), x[None])[0]
            got, _ = self._scan(path, e, ts, a, b, spot["fing"], cur["play"], rules, zone=(x, k, 1.6 if i == 0 else 0.8), h=(FINE_Q, FINE_Q if i < 2 else FINE_Q / 2))
            if not got:
                return (cur, last is not None and abs(cur["F"]) <= WATCH * PINCH_LIM)
            new = max(got, key=lambda q: q["F"])
            if last is not None and abs(new["F"] - last) <= 0.02 * max(new["F"], last):
                done = True
            last, cur = new["F"], (new if new["F"] >= cur["F"] or i else new)
            if done or new["F"] < WATCH * PINCH_LIM:                  # 한도에서 먼 값은 한 번 좁힌 것으로 넉넉함
                done = True
                break
        return cur, done

    def units(self):
        """나눠 돌릴 일 [(길 번호, e, 손가락, 짝)]"""
        out = []
        for i, e, f in itertools.product(range(len(self.paths)), self.errors, self.fingers):
            B = self.body(e)
            for a, b in itertools.combinations(B, 2):
                if B[a][0] != B[b][0] and frozenset((a, b)) not in self.skip:
                    out.append((i, e, f, a, b))
        return out

    def _setup(self, p, e):
        """길의 자세들과 손이 간 거리(기억해 두고 다시 씀)"""
        key = p.name, e
        if key not in self._memo:
            if len(self._memo) > 300:
                self._memo.clear()
            ts = self.times(p, e, STEP_T)
            if p.kind == "loop":
                ts = ts[:-1]
            A, C = self.poses(p, e, ts)
            ds = self.travel(p, e, A, C)
            if p.kind == "loop":                                      # 마지막 자세에서 처음 자세로 가는 걸음의 손 거리
                ds = self.travel(p, e, *self.poses(p, e, np.append(ts, ts[0] + p.lim(e)[1] - p.lim(e)[0])))[:-1]
            self._memo[key] = ts, A, C, ds
        return self._memo[key]

    def _look(self, p, e, a, b, f, ways, rules):
        """한 짝을 놀음마다 훑음(좁히기 전)"""
        ts, A, C, ds = self._setup(p, e)
        got, cut = [], []
        R = self._rel(a, b, e, A, C, ways[0])                         # 어떤 놀음에서도 손가락 굵기보다 멀면 볼 것 없음
        if np.ptp(R.f) * max(self.shape(a, e).far, 1.0) + np.ptp(R.t, axis=0).max() < 1e-6:
            return [], []                                             # 서로 안 움직이는 짝
        slack = max(math.hypot(w[1][1] - w[0][1], w[1][2] - w[0][2]) + (abs(w[0][0]) * self.shape(a, e).far + abs(w[1][0]) * (self.shape(b, e).far + float(np.hypot(*(C[self.body(e)[a][0]] - C[self.body(e)[b][0]]).T).max()))) * DEG for w in ways)
        q = R.to_b(np.arange(len(ts))[:, None], self.shape(a, e).rim(2.0, 12.0)[0][None])
        if float(self.shape(b, e).rough(q[..., 0], q[..., 1]).min()) - 1.4 - slack > FINGERS[f][1]:
            return [], []
        for w in ways:
            g, c = self._scan(p, e, ts, a, b, f, w, rules, A, C, ds, cyclic=p.kind == "loop")
            got, cut = got + g, cut + c
        return sorted(got, key=lambda q: -q["F"]), cut

    def _pair(self, p, e, a, b, f, ways, rules):
        """한 짝을 훑고 센 자리를 좁힘: ([(자리, 멈췄나)], 뺀 자리)"""
        got, cut = self._look(p, e, a, b, f, ways, rules)
        fine, seen, T = [], [], abs(p.lim(e)[1] - p.lim(e)[0])
        for q in got:
            if fine and q["F"] < max(WATCH * PINCH_LIM, 0.75 * fine[0][0]["F"]) or len(fine) >= 5:
                break
            if any(math.dist(q["c"], o["c"]) < 2.0 and q["pair"] == o["pair"] and abs(q["t"] - o["t"]) < 0.02 * T and q["F"] < o["F"] * 0.97 for o in seen):
                continue                                              # 같은 자리의 더 약한 놀음
            seen.append(q)
            fine.append(self._peak(p, e, q, rules))
        if fine:                                                      # 가장 센 자리에서 놀음의 사이(반씩)도
            best, _ = max(fine, key=lambda q: q[0]["F"])
            if best["F"] > 0.75 * PINCH_LIM and any(any(v) for v in (*best["play"][0:2],)):
                for sa, sb in ((0.5, 0.5), (0.75, 0.75)) if not (any(best["play"][0]) and any(best["play"][1])) else ((0.5, 1.0), (1.0, 0.5), (0.5, 0.5), (0.75, 0.75)):
                    w = (tuple(sa * v for v in best["play"][0]), tuple(sb * v for v in best["play"][1]))
                    fine.append(self._peak(p, e, {**best, "play": w}, rules))
        return fine, cut

    def _sure(self, over, most=400):
        """뺀 자리마다 confirm 을 부름(같은 길에서 가운데가 0.5 mm, 자세가 1퍼센트 안에 있는 것은 한 번만). 자리가 most 보다 많으면 다 못 본 것이니 거짓"""
        if not over or self.confirm is None:
            return [not over]
        done = []
        for c in sorted(over, key=lambda c: -c["F"]):
            T = 0.01 * max(abs(c["span"]), 1e-9)
            if any(d["path"] == c["path"] and d["e"] == c["e"] and math.dist(d["center"], c["center"]) < 0.5 and abs(d["tin"] - c["tin"]) < T for d in done):
                continue
            if len(done) >= most or not self.confirm(c):
                return [False]
            done.append(c)
        return [True]

    def run(self, part=0, of=1):
        """part 번째 몫을 셈(of 로 나눔). 번호 파일의 JOBS 에 넣기 좋게 pickle 되는 dict 를 돌려줌. 다 모아 merge 로"""
        top, cuts, bad, looked = {}, {}, [], 0
        self._memo = {}
        for n, (i, e, f, a, b) in enumerate(self.units()):
            if n % of != part:
                continue
            p, ways = self.paths[i], self.combos(a, b, e)
            looked += len(ways)

            def go(rules):
                if p.hold is None:                                    # noqa: B023
                    return self._pair(p, e, a, b, f, ways, rules)     # noqa: B023
                s0, s1, m, _ = p.hold                                 # noqa: B023
                cuts_, V = [], {}

                def v(s):
                    s = round(float(s), 5)
                    if s not in V:
                        g, c = self._look(p.at(s), e, a, b, f, ways, rules)      # noqa: B023
                        V[s] = max((q["F"] for q in g), default=0.0)
                        cuts_.extend(c)
                    return V[s]
                S, h = np.linspace(s0, s1, m + 1), (s1 - s0) / m
                for s in S:
                    v(s)
                for _ in range(4):
                    h /= 2
                    k = sorted(V)
                    k = [s for j, s in enumerate(k) if V[s] >= max(V[k[max(j - 1, 0)]], V[k[min(j + 1, len(k) - 1)]])]
                    for s in sorted(k, key=lambda s: -V[s])[:3]:
                        if V[s] > WATCH * PINCH_LIM:
                            for x in (s - h, s + h):
                                if s0 <= x <= s1:
                                    v(x)
                best = sorted(V, key=lambda s: -V[s])[:2]
                got = [self._pair(p.at(s), e, a, b, f, ways, rules) for s in best if V[s] > 0]      # noqa: B023
                return [q for g, _ in got for q in g], cuts_
            fine, _ = go(False)
            if not fine:
                continue
            q, ok = max(fine, key=lambda q: q[0]["F"])
            ok = all(o for s, o in fine if s["F"] > 0.9 * q["F"])
            rec = dict(strict=q, ok=ok, F=q["F"], spot=q)
            if self.rules and q["F"] >= PINCH_LIM:
                fine2, cut = go(True)
                s, ok2 = max(fine2, key=lambda q: q[0]["F"]) if fine2 else (dict(q, F=0.0), True)
                rec.update(F=s["F"], spot=s, ok=ok2)
                over = [c for c in cut if c["F"] >= PINCH_LIM]
                sure = self._sure(over)
                key = tuple(sorted((a, b))), f
                old = cuts.get(key, dict(n=0, F=0.0, sure=True))
                w = max(over, key=lambda c: c["F"], default=None)
                cuts[key] = dict(n=old["n"] + len(over), F=max(old["F"], w["F"] if w else 0.0), sure=old["sure"] and all(sure), spot=w if w and w["F"] > old["F"] else old.get("spot"))
            if not rec["ok"]:
                bad.append((rec["spot"]["pair"], p.name, e, f, rec["F"]))
            key = tuple(sorted((a, b))), f, e
            if key not in top or rec["F"] > top[key]["F"]:
                top[key] = {**rec, "strictF": max(q["F"], top.get(key, {}).get("strictF", 0.0))}
            else:
                top[key]["strictF"] = max(top[key]["strictF"], q["F"])
        return dict(top=top, cuts=cuts, bad=bad, looked=looked, faults=self.faults() if part == 0 else [])

    def merge(self, parts):
        """run 의 몫들을 합쳐 판정: dict(ok, F16, F10, rows 센 차례의 표, cuts 뺀 자리, faults, bad 안 멈춘 값, text 검사 글)"""
        top, cuts, bad, looked, faults = {}, {}, [], 0, []
        for r in parts:
            for k, v in r["top"].items():
                if k not in top or v["F"] > top[k]["F"]:
                    top[k] = {**v, "strictF": max(v["strictF"], top.get(k, v)["strictF"])}
                else:
                    top[k]["strictF"] = max(v["strictF"], top[k]["strictF"])
            for k, v in r["cuts"].items():
                o = cuts.get(k)
                cuts[k] = v if o is None else dict(n=o["n"] + v["n"], F=max(o["F"], v["F"]), sure=o["sure"] and v["sure"], spot=(v if v["F"] > o["F"] else o)["spot"])
            bad, looked, faults = bad + r["bad"], looked + r["looked"], faults + r["faults"]
        rows = sorted((dict(pair=k[0], fing=k[1], e=k[2], F=v["F"], strict=v["strictF"], ang=v["spot"]["ang"], at=v["spot"]["at"], path=v["spot"]["path"], t=v["spot"]["t"], play=v["spot"]["play"], amin=v["spot"]["amin"], ok=v["ok"]) for k, v in top.items()), key=lambda r: -r["F"])
        best = lambda f, key="F", e=None: max((r[key] for r in rows if r["fing"] == f and e in (None, r["e"])), default=0.0)      # noqa: E731
        far = [b for b in bad if b[4] > 0.9 * PINCH_LIM]
        ok = not faults and not far and best("16") < PINCH_LIM and best("10") < PINCH_LIM and all(c["sure"] for c in cuts.values())
        res = dict(ok=ok, F16=best("16"), F10=best("10"), strict16=best("16", "strict"), strict10=best("10", "strict"), rows=rows, cuts=cuts, faults=faults, bad=bad, looked=looked)
        res["text"] = self.say(res)
        return res

    def say(self, r):
        """검사 글 한 줄"""
        nm = {0.0: "그린 대로", 0.3: "둘레로 0.3 mm 클 때", -0.3: "0.3 mm 작을 때"}

        def one(f, e):
            q = next((x for x in r["rows"] if x["fing"] == f and x["e"] == e), None)
            if q is None:
                return f"{nm.get(e, e)} 끼는 자리 없음"
            pl = "" if not any(any(v) for v in q["play"]) else ", 놀음 " + "·".join("(" + ", ".join(f"{x:.2f}" for x in v) + ")" for v in q["play"])
            return f"{nm.get(e, f'윤곽 {e:+g}')} {q['pair'][0]}~{q['pair'][1]} {q['F']:.1f} 뉴턴(벌어진 각 {q['ang']:.0f}도, {q['path']} {q['t']:.1f}{pl})"
        t = "지름 16: " + "; ".join(one("16", e) for e in self.errors) + ". 가는 손가락: " + "; ".join(one("10", e) for e in self.errors)
        t += f". 두 몸을 바꿔 두 번, 놀음 {r['looked']}가지, 센 자리는 몸 {FINE_T:g} mm·{FINE_A:g}도 걸음까지 좁히고 반씩 더 줄여 값이 멈추는지 봄"
        if r["cuts"]:
            t += ". 규칙으로 뺀 자리: " + "; ".join(f"{k[0][0]}~{k[0][1]} 지름 {k[1]} {c['n']}곳 가장 센 것 {c['F']:.1f} 뉴턴({c['spot']['why'] if c.get('spot') else ''}{'' if c['sure'] else ', 입체로 확인 안 됨'})" for k, c in r["cuts"].items())
        else:
            t += ". 뺀 자리 없음(제 몸의 좁은 홈 속이라 들어가는 지름의 손가락이 0.3 mm 넘게 걸려 못 붙는 점은 처음부터 안 봄)"
        if self.skip:
            t += ". 셈 안 한 짝: " + ", ".join(f"{'~'.join(sorted(k))}({v})" for k, v in self.skip.items())
        if self.no_play:
            t += ". 놀음을 안 본 것: " + ", ".join(f"{k}({v})" for k, v in self.no_play.items())
        why = [f"「{p.name}」 {p.same}" for p in self.paths if p.same]
        if why:
            t += ". 오차마다 같은 길: " + ", ".join(why)
        if r["faults"]:
            t += ". 셈의 잘못: " + "; ".join(r["faults"])
        if r["bad"]:
            t += ". 값이 안 멈춘 자리: " + "; ".join(f"{a[0]}~{a[1]} {F:.1f}" for a, _, _, _, F in r["bad"][:4])
        return t


LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1      # 층 사이 9.09, 층과 나란한 굽힘 13.6, 꼬치 31.8
WALL, SKIN = 1.6, 1.2                                 # 벽 4겹, 위아래 껍데기
KT_HOLE = 3.0                                         # 가로 꼬치 구멍 가장자리: 남은 단면의 굽힘 응력의 몇 배(작은 구멍의 이론값. 큰 구멍은 이보다 작으므로 센 쪽)
KT_ROOT = 1.5                                         # 둥글리지 않은 뿌리의 바닥값(n239·n255 와 같음)


def wmod(d, bore=0.0):
    """속까지 찬 둥근 막대(지름 d, 속 구멍 bore)의 단면 계수 mm3"""
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def tube(r, b=0.0):
    """반지름 r, 속 구멍 반지름 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만 mm3"""
    if b <= 0.0:
        return wmod(2 * r, 2 * max(r - WALL, 0.0))
    if r - b <= 2 * WALL + 1e-6:
        return wmod(2 * r, 2 * b)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


def slab(w, t, tw=WALL, ts=SKIN):
    """폭 w, 두께 t 판(눕혀 뽑음)의 단면 계수: 옆벽 tw 와 위아래 껍데기 ts 만 mm3. tw = 0 이면 껍데기만"""
    wi, ti = max(w - 2 * tw, 0.0), max(t - 2 * ts, 0.0)
    return (w * t ** 3 - wi * ti ** 3) / (6 * t)


def zmod_axis(g, a=0.0):
    """단면 윤곽 g 를 a 도 돌린 뒤 x 축 둘레로 굽힐 때의 단면 계수(약한 가장자리) mm3"""
    g, iy, ar, sy = affinity.rotate(g, a, origin=(0, 0)), 0.0, 0.0, 0.0
    for p in getattr(g, "geoms", [g]):
        if p.is_empty or p.geom_type != "Polygon":
            continue
        p = orient(p)
        for r in (p.exterior, *p.interiors):
            c = shapely.get_coordinates(r)
            x0, y0, x1, y1 = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
            k = x0 * y1 - x1 * y0
            ar, sy, iy = ar + k.sum() / 2, sy + ((y0 + y1) * k).sum() / 6, iy + ((y0 * y0 + y0 * y1 + y1 * y1) * k).sum() / 12
    cy = sy / ar
    return float((iy - ar * cy * cy) / max(g.bounds[3] - cy, cy - g.bounds[1]))


def shell(g, t=WALL):
    """단면에서 벽 t 만 남긴 것"""
    return g.difference(g.buffer(-t))


def drilled(r, b, hole_d, off=0.0):
    """기둥(반지름 r, 속 구멍 b)을 지름 hole_d 의 가로 꼬치 구멍이 지나는 높이의 (단면 계수의 약한 쪽 mm3, 넓이 mm2). off: 가운데에서 비켜난 거리(있으면 양쪽 둘)"""
    q = Point(0, 0).buffer(r, 48).difference(Point(0, 0).buffer(b, 48) if b else Point(99, 99).buffer(0.01))
    q = q.difference(unary_union([box(-99, s - hole_d / 2, 99, s + hole_d / 2) for s in {-off, off}]))
    if r - b > 2 * WALL:
        q = shell(q)
    return min(zmod_axis(q, a) for a in (0.0, 45.0, 90.0, 135.0)), float(q.area)


def hole_stress(M, r, b, hole_d, off=0.0, F=0.0, kt=KT_HOLE):
    """가로 꼬치 구멍 가장자리의 층 사이 응력 MPa: 굽힘 M(N mm)과 당김 F(N). 단면의 평균 응력(옛 식)이 아니라 구멍 가장자리에 모인 값.
    꼬치가 구멍 끝을 직접 미는 짐이면 이것으로도 모자람(240 검토: 입체 유한 요소로 평균의 2~3배) — 꼬치가 받는 힘을 F 와 M 에 다 넣을 것"""
    z, a = drilled(r, b, hole_d, off)
    return kt * (abs(M) / z + abs(F) / a)


def post_stress(M, r, b=0.0, F=0.0, kt=KT_ROOT):
    """기둥 단면의 층 사이 응력 MPa: 굽힘 M(N mm), 앞으로 당김 F(N). kt: 뿌리·단차에서 모이는 배"""
    a = math.pi * (r * r - b * b) if b and r - b <= 2 * WALL else math.pi * (r * r - (r - WALL) ** 2)
    return kt * abs(M) / tube(r, b) + abs(F) / a


def skewer(F, span, d, kind="두 끝"):
    """대나무 꼬치(지름 d)의 굽힘 응력 MPa. kind: "두 끝" 양쪽에 걸치고 가운데를 F 로 / "외팔" 한쪽만 물고 span 앞을 F 로 / "고르게" 양쪽에 걸치고 고르게 / "틈" 두 면 사이의 틈 span 을 꼬치가 밀려 건너감(두 끝이 물림)"""
    M = {"두 끝": F * span / 4, "외팔": F * span, "고르게": F * span / 8, "틈": F * span / 2}[kind]
    return M / (math.pi * d ** 3 / 32)


def shell_cut(m, x):
    """눕혀 뽑는 입체 m(manifold)을 +x 쪽 x 자리에서 자른 단면(가로 = 앞뒤의 반대, 세로 = y)에서 옆벽 4겹과 위아래 껍데기만 남긴 것"""
    q = K.D.man_slice(m.rotate((0.0, -90.0, 0.0)), float(x)).buffer(0)
    n = q.buffer(-SKIN)
    return q.difference(n.intersection(affinity.translate(n, 0.0, WALL - SKIN)).intersection(affinity.translate(n, 0.0, SKIN - WALL)))


MUS = (0.2, 0.3, 0.5, 0.77)
LOCK_NEED = 0.77 * 1.1
HAND_LIM = 6.67
MU_TOP = 4.0                                          # 이보다 커도 안 잠기면 4 로 적음


def first_lock(ok, top=MU_TOP, step=0.05):
    """ok(mu) 가 처음으로 거짓이 되는 마찰. 작은 쪽부터 step 씩 올라가며 찾고(중간에 잠겼다 풀리는 것도 놓치지 않음) 그 사이를 반씩 좁힘"""
    a = 0.0
    if not ok(1e-6):
        return 0.0
    for m in np.arange(step, top + 1e-9, step):
        if not ok(float(m)):
            lo, hi = a, float(m)
            for _ in range(14):
                q = (lo + hi) / 2
                lo, hi = (q, hi) if ok(q) else (lo, q)
            return lo
        a = float(m)
    return top


FING_D, FING_L, FING_NEED = 16.0, 15.0, 13.2          # 손잡이를 쥔 손가락의 지름과 길이, 다른 것과 떨어져야 할 거리
BUILD_LIM = 480.0                                     # 빌드 시간(CPU 합의 반) 초
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]      # 26방향


class Rows:
    """검사 줄 모음. rows.add(이름, 맞나, 글): 「-」 를 「빼기 」로 바꾸고, 쓰면 안 되는 기호가 있으면 멈춤"""
    BAD = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")

    def __init__(self):
        self.rows = []

    def add(self, name, ok, text):
        name, text = name.replace("-", "빼기 "), text.replace("-", "빼기 ")
        q = [s for s in self.BAD if s in name + text]
        if q:
            raise ValueError(f"검사 글에 기호 {q}: {name}")
        self.rows.append(K.row(name, bool(ok), text))

    def stress(self, table, name="부러지지 않음", note=""):
        """table [(이름, 응력, 한계)] 또는 [(이름, plane_fe·post_fe 의 결과)]: 하나라도 넘거나 유한 요소 값이 안 멈추면 틀림"""
        ok, out = True, []
        for t in table:
            if isinstance(t[1], dict):
                ok &= t[1]["ok"]
                out.append(f"{t[0]} {t[1]['text']}(한계 {t[1]['lim']:.1f})")
            else:
                ok &= bool(t[1] <= t[2])
                out.append(f"{t[0]} {t[1]:.2f}(한계 {t[2]:.1f})")
        self.add(f"{name}(한 손 {HOLD:g} 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", ok, (note + ". " if note else "") + "벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(out))

    def pinch(self, r, name="손가락 끼임"):
        """Pinch.merge 의 결과"""
        self.add(f"{name}(공통 셈, 점마다): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래", r["ok"], r["text"])

    def pegs(self, pull, n):
        """anchor_pull 의 결과. n: 꼬치 수"""
        self.add(f"받침 꼬치 {n}개가 안 뽑힘: 하나에 {PEG_LIM:.1f} 뉴턴 아래(한 손 {HOLD:g} 뉴턴, 비스듬한 쪽까지 26방향)", max(pull.values()) <= PEG_LIM, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in pull.items()))

    def build(self, cpu):
        """run_jobs 가 잰 일꾼 CPU 시간과 지금 이 파이썬의 CPU 시간. check() 의 맨 끝에 부를 것"""
        t = (cpu + time.process_time()) / 2
        self.add(f"빌드 시간 {BUILD_LIM:g}초 아래(일꾼들의 CPU 시간 합을 둘로 나눔)", t <= BUILD_LIM, f"{t:.0f}초(일꾼 {cpu:.0f}초, 묶는 파이썬 {time.process_time():.0f}초의 반. 그림을 그리는 시간은 뺌)")


def run_jobs(file, jobs, groups=()):
    """번호 파일 file 을 python file --job "[식, ...]" 으로 다시 불러 오래 걸리는 셈을 나눠 맡김. jobs: 식(글)들, groups: 한 파이썬이 이어서 할 묶음(같은 입체를 쓰는 셈).
    한 번에 MM507_JOBS(기본 2)개씩. 돌려줌 ({식: 값}, 일꾼 CPU 시간 합 초). 번호 파일의 맨 끝에는 if __name__ == "__main__": X.job_main(globals())"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    todo = [(j,) for j in jobs if not any(j in g for g in groups)] + [tuple(g) for g in groups]

    def one(g):
        q = subprocess.run([sys.executable, os.path.abspath(file), "--job", f"[{', '.join(g)}]"], stdout=subprocess.PIPE, env=env)
        if q.returncode:
            raise RuntimeError(f"나눠 맡긴 셈이 멈춤: {g}")
        return pickle.loads(q.stdout)
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS", "2"))) as ex:
        got = list(ex.map(one, todo))
    return {j: v for g, (vals, _) in zip(todo, got) for j, v in zip(g, vals)}, sum(t for _, t in got)


def job_main(space):
    """번호 파일의 맨 끝에서: 일꾼으로 불렸으면 맡은 식을 셈해 (값들, CPU 초)를 내보냄. 셈하다 찍는 글은 오류 창으로 보냄"""
    if sys.argv[1:2] == ["--job"]:
        out, sys.stdout = sys.stdout.buffer, sys.stderr
        vals = eval(sys.argv[2], space)
        out.write(pickle.dumps((vals, time.process_time())))
        out.flush()


def anchor_pull(foot, pegs, points, more=None, force=HOLD, z0=0.0):
    """한 손 force 가 26방향으로 걸릴 때 꼬치 하나가 받는 가장 큰 뽑는 힘 N {이름: 값}. 발의 볼록 껍질 모서리마다 그 모서리를 디디고 젖혀지는 것으로 봄(꼬치의 몫은 모서리에서 떨어진 거리에 비례).
    foot: 뒤판에 닿는 발의 평면 윤곽(도형이나 점들), pegs [(x, y)], points {이름: [(x, y, z), ...]}, z0: 뒤판 앞면의 z. more {이름: [[(자리, 힘), ...], ...]}: 함께 걸리는 힘들"""
    if not hasattr(foot, "convex_hull"):
        foot = MultiPoint(foot)
    hull = shapely.get_coordinates(orient(foot.convex_hull.simplify(0.3)).exterior)[:-1]
    pegs, nx = np.array(pegs, float), np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    base = np.concatenate([hull, np.full((len(hull), 1), z0)], 1)

    def one(fs):
        M = sum((np.cross(np.array([p], float) - base, np.array(d, float))[:, :2] * e).sum(1) for p, d in fs)
        return max(float((np.maximum(M, 0.0) * share).max()), max(sum(d[2] for _, d in fs), 0.0) / len(pegs))
    out = {nm: max(one([(p, force * np.array(d))]) for p in ps for d in DIRS) for nm, ps in points.items()}
    out.update({nm: max(one(fs) for fs in q) for nm, q in (more or {}).items()})
    return out


def bb_hit(a, b, gap=0.0):
    """겉 상자끼리 gap 안에 드는가"""
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - gap <= q[i + 3] and q[i] - gap <= p[i + 3] for i in range(3))


def hit(a, b):
    """겹친 부피 mm3"""
    return float((a ^ b).volume()) if bb_hit(a, b) else 0.0


def gap_of(a, b, far=6.0):
    """두 입체의 가장 가까운 거리(far 보다 멀면 far)"""
    return float(a.min_gap(b, far)) if bb_hit(a, b, far) else far


def overlap(statics, movers, poses, skip=()):
    """모든 자세에서 모든 쌍의 겹침: (최대 부피, 어느 짝, 자세 수). statics {이름: 입체}, movers(자세) → {이름: 입체}, skip: 안 보는 짝 [{가, 나}](까닭을 검사 글에)"""
    worst, who, no = 0.0, "", [frozenset(s) for s in skip]
    for x, y in itertools.combinations(statics, 2):
        v = 0.0 if frozenset((x, y)) in no else hit(statics[x], statics[y])
        if v > worst:
            worst, who = v, f"{x}~{y}"
    for s in poses:
        m = movers(s)
        for x, y in [*itertools.product(m, statics), *itertools.combinations(m, 2)]:
            v = 0.0 if frozenset((x, y)) in no else hit(m[x], statics[y] if y in statics else m[y])
            if v > worst:
                worst, who = v, f"{x}~{y}(자세 {s})"
    return worst, who, len(poses)


def first_stop(m, others, d=(0.0, 0.0, 1.0), top=4.0):
    """빠짐 막힘: d 쪽으로 0.05 mm 씩 옮겨 처음 닿는 거리와, 거기서 0.4 mm 더 갔을 때 겹친 부피(0 보다 크면 막힘). 닿지 않으면 (top, 0)"""
    mv = lambda t: m.translate(tuple(t * x for x in d))                       # noqa: E731
    for t in np.arange(0.0, top, 0.05):
        if sum(hit(mv(t), o) for o in others) > 1e-3:
            return float(t), sum(hit(mv(t + 0.4), o) for o in others)
    return top, 0.0


def cyl(r, z0, z1, x=0.0, y=0.0, n=32):
    """세운 원기둥(둘레를 밖에서 감싸는 n 모)"""
    return K.prism(shapely.Point(x, y).buffer(r / math.cos(math.pi / n), n // 4), z0, z1)


def slide_in(m, others, d, length, step=1.0):
    """조립: d 쪽 length mm 앞에서 제자리로 밀어 넣는 동안 겹친 부피의 최대"""
    return max(max([hit(m.translate(tuple(float(t) * x for x in d)), o) for o in others] or [0.0]) for t in np.arange(0.0, length + 0.01, step))


def assembly(cur, todo):
    """조립 순서대로 끼울 때의 겹침 [(이름, 최대 부피)]. cur: 처음부터 있는 입체들, todo [(이름, 입체, 방향, 거리)] 또는 [(이름, 입체, 방향, 거리, 다음 방향, 거리)](옆에서 밀 것을 앞에서 가져올 때)"""
    cur, out = list(cur), []
    for nm, m, d, L, *more in todo:
        v = slide_in(m, cur, d, L)
        if more:
            v = max(v, slide_in(m.translate(tuple(L * x for x in d)), cur, *more))
        out.append((nm, v))
        cur.append(m)
    return out


def neck(g, top=6.0):
    """평면 모양에서 가장 얇은 살(목까지): 그 두께로 깎았다 불리면 없어지는 데가 생기는 가장 작은 두께 mm. 뾰족한 끝의 0.3 mm2 안쪽은 안 봄"""
    lost = lambda t: g.difference(g.buffer(-t / 2).buffer(t / 2 + 0.02)).area > 0.3 + 0.12 * t * t * _corners(g)      # noqa: E731
    lo, hi = 0.0, top
    if not lost(hi):
        return top
    for _ in range(9):
        t = (lo + hi) / 2
        lo, hi = (lo, t) if lost(t) else (t, hi)
    return hi


def _corners(g):
    n = 0
    for r in [r for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" for r in (p.exterior, *p.interiors)]:
        c = shapely.get_coordinates(r)[:-1]
        t = np.roll(c, -1, 0) - c
        a = np.arctan2(t[:, 1], t[:, 0])
        n += int((np.abs((a - np.roll(a, 1) + math.pi) % (2 * math.pi) - math.pi) > 0.5).sum())
    return n


def walls(m, step=0.5):
    """뽑는 자세의 입체를 step mm 높이마다 잘라 (구멍과 구멍·바깥 사이의 가장 얇은 살, 목까지 본 가장 얇은 살과 그 높이). 첫째가 2.0 이상이어야 하고, 둘째가 2 보다 작으면 그 자리를 눈으로 볼 것"""
    b, w, nk, z = m.bounding_box(), 99.0, (99.0, 0.0), 0.25
    while z < b[5] - b[2]:
        s = K.D.man_slice(m, b[2] + z)
        if not s.is_empty:
            w = min(w, K.min_wall(s) or 99.0)
            if round(z / step) % 4 == 0:
                nk = min(nk, (neck(s), round(z, 2)))
        z += step
    return w, nk


def overhang(m):
    """45도 넘게 뜬 면의 넓이 mm2(출력판에 닿는 면은 빼고). 1 보다 작아야 함"""
    t = K.to_mesh(m)
    z0 = float(m.bounding_box()[2])
    return float(t.area_faces[(t.face_normals[:, 2] < -0.72) & (t.triangles_center[:, 2] > z0 + 0.05)].sum())


def watertight(m):
    """STL 로 내보냈다 읽어도 물샐틈없는가"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def print_rows(rows, parts):
    """번호 파일의 PARTS 로 살 두께와 출력 검사 두 줄을 넣음"""
    W, ok, msg = {}, True, []
    for p in parts:
        m, nm = p["make"](), p["label"].split("(")[0]
        W[nm] = walls(m)
        b, oh, wt = m.bounding_box(), overhang(m), watertight(m)
        ok &= wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msg.append(f"{nm} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(w for w, _ in W.values()) >= K.MIN_WALL, ", ".join(f"{k} " + ("구멍 없음" if w > 90 else f"{w:.2f}") + (f"(목 {n:.1f}, 높이 {z:g})" if n < 2.0 else "") for k, (w, (n, z)) in W.items()))
    rows.add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msg))


def visible(P, solids, eye):
    """점마다 눈에서 곧게 그은 줄이 입체에 안 막히는가(세모마다 셈. 점은 제 겉면에서 0.05 mm 띄워 줄 것)"""
    tri = np.concatenate([(lambda q: np.asarray(q.vert_properties, float)[:, :3][np.asarray(q.tri_verts)])(m.to_mesh()) for m in solids])
    o, out, P = np.array(eye, float), [], np.asarray(P, float)
    z = P.mean(0) - o
    z = z / np.linalg.norm(z)
    x = np.cross(z, (0.3, 0.9, 0.1))
    x = x / np.linalg.norm(x)
    flat = lambda v: (v @ np.stack([x, np.cross(z, x)], 1)) / np.maximum(v @ z, 1e-9)[..., None]      # noqa: E731  눈에서 본 그림판 위의 자리
    t0 = flat(tri - o)
    side, lo, hi, F = ((tri - o) @ z).min(1) <= 1e-6, t0.min(1) - 1e-6, t0.max(1) + 1e-6, flat(P - o)
    for k, (p, f) in enumerate(zip(P, F)):
        if k % 16 == 0:
            g = np.nonzero(side | ((lo <= F[k:k + 16].max(0)) & (F[k:k + 16].min(0) <= hi)).all(1))[0]
        w = tri[g[side[g] | ((lo[g] <= f) & (f <= hi[g])).all(1)]]
        a, e1, e2, d = w[:, 0], w[:, 1] - w[:, 0], w[:, 2] - w[:, 0], p - o
        h = np.cross(d, e2)
        det = (e1 * h).sum(1)
        ok = np.abs(det) > 1e-12
        inv = np.where(ok, 1.0 / np.where(ok, det, 1.0), 0.0)
        s = o - a
        u, q = (s * h).sum(1) * inv, np.cross(s, e1)
        v, t = q @ d * inv, (e2 * q).sum(1) * inv
        out.append(not bool((ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-6) & (t < 1 - 0.04 / np.linalg.norm(d))).any()))
    return np.array(out)


def seen(items, solids, poses, eye):
    """요점이 원본 눈 자리에서 보이는 몫: {이름: (한 바퀴 평균, 가장 가려질 때)}. items {이름: 자세 → 점들}, solids(자세) → 입체들(뒤판·바닥판은 빼도 됨), poses: 한 바퀴를 고르게 나눈 자세. 평균이 0.5 이상이어야 함"""
    got = {nm: [] for nm in items}
    for s in poses:
        m = solids(s)
        for nm, f in items.items():
            P = f(s)
            if len(P):
                got[nm].append(float(visible(P, m, eye).mean()))
    if any(not v for v in got.values()):
        raise ValueError("볼 점이 하나도 없는 요점이 있음")
    return {nm: (float(np.mean(v)), min(v)) for nm, v in got.items()}


# ═════════════════ 손가락 끼임 ═════════════════
def rt_of(e):
    """윤곽이 한쪽으로 e 통통하면 막대의 밑면과 도르래가 저마다 e 커져 막대가 그만큼 높이 앉음"""
    return RT + 2 * e


def nip_bodies(e=0.0):
    fat = lambda g: g.buffer(e, 16) if e else g                             # noqa: E731
    win = unary_union([box(x - SLW / 2, -RT - SLH, x + SLW / 2, -RT + SLH).intersection(corner(14.1)) for x in SLOTS])
    b = {
        "뒤판": ("fix", box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), 0.0),
        "바닥판": ("fix", box(-115.0, -10.0, 115.0, K.BASE_TOP), 60.0),
        "받침판": ("fix", unary_union([fat(base_plan()), circ(RDR + GD + 0.31, D, 96)]), ZS1),      # 원판의 가운데는 받침판과 한 면(flush 가 확인): 손끝이 걸릴 턱이 없음
        "도르래 못": ("fix", fat(circ(RH, O)), ZR + ROZ[2]),
        "원판의 테": ("W", fat(circ(RW, n=96)), ZW1),
        "핀": ("W", fat(circ(RP, (RC, 0.0))), ZPT),
        "막대": ("R", fat(rod_out().intersection(box(-200.0, -99.0, XST, 99.0)).difference(win)), ZR + CVT),
        "막대의 핀 고리": ("R", fat(rod_out().intersection(box(XST - 0.5, -99.0, 99.0, 99.0))), ZR + EYE_T),
        "받침 도르래": ("T", fat(circ(RF, n=64)), ZR + ROZ[2]),
    }
    return b


def flush():
    """원판의 가운데와 받침판의 앞면 높이 차이(원판이 앞뒤 틈만큼 다 밀렸을 때), 그 사이 홈의 폭(0.3 mm 씩 홀쭉할 때), 가는 손끝(지름 7.5)이 그 홈에 들어가는 깊이"""
    w = GD + 0.6
    return abs(ZS1 - ZD1) + max(ZW0, ZS0 - ZW1), w, 3.75 - math.sqrt(3.75 ** 2 - (w / 2) ** 2)


HANDS = [("W", (RW, 0.0)), ("R", (-RODL, 0.0)), ("R", (REY, 0.0))]           # 손이 미는 자리: 원판의 테, 막대의 두 끝(자세마다 가장 많이 가는 것)


def nip():
    def way(t, e):
        s = state(t, rt_of(e))
        return {"W": (t, D), "R": (s["al"], s["A"]), "T": (roller_deg(t % 360.0), O)}
    path = Path("원판이나 막대를 잡고 돌림", way, 0.0, 360.0, "loop", hand=HANDS)
    hub, pin = K.TURN_ALLOW / 2 + 0.05, GP_ + K.TURN_ALLOW / 2 + 0.05
    return Pinch(nip_bodies, [path], plays={"W": [(0.0, hub, 0.0), (0.0, -hub, 0.0), (0.0, 0.0, hub), (0.0, 0.0, -hub)],
                                            "R": [(0.0, pin, 0.0), (0.0, -pin, 0.0), (0.4, 0.0, pin), (-0.4, 0.0, pin), (0.4, 0.0, -pin), (-0.4, 0.0, -pin)],
                                            "T": [(0.0, GJ + GB, 0.0), (0.0, -GJ - GB, 0.0), (0.0, 0.0, GJ + GB), (0.0, 0.0, -GJ - GB)]})


# ═════════════════ 무게, 도르래 누르는 힘, 구름 ═════════════════
RHO_PLA, GRAV = 1.24e-6, 9.81                         # kg/mm3, m/s2


@lru_cache(None)
def mass_of(name):
    """(무게 kg, 무게중심 x, y, 무게중심 둘레의 관성 kg mm2). 속까지 찬 것으로"""
    d = {**rod_set(), "받침 도르래": roller_local(), "원판": wheel_local()}
    t = K.to_mesh(d[name])
    t.density = RHO_PLA if "꼬치" not in name and "빗장" not in name else 0.7e-6
    return t.mass, float(t.center_mass[0]), float(t.center_mass[1]), float(t.moment_inertia[2, 2])


def rod_mass(tip_heavy=False):
    """막대에 딸린 것 모두의 (무게, 가운데 x, y, 핀 둘레의 관성). tip_heavy: 막대 팔 쪽이 속 15퍼센트로 가볍게 뽑혀 무게가 먼 끝 쪽에 몰린 경우"""
    q = [mass_of(k) for k in rod_set()]
    if tip_heavy:
        t = K.to_mesh(rod_local() ^ mf.Manifold.cube((80.0, 60.0, 60.0)).translate((-69.9, -30.0, -1.0)))
        cut = 0.45 * t.volume * RHO_PLA
        q.append((-cut, float(t.center_mass[0]), float(t.center_mass[1]), -float(t.moment_inertia[2, 2]) * 0.45 * RHO_PLA))
    m = sum(v[0] for v in q)
    x, y = sum(v[0] * v[1] for v in q) / m, sum(v[0] * v[2] for v in q) / m
    return m, x, y, sum(v[3] + v[0] * (v[1] ** 2 + v[2] ** 2) for v in q)


def press(rps, tip_heavy=False, n=720):
    """막대가 도르래를 누르는 힘 N(자세마다), 도르래의 각가속도. 초에 rps 바퀴. 핀 둘레의 돌림힘 평형(마찰 없이)"""
    m, cx, cy, I = rod_mass(tip_heavy)
    w, h = 2 * math.pi * rps, 2 * math.pi / n
    S = [state(360.0 * i / n) for i in range(n)]
    al = np.unwrap(np.array([s["al"] * DEG for s in S]))
    th = np.array([roller_deg(360.0 * i / n) * DEG for i in range(n)])
    dd = lambda q: (np.roll(q, -1) - 2 * q + np.roll(q, 1)) / h ** 2 * w * w      # noqa: E731
    A2 = -w * w * RC * np.stack([np.cos(np.arange(n) * h), np.sin(np.arange(n) * h)], 1) * 1e-3      # m/s2
    x, y = np.cos(al) * cx - np.sin(al) * cy, np.sin(al) * cx + np.cos(al) * cy
    lam = np.array([s["lam"] for s in S])
    N = (-I * dd(al) * 1e-3 - x * m * GRAV - m * (x * A2[:, 1] - y * A2[:, 0])) / lam
    return N, dd(th)


def roll_report():
    """도르래가 구르나 미끄러지나: 막대가 도르래를 돌리는 데 드는 옆 힘 / 마찰로 줄 수 있는 옆 힘(1 보다 작으면 구름). {마찰: (천천히, 1초 한 바퀴, 1초 두 바퀴)}, 못의 마찰이 막대 밑면의 몇 배까지 커도 구르나"""
    mr, _, _, Ir = mass_of("받침 도르래")
    out, rj = {}, RJ + GJ + 0.3
    for mu in MUS:
        v = []
        for r in (0.0, 1.0, 2.0):
            N, a = press(r, True)
            v.append(float(((Ir * np.abs(a) * 1e-3 + mu * (N + mr * GRAV) * rj) / RHO / (mu * np.maximum(N, 1e-9))).max()))
        out[mu] = tuple(v)
    N, _ = press(0.0, True)
    return out, float((N * RHO / ((N + mr * GRAV) * rj)).min())


def press_rows():
    out = {}
    for h in (False, True):
        for r in (0.0, 1.0, 2.0):
            out[h, r] = [float(press(r, h, n)[0].min()) for n in (360, 720, 1440)]
    return out, rod_mass(False), rod_mass(True)


# ═════════════════ 손 힘과 잠김 ═════════════════
ZHB = (ZW0 + SK_BACK + SK_HUB) / 2                    # 원판 구멍이 꼬치를 미는 가운데 높이
R_HUB = K.TURN_D / 2 + 0.3


def turn_state(phi, mu, load, H=1.0, slant=0.0, weight=True):
    """핀이 phi 도일 때 테를 H N 으로 돌리는 데 (필요한 돌림힘 - 손이 주는 돌림힘) N mm. load: 먼 끝에서 움직임을 막는 짐 N. 모든 접촉에 같은 마찰, 가상 일과 힘 평형"""
    h = 1e-3
    a, s, b = state(phi - h / DEG), state(phi), state(phi + h / DEG)
    dv = lambda k: (np.array(b[k]) - np.array(a[k])) / (2 * h)              # noqa: E731
    da, dl, vt = float(dv("al")) * DEG, float(dv("lam")), dv("tip")
    m, cx, cy, _ = rod_mass(True)
    R = lambda q: np.array([math.cos(s["al"] * DEG) * q[0] - math.sin(s["al"] * DEG) * q[1], math.sin(s["al"] * DEG) * q[0] + math.cos(s["al"] * DEG) * q[1]])      # noqa: E731
    A, u = np.array(s["A"]), R((-1.0, 0.0))
    nrm = R((0.0, 1.0))
    F1, W = -load * vt / max(np.hypot(*vt), 1e-9), np.array([0.0, -m * GRAV if weight else 0.0])
    cr = lambda p, q: p[0] * q[1] - p[1] * q[0]                              # noqa: E731
    P, N, rj = np.zeros(2), 0.0, (RJ + GJ + 0.3) / RHO
    rp = RP + GP_ + 0.3
    for _ in range(40):
        slide = -np.sign(dl) * mu * abs(N) * rj * u                         # 도르래가 막대를 끄는 힘(구를 때는 못의 마찰만큼만)
        tq = mu * np.hypot(*P) * rp * (1 if (1 - da) > 0 else -1)          # 핀이 막대를 끄는 돌림힘
        N = (cr(R((cx, cy)), W) + cr(RODL * u, F1) + tq + cr(s["lam"] * u - HB * nrm, slide)) / s["lam"]
        P = -(W + F1 + N * nrm + slide)                                      # 핀이 막대에 주는 힘
    Q = -P
    need = -cr(A - np.array(D), Q) + mu * np.hypot(*P) * rp * abs(1 - da)
    need = max(need, 0.0) if load else need                                  # 무게가 돕는 것은 세지 않음
    c, t = math.cos(slant * DEG), math.sin(slant * DEG)
    rub = mu * ((np.hypot(*P) + H * c + 0.6) * R_HUB + np.hypot(*P) * (ZR + EYE_T - ZHB) + H * c * (ZW1 - ZHB) + H * t * RW * 2)      # 축 꼬치, 핀이 높아 기우는 것, 테를 미는 높이, 앞뒤로 비스듬히
    return need + rub - H * c * RW


def hand_need(phi, mu, load, slant):
    """테를 미는 손 힘 N. turn_state 가 손 힘에 곧게 비례하므로 두 값으로 풂. 잠기면 inf"""
    a, b = turn_state(phi, mu, load, 0.0, slant), turn_state(phi, mu, load, 1.0, slant)
    return a / (a - b) if a > b else math.inf


def need_table():
    """가장 나쁜 자세의 손 힘 N {마찰: {경우: 값}}. 짐 1 N 은 먼 끝에"""
    out = {}
    for mu in (*MUS, LOCK_NEED):
        out[mu] = {f"{'곧게' if q == 0 else '15도 비스듬히'}": max(hand_need(p, mu, 1.0, q) for p in range(0, 360, 5)) for q in (0.0, 15.0)}
    return out


def lock_table():
    """잠기기 시작하는 마찰. 테는 짐 없이 손 힘만으로, 그리고 먼 끝을 1 N 으로 막은 채"""
    rim_ = {("곧게" if q == 0 else "15도 비스듬히"): min(math.cos(q * DEG) * RW / (math.cos(q * DEG) * (R_HUB + ZW1 - ZHB) + math.sin(q * DEG) * RW * 2), MU_TOP) for q in (0.0, 15.0)}
    held = min(first_lock(lambda m: hand_need(p, m, 1.0, 15.0) < 100.0, top=2.0) for p in range(0, 360, 15))      # noqa: B023
    return rim_, held


def eye_lock():
    """테가 아니라 막대의 핀 고리를 손끝으로 밀 때 잠기기 시작하는 마찰 {경우: 값}(공통 셈 checks 의 접촉 목록). 고리 옆면의 가운데와 곧은 옆면의 맨 위에서, 곧게와 15도 비스듬히.
    닿는 자리: 원판 구멍의 앞뒤 끝, 테의 뒷면, 받침판에 덮인 테의 앞면(오른쪽에 드러난 데는 빼고)"""
    import checks as X
    out, r = {}, K.TURN_D / 2 + 0.3
    for p in range(0, 360, 30):
        pts = []
        for i in range(48):
            c, s = math.cos(i * math.pi / 24), math.sin(i * math.pi / 24)
            pts += [((r * c, r * s, z), (-c, -s, 0.0), K.TURN_ALLOW / 2) for z in (ZW0, SK_BACK + SK_HUB) if i % 2 == 0]
            pts.append(((RW * c, RW * s, ZW0), (0.0, 0.0, 1.0), ZW0))
            if abs((i * 7.5 + p + 180.0) % 360.0 - 180.0) >= OPEN:
                pts += [((q * c, q * s, ZW1), (0.0, 0.0, -1.0), ZS0 - ZW1) for q in (RDR + GD + 0.3, RW)]
        C = X.Contacts(pts, load=((0.0, -1.0, 0.0), (RC, 0.0, ZLK)), turn=(0.0, 0.0, 1.0))
        for nm, v in C.lock(X.pushes((RC, 0.0, ZR + EYE_T / 2), (RC, 0.0, ZR + EYE_T - EYE_C), (0.0, 1.0, 0.0))).items():
            nm = nm.split(" ")[0] + (" 곧게" if "곧게" in nm else " 15도 비스듬히")
            out[nm] = min(out.get(nm, 9.0), v)
    return out


def pin_hidden():
    """핀의 옆면에 손가락이 닿나: 핀의 앞 끝이 막대 고리의 앞면보다 낮은 양(막대가 가장 뒤로 갔을 때), 둘레의 틈이 가장 벌어졌을 때 거기로 가는 손끝(지름 7.5)이 들어가는 깊이"""
    w = 2 * GP_ + 0.6
    return EYE_T + ZSH - ZPT, 3.75 - math.sqrt(3.75 ** 2 - (w / 2) ** 2)


# ═════════════════ 응력 ═════════════════
def rod_section(x):
    """막대를 핀에서 x mm 떨어진 데서 자른 단면의 단면 계수 (앞뒤로 굽힐 때, 위아래로 굽힐 때)"""
    s = shell_cut(rod_local().rotate((0.0, 0.0, 180.0)), x)
    return zmod_axis(s, 90.0), zmod_axis(s, 0.0)


def rod_moment(x):
    """한 손 50 N 이 막대 아무 데나 걸릴 때 x 자리의 가장 큰 굽힘 N mm. 핀과 도르래(거리 lam)에 받쳐짐"""
    best = 0.0
    for lam in np.linspace(LMIN, LMAX, 9):
        for a in (*np.arange(5.0, lam, 5.0), RODL):
            if a <= lam:
                q = HOLD * min(x, a) * (lam - max(x, a)) / lam if x < lam else 0.0
            else:
                q = HOLD * (a - lam) * x / lam if x < lam else HOLD * max(a - x, 0.0)
            best = max(best, q)
    return best


def stress_rows():
    d, out = K.SKEWER_D, []
    f_end = HOLD * RODL / LMIN                                               # 먼 끝을 50 N 으로 당길 때 도르래가 받는 힘
    w = max((rod_moment(x) / rod_section(x)[i], x, i) for x in np.arange(12.0, 153.0, 1.5) for i in (0, 1))
    out.append((f"막대(핀에서 {w[1]:.0f} mm, {'앞뒤로' if w[2] == 0 else '위아래로'})", w[0], LIM_P))
    out.append(("핀을 감싼 고리(당김)", HOLD * 0.16 * (REY + RP + GP_) / 2 / (EYE_T * (REY - RP - GP_) ** 2 / 6), LIM_P))
    bar = SLP - SLW
    out.append(("덮개의 살(살 둘이 양 끝에 얹힌 것으로)", HOLD / 2 / 2 * (SLH - 4.0) / slab(bar, CVT - FLG - 0.15), LIM_P))
    lip = RHO + KEEP - RJ - 1.6
    out.append(("막대의 뒤 턱(도르래가 한쪽 턱만 걸 때, 폭 15)", f_end * lip / (6 * slab(15.0, LIP, 0.0) / 6), LIM_P))
    out.append(("도르래의 앞 테(막대를 앞으로 당길 때 한쪽 폭 15)", f_end * (RF - RHO + 0.3) / 2 / slab(15.0, ROZ[2] - ROZ[1], 0.0), LIM_P))
    dv = HOLD * (DV0 + DV / 2) / (6 * slab(30.0, 2.4, 0.0) / 6)
    out.append(("덮개 홈의 벽(한쪽에 다, 길이 30)", dv, LIM_X))
    out.append(("도르래 못(받침판 앞면에서 옆으로)", post_stress(f_end * (ZR + RAIL - ZS1), RJ, kt=1.0), LIM_X))
    out.append(("못 빗장 구멍(앞으로 당기기)", hole_stress(0.0, RJ, 0.0, K.FIT_D, F=f_end), LIM_X))
    out.append(("못 머리(뿌리에서 뜯김)", 1.5 * f_end / (2 * math.pi * RJ * 2.0) * math.sqrt(3), LIM_X))
    pull = 3 * f_end / (2 * math.pi * (6 * slab(1.0, ZS1 - ZS0, 0.0))) * (1.35 * math.log(20.0 / 10.0) + 1)
    out.append(("받침판의 앞 껍데기(못을 앞으로)", pull, LIM_P))
    b = 2 * (12.5 - RJ - GB)
    out.append(("받침판의 못 둘레(옆으로)", f_end * (ZR + RAIL - ZS0) / (b * ZS0 ** 2 / 6 * 0.8), LIM_X))
    e = HOLD * (RW + RW) / (RW * math.cos(OPEN * DEG) + RW) / 1.0
    out.append(("받침판의 오른쪽 모서리(원판의 테를 앞으로)", e * (GW + 3.0) / slab(12.0, ZS1 - ZS0), LIM_P))
    q = math.pi * (d / 2) ** 2
    out.append(("핀 빗장 꼬치", skewer(HOLD * math.sqrt(2), 2 * math.sqrt((RP + GP_) ** 2 - (-XLK - K.FIT_D / 2) ** 2), d, "두 끝"), LIM_SK))
    out.append(("못 빗장 꼬치", skewer(f_end / 2, 4.0, d, "외팔"), LIM_SK))
    out.append(("원판 축 꼬치", skewer(HOLD, ZHB, d, "외팔") + HOLD / q, LIM_SK))
    out.append(("덮개 꼬치(옆으로 잘림)", 4 / 3 * HOLD / q * math.sqrt(3), LIM_SK))
    return out


def pin_fe():
    """핀의 유한 요소(공통 셈 checks): 앞 끝을 50 N 으로 옆으로 미는 것과, 앞으로 당겨 빗장이 목의 한쪽(핀 축에서 6.4 mm)에 걸리는 것을 어느 쪽으로든 섞은 것. 가는 구멍이 촘촘한 곳은 속이 찬 것(0.8배)으로"""
    import checks as X
    t = np.linspace(0.0, math.pi / 2, 9)
    prof = [(RPS, ZD1), (RPS, ZSH), *[(RP + RFP - RFP * math.sin(a), ZSH + RFP - RFP * math.cos(a)) for a in t], *neck_prof()]
    zc, arm = ZPT - 1.4 - R_CORE, -XLK - SKN / math.sqrt(2)
    bore = [(ZW0 - 1.0, R_CORE), (zc, R_CORE), (zc + R_CORE, 0.02), (ZPT, 0.02)]
    M = lambda z: HOLD * np.where(z < ZLK + SKN, np.hypot(np.maximum(ZPT - z, 0.0), arm), np.maximum(ZPT - z, 0.0))      # noqa: E731
    r = X.post_fe(prof, bore, ZD1, ZW0, M, {"핀의 뿌리": (ZD1 + 0.1, ZN0), "핀의 목": (ZN0, ZPT - 1.0)}, pull=lambda z: np.where(z < ZLK + SKN, HOLD, 0.0), zone=[(0.0, VOIDS[-1][0] + 2.2, ZW0, ZD1), (0.0, RP - WALL, ZD1, VOIDS[0][2]), (0.0, RP - WALL, VOID_F[1], ZPT)])
    return {k: (v["ok"], v["s"], v["lim"], v["text"]) for k, v in r.items()}


def eye_fe():
    """빗장 구멍이 가로지르는 막대 고리의 옆모습(가로 = 막대 길이, 세로 = 앞뒤)의 평면 유한 요소: 막대의 팔을 붙들고 고리의 오른쪽 끝을 50 N 으로 앞이나 뒤로(빗장과 핀 밑의 턱이 나눠 받는 몫은 안 셈). 폭은 자리마다 핀 구멍을 뺀 참 폭"""
    import checks as X
    q, xs = rod_out().difference(circ(RP + GP_)), np.arange(-31.0, REY, 0.1)
    ws = np.array([max(q.intersection(box(x - 0.05, -40.0, x + 0.05, 40.0)).area / 0.1, 0.3) for x in xs])
    g = box(-30.0, 0.0, REY - 0.7, EYE_T).difference(affinity.translate(tear(K.FIT_D / 2), XLK, ZLK - ZR))
    r = [X.plane_fe(g, [("edge", (REY - 0.7, y), (0.0, c * HOLD), 1.0)], [(box(-31.0, -1.0, -22.0, 30.0), True, True)], lambda x, y: np.interp(x, xs, ws), lim=LIM_P, skin=False, near=2.0) for y, c in ((EYE_T - 1.0, 1.0), (1.0, -1.0))]
    r = max(r, key=lambda q: (not q["ok"], q["s"]))
    return r["ok"], r["s"], r["lim"], r["text"]


def rod_thick(x, y):
    """막대의 두께(평면 유한 요소용). 덮개가 끼는 홈 둘레는 덮개 자리 아래만"""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    p = shapely.points(x, y)
    dv = box(-200.0, CY0 - DV - GV, SX1 + 1.0, CY1 + DV + GV)
    t = np.where(x > XST, EYE_T, np.where(x < SX0 + 3.0, 6.0, CVT))
    t = np.where((x < SX1) & (x > SX0 + 3.0) & shapely.contains(dv, p), FLG, t)
    return np.where(shapely.contains(core_room(), p), LIP, np.where(shapely.contains(flange_room(), p), RAIL, t))


def rod_fe(way):
    """막대의 먼 끝을 50 N 으로 위나 아래로(도르래가 가장 가까울 때), 또는 길이 쪽으로 당길 때의 평면 유한 요소(공통 셈 checks). 덮개가 나눠 받는 몫은 안 셈"""
    import checks as X
    g = rod_out().difference(circ(RP + GP_)).difference(lip_slot())
    g = g.buffer(-1.0, 16).buffer(1.0, 16)
    c = {"위로": 1, "아래로": -1, "당김": 0}[way]
    if c:
        y = -RT - RHO - KEEP if c > 0 else 0.0                              # 위로 밀면 지킴이가, 아래로 밀면 얹히는 벽이 도르래에 닿음
        ld = [("edge", (-RODL + 4.0, 0.0), (0.0, c * HOLD), 3.0), ("bore", (0.0, 0.0), (0.0, c * HOLD * (RODL - LMIN) / LMIN), RP + GP_), ("edge", (-LMIN, y), (0.0, -c * HOLD * RODL / LMIN), 3.0)]
    else:
        ld = [("edge", (-RODL + 4.0, 0.0), (-HOLD, 0.0), 3.0), ("bore", (0.0, 0.0), (HOLD, 0.0), RP + GP_)]
    r = X.plane_fe(g, ld, [], rod_thick)
    return r["ok"], r["s"], r["lim"], r["text"]


def pegs_pull():
    P = [state(p) for p in range(0, 360, 10)]
    at = lambda s, x, y: (s["A"][0] + x * math.cos(s["al"] * DEG) - y * math.sin(s["al"] * DEG), s["A"][1] + x * math.sin(s["al"] * DEG) + y * math.cos(s["al"] * DEG))      # noqa: E731
    return anchor_pull(base_plan(), [K.hole(h) for h in H_B], {
        "막대의 먼 끝": [(*s["tip"], z) for s in P for z in (ZR, ZR + CVT)],
        "막대 상자": [(*at(s, x, y), ZR + CVT) for s in P[::3] for x in (SX0, SX1) for y in (SY0, SY1)],
        "핀 고리의 앞 끝": [(*pol(RC, a, D), ZR + EYE_T) for a in range(0, 360, 15)],
        "원판의 테": [(*pol(RW, a, D), z) for a in range(-45, 46, 15) for z in (ZW0, ZW1)]})


# ═════════════════ 틈·안 빠짐·조립 ═════════════════
def shifted(phi, dz=0.0, th=0.0):
    """막대를 앞뒤로 dz 옮긴 자세의 입체들"""
    return {k: (m.translate((0, 0, dz)) if k in rod_set() else m) for k, m in movers(phi).items()}


def over(k):
    """모든 짝의 겹침. k: 나눈 몫"""
    st = {**statics(), "뒤판": board_solid()}
    ps = range(k, 360, 8)
    w = overlap(st, movers, ps)
    z = max(overlap(st, lambda p: shifted(p, dz), ps[::3])[:2] for dz in (0.18, -0.18))      # noqa: B023
    return w, z


def room():
    """둘레로 0.3 mm 씩 통통하고 놀음이 가장 나쁠 때, 스치면 안 되는 짝의 남는 틈"""
    e, out = 0.3, {}
    c = [(-l, -RT + d) for l in (LMIN - 1.0, LMIN, 114.0, LMAX, LMAX + 1.0) for d in (0.0,)]
    big = lambda g: g.buffer(-e, 16)                                        # noqa: E731
    inside = lambda g, r, q: big(g).exterior.distance(Point(*q)) - r - e if big(g).contains(Point(*q)) else -9.0      # noqa: E731
    slip = GJ + GB + GP_ * 0.5
    out["도르래의 앞 테와 막대 상자"] = min(inside(flange_room(), RF, (x, y - 2 * e)) for x, y in c)
    low = core_room().bounds[1]
    out["도르래와 아래 지킴이"] = (-RT - RHO) - (low + e) - 3 * e              # 밑면에 얹힌 채: 벽 둘과 도르래 지름이 통통
    out["못과 막대 뒤 턱의 구멍"] = min(inside(lip_slot(), RJ, (x, y - 2 * e)) for x, y in c) - slip * 0.0
    out["핀과 막대 구멍"] = GP_ - 0.15                                       # 둥근 구멍은 시험 출력에서 지름이 0.15~0.2 작게 나옴
    out["원판의 테와 받침판"] = GW - 2 * e - K.TURN_ALLOW / 2
    out["원판 가운데와 받침판"] = GD - 2 * e - K.TURN_ALLOW / 2
    return out


def keep_report():
    """앞으로(또는 뺄 쪽으로) 당겼을 때 처음 닿는 거리와 막힌 부피"""
    st, mv, out = statics(), movers(40.0), {}
    bd = board_solid()
    out["막대를 앞으로(핀 빗장이나 도르래)"] = first_stop(mv["막대"] + mv["핀 빗장"], [mv["원판"], mv["받침 도르래"]])
    out["막대를 앞으로(핀 빗장만)"] = first_stop(mv["핀 빗장"], [mv["원판"]])
    out["막대를 앞으로(도르래만)"] = first_stop(mv["막대"], [mv["받침 도르래"]])
    out["도르래를 앞으로"] = first_stop(mv["받침 도르래"], [st["도르래 못"]])
    out["못을 앞으로"] = first_stop(st["못 빗장"], [st["받침판"]])
    out["원판을 앞으로"] = first_stop(mv["원판"], [st["받침판"]])
    out["덮개를 앞으로"] = first_stop(mv["살창 덮개"], [mv["막대"]])
    al = state(40.0)["al"] * DEG
    out["덮개를 옆으로"] = first_stop(mv["살창 덮개"], [mv["덮개 꼬치"]], (math.cos(al), math.sin(al), 0.0))
    out["못을 뒤로"] = first_stop(st["도르래 못"], [bd])
    return out


def unary(q):
    return mf.Manifold.batch_boolean(list(q), mf.OpType.Add)


def assembly_path():
    """조립 순서: 책상에서 받침판에 막대·도르래·못·못 빗장·덮개를 끼우고, 뒤판의 원판에 씌움"""
    st, mv = statics(), movers(PHI0)
    s = state(PHI0)
    al = s["al"] * DEG
    u = (math.cos(al), math.sin(al), 0.0)
    desk = assembly([st["받침판"]], [
        ("막대", mv["막대"], (0, 0, 1.0), 40.0), ("받침 도르래", mv["받침 도르래"], (0, 0, 1.0), 40.0), ("도르래 못", st["도르래 못"], (0, 0, 1.0), 40.0),
        ("못 빗장", st["못 빗장"], (1.0, 0, 0), 21.0, (0, 0, -1.0), 20.0), ("살창 덮개", mv["살창 덮개"], u, 82.0), ("덮개 꼬치", mv["덮개 꼬치"], (0, 0, 1.0), 30.0)])
    unit = unary([st["받침판"], mv["막대"], mv["받침 도르래"], st["도르래 못"], st["못 빗장"], mv["살창 덮개"], mv["덮개 꼬치"]])
    wall = [board_solid(), st["원판 축 꼬치"], *(st[f"받침 꼬치 {h}"] for h in H_B)]
    hang = assembly(wall, [("원판", mv["원판"], (0, 0, 1.0), 20.0), ("받침판 묶음", unit, (0, 0, 1.0), 40.0), ("핀 빗장", mv["핀 빗장"], (math.sin(al), -math.cos(al), 0.0), 40.0)])
    return desk + hang


def hand_gap():
    """테를 미는 손끝(지름 16)과 막대·핀의 거리: 드러난 테의 옆(가운데에서 위아래 15도)에서 한 바퀴 내내"""
    best = (99.0, "")
    for p in range(0, 360, 5):
        o = {k: m for k, m in movers(p).items() if k != "원판"}
        o["핀"] = place(_cyl(RP, ZSH, ZPT, RC), p, D)
        for a in (-15.0, 0.0, 15.0):
            x, y = pol(RW + FING_D / 2, a, D)
            f = cyl(FING_D / 2, 0.5, 0.5 + FING_L, x, y)
            for nm, m in o.items():
                g = gap_of(f, m, 40.0)
                if g < best[0]:
                    best = (g, f"{nm}(핀 {p}도)")
    return best


def tip_hit():
    """먼 끝이 휘두르는 자리: 앞으로 솟은 다른 것(바닥판)까지의 거리, 1초 두 바퀴로 돌다 손가락을 칠 때의 힘(움직이는 것 모두의 힘을 손가락이 다 받는 것으로), 천천히 밀 때의 힘"""
    n = 720
    T = np.array([state(360.0 * i / n)["tip"] for i in range(n)])
    v = np.hypot(*(np.roll(T, -1, 0) - np.roll(T, 1, 0)).T) / (4 * math.pi / n)      # mm / 라디안
    w = 2 * math.pi * 2.0
    m, cx, cy, I = rod_mass(False)
    mw, _, _, Iw = mass_of("원판")
    E = 0.5 * (Iw + m * (RC + 0.0) ** 2 + I * 0.0225) * w * w * 1e-6          # J (kg mm2 를 kg m2 로. 막대는 핀과 함께 가는 몫과 흔들리는 몫)
    x = (3 * E * 1e3 / (4.0 * STIFF_F)) ** (1 / 3)
    slow = HAND * RW / v
    return float(T[:, 1].min() - K.BASE_TOP), STIFF_F * x * x, x * 4.0, E * 1e3, (float(slow.min()), float(np.median(slow)))


STIFF_F = 140.0 / 4 / 1.1                             # 손가락이 4 mm 눌릴 때의 힘 N(끼임 셈과 같은 굳기: 힘 = 이 값 곱하기 (눌린 양 / 4)의 제곱)


# ═════════════════ 요점 ═════════════════
EYE = tuple(np.array([D[0] - 68.0 + 0.05 * SC, 1.65 * SC, ZR + 9.0]) + SC * (np.array([0.2, 2.1, 5.2]) - np.array([0.05, 1.65, 0.2])))      # 원본 모델의 눈 자리(view.pos). 원본의 막대 깊이 0.2 를 이 막대의 가운데에


def _on_rod(p, P):
    s = state(p)
    c, d = math.cos(s["al"] * DEG), math.sin(s["al"] * DEG)
    return [(x * c - y * d + s["A"][0], x * d + y * c + s["A"][1], z) for x, y, z in P]


ITEMS = {
    "막대의 먼 끝": lambda p: _on_rod(p, [(-RODL + x, y, ZR + 6.05 + x * (CVT - 6.0) / (SX0 + 0.3 + RODL)) for x, y in ((1.4, 0), (3, 1.2), (3, -1.2), (4.5, 0), (4.5, 2), (4.5, -2))]),
    "핀": lambda p: [(D[0] + RC * math.cos(p * DEG) + r * math.cos(t), D[1] + RC * math.sin(p * DEG) + r * math.sin(t), ZPT + 0.05) for r in (2, 5) for t in np.arange(0, 6.28, 0.8)],
    "도르래가 도는 표시": lambda p: [(*pol(r, roller_deg(p) + k + s * (math.degrees(math.asin(2 / r)) + 3), O), ZR + ROZ[2] + 0.05) for r in (10.8, 11.7, 12.6) for k in (0, 120, 240) for s in (-1, 1)],
    "받침판에 새긴 길 선": lambda p: [(x, y, ZS1 + 0.05) for x, y in tip_path(60)],
}


def seen_all():
    return seen(ITEMS, lambda p: [*movers(p).values(), *statics().values()], range(0, 360, 5), EYE)


def path_error():
    """먼 끝이 새긴 길에서 벗어나는 가장 큰 거리: 도르래와 막대가 저마다 0.3 mm 통통하거나 홀쭉하고, 핀·축·못의 틈이 어느 쪽으로든 다 쏠릴 때"""
    base, worst = Polygon(tip_path(720)).exterior, (0.0, 0)
    pin, st = GP_ + K.TURN_ALLOW / 2, GJ + GB
    for p in range(0, 360, 6):
        for e in (-0.3, 0.0, 0.3):
            for a in range(0, 360, 45):
                for b in range(0, 360, 45):
                    t = state(p, rt_of(e), (pin * math.cos(a * DEG), pin * math.sin(a * DEG)), (st * math.cos(b * DEG), st * math.sin(b * DEG)))["tip"]
                    worst = max(worst, (base.distance(Point(*t)), p))
    return worst


def solid_path(n=72):
    """입체를 놓아 잰 것: 막대의 먼 끝 자리, 막대 밑면과 도르래의 틈"""
    out = []
    for i in range(n):
        p = 360.0 * i / n
        s, mv = state(p), movers(p)
        core = place(_cyl(RHO, ZR + 4.0, ZR + 9.0, n=512), 0.0, O)
        b = place(mv["막대"].translate((-s["A"][0], -s["A"][1], 0.0)), -s["al"], (0.0, 0.0)).bounding_box()[0]
        out.append((p, b, gap_of(mv["막대"], core, 1.0), hit(mv["막대"], core)))
    return out


def tilt():
    """놀음만큼 기운 자세의 겹침(세제곱 mm): 원판이 테가 뒤판이나 받침판에 닿기 직전까지 열두 방향으로, 막대가 앞뒤로 기울어 뒷면이 받침판에 닿기 직전까지와 도르래가 못 머리에 닿기 직전까지"""
    st, bd = statics(), board_solid()
    fix = [st["받침판"], bd]
    lift = min(ZW0, ZS0 - ZW1) - 0.02
    th, zc = math.degrees(lift / RW), (ZW0 + ZW1) / 2
    w = wheel_local().translate((0.0, 0.0, -zc))
    a = max(hit(place(w.rotate((0, 0, -d)).rotate((0.0, th, 0.0)).rotate((0, 0, d)).translate((0.0, 0.0, zc)), 0.0, D), f) for d in range(0, 360, 30) for f in fix)
    b, far = 0.0, []
    for z0, z1 in ((-(ZR - ZSH) + 0.06, -(ZR - ZS1) + 0.02), (0.18, 0.18 + 0.33)):      # 핀 자리와 먼 끝(뒤로)·도르래 자리(앞으로)의 앞뒤 옮김
        L = RODL if z1 < 0 else LMIN
        g = math.degrees(math.atan((z1 - z0) / L))
        far.append(z0 + (z1 - z0) * RODL / L)
        for p in range(0, 360, 30):
            s, mv = state(p), movers(p)
            for k in ("막대", "살창 덮개", "핀 빗장"):
                m = place(rod_set()[k].translate((0, 0, -ZR)).rotate((0.0, g, 0.0)).translate((0, 0, ZR + z0)), s["al"], s["A"])
                b = max(b, *(hit(m, f) for f in fix), hit(m, mv["원판"]))
    return a, b, th, far


# ═════════════════ 부품과 꼬치 ═════════════════
PARTS = [
    dict(file="268-base.stl", label="받침판(먼 끝의 길 선이 새겨짐)", count=1, make=base_make, pose="길 선이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="268-wheel.stl", label="원판(핀이 한 몸)", count=1, make=wheel_make, pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="268-rod.stl", label="흔들막대(상자가 한 몸)", count=1, make=rod_make, pose="평평한 뒷면을 바닥에 놓고 상자가 위로 열리게 뽑아요(서포트 없이)"),
    dict(file="268-cover.stl", label="살창 덮개", count=1, make=cover_make, pose="넓은 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="268-roller.stl", label="받침 도르래", count=1, make=roller_make, pose="홈 세 개가 있는 넓은 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="268-stud.stl", label="도르래 못", count=1, make=stud_make, pose="가는 끝을 바닥에 놓고 머리가 위로 서게 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_HUB, count=1, use="원판 축 꼬치", at=["R7"]),
    dict(len=SK_C, count=1, use="덮개 꼬치(살창 덮개가 안 밀려나게 해요)", at=["덮개"]),
    dict(len=SK_X, count=1, use="못 빗장(도르래 못이 안 빠지게 가로지르는 꼬치)", at=["못"]),
    dict(len=SK_P, count=1, use="핀 빗장(막대의 고리를 가로질러 핀의 가는 목에 걸리는 꼬치)", at=["핀"]),
]
RINGS = {2: 0, 4: 0}
BUY = []

_n = {}
for _q in SKEWERS:
    _n[_q["len"]] = _n.get(_q["len"], 0) + _q["count"]
CUT_TXT = ", ".join(f"{a} mm {b}개" for a, b in sorted(_n.items()))
TIP_W, TIP_H, ROLL_D, NEED_SLIP = 33.5, 13.3, 185, 1.5      # 먼 끝의 가로·세로 폭, 도르래가 앞뒤로 도는 각, 못의 마찰이 막대 밑면의 몇 배까지 커도 구르나(검사에서 맞는지 봄)

# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="빙글빙글 도는 움직임을 왔다 갔다 하는 움직임으로 바꾸는 장치예요. 원판에 달린 핀이 막대의 한쪽 끝을 끌고 동그라미를 그려요. 이렇게 돌면서 끌고 다니는 핀을 크랭크 핀이라고 해요. "
              "막대의 다른 쪽은 작은 도르래 위에 얹혀 있어요. 핀이 돌면 막대가 도르래 위에서 앞뒤로 미끄러지며 시소처럼 기울어요. 그래서 막대의 먼 끝은 찌그러진 고리를 그려요. "
              f"가로로 {TIP_W:.0f} mm쯤, 세로로 {TIP_H:.0f} mm쯤 움직여요. 도르래는 막대가 가는 대로 굴러서 마찰(서로 비비며 버티는 힘)을 줄여 줘요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 받침판의 길 선과 도르래의 홈 하나를 색칠하면 더 잘 보여요.",
        f"뒤판에 {SK_AN} mm 꼬치 {len(H_B) + 1}개를 꽂아요. 자리는 {', '.join(H_B)}과 R7이에요. 모두 뒤판 뒤로 2 mm 나오게 해요.",
        "R7 꼬치에 원판을 끼워요. 핀이 앞을 보게 해요. 원판을 손으로 돌려서 핀이 위쪽에 오게 해요.",
        "이제 책상에서 해요. 받침판을 길 선이 위로 보게 책상에 놓아요. 그 위에 막대를 상자가 위로 열리게 놓아요. 도르래를 홈 세 개가 위로 보게 상자에 넣어요. 도르래 못을 도르래 가운데로 넣어 받침판 뒤까지 밀어요.",
        f"못 머리를 누른 채 받침판을 뒤집어요. 못 끝의 구멍에 {SK_X} mm 꼬치를 옆에서 밀어 넣어요. 꼬치가 못의 양옆으로 똑같이 나오게 해요. 이제 못이 안 빠져요.",
        f"받침판을 다시 바로 놓아요. 살창 덮개(가는 창이 줄지어 난 덮개)를 막대의 둥근 구멍 쪽에서 상자 홈에 끝까지 밀어 넣어요. 덮개의 둥근 구멍에 {SK_C} mm 꼬치를 눌러 넣어요.",
        "책상에서 만든 묶음을 들고 막대의 둥근 구멍을 원판의 핀에 맞춰요. 받침판 뒤의 구멍을 꼬치들에 맞춰 뒤판에 닿을 때까지 밀어요.",
        f"핀을 감싼 고리의 옆면에 구멍이 있어요. 거기에 {SK_P} mm 꼬치를 끝까지 밀어 넣어요. 꼬치가 고리 밖으로 나오지 않게 해요. 꼬치가 핀의 가는 목에 걸려서 이제 막대가 핀에서 안 빠져요. 뺄 때는 다른 꼬치로 반대쪽에서 밀어요.",
        "오른쪽에 드러난 원판의 테를 손끝으로 밀어 천천히 돌려요. 막대의 뾰족한 끝이 길 선을 따라가는지 봐요. 살창 속에서 도르래가 도는 것도 봐요. 돌리는 동안 막대가 지나는 자리에 손을 두지 않아요.",
    ],
    ask=["원판을 한 바퀴 돌리는 동안 도르래는 한쪽으로만 도나요, 아니면 왔다 갔다 하나요? 왜 그럴까요?",
         "막대의 먼 끝이 가장 높을 때 핀은 어디에 있나요? 핀이 내려가면 먼 끝은 어떻게 움직이나요?"],
    simplify=[
        "막대가 도르래에 닿는 자리에 손가락이 끼면 아주 세게 눌려요. 그래서 막대 가운데를 상자로 만들어 도르래를 그 속에 넣었어요. 앞은 손가락이 안 들어가는 가는 창이 난 덮개로 막았어요. 모델(책의 그림을 본뜬 3D 설계)에서는 가는 막대가 도르래 위에 그냥 얹혀 있어요.",
        f"상자 속에서도 막대는 도르래 위에 제 무게로 얹혀 있어요. 도르래 아래에는 지킴이 벽이 있어요. 막대를 손으로 들어도 {KEEP:.1f} mm쯤만 들려요.",
        f"막대와 도르래와 못의 재료가 같으면 도르래는 미끄러지지 않고 굴러요. 미는 힘이 도르래의 바깥에 걸리고 버티는 마찰은 가는 못에 걸리기 때문이에요. 못 둘레가 막대 밑면보다 {NEED_SLIP:.1f}배 넘게 뻑뻑하면 도르래가 덜 돌고 막대가 미끄러져요. 못 둘레가 거칠면 사포로 다듬어요.",
        f"원판을 모델보다 크게 했어요. 테의 반지름이 {RW:.0f} mm예요. 모델은 {0.456 * SC:.0f} mm예요. 막대가 앞을 지나가서 손잡이를 세울 자리가 없어요. 그래서 막대가 안 지나가는 오른쪽에서 테를 밀어 돌려요. 핀이 도는 반지름 {RC:.1f} mm는 모델과 같아요.",
        f"모델의 배치를 오른쪽으로 {SHX:.0f} mm 옮겨 원판의 축을 뒤판 구멍 R7에 맞췄어요. 핀, 도르래, 막대 끝 사이의 거리는 모델과 같아요.",
        "핀과 도르래 못과 핀 둘레의 고리는 모델보다 굵어요. 출력한 플라스틱이 손 힘을 견디게 하려는 것이에요.",
        "핀의 앞 끝은 막대의 고리보다 조금 낮아요. 핀을 옆으로 밀면 원판이 비스듬히 눌려 뻑뻑해지기 때문이에요. 그래서 막대를 붙드는 꼬치도 고리 속에 숨겼어요. 모델에서는 핀의 머리가 막대 앞으로 나와 있어요.",
        "원판 뒤와 핀 앞에 가는 구멍이 여러 개 있어요. 구멍마다 둘레에 벽이 생겨 핀이 속까지 단단해져요. 구멍은 그대로 두면 돼요.",
        "부품 사이에 틈이 있고 출력한 크기도 조금씩 달라요. 그래서 막대 끝이 길 선에서 1~2 mm 벗어날 수 있어요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)

# ═════════════════ 검사 ═════════════════
NIP = [f"nip().run({i}, 8)" for i in range(8)]
JOBS = (*NIP, *(f"over({i})" for i in range(4)), "need_table()", "lock_table()", "press_rows()", "roll_report()", "stress_rows()", "pegs_pull()", "room()", "keep_report()", "assembly_path()", "hand_gap()", "seen_all()", "solid_path()", "tilt()", "pin_fe()", "eye_fe()", "eye_lock()", "pin_hidden()", *(f"rod_fe({w!r})" for w in ("위로", "아래로", "당김")))
SAME = [("need_table()", "press_rows()", "roll_report()", "stress_rows()", "pegs_pull()", "room()"), ("lock_table()", "keep_report()", "eye_lock()", "pin_hidden()"), ("assembly_path()", "hand_gap()", "solid_path()", "tilt()")]


def check():
    rows = Rows()
    J, cpu = run_jobs(__file__, JOBS, groups=SAME)
    S = [state(0.5 * i) for i in range(720)]
    span = lambda f: (min(f(s) for s in S), max(f(s) for s in S))           # noqa: E731
    al, tx, ty, lam = span(lambda s: s["al"]), span(lambda s: s["tip"][0]), span(lambda s: s["tip"][1]), span(lambda s: s["lam"])
    env = unary_union([put(rod_out(), s["al"], s["A"]) for s in S[::8]]).bounds
    hs = (*H_B, "R7")
    rows.add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 모두 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in hs) and min(env[0], XB0) >= K.BOARD_X[0] and max(env[2], XB1, D[0] + RW) <= K.BOARD_X[1] and min(env[1], YB0) >= K.BASE_TOP and max(env[3], YB1) <= K.BOARD_Y[1],
             f"꼬치 {', '.join(hs)}. 막대가 휩쓰는 자리 가로 {env[0]:.1f}~{env[2]:.1f}, 세로 {env[1]:.1f}~{env[3]:.1f} mm. 맨 앞은 뒤판에서 {ZR + CVT:.1f} mm")
    r = span(lambda s: s["lam"])
    th = [roller_deg(0.5 * i) for i in range(720)]
    dr = max(th) - min(th)
    rows.add("움직임이 원본과 같음: 막대 기울기 0.3도, 먼 끝의 폭 0.5 mm, 도르래가 도는 각 5도 안", abs(al[0] - ORG["a"][0]) < 0.3 and abs(al[1] - ORG["a"][1]) < 0.3 and abs(tx[1] - tx[0] - ORG["tipx"]) < 0.5 and abs(ty[1] - ty[0] - ORG["tipy"]) < 0.5 and abs(dr - ORG["roll"] / DEG) < 5,
             f"기울기 {al[0]:.2f}~{al[1]:.2f}도(원본 {ORG['a'][0]}~{ORG['a'][1]}), 먼 끝 가로 {tx[1] - tx[0]:.1f}, 세로 {ty[1] - ty[0]:.1f} mm(원본 {ORG['tipx']}, {ORG['tipy']}), 도르래 {dr:.0f}도(원본 {ORG['roll'] / DEG:.0f}), 핀에서 닿는 데까지 {r[0]:.1f}~{r[1]:.1f} mm")
    sp = J["solid_path()"]
    rows.add("입체로 잰 움직임: 막대 밑면이 한 바퀴 내내 도르래에 닿음(틈 0.02 mm 안, 파고듦 없음), 먼 끝이 셈한 자리에", max(q[2] for q in sp) < 0.02 and max(q[3] for q in sp) < TOL_V and max(abs(q[1] + RODL) for q in sp) < 0.2,
             f"{len(sp)}자세에서 가장 큰 틈 {max(q[2] for q in sp):.4f} mm, 겹침 {max(q[3] for q in sp):.4f} 세제곱 mm, 핀에서 먼 끝까지 {-min(q[1] for q in sp):.2f} mm")
    er = path_error()
    rows.add("먼 끝이 새긴 길 선에서 2.5 mm 안(틈이 모두 나쁜 쪽으로 쏠리고 0.3 mm 통통하거나 홀쭉하게 뽑혀도)", er[0] <= 2.5, f"가장 나쁠 때 {er[0]:.2f} mm(핀 {er[1]}도)")
    pr, m0, m1 = J["press_rows()"]
    lo = {k: v[-1] for k, v in pr.items()}
    con = max(abs(v[-1] - v[-2]) / abs(v[-1]) for v in pr.values())
    rows.add("막대가 도르래에서 안 들뜸: 모든 크랭크 각에서 제 무게로 누름(1초에 두 바퀴로 돌려도), 자세를 반씩 촘촘히 해도 값이 같음", min(lo.values()) > 0 and con < 0.01,
             f"누르는 힘의 가장 작은 값: 천천히 {min(lo[False, 0.0], lo[True, 0.0]):.3f}, 1초 한 바퀴 {min(lo[False, 1.0], lo[True, 1.0]):.3f}, 1초 두 바퀴 {min(lo[False, 2.0], lo[True, 2.0]):.3f} 뉴턴. 막대 묶음 {1000 * m1[0]:.0f}~{1000 * m0[0]:.0f} g, 무게중심은 핀에서 {-m0[1]:.0f}~{-m1[1]:.0f} mm. 무게로 누르는 돌림힘은 핀의 마찰보다 마찰 0.77 에서도 {min(-m0[1], -m1[1]) / (0.77 * 2 * (RP + GP_ + 0.3)):.1f}배")
    ro, sl = J["roll_report()"]
    rows.add("도르래가 구름: 도르래를 돌리는 데 드는 힘이 마찰로 끌 수 있는 힘보다 작음(마찰 0.2~0.77, 1초 두 바퀴까지)", max(max(v) for v in ro.values()) < 1.0 and sl >= NEED_SLIP,
             "드는 힘은 끌 수 있는 힘의 " + ", ".join(f"마찰 {m:g} 에서 {v[0]:.2f}(1초 두 바퀴 {v[2]:.2f})" for m, v in ro.items()) + f"배. 못 둘레의 마찰이 막대 밑면의 {sl:.2f}배를 넘으면 미끄러지기 시작함")
    ov = [J[f"over({i})"] for i in range(4)]
    w = max(o[0][0] for o in ov)
    z = max(o[1][0] for o in ov)
    rows.add("겹침 없음: 한 바퀴 2도마다, 막대를 앞뒤로 0.18 mm 밀어도", max(w, z) <= TOL_V, f"{sum(o[0][2] for o in ov)}자세 가장 큰 겹침 {w:.4f}, 막대를 앞뒤로 민 자세 {z:.4f} 세제곱 mm")
    rm = J["room()"]
    rows.add("0.3 mm 씩 통통하게 뽑혀도 돎: 남는 틈이 0 보다 큼", min(rm.values()) > 0, ", ".join(f"{k} {v:.2f}" for k, v in rm.items()) + " mm")
    tl = J["tilt()"]
    rows.add("틈만큼 기울어도 안 걸림: 원판은 테가 뒤판이나 받침판에 닿을 때까지, 막대는 받침판이나 못 머리에 닿을 때까지", max(tl[:2]) <= TOL_V, f"겹침 원판 {tl[0]:.4f}, 막대 {tl[1]:.4f} 세제곱 mm. 원판은 {tl[2]:.2f}도까지, 막대의 먼 끝은 뒤로 {-tl[3][0]:.1f}, 앞으로 {tl[3][1]:.1f} mm 까지 기욺. 더 기울려고 하면 넓은 면끼리 닿아 미끄러짐")
    r = nip().merge([J[j] for j in NIP])
    rows.pinch(r)
    fl = flush()
    rows.add("원판의 가운데와 받침판이 한 면: 높이 차이 0.5 mm 아래, 사이 홈의 폭 2 mm 아래(끼임 셈에서 둘을 한 면으로 본 근거)", fl[0] < 0.5 and fl[1] < 2.0 and fl[2] < 0.2, f"높이 차이 {fl[0]:.1f}(원판이 앞뒤 틈만큼 다 밀렸을 때), 홈의 폭 {fl[1]:.1f} mm(0.3 mm 씩 홀쭉할 때), 가는 손끝이 홈에 들어가는 깊이 {fl[2]:.2f} mm")
    hg = J["hand_gap()"]
    rows.add(f"손끝 자리: 테를 미는 손끝(지름 16)과 막대나 핀 사이 {FING_NEED} mm 이상", hg[0] >= FING_NEED, f"가장 가까울 때 {hg[0]:.1f} mm, {hg[1]}")
    th_ = tip_hit()
    rows.add(f"먼 끝이 휘두르는 자리: 막대 앞쪽 높이에 마주 누를 것이 16 mm 안에 없고, 1초 두 바퀴로 돌다 손가락을 쳐도 {PINCH_LIM:.1f} 뉴턴 아래", th_[0] > 16.0 and th_[1] < PINCH_LIM,
             f"바닥판까지 {th_[0]:.0f} mm. 칠 때 {th_[1]:.1f} 뉴턴(움직이는 것이 지닌 {th_[3]:.1f} 밀리줄을 손가락이 다 받아 {th_[2]:.1f} mm 눌림). 참고: 받쳐 놓은 손가락을 테의 손 힘 10 뉴턴으로 천천히 밀면 {th_[4][0]:.0f} 뉴턴에서 시작해 방향을 바꾸는 자리 가까이에서는 더 커짐(보통 {th_[4][1]:.0f}). 마주 누를 것이 없어 손가락이 밀려남")
    rim_, held = J["lock_table()"]
    rows.add(f"안 끼임: 테를 밀 때 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상(15도 비스듬히 밀어도, 먼 끝을 1 뉴턴으로 막아도)", min(*rim_.values(), held) >= LOCK_NEED,
             ", ".join(f"{k} {v:.2f}" for k, v in rim_.items()) + f", 먼 끝을 막은 채 {held:.2f}")
    ey, (low, tch) = J["eye_lock()"], J["pin_hidden()"]
    rows.add("테가 아닌 데를 밀어도 안 끼임: 핀은 막대의 고리보다 낮아 손끝이 옆으로 밀 수 없고, 고리의 옆면을 밀면 잠기기 시작하는 마찰 계수 0.77 이상", low > 0.0 and tch < 0.1 and min(ey.values()) >= 0.77,
             f"핀의 앞 끝이 고리의 앞면보다 {low:.1f} mm 낮음(막대가 가장 뒤로 갔을 때), 핀 둘레의 틈으로 가는 손끝이 들어가는 깊이 {tch:.2f} mm. 고리의 옆면 " + ", ".join(f"{k} {v:.2f}" for k, v in ey.items()))
    nd = J["need_table()"]
    rows.add(f"손 힘: 먼 끝에 1 뉴턴 짐을 달고 마찰 0.5 여도 {HAND_LIM} 뉴턴 아래, 15도 비스듬히 밀어도", max(nd[0.5].values()) <= HAND_LIM, ", ".join(f"마찰 {m:g} 에서 {max(v.values()):.2f}" for m, v in nd.items()) + " 뉴턴")
    rows.stress(J["stress_rows()"], note="막대, 핀, 덮개, 원판의 테를 아무 데나 아무 쪽으로 50 뉴턴으로 밀거나 당김. 속이 찬 것으로 본 값과 속을 무르게 본 값보다 나쁜 쪽인 껍데기만의 단면으로 셈")
    fe = {**{f"{k}(한계 9.1)": v for k, v in J["pin_fe()"].items()}, "핀 빗장 구멍이 지나는 고리(한계 13.6)": J["eye_fe()"], **{f"막대의 먼 끝을 {w}(한계 13.6)": J[f"rod_fe({w!r})"] for w in ("위로", "아래로", "당김")}}
    rows.add("부러지지 않음(유한 요소): 핀과 막대, 고른 재료와 속을 무르게 본 것 가운데 나쁜 쪽이 한계 아래이고 칸을 줄여도 값이 멈춤", all(v[0] for v in fe.values()), "; ".join(f"{k} {v[3]}" for k, v in fe.items()))
    rows.pegs(J["pegs_pull()"], len(H_B))
    kp = J["keep_report()"]
    rows.add("당겨도 안 빠짐: 1 mm 안에서 닿고 0.3 세제곱 mm 넘게 걸림", all(t < 1.0 and v > 0.3 for k, (t, v) in kp.items() if k != "못을 뒤로"), ", ".join(f"{k} {t:.2f} mm 에서 {v:.1f}" for k, (t, v) in kp.items() if k != "못을 뒤로") + f". 못은 뒤로 가면 뒤판에 닿음(틈 {ZT0:.1f} mm)")
    asm = J["assembly_path()"]
    rows.add("조립 글의 차례대로 끼울 수 있음(길에서 겹침 없음)", max(v for _, v in asm) <= TOL_V, ", ".join(f"{k} {v:.3f}" for k, v in asm))
    got = J["seen_all()"]
    rows.add("요점이 보임: 원본 모델을 처음 볼 때의 눈 자리에서 저마다 한 바퀴 평균 50퍼센트 이상", min(a for a, _ in got.values()) >= 0.5, ", ".join(f"{k} 평균 {100 * a:.1f}(가장 가려질 때 {100 * b:.0f})퍼센트" for k, (a, b) in got.items()))
    rows.add("학생 글의 숫자가 셈과 맞음", abs(tx[1] - tx[0] - TIP_W) < 0.5 and abs(ty[1] - ty[0] - TIP_H) < 0.5 and abs(dr - ROLL_D) < 3 and 1.0 < er[0] <= 2.0, f"먼 끝 가로 {tx[1] - tx[0]:.1f}, 세로 {ty[1] - ty[0]:.1f}, 도르래 {dr:.0f}도, 길에서 벗어남 {er[0]:.2f} mm까지")
    print_rows(rows, PARTS)
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "원판": ("#fcd34d", "#a16207"), "원판의 테": ("#fbbf24", "#a16207"), "핀": ("#f97316", "#9a3412"), "막대": ("#93c5fd", "#1e40af"), "살창 덮개": ("#bfdbfe", "#1e40af"), "받침 도르래": ("#86efac", "#15803d"), "도르래 못": ("#d1d5db", "#374151")}


@lru_cache(None)
def flat_of(k):
    m = {"받침판": base_asm, "막대": rod_local, "살창 덮개": cover_local, "받침 도르래": roller_local}[k]()
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02)


@lru_cache(None)
def path_ring():
    return Polygon(tip_path(180)).exterior.buffer(0.6)


def paint_front(f, phi, op=1.0, base=True, cover=True):
    s = state(phi)
    if base:
        f.path(put(circ(RW, n=96), 0, D), *COL["원판의 테"], 0.9, op)
        f.path(base_plan(), *COL["받침판"], 0.9, op)
        f.path(path_ring(), "#dc2626", "none", 0, op)
        f.path(circ(RDR, D, 96), *COL["원판"], 0.9, op)
    f.path(put(flat_of("막대"), s["al"], s["A"]), *COL["막대"], 1.0, op)
    f.path(put(unary_union([flange_room()]), s["al"], s["A"]), "#e0f2fe", "#1e40af", 0.6, op)
    f.path(put(flat_of("받침 도르래"), roller_deg(phi), O), *COL["받침 도르래"], 0.9, op)
    f.path(circ(RH, O), *COL["도르래 못"], 0.9, op)
    if cover:
        f.path(put(flat_of("살창 덮개"), s["al"], s["A"]), *COL["살창 덮개"], 0.8, 0.92 * op)
        f.path(put(circ(SKR, CPIN), s["al"], s["A"]), *SKC, 0.8, op)
    f.path(circ(RP, s["A"]), *COL["핀"], 0.9, op)


def turn_graph(f, x0, y0, w, h, curves, ylab):
    """손잡이 각(0~360도)에 따른 꺾은선 그래프. curves: [(이름, 색, [(각, 값), ...])]"""
    vals = [v for _, _, p in curves for _, v in p]
    pad = 0.08 * (max(vals) - min(vals))
    lo, hi = min(vals) - pad, max(vals) + pad
    X = lambda a: x0 + a / 360.0 * w                                        # noqa: E731
    Y = lambda v: y0 + h - (v - lo) / (hi - lo) * h                         # noqa: E731
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#cbd5e1"/>')
    for a in (0, 90, 180, 270, 360):
        f.raw(f'<line x1="{X(a):.1f}" y1="{y0}" x2="{X(a):.1f}" y2="{y0 + h}" stroke="#e2e8f0"/>')
        f.text(X(a), y0 + h + 14, str(a), "n", "middle", px=True)
    if lo < 0 < hi:
        f.raw(f'<line x1="{x0}" y1="{Y(0):.1f}" x2="{x0 + w}" y2="{Y(0):.1f}" stroke="#9ca3af" stroke-dasharray="4 4"/>')
    for i, (nm, c, p) in enumerate(curves):
        f.raw(f'<polyline fill="none" stroke="{c}" stroke-width="2.2" points="{" ".join(f"{X(a):.1f},{Y(v):.1f}" for a, v in p)}"/>')
        yy = y0 + h + 48 + 16 * i
        f.raw(f'<line x1="{x0}" y1="{yy - 4}" x2="{x0 + 18}" y2="{yy - 4}" stroke="{c}" stroke-width="3"/>')
        f.text(x0 + 24, yy, nm, "s", "start", px=True)
    f.text(x0 - 6, Y(max(vals)) + 4, f"{max(vals):.0f}", "n", "end", px=True)
    f.text(x0 - 6, Y(min(vals)) + 4, f"{min(vals):.0f}", "n", "end", px=True)
    f.text(x0, y0 - 8, ylab, "s", "start", px=True)
    f.text(x0 + w / 2, y0 + h + 30, "핀의 각(도, 오른쪽이 0, 위가 90)", "s", "middle", px=True)


def cut_at(m, c):
    """점 c 를 지나는 세로 단면(가로 앞뒤, 세로 높이)"""
    return K.D.man_slice(m.translate((-c[0], 0.0, 0.0)).rotate((0.0, 90.0, 0.0)), 0.0)


def side_cut(f, phi, c):
    st, mv = statics(), movers(phi)
    for k, m, col in [("받침판", st["받침판"], COL["받침판"]), ("원판", mv["원판"], COL["원판"]), ("막대", mv["막대"], COL["막대"]), ("덮개", mv["살창 덮개"], COL["살창 덮개"]), ("도르래", mv["받침 도르래"], COL["받침 도르래"]), ("못", st["도르래 못"], COL["도르래 못"]),
                      *[(q, st[q], SKC) for q in ("못 빗장", "원판 축 꼬치")], ("핀 빗장", mv["핀 빗장"], SKC)]:
        g = cut_at(m, c)
        if not g.is_empty:
            f.path(affinity.translate(g, 0.0, 0.0), *col, 0.9, 1.0)


def draw_assembly():
    f = K.Fig(1400, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 오른쪽에 드러난 원판의 테를 밀어서 돌려요. 막대의 뾰족한 끝이 빨간 길 선을 따라가요", "s", "start", px=True)
    f.at(420, 590, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    p = 60.0
    s = state(p)
    paint_front(f, p)
    f.arc_arrow(D[0], D[1], RW + 4, -28, 28)
    f.label(s["tip"][0] + 2, s["tip"][1], -92, 150, "막대의 먼 끝", "middle")
    q = min(tip_path())
    f.label(q[0], q[1], -92, 14, "먼 끝의 길 선", "middle")
    f.label(O[0], O[1] - 8, -42, 14, "받침 도르래(살창 속)", "middle")
    f.label(-24, state(p)["con"][1] + 4, -30, 150, "살창 덮개", "middle")
    f.label(20, 96, 15, 150, "흔들막대", "middle")
    f.label(*s["A"], 62, 150, "크랭크 핀", "middle")
    f.label(D[0] + 38, D[1] - 12, 92, 14, "원판의 테(여기를 밀어요)", "middle")
    f.label(*K.hole("I4"), 14, 14, "받침 꼬치(뒤에 숨음)", "middle")
    f.text(860, 86, "도르래를 지나는 세로 단면(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(900, 78 * 7.0 + 310, 7.0)
    f.path(box(-K.BOARD_T, 50, 0, 106), "#e8d3b0", "#9a7b4f", 1.0)
    clip = box(-10, 50, 40, 106)
    st, mv = statics(), movers(p)
    for m, c in ((st["받침판"], "받침판"), (mv["막대"], "막대"), (mv["살창 덮개"], "살창 덮개"), (mv["받침 도르래"], "받침 도르래"), (st["도르래 못"], "도르래 못"), (st["못 빗장"], None)):
        g = cut_at(m, (O[0] + 0.0, 0.0)).intersection(clip)
        if not g.is_empty:
            f.path(g, *(COL[c] if c else SKC), 0.9, 1.0)
    f.label(20.5, O[1] + RHO + 0.3, 46, 99, "막대가 여기 얹혀요", "start")
    f.label(24.8, O[1] + 11, 46, 90, "도르래", "start")
    f.label(24.0, O[1], 46, 80, "못", "start")
    f.label(20.5, O[1] - RHO - 1.8, 46, 66, "지킴이 벽", "start")
    f.label(30.0, O[1] - 15.5, 46, 58, "살창 덮개", "start")
    a = [i * 3.0 for i in range(121)]
    y0 = min(state(q)["tip"][1] for q in a)
    x0 = min(state(q)["tip"][0] for q in a)
    turn_graph(f, 960, 740, 380, 150, [("먼 끝이 오른쪽으로 간 거리(mm)", "#1e40af", [(q, state(q)["tip"][0] - x0) for q in a]), ("먼 끝이 올라간 높이(mm)", "#b91c1c", [(q, state(q)["tip"][1] - y0) for q in a])], "한 바퀴 동안 먼 끝의 움직임")
    for i, (q, cap) in enumerate(((0, "핀이 오른쪽"), (90, "핀이 위"), (180, "핀이 왼쪽"), (270, "핀이 아래"))):
        x = 30 + i * 220
        f.raw(f'<rect x="{x}" y="700" width="205" height="150" rx="12" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.at(x + 101, 700 + 68 + 80 * 0.86, 0.86)
        paint_front(f, float(q))
        f.text(x + 102, 870, cap, "s", "middle", px=True)
        f.text(x + 102, 888, f"막대가 {abs(state(q)['al']):.0f}도 기울어요", "s", "middle", px=True)
    K.notes(f, 960, ["● 핀이 위에 있으면 먼 끝이 낮고, 핀이 아래로 가면 먼 끝이 올라가요. ● 막대가 도르래 위를 미끄러지며 도르래를 굴려요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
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
    show(base_make(), 2.4, 300, 220, "받침판", [f"세로 {YB1 - YB0:.0f}, 두께 {ZS1:.1f}", "길 선은 바닥에 닿는 앞면에 있어요"], (6.0,))
    show(wheel_make(), 2.4, 740, 220, "원판(핀이 한 몸)", [f"높이 {ZPT - ZW0:.0f}, 핀의 지름 {2 * RP:.0f}", f"핀이 도는 반지름 {RC:.1f}"], (10.0, 20.0))
    show(rod_make(), 2.4, 1130, 220, "흔들막대", [f"높이 {CVT:.1f}, 핀에서 먼 끝까지 {RODL:.0f}"], (2.0, 6.0, 12.0, 17.5))
    show(cover_make(), 3.2, 260, 620, "살창 덮개", [f"높이 {CVT - FLG:.1f}, 창의 폭 {SLW:.1f}(손가락이 안 들어가요)"], (3.0,))
    show(roller_make(), 4.5, 610, 620, "받침 도르래", [f"막대가 얹히는 데 지름 {2 * RHO:.1f}", "홈 하나를 색칠해요"], (5.0,))
    show(stud_make(), 5.0, 860, 620, "도르래 못", [f"높이 {ZR + ROZ[2] - ZT0:.0f}, 지름 {2 * RJ:.1f}"], (5.0,))
    g.text(1150, 520, "핀을 지나는 세로 단면(왼쪽 뒤, 오른쪽 앞)", "t", "middle", px=True)
    g.at(1080, 650 + 88 * 3.0, 3.0)
    c = (state(90.0)["A"][0], 0.0)
    side_cut(_Clip(g, box(-5, 60, 40, 125)), 90.0, c)
    K.notes(g, 850, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


class _Clip:
    """그림 도구에 그리기 앞서 네모로 자름"""

    def __init__(self, f, b):
        self.f, self.b = f, b

    def path(self, g, *a):
        g = g.intersection(self.b)
        if not g.is_empty:
            self.f.path(g, *a)


def draw_steps():
    T, s = GUIDE["steps"], state(PHI0)
    rd = lambda g: put(g, s["al"], s["A"])                                  # noqa: E731
    base = [base_plan(), path_ring()]
    (ax, ay), (bx, by) = K.hole("A1"), K.hole("U14")
    desk = [unary_union([box(ax - 16.0, ay - 8.0, bx + 8.0, by + 7.0), box(ax - 4.0, by + 6.0, bx + 8.0, by + 13.5)])]      # 책상에서 하는 단계는 뒤판을 가림
    on = [(0, 139.5, "책상에 놓고 해요")]
    rod = [rd(flat_of("막대")), rd(flange_room())]
    rol = [put(flat_of("받침 도르래"), 0.0, O), circ(RH, O)]
    cov = [rd(flat_of("살창 덮개"))]
    whl = [circ(RW, D, 96), circ(RDR, D, 96), circ(RP, s["A"])]
    lk = rd(box(XLK - SKR, -SK_P / 2, XLK + SKR, SK_P / 2))
    u = (math.cos(s["al"] * DEG), math.sin(s["al"] * DEG))
    pin = circ(RP, s["A"])
    lkp = lambda y: (s["A"][0] + XLK * u[0] - y * u[1], s["A"][1] + XLK * u[1] + y * u[0])      # noqa: E731
    back = affinity.scale(base_plan(), -1.0, 1.0, origin=(0, 0))
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], sk=[*H_B, "R7"], stack=[("뒤판", K.BOARD_T, "board"), ("꼬치가 나온 데", SK_AN + SK_BACK, "gap")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[2], new=whl, sk_old=H_B, spin=[(*D, 36.0, -40, 40)]),
        dict(cap=T[3], new=rod + rol, old=desk + base, text=on),
        dict(cap=T[4], old=[*desk, back, circ(RJ, (-O[0], O[1]))], new=[box(-O[0] - SK_X / 2, O[1] - SKR, -O[0] + SK_X / 2, O[1] + SKR)], arrows=[(-O[0] - 42.0, O[1], -O[0] - 13.0, O[1])], text=[(0, 139.5, "책상에 뒤집어 놓고 뒤에서 본 모습")]),
        dict(cap=T[5], text=on, old=desk + base + rod + rol, new=cov + [rd(circ(SKR, CPIN))], arrows=[(s["A"][0] - 14, s["A"][1] - 24, s["A"][0] - 14 - 40 * u[0], s["A"][1] - 24 - 40 * u[1])]),
        dict(cap=T[6], old=whl[:1], new=base[:1] + rod[:1] + cov),
        dict(cap=T[7], old=whl[:1] + base + [whl[1]] + rod[:1] + cov + [pin], new=[lk], arrows=[(*lkp(-33.0), *lkp(-11.0))], text=[(s["A"][0] - 34.0, s["A"][1] - 33.0, "고리 속으로 다 들어가요")]),
        dict(cap=T[8], old=whl[:1] + base + [whl[1]] + rod[:1] + cov + [pin], spin=[(*D, 36.0, -35, 35)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 14), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 따로 적지 않은 것은 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(PHI0)
    pr = lambda f_, m: dict(kind="print", file=f"268-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[*(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B), sk(SK_HUB, "R7", st["원판 축 꼬치"])]),
        dict(text=T[2], add=[pr("wheel", mv["원판"])]),
        dict(text=T[3], add=[pr("base", st["받침판"]), pr("rod", mv["막대"]), pr("roller", mv["받침 도르래"]), pr("stud", st["도르래 못"])]),
        dict(text=T[4], add=[sk(SK_X, "못", st["못 빗장"])]),
        dict(text=T[5], add=[pr("cover", mv["살창 덮개"]), sk(SK_C, "덮개", mv["덮개 꼬치"])]),
        dict(text=T[6], add=[]),
        dict(text=T[7], add=[sk(SK_P, "핀", mv["핀 빗장"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    job_main(globals())
