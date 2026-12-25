"""270 풀리용 마찰 줄이는 받침: 풀리 구멍과 고정 축 사이에서 롤러 여섯이 구름. 롤러 묶음(우리)은 풀리보다 느리게 따라 돌고 롤러는 제자리에서 빠르게 돎(원본 models/m270.ts, 설계표 docs/mm507-sheets/270.md)"""
import itertools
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
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import checks as X  # noqa: E402
import core as K  # noqa: E402

NO = 270
NAME = "풀리용 마찰 줄이는 받침"
MODEL = "m270"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k270.ts K270, 모델 단위) ═════════════════
A0, B0, R0, RIM0 = 0.15, 0.135, 0.42, 0.64            # 고정 축, 구르는 롤러, 풀리 구멍, 풀리 테의 반지름
CAGE0, ROLL0 = R0 / (R0 + A0), R0 / (2 * B0)          # 풀리 한 바퀴에 우리 0.737, 롤러 1.556 바퀴
VIEW_POS, VIEW_AT = (0.3, 1.9, 5.6), (0.85, 2.05, 0.0)      # 원본을 처음 볼 때의 눈 자리, 앞판이 비치는 오른쪽 풀리의 가운데

# ═════════════════ 치수(풀리 가운데가 원점) ═════════════════
C = (0.0, 95.0)                                       # 풀리 가운데의 뒤판 자리
R = 50.0                                              # 풀리 구멍
CL = 1.3                                              # 축과 구멍 사이에서 롤러가 헐거운 틈(네 면이 저마다 0.3 통통해도 0.1 남음)
A, B = (R - CL) * A0 / R0, (R - CL) * B0 / R0         # 고정 축, 롤러(둘의 비는 원본 그대로)
RC = A + B                                            # 축에 얹힌 롤러의 가운데
SCALE = R / R0                                        # 모델 1 단위가 몇 mm
RATIO, SPIN = R / (2 * RC), R / (2 * B)               # 풀리 한 바퀴에 우리와 롤러가 도는 바퀴 수
RIM, GRV, GH = 72.0, 67.6, (1.6, 5.9)                 # 풀리 테, 줄 홈의 바닥, 홈의 반 폭(바닥, 입구)
SKR = K.SKEWER_D / 2
KB = 0.7                                              # 뒤 우리판의 구멍과 축의 틈(우리는 여기로 축에 걸림)
RBP, RFP = 46.0, 57.0                                 # 뒤 우리판과 앞 우리판의 바깥
TP = 0.35                                             # 우리판의 홈에서 롤러 핀(꼬치)이 옆으로 노는 틈(한쪽)
U_IN, U_OUT = 31.2, 38.0                              # 롤러 핀이 홈을 따라 안팎으로 갈 수 있는 자리
R_POST, PQ, PTS = 42.0, 3.5, (2.3, 2.3, 1.6, 2.3, 1.6, 1.6)      # 두 우리판을 잇는 기둥: 자리, 굵은 데, 앞 우리판에 꽂히는 끝(굵고 가는 차례가 거울에 비춘 것과 달라서 앞 우리판을 뒤집으면 안 꽂힘)
PT = max(PTS)
PFIT = 0.15                                           # 기둥 끝과 구멍의 틈(한쪽)
NECK = 12.5                                           # 축의 목
H_FP = NECK + KB + 0.02                                    # 앞 우리판의 구멍(우리는 앞뒤 두 구멍으로 축에 걸림)
RWS, RWT = 17.8, 13.8                                 # 눈금 뚜껑의 바깥(뒤쪽, 앞쪽)
SLOT, SLOTM, GBAR, SPOKE, HUB = 5.2, 5.9, 2.4, 3.0, 17.7      # 앞 우리판: 줄 창의 폭(손가락이 못 들어감), 롤러의 표시가 지나는 가운데 띠의 창 폭, 창 사이 살, 롤러 사이 살의 반 폭, 창이 시작되는 반지름
LAND = 56.6                                           # 풀리 앞면에서 0.4 높은 데의 바깥(앞 우리판에는 여기만 닿음)
MARK_R, MARK_H = 9.2, 2.0                            # 롤러에서 도는 것을 보는 구멍의 자리와 반지름
RBASE, RCUP = 77.5, 59.0                              # 받침판의 바깥, 안쪽 낮은 데
ANG = tuple(30.0 + 60.0 * i for i in range(6))        # 롤러의 자리(우리에서). 기둥은 그 사이

# ═════════════════ 앞뒤(z, 뒤판 앞면 = 0) ═════════════════
Z_IN, Z_RING = 7.3, 12.0                              # 받침판 안쪽과 테두리의 앞면
TB, TF, TM, TH = 4.2, 6.5, 9.5, 13.0                  # 뒤 우리판, 앞 우리판의 바깥쪽과 중간과 가운데의 두께
HEX, R_MID = (28.4, 45.4), 49.0                       # 앞 우리판의 두꺼운 가운데와 중간(육각형, 롤러 쪽 변까지의 거리. 창이 없는 띠에서 끝남). 중간은 이 반지름 안쪽만
Z_B0 = Z_IN + 0.6                                     # 뒤 우리판의 뒷면
Z_R0 = Z_B0 + TB + 0.5                                # 롤러와 풀리의 뒷면
W = 16.0                                              # 롤러와 풀리의 두께
Z_R1 = Z_R0 + W
Z_F0 = Z_R1 + 0.5                                     # 앞 우리판의 뒷면
Z_F1, Z_F2, Z_FH = Z_F0 + TF, Z_F0 + TM, Z_F0 + TH
Z_A = Z_R1 + 0.1                                      # 굵은 축의 앞면
Z_PT = Z_F1 + 2.0                                     # 기둥 끝(앞 우리판 앞으로 조금 나옴)
Z_W0 = Z_FH + 0.4                                     # 눈금 뚜껑의 뒷면
Z_Q = Z_W0 + 4.5 + 2.7                                # 빗장 꼬치의 높이
Z_TOP = Z_Q + 2.7 + 3.0                               # 목의 앞 끝
Z_W1 = Z_TOP + 0.2 + 2.8                              # 눈금 뚜껑의 앞면
SK_PIN, SK_Q, SK_B, SK_BACK = 25, 35, 20, -8.0        # 꼬치: 롤러 핀, 빗장, 받침판, 받침판 꼬치의 뒤 끝
Z_PIN = (Z_R0 + Z_R1) / 2 - SK_PIN / 2
H_B = ("D7", "D10", "R7", "R10", "I15", "M15", "I2", "M2", "F13", "P13", "F4", "P4")      # 받침판 꼬치의 구멍

HAND, HOLD, WALL, SKIN = 10.0, X.HOLD, X.WALL, X.SKIN
MUS = (0.2, 0.3, 0.5, 0.77)


# ═════════════════ 도우미 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _place(m, a, c):
    return m.rotate((0.0, 0.0, float(a))).translate((float(c[0]), float(c[1]), 0.0))


def rot(g, a, o=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=o)


def put(g, a, c):
    return affinity.translate(rot(g, a), *c)


def six(g):
    """원점 둘레로 60도마다 여섯 벌"""
    return unary_union([rot(g, 60.0 * i) for i in range(6)])


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게)"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if all(X.watertight(_flat(q.rotate((a, 0.0, 0.0)))) for a in (0.0, 180.0)):
            break
    return q


def spin(pts, n=192):
    """(반지름, 높이) 점들을 돌린 입체"""
    return mf.Manifold.revolve(mf.CrossSection([np.array(orient(Polygon(pts)).exterior.coords)[:-1]]), n)


def teardrop(r):
    """둥근 구멍에 +y 쪽 45도 지붕(눕혀 뚫은 구멍의 천장이 처지지 않게)"""
    t = r / math.sqrt(2.0)
    return circ(r, n=32).union(Polygon([(-t, t), (t, t), (0.0, 2 * t)]))


def vee(r0, r1, a, z, w, up=1):
    """a 도 쪽으로 r0 에서 r1 까지 뻗은 세모 홈(폭 w, 깊이는 폭의 반, 벽 45도). z: 파이는 면, up: 그 면이 보는 쪽"""
    h = w / 2
    m = mf.Manifold.extrude(mf.CrossSection([np.array([(-h - 0.05, 0.05), (0.0, -h), (h + 0.05, 0.05)])]), r1 - r0)      # 가로, 세로(깊이), 길이
    m = m.rotate((90.0, 0.0, 90.0)).translate((r0, 0.0, 0.0))                 # (가로, 세로, 길이) 를 (y, z, x) 로
    return (m if up > 0 else m.rotate((180.0, 0.0, 0.0))).rotate((0.0, 0.0, a)).translate((0.0, 0.0, z))


# ═════════════════ 평면 윤곽 ═════════════════
def pin_slot(e=0.0):
    """롤러 핀(꼬치)이 안팎으로만 노는 홈(롤러가 +x 쪽일 때)"""
    return LineString([(U_IN, 0.0), (U_OUT, 0.0)]).buffer(SKR + TP - e, 32)


@lru_cache(None)
def back_plan():
    """뒤 우리판: 축에 걸리는 구멍과 롤러 핀의 홈 여섯, 가볍게 하는 구멍 여섯(우리가 가벼울수록 풀리가 가볍게 돎)"""
    return circ(RBP, n=192).difference(circ(A + KB, n=192)).difference(rot(six(pin_slot()), 30.0)).difference(six(circ(5.5, (27.5, 0.0))))


@lru_cache(None)
def windows():
    """앞 우리판의 줄 창(롤러가 +x 쪽일 때 하나치): 롤러 핀 둘레를 뺀 세 구역의 네모 창. 롤러마다 똑같은 자리에 있어 도는 내내 같은 만큼 보임"""
    pw, g = SKR + TP + 2.1, [pin_slot()]
    for k in range(3):
        for a, b, v, w in ((0.0, 26.3, GBAR / 2, SLOT), (28.4, 43.2, pw, SLOTM), (45.6, RFP, GBAR / 2, SLOT)):
            v += (w + GBAR) * k
            g += [box(a, v, b, v + w), box(a, -v - w, b, -v)]
    spokes = [LineString([(0.0, 0.0), pol(80.0, a)]).buffer(SPOKE) for a in (30.0, -30.0)] + [circ(PT + PFIT + 2.2, pol(R_POST, a)) for a in (30.0, -30.0)]
    g = unary_union(g).intersection(circ(RFP - 2.3, n=192)).difference(circ(HUB, n=128)).intersection(Polygon([(0.0, 0.0), pol(90.0, 30.0), pol(90.0, -30.0)])).difference(unary_union(spokes))
    near = box(0.0, -30.0, 27.4, 30.0)
    g = g.difference(near).buffer(-1.7, 16).buffer(1.7, 16).union(g.intersection(near).buffer(-2.5, 16).buffer(2.5, 16))      # 가운데 쪽 창은 끝을 더 둥글게(힘이 모이지 않게)
    return unary_union([q for q in getattr(g, "geoms", [g]) if q.area > 12.0])


@lru_cache(None)
def front_plan():
    return circ(RFP, n=256).difference(circ(H_FP, n=64)).difference(rot(six(windows()), 30.0))


@lru_cache(None)
def thick_plan(k):
    """앞 우리판의 두꺼운 가운데(0)와 중간(1)의 바깥 윤곽"""
    return Polygon([pol(HEX[k] / math.cos(30 * DEG), 60.0 * i) for i in range(6)]).intersection(circ(R_MID, n=192)).buffer(-3.0, 16).buffer(3.0, 16)


@lru_cache(None)
def base_low():
    """받침판의 안쪽 낮은 판: 가운데와 테두리를 잇는 살 여섯"""
    g = circ(26.0).union(circ(RBASE).difference(circ(RCUP - 2.0))).union(six(LineString([(0.0, 0.0), (RCUP, 0.0)]).buffer(8.0)))
    return g.buffer(5.0, 24).buffer(-5.0, 24)


# ═════════════════ 입체(풀리 가운데가 원점, z 는 조립한 높이) ═════════════════
def cross_hole(z, L=60.0, flip=False):
    """x 쪽으로 가로지르는 구멍(꼬치에 꼭 맞음, 지붕은 앞쪽. flip: 뒤집어 뽑는 부품이라 지붕이 뒤쪽)"""
    t = teardrop(K.FIT_D / 2)
    return K.prism(affinity.scale(t, 1.0, -1.0, origin=(0, 0)) if flip else t, -L / 2, L / 2).rotate((90.0, 0.0, 90.0)).translate((0.0, 0.0, z))


TICKS = tuple(30.0 * i for i in range(12))


RF, RS = 2.5, 1.5                                     # 축의 뿌리와 목의 단차를 둥글린 반지름
SOLID, Z_SL = (11.75, 14.7), Z_A - 3.0                # 굵은 축의 속을 벽으로 채우는 좁은 틈의 반지름(뒷면에서 파고, 여섯 군데는 안 파서 이어 둠)과 끝나는 높이


def shaft_side():
    """축의 옆모습 [(반지름, 높이)]: 뿌리와 단차를 둥글림"""
    arc = lambda x, z, r, a0, a1: [(x + r * math.cos(t * DEG), z + r * math.sin(t * DEG)) for t in np.linspace(a0, a1, 13)]      # noqa: E731
    return [(A + RF, Z_IN - 0.5), *arc(A + RF, Z_IN + RF, RF, 270.0, 180.0), (A, Z_A - 0.6), (A - 0.6, Z_A), *arc(NECK + RS, Z_A + RS, RS, 270.0, 180.0)]


@lru_cache(None)
def base_local():
    """받침판과 고정 축(한 몸)"""
    m = K.prism(base_low(), 0.0, Z_IN) + spin([(RCUP, 0.0), (RBASE, 0.0), (RBASE, Z_RING - 0.6), (RBASE - 0.6, Z_RING), (RCUP, Z_RING)], 256)
    m = m + spin([(0.0, 0.0), (A, 0.0), *shaft_side(), (NECK, Z_TOP - 0.8), (NECK - 0.8, Z_TOP), (0.0, Z_TOP)])
    for h in H_B:
        x, y = K.hole(h)
        m = m - _cyl(K.FIT_D / 2, -1.0, 90.0, x - C[0], y - C[1], 48)
    for a in TICKS:
        m = m - vee(RIM + 0.6, RBASE + 1.0, a, Z_RING, 4.0 if a == 90.0 else 2.0)
    for q in NSLIT:                                                           # 목의 속을 벽으로 채우는 좁은 틈
        m = m - K.prism(circ(q + 0.25).difference(circ(q - 0.25)), Z_A - 6.0, 90.0)
    ribs = K.prism(six(box(0.0, -2.0, 30.0, 2.0)), -2.0, 90.0)                 # 굵은 축의 속: 뿌리까지 벽으로 채움
    for q, z in (*((q, Z_SL) for q in SOLID), *((q, Z_A - 5.9) for q in NSLIT)):
        m = m - (spin([(q - 0.25, -1.0), (q + 0.25, -1.0), (q + 0.25, z), (q, z + 0.25), (q - 0.25, z)], 192) - ribs)
    m = m - K.prism(circ(BORE), 1.6, 90.0)
    return tidy(m - cross_hole(Z_Q))


