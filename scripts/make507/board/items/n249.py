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

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때(run_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 249
NAME = "관용 볼 앤드 소켓 이음"
MODEL = "m249"
DEG = math.pi / 180

# ═════════════════ 원본 값(src/mm507/kit/k249.ts). 여기서는 1 단위 = 40 mm. 뒤판만 책상에 눕혀 쓰므로 관이 위로 섬 ═════════════════
SC = 40.0
RB0, RBI0, RI0, RO0, OPEN0 = 0.6786 * SC, 0.6006 * SC, 0.6864 * SC, 0.7956 * SC, 0.546 * SC
UP0, DN0 = (0.2886 * SC, 0.1716 * SC), (0.3354 * SC, 0.1716 * SC)      # 위 관과 아래 관의 (바깥, 안) 반지름
LUP0, LDN0, BOLT0, EAR0, BETA0 = 1.4586 * SC, 1.52 * SC, 1.014 * SC, (1.287 * SC, 0.1716 * SC), 16.0
O = (0.0, 90.0)                                       # 관 축이 뒤판에서 서는 자리
ZC = 80.0                                             # 공 가운데의 높이

# ═════════════════ 치수(높이는 공 가운데가 0) ═════════════════
GAP = 0.66                                            # 공과 소켓 사이의 틈(반지름)
RB = 47.0                                             # 공 반지름(원본 비율보다 큼: 끝까지 꺾여도 관과 테 사이에 손가락이 눌리지 않게)
RS = RB + GAP
RN, BORE_U, BORE = 7.7, 5.0, DN0[1]                   # 목(위 관의 가는 곳)의 반지름과 구멍, 아래 관의 구멍
RP = 16.0                                             # 아래 관의 바깥 반지름
RT, NECK_Z, LUP = UP0[0], 58.5, 79.5                  # 위 관 굵은 곳의 반지름, 목이 굵어지기 시작하는 높이, 관 끝의 높이
CUT = 45.0                                            # 공 아래를 잘라 낸 위도(이보다 낮으면 받침 없이 못 뽑음)
RIN = 34.5                                            # 공 속 반지름
STOP, FOOT_W, FACE = 17.4, 2.0, 8.0                   # 멈추는 각, 공 아래 고리 발의 폭, 멈춤 면의 폭(안쪽으로)
UC = (math.sqrt(2.0) * math.cos(50.0 * DEG), math.sqrt(2.0) * math.sin(50.0 * DEG))      # 멈춤 면이 안쪽으로 올라가는 기울기(수평에서 50도)
RO = RS + 7.0                                         # 소켓의 바깥 반지름
LAT_L = 43.0                                          # 위 구멍의 테가 있는 위도
FL, FL_Z = 2.5, 4.5                                   # 위 반쪽의 아래 둘레에 두른 테: 바깥으로 나온 폭, 높이(창 아래의 가는 띠를 튼튼하게)
ROOT = 8.0                                            # 위 귀 뿌리 구석을 둥글게 메운 반지름
LIP_T = 35.5                                          # 테 윗면의 높이
TW, TW_A = (7.0, 6.5, 22.0), (-33.75, -11.25, 11.25, 33.75)      # 위 반쪽의 앞 창 넷: (절반 폭, 아래 높이, 지붕이 시작하는 높이), 정면에서 벌어진 각
LEDGE = 3.0                                           # 멈춤 턱 윗면의 폭
WIN, SILL = 71.0, 36.0                                # 앞 창: 한쪽으로 벌어진 각, 창턱의 위도
XB, EAR_R, EAR_T, EAR_B = 75.0, 14.9, 9.0, 10.0       # 볼트 자리, 귀 끝의 반지름, 위 귀와 아래 귀의 두께
MARK_N, MARK_D, MARK_LAT = 12, 0.8, (-34.0, 28.0, -10.0)      # 공 겉의 금(구르는 것이 눈에 보이게): 세로 금의 수, 깊이, 세로 금의 아래·위 위도와 둘레 금의 위도
RIB = 3.0                                             # 아래 귀를 받치는 살의 절반 두께
BOSS, BOSS_H, BOSS_G = 8.3, 3.0, 0.86                  # 두 반쪽을 맞추는 원뿔 턱: 끝 반지름, 높이, 옆 틈
HOLE_B = 6.5                                          # 위 귀의 볼트 구멍
PITCH, R_O, R_I, CREST = 4.0, 5.4, 3.70, 0.20         # 나사 피치, 산과 골의 반지름, 산 끝의 폭
FLANK, THR = 0.86, 0.65                               # 나사 옆면의 기울기, 틈
BF, BITE, HOLE_D = 3.4, 8.8, 11.5                     # 볼트 두께의 절반, 물리는 길이, 나사 구멍의 깊이
WING, WING_H = 10.5, 10.8                             # 볼트 날개의 절반 폭과 높이
Z_BASE, FOOT_R, FOOT_Z, FLOOR = 9.0, 20.0, 17.0, 2.4  # 받침 발의 두께(뒤판에서), 관 뿌리의 굵은 곳(반지름, 높이), 구슬 길의 바닥
GATE = 12.5                                           # 구슬이 나오는 문의 옆벽 높이
ARM_W = 30.0

H_B = tuple(K.name_of(O[0] + sx * x, O[1] + sy * y) for sx in (-1, 1) for sy in (-1, 1) for x, y in ((90.0, 50.0), (80.0, 60.0), (70.0, 70.0)))
Q_B = [(K.hole(h)[0] - O[0], K.hole(h)[1] - O[1]) for h in H_B]
SK_AN, SK_BACK = 15, -K.BOARD_T                       # 받침 꼬치: 눕혀 놓는 뒤판의 뒷면과 나란히
SKR = K.SKEWER_D / 2
TOUCH = 0.02

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
WALL, SKIN = 1.6, 1.2
TOL_V = 0.01
RHO, G_ACC, FILL = 1.24e-3, 9.81e-3, 0.15
MU = (0.2, 0.3, 0.5, 0.77)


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


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] - gap <= q[i + 3] and q[i] - gap <= p[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tidy(m):
    """아주 가까운 점을 합침(STL 로 저장할 때 작은 세모가 뭉개져 새지 않게). 어느 쪽을 바닥에 놓아도 안 새는 첫 값(n220 과 같음)"""
    q = m
    for tol in (0.003, 0.005, 0.002, 0.008, 0.01, 0.015, 0.02):
        q = m.as_original().simplify(tol)
        if all(_watertight(_flat(q.rotate((a, 0.0, 0.0)))) for a in (0.0, 180.0)):
            break
    return q


def screw_body(y0, y1, grow=0.0, n=72, da=7.5):
    """+z 축 오른나사(z = y0 ~ y1). 단면을 비틀어 밀어 만듦. grow 는 면에 곧은 쪽으로 키운 양"""
    h = float(y1 - y0)
    tw = 360.0 * h / PITCH
    a = np.linspace(0.0, 2 * math.pi, n, endpoint=False)
    u = (y0 - PITCH * a / (2 * math.pi) + PITCH / 2) % PITCH - PITCH / 2
    r = np.clip(R_O - FLANK * (np.abs(u) - CREST / 2) + grow * math.sqrt(1 + FLANK ** 2), R_I + grow, R_O + grow)
    s = mf.CrossSection([np.stack([r * np.cos(a), r * np.sin(a)], 1)], mf.FillRule.Positive)
    return mf.Manifold.extrude(s, h, max(2, int(tw / da)), tw).translate((0.0, 0.0, y0))


def spin(pts, n=180):
    """(반지름, 높이) 윤곽을 축 둘레로 돌린 입체"""
    p = orient(Polygon(pts))
    return mf.Manifold.revolve(mf.CrossSection([np.array(p.exterior.coords)[:-1]], mf.FillRule.Positive), n)


def arc(R, a, b, h=2.0):
    """위도 a 에서 b 도까지의 구면 점(h 도마다)"""
    return [(R * math.cos(t * DEG), R * math.sin(t * DEG)) for t in np.linspace(a, b, max(2, int(abs(b - a) / h) + 1))]


# ═════════════════ 윤곽(축에서 오른쪽 절반, 공 가운데가 원점). e: 살이 둘레로 통통한 양 ═════════════════
def fatten(pts, e):
    """(반지름, 높이) 윤곽을 축 양쪽으로 펼쳐 둘레로 e 만큼 부풀린(또는 줄인) 윤곽의 오른쪽 절반"""
    p = Polygon(pts)
    if e:
        p = unary_union([p, affinity.scale(p, -1.0, 1.0, origin=(0, 0))]).buffer(e, join_style="mitre", mitre_limit=3.0).intersection(box(0.0, -300.0, 300.0, 300.0))
        p = max(getattr(p, "geoms", [p]), key=lambda g: g.area)
    return list(orient(p).exterior.coords)[:-1]


def ball_prof(e=0.0):
    """공과 위 관. 속은 위로 갈수록 45도로 좁아져 관 구멍에 이어짐. 아래는 납작한 고리 발과 비스듬히 파인 멈춤 면"""
    a = 46.0                                                                   # 여기부터 45도 원뿔
    a0, a1 = RIN * math.cos(a * DEG), RIN * math.sin(a * DEG)
    q = RB / math.sqrt(2.0)
    return fatten([*arc(RB, -CUT, math.degrees(math.acos(RN / RB))), (RN, NECK_Z), (RT, NECK_Z + RT - RN), (RT, LUP), (BORE_U + 1.5, LUP), (BORE_U, LUP - 1.5), (BORE_U, a1 + (a0 - BORE_U)),
                   *arc(RIN, a, -40.0), (q - FOOT_W - FACE * UC[0], -q + FACE * UC[1]), (q - FOOT_W, -q)], e)


def top_prof(e=0.0):
    """소켓 위 반쪽(귀 빼고). 테의 끝은 공 가운데를 보는 면"""
    return fatten([*arc(RS, 0.0, LAT_L, 1.5), (LIP_T / math.tan(LAT_L * DEG), LIP_T), *(q for q in arc(RO, math.degrees(math.asin(LIP_T / RO)), 0.0) if q[1] > FL_Z + FL + 0.5), (math.sqrt(RO ** 2 - (FL_Z + FL) ** 2), FL_Z + FL), (RO + FL, FL_Z), (RO + FL, 0.0)], e)


def top_windows(e=0.0):
    """소켓 위 반쪽의 앞 창 넷: 천장이 45도 지붕이라 받침 없이 뽑힘"""
    w, z0, z1 = TW
    g = Polygon([(-w, z0), (w, z0), (w, z1), (0.0, z1 + w), (-w, z1)]).buffer(-e, join_style="mitre")
    m = K.prism(g, 30.0, 70.0).rotate((90.0, 0.0, 0.0))
    return mf.Manifold.batch_boolean([m.rotate((0.0, 0.0, a)) for a in TW_A], mf.OpType.Add)


def ledge_face():
    """멈춤 턱의 면: 공이 STOP 도 꺾였을 때 공의 멈춤 면이 놓이는 금(안쪽 위 끝, 소켓 구면과 만나는 아래 끝)"""
    q, c, s = RB / math.sqrt(2.0), math.cos(STOP * DEG), math.sin(STOP * DEG)
    turn = lambda x, z: (x * c + z * s, z * c - x * s)                        # noqa: E731  (바깥에서 안쪽으로 STOP 도)
    a, b = turn(q - FOOT_W - FACE * UC[0], -q + FACE * UC[1]), turn(q - FOOT_W, -q)
    u = ((b[0] - a[0]) / (FACE * math.sqrt(2.0)), (b[1] - a[1]) / (FACE * math.sqrt(2.0)))
    k = b[0] * u[0] + b[1] * u[1]
    t = -k + math.sqrt(k * k - (b[0] ** 2 + b[1] ** 2 - RS ** 2))
    return a, (b[0] + t * u[0], b[1] + t * u[1])


def cup_void():
    """소켓 아래 반쪽의 속 윤곽: 구면, 멈춤 턱, 깔때기, 아래 관 구멍"""
    a, b = ledge_face()
    return [*arc(RS, 0.0, math.degrees(math.atan2(b[1], b[0])), 1.5), a, (a[0] - LEDGE, a[1]), (BORE, a[1] - (a[0] - LEDGE - BORE))]


def cup_prof(e=0.0, z0=None):
    """소켓 아래 반쪽과 아래 관(귀와 발 빼고). z0: 관 아래 끝"""
    rp, z0 = RP, -ZC + Z_BASE - 0.5 if z0 is None else z0
    out = arc(RO, -43.0, 0.0)
    return fatten([*cup_void(), (BORE, z0), (rp, z0), (rp, out[0][1] - (out[0][0] - rp) / math.tan(43.0 * DEG)), *out], e)


def ear_plan(e=0.0):
    """두 귀를 위에서 본 모양"""
    return unary_union([box(-XB, -EAR_R, XB, EAR_R), circ(EAR_R, (XB, 0.0)), circ(EAR_R, (-XB, 0.0))]).buffer(e)


def ear_root():
    """위 귀가 둥근 껍데기와 만나는 네 구석을 둥글게 메운 살(위에서 본 모양). 날카로운 구석에 힘이 몰리지 않게"""
    g, y = unary_union([ear_plan(), circ(RO + FL)]).buffer(ROOT, 32).buffer(-ROOT, 32), EAR_R + 1.5 * ROOT
    return g.intersection(unary_union([box(45.0, -y, 99.0, y), box(-99.0, -y, -45.0, y)]))


def window_plan():
    """소켓 아래 반쪽의 앞 창(위에서 본 부채꼴)"""
    return Polygon([(0.0, 0.0)] + [pol(80.0, a) for a in np.linspace(270.0 - WIN, 270.0 + WIN, 25)])


@lru_cache(None)
def foot_plan():
    """받침 발: 네 갈래"""
    ends = [((sx * 80.0), (sy * 60.0)) for sx in (-1, 1) for sy in (-1, 1)]
    return unary_union([circ(24.0)] + [LineString([(0.0, 0.0), q]).buffer(ARM_W / 2, 32) for q in ends] + [circ(8.0, q, 32) for q in Q_B])


# ═════════════════ 입체(공 가운데가 원점, 관 축이 z) ═════════════════
WA = 90.0                                             # 다 죈 볼트의 날개가 놓인 각(그림과 조립)


def marks():
    """공 겉에 얕게 파는 금: 세로로 열두 줄과 둘레로 한 줄. 둘레 금의 천장은 45도라 받침 없이 뽑힘"""
    lo, hi, ring = MARK_LAT
    z, d = RB * math.sin(ring * DEG), MARK_D
    x = math.sqrt(RB ** 2 - z ** 2) - d
    out = [spin([(x, z), (x + 3.0, z - 2.0), (x + 3.0, z + 3.0)])]
    p, q = arc(RB - 3.0, lo, hi), arc(RB + 3.0, hi, lo)
    fan = Polygon([*p, (q[0][0], p[-1][1] + 1.2 * (q[0][0] - p[-1][0])), *(v for v in q if v[1] < p[-1][1])])      # 세로 금이 있는 넓이(축을 지나는 단면). 위 끝은 45도보다 가파른 천장
    wedge = mf.Manifold.revolve(mf.CrossSection([np.array([(RB - d, 0.0), (RB + 2.0, -d - 2.0), (RB + 2.0, d + 2.0)])], mf.FillRule.Positive), 180).rotate((90.0, 0.0, 0.0))
    one = wedge ^ K.prism(fan, -6.0, 6.0).rotate((90.0, 0.0, 0.0))
    return mf.Manifold.batch_boolean(out + [one.rotate((0.0, 0.0, 360.0 / MARK_N * (i + 0.5))) for i in range(MARK_N)], mf.OpType.Add)


@lru_cache(None)
def ball_local():
    return tidy(spin(ball_prof()) - marks())


@lru_cache(None)
def top_local():
    m = spin(top_prof())
    ear = K.prism(ear_plan().union(ear_root()), 0.0, EAR_T) - _cyl(RS + 1.0, -1.0, EAR_T + 1.0, n=180)
    b = BOSS + BOSS_H + BOSS_G
    for s in (1, -1):
        ear = ear - _cyl(HOLE_B, -1.0, 20.0, s * XB) - _cone(b, HOLE_B - 0.01, -0.001, b - HOLE_B + 0.009, s * XB)
    return tidy(m + ear - top_windows())


def bracket():
    """아래 귀와 그것을 받치는 살: 어디나 45도 안쪽으로 뻗음"""
    x1, d = XB + EAR_R, ZC - 1.0
    side = Polygon([(-x1, 0.0), (x1, 0.0), (x1, -EAR_B), (x1 - d + EAR_B, -d), (-x1 + d - EAR_B, -d), (-x1, -EAR_B)])
    k = EAR_R - RIB
    front = Polygon([(-EAR_R, 0.0), (EAR_R, 0.0), (EAR_R, -EAR_B), (RIB, -EAR_B - k), (RIB, -d), (-RIB, -d), (-RIB, -EAR_B - k), (-EAR_R, -EAR_B)])
    a = K.prism(side, -30.0, 30.0).rotate((90.0, 0.0, 0.0))
    b = K.prism(front, -99.0, 99.0).rotate((90.0, 0.0, 90.0))
    return a ^ b ^ K.prism(ear_plan(), -99.0, 0.0)


def gate():
    """구슬이 지나는 길의 아래 끝: 구멍에서 45도 비탈을 타고 앞(-y)으로 나감. 천장은 45도 지붕"""
    z0 = -ZC + FLOOR
    arch = Polygon([(-BORE, z0), (BORE, z0), (BORE, -ZC + GATE), (0.0, -ZC + GATE + BORE), (-BORE, -ZC + GATE)])
    m = _cyl(BORE, z0, -ZC + 30.0) + K.prism(arch, 0.0, 60.0).rotate((90.0, 0.0, 0.0))
    ramp = Polygon([(-BORE, z0 - 1.0), (-BORE, z0), (BORE + 5.0, z0 + 2 * BORE + 5.0), (BORE + 5.0, z0 - 1.0)])
    return m - K.prism(ramp, -30.0, 30.0).rotate((90.0, 0.0, 90.0))


@lru_cache(None)
def base_local():
    m = spin(cup_prof()) - K.prism(window_plan(), -RS * math.sin(SILL * DEG), 1.0)
    f = -ZC
    m = m + (bracket() - _cyl(RP - 1.0, -99.0, 1.0)) + K.prism(foot_plan(), f, f + Z_BASE)
    m = m + _cyl(FOOT_R, f + Z_BASE - 0.1, f + FOOT_Z) + _cone(FOOT_R, RP, f + FOOT_Z - 0.01, f + FOOT_Z + FOOT_R - RP)
    for s in (1, -1):
        m = m + _cone(BOSS + BOSS_H, BOSS, -0.01, BOSS_H, s * XB)
    m = m - spin([(0.0, 5.0), (RS, 5.0), *cup_void(), (BORE, f + 20.0), (0.0, f + 20.0)]) - gate()
    thr = screw_body(-HOLE_D, BOSS_H + 1.0, THR, 120, 4.0).rotate((0.0, 0.0, WA))
    i = R_I + THR
    for s in (1, -1):
        m = m - (thr + _cone(i, R_O + THR, -0.6 - (R_O - R_I), -0.6) + _cyl(R_O + THR, -0.61, BOSS_H + 0.01)).translate((s * XB, 0.0, 0.0))      # 턱 속은 볼트의 민 목이 지나가게 넓힘
    for x, y in Q_B:
        m = m - _cyl(K.FIT_D / 2, f - 1.0, f + Z_BASE + 1.0, x, y, 32)
    return tidy(m)


def bolt_plan():
    """나비 볼트를 넓은 면에서 본 모양(나사 빼고)"""
    w = box(-WING, EAR_T, WING, EAR_T + WING_H)
    return unary_union([w.buffer(-3.0).buffer(3.0, 16).union(box(-WING, EAR_T, WING, EAR_T + 3.0)), box(-R_O, -0.3, R_O, EAR_T + 1.0)])


@lru_cache(None)
def bolt_local():
    """나비 볼트: 축이 z, 넓은 면이 xz. 머리 밑면이 위 귀의 윗면에 닿은 자리"""
    z0 = -BITE
    b = screw_body(z0, 0.0) ^ (_cone(R_O - 1.0, R_O, z0, z0 + 1.0) + _cyl(R_O + 1.0, z0 + 0.99, 1.0))
    b = b ^ K.prism(box(-20.0, -BF, 20.0, BF), -99.0, 99.0)
    c = R_I * math.sqrt(2.0) - BF                                              # 눕혀 뽑을 때 골의 아래쪽이 45도 넘게 안 뜨게 메움(n244 와 같음)
    b = b + K.prism(Polygon([(-c, BF), (c, BF), (R_I / math.sqrt(2.0), R_I / math.sqrt(2.0)), (-R_I / math.sqrt(2.0), R_I / math.sqrt(2.0))]), z0 + 1.0, 0.0)
    shank = _cyl(R_O, -0.3, EAR_T + 1.0) ^ K.prism(box(-20.0, -BF, 20.0, BF), -99.0, 99.0)
    d = R_O * math.sqrt(2.0) - BF
    if d > 0:
        q = R_O / math.sqrt(2.0)
        shank = shank + (K.prism(Polygon([(-d, BF), (d, BF), (q, q), (-q, q)]), -0.3, EAR_T) if q < BF else mf.Manifold())
    head = K.prism(bolt_plan().intersection(box(-50, EAR_T, 50, 50)), -BF, BF).rotate((90.0, 0.0, 0.0))
    return tidy(b + shank + head)


# ═════════════════ 자세 ═════════════════
def on_o(m):
    """공 가운데가 원점인 것을 뒤판 위의 제자리로"""
    return m.translate((*O, ZC)) if isinstance(m, mf.Manifold) else affinity.translate(m, *O)


def rest(b):
    """b 도 기운 공이 제 무게로 아래 반쪽에 내려앉은 양"""
    return GAP / math.cos((CUT - b) * DEG)


def ball_at(b, a, c=(0.0, 0.0, 0.0), m=None):
    """관이 a 도 쪽으로 b 도 기울고 공 가운데가 c 만큼 비켜난 자리"""
    return (m or ball_local()).rotate((0.0, 0.0, -a)).rotate((0.0, float(b), 0.0)).rotate((0.0, 0.0, float(a))).translate(tuple(float(v) for v in c))


B_SHOW, A_SHOW = 16.0, 0.0                            # 그림에서 관이 기운 각과 쪽


def movers(b=0.0, a=0.0, c=None):
    return {"공과 위 관": on_o(ball_at(b, a, (0.0, 0.0, 0.03 - rest(b)) if c is None else c))}


@lru_cache(None)
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_B:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


BOLTS = {"왼쪽 나비 볼트": -1, "오른쪽 나비 볼트": 1}


def bolt_up(s, d=0.0):
    """d 만큼 풀려 올라온 나비 볼트(오른나사)"""
    return bolt_local().rotate((0.0, 0.0, WA + 360.0 * d / PITCH)).translate((s * XB, 0.0, 2 * TOUCH + d))


@lru_cache(None)
def statics():
    st = {"받침": on_o(base_local()), "소켓 위 반쪽": on_o(top_local().translate((0.0, 0.0, TOUCH))), "뒤판": board_solid()}
    st.update({k: on_o(bolt_up(s)) for k, s in BOLTS.items()})
    st.update({f"받침 꼬치 {h}": _cyl(SKR, SK_BACK, SK_BACK + SK_AN, *K.hole(h), 32) for h in H_B})
    return st


def all_solids(b=0.0, a=0.0):
    return {**statics(), **movers(b, a)}


# ═════════════════ 꺾이는 각과 놀음(실제 입체로 잼) ═════════════════
E3 = (0.0, 0.3, -0.3)


def slop(e=0.0):
    """원뿔 턱이 헐거워 위 반쪽이 옆으로 밀릴 수 있는 양(45도 면이라 면에 곧은 쪽으로 잰 살의 1.41배)"""
    return BOSS_G - 2 * e * math.sqrt(2.0)


def gap_of(e):
    return GAP - 2 * e


def filled(m):
    """공 속의 빈 곳과 관 구멍을 메운 입체. 속은 멈춤 턱보다 10 mm 넘게 위라 아무것도 안 닿으므로 겹침 셈의 값은 같고 세모 수만 줄어 빠름(물길을 보는 셈에는 안 씀)"""
    return m + mf.Manifold.sphere(RIN + 1.0, 48).trim_by_plane((0.0, 0.0, 1.0), -16.0) + _cyl(BORE_U + 0.8, 0.0, LUP - 3.0, n=24)


@lru_cache(None)
def round_solids(e=0.0):
    """귀와 발을 뺀 둥근 것들만, 살이 둘레로 e 만큼 통통한 입체: 공(속을 메움), 위 반쪽, 아래 반쪽(앞 창까지)"""
    cup = spin(cup_prof(e, -60.0)) - K.prism(window_plan().buffer(-e) if e else window_plan(), -RS * math.sin(SILL * DEG) + e, 1.0)
    return filled(spin(ball_prof(e))), spin(top_prof(e)) - top_windows(e), cup


@lru_cache(None)
def near_ball():
    """공 달린 관이 어떻게 움직여도 닿을 수 있는 데(축에서 56 mm, 공 가운데 아래 60 mm)까지만 남긴 받침과 소켓 위 반쪽. 셈을 빠르게 하려는 것이고 값은 같음"""
    c = mf.Manifold.cube((112.0, 112.0, 200.0), True).translate((0.0, 0.0, 40.0))
    return base_local() ^ c, top_local() ^ c


def _stop(fix, ball, a, c=(0.0, 0.0, 0.0)):
    """a 도 쪽으로 기울일 때 처음 닿는 각"""
    lo, hi = 0.0, 40.0
    if any(hit(ball_at(0.0, a, c, ball), f) > 1e-4 for f in fix):
        return None
    for b in np.arange(2.0, 41.0, 2.0):
        if any(hit(ball_at(b, a, c, ball), f) > 1e-4 for f in fix):
            lo, hi = b - 2.0, b
            break
    for _ in range(9):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if any(hit(ball_at(m, a, c, ball), f) > 1e-4 for f in fix) else (m, hi)
    return lo


def nudge(g, a):
    """공 가운데가 틈 안에서 갈 수 있는 자리들: 제자리와, a 도 쪽으로 세운 평면에서 45도마다 여덟 쪽 끝"""
    x, y = pol(1.0, a)
    return [(0.0, 0.0, 0.0)] + [((g - 0.03) * math.cos(t) * x, (g - 0.03) * math.cos(t) * y, (g - 0.03) * math.sin(t)) for t in np.arange(8) * math.pi / 4]


def reach_all():
    """멈출 때까지 꺾이는 각: (만든 입체를 15도마다 24쪽으로 민 [(쪽, 각)], 뽑기 오차마다 공 가운데가 비켜난 아홉 자리의 (가장 작은, 가장 큰) 각)"""
    fix, m = near_ball(), filled(ball_local())
    real = [(a, _stop(fix, m, a)) for a in range(0, 360, 15)]
    out = {}
    for e in E3:
        ball, top, cup = round_solids(e)
        v = [_stop([cup, top], ball, a, c) for a in (0.0, 90.0, 270.0) for c in nudge(gap_of(e), a)]
        v = [q for q in v if q is not None]
        out[e] = (min(v), max(v), len(v))
    return real, out


def both(p):
    """축 오른쪽 절반 윤곽을 양쪽으로"""
    g = Polygon(p)
    return unary_union([g, affinity.scale(g, -1.0, 1.0, origin=(0, 0))]).buffer(0)


@lru_cache(None)
def stop_ang(e=0.0, c=(0.0, 0.0)):
    """평면 셈: 공 가운데가 c 에 있을 때 공의 멈춤 면이 소켓 속 멈춤 턱에 닿는 각"""
    b, f = both(ball_prof(e)), unary_union([both(top_prof(e)), both(cup_prof(e, -60.0))])
    lo, hi = 5.0, 30.0
    for _ in range(12):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if affinity.translate(affinity.rotate(b, -m, origin=(0, 0)), *c).intersection(f).area > 1e-3 else (m, hi)
    return lo


GIVE = 0.5                                            # 한 손 50 뉴턴에 멈춤 턱과 소켓이 눌려 더 꺾이는 각을 넉넉히 잡은 값(관과 테 사이로 0.4 mm. 유한 요소로 잰 밀림은 턱 0.1 mm, 공이 껍데기를 미는 곳 0.2 mm)


def lip_gap(e=0.0):
    """끝까지 꺾이고 멈춤 턱이 손 힘에 눌려 GIVE 도 더 꺾였을 때 위 관(공 위로 나온 곳)과 소켓 테 사이의 가장 좁은 거리(공 가운데가 제자리일 때와 틈 끝까지 열여덟 쪽으로 비켜날 때의 최소). 위 반쪽이 옆으로 밀려도 공이 위 반쪽에서 비켜나는 양은 이보다 크지 않음"""
    g, out, r = max(gap_of(e) - 0.02, 0.0), [], RN + e
    p = [q for q in ball_prof(e) if q[1] > math.sqrt((RB + e) ** 2 - r * r) - 0.05]
    t, lip = both([(0.0, min(q[1] for q in p)), *sorted((q for q in p if q[0] > BORE_U + 1.6), key=lambda q: q[1]), (0.0, LUP + e)]), both(top_prof(e))
    for c in [(0.0, 0.0)] + [(g * math.cos(k * DEG), g * math.sin(k * DEG)) for k in range(0, 360, 20)]:
        out.append(affinity.translate(affinity.rotate(t, -stop_ang(e, c) - GIVE, origin=(0, 0)), *c).distance(lip))
    return min(out)


def robust():
    """뽑기 오차(윤곽 한쪽 0.3 크거나 작음, 위 반쪽이 0.3 비켜 뽑힘, 0.2 씩 겹침): 볼트로 다 죈 채 위 반쪽이 원뿔 턱의 틈까지 가장 옆으로 밀렸을 때 (이름, 공이 들어갈 자리의 여유, 여덟 쪽 끝까지 기울이는 동안 겹친 부피의 최대, 여덟 쪽 가운데 가장 작은 멈춤 각)"""
    out = []
    for e, d in ((0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.2, 0.2), (-0.2, 0.2)):
        ball, top, cup = round_solids(e)
        s, worst, least = slop(e) + d, 0.0, 99.0
        for dr in (0.0, 90.0):                                                 # 귀 쪽으로, 앞뒤로 밀림
            x, y = pol(1.0, dr)
            t, c = top.translate((s * x, s * y, 0.0)), (s * x / 2, s * y / 2, 0.0)
            for a in range(0, 360, 45):
                lim = _stop([cup, t], ball, a, c)
                least = min(least, -1.0 if lim is None else lim)
                for b in np.linspace(0.0, max(lim or 0.0, 0.0) * 0.995, 5):
                    m = ball_at(b, a, c, ball)
                    worst = max(worst, hit(m, t), hit(m, cup))
        out.append((e, d, 2 * gap_of(e) - s, worst, least))
    return out


DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


def keep_ball(e=0.0):
    """안 빠짐. 공을 26쪽으로 당김(곧게, 그리고 여덟 쪽으로 끝까지 꺾인 채): (처음 닿는 거리의 최대, 거기서 0.4 더 갔을 때 막힌 부피의 최소, 당겨 본 수)"""
    ball, top, cup = round_solids(e)
    far, vol, n = 0.0, 1e9, 0
    for b, a in [(0.0, 0.0)] + [(stop_ang(e) - 0.05, 45.0 * i) for i in range(8)]:
        m = ball_at(b, a, m=ball)
        for d in DIRS:
            z, v = _first(m, (top, cup), d)
            far, vol, n = max(far, z), min(vol, v), n + 1
    return far, vol, n


def keep_rest():
    """소켓 위 반쪽과 나비 볼트를 위로 당김: (처음 닿는 거리, 막힌 부피)"""
    st = statics()
    return {"소켓 위 반쪽": _first(st["소켓 위 반쪽"], [st[k] for k in BOLTS]), **{k: _first(st[k], [st["받침"]]) for k in BOLTS}}


def _first(m, others, d=(0.0, 0.0, 1.0), zmax=6.0):
    """d 쪽으로 0.3 mm 씩 옮기다 닿으면 그 사이를 0.02 mm 까지 좁혀 처음 닿는 거리를 찾고, 거기서 0.4 mm 더 갔을 때 겹친 부피를 잼"""
    at = lambda z: sum(hit(m.translate(tuple(z * x for x in d)), o) for o in others)      # noqa: E731
    others = list(others)

    def touch(z):
        """at(z) > 1e-3 와 같은 말. 부피는 0 이상이라 하나만으로 넘으면 거기서 그침(방금 닿은 것부터 봄)"""
        q, v = m.translate(tuple(z * x for x in d)), 0.0
        for i, o in enumerate(others):
            v += hit(q, o)
            if v > 1e-3:
                others.insert(0, others.pop(i))
                return True
        return False

    lo = 0.0
    while not touch(lo + 0.3):
        lo += 0.3
        if lo > zmax:
            return zmax, 0.0
    hi = lo + 0.3
    for _ in range(4):
        z = (lo + hi) / 2
        lo, hi = (lo, z) if touch(z) else (z, hi)
    return float(hi), at(hi + 0.4)


def play():
    """관을 곧게 세운 채 옆으로 밀 때 관이 안 기울고 움직이는 양(왼쪽 끝에서 오른쪽 끝까지, 네 쪽 가운데 최대)"""
    fix, m = near_ball(), filled(ball_local())
    return max(_first(m, fix, (*pol(1.0, a), 0.0))[0] + _first(m, fix, (*pol(1.0, a + 180.0), 0.0))[0] for a in (0.0, 45.0, 90.0, 135.0))


PROBE = 4.0                                           # 물길을 재는 공의 반지름


def way(b, a, c=(0.0, 0.0, 0.0)):
    """물길을 재는 공의 가운데가 지나는 길: 위 관 끝, 공 가운데, 아래 관, 비탈, 문 밖(1 mm 마다)"""
    f = -ZC
    top = np.array([math.sin(b * DEG) * math.cos(a * DEG), math.sin(b * DEG) * math.sin(a * DEG), math.cos(b * DEG)]) * (LUP + 8.0) + np.array(c)
    zr = f + FLOOR + BORE + (PROBE + 0.6) * math.sqrt(2.0)                     # 비탈에 거의 닿은 높이(관 축에서)
    y1 = -(zr - (f + FLOOR + PROBE + 0.6))                                      # 비탈을 타고 문턱 바닥까지
    k = [top, np.array(c), np.array((0.0, 0.0, -28.0)), np.array((0.0, 0.0, zr)), np.array((0.0, y1, zr + y1)), np.array((0.0, -34.0, zr + y1))]
    return np.concatenate([np.linspace(p, q, max(2, int(np.linalg.norm(q - p)) + 1)) for p, q in zip(k, k[1:])])


def flow():
    """관 속 길: 곧을 때와 열두 쪽으로 반쯤·끝까지 꺾인 때(공 가운데가 옆으로 비켜난 때도), 지름 8 공이 물길을 따라 지나간 자취가 부품과 겹친 부피의 최댓값과 자세 수"""
    worst, n, lim = 0.0, 0, stop_ang() - 0.05
    dot, fix = mf.Manifold.sphere(PROBE, 32), (base_local(), top_local())
    for b, a in [(0.0, 0.0)] + [(k * lim / 2, 30.0 * i) for k in (1, 2) for i in range(12)]:
        for c in [(0.0, 0.0, 0.0)] + ([(*pol(GAP - 0.03, a + d), 0.0) for d in (0.0, 180.0)] if b > lim * 0.9 else []):
            b1 = min(b, stop_ang(0.0, (GAP - 0.03, 0.0)) - 0.05, stop_ang(0.0, (0.03 - GAP, 0.0)) - 0.05) if any(c) else b
            run = mf.Manifold.batch_boolean([dot.translate(tuple(float(v) for v in p)) for p in way(b1, a, c)], mf.OpType.Add)
            worst, n = max(worst, *(hit(run, m) for m in (ball_at(b1, a, c), *fix))), n + 1
    return worst, n


# 끼임 공통 셈(scratch/pinch/pinch_ref.py 를 그대로 옮김): 손 10 뉴턴이 천천히 손가락(지름 16)을 12 까지 누르는 힘
FING_D, SQUEEZE, HAND, PINCH_LIM = 16.0, 12.0, 10.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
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


ROOM_FROM = 26.0                                        # 평면 셈이 이 힘을 넘으면 실제 입체에서도 손가락이 들어앉는지 잼(한도보다 낮게 잡아 참된 여유가 표에 나오게)


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D, memo=None, room=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  fing: 들어가는 손가락 지름
    room: ROOM_FROM 을 넘는 자리마다 부르는 함수(짝, 힘, 자세들, 손가락 가운데들) → 실제 입체에서 눌린 손가락이 거기 들어앉을 수 있는가
    memo: 같은 자세·윤곽으로 다시 부를 때(가는 손가락) 놓인 윤곽과 두 몸 사이 거리를 다시 쓰는 사전
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}"""
    T = {gr: [place(gr, k) for k in range(n)] for gr in {v[0] for v in bodies.values()}}
    A, C = {g: np.array([v[0] for v in t], float) for g, t in T.items()}, {g: np.array([v[1] for v in t], float) for g, t in T.items()}
    memo = {} if memo is None else memo
    G, E, far_ = memo.setdefault("G", {}), memo.setdefault("E", {}), memo.setdefault("far", {})
    for nm, (gr, g, _) in bodies.items():
        if nm in G:
            continue
        g = g.simplify(0.01)
        still = np.ptp(A[gr]) == 0 and np.ptp(C[gr], axis=0).max() == 0
        h = [affinity.translate(affinity.rotate(g, a, origin=(0, 0), use_radians=True), *c) for a, c in (T[gr][:1] if still else T[gr])]
        shapely.prepare(h)
        G[nm], E[nm] = np.array(h * (n if still else 1), dtype=object), rim(g, fine)
        far_[nm] = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 0.01

    def moved(a, b):
        """한 걸음에 가 에서 본 나 의 점들이 옮겨 가는 거리의 한도(손가락과 나 사이 거리는 이보다 많이 안 변함)"""
        ga, gb = bodies[a][0], bodies[b][0]
        d, w = C[gb] - C[ga], A[gb] - A[ga]
        co, si = np.cos(A[ga]), np.sin(A[ga])
        r = np.stack([co * d[:, 0] + si * d[:, 1], co * d[:, 1] - si * d[:, 0]], 1)
        return np.abs((np.roll(w, -1) - w + math.pi) % (2 * math.pi) - math.pi) * far_[b] + np.linalg.norm(np.roll(r, -1, axis=0) - r, axis=1)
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
        step_ = np.array([cum[min(k + S, n)] - cum[k] for k in kc])
        co, low, seen_ = [], np.full(len(J), -1e9), 0.0                       # low: 마지막으로 잰 틈에서 그 뒤 옮겨 간 거리를 뺀 것(참 틈은 이보다 작지 않음)
        for i, k in enumerate(kc):
            low, seen_ = low - (cum[k] - seen_), cum[k]
            q = np.nonzero(low <= max(step_[i], step_[i - 1]) + 1e-3)[0]      # 이 걸음 묶음에서 0 을 지날 수 있는 점만 다시 잼
            if len(q):
                low[q] = dist(at(a, k, J[q], np.full(len(q), half)), G[b][k]) - half
            co.append(low.copy())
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
            got = np.zeros(len(back), bool)
            for i0 in range(0, len(back), 32):                        # 32 자세씩 거슬러 가며, 들어갈 수 있던 자세를 처음 만나면 멈춤(답은 한꺼번에 재는 것과 같음)
                bk = back[i0:i0 + 32]
                p16, gt = at(a, bk, np.full(len(bk), J[j]), np.full(len(bk), fing / 2)), np.ones(len(bk), bool)
                for o in [b] + obs:
                    if gt.any():
                        gt[gt] = dist(p16[gt], G[o][bk[gt]]) >= fing / 2 - (0.0 if o == b else 0.3)
                got[i0:i0 + 32] = gt
                if gt.any():
                    break
            if not got.any():
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), fing)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
                lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
            x, nxt = (fing - hi) / (fing - squeeze), (back + dr) % n
            vn, vt, cs = closing(a, b, back, nxt, jj, lo)
            w = HAND * ds[back if dr == 1 else (back - 1) % n]
            q = (vn > 1e-6) & (x > 1e-3) & (back != k)
            F = min(v, float((w[q] / (x[q] ** stiff * (vn[q] + fric(cs[q]) * vt[q]))).min()) if q.any() else v)
            rec["rate"], rec["armmax"] = max(rec["rate"], rate), max(rec["armmax"], arm)
            if F > rec["F"] and room is not None and F > ROOM_FROM and not room(frozenset((a, b)), F, back, at(a, back, jj, lo / 2)):
                continue                                          # 실제 입체에서는 눌린 손가락이 들어앉을 데가 없는 자리
            if F > rec["F"]:
                hits.append(j)
                rec.update(F=F, at=(k, dr), pt=tuple(np.round(at(a, np.array(k), J[j], 0.0), 1).tolist()), ang=round(ang, 1), who=(a, b), last=v, r=rate, arm=arm,
                           path=np.stack([back, lo, vn, vt, w], 1)[::-1])
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip :
            continue
        go = moved(a, b)
        if go.max() < 1e-9:
            continue
        near = memo.get(("near", b, a))
        near = memo.setdefault(("near", a, b), shapely.distance(G[a], G[b])) if near is None else near
        if near.min() >= squeeze:
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(go)]), len(E[a][0]), E[a][2]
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


# ═════════════════ 손가락 끼임 ═════════════════
R_HAND = math.hypot(LUP, RT)                          # 위 관에서 손이 닿는 가장 먼 자리
SIDES = (0.0, 20.0, 45.0, 90.0, 135.0, 160.0, 180.0, 225.0, 270.0, 315.0, *(270.0 + a for a in TW_A))      # 세로로 자르는 쪽(0 도 = 오른쪽 귀, 270 도 = 앞 창). 관이 저 쪽과 그 반대쪽으로 끝까지 오감


def held(pair, c, d, a, b, off, e=0.0, lean=None, flat=99.0):
    """세로 단면의 자리 c(가로, 높이) 둘레 1.5 mm 안 어디엔가, 지름 d 로 눌린 손가락 굵기의 공이 실제 입체의 두 몸에 함께 닿게 들어앉을 수 있는가(0.6 mm 까지는 닿은 것으로, 0.3 mm 까지 파고드는 것은 살이 눌린 것으로 봄). flat: 그 자리에서 멈춰 있는 몸의 단면까지 평면에서 잰 거리(입체의 거리는 이보다 크지 않으므로, 이미 깊이 박혀 있으면 재 볼 것도 없음)"""
    if flat + 1.5 * math.sqrt(3.0) < d / 2 - 0.3 - abs(e):
        return False
    u = np.array([*pol(1.0, a), 0.0])
    v = np.array([-u[1], u[0], 0.0])
    to = a if lean is None else lean                                           # 관이 기운 쪽(세로 단면에서는 자르는 쪽과 같음)
    body = {"공과 위 관": ball_at(abs(b), to + (180.0 if b < 0 else 0.0), tuple(off[0] * u + np.array((0.0, 0.0, off[1])))), "소켓 위 반쪽": top_local(), "받침": base_local(), "볼트 날개": wing_discs(), "뒤판": mf.Manifold.cube((300.0, 300.0, 6.0), True).translate((0.0, 0.0, -ZC - 3.0))}
    mid = c[0] * u + np.array((0.0, 0.0, c[1]))
    cube = mf.Manifold.cube((2.6 * d + 6.0,) * 3, True).translate(tuple(float(x) for x in mid))
    body = {n: m ^ cube for n, m in body.items()}                              # 둘레만 잘라 보아 빠르게
    if any(body[n].is_empty() for n in pair):
        return False
    body = {n: m for n, m in body.items() if not m.is_empty()}
    dot = mf.Manifold.sphere(0.2, 12)
    q = dot.translate(tuple(float(x) for x in mid))
    if any(0.2 + float(q.min_gap(m, d)) + 1.5 * math.sqrt(3.0) < d / 2 - 0.3 - abs(e) for m in body.values()):
        return False
    for i, j, k in itertools.product((0.0, -0.75, 0.75, -1.5, 1.5), repeat=3):
        q = dot.translate(tuple(float(x) for x in (c[0] + i) * u + j * v + np.array((0.0, 0.0, c[1] + k))))
        far = {n: 0.2 + float(q.min_gap(m, d)) for n, m in body.items()}
        if min(far.values()) >= d / 2 - 0.3 - abs(e) and all(far[n] <= d / 2 + 0.6 + abs(e) for n in pair):
            return True
    return False


@lru_cache(None)
def wing_discs():
    """볼트 날개는 어느 쪽을 보든 덮는 둥근 판으로"""
    return _cyl(WING, EAR_T, EAR_T + WING_H, XB) + _cyl(WING, EAR_T, EAR_T + WING_H, -XB)


def upright_cut(m, a):
    """관 축을 지나 a 도 쪽으로 세운 평면으로 자른 단면(가로 = 축에서 a 도 쪽으로, 세로 = 높이)"""
    return K.D.man_slice(m.rotate((0.0, 0.0, -a)).rotate((-90.0, 0.0, 0.0)), 0.013).buffer(0)


@lru_cache(None)
def fixed_cut(a):
    return {"소켓 위 반쪽": upright_cut(top_local(), a), "받침": upright_cut(base_local(), a), "볼트 날개": upright_cut(wing_discs(), a), "뒤판": box(-150.0, -ZC - 6.0, 150.0, -ZC)}


@lru_cache(None)
def ball_cut():
    return upright_cut(ball_local(), 0.0)


def pinch_side(a, e=0.0, step=0.5):
    """세로 단면: 공통 셈(다른 몸이 먼저 누른 자리도, 벌어진 각이 큰 자리도, 앞이 막힌 자리도 안 뺌). 공 가운데가 틈 안에서 비켜난 다섯 자리마다 이쪽 끝에서 저쪽 끝까지. 손은 관에서 가장 먼 자리. ROOM_FROM 을 넘는 자리만, 눌린 손가락 굵기의 공이 실제 입체의 두 몸에 함께 닿을 수 없으면 뺌.
    돌려줌 (둘씩(지름 16, 가는 손가락) {짝: (힘, 벌어진 각, 점, 관의 각)}, 그렇게 뺀 자리의 (수, 가장 센 힘, 짝) 둘)"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    B = {k: ("fix", fat(g), 0.0) for k, g in fixed_cut(a).items() if not g.is_empty}
    still = unary_union([g for k, g in fixed_cut(a).items()])
    B["공과 위 관"] = ("M", fat(ball_cut()), 0.0)
    out, gone, g = ({}, {}), [[0, 0.0, ""], [0, 0.0, ""]], gap_of(e)
    for cx, cz in ((0.0, 0.0), (g, 0.0), (-g, 0.0), (0.0, g), (0.0, -g)):
        put = lambda b: affinity.translate(affinity.rotate(B["공과 위 관"][1], -b, origin=(0, 0)), cx, cz)      # noqa: E731, B023
        lim = [next((s * b for b in np.arange(12.0, 30.0, 0.1) if put(s * b).intersection(B["소켓 위 반쪽"][1]).area + put(s * b).intersection(B["받침"][1]).area > 0.02), s * 30.0) for s in (-1, 1)]
        bs = np.linspace(lim[0], lim[1], 200)
        t, memo = np.array([R_HAND * (bs[1] - bs[0]) * DEG] * len(bs)), {}
        P_ = [{"M": (-b * DEG, (cx, cz)), "fix": (0.0, (0.0, 0.0))} for b in bs]
        for w, (o, kw) in enumerate(zip(out, ({}, dict(fing=10.0, squeeze=7.5)))):
            def room(pair, F, back, cen, w=w, d=kw.get("squeeze", SQUEEZE), bs=bs, off=(cx, cz)):
                if any(held(tuple(pair), cen[i], d, a, float(bs[back[i]]), off, e, flat=still.distance(Point(cen[i]))) for i in sorted({*range(0, min(len(back), 9), 2), *np.linspace(0, len(back) - 1, 5).round().astype(int).tolist()})):
                    return True
                gone[w] = [gone[w][0] + 1, *max((gone[w][1], gone[w][2]), (F, "~".join(sorted(pair))))]
                return False
            q = pinch_ref(B, lambda gr, k: P_[k][gr], len(bs), lambda p, r: t, step=step, cyclic=False, first=False, open_max=180.0, cover=False, memo=memo, room=room, **kw)      # noqa: B023
            for k, v in q.items():
                if v["F"] > o.get(k, (0.0,))[0]:
                    o[k] = (v["F"], v["ang"], v["pt"], float(bs[v["at"][0]]))
    return out, gone


