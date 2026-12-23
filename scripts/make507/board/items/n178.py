# 178 속도를 바꾸는 홈 크랭크 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m178.ts, 키트 kit/k178.ts(K178·kin178), 설계표 docs/mm507-sheets/178.md.
# 원문: 공구 슬라이드의 빠르기를 바꾸는 장치. 구동 축 끝의 홈 크랭크와 고정 원판의 둥근 홈에 미끄럼쇠가 함께 끼어, 크랭크가 돌면 미끄럼쇠가 축에서 멀어졌다 가까워져요.
#
# 원본 값(모델 단위)에 모두 같은 배율 SC(1.03배)를 곱해 씀: 홈 반지름 36, 편심 15.4, 연결 막대 102.9 mm. 비율은 하나도 바꾸지 않음.
# 원본과 다르게 한 것
#   1) 둥근 홈 속 미끄럼쇠 대신, 테 안에서 가운데 기둥을 안고 도는 둥근 판(미끄럼 원판)에 핀을 달음. 핀이 다니는 동그라미는 그대로. 토막이나 핀이면 마찰 0.63 에서 낌(크랭크와 홈 반지름이 25도까지 어긋남).
#   2) 앞뒤 순서: 연결 막대가 축 앞을 지나가므로, 앞에서 손으로 돌리려고 크랭크를 막대 앞에 두고 축을 앞 다리(축 다리)로 받침. 축이 원판 구멍을 지나지 않음.
#   3) 크랭크 가운데를 반지름 26 으로 넓힘: 누름 테 안쪽과 크랭크 사이가 12 mm 로 천천히 닫히는 자리를 없앰(좁은 막대면 끼임 힘 100 뉴턴).
#   4) 누름 테(원판이 앞으로 안 빠지게 가장자리를 덮음)를 더함. 원판 앞면을 테와 나란히 해 손가락이 걸릴 턱이 없음(턱이 있으면 테와 막대 사이가 28 뉴턴).
#   5) 레일의 두 턱 사이를 9.1 mm 로 좁히고 슬라이드를 그만큼 좁고 길게 함: 16.6 mm 였을 때는 손가락이 턱 사이로 들어가 연결 막대와 턱에 50 뉴턴으로 눌림. 이제는 지름 10 손가락도 못 들어감.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침 원판 0~5(기둥 ~10.9) · 누름 테 5~11.1 · 미끄럼 원판 5.3~11.1(가장자리 9.4, 핀 자리 11.6) · 연결 막대 11.85~15.7 · 홈 크랭크 16~21(핀 끝 19.2) · 축 다리 21.3~31.7 · 손잡이 팔 32.1~44.2 · 꼬치 끝 60 | 레일판 0~7.8(레일 ~11.1) · 슬라이드 8.1~11.6.
# 안 빠지게: 미끄럼 원판은 누름 테의 턱, 누름 테는 그 위에 얹힌 축 다리의 발, 연결 막대는 크랭크와 슬라이드 핀의 귀, 슬라이드는 레일 턱, 크랭크는 축 다리, 손잡이 팔은 축의 홈에 걸린 잠금 꼬치, 잠금 꼬치는 팔 속의 막힌 끝과 손잡이 꼬치.
import io
import itertools
import math
import os
import pickle
import re
import subprocess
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
import core as K  # noqa: E402

NO = 178
NAME = "속도를 바꾸는 홈 크랭크"
MODEL = "m178"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k178.ts K178) ═════════════════
M_R, M_E, M_L = 0.7, 0.3, 2.0
R = 36.0                                          # 둥근 홈(핀이 다니는 동그라미) 반지름
SC = R / M_R                                      # 51.4 mm / 단위 (50 의 1.03배)
E_, L = M_E * SC, M_L * SC
S = (55.0, 95.0)                                  # 구동 축
C = (S[0], S[1] + E_)                             # 둥근 홈의 가운데 = 슬라이드 높이

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 5.0
D0, DE, D1 = 5.3, 9.4, 11.1                       # 미끄럼 원판: 뒷면, 누름 테의 턱 밑으로 들어가는 가장자리의 윗면, 앞면(누름 테와 나란해 손가락이 걸릴 턱이 없음)
SH = 11.6                                         # 원판 핀 자리·슬라이드 윗면(연결 막대가 얹히는 곳)
M0, M1 = 11.85, 15.7                               # 연결 막대
PL_TOP, PU_TOP = 15.9, 19.2                       # 핀의 굵은 곳 끝, 핀 끝
C0, CP, C1 = 16.0, 20.6, 21.0                     # 홈 크랭크: 뒷면, 판 앞면, 축 둘레 닿는 자리의 앞면
B0, B1 = 21.3, 31.7                               # 축 다리
A0, A1 = 32.1, 44.2                               # 손잡이 팔
SHAFT_R1 = 31.9                                   # 둥근 축이 끝나고 네모가 시작하는 높이
RAIL_Z, SL0, SLC, SL1, RAIL_TOP = 7.8, 8.1, 9.6, SH, 11.1   # 레일 바닥, 슬라이드 뒷면, 옆면이 기울기 시작하는 높이, 앞면, 레일 앞면(막대가 안 스치게 낮음)
SK_BACK = -8.0
SK_AN, SK_RING, SK_LEG, SK_HAN, SK_X = 15, 20, 40, 25, 40
HB0 = 35.0                                        # 손잡이 꼬치 구멍 바닥
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.15                                        # 도는 구멍 한쪽 틈(n169·n172 와 같음. 헛도는 양을 줄임)
POST_R, HUB_TOP, HUB_Z = 4.3, D1, 8.0                # 미끄럼 원판의 기둥 반지름, 원판 가운데의 윗면, 가운데 구멍이 기둥을 안기 시작하는 높이
LIP_IN, LIP_Z, RING_TOP = 0.9, 9.7, 11.1            # 누름 테의 턱: 원판 가장자리를 덮는 폭, 원판 가장자리 위에서 밑면 높이, 테 윗면
CONE = 50.0
TC = math.tan(CONE * DEG)
DISC_R = 43.5
RIM = (44.1, 47.1)
DISC_IN = DISC_R - LIP_IN - 0.4                   # 미끄럼 원판에서 앞면까지 두꺼운 곳의 반지름(누름 테의 턱 안쪽)
PL, PU, PA = 4.1, 3.3, 3.2                        # 핀 굵은 곳(막대), 가는 곳(크랭크 홈), 슬라이드 핀 반지름
PIN_BOSS = 6.1
SHAFT = 5.5                                       # 축 반지름(가늘수록 손잡이 끝만 밀 때 덜 뻑뻑함)
SQ, SQ_GAP = 4.0, 0.1                             # 축 끝 네모의 반폭(모서리는 축 둘레에서 잘림), 손잡이 팔과의 틈
CR_HW, S_MORE = PU + CLR + 4.3, 0.6               # 크랭크 반폭, 홈이 더 긴 양
CR_HUB, CR_BOSS = 26.0, 12.0                      # 크랭크 가운데 둥근 판(손가락이 테와 크랭크 사이에 못 들어가게 넓힘), 앞면에서 축 다리에 닿는 자리의 반지름
ROD_W, EYE_A, EYE_B = 13.0, 8.2, 8.0
AE_OUT, AE_W, AE_Z = 1.5, 5.0, 15.8               # 슬라이드 핀의 귀
AE_TOP = AE_Z + AE_OUT * TC + 0.6
RH = 38.0                                         # 손잡이가 축에서 떨어진 거리
ARM_HUB, ARM_BOSS = 12.6, 7.0
LEG_W = 15.0
SL_HW, SL_X, LIP, RG, RAIL_W = 5.6, (-31.0, 14.3), 46.0, 0.3, 9.2      # 슬라이드가 좁아 젖혀지기 쉬운 만큼 오른쪽으로 8 mm 길게, 옆면은 막대 높이에 가깝게
RAIL_X, RAIL_IN = (-115.0, 4.0), 3.0               # 레일의 두 끝, 레일 바닥이 시작하는 자리(가운데는 비움)
# 잠금 꼬치: 손잡이 팔 속에 팔을 따라 누워, 축 옆의 홈에 반쯤 걸려 팔을 붙잡음. 안쪽 끝은 막혀 있고 바깥쪽 끝은 손잡이 꼬치가 막음
LK_IN, LK_OFF = 1.8, 3.1                          # 축에 파고든 깊이, 손잡이 꼬치 가운데와 옆으로 떨어진 거리(두 반지름의 합보다 작아 길을 막음)
XH = A1 - 2.1 - K.FIT_D / 2                       # 높이
LK_Y = SQ - LK_IN + K.FIT_D / 2                   # 축 가운데에서 옆으로(네모의 한 면에 직각인 쪽)
HAN_Y = LK_Y - LK_OFF
HAN_X = math.sqrt(RH * RH - HAN_Y * HAN_Y)
DRV = -math.asin(HAN_Y / RH) / DEG                # 네모를 이만큼 돌려 손잡이가 홈과 나란해짐
LK_X1 = HAN_X - math.sqrt((K.SKEWER_D / 2) ** 2 - (LK_OFF - K.SKEWER_D / 2) ** 2) - 0.4
LK_X0 = LK_X1 - SK_X
SHAFT_TOP = A1 - 0.1

H_LEG = ("S15", "U14", "N2", "L3")                 # 축 다리·누름 테·받침 원판을 함께 꿰는 꼬치
H_DISC = ("T15", "M3")                             # 누름 테와 받침 원판을 함께 꿰는 꼬치(축 다리의 발에 덮임)
H_RAIL = ("A12", "J12", "D8")                      # 레일판 꼬치(아래쪽 것은 연결 막대가 쓸고 가지 않는 왼쪽에)
LEG_DEG = 60.0                                    # 축 다리의 기울기(앞에서 봐서)

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
Z_HAND = HB0 + SK_HAN - FING_L / 2                # 손가락이 꼬치 끝 15 mm 를 밀 때의 높이


# ═════════════════ 기구(닫힌 식, k178.ts kin178 과 같은 풀이) ═════════════════
def kin(th, off=None):
    """크랭크 각 th(라디안, 반시계). off = 틈만큼 비켜난 양: S 크랭크, C 원판, B 막대의 원판 핀 쪽 눈, A 막대의 슬라이드 쪽 눈 (dx, dy), N 핀이 홈 가운데 줄에서 비켜난 양, Y 슬라이드가 위아래로 비켜난 양"""
    g = (lambda k: off.get(k, (0.0, 0.0))) if off else (lambda k: (0.0, 0.0))
    n, y = (off.get("N", 0.0), off.get("Y", 0.0)) if off else (0.0, 0.0)
    dx, dy = math.cos(th), math.sin(th)
    s, c = (S[0] + g("S")[0], S[1] + g("S")[1]), (C[0] + g("C")[0], C[1] + g("C")[1])
    qx, qy = s[0] - n * dy - c[0], s[1] + n * dx - c[1]
    b = qx * dx + qy * dy
    rho = -b + math.sqrt(b * b + R * R - qx * qx - qy * qy)
    p = (c[0] + qx + rho * dx, c[1] + qy + rho * dy)
    e = (p[0] + g("B")[0], p[1] + g("B")[1])                       # 막대의 눈 가운데
    ay = C[1] + y + g("A")[1]
    h = math.sqrt(L * L - (e[1] - ay) ** 2)
    a = (e[0] - h, ay)
    return dict(th=th, S=s, C=c, P=p, E=e, A=a, X=(a[0] - g("A")[0], C[1] + y), rho=rho, al=math.atan2(p[1] - c[1], p[0] - c[0]), be=math.atan2(e[1] - ay, h))


@lru_cache(None)
def sweep(n=720):
    return tuple(kin(2 * math.pi * i / n) for i in range(n))


def _wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


@lru_cache(None)
def kin_stats():
    s = sweep()
    x = [t["X"][0] for t in s]
    n = len(s)
    th0 = math.atan2(E_, R) / DEG                                   # 핀이 홈 가운데와 같은 높이일 때: 슬라이드가 되돌아서는 두 각
    d = [abs(x[(i + 1) % n] - x[i - 1]) / (4 * math.pi / n) for i in range(n)]
    up = [v for v, t in zip(d, s) if t["P"][1] > C[1]]
    dn = [v for v, t in zip(d, s) if t["P"][1] <= C[1]]
    return dict(rho=(min(t["rho"] for t in s), max(t["rho"] for t in s)), x=(min(x), max(x)), stroke=max(x) - min(x), fast=180 - 2 * th0, slow=180 + 2 * th0, vup=max(up), vdn=max(dn), be=max(t["be"] for t in s) / DEG,
                turns=sum(1 for i in range(n) if (x[(i + 1) % n] - x[i]) * (x[i] - x[i - 1]) < 0))


SLOT_IN, SLOT_OUT = R - E_ - S_MORE, R + E_ + S_MORE
CR_TIP = SLOT_OUT + CR_HW


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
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


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
def _hull(*cs):
    return unary_union([circ(r, c) for r, c in cs]).convex_hull


def ears(r, out, w, z, top, degs):
    """둥근 기둥(반지름 r) 끝의 귀: 밑면이 50도 원뿔 비탈(기둥 면에서 높이 z), 폭 w, 바깥으로 out"""
    q = K.prism(box(0.0, -w / 2, r + out + 2, w / 2), z - 3.0, top) ^ _cone(r - 2.0, r + out + 1.0, z - 2.0 * TC, z + (out + 1.0) * TC, n=96).__add__(_cyl(r + out + 1.0, z + (out + 1.0) * TC - 0.01, top + 9.0, n=96)) ^ _cyl(r + out, z - 3.0, top, n=96)
    m = mf.Manifold()
    for d in degs:
        m = m + q.rotate((0.0, 0.0, d))
    return m


@lru_cache(None)
def ring_plan():
    """누름 테를 앞에서 본 모양(가운데 구멍은 미끄럼 원판이 도는 자리): 테 + 축 다리의 발이 얹히는 자리(꼬치 여섯이 모두 여기)"""
    g = [circ(RIM[1], C, 64)] + [affinity.translate(f.intersection(leg_plan()), *S) for f in foot_plans()]
    for f in foot_plans():                                # 발 자리와 테를 넓게 이음
        q = affinity.translate(f.intersection(leg_plan()), *S)
        u = np.array(C) + (np.array(q.centroid.coords[0]) - np.array(C)) * 40.0 / math.hypot(q.centroid.x - C[0], q.centroid.y - C[1])
        g.append(_hull((9.0, (q.centroid.x, q.centroid.y)), (9.0, tuple(u))))
    return unary_union(g).buffer(3.0).buffer(-3.0).intersection(box(-200.0, 0.0, K.BOARD_X[1] - 0.3, 400.0))


@lru_cache(None)
def ring_asm():
    """누름 테(조립 좌표): 받침 원판 앞에 얹혀 미끄럼 원판 가장자리를 앞에서 덮음. 턱 밑면은 50도 비탈"""
    m = K.prism(ring_plan(), Z_BASE, RING_TOP)
    z1 = LIP_Z - (RIM[0] - DISC_R) * TC
    m = m - _cyl(RIM[0], Z_BASE - 1, z1, *C, 192) - _cone(RIM[0], DISC_R - (RING_TOP + 1.0 - LIP_Z) / TC, z1 - 0.001, RING_TOP + 1.0, *C, 192) - _cyl(DISC_R - LIP_IN, Z_BASE - 1, RING_TOP + 1, *C, 192)
    for h in H_LEG + H_DISC:
        m = m - _cyl(K.FIT_D / 2, Z_BASE - 1.0, RING_TOP + 1, *K.hole(h), 32)
    return m


def ear_slots(r, out, w, degs):
    """귀가 지나는 구멍: 둥근 구멍 + 귀 자리(사방 0.35 틈)"""
    return unary_union([circ(r + CLR)] + [affinity.rotate(box(0.0, -w / 2 - 0.35, r + out + 0.35, w / 2 + 0.35), d, origin=(0, 0)) for d in degs])


def long_hole(sg, x0, x1, side=0.0):
    """잠금 꼬치 구멍(x 쪽으로 곧게). 뽑을 때 위가 되는 쪽(sg = +1 이면 +z)을 45도 지붕으로 막아 서포트가 없음. side = 네모·손잡이 구멍 쪽으로 지붕을 더 올려 두 구멍 사이에 얇은 살이 안 남게 하는 폭"""
    r = K.FIT_D / 2
    q, t = r * math.sqrt(0.5), r * math.sqrt(2)
    g = circ(r, n=32).union(Polygon([(-q, q), (q, q), (0.0, t)]))
    if side:
        g = g.union(Polygon([(-side, 0.0), (0.0, 0.0), (0.0, t), (-side, t + side)])).union(box(-r, -r, 0.0, 0.0))
    return along_x(affinity.translate(affinity.scale(g, 1.0, sg, origin=(0, 0)), LK_Y, XH), x0, x1)


