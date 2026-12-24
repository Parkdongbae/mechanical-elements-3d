# 231 드래그 링크 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m231.ts, 설계표 docs/mm507-sheets/231.md.
# 원문: Drag-link motion. Circular motion is transmitted from one crank to the other. — 드래그 링크 운동. 한 크랭크에서 다른 크랭크로 원운동을 전달한다.
#
# 원본 비율 그대로(1 단위 = 50 mm): 두 축 사이 0.44(위아래), 돌리는 크랭크 0.94, 링크 1.23, 따르는 크랭크 0.98. 빠르기 0.50~2.06배, 눈금 12개의 각도 같음.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 앞뒤 층의 차례가 거꾸로(돌리는 크랭크가 앞, 따르는 크랭크가 뒤: 손잡이가 앞에 와야 해서), 앞쪽 축을 살창 뚫린 앞틀이 받침, 핀을 굵게, 이음마다 틈, 손잡이 팔, 깃발.
# 서로 지나가게: 뒤에서부터 따르는 크랭크 · 링크 · 돌리는 크랭크가 저마다 다른 층. 따르는 크랭크의 축 기둥은 링크 층까지만, 돌리는 크랭크의 굴대는 자기 층부터 앞으로만 있어서 아무것도 다른 크랭크의 길을 막지 않음.
#   링크의 가운데 줄은 두 축에서 늘 18.9 mm 넘게 떨어져 있음(두 축이 늘 링크의 같은 쪽).
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 각: f = 돌리는 크랭크가 돈 각(도, 반시계 +, 0 이면 핀이 오른쪽), 원본의 각 그대로. 손잡이는 그 반대쪽(f + 180).
# 앞뒤(z) 쌓기: 받침판 0~2.65(턱 2.9) · 따르는 크랭크 3.1~7.9(통 15.00·핀 15.14, 깃발 18.85) · 링크 8.2~15.10(한쪽 구멍 둘레의 반쪽 통 22.40) · 돌리는 크랭크 15.50~22.25(핀은 뒤로 8.15 까지) · 앞틀 판 23.00~31.75(가운데 통은 뒤로 22.37 까지, 둘레 벽과 발은 받침판까지)
#   · 축받이(앞틀 구멍에 꽂은 통) 22.67~38.0 · 손잡이 팔 38.1~44.8(가운데 통 53) · 손잡이 끝 60
# 안 빠지게: 따르는 크랭크는 링크가, 링크는 돌리는 크랭크와 앞틀이, 돌리는 크랭크는 앞틀이, 손잡이 팔은 굴대를 가로지른 꼬치가, 그 꼬치는 통의 막힌 끝과 앞에서 꽂은 빗장 꼬치가 막음.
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

NO = 231
NAME = "드래그 링크"
MODEL = "m231"
DEG = math.pi / 180

# ═════════════════ 원본 값(m231.ts) ═════════════════
M_A1, M_LINK, M_C2, M_D, M_PIN = 0.94, 1.23, 0.98, 0.44, 0.04
SHEET_TICK = (100.14, 115.1, 131.24, 150.01, 172.33, 198.73, 229.97, 268.12, 317.89, 17.98, 60.85, 83.9)
SC = 50.0                                         # mm / 단위(3D 모델과 같은 배율)
A1, LL, C2, D = M_A1 * SC, M_LINK * SC, M_C2 * SC, M_D * SC      # 47, 61.5, 49, 22
O2 = (0.0, 85.0)                                  # 따르는 크랭크 축(받침판의 기둥)
O1 = (0.0, O2[1] + D)                             # 돌리는 크랭크 축(앞틀의 구멍)
H_LEG = ("E15", "Q15", "C13", "S13", "C10", "S10", "C6", "S6", "C3", "S3", "E1", "Q1")      # 앞틀·받침판·뒤판을 함께 지나는 꼬치

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_PAD = 2.65, 2.95
CB0, CB1 = 3.15, 7.95  # 따르는 크랭크의 판
LK0, LK1, TUBE = 8.25, 15.1, 22.4  # 링크의 판, 따르는 크랭크 쪽 구멍 둘레 통의 앞끝
HUB2, PIN2T, FLAGT = 15.0, LK1 + 0.04, 18.85  # 그 가운데 통, 핀, 깃발의 앞끝
WB0, WB1 = 15.5, 22.25  # 돌리는 크랭크의 판
PIN0, FLG0, FLT = LK0 - 0.1, 15.3, 1.0  # 돌리는 크랭크 핀의 뒤끝, 테의 뒷면, 테가 판에 들어앉는 깊이
PIN_C = 0.2                                       # 핀 두 끝의 비스듬한 모서리
FLG1 = WB0 + FLT - 0.05                           # 테의 앞면
PIN1 = WB1 - 0.3                                  # 핀의 앞끝(돌리는 크랭크의 앞면 바로 뒤). 테에서 뒤쪽이 더 길어, 앞끝에 옴폭한 표시를 둠
AX = 0.12  # 굴대가 앞뒤로 노는 양(한쪽)
BOSS0 = WB1 + AX                                  # 앞틀 가운데 통의 뒤끝
FR0, FR1 = 23.0, 31.75  # 앞틀 판
BUF = 38.0  # 축받이의 앞끝(앞틀 판보다 앞으로 나와 굴대를 길게 받침)
RIM0 = Z_BASE + 0.2                               # 앞틀 둘레 벽의 뒤끝(발이 먼저 닿음)
ARM0 = BUF + AX
ARM1, HUB = ARM0 + 6.7, 53.0
KNOB_TOP = 60.0
SK_BACK = -8.0
SK_LEG, SK_X, SK_K = 35, 20, 15
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.2                                         # 도는 자리의 틈(한쪽)
PR = 8.15  # 두 핀의 반지름(원본 0.04 단위 = 2.0)
GAP = 0.63  # 핀과 링크 구멍 사이(한쪽). 두 윤곽이 0.3 mm 씩 통통해도 돎
PH = PR + GAP                                     # 링크 구멍 반지름
SIDE = PH + 6.4  # 링크의 두 끝: 길이 쪽 반지름은 EYE, 폭 쪽 반지름은 SIDE
EYE, TUBE_R, WAIST = PH + 6.5, PH + 2.3, 6.8  # 링크의 두 끝 둘레 살, 앞으로 솟은 통, 허리의 반폭
EYE_DX = 0                                      # 링크의 두 끝 둘레를 구멍보다 바깥으로 내민 양
POST_R = 5.95  # 따르는 크랭크 기둥
ROOT = 0.3                                        # 기둥 뿌리를 넓힌 양
HUB2_R = POST_R + CLR + 2.02  # 따르는 크랭크 가운데 통
W2, BODY2 = 25.0, 16.6  # 따르는 크랭크 판: 핀 쪽 반폭, 축 둘레
FLAG = (C2 + EYE + EYE_DX + 1.5, C2 + EYE + EYE_DX + 4.5, 5.0)  # 깃발: 안쪽 끝, 바깥쪽 끝(축에서), 폭
R_TIP = FLAG[1] + 0.6                             # 따르는 크랭크 끝
JR = 7.7  # 돌리는 크랭크 굴대
OCTW = 14.2  # 굴대 앞쪽 팔각(마주 보는 변 사이)
HEX_GAP = 0.12
BUR = JR + CLR + 2.6  # 축받이의 통 바깥 반지름(테는 손잡이 팔의 통과 같음)
BUG = 0.1                                        # 축받이와 앞틀 구멍 사이(한쪽)
BOSS_R = BUR + BUG + 2.4  # 앞틀 가운데 통의 바깥 반지름
BODYC, LOBE, W1 = 18.5, 14.5, 44.0  # 돌리는 크랭크 판: 축 둘레, 핀에서 끝까지, 핀 쪽 반폭
FLG = PR + 1.4                                    # 핀의 테 반지름
FLAT_A = 217.5                                    # 핀의 납작한 면이 보는 쪽(돌리는 크랭크에서 본 각): 링크가 미는 쪽(99~156도와 그 반대)에서 가장 먼 쪽
RIM_W = 2.8
R_CUP = A1 + max(LOBE, EYE + EYE_DX) + 1.9 + RIM_W                   # 앞틀 둥근 판(앞쪽 축 둘레)
KNOB_R, KLOBE = 6.6, 9.0  # 손잡이, 그 둘레 귀
RH = 45.5  # 축에서 손잡이까지
HUB_R, NIB = 13.2, 15.6  # 손잡이 팔의 가운데 통, 바늘 끝
FLR = 13.0  # 축받이 앞 테의 반지름(손잡이 팔이 뒤로 밀릴 때 기대는 면)
LUG = (18.2, 5.2)                                 # 빗장 꼬치가 들어가는 귀: 축에서 끝까지, 반폭
FOOT_R = 7.5
R_LOW = max(R_TIP + 1.4, sum(FLAG[:2]) / 2 + 3.45 + 1.05) + RIM_W                       # 앞틀 둥근 판(뒤쪽 축 둘레)
SLOT_W, RIB, TIE, TIE_L = 6.9, 2.15, 2.35, 28.0  # 보는 창의 폭(눌린 가는 손가락 7.5 mm 도 살짝 걸칠 뿐), 창 줄 사이의 살, 가로 살의 폭과 간격
DENT = (0.6, 6.76, 12)                             # 굴대 밑 얕은 구멍: 반지름, 축에서, 개수(깊이는 판 앞면 1.2 mm 앞까지)
EYE_D, EYE_N = 1.2, 20  # 두 핀이 드는 구멍 둘레에 뚫은 작은 구멍의 지름과 개수. 구멍마다 벽 4겹이 둘러 살이 꽉 참
BAND = 2.8                                        # 깃발 창과 그 바깥 창 사이의 살(눈금을 새긴 곳)
R_FLAG = (FLAG[0] + FLAG[1]) / 2                  # 깃발이 지나는 창의 가운데
ROWS = [(j, R_FLAG - (SLOT_W + RIB) * j) for j in range(7)] + [(-1, R_FLAG + SLOT_W + BAND)]      # 창의 둥근 줄: (번호, 뒤쪽 축에서 가운데까지)
TICK = (R_FLAG + SLOT_W / 2 - 0.4, R_FLAG + SLOT_W / 2 + BAND + 0.4)  # 눈금(뒤쪽 축에서)
DIAL = (12.95, 15.53)  # 손잡이 눈금(앞쪽 축에서)
SOLID = 15.0  # 앞쪽 축 둘레에 창을 안 내는 반지름
WALL, SKIN = 1.6, 1.2                             # 벽 4겹, 위아래 면: 속 채움은 힘을 받는다고 치지 않음
POST_B, PIN_B, BORE = POST_R - 2 * WALL, PR - 2 * WALL, OCTW / 2 - 2 * WALL      # 기둥·핀·굴대의 속 구멍 반지름: 바깥 벽 4겹과 구멍 둘레 벽 4겹이 만나 채움 없이 꽉 참
BORE_Z = WB0 + 2.0                                # 굴대 속 구멍의 바닥(앞으로 열림)

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
MUS = (0.0, 0.2, 0.3, 0.5)
FAT = ((0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3), (0.2, -0.2), (-0.2, 0.2))      # 뽑기 오차: (모든 윤곽이 한쪽으로 통통한 양, 두 축 사이가 멀어진 양)
TOL_V = 0.01
Z_HAND = KNOB_TOP - FING_L / 2
Z_L, Z_C2 = (LK0 + LK1) / 2, (CB0 + CB1) / 2      # 링크 두께의 가운데(두 핀이 힘을 주고받는 높이), 따르는 크랭크 판의 가운데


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


def rot(p, a):
    """점들 p 를 a 도 돌림"""
    c, s = np.cos(np.asarray(a) * DEG), np.sin(np.asarray(a) * DEG)
    return np.stack([p[..., 0] * c - p[..., 1] * s, p[..., 0] * s + p[..., 1] * c], -1)


def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def put(g, a, c):
    """윤곽을 a 도 돌려 c 로 옮김"""
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def teardrop(cx, cy, r, up=(0.0, -1.0)):
    """둥근 구멍에 up 쪽으로 45도 지붕을 얹은 것(눕혀 뽑아도 뜬 면이 없게). GLM 이 짠 것을 줄여 씀"""
    t = r / math.sqrt(2.0)
    roof = Polygon([(cx - t, cy + t), (cx + t, cy + t), (cx, cy + 2 * t)])
    return circ(r, (cx, cy), 32).union(affinity.rotate(roof, math.degrees(math.atan2(up[1], up[0])) - 90.0, origin=(cx, cy))).buffer(0)


# ═════════════════ 움직임 ═════════════════
def joints(f, sd=0, e=0.0, dp=0.0, ox=0.0, oy=0.0):
    """돌리는 크랭크 각 f(배열 가능)에서 두 핀의 가운데(뒤쪽 축이 원점). sd 1: 반시계로 돌릴 때(핀들이 링크를 밀어 서로 다가감), -1: 시계로(링크를 당겨 서로 멀어짐), 0: 핀이 구멍 가운데.
    원본 circleIntersect(P1, 링크, O2, 따르는 크랭크, false) 와 같은 가지"""
    f = np.asarray(f, float) * DEG
    p = np.stack([A1 * np.cos(f) + ox, D + dp + A1 * np.sin(f) + oy], -1)
    L = LL - 2 * sd * (GAP - 2 * e)
    d = np.hypot(p[..., 0], p[..., 1])
    a = (d * d + C2 * C2 - L * L) / (2 * d)
    h, u = np.sqrt(C2 * C2 - a * a), p / d[..., None]
    return p, a[..., None] * u + h[..., None] * np.stack([-u[..., 1], u[..., 0]], -1)


def driven(f, sd=0, **kw):
    """따르는 크랭크 각(도, f 와 이어진 바퀴: f 보다 0~180도 앞)"""
    q = joints(f, sd, **kw)[1]
    t = np.degrees(np.arctan2(q[..., 1], q[..., 0]))
    return t + 360.0 * np.round((np.asarray(f, float) + 60.0 - t) / 360.0)


def ratio(f):
    """따르는 크랭크 빠르기 나누기 돌리는 크랭크 빠르기: 두 축에서 링크의 줄까지 거리의 비"""
    p, q = joints(f)
    e = (q - p) / LL
    return X2(p - np.array([0.0, D]), e) / X2(q, e)


def link_pose(f, sd=0, **kw):
    """링크: (각 도, 돌리는 크랭크 쪽 구멍의 가운데)"""
    p, q = joints(f, sd, **kw)
    e = (q - p) / np.hypot(*(q - p))
    return math.degrees(math.atan2(e[1], e[0])), p - sd * (GAP - 2 * kw.get("e", 0.0)) * e


X2 = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]      # noqa: E731


# ═════════════════ 앞모습 윤곽(자기 원점, 핀 쪽이 +x) ═════════════════
@lru_cache(None)
def crank_plan():
    """돌리는 크랭크: 축 둘레와 핀 둘레를 바깥 접선으로 이음(원본 crankPlate 와 같은 꼴)"""
    g = unary_union([circ(BODYC), box(20.0, -W1, A1 + LOBE, W1)]).convex_hull.intersection(circ(A1 + LOBE, n=192))
    return g.buffer(-3.0, 24).buffer(3.0, 24).simplify(0.003)


@lru_cache(None)
def crank2_plan():
    """따르는 크랭크(원본 crankPlate 꼴에 깃발 자리까지 늘인 것)"""
    return unary_union([circ(BODY2), box(24.0, -W2, C2 + 4.0, W2).buffer(-3, 16).buffer(3, 16), box(R_TIP - 6.0, -4.5, R_TIP, 4.5).buffer(-2, 16).buffer(2, 16)]).convex_hull.simplify(0.003)


@lru_cache(None)
def link_outline():
    """링크: 원점 = 돌리는 크랭크 쪽 구멍, +x 로 LL 에 따르는 크랭크 쪽 구멍"""
    e = affinity.scale(circ(1.0), EYE, SIDE)
    g = unary_union([affinity.translate(e, -EYE_DX, 0.0), affinity.translate(e, LL + EYE_DX, 0.0), box(0.0, -WAIST, LL, WAIST)])
    return g.buffer(5.0, 48).buffer(-5.0, 48).simplify(0.003)


@lru_cache(None)
def eye_holes(n=12):
    """링크의 두 끝, 핀 구멍 둘레에 고르게 놓은 작은 구멍들"""
    out = []
    A_, B_ = 1 / EYE ** 2, 1 / SIDE ** 2

    def ray(c):
        """구멍 가운데에서 끝 둘레까지의 거리(c = 바깥쪽과 이루는 각의 코사인)"""
        p, q = A_ * c * c + B_ * (1 - c * c), A_ * c * EYE_DX
        return (q + math.sqrt(q * q - p * (A_ * EYE_DX ** 2 - 1))) / p
    for k in range(EYE_N):
        a = 2 * math.pi * k / EYE_N
        r = PH + (0.54 + 0.03 * math.cos(a) ** 4) * (ray(math.cos(a)) - PH)
        out += [circ(EYE_D / 2, (-r * math.cos(a), r * math.sin(a)), n), circ(EYE_D / 2, (LL + r * math.cos(a), r * math.sin(a)), n)]
    return unary_union(out)


@lru_cache(None)
def crank_holes(n=12):
    """돌리는 크랭크의 핀 구멍 둘레와 굴대 둘레에 놓은 작은 구멍들"""
    ring = lambda x, r, m: [circ(EYE_D / 2, (x + r * math.cos(q), r * math.sin(q)), n) for q in [2 * math.pi * k / m for k in range(m)]]      # noqa: E731
    pin = [g for g in ring(A1, FLG + 2.85, 22) if crank_plan().exterior.distance(g) >= 2.1]      # 판 가장자리 쪽은 두 벽이 만나 저절로 꽉 차서 안 뚫음
    return unary_union(pin + ring(0.0, JR + 2.8, 20))


@lru_cache(None)
def crank_dents():
    """돌리는 크랭크 뒷면, 굴대 밑에 고리로 판 얕은 구멍들(판 앞면까지는 안 뚫림): 굴대 둘레의 살을 벽 4겹으로 채우려는 것"""
    return unary_union([circ(DENT[0], (DENT[1] * math.cos(q), DENT[1] * math.sin(q)), 12) for q in [2 * math.pi * k / DENT[2] for k in range(DENT[2])]])


@lru_cache(None)
def tube_plan():
    """따르는 크랭크 쪽 구멍 둘레에서 앞으로 솟은 통: 돌리는 크랭크의 굴대 쪽을 비켜 바깥쪽 반만 둠"""
    g = circ(TUBE_R).difference(circ(PH)).intersection(box(1.0, -30.0, 30.0, 30.0))
    return affinity.translate(g.buffer(-0.6, 16).buffer(0.6, 16), LL, 0.0)


@lru_cache(None)
def link_plan():
    return link_outline().difference(circ(PH)).difference(circ(PH, (LL, 0.0))).difference(eye_holes())


@lru_cache(None)
def flag_plan():
    return box(FLAG[0], -FLAG[2] / 2, FLAG[1], FLAG[2] / 2).buffer(-1.0, 16).buffer(1.0, 16)


def lug_plan():
    """빗장 꼬치가 들어가는 귀(팔과 직각인 쪽)"""
    return box(-LUG[1], 0.0, LUG[1], LUG[0]).buffer(-2.0, 16).buffer(2.0, 16)


@lru_cache(None)
def arm_body():
    """손잡이 팔의 판에서 바늘을 뺀 것: 가운데 통과 손잡이를 이은 것 + 귀"""
    return circ(HUB_R).union(circ(KLOBE, (RH, 0.0))).convex_hull.union(lug_plan()).buffer(2.0, 24).buffer(-2.0, 24)


