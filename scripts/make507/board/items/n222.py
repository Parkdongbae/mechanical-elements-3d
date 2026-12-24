# 222 편심 중심 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m222.ts, 설계표 docs/mm507-sheets/222.md.
# 원문: 앞 그림(221)의 바퀴 대신 중심에서 벗어난 축으로 도는 보통 평기어를 쓰면, 그 바퀴의 중심과 맞물린 작은 기어의 중심을 잇는 막대 하나가 홈보다 간단하게 알맞은 맞물림을 지켜 준다.
#
# 원본과 같은 것(1 단위 = 55 mm): 이 24·18·24, 피치 반지름의 비, 축이 벗어난 양 13.75(0.25), 두 막대 57.75(1.05), 두 축의 자리(130.1도 쪽으로 89.1 = 1.62), 빠르기 비 0.34~1.66, 한 바퀴에 한 바퀴, 기어 셋이 한 층.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 팔 두 장(뒤 팔은 둥근 끝이 작음)이 기어와 링크를 앞뒤에서 감쌈(원본은 한 장, 앞), 링크가 가는 핀이 아니라 기어의 큰 둥근 턱을 감쌈, 둥근 끝의 크기, 왼쪽 바퀴 앞의 둥근 단, 이의 높이와 틈, 막힌 기어 판, 손잡이 판, 받침판, 위로 6.6 mm.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~6(왼쪽 턱 7.0, 오른쪽 턱 11.7) · 뒤 팔 7.1~11.0(턱 11.7, 핀 쪽 턱 15.5) · 기어 셋 11.8~20.4 · 링크 20.5~26.3 · 앞 팔 27.1~31.0(턱 26.4, 핀 쪽 턱 22.6) · 손잡이 판 26.5~31.5, 통 ~57 · 손잡이 끝 59.9
import io
import itertools
import json
import math
import os
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 222
NAME = "편심 중심 기어"
MODEL = "m222"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 원본 값(m222.ts, 1 단위 = 55 mm) ═════════════════
SC = 55.0
M, ZA, ZB, ZC = 0.05 * SC, 24, 18, 24              # 모듈 2.8, 왼쪽 큰 바퀴·작은 기어·손잡이 기어의 이
RA, RB = M * ZA / 2, M * ZB / 2                    # 피치 반지름 33.6, 25.2
EC, LB = 0.25 * SC, 1.05 * SC                      # 축이 기어 중심에서 벗어난 양 14, 두 막대의 길이 58.8
DX = (14.0, 69.8)                                  # 손잡이 기어의 축(벗어난 축)
AX = (DX[0] - 1.0435 * SC, DX[1] + 1.2392 * SC)    # 왼쪽 큰 바퀴의 축
DP, AP = np.array(DX), np.array(AX)

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 6.0
Z_PA = Z_BASE + 1.0                            # 받침판, 왼쪽 턱
T_ARM, T_BOSS = 3.9, 0.7
NEST = 4.35                # 팔의 두께, 고리 둘레의 낮은 턱, 핀 쪽 턱이 기어(링크)의 얕은 홈에 더 들어가는 깊이(핀 꼬치를 가까이서 받치려고)
B0 = Z_PA + 0.1                                    # 뒤 팔
B1 = B0 + T_ARM
Z_PD = B1 + T_BOSS                                 # 오른쪽 턱
G0 = Z_PD + 0.1
TG = 8.1                           # 기어 셋
G1 = G0 + TG
TL = 6.4
N0, N1 = G1 + 0.1, G1 + 0.1 + TL                        # 링크
P0, P1 = N1 + 0.2, N1 + 5.2                        # 손잡이 판
F0 = N1 + 0.1 + T_BOSS                             # 앞 팔
F1 = F0 + T_ARM
HTOP = P1 + 28.35                                        # 손잡이 끝
SKR, HR_ = K.SKEWER_D / 2, K.FIT_D / 2
ROOF = HR_ * math.sqrt(2)
CZ_D = 52.0
CZ_A = F1 + 0.15 + SKR                 # 가로 꼬치의 높이(오른쪽 축, 왼쪽 축)
DT, AT = CZ_D + ROOF + 1.3, CZ_A + ROOF + 1.3      # 손잡이 판의 통 앞면, 왼쪽 기둥 끝
SK_AN, SK_A, SK_D, SK_P, SK_BACK, PIN_Z = 15, 20, 25, 25, Z_BASE - 15, B0 + 0.1
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.15                                         # 도는 구멍 한쪽 틈
CNA, CND = 2.0, 3.0                                # 두 기둥 뿌리의 45도 비탈 높이(뒤 팔과 손잡이 기어의 구멍 뒤쪽도 같은 비탈로 벌림)
BOA = 3.5
BOD = 4.35                                # 기둥 가운데 구멍 반지름(그 둘레에도 벽 네 겹이 생겨 기둥이 벽만으로 꽉 참)
POST_A = 6.7
POST_D = 7.55                                  # 두 기둥 반지름(가운데에 뒤에서 뚫은 구멍: 그 둘레에도 벽이 네 겹 생겨 속까지 단단함)
RPA, RPD, RQ = POST_A + CLR, POST_D + CLR, K.TURN_D / 2              # 기둥이 드는 구멍, 핀 꼬치가 헛도는 구멍
PANG = 20.0                                        # 이의 압력각(도)
HA = 0.695 * M
ROOT = 1.0                            # 이끝 높이(원본 1.0 M), 이뿌리와 이끝 사이 틈
THIN = 0.77                                        # 이 두께에서 뺀 양(기어 저마다)
DISC = 23.47
RS = DISC + CLR                        # 링크가 감싸는 큰 둥근 턱, 링크 구멍의 반지름
RING = 31.5
NB = 27.7
AB = 24.7
AR = 14.0          # 링크의 큰 고리 바깥, 링크·팔의 핀 쪽 둥근 끝, 팔의 축 쪽 고리
COV_A = LB - NB - 0.9                              # 왼쪽 바퀴 앞의 둥근 단: 링크 앞면과 같은 높이로 메워 팔과 링크 사이에 손가락이 못 닿게 함
CUT_L = (20.8, 26.5, 45.0, 160.0)                  # 링크의 핀 쪽 둥근 끝에서 왼쪽 바퀴의 이 앞을 지나는 쪽의 뒷면을 45도로 깎음: 비탈이 시작하는 반지름, 끝나는 반지름, 큰 고리 쪽에서 잰 두 각
BARL = 11.0
BAR = 8.0
ABB = 21.8                                         # 뒤 팔의 핀 쪽 둥근 끝: 손잡이 기어의 이가 지나는 자리(핀에서 23.3)보다 작게 해서, 팔이 기울어도 안 닿음
HBR = 2.4                                          # 손잡이 가운데 구멍의 반지름: 그 둘레에도 벽이 네 겹 생겨 손잡이가 벽만으로 거의 꽉 참
FIL = 8.0                                # 막대 반폭, 고리와 막대가 만나는 곳의 둥글림
PLATE = 31.9
HUB_D = 12.1                          # 손잡이 판(링크 고리의 앞을 덮음), 그 통
CR = 40.0
HAN_R = 5.6                              # 손잡이가 축에서 떨어진 거리, 손잡이 반지름
HX = CR - EC                                       # 손잡이의 기어 좌표(기어 중심이 원점)
KX = 7.25
NECK = 4.3                                # 축을 잡는 꼬치의 자리(기둥 가운데서), 기둥의 가는 목
DW_R, DW_C, DW_AT = 3.5, 0.1, ((5.0, 14.0), (5.0, -14.0))      # 두 부품을 함께 돌게 하는 돌기 둘: 굵기, 구멍 틈, 자리
PAD_A, PAD_D, SEAT_B = AR - 1.5, 11.6, 7.5
BS = (53.7, 29.0, 37.0)                            # 받침판의 둘레: 손잡이 기어, 작은 기어, 왼쪽 바퀴 둘레의 반지름
MARK = (11.5, 25.6, 1.3, 0.8)                      # 왼쪽 바퀴 앞면의 표시 홈: 안, 밖, 반폭, 깊이
H_ANCH = ("E12", "F15", "F8", "H11", "H5", "K15", "K4", "N12", "N4", "P9", "Q5")
WALL, SKIN = 1.6, 1.2                              # 벽 4겹, 위아래 면: 속 채움은 힘을 받는다고 치지 않음

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
RHO = 1.24e-3
Z_HAND = HTOP - FING_L / 2
Z_NEAR = P1 + 0.5 + FING_D / 2
ZG, ZL, ZB_, ZF = (G0 + G1) / 2, (N0 + N1) / 2, (B0 + CNA + B1 + T_BOSS) / 2, (F0 - T_BOSS + F1) / 2      # 이, 링크, 뒤 팔, 앞 팔의 가운데 높이
YB, YF = (B0 + G0 - 0.1 + NEST) / 2, (N1 + 0.1 - NEST + F1) / 2      # 핀 꼬치를 뒤 팔과 앞 팔이 잡은 길이의 가운데


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=48):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def up_(m, z):
    return m.translate((0.0, 0.0, float(z)))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def polar(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def _big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def put(g, a, c):
    """윤곽을 a 도 돌려 c 로 옮김"""
    return affinity.translate(affinity.rotate(g, float(a), origin=(0, 0)), float(c[0]), float(c[1]))


def side_hole(ln):
    """y 쪽으로 뚫린 가로 구멍: 아래는 둥글고 위는 45도 지붕(서포트 없이)"""
    r = HR_
    g = unary_union([circ(r, n=12), Polygon([(-r / 2 ** 0.5, r / 2 ** 0.5), (0.0, ROOF), (r / 2 ** 0.5, r / 2 ** 0.5)])])
    return K.prism(g, -ln / 2, ln / 2).rotate((90.0, 0.0, 0.0))


def side_sk(ln):
    return _cyl(SKR, -ln / 2, ln / 2, n=32).rotate((90.0, 0.0, 0.0))


# ═════════════════ 움직임(m222.ts 의 식) ═════════════════
def mesh2(c1, z1, t1, c2, z2):
    """맞물림 위상(원본의 mesh2, 라디안): 방향각이 180도를 지나도 안 튐"""
    a = np.arctan2(c2[:, 1] - c1[:, 1], c2[:, 0] - c1[:, 0])
    a = a + TAU * (a < 0)
    s1, s2 = TAU / z1, TAU / z2
    return a + math.pi - s2 - (s2 / s1) * (t1 + s1 / 2 - a)


def kin(deg, dl=0.0):
    """손잡이 기어를 deg 도 돌린 자세마다: 기어 중심 C, 작은 기어 중심 B, 도는 각(라디안) c, b, a, 팔 al, 링크 ga. dl = 두 막대가 길어진 양"""
    th, ln = np.atleast_1d(np.asarray(deg, float)) * DEG, LB + dl
    C = DP + EC * np.stack([np.cos(th), np.sin(th)], 1)
    v = C - AP
    d = np.linalg.norm(v, axis=1)
    u = v / d[:, None]
    B = AP + v / 2 + np.sqrt(ln * ln - d * d / 4)[:, None] * np.stack([-u[:, 1], u[:, 0]], 1)
    A_ = np.broadcast_to(AP, C.shape)
    pb = mesh2(C, ZC, th, B, ZB)
    return dict(C=C, B=B, A=A_, c=th, b=pb, a=mesh2(B, ZB, pb, A_, ZA), al=np.arctan2(*(B - AP).T[::-1]), ga=np.arctan2(*(B - C).T[::-1]) % TAU)


def pose(deg):
    """부품 이름 → (돌린 각(도), 자리)"""
    k = kin(deg)
    q = lambda n, c: (float(k[n][0]) / DEG, tuple(float(x) for x in k[c][0]))   # noqa: E731
    return {"A": q("a", "A"), "B": q("b", "B"), "C": q("c", "C"), "disc": q("c", "C"), "arm": q("al", "A"), "link": q("ga", "C")}


# ═════════════════ 윤곽(저마다 자기 원점) ═════════════════
def gear_plan(z):
    return K.CM.involute_gear(z, M, PANG, s=math.pi * M / 2 - THIN, ra=z * M / 2 + HA, rf=z * M / 2 - HA - ROOT, n_flank=20)


def bar_plan(r0, r1, b=BAR):
    """둥근 두 끝(원점과 (LB, 0))을 막대로 이음. 원점 쪽 구석만 둥글게(두 막대가 만나는 쪽까지 둥글리면 그 사이에 손가락이 끼는 구석이 생김)"""
    g = unary_union([box(0.0, -b, LB, b), circ(r0, n=96)])
    g = g.buffer(FIL, 24).buffer(-FIL, 24).intersection(box(-99.0, -99.0, LB, 99.0))
    return Polygon(_big(g.union(circ(r1, (LB, 0.0), 96))).exterior).simplify(0.002)


@lru_cache(None)
def outlines():
    return {"A": gear_plan(ZA), "B": gear_plan(ZB), "C": gear_plan(ZC), "arm": bar_plan(AR, AB), "link": bar_plan(RING, NB, BARL), "disc": circ(DISC, n=180), "plate": circ(PLATE, n=180)}


@lru_cache(None)
def base_plan():
    """받침판: 세 기어가 지나가는 자리를 모두 뒤에서 받치는 볼록한 판(둘레가 도는 기어보다 늘 밖에 있어 손가락이 낄 모서리가 없음)"""
    p = LineString([tuple(q) for q in kin(np.arange(0.0, 361.0, 2.0))["B"]])
    return unary_union([circ(BS[0], DX, 96), p.buffer(BS[1], 48), circ(BS[2], AX, 96)]).convex_hull.intersection(box(-200.0, 0.0, 200.0, K.BOARD_Y[1] - 0.2)).simplify(0.005)


# ═════════════════ 부품(자기 원점, 조립 높이) ═════════════════
@lru_cache(None)
def wheel_local():
    """왼쪽 큰 바퀴: 이 24개, 앞쪽 통, 빠르기를 보는 표시 홈"""
    m = K.prism(outlines()["A"], G0, G1) + _cyl(COV_A, G1 - 0.01, N1, n=180)
    return m - _cyl(RPA, G0 - 1, F1, n=128) - K.prism(K.stadium((MARK[0], 0), (MARK[1], 0), 2 * MARK[2]), N1 - MARK[3], N1 + 1)


@lru_cache(None)
def small_local():
    """작은 기어: 이 18개, 뒤에는 뒤 팔의 턱이 들어앉는 얕은 홈"""
    return K.prism(outlines()["B"], G0, G1) - _cyl(SEAT_B + 0.5, G0 - 1, G0 + NEST, n=96) - _cyl(RQ, G0 - 1, G1 + 1, n=64)


@lru_cache(None)
def driver_local():
    """손잡이 기어(원점 = 기어 중심, 축은 (-EC, 0)): 이 24개, 링크가 감싸는 큰 둥근 턱, 손잡이 판을 묶는 돌기 둘"""
    m = K.prism(outlines()["C"], G0, G1) + _cyl(DISC, G1 - 0.01, P0 - 0.05, n=256)
    for x, y in DW_AT:
        m = m + _cyl(DW_R, P0 - 0.1, P1 - 1.0, x, y, 64) + _cone(DW_R, DW_R - 0.5, P1 - 1.01, P1 - 0.5, x, y, 64)
    return m - _cyl(RPD, G0 - 1, P1 + 1, -EC, 0.0, 128) - _cone(RPD + CND + 1.4, RPD, G0 - 1, G0 + CND + 0.4, -EC, 0.0, 128)


@lru_cache(None)
def crank_local():
    """손잡이 판(손잡이 기어와 같은 원점): 링크 고리의 앞을 덮는 둥근 판, 축을 감싸는 높은 통, 손잡이까지 한 몸. 통을 가로지르는 꼬치가 기둥의 목에 걸림"""
    m = K.prism(outlines()["plate"], P0, P1) + _cyl(HUB_D, P1 - 0.01, DT, -EC, 0.0, 128)
    m = m + _cyl(HAN_R, P1 - 0.01, HTOP - 0.8, HX, 0.0, 96) + _cone(HAN_R, HAN_R - 0.8, HTOP - 0.81, HTOP, HX, 0.0, 96)
    m = m - _cyl(HBR, P1 + 1.2, HTOP + 1.0, HX, 0.0, 48)
    for x, y in DW_AT:
        m = m - _cyl(DW_R + DW_C, P0 - 1, P1 + 1, x, y, 64)
    return m - _cyl(RPD, P0 - 1, DT + 1, -EC, 0.0, 128) - side_hole(60.0).translate((-EC + KX, 0.0, CZ_D))


@lru_cache(None)
def link_local():
    """링크(원점 = 기어 중심): 큰 고리가 둥근 턱을 감싸고, 다른 끝은 핀 꼬치에. 앞에는 앞 팔의 턱이 들어앉는 얕은 홈"""
    r0, r1, a0, a1 = CUT_L
    wedge = Polygon([(0.0, 0.0)] + [polar(40.0, 180.0 - a) for a in np.linspace(a0, a1, 12)]).intersection(circ(35.0, n=96))
    keep = _cone(r0 - 1, r1, N0 - 1, N0 + r1 - r0, LB, 0.0, 256) + _cyl(r1, N0 + r1 - r0 - 0.001, N1 + 2, LB, 0.0, 256)
    cut = K.prism(affinity.translate(wedge, LB, 0.0), N0 - 1, N1 + 1) - keep
    m = K.prism(outlines()["link"], N0, N1) - cut
    return m - _cyl(RS, N0 - 1, N1 + 1, n=256) - _cyl(RQ, N0 - 1, N1 + 1, LB, 0.0, 64) - _cyl(SEAT_B + 0.5, N1 - NEST, N1 + 1, LB, 0.0, 96)


@lru_cache(None)
def arm_flat(ab=AB):
    """팔(원점 = 왼쪽 축, 뒷면 z = 0): 앞 팔(ab = AB)과 뒤 팔(ab = ABB)은 핀 쪽 둥근 끝의 크기만 다름. 낮은 턱이 기어 쪽을 봄. 핀 꼬치는 꼭 끼움"""
    m = K.prism(bar_plan(AR, ab), 0.0, T_ARM) + _cyl(AR - 1.5, T_ARM - 0.01, T_ARM + T_BOSS, n=96) + _cyl(SEAT_B, T_ARM - 0.01, T_ARM + T_BOSS + NEST, LB, 0.0, 96)
    return m - _cyl(RPA, -1.0, 9.0, n=128) - _cone(RPA + CNA + 1.4, RPA, -1.0, CNA + 0.4, n=128) - _cyl(HR_, -1.0, 9.0, LB, 0.0, 48)


def arm_back():
    return arm_flat(ABB).translate((0.0, 0.0, B0))


def arm_front():
    return arm_flat().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, F1))


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판, 두 턱과 두 기둥. 왼쪽 기둥은 가로 꼬치 구멍, 오른쪽 기둥은 꼬치가 걸리는 목. 두 기둥 가운데에 뒤에서 뚫은 구멍"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    m = m + _cyl(PAD_A, Z_BASE - 0.01, Z_PA, *AX, 96) + _cyl(POST_A, Z_PA - 0.01, AT - 0.8, *AX, 96) + _cone(POST_A + CNA, POST_A, Z_PA - 0.001, Z_PA + CNA, *AX, 96) + _cone(POST_A, POST_A - 0.8, AT - 0.81, AT, *AX, 96)
    lo, c0 = CZ_D - SKR - 0.15, CZ_D + SKR * 2 ** 0.5 - (KX - NECK) + 0.15          # 목의 아래 턱, 45도로 넓어지기 시작하는 곳
    c1 = c0 + POST_D - NECK
    m = m + _cyl(PAD_D, Z_BASE - 0.01, Z_PD, *DX, 96) + _cyl(POST_D, Z_PD - 0.01, lo, *DX, 96) + _cone(POST_D + CND, POST_D, Z_PD - 0.001, Z_PD + CND, *DX, 96) + _cyl(NECK, lo - 0.01, c0 + 0.01, *DX, 96)
    m = m + _cone(NECK, POST_D, c0, c1, *DX, 96) + _cyl(POST_D, c1 - 0.001, DT - 0.9, *DX, 96) + _cone(POST_D, POST_D - 0.6, DT - 0.901, DT - 0.3, *DX, 96)
    for h in H_ANCH:
        m = m - _cyl(HR_, -1.0, Z_BASE + 1, *K.hole(h), 32)
    for c, z, r in ((AX, CORE_A, BOA), (DX, CORE_D, BOD)):
        m = m - _cyl(r, -1.0, z, *c, 48) - _cone(r, 0.01, z - 0.001, z + r, *c, 48)
    return m - side_hole(20.0).rotate((0.0, 0.0, 90.0)).translate((*AX, CZ_A))


