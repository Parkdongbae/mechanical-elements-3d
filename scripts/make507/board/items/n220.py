# 220 평행한 두 크랭크 축 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m220.ts, 설계표 docs/mm507-sheets/220.md.
# 원문: The two crank-shafts are parallel in direction, but not in line with each other. The revolution of either will communicate motion to the other with a varying velocity,
#   for the wrist of one crank working in the slot of the other is continually changing its distance from the shaft of the latter.
#   나란하지만 한 줄에 있지 않은 두 크랭크 축. 한 크랭크의 핀이 다른 크랭크의 홈 속에서 움직이며 그 축까지의 거리를 계속 바꾸기 때문에, 빠르기가 변하며 돈다.
#
# 원본 비율 그대로(1 단위 = 50 mm): 두 축 사이 0.50, 핀 크랭크 0.75, 핀에서 홈 크랭크 축까지 0.25~1.25, 빠르기 0.60~3.00배. 핀 크랭크가 동력이고 앞·왼쪽, 홈 크랭크가 뒤·오른쪽. 핀 크랭크 축은 앞에서(앞틀), 홈 크랭크 축은 뒤에서(받침판) 나옴.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 앞쪽 축이 6.3 mm 높음(전체가 TURN 도 기울어짐: 손잡이 팔이 길어 바닥판과 손가락 자리를 두려고), 앞쪽 축을 기둥 하나가 아니라 살창 뚫린 앞틀이 받침, 핀을 굵게, 홈의 틈을 크게, 홈 크랭크를 넓게.
# 죽은 점이 없음: 핀이 도는 원이 홈 크랭크의 축을 품어서, 두 크랭크가 한 줄이 되는 두 자리(0도, 180도)에서도 핀이 홈의 벽을 곧은 쪽으로 밀음(팔 길이가 가장 짧은 자리는 두 자리가 아니라 그 사이이고 0.745배).
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 각: f = 핀 크랭크가 돈 각(도, 반시계 +, 0 이면 핀이 홈 크랭크 축 쪽 = 가장 가까움), th = 홈 크랭크 각. 원본의 각과 같고, 뒤판에서는 TURN 을 더함.
# 앞뒤(z) 쌓기: 받침판 0~4(턱 4.4) · 홈 크랭크 4.6~9.6 · 핀 6.6~17.1(테 9.9~11.6) · 핀 크랭크 10.6~17.1(가운데 우묵한 바닥 14.6) · 앞틀 판 23.1~31.1(가운데 통은 뒤로 14.75 까지, 둘레 벽은 10.3 까지, 발은 4 까지) · 손잡이 팔 31.25~38.25(가운데 통 47) · 손잡이 끝 59.5
# 안 빠지게: 홈 크랭크는 앞의 핀 크랭크(핀의 테)와 앞틀 벽이, 핀 크랭크는 앞틀이, 손잡이 팔은 굴대를 가로지른 꼬치가, 그 꼬치는 통의 막힌 끝과 앞에서 꽂은 빗장 꼬치가 막음.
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

NO = 220
NAME = "평행한 두 크랭크 축"
MODEL = "m220"
DEG = math.pi / 180

# ═════════════════ 원본 값(m220.ts) ═════════════════
M_R1, M_D, M_PIN, M_HW = 0.75, 0.50, 0.04, 0.05
SHEET_TICK = (0, 68.26, 100.89, 123.69, 143.41, 161.93, 180, 198.07, 216.59, 236.31, 259.11, 291.74)
SC = 50.0                                         # mm / 단위(3D 모델과 같은 배율)
R1, D = M_R1 * SC, M_D * SC                       # 핀까지 37.5, 두 축 사이 25
RISE = 6.3                                        # 앞쪽 축이 뒤쪽 축보다 높은 양
TURN = -math.degrees(math.asin(RISE / D))         # 두 축을 잇는 줄이 기운 각
O1 = (-8.0, 106.3)                                # 핀 크랭크 축(앞틀의 구멍)
O2 = (O1[0] + D * math.cos(TURN * DEG), O1[1] + D * math.sin(TURN * DEG))      # 홈 크랭크 축(받침판의 기둥)
H_LEG = ("E14", "R15", "E4", "R3")                # 앞틀 발과 받침판을 함께 지나는 꼬치
H_ANCH = ("H15", "H3")                            # 받침판만 잡는 꼬치(앞틀에 가려짐)

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_PAD = 4.0, 4.4
LK0, LK1 = 4.6, 9.6                               # 홈 크랭크: 뒷면, 앞면
PIN0, FLG0 = 6.8, 9.9                             # 핀 뒤끝, 핀의 테 뒷면
WB0, WB1, WREC = 10.6, 17.1, 14.6                 # 핀 크랭크: 뒷면, 앞면, 가운데 우묵한 자리의 바닥(앞틀 통이 여기까지 들어와 핀 힘을 가까이서 받음)
FLT = 1.0                                         # 핀의 테가 핀 크랭크 뒷면에 들어앉는 깊이
AX = 0.15                                         # 굴대가 앞뒤로 노는 양(한쪽)
BOSS0 = WREC + AX                                 # 앞틀 가운데 통의 뒤끝
FR0, FR1 = 23.1, 31.1                             # 앞틀 판
RIM0 = LK1 + 0.7                                  # 앞틀 둘레 벽의 뒤끝(홈 크랭크가 그 밑을 지나감)
ARM0 = FR1 + AX
ARM1, HUB = ARM0 + 7.0, 47.0
KNOB_TOP = 59.5
SK_BACK = -8.0
SK_LEG, SK_AN, SK_X, SK_K = 35, 15, 25, 15
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.2                                         # 도는 자리의 틈(한쪽)
PR = 3.9                                          # 핀 반지름(원본 0.04 단위 = 2.0)
GAP_S = 0.7                                       # 핀과 홈 벽 사이(한쪽). 두 윤곽이 0.3 mm 씩 통통해도 돎
GAP_E = 1.3                                       # 핀과 홈 두 끝 사이
HW = PR + GAP_S
SL0, SL1 = R1 - D - PR - GAP_E, R1 + D + PR + GAP_E      # 홈의 두 끝(홈 크랭크 축에서) 7.7, 67.3
POST_R = 4.75                                     # 홈 크랭크 기둥
ROOT = 0.3                                        # 기둥 뿌리를 넓힌 양
JR = 8.8                                          # 핀 크랭크 굴대
OCTW = 16.1                                       # 굴대 앞쪽 팔각(마주 보는 변 사이)
HEX_GAP = 0.12
BOSS_R = JR + CLR + 3.5                           # 앞틀 가운데 통의 바깥 반지름
REC_R = BOSS_R + 1.1                              # 핀 크랭크 가운데 우묵한 자리
BODYC = REC_R + 3.4                               # 핀 크랭크 가운데 몸 반지름
LOBE = 10.8                                        # 핀 둘레 귀의 반지름
FLG = 5.8                                         # 핀의 테 반지름
RH, KNOB_R, KLOBE = 70.0, 6.6, 7.4                # 축에서 손잡이까지, 손잡이, 그 둘레 귀
HUB_R = 20.7                                      # 손잡이 팔의 가운데 통
R_CUP = RH + KLOBE + 1.3                          # 앞틀의 둥근 판: 손잡이 팔이 늘 이 판 위에 있어 가장자리와 엇갈리지 않음
FOOT_R = 7.5
LEAD = 1.3                                        # 앞틀 둘레 벽 뒤끝 바깥 모서리의 비탈: 끝이 들린 홈 크랭크도 비탈을 타고 벽 밑으로 들어감
RIM_W = 3.4
SLOT_W, RIB, TIE, TIE_L = 6.6, 2.8, 3.0, 30.0     # 보는 창의 폭(눌린 가는 손가락 7.5 mm 도 못 들어감), 창 줄 사이의 살, 가로 살의 폭과 간격
RAIL = 8.5                                        # 홈 둘레 살
R_TIP = SL1 + 3.2                                 # 홈 크랭크 끝 70.2
TICK = (R_TIP + 1.4, R_TIP + 4.4)
TICK_B = (0, 11)                                  # 앞틀 바깥이라 받침판에 새기는 눈금
WALL, SKIN = 1.6, 1.2                             # 벽 4겹, 위아래 면: 속 채움은 힘을 받는다고 치지 않음

POST_B, BORE = POST_R - 2 * WALL, OCTW / 2 - 2 * WALL      # 기둥과 굴대의 속 구멍 반지름: 바깥 벽 4겹과 구멍 둘레 벽 4겹이 만나 채움 없이 꽉 참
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
Z_PIN, Z_LK = (PIN0 + LK1) / 2, (LK0 + LK1) / 2   # 핀이 홈 벽을 미는 높이의 가운데, 홈 크랭크 두께의 가운데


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
def slot_ang(f):
    """핀이 홈 가운데 있을 때의 홈 크랭크 각(도, f 와 같은 바퀴로 이어짐): 원본 update() 의 atan2 식"""
    f = np.asarray(f, float)
    t = np.degrees(np.arctan2(R1 * np.sin(f * DEG), R1 * np.cos(f * DEG) - D))
    return t + 360.0 * np.round((f - t) / 360.0)


def rho(f):
    return np.hypot(R1 * np.cos(np.asarray(f, float) * DEG) - D, R1 * np.sin(np.asarray(f, float) * DEG))


def ratio(f):
    """홈 크랭크 빠르기 나누기 핀 크랭크 빠르기(설계표의 식)"""
    c = np.cos(np.asarray(f, float) * DEG)
    return R1 * (R1 - D * c) / (R1 ** 2 + D ** 2 - 2 * R1 * D * c)


def driven(f, side):
    """핀이 홈의 한쪽 벽에 닿은 채일 때의 홈 크랭크 각. side 1: 반시계로 밀 때(홈 크랭크가 뒤처짐), -1: 시계로"""
    return slot_ang(f) - side * np.degrees(np.arcsin(GAP_S / rho(f)))


# ═════════════════ 앞모습 윤곽(자기 원점, 핀·홈 쪽이 +x) ═════════════════
@lru_cache(None)
def crank_plan():
    """핀 크랭크: 가운데 몸과 핀 둘레 귀를 바깥 접선으로 이음(원본 crank1Geo 와 같은 꼴)"""
    return circ(BODYC).union(circ(LOBE, (R1, 0.0))).convex_hull.simplify(0.003)


@lru_cache(None)
def arm_plan():
    """손잡이 팔(손잡이가 +x)"""
    return circ(HUB_R).union(circ(KLOBE, (RH, 0.0))).convex_hull.simplify(0.003)


def pin_plan(e=0.0, r=None):
    """핀의 단면: 축 쪽이 납작한 원. 눕혀 뽑아 층이 핀을 따라가게 함. 홈 벽에는 옆쪽 42도 안의 둥근 데만 닿음"""
    r = (PR if r is None else r) + e
    return circ(r, (R1, 0.0)).union(box(R1 - 9.0, -r, R1, r)).intersection(box(R1 - PIN_FLAT - e, -20.0, 90.0, 20.0)) if r > PR + 1 else circ(r, (R1, 0.0)).intersection(box(R1 - PIN_FLAT - e, -20.0, 90.0, 20.0))


PIN_FLAT = PR * math.cos(44.0 * DEG)              # 핀 가운데에서 납작한 면까지


def slot_plan(e=0.0):
    a = LineString([(SL0 + HW, 0.0), (SL1 - HW, 0.0)]).buffer(HW, 48)
    return a.buffer(-e, 24) if e else a


@lru_cache(None)
def link_outline():
    """홈 크랭크 바깥 윤곽: 축 둘레가 넓고 끝으로 가며 좁아지는 팔(원본과 같은 꼴)"""
    g = unary_union([circ(LINK_B), slot_plan().buffer(RAIL, 48)]).union(Polygon([(0, -LINK_B), (0, LINK_B), (LINK_X, LINK_M), (SL1 - HW, HW + RAIL), (SL1 - HW, -HW - RAIL), (LINK_X, -LINK_M)]))
    return g.convex_hull.intersection(circ(R_TIP, n=192)).buffer(-2.0, 24).buffer(2.0, 24).simplify(0.003)


LINK_B, LINK_X, LINK_M = 12.5, 34.0, 18.0         # 홈 크랭크: 축 둘레 반지름, 가운데 자리와 그 반폭


@lru_cache(None)
def link_plan():
    return link_outline().difference(slot_plan()).difference(circ(POST_R + CLR))


def world(a, r, c=O2):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


def tick(k, c=O2):
    """원본의 눈금 하나: 핀 크랭크가 30도씩 돌 때 홈 크랭크의 끝이 오는 자리"""
    w = 2.4 if k == 0 else 1.2
    return put(box(TICK[0], -w / 2, TICK[1], w / 2), float(slot_ang(30.0 * k)) + TURN, c)


@lru_cache(None)
def base_plan():
    """받침판 앞모습(조립 좌표). 앞틀 둘레 벽의 뒤를 다 덮어 손가락이 뒤로 돌아 못 들어감"""
    return unary_union([circ(R_TIP + 1.6, O2, 192), circ(R_CUP, O1, 192)] + [tick(k).buffer(2.5) for k in TICK_B] + [circ(FOOT_R + 1.0, K.hole(h)) for h in H_LEG] + [circ(6.5, K.hole(h)) for h in H_ANCH]).convex_hull.simplify(0.01)


@lru_cache(None)
def opening():
    """홈 크랭크 끝이 드러나는 오른쪽 열린 자리: 홈 크랭크 축에서 뻗은 두 곧은 가장자리(홈 크랭크 옆면과 나란히 만나 쐐기가 안 생김) 사이, 둥근 판의 바깥"""
    q = [math.degrees(math.atan2(K.hole(h)[1] - O2[1], K.hole(h)[0] - O2[0])) for h in ("R3", "R15")]
    s = [math.degrees(math.asin((FOOT_R + 0.3) / math.dist(K.hole(h), O2))) for h in ("R3", "R15")]
    a, b = q[0] + s[0], q[1] - s[1]
    return Polygon([O2] + [world(t, 140.0) for t in np.linspace(a, b, 9)]).difference(circ(R_CUP, O1, 192))


@lru_cache(None)
def frame_outline():
    g = unary_union([circ(R_CUP, O1, 192)] + [circ(FOOT_R, K.hole(h)) for h in H_LEG]).convex_hull.difference(opening())
    return g.buffer(-1.5, 24).buffer(1.5, 24).simplify(0.003)


