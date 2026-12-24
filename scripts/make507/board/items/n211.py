# 211 간헐 회전 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m211.ts, 키트 src/mm507/kit/k211.ts(K211·state211), 설계표 docs/mm507-sheets/211.md.
# 원문: 큰 바퀴의 이어진 회전이 피니언 축에 끊긴 회전을 준다. 바퀴의 이 없는 둘레와 같은 곡선으로 깎인 피니언이 자물쇠가 되고, 바퀴의 핀이 안내 조각을 치면 피니언이 다시 한 바퀴를 돌기 시작한다.
#
# 원본과 같은 것(1 단위 = 50 mm): 두 축 거리 84, 이 14개(40칸 가운데)와 16개, 모듈 3, 핀 자리 60·166.5도, 도는 각 144도에 한 바퀴, 쉬는 각 216도, 움직임 법칙(state211), 앞뒤 순서(기어, 자물쇠, 안내 조각).
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 자물쇠 판의 반지름, 이 없는 테의 길이(늘 잠기게)와 끝 모양, 작은 기어의 이끝 1 mm, 이와 핀의 틈, 끝이 짧은 이 하나, 핀 굵기, 안내 조각의 살, 손잡이 자리와 굵기, 두께, 기둥·빗장·받침판, 위로 10 mm.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~7(턱 8.5) · 기어 8.6~19.0(두 기어의 이가 같은 높이, 기어 판의 테만 21.2) · 자물쇠 층 21.2~25.2(작은 쪽은 19.0 부터, 턱 27.2) · 안내 조각 27.2~32.2, 핀 31.7 · 바퀴 통 45.7(손잡이 가운데 높이 가까이 올려 비스듬히 밀어도 안 끼임) · 빗장 ~35.9, ~49.4 · 꼬치 끝 38.2, 51.7 · 손잡이 끝 57
import io
import itertools
import json
import math
import os
import pickle
import re
import subprocess
import sys
import tempfile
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

NO = 211
NAME = "간헐 회전 기어"
MODEL = "m211"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 원본 값(kit/k211.ts K211, 1 단위 = 50 mm) ═════════════════
M, ZW, ZP = 3.0, 40, 16                            # 모듈, 큰 바퀴의 이 칸, 작은 기어의 이
D = M * (ZW + ZP) / 2                              # 축 거리 84
J0, NT = 4, 14                                     # 이는 4번째 칸부터 14개
R_PW, R_PP = M * ZW / 2, M * ZP / 2                # 피치 반지름 60, 24
HIT, STOP = 5.0, 149.0                             # 핀이 치는 각, 멈추는 각(도)
PHI0 = 43.75                                       # 멈춰 있을 때 작은 기어의 각
PIN_A = 166.5                                      # 핀 자리(바퀴에서 잰 각)
CAVE_A = 316.25                                    # 오목한 면이 보는 쪽(작은 기어에서 잰 각)
W, P = (22.0, 95.0), (-62.0, 95.0)                 # 바퀴 축, 작은 기어 축

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_PAD, B0 = 7.0, 8.5, 8.6
G2, GT, G1 = 19.0, 19.0, 21.2                     # 작은 기어, 큰 바퀴의 이, 기어 판의 앞면
L1, SEAT = 25.2, 27.2                              # 자물쇠 층 앞면, 안내 조각이 앉는 턱
FK0, FK1 = 27.2, 32.2                              # 안내 조각
PIN_Z = 31.7
FL1 = 45.7                                         # 바퀴 통의 앞면
HTOP = 57.0
CP_T, CP_A = 3.6, 1.5                              # 빗장 두께, 곧은 홈 높이
SK_CP, SK_AN, SK_BACK = 15, 15, -8.0               # 받침판 꼬치의 앞 끝은 받침판 앞면과 나란함
CP_Z, CPW_Z = 23.2, 36.7                           # 빗장 꼬치의 뒤 끝(작은 기어, 바퀴)
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.15                                         # 도는 구멍 한쪽 틈
POST = 7.0                                         # 바퀴 기둥 반지름
POST_P = 7.6                                       # 작은 기어 기둥(곧은 기둥: 이가 미는 높이까지 구멍 전체로 받쳐 지레처럼 벌어지는 힘이 안 생김)
NECK, HEAD_R, CONE = 3.6, 5.3, 50.0
R_BAND, R_LOCK, GAP = 72.0, 20.85, 0.75            # 이 없는 테, 자물쇠 판의 반지름, 둘 사이 틈(원본 0.4)
R_OPEN, A_OPEN = 49.8, (57.0, 145.0)               # 이가 보이게 자물쇠 판을 낮춘 반지름과 각의 폭(원본은 45. 더 낮추면 작은 쪽 자물쇠 판과의 틈에 손가락이 들어감)
OP_R, OP_A = 0.8, 4.0                              # 낮춘 곳의 두 모서리를 둥글린 반지름과 그 자리의 폭(도)
R_ROOT = 55.5                                      # 큰 바퀴에서 이가 없는 곳
LEADS = ((23.0, 1.6, 3.5), (16.0, 0.8, 2.0))       # 테의 두 끝 비탈(앞 끝 = 작은 기어를 풀어 주는 끝, 뒤 끝 = 다시 잠그는 끝): 길이(도), 끝에서 낮은 양, 굽은 정도(1 보다 크면 이어지는 곳에 모서리가 없음)
REL = 0.63                                         # 첫 이와 끝 이를 멈춰 선 작은 기어에서 더 띄우는 양
SHIFT = 0.4                                       # 작은 기어의 이를 두껍게 한 양(큰 바퀴의 이는 그만큼 얇게)
R_WTIP = 63.0                                      # 큰 바퀴의 이끝 반지름
R_PTIP = 28.0                                      # 작은 기어 이끝 반지름(원본 27): 조금 길게 해서 거꾸로 돌리기 시작할 때 이가 일찍, 덜 거슬러 물리게
RVD, RVG = 7.0, 0.05                               # 거꾸로 돌릴 때 끝 이가 들어올 길을 비우는 각(작은 기어가 먼저 돌아가 있을 수 있는 양)과 여유
SIDE = 0.63                                        # 맞물려 닿는 짝(이와 이, 핀과 안내 조각)의 한쪽 틈: 두 윤곽이 0.3 mm 씩 통통하게 나와도 돌게
THIN = 0.69                                        # 이 두께에서 뺀 양(두 기어 저마다)
PIN_R, FLARE = 3.5, 1.5                            # 핀, 핀 뿌리가 퍼지는 양
BK_R, BK_A, BK_C = 66.0, 155.0, 3.5                # 핀 뒤를 받치는 살의 먼 끝: 자리, 각, 둥글린 반지름
R_TIP = 27.0                                       # 안내 조각 끝
CR, HAN_R, HAN_A = 44.6, 5.9, 150.0                  # 손잡이 자리, 굵기, 각(바퀴에서 잰)
CP_X, CPA_W, CPA_P = 15.3, 180.0, 148.0            # 빗장 꼬치 자리와 각
PAD_W, PAD_P, HUB_R = 20.0, 15.0, 11.0
WEB, RIB, RING = 2.4, 42.8, 49.8                   # 기어 판의 바닥 두께, 테의 안쪽·바깥쪽 반지름(바깥은 작은 쪽 자물쇠 판과 8 mm 넘게 떨어짐: 가는 손가락도 안 눌림)
BOSS_R, BOSS_X, BOSS_A, BOSS_C = 3.5, 44.0, (47.0, 118.0, 270.0), 0.08     # 기어 판의 돌기 셋: 굵기, 자리, 각, 구멍 틈
KEY_R, KEY_L, KEY_W, KEY_A, KEY_CLR = 10.4, 12.3, 3.5, 60.0, 0.08          # 안내 조각을 묶는 둥근 돌기와 네모 열쇠
H_ANCH = ("C5", "C12", "K5", "K12", "P5", "P12")

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
RHO = 1.24e-3
Z_HAND = HTOP - FING_L / 2
Z_NEAR = L1 + 0.5 + FING_D / 2
RP, RQ = POST + CLR, POST_P + CLR                 # 도는 구멍의 반지름(바퀴, 작은 기어)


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


def sector(r0, r1, a0, a1, n=48):
    """반지름 r0~r1, 각 a0~a1(도)의 부채꼴 띠"""
    t = np.linspace(a0, a1, n)
    return Polygon([polar(r1, a) for a in t] + [polar(r0, a) for a in t[::-1]])


def post(r, z0, z_face):
    """기둥(원점 둘레): 끼운 것의 앞면 z_face 바로 앞에 빗장이 걸리는 목과 50도 비탈 머리"""
    n0, c0 = z_face - 0.4, z_face + 0.1 + CP_A + 0.06
    c1 = c0 + (HEAD_R - NECK) * math.tan(CONE * DEG)
    return _cyl(r, z0, n0, n=96) + _cyl(NECK, n0 - 0.01, c0 + 0.01) + _cone(NECK, HEAD_R, c0, c1) + _cyl(HEAD_R, c1 - 0.001, c1 + 0.8)


def blind_seat(x, y, z_end, z_open, d=None):
    """꼬치 구멍: 앞에서 넣어 z_end 의 45도 비탈 턱에 앉음(뒤집어 뽑아도 뜬 천장이 없음). d = 비탈 높이(없으면 뾰족하게)"""
    r = K.FIT_D / 2
    d = d or r - 0.01
    return _cyl(r, z_end, z_open + 1, x, y, 32) + _cone(r - d, r, z_end - d, z_end + 0.001, x, y, 32)


# ═════════════════ 움직임(kit/k211.ts state211) ═════════════════
def phi(th):
    """큰 바퀴를 th 도 돌렸을 때 작은 기어의 각(도)"""
    k = np.floor((np.asarray(th, float) - HIT) / 360.0)
    return PHI0 - 360.0 * k - ZW / ZP * np.clip(th - 360.0 * k - HIT, 0.0, STOP - HIT)


def _big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def rot(g, a):
    return affinity.rotate(g, float(a), origin=(0, 0))


def to_p(g, th):
    """바퀴에 붙은 모양을 작은 기어 자리에서 봄"""
    return rot(affinity.translate(rot(g, th), D, 0.0), -phi(th))


def to_w(g, th):
    return rot(affinity.translate(rot(g, phi(th)), -D, 0.0), -th)


# ═════════════════ 윤곽 ═════════════════
def _full():
    return rot(K.CM.involute_gear(ZW, M, s=math.pi * M / 2 - THIN - SHIFT, ra=R_WTIP, rf=R_ROOT, n_flank=20), 180.0 / ZW)


def _pinion():
    """작은 기어: 인벌류트 이에서, 큰 바퀴의 이가 쓸고 가는 자리를 틈만큼 띄워 깎음(이가 16개라 이뿌리가 스치므로)"""
    f, cut = _full(), []
    for t in np.arange(-14.0, 14.01, 0.25):
        th = 80.0 + t
        cut.append(to_p(f.intersection(sector(0.01, 90.0, 180 - th - 14, 180 - th + 14)), th))
    s = unary_union(cut).buffer(SIDE)
    s = unary_union([rot(s, 360.0 / ZP * k) for k in range(ZP)])
    g0 = K.CM.involute_gear(ZP, M, s=math.pi * M / 2 - THIN + SHIFT, ra=R_PTIP, n_flank=20)
    g = max((rot(g0, x).difference(s) for x in (0.0, 180.0 / ZP)), key=lambda q: q.area)
    return _big(g.intersection(circ(R_PTIP, n=360)).buffer(-0.2).buffer(0.2)).simplify(0.002)


def _wheel(pin):
    """큰 바퀴의 이 14개. 첫 이와 끝 이는 멈춰 선 작은 기어의 이를 스치지 않게 REL 만큼 띄워 다듬음"""
    g = _full().intersection(sector(0.01, 90.0, J0 * 360.0 / ZW, (J0 + NT) * 360.0 / ZW, 200)).union(circ(R_ROOT, n=360))
    rest = [to_w(pin.buffer(REL), t) for t in np.concatenate([np.arange(STOP, 200.0, 0.4), np.arange(320.0, 360.0 + HIT, 0.4)])]
    return _big(g.difference(unary_union(rest)).buffer(-0.2).buffer(0.2).union(circ(R_ROOT, n=360))).simplify(0.002)


def _ease(pin, whl):
    """거꾸로 돌릴 때의 막다른 자리를 없앰: 테가 풀리는 때 작은 기어가 RVD 도까지 먼저 돌아가 있으면, 되돌아오는 끝 이(4번째 칸)의 끝이 다음 이의 끝에 맞부딪쳤음. 서 있는 작은 기어(0~RVD 도 돌아간 자리마다)에 끝 이가 들어오는 길을 비워, 그 이 하나의 끝만 짧게 함"""
    one, cut = whl.intersection(sector(R_ROOT + 0.3, 90.0, J0 * 360.0 / ZW, (J0 + 1) * 360.0 / ZW, 60)), []
    for d in np.arange(0.0, RVD + 0.01, 0.5):
        for t in np.arange(STOP - d * ZP / ZW, STOP + 9.0, 0.1):
            cut.append(rot(affinity.translate(rot(one, t), D, 0.0), -PHI0 - d))
    return _big(pin.difference(unary_union(cut).buffer(RVG)).buffer(-0.2).buffer(0.2)).simplify(0.002)


def _lock():
    """작은 쪽 자물쇠 판: 둥근 판에서 이 없는 테와 같은 곡선을 깎음"""
    return circ(R_LOCK, n=180).difference(circ(R_BAND + GAP, polar(D, CAVE_A), 720))


def _band(lk):
    """큰 쪽 자물쇠 판: 이 없는 테 72. 작은 기어가 도는 동안에는 자물쇠 판이 쓸고 가는 자리를 틈만큼 띄워 깎음(그래서 테의 두 끝이 자물쇠 판의 뿔을 이끎)"""
    b = lk.buffer(GAP, 32)
    ts = np.concatenate([np.arange(HIT - 2, 45.0, 0.1), np.arange(45.0, 110.0, 0.5), np.arange(110.0, STOP + 2, 0.1)])
    g = _big(circ(R_BAND, n=720).difference(unary_union([to_w(b, t) for t in ts])))
    # 두 끝은 들머리: 끝으로 갈수록 조금씩 낮아져, 뒤처져 멈춘 자물쇠 판의 뿔을 모서리로 찌르지 않고 비탈로 밀어 넣음
    a = np.arange(90.0, 450.0, 0.05)
    a = a[shapely.contains(g, shapely.points(np.stack([(R_BAND - 0.2) * np.cos(a * DEG), (R_BAND - 0.2) * np.sin(a * DEG)], 1)))]
    for (e, s), (ln, dd, pw) in zip(((a[0], 1), (a[-1], -1)), LEADS):
        t = np.linspace(-6.0, ln, 120)
        g = g.difference(Polygon([polar(R_BAND - dd * (1 - max(x, 0) / ln) ** pw + (0.001 if x == ln else 0), e + s * x) for x in t] + [polar(R_BAND + 6, e + s * x) for x in t[::-1]]))
    g = _big(g).difference(sector(R_OPEN, 95.0, *A_OPEN, 200))
    return _big(_big(g).buffer(-OP_R).buffer(OP_R).union(_big(g).difference(sector(1.0, 95.0, A_OPEN[0] - OP_A, A_OPEN[1] + OP_A, 200))).buffer(-0.3).buffer(0.3)).simplify(0.001)


GUIDE_PTS = ((27.975, -17.505), (3.705, 4.15), (25.48, -20.305))      # 원본 안내 조각의 핀 쪽 면 두 점, 뒤쪽 끝