def flat_cut(m, z):
    return K.D.man_slice(m, float(z)).buffer(0)


FLATS = tuple(range(1, 74, 3))
FLAT_SIDES = (0.0, 15.0, 30.0, 45.0, 60.0, 75.0, 90.0, 270.0)


def tube_low(e=0.0):
    """끝까지 꺾인 위 관이 공 밖으로 나오는 가장 낮은 높이(이보다 낮으면 관은 공 속에 묻혀 손가락에 안 닿음)"""
    b, r, R = (stop_ang(e) + 3.0) * DEG, RN + e, RB + e
    return math.sqrt(R * R - r * r) * math.cos(b) - r * math.sin(b)


@lru_cache(None)
def _flat_fix(z):
    """멈춰 있는 몸들의 높이 z 의 단면"""
    return unary_union([flat_cut(top_local(), z), flat_cut(base_local(), z)])


def pinch_flat(zs=FLATS, e=0.0, step=0.5, sides=FLAT_SIDES):
    """가로 단면(세로로 선 손가락): 높이마다 관이 여러 쪽으로 끝에서 끝까지 기울 때. 멈춰 있는 것은 그 높이의 진짜 단면으로 한 번, 위에서 본 윤곽으로 또 한 번 봄. 옆으로 비껴 스치는 자리도 안 뺌. 기운 관의 단면은 원으로 보고 기우는 쪽 옆면이 정확히 맞게 옮김. 관이 공 속에 묻힌 높이에서는 움직이는 단면이 없음(공의 단면은 가만히 있는 원). ROOM_FROM 을 넘는 자리만, 눌린 손가락 굵기의 공이 어느 높이에서도 실제 입체의 두 몸에 함께 닿을 수 없으면 뺌.
    돌려줌 pinch_side 와 같음"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    out, gone, lim = ({}, {}), [[0, 0.0, ""], [0, 0.0, ""]], stop_ang(e)
    bs = np.linspace(-lim, lim, 200)
    t = np.array([R_HAND * (bs[1] - bs[0]) * DEG] * len(bs))
    plan = K.D.man_plan(top_local()).union(circ(RS)).difference(circ(RS * math.cos(LAT_L * DEG), n=180))
    discs = unary_union([circ(WING, (s * XB, 0.0)) for s in (1, -1)])
    for z in zs:
        if z < tube_low(e):
            continue
        r = (RN if z < NECK_Z - 5.0 else RT) + e
        for wall, wing in ((flat_cut(top_local(), z), discs if EAR_T < z < EAR_T + WING_H else Polygon()), (plan, discs)):
            B = {"소켓 위 반쪽": ("fix", fat(wall), 0.0), "볼트 날개": ("fix", fat(wing), 0.0), "공과 위 관(공)": ("fix", circ(math.sqrt(max((RB + e) ** 2 - z * z, 0.0))) if z < RB + e else Polygon(), 0.0)}
            B = {k: v for k, v in B.items() if not v[1].is_empty}
            B["공과 위 관"] = ("M", circ(r), 0.0)
            if len(B) < 2:
                continue
            for a in sides:
                P_ = [{"M": (0.0, pol(z * math.tan(b * DEG) + r * (1 / math.cos(b * DEG) - 1), a)), "fix": (0.0, (0.0, 0.0))} for b in bs]
                memo = {}
                for w, (o, kw) in enumerate(zip(out, ({}, dict(fing=10.0, squeeze=7.5)))):
                    def room(pair, F, back, cen, w=w, d=kw.get("squeeze", SQUEEZE), a=a, z=z):
                        for i in sorted({*range(0, min(len(back), 9), 2), *np.linspace(0, len(back) - 1, 5).round().astype(int).tolist()}):
                            th = math.degrees(math.atan2(cen[i][1], cen[i][0]))
                            for zc in {z, *range(6, 76, 3)}:                  # 공이 놓일 수 있는 모든 높이
                                if held(tuple(pair), (math.hypot(*cen[i]), float(zc)), d, th, float(bs[back[i]]), (0.0, 0.0), e, a, _flat_fix(zc).distance(Point(cen[i]))):
                                    return True
                        gone[w] = [gone[w][0] + 1, *max((gone[w][1], gone[w][2]), (F, "~".join(sorted(pair))))]
                        return False
                    q = pinch_ref(B, lambda gr, k: P_[k][gr], len(bs), lambda p, r: t, step=step, cyclic=False, first=False, open_max=180.0, cover=False, memo=memo, room=room, **kw)      # noqa: B023
                    for k, v in q.items():
                        if v["F"] > o.get(k, (0.0,))[0]:
                            o[k] = (v["F"], v["ang"], v["pt"], float(bs[v["at"][0]]))
    return out, gone


def pinch_wing(e=0.0, step=0.5):
    """볼트 날개를 한 바퀴 반 돌릴 때(날개 높이의 가로 단면 셋): 날개와 소켓 위 반쪽, 그리고 공 사이(이 높이에서는 관이 공 속에 묻혀 있음). 손은 날개 끝"""
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    out, n = ({}, {}), 540
    t = np.array([WING * DEG] * n)
    P_ = [{"W": (k * DEG, (XB, 0.0)), "fix": (0.0, (0.0, 0.0))} for k in range(n)]
    for z in (EAR_T + 0.5, EAR_T + WING_H / 2, EAR_T + WING_H - 0.5):
        tube = circ(math.sqrt(RB ** 2 - z ** 2))
        B = {"볼트 날개": ("W", fat(box(-WING, -BF, WING, BF)), 0.0), "소켓 위 반쪽": ("fix", fat(flat_cut(top_local(), z)), 0.0), "공과 위 관": ("fix", fat(tube), 0.0)}
        memo = {}
        for o, kw in zip(out, ({}, dict(fing=10.0, squeeze=7.5))):
            q = pinch_ref(B, lambda gr, k: P_[k][gr], n, lambda p, r: t, step=step, cyclic=False, first=False, open_max=180.0, cover=False, memo=memo, **kw)      # noqa: B023
            for k, v in q.items():
                if v["F"] > o.get(k, (0.0,))[0]:
                    o[k] = (v["F"], v["ang"], v["pt"], float(v["at"][0]))
    return out


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
@lru_cache(None)
def ball_mass():
    """공 달린 위 관의 (무게 g, 무게 중심의 높이). 벽 4겹과 위아래 껍데기에 속 15퍼센트(0.4 mm 마다 잘라 셈)"""
    m = ball_local()
    b = m.bounding_box()
    zs = np.arange(b[2] + 0.2, b[5], 0.4)
    S, M, c = [K.D.man_slice(m, float(z)).buffer(0) for z in zs], 0.0, 0.0
    for i, z in enumerate(zs):
        core = S[i].buffer(-WALL) if 3 <= i < len(S) - 3 else Polygon()
        core = core.intersection(S[i - 3]).intersection(S[i + 3]) if not core.is_empty else core
        q = S[i].area - (1 - FILL) * core.area
        M, c = M + q * 0.4, c + q * 0.4 * z
    return M * RHO, c / M


GRIP = LUP - 7.5                                      # 관 끝 15 mm 를 쥔 손가락의 가운데(공 가운데에서)
LOCK_NEED = 0.77 * 1.1
SLANTS = (0.0, 15.0, -15.0)
SPREAD_W = 1.0 / math.cos(SILL / 2 * DEG)             # 앞 창의 위아래 두 모서리에 나뉘어 닿을 때 누르는 힘이 커지는 비율(좌우 두 모서리는 축까지의 거리가 같은 비율로 줄어 안 커짐)
SPREAD_P = 1.0 / math.sin(LAT_L * DEG)                # 테나 공 아래 모서리의 둥근 줄에 빙 둘러 닿을 때(곧게 위나 아래로 밀릴 때) 커지는 비율


def drag(mu, h, v, e=0.0):
    """공이 옆으로 h, 어느 쪽으로 향할지 모르는 힘 v 로 소켓에 눌릴 때 마찰이 만드는 가장 큰 돌림힘"""
    return mu * (RB + e) * (SPREAD_W * h + SPREAD_P * v)


def locks():
    """손으로만 밀 때 잠기기 시작하는 마찰. 끝 15 mm 의 가운데와 맨 아래를, 곧게 또는 관을 따라 15도 비스듬히, 관이 곧거나 끝까지 꺾였을 때"""
    out = {}
    for e in E3:
        for s in SLANTS:
            for t in (0.0, stop_ang(e)):
                lat = abs(s) + t                                               # 미는 힘이 수평에서 벗어난 각(나쁜 쪽)
                k = SPREAD_W if lat <= min(LAT_L, CUT) else SPREAD_P
                out[e, s, t] = (LUP - 15.0) * math.cos(s * DEG) / ((RB + e) * k)
    return out


def hand_force(mu, slant):
    """관 끝에 1 뉴턴 짐(어느 쪽으로든)이 걸리고 관이 끝까지 꺾였을 때 되돌리는 손 힘"""
    g, zc = ball_mass()
    W = g * G_ACC
    lever = GRIP * math.cos(slant * DEG) - drag(mu, 1.0, 0.0)
    return (1.0 * LUP + W * abs(zc) * math.sin(stop_ang(-0.3) * DEG) + drag(mu, 0.0, 1.0 + W)) / lever if lever > 0 else 1e9


NUT_MU = 0.2


def bolt_pull(F=HOLD, mu=NUT_MU):
    """나비 볼트의 날개 끝을 F 로 돌려 죌 때 볼트가 당기는 힘"""
    rm, tl, m = (R_O + R_I + THR) / 2, PITCH / (math.pi * (R_O + R_I + THR)), mu / math.cos(45 * DEG)
    return F * WING / (rm * (tl + m) / (1 - m * tl) + mu * (HOLE_B + WING) / 2)


# ═════════════════ 응력(벽 4겹과 위아래 껍데기만) ═════════════════
def _wmod(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def tube(r, b):
    """반지름 r, 속 구멍 b 인 기둥의 단면 계수: 바깥 벽 4겹과 구멍 둘레 벽 4겹만(n220 과 같음)"""
    if r - b <= 2 * WALL + 1e-6:
        return _wmod(2 * r, 2 * b)
    return math.pi * (r ** 4 - (r - WALL) ** 4 + (b + WALL) ** 4 - b ** 4) / (4 * r)


def slab(w, t, tw=WALL, ts=SKIN):
    wi, ti = max(w - 2 * tw, 0.0), max(t - 2 * ts, 0.0)
    return (w * t ** 3 - wi * ti ** 3) / (6 * t)


def stop_loads():
    """관 끝을 50 뉴턴으로 끝까지 꺾은 채 더 밀 때: (멈춤 면이 받는 힘, 공이 소켓 위 반쪽을 미는 힘의 옆 성분, 위 성분)"""
    a, b = ledge_face()
    p = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)                                 # 멈춤 면 가운데
    n = (-(b[1] - a[1]), b[0] - a[0])
    n = (n[0] / math.hypot(*n), n[1] / math.hypot(*n))                         # 멈춤 면에 곧은 쪽
    arm = abs(p[0] * n[1] - p[1] * n[0])
    F = HOLD * LUP / arm
    return F, HOLD + F * abs(n[0]), F * abs(n[1])


def shell_push(P, edge=2.0):
    """소켓 껍데기의 한 곳을 P 로 밀 때의 굽힘과 당김을 더한 응력(둥근 껍데기의 한 점을 누르는 식, 닿는 넓이는 헤르츠 식). edge: 가장자리에 가까워 커지는 비율. 속의 채움은 빈 것으로"""
    t, R, nu, E = RO - RS, (RO + RS) / 2, 0.35, 2700.0
    Re = 1 / (1 / RB - 1 / RS)
    r0 = (3 * P * Re * (1 - nu ** 2) / (2 * E)) ** (1 / 3)
    r0 = max(math.sqrt(1.6 * r0 ** 2 + t ** 2) - 0.675 * t, 0.325 * t)         # 얇은 판에서 점처럼 닿을 때의 바꾼 반지름
    m = r0 * (12 * (1 - nu ** 2)) ** 0.25 / math.sqrt(R * t)
    x = (0.1, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4)
    B, C = np.interp(m, x, (0.215, 0.212, 0.204, 0.193, 0.181, 0.168, 0.153, 0.14)), np.interp(m, x, (1.394, 1.064, 0.739, 0.554, 0.429, 0.337, 0.266, 0.211))
    hollow = 1 - (1 - 2 * WALL / t) ** 3                                       # 벽 4겹만 셈
    return edge * (C * P * (1 + nu) / t ** 2 / hollow + B * P * math.sqrt(1 - nu ** 2) / t ** 2 / (2 * WALL / t))


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계)"""
    kt, P = 1.5, bolt_pull()
    F, H, V = stop_loads()
    a, b = ledge_face()
    zr = math.sqrt(RB ** 2 - RN ** 2)
    tall = ZC + LUP
    h = math.hypot(b[0] - a[0], b[1] - a[1])                                   # 멈춤 턱의 높이(면을 따라)
    wl = 2.0 + 2 * h                                                           # 힘이 45도로 퍼진 폭
    dl = LEDGE + h * 0.9                                                       # 턱 뿌리의 두께(깔때기 쪽이 45도로 넓어짐)
    up = (H + V) / 2 + H * V / math.hypot(H, V) * RS / math.hypot(H, V) / RO / 2      # 볼트 하나를 당김: 원뿔 턱이 옆 힘만큼 들어 올리고, 옆 힘이 높은 데서 밀어 젖히는 것까지
    ub = max(up, HOLD)
    ear = slab(2 * EAR_R, EAR_T)
    arc_ = 4 * math.asin(BF / ((R_O + R_I + THR) / 2)) * (R_I + THR)
    turns = (BITE - 1.9) / PITCH
    T = HOLD * WING
    pegs = max(anchor_pull().values())
    return [
        ("위 관의 목(끝을 옆으로)", kt * HOLD * (LUP - zr) / tube(RN, BORE_U), LIM_X),
        ("위 관의 목(끝을 위로 당김)", kt * HOLD / (math.pi * (RN ** 2 - BORE_U ** 2)), LIM_X),
        ("멈춤 턱의 뿌리(끝까지 꺾은 채 더 밂)", kt * F * h / slab(wl, dl), LIM_X),
        ("멈춤 턱이 눌리는 자리", F / (0.7 * FACE * 2.0), LIM_X),
        ("공 아래 고리(멈춤 면이 밀림)", F / (wl * 2 * WALL), LIM_X),
        ("소켓 위 반쪽의 둥근 벽(끝까지 꺾은 채 더 밂)", shell_push(math.hypot(H, V)), LIM_X),
        ("소켓 테(위로 당김)", shell_push(HOLD * SPREAD_P), LIM_X),
        ("소켓 아래 반쪽의 창 모서리(앞으로 밂)", shell_push(HOLD / (2 * math.cos(WIN * DEG))), LIM_X),
        ("위 귀(볼트가 붙든 채 위 반쪽이 들림)", ub * (XB - RO) / ear, LIM_P),
        ("위 귀의 볼트 자리(볼트를 50 뉴턴으로 죔)", P * (BOSS + BOSS_H + BOSS_G - HOLE_B) / slab(2 * (EAR_R - HOLE_B), EAR_T - BOSS_H - BOSS_G), LIM_P),
        ("볼트(50 뉴턴으로 죄거나 위 반쪽이 들릴 때 당김)", max(P, ub) / (2 * BF * 2 * R_I * 0.9), LIM_P),
        ("볼트가 비틀림(비틀림을 당김으로 고침)", math.sqrt(3) * (T - P * NUT_MU * (HOLE_B + WING) / 2) / (0.246 * 2 * R_I * (2 * BF) ** 2 if R_I > BF else 1.0), LIM_P),
        ("나사산(밀림을 당김으로 고침)", math.sqrt(3) * max(P, ub) / (arc_ * (PITCH / 2 + CREST) * turns), LIM_X),
        ("볼트 날개를 옆으로", HOLD * WING_H / (2 * (R_O - 0.0) * (2 * BF) ** 2 / 6), LIM_P),
        ("아래 관의 뿌리(위 관 끝을 옆으로)", kt * HOLD * (tall - FOOT_Z - FOOT_R + RP) / tube(RP, BORE), LIM_X),
        ("받침 발에 붙은 굵은 뿌리(위 관 끝을 옆으로)", kt * HOLD * (tall - Z_BASE) / tube(FOOT_R, BORE), LIM_X),
        ("받침 팔(꼬치가 붙듦)", 3 * pegs * (max(math.hypot(*q) for q in Q_B) - FOOT_R) / slab(ARM_W, Z_BASE), LIM_P),
    ]


