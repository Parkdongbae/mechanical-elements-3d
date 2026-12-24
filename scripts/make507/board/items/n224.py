# 224 지름이 변하는 풀리 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m224.ts, 설계표 docs/mm507-sheets/224.md.
# 원문: This represents an expanding pulley. On turning pinion, d, to the right or left, a similar motion is imparted to wheel, c, which, by means of curved slots cut therein,
#   thrusts the studs fastened to arms of pulley outward or inward, thus augmenting or diminishing the size of the pulley.
#   작은 기어 d 를 돌리면 바퀴 c 가 돌고, c 의 굽은 홈이 풀리 팔의 핀을 바깥이나 안으로 밀어 풀리의 지름이 커지고 작아진다.
#
# 원본 그대로: 팔 여섯(테 조각과 한 몸), 이 36 과 10, 바퀴 홈 여섯(바퀴가 시계로 돌면 커짐), 지름이 변하는 비 2.09/1.77. 원본과 다르게 한 것과 까닭은 GUIDE.simplify.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). O = 풀리 가운데, P = 작은 기어 축.
# 각: w = 홈 바퀴가 돈 각(도, 반시계 +, 0 이면 가장 작음, -W_ALL 이면 가장 큼), th = 손잡이가 놓인 각(뒤판에서). 두 기어의 이가 서로 한가운데 있을 때 th = knob_ang(w).
# 앞뒤(z) 쌓기: 받침판 0~4(둘레 벽·꼬치 기둥은 17 까지, 가운데 둥근 턱과 쐐기 여섯은 10.3 까지, 홈 바퀴 축 기둥은 16.9 까지) · 팔 4.3~10.3(핀은 22.3 까지) · 홈 바퀴 10.6~16.6 · 작은 기어 11~16.5
#   (테 조각 밑의 바닥은 3.2, 테 조각의 앞면은 8.8) · 앞판 17~25(핀을 안내하는 홈은 22.8 까지, 그 앞은 좁은 틈) · 앞판 가운데 통 33 · 손잡이 팔 33.15~40(통 49) · 손잡이 끝 60
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                        # 나눠 맡긴 셈(--job)으로 불렸을 때
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import core as K

NO = 224
NAME = "지름이 변하는 풀리"
MODEL = "m224"
DEG = math.pi / 180

# ═════════════════ 원본 값(k224.ts, 설계표) ═════════════════
M_RMIN, M_RMAX = 0.885, 1.045                     # 풀리 바깥 반지름(모델 단위)
M_DW, M_DP = 59.2, 213.2                          # 모델에서 홈 바퀴와 작은 기어가 도는 각
NW, NP = 36, 10                                   # 이 수
RIM0 = 62.0                                       # 가장 작을 때의 풀리 바깥 반지름
SC = RIM0 / M_RMIN                                # mm / 단위 70.1(3D 모델은 50)
STROKE = RIM0 * (M_RMAX / M_RMIN - 1)             # 팔이 나오는 거리 11.21(모델과 같은 비)
RIM1 = RIM0 + STROKE

# ═════════════════ 치수 ═════════════════
CLR = 0.2                                         # 도는 자리의 틈(한쪽)
GAP = 0.65                                        # 핀과 홈, 팔과 골 사이(한쪽). 두 윤곽이 0.3 mm 씩 통통해도 움직임
BL = 0.8                                          # 두 기어의 이 사이(한쪽)
PIN_R = 2.3                                       # 팔의 핀 반지름
RC0 = 37.0                                        # 가장 작을 때 홈 가운데 줄의 반지름(클수록 홈이 덜 가파름. 홈 바깥 끝과 이뿌리 사이 살이 정함)
W_ALL = 78.2                                      # 홈 바퀴가 도는 각(클수록 홈이 덜 가파름. 손잡이가 멈춤 기둥에 막혀 한 바퀴를 못 넘는 것이 정함)
LEAD = 0.2                                        # 홈이 바깥으로 나아가는 기울기(어느 자리에서나 같음). 핀이 홈 벽에 붙어 비키는 양까지 넣어 되풀이해 풂
for _ in range(40):
    LEAD = math.log(1.0 + (STROKE + 2 * GAP * math.hypot(1.0, LEAD)) / RC0) / (W_ALL * DEG)
DR = GAP * math.hypot(1.0, LEAD)                  # 홈 벽에 붙은 핀이 홈 가운데 줄에서 비키는 양(팔 쪽으로)
RC1 = RC0 + STROKE + 2 * DR
ME = 80.0 - W_ALL                                 # 홈이 두 끝에서 더 간 각: 홈의 바깥 끝이 이(10도마다)의 바로 밑에 와서 살이 두꺼움
MOD = 3.25
RPW, RPP = MOD * NW / 2, MOD * NP / 2             # 피치 반지름 58.5, 16.25
CD = RPW + RPP                                    # 두 축 사이 74.75
TRIM = 0.35                                       # 두 기어의 이끝을 낮춘 양: 통통하게 뽑혀 두 축의 틈까지 다 써도 이끝이 이뿌리에 안 닿음
RTW, RTP = RPW + MOD - TRIM, RPP + MOD - TRIM     # 이끝
AP = 30.0                                         # 풀리 가운데에서 작은 기어를 보는 각
O = (-20.0, 90.0)
P = (O[0] + CD * math.cos(AP * DEG), O[1] + CD * math.sin(AP * DEG))
S0 = RC0 + DR                                     # 가장 작을 때 핀의 반지름(작게 돌려 온 벽에 붙음)
ARM_W = 10.0                                      # 팔의 폭
ARM_IN = S0 - 2 * DR - 12.35                      # 핀에서 안쪽 끝까지: 골이 서로 만나는 데 바로 앞까지 길게(안내가 길수록 테 끝에 걸린 짐에 덜 뻑뻑함)
SLOT_ARM = 4.8                                    # 팔에 난 긴 구멍의 폭(가볍게)
RIM_T = 5.0                                       # 테 조각의 두께(반지름 쪽)
SEAM = 3.6                                        # 가장 작을 때 이웃한 테 조각 사이
CH = ARM_W / 2 + GAP                              # 팔이 미끄러지는 골의 반폭
DRUM = S0 - 2 * DR - ARM_IN - 0.75                # 가운데 둥근 턱(팔이 더 못 들어가는 데)
BLOCK_R = RIM0 - RIM_T - 2 * DR - 1.6             # 쐐기의 바깥 끝
POST_R = 7.0                                      # 홈 바퀴의 축 기둥
CAV = 75.8                                        # 테 조각이 움직이는 방의 반지름
CAV_P = RTP + 0.9                                 # 작은 기어가 도는 방
WALL_T = 3.2
RH, KNOB_R, KLOBE = 42.0, 6.6, 7.4                # 축에서 손잡이까지, 손잡이, 그 둘레 귀(팔의 반폭)
HUB_R = 18.0
R_CUP = RH + KLOBE + 1.3                          # 앞판의 귀: 손잡이 팔이 늘 앞판 위에 있어 가장자리와 엇갈리지 않음
JR, OCTW, HEX_GAP = 7.75, 14.3, 0.12               # 작은 기어의 굴대, 앞쪽 팔각
KEY_CUT = 0.45                                    # 팔각의 한 면을 더 깎은 양(한 방향으로만 끼워지게)
BOSS_R, PAD_R = 14.5, 9.5                         # 앞판 가운데 통, 작은 기어 앞면의 낮은 턱
STOP = (18.6, 24.0)                               # 멈춤 기둥의 안팎 반지름
STOP_A = AP + 180.0                               # 멈춤 기둥이 선 쪽(작은 기어 축에서)
RP_ = 6.5                                         # 꼬치 기둥의 반지름
WALL, SKIN = 1.6, 1.2                             # 벽 4겹, 위아래 면: 속 채움은 힘을 받는다고 치지 않음
BORE = OCTW / 2 - 2 * WALL                        # 굴대 속 구멍
SLOT_W, RIB, TIE, TIE_L = 6.6, 2.8, 3.0, 30.0     # 보는 창의 폭(눌린 가는 손가락 7.5 mm 도 못 들어감), 창 사이의 살, 가로 살의 폭과 간격
SLIT = 2.75                                       # 핀 앞의 좁은 틈(반폭)
TICKS = (125, 130, 135, 140, 145)                 # 지름 눈금(mm)
H_PEG = ("C14", "D15", "A6", "B3", "C2", "O2", "P3", "S8", "R14", "P15", "N15")      # 앞판·받침판·뒤판을 함께 지나는 꼬치

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_LOW = 4.6, 3.8                        # 바닥: 팔이 얹히는 줄, 테 조각 밑(낮춤)
REL = 1.5                                         # 테 조각의 앞면을 팔보다 낮춘 양: 팔은 폭 10 인 줄에서만 앞뒤로 닿아, 기울어도 테 끝이 걸려 뻑뻑해지거나 작은 기어의 이에 걸리지 않음
A0, A1, PIN1 = 4.9, 10.3, 22.3                    # 팔의 뒷면, 앞면, 핀 끝
Z_SEAT = 10.3                                     # 가운데 턱·쐐기·작은 기어 밑 선반의 앞면
W0, W1 = 10.6, 16.6                               # 홈 바퀴
G0, G1 = 11.0, 16.5                               # 작은 기어
Z_TOP = 17.0                                      # 받침판 벽의 앞면 = 앞판의 뒷면
AX = 0.15                                         # 굴대가 앞뒤로 노는 양(한쪽)
C1, CG = 25.4, 22.8                               # 앞판의 앞면, 핀 안내 홈의 끝
BORE1 = 36.0                                      # 앞판 가운데 통의 앞면
STOP0, STOP1 = 35.0, 39.8                         # 멈춤 기둥의 발 앞면, 기둥 앞면
ARM0 = BORE1 + AX
ARM1, HUB, KNOB_TOP = 43.6, 51.8, 60.0
SK_BACK = -8.0
SK_PEG, SK_X, SK_K = 35, 20, 15
TIP = 60.0

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
MUS = (0.0, 0.2, 0.3, 0.5)
FAT = ((0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3), (0.2, -0.2), (-0.2, 0.2))      # 뽑기 오차: (모든 윤곽이 한쪽으로 통통한 양, 두 축 사이가 멀어진 양)
TOL_V = 0.01
Z_HAND = KNOB_TOP - FING_L / 2
Z_GEAR, Z_WHEEL = (G0 + G1) / 2, (W0 + W1) / 2


# ═════════════════ 도우미 ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def up(m, z):
    return m.translate((0.0, 0.0, float(z)))


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - gap <= q[i + 3] and q[i] - gap <= p[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게). 앞뒤 어느 쪽을 바닥에 놓아도 안 새는 첫 값을 씀"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if all(_watertight(_flat(q.rotate((a, 0.0, 0.0)))) for a in (0.0, 180.0)):
            break
    return q


def put(g, a, c):
    """윤곽을 a 도 돌려 c 로 옮김"""
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def teardrop(cx, cy, r, up=(0.0, -1.0)):
    """둥근 구멍에 up 쪽으로 45도 지붕을 얹은 것(눕혀 뽑아도 뜬 면이 없게). GLM 이 짠 것을 줄여 씀"""
    t = r / math.sqrt(2.0)
    roof = Polygon([(cx - t, cy + t), (cx + t, cy + t), (cx, cy + 2 * t)])
    return circ(r, (cx, cy), 32).union(affinity.rotate(roof, math.degrees(math.atan2(up[1], up[0])) - 90.0, origin=(cx, cy))).buffer(0)


def pol(r, a, c=(0.0, 0.0)):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


# ═════════════════ 움직임 ═════════════════
def rc_of(w):
    """홈 바퀴 각 w 에서 팔의 줄 위에 온 홈 가운데 줄의 반지름"""
    return RC0 * np.exp(-LEAD * np.asarray(w, float) * DEG)


def pin_at(w, d=0):
    """핀의 반지름. d 1: 크게 하는 쪽으로 돌릴 때(안쪽 벽이 밂), -1: 작게 할 때(바깥 벽이 밂), 0: 홈 가운데"""
    return rc_of(w) - d * DR


def rim_of(s):
    """핀의 반지름 → 풀리 바깥 반지름"""
    return s - S0 + RIM0


LASH = 2 * BL / math.cos(20 * DEG) / RPP / DEG    # 두 기어의 이 사이에서 작은 기어가 헛도는 각


def knob_ang(w):
    """손잡이의 각(두 기어의 이가 서로 한가운데)"""
    return AP - (np.asarray(w, float) + W_ALL / 2) * NW / NP


TH0, TH1 = float(knob_ang(0.0)) - LASH / 2, float(knob_ang(-W_ALL)) + LASH / 2      # 손잡이가 도는 두 끝(작게, 크게)


# ═════════════════ 앞모습 윤곽 ═════════════════
def slot_path(n=60):
    """홈 바퀴의 첫 홈 가운데 줄(바퀴 좌표)"""
    f = np.linspace(-ME, W_ALL + ME, n)
    return LineString([pol(RC0 * math.exp(LEAD * a * DEG), a) for a in f])


@lru_cache(None)
def slots_plan():
    s = slot_path().buffer(PIN_R + GAP, 24)
    return unary_union([put(s, 60.0 * k, (0.0, 0.0)) for k in range(6)])


@lru_cache(None)
def gear_plans():
    """(홈 바퀴의 바깥 윤곽(이가 +x), 작은 기어(이 사이가 -x)): 작은 기어는 조금 부푼 홈 바퀴가 굴러간 자리를 원판에서 뺀 것이라 어느 자리에서나 이 사이가 BL 만큼 뜸"""
    wheel = K.CM.involute_gear(NW, MOD, s=math.pi * MOD / 2 - 0.5)
    return wheel.intersection(circ(RTW, n=192)), cut_pinion(wheel, CD, NW, NP, RTP, BL)


def cut_pinion(wheel, c, nw, np_, tip, clear, step=0.4):
    """홈 바퀴와 물려 굴러가는 작은 기어의 윤곽(GLM 이 짠 것을 고쳐 씀)"""
    keep, cut = circ(tip + 1.0), []
    for w in np.arange(-15.0, 15.0 + step / 2, step):
        g = affinity.translate(affinity.rotate(wheel.buffer(clear, 12), w, origin=(0, 0)), -c, 0.0).intersection(keep.buffer(2.0))
        cut.append(affinity.rotate(g, w * nw / np_, origin=(0, 0)))
    one = unary_union(cut)
    g = circ(tip).difference(unary_union([affinity.rotate(one, 360.0 / np_ * k, origin=(0, 0)) for k in range(np_)]))
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area).buffer(-0.3, 8).buffer(0.3, 8).simplify(0.004)


TOOTH = float((NW / NP) * (0.0 - AP) * -1.0 + AP - knob_ang(0.0))      # 손잡이 팔을 +x 로 놓았을 때 작은 기어의 윤곽이 돌아간 각(w = 0 일 때 이 사이가 풀리 가운데를 봄)


@lru_cache(None)
def pinion_plan():
    """작은 기어(손잡이 팔이 +x 인 좌표)"""
    return affinity.rotate(gear_plans()[1], TOOTH, origin=(0, 0))


WHEEL_WIN, WIN_R = [pol(20.9, 30.0 + 60.0 * k) for k in range(6)], 8.6      # 가볍게 하는 구멍


@lru_cache(None)
def wheel_plan():
    g = gear_plans()[0].difference(slots_plan()).difference(circ(POST_R + CLR))
    return g.difference(unary_union([circ(WIN_R, c, 48) for c in WHEEL_WIN]))


@lru_cache(None)
def arm_plan():
    """팔과 테 조각(팔이 +x, 원점 = 풀리 가운데, 가장 작을 때의 자리). 앞뒤·위아래가 대칭"""
    c = (RIM0 + STROKE / 2)
    ring = circ(c, (RIM0 - c, 0.0), 256).difference(circ(c - RIM_T, (RIM0 - c, 0.0), 256))
    u, n = np.array(pol(1.0, 30.0)), np.array(pol(1.0, -60.0))
    a = n * SEAM / 2
    half = Polygon([a - u * 5, a + u * 120, a + u * 120 + n * 150, a - u * 5 + n * 150])
    ring = ring.intersection(half).intersection(affinity.scale(half, 1, -1, origin=(0, 0)))
    ring = ring.buffer(-0.8, 16).buffer(0.8, 16)
    bar = box(S0 - ARM_IN, -ARM_W / 2, RIM0 - RIM_T / 2, ARM_W / 2)
    g = ring.union(bar)
    return g.buffer(2.0, 16).buffer(-2.0, 16).union(bar).simplify(0.003)      # 팔과 테 사이의 안쪽 모서리를 둥글게


@lru_cache(None)
def lever_plan():
    """손잡이 팔(손잡이가 +x)"""
    return circ(HUB_R).union(LineString([(0.0, 0.0), (RH, 0.0)]).buffer(KLOBE, 48)).simplify(0.003)


@lru_cache(None)
def stop_plan():
    """멈춤 기둥(P 가 원점): 두 옆면이 두 끝 자세의 손잡이 팔 옆면과 딱 붙는 고리 조각"""
    g = circ(STOP[1]).difference(circ(STOP[0]))
    for a, s in ((TH1, 1.0), (TH0 + 360.0, -1.0)):
        u, n = np.array(pol(1.0, a)), np.array(pol(1.0, a + 90.0 * s))
        q = n * KLOBE
        g = g.intersection(Polygon([q, q + u * 60, q + u * 60 + n * 90, q + n * 90 - u * 60, q - u * 60]))
    return max(getattr(g, "geoms", [g]), key=lambda q: q.distance(Point(*pol(20.0, STOP_A))) * -1.0)