def _guide():
    """안내 조각: 핀이 치는 면은 원본의 곧은 면(핀이 굵어진 만큼 물림), 뒤쪽은 살을 붙인 쐐기꼴. 가운데는 기둥과 열쇠를 둘러쌈"""
    a, b, c = (np.array(q) for q in GUIDE_PTS)
    d = (a - b) / np.linalg.norm(a - b)
    n = np.array([-d[1], d[0]])
    off = PIN_R - 2.25 - 0.25                                 # 원본 핀 반지름 2.25
    raw = Polygon([b - 4 * d - off * n, a + 6 * d - off * n, c + 6 * d - 2.5 * n, b - 4 * d - 17.0 * n])
    sw = unary_union([to_p(circ(PIN_R + SIDE, polar(R_PW, PIN_A), 96), t) for t in np.arange(HIT, 60.0, 0.1)])
    g = _big(raw.difference(sw).intersection(circ(R_TIP, n=180)))
    hub = unary_union([circ(KEY_L + 3.4, n=128), K.stadium((0, 0), polar(CP_X, CPA_P), 2 * (K.FIT_D / 2 + 2.6))])
    g = _big(g.union(hub).buffer(1.5).buffer(-1.5).difference(sw).buffer(-1.0).buffer(1.0))
    return g.simplify(0.001)


def _back(gd):
    """핀 뒤를 받치는 살(바퀴에서 본 윤곽): 핀에서 뒤쪽(시계 쪽)으로 뻗어, 거꾸로 돌릴 때 핀과 자물쇠 판의 뿔 사이에 손가락이 들어갈 틈이 없게 메움. 안내 조각이 쓸고 가는 자리는 틈만큼 띄움"""
    raw = unary_union([circ(PIN_R, polar(R_PW, PIN_A)), circ(BK_C, polar(BK_R, BK_A))]).convex_hull
    return _big(raw.difference(unary_union([to_w(gd.buffer(SIDE), t) for t in np.arange(-10.0, 60.0, 0.25)])).buffer(-0.8).buffer(0.8)).simplify(0.002)


@lru_cache(None)
def outlines():
    """(큰 바퀴 이, 작은 기어 이, 큰 쪽 자물쇠 판, 작은 쪽 자물쇠 판, 안내 조각, 핀 뒤 살)"""
    f = os.environ.get("MM507_211_OUT")
    if f:
        with open(f, "rb") as h:
            return pickle.load(h)
    p, lk = _pinion(), _lock()
    gd = _guide()
    g = _wheel(p)
    return g, _ease(p, g), _band(lk), lk, gd, _back(gd)


def key_plan(e=0.0):
    return circ(KEY_R + e, n=96).union(rot(box(0.0, -KEY_W - e, KEY_L + e, KEY_W + e), KEY_A))


def ear_plan(a, r):
    return circ(r, n=128).union(K.stadium((0, 0), polar(CP_X, a), 2 * (K.FIT_D / 2 + 2.6)))


# ═════════════════ 부품(자기 원점, 조립 높이) ═════════════════
@lru_cache(None)
def gear_local():
    """큰 바퀴의 기어 판: 이 14개, 얇은 바닥, 테, 가운데 통, 앞으로 나온 돌기 셋"""
    g = outlines()[0]
    ring = circ(RING, n=360).difference(circ(RIB, n=180))
    m = K.prism(g, B0, B0 + WEB) + K.prism(g.difference(circ(RIB, n=180)), B0 + WEB - 0.01, GT) + K.prism(ring, GT - 0.01, G1) + _cyl(HUB_R, B0, G1, n=96)
    for a in BOSS_A:
        m = m + _cyl(BOSS_R + 2.0, B0, G1, *polar(BOSS_X, a), 48) + _cyl(BOSS_R, G1 - 0.01, L1 - 0.6, *polar(BOSS_X, a), 48) + _cone(BOSS_R, BOSS_R - 0.5, L1 - 0.61, L1 - 0.1, *polar(BOSS_X, a), 48)
    return m - _cyl(RP, B0 - 1, G1 + 1, n=128)


def pin_solid():
    p = polar(R_PW, PIN_A)
    return _cone(PIN_R + FLARE, PIN_R, L1 - 0.01, L1 + FLARE, *p, 64) + _cyl(PIN_R, L1 - 0.01, PIN_Z - 0.5, *p, 64) + _cone(PIN_R, PIN_R - 0.5, PIN_Z - 0.51, PIN_Z, *p, 64)


def back_solid():
    """핀 뒤 살: 자물쇠 판 밖으로 나간 곳은 밑면이 45도로 들려 있음(작은 쪽 자물쇠 판 위를 띄우고, 서포트 없이 뽑힘)"""
    bk, bd = outlines()[5], outlines()[2]
    n = np.array(polar(1.0, 159.0))                           # 비탈이 들리는 쪽(바깥)
    e = shapely.get_coordinates(bd.exterior.segmentize(0.2).intersection(bk)) @ n
    m = K.prism(bk, L1 - 0.01, PIN_Z - 0.5)
    return m.trim_by_plane((-math.sqrt(0.5) * n[0], -math.sqrt(0.5) * n[1], math.sqrt(0.5)), math.sqrt(0.5) * (L1 - 0.01 - float(e.min()) + 1.0))


@lru_cache(None)
def disc_local():
    """큰 바퀴의 자물쇠 판: 이 없는 테, 핀, 가운데 통, 손잡이까지 한 몸"""
    h = polar(CR, HAN_A)
    m = K.prism(outlines()[2], G1, L1) + pin_solid() + back_solid() + K.prism(ear_plan(CPA_W, HUB_R), L1 - 0.01, FL1)
    m = m + _cyl(HAN_R, L1 - 0.01, HTOP - 0.8, *h, 96) + _cone(HAN_R, HAN_R - 0.8, HTOP - 0.81, HTOP, *h, 96)
    for a in BOSS_A:
        m = m - _cyl(BOSS_R + BOSS_C, G1 - 1, L1 + 1, *polar(BOSS_X, a), 48)
    return m - _cyl(RP, G1 - 1, FL1 + 1, n=128) - blind_seat(*polar(CP_X, CPA_W), CPW_Z, FL1, 0.8)


@lru_cache(None)
def pinion_local():
    """작은 기어: 이 16개, 오목한 자물쇠 판, 안내 조각이 앉는 턱과 열쇠 돌기"""
    _, g, _, lk = outlines()[:4]
    seat = ear_plan(CPA_P, KEY_L + 3.4).intersection(lk.buffer(-0.02))
    col, z0 = R_PP - 1.25 * M - 0.1, G2 + 1.6                # 자물쇠 판 밑: 가는 목(큰 바퀴의 이끝이 지나감)에서 45도로 넓어짐
    m = K.prism(g, B0, G2) + (K.prism(lk, G2 - 0.01, L1) ^ (_cyl(col, G2 - 0.01, z0 + 0.01, n=97) + _cone(col, col + 2.0, z0, z0 + 2.0, n=97) + _cyl(R_LOCK + 3.0, z0 + 1.6, L1 + 1, n=97)))
    m = m + K.prism(seat, L1 - 0.01, SEAT) + K.prism(key_plan().intersection(lk), SEAT - 0.01, FK1 - 0.1)
    return m - _cyl(RQ, B0 - 1, FK1 + 1, n=128) - blind_seat(*polar(CP_X, CPA_P), CP_Z, SEAT, 0.8)


@lru_cache(None)
def guide_local():
    return K.prism(outlines()[4].difference(key_plan(KEY_CLR)).difference(circ(K.FIT_D / 2, polar(CP_X, CPA_P))), FK0, FK1)


def clip_plan(r):
    """빗장(말굽): 원점 = 기둥 가운데, 터진 쪽이 -x, 꼬치 구멍이 +x. r = 홈 반폭"""
    o = unary_union([box(-HEAD_R - 0.5, -9.8, CP_X - 2.0, 9.8), circ(K.FIT_D / 2 + 2.6, (CP_X, 0.0))]).buffer(3.0).buffer(-3.0).buffer(-1.0).buffer(1.0)
    return o, unary_union([circ(r, n=20), box(-20.0, -r, 0.0, r)])


CLIP_GAP = 0.12                                    # 빗장 홈과 기둥 목 사이


@lru_cache(None)
def clip_local():
    """빗장(뒷면 z = 0): 앞쪽 홈은 기둥 머리의 비탈에 맞춘 비탈"""
    o, s0 = clip_plan(NECK + CLIP_GAP)
    m = K.prism(o, 0.0, CP_T) - K.prism(s0, -1.0, CP_T + 1)
    n, h = 14, CP_T - CP_A
    for i in range(n):
        m = m - K.prism(clip_plan(NECK + CLIP_GAP + h * (i + 1) / n / math.tan(CONE * DEG))[1], CP_A + h * i / n, CP_T + 1)
    return m - _cyl(K.FIT_D / 2, -1, CP_T + 1, CP_X, 0.0, 32)


@lru_cache(None)
def base_plan():
    h = [K.hole(n) for n in H_ANCH]
    g = unary_union([K.stadium(P, W, 48.0)] + [circ(6.5, q) for q in h] + [K.stadium(q, o, 18.0) for q, o in zip(h, (P, P, W, W, W, W))])
    return Polygon(_big(g.buffer(5.0, 12).buffer(-5.0, 12)).exterior).simplify(0.005)


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판, 두 턱과 두 기둥"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    for c, r, z, q in ((P, PAD_P, FK1, POST_P), (W, PAD_W, FL1, POST)):
        m = m + _cyl(r, Z_BASE - 0.01, Z_PAD, *c, 96) + post(q, Z_PAD - 0.01, z).translate((*c, 0.0))
    for h in H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BASE + 1, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


# ═════════════════ 조립(자세마다) ═════════════════
PEGS = {h: f"받침판 꼬치 {h}" for h in H_ANCH}
STATIC = ("받침판", "뒤판", "바닥판") + tuple(PEGS.values())


@lru_cache(None)
def statics():
    d = {"받침판": base_asm()}
    for h, n in PEGS.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["뒤판"] = board_solid()
    d["바닥판"] = mf.Manifold.cube((240.0, K.BASE_TOP, 96.0)).translate((-120.0, 0.0, -33.0)) - d["뒤판"]
    return d


def group_w(th):
    return {"기어 판": _place(gear_local(), th, *W), "자물쇠 판": _place(disc_local(), th, *W), "바퀴 빗장": _place(up_(clip_local(), FL1 + 0.1), th + CPA_W, *W),
            "바퀴 빗장 꼬치": _sk(*polar(CP_X, th + CPA_W, W), CPW_Z, CPW_Z + SK_CP)}


def group_p(f):
    return {"작은 기어": _place(pinion_local(), f, *P), "안내 조각": _place(guide_local(), f, *P), "작은 빗장": _place(up_(clip_local(), FK1 + 0.1), f + CPA_P, *P),
            "작은 빗장 꼬치": _sk(*polar(CP_X, f + CPA_P, P), CP_Z, CP_Z + SK_CP)}


def movers(th, d=0.0):
    """바퀴 각 th(도), 작은 기어는 설계한 각 + d(도)"""
    th = float(th)
    return {**group_w(th), **group_p(float(phi(th)) + d)}


def all_solids(th, d=0.0):
    return {**movers(th, d), **statics()}


RIGID = {**{n: "w" for n in ("기어 판", "자물쇠 판", "바퀴 빗장", "바퀴 빗장 꼬치")}, **{n: "p" for n in ("작은 기어", "안내 조각", "작은 빗장", "작은 빗장 꼬치")}}
START = 261.0                                      # 조립할 때 바퀴 각: 이가 있는 쪽이 작은 기어의 반대쪽(잠긴 때)


def _crop(m, o, g=6.0):
    """m 에서 o 의 둘레 상자(g 만큼 넓힘) 안만 남김: 겹침은 그대로이고 셈만 빨라짐"""
    b = o.bounding_box()
    return m ^ mf.Manifold.cube(tuple(b[i + 3] - b[i] + 2 * g for i in range(3))).translate(tuple(b[i] - g for i in range(3)))


def overlaps(d, rigid=True):
    """모든 쌍의 겹침 최댓값. rigid = False 면 한 무리로 함께 도는 쌍은 건너뜀(자세가 바뀌어도 서로는 그대로라 첫 자세에서 한 번 봄)"""
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if p in STATIC and q in STATIC and "받침판" not in (p, q):
            continue
        if not rigid and RIGID.get(p, 1) == RIGID.get(q, 2):
            continue
        if not _bb_hit(d[p], d[q]):
            continue
        v = hit(_crop(d[p], d[q], 0.5), _crop(d[q], d[p], 0.5))
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def nominal_overlaps(j=0, m=1, n=240):
    """바퀴가 한 바퀴 도는 자세 n 개(m 토막 가운데 j 번째). 치는 때와 멈추는 때 둘레는 0.25도마다 더 봄"""
    worst, who = 0.0, ""
    ts = sorted({360.0 * k / n for k in range(n)} | {float(t) for c in (HIT, STOP) for t in np.arange(c - 5, c + 13, 0.25)})
    for i, t in list(enumerate(ts))[j::m]:
        v, w = overlaps(all_solids(t), i == 0)
        if v > worst:
            worst, who = v, f"{w}(바퀴 {t:.2f}도)"
    return worst, who, len(ts)


# ═════════════════ 맞물림(실제 입체를 자른 단면으로) ═════════════════
LAYER = ("이와 이", "테와 오목한 면", "핀과 안내 조각")
Z_LAY = ((B0 + G2) / 2, (G1 + L1) / 2, (FK0 + PIN_Z - 0.5) / 2)


@lru_cache(None)
def sections():
    """세 층의 (바퀴 쪽 단면들, 작은 쪽 단면들): 입체를 그 높이에서 자름"""
    ex = lambda g: Polygon(_big(g).exterior)   # noqa: E731
    sl = K.D.man_slice
    top = sl(disc_local(), Z_LAY[2])
    pin = min(getattr(top, "geoms", [top]), key=lambda g: g.distance(Point(*polar(R_PW, PIN_A))))
    return [ex(sl(gear_local(), Z_LAY[0])), ex(sl(disc_local(), Z_LAY[1])), pin], [ex(sl(pinion_local(), Z_LAY[0])), ex(sl(pinion_local(), Z_LAY[1])), ex(sl(guide_local(), Z_LAY[2]))]


