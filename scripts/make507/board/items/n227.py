# 227 체인과 체인 풀리 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m227.ts, 키트 src/mm507/kit/k227.ts(K227·chainJoints227), 설계표 docs/mm507-sheets/227.md.
# 원문: Represents a chain and chain pulley. The links being in different planes, spaces are left between them for the teeth of the pulley to enter.
#   체인과 체인 풀리. 고리들이 서로 다른 평면에 있어서 그 사이에 풀리의 이가 들어갈 틈이 생긴다.
#
# 원본과 같은 것(1 단위 = 83.3 mm): 이 여섯인 별 바퀴, 마디가 도는 원 0.48, 판 고리의 마디 사이 0.2208 과 겉판 고리 0.2759(둘을 더해 이 하나 = 60도), 두 가닥이 곧게 내려감, 양 끝의 짐 추와 반대쪽 추, 바퀴는 +-60도 왕복, 짐이 오르내리는 거리 0.99.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 고리 열일곱을 열하나로(판 고리 다섯, 핀 고리 넷, 끝의 두 고리는 추와 한 몸), 겉판은 뒤쪽 한 장만, 둥근 끝을 크게, 이끝을 낮춤, 상자(받침판)와 창 뚫린 앞판, 손잡이 팔과 멈춤 기둥.
# 체인이 안 벗겨지는 까닭: 핀 고리와 추는 받침판의 골 속에서만 움직임(바퀴 둘레에서는 바깥 테가 2.8 mm 밖에 있음). 무게로 당겨 주지 않아도 이가 밀고 골이 이끎.
# 228 과 다른 점: 228 은 폭 넓은 드럼에 쐐기 이 열둘, 사다리꼴 체인의 가로대가 쐐기 사이에 끼는 방식(한 마디 30도). 여기는 판 고리가 별의 골에 눕고 이가 고리 사이로 들어감.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). O = 별 바퀴의 축. 고리와 방의 윤곽은 O 가 원점.
# 각: th = 별 바퀴가 돈 각(도, 반시계 +, 0 이면 판 고리 하나가 맨 위 골에 눕고 손잡이는 아래). 시계로 돌면(th 가 줆) 왼쪽 짐이 올라감.
# 앞뒤(z) 쌓기: 받침판 바닥 0~3.2(골의 벽과 바깥 테 8.4, 둘레 벽 16.2, 멈춤 기둥 15.8) · 핀 고리 3.5~8.5(핀 15.3 까지), 추 3.5~7.7 · 판 고리 8.8~15.8 · 별 바퀴 10.3~15 · 앞판 16.2~28.7(가운데 통 36.9) · 손잡이 팔 37.05~44.5(통 52.7) · 손잡이 끝 59.9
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

NO = 227
NAME = "체인과 체인 풀리"
MODEL = "m227"
DEG = math.pi / 180

# ═════════════════ 원본 값(k227.ts) ═════════════════
M_RJ, M_AL, M_BE, M_TIP = 0.48, 0.46426, 0.58294, 0.62      # 마디 원 반지름, 바퀴 위에서 판 고리·겉판 고리가 차지하는 각(라디안), 이끝
M_LIFT = 1.5952 - 0.6018                          # 짐이 오르내리는 거리(설계표 동작 4)
RJ = 40.0                                         # 마디가 도는 원의 반지름
SC = RJ / M_RJ                                    # mm / 단위 83.3(3D 모델은 50)
PA, PB = 2 * RJ * math.sin(M_AL / 2), 2 * RJ * math.sin(M_BE / 2)      # 마디 사이: 판 고리 18.40, 핀 고리 22.99
AMP = 60.0                                        # 바퀴가 도는 각(한쪽)
I0, I1 = -4, 5                                    # 마디 번호(-4 는 짐 추의 핀, 5 는 반대쪽 추의 핀)

# ═════════════════ 치수 ═════════════════
CLR = 0.2                                         # 도는 자리의 틈(한쪽)
PIN_R, PIN_C = 3.2, 0.8                           # 핀 고리의 핀, 판 고리 구멍과의 틈(한쪽). 두 윤곽이 0.3 mm 씩 통통해도 들어감
RE = 6.2                                          # 고리의 둥근 끝(바퀴 위에서 이웃 고리와 안 닿고 구멍 둘레 살이 2 mm 넘는 크기)
HOLE_L = PA - 2 * PIN_C + 0.2                     # 판 고리의 두 구멍 사이: 핀이 바깥쪽 벽에 붙어 당겨질 때 마디 사이가 원본의 값이 되게(더 길면 이가 판 고리를 바깥으로 쐐기처럼 밀어 뻑뻑해짐)
GAP = 2.4                                         # 판 고리와 별의 이·골 사이(한쪽)
TIP = 49.6                                        # 별의 이끝(원본의 0.62 면 51.7: 끝이 너무 뾰족해져 낮추고 둥글림)
RG = RJ + RE + 2.8                                # 바퀴 둘레의 바깥 테(핀 고리가 밖으로 못 나가게. 좁으면 비스듬히 선 고리가 테와 이 사이에서 쐐기가 되어 뻑뻑해짐)
W_L, H_L, W_R, H_R, DROP = 14.4, 15.0, 12.4, 8.0, 6.0      # 짐 추와 반대쪽 추의 폭·높이, 핀에서 추 몸 위까지
TAIL = 1.8                                        # 추의 둥근 끝을 핀 위로 더 늘린 양(앞으로 덜 기울게)
XI, XO, XIF, XOF = 31.0, 49.0, 30.4, 49.6         # 가닥이 지나는 골의 안쪽·바깥쪽 벽(핀 고리와 추), 앞쪽 방의 벽(판 고리)
YB = -99.6                                       # 골의 바닥
R_FRONT = 51.2                                    # 별이 도는 방
WALL_T = 3.2
O = (0.0, 112.5)
RH, KNOB_R, KLOBE = 42.0, 6.6, 7.4                # 축에서 손잡이까지, 손잡이, 그 둘레 귀(팔의 반폭)
HUB_R = 18.0
LEV0 = -90.0                                      # th = 0 일 때 손잡이가 놓인 쪽
JR, OCTW, HEX_GAP = 7.75, 14.3, 0.12              # 별 바퀴의 굴대, 앞쪽 팔각
KEY_CUT = 0.45                                    # 팔각의 한 면을 더 깎은 양(한 방향으로만 끼워지게)
BOSS_R, PAD_R = 14.5, 13.0                        # 앞판 가운데 통, 별 바퀴 앞면의 낮은 턱
POST = (16.9, 24.9, 22.0)                         # 멈춤 기둥의 안팎 반지름, 반각(도). 맨 위쪽에 섬
SLOT = (15.8, 26.0)                               # 별 바퀴에서 멈춤 기둥이 지나는 굽은 구멍
RP_ = 6.5                                         # 꼬치 기둥의 반지름
WALL, SKIN = 1.6, 1.2                             # 벽 4겹, 위아래 면: 속 채움은 힘을 받는다고 치지 않음
BORE = OCTW / 2 - 2 * WALL                        # 굴대 속 구멍
WIN0, SLOT_W, RIB, TIE, TIE_L = 16.9, 6.6, 2.4, 4.4, 30.0     # 첫 창이 시작되는 반지름(그 안쪽은 어차피 손잡이 팔의 통 뒤), 보는 창의 폭(눌린 가는 손가락 7.5 mm 도 못 들어감), 창 사이의 살, 가로 살의 폭과 간격
H_PEG = ("G15", "O15", "F14", "P14", "E8", "Q8", "E5", "Q5", "E2", "Q2", "I1", "M1")      # 앞판·받침판·뒤판을 함께 지나는 꼬치

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_STEP = 3.2, 8.4                         # 바닥, 골의 벽·바깥 테의 앞면
L0, L1, PIN1, LW = 3.5, 8.5, 15.3, 7.7            # 핀 고리의 뒷면, 앞면, 핀 끝, 추 몸의 앞면(기울어도 별에 안 닿게 얇음)
Z_SIDE, IN_SIDE = 6.5, 1.0                        # 핀 고리와 추의 옆면은 이 높이부터 앞쪽만 골의 벽에 닿음(그 아래는 안으로 IN_SIDE 만큼 비스듬히 물러남)
Z_BAND, PIN_N = 11.4, 2.5                         # 핀은 이 높이까지만 굵고 그 앞은 반지름 PIN_N: 판 고리가 핀의 뿌리 쪽을 당김. 둘 다 고리가 앞뒤로 덜 기울게 하려는 것
F0, F1 = 8.8, 15.8                                # 판 고리
W0, W1 = 10.3, 15.0                               # 별 바퀴
Z_POST = 15.8
Z_TOP = 16.2                                      # 받침판 벽의 앞면 = 앞판의 뒷면
AX = 0.15                                         # 굴대가 앞뒤로 노는 양(한쪽)
C1 = 28.7                                         # 앞판의 앞면
BORE1 = 36.9                                      # 앞판 가운데 통의 앞면
ARM0 = BORE1 + AX
ARM1, HUB, KNOB_TOP = 44.5, 52.7, 59.9
SK_BACK = -8.0
SK_PEG, SK_X, SK_K = 40, 20, 15
TIP_Z = 60.0

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
FAT = ((0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3), (0.2, -0.2), (-0.2, 0.2))      # 뽑기 오차: (모든 윤곽이 한쪽으로 통통한 양, 별 바퀴의 축이 골에서 위로 어긋난 양)
TOL_V = 0.01
Z_HAND = KNOB_TOP - FING_L / 2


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


# ═════════════════ 움직임(원본의 굳은 사슬 그대로) ═════════════════
def joints(th, n0=I0, n1=I1):
    """별 바퀴 각 th(도)에서 마디 n0~n1 의 자리(O 가 원점). k227.ts 의 chainJoints227 과 같은 식"""
    step = lambda i: M_AL if i % 2 == 0 else M_BE                                          # noqa: E731
    chord = lambda i: PA if i % 2 == 0 else PB                                             # noqa: E731
    cum = {0: 0.0}
    for i in range(0, n1):
        cum[i + 1] = cum[i] + step(i)
    for i in range(0, n0, -1):
        cum[i - 1] = cum[i] - step(i - 1)
    ang = {i: math.pi / 2 + M_AL / 2 + th * DEG - cum[i] for i in range(n0, n1 + 1)}
    J = {i: (RJ * math.cos(a), RJ * math.sin(a)) for i, a in ang.items() if 0 <= a <= math.pi}
    lo, hi = min(J), max(J)
    for i in range(lo - 1, n0 - 1, -1):
        J[i] = (-RJ, J[i + 1][1] - math.sqrt(max(0.0, chord(i) ** 2 - (J[i + 1][0] + RJ) ** 2)))
    for i in range(hi + 1, n1 + 1):
        J[i] = (RJ, J[i - 1][1] - math.sqrt(max(0.0, chord(i - 1) ** 2 - (RJ - J[i - 1][0]) ** 2)))
    return J


IDS = tuple(range(-5, 6))                         # 고리 번호: 짝수 = 판 고리, 홀수 = 핀 고리, -5 짐 추, 5 반대쪽 추
LINK = {i: ("짐 추" if i == -5 else "반대쪽 추" if i == 5 else f"판 고리 {i // 2 + 3}" if i % 2 == 0 else f"핀 고리 {(i + 3) // 2 + 1}") for i in IDS}


def poses(th):
    """고리마다 (x, y, 돌린 각(라디안)): 식대로 놓은 자리. 추는 핀이 원점이고 몸이 아래"""
    J, out = joints(th), {-5: None}
    for i in IDS:
        if abs(i) == 5:
            out[i] = (*J[I0 if i < 0 else I1], 0.0)
        else:
            (a, b), (c, d) = J[i], J[i + 1]
            out[i] = ((a + c) / 2, (b + d) / 2, math.atan2(d - b, c - a))
    return out


# ═════════════════ 앞모습 윤곽(O 가 원점) ═════════════════
def stad(L, r, n=48):
    return LineString([(-L / 2, 0.0), (L / 2, 0.0)]).buffer(r, n)


@lru_cache(None)
def star_plan():
    """별 바퀴: 판 고리(GAP 만큼 부푼 것)가 원본의 움직임대로 골에 들어왔다 나가며 쓸고 간 자리를 둥근 판에서 뺀 것. 왼쪽 오른쪽이 같고 60도마다 같음"""
    cut = []
    for th in np.arange(-60.0, 60.01, 0.5):
        J = joints(th, -8, 9)
        for i in range(-6, 7, 2):
            (a, b), (c, d) = J[i], J[i + 1]
            if min(math.hypot(a, b), math.hypot(c, d)) < TIP + 20:
                g = put(stad(HOLE_L, RE + GAP, 24), math.degrees(math.atan2(d - b, c - a)), ((a + c) / 2, (b + d) / 2))
                cut.append(affinity.rotate(g, -th, origin=(0, 0)).simplify(0.004))
    one = unary_union(cut)
    one = unary_union([affinity.rotate(one, 60.0 * k, origin=(0, 0)) for k in range(6)])
    one = one.union(affinity.scale(one, -1, 1, origin=(0, 0)))
    w = circ(TIP, n=192).difference(one)
    return max(getattr(w, "geoms", [w]), key=lambda q: q.area).buffer(-1.1, 16).buffer(1.1, 16).simplify(0.004)


def wedge(r0, r1, a0, a1):
    """안팎 반지름과 두 각(도) 사이의 고리 조각(두 끝은 가운데를 보는 곧은 줄)"""
    a = np.linspace(a0, a1, max(4, int(abs(a1 - a0)) + 1))
    return Polygon([pol(r1, x) for x in a] + [pol(r0, x) for x in a[::-1]])


def post_plan():
    return wedge(POST[0], POST[1], 90.0 - POST[2], 90.0 + POST[2]).buffer(-2.0, 16).buffer(2.0, 16)


def slot_plan(e=0.0):
    """별 바퀴의 굽은 구멍: 두 끝이 +-60도에서 멈춤 기둥의 옆면에 붙음"""
    return wedge(SLOT[0], SLOT[1], 90.0 - POST[2] - AMP, 90.0 + POST[2] + AMP).buffer(-1.8, 16).buffer(1.8 - e, 16)


def wheel_plan():
    return star_plan().difference(slot_plan())


@lru_cache(None)
def room_back():
    """핀 고리와 추가 움직이는 골"""
    a = 32.0
    g = unary_union([circ(RG, n=192).intersection(box(-99.0, 0.0, 99.0, 99.0)), Polygon([(-XO, YB), (XO, YB), (XO, 13.0), pol(RG, a), pol(RG, 180.0 - a), (-XO, 13.0)])])
    return g.difference(island()).buffer(-0.6, 8).buffer(0.6, 8)


@lru_cache(None)
def island():
    """골 안쪽의 섬(별 바퀴 뒤, 두 가닥 사이)"""
    return unary_union([circ(28.0), Polygon([(-XI, YB - 9), (XI, YB - 9), (XI, -42.0), (28.3, 2.0), (-28.3, 2.0), (-XI, -42.0)])]).buffer(-3.0, 24).buffer(3.0, 24)


@lru_cache(None)
def room_front():
    """별 바퀴와 판 고리가 움직이는 방"""
    g = unary_union([circ(R_FRONT, n=192), box(-XOF, YB, XOF, 0.0)])
    return g.difference(box(-XIF, YB - 9.0, XIF, -R_FRONT - 1.0)).union(room_back())


def at_o(g):
    return affinity.translate(g, *O)


@lru_cache(None)
def body_plan():
    """받침판과 앞판의 바깥 윤곽(조립 좌표)"""
    w = room_front().union(box(-XIF - 1, YB, XIF + 1, -20.0)).buffer(WALL_T, 32)
    g = unary_union([at_o(w)] + [circ(RP_, K.hole(h)) for h in H_PEG])
    return g.buffer(6.0, 48).buffer(-6.0, 48).simplify(0.005)


def pegs_plan(r):
    return unary_union([circ(r, K.hole(h), 48) for h in H_PEG])


@lru_cache(None)
def pockets():
    """받침판에서 방이 아닌 데의 속을 비운 자리(앞판이 덮음)"""
    g = body_plan().buffer(-WALL_T).difference(at_o(room_front().union(room_back()).union(circ(R_FRONT + 1.0))).buffer(WALL_T)).difference(pegs_plan(RP_))
    return [q for q in getattr(g.buffer(-3.0, 16).buffer(3.0, 16), "geoms", [g]) if q.area > 60.0]


@lru_cache(None)
def windows():
    """앞판의 보는 창(조립 좌표): 축을 도는 둥근 줄"""
    keep = at_o(room_front().buffer(-1.0)).difference(pegs_plan(K.FIT_D / 2 + 2.6))
    r0 = WIN0 + SLOT_W / 2
    return arc_windows(O, [r0 + i * (SLOT_W + RIB) for i in range(11)], keep)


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
    """앞판 앞모습(조립 좌표, 창까지 뚫린 것)"""
    return body_plan().difference(unary_union(windows())).difference(circ(JR + CLR, O))