def stop_foot():
    """멈춤 기둥의 발: 가운데 통과 이어진 부채꼴(손잡이 팔 뒷면보다 낮음)"""
    return circ(STOP[1]).intersection(stop_plan().union(circ(1.0)).convex_hull.buffer(0.01))


@lru_cache(None)
def body_plan():
    """받침판과 앞판의 바깥 윤곽(조립 좌표)"""
    g = unary_union([circ(CAV + WALL_T, O, 192), circ(R_CUP, P, 192)] + [circ(RP_, K.hole(h)) for h in H_PEG])
    return g.buffer(6.0, 48).buffer(-6.0, 48).simplify(0.005)


@lru_cache(None)
def room_plan():
    """홈 바퀴와 작은 기어 높이의 방"""
    return circ(CAV, O, 192).union(circ(CAV_P, P))


def pegs_plan(r):
    return unary_union([circ(r, K.hole(h), 48) for h in H_PEG])


@lru_cache(None)
def pockets():
    """받침판 귀의 속을 비운 자리(앞판이 덮음)"""
    g = body_plan().buffer(-WALL_T).difference(room_plan().buffer(WALL_T)).difference(pegs_plan(RP_))
    return [q for q in getattr(g.buffer(-3.0, 16).buffer(3.0, 16), "geoms", [g]) if q.area > 60.0]


@lru_cache(None)
def blocks_plan():
    """팔 사이의 쐐기 여섯과 가운데 둥근 턱(O 가 원점)"""
    ch = unary_union([put(box(0.0, -CH, 200.0, CH), 60.0 * k, (0.0, 0.0)) for k in range(6)])
    return circ(BLOCK_R).difference(ch).union(circ(DRUM)).buffer(-0.6, 12).buffer(0.6, 12)


def guide_line(w, a=0.0, b=0.0):
    """앞판에서 팔 여섯의 핀이 지나는 곧은 홈(O 가 원점). w 반폭, a·b 는 두 끝을 늘린 양"""
    s = LineString([(S0 - 2 * DR - 0.9 - a, 0.0), (S0 + STROKE + 2 * DR + 0.6 + b, 0.0)]).buffer(w, 24)
    return unary_union([put(s, 60.0 * k, (0.0, 0.0)) for k in range(6)])


VIEW = (S0 + STROKE + 2 * DR + 0.6 + PIN_R + GAP + 2.3, CAV - 1.0)                 # 팔 끝에서 테 조각이 보이는 곧은 창(안팎 반지름)


def rim_line():
    s = LineString([(VIEW[0] + SLOT_W / 2, 0.0), (VIEW[1] - SLOT_W / 2, 0.0)]).buffer(SLOT_W / 2, 24)
    return [put(s, 60.0 * k, (0.0, 0.0)) for k in range(6)]


def tick(d):
    """지름 눈금 하나(O 가 원점): 왼쪽 창의 위쪽 살(130, 140)과 아래쪽 살(125, 135, 145)에. 테 조각의 바깥 가장자리가 이 줄에 오면 지름이 d"""
    y = 1.0 if d % 10 == 0 else -1.0
    return LineString([(-d / 2, y * (SLOT_W / 2 + 2.2)), (-d / 2, y * (SLOT_W / 2 + 7.2))]).buffer(0.6, cap_style="flat")


@lru_cache(None)
def windows():
    """앞판의 보는 창(조립 좌표): 풀리 가운데를 도는 둥근 줄, 팔마다 곧은 창, 작은 기어 둘레의 둥근 줄"""
    at = lambda g: affinity.translate(g, *O)                                               # noqa: E731
    solid = unary_union([at(guide_line(PIN_R + GAP + 2.4)), at(unary_union([q.buffer(RIB) for q in rim_line()])), circ(P_SOLID, P), affinity.translate(stop_foot().buffer(2.2), *P), pegs_plan(K.FIT_D / 2 + 2.6),
                         at(box(-VIEW[1], -SLOT_W / 2 - 9.4, -VIEW[0], SLOT_W / 2 + 9.4))])
    keep = circ(CAV - 1.0, O, 192).difference(solid)
    out = arc_windows(O, [14.8 + i * (SLOT_W + RIB) for i in range(7)], keep)
    foot = affinity.translate(stop_foot().buffer(2.2), *P)                                 # 멈춤 기둥의 발 밑은 막힌 채로 둠(허공에 안 뜨게)
    ring = room_plan().buffer(-1.0).difference(unary_union([at(unary_union([q.buffer(RIB) for q in rim_line()])), pegs_plan(K.FIT_D / 2 + 2.6)]))
    return out + [at(q) for q in rim_line()] + arc_windows(P, [BOSS_R + 3.2 + SLOT_W / 2], ring.difference(foot), 6.0, 24.0)


P_SOLID = BOSS_R + 3.2 + SLOT_W + RIB             # 작은 기어 둘레에서 둥근 줄 창이 안 들어오는 자리


def arc_windows(c, radii, keep, tie=TIE, tie_l=TIE_L):
    """둥근 줄마다 폭 SLOT_W 인 창, 사이마다 가로 살(n220 에서 옮김)"""
    out = []
    for i, r in enumerate(radii):
        k = math.ceil(2 * math.pi * r / tie_l)
        ties = [LineString([pol(r - 6.0, a, c), pol(r + 6.0, a, c)]).buffer(tie / 2, cap_style="flat") for a in (360.0 * (j + 0.5 * (i % 2)) / k for j in range(k))]
        g = circ(r + SLOT_W / 2, c).difference(circ(r - SLOT_W / 2, c)).difference(unary_union(ties)).intersection(keep).buffer(-1.0, 8).buffer(1.0, 8)
        out += [q for q in getattr(g, "geoms", [g]) if q.area > 24.0]
    return out


@lru_cache(None)
def cover_plan():
    """앞판 앞모습(조립 좌표, 창과 핀 앞의 좁은 틈까지 뚫린 것)"""
    return body_plan().difference(unary_union(windows())).difference(affinity.translate(guide_line(SLIT), *O)).difference(circ(JR + CLR, P))


# ═════════════════ 입체 ═════════════════
def prism_y(g, y0, y1):
    """(x, z) 윤곽을 y 쪽으로 뽑음"""
    return K.prism(g, y0, y1).transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


def octo(w):
    r = w / 2 / math.cos(math.pi / 8)
    return Polygon([(r * math.cos((22.5 + 45 * k) * DEG), r * math.sin((22.5 + 45 * k) * DEG)) for k in range(8)])


def key_plan(e=0.0):
    """굴대 앞쪽: 한 면(손잡이 쪽)을 더 깎은 팔각"""
    return octo(OCTW + 2 * e).intersection(box(-50.0, -50.0, OCTW / 2 - KEY_CUT + e, 50.0))


CROSS_Z = HUB - 2.1 - K.FIT_D / 2 * math.sqrt(2.0)      # 가로지르는 꼬치의 높이(지붕 위 살 2 mm)
KEY_Y = SK_X / 2 + 0.3 + K.FIT_D / 2              # 빗장 꼬치의 자리(가로 꼬치 바깥 끝 바로 너머)