# ═════════════════ 입체로 보는 검사 ═════════════════
def _over():
    """모든 부품·꼬치·뒤판 쌍의 겹침: (최대, 어디, 자세 수). 관을 열두 쪽으로 곧게·반쯤·끝까지"""
    st, best, n = statics(), (0.0, ""), 0
    for (i, a), (j, b) in itertools.combinations(st.items(), 2):
        best = max(best, (hit(a, b), f"{i}~{j}"))
    lim, far = stop_ang() - 0.02, {k: q for k, q in st.items() if k not in ("받침", "소켓 위 반쪽")}
    near = {**far, **{k: on_o(q) for k, q in zip(("받침", "소켓 위 반쪽"), near_ball())}}
    for b, a in [(0.0, 0.0)] + [(k * lim / 4, 30.0 * i) for k in range(1, 5) for i in range(12)]:
        m = movers(b, a, (0.0, 0.0, 0.0))["공과 위 관"]
        best, n = max(best, *((hit(m, q), f"{k}({a:.0f}도 쪽 {b:.1f}도)") for k, q in near.items())), n + 1
    return (*best, n)


FING_L, FING_NEED = 15.0, 13.2


def finger_gap():
    """(위 관 끝 15 mm 를 쥔 지름 16 손가락과 다른 것 사이의 가장 가까운 거리와 그 이름, 나비 볼트 날개의 두 면을 어느 각에서 쥐든 손가락과 다른 것 사이)"""
    best, who, st = 99.0, "", {k: m for k, m in statics().items() if "꼬치" not in k and k != "뒤판"}
    st["받침"] = st["받침"].trim_by_plane((0.0, 0.0, 1.0), ZC - 30.0)            # 더 먼 아래쪽은 안 봄
    fz = _cyl(RT + FING_D, LUP - FING_L, LUP) - _cyl(RT + 0.05, 0.0, 99.0)
    for a in range(0, 360, 15):
        f = on_o(ball_at(stop_ang(-0.3), a, m=fz))
        for k, m in st.items():
            g = float(f.min_gap(m, min(20.0, best + 0.01)))                     # 이미 찾은 것보다 먼 데는 안 찾음(최소는 같음)
            if g < best:
                best, who = g, k
    wing = 99.0
    for s in (1, -1):
        for w in range(0, 180, 15):
            f = _cyl(FING_D / 2, EAR_T + 2.0, EAR_T + 40.0, 4.0, BF + FING_D / 2 + 0.02) + _cyl(FING_D / 2, EAR_T + 2.0, EAR_T + 40.0, -4.0, -BF - FING_D / 2 - 0.02)
            f = on_o(f.rotate((0.0, 0.0, float(w))).translate((s * XB, 0.0, 0.0)))
            for k, m in st.items():
                if "볼트" not in k:
                    wing = min(wing, float(f.min_gap(m, min(20.0, wing + 0.01))))
    return best, who, wing