def hub_plan():
    """판 앞으로 솟은 가운데 통(귀까지)"""
    return circ(HUB_R - 0.2).union(lug_plan().buffer(-0.2)).buffer(2.0, 24).buffer(-2.0, 24)


@lru_cache(None)
def arm_plan():
    """손잡이 팔(손잡이가 +x, 바늘이 -x)"""
    return arm_body().union(unary_union([circ(1.0, (1.0 - NIB, 0.0)), box(-9.0, -7.0, -8.0, 7.0)]).convex_hull).simplify(0.003)


PIN_FLAT = PR * math.cos(44.0 * DEG)              # 핀 가운데에서 납작한 면까지


def pin_plan(e=0.0, r=None):
    """돌리는 크랭크 핀의 단면(핀이 원점, 납작한 면이 -x): 눕혀 뽑아 층이 핀을 따라가게 함"""
    r = (PR if r is None else r) + e
    return circ(r).intersection(box(-PIN_FLAT - e, -20.0, 20.0, 20.0))


def pin_hole(e):
    """돌리는 크랭크의 핀 구멍: 납작한 면과 둥근 면이 만나는 안쪽 모서리 둘을 둥글게 파서 힘이 몰리지 않게"""
    g = pin_plan(e)
    y = math.sqrt((PR + e) ** 2 - (PIN_FLAT + e) ** 2)
    q = math.hypot(PIN_FLAT + e, y)
    return g.union(unary_union([circ(2.6, (-(PIN_FLAT + e) * (1 - 2.2 / q), s * y * (1 - 2.2 / q)), 32) for s in (1, -1)])).buffer(1.0, 24).buffer(-1.0, 24)


def on_crank(g):
    """핀의 자기 좌표에서 돌리는 크랭크 좌표로"""
    return put(g, FLAT_A - 180.0, (A1, 0.0))


def world(a, r, c=O2):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def tick(k):
    """원본의 눈금 하나: 돌리는 크랭크가 30도씩 돌 때 따르는 크랭크의 깃발이 오는 자리"""
    w = 2.4 if k == 0 else 1.2
    return put(box(TICK[0], -w / 2, TICK[1] + {7: -1.8, 9: -1.4}.get(k, 0.0), w / 2), float(driven(30.0 * k)), O2)      # 맨 아래 눈금은 바깥 창이 없는 자리라 앞틀 가장자리와 살 2 mm 를 남기려 짧게, 발 옆 눈금(9)도(그 바깥 창은 windows 가 비켜 놓음)


def dial(k):
    """손잡이 팔의 바늘이 30도마다 가리키는 고른 눈금"""
    w = 2.4 if k == 0 else 1.2
    return put(box(DIAL[0], -w / 2, DIAL[1], w / 2), 30.0 * k, O1)


@lru_cache(None)
def frame_outline():
    return unary_union([circ(R_CUP, O1, 192), circ(R_LOW, O2, 192)] + [circ(FOOT_R, K.hole(h)) for h in H_LEG]).convex_hull.simplify(0.003)


@lru_cache(None)
def base_plan():
    return frame_outline().buffer(0.3, 24).simplify(0.01)


@lru_cache(None)
def tie_sets():
    """창의 둥근 줄마다 가로 살을 놓을 각 {줄 번호: [각]}. 맨 바깥 줄은 눈금을 비켜 놓고, 그 안쪽 줄은 바깥 줄의 살 가운데서만 골라 한 줄로 이어지게 함(둥근 살이 비틀리지 않게)"""
    near, wide, rows = [float(driven(30.0 * q)) % 360.0 for q in range(12)], lambda r: TIE_L / (r + (SLOT_W + RIB) / 2) / DEG, sorted(ROWS, key=lambda q: -q[1])      # noqa: E731
    grid = [a for a in np.arange(0.0, 720.0, 0.5) if all(abs((a - b + 180.0) % 360.0 - 180.0) * DEG * R_FLAG > TIE / 2 + (2.0 if q == 0 else 1.2) + 2.1 for q, b in enumerate(near))]

    def ring(s0, pool, r):
        """s0 에서 떠나 pool 의 자리를 되도록 멀리(TIE_L 안) 건너뛰며 한 바퀴"""
        out = [s0]
        while s0 + 360.0 - out[-1] > wide(r):
            to = [a for a in pool if out[-1] + 1.0 < a <= out[-1] + wide(r)]
            if not to:
                return None
            out.append(to[-1])
        return out
    out, pool = {}, grid
    for i, r in rows:
        got = [q for s0 in [a for a in pool if a < 360.0][:60] for q in [ring(s0, pool, r)] if q]
        best = min(got, key=len) if got else [a for a in pool if a < 360.0]
        out[i] = sorted(float(a) % 360.0 for a in best)
        pool = out[i] + [a + 360.0 for a in out[i]]
    return out


def tie_angles(i, r):
    return tie_sets()[i]


@lru_cache(None)
def windows():
    """앞틀의 보는 창: 뒤쪽 축을 가운데로 하는 둥근 줄마다 폭 SLOT_W 인 홈, 사이마다 가로 살. 깃발이 지나는 줄이 하나. 앞쪽 축 둘레에는 그 축을 가운데로 하는 줄 하나(GLM 이 짠 것을 고쳐 씀)"""
    r1 = SOLID + SLOT_W
    reg = frame_outline().buffer(-RIM_W - 1.0).difference(unary_union([circ(FOOT_R + 1.0, K.hole(h)) for h in H_LEG]))
    rows = [(O1, SOLID + SLOT_W / 2, [15.0 + 60.0 * j for j in range(6)], reg)]
    far = reg.difference(circ(r1 + RIB, O1))
    rows += [(O2, r, tie_angles(i, r), far if i >= 0 else far.difference(unary_union([tick(7), tick(9)]).buffer(2.1))) for i, r in ROWS]
    out = []
    for c, r, angs, g in rows:
        ties = unary_union([LineString([world(a, r - 6.0, c), world(a, r + 6.0, c)]).buffer(TIE / 2, cap_style="flat") for a in angs])
        g = circ(r + SLOT_W / 2, c).difference(circ(r - SLOT_W / 2, c)).difference(ties).intersection(g).buffer(-1.0, 8).buffer(1.0, 8)
        g = g.intersection(g.buffer(-1.7, 8).buffer(2.5, 8))                               # 가늘게 남는 꼬리는 메움
        out += [q.simplify(0.01) for q in getattr(g, "geoms", [g]) if q.area > 9.0]
    return out


@lru_cache(None)
def rib_span():
    """가로 살과 가로 살 사이의 가장 긴 거리(둥근 살의 가운데 줄을 따라)"""
    best = 60.0 * DEG * (SOLID + SLOT_W + RIB / 2)
    for i, r in ROWS:
        a = np.array(tie_angles(i, r))
        best = max(best, float(np.diff(np.append(a, a[0] + 360.0)).max()) * DEG * r)
    return best


@lru_cache(None)
def frame_plan():
    """앞틀 앞모습(조립 좌표, 창까지 뚫린 것)"""
    return frame_outline().difference(unary_union(windows()))


# ═════════════════ 입체 ═════════════════
def prism_y(g, y0, y1):
    """(x, z) 윤곽을 y 쪽으로 뽑음"""
    return K.prism(g, y0, y1).transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


def octo(w):
    r = w / 2 / math.cos(math.pi / 8)
    return Polygon([(r * math.cos((22.5 + 45 * k) * DEG), r * math.sin((22.5 + 45 * k) * DEG)) for k in range(8)])


CROSS_Z = HUB - 2.1 - K.FIT_D / 2 * math.sqrt(2.0)      # 가로지르는 꼬치의 높이(지붕 위 살 2 mm)
KEY_Y = SK_X / 2 + 0.3 + K.FIT_D / 2              # 빗장 꼬치의 자리(가로 꼬치 바깥 끝 바로 너머)


def cross_hole(blind):
    """가로 꼬치 구멍. 팔의 y 쪽으로 뻗음. blind: 한쪽 끝이 막힌 것(손잡이 팔의 통)"""
    return prism_y(teardrop(0.0, CROSS_Z, K.FIT_D / 2, (0.0, 1.0)), -SK_X / 2 - 0.2 if blind else -30.0, 30.0)


@lru_cache(None)
def crank2_local(e=0.0):
    """따르는 크랭크: 판 + 가운데 통 + 핀 + 깃발. 뒷면을 바닥에 놓고 뽑음. e 는 핀이 통통한 양"""
    r, b = PR + e, POST_R + CLR
    m = K.prism(crank2_plan(), CB0, CB1) + _cyl(HUB2_R, CB1 - 0.01, HUB2)
    m = m + _cyl(r, CB1 - 0.01, PIN2T - PIN_C, C2) + _cone(r, r - PIN_C, PIN2T - PIN_C - 0.001, PIN2T, C2) + K.prism(flag_plan(), CB1 - 0.01, FLAGT)
    return tidy(m - _cyl(b, CB0 - 1, HUB2 + 1) - _cone(b + 0.78, b, CB0 - 0.5, CB0 + 0.28) - _cyl(PIN_B, CB0 - 1, HUB2 + 1, C2, 0.0, 48))


@lru_cache(None)
def link_local(e=0.0):
    """링크: 판 + 따르는 크랭크 쪽 구멍 둘레의 통(앞틀 바로 뒤까지 솟아 링크가 핀에서 못 빠짐). 뒷면을 바닥에 놓고 뽑음. e 는 구멍이 좁게 뽑힌 양"""
    m = K.prism(link_outline(), LK0, LK1) + K.prism(tube_plan(), LK1 - 0.01, TUBE)
    return tidy(m - _cyl(PH - e, 0.0, 40.0) - _cyl(PH - e, 0.0, 40.0, LL) - K.prism(eye_holes(), 0.0, 40.0))


FLG_CONE = 2.0                                    # 테 자리 위의 비탈 높이(가장 많이 내민 모서리가 1.9)


def _dents():
    d, z = DENT[0], WB1 - 1.2
    return mf.Manifold.batch_boolean([(_cyl(d, WB0 - 1, z - d, DENT[1], 0.0, 48) + _cone(d, 0.05, z - d - 0.001, z, DENT[1])).rotate((0, 0, 360.0 * k / DENT[2])) for k in range(DENT[2])], mf.OpType.Add)


@lru_cache(None)
def crank_local():
    """돌리는 크랭크: 판 + 굴대(앞쪽은 팔각). 뒷면을 바닥에 놓고 뽑음"""
    low = mf.Manifold.batch_hull([K.prism(crank_plan().buffer(-0.3), WB0, WB0 + 0.1), K.prism(crank_plan(), WB0 + 0.3, WB0 + 0.4)])
    m = low + K.prism(crank_plan(), WB0 + 0.3, WB1) + _cone(JR + 0.35, JR, WB1 - 0.01, WB1 + 0.35) + _cyl(JR, WB1 - 0.01, ARM0 - 0.05) + K.prism(octo(OCTW), ARM0 - 0.06, HUB)
    g, f = on_crank(pin_hole(0.05)), on_crank(pin_plan(0.1, FLG).union(pin_hole(0.05)))
    m = m - K.prism(g, WB0 - 1, WB1 + 1) - K.prism(f, WB0 - 1, WB0 + FLT) - mf.Manifold.batch_hull([K.prism(on_crank(pin_plan(0.1, FLG)), WB0 + FLT - 0.01, WB0 + FLT), K.prism(on_crank(pin_plan(0.05)), WB0 + FLT + FLG_CONE, WB0 + FLT + FLG_CONE + 0.01)])
    return tidy(m - cross_hole(False) - _cyl(BORE, BORE_Z, HUB + 1) - K.prism(crank_holes(), WB0 - 1, WB1 + 1) - _dents())


@lru_cache(None)
def pin_flat(e=0.0):
    """핀(핀이 원점): 뒤로 내민 끝, 테, 돌리는 크랭크 속으로 들어가는 쪽. 납작한 면(-x)을 바닥에 눕혀 뽑음"""
    c, g = PIN_C, pin_plan(e)
    end = circ(PR + e - c).intersection(g)
    body = mf.Manifold.batch_hull([K.prism(end, PIN0, PIN0 + 0.01), K.prism(g, PIN0 + c, PIN1 - c), K.prism(end, PIN1 - 0.01, PIN1)])
    mark = Polygon([(2.0, 0.0), (0.0, 2.0), (-2.0, 0.0), (0.0, -2.0)])                         # 앞끝 표시: 눕혀 뽑아도 뜬 면이 없게 마름모
    return tidy(body + K.prism(pin_plan(0.0, FLG), FLG0, FLG1) - K.prism(mark, PIN1 - 0.8, PIN1 + 1.0))


def pin_local(e=0.0):
    return pin_flat(e).rotate((0.0, 0.0, FLAT_A - 180.0)).translate((A1, 0.0, 0.0))


