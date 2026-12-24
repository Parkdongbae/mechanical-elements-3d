# 226 속도를 두 배로 하는 기어 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m226.ts, 키트 src/mm507/kit/k226.ts(K226), 설계표 docs/mm507-sheets/226.md.
# 원문: 지름과 이의 수가 같은 베벨 기어 여섯 개로 빠르기를 두 배로 만든다. 축 B 의 기어가 축 F 의 기어, 그리고 F 에 헐겁게 끼운 속 빈 축 C 의 기어와 물린다. 틀 A 는 F 와 함께 돌며 기어 D 를 데려가고, E 는 F 에 헐겁고 D 와 물린다.
#
# 원본과 같은 것: 같은 베벨 기어 여섯(45도, 이의 수가 서로 같음), 이어진 차례, 손잡이 1 바퀴에 틀 -1, 속 빈 기어 +1, 바늘 -3 바퀴(틀에서 본 바늘은 2 바퀴).
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 이 20 을 14 로, 이끝의 길이를 미는 쪽은 길고 밀리는 쪽은 짧게, 틀을 큰 원판·두 팔·가운데 토막·긴 꼬치로 나눔, 상자와 덮개, 손잡이.
# 이 맞물림: 이의 옆면은 꼭짓점을 둘러싼 공(구면)에서 정한 반각 half_table. 두 이가 닿기까지 남은 각은 자리마다 mesh_run 으로 셈하고 실제 입체와 맞춰 봄(solid_agree).
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0). 가로축은 y = YF, z = ZC. 도는 부품은 기어의 꼭짓점(X2 또는 X1)을 원점으로 만들고 solids0 에서 옮김.
# 각: be = 손잡이가 돈 각(도, 위에서 보아 시계 반대 +). 틀은 가로축 둘레로 -be, 속 빈 기어 +be, 바늘 -3be, 유성 기어는 틀에 대해 -2be. PSI0 = 처음에 유성 기어가 향하는 쪽(앞).
import io
import itertools
import json
import math
import os
import re
import subprocess
import sys
import threading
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

NO = 226
NAME = "속도를 두 배로 하는 기어"
MODEL = "m226"
DEG = math.pi / 180
TAU = 2 * math.pi
C45 = math.sqrt(0.5)

# ═════════════════ 자리 ═════════════════
YF, ZC = 108.0, 35.5                               # 가로축의 높이와 앞뒤 자리
X2, X1 = -30.5, 43.5                               # 두 꼭짓점: 틀 안(바늘 기어·유성 기어·속 빈 기어), 손잡이 쪽(속 빈 기어·손잡이 기어·틀 기어)
RATIO_F, RATIO_C, RATIO_E = -1.0, 1.0, -3.0        # 손잡이 1 에 대한 틀·속 빈 기어·바늘(차동 식 E = 2F - C)

# ═════════════════ 이(여섯 기어가 모두 같음) ═════════════════
Z, MOD, PA = 14, 44 / 14, 11.0                      # 이 수, 큰 끝 모듈, 압력각
FACE = 7.7
R = Z * MOD / 2                                    # 피치 반지름
S1 = R / C45                                       # 원뿔 거리
S0 = S1 - FACE                                      # 이의 작은 끝
TIPS = dict(B=(2.3, 0.0), Q=(0.05, 0.0), C=(1.9, 0.1), D=(0.6, -0.1), E=(1.0, 0.1))      # 종류마다 (이끝 높이, 한쪽마다 두껍게 한 양): 미는 기어는 이끝이 길고 밀리는 기어는 짧음(이가 만나러 갈 때의 빡빡함을 줄임)
AD, DE = 2.3, 3.05                                  # 피치 원뿔에서 이끝·이뿌리까지(이 길이 내내 고름: 이끝이 정확히 45도 비탈이라 받침 없이 뽑힘)
SIDE = 0.36                                        # 이 옆을 한쪽마다 얇게 한 양(물리는 두 이 사이는 이 두 배)
CLR = 0.75                                         # 이끝과 짝의 골 바닥 사이
MATE = dict(B="Q", Q="B", C="D", D="C", E="D")      # 맞물리는 짝(이끝이 가장 긴 쪽)
ad_ = lambda k: TIPS[k][0]                         # noqa: E731
a0_ = lambda k: (S0 - ad_(k)) * C45                # noqa: E731  작은 끝 면(꼭짓점에서 축을 따라)
de_ = lambda k: TIPS[MATE[k]][0] + CLR             # noqa: E731
A0 = (S0 - AD) * C45                               # 작은 끝 면(꼭짓점에서 축을 따라)
AR, RR_ = (S1 + DE) * C45, (S1 - DE) * C45         # 큰 끝 이뿌리의 축 자리와 반지름
AT, RT_ = (S1 - AD) * C45, (S1 + AD) * C45         # 큰 끝 이끝의 축 자리와 반지름
R_IN = (S0 - DE) * C45                             # 작은 끝 이뿌리 반지름(가운데를 채운 통)
AB = AR + 3.0                                      # 등의 도드라진 테(문지르는 곳). 평평한 등은 이보다 낮음
AB_B = (S1 + de_("B")) * C45 + 1.4                  # 손잡이 기어의 등(낮출수록 탑의 받침이 길어짐)
BOSS = 0.5                                         # 테의 높이

# ═════════════════ 축과 받침 ═════════════════
CS, AX = 0.2, 0.3                                  # 도는 구멍 한쪽 틈, 앞뒤(축 방향) 틈
R_F, R_FB = 6.0, 2.2                               # 틀 축과 그 속 구멍
R_CJ, R_FJ, R_NK, R_E = 8.3, 6.1, 7.0, 4.7         # 속 빈 기어의 목, 틀 기어의 목, 틀의 목, 바늘 축
WEB_G = 0.5                                        # 속 빈 기어의 목과 가운데 벽 사이(닿지 않게 넉넉히: 긴 축이 받침)
R_B, R_BB = 7.8, 4.2                               # 손잡이 축과 속 구멍
cone_a = lambda r: AR + RR_ + 0.2 - r                    # noqa: E731  큰 끝에서 이어진 45도 뒷비탈이 반지름 r 이 되는 축 자리
HUB_R = 12.0                                       # 틀 가운데 통
X_HB = X2 - AB - AX                                # 틀 통의 오른쪽 면(바늘 기어의 등)
X_NK = X_HB - 13.5 - (HUB_R - R_NK)                # 틀의 목이 끝나는 곳
ARM_I, ARM_O, ARM_W = AB + AX + BOSS, 33.2, 14.0          # 틀의 팔(축에서 안쪽·바깥쪽), 너비
R_SW = ARM_O                                       # 틀이 쓸고 가는 반지름(팔의 바깥면은 가로축을 두르는 둥근 면)
XA = X_NK - AX                                     # 왼쪽 받침의 안쪽 면
LB, RB = 14.0, 13.0                                # 왼쪽·오른쪽 받침 길이
XL = XA - LB
DIAL_R, DIAL_T, PTR_R, PTR_T, PTR_H = 20.0, 4.4, 11.0, 4.0, 13.0
XD = XL - AX - DIAL_T                              # 틀 원판의 바깥 면
XP_ = XD - 0.4                                     # 바늘 원판의 안쪽 면
XW0, XW1 = X2 + AB + AX, X1 - cone_a(R_CJ) - AX + 0.3    # 가운데 받침(오른쪽 면은 비탈과 WEB_G 만큼 더 떨어져 있음)
XC = X1 + cone_a(R_FJ) + AX
XR = XC + RB
FD_R, FD_T = 18.0, 5.0                             # 틀 축 오른쪽 끝 원판
COT_E = 15
PTR_C = 4.6                                        # 바늘 멈춤 꼬치: 원판에서 거리
R_EB = 1.2                                         # 바늘 축 속 구멍(벽을 늘림)
R_TE, R_TC, R_TD, R_TB = 6.2, 9.9, 3.7, 9.4        # 축 방향으로 문지르는 테의 바깥 반지름: 바늘 기어, 속 빈 기어, 유성 기어(틀의 팔에 붙은 테), 손잡이 원판(탑 위의 테)

# ═════════════════ 손잡이(높이는 가로축에서 잰 값) ═════════════════
LIFT = 8.0                                         # 가로축을 넣을 때 손잡이 기어를 들어 올리는 높이
V_TB, V_TT = AB_B + LIFT + 0.3, 173.2 - YF           # 탑의 아래, 위
R_H, HAN_R = 38.0, 6.3
V_D0, V_D1, V_HB = V_TT + BOSS + 0.3, V_TT + 6.8, V_TT + 15.8      # 손잡이 원판, 통 끝
V_TOP = K.BOARD_Y[1] - YF + 13.7 + 15.0            # 손잡이 끝
R_CR, R_HUB = 44.4, 11.4
V_COT, COT_B = V_D1 + 3.3, 20
V_LK, D_LK, SK_LK = 41.7, 6.5 + K.SKEWER_D / 2, 30            # 잠금 꼬치의 높이, 축에서 거리(뒤쪽), 길이
G_R = D_LK - K.SKEWER_D / 2 - 0.15                 # 축 둘레 홈의 바닥 반지름

# ═════════════════ 상자 ═════════════════
HC, WT, PT = 35.3, 3.0, 4.0                        # 속 반높이, 옆벽, 뒤판에 닿는 판
VF = 46.0                                          # 판의 반높이
Z_SP = ZC + 0.2                                    # 덮개가 시작하는 높이
Z_IN = ZC + R_SW + 0.9                             # 덮개 앞벽의 안쪽 면
Z_FR = Z_IN + 9.7
RIB = 5.5                                          # 굵은 세로 살
SLIT, BAR, BAR_H = 6.6, 2.2, 8.0                   # 들여다보는 홈, 가는 살의 폭과 두께
SK_BACK, SK_PEG, SK_CV, SK_AX = -8.0, 15, 25, 60
PAD_R, Z_PAD = 6.0, 7.2
H_ANCH = ("A15", "F15", "L15", "R15", "T15", "U15", "A5", "A4", "F4", "T4", "U4")
LUGS = ((-55.0, 1), (72.0, 1), (2.0, -1))      # 덮개를 잠그는 고리(가로 자리, 위·아래)
LUG, TON, LG = 5.0, 8.0, 0.3
V_LG, Z_LG = HC + WT + 5.4, ZC - 6.0               # 고리 꼬치의 자리

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
RHO = 1.24e-3
WALL = 1.6                                         # 벽 네 겹


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=48):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, n=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((0.0, 0.0, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def rev(pts, n=96):
    """(반지름, 높이) 윤곽을 돌린 입체"""
    return mf.Manifold.revolve(mf.CrossSection([pts]), n)


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def tf(m, rows):
    return m.transform(np.array(rows, float))


to_xp = lambda m, x=0.0: tf(m, [[0, 0, 1, x], [1, 0, 0, 0], [0, 1, 0, 0]])       # noqa: E731  축(높이)이 +x 로, 가로가 +y 로
to_xm = lambda m, x=0.0: tf(m, [[0, 0, -1, x], [1, 0, 0, 0], [0, -1, 0, 0]])     # noqa: E731  축이 -x 로
to_y = lambda m, x=0.0: tf(m, [[1, 0, 0, x], [0, 0, 1, 0], [0, -1, 0, 0]])       # noqa: E731  축이 +y 로
yprism = lambda g, y0, y1: tf(K.prism(g, y0, y1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])      # noqa: E731  (x, z) 모양을 y 로 세움
xprism = lambda g, x0, x1: tf(K.prism(g, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])      # noqa: E731  (y, z) 모양을 x 로 세움
at_c = lambda m: m.translate((0.0, YF, ZC))                                      # noqa: E731  가로축 좌표 → 조립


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


def tear(r, c=(0.0, 0.0), up=1, n=24):
    """가로 구멍의 단면: 지붕이 45도인 물방울"""
    q = r / math.sqrt(2) + 0.02
    return affinity.translate(circ(r, n=n).union(Polygon([(-q, up * q), (0.0, up * r * 1.43), (q, up * q), (0.0, 0.0)])), *c)


# ═════════════════ 이의 모양(꼭짓점을 가운데로 한 공 위에서) ═════════════════
# 이 옆면은 꼭짓점을 지나는 곧은 선들로 된 면: 축에서 벌어진 각 d 에서 이의 반각 half(d) 하나로 정해짐. 이끝·이뿌리·양 끝은 그 면을 자르기만 함.
def _inv_half(d):
    """뒷원뿔에 편 평기어의 인벌류트를 옮긴 반각(라디안)"""
    rv, al = R / C45, PA * DEG
    rb, r = rv * math.cos(al), rv + S1 * np.tan(np.asarray(d, float) - math.pi / 4)
    inv = lambda c: np.tan(np.arccos(np.clip(c, -1, 1))) - np.arccos(np.clip(c, -1, 1))   # noqa: E731
    return (math.pi * MOD / 2 / (2 * rv) + inv(math.cos(al)) - inv(rb / np.maximum(r, rb))) / C45


def to_mate(P):
    """축이 z 인 기어의 점을 직각으로 물리는 짝의 좌표로(짝의 축 = 이 기어의 x, 짝의 x = 이 기어의 z)"""
    return np.stack([P[..., 2], -P[..., 1], P[..., 0]], -1)


@lru_cache(None)
def half_table(kd):
    """축에서 벌어진 각마다의 반각: 인벌류트에서, 짝의 이(틈 없이, 이끝까지)가 물려 지나가는 자리를 뺀 것"""
    d = np.linspace(math.pi / 4 - math.atan((de_(kd) + 0.4) / S0), math.pi / 4 + math.atan((ad_(kd) + 0.4) / S0), 241)
    h, w = _inv_half(d), np.zeros(len(d))
    dm = np.linspace(math.pi / 4 - 0.2, math.pi / 4 + math.atan(ad_(MATE[kd]) / S0), 160)
    hm = _inv_half(dm)
    for u in np.linspace(-1.3, 1.3, 1041) * TAU / Z:
        for s in (1, -1):
            t = u + s * hm
            q = to_mate(np.stack([np.sin(dm) * np.cos(t), np.sin(dm) * np.sin(t), np.cos(dm)], -1))
            dq, tq = np.arccos(np.clip(q[:, 2], -1, 1)), np.arctan2(q[:, 1], q[:, 0]) + u
            k = np.round((dq - d[0]) / (d[1] - d[0])).astype(int)
            ok = (k >= 0) & (k < len(d)) & (dq < math.pi / 4)
            np.maximum.at(w, k[ok], np.abs(tq[ok]))
    g = np.where(w > 0, math.pi / Z - w, 9.0)
    return d, np.minimum(h, g)


def half(kd, s, n, g=0.0):
    """피치 원뿔을 따라 s, 거기서 바깥으로 n 인 자리의 이 반각(라디안). g = 한쪽으로 통통한 양"""
    d, h = half_table(kd)
    a, rho = math.pi / 4 + np.arctan2(n, s), np.hypot(s, n)
    sl = np.gradient(h, d)
    k = np.interp(a, d, sl) * np.sin(a)
    return np.interp(a, d, h) - (SIDE - g - TIPS[kd][1]) * np.sqrt(1 + np.minimum(k * k, 4.0)) / (rho * np.sin(a))


@lru_cache(None)
def teeth(kd):
    """베벨 기어의 이와 속(꼭짓점이 원점, 축 +z, 이 하나의 가운데가 +x)"""
    ad, de = ad_(kd), de_(kd)
    ns, ss = np.concatenate([np.linspace(-de, ad, 17)]), np.linspace(S0, S1, 6)
    ring = []
    for s in ss:
        h, row = half(kd, s, ns), []
        h = np.maximum.accumulate(h[::-1])[::-1] + np.linspace(8e-4, 0.0, len(ns))     # 이뿌리 쪽이 안으로 패지 않게 메움(0.1 mm 안쪽): 끝 면이 접히지 않음
        for i in range(Z):
            c = TAU * i / Z
            row += [(n, c - a) for n, a in zip(ns, h)] + [(ad, c - h[-1] * q) for q in (0.5, 0.0, -0.5)] + [(n, c + a) for n, a in zip(ns[::-1], h[::-1])]
            row += [(-de, c + h[0] + (TAU / Z - 2 * h[0]) * q) for q in (0.2, 0.4, 0.6, 0.8)]
        ring.append([((s + n) * C45 * math.cos(t), (s + n) * C45 * math.sin(t), (s - n) * C45) for n, t in row])
    N, V = len(ring[0]), [p for q in ring for p in q]
    for k, s in ((0, S0), (-1, S1)):
        V += [((s - de - 0.9) * C45 * math.cos(math.atan2(p[1], p[0])), (s - de - 0.9) * C45 * math.sin(math.atan2(p[1], p[0])), (s + de + 0.9) * C45) for p in ring[k]]
    M = len(ss)
    V += [(0.0, 0.0, (S0 + de + 0.9) * C45), (0.0, 0.0, (S1 + de + 0.9) * C45)]
    F = []
    for i in range(N):
        j = (i + 1) % N
        for k in range(M - 1):
            F += [(k * N + i, k * N + j, (k + 1) * N + j), (k * N + i, (k + 1) * N + j, (k + 1) * N + i)]
        a, b, e = M * N, (M + 1) * N, (M - 1) * N
        F += [(i, a + j, j), (i, a + i, a + j), (e + i, e + j, b + j), (e + i, b + j, b + i), (a + i, (M + 2) * N, a + j), (b + i, b + j, (M + 2) * N + 1)]
    F = np.array(F, np.uint32)
    for q in (F, F[:, ::-1].copy()):
        m = mf.Manifold(mf.Mesh(vert_properties=np.array(V, np.float32), tri_verts=q))
        if not m.is_empty() and m.volume() > 0:
            return m
    raise RuntimeError("이 입체가 안 만들어짐")


def gear(kd, flat=1.0, r_end=0.0, ab=AB):
    """기어 한 개: 이, 가운데를 채운 통, 평평한 등(flat 이 1 보다 크면 그 반지름의 도드라진 테) 또는 반지름 r_end 까지 45도로 줄어드는 등"""
    AR, RR_ = (S1 + de_(kd)) * C45, (S1 - de_(kd)) * C45 - 0.3
    m = teeth(kd) + _cyl((S0 - de_(kd)) * C45 + 0.15, a0_(kd), AR + 0.5, n=120)
    if flat:
        m += _cyl(RR_, AR - 0.05, ab - (BOSS if flat > 1 else 0.0), n=120)
        return m + _cone(flat + BOSS, flat, ab - BOSS - 0.01, ab) if flat > 1 else m
    r = RR_ + 0.3                                    # 이뿌리의 모서리
    return m + rev([(0.0, AR - 0.5), (r - 0.6, AR - 0.5), (r + 0.2, AR), (r_end - 0.6, cone_a(r_end - 0.6)), (0.0, cone_a(r_end - 0.6))], 120)


HP = 180.0 / Z                                     # 이 반 칸


# ═════════════════ 도는 부품(각자의 축이 높이, 꼭짓점이 원점) ═════════════════
@lru_cache(None)
def knob_gear_local():
    """손잡이 기어 + 세로축"""
    m = gear("B", ab=AB_B) + _cyl(R_B, AB_B - 0.5, V_HB - 0.4)
    q = K.SKEWER_D / 2
    g, on = q + 0.15, lambda t: (D_LK - g * math.cos(t), V_LK + g * math.sin(t))      # noqa: E731  잠금 꼬치가 걸리는 둘레 홈: 꼬치를 따라 둥긂(지붕은 45도까지만)
    arc = [on(t) for t in np.linspace(-1.2, math.pi / 4, 14)]
    m -= rev([(R_B + 2, arc[0][1]), (R_B + 2, arc[-1][1] + R_B + 2 - arc[-1][0])] + arc[::-1])
    m -= _cyl(R_BB, A0 - 1, V_HB + 1, n=48)
    return m - to_cross(V_COT)


def to_cross(a, up=1):
    """축을 가로지르는(x 쪽) 구멍. up = 뽑을 때 위가 축의 어느 쪽인가"""
    return tf(K.prism(tear(K.FIT_D / 2, up=up), -40.0, 40.0), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, a]])