def cross_hole(blind):
    """가로 꼬치 구멍. 팔의 y 쪽으로 뻗음. blind: 한쪽 끝이 막힌 것(손잡이 팔의 통)"""
    return prism_y(teardrop(0.0, CROSS_Z, K.FIT_D / 2, (0.0, 1.0)), -SK_X / 2 - 0.2 if blind else -30.0, 30.0)


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표). 뒷면을 바닥에 놓고 뽑음"""
    b, room, o = body_plan(), room_plan(), lambda g: affinity.translate(g, *O)
    m = K.prism(b, 0.0, Z_BASE) + K.prism(b.difference(room), Z_BASE - 0.01, Z_TOP) + K.prism(b.difference(circ(CAV, O, 192)), Z_BASE - 0.01, Z_SEAT)
    m = m + K.prism(o(blocks_plan()), Z_BASE - 0.01, Z_SEAT) + _cyl(POST_R, Z_SEAT - 0.01, Z_TOP - 0.1, *O) + _cone(POST_R + 0.3, POST_R, Z_SEAT - 0.01, Z_SEAT + 0.3, *O)
    m = m - K.prism(o(circ(CAV, n=192).difference(circ(BLOCK_R)).difference(unary_union([put(box(0.0, -ARM_W / 2, 200.0, ARM_W / 2), 60.0 * k, (0.0, 0.0)) for k in range(6)]))), Z_LOW, Z_BASE + 0.02)
    for q in pockets():
        m = m - K.prism(q, Z_BASE, Z_TOP + 1)
    return tidy(m - K.prism(pegs_plan(K.FIT_D / 2), -1.0, Z_TOP + 1))


def arm_holes(e=0.0):
    """팔 막대의 핀 안팎에 난 긴 구멍 둘(가볍게)"""
    return unary_union([LineString([(x0 + SLOT_ARM / 2, 0.0), (x1 - SLOT_ARM / 2, 0.0)]).buffer(SLOT_ARM / 2 - e, 16) for x0, x1 in ((S0 - ARM_IN + 3.0, S0 - PIN_R - 2.6), (S0 + PIN_R + 2.6, RIM0 - RIM_T - 2.0))])


@lru_cache(None)
def arm_local(e=0.0):
    """팔(팔이 +x, 가장 작을 때의 자리): 막대 + 테 조각 + 핀. 뒷면을 바닥에 놓고 뽑음. e 는 통통하게 뽑힌 양"""
    g = arm_plan().buffer(e, 8) if e else arm_plan()
    g = g.difference(arm_holes(e))
    top = g.intersection(box(0.0, -ARM_W / 2 - e, RIM0 - 0.4, ARM_W / 2 + e))
    m = K.prism(g, A0, A1 - REL) + K.prism(top, A1 - REL - 0.01, A1) + _cyl(PIN_R + e, A1 - 0.01, PIN1 - 0.5, S0) + _cone(PIN_R + e, PIN_R + e - 0.5, PIN1 - 0.501, PIN1, S0)
    return tidy(m)


@lru_cache(None)
def wheel_local(e=0.0):
    """홈 바퀴(w = 0). 뒷면을 바닥에 놓고 뽑음. 이마다가 아니라 여섯 이의 앞면에 맞춤 표시"""
    g, q = wheel_plan().union(unary_union([circ(WIN_R + 1.0, c, 24) for c in WHEEL_WIN])), WIN_R - e
    m = K.prism(g.buffer(e, 8) if e else g, W0, W1)
    hole_ = mf.CrossSection([[(0.0, W0 - 1.0), (q + 1.8, W0 - 1.0), (q, W0 + 0.8), (q, W1 + 1.0), (0.0, W1 + 1.0)]]).revolve(96)
    for c in WHEEL_WIN:                           # 가볍게 하는 구멍. 뒤쪽 모서리는 비스듬히: 기운 팔의 안쪽 끝이 구멍에 걸리지 않게
        m = m - hole_.translate((*c, 0.0))
    for k in range(6):
        m = m - mark_cut(put(MARK_W, AP + 60.0 * k, (0.0, 0.0)), W1)
    return tidy(m)


MARK_W = box(RPW - 4.3, -0.5, RPW - 1.3, 0.5)     # 홈 바퀴의 맞춤 표시(이의 가운데 줄)
MARK_P = box(PAD_R + 0.4, -0.6, RPP - 3.4, 0.6)   # 작은 기어의 맞춤 표시(이 사이의 가운데 줄)


def mark_cut(g, z):
    return K.prism(g, z - 0.6, z + 1.0)


@lru_cache(None)
def pinion_local(e=0.0):
    """작은 기어 + 굴대(손잡이 팔이 +x 인 좌표). 이 쪽을 바닥에 놓고 굴대가 위로 서게 뽑음"""
    g = pinion_plan().buffer(e, 8) if e else pinion_plan()
    m = K.prism(g, G0, G1) + _cyl(PAD_R, G1 - 0.01, Z_TOP - AX) + _cyl(JR, Z_TOP - AX - 0.01, ARM0 - 0.05) + K.prism(key_plan(), ARM0 - 0.06, HUB)
    m = m - mark_cut(put(MARK_P, AP + 180.0 - float(knob_ang(0.0)), (0.0, 0.0)), G1)
    return tidy(m - cross_hole(False) - _cyl(BORE, G0 - 1.0, CROSS_Z - K.FIT_D / 2 - 5.0) - _cone(BORE, 0.05, CROSS_Z - K.FIT_D / 2 - 5.001, CROSS_Z - K.FIT_D / 2 - 5.001 + BORE - 0.05))


@lru_cache(None)
def lever_local():
    """손잡이 팔(손잡이가 +x): 판 + 가운데 통(열쇠 팔각 구멍, 가로 구멍, 빗장 구멍) + 손잡이. 뒷면을 바닥에 놓고 뽑음"""
    p = lever_plan()
    low = mf.Manifold.batch_hull([K.prism(circ(HUB_R - 0.4), ARM0, ARM0 + 0.1), K.prism(circ(HUB_R), ARM0 + 0.45, ARM0 + 0.5)])
    bar = LineString([(0.0, 0.0), (RH, 0.0)])
    low = low + mf.Manifold.batch_hull([K.prism(bar.buffer(KLOBE - 0.4, 48), ARM0, ARM0 + 0.05), K.prism(bar.buffer(KLOBE, 48), ARM0 + 0.45, ARM0 + 0.5)])      # 바닥 모서리를 비스듬히 깎음
    m = low + K.prism(p, ARM0 + 0.45, ARM1) + _cyl(HUB_R, ARM1 - 0.01, HUB) + _cyl(KNOB_R, ARM1 - 0.01, KNOB_TOP - 0.8, RH) + _cone(KNOB_R, KNOB_R - 0.8, KNOB_TOP - 0.801, KNOB_TOP, RH)
    return tidy(m - K.prism(key_plan(HEX_GAP), ARM0 - 1, HUB + 1) - cross_hole(True) - _cyl(K.FIT_D / 2, HUB - SK_K + 2.0, HUB + 1, 0.0, KEY_Y, 48))


@lru_cache(None)
def cover_asm():
    """앞판(조립 좌표): 창 뚫린 판 + 앞으로 나온 통과 멈춤 기둥. 뒷면을 바닥에 놓고 뽑음"""
    o, p = (lambda g: affinity.translate(g, *O)), (lambda g: affinity.translate(g, *P))
    m = K.prism(body_plan().difference(unary_union(windows())), Z_TOP, C1)
    m = m + _cyl(BOSS_R, C1 - 0.01, BORE1, *P) + K.prism(p(stop_plan()), STOP0 - 0.01, STOP1) + K.prism(p(stop_foot()), C1 - 0.01, STOP0)
    m = m - _cyl(JR + CLR, 0.0, BORE1 + 1, *P)
    for k in range(6):                            # 핀을 안내하는 곧은 홈: 뒤는 넓고 앞은 좁은 틈(그 사이는 45도)
        s = guide_one(k)
        m = m - K.prism(o(s(PIN_R + GAP)), Z_TOP - 1, CG) - mf.Manifold.batch_hull([K.prism(o(s(PIN_R + GAP)), CG - 0.01, CG), K.prism(o(s(SLIT)), CG + PIN_R + GAP - SLIT, CG + PIN_R + GAP - SLIT + 0.01)]) - K.prism(o(s(SLIT)), CG, C1 + 1)
    m = m - K.prism(pegs_plan(K.FIT_D / 2), 0.0, C1 + 1)
    for d in TICKS:
        m = m - K.prism(o(tick(d)), C1 - 0.7, C1 + 1)
    return tidy(m)


def guide_one(k):
    s = LineString([(S0 - 2 * DR - 0.9, 0.0), (S0 + STROKE + 2 * DR + 0.6, 0.0)])
    return lambda w: put(s.buffer(w, 24), 60.0 * k, (0.0, 0.0))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_PEG:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "앞판": cover_asm()}
    for h in H_PEG:
        d[f"꼬치 {h}"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_PEG)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


@lru_cache(None)
def cross_skewer():
    return _cyl(K.SKEWER_D / 2, -SK_X / 2, SK_X / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, CROSS_Z))


@lru_cache(None)
def key_skewer():
    return _sk(0.0, KEY_Y, HUB - SK_K + 2.0, HUB + 2.0)


ARMS = tuple(f"팔 {k + 1}" for k in range(6))


def arm_solid(k, s, e=0.0):
    """팔 k 를 핀의 반지름이 s 인 자리에"""
    return arm_local(e).translate((s - S0, 0.0, 0.0)).rotate((0.0, 0.0, 60.0 * k)).translate((*O, 0.0))


def wheel_solid(w, e=0.0):
    return wheel_local(e).rotate((0.0, 0.0, w)).translate((*O, 0.0))


def knob_solids(th):
    at_ = lambda m: m.rotate((0.0, 0.0, th % 360.0)).translate((*P, 0.0))                   # noqa: E731
    return {"작은 기어": at_(pinion_local()), "손잡이 팔": at_(lever_local()), "가로 꼬치": at_(cross_skewer()), "빗장 꼬치": at_(key_skewer())}


def movers(w, d=0):
    """홈 바퀴 각 w 의 모든 움직이는 부품. d: 크게(1)·작게(-1) 돌리며 닿은 쪽 벽에 붙은 채(기어의 이도), 0 이면 모두 한가운데"""
    s = float(pin_at(w, d))
    return {**{n: arm_solid(k, s - d * -0.01) for k, n in enumerate(ARMS)}, "홈 바퀴": wheel_solid(w), **knob_solids(float(knob_ang(w)) + d * (LASH / 2 - 0.06))}


def all_solids(w, d=0):
    return {**movers(w, d), **statics()}


# ═════════════════ 닿는 자리와 힘: 팔 하나(팔이 +x, 풀리 가운데가 원점) ═════════════════
RIM_TIP = (16.0, 27.5)                            # 핀에서 테 조각 두 끝까지(팔 쪽, 옆)
WHEEL_R = RTW                                     # 홈 바퀴가 팔의 앞면을 덮는 데


@lru_cache(4096)
def arm_sets(s, e=0.0):
    """팔이 틈 안에서 놓일 수 있는 자세(옆·앞뒤로 비키고 세 쪽으로 기움)의 모든 꼭짓점에서, 함께 닿는 접촉 다섯의 모임들.
    접촉: 골의 두 옆벽(안쪽 끝·바깥 끝, 앞뒤 모서리마다), 앞판 홈의 두 벽(핀의 뒤·앞 모서리), 바닥(안쪽 끝·바깥 끝·테 조각의 두 끝), 홈 바퀴 뒷면. 서로 함께 닿을 수 없는 짝은 저절로 빠짐.
    돌려줌 (모임 번호들, 점, 법선(팔을 미는 쪽), 홈 바퀴와 닿는 것인가)"""
    g, hw, hr, xi, xo, C = GAP - 2 * e, ARM_W / 2 + e, PIN_R + e, s - ARM_IN - e, BLOCK_R + e, []
    zb, zf = A0 - Z_BASE, W0 - A1
    for sg in (1.0, -1.0):
        C += [((x, sg * hw, z), (0.0, -sg, 0.0), g, 0) for x in (xi, xo) for z in (A0, A1)] + [((s, sg * hr, z), (0.0, -sg, 0.0), g, 0) for z in (Z_TOP, PIN1)]
        xt, yt, far = s + RIM_TIP[0], sg * RIM_TIP[1], s - S0 + RIM0
        C += [((xi, sg * hw, A0), (0, 0, 1), zb, 0), ((far, sg * hw, A0), (0, 0, 1), zb, 0), ((xt, yt, A0), (0, 0, 1), A0 - Z_LOW, 0)]
        C += [((x, sg * hw, A1), (0, 0, -1), zf, 1) for x in (xi, min(far, WHEEL_R))] + ([((xt, yt, A1 - REL), (0, 0, -1), zf + REL, 1)] if math.hypot(xt, yt) - RIM_T < WHEEL_R else [])
    p, n, t = (np.array([c[i] for c in C], float) for i in range(3))
    J = np.hstack([n[:, 1:], np.cross(p, n)]) / np.array([1.0, 1.0, 10.0, 10.0, 10.0])
    S = np.array(list(itertools.combinations(range(len(C)), 5)))
    B = J[S]
    ok = np.abs(np.linalg.det(B)) > 1e-7
    S, B = S[ok], B[ok]
    q = np.linalg.solve(B, -t[S][..., None])[..., 0]
    ok = ((q @ J.T) + t >= -1e-7).all(1)
    ARM_POSE[round(s, 6), e] = q[ok] / np.array([1.0, 1.0, 10.0, 10.0, 10.0])
    return S[ok], p, n, np.array([c[3] for c in C], bool)


ARM_POSE = {}                                     # arm_sets 가 찾은 자세(옆, 앞, 팔 줄·옆 줄·앞 줄 둘레로 기운 각)


@lru_cache(None)
def tip_rise():
    """팔이 틈을 다 써서 가장 나쁘게 기울 때 테 조각의 두 끝이 앞으로 가장 많이 나오는 높이 z 와 옆으로 비키는 거리의 최댓값(핀 자리 열둘)"""
    top, sway = 0.0, 0.0
    c = shapely.get_coordinates(arm_plan())
    for w in np.linspace(0.0, W_ALL, 6):
        for d in (1, -1):
            s = float(pin_at(-w, d))
            arm_sets(round(s, 6), 0.0)
            q = ARM_POSE[round(s, 6), 0.0]
            x, y = c[:, 0] + s - S0, c[:, 1]
            k = np.abs(y) > ARM_W / 2 + 0.1
            top = max(top, float((A1 - REL + q[:, 1:2] + q[:, 2:3] * y[k] - q[:, 3:4] * x[k]).max()))
            sway = max(sway, float(np.abs(q[:, 0:1] + q[:, 4:5] * x).max()))
    return top, sway


def stud(s, d, mu, e=0.0):
    """홈 벽이 핀을 1 로 밀 때의 힘과 닿는 점(앞뒤 자리는 뺌). d 1 크게(안쪽 벽), -1 작게(바깥 벽)"""
    a = math.atan(LEAD) + d * math.asin((GAP - 2 * e) / s)
    return np.array([d * (math.cos(a) - mu * math.sin(a)), -d * (math.sin(a) + mu * math.cos(a)), 0.0]), np.array([s - d * (PIN_R + e) * math.cos(a), d * (PIN_R + e) * math.sin(a), 0.0])


def arm_need(s, d, mu, e=0.0, loads=(), zs=(W0, Z_WHEEL, W1)):
    """팔을 d 쪽으로 천천히 밀 때. loads = [(점, 힘)] 이 팔에 걸려 있음. 팔이 놓일 수 있는 모든 자세와 핀이 홈 벽의 뒤·가운데·앞 모서리에 닿는 세 경우 가운데 가장 나쁜 것:
    (핀 힘 1 이 팔을 미는 데 남는 몫의 최솟값(0 아래면 잠김), loads 를 이기는 데 드는 홈 바퀴의 돌림힘 최댓값, 그때 핀을 누르는 힘)"""
    S, p, n, fr = arm_sets(round(float(s), 6), e)
    f, v = np.tile([-float(d), 0.0, 0.0], (len(p), 1)), np.array([-d * LEAD, -float(d), 0.0])
    f[fr] = v / np.linalg.norm(v)                                                             # 홈 바퀴는 팔 앞에서 옆으로 지나가며 팔을 끎
    G, k = n + mu * f, np.array([1.0, 1.0, 1.0, 10.0, 10.0, 10.0])
    F, P0 = stud(s, d, mu, e)
    left, tw, nn = 9.0, 0.0, 0.0
    ext = np.zeros(6)
    for q, w in loads:
        ext += np.concatenate([w, np.cross(q, w)]) / k
    for z in zs:
        P = P0 + np.array([0.0, 0.0, z])
        A = (np.hstack([G, np.cross(p, G)]) / k)[S]                                           # 모임, 접촉, 식
        c = np.concatenate([F, np.cross(P, F)]) / k
        B = A[:, :, 1:].transpose(0, 2, 1)
        ok = np.abs(np.linalg.det(B)) > 1e-9
        X = np.linalg.solve(B[ok], np.broadcast_to(-c[1:][None, :, None], (int(ok.sum()), 5, 1)))[..., 0]
        g = (X >= -1e-9).all(1)
        if g.any():
            left = min(left, float((d * (c[0] + (A[ok][g][:, :, 0] * X[g]).sum(1))).min()))
        if len(loads):
            M = np.concatenate([A, np.broadcast_to(c[None, None], (len(A), 1, 6))], 1).transpose(0, 2, 1)
            ok = np.abs(np.linalg.det(M)) > 1e-9
            X = np.linalg.solve(M[ok], np.broadcast_to(-ext[None, :, None], (int(ok.sum()), 6, 1)))[..., 0]
            X = X[(X >= -1e-9).all(1)]
            if len(X) and X[:, 5].max() > nn:
                nn = float(X[:, 5].max())
                tw = nn * abs(P[0] * F[1] - P[1] * F[0])
    return left, tw, nn


def root_mu(fn, top=3.0):
    """fn(마찰) 이 0 아래로 가기 시작하는 마찰(0.05 씩 올려 처음 0 아래로 간 칸을 좁힘)"""
    lo = 0.0
    while lo < top and fn(lo + 0.05) > 0:
        lo += 0.05
    if lo >= top:
        return top
    hi = lo + 0.05
    while hi - lo > 0.001:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if fn(m) > 0 else (lo, m)
    return lo


KNOB_STEP = 0.5                                   # 잠김을 보는 손잡이 각의 간격(도)


def _arm_lock(i, of=1):
    """오차 FAT[i] 에서 손잡이 0.5도마다 두 쪽으로: (마찰 0.77 에서 핀 힘 1 이 팔을 미는 데 남는 몫의 최솟값, 그 자리(홈 바퀴 각, 쪽), 10자리마다 구한 잠기기 시작하는 마찰의 최솟값, 자세 수)"""
    e = FAT[i][0]
    ws, best, at_, mu, n = np.arange(0.0, W_ALL + 1e-9, KNOB_STEP * NP / NW), 9.0, None, 9.0, 0
    ws = np.append(ws, W_ALL)
    for j, w in enumerate(ws):
        for d in (1, -1):
            s = float(rc_of(-w)) - d * (GAP - 2 * e) * math.hypot(1.0, LEAD)
            q = arm_need(s, d, LOCK_NEED, e)[0]
            n += 1
            if q < best:
                best, at_ = q, (float(-w), d)
            if j % 60 == 0 or j == len(ws) - 1:
                mu = min(mu, root_mu(lambda m: arm_need(s, d, m, e)[0], 1.5))                 # noqa: B023
    s = float(rc_of(at_[0])) - at_[1] * (GAP - 2 * e) * math.hypot(1.0, LEAD)
    return best, at_, min(mu, root_mu(lambda m: arm_need(s, at_[1], m, e)[0], 1.5)), n


for _i in range(len(FAT)):
    globals()[f"armlock_{_i}"] = lambda i=_i: _arm_lock(i)


# ═════════════════ 기어의 물림, 두 축, 손잡이 ═════════════════
ALPHA = 20.0 * DEG
BORE0, B_LEN = Z_TOP, BORE1 - Z_TOP               # 작은 기어의 굴대가 앞판에 닿는 뒤끝, 길이
FACE_A = BOSS_R                                   # 앞뒤로 밀릴 때 스치는 가장 먼 반지름(손잡이 팔 뒷면이 앞판 통에)
LEN = lambda a: np.hypot(a[..., 0], a[..., 1])    # noqa: E731


def mesh_arms(mu, e=0.0, dp=0.0):
    """이 하나가 이를 1 로 밀 때 (홈 바퀴가 받는 팔, 작은 기어가 내야 하는 팔) mm 의 모든 경우: 물리는 줄의 처음부터 끝까지, 이끼리 미끄러지는 마찰(두 쪽). 축 사이가 바뀌면 누르는 각도 바뀜"""
    bw, bp = RPW * math.cos(ALPHA), RPP * math.cos(ALPHA)
    al = math.acos((bw + bp) / (CD + dp))
    line = (CD + dp) * math.sin(al)
    tw1 = min(math.sqrt((RTW + e) ** 2 - bw ** 2), line)
    tp1 = min(math.sqrt((RTP + e) ** 2 - bp ** 2), line)
    t = np.linspace(line - tp1, tw1, 41)                                                      # 홈 바퀴 쪽에서 잰 닿는 점
    return [(bw + sg * mu * x, bp + sg * mu * (line - x)) for x in t for sg in ((-1, 1) if mu else (1,))]


def wheel_need(mu, tw, rad, e=0.0, dp=0.0):
    """홈 바퀴를 돌리는 데 tw(N·mm)가 들고 핀들이 옆으로 미는 합이 rad(N)일 때 작은 기어의 (돌림힘, 이를 누르는 힘) 최댓값. 이가 두께의 한쪽 끝에서만 닿아 바퀴가 기둥 위에서 기우는 몫(구멍 두 모서리가 버팀)까지"""
    k = math.hypot(1.0, mu)
    lean_ = 1.0 + (W1 - W0) / (Z_TOP - 0.1 - W0)                                              # 끝에서 닿으면 기둥의 두 모서리가 받는 합이 이만큼 커짐
    rj, top, nn = mu * (POST_R + CLR), 0.0, 0.0
    for a, b in mesh_arms(mu, e, dp):
        den = a - rj * k * lean_
        if den <= 0:
            return 1e9, 1e9
        N_ = (tw + rj * rad * lean_) / den
        if N_ * b > top:
            top, nn = N_ * b, N_
    return top, nn


def lean(fz):
    """앞뒤로 fz 몫만큼 비스듬히 민 손 힘 1 이 굴대 두 끝에 만드는 옆 힘(짝). 손잡이 반대쪽 끝에서 버틴다고 봄"""
    return abs(fz) * (RH + FACE_A) / B_LEN


def hand_arm(mu, z=Z_HAND, deg=0.0, fz=0.0):
    """손 힘 1 이 작은 기어를 돌리는 돌림힘에서 그 힘이 만드는 마찰을 뺀 것. deg 안팎으로 비스듬한 각, fz 앞뒤로 비스듬한 몫"""
    side, u = math.sqrt(1.0 - fz * fz), (z - BORE0) / B_LEN
    return side * math.cos(deg * DEG) * RH - mu * ((JR + CLR) * (side * (abs(u) + abs(1 - u)) + 2 * lean(fz)) + abs(fz) * FACE_A)


PUSH_WAYS = {"곧게": (0.0, 0.0), "안팎으로 15도": (15.0, 0.0), "앞뒤로 15도": (0.0, math.sin(15 * DEG)), "안팎과 앞뒤로 함께 15도": (10.6, math.sin(10.6 * DEG))}


@lru_cache(None)
def drive_locks(e=0.0, dp=0.0):
    """잠기기 시작하는 마찰: 손잡이를 미는 쪽마다 작은 기어가 굴대에서, 홈 바퀴가 기둥에서(이가 한쪽 끝만 닿을 때)"""
    out = {}
    for nm, (deg, fz) in PUSH_WAYS.items():
        for zn, z in (("", Z_HAND), (" 맨 끝", KNOB_TOP), (" 판 가까이", ARM1 + 2.0)):
            out[f"손잡이 {nm}{zn}"] = root_mu(lambda m: hand_arm(m, z, deg, fz), 5.0)         # noqa: B023
    out["홈 바퀴"] = root_mu(lambda m: 1.0 if wheel_need(m, 1.0, 0.0, e, dp)[0] < 1e8 else -1.0, 5.0)
    return out


@lru_cache(None)
def inertia():
    """이름 → (무게 g, 무게중심이 축에서 벗어난 거리 mm, 축 둘레 관성 g·mm²). 꽉 찬 무게(1.24)로 셈(무거운 쪽)"""
    out = {}
    for k, m in (("작은 기어와 손잡이 팔", pinion_local() + lever_local()), ("홈 바퀴", wheel_local()), ("팔", arm_local())):
        q = K.to_mesh(m)
        w, c = q.volume * 1.24e-3, float(np.hypot(*q.center_mass[:2]))
        out[k] = (w, c, float(q.moment_inertia[2][2]) * 1.24e-3 + w * c * c)
    return out


RIM_AT = (0.0, RIM_TIP[1], -RIM_TIP[1])           # 짐이 걸리는 테 조각의 자리(가운데, 두 끝)


@lru_cache(None)
def effort(mu, load=0.0, rps=0.0, way="곧게", every=False, tip=False, step=12):
    """손잡이에 드는 가장 큰 힘과 그때의 (홈 바퀴 각, 쪽, 핀 힘 최대, 이 힘). load: 테 조각 하나에 팔이 가는 쪽을 거슬러 걸린 짐(N, 테의 가운데와 두 끝 가운데 나쁜 자리. every 면 여섯 모두에), 무게는 여섯 팔 모두 거스르는 쪽으로,
    rps: 손잡이가 1초에 도는 수(고르게. 팔이 빨라지는 몫까지), tip: 손잡이 맨 끝만 밂"""
    (wa, ca, _), (wb, _, _), (wc, _, _) = inertia().values()
    g, best = 9.81e-3, (0.0, None)
    om = 2 * math.pi * rps * NP / NW                                                          # 홈 바퀴가 도는 빠르기
    deg, fz = PUSH_WAYS[way]
    for w in np.linspace(0.0, W_ALL, step):
        for d in (1, -1):
            s = float(pin_at(-w, d))
            a_ = wc * 1e-6 * s * LEAD ** 2 * om ** 2                                          # 팔이 빨라지는 데 드는 힘
            r_ = s - S0 + RIM0
            own = ((s + 12.0, 0.0, (A0 + A1) / 2), (-d * (wc * g + a_), 0.0, 0.0))
            t0, n0 = arm_need(s, d, mu, 0.0, [own])[1:]                                       # 짐 없는 팔
            tb = [arm_need(s, d, mu, 0.0, [((r_ if y == 0 else s + RIM_TIP[0], y, (A0 + A1) / 2), (-d * load, 0.0, 0.0)), own]) for y in (RIM_AT if load else RIM_AT[:1])]
            t_, n_ = max(q[1] for q in tb), max(q[2] for q in tb)
            m_ = 6 if every else 1
            if min(q[0] for q in tb) <= 0:
                return 1e9, None
            tot, rad, pin_ = m_ * t_ + (6 - m_) * t0, (m_ * n_ + (6 - m_) * n0) * math.hypot(1.0, mu), n_
            tp, nt = wheel_need(mu, tot + mu * wb * g * RTW, rad + wb * g)
            u = (Z_GEAR - BORE0) / B_LEN
            tp += mu * (JR + CLR) * (nt * math.hypot(1.0, mu) * (abs(u) + abs(1 - u)) + 2 * wa * g) + wa * g * ca
            h = hand_arm(mu, KNOB_TOP if tip else Z_HAND, deg, fz)
            if h <= 0:
                return 1e9, None
            if tp / h > best[0]:
                best = (tp / h, (float(-w), d, pin_, nt))
    return best


@lru_cache(None)
def swift(mu, rps, step=16):
    """짐 없이 1초에 rps 바퀴로 고르게 돌릴 때 손잡이에 드는 가장 큰 힘: 부품의 무게는 정말 아래로(팔마다 방향이 다름), 핀 여섯이 홈 바퀴를 옆으로 미는 힘은 방향대로 더함. 팔이 빨라지는 몫까지"""
    (wa, ca, _), (wb, _, _), (wc, _, _) = inertia().values()
    g, best, om, u = 9.81e-3, 0.0, 2 * math.pi * rps * NP / NW, (Z_GEAR - BORE0) / B_LEN
    for w in np.linspace(0.0, W_ALL, step):
        for d in (1, -1):
            s = float(pin_at(-w, d))
            a_, tw, rad = wc * 1e-6 * s * LEAD ** 2 * om ** 2, 0.0, 0j
            for k in range(6):
                t = (-90.0 - 60.0 * k) * DEG                                                  # 팔 k 에서 본 아래쪽
                own = ((s + 12.0, 0.0, (A0 + A1) / 2), (wc * g * math.cos(t) - d * a_, wc * g * math.sin(t), 0.0))
                left, t_, n_ = arm_need(s, d, mu, 0.0, [own])
                if left <= 0:
                    return 1e9
                tw, rad = tw + t_, rad + n_ * np.exp(1j * k * math.pi / 3)
            tp, nt = wheel_need(mu, tw + mu * wb * g * RTW, abs(rad) * math.hypot(1.0, mu) + wb * g)
            tp += mu * (JR + CLR) * (nt * math.hypot(1.0, mu) * (abs(u) + abs(1 - u)) + 2 * wa * g) + wa * g * ca
            best = max(best, float(tp / hand_arm(mu)))
    return best


@lru_cache(None)
def slam():
    """1초 두 바퀴로 돌리다가 멈춤 기둥에 부딪칠 때(손 10 N 이 계속 밂): 도는 것 모두의 기운이 접점의 탄성으로 바뀜. 접점이 1 mm 눌리는 데 3000 N(어림, 단단한 쪽. n215 와 같음). 돌려줌 (기운 N·mm, 접점 힘 N)"""
    a, b, _ = inertia().values()
    E_ = 0.5 * (a[2] + b[2] * (NP / NW) ** 2) * 1e-6 * (4 * math.pi) ** 2
    r, k = sum(STOP) / 2, 3000.0
    f0 = HAND * RH / r
    return E_, f0 + math.sqrt(f0 * f0 + 2 * k * E_)


# ═════════════════ 응력(속 채움은 안 치고 벽 4겹과 위아래 껍데기만) ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def hollow(r):
    """반지름 r 인 둥근 막대가 벽 4겹뿐일 때의 단면 계수"""
    return _w(2 * r, 2 * max(r - WALL, 0.0))


def tube(r, b):
    """반지름 r 인 막대에 반지름 b 인 속 구멍이 있을 때의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만. 둘이 만나면 꽉 참"""
    if r - b <= 2 * WALL + 1e-6:
        return _w(2 * r, 2 * b)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


def slab(w, t, tw=WALL, ts=SKIN):
    """폭 w, 두께 t 인 네모 단면(옆벽 tw, 위아래 껍데기 ts 만)의 단면 계수"""
    wi, ti = max(w - 2 * tw, 0.0), max(t - 2 * ts, 0.0)
    return (w * t ** 3 - wi * ti ** 3) / (6 * t)


def plate_moment(a, b, nu=0.35):
    """둘레 a 가 붙잡힌 둥근 판의 가운데 단단한 기둥(반지름 b)에 굽힘 모멘트 1 이 걸릴 때 판의 가장 큰 굽힘 모멘트(길이 1 마다). n215 와 같은 닫힌 식"""
    L = math.log
    M = [[a, a ** 3, 1 / a], [1, 3 * a * a, -1 / a ** 2], [0, 2 * b * b, -2 / b ** 2]]
    A_, B_, C_ = np.linalg.solve(M, [-a * L(a), -(L(a) + 1), -1.0])

    def mr(r):
        f, d1, d2 = A_ * r + B_ * r ** 3 + C_ / r + r * L(r), A_ + 3 * B_ * r * r - C_ / r ** 2 + L(r) + 1, 6 * B_ * r + 2 * C_ / r ** 3 + 1 / r
        return abs(d2 + nu * (d1 / r - f / r ** 2)) / (4 * math.pi)
    return max(mr(r) for r in np.linspace(b, a, 40))


def cover_cut():
    """앞판을 곧게 자른 줄에서 남은 살의 단면 계수 합이 가장 작은 것(풀리 가운데에서 14~66 mm, 4 mm 마다, 12방향)"""
    g, best = cover_plan(), 1e9
    for a in range(0, 360, 30):
        q = affinity.rotate(g, a, origin=O)
        for x in np.arange(14.0, 66.1, 4.0):
            c = q.intersection(LineString([(O[0] + x, O[1] - 60.0), (O[0] + x, O[1] + 60.0)]))
            best = min(best, sum(slab(s.length, C1 - Z_TOP) for s in getattr(c, "geoms", [c]) if s.length > 1.0))
    return best


@lru_cache(None)
def stop_w():
    """멈춤 기둥 뿌리(벽 4겹만)의 (옆으로 밀 때의 단면 계수, 넓이)"""
    g = affinity.rotate(stop_plan(), -STOP_A, origin=(0, 0))
    g = g.difference(g.buffer(-WALL))
    c = g.centroid
    y = shapely.get_coordinates(shapely.segmentize(g, 0.5))[:, 1]
    xs = np.arange(*g.bounds[::2], 0.05)
    ys = np.arange(*g.bounds[1::2], 0.05)
    X, Y = np.meshgrid(xs, ys)
    m = shapely.contains_xy(g, X, Y)
    return float(((Y[m] - c.y) ** 2).sum() * 0.0025 / np.abs(y - c.y).max()), g.area


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw = math.pi * K.SKEWER_D ** 3 / 32
    P = HOLD * (RH + KNOB_R - PAD_R) / (PAD_R + BOSS_R)                                       # 손잡이를 앞으로 당김: 작은 기어의 턱과 손잡이 팔 뒷면이 짝으로 버팀
    pull = (HOLD + P) * PAD_R
    tor = math.sqrt(3) * HOLD * RH
    half = lambda x: float(lever_plan().intersection(box(x - 0.05, 0.0, x + 0.05, 99.0)).bounds[3])      # noqa: E731
    gap = max(r * 2 * math.pi / math.ceil(2 * math.pi * r / TIE_L) for r in [14.8 + (i + 0.5) * (SLOT_W + RIB) for i in range(6)])
    t8 = C1 - Z_TOP
    ws, as_ = stop_w()
    fs = HOLD * RH / (sum(STOP) / 2)
    fh = slam()[1]
    post = lambda f: math.hypot(f * ((ARM0 + STOP1) / 2 - STOP0) / ws, math.sqrt(3) * 1.5 * f / as_)  # noqa: E731
    r0 = HOLD * (Z_HAND - BORE0) / B_LEN
    eff = effort(0.5, 1.0)[1]
    pin_f, tooth = eff[2] * math.hypot(1.0, 0.5), eff[3]
    return [
        ("굴대 앞쪽(손잡이 끝을 옆으로 50 뉴턴)", HOLD * (Z_HAND - BORE1) / tube(OCTW / 2, BORE), LIM_X),
        ("굴대의 깎은 팔각(같은 힘, 얇은 쪽)", HOLD * (Z_HAND - BORE1) / tube((OCTW - KEY_CUT) / 2, BORE), LIM_X),
        ("굴대 비틀림(손잡이 50 뉴턴, 전단을 당김으로 고침)", tor / (2 * tube((OCTW - KEY_CUT) / 2, BORE)), LIM_X),
        ("굴대(손잡이를 앞으로 50 뉴턴 당김)", pull / tube((OCTW - KEY_CUT) / 2, BORE) + (HOLD + P) / (math.pi * (((OCTW - KEY_CUT) / 2) ** 2 - BORE ** 2)), LIM_X),
        ("굴대의 가로 꼬치 구멍 자리", HOLD * (Z_HAND - CROSS_Z) / (2 * ((OCTW - KEY_CUT - K.FIT_D) / 2) * (OCTW - KEY_CUT) ** 2 / 6 * 0.8 - (2 * (BORE - K.FIT_D / 2) * (2 * BORE) ** 3 / 12 / (OCTW / 2) if CROSS_Z - K.FIT_D / 2 - 5.0 + BORE > CROSS_Z - K.FIT_D / 2 else 0.0)), LIM_X),
        ("손잡이 뿌리(50 뉴턴)", HOLD * (Z_HAND - ARM1) / hollow(KNOB_R), LIM_X),
        ("손잡이 팔(앞으로 50 뉴턴 당김)", max(HOLD * (RH - x) / slab(2 * half(x), ARM1 - ARM0) for x in np.arange(HUB_R, RH - KNOB_R, 1.0)), LIM_P),
        ("손잡이 팔(옆으로 50 뉴턴, 팔의 비틀림을 당김으로)", max(math.hypot(HOLD * (RH - x) / slab(ARM1 - ARM0, 2 * half(x), SKIN, WALL), math.sqrt(3) * HOLD * (Z_HAND - (ARM0 + ARM1) / 2) / (2 * (2 * half(x) - WALL) * (ARM1 - ARM0 - SKIN) * SKIN)) for x in np.arange(HUB_R, RH - KNOB_R, 1.0)), LIM_P),
        ("손잡이 팔(멈춤 기둥에 닿은 채 50 뉴턴)", fs * (sum(STOP) / 2 - HUB_R + 3.0) / slab(ARM1 - ARM0, 2 * KLOBE, SKIN, WALL) + HOLD * (RH - sum(STOP) / 2) / slab(ARM1 - ARM0, 2 * KLOBE, SKIN, WALL), LIM_P),
        ("가로 꼬치(손잡이를 앞으로 50 뉴턴 당김)", (HOLD + P) * 2.0 / 4 / skw, LIM_SK),
        (f"멈춤 기둥 뿌리(닿은 채 손잡이를 50 뉴턴으로 밂: {fs:.0f} 뉴턴)", post(fs), LIM_X),
        (f"멈춤 기둥 뿌리(1초 두 바퀴로 부딪침: {fh:.0f} 뉴턴)", post(fh), LIM_X),
        ("앞판의 창 사이 둥근 살(한가운데를 50 뉴턴으로 누름)", HOLD * gap / 4 / (RIB * t8 ** 2 / 6), LIM_P),
        ("앞판 창의 가로 살(50 뉴턴을 하나가 다 받음)", HOLD * (SLOT_W + RIB / 2) / (TIE * t8 ** 2 / 6), LIM_P),
        ("앞판 전체(가운데 기둥과 둘레 벽 사이를 50 뉴턴으로 누름)", HOLD * (CAV - POST_R) / 4 / cover_cut(), LIM_P),
        ("앞판 굴대 통 뿌리(손잡이 끝을 옆으로 50 뉴턴)", r0 * (BORE1 - C1) / _w(2 * BOSS_R, 2 * (JR + CLR)), LIM_X),
        ("앞판 굴대 통 둘레의 판(손잡이 끝을 옆으로 50 뉴턴)", HOLD * (Z_HAND - (Z_TOP + C1) / 2) * plate_moment(CAV_P, BOSS_R) / slab(1.0, t8, 0.0), LIM_P),
        ("꼬치(앞판을 옆으로 50 뉴턴, 하나가 다 받음)", HOLD * 3.0 / 2 / skw, LIM_SK),
        (f"팔의 핀 뿌리(테에 1 뉴턴 짐: 핀을 누르는 힘 {pin_f:.1f} 뉴턴)", pin_f * (W1 - A1) / hollow(PIN_R), LIM_X),
        (f"작은 기어의 이뿌리(같은 때, 이 하나가 끝에서 {tooth:.1f} 뉴턴)", tooth * 2.25 * MOD / ((G1 - G0) * 4.2 ** 2 / 6), LIM_P),
    ]


# ═════════════════ 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(F, float)))) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        T = M * max(ds) / den if den > 0 else float("inf")
        if T > best[0]:
            best = (T, f"변 {k}")
    return best


SQUEEZE, MU_MIN, STIFF, OPEN_MAX = 12.0, 0.2, 2.0, 90.0


FINE = 0.1                                   # 좁은 자리를 다시 볼 때의 점 간격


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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록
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
    half, S, stride, out = squeeze / 2, 6, max(1, round(step / fine)), {}

    def slack(a, b, J, near, cum):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈(성기게 훑고, 0 을 지날 수 있는 곳만 촘촘히)"""
        f, kc = np.full((n, len(J)), 50.0), np.arange(0, n, S)
        co = [dist(at(a, k, J, np.full(len(J), half)), G[b][k]) - half for k in kc]
        for i, k in enumerate(kc):
            e = min(k + S, n)
            f[k:e] = co[i]
            c1 = co[(i + 1) % len(kc)] if e < n or cyclic else np.zeros(len(J))
            jj = np.nonzero(np.minimum(np.abs(co[i]), np.abs(c1)) < cum[e] - cum[k] + 1e-6)[0]
            for q in range(k, e) if len(jj) else ():
                f[q, jj] = dist(at(a, q, J[jj], np.full(len(jj), half)), G[b][q]) - half
        return f

    def look(a, b, J, f, rec):
        tip = min(bodies[a][2], bodies[b][2])
        obs = [a] + [o for o in bodies if cover and bodies[o][2] >= tip and o not in (a, b)]
        ds, cand = travel(bodies[a][0], bodies[b][0]), []
        for dr in dirs:
            nx = np.roll(f, -dr, axis=0)
            k, j = np.nonzero((f > 0) & (nx <= 0))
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
            cov = [o for o in obs if first and o != a and frozenset((a, o)) not in skip and G[o][k].distance(shapely.points(c)) < half - 0.3]
            if cov:                                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                if audit is not None:
                    audit.append((a, b, cov, k, J[j], dr, v, ang))
                continue
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), FING_D / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                got[got] = dist(p16[got], G[o][back[got]]) >= FING_D / 2 - (0.0 if o == b else 0.3)
            if not got.any():
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), FING_D)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
                lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
            x, nxt = (FING_D - hi) / (FING_D - squeeze), (back + dr) % n
            vn, vt, cs = closing(a, b, back, nxt, jj, lo)
            w = HAND * ds[back if dr == 1 else (back - 1) % n]
            q = (vn > 1e-6) & (x > 1e-3) & (back != k)
            F = min(v, float((w[q] / (x[q] ** stiff * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
            rec["rate"], rec["armmax"] = max(rec["rate"], rate), max(rec["armmax"], arm)
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
            continue
        near = shapely.distance(G[a], G[b])
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(mv[a] + mv[b])]), len(E[a][0]), E[a][2]
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J, near, cum)
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            look(a, b, J2, slack(a, b, J2, near, cum), rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


# ═════════════════ 손가락 끼임(공통 셈법) ═════════════════
def nip_bodies():
    """이름 → (함께 도는 무리, 작은 기어 축이 원점인 윤곽, 앞면 높이). 팔·홈 바퀴·작은 기어는 받침판과 앞판 속이라 손가락이 못 닿음(실제 입체로 reach 가 확인). 창은 손가락이 못 들어가는 폭이라 윤곽에 안 넣음"""
    return {"손잡이 팔": ("d", lever_plan(), ARM1), "손잡이": ("d", circ(KNOB_R, (RH, 0.0), 48), KNOB_TOP), "손잡이 팔 가운데 통": ("d", circ(HUB_R), HUB),
            "앞판": ("f", affinity.translate(body_plan(), -P[0], -P[1]), C1), "앞판 굴대 통": ("f", circ(BOSS_R), BORE1), "멈춤 기둥": ("f", stop_plan(), STOP1), "멈춤 기둥의 발": ("f", stop_foot(), STOP0)}


def pinch(grow=0.0, dp=0.0, thin=False):
    """손가락 끼임(공통 셈법). grow: 모든 윤곽이 이만큼 크거나 작게 뽑혔을 때. dp: 두 축 사이가 멀어진 양(손이 닿는 것은 모두 작은 기어 축 둘레라 아무것도 안 바꿈). thin: 가는 손가락(지름 10 을 7.5 까지).
    예외를 하나도 쓰지 않음(더 엄함): 두 면이 90도 넘게 벌어져 밀려나는 자리도, 다른 부품이 먼저 누르는 자리도 빼지 않고 셈. 손은 손잡이의 바깥 끝을 10 N 으로 밂"""
    n = int(round((TH1 - TH0) / 0.5)) + 1
    th = np.linspace(TH0, TH1, n)
    ds = np.full(n, (RH + KLOBE) * (th[1] - th[0]) * DEG)
    bod = {nm: (g_, p.buffer(grow) if grow else p, z) for nm, (g_, p, z) in nip_bodies().items()}
    place = lambda g_, k: (th[k] * DEG if g_ == "d" else 0.0, (0.0, 0.0))                   # noqa: E731
    global FING_D
    keep = FING_D
    try:
        if thin:
            FING_D = 10.0
        r = pinch_ref(bod, place, n, lambda a, b: ds, step=1.0, cyclic=False, first=False, open_max=180.0, squeeze=7.5 if thin else SQUEEZE)
    finally:
        FING_D = keep
    return {k: dict(F=v["F"], f=float(th[v["at"][0]]), pt=v["pt"], ang=v["ang"], path=v["path"]) for k, v in r.items()}


NIPS = {"n": {}, "t": dict(thin=True)}
for _i, (_e, _p) in enumerate(FAT[1:]):
    NIPS[f"f{_i}"], NIPS[f"g{_i}"] = dict(grow=_e, dp=_p), dict(grow=_e, dp=_p, thin=True)
for _k, _kw in NIPS.items():
    globals()[f"pinch_{_k}"] = lambda kw=_kw: pinch(**kw)


# ═════════════════ 받침판과 앞판이 안 들리는가 ═════════════════
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def anchor_pull():
    """꼬치 하나가 받는 뽑는 힘의 최댓값. 앞판과 받침판은 윤곽이 같고 같은 꼬치 아홉이 잡음. 손잡이 각 15도마다"""
    plan, pegs = body_plan().simplify(0.3), [K.hole(h) for h in H_PEG]
    out = {}
    put_ = lambda k, p, F: out.__setitem__(k, max(out.get(k, 0.0), peg_pull_multi(plan, pegs, [(p, F)])[0]))      # noqa: E731
    for a in np.linspace(TH0, TH1, 20):
        h, e = (*pol(RH, a, P), KNOB_TOP), (*pol(RH + KLOBE, a, P), ARM1)
        for d in DIRS:
            put_("손잡이에 10(26방향)", h, tuple(HAND * x for x in d))
        put_("손잡이를 앞으로 50", h, (0.0, 0.0, HOLD))
        put_("손잡이 팔 끝을 앞으로 50", e, (0.0, 0.0, HOLD))
        for j in range(12):
            F = (HOLD * math.cos(30 * j * DEG), HOLD * math.sin(30 * j * DEG), 0.0)
            put_("손잡이를 옆으로 50", h, F)
    for q in shapely.get_coordinates(body_plan().simplify(0.5).exterior):
        for d in DIRS:
            put_("앞판 가장자리에 10(26방향)", (*q, C1), tuple(HAND * x for x in d))
        put_("앞판 가장자리를 앞으로 50", (*q, C1), (0.0, 0.0, HOLD))
    return out


# ═════════════════ 놀음 ═════════════════
def _bis(f, lo, hi, n=16):
    """f(lo) 거짓, f(hi) 참일 때 바뀌는 자리"""
    for _ in range(n):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if f(m) else (m, hi)
    return (lo + hi) / 2


@lru_cache(None)
def looseness():
    """실제 입체를 돌려 잼: [(홈 바퀴 각, 홈 바퀴를 붙잡고 작은 기어가 헛도는 각, 팔을 붙잡고 홈 바퀴가 헛도는 각, 둘을 더한 손잡이의 헛도는 각, 홈 바퀴를 붙잡고 팔이 드나드는 거리 mm)] 다섯 자리"""
    out = []
    for w in np.linspace(-3.0, -W_ALL + 3.0, 5):
        wh, s = wheel_solid(float(w)), float(pin_at(w, 0))
        th = float(knob_ang(w))
        gear = lambda x: hit(pinion_local().rotate((0.0, 0.0, (th + x) % 360.0)).translate((*P, 0.0)), wh) > 1e-3      # noqa: E731,B023
        a = [_bis(lambda x, sg=sg: gear(sg * x), 0.0, 6.0) for sg in (1, -1)]                 # noqa: B023
        arm = arm_solid(1, s)
        b = [_bis(lambda x, sg=sg: hit(wheel_solid(float(w) + sg * x), arm) > 1e-3, 0.0, 12.0) for sg in (1, -1)]      # noqa: B023
        c = [_bis(lambda x, sg=sg: hit(arm_solid(1, s + sg * x), wh) > 1e-3, 0.0, 3.0) for sg in (1, -1)]      # noqa: B023
        out.append((float(w), sum(a), sum(b), sum(a) + sum(b) * NW / NP, sum(c)))
    return out


# ═════════════════ 통통하게·홀쭉하게 뽑혀도 ═════════════════
@lru_cache(None)
def fat_rows():
    """FAT 의 오차마다: dict(side 핀과 홈 벽 사이에 남는 틈(한쪽), chan 팔과 골 사이, mesh 두 기어의 이가 서로 한가운데 있을 때 겹치는 넓이의 최댓값(홈 바퀴 1도마다, 두 굴대의 틈을 가까워지는 쪽으로 다 쓴 채), end 팔이 가운데 턱과 둘레 벽에서 떨어진 거리의 최솟값,
    hit 팔과 홈 바퀴의 입체를 두 벽에 댄 채 볼 때의 겹침 최대(홈 바퀴 6도마다), other 손잡이 쪽·홈 바퀴가 잠기는 마찰)"""
    out = []
    for e, dp in FAT:
        gap = GAP - 2 * e
        dr = gap * math.hypot(1.0, LEAD)
        wh, pn = wheel_plan().buffer(e, 8), pinion_plan().buffer(e, 8)
        half, v, area = max(CLR - 2 * e, 0.0), 0.0, 0.0
        c = CD + dp - (2 * CLR if e >= 0 else 2 * half)
        cc = pol(c, AP)
        for w in np.arange(0.0, W_ALL, 1.0):
            area = max(area, put(wh, -w, (0.0, 0.0)).intersection(put(pn, float(knob_ang(-w)), cc)).area)
        arm, wm = arm_local(e), wheel_local(e)
        for w in np.arange(0.0, W_ALL, 6.0):
            for d in (1, -1):
                s = float(rc_of(-w)) - d * (dr - 0.02)
                v = max(v, hit(arm.translate((s - S0, 0.0, 0.0)), wm.rotate((0.0, 0.0, -float(w)))))
        end = min(RC0 - dr - ARM_IN - e - (DRUM + e), CAV - e - (rim_of(RC1 - 2 * DR + DR + dr) + e))
        out.append(dict(side=gap, chan=CH - ARM_W / 2 - 2 * e, mesh=area, end=end, hit=v, other=min(drive_locks(e, dp).values())))
    return out


# ═════════════════ 실제 입체로 확인 ═════════════════
def _run_solid(part, of=2):
    """실제 입체를 두 끝 사이에서 두 쪽으로 움직여 봄(손잡이 6도마다): (겹침 최대, 어디, 홈 바퀴를 1도 더 돌리면 팔에 파고드는 부피의 최솟값, 작은 기어를 2도 더 돌리면 홈 바퀴에 파고드는 부피의 최솟값, 자세 수, 두 이웃한 팔 사이가 가장 가까울 때)"""
    worst, who, bite, bite2, n, near = 0.0, "", 1e9, 1e9, 0, 99.0
    st = statics()
    for w in np.linspace(0.0, -W_ALL, 49)[part::of]:
        for d in (1, -1):
            m = movers(float(w), d)
            n += 1
            prs = [(a, b, m[a], st[b]) for a in m for b in ("받침판", "앞판")] + [(a, b, m[a], m[b]) for a, b in itertools.combinations(m, 2)]
            for a, b, x, y in prs:
                v = hit(x, y)
                if v > worst:
                    worst, who = v, f"{a}~{b} 홈 바퀴 {w:.0f}도"
            wh = wheel_solid(float(w) - d)                                                    # 크게(d = 1) 할 때 홈 바퀴는 시계로
            bite = min([bite] + [hit(m[a], wh) for a in ARMS])
            bite2 = min(bite2, hit(m["홈 바퀴"], knob_solids(float(knob_ang(w)) + d * (LASH / 2 + 2.0))["작은 기어"]))
            near = min(near, float(m["팔 1"].min_gap(m["팔 2"], 20.0)))
    return worst, who, bite, bite2, n, near


def run_0():
    return _run_solid(0)


def run_1():
    return _run_solid(1)


@lru_cache(None)
def stop_solid():
    """멈춤: 두 끝에서 (더 가기 전 겹침, 손잡이를 0.5도 더 돌리면 손잡이 팔이 멈춤 기둥에 파고드는 부피, 그때 팔의 핀이 홈 끝까지 남은 거리 mm)"""
    out, st = [], statics()
    for w, d in ((0.0, -1), (-W_ALL, 1)):
        th = float(knob_ang(w)) + d * LASH / 2
        slack = _bis(lambda x: hit(wheel_solid(w - d * x), arm_solid(0, float(rc_of(w - d * x)))) > 1e-3, 0.0, 9.0) * DEG * float(rc_of(w))      # noqa: B023
        out.append((hit(knob_solids(th)["손잡이 팔"], st["앞판"]), hit(knob_solids(th + 0.5 * d)["손잡이 팔"], st["앞판"]), slack))
    return out


@lru_cache(None)
def nominal_overlaps():
    """서 있는 것끼리, 움직이는 것과 서 있는 것 모두(꼬치·뒤판·바닥판까지, 아홉 자세)"""
    st, worst, who, n = statics(), 0.0, "", 0
    pairs = [(p, q, st[p], st[q]) for p, q in itertools.combinations(st, 2) if {p, q} != {"뒤판", "바닥판"}]
    for w in np.linspace(0.0, -W_ALL, 9):
        m = movers(float(w))
        n += 1
        pairs += [(a, b, m[a], st[b]) for a, b in itertools.product(m, st)] + [(a, b, m[a], m[b]) for a, b in itertools.combinations(m, 2)]
    for a, b, x, y in pairs:
        v = hit(x, y)
        if v > worst:
            worst, who = v, f"{a}~{b}"
    return worst, who, n


def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


SEAT = 2 * AX / (PAD_R + BOSS_R)                  # 손잡이 쪽 덩어리의 앞뒤 틈이 닫히는 각
BORE_TILT = 2 * CLR / B_LEN                       # 구멍 틈이 닫히는 각
WHEEL_TILT = (Z_TOP - W1 + W0 - Z_SEAT) / (2 * RTW)      # 홈 바퀴의 앞뒤 틈이 닫히는 각


@lru_cache(None)
def tilt_hits():
    """틈만큼 가장 나쁘게 기울고 비켜도(여덟 방향) 넓은 면끼리 말고는 안 닿는가: (손잡이 쪽 덩어리~받침판·앞판(굴대 구멍과 통 앞면은 뺌)·팔, 작은 기어와 홈 바퀴의 이가 안 물린 자리(이는 서로 비키는 쪽으로 돌려 한가운데), 홈 바퀴~팔의 테) 겹침 최대. 다섯 자세"""
    st, out = statics(), [0.0, 0.0, 0.0]
    co = st["앞판"] - _cyl(BOSS_R + 0.6, BORE1 - 0.6, BORE1 + 1.0, *P) - _cyl(JR + CLR + 0.6, 0.0, BORE1 + 1.0, *P) - _cyl(PAD_R + 0.6, 0.0, Z_TOP + 0.6, *P)
    for w in np.linspace(0.0, -W_ALL, 5):
        mv = movers(float(w))
        for az in range(0, 360, 45):
            sh = (CLR * math.cos(az * DEG), CLR * math.sin(az * DEG), 0.0)
            wt = tilt_solid(mv["홈 바퀴"], WHEEL_TILT, az, (*O, Z_WHEEL)).translate((-sh[0], -sh[1], (Z_TOP + Z_SEAT) / 2 - Z_WHEEL))
            out[2] = max([out[2]] + [hit(wt, mv[a]) for a in ARMS])
            for z in (AX, -AX):
                d = {k: up(tilt_solid(mv[k], SEAT, az, (*P, (BORE0 + BORE1) / 2)), z).translate(sh) for k in ("작은 기어", "손잡이 팔")}
                out[0] = max(out[0], *(hit(m, s_) for m in d.values() for s_ in [st["받침판"], co] + [mv[a] for a in ARMS]))
                out[1] = max(out[1], hit(d["작은 기어"], wt))
    return tuple(out)


@lru_cache(None)
def hold_parts():
    """안 빠짐: (노는 만큼 갔을 때의 겹침 최대, {무엇: 더 가면 겹치는 부피의 최솟값}). 네 자세"""
    st, free, out = statics(), 0.0, {}
    low = lambda k, vs: out.__setitem__(k, min([out.get(k, 1e9)] + list(vs)))              # noqa: E731
    co, ba = st["앞판"], st["받침판"]
    for w in np.linspace(0.0, -W_ALL, 4):
        m = movers(float(w))
        a = float(knob_ang(w)) * DEG
        out_ = lambda s, d=0.0: (-s * math.sin(a), s * math.cos(a), d)                     # noqa: E731,B023  가로 꼬치가 뻗은 쪽(+ 가 넣는 구멍 쪽)
        free = max(free, hit(up(m["작은 기어"], AX - 0.02), co), hit(up(m["손잡이 팔"], -AX + 0.02), co), hit(up(m["홈 바퀴"], Z_TOP - W1 - 0.02), co))
        for k in ARMS:
            low("팔을 앞으로(홈 바퀴)", (hit(up(m[k], z), m["홈 바퀴"]) for z in (0.6, 1.0, 2.0)))
            low("팔을 밖으로(홈 바퀴의 홈)", (hit(m[k].translate((*pol(x, 60.0 * ARMS.index(k)), 0.0)), m["홈 바퀴"]) for x in (1.0, 2.0)))
            low("팔을 안으로(홈 바퀴의 홈)", (hit(m[k].translate((*pol(-x, 60.0 * ARMS.index(k)), 0.0)), m["홈 바퀴"]) for x in (1.0, 2.0)))
            low("팔을 옆으로(받침판의 골)", (hit(m[k].translate((*pol(sg * x, 60.0 * ARMS.index(k) + 90.0), 0.0)), ba) for x in (1.0, 2.0) for sg in (1, -1)))
        low("홈 바퀴를 앞으로(앞판)", (hit(up(m["홈 바퀴"], z), co) for z in (0.6, 1.0, 2.0)))
        low("홈 바퀴를 옆으로(기둥)", (hit(m["홈 바퀴"].translate((*pol(x, az), 0.0)), ba) for x in (0.5, 1.0) for az in range(0, 360, 60)))
        low("작은 기어를 앞으로(앞판)", (hit(up(m["작은 기어"], z), co) for z in (0.4, 1.0, 2.0)))
        low("손잡이 팔을 뒤로(앞판의 통)", (hit(up(m["손잡이 팔"], -z), co) for z in (0.4, 1.0, 2.0)))
        low("손잡이 팔을 앞으로(가로 꼬치)", (hit(up(m["손잡이 팔"], z), m["가로 꼬치"]) for z in (0.6, 1.0, 2.0)))
        low("가로 꼬치가 앞으로(굴대)", (hit(up(m["가로 꼬치"], z), m["작은 기어"]) for z in (0.6, 1.0, 2.0)))
        low("가로 꼬치를 넣은 쪽으로 도로(빗장 꼬치)", (hit(m["가로 꼬치"].translate(out_(s)), m["빗장 꼬치"]) for s in (1.0, 2.0, 5.0)))
        low("가로 꼬치를 반대쪽으로(통의 막힌 끝)", (hit(m["가로 꼬치"].translate(out_(-s)), m["손잡이 팔"]) for s in (0.6, 1.0, 2.0)))
        low("빗장 꼬치를 뒤로(손잡이 팔의 막힌 바닥)", (hit(up(m["빗장 꼬치"], -z), m["손잡이 팔"]) for z in (0.4, 1.0, 2.0)))
    return free, out


@lru_cache(None)
def finger_scan():
    """손가락(지름 16, 끝 15 mm)이 손잡이를 감쌀 자리와 다른 것 사이의 가장 가까운 거리, 그리고 손잡이와 한 몸으로 도는 팔의 판까지의 거리(따로)"""
    best, who, own = 99.0, "", 99.0
    st = statics()
    for th in np.linspace(TH0, TH1, 58):
        c = pol(RH, float(th), P)
        fz = _cyl(FING_D / 2, KNOB_TOP - FING_L, KNOB_TOP, *c, 48)
        d = {**knob_solids(float(th)), **st}
        arm = d["손잡이 팔"]
        d["손잡이 팔"] = arm.trim_by_plane((0.0, 0.0, 1.0), ARM1 + 0.01) - _cyl(KNOB_R + 0.05, ARM1, 61.0, *c, 96)      # 가운데 통
        own = min(own, float(fz.min_gap(arm.trim_by_plane((0.0, 0.0, -1.0), -ARM1 + 0.01), 25.0)))
        for k, m in d.items():
            if _bb_hit(fz, m, 25.0):
                g = float(fz.min_gap(m, 25.0))
                if g < best:
                    best, who = g, k
    return best, who, own


REACH_D = 7.5                                     # 가는 손가락(지름 10)이 눌린 굵기


def _reach(part, of=3, dz=1.0):
    """실제 입체에 지름 REACH_D 공(가는 손가락 끝이 눌린 것: 더 굵은 손가락은 어떤 기울기로도 이 공이 간 데까지만 감)을 바깥에서 굴려 넣어 봄(n218 의 셈): (살펴본 자세 수, {속 부품: 공이 다가간 가장 가까운 거리}, 손잡이 팔에 닿은 자세 수: 셈이 도는지 보는 대조)"""
    r = REACH_D / 2
    win = box(*body_plan().bounds).buffer(18.0, join_style=2)
    zc = np.array(sorted({*np.arange(-1.0, HUB + 6.0, dz)} | {Z_BASE - 0.01, A1 - 0.01, W0 + 0.01, W1 - 0.01, Z_TOP + 0.01, CG + 0.01, PIN1 - 0.01, C1 - 0.01, BORE1 - 0.01, ARM0 + 0.01, ARM1 - 0.01}))      # 면 바로 안쪽도 꼭 자름
    ws, near, seen_ = np.linspace(0.0, -W_ALL, 15)[part::of], {}, 0
    lay = lambda ms: [unary_union([K.D.man_slice(m, float(z)).intersection(win) for m in ms]).buffer(0).simplify(0.02) for z in zc]   # noqa: E731
    st = statics()
    still = lay(list(st.values()))
    for w in ws:
        d = movers(float(w))
        inner = {"팔 여섯": lay([d[a] for a in ARMS]), "홈 바퀴": lay([d["홈 바퀴"]]), "작은 기어의 이": lay([d["작은 기어"].trim_by_plane((0.0, 0.0, -1.0), -Z_TOP)]), "손잡이 팔": lay([d["손잡이 팔"]])}
        wall = [a.union(b) for a, b in zip(still, lay(list(d.values())))]
        fat = lambda g, i, q: unary_union([g[j].buffer(math.sqrt(max(q * q - (zc[j] - zc[i]) ** 2, 0.0)), 8) for j in range(len(zc)) if abs(zc[j] - zc[i]) < q and not g[j].is_empty])   # noqa: E731,B023
        free = [list(getattr(x, "geoms", [x])) for x in (win.difference(fat(wall, i, r - 0.05)) for i in range(len(zc)))]
        edge = win.boundary
        go = [(i, j) for i, x in enumerate(free) for j, g in enumerate(x) if not g.is_empty and (i == len(zc) - 1 or g.intersects(edge))]
        got = set(go)
        while go:
            i, j = go.pop()
            for i2 in (i - 1, i + 1):
                for j2, g in enumerate(free[i2]) if 0 <= i2 < len(zc) else ():
                    if (i2, j2) not in got and not g.is_empty and g.intersects(free[i][j]):
                        got.add((i2, j2))
                        go.append((i2, j2))
        low = {k: 99.0 for k in inner}
        for i in range(len(zc)):
            g = unary_union([free[a][b] for a, b in got if a == i])
            for k, m in inner.items():
                for j in range(len(zc)):
                    if not g.is_empty and not m[j].is_empty and abs(zc[j] - zc[i]) <= r + 12.0:
                        low[k] = min(low[k], max(math.hypot(g.distance(m[j]), zc[j] - zc[i]) - r, 0.0))
        seen_ += low.pop("손잡이 팔") < 0.3
        near = {k: min(near.get(k, 99.0), v) for k, v in low.items()}
    return len(ws), near, seen_


for _k in range(3):
    globals()[f"reach_{_k}"] = lambda k=_k: _reach(k)


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때(두 끝 사이 40자세) 앞판의 살과 손잡이 팔에 안 가린 몫의 평균: {핀 여섯, 테 조각 여섯, 홈 바퀴의 홈, 가장 가릴 때의 핀}"""
    out = []
    arm_out = arm_plan().difference(circ(RIM0 - RIM_T - 0.05))                                # 테 조각만
    for w in np.linspace(0.0, -W_ALL, 40):
        cov = unary_union([cover_plan(), put(lever_plan(), float(knob_ang(w)), P)])
        s = float(pin_at(w, 0))
        pins = unary_union([circ(PIN_R, pol(s, 60.0 * k, O), 32) for k in range(6)])
        rims = unary_union([put(affinity.translate(arm_out, s - S0, 0.0), 60.0 * k, O) for k in range(6)])
        slot = put(slots_plan(), float(w), O)
        out.append([1.0 - g.intersection(cov).area / g.area for g in (pins, rims, slot)])
    q = np.array(out)
    return dict(zip(("핀", "테", "홈"), q.mean(0).tolist()), low=float(q[:, 0].min()))


ASM_W = 0.0                                       # 조립하는 자세: 가장 작을 때(맞춤 표시가 서로 마주 봄)


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(ASM_W), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])                           # noqa: E731
    way = lambda m, oth, zs: max(most(up(m, z), oth) for z in zs)                          # noqa: E731
    cur = [st["받침판"]]
    for nm in (*ARMS, "홈 바퀴", "작은 기어"):
        out.append((nm, way(mv[nm], cur, np.arange(0.0, 40.1, 1.0))))
        cur.append(mv[nm])
    out.append(("앞판", way(st["앞판"], cur, np.arange(0.0, 50.1, 1.0))))
    cur.append(st["앞판"])
    box_ = list(cur)
    for h in H_PEG:
        out.append((f"꼬치 {h}", way(st[f"꼬치 {h}"], cur + [st["뒤판"]], np.arange(0.0, 60.1, 3.0))))
        cur.append(st[f"꼬치 {h}"])
    out.append(("뒤판에 대기", max(way(m, [st["뒤판"], st["바닥판"]], (0.0, 0.5, 5.0, 20.0)) for m in box_)))
    out.append(("손잡이 팔", way(mv["손잡이 팔"], cur, np.arange(0.0, 30.1, 1.0))))
    cur.append(mv["손잡이 팔"])
    a = float(knob_ang(ASM_W)) * DEG
    out.append(("가로 꼬치(통의 열린 옆구멍으로)", max(most(mv["가로 꼬치"].translate((-float(x) * math.sin(a), float(x) * math.cos(a), 0.0)), cur) for x in np.arange(0.0, 60.1, 2.0))))
    cur.append(mv["가로 꼬치"])
    out.append(("빗장 꼬치", way(mv["빗장 꼬치"], cur, np.arange(0.0, 30.1, 1.0))))
    return out


@lru_cache(None)
def wrong_way():
    """손잡이 팔을 팔각의 다른 일곱 쪽으로 끼우려 할 때 굴대와 겹치는 부피의 최솟값(0 이면 틀리게도 들어감)"""
    pin = pinion_local()
    return min(hit(lever_local().rotate((0.0, 0.0, 45.0 * k)), pin) for k in range(1, 8))


@lru_cache(None)
def effort_table():
    """드는 손 힘을 한데 모음"""
    m3, ways = (0.2, 0.3, 0.5), [w for w in PUSH_WAYS if w != "곧게"]
    return dict(load={m: float(effort(m, 1.0)[0]) for m in m3}, free={m: float(effort(m)[0]) for m in m3}, side={w: float(effort(0.5, 1.0, 0.0, w)[0]) for w in ways}, tip=float(effort(0.5, 1.0, tip=True)[0]),
                fast={(r, m): swift(m, r) for r in (1.0, 2.0) for m in (*m3, LOCK_NEED)}, share={m: float(effort(m, 1.0 / 6, every=True)[0]) for m in m3}, every={m: float(effort(m, 1.0, every=True)[0]) for m in m3}, rough=float(effort(LOCK_NEED)[0]))


@lru_cache(None)
def solid_size():
    """실제 입체에서 잰 풀리의 지름(테 조각 한가운데의 바깥 가장자리까지의 두 배): [(홈 바퀴 각, 지름)] 두 끝과 사이. 크게 돌려 갈 때"""
    out, thin = [], mf.Manifold.cube((200.0, 1.0, 40.0)).translate((0.0, -0.5, 0.0))
    for w in (0.0, *np.linspace(-10.0, -W_ALL, 12)):                                          # 10도 안쪽은 핀이 홈의 다른 벽으로 건너가는 동안이라 팔이 안 움직임
        m = arm_solid(2, float(pin_at(w, 1 if w < 0 else -1))).translate((-O[0], -O[1], 0.0)).rotate((0.0, 0.0, -120.0)) ^ thin
        out.append((float(w), 2 * float(m.bounding_box()[3])))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
pinion_make = lru_cache(None)(lambda: _flat(pinion_local()))
cover_make = lru_cache(None)(lambda: _flat(cover_asm()))
lever_make = lru_cache(None)(lambda: _flat(lever_local()))

PARTS = [
    dict(file="224-base.stl", label="받침판(팔이 미끄러지는 골이 여섯 난 상자)", count=1, make=base_make, pose="평평한 뒷면을 바닥에 놓고 벽이 위로 서게 뽑아요"),
    dict(file="224-arm.stl", label="풀리 팔(둥근 테 조각과 핀이 달린 막대)", count=6, make=arm_make, pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요. 여섯 개를 한꺼번에 뽑아도 돼요"),
    dict(file="224-wheel.stl", label="홈 바퀴(굽은 홈이 여섯 뚫린 큰 톱니바퀴)", count=1, make=wheel_make, pose="표시 줄이 새겨진 면이 위로 오게 눕혀서 뽑아요"),
    dict(file="224-pinion.stl", label="작은 기어(굵은 굴대가 선 작은 톱니바퀴)", count=1, make=pinion_make, pose="이가 있는 쪽을 바닥에 놓고 굴대가 위로 서게 뽑아요"),
    dict(file="224-cover.stl", label="앞판(좁은 창이 많이 뚫린 덮개)", count=1, make=cover_make, pose="평평한 뒷면을 바닥에 놓고 둥근 통이 위로 서게 뽑아요"),
    dict(file="224-lever.stl", label="손잡이 팔(굵은 손잡이가 선 판)", count=1, make=lever_make, pose="넓은 판을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_PEG, count=len(H_PEG), use="고정 꼬치(앞판과 받침판을 지나 뒤판에)", at=list(H_PEG)),
    dict(len=SK_X, count=1, use="가로 꼬치(손잡이 팔의 통과 굴대를 가로질러)", at=["굴대"]),
    dict(len=SK_K, count=1, use="빗장 꼬치(가로 꼬치가 도로 나오지 못하게 앞에서 막음)", at=["손잡이 팔"]),
]
RINGS = {2: 0, 4: 0}
BUY = []


def by_len(rows):
    """길이마다 개수를 모음"""
    out = {}
    for a, b in rows:
        out[int(a)] = out.get(int(a), 0) + int(b)
    return sorted(out.items(), reverse=True)


CUT_TXT = ", ".join(f"{a} mm {b}개" for a, b in by_len((q["len"], q["count"]) for q in SKEWERS))
LASH_TXT, TURN_TXT, D0_TXT, D1_TXT = 41, 290, 124, 146      # 글에 적은 값: 손잡이가 헛도는 각, 끝에서 끝까지 도는 각(10도 단위), 가장 작은·큰 지름. 잰 값과 맞는지 검사

GUIDE = dict(
    principle="풀리는 벨트(둥글게 이은 띠)를 거는 바퀴예요. 이 풀리는 테가 여섯 조각으로 나뉘어 있어서 지름이 커졌다 작아졌다 해요. "
              "테 조각마다 팔이 하나씩 있고, 팔은 가운데에서 바깥으로 뻗은 골을 따라서만 미끄러져요. 팔에 선 핀(짧은 기둥)은 홈 바퀴의 굽은 홈에 들어가 있어요. "
              "작은 기어를 돌리면 이가 물린 홈 바퀴가 천천히 돌아요. 굽은 홈은 한쪽 끝이 가운데에 가깝고 다른 끝은 멀어요. 그래서 홈 바퀴가 돌면 홈의 벽이 핀 여섯을 한꺼번에 밖으로 밀어요. 거꾸로 돌리면 안으로 당겨요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "5번까지는 책상에서 해요. 그림은 어디에 올지 보이게 뒤판 위에 그렸어요. 받침판을 책상에 눕혀요. 작은 동그란 방이 오른쪽 위로 가게 해요. 골 여섯에 풀리 팔을 하나씩 놓아요. 핀이 위를 보고 둥근 테가 바깥쪽이에요. 팔마다 가운데 쪽으로 끝까지 밀었다가 1 mm쯤 도로 빼요. 뻑뻑하면 골의 옆벽을 사포로 다듬어요.",
        "홈 바퀴를 가운데 기둥에 끼워요. 표시 줄이 새겨진 면이 위예요. 핀 여섯이 굽은 홈의 가운데에 가까운 쪽 끝에 들어가게 해요. 팔을 조금씩 움직여 맞춰요. 표시 줄 하나가 작은 동그란 방의 한가운데를 똑바로 보게 해요.",
        "작은 기어를 작은 동그란 방에 넣어요. 굴대(가운데에서 도는 굵은 기둥)가 위를 봐요. 작은 기어의 표시 줄이 홈 바퀴의 표시 줄과 한 줄로 이어져야 해요. 안 맞으면 뺐다가 다시 넣어요. 이 줄이 안 맞으면 끝까지 돌릴 때 속의 이가 부러질 수 있어요.",
        f"앞판의 둥근 통에 굴대를 끼우며 앞판을 덮어요. {SK_PEG} mm 꼬치 {len(H_PEG)}개를 앞판의 작은 구멍에 하나씩 꽂아요. 받침판 뒷면까지만 밀어 넣어요. 그러면 앞으로 10 mm쯤 남아요. 이제 통째로 들어도 속이 안 쏟아져요.",
        f"통째로 들어 뒤판 앞에 대요. 꼬치를 {'·'.join(H_PEG)} 구멍에 맞춰요. 꼬치를 하나씩 밀어 뒤판 뒤로 2 mm 나오게 해요. 앞으로도 2 mm쯤 남아요.",
        f"앞으로 나온 굴대에 손잡이 팔을 끼워요. 굴대는 여덟 면 가운데 한 면만 더 깎여 있어서 한 방향으로만 들어가요. 이때 손잡이 팔이 멈춤 기둥(앞판에 선 굽은 토막) 바로 옆에 와야 해요. 멀리 떨어지거나 멈춤 기둥에 걸려 안 들어가면 속의 표시 줄이 어긋난 거예요. 앞판을 빼고 다시 맞춰요. 가운데 통의 옆 구멍에 {SK_X} mm 꼬치 1개를 넣고, 남은 꼬치로 눌러 끝까지 밀어요. "
        f"통 앞면의 작은 구멍에 {SK_K} mm 꼬치 1개를 꽂아요. 이 꼬치가 빗장이 되어 가로 꼬치가 도로 못 나와요. 그래서 손잡이 팔도 안 빠져요.",
        f"손잡이를 시계 반대쪽으로 천천히 돌려요. 끝까지 {TURN_TXT}도쯤 돌아요. 앞판의 창으로 테 여섯이 한꺼번에 밖으로 나가는 것을 봐요. 시계 쪽으로 돌리면 도로 작아져요. 두 끝에서는 손잡이 팔이 멈춤 기둥에 닿아요. 뻑뻑하면 억지로 돌리지 말고 앞판을 빼서 표시 줄을 다시 맞춰요. "
        f"왼쪽 끝의 긴 창 둘레에 지름 눈금이 있어요. 창 아래의 세 줄은 125, 135, 145 mm, 창 위의 두 줄은 130, 140 mm예요. 테의 바깥 가장자리가 어느 줄에 왔는지 읽어요. "
        f"홈이 핀보다 넓어서 돌리는 쪽을 바꾸면 손잡이가 {LASH_TXT}도까지 헛돌아요.",
    ],
    ask=["손잡이를 두 배로 돌리면 지름도 두 배로 늘어날까요? 눈금을 읽어 표로 만들어 봐요.",
         "벨트를 건 풀리의 지름이 커지면 벨트는 빨라질까요, 느려질까요?",
         "굽은 홈이 지금보다 더 가파르게 밖으로 나가면 손잡이를 돌리기가 쉬워질까요, 힘들어질까요?"],
    simplify=[
        f"풀리의 지름은 {D0_TXT} mm에서 {D1_TXT} mm로 바뀌어요. 1.18배로, 모델(책의 기계를 본뜬 3D 설계)과 같아요. 팔 여섯, 톱니 36개와 10개도 같아요.",
        f"굽은 홈은 모델보다 덜 가파르게 했어요. 모델의 홈은 옆으로 가는 쪽에서 25도에서 42도까지 기울어 있어서, 뽑은 면이 거칠면 핀이 밀리지 않고 끼어 버려요. 여기서는 어디서나 {math.degrees(math.atan(LEAD)):.0f}도예요. "
        f"그래서 더 많이 돌려야 해요. 홈 바퀴는 {M_DW:.0f}도 대신 {W_ALL:.0f}도, 작은 기어는 {M_DP:.0f}도 대신 {W_ALL * NW / NP:.0f}도 돌아요. 두 바퀴가 도는 비 3.6은 그대로예요.",
        "모델에는 팔을 잡아 주는 별 모양 틀과, 팔마다 긴 홈과 안내 핀이 있어요. 여기서는 받침판의 골과 앞판의 곧은 홈이 그 일을 해요. 그래서 뽑을 가짓수가 줄었어요. 팔의 수는 줄이지 않았어요. 줄이면 둥근 테에 큰 틈이 생기거든요.",
        "모델은 앞이 열려 있어요. 여기서는 좁은 창이 뚫린 앞판으로 덮었어요. 테 조각 사이가 닫힐 때 손가락이 끼면 아주 세게 눌리기 때문이에요. 창이 좁아서 손가락은 안 들어가고 속은 보여요.",
        "작은 기어는 위쪽이 아니라 오른쪽 위에 있어요. 손잡이가 뒤판 안에 들어오고, 고정 꼬치가 손잡이를 둘러싸게 하려고요. 책에는 손잡이가 없어서 손잡이 팔과 멈춤 기둥을 더했어요.",
        "벨트는 걸지 않아요. 지름이 바뀌는 것은 앞판의 눈금으로 읽어요. 모델에서도 풀리 전체가 돌지는 않고 지름만 바뀌어요.",
        f"홈은 핀보다 {2 * GAP:.1f} mm 넓어요. 조금 굵거나 가늘게 뽑혀도 움직이게 하려고요. 그래서 모델에는 없는 헛도는 양이 생겨요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽은 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율)은 15퍼센트로 뽑아요. 벽이 힘을 받으니 벽을 줄이지 않아요. 굴대 속의 구멍은 일부러 낸 거예요. 구멍 둘레에도 벽이 생겨서 더 튼튼해져요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 도는 구멍이 뻑뻑하면 사포로 다듬어요.",
)


# ═════════════════ 검사 ═════════════════
def walls():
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


# 오래 걸리는 셈을 따로 도는 파이썬에 나눠 맡김(셈 자체는 같음). 꼬치 굵기는 환경 변수로 그대로 넘어감
JOBS = tuple((f"armlock_{i}",) for i in range(len(FAT))) + (("effort_table", "stress_rows"), ("reach_0",), ("reach_1",), ("reach_2",), ("run_0",), ("run_1", "nominal_overlaps"),
        tuple(f"pinch_{k}" for k in NIPS if k[0] in "nf"), tuple(f"pinch_{k}" for k in NIPS if k[0] in "tg"), ("fat_rows", "tilt_hits", "hold_parts", "finger_scan", "seen", "tip_rise", "looseness"),
        ("assembly_path", "anchor_pull", "walls", "stop_solid", "solid_size", "wrong_way"))
AT_ONCE = 2                                       # 한꺼번에 도는 파이썬 수


def run_jobs():
    """나눠 맡긴 셈의 결과를 같은 이름의 함수가 바로 돌려주게 함"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1"}
    with ThreadPoolExecutor(AT_ONCE) as ex:
        done = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env), JOBS))
    for j, q in zip(JOBS, done):
        if q.returncode:
            raise RuntimeError(f"셈이 멈춤: {j}")
        for k, v in pickle.loads(q.stdout).items():
            globals()[k] = lambda v=v: v