@lru_cache(None)
def lever_plan():
    """손잡이 팔(손잡이가 +x)"""
    return circ(HUB_R).union(LineString([(0.0, 0.0), (RH, 0.0)]).buffer(KLOBE, 48)).simplify(0.003)


def weight_plan(i, e=0.0):
    """추(핀이 원점): (둥근 끝, 몸)"""
    w, h = (W_L, H_L) if i < 0 else (W_R, H_R)
    lobe = LineString([(0.0, TAIL), (0.0, -DROP - 3.0)]).buffer(RE, 48).intersection(box(-50.0, -DROP - 1.0, 50.0, 50.0))
    return lobe.buffer(e, 8), box(-w / 2, -DROP - h, w / 2, -DROP).buffer(-1.5, 16).buffer(1.5 + e, 16)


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
    b = body_plan()
    m = K.prism(b, 0.0, Z_BASE) + K.prism(b.difference(at_o(room_back())), Z_BASE - 0.01, Z_STEP) + K.prism(b.difference(at_o(room_front())), Z_STEP - 0.01, Z_TOP)
    m = m + K.prism(at_o(post_plan()), Z_STEP - 0.01, Z_POST)
    m = m - K.prism(at_o(post_core()), Z_BASE + 1.2, Z_TOP + 1)
    for q in pockets():
        m = m - K.prism(q, Z_BASE, Z_TOP + 1)
    return tidy(m - K.prism(pegs_plan(K.FIT_D / 2), -1.0, Z_TOP + 1))


def post_core():
    """멈춤 기둥 속의 좁은 구멍: 둘레에 벽이 생겨 기둥이 꽉 참"""
    r = sum(POST[:2]) / 2
    return LineString([pol(r, a) for a in np.linspace(90.0 - 11.0, 90.0 + 11.0, 9)]).buffer(1.2, 12)


@lru_cache(None)
def plate_local(e=0.0):
    """판 고리(두 구멍이 x 축 위, 가운데가 원점). 모서리를 조금 깎음"""
    h = unary_union([circ(PIN_R + PIN_C - e, (s * HOLE_L / 2, 0.0), 64) for s in (1, -1)])
    return tidy(slabby(stad(HOLE_L, RE + e), F0, F1) - K.prism(h, F0 - 1, F1 + 1))


def slabby(g, z0, z1, c=0.4):
    """위아래 모서리를 c 만큼 비스듬히 깎은 판(볼록한 윤곽)"""
    return mf.Manifold.batch_hull([K.prism(g.buffer(-c, 16), z0, z1), K.prism(g, z0 + c, z1 - c)])


def pin_solid(x, e=0.0):
    a, b = PIN_R + e, PIN_N + e
    return _cyl(a, L1 - 0.01, Z_BAND, x) + _cone(a, b, Z_BAND - 0.001, Z_BAND + a - b, x) + _cyl(b, Z_BAND, PIN1 - 0.6, x) + _cone(b, b - 0.6, PIN1 - 0.601, PIN1, x)


def skirt(g, z1, c=0.4):
    """핀 고리와 추의 판(볼록한 윤곽): 뒤쪽은 비스듬히 안으로 물러나고 앞쪽 모서리도 조금 깎음"""
    return mf.Manifold.batch_hull([K.prism(g.buffer(-IN_SIDE, 16), L0, L0 + 0.02), K.prism(g, Z_SIDE, z1 - c), K.prism(g.buffer(-c, 16), z1 - 0.02, z1)])


@lru_cache(None)
def loop_local(e=0.0):
    """핀 고리(두 핀이 x 축 위, 가운데가 원점)"""
    return tidy(skirt(stad(PB, RE + e), L1) + pin_solid(PB / 2, e) + pin_solid(-PB / 2, e))


@lru_cache(None)
def weight_local(i, e=0.0):
    """추(핀이 원점, 몸이 아래)"""
    a, b = weight_plan(i, e)
    return tidy(skirt(a, L1) + skirt(b, LW) + pin_solid(0.0, e))


@lru_cache(None)
def wheel_local(e=0.0):
    """별 바퀴 + 굴대(th = 0). 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑음"""
    m = K.prism(star_plan().buffer(e, 8).difference(slot_plan(e)), W0, W1) + _cyl(PAD_R, W1 - 0.01, Z_TOP - AX) + _cyl(JR, Z_TOP - AX - 0.01, ARM0 - 0.05)
    m = m - K.prism(MARK, W1 - 0.6, W1 + 1.0)
    s = K.prism(key_plan(), ARM0 - 0.06, HUB)
    q = cross_hole(False) + _cyl(BORE, W0 - 1.0, CROSS_Z - K.FIT_D / 2 - 5.0) + _cone(BORE, 0.05, CROSS_Z - K.FIT_D / 2 - 5.001, CROSS_Z - K.FIT_D / 2 - 5.001 + BORE - 0.05)
    return tidy(m + s.rotate((0.0, 0.0, LEV0)) - q.rotate((0.0, 0.0, LEV0)))


MARK = box(-0.6, 28.2, 0.6, 33.0)                 # 별 바퀴의 맞춤 표시(맨 위 골의 가운데, 가장자리까지 트인 홈)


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
    """앞판(조립 좌표): 창 뚫린 판 + 앞으로 나온 통. 뒷면을 바닥에 놓고 뽑음"""
    m = K.prism(body_plan().difference(unary_union(windows())), Z_TOP, C1) + _cyl(BOSS_R, C1 - 0.01, BORE1, *O)
    return tidy(m - _cyl(JR + CLR, 0.0, BORE1 + 1, *O) - K.prism(pegs_plan(K.FIT_D / 2), 0.0, C1 + 1))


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


def link_local(i, e=0.0):
    return weight_local(i, e) if abs(i) == 5 else plate_local(e) if i % 2 == 0 else loop_local(e)


def link_solids(ps, e=0.0):
    """고리 열하나를 ps(번호 → (x, y, 각)) 자리에"""
    return {LINK[i]: link_local(i, e).rotate((0.0, 0.0, math.degrees(a))).translate((O[0] + x, O[1] + y, 0.0)) for i, (x, y, a) in ps.items()}


def turn_solids(th, e=0.0):
    """별 바퀴와 함께 도는 것"""
    at_ = lambda m, a: m.rotate((0.0, 0.0, a)).translate((*O, 0.0))                        # noqa: E731
    return {"별 바퀴": at_(wheel_local(e), th), "손잡이 팔": at_(lever_local(), th + LEV0), "가로 꼬치": at_(cross_skewer(), th + LEV0), "빗장 꼬치": at_(key_skewer(), th + LEV0)}


def movers(th):
    return {**link_solids(poses(th)), **turn_solids(th)}


def all_solids(th):
    return {**movers(th), **statics()}


CHAIN = tuple(LINK[i] for i in IDS)


# ═════════════════ 시간 흉내: 실제 윤곽이 서로 닿으며 움직임(고리 열하나와 별 바퀴) ═════════════════
STIFF_N = 60.0                                    # 닿은 자리가 1 mm 눌리는 데 드는 힘(N). 힘 2 N 에 0.03 mm
SPEED = 1.6                                       # 천천히 돌릴 때(라디안/초)
SWEEP = 62.5                                      # 돌려 보는 각(한쪽, 도): 홀쭉하게 뽑히면 멈춤이 조금 늦음
G_ACC = 9810.0


# 3차원 몫: 골의 벽은 핀 고리의 옆면(Z_SIDE~Z_STEP)을, 이웃 판 고리는 그보다 앞쪽의 핀(F0~Z_BAND)을, 별의 이는 판 고리의 W0~W1 을 밂. 높이가 달라 고리가 앞뒤로 기울려 하고,
# 골 바닥과 앞판이 고리의 두 옆 모서리(폭 2 RE 에서 깎은 데를 뺌)를 짝으로 받침. 두 자리에 마찰이 더 생기므로 그 접촉의 마찰을 이만큼 곱해서 셈
# (처음 닿을 때의 한가운데 높이로 셈. 기울면 닿는 자리가 서로 가까운 모서리로 옮겨 가서 이보다 작아짐)
Z_PULL, Z_GUIDE = (F0 + Z_BAND) / 2, (Z_SIDE + min(Z_STEP, LW - 0.4)) / 2
TIP_G, TIP_W = 1 + 2 * (Z_PULL - Z_GUIDE) / (2 * RE - IN_SIDE - 0.4), 1 + 2 * ((W0 + W1) / 2 - Z_PULL) / (2 * RE - 0.8)


def sdf_grid(poly, x0, y0, x1, y1, h):
    """부호 거리(안쪽이 +)를 격자에 미리 셈해 둠"""
    X, Y = np.meshgrid(np.arange(x0, x1 + h / 2, h), np.arange(y0, y1 + h / 2, h))
    edge = poly.boundary
    shapely.prepare(poly), shapely.prepare(edge)
    d = shapely.distance(shapely.points(X, Y), edge)
    return np.where(shapely.contains_xy(poly, X, Y), d, -d), x0, y0, h


def sdf_look(g, x, y):
    """격자에서 (부호 거리, 커지는 쪽의 단위 벡터)"""
    s, x0, y0, h = g
    u, v = (x - x0) / h, (y - y0) / h
    i, j = np.clip(u.astype(int), 0, s.shape[1] - 2), np.clip(v.astype(int), 0, s.shape[0] - 2)
    a, b = u - i, v - j
    p, q, r, t = s[j, i], s[j, i + 1], s[j + 1, i], s[j + 1, i + 1]
    gx, gy = ((q - p) * (1 - b) + (t - r) * b) / h, ((r - p) * (1 - a) + (t - q) * a) / h
    n = np.hypot(gx, gy) + 1e-9
    return (p * (1 - a) + q * a) * (1 - b) + (r * (1 - a) + t * a) * b, gx / n, gy / n


@lru_cache(None)
def sdfs():
    """(별 바퀴(바깥이 +), 골, 앞쪽 방)"""
    a, b, c = sdf_grid(star_plan(), -58.0, -58.0, 58.0, 58.0, 0.1), sdf_grid(room_back(), -60.0, YB - 4, 60.0, 58.0, 0.1), sdf_grid(room_front(), -60.0, YB - 4, 60.0, 58.0, 0.1)
    return (-a[0], *a[1:]), b, c


@lru_cache(None)
def masses():
    """고리마다 (무게 g, 무게중심 둘레 관성 g·mm², 원점에서 무게중심까지 y). 꽉 찬 무게(1.24)로 셈. 그리고 바퀴와 손잡이 팔의 (무게, 무게중심이 축에서 벗어난 거리, 축 둘레 관성)"""
    one = lambda m: (lambda q: (q.volume * 1.24e-3, float(q.moment_inertia[2][2]) * 1.24e-3, float(q.center_mass[1])))(K.to_mesh(m))      # noqa: E731
    q = K.to_mesh(wheel_local() + lever_local().rotate((0.0, 0.0, LEV0)))
    w, c = q.volume * 1.24e-3, float(np.hypot(*q.center_mass[:2]))
    return [one(link_local(i)) for i in IDS], (w, c, float(q.moment_inertia[2][2]) * 1.24e-3 + w * c * c)