@lru_cache(None)
def arm_local():
    """손잡이 팔(손잡이가 +x): 판 + 가운데 통(팔각 구멍, 가로 구멍, 빗장 구멍) + 손잡이 + 바늘. 뒷면을 바닥에 놓고 뽑음"""
    low = mf.Manifold.batch_hull([K.prism(circ(HUB_R).union(circ(KLOBE, (RH, 0.0))).convex_hull.buffer(b), ARM0 + z, ARM0 + z + 0.05) for b, z in ((-0.4, 0.0), (0.0, 0.45))]) + mf.Manifold.batch_hull([K.prism(lug_plan().buffer(b), ARM0 + z, ARM0 + z + 0.05) for b, z in ((-0.4, 0.0), (0.0, 0.45))])
    m = low + K.prism(arm_plan().intersection(box(-30.0, -5.0, -9.0, 5.0)), ARM0, ARM0 + 3.0) + K.prism(arm_body(), ARM0 + 0.45, ARM1)
    m = m + K.prism(hub_plan(), ARM1 - 0.01, HUB) + _cyl(KNOB_R, ARM1 - 0.01, KNOB_TOP - 0.8, RH) + _cone(KNOB_R, KNOB_R - 0.8, KNOB_TOP - 0.801, KNOB_TOP, RH)
    return tidy(m - K.prism(octo(OCTW + 2 * HEX_GAP), ARM0 - 1, HUB + 1) - cross_hole(True) - _cyl(K.FIT_D / 2, HUB - SK_K + 2.0, HUB + 1, 0.0, KEY_Y, 48))


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판 + 기둥 + 따르는 크랭크 끝을 받치는 둥근 턱"""
    m = K.prism(base_plan(), 0.0, Z_BASE) + _cyl(BODY2, Z_BASE - 0.01, Z_PAD, *O2) + K.prism(circ(R_TIP - 2.0, O2, 192).difference(circ(R_TIP - 9.0, O2, 192)), Z_BASE - 0.01, Z_PAD)
    m = m + _cyl(POST_R, Z_PAD - 0.01, HUB2 - 0.1, *O2) + _cone(POST_R + ROOT, POST_R, Z_PAD - 0.001, Z_PAD + ROOT, *O2)
    for h in H_LEG:
        m = m - _cyl(K.FIT_D / 2, -1.0, 10.0, *K.hole(h), 48)
    return tidy(m - _cyl(POST_B, -1.0, HUB2 + 1, *O2, 48))


FIT1 = 15.0                                       # 발 속에서 꼬치를 꼭 무는 높이(받침판 앞면부터). 그 앞은 조금 넓어 앞에서 넣기 쉬움


def groove(g, h):
    """앞면의 얕은 골. 뽑을 때 바닥이라 천장이 안 생기게 지붕처럼 한 줄로 오므림(h 깊이)"""
    q = np.array(g.exterior.coords)[:4]
    a, b = (q[0] + q[3]) / 2, (q[1] + q[2]) / 2
    if math.dist(q[0], q[1]) < math.dist(q[1], q[2]):
        a, b = (q[0] + q[1]) / 2, (q[2] + q[3]) / 2
    v, w = np.array([a[1] - b[1], b[0] - a[0]]) / math.dist(a, b), min(math.dist(q[0], q[1]), math.dist(q[1], q[2])) / 2
    pts = [(*(p + s * (w + z * w / h) * v), FR1 + z) for p in (a, b) for s in (1, -1) for z in (0.0, 0.5)] + [(*p, FR1 - h) for p in (a, b)]
    return mf.Manifold.hull_points(np.array(pts))


@lru_cache(None)
def frame_asm():
    """앞틀(조립 좌표): 창 뚫린 판 + 뒤로 뻗은 가운데 통 + 받침판까지 닿는 둘레 벽 + 발 넷. 매끈한 앞면을 바닥에 놓고 뽑음"""
    o = frame_outline()
    m = K.prism(frame_plan(), FR0, FR1) + _cyl(BOSS_R, BOSS0, FR0 + 0.01, *O1) + K.prism(o.difference(o.buffer(-RIM_W, 24)), RIM0, FR0 + 0.01)
    for h in H_LEG:
        m = m + _cyl(FOOT_R, Z_BASE, FR1 - 1.0, *K.hole(h))
    m = m - _cyl(BUR + BUG, 0.0, FR1 + 1, *O1)
    for h in H_LEG:
        c, a, b = K.hole(h), K.FIT_D / 2, K.TURN_D / 2
        m = m - _cyl(a, 0.0, FR1 + 1, *c, 48) - _cone(a, b, FIT1, FIT1 + 0.5, *c, 48) - _cyl(b, FIT1 + 0.499, FR1 + 1, *c, 48)
    for k in range(12):
        m = m - groove(tick(k), 0.9 if k else 1.7) - groove(dial(k), 0.9 if k else 1.7)
    return tidy(m)


@lru_cache(None)
def bush_asm():
    """축받이(조립 좌표): 앞틀 구멍에 앞에서 꽂는 통 + 앞틀 앞면에 얹히는 넓은 테. 뒤끝은 앞틀 통보다 0.3 mm 들어가 돌리는 크랭크에 안 닿고, 앞뒤 힘은 테와 앞틀이 받음"""
    m = _cyl(BUR, BOSS0 + 0.8, FR1 + 0.01, *O1) + _cone(BUR - 0.3, BUR, BOSS0 + 0.3, BOSS0 + 0.801, *O1) + _cyl(FLR, FR1, BUF, *O1)
    return tidy(m - _cyl(JR + CLR, 0.0, BUF + 1, *O1) - _cone(JR + CLR + 0.3, JR + CLR, BOSS0 + 0.29, BOSS0 + 0.6, *O1))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_LEG:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "앞틀": frame_asm(), "축받이": bush_asm()}
    for i, h in enumerate(H_LEG):
        d[f"고정 꼬치 {i + 1}"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_LEG)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


@lru_cache(None)
def cross_skewer():
    return _cyl(K.SKEWER_D / 2, -SK_X / 2, SK_X / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, CROSS_Z))


@lru_cache(None)
def key_skewer():
    return _sk(0.0, KEY_Y, HUB - SK_K + 2.0, HUB + 2.0)


def drive_solids(f):
    at_ = lambda m, a=0.0: m.rotate((0.0, 0.0, (f + a) % 360.0)).translate((*O1, 0.0))      # noqa: E731
    return {"돌리는 크랭크": at_(crank_local()), "핀": at_(pin_local()), "손잡이 팔": at_(arm_local(), 180.0), "가로 꼬치": at_(cross_skewer(), 180.0), "빗장 꼬치": at_(key_skewer(), 180.0)}


def follow_solid(a):
    return crank2_local().rotate((0.0, 0.0, a % 360.0)).translate((*O2, 0.0))


def link_solid(f, sd=0):
    a, c = link_pose(f, sd)
    return link_local().rotate((0.0, 0.0, a)).translate((O2[0] + c[0], O2[1] + c[1], 0.0))


def movers(f, sd=0):
    return {**drive_solids(f), "드래그 링크": link_solid(f, sd), "따르는 크랭크": follow_solid(float(driven(f, sd)))}


def all_solids(f, sd=0):
    return {**movers(f, sd), **statics()}


def knob_xy(f):
    return world(f + 180.0, RH, O1)


# ═════════════════ 닿는 자리와 힘(평면, 뒤쪽 축이 원점) ═════════════════
BORE0, BORE1 = BOSS0 + 0.3, BUF                         # 굴대가 앞틀에 닿는 두 끝
U_PIN, U_HAND = (Z_L - BORE0) / (BORE1 - BORE0), (Z_HAND - BORE0) / (BORE1 - BORE0)
FACE_A = max(BOSS_R, FLR)                         # 앞뒤로 밀릴 때 스치는 가장 먼 반지름(당기면 앞틀 통의 뒤끝, 밀면 축받이의 테)
R_FRONT, R_BACK = min(BODYC, BOSS_R), min(FLR, HUB_R - 0.4)      # 손잡이 쪽으로 기울 때 버티는 두 면이 축에서 떨어진 거리(크랭크 앞면~앞틀 통, 손잡이 팔 뒷면~축받이의 테)
EIGHT = [(0.0, 0.0)] + [(math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)) for k in range(8)]
SIGNS = tuple(itertools.product((1, -1), repeat=2))


def play(e=0.0):
    """두 굴대의 틈을 다 써서 두 축이 서로 비키는 거리. 윤곽이 홀쭉하게(e < 0) 뽑히면 굴대와 구멍 둘 다 그만큼 헐거워짐. 통통하면 틈이 줄어드는 것을 도움으로 치지 않고 0 까지만.
    돌리는 크랭크의 굴대는 앞틀 구멍 속에서 기울 수도 있고, 링크는 구멍보다 뒤에 있어 기운 만큼 더 비킴"""
    c = max(CLR - 2 * e, 0.0)
    return 2 * c + max(BUG - 2 * e, 0.0) + (BORE0 - Z_L) * min(2 * AX / (R_FRONT + R_BACK), 2 * c / (BORE1 - BORE0))


@lru_cache(None)
def contacts(e=0.0, dp=0.0):
    """1도마다, 두 쪽, 두 굴대의 틈을 여덟 쪽으로 다 쓴 채와 안 쓴 채의 자세들: f, 두 핀(p 는 돌리는 크랭크 축에서, q 는 따르는 크랭크 축에서), 핀에서 핀으로 향하는 쪽 g, 그 거리 L"""
    f, out = np.arange(0.0, 360.0, 1.0), []
    for (ox, oy), sd in itertools.product(EIGHT, (1, -1)):
        p, q = joints(f, sd, e, dp, play(e) * ox, play(e) * oy)
        L = np.hypot(*(q - p).T)
        out.append(dict(f=f, sd=np.full(len(f), sd), p=p - np.array([play(e) * ox, D + dp + play(e) * oy]), q=q, g=(q - p) / L[:, None], L=L))
    return {k: np.concatenate([o[k] for o in out]) for k in out[0]}


def rho(r, mu):
    """마찰 원의 반지름: 반지름 r 인 구멍 속에서 도는 핀이 주고받는 힘의 줄이 가운데에서 비키는 거리"""
    return r * mu / math.hypot(1.0, mu)


def arms(c, mu, e=0.0):
    """링크 힘 1 의 줄이 두 축에서 떨어진 거리(돌리는 크랭크, 따르는 크랭크). 두 핀에서 줄이 마찰 원의 어느 쪽에 닿는지 넷을 다 봄: (넷, 자세)"""
    w, a, b = rho(PH + max(-e, 0.0), mu), [], []
    for s1, s2 in SIGNS:
        s = (s1 - s2) * w / c["L"]
        g = np.sqrt(1 - s * s)[:, None] * c["g"] + s[:, None] * np.stack([-c["g"][:, 1], c["g"][:, 0]], -1)
        a.append(X2(c["p"], g) + s1 * w)
        b.append(X2(c["q"], g) + s2 * w)
    return np.array(a), np.array(b)


SHAFT_K = abs(U_PIN) + 1 - U_PIN                  # 링크가 굴대 뒤끝보다 뒤에서 밀어 앞틀 구멍의 두 끝이 받는 힘의 합(링크 힘의 몇 배)


@lru_cache(None)
def turning():
    """1도마다: 돌리는 크랭크가 1 만큼 돌 때 (링크가 도는 양, 따르는 크랭크가 도는 양)"""
    f, h = np.arange(0.0, 360.0, 1.0), 0.05
    g = [np.degrees(np.arctan2(*(q - p).T[::-1])) for p, q in (joints(f - h), joints(f + h))]
    return ((g[1] - g[0] + 180.0) % 360.0 - 180.0) / (2 * h), ratio(f)


def true_arms(c, mu):
    """마찰이 정말 막는 쪽(이음마다 두 부품이 서로 도는 쪽을 거스름)일 때 링크 힘의 줄: (쪽 벡터, 돌리는 크랭크 축까지, 따르는 크랭크 축까지)"""
    wl, k = (np.tile(v, len(c["f"]) // 360) for v in turning())
    w, s1, s2 = rho(PH, mu), np.sign(1.0 - wl), -np.sign(k - wl)
    s = (s1 - s2) * w / c["L"]
    g = np.sqrt(1 - s * s)[:, None] * c["g"] + s[:, None] * np.stack([-c["g"][:, 1], c["g"][:, 0]], -1)
    return g, X2(c["p"], g) + s1 * w, X2(c["q"], g) + s2 * w


def follow_net(c, mu, e=0.0):
    """링크 힘 1 이 따르는 크랭크를 돌리는 돌림힘에서 기둥 마찰을 뺀 것(링크의 높이가 기둥 구멍의 두 끝 사이라 기둥이 받는 합은 그 힘 그대로)"""
    return arms(c, mu, e)[1] - rho(POST_R + CLR, mu)


def back_net(c, mu, e=0.0):
    """거꾸로 링크가 돌리는 크랭크를 돌릴 때"""
    return arms(c, mu, e)[0] - rho(JR + CLR, mu) * SHAFT_K


def lean(fz):
    """앞뒤로 fz 몫만큼 비스듬히 민 손 힘 1 이 굴대 두 끝에 만드는 옆 힘(짝). 손잡이 반대쪽 끝에서 버틴다고 봄"""
    return abs(fz) * (RH + FACE_A) / (BORE1 - BORE0)


def hand_arm(mu, z=Z_HAND, deg=0.0, fz=0.0):
    """손 힘 1 이 돌리는 크랭크를 돌리는 돌림힘에서 그 힘이 만드는 마찰을 뺀 것. deg 안팎으로 비스듬한 각, fz 앞뒤로 비스듬한 몫"""
    side, u = math.sqrt(1.0 - fz * fz), (z - BORE0) / (BORE1 - BORE0)
    return side * math.cos(deg * DEG) * RH - mu * ((JR + CLR) * (side * (abs(u) + abs(1 - u)) + 2 * lean(fz)) + abs(fz) * FACE_A)


PUSH_WAYS = {"곧게": (0.0, 0.0), "안팎으로 15도": (15.0, 0.0), "앞뒤로 15도": (0.0, math.sin(15 * DEG)), "안팎과 앞뒤로 함께 15도": (10.6, math.sin(10.6 * DEG))}


def root_mu(fn, top=3.0):
    """fn(마찰) 이 0 아래로 가기 시작하는 마찰"""
    if fn(top) > 0:
        return top
    lo, hi = 0.0, top
    while hi - lo > 0.002:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if fn(m) > 0 else (lo, m)
    return lo


@lru_cache(None)
def locks(e=0.0, dp=0.0):
    """잠기기 시작하는 마찰: (따르는 크랭크가 안 돌기 시작하는 값과 그 각, {손 미는 쪽: 굴대에서 잠기는 값}, 거꾸로 몰 때와 그 각)"""
    c = contacts(e, dp)
    fw, bk = (root_mu(lambda m: float(fn(c, m, e).min())) for fn in (follow_net, back_net))      # noqa: B023
    ways = {}
    for nm, (deg, fz) in PUSH_WAYS.items():
        for zn, z in (("", Z_HAND), (" 판 가까이", ARM1 + 2.0), (" 맨 끝만", KNOB_TOP - 1.0)):
            ways[nm + zn] = root_mu(lambda m: hand_arm(m, z, deg, fz), 5.0)
    at_ = lambda v: float(c["f"][v.min(axis=0).argmin()])                                   # noqa: E731
    return fw, at_(follow_net(c, fw, e)), ways, bk, at_(back_net(c, bk, e))


# ═════════════════ 드는 손 힘 ═════════════════
@lru_cache(None)
def inertia():
    """(무게 g, 무게중심이 축에서 벗어난 거리 mm, 축 둘레 관성 g·mm²). 꽉 찬 무게(1.24)로 셈(무거운 쪽)"""
    out = {}
    drv = crank_local() + pin_local() + arm_local().rotate((0.0, 0.0, 180.0))
    for k, m in (("손잡이와 돌리는 크랭크", drv), ("따르는 크랭크", crank2_local()), ("링크", link_local())):
        q = K.to_mesh(m)
        w, c = q.volume * 1.24e-3, float(np.hypot(*q.center_mass[:2]))
        out[k] = (w, c, float(q.moment_inertia[2][2]) * 1.24e-3 + w * c * c)
    return out


@lru_cache(None)
def shake():
    """돌리는 크랭크가 1 라디안/초로 고르게 돌 때 (1도마다): 따르는 크랭크의 빨라짐(절댓값), 링크의 무게중심과 두 끝 가운데 가장 큰 빨라짐 mm"""
    h, f = 0.5, np.arange(0.0, 360.0, 1.0)
    k2 = np.abs(ratio(f + h) - ratio(f - h)) / (2 * h * DEG)
    a = [np.stack(joints(f + s * h)) for s in (-1, 0, 1)]
    return k2, np.hypot(*np.moveaxis((a[0] + a[2] - 2 * a[1]) / (h * DEG) ** 2, -1, 0)).max(axis=0)


@lru_cache(None)
def effort(rps, mu, load=0.0, way="곧게"):
    """1초에 rps 바퀴로 고르게 돌릴 때(0 이면 천천히) 손잡이 끝에 드는 가장 큰 힘과 그 각: 따르는 크랭크 끝에 거슬러 걸린 짐 load, 빨라짐, 무게와 치우친 무게, 모든 접촉의 마찰(이음의 마찰은 서로 도는 쪽을 거스르게).
    기둥과 굴대 두 끝이 받는 힘은 링크 힘·짐·손 힘의 방향을 살려 더함(평형식). 무게와 빨라짐, 앞뒤로 비스듬한 몫은 방향을 안 살리고 그대로 더함(센 쪽)"""
    c, om = contacts(), 2 * math.pi * rps
    (wd, cd, _), (w2, c2, j2), (wl, _, _) = inertia().values()
    k2, al = (np.tile(v, len(c["f"]) // 360) for v in shake())
    g, a, b = true_arms(c, mu)
    g2, gd, sd = w2 * 9.81e-3, wd * 9.81e-3, c["sd"][:, None]
    turn = lambda v: np.stack([-v[:, 1], v[:, 0]], -1)                                      # noqa: E731
    tip = -sd * turn(c["q"]) / np.hypot(*c["q"].T)[:, None] * load                          # 짐이 따르는 크랭크를 미는 힘
    pull, rp, rj = g2 + w2 * 1e-6 * c2 * (2.2 * om) ** 2, rho(POST_R + CLR, mu), rho(JR + CLR, mu)
    F = np.ones(len(b))
    for _ in range(80):
        F = (load * R_TIP + g2 * c2 + j2 * 1e-6 * k2 * om ** 2 + rp * (np.hypot(*(sd * g * F[:, None] + tip).T) + pull)) / b
    F = F + wl * 1e-3 * (9.81 + al * 1e-3 * om ** 2)
    deg, fz = PUSH_WAYS[way]
    side, u, back = math.sqrt(1 - fz * fz), -np.stack([np.cos(c["f"] * DEG), np.sin(c["f"] * DEG)], -1), -sd * g * F[:, None]
    best = (0.0, 0.0)
    for dg in (deg, -deg):
        d, X = side * (math.cos(dg * DEG) * sd * turn(u) + math.sin(dg * DEG) * u), np.ones(len(b))
        for _ in range(80):
            H = d * X[:, None]
            fr = rj * (np.hypot(*(back * (1 - U_PIN) + H * (1 - U_HAND)).T) + np.hypot(*(back * U_PIN + H * U_HAND).T) + 2 * gd + 2 * lean(fz) * X) + rho(1.0, mu) * abs(fz) * FACE_A * X
            X = (F * a + gd * cd + fr) / (side * math.cos(dg * DEG) * RH)
        i = int(X.argmax())
        best = max(best, (float(X[i]), float(c["f"][i])))
    return best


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


def side_w(g):
    """윤곽 g(벽 4겹만)를 y 쪽으로 굽힐 때의 단면 계수(좌우 대칭이라 가운데 줄이 y = 0)"""
    def iy(q):
        tot = 0.0
        for r, sg in [(orient(p).exterior, 1.0) for p in getattr(q, "geoms", [q]) if not p.is_empty]:
            c = shapely.get_coordinates(r)
            x0, y0, x1, y1 = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
            tot += sg * float(((y0 * y0 + y0 * y1 + y1 * y1) * (x0 * y1 - x1 * y0)).sum()) / 12
        return tot
    return (iy(g) - iy(g.buffer(-WALL))) / g.bounds[3]


@lru_cache(None)
def pin_forces():
    """링크가 주고받는 가장 큰 힘과 그때의 마찰·각. 앞틀 속은 손가락이 못 닿으므로(reach 검사) 손은 손잡이에만 닿음. 손잡이를 50 뉴턴으로 미는데 따르는 크랭크가 무엇에 걸려 꿈쩍도 안 할 때(버티는 힘에 끝을 두지 않음).
    굴대 마찰이 손 힘을 덜어 주는 몫은 안 셈. 멈춰 있으니 두 핀의 마찰은 어느 쪽이든 될 수 있다고 봄. {마찰: (힘, 각)}"""
    out, c = {}, contacts()
    for mu in MUS:
        v = HOLD * RH / arms(c, mu)[0]
        i = np.unravel_index(int(v.argmax()), v.shape)
        out[mu] = (float(v[i]), float(c["f"][i[1]]))
    return out


def plate_moment(a, b, nu=0.35):
    """둘레 a 가 붙잡힌 둥근 판의 가운데 단단한 기둥(반지름 b)에 굽힘 모멘트 1 이 걸릴 때 판의 가장 큰 굽힘 모멘트(길이 1 마다). n215 와 같은 닫힌 식"""
    L = math.log
    M = [[a, a ** 3, 1 / a], [1, 3 * a * a, -1 / a ** 2], [0, 2 * b * b, -2 / b ** 2]]
    A_, B_, C_ = np.linalg.solve(M, [-a * L(a), -(L(a) + 1), -1.0])

    def mr(r):
        f, d1, d2 = A_ * r + B_ * r ** 3 + C_ / r + r * L(r), A_ + 3 * B_ * r * r - C_ / r ** 2 + L(r) + 1, 6 * B_ * r + 2 * C_ / r ** 3 + 1 / r
        return abs(d2 + nu * (d1 / r - f / r ** 2)) / (4 * math.pi)
    return max(mr(r) for r in np.linspace(b, a, 40))


def tri_mesh(g, size, rings=()):
    """윤곽 g 를 테두리를 그대로 따라가는 세모로 나눔(size(점들) = 그 자리의 변 길이, rings = 두께가 바뀌는 원 (x, y, 반지름): 세모의 변이 그 원도 따라감): (꼭짓점, 세모)"""
    edge = []
    lines = shapely.multilinestrings([LineString(r) for r in (g.exterior, *g.interiors, *(circ(r, (x, y)).exterior for x, y, r in rings))])
    rim = g.boundary
    shapely.prepare([lines, rim, g])
    for r in lines.geoms:
        t = [0.0]
        while t[-1] < r.length:
            t.append(t[-1] + float(size(shapely.get_coordinates(r.interpolate(t[-1])))[0]))
        edge.append(shapely.get_coordinates(shapely.line_interpolate_point(r, np.array(t[:-1]) * (r.length / t[-1]))))
    edge = np.concatenate(edge)
    P, h, (x0, y0, x1, y1), top = [edge], float(size(edge).min()), g.bounds, 4 * float(size(edge).max())
    while h < top:
        X, Y = np.meshgrid(np.arange(x0, x1, h), np.arange(y0, y1, h * math.sqrt(3) / 2))
        c = np.stack([(X + (np.arange(len(X)) % 2)[:, None] * h / 2).ravel(), Y.ravel()], 1)
        c = c[shapely.contains_xy(g, *c.T)]
        z = size(c)
        c = c[(z >= h * 0.999) & (z < h * 1.414)]
        P.append(c[~shapely.dwithin(lines, shapely.points(c), 0.6 * h)])
        h *= 1.414
    V = np.concatenate(P)
    for turn in range(6):
        q = shapely.get_coordinates(shapely.get_parts(shapely.delaunay_triangles(shapely.multipoints(V)))).reshape(-1, 4, 2)[:, :3]
        q = q[shapely.contains_xy(g, *q.mean(1).T)]
        a, b = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]
        A = X2(a, b)
        q[A < 0] = q[A < 0][:, ::-1]
        flat = np.abs(A) / np.max([((q[:, i] - q[:, i - 1]) ** 2).sum(1) for i in range(3)], 0)
        rim_ = shapely.dwithin(rim, shapely.points(q.reshape(-1, 2)), 1e-5).reshape(-1, 3).all(1)
        q = q[flat > np.where(rim_, 0.03, 1e-6)]                                               # 납작한 세모는 테두리에 붙은 것만 버림(속의 것을 버리면 판에 틈이 생김)
        V, inv = np.unique(np.round(q.reshape(-1, 2), 7), axis=0, return_inverse=True)
        T = inv.reshape(-1, 3)
        if turn < 5:                                                                       # 속의 점을 이웃의 가운데로 옮겨 고르게
            S, n = np.zeros_like(V), np.zeros(len(V))
            for i, k in itertools.permutations(range(3), 2):
                np.add.at(S, T[:, i], V[T[:, k]])
                np.add.at(n, T[:, i], 1)
            V = np.where(shapely.dwithin(lines, shapely.points(V), 1e-5)[:, None], V, S / n[:, None])
    return V, T


def block_solver(N, X, Ke, free):
    """강성 식을 바로 푸는 함수: 판을 반씩 거듭 나눠, 작은 조각부터 안쪽 점을 지우고 이음매의 점만 남겨 합쳐 감"""
    all_, c, steps = np.bincount(N.ravel(), minlength=len(X)), X[N[:, :3]].mean(1), []

    def cut(e):
        """세모들 e: (바깥과 이어진 점, 안쪽 점을 지운 강성). 지운 차례를 steps 에 적음"""
        q = np.unique(N[e])
        if len(e) > 40:
            v = c[e][:, int(np.ptp(c[e], 0).argmax())]
            k, half = np.argsort(v, kind="stable"), len(e) // 2
            two = [cut(e[k[:half]]), cut(e[k[half:]])]
            q = np.unique(np.concatenate([two[0][0], two[1][0]]))
        else:
            two = [(N[i], Ke[i]) for i in e]
        S = np.zeros((2 * len(q), 2 * len(q)))
        for p, A in two:
            d = (np.searchsorted(q, p)[:, None] * 2 + np.arange(2)).ravel()
            S[np.ix_(d, d)] += A
        mine = np.bincount(np.searchsorted(q_all := np.unique(N[e]), N[e].ravel()), minlength=len(q_all))
        out_ = np.isin(q, q_all[mine < all_[q_all]])
        qd = (q[:, None] * 2 + np.arange(2)).ravel()
        o = np.repeat(out_, 2)
        hold = ~o & (free[qd] == 0)                                                            # 붙잡힌 점
        S[hold] = 0.0
        S[:, hold] = 0.0
        S[hold, hold] = 1.0
        inv = np.linalg.inv(S[np.ix_(~o, ~o)])
        B = S[np.ix_(o, ~o)]
        steps.append((qd[~o], qd[o], inv, B))
        return q[out_], S[np.ix_(o, o)] - B @ inv @ B.T
    cut(np.arange(len(N)))

    def solve(F):
        F, u = F.copy(), np.zeros(len(F))
        for a, b, inv, B in steps:
            F[b] -= B @ (inv @ F[a])
        for a, b, inv, B in reversed(steps):
            u[a] = inv @ (F[a] - B.T @ u[b])
        return u
    return solve


def fem(g, loads, t, size, thick=None, fix=0.0, rings=(), dents=None, nu=0.35):
    """판(윤곽 g)의 평면 응력(6점 세모). 축에서 fix 안쪽을 붙잡고(0 이면 안 붙잡음) loads 의 묶음마다 가장 큰 응력: 당김은 어디서나, 눌림은 힘이 닿는 벽에서 1.5 mm 밖(닿는 자리의 눌림은 bearing 이 따로 봄).
    묶음 = [(구멍 가운데, 반지름, 각, 닿는 반각, 힘), ...] 이면 벽에 반타원 꼴로 누르고, [(가운데, 반지름, 각, None, 힘)] 이면 그 둥근 단면에 고르게. 둘레 벽 4겹만 두께가 다 차고 그 안쪽은 위아래 껍데기뿐(벽과 벽 사이에 남은 틈이 FILL 보다 좁으면 선으로 메워짐). thick(점들)은 자리마다 다른 두께. dents = 다 뚫리지 않은 구멍(그 둘레에도 벽 4겹이 둘림)"""
    V, T = tri_mesh(g, size, rings)
    ue, ie, cnt = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0, return_inverse=True, return_counts=True)
    n0, rim_ = len(V), np.nonzero(cnt == 1)[0]
    N, X = np.concatenate([T, ie.reshape(3, -1).T + n0], 1), np.concatenate([V, V[ue].mean(1)])
    C, c = np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]]) / (1 - nu ** 2), V[T].mean(1)
    a, b = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]
    A = X2(a, b)
    dl = np.stack([np.stack([a[:, 1] - b[:, 1], b[:, 0] - a[:, 0]], 1), np.stack([b[:, 1], -b[:, 0]], 1), np.stack([-a[:, 1], a[:, 0]], 1)], 1) / A[:, None, None]
    tt, held = np.full(len(c), t) if thick is None else thick(c), np.hypot(*c.T) < fix
    core = (g if dents is None else g.difference(dents)).buffer(-WALL).buffer(-FILL / 2).buffer(FILL / 2)
    shapely.prepare(core)
    th = np.where(shapely.contains_xy(core, *c.T) & (tt <= t), np.minimum(2 * SKIN, tt), tt)      # 힘을 받는 두께
    Ke, CB, gp = np.zeros((len(T), 12, 12)), [], (np.ones((3, 3)) + 3 * np.eye(3)) / 6
    for q in gp:
        d = np.concatenate([(4 * q[None, :, None] - 1) * dl] + [4 * (q[i] * dl[:, k] + q[k] * dl[:, i])[:, None] for i, k in ((0, 1), (1, 2), (2, 0))], 1)
        B = np.zeros((len(T), 3, 12))
        B[:, 0, 0::2], B[:, 1, 1::2], B[:, 2, 0::2], B[:, 2, 1::2] = d[:, :, 0], d[:, :, 1], d[:, :, 1], d[:, :, 0]
        CB.append(C @ B)
        Ke += np.swapaxes(B, 1, 2) @ CB[-1] * (A / 6 * th)[:, None, None]
    nn = 2 * len(X)
    dof, free = (N[:, :, None] * 2 + np.arange(2)).reshape(-1, 12), np.ones(nn)
    fl, ok = dof.ravel(), np.tile(~held, 3).astype(float)
    at, ia = np.unique(np.stack([T.T.ravel(), np.tile(np.round(th * 100).astype(int), 3)], 1), axis=0, return_inverse=True)      # 꼭짓점과 두께의 짝
    ia = ia.ravel()
    na = np.bincount(ia, weights=ok)
    G, held3 = V[at[:, 0]], na == 0
    free[dof[held].ravel()] = 0.0
    if not fix:
        k = int(V[:, 0].argmin()), int(V[:, 0].argmax())
        free[[2 * k[0], 2 * k[0] + 1, 2 * k[1] + 1]] = 0.0                                     # 떠 있는 판: 힘이 스스로 비기므로 세 곳만 붙들어도 응력은 그대로
    solve, out = block_solver(N, X, Ke, free), []
    for some in loads:
        F, away = np.zeros((len(X), 2)), np.full(len(G), 9e9)
        for cen, r, ang, half, f in some:
            f1, u0 = np.zeros_like(F), np.array([math.cos(ang * DEG), math.sin(ang * DEG)])
            if half is None:
                w = np.where(np.hypot(*(c - cen).T) < r, A, 0.0)
                for i in (3, 4, 5):
                    np.add.at(f1, N[:, i], w[:, None] * u0)
                F += f1 * f / (f1 @ u0).sum()
                continue
            k = rim_[np.abs(np.hypot(*(X[n0 + rim_] - cen).T) - r) < 0.05]
            p0, p1 = V[ue[k, 0]], V[ue[k, 1]]
            for z, wg in ((0.5 - math.sqrt(0.15), 5 / 18), (0.5, 8 / 18), (0.5 + math.sqrt(0.15), 5 / 18)):
                p = p0 * (1 - z) + p1 * z - cen
                x = ((np.degrees(np.arctan2(p[:, 1], p[:, 0])) - ang + 180.0) % 360.0 - 180.0) / half
                q = (np.sqrt(np.maximum(1 - x * x, 0.0)) * wg * np.hypot(*(p1 - p0).T) / np.hypot(*p.T))[:, None] * p
                for at_, s in ((ue[k, 0], (1 - z) * (1 - 2 * z)), (ue[k, 1], z * (2 * z - 1)), (n0 + k, 4 * z * (1 - z))):
                    np.add.at(f1, at_, q * s)
            F += f1 * f / (f1 @ u0).sum()
            arc = LineString([(cen[0] + r * math.cos((ang + o) * DEG), cen[1] + r * math.sin((ang + o) * DEG)) for o in np.linspace(-half, half, 41)])
            away = np.minimum(away, shapely.distance(shapely.points(G), arc))
        F = F.ravel()
        if not fix:                                                                        # 떠 있는 판: 통째로 밀리고 도는 몫을 뺌
            Z = np.zeros((nn, 3))
            Z[0::2, 0], Z[1::2, 1], Z[0::2, 2], Z[1::2, 2] = 1.0, 1.0, -X[:, 1], X[:, 0]
            Z = np.linalg.qr(Z)[0]
            F = F - Z @ (Z.T @ F)
        u, F = np.zeros(nn), free * F
        for _ in range(20):                                                                # 남은 힘이 1억분의 1 아래가 될 때까지 거듭 다듬음(소수 자리 끝에서 생기는 바닥이 100억분의 1쯤)
            r = F - free * np.bincount(fl, weights=np.einsum("ijk,ik->ij", Ke, u[dof]).ravel(), minlength=nn)
            if np.linalg.norm(r) < 1e-8 * np.linalg.norm(F):
                break
            u = u + solve(r)
        else:
            raise RuntimeError("평면 응력 셈이 안 맞음")
        s3 = np.stack([np.einsum("ijk,ik->ij", q, u[dof]) for q in CB])                        # 세모 속 세 점의 응력을 꼭짓점으로 늘여, 두께가 같은 이웃끼리 평균(벽 위의 값)
        val = np.zeros((len(at), 3))
        np.add.at(val, ia, (2 * s3 - s3.sum(0) / 3).reshape(-1, 3) * ok[:, None])
        sx, sy, xy = (val / np.maximum(na, 1)[:, None]).T
        mid, rad = (sx + sy) / 2, np.hypot((sx - sy) / 2, xy)
        out.append(max(float((mid + rad)[~held3].max()), float((rad - mid)[~held3 & (away > 1.5)].max())))
    return out


FILL = 0.9                                        # 뽑는 선 두 줄의 폭: 벽 사이 틈이 이보다 좁으면 성긴 채움이 들어갈 자리가 없어 뽑는 프로그램이 선으로 메움
FEM_H = 0.1                                       # 핀 구멍과 작은 구멍 벽의 세모 크기(0.2·0.14·0.1·0.07 로 나눠 견주면 0.1 의 값이 가장 잘게 나눈 값과 100분의 3 안에서 같음)
E_PL = 3000.0 / (1 - 0.35 ** 2) / 2                 # 두 플라스틱이 맞눌릴 때의 탄성 계수


def contact_len():
    """두 핀이 링크 구멍 벽에 정말 닿는 길이(핀 끝의 비스듬한 모서리를 뺌): (돌리는 크랭크 쪽, 따르는 크랭크 쪽)"""
    return LK1 - max(LK0, PIN0 + PIN_C), min(LK1, PIN2T - PIN_C) - LK0


def bearing(e=0.0):
    """핀과 링크 구멍이 맞눌리는 자리: (힘을 핀 지름과 링크 두께의 넓이로 나눈 면압, 헤르츠 최대 압력, 닿는 폭의 반각 도). e 는 윤곽이 통통한 양"""
    fp, t = max(v[0] for v in pin_forces().values()), min(contact_len())
    R_ = (PR + e) * (PH - e) / (GAP - 2 * e)
    return fp / (2 * (PR + e) * t), math.sqrt(fp / t * E_PL / (math.pi * R_)), math.degrees(math.sqrt(4 * fp / t * R_ / (math.pi * E_PL)) / (PH - e))


@lru_cache(None)
def plate_fem(h=FEM_H):
    """판 안쪽 응력의 최댓값: (따르는 크랭크를 핀에서 옆으로·비스듬히, 돌리는 크랭크를 핀에서, 링크를 두 구멍에서 당기고 밈). 두 크랭크는 축 둘레가 꿈쩍 안 하는 것으로"""
    fp, half = max(v[0] for v in pin_forces().values()), bearing()[2]

    def size(rings):
        """원들 (x, y, 반지름)의 벽에서 h, 멀어질수록 2 mm 까지"""
        r = np.array(rings)
        return lambda q: np.minimum(2.0, h + 0.22 * np.min(np.abs(np.hypot(q[:, None, 0] - r[None, :, 0], q[:, None, 1] - r[None, :, 1]) - r[None, :, 2]), 1))
    dots = lambda g: [(*q.centroid.coords[0], EYE_D / 2) for q in g.geoms]                     # noqa: E731
    t1, t2 = WB1 - WB0 - FLT - FLG_CONE / 2, WB1 - WB0                                         # 돌리는 크랭크: 테 자리는 얇고 굴대 자리는 두꺼움
    th1 = lambda c: np.where(np.hypot(c[:, 0] - A1, c[:, 1]) < FLG + 0.1, t1, np.where(np.hypot(*c.T) < JR, np.where(shapely.contains_xy(crank_dents(), *c.T), 9.2, t2 + 8.0), t2))      # noqa: E731
    th2 = lambda c: np.where(np.hypot(*c.T) < HUB2_R, HUB2 - CB0, np.where(np.hypot(c[:, 0] - C2, c[:, 1]) < PR, PIN2T - CB0, CB1 - CB0))      # noqa: E731
    a = fem(crank2_plan().difference(circ(PIN_B, (C2, 0.0))).difference(circ(POST_R + CLR)), [[((C2, 0.0), PR, q, None, fp)] for q in (24.0, 50.0, 76.0)], CB1 - CB0, size([(C2, 0.0, PIN_B), (0.0, 0.0, HUB2_R)]), th2, POST_R + CLR + 0.6, [(0.0, 0.0, HUB2_R), (C2, 0.0, PR)])
    b = fem(crank_plan().difference(on_crank(pin_hole(0.05))).difference(crank_holes(48)), [[((A1, 0.0), PR + 0.05, q, 45.0, fp)] for q in (99.0, 279.0, 307.0, 335.0)], t2, size([(A1, 0.0, PR), (0.0, 0.0, JR)] + dots(crank_holes())), th1, 5.0, [(0.0, 0.0, JR)], crank_dents())      # 꼭 끼운 핀이라 넓게 닿음
    x = LL / 2
    c = fem(affinity.translate(link_outline().difference(unary_union([circ(PH), circ(PH, (LL, 0.0)), eye_holes(48)])), -x, 0.0), [[((-x, 0.0), PH, q, half, fp), ((x, 0.0), PH, 180.0 - q, half, fp)] for q in (180.0, 0.0)], LK1 - LK0, size([(-x, 0.0, PH), (x, 0.0, PH)] + dots(affinity.translate(eye_holes(), -x, 0.0))))
    return max(a), max(b), max(c)


def pin_moduli():
    """돌리는 크랭크의 핀(납작한 면이 -x): 납작한 면을 따라 굽힐 때와 그 면에 곧게 굽힐 때의 단면 계수. 벽 4겹만"""
    g, out = pin_plan(), []
    for q in (g, affinity.rotate(g, 90.0, origin=(0, 0))):
        c = q.centroid.y
        out.append(side_w(affinity.translate(q, 0.0, -c)) if abs(c) < 1e-6 else (lambda t: _iy(t) - _iy(t.buffer(-WALL)))(affinity.translate(q, 0.0, -c)) / max(abs(q.bounds[1] - c), q.bounds[3] - c))
    return out


def _iy(q):
    c = shapely.get_coordinates(orient(q).exterior)
    x0, y0, x1, y1 = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    return float(((y0 * y0 + y0 * y1 + y1 * y1) * (x0 * y1 - x1 * y0)).sum()) / 12


def bend_plate(plan, t, dz, fp, x0, x1, r_pin, angs):
    """판(가운데에서 dz 떨어진 높이에서 fp 를 받는 크랭크)을 가로로 자른 줄마다: 앞뒤로 굽힘(핀 쪽으로 향한 몫) + 옆으로 굽힘 + 당김, 그리고 비틀림을 당김으로 고쳐 더한 값의 최댓값"""
    best = 0.0
    for x in np.arange(x0, x1, 1.0):
        w = 2 * float(plan.intersection(box(x - 0.05, 0.0, x + 0.05, 99.0)).bounds[3])
        for a in angs:
            fr, ft = abs(math.cos(a * DEG)) * fp, abs(math.sin(a * DEG)) * fp
            s = fr * dz / slab(w, t) + ft * (r_pin - x) / slab(t, w, SKIN, WALL) + fr / (2 * WALL * t + 2 * SKIN * (w - 2 * WALL))
            best = max(best, math.hypot(s, math.sqrt(3) * ft * dz / (2 * (w - WALL) * (t - SKIN) * SKIN)))
    return best


def frame_cut():
    """앞틀 판을 가로·세로·비스듬히 곧게 자른 줄에서 남은 살의 합이 가장 작은 단면 계수(5 mm 마다, 네 방향). 둘레 벽과 가운데 통은 안 셈"""
    g, best = frame_plan(), 1e9
    for a in (0.0, 45.0, 90.0, 135.0):
        q = affinity.rotate(g, a, origin=O1)
        for x in np.arange(-55.0, 55.1, 5.0):
            c = q.intersection(LineString([(O1[0] + x, -200.0), (O1[0] + x, 400.0)]))
            best = min(best, sum(slab(s.length, FR1 - FR0) for s in getattr(c, "geoms", [c]) if s.length > 1.0))
    return best


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    fp = max(v[0] for v in pin_forces().values())
    skw = math.pi * K.SKEWER_D ** 3 / 32
    P = HOLD * (RH - R_FRONT) / (R_FRONT + R_BACK)                                             # 손잡이를 앞으로 당김: 손잡이 쪽 크랭크 앞면과 반대쪽 팔 뒷면이 짝으로 버팀
    pull = (HOLD + P) * R_FRONT
    half = lambda x: float(arm_plan().intersection(box(x - 0.05, 0.0, x + 0.05, 99.0)).bounds[3])      # noqa: E731
    gap = rib_span()
    r0 = fp * (1 - U_PIN) + HOLD * (U_HAND - 1)
    t8, wp = FR1 - FR0, pin_moduli()
    pin = max(abs(math.cos((q - FLAT_A - 90.0) * DEG)) / wp[0] + abs(math.sin((q - FLAT_A - 90.0) * DEG)) / wp[1] for q in np.arange(99.0, 157.0, 2.0))
    f2, f1, fl = plate_fem()
    eye = lambda w: fp / 2 / (2 * w * WALL + (LK1 - LK0 - 2 * WALL) * WALL)                    # noqa: E731,F841
    return [
        ("받침판 기둥 뿌리(링크 힘)", max(fp * (Z_L - Z_PAD) / tube(POST_R + ROOT, POST_B), fp * (Z_L - Z_PAD - ROOT) / tube(POST_R, POST_B)), LIM_X),
        ("따르는 크랭크의 핀 뿌리(세워 뽑음, 힘이 핀 앞끝에 걸림)", fp * (PIN2T - CB1) / tube(PR, PIN_B), LIM_X),
        ("돌리는 크랭크의 핀(눕혀 뽑음, 힘이 뒤끝에 걸림)", fp * (WB0 - PIN0) * pin, LIM_P),
        ("돌리는 크랭크 굴대 뿌리(링크 힘)", fp * (WB1 - Z_L) / tube(JR, BORE), LIM_X),
        ("돌리는 크랭크 굴대 앞쪽(손잡이 끝을 옆으로 50 뉴턴)", HOLD * (Z_HAND - BORE1) / tube(OCTW / 2, BORE), LIM_X),
        ("굴대 비틀림(손잡이 50 뉴턴, 전단을 당김으로 고침)", math.sqrt(3) * HOLD * RH / (2 * tube(OCTW / 2, BORE)), LIM_X),
        ("굴대(손잡이를 앞으로 50 뉴턴 당김)", pull / tube(OCTW / 2, BORE) + (HOLD + P) / (math.pi * ((OCTW / 2) ** 2 - BORE ** 2)), LIM_X),
        ("굴대의 가로 꼬치 구멍 자리", HOLD * (Z_HAND - CROSS_Z) / (2 * ((OCTW - K.FIT_D) / 2) * OCTW ** 2 / 6 * 0.8 - 2 * (BORE - K.FIT_D / 2) * (2 * BORE) ** 3 / 12 / (OCTW / 2)), LIM_X),
        ("따르는 크랭크 판(핀이 판보다 앞에서 받는 힘: 굽힘·당김·비틀림을 함께)", bend_plate(crank2_plan(), CB1 - CB0, Z_L - Z_C2, fp, HUB2_R, C2 - PR, C2, np.arange(22.0, 78.0, 4.0)), LIM_P),
        ("돌리는 크랭크 판(핀이 판보다 뒤에서 받는 힘: 굽힘·당김·비틀림을 함께)", bend_plate(crank_plan(), WB1 - WB0, (WB0 + WB1) / 2 - Z_L, fp, JR, A1 - FLG, A1, np.arange(99.0, 157.0, 4.0)), LIM_P),
        ("따르는 크랭크의 핀 둘레", f2, LIM_P),
        ("돌리는 크랭크의 핀 둘레", f1, LIM_P),
        ("링크의 두 구멍 둘레와 허리", fl, LIM_P),
        ("링크 허리(힘이 두께의 가운데서 6분의 1 만큼 비켜 걸림)", fp * (LK1 - LK0) / 6 / slab(2 * WAIST, LK1 - LK0) + fp / (2 * WALL * (LK1 - LK0) + 2 * SKIN * (2 * WAIST - 2 * WALL)), LIM_P),
        ("손잡이 뿌리(50 뉴턴)", HOLD * (Z_HAND - ARM1) / hollow(KNOB_R), LIM_X),
        ("손잡이 팔(앞으로 50 뉴턴 당김)", max(HOLD * (RH - x) / slab(2 * half(x), ARM1 - ARM0) for x in np.arange(HUB_R, RH - KNOB_R, 1.0)), LIM_P),
        ("손잡이 팔(옆으로 50 뉴턴, 팔의 비틀림을 당김으로)", max(math.hypot(HOLD * (RH - x) / slab(ARM1 - ARM0, 2 * half(x), SKIN, WALL), math.sqrt(3) * HOLD * (Z_HAND - (ARM0 + ARM1) / 2) / (2 * (2 * half(x) - WALL) * (ARM1 - ARM0 - SKIN) * SKIN)) for x in np.arange(HUB_R, RH - KNOB_R, 1.0)), LIM_P),
        ("가로 꼬치(손잡이를 앞으로 50 뉴턴 당김: 팔이 기울며 테를 미는 힘까지)", (HOLD + P) * 2.0 / 4 / skw, LIM_SK),
        ("앞틀 창 사이 둥근 살(한가운데를 50 뉴턴으로 누름)", HOLD * gap / 4 / (RIB * t8 ** 2 / 6), LIM_P),
        ("앞틀 창의 가로 살(50 뉴턴을 하나가 다 받음)", HOLD * (SLOT_W + RIB / 2) / (TIE * t8 ** 2 / 6), LIM_P),
        ("앞틀 판 전체(두 발 사이 가운데를 50 뉴턴으로 누름)", HOLD * max(math.dist(K.hole(a), K.hole(b)) for a in H_LEG for b in H_LEG) / 4 / frame_cut(), LIM_P),
        ("앞틀 가운데 통 뿌리(굴대 뒤끝이 밂)", r0 * (FR0 - BORE0) / _w(2 * BOSS_R, 2 * (BUR + BUG)), LIM_X),
        ("축받이의 테 바로 뒤(손잡이 50 뉴턴이 앞끝을 옆으로 밂)", HOLD * U_HAND * (BUF - FR1) / _w(2 * BUR, 2 * (JR + CLR)), LIM_X),
        ("앞틀 가운데 통 둘레의 판", (r0 * (FR0 - BORE0) + HOLD * U_HAND * t8) * plate_moment(SOLID, BOSS_R) / slab(1.0, t8, 0.0) / 0.6, LIM_P),
        ("앞틀 발 뿌리(옆으로 50 뉴턴을 하나가 다 받음)", HOLD * (FR0 - Z_BASE) / _w(2 * FOOT_R, 2 * (FOOT_R - WALL)), LIM_X),
        ("앞틀 꼬치(옆으로 50 뉴턴을 하나가 다 받음)", HOLD * 3.0 / 2 / skw, LIM_SK),
        ("받침판(기둥 둘레)", fp * Z_L * plate_moment(60.0, BODY2) / slab(1.0, Z_BASE, 0.0), LIM_P),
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
# 아래 상수와 rim·pinch_ref 는 공통 셈법의 참조 함수를 그대로 옮긴 것(한도와 셈을 여기서 바꾸지 말 것).
# 손가락 끼임: 간격에 흔들리지 않는 셈(참조 함수). 정의·근거·쓰는 법은 PINCH-METHOD.txt.
#
# 손가락을 지름 16 에서 12 까지 눌러 넣는 동안의 정역학(가상 일):
#     P * (dn + m*dt) = 손 10 N * ds         dn = 닫힌 거리, dt = 옆으로 스친 거리, ds = 손이 간 거리
#     m = max(0.2, tan(벌어진 각 / 2))       손가락이 그 자리에 머무는 데 꼭 필요한 마찰(가장 작은 = 가장 센 쪽)
# 손가락은 눌릴수록 굳음  P = F * x**2,  x = (16 - 눌린 지름) / 4.   16 → 12 의 모든 걸음에서 손이 이길 수 있는 가장 큰 F 가 누르는 힘:
#     F = min_{16 → 12} 손 10 N * ds / (x**2 * (dn + m*dt))
# 두 면이 90도 넘게 벌어지면(둘 다 손가락을 같은 쪽으로 밂) 뺌. 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈. 그 밖의 예외 없음.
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
NIP_N = 720


def nip_bodies():
    """이름 → (함께 도는 무리, 자기 좌표의 윤곽, 앞면 높이). 세 링크와 핀은 앞틀 속이라 손가락이 못 닿음(실제 입체로 reach 가 확인). 앞틀의 창은 손가락이 못 들어가는 폭이라 윤곽에 안 넣음"""
    loc = lambda g: affinity.translate(g, -O1[0], -O1[1])                                  # noqa: E731
    half = lambda g: affinity.rotate(g, 180.0, origin=(0, 0))                              # noqa: E731
    return {"손잡이 팔": ("d", half(arm_plan()), ARM1), "손잡이": ("d", half(circ(KNOB_R, (RH, 0.0), 48)), KNOB_TOP), "가운데 통": ("d", half(hub_plan()), HUB),
            "앞틀": ("f", loc(frame_outline()), FR1), "축받이": ("f", circ(FLR), BUF), "받침판": ("f", loc(base_plan()), Z_BASE)}


def pinch(grow=0.0, thin=False, n=NIP_N):
    """손가락 끼임(공통 셈법). grow: 모든 윤곽이 이만큼 크거나 작게 뽑혔을 때(두 축 사이의 오차는 앞틀 속에만 있어 겉의 틈을 안 바꿈). thin: 가는 손가락(지름 10 을 7.5 까지).
    예외를 하나도 쓰지 않음: 두 면이 90도 넘게 벌어져 밀려나는 자리도, 다른 부품이 먼저 누르는 자리도 빼지 않고 셈. 손잡이 팔은 앞틀의 앞면 위에만 있어(팔 끝이 늘 앞틀 안쪽) 앞틀·받침판과는 겹쳐 지나가는 바닥이지 다가오는 옆면이 아님. 팔이 정말 늘 안쪽인지는 check 가 따로 확인함"""
    f = np.arange(n) * 360.0 / n
    ds = np.full(n, (RH + KLOBE) * 2 * math.pi / n)
    bod = {nm: (g_, p.buffer(grow) if grow else p, z) for nm, (g_, p, z) in nip_bodies().items()}
    place = lambda g_, k: (f[k] * DEG, (0.0, 0.0)) if g_ == "d" else (0.0, (0.0, 0.0))   # noqa: E731
    global FING_D
    keep = FING_D
    try:
        if thin:
            FING_D = 10.0
        r = pinch_ref(bod, place, n, lambda a, b: ds, step=1.0, first=False, open_max=180.0, squeeze=7.5 if thin else SQUEEZE)
    finally:
        FING_D = keep
    return {k: dict(F=v["F"], f=float(f[v["at"][0]]), pt=v["pt"], ang=v["ang"]) for k, v in r.items()}


NIPS = {"n": {}, "t": dict(thin=True), "p": dict(grow=0.3), "m": dict(grow=-0.3), "tp": dict(grow=0.3, thin=True), "tm": dict(grow=-0.3, thin=True)}
for _k, _kw in NIPS.items():
    globals()[f"pinch_{_k}"] = lambda kw=_kw: pinch(**kw)


# ═════════════════ 앞틀과 받침판이 안 들리는가 ═════════════════
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def anchor_pull():
    """꼬치 하나가 받는 뽑는 힘의 최댓값. 앞틀과 받침판을 같은 꼬치들이 잡음(앞틀 윤곽을 축으로 들리려 하는 것으로 셈: 받침판보다 작아 더 나쁜 쪽). 손잡이 각 15도마다, 손 10 N 은 26 방향, 50 N 은 옆으로 12 방향과 앞으로 당기기·비스듬히 당기기"""
    plan, pegs = frame_outline().simplify(0.3), [K.hole(h) for h in H_LEG]
    out = {}
    put_ = lambda k, p, F: out.__setitem__(k, max(out.get(k, 0.0), peg_pull_multi(plan, pegs, [(p, F)])[0]))      # noqa: E731
    for a in np.arange(0.0, 360.0, 15.0):
        h, e = (*knob_xy(a), Z_HAND), (*world(a + 180.0, RH + KLOBE, O1), ARM1)
        for d in DIRS:
            put_("손잡이에 10(26방향)", h, tuple(HAND * x for x in d))
        put_("손잡이를 앞으로 50", h, (0.0, 0.0, HOLD))
        put_("손잡이 팔 끝을 앞으로 50", e, (0.0, 0.0, HOLD))
        for j in range(12):
            u = (math.cos(30 * j * DEG), math.sin(30 * j * DEG))
            put_("손잡이를 옆으로 50", h, (HOLD * u[0], HOLD * u[1], 0.0))
            put_("손잡이를 앞으로 비스듬히(15도) 50", h, (HOLD * math.sin(15 * DEG) * u[0], HOLD * math.sin(15 * DEG) * u[1], HOLD * math.cos(15 * DEG)))
    for q in shapely.get_coordinates(frame_outline().simplify(0.5).exterior):
        put_("앞틀 가장자리를 앞으로 50", (*q, FR1), (0.0, 0.0, HOLD))
    return out


# ═════════════════ 놀음 ═════════════════
@lru_cache(None)
def looseness():
    """두 굴대의 틈까지 다 쓸 때: (손잡이를 붙잡고 따르는 크랭크가 한쪽으로 흔들리는 각의 최댓값과 최솟값, 따르는 크랭크를 붙잡고 손잡이가 헛도는 각의 최댓값)"""
    f = np.arange(0.0, 360.0, 1.0)
    a = np.array([driven(f, sd, ox=play() * ox, oy=play() * oy) for (ox, oy), sd in itertools.product(EIGHT, (1, -1))])
    mid = driven(f)
    a = a + 360.0 * np.round((mid - a) / 360.0)
    lo, hi = a.min(axis=0), a.max(axis=0)
    half = np.maximum(hi - mid, mid - lo)
    fs = np.linspace(-30.0, 390.0, 4201)                                                    # 따르는 크랭크가 한 자리에 서 있을 때 손잡이가 있을 수 있는 범위
    b = np.array([driven(fs, sd, ox=play() * ox, oy=play() * oy) for (ox, oy), sd in itertools.product(EIGHT, (1, -1))])
    b = np.maximum.accumulate(b + 360.0 * np.round((driven(fs) - b) / 360.0), axis=1)
    want = driven(f)
    back = np.array([np.interp(want, q, fs) for q in b])
    tk = np.array([float(driven(30.0 * k)) for k in range(13)])
    wide = np.abs((np.diff(tk) + 180.0) % 360.0 - 180.0)                                       # 눈금 k 와 k + 1 사이
    part = max(half[30 * k % 360] / min(wide[k], wide[k - 1]) for k in range(12))
    return float(half.max()), float(half.min()), float((back.max(axis=0) - back.min(axis=0)).max()), float(part), float(wide.min())


# ═════════════════ 통통하게·홀쭉하게 뽑혀도 ═════════════════
def layer_gaps(e=0.0, dp=0.0):
    """같은 층에서 서로 지나가는 것들의 가장 좁은 틈(2도마다, 두 쪽, 두 굴대의 틈을 여덟 쪽으로 다 쓴 채). 윤곽이 e 만큼 통통하면 둘 다 부푼 것으로"""
    out = {}
    low = lambda k, v: out.__setitem__(k, min(out.get(k, 99.0), v - 2 * e))                  # noqa: E731
    eye2, fl, hub = tube_plan(), flag_plan(), circ(HUB2_R)
    in1, in2 = (shapely.LinearRing(circ(r - RIM_W, c, 192).exterior.coords) for r, c in ((R_CUP, (0.0, D)), (R_LOW, (0.0, 0.0))))
    inner = affinity.translate(frame_outline().buffer(-RIM_W, 24), -O2[0], -O2[1]).exterior
    feet = [circ(FOOT_R, (K.hole(h)[0] - O2[0], K.hole(h)[1] - O2[1])) for h in H_LEG]
    boss = circ(BOSS_R, (0.0, D))
    for (ox, oy), sd in itertools.product(EIGHT, (1, -1)):
        kw = dict(e=e, dp=dp, ox=play(e) * ox, oy=play(e) * oy)
        ax = (kw["ox"], D + dp + kw["oy"])
        for f in np.arange(0.0, 360.0, 2.0):
            a, c = link_pose(f, sd, **kw)
            th = float(driven(f, sd, **kw))
            lk, tb = put(link_outline(), a, c), put(eye2, a, c)
            c1, c2, fg = put(crank_plan(), f, ax), put(crank2_plan(), th, (0.0, 0.0)), put(fl, th, (0.0, 0.0))
            low("링크~따르는 크랭크의 통", lk.distance(hub))
            low("링크~깃발", lk.distance(fg))
            low("링크의 통~돌리는 크랭크", tb.distance(c1))
            low("링크의 통~앞틀의 통", tb.distance(boss))
            low("깃발~돌리는 크랭크", fg.distance(c1))
            for k, g in (("링크", lk), ("돌리는 크랭크", c1), ("따르는 크랭크", c2)):
                low(f"{k}~앞틀의 둘레 벽과 발", min(g.distance(inner), *(g.distance(q) for q in feet)))
    return out


@lru_cache(None)
def fat_rows():
    """FAT 의 오차마다: dict(side 핀과 링크 구멍 사이에 남는 틈(한쪽), room 같은 층끼리의 가장 좁은 틈과 그 짝, lock·hand 잠기기 시작하는 마찰, turn 끊기지 않고 한 바퀴 도는가, hit 두 핀과 링크를 10도마다 두 쪽으로 댄 채의 겹침 최대)"""
    out = []
    f = np.arange(0.0, 361.0, 1.0)
    for e, dp in FAT:
        ls = layer_gaps(e, dp)
        k = min(ls, key=ls.get)
        turn = all(abs(float(np.ptp(t[[0, -1]])) - 360.0) < 1e-6 and np.diff(t).min() > 0 for (ox, oy), sd in itertools.product(EIGHT, (1, -1)) for t in [np.degrees(np.unwrap(driven(f, sd, e=e, dp=dp, ox=play(e) * ox, oy=play(e) * oy) * DEG))])
        v, p1, c2, lk = 0.0, pin_local(e), crank2_local(e), link_local(e)
        for g in np.arange(0.0, 360.0, 10.0):
            for sd in (1, -1):
                a, c = link_pose(g, sd, e=e + 0.01, dp=dp)
                m = lk.rotate((0.0, 0.0, a)).translate((*c, 0.0))
                v = max(v, hit(m, p1.rotate((0.0, 0.0, g)).translate((0.0, D + dp, 0.0))), hit(m, c2.rotate((0.0, 0.0, float(driven(g, sd, e=e + 0.01, dp=dp))))))
        lo = locks(e, dp)
        out.append(dict(side=GAP - 2 * e, room=ls[k], who=k, lock=lo[0], back=lo[3], hand=min(lo[2].values()), turn=turn, hit=v))
    return out


# ═════════════════ 실제 입체로 확인 ═════════════════
def _run_solid(part):
    """실제 입체를 3도마다 한 바퀴, 두 쪽으로 돌릴 때처럼 핀을 구멍 벽에 댄 채: (움직이는 것끼리와 앞틀·받침판의 겹침 최대, 어디, 따르는 크랭크를 0.6도 뒤로 돌리면 링크에 파고드는 부피의 최솟값, 자세 수)"""
    worst, who, bite, n, st = 0.0, "", 1e9, 0, statics()
    for f in np.arange(0.0, 360.0, 3.0)[part::2]:
        dr = drive_solids(float(f))
        for sd in (1, -1):
            lk, th = link_solid(f, sd * 0.98), float(driven(f, sd * 0.98))
            fo = follow_solid(th)
            n += 1
            pairs = [("돌리는 크랭크", dr["돌리는 크랭크"], "링크", lk), ("핀", dr["핀"], "링크", lk), ("링크", lk, "따르는 크랭크", fo), ("돌리는 크랭크", dr["돌리는 크랭크"], "따르는 크랭크", fo), ("핀", dr["핀"], "따르는 크랭크", fo)]
            pairs += [(a, b, c, st[c]) for a, b in (("링크", lk), ("따르는 크랭크", fo), ("돌리는 크랭크", dr["돌리는 크랭크"]), ("핀", dr["핀"])) for c in ("앞틀", "받침판", "축받이")]
            for a, x, b, y in pairs:
                v = hit(x, y)
                if v > worst:
                    worst, who = v, f"{a}~{b} {f:.0f}도"
            bite = min(bite, hit(lk, follow_solid(th - sd * 0.6)))
    return worst, who, bite, n


def run_0():
    return _run_solid(0)


def run_1():
    return _run_solid(1)


@lru_cache(None)
def nominal_overlaps():
    """서 있는 것끼리, 움직이는 것끼리, 움직이는 것과 서 있는 것(15도마다)"""
    st, worst, who, n = statics(), 0.0, "", 0
    pairs = [(p, q, st[p], st[q]) for p, q in itertools.combinations(st, 2) if {p, q} != {"뒤판", "바닥판"}]
    for k in range(24):
        m = movers(15.0 * k)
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


SEAT = 2 * AX / (R_FRONT + R_BACK)                # 앞뒤 틈이 닫히는 각(앞은 크랭크 앞면이 앞틀 통에, 뒤는 손잡이 팔이 앞틀 판에)
BORE_TILT = 2 * CLR / (BORE1 - BORE0)             # 구멍 틈이 닫히는 각
TILT2 = 2 * CLR / (HUB2 - CB0)                    # 따르는 크랭크의 통이 기둥에서 기울 수 있는 각
LIFT2 = TILT2 * R_TIP + WB0 - HUB2                # 그때 깃발 끝이 앞으로 나올 수 있는 가장 큰 양(앞뒤로 노는 것까지)


@lru_cache(None)
def tilt_hits():
    """틈만큼 가장 나쁘게 기울고 비켜도(여덟 방향) 넓은 면끼리 말고는 안 닿는가: (돌리는 크랭크와 핀~받침판·앞틀(굴대 구멍과 통의 뒤끝은 뺌), 돌리는 크랭크~링크(핀의 테가 얹히는 앞면은 뺌), 돌리는 크랭크와 핀~따르는 크랭크, 따르는 크랭크~앞틀) 겹침 최대. 12 자세"""
    st, out = statics(), [0.0] * 4
    fr = st["앞틀"] - _cyl(BOSS_R + 0.6, BOSS0 - 1.0, BOSS0 + 0.6, *O1) - _cyl(BUR + BUG + 0.6, BOSS0 - 1.0, FR1 + 1.0, *O1)
    for f in range(0, 360, 30):
        mv = movers(float(f))
        for az in range(0, 360, 45):
            sh = (CLR * math.cos(az * DEG), CLR * math.sin(az * DEG), 0.0)
            for z in (AX, -AX):
                d, p = (up(tilt_solid(m, SEAT, az, (*O1, (BORE0 + BORE1) / 2)), z).translate(sh) for m in (mv["돌리는 크랭크"], mv["핀"]))
                out[0] = max(out[0], hit(d, st["받침판"]), hit(d, fr), hit(p, st["받침판"]))
                out[1] = max(out[1], hit(d, up(mv["드래그 링크"], CB1 - LK0)))
                out[2] = max(out[2], hit(d, mv["따르는 크랭크"]), hit(p, mv["따르는 크랭크"]))
            t = up(tilt_solid(mv["따르는 크랭크"], TILT2, az, (*O2, (CB0 + HUB2) / 2)), WB0 - HUB2)
            out[3] = max(out[3], hit(t, st["앞틀"]))
    return tuple(out)


@lru_cache(None)
def hold_parts():
    """안 빠짐: (노는 만큼 갔을 때의 겹침 최대, {무엇: 더 가면 겹치는 부피의 최솟값}). 네 자세"""
    st, free, out = statics(), 0.0, {}
    low = lambda k, vs: out.__setitem__(k, min([out.get(k, 1e9)] + list(vs)))              # noqa: E731
    fr = st["앞틀"]
    for f in (0.0, 70.0, 180.0, 250.0):
        m = movers(f)
        a = (f + 180.0) * DEG
        out_ = lambda s, d=0.0: (-s * math.sin(a), s * math.cos(a), d)                     # noqa: E731,B023  가로 꼬치가 뻗은 쪽(+ 가 넣는 구멍 쪽)
        lk = m["드래그 링크"]
        free = max(free, hit(up(lk, FLG0 - LK1 - 0.02), m["핀"]), hit(up(lk, FLG0 - LK1 - 0.02), fr), hit(up(m["따르는 크랭크"], LK0 - CB1 - 0.02), lk), hit(up(m["돌리는 크랭크"], AX - 0.02), fr), hit(up(m["손잡이 팔"], -AX + 0.02), st["축받이"]))
        low("따르는 크랭크를 앞으로(링크)", (hit(up(m["따르는 크랭크"], z), lk) for z in (0.7, 1.0, 2.0)))
        low("링크를 앞으로, 돌리는 크랭크 쪽 끝(돌리는 크랭크)", (hit(up(lk, z), m["돌리는 크랭크"]) for z in (0.8, 1.2, 2.0)))
        low("링크를 앞으로, 따르는 크랭크 쪽 끝(앞틀)", (hit(up(lk, z), fr) for z in (0.8, 1.2, 2.0)))
        low("돌리는 크랭크를 앞으로(앞틀)", (hit(up(m["돌리는 크랭크"], z), fr) for z in (0.4, 1.0, 2.0)))
        low("손잡이 팔을 뒤로(축받이의 테)", (hit(up(m["손잡이 팔"], -z), st["축받이"]) for z in (0.4, 1.0, 2.0)))
        low("축받이를 뒤로(앞틀)", (hit(up(st["축받이"], -z), fr) for z in (0.4, 1.0, 2.0)))
        low("축받이를 앞으로(손잡이 팔)", (hit(up(st["축받이"], z), m["손잡이 팔"]) for z in (0.4, 1.0, 2.0)))
        low("손잡이 팔을 앞으로(가로 꼬치)", (hit(up(m["손잡이 팔"], z), m["가로 꼬치"]) for z in (0.6, 1.0, 2.0)))
        low("가로 꼬치를 넣은 쪽으로 도로(빗장 꼬치)", (hit(m["가로 꼬치"].translate(out_(s)), m["빗장 꼬치"]) for s in (1.0, 2.0, 5.0)))
        low("가로 꼬치를 반대쪽으로(통의 막힌 끝)", (hit(m["가로 꼬치"].translate(out_(-s)), m["손잡이 팔"]) for s in (0.6, 1.0, 2.0)))
        low("빗장 꼬치를 뒤로(손잡이 팔의 막힌 바닥)", (hit(up(m["빗장 꼬치"], -z), m["손잡이 팔"]) for z in (0.4, 1.0, 2.0)))
        low("핀을 앞으로(돌리는 크랭크)", (hit(up(m["핀"], z), m["돌리는 크랭크"]) for z in (0.6, 1.0, 2.0)))
        low("핀을 뒤로(링크)", (hit(up(m["핀"], -z), up(lk, CB1 - LK0)) for z in (1.0, 1.4, 2.0)))
    return free, out


@lru_cache(None)
def finger_scan():
    """손가락(지름 16, 끝 15 mm)이 손잡이를 감쌀 자리와 다른 것 사이의 가장 가까운 거리, 그리고 손잡이와 한 몸으로 도는 팔의 판까지의 거리(따로)"""
    best, who, own = 99.0, "", 99.0
    for a in range(0, 360, 5):
        fz = _cyl(FING_D / 2, KNOB_TOP - FING_L, KNOB_TOP, *knob_xy(float(a)), 48)
        d = {**drive_solids(float(a)), **statics()}
        arm = d["손잡이 팔"]
        d["손잡이 팔"] = arm.trim_by_plane((0.0, 0.0, 1.0), ARM1 + 0.01) - _cyl(KNOB_R + 0.05, ARM1, 60.0, *knob_xy(float(a)), 96)      # 가운데 통
        own = min(own, float(fz.min_gap(arm.trim_by_plane((0.0, 0.0, -1.0), -ARM1 + 0.01), 25.0)))
        for k, m in d.items():
            if not m.is_empty() and _bb_hit(fz, m, 25.0):
                g = float(fz.min_gap(m, 25.0))
                if g < best:
                    best, who = g, k
    return best, who, own


REACH_D = 7.5                                     # 가는 손가락(지름 10)이 눌린 굵기


def _reach(part, of=3, dz=1.0):
    """실제 입체에 지름 REACH_D 공(가는 손가락 끝이 눌린 것: 더 굵은 손가락은 어떤 기울기로도 이 공이 간 데까지만 감)을 바깥에서 굴려 넣어 봄(n218 의 셈): (살펴본 자세 수, {앞틀 속 부품: 공이 다가간 가장 가까운 거리})"""
    r = REACH_D / 2
    win = box(*base_plan().bounds).buffer(18.0, join_style=2)
    zc = np.array(sorted({*np.arange(-1.0, HUB + 6.0, dz)} | {Z_BASE - 0.01, Z_PAD - 0.01, RIM0 + 0.01, FR0 + 0.01, FR1 - 0.01, BUF - 0.01, ARM0 + 0.01, ARM1 - 0.01}))      # 면 바로 안쪽도 꼭 자름
    fs, near = np.arange(0.0, 360.0, 30.0)[part::of], {}
    lay = lambda ms: [unary_union([K.D.man_slice(m, float(z)).intersection(win) for m in ms]).buffer(0).simplify(0.02) for z in zc]   # noqa: E731
    still = lay(list(statics().values()))
    for f in fs:
        d = movers(float(f))
        inner = {k: lay([d[k].trim_by_plane((0.0, 0.0, -1.0), -FR0)]) for k in ("돌리는 크랭크", "핀", "드래그 링크", "따르는 크랭크")}
        wall = [a.union(b) for a, b in zip(still, lay([d["손잡이 팔"], d["돌리는 크랭크"], d["가로 꼬치"], d["빗장 꼬치"]]))]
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
        for i in range(len(zc)):
            g = unary_union([free[a][b] for a, b in got if a == i])
            for k, m in inner.items():
                for j in range(len(zc)):
                    if not g.is_empty and not m[j].is_empty and abs(zc[j] - zc[i]) <= r + 12.0:
                        near[k] = min(near.get(k, 99.0), max(math.hypot(g.distance(m[j]), zc[j] - zc[i]) - r, 0.0))
    return len(fs), near


for _k in range(3):
    globals()[f"reach_{_k}"] = lambda k=_k: _reach(k)


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때(5도마다 한 바퀴) 앞틀의 살과 손잡이 팔에 안 가린 몫 {무엇: (평균, 최솟값)}. 세 링크는 서로 앞에서 가린 데를 뺀(앞틀이 없을 때 보일) 넓이에 견줌"""
    out = {}
    for f in range(0, 360, 5):
        d = fronts(float(f))
        cov = unary_union([frame_plan(), d["손잡이 팔"], circ(JR, O1)])
        vis = {"돌리는 크랭크와 핀": d["돌리는 크랭크"], "드래그 링크": d["드래그 링크"].difference(d["돌리는 크랭크"]), "따르는 크랭크": d["따르는 크랭크"].difference(d["돌리는 크랭크"]).difference(d["드래그 링크"]),
               "핀": d["핀"], "따르는 크랭크의 핀": circ(PR, d["핀 2"]), "깃발": d["깃발"]}
        for k, g in vis.items():
            out.setdefault(k, []).append(g.difference(cov).area / g.area)
    return {k: (float(np.mean(v)), float(np.min(v))) for k, v in out.items()}


