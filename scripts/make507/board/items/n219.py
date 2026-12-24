# 219 편심 크라운 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m219.ts, 키트 src/mm507/kit/k219.ts(K219), 설계표 docs/mm507-sheets/219.md.
# 원문: 크라운 기어와 피니언으로 변하는 원운동을 얻는다. 크라운 기어가 축에 대해 치우쳐 놓여 있어서 상대적인 반지름이 변한다.
#
# 원본과 같은 것(1 단위 = 128.8 mm): 크라운 피치 반지름 0.33, 치우침 0.13, 4 대 1 의 이 수 비, 물린 곳의 반지름 0.20~0.46, 동력은 크라운, 피니언 축은 크라운 축을 지나는 반지름 선.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 접시를 세움(뒤판과 나란히), 이 40·10 을 24·6 로, 이를 물리는 순간 피니언과 나란하게 돌려 심고 물린 자리에서 잰 간격을 고르게, 덮개 다리, 앞의 손잡이 원판.
# 이 맞물림: 크라운 이는 가로 단면이 렌즈꼴(두 원호)이라 피니언에 대해 16도까지 돌아가 있어도 옆모습의 반폭이 Rf - (Rf - 반폭)·cos 로 딱 떨어짐.
#   피니언은 축을 따라 모양이 같으므로, 피니언 축에 수직인 평면에 비친 옆모습만으로 물림이 정확히 정해짐(mesh_run). 피니언 이는 크라운 이의 옆모습이 쓸고 간 자리를 SIDE 만큼 띄워 깎음.
#   피니언 이끝은 피치원보다 조금 낮아서, 이는 거의 물림점을 지난 뒤에만 닿음(다가오며 닿는 이는 마찰이 커지면 파고들므로).
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 부품은 모두 크라운 축 S 를 원점으로 만들고 조립 때 옮김.
# 앞뒤(z) 쌓기: 받침판 0~4.3(둘레 7, 기둥 둘레 턱 4.6) · 크라운 접시 4.65~8.95, 이 ~13, 통 ~44.4 · 피니언 축 19.7 · 다리 4.4~31.8 · 손잡이 원판 32.4~36.9, 통 ~44.9 · 기둥 끝 43.6 · 손잡이 끝 60.
# 각: th = 크라운 각(도, 앞에서 보아 시계 반대 +, 0 이면 접시 가운데가 피니언 쪽), ph = 피니언 각(도).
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

NO = 219
NAME = "편심 크라운 기어"
MODEL = "m219"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 원본 값(kit/k219.ts K219) ═════════════════
SC = 128.8                                         # 모델 1 단위의 mm
M_RC, M_E, M_FLAG = 0.33, 0.13, 0.08
RC, ECC = M_RC * SC, M_E * SC                      # 이가 선 동그라미의 반지름, 치우침
NC, NP = 24, 6                                     # 크라운과 피니언의 이(원본 40, 10)
H_S = "H9"
S = K.hole(H_S)                                    # 크라운 축

# ═════════════════ 이 ═════════════════
PA, HA, HD = 4.5, 1.018, -0.136                    # 크라운 이의 옆 기울기(도), 피치선 위 높이와 피니언 이끝 높이(모듈의 몇 배)
CLR_T, SIDE = 1.005, 0.58                          # 피니언 이끝과 접시 사이 틈, 이 옆의 틈(한쪽): 두 윤곽이 0.3 mm 씩 통통해도 돌게
DEEP = 0.164                                       # 피니언의 골을 더 깊게(접시가 기울어 다가와도 이 끝이 골에 안 닿게)
RF, LH = 15.2, 3.874                               # 렌즈꼴 이의 원호 반지름, 긴 쪽의 반
RR, RTP, DT = 1.753, 0.34, -1.26                   # 이 끝 둥글림(크라운, 피니언), 크라운 이를 얇게 한 양

# ═════════════════ 앞뒤 높이 ═════════════════
Z_PL, Z_PAD, Z_TH = 4.3, 4.6, 7.0                 # 받침판(접시 뒤), 기둥 둘레 턱, 접시 바깥의 두꺼운 곳
R_PAD = 15.0                                       # 턱의 반지름
D0 = Z_PL + 0.35                                   # 접시 뒷면
D1 = D0 + 4.3                                      # 접시 앞면(테를 앞으로 50 N 으로 당겨도 견디게 두껍게)
CSL = 0.15                                         # 도는 구멍 한쪽 틈
R_PO, R_SL = 11.3, 14.6                            # 기둥, 크라운 통 바깥
RP_ = R_PO + CSL                                   # 크라운 구멍 반지름
R_CN = R_PO + 2.0                                  # 기둥 뿌리의 45도 비탈(받침판이 안 꺾이게)
Z_PO, Z_SL = 43.6, 44.4                            # 기둥 끝, 통 끝
R_DISC = RC + LH + 2.0                             # 접시 반지름(가운데는 접시 중심)
R_SWEEP = R_DISC + ECC                             # 접시가 쓸고 가는 반지름
Z_FL = D0 + 3.3                                    # 접시 둘레의 낮은 둥근 판(축과 한가운데, 반지름 R_SWEEP)의 앞면: 접시가 비켜난 자리로 다리 밑에 가는 손가락이 못 들어가게
R_CLEAR = R_SWEEP + 0.6                            # 접시 높이에서 붙박이가 있어도 되는 곳
R_BACK = R_SWEEP - 8.0                             # 접시 뒤를 받치는 판

# ═════════════════ 피니언(크라운 축에서 잰 x) ═════════════════
JR = 4.59                                          # 피니언 축 반지름
X_B0, X_TE = RC - ECC - 3.2, RC + ECC + 1.7        # 이의 시작과 끝(그 뒤는 45도 비탈)
X_J0 = X_B0 - 4.2                                  # 안쪽 축 끝
X_T0 = R_CLEAR + 2.4
X_T1 = X_T0 + 17.0                                 # 피니언의 바깥 축이 받침판에 놓이는 곳
X_U0 = X_T0 + 6.2                                  # 다리의 위 반 받침 시작(그 안쪽 빈 곳으로 피니언을 밀었다가 끼움)
X_F0, FLAG_T = X_T1 + 0.4, 3.6                     # 깃발 원판
R_FLAG = M_FLAG * SC
R_COL, Z_COL = X_B0 - 1.8, D1 + 2.7                # 접시 가운데의 두꺼운 곳(테를 밀거나 당겨도 접시가 안 휘게)

# ═════════════════ 다리(덮개) ═════════════════
W_IN, W_OUT = 10.6, 13.2                           # 옆벽 안쪽·바깥쪽 반폭
Z_WB, Z_RB = D1 + 4.9, Z_COL + 0.6                 # 이 위를 지나는 옆벽의 밑, 크라운 통을 두른 고리의 밑
R_RI, R_RO = R_SL + 0.6, 18.0                      # 고리
Z_CV = 31.75                                       # 다리 앞면
SLIT, SLIT_Y, SLIT_X = 5.0, (-7.1, 0.0, 7.1), (X_B0 + 8.2, X_T0 + 2.8)      # 들여다보는 홈(손가락이 못 들어가는 폭)
W_TEN = W_IN - 0.15                                # 장부 반폭
X_PIN, Z_PIN = (X_T0 + 2.4, X_T0 + 13.2), Z_PL + 7.0      # 가로 꼬치
W_CH, Z_CH = (W_OUT + 0.15, 18.2), Z_PIN + 5.9     # 다리 옆벽을 바깥에서 감싸는 받침판의 볼(안쪽·바깥쪽 반폭, 높이)

# ═════════════════ 손잡이 ═════════════════
R_H, HAN_R, R_PLT = 46.0, 6.0, 53.5                # 손잡이 자리와 굵기, 손잡이 원판
Z_P0, Z_P1, Z_HB = Z_CV + 0.6, Z_CV + 5.1, 44.9    # 손잡이 원판, 통 끝
KA = 180.0                                         # 손잡이는 접시 가운데의 반대쪽
FLAT = 13.6                                        # 통 끝의 두 평평한 면
COT_X, COT_Z = 11.75, Z_P1 + 3.4                    # 멈춤 꼬치: 손잡이 통과 크라운 통을 지나 기둥의 둘레 홈에 걸침
GRV_R, GRV_H = 8.9, K.SKEWER_D / 2 + 0.15                            # 기둥 둘레 홈의 바닥 반지름과 꼬치 가운데 아래로 파인 깊이
GRV_P = 0.2                                        # 홈의 45도 지붕과 꼬치 사이가 앞뒤로 노는 양
GRV_U = K.SKEWER_D / math.sqrt(2) - (COT_X - GRV_R) + GRV_P      # 꼬치 가운데에서 45도 지붕이 시작하는 높이
R_HUB = 17.8                                       # 손잡이 원판의 통
HTOP = 60.0
TIP = 60.0
SK_BACK = -8.0
SK_PEG, SK_CEN, SK_PIN, SK_COT = 15, 50, 40, 25
PAD_R = 9.0
HW = 34.0                                          # 받침판 오른쪽의 반폭
H_ANCH = ("A4", "A14", "C3", "C15", "R3", "R15", "R9", "U3", "U15")      # 접시 테를 앞으로 50 N 당겨도 안 뽑히게 멀리 벌림

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
RHO = 1.24e-3
WALL = 1.6                                         # 벽 네 겹
Z_HAND = HTOP - FING_L / 2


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


def tidy(m):
    """STL 로 적을 때 점이 겹쳐 틈이 생기는 아주 작은 변을 없앰(부피 차이는 검사가 봄)"""
    for e in (0.0, 0.0005, 0.001, 0.002, 0.004):
        q = m.simplify(e) if e else m
        if _watertight(q):
            return q
    return m