@lru_cache(None)
def back_local():
    """뒤 우리판과 기둥 여섯"""
    m = K.prism(back_plan(), Z_B0, Z_B0 + TB) - mf.Manifold.cylinder(2.8, A + KB + 2.2, A + KB - 0.6, 192).translate((0.0, 0.0, Z_B0 - 0.1))      # 구멍의 뒤 모서리를 빗겨 깎아 축의 둥근 뿌리를 피함
    for i in range(6):
        x, y = pol(R_POST, 60.0 * i)
        m = m + _cyl(PQ, Z_B0 + 0.1, Z_F0, x, y, 64) + _cyl(PTS[i], Z_F0 - 0.1, Z_PT - 0.5, x, y, 48) + mf.Manifold.cylinder(0.5, PTS[i], PTS[i] - 0.5, 48).translate((x, y, Z_PT - 0.5))
    return tidy(m)


@lru_cache(None)
def front_local():
    """앞 우리판. 가운데가 앞으로 두 단 두꺼움(힘이 큰 데). 바깥쪽 앞면의 세모 홈이 도는 표시"""
    m, hole = mf.Manifold(), circ(H_FP, n=64).union(rot(six(windows()), 30.0))
    for g, z in ((circ(RFP, n=64), Z_F1), (thick_plan(1), Z_F2), (thick_plan(0), Z_FH)):
        m = m + K.prism(g.difference(hole), Z_F0, z)
    m = m - mf.Manifold.cylinder(2.1, H_FP + 1.5, H_FP - 0.6, 100).translate((0.0, 0.0, Z_F0 - 0.1))      # 축의 둥근 단차를 피함
    for i in range(6):
        m = m - _cyl(PTS[i] + PFIT, 0.0, 90.0, *pol(R_POST, 60.0 * i), 48)
    return tidy(m - vee(R_MID + 1.0, RFP + 1.0, MARK_C, Z_F1, 3.0))


NSLIT, BORE = (8.8,), 5.35                            # 축의 목에 낸 좁은 둥근 틈의 반지름, 가운데의 막힌 구멍(여기를 채우면 빗장 구멍 옆에 0.6 mm 조각이 남음)
SLITS = (53.6, 57.3, 61.0, 64.7)                      # 풀리의 속을 벽으로 채우는 좁은 틈(뒷면)
MARK_C = 120.0                                         # 우리의 표시가 있는 쪽(기둥 위)


@lru_cache(None)
def pulley_local():
    """풀리: 매끈한 구멍, 줄 홈, 두 면에 도는 표시(세모 홈). 좁은 틈이 있는 면이 뒤"""
    zc, h = (Z_R0 + Z_R1) / 2, W / 2
    m = spin([(R + 0.5, -h), (RIM - 0.5, -h), (RIM, -h + 0.5), (RIM, -GH[1]), (GRV, -GH[0]), (GRV, GH[0]), (RIM, GH[1]), (RIM, h - 0.9), (RIM - 0.5, h - 0.4), (LAND + 0.4, h - 0.4), (LAND, h), (R + 0.5, h), (R, h - 0.5), (R, -h + 0.5)], 256).translate((0.0, 0.0, zc))
    ribs = K.prism(unary_union([rot(box(0.0, -4.0, 99.0, 4.0), 15.0 + 30.0 * i) for i in range(12)]), -9.0, 99.0)
    for q in SLITS:                                                           # 한 면에서 파 들어간 좁은 둥근 틈(지붕은 45도, 12군데는 안 파서 살로 남김): 벽이 많아져 무거워짐
        m = m - (spin([(q - 0.4, Z_R0 - 1.0), (q + 0.4, Z_R0 - 1.0), (q + 0.4, Z_R1 - 3.0), (q, Z_R1 - 2.6), (q - 0.4, Z_R1 - 3.0)], 192) - ribs)
    return tidy(m - vee(RFP + 3.2, RIM + 1.0, 0.0, Z_R1 - 0.4, 3.0) - vee(RFP + 3.2, RIM + 1.0, 0.0, Z_R0, 3.0, -1))


@lru_cache(None)
def roller_local():
    """롤러(여섯이 똑같음). 가운데 구멍에 꼬치를 꼭 끼움. 옆 구멍은 도는 표시"""
    m = spin([(0.0, 0.0), (B - 0.5, 0.0), (B, 0.5), (B, W - 0.5), (B - 0.5, W), (0.0, W)], 128).translate((0.0, 0.0, Z_R0))
    return tidy(m - _cyl(K.FIT_D / 2, 0.0, 90.0, n=48) - _cyl(MARK_H, 0.0, 90.0, MARK_R, 0.0, 48))


@lru_cache(None)
def washer_local():
    """눈금 뚜껑: 목에 씌우고 빗장 꼬치를 가로질러 붙듦. 앞 우리판이 앞으로 빠지는 것을 막고 안 돎"""
    h = RWS - RWT
    m = spin([(0.0, Z_W0), (RWS, Z_W0), (RWS, Z_W1 - h), (RWT, Z_W1), (0.0, Z_W1)]) - _cyl(NECK + 0.3, Z_W0 - 1.0, Z_TOP + 0.2, n=192)
    m = m - cross_hole(Z_Q, flip=True)
    for a in TICKS:
        m = m - vee(6.0, RWS + 1.0, a, Z_W1, 2.4 if a == 90.0 else 1.4)
    return tidy(m)


def pin_local():
    return _cyl(SKR, Z_PIN, Z_PIN + SK_PIN, n=32)


# ═════════════════ 자세 ═════════════════
def dims(e=0.0):
    """모든 윤곽이 한쪽으로 e 통통할 때: (풀리 구멍, 고정 축, 롤러, 우리와 축의 틈, 핀이 옆으로 노는 틈, 핀 자리의 안쪽과 바깥 끝)"""
    return R - e, A + e, B + e, KB - 2 * e, TP - e, U_IN + e, U_OUT - e


def ratio_of(e=0.0):
    """위쪽 롤러가 안 미끄러지고 구를 때 (우리, 롤러)가 풀리 한 바퀴에 도는 바퀴 수. 롤러의 가운데는 풀리 구멍 면의 반 빠르기로 감"""
    r, a, b, *_ = dims(e)
    return r / (2 * (a + b)), r / (2 * b)


def lowest(cs, far, g=(0.0, -1.0)):
    """가운데 cs 마다 far 안에 있어야 하는 점이 g 쪽으로 가장 멀리 갈 수 있는 자리(원판들의 겹친 데에서)와 거기서 닿은 원판들"""
    g = np.array(g) / np.hypot(*g)
    cand = [(c + far * g, (i,)) for i, c in enumerate(cs)]
    for i, j in itertools.combinations(range(len(cs)), 2):
        d = cs[j] - cs[i]
        L = float(np.hypot(*d))
        if 1e-9 < L < 2 * far:
            h = math.sqrt(far * far - L * L / 4) / L
            cand += [((cs[i] + cs[j]) / 2 + s * h * np.array([-d[1], d[0]]), (i, j)) for s in (1, -1)]
    ok = [(float(p @ g), k, tuple(p), w) for k, (p, w) in enumerate(cand) if all(np.hypot(*(p - c)) <= far + 1e-7 for c in cs)]
    v = max(ok)
    return np.array(v[2]), v[3]


@lru_cache(None)
def pose(phi, e=0.0, gap=0.004):
    """풀리를 phi 도 돌린 자세(풀리 가운데가 아니라 고정 축의 가운데가 원점): dict(풀리 (각, 자리), 우리 (각, 자리), 롤러 [(각, 자리)], 짐 받는 롤러). 우리는 제 무게로 뒤 우리판의 구멍만큼 내려앉고, 위쪽 롤러는 축에 얹히고, 풀리는 위쪽 롤러에 걸려 가장 낮은 자리에, 아래쪽 롤러는 풀리 구멍의 바닥에 놓임. 롤러 표시의 처음 쪽은 우리에서 볼 때 60도씩 고르게(끼우는 쪽이 정해져 있지 않으므로 고른 평균을 봄). gap: 안 눌리는 데에 남기는 틈"""
    r, a, b, k, tp, u0, u1 = dims(e)
    cr, sr = ratio_of(e)
    ps, s = cr * phi, np.array([0.0, -(k - gap)])
    ax = [np.array(pol(1.0, ps + t)) for t in ANG]
    on = []
    for n in ax:                                                              # 축에 얹힌 자리: s + u n 의 길이가 a + b
        q = float(s @ n)
        on.append(s + (-q + math.sqrt(q * q - float(s @ s) + (a + b + gap / 4) ** 2)) * n)
    p, w = lowest([q for q in on if q[1] > 0.0], r - b)
    p = p * (1.0 - gap / 4 / np.hypot(*p))
    pos = []
    for n, q in zip(ax, on):
        if n[1] < -0.17:                                                      # 아래쪽: 풀리 구멍에 닿을 때까지 내려감
            d = s - p
            t = float(d @ n)
            u = min(-t + math.sqrt(t * t - float(d @ d) + (r - b - gap) ** 2), u1)
            q = s + max(u, float((q - s) @ n)) * n
        pos.append(q)
    up = [i for i, q in enumerate(on) if q[1] > 0.0]
    return dict(pulley=(phi, tuple(p)), cage=(ps, tuple(s)), rollers=[(sr * phi + 120.0 * i, tuple(q)) for i, q in enumerate(pos)], load=tuple(up[i] for i in w), on=[tuple(q) for q in on])


ROLLERS = tuple(f"롤러 {i + 1}" for i in range(6))


def movers(phi, e=0.0):
    q = pose(phi, e)
    at = lambda c: (c[0] + C[0], c[1] + C[1])                                 # noqa: E731
    out = {"풀리": _place(pulley_local(), q["pulley"][0], at(q["pulley"][1])), "뒤 우리판": _place(back_local(), q["cage"][0], at(q["cage"][1])), "앞 우리판": _place(front_local(), q["cage"][0], at(q["cage"][1]))}
    for i, (nm, (a, c)) in enumerate(zip(ROLLERS, q["rollers"])):
        out[nm], out[f"롤러 핀 {i + 1}"] = _place(roller_local(), a, at(c)), _place(pin_local(), a, at(c))
    return out


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -90.0, 90.0, *K.hole(h), 48)
    return b