CORE_A, CORE_D = CZ_A - HR_ - 2.0 - BOA, CZ_D - SKR - 2.2 - BOD      # 기둥 가운데 구멍의 원뿔이 시작하는 높이


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


# ═════════════════ 조립(자세마다) ═════════════════
PEGS = {h: f"받침판 꼬치 {h}" for h in H_ANCH}
STATIC = ("받침판", "뒤판", "바닥판", "왼쪽 축 꼬치") + tuple(PEGS.values())
START = 0.0                                        # 조립할 때 손잡이 각(손잡이가 오른쪽)


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "왼쪽 축 꼬치": side_sk(SK_A).rotate((0.0, 0.0, 90.0)).translate((*AX, CZ_A))}
    for h, n in PEGS.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["뒤판"] = board_solid()
    d["바닥판"] = mf.Manifold.cube((240.0, K.BASE_TOP, 96.0)).translate((-120.0, 0.0, -33.0)) - d["뒤판"]
    return d


OF = {"왼쪽 바퀴": ("A", wheel_local), "작은 기어": ("B", small_local), "손잡이 기어": ("C", driver_local), "손잡이 판": ("C", crank_local), "링크": ("link", link_local), "뒤 팔": ("arm", arm_back), "앞 팔": ("arm", arm_front),
      "오른쪽 축 꼬치": ("C", lambda: side_sk(SK_D).translate((-EC + KX, 0.0, CZ_D))), "핀 꼬치": ("arm", lambda: _cyl(SKR, PIN_Z, PIN_Z + SK_P, LB, 0.0, 32))}


def movers(deg):
    p = pose(deg)
    return {n: _place(f(), p[g][0], *p[g][1]) for n, (g, f) in OF.items()}


def all_solids(deg):
    return {**movers(deg), **statics()}


def _crop(m, o, g=6.0):
    """m 에서 o 의 둘레 상자(g 만큼 넓힘) 안만 남김: 겹침은 그대로이고 셈만 빨라짐"""
    b = o.bounding_box()
    return m ^ mf.Manifold.cube(tuple(b[i + 3] - b[i] + 2 * g for i in range(3))).translate(tuple(b[i] - g for i in range(3)))


def overlaps(d, first=True):
    """모든 쌍의 겹침 최댓값. first = False 면 함께 도는 쌍은 건너뜀(첫 자세에서 봄)"""
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if (p in STATIC and q in STATIC and "받침판" not in (p, q)) or (not first and (p in STATIC and q in STATIC or OF.get(p, (1,))[0] == OF.get(q, (2,))[0])):
            continue
        if _bb_hit(d[p], d[q]):
            v = hit(_crop(d[p], d[q], 0.5), _crop(d[q], d[p], 0.5))
            if v > worst:
                worst, who = v, f"{p}~{q}"
    return worst, who


def nominal_overlaps(j=0, m=1, n=240):
    """한 바퀴를 n 자세로(m 토막 가운데 j 번째)"""
    worst, who = 0.0, ""
    for i in range(j, n, m):
        v, w = overlaps(all_solids(360.0 * i / n), i == j)
        if v > worst:
            worst, who = v, f"{w}({360.0 * i / n:.1f}도)"
    return worst, who, n


# ═════════════════ 맞물림(실제 입체를 자른 단면으로) ═════════════════
TH = np.arange(0.0, 360.0, 0.5)                    # 온 주기를 0.5도마다
FAT = ((0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3), (0.2, -0.2), (-0.2, 0.2))      # 출력 오차: (세 기어의 윤곽이 저마다 한쪽으로 통통해진 양, 맞물린 두 기어의 축 사이(두 막대)가 길어진 양)


@lru_cache(None)
def sections():
    """기어 셋의 이 높이 단면(입체를 자름)"""
    return {k: Polygon(_big(K.D.man_slice(f(), ZG - 1.0)).exterior) for k, f in (("A", wheel_local), ("B", small_local), ("C", driver_local))}