def polar(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def _big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def rot(g, a):
    return affinity.rotate(g, float(a), origin=(0, 0))


def along_x(m):
    """z 쪽으로 뽑은 것을 x 쪽으로 눕힘: 평면 (가로, 세로) 가 (y, z) 로, 높이가 x 로"""
    return m.transform(np.array([[0.0, 0.0, 1.0, 0.0], [1.0, 0.0, 0.0, 0.0], [0.0, 1.0, 0.0, 0.0]]))


def tear(r, up=1, n=24):
    """가로 구멍의 단면: 지붕이 45도인 물방울(up = 지붕이 향하는 쪽)"""
    q = r / math.sqrt(2) + 0.02
    return circ(r, n=n).union(Polygon([(-q, up * q), (0.0, up * r * 1.43), (q, up * q), (0.0, 0.0)]))


def hole_y(x, z, half, r=None, up=1, y=0.0):
    """y 쪽으로 뚫린 가로 구멍"""
    m = K.prism(tear(r or K.FIT_D / 2, up), -half, half).rotate((90.0, 0.0, 0.0))
    return m.translate((x, y, z))


# ═════════════════ 이의 자리와 모양 ═════════════════
@lru_cache(None)
def ring():
    """크라운 이의 자리(크라운 축에서 본 거리 mm, 각 라디안)와 물린 자리에서 잰 간격: 피니언 축을 가로지르는 쪽으로 잰 간격이 어디서나 같게 나눔"""
    b = np.linspace(0, TAU, 40001)
    x, y = ECC + RC * np.cos(b), RC * np.sin(b)
    r, a = np.hypot(x, y), np.unwrap(np.arctan2(y, x))
    s = np.concatenate([[0.0], np.cumsum((r[1:] + r[:-1]) / 2 * np.diff(a))])
    q = np.interp(np.arange(NC) * s[-1] / NC, s, b)
    x, y = ECC + RC * np.cos(q), RC * np.sin(q)
    return np.hypot(x, y), np.arctan2(y, x), float(s[-1] / NC)


PITCH = ring()[2]
MOD, R_PIT = PITCH / math.pi, PITCH * NP / TAU      # 모듈, 피니언 피치 반지름
R_TIP = R_PIT + HD * MOD                           # 피니언 이끝
H_AX = R_TIP + CLR_T                               # 접시 앞면에서 피니언 축까지
Z_AX = D1 + H_AX
H_T = H_AX - R_PIT + HA * MOD                      # 크라운 이 높이
W_ROOT = math.pi * MOD / 4 + DT / 2 + (H_AX - R_PIT) * math.tan(PA * DEG)      # 이뿌리 반폭
W_TOP = math.pi * MOD / 4 + DT / 2 - HA * MOD * math.tan(PA * DEG)


@lru_cache(None)
def tooth_prof():
    """크라운 이의 옆모습(가로 = 피니언 축을 가로지르는 쪽, 세로 = 접시 앞면에서 높이)"""
    t = math.tan(PA * DEG)
    g = Polygon([(-W_ROOT - 5 * t, -5), (W_ROOT + 5 * t, -5), (W_TOP, H_T), (-W_TOP, H_T)])
    return g.buffer(-RR).buffer(RR, 16).intersection(box(-20, -1, 20, 20)).simplify(0.004)


def rho(th):
    """물린 곳의 반지름(크라운 각 th 도)"""
    a = np.asarray(th, float) * DEG
    return ECC * np.cos(a) + np.sqrt(RC ** 2 - (ECC * np.sin(a)) ** 2)


R_LO, R_HI = float(rho(180.0)), float(rho(0.0))    # 물린 곳이 가장 가까울 때와 멀 때
MARK = box(R_COL + 5, -1.2, R_HI - LH - 1.5, 1.2)   # 접시에 파는 표시 홈: 가장 먼 이를 가리킴


@lru_cache(None)
def pinion_plan():
    """피니언의 단면(축이 원점, 아래가 접시 쪽): 크라운 이의 옆모습이 물려 지나가는 자리를 SIDE 만큼 띄워 깎음"""
    t, cut = tooth_prof(), []
    t = t.union(affinity.translate(t, 0.0, DEEP)).buffer(SIDE, 8)
    for u in np.arange(-1.7 * PITCH, 1.7 * PITCH, PITCH / 90):
        cut.append(affinity.rotate(affinity.translate(t, u, -H_AX), -u / R_PIT, origin=(0, 0), use_radians=True))
    c = unary_union(cut)
    g = circ(R_TIP, n=180).difference(unary_union([rot(c, 360.0 / NP * i) for i in range(NP)]))
    return _big(g).buffer(-RTP).buffer(RTP, 8).simplify(0.003)


@lru_cache(None)
def dev_model():
    """모델의 빠르기 곡선(이를 접시 가운데에서 같은 각으로 심고 이 수로 셈)과 다른 정도: (빠르기 차이의 최댓값 퍼센트, 피니언 각 차이의 최댓값 도)"""
    t = np.linspace(0.0, TAU, 7201)
    r_ = rho(t / DEG)
    p0 = NC / NP * (t - np.arctan2(-ECC * np.sin(t), r_ - ECC * np.cos(t)))
    k = r_ / R_PIT
    p1 = np.concatenate([[0.0], np.cumsum((k[1:] + k[:-1]) / 2 * np.diff(t))])
    return float(np.abs(k / np.gradient(p0, t) - 1)[1:-1].max() * 100), float(np.abs(p1 - p0 + p0[0]).max() / DEG)


def nominal(th):
    """이의 한가운데끼리 맞물린 피니언 각(도)"""
    rs, ps, p = ring()
    a = (ps + th * DEG + math.pi) % TAU - math.pi
    s = np.where(np.abs(a) < 1, rs * np.sin(a), 99.0)
    k = int(np.argmin(np.abs(s)))
    return -(k - s[k] / p) * 360.0 / NP


# ═════════════════ 부품(크라운 축이 원점, 조립 높이) ═════════════════
def lens(w):
    """크라운 이의 가로 단면(반폭 w): 긴 쪽이 x"""
    r = RF - (W_ROOT - w)
    d = r - w
    return Point(0.0, -d).buffer(r, 90).intersection(Point(0.0, d).buffer(r, 90)).intersection(box(-LH, -w, LH, w)).buffer(-0.5).buffer(0.5, 8)


@lru_cache(None)
def tooth_solid():
    """크라운 이 하나(접시 앞면이 z = 0, 긴 쪽이 x): 높이마다의 렌즈꼴을 이은 볼록한 덩이"""
    c = shapely.get_coordinates(tooth_prof().exterior)
    c = c[(c[:, 0] > 0) & (c[:, 1] > -0.5)]
    lv = sorted({(round(float(h), 4), round(float(w), 4)) for w, h in c})
    pts = [(x, y, max(h, -0.5)) for h, w in [(-0.5, float(np.interp(0.0, [lv[0][0], H_T], [W_ROOT, W_ROOT])))] + [(0.0, W_ROOT)] + lv for x, y in lens(w).simplify(0.004).exterior.coords]
    return mf.Manifold.hull_points(np.array(pts, float))


def crank_flats(e=0.0):
    """통 끝의 단면: 둥근 통에서 두 옆(y 쪽)을 평평하게"""
    return circ(R_SL + e, n=24).intersection(box(-30.0, -FLAT - e, 30.0, FLAT + e))


@lru_cache(None)
def crown_local():
    """크라운: 접시, 이, 가운데 통 한 몸"""
    rs, ps, _ = ring()
    disc = circ(R_DISC, (ECC, 0.0), 180)
    m = K.prism(disc, D0, D1) + K.prism(circ(R_SWEEP, n=180), D0, Z_FL) + mf.Manifold.revolve(mf.CrossSection([[(0.0, D0 + 0.5), (R_COL, D0 + 0.5), (R_COL, Z_COL), (R_SL, Z_COL), (R_SL, Z_SL), (0.0, Z_SL)]]), 96)
    for y in (FLAT, -FLAT - 5.0):                                                         # 통 끝의 두 평평한 면
        m = m - K.prism(box(-20.0, y, 20.0, y + 5.0), Z_P0, Z_SL + 1)
    t = tooth_solid()
    for r, a in zip(rs, ps):
        m = m + t.translate((float(r), 0.0, D1)).rotate((0.0, 0.0, float(a) / DEG))
    m = m - K.prism(MARK, D1 - 0.6, D1 + 1.0)                      # 표시 홈: 가장 먼 이를 가리킴
    q = K.FIT_D / 2                                                                       # 멈춤 꼬치가 지나는 자리: 통 끝까지 터진 홈(바닥이 꼬치에 걸림)
    m = m - K.prism(box(COT_X - q, -20.0, 20.0, 20.0), COT_Z - q, Z_SL + 1).rotate((0.0, 0.0, KA + 180.0))
    c = R_CN + CSL + 0.25                                                                 # 뒤쪽 끝은 기둥 뿌리의 비탈을 비켜 넓어짐(45도)
    return m - _cyl(RP_, D0 - 1, Z_SL + 1, n=128) - _cone(c + 1.0, RP_ - 0.01, D0 - 1.0, D0 + c - RP_ + 0.01, n=128)


@lru_cache(None)
def pinion_local():
    """피니언(축이 x 쪽, 축 높이가 z = 0): 이, 두 축, 깃발 원판 한 몸"""
    x1 = X_TE + R_TIP - JR
    env = [(0.0, X_B0 - 1.0), (R_TIP + 1.0, X_B0 - 1.0), (R_TIP + 1.0, X_TE - 1.0), (JR, x1), (0.0, x1)]
    e = mf.Manifold.revolve(mf.CrossSection([env]), 96)
    m = (K.prism(pinion_plan(), X_B0, x1 - 0.05) ^ e) + _cone(JR - 0.5, JR, X_J0, X_J0 + 0.5, n=96) + _cyl(JR, X_J0 + 0.49, X_B0 + 0.5, n=96) + _cyl(JR, x1 - 0.3, X_F0 + 0.01, n=96)
    f = circ(R_FLAG, n=96).difference(box(-1.5, R_FLAG - 3.5, 1.5, 30.0))                # 깃발 원판: 홈 하나가 도는 것을 보여 줌
    return along_x(m + K.prism(f, X_F0, X_F0 + FLAG_T))


def bridge_plan():
    """다리를 앞에서 본 바깥 모양"""
    return circ(R_RO, n=96).union(box(0.0, -W_OUT, X_T1, W_OUT)).buffer(-1.0).buffer(1.0)


@lru_cache(None)
def bridge_local():
    """다리: 피니언을 덮는 상자. 왼쪽 끝 고리가 크라운 통을 두르고(접시가 앞으로 못 빠짐), 피니언의 안쪽 축을 고리째 받치고 바깥 축을 위에서 덮음"""
    m = K.prism(bridge_plan(), 0.0, Z_CV)
    m = m - (K.prism(circ(R_CLEAR + 0.4, n=180), -1.0, Z_RB))                            # 접시와 이가 지나가는 자리
    m = m - K.prism(circ(R_CLEAR + 0.4, n=180).difference(circ(R_COL + 0.8, n=96)), -1.0, Z_WB)
    m = m - K.prism(box(-50, -50, 150, 50), -1.0, Z_PL + 0.05)
    m = m - K.prism(box(X_B0 - 0.6, -W_IN, X_U0, W_IN), -1.0, Z_AX + R_TIP + 0.30)      # 피니언 방
    m = m - K.prism(box(X_U0 - 0.01, -W_IN, X_T1 + 1, W_IN), -1.0, Z_AX)                 # 장부가 들어오는 곳
    m = m - along_x(K.prism(tear(JR + CSL, -1), X_J0 - 0.6, X_B0)).translate((0.0, 0.0, Z_AX))
    m = m - along_x(K.prism(circ(JR + CSL, n=48), X_U0 - 1, X_T1 + 1)).translate((0.0, 0.0, Z_AX))
    for y in SLIT_Y:
        m = m - K.prism(box(SLIT_X[0], y - SLIT / 2, SLIT_X[1], y + SLIT / 2).buffer(-1.0).buffer(1.0), Z_CV - 5.0, Z_CV + 1)
    for x in X_PIN:
        m = m - hole_y(x, Z_PIN, 40.0, up=-1)
    return m - _cyl(R_RI, -1.0, Z_CV + 1, n=96)


def tenon_plan():
    """피니언 바깥 축을 받치는 장부: 안쪽 끝은 접시가 쓸고 가는 둥근 자리에 바짝(손가락이 들어갈 틈이 없게)"""
    return box(R_CLEAR - 13, -W_TEN, X_T1, W_TEN).difference(circ(R_CLEAR, n=180))


def cheek_plan():
    """다리 옆벽을 바깥에서 감싸는 두 볼"""
    return unary_union([box(R_CLEAR - 13, min(s * W_CH[0], s * W_CH[1]), X_T1, max(s * W_CH[0], s * W_CH[1])) for s in (1, -1)]).difference(circ(R_CLEAR + 0.05, n=180))


def pegs_rel():
    return [tuple(np.array(K.hole(n)) - S) for n in H_ANCH]


def base_thick():
    """받침판의 두꺼운 곳: 접시가 쓸고 가는 동그라미의 바깥 모두. 다리의 옆벽이 들어가는 두 줄은 얇게"""
    g = base_plan().difference(circ(R_CLEAR, n=180))
    for s in (1, -1):
        g = g.difference(box(R_CLEAR - 13, min(s * W_TEN, s * W_CH[0]), X_T1 + 0.2, max(s * W_TEN, s * W_CH[0])))
    return g


@lru_cache(None)
def base_plan():
    """받침판을 앞에서 본 모양: 꼬치 자리와 접시 둘레를 모두 감싼 볼록한 판"""
    return unary_union([circ(R_CLEAR + 4.0, n=128)] + [circ(PAD_R, q) for q in pegs_rel()]).convex_hull.simplify(0.005)


@lru_cache(None)
def base_local():
    """받침판: 얇은 판, 크라운 기둥, 피니언 바깥 축을 받치는 장부"""
    m = K.prism(base_plan(), 0.0, Z_PL) + K.prism(base_thick(), Z_PL - 0.01, Z_TH)
    m = m + _cyl(R_PAD, Z_PL - 0.01, Z_PAD, n=96) + _cone(R_CN, R_PO, Z_PAD - 0.01, Z_PAD - 0.01 + R_CN - R_PO, n=96) + _cyl(R_PO, Z_PL - 0.01, Z_PO - 0.6, n=96) + _cone(R_PO, R_PO - 0.6, Z_PO - 0.61, Z_PO, n=96)
    m = m + K.prism(tenon_plan(), Z_PL - 0.01, Z_AX - 0.05) + K.prism(cheek_plan(), Z_PL - 0.01, Z_CH)
    m = m - along_x(mf.Manifold.revolve(mf.CrossSection([[(0.0, X_TE - 9), (R_TIP + 0.7, X_TE - 9), (R_TIP + 0.7, X_TE + 0.3), (JR + CSL, X_TE + R_TIP - JR + 0.85), (JR + CSL, X_T1 + 1), (0.0, X_T1 + 1)]]), 128)).translate((0.0, 0.0, Z_AX))
    z0, z1 = COT_Z - GRV_H, COT_Z + GRV_U                                                # 멈춤 꼬치가 걸리는 둘레 홈(지붕은 45도)
    m = m - mf.Manifold.revolve(mf.CrossSection([[(GRV_R, z0), (R_PO + 1, z0), (R_PO + 1, z1 + R_PO + 1 - GRV_R), (GRV_R, z1)]]), 96)
    for x in X_PIN:
        m = m - hole_y(x, Z_PIN, W_CH[1] + 0.5)
    m = m - K.prism(box(X_PIN[0] - 2.9, -HW - 5, X_PIN[1] + 2.9, HW + 5).difference(box(0.0, -W_CH[1] - 0.01, 200.0, W_CH[1] + 0.01)), Z_PIN - K.FIT_D / 2 - 0.1, 40.0)      # 가로 꼬치를 옆에서 밀어 넣는 길
    for q in [(0.0, 0.0)] + [tuple(np.array(K.hole(n)) - S) for n in H_ANCH]:
        m = m - _cyl(K.FIT_D / 2, -1.0, 60.0, *q, 32)
    return tidy(m)


def crank_plan():
    return circ(R_PLT, n=128), unary_union([circ(R_HUB, n=96), circ(HAN_R + 0.4, (R_H, 0.0))]).convex_hull


N_SLOT, SLOT_R = 9, (23.5, 48.5)                   # 손잡이 원판의 살 사이 홈(폭 SLIT): 뒤의 이와 피니언이 보이게. 손가락은 못 들어감


@lru_cache(None)
def crank_slots():
    """손잡이 원판의 홈들(가운데 통과 손잡이 둘레는 비움)"""
    q = [rot(LineString([(SLOT_R[0] + SLIT / 2, 0.0), (SLOT_R[1] - SLIT / 2, 0.0)]).buffer(SLIT / 2, 12), 360.0 / N_SLOT * (i + 0.5)) for i in range(N_SLOT)]
    hub = crank_plan()[1].buffer(3.0)
    return unary_union([g for g in q if not g.intersects(hub)])


@lru_cache(None)
def crank_local():
    """손잡이 원판(손잡이가 +x 쪽): 원판, 가운데 통, 손잡이 한 몸"""
    p, hub = crank_plan()
    m = K.prism(p.difference(crank_slots()), Z_P0, Z_P1) + K.prism(hub, Z_P1 - 0.01, Z_HB)
    m = m + _cyl(HAN_R, Z_P1 - 0.01, HTOP - 0.8, R_H, 0.0, 96) + _cone(HAN_R, HAN_R - 0.8, HTOP - 0.81, HTOP, R_H, 0.0, 96)
    return tidy(m - K.prism(crank_flats(0.1), Z_P0 - 1, Z_HB + 1) - hole_y(-COT_X, COT_Z, 40.0))


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_S,) + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


# ═════════════════ 조립(자세마다) ═════════════════
PEGS = {h: f"받침판 꼬치 {h}" for h in H_ANCH}
PINS = tuple(f"가로 꼬치 {i + 1}" for i in range(len(X_PIN)))


def to_s(m):
    return m.translate((S[0], S[1], 0.0))