def drive_plan(gap=0.0):
    """축 끝의 네모(모서리는 축의 둥근 둘레에서 잘림)"""
    return box(-SQ - gap, -SQ - gap, SQ + gap, SQ + gap).intersection(circ(SHAFT + gap))


@lru_cache(None)
def crank_plan():
    out = _hull((CR_HUB, (0, 0)), (CR_HW, (SLOT_IN, 0))).union(K.stadium((SLOT_IN, 0), (SLOT_OUT, 0), 2 * CR_HW)).buffer(2.0).buffer(-2.0)
    return out.difference(K.stadium((SLOT_IN, 0), (SLOT_OUT, 0), 2 * (PU + CLR)))


@lru_cache(None)
def crank_local():
    """홈 크랭크: 원점 = 구동 축, 홈이 +x. 앞으로 둥근 축, 그 끝은 네모이고 한 면에 잠금 꼬치가 걸리는 홈"""
    m = K.prism(crank_plan(), C0, CP) + _cyl(CR_BOSS, CP - 0.01, C1, n=96) + _cyl(SHAFT, C1 - 0.01, SHAFT_R1, n=96) + K.prism(drive_plan(), SHAFT_R1 - 0.01, SHAFT_TOP).rotate((0.0, 0.0, DRV))
    return m - long_hole(1, -20.0, 20.0).rotate((0.0, 0.0, DRV))


@lru_cache(None)
def disc_plan():
    """미끄럼 원판의 앞모습. 살을 덜어 낸 구멍은 지름 9: 지름 10 손가락도 못 들어감(13 이면 가는 손가락이 들어가 앞을 지나는 크랭크와 팔에 36 뉴턴으로 눌림)"""
    g = circ(DISC_R, n=64).difference(circ(POST_R + CLR))
    for k in range(1, 10):
        g = g.difference(circ(4.5, (28.0 * math.cos(k * 36 * DEG), 28.0 * math.sin(k * 36 * DEG)), 48))
    return g


@lru_cache(None)
def disc_local():
    """미끄럼 원판: 원점 = 홈 가운데, 핀이 +x. 가운데 허브는 앞쪽 3 mm 만 기둥을 안음(막대·크랭크 힘이 걸리는 높이에 가깝게)"""
    m = K.prism(disc_plan().union(circ(POST_R + 2.5)), D0, D1) - K.prism(circ(DISC_R + 1.0, n=64).difference(circ(DISC_IN, n=64)), DE, D1 + 1.0) + _cyl(PIN_BOSS, D1 - 0.01, SH, R, 0.0, 96)
    m = m - _cyl(POST_R + CLR, D0 - 1, SH + 1, n=96) - _cyl(POST_R + CLR + 1.0, D0 - 1, HUB_Z - 1.0, n=96) - _cone(POST_R + CLR + 1.0, POST_R + CLR - 0.4, HUB_Z - 1.01, HUB_Z + 0.4, n=96).rotate((0.0, 0.0, 1.3))
    return m + _cyl(PL, SH - 0.01, PL_TOP, R, 0.0, 96) + _cyl(PU, PL_TOP - 0.01, PU_TOP, R, 0.0, 96)


@lru_cache(None)
def rod_plan():
    """연결 막대: 원점 = 슬라이드 쪽 눈, +x 끝이 원판 핀 눈. 슬라이드 쪽 구멍의 귀 자리는 막대와 직각"""
    g = unary_union([K.stadium((0, 0), (L, 0), ROD_W), circ(EYE_A), circ(EYE_B, (L, 0))]).buffer(3.0).buffer(-3.0)
    return g.difference(ear_slots(PA, AE_OUT, AE_W, (90.0, 270.0))).difference(circ(PL + CLR, (L, 0)))


@lru_cache(None)
def rod_local():
    return K.prism(rod_plan(), M0, M1)


def rail_profiles():
    """슬라이드와 레일 둘의 단면(위아래, 앞뒤). 기운 면끼리의 틈도 면에 직각으로 RG"""
    th = LIP * DEG
    dx = (SL1 - SLC) / math.tan(th)
    zc = SLC + RG * (1.0 - math.sin(th)) / math.cos(th)
    tip = SL_HW + RG / math.sin(th) - (RAIL_TOP - SLC) / math.tan(th)
    slider = Polygon([(-SL_HW, SL0), (SL_HW, SL0), (SL_HW, SLC), (SL_HW - dx, SL1), (-SL_HW + dx, SL1), (-SL_HW, SLC)])
    rail = [Polygon([(s * (SL_HW + RG), Z_BASE - 0.05), (s * (SL_HW + RG), zc), (s * tip, RAIL_TOP), (s * (SL_HW + RG + RAIL_W), RAIL_TOP), (s * (SL_HW + RG + RAIL_W), Z_BASE - 0.05)]) for s in (1.0, -1.0)]
    return slider, rail[0], rail[1], tip


SL_PROF, RAIL_U, RAIL_D, LIP_TIP = rail_profiles()
RAIL_YO = SL_HW + RG + RAIL_W


def along_x(prof, x0, x1):
    return K.prism(prof, x0, x1).rotate((90.0, 0.0, 90.0))


TOOL = Polygon([(-9.4, 3.6), (-22.0, 3.6), (-31.0, 1.2), (-31.0, -1.2), (-22.0, -3.6), (-9.4, -3.6)])      # 슬라이드 앞면(폭 7.3)보다 좁게
TOOL_TOP = 17.0


@lru_cache(None)
def slide_local():
    """공구 슬라이드: 원점 = 막대 핀. 레일에 물리는 납작한 토막 + 왼쪽으로 뾰족한 공구 + 귀 달린 핀"""
    m = along_x(SL_PROF, *SL_X) + K.prism(TOOL, SL1 - 0.01, TOOL_TOP)
    return m + _cyl(PA, SL1 - 0.01, AE_TOP - 0.05, n=96) + ears(PA, AE_OUT, AE_W, AE_Z, AE_TOP, (0.0, 180.0))


@lru_cache(None)
def arm_raw():
    """손잡이 팔의 앞모습(네모에 맞춘 좌표): 손잡이 구멍과 잠금 꼬치 길을 모두 살 2 mm 넘게 감쌈"""
    y = LK_Y + K.FIT_D / 2 + 2.1
    return _hull((ARM_HUB, (0.0, 0.0)), (ARM_BOSS, (HAN_X, HAN_Y)), (3.0, (HAN_X + 2.0, y - 3.0)))


@lru_cache(None)
def arm_plan():
    return affinity.rotate(arm_raw(), DRV, origin=(0, 0))


@lru_cache(None)
def arm_local():
    """손잡이 팔: 원점 = 구동 축, 손잡이가 +x. 네모 구멍, 팔 끝에서 파고드는 잠금 꼬치 길(안쪽 끝은 막힘), 손잡이 꼬치 구멍(잠금 꼬치 길의 바깥쪽을 막음)"""
    m = K.prism(arm_raw(), A0, A1) - K.prism(drive_plan(SQ_GAP), A0 - 1, A1 + 1) - long_hole(-1, LK_X0 - 0.2, HAN_X + 30.0, LK_OFF - K.FIT_D / 2 + 0.05) - long_hole(-1, -SQ - 0.5, SQ + 0.5, LK_Y - SQ - SQ_GAP + 0.05)
    m = m - _cyl(K.FIT_D / 2, HB0, A1 + 1, HAN_X, HAN_Y, 32) - _cone(0.4, K.FIT_D / 2, HB0 - K.FIT_D / 2 + 0.4, HB0 + 0.001, HAN_X, HAN_Y, 32)
    return m.rotate((0.0, 0.0, DRV))


def _rel(h):
    p = K.hole(h)
    return p[0] - S[0], p[1] - S[1]


FEET = (H_LEG[:2] + H_DISC[:1], H_LEG[2:] + H_DISC[1:])       # 발마다 꼬치 셋


@lru_cache(None)
def foot_plans():
    """축 다리의 두 발(축에서 본 자리): 크랭크 끝이 도는 동그라미 바깥"""
    keep = circ(CR_TIP + 0.6, n=64).union(circ(RIM[1] + 0.5, (0.0, E_), 64))
    return [_hull(*((9.0, _rel(h)) for h in q)).union(K.stadium((0, 0), tuple(np.mean([_rel(h) for h in q[:2]], axis=0)), LEG_W)).difference(keep) for q in FEET]


@lru_cache(None)
def leg_plan():
    a, b = (tuple(np.mean([_rel(h) for h in q], axis=0)) for q in (H_LEG[:2], H_LEG[2:]))
    g = unary_union([K.stadium(a, b, LEG_W), circ(13.0)] + [_hull(*((9.0, _rel(h)) for h in q)) for q in FEET]).buffer(4.0).buffer(-4.0)
    return g.intersection(box(-200.0, -200.0, K.BOARD_X[1] - S[0] - 0.3, 200.0))


@lru_cache(None)
def leg_asm():
    """축 다리(조립 좌표): 홈 크랭크 앞을 비스듬히 건너는 다리 + 양 끝의 발"""
    m = K.prism(leg_plan(), B0, B1)
    for g in foot_plans():
        m = m + K.prism(g.intersection(leg_plan()), RING_TOP, B0 + 0.01)
    m = m - _cyl(SHAFT + CLR, B0 - 1, B1 + 1, n=96)
    m = m.translate((*S, 0.0))
    for h in H_LEG:
        m = m - _cyl(K.FIT_D / 2, RING_TOP - 1, B1 + 1, *K.hole(h), 32)
    for h in H_DISC:                                      # 누름 테 꼬치의 앞 끝이 들어가는 자리
        m = m - _cyl(K.FIT_D / 2, RING_TOP - 1, SK_BACK + SK_RING + 1.0, *K.hole(h), 32)
    return m


@lru_cache(None)
def disc_base_plan():
    """받침 원판: 둥근 판 + 가운데 + 살 + 꼬치 자리"""
    g = [circ(RIM[1], C, 64).difference(circ(DISC_R - 6.5, C, 64)), circ(12.0, C)]
    g += [K.stadium(C, (C[0] + 38 * math.cos(a * DEG), C[1] + 38 * math.sin(a * DEG)), 12.0) for a in (0, 60, 120, 180, 240, 300)]
    for q in (H_LEG[:2], H_LEG[2:]):
        p = [K.hole(h) for h in q]
        m = np.mean(p, axis=0)
        u = np.array(C) + (m - np.array(C)) * 40.0 / np.linalg.norm(m - np.array(C))
        g += [affinity.translate(foot.intersection(leg_plan()), *S) for foot in foot_plans()] + [_hull(*((9.0, tuple(x)) for x in p)), _hull((13.0, tuple(m)), (13.0, tuple(u)))]
    return unary_union(g).buffer(3.0).buffer(-3.0).intersection(box(-200.0, 0.0, K.BOARD_X[1] - 0.3, 400.0))


@lru_cache(None)
def disc_base_asm():
    m = K.prism(disc_base_plan(), 0.0, Z_BASE) + _cyl(POST_R, Z_BASE - 0.01, HUB_TOP - 0.2, *C, 96)
    for h in H_LEG + H_DISC:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BASE + 1, *K.hole(h), 32)
    return m


@lru_cache(None)
def rail_base_plan():
    g = [box(RAIL_X[0], C[1] - RAIL_YO, RAIL_X[1], C[1] + RAIL_YO)]
    for h in H_RAIL:
        p = K.hole(h)
        x = min(max(p[0], RAIL_X[0] + 6.7), RAIL_X[1] - 6.7)
        g.append(_hull((6.7, p), (9.0, (min(max(p[0], RAIL_X[0] + 9.0), RAIL_X[1] - 9.0), C[1]))))
    w = box(RAIL_X[0] + 9, C[1] - RAIL_IN, RAIL_X[1] - 9, C[1] + RAIL_IN)      # 가운데는 비움(레일 바닥 턱 사이)
    return unary_union(g).buffer(3.0).buffer(-3.0).difference(unary_union([box(a, w.bounds[1], b, w.bounds[3]) for a, b in ((-104.0, -66.0), (-54.0, -13.0))]))


@lru_cache(None)
def rail_base_asm():
    m = K.prism(rail_base_plan(), 0.0, Z_BASE)
    for a, b in ((RAIL_IN, SL_HW + RG + 0.1), (-SL_HW - RG - 0.1, -RAIL_IN)):
        m = m + along_x(box(a, Z_BASE - 0.05, b, RAIL_Z), *RAIL_X).translate((0.0, C[1], 0.0))
    m = m + (along_x(RAIL_U, *RAIL_X) + along_x(RAIL_D, *RAIL_X)).translate((0.0, C[1], 0.0))
    for h in H_RAIL:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BASE + 1, *K.hole(h), 32)
    return m


H_ALL = H_LEG + H_DISC + H_RAIL


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_ALL:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {h: f"{h} 꼬치" for h in H_ALL}
STATIC = ("받침 원판", "누름 테", "레일판", "축 다리", "뒤판", "바닥판") + tuple(PEG_NAMES.values())


@lru_cache(None)
def statics():
    d = {"받침 원판": disc_base_asm(), "누름 테": ring_asm(), "레일판": rail_base_asm(), "축 다리": leg_asm()}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + (SK_LEG if h in H_LEG else SK_RING if h in H_DISC else SK_AN))
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


@lru_cache(None)
def handle_local():
    return _sk(RH, 0.0, HB0, HB0 + SK_HAN)


@lru_cache(None)
def key_local():
    return _cyl(K.SKEWER_D / 2, LK_X0, LK_X1, n=32).rotate((0.0, 90.0, 0.0)).translate((0.0, LK_Y, XH)).rotate((0.0, 0.0, DRV))


def movers(t):
    q = t["th"] / DEG
    return {"미끄럼 원판": _place(disc_local(), t["al"] / DEG, *t["C"]), "연결 막대": _place(rod_local(), t["be"] / DEG, *t["A"]), "공구 슬라이드": slide_local().translate((*t["X"], 0.0)),
            "홈 크랭크": _place(crank_local(), q, *t["S"]), "손잡이 팔": _place(arm_local(), q, *t["S"]), "손잡이 꼬치": _place(handle_local(), q, *t["S"]), "잠금 꼬치": _place(key_local(), q, *t["S"])}


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


@lru_cache(None)
def _static_overlap():
    st, best = statics(), (0.0, "")
    for p, q in itertools.combinations(st, 2):
        if {p, q} != {"뒤판", "바닥판"}:                      # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
            best = max(best, (hit(st[p], st[q]), f"{p}~{q}"))
    return best if best[0] > 0 else (0.0, "")


def overlaps(d):
    keys = list(d)
    worst, who = _static_overlap()
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            if keys[i] in STATIC and keys[j] in STATIC:        # 멈춰 있는 것끼리는 한 번만 잼
                continue
            v = hit(d[keys[i]], d[keys[j]])
            if v > worst:
                worst, who = v, f"{keys[i]}~{keys[j]}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    worst, who, n = 0.0, "", 0
    for a in range(0, 360, 5):
        v, w = overlaps(all_solids(kin(a * DEG)))
        n += 1
        if v > worst:
            worst, who = v, f"{w}(크랭크 {a}도)"
    return worst, who, n


# ═════════════════ 힘(평면 힘 평형 + 앞뒤로 젖히는 몫, 모든 접촉 같은 마찰, 아무 데도 구르지 않고 미끄러짐) ═════════════════
ZM, ZN = (M0 + M1) / 2, (C0 + PU_TOP) / 2          # 연결 막대, 크랭크 홈에 힘이 걸리는 높이
Z_POST = (HUB_Z + HUB_TOP - 0.2) / 2                       # 기둥이 원판을 옆으로 받치는 높이
Z_FLANK = (SL0 + SLC) / 2                          # 레일이 슬라이드를 옆으로 받치는 높이
RJ = dict(S=SHAFT + CLR, C=POST_R + CLR, B=PL + CLR, A=PA + CLR)
LAM = 1.0 / math.cos(LIP * DEG)                    # 기운 턱은 앞으로 당기는 힘의 LAM 배로 눌림
FACE = (DISC_R + RIM[0]) / 2                       # 원판 둘레가 받침 테에 닿는 자리
FAC = 1.0                                         # 젖히는 돌림힘을 원판 둘레의 마주 보는 두 곳(뒤는 받침 원판, 앞은 누름 테의 턱)이 짝으로 받을 때, 마찰 돌림힘 나누기 (마찰 계수 곱하기 젖히는 돌림힘)
SPAN_X, SPAN_Y = SL_X[1] - SL_X[0], SL_HW + LIP_TIP      # 슬라이드가 젖혀질 때 바닥과 턱이 받치는 폭
BODY = dict(crank=0, disc=1, rod=2, slide=3)


