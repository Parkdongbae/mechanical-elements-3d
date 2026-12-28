# 300 쌍바퀴 탈진기(앞모습) — 출력만으로 만들기
# 한 축에 탈진 바퀴 둘이 앞뒤로 붙어 있고 뒤 바퀴의 이가 앞 바퀴 이 사이(반 칸)에 온다. 바퀴 아래 가로축의 팔레트를 손으로 앞뒤로 기울이면 앞 바퀴와 뒤 바퀴의 이가 번갈아 팔레트 왼쪽 면에 걸린다. 한 번 오갈 때 이 하나.
# 원본(src/mm507/models/m300.ts, kit/k300.ts, docs/mm507-sheets/300.md)과 다르게 한 것(까닭은 GUIDE.simplify): 진자 대신 가로축 오른쪽 끝의 짧은 손잡이, 태엽통 대신 추와 실, 반원 판의 크기, 이끝의 둥글림과 팔레트 오른쪽의 비탈, 살창 덮개.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각은 반시계가 +, 팔레트 각 psi 는 앞쪽이 올라가면 +. 팔레트의 제 좌표는 (x, y', z')이고 가로축이 원점.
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
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402

NO = 300
NAME = "쌍바퀴 탈진기(앞모습)"
MODEL = "m300"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k300.ts K300) ═════════════════
NT, PIT, HALF = 16, 22.5, 11.25                       # 이 수, 이 하나의 각, 뒤 바퀴가 어긋난 각(반 칸)
OR_RT, OR_AMP = 0.75, 20.0                            # 이끝 반지름(모델 단위), 팔레트가 기우는 각

# ═════════════════ 바퀴(바퀴 축이 원점) ═════════════════
R = 56.0
SC = R / OR_RT                                        # 모델 1 단위가 몇 mm
RR, LEAD, BACK = 42.0, 2.0, 14.0                      # 이뿌리 반지름, 이 앞면과 등의 뿌리가 이끝보다 뒤처진 각(원본 43.3, 5, 14). 가늘고 깊어서 뒤 바퀴의 걸린 이가 앞 바퀴의 이 사이로 보임
RHO, BULGE, FILL = 1.9, 0.0, 5.0                     # 이끝의 둥글림, 이 등의 불룩함, 이뿌리의 둥글림
WIN0, WIN1 = 24.0, 35.0                               # 바퀴 창의 반지름 둘
W = (0.0, 110.0)
R_S, R_FL = 18.0, 20.0                                # 실이 감기는 통, 통 앞 끝 턱의 반지름

# ═════════════════ 팔레트(가로축이 원점, x 는 바퀴 축에서) ═════════════════
AX_R, HT = 7.4, 4.67                                  # 가로축의 왼쪽 반지름(오른쪽은 NECK), 윗면의 높이(뽑을 때 바닥에 놓이는 평평한 면)
XF, SL, SW = -6.3, 1.9, 1.9                           # 왼쪽 면(이가 걸리는 면)의 자리, 비탈의 높이와 폭(원본 0.085, 0.025, 0.030 단위)
WT, WH, HB = 4.0, 5.4, 6.0                            # 윗면의 오른쪽 끝, 팔레트 두께, 오른쪽 비탈의 높이
HZ = 15.5                                             # 팔레트 앞뒤 반길이 = 반원 판의 반지름
HD, HD_A = 23.0, 52.0                                 # 반원 판 아래쪽의 큰 반지름과 그것이 시작하는 각(원본처럼 머리보다 큼. 기울어도 바퀴와 덮개에 안 닿게)
HUB, FOOT = 11.8, ((45.0, 4.0), (17.5, 20.0))                                     # 반원 판과 가로축 사이를 메운 둥근 살의 반지름(두 바퀴 사이에만), 왼쪽과 오른쪽에서 그 살이 내려오는 (비탈의 각, 발치의 둥글림)
DEEP = 1.6                                            # 곧게 섰을 때 팔레트 윗면이 이끝보다 높은 양
AMP, AMP_X = 20.0, 23.6                               # 멈춤까지 기우는 각, 틈과 오차로 더 갈 수 있는 각까지 친 것

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB = 6.0                                              # 받침판 두께
TW, ZG = 8.0, 13.0                                    # 바퀴 두께, 가로축에서 바퀴 안쪽 면까지
ZC = ZB + 0.6 + TW + ZG                               # 가로축과 실의 앞뒤 자리
ZR0, ZR1 = ZC - ZG - TW, ZC - ZG                      # 뒤 바퀴
ZF0, ZF1 = ZC + ZG, ZC + ZG + TW                      # 앞 바퀴
ZH0, ZH1 = ZF1 + 0.4, ZF1 + 10.4                       # 덮개 앞판
YA = W[1] - math.sqrt((R - RHO) ** 2 - (-XF + RHO) ** 2) - RHO + DEEP - HT      # 가로축의 높이(이끝이 왼쪽 면에 닿을 때)

# ═════════════════ 가로축: 귀, 멈춤 날개, 손잡이 ═════════════════
EAR = (36.0, 46.5)                                    # 두 귀의 가로 자리(가운데에서)
EAR_LO, EAR_HI = 23.5, 18.0                           # 귀의 아래와 위(가로축에서)
AX_CL, BLIND = 0.25, 3.0                              # 축과 귀 구멍의 틈, 왼쪽 귀의 막힌 끝 두께
WING = (30.0, 35.4, 15.0)                             # 멈춤 날개의 가로 자리 둘, 앞뒤 반길이
KNOB = (78.4, 85.4, 14.0)                             # 손잡이의 가로 자리 둘, 가로축에서 끝까지
NECK = 8.0                                            # 팔레트부터 오른쪽 끝까지 가로축의 반지름(손으로 미는 힘과 이끝에 막힌 힘을 함께 버티게 굵음)
CUT_X, CUTS = (-37.0, -9.0, 0.5), (-2.55, 0.0, 2.55)                               # 가로축 속의 0.5 mm 틈(벽으로 꽉 차게 뽑힘)
KN_A = 50.0                                           # 손잡이가 아래로 벌어진 각
ZK = ZC + KNOB[2]
XE = EAR[1] - BLIND - 0.6                             # 가로축의 왼쪽 끝

# ═════════════════ 받침과 덮개 ═════════════════
CAV_R, OUT_R = 58.5, 63.0                             # 덮개 속과 겉의 반지름
LOW_Y0, LOW_Y1, CAV_Y0 = 14.0, 76.0, 26.0             # 아래 상자의 바깥 높이 둘, 속의 바닥
CAV_X = EAR[0] - 0.4                                  # 아래 상자 속의 반폭
H_B = [K.name_of(x, y) for x, y in ((-40, 20), (-20, 20), (0, 20), (20, 20), (40, 20), (60, 90), (-60, 130), (60, 130), (-40, 160), (40, 160))]
H_T = [K.name_of(x, y) for x, y in ((-70, 110), (-60, 150), (80, 20))]      # 받침판의 팔과 두 날개의 꼬치(손잡이를 밀 때 덜 뽑히게)
LUG, LUG_R, LUG_RO = (-90.0, 110.0), 7.0, 10.0        # 실이 넘어가는 둥근 기둥: 가운데, 실이 닿는 반지름, 턱의 반지름
H_L = K.name_of(*LUG)
ARM_Z = 10.0                                          # 실 기둥을 받치는 팔의 두께(앞면)
Z_L = (ZC - 4.0, ZC - 1.0, ZC + 3.0, ZC + 6.0)        # 기둥의 뒤 턱 끝, 홈의 앞뒤, 앞 끝
SK_W, SK_B, SK_G, SK_T = 65, 65, 35, 15                         # 바퀴 꼬치, 받침 꼬치, 실 기둥 꼬치, 날개 꼬치
BAR, GAP, POST, CELL = 2.2, 6.5, 2.1, 16.0            # 살창의 살 폭과 틈, 세로 살의 폭과 구멍의 폭
GX = 9.05                                             # 구멍 한 줄의 가운데(세로 살이 두 바퀴의 이가 걸리는 자리를 안 가리게)
GY = 56.0                                             # 살 사이의 가운데가 지나는 높이(이가 걸리는 높이)
TALL = ((-26.7, 61.5, 76.7), (-11.2, 53.8, 68.0), (-22.8, 35.9, 51.6), (-14.1, 35.9, 51.6))      # 세로 구멍의 가운데와 아래위 끝: 뒤 바퀴와 앞 바퀴의 이가 걸리는 자리, 팔레트의 왼쪽 면 둘로 가는 눈길
KEY_CL, KEY_H = 0.15, 5.4                              # 두 바퀴를 묶는 돌기와 구멍의 틈(한쪽), 돌기의 높이
BOSS_R, BOSS_H = 5.2, 2.2                             # 덮개 안쪽 가운데의 둥근 턱(앞 바퀴의 가운데 구멍 속으로 들어감. 두 바퀴를 앞뒤로 바꾸면 여기에 걸려 덮개가 안 닫힘)

# ═════════════════ 추 ═════════════════
COINS, COIN_G, COIN_T = 11, 5.42, 1.85                 # 100원 동전 수, 하나의 g, 두께(넉넉히)
CUP_RI, CUP_RO, CUP_F, CUP_H = 12.7, 14.9, 2.4, 28.0  # 추 통의 안 반지름, 바깥 반지름, 바닥, 높이
LOOP, CUP_Y = 9.0, 68.0                               # 추 통 위로 실이 모이는 높이, 다 감았을 때 추 통 바닥의 높이
DROP1 = (R_S + 0.5) * PIT * DEG                       # 이 하나에 추가 내려가는 길이(실 굵기의 반까지)
FALL = CUP_Y - K.BASE_TOP
N_TOOTH = int(FALL / DROP1)


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def rot(g, a):
    return affinity.rotate(g, a, origin=(0, 0))


def shift(g, c):
    return affinity.translate(g, *c)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def turned(pts, c=(0.0, 0.0), n=128):
    """[(반지름, 높이)] 옆모습을 세운 축으로 한 바퀴 돌린 입체"""
    return K.CM.cross_section(Polygon([(0.0, pts[0][1]), *pts, (0.0, pts[-1][1])])).revolve(n).translate((*c, 0.0))


def bar(g, x0, x1):
    """옆에서 본 모양 g(가로 z', 세로 y')를 x 쪽으로 x0 에서 x1 까지 뻗은 입체"""
    return tf(K.prism(g, x0, x1), (0, 0, 1), (0, 1, 0), (1, 0, 0))


def tear(r, n=64):
    """+y 쪽이 45도로 뾰족한 구멍"""
    h = r / math.sqrt(2)
    return unary_union([circ(r, n=n), Polygon([(-h, h), (0, 2 * h), (h, h), (0, 0)])])


def sk(c, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, c, 32), z0, z1)


def clean(m):
    """한 평면의 자잘한 세모를 합쳐 STL 로 적어도 물샐틈없게"""
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.025, 0.03, 0.04):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 바퀴 윤곽 ═════════════════
@lru_cache(None)
def tooth(e=0.0):
    """이 하나: 이끝이 곧게 아래(빼기 90도). 앞면은 반시계 쪽(오른쪽), 등은 왼쪽으로 불룩함"""
    T = np.array([0.0, RHO - R])
    F, B = np.array(pol(RR, -90 - LEAD)), np.array(pol(RR, -90 - BACK))
    top, m = T + (-RHO, 0.0), np.array(pol(1.0, -94 - BACK / 2))
    back = [tuple((1 - s) * B + s * top + 4 * BULGE * s * (1 - s) * m) for s in np.linspace(0, 1, 13)]
    g = unary_union([circ(RHO, T, 96), Polygon([tuple(F), tuple(T + (RHO, 0.0)), *back[::-1]]).buffer(0)]).buffer(0.01).buffer(-0.01)
    return g.buffer(e, 24) if e else g


@lru_cache(None)
def teeth(e=0.0):
    return [rot(tooth(e), PIT * k) for k in range(NT)]


@lru_cache(None)
def wheel_plan():
    """앞 바퀴의 윤곽(뒤 바퀴는 이것을 반 칸 돌린 것). 창 셋은 원본과 같은 자리"""
    g = X.fillet(unary_union([circ(RR + 0.3, n=360), *teeth()]), FILL)
    for j in range(3):
        a = np.radians(np.linspace(120 * j + 13, 120 * j + 107, 40))
        s = Polygon([(WIN1 * math.cos(t), WIN1 * math.sin(t)) for t in a] + [(WIN0 * math.cos(t), WIN0 * math.sin(t)) for t in a[::-1]])
        g = g.difference(s.buffer(-3.0).buffer(3.0, 16))
    return g.simplify(0.01)


def key_plan(e=0.0):
    """두 바퀴를 묶는 돌기: 뒤집거나 돌려서는 안 맞는 ㄱ 꼴"""
    g = unary_union([box(-12.6, -6.8, 12.6, 6.8), box(2.6, -6.8, 12.6, 12.6)])
    return g.buffer(-2.0).buffer(4.0, 16).buffer(-2.0, 16).buffer(e, 16)


def notch(z):
    """실 끝의 매듭이 들어가는 홈(통 앞 끝까지 트임)"""
    return K.prism(box(-0.8, -R_FL - 1, 0.8, 2.2 - R_S), z - 1.0, 99) + K.prism(box(-2.6, -R_FL - 1, 2.6, 3.4 - R_S), z + 2.2, 99)


@lru_cache(None)
def back_make():
    """뒤 바퀴와 실 통과 돌기(한 몸). 뒷면이 바닥"""
    g, t = rot(wheel_plan(), HALF), ZF0 - ZR0
    m = K.prism(g, 0.0, TW) + turned([(R_S, 1.0), (R_S, t - 3.4), (R_FL, t - 1.4), (R_FL, t)]) + K.prism(key_plan(), t - 1.0, t + KEY_H)
    r, q = K.TURN_D / 2, K.TURN_D / 2 + 1.0
    m = m - turned([(r, -1.0), (r, 6.0), (q, 7.0), (q, t - 0.0), (r, t + 1.0), (r, 99.0)], n=64)
    n = notch(ZC - ZR0)
    return clean(m - n - n.rotate((0, 0, 180)))


MARKS = 4                                             # 앞 바퀴 앞면에 판 표시의 수(이 넷마다)


@lru_cache(None)
def front_make():
    """앞 바퀴. 뒷면이 바닥"""
    m = K.prism(wheel_plan().difference(key_plan(KEY_CL)), 0.0, TW)
    for j in range(MARKS):
        m = m - K.prism(rot(box(-1.5, 37.2, 1.5, 40.0), 90 * j), TW - 1.0, 99)
    return clean(m)