@lru_cache(None)
def crank_local():
    """손잡이 원판(세로축 좌표). 손잡이는 +x 쪽"""
    m = _cyl(R_CR, V_D0, V_D1, n=128) + _cyl(R_HUB, V_D1 - 0.5, V_HB) + _cyl(HAN_R, V_D1 - 0.5, V_TOP - 1.0, R_H, 0.0) + mf.Manifold.cylinder(1.0, HAN_R, HAN_R - 1.0, 96).translate((R_H, 0.0, V_TOP - 1.001))
    return m - _cyl(R_B + 0.12, V_D0 - 1, V_HB + 1) - (to_cross(V_COT) ^ _cyl(R_HUB + 1, V_D0, V_HB + 1))


@lru_cache(None)
def needle_gear_local():
    """바늘 기어 + 가는 축(-x 로 뻗음)"""
    end = X2 - XP_ + PTR_H
    m = gear("E", R_TE) + _cyl(R_E, AB - 0.5, end - 0.3) - _cyl(R_EB, 0.0, end + 1, n=32)
    return m - to_cross(X2 - XP_ + PTR_T + PTR_C)


@lru_cache(None)
def pointer_local():
    """바늘 원판(바늘 기어와 같은 좌표). 표시 화살이 +y(로컬)"""
    a = X2 - XP_
    m = _cyl(PTR_R, a, a + PTR_T, n=120) + _cyl(9.0, a + PTR_T - 0.5, a + PTR_H)
    m -= K.prism(box(-1.6, PTR_R - 2.2, 1.6, PTR_R + 1), a - 1, a + PTR_T + 1).rotate((0, 0, HP))
    m -= _cyl(R_E + 0.1, a - 1, a + PTR_H + 1)
    return m - (to_cross(a + PTR_T + PTR_C) ^ _cyl(12.0, a, a + PTR_H + 1))


@lru_cache(None)
def planet_local():
    """유성 기어"""
    m = gear("D")
    m += _cyl(R_DH, a0_("D") - L_DH, a0_("D") + 0.5)         # 안쪽으로 긴 통: 꼬치를 길게 잡아 덜 기울고 덜 뻑뻑함
    return m - _cyl(K.TURN_D / 2, 0.0, 40.0, n=64)


@lru_cache(None)
def sleeve_local():
    """속 빈 기어(두 기어 한 몸). 꼭짓점 X2 가 원점, 축 +x"""
    L = X1 - X2
    b = tf(gear("Q", 0.0, R_CJ), [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, L]]).rotate((0, 0, C_PH))
    return gear("C", R_TC) + b + _cyl(R_CJ, AB - 0.5, L - cone_a(R_CJ) + 0.5) - _cyl(R_F + CS, 0.0, L)


R_DH, L_DH = 9.0, 6.0                              # 유성 기어 안쪽 통의 반지름, 길이
R_BL, R_BT = 9.5, 6.0                              # 가운데 토막: 몸통, 꼬리
BL_T, BL_B = a0_("D") - L_DH - 0.4, ARM_I - BOSS - 0.2           # 토막의 위(유성 기어 바로 밑), 아래(건너편 팔 바로 앞)


@lru_cache(None)
def block_local():
    """가운데 토막(긴 축을 틀 꼬치에 단단히 이어 줌). 꼭짓점이 원점, 유성 기어가 +z, 긴 축이 x"""
    m = rev([(0.0, -BL_B), (R_BT, -BL_B), (R_BT, -R_BL - (R_BL - R_BT)), (R_BL, -R_BL), (R_BL, BL_T), (0.0, BL_T)])
    m -= tf(K.prism(tear(R_F + 0.1, up=-1), -20.0, 20.0), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])
    return m - _cyl(K.FIT_D / 2, -40.0, 40.0, n=64)


PSI0 = 90.0                                        # 손잡이 각 0 에서 유성 기어가 향하는 쪽(가로축 둘레, 위가 0, 앞이 90도)
C_PH = -PSI0                                       # 속 빈 기어의 두 기어가 서로 돌아간 각


@lru_cache(None)
def frame_shaft_local():
    """틀 기어 + 긴 축 + 오른쪽 원판. 꼭짓점 X1 이 원점, 축 +x. 이 하나가 +y(로컬 x)"""
    m = gear("Q", 0.0, R_FJ) + _cyl(R_FJ, cone_a(R_FJ) - 0.2, XR - X1 + 1.0) + _cyl(FD_R, XR - X1 + 0.4, XR - X1 + 0.4 + FD_T, n=120)
    m += _cyl(R_F, X2 - 7.0 - X1, a0_("Q") + 1.0)
    m -= K.prism(box(FD_R - 3.5, -1.6, FD_R + 1, 1.6), XR - X1, XR - X1 + FD_T + 1).rotate((0, 0, F_MARK))
    m -= _cyl(R_FB, X2 - 8.0 - X1, XR - X1 + FD_T + 1, n=48)
    return m - to_cross(X2 - X1, -1).rotate((0, 0, F_PIN))


F_PIN = PSI0 - HP                                  # 축의 가로 구멍이 이에 대해 돌아간 각
F_MARK = -HP       # 표시 홈이 처음에 위를 보게


@lru_cache(None)
def frame_local():
    """틀(원판·목·통·두 팔). 꼭짓점 X2 가 원점, 축 -x. 팔은 로컬 x 쪽 둘"""
    a = lambda x: X2 - x   # noqa: E731
    m = _cyl(DIAL_R, a(XL - AX), a(XD), n=120) + _cyl(R_NK, a(X_NK) - 0.2, a(XL - AX) + 0.5)
    m += rev([(0.0, a(X_HB)), (HUB_R, a(X_HB)), (HUB_R, a(X_NK) - (HUB_R - R_NK)), (R_NK, a(X_NK)), (0.0, a(X_NK))])
    k = a(X_NK) + R_NK                              # 45도 비탈: 축 자리 + 반지름
    p = Polygon([(R_NK - 0.5, k - R_NK), (R_NK, k - R_NK), (ARM_O, k - ARM_O), (ARM_O, -6.5), (ARM_I, -6.5), (ARM_I, AT + 1.5), (RR_ + 1.0, AB + 0.3), (R_NK - 0.5, AB + 0.3)])
    for s in (1, -1):
        m += yprism(affinity.scale(p, s, 1, origin=(0, 0)), -ARM_W / 2, ARM_W / 2) ^ rev([(0.0, -10.0), (k + 10.0, -10.0), (0.0, k)]) ^ _cyl(R_SW, -10.0, k + 1.0)
    for s in (90.0, -90.0):                         # 유성 기어의 등이 닿는 테
        m += _cone(R_TD + BOSS + 0.02, R_TD, 0.0, BOSS + 0.02).rotate((0.0, -s, 0.0)).translate((ARM_I * s / 90 + 0.02 * s / 90, 0.0, 0.0))
    m -= _cyl(R_E + CS, 0.0, 90.0)
    m -= K.prism(box(-2.2, DIAL_R - 4.0, 2.2, DIAL_R + 1), a(XL), a(XD) + 1)          # 표시 홈(처음에 위를 봄)
    return m - to_cross(0.0, -1)


# ═════════════════ 받침 상자와 덮개(x 는 그대로, y 는 가로축에서 잰 높이, z 는 뒤판에서) ═════════════════
def bore_x(r, x0, x1, half_only=0):
    """가로축을 두르는 구멍"""
    return tf(_cyl(r, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, ZC]])


PIL = 13.0                                         # 가로축을 받치는 기둥의 반폭
BLOCKS = ((XL, XA, R_NK), (XW0, XW1, R_CJ), (XC, XR, R_FJ))
T_W = 13.0                                         # 탑의 반폭
Z_TW = ZC + R_B + CS + 5.6                          # 탑의 앞면
WIN_X = ((XA + 3.0, XW0 - 3.0), (XW1 + 3.0, XC - 3.0))


def pegs_rel():
    return [(K.hole(h)[0], K.hole(h)[1] - YF) for h in H_ANCH]


@lru_cache(None)
def base_plan():
    """받침 상자에서 뒤판에 닿는 판의 윤곽"""
    g = box(XL, -HC - WT, XR, HC + WT)
    for p in pegs_rel():
        s = 1 if p[1] > 0 else -1
        g = g.union(LineString([(min(max(p[0], XL + 8.0), XR - 8.0), s * (HC - 4.0)), p]).buffer(PAD_R + 1.5, 24))
    for x, s in LUGS:
        w = LUG + LG + TON / 2
        g = g.union(box(x - w, min(0, s * (V_LG + 4.6)), x + w, max(0, s * (V_LG + 4.6))))
    g = g.union(box(X1 - T_W, 0, X1 + T_W, V_TT))
    return _big(g.buffer(3.0).buffer(-3.0)).simplify(0.01)


@lru_cache(None)
def base_window():
    """판에서 틀이 지나가게 비운 창(뒤판이 막아 줌)"""
    h = math.sqrt((R_SW + 0.9) ** 2 - (ZC - PT) ** 2)
    return box(XA, -h - 1.0, XW0, h + 1.0)


def slots_y(x0, x1, z0, z1):
    """위아래 옆벽의 창(z 로 긴 홈, 뽑을 때 위쪽은 45도로 뾰족)"""
    n = max(1, int((x1 - x0 + 3.4) / (SLIT + 3.4)))
    p, out = (x1 - x0 + 3.4) / n, []
    for i in range(n):
        c = x0 + p * i + (p - 3.4) / 2
        out.append((c, z0, z1))
    return out


@lru_cache(None)
def base_local():
    e = 0.02                                         # 판의 테두리보다 살짝 들여서 면이 겹치지 않게(STL 이 새지 않음)
    m = K.prism(base_plan().difference(base_window()), 0.0, PT)
    for p in pegs_rel():
        m += _cyl(PAD_R, 0.0, Z_PAD, *p, 48)
    for s in (1, -1):
        m += bx(XL + e, XR - e, min(s * HC, s * (HC + WT - e)), max(s * HC, s * (HC + WT - e)), 1.0, ZC)
    for x0, x1 in ((XL + e, XL + 3.0), (XA - 3.0, XA), (XW0 + (XW1 - XW0) / 2 - 1.5, XW0 + (XW1 - XW0) / 2 + 1.5), (XC, XC + 3.0)):
        m += bx(x0, x1, -HC - 0.5, HC + 0.5, 1.0, ZC if x0 > XL + 1 else PT - 0.5)
    for x0, x1, r in BLOCKS:
        m += bx(max(x0, XL + e), min(x1, XR - e), -PIL, PIL, 1.0, ZC)
    m += bx(X1 - T_W, X1 + T_W, V_TB, V_TT, 0.0, Z_TW) - bx(X1 - 60, X1 + 60, V_TB - 1, HC + 0.0, ZC, 90)
    for x, s in LUGS:                                                                       # 덮개를 잠그는 고리 둘씩
        for q in (-1, 1):
            c = x + q * (TON / 2 + LG + LUG / 2)
            m += bx(c - LUG / 2, c + LUG / 2, min(s * (HC + 1), s * (V_LG + 4.6)), max(s * (HC + 1), s * (V_LG + 4.6)), 0.0, Z_LG + 5.6)
        m -= xprism(tear(K.FIT_D / 2, (s * V_LG, Z_LG)), x - 20, x + 20)
    for x0, x1, r in BLOCKS:
        m -= bore_x(r + (WEB_G if r == R_CJ else CS), x0 - 1, x1 + 1)
    m += to_y(_cone(R_TB + BOSS, R_TB, V_TT - 0.01, V_TT + BOSS), X1).translate((0.0, 0.0, ZC))
    m -= yprism(tear(R_B + CS, (X1, ZC)), V_TB - 1, V_TT + 1)                               # 탑의 세로 구멍
    m -= xprism(tear(K.FIT_D / 2, (V_LK, ZC - D_LK)), X1 - 30, X1 + 30) ^ bx(X1 - 30, X1 + 30, V_TB, V_TT, 5, Z_TW)
    for x0, x1 in WIN_X:
        for s in (1, -1):
            for c, z0, z1 in slots_y(x0, x1, PT + 4.0, ZC - 4.0):
                if s > 0 and abs(c - X1) < T_W + SLIT / 2 + 1 or any(abs(c - x) < TON / 2 + LG + LUG + SLIT / 2 + 0.5 and s == q for x, q in LUGS) or any(abs(c - p[0]) < 5 and s * p[1] > 0 for p in pegs_rel()):
                    continue
                h = SLIT / 2
                m -= yprism(Polygon([(c - h, z0), (c + h, z0), (c + h, z1 - h), (c, z1), (c - h, z1 - h)]), *sorted((s * (HC - 5), s * (HC + WT + 0.9))))
    for p in pegs_rel():
        m -= _cyl(K.FIT_D / 2, -1.0, Z_PAD + 1, *p, 64)
    m -= yprism(Polygon([(XL - 1.0, ZC - 3.0), (XL + 2.2, ZC), (XL - 1.0, ZC + 3.0)]), HC - 1.0, HC + WT + 1.0)      # 멈춰 있는 표시
    return m


RIB_X = (X2 - 12.0, X1)                            # 굵은 세로 살의 가운데: 바늘 기어 바로 오른쪽, 손잡이 축 앞(기어의 이를 안 가리는 자리)


@lru_cache(None)
def cover_front():
    """덮개 앞벽: 가는 살창(얇은 살은 가로, 굵은 살은 세로 하나씩)"""
    thin, cols = [], []
    k = int((2 * HC - 2.0 + BAR) / (SLIT + BAR))
    q = (2 * HC - 2.0 - SLIT) / (k - 1)
    for (x0, x1), xr in zip(((XA + 0.3, XW0 - 0.3), (XW1 + 0.3, XC - 0.3)), RIB_X):
        for a, b in ((x0, xr - RIB / 2), (xr + RIB / 2, x1)):
            cols.append((a, b))
            thin += [box(a, -HC + 1.0 + q * j, b, -HC + 1.0 + q * j + SLIT) for j in range(k)]
    return unary_union(thin), cols


@lru_cache(None)
def cover_local():
    m = bx(XL, XR, -HC - WT, HC + WT, Z_IN, Z_FR)
    holes, cols = cover_front()
    for x0, x1 in cols:                                                                     # 살창: 굵은 세로 살 사이는 BAR_H 로 얇게
        m -= bx(x0 - 0.03, x1 + 0.03, -HC + 0.97, HC - 0.97, Z_IN - 1, Z_FR - BAR_H)
    m -= K.prism(holes, Z_IN - 2, Z_FR + 1)
    for s in (1, -1):
        m += bx(XL, XR, min(s * HC, s * (HC + WT)), max(s * HC, s * (HC + WT)), Z_SP, Z_FR)
    for x0, x1 in ((XA - 3.0, XA), (XC, XC + 3.0)):
        m += bx(x0, x1, -HC - 0.5, HC + 0.5, Z_SP, Z_FR)
    for x0, x1, r in BLOCKS:
        m += bx(x0, x1, -PIL, PIL, Z_SP, Z_FR)
    for x, s in LUGS:
        z1 = Z_LG + 5.6 + 1.0
        p = Polygon([(HC + 1, z1 + 26.0), (HC + WT, z1 + 16.0), (V_LG + 4.6, z1 + 16.0 - (V_LG + 4.6 - HC - WT)), (V_LG + 4.6, Z_LG - 5.0), (HC + WT + 0.4, Z_LG - 5.0), (HC + WT + 0.4, Z_SP), (HC + 1, Z_SP)])
        m += xprism(affinity.scale(p, s, 1, origin=(0, 0)), x - TON / 2, x + TON / 2)
        m -= xprism(tear(K.FIT_D / 2, (s * V_LG, Z_LG), up=-1), x - 20, x + 20)
    for x0, x1, r in BLOCKS:
        m -= bore_x(r + (WEB_G if r == R_CJ else CS), x0 - 1, x1 + 1)
    m -= bx(X1 - T_W - 0.3, X1 + T_W + 0.3, HC - 0.01, V_TT, Z_SP - 1, Z_TW + 0.3)            # 탑 자리
    for x0, x1 in WIN_X:
        for s in (1, -1):
            for c, z0, z1 in slots_y(x0, x1, ZC + 5.0, Z_FR - 7.0):
                if any(abs(c - x) < TON / 2 + SLIT / 2 + 1.0 and s == q for x, q in LUGS):
                    continue
                if s > 0 and abs(c - X1) < T_W + SLIT / 2 + 1:
                    z0 = Z_TW + 3.5
                h = SLIT / 2
                m -= yprism(Polygon([(c - h, z1), (c + h, z1), (c + h, z0 + h), (c, z0), (c - h, z0 + h)]), *sorted((s * (HC - 5), s * (HC + WT + 1))))
    m -= yprism(Polygon([(XL - 1.0, ZC - 3.0), (XL + 2.2, ZC), (XL - 1.0, ZC + 3.0)]), HC - 1.0, HC + WT + 1.0)      # 멈춰 있는 표시
    return m


# ═════════════════ 조립 ═════════════════
to_a = lambda m: m.translate((0.0, YF, 0.0))        # noqa: E731
PEGS = {h: f"받침 꼬치 {h}" for h in H_ANCH}
LUGN = tuple(f"덮개 꼬치 {i + 1}" for i in range(len(LUGS)))


@lru_cache(None)
def board_solid():
    p = box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([circ(K.FIT_D / 2, q, 16) for q in K.all_holes()]))
    return K.prism(p, -K.BOARD_T, 0.0)


@lru_cache(None)
def statics():
    d = {"받침 상자": to_a(base_local()), "덮개": to_a(cover_local())}
    for h, n in PEGS.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_PEG)
    for (x, s), n in zip(LUGS, LUGN):
        d[n] = to_a(tf(_sk(0, 0, x - SK_CV / 2, x + SK_CV / 2), [[0, 0, 1, 0], [1, 0, 0, s * V_LG], [0, 1, 0, Z_LG]]))
    d["잠금 꼬치"] = to_a(tf(_sk(0, 0, X1 - SK_LK / 2, X1 + SK_LK / 2), [[0, 0, 1, 0], [1, 0, 0, V_LK], [0, 1, 0, ZC - D_LK]]))
    d["뒤판"] = board_solid()
    d["바닥판"] = mf.Manifold.cube((240.0, K.BASE_TOP, 96.0)).translate((-120.0, 0.0, -33.0)) - d["뒤판"]
    return d


def angles(be):
    """손잡이 각 be(도) → 틀·속 빈 기어·바늘이 돈 각, 유성 기어가 틀에 대해 돈 각"""
    return {"knob": be, "frame": -be, "sleeve": be, "needle": -3 * be, "planet": -2 * be}


GROUP = {"손잡이 기어": "knob", "손잡이 원판": "knob", "손잡이 멈춤 꼬치": "knob", "틀 기어": "frame", "틀": "frame", "틀 꼬치": "frame", "가운데 토막": "frame", "속 빈 기어": "sleeve", "바늘 기어": "needle", "바늘 원판": "needle", "바늘 멈춤 꼬치": "needle", "유성 기어": "planet"}


@lru_cache(None)
def solids0():
    """손잡이 각 0 의 자리(가로축이 x 축, 유성 기어는 틀이 위를 볼 때)"""
    rx = lambda m, a: m.rotate((a, 0.0, 0.0))   # noqa: E731
    cr = _sk(0, 0, -SK_AX / 2, SK_AX / 2).rotate((0.0, 90.0, 0.0))
    ct = lambda a, ln: _sk(0, 0, -ln / 2, ln / 2).rotate((0.0, 90.0, 0.0)).translate((0, 0, a))   # noqa: E731
    return {"손잡이 기어": to_y(knob_gear_local(), X1), "손잡이 원판": to_y(crank_local(), X1), "손잡이 멈춤 꼬치": to_y(ct(V_COT, COT_B), X1),
            "틀 기어": rx(to_xp(frame_shaft_local(), X1), HP), "틀": rx(to_xm(frame_local(), X2), PSI0), "틀 꼬치": rx(to_xm(cr, X2), PSI0), "가운데 토막": rx(to_y(block_local(), X2), PSI0),
            "속 빈 기어": rx(to_xp(sleeve_local(), X2), PSI0 + HP), "바늘 기어": rx(to_xm(needle_gear_local(), X2), PSI0 + HP), "바늘 원판": rx(to_xm(pointer_local(), X2), PSI0 + HP),
            "바늘 멈춤 꼬치": rx(to_xm(ct(X2 - XP_ + PTR_T + PTR_C, COT_E), X2), PSI0 + HP), "유성 기어": to_y(planet_local(), X2)}


