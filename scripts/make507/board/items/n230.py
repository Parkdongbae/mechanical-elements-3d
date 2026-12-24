# 230 데드 포인트를 피하는 연결봉 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m230.ts, 설계표 docs/mm507-sheets/230.md.
# 원문: Circular motion into ditto. The connecting-rods are so arranged that when one pair of connected links is over the dead point, or at the extremity of its stroke,
#   the other is at right angles; continuous motion is thus insured without a fly-wheel.
#   연결봉 두 쌍이 90도 어긋나 있어, 한 쌍이 사점(데드 포인트)에 있을 때 다른 쌍이 직각으로 힘을 전한다. 그래서 플라이휠 없이도 계속 돈다.
#
# 원본 비율 그대로(1 단위 = 96.7 mm): 크랭크 0.30 -> 29, 두 축 사이와 연결봉 1.50 -> 145, 앞 쌍과 뒤 쌍이 90도, 두 축은 1:1. 앞뒤 순서(뒤 연결봉 · 뒤 크랭크 · 베어링 · 원판 · 앞 연결봉)도 그대로.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 두 축을 옆으로 나란히 놓음(크게 만들려고. 크랭크가 작으면 거칠게 뽑혔을 때 축 마찰을 못 이김), 뒤 크랭크 팔을 둥근 원판으로(팔과 연결봉이 가위처럼 엇갈리는 자리를 없앰),
#   기둥 하나 대신 틀, 연결봉을 넓게(가운데를 잡아당겨도 안 부러지게), 두 원판에 같은 자리로 둥근 줄 창(뒤 연결봉이 앞에서 보이게. 손가락은 못 들어가는 폭), 손잡이는 앞 핀과 한 몸.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 뒤 연결봉 0.4~7.4 · 뒤 원판 7.8~18.4(핀은 0.8 까지) · 틀 18.6~26.5(통 34.6 까지) · 앞 원판 26.8~37.4(가운데가 뒤에서 34.8 까지 우묵) · 앞 연결봉 37.7~44.7 · 손잡이 45.0~60
# 각: f = 손잡이가 달린 앞 핀의 각(도, 반시계 +, 0 이면 오른쪽). 뒤 핀은 f + 90. 앞 원판의 굴대가 틀의 통을 지나 뒤 원판의 네모 구멍에 박히고, 옆에서 꽂은 꼬치가 잠금.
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

NO = 230
NAME = "데드 포인트를 피하는 연결봉"
MODEL = "m230"
DEG = math.pi / 180

# ═════════════════ 원본 값(m230.ts) ═════════════════
M_CR, M_LEN, M_DISC, M_DEAD = 0.30, 1.50, 0.42, 0.17
CR, D = 29.0, 145.0                               # 크랭크 반지름, 두 축 사이 = 연결봉 길이
SC = D / M_LEN                                    # mm / 단위
YC = 95.0
O1, O2 = (-D / 2, YC), (D / 2, YC)                # 손잡이가 달린 왼쪽 축, 오른쪽 축
PEG_X, PEG_Y = (100, 80, 60), (30.0, 160.0)
H_LEG = tuple(K.name_of(float(s * x), y) for y in PEG_Y for s in (-1, 1) for x in (PEG_X if s < 0 else PEG_X[::-1]))

# ═════════════════ 앞뒤(z) ═════════════════
RT = 7.0                                          # 연결봉 두께
WT = 10.6                                         # 원판 두께: 옆 꼬치 구멍(지붕 있는 물방울 꼴) 아래위로 살 2 mm
RW0 = 7.8
RW1 = RW0 + WT
PINB0 = 0.8                                       # 뒤 핀의 끝
RR0 = 0.4                                         # 뒤 연결봉(뒤판과 뒤 원판 사이에서 0.4 씩 놂)
FR0, FR1 = 18.6, 26.5
SLV = 34.6                                        # 틀 가운데 통의 앞끝
FW0 = 26.8
FW1 = FW0 + WT
REC = FW1 - 2.6                                   # 앞 원판의 우묵한 자리 바닥
RF0 = FW1 + 0.3
KN0, KN1, CAP1 = RF0 + RT + 0.3, 60.0, 51.0       # 손잡이, 마개
SK_LEG, SK_REAR, SK_FRONT, SK_BACK = 35, 45, 20, -8.8
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.2                                         # 굴대 구멍의 틈(한쪽)
RB = 6.3                                          # 굴대 반지름
RP, RH = 5.5, 6.5                                 # 네 핀의 반지름, 연결봉 구멍의 반지름
GAP = RH - RP                                     # 핀과 연결봉 구멍 사이(한쪽)
ROD_W = (16.0, 58.0, 6.6)                         # 연결봉의 긴 창(가운데에서 잰 두 끝, 폭): 가벼워지고 뒤가 비침. 손가락은 못 들어감
HW = 12.3                                         # 연결봉의 반폭
R = 36.8                                          # 원판: 손잡이 끝 네모 구멍의 바깥에 살이 남는 만큼
KR = 7.5                                          # 손잡이 반지름
SQ, SQT = 12.0, 10.6                              # 굴대 끝의 네모, 손잡이 끝의 네모(모서리는 둥글게 깎임)
PLG = 6.1                                         # 손잡이 끝 네모의 모서리 반지름: 연결봉 구멍은 지나가고 핀보다 조금 굵음
KEY = 8.5                                         # 굴대 네모의 한 모서리를 더 깎은 자리(x + y): 한 가지로만 끼워짐
SQC = 0.1                                         # 네모 구멍의 틈(한쪽)
BORE = 2.8                                        # 굴대와 손잡이 속 구멍의 반지름: 둘레에도 벽 4겹이 생겨 꽉 참
SLVR, RECR = 9.4, 10.2                            # 틀 가운데 통의 바깥, 앞 원판의 우묵한 자리
BAR = 10.0                                        # 틀 세로 막대의 반폭
RINGS_W = ((12.3, 18.8), (20.95, 27.0), (30.3, 34.4))      # 두 원판의 둥근 줄 창(안쪽, 바깥쪽 반지름). 폭 6.6 이하라 손가락이 못 들어감
RIBS = ((19.875, 2.15), (28.65, 3.3), (35.6, 2.4))   # 창 사이의 둥근 살(가운데 반지름, 폭)
SPOKE, PAD0, PAD90 = 4.0, 5.2, 6.2                # 45도마다 곧은 살의 폭, 앞 핀 쪽과 뒤 핀 쪽 굵은 살의 반폭
DRI, DR = 26.2, 30.6                              # 틀에서 두 원판 사이에 낀 둥근 테(안, 바깥): 원판을 앞으로 비틀어 당겨도 가운데 둥근 살이 여기 걸려 굴대가 안 꺾임
TIE_F = 11.0                                       # 그 테를 가운데와 잇는 좌우 살의 폭
YR0, YR1, XR = 57.0, 71.0, 107.0                  # 틀 가로 막대의 안쪽·바깥쪽(가운데 줄에서), 좌우 끝
XE_F = 36.2                                       # 짧은 꼬치의 바깥 끝
XH_F = XE_F - SK_FRONT - 0.3                                       # 앞 원판 옆 꼬치 구멍의 막힌 끝
NOT_R = 4.85                                      # 긴 꼬치가 굴대 끝의 옆구리를 파고드는 골의 바닥(축에서). 가운데를 뚫으면 굴대 끝이 약해짐
OFF_R = NOT_R + K.FIT_D / 2                       # 긴 꼬치가 축에서 비켜난 거리(뒤 핀의 반대쪽)
PKT = 6.5                                         # 뒤 원판에서 골 둘레를 뒤쪽으로 틔운 자리의 반폭: 꼬치 구멍과 네모 구멍 사이에 종잇장 같은 살이 안 남음
XE_R = 35.7                                       # 긴 꼬치의 바깥 끝
XH_R = XE_R - SK_REAR - 0.3                       # 뒤 원판 옆 꼬치 구멍의 막힌 끝
WALL, SKIN = 1.6, 1.2                             # 벽 4겹, 위아래 면: 속 채움은 힘을 받는다고 치지 않음

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
FAT = ((0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3), (0.2, -0.2), (-0.2, 0.2))      # 뽑기 오차: (모든 윤곽이 한쪽으로 통통한 양, 두 축 사이가 멀어진 양)
TOL_V = 0.01
Z_HAND = KN1 - FING_L / 2
ZRR, ZRF = RR0 + RT / 2, RF0 + RT / 2             # 두 연결봉 두께의 가운데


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


def teardrop(cx, cy, r, up=(0.0, -1.0)):
    """둥근 구멍에 up 쪽으로 45도 지붕을 얹은 것(눕혀 뽑아도 뜬 면이 없게). GLM 이 짠 것을 줄여 씀"""
    t = r / math.sqrt(2.0)
    roof = Polygon([(cx - t, cy + t), (cx + t, cy + t), (cx, cy + 2 * t)])
    return circ(r, (cx, cy), 32).union(affinity.rotate(roof, math.degrees(math.atan2(up[1], up[0])) - 90.0, origin=(cx, cy))).buffer(0)


def put(g, a, c):
    """윤곽을 a 도 돌려 c 로 옮김"""
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def world(a, r, c):
    return c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG)


# ═════════════════ 앞모습 윤곽 ═════════════════
@lru_cache(None)
def rod_plan(e=0.0):
    """연결봉(가운데가 원점). e: 통통하게 뽑힌 양"""
    g = LineString([(-D / 2, 0.0), (D / 2, 0.0)]).buffer(HW + e, 64)
    a, b, w = ROD_W
    slot = [LineString([(s * (a + w / 2), 0.0), (s * (b - w / 2), 0.0)]).buffer(w / 2 - e, 32) for s in (1, -1)]
    return g.difference(unary_union([circ(RH - e, (s * D / 2, 0.0)) for s in (1, -1)] + slot))


def tail_plan(e=0.0):
    """굴대 끝: 네모를 굴대 둘레로 깎고 한 모서리를 더 깎음"""
    h = SQ / 2 + e
    return box(-h, -h, h, h).intersection(circ(RB + e)).intersection(Polygon([(-20, -20), (KEY + 1.4 * e + 20, -20), (-20, KEY + 1.4 * e + 20)]))


def plug_plan(e=0.0):
    """손잡이·마개의 끝"""
    h = SQT / 2 + e
    return box(-h, -h, h, h).intersection(circ(PLG + e))


@lru_cache(None)
def frame_outer():
    """틀의 앞모습(원판 뒤에 숨은 창은 메운 것)"""
    g = unary_union([box(-XR, YC + s * YR0, XR, YC + s * YR1) for s in (1, -1)] + [box(c[0] - BAR, YC - YR0 - 1, c[0] + BAR, YC + YR0 + 1).union(circ(DR, c)) for c in (O1, O2)])
    g = g.buffer(-3.0, 24).buffer(3.0, 24).buffer(4.0, 24).buffer(-4.0, 24)              # 바깥 모서리와 안쪽 구석을 둥글림
    return g.simplify(0.003)


@lru_cache(None)
def frame_plan():
    hole = circ(DRI).difference(unary_union([box(-BAR, -DR, BAR, DR), box(-DR, -TIE_F / 2, DR, TIE_F / 2), circ(SLVR + 1.0)])).buffer(-1.5, 16).buffer(1.5, 16)
    return frame_outer().difference(unary_union([affinity.translate(hole, *c) for c in (O1, O2)])).simplify(0.003)


@lru_cache(None)
def disc_holes():
    """두 원판에 같은 자리로 뚫는 둥근 줄 창(원판 좌표, 앞 핀이 +x, 뒤 핀이 +y). 핀·네모 구멍·옆 꼬치 둘레는 막힌 채로 둠"""
    low = -OFF_R - K.FIT_D / 2 - 2.1                                                     # 긴 꼬치 구멍 바깥 살까지
    keep = [LineString([(0.0, 0.0), world(a, R + 5, (0.0, 0.0))]).buffer(SPOKE / 2, cap_style="flat") for a in range(0, 360, 45)]
    keep += [box(0.0, -PAD0, R + 5, PAD0), box(XH_R - 2.1, low, R + 5, 0.0), circ(8.6, (CR, 0.0)), box(-PAD90, 0.0, PAD90, R + 5), circ(9.0, (0.0, CR))]
    return unary_union([circ(b).difference(circ(a)) for a, b in RINGS_W]).difference(unary_union(keep)).buffer(-1.0, 8).buffer(1.0, 8).simplify(0.003)


def disc_plan():
    return circ(R).difference(disc_holes())


@lru_cache(None)
def rail_plan():
    return box(-XR, -(YR1 - YR0) / 2, XR, (YR1 - YR0) / 2).buffer(-3.0, 24).buffer(3.0, 24).simplify(0.003)