def _cr(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def _un(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def _turn(v, a):
    c, s = np.cos(a), np.sin(a)
    return np.stack([c * v[..., 0] - s * v[..., 1], s * v[..., 0] + c * v[..., 1]], -1)


def gear_pair(g1, g2, t1, c1, t2, c2):
    """맞물린 두 윤곽(g1 이 미는 쪽)의 자세마다: g2 를 제 각 t2 에서 양쪽으로 돌려 처음 닿는 각(라디안: 뒤, 앞), 못 도는가, 닿는 점과 g1 → g2 방향 [뒤에서 닿을 때, 앞에서 닿을 때].
    g1 의 좌표에서 봄. g2 가 앞(+)으로 돌아 닿는 면은 g1 이 g2 를 뒤(-)로 미는 면"""
    shapely.prepare(g1)
    xy, n = shapely.get_coordinates(orient(g2).exterior), len(t1)
    d = _turn(c2 - c1, -t1)

    def lines(dt):
        return shapely.linestrings(_turn(np.broadcast_to(xy, (n,) + xy.shape), (t2 + dt - t1)[:, None]) + d[:, None])
    bad, ends, out = shapely.intersects(g1, lines(np.zeros(n))), [], []
    for s in (-1.0, 1.0):
        lo, hi = np.zeros(n), np.full(n, 0.16)
        for x in np.arange(0.01, 0.161, 0.01):                       # 처음 닿는 곳이 든 칸
            h = shapely.intersects(g1, lines(np.full(n, s * x)))
            hi = np.where(h & (hi > x), x, hi)
        lo = hi - 0.01
        for _ in range(14):
            m = (lo + hi) / 2
            h = shapely.intersects(g1, lines(s * m))
            lo, hi = np.where(h, lo, m), np.where(h, m, hi)
        ends.append(s * lo)
        z = shapely.get_coordinates(shapely.shortest_line(g1, lines(s * (lo - 2e-4)))).reshape(-1, 2, 2)      # 아주 조금(0.005 mm) 뗀 채 가장 가까운 두 점
        out.append((_turn(z[:, 0], t1) + c1, _un(_turn(z[:, 1] - z[:, 0], t1))))
    return dict(bad=bad, back=ends[0], fore=ends[1], p=[o[0] for o in out], u=[o[1] for o in out])


@lru_cache(None)
def geo(i=0, step=1):
    """FAT[i] 일 때 TH[::step] 자세마다: 움직임(kin), 도는 빠르기(손잡이 1 에), 맞물린 두 곳(손잡이 기어 → 작은 기어, 작은 기어 → 왼쪽 바퀴)의 닿는 점과 방향"""
    e, dl = FAT[i]
    th = TH[::step]
    k, h = kin(th, dl), 0.05
    a, b = kin(th - h, dl), kin(th + h, dl)
    w = {q: (b[q] - a[q]) / (2 * h * DEG) for q in ("a", "b", "al", "ga")}
    w["a"], w["b"] = (np.mod(b[q] - a[q] + math.pi, TAU) - math.pi for q in ("a", "b"))
    w["a"], w["b"] = w["a"] / (2 * h * DEG), w["b"] / (2 * h * DEG)
    v = {q: (b[q] - a[q]) / (2 * h * DEG) for q in ("B", "C")}
    s = {q: (g.buffer(e) if e else g).simplify(0.002) for q, g in sections().items()}
    m1 = gear_pair(s["C"], s["B"], k["c"], k["C"], k["b"], k["B"])
    m2 = gear_pair(s["B"], s["A"], k["b"], k["B"], k["a"], k["A"])
    return dict(k=k, w=w, v=v, dl=dl, m1=m1, m2=m2, n=len(th), th=th)


def fat_gap(e=0.3, step=1):
    """윤곽이 e 씩 통통할 때 맞물린 두 곳의 이 사이에 남는 가장 좁은 틈(mm), 손잡이 step 도마다"""
    q = {k: g.buffer(e) for k, g in sections().items()}
    out = 9.0
    for a in range(0, 360, step):
        p = pose(a)
        w = {k: put(q[k], *p[k]) for k in "ABC"}
        out = min(out, w["A"].distance(w["B"]), w["B"].distance(w["C"]))
    return out


@lru_cache(None)
def play_deg():
    """세 기어 사이에서 헛도는 양(도): (손잡이 기어 → 작은 기어의 최대, 작은 기어 → 왼쪽 바퀴의 최대, 손잡이를 붙잡고 왼쪽 바퀴가 앞뒤로 모두 노는 양의 최대)"""
    g = geo()
    a, b = (g[m]["fore"] - g[m]["back"] for m in ("m1", "m2"))
    return float(a.max() / DEG), float(b.max() / DEG), float((b + a * ZB / ZA).max() / DEG)


# ═════════════════ 힘(평면 평형, 모든 접촉 같은 마찰) ═════════════════
@lru_cache(None)
def mass():
    """부품마다 (꽉 찬 그램, 무게중심 x, y(자기 원점), 자기 원점 둘레 관성 모멘트 g mm2)"""
    out = {}
    for k, f in (("A", wheel_local), ("B", small_local), ("C", lambda: driver_local() + crank_local()), ("link", link_local), ("arm", lambda: arm_back() + arm_front())):
        q = K.to_mesh(f())
        c = q.center_mass
        out[k] = (q.volume * RHO + 0.6, c[0], c[1], float(q.moment_inertia[2][2]) * RHO + q.volume * RHO * (c[0] ** 2 + c[1] ** 2))
    return out


def body_loads(g, rps=0.0):
    """부품 무게와 1초 rps 바퀴로 돌 때 빨라졌다 느려졌다 하는 데 드는 힘: 부품 → (힘, 자기 회전 중심 둘레의 돌림힘). 회전 중심: A 축, B 핀, C 벗어난 축, 링크 핀, 팔 왼쪽 축"""
    w1, h, out = TAU * rps, 0.25, {}
    ks = [kin(g["th"] + x, g["dl"]) for x in (-h, 0.0, h)]
    ang, org = {"A": "a", "B": "b", "C": "c", "link": "ga", "arm": "al"}, {"A": "A", "B": "B", "C": "C", "link": "C", "arm": "A"}
    k = ks[1]
    piv = {"A": k["A"], "B": k["B"], "C": np.broadcast_to(DP, k["C"].shape), "link": k["B"], "arm": k["A"]}
    near = lambda z: np.mod(z + math.pi, TAU) - math.pi   # noqa: E731
    for q, (m, x, y, J) in mass().items():
        c = [_turn(np.array([[x, y]]), z[ang[q]]) + z[org[q]] for z in ks]
        acc = (c[0] - 2 * c[1] + c[2]) / (h * DEG) ** 2 * w1 ** 2                 # 빨라짐 mm/s2
        a = [z[ang[q]] for z in ks]
        al = (near(a[2] - a[1]) - near(a[1] - a[0])) / (h * DEG) ** 2 * w1 ** 2      # 도는 빨라짐 rad/s2
        F = m * 1e-3 * np.array([0.0, -9.81]) - m * 1e-6 * acc
        out[q] = (F, _cr(c[1] - piv[q], F) - (J - m * (x * x + y * y)) * 1e-6 * al)
    return out


def solve(g, mu, s, loads, it=160):
    """손잡이를 s(+1 앞 = 시계 반대, -1 거꾸로) 쪽으로 돌릴 때, 부품마다 바깥 힘 loads = {부품: (힘, 회전 중심 둘레 돌림힘)} 을 이기는 평형. 마찰은 모두 도는 것을 막는 쪽.
    돌려줌: 손이 내야 할 돌림힘 mh(축 D 둘레, 손 때문에 축에 생기는 마찰은 뺌), 이가 미는 힘 n1·n2, 핀이 받는 G(작은 기어), 링크 힘 fl, 두 축의 힘, 앞 팔의 몫 f2, 수렴했는가"""
    k, w, v = g["k"], g["w"], g["v"]
    A_, B, C, n = k["A"], k["B"], k["C"], len(k["c"])
    D_ = np.broadcast_to(DP, C.shape)
    z2, z1 = np.zeros((n, 2)), np.zeros(n)
    L = {q: loads.get(q, (z2, z1)) for q in ("A", "B", "C", "link", "arm")}
    sg = {q: np.sign(s * x) for q, x in (("A", w["a"]), ("BA", w["b"] - w["al"]), ("LA", w["ga"] - w["al"]), ("LC", w["ga"] - 1.0), ("arm", w["al"]))}
    rate = {"A": (A_, w["a"], z2), "B": (B, w["b"], v["B"]), "C": (D_, np.ones(n), z2)}
    vel = lambda q, p: s * (rate[q][2] + rate[q][1][:, None] * np.stack([-(p - rate[q][0])[:, 1], (p - rate[q][0])[:, 0]], 1))   # noqa: E731
    ds = []                                                      # 맞물린 두 곳, 두 면마다 미는 방향(마찰까지)
    for m, x, y in (("m1", "C", "B"), ("m2", "B", "A")):
        for f in (0, 1):
            p, u = g[m]["p"][f], g[m]["u"][f]
            r = vel(y, p) - vel(x, p)
            ds.append((p, u - mu * _un(r - (r * u).sum(1)[:, None] * u)))
    tA = tB = tLB = tLC = tR = tD = z1
    ul = _un(C - B)
    pl = np.stack([-ul[:, 1], ul[:, 0]], 1)
    ua = _un(B - A_)
    pick = lambda q, r, cen: (lambda n0, n1: (np.where((n0 > 0) & ((n1 <= 0) | (n0 < n1)), n0, 0.0), np.where((n1 > 0) & ((n0 <= 0) | (n1 < n0)), n1, 0.0), ((n0 <= 0) & (n1 <= 0) & (np.abs(q) > 1e-9))))(-q / _cr(r[0][0] - cen, r[0][1]), -q / _cr(r[1][0] - cen, r[1][1]))   # noqa: E731
    for i in range(it):
        a0, a1, b2 = pick(L["A"][1] - sg["A"] * tA, ds[2:], A_)
        N2 = a0[:, None] * ds[2][1] + a1[:, None] * ds[3][1]
        mB = L["B"][1] - sg["BA"] * tB - a0 * _cr(ds[2][0] - B, ds[2][1]) - a1 * _cr(ds[3][0] - B, ds[3][1])
        c0, c1, b1 = pick(mB, ds[:2], B)
        N1 = c0[:, None] * ds[0][1] + c1[:, None] * ds[1][1]
        G = N1 - N2 + L["B"][0]
        t = -(L["link"][1] - sg["LA"] * tLB - sg["LC"] * tLC) / LB
        side = t[:, None] * pl                                    # 링크를 옆으로 미는 몫(두 고리의 마찰과 링크에 걸린 짐)
        R = G + side + L["link"][0]
        M0 = L["arm"][1] + LB * _cr(ua, R) + sg["BA"] * tB + sg["LA"] * tLB - sg["arm"] * tR
        l_ = -M0 / (LB * _cr(ua, ul))
        Fc = l_[:, None] * ul + side                              # 기어(둥근 판)가 링크에 주는 힘
        Q = Fc + L["link"][0]                                     # 링크가 핀에 주는 힘
        Fp = G + Q + L["arm"][0]
        FA = N2 + L["A"][0]
        FD = L["C"][0] - N1 - Fc
        mc = L["C"][1] - c0 * _cr(ds[0][0] - DP, ds[0][1]) - c1 * _cr(ds[1][0] - DP, ds[1][1]) - _cr(C - DP, Fc) + sg["LC"] * tLC - s * tD
        f2 = (G * (ZG - YB) + (Q + L["arm"][0]) * (ZL - YB)) / (YF - YB)      # 앞 팔이 맡는 몫(핀 꼬치를 두 팔이 양 끝에서 받침)
        nm = lambda q: np.linalg.norm(q, axis=1)   # noqa: E731
        new = [mu * RPA * nm(FA), mu * RQ * nm(G), mu * RQ * nm(Q), mu * RS * nm(Fc), mu * RPA * (nm(f2) + nm(Fp - f2)), mu * RPD * nm(FD)]
        old = [tA, tB, tLB, tLC, tR, tD]
        er = max(np.abs(x - y) for x, y in zip(map(np.max, new), map(np.max, old)))
        gone = sum(np.abs(x - y) for x, y in zip(new, old)) > 1e-3 * (1 + sum(new))
        tA, tB, tLB, tLC, tR, tD = (0.5 * x + 0.5 * y for x, y in zip(new, old))
        if er < 1e-7 or not np.isfinite(er) or er > 1e9:
            break
    return dict(mh=-mc, n1=c0 + c1, n2=a0 + a1, N1=N1, N2=N2, G=G, fl=Fc, Q=Q, Fp=Fp, FA=FA, FD=FD, f2=f2, side=t, bad=gone | b1 | b2 | ~np.isfinite(mc))


def out_load(g, s, q):
    """왼쪽 바퀴의 이끝에서 도는 것을 막는 q 뉴턴 짐"""
    return {"A": (np.zeros((g["n"], 2)), -np.sign(s * g["w"]["a"]) * q * (RA + HA))}


def add_loads(*ds):
    out = {}
    for d in ds:
        for q, (f, m) in d.items():
            a = out.get(q, (0.0, 0.0))
            out[q] = (a[0] + f, a[1] + m)
    return out


def hand_den(mu, z, deg, axial):
    """손 1 N 이 돌리는 데 남기는 돌림힘(n211 과 같은 셈). 접선에서 deg 만큼 비스듬(axial: 앞뒤로, 아니면 축 쪽으로)"""
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    arm = math.hypot(max(z - DT, 0.0) * c, CR * s) + RPD * (c + s) if axial else max(z - DT, 0.0) + RPD
    mid = (P0 + DT) / 2                                         # 손잡이 판 혼자 기둥에 기대는 것으로 봄(손잡이 기어의 구멍은 도움으로 안 침)
    edge = 2 * RPD * (abs(z - mid) if not axial else math.hypot((z - mid) * c, CR * s)) / (DT - P0) + (PAD_D * s if axial else 0.0)
    return CR * c - mu * max(arm, edge)


HANDS = [(z, d, ax) for z in (Z_NEAR, Z_HAND) for d, ax in ((0.0, False), (15.0, False), (15.0, True))]


def hand_need(mu, q=0.0, rps=0.0, i=0, hs=HANDS, w=1.0):
    """왼쪽 바퀴 이끝에 q 뉴턴 짐, 부품 무게, 1초 rps 바퀴일 때 손 힘(앞, 거꾸로)의 최댓값. 막히면 None. w = 무게를 꽉 찬 것의 몇 배로 볼까"""
    den, g, out = min(hand_den(mu, *h) for h in hs), geo(i), []
    for s in (1, -1):
        r = solve(g, mu, s, add_loads({b: (v[0] * w, v[1] * w) for b, v in body_loads(g, rps).items()}, out_load(g, s, q)))
        out.append(None if den <= 0 or r["bad"].any() else max(float((s * r["mh"]).max()), 0.0) / den)
    return out


def _bis(f):
    lo, hi = 0.05, 4.0
    while hi - lo > 2e-3:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) else (lo, m)
    return lo


def lock_mu(i=0):
    """잠기기 시작하는 마찰: 왼쪽 바퀴에 짐만 걸고(부품 무게 없이) 손잡이 쪽에서 돌릴 때, 어느 자세에서든 평형이 사라지거나 손이 더 안 밀어도 되는 척도로 바뀌기 시작하는 마찰 (앞, 거꾸로, 못 도는 자세 수)"""
    g, out = geo(i), []
    for s in (1, -1):
        def ok(m):
            r = solve(g, m, s, out_load(g, s, 1.0), 400)
            return not r["bad"].any() and bool((s * r["mh"] > 0).all())
        out.append(_bis(ok))
    return out[0], out[1], int(g["m1"]["bad"].sum() + g["m2"]["bad"].sum())


def lock_hands():
    return [_bis(lambda m, h=h: hand_den(m, *h) > 0) for h in HANDS]


# ═════════════════ 손가락 자리와 끼임 ═════════════════
@lru_cache(None)
def _ring_fill(p):
    """앞 팔의 두 턱이 앉는 자리(팔 자신이 메움)"""
    return unary_union([put(circ(PAD_A, n=96), p[0], p[1]), put(circ(SEAT_B + 0.6, (LB, 0.0), 96), p[0], p[1])])


def arm_grip(part=0, m=1, inset=1.0):
    """앞 팔 뒤에 손가락을 걸어 앞으로 당길 수 있나. (팔 바로 뒤가 1 mm 안에서 막힌 넓이의 몫의 최솟값, 그 틈, 대어 본 자리 수, 입체로 본 자리 수, 팔의 둘레 안쪽으로 inset 넘게 팔 뒤에 걸 수 있는 자리 수)
    손가락 끝: 가는 손가락 10 이 7.5 까지 눌리고 살이 0.3 더 눌린 공(반지름 3.45). 손잡이 6도마다, 팔 둘레 1 mm 마다, 둘레의 안팎과 깊이로 0.5 mm 마다. 뻔히 다른 부품에 박히는 자리는 평면 셈으로 먼저 거름"""
    r, cov, tried, solid, hook = 3.45, 1.0, 0, 0, 0
    plan = bar_plan(AR, AB).difference(circ(RPA + CNA + 1.4))
    inner = K.prism(plan.buffer(-inset), N1 - 2.0, F0 - 0.01)      # 팔 바로 뒤: 이보다 깊은 곳은 링크나 바퀴의 뒤라서 팔에 못 닿음
    lines = [bar_plan(AR, AB).buffer(o).exterior if o else bar_plan(AR, AB).exterior for o in np.arange(-3.0, r + 0.01, 0.5)]
    C0 = np.concatenate([shapely.get_coordinates(shapely.line_interpolate_point(q, np.arange(0.0, q.length, 1.0))) for q in lines])
    z = np.arange(Z_BASE + r, F0 + 0.01, 0.5)
    for a in list(range(0, 360, 6))[part::m]:
        d, p = all_solids(a), pose(a)["arm"]
        layer = [(K.D.man_slice(d[q], h), z0, z1) for q, h, z0, z1 in (("왼쪽 바퀴", N1 - 1.5, G1, N1), ("링크", N1 - 0.05, N1 - 1.0, N1), ("왼쪽 바퀴", G1 - 1.0, G0, G1), ("작은 기어", G1 - 1.0, G0, G1), ("손잡이 기어", G1 - 1.0, G0, G1), ("앞 팔", F1 - 1.0, F0, F1))]
        me, near = put(plan, p[0], p[1]), unary_union([K.D.man_slice(d[q], N1 - 0.05) for q in ("왼쪽 바퀴", "링크")] + [_ring_fill(p)])
        cov = min(cov, me.intersection(near).area / me.area)
        c = shapely.get_coordinates(affinity.translate(affinity.rotate(shapely.multipoints(C0), p[0], origin=(0, 0)), *p[1]))
        ok = np.ones((len(c), len(z)), bool)
        for g, z0, z1 in layer:
            far = shapely.distance(shapely.points(c), g)
            ok &= far[:, None] >= np.sqrt(np.maximum(0.0, r * r - np.maximum(0.0, np.maximum(z0 - z, z - z1)) ** 2))[None] - 0.05
        tried += ok.size
        i, k = np.nonzero(ok)
        if len(i):
            whole, shade = mf.Manifold.batch_boolean(list(d.values()), mf.OpType.Add).simplify(0.02), _place(inner, p[0], *p[1])
            in_ = shapely.distance(shapely.points(c[i]), put(plan.buffer(-inset), p[0], p[1])) < r
            for x, y, h in zip(c[i][in_, 0], c[i][in_, 1], z[k][in_]):
                ball = mf.Manifold.sphere(r, 24).translate((float(x), float(y), float(h)))
                solid += 1
                hook += hit(ball, shade) > 1e-3 and hit(ball, whole) <= 2e-3
    return cov, F0 - N1, tried, solid, hook


def finger_scan():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리(손잡이가 선 판의 앞면까지)"""
    best, who = 40.0, ""
    for a in range(0, 360, 10):
        d, p = all_solids(a), pose(a)["C"]
        x, y = polar(HX, p[0], p[1])
        fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, x, y, 48)
        d["손잡이 판"] = d["손잡이 판"] - _cyl(HAN_R + 0.05, P1 + 0.001, HTOP + 1, x, y, 96)
        for k, m in d.items():
            if _bb_hit(fz, m, best):
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who


def nip_bodies(grow=0.0):
    """이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이). 뒤에 가려진 윤곽도 빼지 않음"""
    o = outlines()
    d = {"왼쪽 바퀴": ("A", o["A"], G1), "왼쪽 단": ("A", circ(COV_A), N1), "작은 기어": ("B", o["B"], G1), "손잡이 기어": ("C", o["C"], G1), "손잡이 판": ("C", o["plate"], P1), "판의 통": ("C", circ(HUB_D, (-EC, 0.0)), DT), "손잡이": ("C", circ(HAN_R, (HX, 0.0)), HTOP),
         "링크": ("link", o["link"], N1), "팔": ("arm", o["arm"], F1), "핀 꼬치": ("arm", circ(SKR, (LB, 0.0)), PIN_Z + SK_P),
         "왼쪽 축 꼬치": ("fix", box(AX[0] - SK_A / 2, AX[1] - SKR, AX[0] + SK_A / 2, AX[1] + SKR), CZ_A + SKR), "받침판": ("fix", base_plan(), Z_BASE), "왼쪽 턱": ("fix", circ(PAD_A, AX), Z_PA), "오른쪽 턱": ("fix", circ(PAD_D, DX), Z_PD),
         "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), TIP)}
    return {k: (g, (q.buffer(grow) if grow else q).simplify(0.02), z) for k, (g, q, z) in d.items()}


MU_MIN, STIFF, OPEN_MAX, SQUEEZE, FINE = 0.2, 2.0, 90.0, 12.0, 0.1      # 공통 셈법(scratch/pinch/PINCH-METHOD.txt)의 상수


def rim(g, h):
    """둘레 점, 바깥쪽 방향, 고리 번호. 간격 h 는 12 mm 손가락 가운데가 지나는 길로 잼(볼록한 모서리에서는 점은 그대로, 방향만 돎)"""
    P, N, R = [], [], []
    for r in [r for q in getattr(g, "geoms", [g]) if not q.is_empty for q in [orient(q)] for r in (q.exterior, *q.interiors)]:
        c = shapely.get_coordinates(r)
        c = c[:-1][np.linalg.norm(np.diff(c, axis=0), axis=1) > 1e-6]
        t = np.roll(c, -1, axis=0) - c
        ln, an = np.linalg.norm(t, axis=1), np.arctan2(t[:, 1], t[:, 0])
        turn = np.maximum((np.roll(an, -1) - an + math.pi) % (2 * math.pi) - math.pi, 0.0)      # 변 i 끝 꼭짓점에서 도는 각
        e = np.concatenate([[0.0], np.cumsum(np.stack([ln, SQUEEZE / 2 * turn], 1).ravel())])
        s = (np.arange(max(8, int(e[-1] / h))) + 0.5) * e[-1] / max(8, int(e[-1] / h))
        k = np.searchsorted(e, s, side="right") - 1
        i, on, u = k // 2, k % 2 == 0, s - e[k]
        a = an[i] + np.where(on, 0.0, u / (SQUEEZE / 2))
        P.append(np.where(on[:, None], c[i] + t[i] / ln[i][:, None] * u[:, None], np.roll(c, -1, axis=0)[i]))
        N.append(np.stack([np.sin(a), -np.cos(a)], 1))
        R.append(np.full(len(s), len(R)))
    return np.concatenate(P), np.concatenate(N), np.concatenate(R)


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D, pairs=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    pairs: 주면 이 짝(frozenset 의 모임)만 봄(덮는 몸은 모두 그대로)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    G, E, mv = {}, {}, {}
    for nm, (gr, g, _) in bodies.items():
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), rim(g, fine)
        far = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 8.0
        mv[nm] = np.abs((np.roll(A[gr], -1) - A[gr] + math.pi) % (2 * math.pi) - math.pi) * far + np.linalg.norm(np.roll(C[gr], -1, axis=0) - C[gr], axis=1)
    dist = lambda q, g: shapely.distance(shapely.points(q), g)   # noqa: E731
    B = {nm: shapely.bounds(g) for nm, g in G.items()}
    O_ = {nm: shapely.get_coordinates(shapely.centroid(g)) for nm, g in G.items()}
    R_ = {nm: float(np.max(np.linalg.norm(shapely.get_coordinates(g[0]) - O_[nm][0], axis=1))) + 0.02 for nm, g in G.items()}

    def dist_far(q, nm, k, far):
        """dist 와 같되, 둘러싼 네모나 원만으로 far 보다 먼 것이 뻔한 점은 그 (실제보다 작은) 거리로 갈음: 0 을 지나는 곳의 값은 그대로"""
        bb = B[nm][k]
        d = np.maximum(np.hypot(np.maximum(np.maximum(bb[0] - q[:, 0], q[:, 0] - bb[2]), 0), np.maximum(np.maximum(bb[1] - q[:, 1], q[:, 1] - bb[3]), 0)), np.hypot(*(q - O_[nm][k]).T) - R_[nm])
        i = d <= far
        d[i] = dist(q[i], G[nm][k])
        return d

    def at(nm, k, j, d):
        """k 자세에서 둘레 점 j 의 바깥쪽 d 만큼 떨어진 자리"""
        a, c = A[bodies[nm][0]][k], C[bodies[nm][0]][k]
        q = E[nm][0][j] + np.asarray(d, float)[..., None] * E[nm][1][j]
        co, si = np.cos(a), np.sin(a)
        return np.stack([co * q[..., 0] - si * q[..., 1] + c[..., 0], si * q[..., 0] + co * q[..., 1] + c[..., 1]], -1)

    def carry(nm, k, k2, q):
        """몸 nm 에 붙은 점 q 가 k → k2 에서 가는 자리"""
        g = bodies[nm][0]
        co, si, r = np.cos(A[g][k2] - A[g][k]), np.sin(A[g][k2] - A[g][k]), q - C[g][k]
        return np.stack([co * r[:, 0] - si * r[:, 1], si * r[:, 0] + co * r[:, 1]], 1) + C[g][k2]

    def closing(a, b, k, k2, j, d):
        """지름 d 로 눌린 채 가 에 붙어 있는 손가락에 k → k2 에서 나 의 면이 (다가온 거리, 스친 거리), 두 면이 벌어진 각의 cos"""
        c = at(a, k, j, d / 2)
        q = shapely.get_coordinates(shapely.shortest_line(shapely.points(c), G[b][k]))[1::2]
        u = (q - c) / np.maximum(np.linalg.norm(q - c, axis=1), 1e-9)[:, None]
        rel = carry(b, k, k2, q) - carry(a, k, k2, q)
        cs = np.clip(((c - at(a, k, j, 0 * d)) * u).sum(1) / (d / 2), -1.0, 1.0)
        return d / 2 - dist(at(a, k2, j, d / 2), G[b][k2]), np.linalg.norm(rel - (rel * u).sum(1)[:, None] * u, axis=1), cs
    fric = lambda cs: np.maximum(mu, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731  tan(벌어진 각 / 2)
    half, S, stride, out = squeeze / 2, 8, max(1, round(step / fine)), {}

    def slack(a, b, J, near, cum):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히)"""
        f, kc = np.full((n, len(J)), 50.0), np.arange(0, n, S)
        far = 2.0 * S * float(np.max(np.diff(cum)))               # 두 몸이 이보다 멀면 0 을 지날 수 없음: 두 몸 사이 거리로 갈음(답은 같음)
        co = [np.full(len(J), near[k] - 2 * half) if near[k] - 2 * half > far else dist_far(at(a, k, J, np.full(len(J), half)), b, k, far + half) - half for k in kc]
        for i, k in enumerate(kc):
            e = min(k + S, n)
            f[k:e] = co[i]
            c1 = co[(i + 1) % len(kc)] if e < n or cyclic else np.zeros(len(J))
            todo = [(k, e, co[i], c1, np.arange(len(J)))]
            while todo:                                           # 반씩 나눠, 0 을 지날 수 있는 토막만 더 잼(0 을 지나는 곳의 값은 다 잰 것과 같음)
                k0, k1, f0, f1, jj = todo.pop()
                near0 = np.minimum(np.abs(f0), np.abs(f1)) < cum[k1] - cum[k0] + 1e-6
                jj, f0, f1, q = jj[near0], f0[near0], f1[near0], (k0 + k1) // 2
                if len(jj) and k1 - k0 > 1:
                    v = dist_far(at(a, q, J[jj], np.full(len(jj), half)), b, q, half + far) - half
                    f[q:k1, jj] = v
                    todo += [(k0, q, f0, v, jj), (q, k1, v, f1, jj)]
        return f

    def alive(a, b, J):
        """가와 함께 움직이는 몸(가 자신도)이 막아 지름 16 이 늘 못 들어가는 자리가 아닌가: 자세가 달라져도 같으므로 한 번만 잼"""
        tip = min(bodies[a][2], bodies[b][2])
        p0, live = at(a, 0, J, np.full(len(J), fing / 2)), np.ones(len(J), bool)
        for o in [a] + [o for o in bodies if cover and bodies[o][2] >= tip and o not in (a, b) and bodies[o][0] == bodies[a][0]]:
            live[live] = dist(p0[live], G[o][0]) >= fing / 2 - 0.3
        return live

    def look(a, b, J, f, rec, live):
        tip = min(bodies[a][2], bodies[b][2])
        obs = [a] + [o for o in bodies if cover and bodies[o][2] >= tip and o not in (a, b)]
        ds, cand = travel(bodies[a][0], bodies[b][0]), []
        same = [o for o in obs if bodies[o][0] == bodies[a][0]]      # 이들은 alive 에서 이미 봄
        obs = [o for o in obs if o not in same]
        for dr in dirs:
            nx = np.roll(f, -dr, axis=0)
            k, j = np.nonzero((f > 0) & (nx <= 0) & live)
            if not cyclic:
                q = (k + dr >= 0) & (k + dr < n)
                k, j = k[q], j[q]
            if len(k):
                _, vt, cs = closing(a, b, k, (k + dr) % n, J[j], np.full(len(k), squeeze))
                w, vn = HAND * ds[k if dr == 1 else k - 1], np.maximum(f[k, j] - nx[k, j], 1e-9)
                cand += [c for c in zip((w / (vn + fric(cs) * vt)).tolist(), k.tolist(), j.tolist(), [dr] * len(k), (w / vn).tolist(), (w / np.hypot(vn, vt)).tolist(), np.degrees(np.arccos(cs)).tolist()) if c[-1] <= open_max]
        hits = []
        for v, k, j, dr, rate, arm, ang in sorted(cand, reverse=True):
            if v <= rec["F"]:
                break                                             # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
            c = at(a, np.array(k), J[j], half)
            cov = [o for o in obs + same if first and o != a and frozenset((a, o)) not in skip and G[o][k].distance(shapely.points(c)) < half - 0.3]
            if cov:                                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                if audit is not None:
                    audit.append((a, b, cov, k, J[j], dr, v, ang))
                continue
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            def fits(bk):
                """그 자세들에서 지름 16 손가락이 들어가나"""
                p16, got = at(a, bk, np.full(len(bk), J[j]), np.full(len(bk), fing / 2)), np.ones(len(bk), bool)
                for o in [b] + obs:
                    i, lim = np.nonzero(got)[0], fing / 2 - (0.0 if o == b else 0.3)
                    if len(i):                                    # 둘러싼 네모에서 이미 먼 자리는 거리를 안 재도 됨
                        bb, q = B[o][bk[i]], p16[i]
                        i = i[np.hypot(np.maximum(np.maximum(bb[:, 0] - q[:, 0], q[:, 0] - bb[:, 2]), 0), np.maximum(np.maximum(bb[:, 1] - q[:, 1], q[:, 1] - bb[:, 3]), 0)) < lim + 1e-6]
                    if len(i):
                        got[i] = dist(p16[i], G[o][bk[i]]) >= lim
                return got

            def press(bk):
                """그 자세들에서 누르는 힘의 최솟값, 길"""
                jj, lo, hi = np.full(len(bk), J[j]), np.full(len(bk), squeeze), np.full(len(bk), fing)
                for _ in range(12):                               # 자세마다 손가락이 눌려 있는 지름
                    m = (lo + hi) / 2
                    ok = dist(at(a, bk, jj, m / 2), G[b][bk]) >= m / 2 - 1e-7
                    lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
                x, nxt = (fing - hi) / (fing - squeeze), (bk + dr) % n
                vn, vt, cs = closing(a, b, bk, nxt, jj, lo)
                w = HAND * ds[bk if dr == 1 else (bk - 1) % n]
                q = (vn > 1e-6) & (x > 1e-3) & (bk != k)
                return float((w[q] / (x[q] ** stiff * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else 9e9, np.stack([bk, lo, vn, vt, w, np.degrees(np.arccos(cs))], 1)
            # 가까운 자세부터 스물넷씩 거슬러 감. 길의 최솟값이 이미 이 짝의 큰 값보다 작으면 더 안 봄(답은 한꺼번에 볼 때와 같음)
            F, path, end = v, [], -1
            for i0 in range(0, len(back), 24):
                got = fits(back[i0:i0 + 24])
                end = i0 + int(np.argmax(got)) + 1 if got.any() else -1            # 마지막으로 들어갈 수 있던 자세까지
                if i0 == 0:
                    v0, w0 = press(back[:end if end > 0 else 24])
                    F, path = min(F, v0), [w0]
                if end > 0 or F <= rec["F"]:
                    break
            for i0 in range(24, end, 24):
                if F > rec["F"]:
                    v0, w0 = press(back[i0:min(i0 + 24, end)])
                    F = min(F, v0)
                    path.append(w0)
            if end < 0 or F <= rec["F"]:
                continue                                          # 지름 16 손가락이 들어간 적이 없거나, 더 세지 않음
            rec["rate"], rec["armmax"] = max(rec["rate"], rate), max(rec["armmax"], arm)
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.concatenate(path)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or (pairs is not None and frozenset((a, b)) not in pairs) or not (mv[a].any() or mv[b].any()):
            continue
        near = shapely.distance(G[a], G[b])
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(mv[a] + mv[b])]), len(E[a][0]), E[a][2]
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J, near, cum)
        hits = look(a, b, J, f, rec, alive(a, b, J))
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            J2 = J2[alive(a, b, J2)]
            if len(J2):
                look(a, b, J2, slack(a, b, J2, near, cum), rec, np.ones(len(J2), bool))
    return {k: v for k, v in out.items() if v["F"] > 0}