def move0(n, m, be, off=0.0):
    """부품 n 의 입체(손잡이 각 0 자리)를 손잡이 각 be 로. off = 그 부품만 더 돌린 각(도)"""
    a = angles(be)
    if GROUP[n] == "knob":
        return m.translate((-X1, 0, 0)).rotate((0.0, be + off, 0.0)).translate((X1, 0, 0))
    if GROUP[n] == "planet":
        return m.translate((-X2, 0, 0)).rotate((0.0, a["planet"] + off, 0.0)).translate((X2, 0, 0)).rotate((PSI0 + a["frame"], 0.0, 0.0))
    return m.rotate((a[GROUP[n]] + off, 0.0, 0.0))


def movers(be, keys=None):
    return {n: at_c(move0(n, m, be)) for n, m in solids0().items() if keys is None or n in keys}


def all_solids(be):
    return {**movers(be), **statics()}


# ═════════════════ 맞물림(이 옆면의 점을 짝의 좌표로 옮겨 짝의 이와 견줌) ═════════════════
# (이름, (두 이의 윤곽이 한쪽으로 통통한 양), 짝이 비킨 양: 제 축 쪽으로 멀어짐, 첫 기어의 축 쪽으로 멀어짐, 두 축이 어긋남)
FAT = (("그대로", 0.0, (0.0, 0.0, 0.0)), ("통통 0.3", 0.3, (0.0, 0.0, 0.0)), ("홀쭉 0.3", -0.3, (0.0, 0.0, 0.0)), ("축 0.3 가까이", 0.0, (-0.3, -0.3, 0.0)), ("축 0.3 멀리", 0.0, (0.3, 0.3, 0.0)), ("축 0.3 어긋남", 0.0, (0.0, 0.0, 0.3)),
       ("통통 0.2 축 0.2 가까이", 0.2, (-0.2, -0.2, 0.0)), ("홀쭉 0.2 축 0.2 멀리", -0.2, (0.2, 0.2, 0.0)), ("홀쭉 0.3 축 0.3 멀리", -0.3, (0.3, 0.3, 0.0)))
STEP_M = 0.5                                       # 이가 돈 각의 간격(도)


@lru_cache(None)
def flank(kd, g=0.0):
    """이 하나의 두 옆면의 점, 바깥쪽 법선, 이끝 모서리인지(이 가운데가 +x)"""
    s, n = np.meshgrid(np.linspace(S0 - g, S1 + g, 9), np.linspace(-de_(kd) + 0.2, ad_(kd) + g, 45), indexing="ij")
    X = lambda s, n, e: np.stack([(s + n) * C45 * np.cos(e * half(kd, s, n, g)), (s + n) * C45 * np.sin(e * half(kd, s, n, g)), (s - n) * C45], -1)   # noqa: E731
    P, N, E = [], [], []
    for e in (1, -1):
        d = np.cross(X(s + 0.01, n, e) - X(s - 0.01, n, e), X(s, n + 0.01, e) - X(s, n - 0.01, e))
        d = d / np.linalg.norm(d, axis=-1, keepdims=True)
        d = d * np.where(d[..., 1:2] * e < 0, -1, 1)
        P.append(X(s, n, e).reshape(-1, 3)), N.append(d.reshape(-1, 3)), E.append((n > ad_(kd) + g - 1e-6).ravel())
    return np.concatenate(P), np.concatenate(N), np.concatenate(E)


def mate_normal(kd, P, q, s, n, g, N):
    """첫 기어의 이끝 모서리가 짝의 옆면에 닿을 때의 법선(짝의 옆면이 정함). N = 첫 기어 쪽 법선(방향을 고르는 데만 씀)"""
    t = math.atan2(q[1], q[0])
    best = None
    for e in (1, -1):                               # 짝의 옆면은 두 쪽: 첫 기어 법선의 반대에 가까운 쪽
        h0 = float(half(kd, s, n, g))
        X = lambda s, n: np.array([(s + n) * C45 * math.cos(t + e * (float(half(kd, s, n, g)) - h0)), (s + n) * C45 * math.sin(t + e * (float(half(kd, s, n, g)) - h0)), (s - n) * C45])   # noqa: E731
        d = np.cross(X(s + 0.01, n) - X(s - 0.01, n), X(s, n + 0.01) - X(s, n - 0.01))
        d = np.array([d[2], -d[1], d[0]]) / np.linalg.norm(d)
        v = float(d @ N)
        d, v = (d, v) if v > 0 else (-d, -v)
        if best is None or v > best[0]:
            best = (v, d)
    return best[1]


def about(P, a):
    """축 z 둘레로 a(라디안) 돌림"""
    c, s = math.cos(a), math.sin(a)
    return np.stack([c * P[..., 0] - s * P[..., 1], s * P[..., 0] + c * P[..., 1], P[..., 2]], -1)


def mesh_at(pr, ph, g=0.0, sh=(0.0, 0.0, 0.0)):
    """첫 기어의 이 하나가 짝의 축 쪽에서 ph(도) 돌아가 있을 때 짝이 놀 수 있는 각: (뒤로, 앞으로, 뒤로 놀 때 닿는 점과 법선, 앞으로 놀 때 닿는 점과 법선). 좌표는 첫 기어의 것(축 z, 짝의 축 x). 끼거나 물림이 끊기면 None. 짝의 가운데 각은 두 이의 한가운데"""
    kd = pr[1]
    P0, N0, T0 = flank(pr[0], g)
    P, N, T = [], [], []
    for k in range(-3, 4):
        a = (ph + 360.0 / Z * k + 180) % 360 - 180
        if abs(a) < 75:
            P.append(about(P0, a * DEG)), N.append(about(N0, a * DEG)), T.append(T0)
    P, N, T = np.concatenate(P), np.concatenate(N), np.concatenate(T)
    q = to_mate(P - np.array([sh[0], sh[2], sh[1]]))
    r = np.hypot(q[:, 0], q[:, 1])
    s, n = (r + q[:, 2]) * C45, (r - q[:, 2]) * C45
    ok = (n < ad_(kd) + g) & (s > S0 - g) & (s < S1 + g) & (q[:, 2] > 0)
    if (ok & (n < -de_(kd) + g)).any():
        return None                                 # 이끝이 짝의 골 바닥에 닿음
    if not ok.any():
        return None                                 # 두 이가 아예 안 겹침(물림이 끊김)
    P, N, q, s, n, tip = P[ok], N[ok], q[ok], s[ok], n[ok], T[ok]
    p, h = TAU / Z, half(kd, s, n, g)
    u = np.arctan2(q[:, 1], q[:, 0]) - (-ph * DEG + math.pi / Z)
    f, b = np.mod(u, p) - h, np.mod(-u, p) - h
    i, j = int(np.argmin(b)), int(np.argmin(f))
    if f[j] + b[i] <= 0:
        return None
    return -float(b[i]) / DEG, float(f[j]) / DEG, *((P[c], mate_normal(kd, P[c], q[c], s[c], n[c], g, N[c]) if tip[c] else N[c]) for c in (i, j))


PAIR = dict(needle="ED", sleeve1="CD", sleeve2="QB", frame="QB")      # 맞물린 곳: 첫 기어와 짝의 이 종류


@lru_cache(None)
def mesh_run(pr, k=0):
    """이 한 칸(36도) 동안 STEP_M 도마다의 mesh_at"""
    _, g, sh = FAT[k]
    return [mesh_at(pr, float(a), g, sh) for a in np.arange(0, 360.0 / Z, STEP_M)]


def wall_w(b):
    """두께 b 인 이의 폭 1 마다 단면 계수: 두 옆면의 벽 네 겹만 살로 셈"""
    return (b ** 3 - np.maximum(b - 2 * WALL, 0.0) ** 3) / (6 * b)


def tooth_unit(pr, k=0, mu=0.5):
    """물린 힘 1 N 마다 이뿌리의 굽힘 응력(층과 나란함, MPa): (첫 기어, 짝). 한 이가 다 지고, 이뿌리부터 닿는 높이까지의 모든 단면에서, 벽 네 겹만. 힘은 이 너비에 고르게(옆면이 꼭짓점을 지나는 곧은 선으로 닿음)"""
    g = FAT[k][1]
    ss = np.linspace(S0, S1, 25)
    out = [0.0, 0.0]
    W = {}
    for kd in set(pr):
        ns = np.linspace(-de_(kd), ad_(kd), 60)
        W[kd] = ns, np.array([np.trapezoid(wall_w(2 * half(kd, ss, np.full(25, n), min(g, 0.0)) * (ss + n) * C45), ss) for n in ns])
    for r in mesh_run(pr, k):
        for P, N in (r[2], r[3]):
            q = to_mate(P - np.array([FAT[k][2][0], FAT[k][2][2], FAT[k][2][1]]))
            for i, (kd, x) in enumerate(zip(pr, (P, q))):
                rr = math.hypot(x[0], x[1])
                nc = (rr - x[2]) * C45
                ns, w = W[kd]
                m = ns < nc
                if m.any():
                    out[i] = max(out[i], float(np.max((nc - ns[m]) / w[m])) * math.cos(PA * DEG) * (1 + mu * math.tan(PA * DEG)))
    return out


# ═════════════════ 힘(세 좌표를 다 셈) ═════════════════
EX, EY, EZ = np.eye(3)
POSES = np.arange(0.0, 360.0, 3.0)
BRG = {"needle": ((XD, X_HB), (R_E, R_E)), "planet": ((a0_("D") - L_DH, AB), (K.SKEWER_D / 2,) * 2), "sleeve": ((X2 + a0_("C"), X1 - a0_("Q")), (R_F, R_F)), "frame": ((XL, XR), (R_NK, R_FJ)), "knob": ((V_TB, V_TT), (R_B, R_B))}


def bear(ax, F, lo, hi, r, rt, mu):
    """두 끝 lo, hi 에서 받치는 축(방향 ax)의 마찰 돌림힘. F = [(힘, 자리)]"""
    f = sum(q for q, _ in F)
    m = sum(np.cross(p - ax * lo, q) for q, p in F)              # 아래 끝에 대한 모멘트
    b = np.cross(m, ax) / (hi - lo)                              # 위 끝의 받침이 견디는 옆 힘
    lat = f - (f @ ax) * ax
    return mu * (r[1] * np.linalg.norm(b) + r[0] * np.linalg.norm(lat - b) + rt * abs(f @ ax))


def contact(nm, be, way, mu, k=0):
    """물린 두 기어에서 (닿는 점, 첫 기어가 1 만큼 밀 때 짝이 받는 힘). nm = 짝 이름. way = 손잡이를 돌리는 쪽(+1, -1)"""
    a = angles(be)
    om = {q: v * way for q, v in angles(1.0).items()}
    psi = (PSI0 + a["frame"]) * DEG
    p = np.array([0.0, math.cos(psi), math.sin(psi)])
    if nm in ("needle", "sleeve1"):
        zax, X, o = (-EX if nm == "needle" else EX), p, np.array([X2, 0.0, 0.0])
        g1 = "needle" if nm == "needle" else "sleeve"
        ang = PSI0 + HP + a[g1] - psi / DEG
        w1, w2 = (om[g1]) * EX, om["frame"] * EX + om["planet"] * p
    else:
        zax, X, o = (-EX if nm == "sleeve2" else EX), EY, np.array([X1, 0.0, 0.0])
        g1 = "sleeve" if nm == "sleeve2" else "frame"
        ang = HP + a[g1]
        w1, w2 = om[g1] * EX, om["knob"] * EY
    M = np.stack([X, np.cross(zax, X), zax], 1)      # 첫 기어 좌표 → 가로축 좌표
    ph = ang * float(zax[0])
    run = mesh_run(PAIR[nm], k)
    r = run[int(round((ph % (360.0 / Z)) / STEP_M)) % len(run)]
    if r is None:
        return None
    return r, M, o, w1, w2, p


def push(c, first_drives, mu):
    """(자리, 짝이 받는 힘 1). 어느 옆면이 닿는지는 미는 쪽이 정함"""
    r, M, o, w1, w2, _ = c
    best = None
    for P, N in (r[2], r[3]):
        x, n = M @ P, M @ N
        v1, v2 = np.cross(w1, x), np.cross(w2, x)
        d = n @ v1 if first_drives else -(n @ v2)    # 미는 기어의 면이 짝 쪽으로 다가가는 옆면
        if best is None or d > best[0]:
            v = v1 - v2
            v = v - (v @ n) * n
            best = (d, x + o, n + mu * v / max(np.linalg.norm(v), 1e-9))
    return best[1], best[2]


def root(f, top=1e5):
    """f(x) = 0 인 x(f 는 곧은 줄에 가깝고 0 에서 음수). top 에서도 못 넘으면 None"""
    if f(top) <= 0:
        return None
    a, fa = 0.0, f(0.0)
    if fa >= 0:
        return 0.0
    b = 1.0
    while f(b) <= 0:
        a, fa, b = b, f(b), b * 4
    fb, last = f(b), 0
    for _ in range(40):                               # 일리노이 셈(끼워 넣으며 좁힘)
        x = b - fb * (b - a) / (fb - fa)
        fx = f(x)
        if abs(fx) < 1e-9 * (1 + abs(fb)) or b - a < 1e-9 * b:
            return x
        if fx > 0:
            b, fb, fa, last = x, fx, fa / 2 if last > 0 else fa, 1
        else:
            a, fa, fb, last = x, fx, fb / 2 if last < 0 else fb, -1
    return b


def chain(be, way, mu, Te, k=0, Tf=0.0):
    """바늘에 저항 Te(N mm), 틀 쪽에 저항 Tf 가 걸릴 때 물린 네 곳의 힘(N)과 손잡이 기어가 받는 힘들. 스스로 잠기면 None"""
    c = {n: contact(n, be, way, mu, k) for n in ("needle", "sleeve1", "sleeve2", "frame")}
    if any(v is None for v in c.values()):
        return None
    psi = (PSI0 - be) * DEG
    p = np.array([0.0, math.cos(psi), math.sin(psi)])
    tq = lambda ax, x, f, o=0.0: float(np.cross(x - o, f) @ ax)   # noqa: E731
    # 바늘 기어: 유성 기어가 밂
    x1, f1 = push(c["needle"], False, mu)             # f1 = 유성 기어가 받는 힘(1 마다)
    se = -float(way)                                  # 바늘·틀이 도는 쪽(x 둘레)
    (lo, hi), r = BRG["needle"]
    n1 = root(lambda N: se * tq(EX, x1, -N * f1) - bear(EX, [(-N * f1, x1)], lo, hi, r, R_TE, mu) - Te)
    if n1 is None:
        return None
    fe = bear(EX, [(-n1 * f1, x1)], lo, hi, r, R_TE, mu)
    # 유성 기어: 속 빈 기어가 밂
    x2, f2 = push(c["sleeve1"], True, mu)
    sd, o2 = -float(way), np.array([X2, 0.0, 0.0])
    (lo, hi), r = BRG["planet"]
    n2 = root(lambda N: sd * (tq(p, x2, N * f2, o2) + tq(p, x1, n1 * f1, o2)) - bear(p, [(N * f2, x2 - o2), (n1 * f1, x1 - o2)], lo, hi, r, R_TD, mu))
    if n2 is None:
        return None
    # 속 빈 기어: 손잡이 기어가 밂
    x3, f3 = push(c["sleeve2"], False, mu)            # f3 = 손잡이 기어가 받는 힘
    (lo, hi), r = BRG["sleeve"]
    fc = lambda N: bear(EX, [(-n2 * f2, x2), (-N * f3, x3)], lo, hi, r, R_TC, mu)   # noqa: E731
    n3 = root(lambda N: float(way) * (tq(EX, x3, -N * f3) + tq(EX, x2, -n2 * f2)) - fc(N))
    if n3 is None:
        return None
    # 틀과 긴 축: 손잡이 기어가 밂. 유성 기어가 준 힘은 유성 기어의 축으로, 바늘 기어의 문지름은 같은 쪽으로 끌어 줌(엄하게 빼지 않음)
    x4, f4 = push(c["frame"], False, mu)
    fd = [(n1 * f1, x1), (n2 * f2, x2)]
    ex = fc(n3)                                       # 속 빈 기어가 긴 축을 거꾸로 문지름
    (lo, hi), r = BRG["frame"]
    n4 = root(lambda N: se * (tq(EX, x4, -N * f4) + sum(tq(EX, x, f) for f, x in fd)) - bear(EX, fd + [(-N * f4, x4)] + [(-n2 * f2, x2), (-n3 * f3, x3)], lo, hi, r, R_NK + 1.0, mu) - ex - Tf)
    if n4 is None:
        return None
    return dict(N=(n1, n2, n3, n4), knob=[(n3 * f3, x3), (n4 * f4, x4)], planet=fd, x=(x1, x2, x3, x4), f=(f1, f2, f3, f4), fe=fe)


def chain_back(be, way, mu, Te=0.0, Tf=0.0):
    """거꾸로: 바늘을 Te, 틀을 Tf(N mm)로 손이 돌리고 손잡이 쪽이 버틸 때 물린 네 곳의 힘. way = 이때 손잡이가 (돈다면) 도는 쪽. 마찰은 모두 미는 손을 거스름"""
    c = {n: contact(n, be, way, mu) for n in ("needle", "sleeve1", "sleeve2", "frame")}
    psi = (PSI0 - be) * DEG
    p, o2 = np.array([0.0, math.cos(psi), math.sin(psi)]), np.array([X2, 0.0, 0.0])
    tq = lambda ax, x, f, o=0.0: float(np.cross(x - o, f) @ ax)   # noqa: E731
    se = -float(way)
    x1, f1 = push(c["needle"], True, mu)              # 바늘 기어가 유성 기어를 밂
    (lo, hi), r = BRG["needle"]
    n1 = root(lambda N: -(Te - bear(EX, [(-N * f1, x1)], lo, hi, r, R_TE, mu) + se * tq(EX, x1, -N * f1))) or 0.0
    x2, f2 = push(c["sleeve1"], False, mu)            # 유성 기어가 속 빈 기어를 밂(f2 = 유성 기어가 받는 힘)
    (lo, hi), r = BRG["planet"]
    n2 = root(lambda N: -(se * (tq(p, x2, N * f2, o2) + tq(p, x1, n1 * f1, o2)) - bear(p, [(N * f2, x2 - o2), (n1 * f1, x1 - o2)], lo, hi, r, R_TD, mu))) or 0.0
    x3, f3 = push(c["sleeve2"], True, mu)             # 속 빈 기어가 손잡이 기어를 밂
    (lo, hi), r = BRG["sleeve"]
    fc = lambda N: bear(EX, [(-n2 * f2, x2), (-N * f3, x3)], lo, hi, r, R_TC, mu)   # noqa: E731
    n3 = root(lambda N: -(float(way) * (tq(EX, x3, -N * f3) + tq(EX, x2, -n2 * f2)) - fc(N))) or 0.0
    x4, f4 = push(c["frame"], True, mu)               # 틀 기어가 손잡이 기어를 밂
    fd = [(n1 * f1, x1), (n2 * f2, x2)]
    (lo, hi), r = BRG["frame"]
    n4 = root(lambda N: -(Tf + se * (tq(EX, x4, -N * f4) + sum(tq(EX, x, f) for f, x in fd)) - bear(EX, fd + [(-N * f4, x4), (-n2 * f2, x2), (-n3 * f3, x3)], lo, hi, r, R_NK + 1.0, mu))) or 0.0
    return dict(N=(n1, n2, n3, n4), knob=[(n3 * f3, x3), (n4 * f4, x4)], planet=fd, x=(x1, x2, x3, x4), f=(f1, f2, f3, f4), fe=0.0)