def seen():
    """앞에서 볼 때 멈춰 있는 것에 안 가린 몫을 항목마다: {보는 각: {공·소켓 속의 공·위 관: (가장 작은 값, 평균)}}. 공 가운데를 지나 보는 쪽에 수직인 면보다 앞에 있는 것이 가린다고 봄. 관이 곧을 때와 여덟 쪽으로 끝까지 꺾였을 때"""
    out, st = {}, [m for k, m in statics().items() if "꼬치" not in k and k != "뒤판"]
    zb, m = math.sqrt(RB ** 2 - RN ** 2), ball_local()
    item = {"공": m.trim_by_plane((0.0, 0.0, -1.0), -zb), "소켓 속의 공": m.trim_by_plane((0.0, 0.0, -1.0), -LIP_T), "위 관": m.trim_by_plane((0.0, 0.0, 1.0), zb)}
    for el in (0.0, 35.0):
        turn = lambda q, el=el: q.translate((-O[0], -O[1], -ZC)).rotate((el - 90.0, 0.0, 0.0))      # noqa: E731  보는 사람이 +z
        cover, out[el] = unary_union([K.D.man_plan(turn(q).trim_by_plane((0.0, 0.0, 1.0), 0.0)) for q in st]), {}
        for nm, q in item.items():
            v = []
            for b, a in [(0.0, 0.0)] + [(stop_ang() - 0.05, 45.0 * i) for i in range(8)]:
                g = K.D.man_plan(turn(on_o(ball_at(b, a, (0.0, 0.0, 0.03 - rest(b)), q))))
                v.append(1 - cover.intersection(g).area / g.area)
            out[el][nm] = (min(v), sum(v) / len(v))
    return out