# ═════════════════ 입체 ═════════════════
def side_hole(x0, x1, z, y=0.0):
    """원판 옆에서 가운데로 뚫은 꼬치 구멍(+x 쪽으로 열림). 뽑을 때 위가 되는 뒤쪽으로 45도 지붕"""
    g = teardrop(y, z, K.FIT_D / 2, (0.0, -1.0))
    return K.prism(g, x0, x1).transform([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


ZH_F = FW1 - 2.0 - K.FIT_D / 2                    # 옆 꼬치 구멍의 높이(앞 원판, 뒤 원판)
ZH_R = RW1 - 2.0 - K.FIT_D / 2
ZH_MID = (RW0 + RW1) / 2


@lru_cache(None)
def marks():
    """앞 원판 앞면의 골(원판 좌표, 앞 핀이 +x): 앞 핀 쪽 두 줄, 뒤 핀 쪽 한 줄, 뒤 핀이 있는 자리의 고리"""
    w = 0.9
    return [box(6.0, y - w, CR - 8.5, y + w) for y in (2.2, -2.2)] + [box(-w, 6.0, w, CR - 7.2), circ(5.0, (0.0, CR)).difference(circ(3.2, (0.0, CR)))]


@lru_cache(None)
def front_local():
    """앞 원판 + 굴대. 앞면을 바닥에 놓고 뽑음"""
    m = mf.Manifold.batch_hull([_cyl(R - 0.4, FW1 - 0.1, FW1, n=192), _cyl(R, FW1 - 0.5, FW1 - 0.4, n=192)]) + _cyl(R, FW0, FW1 - 0.45, n=192) - _cyl(RECR, FW0 - 1, REC)
    m = m + _cyl(RB, RW1, REC + 0.01) + _cone(RB, RB + 0.4, REC - 0.4, REC + 0.01) + K.prism(tail_plan(), RW0 + 0.2, RW1 + 0.01)
    m = m - _cyl(BORE, RW0 - 1, FW1 + 1, n=48) - K.prism(affinity.translate(plug_plan(SQC), CR, 0.0), FW0 - 1, FW1 + 1)
    m = m - side_hole(XH_F, R + 5, ZH_F) - side_hole(-20.0, 20.0, ZH_R, -OFF_R)
    for g in marks()[:-1]:                                                               # 앞면의 골(세모 골이라 뜬 면이 없음)
        x0, y0, x1, y1 = g.bounds
        m = m - mf.Manifold.batch_hull([K.prism(g.buffer(0.05, join_style=2), FW1 + 0.049, FW1 + 0.05), K.prism(box(x0 + 0.89, y0 + 0.89, x1 - 0.89, y1 - 0.89), FW1 - 0.89, FW1 - 0.889)])
    m = m - K.prism(disc_holes(), FW0 - 1, FW1 + 1)
    ring = _cone(4.1, 5.05, FW1 - 0.9, FW1 + 0.05, 0.0, CR) - _cone(4.101, 3.15, FW1 - 0.901, FW1 + 0.051, 0.0, CR)
    m = m - ring
    return tidy(m)


@lru_cache(None)
def rear_local(e=0.0):
    """뒤 원판 + 뒤 핀(앞 핀에서 반시계로 90도). 앞면을 바닥에 놓고 뽑음"""
    m = _cyl(R, RW0, RW1, n=192) + _cyl(RP + e, PINB0 + 0.5, RW0 + 0.01, 0.0, CR) + _cone(RP + e - 0.5, RP + e, PINB0, PINB0 + 0.501, 0.0, CR)
    m = m - K.prism(box(-PKT, -OFF_R - 1.0, PKT, -4.0), RW0 - 1, ZH_R + K.FIT_D / 2)
    return tidy(m - K.prism(disc_holes(), RW0 - 1, RW1 + 1) - K.prism(tail_plan(SQC), RW0 - 1, RW1 + 1) - side_hole(XH_R, R + 5, ZH_R, -OFF_R))


@lru_cache(None)
def plug_local(top=KN1, e=0.0):
    """손잡이(또는 마개): 굵은 통 + 앞 핀 + 네모 끝. 굵은 통을 바닥에 놓고 뽑음. 원점은 앞 핀의 가운데"""
    m = _cyl(KR, KN0, top - 0.8) + _cone(KR, KR - 0.8, top - 0.801, top) + _cyl(RP + e, FW1 + 0.1, KN0 + 0.01) + K.prism(plug_plan(), FW0 + 0.3, FW1 - 0.6)
    m = m + mf.Manifold.batch_hull([K.prism(plug_plan(), FW1 - 0.62, FW1 - 0.61), K.prism(plug_plan().intersection(circ(RP)), FW1 + 0.1, FW1 + 0.11)])
    return tidy(m - _cyl(BORE, FW1 + 2.0, top + 1, n=48) - _cone(0.05, BORE, FW1 + 2.05 - BORE, FW1 + 2.001, n=48) - side_hole(-20.0, 20.0, ZH_F))


@lru_cache(None)
def rod_local(e=0.0):
    return tidy(K.prism(rod_plan(e), 0.0, RT))


@lru_cache(None)
def frame_asm():
    """틀: 가로 막대 둘 + 세로 막대 둘 + 앞으로 나온 통 둘. 뒷면을 바닥에 놓고 뽑음"""
    m = K.prism(frame_plan(), FR0, FR1)
    for c in (O1, O2):
        m = m + _cyl(SLVR, FR1 - 0.01, SLV, *c) - _cyl(RB + CLR, FR0 - 1, SLV + 1, *c) - _cone(RB + CLR + 0.6, RB + CLR, FR0 - 0.01, FR0 + 0.6, *c)
        m = m - _cone(RB + CLR, RB + CLR + 0.5, SLV - 0.5, SLV + 0.001, *c)
    for h in H_LEG:
        m = m - _cyl(K.FIT_D / 2, FR0 - 1, FR1 + 1, *K.hole(h), 48)
    return tidy(m)


@lru_cache(None)
def rail_local():
    """받침대(가운데가 원점): 앞쪽 5 mm 만 꼬치를 꼭 묾"""
    m = K.prism(rail_plan(), 0.0, FR0)
    for s, x in itertools.product((1, -1), PEG_X):
        x, y = float(s * x), PEG_OFF
        m = m - _cyl(K.TURN_D / 2, -1.0, FR0 - 5.0, x, y, 48) - _cone(K.TURN_D / 2, K.FIT_D / 2, FR0 - 5.01, FR0 - 4.5, x, y, 48) - _cyl(K.FIT_D / 2, FR0 - 4.6, FR0 + 1, x, y, 48)
    return tidy(m)


PEG_OFF = PEG_Y[1] - YC - (YR0 + YR1) / 2         # 받침대 가운데 줄에서 꼬치 줄까지(위 받침대 기준, 아래는 뒤집어 놓음)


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
    ym = (YR0 + YR1) / 2
    d = {"틀": frame_asm(), "위 받침대": rail_local().translate((0.0, YC + ym, 0.0)), "아래 받침대": rail_local().rotate((0.0, 0.0, 180.0)).translate((0.0, YC - ym, 0.0))}
    for i, h in enumerate(H_LEG):
        d[f"틀 꼬치 {i + 1}"] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_LEG)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def bar_x(x0, x1, z, y=0.0):
    return _cyl(K.SKEWER_D / 2, x0, x1, n=32).rotate((0.0, 90.0, 0.0)).translate((0.0, y, z))


def rotor(f, c, side, e=0.0):
    """한 축에 붙어 함께 도는 것들"""
    at_ = lambda m: m.rotate((0.0, 0.0, f % 360.0)).translate((*c, 0.0))                  # noqa: E731
    top, nm = (KN1, "손잡이") if side == "왼쪽" else (CAP1, "마개")
    return {f"{side} 앞 원판": at_(front_local()), f"{side} 뒤 원판": at_(rear_local(e)), nm: at_(plug_local(top, e).translate((CR, 0.0, 0.0))),
            f"{side} 긴 꼬치": at_(bar_x(XE_R - SK_REAR, XE_R, ZH_R, -OFF_R)), f"{side} 짧은 꼬치": at_(bar_x(XE_F - SK_FRONT, XE_F, ZH_F))}


def rod_between(p, q, z, e=0.0):
    """두 핀의 가운데를 잇는 줄에 놓은 연결봉"""
    return rod_local(e).rotate((0.0, 0.0, math.degrees(math.atan2(q[1] - p[1], q[0] - p[0])))).translate(((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z))


def movers(f, f2=None, e=0.0, dp=0.0):
    f2 = f if f2 is None else f2
    a, b = (O1[0] - dp / 2, YC), (O2[0] + dp / 2, YC)
    return {**rotor(f, a, "왼쪽", e), **rotor(f2, b, "오른쪽", e), "앞 연결봉": rod_between(world(f, CR, a), world(f2, CR, b), RF0, e), "뒤 연결봉": rod_between(world(f + 90, CR, a), world(f2 + 90, CR, b), RR0, e)}


# ═════════════════ 힘이 지나가는 길 ═════════════════
SHARE = 4e-4                                      # 뒤처진 각이 이만큼(라디안, 핀에서 0.012 mm) 안에서 같으면 어느 쪽이든 답으로 침
BL = SLV - FR0                                    # 굴대가 틀에 닿는 두 끝 사이
UF, UR = (ZRF - FR0) / BL, (ZRR - FR0) / BL       # 앞·뒤 연결봉 힘이 굴대의 앞 끝에 걸리는 몫(나머지는 뒤 끝)


@lru_cache(None)
def paths(e=0.0, dp=0.0, cb=CLR, da=0.5):
    """왼쪽 바퀴를 두 쪽으로 돌리며 짐이 걸린 오른쪽을 몰 때, 어느 연결봉이 얼마씩 미는지. 핀 네 자리의 틈과 두 굴대의 틈(앞 끝과 뒤 끝이 따로 옆으로 비킴)을 다 쓴 자리.
    뒤처진 각을 가장 크게 하는 자리를 찾는 문제의 짝(힘 쪽)을 풂: 힘의 나눔 p 하나에 대해 꺾은선이라, 꺾이는 네 점 가운데 가장 작은 것이 답. 겹치는 답(두 상태의 경계)은 모두 남김.
    돌려줌: 자리마다 dict(f, sd 도는 쪽, q 돌림힘 1 마다 두 연결봉의 힘, sg 당김 +·밂 -, lag 뒤처진 각(라디안), ok 실제 답인가(SHARE 만큼 가까운 답도 넣음), near 왼쪽 바퀴를 거꾸로 돌리려는 몫)"""
    t = np.arange(0.0, 360.0, da) * DEG
    out, off = [], np.array([[0.0], [math.pi / 2]])
    for sd in (1, -1):
        x = np.zeros_like(t)
        for _ in range(8):                                                                # 뒤처진 실제 자리에서 팔 길이와 남은 틈을 다시 재어 되풀이(각을 작다고 어림하지 않음)
            u, w = t + off, t + off - sd * x
            v = np.stack([D + dp + CR * (np.cos(w) - np.cos(u)), CR * (np.sin(w) - np.sin(u))])
            n = np.hypot(*v)
            turn = sd * CR * (np.sin(w) * v[0] - np.cos(w) * v[1]) / n                    # 더 뒤처질 때 두 핀 사이가 멀어지는 빠르기
            sg, arm, near = np.sign(turn), np.abs(turn), np.abs(CR * (np.cos(u) * v[1] - np.sin(u) * v[0]) / n)
            lim = 2 * (GAP - 2 * e) - sg * (n - D) + arm * x
            ps = [np.zeros_like(t), np.ones_like(t)]
            for A, B in ((UF, UR), (1 - UF, 1 - UR)):                                     # 굴대의 한 끝이 안 받는 나눔
                r = np.maximum(-sg[0] * A / (sg[1] * B + 1e-12), 0.0)
                ps.append(np.clip(r * arm[1] / (arm[0] + r * arm[1] + 1e-12), 0.0, 1.0))
            qs = [np.stack([(1 - p) / np.maximum(arm[0], 1e-9), p / np.maximum(arm[1], 1e-9)]) for p in ps]
            lag = np.array([(q * lim).sum(0) + cb * ends(q, sg) for q in qs])
            x = 0.5 * x + 0.5 * lag.min(0) if _ < 7 else x
        for q, v_ in zip(qs, lag):
            out.append(dict(f=np.degrees(t), sd=np.full(len(t), sd), q=q, sg=sg, lag=v_, near=(q * near).sum(0), ok=v_ <= lag.min(0) + SHARE))
    return {k: np.concatenate([o[k] for o in out], axis=-1) for k in out[0]}


def ends(q, sg):
    """두 연결봉의 힘을 굴대의 두 끝이 받는 힘의 합"""
    F = q * sg
    return np.abs(F[0] * UF + F[1] * UR) + np.abs(F[0] * (1 - UF) + F[1] * (1 - UR))


ENDS1 = [abs(u) + abs(1 - u) for u in (UF, UR)]   # 연결봉(앞, 뒤) 하나의 힘 1 을 굴대 두 끝이 받는 힘의 합
S_ = lambda mu: mu / math.hypot(1.0, mu)          # noqa: E731  마찰 원의 반지름 나누기 굴대 반지름


@lru_cache(None)
def exact(e=0.0, dp=0.0):
    """paths 를 다른 길로 다시 봄: 굴대 틈은 0 으로 두고(틈이 힘을 나눠 주는 도움을 안 침), 오른쪽이 실제로 뒤처진 자리(각을 작다고 어림하지 않음)에서 혼자 미는 연결봉의 두 팔 길이.
    0.5도마다 두 쪽. 두 연결봉이 0.02 mm 안에서 함께 닿으면 어느 쪽이든 혼자 민다고 봄. dict(f, k 0 앞·1 뒤, near 왼쪽 팔, far 오른쪽 팔, lag 도, slack 두 연결봉이 함께 놀 수 있는 각의 최솟값)"""
    c = 2 * (GAP - 2 * e)
    f = np.repeat(np.arange(0.0, 360.0, 0.5), 2)
    sd = np.tile([1.0, -1.0], len(f) // 2)

    def at_(x):
        th = (f + np.array([[0.0], [90.0]])) * DEG
        p, w = CR * np.stack([np.cos(th), np.sin(th)]), CR * np.stack([np.cos(th - sd * x), np.sin(th - sd * x)])
        v = w - p + np.array([D + dp, 0.0])[:, None, None]
        n = np.hypot(*v)
        return n, np.abs(p[0] * v[1] - p[1] * v[0]) / n, np.abs(w[0] * v[1] - w[1] * v[0]) / n
    bad = lambda x: (np.abs(at_(x)[0] - D) > c).any(0)                                    # noqa: E731
    lo, live = np.zeros(len(f)), ~bad(np.zeros(len(f)))
    for _ in range(800):
        nx = lo + 0.1 * DEG
        live &= ~bad(nx)
        lo = np.where(live, nx, lo)
    hi = lo + 0.1 * DEG
    for _ in range(20):
        m = (lo + hi) / 2
        b = bad(m)
        lo, hi = np.where(b, lo, m), np.where(b, m, hi)
    n, near, far = at_(lo)
    k, i = np.nonzero(np.abs(np.abs(n - D) - c) < 0.02)
    return dict(f=f[i], k=k, near=near[k, i], far=far[k, i], lag=float(np.degrees(lo.max())), slack=float(np.degrees(lo.min())))


@lru_cache(None)
def rod_lock(e=0.0, dp=0.0):
    """연결봉이 오른쪽 바퀴를 못 돌리기 시작하는 마찰(핀 두 자리와 굴대 두 끝이 모두 그 마찰일 때)과 그 각. 굴대 틈은 그대로일 때와 오차만큼 헐거울 때, 그리고 굴대 틈의 도움을 안 치고 뒤처진 실제 자리로 볼 때(exact) 가운데 가장 나쁜 것"""
    x = exact(e, dp)
    s = np.minimum(x["far"] / (RP + RB * np.array([ENDS1[0], ENDS1[1]])[x["k"]]), 0.99995)
    best = min(zip((s / np.sqrt(1 - s * s)).tolist(), x["f"].tolist()))
    for cb in {CLR, max(CLR - 2 * e, 0.0)}:
        w = paths(e, dp, cb)
        k = np.where(w["ok"], 1.0 / (RP * w["q"].sum(0) + RB * ends(w["q"], w["sg"])), 9.0)
        i = int(k.argmin())
        s = min(float(k[i]), 0.99995)
        best = min(best, (s / math.sqrt(1 - s * s), float(w["f"][i])))
    return best


PUSH_WAYS = {"곧게": (0.0, 0.0), "안팎으로 15도": (15.0, 0.0), "앞뒤로 15도": (0.0, math.sin(15 * DEG)), "안팎과 앞뒤로 함께 15도": (10.6, math.sin(10.6 * DEG))}


THRUST = (RB, CR, DR)                             # 앞뒤로 밀 때 원판이 틀의 둥근 판이나 통 끝에 기대는 자리의 반지름(미는 쪽과 같은 쪽). 가운데 끝, 손 바로 뒤, 둥근 판의 끝


def hand_net(mu, z, deg, fz):
    """손 힘 1 이 왼쪽 바퀴를 돌리는 돌림힘에서 그 힘이 굴대 두 끝과 앞뒤로 기대는 면에 만드는 마찰을 뺀 것. 기대는 자리 셋 가운데 가장 나쁜 것.
    앞뒤 몫과 기대는 자리가 어긋나 굴대를 기울이는 힘은 옆 힘과 직각이라 벡터로 더함"""
    s, u = math.sqrt(1 - fz * fz), (z - FR0) / BL
    return min(s * math.cos(deg * DEG) * CR - S_(mu) * RB * (math.hypot(s * u, g) + math.hypot(s * (1 - u), g)) - mu * abs(fz) * r for r in THRUST for g in [abs(fz) * abs(CR - r) / BL])


def root_mu(fn, top=5.0):
    if fn(top) > 0:
        return top
    lo, hi = 0.0, top
    while hi - lo > 0.002:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if fn(m) > 0 else (lo, m)
    return lo


@lru_cache(None)
def hand_lock():
    return {f"{nm}{zn}": root_mu(lambda m: hand_net(m, z, *w)) for nm, w in PUSH_WAYS.items() for zn, z in (("", Z_HAND), (" 맨 끝만", KN1 - 1.0), (" 뿌리만", KN0 + 1.0))}      # noqa: B023


@lru_cache(None)
def weights():
    """무게(뉴턴, 속이 꽉 찬 것으로): (한 축에 붙은 것, 연결봉 하나)"""
    g = lambda m: K.to_mesh(m).volume * 1.24e-6 * 9.81                                     # noqa: E731
    return g(front_local()) + g(rear_local()) + g(plug_local()), g(rod_local())


@lru_cache(None)
def effort(mu, load=0.0, way="곧게"):
    """천천히 돌릴 때 손잡이에 드는 가장 큰 힘과 그 각: 오른쪽 원판 둘레에 거슬러 걸린 짐 load, 두 연결봉의 무게, 굴대·핀의 마찰. 굴대가 받는 힘은 손 힘·연결봉 힘의 방향을 살려 더함. 1초에 두 바퀴로 고르게 돌려도 두 바퀴는 늘 고르게 돌아 더 드는 힘이 없음"""
    s, w = S_(mu), paths()
    Wd, Wr = weights()
    t, sd, F0 = w["f"] * DEG, w["sd"], w["q"] * w["sg"]
    base = 1 - s * (RP * w["q"].sum(0) + RB * ends(w["q"], w["sg"]))
    if base[w["ok"]].min() <= 0:
        return 1e9, 0.0
    heavy = np.maximum(sd * Wr * CR * (np.cos(t) - np.sin(t)), 0.0)                       # 두 연결봉을 들어 올리는 돌림힘(모두 오른쪽이 진다고 봄)
    f = (load * R + heavy + s * RB * (Wd + Wr)) / np.maximum(base, 1e-9)
    dg, fz = PUSH_WAYS[way]
    top = (0.0, 0.0)
    for sg, rt in itertools.product((1, -1), THRUST if fz else (0.0,)):
        a, side = t + sd * (math.pi / 2 + sg * dg * DEG), math.sqrt(1 - fz * fz)
        h, u, g = side * np.stack([np.cos(a), np.sin(a)], -1), (Z_HAND - FR0) / BL, abs(fz) * abs(CR - rt) / BL
        X = np.zeros(len(t))
        ex = np.array([1.0, 0.0])
        for _ in range(60):
            A = (f * (F0[0] * UF + F0[1] * UR))[:, None] * ex + (X * u)[:, None] * h
            B = (f * (F0[0] * (1 - UF) + F0[1] * (1 - UR)))[:, None] * ex + (X * (1 - u))[:, None] * h
            T = f * (w["near"] + s * RP * w["q"].sum(0)) + s * RB * (np.hypot(*A.T) + np.hypot(*B.T) + 2 * g * X + Wd + Wr) + mu * abs(fz) * rt * X
            X = T / (side * math.cos(dg * DEG) * CR)
        X = np.where(w["ok"], X, 0.0)
        top = max(top, (float(X.max()), float(w["f"][X.argmax()])))
    return top


@lru_cache(None)
def lag_real(f, sd, e=0.0, dp=0.0, only=None):
    """굴대는 가운데 있고 핀의 틈만 다 쓸 때 오른쪽 바퀴가 뒤처지는 각(도): 두 핀 사이 거리가 연결봉 길이에서 틈의 두 배까지만 다를 수 있음. 근사 없이 이분법"""
    c, dd = 2 * (GAP - 2 * e), D + dp

    def bad(x):
        for k, off in ((0, 0.0), (1, 90.0)):
            if only is None or only == k:
                p, q = world(f + off, CR, (0.0, 0.0)), world(f - sd * x + off, CR, (dd, 0.0))
                if abs(math.dist(p, q) - D) > c:
                    return True
        return False
    x = 0.0
    while not bad(x + 0.25) and x < 200.0:
        x += 0.25
    lo, hi = x, x + 0.25
    for _ in range(20):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if bad(m) else (m, hi)
    return lo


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


def flat_w(g):
    """윤곽 g 에서 벽 4겹만 남긴 것을 y 쪽으로 굽힐 때의 단면 계수(좌우·위아래가 거의 대칭)"""
    def iy(q):
        tot = 0.0
        for r, sg in [(ring, s) for p in getattr(q, "geoms", [q]) if not p.is_empty for ring, s in [(orient(p).exterior, 1.0)] + [(i, 1.0) for i in orient(p).interiors]]:
            c = shapely.get_coordinates(r)
            x0, y0, x1, y1 = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
            tot += sg * float(((y0 * y0 + y0 * y1 + y1 * y1) * (x0 * y1 - x1 * y0)).sum()) / 12
        return tot
    return (iy(g) - iy(g.buffer(-WALL))) / max(abs(g.bounds[1]), g.bounds[3])


def any_w(g):
    """윤곽 g 를 어느 쪽으로 굽혀도(15도마다) 가장 약한 단면 계수(벽 4겹만)"""
    return min(flat_w(affinity.translate(q, 0.0, -q.centroid.y)) for a in range(0, 180, 15) for q in [affinity.rotate(g, a, origin=(0, 0))])


def notched(z):
    """높이 z 에서 긴 꼬치가 옆구리를 파고든 굴대 끝의 단면"""
    w = teardrop(0.0, ZH_R, K.FIT_D / 2, (0.0, -1.0)).intersection(LineString([(-9, z), (9, z)])).length / 2
    return tail_plan().difference(circ(BORE)).difference(box(-20.0, -20.0, 20.0, w - OFF_R)) if w > 0 else tail_plan().difference(circ(BORE))


def grip_moment(z0, z1, zf, z):
    """네모 끝이 원판의 구멍 z0~z1 에 박혀 있을 때(구멍은 두 끝에서 1 mm 안쪽 a, b 두 자리로 버팀) 높이 z 에서 네모 끝이 받는 굽힘 모멘트.
    zf 가 z1 보다 앞이면 네모 쪽(손잡이)에 힘 1, z0 보다 뒤면 원판 쪽(뒤 핀)에 힘 1. 어느 쪽이든 앞쪽 b 까지 커지며 b 에서 힘의 팔 전체"""
    a, b = z0 + 1.0, z1 - 1.0
    return abs(zf - z) if z >= b else abs(zf - b) * max(z - a, 0.0) / (b - a)


def rib_sec(w, t):
    """폭 w, 두께 t 인 살의 (굽힘 단면 계수, 단면 2차, 비틀림 단면 계수, 비틀림 상수). 벽 4겹이 맞닿는 폭(3.3 아래)은 꽉 찬 네모, 넓으면 벽 4겹과 껍데기뿐인 네모 관"""
    W = slab(w, t)
    if w <= 3.3:
        return W, W * t / 2, (0.21 + 0.09 * (1 - w / t)) * w * w * t, w ** 3 * t / 3 * (1 - 0.63 * w / t)
    a, b = w - WALL, t - SKIN
    return W, W * t / 2, 2 * a * b * SKIN, 4 * (a * b) ** 2 / (2 * a / SKIN + 2 * b / WALL)


def grill(hub, rings, spokes, t, load_r, P, sec, n=64):
    """가운데(반지름 hub)가 붙잡힌 살 바퀴를 앞뒤로 P 로 밀 때(둥근 살 load_r 의 n 자리마다 하나씩) 굽힘과 비틀림을 합친 가장 큰 응력, 그 각, 자리. rings [(반지름, 폭)], spokes [(각, 폭)], sec(폭, 두께) = (굽힘 단면 계수, 단면 2차, 비틀림 단면 계수, 비틀림 상수). GLM 이 짠 것"""
    nd = 3 * n * len(rings)
    E, G = 1.0, 1.0 / 2.7
    K = np.zeros((nd, nd))
    F = np.zeros((nd, n))
    da = 360.0 / n
    elems = []

    def dof(i, k):
        return 3 * (i * n + k % n)

    def elem(dofs, ang, L, width, desc):
        W, I, Wt, J = sec(width, t)
        kl = np.zeros((6, 6))
        kl[np.ix_((0, 2, 3, 5), (0, 2, 3, 5))] = E * I / L ** 3 * np.array(
            [[12, 6 * L, -12, 6 * L], [6 * L, 4 * L ** 2, -6 * L, 2 * L ** 2],
             [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L ** 2, -6 * L, 4 * L ** 2]])
        g = G * J / L
        kl[1, 1] = kl[4, 4] = g
        kl[1, 4] = kl[4, 1] = -g
        co, si = np.cos(ang), np.sin(ang)
        T = np.zeros((6, 6))
        T[0, 0] = T[3, 3] = 1.0
        T[1, 1] = T[4, 4] = co
        T[1, 2] = T[4, 5] = si
        T[2, 1] = T[5, 4] = si
        T[2, 2] = T[5, 5] = -co
        kg = T.T @ kl @ T
        for a in range(6):
            for b in range(6):
                if dofs[a] >= 0 and dofs[b] >= 0:
                    K[dofs[a], dofs[b]] += kg[a, b]
        elems.append((np.array(dofs), T, kl, W, Wt, desc))

    for i, (r, wr) in enumerate(rings):
        L = 2 * r * np.sin(np.pi / n)
        for k in range(n):
            d1, d2 = dof(i, k), dof(i, k + 1)
            elem([d1, d1 + 1, d1 + 2, d2, d2 + 1, d2 + 2],
                 np.pi * (2 * k + 1) / n + np.pi / 2, L, wr,
                 f"둥근 살 {i + 1}")

    for ang, ws in spokes:
        ksp = int(round(ang / da)) % n
        beta = np.radians(ang)
        prev = hub
        for i, (r, _) in enumerate(rings):
            d = dof(i, ksp)
            dd = ([-1, -1, -1, d, d + 1, d + 2] if i == 0 else
                  [dof(i - 1, ksp), dof(i - 1, ksp) + 1, dof(i - 1, ksp) + 2,
                   d, d + 1, d + 2])
            elem(dd, beta, r - prev, ws, f"{ang}도 곧은 살")
            prev = r

    for k in range(n):
        F[dof(load_r, k), k] = P
    D = np.linalg.solve(K, F)
    cases = np.arange(n) * da
    best = (-np.inf, 0.0, "")
    for di, T, kl, W, Wt, desc in elems:
        free = di >= 0
        dg = D[np.where(free, di, 0)]
        dg[~free] = 0.0
        fl = kl @ (T @ dg)
        S = np.sqrt(np.stack([(fl[2] / W) ** 2 + 3 * (fl[1] / Wt) ** 2,
                              (fl[5] / W) ** 2 + 3 * (fl[4] / Wt) ** 2]))
        e, c = np.unravel_index(int(np.argmax(S)), S.shape)
        if S[e, c] > best[0]:
            best = (float(S[e, c]), float(cases[c]), desc)
    return best


@lru_cache(None)
def web_rows():
    """창을 낸 두 원판과 틀의 둥근 테: [(이름, 응력, 한계)]"""
    lean = HOLD * R / DR                                                                  # 원판 둘레를 50 으로 당기거나 밀면 반대쪽 둥근 살이 틀의 둥근 테에 기대는 힘
    sp = [(a, {0: 2 * PAD0, 90: 2 * PAD90}.get(a, SPOKE)) for a in range(0, 360, 45)]
    rim_, mid = grill(RINGS_W[0][0], list(RIBS), sp, WT, 2, HOLD, rib_sec), grill(RINGS_W[0][0], list(RIBS), sp, WT, 1, lean, rib_sec)
    fr = grill(SLVR + 1.0, [((DRI + DR) / 2, DR - DRI)], [(0, TIE_F), (90, 2 * BAR), (180, TIE_F), (270, 2 * BAR)], FR1 - FR0, 0, lean, rib_sec)
    arm, F, w = CR - RINGS_W[0][0], rod_forces()[0], 2 * PAD90                            # 뒤 핀을 받치는 굵은 살 하나가 혼자 버틴다고 봄(둥근 살의 도움을 안 침)
    flat_, up_ = slab(WT, w, SKIN, WALL), slab(w, WT)
    side = math.hypot(F * arm / flat_, math.sqrt(3) * F * (ZH_MID - ZRR) / rib_sec(w, WT)[2])
    hole = K.FIT_D ** 3 / 6 * K.FIT_D / WT                                                # 옆 꼬치 구멍만큼 뺌
    kn = HOLD * (Z_HAND - (FW0 + FW1) / 2)
    twist = math.hypot(HOLD * arm / (slab(WT, 2 * PAD0, SKIN, WALL) - hole), math.sqrt(3) * kn / (rib_sec(2 * PAD0, WT)[2] - hole))
    return [(f"원판 둘레를 앞뒤로 50 뉴턴({rim_[2]})", rim_[0], LIM_P), (f"그때 틀에 기대는 원판의 가운데 둥근 살({mid[2]})", mid[0], LIM_P), (f"그때 원판이 기대는 틀의 둥근 테({fr[2]})", fr[0], LIM_P),
            ("뒤 핀을 받치는 원판의 굵은 살(연결봉이 옆으로 밂)", side, LIM_P), ("뒤 핀을 받치는 원판의 굵은 살(연결봉이 바깥으로 당김)", F * (ZH_MID - ZRR) / up_ + F / (4 * WALL * WT), LIM_P),
            ("손잡이를 받치는 원판의 굵은 살(손잡이를 옆으로 50 뉴턴)", twist, LIM_P), ("손잡이를 받치는 원판의 굵은 살(손잡이를 안팎으로 50 뉴턴)", kn / (slab(2 * PAD0, WT) - hole), LIM_P)]


@lru_cache(None)
def rod_forces():
    """연결봉 하나가 받는 가장 큰 힘: (손잡이를 50 으로 밀고 오른쪽 둘레를 50 까지 붙잡음, 참고: 두 원판 둘레를 두 손이 서로 50 으로 맞비틂). 마찰 0·0.2·0.3·0.5, 오차 일곱 가지"""
    out = [0.0, 0.0]
    for (e, dp), mu in itertools.product(FAT, (0.0, 0.2, 0.3, 0.5)):
        w, s = paths(e, dp), S_(mu)
        q = np.where(w["ok"], w["q"].max(0), 0.0)
        near = 1 - s * (RP * w["q"].sum(0) + RB * ends(w["q"], w["sg"]))                  # 오른쪽이 붙잡혀 버틸 때: 마찰이 버팀을 도와 힘이 이만큼 더 커짐
        far = w["near"] + s * RP * w["q"].sum(0)
        for i, arm in enumerate((CR, R)):
            T = np.minimum(HOLD * arm / far, np.where(near > 0, HOLD * R / np.maximum(near, 1e-9), 1e9))
            out[i] = max(out[i], float((T * q).max()))
        x = exact(e, dp)                                                                  # 뒤처진 실제 자리에서 한 연결봉이 혼자 밀 때도
        near = x["far"] - s * (RP + RB * np.array(ENDS1)[x["k"]])
        for i, arm in enumerate((CR, R)):
            out[i] = max(out[i], float(np.minimum(HOLD * arm / (x["near"] + s * RP), np.where(near > 0, HOLD * R / np.maximum(near, 1e-9), 1e9)).max()))
    return tuple(out)


@lru_cache(None)
def stress_rows(ref=False):
    """(이름, 응력, 한계). ref: 두 손이 두 원판 둘레를 50 으로 맞비트는 참고 값"""
    F = rod_forces()[1 if ref else 0]
    skw = math.pi * K.SKEWER_D ** 3 / 32
    tail, plug = tail_plan().difference(circ(BORE)), plug_plan()
    h = K.FIT_D / 2
    cut = lambda g, w=h: g.difference(box(-20, -w, 20, w))                                  # noqa: E731  꼬치 구멍이 x 쪽으로 지나는 단면(구멍의 반폭 w)

    def worst_cut(g, zh, mom):
        """꼬치 구멍(가운데 높이 zh, 뒤쪽이 45도 지붕)을 지나는 단면마다, 그 높이의 구멍 폭과 그 높이의 굽힘 모멘트 mom 으로. 굽히는 쪽 둘 다"""
        hole, out = teardrop(0.0, zh, h, (0.0, -1.0)), 0.0
        for z in np.arange(zh - h * math.sqrt(2) + 0.1, zh + h, 0.2):
            c = cut(g, hole.intersection(LineString([(-9, z), (9, z)])).length / 2)
            out = max(out, mom(z) / min(flat_w(c), flat_w(affinity.rotate(c, 90.0, origin=(0, 0)))))
        return out
    T = HOLD * (R if ref else CR)
    rows = [
        ("굴대 뒤쪽(뒤 연결봉 힘)", F * (FR0 - ZRR) / tube(RB, BORE), LIM_X),
        ("굴대 앞쪽(앞 연결봉 힘)", F * (ZRF - SLV) / tube(RB, BORE), LIM_X),
        ("굴대 끝 네모(뒤 연결봉 힘)", F * grip_moment(RW0, RW1, ZRR, RW1) / any_w(tail), LIM_X),
        ("굴대 끝의 꼬치 골 자리", F * max(grip_moment(RW0, RW1, ZRR, z) / any_w(notched(z)) for z in np.arange(RW0 + 1, RW1 - 1, 0.3)), LIM_X),
        ("굴대 비틀림(전단을 당김으로 고침)", math.sqrt(3) * T / (2 * tube(RB, BORE)), LIM_X),
        ("뒤 핀 뿌리", F * (RW0 - ZRR) / hollow(RP), LIM_X),
        ("앞 핀 뿌리(앞 연결봉 힘)", F * (ZRF - FW1) / hollow(RP), LIM_X),
        ("연결봉 눈 옆 살(당김)", F / (2 * (HW - RH) * 2 * SKIN + 4 * WALL * (RT - 2 * SKIN)), LIM_P),
    ]
    if ref:
        return rows
    hub = HOLD * abs((Z_HAND - FR0) / BL) * (SLV - FR1)
    span = 2 * (YR0 + YR1) / 2
    bar = slab(2 * BAR, FR1 - FR0)
    pull = HOLD * (1 + R / DR)                                                            # 원판 둘레를 앞으로 당기면 반대쪽 둘레가 틀의 둥근 판에 걸림: 굴대는 당김만
    return rows + [
        ("손잡이 뿌리(옆으로 50 뉴턴)", HOLD * (Z_HAND - KN0) / tube(KR, BORE), LIM_X),
        ("앞 핀(손잡이를 옆으로 50 뉴턴)", HOLD * max((Z_HAND - FW1) / hollow(RP), (Z_HAND - FW1 - 2) / tube(RP, BORE)), LIM_X),
        ("손잡이 네모 끝(옆으로 50 뉴턴)", HOLD * grip_moment(FW0, FW1, Z_HAND, FW1) / flat_w(plug), LIM_X),
        ("손잡이 네모 끝의 꼬치 구멍 자리", HOLD * worst_cut(plug, ZH_F, lambda z: grip_moment(FW0, FW1, Z_HAND, z)), LIM_X),
        ("굴대 앞쪽(손잡이를 옆으로 50 뉴턴)", HOLD * (Z_HAND - SLV) / tube(RB, BORE), LIM_X),
        ("굴대(원판 둘레를 앞으로 50 뉴턴 당김, 가장 가는 꼬치 골 자리)", pull / notched(ZH_R).area + pull * notched(ZH_R).centroid.y / any_w(notched(ZH_R)), LIM_X),
        ("굴대 끝에서 골 뒤에 남은 턱(원판 둘레를 앞으로 50 뉴턴 당김, 전단을 당김으로 고침)", math.sqrt(3) * pull / (2 * math.sqrt(RB ** 2 - NOT_R ** 2) * (ZH_R - K.FIT_D / 2 * math.sqrt(2) - RW0 - 0.2)), LIM_P),
        ("앞 원판 가운데 얇은 바닥(원판 둘레를 앞으로 50 뉴턴 당김)", pull / (2 * math.pi * RB) * (RECR - RB) / ((FW1 - REC) ** 2 / 6), LIM_P),
        ("앞 원판 가운데 얇은 바닥(손잡이를 옆으로 50 뉴턴)", HOLD * (Z_HAND - REC) * plate_moment(RECR, RB) / slab(1.0, FW1 - REC, 0.0), LIM_P),
        *web_rows(),
        ("연결봉(한가운데를 앞으로 50 뉴턴 당김)", HOLD * D / 4 / slab(2 * HW, RT), LIM_P),
        ("연결봉의 창 옆 두 살(한가운데를 앞으로 50 뉴턴 당김)", HOLD / 2 * (D / 2 - ROD_W[0]) / (2 * slab(HW - ROD_W[2] / 2, RT)), LIM_P),
        ("연결봉의 창 옆 살(한가운데를 옆으로 50 뉴턴 밂)", HOLD / 4 * (ROD_W[1] - ROD_W[0]) / 2 / slab(RT, HW - ROD_W[2] / 2, SKIN, WALL) + HOLD / 2 * (D / 2 - ROD_W[0]) / (HW + ROD_W[2] / 2) / (2 * (HW - ROD_W[2] / 2) * SKIN + 4 * WALL * (RT - 2 * SKIN) / 2), LIM_P),
        ("연결봉(한가운데를 옆으로 50 뉴턴 밂)", HOLD * D / 4 / slab(RT, 2 * HW, SKIN, WALL), LIM_P),
        ("긴 꼬치(앞 원판을 앞으로 50 뉴턴 당김, 틔운 자리를 건너지르며 굴대 끝의 골에 눌림)", pull * (2 * PKT / 4 - 2 * math.sqrt(RB ** 2 - NOT_R ** 2) / 8) / skw, LIM_SK),
        ("짧은 꼬치(손잡이를 앞으로 50 뉴턴 당김)", HOLD / 2 * 1.0 / skw, LIM_SK),
        ("틀 가운데 통 뿌리(손잡이를 옆으로 50 뉴턴)", hub / _w(2 * SLVR, 2 * (RB + CLR)), LIM_X),
        ("틀 세로 막대(가운데를 앞으로 50 뉴턴 당김)", HOLD * span / 4 / bar, LIM_P),
        ("틀 세로 막대(손잡이를 위아래로 50 뉴턴)", HOLD * (Z_HAND - (FR0 + FR1) / 2) / 2 / bar + HOLD * span / 4 / slab(FR1 - FR0, 2 * BAR, SKIN, WALL), LIM_P),
        ("틀 세로 막대의 비틀림(손잡이를 좌우로 50 뉴턴, 당김으로 고침)", math.sqrt(3) * HOLD * (Z_HAND - (FR0 + FR1) / 2) / 2 / (2 * (2 * BAR - WALL) * (FR1 - FR0 - SKIN) * SKIN), LIM_P),
        ("틀 가로 막대(세로 막대 자리를 앞으로 50 뉴턴 당김)", HOLD / 2 * 10.0 / slab(YR1 - YR0, FR1 - FR0), LIM_P),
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
    """이름 → (함께 움직이는 무리, 자기 좌표의 윤곽, 앞면 높이). 손이 닿을 수 있는지 따지지 않고 움직이는 것과 서 있는 것을 모두 넣음. 앞 원판과 뒤 원판은 같은 크기로 겹쳐 돌아 윤곽 하나. 받침대는 틀과 같은 윤곽 안"""
    rod = LineString([(-D / 2, 0.0), (D / 2, 0.0)]).buffer(HW, 48)
    return {"앞 연결봉": ("f", rod, RF0 + RT), "뒤 연결봉": ("r", rod, RR0 + RT), "왼쪽 원판": ("a", circ(R), FW1), "오른쪽 원판": ("b", circ(R), FW1),
            "손잡이": ("a", circ(KR, (CR, 0.0)), KN1), "마개": ("b", circ(KR, (CR, 0.0)), CAP1), "틀": ("z", affinity.translate(frame_outer(), 0.0, -YC), FR1),
            "바닥판": ("z", box(-115.0, -YC, 115.0, K.BASE_TOP - YC), 64.0)}


def pinch(grow=0.0, dp=0.0, thin=False, n=NIP_N):
    """손가락 끼임(공통 셈법). grow: 모든 윤곽이 이만큼 크거나 작게 뽑혔을 때. dp: 두 축 사이가 멀어진 양. thin: 가는 손가락(지름 10 을 7.5 까지).
    예외를 하나도 쓰지 않음(더 엄함): 두 면이 90도 넘게 벌어져 밀려나는 자리도, 다른 부품이 먼저 누르는 자리도, 원판에 가려 손이 못 가는 자리도 빼지 않고 셈. 손은 원판 둘레 어디든 10 N 으로 밂(손잡이보다 움직인 거리가 큼)"""
    t = np.arange(n) * 2 * math.pi / n
    pl = {"f": lambda k: (0.0, (CR * math.cos(t[k]), CR * math.sin(t[k]))), "r": lambda k: (0.0, (-CR * math.sin(t[k]), CR * math.cos(t[k]))),
          "a": lambda k: (t[k], (-(D + dp) / 2, 0.0)), "b": lambda k: (t[k], ((D + dp) / 2, 0.0)), "z": lambda k: (0.0, (0.0, 0.0))}
    bod = {nm: (g_, p.buffer(grow) if grow else p, z) for nm, (g_, p, z) in nip_bodies().items()}
    ds = np.full(n, R * 2 * math.pi / n)
    global FING_D
    keep = FING_D
    try:
        if thin:
            FING_D = 10.0
        r = pinch_ref(bod, lambda g_, k: pl[g_](k), n, lambda a, b: ds, step=1.0, first=False, open_max=180.0, squeeze=7.5 if thin else SQUEEZE)
    finally:
        FING_D = keep
    return {k: dict(F=v["F"], f=float(v["at"][0] * 360.0 / n), pt=v["pt"], ang=v["ang"]) for k, v in r.items()}


NIPS = {"n": {}, "t": dict(thin=True)}
for _i, (_e, _p) in enumerate(FAT[1:]):
    NIPS[f"f{_i}"], NIPS[f"g{_i}"] = dict(grow=_e, dp=_p), dict(grow=_e, dp=_p, thin=True)
for _k, _kw in NIPS.items():
    globals()[f"pinch_{_k}"] = lambda kw=_kw: pinch(**kw)


# ═════════════════ 틀이 안 들리는가 ═════════════════
DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def anchor_pull():
    """꼬치 하나가 받는 뽑는 힘의 최댓값. 손 10·50 뉴턴을 26방향으로, 손잡이 끝·마개·두 원판의 둘레·두 연결봉의 가운데·틀의 네 모서리와 막대 가운데에, 손잡이 각 15도마다"""
    hull, pegs = box(-XR, YC - YR1, XR, YC + YR1), [K.hole(h) for h in H_LEG]
    out = {}
    for f in range(0, 360, 15):
        pts = {"손잡이": (*world(f, CR, O1), Z_HAND), "마개": (*world(f, CR, O2), CAP1), "왼쪽 원판 둘레": (*world(f, R, O1), FW1), "오른쪽 원판 둘레": (*world(f, R, O2), FW1),
               "앞 연결봉": (CR * math.cos(f * DEG), YC + CR * math.sin(f * DEG), RF0 + RT), "뒤 연결봉": (-CR * math.sin(f * DEG), YC + CR * math.cos(f * DEG), RR0 + RT)}
        if f == 0:
            pts.update({f"틀 {i}": (x, y, FR1) for i, (x, y) in enumerate(itertools.product((-XR, O1[0], 0.0, O2[0], XR), (YC - YR1, YC + YR1)))})
            pts.update({f"틀 막대 {i}": (x, YC, SLV) for i, x in enumerate((O1[0], O2[0]))})
        for (k, p), d in itertools.product(pts.items(), DIRS):
            out[k] = max(out.get(k, 0.0), peg_pull_multi(hull, pegs, [(p, tuple(HOLD * x for x in d))])[0])
    return out


# ═════════════════ 놀음과 사점 ═════════════════
@lru_cache(None)
def looseness():
    """(손잡이를 붙잡고 오른쪽 바퀴가 한쪽으로 흔들리는 각의 최댓값과 최솟값(핀과 굴대의 틈을 다 써서), 굴대 틈은 빼고 잰 최댓값, 앞 연결봉 하나만 있을 때 사점에서 뒤처질 수 있는 각)"""
    w = paths()
    v = np.degrees(w["lag"][w["ok"]])
    return float(v.max()), float(v.min()), max(lag_real(float(f), s) for f in range(0, 360, 3) for s in (1, -1)), max(lag_real(f, s, only=0) for f in (0.0, 180.0) for s in (1, -1))


@lru_cache(None)
def follow():
    """오차 일곱 가지마다: 왼쪽을 0.5도씩 두 쪽으로 돌릴 때 오른쪽 바퀴의 (빠르기 비의 최솟값, 최댓값, 뒤처진 각의 최댓값). 비가 늘 0 보다 크면 멈칫하거나 거꾸로 돌지 않음"""
    out = []
    for e, dp in FAT:
        lo, hi, top = 9.0, -9.0, 0.0
        for s in (1, -1):
            v = np.array([lag_real(float(f), s, e, dp) for f in np.arange(0.0, 360.0, 0.5)])
            r = 1 - s * (np.roll(v, -1) - v) / 0.5
            lo, hi, top = min(lo, float(r.min())), max(hi, float(r.max())), max(top, float(v.max()))
        out.append((lo, hi, top))
    return out


@lru_cache(None)
def fat_solid():
    """실제 입체로: 오차마다 10도씩, 두 쪽, 틈을 다 써서 오른쪽을 끝까지 뒤처지게 한 채 두 연결봉과 네 핀이 겹치는 부피의 최댓값, 그리고 0.6도 더 뒤처지게 하면 파고드는 부피의 최솟값"""
    out = []
    for e, dp in FAT:
        worst, bite = 0.0, 1e9
        for f, s in itertools.product(np.arange(0.0, 360.0, 10.0), (1, -1)):
            x = lag_real(float(f), s, e, dp)
            for more in (-0.05, 0.6):
                m = movers(float(f), float(f) - s * (x + more), e, dp)
                v = [hit(m["앞 연결봉"], m["손잡이"]) + hit(m["앞 연결봉"], m["마개"]), hit(m["뒤 연결봉"], m["왼쪽 뒤 원판"]) + hit(m["뒤 연결봉"], m["오른쪽 뒤 원판"])]
                if more < 0:
                    worst = max(worst, *v)
                else:
                    bite = min(bite, max(v))
        out.append((worst, bite))
    return out


# ═════════════════ 실제 입체로 확인 ═════════════════
def _overlap(part, of=2):
    """15도마다: 서 있는 것끼리, 움직이는 것끼리, 움직이는 것과 서 있는 것"""
    st, worst, who, n = statics(), 0.0, "", 0
    pairs = [(p, q, st[p], st[q]) for p, q in itertools.combinations(st, 2) if {p, q} != {"뒤판", "바닥판"}] if part == 0 else []
    for k in range(part, 24, of):
        m = movers(15.0 * k)
        n += 1
        pairs += [(a, b, m[a], st[b]) for a, b in itertools.product(m, st)] + [(a, b, m[a], m[b]) for a, b in itertools.combinations(m, 2)]
    for a, b, x, y in pairs:
        v = hit(x, y)
        if v > worst:
            worst, who = v, f"{a}~{b}"
    return worst, who, n


def overlap_0():
    return _overlap(0)


def overlap_1():
    return _overlap(1)


def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


PLAY_Z = (REC - SLV) + (FR0 - RW1)
SEAT = ((FW0 - FR1) + (FR0 - RW1)) / (2 * DR)     # 앞 원판과 뒤 원판이 틀의 둥근 판에 함께 걸릴 때까지 기우는 각
BORE_TILT = 2 * CLR / BL


@lru_cache(None)
def tilt_hits():
    """바퀴 한 벌이 틈만큼 기울고 비켜도(여덟 방향) 뒤판·받침대·바닥판·연결봉에 안 닿는가(틀은 기대는 면이라 뺌). 12 자세 겹침 최대"""
    st, out = statics(), [0.0, 0.0]
    for f in range(0, 360, 30):
        mv = movers(float(f))
        for az in range(0, 360, 45):
            sh = (CLR * math.cos(az * DEG), CLR * math.sin(az * DEG), 0.0)
            part = ([], [])
            for nm in ("왼쪽 앞 원판", "왼쪽 뒤 원판", "손잡이"):
                m = tilt_solid(mv[nm], SEAT, az, (*O1, (FR0 + FR1) / 2)).translate(sh)
                out[0] = max(out[0], *(hit(m, st[k]) for k in ("뒤판", "위 받침대", "아래 받침대", "바닥판")))
                rod = mv["뒤 연결봉" if nm == "왼쪽 뒤 원판" else "앞 연결봉"]
                part[rod is mv["앞 연결봉"]].append((m, rod))
            for ps in part:                       # 헐거운 연결봉은 노는 틈 안에서 비켜 앉음: 한 자리에서 원판과 손잡이 둘 다 안 닿아야 함
                out[1] = max(out[1], min(max(hit(m, up(rod, z)) for m, rod in ps) for z in (0.0, 0.1, -0.1, 0.2, -0.2, 0.28, -0.28)))
    return tuple(out)


@lru_cache(None)
def hold_parts():
    """안 빠짐: (노는 만큼 갔을 때의 겹침 최대, {무엇: 더 가면 겹치는 부피의 최솟값}). 네 자세"""
    st, free, out = statics(), 0.0, {}
    low = lambda k, vs: out.__setitem__(k, min([out.get(k, 1e9)] + list(vs)))              # noqa: E731
    fr = st["틀"]
    for f in (0.0, 70.0, 180.0, 250.0):
        m = movers(f)
        free = max(free, hit(up(m["앞 연결봉"], 0.28), m["손잡이"]), hit(up(m["뒤 연결봉"], 0.38), m["왼쪽 뒤 원판"]), hit(up(m["뒤 연결봉"], -0.38), st["뒤판"]), hit(up(m["왼쪽 뒤 원판"], 0.18), fr), hit(up(m["왼쪽 앞 원판"], -0.18), fr))
        for s, k in (("왼쪽", "손잡이"), ("오른쪽", "마개")):
            low(f"앞 연결봉을 앞으로({k})", (hit(up(m["앞 연결봉"], z).translate((GAP * c, GAP * d, 0.0)), m[k]) for z in (0.6, 1.0, 2.0) for c, d in ((1, 0), (0, 1), (-1, 0), (0, -1))))
            low("뒤 연결봉을 뒤로(뒤판)", (hit(up(m["뒤 연결봉"], -z), st["뒤판"]) for z in (0.6, 0.79)))
            low(f"{k}를 앞으로(짧은 꼬치)", (hit(up(m[k], z), m[f"{s} 짧은 꼬치"]) for z in (0.6, 1.0, 2.0)))
            low("짧은 꼬치를 앞으로(앞 원판)", (hit(up(m[f"{s} 짧은 꼬치"], z), m[f"{s} 앞 원판"]) for z in (0.6, 1.0, 2.0)))
            low("앞 원판을 앞으로(긴 꼬치)", (hit(up(m[f"{s} 앞 원판"], z), m[f"{s} 긴 꼬치"]) for z in (0.6, 1.0, 2.0)))
            low("긴 꼬치를 앞으로(뒤 원판)", (hit(up(m[f"{s} 긴 꼬치"], z), m[f"{s} 뒤 원판"]) for z in (0.6, 1.0, 2.0)))
            low("뒤 원판을 앞으로(틀)", (hit(up(m[f"{s} 뒤 원판"], z), fr) for z in (0.6, 1.0, 2.0)))
            low("앞 원판을 뒤로(틀)", (hit(up(m[f"{s} 앞 원판"], -z), fr) for z in (0.6, 1.0, 2.0)))
    return free, out


@lru_cache(None)
def key_only():
    """뒤 원판이 굴대 끝에 한 가지로만 끼워짐: 90도씩 돌려 끼울 때 겹치는 부피 [0도, 90도, 180도, 270도]"""
    a = front_local().trim_by_plane((0.0, 0.0, -1.0), -(RW1 - 0.1))
    return [hit(a, rear_local().rotate((0.0, 0.0, 90.0 * k))) for k in range(4)]


@lru_cache(None)
def finger_scan():
    """손가락(지름 16, 손잡이 길이만큼)이 손잡이를 감쌀 자리와 다른 것 사이의 가장 가까운 거리, 손잡이를 축으로 도는 앞 연결봉과 앞뒤로 떨어진 거리, 한 바퀴 도는 동안 그 연결봉이 손가락에 대해 움직이는지(세 곳에서 겹쳐 잰 부피가 변하는 몫. 0 이면 붙어 다님)"""
    best, who, own, rub = 99.0, "", 99.0, []
    for a in range(0, 360, 5):
        fz = _cyl(FING_D / 2, KN1 - FING_L, KN1, *world(float(a), CR, O1), 48)
        d = {**movers(float(a)), **(statics() if a % 15 == 0 else {})}
        own = min(own, float(fz.min_gap(d["앞 연결봉"], 25.0)))
        for v in ((0.0, 0.0, -1.0), (HW - 4.0, HW - 4.0, -1.0), (4.0 - HW, 4.0 - HW, -1.0)):      # 손가락을 연결봉 속으로 1 mm 밀어 넣은 모양(가운데와 비스듬히 옆 두 곳): 겹치는 부피가 안 변하면 봉이 손가락에 대해 안 움직임
            rub.append((v, hit(fz.translate(v), d["앞 연결봉"])))
        for k, m in d.items():
            if k not in ("손잡이", "앞 연결봉", "왼쪽 앞 원판", "왼쪽 짧은 꼬치") and _bb_hit(fz, m, 25.0):
                g = float(fz.min_gap(m, 25.0))
                if g < best:
                    best, who = g, k
    return best, who, own, max(max(q for w, q in rub if w == v) - min(q for w, q in rub if w == v) for v in {w for w, _ in rub}) / max(q for _, q in rub)


@lru_cache(None)
def slot_fit():
    """실제 입체를 잘라 본 창에 지름 7.5 손가락(살이 0.3 씩 눌림)이 들어갈 자리의 넓이: (앞 원판, 뒤 원판, 연결봉), 그리고 들어갈 수 있는 가장 굵은 원의 지름"""
    m = movers(0.0)
    fill = {"앞": unary_union([circ(PLG + 0.5, (CR, 0.0)), circ(BORE + 0.1)]), "뒤": circ(RB + 1.0), "봉": unary_union([circ(RH + 0.1, (s * D / 2 + CR, 0.0)) for s in (1, -1)])}
    sl = {"앞": (m["왼쪽 앞 원판"].translate((-O1[0], -YC, 0.0)), FW1 - 1.0, circ(R)), "뒤": (m["왼쪽 뒤 원판"].translate((-O1[0], -YC, 0.0)), RW1 - 1.0, circ(R)), "봉": (m["앞 연결봉"].translate((0.0, -YC, 0.0)), RF0 + RT / 2, None)}
    out, wide = [], 0.0
    for k, (q, z, whole) in sl.items():
        g = K.D.man_slice(q, z).union(fill[k])
        hole = unary_union([Polygon(i) for p in getattr(g, "geoms", [g]) for i in p.interiors] or [Polygon()])
        out.append(hole.buffer(-(7.5 / 2 - 0.3), 24).area)
        lo, hi = 0.0, 10.0
        while hi - lo > 0.01:
            c = (lo + hi) / 2
            lo, hi = (lo, c) if hole.buffer(-c, 24).is_empty else (c, hi)
        wide = max(wide, 2 * lo)
    return (*out, wide)


@lru_cache(None)
def seen():
    """앞에서 곧게 볼 때(5도마다 한 바퀴) 가려지지 않은 몫의 평균: (앞 연결봉, 뒤 연결봉 전체, 뒤 연결봉이 두 원판 사이에 있는 부분, 두 연결봉을 합친 넓이). 두 원판은 창의 자리가 같아 한 겹처럼 셈"""
    q = []
    for f in range(0, 360, 5):
        a = affinity.translate(rod_plan(), CR * math.cos(f * DEG), YC + CR * math.sin(f * DEG))
        b = affinity.translate(rod_plan(), -CR * math.sin(f * DEG), YC + CR * math.cos(f * DEG))
        k = unary_union([circ(KR, world(f, CR, O1)), circ(KR, world(f, CR, O2))])
        disc = unary_union([put(disc_plan(), f, c) for c in (O1, O2)])
        va, vb = a.difference(k).area, b.difference(unary_union([a, k, disc, frame_plan()])).area
        q.append((va / a.area, vb / b.area, vb / max(b.difference(unary_union([circ(R, O1), circ(R, O2)])).area, 1e-9), (va + vb) / (a.area + b.area)))
    return tuple(np.array(q).mean(0).tolist())


ASM = 0.0                                         # 조립하는 자세: 손잡이 자리가 오른쪽


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(ASM), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])                           # noqa: E731
    way = lambda m, oth, zs: max(most(up(m, z), oth) for z in zs)                          # noqa: E731
    cur = [st["틀"]]
    for s in ("왼쪽", "오른쪽"):
        out.append((f"{s} 앞 원판(틀 앞에서)", way(mv[f"{s} 앞 원판"], cur, np.arange(0.0, 40.1, 1.0))))
        cur.append(mv[f"{s} 앞 원판"])
        out.append((f"{s} 뒤 원판(틀 뒤에서)", way(mv[f"{s} 뒤 원판"], cur, -np.arange(0.0, 30.1, 1.0))))
        cur.append(mv[f"{s} 뒤 원판"])
        out.append((f"{s} 긴 꼬치(옆에서)", max(most(mv[f"{s} 긴 꼬치"].translate((float(x), 0.0, 0.0)), cur) for x in np.arange(0.0, 60.1, 2.0))))
        cur.append(mv[f"{s} 긴 꼬치"])
    out.append(("뒤 연결봉(뒤에서)", way(mv["뒤 연결봉"], cur, -np.arange(0.0, 20.1, 0.5))))
    cur.append(mv["뒤 연결봉"])
    for k in ("위 받침대", "아래 받침대"):
        out.append((k + "(뒤에서)", way(st[k], cur, -np.arange(0.0, 30.1, 1.0))))
        cur.append(st[k])
    out.append(("뒤판에 대기", max(most(up(o, z), [st["뒤판"]]) for o in cur for z in np.arange(0.0, 20.1, 2.0))))
    cur.append(st["뒤판"])
    out.append(("틀 꼬치 12개", max(way(st[f"틀 꼬치 {i + 1}"], cur, np.arange(0.0, 50.1, 5.0)) for i in range(len(H_LEG)))))
    cur += [st[f"틀 꼬치 {i + 1}"] for i in range(len(H_LEG))]
    out.append(("앞 연결봉", way(mv["앞 연결봉"], cur, np.arange(0.0, 40.1, 1.0))))
    cur.append(mv["앞 연결봉"])
    for s, k in (("왼쪽", "손잡이"), ("오른쪽", "마개")):
        out.append((k, way(mv[k], cur, np.arange(0.0, 40.1, 1.0))))
        cur.append(mv[k])
        out.append((f"{s} 짧은 꼬치(옆에서)", max(most(mv[f"{s} 짧은 꼬치"].translate((float(x), 0.0, 0.0)), cur) for x in np.arange(0.0, 40.1, 2.0))))
        cur.append(mv[f"{s} 짧은 꼬치"])
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
flip = lambda m: _flat(m.rotate((180.0, 0.0, 0.0)))                                        # noqa: E731
frame_make = lru_cache(None)(lambda: _flat(frame_asm()))
rail_make = lru_cache(None)(lambda: flip(rail_local()))
front_make = lru_cache(None)(lambda: flip(front_local()))
rear_make = lru_cache(None)(lambda: flip(rear_local()))
rod_make = lru_cache(None)(lambda: _flat(rod_local()))
knob_make = lru_cache(None)(lambda: flip(plug_local(KN1)))
cap_make = lru_cache(None)(lambda: flip(plug_local(CAP1)))

PARTS = [
    dict(file="230-frame.stl", label="틀(짧은 통 두 개가 선 네모 테)", count=1, make=frame_make, pose="납작한 뒷면을 바닥에 놓고 짧은 통 두 개가 위로 서게 뽑아요"),
    dict(file="230-rail.stl", label="받침대(구멍 여섯 개가 뚫린 긴 토막)", count=2, make=rail_make, pose="넓은 면을 바닥에 놓고 구멍이 위로 서게 뽑아요"),
    dict(file="230-front.stl", label="앞 원판(가운데에 굴대가 선 원판)", count=2, make=front_make, pose="얕은 골이 새겨진 앞면을 바닥에 놓고 굴대가 위로 서게 뽑아요"),
    dict(file="230-rear.stl", label="뒤 원판(짧은 핀이 선 원판)", count=2, make=rear_make, pose="매끈한 면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="230-rod.stl", label="연결봉(양 끝에 구멍이 있는 긴 막대)", count=2, make=rod_make, pose="납작하게 눕혀서 뽑아요"),
    dict(file="230-knob.stl", label="손잡이(긴 것)", count=1, make=knob_make, pose="굵은 쪽 끝을 바닥에 놓고 세워서 뽑아요. 테두리(바닥에 넓게 붙이는 얇은 판)를 켜요"),
    dict(file="230-cap.stl", label="마개(손잡이와 닮은 짧은 것)", count=1, make=cap_make, pose="굵은 쪽 끝을 바닥에 놓고 세워서 뽑아요. 테두리를 켜요"),
]
SKEWERS = [
    dict(len=SK_REAR, count=2, use="긴 꼬치(뒤 원판 옆에서 꽂아 굴대 끝을 잠금)", at=["왼쪽 뒤 원판", "오른쪽 뒤 원판"]),
    dict(len=SK_LEG, count=len(H_LEG), use="틀 꼬치(틀과 받침대를 지나 뒤판에)", at=list(H_LEG)),
    dict(len=SK_FRONT, count=2, use="짧은 꼬치(앞 원판 옆에서 꽂아 손잡이와 마개를 잠금)", at=["왼쪽 앞 원판", "오른쪽 앞 원판"]),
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
SWAY_TXT = 7                                      # 글에 적은 각(도). 잰 값을 올림한 것과 맞는지 검사
ONE_TXT = 20                                      # 연결봉 하나만 있을 때 사점에서 흔들리는 각(글에는 이보다 크다고 적음)
TOP_H, BOT_H = [h for h in H_LEG if K.hole(h)[1] > YC], [h for h in H_LEG if K.hole(h)[1] < YC]

GUIDE = dict(
    principle="두 바퀴를 연결봉(두 바퀴의 핀을 잇는 막대)으로 묶으면, 한쪽을 돌릴 때 다른 쪽도 똑같이 돌아요. 그런데 핀이 두 축을 잇는 줄 위에 오면 연결봉이 바퀴를 옆으로 밀지 못해요. 이 자리를 사점(데드 포인트)이라고 해요. "
              "그래서 연결봉을 앞뒤로 두 개 쓰고, 핀 자리를 90도 어긋나게 했어요. 하나가 사점에 있을 때 다른 하나는 가장 세게 밀 수 있는 자리에 있어요. 무거운 바퀴의 돌던 힘을 빌리지 않아도 막힘없이 계속 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "틀을 짧은 통이 앞을 보게 세워요. 앞 원판 2개의 굴대(가운데에서 도는 굵은 기둥)를 틀의 통에 앞에서 끼워요. 잘 도는지 돌려 봐요. 뻑뻑하면 통 안을 사포로 다듬어요.",
        f"틀 뒤로 나온 굴대 끝에 뒤 원판을 끼워요. 핀이 뒤를 보게 해요. 굴대 끝의 한 모서리가 깎여 있어서 한 가지로만 들어가요. 뒤 원판의 옆 구멍에 {SK_REAR} mm 꼬치 2개를 하나씩 끝까지 밀어 넣어요.",
        "앞 원판이 바닥에 닿게 엎어 놓아요. 뒤 원판의 두 핀에 연결봉 1개를 끼워요. 이것이 뒤 연결봉이에요. 틀 위쪽과 아래쪽 막대 뒤에 받침대를 하나씩 대요. 틀의 구멍과 받침대의 구멍이 맞아야 해요.",
        f"뒤 연결봉을 손으로 누른 채 모두 함께 세워 뒤판에 대요. {SK_LEG} mm 꼬치 {len(H_LEG)}개를 틀 앞에서 받침대를 지나 뒤판 구멍에 꽂아요. 위쪽은 {'·'.join(TOP_H)}, 아래쪽은 {'·'.join(BOT_H)}예요. 꼬치 끝이 틀 앞면과 거의 같아질 때까지 눌러요.",
        "아직 앞 연결봉은 끼우지 말고 먼저 시험해 봐요. 왼쪽 앞 원판의 둥근 가장자리를 잡고 천천히 돌려요. 한 줄 골(얕게 파인 줄)이 옆으로 누우면 뒤 연결봉이 사점이에요. 왼쪽 원판을 그대로 붙잡고 오른쪽 원판을 흔들어 봐요. "
        f"한쪽으로 {ONE_TXT}도 넘게 흔들려요. 그대로 밀면 오른쪽이 거꾸로 돌기도 해요.",
        f"두 앞 원판의 네모 구멍이 같은 쪽을 보게 돌려요. 그 앞에 남은 연결봉 1개를 대요. 왼쪽 구멍에는 손잡이를, 오른쪽 구멍에는 마개를 앞에서 끼워요. 앞 원판의 옆 구멍에 {SK_FRONT} mm 꼬치 2개를 하나씩 끝까지 밀어 넣어요. 안 들어가면 손잡이를 90도 돌려 끼워요.",
        "손잡이를 쥐고 천천히 돌려요. 두 줄 골은 앞 핀 쪽을, 한 줄 골은 뒤 핀 쪽을 가리켜요. 두 줄 골이 옆으로 누우면 앞 연결봉이 사점이에요. 이때 한 줄 골은 곧게 서 있고 뒤 연결봉이 바퀴를 돌려요. 반대쪽으로도 돌려 봐요. "
        f"사점에서 손잡이를 붙잡고 오른쪽 원판을 다시 흔들어 봐요. 이제는 한쪽으로 {SWAY_TXT}도까지만 흔들려요. 핀 둘레에 틈이 있어서예요. 연결봉이 하나일 때와 견줘 봐요.",
    ],
    ask=["앞 연결봉이 사점일 때 뒤 연결봉은 어디에 있나요? 한 바퀴 도는 동안 사점은 모두 몇 번 나올까요?",
         "두 핀 자리를 90도가 아니라 180도 어긋나게 하면 어떻게 될까요? 두 연결봉이 언제 사점이 되는지 생각해 봐요."],
    simplify=[
        "모델(책의 기계를 본뜬 3D 설계)과 크랭크, 연결봉, 두 축 사이의 비율이 같아요. 두 쌍이 90도 어긋난 것과 앞뒤로 놓인 순서도 같아요.",
        f"모델은 두 축이 위아래로 있어요. 여기서는 왼쪽과 오른쪽에 놓았어요. 뒤판은 옆으로 길어서, 옆으로 놓으면 더 크게 만들 수 있어요. 크랭크가 커야 조금 거칠게 뽑혀도 안 걸려요. 핀은 축에서 {CR:g} mm 떨어져 있어요.",
        "모델의 뒤쪽 크랭크는 가는 팔이에요. 여기서는 둥근 원판으로 바꿨어요. 팔과 연결봉이 가위처럼 엇갈리면 손가락이 낄 수 있어서예요.",
        f"연결봉을 모델보다 훨씬 넓게 했어요. 폭이 {2 * HW:.1f} mm예요. 가운데를 세게 당겨도 안 부러지게 하려고요. 대신 긴 창을 두 개씩 내어 가볍게 했어요.",
        "모델은 기둥 하나가 두 축을 받쳐요. 여기서는 네모난 틀이 받쳐요. 가운데가 뚫려 있어서 뒤 연결봉이 보여요.",
        f"모델의 원판에는 창이 없어요. 여기서는 폭 {RINGS_W[0][1] - RINGS_W[0][0]:.1f} mm보다 좁은 둥근 줄 창을 냈어요. 손가락은 안 들어가고, 원판 뒤의 연결봉이 비쳐 보여요. 그래도 뒤 연결봉은 한 바퀴 평균 절반 조금 넘게만 보여요.",
        "모델은 사점에 온 연결봉이 빨갛게 바뀌고 뒤판에 흰 줄이 있어요. 여기서는 앞 원판에 새긴 골로 알 수 있어요. 한 줄 골 끝의 둥근 고리가 뒤 핀이 있는 자리예요.",
        f"핀과 구멍 사이에 {GAP:.1f} mm쯤 틈을 두었어요. 연결봉이 조금 길거나 짧게 뽑혀도 두 연결봉이 서로 버티지 않게 하려고요. 그래서 모델에는 없는 흔들림이 생겨요.",
        "책의 그림에는 손잡이가 없어요. 여기서는 왼쪽 앞 핀을 길게 늘여 손잡이로 써요.",
    ],
    note="일곱 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "벽은 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율)은 15퍼센트로 뽑아요. 벽이 힘을 받으니 벽을 줄이지 않아요. 굴대와 손잡이 속의 구멍은 일부러 낸 거예요. 구멍 둘레에도 벽이 생겨서 더 튼튼해져요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 굴대가 뻑뻑하면 사포로 다듬어요.",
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
JOBS = (("pinch_n", "pinch_t", "pinch_f0", "pinch_g0"), ("pinch_f1", "pinch_g1", "pinch_f2", "pinch_g2"), ("pinch_f3", "pinch_g3", "pinch_f4", "pinch_g4"), ("pinch_f5", "pinch_g5", "fat_solid", "tilt_hits"),
        ("overlap_0", "overlap_1", "hold_parts", "key_only", "finger_scan", "slot_fit", "seen", "assembly_path", "walls", "anchor_pull", "looseness", "follow", "stress_rows", "rod_forces"))
AT_ONCE = 2                                       # 한꺼번에 도는 파이썬 수(같은 컴퓨터를 쓰는 사람이 있음)


def run_jobs():
    """나눠 맡긴 셈의 결과를 같은 이름의 함수가 바로 돌려주게 함"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1"}
    low = dict(creationflags=subprocess.BELOW_NORMAL_PRIORITY_CLASS) if os.name == "nt" else {}
    with ThreadPoolExecutor(AT_ONCE) as ex:
        done = list(ex.map(lambda j: subprocess.run([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env, **low), JOBS))
    for j, q in zip(JOBS, done):
        if q.returncode:
            raise RuntimeError(f"셈이 멈춤: {j}")
        for k, v in pickle.loads(q.stdout).items():
            if k != "stress_rows":
                globals()[k] = lambda v=v: v


def check():
    run_jobs()
    rows = []
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t))                              # noqa: E731
    T = GUIDE["steps"]
    name = lambda i: f"윤곽 {FAT[i][0]:+g}, 축 사이 {FAT[i][1]:+g}"                       # noqa: E731
    x0, y0, x1, y1 = frame_plan().bounds
    add("자리: 꼬치가 모두 뒤판 구멍에, 모든 부품이 뒤판의 좌우 안·바닥판 위", all(h and K.name_of(*K.hole(h)) == h for h in H_LEG) and O2[0] + R <= K.BOARD_X[1] and x1 <= K.BOARD_X[1] and y0 >= K.BASE_TOP + 2 and y1 <= K.BOARD_Y[1],
        f"두 축 ({O1[0]:g}, {YC:g}), ({O2[0]:g}, {YC:g}) mm. 틀 가로 {x0:.0f}~{x1:.0f}, 세로 {y0:.0f}~{y1:.0f}. 원판의 좌우 끝 {O2[0] + R:g}. 꼬치 {'·'.join(H_LEG)}")
    fw = follow()
    fs = fat_solid()
    add("원본과 같은 움직임: 크랭크 대 연결봉 0.30 대 1.50, 두 쌍이 90도, 두 바퀴 1:1(실제 입체를 돌려 봄)",
        abs(CR / D - M_CR / M_LEN) < 1e-9 and fs[0][0] <= TOL_V and fs[0][1] > TOL_V and fw[0][0] > 0,
        f"크랭크 {CR:g}, 두 축 사이와 연결봉 {D:g} mm(1 단위 {SC:.1f} mm). 10도마다 두 쪽으로 돌린 72자세에서 핀과 연결봉 구멍의 겹침 {fs[0][0]:.4f}, 오른쪽을 0.6도 더 늦추면 늘 {fs[0][1]:.2f} 세제곱 mm 넘게 파고듦(핀이 정말 밀고 있음). 오른쪽이 도는 빠르기는 왼쪽의 {fw[0][0]:.2f}~{fw[0][1]:.2f}배(핀 틈 때문에 조금 흔들리고, 한 바퀴는 똑같이 돎)")
    a = np.arange(0.0, 360.0, 0.5) * DEG
    m1, m2 = np.abs(np.sin(a)), np.abs(np.cos(a))
    one = looseness()[3]
    add("요점: 한 쌍이 사점일 때 다른 쌍은 힘 팔이 가장 길고, 둘이 함께 0 이 되는 때가 없음. 하나만 있으면 사점에서 갈 곳을 잃음", (m1 + m2).min() >= 1 - 1e-9 and m2[m1 < 1e-9].min() > 1 - 1e-9 and np.maximum(m1, m2).min() > 0.7 and one > 3 * looseness()[2],
        f"힘 팔(크랭크를 1 로): 합의 최솟값 {(m1 + m2).min():.3f}, 둘 가운데 긴 쪽의 최솟값 {np.maximum(m1, m2).min():.3f}. 앞 연결봉만 끼우면 사점에서 오른쪽 바퀴가 {one:.0f}도까지 뒤처져 흔들릴 수 있고, 둘 다 끼우면 {looseness()[2]:.1f}도")
    lk = [rod_lock(*q) for q in FAT]
    add(f"사점 둘레를 포함해 어느 자리에서도, 어느 쪽으로도 안 잠김: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상. 윤곽 한쪽 0.3 통통·홀쭉, 두 축 사이 0.3 멀고 가까움, 0.2 씩 겹침에서도", min(q[0] for q in lk) >= LOCK_NEED,
        "0.5도마다 두 쪽, 오른쪽이 실제로 뒤처진 자리에서. 연결봉 길이가 두 축 사이와 어긋나면 한 연결봉이 먼저 닿아 혼자 미는 것까지, 두 굴대의 앞뒤 끝이 틈 안에서 따로 비키는 것까지(그리고 그 틈의 도움을 안 치는 셈도) 넣어 가장 나쁜 것. 핀 네 자리와 굴대 두 끝의 마찰이 모두 같을 때: " + "; ".join(f"{name(i)}: {q[0]:.2f}({q[1]:.0f}도)" for i, q in enumerate(lk)))
    add("같은 오차에서 실제 입체도 끝까지 돎: 연결봉이 네 핀에 다 끼워지고, 오른쪽이 멈칫하거나 거꾸로 가지 않음", all(q[0] <= TOL_V and q[1] > TOL_V for q in fs) and all(q[0] > 0 for q in fw),
        "; ".join(f"{name(i)}: 겹침 {q[0]:.4f}, 빠르기 {p[0]:.2f}~{p[1]:.2f}배, 뒤처짐 {p[2]:.1f}도" for i, (q, p) in enumerate(zip(fs, fw))))
    lh = hand_lock()
    add(f"손잡이 끝이나 뿌리만 밀어도, 15도 비스듬히 밀어도 굴대가 안 잠김: 마찰 계수 {LOCK_NEED:g} 이상", min(lh.values()) >= LOCK_NEED, ", ".join(f"{k} {'5 넘음' if v >= 5 else format(v, '.2f')}" for k, v in lh.items()) + f". 굴대 지름 {2 * RB:g}, 받침 길이 {BL:.1f} mm")
    ld = {mu: effort(mu, 1.0)[0] for mu in (0.2, 0.3, 0.5)}
    l15 = {w: effort(0.5, 1.0, w)[0] for w in PUSH_WAYS if w != "곧게"}
    l0 = {mu: effort(mu)[0] for mu in (0.2, 0.3, 0.5)}
    say = lambda q: ", ".join(f"{k if isinstance(k, str) else f'마찰 {k:g} 에서'} {v:.2f}" for k, v in q.items())      # noqa: E731
    add(f"오른쪽 원판 맨 가장자리에 1 뉴턴 짐이 걸려도 손 10 뉴턴의 1.5배 여유(마찰 0.5 에서 {HAND / 1.5:.2f} 뉴턴 아래), 15도 비스듬히 밀면 10 뉴턴 아래", max(ld.values()) <= HAND / 1.5 and max(l15.values()) <= HAND,
        f"한 바퀴의 최댓값: {say(ld)} 뉴턴. 마찰 0.5 에서 비스듬히 {say(l15)} 뉴턴. 짐이 없으면 {say(l0)} 뉴턴. 무게는 속이 꽉 찬 것으로 셈(바퀴 한 벌 {weights()[0]:.2f}, 연결봉 {weights()[1]:.2f} 뉴턴). 두 바퀴는 고르게 돌아 1초에 두 바퀴로 돌려도 더 드는 힘이 거의 없고, 무게에 맡겨 움직이는 부품은 없음")
    sr, ref = stress_rows(), stress_rows(True)
    add(f"부러지지 않음(손 50 뉴턴, 다른 쪽을 50 까지 붙잡음, 마찰 0·0.2·0.3·0.5, 오차 일곱 가지): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f} 메가파스칼 아래. 속 채움은 안 치고 벽 4겹과 껍데기만 셈", all(q <= b for _, q, b in sr),
        f"연결봉 하나가 받는 힘 최대 {rod_forces()[0]:.0f} 뉴턴. " + "; ".join(f"{nm} {q:.1f}(한계 {b:.1f})" for nm, q, b in sr) + f". 참고(판정에 안 넣음): 두 손이 두 원판 둘레를 50 뉴턴으로 맞비틀면 연결봉 {rod_forces()[1]:.0f} 뉴턴, 한계의 {max(q / b for _, q, b in ref):.2f}배")
    ap_ = anchor_pull()
    add(f"꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, "한 손 50 뉴턴을 앞으로 당기기·밀기·비스듬히 26방향, 15도마다: " + ", ".join(f"{k} {v:.1f}" for k, v in ap_.items() if "틀" not in k) + f", 틀의 모서리와 막대 {max(v for k, v in ap_.items() if '틀' in k):.1f} 뉴턴")
    top = lambda r: max((q["F"] for q in r.values()), default=0.0)                      # noqa: E731
    tell = lambda r: "; ".join(f"{p}~{q} {v['F']:.1f}({v['f']:.0f}도, 벌어진 각 {v['ang']:.0f}도)" for (p, q), v in sorted(r.items(), key=lambda t: -t[1]["F"]))      # noqa: E731
    P = {k: globals()[f"pinch_{k}"]() for k in NIPS}
    fats = lambda c: ", ".join(f"{name(i + 1)} 에서 {top(P[f'{c}{i}']):.1f}" for i in range(6))      # noqa: E731
    add(f"손가락 끼임(공통 셈법): 손 10 뉴턴으로 돌릴 때 지름 16 손가락을 12 mm 까지 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 오차 여섯 가지에서도", max(top(P[k]) for k in ["n"] + [f"f{i}" for i in range(6)]) < PINCH_LIM,
        "윤곽의 1 mm 마다(닫히는 경계와 가장 센 자리는 0.1 mm 마다 다시), 0.5도마다, 두 방향. 예외 없음(뺀 자리 0곳): 90도 넘게 벌어지는 자리도, 원판에 덮여 손이 못 가는 자리도 다 셈. 닫히는 짝: " + tell(P["n"]) + ". " + fats("f")
        + f". 두 연결봉 사이는 가장 벌어질 때 {CR * math.sqrt(2) - 2 * HW:.1f} mm 라 지름 16 손가락도 들어가고, 그 힘이 위에 들어 있음(못 들어간다고 치지 않음). 연결봉과 손잡이·마개 짝은 사이에 앞 원판이 있어 실제로는 손가락이 못 닿지만 그대로 셈")
    add(f"가는 손가락(지름 10 을 7.5 까지)도 {PINCH_LIM:.1f} 뉴턴 아래, 같은 오차에서도", max(top(P[k]) for k in ["t"] + [f"g{i}" for i in range(6)]) < PINCH_LIM, "닫히는 짝: " + tell(P["t"]) + ". " + fats("g"))
    fd, who, own, rub = finger_scan()
    add(f"손잡이: 축에서 18 mm 이상, 앞 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR >= 18 and KN1 <= TIP and fd >= FING_NEED and own > 0 and rub < 0.01,
        f"축에서 {CR:g}, 지름 {2 * KR:g}, 길이 {KN1 - KN0:.1f}, 끝 {KN1:g}. 한 바퀴(5도마다) 가장 가까운 것 {who} {fd:.1f} mm. 앞 연결봉은 손가락 뒤 {own:.1f} mm 에 있지만 손잡이가 바로 그 핀 자리라 손과 똑같은 동그라미를 그림: 손가락과 봉을 겹쳐 잰 부피가 한 바퀴 동안 {100 * rub:.2f}퍼센트만 달라짐(손가락 뒤를 스쳐 지나가지 않음). 함께 도는 앞 원판도 뺌")
    sf = slot_fit()
    add("원판과 연결봉의 창에 손가락이 안 들어감: 입체를 잘라 지름 7.5 손가락 끝도 들어갈 자리가 없음(살이 0.3 mm 씩 눌려도)", max(sf[:3]) == 0.0 and sf[3] < 7.0, f"들어갈 자리의 넓이 앞 원판 {sf[0]:.1f}, 뒤 원판 {sf[1]:.1f}, 연결봉 {sf[2]:.1f} 제곱 mm. 창에 들어가는 가장 굵은 원의 지름 {sf[3]:.1f} mm")
    s1, s2, s3, s4 = seen()
    add("보이는 몫: 앞에서 두 연결봉이 저마다 한 바퀴 평균 50퍼센트 이상 안 가림", min(s1, s2) >= 0.5, f"5도마다. 앞 연결봉 {100 * s1:.0f}, 뒤 연결봉 {100 * s2:.0f}퍼센트(전체 넓이에 견줌. 원판의 창과 틀의 창으로 보이는 것까지, 앞 연결봉에 가린 것은 뺌). 두 원판 사이에서는 {100 * s3:.0f}퍼센트")
    o = [overlap_0(), overlap_1()]
    v, w = max((q[0], q[1]) for q in o)
    add("겹침 0: 서 있는 것끼리, 움직이는 것끼리, 움직이는 것과 서 있는 것", v <= TOL_V, f"{sum(q[2] for q in o)}자세(15도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v:.4f} 세제곱 mm {w if v > 1e-6 else ''}")
    th = tilt_hits()
    add("놀음: 바퀴가 틈만큼 가장 나쁘게 기울고 비켜도 틀에 기대는 면 말고는 안 닿음(입체를 여덟 방향으로, 12자세)", max(th) <= TOL_V and SEAT < BORE_TILT, f"기우는 각 {SEAT / DEG:.2f}도(원판이 틀의 둥근 판에 먼저 기댐. 구멍이 굴대에 걸리는 각은 {BORE_TILT / DEG:.2f}도). 겹침: 뒤판·받침대·바닥판 {th[0]:.4f}, 연결봉 {th[1]:.4f} 세제곱 mm")
    sw = looseness()
    add("흔들리는 양을 재고 학생 글에 적음", math.ceil(sw[0]) == SWAY_TXT and f"{SWAY_TXT}도까지" in T[7] and f"{ONE_TXT}도 넘게" in T[5] and sw[3] > ONE_TXT, f"핀 옆 틈 {GAP:.1f}, 굴대 틈 {CLR:g} mm(한쪽)를 다 쓸 때 손잡이를 붙잡으면 오른쪽 바퀴가 한쪽으로 {sw[1]:.1f}~{sw[0]:.1f}도. 틈을 줄이면 연결봉 길이가 0.3 mm 어긋날 때 두 연결봉이 서로 버팀")
    fr, hp = hold_parts()
    add("안 빠짐: 앞뒤로 당기면 모양이 막음(입체를 움직여 봄)", fr <= TOL_V and min(hp.values()) > 0.3, f"노는 만큼만 갔을 때 겹침 {fr:.4f}. 더 가면 걸림(겹치는 부피의 최솟값, 세제곱 mm): " + ", ".join(f"{k} {q:.1f}" for k, q in hp.items()) + ". 옆 꼬치 넷은 꼭 끼는 구멍의 마찰로 있고, 꼬치를 길이 쪽으로 미는 힘은 없음")
    ky = key_only()
    add("뒤 원판은 굴대에 한 가지로만 끼워짐(90도 어긋남이 틀릴 수 없음)", ky[0] <= TOL_V and min(ky[1:]) > 1.0, "바르게 " + f"{ky[0]:.4f}, 90도씩 돌려 끼우면 겹침 " + ", ".join(f"{q:.1f}" for q in ky[1:]) + " 세제곱 mm")
    ap = assembly_path()
    w = max(q for _, q in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    wl = walls()
    roof = min(FW1 - ZH_F - K.FIT_D / 2, ZH_F - K.FIT_D / 2 * math.sqrt(2) - FW0, ZH_R - K.FIT_D / 2 * math.sqrt(2) - RW0)
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면, 옆 꼬치 구멍의 아래위 살)", min(wl.values()) >= K.MIN_WALL and roof >= K.MIN_WALL - 1e-6, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS) + f", 옆 꼬치 구멍 아래위 {roof:.2f}")
    ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and len([k for k in {**movers(0.0), **statics()} if "꼬치" in k]) == sum(q["count"] for q in SKEWERS) and not any(RINGS.values()) and FR0 + 5 < SK_BACK + SK_LEG < FR1 and SK_BACK <= -K.BOARD_T - 2
    add("꼬치 길이 5 mm 단위·15 이상, 꼬치 수가 표와 같음, 고리 없음", ok, f"{CUT_TXT}. 틀 꼬치는 뒤판 뒤로 {-SK_BACK - K.BOARD_T:.1f} mm 나오고 앞 끝은 틀 앞면보다 {FR1 - SK_BACK - SK_LEG:.1f} mm 안쪽")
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
    used = by_len((a_, b_) for t_ in T[1:] for a_, b_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS) and cut_ == used == want and 5 <= len(T) <= 9 and all(h in T[4] for h in H_LEG) and len(T) == 8
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut_} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
COL = {"틀": ("#dbe3ec", "#64748b"), "받침대": ("#fde3c4", "#b45309"), "앞 원판": ("#93c5fd", "#1e40af"), "뒤 원판": ("#c4b5fd", "#5b21b6"), "앞 연결봉": ("#fbbf24", "#92400e"), "뒤 연결봉": ("#86efac", "#166534"), "손잡이": ("#ef4444", "#7f1d1d"), "마개": ("#fca5a5", "#7f1d1d")}


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def fronts(f):
    """{이름: 앞에서 본 모양}"""
    out = {"틀": frame_plan().difference(unary_union([circ(RB + CLR, c) for c in (O1, O2)]))}
    for s, c, nm in (("왼쪽", O1, "손잡이"), ("오른쪽", O2, "마개")):
        out[f"{s} 원판"] = put(disc_plan().difference(circ(BORE)), f, c)
        out[f"{s} 골"] = put(unary_union(marks()), f, c)
        out[nm] = circ(KR, world(f, CR, c))
        out[f"{s} 구멍"] = put(affinity.translate(plug_plan(SQC), CR, 0.0), f, c)
        out[f"{s} 짧은 꼬치"] = put(box(XE_F - SK_FRONT, -K.SKEWER_D / 2, XE_F, K.SKEWER_D / 2), f, c)
        out[f"{s} 긴 꼬치"] = put(box(XE_R - SK_REAR, -OFF_R - K.SKEWER_D / 2, XE_R, -OFF_R + K.SKEWER_D / 2), f, c)
        out[f"{s} 뒤 핀"] = circ(RP, world(f + 90, CR, c))
    out["앞 연결봉"] = affinity.translate(rod_plan(), CR * math.cos(f * DEG), YC + CR * math.sin(f * DEG))
    out["뒤 연결봉"] = affinity.translate(rod_plan(), -CR * math.sin(f * DEG), YC + CR * math.cos(f * DEG))
    ym = (YR0 + YR1) / 2
    out["받침대"] = unary_union([affinity.translate(rail_plan(), 0, YC + s * ym) for s in (1, -1)])
    return out


def arm_graph(f, x0, y0, w, h):
    """바퀴가 돈 각에 따라 두 연결봉이 미는 팔 길이(크랭크를 1 로)와 그 합(GLM 이 짠 것)"""
    def px(a):
        return x0 + w * a / 360.0

    def py(v):
        return y0 + h * (1.0 - v / 1.5)

    s = []
    for d in range(0, 361, 45):
        s.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#cbd5e1"/>' % (px(d), y0, px(d), y0 + h))
        s.append('<text x="%.1f" y="%.1f" font-size="11" fill="#334155" text-anchor="middle">%d도</text>' % (px(d), y0 + h + 16, d))
    for v in (0.0, 0.5, 1.0, 1.5):
        s.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#cbd5e1"/>' % (x0, py(v), x0 + w, py(v)))
        s.append('<text x="%.1f" y="%.1f" font-size="11" fill="#334155" text-anchor="end">%.1f</text>' % (x0 - 6, py(v) + 4, v))
    curves = (('앞 연결봉', '#2563eb', lambda a: abs(math.sin(math.radians(a)))),
              ('뒤 연결봉', '#16a34a', lambda a: abs(math.cos(math.radians(a)))),
              ('둘을 더한 것', '#dc2626', None))
    for _, col, val in curves:
        pts = []
        for d in range(0, 361, 2):
            v = val(d) if val is not None else abs(math.sin(math.radians(d))) + abs(math.cos(math.radians(d)))
            pts.append('%.1f,%.1f' % (px(d), py(v)))
        dash = ' stroke-dasharray="6,4"' if val is None else ''
        s.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="2.4"%s/>' % (' '.join(pts), col, dash))
    for i, (txt, col, _) in enumerate(curves):
        lx = x0 + 130 * i
        s.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.4"/>' % (lx, y0 - 10, lx + 24, y0 - 10, col))
        s.append('<text x="%.1f" y="%.1f" font-size="12" fill="#334155">%s</text>' % (lx + 30, y0 - 6, txt))
    s.append('<text x="%.1f" y="%.1f" font-size="12" fill="#334155" text-anchor="middle">바퀴가 돈 각</text>' % (x0 + w / 2.0, y0 + h + 34))
    f.raw(''.join(s))
    return None


def side_view(f, x0, y0, S, rows, labels):
    """오른쪽에서 본 모습: 뒤판과 바닥판, 부품 윤곽, 이름표(GLM 이 짠 것)"""
    f.at(x0, y0, S)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0, 1)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0, 1)
    for geom, fill, stroke, opacity in rows:
        f.path(geom, fill, stroke, 0.9, opacity)
    for px, py, tx, ty, text in labels:
        f.label(px, py, tx, ty, text, "start")


def draw_assembly():
    f = K.Fig(1240, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 앞 연결봉은 뒤가 비쳐 보이게 그렸어요. 점선 = 두 축을 잇는 줄(핀이 이 줄에 오면 사점). 파란 이름 = 꼬치 구멍", "s", "start", px=True)
    f.at(430, 590, 2.75)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    a = 0.0
    d = fronts(a)
    f.path(d["뒤 연결봉"], *COL["뒤 연결봉"], 1.1)
    f.path(d["틀"], *COL["틀"], 1.1)
    for s in ("왼쪽", "오른쪽"):
        f.path(d[f"{s} 원판"], *COL["앞 원판"], 1.1)
        f.path(d[f"{s} 골"], "#1e40af", "none", 0)
    f.path(d["앞 연결봉"], *COL["앞 연결봉"], 1.1, 0.72)
    for k in ("손잡이", "마개"):
        f.path(d[k], *COL[k], 1.1)
    x0, y = f.xy(O1[0] - 38, YC)
    x1, _ = f.xy(O2[0] + 38, YC)
    f.raw(f'<line x1="{x0:.1f}" y1="{y:.1f}" x2="{x1:.1f}" y2="{y:.1f}" stroke="#dc2626" stroke-width="1.6" stroke-dasharray="7,5"/>')
    for h in H_LEG:
        f.skewer_end(*K.hole(h), h, dy=-7.4)
    for px_, py_, tx, ty, t in ((O1[0] + CR, YC + 3, -45, 184, "손잡이"), (O2[0] + CR - 2, YC + 4, 90, 184, "마개"), (O1[0] - 25, YC + 25, -90, 184, "앞 원판"), (10, YC - 8, 10, 48, "앞 연결봉"), (5, YC + CR + 6, 5, 184, "뒤 연결봉"), (-30, YC - 62, -30, 14, "틀(뒤에 받침대)")):
        f.label(px_, py_, tx, ty, t, "middle")
    for c in (O1, O2):
        f.arc_arrow(c[0], c[1], 34, 200, 255)
    f.text(960, 76, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    m, st = movers(a), statics()
    rows = [(side_proj(st[k]), *(COL["받침대"] if "받침대" in k else SKC), 0.9) for k in ("위 받침대", "아래 받침대")] + [(side_proj(st[k]), *COL["틀"], 0.9) for k in ("틀",)]
    rows += [(side_proj(m[k]), *COL[c_], 0.85) for k, c_ in (("오른쪽 뒤 원판", "뒤 원판"), ("오른쪽 앞 원판", "앞 원판"), ("뒤 연결봉", "뒤 연결봉"), ("앞 연결봉", "앞 연결봉"), ("손잡이", "손잡이"), ("마개", "마개"))]
    side_view(f, 975, 590, 2.75, rows, [(4, YC + CR, 30, 180, "뒤 연결봉"), (12, YC + 35, 48, 160, "뒤 원판"), (34, YC + 35, 48, 145, "앞 원판"), (43, YC + 9, 66, YC + 28, "앞 연결봉"), (57, YC, 66, YC - 2, "손잡이"), (48, YC - 6, 66, YC - 22, "마개"), (22, 28, 40, 34, "틀"), (9, 28, 40, 20, "받침대")])
    arm_graph(f, 110, 690, 620, 130)
    f.text(790, 720, "두 연결봉이 바퀴를 미는 팔의 길이(가장 길 때가 1)", "t", "start", px=True)
    for i, t in enumerate(("0 이 되는 자리가 사점이에요. 앞 연결봉이 0 일 때", "뒤 연결봉은 1 이에요. 둘을 더하면 늘 1 이상이라", "바퀴가 막히는 자리가 없어요. 각은 손잡이가", "오른쪽에 있을 때가 0 이고 반시계 쪽으로 재요.")):
        f.text(790, 746 + 20 * i, t, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 1120)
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

    one(frame_make(), 280, 230, "틀 1개", (f"두께 {FR1 - FR0:.1f}, 통까지 전체 높이 {SLV - FR0:.1f}", f"통 구멍 지름 {2 * (RB + CLR):.1f}, 두 통 사이 {D:g}"))
    one(rail_make(), 280, 510, "받침대 2개", (f"두께 {FR0:.1f}, 폭 {YR1 - YR0:g}",))
    one(rod_make(), 280, 640, "연결봉 2개", (f"두께 {RT:g}, 폭 {2 * HW:.1f}, 구멍 지름 {2 * RH:g}, 구멍 사이 {D:g}",), 2.4)
    one(front_make(), 700, 230, "앞 원판 2개", (f"판 두께 {WT:g}, 굴대 지름 {2 * RB:g}, 전체 높이 {FW1 - RW0 - 0.2:.1f}", f"가운데에서 네모 구멍까지 {CR:g}. 옆에 꼬치 구멍"), 2.8)
    one(rear_make(), 1010, 230, "뒤 원판 2개", (f"판 두께 {WT:g}, 핀 지름 {2 * RP:.1f}, 전체 높이 {RW1 - PINB0:.1f}", f"가운데에서 핀까지 {CR:g}. 옆에 꼬치 구멍"), 2.8)
    one(knob_make(), 640, 520, "손잡이 1개", (f"지름 {2 * KR:g}, 길이 {KN1 - FW0 - 0.3:.1f}",), 5.0)
    one(cap_make(), 790, 520, "마개 1개", (f"지름 {2 * KR:g}, 길이 {CAP1 - FW0 - 0.3:.1f}",), 5.0)
    g.text(700, 700, "옆에서 본 모습(왼쪽이 뒤쪽)", "t", "start", px=True)
    for m, x, y, S_, c, t in ((front_local().translate((0, 0, -RW0)), 700, 860, 2.6, "앞 원판", "앞 원판"), (rear_local().rotate((0, 0, -90)).translate((0, 0, -PINB0)), 840, 860, 2.6, "뒤 원판", "뒤 원판"), (plug_local().translate((0, 0, -FW0)), 960, 860, 4.0, "손잡이", "손잡이"), (plug_local(CAP1).translate((0, 0, -FW0)), 1120, 860, 4.0, "마개", "마개")):
        g.at(x, y, S_)
        g.path(side_proj(m), *COL[c], 1.0)
        g.text(x + 40, 1000, t, "s", "middle", px=True)
    K.notes(g, 1070, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 안 써요.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, d = GUIDE["steps"], fronts(ASM)
    fr, sides = [d["틀"]], ("왼쪽", "오른쪽")
    fw = [d[f"{s} 원판"].difference(d[f"{s} 구멍"]) for s in sides]
    hole, groove = [d[f"{s} 구멍"] for s in sides], [d[f"{s} 골"] for s in sides]
    rear = [d[f"{s} 원판"] for s in sides] + [d[f"{s} 뒤 핀"] for s in sides]
    long_, short = [d[f"{s} 긴 꼬치"] for s in sides], [d[f"{s} 짧은 꼬치"] for s in sides]
    knob = [d["손잡이"], d["마개"]]
    push = [(c[0] + 43, YC - 18, c[0] + 22, YC - 18) for c in (O1, O2)]
    legs = list(H_LEG)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=fw + groove, old=fr),
        dict(cap=T[2], new=rear + long_, old=fr, arrows=push),
        dict(cap=T[3], new=[d["뒤 연결봉"], d["받침대"]], old=[d[f"{s} 원판"] for s in sides] + fr),
        dict(cap=T[4], old=[d["뒤 연결봉"]] + fr + fw, sk=legs, stack=[("뒤판", K.BOARD_T, "board"), ("받침대", FR0, "old"), ("틀", FR1 - FR0, "old")], stack_title="틀 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[5], old=[d["뒤 연결봉"]] + fr + fw + groove, sk_old=legs, spin=[(O1[0], O1[1], 42, 200, 260)]),
        dict(cap=T[6], new=[d["앞 연결봉"]] + knob + short, old=[d["뒤 연결봉"]] + fr + fw + hole, sk_old=legs, arrows=push),
        dict(cap=T[7], old=[d["뒤 연결봉"]] + fr + fw + groove + [d["앞 연결봉"]] + knob, sk_old=legs, spin=[(c[0], c[1], 34, 200, 260) for c in (O1, O2)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요. 2~4번은 뒤판에 대기 전에 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(ASM)
    pr = lambda f_, m: dict(kind="print", file=f"230-{f_}.stl", solid=m)                   # noqa: E731
    sk = lambda L_, at, m: dict(kind="skewer", len=L_, at=at, solid=m)                     # noqa: E731
    both = ("왼쪽", "오른쪽")
    return dict(turn=0, view=dict(az=-26, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", st["틀"])] + [pr("front", mv[f"{s} 앞 원판"]) for s in both]),
        dict(text=T[2], add=[pr("rear", mv[f"{s} 뒤 원판"]) for s in both] + [sk(SK_REAR, f"{s} 뒤 원판", mv[f"{s} 긴 꼬치"]) for s in both]),
        dict(text=T[3], add=[pr("rod", mv["뒤 연결봉"]), pr("rail", st["위 받침대"]), pr("rail", st["아래 받침대"])]),
        dict(text=T[4], add=[sk(SK_LEG, h, st[f"틀 꼬치 {i + 1}"]) for i, h in enumerate(H_LEG)]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[pr("rod", mv["앞 연결봉"]), pr("knob", mv["손잡이"]), pr("cap", mv["마개"])] + [sk(SK_FRONT, f"{s} 앞 원판", mv[f"{s} 짧은 꼬치"]) for s in both]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    data = pickle.dumps({k: globals()[k]() for k in sys.argv[2:]})
    sys.stdout.buffer.write(data)
    sys.stdout.flush()