def hold_force(be, way, mu, ch, r):
    """거꾸로 돌리려 할 때 손잡이 쪽을 반지름 r 에서 붙잡는 데 드는 힘(N). 0 이면 마찰만으로 버팀"""
    own = [(f, p - np.array([X1, 0.0, 0.0])) for f, p in ch["knob"]]
    (lo, hi), rr = BRG["knob"]
    return max(0.0, (float(way) * sum(np.cross(p, f) @ EY for f, p in own) - bear(EY, own, lo, hi, rr, R_TB, mu)) / r)


HANDS = [(t, z) for t in (0.0, 15.0, -15.0) for z in (V_TOP - FING_L / 2, V_TOP)]


def hand_force(be, way, mu, ch, hand, side=1.0):
    """손잡이에 드는 힘(N): 옆으로, 또는 위아래로 15도 비스듬히. None 이면 잠김"""
    t, z = hand
    a = -be * DEG                                     # 손잡이 각 be(y 둘레)에서 손잡이 자리
    h, d = np.array([math.cos(a), 0.0, math.sin(a)]), np.array([math.sin(a), 0.0, -math.cos(a)]) * way
    o = np.array([X1, 0.0, 0.0])
    x, u = o + R_H * h + z * EY, math.cos(t * DEG) * d + math.sin(t * DEG) * EY
    own = [(f, p - o) for f, p in ch["knob"]]
    (lo, hi), r = BRG["knob"]
    g = lambda F: float(way) * (sum(np.cross(p, f) @ EY for f, p in own) + np.cross(x - o, F * u) @ EY) - bear(EY, own + [(F * u, x - o)], lo, hi, r, R_TB, mu)   # noqa: E731
    return root(g, 1e4)


MUS = (0.0, 0.2, 0.3, 0.5)
G_ = 9.81


@lru_cache(None)
def masses():
    """부품마다 (무게 N, 무게중심, 제 축 둘레 관성 kg mm2)"""
    out, ax = {}, {"knob": (EY, X1), "planet": (EY, X2)}
    for n, m in solids0().items():
        me = K.to_mesh(m)
        me.density = (RHO if "꼬치" not in n else 0.7e-3) * 1e-3
        a, x = ax.get(GROUP[n], (EX, 0.0))
        c = me.center_mass - np.array([x, 0.0, 0.0])
        c = c - (c @ a) * a
        out[n] = (me.mass * G_, me.center_mass, float(a @ me.moment_inertia @ a + me.mass * (c @ c)))
    return out


def base_load(mu, rps=0.0):
    """바늘 쪽과 틀 쪽에 늘 걸리는 저항(N mm): 무게의 마찰, 치우친 유성 기어의 무게, 1초에 rps 바퀴까지 반 바퀴 만에 빨라지는 힘과 쏠리는 힘의 마찰"""
    w = masses()
    ms = {g: sum(v[0] for n, v in w.items() if GROUP[n] == g) for g in set(GROUP.values())}
    J = {g: sum(v[2] for n, v in w.items() if GROUP[n] == g) * 1e-3 for g in set(GROUP.values())}
    om = TAU * rps
    acc = om * om / (2 * math.pi)                     # 반 바퀴 만에
    md = w["유성 기어"][0] / G_
    rc = abs(w["유성 기어"][1][1])
    cen = md * (3 * om * 0 + om) ** 2 * rc * 1e-3     # 유성 기어가 바깥으로 쏠리는 힘(N)
    te = mu * ms["needle"] * R_E + J["needle"] * 3 * acc
    tf_ = mu * (ms["frame"] + ms["planet"] + ms["sleeve"] + cen) * R_CJ + ms["planet"] * rc + (J["frame"] + md * rc * rc * 1e-3 + J["sleeve"] + 2 * J["planet"]) * acc + mu * cen * R_TD * 2
    return te, tf_


def hand_need(mu, load=0.0, rps=0.0, k=0, hands=HANDS, step=1):
    """손잡이에 드는 힘(N)의 최댓값: (한쪽, 반대쪽). load = 바늘 원판 테에 거는 힘(N)"""
    te, tf_ = base_load(mu, rps)
    out = []
    for way in (1, -1):
        b = 0.0
        for be in POSES[::step]:
            ch = chain(be, way, mu, te + load * PTR_R, k, tf_)
            v = [None if ch is None else hand_force(be, way, mu, ch, h) for h in hands]
            if any(x is None for x in v):
                b = None
                break
            b = max(b, max(v))
        out.append(b)
    return out


def locks_at(mu, k, way):
    for be in np.arange(0.0, 360.0, 9.5):
        ch = chain(be, way, mu, 1.0, k)
        if ch is None or any(hand_force(be, way, mu, ch, h) is None for h in HANDS):
            return True
    return False


def lock_mu(k):
    """스스로 잠기기 시작하는 마찰: (한쪽, 반대쪽)"""
    out = []
    for way in (1, -1):
        lo, hi = 0.3, 3.0
        if locks_at(lo, k, way):
            out.append(0.0)
            continue
        for _ in range(9):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if locks_at(m, k, way) else (m, hi)
        out.append(lo)
    return out


# ═════════════════ 부러지지 않나(벽 네 겹만 살로 셈) ═════════════════
E_PLA, E_WOOD = 2500.0, 9000.0


def ring_w(ro, ri=0.0):
    """둥근 통의 굽힘 단면 계수: 바깥 벽 네 겹과 구멍 둘레 벽 네 겹만"""
    a = max(ro - WALL, ri)
    b = min(ri + WALL, a) if ri else 0.0
    q = lambda x: x ** 4   # noqa: E731
    return math.pi / 4 * (q(ro) - q(a) + (q(b) - q(ri) if ri else 0.0)) / ro


def slab(t, sk=0.8):
    """두께 t 인 판의 폭 1 마다 단면 계수: 위아래 껍데기 0.8 mm 만"""
    return (t ** 3 - max(t - 2 * sk, 0.0) ** 3) / (6 * t)


def rect_w(b, h):
    """네모 막대(폭 b, 휘는 쪽 두께 h)의 단면 계수: 벽 네 겹만"""
    i = max(b - 2 * WALL, 0.0) * max(h - 2 * WALL, 0.0) ** 3
    return (b * h ** 3 - i) / (6 * h)


def prin(s, t):
    return s / 2 + math.hypot(s / 2, t)


W_SK = math.pi / 4 * (K.SKEWER_D / 2) ** 3
SHAFTS = {"frame": (R_F, R_FB), "needle": (R_E, R_EB), "knob": (R_B, R_BB)}


def ends(ax, F, lo, hi):
    """두 끝에서 받치는 힘(벡터 둘). F = [(힘, 자리)]"""
    f, m = sum(q for q, _ in F), sum(np.cross(p - ax * lo, q) for q, p in F)
    b = np.cross(m, ax) / (hi - lo)
    lat = f - (f @ ax) * ax
    return -(lat - b), -b                             # 받침이 축에 주는 힘(아래, 위)


def bend_at(ax, L, s):
    """자리 s 의 굽힘 모멘트(축에 직각인 몫). L = [(힘, 자리)]: s 보다 아래의 힘들"""
    m = sum((np.cross(p - ax * s, q) for q, p in L if p @ ax < s), np.zeros(3))
    return float(np.linalg.norm(m - (m @ ax) * ax))


def load_cases(both=False):
    """[(이름, 자세, 쪽, 마찰, 물린 힘 묶음, 배수, 손잡이 손: (힘, 반지름, 높이) 또는 None, 바늘 짐, 틀 짐)]. 물린 힘 묶음은 돌림힘 1000 일 때, 배수를 곱해 씀(힘은 모두 돌림힘에 비례)"""
    out, A, B = [], HOLD, HOLD if both else HAND
    grips = ((R_H, V_TOP - FING_L / 2), (R_CR, V_D1))
    for mu in MUS:
        for be in POSES[::2]:
            for way in (1, -1):
                for nm, te, tf_, rad in (("바늘", 1000.0, 0.0, PTR_R), ("틀 원판", 0.0, 1000.0, DIAL_R)):
                    ch = chain(be, way, mu, te, 0, tf_)
                    for rh, zh in grips:
                        need = None if ch is None else hand_need_at(be, way, mu, ch, rh, zh)
                        if need is None:
                            continue                  # 이 마찰에서 잠기는 자리는 없음(잠김 검사가 봄)
                        for hand, hold in ((A, B), (B, A)):
                            k = min(hand / need, hold * rad / 1000.0)
                            out.append((f"손잡이를 {hand:g} 로 돌리고 {nm}을 {hold:g} 까지 붙잡음", be, way, mu, ch, k, (k * need, rh, zh), te * k, tf_ * k))
                    bk = chain_back(be, way, mu, te, tf_)
                    for rh, zh in grips:
                        h = hold_force(be, way, mu, bk, rh)
                        k = min(A * rad / 1000.0, B / h if h > 1e-9 else 1e9)
                        out.append((f"{nm}을 {A:g} 로 돌리고 손잡이를 {B:g} 까지 붙잡음", be, way, mu, bk, k, (k * h, rh, zh), te * k, tf_ * k))
    return out


def hand_need_at(be, way, mu, ch, rh, zh):
    global R_H
    keep, R_H = R_H, rh
    try:
        return hand_force(be, way, mu, ch, (0.0, zh))
    finally:
        R_H = keep


@lru_cache(None)
def beam_rows(both=False):
    """물린 힘에서 오는 가장 큰 값들: {이름: (값, 까닭)}"""
    top = {}

    def put(k, v, why):
        if v > top.get(k, (0.0, ""))[0]:
            top[k] = (float(v), why)
    tu = {p: tooth_unit(p) for p in ("ED", "CD", "QB")}
    for nm, be, way, mu, ch, k, hand, te, tf_ in load_cases(both):
        why = f"{nm}, 마찰 {mu}, {be:g}도"
        N, F, x = [k * v for v in ch["N"]], ch["f"], ch["x"]
        for i, pr in enumerate(("ED", "CD", "QB", "QB")):
            for j, kd in enumerate(pr):
                put("이 " + kd, N[i] * tu[pr][j], why)
        for i, w in enumerate(("바늘~유성", "속 빈~유성", "속 빈~손잡이", "틀~손잡이")):
            put("물린 힘 " + w, N[i], why)
        # 바늘 축: 두 받침 사이와 이
        L1 = [(-N[0] * F[0], x[0])]
        a, b = ends(EX, L1, *BRG["needle"][0])
        e0 = [(a, EX * XD), (b, EX * X_HB)] + L1
        t1 = (te + tf_ * 0) / 2
        put("바늘 축", prin(max(bend_at(EX, e0, s) for s in np.linspace(XD, X2 - a0_("E"), 12)) / ring_w(R_E, R_EB), t1 / ring_w(R_E, R_EB)), why)
        # 유성 기어의 꼬치: 토막 끝에서 틀의 팔까지
        psi = (PSI0 - be) * DEG
        p, o2 = np.array([0.0, math.cos(psi), math.sin(psi)]), np.array([X2, 0.0, 0.0])
        Ld = [(N[0] * F[0], x[0] - o2), (N[1] * F[1], x[1] - o2)]
        a, b = ends(p, Ld, *BRG["planet"][0])         # 꼬치가 기어에 주는 힘 → 반대가 꼬치에
        Lk = [(-a, p * (BL_T + 0.7)), (-b, p * (AB - 0.3))]
        c, d = ends(p, Lk, BL_T, ARM_I)
        put("틀 꼬치(유성 기어 자리)", max(bend_at(p, [(c, p * BL_T)] + Lk, s) for s in np.linspace(BL_T, ARM_I, 9)) / W_SK, why)
        arm = np.linalg.norm(d)
        put("팔이 받는 힘", arm, why)
        # 긴 축과 틀은 한 막대: 왼쪽 받침 가운데, 오른쪽 받침 가운데. 속 빈 기어는 두 끝에서 축에 얹힘
        Ls = [(-N[1] * F[1], x[1]), (-N[2] * F[2], x[2])]
        a, b = ends(EX, Ls, *BRG["sleeve"][0])
        lo, hi = BRG["sleeve"][0]
        Lf = [(N[0] * F[0], x[0]), (N[1] * F[1], x[1]), (-a, EX * (lo + 2)), (-b, EX * (hi - 2)), (-N[3] * F[3], x[3])]
        xa, xb = XL + LB / 2, XC + RB / 2
        a, b = ends(EX, Lf, xa, xb)
        Lf += [(a, EX * xa)]
        tor = (abs(tf_) + abs(te) * 2) / 2
        for q, (s0, s1), (ro, ri) in (("틀의 목", (xa, X_NK), (R_NK, R_E + CS)), ("긴 축", (X2 + R_BL, X1 - a0_("Q")), (R_F, R_FB)), ("틀 기어 뒤", (X1 + cone_a(R_FJ), xb), (R_FJ, R_FB))):
            put(q, prin(max(bend_at(EX, Lf, s) for s in np.linspace(s0, s1, 14)) / ring_w(ro, ri), (tor if q == "긴 축" else (abs(tf_) if q == "틀의 목" else 0.0) / 2) / ring_w(ro, ri)), why)
        # 손잡이 축: 탑의 아래 끝에서 기어까지, 위 끝에서 손까지
        own = [(k * f, q - np.array([X1, 0, 0])) for f, q in ch["knob"]]
        th = -be * DEG
        dv = np.array([math.sin(th), 0.0, -math.cos(th)]) * way
        hF = (hand[0] * dv, hand[1] * np.array([math.cos(th), 0, math.sin(th)]) + hand[2] * EY)
        a, b = ends(EY, own + [hF], V_TB + 1, V_TT - 1)
        Lb = own + [(a, EY * (V_TB + 1)), (b, EY * (V_TT - 1))]
        tb = hand[0] * hand[1] / 2
        put("손잡이 축", prin(max(bend_at(EY, Lb, s) for s in np.linspace(V_TB, V_D0, 14)) / ring_w(R_B, R_BB), tb / ring_w(R_B, R_BB)), why)
        put("손잡이 축의 홈", prin(bend_at(EY, Lb, V_LK) / ring_w(G_R, R_BB), tb / ring_w(G_R, R_BB)), why)
    return top


@lru_cache(None)
def stress_rows(both=False):
    """[(곳, 응력, 한계, 까닭)]"""
    b = beam_rows(both)
    nm = {"E": "바늘 기어", "D": "유성 기어", "C": "속 빈 기어(유성 기어 쪽)", "Q": "틀 기어와 속 빈 기어(손잡이 쪽)", "B": "손잡이 기어"}
    rows = [(nm[k] + "의 이", *b["이 " + k][:1], LIM_P, b["이 " + k][1]) for k in "EDCQB"]
    for k in ("바늘 축", "긴 축", "틀의 목", "틀 기어 뒤", "손잡이 축", "손잡이 축의 홈"):
        rows.append((k, b[k][0], LIM_X, b[k][1]))
    rows.append(("틀 꼬치(유성 기어 자리)", b["틀 꼬치(유성 기어 자리)"][0], LIM_SK, b["틀 꼬치(유성 기어 자리)"][1]))
    arm = b["팔이 받는 힘"]
    rows.append(("틀의 팔", arm[0] * (AT + 1.5) / rect_w(ARM_O - ARM_I, ARM_W), LIM_X, arm[1]))
    # 건너편 팔과 긴 축을 잇는 토막: 틀이 받는 돌림힘이 모두 이리로 감
    T = max(HOLD * DIAL_R, 2 * HOLD * PTR_R)
    P = T / (2 * ARM_I)
    rows.append(("가운데 토막의 꼬리", P * (ARM_I - R_F) / ring_w(R_BT, K.FIT_D / 2), LIM_X, "틀 원판이나 바늘을 50 으로 돌림"))
    rows.append(("틀 꼬치가 긴 축을 미는 곳(눌림)", T / (2 * R_F) / (K.SKEWER_D * (R_F - R_FB)), LIM_P, "같음"))
    rows.append(("틀 꼬치(긴 축과 토막 사이, 잘림)", T / (2 * R_F) / (math.pi * (K.SKEWER_D / 2) ** 2) * 4 / 3, LIM_SK / 2, "같음"))
    # 손으로 바로 미는 힘 50
    top, tb = HOLD * (V_TOP - V_TT + 1), HOLD * R_H / 2
    rows.append(("손잡이 축(손잡이 끝을 옆으로)", prin(top / ring_w(R_B, R_BB), tb / ring_w(R_B, R_BB)), LIM_X, "손잡이 끝"))
    rows.append(("손잡이 축(원판 테를 위아래로)", HOLD * R_CR / ring_w(R_B, R_BB), LIM_X, "손잡이 원판 테"))
    rows.append(("손잡이 뿌리", HOLD * (V_TOP - V_D1) / ring_w(HAN_R, 1.6), LIM_X, "손잡이 끝"))
    edge = lambda f, far, r0, t: f * (far - r0) / (min(16.0 + 2 * (far - r0), math.pi * r0) * slab(t))   # noqa: E731
    rows.append(("손잡이 원판", edge(HOLD, R_CR - 4.0, R_HUB, V_D1 - V_D0), LIM_P, "원판 테를 위아래로"))
    rows.append(("손잡이 멈춤 꼬치(잘림)", HOLD * R_H / (2 * R_B) / (math.pi * (K.SKEWER_D / 2) ** 2) * 4 / 3, LIM_SK / 2, "손잡이를 50 으로"))
    rows.append(("손잡이 멈춤 꼬치가 축을 미는 곳(눌림)", HOLD * R_H / (2 * R_B) / (K.SKEWER_D * (R_B - R_BB)), LIM_P, "손잡이를 50 으로"))
    rows.append(("틀 원판", edge(HOLD, DIAL_R - 2.0, R_NK, DIAL_T), LIM_P, "틀 원판 테를 좌우로"))
    rows.append(("틀의 목(원판 테를 좌우로)", HOLD * DIAL_R / ring_w(R_NK, R_E + CS), LIM_X, "틀 원판 테"))
    rows.append(("바늘 원판", edge(HOLD, PTR_R - 2.0, 9.0 - 1.0, PTR_T), LIM_P, "바늘 원판 테를 좌우로"))
    s = HOLD * PTR_R / ring_w(R_E, R_EB)
    rows.append(("바늘 축(원판 테를 좌우로)", s, LIM_X, "바늘 원판 테"))
    rows.append(("바늘 축(원판을 옆으로 밀며 돌림)", prin(HOLD * (XD - XP_ + PTR_T / 2 + 1.0) / ring_w(R_E, R_EB), HOLD * PTR_R / 2 / ring_w(R_E, R_EB)), LIM_X, "바늘 원판"))
    rows.append(("바늘 멈춤 꼬치가 축을 미는 곳(눌림)", HOLD * PTR_R / (2 * R_E) / (K.SKEWER_D * (R_E - R_EB)), LIM_P, "바늘 원판을 50 으로"))
    rows.append(("오른쪽 원판", edge(HOLD, FD_R - 2.0, R_FJ, FD_T), LIM_P, "오른쪽 원판 테를 좌우로"))
    rows.append(("오른쪽 원판의 목", HOLD * FD_R / ring_w(R_FJ, R_FB), LIM_X, "오른쪽 원판 테를 좌우로"))
    rows.append(("오른쪽 원판의 목(테를 돌림)", prin(HOLD * (FD_T + 1.0) / ring_w(R_FJ, R_FB), HOLD * FD_R / 2 / ring_w(R_FJ, R_FB)), LIM_X, "오른쪽 원판 테"))
    # 잠금 꼬치: 손잡이를 위로 50
    lip = 2 * math.sqrt(R_B ** 2 - (D_LK - K.SKEWER_D / 2) ** 2)
    rows.append(("잠금 꼬치", HOLD * lip / 8 / W_SK, LIM_SK, "손잡이를 위로 뽑음"))
    rows.append(("손잡이 축 홈의 턱(눌림)", HOLD / (lip * (R_B - G_R) * 2 / 3), LIM_X, "손잡이를 위로 뽑음"))
    # 덮개
    cv = cover_pull()                                # 덮개 귀퉁이를 당기면 지렛대로 50 보다 커질 수 있음
    rows.append(("덮개 꼬치", cv * (TON + 2 * LG) / 8 / W_SK, LIM_SK, f"덮개를 50 으로 당김(고리 하나에 {cv:.0f})"))
    rows.append(("덮개 고리의 꼬치 구멍 둘레(당겨짐)", cv / (2 * min(2 * WALL, TON) * (4.6 - K.FIT_D / 2)), LIM_X, "덮개를 앞으로 당김"))
    span = max(b_ - a_ for a_, b_ in cover_front()[1])
    rows.append(("덮개의 가는 살", HOLD * span / 8 / rect_w(BAR, BAR_H), LIM_P, "살 하나를 누름"))
    rows.append(("덮개의 굵은 세로 살", HOLD * (2 * HC) / 4 / rect_w(RIB, Z_FR - Z_IN), LIM_P, "살 가운데를 누름"))
    rows.append(("받침 상자의 귀(꼬치 자리)", PEG_PULL / 1.1 * max(math.hypot(abs(p[1]) - HC - WT, max(XL - p[0], p[0] - XR, 0.0)) for p in pegs_rel()) / (2 * PAD_R * slab(PT)), LIM_P, "꼬치가 뽑히기 직전"))
    return rows