@lru_cache(None)
def windows():
    """앞틀의 보는 창: 앞쪽 축을 가운데로 하는 둥근 줄마다 폭 SLOT_W 인 홈, 사이마다 가로 살(GLM 이 짠 것을 고쳐 씀)"""
    reg = frame_outline().buffer(-RIM_W - 2.0).intersection(circ(R_TIP - 1.0, O2, 192)).difference(unary_union([circ(FOOT_R + 1.0, K.hole(h)) for h in H_LEG]))
    out = []
    for i in range(-1, 8):
        r = R1 + i * (SLOT_W + RIB)
        k = math.ceil(2 * math.pi * r / TIE_L)
        ties = [LineString([world(a, r - 6.0, O1), world(a, r + 6.0, O1)]).buffer(TIE / 2, cap_style="flat") for a in (360.0 * (j + 0.5 * (i % 2)) / k for j in range(k))]
        g = circ(r + SLOT_W / 2, O1).difference(circ(r - SLOT_W / 2, O1)).difference(unary_union(ties)).intersection(reg).buffer(-1.0, 8).buffer(1.0, 8)
        out += [q for q in getattr(g, "geoms", [g]) if q.area > 14.0]
    return out


@lru_cache(None)
def frame_plan():
    """앞틀 앞모습(조립 좌표, 창까지 뚫린 것)"""
    return frame_outline().difference(unary_union(windows()))