def _x(a, b):
    return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]


def _nrm(a):
    return np.linalg.norm(a, axis=-1)


@lru_cache(None)
def frame(key):
    """자세 묶음(도의 튜플) → 점과 빠르기(크랭크 1 라디안마다)"""
    e = 1e-5
    th = np.array(key) * DEG
    t, a, b = ([kin(float(p + d)) for p in th] for d in (0.0, -e, e))
    arr = lambda T, k: np.array([q[k] for q in T], float)   # noqa: E731
    f = {k: arr(t, k) for k in ("P", "X", "th", "al", "be", "rho")}
    f["w"] = {k: _wrap(arr(b, k) - arr(a, k)) / (2 * e) for k in ("al", "be")}
    f["vr"], f["vP"], f["vX"] = ((arr(b, k) - arr(a, k)) / (2 * e) for k in ("rho", "P", "X"))
    f["e"] = np.stack([np.cos(th), np.sin(th)], -1)
    f["n"] = np.stack([-np.sin(th), np.cos(th)], -1)
    return f


def solve(key, mu, dr, loads, unk, zs=ZN, fz=0.0):
    """자세 묶음을 한꺼번에 풂. dr = 도는 방향. loads = [(몸, 점, 힘, 높이)], unk = (몸, 점, 방향, 높이)의 크기 X 를 구함. zs = 핀과 크랭크 홈이 닿는 높이, fz = 손잡이에 걸린 힘의 앞뒤 몫(손잡이 힘에 대한 비).
    모르는 힘 11개: 축 다리→크랭크 2, 기둥→원판 2, 핀→막대 2, 막대→슬라이드 2, 핀→크랭크 홈 1, 레일→슬라이드 1, X.
    마찰: 축(두 끝이 따로 눌림), 원판 기둥 + 젖혀진 원판의 둘레(뒤는 받침 원판, 앞은 누름 테의 턱), 막대의 두 구멍, 크랭크 홈(핀은 원판과 한 몸이라 닿는 점의 미끄러짐), 레일(옆면 두 끝 + 젖혀져 바닥과 턱). 마찰 다섯을 함께 뉴턴 방법으로 풂"""
    t, n = frame(key), len(key)
    P, X, ee, nn = t["P"], t["X"], t["e"], t["n"]
    ref = [np.tile(S, (n, 1)), np.tile(C, (n, 1)), P, X]
    wa, wb, vr, vx = t["w"]["al"] * dr, t["w"]["be"] * dr, t["vr"] * dr, t["vX"][:, 0] * dr
    sx = np.sign(vx) + (vx == 0)
    hand_k = lambda x: (np.abs(x) if unk[0] == "crank" and unk[3] > B1 else 0.0) + sum(_nrm(f) for q, _, f, z in loads if q == "crank" and z > B1)   # noqa: E731
    A0, b0 = np.zeros((n, 11, 11)), np.zeros((n, 11))
    for bd, c, sg in ((0, 0, 1), (1, 2, 1), (1, 4, -1), (2, 4, 1), (2, 6, -1), (3, 6, 1)):
        q = {0: ref[0], 2: ref[1], 4: P, 6: X}[c] - ref[bd]
        for k in (0, 1):
            A0[:, 3 * bd + k, c + k] += sg
        if bd < 3:
            A0[:, 3 * bd + 2, c] -= sg * q[:, 1]
            A0[:, 3 * bd + 2, c + 1] += sg * q[:, 0]
    A0[:, 10, 9] = 1.0
    ub, up_, uv, uz = unk
    A0[:, 3 * BODY[ub]:3 * BODY[ub] + 2, 10] += uv
    if BODY[ub] < 3:
        A0[:, 3 * BODY[ub] + 2, 10] += _x(up_ - ref[BODY[ub]], uv)
    for bd, p, f, _ in loads:
        k = BODY[bd]
        b0[:, 3 * k:3 * k + 2] -= f
        if k < 3:
            b0[:, 3 * k + 2] -= _x(p - ref[k], f)
    out = dict(X=np.full(n, np.nan), F=np.zeros((n, 11)), fc=np.zeros((n, 2)), good=np.zeros(n, bool), G=np.zeros(n), tilt=np.zeros(n))

    def build(sN):
        fr = mu * np.sign(vr - (wa - dr) * sN * PU) * sN
        v, cp = nn + fr[:, None] * ee, P + (sN * PU)[:, None] * nn
        A = A0.copy()
        for bd, q in ((0, 1.0), (1, -1.0)):
            A[:, 3 * bd:3 * bd + 2, 8] += q * v
            A[:, 3 * bd + 2, 8] += q * _x(cp - ref[bd], v)
        return np.linalg.inv(A), v

    def step(z, Ai, v):
        """마찰 다섯(축, 기둥·둘레, 핀, 슬라이드 핀 돌림힘, 레일 힘) → (새 마찰 다섯, 풀이)"""
        b = b0.copy()
        b[:, 2] += z[:, 0] * dr
        b[:, 5] += z[:, 1] * np.sign(wa) + z[:, 3] * np.sign(wa - wb)
        b[:, 8] += z[:, 2] * np.sign(wb) - z[:, 3] * np.sign(wa - wb)
        b[:, 9] += sx * z[:, 4]
        x = np.einsum("nij,nj->ni", Ai, b)
        fc, B, A = x[:, 8:9] * v, x[:, 4:6], x[:, 6:8]
        on = lambda k: [(f, p, z_) for q, p, f, z_ in loads if q == k] + ([(uv * x[:, 10:], up_, uz)] if ub == k else [])   # noqa: E731
        fs = [(fc, zs)] + [(f, z_) for f, _, z_ in on("crank")]
        s0, s1 = (sum(f * (B1 - z_) for f, z_ in fs) / (B1 - B0), sum(f * (z_ - B0) for f, z_ in fs) / (B1 - B0))
        q = _nrm(s0) + _nrm(s1)
        if fz:
            h = hand_k(x[:, 10]) * fz
            q = np.hypot(q, 2 * h * RH / (B1 - B0)) + h * CR_BOSS / RJ["S"]
        mt = _nrm(sum(f * (z_ - Z_POST) for f, z_ in [(-fc, zs), (-B, ZM)] + [(f, z_) for f, _, z_ in on("disc")]))
        rl = on("rod")                                      # 막대를 옆에서 밀 때 앞뒤 높이 차이는 두 눈이 받음
        er = sum(_nrm(f) * np.abs(z_ - ZM) for f, _, z_ in rl) / (M1 - M0) * 2 if rl else 0.0
        sf = [(A, X, ZM)] + on("slide")
        ny = np.abs(x[:, 9])
        mz = sum(_x(p - X, f) for f, p, _ in sf[1:]) if len(sf) > 1 else 0.0
        a, c = SL_X[1], -SL_X[0]
        fy = -x[:, 9]                                       # 옆으로 미는 힘(레일이 받는 만큼)
        side = np.abs((fy * c + mz) / SPAN_X) + np.abs((fy * a - mz) / SPAN_X)
        my, mx = (np.abs(sum(f[:, k] * (z_ - Z_FLANK) for f, _, z_ in sf)) for k in (0, 1))
        G = np.maximum(side, ny) + (1 + LAM) * np.hypot(my / SPAN_X, mx / SPAN_Y) + 2 * z[:, 2] / SPAN_X
        g = mu * np.stack([RJ["S"] * q, RJ["C"] * _nrm(x[:, 2:4]) + FAC * mt, RJ["A"] * (_nrm(A) + er), RJ["B"] * (_nrm(B) + er), G], -1)
        return g, x, fc, G, mt
    todo = np.ones(n, bool)
    for s0 in (1.0, -1.0):
        Ai, v = build(np.full(n, s0))
        z = np.zeros((n, 5))
        for _ in range(40):
            g, x, fc, G, mt = step(z, Ai, v)
            r = g - z
            ok = np.abs(r).max(-1) < 1e-8 * (1 + np.abs(z).max(-1))
            if ok.all():
                break
            J = np.zeros((n, 5, 5))
            for j in range(5):
                h = 1e-5 * (1 + np.abs(z[:, j]))
                q = z.copy()
                q[:, j] += h
                J[:, :, j] = (step(q, Ai, v)[0] - q - r) / h[:, None]
            det = np.abs(np.linalg.det(J)) > 1e-9
            J[~det] = np.eye(5)
            z = np.where(ok[:, None], z, z - np.einsum("nij,nj->ni", np.linalg.inv(J), r))
        use = todo & ok & (x[:, 8] * s0 >= 0) & (z >= -1e-7).all(-1)
        out["X"][use], out["F"][use], out["fc"][use], out["G"][use], out["tilt"][use] = x[use, 10], x[use], fc[use], G[use], mt[use]
        out["good"] |= use
        todo &= ~use
    return out


KEY1, KEY2 = tuple(range(360)), tuple(range(0, 360, 5))
TH_DEAD = (math.degrees(math.atan2(E_, R)), 180 - math.degrees(math.atan2(E_, R)))       # 슬라이드가 되돌아서는 두 각
KEYF = tuple(sorted(set(float(a) for a in range(0, 360, 3)) | {round((c + 0.1 * k) % 360, 1) for c in TH_DEAD for k in range(-50, 51)}))


def hand(key, dr, deg=0.0, z=Z_HAND):
    """손잡이를 도는 쪽으로 미는 힘의 (몸, 점, 방향, 높이). deg 만큼 안팎으로 비스듬히"""
    t = frame(key)
    c, s_ = math.cos(deg * DEG), math.sin(deg * DEG)
    d = dr * t["n"]
    return ("crank", np.array(S) + RH * t["e"], np.stack([c * d[:, 0] - s_ * d[:, 1], s_ * d[:, 0] + c * d[:, 1]], -1), z)


def points(key, dr=1):
    """다른 부품에서 손이 닿거나 짐이 걸리는 자리: 이름 → (몸, 점, 도는 쪽 단위 벡터, 높이)"""
    t = frame(key)
    n = len(key)
    u = lambda v: v / np.maximum(_nrm(v), 1e-9)[:, None]   # noqa: E731
    sx = np.sign(t["vX"][:, 0]) + (t["vX"][:, 0] == 0)
    fx = np.stack([sx, np.zeros(n)], -1)
    mid = (t["P"] + t["X"]) / 2
    far = 2 * np.array(C) - t["P"]
    return {"공구 끝": ("slide", t["X"] + np.array([SL_X[0], 0.0]), dr * fx, TOOL_TOP), "슬라이드 핀": ("slide", t["X"], dr * fx, ZM), "연결 막대 가운데": ("rod", mid, dr * u(t["vP"] + t["vX"]), M1),
            "미끄럼 원판 가장자리": ("disc", far, dr * u(-t["vP"]), D1)}


def locked(mu, dr, key=KEY2, zs=ZN, deg=0.0, fz=0.0, z=Z_HAND):
    """손 힘 1 로 밀 때 짐을 하나도 못 움직이는 자세가 있나(짐의 크기를 풀어 0 아래면 낌)"""
    h = hand(key, dr, deg, z)
    for nm, (bd, p, v, zz) in points(key, dr).items():
        r = solve(key, mu, dr, [(h[0], h[1], h[2], h[3])], (bd, p, -v, zz), zs=zs, fz=fz)
        bad = ~(r["X"] > 0)
        if bad.any():
            return nm, key[int(np.argmax(bad))]
    return None


def lock_mu(**kw):
    lo, hi, at = 0.0, 1.6, None
    while hi - lo > 0.006:
        m = (lo + hi) / 2
        a = locked(m, 1, **kw) or locked(m, -1, **kw)
        if a:
            hi, at = m, a
        else:
            lo = m
    return lo, at


C15 = math.tan(15 * DEG)
PUSHES = {"곧게": [{}], "안팎으로 15도": [dict(deg=15.0), dict(deg=-15.0)], "앞뒤로 15도": [dict(fz=C15)], "안팎과 앞뒤로 함께 15도": [dict(deg=d, fz=C15 * math.sqrt(0.5)) for d in (10.6, -10.6)], "핀이 홈의 앞이나 뒤 모서리만 닿을 때": [dict(zs=C0), dict(zs=PU_TOP)]}


@lru_cache(None)
def locks():
    return {k: min(lock_mu(**q) for q in v) for k, v in PUSHES.items()}, [(k, a) for k, v in PUSHES.items() for q in v for dr in (1, -1) for a in [locked(LOCK_NEED, dr, key=KEY1, **q)] if a]


# ═════════════════ 부러지나 ═════════════════
DIR8 = [(math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)) for k in range(8)]


@lru_cache(None)
def cases():
    """손 10 N 과 붙잡는 힘 HOLD 까지의 모든 경우: [(이름, 마찰, 풀이, 곱하는 수, 붙잡거나 미는 힘 목록(점, 힘, 높이))].
    가) 손잡이를 10 N 으로 돌리고 다른 부품을 HOLD 까지 붙잡음, 나) 다른 부품을 10 N 으로 밀고(움직이는 쪽과 여덟 방향) 손잡이를 HOLD 까지 붙잡음. 마찰 0·0.2·0.3·0.5, 두 방향"""
    out, n = [], len(KEYF)
    for mu in (0.0, 0.2, 0.3, 0.5):
        for dr in (1, -1):
            h = hand(KEYF, dr)
            for nm, (bd, p, v, z) in points(KEYF, dr).items():
                r = solve(KEYF, mu, dr, [(bd, p, -v, z)], h)
                k = np.where(r["good"], np.minimum(HOLD, HAND / np.maximum(np.abs(np.nan_to_num(r["X"])), 1e-9)), 0.0)
                out.append((f"손잡이를 돌리고 {nm} 붙잡음", mu, r, k, [(p, -v * k[:, None], z), (h[1], h[2] * (np.nan_to_num(r["X"]) * k)[:, None], Z_HAND)]))
                for u in [v] + [np.tile(d, (n, 1)) for d in DIR8]:
                    q = (h[0], h[1], -h[2], h[3])
                    r = solve(KEYF, mu, dr, [(bd, p, u, z)], q)
                    X = np.nan_to_num(r["X"])                             # 버티는 쪽(도는 쪽의 반대)이면 붙잡는 손 50 N 까지, 도는 쪽으로 밀어야 하는 경우는 손이 돌리는 것이라 10 N 까지
                    k = np.where(r["good"], np.minimum(HAND, np.where(X >= 0, HOLD, HAND) / np.maximum(np.abs(X), 1e-9)), 0.0)
                    out.append((f"{nm} 밀고 손잡이를 붙잡음", mu, r, k, [(p, u * k[:, None], z), (h[1], q[2] * (np.nan_to_num(r["X"]) * k)[:, None], Z_HAND)]))
    return out


@lru_cache(None)
def peaks():
    """마디마다 가장 큰 힘(뉴턴)과 그때: fc 홈, B 원판 핀, A 슬라이드 핀, C 기둥, S 축, G 레일, H 손잡이, mt 원판을 젖히는 돌림힘"""
    v, at, bad = {}, {}, 0
    for nm, mu, r, k, ld in cases():
        F = r["F"]
        q = dict(fc=_nrm(r["fc"]), B=_nrm(F[:, 4:6]), A=_nrm(F[:, 6:8]), C=_nrm(F[:, 2:4]), S=_nrm(F[:, 0:2]), G=r["G"], mt=r["tilt"])
        q = {j: x * k for j, x in q.items()}
        q["H"] = _nrm(ld[1][1])
        q["pin"] = _nrm(r["fc"] * (PU_TOP - SH) + F[:, 4:6] * (ZM - SH)) * k
        bad += int((~r["good"]).sum())
        for j, x in q.items():
            x = np.where(r["good"], x, 0.0)
            i = int(np.argmax(x))
            if x[i] > v.get(j, -1.0):
                v[j], at[j] = float(x[i]), (nm, mu, KEYF[i])
    return v, at, bad


def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수) — n157 과 같은 셈"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def cut(plan, x, th):
    """+x 로 뻗은 판을 x 에서 자른 단면의 (앞뒤로 휠 때, 판 안에서 휠 때) 단면 계수"""
    g = LineString([(x, -60.0), (x, 60.0)]).intersection(plan)
    seg = sorted((q.bounds[1], q.bounds[3]) for q in getattr(g, "geoms", [g]) if q.length > 1e-6)
    y = max(abs(v) for q in seg for v in q)
    return sum(b - a for a, b in seg) * th ** 2 / 6, sum(b ** 3 - a ** 3 for a, b in seg) * th / 3 / y