# ═════════════════ 받침 상자의 꼬치 ═════════════════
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


DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def anchor_pull():
    """꼬치 하나를 뽑는 힘(N)의 최댓값. 자리마다 손 50 을 26방향으로"""
    plan, pegs = base_plan().difference(base_window()).simplify(0.3), pegs_rel()
    out = {}
    put = lambda k, ld: out.__setitem__(k, max(out.get(k, 0.0), peg_pull_multi(plan, pegs, ld)))   # noqa: E731
    pts = {"손잡이 끝": [(X1 + R_H * math.cos(a), V_TOP, ZC + R_H * math.sin(a)) for a in np.arange(0, TAU, TAU / 12)],
           "손잡이 원판 테": [(X1 + R_CR * math.cos(a), V_D1, ZC + R_CR * math.sin(a)) for a in np.arange(0, TAU, TAU / 12)],
           "바늘 원판": [(XP_ - PTR_H, PTR_R * math.cos(a), ZC + PTR_R * math.sin(a)) for a in np.arange(0, TAU, TAU / 8)],
           "틀 원판": [(XD, DIAL_R * math.cos(a), ZC + DIAL_R * math.sin(a)) for a in np.arange(0, TAU, TAU / 8)],
           "오른쪽 원판": [(XR + FD_T, FD_R * math.cos(a), ZC + FD_R * math.sin(a)) for a in np.arange(0, TAU, TAU / 8)],
           "덮개": [(x, y, Z_FR) for x in (XL, 0.0, XR) for y in (-HC, 0.0, HC)]}
    for k, ps in pts.items():
        for p in ps:
            for dv in DIRS:
                put(k, [(p, tuple(HOLD * x for x in dv))])
    return out


@lru_cache(None)
def cover_pull():
    """덮개 고리 하나가 받는 힘(N)의 최댓값: 덮개 앞면 아홉 자리를 손 50 으로 26방향. 받침 꼬치와 같은 셈"""
    out = 0.0
    for x in (XL, 0.0, XR):
        for y in (-HC, 0.0, HC):
            for dv in DIRS:
                out = max(out, peg_pull_multi(box(XL, -HC - WT, XR, HC + WT), [(a, s * V_LG) for a, s in LUGS], [((x, y, Z_FR - Z_SP), tuple(HOLD * v for v in dv))]))
    return out


# ═════════════════ 겹침, 놀음, 안 빠짐 ═════════════════
@lru_cache(None)
def nominal_overlaps(part=0, m=1):
    """한 바퀴 동안 모든 쌍의 겹침(최댓값, 어디, 자세 수)"""
    worst, who, ks = 0.0, "", list(np.arange(0, 360, 2.5))[part::m]
    st = statics()
    for k in ks:
        d = movers(float(k))
        for a, b in list(itertools.combinations(d, 2)) + [(a, b) for a in d for b in st]:
            v = hit(d[a], d[b] if b in d else st[b])
            if v > worst:
                worst, who = v, f"{a}~{b}({k:g}도)"
    if part == 0:
        for a, b in itertools.combinations(st, 2):
            v = hit(st[a], st[b])
            if v > worst:
                worst, who = v, f"{a}~{b}"
    return worst, who, len(ks)


MESH4 = (("needle", "유성 기어", "바늘 기어"), ("sleeve1", "유성 기어", "속 빈 기어"), ("sleeve2", "손잡이 기어", "속 빈 기어"), ("frame", "손잡이 기어", "틀 기어"))


@lru_cache(None)
def solid_agree():
    """이 옆면의 셈이 실제 입체와 같은가: 셈한 끝에서 0.2도 안쪽이면 안 겹치고 0.8도 바깥이면 겹침: (안쪽 최대, 바깥쪽 최소, 곳 수)"""
    a, b, n, S = 0.0, 99.0, 0, solids0()
    for be in np.arange(0.0, 25.7, 2.9):
        for nm, mate, first in MESH4:
            r, M, *_ = contact(nm, float(be), 1, 0.0)
            fix, m = move0(first, S[first], float(be)), S[mate]
            for o in (r[0], r[1]):
                for d, inside in ((0.2, True), (-0.8, False)):
                    q = o * (1 - d / abs(o))
                    v = hit(fix, move0(mate, m, float(be), TURN[nm] * q))
                    a, b = (max(a, v), b) if inside else (a, min(b, v))
            n += 2
    return a, b, n


TURN = {"needle": 1.0, "sleeve1": 1.0, "sleeve2": 1.0, "frame": 1.0}      # 짝을 놀리는 각의 부호(짝의 좌표 → 부품이 도는 쪽)


@lru_cache(None)
def lash():
    """손잡이를 붙잡을 때 바늘이 한쪽으로 노는 각의 최댓값(도): 물린 네 곳의 놀음을 차례로 더함. (바늘, 틀)"""
    h = {p: max(max(-r[0], r[1]) for r in mesh_run(p)) for p in ("ED", "CD", "QB")}
    sl, fr = h["QB"], h["QB"]                         # 속 빈 기어, 틀
    return 2 * fr + sl + h["CD"] + h["ED"], fr


@lru_cache(None)
def lash_solid():
    """바늘이 노는 각을 실제 입체로: 셈한 각의 93퍼센트까지 돌리면 안 겹치고 107퍼센트면 겹치나(두 쪽 가운데 가장 나쁜 겹침, 가장 작은 겹침)"""
    S, h = solids0(), {p: max(-r[0] for r in [mesh_run(p)[0]]) for p in ("ED", "CD", "QB")}
    a_, b_ = 0.0, 99.0
    for f in (0.93, 1.07):
        for s in (1, -1):
            a, cd, ed = (s * f * h[q] for q in ("QB", "CD", "ED"))
            off = {"frame": a, "sleeve": -a, "planet": 2 * a + cd, "needle": 3 * a + cd + ed}
            d = {n: move0(n, S[n], 0.0, off[GROUP[n]] if GROUP[n] != "knob" else 0.0) for n in ("손잡이 기어", "틀 기어", "속 빈 기어", "유성 기어", "바늘 기어")}
            d["유성 기어"] = d["유성 기어"].rotate((a, 0.0, 0.0))
            v = [hit(d[x], d[y]) for x, y in (("손잡이 기어", "틀 기어"), ("손잡이 기어", "속 빈 기어"), ("속 빈 기어", "유성 기어"), ("유성 기어", "바늘 기어"))]
            a_, b_ = (max(a_, *v), b_) if f < 1 else (a_, min(b_, *v))
    return a_, b_


def play():
    """받침 틈에서 오는 비킴(mm): 손잡이 축의 기울기(라디안), 기어끼리 비킴의 최댓값(옆, 축 방향)"""
    return 2 * CS / (V_TT - V_TB), CS + (K.TURN_D - K.SKEWER_D) / 2, AX


@lru_cache(None)
def play_mesh():
    """틈만큼 이리저리 비켜도 모든 자세가 도나: (못 도는 자세, 가장 적게 노는 각)"""
    _, a, b = play()
    bad, low = 0, 99.0
    for pr in ("ED", "CD", "QB"):
        for s in itertools.product((-1, 1), repeat=3):
            sh = (s[0] * (a + b) / 2, s[1] * (a + b) / 2, s[2] * a)
            for q in np.arange(0, 360.0 / Z, 1.0):
                r = mesh_at(pr, float(q), 0.0, sh)
                bad += r is None
                low = min(low, r[1] - r[0]) if r else low
    return bad, low


@lru_cache(None)
def play_hits():
    """틈만큼 비키고 기울어도 닿으면 안 되는 것에 안 닿나: (겹침 최대, 어디)"""
    st, worst, who = statics(), 0.0, ""
    th = play()[0] / DEG
    fix = {k: st[k] for k in ("받침 상자", "덮개", "뒤판")}
    core = at_c(tf(_cyl(R_NK + 4.5, -120.0, 120.0), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]]))      # 받침 둘레는 닿는 짝
    twr = to_y(_cyl(R_TB + 3.0, V_TB - 1, V_TT + 1.0), X1).translate((0.0, YF, ZC))
    inn = {k: m - core - twr for k, m in fix.items()}
    for be in range(0, 360, 30):
        d = movers(float(be))
        for n, m in d.items():
            g = GROUP[n]
            if g == "knob":
                for az in range(0, 360, 45):
                    c = (X1, YF + (V_TB + V_TT) / 2, ZC)
                    q = m.translate(tuple(-v for v in c)).rotate((0, -az, 0)).rotate((th, 0, 0)).rotate((0, az, 0)).translate(c)
                    for o, w in inn.items():
                        v = hit(q, w)
                        if v > worst:
                            worst, who = v, f"{n}~{o}({be}도)"
            else:
                for v3 in ((0, 0.3, 0), (0, -0.3, 0), (0, 0, 0.3), (0, 0, -0.3), (0.25, 0, 0), (-0.25, 0, 0)):
                    for o, w in inn.items():
                        v = hit(m.translate(v3), w)
                        if v > worst:
                            worst, who = v, f"{n}~{o}({be}도)"
    return worst, who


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
    X, Y, Z_ = (1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0)
    neg = lambda v: tuple(-c for c in v)   # noqa: E731

    def add(nm, prs, v):
        t = [first_touch(a, b, v) for a, b in prs]
        out.append((nm, max(t), min(hit(a.translate(tuple((x + e) * c for c in v)), b) for (a, b), x in zip(prs, t) for e in (0.3, 0.8, 1.5))))
    lug = mf.Manifold.batch_boolean([st[n] for n in LUGN], mf.OpType.Add)
    add("덮개는 덮개 꼬치에(앞으로)", [(st["덮개"], lug)], Z_)
    add("덮개 꼬치는 받침 상자에(앞으로)", [(st[n], st["받침 상자"]) for n in LUGN], Z_)
    add("손잡이 기어는 잠금 꼬치에(위로)", [(d["손잡이 기어"], st["잠금 꼬치"]) for d in ds], Y)
    add("손잡이 원판은 멈춤 꼬치에(위로)", [(d["손잡이 원판"], d["손잡이 멈춤 꼬치"]) for d in ds], Y)
    add("손잡이 원판은 탑에(아래로)", [(d["손잡이 원판"], st["받침 상자"]) for d in ds], neg(Y))
    add("틀은 덮개에(앞으로)", [(d["틀"], st["덮개"]) for d in ds], Z_)
    add("틀 기어는 덮개에(앞으로)", [(d["틀 기어"], st["덮개"]) for d in ds], Z_)
    add("틀 원판은 상자에(오른쪽으로)", [(d["틀"], st["받침 상자"] + st["덮개"]) for d in ds], X)
    add("오른쪽 원판은 상자에(왼쪽으로)", [(d["틀 기어"], st["받침 상자"] + st["덮개"]) for d in ds], neg(X))
    add("틀 기어의 등은 상자에(오른쪽으로)", [(d["틀 기어"], st["받침 상자"] + st["덮개"]) for d in ds], X)
    add("바늘 원판은 멈춤 꼬치에(왼쪽으로)", [(d["바늘 원판"], d["바늘 멈춤 꼬치"]) for d in ds], neg(X))
    add("바늘 기어는 틀에(왼쪽으로)", [(d["바늘 기어"], d["틀"]) for d in ds], neg(X))
    add("바늘 원판은 틀에(오른쪽으로)", [(d["바늘 원판"], d["틀"]) for d in ds], X)
    add("속 빈 기어는 상자에(왼쪽으로)", [(d["속 빈 기어"], st["받침 상자"] + st["덮개"] + d["유성 기어"]) for d in ds], neg(X))
    add("속 빈 기어는 상자에(오른쪽으로)", [(d["속 빈 기어"], st["받침 상자"] + st["덮개"]) for d in ds], X)
    p = [np.array([0.0, math.cos((PSI0 - a) * DEG), math.sin((PSI0 - a) * DEG)]) for a in (0.0, 70.0, 200.0)]
    for nm, s, o in (("유성 기어는 틀의 팔에(바깥으로)", 1.0, "틀"), ("유성 기어는 가운데 토막에(안으로)", -1.0, "가운데 토막")):
        prs = [(d["유성 기어"], d[o], tuple(float(v) * s for v in q)) for d, q in zip(ds, p)]
        t = [first_touch(a, b, v) for a, b, v in prs]
        out.append((nm, max(t), min(hit(a.translate(tuple((x + e) * c for c in v)), b) for (a, b, v), x in zip(prs, t) for e in (0.3, 0.8, 1.5))))
    return out


# ═════════════════ 손가락 자리와 끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리"""
    best, who, own = 40.0, "", 0.0
    for a in range(0, 360, 10):
        fz = to_y(_cyl(FING_D / 2, V_TOP - FING_L, V_TOP, R_H, 0.0, 48), X1)
        fz = at_c(move0("손잡이 원판", fz, float(a)))
        rod = at_c(move0("손잡이 원판", to_y(_cyl(HAN_R + 0.05, V_TOP - 40, V_TOP + 1, R_H, 0.0, 96), X1), float(a)))
        for k, m in all_solids(float(a)).items():
            if k == "손잡이 원판":
                own = max(own, hit(fz - rod, m))
                hub = at_c(move0(k, to_y(_cyl(R_HUB, V_D1, V_HB), X1), float(a)))
                g, k = float(fz.min_gap(hub, 40.0)), "손잡이 원판의 통"
            else:
                g = float(fz.min_gap(m, 40.0)) if _bb_hit(fz, m, best) else 99.0
            if g < best:
                best, who = g, k
    return best, who, own


@lru_cache(None)
def reach():
    """상자 속 도는 것에 손가락이 닿나: 끝이 둥근 곧은 손가락(지름 16, 10, 7.5)을 앞(곧게, 좌우·위아래 30도), 위, 아래의 2.5 mm 마다 한 자리에서 벽 안쪽 면을 1 mm 지나게 넣은 입체가 벽에 막히나. 지름마다 (자리 수, 안 막힌 수)"""
    st, out = statics(), {}
    wall = st["덮개"] + st["받침 상자"] + mf.Manifold.batch_boolean([st[n] for n in LUGN], mf.OpType.Add)
    board = st["뒤판"]
    mv = movers(0.0)
    wall = wall + mv["손잡이 기어"].trim_by_plane((0.0, 1.0, 0.0), YF + V_TB) + mv["손잡이 원판"]      # 탑의 구멍은 손잡이 축이 늘 메움(둥근 축이라 돌아도 같음)
    for d in (16.0, 10.0, 7.5):
        n = c = 0
        q = d / 2
        tip = mf.Manifold.sphere(q, 24) + _cyl(q, 0.0, 70.0, n=24)
        ways = {"앞": tip, "앞 왼쪽": tip.rotate((0, -30, 0)), "앞 오른쪽": tip.rotate((0, 30, 0)), "앞 위": tip.rotate((-30, 0, 0)), "앞 아래": tip.rotate((30, 0, 0)), "위": tip.rotate((-90.0, 0, 0)), "아래": tip.rotate((90.0, 0, 0))}
        for w, f in ways.items():
            us = np.arange(XL + 1.0, XR, 2.5)
            vs = np.arange(YF - HC + 1.0, YF + HC, 2.5) if w[0] == "앞" else np.arange(PT + 1.0, Z_IN, 2.5)
            for u in us:
                for v in vs:
                    at_ = (u, v, Z_IN - 1.0 + q) if w[0] == "앞" else ((u, YF + HC - 1.0 + q, v) if w == "위" else (u, YF - HC + 1.0 - q, v))
                    g = f.translate(tuple(float(x) for x in at_))
                    n += 1
                    c += not (hit(g, wall) > 0.2 or hit(g, board) > 0.2)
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


GROWS = ((0.0, False), (0.3, False), (-0.3, False), (0.0, True), (0.3, True), (-0.3, True))
PIN_STEP = 1.0


def nip_views():
    """밖에서 손이 닿는 도는 것(원판 셋과 손잡이)과 그 둘레: 보는 쪽마다 {이름: (무리, 윤곽, 앞면 높이)}와 자리. 상자 속은 손가락이 못 들어감(reach)"""
    far = K.D.man_project
    st = statics()
    # 위에서 봄(가로 x, 세로 -z), 높이 y
    top = lambda m: affinity.translate(far(tf(m, [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])), -X1, ZC)   # noqa: E731
    cut = lambda m, y: m ^ bx(-130.0, 130.0, y, 260.0, -60.0, 120.0)      # noqa: E731
    fixed = {k: top(cut(st[k], YF + V_D0 - 14.0)) for k in ("받침 상자", "덮개", "뒤판")}
    v1 = {"손잡이 원판": ("w", circ(R_CR, n=128), V_D1), "손잡이 원판의 통": ("w", circ(R_HUB), V_HB), "손잡이": ("w", circ(HAN_R, (R_H, 0.0)), V_TOP)}
    v1.update({k: ("fix", g.difference(circ(R_CR, n=128)), V_D0 - 0.5) for k, g in fixed.items() if not g.difference(circ(R_CR, n=128)).is_empty})
    # 왼쪽에서 봄(가로 z, 세로 y), 높이 -x
    side = lambda m: affinity.translate(far(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]])), -ZC, -YF)   # noqa: E731
    notch = lambda r, w, d: circ(r, n=128).difference(box(-w / 2, r - d, w / 2, r + 2))   # noqa: E731
    lcut, rcut = (lambda m: m ^ bx(-130.0, XL - 0.01, -10.0, 200.0, -60.0, 120.0)), (lambda m: m ^ bx(XR + 0.01, 130.0, -10.0, 200.0, -60.0, 120.0))   # noqa: E731
    v2 = {"틀 원판": ("f", notch(DIAL_R, 4.4, 4.0), 4.0), "바늘 원판": ("e", notch(PTR_R, 3.2, 2.2), 8.0), "바늘 원판의 통": ("e", circ(9.0), 17.0), "뒤판": ("fix", side(st["뒤판"]), 40.0), "바닥판": ("fix", side(st["바닥판"]), 40.0)}
    v3 = {"오른쪽 원판": ("f", notch(FD_R, 3.2, 3.5), 5.0), "뒤판": ("fix", side(st["뒤판"]), 40.0), "바닥판": ("fix", side(st["바닥판"]), 40.0)}
    for v, c in ((v2, lcut), (v3, rcut)):
        for k in ("받침 상자", "덮개"):
            g = side(c(st[k]))
            if not g.is_empty:
                v[k] = ("fix", g, 1.0)
    return {"위": v1, "왼쪽": v2, "오른쪽": v3}


SPIN = {"w": 1.0, "f": -1.0, "e": -3.0, "fix": 0.0}