@lru_cache(None)
def statics():
    d = {"받침판": to_s(base_local()), "가운데 꼬치": _sk(*S, SK_BACK, SK_BACK + SK_CEN)}
    for h, n in PEGS.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_PEG)
    d["뒤판"] = board_solid()
    d["바닥판"] = mf.Manifold.cube((240.0, K.BASE_TOP, 96.0)).translate((-120.0, 0.0, -33.0)) - d["뒤판"]
    d["다리"] = to_s(bridge_local())
    for x, n in zip(X_PIN, PINS):
        d[n] = to_s(_sk(0.0, 0.0, -SK_PIN / 2, SK_PIN / 2).rotate((90.0, 0.0, 0.0)).translate((x, 0.0, Z_PIN)))
    return d


def cotter_local():
    return _sk(0.0, 0.0, -SK_COT / 2, SK_COT / 2).rotate((90.0, 0.0, 0.0)).translate((-COT_X, 0.0, COT_Z))


def pinion_at(ph):
    return to_s(pinion_local().rotate((float(ph), 0.0, 0.0)).translate((0.0, 0.0, Z_AX)))


def movers(th, ph=None):
    """크라운 각 th(도), 피니언 각 ph(도, 없으면 이의 한가운데끼리)"""
    ph = nominal(th) if ph is None else ph
    return {"크라운": _place(crown_local(), th, *S), "손잡이 원판": _place(crank_local(), th + KA, *S), "멈춤 꼬치": _place(cotter_local(), th + KA, *S), "피니언": pinion_at(ph)}


def all_solids(th, ph=None):
    return {**movers(th, ph), **statics()}


# ═════════════════ 맞물림(피니언 축에 수직인 평면에서 정확히) ═════════════════
FAT = ((0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, -0.3), (0.0, 0.3), (0.2, -0.2), (-0.2, 0.2), (-0.3, 0.3))      # (두 윤곽이 한쪽으로 통통한 양, 축 사이가 멀어진 양)
N_TH = 180                                         # 한 바퀴를 나눈 수(이 하나가 지나는 동안 5~6 자세)


def teeth_side(th, g=0.0, dh=0.0):
    """피니언 축을 따라 본 크라운 이들: [(윤곽, 이 번호, 가로 자리, 이가 돌아간 각)]"""
    rs, ps, _ = ring()
    a, c0, out = (ps + th * DEG + math.pi) % TAU - math.pi, shapely.get_coordinates(tooth_prof()), []
    for j in np.where(np.abs(a) < 0.8)[0]:
        s = float(rs[j] * math.sin(a[j]))
        if abs(s) < R_TIP + 4.0:
            c = c0.copy()
            c[:, 0] += np.sign(c[:, 0]) * (RF - W_ROOT) * (1 - math.cos(a[j]))      # 렌즈꼴이 돌아간 만큼 비친 폭이 넓어짐
            q = Polygon(c)
            out.append((affinity.translate(q.buffer(g) if g else q, s, -H_AX - dh), int(j), s, float(a[j])))
    return out


@lru_cache(None)
def mesh_run(g=0.0, dh=0.0, n=N_TH):
    """크라운 한 바퀴: 자세마다 (크라운 각, 가운데 피니언 각, 뒤로 놀 수 있는 각, 앞으로 놀 수 있는 각, [앞으로 밀 때 닿는 점과 법선], [거꾸로 밀 때]) 또는 None(낀 자세). 피니언에 겹치지 않는 각의 구간을 이분법으로 찾음"""
    P = pinion_plan().buffer(g) if g else pinion_plan()
    shapely.prepare(P)
    out = []
    for th in np.arange(n) * 360.0 / n:
        T, nom = teeth_side(th, g, dh), nominal(th)
        free = lambda o: not any(P.intersects(rot(q[0], -(nom + o))) for q in T)   # noqa: E731
        for of in (np.arange(-14, 14.01, 0.5), np.arange(-3, 3.01, 0.05)):
            f = np.array([free(o) for o in of])
            if f.any():
                break
        else:
            out.append(None)
            continue
        k = np.flatnonzero(f)
        a = b = int(k[np.argmin(np.abs(of[k]))])
        while a > 0 and f[a - 1]:
            a -= 1
        while b < len(f) - 1 and f[b + 1]:
            b += 1
        st, ends = of[1] - of[0], []
        for x, y in ((of[a], of[a] - st), (of[b], of[b] + st)):
            for _ in range(12):
                m = (x + y) / 2
                x, y = (m, y) if free(m) else (x, m)
            ends.append(float(x))
        lo, hi = ends
        touch = []
        for o in (lo + min(0.15, (hi - lo) / 2), hi - min(0.15, (hi - lo) / 2)):
            G = rot(P, nom + o)
            d, q = min(((G.distance(q[0]), q) for q in T), key=lambda v: v[0])
            u, v = shapely.get_coordinates(shapely.shortest_line(G, q[0]))
            nn = (u - v) / max(np.linalg.norm(u - v), 1e-9)
            touch.append((float(u[0]), float(u[1]), float(nn[0]), float(nn[1]), q[3], q[1]))
        out.append((float(th), nom, lo, hi, touch[0], touch[1]))
    return out


# ═════════════════ 힘 ═════════════════
@lru_cache(None)
def inertia():
    """(크라운 무리, 피니언)의 축 둘레 관성(kg mm2)"""
    def of(m, ax):
        me = K.to_mesh(m)
        me.density = RHO * 1e-3
        J, c, w = me.moment_inertia, me.center_mass, me.mass
        c = np.array([v for i, v in enumerate(c) if i != ax])
        return float(J[ax, ax] + w * (c @ c))
    return of(crown_local(), 2) + of(crank_local().rotate((0.0, 0.0, KA)), 2), of(pinion_local(), 0)


BRG = Z_SL - D0                                    # 크라운 구멍의 길이
ZC_H = lambda z: abs(z - Z_PO) + abs(z - D0)       # noqa: E731  높이 z 의 옆 힘이 기둥 두 끝에 만드는 힘의 합(BRG 로 나눔)


def mesh_force(row, way, mu, Tp):
    """한 자세에서 피니언에 저항 Tp(N mm)가 걸릴 때 (이에 걸리는 힘 N, 크라운에 필요한 돌림힘 N mm). 못 돌면 None. way 0 = 앞(크라운 시계 반대), 1 = 거꾸로"""
    y, z, ny, nz, _, _ = row[4 + way]
    sg = 1.0 if way == 0 else -1.0
    dphi = sg * float(rho(row[0])) / R_PIT          # 크라운이 1 만큼 돌 때 피니언이 도는 양(부호: 크라운 앞으로면 피니언 앞으로)
    x = float(rho(row[0]))
    vc = np.array([-y, x, 0.0]) * sg                # 크라운 이의 빠르기
    vp = np.array([0.0, -(z) * dphi, y * dphi])     # 피니언의 빠르기(축 둘레)
    v = vc - vp
    n = np.array([0.0, ny, nz])
    v = v - (v @ n) * n
    w = v / max(np.linalg.norm(v), 1e-9)
    f = n + mu * w                                  # 피니언이 받는 힘(이 힘 1 마다)
    tq = (y * f[2] - z * f[1]) * sg                 # 피니언 돌림힘
    arm = tq - mu * JR * float(np.linalg.norm(f))   # 피니언 축의 마찰
    if arm <= 0.05:
        return None
    N = Tp / arm
    F = -N * f                                      # 크라운이 받는 힘, 자리 (x, y, Z_AX + z)
    need = -(x * F[1] - y * F[0]) * sg
    zc = Z_AX + z
    side = math.hypot(F[0], F[1]) * ZC_H(zc) / BRG + 2 * abs(F[2]) * math.hypot(x, y) / BRG
    return N, need + mu * (side * R_PO + abs(F[2]) * R_PAD)


def hand_den(mu, tilt=0.0, z=Z_HAND, r=R_H):
    """손 힘 1 N 이 크라운에 주는 돌림힘(기둥 마찰을 뺀 것). tilt = 손을 앞뒤로 비스듬히 미는 각"""
    c, s = math.cos(tilt * DEG), math.sin(tilt * DEG)
    side = c * ZC_H(z) / BRG + 2 * s * r / BRG
    return r * c - mu * (side * R_PO + s * R_PAD)


HANDS = [(t, z) for t in (0.0, 15.0) for z in (Z_HAND, HTOP)]


def hand_need(mu, load=0.0, rps=0.0, g=0.0, dh=0.0, hands=HANDS):
    """손잡이에 드는 힘(N)의 최댓값(앞으로, 거꾸로). load = 깃발 테에 거는 힘(N), rps = 1초에 도는 바퀴 수(가장 빠를 때의 빨라지는 힘까지)"""
    Ic, Ip = inertia()
    w, out = TAU * rps, []
    th = np.arange(720) * 0.5
    k = rho(th) / R_PIT
    acc = float(np.abs(np.gradient(k, th * DEG)).max()) * w * w
    Tp = load * R_FLAG + Ip * acc * 1e-3 + mu * 9.8 * 0.02 * JR
    grav = 0.05 * 9.8 * 25.0                        # 치우친 접시와 손잡이의 무게
    for way in (0, 1):
        q = [None if r is None else mesh_force(r, way, mu, Tp) for r in mesh_run(g, dh)]
        den = min(hand_den(mu, t, z) for t, z in hands)
        out.append(None if den <= 0 or any(v is None for v in q) else (max(v[1] for v in q) + grav + mu * 0.6 * R_PO) / den)
    return out


@lru_cache(None)
def lock_mu():
    """이보다 미끄럽지 않으면 스스로 잠기는 마찰: [((통통, 축 사이), 앞으로, 거꾸로)], 손잡이(옆으로·15도 비스듬히)"""
    rows = []
    for g, dh in FAT:
        o = []
        for way in (0, 1):
            b = 9.0
            for r in mesh_run(g, dh):
                if r is None:
                    b = 0.0
                    break
                for mu in np.arange(0.3, b, 0.01):
                    if mesh_force(r, way, float(mu), 1.0) is None or mesh_force(r, way, float(mu), 1.0)[1] <= 0:
                        b = float(mu)
                        break
            o.append(b)
        rows.append(((g, dh), *o))
    h = min(next(float(m) for m in np.arange(0.2, 9, 0.01) if hand_den(float(m), t, z) <= 0) for t, z in HANDS)
    return rows, h


# ═════════════════ 부러지지 않나(벽 네 겹만 살로 셈) ═════════════════
E_PLA = 2500.0
MUS = (0.0, 0.2, 0.3, 0.5)


def ring_w(ro, ri=0.0):
    """둥근 통의 굽힘 단면 계수: 바깥 벽 네 겹과 구멍 둘레 벽 네 겹만"""
    a = max(ro - WALL, ri)
    b = min(ri + WALL, a) if ri else 0.0
    q = lambda x: x ** 4   # noqa: E731
    return math.pi / 4 * (q(ro) - q(a) + (q(b) - q(ri) if ri else 0.0)) / ro


def sect_w(g):
    """윤곽 g 의 가로축(x) 둘레 굽힘 단면 계수: 벽 네 겹(윤곽에서 안쪽 1.6 mm)만"""
    core = g.buffer(-WALL)
    y0, y1 = g.bounds[1], g.bounds[3]
    I, h = 0.0, (y1 - y0) / 400
    for i in range(400):
        y = y0 + (i + 0.5) * h
        ln = LineString([(-200.0, y), (200.0, y)])
        I += (ln.intersection(g).length - (ln.intersection(core).length if not core.is_empty else 0.0)) * h * (y - (y0 + y1) / 2) ** 2
    return I / ((y1 - y0) / 2)


@lru_cache(None)
def mesh_top(both=False):
    """이에 걸리는 힘(N): (1) 깃발 테를 50 까지 붙잡고 손잡이를 10 으로, (2) 깃발을 10 까지 붙잡고 손잡이를 50 으로, (3) 접시 테를 50 으로 돌리고 깃발은 10, (4) 접시 테를 10 으로 돌리고 깃발은 50, (5) 깃발을 50 으로 비틀고 접시 테는 10 으로 버팀(5 는 4 를 넘지 않음). both 면 두 손 모두 50(참고). 마찰 네 가지, 모든 자세, 두 방향"""
    out = []
    for mu in MUS:
        for r in mesh_run():
            for way in (0, 1):
                N, need = mesh_force(r, way, mu, 1000.0)
                cs = [(HOLD * R_FLAG, HAND * R_H), (HAND * R_FLAG, HOLD * R_H), (HAND * R_FLAG, HOLD * R_SWEEP), (HOLD * R_FLAG, HAND * R_SWEEP)] + ([(HOLD * R_FLAG, HOLD * R_SWEEP)] if both else [])
                out.append((max(min(a, c / need * 1000.0) for a, c in cs) / 1000.0 * N, r, way, mu))
    return out


@lru_cache(None)
def tooth_stress(both=False):
    """이 하나가 혼자 다 받을 때의 (피니언 이, 크라운 이) 굽힘. 닿는 점의 힘은 이의 긴 쪽으로 2 mm 에 걸리고 45도로 퍼진다고 봄"""
    P = pinion_plan()
    rs = np.arange(R_PIT - 2.0 * MOD, R_TIP - 0.3, 0.2)
    wd = [circ(float(r), n=360).exterior.intersection(P).length / NP for r in rs]
    hs = np.arange(0.0, H_T - 0.2, 0.2)
    c = shapely.get_coordinates(tooth_prof().exterior)
    c = c[c[:, 0] > 0]
    c = c[np.argsort(c[:, 1])]
    lw = [max(0.3, float(np.interp(h, c[:, 1], c[:, 0]))) for h in hs]
    LW = [sect_w(lens(w)) for w in lw]
    LA = [lens(w).area for w in lw]
    a = b = 0.0
    for N, r, way, mu in mesh_top(both):
        y, z, ny, nz, _, _ = r[4 + way]
        rc = math.hypot(y, z)
        ft = N * (abs(y * nz - z * ny) / rc + mu)
        fr = N * abs(y * ny + z * nz) / rc
        for q, w in zip(rs, wd):
            if q < rc - 0.4:
                e = 2.0 + 2 * (rc - q)
                a = max(a, ft * (rc - q) * 6 / (e * w * w) + fr / (e * w))
        hc = z + H_AX
        for h, W, A in zip(hs, LW, LA):
            if h < hc - 0.3:
                b = max(b, N * (abs(ny) + mu * abs(nz)) * (hc - h) / W + N * abs(nz) / A)
    return a, b, min(wd[2:]), 2 * W_TOP