def check():
    run_jobs()
    rows = []
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t))                              # noqa: E731
    st, T = statics(), GUIDE["steps"]
    x0, y0, x1, y1 = body_plan().bounds
    add("자리: 꼬치가 뒤판 구멍에, 바닥판 위, 뒤판의 좌우 안, 손잡이 팔은 늘 앞판 위", all(K.name_of(*K.hole(h)) == h for h in H_PEG) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y0 >= K.BASE_TOP + 2
        and circ(RH + KLOBE, P).difference(body_plan()).area < 1e-6,
        f"풀리 가운데 ({O[0]:.1f}, {O[1]:.1f}), 작은 기어 축 ({P[0]:.1f}, {P[1]:.1f}) mm, 두 축 사이 {CD:g}. 꼬치 {'·'.join(H_PEG)}. 배율은 한 단위에 {SC:.0f} mm(3D 모델은 50). 받침판 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(위쪽은 뒤판보다 {y1 - K.BOARD_Y[1]:.0f} mm 높이 나옴. 꼬치 아홉은 모두 뒤판 안)")
    sz, runs = solid_size(), [run_0(), run_1()]
    d0, d1 = sz[0][1], sz[-1][1]
    want = [2 * float(rim_of(pin_at(w, 1 if w < 0 else -1))) for w, _ in sz]
    v, w_ = max((r[0], r[1]) for r in runs)
    b1, b2, n = min(r[2] for r in runs), min(r[3] for r in runs), sum(r[4] for r in runs)
    add("원본과 같은 움직임: 지름이 변하는 비 1.18, 두 기어의 비 3.6, 홈 바퀴가 시계로 돌면 커짐(실제 입체를 움직여 봄)",
        abs(d1 / d0 - M_RMAX / M_RMIN) < 2e-3 and all(b > a for (_, a), (_, b) in zip(sz, sz[1:])) and max(abs(a - q) for (_, a), q in zip(sz, want)) < 0.05 and abs((TH1 - TH0 - LASH) / W_ALL - NW / NP) < 1e-6
        and v <= TOL_V and b1 > TOL_V and b2 > TOL_V and math.floor(d0 + 0.5) == D0_TXT and math.floor(d1 + 0.5) == D1_TXT and abs(TH1 - TH0 - TURN_TXT) <= 5,
        f"입체에서 잰 지름 {d0:.1f}에서 {d1:.1f} mm(비 {d1 / d0:.4f}, 설계표 {M_RMAX / M_RMIN:.4f}), 사이의 열한 자리도 식과 0.05 mm 안에서 맞고 늘 커짐. 팔이 나오는 거리 {STROKE:.2f} mm. 홈 바퀴 {W_ALL:.1f}도(설계표 {M_DW}), 작은 기어 {W_ALL * NW / NP:.1f}도(설계표 {M_DP}), 손잡이는 이 사이의 헛도는 각까지 {TH1 - TH0:.1f}도. "
        f"두 쪽으로 {n}자세에서 겹침 최대 {v:.4f} 세제곱 mm {w_ if v > 1e-6 else ''}. 홈 바퀴를 1도 더 돌리면 팔 여섯의 핀에 늘 {b1:.2f}, 작은 기어를 2도 더 돌리면 홈 바퀴에 늘 {b2:.2f} 세제곱 mm 넘게 파고듦(정말 밀고 있음). 이웃한 테 조각은 가장 가까울 때 {min(r[5] for r in runs):.1f} mm 떨어짐")
    ss = stop_solid()
    add("두 끝에서 손잡이 팔이 멈춤 기둥에 먼저 닿음(핀이 홈 끝에 닿기 전)", all(a <= TOL_V and b > 0.3 and c > 0.5 for a, b, c in ss), "작은 끝, 큰 끝: " + "; ".join(f"닿은 자리의 겹침 {a:.4f}, 0.5도 더 가면 {b:.1f} 세제곱 mm 파고듦, 그때 핀은 홈 끝까지 {c:.1f} mm 남음" for a, b, c in ss))
    tk = [tick(d) for d in TICKS]
    solid_ = affinity.translate(cover_plan(), -O[0], -O[1])
    add("지름 눈금: 앞판의 살에 온전히 새겨지고, 테의 바깥 가장자리가 그 줄에 올 때 그 지름", all(g.difference(solid_).area < 1e-6 and abs(-g.centroid.x * 2 - d) < 1e-6 for g, d in zip(tk, TICKS)) and D0_TXT < TICKS[0] and TICKS[-1] < D1_TXT and all(str(d) in T[7] for d in TICKS),
        f"{', '.join(map(str, TICKS))} mm. 왼쪽 팔의 테가 보이는 창의 위아래. 테 조각의 둥근 정도는 가장 작을 때와 클 때의 사이(반지름 " + f"{RIM0 + STROKE / 2:.1f})로 하나라, 가장 작을 때는 두 끝이 한가운데보다 0.6 mm 더 나옴(원본도 사이 값). 줄 깊이 0.7, 폭 1.2 mm")
    se = seen()
    add("보이는 몫: 앞에서 핀, 테 조각, 홈 바퀴의 홈이 평균 50퍼센트 이상 앞판의 살과 손잡이 팔에 안 가림", min(se["핀"], se["테"], se["홈"]) >= 0.5,
        f"두 끝 사이 40자세의 평균: 핀 {100 * se['핀']:.0f}(가장 가릴 때 {100 * se['low']:.0f}), 테 {100 * se['테']:.0f}, 홈 {100 * se['홈']:.0f}퍼센트(홈 전체 넓이에 견줌). 창의 폭 {SLOT_W:g} mm, 창 {len(windows())}개. 핀은 앞판의 곧은 틈(폭 {2 * SLIT:g})으로 보임")
    rc = [globals()[f"reach_{i}"]() for i in range(3)]
    near = {k: min(r[1][k] for r in rc) for k in rc[0][1]}
    add("창과 틈으로 가는 손가락 끝(지름 7.5 공)이 속의 움직이는 부품에 안 닿음(실제 입체에 공을 굴려 넣어 봄: 어디든 닿는 곳 0)", min(near.values()) > 0.3 and SLOT_W < REACH_D and sum(r[2] for r in rc) == sum(r[0] for r in rc),
        f"{sum(r[0] for r in rc)}자세. 공이 가장 가까이 간 거리: " + ", ".join(f"{k} {q:.1f} mm" for k, q in near.items()) + ". 같은 셈으로 밖에 있는 손잡이 팔에는 모든 자세에서 닿음(셈이 도는지 보는 대조). 그래서 손이 닿는 움직이는 부품은 손잡이 팔 하나뿐")
    ft = fat_rows()
    al = [globals()[f"armlock_{i}"]() for i in range(len(FAT))]
    add(f"통통하게도 홀쭉하게도 뽑혀도 움직임(모든 윤곽이 한쪽으로 0.3 mm 통통·홀쭉, 두 축 사이 0.3 mm 멀고 가까움, 0.2 mm 씩 겹침): 틈이 남고 잠기는 마찰 {LOCK_NEED:g} 이상",
        all(q["side"] > 0 and q["chan"] > 0 and q["end"] > 0 and q["mesh"] <= TOL_V and q["hit"] <= TOL_V and q["other"] >= LOCK_NEED and a[0] > 0 and a[2] >= LOCK_NEED for q, a in zip(ft, al)),
        "; ".join(f"윤곽 {e:+g}, 축 사이 {d:+g}: 핀 옆 틈 {q['side']:.2f}, 골 옆 틈 {q['chan']:.2f}, 팔이 두 끝에서 남기는 틈 {q['end']:.2f} mm, 두 기어의 이가 겹치는 넓이 {q['mesh']:.3f}, 입체 겹침 {q['hit']:.4f}, 팔이 잠기는 마찰 {a[2]:.3f}" for (e, d), q, a in zip(FAT, ft, al))
        + f". 기어는 두 굴대의 틈까지 가까워지는 쪽으로 다 쓴 채 1도마다. 굴대 구멍은 양쪽이 0.09 mm 씩 통통해도 들어가고, 그보다 통통하면 사포로 다듬으라고 학생 글에 적음")
    v1, w1, n1 = nominal_overlaps()
    add("겹침 0: 서 있는 것끼리, 움직이는 것끼리, 움직이는 것과 서 있는 것", v1 <= TOL_V, f"{n1}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1 if v1 > 1e-6 else ''}")
    th, (rise, sway) = tilt_hits(), tip_rise()
    add("놀음: 틈만큼 가장 나쁘게 기울고 비켜도 넓은 면끼리 말고는 안 닿고, 기운 테 조각의 끝이 작은 기어의 이에 안 걸림", max(th) <= TOL_V and SEAT < BORE_TILT and rise < G0,
        f"손잡이 쪽 덩어리가 기우는 각 {SEAT / DEG:.2f}도(앞뒤 틈이 먼저 닫힘. 구멍이 굴대에 걸리는 각은 {BORE_TILT / DEG:.2f}도), 홈 바퀴 {WHEEL_TILT / DEG:.2f}도. 겹침: 손잡이 쪽~받침판·앞판·팔 {th[0]:.4f}, 작은 기어~홈 바퀴 {th[1]:.4f}, 홈 바퀴~팔 {th[2]:.4f} 세제곱 mm. "
        f"팔이 골 속에서 틈을 다 써 기울면 테 끝이 앞으로 {rise:.2f} 까지 나오고(작은 기어의 뒷면은 {G0:g}) 옆으로 {sway:.1f} mm 까지 비킴")
    ls = looseness()
    lash = max(q[3] for q in ls)
    add("헛도는 양을 실제 입체로 재고 학생 글에 적음", math.ceil(lash) == LASH_TXT and f"{LASH_TXT}도까지 헛돌" in T[7],
        f"돌리는 쪽을 바꿀 때 손잡이가 {min(q[3] for q in ls):.1f}~{lash:.1f}도 헛돎(두 기어의 이 사이 {max(q[1] for q in ls):.1f}도, 핀 옆 틈 때문에 홈 바퀴가 {min(q[2] for q in ls):.1f}~{max(q[2] for q in ls):.1f}도: 손잡이로는 3.6배). 팔 하나는 홈 속에서 {max(q[4] for q in ls):.2f} mm 드나듦. 핀 옆 틈을 줄이면 0.3 mm 통통할 때 안 들어감")
    fr, hp = hold_parts()
    add("안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", hp and fr <= TOL_V and min(hp.values()) > 0.3, f"노는 만큼만 갔을 때 겹침 {fr:.4f}. 더 가면 걸림(겹치는 부피의 최솟값, 세제곱 mm): " + ", ".join(f"{k} {q:.1f}" for k, q in hp.items())
        + f". 앞판과 받침판은 꼬치 {len(H_PEG)}개가 잡음. 빗장 꼬치를 앞으로 미는 부품은 없음(가로 꼬치는 옆으로만 밂)")
    dl = drive_locks()
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상, 손잡이 맨 끝만 비스듬히 밀어도", min(al[0][2], *dl.values()) >= LOCK_NEED and al[0][0] > 0,
        f"팔은 손잡이 {KNOB_STEP:g}도마다 두 쪽으로 {al[0][3]}자리: 팔이 틈 안에서 놓일 수 있는 모든 기운 자세에서 닿는 접촉(골의 옆벽, 앞판 홈, 바닥, 홈 바퀴 뒷면)에 같은 마찰을 걸고, 핀이 홈 벽의 뒤·가운데·앞 모서리 어디에 닿아도 가장 나쁜 것: {al[0][2]:.3f} 에서 잠김(홈 바퀴 {al[0][1][0]:.0f}도). "
        f"{LOCK_NEED:g} 에서 핀 힘 1 가운데 팔을 미는 데 남는 몫 {al[0][0]:.3f}. 나머지: " + ", ".join(f"{k} {q:.2f}" for k, q in dl.items()) + ". 원본의 홈(25에서 42도)이면 접촉이 하나씩뿐이라 해도 0.45 에서 0.64 사이에서 잠김(식: 홈 각과 마찰 각 둘을 더해 90도)")
    ef, lim = effort_table(), HAND / 1.5
    say_ = lambda q: ", ".join(f"마찰 {m:g} 에서 {x:.2f}" for m, x in q.items())            # noqa: E731
    add(f"테 조각 하나의 끝에 1 뉴턴 짐이 걸리거나 1 뉴턴을 테 여섯이 고르게 나눠 받아도 손 10 뉴턴의 1.5배 여유(마찰 0.5 에서 {lim:.2f} 뉴턴 아래), 15도 비스듬히 밀면 10 뉴턴 아래", max(*ef["load"].values(), *ef["share"].values(), ef["tip"]) <= lim and max(ef["side"].values()) <= HAND,
        "짐은 팔이 가는 쪽을 거스르는 힘(테의 가운데와 두 끝 가운데 나쁜 자리). 팔 여섯의 무게를 모두 거스르는 쪽으로 넣은 최댓값: " + say_(ef["load"]) + " 뉴턴. 마찰 0.5 에서 비스듬히 밀면 " + ", ".join(f"{k} {q:.2f}" for k, q in ef["side"].items()) + f", 손잡이 맨 끝만 밀면 {ef['tip']:.2f} 뉴턴. "
        "1 뉴턴을 여섯이 나눠 받으면(저마다 끝에 6분의 1씩) " + say_(ef["share"]) + " 뉴턴. 짐이 없으면 " + say_(ef["free"]) + f" 뉴턴. 참고: 테 여섯에 모두 1 뉴턴씩(합 6 뉴턴) 걸리면 {say_(ef['every'])} 뉴턴, 마찰 {LOCK_NEED:g} 에서 짐 없이 천천히 {ef['rough']:.0f} 뉴턴(여섯 팔의 무게가 모두 거스른다고 친, 있을 수 없이 나쁜 경우)")
    add(f"1초에 두 바퀴로 돌려도 돌아감(부품 무게와 빨라짐까지, 여유는 마찰 0.5 에서 5배·{LOCK_NEED:g} 에서 1.1배 이상)", all(HAND / q >= {0.5: 5.0, LOCK_NEED: 1.1}.get(m, 1.5) for (_, m), q in ef["fast"].items()), ", ".join(f"1초 {r:g}바퀴·마찰 {m:g} 에서 {q:.2f}" for (r, m), q in ef["fast"].items()) + " 뉴턴. 무게 " + ", ".join(f"{k} {q[0]:.0f}" for k, q in inertia().items()) + " 그램(속이 꽉 찬 것으로 셈). 무게에 맡겨 움직이는 부품은 없음")
    sr = stress_rows()
    add(f"부러지지 않음: 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래. 속 채움은 안 치고 벽 4겹과 위아래 껍데기만 셈(굴대는 속 구멍 둘레 벽까지)", all(a <= b for _, a, b in sr),
        "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in sr) + f". 부딪칠 때 도는 기운 {slam()[0]:.1f} 뉴턴밀리미터. 손이 닿는 움직이는 부품이 손잡이 팔 하나라 다른 손으로 속을 붙잡고 억지로 돌리는 경우는 없음(위의 공 검사). 속에 딴것이 끼었는데 손잡이를 50 뉴턴으로 밀면 이와 핀이 못 버팀(학생 글에 억지로 돌리지 말라고 적음)")
    ap_ = anchor_pull()
    add(f"꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {q:.1f}" for k, q in ap_.items()) + f" 뉴턴. 앞판과 받침판을 같은 꼬치 {len(H_PEG)}개가 잡음(가장자리는 둘레 0.5 mm 안쪽으로 맞춘 모든 꼭짓점)")
    fd, fw, own = finger_scan()
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RH >= 18 and KNOB_TOP <= TIP and fd >= FING_NEED and own > 0,
        f"축에서 {RH:g}, 지름 {2 * KNOB_R:g}(팔과 한 몸), 끝 {KNOB_TOP:g}, 두 끝 사이(5도마다) 가장 가까운 것 {fw} {fd:.1f} mm. 손잡이가 선 팔의 판은 손잡이와 한 몸으로 함께 돌아 손가락과의 거리가 안 변하므로 따로 잼({own:.1f} mm. n178 과 같은 규칙). 가운데 통은 잼")
    top = lambda r: max((q["F"] for q in r.values()), default=0.0)                      # noqa: E731
    say = lambda r: "; ".join(f"{a}~{b} {q['F']:.1f}(손잡이 {q['f']:.1f}도, 벌어진 각 {q['ang']:.0f}도)" for (a, b), q in sorted(r.items(), key=lambda t: -t[1]["F"]))      # noqa: E731
    PN = {k: globals()[f"pinch_{k}"]() for k in NIPS}
    fats = lambda c: ", ".join(f"윤곽 {e:+g}·축 사이 {d:+g} 에서 {top(PN[f'{c}{i}']):.1f}" for i, (e, d) in enumerate(FAT[1:]))      # noqa: E731
    over = [k for k in NIPS if top(PN[k]) >= PINCH_LIM]
    add(f"손가락 끼임(공통 셈법): 손 10 뉴턴으로 돌릴 때 지름 16 손가락을 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 통통·홀쭉·두 축 사이 오차 여섯 가지에서도", max(top(PN[k]) for k in NIPS if k[0] in "nf") < PINCH_LIM,
        "윤곽의 1 mm 마다(닫히는 경계와 가장 센 자리는 0.1 mm 마다 다시), 0.5도마다, 두 방향. 예외 없음: 두 면이 90도 넘게 벌어져 밀려나는 자리도, 다른 부품이 먼저 덮은 자리도 빼지 않음(뺀 자리 0곳). 닫히는 짝: " + say(PN["n"]) + ". " + fats("f") + f". {PINCH_LIM:.1f} 을 넘는 자리 {len(over)}곳")
    add(f"가는 손가락(지름 10 을 7.5 까지)도 {PINCH_LIM:.1f} 뉴턴 아래, 같은 오차에서도", max(top(PN[k]) for k in NIPS if k[0] in "tg") < PINCH_LIM, "닫히는 짝: " + say(PN["t"]) + ". " + fats("g"))
    ap = assembly_path()
    w = max(q for _, q in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없고, 손잡이 팔은 한 방향으로만 들어감", w <= TOL_V and wrong_way() > 3.0, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm. 손잡이 팔을 다른 일곱 쪽으로 끼우려 하면 굴대와 {wrong_way():.0f} 세제곱 mm 넘게 겹침")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90) + ". 나머지 부품은 이보다 얇은 자리가 없음")
    ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and len([k for k in all_solids(0.0) if "꼬치" in k]) == sum(q["count"] for q in SKEWERS) and not any(RINGS.values()) and SK_BACK + SK_PEG <= ARM0 - 5.0 and SK_X <= 2 * HUB_R
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 꼬치 수가 표와 같음, 고리 없음", ok, f"{CUT_TXT}. 고정 꼬치는 앞판 앞으로 {SK_BACK + SK_PEG - C1:.0f} mm 나와 손톱으로 뺄 수 있고 손잡이 팔 뒷면과 {ARM0 - SK_BACK - SK_PEG:.1f} mm 떨어짐. 빗장 꼬치도 통 앞으로 2 mm 나옴")
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    want = by_len((q["len"], q["count"]) for q in SKEWERS)
    cut_ = by_len(re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = by_len((a, b) for t_ in T[1:] for a, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut_ == used == want and 5 <= len(T) <= 9 and all(h in T[5] for h in H_PEG)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut_} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "앞판": ("#dbe3ec", "#64748b"), "팔": ("#fca5a5", "#991b1b"), "홈 바퀴": ("#93c5fd", "#1e40af"), "작은 기어": ("#fbbf24", "#92400e"), "손잡이 팔": ("#86efac", "#166534")}


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def at_o(g):
    return affinity.translate(g, *O)