@lru_cache(None)
def pinch_json(grow=0.0, thin=False):
    """[(보는 쪽, 가, 나, 힘, 손잡이 각, 벌어진 각)]와 짝마다의 가장 가까운 거리. 아무 자리도 안 뺌"""
    n, out, near = round(360 / PIN_STEP), [], []
    kw = dict(fing=10.0, squeeze=7.5) if thin else {}
    for nm, b in nip_views().items():
        bodies = {k: (g, (q.buffer(grow) if grow else q).simplify(0.02), z) for k, (g, q, z) in b.items()}
        where = lambda g, k: (SPIN[g] * k * PIN_STEP * DEG, (0.0, 0.0))   # noqa: E731
        r = pinch_ref(bodies, where, n, lambda a, b: np.full(n, R_CR * PIN_STEP * DEG), step=0.5, first=False, open_max=180.0, **kw)
        out += [[nm, *q, v["F"], v["at"][0] * PIN_STEP, v["ang"]] for q, v in r.items()]
        for a, c in itertools.combinations(bodies, 2):
            if bodies[a][0] != bodies[c][0]:
                d = [affinity.rotate(bodies[a][1], SPIN[bodies[a][0]] * t, origin=(0, 0)).distance(affinity.rotate(bodies[c][1], SPIN[bodies[c][0]] * t, origin=(0, 0))) for t in range(0, 360, 10)]
                near.append([nm, a, c, min(d), max(d)])
    return out, near


# ═════════════════ 조립 길 ═════════════════
START = 0.0
DROP = V_HB - V_TB + 0.2                           # 손잡이 기어를 탑에 넣기 전에 내려 두는 거리


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, mv, out = statics(), movers(START), []
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    go = lambda m, oth, v, far, step=1.0, off=(0.0, 0.0, 0.0): max(hits(m.translate(tuple(o + float(t) * c for o, c in zip(off, v))), oth) for t in np.arange(0.0, far + 0.01, step))   # noqa: E731
    X, Y, Z_ = (1.0, 0.0, 0.0), (0.0, 1.0, 0.0), (0.0, 0.0, 1.0)
    neg = lambda v: tuple(-c for c in v)   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    for n in ("받침 상자", *PEGS.values()):
        out.append((n, go(st[n], cur, Z_, 24.0, 3.0)))
        cur.append(st[n])
    kn = ("손잡이 기어", "손잡이 원판", "손잡이 멈춤 꼬치")
    g = mv[kn[0]]
    out.append(("손잡이 기어(앞에서 상자 속으로, 아래에서 탑으로)", max(go(g, cur, Z_, 60.0, 2.0, (0.0, -DROP, 0.0)), go(g, cur, neg(Y), DROP, 1.0))))
    cur.append(g)
    out.append(("손잡이 원판", go(mv[kn[1]], cur, Y, 24.0)))
    cur.append(mv[kn[1]])
    out.append(("손잡이 멈춤 꼬치", go(mv[kn[2]], cur, X, 60.0, 2.0) if START else min(go(mv[kn[2]], cur, v, 60.0, 2.0) for v in (X, neg(X)))))
    # 손에 들고: 틀에 바늘 기어, 바늘 원판, 꼬치, 가운데 토막과 유성 기어, 속 빈 기어, 틀 기어, 틀 꼬치
    p = tuple(float(v) for v in (0.0, math.cos(PSI0 * DEG), math.sin(PSI0 * DEG)))
    a = (0.0, math.cos((PSI0 + HP) * DEG), math.sin((PSI0 + HP) * DEG))
    hand = [mv["틀"]]
    for n, v, far in (("바늘 기어", X, 70.0), ("바늘 원판", neg(X), 30.0), ("바늘 멈춤 꼬치", tuple(float(q) for q in a), 40.0), ("가운데 토막", X, 60.0), ("유성 기어", X, 60.0), ("속 빈 기어", X, 60.0), ("틀 기어", X, 100.0), ("틀 꼬치", p, 70.0)):
        out.append((n, go(mv[n], hand, v, far)))
        hand.append(mv[n])
    # 손잡이 기어를 들어 올리고 가로축을 앞에서 넣은 다음 내림
    up = [mv[n].translate((0.0, LIFT, 0.0)) for n in kn]
    rest = [q for q in cur if q is not g and q is not mv[kn[1]]]
    rotor = mf.Manifold.compose(hand)
    out.append(("손잡이 기어를 들어 올림", max(go(m, rest, Y, LIFT, 1.0) for m in [mv[n] for n in kn])))
    out.append(("가로축", go(rotor, rest + up, Z_, 60.0, 1.0)))
    out.append(("손잡이 기어를 내림", go(mv[kn[0]], rest + hand, Y, LIFT, 0.5)))
    cur = rest + [mv[n] for n in kn] + hand
    out.append(("잠금 꼬치", go(st["잠금 꼬치"], cur, neg(X), 70.0, 2.0)))
    cur.append(st["잠금 꼬치"])
    out.append(("덮개", go(st["덮개"], cur, Z_, 60.0, 1.0)))
    cur.append(st["덮개"])
    for (x, _), n in zip(LUGS, LUGN):
        out.append((n, min(go(st[n], cur, v, 60.0, 2.0) for v in (X, neg(X)))))
        cur.append(st[n])
    return out


# ═════════════════ 무거운 셈을 나눠 하기 ═════════════════
def lock_scan(k):
    """마찰 LOCK_NEED 에서 0.5도마다 두 쪽으로 잠기나: (잠기는 자세 수, 잠기기 시작하는 마찰: 한쪽, 반대쪽)"""
    bad = 0
    for way in (1, -1):
        for be in np.arange(0.0, 360.0, 0.5):
            ch = chain(float(be), way, LOCK_NEED, 1.0, k)
            bad += ch is None or any(hand_force(float(be), way, LOCK_NEED, ch, h) is None for h in HANDS)
    return bad, lock_mu(k)


def fat_table():
    """[(이름, 못 도는 자세 수, 가장 적게 노는 각, 최댓값)]: 세 가지 맞물림 모두"""
    out = []
    for k, f in enumerate(FAT):
        r = [q for p in ("ED", "CD", "QB") for q in mesh_run(p, k)]
        ok = [q[1] - q[0] for q in r if q] or [0.0]
        out.append((f[0], sum(q is None for q in r), min(ok), max(ok)))
    return out


def hand_part(a):
    """손잡이에 드는 힘(N)"""
    mu, load, rps = a
    return hand_need(mu, load, rps)


HAND_CASES = [(m, 0.0, 0.0) for m in MUS] + [(m, 1.0, 0.0) for m in MUS] + [(m, 0.0, 2.0) for m in (0.3, 0.5, 0.77)]
JOBS = ["stress_rows()", "stress_rows(True)", "reach()", "nominal_overlaps(0,2)", "nominal_overlaps(1,2)"] + ["lock_scan({}) lock_scan({}) lock_scan({})".format(*q) for q in ((0, 3, 6), (1, 4, 7), (2, 5, 8))]
JOBS += [" ".join(f"hand_part({a})".replace(" ", "") for a in HAND_CASES[i::2]) for i in range(2)]
JOBS += ["keep_report() finger_scan() solid_agree() lash_solid() play_mesh() play_hits() anchor_pull() fat_table() assembly_path()", " ".join(f"pinch_json({g},{t})" for g, t in GROWS)]
FAR_MAX = 2                                        # 한꺼번에 도는 파이썬 수(이 파이썬까지). 컴퓨터를 함께 쓰므로 둘, 낮은 우선순위로


def far_run():
    """무거운 셈을 파이썬 둘(다른 하나와 이 파이썬)이 한 줄에 서서 나눠 함. 셈은 이 파일의 함수 그대로. 꼬치 지름은 환경 변수로 이어짐"""
    here = os.path.dirname(os.path.abspath(__file__))
    code = "import sys, json; sys.path[:0] = [{!r}, {!r}]; import n226 as n; print('@@' + json.dumps({{q: eval('n.' + q) for q in sys.argv[1:]}}, default=float))".format(os.path.dirname(here), here)
    env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONDONTWRITEBYTECODE="1", MM507_SKEWER=str(K.SKEWER_D), OPENBLAS_NUM_THREADS="1", OMP_NUM_THREADS="1")
    low = getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0)
    todo, out, lock = list(JOBS), {}, threading.Lock()

    def take():
        with lock:
            return todo.pop(0) if todo else None

    def other():
        while (q := take()) is not None:
            d = subprocess.run([sys.executable, "-c", code, *q.split()], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env, creationflags=low)
            tx = d.stdout.decode("utf-8")
            if d.returncode or "@@" not in tx:
                raise RuntimeError("나눠 한 셈이 끝나지 않음\n" + d.stderr.decode("utf-8", "replace")[-1500:])
            out.update(json.loads(tx.split("@@")[1]))
    with ThreadPoolExecutor(FAR_MAX - 1) as pool:
        ps = [pool.submit(other) for _ in range(FAR_MAX - 1)]
        while (q := take()) is not None:
            for w in q.split():
                out[w] = json.loads(json.dumps(eval(w, globals()), default=float))
        for p in ps:
            p.result()
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return tidy(m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2])))