# ═════════════════ 입체 ═════════════════
def prism_y(g, y0, y1):
    """(x, z) 윤곽을 y 쪽으로 뽑음"""
    return K.prism(g, y0, y1).transform([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


def prism_x(g, x0, x1):
    """(y, z) 윤곽을 x 쪽으로 뽑음"""
    return K.prism(g, x0, x1).transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def octo(w):
    r = w / 2 / math.cos(math.pi / 8)
    return Polygon([(r * math.cos((22.5 + 45 * k) * DEG), r * math.sin((22.5 + 45 * k) * DEG)) for k in range(8)])


CROSS_Z = HUB - 2.1 - K.FIT_D / 2 * math.sqrt(2.0)      # 가로지르는 꼬치의 높이(지붕 위 살 2 mm)
KEY_Y = SK_X / 2 + 0.3 + K.FIT_D / 2              # 빗장 꼬치의 자리(가로 꼬치 바깥 끝 바로 너머)


def cross_hole(blind):
    """가로 꼬치 구멍. 팔의 y 쪽으로 뻗음. blind: 한쪽 끝이 막힌 것(손잡이 팔의 통)"""
    return prism_y(teardrop(0.0, CROSS_Z, K.FIT_D / 2, (0.0, 1.0)), -SK_X / 2 - 0.2 if blind else -30.0, 30.0)


@lru_cache(None)
def link_local(e=0.0, eb=0.0):
    """홈 크랭크. 뒷면을 바닥에 놓고 뽑음. e 는 홈이 좁게 뽑힌 양, eb 는 구멍이 좁게 뽑힌 양"""
    o, s = link_outline(), slot_plan(e)
    m = K.prism(o.difference(s), LK0, LK1 - 0.5) + K.prism(o.buffer(-0.25, 24).difference(s), LK1 - 0.51, LK1 - 0.25) + K.prism(o.buffer(-0.5, 24).difference(s), LK1 - 0.26, LK1)      # 앞쪽 바깥 모서리를 비스듬히
    b = POST_R + CLR - eb
    return tidy(m - _cyl(b, LK0 - 1, LK1 + 1) - _cone(b + 0.78, b, LK0 - 0.5, LK0 + 0.28))


FLG_CONE = FLG + 0.1 - PIN_FLAT                   # 테 자리 위의 비탈 높이


@lru_cache(None)
def crank_local():
    """핀 크랭크: 둥근 판(가운데가 우묵함) + 굴대(앞쪽은 팔각). 뒷면을 바닥에 놓고 뽑음"""
    low = mf.Manifold.batch_hull([K.prism(crank_plan().buffer(-0.3), WB0, WB0 + 0.1), K.prism(crank_plan(), WB0 + 0.3, WB0 + 0.4)])      # 뒤쪽 모서리를 비스듬히: 홈 크랭크 앞면에 스쳐도 안 걸림
    m = low + K.prism(crank_plan(), WB0 + 0.3, WB1) - _cyl(REC_R, WREC, WB1 + 1)
    m = m + _cone(JR + 0.35, JR, WREC - 0.01, WREC + 0.35) + _cyl(JR, WREC - 0.01, ARM0 - 0.05) + K.prism(octo(OCTW), ARM0 - 0.06, HUB)
    g, f = pin_plan(0.05), pin_plan(0.1, FLG)
    m = m - K.prism(g, WB0 - 1, WB1 + 1) - K.prism(f, WB0 - 1, WB0 + FLT) - mf.Manifold.batch_hull([K.prism(f, WB0 + FLT - 0.01, WB0 + FLT), K.prism(g, WB0 + FLT + FLG_CONE, WB0 + FLT + FLG_CONE + 0.01)])
    return tidy(m - cross_hole(False) - _cyl(BORE, BORE_Z, HUB + 1))


@lru_cache(None)
def pin_local(e=0.0):
    """핀(핀 크랭크 좌표): 뒤로 내민 끝, 테, 핀 크랭크 속으로 들어가는 쪽. 축 쪽 납작한 면을 바닥에 눕혀 뽑음"""
    c, g = 0.5, pin_plan(e)
    tip = K.prism(g, PIN0 + c, WB1) + mf.Manifold.batch_hull([K.prism(circ(PR + e - c, (R1, 0.0)).intersection(g), PIN0, PIN0 + 0.01), K.prism(g, PIN0 + c, PIN0 + c + 0.01)])
    return tidy(tip + K.prism(pin_plan(0.0, FLG), FLG0, WB0 + FLT - 0.05))


@lru_cache(None)
def arm_local():
    """손잡이 팔(손잡이가 +x): 판 + 가운데 통(팔각 구멍, 가로 구멍, 빗장 구멍) + 손잡이. 뒷면을 바닥에 놓고 뽑음"""
    low = mf.Manifold.batch_hull([K.prism(arm_plan().buffer(-0.4), ARM0, ARM0 + 0.1), K.prism(arm_plan(), ARM0 + 0.45, ARM0 + 0.5)])      # 뒤쪽 모서리를 비스듬히: 창 가장자리를 스쳐도 안 걸림
    m = low + K.prism(arm_plan(), ARM0 + 0.45, ARM1) + _cyl(HUB_R - 0.2, ARM1 - 0.01, HUB) + _cyl(KNOB_R, ARM1 - 0.01, KNOB_TOP - 0.8, RH) + _cone(KNOB_R, KNOB_R - 0.8, KNOB_TOP - 0.801, KNOB_TOP, RH)
    return tidy(m - K.prism(octo(OCTW + 2 * HEX_GAP), ARM0 - 1, HUB + 1) - cross_hole(True) - _cyl(K.FIT_D / 2, HUB - SK_K + 2.0, HUB + 1, 0.0, KEY_Y, 48))


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판 + 기둥 + 홈 크랭크 끝을 받치는 둥근 턱 + 눈금 하나"""
    m = K.prism(base_plan(), 0.0, Z_BASE) + _cyl(12.0, Z_BASE - 0.01, Z_PAD, *O2) + K.prism(circ(R_TIP - 2.0, O2, 192).difference(circ(R_TIP - 9.0, O2, 192)), Z_BASE - 0.01, Z_PAD)
    m = m + _cyl(POST_R, Z_PAD - 0.01, LK1 - 0.1, *O2) + _cone(POST_R + ROOT, POST_R, Z_PAD - 0.001, Z_PAD + ROOT, *O2)
    for h in H_LEG + H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, 10.0, *K.hole(h), 48)
    m = m - _cyl(POST_B, -1.0, LK1 + 1, *O2, 48)
    for k in TICK_B:
        m = m - K.prism(tick(k), Z_BASE - 0.6, Z_BASE + 1)
    return tidy(m)


FIT1 = 15.0                                       # 발 속에서 꼬치를 꼭 무는 높이(받침판 앞면부터). 그 앞은 조금 넓어 앞에서 넣기 쉬움


@lru_cache(None)
def frame_asm():
    """앞틀(조립 좌표): 창 뚫린 판 + 뒤로 뻗은 가운데 통 + 둘레 벽 + 발 넷. 매끈한 앞면을 바닥에 놓고 뽑음"""
    o = frame_outline()
    m = K.prism(frame_plan(), FR0, FR1) + _cyl(BOSS_R, BOSS0, FR0 + 0.01, *O1) + K.prism(o.difference(o.buffer(-RIM_W, 24)), RIM0 + LEAD, FR0 + 0.01)
    for i in range(6):                            # 벽 뒤끝의 바깥 모서리는 비스듬히
        m = m + K.prism(o.buffer(-LEAD * (6 - i) / 6, 24).difference(o.buffer(-RIM_W, 24)), RIM0 + LEAD * i / 6, RIM0 + LEAD + 0.02)
    m = m - _cyl(JR + CLR, 0.0, FR1 + 1, *O1) - _cone(JR + CLR + 0.5, JR + CLR, BOSS0 - 0.01, BOSS0 + 0.5, *O1)      # 통 뒤끝은 굴대 뿌리의 둥글림을 비켜 감
    for h in H_LEG:
        c, a, b = K.hole(h), K.FIT_D / 2, K.TURN_D / 2
        m = m + _cyl(FOOT_R, Z_BASE, FR1 - 1.0, *c) - _cyl(a, 0.0, FR1 + 1, *c, 48) - _cone(a, b, FIT1, FIT1 + 0.5, *c, 48) - _cyl(b, FIT1 + 0.499, FR1 + 1, *c, 48)
    for k in sorted(set(range(12)) - set(TICK_B)):  # 앞틀에 가려지는 눈금 열은 앞틀 앞면에(얕은 골)
        m = m - mf.Manifold.batch_hull([K.prism(tick(k).buffer(0.3, join_style=2), FR1, FR1 + 1), K.prism(tick(k).buffer(-0.58, join_style=2), FR1 - 0.9, FR1 - 0.89)])
    return tidy(m)


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_LEG + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 70.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "앞틀": frame_asm()}
    for i, h in enumerate(H_LEG):
        d[f"앞틀 꼬치 {i + 1}"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_LEG)
    for i, h in enumerate(H_ANCH):
        d[f"받침판 꼬치 {i + 1}"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


@lru_cache(None)
def cross_skewer():
    return _cyl(K.SKEWER_D / 2, -SK_X / 2, SK_X / 2, n=32).rotate((90.0, 0.0, 0.0)).translate((0.0, 0.0, CROSS_Z))


@lru_cache(None)
def key_skewer():
    return _sk(0.0, KEY_Y, HUB - SK_K + 2.0, HUB + 2.0)


DRIVE = ("핀 크랭크", "핀", "손잡이 팔", "가로 꼬치", "빗장 꼬치")


def drive_solids(f):
    at_ = lambda m, a=0.0: m.rotate((0.0, 0.0, (f + TURN + a) % 360.0)).translate((*O1, 0.0))      # noqa: E731
    return {"핀 크랭크": at_(crank_local()), "핀": at_(pin_local()), "손잡이 팔": at_(arm_local(), 180.0), "가로 꼬치": at_(cross_skewer(), 180.0), "빗장 꼬치": at_(key_skewer(), 180.0)}


def link_solid(th):
    return link_local().rotate((0.0, 0.0, (th + TURN) % 360.0)).translate((*O2, 0.0))


def movers(f, th=None):
    return {**drive_solids(f), "홈 크랭크": link_solid(float(slot_ang(f)) if th is None else th)}


def all_solids(f, th=None):
    return {**movers(f, th), **statics()}


def knob_xy(f):
    return world(f + 180.0 + TURN, RH, O1)


# ═════════════════ 닿는 자리와 힘(평면, 홈 크랭크 축이 원점, 원본 각) ═════════════════
BORE0, BORE1 = BOSS0, FR1                         # 굴대가 앞틀에 닿는 두 끝
U_PIN, U_HAND = (Z_PIN - BORE0) / (BORE1 - BORE0), (Z_HAND - BORE0) / (BORE1 - BORE0)
FACE_A = BOSS_R                                   # 앞뒤로 밀릴 때 스치는 가장 먼 반지름
EIGHT = [(0.0, 0.0)] + [(math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)) for k in range(8)]
X2 = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]      # noqa: E731
LEN = lambda a: np.hypot(a[..., 0], a[..., 1])    # noqa: E731


def play(e=0.0):
    """두 굴대의 틈을 다 써서 두 축이 서로 비키는 거리. 윤곽이 홀쭉하게(e < 0) 뽑히면 굴대와 구멍 둘 다 그만큼 헐거워짐. 통통하면 틈이 줄어드는 것을 도움으로 치지 않고 0 까지만"""
    return 2 * max(CLR - 2 * e, 0.0)


@lru_cache(None)
def contacts(e=0.0, dp=0.0, da=1.0):
    """핀이 홈의 두 벽 가운데 하나를 미는 자리들: 원판 각 da 마다, 두 쪽, 두 굴대의 틈을 여덟 쪽으로 다 쓴 채와 안 쓴 채, 핀이 홈을 따라 미끄러지는 두 쪽 모두. 배열로 돌려줌.
    p 는 핀 크랭크 축에서 본 닿는 점, r 은 홈 크랭크 축에서 본 점, n 은 핀에서 홈 크랭크로 향하는 방향, t 는 핀이 홈 크랭크를 끄는(마찰) 방향, u 는 홈의 방향, da 는 n 쪽 팔(핀 크랭크), sa 는 홈 크랭크 팔"""
    f, out = np.arange(0.0, 360.0, da), []
    c = np.stack([R1 * np.cos(f * DEG), R1 * np.sin(f * DEG)], -1)
    for ox, oy in EIGHT:
        q = c - np.array([D + dp + play(e) * ox, play(e) * oy])
        u = q / LEN(q)[:, None]
        for side in (1, -1):
            n = side * np.stack([-u[:, 1], u[:, 0]], -1)
            for t in (u, -u):
                out.append(dict(f=f, side=np.full(len(f), side), n=n, t=t, u=u, p=c + (PR + e) * n, r=q + (PR + e) * n))
    k = {a: np.concatenate([o[a] for o in out]) for a in out[0]}
    return {**k, "da": k["side"] * X2(k["p"], k["n"]), "sa": k["side"] * X2(k["r"], k["n"])}


def link_net(q, mu):
    """핀이 1 로 밀 때 홈 크랭크를 돌리는 돌림힘에서 기둥 마찰을 뺀 것(핀이 기둥 구멍의 두 끝 사이 높이에서 밀어 기둥이 받는 합은 그 힘 그대로)"""
    return q["side"] * X2(q["r"], q["n"] + mu * q["t"]) - mu * (POST_R + CLR) * math.hypot(1.0, mu)


def back_net(q, mu):
    """거꾸로 홈 크랭크를 밀어 핀 크랭크를 돌릴 때(닿는 벽은 반대쪽): 핀 크랭크를 돌리는 돌림힘에서 앞틀 구멍 마찰을 뺀 것"""
    return q["side"] * X2(q["p"], q["n"] + mu * q["t"]) - mu * (JR + CLR) * math.hypot(1.0, mu) * (abs(U_PIN) + 1 - U_PIN)


def lean(fz):
    """앞뒤로 fz 몫만큼 비스듬히 민 손 힘 1 이 굴대 두 끝에 만드는 옆 힘(짝). 손잡이 반대쪽 끝에서 버틴다고 봄"""
    return abs(fz) * (RH + FACE_A) / (BORE1 - BORE0)


def hand_arm(mu, z=Z_HAND, deg=0.0, fz=0.0):
    """손 힘 1 이 핀 크랭크를 돌리는 돌림힘에서 그 힘이 만드는 마찰을 뺀 것. deg 안팎으로 비스듬한 각, fz 앞뒤로 비스듬한 몫"""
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
    """잠기기 시작하는 마찰: (홈 크랭크가 도는 쪽과 그 각, {손 미는 쪽: 핀 크랭크가 도는 값}, 거꾸로 몰 때와 그 각)"""
    q = contacts(e, dp, 1.0)
    fw, bk = (root_mu(lambda m: float(fn(q, m).min())) for fn in (link_net, back_net))      # noqa: B023
    ways = {}
    for nm, (deg, fz) in PUSH_WAYS.items():
        for zn, z in (("", Z_HAND), (" 판 가까이", ARM1 + 2.0)):
            ways[nm + zn] = root_mu(lambda m: hand_arm(m, z, deg, fz), 5.0)
    return fw, float(q["f"][link_net(q, fw).argmin()]), ways, bk, float(q["f"][back_net(q, bk).argmin()])


# ═════════════════ 드는 손 힘 ═════════════════
@lru_cache(None)
def inertia():
    """(무게 g, 무게중심이 축에서 벗어난 거리 mm, 축 둘레 관성 g·mm²). 꽉 찬 무게(1.24)로 셈(무거운 쪽)"""
    out = {}
    drv = crank_local() + pin_local() + arm_local().rotate((0.0, 0.0, 180.0))
    for k, m in (("핀 크랭크와 손잡이 팔", drv), ("홈 크랭크", link_local())):
        q = K.to_mesh(m)
        w, c = q.volume * 1.24e-3, float(np.hypot(*q.center_mass[:2]))
        out[k] = (w, c, float(q.moment_inertia[2][2]) * 1.24e-3 + w * c * c)
    return out


def ratio_slope(f):
    """빠르기 비가 라디안마다 변하는 양"""
    return (ratio(f + 0.05) - ratio(f - 0.05)) / (0.1 * DEG)


@lru_cache(None)
def effort(rps, mu, load=0.0, way="곧게"):
    """1초에 rps 바퀴로 고르게 돌릴 때(0 이면 천천히) 손잡이 끝에 드는 가장 큰 힘과 그 각: 홈 크랭크의 빨라짐, 두 무게와 치우친 무게, 모든 접촉의 마찰, 홈 크랭크 끝에 거슬러 걸린 짐 load.
    기둥과 굴대 두 끝이 받는 힘은 핀 힘·짐·손 힘의 방향을 살려 더함(평형식). 앞뒤로 비스듬한 몫은 방향을 안 살리고 그대로 더함(센 쪽)"""
    q, om = contacts(0.0, 0.0, 1.0), 2 * math.pi * rps
    (wd, cd, _), (ws, cs, js) = inertia().values()
    gd, gs = wd * 9.81e-3, ws * 9.81e-3
    g, s = q["n"] + mu * q["t"], q["side"]
    tip = s[:, None] * np.stack([-q["u"][:, 1], q["u"][:, 0]], -1)
    a, rp, rj = s * X2(q["r"], g), mu * (POST_R + CLR), mu * (JR + CLR)
    if link_net(q, mu).min() <= 0:
        return 1e9, 0.0
    need = load * R_TIP + js * 1e-6 * np.abs(ratio_slope(q["f"])) * om ** 2 + gs * cs
    pull = gs + ws * 1e-6 * cs * (3.0 * om) ** 2                                             # 홈 크랭크 무게와 바깥으로 쏠리는 힘
    N_ = np.ones(len(s))
    for _ in range(80):
        N_ = (need + rp * (LEN(g * N_[:, None] - load * tip) + pull)) / a
    deg, fz = PUSH_WAYS[way]
    side, h = math.sqrt(1 - fz * fz), -np.stack([np.cos(q["f"] * DEG), np.sin(q["f"] * DEG)], -1)
    along, F = s[:, None] * np.stack([-h[:, 1], h[:, 0]], -1), -g * N_[:, None]
    base, top, at_ = N_ * s * X2(q["p"], g) + gd * cd, 0.0, 0.0
    for dg in (deg, -deg):
        d, X = side * (math.cos(dg * DEG) * along + math.sin(dg * DEG) * h), np.zeros(len(s))
        for _ in range(80):
            H = d * X[:, None]
            fr = rj * (LEN(F * (1 - U_PIN) + H * (1 - U_HAND)) + LEN(F * U_PIN + H * U_HAND) + 2 * gd + 2 * lean(fz) * X) + mu * abs(fz) * FACE_A * X
            X = (base + fr) / (side * math.cos(dg * DEG) * RH)
        if X.max() > top:
            top, at_ = float(X.max()), float(q["f"][X.argmax()])
    return top, at_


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
    """핀이 받는 가장 큰 힘(마찰 몫까지)과, 그때 홈 크랭크 끝에 걸린 힘. 손이 닿는 것은 손잡이와 홈 크랭크 끝뿐(핀 크랭크는 앞틀 속). {경우: (힘, 마찰, 각)}"""
    out = {}
    q = contacts(0.0, 0.0, 1.0)

    def put_(nm, v, mu):
        i = int(v.argmax())
        if v[i] > out.get(nm, (0,))[0]:
            out[nm] = (float(v[i]), mu, float(q["f"][i]))
    for mu in MUS:
        k = math.hypot(1.0, mu)
        s = link_net(q, mu)
        d_ = q["side"] * X2(q["p"], q["n"] + mu * q["t"])                                     # 굴대 마찰이 손 힘을 덜어 주는 몫은 안 셈
        ok = q["side"] * X2(q["p"], q["t"]) >= 0                                              # 핀은 손이 미는 쪽으로 미끄러지려 하므로 마찰은 늘 손을 막는 쪽
        stop = np.where(s > 0, HOLD * (R_TIP + mu * POST_R) / np.maximum(s, 1e-9), 1e9)      # 홈 크랭크 끝을 50 까지 붙잡을 때 버티는 핀 힘
        put_("손잡이를 50 뉴턴으로 밀고 홈 크랭크를 50 까지 붙잡음", np.where(ok, np.minimum(HOLD * RH / np.maximum(d_, 1e-6), stop) * k, 0.0), mu)
        b = np.minimum(HOLD * R_TIP / np.abs(q["sa"]), HOLD * RH / np.maximum(q["da"], 1e-6))      # 마찰이 안 도와준다고 봄
        put_("홈 크랭크 끝을 50 뉴턴으로 밀고 손잡이를 50 까지 붙잡음", b * k, mu)
    for mu in (0.5, locks()[3] + 0.01):                                                                  # 손잡이를 놓았는데도 핀 크랭크가 마찰로 버티는 자리: 닿는 힘이 마찰 원뿔 안의 어느 쪽이든, 그 줄이 굴대의 마찰 원 안을 지나면 안 돎
        for m in np.linspace(-mu, mu, 41):
            g, k = q["n"] + m * q["u"], math.hypot(1.0, m)
            shut = np.abs(X2(q["p"], g)) / k <= mu * (JR + CLR) * (1 - 2 * U_PIN)
            put_(LOCKED, np.where(shut, HOLD * R_TIP / (np.abs(X2(q["r"], g)) / k + mu * (POST_R + CLR)), 0.0), mu)
    return out


LOCKED = "손잡이를 놓은 채 홈 크랭크 끝을 50 뉴턴으로 돌리는데 마찰로 잠김"


def plate_moment(a, b, nu=0.35):
    """둘레 a 가 붙잡힌 둥근 판의 가운데 단단한 기둥(반지름 b)에 굽힘 모멘트 1 이 걸릴 때 판의 가장 큰 굽힘 모멘트(길이 1 마다). n215 와 같은 닫힌 식"""
    L = math.log
    M = [[a, a ** 3, 1 / a], [1, 3 * a * a, -1 / a ** 2], [0, 2 * b * b, -2 / b ** 2]]
    A_, B_, C_ = np.linalg.solve(M, [-a * L(a), -(L(a) + 1), -1.0])

    def mr(r):
        f, d1, d2 = A_ * r + B_ * r ** 3 + C_ / r + r * L(r), A_ + 3 * B_ * r * r - C_ / r ** 2 + L(r) + 1, 6 * B_ * r + 2 * C_ / r ** 3 + 1 / r
        return abs(d2 + nu * (d1 / r - f / r ** 2)) / (4 * math.pi)
    return max(mr(r) for r in np.linspace(b, a, 40))


def fem(g, loads, t, fix, h=0.7, nu=0.35):
    """두께 t 인 판(윤곽 g)을 한 변 h 인 네모 칸으로 나눠, 축에서 fix 안쪽을 붙잡고 loads = [[(점, 힘), ...], ...] 의 묶음을 하나씩 걸 때의 가장 큰 주응력. 평면 응력, 켤레 기울기법(n215 의 fem 에, 둘레 벽 4겹만 두께가 다 차고 그 안쪽은 위아래 껍데기뿐인 것을 더함). 힘이 바로 닿는 1.5 mm 는 뺌"""
    x0, y0, x1, y1 = g.bounds
    X, Y = np.arange(x0, x1 + h, h) + h / 2, np.arange(y0, y1 + h, h) + h / 2
    sol = shapely.contains_xy(g, *np.meshgrid(X, Y, indexing="ij"))
    idx, ny, P = np.argwhere(sol), len(Y), np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]])
    C = np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]]) / (1 - nu ** 2)

    def B_(p):
        b = np.zeros((3, 8))
        for a in range(4):
            dx, dy = P[a, 0] * (1 + P[a, 1] * p[1]) / 2 / h, P[a, 1] * (1 + P[a, 0] * p[0]) / 2 / h
            b[:, 2 * a:2 * a + 2] = [[dx, 0], [0, dy], [dy, dx]]
        return b
    Ke, S = sum(B_(q).T @ C @ B_(q) for q in P / math.sqrt(3)) * (h / 2) ** 2 * t, C @ B_((0, 0))
    con = np.stack([(idx[:, 0] + o[0]) * (ny + 1) + idx[:, 1] + o[1] for o in (P + 1) // 2], 1)
    dof = (con[:, :, None] * 2 + np.arange(2)).reshape(len(con), 8)
    N, fl, c = 2 * (len(X) + 1) * (ny + 1), dof.ravel(), np.stack([X[idx[:, 0]], Y[idx[:, 1]]], 1)
    sc = np.where(shapely.distance(shapely.points(c), g.boundary) < WALL, 1.0, min(2 * SKIN / t, 1.0))      # 칸마다 힘을 받는 두께의 몫
    r, free = np.hypot(*c.T), np.zeros(N)
    free[fl] = 1.0
    free[dof[r < fix].ravel()] = 0.0
    di = np.maximum(np.bincount(fl, weights=(np.diag(Ke) * sc[:, None]).ravel(), minlength=N), 1e-9)
    near = lambda q: sum(np.roll(np.roll(q, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1))      # noqa: E731
    out = []
    for some in loads:
        F, away = np.zeros(N), np.full(len(c), 9e9)
        for p, f in some:
            d = np.hypot(*(c - p).T)
            k, away = np.nonzero(d < max(1.0, d.min() + h))[0], np.minimum(away, d)
            for a, j in itertools.product(range(4), range(2)):
                np.add.at(F, dof[k, 2 * a + j], f[j] / len(k) / 4)
        u, q = np.zeros(N), free * F
        v = q / di
        rz, q0 = q @ v, np.linalg.norm(q)
        for _ in range(6000):
            Av = free * np.bincount(fl, weights=(v[dof] @ Ke * sc[:, None]).ravel(), minlength=N)
            a = rz / (v @ Av)
            u, q = u + a * v, q - a * Av
            if np.linalg.norm(q) < 2e-3 * q0:
                break
            w = q / di
            rz, old = q @ w, rz
            v = w + rz / old * v
        G = np.zeros(sol.shape + (3,))
        G[tuple(idx.T)] = u[dof] @ S.T
        sx, sy, xy = (near(G) / np.maximum(near(sol.astype(float)), 1e-9)[..., None])[tuple(idx.T)].T
        pr = np.abs((sx + sy) / 2) + np.hypot((sx - sy) / 2, xy)
        out.append(float(pr[(away > 1.5) & (r > fix + 1)].max()))
    return out


@lru_cache(None)
def link_fem():
    """홈 크랭크를 핀이 홈 벽에서 밀고 끝을 사람이 버틸 때(서로 50 까지) 판 안쪽 응력의 최댓값과 그 각: 핀 자리 여덟"""
    todo, fs = [], (0.0, 20.0, 35.0, 47.0, 60.0, 80.0, 110.0, 180.0)
    for f in fs:
        r_, da = float(rho(f)), R1 * float(np.cos((slot_ang(f) - f) * DEG))
        P = min(HOLD * RH / da, HOLD * R_TIP / r_)
        todo.append([((r_, HW + 0.4), (0.0, P)), ((R_TIP - 0.6, 0.0), (0.0, -P * r_ / R_TIP))])
    v = fem(link_plan(), todo, LK1 - LK0, POST_R + CLR + 2.0)
    return max(zip(v, fs))


@lru_cache(None)
def crank_fem():
    """핀 크랭크 판을 핀 자리에서 핀 힘으로(옆으로, 그리고 홈 쪽으로 42도 기울여) 밀 때 판 안쪽 응력의 최댓값"""
    fp = max(v[0] for v in pin_forces().values())
    g, t = crank_plan().difference(pin_plan(0.05)), WB1 - WB0 - FLT - FLG_CONE / 2                # 뒤쪽의 테 자리와 비탈은 두께에서 뺌
    return max(fem(g, [[((R1, PR + 0.4), (0.0, fp))], [((R1 + (PR + 0.4) * math.sin(42 * DEG), (PR + 0.4) * math.cos(42 * DEG)), (fp * math.sin(42 * DEG), fp * math.cos(42 * DEG)))]], t, REC_R))


def frame_cut():
    """앞틀 판을 가로·세로·비스듬히 곧게 자른 줄에서 남은 살의 합이 가장 작은 단면 계수(5 mm 마다, 네 방향). 둘레 벽과 가운데 통은 안 셈"""
    g, best = frame_plan(), 1e9
    for a in (0.0, 45.0, 90.0, 135.0):
        q = affinity.rotate(g, a, origin=O1)
        for x in np.arange(-60.0, 60.1, 5.0):
            c = q.intersection(LineString([(O1[0] + x, -200.0), (O1[0] + x, 400.0)]))
            best = min(best, sum(slab(s.length, FR1 - FR0) for s in getattr(c, "geoms", [c]) if s.length > 1.0))
    return best


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    pf = pin_forces()
    fp = max(v[0] for v in pf.values())
    skw = math.pi * K.SKEWER_D ** 3 / 32
    post = lambda z, r: (fp * (Z_PIN - z) + HOLD * (Z_LK - z)) / tube(r, POST_B)              # noqa: E731
    P = HOLD * (RH - FACE_A) / (FACE_A + HUB_R)                                               # 손잡이를 앞으로 당김: 손잡이 쪽 우묵한 바닥과 반대쪽 팔 뒷면이 짝으로 버팀
    pull = (HOLD + P) * FACE_A
    tor = math.sqrt(3) * HOLD * RH
    half = lambda x: float(arm_plan().intersection(box(x - 0.05, 0.0, x + 0.05, 99.0)).bounds[3])      # noqa: E731
    gap = max((R1 + i * (SLOT_W + RIB)) * 2 * math.pi / math.ceil(2 * math.pi * (R1 + i * (SLOT_W + RIB)) / TIE_L) for i in range(-1, 6))
    r0 = fp * (1 - U_PIN) + HOLD * (U_HAND - 1)
    t8 = FR1 - FR0
    rail = slab(2 * RAIL, LK1 - LK0, WALL, SKIN)
    return [
        ("받침판 기둥 뿌리(핀 힘과 손 50 뉴턴이 같은 쪽)", max(post(Z_PAD, POST_R + ROOT), post(Z_PAD + ROOT, POST_R)), LIM_X),
        ("핀(눕혀 뽑음, 힘이 뒤끝에 걸림)", fp * (FLG0 - PIN0) / side_w(pin_plan()), LIM_P),
        ("핀 크랭크 굴대 뿌리(핀 힘)", fp * (WREC - Z_PIN) / tube(JR, BORE), LIM_X),
        ("핀 크랭크 굴대 앞쪽(손잡이 끝을 옆으로 50 뉴턴)", HOLD * (Z_HAND - BORE1) / tube(OCTW / 2, BORE), LIM_X),
        ("굴대 비틀림(손잡이 50 뉴턴, 전단을 당김으로 고침)", tor / (2 * tube(OCTW / 2, BORE)), LIM_X),
        ("굴대(손잡이를 앞으로 50 뉴턴 당김)", pull / tube(OCTW / 2, BORE) + (HOLD + P) / (math.pi * ((OCTW / 2) ** 2 - BORE ** 2)), LIM_X),
        ("굴대의 가로 꼬치 구멍 자리", HOLD * (Z_HAND - CROSS_Z) / (2 * ((OCTW - K.FIT_D) / 2) * OCTW ** 2 / 6 * 0.8 - 2 * (BORE - K.FIT_D / 2) * (2 * BORE) ** 3 / 12 / (OCTW / 2)), LIM_X),
        ("핀 크랭크 가운데 얇은 바닥(핀 힘)", fp * (WREC - Z_PIN) * plate_moment(REC_R, JR) / slab(1.0, WREC - WB0, 0.0), LIM_P),
        ("핀 크랭크의 판과 핀 둘레 살(핀 힘)", crank_fem(), LIM_P),
        ("홈 크랭크의 홈 양옆 살(핀 힘과 끝의 50 뉴턴)", link_fem()[0], LIM_P),
        ("홈 크랭크(끝을 앞으로 10 뉴턴 당김, 앞틀 벽에 걸림)", HAND * (R_TIP - (R_CUP - D - 2.0)) / rail, LIM_P),
        ("손잡이 뿌리(50 뉴턴)", HOLD * (Z_HAND - ARM1) / hollow(KNOB_R), LIM_X),
        ("손잡이 팔(앞으로 50 뉴턴 당김)", max(HOLD * (RH - x) / slab(2 * half(x), ARM1 - ARM0) for x in np.arange(HUB_R, RH - KNOB_R, 1.0)), LIM_P),
        ("손잡이 팔(옆으로 50 뉴턴, 팔의 비틀림을 당김으로)", max(math.hypot(HOLD * (RH - x) / slab(ARM1 - ARM0, 2 * half(x), SKIN, WALL), math.sqrt(3) * HOLD * (Z_HAND - (ARM0 + ARM1) / 2) / (2 * (2 * half(x) - WALL) * (ARM1 - ARM0 - SKIN) * SKIN)) for x in np.arange(HUB_R, RH - KNOB_R, 1.0)), LIM_P),
        ("가로 꼬치(손잡이를 앞으로 50 뉴턴 당김)", HOLD * 2.0 / 4 / skw, LIM_SK),
        ("앞틀 창 사이 둥근 살(한가운데를 50 뉴턴으로 누름)", HOLD * gap / 4 / (RIB * t8 ** 2 / 6), LIM_P),
        ("앞틀 창의 가로 살(50 뉴턴을 하나가 다 받음)", HOLD * (SLOT_W + RIB / 2) / (TIE * t8 ** 2 / 6), LIM_P),
        ("앞틀 판 전체(두 발 사이 가운데를 50 뉴턴으로 누름)", HOLD * math.dist(K.hole("E4"), K.hole("R15")) / 4 / frame_cut(), LIM_P),
        ("앞틀 가운데 통 뿌리(굴대 뒤끝이 밂)", r0 * (FR0 - BORE0) / _w(2 * BOSS_R, 2 * (JR + CLR)), LIM_X),
        ("앞틀 가운데 통 둘레의 판", (r0 * (FR0 - BORE0) + HOLD * U_HAND * t8) * plate_moment(R1 - SLOT_W / 2 - RIB, BOSS_R) / slab(1.0, t8, 0.0) / 0.6, LIM_P),
        ("앞틀 발 뿌리(옆으로 50 뉴턴을 하나가 다 받음)", HOLD * (FR0 - Z_BASE) / _w(2 * FOOT_R, 2 * (FOOT_R - WALL)), LIM_X),
        ("앞틀 꼬치(옆으로 50 뉴턴을 하나가 다 받음)", HOLD * 3.0 / 2 / skw, LIM_SK),
        ("받침판(기둥 둘레)", (fp * Z_PIN + HOLD * Z_LK) * plate_moment(60.0, 12.0) / slab(1.0, Z_BASE, 0.0), LIM_P),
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
    """이름 → (함께 도는 무리, 자기 좌표의 윤곽, 앞면 높이). 핀 크랭크·핀·받침판 꼬치는 앞틀 속이라 손가락이 못 닿음(실제 입체로 reach 가 확인). 앞틀의 창은 손가락이 못 들어가는 폭이라 윤곽에 안 넣음.
    받침판은 앞면이 홈 크랭크 뒤에 있는 평평한 판이라 옆면이 없음"""
    loc = lambda g, c: affinity.translate(g, -c[0], -c[1])                                  # noqa: E731
    half = lambda g: affinity.rotate(g, 180.0, origin=(0, 0))                              # noqa: E731
    return {"홈 크랭크": ("s", link_outline(), LK1), "손잡이 팔": ("d", half(arm_plan()), ARM1), "손잡이": ("d", half(circ(KNOB_R, (RH, 0.0), 48)), KNOB_TOP),
            "앞틀": ("f", loc(frame_outline(), O1), FR1)}


def pinch(grow=0.0, dp=0.0, thin=False, n=NIP_N):
    """손가락 끼임(공통 셈법). grow: 모든 윤곽이 이만큼 크거나 작게 뽑혔을 때. dp: 두 축 사이가 멀어진 양. thin: 가는 손가락(지름 10 을 7.5 까지).
    예외를 하나도 쓰지 않음(더 엄함): 두 면이 90도 넘게 벌어져 밀려나는 자리도, 다른 부품이 먼저 누르는 자리도 빼지 않고 셈. 손은 손잡이의 바깥 끝·홈 크랭크 끝 어디든 10 N 으로 밂(움직인 거리가 가장 큰 쪽)"""
    f = np.arange(n) * 360.0 / n
    th = slot_ang(f)
    ds = np.maximum(RH + KLOBE, R_TIP * ratio(f + 180.0 / n)) * 2 * math.pi / n
    bod = {nm: (g_, p.buffer(grow) if grow else p, z) for nm, (g_, p, z) in nip_bodies().items()}
    c2 = ((D + dp) * math.cos(TURN * DEG), (D + dp) * math.sin(TURN * DEG))
    place = lambda g_, k: {"d": ((f[k] + TURN) * DEG, (0.0, 0.0)), "s": ((th[k] + TURN) * DEG, c2)}.get(g_, (0.0, (0.0, 0.0)))   # noqa: E731
    global FING_D
    keep = FING_D
    try:
        if thin:
            FING_D = 10.0
        r = pinch_ref(bod, place, n, lambda a, b: ds, step=1.0, first=False, open_max=180.0, squeeze=7.5 if thin else SQUEEZE)
    finally:
        FING_D = keep
    return {k: dict(F=v["F"], f=float(f[v["at"][0]]), pt=v["pt"], ang=v["ang"]) for k, v in r.items()}


NIPS = {"n": {}, "t": dict(thin=True)}
for _i, (_e, _p) in enumerate(FAT[1:]):
    NIPS[f"f{_i}"], NIPS[f"g{_i}"] = dict(grow=_e, dp=_p), dict(grow=_e, dp=_p, thin=True)
for _k, _kw in NIPS.items():
    globals()[f"pinch_{_k}"] = lambda kw=_kw: pinch(**kw)


# ═════════════════ 앞틀과 받침판이 안 들리는가 ═════════════════
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def anchor_pull():
    """꼬치 하나가 받는 뽑는 힘의 최댓값. 앞틀은 네 발만 받침판에 닿고 꼬치 넷이 잡음(받침판과 떨어진 것으로 셈: 더 나쁜 쪽), 받침판은 꼬치 여섯. 12 자세.
    손 10 N(26 방향)이 손잡이 끝·홈 크랭크 끝에(앞으로 당기면 모두 앞틀이 받음) / 손잡이를 옆으로 50 N(12 방향) / 홈 크랭크 끝을 50 N 으로 붙잡거나 돌리고 손잡이를 10 N 으로 돌림"""
    legs, pegs = unary_union([circ(FOOT_R, K.hole(h)) for h in H_LEG]).convex_hull.simplify(0.05), [K.hole(h) for h in H_LEG]
    plan, all_ = base_plan().simplify(0.3), [K.hole(h) for h in H_LEG + H_ANCH]
    out = {k: 0.0 for k in ("손잡이에 10", "홈 크랭크 끝에 10", "손잡이를 옆으로 50", "홈 크랭크 끝을 50 으로 돌리고 손잡이를 10 으로 붙잡음")}

    def put_(k, loads):
        up_ = [((x, y, z - Z_BASE), F) for (x, y, z), F in loads]
        out[k] = max(out[k], peg_pull_multi(legs, pegs, up_)[0], peg_pull_multi(plan, all_, loads)[0])
    for i in range(12):
        f = 30.0 * i
        u, s = (np.array([math.cos((a + TURN) * DEG), math.sin((a + TURN) * DEG)]) for a in (f + 180.0, float(slot_ang(f))))
        h, t = (*(np.array(O1) + RH * u), Z_HAND), (*(np.array(O2) + R_TIP * s), LK1)
        for d in DIRS:
            F = tuple(HAND * x for x in d)
            for k, p in (("손잡이에 10", h), ("홈 크랭크 끝에 10", t)):
                put_(k, [(p, F)])
        for j in range(12):
            put_("손잡이를 옆으로 50", [(h, (HOLD * math.cos(30 * j * DEG), HOLD * math.sin(30 * j * DEG), 0.0))])
        for g1, g2 in itertools.product((1, -1), repeat=2):
            put_("홈 크랭크 끝을 50 으로 돌리고 손잡이를 10 으로 붙잡음", [(h, (-g1 * HAND * u[1], g1 * HAND * u[0], 0.0)), (t, (-g2 * HOLD * s[1], g2 * HOLD * s[0], 0.0))])
    return out


# ═════════════════ 놀음 ═════════════════
@lru_cache(None)
def looseness():
    """두 굴대의 틈까지 다 쓸 때: (손잡이를 붙잡고 홈 크랭크가 한쪽으로 흔들리는 각의 최댓값과 최솟값, 홈 크랭크를 붙잡고 손잡이가 헛도는 각의 최댓값)"""
    f = np.arange(0.0, 360.0, 1.0)
    c = np.stack([R1 * np.cos(f * DEG), R1 * np.sin(f * DEG)], -1)
    lo, hi, mid = np.full(len(f), 9e9), np.full(len(f), -9e9), slot_ang(f)
    for ox, oy in EIGHT:
        q = c - np.array([D + play() * ox, play() * oy])
        a = np.degrees(np.arctan2(q[:, 1], q[:, 0]))
        a = a + 360.0 * np.round((mid - a) / 360.0)
        w = np.degrees(np.arcsin(GAP_S / LEN(q)))
        lo, hi = np.minimum(lo, a - w), np.maximum(hi, a + w)
    half = np.maximum(hi - mid, mid - lo)
    return float(half.max()), float(half.min()), float(((hi - lo) / ratio(f)).max())


# ═════════════════ 통통하게·홀쭉하게 뽑혀도 ═════════════════
@lru_cache(None)
def fat_rows():
    """FAT 의 오차마다: dict(side 핀과 홈 벽 사이에 남는 틈(한쪽), end 핀이 홈의 두 끝에서 떨어진 거리의 최솟값(두 굴대의 틈을 여덟 쪽으로 다 쓴 채: 홀쭉하면 구멍은 커지고 굴대는 가늘어진 만큼 더), lock·hand 잠기기 시작하는 마찰, eff 끝에 1 N 짐일 때 손 힘,
    room 홈 크랭크 끝과 앞틀 발, 핀 크랭크와 앞틀 둘레 벽, 가운데 통과 우묵한 자리 사이의 가장 좁은 틈, hit 입체를 5도마다 두 벽에 댄 채 돌릴 때의 겹침 최대)"""
    out = []
    f = np.arange(0.0, 360.0, 1.0)
    c = np.stack([R1 * np.cos(f * DEG), R1 * np.sin(f * DEG)], -1)
    for e, dp in FAT:
        r = np.stack([LEN(c - np.array([D + dp + play(e) * ox, play(e) * oy])) for ox, oy in EIGHT])
        gap, half = GAP_S - 2 * e, play(e) / 2
        end = min(float(r.min()) - (PR + e) - (SL0 + e), (SL1 - e) - (PR + e) - float(r.max()))
        v, pin, link = 0.0, pin_local(e), link_local(e)
        for g in np.arange(0.0, 360.0, 5.0):
            q = np.array([R1 * math.cos(g * DEG) - D - dp, R1 * math.sin(g * DEG)])
            for sd in (1, -1):
                a = math.degrees(math.atan2(q[1], q[0]) - sd * math.asin(max(gap - 0.02, 0.0) / float(np.hypot(*q))))
                v = max(v, hit(pin.rotate((0.0, 0.0, g)).translate((-D - dp, 0.0, 0.0)), link.rotate((0.0, 0.0, a))))
        lk = locks(e, dp)
        feet = min(math.dist(K.hole(h), O2) for h in H_LEG) - R_TIP - FOOT_R - 2 * e - abs(dp) - half
        cup = R_CUP - RIM_W - (R1 + LOBE) - 2 * e - half
        out.append(dict(side=gap, end=end, lock=lk[0], hand=min(lk[2].values()), room=min(feet, cup, REC_R - BOSS_R - 2 * e + (min(CLR - 2 * e, 0) if e > 0 else -half)), hit=v))
    return out


# ═════════════════ 실제 입체로 확인 ═════════════════
def _run_solid(part):
    """실제 입체를 3도마다 한 바퀴, 홈의 두 벽에 댄 채(두 쪽으로 돌릴 때) 돌려 봄: (겹침 최대, 어디, 벽 너머로 0.6도 더 돌린 홈 크랭크가 파고드는 부피의 최솟값, 자세 수)"""
    worst, who, bite, n = 0.0, "", 1e9, 0
    for f in np.arange(0.0, 360.0, 3.0)[part::2]:
        dr = drive_solids(float(f))
        st = statics()
        for sd in (1, -1):
            a = float(driven(f, sd))
            lk = link_solid(a + sd * 0.03)
            n += 1
            for nm, m in (*dr.items(), ("앞틀", st["앞틀"]), ("받침판", st["받침판"])):
                v = hit(m, lk)
                if v > worst:
                    worst, who = v, f"{nm}~홈 크랭크 {f:.0f}도"
            bite = min(bite, hit(dr["핀"], link_solid(a - sd * 0.6)))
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


SEAT = 2 * AX / (FACE_A + HUB_R)                  # 앞뒤 틈이 닫히는 각(앞은 우묵한 바닥이 앞틀 통에, 뒤는 손잡이 팔이 앞틀 판에)
BORE_TILT = 2 * CLR / (BORE1 - BORE0)             # 구멍 틈이 닫히는 각
LIFT = (FLG0 - LK1 + LK0 - Z_PAD + 2 * AX) / (R1 - D - PR - 0.4 + LINK_B)      # 끝을 앞으로 당겨 홈 크랭크가 기우는 가장 큰 각: 축 뒤쪽 모서리는 받침판에, 핀 자리는 핀의 테에 걸림(핀이 축에 가장 가까울 때)


@lru_cache(None)
def tilt_hits():
    """틈만큼 가장 나쁘게 기울고 비켜도(여덟 방향) 넓은 면끼리 말고는 안 닿는가: (핀 크랭크~받침판과 앞틀(굴대 구멍과 통의 뒤끝은 뺌), 핀 크랭크와 핀~홈 크랭크(핀의 테는 얹히는 자리라 뺌), 핀~받침판) 겹침 최대. 12 자세"""
    st, out = statics(), [0.0, 0.0, 0.0]
    fr = st["앞틀"] - _cyl(BOSS_R + 0.6, BOSS0 - 1.0, BOSS0 + 0.6, *O1) - _cyl(JR + CLR + 0.6, BOSS0 - 1.0, FR1 + 1.0, *O1)
    for f in range(0, 360, 30):
        mv = movers(float(f))
        pin = mv["핀"].trim_by_plane((0.0, 0.0, -1.0), -(FLG0 - 0.05))
        for az in range(0, 360, 45):
            sh = (CLR * math.cos(az * DEG), CLR * math.sin(az * DEG), 0.0)
            for z in (AX, -AX):
                d, p = (up(tilt_solid(m, SEAT, az, (*O1, (BORE0 + BORE1) / 2)), z).translate(sh) for m in (mv["핀 크랭크"], pin))
                lk = up(mv["홈 크랭크"], 0.0 if z > 0 else Z_PAD - LK0)
                out[0] = max(out[0], hit(d, st["받침판"]), hit(d, fr))
                out[1] = max(out[1], hit(d, lk), hit(p, lk))
                out[2] = max(out[2], hit(p, st["받침판"]))
    return tuple(out)


@lru_cache(None)
def hold_parts():
    """안 빠짐: (노는 만큼 갔을 때의 겹침 최대, {무엇: 더 가면 겹치는 부피의 최솟값}). 네 자세"""
    st, free, out = statics(), 0.0, {}
    low = lambda k, vs: out.__setitem__(k, min([out.get(k, 1e9)] + list(vs)))              # noqa: E731
    fr = st["앞틀"]
    for f in (0.0, 70.0, 180.0, 250.0):
        m = movers(f)
        a = (f + 180.0 + TURN) * DEG
        out_ = lambda s, d=0.0: (-s * math.sin(a), s * math.cos(a), d)                     # noqa: E731,B023  가로 꼬치가 뻗은 쪽(+ 가 넣는 구멍 쪽)
        free = max(free, hit(up(m["홈 크랭크"], FLG0 - LK1 - 0.02), m["핀"]), hit(up(m["핀 크랭크"], AX - 0.02), fr), hit(up(m["손잡이 팔"], -AX + 0.02), fr))
        low("홈 크랭크를 앞으로(핀의 테)", (hit(up(m["홈 크랭크"], z), m["핀"]) for z in (0.6, 1.0, 2.0)))
        low("핀 크랭크를 앞으로(앞틀)", (hit(up(m["핀 크랭크"], z), fr) for z in (0.4, 1.0, 2.0)))
        low("손잡이 팔을 뒤로(앞틀의 판)", (hit(up(m["손잡이 팔"], -z), fr) for z in (0.4, 1.0, 2.0)))
        low("손잡이 팔을 앞으로(가로 꼬치)", (hit(up(m["손잡이 팔"], z), m["가로 꼬치"]) for z in (0.6, 1.0, 2.0)))
        low("가로 꼬치를 넣은 쪽으로 도로(빗장 꼬치)", (hit(m["가로 꼬치"].translate(out_(s)), m["빗장 꼬치"]) for s in (1.0, 2.0, 5.0)))
        low("가로 꼬치를 반대쪽으로(통의 막힌 끝)", (hit(m["가로 꼬치"].translate(out_(-s)), m["손잡이 팔"]) for s in (0.6, 1.0, 2.0)))
        low("빗장 꼬치를 뒤로(손잡이 팔의 막힌 바닥)", (hit(up(m["빗장 꼬치"], -z), m["손잡이 팔"]) for z in (0.4, 1.0, 2.0)))
        low("핀을 앞으로(핀 크랭크)", (hit(up(m["핀"], z), m["핀 크랭크"]) for z in (0.6, 1.0, 2.0)))
        low("핀을 뒤로(홈 크랭크)", (hit(up(m["핀"], -z), up(m["홈 크랭크"], Z_PAD - LK0)) for z in (0.9, 1.4, 2.0)))
    return free, out


@lru_cache(None)
def finger_scan():
    """손가락(지름 16, 끝 15 mm)이 손잡이를 감쌀 자리와 다른 것 사이의 가장 가까운 거리, 그리고 손잡이와 한 몸으로 도는 팔의 판까지의 거리(따로)"""
    best, who, own = 99.0, "", 99.0
    for a in range(0, 360, 5):
        fz = _cyl(FING_D / 2, KNOB_TOP - FING_L, KNOB_TOP, *knob_xy(float(a)), 48)
        d = all_solids(float(a)) if a % 15 == 0 else {**drive_solids(float(a)), **statics()}
        arm = d["손잡이 팔"]
        d["손잡이 팔"] = arm.trim_by_plane((0.0, 0.0, 1.0), ARM1 + 0.01) - _cyl(KNOB_R + 0.05, ARM1, 60.0, *knob_xy(float(a)), 96)      # 가운데 통
        own = min(own, float(fz.min_gap(arm.trim_by_plane((0.0, 0.0, -1.0), -ARM1 + 0.01), 25.0)))
        for k, m in d.items():
            if _bb_hit(fz, m, 25.0):
                g = float(fz.min_gap(m, 25.0))
                if g < best:
                    best, who = g, k
    return best, who, own


REACH_D = 7.5                                     # 가는 손가락(지름 10)이 눌린 굵기


def _reach(part, of=3, dz=1.0):
    """실제 입체에 지름 REACH_D 공(가는 손가락 끝이 눌린 것: 더 굵은 손가락은 어떤 기울기로도 이 공이 간 데까지만 감)을 바깥에서 굴려 넣어 봄(n218 의 셈): (살펴본 자세 수, {앞틀 속 부품: 공이 다가간 가장 가까운 거리}, 홈 크랭크에 닿은 자세 수)"""
    r = REACH_D / 2
    win = box(*unary_union([frame_outline(), base_plan()]).bounds).buffer(18.0, join_style=2)
    zc = np.array(sorted({*np.arange(-1.0, HUB + 6.0, dz)} | {Z_BASE - 0.01, Z_PAD - 0.01, LK0 + 0.01, LK1 - 0.01, RIM0 + 0.01, FR0 + 0.01, FR1 - 0.01, ARM0 + 0.01, ARM1 - 0.01}))      # 면 바로 안쪽도 꼭 자름
    fs, near, seen_ = np.arange(0.0, 360.0, 30.0)[part::of], {}, 0
    lay = lambda ms: [unary_union([K.D.man_slice(m, float(z)).intersection(win) for m in ms]).buffer(0).simplify(0.02) for z in zc]   # noqa: E731
    st = statics()
    still = lay(list(st.values()))
    for f in fs:
        d = movers(float(f))
        inner = {k: lay([d[k].trim_by_plane((0.0, 0.0, -1.0), -FR0)]) for k in ("핀 크랭크", "핀", "홈 크랭크")}
        wall = [a.union(b) for a, b in zip(still, lay([d["손잡이 팔"], d["홈 크랭크"], d["핀 크랭크"], d["핀"], d["가로 꼬치"], d["빗장 꼬치"]]))]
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
        seen_ += low.pop("홈 크랭크") < 0.3
        near = {k: min(near.get(k, 99.0), v) for k, v in low.items()}
    return len(fs), near, seen_


for _k in range(3):
    globals()[f"reach_{_k}"] = lambda k=_k: _reach(k)


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때(5도마다 한 바퀴) 앞틀의 살과 손잡이 팔에 안 가린 몫: (핀의 평균, 핀의 최솟값, 앞틀이 없을 때 보일 홈에 견준 홈의 평균, 홈 전체에 견준 홈의 평균). 홈은 핀 크랭크에 가린 데를 뺌"""
    out = []
    for f in range(0, 360, 5):
        cov = unary_union([frame_plan(), put(arm_plan(), f + 180.0 + TURN, O1)])
        pin, crank = put(pin_plan(), f + TURN, O1), put(crank_plan(), f + TURN, O1)
        slot = put(slot_plan(), float(slot_ang(f)) + TURN, O2)
        a, b = slot.difference(crank).union(slot.intersection(pin)), slot.difference(crank.difference(pin)).difference(cov)
        out.append((pin.difference(cov).area / pin.area, a.area, b.area, slot.area))
    q = np.array(out)
    return float(q[:, 0].mean()), float(q[:, 0].min()), float((q[:, 2] / q[:, 1]).mean()), float((q[:, 2] / q[:, 3]).mean())


@lru_cache(None)
def _asm():
    """조립하는 자세: 홈 크랭크가 제 무게로 곧장 아래로 늘어졌을 때의 핀 크랭크 각"""
    f = np.arange(-180.0, 0.0, 0.05)
    return float(f[np.abs(slot_ang(f) + TURN + 90.0).argmin()])


ASM = _asm()


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(ASM), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])                           # noqa: E731
    way = lambda m, oth, zs: max(most(up(m, z), oth) for z in zs)                          # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    for nm in ("받침판", "받침판 꼬치 1", "받침판 꼬치 2"):
        out.append((nm, way(st[nm], cur, np.arange(0.0, 30.1, 2.0))))
        cur.append(st[nm])
    out.append(("홈 크랭크", way(mv["홈 크랭크"], cur, np.arange(0.0, 30.1, 1.0))))
    cur.append(mv["홈 크랭크"])
    out.append(("핀(핀 크랭크 뒤에서)", way(mv["핀"], [mv["핀 크랭크"]], -np.arange(0.0, 20.1, 1.0))))
    out.append(("핀을 끼운 핀 크랭크", max(way(mv[k], cur, np.arange(0.0, 40.1, 1.0)) for k in ("핀 크랭크", "핀"))))
    cur += [mv["핀 크랭크"], mv["핀"]]
    out.append(("앞틀", way(st["앞틀"], cur, np.arange(0.0, 40.1, 1.0))))
    cur.append(st["앞틀"])
    for i in range(len(H_LEG)):
        out.append((f"앞틀 꼬치 {i + 1}", way(st[f"앞틀 꼬치 {i + 1}"], cur, np.arange(0.0, 60.1, 2.0))))
        cur.append(st[f"앞틀 꼬치 {i + 1}"])
    out.append(("손잡이 팔", way(mv["손잡이 팔"], cur, np.arange(0.0, 30.1, 1.0))))
    cur.append(mv["손잡이 팔"])
    a = (ASM + 180.0 + TURN) * DEG
    out.append(("가로 꼬치(통의 열린 옆구멍으로)", max(most(mv["가로 꼬치"].translate((-float(x) * math.sin(a), float(x) * math.cos(a), 0.0)), cur) for x in np.arange(0.0, 60.1, 2.0))))
    cur.append(mv["가로 꼬치"])
    out.append(("빗장 꼬치", way(mv["빗장 꼬치"], cur, np.arange(0.0, 30.1, 1.0))))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_asm()))