# ═════════════════ 팔레트 묶음(제 좌표: 가로축이 원점, 앞이 +z') ═════════════════
@lru_cache(None)
def head(e=0.0):
    """팔레트 머리를 앞에서 본 단면 (x, y'). 왼쪽 면에 이가 걸리고 비탈로 빠져나감"""
    g = Polygon([(XF, -3), (XF, HT - SL), (XF + SW, HT), (XF + WT, HT), (XF + WH, HT - HB), (XF + WH, -3)])
    return g.buffer(e, 8) if e else g


def cut_top(g):
    """뽑을 때 바닥에 놓일 평평한 윗면으로 자름. g 의 가로는 z', 세로는 y'"""
    return g.intersection(box(-99, -99, 99, HT))


def axle_plan(r=AX_R):
    return cut_top(circ(r))


def disc_plan():
    """반원 판의 옆모습(원본의 반원 판. 위는 팔레트 윗면까지)"""
    return cut_top(unary_union([circ(HZ, n=192).intersection(box(-99, -99, 99, 0.01)), box(-HZ, 0, HZ, HT), Polygon([(0, 0), *(pol(HD, a) for a in np.linspace(HD_A - 180, -HD_A, 64))])]).buffer(1.0, 8).buffer(-1.0, 8))


def wing_plan():
    return cut_top(box(-WING[2], -NECK, WING[2], 9).buffer(-1.0).buffer(1.0, 8))


def cuts_plan():
    """가로축 속의 가는 틈: 바닥에 놓이는 평평한 면으로 트이고 속 끝은 45도로 뾰족함"""
    y = [2.6 - math.sqrt(NECK ** 2 - z * z) for z in CUTS]
    return unary_union([Polygon([(z - 0.25, HT + 1), (z - 0.25, q), (z, q - 0.25), (z + 0.25, q), (z + 0.25, HT + 1)]) for z, q in zip(CUTS, y)])


def knob_plan():
    """짧은 손잡이의 옆모습: 가로축에서 앞으로 벌어진 부채꼴"""
    a = np.linspace(-KN_A, 40, 40)
    g = unary_union([Polygon([(0, 0), *(pol(KNOB[2], t) for t in a)]), circ(AX_R)])
    return cut_top(X.fillet(g.buffer(-1.5).buffer(1.5, 12).union(circ(AX_R)), 4.0))


def hub_line(k):
    """팔레트 판의 면에서 가로축으로 내려오는 옆모습 [(면에서 떨어진 거리, 반지름)]. k 0 왼쪽, 1 오른쪽: 비탈로 내려와 둥글려 가로축에 닿음"""
    r, (a, f) = (AX_R, NECK)[k], FOOT[k]
    x0 = (HUB - r) / math.tan(a * DEG) + f * math.tan(a * DEG / 2)
    return [(0.0, HUB), *((x0 - f * math.sin(t), r + f * (1 - math.cos(t))) for t in np.radians(np.linspace(a, 0, 10)))]


@lru_cache(None)
def pallet_make():
    m = turned([(AX_R, -XE), *((q, XF - v) for v, q in hub_line(0)[::-1]), *((q, XF + WH + v) for v, q in hub_line(1)), (NECK, KNOB[1])])
    m = tf(m, (0, 0, 1), (0, 1, 0), (1, 0, 0)) ^ bar(box(-99, -99, 99, HT), -99, 99)
    slab = K.prism(head(), -HZ - 1, HZ + 1) + K.prism(box(XF, -99, XF + WH, HT - HB - 0.2), -HD - 1, HD + 1)
    m = m + (bar(disc_plan(), XF - 1, XF + WH + 1) ^ slab) + bar(wing_plan(), *WING[:2]) + bar(knob_plan(), *KNOB[:2])
    x = XF + WH / 2                                   # 팔레트 판 가운데의 0.5 mm 틈(판이 벽으로 꽉 차게 뽑힘): 서로 이어지고 맨 아래 가운데로 트임. 윗끝은 45도로 뾰족함
    gaps = [(-7.9, 7.9, -10.0, -12.0), (-1.0, 1.0, -11.0, -HD - 5)]
    for a, b, y0, y1 in ((5.9, 7.9, -0.6, -11.0), (9.95, 12.55, -0.6, -4.0), (7.5, 10.2, -2.6, -4.0)):
        gaps += [(a, b, y0, y1), (-b, -a, y0, y1)]
    for a, b, y0, y1 in gaps:
        m = m - K.prism(Polygon([(x - 0.25, y0), (x - 0.25, y1), (x, y1 - 0.25), (x + 0.25, y1), (x + 0.25, y0)]), a, b)
    return m - bar(cuts_plan(), CUT_X[2], KNOB[1] - 3.0) - bar(cuts_plan(), *CUT_X[:2])


def pallet_asm(psi):
    return pallet_make().rotate((-psi, 0, 0)).translate((W[0], YA, ZC))


# ═════════════════ 물려 가는 길 ═════════════════
def section(front, psi, e=0.0, dz=0.0):
    """바퀴 두께 안에서 앞에서 본 팔레트의 윤곽(가로축이 원점). 두께의 다섯 깊이에서 자른 것을 합침"""
    c, s = math.cos(psi * DEG), math.sin(psi * DEG)
    P, out = shapely.get_coordinates(head(e).exterior), []
    z0, z1 = (ZG, ZG + TW) if front else (-ZG - TW, -ZG)
    for z in np.linspace(z0 + dz, z1 + dz, 5):
        q = []
        for x, y in P:
            Y = (y + z * s) / c
            zp = z * c + Y * s
            if y > 0 and abs(zp) > HZ + e and abs(s) > 1e-9:      # 팔레트의 앞뒤 끝면이 먼저 끝남
                end = math.copysign(HZ + e, zp)
                Y = min(Y, (end * c - z) / s * c + end * s)
            q.append((x, Y))
        out.append(Polygon(q).buffer(0))
    return unary_union(out)


class Mesh2:
    """이와 팔레트의 윤곽이 저마다 둘레로 ew, ep 통통하고 가로축이 바퀴 축에서 d 만큼, 앞 바퀴가 뒤 바퀴에서 ph 도, 앞뒤로 dz 만큼 어긋났을 때의 물림. 바퀴 각 0 은 앞 바퀴의 이 하나가 곧게 아래를 보는 자리"""

    def __init__(self, ew=0.0, ep=0.0, d=(0.0, 0.0), ph=0.0, dz=0.0):
        self.t, self.ep, self.d, self.off, self.dz = teeth(ew), ep, d, (0.0, HALF + ph), dz

    def at(self, psi):
        return [shift(section(f, psi, self.ep, self.dz), (self.d[0], YA - W[1] + self.d[1])) for f in (True, False)]

    def held(self, phi, at):
        """[앞 바퀴의 이가 닿나, 뒤 바퀴의 이가 닿나]"""
        out = []
        for q, o in zip(at, self.off):
            h, k0, no = rot(q, -phi - o), round((-phi - o) / PIT - 0.3), False
            for k in range(k0 - 2, k0 + 3):
                no |= self.t[k % NT].intersects(h) and self.t[k % NT].intersection(h).area > 1e-7
            out.append(bool(no))
        return out

    def hit(self, phi, at):
        return any(self.held(phi, at))

    def drive(self, psis, phi=None, way=1):
        """팔레트 각이 psis 를 차례로 지나는 동안의 바퀴 각들. 바퀴는 way 쪽으로 늘 밀리다가 팔레트에 닿으면 멈추고, 팔레트가 밀면 물러남. (까닭 또는 "", 바퀴 각들)"""
        out = []
        if phi is None:
            a = self.at(psis[0])
            phi = next((float(u) for u in np.arange(0.0, PIT, 0.1) if not self.hit(u, a)), None)
            if phi is None:
                return "들어갈 틈이 없음", out
        for psi in psis:
            a = self.at(psi)
            h = self.hit(phi, a)
            s, step, top, k = (-way, 0.05, 120, 1) if h else (way, 0.15, 160, 1)
            while self.hit(phi + s * k * step, a) == h:
                k += 1
                if k > top:
                    return f"팔레트 {psi:.1f}도에서 " + ("낌" if h else "풀려 달아남"), out
            lo, hi = step * (k - 1), step * k
            for _ in range(10):
                m = (lo + hi) / 2
                lo, hi = (m, hi) if self.hit(phi + s * m, a) == h else (lo, m)
            phi += s * (hi if h else lo)
            out.append(phi)
        return "", out


def sway(a, n=2, step=1.0):
    """팔레트를 빼기 a 에서 a 까지 n 번 왕복"""
    u = np.linspace(-a, a, int(round(2 * a / step)) + 1)
    return np.concatenate([np.concatenate([u[:-1], u[:0:-1]]) for _ in range(n)] + [[-a]])


# ═════════════════ 받침과 덮개 ═════════════════
HOLES = [K.hole(h) for h in H_B]
TABS = [K.hole(h) for h in H_T]


@lru_cache(None)
def outline():
    pads = [circ(5.0, c, 64) for c in HOLES if c[1] > LOW_Y1]
    low = box(-EAR[1], LOW_Y0, EAR[1], LOW_Y1).buffer(-3).buffer(3, 16)
    return unary_union([circ(OUT_R, W, 360), *pads, low]).buffer(5, 24).buffer(-5, 24)


@lru_cache(None)
def cavity():
    """바퀴와 팔레트가 도는 빈 곳"""
    g = unary_union([circ(CAV_R, W, 360), box(-CAV_X, CAV_Y0, CAV_X, LOW_Y1)])
    return Polygon(g.buffer(1.3, 16).buffer(-1.3, 16).exterior)


def thread_dir():
    """실의 바깥 접선: 감개의 닿는 점, 기둥의 닿는 점(앞에서 본 좌표)"""
    a, b = np.array(W), np.array(LUG)
    d = b - a
    L = float(np.hypot(*d))
    t = math.atan2(d[1], d[0]) + math.asin((R_S - LUG_R) / L)
    n = np.array([-math.sin(t), math.cos(t)])
    n = n if n[1] > 0 else -n
    return a + R_S * n, b + LUG_R * n


def ear_plan(e=0.0):
    """두 귀를 앞에서 본 모양(바퀴가 도는 데는 비움)"""
    q = box(EAR[0], YA - EAR_LO, EAR[1], YA + EAR_HI)
    g = unary_union([q, affinity.scale(q, -1, 1, origin=(0, 0))]).difference(circ(CAV_R - 0.3, W, 360))
    return g.buffer(e, join_style=2) if e else g


def bore_side(r, front=99.0):
    """귀의 홈을 옆에서 본 모양(가로 z', 세로 y'): 앞으로 트인 U"""
    return unary_union([circ(r, n=96), box(0, -r, front, r)])


def neck_bore():
    """오른쪽 귀의 홈. 위쪽 안에 돋은 턱이 있어, 평평한 윗면이 위로 온 가로축만 들어감(거꾸로 세우면 둥근 데가 걸림)"""
    return bore_side(NECK + AX_CL).difference(Polygon([(-1.6, 8.8), (0.5, 6.7), (3.0, 6.7), (3.0, 8.8)]))


def ridge_plan():
    """덮개 바닥에서 올라온 멈춤 턱의 옆모습(가로 z', 세로 y'): 팔레트가 양 끝까지 기울면 날개 밑면이 여기에 납작하게 닿음"""
    t, c = math.tan(AMP * DEG), NECK / math.cos(AMP * DEG)
    return Polygon([(-30, -c - 30 * t), (0, -c), (30, -c - 30 * t), (30, -99), (-30, -99)])


ZE = ZC + 9.0                                         # 귀의 앞면


EYE = X.model_eye((-2.0, 2.15, 4.3), (0.1, 1.55, 0.1), (W[0] + SC * (0.1 - 0.15), W[1] + SC * (1.55 - 1.95), ZC - SC * 0.02), SC)      # 원본을 처음 볼 때의 눈 자리


NEED_Y = GY + 6 * (BAR + GAP)                         # 바늘의 높이(이 줄의 구멍으로 앞 바퀴의 표시가 지나감)


@lru_cache(None)
def slits():
    """살창의 구멍들(앞에서 본 좌표, 앞판의 가운데 두께에서)"""
    c = cavity().buffer(-1.0).difference(box(WING[0] - 1.2, 0, 99, YA - AX_R + 1))
    c = c.difference(box(-99, NEED_Y - 5.0, 9.0 - OUT_R, NEED_Y + 5.0))      # 바늘 자리
    c = c.difference(unary_union([circ(K.FIT_D / 2 + 2.6, W, 48), *(circ(K.FIT_D / 2 + 2.3, q, 48) for q in HOLES)]))
    room = c
    for z in (ZH0, ZH1):                              # 비스듬히 뚫으므로 앞면과 뒷면에서도 이 안에 들게
        k = (EYE[2] - (ZH0 + ZH1) / 2) / (EYE[2] - z)
        room = room.intersection(affinity.scale(c, k, k, origin=EYE[:2]))
    tall = [box(x - GAP / 2, y0, x + GAP / 2, y1).buffer(-2.0).buffer(2.0, 6) for x, y0, y1 in TALL]      # 이가 걸리는 자리의 세로 구멍
    room = room.difference(unary_union(tall).buffer(BAR, join_style=2))
    out = [*tall]
    for i in range(-6, 14):
        y = GY + i * (BAR + GAP)
        for j in range(-5, 6):
            x = GX + j * (CELL + POST)
            q = box(x - CELL / 2, y - GAP / 2, x + CELL / 2, y + GAP / 2).intersection(room).buffer(-2.0)
            if not q.is_empty and big(q).area > 8.0:
                out.append(big(q).buffer(2.0, 6))
    return out


def slit_cut(g):
    """살창 구멍 하나를 눈 자리 쪽으로 모이게 뚫는 입체. 살의 옆면이 눈길과 나란해서 덜 가림"""
    zm = (ZH0 + ZH1) / 2
    k = lambda z: (EYE[2] - z) / (EYE[2] - zm)                                # noqa: E731
    z0, z1 = float(ZH0 - 0.01), float(ZH1 + 0.5)
    c = affinity.scale(affinity.translate(g, -EYE[0], -EYE[1]), k(z0), k(z0), origin=(0, 0))
    q = float(k(z1) / k(z0))
    return K.CM.cross_section(c).extrude(z1 - z0, 0, 0.0, (q, q)).translate((float(EYE[0]), float(EYE[1]), z0))