def assembly_path():
    """조립 순서대로 끼울 때 이미 끼운 것과 겹치는 부피의 최댓값"""
    st, out = statics(), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])              # noqa: E731
    up = lambda m, oth, L_, h=1.0: max(most(m.translate((0.0, 0.0, float(t))), oth) for t in np.arange(0.0, L_ + 0.01, h))      # noqa: E731
    cur = [st["뒤판"]]
    out.append(("받침", up(st["받침"], cur, 20.0)))
    cur.append(st["받침"])
    for h in H_B:
        q = st[f"받침 꼬치 {h}"]
        out.append((h, up(q, cur, 40.0)))
        cur.append(q)
    ball = movers()["공과 위 관"]
    out.append(("공과 위 관", up(ball, cur, 60.0)))
    cur.append(ball)
    out.append(("소켓 위 반쪽", up(st["소켓 위 반쪽"], cur, 125.0)))
    cur.append(st["소켓 위 반쪽"])
    for k, s in BOLTS.items():
        out.append((k, max(most(on_o(bolt_up(s, float(d))), cur) for d in np.arange(0.0, BITE + 5.0, 0.25))))
        cur.append(st[k])
    return out


def extent():
    b = [m.bounding_box() for m in (*(v for k, v in statics().items() if k != "뒤판"), *(movers(stop_ang(), a)["공과 위 관"] for a in range(0, 360, 45)))]
    return min(q[0] for q in b), max(q[3] for q in b), min(q[1] for q in b), max(q[4] for q in b), max(q[5] for q in b)