def arms_front(w, d=0):
    s = float(pin_at(w, d))
    return [put(affinity.translate(arm_plan().difference(arm_holes()), s - S0, 0.0), 60.0 * k, O) for k in range(6)], [circ(PIN_R, pol(s, 60.0 * k, O), 32) for k in range(6)]


def mark_wheel(w):
    return [put(MARK_W, AP + 60.0 * k + w, O).intersection(put(wheel_plan(), w, O)) for k in range(6)]


def fronts(w):
    """앞에서 본 모양(작은 기어·손잡이 쪽)"""
    th = float(knob_ang(w))
    a = th * DEG
    q = lambda s: (P[0] - s * math.sin(a), P[1] + s * math.cos(a))                         # noqa: E731
    return {"작은 기어": put(pinion_plan(), th, P), "굴대": put(key_plan(), th, P), "표시": put(MARK_P, AP + 180.0 - float(knob_ang(0.0)) + th, P), "손잡이 팔": put(lever_plan(), th, P), "통": circ(HUB_R - 0.2, P), "손잡이": circ(KNOB_R, pol(RH, th, P)),
            "가로 꼬치": LineString([q(-SK_X / 2), q(SK_X / 2)]).buffer(K.SKEWER_D / 2, cap_style="flat"), "빗장 꼬치": circ(K.SKEWER_D / 2, q(KEY_Y))}