def needle():
    """바늘: 왼쪽 살창 구멍 옆 덮개 앞면에 판 세모"""
    x = -math.sqrt(OUT_R ** 2 - (NEED_Y - W[1]) ** 2)
    return [(x + 4.6, NEED_Y), (x + 2.6, NEED_Y + 2.6), (x + 2.6, NEED_Y - 2.6)]


@lru_cache(None)
def hood_asm():
    m = K.prism(outline(), ZB, ZH1) - K.prism(cavity(), 0, ZH0)
    m = m + (bar(ridge_plan(), WING[0] - 0.2, CAV_X + 1.0).translate((0, YA, ZC)) ^ K.prism(box(WING[0] - 1, CAV_Y0 - 1, CAV_X + 1.0, YA), ZB + 0.4, ZH0 + 0.5))      # 멈춤 턱
    m = m + K.prism(circ(BOSS_R, W), ZH0 - BOSS_H, ZH0 + 0.1)
    x, lo, hi = EAR[0] - 0.7, YA - EAR_LO - 0.3, YA + EAR_HI + 0.3
    n = unary_union([box(x, lo, EAR[1] + 2, hi), box(x, lo, EAR[1] - 1, hi + 2.8)]).difference(circ(CAV_R - 0.5, W, 360))
    m = m - K.prism(n.union(affinity.scale(n, -1, 1, origin=(0, 0))), 0, ZE + 0.3)      # 받침판의 두 귀가 들어오는 자리
    q = lambda r: box(5.7, 0.2 - r, ZE + 1 - ZC, r - 0.2).difference(circ(r, n=96))      # noqa: E731  귀의 홈을 앞에서 막는 혀
    m = m + (bar(q(NECK + AX_CL), EAR[0], EAR[1]) + bar(q(AX_R + AX_CL), -EAR[1] + BLIND + 0.3, -EAR[0])).translate((0, YA, ZC))
    p, q = thread_dir()
    d = (q - p) / np.hypot(*(q - p))
    slot = LineString([tuple(q - 48 * d), tuple(q + 5 * d)]).buffer(2.2, cap_style=2)      # 실이 지나는 길: 왼쪽은 추의 실, 오른쪽은 되감는 실
    m = m - K.prism(slot.union(affinity.scale(slot, -1, 1, origin=(0, 0))), 0, ZC + 3.0)
    m = m - mf.Manifold.batch_boolean([slit_cut(g) for g in slits()], mf.OpType.Add) - K.prism(circ(K.FIT_D / 2, W, 64), ZH0 - BOSS_H - 1, 99) - K.prism(unary_union([circ(K.FIT_D / 2, c, 64) for c in HOLES]), 0, 99)
    m = m - K.prism(rib_arm(0.3), 0.0, ARM_Z + 0.4)                           # 받침판의 두꺼운 팔이 들어오는 자리
    n = needle()
    return m - mf.Manifold.hull_points([*((*v, ZH1 + 0.1) for v in n), (n[1][0] + 1.4, NEED_Y, ZH1 - 1.4)])


@lru_cache(None)
def base_plan():
    """받침판(실 기둥이 서는 팔의 뿌리는 둥글림)"""
    tabs = [LineString([(math.copysign(35.0, c[0]), c[1]), c]).buffer(9.0, 32) for c in TABS]
    return unary_union([outline(), LineString([(-50, LUG[1]), LUG]).buffer(LUG_RO, 32), *tabs]).buffer(6, 24).buffer(-6, 24)


def rib_arm(d=0.0):
    """팔을 앞으로 두껍게 한 자리(덮개 벽 밑까지. d 는 틈)"""
    return base_plan().intersection(box(-150, LUG[1] - 12.5, -40.0, LUG[1] + 12.5)).difference(circ(CAV_R, W, 360)).buffer(d)


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, ZB) + K.prism(rib_arm(), 0.0, ARM_Z) + K.prism(ear_plan(), 1.0, ZE) + K.prism(unary_union([circ(7.5, c) for c in TABS]), 1.0, ARM_Z)
    m = m - (bar(neck_bore(), EAR[0] - 5, EAR[1] + 5) + bar(bore_side(AX_R + AX_CL), -EAR[1] + BLIND, -EAR[0] + 5)).translate((0, YA, ZC))
    r, (z0, z1, z2, z3), d = LUG_RO, Z_L, LUG_RO - LUG_R
    m = m + turned([(r - 0.03, 1.0), (r - 0.03, z0), (LUG_R, z0 + d), (LUG_R, z2), (r, z2 + d), (r, z3 + 0.6)], LUG)
    return m - K.prism(unary_union([circ(K.FIT_D / 2, c, 64) for c in (*HOLES, *TABS, LUG, W)]), -1, 99)


# ═════════════════ 추 ═════════════════
def cup_make():
    m = K.prism(circ(CUP_RO), 0, CUP_H) - K.prism(circ(CUP_RI), CUP_F, 99)
    h = tf(K.prism(tear(1.3, 32), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, CUP_H - 4.0))
    return m - h


def hood_make():
    """뽑는 자세: 앞면이 바닥"""
    return clean(flat_make(hood_asm().rotate((180.0, 0.0, 0.0))))


def pallet_print():
    """뽑는 자세: 팔레트의 평평한 윗면이 바닥"""
    return clean(flat_make(pallet_make().rotate((-90.0, 0.0, 0.0))))


# ═════════════════ 움직임(그린 대로의 한 왕복) ═════════════════
@lru_cache(None)
def beat():
    """그린 대로의 (팔레트 각들, 바퀴 각들, [(앞 바퀴가 걸렸나, 뒤 바퀴가 걸렸나)]) 한 왕복. 첫 바퀴 각을 0~22.5 사이로"""
    p, M = sway(AMP, 2, 0.5), Mesh2()
    why, f = M.drive(p)
    if why:
        raise RuntimeError(why)
    n = len(p) // 2
    f = np.array(f[n:]) - PIT * math.floor(f[n] / PIT)
    return p[n:], f, [M.held(v + 0.05, M.at(a)) for a, v in zip(p[n:], f)]


def state(s):
    """한 왕복을 1 로 본 자리 s 에서 (팔레트 각, 바퀴 각). 바퀴는 닿기 0.03도 앞"""
    p, f, _ = beat()
    i = int(round((s % 1.0) * (len(p) - 1)))
    return float(p[i]), float(f[i]) - 0.03 + PIT * math.floor(s)


def back_asm(phi):
    return back_make().rotate((0, 0, phi)).translate((*W, ZR0))


def front_asm(phi):
    return front_make().rotate((0, 0, phi)).translate((*W, ZF0))


def cup_x():
    return LUG[0] - LUG_R


def cup_asm(y):
    """추 통(바닥의 높이 y)"""
    return tf(cup_make(), (1, 0, 0), (0, 0, -1), (0, 1, 0), (cup_x(), y, ZC))