# ═════════════════ 꼬치 뽑힘 ═════════════════
@lru_cache(None)
def anchor_pull():
    """한 손 50 뉴턴이 위로·옆으로·비스듬히(26 방향) 위 관 끝, 소켓 테, 귀와 볼트에 걸릴 때 받침 꼬치 하나가 받는 가장 큰 뽑는 힘(n134 의 셈)"""
    hull = np.array(list(orient(foot_plan().convex_hull.simplify(0.3)).exterior.coords)[:-1])
    pegs = np.array(Q_B)
    nx = np.roll(hull, -1, axis=0)
    e = (nx - hull) / np.linalg.norm(nx - hull, axis=1)[:, None]
    nr = np.stack([-e[:, 1], e[:, 0]], 1)
    ds = np.maximum(((pegs[None] - hull[:, None]) * nr[:, None]).sum(2), 0.0)
    share = ds.max(1) / np.maximum((ds ** 2).sum(1), 1e-9)
    b = stop_ang(-0.3) * DEG
    pts = {"위 관 끝(곧게)": [(*pol(RT, 15.0 * k), ZC + LUP) for k in range(24)], "위 관 끝(끝까지 꺾인 채)": [(*pol(LUP * math.sin(b) + RT * math.cos(b), 15.0 * k), ZC + LUP * math.cos(b)) for k in range(24)] + [(*pol(LUP * math.sin(b) - RT * math.cos(b), 15.0 * k), ZC + LUP * math.cos(b) + RT * math.sin(b)) for k in range(24)],
           "소켓 테": [(*pol(RO * math.cos(LAT_L * DEG), 15.0 * k), ZC + RO * math.sin(LAT_L * DEG)) for k in range(24)], "귀 끝과 볼트": [(s * (XB + EAR_R), y, ZC + EAR_T) for s in (1, -1) for y in (-EAR_R, 0.0, EAR_R)] + [(s * XB, 0.0, ZC + EAR_T + WING_H) for s in (1, -1)]}
    out = {}
    for nm, ps in pts.items():
        for p, d in itertools.product(ps, DIRS):
            r = np.array([p]) - np.concatenate([hull, np.zeros((len(hull), 1))], 1)
            M = (np.cross(r, HOLD * np.array(d))[:, :2] * e).sum(1)
            out[nm] = max(out.get(nm, 0.0), float((np.maximum(M, 0.0) * share).max()), HOLD * max(d[2], 0.0) / len(H_B))
    return out


# ═════════════════ 출력 부품 ═════════════════
base_make = lru_cache(None)(lambda: _flat(base_local()))
top_make = lru_cache(None)(lambda: _flat(top_local()))
ball_make = lru_cache(None)(lambda: _flat(ball_local()))
bolt_make = lru_cache(None)(lambda: _flat(bolt_local().rotate((LAY, 0.0, 0.0))))
LAY = -90.0                                           # 나비 볼트를 눕히는 쪽(메운 골이 아래로)

PARTS = [
    dict(file="249-base.stl", label="받침(아래 관과 소켓 아래 반쪽이 한 몸)", count=1, make=base_make, pose="네 발이 붙은 바닥을 아래로 놓고 소켓이 위로 열리게 뽑아요(서포트 없이)"),
    dict(file="249-top.stl", label="소켓 위 반쪽", count=1, make=top_make, pose="넓은 귀 쪽을 바닥에 놓고 둥근 구멍이 위로 오게 뽑아요(서포트 없이)"),
    dict(file="249-ball.stl", label="공 달린 위 관", count=1, make=ball_make, pose="공 아래의 둥근 고리를 바닥에 놓고 관이 위로 서게 뽑아요(서포트 없이). 바닥에 닿는 곳이 좁으니 테두리(브림)를 켜요"),
    dict(file="249-bolt.stl", label="나비 볼트", count=2, make=bolt_make, pose="넓은 면을 바닥에 놓고 눕혀서 뽑아요(서포트 없이)"),
]
SKEWERS = [dict(len=SK_AN, count=len(H_B), use="받침 꼬치(받침을 뒤판에 붙들어요)", at=list(H_B))]
RINGS = {2: 0, 4: 0}
BUY = []


@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], (99.0, 0.0), 0.25
        while z < top:
            sl = K.D.man_slice(m, z)
            if not sl.is_empty:
                w = min(w, (K.min_wall(sl) or 99.0, z))
            z += 0.5
        out[p["file"]] = w
    return out


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"{SK_AN} mm {len(H_B)}개"

GUIDE = dict(
    principle="두 관을 곧게 이을 수 없을 때 쓰는 이음이에요. 위 관의 끝은 속이 빈 공이에요. 아래 관의 끝은 공을 감싸는 오목한 그릇이에요. 이 그릇을 소켓이라고 불러요. "
              "공은 어느 쪽에서 보아도 둥글어요. 그래서 소켓 안에서 어느 쪽으로든 돌 수 있어요. 위 관이 비스듬히 꺾여도 공과 소켓은 계속 맞물려 있어요. "
              "소켓은 위아래 두 쪽으로 나뉘어 있어요. 공을 넣은 다음 볼트로 죄면 공이 빠져나오지 못해요. 공 속이 비어 있어서, 꺾여도 물길이 이어져요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"뒤판만 책상에 눕혀요. 바닥판은 쓰지 않아요. 입체 그림에는 뒤판이 서 있지만 실제로는 눕혀 놓고 해요. 받침을 뒤판 위에 세워요. 소켓의 창이 몸 쪽을 봐야 해요. {SK_AN} mm 꼬치 {len(H_B)}개를 {', '.join(H_B)} 구멍에 하나씩 꽂아요. 꼬치 윗면이 받침 발과 나란해질 때까지 밀어요.",
        "공 달린 위 관을 똑바로 세워 들어요. 공을 소켓 아래 반쪽에 내려놓아요.",
        "소켓 위 반쪽을 위 관 위에서 내려 씌워요. 넓은 귀가 아래로, 작은 창 넷이 앞으로 와야 해요. 두 귀의 오목한 자리에 받침의 볼록한 턱이 쏙 들어가면 맞아요.",
        "두 귀의 구멍에 나비 볼트를 하나씩 넣어요. 위에서 볼 때 시계 방향으로 돌려요. 볼트 머리가 귀에 닿으면 멈춰요. 두 볼트를 번갈아 조금씩 죄어요.",
        "위 관의 굵은 끝을 잡고 천천히 기울여요. 오른쪽, 왼쪽, 앞, 뒤로 꺾어 봐요. 어느 쪽이든 조금 가다가 멈춰요. 공 속의 턱이 소켓 속의 턱에 닿은 거예요. 멈춘 다음에는 더 세게 밀지 않아요.",
        "위 관을 꺾은 채 손을 옆으로 빙 둘러 돌려요. 관 끝이 둥근 고리를 그려요. 앞의 창으로 공에 파인 금을 봐요. 금이 움직이면 공이 소켓 안에서 구르는 거예요. 관을 제 축 둘레로 돌려도 돌아가요.",
    ],
    ask=["위 관을 가장 많이 꺾으면 물이 지나는 길은 막힐까요? 공 아래의 큰 구멍이 어디로 가는지 창으로 살펴보세요.",
         "공 대신 둥근 기둥을 끼우면 몇 쪽으로 꺾을 수 있을까요?"],
    simplify=[],
    note="네 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. "
         "공과 소켓의 줄무늬가 거칠면 사포로 살짝 문질러요. 진짜 물은 넣지 않아요. 틈으로 새요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)
B_TXT = 16                                            # 글에 적은 꺾이는 각


def _simplify():
    u = K.UNIT
    return [
        f"공이 소켓 안에서 {B_TXT}도까지 꺾이는 움직임은 3D 설계 그대로예요. 3D 설계의 움직임은 한쪽으로만 오가요. 여기서는 공이 둥근 대로 어느 쪽으로든 꺾여요.",
        f"공 반지름은 {RB0 / SC * u:.0f} mm에서 {RB:g} mm로 키웠어요. 소켓 구멍을 넓혀 손가락이 관과 소켓 사이에서 눌리지 않게 하려는 것이에요.",
        f"위 관의 뿌리는 바깥 반지름 {UP0[0] / SC * u:.0f} mm에서 {RN:g} mm로 가늘게 했어요. 관 구멍의 반지름은 {UP0[1] / SC * u:.1f} mm에서 {BORE_U:g} mm로 줄었어요. 까닭은 같아요.",
        "3D 설계에는 멈추는 턱이 따로 없어요. 여기서는 공 속과 소켓 속에 턱을 두어 더 꺾이지 않게 멈춰요. 손가락이 닿지 않는 속에서 멈추게 한 것이에요.",
        "공 아래는 비스듬히 잘라 냈어요. 받치는 기둥 없이 뽑으려는 것이에요.",
        f"소켓 아래 반쪽의 앞을 {2 * WIN:.0f}도만큼 창으로 텄어요. 위 반쪽의 앞에도 작은 창 넷을 냈어요. 책의 그림에는 없는 창이에요. 속의 공을 보려는 것이에요.",
        "공 겉에는 얕은 금을 파 놓았어요. 책에는 없는 금이에요. 금이 움직이면 공이 구르는 것이 눈에 보여요.",
        "물이 새지 않게 막는 납이나 고무는 없어요. 그래서 진짜 물은 넣을 수 없어요. 원래 이음은 공과 소켓이 꼭 붙지만, 여기서는 손으로 가볍게 움직이게 조금 띄웠어요.",
        "볼트는 손으로 죄는 나비 모양으로 바꿨어요. 볼트 두 개가 양쪽 귀를 죄는 것은 그대로예요.",
        "아래 관은 짧게 줄이고 네 발을 붙였어요. 물이 나가는 구멍은 앞쪽 아래에 있어요.",
    ]


GUIDE["simplify"] = _simplify()