@lru_cache(None)
def statics():
    t = (C[0], C[1], 0.0)
    st = {"받침판과 축": base_local().translate(t), "눈금 뚜껑": washer_local().translate(t), "뒤판": board_solid(),
          "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))}
    st.update({f"받침판 꼬치 {h}": _cyl(SKR, SK_BACK, SK_BACK + SK_B, *K.hole(h), 32) for h in H_B})
    st["빗장 꼬치"] = _cyl(SKR, -SK_Q / 2, SK_Q / 2, n=32).rotate((0.0, 90.0, 0.0)).translate((*C, Z_Q))
    return st


def all_solids(phi=0.0):
    return {**statics(), **movers(phi)}


POSES = [15.0 * k for k in range(24)] + [367.0 * k for k in range(1, 9)]


def over():
    """모든 부품·꼬치·뒤판·바닥판 쌍의 겹침과, 풀리를 0.3 내렸을 때 짐 받는 롤러와 겹치는 부피의 최소(얹혀 있다는 뜻)"""
    low = min(sum(X.hit(m["풀리"].translate((0.0, -0.3, 0.0)), m[ROLLERS[i]]) for i in pose(t)["load"]) for t in POSES[:24] for m in (movers(t),))
    return *X.overlap(statics(), movers, POSES, skip=[{"뒤판", "바닥판"}]), low


# ═════════════════ 보임(원본을 처음 볼 때의 눈 자리에서) ═════════════════
EYE = X.model_eye(VIEW_POS, VIEW_AT, (*C, (Z_R0 + Z_R1) / 2), SCALE)


def _grid(g, z, h=0.8):
    x0, y0, x1, y1 = g.bounds
    q = [(x, y) for x in np.arange(x0 + h / 2, x1, h) for y in np.arange(y0 + h / 2, y1, h)]
    q = [p for p, k in zip(q, shapely.contains(g, shapely.points(q))) if k]
    return np.array([(x + C[0], y + C[1], z) for x, y in q])


def spots(phi):
    """요점마다 볼 점: 맞닿은 자리는 둘레 5 mm 원 안의 롤러와 상대의 앞면(250 과 같은 크기), 표시는 그 자리"""
    q = pose(phi)
    zf, (pa, pc), (ca, cc) = Z_R1 + 0.05, q["pulley"], q["cage"]
    ro = [circ(B, c, 48) for _, c in q["rollers"]]
    a_, b_, m_ = [], [], []
    for i, (ang, c) in enumerate(q["rollers"]):
        n = np.array(c) / np.hypot(*c)
        a_.append(_grid(Point(*(A * n)).buffer(5.0).intersection(ro[i].union(circ(A))), zf))
        d = np.array(c) - np.array(pc)
        d = d / np.hypot(*d)
        o5 = Point(*(np.array(pc) + R * d)).buffer(5.0)
        b_.append(_grid(o5.intersection(ro[i].union(circ(RIM, pc).difference(circ(R, pc)))), zf))
        m_.append(_grid(circ(MARK_H, pol(MARK_R, ang, c), 24), zf, 0.6))
    line = lambda r0, r1, w, a, c: put(box(r0, -w / 2, r1, w / 2), a, c)      # noqa: E731
    return {"롤러와 고정 축이 맞닿은 자리": np.concatenate(a_), "롤러와 풀리 구멍이 맞닿은 자리": np.concatenate(b_), "롤러의 도는 표시": np.concatenate(m_),
            "우리의 도는 표시": _grid(line(R_MID + 1.0, RFP, 3.0, ca + MARK_C, cc), Z_F1 + 0.05), "풀리의 도는 표시": _grid(line(RFP + 3.2, RIM, 3.0, pa, pc), zf - 0.4)}


def see():
    """요점이 원본 눈 자리에서 보이는 몫"""
    keys = tuple(spots(0.0))
    solid = lambda t: [v for k, v in all_solids(t).items() if k not in ("뒤판",) and k != "바닥판" and "받침판 꼬치" not in k]      # noqa: E731
    return X.seen({k: (lambda t, k=k: spots(t)[k]) for k in keys}, solid, [15.0 * i for i in range(24)], EYE)


# ═════════════════ 무게 ═════════════════
RHO, FILL, G_ACC = 1.24e-3, 0.15, 9.81e-3             # PLA 무게(g/세제곱 mm), 채움, g → 뉴턴


@lru_cache(None)
def masses(solid=False):
    """부품마다 무게(뉴턴). solid: 속이 꽉 찬 것으로, 아니면 벽 4겹과 위아래 껍데기에 속 15퍼센트로(0.4 mm 마다 잘라 셈). 0 과 1 사이의 수를 주면 그만큼 채운 것으로"""
    fill = FILL if solid is False else float(solid)
    out = {"핀": math.pi * SKR ** 2 * SK_PIN * 0.7e-3 * G_ACC}                # 대나무 꼬치
    for nm, f in (("풀리", pulley_local), ("뒤 우리판", back_local), ("앞 우리판", front_local), ("롤러", roller_local)):
        m, V = f(), 0.0
        b = m.bounding_box()
        cut = [K.D.man_slice(m, float(z)).buffer(0) for z in np.arange(b[2] + 0.2, b[5], 0.4)]
        for i, g in enumerate(cut):
            V += g.area
            if 3 <= i < len(cut) - 3 and fill < 1:
                V -= (1 - fill) * g.buffer(-WALL).intersection(cut[i - 3]).intersection(cut[i + 3]).area
        out[nm] = V * 0.4 * RHO * G_ACC
    out["롤러"] += out["핀"]
    out["우리"] = out["뒤 우리판"] + out["앞 우리판"]
    return out


# ═════════════════ 구르는가 미끄러지는가 ═════════════════
L_SLOT = Z_F0 - (Z_B0 + TB)                           # 두 우리판 사이. 핀은 적어도 이만큼 떨어진 두 데에서 붙들림


def skew_of(e=0.0):
    """롤러가 가장 많이 비뚤어지는 각(라디안): 핀이 앞뒤 홈에서 서로 반대로 끝까지 밀리고, 앞 우리판도 기둥 끝의 틈만큼 돌아갔을 때. 곧은 핀은 홈의 두께 내내 벽 안에 있어야 하므로 두 끝(뒤 우리판의 뒷면, 핀의 앞 끝)에서 멈춤.
    롤러가 핀 위에서 구멍의 틈만큼 더 기우는 것까지"""
    return math.atan((2 * (TP - e) + 2 * (PFIT - e if e < 0 else PFIT) * RC / R_POST) / (Z_PIN + SK_PIN - 0.6 - Z_B0)) + (K.FIT_D - K.SKEWER_D) / W


@lru_cache(None)
def roll_state(e=0.0, solid=False, n=30):
    """우리가 60도 도는 동안(같은 모양이 되풀이됨) 자세마다: (짐 받는 롤러마다의 누르는 힘, 롤러 여섯의 무게가 축 둘레로 도는 힘 N mm). 풀리의 무게만 걸림"""
    w, out = masses(solid), []
    for k in range(n):
        q = pose(60.0 / ratio_of(e)[0] / n * (k + 0.5), e)
        p, us = np.array(q["pulley"][1]), []
        for i in q["load"]:
            d = np.array(q["on"][i]) - p
            us.append(d / np.hypot(*d))                                       # 롤러가 풀리를 미는 쪽
        f = np.array([0.0, w["풀리"]])
        N = [w["풀리"] / max(us[0][1], 1e-9)] if len(us) == 1 else np.linalg.solve(np.stack(us, 1), f).tolist()
        out.append((tuple(N), w["롤러"] * sum(c[0] for _, c in q["rollers"])))
    return out


@lru_cache(None)
def cage_arm(e=0.0):
    """우리의 무게(롤러 다섯도 얹힌 것으로)가 앞뒤 두 구멍에 나뉘어 걸릴 때 쓸리는 반지름: 무게 가운데의 높이로 나눔"""
    w, z = masses(), []
    for f in (back_local, front_local):
        m = f()
        zs = np.arange(m.bounding_box()[2] + 0.5, m.bounding_box()[5], 1.0)
        a = np.array([K.D.man_slice(m, float(q)).area for q in zs])
        z.append(float((a * zs).sum() / a.sum()))
    W5, zr = 5 * w["롤러"], (Z_R0 + Z_R1) / 2
    zc = (w["뒤 우리판"] * z[0] + w["앞 우리판"] * z[1] + W5 * zr) / (w["우리"] + W5)
    k = (zc - Z_B0 - TB / 2) / (Z_F0 + TH / 2 - Z_B0 - TB / 2)
    return k * (NECK + KB - e) + (1 - k) * (A + KB - e)


def roll_use(mu, e=0.0, solid=False, F=0.0):
    """짐 받는 롤러가 우리를 끌거나 붙드는 데 쓰는 마찰을 있는 마찰로 나눈 값(가장 나쁜 자세). 1 보다 작으면 굴러감.
    우리의 짐: 우리와 롤러 다섯의 무게로 앞뒤 우리판의 구멍이 축에 쓸림 + 롤러마다 핀이 홈에 쓸림(롤러는 우리에 대해, 우리가 도는 것의 축 반지름 나누기 롤러 반지름 배로 돎) + 치우친 롤러의 무게. F: 손이 풀리를 위로 들어 주는 힘"""
    w, worst = masses(solid), 0.0
    a, b = A + e, B + e
    for N, tq in roll_state(e, solid):
        k = max(1.0 - F / w["풀리"], 1e-9)
        D = mu * ((w["우리"] + 5 * w["롤러"]) * cage_arm(e) + 5 * w["롤러"] * math.hypot(1.0, mu) * SKR / b * a) + abs(tq)
        u = D / (2 * (a + b)) * (1 + mu * SKR / b) / (mu * max(N) * k)          # 우리를 미는 것이 가장 세게 눌린 롤러 하나뿐이라고 봄
        worst = max(worst, u)
    return worst


def slip_of(mu, e, solid=False):
    """짐 받는 롤러가 모두 한쪽으로 끝까지 비뚤어졌을 때, 옆으로 쓸리는 동안 앞으로도 조금씩 미끄러지는 몫(롤러가 가는 빠르기에 대한 비): (우리가 늦어지는 몫, 빨라지는 몫). 마찰은 한 자리에서 옆과 앞으로 나눠 씀.
    늦어지는 것: 롤러가 우리를 끎(roll_use). 빨라지는 것: 비뚤어진 롤러가 풀리를 앞으로 밀고, 풀리가 앞 우리판을 문질러 우리를 앞으로 끎(우리의 저항이 하나도 없다고 봄). 둘은 우리를 서로 반대로 밀어서 더해지지 않음"""
    u, k, t = roll_use(mu, e, solid), mu * (R + LAND) / 2 / (2 * (RC + 2 * e)), math.tan(skew_of(e))
    return (t * u / math.sqrt(1 - u * u) if u < 1 else float("inf")), t * k


@lru_cache(None)
def cage_turns():
    """풀리를 한 바퀴 돌릴 때 우리가 도는 각의 범위(도): 이름 → (가장 작은, 가장 큰). 처음과 끝에서 풀리가 틈만큼 옆으로 옮겨 앉는 것과 핀이 홈에서 노는 것까지"""
    out = {}
    for nm, es, sk in (("제 크기, 롤러가 곧음", (0.0,), 0.0), ("0.3 mm 크거나 작게, 롤러가 곧음", (-0.3, 0.0, 0.3), 0.0), ("0.3 mm 크거나 작게, 롤러가 비뚤어짐", (-0.3, 0.0, 0.3), 1.0)):
        lo, hi = 9e9, 0.0
        for e in es:
            c = ratio_of(e)[0]
            xs = [pose(t, e)["pulley"][1][0] for t in np.linspace(0.0, 60.0 / c, 41)]
            rock = ((max(xs) - min(xs)) / 2 + 2 * (TP - e)) / (RC + 2 * e) / DEG      # 롤러 가운데는 풀리가 옆으로 간 거리의 반만큼 감
            late, fast = np.max([slip_of(mu, e, q) for mu in MUS for q in (False, True)], axis=0) if sk else (0.0, 0.0)
            lo, hi = min(lo, 360.0 * c * (1 - late) - rock), max(hi, 360.0 * c * (1 + fast) + rock)
        out[nm] = (lo, hi)
    return out


@lru_cache(None)
def drag(mu, solid=False):
    """풀리를 천천히 돌리는 데 드는 돌림힘(뉴턴 mm): (롤러가 구를 때 가장 나쁘게, 풀리 구멍이 막힌 롤러 위에서 미끄러질 때, 같은 무게의 풀리를 고정 축에 바로 끼웠을 때)"""
    w = masses(solid)
    D = mu * ((w["우리"] + 5 * w["롤러"]) * cage_arm() + 5 * w["롤러"] * math.hypot(1.0, mu) * SKR / B * A)
    roll = D * RATIO * (1 + mu * SKR / B)
    return roll, mu * min(sum(N) for N, _ in roll_state(0.0, solid)) * R, mu * w["풀리"] * A


FILLS = (False, 0.2, 0.3)                             # 속 채움: 15퍼센트, 그보다 많이 채워졌을 때


def heavy(mu, roll, w, load=5.0):
    """풀리에 load 뉴턴 짐을 걸고 짐 받는 롤러가 모두 끝까지 비뚤어졌을 때의 돌림힘: (롤러로 받칠 때, 축에 바로 끼웠을 때). 짐이 없을 때의 roll 에, 롤러가 옆으로 쓸리는 것과 그 힘으로 풀리가 앞 우리판에 눌려 쓸리는 것을 더함"""
    N, t = w + load, math.tan(skew_of(-0.3))
    return roll + mu * N * R * t + mu * mu * N * (R + LAND) / 2 * (1 - RATIO), mu * N * A


# ═════════════════ 풀리를 받치는 힘 ═════════════════
@lru_cache(None)
def contacts(psi=0.0, e=0.0):
    """풀리가 기댈 수 있는 데: (이름, 닿는 자리(축의 가운데가 원점), 풀리를 미는 쪽, 처음 틈). psi: 우리의 각"""
    out, r = [], R - e
    for i, t in enumerate(ANG):
        n = pol(1.0, t + psi)
        out += [(ROLLERS[i], (r * n[0], r * n[1], z), (*n, 0.0), CL - 4 * e) for z in (Z_R0 + 0.5, Z_R1 - 0.5)]
    out += [("앞 우리판", (*pol(q, a), Z_R1), (0.0, 0.0, -1.0), Z_F0 - Z_R1) for q in (R + 0.5, LAND) for a in range(0, 360, 10)]
    out += [("받침판", (*pol(q, a), Z_R0), (0.0, 0.0, 1.0), Z_R0 - Z_RING) for q in (RCUP, RIM - 0.5) for a in range(0, 360, 10)]
    return out


def hold(loads, psi=0.0, e=0.0, kc=300.0):
    """힘들 [(자리, 힘)] 을 풀리에 걸 때 기대는 데마다의 힘 {이름: [(힘, 자리, 쪽)]} 과 밀린 양(x, y, z, 기운 각 둘). 눌린 에너지가 가장 작은 자리를 뉴턴 방법으로 풂(n250 과 같음)"""
    Q = contacts(psi, e)
    p, n, g = (np.array([c[i] for c in Q], float) for i in (1, 2, 3))
    row = lambda q, d: np.concatenate([d, np.cross(q, d)[..., :2]], -1)       # noqa: E731
    M, f = row(p, n), sum(row(np.array(q, float), np.array(d, float)) for q, d in loads)
    u, eps = np.zeros(5), np.array([1e-4, 1e-4, 1e-4, 1e-2, 1e-2])
    en = lambda u: float(kc * (np.maximum(-(M @ u + g), 0.0) ** 2).sum() / 2 - f @ u + (eps * u * u).sum() / 2)      # noqa: E731
    for _ in range(300):
        d = np.maximum(-(M @ u + g), 0.0)
        G = -(M.T @ (kc * d)) - f + eps * u
        if np.linalg.norm(G[:3]) < 1e-7 and np.linalg.norm(G[3:]) < 1e-5:
            break
        on = d > 0
        s, t, e0 = np.linalg.solve(kc * M[on].T @ M[on] + np.diag(eps), -G), 1.0, en(u)
        while en(u + t * s) > e0 + 1e-4 * t * float(G @ s) and t > 1e-7:
            t /= 2
        u = u + t * s
    out = {}
    for c, v in zip(Q, np.maximum(-(M @ u + g), 0.0) * kc):
        if v > 1e-7:
            out.setdefault(c[0], []).append((float(v), c[1], c[2]))
    return out, u


# ═════════════════ 안 잠김과 손 힘 ═════════════════
SLANT = {"곧게": ((0.0, 0.0),), "안팎으로 15도": ((15.0, 0.0), (-15.0, 0.0)), "앞뒤로 15도": ((0.0, 15.0), (0.0, -15.0))}


@lru_cache(None)
def locks():
    """(손 높이, 비스듬한 정도) → (잠기기 시작하는 마찰 계수의 최소, 그때 마찰이 드는 팔, 돌리는 팔). 롤러가 하나도 안 구르고 풀리 구멍이 롤러 위에서 미끄러지는 가장 나쁜 때. 앞 우리판과 받침판에 쓸리는 것까지"""
    out = {}
    for e, psi, (zn, z), (sn, vs), a, w in itertools.product((-0.3, 0.0, 0.3), (0.0, 30.0), (("풀리 테의 앞쪽", Z_R1), ("풀리 테의 뒤쪽", Z_R0)), SLANT.items(), range(0, 60, 10), (1, -1)):
        for side, fwd in vs:
            t, f = a + 90.0 * w + side, math.cos(fwd * DEG)
            d = (f * math.cos(t * DEG), f * math.sin(t * DEG), math.sin(fwd * DEG))
            r, _ = hold([((*pol(RIM + e, a), z), d)], psi, e)
            s, arm = sum(N * math.hypot(*p[:2]) for v in r.values() for N, p, _ in v), (RIM + e) * f * math.cos(side * DEG)
            q = out.get(zn + " " + sn, (99.0, 0.0, 1.0))
            out[zn + " " + sn] = min(q, (arm / s, s, arm))
    return out


def hand_need(mu, f, arm, load=1.0, rolling=False):
    """풀리 테에 load 뉴턴 짐을 단 채 천천히 돌리는 손 힘. 롤러가 안 구르고 미끄러질 때(가장 나쁨)"""
    W = masses(True)["풀리"]
    return (load * RIM + mu * (W + load) * 1.155 * R) / (arm - mu * f) if arm > mu * f else float("inf")


@lru_cache(None)
def grab(F=HOLD):
    """손이 풀리 테(앞 모서리와 뒤 모서리, 30도마다)를 F 로 26 방향으로 밀고 당길 때마다: (각, 방향, 우리의 각, 기대는 힘들, 밀린 양)"""
    g = [((0.0, 0.0, (Z_R0 + Z_R1) / 2), (0.0, -masses()["풀리"], 0.0))]
    return [(a, d, psi, *hold([*g, ((*pol(RIM, a), z), tuple(F * x for x in d))], psi)) for a in range(0, 360, 30) for z in (Z_R0, Z_R1) for d in X.DIRS for psi in (0.0, 30.0)]


# ═════════════════ 앞 우리판을 앞으로 당길 때(판 유한 요소, 공통 셈에 없는 앞뒤 굽힘) ═════════════════
def plate_ke(P, D, G, nu=0.35):
    """네모 칸(n, 4, 2)들의 굳기(n, 12, 12): 마디마다 (밀림, x 쪽 기울기, y 쪽 기울기). D 굽힘 굳기, G 전단 굳기(칸마다). 얇은 판에서도 안 굳는 네 마디 판 요소(변 가운데에서 잰 전단을 이음)"""
    n, K1 = len(P), 0.0
    C = np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
    edge = lambda i, j: _tie(P, i, j)                                         # noqa: E731
    lo, hi, le, ri = edge(0, 1), edge(3, 2), edge(0, 3), edge(1, 2)
    q = 1 / math.sqrt(3.0)
    for s, t in itertools.product((-q, q), (-q, q)):
        b, det = _grad(P, s, t)
        B = np.zeros((n, 3, 12))
        B[:, 0, 1::3], B[:, 1, 2::3], B[:, 2, 1::3], B[:, 2, 2::3] = b[:, 0], b[:, 1], b[:, 1], b[:, 0]
        J = _jac(P, s, t)
        g = np.linalg.inv(J) @ np.stack([((1 - t) * lo + (1 + t) * hi) / 2, ((1 - s) * le + (1 + s) * ri) / 2], 1)
        K1 = K1 + np.swapaxes(B, 1, 2) @ C @ B * (D * det)[:, None, None] + np.swapaxes(g, 1, 2) @ g * (G * det)[:, None, None]
    return K1


def _tie(P, i, j):
    """변 i, j 의 가운데에서 변을 따른 전단(n, 12)"""
    out, d = np.zeros((len(P), 12)), (P[:, j] - P[:, i]) / 2
    out[:, 3 * i], out[:, 3 * j] = -0.5, 0.5
    for k in (i, j):
        out[:, 3 * k + 1], out[:, 3 * k + 2] = -d[:, 0] / 2, -d[:, 1] / 2
    return out


def _dn(s, t):
    return np.array([[t - 1, 1 - t, 1 + t, -1 - t], [s - 1, -1 - s, 1 + s, 1 - s]]) / 4


def _jac(P, s, t):
    return _dn(s, t) @ P


def _grad(P, s, t):
    J = _jac(P, s, t)
    return np.linalg.inv(J) @ _dn(s, t), np.linalg.det(J)


def plate_solve(M, Ke, fixed, F, eps=1e-6):
    """X.Mesh 그물 M 위의 판을 줄마다 묶어 곧바로 풂. fixed: 0 으로 묶는 자유도(마디, 3), F: (마디 * 3, 경우 수). 몸째 움직이지 않게 아주 무른 받침 eps 를 깖"""
    nx, ny, m, (ii, jj) = M.nx, M.ny, 3 * (M.ny + 1), M.ij
    fix = (fixed | ~M.used[:, None]).reshape(ny + 1, nx + 1, 3).transpose(1, 0, 2).reshape(nx + 1, m)
    r = F.reshape(ny + 1, nx + 1, 3, -1).transpose(1, 0, 2, 3).reshape(nx + 1, m, -1).copy()
    r[fix] = 0.0
    il, ir, S, Y, Z = [0, 1, 2, 9, 10, 11], [3, 4, 5, 6, 7, 8], np.zeros((m, m)), [], []
    on = [np.nonzero(~f)[0] for f in fix]                                     # 줄마다 안 묶인 자유도만 풂(창과 바깥은 건너뜀)
    for i in range(nx + 1):
        w, a = np.nonzero(ii == i)[0], on[i]
        S[np.arange(0, m, 3), np.arange(0, m, 3)] += eps
        if i == nx:
            Z.append(np.linalg.solve(S[np.ix_(a, a)], r[i][a]))
            break
        d = (3 * (jj[w][:, None] + np.array([0, 0, 0, 1, 1, 1])) + np.array([0, 1, 2, 0, 1, 2])).astype(int)
        ke, nxt, B, b = Ke[w], np.zeros((m, m)), np.zeros((m, m)), on[i + 1]
        at = (d[:, :, None], d[:, None, :])
        np.add.at(S, at, ke[:, il][:, :, il])
        np.add.at(nxt, at, ke[:, ir][:, :, ir])
        np.add.at(B, at, ke[:, il][:, :, ir])
        B = B[np.ix_(a, b)]
        q = np.linalg.solve(S[np.ix_(a, a)], np.concatenate([B, r[i][a]], 1))
        Y.append(q[:, :len(b)])
        Z.append(q[:, len(b):])
        r[i + 1][b] -= B.T @ Z[-1]
        nxt[np.ix_(b, b)] -= B.T @ Y[-1]
        S = nxt
    out = np.zeros_like(r)
    for i in range(nx, -1, -1):
        if i < nx:
            Z[i] = Z[i] - Y[i] @ Z[i + 1]
        out[i][on[i]] = Z[i]
    return out.reshape(nx + 1, ny + 1, 3, -1).transpose(1, 0, 2, 3).reshape(3 * len(M.xy), -1)


def plate_stress(M, u, T, nu=0.35, E=3500.0):
    """판 겉면의 응력(칸 가운데와 둘레 마디. 둘레는 가까운 칸들에 굽은 면을 맞춰 읽음): (자리들, 가장 큰 주응력들)"""
    b, _ = _grad(M.xy[M.nd], 0.0, 0.0)
    v = u.reshape(-1, 3)[M.nd]
    kx, ky, kxy = (b[:, 0] * v[:, :, 1]).sum(1), (b[:, 1] * v[:, :, 2]).sum(1), (b[:, 1] * v[:, :, 1] + b[:, 0] * v[:, :, 2]).sum(1)
    k = E / (1 - nu * nu) * T / 2
    S = np.stack([k * (kx + nu * ky), k * (ky + nu * kx), k * (1 - nu) / 2 * kxy], 1)
    top = lambda q: np.abs(q[:, 0] + q[:, 1]) / 2 + np.sqrt((q[:, 0] - q[:, 1]) ** 2 / 4 + q[:, 2] ** 2)      # noqa: E731
    at, n = M.xy[M.rim], len(M.rim)
    A, r = np.zeros((n, 6, 6)), np.zeros((n, 6, 3))
    gi, gj = M.rim % (M.nx + 1), M.rim // (M.nx + 1)
    for di, dj in itertools.product(range(-3, 3), range(-3, 3)):
        i, j = gi + di, gj + dj
        c = np.where((i >= 0) & (i < M.nx) & (j >= 0) & (j < M.ny), M.cell[np.clip(j, 0, M.ny - 1), np.clip(i, 0, M.nx - 1)], -1)
        x = (M.c[c] - at) / M.h
        w = (c >= 0) * np.exp(-(x ** 2).sum(1) / 2.0)
        X_ = np.stack([np.ones(n), x[:, 0], x[:, 1], x[:, 0] ** 2, x[:, 0] * x[:, 1], x[:, 1] ** 2], 1)
        A += w[:, None, None] * X_[:, :, None] * X_[:, None, :]
        r += w[:, None, None] * X_[:, :, None] * S[c][:, None, :]
    A += np.eye(6) * (1e-6 * A[:, 0, 0] + 1e-12)[:, None, None]
    return np.concatenate([M.c, at]), np.concatenate([top(S) * ~M.bent, top(np.linalg.solve(A, r)[:, 0])])


def plate_run(g, az, thick, forces, where, h, soft, held=None):
    """앞뒤로 휘는 판 g 의 반쪽(az 도 쪽을 +x 로 돌림)을 h 칸으로 풂. thick(점들) → 두께, forces [(어느 마디(반지름, 각), 앞으로 미는 힘)], where [(자리, 1 앞을 막음 / 빼기 1 뒤를 막음)](닿은 데만), held(반지름): 앞뒤로 못 움직이는 마디.
    soft: 벽 4겹과 위아래 1.2 mm 안쪽을 0.05배 굳기로. 돌려줌 [(가장 큰 응력, 자리, 앞을 막는 힘의 합, 그 힘이 넘어뜨리는 돌림힘)] 짐마다"""
    whole, E, nu = rot(g, -az), 3500.0, 0.35
    M = X.Mesh(big(whole.intersection(box(-99, 0, 99, 99))), h)
    T = thick(M.c)
    D = E * T ** 3 / 12 / (1 - nu * nu)
    if soft:
        rim = np.clip((WALL - shapely.distance(shapely.points(M.c), whole.boundary)) / h + 0.5, 0.0, 1.0)
        D = D * (rim + (1 - rim) * (1 - (1 - 0.05) * ((T - 2 * SKIN) / T) ** 3))
    rr, aa, half = np.hypot(*M.xy.T), np.degrees(np.arctan2(M.xy[:, 1], M.xy[:, 0])), np.where(M.xy[:, 1] < 1e-6, 0.5, 1.0)

    def spread(w, f):
        v = np.zeros(3 * len(M.xy))
        v[::3] = f * w * half * M.used / (w * half * M.used).sum()
        return v
    F, sg, N = [spread(at(rr, aa), f / 2) for at, f in forces], np.array([s for _, s in where]), []
    for p, _ in where:                                                        # 닿는 자리마다 반지름 1 mm 에 퍼진 힘
        d = np.where(M.used, np.hypot(*(M.xy - p).T), 9e9)
        N.append(spread(d <= max(1.0, d.min()) + 1e-9, 1.0))
    fixed = np.zeros((len(M.xy), 3), bool)
    fixed[M.xy[:, 1] < 1e-6, 2] = True
    if held:
        fixed[held(rr), 0] = True
    U = plate_solve(M, plate_ke(M.xy[M.nd], D, E / 2 / (1 + nu) * T * 5 / 6), fixed, np.array(F + N).T)
    out, n, N = [], len(F), np.array(N).T
    for c in range(n):
        u, lam = U[:, c], np.zeros(len(sg))
        if len(sg):
            lam = _press(sg[:, None] * (N.T @ U[:, n:]) * sg + np.eye(len(sg)) * 1e-5, sg * (N.T @ u))
            u = u - U[:, n:] @ (sg * lam)
        at, S = plate_stress(M, u, T)
        S = np.where(held(np.hypot(*at.T)), 0.0, S) if held else S
        i = int(S.argmax())
        up = [(2 * v, 2 * v * p[0]) for v, (p, q) in zip(lam, where) if q > 0]
        out.append((float(S[i]), tuple(np.round(at[i], 1).tolist()), float(sum(q[0] for q in up)), float(sum(q[1] for q in up))))
    return out


def front_thick(az):
    """앞 우리판의 자리마다의 두께(az 만큼 돌린 자리)"""
    g = [rot(thick_plan(k), -az) for k in (0, 1)]
    return lambda p: np.where(shapely.contains_xy(g[0], *p.T), TH, np.where(shapely.contains_xy(g[1], *p.T), TM, TF))


def plate_front(az, h, soft):
    """앞 우리판: 풀리의 턱이 앞으로 미는 힘(hold 로 잰 가장 큰 것)과, 판의 가장자리를 손이 바로 당기는 힘. 눈금 뚜껑의 둘레가 앞을, 반대쪽 풀리와 기둥이 뒤를 막음"""
    P = max(sum(v[0] for v in q[3].get("앞 우리판", [])) for q in grab())
    where = [(pol(q, a), 1.0) for a in range(0, 181, 6) for q in (RWS - 1.0, H_FP + 1.0)] + [(pol((R + LAND) / 2, a), -1.0) for a in range(0, 181, 10)]
    where += [(p, -1.0) for p in (pol(R_POST, 60.0 * i - az) for i in range(6)) if p[1] > -1e-6]
    return plate_run(front_plan(), az, front_thick(az), [(lambda r, a: (r >= LAND - 2.2) & (r <= LAND + 0.2) & (a <= 10), P), (lambda r, a: (r >= RFP - 2.2) & (a <= 10), HOLD)], where, h, soft)


def plate_base(az, h, soft, F, M):
    """받침판의 안쪽 판: 축이 앞으로 F 당겨지고 M 으로 넘어질 때(축 단면에 곧게 나눠 줌). 테두리(꼬치가 붙든 데)는 안 움직임"""
    th = lambda p: np.where(np.hypot(*p.T) < A, 36.0, np.where(np.hypot(*p.T) > RCUP, Z_RING, Z_IN))    # noqa: E731
    tilt = lambda r, a: (r < A - 1) * (1.0 + 4.0 * M / F / (A - 1) ** 2 * r * np.cos(np.radians(a)))      # noqa: E731
    return plate_run(base_low(), az, th, [(tilt, F)], [], h, soft, lambda r: r > 64.0)


def _press(H, b):
    """닿아 누르는 힘들(0 이상): H lam 이 b 이상, 닿은 데서는 같음"""
    on, lam = b > 0, np.zeros(len(b))
    for _ in range(300):
        lam[:] = 0.0
        if on.any():
            lam[on] = np.linalg.solve(H[np.ix_(on, on)], b[on])
        if (lam < 0).any():
            on = lam > 0
            continue
        new = on | (b - H @ lam > 1e-9)
        if (new == on).all():
            return lam
        on = new
    raise RuntimeError("닿는 데가 안 정해짐")


# ═════════════════ 부러지지 않는가 ═════════════════
FRONT_H, BASE_H = (0.5, 0.35, 0.25), (0.7, 0.5, 0.35)
CAP, TIP, ROOT = 115.0, 1950.0, 2250.0                        # 받침판과 축을 셈할 때 눈금 뚜껑이 받는 힘과 돌림힘, 축 뿌리의 굽힘(앞 우리판과 풀리에서 나온 값이 이보다 작은지 검사에서 봄)


def neck_plan():
    """목의 단면(가로 구멍이 지나는 높이)에서 벽 4겹만: 둥근 틈과 가운데 구멍의 벽까지"""
    g = circ(NECK).difference(circ(BORE))
    for q in NSLIT:
        g = g.difference(circ(q + 0.25).difference(circ(q - 0.25)))
    w = K.FIT_D / 2
    return X.shell(g.difference(box(-99, -w, 99, w)))


def shaft_loads():
    """풀리 테를 26방향으로 50 뉴턴 밀고 당길 때 축이 받는 힘의 최대: (뿌리의 굽힘 N mm, 롤러 한 자리에 누르는 힘, 앞 우리판을 미는 힘)"""
    root = one = push = 0.0
    for *_, r, _ in grab():
        side = [(N, p) for k, v in r.items() if k in ROLLERS for N, p, _ in v]
        m = np.sum([N * (p[2] - Z_IN) * np.array(p[:2]) / math.hypot(*p[:2]) for N, p in side], axis=0) if side else np.zeros(2)
        f = [(N, p) for N, p, _ in r.get("앞 우리판", [])]
        root = max(root, float(np.hypot(*m)) + 2.0 * sum(N for N, _ in f) * RWS)
        one = max(one, max((sum(N for N, _, _ in v) for k, v in r.items() if k in ROLLERS), default=0.0))
        push = max(push, sum(N for N, _ in f))
    return root, one, push


def stress_rows(cap, tip, loads):
    """손으로 셈하는 자리들 [(이름, 응력, 한계)]. cap: 눈금 뚜껑을 앞으로 미는 힘, tip: 그 힘이 목을 넘어뜨리는 돌림힘(둘 다 앞 우리판의 유한 요소에서)"""
    root, one, _ = loads
    g, d = neck_plan(), K.SKEWER_D
    z = min(X.zmod_axis(g, a) for a in (0.0, 45.0, 90.0, 135.0))
    neck = X.KT_HOLE * (tip / z + cap / g.area)
    reach = NECK - math.sqrt(NECK ** 2 - (d / 2) ** 2) + 0.3 + (RWS - NECK - 0.3) / 2      # 목의 옆면에서 뚜껑 벽 가운데까지
    bolt = X.skewer(cap, reach, d, "외팔")                                    # 한쪽으로 다 쏠릴 때: 빗장의 한 끝이 다 받음
    zh, wall = Z_Q + K.FIT_D / 2, RWS - NECK - 0.3                             # 빗장 구멍 앞쪽의 살(뚜껑 벽): 높이 zh 부터 앞면의 빗면까지
    face = Polygon([(NECK + 0.3, zh), (RWS, zh), (RWS, Z_W1 - (RWS - RWT)), (RWT, Z_W1), (NECK + 0.3, Z_W1)])
    tear = cap / (2 * X.shell(face).area)                                     # 한쪽 끝의 살이 밀려 터질 때(두 단면)
    bridge = cap * K.FIT_D / 8 / X.zmod_axis(X.shell(face), 0.0)
    drag_ = 0.77 * one                                                        # 막힌 롤러를 우리가 억지로 끌 때 핀 하나의 힘
    pin = X.skewer(drag_, L_SLOT + 2.0, d, "고르게")
    post = X.post_stress(drag_ / 2 * RC / R_POST / 6 * L_SLOT, PQ)
    end = X.post_stress(drag_ / 2 * RC / R_POST / 6 * TF / 2, min(PTS))
    lip = HOLD * (RIM - GRV) / X.slab(10.0 + 2 * (RIM - GRV), W / 2 - GH[0])
    ring = HOLD * (RIM - SLITS[0]) / X.slab(8.0, W, 0.8)                      # 둥근 틈 자리에서는 안 파고 남긴 살 하나만 셈
    return [("목의 가로 구멍 가장자리", neck, X.LIM_X), ("빗장 꼬치", bolt, X.LIM_SK), ("눈금 뚜껑의 빗장 구멍 앞 살(밀려 터짐)", tear, X.LIM_X), ("그 살의 굽힘", bridge, X.LIM_P),
            ("롤러 핀 꼬치", pin, X.LIM_SK), ("우리 기둥의 뿌리", post, X.LIM_X), ("기둥의 가는 끝", end, X.LIM_X), ("풀리 줄 홈의 입술", lip, X.LIM_P), ("풀리의 틈 자리", ring, X.LIM_P)], (root, one, cap, tip, drag_)


def cap_ring(tip):
    """넘어지려는 눈금 뚜껑의 벽(고리)을 목이 안에서 밀 때의 유한 요소. 미는 힘은 넘어뜨리는 돌림힘을 뚜껑의 깊이로 나눈 것, 빗장 꼬치가 두 옆을 붙듦. 뚜껑의 깊이의 반만 버틴다고 봄.
    뚜껑은 앞 우리판이 기울 수 있는 만큼만 기우므로, 목에 닿는 것은 틈이 거의 없게 뽑힌 때뿐임(그래서 힘이 벽에 고르게 퍼짐)"""
    r, w = NECK + 0.3, K.SKEWER_D / 2
    return X.plane_fe(circ(RWS).difference(circ(r)), [("bore", (0.0, 0.0), (0.0, -tip / (Z_TOP - Z_W0 - 1.0)), r)], [(box(s * r, -w, s * RWS, w) if s > 0 else box(-RWS, -w, -r, w), 1, 1) for s in (1, -1)], (Z_TOP - Z_W0) / 2, skin=False, lim=X.LIM_P)


def shaft_fe():
    """축의 뿌리와 목의 단차: 둥근 기둥의 유한 요소. 굽힘은 뿌리에서 ROOT, 롤러 높이를 지나며 줄어 단차부터는 눈금 뚜껑이 넘어뜨리는 TIP. 좁은 틈과 가운데 구멍이 촘촘한 속은 꽉 찬 것으로 봄"""
    side = [q for q in shaft_side() if q[1] >= Z_IN - 1e-9]
    bore = [(0.0, 0.02), (1.59, 0.02), (1.6, BORE), (99.0, BORE)]
    zone = [(0.0, A, 0.0, Z_SL), (BORE, NECK, Z_A - 6.0, Z_TOP)]
    return X.post_fe([*side, (NECK, Z_TOP)], bore, Z_IN, 0.0, lambda z: np.interp(z, [Z_IN, Z_R1], [ROOT, TIP]), {"축의 뿌리": (Z_IN - 0.1, Z_IN + RF + 2.0), "목의 단차": (Z_A - 1.0, Z_A + RS + 2.0)}, pull=CAP, h=0.27, zone=zone)


def pulls():
    """받침판 꼬치의 뽑힘: 풀리 테, 앞 우리판의 가장자리, 눈금 뚜껑의 끝을 26방향으로"""
    q = lambda r, zs: [(*pol(r, a, C), z) for a in range(0, 360, 30) for z in zs]      # noqa: E731
    return X.anchor_pull(affinity.translate(base_low(), *C), [K.hole(h) for h in H_B], {"풀리 테": q(RIM, (Z_R0, Z_R1)), "앞 우리판의 가장자리": q(RFP, (Z_F0, Z_F1)), "눈금 뚜껑": q(RWS, (Z_W0, Z_W1))})


# ═════════════════ 끼임 ═════════════════
def nip_bodies(e):
    """앞에서 본 모습에서 손가락이 만나는 것 모두. 롤러와 축은 앞 우리판의 창(손가락이 못 들어감, 따로 검사)에 가려 뺌. 창도 그래서 메운 것으로 봄. 받침판 꼬치는 앞 끝이 받침판 테두리와 나란해서 받침판에 듦"""
    fat = lambda g: g.buffer(e, 8) if e else g                                # noqa: E731
    d = {"풀리": ("P", fat(circ(RIM)), Z_R1), "앞 우리판": ("G", fat(circ(RFP)), Z_F1), "앞 우리판의 가운데": ("G", fat(thick_plan(0)), Z_FH), "앞 우리판의 중간": ("G", fat(thick_plan(1)), Z_F2),
         "눈금 뚜껑": ("fix", fat(circ(RWS)), Z_W1), "받침판": ("fix", fat(circ(RBASE)), Z_RING),
         "뒤판": ("fix", box(K.BOARD_X[0], K.BOARD_Y[0] - C[1], K.BOARD_X[1], K.BOARD_Y[1] - C[1]), 0.0), "바닥판": ("fix", box(K.BOARD_X[0], -C[1], K.BOARD_X[1], K.BASE_TOP - C[1]), 64.0)}
    return d


def slack(e=0.0):
    """풀리 가운데가 축 가운데에서 벗어날 수 있는 가장 먼 거리(롤러 여섯 가운데 둘에 걸릴 때)"""
    return (CL - 4 * e) / math.cos(math.radians(30.0))


@lru_cache(None)
def nip():
    o, r8 = (0.0, 0.0), lambda q: [(0, q * math.cos(a * DEG), q * math.sin(a * DEG)) for a in range(0, 360, 90)]      # noqa: E731
    up = "제자리에서 도는 움직임이라 크기와 상관없음"
    paths = [X.Path("풀리를 돌림(우리가 따라 돎)", lambda t, e: {"P": (t, o), "G": (ratio_of(e)[0] * t, o)}, 0, 360, "repeat", hand=[("P", (RIM, 0.0))], same=up),
             X.Path("우리를 붙들고 풀리만 돌림", lambda t, e: {"P": (t, o), "G": (0.0, o)}, 0, 360, "loop", hand=[("P", (RIM, 0.0))], same=up),
             X.Path("앞 우리판만 손으로 돌림", lambda t, e: {"P": (0.0, o), "G": (t, o)}, 0, 360, "loop", hand=[("G", (RFP, 0.0))], same=up),
             X.Path("풀리를 들었다 놓음", lambda t, e: {"P": (0.0, (0.0, t)), "G": (0.0, o)}, lambda e: -slack(e), lambda e: slack(e), "swing", hand=[("P", (RIM, 0.0))])]
    return X.Pinch(nip_bodies, paths, plays={"P": lambda e: r8(slack(e)), "G": lambda e: r8(KB - 2 * e)})


NIP_N = 6


def poke():
    """앞 우리판의 창으로 손가락이 들어가는가: 창에 들어가는 가장 굵은 막대의 지름(그린 대로, 살이 0.3 mm 씩 얇을 때)과, 지름 7.5 공을 가장 넓은 자리에 놓았을 때 앞면에서 내려가는 깊이"""
    out = []
    for e in (0.0, 0.3):
        lo, hi = 0.0, 20.0
        g = windows().buffer(e)
        for _ in range(20):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if g.buffer(-m / 2).is_empty else (m, hi)
        out.append(lo)
    d = out[1] / 2
    return out[0], out[1], 3.75 - math.sqrt(3.75 ** 2 - d * d)


def ball_gap(d=7.5, e=-0.3, phi=20.0, dz=0.75):
    """지름 d 공을 앞이나 옆이나 풀리 뒤의 틈으로 어느 길로든 굴려 넣을 때(살이 저마다 e 만큼 얇음) 롤러와 굵은 축에 가장 가까이 가는 거리. 높이마다 공의 가운데가 갈 수 있는 데를 구해, 바깥에서부터 이어지는 데만 셈"""
    r, q, D, ring = d / 2, pose(phi, e), circ(90.0), circ(90.0).difference(circ(86.0))
    obs = [_place(pulley_local(), *q["pulley"]), _place(front_local(), *q["cage"]), _place(back_local(), *q["cage"]), base_local(), washer_local()]
    zs, n = np.arange(Z_IN, Z_W1 + r + dz, dz), int(r / dz)
    cut = [unary_union([K.D.man_slice(m, float(z)).buffer(0) for m in obs]).buffer(e, 8).simplify(0.02) for z in zs]
    free = []
    for i in range(len(zs)):
        g = D.difference(unary_union([cut[j].buffer(math.sqrt(r * r - ((j - i) * dz) ** 2), 8) for j in range(max(0, i - n), min(len(zs), i + n + 1))]))
        free.append([p for p in getattr(g, "geoms", [g]) if not p.is_empty])
    todo = [(i, k) for i, f in enumerate(free) for k, p in enumerate(f) if i == len(zs) - 1 or p.intersects(ring)]
    seen_ = set(todo)
    while todo:
        i, k = todo.pop()
        new = [(j, m) for j in (i - 1, i + 1) if 0 <= j < len(zs) for m, p in enumerate(free[j]) if (j, m) not in seen_ and p.intersects(free[i][k])]
        seen_.update(new)
        todo += new
    aim = ((unary_union([circ(B + e, c) for _, c in q["rollers"]]), Z_R0, Z_R1), (circ(A + e), Z_IN, Z_A))
    return min(math.hypot(free[i][k].distance(g), max(z0 - zs[i], zs[i] - z1, 0.0)) - r for i, k in seen_ for g, z0, z1 in aim)


# ═════════════════ 틈, 빠짐, 조립 ═════════════════
def gaps(e):
    """한 바퀴 도는 동안 닿으면 안 되는 짝의 가장 가까운 거리(윤곽이 저마다 e 통통할 때, 놀음 끝까지): {짝: mm}"""
    r, a, b, k, tp, u0, u1 = dims(e)
    hub = [np.array(pol(k, t)) for t in range(0, 360, 15)] + [np.zeros(2)]
    ends = [(u, v) for u in (u0, u1) for v in (-tp, tp)]
    ro = lambda i, s, w: s + np.array(pol(w[0], ANG[i])) + w[1] * np.array(pol(1.0, ANG[i] + 90.0))      # noqa: E731
    d = dict.fromkeys(("이웃한 롤러 둘", "롤러와 기둥", "기둥과 풀리 구멍", "기둥과 고정 축"), 99.0)
    for s in hub:
        cs = [ro(i, s, w) for i in (0, 1) for w in ends]
        cs = [[c for c in q if a + b - 1e-9 <= np.hypot(*c)] for q in (cs[:4], cs[4:])]
        on = [ro(i, s, ((a + b), v)) for i in (0, 1) for v in (-tp, tp)]
        cs = [[c * max(1.0, (a + b) / np.hypot(*c)) for c in q + on[2 * i:2 * i + 2]] for i, q in enumerate(cs)]
        d["이웃한 롤러 둘"] = min(d["이웃한 롤러 둘"], min(math.dist(p, q) for p in cs[0] for q in cs[1]) - 2 * b)
        po = s + np.array(pol(R_POST, 60.0))
        d["롤러와 기둥"] = min(d["롤러와 기둥"], min(math.dist(p, po) for q in cs for p in q if np.hypot(*p) <= r + slack(e) - b + 1e-6) - b - PQ - e)
        d["기둥과 풀리 구멍"] = min(d["기둥과 풀리 구멍"], r - slack(e) - np.hypot(*po) - PQ - e)
        d["기둥과 고정 축"] = min(d["기둥과 고정 축"], np.hypot(*po) - PQ - e - a)
    return {k: float(v) for k, v in d.items()}


def keeps():
    """앞으로 안 빠짐: 입체를 옮겨 처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피"""
    m, s, F = movers(0.0), statics(), (0.0, 0.0, 1.0)
    q = pose(0.0)
    c = np.array(q["rollers"][0][1])
    side = tuple((np.array([-c[1], c[0]]) / np.hypot(*c)).tolist())
    cage = [m["앞 우리판"], m["뒤 우리판"]]
    return {"풀리를 앞으로": X.first_stop(m["풀리"], [m["앞 우리판"]], F), "풀리를 뒤로": X.first_stop(m["풀리"], [s["받침판과 축"]], (0.0, 0.0, -1.0)), "롤러를 앞으로": X.first_stop(m["롤러 1"], [m["앞 우리판"]], F),
            "롤러를 옆으로": X.first_stop(m["롤러 핀 1"], cage, (*side, 0.0)), "앞 우리판을 앞으로": X.first_stop(m["앞 우리판"], [s["눈금 뚜껑"]], F), "뒤 우리판을 앞으로": X.first_stop(m["뒤 우리판"], [m["앞 우리판"]], F),
            "눈금 뚜껑을 앞으로": X.first_stop(s["눈금 뚜껑"], [s["빗장 꼬치"]], F), "풀리를 위로": X.first_stop(m["풀리"], [m[k] for k in ROLLERS], (0.0, 1.0, 0.0))}


def tilts():
    """풀리가 기울 때 받침판과 앞 우리판이 멈추고, 그때 바닥판과 뒤판까지의 틈. 우리가 기울 때 롤러까지의 틈"""
    m, s = movers(0.0), statics()
    return X.tilt_gap(m["풀리"], (*C, (Z_R0 + Z_R1) / 2), [s["받침판과 축"], m["앞 우리판"], *(m[k] for k in ROLLERS)], {"바닥판": s["바닥판"], "뒤판": s["뒤판"], "눈금 뚜껑": s["눈금 뚜껑"], "뒤 우리판": m["뒤 우리판"]})


def path():
    """조립 순서대로(뒤판을 눕히고 앞에서 내려 끼움) 끼울 때의 겹침과, 틀린 쪽으로 끼울 때 막는 부피"""
    m, s, F = movers(0.0), statics(), (0.0, 0.0, 1.0)
    todo = [("받침판과 축", s["받침판과 축"], F, 30)] + [(f"받침판 꼬치 {h}", s[f"받침판 꼬치 {h}"], F, 30) for h in H_B]
    todo += [("뒤 우리판", m["뒤 우리판"], F, 60), ("풀리", m["풀리"], F, 60)]
    for i in range(6):
        todo.append((f"롤러 {i + 1}", m[f"롤러 {i + 1}"] + m[f"롤러 핀 {i + 1}"], F, 50))
    todo += [("앞 우리판", m["앞 우리판"], F, 40), ("눈금 뚜껑", s["눈금 뚜껑"], F, 30), ("빗장 꼬치", s["빗장 꼬치"], (1.0, 0.0, 0.0), 60)]
    ok = X.assembly([s["뒤판"]], todo)
    flip = lambda q, z: q.translate((-C[0], -C[1], -z)).rotate((180.0, 0.0, 0.0)).translate((*C, z))      # noqa: E731
    top = Z_W0 - Z_FH                                                         # 뒤집은 앞 우리판을 눈금 뚜껑이 허락하는 만큼 앞에 둠
    up = flip(front_local().translate((*C, 0.0)), (Z_F0 + Z_FH) / 2).translate((-C[0], -C[1], top))
    bad = {"앞 우리판을 뒤집어": min(X.hit(_place(up, a, C), m["뒤 우리판"]) for a in range(0, 360, 5)),
           "뒤 우리판을 뒤집어": X.hit(flip(m["뒤 우리판"], (Z_B0 + Z_F1) / 2), s["받침판과 축"]) + X.hit(flip(m["뒤 우리판"], Z_B0 + TB / 2), s["뒤판"]),
           "눈금 뚜껑을 옆으로 돌려": min(X.hit(_place(washer_local(), a, C), s["빗장 꼬치"]) for a in (30, 60, 90))}
    return ok, bad


def fling():
    """1초에 두 바퀴로 돌릴 때 풀리가 롤러에서 뜨지 않는가: 치우쳐 도는 풀리의 원심력을 무게로 나눈 몫의 최대"""
    w = 2 * 2 * math.pi
    return max(slack(e) * 1e-3 * w * w / 9.81 for e in (-0.3, 0.0, 0.3))


def orig_seen():
    """원본 모델(투명 앞판은 비치는 것으로)에서 롤러와 고정 축이 맞닿은 자리(같은 5 mm 원)가 처음 보는 눈 자리에서 보이는 몫: (원 전체, 축의 앞면보다 뒤에 묻힌 축 쪽을 빼고 롤러 쪽만)"""
    S, out, side = SCALE, [], []
    tube = lambda r, z0, z1, r0=0.0, x=0.0, y=0.0: _cyl(r * S, z0 * S, z1 * S, x * S, y * S) - (_cyl(r0 * S, z0 * S - 1, z1 * S + 1, x * S, y * S) if r0 else mf.Manifold())      # noqa: E731
    for t in (0.0, 20.0, 40.0):
        s, P = [tube(A0, -0.3, 0.2), tube(0.17, 0.1, 0.12, A0)], []           # 축과 앞 고리
        for a in ANG:
            c = pol(A0 + B0, a + t)
            s += [tube(0.1345, -0.078, 0.078, 0.022, *c), tube(0.02, -0.108, 0.108, 0.0, *c), tube(0.032, 0.099, 0.108, 0.0, *c)]
            g = Point(*pol(A0 * S, a + t)).buffer(5.0).intersection(circ(0.1345 * S, (c[0] * S, c[1] * S), 48).union(circ(A0 * S)))
            P.append(_grid(g, 0.078 * S + 0.05) - np.array([*C, 0.0]))
        P = np.concatenate(P)
        v = X.visible(P, s, X.model_eye(VIEW_POS, VIEW_AT, (0.0, 0.0, 0.0), S))
        out.append(v.mean())
        side.append(v[np.hypot(P[:, 0], P[:, 1]) > A0 * S].mean())
    return float(np.mean(out)), float(np.mean(side))


# ═════════════════ 부품과 준비물 ═════════════════
up_make = lambda f: lru_cache(None)(lambda: _flat(f()))                       # noqa: E731
down_make = lambda f: lru_cache(None)(lambda: _flat(f().rotate((180.0, 0.0, 0.0))))      # noqa: E731
base_make, back_make, pulley_make, roller_make = (up_make(f) for f in (base_local, back_local, pulley_local, roller_local))
front_make, cap_make = up_make(front_local), down_make(washer_local)

PARTS = [
    dict(file="270-base.stl", label="받침판과 축(한 몸)", count=1, make=base_make, pose="납작한 뒷면을 바닥에 놓고 축이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="270-back.stl", label="뒤 우리판(기둥 여섯 개가 한 몸)", count=1, make=back_make, pose="판을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="270-front.stl", label="앞 우리판(창이 난 판)", count=1, make=front_make, pose="납작한 뒷면을 바닥에 놓고 두꺼운 가운데가 위로 오게 뽑아요(서포트 없이)"),
    dict(file="270-pulley.stl", label="풀리", count=1, make=pulley_make, pose="좁은 둥근 틈이 있는 뒷면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="270-roller.stl", label="롤러(여섯 개가 똑같아요)", count=6, make=roller_make, pose="납작한 면을 바닥에 놓고 세워 뽑아요(서포트 없이)"),
    dict(file="270-cap.stl", label="눈금 뚜껑", count=1, make=cap_make, pose="눈금이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_Q, count=1, use="빗장 꼬치(눈금 뚜껑과 축을 가로질러 뚜껑이 못 빠지게 막아요)", at=["눈금 뚜껑 옆 구멍"]),
    dict(len=SK_PIN, count=6, use="롤러 핀 꼬치(롤러에 꼭 끼워요. 두 우리판의 홈에 걸려요)", at=["롤러 가운데"] * 6),
    dict(len=SK_B, count=len(H_B), use="받침판 꼬치(받침판을 뒤판에 붙들어요)", at=list(H_B)),
]
RINGS = {2: 0, 4: 0}
BUY = []
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in SKEWERS)

# ═════════════════ 학생 글 ═════════════════
NOTCH, TIMES = 9, 3                                   # 풀리 한 바퀴에 우리가 가는 눈금 칸, 우리를 붙잡으면 뻑뻑해지는 배(검사에서 셈. 이보다 큼)
GUIDE = dict(
    principle="바퀴를 축에 바로 끼우면 바퀴의 구멍이 축에 쓸려요. 쓸리면 돌기를 막는 힘이 생겨요. 이 힘을 마찰이라고 해요. "
              "여기서는 풀리(줄을 거는 홈이 있는 바퀴)의 구멍과 축 사이에 롤러(굴러가는 짧은 원기둥) 여섯 개를 넣었어요. 풀리를 돌리면 롤러가 축 둘레를 굴러가요. 그래서 풀리의 구멍이 축에 쓸리지 않아요. "
              "우리는 롤러 여섯 개의 사이를 벌려 두는 틀이에요. 뒤 우리판과 앞 우리판이 한 덩어리로 돌아요. "
              "롤러가 구르면 가운데는 풀리 구멍 면의 반 빠르기로 가요. 그래서 우리는 풀리보다 느리게 따라 돌고, 롤러는 제자리에서 풀리보다 빠르게 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"뒤판을 책상에 눕히고 뒤판 양쪽 밑에 책을 받쳐요. 받침판을 축이 위로 오게 뒤판에 놓아요. 눈금 가운데 가장 넓은 홈이 위쪽에 오게 해요. {SK_B} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 꼬치 끝이 받침판 테두리와 나란해질 때까지 밀어요. 뒤판 뒤로 2 mm쯤 나와요.",
        f"{SK_PIN} mm 꼬치 6개를 롤러 여섯 개의 가운데 구멍에 하나씩 끼워요. 롤러 양쪽으로 똑같이 나오게 해요. 꼬치와 롤러가 함께 돌아야 해요. 헐거우면 조금 더 굵은 꼬치로 바꿔요.",
        "뒤 우리판을 기둥이 위로 오게 들고 축에 끼워요. 풀리를 좁은 둥근 틈이 있는 면이 아래로 가게 들고 기둥 여섯 개의 바깥에 끼워요.",
        "롤러를 기둥과 기둥 사이에 하나씩 넣어요. 롤러에서 나온 꼬치 끝이 뒤 우리판의 긴 홈에 들어가요. 롤러의 작은 구멍은 어느 쪽에 있어도 괜찮아요.",
        "앞 우리판을 세모 홈이 있는 면이 위로 오게 들어요. 기둥 끝은 굵은 것이 셋, 가는 것이 셋이에요. 앞 우리판의 둥근 구멍도 그래요. 조금씩 돌려 가며 굵기를 맞춰 끝까지 끼워요. 롤러의 꼬치 여섯 개도 앞 우리판의 긴 홈에 들어가요. 뒤집으면 기둥에 안 맞아요.",
        f"눈금 뚜껑을 눈금이 위로 오게 들고 축의 끝에 씌워요. 넓은 홈이 위쪽에 오게 해요. {SK_Q} mm 꼬치 1개를 뚜껑 옆 구멍에 밀어 넣어요. 축을 지나 반대쪽 구멍까지 들어가요. 꼬치 끝이 뚜껑 밖으로 나오지 않게 해요.",
        "뒤판을 세워요. 풀리의 세모 홈과 앞 우리판의 세모 홈을 둘 다 맨 위에 맞춰요. 우리만 손으로 돌리면 맞출 수 있어요. 풀리의 테를 손으로 잡고 천천히 한 바퀴 돌려요. "
        f"눈금은 모두 열두 칸이에요. 풀리가 열두 칸을 가는 동안 우리는 {NOTCH}칸쯤만 가요. 창으로 보면 롤러의 작은 구멍이 돌아요. 이번에는 앞 우리판을 손으로 붙잡고 풀리를 돌려 보세요. {TIMES}배 넘게 뻑뻑해요. 1초에 두 바퀴보다 빠르게 돌리지 않아요.",
    ],
    ask=["풀리를 두 바퀴 돌리면 우리의 세모 홈은 몇 칸을 갈까요? 먼저 짐작하고 세어 보세요.",
         "롤러를 더 굵게 만들면 우리는 더 빨리 따라올까요, 더 느리게 따라올까요?"],
    simplify=[
        f"모델(책의 기계를 본뜬 3D 설계)에서는 풀리가 한 바퀴 돌 때 우리가 {CAGE0:.2f}바퀴, 롤러가 {ROLL0:.2f}바퀴 돌아요. 여기서는 우리가 {RATIO:.2f}바퀴, 롤러가 {SPIN:.2f}바퀴예요. 부품이 조금 크게 뽑혀도 끼지 않게 풀리 구멍을 넉넉히 했기 때문이에요.",
        "뽑은 부품의 크기가 조금씩 달라서 한 바퀴에 우리가 가는 각은 265도에서 284도 사이가 돼요. 롤러가 비뚤어지면 조금 미끄러져서 250도에서 305도까지 어긋나기도 해요. 그래도 풀리보다는 늘 뒤처져요. 많이 어긋나면 풀리를 거꾸로 조금 돌렸다가 다시 돌려요.",
        "풀리를 손으로 들어 올리면 롤러가 눌리지 않아서 우리가 잘 안 따라와요. 풀리의 무게가 롤러를 누르게 두고 돌려요.",
        "여기서는 풀리와 우리가 가벼워서 마찰이 주는 양이 작아요. 줄에 무거운 짐을 걸수록 롤러의 도움이 커져요.",
        "모델에는 풀리가 두 개 있고 줄과 추가 걸려 있어요. 여기서는 풀리 하나만 만들고 손으로 돌려요. 줄 거는 홈은 남겼어요.",
        "모델의 오른쪽 앞 우리판은 속이 비쳐요. 여기서는 앞 우리판에 좁은 창을 여러 개 냈어요. 손가락은 못 들어가고 롤러는 보여요.",
        "모델에서 축 앞을 막는 얇은 고리는 눈금 뚜껑으로 바꿨어요. 롤러와 축이 맞닿은 자리는 뚜껑에 가려서 조금만 보여요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트로 해요. 더 많이 채우면 우리가 무거워져서 돌리기가 조금 뻑뻑해요. 롤러와 축과 풀리 구멍에 붙은 실밥은 깨끗이 떼요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def misc():
    return keeps(), tilts(), path(), pulls(), poke(), {e: gaps(e) for e in (-0.3, 0.0, 0.3)}, fling(), orig_seen(), ball_gap()


def roll_all():
    return ({(e, s, m): (roll_use(m, e, s), roll_use(m, e, s, 0.2)) for e in (-0.3, 0.0, 0.3) for s in (False, True) for m in MUS}, cage_turns(), {(m, s): drag(m, s) for m in MUS for s in (*FILLS, True)}, {e: skew_of(e) / DEG for e in (-0.3, 0.0, 0.3)}, masses(), masses(True))


FE = {(a, s): [f"plate_front({a}, {h}, {s})" for h in FRONT_H] for a in (0.0, 30.0) for s in (True, False)}
BASE = {a: [f"plate_base({a}, {h}, True, CAP, TIP)" for h in BASE_H] for a in (0.0, 30.0)}
JOBS = [*(j for v in FE.values() for j in reversed(v)), *(j for v in BASE.values() for j in v), "cap_ring(TIP)", "shaft_fe()", *X.pinch_jobs("nip()", NIP_N), "see()", "over()", "misc()", "roll_all()", "locks()", "shaft_loads()"]
SAME = [tuple(v) for v in FE.values()] + [(*(j for v in BASE.values() for j in v), "cap_ring(TIP)")] + [("locks()", "roll_all()", "shaft_loads()")]


def thin_bits(m, step=0.25):
    """뽑는 자세의 입체를 step 마다 잘랐을 때 떨어진 조각들의 가장 두꺼운 데(들어가는 가장 큰 원의 지름) 가운데 가장 작은 것(3 까지만)과 그 높이. 공통 셈 walls 는 아주 작은 조각을 못 봄"""
    b, out = m.bounding_box(), (3.0, 0.0)
    for z in np.arange(b[2] + step / 2, b[5], step):
        g = K.D.man_slice(m, float(z)).buffer(0)
        for p in getattr(g, "geoms", [g]):
            if p.area > 1e-4 and p.buffer(-1.5, 4).is_empty:                  # 3 mm 보다 두꺼운 데가 있는 조각은 볼 것 없음
                out = min(out, (2 * shapely.maximum_inscribed_circle(p, tolerance=0.01).length, float(z - b[2])))
    return out


def settle(vals, lim):
    """칸을 줄여 가며 푼 값들 → plane_fe 와 같은 꼴의 결과: 마지막 값에 마지막으로 커진 만큼을 더하고, 마지막 변화가 5퍼센트를 넘으면 틀림. vals {모델: [값]}"""
    s = max(v[-1] + max(v[-1] - v[-2], 0.0) for v in vals.values())
    ok = all(abs(v[-1] - v[-2]) <= 0.05 * v[-1] for v in vals.values())
    return dict(s=s, lim=lim, ok=ok and s <= lim, text=f"{s:.2f}(" + ", ".join(f"{k} {'·'.join(f'{x:.2f}' for x in v)}" for k, v in vals.items()) + ("" if ok else ", 값이 안 멈춤") + ")")


def check():
    rows = X.Rows()
    J, cpu = X.run_jobs(__file__, JOBS, groups=SAME)
    kp, tl, (pt, bad), pull, hole, gp, up, orig, ball = J["misc()"]
    use, turns, dr, sk, w, w1 = J["roll_all()"]
    y0, y1 = C[1] - RIM - slack(-0.3), C[1] + RBASE
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침판과 풀리가 모두 뒤판 안, 앞 끝 60 mm 이내", all(K.name_of(*K.hole(h)) == h for h in H_B) and C[1] - RBASE >= K.BASE_TOP and y0 >= K.BASE_TOP and y1 <= K.BOARD_Y[1] and Z_W1 <= 60.0,
             f"받침판 꼬치 {'·'.join(H_B)}. 가로 {-RBASE:.1f}~{RBASE:.1f}, 세로 {C[1] - RBASE:.1f}~{y1:.1f} mm, 앞 끝 {Z_W1:.1f} mm".replace("~-", "~빼기 "))
    rd = lambda m, z: K.D.man_slice(m, z)                                     # noqa: E731
    sp, ss, sr = rd(pulley_local(), Z_R0 + 8.0), rd(base_local(), Z_R0 + 8.0), rd(roller_local(), Z_R0 + 8.0)
    big_ = lambda g: math.sqrt(Polygon(big(g).exterior).area / math.pi)       # noqa: E731
    rb = math.sqrt(max((Polygon(q).area for g in getattr(sp, "geoms", [sp]) for q in g.interiors), default=0.0) / math.pi)
    a_, b_ = big_(ss), big_(sr)
    rows.add("원본과 같은 짜임: 축과 롤러의 비, 롤러 여섯이 60도마다, 우리와 롤러가 풀리와 같은 쪽으로", abs(a_ / b_ - A0 / B0) < 0.005 and abs(rb - R) < 0.1 and abs(rb / (2 * (a_ + b_)) - RATIO) < 0.003 and abs(RATIO - CAGE0) < 0.03 and abs(RATIO * 360 / 30 - NOTCH) < 0.35,
             f"만든 입체를 잘라 잰 반지름: 풀리 구멍 {rb:.2f}, 축 {a_:.2f}, 롤러 {b_:.2f}. 풀리 한 바퀴에 우리 {rb / (2 * (a_ + b_)):.3f}바퀴(원본 {CAGE0:.3f}), 롤러 {rb / (2 * b_):.3f}바퀴(원본 {ROLL0:.3f}). 구멍을 롤러 둘과 축보다 한쪽 {CL:g} mm 크게 해서 원본과 조금 다름")
    top, lift = max(v[0] for v in use.values()), max(v[1] for (e, s, m), v in use.items() if not s)
    rows.add("롤러가 미끄러지지 않고 구름: 마찰 0.2~0.77(모든 닿는 자리에 같은 마찰), 윤곽이 0.3 mm 크거나 작아도, 속을 15퍼센트 채울 때와 꽉 채울 때", top < 1.0,
             f"풀리의 무게({w['풀리']:.2f}, 꽉 채우면 {w1['풀리']:.2f} 뉴턴)가 위쪽 롤러를 누름. 우리와 롤러를 끌고 가는 데 쓰는 마찰은 롤러가 낼 수 있는 마찰의 많아야 {100 * top:.0f}퍼센트(롤러 하나만 끈다고 봄). 손이 풀리를 0.2 뉴턴 들어 주면 {100 * lift:.0f}퍼센트")
    n0, n1, n2 = turns.values()
    rows.add("요점 1: 우리가 풀리보다 느리게 따라 돎. 풀리 한 바퀴에 우리가 도는 각이 학생 글과 같음", 265.0 <= n1[0] and n1[1] <= 284.0 and 250.0 <= n2[0] and n2[1] <= 305.0 and "250도에서 305도" in GUIDE["simplify"][1] and "265도에서 284도" in GUIDE["simplify"][1],
             "; ".join(f"{k} {a:.0f}~{b:.0f}도" for k, (a, b) in turns.items()) + f"(눈금 한 칸 30도). 비뚤어지는 각은 많아야 {max(sk.values()):.1f}도이고, 그때는 옆으로 쓸리며 앞으로도 미끄러짐(학생 글에 적음). 풀리가 앞 우리판을 문질러 끄는 것까지 셈. 가장 나쁠 때에도 우리가 풀리보다 한 칸 넘게 뒤처짐")
    rt = {m: dr[m, False][1] / dr[m, False][0] for m in MUS}
    pl = {(m, f): (dr[m, f][0], dr[m, f][2]) for m in MUS for f in FILLS}
    ld = {m: heavy(m, dr[m, False][0], w["풀리"]) for m in MUS}
    rows.add(f"요점 2: 롤러가 구르면 우리를 붙잡았을 때보다 {TIMES}배 넘게 가볍게 돎(학생 글과 같음), 속을 15~30퍼센트 채우면 축에 바로 끼운 것보다도 가벼움. 풀리에 5 뉴턴 짐을 걸면 롤러가 끝까지 비뚤어져도 가벼움", all(TIMES <= v <= TIMES + 1.0 for v in rt.values()) and all(a < b for q in (pl, ld) for a, b in q.values()),
             "풀리를 돌리는 돌림힘(뉴턴 곱하기 mm): " + ", ".join(f"마찰 {m:g} 에서 구를 때 {pl[m, False][0]:.1f}, 우리를 붙잡으면 {dr[m, False][1]:.1f}({rt[m]:.1f}배), 축에 바로 끼우면 {pl[m, False][1]:.1f}" for m in MUS)
             + ". 속을 30퍼센트 채우면 마찰 0.77 에서 " + f"{pl[0.77, 0.3][0]:.1f} 대 {pl[0.77, 0.3][1]:.1f}. 속을 꽉 채우면 마찰 0.3 에서 {dr[0.3, True][0]:.1f} 대 {dr[0.3, True][2]:.1f} 로 거의 같음(학생 글에서 15퍼센트로 하라고 함)."
             + " 풀리에 5 뉴턴을 더 걸고 롤러가 끝까지 비뚤어지면 " + ", ".join(f"마찰 {m:g} 에서 {a:.0f} 대 {b:.0f}" for m, (a, b) in ld.items()))
    lk = J["locks()"]
    rows.add(*X.lock_row({"풀리 테": {k: v[0] for k, v in lk.items()}}, "안 잠김(롤러가 하나도 안 구를 때)"))
    rows.add(*X.hand_row({"풀리 테": {m: {k: hand_need(m, v[1], v[2]) for k, v in lk.items()} for m in X.MUS}}))
    vo, wo, no, low = J["over()"]
    rows.add("실제 입체끼리 겹침 0, 풀리가 위쪽 롤러에 실제로 얹힘", vo <= X.TOL_V and low > 0.05, f"{no}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {vo:.4f} 세제곱 mm. 풀리만 0.3 mm 내려 보면 짐 받는 롤러와 {low:.1f} 세제곱 mm 넘게 겹침(얹혀 있다는 뜻)")
    g = {k: min(gp[e][k] for e in gp) for k in gp[0.0]}
    rows.add("스치는 짝의 틈: 윤곽이 저마다 둘레로 0.3 mm 크거나 작아도, 우리와 롤러와 풀리가 놀음 끝까지 밀려도 0.15 넘게 남음. 롤러와 우리의 구멍도 안 낌", min(g.values()) > 0.15 and CL - 4 * 0.3 > 0.05 and KB - 0.6 > 0.05 and TP - 0.3 > 0.02,
             ", ".join(f"{k} {v:.2f}" for k, v in g.items()) + f" mm. 0.3 크게 뽑힐 때 남는 틈: 롤러 {CL - 1.2:.2f}, 우리의 구멍 {KB - 0.6:.2f}, 롤러 핀의 홈 {TP - 0.3:.2f} mm(한쪽)")
    rows.add("풀리가 틈만큼 기울고 앞뒤로 밀려도 바닥판과 뒤판과 뒤 우리판에 안 닿음", tl[0] > 0.2, f"받침판과 앞 우리판에 닿아 멈출 때까지 여덟 쪽으로 기울이면 가장 가까운 {tl[1]} {tl[0]:.2f} mm. 1초에 두 바퀴로 돌 때 치우친 풀리를 들려는 힘은 무게의 {100 * up:.0f}퍼센트라 안 뜸")
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] <= 1.0 for v in kp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{v:.0f} 세제곱 mm" for k, (p, v) in kp.items()))
    fr = lambda c: {f"{int(a)}도 쪽 {'속을 무르게' if s else '고른 재료'}": [J[j][c][0] for j in FE[a, s]] for a, s in FE}      # noqa: E731
    cap, tip = (max(J[j][c][i] for v in FE.values() for j in v for c in (0, 1)) for i in (2, 3))
    bs = {f"{int(a)}도 쪽": [J[j][0][0] for j in v] for a, v in BASE.items()}
    st, (root, one, *_) = stress_rows(cap, tip, J["shaft_loads()"])
    if cap > CAP or tip > TIP or root > ROOT:
        raise ValueError("눈금 뚜껑이 받는 힘이 받침판 셈에 쓴 값보다 큼")
    rows.stress([("앞 우리판(풀리가 밀 때)", settle(fr(0), X.LIM_P)), ("앞 우리판(가장자리를 바로 당길 때)", settle(fr(1), X.LIM_P)), ("받침판의 안쪽 판", settle(bs, X.LIM_P)), ("눈금 뚜껑의 벽", J["cap_ring(TIP)"]), *J["shaft_fe()"].items(), *st],
                note=f"풀리의 테와 앞 우리판의 가장자리를 26방향으로 밀고 당길 때. 앞 우리판과 받침판은 앞뒤로 휘는 판의 유한 요소(칸 {', '.join(f'{h:g}' for h in FRONT_H)} mm 와 {', '.join(f'{h:g}' for h in BASE_H)} mm, 마지막에 커진 만큼을 더해 판정). 눈금 뚜껑이 받는 힘 {cap:.0f} 뉴턴, 축 뿌리의 굽힘 {root:.0f} 뉴턴 곱하기 mm, 롤러 한 자리에 {one:.0f} 뉴턴")
    rows.pegs(pull, len(H_B))
    rows.add("손가락이 롤러에 못 닿음: 앞 우리판의 창에 들어가는 가장 굵은 막대가 7.5 mm(지름 10 손가락을 누른 굵기)보다 가늚. 지름 7.5 공을 실제 입체에 앞과 옆과 뒤에서 굴려 넣어도 안 닿음", hole[1] < 7.5 and hole[2] < TF and ball > 0.5, f"지름 7.5 공이 가장 가까이 가도 롤러와 축에서 {ball:.1f} mm(살이 0.3 mm 씩 얇을 때, 이어진 길을 모두 봄). 창의 폭은 그린 대로 {hole[0]:.1f}, 살이 0.3 mm 씩 얇을 때 {hole[1]:.1f} mm. 눌린 손가락 끝은 창 속으로 {hole[2]:.1f} mm 까지만 들어가고 판의 두께는 {TF:g} mm 이상. 풀리와 앞 우리판 사이는 앞뒤로 {Z_F0 - Z_R1:g} mm 뿐임. 그래서 롤러와 축은 끼임 셈에서 뺌")
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", NIP_N)]))
    sn = dict(J["see()"])
    ax = sn.pop("롤러와 고정 축이 맞닿은 자리")
    X.seen_row(rows, sn)
    rows.add("롤러와 고정 축이 맞닿은 자리는 원본에서도 그 눈 자리에서 반 넘게 가려져 요점 항목에서 뺌", max(orig) < 0.5, f"원본에서 보이는 몫 {100 * orig[0]:.0f}퍼센트, 축에 묻힌 쪽을 빼고 롤러 쪽만 보면 {100 * orig[1]:.0f}퍼센트(축의 앞 고리가 가림), 여기서는 {100 * ax[0]:.0f}퍼센트(눈금 뚜껑과 우리판의 가운데가 가림)")
    v = max(q for _, q in pt)
    rows.add("조립 순서대로 끼울 때 걸리는 데 없고, 틀린 쪽으로는 모양이 막음", v <= X.TOL_V and min(bad.values()) > 0.3, f"{len(pt)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {v:.4f} 세제곱 mm. 틀리게 끼울 때 막는 부피: " + ", ".join(f"{k} {q:.0f}" for k, q in bad.items()) + " 세제곱 mm(앞 우리판은 뒤집으면 기둥 끝의 굵기가 안 맞아 뜨고, 눈금 뚜껑을 씌울 수 없음)")
    bits = {p["label"].split("(")[0]: thin_bits(p["make"]()) for p in PARTS}
    rows.add("얇은 조각 없음: 0.25 mm 높이마다 잘라 떨어진 조각마다 가장 두꺼운 데가 2 mm 이상", min(v[0] for v in bits.values()) >= 2.0,
             ", ".join(f"{k} {v[0]:.2f}(높이 {v[1]:.1f})" if v[0] < 3.0 else f"{k} 3 이상" for k, v in bits.items()))
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 받침판 꼬치는 뒤로 2 mm 이고 앞 끝은 테두리와 나란함, 빗장은 뚜껑 밖으로 안 나옴", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and SK_BACK + SK_B <= Z_RING and SK_Q / 2 <= RWS and Z_PIN >= Z_B0 and Z_PIN + SK_PIN <= Z_FH + 0.2,
             f"{CUT_TXT}. 빗장은 뚜껑 겉면에서 {RWS - SK_Q / 2:.1f} mm 안쪽, 롤러 핀은 뒤로 {Z_B0 + TB - Z_PIN:.1f}, 앞으로 {Z_PIN + SK_PIN - Z_F0:.1f} mm 우리판에 걸림")
    T = GUIDE["steps"]
    cut = sorted((int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = sorted((int(p), int(q)) for t_ in T[1:] for p, q in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *(p["label"] + " " + p["pose"] for p in PARTS), *(q["use"] for q in SKEWERS)]
    no_ = [c for c in (*X.Rows.BAD, "뉴턴", "파스칼", "단위") if any(c in t_ for t_ in texts)]
    ok = not no_ and cut == used == sorted((q["len"], q["count"]) for q in SKEWERS) and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", " ".join(T)) == list(H_B) and all(q["count"] == len(q["at"]) for q in SKEWERS)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {no_} {cut} {used}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판과 축": ("#e2e8f0", "#64748b"), "뒤 우리판": ("#86efac", "#15803d"), "앞 우리판": ("#bbf7d0", "#15803d"), "풀리": ("#fcd34d", "#92400e"), "눈금 뚜껑": ("#fecaca", "#b91c1c"), **{k: ("#93c5fd", "#1e40af") for k in ROLLERS}}
MARKS = ("#dc2626", "#7f1d1d")


def front_proj(m):
    """앞에서 본 윤곽(투영할 때 생기는 0.01 mm 아래의 실금은 메움)"""
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0))).simplify(0.03)