@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    for c in (*HOLES, *TABS, LUG, W):
        b = b - K.prism(circ(K.FIT_D / 2, c, 64), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "받침판": base_asm(), "덮개": hood_asm()}
    d.update({f"꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_B - K.BOARD_T) for h in H_B})
    d.update({f"날개 꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_T - K.BOARD_T) for h in H_T})
    d.update({"실 기둥 꼬치": sk(LUG, -K.BOARD_T, SK_G - K.BOARD_T), "바퀴 꼬치": sk(W, -K.BOARD_T, SK_W - K.BOARD_T)})
    return d


def movers(s):
    psi, phi = state(s)
    return {"뒤 바퀴": back_asm(phi), "앞 바퀴": front_asm(phi), "팔레트": pallet_asm(psi), "추 통": cup_asm(CUP_Y - DROP1 * s)}


# ═════════════════ 물림 검사(뽑기 오차와 틈의 가장 나쁜 때) ═════════════════
OFF = (0.8, 0.55, 0.7)                                # 가로축이 바퀴 축에서 옆으로·위아래로 어긋나는 양, 두 바퀴 사이의 돌기 틈으로 어긋나는 각
SWAYS = (AMP - 3.6, AMP_X)                            # 멈춤이 일찍 닿을 때와 늦게 닿을 때


def mesh_run(ew, way=1):
    """이가 둘레로 ew 만큼 통통할 때, 팔레트는 따로 0.3·0·빼기 0.3, 축이 네 쪽으로 어긋나고 두 바퀴가 앞뒤 두 쪽으로 어긋나고 덜 기울거나 더 기울 때: [(경우, 까닭, 간 각, 잡힌 동안 움직인 각)]"""
    out = []
    for ep in (0.0, 0.3, -0.3):
        for d in ((0.0, 0.0), *itertools.product((OFF[0], -OFF[0]), (OFF[1], -OFF[1]))):
            for ph in ((OFF[2], -OFF[2]) if d[0] else (0.0,)):
                for a in SWAYS:
                    p = sway(a, 2, 1.5)
                    why, f = Mesh2(ew, ep, d, ph, 0.4 if d[0] else 0.0).drive(p, way=way)
                    n = len(p) // 2
                    rest = 99.0 if why else max(float(np.ptp(np.array(f[n:])[np.nonzero(p[n:] * s > 0.8 * a)[0]] % PIT)) for s in (1, -1))
                    out.append((f"팔레트 {ep:g}, 어긋남 {d}, {ph:g}도, 기움 {a:.1f}도", why, 0.0 if why else float(f[-1] - f[-1 - n]), min(rest, abs(PIT - rest))))
    return out


@lru_cache(None)
def drop_angle():
    """이가 떨어질 때 바퀴가 거저 도는 각(가장 큰 것, 뽑기 오차까지)"""
    best = 0.0
    for ew, ep in ((0.0, 0.0), (0.3, 0.3), (0.3, -0.3), (-0.3, 0.3), (-0.3, -0.3)):
        why, f = Mesh2(ew, ep).drive(sway(AMP, 1, 0.4))
        best = max(best, float(np.diff(f).max()) if not why else 99.0)
    return best


# ═════════════════ 힘 ═════════════════
RHO_G, G9 = 1.24e-3, 9.81e-3                          # 플라스틱 1 mm3 의 g, 1 g 의 무게 N
MAKE = {"뒤 바퀴": back_make, "앞 바퀴": front_make, "추 통": cup_make, "팔레트": pallet_print}


@lru_cache(None)
def moment(name, power=0):
    """벽 4겹에 속 15퍼센트일 때의 무게 g(power 0), 축 둘레의 관성 g mm2(power 2)"""
    m, v = MAKE[name](), 0.0
    for z in np.arange(0.25, m.bounding_box()[5], 0.5):
        g = K.D.man_slice(m, float(z))
        for q, w in ((g, 1.0), (g.buffer(-X.WALL), -0.85)):
            if q.is_empty:
                continue
            if not power:
                v += 0.5 * w * q.area
                continue
            for p in getattr(q, "geoms", [q]):
                for r, s in [(p.exterior, 1), *((i, -1) for i in p.interiors)]:
                    x, y = shapely.get_coordinates(r).T
                    c = x[:-1] * y[1:] - x[1:] * y[:-1]
                    v += 0.5 * w * s * abs(float((c * (x[:-1] ** 2 + x[:-1] * x[1:] + x[1:] ** 2 + y[:-1] ** 2 + y[:-1] * y[1:] + y[1:] ** 2)).sum()) / 12)
    return v * RHO_G


def mass(name):
    return moment(name) * G9


def weight():
    return mass("추 통") + COINS * COIN_G * G9


def wrap():
    """실이 기둥을 감는 각(라디안)"""
    p, q = thread_dir()
    return math.acos(float(np.dot((q - p) / np.hypot(*(q - p)), (0.0, -1.0))))


def pull_of(mu):
    """실이 통을 당기는 힘 N(기둥에서 미끄러질 때)"""
    return weight() * math.exp(-mu * wrap())


def drive_ratio(mu, e=0.0):
    """추가 바퀴를 돌리는 돌림힘이 축 마찰의 몇 배인가"""
    p, q = thread_dir()
    d, T = (q - p) / np.hypot(*(q - p)), pull_of(mu)
    J = X.Journal((ZR0, ZR0 + 6.0), (ZF0 + 1.0, ZF0 + KEY_H), (K.TURN_D / 2,) * 2, 8.0, 8.0)
    ld = [((0.0, -mass("뒤 바퀴"), 0.0), (0.0, 0.0, (ZR0 + ZR1) / 2)), ((0.0, -mass("앞 바퀴"), 0.0), (0.0, 0.0, (ZF0 + ZF1) / 2)), ((T * d[0], T * d[1], 0.0), (0.0, 0.0, ZC))]
    return T * (R_S - abs(e)) / (mu * J.drag(ld, abs(e)))


E_TOP = 3500.0                                        # 가장 굳게 본 플라스틱(속까지 꽉 찼을 때) N/mm2


def hit_stiff():
    """이끝과 팔레트가 부딪는 자리의 가장 굳은 값 N/mm: 이, 팔레트의 판, 왼쪽 귀가 차례로 이어진 것(모두 속까지 꽉 찬 보)"""
    g, c = tooth(), 0.0
    for y in np.arange(RR + 0.5, R - RHO, 0.25):
        w = g.intersection(LineString([(-40, -y), (40, -y)])).length
        c += 0.25 * (R - RHO - y) ** 2 / (E_TOP * TW * w ** 3 / 12)
    plate = 3 * E_TOP * (12.0 * WH ** 3 / 12) / (ZG + 1.0 - AX_R) ** 3
    ear = 3 * E_TOP * (34.0 * (EAR[1] - EAR[0]) ** 3 / 12) / (ZC - ZB) ** 3
    return 1.0 / (c + 1.0 / plate + 1.0 / ear)


def strike(part=1.0):
    """이가 떨어져 팔레트 왼쪽 면을 칠 때의 가장 큰 힘 N: 추가 내려간 일(마찰 0.2)에서 바퀴가 가진 몫이 굳기 part 배인 용수철에 다 담길 때"""
    a, T = drop_angle() * DEG, pull_of(0.2)
    J = (moment("뒤 바퀴", 2) + moment("앞 바퀴", 2)) / R_S ** 2
    e = T * R_S * (1 - 1 / drive_ratio(0.2)) * a * J / (J + weight() / G9)      # N mm
    k = hit_stiff() * part
    t = T * R_S / R
    return t + math.sqrt(t * t + 2 * k * e)


TILT = (83.0 / 2, EAR[0], EAR[1])


def swing(way=1):
    """팔레트 묶음이 닿을 수 있는 자리 전체(가로축이 원점, x 가로, y 위, z 앞). way 1: 앞쪽을 올림"""
    P = []
    for x, r in ((EAR[0], NECK), (EAR[1], NECK), (-EAR[0], AX_R), (BLIND - EAR[1], AX_R)):
        P += [((x, r * math.sin(a), r * math.cos(a)), (0.0, -math.sin(a), -math.cos(a)), AX_CL) for a in np.radians(np.arange(0, 360, 22.5))]
    P += [((WING[1], y, z), (-1.0, 0.0, 0.0), EAR[0] - WING[1]) for y in (-NECK, HT) for z in (-WING[2], 8.0)]
    P += [((-XE, y, z), (1.0, 0.0, 0.0), 0.6) for y in (-4.6, 4.6) for z in (-4.6, 4.6)]
    return X.Contacts(P, load=((0.0, -way * 1.0, 0.0), ((KNOB[0] + KNOB[1]) / 2, 0.0, KNOB[2])), turn=(-way, 0.0, 0.0))


def hands(way=1):
    return X.pushes(((KNOB[0] + KNOB[1]) / 2, 0.0, KNOB[2]), (KNOB[1], 0.0, KNOB[2]), (0.0, way, 0.0))


def swing_rows():
    """(잠기는 마찰, 마찰마다의 손 힘): 손잡이 끝에 1 N 짐, 팔레트 묶음의 무게, 이가 왼쪽 면을 누르며 비벼지는 힘까지"""
    lock, need = {}, {}
    m = pallet_make()
    c = np.array(m.bounding_box())
    c = (12.0, 0.0, 3.0)                              # 무게 가운데(손잡이 쪽으로 넉넉히)
    N = pull_of(0.0) * (R_S + 0.5) / R
    for way, nm in ((1, "앞쪽을 올림"), (-1, "앞쪽을 내림")):
        C = swing(way)
        lock[nm], need[nm] = C.lock(hands(way)), {}
        for mu in X.MUS:
            ld = [((0.0, -way * 1.0, 0.0), (KNOB[1], 0.0, KNOB[2])), ((0.0, -mass("팔레트"), 0.0), c), ((N, 0.0, 0.0), (XF, HT, way * (ZG + 2.0))), ((0.0, -way * mu * N, 0.0), (XF, HT, ZG + 2.0))]
            need[nm][mu] = C.need(mu, hands(way), ld)
    return lock, need


# ═════════════════ 끼임 ═════════════════
def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    cup = unary_union([box(-CUP_RO, 0, CUP_RO, CUP_H), Polygon([(-CUP_RI, CUP_H - 5), (CUP_RI, CUP_H - 5), (0.5, CUP_H - 4 + LOOP), (-0.5, CUP_H - 4 + LOOP)])])
    arm = base_plan().intersection(box(-150, 0, -60, 200))
    return {"추 통": ("C", fat(cup), ZC + CUP_RO), "받침판의 팔과 실 기둥": ("fix", fat(arm), Z_L[3] + 0.6), "바닥판": ("fix", box(-120, -40, 120, K.BASE_TOP), 63.0), "덮개": ("fix", fat(outline()), ZH1)}


@lru_cache(None)
def nip():
    x = cup_x()
    top = LUG[1] - LUG_RO - CUP_H - 0.5               # 실을 끝까지 당기면 추 통이 받침판의 팔에 닿음
    paths = [X.Path("되감는 실을 당겨 추를 올렸다 내림", lambda t, e: {"C": (0.0, (x, t)), "손": (0.0, (500.0, t))}, lambda e: K.BASE_TOP + max(e, 0.0) + 0.1, lambda e: top - 2 * max(e, 0.0), "swing", hand=[("손", (0.0, 0.0))], same="실에 매달려 곧게 오르내림")]
    return X.Pinch(nip_bodies, paths, plays={"C": [(0, 5.0, 0), (0, -5.0, 0)]}, no_play={"손": "손 자체(몸이 없음)"})


def side_bodies(e):
    """옆에서 본 손잡이(가로 z', 세로 y', 가로축이 원점)와 뒤판·바닥판. 덮개와 귀는 손잡이에서 옆으로 멀어 이 높이에 없음"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    return {"손잡이": ("L", fat(knob_plan().union(axle_plan(NECK))), KNOB[1]), "뒤판": ("fix", box(-ZC - 6, 3 - YA, -ZC, 120), 115.0), "받침판의 오른쪽 날개": ("fix", fat(box(-ZC, 11 - YA, ARM_Z - ZC, 29 - YA)), 80.0), "바닥판": ("fix", box(-ZC - 33, -YA - 5, 63 - ZC, K.BASE_TOP - YA), 120.0)}


@lru_cache(None)
def side_nip():
    p = [(0, 0.35, 0), (0, -0.35, 0), (0, 0, 0.6), (0, 0, -0.35)]
    return X.Pinch(side_bodies, [X.Path("손잡이를 기울임", lambda t, e: {"L": (t, (0.0, 0.0))}, -AMP_X, AMP_X, "swing", hand=[("L", (KNOB[2], 0.0))], same="멈춤에서 멈춤까지 가로축 둘레로 그냥 돎")], plays={"L": p})


CAGE_H = 0.5


def cage(r=3.75):
    """살창 덮개 안에 손가락이 닿는가: 안 움직이는 것과 팔레트 묶음을 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락 끝(지름 7.5 인 공)의 가운데가 밖에서 이어져 갈 수 있는 자리를 모두 찾음.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴·팔레트의 칸 수, 덮개 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수). 팔레트를 가운데와 두 끝에 세워 저마다"""
    lo, n = np.array([-72.0, 8.0, -1.0]), np.array([288, 344, 132])
    xs, ys, zs = (lo[i] + CAGE_H * (np.arange(n[i]) + 0.5) for i in range(3))
    XX, YY = np.meshgrid(xs, ys, indexing="ij")

    def vox(ms):
        V = np.zeros(n, bool)
        for m in ms:
            b = m.bounding_box()
            for k in np.nonzero((zs > b[2]) & (zs < b[5]))[0]:
                g = K.D.man_slice(m, float(zs[k]))
                if not g.is_empty:
                    V[:, :, k] |= shapely.contains_xy(g, XX, YY)      # 칸의 가운데가 살 속일 때만 막힌 것으로(틈을 좁게 보지 않게)
        return V

    def fat(V, r_):
        q = int(math.ceil(r_ / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        B = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r_ * r_
        sh, ax_ = [int(a + 2 * q + (a % 2)) for a in n], (0, 1, 2)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * np.fft.rfftn(B.astype(np.float32), sh, ax_), sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    S, tot = statics(), np.zeros(3, int)
    still = vox(S.values())
    room = shapely.contains_xy(cavity(), XX, YY)[:, :, None] & (zs < ZH0)
    turning = vox([f(a) for a in (0.0, 7.0, 14.0) for f in (back_asm, front_asm)])
    inner = mf.Manifold.cube((93.0, 400, 99)).translate((-46.5, 0, 0))
    for psi in (-AMP_X, 0.0, AMP_X):
        pal = pallet_asm(psi)
        free = ~fat(still | vox([pal - inner]), r)
        at = np.zeros(n, bool)
        at[0], at[-1], at[:, -1], at[:, :, -1] = True, True, True, True
        at &= free
        was = -1
        while at.sum() != was:
            was = at.sum()
            for i in range(3):
                for d in (1, -1):
                    P, Q = np.moveaxis(at, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                    for k in range(1, len(P)):
                        P[k] |= P[k - 1] & Q[k]
        mv = turning | vox([pal ^ inner])
        tot += np.array([(mv & fat(at, 5.0)).sum(), (at & room).sum(), at.sum()])
    return tuple(int(v) for v in tot)


def cage_all(grow=0.3, r=3.75, h=0.25):
    """덮개의 모든 트임(살창, 실이 나오는 홈, 가로축이 나오는 귀 둘레, 덮개와 받침판 사이)을 실제로 넓힌 입체에 지름 7.5 공을 넣어 봄: 덮개·받침판·가로축의 높이마다의 단면을 벽마다 grow 씩 깎고,
    공의 가운데가 못 가는 자리를 높이마다 정확한 윤곽(단면을 공의 그 높이 반지름만큼 키운 것의 합)으로 구해 h mm 칸의 가운데로 판정. 밖에서 이어진 칸을 모두 찾음.
    돌려줌 (밖에서 갈 수 있는 칸, 그 가운데 덮개 속, 바퀴(한 바퀴 휩쓴 원판)나 덮개 속 팔레트에 닿는 칸, 앞판 속으로 가장 깊이 간 mm)"""
    x0, x1, y0, y1, z0, z1 = -78.0, 78.0, 8.0, 182.0, -4.0, ZH1 + 5.0
    xs, ys, zs = (np.arange(a + h / 2, b, h) for a, b in ((x0, x1), (y0, y1), (z0, z1)))
    XX, YY = np.meshgrid(xs, ys, indexing="ij")
    S, view = statics(), box(x0 - 5, y0 - 5, x1 + 5, y1 + 5)
    slim = [S["덮개"], S["받침판"]]
    full = [m for k, m in S.items() if k not in ("덮개", "받침판", "바닥판")]
    pals = [pallet_asm(a) for a in (-AMP_X, 0.0, AMP_X)]
    inner = box(-EAR[0], 0, EAR[0], 200)              # 두 귀의 안쪽 면 사이(귀 구멍 속의 가로축은 구멍이 감쌈)

    @lru_cache(None)
    def cut(i):
        z = i * h + h / 2 + z0
        g = [K.D.man_slice(m, float(z)) for m in slim]
        pa = [K.D.man_slice(p, float(z)) for p in pals]
        still = unary_union([*(q.buffer(-grow) for q in g), *(K.D.man_slice(m, float(z)) for m in full), shapely.intersection_all(pa).buffer(-grow)]).intersection(view).simplify(0.004)
        mv = [q.buffer(grow).intersection(inner) for q in pa] + ([circ(R + grow, W)] if ZR0 - grow < z < ZR1 + grow or ZF0 - grow < z < ZF1 + grow else [circ(R_FL, W)] if ZR0 < z < ZF1 + 3 else [])
        return still, unary_union(mv)
    n, k = len(zs), int(math.ceil(r / h))
    free, near = np.zeros((len(xs), len(ys), n), bool), np.zeros((len(xs), len(ys), n), bool)
    for c in range(n):
        for w, V in ((0, free), (1, near)):
            groups = {}
            for i in range(max(0, c - k), min(n, c + k + 1)):
                q = r * r - ((abs(i - c) - 0.5) * h if i != c else 0.0) ** 2
                if q > 0 and not cut(i)[w].is_empty:
                    g = cut(i)[w]
                    groups.setdefault(g.wkb, [g, 0.0])
                    groups[g.wkb][1] = max(groups[g.wkb][1], math.sqrt(q))
            u = unary_union([g.buffer(q, 12) for g, q in groups.values()]) if groups else Polygon()
            shapely.prepare(u)
            V[:, :, c] = shapely.contains_xy(u, XX, YY)
    free = ~free
    at, was = np.zeros(free.shape, bool), -1
    at[0], at[-1], at[:, -1], at[:, :, -1] = free[0], free[-1], free[:, -1], free[:, :, -1]
    while at.sum() != was:
        was = at.sum()
        for i in range(3):
            for d in (1, -1):
                P, Q = np.moveaxis(at, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                for t in range(1, len(P)):
                    P[t] |= P[t - 1] & Q[t]
    room = shapely.contains_xy(cavity(), XX, YY)[:, :, None] & (zs < ZH0) & (zs > ZB)
    face = shapely.contains_xy(outline().buffer(-3.0), XX, YY)[:, :, None]
    deep = zs[np.nonzero((at & face).any((0, 1)))[0].min()]
    hits = np.argwhere(at & near)
    return int(at.sum()), int((at & room).sum()), len(hits), float(ZH1 - deep), [(round(float(xs[a]), 1), round(float(ys[b]), 1), round(float(zs[c]), 1)) for a, b, c in hits[:: max(1, len(hits) // 8)]]


def openings():
    """덮개의 트인 데를 입체에서 바로 잼: (앞판을 0.5 mm 마다 자른 단면의 구멍들에서 가장 큰 내접원 지름을 가장 좁은 단면에서, 옆벽에서 실이 나오는 홈의 폭)"""
    m, best = hood_asm(), 99.0
    for z in np.arange(ZH0 + 0.05, ZH1, 0.5):
        g = outline().difference(K.D.man_slice(m, float(z)).buffer(0.001))
        best = min(best, max(2 * shapely.maximum_inscribed_circle(q.simplify(0.002), 0.005).length + 0.02 for q in getattr(g, "geoms", [g]) if q.area > 0.5))
    side, base = 0.0, base_asm()
    for z in np.arange(ZB + 0.25, ZH0, 0.5):
        g = unary_union([K.D.man_slice(q, float(v)) for q in (m, base) for v in (z, z + 0.5)]).union(unary_union([box(EAR[0], YA - NECK - AX_CL - 0.01, EAR[1] + 1, YA + NECK + AX_CL + 0.01), *(circ(K.FIT_D / 2 + 0.01, c) for c in HOLES)]))      # 오른쪽 귀의 구멍은 가로축이 채움
        ring = Polygon(outline().buffer(-1.5).exterior).exterior
        c = ring.difference(g)
        side = max([side, *(q.length for q in getattr(c, "geoms", [c]))])
    return best, side


# ═════════════════ 부러지지 않는가 ═════════════════
H50 = X.HOLD
JAM = H50 * KNOB[2] / ZG                              # 바퀴를 붙든 채 손잡이를 밀면 팔레트 윗면이 이끝을 받아 올리는 힘(가로축에서 가장 가까운 자리가 가장 셈)
TOOTH = H50 * (R_S + 0.5) / R                         # 되감는 실이나 추를 50 N 으로 당길 때 이 하나가 옆으로 받는 힘
STOP = H50 * KNOB[2] / (WING[2] - 1.5)                # 멈춤 날개 끝이 받는 힘
EAR_F = H50 * (KNOB[1] + EAR[0] + 3.5) / (2 * EAR[0] + 7.0)      # 손잡이 끝을 밀 때 오른쪽 귀가 받는 힘(귀의 가운데에서 버팀)


TOOTH_W = 6.0                                         # 이뿌리 위 가장 센 자리(반지름 47)의 이의 폭


def vm(g, M, T=0.0):
    """단면 g(벽만)의 굽힘 M 과 비틀림 T 를 합친 응력"""
    a = g.buffer(-X.SKIN / 2).area
    return math.hypot(M / X.zmod_worst(X.shell(g)), math.sqrt(3) * T / (2 * a * X.SKIN))


def fe_tooth(k):
    """바퀴의 이 하나(평면): 0 팔레트 윗면이 이끝을 가운데 쪽으로 받아 올릴 때, 1 실이 당겨 팔레트 왼쪽 면에 눌릴 때(옆으로)"""
    g = wheel_plan().intersection(Polygon([(0, 0), *(pol(120.0, t) for t in np.linspace(-141, -39, 21))])).difference(circ(24.5))
    ends = [(LineString([pol(22.0, t), pol(48.0, t)]).buffer(1.5), 1, 1) for t in (-139, -41)]
    return X.plane_fe(big(g), [("edge", (0.0, -R), (0.0, JAM) if k == 0 else (-TOOTH, 0.0), 0.8 * RHO)], ends, TW, near=2.0, cells=1000)


def head_wide(x, y):
    """팔레트의 높이마다의 두께"""
    y = np.asarray(y, float)
    return np.where(y > HT - SL, np.maximum(XF + SW - (XF) - (y - HT + SL) * SW / SL + (WT - SW) + (HT - y) * (WH - WT) / HB, 0.9), np.minimum(WT + (HT - y) * (WH - WT) / HB, WH))


def fe_head():
    """옆에서 본 반원 판: 앞쪽 윗면이 이끝을 받아 올리며 눌릴 때(가로축을 붙듦)"""
    return X.plane_fe(X.fillet(disc_plan(), 1.0), [("edge", (ZG + 0.8, HT), (0.0, -JAM), 1.2)], [(circ(AX_R - 1.0), 1, 1)], head_wide, near=1.5, cells=1500)


def fe_side(F=100.0):
    """팔레트를 이가 옆으로 누를 때(공통 판 셈). 이는 비탈 아래 왼쪽 면(높이 HT - SL 아래)에 닿음. 가로축 둘레를 붙듦. 위로 갈수록 얇아지는 두께를 열 층으로 나눠 층의 가운데 두께로 셈. F 는 100 N 으로 풀어 비로 씀"""
    p, y0 = disc_plan(), HT - SL
    ed = [*np.linspace(HT - HB, y0, 7)[:-1], *np.linspace(y0, HT, 5)]
    t = [(None, WH)]
    for grow in (0.0, 1.0, 3.0, 5.0):                 # 가로축 둘레를 45도로 메운 살은 층마다 두께에 더함
        for a, b in zip(ed[:-1], ed[1:]):
            q = p.intersection(box(-99, a, 99, b if grow else 99))
            q = q.intersection(circ(HUB - (grow + 1) / 2)) if grow else q
            if q.area > 0.1:
                t.append((q, float(head_wide(0, (a + b) / 2)) + grow))
    hub = LineString(shapely.get_coordinates(circ(AX_R + 1.0, n=64).intersection(box(-99, -99, 99, HT - 0.3)).exterior))
    r = XP.plate_fe(p, [], t, [("고정", hub)], [((HZ - 1.6, y0 - 1.0), F, 2.0)])
    a = r["solid"]                                    # 판의 두 면이 벽 4겹이고 가운데 틈까지 있어 속이 찼음. 틈 위의 두께 3.2~5 mm 인 데의 속만큼 더함
    more = max(1 / XP.bend_fac(v, skin=1.6) for v in np.arange(WT, WH - 0.4, 0.1))
    s, ok = (a[-1] + max(a[-1] - a[-2], 0.0)) * more, abs(a[-1] - a[-2]) <= 0.05 * a[-1]
    return {**r, "s": s, "conv": ok, "each": None, "raw": a}


def ear_wide(x, y):
    """귀의 높이마다의 두께(바퀴가 도는 데를 비워 위쪽이 얇아짐). 가로축이 원점"""
    d = np.maximum(W[1] - YA - np.asarray(y, float), 0.0)
    return np.clip(EAR[1] - np.sqrt(np.maximum((CAV_R - 0.3) ** 2 - d ** 2, 0.0)), 1.0, EAR[1] - EAR[0])


def fe_ear(k):
    """옆에서 본 귀(층 사이 힘): 0 가로축이 위로, 1 아래로(이끝에 막힌 힘의 반까지) 밀 때"""
    r = NECK + AX_CL                                  # 구멍이 큰 오른쪽 귀
    g = box(ZB - 5.0 - ZC, -EAR_LO, ZE - ZC, EAR_HI).difference(bore_side(r))
    f = EAR_F if k == 0 else EAR_F + JAM / 2
    s = 1 if k == 0 else -1
    if k == 2:                                        # 위로 밀 때 실제로 닿는 데: 가로축의 평평한 윗면 뒤쪽 모서리가 홈의 안쪽 벽을 비스듬히 누름(앞쪽 모서리는 덮개의 혀가 받음)
        g = box(ZB - 5.0 - ZC, -EAR_LO, ZE - ZC, EAR_HI).difference(neck_bore())
        a = math.radians(180.0 - math.degrees(math.asin(HT / NECK)))
        n = EAR_F / 2 / math.sin(a)
        return X.plane_fe(g, [("edge", (r * math.cos(a), r * math.sin(a)), (n * math.cos(a), n * math.sin(a)), 1.5)], [(box(-60, -60, ZB - ZC, 60), 1, 1)], ear_wide, lim=X.LIM_X, near=1.0, cells=900)
    return X.plane_fe(g, [("edge", (1.0, s * r), (0.0, s * f), 2.0)], [(box(-60, -60, ZB - ZC, 60), 1, 1)], ear_wide, lim=X.LIM_X, near=1.0, cells=900)


def fe_arm():
    """받침판의 팔: 실 기둥의 바깥 끝을 앞으로 50 N 당길 때(공통 판 셈). 왼쪽 받침 꼬치와 먼 오른쪽만 붙듦(실 기둥 꼬치와 덮개가 돕는 몫은 안 셈)"""
    g = base_plan().intersection(box(-200, 0, -5, 200))
    pegs = [("받침", Point(*c)) for c in (*HOLES, *TABS) if c[0] < -5]
    t = [(None, ZB), (rib_arm(), ARM_Z), (circ(LUG_RO - 0.05, LUG, 64), 3 * ZB)]
    return XP.plate_fe(g, [], t, [*pegs, ("받침", LineString([(-6, 16), (-6, 170)]))], [((LUG[0] - LUG_RO + 1.0, LUG[1]), H50, 2.0)])


def face_args():
    """앞판의 윤곽, 창들, 두께, 받침(벽과 한 몸인 자리: 벽 안쪽 선을 앞뒤로만 붙듦)"""
    wall = LineString(cavity().exterior.coords).intersection(outline().buffer(-0.2))
    return outline(), [*slits(), *(circ(K.FIT_D / 2, c, 48) for c in (W, *HOLES))], ZH1 - ZH0, [("받침", q) for q in getattr(wall, "geoms", [wall]) if q.length > 1]


def face_poke():
    """살창을 손끝으로 50 N 누를 때"""
    return XP.worst_poke(*face_args(), zone=cavity().buffer(-1.0))


def axle_inner():
    """두 귀 사이의 가로축: 손잡이 끝을 50 N 으로 밀면 바깥으로 나온 팔의 굽힘이 왼쪽 귀까지 곧게 줄며 이어지고, 이끝에 막히면 그 힘의 굽힘이 더해짐. 받치는 데는 왼쪽 귀의 바깥쪽 끝과 오른쪽 귀의 바깥 끝(가장 먼 데)"""
    a, b, best = BLIND - EAR[1], EAR[1], 0.0
    arm = H50 * (KNOB[1] - b)
    for t in (XF, XF + WH):
        for x in np.arange(a + 1.0, b, 0.5):
            k = int(x > t)
            off, line = max(XF - x, x - XF - WH, 0.0), np.array(hub_line(k)).T      # 팔레트 판에서 벗어난 거리, 그 쪽의 옆모습
            g = axle_plan(float(np.interp(off, *line)))
            g = g.difference(cuts_plan()) if x > CUT_X[2] or CUT_X[0] < x < CUT_X[1] else g
            kt = X.shoulder_kt(2 * HUB, 2 * line[1][-1], FOOT[k][1]) if line[0][1] - 1.0 < off < line[0][-1] + 1.0 else 1.0      # 둥글린 발치의 응력 모임(직각 단차로 친 큰 쪽)
            M = arm * (x - a) / (b - a) + JAM * ((b - t) * (x - a) if x < t else (t - a) * (b - x)) / (b - a)
            best = max(best, vm(g, M * kt, H50 * KNOB[2] if x > XF else 0.0))
    return best


def stress_rows():
    H, d = H50, K.SKEWER_D
    out = []
    out.append(("가로축(손잡이 끝을 밀 때, 오른쪽 귀의 바깥 끝. 굽힘과 비틀림)", vm(axle_plan(NECK).difference(cuts_plan()), H * (KNOB[1] - EAR[1]), H * KNOB[2]), X.LIM_P))
    out.append(("가로축의 두 귀 사이(이끝에 막힌 채 손잡이 끝을 밀 때 굽힘 둘을 더하고 비틀림까지, 1 mm 마다 가장 센 데)", axle_inner(), X.LIM_P))
    out.append(("손잡이의 살", 1.5 * H * (KNOB[2] - AX_R) / X.slab(12.0, KNOB[1] - KNOB[0]), X.LIM_P))
    out.append(("멈춤 날개", 1.5 * STOP * (WING[2] - 1.5 - NECK) / X.slab(WING[1] - WING[0], NECK + HT - 2.0), X.LIM_P))
    out.append(("이 하나가 앞뒤로 휨(팔레트 모서리가 이 두께의 끝을 밀 때)", JAM * TW / 2 / X.slab(TOOTH_W, TW), X.LIM_P))
    a, b = ZF0 + 1.0, ZR0 + 6.0
    L = ZH0 - ZB
    out.append(("바퀴 꼬치(앞 바퀴의 이가 막힌 채 밀 때)", JAM * (ZH0 - a) * (a - ZB) / L / X.wmod(d), X.LIM_SK))
    out.append(("바퀴 꼬치(뒤 바퀴의 이가 막힌 채 밀 때)", JAM * (ZH0 - b) * (b - ZB) / L / X.wmod(d), X.LIM_SK))
    out.append(("바퀴 꼬치(실을 당길 때)", max(H * (ZC - b) / (a - b) * (ZH0 - a) * (a - ZB), H * (a - ZC) / (a - b) * (ZH0 - b) * (b - ZB)) * 1.3 / L / X.wmod(d), X.LIM_SK))
    out.append(("두 바퀴를 묶는 돌기", vm(key_plan().difference(circ(K.TURN_D / 2)), JAM * TW / 2 + TOOTH * TW, H * (R_S + 0.5)), X.LIM_X))
    f = 2 * H * math.sin(wrap() / 2)
    out.append(("실 기둥의 뿌리", X.post_stress(f * (ZC - ARM_Z), LUG_RO, K.FIT_D / 2), X.LIM_X))
    out.append(("실 기둥의 홈", X.post_stress(f * (ZC - Z_L[0]), LUG_R, K.FIT_D / 2), X.LIM_X))
    out.append(("덮개의 혀와 앞판(손잡이를 앞으로 당길 때, 꼬치 사이의 두꺼운 살)", 1.5 * EAR_F * 70.0 / 4 / X.slab(EAR[1] - EAR[0], ZH1 - ZE - 0.3), X.LIM_P))
    out.append(("덮개의 살창 살(옆으로 밀 때)", H * max(CELL, *(b - a for _, a, b in TALL)) / 8 / ((ZH1 - ZH0) * BAR ** 2 / 6), X.LIM_P))
    out.append(("추 통의 실 구멍 위 살", 1.5 * (H / 2) / (2 * (CUP_RO - CUP_RI) * (4.0 - 1.3 * math.sqrt(2))), X.LIM_X))
    return out


def pull():
    """받침 꼬치가 뽑히는 힘"""
    lev = [(x, YA + y, z) for x in KNOB[:2] for y, z in ((0.0, ZK), (6.0, ZK), (-12.0, ZC + 6.0))]
    return X.anchor_pull(base_plan(), [*HOLES, *TABS, LUG], {"손잡이 끝": lev, "덮개의 가장자리": [(x, y, ZH1) for x, y in ((-46.5, 14.0), (46.5, 14.0), (-63.0, 110.0), (63.0, 110.0), (0.0, 173.0))], "실 기둥": [(LUG[0] - LUG_RO, LUG[1], Z_L[3])]})


# ═════════════════ 입체로 보는 것 ═════════════════
def finger():
    S = {k: m for k, m in statics().items() if k in ("뒤판", "바닥판", "받침판", "덮개")}
    best = (40.0, "")
    for a in (-AMP_X, 0.0, AMP_X):
        g = affinity.rotate(knob_plan(), a, origin=(0, 0)).intersection(box(5, -99, 99, 99)).bounds      # 손잡이 앞쪽의 위아래
        ring = box(KNOB[0], YA + g[1], KNOB[1], YA + g[3]).buffer(X.FING_D / 2, 8).exterior
        for t in np.linspace(0, 1, 25)[:-1]:
            q = ring.interpolate(float(t), normalized=True)
            f = X.cyl(X.FING_D / 2, ZC + g[2] - X.FING_L, ZC + g[2], q.x, q.y)
            best = min([best, *((X.gap_of(f, o, 40.0), k) for k, o in S.items())])
    return best


def over():
    S = {k: m for k, m in statics().items() if k != "바닥판"}
    a = X.overlap(S, movers, [i / 24 for i in range(25)] + [N_TOOTH / 2, N_TOOTH - 0.2])
    b = X.overlap({"바닥판": statics()["바닥판"]}, lambda s: {**movers(s), "받침판": S["받침판"], "덮개": S["덮개"]}, [0.0, 0.25, 0.5, 0.75, N_TOOTH])
    return a, b


def limits():
    """(날개가 멈춤 턱에 닿는 각, 0.4도 더 갔을 때 막힌 부피) 두 쪽"""
    out = []
    for s in (1, -1):
        t = next((float(a) for a in np.arange(AMP - 1.5, AMP_X, 0.05) if X.hit(pallet_asm(s * a), statics()["덮개"]) > 1e-2), 99.0)
        out.append((t, X.hit(pallet_asm(s * (t + 0.4)), statics()["덮개"])))
    return out


def level():
    """팔레트를 곧게 세우고 조립할 때의 (팔레트 각, 바퀴 각)"""
    p, f, _ = beat()
    i = int(np.argmin(np.abs(p)))
    return 0.0, float(f[i]) - 0.1


def level_asm():
    psi, phi = level()
    return {"뒤 바퀴": back_asm(phi), "앞 바퀴": front_asm(phi), "팔레트": pallet_asm(psi)}


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S, M = statics(), level_asm()
    f, P = X.first_stop, M["팔레트"]
    two = [S["받침판"], S["덮개"]]
    return {"앞 바퀴를 앞으로": f(M["앞 바퀴"], [S["덮개"]]), "뒤 바퀴를 뒤로": f(M["뒤 바퀴"], [S["받침판"]], (0, 0, -1)), "팔레트를 앞으로": f(P, two), "팔레트를 뒤로": f(P, two, (0, 0, -1)), "팔레트를 위로": f(P, two, (0, 1, 0)), "팔레트를 아래로": f(P, two, (0, -1, 0)),
            "손잡이를 오른쪽으로": f(P, two, (1, 0, 0)), "손잡이를 왼쪽으로": f(P, two, (-1, 0, 0)), "덮개를 위로": f(S["덮개"], [S[f"꼬치 {h}"] for h in H_B], (0, 1, 0))}


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    S, M = statics(), level_asm()
    phi = level()[1]
    turn = lambda a: X.hit(front_make().rotate((0, 0, phi + a)).translate((*W, ZF0)), M["뒤 바퀴"])      # noqa: E731
    flip = front_make().rotate((0, 180, 0)).translate((0, 0, TW))
    fl = min(X.hit(flip.rotate((0, 0, a)).translate((*W, ZF0)), M["뒤 바퀴"]) for a in range(0, 360, 15))
    hood = S["덮개"].translate((0, -95, 0)).rotate((0, 0, 180)).translate((0, 95, 0))
    pal = pallet_make().rotate((0, 180, 0)).translate((W[0], YA, ZC))
    up = pallet_make().rotate((180, 0, 0)).translate((W[0], YA, ZC))
    turn2 = back_make().rotate((180, 0, 0)).translate((*W, ZB + TW + ZF0 - ZR0))      # 앞 바퀴를 뒤에 놓고 뒤 바퀴를 뒤집어 그 앞에 끼움
    return {"두 바퀴를 앞뒤로 바꿔": X.hit(turn2, S["덮개"]), "앞 바퀴를 90도씩 돌려": min(turn(a) for a in (90, 180, 270)), "앞 바퀴를 뒤집어": fl, "팔레트를 좌우로 바꿔": X.hit(pal, S["받침판"]), "팔레트를 거꾸로 세워": min(X.hit(up.translate((0, -YA, -ZC)).rotate((a, 0, 0)).translate((0, YA, ZC)), w) + X.hit(up.translate((0, -YA, -ZC)).rotate((a, 0, 0)).translate((0, YA, ZC)), S["받침판"] + S["덮개"]) for w in [back_asm(phi)] for a in range(-40, 41, 8)),
            "덮개를 위아래로 뒤집어": sum(X.hit(hood, S[k]) for k in S if k.startswith("꼬치"))}


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S, M = statics(), level_asm()
    z = (0, 0, 1)
    todo = [("받침판", S["받침판"], z, 40.0)] + [(f"꼬치 {h}", S[f"꼬치 {h}"], z, 60.0) for h in H_B] + [(f"날개 꼬치 {h}", S[f"날개 꼬치 {h}"], z, 20.0) for h in H_T] + [("실 기둥 꼬치", S["실 기둥 꼬치"], z, 40.0), ("바퀴 꼬치", S["바퀴 꼬치"], z, 60.0)]
    todo += [("뒤 바퀴", M["뒤 바퀴"], z, 60.0), ("팔레트", M["팔레트"], z, 50.0), ("앞 바퀴", M["앞 바퀴"], z, 40.0), ("덮개", S["덮개"], z, 60.0), ("추 통", cup_asm(CUP_Y), z, 50.0)]
    return X.assembly([S["뒤판"]], todo)


def seen(front_eye=False):
    """원본에서 보이는 것이 살창 사이로 보이는 몫. 팔레트에 걸린 이는 앞 바퀴와 뒤 바퀴를 같은 식으로 보고, 걸리지 않은 뒤 바퀴의 이는 참고로만 보고, 이는 이끝 쪽 앞면에, 팔레트는 이가 걸리는 왼쪽 면 전체에 점을 둠"""
    def tips(front):
        z, o = (ZF1 if front else ZR1) + 0.05, 0.0 if front else HALF

        def f(s):
            a = [-90 + o + state(s)[1] + PIT * j for j in range(NT)]
            return [np.array([*pol(r, b - (1.5 if r > 52 else 5.0), W), z]) for b in a if front or front_eye or math.cos(b * DEG) < 0 for r in (46.0, 49.0, 52.0, 55.0)]
        return f

    def bite(front):
        """팔레트에 걸린 앞(뒤) 바퀴의 이(걸려 있는 동안만). 두 바퀴를 같은 식으로 봄"""
        def f(s):
            phi = state(s)[1] + (0.0 if front else HALF)
            if not beat()[2][int(round((s % 1.0) * (len(beat()[0]) - 1)))][0 if front else 1]:
                return []
            a = min((-90 + phi + PIT * j for j in range(-3, NT + 3)), key=lambda v: abs(v - (-96.5)))
            return [np.array([*pol(r, a - (0.5 if r > 53 else 3.0), W), (ZF1 if front else ZR1) + 0.05]) for r in np.arange(46.0, R - 0.3, 1.0)]
        return f

    def spin(P, s):
        c, n = math.cos(state(s)[0] * DEG), math.sin(state(s)[0] * DEG)
        return [np.array([x, YA + y * c + z * n, ZC + z * c - y * n]) for x, y, z in P]

    def face(s):
        """이가 걸리는 팔레트의 왼쪽 면(반원 판의 왼쪽 면과 한 평면)"""
        return spin([(XF - 0.05, float(y), float(z)) for y in np.arange(HT - SL - 0.3, 0.5 - HD, -2.0) for z in np.arange(-18.0, 18.1, 3.0) if abs(z) < HZ and y > 0 or (HUB + 0.2 < math.hypot(y, z) and disc_plan().buffer(-0.5).contains(Point(z, y)))], s)

    def mark(s):
        P = [np.array([needle()[1][0] - 0.8, NEED_Y + d, ZH1 + 0.05]) for d in (-3.0, 0.0, 3.0)]
        for j in range(MARKS):
            P += [np.array([*pol(r, 90 + state(s)[1] + 90 * j + d, W), ZF1 - 0.95]) for r in (37.8, 38.6, 39.4) for d in (-1.2, 1.2)]
        return P

    def knob(s):
        return spin([(x, y, z) for x in (KNOB[0] + 1.0, (KNOB[0] + KNOB[1]) / 2, KNOB[1] - 1.0) for a in (10, -10, -30) for z, y in (pol(KNOB[2] + 0.05, a),)], s)
    al = lambda s: [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    if front_eye:
        return X.seen({"뒤 바퀴의 이": tips(False), "앞 바퀴의 이": tips(True)}, al, [0.0, 0.25, 0.5, 0.75], (0.0, W[1], ZC + 330.0))
    items = {"앞 바퀴의 이": tips(True), "뒤 바퀴의 이(왼쪽 반)": tips(False), "팔레트에 걸린 앞 바퀴의 이": bite(True), "팔레트에 걸린 뒤 바퀴의 이": bite(False), "팔레트의 왼쪽 면": face, "앞 바퀴의 표시와 바늘": mark, "손잡이": knob}
    return X.seen(items, al, [i / 12 for i in range(12)], EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="300-base.stl", label="받침판(두 귀와 실이 넘어가는 둥근 기둥이 한 몸)", count=1, make=lambda: clean(flat_make(base_asm())), pose="넓은 면을 바닥에 놓고 귀와 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="300-hood.stl", label="살창 덮개", count=1, make=hood_make, pose="살창이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="300-back.stl", label="뒤 바퀴(실이 감기는 통과 한 몸)", count=1, make=back_make, pose="이가 있는 넓은 면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="300-front.stl", label="앞 바퀴", count=1, make=front_make, pose="넓은 면을 바닥에 놓고 홈 네 개가 위를 보게 뽑아요(서포트 없이)"),
    dict(file="300-pallet.stl", label="팔레트(가로축과 손잡이가 한 몸)", count=1, make=pallet_print, pose="길고 평평한 면을 바닥에 놓고 반원 판이 위로 서게 뽑아요(서포트 없이). 속의 가는 틈은 튼튼하게 하려고 일부러 낸 것이에요"),
    dict(file="300-cup.stl", label="추 통", count=1, make=cup_make, pose="막힌 쪽을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(받침판과 덮개를 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_W, count=1, use="바퀴 꼬치(두 바퀴가 이 둘레로 돌아요)", at=[K.name_of(*W)]),
    dict(len=SK_G, count=1, use="실 기둥 꼬치(둥근 기둥을 뒤판에 붙들어요)", at=[H_L]),
    dict(len=SK_T, count=len(H_T), use="날개 꼬치(받침판의 팔과 두 날개를 뒤판에 붙들어요)", at=list(H_T)),
]
RINGS = {2: 0, 4: 0}
STR1, STR2 = 40, 40                                   # 추의 실, 되감는 실의 길이 cm(매듭 몫까지 넉넉히)
BUY = [("면실(굵기 1 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{STR1} cm 2줄"), ("추: 100원 동전", f"{COINS}개")]


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
H1, H2 = list(H_B[:5]), list(H_B[5:])
H_W = K.name_of(*W)

GUIDE = dict(
    principle="똑같은 바퀴 두 개가 한 축에 앞뒤로 붙어 있어요. 뒤 바퀴의 이는 앞 바퀴의 이와 이 사이에 오도록 반 칸 돌려져 있어요. 추는 두 바퀴를 한쪽으로 계속 돌리려고 해요. "
              "바퀴 아래에는 팔레트가 있어요. 팔레트는 이를 막았다가 놓아주는 조각이에요. 팔레트의 앞쪽이 올라가면 앞 바퀴의 이가 팔레트 왼쪽 면에 걸려요. 뒤쪽이 올라가면 앞 바퀴의 이는 풀리고 뒤 바퀴의 이가 걸려요. "
              "두 바퀴가 반 칸 어긋나 있어서, 한 번 바뀔 때마다 바퀴는 반 칸만 돌아요. 그래서 팔레트가 한 번 갔다 오면 바퀴는 꼭 이 하나만큼 돌아요. 이렇게 조금씩 놓아주는 장치를 탈진기라고 해요.",
    steps=[
        f"꼬치를 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {STR1} cm로 2줄 잘라요.",
        f"받침판을 뒤판 앞면에 대요. 둥근 기둥이 왼쪽에 오게 해요. {SK_B} mm 꼬치 {len(H1)}개를 받침판 구멍을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"{SK_B} mm 꼬치 {len(H2)}개를 {', '.join(H2)} 구멍에 똑같이 꽂아요. 둥근 기둥에는 {SK_G} mm 꼬치 1개를 {H_L} 구멍까지 꽂아요. 받침판의 팔과 두 날개에는 {SK_T} mm 꼬치 {len(H_T)}개를 {', '.join(H_T)} 구멍까지 꽂아요. 마지막으로 가운데에는 {SK_W} mm 꼬치 1개를 {H_W} 구멍에 꽂아요.",
        "뒤 바퀴의 통에는 작은 홈이 두 개 있어요. 실 끝에 매듭을 짓고 홈마다 실을 하나씩 끼워요. 한 실은 추의 실이에요. 추의 실 끝을 잡고 앞에서 볼 때 시곗바늘이 도는 반대쪽으로 통에 한 바퀴 감아요. 다른 실은 되감는 실이라 감지 않아요. 통이 앞을 보게 뒤 바퀴를 가운데 꼬치에 끼워요.",
        "추의 실은 통의 위쪽에서 나와 왼쪽 둥근 기둥에 걸치고, 되감는 실은 오른쪽 위로 빼요. 팔레트의 가로축을 두 귀의 홈에 앞에서 밀어 넣어요. 가로축의 평평한 면이 위로, 손잡이가 오른쪽에서 앞을 보게 해요. 거꾸로 들면 홈 속의 턱에 걸려 안 들어가요. 뒤 바퀴의 이에 걸리면 바퀴를 조금 돌려요.",
        "앞 바퀴를 가운데 꼬치에 끼우고, 가운데 구멍을 통 앞의 돌기에 맞춰 끝까지 밀어요. 돌기는 한쪽 모서리가 튀어나와 있어서 한 방향으로만 들어가요. 앞에서 보아 뒤 바퀴의 이가 앞 바퀴의 이 사이에 보이면 잘된 거예요.",
        "손잡이를 앞으로 곧게 두고, 덮개의 구멍을 꼬치들에 맞춰 끝까지 밀어 끼워요. 두 실이 덮개 양옆의 홈으로 나오게 해요. 덮개가 받침판에 딱 붙고 손잡이가 위아래로 가볍게 움직이면 잘된 거예요.",
        f"추 통에 100원 동전 {COINS}개를 넣어요. 추의 실을 둥근 기둥 왼쪽으로 내리고, 추 통의 두 구멍에 꿰어 묶어요. 추 통의 바닥이 바닥판에서 {FALL:.0f} mm쯤 위에 오게 해요. 되감는 실 끝에는 큰 매듭을 지어요.",
        f"손잡이를 잡고 위아래로 천천히 끝까지 움직여요. 한 번 갔다 올 때마다 바퀴가 이 하나만큼 돌고 추가 {DROP1:.0f} mm쯤 내려가요. 덮개 왼쪽의 세모가 바늘이에요. 앞 바퀴의 홈은 이 네 개마다 하나씩 있어요. 네 번 갔다 오면 다음 홈이 바늘 앞에 와요. 추가 바닥에 닿으면 손잡이를 계속 움직이면서 오른쪽 실을 살살 당겨 다시 감아요. 손잡이를 세게 치지 않아요. 살창에는 손가락이나 다른 것을 넣지 않아요.",
    ],
    ask=["바퀴의 이는 16개예요. 손잡이가 몇 번 갔다 와야 바퀴가 한 바퀴 돌까요?",
         "손잡이를 올리기만 했을 때 바퀴는 얼마나 도나요? 두 바퀴의 이가 어긋나 있지 않고 나란하다면 어떻게 될까요?"],
    simplify=[
        "이 장치는 스스로 가지 않아요. 손으로 손잡이를 움직여요. 진짜 시계에서는 이가 팔레트를 밀어 주는 힘으로 진자가 계속 흔들려요. 뽑은 플라스틱은 거칠어서, 미는 힘보다 비벼지며 잃는 힘이 더 커요.",
        "모델(책의 기계를 본뜬 3D 설계)에는 가로축 끝에 긴 진자가 달려 있어요. 여기서는 그 자리에 짧은 손잡이를 달았어요. 짧아야 이에 큰 힘이 걸리지 않아요.",
        "모델에는 바퀴 뒤에 태엽통이 있어요. 여기서는 동전을 넣은 추와 실로 바퀴를 돌려요. 오른쪽 실은 다시 감을 때 써요.",
        f"바퀴의 이 {NT}개와 반 칸 어긋난 것은 모델과 같아요. 이끝과 이 사이는 둥글게 했어요. 팔레트의 오른쪽은 비스듬히 깎았어요. 부러지지 않고, 뽑을 때 크기가 조금 달라져도 걸리지 않게 하려는 거예요.",
        "바퀴와 팔레트 앞에 살창 덮개를 씌웠어요. 이와 팔레트 사이에 손가락이 끼이지 않게 하려는 거예요. 왼쪽 위에서 비스듬히 들여다보면 가장 잘 보여요. 왼쪽 세로 구멍에는 팔레트에 걸린 뒤 바퀴의 이가 보이고, 그 오른쪽 조금 아래의 세로 구멍에는 앞 바퀴의 이가 보여요. 다른 데의 뒤 바퀴 이는 앞 바퀴에 많이 가려요. 덮개를 씌우기 전에 두 바퀴의 이가 어긋난 것도 봐 두어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         f"추를 끝까지 감으면 손잡이를 {N_TOOTH}번쯤 움직일 수 있어요. 동전은 {COINS}개보다 더 넣지 않아요. 바퀴가 안 돌면 꼬치에 바퀴가 잘 도는지 먼저 봐요. 그다음 이끝과 팔레트의 거친 데를 사포로 살살 문질러요. 기름은 바르지 않아요. "
         "추 통이나 실을 세게 당기지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
STIFF = 1.5                                           # 이와 팔레트의 굳기를 어림한 값의 몇 배까지 볼까


def small():
    return dict(ratio={(m, e): drive_ratio(m, e) for m in (0.2, 0.5, 0.77) for e in (0.0, 0.3)}, swing=swing_rows(), stress=stress_rows(), pull=pull(), drop=drop_angle(), strike={k: strike(k) for k in (0.1, 0.3, 1.0, STIFF)})


def solid_():
    return dict(limits=limits(), stops=stops(), wrong=wrong(), fing=finger(), over=over(), order=order())


_M1, _M2 = tuple(f"mesh_run({e})" for e in (0.0, 0.3, -0.3)), tuple(f"mesh_run({e}, -1)" for e in (0.0, 0.3, -0.3))
_FE = ("fe_tooth(0)", "fe_tooth(1)", "fe_head()", "fe_ear(0)", "fe_ear(1)", "fe_ear(2)", "fe_side()", "fe_arm()")
JOBS = [*_M1, *_M2, *_FE, "face_poke()", "cage()", "cage_all()", "openings()", "small()", "solid_()", "seen()", "seen(True)", *X.pinch_jobs("nip()", 2), *X.pinch_jobs("side_nip()", 2)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=[_M1, _M2, _FE, ("small()", "seen()", "seen(True)", "openings()"), tuple(X.pinch_jobs("side_nip()", 2))])
    s, d = J["small()"], J["solid_()"]
    b = [statics()[k].bounding_box() for k in ("받침판", "덮개")]
    cx = cup_x()
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침판과 추 통이 뒤판 폭 안", all(h and K.name_of(*K.hole(h)) == h for h in (*H_B, *H_T, H_L, H_W)) and min(q[0] for q in b) >= K.BOARD_X[0] and max(q[3] for q in b) <= K.BOARD_X[1] and cx - CUP_RO > K.BOARD_X[0] and ZC - CUP_RO > 1.0,
             f"바퀴 축 높이 {W[1]:g}, 가로축 높이 {YA:.2f}. 받침 꼬치 {'·'.join(H_B)}, 날개 {'·'.join(H_T)}, 실 기둥 {H_L}, 바퀴 {H_W}. 추 통의 왼쪽 끝 {cx - CUP_RO:.1f}(뒤판 끝 {K.BOARD_X[0]:g}), 추 통과 뒤판 사이 {ZC - CUP_RO:.1f} mm")
    allm = [(j, *q) for j in _M1 for q in J[j]]
    bad = [q for q in allm if q[2] or abs(q[3] - PIT) > 0.05]
    val = [q for q in allm if not q[2]]
    rows.add("요점: 팔레트가 한 번 갔다 오면 바퀴가 꼭 이 하나(22.5도)만 감. 걸리거나 풀려 달아나지 않음", not bad, f"바퀴의 이와 팔레트가 둘레로 저마다 0.3 mm 통통하거나 홀쭉하고(섞은 것까지), 가로축이 바퀴 축에서 옆으로 {OFF[0]:g}, 위아래로 {OFF[1]:g} mm, 두 바퀴가 {OFF[2]:g}도, 앞뒤로 0.4 mm 어긋나고, 기움이 {SWAYS[0]:.1f}도와 {SWAYS[1]:.1f}도일 때 모두 {len(allm)}가지를 윤곽끼리 밀어 풂: 나아간 각 {min(q[3] for q in val):.2f}~{max(q[3] for q in val):.2f}도" + (f". 틀린 것 {[q[:3] for q in bad][:4]}" if bad else ""))
    B = [(j, *q) for j in _M2 for q in J[j]]
    badb = [q for q in B if q[2] or abs(q[3] + PIT) > 0.05]
    rows.add("되감기: 손잡이를 움직이며 되감는 실을 당기면 한 번에 이 하나씩 거꾸로 돎", not badb, f"같은 {len(B)}가지에서 " + ("모두 22.5도씩 되돌아감" if not badb else f"틀린 것 {len(badb)}가지 {[q[:3] for q in badb][:4]}"))
    p, f, h = beat()
    one, two = sum(a and not c for a, c in h), sum(c and not a for a, c in h)
    rows.add("요점: 앞 바퀴와 뒤 바퀴의 이가 번갈아 걸리고, 바뀔 때 반 칸씩 감", min(one, two) > 0.4 * len(h) and one + two + 2 >= len(h), f"그린 대로 한 왕복을 {len(h)}자세로 볼 때 앞 바퀴만 걸린 자세 {one}, 뒤 바퀴만 걸린 자세 {two}. 두 바퀴는 {HALF:g}도(이 한 칸의 반) 어긋남. 팔레트에 걸린 앞 바퀴의 이와 뒤 바퀴의 이는 보임 항목에서 같은 식으로 봄. 참고: 걸리지 않은 것까지 앞에서 곧게 보면 앞 바퀴의 이 {100 * J['seen(True)']['앞 바퀴의 이'][0]:.0f}, 뒤 바퀴의 이 {100 * J['seen(True)']['뒤 바퀴의 이'][0]:.0f}, 원본의 눈 자리에서 걸리지 않은 왼쪽 반의 뒤 바퀴 이 {100 * J['seen()']['뒤 바퀴의 이(왼쪽 반)'][0]:.0f}퍼센트")
    rt = s["ratio"]
    rows.add("추가 바퀴를 돌리는 힘이 막는 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", all(rt[0.5, e] >= 5.0 and rt[0.77, e] >= 1.1 for e in (0.0, 0.3)), f"추 {weight() / G9:.0f} g(동전 {COINS}개), 실이 기둥에 {math.degrees(wrap()):.0f}도 감겨 미끄러지며 잃는 힘까지 셈: " + ", ".join(f"마찰 {m:g} 에서 {rt[m, 0.0]:.1f}배(감개가 0.3 작고 구멍이 0.3 클 때 {rt[m, 0.3]:.1f}배)" for m in (0.2, 0.5, 0.77)))
    st, F1, F2 = s["strike"], J["fe_tooth(1)"], J["fe_side()"]
    hit = [F1["s"] / TOOTH * st[STIFF], F2["s"] / 100.0 * st[STIFF]]
    rows.add("이가 떨어져 팔레트를 칠 때 이와 팔레트가 안 부러짐", F1["conv"] and F2["conv"] and max(hit) <= X.LIM_P, f"거저 도는 각 많아야 {s['drop']:.1f}도. 바퀴가 받은 일이 그 자리의 굳기(1 mm 에 {hit_stiff():.0f} 뉴턴, 속까지 꽉 찬 것으로 본 이·팔레트·귀)에 다 담길 때의 힘: 굳기의 " + ", ".join(f"{k:g}배에서 {v:.0f}" for k, v in st.items()) + f" 뉴턴. 가장 굳은 쪽에서 이 {hit[0]:.2f}, 팔레트 {hit[1]:.2f}(한계 {X.LIM_P:.1f})")
    top = LUG[1] - LUG_RO - CUP_H - 0.5 - K.BASE_TOP
    e0, e1 = weight() * FALL, (weight() + COIN_G * G9) * top
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래, 바닥까지 이 {N_TOOTH}개", math.sqrt(20.0 * max(e0, e1)) < X.PINCH_LIM and N_TOOTH >= 6, f"실이 끊겨 {FALL:g} mm 를 그냥 떨어질 때 {e0:.1f} 밀리줄, 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e0):.1f} 뉴턴. 동전을 하나 더 넣고 맨 위({top:g} mm)까지 감았을 때 {math.sqrt(20.0 * e1):.1f} 뉴턴. 이 하나에 {DROP1:.2f} mm 내려감")
    lk, nd = s["swing"]
    rows.add(*X.lock_row(lk))
    rows.add(*X.hand_row(nd))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]), "손가락 끼임(앞에서 본 추 통)")
    rows.pinch(side_nip().merge([J[j] for j in X.pinch_jobs("side_nip()", 2)]), "손가락 끼임(옆에서 본 손잡이)")
    c, c6, (o1, o2) = J["cage()"], J["cage_all()"], J["openings()"]
    rows.add("바퀴와 팔레트에는 손가락이 아예 안 닿음(살창 덮개 속)", c[0] == 0 and c[1] == 0 and c[2] > 0 and c6[0] > 0 and c6[1] == 0 and c6[2] == 0 and c6[3] < 2.0 and max(o1, o2) + 0.6 < 7.5,
             f"입체에서 바로 잰 살창 구멍의 내접원(가장 좁은 단면에서 가장 큰 구멍) {o1:.2f} mm, 옆벽에서 실이 나오는 홈의 폭 {o2:.2f} mm 라 0.6 넓게 뽑혀도 7.5 아래. 0.5 mm 칸으로 다 눌린 가는 손가락(지름 7.5)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 덮개 안 {c[1]}칸, 거기서 닿는 바퀴와 팔레트 {c[0]}칸(팔레트가 가운데와 두 끝에 있을 때). 덮개·받침판·가로축을 벽마다 0.3 씩 실제로 깎아 모든 트임을 0.6 넓힌 입체에 진짜 지름 7.5 공을 0.25 mm 칸으로 넣어도 밖에서 갈 수 있는 {c6[0]}칸 가운데 덮개 속 {c6[1]}칸, 두 귀 안쪽의 팔레트나 바퀴에 닿는 칸 {c6[2]}, 공의 가운데가 앞판 속으로 {max(c6[3], 0.0):.1f} mm 까지만 들어감")
    fe = [("이 하나(팔레트가 이끝을 가운데 쪽으로 밀 때)", J["fe_tooth(0)"]), ("이 하나(실이 당겨 옆으로 눌릴 때)", F1), ("팔레트의 반원 판(이끝에 막힐 때)", J["fe_head()"]), ("귀(가로축이 위로 밀 때)", J["fe_ear(0)"]), ("귀(가로축이 아래로 밀 때)", J["fe_ear(1)"]), ("귀(위로 밀리며 가로축의 모서리가 비스듬히 누를 때)", J["fe_ear(2)"]), ("받침판의 팔(실 기둥을 앞으로 당길 때)", J["fe_arm()"]), ("덮개의 살창을 손끝으로 누를 때", J["face_poke()"]),
          ("팔레트를 이가 옆으로 누를 때(되감는 실을 당길 때)", F2["s"] / 100.0 * TOOTH, X.LIM_P), ("이 하나(가운데 쪽으로 밀리며 앞뒤로도 휠 때를 합침)", J["fe_tooth(0)"]["s"] + JAM * TW / 2 / X.slab(TOOTH_W, TW), X.LIM_P)]
    rows.stress([*s["stress"], *fe], note=f"손잡이를 50 뉴턴으로 밀 때 이끝에 막혀 지레로 받는 힘 {JAM:.0f}, 멈춤 날개 끝이 받는 힘 {STOP:.0f}, 오른쪽 귀가 받는 힘 {EAR_F:.0f} 뉴턴. 추나 되감는 실을 50 뉴턴으로 당겨 이가 옆으로 받는 힘 {TOOTH:.0f} 뉴턴. 덮개 속 부품도 손이 닿는 손잡이와 실의 50 뉴턴이 지레 비로 전해진 힘 그대로 셈. 팔레트를 옆으로 누를 때는 판이 벽과 가운데 틈으로 속이 차므로 고른 재료 값에 덜 찬 데의 몫을 더함")
    rows.pegs(s["pull"], len(H_B) + len(H_T) + 1)
    (v1, w1, n1), (v2, w2, n2) = d["over"]
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V, f"한 왕복의 {n1}자세와 바닥판까지 넣은 {n2}자세, 모든 짝에서 겹침 최대 {max(v1, v2):.4f} 세제곱 mm({w1 if v1 >= v2 else w2})")
    lm = d["limits"]
    rel = max(abs(float(a)) for a, g in zip(p, np.abs(np.diff(f, append=f[-1]))) if g > 1.0)
    rows.add("손잡이가 굵은 멈춤 턱에서 멈춤: 이를 놓아주는 각보다 크고, 물림을 확인한 각보다 작음", all(rel + 2.0 < a < AMP_X - 1.0 and v > 2 for a, v in lm), "앞쪽을 올릴 때와 내릴 때 " + ", ".join(f"{a:.1f}도(0.4도 더 가면 {v:.1f} 세제곱 mm 막힘)" for a, v in lm) + f". 이를 놓아주는 각 {rel:.1f}도, 물림은 {AMP_X:g}도까지 확인")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] < 2.0 for v in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p_:.2f} mm·{w_:.1f} 세제곱 mm" for k, (p_, w_) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상", fd >= 13.2 and ZK <= 60, f"너비 {KNOB[1] - KNOB[0]:g}, 뒤판 앞 {ZK:g} mm. 손잡이 둘레에 붙인 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm")
    X.seen_row(rows, {k: v for k, v in J["seen()"].items() if k != "뒤 바퀴의 이(왼쪽 반)"})
    w = max(v for _, v in d["order"])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(d['order'])}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    side = min(CAV_R - R, ZH0 - ZF1 + ZR0 - ZB, ZG - HUB)
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", side > 0.6 and CAV_X - WING[1] > 0.1, f"바퀴와 덮개 벽 {CAV_R - R:g}, 두 바퀴의 앞뒤 놀음 {ZH0 - ZF1 + ZR0 - ZB:g}, 바퀴와 팔레트의 둥근 살 {ZG - HUB:.1f} mm. 가로축과 귀 {AX_CL:g} mm 는 일부러 바짝 맞춤")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 덮개 앞면보다 안쪽", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and max(SK_B, SK_W) - K.BOARD_T <= ZH1 <= 60 and SK_W - K.BOARD_T > ZH0 + 5 and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 뒤판·받침판·덮개를 함께 꿰고 덮개 앞면보다 {ZH1 - SK_B + K.BOARD_T:.1f} mm 안쪽에서 끝남. 바퀴 꼬치는 뒤판과 덮개가 양쪽에서 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p_), int(c_)) for p_, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = [(int(p_), int(c_)) for t_ in T[1:] for p_, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((L_, sum(c_ for p_, c_ in used if p_ == L_)) for L_ in {p_ for p_, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [q["label"] + " " + q["pose"] for q in PARTS] + [c_["use"] for c_ in SKEWERS] + [x for q in BUY for x in q]
    wrong_ = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h_ for t_ in T[1:] for h_ in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not wrong_ and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == [*H_B, H_L, *H_T, H_W]
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {wrong_} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침판": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "앞 바퀴": ("#fb923c", "#9a3412"), "뒤 바퀴": ("#d6b25e", "#713f12"), "팔레트": ("#93c5fd", "#1e40af"), "추 통": ("#fde047", "#854d0e")}
RGB = {"뒤판": (232, 211, 176), "받침판": (240, 205, 165), "덮개": (205, 210, 218), "앞 바퀴": (250, 140, 60), "뒤 바퀴": (200, 160, 70), "팔레트": (110, 165, 245), "추 통": (250, 225, 70)}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def threads(y):
    """앞에서 본 두 실의 길(추 통 바닥의 높이 y)"""
    p, q = thread_dir()
    a0, a1 = math.atan2(q[1] - LUG[1], q[0] - LUG[0]), math.pi
    arc = [(LUG[0] + LUG_R * math.cos(a), LUG[1] + LUG_R * math.sin(a)) for a in np.linspace(a0, a1, 12)]
    x, t = cup_x(), y + CUP_H - 4.0
    one = LineString([tuple(p), tuple(q), *arc, (x, t + LOOP), (x - CUP_RI, t), (x + CUP_RI, t), (x, t + LOOP)])
    m = lambda v: (-v[0], v[1])                                               # noqa: E731
    e = p + (q - p) * (OUT_R + 4.0 + p[0]) / (p[0] - q[0])
    two = LineString([m(p), m(e), (OUT_R + 9.0, e[1] - 8), (OUT_R + 10.0, e[1] - 30)])
    return one, two


def front(s, asm=False):
    d = {**statics(), **(movers(s) if not asm else {**level_asm(), "추 통": cup_asm(CUP_Y)})}
    ks = ["받침판", "실 기둥 꼬치", *(f"날개 꼬치 {h}" for h in H_T), "바퀴 꼬치", "뒤 바퀴", "팔레트", "앞 바퀴", *(f"꼬치 {h}" for h in H_B), "추 통", "덮개"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def iso(f, names, s, x0, y0, sc, az, el, mid=(-5.0, 85.0, 25.0)):
    """입체를 비스듬히 본 그림(먼 삼각형부터 그림)"""
    d = {**statics(), **movers(s)}
    a, e = az * DEG, el * DEG
    eye = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
    rt = np.array([math.cos(a), 0.0, -math.sin(a)])
    up, L, out = np.cross(eye, rt), np.array([0.35, 0.6, 0.75]) / np.linalg.norm([0.35, 0.6, 0.75]), []
    for nm in names:
        t = K.to_mesh(d[nm])
        P, N = np.asarray(t.triangles) - np.array(mid), np.asarray(t.face_normals)
        k = (N @ eye > 0.02) & (np.asarray(t.area_faces) > 0.004)
        for tri, n in zip(P[k], N[k]):
            sh = 0.45 + 0.55 * max(0.0, float(n @ L))
            c = "#" + "".join(f"{int(v * sh):02x}" for v in RGB.get(nm, (170, 120, 70)))
            out.append((float((tri @ eye).max() + (tri @ eye).mean()), c, " ".join(f"{x0 + sc * (v @ rt):.1f},{y0 - sc * (v @ up):.1f}" for v in tri)))
    out.sort(key=lambda q: q[0])
    f.raw("".join(f'<polygon points="{p}" fill="{c}" stroke="{c}" stroke-width="0.5"/>' for _, c, p in out))


def tilt_graph(f, x0, y0, w, h, psi, front, back):
    """위 칸에 팔레트 기울기(-26~26도) 꺾은선, 아래에 앞/뒤 바퀴 이걸림 구간 띠를 그린다.

    Args:
        f: f.raw(svg_문자열) 과 f.text(x, y, 글자, class, anchor, px) 를 가진 그림 객체
        x0, y0, w, h: 그릴 영역의 왼쪽 위 좌표와 폭, 높이
        psi: 팔레트가 기운 각(도) 목록. 범위 -26~26, 벗어나는 값은 잘라냄
        front, back: psi 와 같은 길이의 bool 목록 (앞/뒤 바퀴의 이가 걸렸는지)

    Raises:
        ValueError: front 또는 back 의 길이가 psi 와 다를 때
    """
    if len(front) != len(psi) or len(back) != len(psi):
        raise ValueError(f'front/back 길이는 psi 와 같아야 함: psi={len(psi)}, front={len(front)}, back={len(back)}')
    mx = 60                                   # 왼쪽 라벨 칸 폭
    th = 0.5 * h                              # 위 칸(그래프) 높이
    f.text(x0, y0 + 14, '팔레트가 기운 각(위로 가면 앞쪽이 올라감)', 's', 'start', px=True)
    gy, gh = y0 + 22, th - 26                 # 그래프 영역(제목 아래)
    mid = gy + gh / 2
    f.raw(f'<line x1="{x0+mx}" y1="{mid}" x2="{x0+w}" y2="{mid}" stroke="#9ca3af" stroke-width="1"/>')
    n = max(len(psi), 1)
    # 각도를 y 좌표로: 0 은 가운데, 위로 갈수록 양수(앞쪽이 올라감), -26~26 으로 잘라냄
    pts = [f'{x0+mx+(i/max(n-1,1))*(w-mx):.1f},{mid-min(max(v,-26.0),26.0)/26.0*(gh/2-2):.1f}'
           for i, v in enumerate(psi)]
    if pts:
        f.raw(f'<polyline points="{" ".join(pts)}" fill="none" stroke="#1d4ed8" stroke-width="2.5"/>')
    # 아래 높이 22 인 가로 띠 둘: 참인 연속 구간만 색 네모로 채움
    for k, (lab, flags, col) in enumerate([('앞 바퀴', front, '#fb923c'), ('뒤 바퀴', back, '#a16207')]):
        sy = y0 + th + 6 + k * 26
        f.raw(f'<rect x="{x0+mx}" y="{sy}" width="{w-mx}" height="22" fill="#f3f4f6"/>')
        m = max(len(flags), 1)
        i = 0
        while i < m:
            if not flags[i]:
                i += 1
                continue
            j = i
            while j + 1 < m and flags[j + 1]:
                j += 1
            sx = x0 + mx + i / m * (w - mx)
            f.raw(f'<rect x="{sx:.1f}" y="{sy}" width="{(j-i+1)/m*(w-mx):.1f}" height="22" fill="{col}"/>')
            i = j + 1
        f.text(x0 + 8, sy + 15, lab, 's', 'start', px=True)


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)
    for j in range(1, K.ROWS + 1):
        f.text(K.BOARD_X[0] - 3.0, K.hole(f"A{j}")[1] - 1.2, str(j), "n", anchor="end")


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "추(노랑)가 두 바퀴(주황과 갈색)를 돌리려 하고, 팔레트(파랑)가 앞뒤 바퀴의 이를 번갈아 붙잡아요. 오른쪽 손잡이를 위아래로 움직여요", "s", "start", px=True)
    f.at(402, 690, 3.25)
    board(f)
    S = 0.25
    for k, (g, c) in front(S).items():
        f.path(g, *c, 0.9, 0.5 if k == "덮개" else 0.95)
    f.path(Polygon(needle()), "#dc2626", "#7f1d1d", 0.6)
    for t in threads(CUP_Y - DROP1 * S):
        f.path(t.buffer(0.5), "#1f2937", "#1f2937", 0.4)
    f.label(LUG[0], LUG[1] + 4.0, -113, 186, "둥근 기둥", "start")
    f.label(cup_x(), CUP_Y + 8, -112, -10, "추 통(동전)", "start")
    f.label((KNOB[0] + KNOB[1]) / 2, YA, 118, 60, "손잡이", "start")
    f.label(OUT_R + 9.5, 105.0, 118, 104, "되감는 실", "start")
    f.label(needle()[0][0] - 1.0, NEED_Y, -72, 186, "바늘", "start")
    f.label(46.5, 131.5, 118, 152, "앞 바퀴", "start")
    f.label(44.0, 140.0, 118, 170, "뒤 바퀴", "start")
    f.label(XF + 2.0, YA - 12, -40, -10, "팔레트", "start")
    f.label(44.0, 26.0, 118, 20, "살창 덮개", "start")
    f.text(1130, 74, "덮개를 떼고 본 모습", "t", "middle", px=True)
    for ks in (("받침판",), ("바퀴 꼬치", "뒤 바퀴"), ("팔레트",), ("앞 바퀴", "추 통")):
        iso(f, ks, S, 1130, 300, 2.3, -28, 14)
    p, q, h = beat()
    k = [*range(0, len(p) - 1, 2)] * 2
    f.text(1130, 545, "손잡이가 두 번 갔다 올 때", "t", "middle", px=True)
    tilt_graph(f, 910, 570, 440, 210, [float(p[i]) for i in k], [h[i][0] for i in k], [h[i][1] for i in k])
    K.notes(f, 820, ["● 색 띠는 그 바퀴의 이가 팔레트에 걸려 있는 때예요. 앞 바퀴와 뒤 바퀴가 번갈아 걸려요.", "● 띠가 바뀔 때마다 바퀴가 반 칸씩 돌아요."], x=880)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0))
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"높이 {b[5]:.0f}", *lines]):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    at = {"base": (225, 280, 2.2), "hood": (610, 280, 2.2), "back": (930, 240, 2.2), "front": (1230, 240, 2.2), "pallet": (930, 610, 2.8), "cup": (1260, 610, 2.8)}
    more = {"base": [f"판 두께 {ZB:g}. 두 귀의 홈에 가로축이 들어가요"], "hood": [f"살 사이 {GAP:g}라서 손가락이 안 들어가요. 앞판 두께 {ZH1 - ZH0:g}"], "back": [f"이 {NT}개, 이끝까지 반지름 {R:g}, 두께 {TW:g}"], "front": ["뒤 바퀴와 같은 바퀴, 홈 네 개"], "pallet": [f"가로축 지름 {2 * AX_R:g}과 {2 * NECK:g}"], "cup": [f"안지름 {2 * CUP_RI:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ".   사 올 것: " + ", ".join(f"{a.split('(')[0].split('.')[0]} {n}" for a, n in BUY)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(0.0, True), GUIDE["steps"]
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, bk, pal, fr, hood, cup = only("받침판"), only("뒤 바퀴"), only("팔레트"), only("앞 바퀴"), only("덮개"), only("추 통")
    t1, t2 = (t.buffer(0.6) for t in threads(CUP_Y))
    side = [("뒤판", K.BOARD_T, "board"), ("받침판", ZB, "new")]
    al = [*H_B, H_L, *H_T, H_W]
    kx = (KNOB[0] + KNOB[1]) / 2
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=H1, stack=side, stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], old=base, sk=[*H2, H_L, *H_T, H_W], sk_old=H1),
        dict(cap=T[3], new=bk, old=base, sk_old=al),
        dict(cap=T[4], new=[*pal, t1, t2], old=base + bk, sk_old=al),
        dict(cap=T[5], new=fr, old=base + bk + pal, sk_old=al),
        dict(cap=T[6], new=hood, old=base + bk + pal + fr, sk_old=al),
        dict(cap=T[7], new=[*cup, t1, t2], old=base + bk + pal + fr + hood, sk_old=al),
        dict(cap=T[8], new=[t1, t2], old=base + bk + pal + fr + hood + cup, sk_old=al, arrows=[(kx + 9, YA - 14, kx + 9, YA + 16), (cup_x() - 6, 66, cup_x() - 6, 42)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], {**level_asm(), "추 통": cup_asm(CUP_Y)}, statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=22), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1)]),
        dict(text=T[2], add=[*(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H2), s_(SK_G, H_L, st["실 기둥 꼬치"]), *(s_(SK_T, h, st[f"날개 꼬치 {h}"]) for h in H_T), s_(SK_W, H_W, st["바퀴 꼬치"])]),
        dict(text=T[3], add=[pr("back", mv["뒤 바퀴"])]),
        dict(text=T[4], add=[pr("pallet", mv["팔레트"])]),
        dict(text=T[5], add=[pr("front", mv["앞 바퀴"])]),
        dict(text=T[6], add=[pr("hood", st["덮개"])]),
        dict(text=T[7], add=[pr("cup", mv["추 통"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