frame_make = lru_cache(None)(lambda: _flat(frame_asm().rotate((180.0, 0.0, 0.0))))      # 매끈한 앞면을 바닥에
link_make = lru_cache(None)(lambda: _flat(link_local()))
crank_make = lru_cache(None)(lambda: _flat(crank_local()))
pin_make = lru_cache(None)(lambda: _flat(pin_local().rotate((0.0, -90.0, 0.0))))        # 축 쪽 납작한 면을 바닥에
arm_make = lru_cache(None)(lambda: _flat(arm_local()))

PARTS = [
    dict(file="220-base.stl", label="받침판(짧은 기둥이 선 판)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요"),
    dict(file="220-frame.stl", label="앞틀(좁은 창이 많이 뚫린 덮개)", count=1, make=frame_make, pose="눈금이 새겨진 매끈한 앞면을 바닥에 놓고, 둘레 벽과 발이 위로 서게 뽑아요"),
    dict(file="220-link.stl", label="홈 크랭크(긴 홈이 뚫린 판)", count=1, make=link_make, pose="둥근 구멍 둘레가 비스듬히 깎인 면을 바닥에 놓고 뽑아요"),
    dict(file="220-crank.stl", label="핀 크랭크(굵은 굴대가 선 판)", count=1, make=crank_make, pose="넓은 판을 바닥에 놓고 굴대가 위로 서게 뽑아요"),
    dict(file="220-pin.stl", label="핀(가운데에 테가 있는 짧은 기둥)", count=1, make=pin_make, pose="한쪽 옆의 납작한 면을 바닥에 놓고 눕혀서 뽑아요. 작으니 테두리(바닥에 넓게 붙이는 얇은 판)를 켜요"),
    dict(file="220-arm.stl", label="손잡이 팔(굵은 손잡이가 선 판)", count=1, make=arm_make, pose="넓은 판을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_LEG, count=len(H_LEG), use="앞틀 꼬치(앞틀의 발과 받침판을 지나 뒤판에)", at=list(H_LEG)),
    dict(len=SK_X, count=1, use="가로 꼬치(손잡이 팔의 통과 굴대를 가로질러)", at=["굴대"]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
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
SWAY_TXT, LASH_TXT = 6, 5                         # 글에 적은 각(도): 홈 크랭크가 흔들리는 각, 손잡이가 헛도는 각. 잰 값을 올림한 것과 맞는지 검사

GUIDE = dict(
    principle="크랭크는 축에 붙어서 도는 팔이에요. 여기에는 나란하지만 한 줄에 있지 않은 축이 둘 있어요. 앞쪽 축에는 핀(짧은 기둥)이 달린 핀 크랭크가, 뒤쪽 축에는 긴 홈이 뚫린 홈 크랭크가 붙어 있어요. "
              "손잡이로 핀 크랭크를 돌리면 핀이 홈 속에서 미끄러지며 홈 크랭크를 밀어서 둘이 함께 한 바퀴씩 돌아요. 그런데 핀에서 뒤쪽 축까지의 거리가 계속 바뀌어요. "
              "핀이 뒤쪽 축에 가까우면 조금만 움직여도 홈 크랭크가 많이 돌고, 멀면 조금만 돌아요. 그래서 손잡이를 고르게 돌려도 홈 크랭크는 3배까지 빨라졌다가 0.6배까지 느려져요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 기둥이 앞을 보고 굵은 눈금이 오른쪽으로 가게 해요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. 뒤판 뒤로 2 mm 나오게 밀어요. 앞으로 {SK_AN + SK_BACK - Z_BASE:.0f} mm쯤 나와요.",
        "홈 크랭크를 받침판 기둥에 끼워요. 둥근 구멍 둘레가 비스듬히 깎인 면이 뒤로 가게 해요. 손을 놓으면 긴 홈이 저절로 아래로 늘어져요. 뻑뻑하면 구멍 안을 사포로 다듬어요.",
        "핀 크랭크의 넓은 판에 있는 구멍에 핀의 긴 쪽을 뒤에서 넣어요. 굴대(가운데에서 도는 굵은 기둥)가 나온 쪽이 앞이에요. 핀의 납작한 옆이 굴대 쪽을 보게 하고, 테가 판 속으로 들어갈 때까지 눌러요. "
        "뒤로 튀어나온 핀 끝을 홈 크랭크의 홈에 넣어요. 핀이 굴대보다 오른쪽 아래로 가요. 그대로 손으로 잡고 있어요.",
        f"앞틀의 큰 구멍을 굴대에 끼우고, 발 네 개를 받침판에 대요. {SK_LEG} mm 꼬치 {len(H_LEG)}개를 발의 구멍을 지나 {'·'.join(H_LEG)} 구멍에 꽂아요. 남은 꼬치로 눌러서 뒤판 뒤로 2 mm 나오게 해요. 이제 핀 크랭크를 놓아도 돼요.",
        f"앞으로 나온 팔각 굴대에 손잡이 팔을 끼워요. 손잡이가 핀과 반대쪽에 오게 해요. 가운데 통의 옆 구멍에 {SK_X} mm 꼬치 1개를 넣고, 남은 꼬치로 눌러 끝까지 밀어요. "
        f"이제 통 앞면의 작은 구멍에 {SK_K} mm 꼬치 1개를 꽂아요. 이 꼬치가 빗장이 되어 가로 꼬치가 도로 못 나와요. 그래서 손잡이 팔도 안 빠져요.",
        f"손잡이를 쥐고 천천히 돌려요. 앞틀의 창으로 핀이 홈 속을 오가는 것을 봐요. 손잡이가 왼쪽을 지날 때 홈 크랭크가 가장 빠르고, 오른쪽을 지날 때 가장 느려요. 손잡이를 30도씩 돌리면 홈 크랭크 끝이 눈금을 하나씩 지나요. "
        f"홈이 핀보다 넓어서 돌리는 쪽을 바꾸면 손잡이가 {LASH_TXT}도까지 헛돌아요. 손잡이를 붙잡고 있어도 홈 크랭크는 이쪽저쪽으로 {SWAY_TXT}도까지 흔들려요.",
    ],
    ask=["눈금 12개는 왜 간격이 고르지 않을까요? 어느 쪽 눈금이 가장 넓게 벌어져 있나요?",
         "두 축 사이를 더 멀게 하면 가장 빠를 때와 가장 느릴 때의 차이는 어떻게 될까요? 두 축을 한 줄에 놓으면요?"],
    simplify=[
        "두 축 사이, 핀까지의 거리, 빨라지고 느려지는 정도는 모델(책의 기계를 본뜬 3D 설계)과 같아요.",
        f"모델은 두 축의 높이가 같아요. 여기서는 앞쪽 축이 {RISE:g} mm 높아요. 손잡이가 길어서 바닥판과 손가락 사이에 자리를 두려고요. 전체가 {-TURN:.0f}도쯤 기울었을 뿐이고 움직임은 그대로예요.",
        "모델은 앞쪽 축을 기둥 하나와 팔로 받쳐요. 여기서는 받침판에 선 둥근 앞틀이 받쳐요. 도는 팔 사이에 손가락이 못 들어가게 덮개도 되어 줘요. 핀과 홈이 보이도록 좁은 창을 많이 냈어요. "
        "창이 아주 좁아서 손가락은 안 들어가요. 핀 크랭크 판이 홈을 가리는 때도 있어서 홈은 군데군데 보여요.",
        f"핀은 지름 {2 * M_PIN * SC:.1f} mm에서 {2 * PR:.1f} mm로 굵게 했어요. 부러지지 않게 하려고요. 홈은 핀보다 {2 * GAP_S:.1f} mm 넓어요. 조금 굵거나 가늘게 뽑혀도 돌아가게 하려고요. 그래서 모델에는 없는 헛도는 양이 생겨요.",
        "핀은 핀 크랭크와 따로 뽑아 뒤에서 끼워요. 눕혀서 뽑으면 층이 핀을 따라가서 훨씬 질겨요.",
        f"책의 그림에는 손잡이가 없어요. 여기서는 앞쪽 축 끝에 손잡이 팔을 달았어요. 홈 크랭크가 3배로 빨라질 때는 손에 힘이 많이 걸려요. 그래서 손잡이를 축에서 {RH:g} mm나 떨어뜨렸어요.",
        "눈금 12개는 모델과 같은 각에 있어요. 오른쪽과 아래쪽 눈금 하나씩은 받침판에, 나머지 열은 앞틀 앞면에 새겼어요.",
        "책에는 어느 쪽 축을 돌려도 다른 쪽이 돈다고 되어 있어요. 여기서도 홈 크랭크 끝을 밀면 핀 크랭크가 돌아요. 다만 핀이 뒤쪽 축 가까이 비스듬한 자리에 있을 때는, 홈이 핀을 옆으로 비스듬히 밀어서 힘이 많이 들어요. "
        "뽑은 면이 아주 거칠면 거기서 멈출 수도 있어요. 두 축 사이와 핀까지의 거리 때문에 생기는 일이라, 거리를 책과 같게 두면 없앨 수 없어요. 멈추면 억지로 밀지 말고 손잡이로 돌려요.",
    ],
    note="여섯 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽은 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율)은 15퍼센트로 뽑아요. 벽이 힘을 받으니 벽을 줄이지 않아요. 받침판 기둥과 굴대 속의 구멍은 일부러 낸 거예요. 구멍 둘레에도 벽이 생겨서 더 튼튼해져요. "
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
JOBS = (("pinch_n", "pinch_t", "pinch_f0"), ("pinch_f1", "pinch_f2", "pinch_f3", "pinch_f4"), ("pinch_f5", "pinch_g0", "pinch_g1"), ("pinch_g2", "pinch_g3", "pinch_g4", "pinch_g5"),
        ("reach_0",), ("reach_1",), ("reach_2",), ("stress_rows",), ("fat_rows", "run_0", "run_1"), ("tilt_hits", "finger_scan", "hold_parts", "seen"), ("nominal_overlaps", "assembly_path", "anchor_pull", "walls"))
AT_ONCE = 7                                       # 한꺼번에 도는 파이썬 수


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
    holes = H_LEG + H_ANCH
    x0, y0, x1, y1 = base_plan().bounds
    add("자리: 꼬치가 뒤판 구멍에, 바닥판 위, 뒤판의 좌우 안, 도는 부품은 늘 받침판 앞", all(K.name_of(*K.hole(h)) == h for h in holes) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y0 >= K.BASE_TOP + 2
        and circ(R_TIP, O2).difference(base_plan()).area < 1e-6 and frame_outline().difference(base_plan().buffer(0.05)).area < 1e-6 and O1[1] - RH - FING_D / 2 - K.BASE_TOP >= FING_NEED,
        f"홈 크랭크 축 ({O2[0]:.1f}, {O2[1]:.1f}), 핀 크랭크 축 ({O1[0]:.1f}, {O1[1]:.1f}) mm, 두 축 사이 {math.dist(O1, O2):.2f}. 앞틀 꼬치 {'·'.join(H_LEG)}, 받침판 꼬치 {'·'.join(H_ANCH)}. 배율은 3D 모델과 같음. "
        f"받침판 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(위쪽은 뒤판보다 {y1 - K.BOARD_Y[1]:.0f} mm 높이 나옴. 꼬치 여섯은 모두 뒤판 안이라 붙는 힘은 그대로이고, 뒤판 위에는 걸리는 것이 없음). 손잡이가 맨 아래일 때 손가락과 바닥판 사이 {O1[1] - RH - FING_D / 2 - K.BASE_TOP:.1f} mm")
    f_ = np.arange(0.0, 360.0, 0.25)
    k_, tk = ratio(f_), [float(slot_ang(30.0 * i)) for i in range(12)]
    num = np.gradient(slot_ang(np.arange(0.0, 360.01, 0.25)), 0.25)[1:-1]
    runs = [run_0(), run_1()]
    v, w = max((r[0], r[1]) for r in runs)
    bite, n = min(r[2] for r in runs), sum(r[3] for r in runs)
    cut = [tick(k).intersection(frame_outline()).area / tick(k).area for k in range(12)]
    add("원본과 같은 움직임: 손잡이 한 바퀴에 홈 크랭크도 한 바퀴, 빠르기 0.60~3.00배, 눈금 12개의 각(실제 입체를 돌려 봄)",
        abs(k_.min() - 0.6) < 5e-3 and abs(k_.max() - 3.0) < 5e-3 and np.abs(num - k_[1:]).max() < 0.02 and max(abs(a - b) for a, b in zip(tk, SHEET_TICK)) < 0.01 and v <= TOL_V and bite > TOL_V
        and all((c < 1e-6) if k in TICK_B else (c > 0.999) for k, c in enumerate(cut)) and all(tick(k).difference(base_plan()).area < 1e-6 for k in TICK_B),
        f"빠르기 {k_.min():.3f}~{k_.max():.3f}배(설계표 0.60~3.00), 핀에서 홈 크랭크 축까지 {rho(f_).min():.1f}~{rho(f_).max():.1f} mm. 눈금의 각 {', '.join(f'{a:.1f}' for a in tk)}(설계표와 차이 0.01도 아래. 둘은 받침판에, 열은 앞틀에). "
        f"핀 가운데가 늘 홈의 가운데 줄에 있어 핀을 굵게 해도 이 값은 안 바뀜. 전체를 {-TURN:.1f}도 기울인 것도 두 축과 눈금이 함께 기울어 그대로. "
        f"3도마다 한 바퀴를 두 쪽으로 돌린 {n}자세에서 홈 크랭크와 다른 부품의 겹침 최대 {v:.4f} 세제곱 mm {w if v > 1e-6 else ''}, 홈 크랭크를 벽 너머로 0.6도 더 돌리면 늘 {bite:.2f} 세제곱 mm 넘게 파고듦(핀이 정말 밀고 있음)")
    pm, p0, sm, sa = seen()
    add("보이는 몫: 앞에서 핀과 홈이 한 바퀴 평균 50퍼센트 이상 앞틀과 손잡이 팔에 안 가림", pm >= 0.5 and sm >= 0.5,
        f"5도마다 72자세. 핀은 평균 {100 * pm:.0f}퍼센트, 가장 가릴 때도 {100 * p0:.0f}퍼센트가 창으로 보임. 홈은 앞틀과 손잡이 팔이 없을 때 보일 넓이의 {100 * sm:.0f}퍼센트가 보임. "
        f"홈 전체 넓이에 견주면 {100 * sa:.0f}퍼센트(핀 크랭크 판이 앞에서 도는 것까지 가린 값. 핀 크랭크 판은 핀 힘의 응력이 한계에 가까워 창을 안 뚫음). 창의 폭 {SLOT_W:g} mm, 창 {len(windows())}개")
    rc = [globals()[f"reach_{i}"]() for i in range(3)]
    near = {k: min(r[1][k] for r in rc) for k in rc[0][1]}
    add("창과 틈으로 가는 손가락 끝(지름 7.5 공)이 앞틀 속 부품에 안 닿음(실제 입체에 공을 굴려 넣어 봄)", min(near.values()) > 0.3 and SLOT_W < REACH_D and RIM0 - Z_BASE < REACH_D,
        f"{sum(r[0] for r in rc)}자세(30도마다). 공이 가장 가까이 간 거리: " + ", ".join(f"{k} {q:.1f} mm" for k, q in near.items()) + f". 앞틀 둘레 벽과 받침판 사이 틈은 {RIM0 - Z_BASE:.1f} mm. 홈 크랭크는 오른쪽 열린 자리에서 끝이 드러나는 {sum(r[2] for r in rc)}자세에서만 닿고, 그 자리의 끼임은 아래 끼임 셈에 있음")
    arm0 = float(contacts(0.0, 0.0, 1.0)["da"].min())
    add("죽은 점 없음: 두 크랭크가 한 줄이 되는 자리에서도 핀이 홈의 벽을 옆으로 밂", arm0 > 0.6 * R1 and rho(f_).min() > PR + POST_R,
        f"핀이 도는 원(반지름 {R1:g})이 홈 크랭크 축을 품음(두 축 사이 {D:g}). 핀이 벽을 미는 팔 길이는 한 줄이 되는 0도와 180도에서 {R1:.1f} mm 그대로이고, 가장 짧은 자리에서도 {arm0:.1f} mm(굴대의 틈까지 다 쓸 때). 그래서 손으로 넘겨 주거나 돌던 힘에 맡길 자리가 없음")
    ft = fat_rows()
    add(f"통통하게도 홀쭉하게도 뽑혀도 돎(모든 윤곽이 한쪽으로 0.3 mm 통통·홀쭉, 두 축 사이 0.3 mm 멀고 가까움, 0.2 mm 씩 겹침): 핀이 홈 속에 늘 들어가고 잠기는 마찰 {LOCK_NEED:g} 이상",
        all(q["side"] > 0 and q["end"] > 0 and q["room"] > 0 and q["lock"] >= LOCK_NEED and q["hand"] >= LOCK_NEED and q["hit"] <= TOL_V for q in ft) and hit(link_local(0.0, 0.09), _cyl(POST_R + 0.09, LK0, LK1)) <= TOL_V,
        "; ".join(f"윤곽 {e:+g}, 축 사이 {d:+g}: 핀 옆 틈 {q['side']:.1f}, 홈 끝 틈 {q['end']:.1f}, 둘레와 발의 틈 {q['room']:.1f} mm, 잠기는 마찰 {q['lock']:.2f}, 겹침 {q['hit']:.4f}" for (e, d), q in zip(FAT, ft))
        + f". 두 굴대의 틈을 여덟 쪽으로 다 쓴 채(홀쭉하면 굴대와 구멍이 함께 헐거워져 한쪽 틈 {CLR:g} 이 {CLR + 0.6:g} mm 까지 커진 것으로), 입체는 5도마다 두 벽에 댄 채. 통통해서 굴대 구멍의 틈이 줄어드는 것은 도움으로 치지 않음. "
        f"굴대 구멍은 양쪽이 0.09 mm 씩 통통해도 들어가고, 그보다 통통하면 사포로 다듬으라고 학생 글에 적음")
    v1, w1, n1 = nominal_overlaps()
    add("겹침 0: 서 있는 것끼리, 움직이는 것끼리, 움직이는 것과 서 있는 것", v1 <= TOL_V, f"{n1}자세(15도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1 if v1 > 1e-6 else ''}")
    th = tilt_hits()
    add("놀음: 틈만큼 가장 나쁘게 기울고 비켜도 넓은 면끼리 말고는 안 닿음(입체를 여덟 방향으로 기울여 봄, 12자세)", max(th) <= TOL_V and SEAT < BORE_TILT,
        f"손잡이 쪽 덩어리가 기우는 각 {SEAT / DEG:.2f}도(앞뒤 틈이 먼저 닫힘. 구멍이 굴대에 걸리는 각은 {BORE_TILT / DEG:.2f}도). 겹침: 핀 크랭크~받침판·앞틀 {th[0]:.4f}, 핀 크랭크·핀~홈 크랭크 {th[1]:.4f}, 핀~받침판 {th[2]:.4f} 세제곱 mm. "
        f"홈 크랭크 끝을 앞으로 당기면 핀의 테에 걸릴 때까지 {LIFT / DEG:.1f}도까지 들릴 수 있음. 앞틀 벽 뒤끝과 홈 크랭크 앞 모서리를 비스듬히 깎아 다시 벽 밑으로 들어가게 함")
    sw, sw0, lash = looseness()
    add("흔들리고 헛도는 양을 재고 학생 글에 적음", math.ceil(sw) == SWAY_TXT and math.ceil(lash) == LASH_TXT and f"{LASH_TXT}도까지 헛돌" in T[6] and f"{SWAY_TXT}도까지 흔들" in T[6],
        f"핀 옆 틈 {GAP_S:g} mm 와 두 굴대의 틈(한쪽 {CLR:g} mm)까지 다 쓸 때 손잡이를 붙잡으면 홈 크랭크가 한쪽으로 {sw0:.1f}~{sw:.1f}도, 홈 크랭크를 붙잡으면 손잡이가 {lash:.1f}도까지 헛돎")
    fr, hp = hold_parts()
    add("안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 움직여 봄)", hp and fr <= TOL_V and min(hp.values()) > 0.3, f"노는 만큼만 갔을 때 겹침 {fr:.4f}. 더 가면 걸림(겹치는 부피의 최솟값, 세제곱 mm): " + ", ".join(f"{k} {q:.1f}" for k, q in hp.items())
        + f". 앞틀은 꼬치 {len(H_LEG)}개가 잡음. 빗장 꼬치를 앞으로 미는 부품은 없음(가로 꼬치는 옆으로만 밂)")
    lk, la, lh, back = locks()[:4]
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상, 손잡이 끝만 비스듬히 밀어도", min(lk, *lh.values()) >= LOCK_NEED,
        f"핀이 홈의 두 벽을 미는 {len(contacts(0.0, 0.0, 1.0)['f'])}자리(1도마다, 두 쪽, 두 굴대의 틈을 다 쓴 채와 안 쓴 채, 미끄러지는 두 쪽). 홈 크랭크가 안 돌기 시작하는 값 {lk:.3f}({la:.0f}도). 손잡이를 미는 쪽마다 핀 크랭크가 굴대에서 잠기는 값: " + ", ".join(f"{k} {q:.2f}" for k, q in lh.items()))
    cap = 1.0 / math.tan(math.asin(D / R1))
    add("거꾸로 홈 크랭크 끝을 밀어도 보통 마찰(0.5 까지)에서는 핀 크랭크가 돎. 잠기는 마찰은 0.77 에 못 미침(학생 글에 적음)", back >= 0.5 and "어느 쪽 축을 돌려도" in GUIDE["simplify"][-1] and "멈출 수도" in GUIDE["simplify"][-1],
        f"{back:.2f} 에서 잠김({locks()[4]:.0f}도 둘레). 까닭: 핀이 이 자리에 있을 때 홈 벽이 핀을 미는 쪽과 핀이 도는 쪽 사이가 {math.degrees(math.asin(D / R1)):.1f}도까지 벌어짐. 두 축 사이와 핀까지의 거리의 비 {D / R1:.3f} 만으로 정해지는 각이라 원본 비율을 지키면 못 줄이고, "
        f"굴대에 마찰이 하나도 없어도 {cap:.2f} 이 끝임. 굴대의 마찰까지 넣으면 굴대가 반지름 {JR:g} mm 라 {back:.2f}. 0.77 을 넘기려면 굴대를 절반쯤으로 가늘게 해야 하는데 그러면 손잡이를 50 뉴턴으로 비틀 때 부러짐(굴대 비틀림은 아래 응력 검사). 굴대를 두고 전체만 키우면 뒤판보다 커짐. "
        "핀에 굴림 통을 씌워도 안 구르고 미끄러질 때는 같은 값. 전의 설계는 0.53. 손잡이로 돌리는 쪽은 위의 검사대로 0.77 을 넘음")
    lim = HAND / 1.5
    sl = {mu: effort(0.0, mu)[0] for mu in (0.2, 0.3, 0.5)}
    ld = {mu: effort(0.0, mu, 1.0)[0] for mu in (0.2, 0.3, 0.5)}
    l15 = {w_: effort(0.0, 0.5, 1.0, w_)[0] for w_ in PUSH_WAYS if w_ != "곧게"}
    add(f"홈 크랭크 맨 끝에 1 뉴턴 짐이 걸려도 손 10 뉴턴의 1.5배 여유(마찰 0.5 에서 {lim:.2f} 뉴턴 아래), 15도 비스듬히 밀면 10 뉴턴 아래", max(ld.values()) <= lim and max(l15.values()) <= HAND,
        "짐은 도는 쪽을 거스르는 힘. 부품 무게와 모든 접촉의 마찰(두 굴대가 받는 힘은 방향까지 평형식으로)을 넣은 한 바퀴의 최댓값: " + ", ".join(f"마찰 {mu:g} 에서 {q:.2f}" for mu, q in ld.items()) + " 뉴턴. 마찰 0.5 에서 비스듬히 밀면 " + ", ".join(f"{k} {q:.2f}" for k, q in l15.items())
        + " 뉴턴. 짐이 없으면 " + ", ".join(f"마찰 {mu:g} 에서 {q:.2f}" for mu, q in sl.items()) + " 뉴턴")
    ff = {(r, mu): effort(r, mu)[0] for r in (1.0, 2.0) for mu in (0.2, 0.3, 0.5)}
    add("1초에 두 바퀴로 돌려도 손 10 뉴턴 안에서 돌아감(부품 무게와 빨라짐까지)", max(ff.values()) <= HAND, ", ".join(f"1초 {r:g}바퀴·마찰 {mu:g} 에서 {q:.2f}" for (r, mu), q in ff.items()) + f" 뉴턴. 무게 핀 크랭크와 손잡이 팔 {inertia()['핀 크랭크와 손잡이 팔'][0]:.0f}, 홈 크랭크 {inertia()['홈 크랭크'][0]:.0f} 그램(속이 꽉 찬 것으로 셈). 무게에 맡겨 움직이는 부품은 없음")
    pf, sr = pin_forces(), stress_rows()
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5 와 거꾸로 막 잠기는 마찰): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f} 메가파스칼 아래. 속 채움은 안 치고 벽 4겹과 위아래 껍데기만 셈(기둥과 굴대는 속 구멍 둘레 벽까지)", all(a <= b for _, a, b in sr),
        "핀이 받는 힘 최대: " + ", ".join(f"{k} {q[0]:.0f} 뉴턴(마찰 {q[1]:.2f}, {q[2]:.0f}도)" for k, q in pf.items()) + f". 이보다 더 거칠어 마찰이 {locks()[3] + 0.01:.2f} 를 넘으면서 거꾸로 세게 미는 경우는 안 넣음(학생 글에 억지로 밀지 말라고 적음). " + "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in sr))
    ap_ = anchor_pull()
    add(f"꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, "앞틀(꼬치 넷, 발만 닿음)과 받침판(꼬치 여섯) 가운데 큰 쪽: " + ", ".join(f"{k} {q:.1f}" for k, q in ap_.items()) + f" 뉴턴. 손 10 뉴턴은 비스듬한 쪽까지 26방향, 손잡이 높이 {Z_HAND:.1f} mm")
    fd, fw, own = finger_scan()
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RH >= 18 and KNOB_TOP <= TIP and fd >= FING_NEED and own > 0,
        f"축에서 {RH:g}, 지름 {2 * KNOB_R:g}(팔과 한 몸), 끝 {KNOB_TOP:g}, 한 바퀴(5도마다) 가장 가까운 것 {fw} {fd:.1f} mm. 손잡이가 선 팔의 판은 손잡이와 한 몸으로 함께 돌아 손가락과의 거리가 안 변하므로 따로 잼({own:.1f} mm. n178 과 같은 규칙). 가운데 통은 잼. "
        f"팔의 판과 앞틀 사이, 팔의 가장자리와 앞틀 가장자리 사이는 아래 끼임 셈에 들어 있음(팔 끝 {RH + KLOBE:.1f} 이 늘 앞틀의 둥근 판 {R_CUP:.1f} mm 안쪽이라 엇갈리는 가장자리가 없음)")
    top = lambda r: max((q["F"] for q in r.values()), default=0.0)                      # noqa: E731
    say = lambda r: "; ".join(f"{a}~{b} {q['F']:.1f}(손잡이 {q['f']:.1f}도, 벌어진 각 {q['ang']:.0f}도)" for (a, b), q in sorted(r.items(), key=lambda t: -t[1]["F"]))      # noqa: E731
    P = {k: globals()[f"pinch_{k}"]() for k in NIPS}
    fats = lambda c: ", ".join(f"윤곽 {e:+g}·축 사이 {d:+g} 에서 {top(P[f'{c}{i}']):.1f}" for i, (e, d) in enumerate(FAT[1:]))      # noqa: E731
    pn, pt = P["n"], P["t"]
    add(f"손가락 끼임(공통 셈법): 손 10 뉴턴으로 돌릴 때 지름 16 손가락을 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 통통·홀쭉·두 축 사이 오차 여섯 가지에서도", max(top(P[k]) for k in ["n"] + [f"f{i}" for i in range(6)]) < PINCH_LIM,
        "윤곽의 1 mm 마다(닫히는 경계와 가장 센 자리는 0.1 mm 마다 다시), 0.5도마다, 두 방향. 예외 없음: 두 면이 90도 넘게 벌어져 밀려나는 자리도, 다른 부품이 먼저 덮은 자리도 빼지 않음(뺀 자리 0곳). 닫히는 짝: " + say(pn) + ". " + fats("f"))
    add(f"가는 손가락(지름 10 을 7.5 까지)도 {PINCH_LIM:.1f} 뉴턴 아래, 같은 오차에서도", max(top(P[k]) for k in ["t"] + [f"g{i}" for i in range(6)]) < PINCH_LIM, "닫히는 짝: " + say(pt) + ". " + fats("g"))
    ap = assembly_path()
    w = max(q for _, q in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90) + ". 나머지 부품은 이보다 얇은 자리가 없음")
    ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and len([k for k in all_solids(0.0) if "꼬치" in k]) == sum(q["count"] for q in SKEWERS) and not any(RINGS.values()) and SK_BACK + SK_LEG <= FR1 - 1.0 and SK_X <= 2 * HUB_R
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 꼬치 수가 표와 같음, 고리 없음", ok, f"{CUT_TXT}. 앞틀 꼬치 앞 끝은 앞면보다 {FR1 - SK_BACK - SK_LEG:.1f} mm 안쪽, 받침판 꼬치는 받침판 앞으로 {SK_BACK + SK_AN - Z_BASE:.0f} mm 나오고 홈 크랭크 끝에서 {min(math.dist(K.hole(h), O2) for h in H_ANCH) - K.SKEWER_D / 2 - R_TIP:.1f} mm 떨어짐. 빗장 꼬치는 통 앞으로 2 mm 나와 손톱으로 뺄 수 있음")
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
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut_ == used == want and 5 <= len(T) <= 9 and all(h in T[1] for h in H_ANCH) and all(h in T[4] for h in H_LEG)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut_} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "앞틀": ("#dbe3ec", "#64748b"), "홈 크랭크": ("#93c5fd", "#1e40af"), "핀 크랭크": ("#fbbf24", "#92400e"), "핀": ("#ef4444", "#7f1d1d"), "손잡이 팔": ("#86efac", "#166534")}


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def fronts(f):
    """{이름: 앞에서 본 모양} 움직이는 부품"""
    a = f + TURN
    b = (a + 180.0) * DEG
    q = lambda s, r: (O1[0] - s * math.sin(b), O1[1] + s * math.cos(b))                    # noqa: E731
    return {"홈 크랭크": put(link_plan(), float(slot_ang(f)) + TURN, O2), "핀 크랭크": put(crank_plan(), a, O1), "핀": put(pin_plan(), a, O1),
            "손잡이 팔": put(arm_plan(), a + 180.0, O1), "통": circ(HUB_R - 0.2, O1), "손잡이": put(circ(KNOB_R, (RH, 0.0)), a + 180.0, O1),
            "가로 꼬치": LineString([q(-SK_X / 2, 0), q(SK_X / 2, 0)]).buffer(K.SKEWER_D / 2, cap_style="flat"), "빗장 꼬치": circ(K.SKEWER_D / 2, q(KEY_Y, 0))}