def marks(phi):
    """도는 표시(세모 홈과 롤러의 구멍)의 그림 자리"""
    q, at = pose(phi), lambda c: (c[0] + C[0], c[1] + C[1])                   # noqa: E731
    line = lambda r0, r1, a, c: put(box(r0, -1.5, r1, 1.5), a, at(c))         # noqa: E731
    return line(RFP + 3.2, RIM, *q["pulley"]), line(R_MID + 1.0, RFP, q["cage"][0] + MARK_C, q["cage"][1]), [circ(MARK_H, pol(MARK_R, a, at(c)), 24) for a, c in q["rollers"]]


def ticks(f, r0, r1):
    for a in TICKS:
        w = 1.6 if a == 90.0 else 0.7
        f.path(affinity.translate(rot(box(r0, -w, r1, w), a), *C), "#475569", "#334155", 0.4)


PHI0 = (90.0 - MARK_C) / RATIO                        # 우리 표시가 맨 위에 오는 풀리의 각


def turned(phi):
    """풀리 표시와 우리 표시를 둘 다 맨 위에 맞춘 뒤 풀리를 시계 반대로 phi 도 돌린 모습: (풀리 각, 우리 각, 롤러 각)"""
    return 90.0 + phi, 90.0 + RATIO * phi, SPIN * phi