class Mesh:
    """바퀴 좌표에서 작은 기어 쪽 윤곽을 옮겨 가며 닿는 각과 점을 찾음. e = 모든 윤곽을 부풀리는 양. 각은 모두 도, 작은 기어의 각은 설계한 각에서 더한 각(더하기 = 앞에서 보아 시계 반대쪽 = 앞으로 돌 때 뒤처진 쪽)"""
    def __init__(s, e=0.0):
        a, b = sections()
        s.S = [(g.buffer(e) if e else g).simplify(0.002) for g in a]
        for g in s.S:
            shapely.prepare(g)
        s.R = [shapely.get_coordinates(orient((g.buffer(e) if e else g).simplify(0.002)).exterior) for g in b]
        r = s.R[0][:-1]
        s.ang = np.degrees(np.unwrap(np.arctan2(r[:, 1], r[:, 0])))
        s.ang = np.maximum.accumulate(s.ang)

    def lines(s, i, th, dl, dp, dq):
        f, xy = phi(th) + dl, s.R[i]
        if i == 0:                                     # 이는 바퀴를 보는 쪽만(이 여덟쯤)
            n = len(xy) - 1
            c = np.searchsorted(s.ang, np.mod(-f - s.ang[0], 360.0) + s.ang[0])
            q = xy[(c[:, None] + np.arange(-n // 4, n // 4 + 1)[None]) % n]
        else:
            q = np.broadcast_to(xy, (len(th),) + xy.shape)
        a, t = (f - th) * DEG, th * DEG
        ox, oy = (-D + dp) * np.cos(t) + dq * np.sin(t), -(-D + dp) * np.sin(t) + dq * np.cos(t)
        co, si = np.cos(a)[:, None], np.sin(a)[:, None]
        return shapely.linestrings(np.stack([co * q[..., 0] - si * q[..., 1] + ox[:, None], si * q[..., 0] + co * q[..., 1] + oy[:, None]], -1))

    def free(s, th, dl, dp=0.0, dq=0.0):
        o = np.ones(len(th), bool)
        for i in (1, 0, 2):
            k = np.nonzero(o)[0]
            if len(k):
                o[k] = ~shapely.intersects(s.S[i], s.lines(i, th[k], dl[k], dp, dq))
        return o

    def run(s, th, dp=0.0, dq=0.0, top=9.0, step=0.15):
        """(못 도는가, 앞선 끝, 뒤처진 끝): 설계한 각에서 가장 가까운 안 겹치는 각과 이어진 구간의 두 끝"""
        n = len(th)
        s0 = np.full(n, np.nan)
        for k in range(61):
            m = np.nonzero(np.isnan(s0))[0]
            if not len(m):
                break
            x = ((k + 1) // 2) * 0.1 * (1 if k % 2 else -1)
            s0[m[s.free(th[m], np.full(len(m), x), dp, dq)]] = x
        bad = np.isnan(s0)
        out = []
        for sg in (-1, 1):
            a = np.where(bad, 0.0, s0)
            b, act = a.copy(), ~bad
            while act.any():
                i = np.nonzero(act)[0]
                f = s.free(th[i], a[i] + sg * step, dp, dq)
                b[i] = a[i] + sg * step
                a[i[f]] += sg * step
                act[i[~f]] = False
                act[i[np.abs(a[i]) >= top]] = False
            for _ in range(12):
                m = (a + b) / 2
                f = s.free(th, m, dp, dq)
                a, b = np.where(f, m, a), np.where(f, b, m)
            out.append(np.where(bad, np.nan, a))
        return bad, out[0], out[1]

    def touch(s, th, dl, dp=0.0, dq=0.0):
        """(닿는 점, 바퀴가 작은 기어를 미는 방향, 층, 그 틈). 바퀴 축이 원점, 뒤판 방향"""
        z = np.stack([shapely.get_coordinates(shapely.shortest_line(s.S[i], s.lines(i, th, dl, dp, dq))).reshape(-1, 2, 2) for i in range(3)])
        ln = np.linalg.norm(z[:, :, 1] - z[:, :, 0], axis=2)
        lay = np.argmin(ln, axis=0)
        z = z[lay, np.arange(len(th))]
        u = z[:, 1] - z[:, 0]
        u = u / np.maximum(np.linalg.norm(u, axis=1), 1e-15)[:, None]
        co, si = np.cos(th * DEG), np.sin(th * DEG)
        R = lambda v: np.stack([co * v[:, 0] - si * v[:, 1], si * v[:, 0] + co * v[:, 1]], 1)   # noqa: E731
        return R(z[:, 0]), R(u), lay, ln.min(axis=0)


@lru_cache(None)
def mesh(e=0.0):
    return Mesh(e)


def _cr(a, b):
    return a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]


TH = np.unique(np.concatenate([np.arange(0.0, 360.0, 0.5)] + [np.arange(c - 6, c + 14, 0.1) for c in (HIT, STOP)]).round(3))      # 0.5도마다, 치는 때와 멈추는 때 둘레는 0.1도마다


@lru_cache(None)
def geo(s=1, dp=0.0, dq=0.0, e=0.0):
    """바퀴를 앞(s = 1, 시계 반대)이나 거꾸로(-1) 돌릴 때 TH 자세마다: 못 도는가, 뒤처진 각, 작은 기어를 미는 중인가, 층, 팔 넷(작은 쪽, 작은 쪽 마찰(더하기 = 도움), 바퀴 쪽, 바퀴 쪽 마찰(더하기 = 버팀)), 마찰의 팔(작은 기어만 밀릴 때), 두 끝"""
    bad, lo, hi = mesh(e).run(TH, dp, dq)
    x = np.nan_to_num(hi if s > 0 else lo)
    c, u, lay, _ = mesh(e).touch(TH, x, dp, dq)
    c2 = c - np.array([-D + dp, dq])
    v = np.gradient(phi(TH) + x, TH)                   # 바퀴 1도에 작은 기어가 도는 각(앞으로 돌 때 빼기)
    a2, a1 = -s * _cr(c2, u), s * _cr(c, u)
    vw, vp = s * np.stack([-c[:, 1], c[:, 0]], 1), s * np.stack([-c2[:, 1], c2[:, 0]], 1) * v[:, None]
    t = vw - vp
    t = t - (t * u).sum(1)[:, None] * u
    t = t / np.maximum(np.linalg.norm(t, axis=1), 1e-12)[:, None]
    loc = lambda p, q: ((p * q).sum(1) / np.linalg.norm(p, axis=1), _cr(p, q) / np.linalg.norm(p, axis=1))   # noqa: E731    (바퀴살 쪽 몫, 옆 몫)
    return dict(uw=(*loc(c, u), *loc(c, t)), up=(*loc(c2, u), *loc(c2, t)), bad=bad, x=x, mv=(v < -0.05) & ~bad, lay=lay, a2=a2, f2=-s * _cr(c2, t), a1=a1, f1=s * _cr(c, t), r2=np.abs((c2 * u).sum(1)), lo=lo, hi=hi, v=v, rw=np.linalg.norm(c, axis=1), rp=np.linalg.norm(c2, axis=1), aw=np.degrees(np.arctan2(c[:, 1], c[:, 0])) - TH, ap=np.degrees(np.arctan2(c2[:, 1], c2[:, 0])) - phi(TH) - x)


def mech_lock(s=1, dp=0.0, dq=0.0, e=0.0):
    """(작은 기어가 잠기기 시작하는 마찰의 최솟값, 그 바퀴 각, 못 도는 자세 수): 작은 쪽 팔 + 마찰 곱하기 (마찰 팔 - 기둥 반지름) = 0"""
    g = geo(s, dp, dq, e)
    k = np.where(g["a2"] <= 0, -1.0, np.where(g["f2"] < RQ, g["a2"] / np.maximum(RQ - g["f2"], 1e-9), 9.0))
    k = np.where(g["mv"], k, 9.0)
    i = int(np.argmin(k))
    return min(float(k[i]), 9.0), float(TH[i]), int(g["bad"].sum())


def rest_lock(dp=0.0, dq=0.0, e=0.0):
    """잠긴 동안 누가 작은 기어를 비틀고 있어도 바퀴가 도는가: 테가 스치는 마찰이 오목한 면을 파고들게 하기 시작하는 마찰"""
    return min(9.0, *(float(np.min(rest_mu(s, dp, dq, e)[0])) for s in (1, -1)))


def rest_mu(s, dp=0.0, dq=0.0, e=0.0):
    """바퀴가 s 쪽으로 돌고 작은 기어는 테에 갇혀 서 있는 자세마다 (파고들기 시작하는 마찰, 팔, 마찰의 팔(더하기 = 파고듦)): 작은 기어를 도는 쪽으로 비틀 때(앞선 쪽 뿔이 닿음)와 막는 쪽으로 비틀 때(뒤처진 쪽 뿔)를 함께"""
    A_, F_ = [], []
    for g, k in ((geo(s, dp, dq, e), -1.0), (geo(-s, dp, dq, e), 1.0)):
        q = (np.abs(g["v"]) < 0.05) & ~g["bad"] & (g["lay"] == 1)
        A_.append(g["a2"][q])
        F_.append(k * g["f2"][q])
    a, f = np.concatenate(A_), np.concatenate(F_)
    return np.where(f > 0, a / np.maximum(f, 1e-6), 9.0), a, f


PLAY_DIRS = (0, 45, 90, 135, 180, 225, 270, 315)


def twist_lock(i):
    """작은 기어를 어느 쪽으로든 비튼 채 바퀴가 돌 때(자물쇠가 풀리는 순간과 다시 걸리는 순간까지 한 바퀴 내내) 파고들기 시작하는 마찰: 바퀴가 s 쪽으로 도는데 닿는 곳은 거꾸로 돌 때의 자리(비튼 손이 밀어붙인 쪽).
    돌려줌 [(자물쇠 면이 닿을 때의 최솟값, 그 바퀴 각), (이나 핀이 닿을 때, 그 바퀴 각)]. i = FAT 의 번호, -1 = 그대로"""
    e, dp = FAT[i] if i >= 0 else (0.0, 0.0)
    best = [(9.0, 0.0), (9.0, 0.0)]
    for s in (1, -1):
        g = geo(-s, -dp, 0.0, e)
        m = np.where(g["a2"] <= 0, 0.0, np.where(g["f2"] > 0, g["a2"] / np.maximum(g["f2"], 1e-6), 9.0))
        m = np.where(g["bad"] | (np.abs(g["x"]) > 8.95), 9.0, m)               # 표의 끝(9도)에 걸린 자세는 닿은 것이 아님
        for w, q in enumerate((g["lay"] == 1, g["lay"] != 1)):
            k = int(np.argmin(np.where(q, m, 9.0)))
            best[w] = min(best[w], (float(m[k]) if q[k] else 9.0, float(TH[k])))
    return best


def play_lock(j, e=0.0):
    """두 축이 기둥 틈만큼 어긋난 채(여덟 방향 가운데 j)의 [앞, 거꾸로 mech_lock, 잠긴 동안, 쓴 어긋남, 노는 각 최대]. 두 축이 가까워지는 쪽에서 겹치면 축이 밀려 벌어지므로, 겹치지 않는 가장 큰 어긋남에서 잼"""
    a = PLAY_DIRS[j] * DEG
    for x in (2 * CLR, 1.5 * CLR, CLR, 0.5 * CLR, 0.0):
        dp, dq = x * math.cos(a), x * math.sin(a)
        if not geo(1, dp, dq, e)["bad"].any():
            break
    else:
        x = -1.0
    g = geo(1, dp, dq, e)
    q = ~g["mv"] & (np.abs(((TH - 257.0 + 180) % 360) - 180) < 90)
    return [mech_lock(1, dp, dq, e)[:2], mech_lock(-1, dp, dq, e)[:2], rest_lock(dp, dq, e), x, float((g["hi"] - g["lo"])[q].max()), float((g["hi"] - g["lo"])[(TH > 20) & (TH < 140)].max())]


def motion():
    """실제 형상(틈, 굵은 핀, 테 끝의 비탈까지)으로 도는 때: 작은 기어를 살짝 붙잡고(늘 뒤처진 쪽에 닿음) 큰 바퀴를 돌릴 때 (돌기 시작하는 바퀴 각, 멈추는 각, 그 사이 작은 기어가 돈 각, 그대로의 규칙에서 가장 많이 벗어난 각, 잠기기 바로 앞뒤 10도를 뺀 때 벗어난 각)"""
    out = []
    for s in (1, -1):
        g = geo(s)
        a, x = phi(TH) + g["x"], g["x"]
        r0, r1 = float(np.median(a[TH > 330])) + 360.0, float(np.median(a[(TH > 200) & (TH < 300)]))
        q = (TH > 1.0) & (TH < 200)
        i, j = np.flatnonzero(q & (np.abs(a - r0) > 1.0))[0], np.flatnonzero(q & (np.abs(a - r1) > 1.0))[-1]
        m = (TH > 25) & (TH < 139)
        out.append([float(TH[i]), float(TH[j]), r0 - r1, float(np.abs(x).max()), float(np.abs(x[m]).max())])
    return out


FAT = ((0.3, 0.0), (-0.3, 0.0), (0.0, -0.3), (0.0, 0.3), (0.2, -0.2), (-0.2, 0.2), (-0.3, 0.3))      # 출력 오차: (모든 윤곽이 저마다 한쪽으로 통통해진 양, 두 축 사이가 달라진 양). 더하기 = 통통·멀어짐


def fat(i):
    """FAT[i] 만큼 잘못 뽑혀도 도는가(TH 자세마다, 앞과 거꾸로). 구멍의 틈은 도움으로 치지 않음. (못 도는 자세 수, 잠기기 시작하는 마찰 앞·거꾸로·잠긴 동안, 잠긴 동안 노는 각의 최대)"""
    e, dp = FAT[i]
    a, b, g = mech_lock(1, -dp, 0.0, e), mech_lock(-1, -dp, 0.0, e), geo(1, -dp, 0.0, e)
    return a[2] + b[2], a[0], b[0], rest_lock(-dp, 0.0, e), float((g["hi"] - g["lo"])[(TH > 165) & (TH < 345)].max())


def walk(F, start, cyclic=False):
    """자유 자리 표 F[바퀴 각, 작은 기어의 어긋난 각]에서 (0, start) 와 이어진 구간을 모두 따라감. 어느 구간에서든 앞으로도 거꾸로도 한 칸 가 봄(가다가 아무 데서나 방향을 바꾸는 것까지 모두 들어감).
    돌려줌 (앞으로 갈 수 없는 구간 수, 거꾸로 갈 수 없는 구간 수, 닿은 구간들 {행: {(왼 끝, 오른 끝)}})"""
    def runs(row):
        d = np.flatnonzero(np.diff(np.r_[0, row.astype(np.int8), 0]))
        return list(zip(d[::2].tolist(), (d[1::2] - 1).tolist()))
    n, rr = len(F), [runs(q) for q in F]
    todo = [(0, r) for r in rr[0] if r[0] <= start <= r[1]]
    seen, dead = {i: set() for i in range(n)}, {1: 0, -1: 0}
    if not todo:
        return 1, 1, seen
    seen[0].update(r for _, r in todo)
    while todo:
        i, (a, b) = todo.pop()
        for s in (1, -1):
            j = i + s
            if not cyclic and not 0 <= j < n:
                continue
            nx = [q for q in rr[j % n] if q[0] <= b and q[1] >= a]      # 실제로 겹치는 구간으로만 넘어감
            dead[s] += not nx
            for q in nx:
                if q not in seen[j % n]:
                    seen[j % n].add(q)
                    todo.append((j % n, q))
    return dead[1], dead[-1], seen


@lru_cache(None)
def stray(part, dp=0.0, e=0.0):
    """작은 기어가 튀거나 손에 밀려 갈 수 있는 자리를 모두(설계한 각에서 앞뒤 14도까지, 0.1도마다) 따라가며, 어디에 있든, 앞으로 가든 거꾸로 가든, 가다가 방향을 바꾸든 막히지 않는가. 바퀴 0.1도마다. part 0 = 치는 때 둘레, 1 = 멈추는 때 둘레, 2 = 한 바퀴 전체.
    dp = 두 축이 가까워진 양, e = 윤곽이 통통해진 양. 돌려줌 (앞으로 돌 때 막다른 자리 수, 거꾸로 돌 때, 가장 멀리 앞서간 각, 가장 멀리 뒤처진 각, 자세 수)"""
    ds = np.arange(-140, 141) * 0.1
    th = np.arange(*((-140, 261), (1400, 1751), (-1000, 2600))[part]) * 0.1
    F = np.concatenate([mesh(e).free(np.repeat(t, len(ds)), np.tile(ds, len(t)), dp).reshape(len(t), len(ds)) for t in np.array_split(th, max(1, len(th) // 100))])
    a, b, seen = walk(F, len(ds) // 2, part == 2)
    al = [q for v in seen.values() for q in v]
    return a, b, float(ds[min(q[0] for q in al)]) if al else 99.0, float(ds[max(q[1] for q in al)]) if al else 99.0, len(th)


# ═════════════════ 힘(평면 평형, 모든 접촉 같은 마찰, 마찰은 늘 나쁜 쪽으로) ═════════════════
@lru_cache(None)
def mass():
    """부품마다 (꽉 찬 그램, 무게중심 x, y, 원점 둘레 관성 모멘트 g mm2)"""
    out = {}
    for k, f in (("gear", gear_local), ("disc", disc_local), ("pin", pinion_local), ("guide", guide_local), ("clip", clip_local)):
        q = K.to_mesh(f())
        c = q.center_mass
        out[k] = (q.volume * RHO, c[0], c[1], float(q.moment_inertia[2][2]) * RHO + q.volume * RHO * (c[0] ** 2 + c[1] ** 2))
    return out


def grp(ks):
    """무리의 (그램(꼬치 1 더함), 치우친 양 g mm, 관성 g mm2)"""
    m = mass()
    return sum(m[k][0] for k in ks) + m["clip"][0] + 1.0, math.hypot(sum(m[k][0] * m[k][1] for k in ks), sum(m[k][0] * m[k][2] for k in ks)), sum(m[k][3] for k in ks) + m["clip"][0] * 100


GW, GP = ("gear", "disc"), ("pin", "guide")


def need(mu, q=0.0, rps=0.0):
    """안내 조각 끝에 q 뉴턴 짐이 걸릴 때 자세마다 바퀴를 돌리는 데 드는 돌림힘(앞, 거꾸로). 막히면 None.
    짐은 도는 동안에는 도는 것을 막는 쪽, 잠긴 동안에는 나쁜 쪽. 부품 무게(치우친 무게까지)와 1초 rps 바퀴일 때 밖으로 쏠리는 힘, 한 바퀴마다 작은 기어를 돌렸다 세우며 잃는 일(한 바퀴에 고루 나눔)을 더함"""
    (mw, ew, _), (mp, ep, Jp) = grp(GW), grp(GP)
    w1 = TAU * rps
    fw, fp = 9.81e-3 * mw + ew * 1e-6 * w1 ** 2, 9.81e-3 * mp + ep * 1e-6 * (ZW / ZP * w1) ** 2      # 기둥이 받는 힘
    lost = Jp * 1e-9 * (ZW / ZP * w1) ** 2 / TAU * 1e3                    # 뉴턴밀리미터(치고 세우는 두 번)
    out = []
    for s in (1, -1):
        g = geo(s)
        T = q * R_TIP + 9.81e-3 * ep + mu * RQ * (fp + q)
        k = np.where(g["mv"], g["a2"] + mu * g["f2"] - mu * RQ, g["a2"] - mu * g["r2"])
        k = np.where(g["lay"] == 1, k, np.where(g["mv"], k, 1e3))                 # 멈춘 동안 테 말고 다른 것이 닿는 자세: 짐은 이어지는 테의 자세가 봄
        if (k[g["mv"] | (g["lay"] == 1)] <= 0).any():
            return None
        N = T / k
        out.append(np.where(g["mv"], N * (np.maximum(g["a1"], 0) + mu * np.abs(g["f1"])), N * mu * R_BAND) + mu * RP * (N + fw) + 9.81e-3 * ew + lost)
    return out


def hand_den(mu, z, deg, axial):
    """손 1 N 이 바퀴를 돌리는 데 남기는 돌림힘(n179·n201·n205 와 같은 셈). 접선에서 deg 만큼 비스듬(axial: 앞뒤로, 아니면 축 쪽으로). 통이 손 높이까지 감싸면(z 가 FL1 아래) 기둥이 두 끝에서 나눠 받는 힘의 합이 손 힘과 같아 팔은 기둥 반지름뿐"""
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    arm = math.hypot(max(z - FL1, 0.0) * c, CR * s) + RP * (c + s) if axial else max(z - FL1, 0.0) + RP
    mid = (B0 + FL1) / 2
    edge = 2 * RP * (abs(z - mid) if not axial else math.hypot((z - mid) * c, CR * s)) / (FL1 - B0) + (PAD_W * s if axial else 0.0)
    return CR * c - mu * max(arm, edge)


HANDS = [(z, d, ax) for z in (Z_NEAR, Z_HAND) for d, ax in ((0.0, False), (15.0, False), (15.0, True))]


def hand_need(mu, q=0.0, rps=0.0):
    den, g = min(hand_den(mu, *h) for h in HANDS), need(mu, q, rps)
    return None if den <= 0 or g is None else max(float(v.max()) for v in g) / den


def _bis(f):
    lo, hi = 0.05, 6.0
    while hi - lo > 1e-3:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) else (lo, m)
    return lo


@lru_cache(None)
def lock_mu():
    """잠기기 시작하는 마찰: (모두 함께(안내 조각 끝에 1 N 짐), 손 여섯 경우, 앞, 거꾸로, 잠긴 동안)"""
    return _bis(lambda m: hand_need(m, 1.0) is not None), [_bis(lambda m, h=h: hand_den(m, *h) > 0) for h in HANDS], mech_lock(1), mech_lock(-1), rest_lock()


MUS = (0.0, 0.2, 0.3, 0.5)


@lru_cache(None)
def hold_cases(both=False):
    """[(경우, 마찰, 층, 접촉 힘, 큰 바퀴에 댄 손 힘, 안내 조각 끝의 힘, 큰 바퀴에 댄 손의 높이)] 자세마다(TH), 앞·거꾸로: (1) 안내 조각 끝을 HOLD 까지 붙잡고 손잡이를 10 N 으로, (2) 손잡이를 HOLD 까지 붙잡고 안내 조각 끝을 10 N 으로 되돌림, (3) 안내 조각 끝을 HOLD 로 되돌리고 손잡이나 테는 10 N 까지만 버팀, (4) 큰 바퀴의 테를 HOLD 로 돌리고 안내 조각 끝은 10 N 까지 붙잡음(거꾸로 10 과 HOLD 도). both 면 두 손 모두 HOLD(참고).
    잠긴 동안에는 손잡이가 버티지 않아도 테가 다 받으므로 붙잡거나 미는 힘이 그대로 접촉 힘이 됨"""
    out = []
    for mu in MUS:
        for s in (1, -1):
            g = geo(s)
            mv, tag = g["mv"], "앞으로" if s > 0 else "거꾸로"
            a2, f2, a1, f1, r2 = (g[k] for k in ("a2", "f2", "a1", "f1", "r2"))
            lk = ~mv & (g["lay"] == 1)
            free = np.maximum(a2 - mu * r2, 0.5)
            n1 = np.minimum(HAND * CR / np.maximum(a1 + mu * np.abs(f1) + mu * RP, 0.5), HOLD * R_TIP / np.maximum(a2 + mu * f2 - mu * RQ, 1.0))
            n1 = np.where(mv, n1, np.where(lk, HOLD * R_TIP / free, 0.0))
            out.append((f"{tag} 안내 조각을 붙잡고 손잡이를 10 뉴턴으로", mu, g["lay"], n1, np.full_like(n1, HAND), np.full_like(n1, HOLD), Z_HAND))
            for nm, push, cap, arm, zf in (("손잡이를 붙잡고 안내 조각 끝을 10 뉴턴으로", HAND, HOLD, CR, Z_HAND), (f"안내 조각 끝을 {HOLD:g} 뉴턴으로, 손잡이는 10 뉴턴으로 버팀", HOLD, HAND, CR, Z_HAND),
                                           (f"안내 조각 끝을 {HOLD:g} 뉴턴으로, 큰 바퀴 테는 10 뉴턴으로 버팀", HOLD, HAND, R_BAND, Z_LAY[1])):
                nn = push * R_TIP / (a2 + mu * r2 + mu * RQ)
                k = np.maximum(a1 - mu * np.abs(f1) - mu * RP, 0.0) / arm
                nn = np.where(k * nn > cap, cap / np.maximum(k, 1e-9), nn)
                nn = np.where(mv, nn, np.where(lk, push * R_TIP / free, 0.0))
                out.append((f"{tag} {nm}", mu, g["lay"], nn, np.where(mv, k * nn, 0.0), np.full_like(nn, push), zf))
            for rim, cap in ((HOLD, HAND), (HAND, HOLD)) + (((HOLD, HOLD),) if both else ()):                  # 큰 바퀴의 테를 잡고 rim 으로 돌리고 안내 조각 끝은 cap 까지 붙잡음
                n1 = np.minimum(rim * R_BAND / np.maximum(a1 + mu * np.abs(f1) + mu * RP, 0.5), cap * R_TIP / np.maximum(a2 + mu * f2 - mu * RQ, 1.0))
                n1 = np.where(mv, n1, np.where(lk, cap * R_TIP / free, 0.0))
                out.append((f"{tag} 큰 바퀴 테를 {rim:g} 뉴턴으로 돌리고 안내 조각은 {cap:g} 뉴턴까지 붙잡음", mu, g["lay"], n1, np.full_like(n1, rim), np.full_like(n1, cap), Z_LAY[1]))
    return out


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


E_PLA = 2500.0


@lru_cache(None)
def impact(rps=2.0):
    """1초에 rps 바퀴일 때 부딪히는 힘(N): (핀이 안내 조각을 칠 때, 작은 기어가 잠기며 설 때). 돌던 일이 모두 휨으로 바뀐다고 보고(튀거나 비비며 잃는 몫은 안 셈) 힘 = 빠르기 곱하기 (굳기 곱하기 무게)의 제곱근.
    굳기는 핀·안내 조각·두 기둥·받침판이 휘는 것과 두 면이 눌리는 것을 이어서 셈"""
    w = TAU * rps
    Jw, Jp = grp(GW)[2] * 1e-9, grp(GP)[2] * 1e-9
    i = int(np.argmin(np.abs(TH - (HIT + 0.5))))
    a2, a1 = geo(1)["a2"][i] * 1e-3, geo(1)["a1"][i] * 1e-3
    I = lambda r: math.pi * r ** 4 / 4   # noqa: E731
    pl = E_PLA * Z_BASE ** 3 / 0.5                                          # 기둥 둘레의 받침판이 비틀리는 굳기(가운데가 굳은 둥근 판, 어림)
    post_ = lambda h: h ** 3 / (3 * E_PLA * I(POST)) + (h + Z_BASE / 2) ** 2 / pl   # noqa: E731
    skin = lambda b: 4 * (1 - 0.35 ** 2) / (math.pi * E_PLA * b)   # noqa: E731
    h, L = Z_LAY[2] - L1, 26.0 - KEY_L - 3.4
    c = h ** 3 / (3 * E_PLA * I(PIN_R)) + L ** 3 / (3 * E_PLA * (FK1 - FK0) * 9.0 ** 3 / 12) + 2 * post_(Z_LAY[2] - Z_PAD) + skin(PIN_Z - FK0)
    m = 1 / (a2 ** 2 / Jp + a1 ** 2 / Jw)
    f1 = w * R_PW * 1e-3 * math.sqrt(m * 1e3 / c)
    c = 2 * post_(Z_LAY[1] - Z_PAD) + skin(L1 - G1)
    return f1, ZW / ZP * w * math.sqrt(Jp * 1e3 / c)


def cut_w(g, c, a, r):
    """점 c 에서 a 쪽으로 r 만큼 나간 곳을 가로지르는 폭"""
    p, u = polar(r, a, c), polar(1.0, a + 90)
    q = LineString([(p[0] - 40 * u[0], p[1] - 40 * u[1]), (p[0] + 40 * u[0], p[1] + 40 * u[1])]).intersection(g)
    return max([v.length for v in getattr(q, "geoms", [q]) if v.distance(Point(*p)) < 3.0] or [0.0])


@lru_cache(None)
def tooth_stress(both=False):
    """이 하나가 혼자 힘을 다 받을 때의 굽힘(큰 바퀴, 작은 기어): 자세마다 실제로 닿는 점의 힘(방향과 마찰까지)과 자리에서 이뿌리까지, 닿은 그 이를 반지름 0.25 mm 마다 자른 폭으로 굽힘과 누름을 더함. 두 이가 나누어 받는 몫은 안 셈"""
    top_f, out = 0.0, []
    t = G2 - B0
    for g, r0, r1, key, z in ((outlines()[0], R_ROOT + 0.6, R_PW + M, "w", ZW), (outlines()[1], R_PP - 1.25 * M + 0.5, R_PP + M, "p", ZP)):
        rs, mid = np.arange(r0, r1 - 0.4, 0.25), 180.0 / ZW if z == ZW else 0.0
        if z == ZP:                                            # 작은 기어의 이가 0도에 있는가, 반 칸 돌아가 있는가
            mid = max((0.0, 180.0 / ZP), key=lambda q: g.intersection(circ(1.0, polar(R_PP, q))).area)
        ws, ms = np.full((z, len(rs)), 99.0), np.zeros((z, len(rs)))                       # 이마다 그 반지름에서의 폭(다듬은 이는 다듬은 대로)과 그 가운데의 각
        for i, r in enumerate(rs):
            arc = LineString([polar(r, a) for a in np.linspace(-1.0, 361.0, 7240)]).intersection(g)
            arc = shapely.line_merge(arc) if hasattr(arc, "geoms") else arc
            for v in getattr(arc, "geoms", [arc]):
                q = v.interpolate(0.5, normalized=True)
                k = int(round((math.degrees(math.atan2(q.y, q.x)) - mid) / (360.0 / z))) % z
                if 0.3 < v.length < ws[k, i]:
                    ws[k, i], ms[k, i] = v.length, math.degrees(math.atan2(q.y, q.x))
        best = 0.0
        for nm, mu, ly, nn, _, _, _ in hold_cases(both):
            o = geo(1 if nm.startswith("앞") else -1)
            f, rc, k = np.where(ly == 0, nn, 0.0), o["r" + key], np.round((o["a" + key] - mid) / (360.0 / z)).astype(int) % z
            top_f = max(top_f, float(f.max()))
            w, da = ws[k], (ms[k] - o["a" + key][:, None]) * DEG
            up = rc[:, None] > rs[None] + 0.5                                                   # 닿는 자리 바로 밑 0.5 mm(눌려 조금 뭉개지는 곳)는 굽힘으로 안 봄
            for m in (mu, -mu):                                                                 # 단면의 가운데 둘레의 돌림힘과 길이로 누르는 힘(마찰은 두 쪽 다)
                ur, ut = (o["u" + key][q] + m * o["u" + key][q + 2] for q in (0, 1))
                mo = f[:, None] * np.abs((rc[:, None] - rs[None] * np.cos(da)) * ut[:, None] + rs[None] * np.sin(da) * ur[:, None])
                sg = up * (mo * 6 / (t * w ** 2) + (f * np.abs(ur))[:, None] / (t * w))
                best = max(best, float(sg.max()))
        out.append((best, float(ws[:, rs < (r0 + r1) / 2 + 1].min())))
    return top_f, out


def pull_forces():
    """기둥 머리와 빗장이 앞으로 받는 힘(N): (바퀴, 작은 기어). 손잡이 끝이나 테·안내 조각 끝을 10 N 으로 가장 나쁘게 당기거나 젖힐 때"""
    return HAND * math.hypot(Z_HAND - B0, R_BAND) / (15.0 + RP) + HAND, HAND * math.hypot(R_TIP, FK1 - B0) / (PAD_P + RQ) + HAND


@lru_cache(None)
def stress_rows(both=False):
    w_p, fp_ = _w(2 * POST), pull_forces()
    F_hit, F_stop = impact()
    zl = np.array(Z_LAY)
    big = lambda f: max(float(np.max(f(ly, nn, ff, gg, zf))) for _, _, ly, nn, ff, gg, zf in hold_cases(both))   # noqa: E731
    fpin = big(lambda ly, nn, ff, gg, zf: np.where(ly == 2, nn, 0.0))
    fl = big(lambda ly, nn, ff, gg, zf: np.where(ly == 1, nn, 0.0))
    m_w = big(lambda ly, nn, ff, gg, zf: nn * (zl[ly] - Z_PAD) + ff * (zf - Z_PAD))
    m_p = big(lambda ly, nn, ff, gg, zf: nn * (zl[ly] - Z_PAD) + gg * (Z_LAY[2] - Z_PAD) * (nn > 0))
    m_w = max(m_w, F_hit * (zl[2] - Z_PAD) + HAND * (Z_HAND - Z_PAD), F_stop * (zl[1] - Z_PAD) + HAND * (Z_HAND - Z_PAD))
    m_p = max(m_p, F_hit * (zl[2] - Z_PAD), F_stop * (zl[1] - Z_PAD))
    neck = lambda q: q / (math.pi * NECK ** 2) + q * (NECK + HEAD_R) / 2 / _w(2 * NECK)   # noqa: E731
    fc = max(fp_)
    leg = 9.8 - (NECK + CLIP_GAP + (CP_T - CP_A) / math.tan(CONE * DEG) / 2)
    ga, t = CAVE_A + 11.75, FK1 - FK0
    gd = outlines()[4]
    arm_h = arm_i = 0.0
    for r in np.arange(KEY_L + 3.4, R_TIP - 2, 0.5):
        w = cut_w(gd, (0, 0), ga, r)
        arm_h = max(arm_h, math.hypot(HOLD * (R_TIP - r) * 6 / (t * w * w), HAND * (R_TIP - r) * 6 / (w * t * t)))
        arm_i = max(arm_i, max(F_hit, fpin) * max(26.5 - r, 0) * 6 / (t * w * w))
    pr = lambda z: _w(2 * (PIN_R + max(0.0, FLARE - (z - L1))))   # noqa: E731
    pin_s = max(max(F_hit, fpin) * (Z_LAY[2] - z) / pr(z) for z in np.arange(L1, Z_LAY[2], 0.1))
    key = HOLD * R_TIP / (0.5 * (KEY_R + KEY_L))                         # 열쇠 돌기 한 옆면이 받는 힘
    lk = outlines()[3]
    neck_l = min(lk.exterior.distance(Point(*polar(RQ, a))) for a in np.arange(CAVE_A - 40, CAVE_A + 41, 5))
    horn = polar(R_BAND + GAP, 180 - math.degrees(math.acos((D ** 2 + (R_BAND + GAP) ** 2 - R_LOCK ** 2) / (2 * D * (R_BAND + GAP)))), (D, 0))
    r_h = math.hypot(*horn)
    F_l = max(fl, F_stop)
    span = min(LineString([polar(60, a, c), polar(60, a + 180, c)]).intersection(base_plan()).length for c in (P, W) for a in range(0, 180, 6))
    ft, ts = tooth_stress(both)
    return dict(F=dict(pin=fpin, band=fl, tooth=ft, hit=F_hit, stop=F_stop), rows=[
        ("바퀴 기둥 뿌리", m_w / w_p, LIM_X), ("작은 기어 기둥 뿌리", m_p / _w(2 * POST_P), LIM_X),
        ("바퀴 기둥 목", neck(fp_[0]), LIM_X), ("작은 기어 기둥 목", neck(fp_[1]), LIM_X),
        ("빗장 다리(비탈이 벌림)", fc * math.tan(CONE * DEG) / 2 * (NECK + 2.0) / (CP_T * leg ** 2 / 6), LIM_P),
        ("빗장 다리(앞으로 휨)", fc / 2 * (RP + 1.3 - NECK) / ((9.8 + NECK) * CP_T ** 2 / 6), LIM_P),
        ("큰 바퀴의 이", ts[0][0], LIM_P), ("작은 기어의 이", ts[1][0], LIM_P),
        ("핀(뿌리까지 0.1 mm 마다)", pin_s, LIM_X),
        ("안내 조각 팔(끝을 50 뉴턴으로 밀고 10 뉴턴으로 당김)", arm_h, LIM_P), ("안내 조각 팔(핀이 칠 때)", arm_i, LIM_P),
        ("안내 조각의 열쇠 돌기", key * (KEY_L - KEY_R) / ((FK1 - FK0) * (2 * KEY_W) ** 2 / 6), LIM_P),
        ("오목한 자물쇠 판의 뿔(가운데 살까지 팔)", F_l * (r_h - RQ - neck_l) * 0.5 * 6 / ((L1 - G2) * (r_h - RQ) ** 2), LIM_P),
        ("손잡이 뿌리(50 뉴턴)", HOLD * (Z_HAND - L1) / _w(2 * HAN_R), LIM_X),
        ("자물쇠 판(손잡이·테 끝을 10 뉴턴으로 젖힘, 통 둘레)", HAND * math.hypot(Z_HAND - G1, R_BAND) / (2 * math.pi * HUB_R * (L1 - G1) ** 2 / 6 * 0.5), LIM_P),
        ("받침판(기둥 둘레)", max(m_p, m_w) / ((span - 2 * POST) * Z_BASE ** 2 / 6), LIM_P),
        ("기어 판의 돌기", HAND * CR / BOSS_X * (L1 - G1) / _w(2 * BOSS_R), LIM_X),
    ])


# ═════════════════ 받침판 꼬치 ═════════════════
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
    out = {"손잡이": 0.0, "바퀴 테": 0.0, "안내 조각 끝": 0.0, "안내 조각을 붙잡고 손잡이": 0.0, "안내 조각을 붙잡고 바퀴 테": 0.0, "바퀴 테를 50 뉴턴으로 돌리고 안내 조각은 10 뉴턴": 0.0}
    put = lambda k, ld: out.__setitem__(k, max(out[k], peg_pull_multi(plan, pegs, ld)))   # noqa: E731
    rm = [(polar(R_TIP, a, P), (-math.sin(a * DEG), math.cos(a * DEG))) for a in range(0, 360, 30)]
    for a in range(0, 360, 30):
        h = (*polar(CR, a, W), Z_HAND)
        for dv in dirs:
            f = tuple(HAND * x for x in dv)
            put("손잡이", [(h, f)])
            put("바퀴 테", [((*polar(R_BAND, a, W), L1), f)])
            put("안내 조각 끝", [((*rm[a // 30][0], FK1), f)])
            for (p, tn), s in itertools.product(rm, (1, -1)):
                gr = ((*p, Z_LAY[2]), (s * HOLD * tn[0], s * HOLD * tn[1], 0.0))
                put("안내 조각을 붙잡고 손잡이", [(h, f), gr])
                put("안내 조각을 붙잡고 바퀴 테", [((*polar(R_BAND, a, W), L1), f), gr])
        for (p, tn), s, s2 in itertools.product(rm, (1, -1), (1, -1)):
            put("바퀴 테를 50 뉴턴으로 돌리고 안내 조각은 10 뉴턴", [((*polar(R_BAND, a, W), L1), (-s2 * HOLD * math.sin(a * DEG), s2 * HOLD * math.cos(a * DEG), 0.0)), ((*p, Z_LAY[2]), (s * HAND * tn[0], s * HAND * tn[1], 0.0))])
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
    base, ds, out = statics()["받침판"], [movers(a) for a in (START, 60.0, 130.0)], []

    def add(nm, prs, v=(0.0, 0.0, 1.0), more=(0.3, 0.8, 1.5)):
        prs = [(_crop(a, b), _crop(b, a)) for a, b in prs]
        t = [first_touch(a, b, v) for a, b in prs]
        out.append((nm, max(t), min(hit(a.translate(tuple((x + e) * c for c in v)), b) for (a, b), x in zip(prs, t) for e in more)))
    for c, first, seat, q in (("바퀴 빗장", "자물쇠 판", "자물쇠 판", START + CPA_W), ("작은 빗장", "안내 조각", "작은 기어", float(phi(START)) + CPA_P)):
        add(f"{c}은 기둥 머리에", [(d[c], base) for d in ds])
        add(f"{first}은 {c}에", [(d[first], d[c]) for d in ds])
        for s in (1, -1):
            v, tx = (*polar(s, q), 0.0), "" if s > 0 else "(반대쪽)"
            add(f"{c}은 옆으로 꼬치에{tx}", [(ds[0][c], ds[0][c + " 꼬치"])], v, (0.4, 1.0, 1.5))
            add(f"{c} 꼬치는 옆으로 {seat} 구멍에{tx}", [(ds[0][c + " 꼬치"], ds[0][seat])], v, (0.4, 1.0, 1.5))
    add("기어 판은 자물쇠 판에", [(d["기어 판"], d["자물쇠 판"]) for d in ds])
    add("작은 기어는 안내 조각에", [(d["작은 기어"], d["안내 조각"]) for d in ds])
    return out


@lru_cache(None)
def slack():
    """(바퀴 무리, 작은 기어 무리)가 앞뒤로 노는 양"""
    k = {n: f for n, f, _ in keep_report()}
    a = B0 - Z_PAD
    return k["바퀴 빗장은 기둥 머리에"] + k["자물쇠 판은 바퀴 빗장에"] + k["기어 판은 자물쇠 판에"] + a, k["작은 빗장은 기둥 머리에"] + k["안내 조각은 작은 빗장에"] + k["작은 기어는 안내 조각에"] + a


@lru_cache(None)
def tilts():
    """(바퀴, 작은 기어)가 기우는 가장 큰 각(라디안): 구멍 틈 나누기 받침 길이와, 앞뒤로 노는 양 나누기 (뒤 턱 + 빗장이 닿는 반지름) 가운데 작은 것"""
    a, b = slack()
    return min(2 * CLR / (FL1 - B0), a / (PAD_W + RP)), min(2 * CLR / (FK1 - B0), b / (PAD_P + RQ))


MATES = {("이", "작은 이"), ("테", "오목"), ("핀", "안내")}


@lru_cache(None)
def play_hits(part=0, m=1):
    """놀음: 바퀴 무리와 작은 기어 무리가 저마다 옆으로 비키고 기울고(여덟 방향) 앞뒤 끝까지 밀린 실제 입체가, 맞물려 닿는 세 짝(이와 이, 테와 오목한 면, 핀과 안내 조각) 말고 다른 것에 닿나. (겹침 최대, 어디, 가장 좁은 틈)"""
    th, sl, st = tilts(), slack(), statics()
    fix = [K.prism(base_plan(), 0.0, Z_BASE), st["뒤판"], st["바닥판"]] + [st[n] for n in PEGS.values()]
    clip = lambda a, z, q: _place(up_(clip_local(), z + 0.1), a, 0.0, 0.0) + _sk(*polar(CP_X, a), z, q + SK_CP)   # noqa: E731
    slab = lambda z0, z1: mf.Manifold.cube((300.0, 300.0, z1 - z0)).translate((-150.0, -150.0, z0))   # noqa: E731
    pc = K.prism(pin_plan().buffer(0.1), L1 + 0.001, PIN_Z + 1)
    A_ = {"이": gear_local(), "테": disc_local() - pc, "핀": (pin_solid() + back_solid()) ^ slab(L1 + 0.001, 60), "바퀴 빗장": clip(CPA_W, FL1, CPW_Z)}
    B_ = {"작은 이": pinion_local() ^ slab(0, G2), "오목": pinion_local() ^ slab(G2 + 0.001, 60), "안내": guide_local(), "작은 빗장": clip(CPA_P, FK1, CP_Z)}
    worst, who, gap = 0.0, "", 9.0
    for k in list(range(0, 360, 15))[part::m]:
        a, b = float(k), float(phi(k))
        for az in range(0, 360, 45):
            e = polar(CLR, az + 90)
            mv = lambda q, g, z=0.0: tilt_solid(_place(q, a if g == 0 else b, *(W, P)[g]), th[g], az, (*(W, P)[g], (B0 + (FL1, FK1)[g]) / 2)).translate((e[0], e[1], z))   # noqa: E731
            flat = lambda q, g, z=0.0: _place(q, a if g == 0 else b, *(W, P)[g]).translate((-e[0], -e[1], z))   # noqa: E731
            At, Bt = {n: mv(q, 0) for n, q in A_.items()}, {n: mv(q, 1) for n, q in B_.items()}
            Af, Bf = {n: [flat(q, 0, z) for z in (0.0, sl[0])] for n, q in A_.items()}, {n: [flat(q, 1, z) for z in (0.0, sl[1])] for n, q in B_.items()}
            prs = [(q, o, n + "~붙박이") for S_ in (At, Bt) for n, q in S_.items() for o in fix]
            for n, m_ in itertools.product(A_, B_):
                if (n, m_) not in MATES:
                    prs += [(At[n], x, f"{n}(기욺)~{m_}") for x in Bf[m_]] + [(x, Bt[m_], f"{n}~{m_}(기욺)") for x in Af[n]]
            for x, y, n in prs:
                v = hit(x, y)
                if v > worst:
                    worst, who = v, f"{n}({k}도)"
                if "붙박이" not in n and _bb_hit(x, y, gap):
                    gap = min(gap, float(x.min_gap(y, gap)))
    return worst, who, gap


# ═════════════════ 손가락 자리와 끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리(손잡이가 선 자물쇠 판의 앞면까지)"""
    best, who = 40.0, ""
    for a in range(0, 360, 10):
        d = all_solids(a)
        x, y = polar(CR, a + HAN_A, W)
        fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, x, y, 48)
        d["자물쇠 판"] = d["자물쇠 판"] - _cyl(HAN_R + 0.05, L1 + 0.001, HTOP + 1, x, y, 96)
        for k, m in d.items():
            if _bb_hit(fz, m, best):
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who


def pin_plan():
    return outlines()[5].union(circ(PIN_R + FLARE, polar(R_PW, PIN_A)))


def nip_bodies(grow=0.0):
    """이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이)"""
    skr, cl, o = K.SKEWER_D / 2, clip_plan(1.0)[0], outlines()
    d = {"큰 바퀴의 이": ("w", o[0], GT), "기어 판의 테": ("w", circ(RING, n=360), G1), "이 없는 테": ("w", o[2], L1), "핀": ("w", pin_plan(), PIN_Z), "손잡이": ("w", circ(HAN_R, polar(CR, HAN_A)), HTOP), "바퀴 통": ("w", ear_plan(CPA_W, HUB_R), FL1),
         "바퀴 빗장": ("w", rot(cl, CPA_W), FL1 + 0.1 + CP_T), "바퀴 빗장 꼬치": ("w", circ(skr, polar(CP_X, CPA_W)), CPW_Z + SK_CP),
         "작은 기어": ("p", o[1], G2), "오목한 자물쇠 판": ("p", o[3], L1), "안내 조각": ("p", o[4], FK1), "작은 빗장": ("p", rot(cl, CPA_P), FK1 + 0.1 + CP_T), "작은 빗장 꼬치": ("p", circ(skr, polar(CP_X, CPA_P)), CP_Z + SK_CP),
         "받침판": ("fix", base_plan(), Z_BASE), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), TIP)}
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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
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
        far = 2.0 * S * float(np.max(np.diff(cum)))               # 두 몸이 이보다 멀면 0 을 지날 수 없음: 두 몸 사이 거리로 갈음(답은 같음)
        co = [np.full(len(J), near[k] - 2 * half) if near[k] - 2 * half > far else dist(at(a, k, J, np.full(len(J), half)), G[b][k]) - half for k in kc]
        for i, k in enumerate(kc):
            e = min(k + S, n)
            f[k:e] = co[i]
            c1 = co[(i + 1) % len(kc)] if e < n or cyclic else np.zeros(len(J))
            jj = np.nonzero(np.minimum(np.abs(co[i]), np.abs(c1)) < cum[e] - cum[k] + 1e-6)[0]
            for q in range(k, e) if len(jj) else ():
                f[q, jj] = dist(at(a, q, J[jj], np.full(len(jj), half)), G[b][q]) - half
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
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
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


PIN_SEG, PIN_LEN = 2, 900                          # 끼임 셈을 나누는 토막: 180도마다 시작, 토막 하나는 0.25도 곱하기 900 = 225도(45도씩 겹침)


def pinch_part(j, grow=0.0, thin=False, lim=180.0, only=None):
    """공통 셈법(정역학)으로 잰 손가락 끼임, j 번째 토막: 바퀴 0.25도마다, 윤곽 0.5 mm 마다, 두 방향. 다른 부품이 먼저 덮은 자리도, 벌어진 각이 90도를 넘는 자리도(lim = 180) 빼지 않음. only = 그 짝들만 봄. thin = 가는 손가락(지름 10 에서 7.5 까지)"""
    th = (np.arange(PIN_LEN) + j * 1440 // PIN_SEG) * 0.25
    f = phi(th) * DEG
    where = lambda g, k: {"w": (float(th[k]) * DEG, W), "p": (float(f[k]), P), "fix": (0.0, (0.0, 0.0))}[g]   # noqa: E731
    kw, b = dict(fing=10.0, squeeze=7.5) if thin else {}, nip_bodies(grow)
    if only:
        kw["skip"] = {frozenset(q) for q in itertools.combinations(b, 2)} - {frozenset(q) for q in only}
    return pinch_ref(b, where, PIN_LEN, lambda a, b: np.full(PIN_LEN, CR * 0.25 * DEG), step=0.5, cyclic=False, first=False, open_max=lim, **kw)


def pinch_json(j, grow=0.0, thin=False):
    """[(가, 나, 힘, 바퀴 각, 벌어진 각, 눌리는 동안의 가장 좁은 벌어진 각)]: 짝마다 가장 센 자리. 아무 자리도 안 뺌"""
    return [[*q, v["F"], ((v["at"][0] + j * 1440 // PIN_SEG) * 0.25) % 360, v["ang"], min([v["ang"]] + [float(w[5]) for w in v["path"]])] for q, v in pinch_part(j, grow, thin).items()]


GROWS = ((0.0, False), (0.3, False), (-0.3, False), (0.0, True), (0.3, True), (-0.3, True))


# ═════════════════ 무거운 셈을 나눠 하기 ═════════════════
def hand_table():
    """손잡이를 밀 때 드는 힘(뉴턴, 못 돌면 None): [(이름, 앞으로, 거꾸로)]"""
    out = []
    st, al = [h for h in HANDS if h[1] == 0.0], HANDS
    for nm, mu, q, rps, hs in [(f"빈손 {m}", m, 0.0, 0.0, al) for m in (0.2, 0.3, 0.5)] + [(f"짐 {m}", m, 1.0, 0.0, st) for m in (0.0, 0.2, 0.3, 0.5)] + [(f"짐 비스듬 {m} {v:g}", m, 1.0, v, al) for m in (0.2, 0.3, 0.5) for v in (0.0, 2.0)] + [(f"빨리 {m}", m, 0.0, 2.0, al) for m in (0.5, 0.77)]:
        g, den = need(mu, q, rps), min(hand_den(mu, *h) for h in hs)
        out.append([nm] + [None if g is None or den <= 0 else float(v.max()) / den for v in (g or (None, None))])
    return out


def case_tops():
    """[(경우, 마찰, 닿는 힘의 최댓값)]"""
    return [[nm, mu, float(np.max(nn))] for nm, mu, _, nn, _, _, _ in hold_cases()]


FAR = [f"pinch_json({j},{g},{t})" for g, t in GROWS for j in range(PIN_SEG)] + ["stray(2)"] + [f"stray(0,{-dp},{e}) stray(1,{-dp},{e})" for e, dp in FAT] + [f"fat({i}) twist_lock({i})" for i in range(len(FAT))] \
    + ["stress_rows() lock_mu() hand_table() case_tops() impact() tooth_stress() both_hold()", "play_hits(0,2)", "play_hits(1,2)"] + [f"nominal_overlaps({j},3)" for j in range(3)] \
    + [f"play_lock({j})" for j in range(8)] + [f"play_lock({j},-0.1)" for j in (0, 2, 4, 6)] + ["keep_report() slack() tilts() motion() twist_lock(-1)", "finger_scan() anchor_pull()", "assembly_path()"]      # 오래 걸리는 것부터
FAR_MAX = max(3, min(6, (os.cpu_count() or 8) - 1))        # 한꺼번에 돌리는 파이썬 수(기억 장치가 모자라지 않게, 이 파이썬까지 일곱)


def both_hold():
    """참고: 한 손은 큰 바퀴의 테를, 다른 손은 안내 조각 끝을 둘 다 HOLD 로 서로 반대로 비틀 때 [(곳, 응력, 한계)]"""
    return stress_rows(True)["rows"]


def far_start():
    """무거운 셈을 다른 파이썬 여럿에서 차례로 나눠 함(build 가 3분을 넘지 않게). 셈은 이 파일의 함수 그대로. 꼬치 지름은 환경 변수로 이어짐"""
    here = os.path.dirname(os.path.abspath(__file__))
    fd, f = tempfile.mkstemp(suffix=".pkl", prefix="mm507-211-")
    with os.fdopen(fd, "wb") as h:
        pickle.dump(outlines(), h)
    code = "import sys, json; sys.path[:0] = [{!r}, {!r}]; import n211 as n; print('@@' + json.dumps({{q: eval('n.' + q) for q in sys.argv[1:]}}, default=float))".format(os.path.dirname(here), here)
    env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONDONTWRITEBYTECODE="1", MM507_SKEWER=str(K.SKEWER_D), MM507_211_OUT=f, OPENBLAS_NUM_THREADS="1", OMP_NUM_THREADS="1")
    pool = ThreadPoolExecutor(FAR_MAX)

    def go(q):
        for wait in (20, 60, 0):                       # 붐벼서 메모리가 모자라 멈춘 것만 쉬었다 다시(셈은 같음)
            d = subprocess.run([sys.executable, "-c", code, *q.split()], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
            if not d.returncode or b"Memory" not in d.stderr:
                break
            time.sleep(wait)
        return d
    return [pool.submit(go, q) for q in FAR], f


def far_join(ps):
    out = {}
    for p in ps[0]:
        d = p.result()
        tx = d.stdout.decode("utf-8")
        if d.returncode or "@@" not in tx:
            raise RuntimeError("나눠 한 셈이 끝나지 않음\n" + d.stderr.decode("utf-8", "replace")[-1500:])
        out.update(json.loads(tx.split("@@")[1]))
    os.remove(ps[1])
    return out


def pinch_join(res, grow, thin):
    """{(가, 나): (힘, 바퀴 각, 벌어진 각, 눌리는 동안의 가장 좁은 벌어진 각)} 아무 자리도 안 뺌: 토막들의 큰 값"""
    out = {}
    for j in range(PIN_SEG):
        for q in res[f"pinch_json({j},{grow},{thin})"]:
            k = tuple(sorted(q[:2]))
            if q[2] > out.get(k, (0.0,))[0]:
                out[k] = tuple(q[2:6])
    return out


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(START), []
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step: max(hits(up_(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down(st["받침판"], cur, 12.0, 3.0)))
    cur.append(st["받침판"])
    for n in PEGS.values():
        out.append((n, down(st[n], cur, 24.0, 4.0)))
        cur.append(st[n])
    for n in ("기어 판", "작은 기어", "자물쇠 판", "안내 조각"):
        out.append((n, down(mv[n], cur, 45.0, 1.0)))
        cur.append(mv[n])
    for nm, a in (("작은 빗장", float(phi(START)) + CPA_P), ("바퀴 빗장", START + CPA_W)):
        out.append((nm + "을 옆으로", max(hits(mv[nm].translate((*polar(x, a), 0.0)), cur) for x in np.arange(0.0, 30.1, 0.5))))
        cur.append(mv[nm])
        out.append((nm + " 꼬치", down(mv[nm + " 꼬치"], cur, 24.0, 1.0)))
        cur.append(mv[nm + " 꼬치"])
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
gear_make = lru_cache(None)(lambda: _flat(gear_local()))
disc_make = lru_cache(None)(lambda: _flat(disc_local()))
pinion_make = lru_cache(None)(lambda: _flat(pinion_local()))
guide_make = lru_cache(None)(lambda: _flat(guide_local()))
clip_make = lru_cache(None)(lambda: _flat(clip_local()))

PARTS = [
    dict(file="211-base.stl", label="받침판(두 기둥 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 기둥 머리 밑이 비탈이라 서포트가 필요 없어요"),
    dict(file="211-gear.stl", label="큰 바퀴의 기어 판(이 14개)", count=1, make=gear_make, pose="평평한 뒷면을 바닥에 놓고 짧은 돌기 셋이 위를 보게 뽑아요"),
    dict(file="211-disc.stl", label="큰 바퀴의 자물쇠 판(테, 핀, 손잡이 한 몸)", count=1, make=disc_make, pose="평평한 뒷면을 바닥에 놓고 손잡이와 핀이 위로 서게 뽑아요"),
    dict(file="211-pinion.stl", label="작은 기어(오목한 자물쇠 판 한 몸)", count=1, make=pinion_make, pose="이가 있는 쪽을 바닥에 놓고 네모난 돌기가 위를 보게 뽑아요"),
    dict(file="211-guide.stl", label="안내 조각", count=1, make=guide_make, pose="납작하게 놓고 뽑아요. 그림과 같은 쪽이 위예요"),
    dict(file="211-clip.stl", label="빗장(말굽 모양의 작은 판)", count=2, make=clip_make, pose="납작하게 놓고 뽑아요. 비탈진 홈이 위를 보게 해요"),
]
SKEWERS = [
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
    dict(len=SK_CP, count=2, use="빗장 꼬치(빗장을 지나 부품의 구멍 끝까지)", at=[]),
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
LASH_L, LASH_M = 3.5, 1.8                          # 안내 조각 끝이 앞뒤로 모두 노는 양(mm): 잠긴 동안, 이가 물린 동안. 검사가 실측과 맞춰 봄
GUIDE = dict(
    principle="큰 바퀴는 쉬지 않고 돌아요. 그런데 작은 기어는 한 바퀴 돌고 쉬고, 또 한 바퀴 돌고 쉬어요. 이렇게 쉬었다 돌았다 하는 움직임을 간헐 운동이라고 해요. "
              "큰 바퀴에는 이가 14개만 있어요. 나머지 둘레는 이가 없는 매끈한 테예요. 이가 있는 쪽이 지나갈 때만 작은 기어가 돌아요. "
              "매끈한 테가 지나갈 때는 작은 기어의 오목한 면이 테에 꼭 맞아요. 테가 그 속을 미끄러져 지나가니까 작은 기어는 돌고 싶어도 못 돌아요. 이것이 자물쇠예요. "
              "다시 돌 때는 큰 바퀴의 핀이 먼저 안내 조각을 쳐요. 작은 기어가 돌기 시작하면 이가 뒤이어 물려요. 큰 바퀴를 144도 돌리는 동안 작은 기어가 한 바퀴 돌고, 나머지 216도 동안은 쉬어요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 이 사이와 매끈한 테도 손톱으로 훑어 부스러기를 떼어요.",
        f"받침판을 뒤판에 대요. 낮은 기둥이 왼쪽에 와요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. 꼬치 끝이 받침판 앞면과 나란해질 때까지 밀어요. 뒤판 뒤로 2 mm쯤 나와요.",
        "기어 판을 오른쪽 높은 기둥에 끼워요. 돌기 셋이 앞을 보게 해요. 이가 있는 쪽이 오른쪽을 보게 돌려 두어요.",
        "작은 기어를 왼쪽 낮은 기둥에 끼워요. 네모난 돌기가 앞을 보게 해요. 자물쇠 판의 오목한 면이 오른쪽, 곧 큰 바퀴 쪽을 보게 돌려 두어요.",
        "자물쇠 판을 오른쪽 높은 기둥에 끼워요. 손잡이가 앞을 보고 오른쪽 위에 오게 해요. 기어 판의 돌기 셋이 자물쇠 판의 구멍 셋에 들어가요. 매끈한 테가 작은 기어의 오목한 면 속으로 들어가면 끝까지 눌러요.",
        "안내 조각을 작은 기어 앞에 끼워요. 가운데 구멍의 네모난 홈을 네모난 돌기에 맞춰요. 긴 팔이 오른쪽을 봐요.",
        f"빗장(말굽 모양의 작은 판) 2개로 두 기둥을 잠가요. 비탈진 홈이 앞을 보게 해서 기둥의 가는 목으로 옆에서 밀어 넣어요. 빗장 구멍을 뒤의 구멍에 맞춰요. {SK_CP} mm 꼬치 2개를 하나씩 구멍 끝까지 밀어 넣어요.",
        "손잡이를 잡고 시계 반대 방향으로 천천히 돌려요. 핀이 안내 조각을 치는 때, 이가 물리는 때, 다시 잠기는 때를 찾아봐요. 손가락은 손잡이만 잡아요. 거꾸로 돌려도 돌아가요.",
    ],
    ask=["작은 기어가 쉬는 동안 손으로 안내 조각을 살짝 밀어 보세요. 왜 안 돌아갈까요? 어느 면끼리 닿아 있나요?",
         "핀과 안내 조각이 없으면 이가 처음 물릴 때 무슨 일이 생길까요? 이 끝끼리 부딪치지 않게 해 주는 것이 무엇인지 천천히 돌리며 살펴보세요."],
    simplify=[
        f"두 축 사이 거리 {D:.0f} mm, 큰 바퀴의 이 14개(한 바퀴를 다 채우면 40개인 크기), 작은 기어의 이 16개, 핀의 자리, 도는 각 144도와 쉬는 각 216도는 모델(책의 기계를 본뜬 3D 설계)과 같은 비율이에요. 두 축은 바닥판에 닿지 않게 {W[1] - 85:.0f} mm 올렸어요.",
        f"매끈한 테의 반지름을 70 mm에서 {R_BAND:.0f} mm로, 작은 기어 쪽 자물쇠 판의 반지름을 18 mm에서 {R_LOCK:g} mm로 키웠어요. 오목한 면이 넓어져서 누가 작은 기어를 비틀어도 테가 덜 뻑뻑하게 지나가요. 큰 바퀴 쪽 자물쇠 판에서 이가 있는 쪽은 반지름을 45 mm에서 {R_OPEN:g} mm로 키웠어요. 두 자물쇠 판 사이로 손가락이 덜 들어가요.",
        f"모델은 멈춘 뒤 19도쯤 지나야 잠기고, 돌기 19도 전에 풀려요. 여기서는 테를 더 길게 해서 쉬는 동안 거의 내내 잠겨 있어요. 테의 두 끝은 {LEADS[0][0]:g}도와 {LEADS[1][0]:g}도에 걸쳐 {LEADS[0][1]:g} mm 와 {LEADS[1][1]:g} mm 낮아지는 둥근 비탈이라 오목한 면을 찌르지 않아요.",
        f"핀은 지름 4.5 mm에서 {2 * PIN_R:g} mm로 굵게 했어요. 가늘면 부러져요. 핀 뒤쪽에는 살을 더 붙였어요. 거꾸로 돌릴 때 핀과 자물쇠 판 사이에 손가락이 끼지 않게 하려고요.",
        f"안내 조각의 팔은 끝까지 33 mm인데 {R_TIP:g} mm로 줄였어요. 핀이 닿는 곳은 그대로예요. 팔은 부러지지 않게 두껍게 했고, 가운데 둥근 곳도 넓혔어요. 작은 기어와는 네모난 돌기로 맞물려 함께 돌아요.",
        f"작은 기어의 이는 {SHIFT:g} mm 두껍게, 큰 바퀴의 이는 {SHIFT:g} mm 얇게 했어요. 작은 쪽 이가 더 약해서예요. 뻑뻑하지 않게 두 쪽 모두 {THIN:g} mm씩 더 얇게 했어요. 작은 기어의 이끝은 반지름 27 mm에서 {R_PTIP:g} mm로 조금 길게 했어요. 거꾸로 돌려도 이가 부드럽게 물려요. 첫 이와 끝 이는 멈춰 있는 작은 기어에 닿지 않게 살짝 다듬었어요. 작은 기어의 이 하나는 끝이 짧아요. 거꾸로 돌리기 시작할 때 이 끝끼리 맞부딪치지 않게 하려고요.",
        f"모델의 손잡이는 축에서 14 mm 떨어진 가는 막대예요. 여기서는 {CR:g} mm로 늘리고 지름 {2 * HAN_R:g} mm로 굵게 했어요. 힘이 덜 들고 손가락이 다른 부품에 안 닿아요. 책에는 손잡이가 없어요.",
        f"모델의 두께는 기어가 5 mm, 자물쇠 판이 2.5 mm예요. 여기서는 두 기어의 이 {G2 - B0:.1f} mm, 자물쇠 판 {L1 - G1:g} mm, 안내 조각 {FK1 - FK0:g} mm로 두껍게 했어요. 큰 바퀴는 서포트 없이 뽑으려고 두 장으로 나눠 돌기 셋으로 이었어요.",
        f"모델은 축이 바퀴와 함께 돌아요. 여기서는 받침판에 선 기둥 둘레를 바퀴가 돌아요. 받침판과 빗장 2개는 새로 더한 부품이에요. 큰 바퀴의 가운데 통은 손잡이 높이까지 길게 했어요. 손잡이를 비스듬히 밀어도 걸리지 않아요.",
        f"도는 자리마다 틈이 있어요. 조금 굵게 뽑혀도 돌아가도록 이와 이, 핀과 안내 조각 사이를 {SIDE:g} mm쯤 띄웠어요. 큰 바퀴를 꽉 잡아도 안내 조각 끝이 앞뒤로 모두 {LASH_L:.1f} mm쯤, 이가 물린 동안에는 {LASH_M:.1f} mm쯤 놀아요. 세게 비틀면 멈추기 바로 앞뒤에서는 조금 더 놀아요.",
    ],
    note="서포트(허공에 뜬 곳을 받치는 기둥)는 필요 없어요. 이와 기둥에 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "기어 판과 작은 기어의 첫 층이 옆으로 퍼지면(코끼리 발) 이가 걸려요. 칼로 살살 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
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
    t_ = np.arange(HIT, HIT + 360.01, 0.5)
    f_ = phi(t_)
    mv_, mo = np.diff(f_) < -1e-9, R["motion()"]
    add("원본과 같은 움직임: 큰 바퀴 한 바퀴에 작은 기어가 반대로 한 바퀴, 144도 동안 돌고 216도 쉼", abs(f_[0] - f_[-1] - 360) < 1e-6 and abs(mv_.sum() * 0.5 - 144) < 0.6 and abs(ZW / ZP - 2.5) < 1e-9 and all(abs(q[0] - HIT) <= 4 and -4 <= q[1] - STOP <= 19 and abs(q[2] - 360) < 0.6 for q in mo),
        f"작은 기어가 도는 각 {f_[0] - f_[-1]:.1f}도, 도는 동안의 빠르기 비 {ZW / ZP:g}, 도는 각 {mv_.sum() * 0.5:.0f}도(kit/k211.ts 의 state211 과 같은 식). 틈과 굵은 핀까지 넣은 실제 윤곽으로는 " + ", ".join(f"{nm} 돌릴 때 바퀴 {q[0]:.1f}~{q[1]:.1f}도 사이에 {q[2]:.1f}도 돌고(규칙과 {q[4]:.1f}도까지, 치는 때와 멈추는 때 둘레는 {q[3]:.1f}도까지 어긋남)" for nm, q in zip(("앞으로", "거꾸로"), mo)) + ". 멈추는 각은 작은 기어를 살짝 붙잡아 뒤처지게 한 채 멈춘 자리에 1도 안으로 들어오는 때(모델도 멈추고 19도 뒤에야 잠김)")
    v1, w1, n1 = max(R[f"nominal_overlaps({j},3)"] for j in range(3))
    add("실제 입체끼리 겹침 0(한 바퀴 동안)", v1 <= TOL_V, f"{n1}자세(1.5도마다, 치는 때와 멈추는 때 둘레는 0.25도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1}")
    lk, each, ma, mb, rl = R["lock_mu()"]
    pl = [R[f"play_lock({j})"] for j in range(8)]
    add("한 바퀴 내내 맞물려 돎: 틈만큼 두 축이 어긋나도(여덟 방향) 못 도는 자세 없음", ma[2] == 0 and mb[2] == 0 and all(p[3] >= CLR for p in pl),
        f"못 도는 자세 0({len(TH)}자세, 앞과 거꾸로). 겹치지 않는 가장 큰 축 어긋남: " + ", ".join(f"{a}도 {p[3]:.2f} mm" for a, p in zip(PLAY_DIRS, pl)) + ". 두 축이 가까워지는 쪽은 이가 밀어 벌려 놓으므로 덜 어긋남")
    allp = [ma[0], mb[0], rl] + [min(p[0][0], p[1][0], p[2]) for p in pl]
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", min(allp + [lk] + each) >= LOCK_NEED,
        f"모든 접촉에 같은 마찰. 앞으로 {ma[0]:.3f}(바퀴 {ma[1]:.0f}도), 거꾸로 {mb[0]:.3f}({mb[1]:.0f}도), 작은 기어를 비튼 채 테가 지나갈 때 {rl:.2f}. 두 축이 틈만큼 어긋난 여덟 방향 " + "·".join(f"{min(p[0][0], p[1][0], p[2]):.2f}" for p in pl) + ". 손이 손잡이를 미는 여섯 경우(원판 가까이·손잡이 끝 곱하기 곧게·축 쪽 15도·앞뒤 15도) " + "·".join(f"{v:.2f}" for v in each) + f", 모두 함께 {lk:.3f}")
    sh = {PLAY_DIRS[j]: R[f"play_lock({j},-0.1)"] for j in (0, 2, 4, 6)}
    ft_ = [R[f"fat({i})"] for i in range(len(FAT))]
    nf = lambda q: f"윤곽 {q[0]:+.1f} 축 {q[1]:+.1f}"   # noqa: E731
    add("뽑은 윤곽이 한쪽으로 0.3 mm 씩 통통하거나 홀쭉해도, 두 축 사이가 0.3 mm 달라도 한 바퀴 내내 돌고 안 끼임", all(q[0] == 0 and min(q[1:4]) >= LOCK_NEED for q in ft_) and all(min(p[0][0], p[1][0], p[2]) >= LOCK_NEED for p in sh.values()),
        f"구멍의 틈은 도움으로 안 침. 못 도는 자세 수와 잠기기 시작하는 마찰(앞·거꾸로·작은 기어를 비튼 채 테가 지나갈 때): " + "; ".join(f"{nf(q)} mm {v[0]}개 {v[1]:.2f}·{v[2]:.2f}·{v[3]:.2f}" for q, v in zip(FAT, ft_)) + ". 0.1 mm 홀쭉하고 축까지 틈만큼 어긋날 때 " + ", ".join(f"{a}도 {min(p[0][0], p[1][0], p[2]):.2f}" for a, p in sh.items()))
    tl = [((0.0, 0.0), R["twist_lock(-1)"])] + [(q, R[f"twist_lock({i})"]) for i, q in enumerate(FAT)]
    add(f"작은 기어를 손으로 비튼 채 돌려도 자물쇠가 풀리고 걸리는 순간에 안 파고듦: 자물쇠 면에서 마찰 {LOCK_NEED:g} 이상", all(v[0][0] >= LOCK_NEED for _, v in tl),
        "비트는 쪽 둘, 도는 쪽 둘, 한 바퀴 내내. " + "; ".join(f"{nf(q)} mm {v[0][0]:.2f}(바퀴 {v[0][1]:.0f}도)" for q, v in tl) + ". 참고로 거꾸로 돌리며 막는 쪽으로 비틀 때 끝 이의 끝이 스치는 자리: " + ", ".join(f"{v[1][0]:.2f}({v[1][1]:.0f}도)" for _, v in tl))
    s0, sr = R["stray(2)"], {q: [R[f"stray({j},{-q[1]},{q[0]})"] for j in (0, 1)] for q in FAT}
    add("앞으로도 거꾸로도, 어느 자리에서 방향을 바꿔도 막다른 자리 없음(0.1도마다)", s0[0] == s0[1] == 0 and all(v[0] == v[1] == 0 for q in sr.values() for v in q),
        f"작은 기어가 튀거나 손에 밀려 갈 수 있는 자리를 모두 따라가며, 자리마다 앞과 거꾸로 한 칸씩 가 봄. 한 바퀴 {s0[4]}자세에서 막다른 자리 앞 {s0[0]}·거꾸로 {s0[1]}. 작은 기어는 많아야 {-s0[2]:.1f}도 앞서고 {s0[3]:.1f}도 뒤처짐. 치는 때와 멈추는 때 둘레는 잘못 뽑힌 경우도 봄: " + ", ".join(f"{nf(q)} mm {sum(v[0] + v[1] for v in w_)}" for q, w_ in sr.items()))
    ht = {n: (a, b) for n, a, b in R["hand_table()"]}
    tx = lambda v: "못 돎" if v is None else f"{v:.2f}"   # noqa: E731
    ok_ = lambda v, k: v is not None and v <= HAND / k   # noqa: E731
    add("손 10 뉴턴 안에서 천천히 돌아감(부품 무게, 마찰 0.5 에서 5배 넘게 남음)", all(ok_(ht["빈손 0.5"][i], 5) for i in (0, 1)), "가장 나쁜 자리·나쁜 손 방향에서 " + ", ".join(f"마찰 {m} 앞으로 {tx(ht[f'빈손 {m}'][0])}, 거꾸로 {tx(ht[f'빈손 {m}'][1])}" for m in (0.2, 0.3, 0.5)) + " 뉴턴")
    ob = [q for q in ht if q.startswith("짐 비스듬")]
    add("손 10 뉴턴으로 넉넉히 돌아감(안내 조각 끝에 1 뉴턴 짐, 마찰 0.5, 손을 15도 비스듬히 밀 때까지 1.5배 이상)", all(ok_(ht[q][i], 1.5) for q in ["짐 0.5"] + ob for i in (0, 1)),
        "곧게 밀 때 앞으로 " + ", ".join(f"마찰 {m} 에서 {tx(ht[f'짐 {m}'][0])}" for m in (0.0, 0.2, 0.3, 0.5)) + f", 거꾸로 {tx(ht['짐 0.5'][1])} 뉴턴. 여섯 가지 손 가운데 가장 나쁜 것(앞·거꾸로): " + ", ".join(f"{q[6:].split()[0]} 에서 1초 {q.split()[-1]}바퀴 {tx(ht[q][0])}·{tx(ht[q][1])}" for q in ob))
    add("1초에 두 바퀴로 돌려도 손 10 뉴턴 안(마찰 0.5 에서 5배, 0.77 에서 1.1배 이상)", all(ok_(ht["빨리 0.5"][i], 5) and ok_(ht["빨리 0.77"][i], 1.1) for i in (0, 1)),
        "부품 무게, 치우친 무게가 쏠리는 힘, 한 바퀴마다 작은 기어를 돌렸다 세우는 몫까지(비스듬한 손 여섯 경우): " + ", ".join(f"마찰 {m} 앞으로 {tx(ht[f'빨리 {m}'][0])}, 거꾸로 {tx(ht[f'빨리 {m}'][1])}" for m in (0.5, 0.77)) + " 뉴턴")
    kp = R["keep_report()"]
    add("손으로 당겨도 안 빠짐: 모양이 막음(입체를 옮겨 봄, 막는 부품도 잡혀 있음)", all(f <= 0.35 and v > 0.3 for _, f, v in kp), "; ".join(f"{n} {f:.2f} mm 가서 닿고 {v:.1f}" for n, f, v in kp) + " 세제곱 mm 넘게 걸림. 앞뒤로만 빠지는 꼬치는 구멍에 꼭 끼움")
    pv, pw, pg = max(R[f"play_hits({j},2)"] for j in (0, 1))
    pg = min(R[f"play_hits({j},2)"][2] for j in (0, 1))
    th, sk_ = R["tilts()"], R["slack()"]
    add("놀음: 두 바퀴가 저마다 틈만큼 비키고 기울어도 다른 층의 부품과 안 닿음(여덟 방향, 15도마다)", pv <= TOL_V, f"옆으로 {CLR:g} mm, 앞뒤로 {sk_[0]:.2f}·{sk_[1]:.2f} mm, 기울기 {th[0] / DEG:.2f}·{th[1] / DEG:.2f}도. 겹침 최대 {pv:.4f} 세제곱 mm {pw}, 두 바퀴 사이 가장 좁은 틈 {pg:.2f} mm. 맞물려 닿는 세 짝은 위의 검사가 봄")
    ll, lm = (max(p[i] for p in pl) * DEG * R_TIP for i in (4, 5))
    add("헛도는 양을 재어 글에 적음", abs(ll - LASH_L) <= 0.1 and abs(lm - LASH_M) <= 0.1, f"큰 바퀴를 붙박고 두 기둥 틈까지 더할 때 안내 조각 끝이 앞뒤로 모두 노는 양: 잠긴 동안 {ll:.2f} mm({max(p[4] for p in pl):.2f}도), 이가 물린 동안 {lm:.2f} mm({max(p[5] for p in pl):.2f}도)")
    sr_, pf, im = R["stress_rows()"], pull_forces(), R["impact()"]
    st = sr_["rows"]
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, {len(TH)}자세): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s_ <= l_ for _, s_, l_ in st),
        "경우: " + "; ".join(f"{nm} 마찰 {m} 닿는 힘 {v:.0f} 뉴턴" for nm, m, v in R["case_tops()"] if m in (0.0, 0.5)) + f"; 1초에 두 바퀴로 돌릴 때 핀이 치는 힘 {im[0]:.0f}, 멈추며 부딪히는 힘 {im[1]:.0f} 뉴턴(어림); 손잡이나 안내 조각 끝을 앞으로 10 뉴턴(빗장 {pf[0]:.0f}·{pf[1]:.0f} 뉴턴). " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in st) + ". 참고: 두 손이 테와 안내 조각을 다 50 뉴턴으로 맞비틀면 " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in R["both_hold()"] if s_ > l_ / 1.1))
    ap_ = R["anchor_pull()"]
    add(f"받침판 꼬치({'·'.join(H_ANCH)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + ". 손 10 뉴턴은 비스듬한 쪽까지 26방향, 붙잡는 손은 50 뉴턴")
    fg, fw = R["finger_scan()"]
    add(f"손잡이: 축에서 18 mm 이상, 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR >= 18 and HTOP <= TIP and fg >= FING_NEED, f"축에서 {CR:g}, 끝 {HTOP:.1f}, 가장 가까운 것 {fw} {fg:.1f} mm")
    pn = {q: pinch_join(R, *q) for q in GROWS}
    fat, top_ = [pn[q] for q in GROWS if not q[1]], lambda d: max(d.items(), key=lambda z: z[1][0])   # noqa: E731
    tx_ = lambda q: "{}~{} {:.1f} 뉴턴(바퀴 {:.0f}도, 벌어진 각 {:.0f}도)".format(*q[0], *q[1])   # noqa: E731
    add(f"손가락 끼임(공통 셈법, 0.25도·0.5 mm 마다, 윤곽 그대로와 0.3 mm 통통·홀쭉): 닫히는 틈에서 {PINCH_LIM:.1f} 뉴턴 아래", all(v[0] <= PINCH_LIM for p in fat for v in p.values()),
        "두 방향, 이의 골까지 실제 윤곽, 모든 쌍. 아무 자리도 안 뺌(다른 부품이 먼저 덮는 자리도, 벌어진 각이 90도를 넘는 자리도 똑같이 셈): " + "; ".join(tx_(q) for q in sorted(fat[0].items(), key=lambda z: -z[1][0])[:8]) + ". 통통·홀쭉할 때 " + ", ".join(tx_(top_(p)) for p in fat[1:])
        + f". 12 mm 를 지날 때 90도를 넘었지만 눌리는 동안 한 번이라도 90도 이하였고 {PINCH_LIM:.1f} 을 넘는 짝 {sum(v[0] > PINCH_LIM and v[2] > OPEN_MAX >= v[3] for p in fat for v in p.values())}. 가는 손가락(지름 10 이 7.5 까지, 참고): " + ", ".join(f"윤곽 {g:+.1f} mm " + tx_(top_(pn[g, t])) for g, t in GROWS if t))
    ap = R["assembly_path()"]
    w = max(v for _, v in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음(실제 입체를 움직임)", w <= TOL_V, ", ".join(n for n, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    tw = [q[1] for q in R["tooth_stress()"][1]]
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(list(wl.values()) + tw) >= K.MIN_WALL, ", ".join(f"{q['label'].split('(')[0]} {wl[q['file']]:.2f}" for q in PARTS if wl[q["file"]] < 90) + f", 이 가운데 높이 아래의 가장 얇은 곳 {tw[0]:.2f}(큰 바퀴), {tw[1]:.2f}(작은 기어)")
    tips = {"받침판": (SK_BACK + SK_AN, Z_BASE), "바퀴 빗장": (CPW_Z + SK_CP, FL1 + 0.1 + CP_T), "작은 빗장": (CP_Z + SK_CP, FK1 + 0.1 + CP_T)}
    add("꼬치 길이 5 mm 단위·15 이상, 앞 끝 60 mm 이내, 빗장 꼬치는 빗장 앞으로 1 mm 넘게 나옴", all(x <= TIP for x, _ in tips.values()) and all(tips[k][0] - tips[k][1] >= 1.0 for k in ("바퀴 빗장", "작은 빗장")) and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK <= -K.BOARD_T,
        f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 앞 끝 {x:.1f}(부품 {y:.1f})" for k, (x, y) in tips.items()) + ". 받침판 꼬치는 도는 바퀴에 안 닿게 앞면과 나란함")
    msgs, ok = [], True
    for q in PARTS:
        m = q["make"]()
        bb, (oh, _), wt = m.bounding_box(), support_faces(m), _watertight(m)
        ok = ok and wt and max(bb[3] - bb[0], bb[4] - bb[1]) <= K.BED - 6 and abs(bb[2]) < 1e-6 and len(m.decompose()) == 1 and oh < 2.0
        msgs.append(f"{q['label'].split('(')[0]} {bb[3] - bb[0]:.0f}, {bb[4] - bb[1]:.0f}, 높이 {bb[5]:.1f}(뜬 면 {oh:.1f})" + ("" if wt else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 출력판 안, 45도 넘게 뜬 면 없음", ok, "; ".join(msgs))
    cut = sorted((int(x), int(y)) for x, y in re.findall(r"(\d+) mm (\d+)개", S_[0]))
    used = {}
    for t_ in S_[1:]:
        for x, y in re.findall(r"(\d+) mm 꼬치(?: (\d+)개)?", t_):
            used[int(x)] = used.get(int(x), 0) + int(y or 1)
    texts = [GUIDE["principle"], GUIDE["note"]] + S_ + GUIDE["ask"] + GUIDE["simplify"] + [q["label"] + " " + q["pose"] for q in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and dict(cut) == used and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and 5 <= len(S_) <= 9 and all(h in S_[1] for h in H_ANCH)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC, BASE_HI = ("#c8a165", "#6b4f2a"), ("#fdba74", "#b45309")
C_BASE, C_GEAR, C_DISC, C_PIN, C_LOCK, C_GUIDE, C_CLIP = ("#fde3c4", "#b45309"), ("#fbbf24", "#92400e"), ("#fef08a", "#a16207"), ("#93c5fd", "#1e40af"), ("#60a5fa", "#1e3a8a"), ("#86efac", "#166534"), ("#dbe3ec", "#64748b")
C_HIT = ("#ef4444", "#7f1d1d")
VIEW = 9.0                                         # 조립 그림의 바퀴 각(핀이 안내 조각을 미는 때)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def _at(g, a, c):
    return affinity.translate(rot(g, a), *c)


def front_layers(a=START):
    """앞에서 본 모양을 뒤에서부터 쌓은 차례: [(무엇, 윤곽, 색)]"""
    d, o, f = all_solids(a), outlines(), float(phi(a))
    out = [("받침판", K.D.man_plan(d["받침판"]), C_BASE)] + [(n, K.D.man_plan(d[n]), SKC) for n in PEGS.values()]
    out += [("기어 판", _at(o[0].difference(circ(RP)), a, W), C_GEAR), ("작은 기어", _at(o[1].difference(circ(RQ)), f, P), C_PIN), ("자물쇠 판", _at(o[2].difference(circ(RP)), a, W), C_DISC), ("작은 기어", _at(o[3].difference(circ(RQ)), f, P), C_LOCK),
            ("자물쇠 판", _at(o[5], a, W), C_DISC), ("안내 조각", _at(o[4].difference(circ(RQ)), f, P), C_GUIDE), ("자물쇠 판", _at(circ(PIN_R, polar(R_PW, PIN_A)), a, W), C_HIT), ("자물쇠 판", _at(ear_plan(CPA_W, HUB_R), a, W), C_DISC),
            ("받침판", circ(NECK, W).union(circ(NECK, P)), BASE_HI)]
    out += [(n, K.D.man_plan(d[n]), C_CLIP) for n in ("바퀴 빗장", "작은 빗장")] + [("받침판", circ(HEAD_R, W).union(circ(HEAD_R, P)), BASE_HI)] + [(n, K.D.man_plan(d[n]), SKC) for n in ("바퀴 빗장 꼬치", "작은 빗장 꼬치")]
    return out + [("자물쇠 판", circ(HAN_R, polar(CR, a + HAN_A, W)), ("#f59e0b", "#92400e"))]


def phase_pic(f, cx, cy, s, a, title):
    """두 바퀴를 한 자세로 그림: 두 축의 가운데가 픽셀 (cx, cy)"""
    o, p = outlines(), float(phi(a))
    f.at(cx + 20 * s, cy + W[1] * s, s)
    for g, x, c, q, op in ((o[0], a, W, C_GEAR, 1.0), (o[1], p, P, C_PIN, 1.0), (o[2], a, W, C_DISC, 0.92), (o[3], p, P, C_LOCK, 1.0), (o[4], p, P, C_GUIDE, 0.95), (circ(PIN_R, polar(R_PW, PIN_A)), a, W, C_HIT, 1.0), (circ(RP), 0, W, BASE_HI, 1.0), (circ(RQ), 0, P, BASE_HI, 1.0)):
        f.path(_at(g, x, c), q[0], q[1], 0.8, op)
    f.text(cx, cy + 74 * s + 18, title, "s", "middle", True)


def draw_law(f, x0, y0, w, h, phi):
    """큰 바퀴를 돌린 각(도)에 따라 작은 기어가 돈 바퀴 수를 SVG 선그래프로 그린다."""
    def X(t):
        return x0 + w * t / 720.0
    def Y(n):
        return y0 + h * (1.0 - n / 2.0)
    # 음영을 가장 먼저 그림: 움직인 구간은 주황, 멈춘 구간은 초록
    for a, b in [(5, 149), (365, 509)]:
        f.raw(f'<rect x="{X(a):.2f}" y="{y0:.2f}" width="{X(b) - X(a):.2f}" height="{h:.2f}" fill="#fed7aa" fill-opacity="0.6"/>')
    for a, b in [(0, 5), (149, 365), (509, 720)]:
        f.raw(f'<rect x="{X(a):.2f}" y="{y0:.2f}" width="{X(b) - X(a):.2f}" height="{h:.2f}" fill="#bbf7d0" fill-opacity="0.6"/>')
    # 세로 격자·눈금·라벨 (가로축 0~720도, 90도 간격, 접미사 '도')
    for d in range(0, 721, 90):
        f.raw(f'<line x1="{X(d):.2f}" y1="{y0:.2f}" x2="{X(d):.2f}" y2="{y0 + h:.2f}" stroke="#cbd5e1" stroke-width="1"/>')
        f.raw(f'<line x1="{X(d):.2f}" y1="{y0 + h:.2f}" x2="{X(d):.2f}" y2="{y0 + h + 4:.2f}" stroke="#334155" stroke-width="1"/>')
        f.raw(f'<text x="{X(d):.2f}" y="{y0 + h + 16:.2f}" font-size="11" fill="#334155" text-anchor="middle">{d}도</text>')
    # 가로 격자·눈금·라벨 (세로축 0~2바퀴, 위쪽이 더 큼)
    for n in (0, 1, 2):
        f.raw(f'<line x1="{x0:.2f}" y1="{Y(n):.2f}" x2="{x0 + w:.2f}" y2="{Y(n):.2f}" stroke="#cbd5e1" stroke-width="1"/>')
        f.raw(f'<line x1="{x0 - 4:.2f}" y1="{Y(n):.2f}" x2="{x0:.2f}" y2="{Y(n):.2f}" stroke="#334155" stroke-width="1"/>')
        f.raw(f'<text x="{x0 - 6:.2f}" y="{Y(n) + 4:.2f}" font-size="11" fill="#334155" text-anchor="end">{n}바퀴</text>')
    # 테두리
    f.raw(f'<rect x="{x0:.2f}" y="{y0:.2f}" width="{w:.2f}" height="{h:.2f}" fill="none" stroke="#334155" stroke-width="1"/>')
    # 꺾은선: 기어 공식 turns = -(phi(t) - phi(0)) / 360
    p0 = phi(0)
    pts = ' '.join(f'{X(t):.2f},{Y(-(phi(t) - p0) / 360.0):.2f}' for t in range(0, 721, 2))
    f.raw(f'<polyline points="{pts}" fill="none" stroke="#2563eb" stroke-width="2.5"/>')
    # 축 제목: 아래 중앙과 위 왼쪽
    f.raw(f'<text x="{x0 + w / 2.0:.2f}" y="{y0 + h + 32:.2f}" font-size="11" fill="#334155" text-anchor="middle">큰 바퀴를 돌린 각</text>')
    f.raw(f'<text x="{x0:.2f}" y="{y0 - 8:.2f}" font-size="11" fill="#334155">작은 기어가 돈 바퀴 수</text>')


def draw_assembly():
    f = K.Fig(1240, 1180)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "파란 이름 = 꼬치 구멍. 노란색 = 큰 바퀴, 파란색 = 작은 기어, 초록색 = 안내 조각, 빨간색 = 핀. 바퀴 뒤에 가려진 꼬치도 그렸어요.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    for n, g, (c, e) in front_layers(VIEW):
        f.path(g, c, e, 0.9, 0.95)
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    a, p = VIEW, float(phi(VIEW))
    f.label(*polar(R_BAND - 2, 300, W), 88, 14, "이 없는 매끈한 테", "end")
    f.label(*polar(R_PW + 2, 100 + a, W), 36, 166.5, "큰 바퀴의 이", "start")
    f.label(*polar(R_PW, PIN_A + a, W), -34, 166.5, "핀", "middle")
    f.label(*polar(R_PP + 2, 120, P), -84, 160, "작은 기어", "middle")
    f.label(*polar(R_LOCK - 2, p + CAVE_A + 60, P), -60, 146, "오목한 자물쇠 판", "middle")
    f.label(*polar(R_TIP - 4, p + CAVE_A + 11.75, P), -40, 46, "안내 조각", "middle")
    f.label(*polar(CR, a + HAN_A, W), -4, 166.5, "손잡이", "middle")
    f.label(*polar(CP_X, p + CPA_P, P), -90, 44, "빗장과 꼬치", "middle")
    f.arc_arrow(*W, 46, 20, 75)
    f.text(850, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(880, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(START)
    for n, (c, e) in (("받침판", C_BASE), ("작은 기어", C_PIN), ("안내 조각", C_GUIDE), ("기어 판", C_GEAR), ("자물쇠 판", C_DISC), ("바퀴 빗장", C_CLIP), ("작은 빗장", C_CLIP), ("바퀴 빗장 꼬치", SKC), ("작은 빗장 꼬치", SKC)):
        f.path(side_proj(d[n]), c, e, 0.9, 0.75)
    f.label(3, 66, 40, 26, "받침판", "start")
    f.label((B0 + G1) / 2, W[1] + 50, 44, 168, "기어 판(뒤)", "start")
    f.label((G1 + L1) / 2, W[1] + 66, 48, 158, "자물쇠 판(앞)", "start")
    f.label(HTOP - 3, polar(CR, START + HAN_A, W)[1], 62, 134, "손잡이", "start")
    f.label(CPW_Z + SK_CP - 1, polar(CP_X, START + CPA_W, W)[1], 62, 104, "빗장과 꼬치", "start")
    f.text(20, 690, "손잡이를 시계 반대 방향으로 한 바퀴 돌릴 때(각도는 핀이 치기 바로 앞부터 잰 큰 바퀴의 각)", "t", "start", px=True)
    for i, (a, tx) in enumerate(((HIT, "① 핀이 안내 조각을 쳐요"), (14.0, "② 첫 이가 물려요"), (85.0, "③ 이가 물려 한 바퀴 돌아요"), (255.0, "④ 테가 잠가서 쉬어요"))):
        phase_pic(f, 165 + 303 * i, 822, 1.42, a, tx)
    draw_law(f, 90, 990, 1080, 90, lambda t: float(phi(t)))
    K.notes(f, 1150, ["● 주황 칸 = 작은 기어가 도는 동안(144도), 초록 칸 = 잠겨서 쉬는 동안(216도). 큰 바퀴 한 바퀴마다 작은 기어도 꼭 한 바퀴 돌아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 1000)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def put(m, cx, cy, S, title, lines=(), extra=()):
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
    put(gear_make(), 210, 250, 2.6, "큰 바퀴의 기어 판", [f"이 14개, 이의 두께 {GT - B0:.1f}(테는 {G1 - B0:.1f}). 가운데 구멍 지름 {2 * RP:.1f}", "돌기 셋이 자물쇠 판 구멍에 들어가요"])
    put(disc_make(), 620, 250, 2.6, "큰 바퀴의 자물쇠 판", [f"두께 {L1 - G1:.0f}. 손잡이는 축에서 {CR:g}, 지름 {2 * HAN_R:g}", f"핀은 축에서 {R_PW:.0f}, 지름 {2 * PIN_R:g}"])
    put(pinion_make(), 990, 190, 3.2, "작은 기어", [f"이 16개, 두께 {G2 - B0:.1f}. 가운데 구멍 지름 {2 * RQ:.1f}", "앞쪽이 오목한 자물쇠 판이에요"])
    put(guide_make(), 1000, 480, 3.2, "안내 조각", [f"두께 {FK1 - FK0:.0f}"])
    put(base_make(), 380, 730, 2.4, "받침판", [f"기둥 지름 {2 * POST_P:g}(왼쪽), {2 * POST:g}(오른쪽)"])
    put(clip_make(), 1000, 740, 3.2, "빗장(두 개)", [f"두께 {CP_T:g}"])
    K.notes(g, 950, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    lay = front_layers()
    get = lambda *ns: [g for n, g, _ in lay if n in ns]   # noqa: E731
    T, pegs = GUIDE["steps"], list(H_ANCH)
    base, gear, pin, disc, gd = get("받침판")[:1], get("기어 판"), get("작은 기어"), get("자물쇠 판"), get("안내 조각")
    posts = [circ(POST_P, P).union(circ(POST, W))]
    clips = get("바퀴 빗장", "작은 빗장", "바퀴 빗장 꼬치", "작은 빗장 꼬치")
    heads = [circ(HEAD_R, P).union(circ(HEAD_R, W))]
    arr = [(*polar(46, a, c), *polar(24, a, c)) for c, a in ((P, float(phi(START)) + CPA_P), (W, START + CPA_W))]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base + posts, sk=pegs),
        dict(cap=T[2], new=gear, old=base + posts, sk_old=pegs),
        dict(cap=T[3], new=pin, old=base + gear + posts, sk_old=pegs),
        dict(cap=T[4], new=disc, old=base + gear + pin[:1] + posts + pin[1:], sk_old=pegs),
        dict(cap=T[5], new=gd, old=base + gear + pin[:1] + disc[:1] + pin[1:] + disc[1:] + posts, sk_old=pegs),
        dict(cap=T[6], new=clips, old=base + gear + pin[:1] + disc[:1] + pin[1:] + disc[1:] + gd + heads, sk_old=pegs, arrows=arr,
             stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_PAD, "old"), ("작은 기어", FK0 - Z_PAD, "old"), ("안내 조각", FK1 - FK0, "old"), ("빗장", CP_T, "new")], rod=False, stack_title="왼쪽 기둥 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[7], old=base + gear + pin[:1] + disc[:1] + pin[1:] + disc[1:] + gd + heads + clips, sk_old=pegs, spin=[(*W, 48, 285, 340)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름).", "모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(START), statics()
    pr = lambda f_, m: dict(kind="print", file=f"211-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda ln, at, m: dict(kind="skewer", len=ln, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_AN, h, st[n]) for h, n in PEGS.items()]),
        dict(text=T[2], add=[pr("gear", mv["기어 판"])]),
        dict(text=T[3], add=[pr("pinion", mv["작은 기어"])]),
        dict(text=T[4], add=[pr("disc", mv["자물쇠 판"])]),
        dict(text=T[5], add=[pr("guide", mv["안내 조각"])]),
        dict(text=T[6], add=[pr("clip", mv["작은 빗장"]), pr("clip", mv["바퀴 빗장"]), sk(SK_CP, "왼쪽 빗장", mv["작은 빗장 꼬치"]), sk(SK_CP, "오른쪽 빗장", mv["바퀴 빗장 꼬치"])]),
        dict(text=T[7], add=[]),
    ])