ASM = 99.2                                        # 조립하는 자세 = 책 그림의 자세(모델의 t = 0)


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(ASM), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])                           # noqa: E731
    way = lambda m, oth, zs: max(most(up(m, z), oth) for z in zs)                          # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]

    def add(nm, m, top, dz=1.0):
        out.append((nm, way(m, cur, np.arange(0.0, top + 0.1, dz))))
        cur.append(m)
    cur = []                                                                               # 책상 위에서 한 덩어리로 만든 뒤 뒤판에 댐
    add("받침판", st["받침판"], 30.0, 2.0)
    add("따르는 크랭크", mv["따르는 크랭크"], 40.0)
    add("링크", mv["드래그 링크"], 40.0)
    add("핀(링크의 구멍에)", mv["핀"], 20.0, 0.5)
    add("돌리는 크랭크(핀 위에)", mv["돌리는 크랭크"], 40.0)
    add("앞틀", st["앞틀"], 60.0)
    for i in range(len(H_LEG)):                                                            # 받침판 뒷면까지만(8 mm 덜) 넣어 둠
        k = f"고정 꼬치 {i + 1}"
        out.append((k, way(up(st[k], -SK_BACK), cur, np.arange(0.0, 60.1, 2.0))))
    cur += [up(st[f"고정 꼬치 {i + 1}"], -SK_BACK) for i in range(len(H_LEG))]
    add("축받이", st["축받이"], 60.0)
    add("손잡이 팔", mv["손잡이 팔"], 30.0)
    a = (ASM + 180.0) * DEG
    out.append(("가로 꼬치(통의 열린 옆구멍으로)", max(most(mv["가로 꼬치"].translate((-float(x) * math.sin(a), float(x) * math.cos(a), 0.0)), cur) for x in np.arange(0.0, 60.1, 2.0))))
    cur.append(mv["가로 꼬치"])
    add("빗장 꼬치", mv["빗장 꼬치"], 30.0)
    bd = [st["뒤판"], st["바닥판"]]
    out.append(("한 덩어리를 뒤판 앞에 대기", max(way(m, bd, np.arange(0.0, 40.1, 2.0)) for m in cur)))
    out.append(("고정 꼬치 밀어 넣기", max(way(st[f"고정 꼬치 {i + 1}"], bd + [st["받침판"], st["앞틀"], st["축받이"], mv["손잡이 팔"]], np.arange(0.0, 8.1, 1.0)) for i in range(len(H_LEG)))))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