PIN_SEG, PIN_LEN = 4, 540                          # 끼임 셈을 나누는 토막: 90도마다 시작, 토막 하나는 0.25도 곱하기 540 = 135도(45도씩 겹침)


def pinch_part(j, grow=0.0, thin=False, rule=False, audit=None):
    """공통 셈법(정역학)으로 잰 손가락 끼임, j 번째 토막: 손잡이 0.25도마다, 윤곽 0.5 mm 마다, 두 방향. thin = 가는 손가락(지름 10 에서 7.5 까지).
    rule False: 다른 부품이 먼저 덮은 자리도, 벌어진 각이 90도를 넘는 자리도(180도까지) 빼지 않음. True: COVERED 와 PUSHED 의 짝만 공통 셈법의 두 예외(이미 덮인 자리, 90도 넘게 벌어져 밀려나는 자리)를 넣어 다시 셈"""
    k = kin((np.arange(PIN_LEN) + j * 1440 // PIN_SEG) * 0.25)
    key = {"A": ("a", "A"), "B": ("b", "B"), "C": ("c", "C"), "link": ("ga", "C"), "arm": ("al", "A")}
    where = lambda g, i: (0.0, (0.0, 0.0)) if g == "fix" else (float(k[key[g][0]][i]), tuple(k[key[g][1]][i]))   # noqa: E731
    kw = dict(fing=10.0, squeeze=7.5) if thin else {}
    kw.update(dict(pairs={frozenset(q) for q in COVERED + (PUSHED,)}, audit=audit) if rule else dict(cover=False, first=False, open_max=180.0))
    return pinch_ref(nip_bodies(grow), where, PIN_LEN, lambda a, b: np.full(PIN_LEN, CR * 0.25 * DEG), step=0.5, cyclic=False, **kw)


def pinch_json(j, grow=0.0, thin=False):
    """(예외 없는 셈, 두 예외를 넣은 셈, 덮여서 뺀 자리의 수, 그 가운데 가장 큰 값): 셈마다 [(가, 나, 힘, 손잡이 각, 벌어진 각, 눌리는 동안의 가장 좁은 벌어진 각)] 짝마다 가장 센 자리"""
    au = []
    rows = lambda d: [[*q, v["F"], ((v["at"][0] + j * 1440 // PIN_SEG) * 0.25) % 360, v["ang"], min([v["ang"]] + [float(w[5]) for w in v["path"]])] for q, v in d.items()]   # noqa: E731
    return rows(pinch_part(j, grow, thin)), rows(pinch_part(j, grow, thin, True, au)), len(au), max((c[6] for c in au), default=0.0)


GROWS = ((0.0, False), (0.3, False), (-0.3, False), (0.0, True), (0.3, True), (-0.3, True))


COVERED = (("작은 기어", "판의 통"), ("작은 기어", "손잡이"), ("오른쪽 턱", "작은 기어"), ("왼쪽 단", "작은 기어"), ("판의 통", "팔"), ("오른쪽 턱", "팔"))      # 앞에서 본 윤곽만으로 세면(예외 없이) 한도를 넘지만 다른 부품이 먼저 손가락을 막는 짝들: 공통 셈법의 「이미 덮인 자리」로 다시 세고, 실제 입체에도 손가락을 넣어 봄
PUSHED = ("링크", "팔")                            # 손가락이 눌리는 내내 두 면이 90도 넘게 벌어져 밀려나는 짝: 공통 셈법의 「밀려남」으로 다시 셈
WAYS = [(0.0, 0.0, 1.0)] + [(math.sin(t * DEG) * math.cos(a * DEG), math.sin(t * DEG) * math.sin(a * DEG), math.cos(t * DEG)) for t in (15, 30, 45, 60, 75, 90) for a in range(0, 360, 30)]      # 손가락이 뻗는 쪽
FACE = 0.7                                         # 옆면만 볼 때 앞뒤에서 떼는 양


def reach_bodies(d, p):
    """COVERED 에 나오는 이름 → [(입체, 뒤, 앞)]: 옆으로 무는 자리가 있는 높이만"""
    cut = lambda m, z0, z1: m.trim_by_plane((0.0, 0.0, 1.0), z0).trim_by_plane((0.0, 0.0, -1.0), -z1).simplify(0.02)   # noqa: E731
    at_ = lambda r, x, z0, z1: _place(_cyl(r, z0, z1, x, 0.0, 96), p["C"][0], *p["C"][1])   # noqa: E731
    cr = d["손잡이 판"]
    q = {"작은 기어": [(d["작은 기어"], G0, G1)], "손잡이 기어": [(d["손잡이 기어"], G0, G1)], "왼쪽 바퀴": [(d["왼쪽 바퀴"], G0, G1)], "왼쪽 단": [(d["왼쪽 바퀴"], G1, N1)], "팔": [(d["뒤 팔"], B0, B1), (d["앞 팔"], F0, F1)],
         "판의 통": [(cr ^ at_(HUB_D + 1.0, -EC, P1, DT), P1, DT)], "손잡이": [(cr ^ at_(HAN_R + 1.0, HX, P1, HTOP), P1, HTOP)], "오른쪽 턱": [(d["받침판"] ^ _cyl(PAD_D + 1.0, Z_BASE, Z_PD, *DX, 96), Z_BASE, Z_PD)]}
    out = {k: [(cut(m, z0, z1), cut(m, z0 + FACE, z1 - FACE), z0, z1) for m, z0, z1 in v] for k, v in q.items()}
    out = {k: [(*v_, K.D.man_plan(v_[0]).simplify(0.1)) for v_ in v] for k, v in out.items()}
    for v in out.values():
        for v_ in v:
            shapely.prepare(v_[4])
    return out


def finger_reach(q, m=1, flesh=0.3, step=3):
    """COVERED 의 짝마다 손가락(지름 16 이 12 까지, 10 이 7.5 까지)이 두 부품에 한꺼번에 닿을 수 있나: 손잡이 3도마다, 두 윤곽에 꼭 함께 닿는 자리와 한쪽 윤곽 2 mm 마다(다른 쪽 윤곽에 2 mm 안으로 가까운 자리만) 손가락을 대고 깊이 1 mm 마다, 73방향으로 뻗은 손가락(살이 flesh 눌림, 길이 60)이
    모든 부품·받침판과 안 겹치면서 두 부품에 함께 닿는 자리를 찾음. 돌려줌 [(짝, 지름, 대어 본 자리 수, 두 부품의 옆면에 함께 닿는 자리 수, 앞뒷면까지 어디든 함께 닿는 자리 수)].
    빠르게: 뻔히 안 되는 것(윤곽에서 먼 자리, 다른 부품을 뚫는 뻗는 쪽)은 평면 셈으로 먼저 거르고, 입체는 남은 것만"""
    bod, U, T, L, out = nip_bodies(), np.array(WAYS), np.arange(1.0, 60.0, 4.0), np.arange(0.0, 60.1, 2.0), {}
    zs = [(G0, G1), (G0, G1), (G0, G1), (P0, P1), (N0, N1), (F0, F1), (G1, N1)]
    for a in range(step * q, 360, step * m):
        d, p = all_solids(a), pose(a)
        walls = [K.D.man_plan(d[n]) for n in ("왼쪽 바퀴", "작은 기어", "손잡이 기어", "손잡이 판", "링크", "앞 팔")] + [circ(COV_A, AX, 96)]
        parts, whole, local = reach_bodies(d, p), mf.Manifold.batch_boolean(list(d.values()), mf.OpType.Add).simplify(0.02), {}      # whole: 모든 부품을 한 덩어리로(겹쳐 재는 횟수를 줄이려고)
        fatw = {f: [w.buffer(f - 0.3, 24) for w in walls] for f in (8.0 - flesh, 6.0 - flesh, 5.0 - flesh, 3.75 - flesh)}
        for w in walls + [w for q_ in fatw.values() for w in q_]:
            shapely.prepare(w)
        for (x, y), dia in itertools.product(COVERED, (16.0, 12.0, 10.0, 7.5)):
            gx, gy = (put(bod[n][1], *(p[bod[n][0]])) if bod[n][0] != "fix" else bod[n][1] for n in (x, y))
            r, f = dia / 2, dia / 2 - flesh
            o = out.setdefault((x, y, dia), [0, 0, 0])
            if gx.distance(gy) > dia + 2.0:
                continue
            line = gx.buffer(r, 32).exterior
            c = shapely.get_coordinates(shapely.line_interpolate_point(line, np.arange(0.0, line.length, 2.0)))
            near = shapely.distance(shapely.points(c), gy)
            both = [shapely.get_coordinates(gx.buffer(r + e, 32).exterior.intersection(gy.buffer(r + e, 32).exterior)) for e in (-0.2, 0.0, 0.2)]      # 두 윤곽에 꼭 함께 닿는 자리
            c = np.concatenate([c[(near <= r + 2.0) & (near >= r - 2.0)], *both])
            top_z = min(max(v[3] for v in parts[k]) for k in (x, y)) + r + 0.3      # 손가락은 끝에서 앞으로만 뻗으므로 이보다 높으면 낮은 쪽 부품에 못 닿음
            z = np.arange(Z_BASE + f + 0.05, top_z, 1.0)
            o[0] += len(c)
            if not len(c) or not len(z):
                continue
            gap = np.stack([shapely.distance(shapely.points(c), w) for w in walls])          # 부품, 자리
            lo, hi = np.array(zs).T
            need = np.sqrt(np.maximum(0.0, f * f - np.maximum(0.0, np.maximum(lo[:, None] - z, z - hi[:, None])) ** 2)) - 0.3      # 부품, 깊이
            free = ~(gap[:, :, None] < need[:, None, :]).any(0)                               # 자리, 깊이: 공이 들어갈 만한가
            done = np.zeros((len(c), 2), bool)
            local.clear()
            for i, k in np.argwhere(free):
                if done[i, 0]:
                    continue
                if i not in local:                                                            # 손가락 끝 둘레만 잘라 낸 조각
                    local[i] = whole ^ mf.Manifold.cube((2 * r + 2, 2 * r + 2, 80.0)).translate((c[i][0] - r - 1, c[i][1] - r - 1, 0.0))
                X, h = c[i] + T[:, None, None] * U[None, :, :2], z[k] + T[:, None] * U[:, 2]
                shut = np.zeros(X.shape[:2], bool)
                for w, (z0, z1) in zip(fatw[f], zs):
                    shut |= shapely.contains_xy(w, X[..., 0], X[..., 1]) & (h > z0) & (h < z1)
                go = U[~shut.any(0)]
                if len(go):                                                                   # 뻗은 손가락이 두 부품에 닿을 만한가(2 mm 마다 자른 원으로 넉넉히 어림)
                    X, h = c[i] + L[:, None, None] * go[None, :, :2], z[k] + L[:, None] * go[:, 2]
                    pts, ok = shapely.points(X), np.ones(len(go), bool)
                    for n in (x, y):
                        t_ = np.zeros(len(go), bool)
                        for s in parts[n]:
                            in_ = (h > s[2] - r - 1.4) & (h < s[3] + r + 1.4)
                            t_ |= (np.where(in_, shapely.distance(pts, s[4]), 99.0) < r + 0.9).any(0)
                        ok &= t_
                    go = go[ok]
                ball = mf.Manifold.sphere(f, 24).translate((*c[i], float(z[k])))
                if not len(go) or hit(ball, local[i]) > 2e-3:
                    continue
                fat_ = mf.Manifold.sphere(r + 0.3, 24).translate((*c[i], float(z[k])))
                for u in go:
                    far = tuple(60.0 * v for v in u)
                    rod = mf.Manifold.batch_hull([fat_, fat_.translate(far)])
                    if not all(any(hit(rod, s[0]) > 1e-3 for s in parts[n]) for n in (x, y)):      # 두 부품에 닿는 것부터 보고(드묾), 그때만 다른 것과 겹치나 봄
                        continue
                    side = all(any(hit(rod, s[1]) > 1e-3 for s in parts[n]) for n in (x, y))
                    if done[i, 1] and not side:
                        continue
                    rod = mf.Manifold.batch_hull([ball, ball.translate(far)])
                    if hit(rod, whole) <= 2e-3:
                        done[i] |= (side, True)
                        if side:
                            break
            o[1], o[2] = o[1] + int(done[:, 0].sum()), o[2] + int(done[:, 1].sum())
    return [[*k, *v] for k, v in out.items()]


# ═════════════════ 부러짐 ═════════════════
MUS = (0.0, 0.2, 0.3, 0.5)
RTA, RTD = Z_PA + CNA, Z_PD + CND                 # 두 기둥에서 가장 약한 높이: 뿌리의 비탈이 끝나는 곳


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def hollow(r):
    """반지름 r 인 둥근 막대가 벽 4겹뿐일 때의 단면 계수"""
    return _w(2 * r, 2 * (r - WALL))


def tube(r, bore):
    """구멍(지름 bore)이 뚫린 둥근 기둥에서 바깥 벽 4겹과 구멍 둘레 벽 4겹만 남긴 단면 계수"""
    i0, i1 = r - WALL, bore / 2 + WALL
    if i0 <= i1:
        return _w(2 * r, bore)
    return math.pi / 4 * (r ** 4 - i0 ** 4 + i1 ** 4 - (bore / 2) ** 4) / r


def slab(t):
    """두께 t 인 판의 폭 1 마다 단면 계수: 위아래 껍데기만"""
    c = max(t - 2 * SKIN, 0.0)
    return (t ** 3 - c ** 3) / (6 * t)


def bar_w(b, t):
    """폭 b, 두께 t 인 막대를 폭 쪽으로 굽힐 때의 단면 계수(벽 네 겹과 위아래 면만)"""
    return (t * b ** 3 - max(t - 2 * SKIN, 0.0) * max(b - 2 * WALL, 0.0) ** 3) / (6 * b)


def tooth_bend(plan, z, ra, rp, pa_deg, thick, wall):
    pa = np.radians(pa_deg)
    rb = rp * np.cos(pa)
    if not 0.0 < rb < ra:
        raise ValueError(f"need 0<rb<ra, got rb={rb}, ra={ra}")
    if thick <= 0.0 or wall <= 0.0:
        raise ValueError(f"thick/wall must be positive, got {thick}, {wall}")
    al = np.arccos(rb / ra)
    r_t = ra - 0.05
    arc = LineString([(r_t * np.cos(t), r_t * np.sin(t))
                      for t in np.linspace(-0.12, 0.12, 400)])
    hit = arc.intersection(plan)
    if hit.is_empty or hit.length <= 0.0:
        raise ValueError("arc (r=ra-0.05) does not overlap the outline")
    psi = hit.length / 2.0 / r_t
    px = ra * np.cos(psi)
    py = ra * np.sin(psi)
    Fx = np.sin(psi - al)
    Fy = -np.cos(psi - al)
    pts = np.asarray(plan.exterior.coords)
    rf = float(np.min(np.hypot(pts[:, 0], pts[:, 1])))
    best = 0.0
    for u in np.arange(rf + 0.3, ra - 1.0 + 1e-9, 0.1):
        seg = LineString([(u, -3.6), (u, 3.6)]).intersection(plan)
        if seg.is_empty:
            continue
        parts = list(seg.geoms) if hasattr(seg, "geoms") else [seg]
        parts = [g for g in parts
                 if g.geom_type == "LineString" and g.length > 0.0]
        if not parts:
            continue
        # 여러 조각이면 y=0 에 가장 가까운 조각(정점 |y| 최소)을 택함
        seg = min(parts, key=lambda g: min(abs(c[1]) for c in g.coords))
        w = seg.length
        W = thick * (w ** 3 - max(w - 2.0 * wall, 0.0) ** 3) / (6.0 * w)
        s = (abs((px - u) * Fy - py * Fx) / W
             + abs(Fx) / (thick * min(w, 2.0 * wall)))
        if s > best:
            best = s
    return best


def ring_stress(F):
    """링크의 큰 고리: 둥근 턱이 먼 쪽 반을 cos 꼴로 고르게 밀고 막대가 당길 때(힘 F) 고리의 굽힘과 당김. 먼 끝에서 잘라 회전과 옆 이동이 0 이 되게 풂(고리 안의 턱이 찌그러짐을 막아 주는 몫은 안 침). 두께는 실제 윤곽에서 잼"""
    b = np.linspace(0.0, 150.0 * DEG, 1500)
    d, R = b[1] - b[0], (RS + RING) / 2
    p = np.where(b < math.pi / 2, 2 / math.pi * np.cos(b), 0.0)
    ml = np.array([(p[:i + 1] * np.sin(b[i] - b[:i + 1])).sum() * d for i in range(len(b))])
    a = np.stack([np.ones_like(b), 1 - np.cos(b)], 1)
    M0, N0_ = np.linalg.solve(a.T @ a, a.T @ ml)
    Mo, Na = np.abs(M0 + N0_ * (1 - np.cos(b)) - ml) * R * F, np.abs(N0_ * np.cos(b) + ml) * F
    o, best = outlines()["link"], 0.0
    for i in range(0, len(b), 15):
        q = LineString([polar(RS, 180 - b[i] / DEG), polar(90.0, 180 - b[i] / DEG)]).intersection(o)
        w = min(getattr(q, "geoms", [q])[0].length, 12.0)
        best = max(best, Mo[i] / bar_w(w, N1 - N0) + Na[i] / (2 * WALL * (N1 - N0)))
    return best


def grab_loads(g, F):
    """손으로 F 뉴턴을 거는 자리: 왼쪽 바퀴·작은 기어·손잡이 기어의 이끝(여덟 방향의 힘, 앞으로·거꾸로 돌림힘과 가운데로), 팔의 가운데와 핀 쪽, 링크의 가운데(여덟 방향). [(이름, 부품, 실제 힘 벡터, loads)]"""
    n, out, k = g["n"], [], g["k"]
    for a in range(0, 360, 45):
        f = np.broadcast_to(F * np.array(polar(1.0, a)), (n, 2))
        for nm, q, r in (("왼쪽 바퀴 테", "A", RA + HA), ("작은 기어 테", "B", RB + HA), ("손잡이 기어 테", "C", None)):
            for t in (1, 0, -1):
                if r:
                    m = np.full(n, t * F * r)
                else:                                                 # 손잡이 기어의 테: 힘과 직각인 자리(또는 힘 쪽)에서, 벗어난 축 둘레로
                    p = k["C"] - DP + (RA + HA) * np.array(polar(1.0, a - 90 * t if t else a))
                    m = _cr(p, f)
                out.append((nm, q, f, {q: (f, m)}))
        ua = _un(k["B"] - k["A"])
        for x in (0.5, 1.0):
            out.append(("팔", "arm", f, {"arm": (f, _cr(ua * LB * x, f))}))
        out.append(("링크", "link", f, {"link": (f, _cr((k["C"] - k["B"]) / 2, f))}))
    return out


@lru_cache(None)
def hold_forces():
    """잡고 미는 경우마다 곳곳이 받는 힘의 최댓값. 짝: 부품을 50 뉴턴으로 밀고 손잡이는 10 뉴턴까지 버팀(손잡이를 10 뉴턴으로 돌리고 부품을 50 뉴턴까지 붙잡는 것과 같은 힘), 부품을 10 뉴턴으로 밀고 손잡이는 50 뉴턴까지, 참고로 둘 다 50 뉴턴.
    손잡이가 못 버티는 몫은 기구가 돌아가 버리므로 전해지는 힘을 그만큼 줄이고, 남은 손 힘은 그 부품의 축이 바로 받는 것으로 더함"""
    g, out = geo(0, 4), {}
    n = lambda v: np.linalg.norm(v, axis=1)   # noqa: E731
    for F, cap, tag in ((HOLD, HAND, "50·10"), (HAND, HOLD, "10·50"), (HOLD, HOLD, "50·50")):
        for mu in MUS:
            for s in (1, -1):
                for nm, q, f, ld in grab_loads(g, F):
                    r = solve(g, mu, s, ld, 60)
                    k = np.minimum(1.0, cap * CR / np.maximum(np.abs(r["mh"]), 1e-6))
                    fh, rest = k * np.abs(r["mh"]) / CR, (1 - k) * F
                    K_ = k[:, None]
                    own = lambda b: rest * (q == b)   # noqa: E731
                    pin2 = (r["G"] * (ZG - YB) + r["Q"] * (ZL - YB)) / (YF - YB)
                    pin1 = r["G"] + r["Q"] - pin2
                    N1_ = -r["N1"] + (f if q == "C" else 0.0)
                    v = dict(tooth=np.maximum(r["n1"], r["n2"]) * k, link=n(r["fl"]) * k + own("link"), side=np.abs(r["side"]) * k,
                             arm=np.maximum(n(r["f2"]), n(r["Fp"] - r["f2"])) * k + own("arm"),
                             pin=np.maximum(n(pin1) * (ZG - YB), n(pin2) * (YF - ZL)) * k + own("B") * (ZG - YB) * (YF - ZG) / (YF - YB),
                             postA=n((r["f2"] * (ZF - RTA) + (r["Fp"] - r["f2"]) * (ZB_ - RTA) + r["FA"] * (ZG - RTA)) * K_) + own("A") * (ZG - RTA) + (own("arm") + own("B") + own("link")) * (ZF - RTA),
                             postD=n((N1_ * (ZG - RTD) - r["fl"] * (ZL - RTD)) * K_) + fh * (Z_HAND - RTD) + own("C") * (ZG - RTD) + own("link") * (ZL - RTD), hand=fh)
                    for key, x in v.items():
                        x = float(np.max(np.where(r["bad"], 0.0, x)))
                        if x > out.get((tag, key), (-1.0,))[0]:
                            out[tag, key] = (x, f"{nm} 마찰 {mu:g}")
    return out


def pull_moves():
    """앞으로 당기거나 뒤로 누르는 50 뉴턴(한 손)이 닿는 가장 먼 자리의 팔 길이(축에서): 왼쪽 바퀴 테, 손잡이 쪽(기어 테, 손잡이 판 테, 손잡이 가운데 가장 먼 것), 그리고 왼쪽 가로 꼬치가 받는 힘(바퀴가 앞 팔의 턱 끝에서 젖혀질 때)"""
    ra, rd = RA + HA, max(EC + RA + HA, EC + PLATE, CR + HAN_R)
    return ra, rd, HOLD * (ra + PAD_A) / (PAD_A + POST_A)


def link_neck():
    """링크가 손잡이 판 밖으로 나오는 곳부터 핀까지에서 앞뒤로 굽을 때 (지렛대 길이 나누기 폭)의 최댓값"""
    o, best = outlines()["link"], 0.0
    for x in np.arange(PLATE - 1.0, LB - 5.0, 0.5):
        best = max(best, (LB - x) / LineString([(x, -40.0), (x, 40.0)]).intersection(o).length)
    return best


def stress_rows(tag="50·10"):
    f = {k[1]: v for k, v in hold_forces().items() if k[0] == tag}
    if tag != "50·50":
        o = {k[1]: v for k, v in hold_forces().items() if k[0] == "10·50"}
        f = {k: max(v, o[k]) for k, v in f.items()}
    v = {k: x[0] for k, x in f.items()}
    ra, rd, pa = pull_moves()
    area = lambda r, bore: math.pi * (r * r - bore * bore)   # noqa: E731
    tb = max(tooth_bend(outlines()[q], z, z * M / 2 + HA, z * M / 2, PANG, G1 - G0, WALL) for q, z in (("A", ZA), ("B", ZB)))
    zt = DT - 0.9
    neck = v["hand"] * (Z_HAND - P0) / (zt - P0) * (zt - CZ_D)
    lever = lambda F, W: F * LB / 4 / W   # noqa: E731
    fa = HOLD
    span = lambda c: min(LineString([polar(70, a, c), polar(70, a + 180, c)]).intersection(base_plan()).length for a in range(0, 180, 6))   # noqa: E731
    return dict(F={k: [round(x[0], 1), x[1]] for k, x in f.items()}, rows=[
        ("왼쪽 기둥 뿌리", v["postA"] / tube(POST_A, 2 * BOA), LIM_X), ("오른쪽 기둥 뿌리", v["postD"] / tube(POST_D, 2 * BOD), LIM_X),
        ("오른쪽 기둥의 목", neck / hollow(NECK), LIM_X),
        ("핀 꼬치", v["pin"] / _w(K.SKEWER_D), LIM_SK),
        ("이 하나의 뿌리", v["tooth"] * tb, LIM_P),
        ("팔(가운데를 옆으로 50 뉴턴)", lever(fa, bar_w(2 * BAR, T_ARM)) + v["arm"] / (2 * WALL * T_ARM), LIM_P), ("팔(둥근 끝의 바깥을 옆으로 50 뉴턴)", HOLD * AB / LB * (LB - math.sqrt(AB ** 2 - BAR ** 2)) / bar_w(2 * BAR, T_ARM), LIM_P), ("팔(가운데를 앞으로 10 뉴턴)", lever(HAND, 2 * BAR * slab(T_ARM)), LIM_P),
        ("링크 막대(가운데를 옆으로 50 뉴턴)", lever(fa, bar_w(2 * BARL, N1 - N0)) + v["link"] / (2 * WALL * (N1 - N0)), LIM_P), ("링크의 큰 고리", ring_stress(v["link"]), LIM_P),
        ("손잡이 뿌리(50 뉴턴)", HOLD * (Z_HAND - P1) / tube(HAN_R, 2 * HBR), LIM_X),
        ("손잡이 판(손잡이를 50 뉴턴으로 젖힘)", HOLD * (Z_HAND - (P0 + P1) / 2) / ((2 * HAN_R + HX + EC - HAN_R - HUB_D) * slab(P1 - P0)), LIM_P),
        ("돌기 둘(손잡이 50 뉴턴의 돌림힘)", HOLD * CR / (2 * math.hypot(DW_AT[0][0] + EC, DW_AT[0][1])) * (P1 - P0) / 2 / hollow(DW_R), LIM_X),
        ("받침판(기둥 둘레)", max(v["postA"] / ((span(AX) - 2 * POST_A) * slab(Z_BASE)), v["postD"] / ((span(DX) - 2 * POST_D) * slab(Z_BASE))), LIM_P),
        ("왼쪽 축 가로 꼬치(바퀴 테를 앞으로 50 뉴턴)", pa / 2 * (RPA - POST_A + 1.5) / _w(K.SKEWER_D), LIM_SK), ("오른쪽 축 가로 꼬치(손잡이 쪽을 앞으로 50 뉴턴)", HOLD * 2 * math.sqrt(RPD ** 2 - (KX - SKR) ** 2) / 4 / _w(K.SKEWER_D), LIM_SK),
        ("왼쪽 기둥 뿌리(바퀴 테를 앞뒤로 50 뉴턴)", HOLD * ra / tube(POST_A, 2 * BOA) + HOLD / area(POST_A, BOA), LIM_X), ("오른쪽 기둥 뿌리(기어 테를 앞뒤로 50 뉴턴)", HOLD * rd / tube(POST_D, 2 * BOD) + HOLD / area(POST_D, BOD), LIM_X),
        ("오른쪽 기둥의 목(기어 테를 앞뒤로 50 뉴턴)", HOLD * rd * (zt - CZ_D) / (zt - P0) / hollow(NECK) + HOLD / area(NECK, NECK - WALL), LIM_X),
        ("손잡이 판(테를 앞뒤로 50 뉴턴)", HOLD * (PLATE + EC - HUB_D) / (2 * math.sqrt(PLATE ** 2 - (HUB_D - EC) ** 2) * slab(P1 - P0)), LIM_P), ("받침판(기어 테를 앞뒤로 50 뉴턴)", HOLD * rd / ((span(DX) - 2 * POST_D) * slab(Z_BASE)), LIM_P),
        ("링크의 목(핀 쪽을 앞으로 50 뉴턴)", HOLD * link_neck() / slab(N1 - N0), LIM_P), ("앞 팔(핀 쪽 끝을 앞으로 10 뉴턴)", HAND * (LB - PAD_A) / (2 * BAR * slab(T_ARM)), LIM_P),
    ])


def peg_pull_multi(poly, pegs, lds):
    """받침판 꼬치 뽑힘(n134 의 셈 그대로)"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in lds)
    best = Fz / len(pegs) if Fz > 0 else 0.0
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        ex, ey = float(e[0]), float(e[1])
        M = sum(ex * ((p[1] - a[1]) * F[2] - p[2] * F[1]) + ey * (p[2] * F[0] - (p[0] - a[0]) * F[2]) for p, F in lds)
        if M <= 0:
            continue
        ds = [max((h[0] - a[0]) * -ey + (h[1] - a[1]) * ex, 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        best = max(best, float(M * max(ds) / den) if den > 0 else float("inf"))
    return best


@lru_cache(None)
def anchor_pull():
    plan, pegs = base_plan().simplify(0.3), [K.hole(h) for h in H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {}
    put_ = lambda k, ld: out.__setitem__(k, max(out.get(k, 0.0), peg_pull_multi(plan, pegs, ld)))   # noqa: E731
    flat = [polar(HOLD, a) for a in range(0, 360, 30)]
    grip = [((*AX, ZG), (*f, 0.0)) for f in flat] + [((x, y, ZG), (*f, 0.0)) for x, y in kin(np.arange(0.0, 360.0, 60.0))["B"] for f in flat]
    for a in range(0, 360, 30):
        for dv in dirs:
            f = tuple(HAND * x for x in dv)
            h = ((*polar(CR, a, DX), Z_HAND), f)
            put_("손잡이", [h])
            put_("왼쪽 바퀴 테", [((*polar(RA + HA, a, AX), G1), f)])
            put_("손잡이 기어 테", [((*polar(EC + RA + HA, a, DX), G1), f)])
            for q in grip:
                put_("바퀴를 50 뉴턴으로 붙잡고 손잡이", [h, q])
        for v in [(*polar(1.0, w), 0.0) for w in range(0, 360, 30)] + dirs:      # 한 손으로 50 뉴턴: 밀기(뒤판과 나란히), 당기기(앞으로), 누르기(뒤로), 비스듬히
            f = tuple(HOLD * x for x in v)
            put_("손잡이를 50 뉴턴으로", [((*polar(CR, a, DX), Z_HAND), f)])
            put_("왼쪽 바퀴 테를 50 뉴턴으로", [((*polar(RA + HA, a, AX), G1), f)])
            put_("손잡이 기어와 손잡이 판의 테를 50 뉴턴으로", [((*polar(EC + RA + HA, a, DX), G1), f)])
            put_("손잡이 기어와 손잡이 판의 테를 50 뉴턴으로", [((*polar(EC + PLATE, a, DX), P1), f)])
            for e in ("B", "C"):
                put_("링크를 50 뉴턴으로", [((*kin(float(a))[e][0], N1), f)])
        b = kin(float(a))["B"][0]
        for dv in dirs:
            put_("앞 팔의 핀 쪽", [((*b, F1), tuple(HAND * x for x in dv))])
    return out


def first_touch(m, o, v=(0.0, 0.0, 1.0), top=4.0):
    """v 쪽으로 옮길 때 처음 닿는 거리(mm)"""
    s = lambda x: m.translate((x * v[0], x * v[1], x * v[2]))   # noqa: E731
    for x in np.arange(0.1, top + 0.01, 0.1):
        if hit(s(float(x)), o) > 1e-3:
            lo, hi = float(x) - 0.1, float(x)
            for _ in range(6):
                m_ = (lo + hi) / 2
                lo, hi = (lo, m_) if hit(s(m_), o) > 1e-3 else (m_, hi)
            return lo
    return 99.0


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


# ═════════════════ 안 빠짐과 놀음 ═════════════════
@lru_cache(None)
def keep_report():
    """[(무엇이 무엇에, 처음 닿는 거리의 최댓값, 더 갔을 때 막는 것과 겹치는 부피의 최솟값)]"""
    ds, st, out = [movers(a) for a in (0.0, 80.0, 200.0, 300.0)], statics(), []

    def add(nm, prs, v=(0.0, 0.0, 1.0), more=(0.3, 0.8, 1.5)):
        prs = [(_crop(a, b), _crop(b, a)) for a, b in prs]
        t = [first_touch(a, b, v) for a, b in prs]
        out.append((nm, max(t), min(hit(a.translate(tuple((x + e) * c for c in v)), b) for (a, b), x in zip(prs, t) for e in more)))
    base, ska = st["받침판"], st["왼쪽 축 꼬치"]
    add("왼쪽 축 꼬치는 기둥 구멍에", [(ska, base)])
    add("앞 팔은 왼쪽 축 꼬치에", [(d["앞 팔"], ska) for d in ds])
    add("왼쪽 바퀴는 앞 팔에", [(d["왼쪽 바퀴"], d["앞 팔"]) for d in ds])
    add("뒤 팔은 왼쪽 바퀴에", [(d["뒤 팔"], d["왼쪽 바퀴"]) for d in ds])
    add("작은 기어는 링크에", [(d["작은 기어"], d["링크"]) for d in ds])
    add("링크는 손잡이 판에", [(d["링크"], d["손잡이 판"]) for d in ds])
    add("손잡이 기어는 손잡이 판에", [(d["손잡이 기어"], d["손잡이 판"]) for d in ds])
    add("손잡이 판은 오른쪽 축 꼬치에", [(d["손잡이 판"], d["오른쪽 축 꼬치"]) for d in ds])
    add("오른쪽 축 꼬치는 기둥 목에", [(d["오른쪽 축 꼬치"], base) for d in ds])
    for a, s in ((0.0, 1), (0.0, -1)):
        add("오른쪽 축 꼬치는 옆으로 손잡이 판에" + ("" if s > 0 else "(반대쪽)"), [(ds[0]["오른쪽 축 꼬치"], ds[0]["손잡이 판"])], (*polar(s, a), 0.0), (0.4, 1.0, 1.5))
    return out


@lru_cache(None)
def slack():
    """앞뒤로 노는 양: (왼쪽 축에 꿴 것 모두, 손잡이 기어와 손잡이 판, 작은 기어, 링크)"""
    k = {n: f for n, f, _ in keep_report()}
    right = k["오른쪽 축 꼬치는 기둥 목에"] + k["손잡이 판은 오른쪽 축 꼬치에"] + k["손잡이 기어는 손잡이 판에"] + G0 - Z_PD
    return (k["왼쪽 축 꼬치는 기둥 구멍에"] + k["앞 팔은 왼쪽 축 꼬치에"] + k["왼쪽 바퀴는 앞 팔에"] + k["뒤 팔은 왼쪽 바퀴에"] + B0 - Z_PA, right, k["작은 기어는 링크에"] + G0 - B1 - T_BOSS, k["링크는 손잡이 판에"] + N0 - G1)


@lru_cache(None)
def tilts():
    """기우는 가장 큰 각(라디안): 구멍 틈 나누기 받침 길이와, 앞뒤로 노는 양 나누기 맞닿는 두 턱의 폭 가운데 작은 것. (왼쪽 바퀴, 두 팔, 손잡이 기어와 판, 작은 기어, 링크)"""
    s = slack()
    return dict(A=min(2 * CLR / (F0 - T_BOSS - 0.1 - G0), s[0] / (2 * AR - 3)), arm=min(2 * CLR / (F1 - B0), s[0] / (2 * AR - 3)), C=2 * CLR / (DT - P0), B=min((K.TURN_D - K.SKEWER_D) / (TG - NEST), s[2] / (2 * SEAT_B)), link=min(2 * CLR / (N1 - N0), s[3] / (RS + RING)))


@lru_cache(None)
def stack_tilt():
    """왼쪽 축에 함께 꿴 팔·바퀴·팔은 턱끼리 맞닿아 미끄러지는 짝. 함께 기울 때: 바퀴와 팔이 서로 기우는 가장 큰 각(구멍 틈으로 저마다 기우는 각의 합과, 앞뒤 틈을 다 써서 턱의 한쪽 끝만 닿는 각 가운데 작은 것)으로 팔을 기울여 턱이 처음 닿을 때까지 붙인 실제 입체에서
    턱 말고 다른 곳(팔의 막대와 둥근 끝, 바퀴의 단과 이)이 남기는 틈의 최솟값. 돌려줌 (각(도), 앞 팔 틈, 뒤 팔 틈, 저마다 따로 끝까지 기울었다고 칠 때 파고드는 깊이)"""
    th = tilts()
    phi = min(th["A"] + th["arm"], slack()[0] / (2 * PAD_A))
    w, out = _place(wheel_local(), 0.0, *AX), []
    for m, sg, z in ((arm_front(), 1.0, N1), (arm_back(), -1.0, G0)):
        best, boss = 9.0, _cyl(PAD_A + 0.05, B0 - 1, F1 + 1, *AX, 96)
        for a in range(0, 360, 45):
            for az in range(0, 360, 30):
                x = tilt_solid(_place(m, float(a), *AX), phi, az, (*AX, z)).translate((0.0, 0.0, sg * 3.0))
                g = first_touch(x, w, (0.0, 0.0, -sg), 6.0)
                best = min(best, float((x.translate((0.0, 0.0, -sg * g)) - boss).min_gap(w, 5.0)))
        out.append(best)
    deep = lambda t, r, g: max(0.0, t * r - g)   # noqa: E731
    return phi / DEG, out[0], out[1], deep(th["A"] + th["arm"], COV_A, 0.1 + T_BOSS)


LAYER_OF = {"왼쪽 바퀴": "A", "작은 기어": "B", "손잡이 기어": "C", "손잡이 판": "C", "링크": "link", "뒤 팔": "arm", "앞 팔": "arm", "오른쪽 축 꼬치": "C", "핀 꼬치": "arm"}
MATES = {frozenset(q) for q in (("A", "B"), ("A", "arm"), ("B", "C"), ("link", "C"), ("link", "B"), ("arm", "B"), ("link", "arm"))}      # 이가 물리거나 한 핀·턱에 꿰여 맞닿는 짝


def play_hits(part=0, m=1):
    """놀음: 부품 무리가 하나씩 옆으로 비키고(여덟 방향) 기울고 앞뒤 끝까지 밀린 실제 입체가, 맞닿게 만든 짝 말고 다른 것에 닿나. (겹침 최대, 어디)"""
    th, sl, st = tilts(), slack(), statics()
    fix = {"받침판": K.prism(base_plan(), 0.0, Z_BASE), "뒤판": st["뒤판"], "바닥판": st["바닥판"], **{n: st[n] for n in PEGS.values()}}
    cen = {"A": (G0 + F0) / 2, "arm": (B0 + F1) / 2, "C": (P0 + DT) / 2, "B": (G0 + G1) / 2, "link": ZL}
    push = {"A": sl[0], "arm": sl[0], "C": sl[1], "B": sl[2], "link": sl[3]}
    worst, who = 0.0, ""
    for a in list(range(0, 360, 20))[part::m]:
        d, p = movers(a), pose(a)
        at_ = {"A": AX, "arm": AX, "C": DX, "B": p["B"][1], "link": p["link"][1]}
        for g, az in itertools.product(th, range(0, 360, 45)):
            e = polar(CLR, az + 90)
            for n in [n for n, q in LAYER_OF.items() if q == g and "꼬치" not in n]:
                for z in (0.0, push[g]):
                    x = tilt_solid(d[n], th[g], az, (*at_[g], cen[g])).translate((e[0], e[1], z))
                    for o, y in list(fix.items()) + [(o, y) for o, y in d.items() if LAYER_OF[o] != g and frozenset((LAYER_OF[o], g)) not in MATES]:
                        v = hit(x, y)
                        if v > worst:
                            worst, who = v, f"{n}(기욺)~{o}({a}도)"
    return worst, who


# ═════════════════ 무거운 셈을 나눠 하기 ═════════════════
def hand_table():
    """손 힘(뉴턴, 못 돌면 None): [(이름, 앞으로, 거꾸로)]"""
    return [[f"{nm} {m}", *hand_need(m, q, v)] for nm, q, v, ms in (("빈손", 0.0, 0.0, (0.2, 0.3, 0.5, 0.77)), ("짐", 1.0, 0.0, (0.0, 0.2, 0.3, 0.5)), ("빨리", 0.0, 2.0, (0.2, 0.3, 0.5, 0.77)), ("짐 빨리", 1.0, 2.0, (0.5,))) for m in ms] + [["짐 가벼움 0.5", *hand_need(0.5, 1.0, w=0.6)]]      # 가벼움: 속을 15퍼센트만 채운 무게(꽉 찬 것의 0.6배쯤). 거꾸로 돌릴 때는 무게가 거들어서 가벼운 쪽이 더 힘듦


def mesh_real():
    """실제 단면이 닿는 점과 방향이 이론의 맞물림(밑원에 닿는 선)과 맞는가: 닿는 선이 피니언과 바퀴 중심에서 떨어진 거리의 (작은 기어 최소·최대, 이론, 왼쪽 바퀴 최소·최대, 이론)과, 마찰 없을 때 손이 한 일과 바퀴가 한 일의 비(최소, 최대)"""
    g, o = geo(), []
    for m, c, r in (("m1", "B", RB), ("m2", "A", RA)):
        a = np.concatenate([np.abs(_cr(g[m]["p"][f] - g["k"][c], g[m]["u"][f])) for f in (0, 1)])
        o += [float(a.min()), float(a.max()), r * math.cos(PANG * DEG)]
    r = solve(g, 0.0, 1, out_load(g, 1, 1.0))["mh"] / (g["w"]["a"] * (RA + HA))
    return o + [float(r.min()), float(r.max())]


FAR = [f"pinch_json({j},{g},{t})" for g, t in GROWS for j in range(PIN_SEG)] + [f"finger_reach({j},24)" for j in range(24)] + [f"arm_grip({j},4)" for j in range(4)] + ["stress_rows() stress_rows('50·50')"] + [f"lock_mu({i})" for i in range(len(FAT))] \
    + [f"play_hits({j},3)" for j in range(3)] + [f"nominal_overlaps({j},3)" for j in range(3)] + ["keep_report() slack() tilts() stack_tilt()", "hand_table() lock_hands() mesh_real() play_deg() fat_gap()", "finger_scan() anchor_pull()", "assembly_path()"]
FAR_MAX = 2                                        # 한꺼번에 띄우는 일꾼 파이썬 수(컴퓨터를 함께 쓸 수 있게)


def far_start():
    """무거운 셈을 다른 파이썬 여럿에서 차례로 나눠 함. 셈은 이 파일의 함수 그대로. 꼬치 지름은 환경 변수로 이어짐"""
    here = os.path.dirname(os.path.abspath(__file__))
    code = "import sys, json; sys.path[:0] = [{!r}, {!r}]; import n222 as n; print('@@' + json.dumps({{q: eval('n.' + q) for q in sys.argv[1:]}}, default=float))".format(os.path.dirname(here), here)
    env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONDONTWRITEBYTECODE="1", MM507_SKEWER=str(K.SKEWER_D), OPENBLAS_NUM_THREADS="1", OMP_NUM_THREADS="1")
    pool = ThreadPoolExecutor(FAR_MAX)

    def go(q):
        for wait in (20, 60, 0):                       # 붐벼서 메모리가 모자라 멈춘 것만 쉬었다 다시(셈은 같음)
            d = subprocess.run([sys.executable, "-c", code, *q.split()], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
            if not d.returncode or b"Memory" not in d.stderr:
                break
            time.sleep(wait)
        return d
    return [pool.submit(go, q) for q in FAR]


def far_join(ps):
    out = {}
    for p in ps:
        d = p.result()
        tx = d.stdout.decode("utf-8")
        if d.returncode or "@@" not in tx:
            raise RuntimeError("나눠 한 셈이 끝나지 않음\n" + d.stderr.decode("utf-8", "replace")[-1500:])
        out.update(json.loads(tx.split("@@")[1]))
    return out


def pinch_join(res, grow, thin, rule=0):
    """{(가, 나): (힘, 바퀴 각, 벌어진 각, 눌리는 동안의 가장 좁은 벌어진 각)}: 토막들의 큰 값. rule 0 = 예외 없음, 1 = 공통 셈법의 두 예외"""
    out = {}
    for j in range(PIN_SEG):
        for q in res[f"pinch_json({j},{grow},{thin})"][rule]:
            k = tuple(sorted(q[:2]))
            if q[2] > out.get(k, (0.0,))[0]:
                out[k] = tuple(q[2:6])
    return out


# ═════════════════ 조립 길 ═════════════════
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(START), []
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step: max(hits(up_(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]

    def put_(n, m, v=None):
        out.append((n, down(m, cur, 50.0, 1.0) if v is None else v))
        cur.append(m)
    put_("받침판", st["받침판"])
    for n in PEGS.values():
        put_(n, st[n])
    back = mv["뒤 팔"] + mv["핀 꼬치"]
    out.append(("핀 꼬치를 뒤 팔에", down(mv["핀 꼬치"], [mv["뒤 팔"]], 30.0, 1.0)))
    put_("뒤 팔", back)
    for n in ("왼쪽 바퀴", "작은 기어", "손잡이 기어", "링크", "앞 팔"):
        put_(n, mv[n])
    put_("왼쪽 축 꼬치를 옆으로", st["왼쪽 축 꼬치"], max(hits(st["왼쪽 축 꼬치"].translate((-x, 0.0, 0.0)), cur) for x in np.arange(0.0, 40.1, 1.0)))
    put_("손잡이 판", mv["손잡이 판"])
    m = mv["오른쪽 축 꼬치"]
    put_("오른쪽 축 꼬치를 옆으로", m, max(hits(m.translate((0.0, -x, 0.0)), cur) for x in np.arange(0.0, 42.1, 1.0)))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
small_make = lru_cache(None)(lambda: _flat(small_local().rotate((180.0, 0.0, 0.0))))
driver_make = lru_cache(None)(lambda: _flat(driver_local()))
crank_make = lru_cache(None)(lambda: _flat(crank_local()))
link_make = lru_cache(None)(lambda: _flat(link_local()))
arm_make = lru_cache(None)(lambda: _flat(arm_flat()))
armb_make = lru_cache(None)(lambda: _flat(arm_flat(ABB)))

PARTS = [
    dict(file="222-base.stl", label="받침판(두 기둥 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 목 위가 비탈이라 서포트가 필요 없어요"),
    dict(file="222-wheel.stl", label="왼쪽 큰 바퀴(이 24개)", count=1, make=wheel_make, pose="이가 있는 쪽을 바닥에 놓고 둥근 단이 위를 보게 뽑아요"),
    dict(file="222-small.stl", label="작은 기어(이 18개)", count=1, make=small_make, pose="납작하게 놓고 얕은 홈이 위를 보게 뽑아요"),
    dict(file="222-driver.stl", label="손잡이 기어(이 24개, 구멍이 가운데에서 벗어남)", count=1, make=driver_make, pose="이가 있는 쪽을 바닥에 놓고 둥근 턱과 짧은 돌기 둘이 위를 보게 뽑아요"),
    dict(file="222-crank.stl", label="손잡이 판(손잡이 한 몸)", count=1, make=crank_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
    dict(file="222-link.stl", label="링크(큰 고리가 달린 막대)", count=1, make=link_make, pose="납작하게 놓고 얕은 홈이 위를 보게 뽑아요"),
    dict(file="222-arm-back.stl", label="뒤 팔(둥근 끝이 작은 막대)", count=1, make=armb_make, pose="평평한 면을 바닥에 놓고 둥근 턱이 위를 보게 뽑아요"),
    dict(file="222-arm-front.stl", label="앞 팔(둥근 끝이 큰 막대)", count=1, make=arm_make, pose="평평한 면을 바닥에 놓고 둥근 턱이 위를 보게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
    dict(len=SK_A, count=1, use="왼쪽 기둥 끝을 옆으로 지나는 꼬치(앞 팔이 안 빠지게)", at=[]),
    dict(len=SK_P, count=1, use="핀 꼬치(뒤 팔, 작은 기어, 링크, 앞 팔을 지남)", at=[]),
    dict(len=SK_D, count=1, use="손잡이 판의 통을 옆으로 지나는 꼬치(기둥의 목에 걸림)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 글 ═════════════════
def _cut_text():
    d = {}
    for q in SKEWERS:
        d[q["len"]] = d.get(q["len"], 0) + q["count"]
    return ", ".join(f"{a} mm {b}개" for a, b in sorted(d.items()))


CUT_TXT = _cut_text()
LASH = 3.3                                         # 손잡이를 붙잡고 왼쪽 바퀴의 이끝이 앞뒤로 모두 노는 양(mm): 검사가 실측과 맞춰 봄
GUIDE = dict(
    principle="기어 셋이 차례로 물려 있어요. 오른쪽 아래의 손잡이 기어는 가운데가 아닌 곳에 축이 있어요. 이렇게 축이 가운데에서 벗어난 것을 편심이라고 해요. "
              "그래서 손잡이를 돌리면 기어가 몸째 흔들리면서 돌아요. 그러면 옆의 기어와 가까워졌다 멀어졌다 해서 이가 빠지거나 부딪칠 것 같아요. "
              "여기에 막대를 써요. 링크(두 곳을 잇는 막대)가 손잡이 기어의 가운데와 작은 기어의 가운데를 이어요. 팔(왼쪽 바퀴와 작은 기어를 잇는 막대)도 있어요. 두 막대의 길이가 그대로니까 두 군데 이가 늘 알맞은 깊이로 물려요. "
              "작은 기어는 두 막대에 실려 위아래로 움직여요. 손잡이를 고르게 돌려도 왼쪽 바퀴는 빨라졌다 느려졌다 해요. 가장 느릴 때는 손잡이의 0.34배, 가장 빠를 때는 1.66배예요. 한 바퀴를 다 돌면 두 바퀴 모두 꼭 한 바퀴씩 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 이 사이를 손톱으로 훑어 부스러기를 떼어요.",
        f"받침판을 뒤판에 대요. 목이 가는 높은 기둥이 오른쪽 아래에 와요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. 꼬치 끝이 받침판 앞면과 나란해질 때까지 밀어요. 뒤판 뒤로 3 mm쯤 나와요.",
        f"뒤 팔(둥근 끝이 작은 쪽)을 왼쪽 기둥에 끼워요. 둥근 턱이 앞을 보고, 작은 구멍이 오른쪽에 와요. {SK_P} mm 꼬치 1개를 작은 구멍에 앞에서 밀어 넣어요. 꼬치 뒤 끝이 팔의 뒷면과 나란하면 돼요. 이 꼬치가 핀이에요.",
        "왼쪽 큰 바퀴를 왼쪽 기둥에 끼워요. 둥근 단이 앞을 봐요.",
        "작은 기어를 핀 꼬치에 끼워요. 얕은 홈이 뒤를 보게 해요. 이어서 손잡이 기어를 오른쪽 기둥에 끼워요. 둥근 턱이 앞을 보고, 기어의 넓은 쪽이 오른쪽에 와요. 바퀴를 조금씩 돌리면 이가 서로 물려요.",
        "링크의 큰 고리를 손잡이 기어의 둥근 턱에, 작은 구멍을 핀 꼬치에 끼워요. 얕은 홈이 앞을 봐요.",
        f"앞 팔(둥근 끝이 큰 쪽)을 둥근 턱이 뒤를 보게 해요. 큰 구멍은 왼쪽 기둥에, 작은 구멍은 핀 꼬치에 끼워요. {SK_A} mm 꼬치 1개를 왼쪽 기둥 끝의 구멍에 옆으로 밀어 넣어요. 양쪽이 똑같이 나오게 해요.",
        f"손잡이 판을 오른쪽 기둥에 끼워요. 손잡이 기어의 돌기 둘이 손잡이 판의 구멍 둘에 들어가고, 손잡이가 오른쪽에 와요. 끝까지 누른 채 {SK_D} mm 꼬치 1개를 통의 옆 구멍에 아래에서 밀어 넣어요. 양쪽이 비슷하게 나오게 해요.",
        "손잡이를 잡고 시계 반대 방향으로 천천히 돌려요. 왼쪽 바퀴의 표시 홈을 보며 언제 빨라지고 언제 느려지는지 찾아봐요. 손가락은 손잡이만 잡아요. 거꾸로 돌려도 돌아가요.",
    ],
    ask=["왼쪽 바퀴가 가장 빠를 때 손잡이는 어디에 있나요? 가장 느릴 때는 어디에 있나요?",
         "링크를 빼면 손잡이 기어와 작은 기어의 이는 어떻게 될까요? 돌리면서 두 기어의 가운데 사이가 달라지는지 살펴보세요."],
    simplify=[
        f"이의 수 24개, 18개, 24개와 축이 벗어난 양 {EC:g} mm, 두 막대의 길이 {LB:g} mm, 두 축 사이 거리는 모델(책의 기계를 본뜬 3D 설계)과 같은 비율이에요. 그래서 빠르기도 0.34배에서 1.66배까지로 같아요. 손잡이 기어의 축은 바닥판에서 떨어지게 {DX[1] - 1.15 * SC:.1f} mm 올렸어요.",
        f"모델은 팔 한 장이 앞에만 있어요. 여기서는 팔 두 장이 기어 앞뒤에서 핀 꼬치의 두 끝을 잡아요. 한쪽만 잡으면 꼬치가 부러지기 쉬워요. 팔이 두 장이라 부품이 하나 늘었어요. 뒤 팔은 둥근 끝을 작게 해서, 팔이 조금 기울어도 기어에 안 닿아요.",
        f"모델의 링크는 손잡이 기어 가운데의 가는 핀에 끼워요. 그런데 축을 굵게 하면 핀 자리와 부딪쳐요. 여기서는 기어 가운데의 큰 둥근 턱(지름 {2 * DISC:.1f} mm)을 링크의 고리가 감싸요. 턱의 가운데가 기어의 가운데라서 움직임은 같아요.",
        f"링크의 핀 쪽 둥근 끝은 지름 {2 * NB:g} mm, 앞 팔의 핀 쪽 둥근 끝은 지름 {2 * AB:g} mm, 왼쪽 바퀴 앞의 둥근 단은 지름 {2 * COV_A:.1f} mm로 크게 했어요. 셋이 막대 사이의 깊은 틈을 메워요. 그 틈에 손가락이 끼지 않게 하려고요. 링크 뒷면의 한쪽은 비스듬히 깎았어요. 왼쪽 바퀴가 조금 기울어도 이가 링크를 스치지 않아요.",
        f"이의 높이를 가운데 원에서 {M:g} mm에서 {HA:.2f} mm로 낮추고, 이의 두께를 기어마다 {THIN:g} mm씩 얇게 했어요. 조금 굵게 뽑혀도 뻑뻑하지 않게 하려고요. 이의 옆면이 누운 정도는 모델과 같아요.",
        f"모델의 기어는 살이 5개나 4개인 바큇살 모양이고 두께가 {0.1 * SC:.1f} mm예요. 여기서는 구멍 없이 막고 {TG:g} mm로 두껍게 했어요. 바큇살 사이에 손가락이 끼지 않아요.",
        f"책에는 손잡이가 없어요. 여기서는 축에서 {CR:g} mm 떨어진 곳에 지름 {2 * HAN_R:g} mm 손잡이를 달았어요. 손잡이 판은 링크가 앞으로 빠지지 않게 덮는 뚜껑이기도 해요. 서포트 없이 뽑으려고 손잡이 기어와 나누고 돌기 둘로 이었어요.",
        "모델은 축이 뒤판에 바로 박혀 있어요. 여기서는 받침판에 기둥 둘이 서 있고, 그 둘레를 바퀴가 돌아요. 받침판은 새로 더한 부품이에요.",
        f"도는 자리마다 틈이 있어요. 손잡이를 꽉 잡아도 왼쪽 바퀴의 이끝이 앞뒤로 모두 {LASH:.1f} mm쯤 놀아요.",
    ],
    note="서포트(허공에 뜬 곳을 받치는 기둥)는 필요 없어요. 모든 부품을 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 뽑아요. "
         "기어의 첫 층이 옆으로 퍼지면(코끼리 발) 이가 걸려요. 칼로 살살 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 15) for m in movers(a).values()] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, K.min_wall(sl) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


def support_faces(m):
    """뽑는 자세에서 45도 넘게 뜬 면의 넓이와 그 높이들"""
    tm = K.to_mesh(m)
    q = (tm.face_normals[:, 2] < -0.72) & (tm.triangles_center[:, 2] > 0.05)
    a, z = tm.area_faces[q], tm.triangles_center[q, 2]
    return float(a.sum()), sorted({round(float(v), 1) for v, s in zip(z, a) if s > 0.5})


def ratio(deg):
    """손잡이가 1 돌 때 왼쪽 바퀴가 도는 빠르기(실제 움직임의 식)"""
    d = np.asarray(deg, float)
    a, b = kin(d - 0.05)["a"], kin(d + 0.05)["a"]
    return (np.mod(b - a + math.pi, TAU) - math.pi) / (0.1 * DEG)


def check():
    procs = far_start()
    rows = []
    lo_x, hi_x, lo_y, hi_y = extent()
    wl = _walls()
    R = far_join(procs)
    add = lambda n, ok, tx: rows.append(K.row(n, ok, tx))   # noqa: E731
    S_ = GUIDE["steps"]
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안, 바닥판에 안 닿음", all(K.name_of(*K.hole(n)) == n for n in H_ANCH) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP + 2,
        f"받침판 꼬치 {'·'.join(H_ANCH)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BOARD_Y[0]:g}~{K.BOARD_Y[1]:g}, 바닥판 윗면 {K.BASE_TOP:g})")
    q = np.arange(0.0, 360.0, 0.25)
    v, tb = ratio(q), kin([0.0, 1 / DEG * 1.6, 180.0])
    ang = [float(x) / DEG for x in tb["a"]]
    mr = R["mesh_real()"]
    add("원본과 같은 움직임: 손잡이 한 바퀴에 왼쪽 바퀴도 한 바퀴, 빠르기는 0.34배에서 1.66배", abs(v.min() - 0.338) < 2e-3 and abs(v.max() - 1.662) < 2e-3 and abs(v.mean() - 1) < 1e-3 and all(abs(a - b) < 0.02 for a, b in zip(ang, (155.118, 301.121, 384.312))),
        f"빠르기 {v.min():.3f}~{v.max():.3f}배(원본 0.338~1.662), 평균 {v.mean():.4f}. 손잡이 0·91.67·180도일 때 왼쪽 바퀴 {ang[0]:.2f}·{ang[1]:.2f}·{ang[2]:.2f}도(원본 155.12·301.12·384.31)")
    add("실제 단면의 이가 이론대로 물림: 미는 선이 밑원에 닿고, 손이 한 일과 바퀴가 한 일이 같음", max(abs(mr[i] - mr[k]) for i, k in ((0, 2), (1, 2), (3, 5), (4, 5))) < 0.6 and 0.93 < mr[6] and mr[7] < 1.07,
        f"미는 선과 중심의 거리: 작은 기어 {mr[0]:.2f}~{mr[1]:.2f}(이론 {mr[2]:.2f}), 왼쪽 바퀴 {mr[3]:.2f}~{mr[4]:.2f}(이론 {mr[5]:.2f}) mm. 마찰이 없을 때 일의 비 {mr[6]:.3f}~{mr[7]:.3f}(이끝에서 다음 이로 넘어갈 때 조금 흔들림)")
    v1, w1, n1 = max(R[f"nominal_overlaps({j},3)"] for j in range(3))
    add("실제 입체끼리 겹침 0(한 바퀴 동안)", v1 <= TOL_V, f"{n1}자세(1.5도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1}")
    lm, lh = [R[f"lock_mu({i})"] for i in range(len(FAT))], R["lock_hands()"]
    nf = lambda q: f"윤곽 {q[0]:+.1f} 축 {q[1]:+.1f}"   # noqa: E731
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", lm[0][2] == 0 and min([lm[0][0], lm[0][1]] + lh) >= LOCK_NEED,
        f"모든 접촉에 같은 마찰, 0.5도마다 {len(TH)}자세. 앞으로 {lm[0][0]:.3f}, 거꾸로 {lm[0][1]:.3f}. 손이 손잡이를 미는 여섯 경우(판 가까이·손잡이 끝 곱하기 곧게·축 쪽 15도·앞뒤 15도) " + "·".join(f"{x:.2f}" for x in lh))
    add("뽑은 윤곽이 한쪽으로 0.3 mm 씩 통통하거나 홀쭉해도, 맞물린 두 축 사이가 0.3 mm 달라도 한 바퀴 내내 돌고 안 끼임", all(q[2] == 0 and min(q[:2]) >= LOCK_NEED for q in lm) and R["fat_gap()"] >= 0.1,
        "이가 서로 파고들어 못 도는 자세 수와 잠기기 시작하는 마찰(앞·거꾸로): " + "; ".join(f"{nf(q)} mm {v[2]}개 {v[0]:.2f}·{v[1]:.2f}" for q, v in zip(FAT, lm)))
    ht = {n: (a, b) for n, a, b in R["hand_table()"]}
    tx = lambda v: "못 돎" if v is None else f"{v:.2f}"   # noqa: E731
    ok_ = lambda v, k: v is not None and v <= HAND / k   # noqa: E731
    add("손 10 뉴턴 안에서 천천히 돌아감(부품 무게, 마찰 0.5 에서 5배 넘게 남음)", all(ok_(ht["빈손 0.5"][i], 5) for i in (0, 1)), "가장 나쁜 자리·나쁜 손 방향에서 " + ", ".join(f"마찰 {m} 앞으로 {tx(ht[f'빈손 {m}'][0])}, 거꾸로 {tx(ht[f'빈손 {m}'][1])}" for m in (0.2, 0.3, 0.5, 0.77)) + " 뉴턴")
    add("손 10 뉴턴으로 넉넉히 돌아감(왼쪽 바퀴 이끝에 1 뉴턴 짐, 마찰 0.5, 손을 15도 비스듬히 밀 때까지 1.5배 이상)", all(ok_(ht[n_][i], 1.5) for n_ in ("짐 0.5", "짐 가벼움 0.5") for i in (0, 1)),
        "가장 나쁜 자리·나쁜 손 방향에서 " + ", ".join(f"마찰 {m} 앞으로 {tx(ht[f'짐 {m}'][0])}, 거꾸로 {tx(ht[f'짐 {m}'][1])}" for m in (0.0, 0.2, 0.3, 0.5)) + f" 뉴턴(한계 {HAND / 1.5:.2f}). 부품을 꽉 찬 무게로 본 값이고, 속을 15퍼센트만 채운 무게(0.6배)로는 마찰 0.5 에서 {tx(ht['짐 가벼움 0.5'][0])}·{tx(ht['짐 가벼움 0.5'][1])}. 1초에 두 바퀴로 돌리면 마찰 0.5 에서 {tx(ht['짐 빨리 0.5'][0])}·{tx(ht['짐 빨리 0.5'][1])}")
    add("1초에 두 바퀴로 돌려도 손 10 뉴턴 안(마찰 0.5 에서 5배, 0.77 에서 1.1배 이상)", all(ok_(ht["빨리 0.5"][i], 5) and ok_(ht["빨리 0.77"][i], 1.1) for i in (0, 1)),
        "부품 무게와, 빨라졌다 느려졌다 하는 데 드는 힘까지: " + ", ".join(f"마찰 {m} 앞으로 {tx(ht[f'빨리 {m}'][0])}, 거꾸로 {tx(ht[f'빨리 {m}'][1])}" for m in (0.5, 0.77)) + " 뉴턴")
    kp = R["keep_report()"]
    add("손으로 당겨도 안 빠짐: 모양이 막음(입체를 옮겨 봄, 막는 부품도 잡혀 있음)", all(f <= 0.35 and v > 0.3 for _, f, v in kp), "; ".join(f"{n} {f:.2f} mm 가서 닿고 {v:.1f}" for n, f, v in kp) + " 세제곱 mm 넘게 걸림. 핀 꼬치는 두 팔 구멍에, 왼쪽 축 꼬치는 기둥 구멍에, 오른쪽 축 꼬치는 통의 구멍에 꼭 끼움")
    pv, pw = max(R[f"play_hits({j},3)"] for j in range(3))
    th, sk_ = R["tilts()"], R["slack()"]
    add("놀음: 부품이 저마다 틈만큼 비키고 기울어도 다른 층의 부품과 안 닿음(여덟 방향, 20도마다)", pv <= TOL_V, f"옆으로 {CLR:g} mm, 앞뒤로 " + "·".join(f"{x:.2f}" for x in sk_) + " mm(왼쪽 축에 꿴 것, 손잡이 쪽, 작은 기어, 링크), 기울기 " + "·".join(f"{x / DEG:.2f}" for x in th.values()) + f"도. 겹침 최대 {pv:.4f} 세제곱 mm {pw}. 맞물리거나 한 축에 꿰여 맞닿는 짝은 위의 겹침 검사와 다음 검사가 봄")
    sk2 = R["stack_tilt()"]
    add("왼쪽 바퀴와 두 팔은 낮은 턱끼리만 맞닿아 미끄러짐: 앞뒤 틈을 다 써서 함께 기울어도 턱 말고는 안 닿음", min(sk2[1:3]) >= 0.1, f"서로 {sk2[0]:.2f}도까지 기울 때(그 앞에서 턱 끝이 걸림) 턱 밖에 남는 틈 앞 팔 {sk2[1]:.2f}, 뒤 팔 {sk2[2]:.2f} mm(여덟 자세, 열두 방향). 서로 맞닿는 것을 무시하고 저마다 끝까지 기운다고 치면 {sk2[3]:.2f} mm 파고드는 셈이지만 턱이 먼저 닿아 그렇게 못 기욺")
    pd_ = R["play_deg()"]
    la = pd_[2] * DEG * (RA + HA)
    add("헛도는 양을 재어 글에 적음", abs(la - LASH) <= 0.25, f"손잡이를 붙박을 때 왼쪽 바퀴의 이끝이 앞뒤로 모두 노는 양 {la:.2f} mm({pd_[2]:.2f}도). 손잡이 기어와 작은 기어 사이 {pd_[0]:.2f}도, 작은 기어와 왼쪽 바퀴 사이 {pd_[1]:.2f}도")
    st, both = R["stress_rows()"], R["stress_rows('50·50')"]
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 2도마다): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s_ <= l_ for _, s_, l_ in st["rows"]),
        "바퀴·작은 기어·손잡이 기어의 테, 팔, 링크를 여덟 방향으로 50 뉴턴으로 밀거나 붙잡고 손잡이는 10 뉴턴, 또 그 반대. 바퀴 테·손잡이 기어와 손잡이 판의 테·손잡이·링크를 한 손으로 앞으로 당기거나 뒤로 누르는 50 뉴턴도 봄(팔은 앞으로 10 뉴턴). 벽 네 겹만 세고 속은 빈 것으로 침. 가장 큰 힘: " + "; ".join(f"{dict(tooth='이', link='링크', arm='팔')[k]} {st['F'][k][0]:.0f} 뉴턴({st['F'][k][1]})" for k in ("tooth", "link", "arm"))
        + ". " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in st["rows"]) + ". 참고(판정에 안 넣음): 두 손이 테와 손잡이를 다 50 뉴턴으로 맞비틀면 한계의 " + f"{max(s_ / l_ for _, s_, l_ in both['rows']):.2f}배까지. " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in both["rows"] if s_ > l_ / 1.1))
    ap_ = R["anchor_pull()"]
    ag = [R[f"arm_grip({j},4)"] for j in range(4)]
    add("앞 팔은 손가락을 뒤로 걸어 당길 수 없음(그래서 앞으로 당기는 힘은 10 뉴턴까지만 봄)", sum(q[4] for q in ag) == 0 and ag[0][1] <= 1.0 and min(q[0] for q in ag) >= 0.95, f"팔 바로 뒤는 넓이의 {100 * min(q[0] for q in ag):.0f}퍼센트 넘게 링크와 왼쪽 바퀴의 단이 {ag[0][1]:.1f} mm 뒤에서 막음(앞뒤로 {R['slack()'][0]:.2f} mm 놀아도 {ag[0][1] + R['slack()'][0]:.1f} mm). 손잡이 6도마다, 팔 둘레 1 mm 마다, 안팎과 깊이로 0.5 mm 마다 가장 가는 손가락 끝(지름 10 이 7.5 까지 눌림)을 대어 본 {sum(q[2] for q in ag)}자리에서 팔 뒤로 1 mm 넘게 걸리는 자리 {sum(q[4] for q in ag)}. 가장자리를 옆에서 집으면 마찰만 남음. 옆으로 미는 50 뉴턴은 위의 부러짐 검사(가운데, 둥근 끝의 바깥)")
    add(f"받침판 꼬치 {len(H_ANCH)}개({'·'.join(H_ANCH)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + ". 10 뉴턴과 한 손 50 뉴턴 모두 밀기·앞으로 당기기·누르기·비스듬히 26방향, 테 둘레 30도마다")
    fg, fw = R["finger_scan()"]
    add(f"손잡이: 축에서 18 mm 이상, 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR >= 18 and HTOP <= TIP and fg >= FING_NEED, f"축에서 {CR:g}, 끝 {HTOP:.1f}, 가장 가까운 것 {fw} {fg:.1f} mm")
    free_, rule = {q: pinch_join(R, *q) for q in GROWS}, {q: pinch_join(R, *q, 1) for q in GROWS}
    top_ = lambda d: max(d.items(), key=lambda z: z[1][0])   # noqa: E731
    exc = {frozenset(q) for q in COVERED + (PUSHED,)}
    open_, hid = lambda p: {k: v for k, v in p.items() if frozenset(k) not in exc}, lambda p: {k: v for k, v in p.items() if frozenset(k) in exc}   # noqa: E731
    tx_ = lambda q: "{}~{} {:.1f} 뉴턴(손잡이 {:.0f}도, 벌어진 각 {:.0f}도)".format(*q[0], *q[1])   # noqa: E731
    nm_ = lambda q: ("가는 손가락" if q[1] else "굵은 손가락") + (f" 윤곽 {q[0]:+.1f} mm" if q[0] else " 윤곽 그대로")   # noqa: E731
    reach = {}
    for j in range(24):
        for a, b, d_, n_, h_, f_ in R[f"finger_reach({j},24)"]:
            o = reach.setdefault((a, b, d_), [0, 0, 0])
            o[0], o[1], o[2] = o[0] + n_, o[1] + h_, o[2] + f_
    add(f"손가락 끼임(공통 셈법, 0.25도·0.5 mm 마다, 굵은 손가락 16 이 12 까지와 가는 손가락 10 이 7.5 까지, 윤곽 그대로와 0.3 mm 통통·홀쭉): 닫히는 틈에서 {PINCH_LIM:.1f} 뉴턴 아래", all(v[0] <= PINCH_LIM for p in free_.values() for v in open_(p).values()),
        f"두 방향, 이의 골까지 실제 윤곽. 아래 검사의 일곱 짝 말고 모든 쌍에서 아무 자리도 안 뺌(다른 부품이 덮은 자리도, 벌어진 각이 90도를 넘는 자리도 셈). 굵은 손가락 윤곽 그대로: " + "; ".join(tx_(q) for q in sorted(open_(free_[GROWS[0]]).items(), key=lambda z: -z[1][0])[:6]) + ". 가장 센 짝: " + "; ".join(f"{nm_(q)} {tx_(top_(open_(free_[q])))}" for q in GROWS))
    add("다른 부품이 먼저 막거나 밀려나는 일곱 짝: 공통 셈법의 두 예외(이미 덮인 자리, 눌린 때 90도 넘게 벌어져 밀려나는 자리)로 세어 한도 아래이고, 덮인 여섯 짝은 실제 입체에서 손가락이 두 부품에 함께 닿는 자리 0", all(v[0] <= PINCH_LIM for p in rule.values() for v in hid(p).values()) and all(v[2] == 0 for v in reach.values()) and all(v[3] > OPEN_MAX for p in free_.values() for k, v in p.items() if frozenset(k) == frozenset(PUSHED)),
        "예외를 넣은 값의 최대: " + "; ".join(f"{nm_(q)} " + (tx_(top_(hid(rule[q]))) if hid(rule[q]) else "끼는 자리 없음") for q in GROWS) + ". 예외를 빼면: " + "; ".join(tx_(q) for q in hid(free_[GROWS[0]]).items()) + f". 덮여서 뺀 자리 {sum(R[f'pinch_json({j},{g},{t})'][2] for g, t in GROWS for j in range(PIN_SEG))}곳, 그 자리의 틈 빠르기 값 최대 {max(R[f'pinch_json({j},{g},{t})'][3] for g, t in GROWS for j in range(PIN_SEG)):.0f}"
        + f". 링크~팔은 가장 센 자리가 눌리는 내내 벌어진 각 {min(v[3] for p in free_.values() for k, v in p.items() if frozenset(k) == frozenset(PUSHED)):.0f}도를 넘음. 입체: 손잡이 3도마다, 깊이 1 mm 마다, {len(WAYS)}방향으로 손가락(살이 0.3 mm 눌림)을 넣어 옆면이든 앞뒷면이든 두 부품에 함께 닿은 자리/대어 본 자리: " + "; ".join(f"{a}~{b} " + "·".join(f"{reach[a, b, d_][2]}/{reach[a, b, d_][0]}" for d_ in (16.0, 12.0, 10.0, 7.5)) for a, b in COVERED) + "(지름 16·12·10·7.5)")
    ap = R["assembly_path()"]
    w = max(v for _, v in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음(실제 입체를 움직임)", w <= TOL_V, ", ".join(n for n, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    eye = dict(링크=N1 - N0 - NEST, 기어=TG - NEST, 바퀴=RA - HA - ROOT - RPA)
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(list(wl.values()) + list(eye.values())) >= K.MIN_WALL, ", ".join(f"{q['label'].split('(')[0]} {wl[q['file']]:.2f}" for q in PARTS if wl[q["file"]] < 90) + f", 얕은 홈 밑에 남는 두께 링크 {eye['링크']:.1f}, 작은 기어 {eye['기어']:.1f}")
    tips = {"받침판": (SK_BACK + SK_AN, Z_BASE), "핀": (PIN_Z + SK_P, F1)}
    add("꼬치 길이 5 mm 단위·15 이상, 앞 끝 60 mm 이내, 핀 꼬치는 앞 팔 앞으로 1 mm 넘게 나옴", all(x <= TIP for x, _ in tips.values()) and tips["핀"][0] - F1 >= 1.0 and PIN_Z >= B0 and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK <= -K.BOARD_T and CZ_D + SKR <= TIP and SK_A / 2 >= POST_A + 2 and SK_D / 2 >= math.sqrt(HUB_D ** 2 - KX ** 2) + 1,
        f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 앞 끝 {x:.1f}(부품 {y:.1f})" for k, (x, y) in tips.items()) + ". 받침판 꼬치는 도는 바퀴에 안 닿게 앞면과 나란함. 가로 꼬치 둘은 기둥과 통 양쪽으로 나와 손으로 뺄 수 있음")
    msgs, ok = [], True
    for q in PARTS:
        m = q["make"]()
        bb, (oh, _), wt = m.bounding_box(), support_faces(m), _watertight(m)
        ok = ok and wt and max(bb[3] - bb[0], bb[4] - bb[1]) <= K.BED - 6 and abs(bb[2]) < 1e-6 and len(m.decompose()) == 1 and oh < 2.0
        msgs.append(f"{q['label'].split('(')[0]} {bb[3] - bb[0]:.0f}, {bb[4] - bb[1]:.0f}, 높이 {bb[5]:.1f}(뜬 면 {oh:.1f})" + ("" if wt else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 출력판 안, 45도 넘게 뜬 면 없음", ok, "; ".join(msgs))
    cut = {}
    for x, y in re.findall(r"(\d+) mm (\d+)개", S_[0]):
        cut[int(x)] = cut.get(int(x), 0) + int(y)
    used = {}
    for t_ in S_[1:]:
        for x, y in re.findall(r"(\d+) mm 꼬치(?: (\d+)개)?", t_):
            used[int(x)] = used.get(int(x), 0) + int(y or 1)
    texts = [GUIDE["principle"], GUIDE["note"]] + S_ + GUIDE["ask"] + GUIDE["simplify"] + [q["label"] + " " + q["pose"] for q in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and cut == used and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and 5 <= len(S_) <= 9 and all(h in S_[1] for h in H_ANCH)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC, C_POST = ("#c8a165", "#6b4f2a"), ("#fdba74", "#b45309")
C_BASE, C_A, C_B, C_C, C_LINK, C_ARM, C_CRANK, C_HAN = ("#fde3c4", "#b45309"), ("#bfdbfe", "#1e40af"), ("#bbf7d0", "#166534"), ("#fde68a", "#92400e"), ("#fecaca", "#b91c1c"), ("#dbe3ec", "#475569"), ("#fef3c7", "#a16207"), ("#f59e0b", "#92400e")
COL = {"arm": C_ARM, "A": C_A, "B": C_B, "C": C_C, "link": C_LINK, "disc": C_C, "han": C_HAN, "post": C_POST}
HAN = (HX, HAN_R)
VIEW = 60.0                                        # 조립 그림의 손잡이 각


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def front_layers(a=START):
    """앞에서 본 모양을 뒤에서부터 쌓은 차례: [(무엇, 윤곽, 색)]"""
    d, p = all_solids(a), pose(a)
    at_ = lambda g, q: put(g, *p[q])   # noqa: E731
    pl = lambda n: K.D.man_plan(d[n])   # noqa: E731
    out = [("받침판", pl("받침판"), C_BASE)] + [(n, pl(n), SKC) for n in PEGS.values()]
    out += [("뒤 팔", pl("뒤 팔"), C_ARM), ("왼쪽 바퀴", pl("왼쪽 바퀴"), C_A), ("왼쪽 바퀴", at_(circ(COV_A).difference(circ(RPA)), "A"), C_A), ("왼쪽 바퀴", at_(K.stadium((MARK[0], 0), (MARK[1], 0), 2 * MARK[2]), "A"), ("#ef4444", "#7f1d1d")),
            ("작은 기어", pl("작은 기어"), C_B), ("손잡이 기어", pl("손잡이 기어"), C_C), ("손잡이 기어", at_(circ(DISC).difference(circ(RPD, (-EC, 0.0))), "C"), C_C)]
    out += [("손잡이 기어", at_(circ(DW_R, q), "C"), C_C) for q in DW_AT] + [("링크", pl("링크"), C_LINK), ("앞 팔", pl("앞 팔"), C_ARM), ("기둥", circ(POST_A, AX).union(circ(POST_D, DX)), C_POST), ("왼쪽 축 꼬치", pl("왼쪽 축 꼬치"), SKC), ("핀 꼬치", pl("핀 꼬치"), SKC)]
    return out + [("손잡이 판", pl("손잡이 판"), C_CRANK), ("손잡이 판", at_(circ(HUB_D, (-EC, 0.0)).difference(circ(RPD, (-EC, 0.0))), "C"), C_CRANK), ("통 속 기둥", circ(POST_D, DX), C_POST), ("오른쪽 축 꼬치", pl("오른쪽 축 꼬치"), SKC), ("손잡이 판", at_(circ(HAN_R, (HX, 0.0)), "C"), C_HAN)]


def phase_pic(f, cx, cy, s, a, title):
    f.at(cx, cy + 95 * s, s)
    outs = outlines()
    ps = pose(a)
    for name in ("A", "B", "C", "link", "disc", "arm"):
        g = put(outs[name], ps[name][0], ps[name][1])
        f.path(g, COL[name][0], COL[name][1], 0.8, 0.85 if name == "link" else 1.0)
        if name == "A":
            cor = [(12, -1.5), (29, -1.5), (29, 1.5), (12, 1.5)]
            bar = circ(0.05, cor[0]).union(circ(0.05, cor[1]))
            bar = bar.union(circ(0.05, cor[2])).union(circ(0.05, cor[3]))
            f.path(put(bar.convex_hull, ps["A"][0], ps["A"][1]), "#dc2626", "#dc2626", 0.8, 1.0)
    f.path(put(circ(HAN[1], (HAN[0], 0)), ps["C"][0], ps["C"][1]), COL["han"][0], COL["han"][1], 0.8, 1.0)
    for ax in (AX, DX):
        f.path(circ(7, ax), COL["post"][0], COL["post"][1], 0.8, 1.0)
    f.text(cx, cy + 84 * s + 16, title, "s", "middle", True)


def draw_ratio(f, x0: float, y0: float, w: float, h: float,
               deg: Sequence[float], val: Sequence[float]) -> None:
    """0~360°(가로)×0~2(세로) 그래프를 SVG 조각으로 만들어 f.raw에 덧붙인다."""
    if w <= 0 or h <= 0:
        raise ValueError(f"w, h must be positive, got w={w}, h={h}")
    if len(deg) != len(val) or len(deg) < 2:
        raise ValueError(f"deg and val need the same length >= 2, got {len(deg)} and {len(val)}")
    if any(not -1e-9 <= d <= 360 + 1e-9 for d in deg) or \
       any(not 0.0 <= v <= 2.0 for v in val):
        raise ValueError("each deg must be in 0..360 and each val in 0..2")

    px = lambda d: x0 + d / 360.0 * w        # 각(도) -> 픽셀 x
    py = lambda v: y0 + (1.0 - v / 2.0) * h  # 비(0~2) -> 픽셀 y (칸 위가 2)
    pts = [(px(d), py(v)) for d, v in zip(deg, val)]
    one_y = py(1)
    s = [f'<rect x="{x0:.2f}" y="{y0:.2f}" width="{w:.2f}" height="{h:.2f}" '
         f'fill="#ffffff" stroke="#334155"/>']
    for d in range(0, 361, 45):
        x = px(d)
        if d % 360:  # 0도·360도 세로선은 테두리와 겹치므로 생략
            s.append(f'<line x1="{x:.2f}" y1="{y0:.2f}" x2="{x:.2f}" y2="{y0 + h:.2f}" stroke="#cbd5e1"/>')
        s.append(f'<text x="{x:.2f}" y="{y0 + h + 16:.2f}" font-size="11" text-anchor="middle" fill="#334155">{d}도</text>')
    for v in (0, 0.5, 1, 1.5, 2):
        y = py(v)
        if 0 < v < 2:  # 0, 2 가로선도 테두리와 겹치므로 생략
            style = ' stroke-dasharray="5 4"' if v == 1 else ""
            col = "#64748b" if v == 1 else "#cbd5e1"
            s.append(f'<line x1="{x0:.2f}" y1="{y:.2f}" x2="{x0 + w:.2f}" y2="{y:.2f}" stroke="{col}"{style}/>')
        s.append(f'<text x="{x0 - 6:.2f}" y="{y + 4:.2f}" font-size="11" text-anchor="end" fill="#334155">{v:g}</text>')
    for i in range(len(deg) - 1):
        (xa, ya), (xb, yb) = pts[i], pts[i + 1]
        v1, v2 = val[i], val[i + 1]
        if (v1 - 1.0) * (v2 - 1.0) < 0:  # v=1 선을 가로지르면 교차점에서 둘로 나눔
            t = (1.0 - v1) / (v2 - v1)
            xm = px(deg[i] + t * (deg[i + 1] - deg[i]))
            quads = (((xa, ya), (xm, one_y), v1), ((xm, one_y), (xb, yb), v2))
        else:
            quads = (((xa, ya), (xb, yb), v1),)
        for p, q, vv in quads:
            if vv == 1.0:
                continue
            col = "#fed7aa" if vv > 1.0 else "#bfdbfe"
            s.append(f'<polygon points="{p[0]:.2f},{p[1]:.2f} {q[0]:.2f},{q[1]:.2f} '
                     f'{q[0]:.2f},{one_y:.2f} {p[0]:.2f},{one_y:.2f}" fill="{col}" opacity="0.6"/>')
    s.append('<polyline points="' + " ".join(f"{x:.2f},{y:.2f}" for x, y in pts) +
             '" fill="none" stroke="#dc2626" stroke-width="2.5"/>')
    s.append(f'<text x="{x0 + w / 2:.2f}" y="{y0 + h + 32:.2f}" font-size="12" text-anchor="middle" fill="#334155">손잡이를 돌린 각</text>')
    s.append(f'<text x="{x0:.2f}" y="{y0 - 8:.2f}" font-size="12" text-anchor="start" fill="#334155">왼쪽 큰 바퀴의 빠르기(손잡이의 몇 배)</text>')
    f.raw("".join(s))


def draw_assembly():
    f = K.Fig(1240, 1240)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "파란 이름 = 꼬치 구멍. 파란색 = 왼쪽 큰 바퀴, 초록색 = 작은 기어, 노란색 = 손잡이 기어와 손잡이 판, 빨간색 = 링크, 회색 = 팔. 뒤에 가려진 꼬치도 그렸어요.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    for n, g, (c, e) in front_layers(VIEW):
        f.path(g, c, e, 0.9, 0.55 if n in ("손잡이 판", "링크") else 0.95)
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    p, b = pose(VIEW), pose(VIEW)["B"][1]
    f.label(*polar(RA - 1, 150, AX), -92, 166, "왼쪽 큰 바퀴", "middle")
    f.label(*polar(RB, 40, b), 72, 162, "작은 기어", "start")
    f.label(AX[0] + 30, (AX[1] + b[1]) / 2 + 5, -10, 167, "팔(앞뒤 두 장)", "middle")
    f.label((p["C"][1][0] + b[0]) / 2 + 8, (p["C"][1][1] + b[1]) / 2 + 8, 78, 122, "링크", "start")
    f.label(*polar(RA, -20, p["C"][1]), 78, 40, "손잡이 기어", "start")
    f.label(*polar(PLATE - 2, 200, p["C"][1]), -62, 60, "손잡이 판", "end")
    f.label(*polar(CR, VIEW, DX), 78, 104, "손잡이", "start")
    f.label(*AX, -92, 100, "왼쪽 기둥", "middle")
    f.label(DX[0], DX[1] - 4, -62, 34, "벗어난 축(오른쪽 기둥)", "end")
    f.arc_arrow(*DX, 52, 285, 335)
    f.text(850, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(880, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(START)
    for n, (c, e) in (("받침판", C_BASE), ("뒤 팔", C_ARM), ("왼쪽 바퀴", C_A), ("작은 기어", C_B), ("손잡이 기어", C_C), ("링크", C_LINK), ("앞 팔", C_ARM), ("손잡이 판", C_CRANK), ("핀 꼬치", SKC), ("왼쪽 축 꼬치", SKC), ("오른쪽 축 꼬치", SKC)):
        f.path(side_proj(d[n]), c, e, 0.9, 0.75)
    f.label(3, 32, 40, 22, "받침판", "start")
    f.label(G0 + 3, AX[1] + 33, 44, 168, "왼쪽 큰 바퀴", "start")
    f.label(F1 - 1, AX[1] - 8, 50, 148, "앞 팔", "start")
    f.label(PIN_Z + SK_P - 0.5, pose(START)["B"][1][1], 50, 134, "핀 꼬치", "start")
    f.label(N1 - 1, 98, 50, 110, "링크", "start")
    f.label(HTOP - 4, DX[1], 58, 92, "손잡이", "start")
    f.label(P1 - 1, DX[1] - 26, 48, 40, "손잡이 판", "start")
    f.text(20, 690, "손잡이를 시계 반대 방향으로 한 바퀴 돌릴 때(빨간 줄 = 왼쪽 바퀴의 표시 홈, 각도는 손잡이가 오른쪽일 때부터)", "t", "start", px=True)
    q = np.arange(0.0, 361.0, 3.0)
    v = ratio(q)
    lo, hi = float(q[int(np.argmin(v))]), float(q[int(np.argmax(v))])
    pics = sorted([(0.0, "손잡이가 오른쪽"), (lo, f"가장 느릴 때({lo:.0f}도)"), (180.0, "손잡이가 왼쪽"), (hi, f"가장 빠를 때({hi:.0f}도)")])
    for i, (a, tx) in enumerate(pics):
        phase_pic(f, 165 + 303 * i, 840, 1.35, a, "①②③④"[i] + " " + tx)
    draw_ratio(f, 90, 1010, 1080, 130, list(q), [float(x) for x in v])
    K.notes(f, 1215, ["● 주황 칸 = 왼쪽 바퀴가 손잡이보다 빠른 동안, 파란 칸 = 느린 동안. 한 바퀴를 다 돌면 둘 다 꼭 한 바퀴예요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 1330)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def put(m, cx, cy, S, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 12, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        z = b[2] + 1.1
        while z <= b[5] - 0.2 + 1e-9:
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
            z += 2.1
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, ln in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, ln, "s", "middle", px=True)
    put(wheel_make(), 220, 190, 2.8, "왼쪽 큰 바퀴", [f"이 {ZA}개, 이의 두께 {TG:.1f}. 구멍 지름 {2 * RPA:.1f}", f"앞의 둥근 단 지름 {2 * COV_A:.1f}, 높이 {N1 - G1:.1f}"])
    put(small_make(), 620, 190, 2.8, "작은 기어", [f"이 {ZB}개, 두께 {TG:.1f}. 구멍 지름 {2 * RQ:.1f}", "얕은 홈이 있는 쪽이 뒤예요"])
    put(driver_make(), 1010, 190, 2.8, "손잡이 기어", [f"이 {ZC}개. 구멍이 가운데에서 {EC:g} 벗어났어요", f"둥근 턱 지름 {2 * DISC:.1f}, 돌기 지름 {2 * DW_R:g}"])
    put(crank_make(), 210, 520, 2.8, "손잡이 판", [f"지름 {2 * PLATE:.1f}, 두께 {P1 - P0:.0f}", f"손잡이는 구멍에서 {CR:g}, 지름 {2 * HAN_R:g}"])
    put(link_make(), 610, 520, 2.6, "링크", [f"두 구멍 사이 {LB:g}, 두께 {N1 - N0:.1f}", f"큰 구멍 지름 {2 * RS:.1f}"])
    put(armb_make(), 960, 660, 2.4, "뒤 팔", [f"두 구멍 사이 {LB:g}, 두께 {T_ARM:g}", f"둥근 끝 지름 {2 * ABB:g}"])
    put(arm_make(), 1010, 450, 2.4, "앞 팔", [f"두 구멍 사이 {LB:g}, 두께 {T_ARM:g}", f"둥근 끝 지름 {2 * AB:g}"])
    put(base_make(), 620, 965, 2.8, "받침판", [f"두께 {Z_BASE:g}. 기둥 지름 {2 * POST_A:g}(왼쪽), {2 * POST_D:g}(오른쪽)"])
    K.notes(g, 1290, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


ORDER = [(), ("받침판",), ("뒤 팔", "핀 꼬치"), ("왼쪽 바퀴",), ("작은 기어", "손잡이 기어"), ("링크",), ("앞 팔", "왼쪽 축 꼬치"), ("손잡이 판", "오른쪽 축 꼬치"), ()]      # 단계마다 새로 끼우는 것


def draw_steps():
    lay, T, pegs, steps, done = front_layers(), GUIDE["steps"], list(H_ANCH), [], set()
    post = {"기둥"}
    for i, names in enumerate(ORDER):
        q = dict(cap=T[i])
        if names:
            q["new"] = [g for n, g, _ in lay if n in names or (i == 1 and n in post)]
        if done:
            q["old"], q["sk_old"] = [g for n, g, _ in lay if n in done or n in post and "손잡이 판" not in done], pegs
        if i == 1:
            q["sk"] = pegs
        if i == 6:
            q.update(arrows=[(AX[0] - 44, AX[1], AX[0] - 16, AX[1])], stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_PA, "old"), ("뒤 팔", G0 - Z_PA, "old"), ("왼쪽 바퀴", N1 - G0, "old"), ("앞 팔", F1 - N1, "new")], rod=False, stack_title="왼쪽 기둥 옆모습(왼쪽 뒤, 오른쪽 앞)")
        if i == 7:
            q["arrows"] = [(DX[0] + KX, DX[1] - 48, DX[0] + KX, DX[1] - 20)]
        if i == len(ORDER) - 1:
            q["spin"] = [(*DX, 52, 285, 340)]
        done |= set(names)
        steps.append(q)
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름).", "모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(START), statics()
    pr = lambda f_, m: dict(kind="print", file=f"222-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda ln, at, m: dict(kind="skewer", len=ln, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_AN, h, st[n]) for h, n in PEGS.items()]),
        dict(text=T[2], add=[pr("arm-back", mv["뒤 팔"]), sk(SK_P, "핀", mv["핀 꼬치"])]),
        dict(text=T[3], add=[pr("wheel", mv["왼쪽 바퀴"])]),
        dict(text=T[4], add=[pr("small", mv["작은 기어"]), pr("driver", mv["손잡이 기어"])]),
        dict(text=T[5], add=[pr("link", mv["링크"])]),
        dict(text=T[6], add=[pr("arm-front", mv["앞 팔"]), sk(SK_A, "", st["왼쪽 축 꼬치"])]),
        dict(text=T[7], add=[pr("crank", mv["손잡이 판"]), sk(SK_D, "통", mv["오른쪽 축 꼬치"])]),
        dict(text=T[8], add=[]),
    ])