def _two(g, a):
    """두 조각으로 나뉜 통 단면을 a 도 돌린 것"""
    return rot(g, a)


def plate_moment(a, b, nu=0.35):
    """둘레 a 가 붙잡힌 둥근 판의 가운데 단단한 기둥(반지름 b)에 굽힘 모멘트 1 이 걸릴 때 판의 가장 큰 굽힘 모멘트(길이 1 마다). n215 의 닫힌 식 그대로"""
    L = math.log
    M = [[a, a ** 3, 1 / a], [1, 3 * a * a, -1 / a ** 2], [0, 2 * b * b, -2 / b ** 2]]
    A_, B_, C_ = np.linalg.solve(M, [-a * L(a), -(L(a) + 1), -1.0])

    def mr(r):
        f, d1, d2 = A_ * r + B_ * r ** 3 + C_ / r + r * L(r), A_ + 3 * B_ * r * r - C_ / r ** 2 + L(r) + 1, 6 * B_ * r + 2 * C_ / r ** 3 + 1 / r
        return abs(d2 + nu * (d1 / r - f / r ** 2)) / (4 * math.pi)
    return max(mr(r) for r in np.linspace(b, a, 40))


def slab(t, sk=0.8):
    """두께 t 인 판의 폭 1 마다 단면 계수: 위아래 껍데기 0.8 mm 만"""
    return (t ** 3 - max(t - 2 * sk, 0.0) ** 3) / (6 * t)


FAR = R_SWEEP - 4.0                                # 접시 테를 손가락으로 누르거나 당기는 자리


@lru_cache(None)
def stress_rows(both=False):
    """[(곳, 응력, 한계)]"""
    top = max(v[0] for v in mesh_top(both))
    pt, ct, _, _ = tooth_stress(both)
    rows = [("피니언 이", pt, LIM_P), ("크라운 이", ct, LIM_X)]
    # 피니언 축: 두 받침(안쪽 축 가운데, 바깥 축 시작) 사이에서 이에 걸리는 힘, 깃발을 잡은 손이 옆으로 미는 힘과 비트는 힘
    x0, x1 = (X_J0 + X_B0) / 2, X_T0 + 1.0
    m = max(top * 1.1 * (x - x0) / (x1 - x0) * max(x1 - max(x, X_TE + R_TIP - JR), 0) for x in np.linspace(R_LO, R_HI, 20)) + HOLD * (X_F0 + FLAG_T / 2 - X_T1 + 1.0) * 0.5
    s, t = m / ring_w(JR), HOLD * R_FLAG / (2 * ring_w(JR))
    rows.append(("피니언 바깥 축", s / 2 + math.hypot(s / 2, t), LIM_X))
    s = HOLD * (X_F0 + FLAG_T / 2 - X_T1 + 1.0) / ring_w(JR)
    rows.append(("깃발 목(50 뉴턴으로 옆으로 밀며 비틂)", s / 2 + math.hypot(s / 2, t), LIM_X))
    # 기둥: 손잡이 끝을 50 N 으로 옆으로 밀 때 기둥 뿌리의 돌림힘은 어디에 닿든 힘 곱하기 높이. 살과 나무 꼬치가 굳기대로 나눔
    I_w = math.pi / 4 * (K.SKEWER_D / 2) ** 4 * 9000.0
    W = ring_w(R_PO, K.FIT_D / 2)
    share = W * R_PO * E_PLA / (W * R_PO * E_PLA + I_w)
    root = {"손잡이 끝을 50 뉴턴으로 옆으로": HOLD * (HTOP - Z_PL), "접시 테를 50 뉴턴으로 앞으로": HOLD * FAR, "손잡이 원판 테를 50 뉴턴으로 앞뒤로": HOLD * (R_PLT - 4.0)}
    for k, m in root.items():
        rows.append((f"기둥 뿌리({k})", m * share / W, LIM_X))
    near = min(math.hypot(*p) for p in pegs_rel())
    rows.append(("받침판(기둥 둘레, 위의 셋 가운데 가장 큰 것)", max(root.values()) * max(plate_moment(near, R_CN) / slab(Z_PAD), plate_moment(near, R_PAD) / slab(Z_PL)), LIM_P))
    side = HOLD * (HTOP - D0) / BRG
    rows.append(("기둥 홈", side * (Z_PO - COT_Z + GRV_H) / ring_w(GRV_R, K.FIT_D / 2), LIM_X))
    rows.append(("손잡이 뿌리(끝을 50 뉴턴으로)", HOLD * (HTOP - Z_P1) / ring_w(HAN_R) * (1.0 if HTOP - Z_HB < 0 else (HTOP - Z_HB) / (HTOP - Z_P1)), LIM_X))
    # 크라운 통: 손잡이에서 온 돌림힘, 멈춤 꼬치 구멍이 있는 단면
    g = crank_flats().difference(circ(RP_)).difference(box(-20, -20, -COT_X + K.FIT_D / 2, 20))
    rows.append(("크라운 통(멈춤 꼬치 자리)", HOLD * (HTOP - COT_Z) / min(sect_w(_big(g)), sect_w(rot(_big(g), 90))), LIM_X))
    rows.append(("크라운 통 밑동", HOLD * (HTOP - Z_COL) / ring_w(R_SL, RP_), LIM_X))
    # 접시 테를 앞뒤로 50 N: 가운데가 굳은 둥근 판의 가장자리에 한 점의 힘(힘이 45도로 퍼진 폭)
    edge = lambda f, far, r0, t: f * (far - r0) / (min(16.0 + 2 * (far - r0), math.pi * r0) * slab(t))   # noqa: E731
    rows.append(("접시(테를 50 뉴턴으로 앞으로 당김, 두꺼운 곳 둘레)", edge(HOLD, FAR, R_COL, D1 - D0), LIM_P))
    rows.append(("접시 둘레의 낮은 판(테를 50 뉴턴으로 앞으로 당김, 접시가 가장 가까운 쪽)", edge(HOLD, FAR, R_DISC - ECC, Z_FL - D0), LIM_P))
    rows.append(("접시(테를 50 뉴턴으로 뒤로 누름, 받침판 가장자리)", edge(HOLD, FAR, R_BACK, D1 - D0), LIM_P))
    rows.append(("접시 두꺼운 곳(테를 50 뉴턴으로 앞으로 당김, 통 둘레)", edge(HOLD, FAR, R_SL, Z_COL - D0), LIM_P))
    rows.append(("손잡이 원판(테를 50 뉴턴으로 앞뒤로, 통 둘레)", edge(HOLD, R_PLT - 4.0, R_HUB, Z_P1 - Z_P0), LIM_P))
    far, r0 = R_PLT - 4.0, SLOT_R[0]
    wd = min(16.0 + 2 * (far - r0), math.pi * r0) * (1 - N_SLOT * SLIT / (TAU * r0))
    rows.append(("손잡이 원판의 살(테를 50 뉴턴으로 앞뒤로, 홈이 시작하는 곳)", HOLD * (far - r0) / (wd * slab(Z_P1 - Z_P0)), LIM_P))
    g = crank_flats().difference(circ(RP_))
    rows.append(("크라운 통의 평평한 곳(손잡이 원판 테를 50 뉴턴으로 앞뒤로)", HOLD * (R_PLT - 4.0) / min(sect_w(_two(g, 0)), sect_w(_two(g, 90))), LIM_X))
    # 깃발 원판의 테를 50 N 으로 뒤나 옆으로 누르고 당김, 앞으로 당김
    rows.append(("깃발 목(깃발 테를 50 뉴턴으로 옆에서 누름)", HOLD * R_FLAG / ring_w(JR) + HOLD / (math.pi * JR ** 2), LIM_X))
    rows.append(("깃발 원판(테를 50 뉴턴으로 옆에서 누름)", HOLD * (R_FLAG - JR) / (min(16.0 + 2 * (R_FLAG - JR), math.pi * JR) * slab(FLAG_T)), LIM_P))
    f2 = HOLD * (X_F0 + FLAG_T - X_PIN[0]) / (X_PIN[1] - X_PIN[0]) / 2      # 깃발을 앞으로 당기면 바깥 가로 꼬치의 한쪽 끝이 받는 힘
    rows.append(("가로 꼬치(깃발을 50 뉴턴으로 앞으로 당김)", f2 * (W_OUT - W_IN + 0.6) / (math.pi * (K.SKEWER_D / 2) ** 3), LIM_SK))
    rows.append(("다리의 꼬치 구멍 아래 살(깃발을 50 뉴턴으로 앞으로 당김, 잘림)", f2 / (2 * (W_OUT - W_IN) * (Z_PIN - K.FIT_D / 2 - Z_PL)), LIM_P / 2))
    rows.append(("받침판(접시 테·손잡이 원판 테·깃발을 50 뉴턴으로 앞으로 당길 때, 꼬치들이 버티는 가장 약한 금)", base_bend(), LIM_P))
    # 손잡이 원판이 통의 두 평평한 면을 미는 힘
    half = math.sqrt(R_SL ** 2 - FLAT ** 2)
    fk = HOLD * R_H / (4 * half / 3)
    rows.append(("손잡이 통과 크라운 통의 평평한 면(눌림)", 2 * fk / (half * (Z_HB - Z_P0)), LIM_P))
    # 멈춤 꼬치: 손잡이를 앞으로 50 N 으로 당기면 기둥 홈의 턱에 걸림
    lip = 2 * math.sqrt(R_PO ** 2 - (COT_X - K.SKEWER_D / 2) ** 2)
    rows.append(("멈춤 꼬치(손잡이를 앞으로 50 뉴턴)", HOLD * 4.0 / (math.pi * (K.SKEWER_D / 2) ** 3 / 4) / 2, LIM_SK))
    rows.append(("기둥 홈의 턱(눌림)", HOLD / (lip * (R_PO - (COT_X - K.SKEWER_D / 2)) * 2 / 3), LIM_X))
    # 다리: 피니언이 앞으로 밀리는 힘(이 힘의 앞뒤 몫과 마찰)과 옆 힘. 바깥 끝(가로 꼬치 둘)에서 버티고 안쪽 끝은 떠 있음
    fz = max(v[0] * (abs(v[1][4 + v[2]][3]) + v[3] * abs(v[1][4 + v[2]][2])) for v in mesh_top(both))
    fy = max(v[0] * (abs(v[1][4 + v[2]][2]) + v[3] * abs(v[1][4 + v[2]][3])) for v in mesh_top(both))
    zt = Z_CV - Z_WB
    lo = X_PIN[0]
    sec = unary_union([box(-W_OUT, 0, -W_IN, zt), box(W_IN, 0, W_OUT, zt), box(-W_OUT, zt - (Z_CV - Z_AX - R_TIP - 0.30), W_OUT, zt)]).difference(unary_union([box(y - SLIT / 2, 0, y + SLIT / 2, zt + 1) for y in SLIT_Y]))
    Wz = 2 * (W_OUT - W_IN) * zt ** 2 / 6
    Wy = 2 * (W_OUT - W_IN) * zt * W_IN
    rows.append(("다리 옆벽", fz * (lo - x0) * 1.0 / Wz + fy * (lo - x0) / Wy, LIM_P))
    f1 = fz * (X_T1 - x0) / (X_T1 - X_PIN[0]) / 2          # 안쪽 꼬치의 한쪽 끝이 받는 힘
    f1 = math.hypot(f1, 0.0)
    rows.append(("다리의 꼬치 구멍 아래 살(잘림)", f1 / (2 * (W_OUT - W_IN) * (Z_PIN - K.FIT_D / 2 - Z_PL)), LIM_P / 2))
    rows.append(("가로 꼬치", f1 * (W_OUT - W_IN + 0.6) / 4 * 4 / (math.pi * (K.SKEWER_D / 2) ** 3), LIM_SK))
    return rows


# ═════════════════ 받침판 꼬치 ═════════════════
def front_pulls():
    """앞으로 50 N 당기는 자리: 접시 테, 손잡이 원판 테, 깃발 테"""
    ring_ = [(polar(r_, a), z) for a in range(0, 360, 15) for r_, z in ((R_SWEEP - 2, D1), (R_PLT - 2, Z_P1))]
    return {"접시 테": [(*p, z) for p, z in ring_[::2]], "손잡이 원판 테": [(*p, z) for p, z in ring_[1::2]], "깃발": [(X_F0 + FLAG_T, y, Z_AX) for y in (-R_FLAG, 0.0, R_FLAG)]}