flip = lambda m: m.rotate((180.0, 0.0, 0.0))        # noqa: E731
mk_ = lambda f: lru_cache(None)(f)                  # noqa: E731
PARTS = [
    dict(file="226-base.stl", label="받침 상자(탑 한 몸)", count=1, make=mk_(lambda: _flat(base_local())), pose="뒤판에 닿는 넓은 면을 바닥에 놓고 뽑아요"),
    dict(file="226-cover.stl", label="덮개", count=1, make=mk_(lambda: _flat(flip(cover_local()))), pose="살창이 있는 앞면을 바닥에 놓고 뒤집어 뽑아요"),
    dict(file="226-knobgear.stl", label=f"손잡이 기어(이 {Z}개, 세로축 한 몸)", count=1, make=mk_(lambda: _flat(knob_gear_local())), pose="이의 좁은 쪽을 바닥에 놓고 축이 위로 서게 뽑아요"),
    dict(file="226-crank.stl", label="손잡이 원판", count=1, make=mk_(lambda: _flat(crank_local())), pose="평평한 아랫면을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
    dict(file="226-framegear.stl", label=f"틀 기어(이 {Z}개, 긴 축과 오른쪽 원판 한 몸)", count=1, make=mk_(lambda: _flat(flip(frame_shaft_local()))), pose="둥근 원판을 바닥에 놓고 긴 축이 위로 서게 뽑아요"),
    dict(file="226-sleeve.stl", label=f"속 빈 기어(이 {Z}개짜리 두 기어 한 몸)", count=1, make=mk_(lambda: _flat(sleeve_local())), pose="등이 평평한 기어 쪽의 이가 바닥에 오게 세워 뽑아요"),
    dict(file="226-planet.stl", label=f"유성 기어(이 {Z}개)", count=1, make=mk_(lambda: _flat(flip(planet_local()))), pose="평평한 등을 바닥에 놓고 뽑아요"),
    dict(file="226-needlegear.stl", label=f"바늘 기어(이 {Z}개, 가는 축 한 몸)", count=1, make=mk_(lambda: _flat(needle_gear_local())), pose="이의 좁은 쪽을 바닥에 놓고 축이 위로 서게 뽑아요"),
    dict(file="226-frame.stl", label="틀(큰 원판과 두 팔 한 몸)", count=1, make=mk_(lambda: _flat(flip(frame_local()))), pose="둥근 원판을 바닥에 놓고 두 팔이 위로 서게 뽑아요"),
    dict(file="226-pointer.stl", label="바늘 원판", count=1, make=mk_(lambda: _flat(pointer_local())), pose="넓은 면을 바닥에 놓고 뽑아요"),
    dict(file="226-block.stl", label="가운데 토막", count=1, make=mk_(lambda: _flat(flip(block_local()))), pose="굵은 쪽을 바닥에 놓고 세워 뽑아요"),
]
SKEWERS = [
    dict(len=SK_PEG, count=len(H_ANCH), use="받침 꼬치(받침 상자를 지나 뒤판에)", at=list(H_ANCH)),
    dict(len=COT_E, count=1, use="바늘 멈춤 꼬치(바늘 원판을 바늘 기어의 축에 잠금)", at=[]),
    dict(len=COT_B, count=1, use="손잡이 멈춤 꼬치(손잡이 원판을 세로축에 잠금)", at=[]),
    dict(len=SK_CV, count=len(LUGS), use="덮개 꼬치(덮개를 받침 상자에 잠금)", at=[]),
    dict(len=SK_LK, count=1, use="잠금 꼬치(세로축이 위로 안 빠지게)", at=[]),
    dict(len=SK_AX, count=1, use="틀 꼬치(유성 기어의 축이면서 틀과 긴 축을 이음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 글 ═════════════════
_len = {}
for _q in SKEWERS:
    _len[_q["len"]] = _len.get(_q["len"], 0) + _q["count"]
CUT_TXT = ", ".join(f"{a} mm {b}개" for a, b in sorted(_len.items()))
LASH, LASH_F = 10.0, 2.0                           # 손잡이를 붙잡을 때 바늘과 틀이 한쪽으로 노는 각(도): 검사가 실측과 맞춰 봄
GUIDE = dict(
    principle="비스듬한 이가 난 원뿔 모양의 기어를 베벨 기어라고 해요. 여기에는 크기와 이의 수가 같은 베벨 기어가 여섯 개 있어요. "
              "맨 위의 손잡이 기어를 돌리면 오른쪽 틀 기어와 왼쪽 속 빈 기어가 같은 빠르기로 서로 거꾸로 돌아요. 틀 기어의 긴 축은 틀을 함께 돌려요. "
              "틀은 유성 기어를 품고 도는 둥근 뼈대예요. 유성 기어는 다른 기어의 둘레를 돌면서 스스로도 도는 기어예요. "
              "유성 기어는 거꾸로 도는 속 빈 기어를 밟고 굴러요. 그래서 바늘 기어는 틀을 두 배 빠르기로 앞질러 가요. "
              "손잡이를 한 바퀴 돌리면 틀은 한 바퀴, 바늘은 세 바퀴 돌아요. 바늘이 틀의 표시를 꼭 두 번 앞질러요. 틀에서 본 바늘의 빠르기가 두 배라는 뜻이에요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 기어의 이 사이에 붙은 부스러기도 떼어요.",
        f"받침 상자를 뒤판에 대요. 높은 탑이 위로 오게 해요. {SK_PEG} mm 꼬치 {len(H_ANCH)}개를 {'·'.join(H_ANCH)} 구멍에 꽂아요. 꼬치 끝이 상자의 도톰한 자리와 나란해질 때까지 밀어요.",
        f"손잡이 기어의 축을 상자 안쪽 아래에서 탑의 구멍으로 밀어 올려요. 위로 나온 축에 손잡이 원판을 끼워요. {COT_B} mm 꼬치 1개를 손잡이 원판의 통 옆 구멍에 밀어 넣어 둘을 묶어요.",
        f"틀을 손에 들어요. 바늘 기어의 가는 축을 두 팔 사이에서 틀의 구멍에 넣어요. 큰 원판 밖으로 나온 끝에 바늘 원판을 끼워요. {COT_E} mm 꼬치 1개를 바늘 원판의 통 옆 구멍에 밀어 넣어요. 바늘 원판과 큰 원판의 홈이 나란한지 봐요.",
        "틀 기어의 긴 축에 속 빈 기어를 끼워요. 등이 평평한 기어가 축의 끝 쪽에 와요. 등이 비스듬한 기어는 틀 기어의 이를 마주 봐요.",
        f"틀의 두 팔 사이에 가운데 토막과 유성 기어를 넣어요. 토막의 굵은 쪽에 유성 기어가 와요. 유성 기어의 볼록한 통이 토막을 보게 해요. 긴 축의 끝을 토막의 구멍에 꽂아요. 큰 원판의 홈과 오른쪽 원판의 홈을 같은 쪽에 맞춰요. {SK_AX} mm 꼬치 1개를 팔, 유성 기어, 토막, 팔의 차례로 꿰어요.",
        f"손잡이 원판을 위로 조금 들어 올린 채로 있어요. 다 꿴 가로축을 상자의 둥근 턱 셋에 얹어요. 홈은 모두 위를 봐요. 손잡이 원판을 내려 이를 맞물려요. 안 맞물리면 조금 돌려요. {SK_LK} mm 꼬치 1개를 탑의 왼쪽 옆구멍에 밀어 넣어요. 이제 손잡이가 위로 안 빠져요.",
        f"덮개를 앞에서 씌워요. 위의 고리 둘과 아래의 고리 하나가 상자의 고리 사이에 들어가요. {SK_CV} mm 꼬치 {len(LUGS)}개를 고리에 옆으로 밀어 넣어 잠가요.",
        "손잡이를 천천히 돌려요. 왼쪽의 두 원판이 다 움직이기 시작하면 멈춰요. 이의 틈이 메워진 거예요. 바늘 원판의 홈이 큰 원판의 홈에서 어느 쪽에 있는지 봐 두어요. 그 자리에서 손잡이를 같은 쪽으로 한 바퀴 더 돌려요. 바늘의 홈이 큰 원판의 홈을 몇 번 앞지르고 처음 자리로 돌아오는지 세어요. 거꾸로 돌려도 돌아가요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 바늘은 몇 바퀴 돌았나요? 바늘이 큰 원판의 홈을 앞지른 횟수와 왜 다를까요?",
         "속 빈 기어를 못 돌게 붙잡아 둔다면 바늘은 틀보다 몇 배 빨리 돌까요? 유성 기어가 멈춰 있는 기어 위를 구른다고 생각해 봐요."],
    simplify=[
        "이어진 차례와 도는 빠르기는 책의 기계를 본뜬 3D 설계(모델)와 같아요. 책은 나가는 기어가 두 배 빠르다고 해요. 그것은 틀에서 본 빠르기예요. 멈춰 있는 뒤판에서 보면 세 배예요. 그래서 두 가지를 모두 셀 수 있게 원판을 둘 달았어요. 큰 원판은 틀과 함께, 바늘 원판은 바늘 기어와 함께 돌아요.",
        f"여섯 기어의 이는 20개에서 {Z}개로 똑같이 줄였어요. 이를 굵게 해서 안 부러지게 하려고요. 이의 수가 서로 같으니 빠르기의 비는 그대로예요.",
        "이끝의 길이는 기어마다 조금씩 달라요. 미는 기어는 길고 밀리는 기어는 짧아요. 이가 서로 다가오며 비빌 때 생기는 뻑뻑함을 줄이려고요.",
        f"굵게 뽑혀도 안 끼게 이 사이를 띄웠어요. 손잡이를 붙잡고 바늘 원판을 돌리면 한쪽으로 {LASH:.0f}도쯤 놀아요. 큰 원판은 {LASH_F:.0f}도쯤 놀아요. 네 군데의 틈이 더해져서 바늘이 더 많이 놀아요.",
        "모델의 틀은 긴 축에 바로 붙어 있어요. 여기서는 끼울 수 있게 나누었어요. 가운데 토막과 긴 꼬치 하나가 틀과 긴 축을 한 몸처럼 이어요. 이 꼬치는 유성 기어의 축이기도 해요.",
        "모델은 기어가 밖에 드러나 있어요. 여기서는 손가락이 이 사이에 안 끼게 상자와 덮개로 감쌌어요. 덮개와 위아래 벽에는 좁은 틈을 많이 냈어요. 그 사이로 기어가 도는 것을 볼 수 있어요.",
        f"책에는 손잡이가 없어요. 여기서는 위쪽 축에 손잡이 원판을 달았어요. 손잡이는 축에서 {R_H:g} mm 떨어져 있어요.",
    ],
    note="서포트(허공에 뜬 곳을 받치는 기둥)는 필요 없어요. 모든 부품을 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 뽑아요. "
         "틀 기어와 바늘 기어는 길게 서서 뽑혀요. 손잡이 기어, 속 빈 기어, 바늘 기어는 이의 뾰족한 끝부터 뽑혀요. 이 네 부품은 바닥에서 떨어지지 않게 브림(둘레에 까는 얇은 판)을 두르고, 다 뽑으면 떼어요. "
         "첫 층이 옆으로 퍼지면(코끼리 발) 칼로 살살 다듬어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 15) for m in movers(a).values()] + [statics()[n].bounding_box() for n in ("받침 상자", "덮개", "잠금 꼬치") + LUGN]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs), max(b[5] for b in bs)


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
def tooth_tips():
    """실제 입체에서 잰 이끝의 두께(가장 얇은 작은 끝에서 0.1 mm 안쪽을 잘라, 이끝에서 0.05 mm 안쪽의 둥근 줄이 이를 지나는 길이): {기어: (최솟값, 이의 수)}"""
    out, sl = {}, sleeve_local()
    for nm, kd, m in (("손잡이 기어", "B", knob_gear_local()), ("틀 기어", "Q", frame_shaft_local()), ("속 빈 기어(손잡이 쪽)", "Q", tf(sl, [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, X1 - X2]])), ("속 빈 기어(유성 쪽)", "C", sl), ("유성 기어", "D", planet_local()), ("바늘 기어", "E", needle_gear_local())):
        z = a0_(kd) + 0.1
        c = K.D.man_slice(m, z).intersection(circ(z + 2 * ad_(kd) * C45 - 0.05, n=720).exterior)
        c = shapely.line_merge(c) if c.geom_type == "MultiLineString" else c
        g = getattr(c, "geoms", [c])
        out[nm] = (min(q.length for q in g), len(g))
    return out


def support_faces(m):
    """뽑는 자세에서 45도 넘게 뜬 면의 넓이와 그 높이들"""
    tm = K.to_mesh(m)
    q = (tm.face_normals[:, 2] < -0.72) & (tm.triangles_center[:, 2] > 0.05)
    a, z = tm.area_faces[q], tm.triangles_center[q, 2]
    return float(a.sum()), sorted({round(float(v), 1) for v, s in zip(z, a) if s > 0.5})


@lru_cache(None)
def seen():
    """앞에서 본 도는 부품(상자 속의 기어와 틀)이 덮개의 살창 사이로 보이는 몫: (한 바퀴 평균, 가장 가릴 때)"""
    st, out = statics(), []
    cov = unary_union([K.D.man_plan(st["덮개"]), K.D.man_plan(st["받침 상자"].trim_by_plane((0.0, 0.0, 1.0), ZC))])
    for a in range(0, 360, 30):
        g = unary_union([K.D.man_project(m) for n, m in movers(float(a)).items() if n in ("손잡이 기어", "틀 기어", "속 빈 기어", "유성 기어", "바늘 기어", "틀")])
        g = g.intersection(box(XL, YF - HC, XR, YF + HC))
        out.append(1 - g.intersection(cov).area / g.area)
    return sum(out) / len(out), min(out)


def check():
    R, rows = far_run(), []
    lo_x, hi_x, lo_y, hi_y, hi_z = extent()
    wl, vis = _walls(), seen()
    add = lambda n, ok, tx: rows.append(K.row(n, ok, tx))   # noqa: E731
    S_ = GUIDE["steps"]
    add("자리: 꼬치가 뒤판 구멍에, 모든 부품이 뒤판 너비 안, 바닥판에 안 닿음", all(K.name_of(*K.hole(n)) == n for n in H_ANCH) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and lo_y >= K.BASE_TOP + 2,
        f"받침 꼬치 {'·'.join(H_ANCH)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f}, 앞 끝 {hi_z:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, 뒤판 윗변 {K.BOARD_Y[1]:g}: 손잡이만 그 위로 나옴, 바닥판 윗면 {K.BASE_TOP:g})")
    w = {k: angles(1.0)[k] for k in ("frame", "sleeve", "needle", "planet")}
    # 맞물린 네 곳에서 두 이의 빠르기가 같은지(피치 점에서)로 비를 다시 셈: 틀 = -손잡이, 속 빈 = +손잡이, 유성 = 틀에서 본 속 빈의 거꾸로, 바늘 = 틀 + 유성
    f_, c_ = -1.0, 1.0
    e_ = f_ - (c_ - f_)
    add("원본과 같은 움직임: 손잡이 한 바퀴에 틀 한 바퀴, 바늘 세 바퀴(같은 쪽), 틀에서 본 바늘은 두 바퀴", abs(w["frame"] - f_) + abs(w["sleeve"] - c_) + abs(w["needle"] - e_) < 1e-9 and abs(abs(w["needle"] / w["frame"]) - 3) < 1e-9 and abs(abs(w["needle"] - w["frame"]) - 2) < 1e-9,
        f"손잡이 1 바퀴에 틀 {w['frame']:+g}, 속 빈 기어 {w['sleeve']:+g}, 바늘 {w['needle']:+g}, 틀에서 본 바늘 {w['needle'] - w['frame']:+g} 바퀴. 여섯 기어의 이 {Z}개로 같음(모델 20개). 바늘이 큰 원판의 홈을 앞지르는 횟수 2. 헛도는 {LASH:g}도는 앞지르는 때를 손잡이로 {LASH / 2:g}도 옮길 뿐이고(앞지름은 180도마다) 횟수는 그대로")
    q = [R[f"nominal_overlaps({j},2)"] for j in range(2)]
    v1, w1, _ = max(q)
    add("실제 입체끼리 겹침 0(한 바퀴 동안)", v1 <= TOL_V, f"{sum(x[2] for x in q)}자세(2.5도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1}")
    a, b, n = R["solid_agree()"]
    add("이 옆면으로 셈한 맞물림이 실제 입체와 같음", a <= TOL_V and b > 0.05, f"네 맞물림 {n}곳: 셈한 끝에서 0.2도 안쪽이면 겹침 {a:.4f}, 0.8도 바깥이면 {b:.3f} 세제곱 mm 넘게 겹침")
    ft = R["fat_table()"]
    add("뽑은 윤곽이 한쪽으로 0.3 mm 씩 통통하거나 홀쭉해도, 축이 0.3 mm 비켜도 한 바퀴 내내 돎", all(v[1] == 0 and v[2] >= 0.5 for v in ft), "못 도는 자세 수와 노는 각(두 쪽 합): " + "; ".join(f"{v[0]}: {v[1]}개, {v[2]:.1f}~{v[3]:.1f}도" for v in ft))
    lk = [R[f"lock_scan({k})"] for k in range(len(FAT))]
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상(0.5도마다, 두 방향)", all(v[0] == 0 for v in lk), f"이 네 곳과 모든 축·옆면에 같은 마찰, 손잡이 끝에서 7.5 mm·맨 끝 곱하기 곧게·위아래 15도. 마찰 {LOCK_NEED:g} 에서 잠기는 자세 수, 그리고 9.5도마다 본 잠기기 시작하는 마찰(앞·거꾸로): " + "; ".join(f"{f[0]}: {v[0]}개, {v[1][0]:.2f}·{v[1][1]:.2f}" for f, v in zip(FAT, lk)))
    n1, gap = R["play_mesh()"]
    pv, pw = R["play_hits()"]
    add("놀음: 축들이 틈만큼 비키고 기울어도 맞물려 돌고 다른 부품에 안 닿음", n1 == 0 and gap >= 0.5 and pv <= TOL_V, f"손잡이 축 기울기 {play()[0] / DEG:.2f}도, 옆으로 {play()[1]:.2f}, 축 방향 {play()[2]:.2f} mm. 못 도는 자세 {n1}개, 가장 적게 노는 각 {gap:.1f}도. 붙박이와의 겹침 최대 {pv:.4f} 세제곱 mm {pw}")
    ht = {q: R[f"hand_part({q})".replace(" ", "")] for q in HAND_CASES}
    tx = lambda v: "못 돎" if v is None else f"{v:.2f}"   # noqa: E731
    ok_ = lambda v, k: all(x is not None and x <= HAND / k for x in v)   # noqa: E731
    line = lambda qs: ", ".join(f"마찰 {q[0]} {tx(ht[q][0])}·{tx(ht[q][1])}" for q in qs)   # noqa: E731
    c0, c1, c2 = HAND_CASES[:4], HAND_CASES[4:8], HAND_CASES[8:]
    add("손 10 뉴턴 안에서 천천히 돌아감(마찰 0.5 에서 5배 넘게 남음)", all(ok_(ht[q], 5) for q in c0), "가장 나쁜 자리와 손 방향, 앞·거꾸로: " + line(c0) + " 뉴턴")
    add("손 10 뉴턴으로 넉넉히 돌아감(바늘 원판 테에 1 뉴턴 짐, 마찰 0.5, 손을 15도 비스듬히 밀 때까지 1.5배 이상)", all(ok_(ht[q], 1.5) for q in c1), line(c1) + " 뉴턴")
    add("1초에 두 바퀴로 돌려도 손 10 뉴턴 안(마찰 0.5 에서 5배, 0.77 에서 1.1배 이상)", ok_(ht[c2[1]], 5) and ok_(ht[c2[2]], 1.1), "반 바퀴 만에 빨라지는 힘과 유성 기어가 바깥으로 쏠리는 힘까지: " + line(c2) + " 뉴턴")
    kp = R["keep_report()"]
    add("손으로 당겨도 안 빠짐: 모양이 막음(입체를 옮겨 봄)", all(f <= 1.1 and v > 0.3 for _, f, v in kp), "; ".join(f"{n} {f:.2f} mm 가서 닿고 {v:.1f}" for n, f, v in kp) + " 세제곱 mm 넘게 걸림. 꼬치는 구멍에 꼭 끼움")
    (ln, lf), (la, lb) = lash(), R["lash_solid()"]
    add("헛도는 양을 재어 글에 적음", abs(ln - LASH) <= 0.6 and abs(lf - LASH_F) <= 0.3 and la <= TOL_V and lb > 0.0, f"손잡이를 붙박을 때 한쪽으로 노는 각의 최댓값: 바늘 {ln:.1f}도(글 {LASH:g}도), 틀 {lf:.1f}도(글 {LASH_F:g}도). 다섯 기어를 실제 입체로 셈한 각의 93퍼센트까지 돌리면 겹침 {la:.4f}, 107퍼센트면 네 곳 모두 {lb:.4f} 세제곱 mm 넘게 겹침")
    st, s2 = R["stress_rows()"], R["stress_rows(True)"]
    add(f"부러지지 않음(이까지 모두 벽 네 겹만 셈, 마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(q[1] <= q[2] for q in st),
        "손잡이(끝과 원판 테)를 50 뉴턴으로 돌리고 바늘이나 틀 원판을 10 까지 붙잡을 때, 50 까지 붙잡고 손잡이를 10 으로 돌릴 때, 바늘이나 틀 원판을 50 으로 돌리고 손잡이를 10 까지 버틸 때, 원판 셋의 테·손잡이 끝·덮개를 50 으로 밀거나 당길 때. " + "; ".join(f"{q[0]} {q[1]:.1f}(한계 {q[2]:.1f})" for q in st)
        + ". 참고(두 손이 다 50 뉴턴으로 맞비틂, 판정에 안 넣음), 한계를 넘는 것: " + ("; ".join(f"{q[0]} {q[1]:.1f}(한계 {q[2]:.1f})" for q in s2 if q[1] > q[2]) or "없음"))
    ap_ = R["anchor_pull()"]
    add(f"받침 꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, "손 50 뉴턴을 26방향으로: " + ", ".join(f"{k} {v:.1f}" for k, v in ap_.items()) + " 뉴턴")
    fg, fw, own = R["finger_scan()"]
    add(f"손잡이: 축에서 18 mm 이상, 굵은 한 몸, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", R_H >= 18 and fg >= FING_NEED and own <= TOL_V, f"축에서 {R_H:g}, 지름 {2 * HAN_R:g}, 가장 가까운 것 {fw} {fg:.2f} mm. 손잡이는 뒤판 위에서 세로축을 돌고 앞으로 가장 나온 때 {ZC + R_H + HAN_R:.1f} mm(손잡이 원판 테 {ZC + R_CR:.1f}, 덮개 앞면 {Z_FR:.1f})")
    pn = {q: R[f"pinch_json({q[0]},{q[1]})"] for q in GROWS}
    tx_ = lambda q: "{}에서 본 {}~{} {:.1f} 뉴턴(손잡이 {:.0f}도, 벌어진 각 {:.0f}도)".format(*q)   # noqa: E731
    big = lambda v: tx_(max(v, key=lambda z: z[3])) if v else "닫히는 틈 없음"   # noqa: E731
    add(f"손가락 끼임(공통 셈법, 1도·0.5 mm 마다, 윤곽 그대로와 0.3 mm 통통·홀쭉): 닫히는 틈에서 {PINCH_LIM:.1f} 뉴턴 아래", all(v[3] <= PINCH_LIM for q in GROWS for v in pn[q][0]),
        "밖에서 닿는 도는 것은 둥근 원판 셋과 손잡이뿐. 위·왼쪽·오른쪽에서 본 모든 쌍, 뺀 자리 0곳. " + "; ".join(f"윤곽 {g:+.1f} mm{' 가는 손가락(지름 10 이 7.5 까지)' if t else ''}: {big(pn[g, t][0])}" for g, t in GROWS))
    rc = R["reach()"]
    add("상자 속 기어에 손가락이 안 닿음(실제 입체에 지름 16·10·7.5 손가락을 앞·비스듬한 앞 넷·위·아래에서 넣어 봄)", all(v[1] == 0 for v in rc.values()), "; ".join(f"지름 {k} {v[0]}자리 가운데 들어간 곳 {v[1]}" for k, v in rc.items()) + f". 살창 틈의 폭 {SLIT:g} mm")
    ap = R["assembly_path()"]
    w = max(ap, key=lambda q: q[1])
    add("조립 순서대로 끼울 때 걸리는 데 없음(실제 입체를 움직임)", w[1] <= TOL_V, ", ".join(n for n, _ in ap) + f": 겹침 최대 {w[1]:.4f} 세제곱 mm {w[0] if w[1] > 0 else ''}")
    add("앞에서 기어가 보임: 한 바퀴 평균 50퍼센트 이상", vis[0] >= 0.5, f"상자 속의 기어 다섯과 틀 전체(벽과 굵은 살에 가린 곳까지 셈)에서 앞 살창 사이로 보이는 몫 평균 {vis[0] * 100:.1f}퍼센트, 가장 가릴 때 {vis[1] * 100:.1f}퍼센트")
    tt = tooth_tips()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면), 이끝은 0.8 mm 이상(노즐 두 줄, n196 과 같음)", min(wl.values()) >= K.MIN_WALL and all(v >= 0.8 and c == Z for v, c in tt.values()), ", ".join(f"{q['label'].split('(')[0]} {wl[q['file']]:.2f}" for q in PARTS if wl[q["file"]] < 90) + ". 이끝을 입체에서 잘라 잰 가장 얇은 곳(작은 끝): " + ", ".join(f"{k} {v:.2f}({c}개)" for k, (v, c) in tt.items()))
    tip = SK_BACK + SK_PEG
    add("꼬치 길이 5 mm 단위·15 이상, 앞 끝 60 mm 이내, 묻힘", tip <= Z_PAD and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK <= -K.BOARD_T and Z_LG + 3 <= 60, f"{CUT_TXT}; 받침 꼬치 앞 끝 {tip:.1f}(부품 {Z_PAD:.1f}), 덮개 꼬치 {Z_LG:.1f}. 뒤판에 꽂지 않는 틀 꼬치는 상자 속에서 가로축을 돌며 가장 앞일 때 {ZC + SK_AX / 2:.1f}")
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


def draw_count(f, x0, y0, w, h):
    """손잡이 각에 따른 틀 원판과 바늘 원판의 바퀴 수 그래프(왼쪽 위 x0, y0, 폭 w, 높이 h 픽셀)"""
    n1 = lambda v: f"{v:.1f}"            # 숫자는 소수 첫째 자리까지
    X = lambda a: x0 + a / 360.0 * w     # 각도(도) -> x 픽셀
    Y = lambda r: y0 + h - r / 3.0 * h   # 바퀴 수 -> y 픽셀 (아래로 +)

    raw = f.raw
    tx, grid, blue = "#334155", "#cbd5e1", "#2563eb"

    # 세로 격자와 눈금 글자(0,60,...,360도, 네모 아래 18픽셀, 가운데 맞춤)
    for deg in range(0, 361, 60):
        x = X(deg)
        raw(f'<line x1="{n1(x)}" y1="{n1(y0)}" x2="{n1(x)}" y2="{n1(y0 + h)}" stroke="{grid}" stroke-width="1"/>')
        raw(f'<text x="{n1(x)}" y="{n1(y0 + h + 18)}" font-size="11" fill="{tx}" text-anchor="middle">{deg}도</text>')

    # 가로 격자와 왼쪽 글자(0,1,2,3바퀴, 오른쪽 맞춤)
    for r in range(0, 4):
        y = Y(r)
        raw(f'<line x1="{n1(x0)}" y1="{n1(y)}" x2="{n1(x0 + w)}" y2="{n1(y)}" stroke="{grid}" stroke-width="1"/>')
        raw(f'<text x="{n1(x0 - 6)}" y="{n1(y + 4)}" font-size="11" fill="{tx}" text-anchor="end">{r}바퀴</text>')

    # 두 선은 모두 직선: 노랑 틀 원판 = 각/360, 빨강 바늘 원판 = 3*각/360
    raw(f'<line x1="{n1(X(0))}" y1="{n1(Y(0))}" x2="{n1(X(360))}" y2="{n1(Y(1))}" stroke="#ca8a04" stroke-width="3"/>')
    raw(f'<line x1="{n1(X(0))}" y1="{n1(Y(0))}" x2="{n1(X(360))}" y2="{n1(Y(3))}" stroke="#dc2626" stroke-width="3"/>')

    # 선 끝 표지(오른쪽 바깥 8픽셀, 각 선과 같은 색)
    raw(f'<text x="{n1(x0 + w + 8)}" y="{n1(Y(1) + 4)}" font-size="11" fill="#ca8a04">틀 원판 1바퀴</text>')
    raw(f'<text x="{n1(x0 + w + 8)}" y="{n1(Y(3) + 4)}" font-size="11" fill="#dc2626">바늘 원판 3바퀴</text>')

    # 바늘이 틀을 앞지르는 순간(차이 1, 2바퀴 = 각 180, 360도)
    for deg, label in ((180.0, "한 번 앞지름"), (360.0, "두 번 앞지름")):
        xm, yf, yn = X(deg), Y(deg / 360.0), Y(3.0 * deg / 360.0)
        # 파란 세로 점선(그래프 위~아래)
        raw(f'<line x1="{n1(xm)}" y1="{n1(y0)}" x2="{n1(xm)}" y2="{n1(y0 + h)}" stroke="{blue}" stroke-width="1" stroke-dasharray="4,4"/>')
        # 두 선 사이를 잇는 세로 막대와 양끝 짧은 가로줄(I자 모양)
        raw(f'<line x1="{n1(xm)}" y1="{n1(yf)}" x2="{n1(xm)}" y2="{n1(yn)}" stroke="{blue}" stroke-width="2"/>')
        raw(f'<line x1="{n1(xm - 5)}" y1="{n1(yf)}" x2="{n1(xm + 5)}" y2="{n1(yf)}" stroke="{blue}" stroke-width="2"/>')
        raw(f'<line x1="{n1(xm - 5)}" y1="{n1(yn)}" x2="{n1(xm + 5)}" y2="{n1(yn)}" stroke="{blue}" stroke-width="2"/>')
        # 막대 왼쪽 6픽셀, 파란 글자(오른쪽 맞춤)
        raw(f'<text x="{n1(xm + (8 if deg < 200 else -6))}" y="{n1((yf + yn) / 2.0 + 4)}" font-size="12" fill="{blue}" text-anchor="{'start' if deg < 200 else 'end'}">{label}</text>')

    # 그래프 네모 테두리
    raw(f'<rect x="{n1(x0)}" y="{n1(y0)}" width="{n1(w)}" height="{n1(h)}" fill="none" stroke="{tx}" stroke-width="1"/>')

    # 제목(네모 위 10픽셀, 왼쪽 맞춤)
    raw(f'<text x="{n1(x0)}" y="{n1(y0 - 10)}" font-size="13" fill="{tx}">손잡이를 한 바퀴 돌리는 동안</text>')


def draw_dial(f, cx, cy, s, a_frame, a_ptr, title):
    """겹친 두 원판 다이얼을 정면에서 본 SVG 조각을 f.raw()로 추가한다.

    각도는 도 단위, 위쪽이 0, 시계 반대 방향이 +. s는 1mm당 픽셀 수.
    """
    def n(v):
        return f"{v:.2f}"  # 소수 둘째 자리까지

    # 큰 원판 (틀 원판)
    f.raw(f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(DIAL_R * s)}" '
          f'fill="#fde68a" stroke="#a16207" stroke-width="2"/>')

    # 큰 원판 테두리의 네모 홈(흰색)
    # SVG 의 회전은 시계 방향이 + 라서 부호를 뒤집음
    f.raw(
        f'<g transform="rotate({n(-a_frame)} {n(cx)} {n(cy)})">'
        f'<rect x="{n(cx - 2.2 * s)}" y="{n(cy - DIAL_R * s)}" '
        f'width="{n(4.4 * s)}" height="{n(4 * s)}" '
        f'fill="#ffffff" stroke="#a16207" stroke-width="1.5"/>'
        f'</g>'
    )

    # 작은 원판 (바늘 원판)
    f.raw(f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(PTR_R * s)}" '
          f'fill="#fecaca" stroke="#b91c1c" stroke-width="2"/>')

    # 작은 원판 테두리의 홈
    f.raw(f'<g transform="rotate({n(-a_ptr)} {n(cx)} {n(cy)})"><rect x="{n(cx - 1.6 * s)}" y="{n(cy - PTR_R * s)}" '
          f'width="{n(3.2 * s)}" height="{n(2.4 * s)}" fill="#ffffff" stroke="#b91c1c" stroke-width="1.5"/></g>')

    # 가운데 원 (바늘 원판의 통)
    f.raw(f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(8.6 * s)}" '
          f'fill="#fca5a5" stroke="#b91c1c" stroke-width="2"/>')

    # 12시 방향 고정 눈금 막대 (상자에 새긴 표시)
    f.raw(f'<rect x="{n(cx - 0.8 * s)}" y="{n(cy - (DIAL_R + 7) * s)}" '
          f'width="{n(1.6 * s)}" height="{n(5 * s)}" fill="#000000"/>')

    ty = cy + DIAL_R * s + 24
    f.raw(f'<text x="{n(cx)}" y="{n(ty)}" font-size="12" '
          f'text-anchor="middle" fill="#334155" font-family="sans-serif">'
          f'{title}</text>')