def small(f, cx, cy, s, phi):
    """앞 우리판을 뗀 간단한 그림: 풀리, 롤러, 축과 저마다의 표시"""
    f.at(cx, cy, s)
    pa, ca, ra = turned(phi)
    f.path(circ(RBASE), *COL["받침판과 축"], 0.8)
    for a in TICKS:
        w = 1.6 if a == 90.0 else 0.7
        f.path(rot(box(RIM + 0.6, -w, RBASE, w), a), "#475569", "#334155", 0.3)
    f.path(circ(RIM).difference(circ(R)), *COL["풀리"], 0.8)
    f.path(circ(RBP).difference(circ(A + KB)), "#dcfce7", COL["뒤 우리판"][1], 0.6)
    f.path(circ(A), *COL["받침판과 축"], 0.8)
    for i in range(6):
        c = pol(RC, ca - 30.0 + 60.0 * i)
        f.path(circ(B, c), *COL[ROLLERS[0]], 0.8)
        f.path(circ(MARK_H + 0.6, pol(MARK_R, ra + 90.0, c), 24), *MARKS, 0.4)
        f.path(circ(PQ, pol(R_POST, ca + 60.0 * i)), *COL["뒤 우리판"], 0.6)
    f.path(rot(box(RFP + 2.5, -1.8, RIM, 1.8), pa), *MARKS, 0.4)
    f.path(Polygon([pol(PQ + 1.0, ca + t, pol(R_POST, ca)) for t in (0, 120, 240)]), *MARKS, 0.4)