def base_bend():
    """앞으로 50 N 당길 때 받침판의 굽힘: 받침판이 가장자리 한 변을 축으로 들리려 하고, 꼬치마다 축에서 먼 만큼 버팀(peg_pull_multi 와 같은 몫).
    기둥 뿌리 바깥의 모든 곧은 금(24방향, 4 mm 마다)에서 금 바깥 꼬치들의 돌림힘 / 금을 따라 잰 두 두께의 단면 계수"""
    plan, thick, pegs = base_plan(), base_thick(), np.array(pegs_rel() + [(0.0, 0.0)])
    c = shapely.get_coordinates(orient(plan.simplify(0.3)).exterior)
    a, e = c[:-1], np.diff(c, axis=0)
    e = e / np.linalg.norm(e, axis=1)[:, None]
    d = np.maximum((pegs[None, :, 0] - a[:, None, 0]) * -e[:, None, 1] + (pegs[None, :, 1] - a[:, None, 1]) * e[:, None, 0], 0)      # 변마다 꼬치까지의 거리
    R = []
    for p in itertools.chain(*front_pulls().values()):
        M = HOLD * np.maximum((p[0] - a[:, 0]) * -e[:, 1] + (p[1] - a[:, 1]) * e[:, 0], 0)
        R.append(M[:, None] * d / (d * d).sum(1)[:, None])
    R, worst = np.concatenate(R), 0.0
    for k in range(24):
        n = np.array(polar(1.0, 15 * k))
        s = pegs @ n
        for t in np.arange(R_CN, s.max(), 4.0):
            ln = LineString([n * t + np.array([-n[1], n[0]]) * u for u in (-300.0, 300.0)])
            hk, al = ln.intersection(thick).length, ln.intersection(plan).length
            worst = max(worst, float((R @ np.maximum(s - t, 0)).max()) / (hk * slab(Z_TH) + (al - hk) * slab(Z_PL)))
    return worst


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
    """받침판 꼬치 하나를 뽑는 힘(N)의 최댓값: 손 힘은 26방향, 붙잡는 손은 50"""
    plan, pegs = base_plan().simplify(0.3), [tuple(np.array(K.hole(h)) - S) for h in H_ANCH] + [(0.0, 0.0)]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {}
    put = lambda k, ld: out.__setitem__(k, max(out.get(k, 0.0), peg_pull_multi(plan, pegs, ld)))   # noqa: E731
    flag = [((X_F0 + FLAG_T, R_FLAG * math.cos(b), Z_AX + R_FLAG * math.sin(b)), (0.0, -s * math.sin(b), s * math.cos(b))) for b in np.arange(0, TAU, TAU / 12) for s in (1, -1)]
    for a in range(0, 360, 30):
        h, e = (*polar(R_H, a), Z_HAND), (*polar(R_SWEEP - 2, a), D1)
        for dv in dirs:
            f = tuple(HAND * x for x in dv)
            put("손잡이", [(h, f)])
            put("접시 테", [(e, f)])
            for p, t in flag:
                put("깃발을 50 뉴턴으로 붙잡고 손잡이", [(h, f), (p, tuple(HOLD * x for x in t))])
        for s in (1, -1):
            put("접시 테를 50 뉴턴으로 돌림", [(e, (-s * HOLD * math.sin(a * DEG), s * HOLD * math.cos(a * DEG), 0.0))])
        put("접시 테를 50 뉴턴으로 누름", [(e, (0.0, 0.0, -HOLD))])
        put("손잡이 끝을 50 뉴턴으로 옆으로", [((*polar(R_H, a), HTOP), (*polar(HOLD, a), 0.0))])
    for k, ps in front_pulls().items():
        for p in ps:
            put(k + "를 50 뉴턴으로 앞으로 당김" if k != "깃발" else "깃발을 50 뉴턴으로 앞으로 당김", [(p, (0.0, 0.0, HOLD))])
    for dv in dirs:
        put("깃발", [((X_F0 + FLAG_T, 0.0, Z_AX), tuple(HAND * x for x in dv))])
    return out


# ═════════════════ 겹침, 놀음, 안 빠짐 ═════════════════
@lru_cache(None)
def nominal_overlaps(part=0, m=1):
    """한 바퀴 동안 모든 쌍의 겹침(최댓값, 어디, 자세 수)"""
    worst, who, ks = 0.0, "", list(range(0, 720, 5))[part::m]
    st = statics()
    for i, k in enumerate(ks):
        d = movers(k * 0.5)
        prs = itertools.combinations(d, 2)
        for a, b in list(prs) + [(a, b) for a in d for b in st]:
            v = hit(d[a], d[b] if b in d else st[b])
            if v > worst:
                worst, who = v, f"{a}~{b}({k * 0.5:g}도)"
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b])
            if v > worst:
                worst, who = v, f"{a}~{b}"
    return worst, who, len(ks)


@lru_cache(None)
def solid_agree():
    """평면으로 셈한 맞물림이 실제 입체와 같은가: 피니언을 평면 셈의 끝에서 0.15도 안쪽에 두면 안 겹치고, 0.6도 바깥에 두면 겹침. (안쪽 겹침 최대, 바깥쪽 겹침 최소, 자세 수)"""
    a, b, rows = 0.0, 99.0, mesh_run()[::9]
    for r in rows:
        c = _place(crown_local(), r[0], *S)
        for o, s in ((r[2], 1), (r[3], -1)):
            a = max(a, hit(c, pinion_at(r[1] + o + 0.15 * s)))
            b = min(b, hit(c, pinion_at(r[1] + o - 0.6 * s)))
    return a, b, 2 * len(rows)


def play():
    """(크라운이 기우는 각 라디안, 앞뒤로 노는 양 mm, 가장 먼 이에서 접시가 피니언에 다가가는 거리 mm)"""
    th = 2 * CSL / BRG
    ax = GRV_P
    return th, ax, th * float(rho(0.0)) + ax + (K.FIT_D - K.SKEWER_D) / 2


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def play_hits():
    """크라운 무리가 틈만큼 비키고 기울고(여덟 방향) 앞뒤로 밀려도 붙박이에 안 닿나: (겹침 최대, 어디). 피니언과의 맞물림은 play_mesh 가 봄"""
    th, ax, _ = play()
    fix = {n: statics()[n] for n in ("받침판", "다리", "뒤판", "바닥판")}
    pc = K.prism(circ(R_CN + 0.6), -10.0, 70.0).translate((*S, 0.0))
    fix["받침판"] = fix["받침판"] - pc                       # 기둥과 구멍은 닿는 짝
    worst, who = 0.0, ""
    for k in range(0, 360, 30):
        d = movers(k)
        for az in range(0, 360, 45):
            for z in (0.0, ax):
                for n in ("크라운", "손잡이 원판"):
                    m = tilt_solid(d[n], th, az, (*S, (D0 + Z_SL) / 2)).translate((0.0, 0.0, z))
                    for o, q in fix.items():
                        v = hit(m, q)
                        if v > worst and not (n == "크라운" and o == "받침판"):      # 접시 뒤는 받침판의 얇은 판에 기대어도 되는 자리
                            worst, who = v, f"{n}~{o}({k}도)"
    return worst, who


@lru_cache(None)
def play_mesh():
    """크라운이 틈만큼 기울고 밀려 접시가 피니언에 가장 다가갈 때와 멀어질 때: (다가간 거리, 못 도는 자세, 가장 적게 노는 각, 멀어질 때 못 도는 자세)"""
    d = play()[2]
    a, b = mesh_run(0.0, -d, 120), mesh_run(0.0, d, 120)
    return d, sum(r is None for r in a), min([r[3] - r[2] for r in a if r] or [0.0]), sum(r is None for r in b)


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


@lru_cache(None)
def keep_report():
    """[(무엇이 무엇에, 처음 닿는 거리의 최댓값, 0.3~1.5 mm 더 갔을 때 겹치는 부피의 최솟값)]"""
    st, ds, out = statics(), [movers(a) for a in (0.0, 70.0, 200.0)], []

    def add(nm, prs, v=(0.0, 0.0, 1.0)):
        t = [first_touch(a, b, v) for a, b in prs]
        out.append((nm, max(t), min(hit(a.translate(tuple((x + e) * c for c in v)), b) for (a, b), x in zip(prs, t) for e in (0.3, 0.8, 1.5))))
    add("멈춤 꼬치는 기둥 홈에(앞으로)", [(d["멈춤 꼬치"], st["받침판"]) for d in ds])
    add("크라운은 멈춤 꼬치에(앞으로)", [(d["크라운"], d["멈춤 꼬치"]) for d in ds])
    add("손잡이 원판은 멈춤 꼬치에(앞으로)", [(d["손잡이 원판"], d["멈춤 꼬치"]) for d in ds])
    add("다리는 가로 꼬치에(앞으로)", [(st["다리"], st[PINS[0]] + st[PINS[1]])])
    add("가로 꼬치는 받침판에(앞으로)", [(st[n], st["받침판"]) for n in PINS])
    add("피니언은 받침판에(오른쪽으로)", [(d["피니언"], st["받침판"]) for d in ds], (1.0, 0.0, 0.0))
    add("피니언은 다리와 받침판에(왼쪽으로)", [(d["피니언"], st["받침판"] + st["다리"]) for d in ds], (-1.0, 0.0, 0.0))
    add("피니언은 다리에(앞으로)", [(d["피니언"], st["다리"]) for d in ds])
    return out


# ═════════════════ 손가락 자리와 끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리: (다른 부품, 거리), 손잡이와 함께 도는 것과의 겹침"""
    best, who, own = 40.0, "", 0.0
    for a in range(0, 360, 10):
        d = all_solids(a)
        fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, *polar(R_H, a + KA, S), 48)
        for k, m in d.items():
            if k in ("손잡이 원판", "크라운", "멈춤 꼬치"):
                own = max(own, hit(fz - _cyl(HAN_R + 0.05, 0.0, HTOP + 1, *polar(R_H, a + KA, S), 96), m))
            elif _bb_hit(fz, m, best):
                g = float(fz.min_gap(m, 40.0))
                if g < best:
                    best, who = g, k
    return best, who, own


@lru_cache(None)
def reach():
    """피니언의 이에 손가락이 닿나: 끝이 둥근 곧은 손가락(지름 16, 10, 7.5)을 앞, 위, 아래, 오른쪽의 2.5 mm 마다 한 자리에서 이끝에 닿는 깊이까지 넣은 실제 입체가 다른 부품에 막히나. 지름마다 (닿는 자리 수, 막히지 않은 수). 크라운 네 자세"""
    out, top = {}, R_TIP
    for d in (16.0, 10.0, 7.5):
        n = c = 0
        q = d / 2
        tip = mf.Manifold.sphere(q, 24) + _cyl(q, 0.0, 60.0, n=24)
        turn = {"앞": tip, "위": tip.rotate((-90.0, 0.0, 0.0)), "아래": tip.rotate((90.0, 0.0, 0.0)), "오른쪽": tip.rotate((0.0, 90.0, 0.0))}
        for th in (0.0, 90.0, 180.0, 270.0):
            sol = [m.translate((-S[0], -S[1], 0.0)) for k, m in all_solids(th).items() if k not in ("피니언", "뒤판", "바닥판")]
            for w in turn:
                for a in np.arange(X_B0, X_TE + 0.1, 2.5) if w != "오른쪽" else np.arange(-top - q, top + q, 2.5):
                    for b in np.arange(-top - q + 0.2, top + q, 2.5):
                        if w == "오른쪽":
                            if math.hypot(a, b) > top + q:
                                continue
                            at_ = (X_TE + 4.0 + q, a, Z_AX + b)
                        else:
                            h = math.sqrt((top + q) ** 2 - b * b)
                            at_ = {"앞": (a, b, Z_AX + h), "위": (a, h, Z_AX + b), "아래": (a, -h, Z_AX + b)}[w]
                        n += 1
                        g = turn[w].translate(tuple(float(v) for v in at_))
                        c += not any(hit(g, m) > 0.2 for m in sol)
        out[str(d)] = (n, c)
    return out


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

@lru_cache(None)
def teeth_plan():
    """크라운 이를 앞에서 본 윤곽"""
    rs, ps, _ = ring()
    return unary_union([rot(affinity.translate(lens(W_ROOT), float(r), 0.0), float(a) / DEG) for r, a in zip(rs, ps)])