frame_make = lru_cache(None)(lambda: _flat(frame_asm().rotate((180.0, 0.0, 0.0))))      # 매끈한 앞면을 바닥에
follow_make = lru_cache(None)(lambda: _flat(crank2_local()))
bush_make = lru_cache(None)(lambda: _flat(bush_asm().rotate((180.0, 0.0, 0.0))))         # 넓은 테의 앞면을 바닥에
link_make = lru_cache(None)(lambda: _flat(link_local()))
crank_make = lru_cache(None)(lambda: _flat(crank_local()))
pin_make = lru_cache(None)(lambda: _flat(pin_flat().rotate((0.0, -90.0, 0.0))))         # 납작한 면을 바닥에
arm_make = lru_cache(None)(lambda: _flat(arm_local()))

PARTS = [
    dict(file="231-base.stl", label="받침판(짧은 기둥이 선 판)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요"),
    dict(file="231-frame.stl", label="앞틀(좁은 창이 많이 뚫린 덮개)", count=1, make=frame_make, pose="눈금이 새겨진 매끈한 앞면을 바닥에 놓고, 둘레 벽과 발이 위로 서게 뽑아요"),
    dict(file="231-bush.stl", label="축받이(넓은 테가 달린 통)", count=1, make=bush_make, pose="넓은 테를 바닥에 놓고 통이 위로 서게 뽑아요"),
    dict(file="231-follower.stl", label="따르는 크랭크(핀과 깃발이 선 팔)", count=1, make=follow_make, pose="평평한 면을 바닥에 놓고 핀과 깃발이 위로 서게 뽑아요. 눈에 띄는 색으로 뽑으면 좋아요"),
    dict(file="231-link.stl", label="드래그 링크(한쪽에 반쪽 통이 솟은 막대)", count=1, make=link_make, pose="평평한 면을 바닥에 놓고 반쪽 통이 위로 서게 뽑아요"),
    dict(file="231-crank.stl", label="돌리는 크랭크(굵은 굴대가 선 팔)", count=1, make=crank_make, pose="넓은 판을 바닥에 놓고 굴대가 위로 서게 뽑아요"),
    dict(file="231-pin.stl", label="핀(가운데에 테가 있는 짧은 기둥)", count=1, make=pin_make, pose="한쪽 옆의 납작한 면을 바닥에 놓고 눕혀서 뽑아요. 작으니 테두리(바닥에 넓게 붙이는 얇은 판)를 켜요"),
    dict(file="231-arm.stl", label="손잡이 팔(굵은 손잡이가 선 판)", count=1, make=arm_make, pose="넓은 판을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_LEG, count=len(H_LEG), use="고정 꼬치(앞틀과 받침판을 지나 뒤판에)", at=list(H_LEG)),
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
SWAY_TXT, LASH_TXT = 6, 11                        # 글에 적은 각(도): 따르는 크랭크가 흔들리는 각, 손잡이가 헛도는 각. 잰 값을 올림한 것과 맞는지 검사
OUT0 = SK_LEG - FR1                               # 책상에서 꼬치를 받침판 뒷면까지만 넣었을 때 앞으로 남는 길이

GUIDE = dict(
    principle="크랭크는 축에 붙어서 도는 팔이에요. 여기에는 크랭크가 둘 있는데, 두 축이 위아래로 조금 어긋나 있어요. 드래그 링크라는 긴 막대가 두 크랭크의 끝을 이어요. "
              "손잡이로 앞쪽의 돌리는 크랭크를 돌리면 링크가 뒤쪽의 따르는 크랭크를 밀거나 끌어서 함께 돌려요. 둘 다 똑같이 한 바퀴를 돌아요. "
              "그런데 축이 어긋나 있어서 링크가 미는 방향이 계속 바뀌어요. 그래서 손잡이를 고르게 돌려도 따르는 크랭크는 2배쯤 빨라졌다가 절반으로 느려져요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "7번까지는 책상에서 해요. 그림은 어디에 올지 보이게 뒤판 위에 그렸어요. 받침판을 책상에 눕혀요. 기둥이 위를 봐요. 따르는 크랭크를 기둥에 끼워요. 핀과 깃발이 위를 보고, 팔은 왼쪽 위로 가게 돌려 놓아요. 뻑뻑하면 구멍 안을 사포로 다듬어요.",
        "드래그 링크를 올려요. 반쪽 통이 솟은 쪽 구멍을 따르는 크랭크의 핀에 끼워요. 통이 위를 봐요. 링크의 반대쪽 끝은 오른쪽 위로 가게 해요. 링크가 기둥의 왼쪽 위로 비켜 지나가면 맞아요. "
        "핀을 링크의 그 남은 구멍에 세워 넣어요. 넓은 테가 링크에 얹혀요. 핀 끝에 옴폭한 네모 표시가 있는 쪽이 위예요. 테에서 더 긴 쪽이 링크 속으로 들어가요.",
        "돌리는 크랭크를 굴대(가운데에서 도는 굵은 기둥)가 위를 보게 들고, 팔 끝의 큰 구멍을 핀에 맞춰요. "
        "구멍으로 핀이 보여요. 핀의 납작한 옆을 구멍의 납작한 옆에 맞추고, 테가 판 속으로 들어갈 때까지 눌러요. 돌리는 크랭크의 팔은 위쪽으로 가요.",
        f"앞틀의 큰 구멍 한가운데로 굴대가 나오게 덮어요. {SK_LEG} mm 꼬치 {len(H_LEG)}개를 둘레의 작은 구멍에 하나씩 꽂아요. 받침판 뒷면까지만 밀어요. 앞으로 {OUT0:.0f} mm쯤 남아요. 이제 통째로 들어도 속이 안 쏟아져요.",
        "축받이(굴대를 감싸는 통)를 굴대에 끼워 앞틀의 큰 구멍에 꽂아요. 넓은 테가 앞틀에 닿을 때까지 눌러요. 뻑뻑하면 통의 겉을 사포로 다듬어요.",
        f"앞으로 나온 팔각 굴대에 손잡이 팔을 끼워요. 가운데 통의 뾰족한 바늘이 돌리는 크랭크의 핀 쪽을 가리키게 해요. 손잡이는 핀의 반대쪽이에요. 통의 옆 구멍에 {SK_X} mm 꼬치 1개를 넣고, 남은 꼬치로 눌러 끝까지 밀어요. "
        f"통에서 옆으로 튀어나온 귀의 앞 구멍에 {SK_K} mm 꼬치 1개를 꽂아요. 이 꼬치가 빗장이 되어 가로 꼬치가 도로 못 나와요. 그래서 손잡이 팔도 안 빠져요.",
        f"통째로 들어 뒤판 앞에 대요. 꼬치를 {'·'.join(H_LEG)} 구멍에 맞춰요. 남은 꼬치로 하나씩 눌러 뒤판 뒤로 2 mm 나오게 해요. 이제 앞틀을 살짝 당겨도 안 빠져요.",
        "손잡이를 쥐고 천천히 돌려요. 바늘이 안쪽의 고른 눈금을 하나 지날 때마다 멈춰 봐요. 그때 깃발은 바깥쪽 눈금을 꼭 하나씩 지나요. 굵은 눈금이 서로 짝이에요. 손잡이가 맨 위를 지날 때 깃발이 가장 빠르고, 왼쪽을 지날 때 가장 느려요. "
        f"구멍이 핀보다 조금 커서 돌리는 쪽을 바꾸면 손잡이가 {LASH_TXT}도까지 헛돌아요. 손잡이를 붙잡고 있어도 깃발은 이쪽저쪽으로 {SWAY_TXT}도까지 흔들려요.",
    ],
    ask=["안쪽 눈금은 간격이 고른데 바깥쪽 눈금은 왜 고르지 않을까요? 바깥쪽 눈금이 가장 넓게 벌어진 곳은 어디인가요?",
         "두 축을 한 줄에 놓으면 깃발의 빠르기는 어떻게 될까요? 두 축을 더 멀리 떼면요?"],
    simplify=[
        "두 축 사이, 두 크랭크와 링크의 길이, 빨라지고 느려지는 정도, 바깥쪽 눈금의 자리는 모델(책의 기계를 본뜬 3D 설계)과 같아요.",
        "모델은 돌리는 크랭크가 맨 뒤에 있고 따르는 크랭크가 맨 앞에 있어요. 여기서는 앞뒤 차례를 바꿨어요. 손으로 돌리는 쪽이 앞에 와야 하니까요. 앞에서 본 움직임은 똑같아요.",
        "모델은 앞쪽 축을 가는 기둥 하나로 받쳐요. 여기서는 받침판을 다 덮는 앞틀과 거기에 꽂은 축받이가 받쳐요. 크랭크와 링크가 가위처럼 오므라드는 사이에 손가락이 못 들어가게 덮개도 되어 줘요. 대신 좁은 창을 많이 내서 안이 보이게 했어요. 앞틀의 살이 안쪽을 조금 가려요.",
        f"핀은 지름 {2 * M_PIN * SC:.0f} mm에서 {2 * PR:.1f} mm로 굵게 했어요. 부러지지 않게 하려고요. 링크의 구멍은 핀보다 {2 * GAP:.1f} mm 넓어요. 조금 굵거나 가늘게 뽑혀도 돌아가게 하려고요. 그래서 모델에는 없는 헛도는 양이 생겨요.",
        "크랭크의 팔은 모델보다 넓적해요. 링크가 팔보다 앞이나 뒤에서 밀어서 팔이 휘거나 비틀리려고 하기 때문이에요.",
        "돌리는 크랭크의 핀은 따로 뽑아 끼워요. 눕혀서 뽑으면 층이 핀을 따라가서 훨씬 질겨요.",
        "책의 그림에는 손잡이와 깃발이 없어요. 여기서는 돌리는 크랭크 축에 손잡이 팔을 달고, 따르는 크랭크 끝에 깃발을 세웠어요. 깃발이 바깥쪽 둥근 창 바로 뒤로 지나가서 빠르기가 바뀌는 것이 잘 보여요. 손잡이의 각을 보는 안쪽 눈금도 더했어요.",
    ],
    note="여덟 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽은 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율)은 15퍼센트로 뽑아요. 벽이 힘을 받으니 벽을 줄이지 않아요. 기둥과 핀과 굴대 속의 구멍은 일부러 낸 거예요. 드래그 링크와 돌리는 크랭크의 큰 구멍을 둘러싼 작은 구멍들도 그래요. 구멍 둘레에도 벽이 생겨서 더 튼튼해져요. "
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
JOBS = (("reach_0", "reach_2", "stress_rows", "nominal_overlaps", "run_0", "finger_scan", "hold_parts"), ("reach_1", "fat_rows", "run_1", "tilt_hits", "seen", "assembly_path", "anchor_pull", "walls") + tuple(f"pinch_{k}" for k in NIPS))
AT_ONCE = 2                                       # 한꺼번에 도는 파이썬 수(사용자가 같은 컴퓨터를 씀)


def run_jobs():
    """나눠 맡긴 셈의 결과를 같은 이름의 함수가 바로 돌려주게 함. 낮은 우선순위로 돎"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1"}
    low = getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0)
    with ThreadPoolExecutor(AT_ONCE) as ex:
        done = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env, creationflags=low), JOBS))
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
    x0, y0, x1, y1 = base_plan().bounds
    add("자리: 꼬치가 뒤판 구멍에, 바닥판 위, 뒤판의 좌우 안, 손잡이 팔은 늘 앞틀 앞면 위", all(K.name_of(*K.hole(h)) == h for h in H_LEG) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y0 >= K.BASE_TOP + 2
        and circ(RH + KLOBE, O1).difference(frame_outline()).area < 1e-6 and O1[1] - RH - FING_D / 2 - K.BASE_TOP >= FING_NEED,
        f"따르는 크랭크 축 ({O2[0]:.1f}, {O2[1]:.1f}), 돌리는 크랭크 축 ({O1[0]:.1f}, {O1[1]:.1f}) mm, 두 축 사이 {math.dist(O1, O2):.2f}. 고정 꼬치 {'·'.join(H_LEG)}. 배율은 3D 모델과 같음. "
        f"받침판 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(위쪽은 뒤판 위 끝 {K.BOARD_Y[1]:.0f}). 손잡이가 맨 아래일 때 손가락과 바닥판 사이 {O1[1] - RH - FING_D / 2 - K.BASE_TOP:.1f} mm")
    f_ = np.arange(0.0, 360.0, 0.25)
    k_, tk = ratio(f_), [float(driven(30.0 * i)) % 360.0 for i in range(12)]
    num = np.gradient(np.degrees(np.unwrap(driven(np.arange(0.0, 360.01, 0.25)) * DEG)), 0.25)
    runs = [run_0(), run_1()]
    v, w = max((r[0], r[1]) for r in runs)
    bite, n = min(r[2] for r in runs), sum(r[3] for r in runs)
    add("원본과 같은 움직임: 손잡이 한 바퀴에 따르는 크랭크도 한 바퀴, 빠르기 0.50~2.06배, 눈금 12개의 각(실제 입체를 돌려 봄)",
        abs(k_.min() - 0.495) < 1e-3 and abs(k_.max() - 2.061) < 1e-3 and np.abs(num[1:-1] - k_[1:]).max() < 0.01 and abs(num[1:-1].sum() * 0.25 + 0.25 * k_[0] - 360.0) < 0.05 and max(abs(a - b) for a, b in zip(tk, SHEET_TICK)) < 0.01
        and v <= TOL_V and bite > TOL_V and all(g(k).intersection(frame_plan()).area > 0.6 * g(k).area for k in range(12) for g in (tick, dial)),
        f"빠르기 {k_.min():.3f}~{k_.max():.3f}배(설계표 0.495~2.061; 가장 빠른 자리 {f_[k_.argmax()]:.0f}도, 가장 느린 자리 {f_[k_.argmin()]:.0f}도). 눈금의 각 {', '.join(f'{a:.1f}' for a in tk)}(설계표와 차이 0.01도 아래). "
        f"3도마다 한 바퀴를 두 쪽으로 돌린 {n}자세(핀을 구멍 벽에 댄 채)에서 세 링크·핀·앞틀·받침판의 겹침 최대 {v:.4f} 세제곱 mm {w if v > 1e-6 else ''}, 따르는 크랭크를 0.6도 뒤로 돌리면 늘 {bite:.2f} 세제곱 mm 넘게 링크에 파고듦(링크가 정말 밀고 있음)")
    lg = layer_gaps()
    add("서로 지나감: 두 크랭크와 링크가 저마다 다른 층에 있고, 층을 넘어 솟은 것(통·깃발·굴대)도 한 바퀴 내내 안 만남", min(lg.values()) > 0.5 and CB1 < LK0 < LK1 < WB0 and HUB2 < WB0,
        "두 굴대와 핀의 틈을 가장 나쁘게 다 쓴 채 2도마다 한 바퀴에서 가장 좁은 틈: " + ", ".join(f"{k} {q:.1f}" for k, q in lg.items()) + f" mm. 층의 앞뒤 자리: 따르는 크랭크 {CB0}~{CB1}, 링크 {LK0}~{LK1}, 돌리는 크랭크 {WB0}~{WB1} mm")
    se = seen()
    add("보이는 몫: 앞에서 두 크랭크·링크·두 핀·깃발이 저마다 한 바퀴 평균 50퍼센트 이상 앞틀과 손잡이 팔에 안 가림", min(a for a, _ in se.values()) >= 0.5,
        "5도마다 72자세의 평균(괄호는 가장 가릴 때): " + ", ".join(f"{k} {100 * a:.0f}({100 * b:.0f})" for k, (a, b) in se.items()) + f" 퍼센트. 창의 폭 {SLOT_W:g} mm, 창 {len(windows())}개. 깃발은 바깥 둥근 창(가운데 반지름 {R_FLAG:.1f}) 뒤를 지나고, 깃발의 길이 {FLAG[1] - FLAG[0]:.1f} mm")
    rc = [globals()[f"reach_{i}"]() for i in range(3)]
    dip = {d: (d - math.sqrt(d * d - (SLOT_W + 0.1) ** 2)) / 2 for d in (REACH_D, 10.0, 16.0)}     # 창에 걸친 공이 앞면보다 속으로 들어가는 깊이(어느 창에도 폭 SLOT_W + 0.1 인 원이 안 들어감)
    deep = max(WB1, TUBE, FLAGT + LIFT2)                                                       # 앞틀 속에서 움직이는 것의 맨 앞(굴대 말고)
    near = {k: min(r[1].get(k, 99.0) for r in rc) for k in rc[0][1]}
    add("창과 틈으로 가는 손가락 끝(지름 7.5 공)이 앞틀 속 부품에 안 닿음(실제 입체에 공을 굴려 넣어 봄)", len(near) == 4 and min(near.values()) > 0.3 and all(g.buffer(-SLOT_W / 2 - 0.05).is_empty for g in windows()) and FR1 - max(dip.values()) - deep > 3.0,
        f"{sum(r[0] for r in rc)}자세(30도마다). 공이 가장 가까이 간 거리: " + ", ".join(f"{k} {q:.1f} mm" for k, q in near.items()) + ". 도는 각과 상관없이: 창에 걸친 공은 " + ", ".join(f"지름 {d:g} 이면 {q:.1f}" for d, q in dip.items()) + f" mm 만 속으로 들어가고, 속에서 움직이는 것의 맨 앞은 앞면에서 {FR1 - deep:.1f} mm 안쪽. 앞틀의 둘레 벽이 받침판까지 내려와 옆도 막힘. 그래서 두 크랭크와 링크가 오므라드는 자리에 손가락이 갈 길이 없음")
    c0 = contacts()
    a0, b0 = arms(c0, 0.0)
    add("죽은 점 없음: 링크의 줄이 두 축에서 늘 멀리 비켜 감", min(a0.min(), b0.min()) > 0.3 * A1,
        f"가장 짧은 것(두 축 사이 {D:g})과 가장 긴 것(링크 {LL:g})의 합 {D + LL:g} 이 나머지 둘의 합 {A1 + C2:g} 보다 작아 두 크랭크가 다 한 바퀴를 돎. 링크의 줄에서 돌리는 크랭크 축까지 {a0.min():.1f}, 따르는 크랭크 축까지 {b0.min():.1f} mm 가 가장 짧은 값(틈을 다 쓸 때). 그래서 손으로 넘겨 주거나 돌던 힘에 맡길 자리가 없음")
    ft = fat_rows()
    add(f"통통하게도 홀쭉하게도 뽑혀도 돎(모든 윤곽이 한쪽으로 0.3 mm 통통·홀쭉, 두 축 사이 0.3 mm 멀고 가까움, 0.2 mm 씩 겹침): 안 부딪히고 끊김 없이 한 바퀴, 잠기는 마찰 {LOCK_NEED:g} 이상",
        all(q["side"] > 0 and q["room"] > 0 and q["lock"] >= LOCK_NEED and q["hand"] >= LOCK_NEED and q["turn"] and q["hit"] <= TOL_V for q in ft) and hit(crank2_local(), _cyl(POST_R + 0.09, CB0, HUB2)) <= TOL_V,
        "; ".join(f"윤곽 {e:+g}, 축 사이 {d:+g}: 핀 틈 {q['side']:.2f}, 가장 좁은 곳 {q['who']} {q['room']:.2f} mm, 잠기는 마찰 {q['lock']:.2f}, 겹침 {q['hit']:.4f}" for (e, d), q in zip(FAT, ft))
        + f". 두 굴대의 틈을 여덟 쪽으로 다 쓴 채(홀쭉하면 한쪽 틈 {CLR:g} 이 {CLR + 0.6:g} mm 까지 커진 것으로), 입체는 10도마다 두 쪽. 굴대 구멍은 기둥이 0.09 mm 통통해도 들어가고, 그보다 통통하면 사포로 다듬으라고 학생 글에 적음")
    v1, w1, n1 = nominal_overlaps()
    add("겹침 0: 서 있는 것끼리, 움직이는 것끼리, 움직이는 것과 서 있는 것", v1 <= TOL_V, f"{n1}자세(15도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1 if v1 > 1e-6 else ''}")
    th = tilt_hits()
    add("놀음: 틈만큼 가장 나쁘게 기울고 비켜도 넓은 면끼리 말고는 안 닿음(입체를 여덟 방향으로 기울여 봄, 12자세)", max(th) <= TOL_V and SEAT < BORE_TILT and FLAGT + LIFT2 < FR0,
        f"손잡이 쪽 덩어리가 기우는 각 {SEAT / DEG:.2f}도(앞뒤 틈이 먼저 닫힘. 구멍이 굴대에 걸리는 각은 {BORE_TILT / DEG:.2f}도). 겹침: 돌리는 크랭크·핀~받침판·앞틀 {th[0]:.4f}, 돌리는 크랭크~링크 {th[1]:.4f}, 돌리는 크랭크·핀~따르는 크랭크 {th[2]:.4f}, 따르는 크랭크~앞틀 {th[3]:.4f} 세제곱 mm. "
        f"따르는 크랭크는 기둥에서 {TILT2 / DEG:.1f}도까지 기울 수 있고 그때 깃발 끝이 {LIFT2:.1f} mm 앞으로 와도 앞틀까지 {FR0 - FLAGT - LIFT2:.1f} mm 가 남아 창에 걸리지 않음")
    sw, sw0, lash, part, tight = looseness()
    add("흔들리고 헛도는 양을 재고 학생 글에 적음. 깃발이 눈금에 설 때의 흔들림은 이웃 눈금까지의 4분의 1 아래(몇째 눈금인지 안 헷갈림)", part <= 0.25 and math.ceil(sw) == SWAY_TXT and math.ceil(lash) == LASH_TXT and f"{LASH_TXT}도까지 헛돌" in T[8] and f"{SWAY_TXT}도까지 흔들" in T[8],
        f"두 핀의 틈 {GAP:g} mm 와 두 굴대의 틈(한쪽 {CLR:g} mm)까지 다 쓸 때 손잡이를 붙잡으면 따르는 크랭크가 한쪽으로 {sw0:.1f}~{sw:.1f}도, 따르는 크랭크를 붙잡으면 손잡이가 {lash:.1f}도까지 헛돎. 열두 눈금마다 견준 한쪽 흔들림은 가까운 이웃 눈금까지의 {100 * part:.0f} 퍼센트가 가장 큼(가장 좁은 눈금 사이 {tight:.1f}도)")
    fr, hp = hold_parts()
    add("안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", hp and fr <= TOL_V and min(hp.values()) > 0.3, f"노는 만큼만 갔을 때 겹침 {fr:.4f}. 더 가면 걸림(겹치는 부피의 최솟값, 세제곱 mm): " + ", ".join(f"{k} {q:.1f}" for k, q in hp.items())
        + f". 앞틀과 받침판은 같은 꼬치 {len(H_LEG)}개가 잡음. 빗장 꼬치를 앞으로 미는 부품은 없음(가로 꼬치는 옆으로만 밂)")
    lk, la, lh, back = locks()[:4]
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상, 손잡이 끝만 비스듬히 밀어도", min(lk, *lh.values()) >= LOCK_NEED,
        f"{len(c0['f'])}자리(1도마다, 두 쪽, 두 굴대의 틈을 다 쓴 채와 안 쓴 채)마다 두 핀의 마찰이 힘의 줄을 비키게 하는 네 가지를 다 봄. 따르는 크랭크는 마찰 {lk:.2f} 까지 안 잠김({la:.0f}도가 가장 약함). 손잡이를 미는 쪽마다 돌리는 크랭크가 굴대에서 잠기는 값: " + ", ".join(f"{k} {q:.2f}" for k, q in lh.items())
        + f". 참고: 거꾸로 따르는 크랭크 쪽에서 몰면 {back:.2f} 에서 잠김(앞틀 속이라 손이 안 닿아 학생이 할 수 없는 일. 위의 공 검사)")
    lim = HAND / 1.5
    sl = {mu: effort(0.0, mu)[0] for mu in (0.2, 0.3, 0.5)}
    ld = {mu: effort(0.0, mu, 1.0)[0] for mu in (0.2, 0.3, 0.5)}
    l15 = {w_: effort(0.0, 0.5, 1.0, w_)[0] for w_ in PUSH_WAYS if w_ != "곧게"}
    add(f"따르는 크랭크 맨 끝에 1 뉴턴 짐이 걸려도 손 10 뉴턴의 1.5배 여유(마찰 0.5 에서 {lim:.2f} 뉴턴 아래), 15도 비스듬히 밀면 10 뉴턴 아래", max(ld.values()) <= lim and max(l15.values()) <= HAND,
        "짐은 도는 쪽을 거스르는 힘. 부품 무게와 모든 접촉의 마찰(두 굴대가 받는 힘은 방향까지 평형식으로)을 넣은 한 바퀴의 최댓값: " + ", ".join(f"마찰 {mu:g} 에서 {q:.2f}" for mu, q in ld.items()) + " 뉴턴. 마찰 0.5 에서 비스듬히 밀면 " + ", ".join(f"{k} {q:.2f}" for k, q in l15.items())
        + " 뉴턴. 짐이 없으면 " + ", ".join(f"마찰 {mu:g} 에서 {q:.2f}" for mu, q in sl.items()) + " 뉴턴")
    ff = {(r, mu): effort(r, mu)[0] for r in (1.0, 2.0) for mu in (0.2, 0.3, 0.5)}
    I = inertia()
    add("1초에 두 바퀴로 돌려도 손 10 뉴턴 안에서 돌아감(부품 무게와 빨라짐까지)", max(ff.values()) <= HAND, ", ".join(f"1초 {r:g}바퀴·마찰 {mu:g} 에서 {q:.2f}" for (r, mu), q in ff.items()) + " 뉴턴. 무게 " + ", ".join(f"{k} {q[0]:.0f}" for k, q in I.items()) + " 그램(속이 꽉 찬 것으로 셈). 무게에 맡겨 움직이는 부품은 없음")
    pf, sr = pin_forces(), stress_rows()
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f} 메가파스칼 아래. 속 채움은 안 치고 벽 4겹과 위아래 껍데기만 셈(기둥·핀·굴대는 속 구멍 둘레 벽까지)", all(a <= b for _, a, b in sr),
        "따르는 크랭크가 걸려 꿈쩍도 안 하는데 손잡이를 50 뉴턴으로 밀 때 링크가 주고받는 힘: " + ", ".join(f"마찰 {k:g} 에서 {q[0]:.0f} 뉴턴({q[1]:.0f}도)" for k, q in pf.items()) + ". " + "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in sr))
    be, lim_h = {e: bearing(e) for e in (0.0, 0.3, -0.3)}, 10.0 / (2 * 0.30) / 1.1               # 둥근 두 면이 줄로 닿으면 속의 가장 큰 미끄럼 응력이 최대 압력의 0.30배. 그것이 층 사이 당김 허용값 10 의 절반이 될 때(n132 의 공 자리와 같은 셈)
    add(f"핀과 구멍이 맞눌리는 자리(0.3 mm 통통·홀쭉해도): 면압 {LIM_X:.2f}, 헤르츠 최대 압력 {lim_h:.1f} 메가파스칼 아래", all(q[0] <= LIM_X and q[1] <= lim_h for q in be.values()),
        "윤곽이 한쪽으로 통통한 양마다 (면압 = 링크 힘 나누기 핀 지름과 닿는 길이의 넓이, 헤르츠 최대 압력, 닿는 폭의 반각): " + ", ".join(f"{e:+g}: {q[0]:.2f}, {q[1]:.2f}, {q[2]:.0f}도" for e, q in be.items())
        + f". 핀이 구멍 벽에 정말 닿는 길이 {contact_len()[0]:.2f}(돌리는 크랭크 쪽)·{contact_len()[1]:.2f}(따르는 크랭크 쪽) 가운데 짧은 쪽으로 셈. 한계: 면압은 층 사이 당김 한계를 그대로, 최대 압력은 겉 바로 밑의 가장 큰 미끄럼 응력(압력의 0.30배)이 층 사이 당김 허용값 10 의 절반이 되는 값을 1.1 로 나눔")
    ap_ = anchor_pull()
    add(f"꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈), 앞으로 50 뉴턴 당겨도", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {q:.1f}" for k, q in ap_.items()) + f" 뉴턴. 앞틀과 받침판을 같은 꼬치 {len(H_LEG)}개가 잡음(가장자리는 둘레의 모든 꼭짓점). 손잡이 높이 {Z_HAND:.1f} mm")
    fd, fw, own = finger_scan()
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RH >= 18 and KNOB_TOP <= TIP and fd >= FING_NEED and own > 0,
        f"축에서 {RH:g}, 지름 {2 * KNOB_R:g}(팔과 한 몸), 끝 {KNOB_TOP:g}, 한 바퀴(5도마다) 가장 가까운 것 {fw} {fd:.1f} mm(가운데 통도 잼). 손잡이가 선 팔의 판은 손잡이와 한 몸으로 함께 돌아 손가락과의 거리가 안 변하므로 따로 잼({own:.1f} mm)")
    top = lambda r: max((q["F"] for q in r.values()), default=0.0)                      # noqa: E731
    P = {k: globals()[f"pinch_{k}"]() for k in NIPS}
    ins = R_CUP - 0.3 - (RH + KLOBE + 0.3)
    say = lambda r: "; ".join(f"{a}~{b} {q['F']:.1f}" for (a, b), q in r.items()) or "없음"   # noqa: E731
    add(f"손가락 끼임(공통 셈법): 손 10 뉴턴으로 돌릴 때 지름 16 손가락을 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 0.3 mm 통통·홀쭉해도", max(top(P[k]) for k in ("n", "p", "m")) < PINCH_LIM and ins > 0 and ARM0 - FR1 < REACH_D,
        f"닫히는 짝: {say(P['n'])}. 통통하면 {say(P['p'])}, 홀쭉하면 {say(P['m'])}. 예외 없음(뺀 자리 0곳). 겉에서 움직이는 것은 손잡이 팔 한 덩어리뿐이고, 팔 끝({RH + KLOBE:.1f})이 늘 앞틀의 둥근 판({R_CUP:.1f} mm) 안쪽이라 엇갈리는 가장자리가 없음(통통·홀쭉해도 {ins:.1f} mm 안쪽). 팔과 앞틀 사이는 {ARM0 - FR1:.2f} mm 로 나란한 두 면이라 돌아도 안 좁아지고, 눌린 가는 손가락({REACH_D:g})도 못 들어감")
    add(f"가는 손가락(지름 10 을 7.5 까지)도 {PINCH_LIM:.1f} 뉴턴 아래, 같은 오차에서도", max(top(P[k]) for k in ("t", "tp", "tm")) < PINCH_LIM, f"닫히는 짝: {say(P['t'])}. 통통하면 {say(P['tp'])}, 홀쭉하면 {say(P['tm'])}")
    ap = assembly_path()
    w = max(q for _, q in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90) + ". 나머지 부품은 이보다 얇은 자리가 없음")
    ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and len([k for k in all_solids(0.0) if "꼬치" in k]) == sum(q["count"] for q in SKEWERS) and not any(RINGS.values()) and SK_BACK + SK_LEG <= FR1 - 1.0 and OUT0 > 2.0 and SK_X <= HUB_R + LUG[0]
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 꼬치 수가 표와 같음, 고리 없음", ok, f"{CUT_TXT}. 책상에서는 고정 꼬치가 앞으로 {OUT0:.1f} mm 남고, 뒤판에 다 밀면 앞면보다 {FR1 - SK_BACK - SK_LEG:.1f} mm 안쪽. 빗장 꼬치는 통 앞으로 2 mm 나와 손톱으로 뺄 수 있음")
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
    fast, slow = ((float(f_[i]) + 180.0) % 360.0 for i in (k_.argmax(), k_.argmin()))
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut_ == used == want and 5 <= len(T) <= 9 and all(h in T[7] for h in H_LEG) and abs(fast - 90.0) < 20 and abs(slow - 180.0) < 20
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 빠르고 느린 자리가 맞음, 단계 5~9개", ok, f"맞음(가장 빠를 때 손잡이 {fast:.0f}도 = 위, 가장 느릴 때 {slow:.0f}도 = 왼쪽)" if ok else f"틀림 {bad} {cut_} {used} {fast} {slow}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "앞틀": ("#dbe3ec", "#64748b"), "드래그 링크": ("#93c5fd", "#1e40af"), "축받이": ("#99f6e4", "#0f766e"), "돌리는 크랭크": ("#fbbf24", "#92400e"), "핀": ("#ef4444", "#7f1d1d"), "손잡이 팔": ("#86efac", "#166534"), "따르는 크랭크": ("#d8b4fe", "#6b21a8"), "깃발": ("#a21caf", "#581c87")}


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def fronts(f):
    """{이름: 앞에서 본 모양} 움직이는 부품(핀 2 는 따르는 크랭크 핀의 자리)"""
    b, th = (f + 180.0) * DEG, float(driven(f))
    q = lambda s, r: (O1[0] - s * math.sin(b), O1[1] + s * math.cos(b))                    # noqa: E731
    a, c = link_pose(f)
    return {"따르는 크랭크": put(crank2_plan(), th, O2), "드래그 링크": put(link_plan(), a, (O2[0] + c[0], O2[1] + c[1])), "링크 통": put(tube_plan(), a, (O2[0] + c[0], O2[1] + c[1])),
            "돌리는 크랭크": put(crank_plan(), f, O1), "핀": put(on_crank(pin_plan()), f, O1), "핀 2": world(th, C2), "깃발": put(flag_plan(), th, O2),
            "손잡이 팔": put(arm_plan(), f + 180.0, O1), "통": put(hub_plan(), f + 180.0, O1), "손잡이": put(circ(KNOB_R, (RH, 0.0)), f + 180.0, O1),
            "가로 꼬치": LineString([q(-SK_X / 2, 0), q(SK_X / 2, 0)]).buffer(K.SKEWER_D / 2, cap_style="flat"), "빗장 꼬치": circ(K.SKEWER_D / 2, q(KEY_Y, 0))}


def _front(f, a, frame=0.7, arm=0.6):
    f.path(base_plan(), *COL["받침판"], 1.0)
    d = fronts(a)
    f.path(d["따르는 크랭크"], *COL["따르는 크랭크"], 1.1)
    f.path(circ(HUB2_R, O2), *COL["따르는 크랭크"], 0.9)
    f.path(circ(POST_R, O2), *COL["받침판"], 0.9)
    f.path(d["드래그 링크"], *COL["드래그 링크"], 1.1)
    f.path(circ(PR, d["핀 2"]), *COL["깃발"], 0.9)
    f.path(d["돌리는 크랭크"], *COL["돌리는 크랭크"], 1.1)
    f.path(d["링크 통"], *COL["드래그 링크"], 0.9)
    f.path(d["핀"], *COL["핀"], 1.0)
    f.path(d["깃발"], *COL["깃발"], 0.9)
    if frame:
        f.path(frame_plan(), *COL["앞틀"], 0.8, frame)
        for k in range(12):
            f.path(tick(k), "#7e22ce", "none", 0)
            f.path(dial(k), "#166534", "none", 0)
    if arm:
        f.path(d["손잡이 팔"], *COL["손잡이 팔"], 1.1, arm)
        for k in ("통", "손잡이"):
            f.path(d[k], "#4ade80", COL["손잡이 팔"][1], 1.1)
        f.path(put(octo(OCTW), a, O1), *COL["돌리는 크랭크"], 0.9)
        f.path(circ(BORE, O1), "#fff8ec", COL["돌리는 크랭크"][1], 0.9)
        f.path(d["빗장 꼬치"], *SKC, 0.9)


def draw_assembly():
    f = K.Fig(1240, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 앞틀과 손잡이 팔은 뒤가 비쳐 보이게 그렸어요. 파란 이름 = 꼬치 구멍. 안쪽 초록 눈금 = 바늘이 지나는 고른 눈금, 바깥쪽 보라 눈금 = 그때 깃발이 오는 자리", "s", "start", px=True)
    f.at(440, 620, 2.85)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    a = 60.0
    _front(f, a)
    for h in H_LEG:
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    d, th = fronts(a), float(driven(a))
    lp = np.array(d["핀 2"]) * 0.74 + np.array(world(a, A1, O1)) * 0.26
    for (px_, py_), tx, ty, s_ in ((knob_xy(a), -126, 60, "손잡이"), (world(a + 180, 38, O1), -126, 40, "손잡이 팔"), ((-70, 130), -126, 150, "앞틀"), (world(a, A1, O1), 126, 150, "핀"), (world(a - 14, 40, O1), 126, 128, "돌리는 크랭크"),
                                   (tuple(lp), -126, 172, "드래그 링크"), (world(th + 12, 40), -120, 106, "따르는 크랭크"), (world(th, R_FLAG), -126, 128, "깃발"), (world(a, NIB - 0.6, O1), 126, 106, "바늘"), ((86.5, 60), 126, 50, "받침판"), (world(float(driven(270.0)), sum(TICK) / 2), 126, 28, "바깥쪽 눈금")):
        f.label(px_, py_, tx, ty, s_, "start" if tx > 0 else "end")
    f.arc_arrow(O1[0], O1[1], 66, 200, 236)
    f.text(1000, 76, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "middle", px=True)
    f.at(985, 620, 2.85)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    q = all_solids(-90.0)
    for k in ("받침판", "고정 꼬치 2", "고정 꼬치 12", "따르는 크랭크", "드래그 링크", "핀", "돌리는 크랭크", "앞틀", "축받이", "손잡이 팔", "가로 꼬치", "빗장 꼬치"):
        f.path(side_proj(q[k]), *COL.get(k, SKC), 0.9, 0.3 if k == "앞틀" else 0.6 if k == "축받이" else 0.85)
    b = q["따르는 크랭크"].bounding_box()
    for px_, py_, tx, ty, s_ in ((56, O1[1] + RH, 66, O1[1] + RH - 14, "손잡이"), (42, O1[1] + 35, 66, O1[1] + 24, "손잡이 팔"), (21, O1[1] - 42, 56, 74, "돌리는 크랭크"), (14, O1[1] - A1, 56, 62, "핀"), (14, O1[1] - 30, 56, 86, "드래그 링크"), (8, b[1] + 6, 56, 50, "따르는 크랭크"), (2, 26, 56, 24, "받침판"), (28, 34, 56, 37, "앞틀"), (34.5, O1[1] - 11.5, 66, O1[1] - 6, "축받이")):
        f.label(px_, py_, tx, ty, s_, "start")
    speed_graph(f, 90, 728, 560, 170, [(float(x), float(ratio(x))) for x in np.arange(0.0, 360.1, 1.0)])
    dial_compare(f, 790, 830, 72, [float(driven(30.0 * k)) for k in range(12)], 2)
    K.notes(f, 978, ["● 손잡이를 고르게 돌려도 따르는 크랭크는 2.06배로 빨라졌다가 0.50배로 느려져요. 한 바퀴는 똑같이 돌아요. 오른쪽 두 눈금판에서 같은 숫자끼리가 같은 때예요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def speed_graph(f, x0, y0, w, h, pts):
    """바늘 각과 따르는 크랭크 빠르기의 꺾은선(GLM 이 짠 것을 고쳐 씀)"""
    X, Y = (lambda deg: x0 + deg / 360.0 * w), (lambda r: y0 + h * (1.0 - r / 2.3))
    for d in range(0, 361, 30):
        f.raw(f'<line x1="{X(d):.1f}" y1="{y0}" x2="{X(d):.1f}" y2="{y0 + h}" stroke="#cbd5e1"/>')
        if d % 60 == 0:
            f.text(X(d), y0 + h + 14, str(d), "s", "middle", px=True)
    for r in (0, 0.5, 1, 1.5, 2):
        f.raw(f'<line x1="{x0}" y1="{Y(r):.1f}" x2="{x0 + w}" y2="{Y(r):.1f}" stroke="{"#64748b" if r == 1 else "#cbd5e1"}"' + (' stroke-dasharray="5,4"' if r == 1 else "") + "/>")
        f.text(x0 - 6, Y(r) + 4, f"{r:g}", "s", "end", px=True)
    f.raw('<polyline points="' + " ".join(f"{X(d):.1f},{Y(r):.1f}" for d, r in sorted(pts)) + '" fill="none" stroke="#7e22ce" stroke-width="2.4"/>')
    f.text(x0 + w / 2, y0 + h + 32, "바늘이 돈 각(도). 0 = 바늘이 오른쪽(굵은 눈금)", "s", "middle", px=True)
    f.text(x0 - 30, y0 - 10, "따르는 크랭크의 빠르기(손잡이의 몇 배)", "s", "start", px=True)


def dial_compare(f, x0, y0, r, ticks2, pose):
    """고른 눈금판과 고르지 않은 눈금판을 나란히(GLM 이 짠 것)"""
    pt = lambda cx, q, a: (cx + q * math.cos(a * DEG), y0 - q * math.sin(a * DEG))          # noqa: E731
    for cx, col, angles, title in ((x0, "#166534", [30 * k for k in range(12)], "바늘(고르게 30도씩)"), (x0 + 3.2 * r, "#7e22ce", ticks2, "깃발(간격이 제각각)")):
        f.raw(f'<circle cx="{cx}" cy="{y0}" r="{r}" fill="#f8fafc" stroke="#64748b"/>')
        for k, a in enumerate(angles):
            (xa, ya), (xb, yb), (lx, ly) = pt(cx, 0.82 * r, a), pt(cx, r, a), pt(cx, 1.15 * r, a)
            f.raw(f'<line x1="{xa:.1f}" y1="{ya:.1f}" x2="{xb:.1f}" y2="{yb:.1f}" stroke="{col}" stroke-width="{4 if k == 0 else 2}"/>')
            f.text(lx, ly + 4, str(k), "s", "middle", px=True)
        hx, hy = pt(cx, 0.75 * r, angles[pose])
        f.raw(f'<line x1="{cx}" y1="{y0}" x2="{hx:.1f}" y2="{hy:.1f}" stroke="{col}" stroke-width="4"/>')
        f.text(cx, y0 - r - 24, title, "t", "middle", px=True)


def draw_parts():
    g = K.Fig(1240, 1060)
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

    one(base_make(), 225, 245, "받침판", (f"두께 {Z_BASE:g}, 기둥 지름 {2 * POST_R:g}, 전체 높이 {HUB2 - 0.1:g}, 속 구멍 지름 {2 * POST_B:.1f}", f"꼬치 구멍 {len(H_LEG)}개"))
    one(frame_make(), 225, 710, "앞틀(앞면이 바닥)", (f"창의 폭 {SLOT_W:g}, 가운데 구멍 지름 {2 * (BUR + BUG):.1f}", f"판 두께 {FR1 - FR0:g}, 전체 높이 {FR1 - Z_BASE:.1f}"))
    one(follow_make(), 610, 170, "따르는 크랭크", (f"축에서 핀까지 {C2:g}, 끝까지 {R_TIP:.1f}, 핀 지름 {2 * PR:g}", f"구멍 지름 {2 * (POST_R + CLR):.1f}, 전체 높이 {FLAGT - CB0:.1f}"), 2.4)
    one(link_make(), 1010, 170, "드래그 링크", (f"두 구멍 사이 {LL:g}, 구멍 지름 {2 * PH:.1f}", f"판 두께 {LK1 - LK0:.1f}, 통까지 높이 {TUBE - LK0:.1f}"), 2.4)
    one(bush_make(), 1010, 905, "축받이", (f"테 지름 {2 * FLR:g}, 통 지름 {2 * BUR:g}, 구멍 지름 {2 * (JR + CLR):g}, 전체 높이 {BUF - BOSS0 - 0.3:.1f}",), 2.4)
    one(crank_make(), 610, 430, "돌리는 크랭크", (f"축에서 핀까지 {A1:g}, 굴대 지름 {2 * JR:g}", f"앞쪽 팔각은 마주 보는 변 사이 {OCTW:g}, 전체 높이 {HUB - WB0:.1f}", f"굴대 속 구멍 지름 {2 * BORE:.1f}, 깊이 {HUB - BORE_Z:.1f}"), 2.4)
    one(arm_make(), 1010, 430, "손잡이 팔", (f"축에서 손잡이까지 {RH:g}, 손잡이 지름 {2 * KNOB_R:g}", f"전체 높이 {KNOB_TOP - ARM0:.1f}"), 2.4)
    one(pin_make(), 640, 745, "핀(3배쯤 크게, 납작한 옆이 바닥)", (f"지름 {2 * PR:g}, 테 지름 {2 * FLG:g}, 길이 {PIN1 - PIN0:.1f}",), 7.0)
    g.at(1010, 745, 7.0)
    m = pin_flat().rotate((0.0, 0.0, 90.0)).translate((0.0, 0.0, -(PIN0 + PIN1) / 2))
    g.path(side_proj(m), *COL["핀"], 1.0)
    g.text(1010, 660, "핀을 옆에서 본 모습(긴 쪽이 링크 속)", "t", "middle", px=True)
    K.notes(g, 1010, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 안 써요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, base = GUIDE["steps"], [base_plan(), circ(POST_R, O2)]
    d = fronts(ASM)
    fo = [d["따르는 크랭크"], circ(HUB2_R, O2).difference(circ(POST_R, O2)), circ(PR, d["핀 2"]), d["깃발"]]
    link, crank, pin = [d["드래그 링크"], d["링크 통"]], [d["돌리는 크랭크"], circ(JR, O1)], [d["핀"]]
    pin_seen = [put(on_crank(pin_plan(0.0, FLG)), ASM, O1)] + pin                          # 링크에 얹힌 테와 그 위로 솟은 핀
    arm = [d["손잡이 팔"], d["통"], d["손잡이"]]
    fr = [frame_plan().difference(circ(BUR + BUG, O1))]
    bu = [circ(FLR, O1).difference(circ(JR + CLR, O1))]
    legs = list(H_LEG)
    b = (ASM + 180.0) * DEG
    ox, oy = -math.sin(b), math.cos(b)
    ins = base + fo + link + crank + pin
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base + fo),
        dict(cap=T[2], new=link + pin_seen, old=base + fo),
        dict(cap=T[3], new=[crank[0].difference(d["핀"].buffer(0.05)), crank[1]], old=base + fo + link + pin),
        dict(cap=T[4], new=fr, old=ins, sk=legs, stack=[("받침판", Z_BASE, "old"), ("앞틀 발", FR1 - Z_BASE, "new")], rod=False, stack_title="고정 꼬치가 지나는 차례(왼쪽 책상, 오른쪽 위)"),
        dict(cap=T[5], new=bu, old=ins + fr, sk_old=legs),
        dict(cap=T[6], new=arm + [d["가로 꼬치"], d["빗장 꼬치"]], old=ins + fr + bu, sk_old=legs, arrows=[(O1[0] + 52 * ox, O1[1] + 52 * oy, O1[0] + 23 * ox, O1[1] + 23 * oy)]),
        dict(cap=T[7], old=ins + fr + arm, sk=legs, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_BASE, "old"), ("앞틀 발", FR1 - Z_BASE, "old")], rod=False, stack_title="고정 꼬치가 지나는 차례(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[8], old=ins + fr + arm, sk_old=legs, spin=[(O1[0], O1[1], 66, 300, 345)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=350,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(ASM)
    pr = lambda f_, m: dict(kind="print", file=f"231-{f_}.stl", solid=m)                   # noqa: E731
    sk = lambda L_, at, m: dict(kind="skewer", len=L_, at=at, solid=m)                     # noqa: E731
    return dict(turn=0, view=dict(az=-26, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), pr("follower", mv["따르는 크랭크"])]),
        dict(text=T[2], add=[pr("link", mv["드래그 링크"]), pr("pin", mv["핀"])]),
        dict(text=T[3], add=[pr("crank", mv["돌리는 크랭크"])]),
        dict(text=T[4], add=[pr("frame", st["앞틀"])] + [sk(SK_LEG, h, st[f"고정 꼬치 {i + 1}"]) for i, h in enumerate(H_LEG)]),
        dict(text=T[5], add=[pr("bush", st["축받이"])]),
        dict(text=T[6], add=[pr("arm", mv["손잡이 팔"]), sk(SK_X, "굴대", mv["가로 꼬치"]), sk(SK_K, "손잡이 팔", mv["빗장 꼬치"])]),
        dict(text=T[7], add=[]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    import time
    data = {}
    for k in sys.argv[2:]:
        t0 = time.time()
        data[k] = globals()[k]()
        print(f"  {k} {time.time() - t0:.0f}초", file=sys.stderr, flush=True)
    sys.stdout.buffer.write(pickle.dumps(data))
    sys.stdout.flush()