def chain_sim(scen, load=(0.0, 0.0), fast=0.0, dt=None, rec=0, speed=SPEED, sweep=SWEEP, stiff=STIFF_N, grav=1.0):
    """scen = [(통통한 양, 축이 어긋난 양, 마찰)] 를 한꺼번에. 별 바퀴를 -sweep 에서 +sweep 까지 돌렸다가 되돌림(손은 손잡이를 1 mm 에 2 N 인 스프링으로 끎).
    모든 접촉(핀과 구멍, 판 고리와 별의 이·골, 핀 고리와 추와 골의 벽, 판 고리와 앞쪽 방)에 같은 마찰. load: (짐 추, 반대쪽 추)에 아래로 걸린 힘 N. 고리의 무게는 늘 아래로.
    fast: 가장 빠를 때 1초에 도는 수(오가는 움직임이 사인 꼴, 관성은 참값). 0 이면 고른 빠르기로 천천히(걸음을 크게 하려고 관성만 네 배로 셈: 힘에는 거의 안 보탬)
    돌려줌: 가는 길·오는 길에 바퀴를 돌리는 데 든 돌림힘 최대(N·mm), 바퀴가 손보다 뒤처진 각 최대(도), 접촉마다 가장 센 힘, 바퀴를 옆으로 미는 힘의 합 최대, 가장 깊이 눌린 양, 추가 골 바닥에서 남긴 거리, 자세 기록, 오는 길에 손이 한 일(work), +-60도 안에서 두 추가 오르내린 거리(lift)"""
    e, dy, mu = (np.array(q, float)[:, None] for q in zip(*scen))
    n, nb = len(scen), len(IDS)
    gw, gb, gf = sdfs()
    mass_k, dt = (1.0, dt or 4e-5) if fast else (4.0, dt or 8e-5)
    ms, (_, _, iw) = masses()
    m = np.array([q[0] for q in ms]) * 1e-6
    cy = np.array([q[2] if abs(i) == 5 else 0.0 for q, i in zip(ms, IDS)])
    Wt, M = m * G_ACC * grav, m * mass_k
    J = (np.array([q[1] for q in ms]) * 1e-6 + m * cy ** 2) * mass_k                          # 추는 핀을 원점으로 셈(천천히 도는 몸이라 무게중심이 벗어난 몫은 관성에만)
    IW = iw * 1e-6 if fast else 0.06
    KS = 2.0 * RH ** 2
    CS, CD = 2 * math.sqrt(KS * IW), 0.5 * math.sqrt(stiff * 3e-6 * mass_k)
    p0 = poses(-AMP)
    X = np.tile(np.array([p0[i] for i in IDS])[None], (n, 1, 1))
    V, F = np.zeros_like(X), np.zeros_like(X)
    th, om = np.full(n, -AMP * DEG), np.zeros(n)
    ix = {i: k for k, i in enumerate(IDS)}
    plates, loops = [ix[i] for i in IDS if i % 2 == 0], [ix[i] for i in IDS if i % 2 and abs(i) < 5]
    NS, NL = 13, 17
    deep = lambda q: np.where(q >= np.maximum(np.partition(q, q.shape[2] - 3, axis=2)[:, :, -3:-2], 0.0), q, 0.0).reshape(n, -1)      # noqa: E731  나란한 면이 닿으면 가장 깊은 세 점만(더 많으면 더 단단해질 뿐)
    seg = np.linspace(-HOLE_L / 2, HOLE_L / 2, NS)
    wk, wx = np.repeat(plates, NS), np.tile(seg, len(plates))                                 # 판 고리의 가운데 줄 위 점들(별과 닿음)
    fk, fx_ = np.repeat(plates, 2), np.tile(seg[[0, -1]], len(plates))
    rk, rx_, ry_, rr = [], [], [], []                                                         # 골의 벽과 닿는 둥근 점: 핀 고리, 추
    for k in loops:
        rk += [k] * NL
        rx_ += np.linspace(-PB / 2, PB / 2, NL).tolist()
        ry_ += [0.0] * NL
        rr += [RE] * NL
    for i, w, h in ((-5, W_L, H_L), (5, W_R, H_R)):
        q = [(0.0, y, RE) for y in (TAIL, 0.0, -2.5, -5.0)] + [(s * (w / 2 - 1.5), y, 1.5) for s in (-1, 1) for y in np.linspace(-DROP - 1.5, -DROP - h + 1.5, 4)]
        rk += [ix[i]] * len(q)
        rx_, ry_, rr = rx_ + [a[0] for a in q], ry_ + [a[1] for a in q], rr + [a[2] for a in q]
    rk, rx_, ry_, rr = np.array(rk), np.array(rx_), np.array(ry_), np.array(rr)
    pins = []
    for j in range(I0, I1 + 1):
        o, p = (j, j - 1) if j % 2 else (j - 1, j)
        pins.append((ix[o], 0.0 if abs(o) == 5 else (-PB / 2 if o == j else PB / 2), ix[p], -HOLE_L / 2 if p == j else HOLE_L / 2))
    pb, pbx, ph, phx = (np.array(q) for q in zip(*pins))
    onto = {id(k): np.eye(nb)[k] for k in (wk, fk, rk, pb, ph)}
    yl, wl = ix[-5], ix[5]

    def world(k, x, y=0.0):
        c, s = np.cos(X[:, k, 2]), np.sin(X[:, k, 2])
        return X[:, k, 0] + c * x - s * y, X[:, k, 1] + s * x + c * y

    def push(k, px, py, nx, ny, pen, vx=0.0, vy=0.0, more=1.0):
        """점 (px, py) 에서 몸 k 를 (nx, ny) 쪽으로 밂. (vx, vy) 는 상대 면의 빠르기. more: 앞뒤로 기울려는 짝 때문에 마찰이 느는 몫(TIP_G·TIP_W)"""
        ax, ay = px - X[:, k, 0], py - X[:, k, 1]
        ux, uy = V[:, k, 0] - V[:, k, 2] * ay - vx, V[:, k, 1] + V[:, k, 2] * ax - vy
        N = np.where(pen > 0, np.maximum(stiff * pen - CD * (ux * nx + uy * ny), 0.0), 0.0)
        ut = uy * nx - ux * ny
        T = -mu * more * N * ut / np.maximum(np.abs(ut), 2.0)
        x, y = N * nx - T * ny, N * ny + T * nx
        for c, v in enumerate((x, y, ax * y - ay * x)):
            F[:, :, c] += v @ onto[id(k)]
        return x, y, N

    out = {k: np.zeros(n) for k in ("pin", "tooth", "guide", "side", "pen")}
    out.update(T=np.zeros((n, 2)), lag=np.zeros((n, 2)), room=np.full(n, 99.0), hist=[], work=np.zeros(n), lift=np.zeros((n, 2)))
    lo_, hi_ = np.full((n, 2), 1e9), np.full((n, 2), -1e9)
    if fast:
        w_ = 2 * math.pi * fast / (sweep * DEG)
        total = int(2 * math.pi / w_ / dt)
    else:
        total = int(4 * sweep * DEG / speed / dt)
    rest, tgt = int(0.15 / dt), -AMP * DEG
    for t in range(-rest, total):
        if t < 0:                                 # 처음에 자리 잡기(끝 쪽으로 조금 더 감)
            tv, leg = -(sweep - AMP) * DEG / (rest * dt), 0
            tgt += tv * dt
        elif fast:
            tgt, tv, leg = -sweep * DEG * math.cos(w_ * t * dt), sweep * DEG * w_ * math.sin(w_ * t * dt), int(2 * t >= total)
        else:
            leg = int(2 * t >= total)
            tv = -speed if leg else speed
            tgt += tv * dt
        F[:] = 0.0
        F[:, :, 1] -= Wt
        F[:, yl, 1] -= load[0]
        F[:, wl, 1] -= load[1]
        for k in (yl, wl):                        # 추의 무게와 짐은 몸 가운데에 걸림
            w = Wt[k] + load[0 if k == yl else 1]
            F[:, k, 2] += w * cy[k] * np.sin(X[:, k, 2])
        hx, hy = world(ph, phx)                   # 핀과 구멍
        qx, qy = world(pb, pbx)
        dx, dy_ = qx - hx, qy - hy
        dd = np.hypot(dx, dy_) + 1e-9
        px, py = qx + dx / dd * PIN_R, qy + dy_ / dd * PIN_R
        ax, ay = px - X[:, ph, 0], py - X[:, ph, 1]
        pen = dd - (PIN_C - 2 * e)
        a, b, Np = push(pb, px, py, -dx / dd, -dy_ / dd, pen, V[:, ph, 0] - V[:, ph, 2] * ay, V[:, ph, 1] + V[:, ph, 2] * ax)
        for c, v in enumerate((a, b, ax * b - ay * a)):
            F[:, :, c] -= v @ onto[id(ph)]
        px, py = world(wk, wx)                    # 판 고리와 별
        c, s, y_ = np.cos(th)[:, None], np.sin(th)[:, None], py - dy
        d, gx, gy = sdf_look(gw, c * px + s * y_, c * y_ - s * px)
        nx, ny = c * gx - s * gy, s * gx + c * gy
        q = (RE + 2 * e - d).reshape(n, len(plates), NS)
        pw = deep(q)
        cx, cy_ = px - nx * RE, py - ny * RE
        a, b, Nw = push(wk, cx, cy_, nx, ny, pw, -om[:, None] * (cy_ - dy), om[:, None] * cx, TIP_W)
        Tw = ((cy_ - dy) * a - cx * b).sum(1)
        px, py = world(fk, fx_)                   # 판 고리와 앞쪽 방
        d, gx, gy = sdf_look(gf, px, py)
        push(fk, px - gx * RE, py - gy * RE, gx, gy, RE + 2 * e - d)
        px, py = world(rk, rx_, ry_)              # 핀 고리·추와 골
        d, gx, gy = sdf_look(gb, px, py)
        pg = rr + 2 * e - d
        nl = NL * len(loops)
        pg = np.concatenate([deep(pg[:, :nl].reshape(n, len(loops), NL)), pg[:, nl:]], 1)
        Ng = push(rk, px - gx * rr, py - gy * rr, gx, gy, pg, more=TIP_G)[2]
        V[:, :, 0] += F[:, :, 0] / M * dt
        V[:, :, 1] += F[:, :, 1] / M * dt
        V[:, :, 2] += F[:, :, 2] / J * dt
        X += V * dt
        om = om + (KS * (tgt - th) + CS * (tv - om) + Tw) / IW * dt
        th = th + om * dt
        if t >= 0:
            sg = -1.0 if leg else 1.0
            need = (KS * (tgt - th) + (CS * (tv - om) if fast else 0.0)) * sg
            np.maximum(out["T"][:, leg], need, out=out["T"][:, leg])
            np.maximum(out["lag"][:, leg], (tgt - th) * sg / DEG, out=out["lag"][:, leg])
            out["work"] += (KS * (tgt - th) + CS * (tv - om)) * om * dt * (leg == 1)
            y_, ins = X[:, [yl, wl], 1], (np.abs(th) <= AMP * DEG)[:, None]
            lo_, hi_ = np.where(ins, np.minimum(lo_, y_), lo_), np.where(ins, np.maximum(hi_, y_), hi_)
            for k, v in (("pin", Np.max(1)), ("tooth", Nw.max(1)), ("guide", Ng.max(1)), ("side", np.hypot(a.sum(1), b.sum(1))), ("pen", np.maximum(np.maximum(pen.max(1), pw.max(1)), pg.max(1)))):
                np.maximum(out[k], v, out=out[k])
            out["room"] = np.minimum(out["room"], np.minimum(X[:, yl, 1] - DROP - H_L, X[:, wl, 1] - DROP - H_R) - YB)
        if rec and t >= 0 and t % rec == 0:
            out["hist"].append((X[0].copy(), float(th[0]), leg))
    out["lift"] = hi_ - lo_
    return out


MU_SLOW = (0.2, 0.3, 0.5, LOCK_NEED, 0.85, 1.0, 1.2)


def _slow(mus, load, rec=0, **kw):
    sc = [(a, b, m) for m in mus for a, b in FAT]
    r = chain_sim(sc, load, rec=rec, **kw)
    r["scen"] = sc
    return r


@lru_cache(None)
def slow_load():
    """짐 추에 1 N, 마찰 일곱 가지와 오차 일곱 가지(49가지)를 한꺼번에. 자세 기록은 오차 없고 마찰 0.2 인 것"""
    return _slow(MU_SLOW, (1.0, 0.0))


@lru_cache(None)
def slow_right():
    """반대쪽 추에 1 N"""
    return _slow((0.5, LOCK_NEED, 0.85), (0.0, 1.0))


@lru_cache(None)
def slow_free():
    """짐 없이"""
    return _slow((0.5, 0.2, 0.3, LOCK_NEED, 0.85), (0.0, 0.0), rec=100)


@lru_cache(None)
def slow_none():
    """무게가 없다고 치고(grav 0) 짐도 없이: 이가 밀고 골이 이끄는 것만으로 두 추가 오르내리는지"""
    return _slow((0.2, 0.5, LOCK_NEED, 0.85), (0.0, 0.0), grav=0.0)


@lru_cache(None)
def slow_upside():
    """거꾸로 뒤집어 든 것처럼 모든 무게가 위로 걸릴 때(체인이 늘어져 느슨해짐)"""
    return _slow((0.2, 0.5, LOCK_NEED), (0.0, 0.0), grav=-1.0)


@lru_cache(None)
def sim_proof():
    """흉내 셈이 맞는지: 마찰 없이 짐 추에 1 N 을 걸고 올릴 때 손이 한 일과 짐이 얻은 일(두 추의 무게 몫까지, N·mm), 걸음을 반으로 줄인 것과 줄이지 않은 것의 가장 큰 돌림힘(마찰 0.5)"""
    a = chain_sim([(0.0, 0.0, 0.0), (0.0, 0.0, 0.5)], (1.0, 0.0))
    b = chain_sim([(0.0, 0.0, 0.0), (0.0, 0.0, 0.5)], (1.0, 0.0), dt=4e-5)
    return float(a["work"][0]), float(b["work"][0]), float(a["T"][1].max()), float(b["T"][1].max())


@lru_cache(None)
def quick_free():
    """짐 없이 1초에 두 바퀴의 빠르기로"""
    sc = [(a, b, m) for m in (0.2, 0.3, 0.5, LOCK_NEED) for a, b in FAT]
    r = chain_sim(sc, fast=2.0)
    r["scen"] = sc
    return r


# ═════════════════ 손잡이와 굴대의 힘 ═════════════════
B_LEN = BORE1 - Z_TOP                             # 굴대가 앞판에 닿는 길이
Z_WHEEL = (W0 + W1) / 2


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


def lean(fz):
    """앞뒤로 fz 몫만큼 비스듬히 민 손 힘 1 이 굴대 두 끝에 만드는 옆 힘(짝). 손잡이 반대쪽 끝에서 버틴다고 봄"""
    return abs(fz) * (RH + BOSS_R) / B_LEN


def hand_arm(mu, z=Z_HAND, deg=0.0, fz=0.0):
    """손 힘 1 이 별 바퀴를 돌리는 돌림힘에서 그 힘이 만드는 마찰을 뺀 것. deg 안팎으로 비스듬한 각, fz 앞뒤로 비스듬한 몫"""
    side, u = math.sqrt(1.0 - fz * fz), (z - Z_TOP) / B_LEN
    return side * math.cos(deg * DEG) * RH - mu * ((JR + CLR) * (side * (abs(u) + abs(1 - u)) + 2 * lean(fz)) + abs(fz) * BOSS_R)


PUSH_WAYS = {"곧게": (0.0, 0.0), "안팎으로 15도": (15.0, 0.0), "앞뒤로 15도": (0.0, math.sin(15 * DEG)), "안팎과 앞뒤로 함께 15도": (10.6, math.sin(10.6 * DEG))}


@lru_cache(None)
def drive_locks():
    """손잡이를 미는 쪽마다 굴대가 앞판의 통에서 잠기기 시작하는 마찰"""
    return {f"손잡이 {nm}{zn}": root_mu(lambda m: hand_arm(m, z, deg, fz), 5.0) for nm, (deg, fz) in PUSH_WAYS.items() for zn, z in (("", Z_HAND), (" 맨 끝", KNOB_TOP), (" 판 가까이", ARM1 + 2.0))}      # noqa: B023


def hand_need(mu, T, side, way="곧게", tip=False):
    """체인을 움직이는 데 바퀴에 돌림힘 T 가 들고 체인이 바퀴를 옆으로 side 만큼 밀 때 손잡이에 드는 힘. 굴대가 앞판의 통에서 받는 마찰과 손잡이 팔의 무게까지"""
    _, (wa, ca, _) = masses()
    g, u = 9.81e-3, (Z_WHEEL - Z_TOP) / B_LEN
    deg, fz = PUSH_WAYS[way]
    h = hand_arm(mu, KNOB_TOP if tip else Z_HAND, deg, fz)
    return (T + mu * (JR + CLR) * (side * (abs(u) + abs(1 - u)) + 2 * wa * g) + wa * g * ca) / h if h > 0 else 1e9


def hand_table(r, way="곧게", tip=False):
    """시간 흉내 r 의 가지마다 손 힘: {마찰: [오차마다]}"""
    out = {}
    for i, (_, _, m) in enumerate(r["scen"]):
        out.setdefault(m, []).append(hand_need(m, float(r["T"][i].max()), float(r["side"][i]), way, tip))
    return out


@lru_cache(None)
def slam():
    """1초 두 바퀴로 돌리다가 멈춤 기둥에 부딪칠 때(손 10 N 이 계속 밂): 도는 것과 체인 모두의 기운이 접점의 탄성으로 바뀜. 접점이 1 mm 눌리는 데 3000 N(어림, 단단한 쪽. n215 와 같음). 돌려줌 (기운 N·mm, 접점 힘 N)"""
    ls, (_, _, iw) = masses()
    E_ = 0.5 * (iw + sum(q[0] for q in ls) * RJ ** 2) * 1e-6 * (4 * math.pi) ** 2
    r, k = sum(POST[:2]) / 2, 3000.0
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
    """앞판을 곧게 자른 줄에서 남은 살의 단면 계수 합이 가장 작은 것(축에서 16~48 mm, 2 mm 마다, 12방향)과 그 줄에서 살이 차지하는 몫의 최솟값"""
    g, best, part = cover_plan(), 1e9, 1.0
    for a in range(0, 360, 30):
        q = affinity.rotate(g, a, origin=O)
        for x in np.arange(16.0, 48.1, 2.0):
            h = math.sqrt(R_FRONT ** 2 - x * x)
            c = q.intersection(LineString([(O[0] + x, O[1] - h), (O[0] + x, O[1] + h)]))
            best = min(best, sum(slab(s.length, C1 - Z_TOP) for s in getattr(c, "geoms", [c]) if s.length > 1.0))
            part = min(part, c.length / (2 * h))
    return best, part


@lru_cache(None)
def ring_part():
    """앞판의 가운데 통 둘레 원마다 살이 차지하는 몫의 최솟값(반지름 16~50 mm, 1 mm 마다)"""
    g = cover_plan()
    return min((lambda c: g.intersection(c).length / c.length)(circ(r, O).exterior) for r in np.arange(16.0, 50.1, 1.0))