# ═════════════════ 검사 ═════════════════
JOBS = ("robust()", "reach_all()", "finger_gap()") + tuple(f"[pinch_side(a, {e}) for a in SIDES]" for e in E3) + tuple(f"[pinch_flat(FLATS, {e}), pinch_wing({e})]" for e in E3) + tuple(f"keep_ball({e})" for e in E3) + ("(flow(), play(), keep_rest())", "(_over(), assembly_path())")


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬 둘에 나눠 맡김(셈과 범위는 그대로). 일꾼은 한 번만 띄우고, 빈 일꾼이 다음 셈을 받아 감"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    todo, done = iter(JOBS), {}

    def feed(_):
        with subprocess.Popen([sys.executable, os.path.abspath(__file__), "--job"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, env=env) as q:
            while (j := next(todo, None)) is not None:
                q.stdin.write(j.encode() + b"\n")
                q.stdin.flush()
                done[j] = pickle.load(q.stdout)                               # 일꾼이 멈추면 여기서 오류가 나 빌드도 멈춤
            q.stdin.close()

    n = int(os.environ.get("MM507_JOBS", "2"))                                 # 한 번에 둘씩(환경 변수로만 늘림)
    with ThreadPoolExecutor(n) as ex:
        list(ex.map(feed, range(n)))
    return done


def check():
    rows, J = [], run_jobs()
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t.replace("-", "빼기 ")))      # noqa: E731
    say_e = {0.0: "", 0.3: "0.3 mm 클 때 ", -0.3: "0.3 mm 작을 때 "}
    (vo, wo, nn), path = J["(_over(), assembly_path())"]
    fg = J["finger_gap()"]
    (vf, nf), pl, kr = J["(flow(), play(), keep_rest())"]
    x0, x1, y0, y1, z1 = extent()
    add("자리: 꼬치가 뒤판 구멍에, 받침과 귀와 꺾인 관이 모두 눕힌 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_B) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y1 <= K.BOARD_Y[1] and y0 >= K.BOARD_Y[0],
        f"받침 꼬치 {'·'.join(H_B)}. 관 축은 가로 {O[0]:g}, 세로 {O[1]:g} mm. 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BOARD_Y[0]:g}~{K.BOARD_Y[1]:g}), 높이 {z1:.0f} mm")
    real, rc = J["reach_all()"]
    a_ = [v for _, v in real]
    add(f"꺾이는 각: 만든 입체를 24쪽으로 기울여 모두 원본의 {BETA0:g}도 이상 가고 멈춤", min(a_) >= BETA0 and max(a_) < 25.0, f"공 가운데가 제자리일 때 {min(a_):.2f}~{max(a_):.2f}도에서 속의 턱에 닿아 멈춤(원본은 양쪽으로 {BETA0:g}도)")
    add(f"꺾이는 각: 윤곽이 0.3 크거나 작고 공 가운데가 틈 안 어디로 비켜나도 {BETA0:g}도 이상", all(v[0] >= BETA0 and v[2] == 27 for v in rc.values()), "세 쪽, 공 가운데 아홉 자리씩: " + ", ".join(f"{say_e[e]}{v[0]:.2f}~{v[1]:.2f}도" for e, v in rc.items()))
    rb = J["robust()"]
    add(f"뽑기 오차: 윤곽 0.3 크거나 작음, 두 반쪽이 0.3 비켜남, 0.2 씩 겹침에서 공이 자리에 들어가고 여덟 쪽으로 {BETA0:g}도 이상 꺾이며 겹침 0", all(q[2] > 0 and q[3] <= TOL_V and q[4] >= BETA0 for q in rb),
        "; ".join(f"윤곽 {e:+.1f} 비켜남 {d:.1f}: 자리의 여유 {r:.2f} mm, 겹침 {v:.4f}, 멈춤 {a:.2f}도" for e, d, r, v, a in rb).replace("+", "더하기 ") + ". 위 반쪽은 볼트를 다 죈 채 원뿔 턱의 틈까지 가장 옆으로 밀린 자리")
    kp = {e: J[f"keep_ball({e})"] for e in E3}
    add("공이 안 빠짐: 곧게, 그리고 여덟 쪽으로 끝까지 꺾인 채 26쪽으로 당겨도 모양이 막음", kp[0.0][0] <= 1.0 and all(v[1] > 0.3 for v in kp.values()), "처음 닿는 거리의 최대와 거기서 0.4 mm 더 갔을 때 막힌 부피의 최소: " + ", ".join(f"{say_e[e]}{v[0]:.2f} mm·{v[1]:.1f} 세제곱 mm({v[2]}번)" for e, v in kp.items()))
    add("공을 막는 부품도 안 빠짐: 소켓 위 반쪽은 볼트가, 볼트는 나사산이 막음", all(v[1] > 0.3 and v[0] <= 1.0 for v in kr.values()), ", ".join(f"{k} {p:.2f} mm·{q:.1f} 세제곱 mm" for k, (p, q) in kr.items()))
    add("헛도는 양: 관을 안 기울이고 옆으로 흔들 때 1.6 mm 아래", pl <= 1.6, f"이쪽 끝에서 저쪽 끝까지 {pl:.2f} mm(공과 소켓의 틈 {GAP:g} mm 씩). 이 한계는 스스로 정한 값")
    add(f"물길이 이어짐: 곧을 때와 열두 쪽으로 끝까지 꺾였을 때 지름 {2 * PROBE:g} 공이 위 관 끝에서 앞 아래 문까지 지나갈 자리가 있음", vf <= TOL_V, f"{nf}자세, 지나간 자취가 부품과 겹친 부피 최대 {vf:.4f}. 길을 잰 것이고, 구슬을 굴리면 멈춤 턱 둘레의 홈에 걸릴 수 있음")
    add("실제 입체끼리 겹침 0(열두 쪽으로 끝까지 꺾는 동안)", vo <= TOL_V, f"{nn}자세 모든 부품·꼬치·뒤판 쌍 겹침 최대 {vo:.4f} 세제곱 mm{('(' + wo + ')') if vo > 1e-6 else ''}. 서로 닿아 있는 짝은 {TOUCH:g} mm 떼어 놓고 봄")
    clr = {"공과 소켓": 2 * GAP, "원뿔 턱": 2 * BOSS_G / math.sqrt(2.0), "볼트와 위 귀의 구멍": 2 * (HOLE_B - R_O), "나사 옆면": 2 * THR}
    add("맞물리는 짝의 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(양쪽 더해 1.2 넘음)", min(clr.values()) > 1.2, ", ".join(f"{k} {v:.2f}" for k, v in clr.items()) + " mm(이쪽저쪽 틈을 더한 값)")
    lk, g = locks(), ball_mass()
    add(f"공이 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(lk.values()) >= LOCK_NEED, f"가장 나쁠 때 {min(lk.values()):.2f}(끝에서 15 mm 아래를 밀 때, 관을 따라 15도 비스듬히, 끝까지 꺾인 채, 윤곽이 0.3 클 때까지)")
    hf = {(u, s): hand_force(u, s) for u in MU for s in SLANTS}
    add("꺾는 손 힘: 관 끝에 1 뉴턴 짐이 걸리고 끝까지 꺾인 채 마찰 0.5 일 때 6.67 뉴턴 아래(비스듬히 밀어도), 마찰 0.77 에서도 9.09 뉴턴 아래", max(v for (u, _), v in hf.items() if u == 0.5) <= HAND / 1.5 and max(hf.values()) <= HAND / 1.1,
        ", ".join(f"마찰 {u} {max(hf[u, s] for s in SLANTS):.2f}" for u in MU) + f" 뉴턴. 공 달린 관의 무게 {g[0]:.0f} g 까지 더함")
    lead = PITCH / (math.pi * (R_O + R_I + THR))
    add("볼트가 저절로 안 풀림: 나사의 비탈보다 마찰이 큼(마찰 0.2 에서도)", 0.2 / math.cos(45 * DEG) > lead, f"비탈 {lead:.3f}, 마찰 0.2 를 45도 옆면에서 본 값 {0.2 / math.cos(45 * DEG):.3f}")
    ro = R_O - (R_I + THR) - 0.6
    add("볼트가 안 벗겨짐: 볼트가 0.3 가늘고 구멍이 0.3 커도 나사산이 걸림", ro > 0.3, f"걸리는 깊이 {ro:.2f} mm(치수대로면 {ro + 0.6:.2f}), 물리는 길이 {BITE:g} mm")
    sr = stress_rows()
    fs = stop_loads()
    add(f"부러지지 않음(한 손 50 뉴턴): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
        f"위 관 끝을 50 뉴턴으로 끝까지 꺾은 채 더 밀면 속의 멈춤 턱이 {fs[0]:.0f}, 소켓 위 반쪽이 옆으로 {fs[1]:.0f}, 위로 {fs[2]:.0f} 뉴턴을 받음. 볼트를 50 뉴턴으로 죄면 {bolt_pull():.0f} 뉴턴으로 당김. 벽 4겹과 위아래 1.2 mm 만 셈. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr))
    ap = anchor_pull()
    add(f"받침 꼬치 {len(H_B)}개가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(한 손 50 뉴턴, 비스듬한 쪽까지 26방향)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap.items()))
    lg = {e: lip_gap(e) for e in E3}
    add(f"끝까지 꺾여도 위 관과 소켓 테 사이가 손가락 틈 {FING_NEED:.1f} mm 이상(윤곽이 0.3 크거나 작고, 공 가운데가 어디로 비켜나고, 한 손 50 뉴턴에 멈춤 턱이 눌려 {GIVE:g}도 더 꺾여도)", min(lg.values()) >= FING_NEED, ", ".join(f"{say_e[e]}{v:.2f}" for e, v in lg.items()) + " mm")
    add(f"손잡이: 위 관 끝 15 mm 를 쥔 손가락(지름 16)이 다른 것과 {FING_NEED:.1f} mm 이상, 볼트 날개를 어느 각에서 쥐든 손가락 자리", fg[0] >= FING_NEED and fg[2] > 1.0, f"가장 가까운 것 {fg[1]} {fg[0]:.1f} mm. 날개의 두 면을 쥔 손가락과 다른 것 사이 {fg[2]:.1f} mm")
    pj = {e: [*J[f"[pinch_side(a, {e}) for a in SIDES]"], J[f"[pinch_flat(FLATS, {e}), pinch_wing({e})]"][0], (J[f"[pinch_flat(FLATS, {e}), pinch_wing({e})]"][1], [[0, 0.0, ""], [0, 0.0, ""]])] for e in E3}
    top = lambda q, i: max(((v, k) for o, _ in q for k, v in o[i].items()), key=lambda t: t[0][0])      # noqa: E731
    say = lambda t: f"{t[1][0]}~{t[1][1]} {t[0][0]:.1f} 뉴턴(벌어진 각 {t[0][1]:.0f}도)"      # noqa: E731
    gn = [(sum(g_[i][0] for q in pj.values() for _, g_ in q), max(g_[i][1] for q in pj.values() for _, g_ in q)) for i in (0, 1)]
    add(f"손가락 끼임(공통 셈, 점마다, 앞면 높이가 막아 준다고 안 봄): 지름 16 이 12 까지, 가는 손가락(지름 10)이 7.5 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 둘레로 0.3 mm 크거나 작아도", all(len(q) == len(SIDES) + 2 and all(v[0] < PINCH_LIM for o, _ in q for w in o for v in w.values()) for q in pj.values()),
        "가장 센 것, 지름 16: " + "; ".join(say_e[e] + say(top(q, 0)) for e, q in pj.items()) + ". 가는 손가락: " + "; ".join(say_e[e] + say(top(q, 1)) for e, q in pj.items()) + f". 관 축을 지나는 세로 단면 {len(SIDES)}쪽(공 가운데 다섯 자리씩 끝에서 끝까지), 가로 단면 {sum(z >= tube_low() for z in FLATS)}높이 {len(FLAT_SIDES)}쪽, 볼트 날개 한 바퀴 반을 봄. "
        + (f"평면 셈이 26 뉴턴을 넘은 자리 가운데 지름 16 에서 {gn[0][0]}곳({gn[0][1]:.1f} 뉴턴까지), 가는 손가락에서 {gn[1][0]}곳({gn[1][1]:.1f} 뉴턴까지)은 눌린 손가락 굵기의 공(지름 12, 7.5)이 둘레 1.5 mm 안 어디서도 실제 입체의 두 몸에 함께 닿지 못해 뺌" if gn[0][0] + gn[1][0] else "뺀 자리 없음"))
    nip = {"볼트 머리와 귀(볼트가 다 풀릴 때)": BITE, "두 소켓 반쪽 사이": BITE}
    add("볼트로 여닫는 틈에는 손가락이 못 들어감: 가장 벌어져도 10 mm 아래(윤곽이 0.3 씩 작아도)", max(nip.values()) + 0.6 < 10.0, ", ".join(f"{k} {v:.1f}" for k, v in nip.items()) + " mm")
    sn = seen()
    add("요점이 보임: 앞에서 볼 때 공, 소켓 속의 공, 위 관이 저마다 50퍼센트 이상 안 가림(곧게 앞에서, 35도 내려다볼 때, 끝까지 꺾인 어느 쪽에서나)", min(v[0] for q in sn.values() for v in q.values()) >= 0.5,
        "; ".join(("곧게 앞에서 " if el == 0 else f"{el:.0f}도 내려다볼 때 ") + ", ".join(f"{k} 평균 {100 * v[1]:.0f}(가장 가려질 때 {100 * v[0]:.0f})퍼센트" for k, v in q.items()) for el, q in sn.items()) + f". 공 겉에 세로로 {MARK_N}줄, 둘레로 한 줄 얕은 금(깊이 {MARK_D:g} mm)이 있어 구르는 것이 보임")
    w = max(v for _, v in path)
    add("조립 순서대로 끼울 때 걸리는 데 없음: 소켓이 두 쪽이라 공을 눌러 끼우지 않음", w <= TOL_V, f"{len(path)}가지를 위에서 1 mm 씩 옮겨 넣고 볼트는 나사를 따라 돌려 끼움: 겹침 최대 {w:.4f} 세제곱 mm. 끼울 때 휘는 살이 없음")
    wl = walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(v[0] for v in wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} " + (f"{wl[p['file']][0]:.2f}" if wl[p["file"]][0] < 90 else "안쪽 구멍 없음") for p in PARTS))
    add("꼬치 길이 5 mm 단위·15 이상, 받침 꼬치가 뒤판 뒷면과 받침 발 윗면에 나란함", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T and SK_BACK + SK_AN == Z_BASE and RINGS == {2: 0, 4: 0}, f"{CUT_TXT}. 꼭 맞는 구멍이 꼬치를 붙듦. 멈춤 고리는 쓰지 않음")
    msgs, ok = [], True
    for p in PARTS:
        q = p["make"]()
        b, tm = q.bounding_box(), K.to_mesh(q)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt_ = _watertight(q)
        ok = ok and wt_ and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(q.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt_ else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    T = GUIDE["steps"]
    cut = sorted((int(p), int(q)) for p, q in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = {int(x) for t_ in T[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)}
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"] for q in SKEWERS} and 5 <= len(T) <= 9 and re.findall(r"\b[A-U]\d+\b", T[1]) == list(H_B) and B_TXT == BETA0
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침": ("#fde3c4", "#b45309"), "공과 위 관": ("#fde047", "#a16207"), "소켓 위 반쪽": ("#93c5fd", "#1e40af"), "왼쪽 나비 볼트": ("#fca5a5", "#b91c1c"), "오른쪽 나비 볼트": ("#fca5a5", "#b91c1c")}


def top_proj(m):
    """위에서 본 윤곽(투영할 때 생기는 실금은 메움)"""
    g = K.D.man_plan(m).buffer(0.4).buffer(-0.4).simplify(0.03)
    return unary_union([Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 4.0]) for p in getattr(g, "geoms", [g])])


def front_proj(m):
    """앞에서 곧게 본 윤곽(가로, 책상에서 잰 높이)"""
    return top_proj(m.rotate((-90.0, 0.0, 0.0)))


def tilt_dial(f, cx, cy, R, stops, orig, amax):
    """꺾이는 각을 쪽마다 그린 둥근 그림: 가운데가 곧게 선 자리, 노란 넓이가 꺾이는 데까지"""
    pt = lambda a, r: (cx + r * math.cos(a * DEG), cy - r * math.sin(a * DEG))      # noqa: E731
    f.raw(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{R:.1f}" fill="#ffffff" stroke="#94a3b8" stroke-width="1"/>')
    p = " ".join(f"{x:.1f},{y:.1f}" for x, y in (pt(a, R * s / amax) for a, s in stops))
    f.raw(f'<polygon points="{p}" fill="#fde68a" fill-opacity="0.7" stroke="#b45309" stroke-width="2"/>')
    for g in (5, 10):
        f.raw(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{R * g / amax:.1f}" fill="none" stroke="#cbd5e1" stroke-width="1"/>')
        f.text(cx + 3, cy - R * g / amax - 3, f"{g}도", "s", "start", px=True)
    f.raw(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{R * orig / amax:.1f}" fill="none" stroke="#dc2626" stroke-width="1.8" stroke-dasharray="6 4"/>')
    f.raw(f'<line x1="{cx - R:.1f}" y1="{cy:.1f}" x2="{cx + R:.1f}" y2="{cy:.1f}" stroke="#94a3b8" stroke-width="0.8"/><line x1="{cx:.1f}" y1="{cy - R:.1f}" x2="{cx:.1f}" y2="{cy + R:.1f}" stroke="#94a3b8" stroke-width="0.8"/><circle cx="{cx:.1f}" cy="{cy:.1f}" r="3" fill="#111827"/>')
    for x, y, t, an in ((cx + R + 10, cy + 5, "오른쪽", "start"), (cx - R - 10, cy + 5, "왼쪽", "end"), (cx, cy - R - 10, "뒤쪽", "middle"), (cx, cy + R + 20, "앞쪽", "middle")):
        f.text(x, y, t, "s", an, px=True)


def section(a=0.0):
    """관 축을 지나 귀를 따라 자른 면(가로, 책상에서 잰 높이)"""
    up = lambda g: affinity.translate(g, 0.0, ZC)                             # noqa: E731
    d = {"받침": up(upright_cut(base_local(), a)), "소켓 위 반쪽": up(upright_cut(top_local(), a))}
    d.update({k: up(upright_cut(bolt_up(s), a)) for k, s in BOLTS.items()})
    return d, lambda b: up(affinity.rotate(ball_cut(), -b, origin=(0, 0)))


def mark_lines(b, cover):
    """앞에서 보이는 공 겉의 금(오른쪽으로 b 도 꺾인 자리, 가로와 책상에서 잰 높이). cover 에 가린 곳은 뺌"""
    lo, hi, ring = MARK_LAT
    lines = [[(math.cos(t * DEG) * math.cos(a * DEG), math.cos(t * DEG) * math.sin(a * DEG), math.sin(t * DEG)) for t in np.arange(lo, hi + 0.1, 2.0)] for a in np.arange(MARK_N) * 360.0 / MARK_N + 180.0 / MARK_N]
    lines.append([(math.cos(ring * DEG) * math.cos(a * DEG), math.cos(ring * DEG) * math.sin(a * DEG), math.sin(ring * DEG)) for a in range(0, 361, 4)])
    out, c, s = [], math.cos(b * DEG), math.sin(b * DEG)
    for q in lines:
        run = [(RB * (x * c + z * s) + O[0], RB * (z * c - x * s) + ZC) if y < -0.02 else None for x, y, z in q]
        for on, g in itertools.groupby(run, key=lambda v: v is not None):
            g = list(g)
            if on and len(g) > 1:
                w = LineString(g).buffer(0.45).difference(cover.buffer(0.2))
                out += [p for p in getattr(w, "geoms", [w]) if not p.is_empty and p.area > 0.5]
    return out


def draw_assembly():
    f = K.Fig(1400, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 가운데를 자른 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "뒤판을 책상에 눕혀 쓰므로 관이 위로 서요. 위 관이 오른쪽으로 꺾인 모습이에요", "s", "start", px=True)
    d, S = all_solids(B_SHOW, A_SHOW), 2.75
    half = lambda m: m.trim_by_plane((0.0, -1.0, 0.0), -O[1])                  # noqa: E731  앞쪽 절반
    f.at(350, 560, S)
    f.path(box(K.BOARD_X[0], -K.BOARD_T, K.BOARD_X[1], 0.0), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(front_proj(d["받침"]), *COL["받침"], 0.9)
    f.path(front_proj(d["공과 위 관"]), *COL["공과 위 관"], 0.9)
    f.path(front_proj(half(d["받침"])), *COL["받침"], 0.9)
    f.path(front_proj(half(d["소켓 위 반쪽"])), *COL["소켓 위 반쪽"], 0.9)
    for g in mark_lines(B_SHOW, unary_union([front_proj(half(d[k])) for k in ("받침", "소켓 위 반쪽")])):
        f.path(g, COL["공과 위 관"][1], COL["공과 위 관"][1], 0.3)
    for k in BOLTS:
        f.path(front_proj(d[k]), *COL[k], 0.9)
    f.label(LUP * math.sin(B_SHOW * DEG) + 4, ZC + LUP * 0.9, 70, 160, "위 관", "start")
    f.label(-14, ZC + RB - 4, -62, 140, "공", "end")
    f.label(-40, ZC + 22, -78, 118, "소켓 위 반쪽", "end")
    f.label(-XB, ZC + EAR_T + 6, -92, 106, "나비 볼트", "end")
    f.label(18, ZC - 14, 70, 44, "공에 파인 금", "start")
    f.label(-RP, 24, -70, 40, "아래 관", "end")
    f.label(0, 12, 40, 30, "물이 나가는 문", "start")
    f.at(1040, 560, S)
    cut, ball = section()
    f.path(box(K.BOARD_X[0], -K.BOARD_T, K.BOARD_X[1], 0.0), "#e8d3b0", "#9a7b4f", 1.0)
    for k in ("받침", "소켓 위 반쪽", *BOLTS):
        f.path(cut[k], *COL[k], 0.9)
    f.path(ball(0.0), "none", "#94a3b8", 1.0, 0.8)
    f.path(ball(B_SHOW), *COL["공과 위 관"], 0.9)
    a, b = ledge_face()
    f.label(a[0], a[1] + ZC, 88, 34, "속의 멈춤 턱", "start")
    f.label(-RS * math.cos(LAT_L * DEG), RS * math.sin(LAT_L * DEG) + ZC + 2, -72, 132, "소켓 테", "end")
    f.label(-(BOSS + BOSS_H) - XB + 3, ZC + 1.5, -100, 56, "원뿔 턱", "middle")
    f.label(0, ZC, 92, 140, "빈 공 속으로 물길이 이어져요", "middle")
    f.text(1040, 640, "회색 선은 곧게 선 때예요", "s", "middle", px=True)
    tilt_dial(f, 250, 800, 88, [(a_, stop_ang()) for a_ in range(0, 360, 5)], BETA0, 20.0)
    for i, t in enumerate(("위에서 내려다본 꺾이는 넓이예요. 가운데가 곧게 선 자리예요.", "노란 넓이의 가장자리에서 속의 턱에 닿아 멈춰요.", f"빨간 점선은 3D 설계에서 꺾이는 {BETA0:g}도예요.", "공이 둥글어서 어느 쪽으로든 똑같이 꺾여요.")):
        f.text(430, 765 + 24 * i, t, "s", "start", px=True)
    K.notes(f, 935, ["● 공 속과 소켓 속의 턱이 먼저 닿아서, 끝까지 꺾여도 위 관과 소켓 테 사이에 손가락 하나가 넉넉히 들어갈 자리가 남아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1050, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.2

    def show(m, cx, cy, title, lines=(), s=S):
        b = m.bounding_box()
        m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0.0))
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(top_proj(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 6.0 if b[5] > 30 else 2.0):
            g.path(K.D.man_slice(m, float(z)).simplify(0.03), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 6 * (s - S) + 15 * i, tx, "s", "middle", px=True)

    show(base_make(), 270, 270, "받침", [f"소켓 안쪽 반지름 {RS:.0f}, 아래 관 바깥 반지름 {RP:g}"])
    show(top_make(), 760, 210, "소켓 위 반쪽", [f"볼트 구멍 사이 {2 * XB:g}, 바깥 반지름 {RO:.0f}"])
    show(ball_make(), 270, 660, "공 달린 위 관", [f"공 반지름 {RB:g}, 위 관 구멍 지름 {2 * BORE_U:g}"])
    show(bolt_make(), 760, 640, "나비 볼트(두 배로 크게)", [f"나사 바깥지름 {2 * R_O:g}, 나사 한 바퀴에 {PITCH:g}"], 2 * S)
    K.notes(g, 845, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    d, t = ({k: top_proj(m) for k, m in all_solids(b, 0.0).items()} for b in (0.0, B_SHOW))
    hs, bolts, x, y = list(H_B), [d[k] for k in BOLTS], *O
    ring_ = circ(LUP * math.sin(B_SHOW * DEG) + 0.6, O).difference(circ(LUP * math.sin(B_SHOW * DEG) - 0.6, O))
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[d["받침"]], sk=hs, stack=[("뒤판", K.BOARD_T, "board"), ("받침 발", Z_BASE, "new")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 받침 발)"),
        dict(cap=T[2], new=[d["공과 위 관"]], old=[d["받침"]], sk_old=hs),
        dict(cap=T[3], new=[d["소켓 위 반쪽"]], old=[d["받침"], d["공과 위 관"]], sk_old=hs),
        dict(cap=T[4], new=bolts, old=[d["받침"], d["공과 위 관"], d["소켓 위 반쪽"]], sk_old=hs, spin=[(x + s * XB, y, 19, 150, 30) for s in (-1, 1)]),
        dict(cap=T[5], new=[circ(RT, (x + LUP * math.sin(B_SHOW * DEG), y))], old=[d["받침"], t["공과 위 관"], d["소켓 위 반쪽"], *bolts], sk_old=hs, arrows=[(x + 40, y, x + 62, y), (x - 40, y, x - 62, y), (x, y + 40, x, y + 62), (x, y - 40, x, y - 62)]),
        dict(cap=T[6], new=[ring_, circ(RT, (x + LUP * math.sin(B_SHOW * DEG), y))], old=[d["받침"], d["소켓 위 반쪽"], *bolts], sk_old=hs, spin=[(x, y, 38, 20, 320)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 책상에 눕힌 뒤판을 위에서 본 모습이에요. 그림 아래쪽이 몸 쪽이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers()
    pr = lambda f_, m: dict(kind="print", file=f"249-{f_}.stl", solid=m)      # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    bent = lambda a, k: on_o(ball_at(B_SHOW, a, m=ball_local().scale((k, k, k))))      # noqa: E731  앞 자리의 공과 면이 겹쳐 얼룩지지 않게 그림에서만 아주 조금 키움
    return dict(turn=0, view=dict(az=22, el=-20, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"]), *(sk(SK_AN, h, st[f"받침 꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[pr("ball", mv["공과 위 관"])]),
        dict(text=T[3], add=[pr("top", st["소켓 위 반쪽"])]),
        dict(text=T[4], add=[pr("bolt", st[k]) for k in BOLTS]),
        dict(text=T[5] + " 옅은 그림은 곧게 섰을 때예요.", add=[pr("ball", bent(0.0, 1.003))]),
        dict(text=T[6] + " 옅은 그림은 지나온 자리예요.", add=[pr("ball", bent(225.0, 1.006))]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    for line in sys.stdin.buffer:                                             # 한 줄에 셈 하나, 답은 이어서 내보냄
        sys.stdout.buffer.write(pickle.dumps(eval(line.decode())))
        sys.stdout.buffer.flush()