def octagon(a):
    return put(octo(OCTW), a + TURN, O1)


def _front(f, a, frame=0.8, arm=0.6):
    f.path(base_plan(), *COL["받침판"], 1.0)
    d = fronts(a)
    f.path(d["홈 크랭크"], *COL["홈 크랭크"], 1.1)
    f.path(circ(POST_R, O2), *COL["받침판"], 0.9)
    f.path(d["핀 크랭크"], *COL["핀 크랭크"], 1.1)
    f.path(d["핀"], *COL["핀"], 1.0)
    f.path(frame_plan(), *COL["앞틀"], 0.8, frame)
    for k in range(12):
        f.path(tick(k), "#7c2d12" if k in TICK_B else "#334155", "none", 0)
    f.path(d["손잡이 팔"], *COL["손잡이 팔"], 1.1, arm)
    for k in ("통", "손잡이"):
        f.path(d[k], "#4ade80", COL["손잡이 팔"][1], 1.1)
    f.path(octagon(a), *COL["핀 크랭크"], 0.9)
    f.path(circ(BORE, O1), "#fff8ec", COL["핀 크랭크"][1], 0.9)
    f.path(d["빗장 꼬치"], *SKC, 0.9)


def draw_assembly():
    f = K.Fig(1240, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 앞틀의 좁은 창으로 핀과 홈이 보여요. 손잡이 팔은 뒤가 비쳐 보이게 그렸어요. 파란 이름 = 꼬치 구멍. 짧은 줄 12개 = 손잡이를 30도씩 돌릴 때 홈 크랭크 끝이 오는 자리", "s", "start", px=True)
    f.at(440, 620, 2.85)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    a = 65.0
    _front(f, a)
    for h in H_LEG:
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    th, pin = (float(slot_ang(a)) + TURN) * DEG, world(a + TURN, R1, O1)
    for (px_, py_), tx, ty, s_ in ((knob_xy(a), -126, 24, "손잡이"), (world(a + 180 + TURN, 42, O1), -126, 44, "손잡이 팔"), ((-78, 130), -126, 150, "앞틀"), ((pin[0] - 1, pin[1]), 98, 150, "핀"), (world(a + TURN + 8, 25, O1), 98, 128, "핀 크랭크"),
                                   ((O2[0] + 62 * math.cos(th), O2[1] + 62 * math.sin(th)), 98, 170, "홈 크랭크"), ((86, 60), 98, 50, "받침판"), (world(TURN + 180, 12, O1), -126, 100, "가운데 통")):
        f.label(px_, py_, tx, ty, s_, "start" if tx > 0 else "end")
    f.arc_arrow(O1[0], O1[1], 56, 150, 200)
    f.text(930, 76, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(945, 620, 2.85)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(-90.0)
    for k in ("받침판", "앞틀 꼬치 2", "앞틀 꼬치 4", "받침판 꼬치 1", "받침판 꼬치 2", "홈 크랭크", "핀", "핀 크랭크", "앞틀", "손잡이 팔", "가로 꼬치", "빗장 꼬치"):
        f.path(side_proj(d[k]), *COL.get(k, SKC), 0.9, 0.4 if k == "앞틀" else 0.85)
    for px_, py_, tx, ty, s_ in ((56, O1[1] + RH, 66, O1[1] + RH - 12, "손잡이"), (7, 62, 48, 35, "홈 크랭크"), (15, O1[1] - 30, 48, 68, "핀 크랭크"), (9, O1[1] - R1, 48, 57, "핀"), (2, 26, 48, 24, "받침판"), (28, 50, 48, 46, "앞틀"), (45, O1[1] - 15, 60, 82, "손잡이 팔")):
        f.label(px_, py_, tx, ty, s_, "start")
    speed_graph(f, 110, 706, 640, 150, [(float(x), float(ratio(x))) for x in np.arange(0.0, 360.1, 1.0)])
    K.notes(f, 932, ["● 손잡이를 고르게 돌려도 홈 크랭크는 핀이 오른쪽을 지날 때(0도, 뒤쪽 축에 가까움) 3배로 빨라지고, 왼쪽을 지날 때(180도) 0.6배로 느려져요. 한 바퀴는 똑같이 돌아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def speed_graph(f, x0, y0, w, h, pts):
    """손잡이 각과 홈 크랭크 빠르기의 꺾은선(GLM 이 짠 것)"""
    X, Y = (lambda deg: x0 + deg / 360.0 * w), (lambda r: y0 + h * (1.0 - r / 3.2))
    for d in range(0, 361, 30):
        f.raw(f'<line x1="{X(d):.1f}" y1="{y0}" x2="{X(d):.1f}" y2="{y0 + h}" stroke="#cbd5e1"/>')
        if d % 60 == 0:
            f.text(X(d), y0 + h + 14, str(d), "s", "middle", px=True)
    for r in (0, 1, 2, 3):
        f.raw(f'<line x1="{x0}" y1="{Y(r):.1f}" x2="{x0 + w}" y2="{Y(r):.1f}" stroke="{"#64748b" if r == 1 else "#cbd5e1"}"' + (' stroke-dasharray="5,4"' if r == 1 else "") + "/>")
        f.text(x0 - 6, Y(r) + 4, str(r), "s", "end", px=True)
    f.raw('<polyline points="' + " ".join(f"{X(d):.1f},{Y(r):.1f}" for d, r in sorted(pts)) + '" fill="none" stroke="#1e40af" stroke-width="2.4"/>')
    f.text(x0 + w / 2, y0 + h + 32, "손잡이가 돈 각(도). 0 = 핀이 뒤쪽 축에 가장 가까움", "s", "middle", px=True)
    f.text(x0 - 30, y0 - 10, "홈 크랭크의 빠르기(손잡이의 몇 배)", "s", "start", px=True)


def draw_parts():
    g = K.Fig(1240, 1010)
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

    one(base_make(), 225, 240, "받침판", (f"두께 {Z_BASE:g}, 기둥 지름 {2 * POST_R:g}, 전체 높이 {LK1 - 0.1:g}, 속 구멍 지름 {2 * POST_B:.1f}", "굵은 눈금이 오른쪽. 꼬치 구멍 여섯"))
    one(frame_make(), 225, 680, "앞틀(앞면이 바닥)", (f"창의 폭 {SLOT_W:g}, 가운데 구멍 지름 {2 * (JR + CLR):.1f}", f"판 두께 {FR1 - FR0:g}, 전체 높이 {FR1 - Z_BASE:.1f}"))
    one(link_make(), 640, 180, "홈 크랭크", (f"홈 폭 {2 * HW:.1f}, 두께 {LK1 - LK0:g}, 구멍 지름 {2 * (POST_R + CLR):.1f}", f"축에서 끝까지 {R_TIP:.1f}"), 2.4)
    one(crank_make(), 1020, 180, "핀 크랭크", (f"축에서 핀까지 {R1:g}, 굴대 지름 {2 * JR:g}", f"앞쪽 팔각은 마주 보는 변 사이 {OCTW:g}, 전체 높이 {HUB - WB0:.1f}", f"굴대 속 구멍 지름 {2 * BORE:.1f}, 깊이 {HUB - BORE_Z:.1f}"), 2.4)
    one(arm_make(), 820, 460, "손잡이 팔", (f"축에서 손잡이까지 {RH:g}, 손잡이 지름 {2 * KNOB_R:g}", f"전체 높이 {KNOB_TOP - ARM0:.1f}"), 2.4)
    one(pin_make(), 620, 720, "핀(3배쯤 크게, 납작한 옆이 바닥)", (f"지름 {2 * PR:g}, 테 지름 {2 * FLG:g}, 길이 {WB1 - PIN0:.1f}",), 7.0)
    g.at(870, 745, 7.0)
    m = pin_local().translate((-R1, 0.0, -PIN0))
    g.path(affinity.translate(side_proj(m), -5.0, 0.0), *COL["핀"], 1.0)
    g.text(870, 660, "핀을 옆에서 본 모습(왼쪽이 뒤)", "t", "middle", px=True)
    K.notes(g, 960, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 안 써요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, base = GUIDE["steps"], [base_plan(), circ(POST_R, O2)] + [tick(k) for k in TICK_B]
    d = fronts(ASM)
    link, crank, pin = [d["홈 크랭크"], circ(POST_R, O2)], [d["핀 크랭크"], circ(JR, O1)], [d["핀"]]
    arm = [d["손잡이 팔"], d["통"], d["손잡이"]]
    fr = [frame_plan().difference(circ(JR + CLR, O1))]
    an, legs = list(H_ANCH), list(H_LEG)
    b = (ASM + TURN + 180.0) * DEG
    ox, oy = -math.sin(b), math.cos(b)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=an),
        dict(cap=T[2], new=link, old=base, sk_old=an),
        dict(cap=T[3], new=crank + pin, old=base + link, sk_old=an),
        dict(cap=T[4], new=fr, old=base + link + crank + pin, sk=legs, sk_old=an, stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_BASE, "old"), ("앞틀 발", FR1 - Z_BASE, "new")], stack_title="앞틀 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[5], new=arm + [d["가로 꼬치"], d["빗장 꼬치"]], old=base + fr, sk_old=an + legs, arrows=[(O1[0] + 52 * ox, O1[1] + 52 * oy, O1[0] + 23 * ox, O1[1] + 23 * oy)]),
        dict(cap=T[6], old=base + link + crank + pin + fr + arm, sk_old=an + legs, spin=[(O1[0], O1[1], 56, 170, 250)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=350,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(ASM)
    pr = lambda f_, m: dict(kind="print", file=f"220-{f_}.stl", solid=m)                   # noqa: E731
    sk = lambda L_, at, m: dict(kind="skewer", len=L_, at=at, solid=m)                     # noqa: E731
    return dict(turn=0, view=dict(az=-26, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_AN, h, st[f"받침판 꼬치 {i + 1}"]) for i, h in enumerate(H_ANCH)]),
        dict(text=T[2], add=[pr("link", mv["홈 크랭크"])]),
        dict(text=T[3], add=[pr("crank", mv["핀 크랭크"]), pr("pin", mv["핀"])]),
        dict(text=T[4], add=[pr("frame", st["앞틀"])] + [sk(SK_LEG, h, st[f"앞틀 꼬치 {i + 1}"]) for i, h in enumerate(H_LEG)]),
        dict(text=T[5], add=[pr("arm", mv["손잡이 팔"]), sk(SK_X, "굴대", mv["가로 꼬치"]), sk(SK_K, "손잡이 팔", mv["빗장 꼬치"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    data = pickle.dumps({k: globals()[k]() for k in sys.argv[2:]})
    sys.stdout.buffer.write(data)
    sys.stdout.flush()