def nip_bodies(grow=0.0):
    """앞에서 본 윤곽: 이름 → (무엇과 함께 움직이나, 크라운 축이 원점인 윤곽, 앞면 높이)"""
    at_ = lambda g: affinity.translate(g, *S)   # noqa: E731
    d = {"접시": ("w", circ(R_DISC, (ECC, 0.0), 180), D1), "접시 둘레판": ("w", circ(R_SWEEP, n=180), Z_FL), "크라운 이": ("w", teeth_plan(), D1 + H_T), "손잡이 원판": ("w", circ(R_PLT, n=128), Z_P1), "손잡이 통": ("w", rot(crank_plan()[1], KA), Z_HB),
         "손잡이": ("w", circ(HAN_R, polar(R_H, KA)), HTOP), "다리": ("fix", at_(bridge_plan()), Z_CV), "받침판 두꺼운 곳": ("fix", at_(base_thick()), Z_TH), "장부와 볼": ("fix", at_(unary_union([tenon_plan(), cheek_plan()])), Z_AX),
         "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), TIP)}
    return {k: (g, (q.buffer(grow) if grow else q).simplify(0.02), z) for k, (g, q, z) in d.items()}


PIN_STEP = 0.5                                     # 크라운 각 간격(도)
R_GRAB = R_SWEEP                                   # 손이 간 거리는 접시 테의 가장 먼 곳에서 잼(가장 엄하게)


def pinch_front(grow=0.0, thin=False, only=None):
    n = round(360 / PIN_STEP)
    where = lambda g, k: (k * PIN_STEP * DEG, S) if g == "w" else (0.0, (0.0, 0.0))   # noqa: E731
    kw = dict(fing=10.0, squeeze=7.5) if thin else {}
    b = nip_bodies(grow)
    if only:
        kw["skip"] = {frozenset(q) for q in itertools.combinations(b, 2)} - {frozenset(only)}
    return pinch_ref(b, where, n, lambda a, b: np.full(n, R_GRAB * PIN_STEP * DEG), step=0.5, first=False, open_max=180.0, **kw)

def pinch_json(grow=0.0, thin=False):
    """[(가, 나, 힘, 크라운 각, 벌어진 각, 눌리는 동안의 가장 좁은 벌어진 각)]: 짝마다 가장 센 자리. 아무 자리도 안 뺌"""
    return [[*q, v["F"], v["at"][0] * PIN_STEP, v["ang"], min([v["ang"]] + [float(w[5]) for w in v["path"]])] for q, v in pinch_front(grow, thin).items()]


def pinch_flag():
    """오른쪽에서 본 깃발 원판과 받침판·다리: 같은 셈. 가로 = y, 세로 = z"""
    n = 720
    th = np.arange(n) * 0.5
    ph = np.unwrap(np.array([nominal(t) for t in th]) * DEG, period=TAU / NP)
    f = circ(R_FLAG, n=96).difference(box(-1.5, R_FLAG - 3.5, 1.5, 30.0))
    b = {"깃발": ("p", f, 9.0), "받침판": ("fix", box(-60.0, -40.0, 60.0, Z_TH), 9.0), "다리 끝": ("fix", box(-W_OUT, Z_PL, W_OUT, Z_CV), 5.0)}
    where = lambda g, k: (float(ph[k]), (0.0, Z_AX)) if g == "p" else (0.0, (0.0, 0.0))   # noqa: E731
    out = 0.0
    for kw in ({}, dict(fing=10.0, squeeze=7.5)):
        out = max([out] + [v["F"] for v in pinch_ref(b, where, n, lambda a, b: np.full(n, R_GRAB * 0.5 * DEG), step=0.5, first=False, open_max=180.0, **kw).values()])
    return out


GROWS = ((0.0, False), (0.3, False), (-0.3, False), (0.0, True), (0.3, True), (-0.3, True))


# ═════════════════ 무거운 셈을 나눠 하기 ═════════════════
def hand_table():
    """손잡이에 드는 힘(N): {이름: (앞으로, 거꾸로)}"""
    d = {f"빈손 {m}": hand_need(m) for m in MUS}
    d.update({f"짐 {m}": hand_need(m, 1.0) for m in MUS})
    d.update({f"빨리 {m}": hand_need(m, 0.0, 2.0) for m in (0.3, 0.5, 0.77)})
    return d


def fat_table():
    """[(윤곽, 축, 못 도는 자세 수, 가장 적게 노는 각, 노는 각의 최댓값)]"""
    return [[g, h, sum(r is None for r in mesh_run(g, h)), min([r[3] - r[2] for r in mesh_run(g, h) if r] or [0.0]), max([r[3] - r[2] for r in mesh_run(g, h) if r] or [0.0])] for g, h in FAT]


JOBS = [f"pinch_json({g},{t})" for g, t in GROWS] + ["lock_mu() fat_table()", "reach()", "stress_rows() stress_rows(True) tooth_stress() hand_table() play_mesh()", "play_hits() keep_report() finger_scan()", "solid_agree() anchor_pull() assembly_path() pinch_flag()"] + [f"nominal_overlaps({j},2)" for j in range(2)]
FAR_MAX = max(3, min(6, (os.cpu_count() or 8) - 1))


def far_start():
    """무거운 셈을 다른 파이썬 여럿에서 나눠 함(이 파이썬까지 일곱). 셈은 이 파일의 함수 그대로. 꼬치 지름은 환경 변수로 이어짐"""
    here = os.path.dirname(os.path.abspath(__file__))
    code = "import sys, json; sys.path[:0] = [{!r}, {!r}]; import n219 as n; print('@@' + json.dumps({{q: eval('n.' + q) for q in sys.argv[1:]}}, default=float))".format(os.path.dirname(here), here)
    env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONDONTWRITEBYTECODE="1", MM507_SKEWER=str(K.SKEWER_D), OPENBLAS_NUM_THREADS="1", OMP_NUM_THREADS="1")
    pool = ThreadPoolExecutor(FAR_MAX)

    def go(q):
        for wait in (20, 60, 0):                       # 붐벼서 메모리가 모자라 멈춘 것만 쉬었다 다시(셈은 같음)
            d = subprocess.run([sys.executable, "-c", code, *q.split()], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
            if not d.returncode or b"Memory" not in d.stderr:
                break
            time.sleep(wait)
        return d
    return [pool.submit(go, q) for q in JOBS]


def far_join(ps):
    out = {}
    for p in ps:
        d = p.result()
        tx = d.stdout.decode("utf-8")
        if d.returncode or "@@" not in tx:
            raise RuntimeError("나눠 한 셈이 끝나지 않음\n" + d.stderr.decode("utf-8", "replace")[-1500:])
        out.update(json.loads(tx.split("@@")[1]))
    return out


# ═════════════════ 조립 길 ═════════════════
START = 0.0
X_SH = X_B0 - X_J0 + 0.1                           # 피니언을 다리에 넣을 때 바깥으로 비켜 두는 거리


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(START), []
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step: max(hits(up_(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    for n, z0, step in (("받침판", 12.0, 3.0), ("가운데 꼬치", 52.0, 4.0), *((q, 24.0, 4.0) for q in PEGS.values())):
        out.append((n, down(st[n], cur, z0, step)))
        cur.append(st[n])
    out.append(("크라운", down(mv["크라운"], cur, 45.0, 1.0)))
    cur.append(mv["크라운"])
    # 손에 든 다리에 피니언을 넣기: 조금 바깥에서 뒤로부터 올려 넣고, 안쪽으로 밀어 구멍에 끼움
    p, b = mv["피니언"], [st["다리"]]
    out.append(("피니언을 다리에", max([hits(p.translate((X_SH, 0.0, -float(z))), b) for z in np.arange(0.0, 40.1, 1.0)] + [hits(p.translate((float(x), 0.0, 0.0)), b) for x in np.arange(0.0, X_SH + 0.01, 0.3)])))
    out.append(("다리와 피니언", down(st["다리"] + p, cur, 45.0, 1.0)))
    cur += [st["다리"], p]
    for n in PINS:
        out.append((n, max(hits(st[n].translate((0.0, float(y), 0.0)), cur) for y in np.arange(0.0, 80.1, 1.0))))
        cur.append(st[n])
    out.append(("손잡이 원판", down(mv["손잡이 원판"], cur, 45.0, 1.0)))
    cur.append(mv["손잡이 원판"])
    out.append(("멈춤 꼬치", max(hits(mv["멈춤 꼬치"].translate((0.0, -float(y), 0.0)), cur) for y in np.arange(0.0, 50.1, 1.0))))
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return tidy(m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2])))


base_make = lru_cache(None)(lambda: _flat(base_local()))
crown_make = lru_cache(None)(lambda: _flat(crown_local()))
pinion_make = lru_cache(None)(lambda: _flat(pinion_local().rotate((0.0, 90.0, 0.0))))
bridge_make = lru_cache(None)(lambda: _flat(bridge_local().rotate((180.0, 0.0, 0.0))))
crank_make = lru_cache(None)(lambda: _flat(crank_local()))


PARTS = [
    dict(file="219-base.stl", label="받침판(기둥 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥이 위로 서게 뽑아요"),
    dict(file="219-crown.stl", label=f"크라운 기어(이 {NC}개, 가운데 통 한 몸)", count=1, make=crown_make, pose="평평한 뒷면을 바닥에 놓고 이와 통이 위로 서게 뽑아요"),
    dict(file="219-pinion.stl", label=f"피니언(이 {NP}개, 깃발 원판 한 몸)", count=1, make=pinion_make, pose="깃발 원판을 바닥에 놓고 길게 세워 뽑아요. 이의 아래쪽이 비탈이라 서포트가 필요 없어요"),
    dict(file="219-bridge.stl", label="다리(피니언 덮개)", count=1, make=bridge_make, pose="긴 홈 셋이 있는 평평한 앞면을 바닥에 놓고 뒤집어 뽑아요"),
    dict(file="219-crank.stl", label="손잡이 원판", count=1, make=crank_make, pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_PEG, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
    dict(len=SK_CEN, count=1, use="가운데 꼬치(기둥 속을 지나 뒤판에)", at=[H_S]),
    dict(len=SK_PIN, count=len(X_PIN), use="가로 꼬치(다리를 받침판에 잠금)", at=[]),
    dict(len=SK_COT, count=1, use="멈춤 꼬치(손잡이 원판과 크라운을 기둥에 잠금)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 글 ═════════════════
CUT_TXT = ", ".join(f"{q['len']} mm {q['count']}개" for q in sorted(SKEWERS, key=lambda q: q["len"]))
V_LO, V_HI = R_LO / R_PIT, R_HI / R_PIT
LASH = 8.0                                         # 크라운을 붙잡고 깃발을 돌릴 때 노는 각(도, 한쪽): 검사가 실측과 맞춰 봄
GUIDE = dict(
    principle="접시 위에 이가 왕관처럼 둥글게 선 기어를 크라운 기어라고 해요. 여기에 길쭉한 작은 기어인 피니언이 물려 있어요. "
              "그런데 접시의 가운데와 돌아가는 축이 어긋나 있어요. 이런 것을 편심이라고 해요. 그래서 접시가 돌면 이가 축에서 멀어졌다 가까워졌다 해요. "
              "축에서 먼 이는 같은 시간에 더 긴 길을 가요. 먼 이가 물리면 피니언이 빨리 돌고, 가까운 이가 물리면 천천히 돌아요. "
              f"손잡이를 고르게 돌려도 피니언은 크라운보다 {V_LO:.1f}배 빠르게도, {V_HI:.1f}배 빠르게도 돌아요. 이가 {NC}개와 {NP}개라서 크라운이 한 바퀴 돌면 피니언은 꼭 네 바퀴 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 기어의 이 사이에 붙은 부스러기도 떼어요.",
        f"받침판을 뒤판에 대요. 피니언을 받치는 네모난 턱이 오른쪽에 와요. {SK_PEG} mm 꼬치 {len(H_ANCH)}개를 {'·'.join(H_ANCH)} 구멍에 꽂아요. 꼬치 끝이 받침판 앞면과 나란해질 때까지 밀어요. {SK_CEN} mm 꼬치 1개는 기둥 속으로 넣어 {H_S} 구멍에 꽂아요.",
        "크라운 기어를 기둥에 끼워요. 이가 앞을 보게 해요. 접시에 파인 표시 홈이 오른쪽을 보게 돌려 두어요. 홈은 축에서 가장 먼 이를 가리켜요.",
        "다리를 뒤집어 손에 들어요. 피니언을 다리 속에 넣어요. 깃발 원판이 넓게 트인 끝의 바깥으로 나와요. 피니언을 안쪽으로 밀어 끝의 가는 축을 둥근 구멍에 끼워요. 그림은 피니언이 놓일 자리를 보여 줘요.",
        f"피니언을 손가락으로 받친 채 다리를 받침판에 씌워요. 다리의 고리가 크라운의 통을 둘러요. 이가 안 맞물리면 깃발 원판을 조금 돌려요. {SK_PIN} mm 꼬치 2개를 위에서 아래로 밀어 넣어 다리를 잠가요.",
        "손잡이 원판을 크라운의 통에 끼워요. 통의 평평한 두 면에 구멍을 맞춰요. 통의 끝은 한쪽이 터져 있어요. 손잡이가 터진 쪽의 반대편, 곧 왼쪽에 오게 해요.",
        f"손잡이 통의 옆 구멍에 {SK_COT} mm 꼬치 1개를 밀어 넣어요. 꼬치가 기둥의 홈에 걸려서 손잡이 원판과 크라운이 앞으로 안 빠져요.",
        "손잡이를 잡고 한 방향으로 고르게 돌려요. 깃발 원판의 홈을 보면서 언제 빨리 돌고 언제 천천히 도는지 찾아봐요. 거꾸로 돌려도 돌아가요. 손가락은 손잡이만 잡아요.",
    ],
    ask=["깃발 원판이 가장 빨리 돌 때 접시의 표시 홈은 어느 쪽을 보고 있나요? 가장 느릴 때는요?",
         "접시의 가운데와 축이 꼭 맞으면 피니언은 어떻게 돌까요? 그때도 크라운이 한 바퀴 돌 때 네 바퀴 돌까요?"],
    simplify=[
        f"이가 선 동그라미의 반지름과 어긋난 거리의 비는 모델(책의 기계를 본뜬 3D 설계)과 같아요. 만들기 쉽게 모델의 한 칸을 {SC:g} mm로 키웠어요. 동그라미의 반지름은 {RC:.1f} mm, 어긋난 거리는 {ECC:.1f} mm예요. 물린 곳은 축에서 {R_LO:.0f} mm부터 {R_HI:.0f} mm까지 움직여요.",
        "모델은 접시가 누워 있고 피니언이 위에 있어요. 여기서는 접시를 뒤판과 나란히 세웠어요. 그래서 피니언이 접시 앞에 있어요. 뒤판째 눕혀 보면 모델과 같은 모습이에요.",
        f"이의 수를 40개와 10개에서 {NC}개와 {NP}개로 줄였어요. 40개와 10개면 크라운 이의 끝이 1.9 mm로 2 mm보다 얇아요. 두 손으로 접시와 깃발 원판을 세게 맞비틀 때 피니언의 이가 받는 힘은 버티는 한계의 4.1배예요. 32개와 8개면 2.5배, 28개와 7개면 2.3배쯤이에요. {NC}개와 {NP}개면 2배로 가장 작아요. 4 대 1은 그대로라서 크라운 한 바퀴에 피니언 네 바퀴도 그대로예요.",
        f"모델은 이를 동그라미에 같은 간격으로 심어요. 그러면 비스듬히 물리는 곳에서 이가 비좁아요. 여기서는 물리는 자리에서 잰 간격이 늘 같게 이를 심었어요. 그래서 빠르기가 2.4배에서 5.6배 사이였던 것이 {V_LO:.1f}배에서 {V_HI:.1f}배 사이가 되었어요. 가장 많이 다른 곳에서도 모델과 {dev_model()[0]:.0f}퍼센트쯤만 달라요.",
        "치우친 접시 둘레에 낮고 둥근 판을 덧붙였어요. 이 판은 축과 한가운데가 같아서 돌아도 테가 제자리예요. 접시가 비켜난 틈으로 손가락이 들어가지 않게 막아 줘요. 치우쳐 도는 것은 한 단 높은 접시와 이예요.",
        "모델의 이는 접시 가운데를 봐요. 여기서는 이가 모두 돌아가는 축을 봐요. 이의 옆면은 볼록해요. 그래야 어느 자리에서나 피니언의 골에 잘 들어가요.",
        f"피니언의 이끝을 낮게 하고 이 사이를 한쪽에 {SIDE:.1f} mm씩 띄웠어요. 조금 굵게 뽑혀도 안 끼여요. 대신 크라운을 붙잡고 깃발 원판을 돌리면 앞뒤로 {LASH:.0f}도쯤씩 놀아요.",
        "모델은 피니언을 한쪽 끝에서만 받쳐요. 여기서는 양쪽 끝을 받치는 다리를 새로 넣었어요. 다리는 손가락이 이 사이에 끼지 않게 막아 주기도 해요. 앞의 긴 홈 셋으로 피니언이 도는 것을 볼 수 있어요.",
        f"책에는 손잡이가 없어요. 여기서는 크라운을 돌리려고 손잡이 원판을 더했어요. 손잡이는 축에서 {R_H:g} mm 떨어져 있어요. 원판의 좁은 홈으로 뒤의 이가 도는 것을 볼 수 있어요. 받침판도 새로 더한 부품이에요.",
        f"모델의 깃발은 막대 모양이에요. 여기서는 반지름이 같은 {R_FLAG:.1f} mm 원판에 홈을 하나 냈어요. 도는 끝에 손가락이 안 끼게 하려고요.",
    ],
    note="서포트(허공에 뜬 곳을 받치는 기둥)는 필요 없어요. 모든 부품을 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 뽑아요. "
         "피니언은 길게 서서 뽑혀요. 바닥에서 떨어지지 않게 브림(둘레에 까는 얇은 판)을 두르고, 다 뽑으면 떼어요. "
         "크라운의 첫 층이 옆으로 퍼지면(코끼리 발) 칼로 살살 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 15) for m in movers(a).values()] + [statics()[n].bounding_box() for n in ("받침판", "다리") + PINS]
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
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안, 바닥판에 안 닿음", all(K.name_of(*K.hole(n)) == n for n in H_ANCH + (H_S,)) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP + 2,
        f"크라운 축 {H_S}, 받침판 꼬치 {'·'.join(H_ANCH)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BOARD_Y[0]:g}~{K.BOARD_Y[1]:g}, 바닥판 윗면 {K.BASE_TOP:g})")
    th = np.arange(3600) * 0.1
    turns, ra = float(rho(th).mean() * TAU / (TAU * R_PIT)), M_RC / M_E
    add("원본과 같은 움직임: 크라운이 고르게 돌면 피니언이 빨라졌다 느려졌다 하고, 크라운 한 바퀴에 네 바퀴", abs(turns - 4) < 0.005 and NC == 4 * NP and abs(RC / ECC - ra) < 1e-9 and abs(V_HI / V_LO - 2.3) < 0.01 and abs(R_LO / SC - 0.20) < 1e-6 and abs(R_HI / SC - 0.46) < 1e-6,
        f"물린 곳의 반지름 {R_LO:.1f}~{R_HI:.1f} mm(모델 0.20~0.46 단위와 같은 비율), 피니언 피치 반지름 {R_PIT:.2f} mm, 빠르기 {V_LO:.2f}~{V_HI:.2f}배(모델 2.42~5.58배, 이 간격을 고르게 해서 조금 다름: 온 바퀴에서 빠르기 차이 최대 {dev_model()[0]:.1f}퍼센트, 피니언 각 차이 최대 {dev_model()[1]:.1f}도), 가장 빠를 때와 느릴 때의 비 {V_HI / V_LO:.2f}(모델과 같음), 한 바퀴를 모두 더하면 {turns:.3f}바퀴")
    q = [R[f"nominal_overlaps({j},2)"] for j in range(2)]
    v1, w1, _ = max(q)
    add("실제 입체끼리 겹침 0(한 바퀴 동안)", v1 <= TOL_V, f"{sum(x[2] for x in q)}자세(2.5도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1}")
    a, b, n = R["solid_agree()"]
    add("평면에서 셈한 맞물림이 실제 입체와 같음", a <= TOL_V and b > 0.005, f"{n}곳: 셈한 끝에서 0.15도 안쪽이면 겹침 {a:.4f}, 0.6도 바깥이면 {b:.3f} 세제곱 mm 넘게 겹침")
    ft, (lk, hl) = R["fat_table()"], R["lock_mu()"]
    nf = lambda g, h: f"윤곽 {g:+.1f} 축 {h:+.1f}"   # noqa: E731
    add("뽑은 윤곽이 한쪽으로 0.3 mm 씩 통통하거나 홀쭉해도, 두 축 사이가 0.3 mm 달라도 한 바퀴 내내 돎", all(v[2] == 0 and v[3] >= 1.0 for v in ft), f"{N_TH}자세, 못 도는 자세 수와 노는 각: " + "; ".join(f"{nf(*v[:2])} mm {v[2]}개 {v[3]:.1f}~{v[4]:.1f}도" for v in ft))
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", min([min(v[1:]) for v in lk] + [hl]) >= LOCK_NEED,
        "이와 두 축에 같은 마찰, 앞·거꾸로: " + "; ".join(f"{nf(*v[0])} mm {v[1]:.2f}·{v[2]:.2f}" for v in lk) + f". 손이 손잡이를 미는 네 경우(끝에서 7.5 mm·맨 끝 곱하기 곧게·앞뒤 15도) 가운데 가장 나쁜 것 {hl:.2f}")
    d, n1, gap, n2 = R["play_mesh()"]
    pv, pw = R["play_hits()"]
    add("놀음: 크라운이 틈만큼 비키고 기울어도 맞물려 돌고 다른 부품에 안 닿음(여덟 방향, 30도마다)", n1 == 0 and n2 == 0 and gap >= 1.0 and pv <= TOL_V, f"기울기 {play()[0] / DEG:.2f}도, 앞뒤 {play()[1]:.2f} mm. 접시가 피니언에 {d:.2f} mm 다가가도 못 도는 자세 {n1}개(가장 적게 노는 각 {gap:.1f}도), 멀어져도 {n2}개. 붙박이와의 겹침 최대 {pv:.4f} 세제곱 mm {pw}")
    ht = R["hand_table()"]
    tx = lambda v: "못 돎" if v is None else f"{v:.2f}"   # noqa: E731
    ok_ = lambda v, k: all(x is not None and x <= HAND / k for x in v)   # noqa: E731
    line = lambda s_, ms: ", ".join(f"마찰 {m} {tx(ht[f'{s_} {m}'][0])}·{tx(ht[f'{s_} {m}'][1])}" for m in ms)   # noqa: E731
    add("손 10 뉴턴 안에서 천천히 돌아감(마찰 0.5 에서 5배 넘게 남음)", all(ok_(ht[f"빈손 {m}"], 5) for m in MUS), "가장 나쁜 자리와 손 방향, 앞·거꾸로: " + line("빈손", MUS) + " 뉴턴")
    add("손 10 뉴턴으로 넉넉히 돌아감(깃발 테에 1 뉴턴 짐, 마찰 0.5, 손을 15도 비스듬히 밀 때까지 1.5배 이상)", all(ok_(ht[f"짐 {m}"], 1.5) for m in MUS), line("짐", MUS) + " 뉴턴")
    add("1초에 두 바퀴로 돌려도 손 10 뉴턴 안(마찰 0.5 에서 5배, 0.77 에서 1.1배 이상)", ok_(ht["빨리 0.5"], 5) and ok_(ht["빨리 0.77"], 1.1), "피니언을 빠르게 했다 느리게 했다 하는 힘까지: " + line("빨리", (0.3, 0.5, 0.77)) + " 뉴턴")
    kp = R["keep_report()"]
    add("손으로 당겨도 안 빠짐: 모양이 막음(입체를 옮겨 봄)", all(f <= 1.1 and v > 0.3 for _, f, v in kp), "; ".join(f"{n} {f:.2f} mm 가서 닿고 {v:.1f}" for n, f, v in kp) + " 세제곱 mm 넘게 걸림. 꼬치는 구멍에 꼭 끼움")
    lash = max(abs(v) for r in mesh_run() for v in r[2:4])
    add("헛도는 양을 재어 글에 적음", abs(lash - LASH) <= 0.6, f"크라운을 붙박을 때 피니언이 한쪽으로 노는 각의 최댓값 {lash:.1f}도(글 {LASH:g}도)")
    st, s2 = R["stress_rows()"], R["stress_rows(True)"]
    add(f"부러지지 않음(벽 네 겹만 셈, 마찰 0·0.2·0.3·0.5, {N_TH}자세): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(s_ <= l_ for _, s_, l_ in st),
        "손잡이나 접시 테를 50 뉴턴으로 돌리고 깃발을 10 까지 붙잡을 때, 깃발을 50 까지 돌리거나 붙잡고 손잡이나 접시 테를 10 으로 버티거나 돌릴 때, 접시 테·손잡이 원판 테·깃발 테를 50 으로 누르거나 당길 때, 손잡이 끝을 50 으로 옆으로 밀거나 당길 때. " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in st)
        + ". 참고(두 손이 접시 테와 깃발을 다 50 뉴턴으로 맞비틂, 판정에 안 넣음): " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in s2 if s_ > l_))
    ap_ = R["anchor_pull()"]
    add(f"받침판 꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + ". 손 10 뉴턴은 26방향")
    fg, fw, own = R["finger_scan()"]
    add(f"손잡이: 축에서 18 mm 이상, 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", R_H >= 18 and HTOP <= TIP and fg >= FING_NEED and own <= TOL_V, f"축에서 {R_H:g}, 끝 {HTOP:.1f}, 가장 가까운 것 {fw} {fg:.2f} mm. 손잡이와 함께 도는 부품과의 겹침 {own:.3f}")
    pn = {q: R[f"pinch_json({q[0]},{q[1]})"] for q in GROWS}
    top_ = lambda v: max(v, key=lambda z: z[2])   # noqa: E731
    tx_ = lambda q: "{}~{} {:.1f} 뉴턴(크라운 {:.0f}도, 벌어진 각 {:.0f}도)".format(*q[:5])   # noqa: E731
    fl = R["pinch_flag()"]
    add(f"손가락 끼임(공통 셈법, 0.5도·0.5 mm 마다, 윤곽 그대로와 0.3 mm 통통·홀쭉): 닫히는 틈에서 {PINCH_LIM:.1f} 뉴턴 아래", all(v[2] <= PINCH_LIM for q in GROWS if not q[1] for v in pn[q]) and fl <= PINCH_LIM,
        f"손이 간 거리는 접시 테의 가장 먼 곳({R_GRAB:.0f} mm)에서 잼. 두 방향, 모든 쌍. 뺀 자리 0곳(다른 부품이 먼저 덮는 자리도, 벌어진 각이 90도를 넘는 자리도 똑같이 셈): " + "; ".join(tx_(q) for q in sorted(pn[0.0, False], key=lambda z: -z[2])) + ". 통통·홀쭉할 때 " + ", ".join(tx_(top_(pn[q])) for q in GROWS[1:3])
        + f". 옆에서 본 깃발 원판 둘레 {fl:.1f}. 가는 손가락(지름 10 이 7.5 까지, 참고): " + ", ".join(f"윤곽 {g:+.1f} mm " + tx_(top_(pn[g, t])) for g, t in GROWS if t))
    rc = R["reach()"]
    add("피니언과 크라운이 물리는 곳에 손가락이 안 닿음(실제 입체에 지름 16·10 손가락을 앞·위·아래·오른쪽에서 넣어 봄)", rc["16.0"][1] == 0 and rc["10.0"][1] == 0, "; ".join(f"지름 {k} {v[0]}자리 가운데 닿은 곳 {v[1]}" for k, v in rc.items()) + "(7.5 는 참고)")
    ap = R["assembly_path()"]
    w = max(v for _, v in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음(실제 입체를 움직임)", w <= TOL_V, ", ".join(n for n, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    ts = R["tooth_stress()"]
    roof = Z_CV - (Z_AX + R_TIP + 0.30)
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(list(wl.values()) + [ts[2], ts[3], roof]) >= K.MIN_WALL, ", ".join(f"{q['label'].split('(')[0]} {wl[q['file']]:.2f}" for q in PARTS if wl[q["file"]] < 90) + f", 피니언 이뿌리 {ts[2]:.2f}, 크라운 이 끝(둥글리기 전) {ts[3]:.2f}, 다리 앞면 {roof:.2f}")
    tips = {"받침판": SK_BACK + SK_PEG, "가운데": SK_BACK + SK_CEN}
    add("꼬치 길이 5 mm 단위·15 이상, 앞 끝 60 mm 이내, 도는 부품에 안 닿게 묻힘", tips["받침판"] <= Z_TH and tips["가운데"] <= Z_PO and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK <= -K.BOARD_T, f"{CUT_TXT}; 받침판 꼬치 앞 끝 {tips['받침판']:.1f}(부품 {Z_TH:.1f}), 가운데 꼬치 {tips['가운데']:.1f}(기둥 {Z_PO:.1f})")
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
C_FL = ("#fef9c3", "#a16207")
SKC = ("#c8a165", "#6b4f2a")
C_BASE, C_CROWN, C_TOOTH, C_PIN, C_BR, C_CRK, C_HAN = ("#fde3c4", "#b45309"), ("#fef08a", "#a16207"), ("#fbbf24", "#92400e"), ("#93c5fd", "#1e40af"), ("#bbf7d0", "#166534"), ("#e9d5ff", "#6b21a8"), ("#c084fc", "#581c87")
VIEW = 25.0                                        # 조립 그림의 크라운 각


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def crown_pics(a):
    p = lambda g: affinity.translate(rot(g, a), *S)   # noqa: E731
    return [(p(circ(R_SWEEP, n=120).difference(circ(RP_))), C_FL), (p(circ(R_DISC, (ECC, 0.0), 120).difference(circ(RP_))), C_CROWN), (p(teeth_plan()), C_TOOTH), (p(circ(R_SL).difference(circ(RP_))), C_CROWN), (p(MARK), ("#92400e", "none"))]


def pin_pic(a, k=nominal):
    return K.D.man_plan(pinion_at(k(a)))


def draw_speed(f, x0, y0, w, h, ratio):
    """크라운 회전각(0~720도)에 따른 피니언 속도 배수를 SVG 선그래프로 그린다.

    그래프 본체는 (x0, y0) 왼쪽 위, 폭 w, 높이 h 픽셀의 네모 안에 그려지며,
    가로축은 크라운 회전각(도), 세로축은 속도 배수(0~7배)를 나타낸다.

    Args:
        f: SVG 조각을 문자열로 추가하는 f.raw(str) 메서드만 제공하는 출력 객체.
        x0 (float): 그래프 네모 왼쪽 위 x 픽셀 좌표.
        y0 (float): 그래프 네모 왼쪽 위 y 픽셀 좌표.
        w (float): 그래프 네모의 폭(픽셀).
        h (float): 그래프 네모의 높이(픽셀).
        ratio (Callable[[float], float]): 각도(도)를 받아 배수(약 2.5~5.8)를
            돌려주는 함수.

    Note:
        f 객체의 다른 메서드는 사용하지 않고 raw()만 호출한다.
    """

    def px(deg):
        # 각도(도) -> 화면 x 좌표
        return x0 + w * deg / 720.0

    def py(val):
        # 배수 -> 화면 y 좌표 (위가 7배, 아래가 0배)
        return y0 + h * (1.0 - val / 7.0)

    def n(v):
        # SVG 좌표용 숫자 문자열 (불필요한 0 제거)
        return f"{v:g}"

    # 세로 격자 + 가로축 눈금 글자 (90도마다)
    for deg in range(0, 721, 90):
        gx = px(deg)
        f.raw(
            f'<line x1="{n(gx)}" y1="{n(y0)}" x2="{n(gx)}" y2="{n(y0 + h)}" '
            f'stroke="#cbd5e1" stroke-width="1"/>'
        )
        f.raw(
            f'<text x="{n(gx)}" y="{n(y0 + h + 18)}" font-size="11" '
            f'fill="#334155" text-anchor="middle">{deg}도</text>'
        )

    # 가로 격자 + 세로축 눈금 글자 (1배마다, 왼쪽 오른쪽 맞춤)
    for mult in range(0, 8):
        gy = py(mult)
        f.raw(
            f'<line x1="{n(x0)}" y1="{n(gy)}" x2="{n(x0 + w)}" y2="{n(gy)}" '
            f'stroke="#cbd5e1" stroke-width="1"/>'
        )
        f.raw(
            f'<text x="{n(x0 - 6)}" y="{n(gy + 4)}" font-size="11" '
            f'fill="#334155" text-anchor="end">{mult}배</text>'
        )

    # 2도마다 배수 계산 (0~720 포함, 총 361개 점)
    pts = []
    for i in range(0, 361):
        deg = i * 2.0
        pts.append((deg, ratio(deg)))

    # 최대/최소 값에 빨간 가로 점선 + 오른쪽 바깥에 글자
    vmax = max(v for _, v in pts)
    vmin = min(v for _, v in pts)
    for val, label in ((vmax, "가장 빠름"), (vmin, "가장 느림")):
        gy = py(val)
        f.raw(
            f'<line x1="{n(x0)}" y1="{n(gy)}" x2="{n(x0 + w)}" y2="{n(gy)}" '
            f'stroke="#dc2626" stroke-width="1" stroke-dasharray="5 4"/>'
        )
        f.raw(
            f'<text x="{n(x0 + w + 6)}" y="{n(gy + 4)}" font-size="11" '
            f'fill="#dc2626" text-anchor="start">{label} {val:.1f}배</text>'
        )

    # 파랑 선그래프
    points = " ".join(f"{n(px(d))},{n(py(v))}" for d, v in pts)
    f.raw(
        f'<polyline points="{points}" fill="none" stroke="#2563eb" '
        f'stroke-width="2.5"/>'
    )

    # 네모 테두리
    f.raw(
        f'<rect x="{n(x0)}" y="{n(y0)}" width="{n(w)}" height="{n(h)}" '
        f'fill="none" stroke="#334155" stroke-width="1"/>'
    )

    # 아래 가운데 축 제목
    f.raw(
        f'<text x="{n(x0 + w / 2)}" y="{n(y0 + h + 32)}" font-size="13" '
        f'fill="#334155" text-anchor="middle">크라운을 돌린 각</text>'
    )

    # 왼쪽 위 그래프 제목
    f.raw(
        f'<text x="{n(x0)}" y="{n(y0 - 8)}" font-size="13" '
        f'fill="#334155" text-anchor="start">피니언이 크라운보다 몇 배 빠른가</text>'
    )

def mesh_view(f, cx, cy, s, a, title):
    """오른쪽에서 피니언 축을 따라 본 맞물림. 픽셀 (cx, cy) 가 접시 앞면"""
    f.at(cx, cy, s)
    f.path(box(-22, -3, 22, 0), *C_CROWN, 0.9)
    for q in teeth_side(a):
        if abs(q[2]) < 20:
            f.path(affinity.translate(q[0], 0.0, H_AX).intersection(box(-22, 0, 22, 20)), *C_TOOTH, 0.9)
    f.path(affinity.translate(rot(pinion_plan(), nominal(a)), 0.0, H_AX), *C_PIN, 0.9)
    f.path(circ(JR, (0.0, H_AX)), "#dbeafe", C_PIN[1], 0.8)
    f.text(cx, cy + 3 * s + 20, title, "s", "middle", px=True)


def draw_assembly():
    f = K.Fig(1240, 1240)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "파란 이름 = 꼬치 구멍. 노란색 = 크라운 기어, 파란색 = 피니언, 초록색 = 다리, 보라색 = 손잡이 원판, 주황색 = 받침판. 앞의 부품은 비치게 그렸어요.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    st = statics()
    f.path(K.D.man_plan(st["받침판"]), *C_BASE, 0.9)
    for g, c in crown_pics(VIEW):
        f.path(g, *c, 0.9)
    f.path(pin_pic(VIEW), *C_PIN, 0.9)
    f.path(K.D.man_plan(st["다리"]), *C_BR, 1.0, 0.35)
    for n in PINS:
        f.path(K.D.man_plan(st[n]), *SKC, 0.8, 0.9)
    mv = movers(VIEW)
    f.path(K.D.man_plan(mv["손잡이 원판"]), *C_CRK, 1.0, 0.4)
    f.path(K.D.man_plan(mv["멈춤 꼬치"]), *SKC, 0.8, 0.8)
    f.path(circ(R_PO, S), *C_BASE, 0.9)
    hx = polar(R_H, VIEW + KA, S)
    f.path(circ(HAN_R, hx), *C_HAN, 1.0)
    for h in H_ANCH + (H_S,):
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    f.label(*polar(R_H, VIEW + KA, S), -92, 100, "손잡이", "middle")
    f.label(*(affinity.translate(rot(Point(ECC + RC * math.cos(1.75), RC * math.sin(1.75)), VIEW), *S).coords[0]), -62, 167, "크라운 기어의 이", "middle")
    f.label(S[0] + 53, S[1] + 5, 22, 167, "피니언(다리 속)", "middle")
    f.label(S[0] + 60, S[1] + 12, 60, 162, "다리", "middle")
    f.label(S[0] + X_F0 + 2, S[1] - 7, 96, 74, "깃발 원판", "middle")
    f.label(S[0] + X_PIN[0], S[1] - 19, 46, 48, "가로 꼬치", "middle")
    f.label(*(affinity.translate(rot(Point(MARK.centroid.x, 0), VIEW), *S).coords[0]), -14, 156, "표시 홈", "middle")
    f.arc_arrow(*S, 57, 215, 260)
    f.text(850, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(880, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(90.0)
    for n, (c, e) in (("받침판", C_BASE), ("크라운", C_CROWN), ("손잡이 원판", C_CRK), ("다리", C_BR), ("피니언", C_PIN), *((n, SKC) for n in PINS)):
        f.path(side_proj(d[n]), c, e, 0.9, 0.8)
    f.label(3, 44, 30, 26, "받침판", "start")
    f.label((D0 + D1) / 2, S[1] + 54, 30, 176, "크라운 기어의 접시", "start")
    f.label(Z_CV - 2, S[1] + 12, 46, 152, "다리", "start")
    f.label(Z_AX + 4, S[1] + 9, 40, 164, "피니언의 깃발 원판", "start")
    f.label(HTOP - 3, S[1] - R_H, 66, 52, "손잡이", "start")
    f.text(20, 690, "이가 물린 곳을 피니언 쪽에서 본 모습(아래가 접시)", "t", "start", px=True)
    for i, (a, tx) in enumerate(((0.0, "① 먼 이가 물림: 빠름"), (60.0, "② 비스듬히 물림"), (120.0, "③ 가까워지는 중"), (180.0, "④ 가까운 이가 물림: 느림"))):
        mesh_view(f, 165 + 303 * i, 865, 5.6, a, tx)
    draw_speed(f, 90, 960, 1000, 190, lambda t: float(rho(t)) / R_PIT)
    K.notes(f, 1215, [f"● 크라운이 두 바퀴 도는 동안이에요. 표시 홈이 피니언 쪽을 보면 {V_HI:.1f}배, 반대쪽을 보면 {V_LO:.1f}배 빨라요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 1010)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def put(m, cx, cy, s, title, lines=(), step=2.1):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 12, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        z = b[2] + 1.1
        while z <= b[5] - 0.2 + 1e-9:
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
            z += step
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, ln in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 15 * i, ln, "s", "middle", px=True)
    put(base_make(), 265, 270, 2.2, "받침판", [f"기둥 지름 {2 * R_PO:g}, 높이 {Z_PO:g}. 얇은 판 두께 {Z_PL:g}, 두꺼운 곳 {Z_TH:g}"])
    put(crown_make(), 700, 260, 2.4, "크라운 기어", [f"이 {NC}개, 이의 높이 {H_T:.1f}. 접시 지름 {2 * R_DISC:.0f}, 두께 {D1 - D0:g}. 둘레판 지름 {2 * R_SWEEP:.0f}, 두께 {Z_FL - D0:g}", f"통은 높이 {Z_SL - D0:.1f}, 가운데 구멍 지름 {2 * RP_:.1f}"], 4.2)
    put(crank_make(), 1050, 260, 2.4, "손잡이 원판", [f"두께 {Z_P1 - Z_P0:g}. 손잡이는 축에서 {R_H:g}, 지름 {2 * HAN_R:g}"], 4.2)
    put(bridge_make(), 330, 730, 3.4, "다리", [f"높이 {Z_CV - Z_PL:.1f}. 긴 홈의 폭 {SLIT:g}, 고리 안지름 {2 * R_RI:.1f}"])
    put(pinion_make(), 1050, 680, 4.4, "피니언(세워 뽑음)", ["", "위에서 본 모습"], 8.0)
    XM = (X_J0 + X_F0 + FLAG_T) / 2
    g.at(740, 690, 3.0)
    g.printed(affinity.rotate(K.D.man_plan(pinion_local()), 90, origin=(XM, 0)).buffer(0), 1.0)
    g.text(740 + XM * 3.0, 690 + 35 * 3.0 + 44, f"피니언을 옆에서 본 모습: 길이 {X_F0 + FLAG_T - X_J0:.0f}, 이 {NP}개, 이끝 지름 {2 * R_TIP:.1f}", "s", "middle", px=True)
    K.notes(g, 960, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, pegs, st, mv = GUIDE["steps"], list(H_ANCH), statics(), movers(START)
    P = K.D.man_plan
    base, crown = [P(st["받침판"]), circ(R_PO, S)], [g for g, _ in crown_pics(START)[:5]]
    pin, br, pins = [pin_pic(START)], [P(st["다리"])], [P(st[n]) for n in PINS]
    crk, cot = [P(mv["손잡이 원판"]), circ(HAN_R, polar(R_H, KA, S))], [P(mv["멈춤 꼬치"])]
    up = lambda x, y0, y1: (S[0] + x, S[1] + y0, S[0] + x, S[1] + y1)   # noqa: E731
    back = affinity.translate(K.D.man_slice(bridge_local(), Z_AX), *S)
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=pegs + [H_S]),
        dict(cap=T[2], new=crown, old=base, sk_old=pegs),
        dict(cap=T[3], new=pin, old=[back], arrows=[(S[0] + 112, S[1], S[0] + 90, S[1])]),
        dict(cap=T[4], new=br + pins, old=base + crown + pin, sk_old=pegs, arrows=[up(x, 62, 24) for x in X_PIN]),
        dict(cap=T[5], new=crk, old=base + crown + br + pins, sk_old=pegs,
             stack=[("뒤판", K.BOARD_T, "board"), ("받침판", Z_PL, "old"), ("크라운", D1 - Z_PL, "old"), ("다리", Z_CV - D1, "old"), ("손잡이 원판", Z_HB - Z_CV, "new")], rod=False, stack_title="옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[6], new=cot, old=base + crown + br + pins + crk, sk_old=pegs, arrows=[up(COT_X, 52, 16)]),
        dict(cap=T[7], old=base + crown + br + pins + crk + cot, sk_old=pegs, spin=[(*S, 57, 215, 260)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름).", "모두 앞에서 본 모습이에요. 넷째 칸은 다리 속이 보이게 앞면을 잘라 냈어요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(START), statics()
    pr = lambda f_, m: dict(kind="print", file=f"219-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda ln, at, m: dict(kind="skewer", len=ln, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_PEG, h, st[n]) for h, n in PEGS.items()] + [sk(SK_CEN, H_S, st["가운데 꼬치"])]),
        dict(text=T[2], add=[pr("crown", mv["크라운"])]),
        dict(text=T[3], add=[pr("pinion", mv["피니언"])]),
        dict(text=T[4], add=[pr("bridge", st["다리"])] + [sk(SK_PIN, "다리", st[n]) for n in PINS]),
        dict(text=T[5], add=[pr("crank", mv["손잡이 원판"])]),
        dict(text=T[6], add=[sk(SK_COT, "손잡이 통", mv["멈춤 꼬치"])]),
        dict(text=T[7], add=[]),
    ])