def section_width(plan, c, ang_deg, lim=22.0):
    """판 위 점 c 를 지나 ang_deg 쪽으로 자른 폭(축에서 lim 까지만 함께 버틴다고 봄)"""
    u = (lim * math.cos(ang_deg * DEG), lim * math.sin(ang_deg * DEG))
    return LineString([(c[0] - u[0], c[1] - u[1]), (c[0] + u[0], c[1] + u[1])]).intersection(plan).length


@lru_cache(None)
def stress_rows():
    v, _, _ = peaks()
    mix = lambda m, t, w, wt: (m / w + math.hypot(m / w, 2 * t / wt)) / 2   # noqa: E731  굽힘과 비틀림을 함께(가장 큰 당김)
    fit = K.FIT_D
    H = max(HAND, v["H"])
    lift_ = HAND * RH                                       # 손잡이를 앞으로 10 N 당길 때 축을 젖히는 돌림힘
    m_ax = v["fc"] * ((B0 + B1) / 2 - ZN) + max(lift_, H * (Z_HAND - B1))
    drv, groove = 0.0, 0.0
    for z in np.arange(SHAFT_R1, SHAFT_TOP - 0.05, 0.1):      # 네모: 팔이 네모를 물고 있는 길이를 따라 젖힘과 돌림힘이 줄어듦(고르게 눌리는 긴 끼움)
        q = min(max((z - A0) / (SHAFT_TOP - A0), 0.0), 1.0)
        h = z - XH
        r_ = K.FIT_D / 2
        c = max(math.sqrt(max(r_ * r_ - h * h, 0.0)), r_ * math.sqrt(2) - h if r_ * math.sqrt(0.5) < h < r_ * math.sqrt(2) else 0.0)
        g = drive_plan().difference(box(-20.0, LK_Y - c, 20.0, 20.0)) if c > 0 else drive_plan()
        w = min(min(section_props(p)[3:]) for p in (g, affinity.rotate(g, 90, origin=(0, 0))))
        x = mix(max(lift_, H * (Z_HAND - z)) * (1 - 3 * q * q + 2 * q ** 3), H * RH * (1 - q), w, 1.25 * w)
        if c > 0:
            groove = max(groove, x)
        else:
            drv = max(drv, x)
    n_lk = HAND * (RH + SHAFT) / SHAFT                      # 손잡이를 앞으로 당길 때 잠금 꼬치가 받는 가장 큰 힘(네모의 버팀은 안 셈)
    n_ear = v["mt"] / FACE + HAND * (FACE + DISC_R) / FACE        # 젖힘과, 원판 가장자리를 앞으로 10 N 당기는 몫을 턱의 한 곳이 다 받음
    ear = lambda f, w, h, out: f * (out - CLR / 2) / (w * h * h / 6)   # noqa: E731
    dp = disc_plan()
    d_w = min(section_width(dp, (R - 10.0, 0.0), a, 14.0) for a in (60, 75, 90, 105, 120)) * (D1 - D0) ** 2 / 6 
    cp = crank_plan()
    crs = max(math.hypot(HAND * (CR_TIP - x) / cut(cp, x, CP - C0)[0], (v["fc"] * max(0.0, R + E_ - x) + HAND * (CR_TIP - x)) / cut(cp, x, CP - C0)[1]) for x in np.arange(SHAFT + 0.5, CR_TIP - 3, 1.0))
    rail = CR_HW - PU - CLR
    rp = rod_plan()
    rod = max(math.hypot(HAND * x * (L - x) / L / cut(rp, x, M1 - M0)[0], (HAND * x * (L - x) / L + 0.5 * (RJ["A"] * v["A"] + RJ["B"] * v["B"])) / cut(rp, x, M1 - M0)[1]) + v["B"] / (ROD_W * (M1 - M0)) for x in np.arange(1.0, L - 1.0, 2.0))
    ap = arm_raw().difference(box(LK_X0, LK_Y - fit / 2, 60.0, LK_Y + fit / 2))      # 잠금 꼬치 길은 없는 살로 셈
    arm = max(math.hypot(HAND * (RH - x) / cut(ap, x, A1 - A0)[0], H * (RH - x) / cut(ap, x, A1 - A0)[1]) for x in np.arange(ARM_HUB, RH - 3, 2.0))
    lp = leg_plan().difference(circ(SHAFT + CLR))
    span = sum(math.hypot(*np.mean([_rel(h) for h in q], axis=0)) for q in (H_LEG[:2], H_LEG[2:]))
    wd = min(section_width(lp, (0.0, 0.0), LEG_DEG + 90 + a, 13.5) for a in (-15, 0, 15))
    m_leg = HAND * span / 4 + (lift_ + H * (Z_HAND - B1) + v["fc"] * (B0 - ZN)) / 2
    leg = math.hypot(m_leg / (wd * (B1 - B0) ** 2 / 6), v["S"] * span / 4 / ((B1 - B0) * (26.0 ** 3 - (2 * SHAFT + 0.4) ** 3) / 6 / 26.0))
    leg2 = math.hypot(m_leg / (LEG_W * (B1 - B0) ** 2 / 6), v["S"] * span / 4 / ((B1 - B0) * LEG_W ** 2 / 6))
    bp = disc_base_plan()
    wall = 2 * (RAIL_TOP - Z_BASE) * RAIL_W ** 2 / 6
    return [
        ("축 뿌리(크랭크 앞면)", mix(m_ax, H * RH, _w(2 * SHAFT), 2 * _w(2 * SHAFT)), LIM_X),
        ("축의 네모", drv, LIM_X),
        ("네모의 잠금 꼬치 홈 자리", groove, LIM_X),
        ("잠금 꼬치가 걸리는 홈 턱", n_lk * LK_IN / 2 / (2 * SQ * 0.9 * (SHAFT_TOP - XH) ** 2 / 6), LIM_X),
        ("원판 핀 가는 곳 뿌리", v["fc"] * (PU_TOP - PL_TOP) / _w(2 * PU), LIM_X),
        ("원판 핀 굵은 곳 뿌리", v["pin"] / _w(2 * PL), LIM_X),
        ("미끄럼 원판 판", (v["pin"] + v["fc"] * (SH - D0)) / d_w, LIM_P),
        ("기둥 뿌리", v["C"] * (Z_POST - Z_BASE) / _w(2 * POST_R), LIM_X),
        ("누름 테의 턱(8 mm 폭만 버틴다고 봄)", ear(n_ear, 8.0, RING_TOP - LIP_Z + (RIM[0] - DISC_R) * TC, RIM[0] - DISC_R + LIP_IN), LIM_P),
        ("슬라이드 핀 뿌리", v["A"] * (ZM - SL1) / _w(2 * PA), LIM_X),
        ("슬라이드 핀의 귀", ear(HAND, AE_W, AE_TOP - AE_Z, AE_OUT), LIM_X),
        ("연결 막대", rod, LIM_P),
        ("연결 막대 눈 벽(당김, 굽은 벽이라 2.5배)", 2.5 * max(v["B"] / (EYE_B - PL - CLR), v["A"] / (EYE_A - PA - AE_OUT - 0.35)) / (2 * (M1 - M0)), LIM_P),
        ("크랭크 판", crs, LIM_P),
        ("크랭크 홈 옆 살", v["fc"] * (SLOT_OUT - SLOT_IN) / 8 / ((PU_TOP - C0) * rail ** 2 / 6), LIM_P),
        ("손잡이 팔", arm, LIM_P),
        ("축 다리 가운데(구멍 둘레)", leg, LIM_P),
        ("축 다리 살", leg2, LIM_P),
        ("받침 원판 판(기둥 둘레)", v["C"] * Z_POST / (min(section_width(bp, C, a, 14.0) for a in range(0, 180, 15)) * Z_BASE ** 2 / 6), LIM_P),
        ("레일 뿌리", (v["G"] + HAND) * (SLC - Z_BASE) / wall, LIM_X),
        ("손잡이 꼬치 휨", HAND * (Z_HAND - A1) / _w(K.SKEWER_D), LIM_SK),
        ("잠금 꼬치 휨(축 옆을 건너는 만큼)", n_lk * 2 * SHAFT / 8 / _w(K.SKEWER_D), LIM_SK),
    ]


# ═════════════════ 받침판 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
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


@lru_cache(None)
def anchor_pull():
    """판마다 자기 꼬치가 받는 가장 큰 뽑는 힘. 손 10 N(비스듬한 쪽까지 26 방향, 12 자세)이 손잡이 끝·크랭크 끝·막대·슬라이드·원판에 / 두 손이 버티는 모든 경우(cases 의 힘 그대로).
    축 다리는 앞의 힘(손잡이, 핀이 크랭크를 미는 힘)을, 받침 원판은 기둥이 받는 힘과 원판의 젖힘을, 레일판은 슬라이드가 받는 힘을 받음. 받침 원판과 누름 테는 같은 꼬치 여섯이 함께 꿰므로 한 덩어리로 셈"""
    legp = affinity.translate(unary_union([g.intersection(leg_plan()) for g in foot_plans()]), *S)
    pl = {"축 다리": (legp, [K.hole(h) for h in H_LEG]), "받침 원판": (disc_base_plan().simplify(0.2), [K.hole(h) for h in H_DISC + H_LEG]), "레일판": (rail_base_plan().simplify(0.2), [K.hole(h) for h in H_RAIL])}
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {k: 0.0 for k in pl}
    hull = {k: Polygon(orient(g.convex_hull).simplify(1.0).exterior) for k, (g, _) in pl.items()}

    def put(k, loads):
        out[k] = max(out[k], peg_pull_multi(hull[k], pl[k][1], loads)[0])
    for a in range(0, 360, 30):
        t = kin(a * DEG)
        d = np.array([math.cos(t["th"]), math.sin(t["th"])])
        for dv in dirs:
            F = tuple(HAND * x for x in dv)
            put("축 다리", [((*(np.array(S) + RH * d), Z_HAND - Z_BASE), F)])
            put("축 다리", [((*(np.array(S) + CR_TIP * d), C1 - Z_BASE), F)])
            put("받침 원판", [((*(2 * np.array(C) - np.array(t["P"])), D1), F)])
            for p, z in ((t["X"], AE_TOP), ((t["X"][0] + SL_X[0], t["X"][1]), TOOL_TOP), (((t["P"][0] + t["X"][0]) / 2, (t["P"][1] + t["X"][1]) / 2), M1)):
                put("레일판", [((*p, z), F)])
    for nm, mu, r, k, ld in cases():
        if mu not in (0.0, 0.5):
            continue
        for i in range(0, len(KEYF), 8):
            f, F = r["fc"][i] * k[i], r["F"][i] * k[i]
            P, X, hp, hf = *(frame(KEYF)[q][i] for q in ("P", "X")), ld[1][0][i], ld[1][1][i]
            put("축 다리", [((*P, ZN - Z_BASE), (*f, 0.0)), ((*hp, Z_HAND - Z_BASE), (*hf, 0.0))])
            put("받침 원판", [((*C, Z_POST), (*(-F[2:4]), 0.0))])
            put("레일판", [((*X, ZM), (*F[6:8], 0.0))] + ([((*ld[0][0][i], ld[0][2]), (*ld[0][1][i], 0.0))] if "공구" in nm or "슬라이드" in nm else []))
    return out


# ═════════════════ 손가락 끼임(점마다) ═════════════════
def nip_bodies(holes=False):
    """앞에서 손가락이 들어갈 때 만나는 것 모두(미끄럼 원판의 얇은 가장자리는 누름 테에 덮여 안 닿음): 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이).
    레일은 실제 입체를 레일 바닥 바로 위에서 잘라 앞에서 본 두 턱(그 사이 통로로 들어간 손가락과 연결 막대·슬라이드의 짝까지 셈). holes: 미끄럼 원판과 받침 원판의 구멍도 그대로(가는 손가락)"""
    skr = K.SKEWER_D / 2
    d = {"홈 크랭크": ("th", Polygon(crank_plan().exterior), C1), "미끄럼 원판": ("al", circ(DISC_IN), D1), "원판 핀 자리": ("al", circ(PIN_BOSS, (R, 0.0)), SH), "연결 막대": ("be", Polygon(rod_plan().exterior), M1),
         "슬라이드": ("X", box(SL_X[0], -SL_HW, SL_X[1], SL_HW), SL1), "공구": ("X", TOOL, TOOL_TOP), "슬라이드 핀": ("X", circ(PA + AE_OUT), AE_TOP), "손잡이 팔": ("th", arm_plan(), A1), "손잡이": ("th", circ(skr, (RH, 0.0)), HB0 + SK_HAN),
         "축 다리": ("fix", affinity.translate(Polygon(leg_plan().exterior), *S), B1), "누름 테": ("fix", ring_plan().difference(circ(DISC_R - LIP_IN, C)), RING_TOP), "받침 원판": ("fix", unary_union([Polygon(q.exterior) for q in getattr(disc_base_plan(), "geoms", [disc_base_plan()])]), Z_BASE),
         "레일": ("fix", K.D.man_project(rail_base_asm().trim_by_plane((0.0, 0.0, 1.0), RAIL_Z + 0.1)).buffer(0), RAIL_TOP), "레일판": ("fix", Polygon(rail_base_plan().exterior), Z_BASE), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 60.0)}
    for h in H_RAIL + H_LEG:                              # 누름 테 꼬치는 축 다리의 발에 덮여 안 드러남
        d[PEG_NAMES[h]] = ("fix", circ(skr, K.hole(h)), SK_BACK + (SK_LEG if h in H_LEG else SK_AN))
    if holes:
        d["미끄럼 원판"], d["받침 원판"] = ("al", disc_plan().intersection(circ(DISC_IN)), D1), ("fix", disc_base_plan(), Z_BASE)
    return d


# 손가락 끼임 공통 셈법(scratch/pinch/pinch_ref.py 를 그대로 옮김): 손가락을 지름 16 에서 12 까지 눌러 넣는 동안의 정역학
#   P * (dn + m*dt) = 손 10 N * ds,  m = max(0.2, tan(벌어진 각 / 2)),  손가락은 눌릴수록 굳음 P = F * x**2, x = (16 - 눌린 지름) / 4
#   F = min_{16 → 12} 손 10 N * ds / (x**2 * (dn + m*dt)).  두 면이 90도 넘게 벌어지면 뺌. 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈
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


PLACE = {"th": ("th", "S"), "al": ("al", "C"), "be": ("be", "A"), "X": (None, "X")}


def pinch(n=720, step=1.0, grow=0.0, first=False, part=None, thin=False, audit=None):
    """모든 짝의 끼임. grow: 윤곽을 그만큼 부풀림(출력이 크거나 작게 나올 때). first=False 면 「다른 부품이 먼저 덮은 자리」도 빼지 않고 다 셈.
    first=False 로 씀(덮인 자리 예외를 안 써도 한도 안). part = (i, m): 짝들을 m 몫으로 나눠 i 번째 몫만 셈(짝끼리는 서로 안 얽혀 결과가 같음).
    thin: 가는 손가락(들어가는 지름 10, 눌린 지름 7.5). 판정에 안 넣는 참고 값"""
    global FING_D
    ts = [kin(2 * math.pi * k / n) for k in range(n)]

    def where(kd, k):
        if kd == "fix":
            return 0.0, (0.0, 0.0)
        a, c = PLACE[kd]
        return ts[k][a] if a else 0.0, ts[k][c]
    bod = {k: (g, p.buffer(grow) if grow else p, z) for k, (g, p, z) in nip_bodies(thin).items()}
    pairs = [frozenset(q) for q in itertools.combinations(bod, 2) if bod[q[0]][0] != bod[q[1]][0]]
    skip = {q for i, q in enumerate(pairs) if part and i % part[1] != part[0]}
    keep, FING_D = FING_D, 10.0 if thin else FING_D
    try:
        out = pinch_ref(bod, where, n, lambda a, b: np.full(n, RH * 2 * math.pi / n), step=step, first=first, skip=skip, squeeze=7.5 if thin else SQUEEZE, audit=audit)
    finally:
        FING_D = keep
    return {k: {q: v[q] for q in ("F", "at", "pt", "ang")} for k, v in out.items()}


def pinch_thin():
    """참고 값: 가는 손가락(지름 10 → 7.5)으로 1도마다. (짝별 결과, 다른 부품이 먼저 덮어 뺀 자리 수, 그 가운데 가장 큰 걸음 값)"""
    au = []
    return pinch(n=360, first=True, thin=True, audit=au), len(au), max([q[6] for q in au] or [0.0])