# ═════════════════ 그림 ═════════════════
C_ = {"받침 상자": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "손잡이 기어": ("#93c5fd", "#1e40af"), "손잡이 원판": ("#c4b5fd", "#5b21b6"), "틀 기어": ("#fde68a", "#a16207"), "틀": ("#fde68a", "#a16207"),
      "가운데 토막": ("#fcd34d", "#a16207"), "속 빈 기어": ("#bbf7d0", "#166534"), "유성 기어": ("#f5d0fe", "#86198f"), "바늘 기어": ("#fecaca", "#b91c1c"), "바늘 원판": ("#fecaca", "#b91c1c")}
SKC = ("#c8a165", "#6b4f2a")
LAB_DY = {"A5": 4.5, "T15": 4.5, "T4": 4.5}        # 이웃한 구멍의 이름끼리 안 겹치게 위에 적는 것
VIEW = 0.0                                         # 조립 그림의 손잡이 각
BACK = ("틀 기어", "속 빈 기어", "틀", "가운데 토막", "바늘 기어", "틀 꼬치", "유성 기어", "바늘 원판", "바늘 멈춤 꼬치", "손잡이 기어", "손잡이 원판", "손잡이 멈춤 꼬치")      # 앞에서 볼 때 뒤에서 앞으로


def side_plan(m):
    """왼쪽에서 본 모습(오른쪽이 앞)"""
    return K.D.man_plan(tf(m, [[0, 0, 1, 0], [0, 1, 0, 0], [-1, 0, 0, 0]]))


def draw_assembly():
    f = K.Fig(1240, 1060)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽, 덮개는 비치게)과 왼쪽 옆에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "파란 이름 = 꼬치 구멍. 노란색 = 틀과 함께 도는 것, 빨간색 = 바늘과 함께 도는 것, 초록색 = 속 빈 기어, 분홍색 = 유성 기어, 파란색 = 손잡이 기어.", "s", "start", px=True)
    f.at(400, 712, 3.05)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    st, mv = statics(), movers(VIEW)
    f.path(K.D.man_plan(st["받침 상자"]), *C_["받침 상자"], 0.9)
    for n in BACK:
        f.path(K.D.man_plan(mv[n]), *C_.get(n, SKC), 0.9)
    for n in LUGN + ("잠금 꼬치",):
        f.path(K.D.man_plan(st[n]), *SKC, 0.9)
    f.path(K.D.man_plan(st["덮개"]), *C_["덮개"], 0.8, 0.28)
    for h in H_ANCH:
        f.skewer_end(*K.hole(h), h, dy=LAB_DY.get(h, -7.0))
    f.label(X1 + R_H, YF + V_D1 + 20, 96, 208, "손잡이", "start")
    f.label(X1 - 25, YF + V_D1 - 2, -6, 196, "손잡이 원판", "end")
    f.label(X1 - 3, YF + 24, 84, 40, "손잡이 기어", "start")
    f.label(X1 + 21, YF - 18, 60, 30, "틀 기어", "start")
    f.label(X1 - 21, YF - 18, 18, 34, "속 빈 기어(오른쪽)", "middle")
    f.label(X2 + 20, YF - 16, -14, 24, "속 빈 기어(왼쪽)", "middle")
    f.label(X2, YF - 12, -48, 36, "유성 기어", "middle")
    f.label(X2 - 22, YF + 16, -62, 200, "바늘 기어", "middle")
    f.label(XD + 1, YF + 12, -98, 186, "큰 원판(틀)", "middle")
    f.label(XD - 6, YF - 7, -78, 22, "바늘 원판", "middle")
    f.label(XR + 2, YF + 8, 106, 186, "오른쪽 원판", "middle")
    f.at(890, 712, 3.05)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 84, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    for n, m in (("덮개", st["덮개"]), ("받침 상자", st["받침 상자"]), ("손잡이 원판", mv["손잡이 원판"]), ("틀", mv["틀"]), ("바늘 원판", mv["바늘 원판"]), ("", mv["바늘 멈춤 꼬치"])):
        f.path(side_plan(m), *C_.get(n, SKC), 0.9)
    f.label(4, YF - 30, 20, 36, "받침 상자", "start")
    f.label(Z_FR - 3, YF - 24, 58, 50, "덮개", "start")
    f.label(ZC + 1.6, YF + DIAL_R - 2, 84, 150, "큰 원판의 홈", "start")
    f.label(ZC + 1.0, YF + PTR_R - 1, 84, 136, "바늘 원판의 홈", "start")
    f.label(ZC, YF + HC + 1.5, 84, 164, "안 도는 표시", "start")
    for i, (b, t) in enumerate(((0, "손잡이 0"), (90, "4분의 1 바퀴"), (180, "반 바퀴: 한 번 앞지름"), (270, "4분의 3 바퀴"), (360, "한 바퀴: 두 번 앞지름"))):
        draw_dial(f, 90 + 140 * i, 880, 2.6, float(b), 3.0 * b, t)
    f.text(20, 775, "왼쪽 옆에서 본 원판 둘(노란색 큰 원판 = 틀, 빨간색 = 바늘)", "t", "start", px=True)
    draw_count(f, 800, 800, 290, 170)
    K.notes(f, 1035, ["● 반 바퀴마다 바늘의 홈이 큰 원판의 홈을 한 번 앞질러요. 한 바퀴에 두 번이니까 틀에서 본 바늘은 두 배 빨라요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1240, 1240)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    Pm = {p["file"][4:-4]: p["make"]() for p in PARTS}

    def put(k, cx, cy, s, title, lines=(), step=2.1, turn=0.0):
        m = Pm[k].rotate((0.0, 0.0, turn))
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx - (b[0] + b[3]) / 2 * s, cy + (b[1] + b[4]) / 2 * s, s)
        g.text(cx, cy - hh * s - 12, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        z = b[2] + 1.1
        while z <= b[5] - 0.2 + 1e-9:
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.6, 0.8)
            z += step
        g.dimension(b[0], b[1] - 4, b[3], b[1] - 4, f"{2 * hw:.0f}", (0, 13))
        for i, ln in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 15 * i, ln, "s", "middle", px=True)
    ht = {k: m.bounding_box()[5] for k, m in Pm.items()}
    put("base", 265, 260, 2.0, "받침 상자(탑 한 몸)", [f"높이 {ht['base']:.1f}. 바닥판 두께 {PT:g}, 옆벽 {WT:g}. 가로축 구멍 지름 {2 * (R_NK + CS):.1f}, {2 * (R_CJ + WEB_G):.1f}, {2 * (R_FJ + CS):.1f}"], 6.0)
    put("cover", 730, 235, 2.0, "덮개", [f"높이 {ht['cover']:.1f}. 살창 틈 {SLIT:g}, 살 {BAR:g}"], 6.0)
    put("crank", 1080, 235, 2.2, "손잡이 원판", [f"높이 {ht['crank']:.1f}. 손잡이는 축에서 {R_H:g}, 지름 {2 * HAN_R:g}"], 4.2)
    put("knobgear", 130, 640, 3.0, "손잡이 기어(세로축 한 몸)", [f"높이 {ht['knobgear']:.0f}. 축 지름 {2 * R_B:g}, 속 구멍 {2 * R_BB:g}"], 2.1)
    put("framegear", 370, 640, 3.0, "틀 기어(긴 축 한 몸)", [f"높이 {ht['framegear']:.0f}. 축 지름 {2 * R_F:g}, 원판 지름 {2 * FD_R:g}"], 4.2)
    put("sleeve", 610, 640, 3.0, "속 빈 기어(두 기어 한 몸)", [f"높이 {ht['sleeve']:.0f}. 속 구멍 지름 {2 * (R_F + CS):.1f}, 목 지름 {2 * R_CJ:g}"], 4.2)
    put("planet", 850, 640, 3.0, "유성 기어", [f"높이 {ht['planet']:.0f}. 구멍 지름 {K.TURN_D:g}"], 2.1)
    put("needlegear", 1090, 640, 3.0, "바늘 기어(가는 축 한 몸)", [f"높이 {ht['needlegear']:.0f}. 축 지름 {2 * R_E:g}"], 2.1)
    put("frame", 200, 930, 3.0, "틀(큰 원판과 두 팔 한 몸)", [f"높이 {ht['frame']:.0f}. 원판 지름 {2 * DIAL_R:g}, 팔 너비 {ARM_W:g}"], 4.2)
    put("pointer", 510, 930, 3.4, "바늘 원판", [f"높이 {ht['pointer']:.0f}. 통 지름 18"], 2.1)
    put("block", 790, 930, 3.4, "가운데 토막", [f"높이 {ht['block']:.0f}. 긴 축이 들어가는 구멍 지름은 {2 * (R_F + 0.1):.1f}쯤"], 4.2)
    K.notes(g, 1130, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS), "기어는 모두 이가 " + str(Z) + "개이고 45도 원뿔이에요. 이끝의 길이만 조금씩 달라요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def step_cells(fname, title, note, cells, pw=400, ph=352, per=3):
    """단계 그림: 칸마다 보는 넓이(mm)를 따로 정함(손잡이가 뒤판 위로 나와서). 칸 = dict(cap, view, board, old, new, sk, arrows, spin, text)"""
    caps = [K._wrap(c["cap"], int((pw - 16) / 11.5)) for c in cells]
    rows = [range(r, min(len(cells), r + per)) for r in range(0, len(cells), per)]
    hs = [ph + 34 + 15 * max(len(caps[k]) for k in r) for r in rows]
    f = K.Fig(per * (pw + 12) + 12, 50 + 16 * len(note) + sum(hs) + 12 * len(hs))
    f.text(16, 28, title, "h", "start", px=True)
    for i, t in enumerate(note):
        f.text(16, 48 + 16 * i, t, "s", "start", px=True)
    y = 40 + 16 * len(note)
    for r, h in zip(rows, hs):
        for i, k in enumerate(r):
            c, x = cells[k], 12 + i * (pw + 12)
            f.raw(f'<rect x="{x}" y="{y}" width="{pw}" height="{h}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/><circle cx="{x + 18}" cy="{y + 17}" r="11" fill="#2563eb"/>'
                  f'<text x="{x + 18}" y="{y + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
            f.raw(f'<clipPath id="cl{k}"><rect x="{x + 6}" y="{y + 30}" width="{pw - 12}" height="{ph - 20}"/></clipPath><g clip-path="url(#cl{k})">')
            if c.get("view"):
                x0, y0, x1, y1 = c["view"]
                s = min((pw - 20) / (x1 - x0), (ph - 28) / (y1 - y0))
                f.at(x + pw / 2 - (x0 + x1) / 2 * s, y + 22 + ph / 2 + (y0 + y1) / 2 * s, s)
                if c.get("board", True):
                    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
                    for a in range(len(K.COLS)):
                        for b in range(K.ROWS):
                            f.path(circ(K.FIT_D / 2, (K.X0 + K.PITCH * a, K.Y0 + K.PITCH * b), 24), "#fff8ec", "#b08d5c", 0.4)
                for g in c.get("old", []):
                    f.path(g, "#e2e8f0", "#64748b", 0.9, 0.85)
                for g in c.get("new", []):
                    f.printed(g, 0.92)
                for g in c.get("rod", []):
                    f.path(g, *SKC, 1.0)
                for q in c.get("sk", []):
                    f.skewer_end(*K.hole(q), q, dy=LAB_DY.get(q, -7.0))
                for q in c.get("arrows", []):
                    f.line(*q, "arr", False, True)
                for q in c.get("spin", []):
                    f.arc_arrow(*q)
                for a, b, t in c.get("text", []):
                    f.text(a, b, t, "s")
            for j, b in enumerate(c.get("dials", [])):
                draw_dial(f, x + pw * (0.27 + 0.46 * (j % 2)), y + 105 + 160 * (j // 2), 2.1, b[0], 3.0 * b[0], b[1])
            if c.get("cuts"):
                for j, (a, b) in enumerate(sorted(_len.items())):
                    f.raw(f'<rect x="{x + 30}" y="{y + 72 + 48 * j}" width="{a * 4}" height="{K.SKEWER_D * 3:.1f}" rx="3" fill="#d9b47a" stroke="#6b4f2a"/>')
                    f.text(x + 40 + a * 4, y + 85 + 48 * j, f"{a} mm {b}개", "t", "start", px=True)
            f.raw("</g>")
            for j, t in enumerate(caps[k]):
                f.raw(f'<text x="{x + 10}" y="{y + ph + 26 + 15 * j}" font-size="12.5" fill="#16202e">{t}</text>')
        y += h + 12
    return f.save(fname, title)


def draw_steps():
    T, st, mv = GUIDE["steps"], statics(), movers(START)
    P = lambda *ns: [K.D.man_plan(st[n] if n in st else mv[n]) for n in ns]   # noqa: E731
    up = lambda n: K.D.man_plan(mv[n].translate((0.0, LIFT, 0.0)))   # noqa: E731
    full, kn = (-116.0, 38.0, 116.0, 206.0), ("손잡이 기어", "손잡이 원판", "손잡이 멈춤 꼬치")
    rot_ = ("틀 기어", "속 빈 기어", "틀", "가운데 토막", "바늘 기어", "유성 기어", "바늘 원판")
    rods = ("틀 꼬치", "바늘 멈춤 꼬치")
    hand = (-108.0, 40.0, 142.0, 176.0)
    sh = lambda n, dx: affinity.translate(K.D.man_plan(mv[n]), dx, 0)   # noqa: E731
    sec = lambda n: K.D.man_plan(mv[n].trim_by_plane((0.0, 0.0, -1.0), -ZC))   # noqa: E731  앞쪽 반을 잘라 낸 모습
    cells = [
        dict(cap=T[0], cuts=True),
        dict(cap=T[1], view=full, new=P("받침 상자"), sk=list(H_ANCH)),
        dict(cap=T[2], view=full, old=P("받침 상자"), new=P(*kn[:2]), rod=P(kn[2]), arrows=[(X1 - 30, YF - 14, X1 - 30, YF + 24), (X1 - 56, YF + V_D1 + 26, X1 - 56, YF + V_D1 + 4)]),
        dict(cap=T[3], view=(-124.0, 66.0, 12.0, 150.0), board=False, old=[sec("틀")], new=P("바늘 기어") + [K.D.man_plan(mv["바늘 원판"].translate((-6.0, 0, 0)))], rod=[K.D.man_plan(mv["바늘 멈춤 꼬치"].translate((-6.0, 24.0, 0)))],
             arrows=[(X2 + 24, YF, X2 - 4, YF), (XD - 11, YF + 17, XD - 11, YF + 8)], text=[(X2 + 14, YF + 30, "틀의 앞쪽 반은 잘라 냄")]),
        dict(cap=T[4], view=(-48.0, 58.0, 128.0, 158.0), board=False, new=[sh("틀 기어", 24.0), sh("속 빈 기어", -16.0)], arrows=[(X1 - 44, YF + 32, X1 - 12, YF + 32)]),
        dict(cap=T[5], view=hand, board=False, old=P("틀", "바늘 기어", "바늘 원판") + [sh("틀 기어", 30.0), sh("속 빈 기어", 18.0)], new=P("가운데 토막", "유성 기어"), rod=P("틀 꼬치"), arrows=[(X1 + 40, YF + 32, X1 + 8, YF + 32)], text=[(X2, YF + 34, "유성 기어와 토막")]),
        dict(cap=T[6], view=full, old=P("받침 상자") + [up(n) for n in kn], new=P(*rot_), rod=P(*rods, "잠금 꼬치"), arrows=[(X1 - 58, YF + V_D1 - 4, X1 - 58, YF + V_D1 + 14), (X1 - 48, YF + V_LK, X1 - 18, YF + V_LK)]),
        dict(cap=T[7], view=full, old=P("받침 상자", *rot_, *kn), new=P("덮개"), rod=P(*LUGN, "잠금 꼬치"), arrows=[(x + 31, YF + q * V_LG, x + 15, YF + q * V_LG) for x, q in LUGS]),
        dict(cap=T[8], dials=[(0.0, "손잡이 0"), (90.0, "4분의 1 바퀴"), (180.0, "반 바퀴: 한 번"), (360.0, "한 바퀴: 두 번")]),
    ]
    return step_cells(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서",
                      ["주황 빗금 = 이번에 끼우는 것, 회색 = 이미 끼운 부품, 갈색 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 앞에서 본 모습이에요.", "넷째부터 여섯째 칸까지는 손에 들고 끼우는 모습이에요. 마지막 칸은 왼쪽 옆에서 본 원판 둘이에요."], cells)


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(START), statics()
    pr = lambda f_, m: dict(kind="print", file=f"226-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda ln, at, m: dict(kind="skewer", len=ln, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침 상자"])] + [sk(SK_PEG, h, st[n]) for h, n in PEGS.items()]),
        dict(text=T[2], add=[pr("knobgear", mv["손잡이 기어"]), pr("crank", mv["손잡이 원판"]), sk(COT_B, "손잡이 통", mv["손잡이 멈춤 꼬치"])]),
        dict(text=T[3], add=[pr("frame", mv["틀"]), pr("needlegear", mv["바늘 기어"]), pr("pointer", mv["바늘 원판"]), sk(COT_E, "바늘 통", mv["바늘 멈춤 꼬치"])]),
        dict(text=T[4], add=[pr("framegear", mv["틀 기어"]), pr("sleeve", mv["속 빈 기어"])]),
        dict(text=T[5], add=[pr("block", mv["가운데 토막"]), pr("planet", mv["유성 기어"]), sk(SK_AX, "틀", mv["틀 꼬치"])]),
        dict(text=T[6], add=[sk(SK_LK, "탑", st["잠금 꼬치"])]),
        dict(text=T[7], add=[pr("cover", st["덮개"])] + [sk(SK_CV, "고리", st[n]) for n in LUGN]),
        dict(text=T[8], add=[]),
    ])