def base_front():
    return [body_plan(), at_o(blocks_plan()), at_o(circ(POST_R))]


def _inside(f, w, d=0):
    arms, pins = arms_front(w, d)
    f.path(body_plan(), *COL["받침판"], 1.0)
    f.path(room_plan(), "#fff4e4", COL["받침판"][1], 0.7)
    f.path(at_o(blocks_plan()), *COL["받침판"], 0.7)
    for g in arms:
        f.path(g, *COL["팔"], 1.0)
    f.path(put(wheel_plan(), w, O), *COL["홈 바퀴"], 1.0, 0.72)
    f.path(at_o(circ(POST_R)), *COL["받침판"], 0.9)
    q = fronts(w)
    f.path(q["작은 기어"], *COL["작은 기어"], 1.0)
    for g in (*mark_wheel(w), q["표시"]):
        f.path(g, "#1e293b", "none", 0)
    for g in pins:
        f.path(g, "#ef4444", "#7f1d1d", 1.0)
    return q


def _cover(f, op=0.85):
    f.path(cover_plan(), *COL["앞판"], 0.8, op)
    for d in TICKS:
        f.path(at_o(tick(d)), "#1e293b", "none", 0)
    f.path(circ(BOSS_R, P).difference(circ(JR + CLR, P)), "#c3cfdc", COL["앞판"][1], 0.9)
    f.path(affinity.translate(stop_plan(), *P), "#a78bfa", "#5b21b6", 1.0)