# ═════════════════ 빨리 돌리기 ═════════════════
@lru_cache(None)
def inertia():
    """부품마다 (무게 g, 무게중심(부품 자리), 무게중심 둘레 관성 g·mm²). 꽉 찬 무게(1.24)"""
    out = {}
    for k, m in (("crank", crank_local() + arm_local() + handle_local()), ("disc", disc_local()), ("rod", rod_local()), ("slide", slide_local())):
        q = K.to_mesh(m)
        out[k] = (q.volume * 1.24e-3, np.array(q.center_mass[:2]), float(q.moment_inertia[2][2]) * 1.24e-3)
    return out


@lru_cache(None)
def fast(rps, mu):
    """1초에 rps 바퀴로 고르게 돌릴 때(무게와 빨라짐을 부품마다 실제로 걸어) 손이 내야 하는 가장 큰 힘(N)과 마디 힘 최대. 빨라짐은 크랭크 각으로 두 번 미분. 도는 부품을 더 빨리 돌리려는 힘은 크기가 같고 방향이 반대인 두 힘으로 검"""
    om, e = 2 * math.pi * rps, 1e-3
    th = np.array(KEY1) * DEG
    c = {}
    for sh in (-1, 0, 1):
        T = [kin(float(p + sh * e)) for p in th]
        for k, ang, org in (("crank", "th", "S"), ("disc", "al", "C"), ("rod", "be", "A"), ("slide", None, "X")):
            a, o, g = np.array([t[ang] if ang else 0.0 for t in T]), np.array([t[org] for t in T]), inertia()[k][1]
            c[(k, sh)] = (a, o + np.stack([np.cos(a) * g[0] - np.sin(a) * g[1], np.sin(a) * g[0] + np.cos(a) * g[1]], -1))
    zc = dict(crank=(C0 + C1) / 2, disc=(D0 + D1) / 2, rod=ZM, slide=(SL0 + SL1) / 2)
    ld = []
    for k in zc:
        m, _, J = inertia()[k]
        acc = (c[(k, 1)][1] - 2 * c[(k, 0)][1] + c[(k, -1)][1]) / e ** 2 * om ** 2          # mm/s²
        aa = (_wrap(c[(k, 1)][0] - c[(k, 0)][0]) - _wrap(c[(k, 0)][0] - c[(k, -1)][0])) / e ** 2 * om ** 2
        g = c[(k, 0)][1]
        ld.append((k, g, -m * 1e-6 * (acc + np.array([0.0, 9810.0])), zc[k]))
        if k in ("disc", "rod"):
            f = np.stack([np.zeros(len(th)), -J * 1e-6 * aa / 20.0], -1)
            ld += [(k, g + np.array([10.0, 0.0]), f, zc[k]), (k, g - np.array([10.0, 0.0]), -f, zc[k])]
    X = F = 0.0
    for dr in (1, -1):
        r = solve(KEY1, mu, dr, ld, hand(KEY1, dr))
        if not r["good"].all():
            return 1e9, 1e9
        X, F = max(X, float(np.abs(r["X"]).max())), max(F, float(_nrm(r["fc"]).max()), *(float(_nrm(r["F"][:, i:i + 2]).max()) for i in (0, 2, 4, 6)))
    return X, F


# ═════════════════ 놀음 ═════════════════
CLR_J = {"S": CLR, "C": CLR, "B": CLR, "A": CLR}


@lru_cache(None)
def arm_play():
    """손잡이 팔과 축 사이 네모·잠금 꼬치의 헐거움을 입체로 잼: 팔이 돌 수 있는 각(도, 한쪽). 꼬치는 두 구멍에 꼭 끼는 것으로 보지 않고 가운데 놓인 채 팔·축과 닿을 때까지"""
    c, k = crank_local(), key_local()
    lo, hi = 0.0, 8.0
    for _ in range(12):
        m = (lo + hi) / 2
        a = arm_local().rotate((0.0, 0.0, m))
        if hit(a, c) > 1e-3 or min(hit(a, k.rotate((0.0, 0.0, m * f))) + hit(c, k.rotate((0.0, 0.0, m * f))) for f in (0.0, 0.25, 0.5, 0.75, 1.0)) > 1e-3:
            hi = m
        else:
            lo = m
    return lo


def _grad(th):
    """틈 1 mm 가 슬라이드를 얼마나 움직이나(손잡이는 멈춤): {마디: (d/dx, d/dy)}, 홈·레일은 수"""
    h = 1e-4
    x = lambda off: kin(th, off)["X"][0]   # noqa: E731
    g = {j: tuple((x({j: u}) - x({j: (-u[0], -u[1])})) / (2 * h) for u in ((h, 0.0), (0.0, h))) for j in CLR_J}
    for j in "NY":
        g[j] = (x({j: h}) - x({j: -h})) / (2 * h)
    return g


def worst_off(th, sg, k=1.0):
    g = _grad(th)
    o = {j: tuple(sg * k * CLR_J[j] * x / (math.hypot(*g[j]) or 1.0) for x in g[j]) for j in CLR_J}
    o["N"], o["Y"] = sg * k * CLR * math.copysign(1.0, g["N"]), sg * k * RG * math.copysign(1.0, g["Y"])
    return o


@lru_cache(None)
def backlash():
    """[(크랭크 각, 손잡이를 붙잡았을 때 슬라이드가 노는 거리 mm, 되돌릴 때 손잡이가 헛도는 각 도)]. 손잡이 팔의 헐거움까지. 슬라이드가 되돌아서는 두 자리에서는 틈이 천천히 메워지므로 양쪽 끝 자세를 실제로 찾음"""
    out, n = [], 720
    lo = [kin(2 * math.pi * i / n, worst_off(2 * math.pi * i / n, -1))["X"][0] for i in range(n)]
    hi = [kin(2 * math.pi * i / n, worst_off(2 * math.pi * i / n, 1))["X"][0] for i in range(n)]
    for i in range(0, n, 10):
        w = hi[i] - lo[i]
        j = 0                                             # 슬라이드가 그 자리에 붙잡혀 있을 때 손잡이가 갈 수 있는 두 끝
        k = 0
        x = (hi[i] + lo[i]) / 2
        while j < n // 2 and lo[(i + j) % n] <= x <= hi[(i + j) % n]:
            j += 1
        while k < n // 2 and lo[(i - k) % n] <= x <= hi[(i - k) % n]:
            k += 1
        out.append((i * 360 / n, w, (j + k - 1) * 360 / n + 2 * arm_play()))
    return out


PAIRS = (("축 다리", "홈 크랭크"), ("받침 원판", "미끄럼 원판"), ("누름 테", "미끄럼 원판"), ("미끄럼 원판", "홈 크랭크"), ("미끄럼 원판", "연결 막대"), ("연결 막대", "공구 슬라이드"), ("레일판", "공구 슬라이드"))


@lru_cache(None)
def play_solid(sgs=(1, -1)):
    """놀음 셈을 실제 입체로 확인: 틈의 0.95배를 쓴 자세에서 겹침이 0, 1.4배에서는 여섯 마디가 모두 파고듦. 돌려줌 (0.95배 겹침 최대, 어디, 1.4배에서 파고든 부피의 최솟값)"""
    st, worst, who, bite = statics(), 0.0, "", 1e9
    fix = {k: st[k] for k in ("받침 원판", "누름 테", "레일판", "축 다리")}
    for a in range(0, 360, 30):
        for sg in sgs:
            d = {**movers(kin(a * DEG, worst_off(a * DEG, sg, 0.95))), **fix}
            for p, q in itertools.combinations(d, 2):
                v = hit(d[p], d[q])
                if v > worst:
                    worst, who = v, f"{p}~{q}(크랭크 {a}도)"
            d = {**movers(kin(a * DEG, worst_off(a * DEG, sg, 1.4))), **fix}
            bite = min([bite] + [hit(d[p], d[q]) for p, q in PAIRS if p != "누름 테"])
    return worst, who, bite


# ═════════════════ 안 빠짐 ═════════════════
def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


def up(m, z):
    return m.translate((0.0, 0.0, float(z)))


@lru_cache(None)
def keeps(angs=tuple(range(0, 360, 30))):
    """부품을 앞(또는 옆)으로 0.02 mm 씩 옮겨 처음 닿는 거리와, 그 뒤 더 갔을 때 막는 부품에 걸리는 부피의 최솟값: {이름: (처음 닿는 거리의 최댓값, 걸리는 부피의 최솟값, 막는 것)}. 30도마다"""
    st, out = statics(), {}

    def put(nm, mv, oth, zs, by):
        """mv(z) = z 만큼 옮긴 입체, oth = 막는 것들"""
        lo, hi = 0.0, zs[0]
        full = lambda z: max(hit(mv(z), o) for o in oth)   # noqa: E731
        for _ in range(6):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if full(m) > TOL_V else (m, hi)
        g, v, b = out.get(nm, (0.0, 1e9, by))
        out[nm] = (max(g, hi), min([v] + [full(z) for z in zs]), by)
    for a in angs:
        t = kin(a * DEG)
        d = movers(t)
        put("홈 크랭크를 앞으로", lambda z: up(d["홈 크랭크"], z), [st["축 다리"]], (0.8, 2.0, 5.0), "축 다리")
        put("연결 막대의 핀 쪽을 앞으로", lambda z: tilt_solid(d["연결 막대"], z / L, t["be"] / DEG + 90.0 - 180.0, (*t["A"], M0)), [d["홈 크랭크"]], (0.8, 2.0, 4.0), "홈 크랭크")
        put("연결 막대의 슬라이드 쪽을 앞으로", lambda z: tilt_solid(d["연결 막대"], -z / L, t["be"] / DEG + 90.0 - 180.0, (*t["P"], M0)), [d["공구 슬라이드"]], (0.9, 1.3, 1.8), "슬라이드 핀의 귀")
        put("공구 슬라이드를 앞으로", lambda z: up(d["공구 슬라이드"], z), [st["레일판"]], (0.8, 1.5, 2.5), "레일 턱")
        put("미끄럼 원판을 앞으로", lambda z: up(d["미끄럼 원판"], z), [st["누름 테"]], (0.8, 1.3, 1.8), "누름 테의 턱")
        far = 2 * np.array(C) - np.array(t["P"])
        put("미끄럼 원판의 핀 반대쪽을 앞으로", lambda z: tilt_solid(up(d["미끄럼 원판"], 0.3 * min(z, 1.0)), z / (2 * R), t["al"] / DEG - 90.0, (*t["P"], D1)), [st["누름 테"]], (2.2, 3.0, 4.0), "누름 테의 턱")
    put("누름 테를 앞으로", lambda z: up(st["누름 테"], z), [st["축 다리"]], (0.5, 1.0, 2.0), "축 다리의 발")
    d = movers(kin(0.0))
    put("손잡이 팔을 앞으로", lambda z: up(d["손잡이 팔"], z), [d["잠금 꼬치"]], (0.6, 1.5, 3.0), "잠금 꼬치")
    put("잠금 꼬치를 앞으로", lambda z: up(d["잠금 꼬치"], z), [d["홈 크랭크"]], (0.6, 1.0, 1.4), "축의 홈")
    e = (math.cos(DRV * DEG), math.sin(DRV * DEG))
    put("잠금 꼬치를 팔 끝 쪽으로", lambda z: d["잠금 꼬치"].translate((e[0] * z, e[1] * z, 0.0)), [d["손잡이 꼬치"]], (1.0, 2.0, 4.0), "손잡이 꼬치")
    put("잠금 꼬치를 안쪽으로", lambda z: d["잠금 꼬치"].translate((-e[0] * z, -e[1] * z, 0.0)), [d["손잡이 팔"]], (0.8, 1.5, 3.0), "팔 속의 막힌 끝")
    return out


# ═════════════════ 놀음으로 이웃과 닿나 ═════════════════
JOINTS = {frozenset(p) for p in PAIRS} | {frozenset(p) for p in (("연결 막대", "홈 크랭크"), ("축 다리", "손잡이 팔"), ("홈 크랭크", "손잡이 팔"), ("홈 크랭크", "잠금 꼬치"), ("손잡이 팔", "잠금 꼬치"), ("손잡이 팔", "손잡이 꼬치"), ("홈 크랭크", "손잡이 꼬치"), ("손잡이 꼬치", "잠금 꼬치"))}
PLAY_Z = dict(crank=(B0 - C1, C0 - PL_TOP + 0.4), disc=(0.45, D0 - Z_BASE), rod=(0.8, M0 - SH + D0 - Z_BASE), slide=(RG / math.cos(LIP * DEG), SL0 - RAIL_Z))
TILT = dict(crank=min(2 * CLR / (B1 - B0), (B0 - C1 + A0 - B1) / (CR_BOSS + ARM_HUB)), disc=0.85 / (2 * DISC_R), slide=(RG / math.cos(LIP * DEG) + SL0 - RAIL_Z) / (2 * SL_HW))