@lru_cache(None)
def post_w():
    """멈춤 기둥 뿌리(바깥 벽 4겹과 속 구멍 둘레 벽 4겹만)의 (옆으로 밀 때의 단면 계수, 넓이)"""
    g = affinity.rotate(post_plan(), -90.0, origin=(0, 0))
    k = affinity.rotate(post_core(), -90.0, origin=(0, 0))
    g = g.difference(g.buffer(-WALL)).union(k.buffer(WALL).intersection(g)).difference(k)
    c = g.centroid
    X, Y = np.meshgrid(np.arange(*g.bounds[::2], 0.05), np.arange(*g.bounds[1::2], 0.05))
    m = shapely.contains_xy(g, X, Y)
    return float(((Y[m] - c.y) ** 2).sum() * 0.0025 / np.abs(Y[m] - c.y).max()), g.area


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    skw = math.pi * K.SKEWER_D ** 3 / 32
    P_ = HOLD * (RH + KNOB_R - PAD_R) / (PAD_R + BOSS_R)                                      # 손잡이를 앞으로 당김: 별 바퀴의 턱과 손잡이 팔 뒷면이 짝으로 버팀
    pull, tor = (HOLD + P_) * PAD_R, math.sqrt(3) * HOLD * RH
    half = lambda x: float(lever_plan().intersection(box(x - 0.05, 0.0, x + 0.05, 99.0)).bounds[3])      # noqa: E731
    gap = max(r * 2 * math.pi / math.ceil(2 * math.pi * r / TIE_L) for r in [WIN0 + SLOT_W + RIB / 2 + i * (SLOT_W + RIB) for i in range(3)])
    t8, rp = C1 - Z_TOP, sum(POST[:2]) / 2
    (ws, as_), fs, fh = post_w(), HOLD * RH / rp, slam()[1]
    post = lambda f: math.hypot(f * (W1 - Z_STEP) / ws, math.sqrt(3) * 1.5 * f / as_)         # noqa: E731  별 바퀴의 앞쪽 모서리에서 닿을 때(가장 먼 팔)
    r0 = HOLD * (Z_HAND - Z_TOP) / B_LEN
    pin_f, tooth = max(float(r["pin"].max()) for r in (slow_load(), quick_free())), max(float(r["tooth"].max()) for r in (slow_load(), quick_free()))
    return [
        ("굴대 앞쪽(손잡이 끝을 옆으로 50 뉴턴)", HOLD * (Z_HAND - BORE1) / tube(OCTW / 2, BORE), LIM_X),
        ("굴대의 깎은 팔각(같은 힘, 얇은 쪽)", HOLD * (Z_HAND - BORE1) / tube((OCTW - KEY_CUT) / 2, BORE), LIM_X),
        ("굴대 비틀림(손잡이 50 뉴턴, 전단을 당김으로 고침)", tor / (2 * tube((OCTW - KEY_CUT) / 2, BORE)), LIM_X),
        ("굴대(손잡이를 앞으로 50 뉴턴 당김)", pull / tube((OCTW - KEY_CUT) / 2, BORE) + (HOLD + P_) / (math.pi * (((OCTW - KEY_CUT) / 2) ** 2 - BORE ** 2)), LIM_X),
        ("굴대의 가로 꼬치 구멍 자리", HOLD * (Z_HAND - CROSS_Z) / (2 * ((OCTW - KEY_CUT - K.FIT_D) / 2) * (OCTW - KEY_CUT) ** 2 / 6 * 0.8), LIM_X),
        ("손잡이 뿌리(50 뉴턴)", HOLD * (Z_HAND - ARM1) / hollow(KNOB_R), LIM_X),
        ("손잡이 팔(앞으로 50 뉴턴 당김)", max(HOLD * (RH - x) / slab(2 * half(x), ARM1 - ARM0) for x in np.arange(HUB_R, RH - KNOB_R, 1.0)), LIM_P),
        ("손잡이 팔(옆으로 50 뉴턴, 팔의 비틀림을 당김으로)", max(math.hypot(HOLD * (RH - x) / slab(ARM1 - ARM0, 2 * half(x), SKIN, WALL), math.sqrt(3) * HOLD * (Z_HAND - (ARM0 + ARM1) / 2) / (2 * (2 * half(x) - WALL) * (ARM1 - ARM0 - SKIN) * SKIN)) for x in np.arange(HUB_R, RH - KNOB_R, 1.0)), LIM_P),
        ("가로 꼬치(손잡이를 앞으로 50 뉴턴 당김)", (HOLD + P_) * 2.0 / 4 / skw, LIM_SK),
        (f"멈춤 기둥 뿌리(닿은 채 손잡이를 50 뉴턴으로 밂: {fs:.0f} 뉴턴)", post(fs), LIM_X),
        (f"멈춤 기둥 뿌리(1초 두 바퀴로 부딪침: {fh:.0f} 뉴턴)", post(fh), LIM_X),
        (f"별 바퀴 판(1초 두 바퀴로 멈춤 기둥에 부딪침, {fh:.0f} 뉴턴이 굽은 구멍 끝에. 유한 요소)", fh * wheel_fem()[0], LIM_P),
        (f"별 바퀴 판(가장 센 힘 {tooth:.0f} 뉴턴이 이끝을 옆으로. 굽은 구멍 바깥 테까지, 유한 요소)", tooth * wheel_fem()[1], LIM_P),
        (f"핀 고리의 핀 뿌리(체인에서 가장 센 힘 {pin_f:.0f} 뉴턴이 핀 끝에)", pin_f * (PIN1 - L1) / hollow(PIN_R), LIM_X),
        (f"판 고리의 구멍 둘레(같은 힘)", pin_f / (2 * (RE - PIN_R - PIN_C) * (F1 - F0) * 0.8), LIM_P),
        (f"별의 이뿌리(가장 센 힘 {tooth:.0f} 뉴턴이 이끝에)", tooth * (TIP - STAR_IN) / slab(W1 - W0, tooth_w(), SKIN, WALL), LIM_P),
        ("핀 고리의 핀 뿌리(손은 안 닿지만 추를 아래로 50 뉴턴 당긴다고 칠 때, 핀의 굵은 데 끝을 당김)", HOLD * (Z_BAND - L1) / hollow(PIN_R), LIM_X),
        ("판 고리의 구멍 둘레(같은 힘)", HOLD / (2 * (RE - PIN_R - PIN_C) * (F1 - F0) * 0.8), LIM_P),
        ("별의 이뿌리(같은 힘을 이 하나가 마디 원에서 다 받음)", HOLD * (RJ - STAR_IN) / slab(W1 - W0, tooth_w(), SKIN, WALL), LIM_P),
        ("앞판의 창 사이 둥근 살(한가운데를 50 뉴턴으로 누름)", HOLD * gap / 4 / (RIB * t8 ** 2 / 6), LIM_P),
        ("앞판 창의 가로 살(50 뉴턴을 하나가 다 받음)", HOLD * (SLOT_W + RIB / 2) / (TIE * t8 ** 2 / 6), LIM_P),
        ("앞판 전체(방의 한가운데를 50 뉴턴으로 누르거나 당김)", HOLD * 2 * R_FRONT / 4 / cover_cut()[0], LIM_P),
        ("앞판 굴대 통 뿌리(손잡이 끝을 옆으로 50 뉴턴)", r0 * (BORE1 - C1) / _w(2 * BOSS_R, 2 * (JR + CLR)), LIM_X),
        (f"앞판 굴대 통 둘레의 판(손잡이를 50 뉴턴으로 앞으로 당기거나 옆으로 밂, 창 때문에 살이 {100 * ring_part():.0f}퍼센트)", HOLD * max(Z_HAND - (Z_TOP + C1) / 2, RH) * plate_moment(R_FRONT, BOSS_R) / slab(1.0, t8, 0.0) / ring_part(), LIM_P),
        ("꼬치(앞판을 옆으로 50 뉴턴, 하나가 다 받음)", HOLD * 3.0 / 2 / skw, LIM_SK),
    ]


STAR_IN = RJ * math.cos(M_AL / 2) - RE - GAP      # 별의 골 바닥까지의 거리


def tooth_w():
    """마디 원 반지름에서 이의 폭"""
    g = star_plan().intersection(LineString([pol(RJ, a) for a in np.linspace(-29.0, 29.0, 117)]))
    return g.length


FEM_H = 0.625


@lru_cache(None)
def wheel_fem(h=FEM_H):
    """별 바퀴 판을 평면 유한 요소(한 변 h 인 네모)로 풂. 두께는 둘레에서 벽 4겹 안쪽은 판 두께 그대로, 나머지는 위아래 껍데기 두 겹만(2 SKIN). 굴대 턱(PAD_R) 안쪽은 붙박이. 점을 가로줄마다 묶어 차례로 지워 가며 풂.
    돌려줌 (굽은 구멍 끝을 1 뉴턴으로 밀 때, 이끝을 1 뉴턴으로 옆으로 밀 때(여섯 이 가운데 나쁜 것))의 가장 큰 당김·눌림(주응력). 힘이 닿는 자리 둘레 3 mm 는 뺌(눌리는 자리)"""
    R, nu, E_, pl = 51.25, 0.35, 2500.0, wheel_plan()
    n = int(round(2 * R / h))
    N, c, q = n + 1, -R + h * (np.arange(n) + 0.5), -R + h * np.arange(n + 1)
    (X, Y), (gx, gy) = np.meshgrid(c, c), np.meshgrid(q, q)
    on = shapely.contains_xy(pl, X, Y)
    th = np.where(shapely.distance(shapely.points(X, Y), pl.boundary) < WALL, W1 - W0, 2 * SKIN)
    free = np.zeros((N, N), bool)
    for a, b in itertools.product((0, 1), repeat=2):
        free[a:n + a, b:n + b] |= on
    free &= np.hypot(gx, gy) > PAD_R
    D = E_ / (1 - nu ** 2) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
    sx, sy = np.array([-1, 1, 1, -1]), np.array([-1, -1, 1, 1])

    def Bm(u, v):
        B, a, b = np.zeros((3, 8)), sx * (1 + sy * v) / 2 / h, sy * (1 + sx * u) / 2 / h
        B[0, ::2], B[1, 1::2], B[2, ::2], B[2, 1::2] = a, b, b, a
        return B

    g = 1 / math.sqrt(3)
    Ke = sum(Bm(u, v).T @ D @ Bm(u, v) for u in (-g, g) for v in (-g, g)) * h * h / 4
    Dg, Up, lo, hi = np.zeros((N, 2 * N, 2 * N)), np.zeros((n, 2 * N, 2 * N)), [0, 1, 2, 3], [6, 7, 4, 5]
    for j in range(n):
        i = np.nonzero(on[j])[0]
        d = np.stack([2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 3], 1)
        for M, a, b in ((Dg[j], lo, lo), (Dg[j + 1], hi, hi), (Up[j], lo, hi)):
            np.add.at(M, (np.repeat(d, 4, axis=1).ravel(), np.tile(d, (1, 4)).ravel()), (th[j, i][:, None] * Ke[np.ix_(a, b)].ravel()).ravel())
    off_ = ~np.repeat(free, 2, axis=1)
    for j in range(N):
        o = off_[j]
        Dg[j][o], Dg[j][:, o] = 0.0, 0.0
        Dg[j][o, o] = 1.0
        if j < n:
            Up[j][o], Up[j][:, off_[j + 1]] = 0.0, 0.0
    end = 90.0 - POST[2] - AMP                    # 구멍의 한쪽 끝(th = +60 에서 멈춤 기둥이 닿음)
    cases = [(pol(sum(POST[:2]) / 2, end), (math.sin(end * DEG), -math.cos(end * DEG)), 4.4)] + [(pol(TIP - 3.0, 60.0 * k), (-math.sin(60.0 * k * DEG), math.cos(60.0 * k * DEG)), 2.0) for k in range(6)]
    F = np.zeros((N, 2 * N, len(cases)))
    for k, (p, d, a) in enumerate(cases):
        w = ((np.hypot(gx - p[0], gy - p[1]) < a) & (np.abs((gx - p[0]) * d[0] + (gy - p[1]) * d[1]) < 1.0) & free).astype(float)
        F[:, ::2, k], F[:, 1::2, k] = w * d[0] / w.sum(), w * d[1] / w.sum()
    S, f, G = Dg[0], F[0], []
    for j in range(n):
        G.append(np.linalg.solve(S, np.concatenate([Up[j], f], 1)))
        S, f = Dg[j + 1] - Up[j].T @ G[j][:, :2 * N], F[j + 1] - Up[j].T @ G[j][:, 2 * N:]
    U = np.zeros_like(F)
    U[n] = np.linalg.solve(S, f)
    for j in range(n - 1, -1, -1):
        U[j] = G[j][:, 2 * N:] - G[j][:, :2 * N] @ U[j + 1]
    u = U.reshape(N, N, 2, -1)
    s_ = np.einsum("ab,jibc->jiac", D @ Bm(0.0, 0.0), np.concatenate([u[:-1, :-1], u[:-1, 1:], u[1:, 1:], u[1:, :-1]], 2))
    m = np.abs(s_[:, :, 0] + s_[:, :, 1]) / 2 + np.sqrt(((s_[:, :, 0] - s_[:, :, 1]) / 2) ** 2 + s_[:, :, 2] ** 2)
    res = [float(m[:, :, k][on & (np.hypot(X - p[0], Y - p[1]) > a + 3.0)].max()) for k, (p, _, a) in enumerate(cases)]
    return res[0], max(res[1:])


@lru_cache(None)
def fem_twice():
    """요소를 두 배로 키워 푼 것(수렴을 보는 참고 값)"""
    return wheel_fem(2 * FEM_H)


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


DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def anchor_pull():
    """꼬치 하나가 받는 뽑는 힘의 최댓값. 앞판과 받침판은 윤곽이 같고 같은 꼬치들이 잡음. 손잡이 각 6도마다"""
    plan, pegs = body_plan().simplify(0.3), [K.hole(h) for h in H_PEG]
    out = {}
    put_ = lambda k, p, F: out.__setitem__(k, max(out.get(k, 0.0), peg_pull_multi(plan, pegs, [(p, F)])[0]))      # noqa: E731
    for a in np.linspace(LEV0 - AMP, LEV0 + AMP, 21):
        h, e = (*pol(RH, a, O), KNOB_TOP), (*pol(RH + KLOBE, a, O), ARM1)
        for d in DIRS:
            put_("손잡이에 10(26방향)", h, tuple(HAND * x for x in d))
        put_("손잡이를 앞으로 50", h, (0.0, 0.0, HOLD))
        put_("손잡이 팔 끝을 앞으로 50", e, (0.0, 0.0, HOLD))
        for j in range(12):
            put_("손잡이를 옆으로 50", h, (HOLD * math.cos(30 * j * DEG), HOLD * math.sin(30 * j * DEG), 0.0))
    for q in shapely.get_coordinates(body_plan().simplify(0.5).exterior):
        for d in DIRS:
            put_("앞판 가장자리에 10(26방향)", (*q, C1), tuple(HAND * x for x in d))
        put_("앞판 가장자리를 앞으로 50", (*q, C1), (0.0, 0.0, HOLD))
    return out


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
    """이름 → (함께 도는 무리, 축이 원점인 윤곽, 앞면 높이). 체인과 별 바퀴는 받침판과 앞판 속이라 손가락이 못 닿음(실제 입체로 reach 가 확인). 창은 손가락이 못 들어가는 폭이라 윤곽에 안 넣음"""
    return {"손잡이 팔": ("d", lever_plan(), ARM1), "손잡이": ("d", circ(KNOB_R, (RH, 0.0), 48), KNOB_TOP), "손잡이 팔 가운데 통": ("d", circ(HUB_R), HUB),
            "앞판": ("f", affinity.translate(body_plan(), -O[0], -O[1]), C1), "앞판 굴대 통": ("f", circ(BOSS_R), BORE1), "꼬치 끝": ("f", affinity.translate(pegs_plan(K.SKEWER_D / 2), -O[0], -O[1]), SK_BACK + SK_PEG),
            "바닥판": ("f", box(K.BOARD_X[0] - O[0], -O[1], K.BOARD_X[1] - O[0], K.BASE_TOP - O[1]), 64.0)}


def pinch(grow=0.0, dp=0.0, thin=False):
    """손가락 끼임(공통 셈법). grow: 모든 윤곽이 이만큼 크거나 작게 뽑혔을 때. dp: 축이 위로 어긋난 양(손이 닿는 것은 모두 앞판의 통 둘레라 바닥판까지만 바뀜). thin: 가는 손가락(지름 10 을 7.5 까지).
    예외를 하나도 쓰지 않음(더 엄함): 두 면이 90도 넘게 벌어져 밀려나는 자리도, 다른 부품이 먼저 누르는 자리도 빼지 않고 셈. 손은 손잡이의 바깥 끝을 10 N 으로 밂"""
    th = np.linspace(LEV0 - SWEEP, LEV0 + SWEEP, int(round(2 * SWEEP / 0.5)) + 1)
    n = len(th)
    ds = np.full(n, (RH + KLOBE) * (th[1] - th[0]) * DEG)
    bod = {nm: (g_, p.buffer(grow) if grow else p, z) for nm, (g_, p, z) in nip_bodies().items()}
    bod["바닥판"] = ("f", affinity.translate(bod["바닥판"][1], 0.0, -dp), bod["바닥판"][2])
    place = lambda g_, k: (th[k] * DEG if g_ == "d" else 0.0, (0.0, 0.0))                   # noqa: E731
    global FING_D
    keep = FING_D
    try:
        if thin:
            FING_D = 10.0
        r = pinch_ref(bod, place, n, lambda a, b: ds, step=1.0, cyclic=False, first=False, open_max=180.0, squeeze=7.5 if thin else SQUEEZE)
    finally:
        FING_D = keep
    return {k: dict(F=v["F"], f=float(th[v["at"][0]]), pt=v["pt"], ang=v["ang"]) for k, v in r.items()}


NIPS = {"n": {}, "t": dict(thin=True)}
for _i, (_e, _p) in enumerate(FAT[1:]):
    NIPS[f"f{_i}"], NIPS[f"g{_i}"] = dict(grow=_e, dp=_p), dict(grow=_e, dp=_p, thin=True)
for _k, _kw in NIPS.items():
    globals()[f"pinch_{_k}"] = lambda kw=_kw: pinch(**kw)


# ═════════════════ 실제 입체로 확인 ═════════════════
def _bis(f, lo, hi, n=16):
    """f(lo) 거짓, f(hi) 참일 때 바뀌는 자리"""
    for _ in range(n):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if f(m) else (m, hi)
    return (lo + hi) / 2


def run_solid():
    """식대로 놓은 자세(1도마다)에서 실제 입체끼리: (겹침 최대, 어디, 별 바퀴만 앞뒤로 6도 더 돌리면 판 고리에 파고드는 부피의 최솟값, 자세 수)"""
    worst, who, bite, n, st = 0.0, "", 1e9, 0, statics()
    for th in np.arange(-AMP, AMP + 0.01, 1.0):
        n += 1
        m = movers(float(th))
        prs = [(a, b, m[a], st[b]) for a in m for b in ("받침판", "앞판")] + [(a, b, m[a], m[b]) for a, b in itertools.combinations(m, 2)]
        for a, b, x, y in prs:
            v = hit(x, y)
            if v > worst:
                worst, who = v, f"{a}~{b} {th:.0f}도"
        for s in (6.0, -6.0):
            w = turn_solids(float(th) + s)["별 바퀴"]
            bite = min(bite, sum(hit(w, m[a]) for a in CHAIN if a.startswith("판")))
    return worst, who, bite, n