def _lever(f, q, op=0.65):
    f.path(q["손잡이 팔"], *COL["손잡이 팔"], 1.1, op)
    for k in ("통", "손잡이"):
        f.path(q[k], "#4ade80", COL["손잡이 팔"][1], 1.1)
    f.path(q["굴대"], *COL["작은 기어"], 0.9)
    f.path(circ(BORE, P), "#fff8ec", COL["작은 기어"][1], 0.0)
    f.path(q["빗장 꼬치"], *SKC, 0.9)


def draw_assembly():
    f = K.Fig(1240, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 손잡이를 가운데쯤 돌려 놓은 때예요. 파란 이름 = 꼬치 구멍. 작은 두 그림은 앞판을 벗겨 본 속이에요.", "s", "start", px=True)
    f.at(420, 625, 2.85)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    w = -W_ALL / 2
    q = _inside(f, w)
    _cover(f)
    _lever(f, q)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    s = float(pin_at(w))
    for (px_, py_), tx, ty, s_ in ((pol(RH, float(knob_ang(w)), P), 98, 170, "손잡이"), (pol(26, float(knob_ang(w)), P), 98, 156, "손잡이 팔"), (pol(21.3, STOP_A, P), -121, 170, "멈춤 기둥"), (pol(s, 120.0, O), -121, 156, "팔의 핀"),
                                   (pol(rim_of(s) - 2.5, 150.0, O), -121, 132, "테 조각"), (pol(52, 200.0, O), -121, 60, "홈 바퀴"), (pol(18.6, -98.0, P), 98, 100, "작은 기어"), ((89, 128), 98, 142, "앞판"), ((O[0] - 65.0, O[1] + SLOT_W / 2 + 5), -121, 108, "지름 눈금")):
        f.label(px_, py_, tx, ty, s_, "start" if tx > 0 else "end")
    f.arc_arrow(P[0], P[1], 52, 20, 80)
    f.text(940, 76, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(945, 625, 2.85)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 66, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(w)
    for k in ("받침판", "팔 1", "팔 2", "팔 3", "팔 5", "팔 6", "홈 바퀴", "작은 기어", *(f"꼬치 {h}" for h in H_PEG), "앞판", "손잡이 팔", "가로 꼬치", "빗장 꼬치"):
        f.path(side_proj(d[k]), *COL.get(k.split(" ")[0] if k.startswith("팔") else k, SKC), 0.9, 0.35 if k in ("앞판", "받침판") else 0.85)
    ky = pol(RH, float(knob_ang(w)), P)[1]
    for px_, py_, tx, ty, s_ in ((52, ky, 72, ky + 14, "손잡이"), (37, P[1] + 14, 72, P[1] - 4, "손잡이 팔"), (21, 60, 50, 60, "앞판"), (13.6, 45, 50, 45, "홈 바퀴"), (7, 30, 50, 30, "팔과 테 조각"), (2, 18, 50, 16, "받침판"), (13.6, P[1] - 14, 50, 78, "작은 기어")):
        f.label(px_, py_, tx, ty, s_, "start")
    for cx, w_, d_, t_ in ((150, 0.0, -1, f"가장 작을 때 {D0_TXT} mm"), (410, -W_ALL, 1, f"가장 클 때 {D1_TXT} mm")):
        f.at(cx + O[0] * -1.2 + 5, 830 + O[1] * 1.2, 1.2)
        _inside(f, w_, d_)
        f.text(cx + 8, 712, t_, "t", "middle", px=True)
    dia_graph(f, 640, 735, 540, 180, [(0.0, 2 * RIM0)] + [(float(knob_ang(w_)) + LASH / 2 - TH0, 2 * float(rim_of(pin_at(w_, 1)))) for w_ in np.linspace(-math.log((RC0 + 2 * DR) / RC0) / LEAD / DEG, -W_ALL, 30)])
    K.notes(f, 985, ["● 손잡이를 돌리면 헛도는 만큼 지난 다음부터 지름이 커져요. 지름이 클수록 같은 각을 돌려도 조금 더 빨리 커져요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def dia_graph(f, x0, y0, w, h, pts):
    """손잡이 회전각(도) 대 풀리 지름(mm) 그래프를 f에 SVG로 그린다."""
    # px 좌표 변환: 각도 0~300도, 지름 120~150mm를 그래프 박스에 선형 매핑
    X = lambda d: x0 + w * d / 300.0
    Y = lambda m: y0 + h * (1 - (m - 120) / 30.0)
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#cbd5e1"/>')
    for d in range(0, 301, 30):
        f.raw(f'<line x1="{X(d):.1f}" y1="{y0}" x2="{X(d):.1f}" y2="{y0 + h}" stroke="#cbd5e1"/>')
        if d % 60 == 0:
            f.text(X(d), y0 + h + 14, str(d), 's', 'middle', px=True)
    for m in range(120, 151, 5):
        f.raw(f'<line x1="{x0}" y1="{Y(m):.1f}" x2="{x0 + w}" y2="{Y(m):.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 6, Y(m) + 4, str(m), 's', 'end', px=True)
    P = ' '.join(f'{X(d):.1f},{Y(m):.1f}' for d, m in pts)
    f.raw(f'<polyline points="{P}" fill="none" stroke="#b91c1c" stroke-width="2.4"/>')
    f.text(x0 + w / 2, y0 + h + 34, '손잡이가 시계 반대쪽으로 돈 각(도)', 's', 'middle', px=True)
    f.text(x0, y0 - 8, '풀리의 지름(mm)', 's', 'start', px=True)


def draw_parts():
    g = K.Fig(1240, 1130)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def one(m, cx, cy, title, lines=(), S_=2.0):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S_)
        g.text(cx, cy - hh * S_ - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 0.7, b[5] - 0.1, 1.7):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.6, 0.8)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + (hh + 4) * S_ + 34 + 15 * i, tx, "s", "middle", px=True)

    one(base_make(), 220, 245, "받침판", (f"바닥 {Z_BASE:g}(테 조각 밑은 {Z_LOW:g}), 벽 높이 {Z_TOP:g}, 기둥 지름 {2 * POST_R:g}", f"골 폭 {2 * CH:.1f}. 꼬치 구멍 {len(H_PEG)}개"))
    one(cover_make(), 640, 245, "앞판(뒷면이 바닥)", (f"판 두께 {C1 - Z_TOP:g}, 전체 높이 {STOP1 - Z_TOP:g}, 창의 폭 {SLOT_W:g}", f"곧은 홈 폭 {2 * (PIN_R + GAP):.1f}, 앞의 틈 {2 * SLIT:g}, 큰 구멍 지름 {2 * (JR + CLR):.1f}"))
    one(lever_make(), 1040, 160, "손잡이 팔", (f"축에서 손잡이까지 {RH:g}, 손잡이 지름 {2 * KNOB_R:g}", f"전체 높이 {KNOB_TOP - ARM0:.1f}"), 2.2)
    one(pinion_make(), 1040, 400, "작은 기어", (f"이 {NP}개, 모듈(이의 크기) {MOD:g}, 굴대 지름 {2 * JR:.1f}", f"앞쪽 팔각은 마주 보는 변 사이 {OCTW:g}, 한 면만 {KEY_CUT:g} 더 깎음", f"전체 높이 {HUB - G0:.1f}"), 2.6)
    one(wheel_make(), 300, 760, "홈 바퀴", (f"이 {NW}개, 모듈 {MOD:g}, 두께 {W1 - W0:g}, 홈 폭 {2 * (PIN_R + GAP):.1f}, 가운데 구멍 지름 {2 * (POST_R + CLR):.1f}",), 2.6)
    one(arm_make(), 720, 730, f"풀리 팔({PARTS[1]['count']}개)", (f"막대 폭 {ARM_W:g}, 두께 {A1 - A0:g}(테 조각은 {A1 - A0 - REL:g})", f"핀 지름 {2 * PIN_R:g}, 전체 높이 {PIN1 - A0:g}"), 3.4)
    g.at(960, 830, 3.4)
    g.path(affinity.translate(K.D.man_project(arm_local().translate((0.0, 0.0, -A0)).rotate((-90.0, 0.0, 0.0))), -5.0, 0.0), *COL["팔"], 1.0)
    g.text(1085, 740, "풀리 팔을 옆에서 본 모습", "t", "middle", px=True)
    K.notes(g, 1080, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 안 써요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, base = GUIDE["steps"], base_front()
    arms, pins = arms_front(ASM_W)
    q = fronts(ASM_W)
    wheel = [put(wheel_plan(), ASM_W, O), *mark_wheel(ASM_W)]
    pin = [q["작은 기어"], circ(JR, P), q["표시"]]
    cov = [cover_plan(), affinity.translate(stop_plan(), *P), circ(BOSS_R, P).difference(circ(JR + CLR, P))]
    lev = [q["손잡이 팔"], q["통"], q["손잡이"]]
    pegs, b = list(H_PEG), float(knob_ang(ASM_W)) * DEG
    ox, oy = -math.sin(b), math.cos(b)
    layers = [("받침판", Z_TOP, "old"), ("앞판", C1 - Z_TOP, "new")]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=arms + pins, old=base),
        dict(cap=T[2], new=wheel, old=base + arms + pins),
        dict(cap=T[3], new=pin, old=base + arms + wheel + pins),
        dict(cap=T[4], new=cov, old=base + pins + [circ(JR, P)], sk=pegs),
        dict(cap=T[5], old=base + cov, sk=pegs, stack=[("뒤판", K.BOARD_T, "board")] + layers, stack_title="고정 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[6], new=lev + [q["가로 꼬치"], q["빗장 꼬치"]], old=base + cov, sk_old=pegs, arrows=[(P[0] + 50 * ox, P[1] + 50 * oy, P[0] + 23 * ox, P[1] + 23 * oy)]),
        dict(cap=T[7], old=base + arms + pins + cov + lev, sk_old=pegs, spin=[(P[0], P[1], 54, -100, 160)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 16), per_row=3, pw=350,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.", "2번부터 5번까지는 책상에 눕혀서 해요. 어디에 올지 알기 쉽게 뒤판 그림 위에 그렸어요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(ASM_W)
    pr = lambda f_, m: dict(kind="print", file=f"224-{f_}.stl", solid=m)                   # noqa: E731
    sk = lambda L_, at, m: dict(kind="skewer", len=L_, at=at, solid=m)                     # noqa: E731
    return dict(turn=0, view=dict(az=-26, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [pr("arm", mv[a]) for a in ARMS]),
        dict(text=T[2], add=[pr("wheel", mv["홈 바퀴"])]),
        dict(text=T[3], add=[pr("pinion", mv["작은 기어"])]),
        dict(text=T[4], add=[pr("cover", st["앞판"])] + [sk(SK_PEG, h, st[f"꼬치 {h}"]) for h in H_PEG]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[pr("lever", mv["손잡이 팔"]), sk(SK_X, "굴대", mv["가로 꼬치"]), sk(SK_K, "손잡이 팔", mv["빗장 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    data = pickle.dumps({k: globals()[k]() for k in sys.argv[2:]})
    sys.stdout.buffer.write(data)
    sys.stdout.flush()