@lru_cache(None)
def deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤). 기우는 몫은 부품의 먼 끝에서"""
    d = {k: (0.0, 0.0, 0.0) if k in ("뒤판", "바닥판", "받침 원판", "누름 테", "레일판", "축 다리") else (0.1, 0.1, 0.1) for k in STATIC}
    c, q, s = TILT["crank"], TILT["disc"], TILT["slide"]
    d["홈 크랭크"] = (CLR + c * 13.0, PLAY_Z["crank"][0] + c * CR_TIP, PLAY_Z["crank"][1] + c * CR_TIP)
    d["손잡이 팔"] = (CLR + c * 16.0 + RH * arm_play() * DEG, 0.8 + c * (RH + ARM_BOSS), A0 - B1)
    d["손잡이 꼬치"], d["잠금 꼬치"] = (CLR + c * 32.0 + RH * arm_play() * DEG, 1.0, A0 - B1), d["손잡이 팔"]
    d["미끄럼 원판"] = (CLR + q * 10.0, PLAY_Z["disc"][0] + q * DISC_R, PLAY_Z["disc"][1])
    d["연결 막대"] = (2 * CLR + max(q, s) * 10.0, PLAY_Z["rod"][0], PLAY_Z["rod"][1])
    d["공구 슬라이드"] = (RG + s * 10.0, PLAY_Z["slide"][0] + s * SL_HW, PLAY_Z["slide"][1])
    return d


@lru_cache(None)
def play_hits():
    """맞닿아 움직이는 짝 밖의 모든 쌍, 한 바퀴 15도마다: 두 부품이 저마다 나쁜 쪽으로 움직인 몫을 한 부품에 몰아 실제 입체를 옮겨 봄(옆으로 여덟 방향, 앞뒤로 0·절반·끝까지). 돌려줌 (겹친 부피의 최댓값, 어디, 살펴본 쌍)"""
    dl, worst, who, seen = deltas(), 0.0, "", set()
    for a in range(0, 360, 15):
        d = all_solids(kin(a * DEG))
        for p, q in itertools.combinations(d, 2):
            if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 6.0) or d[p].min_gap(d[q], 6.0) >= 6.0:
                continue
            seen.add((p, q))
            side = dl[p][0] + dl[q][0]
            for fz in (dl[p][1] + dl[q][2], -(dl[p][2] + dl[q][1])):
                for k, z in itertools.product(range(8), (0.0, 0.5, 1.0)):
                    v = hit(d[p].translate((side * math.cos(k * math.pi / 4), side * math.sin(k * math.pi / 4), z * fz)), d[q])
                    if v > worst:
                        worst, who = v, f"{p}~{q}(크랭크 {a}도)"
    return worst, who, sorted(seen)


@lru_cache(None)
def tilt_gaps():
    """부품 셋을 놀음만큼 여덟 방향으로 실제로 기울여(30도마다), 맞닿아 움직이는 짝 밖의 부품까지 가장 가까운 거리: [(부품, 거리, 무엇, 크랭크 각, 기운 각)]"""
    st, out = statics(), []
    for nm, key, zc, own in (("홈 크랭크", "crank", (B0 + B1) / 2, ("손잡이 팔", "손잡이 꼬치", "잠금 꼬치")), ("미끄럼 원판", "disc", D0, ()), ("공구 슬라이드", "slide", SL0, ())):
        best = (3.0, "모두 3 mm 넘게 멂", 0)
        for a in range(0, 360, 30):
            t = kin(a * DEG)
            d = movers(t)
            c = dict(crank=S, disc=C, slide=t["X"])[key]
            oth = {k: m for k, m in {**d, **st}.items() if k not in (nm,) + own}
            for az in range(0, 360, 45):
                for n_ in (nm,) + own:
                    m = tilt_solid(d[n_], TILT[key], az, (*c, zc))
                    for k, q in oth.items():
                        if frozenset((n_, k)) in JOINTS or not _bb_hit(m, q, 3.0):
                            continue
                        g = float(m.min_gap(q, 3.0))
                        if g < best[0]:
                            best = (g, f"{n_}~{k}", a)
        out.append((nm, *best, TILT[key] / DEG))
    return out


# ═════════════════ 손가락 자리 ═════════════════
@lru_cache(None)
def finger_scan():
    """꼬치 끝 15 mm 를 감싼 지름 16 손가락에서 다른 부품까지. 손잡이 팔은 손잡이와 한 덩어리로 돌아 따로 잼(겹치지만 않으면 됨)"""
    best, who, own, tip = 1e9, "", 1e9, HB0 + SK_HAN
    for a in range(0, 360, 5):
        t = kin(a * DEG)
        fz = _cyl(FING_D / 2, tip - FING_L, tip, S[0] + RH * math.cos(t["th"]), S[1] + RH * math.sin(t["th"]), 48)
        for k, m in all_solids(t).items():
            if k == "손잡이 꼬치" or not _bb_hit(fz, m, 16.0):
                continue
            g = float(fz.min_gap(m, 16.0))
            if k in ("손잡이 팔", "잠금 꼬치"):
                own = min(own, g)
            elif g < best:
                best, who = g, k
    return best, who, tip, own


# ═════════════════ 조립 길 ═════════════════
TH_ASM = 60.0 * DEG                               # 조립할 때 핀의 자리(오른쪽 위)


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t0, t = statics(), kin(0.0), kin(TH_ASM)
    mv, out = movers(t), []
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=1.0: max(most(up(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    out.append(("책상에서 미끄럼 원판을 받침 원판 기둥에", down(mv["미끄럼 원판"], [st["받침 원판"]], 20.0, 0.5)))
    out.append(("책상에서 누름 테를 얹기", down(st["누름 테"], [st["받침 원판"], mv["미끄럼 원판"]], 20.0, 0.5)))
    unit = [st["받침 원판"], st["누름 테"], mv["미끄럼 원판"]]
    out.append(("누름 테 꼬치", max(down(st[PEG_NAMES[h]], unit, 30.0, 4.0) for h in H_DISC)))
    unit += [st[PEG_NAMES[h]] for h in H_DISC]
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("셋을 한 덩어리로 뒤판에", max(down(m, cur, 30.0, 2.0) for m in unit)))
    cur += unit
    sl = slide_local()
    out.append(("책상에서 막대를 슬라이드와 직각으로 끼우기", max(hit(up(rod_local().rotate((0.0, 0.0, 90.0)), z), sl) for z in np.arange(0.0, 12.0, 0.4))))
    out.append(("막대를 눕히기", max(hit(rod_local().rotate((0.0, 0.0, a)), sl) for a in np.arange(0.0, 90.1, 3.0))))
    rb = rail_base_asm().translate((-t["X"][0], -t["X"][1], 0.0))
    x0 = RAIL_X[0] - SL_X[1] - t["X"][0] - 1.0
    out.append(("슬라이드를 레일 왼쪽에서 밀어 넣기", max(max(hit(m.translate((float(x), 0.0, 0.0)), rb) for m in (sl, rod_local())) for x in np.arange(x0, 0.1, 1.5))))
    unit = [mv["연결 막대"], mv["공구 슬라이드"], st["레일판"]]
    out.append(("레일판을 막대·슬라이드와 함께", max(down(m, cur, 20.0, 0.5) for m in unit)))
    cur += unit
    for h in H_RAIL:
        out.append(("레일판 꼬치", down(st[PEG_NAMES[h]], cur, 40.0, 4.0)))
        cur.append(st[PEG_NAMES[h]])
    out.append(("홈 크랭크", down(mv["홈 크랭크"], cur, 20.0, 0.5)))
    cur.append(mv["홈 크랭크"])
    out.append(("축 다리", down(st["축 다리"], cur, 30.0, 0.5)))
    cur.append(st["축 다리"])
    for h in H_LEG:
        out.append(("축 다리 꼬치", down(st[PEG_NAMES[h]], cur, 50.0, 4.0)))
        cur.append(st[PEG_NAMES[h]])
    out.append(("손잡이 팔", down(mv["손잡이 팔"], cur, 20.0, 0.5)))
    cur.append(mv["손잡이 팔"])
    e = (math.cos(TH_ASM + DRV * DEG), math.sin(TH_ASM + DRV * DEG))
    out.append(("잠금 꼬치를 팔 끝에서", max(most(mv["잠금 꼬치"].translate((e[0] * x, e[1] * x, 0.0)), cur) for x in np.arange(0.0, 60.0, 2.0))))
    cur.append(mv["잠금 꼬치"])
    out.append(("손잡이 꼬치", down(mv["손잡이 꼬치"], cur, 30.0, 2.0)))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(disc_base_asm()))
ring_make = lru_cache(None)(lambda: _flat(ring_asm()))
rail_make = lru_cache(None)(lambda: _flat(rail_base_asm()))
disc_make = lru_cache(None)(lambda: _flat(disc_local()))
rod_make = lru_cache(None)(lambda: _flat(rod_local()))
slide_make = lru_cache(None)(lambda: _flat(slide_local()))
crank_make = lru_cache(None)(lambda: _flat(crank_local()))
leg_make = lru_cache(None)(lambda: _flat(leg_asm().rotate((180.0, 0.0, 0.0))))
arm_make = lru_cache(None)(lambda: _flat(arm_local().rotate((180.0, 0.0, 0.0))))

PARTS = [
    dict(file="178-base.stl", label="받침 원판(가운데 기둥이 선 둥근 판)", count=1, make=base_make, pose="뒤판에 닿는 면을 바닥에 놓고 기둥이 위로 서게 뽑아요"),
    dict(file="178-ring.stl", label="누름 테(안쪽 가장자리가 얇게 튀어나온 둥근 테)", count=1, make=ring_make, pose="뒷면을 바닥에 놓고 뽑아요. 안쪽 구멍이 넓은 쪽이 바닥이에요. 턱 밑이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="178-disc.stl", label="미끄럼 원판(핀이 하나 달린 둥근 판)", count=1, make=disc_make, pose="넓은 면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="178-rail.stl", label="레일판(슬라이드가 다니는 길)", count=1, make=rail_make, pose="뒤판에 닿는 면을 바닥에 놓고 뽑아요. 레일 턱이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="178-slide.stl", label="공구 슬라이드(왼쪽이 뾰족한 토막)", count=1, make=slide_make, pose="납작한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요. 핀 끝의 귀 밑이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="178-rod.stl", label="연결 막대(양 끝에 구멍이 있는 긴 막대)", count=1, make=rod_make, pose="납작하게 놓고 뽑아요"),
    dict(file="178-crank.stl", label="홈 크랭크(긴 홈과 축이 있는 판)", count=1, make=crank_make, pose="넓은 면을 바닥에 놓고 축이 위로 서게 뽑아요"),
    dict(file="178-leg.stl", label="축 다리(축을 잡아 주는 다리)", count=1, make=leg_make, pose="납작한 앞면을 바닥에 놓고 두 발이 위로 서게 뽑아요"),
    dict(file="178-arm.stl", label="손잡이 팔(네모 구멍이 있는 짧은 팔)", count=1, make=arm_make, pose="납작한 앞면을 바닥에 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_LEG, count=len(H_LEG), use="축 다리 꼬치(축 다리·누름 테·받침 원판을 지나 뒤판에)", at=list(H_LEG)),
    dict(len=SK_HAN, count=1, use="손잡이(손잡이 팔의 구멍 끝까지)", at=[]),
    dict(len=SK_X, count=1, use="잠금 꼬치(손잡이 팔 끝에서 속으로, 축의 홈에 걸림)", at=[]),
    dict(len=SK_RING, count=len(H_DISC), use="누름 테 꼬치(누름 테와 받침 원판을 지나 뒤판에)", at=list(H_DISC)),
    dict(len=SK_AN, count=len(H_RAIL), use="레일판 꼬치(레일판을 지나 뒤판에)", at=list(H_RAIL)),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{n} mm {c}개" for n, c in sorted(by.items(), reverse=True))


_KS, _BL, CUT_TXT = kin_stats(), backlash(), _cut_text()
LASH_X, LASH_H, LASH_M = max(b for _, b, _ in _BL), max(c for _, _, c in _BL), sorted(c for _, _, c in _BL)[len(_BL) // 2]     # 슬라이드가 노는 거리, 손잡이가 헛도는 각(가장 클 때, 보통)

GUIDE = dict(
    principle="크랭크는 축에서 비껴난 곳을 돌리는 팔이에요. 슬라이드는 길을 따라 곧게 미끄러지는 토막이에요. 이 기계는 쇠를 깎는 공구를 단 슬라이드를 왔다 갔다 하게 해요. 그런데 가는 쪽과 오는 쪽의 빠르기가 달라요. "
              "홈 크랭크에는 긴 홈이 뚫려 있고, 그 홈에 핀(짧은 기둥)이 끼어 있어요. 핀은 미끄럼 원판에 붙어 있어서 늘 똑같은 동그라미만 그려요. "
              f"그 동그라미의 가운데가 크랭크의 축보다 {E_:.0f} mm 위에 있어요. 그래서 크랭크가 돌면 핀이 축에서 멀어졌다 가까워져요({_KS['rho'][0]:.0f}~{_KS['rho'][1]:.0f} mm). "
              "핀이 위에 있으면 크랭크가 길어진 셈이라 핀이 빨리 움직이고, 아래에 있으면 짧아진 셈이라 천천히 움직여요. 연결 막대가 그 움직임을 슬라이드에 전해요. "
              f"크랭크가 한 바퀴 도는 동안 슬라이드는 {_KS['stroke']:.0f} mm를 한 번 갔다 와요. 한쪽으로 갈 때는 {_KS['fast']:.0f}도만 돌리면 되고, 돌아올 때는 {_KS['slow']:.0f}도를 돌려야 해요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 멈춤 고리는 쓰지 않아요.",
        "책상에서 해요. 받침 원판을 기둥이 위로 오게 놓아요. 그 기둥에 미끄럼 원판의 가운데 구멍을 끼워요. 핀이 위를 보게 해요. 술술 도는지 돌려 봐요.",
        f"그 위에 누름 테를 얹어요. 안쪽 구멍이 좁은 쪽이 앞이에요. 셋을 한 덩어리로 들고 뒤판 앞에 대요. {SK_RING} mm 꼬치 {len(H_DISC)}개를 누름 테와 받침 원판을 지나 {'·'.join(H_DISC)} 구멍에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. 핀이 오른쪽 위에 오게 돌려 두어요.",
        "책상에서 해요. 연결 막대의 귀 모양 구멍을 공구 슬라이드의 핀에 끼워요. 이때 막대를 슬라이드와 직각으로 세워야 들어가요. 끼운 뒤 막대를 오른쪽으로 눕히면 핀의 귀에 걸려서 안 빠져요. 이제 슬라이드를 레일판의 왼쪽 끝에서 밀어 넣어요. 입체 그림은 뒤판에 놓일 자리에 그린 모습이에요.",
        f"레일판을 뒤판에 대면서 연결 막대의 둥근 구멍을 미끄럼 원판의 핀에 끼워요. {SK_AN} mm 꼬치 {len(H_RAIL)}개를 {'·'.join(H_RAIL)} 구멍에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요.",
        "홈 크랭크를 연결 막대 앞에 대요. 축이 앞을 보게 하고, 긴 홈에 미끄럼 원판의 핀 끝을 끼워요. 다음 단계까지 손으로 받치고 있어요.",
        f"축 다리의 가운데 구멍을 크랭크의 축에 끼워요. 두 발은 누름 테에 닿고, 아까 꽂은 꼬치 끝은 발 밑의 구멍에 들어가요. {SK_LEG} mm 꼬치 {len(H_LEG)}개를 {'·'.join(H_LEG)} 구멍에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. 이제 크랭크도 연결 막대도 앞으로 안 빠져요.",
        f"손잡이 팔을 크랭크의 긴 홈과 같은 쪽을 보게 하고, 네모 구멍을 축 끝에 끼워요. 팔 끝의 옆면에 난 구멍으로 {SK_X} mm 꼬치를 끝까지 밀어 넣어요. 이 꼬치가 축의 홈에 걸려서 팔이 안 빠져요. 잘 안 들어가면 팔을 빼서 네모를 돌려 끼워요. "
        f"그다음 팔 앞의 구멍에 {SK_HAN} mm 꼬치를 끝까지 꽂아요. 이 꼬치가 손잡이예요. 먼저 넣은 꼬치가 도로 나오지 못하게 막기도 해요.",
        f"손잡이를 잡고 화살표 쪽(시계 반대 방향)으로 천천히 돌려요. 핀이 위를 지날 때 슬라이드가 왼쪽으로 빨리 가고, 아래를 지날 때 오른쪽으로 천천히 돌아와요. 거꾸로 돌리면 왼쪽으로 갈 때가 느려요. 구멍마다 틈이 있어서 돌리는 쪽을 바꾸면 손잡이가 {LASH_M:.0f}도쯤 헛돌아요. "
        f"슬라이드가 되돌아서는 두 자리에서는 원래 거의 안 움직여서 {LASH_H:.0f}도쯤까지 헛돌아요. 도는 동안 크랭크와 막대 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["손잡이를 똑같은 빠르기로 돌려 보세요. 슬라이드가 왼쪽으로 갈 때와 오른쪽으로 갈 때, 어느 쪽이 더 빠른가요? 그때 핀은 축의 위에 있나요, 아래에 있나요?",
         "쇠를 깎을 때는 천천히, 빈손으로 돌아올 때는 빨리 움직이면 무엇이 좋을까요?"],
    simplify=[
        f"길이의 비율은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 크기만 이 사이트의 다른 번호보다 {SC / 50:.2f}배로 키웠어요. 핀이 그리는 동그라미의 반지름은 {R:.0f} mm, 축이 비껴난 거리는 {E_:.1f} mm예요.",
        "책의 기계는 멈춰 있는 원판에 둥근 홈을 파고 그 속에 작은 미끄럼쇠를 끼워요. 여기서는 홈이 없어요. 대신 핀이 달린 둥근 판을 가운데 기둥에 끼워 통째로 돌게 했어요. 작은 토막은 플라스틱끼리 뻑뻑할 때 홈 벽에 끼어 멈추기 쉬워서예요. 핀이 다니는 길은 똑같은 동그라미예요.",
        "누름 테는 책에 없는 부품이에요. 둥근 판이 기울거나 앞으로 빠지지 않게 가장자리를 앞에서 덮어 줘요.",
        "책의 기계는 축이 뒤에서 원판의 구멍을 지나 나오고 연결 막대가 맨 앞에 있어요. 여기서는 앞에서 손으로 돌리려고 크랭크와 축을 막대 앞에 두었어요. 그래서 축을 앞에서 잡아 주는 다리와 손잡이 팔을 더했어요.",
        f"크랭크의 가운데를 반지름 {CR_HUB:.0f} mm로 넓혔어요. 책에서는 처음부터 끝까지 좁은 막대예요. 크랭크와 누름 테 사이에 손가락이 끼지 않게 하려고요.",
        f"책의 그림에는 슬라이드가 안 보여요. 3D 설계가 왼쪽에 레일과 슬라이드를 더했고, 여기서도 그대로 따랐어요. 구멍마다 틈이 있어서 손잡이를 꽉 잡아도 슬라이드는 많게는 {LASH_X:.0f} mm쯤 놀아요.",
    ],
    note="아홉 가지 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. "
         "축과 핀에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "움직임은 모두 홈과 핀과 막대가 직접 전해요. 무게에 맡기는 곳은 없어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    st = statics()
    bs = [m.bounding_box() for a in range(0, 360, 5) for m in movers(kin(a * DEG)).values()] + [st[k].bounding_box() for k in ("받침 원판", "누름 테", "레일판", "축 다리")]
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


@lru_cache(None)
def solid_kin_error():
    """실제 부품 입체를 높이마다 잘라, 핀과 구멍 벽 사이의 틈이 설계한 틈과 어긋나는 최댓값(mm): 기둥, 원판 핀(막대 구멍·크랭크 홈), 슬라이드 핀, 축. 12자세"""
    worst, st = 0.0, statics()
    for a in range(0, 360, 30):
        t = kin(a * DEG)
        d = movers(t)
        for pin, hole, z, c, r in ((st["받침 원판"], d["미끄럼 원판"], 10.0, C, POST_R), (d["미끄럼 원판"], d["연결 막대"], ZM, t["P"], PL), (d["미끄럼 원판"], d["홈 크랭크"], ZN, t["P"], PU),
                                   (d["공구 슬라이드"], d["연결 막대"], ZM, t["X"], PA), (d["홈 크랭크"], st["축 다리"], 26.0, S, SHAFT)):
            p, h = K.D.man_slice(pin, z).intersection(circ(r + 0.1, c)), K.D.man_slice(hole, z)
            worst = max(worst, abs(p.distance(h) - CLR), abs(p.area / (math.pi * r * r) - 1.0))
    return worst


GROWS, NIP = (0.0, 0.3, -0.3), 3
KEEP_PARTS = (tuple(range(0, 360, 60)), tuple(range(30, 360, 60)))
JOBS = tuple((f"pinch(grow={g}, part=({i}, {NIP}))",) for g in GROWS for i in range(NIP)) + (("pinch_thin()",),) + tuple((f"keeps({q})",) for q in KEEP_PARTS) + tuple((f"play_solid(({q},))",) for q in (1, -1)) + (
    ("play_hits()", "tilt_gaps()"), ("nominal_overlaps()", "locks()"), ("peaks()", "stress_rows()", "anchor_pull()"), ("solid_kin_error()", "_walls()", "finger_scan()", "assembly_path()", "extent()"))


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n168·n171 처럼). 꼬치 굵기는 환경 변수로 넘김"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    procs = [subprocess.Popen([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env) for j in JOBS]
    out = {}
    for j, q in zip(JOBS, procs):
        raw = q.communicate()[0]
        if q.returncode:
            raise RuntimeError(f"셈이 멈춤: {j}")
        out.update(pickle.loads(raw))
    h = [out[f"keeps({q})"] for q in KEEP_PARTS]
    out["keeps()"] = {k: (max(q[k][0] for q in h), min(q[k][1] for q in h), h[0][k][2]) for k in h[0]}
    a, b = (out[f"play_solid(({q},))"] for q in (1, -1))
    out["play_solid()"] = (*max(a[:2], b[:2]), min(a[2], b[2]))
    for g in GROWS:
        out[f"pinch {g}"] = {k: v for i in range(NIP) for k, v in out[f"pinch(grow={g}, part=({i}, {NIP}))"].items()}
    return out


def check():
    rows, ks, job = [], _KS, run_jobs()
    lo_x, hi_x, lo_y, hi_y = job["extent()"]
    ok = all(K.name_of(*K.hole(n)) == n for n in H_ALL) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침이 뒤판 안", ok,
                      f"축 다리·누름 테·받침 원판 {'·'.join(H_LEG)}, 누름 테·받침 원판 {'·'.join(H_DISC)}(축 다리의 발 밑), 레일판 {'·'.join(H_RAIL)}. 축 ({S[0]:g}, {S[1]:g}), 원판 가운데 ({C[0]:g}, {C[1]:.2f}). "
                      f"한 바퀴 동안 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    err = job["solid_kin_error()"]
    ok = abs(ks["rho"][0] / SC - 0.40) < 0.002 and abs(ks["rho"][1] / SC - 1.00) < 0.002 and abs(ks["stroke"] / SC - 1.40) < 0.005 and ks["turns"] == 2 and ks["vup"] > 1.9 * ks["vdn"]
    rows.append(K.row("원본과 같은 움직임(설계표 값): 크랭크 길이가 변하고, 슬라이드는 한 바퀴에 한 번, 한쪽은 빠르고 한쪽은 느림", ok and err < 0.03,
                      f"핀이 축에서 떨어진 거리 {ks['rho'][0]:.2f}~{ks['rho'][1]:.2f} mm, 배율로 나누면 {ks['rho'][0] / SC:.3f}~{ks['rho'][1] / SC:.3f}(설계표 0.40~1.00). 행정 {ks['stroke']:.2f} mm({ks['stroke'] / SC:.3f}, 설계표 1.40), 되돌아서는 곳 {ks['turns']}. "
                      f"빠른 쪽 {ks['fast']:.1f}도, 느린 쪽 {ks['slow']:.1f}도, 가장 빠를 때 크랭크 1라디안에 {ks['vup']:.1f}와 {ks['vdn']:.1f} mm, 막대 기울기 최대 {ks['be']:.1f}도. 실제 부품 입체를 높이마다 잘라 잰 핀·축의 틈 다섯 곳의 어긋남 최대 {err:.3f} mm(12자세)"))
    v1, w1, n1 = job["nominal_overlaps()"]
    rows.append(K.row("실제 입체끼리 겹침 0(한 바퀴)", v1 <= TOL_V, f"{n1}자세(5도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    dl = deltas()
    hv, hw, hs = job["play_hits()"]
    rows.append(K.row("놀음: 두 부품이 저마다 가장 나쁜 쪽으로 움직이고 기울어도 이웃과 맞닿지 않음", hv <= TOL_V,
                      "움직일 수 있는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15) + f". 두 부품 몫을 더해 입체를 옆 여덟 방향·앞뒤로 옮긴 겹침 최대 {hv:.4f} {hw}. 6 mm 안에 드는 쌍: "
                      + ", ".join(f"{a}~{b}" for a, b in hs)))
    tg = job["tilt_gaps()"]
    rows.append(K.row("실제 입체를 기울여도 이웃에 안 닿음(여덟 방향, 30도마다)", all(g >= 0.3 for _, g, *_ in tg), "; ".join(f"{nm} {th:.2f}도 기울 때 {w} {g:.2f} mm(크랭크 {a}도)" for nm, g, w, a, th in tg)))
    pv, pw, pb = job["play_solid()"]
    rows.append(K.row("헛도는 양을 입체로 확인하고 학생 글에 적음", f"{LASH_H:.0f}도" in GUIDE["steps"][8] and f"{LASH_M:.0f}도" in GUIDE["steps"][8] and f"{LASH_X:.0f} mm" in GUIDE["simplify"][5] and pv <= TOL_V and pb > TOL_V,
                      f"핀·축·홈·레일의 틈(한쪽 {CLR:g} mm, 레일 {RG:g})을 모두 나쁜 쪽으로 옮긴 자세: 손잡이를 붙잡으면 슬라이드가 {min(b for _, b, _ in _BL):.2f}~{LASH_X:.2f} mm 놀고, 돌리는 쪽을 바꾸면 손잡이가 {min(c for _, _, c in _BL):.1f}~{LASH_H:.1f}도(가운데 값 {LASH_M:.1f}) 헛돎. 손잡이 팔과 축의 네모 헐거움 {2 * arm_play():.1f}도(입체로 잼) 포함. "
                      f"틈의 0.95배를 쓴 실제 입체 24자세(30도마다) 겹침 {pv:.4f} {pw}, 1.4배에서는 여섯 마디가 모두 {pb:.2f} 세제곱 mm 넘게 파고듦"))
    kp = job["keeps()"]
    rows.append(K.row("앞으로 안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 조금씩 옮겨 봄)", all(z < 1.0 and v > 0.3 for z, v, _ in kp.values()),
                      "늦어도 여기서 닿고, 더 가면 걸리는 부피(30도마다): " + "; ".join(f"{k} {z:.2f} mm·{v:.1f}({b})" for k, (z, v, b) in kp.items())
                      + ". 막는 순서: 미끄럼 원판은 누름 테, 누름 테와 크랭크는 축 다리, 연결 막대는 크랭크와 슬라이드 핀, 슬라이드는 레일, 손잡이 팔은 축의 홈에 걸린 잠금 꼬치, 잠금 꼬치는 팔 속의 막힌 끝과 손잡이 꼬치가 막고, 축 다리와 레일판은 꼬치가 뒤판에 붙잡음(아래 꼬치 뽑힘 검사)"))
    lk, l77 = job["locks()"]
    rows.append(K.row(f"어느 자리에서도 안 끼임: 손잡이 꼬치의 끝만 한 손가락으로 옆으로 밀 때 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", min(v for v, _ in lk.values()) >= LOCK_NEED and not l77,
                      "모든 접촉에 같은 마찰, 짐은 공구 끝·슬라이드 핀·막대 가운데·원판 가장자리 어디에 걸려도, 두 방향: " + ", ".join(f"{k} {v:.3f}" for k, (v, _) in lk.items()) + f". {LOCK_NEED:g} 에서 1도마다 잠긴 자리 {len(l77)}곳. 원본처럼 핀만 둥근 홈에 끼우면 0.63 에서 잠겨 원판으로 바꿈"))
    e0 = 0.0
    for nm, (bd, p, v, z) in points(KEY2).items():         # 마찰 0: 손이 한 일 = 짐이 받은 일
        r = solve(KEY2, 0.0, 1, [(bd, p, -v, z)], hand(KEY2, 1))
        f = frame(KEY2)
        sp = {"slide": np.abs(f["vX"][:, 0]), "disc": _nrm(f["vP"]), "rod": _nrm(f["vP"] + f["vX"]) / 2}[bd]
        e0 = max(e0, float(np.abs(r["X"] * RH - sp).max()))
    top = lambda mu: max(float(np.where(r["good"], np.abs(np.nan_to_num(r["X"])), 1e9).max()) for dr in (1, -1) for bd, p, v, z in points(KEY1, dr).values() for r in [solve(KEY1, mu, dr, [(bd, p, -v, z)], hand(KEY1, dr))])   # noqa: E731
    need = {mu: top(mu) for mu in (0.2, 0.3, 0.5)}
    sl = {mu: fast(0.05, mu)[0] for mu in (0.2, 0.3, 0.5)}
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감(손잡이 끝만 밀고 어디에든 1 뉴턴 짐이 걸려도 마찰 0.5 에서 1.5배 이상)", HAND / max(sl.values()) >= 1.5 and HAND / need[0.5] >= 1.5 and e0 < 1e-3,
                      "부품 무게를 모두 걸고 천천히 돌릴 때 손 힘: " + ", ".join(f"마찰 {mu:g} 에서 {v:.2f}" for mu, v in sl.items()) + " 뉴턴. 가장 나쁜 자리에 1 뉴턴 짐이 걸릴 때: " + ", ".join(f"마찰 {mu:g} 에서 {v:.2f}" for mu, v in need.items()) + f" 뉴턴. 마찰 0 에서 풀이가 일의 양과 어긋나는 값 {e0:.6f} 뉴턴밀리미터"))
    ff = {(r_, mu): fast(r_, mu)[0] for r_ in (1.0, 2.0) for mu in (0.3, 0.5)}
    f77 = fast(2.0, LOCK_NEED)[0]
    rows.append(K.row("1초에 두 바퀴로 돌려도 돌아감(부품 무게와 빨라짐을 모두 걸고, 여유는 마찰 0.5 에서 5배·0.77 에서 1.1배 이상)", HAND / ff[(2.0, 0.5)] >= 5.0 and HAND / f77 >= 1.1,
                      ", ".join(f"1초 {r_:g}바퀴·마찰 {mu:g} 에서 손 {v:.2f}" for (r_, mu), v in ff.items()) + f", 1초 2바퀴·마찰 {LOCK_NEED:g} 에서 {f77:.2f} 뉴턴. 무게에 맡겨 움직이는 부품은 없음(원본도 홈과 막대로 이어져 같음)"))
    st, (pk, _, bad_) = job["stress_rows()"], job["peaks()"]
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(a <= b for _, a, b in st) and bad_ == 0,
                      f"경우: 손잡이를 10 뉴턴으로 돌리는데 다른 부품을 {HOLD:g} 뉴턴까지 붙잡음 / 다른 부품을 10 뉴턴으로 여덟 방향으로 미는데 손잡이를 {HOLD:g} 뉴턴까지 붙잡음 / 부품 끝을 앞으로 10 뉴턴 당김. 되돌아서는 두 자리 둘레는 0.1도마다. "
                      + "마디 힘 최대: " + ", ".join(f"{nm} {pk[k]:.0f}" for nm, k in (("크랭크 홈", "fc"), ("원판 핀", "B"), ("슬라이드 핀", "A"), ("기둥", "C"), ("축", "S"), ("레일", "G"))) + " 뉴턴. "
                      + "; ".join(f"{nm} {a:.1f}(한계 {b:.1f})" for nm, a, b in st)))
    ap_ = job["anchor_pull()"]
    rows.append(K.row(f"꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      "판 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향·12자세, 손잡이 높이 {Z_HAND:.1f} mm, 붙잡는 힘 {HOLD:g} 뉴턴까지의 경우 포함"))
    fd, fw, ftip, fo = job["finger_scan()"]
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", RH >= 18 and A1 - HB0 >= 8 and ftip <= TIP and fd >= FING_NEED,
                      f"축에서 {RH:.1f}, 물림 {A1 - HB0:.1f}(가운데 {K.FIT_D:.1f} mm 높이는 잠금 꼬치 길 쪽 둘레가 열려 있고 나머지 둘레가 잡음), 꼬치 끝 {ftip:.1f}, 한 바퀴(5도마다) 가장 가까운 것 {fw} {fd:.1f} mm. 함께 도는 손잡이 팔과는 {fo:.1f} mm"))
    pns, (thin, tn, tm) = {g: job[f"pinch {g}"] for g in GROWS}, job["pinch_thin()"]
    tk, tv = max(thin.items(), key=lambda q: q[1]["F"])
    tell = lambda pn: "; ".join(f"{a}~{b} {v['F']:.1f}(크랭크 {v['at'][0] / 2:g}도, 자리 {v['pt'][0]:g}, {v['pt'][1]:g}, 벌어진 각 {v['ang']:.0f}도)" for (a, b), v in sorted(pn.items(), key=lambda q: -q[1]["F"])[:6]) or "닫히는 쌍 없음"   # noqa: E731
    rows.append(K.row(f"손가락 끼임(공통 셈법): 지름 16 손가락이 들어갔다가 12 mm 까지 눌릴 때의 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 0.3 mm 크거나 작게 나와도", all(v["F"] < PINCH_LIM for pn in pns.values() for v in pn.values()),
                      "한 바퀴 720자세, 두 방향, 모든 부품·받침·꼬치·바닥판 윤곽의 1 mm 마다(닫히는 경계와 가장 센 자리는 0.1 mm 마다). 다른 부품이 먼저 손가락을 덮은 자리도 빼지 않음(뺀 자리 0곳). 센 여섯 쌍: "
                      + " / ".join({0.0: "제 크기", 0.3: "0.3 mm 크게", -0.3: "0.3 mm 작게"}[g] + f" {tell(pn)}" for g, pn in pns.items())
                      + f". 레일의 두 턱 사이 {2 * LIP_TIP:.1f} mm(지름 {FING_D:g} 손가락이 {'못 들어감' if 2 * LIP_TIP < FING_D - 0.6 else '들어감'}). 31.8 을 넘는 자리 {sum(v['F'] >= PINCH_LIM for pn in pns.values() for v in pn.values())}곳. 참고(판정에 안 넣음): 가는 손가락(지름 10 에서 7.5 까지, 1도마다) 최대 {tv['F']:.1f}({'~'.join(tk)}, 벌어진 각 {tv['ang']:.0f}도), 다른 부품이 먼저 덮어 뺀 자리 {tn}곳(걸음 값 최대 {tm:.0f})"))
    ap = job["assembly_path()"]
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(nm for nm, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = job["_walls()"]
    lane = box(LK_X0 - 0.2, LK_Y - K.FIT_D / 2, HAN_X, LK_Y + K.FIT_D / 2)          # 손잡이 팔 속 잠금 꼬치 길 둘레의 살: 옆, 뒤, 앞
    lw = (arm_raw().exterior.distance(lane), XH - K.FIT_D / 2 * math.sqrt(2) - (LK_Y - SQ - SQ_GAP + 0.05) - A0, A1 - XH - K.FIT_D / 2)
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL and min(lw) >= K.MIN_WALL, f"잠금 꼬치 길 둘레 옆·뒤·앞 {lw[0]:.2f}·{lw[1]:.2f}·{lw[2]:.2f}, " + ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS if wl[p['file']] < 90)))
    ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and len([k for k in all_solids(kin(0.0)) if "꼬치" in k]) == sum(q["count"] for q in SKEWERS)
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 수가 표와 같음", ok,
                      f"{CUT_TXT}; 앞 끝은 레일판 꼬치 {SK_BACK + SK_AN:.0f}(판 앞면 {Z_BASE:g}), 누름 테 꼬치 {SK_BACK + SK_RING:.0f}(축 다리의 발 속), 축 다리 꼬치 {SK_BACK + SK_LEG:.0f}(다리 앞면 {B1:g}). 멈춤 고리 없음"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut_ = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = [int(x) for t_ in GUIDE["steps"][1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and cut_ == sorted({n: sum(q["count"] for q in SKEWERS if q["len"] == n) for n in {q["len"] for q in SKEWERS}}.items()) \
        and sorted(used) == sorted([SK_RING, SK_AN, SK_LEG, SK_X, SK_HAN]) and 5 <= len(GUIDE["steps"]) <= 9 \
        and all(f"{n} mm 꼬치 {len(hs_)}개" in GUIDE["steps"][i] and all(h in GUIDE["steps"][i] for h in hs_) for i, n, hs_ in ((2, SK_RING, H_DISC), (4, SK_AN, H_RAIL), (6, SK_LEG, H_LEG)))
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut_} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양(뚫린 구멍은 뚫린 채로)"""
    return K.D.man_plan(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC = ("#c8a165", "#6b4f2a")
COL = {"받침 원판": ("#fde3c4", "#b45309"), "누름 테": ("#fbcfe8", "#9d174d"), "레일판": ("#a5f3fc", "#0e7490"), "미끄럼 원판": ("#86efac", "#166534"), "연결 막대": ("#93c5fd", "#1e40af"), "공구 슬라이드": ("#fca5a5", "#991b1b"),
       "홈 크랭크": ("#fbbf24", "#92400e"), "축 다리": ("#dbe3ec", "#64748b"), "손잡이 팔": ("#c4b5fd", "#5b21b6")}
ORDER = ("받침 원판", "레일판", "미끄럼 원판", "누름 테", *(PEG_NAMES[h] for h in H_RAIL + H_DISC), "공구 슬라이드", "연결 막대", "홈 크랭크", "축 다리", *(PEG_NAMES[h] for h in H_LEG), "손잡이 팔", "잠금 꼬치", "손잡이 꼬치")


def rail_lips():
    """앞에서 본 레일 턱(슬라이드 옆을 덮음)"""
    return [box(RAIL_X[0], C[1] + min(s * LIP_TIP, s * RAIL_YO), RAIL_X[1], C[1] + max(s * LIP_TIP, s * RAIL_YO)) for s in (1.0, -1.0)]


def _paint(f, d, proj, op=0.95):
    for k in ORDER:
        see = 0.45 if k in ("축 다리", "손잡이 팔") and proj is front_proj else op
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, see)
        if k == "공구 슬라이드" and proj is front_proj:
            for g in rail_lips():
                f.path(g, *COL["레일판"], 0.9, op)