def draw_assembly():
    f = K.Fig(1400, 750)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(가운데)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 앞 우리판의 창으로 파란 롤러가 보여요. 빨간 것은 도는 것을 보는 표시예요", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    d = all_solids(PHI0)
    for k in ("받침판과 축", *(f"받침판 꼬치 {h}" for h in H_B), "뒤 우리판", "풀리", *ROLLERS, *(f"롤러 핀 {i + 1}" for i in range(6)), "앞 우리판", "눈금 뚜껑"):
        f.path(front_proj(d[k]), *COL.get(k, SKC), 0.9, 1.0)
    p, c, r = marks(PHI0)
    ticks(f, RIM + 0.6, RBASE)
    ticks(f, 8.0, RWS - 1.0)
    pl = front_proj(d["앞 우리판"]).union(front_proj(d["눈금 뚜껑"]))
    for g in (p, c, *(q.difference(pl) for q in r)):
        if not g.is_empty:
            f.path(g, *MARKS, 0.4)
    f.label(*pol(65.0, 128.0, C), -86, 169, "풀리", "end")
    f.label(-36.0, C[1] + 41.0, -86, 158, "앞 우리판", "end")
    f.label(*pol(RIM + 3.0, 200.0, C), -86, 60, "받침판(눈금)", "end")
    f.label(3.0, C[1] + 5.0, 85, 100, "눈금 뚜껑", "start")
    f.label(C[0] + 35.0, C[1] + 8.0, 85, 118, "롤러", "start")
    f.label(p.centroid.x, p.centroid.y, 85, 40, "풀리 표시", "start")
    f.label(c.centroid.x, c.centroid.y, -86, 147, "우리 표시", "end")
    f.text(745, 86, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(800, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for k in (*(f"받침판 꼬치 {h}" for h in H_B), "받침판과 축", "뒤 우리판", *ROLLERS, *(f"롤러 핀 {i + 1}" for i in range(6)), "풀리", "앞 우리판", "눈금 뚜껑"):
        f.path(side_proj(d[k]), *COL.get(k, SKC), 0.9, 0.75)
    f.label(Z_RING - 2.0, C[1] + RBASE - 3.0, 36, 170, "받침판", "start")
    f.label(Z_R1 - 4.0, C[1] + 66.0, 48, 158, "풀리", "start")
    f.label(Z_F1 - 1.0, C[1] + 50.0, 48, 146, "앞 우리판", "start")
    f.label(Z_W1 - 6.0, C[1] - 12.0, 44, 58, "눈금 뚜껑", "start")
    for i, phi in enumerate((0.0, 120.0, 240.0, 360.0)):
        x = 1070 + 172 * (i % 2)
        y = 170 + 215 * (i // 2)
        small(f, x + 60, y, 1.02, phi)
        f.text(x + 60, y + 100, ("처음", "풀리 3분의 1바퀴", "풀리 3분의 2바퀴", "풀리 한 바퀴")[i], "s", "middle", px=True)
    for i, t in enumerate(("앞 우리판을 뗀 모습이에요", "풀리 표시(긴 빨간 줄)보다", "우리 표시(빨간 세모)가 뒤처져요", f"풀리 열두 칸에 우리는 {NOTCH}칸쯤이에요", "롤러의 빨간 점은 가장 빨리 돌아요")):
        f.text(1030, 520 + 19 * i, t, "s", "start", px=True)
    K.notes(f, 700, ["● 풀리의 구멍은 위쪽 롤러에 얹혀 있어요. 풀리를 돌리면 롤러가 고정된 축 위를 굴러가요.", "● 우리는 롤러 여섯 개를 60도마다 벌려 두는 틀이에요. 롤러를 따라 천천히 돌아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 1180)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=(), step=3.0):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 1.3, b[5] - 0.2, step):
            g.path(K.D.man_slice(m, float(z)).simplify(0.03), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 15 * i, tx, "s", "middle", px=True)

    hi = lambda f: f"높이 {f().bounding_box()[5]:.1f}"                         # noqa: E731
    show(base_make(), 260, 290, 2.6, "받침판과 축", [f"축 반지름 {A:.2f}, 축 끝 {NECK:g}, {hi(base_make)}"], 6.0)
    show(pulley_make(), 740, 290, 2.6, "풀리", [f"구멍 반지름 {R:g}, {hi(pulley_make)}", "뒷면에 좁은 둥근 틈이 있어요"], 4.0)
    show(front_make(), 1170, 290, 2.6, "앞 우리판", [f"창의 폭 {SLOT:g}과 {SLOTM:g}, {hi(front_make)}", "납작한 뒷면이 바닥으로 가요"], 4.0)
    show(back_make(), 260, 820, 2.6, "뒤 우리판", [f"기둥 지름 {2 * PQ:g}, 끝은 {2 * max(PTS):g}과 {2 * min(PTS):g}", f"{hi(back_make)}"], 6.0)
    show(roller_make(), 660, 820, 2.6, "롤러(6개)", [f"반지름 {B:.2f}, {hi(roller_make)}"], 6.0)
    show(cap_make(), 960, 820, 2.6, "눈금 뚜껑", [f"{hi(cap_make)}", "눈금이 바닥으로 가요"], 4.0)
    K.notes(g, 1120, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                      "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    d, T = {k: front_proj(m) for k, m in all_solids(PHI0).items()}, GUIDE["steps"]
    ro, pin = [d[k] for k in ROLLERS], [d[f"롤러 핀 {i + 1}"] for i in range(6)]
    base, hb = d["받침판과 축"], list(H_B)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[base], sk=hb),
        dict(cap=T[2], new=[big(g).difference(p) for g, p in zip(ro, pin)]),
        dict(cap=T[3], new=[d["뒤 우리판"], d["풀리"]], old=[base], sk_old=hb),
        dict(cap=T[4], new=ro, old=[base, d["뒤 우리판"], d["풀리"]], sk_old=hb),
        dict(cap=T[5], new=[d["앞 우리판"]], old=[base, d["풀리"], *ro], sk_old=hb),
        dict(cap=T[6], new=[d["눈금 뚜껑"], d["빗장 꼬치"]], old=[base, d["풀리"], *ro, d["앞 우리판"]], sk_old=hb, arrows=[(C[0] + 62.0, C[1], C[0] + RWS + 3.0, C[1])]),
        dict(cap=T[7], old=[base, d["풀리"], *ro, d["앞 우리판"], d["눈금 뚜껑"]], sk_old=hb, spin=[(*C, 66, 60, 120), (*C, 50, 65, 110)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(PHI0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"270-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판과 축"]), *(sk(SK_B, h, st[f"받침판 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[]),
        dict(text=T[3], add=[pr("back", mv["뒤 우리판"]), pr("pulley", mv["풀리"])]),
        dict(text=T[4], add=[q for i, k in enumerate(ROLLERS) for q in (pr("roller", mv[k]), sk(SK_PIN, "롤러 가운데", mv[f"롤러 핀 {i + 1}"]))]),
        dict(text=T[5], add=[pr("front", mv["앞 우리판"])]),
        dict(text=T[6], add=[pr("cap", st["눈금 뚜껑"]), sk(SK_Q, "눈금 뚜껑 옆 구멍", st["빗장 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