SHRINK = 0.05                                     # 흉내에서는 닿은 자리가 조금 눌리므로 입체를 이만큼 홀쭉하게 해서 봄


@lru_cache(None)
def sim_solid():
    """시간 흉내(오차 없음, 마찰 0.5, 짐 없음)가 지나간 자세에 실제 입체(윤곽을 SHRINK 만큼 홀쭉하게)를 놓아 봄: (겹침 최대, 어디, 자세 수, 짐 추가 오르내린 거리, 방향을 바꾼 뒤 짐 추가 0.3 mm 움직이기까지 바퀴가 헛돈 각, 별 바퀴 각과 짐 추 높이의 기록, 식의 자리에서 벗어난 거리 최대)"""
    H, worst, who, far, n = slow_free()["hist"], 0.0, "", 0.0, 0
    ba, wh = base_asm(), wheel_local(-SHRINK)
    open_ = ba - K.prism(at_o(post_plan().buffer(0.02)), Z_STEP + 0.001, Z_TOP + 1.0)      # 멈춤 기둥만 뺀 받침판
    for X, th, _ in H[::max(1, len(H) // 60)]:
        a = th / DEG
        n += 1
        d = link_solids({i: X[k] for k, i in enumerate(IDS)}, -SHRINK)
        d["별 바퀴"] = wh.rotate((0.0, 0.0, a)).translate((*O, 0.0))
        for p, q in itertools.combinations(d, 2):
            v = hit(d[p], d[q])
            if v > worst:
                worst, who = v, f"{p}~{q} {a:.0f}도"
        for p in d:                               # 끝을 지나 더 가는 자세(통통·놀음·멈춤이 눌리는 몫보다 넉넉한 SWEEP 까지)에서는 별 바퀴와 멈춤 기둥의 짝만 뺌(거기서 닿는 것이 할 일)
            v = hit(d[p], open_ if p == "별 바퀴" and abs(a) > AMP - 0.5 else ba)
            if v > worst:
                worst, who = v, f"{p}~받침판 {a:.0f}도"
        ps = poses(a)
        far = max(far, max(math.hypot(X[k][0] - ps[i][0], X[k][1] - ps[i][1]) for k, i in enumerate(IDS)))
    y = np.array([q[0][0, 1] for q in H])
    t = np.array([q[1] for q in H]) / DEG
    leg = np.array([q[2] for q in H])
    k = int(np.argmax(leg))
    top = k + int(np.argmax(t[k:k + 8]))
    go = next(j for j in range(top, len(H)) if abs(y[j] - y[top]) > 0.3)
    y60 = y[np.abs(t) <= AMP]
    return worst, who, n, float(y60.max() - y60.min()), float(t[top] - t[go]), list(zip(t.tolist(), y.tolist(), leg.tolist())), far


@lru_cache(None)
def stop_solid():
    """멈춤: 두 끝(+-60도)에서 (더 가기 전 겹침, 별 바퀴를 0.5도 더 돌리면 멈춤 기둥에 파고드는 부피)"""
    b, w = base_asm(), wheel_local()
    f = lambda a: hit(w.rotate((0.0, 0.0, a)).translate((*O, 0.0)), b)                       # noqa: E731
    return [(f(s * (AMP - 0.02)), f(s * (AMP + 0.5))) for s in (-1, 1)]


@lru_cache(None)
def nominal_overlaps():
    """서 있는 것끼리, 움직이는 것과 서 있는 것 모두(꼬치·뒤판·바닥판까지, 아홉 자세)"""
    st, worst, who, n = statics(), 0.0, "", 0
    pairs = [(p, q, st[p], st[q]) for p, q in itertools.combinations(st, 2) if {p, q} != {"뒤판", "바닥판"}]
    for th in np.linspace(-AMP, AMP, 9):
        m = movers(float(th))
        n += 1
        pairs += [(a, b, m[a], st[b]) for a, b in itertools.product(m, st)]
    for a, b, x, y in pairs:
        v = hit(x, y)
        if v > worst:
            worst, who = v, f"{a}~{b}"
    return worst, who, n


def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


SEAT = 2 * AX / (PAD_R + BOSS_R)                  # 별 바퀴와 손잡이 덩어리의 앞뒤 틈이 닫히는 각
BORE_TILT = 2 * CLR / B_LEN                       # 구멍 틈이 닫히는 각


@lru_cache(None)
def tilt_hits():
    """놀음: (별 바퀴 덩어리가 틈만큼 기울고 비킬 때 받침판·앞판(굴대 구멍과 통 앞면은 뺌)·맨 앞까지 나온 핀 고리와 추와 겹침 최대, 추의 아래 끝이 앞으로 기우는 각(도), 그렇게 기운 추와 뒤로 기운 별 바퀴의 겹침 최대, 그때 사이 mm).
    추: 뒤 위 모서리를 바닥에 대고, 판 고리가 앞판까지 밀려날 때까지 기움"""
    st, turn, lk, gap, back = statics(), 0.0, 0.0, 99.0, 0.0
    co = st["앞판"] - _cyl(BOSS_R + 0.6, BORE1 - 0.6, BORE1 + 1.0, *O) - _cyl(JR + CLR + 0.6, 0.0, BORE1 + 1.0, *O) - _cyl(PAD_R + 0.6, 0.0, Z_TOP + 0.6, *O)
    far = Z_TOP - F1
    pl = up(plate_local(), far - 0.01).rotate((0.0, 0.0, 90.0)).translate((0.0, HOLE_L / 2, 0.0))      # 추의 핀에 끼운 판 고리(위로 뻗음)를 앞판까지 밀어낸 것
    tip = lambda i, a: tilt_solid(weight_local(i).translate((0.0, 0.0, Z_BASE - L0)), -a * DEG, 0.0, (0.0, TAIL + RE, Z_BASE))      # noqa: E731
    ang = {i: _bis(lambda a: hit(tip(i, a) - _cyl(PIN_R + PIN_C + 0.3, L1 + 0.6, 30.0), pl) > 1e-3, 0.0, 12.0) for i in (-5, 5)}      # noqa: B023
    post = K.prism(at_o(post_plan().buffer(0.02)), Z_STEP + 0.001, Z_TOP + 1.0)
    for th in np.linspace(-AMP, AMP, 13):         # 두 끝에서는 멈춤 기둥만 따로 봄(back: 기운 별 바퀴가 멈춤 기둥에 먼저 닿아 덜 가는 각)
        ps = poses(float(th))
        fwd = {i: up(link_solids({i: ps[i]})[LINK[i]], far + F0 - L1 - 0.02) for i in IDS if i % 2}
        for i in (-5, 5):
            fwd[i] = tip(i, ang[i]).translate((O[0] + ps[i][0], O[1] + ps[i][1], 0.0))
        for az in range(0, 360, 45):
            sh = (CLR * math.cos(az * DEG), CLR * math.sin(az * DEG), 0.0)
            for z in (AX, -AX):
                d = {k: up(tilt_solid(m, SEAT, az, (*O, (Z_TOP + BORE1) / 2)), z).translate(sh) for k, m in turn_solids(float(th)).items() if k in ("별 바퀴", "손잡이 팔")}
                turn = max(turn, *(hit(m, s_) for m in d.values() for s_ in (st["받침판"] - post if abs(th) > AMP - 2.0 else st["받침판"], co)))
                lk = max(lk, *(hit(d["별 바퀴"], m) for m in fwd.values()))
                if abs(th) > AMP - 0.1:           # 기운 채 끝에 다다르면: 멈춤 기둥에 안 겹칠 때까지 되돌린 각
                    f = lambda b: hit(d["별 바퀴"].translate((-O[0], -O[1], 0.0)).rotate((0.0, 0.0, -math.copysign(b, th))).translate((*O, 0.0)), st["받침판"]) <= TOL_V      # noqa: B023
                    back = max(back, 0.0 if f(0.0) else _bis(f, 0.0, 4.0, 10) if f(4.0) else 99.0)
                if z < 0:
                    gap = min(gap, *(float(d["별 바퀴"].min_gap(fwd[i], 20.0)) for i in fwd))
    return turn, max(ang.values()), lk, gap, back


@lru_cache(None)
def window_dip():
    """판 고리가 앞뒤 틈만큼 기울어 앞판에 닿을 때, 앞쪽 모서리가 창 속으로 들어가는 깊이의 최댓값(깎은 모서리 0.4 보다 얕으면 창의 가장자리에 안 걸리고 넘어감). 13자세, 여덟 쪽.
    뒤는 뒤로 다 물러난 핀 고리의 앞면(Z_BASE + L1 - L0)이 막음"""
    co, low, worst = cover_asm(), Z_BASE + L1 - L0, 0.0
    for th in np.linspace(-AMP, AMP, 13):
        ps = poses(float(th))
        for i in (q for q in IDS if q % 2 == 0):
            m, c = link_solids({i: ps[i]})[LINK[i]], (O[0] + ps[i][0], O[1] + ps[i][1], (F0 + F1) / 2)
            for az in range(0, 360, 45):
                def rest(t):
                    q = up(tilt_solid(m, t, az, c), -1.0)                                  # noqa: B023
                    return up(q, _bis(lambda z: hit(up(q, z), co) > 1e-3, 0.0, 3.0, 9))      # noqa: B023  앞판에 막 닿은 자리
                t = _bis(lambda t: rest(t).bounding_box()[2] < low, 0.0, 0.2, 8)
                worst = max(worst, rest(t).bounding_box()[5] - Z_TOP)
    return worst


def under_arm(d0, d1, dh=0.0, n=60):
    """옆에서 본 끼임: 앞판에 누운 손가락(지름 d0)을 손잡이 팔의 아래 모서리가 옆에서 와서 누름. 팔 뒷면과 앞판 사이 틈이 ARM0 - C1 + dh. 공통 셈법과 같은 식(가상 일, 벌어진 각의 마찰, 굳는 손가락)으로 d1 까지 누르는 힘. 팔이 가장 느린 가운데 통 바로 바깥에서"""
    H, F, arm = ARM0 - C1 + dh, 1e9, (RH + KLOBE) / HUB_R
    if H >= d1:
        d_low = max(d1, H)
        if H >= d1 and d_low > d1:
            return 0.0                            # 그만큼 눌리기 전에 팔이 위로 넘어감
    for d in np.linspace(d0, d1, n)[1:]:
        a = math.asin(max(-1.0, min(1.0, (H - d / 2) / (d / 2))))                         # 닿는 점이 손가락 가운데보다 얼마나 앞인지
        ang = math.pi / 2 - a
        if ang > math.pi / 2:
            continue                              # 두 면이 90도 넘게 벌어져 밀려남
        x = (d0 - d) / (d0 - d1)
        F = min(F, HAND * arm / (x * x * (math.cos(a) + max(MU_MIN, math.tan(ang / 2)) * math.sin(a))))
    return F if F < 1e9 else 0.0


@lru_cache(None)
def hold_parts():
    """안 빠짐: (노는 만큼 갔을 때의 겹침 최대, {무엇: 더 가면 겹치는 부피의 최솟값}). 다섯 자세"""
    st, free, out = statics(), 0.0, {}
    low = lambda k, vs: out.__setitem__(k, min([out.get(k, 1e9)] + list(vs)))              # noqa: E731
    co, ba, far = st["앞판"], st["받침판"], Z_TOP - F1
    for th in np.linspace(-AMP, AMP, 5):
        m = movers(float(th))
        a = (float(th) + LEV0) * DEG
        out_ = lambda s, d=0.0: (-s * math.sin(a), s * math.cos(a), d)                     # noqa: E731,B023  가로 꼬치가 뻗은 쪽(+ 가 넣는 구멍 쪽)
        free = max(free, hit(up(m["별 바퀴"], AX - 0.02), co), hit(up(m["손잡이 팔"], -AX + 0.02), co), *(hit(up(m[k], far - 0.02), co) for k in CHAIN if k.startswith("판")))
        J = joints(float(th))
        for i in IDS:
            k = LINK[i]
            if i % 2 == 0:
                low("판 고리를 앞으로(앞판)", (hit(up(m[k], z), co) for z in (0.8, 1.5, 3.0)))
            else:
                nb = [up(m[LINK[j]], far) for j in (i - 1, i + 1) if j in LINK and abs(j) < 5]
                low("핀 고리와 추를 앞으로(판 고리가 앞판에 닿은 채)", (sum(hit(up(m[k], z), q) for q in nb) for z in (1.2, 2.0, 3.0)))
                x, y, _ = poses(float(th))[i]
                u = np.array([x, y]) / math.hypot(x, y) if abs(i) < 5 and y > 0 else np.array([math.copysign(1.0, x), 0.0])
                low("핀 고리와 추를 밖으로(받침판의 테와 골)", (hit(m[k].translate((*(u * s), 0.0)), ba) for s in (4.0, 6.0)))
                if abs(i) == 5 or max(J[i][1], J[i + 1][1]) < -5.0:
                    low("가닥의 핀 고리와 추를 안으로(골의 안쪽 벽)", (hit(m[k].translate((*(u * -s), 0.0)), ba) for s in (5.0, 7.0)))
        low("별 바퀴를 앞으로(앞판)", (hit(up(m["별 바퀴"], z), co) for z in (0.4, 1.0, 2.0)))
        low("손잡이 팔을 뒤로(앞판의 통)", (hit(up(m["손잡이 팔"], -z), co) for z in (0.4, 1.0, 2.0)))
        low("손잡이 팔을 앞으로(가로 꼬치)", (hit(up(m["손잡이 팔"], z), m["가로 꼬치"]) for z in (0.6, 1.0, 2.0)))
        low("가로 꼬치가 앞으로(굴대)", (hit(up(m["가로 꼬치"], z), m["별 바퀴"]) for z in (0.6, 1.0, 2.0)))
        low("가로 꼬치를 넣은 쪽으로 도로(빗장 꼬치)", (hit(m["가로 꼬치"].translate(out_(s)), m["빗장 꼬치"]) for s in (1.0, 2.0, 5.0)))
        low("가로 꼬치를 반대쪽으로(통의 막힌 끝)", (hit(m["가로 꼬치"].translate(out_(-s)), m["손잡이 팔"]) for s in (0.6, 1.0, 2.0)))
        low("빗장 꼬치를 뒤로(손잡이 팔의 막힌 바닥)", (hit(up(m["빗장 꼬치"], -z), m["손잡이 팔"]) for z in (0.4, 1.0, 2.0)))
    return free, out


@lru_cache(None)
def finger_scan():
    """손가락(지름 16, 끝 15 mm)이 손잡이를 감쌀 자리와 다른 것 사이의 가장 가까운 거리, 그리고 손잡이와 한 몸으로 도는 팔의 판까지의 거리(따로)"""
    best, who, own = 99.0, "", 99.0
    st = statics()
    for th in np.arange(-AMP, AMP + 0.1, 3.0):
        c = pol(RH, float(th) + LEV0, O)
        fz = _cyl(FING_D / 2, KNOB_TOP - FING_L, KNOB_TOP, *c, 48)
        d = {**turn_solids(float(th)), **st}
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


def _reach(part, of=2, dz=1.0):
    """실제 입체에 지름 REACH_D 공(가는 손가락 끝이 눌린 것: 더 굵은 손가락은 어떤 기울기로도 이 공이 간 데까지만 감)을 바깥에서 굴려 넣어 봄(n218 의 셈): (살펴본 자세 수, {속 부품: 공이 다가간 가장 가까운 거리}, 손잡이 팔에 닿은 자세 수: 셈이 도는지 보는 대조)"""
    r = REACH_D / 2
    win = box(*body_plan().bounds).buffer(18.0, join_style=2)
    zc = np.array(sorted({*np.arange(-1.0, HUB + 6.0, dz)} | {Z_BASE - 0.01, Z_STEP + 0.01, L1 - 0.01, F1 - 0.01, W0 + 0.01, W1 - 0.01, Z_TOP + 0.01, C1 - 0.01, BORE1 - 0.01, ARM0 + 0.01, ARM1 - 0.01}))      # 면 바로 안쪽도 꼭 자름
    near, seen_ = {}, 0
    ths = np.linspace(-AMP, AMP, 13)[part::of]
    lay = lambda ms: [unary_union([K.D.man_slice(m, float(z)).intersection(win) for m in ms]).buffer(0).simplify(0.02) for z in zc]   # noqa: E731
    still = lay(list(statics().values()))
    for th in ths:
        d = movers(float(th))
        inner = {"체인과 추": lay([d[a] for a in CHAIN]), "별 바퀴": lay([d["별 바퀴"].trim_by_plane((0.0, 0.0, -1.0), -Z_TOP)]), "손잡이 팔": lay([d["손잡이 팔"]])}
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
    return len(ths), near, seen_


for _k in range(2):
    globals()[f"reach_{_k}"] = lambda k=_k: _reach(k)


def chain_plans(ps):
    """고리들의 앞모습(조립 좌표): {번호: 윤곽}"""
    g = lambda i: weight_plan(i)[0].union(weight_plan(i)[1]) if abs(i) == 5 else stad(HOLE_L if i % 2 == 0 else PB, RE)      # noqa: E731
    return {i: at_o(put(g(i), ps[i][2] / DEG, ps[i][:2])) for i in ps}


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때(3도마다) 앞판의 살과 손잡이 팔에 안 가린 몫의 평균: 체인(고리와 추), 별의 이(골 바닥 바깥), 별 바퀴 전체, 체인이 가장 가릴 때"""
    out = []
    for th in np.arange(-AMP, AMP + 0.1, 3.0):
        cov = cover_plan().union(put(lever_plan(), float(th) + LEV0, O))
        w = put(wheel_plan(), float(th), O)
        out.append([1.0 - g.intersection(cov).area / g.area for g in (unary_union(list(chain_plans(poses(float(th))).values())), w.difference(circ(STAR_IN + 1.0, O)), w, w.difference(circ(HUB_R, O)))])
    q = np.array(out)
    return dict(zip(("체인", "별의 이", "별 바퀴", "통 바깥"), q.mean(0).tolist()), low=float(q[:, 0].min()))


ASM_TH = 0.0                                      # 조립하는 자세


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(ASM_TH), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])                           # noqa: E731
    way = lambda m, oth, zs: max(most(up(m, z), oth) for z in zs)                          # noqa: E731
    cur = [st["받침판"]]
    for nm in [LINK[i] for i in IDS if i % 2] + ["별 바퀴"] + [LINK[i] for i in IDS if i % 2 == 0]:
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
    a = (ASM_TH + LEV0) * DEG
    out.append(("가로 꼬치(통의 열린 옆구멍으로)", max(most(mv["가로 꼬치"].translate((-float(x) * math.sin(a), float(x) * math.cos(a), 0.0)), cur) for x in np.arange(0.0, 60.1, 2.0))))
    cur.append(mv["가로 꼬치"])
    out.append(("빗장 꼬치", way(mv["빗장 꼬치"], cur, np.arange(0.0, 30.1, 1.0))))
    return out


@lru_cache(None)
def wrong_way():
    """손잡이 팔을 팔각의 다른 일곱 쪽으로 끼우려 할 때 굴대와 겹치는 부피의 최솟값(0 이면 틀리게도 들어감)"""
    pin = wheel_local().rotate((0.0, 0.0, -LEV0))
    return min(hit(lever_local().rotate((0.0, 0.0, 45.0 * k)), pin) for k in range(1, 8))


# ═════════════════ 손 힘 ═════════════════
@lru_cache(None)
def effort_rows():
    """시간 흉내의 돌림힘을 손잡이 힘으로 고친 것(굴대 마찰과 손잡이 팔 무게까지): dict(load 짐 추에 1 N {마찰: 오차 없는 것}, fat 같은 것의 오차 일곱 가지 최댓값, right 반대쪽 추에 1 N, free 짐 없이, none 무게도 없이, side 마찰 0.5 에서 비스듬히(오차 없는 것), tip 맨 끝, fast 1초 두 바퀴, fastfat 그 오차 최댓값)"""
    L, R_, F_, Z_, Q_ = slow_load(), slow_right(), slow_free(), slow_none(), quick_free()
    nom, mx = lambda t: {m: float(v[0]) for m, v in t.items()}, lambda t: {m: float(max(v)) for m, v in t.items()}      # noqa: E731
    a, r, f, z, q = (hand_table(x) for x in (L, R_, F_, Z_, Q_))
    return dict(load=nom(a), fat=mx(a), right=mx(r), free=nom(f), freefat=mx(f), none=mx(z), side={w: float(hand_table(L, w)[0.5][0]) for w in PUSH_WAYS if w != "곧게"}, tip=float(hand_table(L, "곧게", True)[0.5][0]), fast=nom(q), fastfat=mx(q))


def chain_locks():
    """체인이 잠기는지: 마찰과 오차마다 (바퀴가 손보다 가장 뒤처진 각, 두 추가 오르내린 거리의 최솟값, 굴대 마찰까지 넣은 손 힘). 잠기면 뒤처진 각이 계속 커지고 추가 덜 움직임"""
    r = slow_load()
    return {m: (max(float(r["lag"][i].max()) for i, q in enumerate(r["scen"]) if q[2] == m), min(float(r["lift"][i].min()) for i, q in enumerate(r["scen"]) if q[2] == m)) for m in MU_SLOW}


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
cover_make = lru_cache(None)(lambda: _flat(cover_asm()))
wheel_make = lru_cache(None)(lambda: _flat(wheel_local()))
lever_make = lru_cache(None)(lambda: _flat(lever_local()))
plate_make = lru_cache(None)(lambda: _flat(plate_local()))
loop_make = lru_cache(None)(lambda: _flat(loop_local()))
load_make = lru_cache(None)(lambda: _flat(weight_local(-5)))
bal_make = lru_cache(None)(lambda: _flat(weight_local(5)))

PARTS = [
    dict(file="227-base.stl", label="받침판(체인이 지나는 골이 파인 상자)", count=1, make=base_make, pose="평평한 뒷면을 바닥에 놓고 벽이 위로 서게 뽑아요"),
    dict(file="227-cover.stl", label="앞판(좁은 창이 많이 뚫린 덮개)", count=1, make=cover_make, pose="평평한 뒷면을 바닥에 놓고 둥근 통이 위로 서게 뽑아요"),
    dict(file="227-wheel.stl", label="별 바퀴(이가 여섯인 체인 풀리와 굵은 굴대)", count=1, make=wheel_make, pose="별 모양 판을 바닥에 놓고 굴대가 위로 서게 뽑아요"),
    dict(file="227-lever.stl", label="손잡이 팔(굵은 손잡이가 선 판)", count=1, make=lever_make, pose="넓은 판을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
    dict(file="227-plate.stl", label="판 고리(구멍이 둘 난 길쭉한 판)", count=5, make=plate_make, pose="눕혀서 뽑아요. 다섯 개를 한꺼번에 뽑아도 돼요"),
    dict(file="227-loop.stl", label="핀 고리(핀이 둘 선 길쭉한 판)", count=4, make=loop_make, pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요. 네 개를 한꺼번에 뽑아도 돼요"),
    dict(file="227-load.stl", label="짐 추(핀이 하나 선 큰 토막)", count=1, make=load_make, pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="227-balance.stl", label="반대쪽 추(핀이 하나 선 작은 토막)", count=1, make=bal_make, pose="평평한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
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
LIFT_TXT, TURN_TXT, LASH_TXT = 83, 120, 3         # 글에 적은 값: 짐 추가 오르내리는 거리(mm), 끝에서 끝까지 도는 각, 헛도는 각. 잰 값과 맞는지 검사

GUIDE = dict(
    principle="체인은 고리를 줄줄이 이은 줄이고, 체인 풀리는 그 체인을 거는 바퀴예요. 이 체인은 두 가지 고리를 번갈아 이었어요. 판 고리는 앞쪽에, 핀 고리는 뒤쪽에 있어요. "
              "두 고리가 앞뒤로 어긋나 있어서, 앞쪽 줄에서는 판 고리와 판 고리 사이가 비어요. 그 빈틈으로 별 바퀴의 뾰족한 이가 쏙 들어가요. 판 고리는 이와 이 사이의 평평한 골에 누워요. "
              "그래서 바퀴를 돌리면 이가 판 고리의 끝을 밀고, 체인이 미끄러지지 않고 따라와요. 한쪽 끝의 추가 올라가면 반대쪽 끝의 추는 내려가요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "5번까지는 책상에서 해요. 그림은 어디에 올지 보이게 뒤판 위에 그렸어요. 받침판을 책상에 눕혀요. 핀 고리 네 개를 골(움푹 파인 길)에 놓아요. 핀이 위를 봐요. 두 개는 둥근 데의 왼쪽 위와 오른쪽 위에, 두 개는 그 아래 왼쪽과 오른쪽의 곧은 골에 놓아요. 큰 짐 추는 왼쪽 골에, 작은 반대쪽 추는 오른쪽 골에 놓아요. 두 추는 핀이 위쪽 끝이에요.",
        "별 바퀴를 한가운데에 놓아요. 굴대(가운데에서 도는 굵은 기둥)가 위를 봐요. 받침판에 선 굽은 토막이 별 바퀴의 굽은 구멍 한가운데로 들어와야 해요. 이때 별 바퀴에 새겨진 짧은 줄이 맨 위에 와요. 이 토막이 나중에 바퀴를 두 끝에서 멈추게 해요.",
        "판 고리 다섯 개로 체인을 이어요. 하나는 맨 위 골에 눕히고 두 구멍을 양옆 핀에 끼워요. 두 개는 그 왼쪽과 오른쪽 골에 눕혀 끼워요. 남은 두 개는 아래쪽에 세워서 핀 고리와 추를 이어요. 핀이 구멍에 안 맞으면 핀 고리를 조금씩 밀어 맞춰요. 뻑뻑하면 구멍을 사포로 다듬어요.",
        f"앞판의 둥근 통에 굴대를 끼우며 앞판을 덮어요. {SK_PEG} mm 꼬치 {len(H_PEG)}개를 앞판의 작은 구멍에 하나씩 꽂아요. 받침판 뒷면까지만 밀어 넣어요. 그러면 앞으로 11 mm쯤 남아요. 이제 통째로 들어도 속이 안 쏟아져요.",
        f"통째로 들어 뒤판 앞에 대요. 꼬치를 {'·'.join(H_PEG)} 구멍에 맞춰요. 꼬치를 하나씩 밀어 뒤판 뒤로 2 mm 나오게 해요. 앞으로도 3 mm쯤 남아요.",
        f"앞으로 나온 굴대에 손잡이 팔을 끼워요. 굴대는 여덟 면 가운데 한 면만 더 깎여 있어서 한 방향으로만 들어가요. 손잡이가 아래로 오면 맞아요. 가운데 통의 옆 구멍에 {SK_X} mm 꼬치 1개를 넣고, 남은 꼬치로 눌러 끝까지 밀어요. "
        f"통 앞면의 작은 구멍에 {SK_K} mm 꼬치 1개를 꽂아요. 이 꼬치가 빗장이 되어 가로 꼬치가 도로 못 나와요. 그래서 손잡이 팔도 안 빠져요.",
        f"손잡이를 시계 쪽으로 천천히 돌려요. 왼쪽의 짐 추가 올라가고 오른쪽의 반대쪽 추가 내려가요. 거꾸로 돌리면 짐 추가 내려가요. 끝에서 끝까지 {TURN_TXT}도 돌고, 짐 추는 {LIFT_TXT} mm쯤 오르내려요. "
        f"앞판의 창으로 이가 판 고리 사이에 들어갔다가 빠져나오는 것을 봐요. 돌리는 쪽을 바꾸면 틈 때문에 {LASH_TXT}도쯤 헛돌아요. 뻑뻑하면 억지로 돌리지 말고 앞판을 빼서 고리 구멍과 골을 사포로 다듬어요.",
    ],
    ask=["바퀴의 이는 여섯이에요. 바퀴를 한 바퀴 다 돌릴 수 있다면 판 고리는 몇 개나 지나갈까요?",
         "판 고리와 핀 고리가 앞뒤로 어긋나지 않고 한 줄에 있다면 이가 들어갈 자리가 있을까요?",
         "벨트(미끄러질 수 있는 띠) 대신 체인을 쓰면 무엇이 좋을까요? 자전거를 떠올려 봐요."],
    simplify=[
        f"고리 수를 17개에서 11개로 줄였어요. 모델은 1을 {SC:.0f} mm로 키웠어요. 마디가 도는 원의 반지름은 {RJ:.0f} mm, 마디와 마디 사이는 {PA:.1f} mm와 {PB:.1f} mm예요. 이 비율과 이 여섯, 바퀴가 도는 각({TURN_TXT}도)은 모델과 같아요. 바퀴 위에 걸리는 고리도 같고, 아래로 늘어진 가닥만 짧아요.",
        "모델에서는 핀 고리의 옆판이 앞뒤로 두 장이에요. 여기서는 뒤쪽 한 장에 핀 둘을 세웠어요. 앞쪽 옆판을 빼니 이와 골이 앞에서 다 보여요. 고리가 앞으로 빠지는 것은 앞판이 막아요. 양 끝의 핀 고리는 추와 한 몸으로 뽑아요.",
        f"이의 끝은 모델 비율대로면 반지름이 {M_TIP * SC:.1f} mm인데, 끝이 너무 얇아서 {max(math.hypot(*q) for q in star_plan().exterior.coords):.1f} mm로 줄이고 둥글렸어요. 골은 판 고리보다 한쪽에 {GAP:g} mm씩 넓어요. 조금 굵거나 가늘게 뽑혀도 이가 걸리지 않게 하려고요.",
        "플라스틱 추는 몇 그램이라 가벼워요. 그래서 추의 무게가 체인을 팽팽하게 당겨 주기를 기다리지 않아요. 받침판의 골이 고리를 바깥에서 감싸서 체인이 이에서 벗겨지지 않아요. 내려가는 추도 이가 고리를 차례로 밀어서 내려가요. 모델에는 이 골과 상자가 없어요.",
        "앞판의 살이 체인을 조금 가려요. 이가 고리 사이로 들어가는 자리에 손가락이 끼지 않게 하려고 덮었어요. 창은 손가락이 못 들어가게 좁아요. 모델에는 손잡이가 없어서 손잡이 팔과, 바퀴를 두 끝에서 멈추는 굽은 토막도 더했어요.",
    ],
    note="여덟 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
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
JOBS = (("slow_load", "quick_free", "stress_rows", "fem_twice"), ("slow_right", "slow_none", "slow_upside"), ("slow_free", "sim_solid"), ("sim_proof", "run_solid", "anchor_pull", "nominal_overlaps"), ("tilt_hits", "window_dip"), ("reach_0",), ("reach_1",),
        tuple(f"pinch_{k}" for k in NIPS), ("hold_parts", "finger_scan", "seen", "stop_solid", "assembly_path", "walls", "wrong_way"))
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
    T = GUIDE["steps"]
    x0, y0, x1, y1 = body_plan().bounds
    add("자리: 꼬치가 뒤판 구멍에, 바닥판 위, 뒤판의 좌우 안, 손잡이 팔은 늘 앞판 위", all(K.name_of(*K.hole(h)) == h for h in H_PEG) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y0 > K.BASE_TOP and y1 <= K.BOARD_Y[1]
        and unary_union([put(lever_plan(), a, O) for a in np.arange(LEV0 - AMP, LEV0 + AMP + 1, 2.0)]).difference(body_plan()).area < 1e-6,
        f"별 바퀴의 축 ({O[0]:.0f}, {O[1]:.0f}) mm. 꼬치 {'·'.join(H_PEG)}. 배율은 한 단위에 {SC:.1f} mm(3D 모델은 50). 받침판 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 윗변은 {K.BOARD_Y[1]:g})")
    v, w_, bite, n = run_solid()
    ja, jb = joints(-AMP), joints(AMP)
    lift = ja[I0][1] - jb[I0][1]
    ch = [math.dist(J[i], J[i + 1]) for J in (ja, jb, joints(17.0)) for i in range(I0, I1)]
    add("원본과 같은 움직임: 이 여섯, 고리 둘에 60도, 마디 사이의 비, 시계 쪽으로 돌면 왼쪽 짐이 올라감(실제 입체를 식대로 놓아 봄)",
        abs(M_AL + M_BE - math.pi / 3) < 1e-4 and abs(lift / SC - M_LIFT) < 0.003 and lift > 0 and max(abs(c - (PA if k % 9 % 2 == 0 else PB)) for k, c in enumerate(ch)) < 1e-6 and v <= TOL_V and bite > TOL_V,
        f"마디 사이 {PA:.2f}, {PB:.2f} mm(둘의 비 {PB / PA:.3f}, 설계표 {0.2759 / 0.2208:.3f}). 바퀴 {2 * AMP:.0f}도에 짐이 {lift:.1f} mm(한 단위로 {lift / SC:.3f}, 설계표 {M_LIFT:.3f}). {n}자세에서 겹침 최대 {v:.4f} 세제곱 mm {w_ if v > 1e-6 else ''}. 별 바퀴만 6도 더 돌리면 판 고리에 늘 {bite:.0f} 세제곱 mm 넘게 파고듦(정말 이가 골에 물려 있음)")
    pf = sim_proof()
    add("시간 흉내의 셈이 맞는지: 마찰 없이 짐 1 뉴턴을 올릴 때 손이 한 일이 짐이 얻은 일과 같고, 걸음을 반으로 줄여도 같은 힘", abs(pf[0] / PROOF_W() - 1) < 0.05 and abs(pf[1] / PROOF_W() - 1) < 0.05 and abs(pf[2] / pf[3] - 1) < 0.1,
        f"손이 한 일 {pf[0]:.1f}, 걸음을 반으로 줄이면 {pf[1]:.1f}, 짐과 두 추가 얻은 일 {PROOF_W():.1f} 뉴턴밀리미터. 마찰 0.5 에서 가장 큰 돌림힘 {pf[2]:.1f}, 반 걸음 {pf[3]:.1f}")
    so = sim_solid()
    add("시간 흉내: 고리 열하나가 핀·골·이에 실제로 닿으며 움직일 때 두 추가 오르내리고, 그 자세의 실제 입체가 안 겹침", so[0] <= TOL_V and abs(so[3] - LIFT_TXT) <= 2 and abs(so[4] - LASH_TXT) <= 0.6 and f"{LIFT_TXT} mm쯤" in T[7] and f"{LASH_TXT}도쯤 헛돌" in T[7] and TURN_TXT == 2 * AMP,
        f"마찰 0.5, 짐 없이 {so[2]}자세: 윤곽을 {SHRINK:g} mm 홀쭉하게 한 입체끼리의 겹침 최대 {so[0]:.4f} 세제곱 mm {so[1] if so[0] > 1e-6 else ''}(흉내에서는 닿은 자리가 {slow_free()['pen'][0]:.3f} mm 까지 눌려서 그만큼 뺌). 짐 추가 오르내린 거리 {so[3]:.1f} mm(식 {lift:.1f}). {SWEEP:g}도까지(멈춤 기둥 너머까지) 봄. 방향을 바꾸면 바퀴가 {so[4]:.2f}도 헛돈 뒤 짐 추가 따라옴. 고리가 식의 자리에서 벗어난 거리 최대 {so[6]:.1f} mm(틈만큼)")
    nn, nu_ = slow_none(), slow_upside()
    nu5, nu7 = (min(float(nu_["lift"][i].min()) for i, q in enumerate(nu_["scen"]) if (q[2] <= 0.5) == b) for b in (True, False))
    add("추의 무게에 맡기지 않음: 모든 무게가 없다고 쳐도, 거꾸로 뒤집어 체인이 늘어져도 이가 밀고 골이 이끄는 것만으로 두 추가 오르내림", min(float(nn["lift"].min()), nu5) > 0.95 * lift, f"마찰 0.2, 0.5, {LOCK_NEED:g}, 0.85 와 오차 일곱 가지({len(nn['scen'])}경우)에서 두 추가 오르내린 거리의 최솟값 {float(nn['lift'].min()):.1f} mm(식 {lift:.1f}), 모든 무게를 위로 걸면(뒤집음) 마찰 0.2·0.5 와 오차 일곱 가지에서 {nu5:.1f} mm(마찰 {LOCK_NEED:g} 에서는 {nu7:.1f}, 판정에는 안 넣은 참고 값). 체인이 이에서 벗겨지거나 건너뛰면 이 값이 줄어듦")
    ss = stop_solid()
    add("두 끝에서 멈춤 기둥에 닿음", all(a <= TOL_V and b > 0.3 for a, b in ss) and float(slow_free()["room"][0]) > 0, "시계 쪽 끝, 반대쪽 끝: " + "; ".join(f"닿은 자리의 겹침 {a:.4f}, 0.5도 더 가면 {b:.1f} 세제곱 mm 파고듦" for a, b in ss) + f". {SWEEP:g}도까지 더 가도 추는 골 바닥에서 {float(slow_free()['room'][0]):.1f} mm 떨어짐(오차 없을 때)")
    se = seen()
    add("보이는 몫: 앞에서 체인(고리와 추)과 별의 이가 평균 50퍼센트 이상 앞판의 살과 손잡이 팔에 안 가림", min(se["체인"], se["별의 이"]) >= 0.5,
        f"3도마다 41자세의 평균: 체인 {100 * se['체인']:.0f}(가장 가릴 때 {100 * se['low']:.0f}), 별의 이 {100 * se['별의 이']:.0f}퍼센트. 별 바퀴 전체는 {100 * se['별 바퀴']:.0f}퍼센트(가운데는 굴대 통과 손잡이 팔의 통 뒤. 통 바깥만 치면 {100 * se['통 바깥']:.0f}). 창의 폭 {SLOT_W:g} mm, 창 {len(windows())}개")
    rc = [reach_0(), reach_1()]                                                            # noqa: F821
    near = {k: min(r[1][k] for r in rc) for k in rc[0][1]}
    add("창으로 가는 손가락 끝(지름 7.5 공)이 속의 움직이는 부품에 안 닿음(실제 입체에 공을 굴려 넣어 봄: 어디든 닿는 곳 0)", min(near.values()) > 0.3 and SLOT_W < REACH_D and sum(r[2] for r in rc) == sum(r[0] for r in rc),
        f"{sum(r[0] for r in rc)}자세. 공이 가장 가까이 간 거리: " + ", ".join(f"{k} {q:.1f} mm" for k, q in near.items()) + ". 같은 셈으로 밖에 있는 손잡이 팔에는 모든 자세에서 닿음(셈이 도는지 보는 대조). 그래서 손이 닿는 움직이는 부품은 손잡이 팔 하나뿐")
    cl, dl = chain_locks(), drive_locks()
    good = [m for m, (_, q) in cl.items() if q > 0.95 * lift]
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상, 뽑기 오차 일곱 가지와 손잡이 맨 끝만 비스듬히 미는 것까지", min(max(good, default=0.0), *dl.values()) >= LOCK_NEED and all(m in good for m in MU_SLOW if m <= 0.85),
        f"체인(짐 1 뉴턴, 모든 접촉에 같은 마찰, 두 방향): " + ", ".join(f"마찰 {m:g} 에서 두 추가 오르내린 거리 {q:.1f} mm·바퀴가 손보다 뒤처진 각 {a:.1f}도" for m, (a, q) in cl.items()) + f". 살펴본 가장 큰 마찰 {max(good, default=0.0):g} 까지 안 잠김. 굴대가 앞판의 통에서 잠기는 마찰: " + ", ".join(f"{k} {q:.2f}" for k, q in dl.items()))
    gp = [min(POST[0] - SLOT[0], SLOT[1] - POST[1]) - 2 * e - abs(d) - CLR for e, d in FAT]
    add("통통하게도 홀쭉하게도 뽑혀도 움직임(모든 윤곽이 한쪽으로 0.3 mm 통통·홀쭉, 축이 골에서 0.3 mm 위아래, 0.2 mm 씩 겹침)", all(float(r["lift"].min()) > 0.95 * lift for r in (slow_load(), slow_free(), slow_right(), quick_free())) and min(gp) > 0,
        "오차마다 짐 1 뉴턴·마찰 0.5 에서 바퀴를 돌리는 손 힘: " + ", ".join(f"윤곽 {e:+g}·축 {d:+g} 에서 {q:.2f}" for (e, d), q in zip(FAT, hand_table(slow_load())[0.5])) + f" 뉴턴. 멈춤 기둥이 굽은 구멍 옆벽과 남기는 틈(굴대 놀음까지 뺀 것) 최소 {min(gp):.2f} mm. 굴대 구멍은 양쪽이 0.09 mm 씩 통통해도 들어가고, 그보다 통통하면 사포로 다듬으라고 학생 글에 적음")
    v1, w1, n1 = nominal_overlaps()
    add("겹침 0: 서 있는 것끼리, 움직이는 것끼리, 움직이는 것과 서 있는 것", v1 <= TOL_V, f"{n1}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1 if v1 > 1e-6 else ''}(움직이는 것끼리는 위의 {n}자세)")
    tt = tilt_hits()
    add("놀음: 틈만큼 가장 나쁘게 기울고 비켜도 별 바퀴가 핀 고리·추·받침판·앞판에 안 걸림", tt[0] <= TOL_V and tt[2] <= TOL_V and tt[3] > 0.3 and SEAT < BORE_TILT and tt[4] < 2.0 and window_dip() < 0.4,
        f"별 바퀴가 기우는 각 {SEAT / DEG:.2f}도(앞뒤 틈이 먼저 닫힘. 구멍이 굴대에 걸리는 각은 {BORE_TILT / DEG:.2f}도), 겹침 {tt[0]:.4f}. 추는 앞으로 {tt[1]:.1f}도까지 기울고, 앞으로 나온 핀 고리와 추에서 별 바퀴까지 가장 가까울 때 {tt[3]:.2f} mm(겹침 {tt[2]:.4f}). 두 끝에서는 기운 별 바퀴가 멈춤 기둥에 {tt[4]:.2f}도 먼저 닿을 뿐 끼이지 않음. 기운 판 고리의 앞 모서리가 앞판의 창으로 들어가는 깊이 {window_dip():.2f} mm(깎은 모서리 0.4 보다 얕아 창 가장자리에 안 걸림)")
    fr, hp = hold_parts()
    add("안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", hp and fr <= TOL_V and min(hp.values()) > 0.3, f"노는 만큼만 갔을 때 겹침 {fr:.4f}. 더 가면 걸림(겹치는 부피의 최솟값, 세제곱 mm): " + ", ".join(f"{k} {q:.1f}" for k, q in hp.items())
        + f". 앞판과 받침판은 꼬치 {len(H_PEG)}개가 잡음. 빗장 꼬치를 앞으로 미는 부품은 없음(가로 꼬치는 옆으로만 밂)")
    ef, lim = effort_rows(), HAND / 1.5
    say_ = lambda q: ", ".join(f"마찰 {m:g} 에서 {x:.2f}" for m, x in q.items())            # noqa: E731
    add(f"추 하나에 1 뉴턴 짐이 걸려도 손 10 뉴턴의 1.5배 여유(마찰 0.5 까지 {lim:.2f} 뉴턴 아래, 뽑기 오차까지), 마찰 {LOCK_NEED:g} 에서도 오차까지 10 뉴턴의 1.1배 여유, 15도 비스듬히 밀면 10 뉴턴 아래", max(q for t in (ef["fat"], ef["right"], ef["freefat"]) for m, q in t.items() if m <= 0.5) <= lim and max(q for t in (ef["fat"], ef["right"], ef["freefat"]) for m, q in t.items() if m <= LOCK_NEED) <= HAND / 1.1 and ef["tip"] <= lim and max(ef["side"].values()) <= HAND,
        "시간 흉내의 가장 큰 순간 값에 굴대 마찰과 손잡이 팔 무게를 더함. 짐 추에 1 뉴턴: " + say_(ef["load"]) + " 뉴턴(오차 일곱 가지 최댓값 " + say_(ef["fat"]) + "). 반대쪽 추에 1 뉴턴(오차 최댓값): " + say_(ef["right"]) + ". 마찰 0.5 에서 비스듬히 밀면 " + ", ".join(f"{k} {q:.2f}" for k, q in ef["side"].items()) + f", 손잡이 맨 끝만 밀면 {ef['tip']:.2f}. 짐이 없으면 " + say_(ef["free"]) + " 뉴턴")
    add(f"1초에 두 바퀴의 빠르기로 오가도 돌아감(부품 무게와 빨라짐까지, 여유는 마찰 0.5 에서 5배·{LOCK_NEED:g} 에서 1.1배 이상. 마찰 0.5 까지는 뽑기 오차 일곱 가지에서도)", all(HAND / q >= {0.5: 5.0, LOCK_NEED: 1.1}.get(m, 1.5) for t in (ef["fast"], {m: q for m, q in ef["fastfat"].items() if m <= 0.5}) for m, q in t.items()), say_(ef["fast"]) + " 뉴턴(뽑기 오차 일곱 가지의 최댓값은 " + say_(ef["fastfat"]) + f"). 오차와 마찰 {LOCK_NEED:g} 이 겹치면 이렇게 빠를 때 고리가 비스듬히 서서 잠깐 뻑뻑해질 수 있음(판정에는 안 넣은 참고 값, 천천히 돌리면 안 걸림). 도는 것의 무게 " + f"{masses()[1][0]:.0f} 그램, 고리 열하나 " + f"{sum(q[0] for q in masses()[0]):.0f} 그램(속이 꽉 찬 것으로 셈)")
    sr = stress_rows()
    add(f"부러지지 않음: 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래. 속 채움은 안 치고 벽 4겹과 위아래 껍데기만 셈(굴대는 속 구멍 둘레 벽까지)", all(a <= b for _, a, b in sr),
        "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in sr) + f". 유한 요소의 한 변은 {FEM_H:g} mm(두 배로 성기게 풀면 1 뉴턴마다 구멍 끝 {fem_twice()[0]:.3f}, 이끝 {fem_twice()[1]:.2f}). 부딪칠 때 도는 기운 {slam()[0]:.1f} 뉴턴밀리미터. 손이 닿는 움직이는 부품이 손잡이 팔 하나라 다른 손으로 속을 붙잡고 억지로 돌리는 경우는 없음(위의 공 검사). 속에 딴것이 끼었는데 손잡이를 50 뉴턴으로 밀면 이와 핀이 못 버틸 수 있음(학생 글에 억지로 돌리지 말라고 적음)")
    ap_ = anchor_pull()
    add(f"꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {q:.1f}" for k, q in ap_.items()) + f" 뉴턴. 앞판과 받침판을 같은 꼬치 {len(H_PEG)}개가 잡음(가장자리는 둘레 0.5 mm 안쪽으로 맞춘 모든 꼭짓점)")
    fd, fw, own = finger_scan()
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 {TIP_Z:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RH >= 18 and KNOB_TOP <= TIP_Z and fd >= FING_NEED and own > 0,
        f"축에서 {RH:g}, 지름 {2 * KNOB_R:g}(팔과 한 몸), 끝 {KNOB_TOP:g}, 두 끝 사이(3도마다) 가장 가까운 것 {fw} {fd:.1f} mm. 손잡이가 선 팔의 판은 손잡이와 한 몸으로 함께 돌아 손가락과의 거리가 안 변하므로 따로 잼({own:.1f} mm. n178 과 같은 규칙). 가운데 통은 잼")
    top = lambda r: max((q["F"] for q in r.values()), default=0.0)                      # noqa: E731
    say = lambda r: "; ".join(f"{a}~{b} {q['F']:.1f}(손잡이 {q['f']:.1f}도, 벌어진 각 {q['ang']:.0f}도)" for (a, b), q in sorted(r.items(), key=lambda t: -t[1]["F"])) or "없음(0곳)"      # noqa: E731
    PN = {k: globals()[f"pinch_{k}"]() for k in NIPS}
    fats = lambda c: ", ".join(f"윤곽 {e:+g}·축 {d:+g} 에서 {top(PN[f'{c}{i}']):.1f}" for i, (e, d) in enumerate(FAT[1:]))      # noqa: E731
    ua = {k: max(under_arm(*k, dh) for dh in (0.0, 0.3, -0.3)) for k in ((FING_D, SQUEEZE), (10.0, REACH_D))}
    add(f"손가락 끼임(공통 셈법): 손 10 뉴턴으로 돌릴 때 지름 16 손가락을 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 통통·홀쭉·축 오차 여섯 가지에서도", max(top(PN[k]) for k in NIPS if k[0] in "nf") < PINCH_LIM and ua[(FING_D, SQUEEZE)] < PINCH_LIM,
        "윤곽의 1 mm 마다, 0.5도마다, 두 방향. 예외 없음(뺀 자리 0곳). 손이 닿는 움직이는 부품은 손잡이 팔 하나이고, 팔은 늘 평평한 앞판 앞에서만 돌아 닫히는 틈이 없음. 닫히는 짝: " + say(PN["n"]) + ". " + fats("f") + f". 옆에서 보면 앞판에 누운 손가락을 팔의 아래 모서리가 누를 수 있음(앞판과 팔 뒷면 사이 {ARM0 - C1:.2f} mm): 가장 셀 때(통 바로 옆, 틈 오차 0.3 까지) {ua[(FING_D, SQUEEZE)]:.1f} 뉴턴")
    add(f"가는 손가락(지름 10 을 7.5 까지)도 {PINCH_LIM:.1f} 뉴턴 아래, 같은 오차에서도", max(top(PN[k]) for k in NIPS if k[0] in "tg") < PINCH_LIM and ua[(10.0, REACH_D)] < PINCH_LIM, "닫히는 짝: " + say(PN["t"]) + ". " + fats("g") + f". 팔 아래로는 {ua[(10.0, REACH_D)]:.1f}(가는 손가락은 {REACH_D:g} 까지 눌리기 전에 팔 밑으로 빠짐)")
    ap = assembly_path()
    w = max(q for _, q in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없고, 손잡이 팔은 한 방향으로만 들어감", w <= TOL_V and wrong_way() > 3.0, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm. 손잡이 팔을 다른 일곱 쪽으로 끼우려 하면 굴대와 {wrong_way():.0f} 세제곱 mm 넘게 겹침")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90) + ". 나머지 부품은 이보다 얇은 자리가 없음")
    ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and len([k for k in all_solids(0.0) if "꼬치" in k]) == sum(q["count"] for q in SKEWERS) and not any(RINGS.values()) and SK_BACK + SK_PEG <= ARM0 - 5.0 and min(math.dist(K.hole(h), O) for h in H_PEG) > RH + KLOBE + 3.0 and SK_X <= 2 * HUB_R
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 꼬치 수가 표와 같음, 고리 없음", ok, f"{CUT_TXT}. 고정 꼬치는 앞판 앞으로 {SK_BACK + SK_PEG - C1:.1f} mm 나와 손톱으로 뺄 수 있고 손잡이 팔 뒷면과 {ARM0 - SK_BACK - SK_PEG:.2f} mm 떨어짐. 손잡이 팔이 쓸고 가는 원 밖에 있음(축에서 {min(math.dist(K.hole(h), O) for h in H_PEG):.1f} mm 이상, 팔 끝은 {RH + KLOBE:.1f}). 빗장 꼬치도 통 앞으로 나옴")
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
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut_ == used == want and 5 <= len(T) <= 9 and all(h in T[5] for h in H_PEG) and sum(p["count"] for p in PARTS) == 15
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut_} {used}")
    return rows


def PROOF_W():
    """마찰 없는 흉내에서 짐이 얻어야 할 일: 짐 1 N 과 짐 추 쪽 무게가 올라간 만큼에서 반대쪽이 내려간 몫을 뺀 것. 바퀴가 -SWEEP 에서 +SWEEP 까지 간 거리만큼"""
    def h(th):
        ps = poses(th)
        return sum(q[0] * 1e-6 * G_ACC * ps[i][1] for q, i in zip(masses()[0], IDS)) + ps[-5][1]
    return h(-SWEEP) - h(SWEEP)


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "앞판": ("#dbe3ec", "#64748b"), "별 바퀴": ("#fbbf24", "#92400e"), "판 고리": ("#fca5a5", "#991b1b"), "핀 고리": ("#93c5fd", "#1e40af"), "짐 추": ("#c4b5fd", "#5b21b6"), "반대쪽 추": ("#a5f3fc", "#155e75"), "손잡이 팔": ("#86efac", "#166534")}


def kind(k):
    return re.sub(r" \d$", "", k)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def pins_front(ps):
    """핀의 앞모습(조립 좌표)"""
    out = []
    for i in IDS:
        if i % 2:
            x, y, a = ps[i]
            out += [circ(PIN_R, (O[0] + x + s * math.cos(a), O[1] + y + s * math.sin(a)), 32) for s in ((0.0,) if abs(i) == 5 else (-PB / 2, PB / 2))]
    return out


def fronts(th):
    """앞에서 본 모양(별 바퀴·손잡이 쪽)"""
    b = th + LEV0
    a = b * DEG
    q = lambda s: (O[0] - s * math.sin(a), O[1] + s * math.cos(a))                         # noqa: E731
    return {"별 바퀴": put(wheel_plan(), th, O), "굴대": put(key_plan(), b, O), "표시": put(MARK.intersection(star_plan()), th, O), "손잡이 팔": put(lever_plan(), b, O), "통": circ(HUB_R - 0.2, O), "손잡이": circ(KNOB_R, pol(RH, b, O)),
            "가로 꼬치": LineString([q(-SK_X / 2), q(SK_X / 2)]).buffer(K.SKEWER_D / 2, cap_style="flat"), "빗장 꼬치": circ(K.SKEWER_D / 2, q(KEY_Y))}


def base_front():
    return [body_plan().difference(at_o(room_front())), at_o(room_front().difference(room_back())), at_o(room_back()), at_o(post_plan())]


def _inside(f, th):
    ps, q = poses(th), fronts(th)
    g = chain_plans(ps)
    f.path(body_plan(), *COL["받침판"], 1.0)
    f.path(at_o(room_front()), "#fff4e4", COL["받침판"][1], 0.7)
    f.path(at_o(room_back()), "#f3dcbc", COL["받침판"][1], 0.7)
    for i in IDS:
        if i % 2:
            f.path(g[i], *COL[kind(LINK[i])], 1.0)
    f.path(q["별 바퀴"], *COL["별 바퀴"], 1.0, 0.85)
    f.path(at_o(post_plan()), "#e2a86b", COL["받침판"][1], 0.9)
    f.path(q["표시"], "#1e293b", "none", 0)
    f.path(circ(JR, O), "#fde68a", COL["별 바퀴"][1], 0.9)
    for i in IDS:
        if i % 2 == 0:
            f.path(g[i], *COL["판 고리"], 1.0, 0.9)
    for p in pins_front(ps):
        f.path(p, "#3b82f6", "#1e3a8a", 0.9)
    return q


def _cover(f, op=0.8):
    f.path(cover_plan(), *COL["앞판"], 0.8, op)
    f.path(circ(BOSS_R, O).difference(circ(JR + CLR, O)), "#c3cfdc", COL["앞판"][1], 0.9)


def _lever(f, q, op=0.6):
    f.path(q["손잡이 팔"], *COL["손잡이 팔"], 1.1, op)
    for k in ("통", "손잡이"):
        f.path(q[k], "#4ade80", COL["손잡이 팔"][1], 1.1)
    f.path(q["굴대"], *COL["별 바퀴"], 0.9)
    f.path(q["빗장 꼬치"], *SKC, 0.9)


def draw_assembly():
    f = K.Fig(1240, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 손잡이가 한가운데에 있을 때예요. 파란 이름 = 꼬치 구멍. 작은 두 그림은 앞판과 손잡이를 벗겨 본 속이에요.", "s", "start", px=True)
    f.at(420, 625, 2.85)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    q = _inside(f, 0.0)
    _cover(f)
    _lever(f, q)
    for h in H_PEG:
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    ps = poses(0.0)
    at_ = lambda i: (O[0] + ps[i][0], O[1] + ps[i][1])                                     # noqa: E731
    for (px_, py_), tx, ty, s_ in (((0.0, O[1] + RJ + 2), -121, 172, "판 고리"), (at_(-1), -121, 158, "핀 고리"), ((-46.5, O[1]), -121, 122, "바퀴의 이"), ((-40.0, at_(-5)[1] - 18), -121, 60, "짐 추"),
                                   ((40.0, at_(5)[1] - 13), 98, 66, "반대쪽 추"), (pol(RH, LEV0, O), 98, 82, "손잡이"), (pol(24, LEV0, O), 98, 100, "손잡이 팔"), (pol(21, 90.0, O), 98, 158, "멈춤 기둥"), ((57, 134), 98, 138, "앞판")):
        f.label(px_, py_, tx, ty, s_, "start" if tx > 0 else "end")
    f.arc_arrow(O[0], O[1], 50, -65, -115)
    f.text(940, 76, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(945, 625, 2.85)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 66, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(0.0)
    for k in ("받침판", *(LINK[i] for i in IDS), "별 바퀴", *(f"꼬치 {h}" for h in H_PEG), "앞판", "손잡이 팔", "가로 꼬치", "빗장 꼬치"):
        f.path(side_proj(d[k]), *COL.get(kind(k), SKC), 0.9, 0.35 if k in ("앞판", "받침판") else 0.85)
    ky = O[1] - RH
    for px_, py_, tx, ty, s_ in ((52, ky, 72, ky - 12, "손잡이"), (39, O[1] - 24, 72, O[1] - 20, "손잡이 팔"), (26, 36, 50, 36, "앞판"), (14.5, O[1] + 46, 50, O[1] + 48, "별 바퀴"), (13.5, O[1] + 40, 50, O[1] + 36, "판 고리"), (7, O[1] + 34, 50, O[1] + 24, "핀 고리"), (2, 20, 50, 20, "받침판"), (6.5, at_(-5)[1] - 18, 50, 58, "추")):
        f.label(px_, py_, tx, ty, s_, "start")
    for cx, th, t_ in ((150, -AMP, "시계 쪽 끝: 짐 추가 위"), (410, AMP, "반대쪽 끝: 짐 추가 아래")):
        f.at(cx, 935, 1.2)
        _inside(f, th)
        f.text(cx, 712, t_, "t", "middle", px=True)
    pts = [(t, y) for t, y, leg in sim_solid()[5] if abs(t) <= AMP]
    mid = (max(y for _, y in pts) + min(y for _, y in pts)) / 2
    lift_graph(f, 660, 745, 500, 180, [(t, y - mid) for t, y in pts])
    K.notes(f, 985, ["● 그래프는 고리마다 틈을 넣어 셈한 것이에요. 갈 때와 올 때의 선이 조금 어긋나요. 돌리는 쪽을 바꾸면 틈만큼 헛돌기 때문이에요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def lift_graph(f, x0, y0, w, h, pts):
    """별 바퀴의 각(도) 대 짐 추의 높이(mm) 그래프"""
    X, Y = lambda a: x0 + w * (a + 60) / 120, lambda t: y0 + h * (45 - t) / 90              # noqa: E731
    for a, s in zip(range(-60, 61, 20), ("시계 쪽 60", "40", "20", "0", "20", "40", "반대쪽 60")):
        f.raw(f'<line x1="{X(a):.1f}" y1="{y0}" x2="{X(a):.1f}" y2="{y0 + h}" stroke="#cbd5e1"/>')
        f.text(X(a), y0 + h + 16, s, "s", "middle", px=True)
    for t, s in zip(range(-45, 46, 15), ("아래 45", "30", "15", "0", "15", "30", "위 45")):
        f.raw(f'<line x1="{x0}" y1="{Y(t):.1f}" x2="{x0 + w}" y2="{Y(t):.1f}" stroke="#cbd5e1"/>')
        f.text(x0 - 6, Y(t) + 4, s, "s", "end", px=True)
    p = " ".join(f"{X(a):.1f},{Y(t):.1f}" for a, t in pts)
    f.raw(f'<polyline points="{p}" fill="none" stroke="#b91c1c" stroke-width="2.0"/>')
    f.text(x0 + w / 2, y0 + h + 36, "별 바퀴를 돌린 각(도)", "s", "middle", px=True)
    f.text(x0, y0 - 10, "짐 추의 높이(mm, 한가운데가 0)", "s", "start", px=True)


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

    side = lambda m, cx, cy, c, S_=3.0: (g.at(cx, cy, S_), g.path(K.D.man_project(m.rotate((-90.0, 0.0, 0.0))), *COL[c], 1.0))      # noqa: E731
    one(base_make(), 210, 260, "받침판", (f"바닥 {Z_BASE:g}, 골의 벽 {Z_STEP:g}, 둘레 벽 {Z_TOP:g}, 멈춤 기둥 {Z_POST:g}", f"곧은 골의 폭 {XO - XI:.1f}, 둥근 테의 반지름 {RG:.1f}. 꼬치 구멍 {len(H_PEG)}개"))
    one(cover_make(), 620, 260, "앞판(뒷면이 바닥)", (f"판 두께 {C1 - Z_TOP:g}, 전체 높이 {BORE1 - Z_TOP:g}, 창의 폭 {SLOT_W:g}", f"큰 구멍 지름 {2 * (JR + CLR):.1f}, 통의 바깥지름 {2 * BOSS_R:g}"))
    one(lever_make(), 1010, 170, "손잡이 팔", (f"축에서 손잡이까지 {RH:g}, 손잡이 지름 {2 * KNOB_R:g}", f"전체 높이 {KNOB_TOP - ARM0:.1f}"), 2.2)
    one(wheel_make(), 1010, 470, "별 바퀴", (f"이 6개, 이끝 반지름 {max(math.hypot(*q) for q in star_plan().exterior.coords):.1f}, 판 두께 {W1 - W0:g}, 굴대 지름 {2 * JR:.1f}", f"앞쪽 팔각은 마주 보는 변 사이 {OCTW:g}, 한 면만 {KEY_CUT:g} 더 깎음", f"전체 높이 {HUB - W0:.1f}"), 2.6)
    one(plate_make(), 150, 700, "판 고리(5개)", (f"구멍 지름 {2 * (PIN_R + PIN_C):.1f}, 구멍 사이 {HOLE_L:.1f}, 두께 {F1 - F0:g}",), 3.6)
    one(loop_make(), 420, 700, "핀 고리(4개)", (f"핀 지름 뿌리 {2 * PIN_R:.1f}, 끝 쪽 {2 * PIN_N:g}, 핀 사이 {PB:.1f}", f"판 두께 {L1 - L0:g}, 전체 높이 {PIN1 - L0:.1f}"), 3.6)
    one(load_make(), 640, 720, "짐 추", (f"폭 {W_L:g}, 두께 {LW - L0:g}, 전체 높이 {PIN1 - L0:.1f}",), 3.0)
    one(bal_make(), 840, 720, "반대쪽 추", (f"폭 {W_R:g}, 두께 {LW - L0:g}, 전체 높이 {PIN1 - L0:.1f}",), 3.0)
    flat_ = {i: link_local(i).translate((x, 0.0, 0.0)) for i, x in ((-1, -(PA + PB) / 2), (0, 0.0), (1, (PA + PB) / 2))}
    for i, x in ((-1, 0), (1, 0), (0, 0)):
        side(flat_[i], 420, 985, kind(LINK[i]), 4.2)
    g.text(420, 880, "이은 고리를 옆에서 본 모습(아래쪽이 뒤판, 위쪽이 앞)", "t", "middle", px=True)
    g.text(420, 1012, "분홍 = 판 고리(앞쪽 줄), 파랑 = 핀 고리(뒤쪽 줄). 앞쪽 줄의 빈 곳으로 별 바퀴의 이가 들어가요.", "s", "middle", px=True)
    K.notes(g, 1080, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 안 써요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, base = GUIDE["steps"], base_front()
    ps, q = poses(ASM_TH), fronts(ASM_TH)
    g = chain_plans(ps)
    back, plates, pins = [g[i] for i in IDS if i % 2], [g[i] for i in IDS if i % 2 == 0], pins_front(ps)
    wheel = [q["별 바퀴"], circ(JR, O), q["표시"]]
    cov = [cover_plan(), circ(BOSS_R, O).difference(circ(JR + CLR, O))]
    lev = [q["손잡이 팔"], q["통"], q["손잡이"]]
    pegs, b = list(H_PEG), (ASM_TH + LEV0) * DEG
    ox, oy = -math.sin(b), math.cos(b)
    layers = [("받침판", Z_TOP, "old"), ("앞판", C1 - Z_TOP, "new")]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=back + pins, old=base),
        dict(cap=T[2], new=wheel, old=base + back + pins),
        dict(cap=T[3], new=plates, old=base + back + wheel + pins),
        dict(cap=T[4], new=cov, old=base + plates + [circ(JR, O)], sk=pegs),
        dict(cap=T[5], old=base + cov, sk=pegs, stack=[("뒤판", K.BOARD_T, "board")] + layers, stack_title="고정 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[6], new=lev + [q["가로 꼬치"], q["빗장 꼬치"]], old=base + cov, sk_old=pegs, arrows=[(O[0] + 50 * ox, O[1] + 50 * oy, O[0] + 23 * ox, O[1] + 23 * oy)]),
        dict(cap=T[7], old=base + back + plates + cov + lev, sk_old=pegs, spin=[(O[0], O[1], 56, -40, -140)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("D", "R"), rows=(1, 15), per_row=3, pw=350,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.", "2번부터 5번까지는 책상에 눕혀서 해요. 어디에 올지 알기 쉽게 뒤판 그림 위에 그렸어요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(ASM_TH)
    pr = lambda f_, m: dict(kind="print", file=f"227-{f_}.stl", solid=m)                   # noqa: E731
    sk = lambda L_, at, m: dict(kind="skewer", len=L_, at=at, solid=m)                     # noqa: E731
    return dict(turn=0, view=dict(az=-26, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [pr("loop", mv[LINK[i]]) for i in (-3, -1, 1, 3)] + [pr("load", mv["짐 추"]), pr("balance", mv["반대쪽 추"])]),
        dict(text=T[2], add=[pr("wheel", mv["별 바퀴"])]),
        dict(text=T[3], add=[pr("plate", mv[LINK[i]]) for i in IDS if i % 2 == 0]),
        dict(text=T[4], add=[pr("cover", st["앞판"])] + [sk(SK_PEG, h, st[f"꼬치 {h}"]) for h in H_PEG]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[pr("lever", mv["손잡이 팔"]), sk(SK_X, "굴대", mv["가로 꼬치"]), sk(SK_K, "손잡이 팔", mv["빗장 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    data = pickle.dumps({k: globals()[k]() for k in sys.argv[2:]})
    sys.stdout.buffer.write(data)
    sys.stdout.flush()