def _parts_sheet(items):
    """(GLM 이 짬) items = [(입체, 제목, [치수 글, ...]), ...] 아홉 개. 부품을 위에서 본 모양을 4칸과 5칸 두 줄로 그리고 SVG 이름을 돌려준다."""
    S, W = 1.75, 1240
    rows = [items[:4], items[4:]]
    layout = []
    for row in rows:
        cells = []
        for m, cap, txts in row:
            b = m.bounding_box()
            cells.append((m, cap, txts, b, (b[3] - b[0]) * S, (b[4] - b[1]) * S))
        spare = (W - sum(c[4] for c in cells)) / len(cells)
        ws = [max(170.0, c[4] + spare) for c in cells]
        over = sum(ws) - W
        if over > 0:
            free = [i for i in range(len(ws)) if ws[i] > 170.0]
            room = sum(ws[i] - 170.0 for i in free)
            if room > 0:
                for i in free:
                    ws[i] -= over * (ws[i] - 170.0) / room
        rh = max(c[5] for c in cells) + 44 + 30 + 15 * max(len(c[2]) for c in cells) + 30
        layout.append((cells, ws, rh))
    g = K.Fig(W, layout[0][2] + layout[1][2] + 60 + 80)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)",
           "h", "start", px=True)
    K.notes(g, layout[0][2] + layout[1][2] + 80, [
        f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}. 멈춤 고리는 쓰지 않아요.",
        "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}개" for p in PARTS)])
    y = 50.0
    for cells, ws, rh in layout:
        cy = y + rh / 2
        x = 0.0
        for (m, cap, txts, b, pw, ph), cw in zip(cells, ws):
            cx = x + cw / 2
            g.at(cx, cy, S)
            plan = K.D.man_plan(m)
            g.printed(plan, 1.0)
            g.path(plan, "none", K.D.C["part_s"], 0.7, 0.9)
            z = 1.5
            while z <= b[5] - 0.2:
                g.path(K.D.man_slice(m, z), "none", K.D.C["part_s"], 0.7, 0.9)
                z += 2.0
            g.text(cx, cy - ph / 2 - 26, cap, "t", "middle", px=True)
            g.dimension(b[0], b[4] + 11, b[3], b[4] + 11,
                        str(int(round(b[3] - b[0]))), (0, 13))
            ty = cy + ph / 2 + 44
            for t in txts:
                g.text(cx, ty, t, "s", "middle", px=True)
                ty += 15
            x += cw
        y += rh
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def motion_graph(f, x0, y0, w, h, deg, pos, turn):
    """(GLM 이 짬) f 는 그림 도구. px 좌표 (x0, y0) 가 왼쪽 위, 폭 w, 높이 h 인 칸에 꺾은선 그래프를 그린다.

    deg = 크랭크 각(도, 0~360) 목록, pos = 슬라이드가 왼쪽 끝에서 떨어진 거리(mm) 목록,
    turn = (a, b) 슬라이드가 되돌아서는 두 각(a < b). 반환값 없음.
    """
    a, b = turn
    mx = max(pos) or 1.0  # 모든 pos 가 0 일 때의 0 나눔 방지

    def px(d):  # 각도(도) -> px x 좌표 (가로축 0~360)
        return x0 + w * d / 360.0

    def py(p):  # 위치(mm) -> px y 좌표 (세로축 0~max, 위아래 6px 여백)
        return (y0 + h - 6) - (h - 12) * p / mx

    xa, xb = px(a), px(b)
    # 배경: 전체 연한 파랑, 되돌아가는 a~b 구간만 연한 빨강
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#dbeafe"/>')
    f.raw(f'<rect x="{xa:.2f}" y="{y0}" width="{xb - xa:.2f}" height="{h}" fill="#fee2e2"/>')
    # 90도마다 세로 격자선 + 아래 각도 글자
    for g in range(0, 361, 90):
        gx = px(g)
        f.raw(f'<line x1="{gx:.2f}" y1="{y0}" x2="{gx:.2f}" y2="{y0 + h}" stroke="#d1d5db" stroke-width="1"/>')
        f.text(gx, y0 + h + 14, f"{g}도", "s", "middle", px=True)
    # 테두리는 격자선 위에 덮이도록 마지막에 그림
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="none" stroke="#94a3b8"/>')
    # 꺾은선 그래프
    pts = " ".join(f"{px(d):.2f},{py(p):.2f}" for d, p in zip(deg, pos))
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#1d4ed8" stroke-width="2.2"/>')
    # 칸 위 6px 바깥에 구간 설명 글자
    f.text((xa + xb) / 2, y0 - 6, f"왼쪽으로 빨리({b - a:.0f}도)", "s", "middle", px=True)
    f.text(px((b + 360) / 2), y0 - 6, f"오른쪽으로 천천히({360 - (b - a):.0f}도)", "s", "middle", px=True)
    # 왼쪽 바깥 세로축 끝 글자 (오른쪽 맞춤, +3 은 세로 가운데 정렬용)
    f.text(x0 - 6, py(0) + 3, "0", "s", "end", px=True)
    f.text(x0 - 6, py(mx) + 3, f"{mx:.0f} mm", "s", "end", px=True)


def draw_parts():
    return _parts_sheet([
        (base_make(), "받침 원판", [f"기둥 지름 {2 * POST_R:g}, 판 두께 {Z_BASE:g}"]),
        (ring_make(), "누름 테", [f"안쪽 지름 {2 * RIM[0]:g}, 턱 자리 {2 * (DISC_R - LIP_IN):.1f}", f"두께 {RING_TOP - Z_BASE:.1f}"]),
        (rail_make(), "레일판", [f"레일 사이 {2 * (SL_HW + RG):.1f}, 앞쪽 턱 사이 {2 * LIP_TIP:.1f}"]),
        (disc_make(), "미끄럼 원판", [f"지름 {2 * DISC_R:g}(앞면 {2 * DISC_IN:.1f}), 가운데에서 핀까지 {R:g}", f"핀 지름 {2 * PL:g}와 {2 * PU:g}"]),
        (crank_make(), "홈 크랭크", [f"홈 폭 {2 * (PU + CLR):g}, 축 지름 {2 * SHAFT:g}", f"네모 폭 {2 * SQ:g}"]),
        (leg_make(), "축 다리", [f"가운데 구멍 지름 {2 * (SHAFT + CLR):.1f}"]),
        (rod_make(), "연결 막대", [f"구멍 사이 {L:.1f}, 두께 {M1 - M0:.2f}"]),
        (slide_make(), "공구 슬라이드", [f"폭 {2 * SL_HW:.1f}, 핀 지름 {2 * PA:g}"]),
        (arm_make(), "손잡이 팔", [f"축에서 손잡이까지 {RH:g}"]),
    ])


def legend(f, x0, y0, items, dy=24, sw=(26, 15)):
    """(GLM 이 짬) 픽셀 (x0, y0) 을 왼쪽 위로 색 견본과 이름을 세로로 늘어놓음. items = [(이름, 채움색, 테두리색), ...]"""
    for i, (name, fill, stroke) in enumerate(items):
        y = y0 + i * dy
        f.raw(f'<rect x="{x0}" y="{y}" width="{sw[0]}" height="{sw[1]}" rx="3" fill="{fill}" stroke="{stroke}"/>')
        f.text(x0 + sw[0] + 8, y + sw[1] / 2 + 4, name, "s", "start", px=True)


def draw_assembly():
    f = K.Fig(1200, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요(오른쪽 색 표). 축 다리와 손잡이 팔은 속이 비쳐 보이게 그렸어요. 파란 이름 = 꼬치 구멍. 빨간 동그라미 = 핀, 빨간 점선 = 핀이 그리는 동그라미", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = kin(100 * DEG)
    d = all_solids(t)
    _paint(f, d, front_proj)
    f.path(circ(R, C), "none", "#dc2626", 1.4, 1.0, dash="4 3")
    f.path(circ(PU, t["P"]), "#ef4444", "#991b1b", 1.0)
    for h in H_ALL:
        f.skewer_end(*K.hole(h), h, dy=-6.5)
    X = t["X"]
    # 이름표 선은 빈 판 위로만 지나게: 부품 가장자리의 점에서 바깥으로
    for (px_, py_), tx, ty, s_, an in (((-20.0, X[1] + (X[0] + 20.0) * -math.tan(t["be"]) + 6.0), -40, 152, "연결 막대", "end"), ((-90, C[1] - 13), -92, 74, "레일판", "end"), ((14.6, 86), -14, 76, "누름 테", "end"),
                                   ((30.5, 47), 60, 44, "축 다리", "start"), ((14.5, 25.6), -20, 28, "받침 원판", "end")):
        f.label(px_, py_, tx, ty, s_, an)
    f.text(X[0] - 19, X[1] - 1.5, "공구 슬라이드", "s", "middle")
    f.text(26, 114, "미끄럼 원판", "s", "middle")
    f.text(S[0] + 6, S[1] - 20, "홈 크랭크", "s", "middle")
    f.text(S[0] + 4, S[1] + 34, "손잡이", "s", "start")
    f.arc_arrow(S[0], S[1], 33, 300, 355)
    f.text(S[0] + 30, S[1] - 30, "돌려요", "s", "start")
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(860, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, side_proj, 0.8)
    f.text(1064, 236, "색 표(뒤에서 앞으로)", "s", "start", px=True)
    legend(f, 1064, 248, [(k, *COL[k]) for k in ("받침 원판", "미끄럼 원판", "누름 테", "레일판", "공구 슬라이드", "연결 막대", "홈 크랭크", "축 다리", "손잡이 팔")] + [("꼬치", *SKC)])
    s = sweep()[::4] + sweep()[:1]
    f.text(560, 690, "크랭크를 한 바퀴 돌릴 때 슬라이드의 자리(왼쪽 끝에서 잰 거리)", "t", "middle", px=True)
    motion_graph(f, 150, 722, 860, 90, [2.0 * i for i in range(len(s))], [q["X"][0] - _KS["x"][0] for q in s], TH_DEAD)
    K.notes(f, 860, [f"● 핀은 축에서 {_KS['rho'][0]:.0f}~{_KS['rho'][1]:.0f} mm 떨어진 곳을 오가요. 멀 때는 빨리, 가까울 때는 천천히 움직여요. 슬라이드는 {_KS['stroke']:.0f} mm를 갔다 와요. 각도는 크랭크가 오른쪽을 볼 때부터 시계 반대 방향으로 재요.",
                     "● 뒤에서 앞으로: 받침 원판, 미끄럼 원판과 누름 테, 연결 막대, 홈 크랭크, 축 다리, 손잡이 팔. 멈춤 고리 없이 앞의 부품이 뒤의 부품을 붙잡아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_steps():
    t = kin(TH_ASM)
    d = {k: front_proj(m) for k, m in all_solids(t).items()}
    T, pin, post = GUIDE["steps"], circ(PU, t["P"]), circ(POST_R, C)
    lips, big = rail_lips(), circ(SHAFT, S)
    o3 = [d["받침 원판"], d["미끄럼 원판"], d["누름 테"], post, pin]
    o5 = [d["받침 원판"], d["미끄럼 원판"], d["누름 테"], post, d["레일판"], d["공구 슬라이드"]] + lips + [d["연결 막대"], pin]
    o6 = o5 + [d["홈 크랭크"], pin, big]
    o7 = o6 + [d["축 다리"], big]
    o8 = o7 + [d["손잡이 팔"], d["손잡이 꼬치"]]
    p1, p2, p3 = list(H_DISC), list(H_RAIL), list(H_LEG)
    a = TH_ASM + DRV * DEG                                  # 잠금 꼬치가 들어가는 길(팔 끝에서 축 쪽으로)
    e, o = (math.cos(a), math.sin(a)), (S[0] - LK_Y * math.sin(a), S[1] + LK_Y * math.cos(a))
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[d["미끄럼 원판"], pin], old=[d["받침 원판"], post], text=[(-60, 150, "책상에서")]),
        dict(cap=T[2], new=[d["누름 테"]], old=[d["받침 원판"], d["미끄럼 원판"], post, pin], sk=p1,
             stack=[("뒤판", K.BOARD_T, "board"), ("받침 원판", Z_BASE, "old"), ("누름 테", RING_TOP - Z_BASE, "new")], stack_title="꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[3], new=[d["공구 슬라이드"], d["연결 막대"]], old=[d["레일판"]], text=[(40, 150, "책상에서")], arrows=[(-108, C[1] + 26, -72, C[1] + 26)]),
        dict(cap=T[4], new=[d["레일판"], d["공구 슬라이드"]] + lips + [d["연결 막대"]], old=o3, sk=p2, sk_old=p1),
        dict(cap=T[5], new=[d["홈 크랭크"], big], old=o5, sk_old=p1 + p2),
        dict(cap=T[6], new=[d["축 다리"]], old=o6 + [big], sk=p3, sk_old=p1 + p2,
             stack=[("뒤판", K.BOARD_T, "board"), ("받침", Z_BASE, "old"), ("누름 테", RING_TOP - Z_BASE, "old"), ("축 다리", B1 - RING_TOP, "new")], stack_title="꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[7], new=[d["손잡이 팔"], d["잠금 꼬치"], d["손잡이 꼬치"]], old=o7, sk_old=p1 + p2 + p3, arrows=[(o[0] + 66 * e[0], o[1] + 66 * e[1], o[0] + 47 * e[0], o[1] + 47 * e[1])], text=[(o[0] + 60 * e[0] - 27, o[1] + 60 * e[1], "잠금 꼬치")]),
        dict(cap=T[8], old=o8, sk_old=p1 + p2 + p3, spin=[(S[0], S[1], RH + 12, 75, 150)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "2단계와 4단계는 뒤판 위에 그렸지만 책상에서 해요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(kin(TH_ASM)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"178-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)   # noqa: E731
    pegs = lambda n, hs: [sk(n, h, st[PEG_NAMES[h]]) for h in hs]   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침 원판"]), pr("disc", mv["미끄럼 원판"])]),
        dict(text=T[2], add=[pr("ring", st["누름 테"])] + pegs(SK_RING, H_DISC)),
        dict(text=T[3], add=[pr("slide", mv["공구 슬라이드"]), pr("rod", mv["연결 막대"]), pr("rail", st["레일판"])]),
        dict(text=T[4], add=pegs(SK_AN, H_RAIL)),
        dict(text=T[5], add=[pr("crank", mv["홈 크랭크"])]),
        dict(text=T[6], add=[pr("leg", st["축 다리"])] + pegs(SK_LEG, H_LEG)),
        dict(text=T[7], add=[pr("arm", mv["손잡이 팔"]), sk(SK_X, "팔 끝", mv["잠금 꼬치"]), sk(SK_HAN, "손잡이", mv["손잡이 꼬치"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps({f_: eval(f_) for f_ in sys.argv[2:]}))
