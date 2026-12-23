# 200 한 바퀴로 두 속도 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m200.ts, 키트 src/mm507/kit/k200.ts(K200·state200), 설계표 docs/mm507-sheets/200.md.
# 원문: A mode of obtaining two different speeds on the same shaft from one driving-wheel.
# 비스듬한 구동 베벨 하나가 위 큰 베벨과 아래 작은 베벨에 늘 함께 물려, 큰 베벨의 속 빈 축(슬리브)은 느리게, 그 속을 지나는 안쪽 축은 빠르게, 서로 반대로 돌린다(클러치 없음).
#
# 원본 그대로: 잇수 24·14·14, 세 원뿔이 꼭짓점 하나를 함께 씀(피치 원뿔 반각 76.4·34.5·34.5도, 구동 축이 수평 아래로 20.9도), 꼭짓점 자리(-25, 87.5), 이 폭 대 모듈, 속도 비 14:24 와 14:14.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 기어를 1.5배로, 세로축을 뒤판에서 39.2 로 앞으로, 큰 베벨 뒤를 45도 원뿔로, 이 안쪽을 원뿔로 채움(슬리브와 한 몸으로 서포트 없이), 받침을 받침틀 하나로(손가락 막이와 한 몸), 꼭대기 바늘은 꼬치.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z -6~0). 조립 입체는 모두 이 좌표.
# 「세로 좌표」: 원점 = 꼭짓점, 로컬 z = 위, 로컬 x = 조립 x, 로컬 y = 뒤판 쪽. 조립 = (XP + x, YP + z, ZC - y).
# 「구동 좌표」: 원점 = 꼭짓점, 로컬 z(w) = 구동 축을 따라 꼭짓점에서 멀어지는 쪽(오른쪽 아래), 로컬 x(u) = 그 직각 위쪽, 로컬 y(v) = 앞.
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402

NO = 200
NAME = "한 바퀴로 두 속도"
MODEL = "m200"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k200.ts K200) ═════════════════
M_M, NU, NL, NP, M_XC, M_YP, M_ZC, M_FACE = 0.032, 24, 14, 14, -0.5, 1.75, 0.27, 0.15
SC = 75.0                                         # mm / 단위 (50 의 1.5배)


def _kk():
    """피치 원뿔 반각의 합 = 180도가 되는 (원뿔 거리 x 2 ÷ 모듈)"""
    lo, hi = NU + 1e-9, 500.0
    for _ in range(80):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if math.asin(NU / m) + math.asin(NL / m) + 2 * math.asin(NP / m) > math.pi else (lo, m)
    return lo


_K2 = _kk()
GU, GL, GP = math.asin(NU / _K2), math.asin(NL / _K2), math.asin(NP / _K2)     # 위 큰 베벨, 아래 작은 베벨, 구동 베벨의 피치 원뿔 반각
DEL = (GU - GL) / 2                               # 구동 축이 수평 아래로 기운 각
MOD, FACE = M_M * SC, M_FACE * SC                 # 모듈 2.4, 이 폭 11.25
L0 = _K2 * MOD / 2                                # 원뿔 거리
ST = (L0 - FACE) / L0                             # 좁은 끝 비율
RATIO_U, RATIO_L = NP / NU, NP / NL

# ═════════════════ 자리 ═════════════════
XP, YP = M_XC * K.UNIT, M_YP * K.UNIT             # 꼭짓점(모델 자리 그대로 -25, 87.5)
ZC = 39.2                                         # 세로축이 뒤판 앞면에서 떨어진 거리(손가락 자리 13.2 + 손가락 반지름 8 + 손잡이 18)
HR = 18.0
SK_BACK = K.BOARD_T + 2.0
RT, RF, RS = K.TURN_D / 2, K.FIT_D / 2, K.SKEWER_D / 2

# ═════════════════ 이 ═════════════════
AD_P, AD_G, CLR_T = 1.20, 0.70, 0.30              # 이끝 높이(구동·따르는 기어)와 이뿌리 틈(모듈의 배)
BL_P, BL_G = 0.20, 0.50                           # 이를 얇게 깎은 양
TEETH = {"P": (NP, GP, AD_P * MOD, (AD_G + CLR_T) * MOD, BL_P), "L": (NL, GL, AD_G * MOD, (AD_P + CLR_T) * MOD, BL_G), "U": (NU, GU, AD_G * MOD, (AD_P + CLR_T) * MOD, BL_G)}
OFF_U, OFF_L, OFF_P = 0.30, 0.30, 0.45            # 이론 자리에서 물러난 양: 큰 베벨 위로, 작은 베벨 아래로, 구동 베벨 바깥으로(구멍 틈만큼 놀아도 이가 끼지 않게)


def cone_dims(k):
    """이뿌리의 넓은 끝 (반지름, 꼭짓점에서 축 거리), 이끝의 넓은 끝 (반지름, 축 거리)"""
    z, dl, ad, de, _ = TEETH[k]
    rp = z * MOD / 2
    rv, wq = rp / math.cos(dl), rp / math.tan(dl) + rp * math.tan(dl)
    f = lambda r: (r * math.cos(dl), wq - r * math.sin(dl))   # noqa: E731
    return f(rv - de), f(rv + ad)


(RRU, WRU), (RTU, WTU) = cone_dims("U")
(RRL, WRL), (RTL, WTL) = cone_dims("L")
(RRP, WRP), (RTP, WTP) = cone_dims("P")

# ═════════════════ 세로 쌓기(세로 좌표 z) ═════════════════
R_S, HB = 5.4, 4.3                                # 안쪽 축 반지름, 축을 눕히는 평평한 면까지의 거리
KGAP = 0.12                                       # 함께 도는 끼움의 틈
CS = 0.2                                          # 굴대와 구멍 틈(한쪽)
R_BO = R_S + CS                                   # 슬리브 안 반지름
R_SL = R_BO + 2.4                                # 슬리브 바깥 반지름
HUB_L = 11.3                                      # 작은 베벨 통 반지름·길이
L_HUB = 11.5
Z_LB = -(WRL + OFF_L + L_HUB)                     # 작은 베벨 통 아랫면
Z_LT = -(WTL * ST + OFF_L)                        # 작은 베벨 윗면(좁은 끝 이끝 높이까지 채운 면)
SH_FL, SH_D, SH_G = 6.0, 9.0, 0.3                 # 선반 구멍 바닥 두께, 구멍 깊이, 작은 베벨과 선반 사이(무게와 축 쪽 힘은 안쪽 축의 가는 끝이 구멍 바닥에서 받음)
Z_SF = Z_LB - SH_G                                # 선반 윗면
Z_S0 = Z_SF - SH_D                                # 안쪽 축 아래 끝 = 구멍 바닥
Z_SB = Z_S0 - SH_FL                               # 선반 아랫면
BO_C1, BO_C2 = 1.45, 2.5                           # 구동 축의 속 구멍 반지름: 육각 쪽(멈춤 꼬치 홈 옆), 둥근 축 쪽
CH_LT = 1.0                                       # 속 빈 축 아래 끝 바깥 모서리를 깎는 폭
R_TH_LT = R_SL - CH_LT                            # 큰 베벨이 작은 베벨 위를 문지르는 바깥 반지름
R_TH_L = 3.2                                      # 안쪽 축 끝의 반지름(위로 45도로 굵어짐)
RIM = 3.0
Z_RIM = WRU + OFF_U + RIM                         # 큰 베벨 뒤 원기둥 끝, 여기서 45도 원뿔
COR_G = 1.5                                       # 속 채운 원뿔과 구동 베벨 좁은 끝 사이
R_TH_U = R_SL + 1.0                               # 큰 베벨이 위 받침 아랫면을 문지르는 어깨의 바깥 반지름(여기서 45도 원뿔이 시작)
GAP_R = 0.3                                       # 큰 베벨 어깨와 위 받침 사이
Z_SHO = Z_RIM + (RRU - 0.17) - R_TH_U             # 어깨 높이
Z_R0 = Z_SHO + GAP_R                              # 위 받침 아랫면
RING_H = 19.5
Z_R1 = Z_R0 + RING_H
Z_ST = Z_R1 - 0.2                                 # 슬리브 위 끝(받침 윗면과 거의 나란해 손에 안 걸림)
Z_H0 = Z_R1 + 0.8                                 # 안쪽 축 머리 아랫면
R_HD = 10.0                                        # 머리 반지름
HEAD_L = 2 * (RF + 2.6)
Z_H1 = Z_H0 + HEAD_L
Z_PT = (Z_H0 + Z_H1) / 2                          # 바늘 꼬치 높이
PTR = 30
XPIN = 15                                         # 통 속에 쏙 들어가 손가락에 안 걸리는 길이
PIN_X = 5.6                                       # 가로 핀·멈춤 꼬치가 축의 가운데가 아니라 옆을 스쳐 지나가는 자리(축에는 옆 홈만 파여 살이 두껍게 남음)
Z_XP = Z_LB + 5.0                                 # 작은 베벨과 안쪽 축을 묶는 가로 핀 높이
BO_S, BO_SY, Z_BO = 2.4, 0.1, Z_XP + RF + 3.0      # 안쪽 축의 속 구멍(바깥 벽 4겹과 구멍 둘레 벽 4겹이 만나 채움 없이 꽉 참): 반지름, 위로 비킨 거리, 아래 끝(가로 핀 홈 위)

# ═════════════════ 구동 쪽 쌓기(구동 좌표 w) ═════════════════
DS_R = 5.7
HEX, HEXG = 10.0, 0.12
PIN_C = 6.2                                       # 멈춤 꼬치가 구동 축 옆을 스치는 자리
P_HUB = 11.7                                      # 구동 베벨 통 반지름
R_TH_P, TH_T = 7.4, 0.6                           # 끼움 고리에서 받침을 문지르는 도드라진 테의 바깥 반지름(기울어 바깥 모서리만 닿는다고 봄)과 높이
W_B = WRP + OFF_P + 9.8                           # 통 끝(끼움 고리에 닿는 면)
W_PT = WTP * ST + OFF_P                           # 좁은 끝 채운 면
W_X0 = W_PT + 3.2                                 # 육각 구멍 바닥
W_CT = W_B - 4.9                                  # 멈춤 꼬치
COT = 15
PGAP = 0.15
CO_T, CO_R = 5.5, 9.6                              # 끼움 고리(구동 베벨 통과 받침 판 사이) 두께·반지름: 이만큼 비워 두어야 구동 베벨을 바깥으로 비켜 앞에서 넣고 안쪽으로 밀어 물릴 수 있음
W_P0 = W_B + CO_T + PGAP
BO_T, BO_SP = 6.0, 36.0
W_P1 = W_P0 + BO_SP + BO_T
SHO_R, SHO_T = DS_R + 1.6, 0.5
W_CR = W_P1 + PGAP + SHO_T
CR_T, H_DEPTH, HANDLE_SK = 13.1, 10.0, 25
W_END = W_CR + CR_T
W_TIP = W_END - H_DEPTH + HANDLE_SK
CR_R = 9.2
BO_H = DS_R + CS + 3.8

# ═════════════════ 받침틀 ═════════════════
PL_T, PB_R, PB_T, PEG = 7.0, 6.0, 10.0, 15
PEG_HOLES = ("D13", "K13", "D2", "K2", "N2", "O7", "H13")
PEG_XY = [K.hole(h) for h in PEG_HOLES]
PEG_DEPTH = PEG - SK_BACK + 1.0
ARM_HX = R_SL + CS + 3.4                          # 위 받침 팔 반폭

# 울타리: 큰 베벨의 뒤쪽 둘레를 감싸는 붙박이 벽. 이 끝에서 FEN_G 만 띄워 큰 베벨과 뒤판 사이에 손가락이 들어갈 틈을 없앰
FEN_G, FEN_TOP = 1.5, 19.0
GRD_G, GRD_Z = 1.3, 57.0                            # 손가락 막이: 움직이는 것과의 틈, 뒤판에서 앞으로 나온 높이
Z_FB, Z_FT = WTU + OFF_U - 1.2, Z_RIM + 2.0        # 울타리 아래·위(세로 좌표)

FINGER_D, FINGER_LEN, FING_NEED = 16.0, 15.0, 13.2
PLA, BAMBOO, G = 1.24, 0.7, 9.81
HAND, HOLD = 10.0, 50.0
MUS = (0.0, 0.2, 0.3, 0.5)
LIM_X, LIM_P, LIM_SK, PEG_LIM, PINCH_LIM = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1, 15.0 / 1.1, 140.0 / 4.0 / 1.1
LOCK_NEED = 0.847
TOL_V = 0.01


# ═════════════════ 도우미 ═════════════════
def circ(r, x=0.0, y=0.0, n=96):
    return Point(x, y).buffer(r, max(8, n // 4))


def cyl(r, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def cone(r0, r1, z0, z1, n=128):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((0, 0, z0))


def bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def tf(m, rows):
    return m.transform(np.array(rows, dtype=float))


def yprism(poly_xz, y0, y1):
    """(x, z) 평면 모양을 y 방향으로 세움"""
    return tf(K.prism(poly_xz, y0, y1), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


def teardrop(cx, cy, r, up=(0.0, 1.0), top=None):
    """구멍 단면(원 + 뽑는 위쪽이 45도로 뾰족). top = 뾰족한 끝을 구멍 위로 top 만큼에서 평평하게 자름"""
    ux, uy = up
    k, px, py = r * math.sqrt(0.5), -uy, ux
    tip = (cx + ux * r * math.sqrt(2), cy + uy * r * math.sqrt(2))
    g = unary_union([circ(r, cx, cy), Polygon([(cx + ux * k + px * k, cy + uy * k + py * k), tip, (cx + ux * k - px * k, cy + uy * k - py * k)])])
    if top is None:
        return g
    h, w = r + top, 3 * r
    return g.intersection(Polygon([(cx + ux * a + px * b, cy + uy * a + py * b) for a, b in ((h, w), (h, -w), (-w, -w), (-w, w))]))


def ovl(a, b):
    p, q = a.bounding_box(), b.bounding_box()
    if any(p[k] >= q[k + 3] or q[k] >= p[k + 3] for k in range(3)):
        return 0.0
    return float((a ^ b).volume())


def gap(a, b, lim=40.0):
    p, q = a.bounding_box(), b.bounding_box()
    if any(p[k] - lim >= q[k + 3] or q[k] - lim >= p[k + 3] for k in range(3)):
        return lim
    return float(a.min_gap(b, lim))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def flip(m):
    return tf(m, [[1, 0, 0, 0], [0, -1, 0, 0], [0, 0, -1, 0]])


def to_v(m, ang=0.0):
    """세로 좌표 → 조립(세로축 둘레로 ang 도, + = 위에서 보아 시계 반대)"""
    if ang:
        m = m.rotate((0, 0, ang))
    return tf(m, [[1, 0, 0, XP], [0, 0, 1, YP], [0, -1, 0, ZC]])


_c, _s = math.cos(DEL), math.sin(DEL)


def to_d(m, ang=0.0):
    """구동 좌표 → 조립(구동 축 둘레로 ang 도)"""
    if ang:
        m = m.rotate((0, 0, ang))
    return tf(m, [[_s, 0, _c, XP], [_c, 0, -_s, YP], [0, 1, 0, ZC]])


# ═════════════════ 베벨 이(앞 번호 025·170 의 만드는 법: 뒷원뿔에 편 평기어를 꼭짓점으로 줄임) ═════════════════
@lru_cache(None)
def bevel_teeth(k):
    """꼭짓점 원점, 축 +z 인 베벨 기어 이(가운데까지 꽉 참)"""
    z, dl, ad, de, bl = TEETH[k]
    al = 20.0 * DEG
    rp = z * MOD / 2
    rv, wq = rp / math.cos(dl), rp / math.tan(dl) + rp * math.tan(dl)
    rb, ra, rf = rv * math.cos(al), rv + ad, rv - de
    step = 2 * math.pi * math.cos(dl) / z
    inv = lambda a: math.tan(a) - a   # noqa: E731
    psi = lambda r: (math.pi * MOD / 2 - bl) / (2 * rv) + inv(al) - inv(math.acos(min(1.0, rb / max(r, rb))))   # noqa: E731
    r0 = max(rf, rb)
    radii, out = np.linspace(r0, ra, 12), []
    for i in range(z):
        c = step * i
        if rf < rb:
            out.append((rf, c - psi(rb)))
        out += [(r, c - psi(r)) for r in radii]
        out += [(ra, c + t) for t in np.linspace(-psi(ra), psi(ra), 6)[1:-1]]
        out += [(r, c + psi(r)) for r in radii[::-1]]
        if rf < rb:
            out.append((rf, c + psi(rb)))
        out += [(rf, a) for a in np.linspace(c + psi(r0), c + step - psi(r0), 7)[1:-1]]
    at = lambda r, p: (r * math.cos(dl) * math.cos(p / math.cos(dl)), r * math.cos(dl) * math.sin(p / math.cos(dl)), wq - r * math.sin(dl))   # noqa: E731
    H = np.array([at(r, p) for r, p in out])
    n, rq = len(H), rf * 0.995
    R, cw = np.array([at(rq, p) for _, p in out]), wq - rq * math.sin(dl)
    V = np.vstack([H, H * ST, R, R * ST, [[0, 0, cw]], [[0, 0, cw * ST]]])
    F = []
    for i in range(n):
        j = (i + 1) % n
        h0, h1, t0, t1, a0, a1, b0, b1 = i, j, n + i, n + j, 2 * n + i, 2 * n + j, 3 * n + i, 3 * n + j
        F += [(h0, t1, h1), (h0, t0, t1), (a0, h0, h1), (a0, h1, a1), (4 * n, a0, a1), (b0, t1, t0), (b0, b1, t1), (4 * n + 1, b1, b0)]
    F = np.array(F, dtype=np.uint32)
    m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=F))
    if m.is_empty() or m.volume() <= 0:
        m = mf.Manifold(mf.Mesh(vert_properties=V.astype(np.float32), tri_verts=F[:, ::-1].copy()))
    assert m.status() == mf.Error.NoError and m.volume() > 0
    return m


# ═════════════════ 부품 ═════════════════
MARK_W, MARK_D, R_MK = 3.2, 1.0, 17.0             # 표시 홈 너비·깊이, 안쪽 끝의 반지름(이보다 안쪽은 매끈해 손끝이 걸리지 않음)


@lru_cache(None)
def big_local():
    """위 큰 베벨 + 속 빈 슬리브(세로 좌표): 이가 아래로, 슬리브가 위로. 뒤는 45도 원뿔"""
    r1 = RRU - 0.17
    m = bevel_teeth("U").translate((0, 0, OFF_U)) + cyl(r1, WRU + OFF_U - 1.0, Z_RIM, n=127) + cone(r1, R_TH_U, Z_RIM, Z_SHO)
    m += cyl(R_SL, Z_LT + 0.02, Z_ST)
    f = lambda z: (W_PT - COR_G + _s * z) / _c                                 # 구동 베벨의 좁은 끝 면에서 COR_G 만 띄운 원뿔: 세 베벨이 모이는 안쪽에 손가락이 못 들어가게 메움
    z0, z1 = (R_SL * _c - W_PT + COR_G) / _s, WRU * ST + OFF_U + 0.3
    m += mf.Manifold.cylinder(z1 - max(z0, Z_LT + 1.0), f(max(z0, Z_LT + 1.0)), f(z1), 128).translate((0, 0, max(z0, Z_LT + 1.0)))
    m -= cyl(R_SL + 5, Z_LT - 1.0, Z_LT + 0.02 + CH_LT) - cone(R_TH_LT - 1.02, R_SL, Z_LT - 1.0, Z_LT + 0.02 + CH_LT)      # 아래 끝 바깥 모서리를 45도로 깎아 문지르는 반지름을 줄임
    m -= cyl(R_BO, Z_LT - 1.0, Z_ST + 1.0)
    n = MARK_D * math.sqrt(2)                                              # 원뿔 겉면에서 깊이 MARK_D 인 반지름 방향 홈(표시)
    q = Polygon([(r1 + 9, Z_RIM - 9 - n), (r1 + 9, Z_RIM + 20), (R_MK, Z_RIM + r1 - R_MK + 24), (R_MK, Z_RIM + r1 - R_MK - n)])
    m -= yprism(q, -MARK_W / 2, MARK_W / 2) ^ bx(0, 99, -9, 9, Z_RIM - 1.5, 99)
    return m


def big_print():
    """슬리브 끝을 바닥에 놓고 이가 위로"""
    return _place(flip(big_local()))


@lru_cache(None)
def small_local():
    """아래 작은 베벨 + 통(세로 좌표): 이가 위로"""
    m = flip(bevel_teeth("L")).translate((0, 0, -OFF_L))
    m += cyl(RRL * ST - 0.3, -WRL * ST - OFF_L - 1.0, Z_LT) + cyl(HUB_L, Z_LB, -WRL - OFF_L + 0.1)
    m -= cyl(R_S + KGAP, Z_LB - 1, 5.0) ^ bx(-20, 20, -HB - KGAP, 20, Z_LB - 2, 6.0)
    m -= yprism(teardrop(PIN_X, Z_XP, RF, up=(0.0, -1.0), top=0.1), -20.0, 20.0)
    return m


def small_print():
    """이의 좁은 끝을 바닥에 놓고 거꾸로"""
    return _place(flip(small_local()))


@lru_cache(None)
def shaft_local():
    """안쪽 축 + 머리(세로 좌표). y = -HB 면을 바닥에"""
    m = cyl(R_S, Z_S0 + R_S - R_TH_L, Z_H0 + 0.1) + cone(R_TH_L, R_S, Z_S0, Z_S0 + R_S - R_TH_L + 1e-3) + cyl(R_HD, Z_H0, Z_H1)
    m = m ^ bx(-40, 40, -HB, 40, Z_S0 - 1, Z_H1 + 1)
    m -= K.prism(teardrop(0.0, BO_SY, BO_S, up=(0.0, 1.0), top=0.8), Z_BO, Z_H1 + 1.0)       # 눕혀 뽑으므로 위가 뾰족한 속 구멍
    return m - yprism(circ(RF, PIN_X, Z_XP), -20, 20) - yprism(circ(RF, 0.0, Z_PT), -20, 20)


def shaft_print():
    return _place(tf(shaft_local(), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]]).rotate((0, 0, 45)))


@lru_cache(None)
def pinion_local():
    """구동 베벨 + 통(구동 좌표), 육각 막힌 구멍"""
    m = bevel_teeth("P").translate((0, 0, OFF_P)) + cyl(RRP * ST - 0.3, W_PT, WRP * ST + OFF_P + 1.0) + cyl(P_HUB, WRP + OFF_P - 0.1, W_B)
    m -= K.prism(K.hex_shape(across=HEX + 2 * HEXG), W_X0, W_B + 1)
    return m - yprism(teardrop(PIN_C, W_CT, RF, up=(0.0, 1.0), top=0.1), -20, 20)


def collar_local():
    """끼움 고리(구동 좌표): 받침 판 쪽에 도드라진 테"""
    return cyl(CO_R, W_B, W_B + CO_T - TH_T) + cyl(R_TH_P, W_B + CO_T - TH_T - 0.1, W_B + CO_T) - cyl(DS_R + CS, W_B - 1, W_B + CO_T + 1)


def collar_print():
    return _place(collar_local())


def pinion_print():
    return _place(pinion_local())


@lru_cache(None)
def crank_plan():
    return unary_union([circ(CR_R), circ(RF + 2.8, HR), Polygon([(0, CR_R), (HR, RF + 2.8), (HR, -RF - 2.8), (0, -CR_R)])])


@lru_cache(None)
def crank_local():
    """크랭크 + 구동 축(한 몸), 끝은 육각(구동 좌표)"""
    m = K.prism(K.hex_shape(across=HEX).intersection(circ(DS_R)), W_X0 + 0.4, W_B + 0.1) + cyl(DS_R, W_B, W_CR + 0.1) + cyl(SHO_R, W_CR - SHO_T, W_CR + 0.1) + K.prism(crank_plan(), W_CR, W_END)
    m -= cyl(RF, W_END - H_DEPTH, W_END + 1.0, HR, 0.0)
    m -= cyl(BO_C1, W_X0, W_B - 1.0) + cone(BO_C1, BO_C2, W_B - 1.01, W_B) + cyl(BO_C2, W_B - 0.01, W_CR + 3.0)      # 육각 끝에서 열린 속 구멍
    return m - yprism(teardrop(PIN_C, W_CT, RF, up=(0.0, -1.0), top=0.1), -20, 20)


def crank_print():
    return _place(flip(crank_local()))


def ypin(half, z, x=0.0):
    """로컬 y 방향 꼬치"""
    return tf(cyl(RS, -half, half, n=32), [[1, 0, 0, x], [0, 0, 1, 0], [0, -1, 0, z]])


def handle_local():
    return cyl(RS, W_END - H_DEPTH, W_TIP, HR, 0.0, 32)


# ═════════════════ 받침틀(조립 좌표, 한 몸) ═════════════════
def dpt(u, w):
    """구동 좌표 (u, w) → 조립 (x, y)"""
    return XP + _s * u + _c * w, YP + _c * u - _s * w


@lru_cache(None)
def fence_plan():
    """위에서 본 울타리(가로 x, 세로 = 뒤판에서 앞으로): 큰 베벨을 감싸는 둥근 면, 두 끝은 45도로 벌어져 손가락이 밀려 나감"""
    e = math.sqrt((RTU + FEN_G) ** 2 - (ZC - FEN_TOP) ** 2)
    hw = e + FEN_TOP - PL_T
    g = Polygon([(XP - hw, 0.0), (XP + hw, 0.0), (XP + hw, PL_T), (XP + e, FEN_TOP), (XP - e, FEN_TOP), (XP - hw, PL_T)])
    return g.difference(circ(RTU + FEN_G, XP, ZC, 192))


@lru_cache(None)
def drive_shadow():
    """구동 베벨과 끼움 고리가 앞에서 들어와 안쪽으로 밀려 갈 때, 그리고 멈춤 꼬치가 돌 때 지나가는 자리(앞에서 본 모양)"""
    g = unary_union([K.D.man_project(to_d(pinion_local(), a)) for a in (0.0, 180.0 / NP)]).convex_hull.intersection(Polygon([dpt(u, w) for u, w in ((-40, 0), (40, 0), (40, WRP + OFF_P + 1.0), (-40, WRP + OFF_P + 1.0))]))
    hub = Polygon([dpt(u, w) for u, w in ((-P_HUB, 20), (P_HUB, 20), (P_HUB, W_P0), (-P_HUB, W_P0))])
    q = math.hypot(COT / 2, PIN_C + RS) + 0.3
    pin = Polygon([dpt(u, w) for u, w in ((-q, W_CT - 3), (q, W_CT - 3), (q, W_CT + 3), (-q, W_CT + 3))])
    return unary_union([affinity.translate(unary_union([g, hub]), e * _c, -e * _s) for e in np.arange(0.0, CO_T + 0.01, 0.5)] + [pin])


@lru_cache(None)
def guards():
    """손가락 막이 둘(앞에서 본 모양): 구동 베벨이 두 베벨과 물리는 곳의 바깥쪽을 메움. 위 = 큰 베벨 테 오른쪽, 아래 = 작은 베벨 통 오른쪽"""
    keep = drive_shadow().buffer(GRD_G)
    up = box(XP + RTU + FEN_G, YP - 6.0, XP + RTU + FEN_G + 17.0, YP + Z_FT - 0.4)
    lo = unary_union([box(XP + 13.1, YP + Z_SB, XP + 31.0, YP + 0.0), box(XP + ARM_HX - 1.0, YP + Z_SB, XP + 15.0, YP + Z_SF)])      # 선반과 한 몸
    out = []
    for g, at in ((up, (XP + RTU + 12, YP + Z_FT - 2)), (lo, (XP + 17, YP + Z_SB + 2))):
        q = g.difference(keep).buffer(-1.1).buffer(1.1)                         # 2.2 mm 보다 얇은 끝은 없앰
        out.append(next(p for p in getattr(q, "geoms", [q]) if p.contains(Point(at))).simplify(0.02))
    return out


@lru_cache(None)
def back_plan():
    """뒤판에 대는 판(앞에서 본 x, y)"""
    pts = [circ(PB_R + 2.0, x, y) for x, y in PEG_XY]
    br = unary_union([Polygon([dpt(u, w) for u, w in ((-BO_H - 2, W_P0 - 2), (BO_H + 2, W_P0 - 2), (BO_H + 2, W_P1), (-BO_H - 2, W_P1))])])
    lo = box(XP - ARM_HX - 2, YP + Z_SB - 2, XP + ARM_HX + 2, YP + Z_SF)
    up = box(XP - ARM_HX - 2, YP + Z_R0 - 2, XP + ARM_HX + 2, YP + Z_R1)
    bar = lambda a, b, w=8.0: LineString([a, b]).buffer(w)   # noqa: E731
    bot = PEG_XY[2][1]
    fen = box(PEG_XY[0][0], YP + Z_FB, PEG_XY[1][0], YP + Z_FT)
    g = unary_union(pts + [br, lo, up, fen, *(q.buffer(2.0) for q in guards()), bar(PEG_XY[0], PEG_XY[1]), bar(PEG_XY[2], (PEG_XY[3][0], bot)), bar(PEG_XY[0], PEG_XY[2]), bar((XP, bot), PEG_XY[3]), bar(PEG_XY[1], PEG_XY[3]), bar(PEG_XY[3], PEG_XY[4]),
                           bar(PEG_XY[4], PEG_XY[5]), bar((PEG_XY[1][0], YP), PEG_XY[5])])
    g = g.buffer(3.0, 16).buffer(-3.0, 16)
    keep = Polygon([dpt(u, w) for u, w in ((-200, -200), (200, -200), (200, W_P1), (-200, W_P1))])      # 크랭크와 손가락이 도는 자리에는 판을 두지 않음
    return g.intersection(keep).simplify(0.01)


@lru_cache(None)
def frame_solid():
    m = K.prism(back_plan(), 0.0, PL_T)
    for x, y in PEG_XY:
        m += cyl(PB_R, 0.0, PB_T, x, y)
    zf = ZC + R_SL + CS + 3.4
    m += bx(XP - ARM_HX, XP + ARM_HX, YP + Z_R0, YP + Z_R1, 0.0, zf)
    m += bx(XP - ARM_HX, XP + ARM_HX, YP + Z_SB, YP + Z_SF, 0.0, zf)
    m += tf(K.prism(fence_plan(), YP + Z_FB, YP + Z_FT), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])
    for q in guards():
        m += K.prism(q, 0.0, GRD_Z)
    # 위 받침 치마: 받침 아랫면과 큰 베벨 원뿔 사이를 메움(원뿔에서 FEN_G 만 띄움)
    k = FEN_G * math.sqrt(2)
    skirt = bx(-ARM_HX, ARM_HX, -(zf - ZC), ZC, Z_SHO - 16.0, Z_R0 + 0.1) - cone(R_TH_U + 16.0 + k, R_TH_U + k, Z_SHO - 16.0, Z_SHO) - cyl(R_TH_U + k, Z_SHO - 0.1, Z_R0 + 1.0)
    skirt -= cyl(60.0, Z_SHO - 17, Z_R0 + 1) - cyl(RTU + 6.0, Z_SHO - 18, Z_R0 + 2)
    skirt -= bx(-R_SL - 0.6, R_SL + 0.6, -99, 0.0, Z_SHO - 17.0, Z_R0)               # 큰 베벨을 앞에서 넣을 때 속 빈 축이 지나갈 길(이 자리의 틈은 6 mm 아래)
    skirt -= bx(-99, 99, -8.0, 8.0, Z_SHO - 17.0, Z_R0)                                 # 얇게 끝나는 살은 두지 않음(여기도 틈은 6 mm 아래)
    m += tf(skirt ^ bx(-99, 99, -99, ZC, Z_SHO - 16.0, 99), [[1, 0, 0, XP], [0, 0, 1, YP], [0, -1, 0, ZC]])
    zb = ZC + DS_R + CS + 4.0
    pl = [Polygon([dpt(u, w) for u, w in ((-BO_H, a), (BO_H, a), (BO_H, a + BO_T), (-BO_H, a + BO_T))]) for a in (W_P0, W_P1 - BO_T)]
    pl.append(Polygon([dpt(u, w) for u, w in ((-BO_H, W_P0 + 1), (-BO_H + 3.6, W_P0 + 1), (-BO_H + 3.6, W_P1 - 1), (-BO_H, W_P1 - 1))]))
    m += K.prism(unary_union(pl).buffer(0.01, join_style=2).buffer(-0.01, join_style=2).simplify(0.005), 0.0, zb)
    vh = lambda r, z0, z1: tf(K.prism(teardrop(0.0, 0.0, r, up=(0.0, -1.0)), z0, z1), [[1, 0, 0, XP], [0, 0, 1, YP], [0, -1, 0, ZC]])   # noqa: E731
    m -= vh(R_SL + CS, Z_R0 - 1, Z_R1 + 1)
    m -= vh(R_S + CS, Z_S0, Z_LB + 1)
    m -= to_d(K.prism(teardrop(0.0, 0.0, DS_R + CS, up=(0.0, 1.0)), W_P0 - 1, W_P1 + 1))
    for x, y in PEG_XY:
        m -= cyl(RF, -1.0, PEG_DEPTH, x, y, 48)
    return m


def frame_print():
    return _place(frame_solid())


def pegs():
    return [cyl(RS, -SK_BACK, -SK_BACK + PEG, x, y, 32) for x, y in PEG_XY]


# ═════════════════ 한 자세의 입체 ═════════════════
ROT_U, ROT_L = ("큰 베벨",), ("작은 베벨", "안쪽 축", "가로 핀", "바늘")
ROT_P = ("구동 베벨", "끼움 고리", "크랭크", "멈춤 꼬치", "손잡이")



@lru_cache(None)
def locals_():
    return {"큰 베벨": big_local(), "작은 베벨": small_local(), "안쪽 축": shaft_local(), "가로 핀": ypin(XPIN / 2, Z_XP, PIN_X), "바늘": ypin(PTR / 2, Z_PT),
            "구동 베벨": pinion_local(), "끼움 고리": collar_local(), "크랭크": crank_local(), "멈춤 꼬치": ypin(COT / 2, W_CT, PIN_C), "손잡이": handle_local()}


# ═════════════════ 힘(원점 = 꼭짓점, x 오른쪽, y 위, z 앞) ═════════════════
AX_P = np.array([_c, -_s, 0.0])                   # 구동 축(꼭짓점에서 멀어지는 쪽)
KM = (1 + ST) / 2                                 # 이 폭 가운데의 비율

R_RIM_U, R_RIM_L, R_PTR = RTU, RTL, PTR / 2       # 손이 미는 가장 먼 자리: 큰 베벨 테, 작은 베벨 테, 바늘 끝


def rho_f(mu, r):
    """마찰 원 반지름 = 구멍 반지름 x sin(마찰각)"""
    return r * mu / math.sqrt(1 + mu * mu)


@lru_cache(None)
def mesh_geo(k):
    """k = U 또는 L: 이 폭 가운데 가상 평기어 짝의 (구동 바닥 원, 따르는 바닥 원, 물림 각, 물림 선 길이, 구동 이끝까지, 따르는 이끝까지, 물림점, 벌어지는 방향, 구동 cos, 따르는 cos)"""
    zg, dg, adg = TEETH[k][0], TEETH[k][1], TEETH[k][2]
    c20 = math.cos(20 * DEG)
    rp, rg = NP * MOD / 2 / math.cos(GP) * KM, zg * MOD / 2 / math.cos(dg) * KM
    off = OFF_U if k == "U" else OFF_L
    sh = off * math.sin(dg) + OFF_P * math.sin(GP) + CS * 2                     # 두 피치 원뿔이 벌어진 양(구멍 틈까지)
    aw = math.acos((rp + rg) * c20 / (rp + rg + sh))
    tot = (rp + rg + sh) * math.sin(aw)
    tp = math.sqrt((rp + TEETH["P"][2] * KM) ** 2 - (rp * c20) ** 2)
    tg = min(tot, math.sqrt((rg + adg * KM) ** 2 - (rg * c20) ** 2))
    sg = 1.0 if k == "U" else -1.0
    p = L0 * KM * np.array([math.sin(dg), sg * math.cos(dg), 0.0])
    n = np.array([-math.cos(dg), sg * math.sin(dg), 0.0])
    return rp * c20, rg * c20, aw, tot, tp, tg, p, n, math.cos(GP), math.cos(dg)


def mesh_unit(k, mu, rot, ph):
    """이를 누르는 힘 1 일 때: 따르는 기어에 남는 돌림힘, 구동 베벨이 내야 하는 돌림힘, 따르는 기어가 받는 힘(벡터).
    ph 0 = 물리기 시작(따르는 이끝, 이 하나가 혼자), 1 = 피치점, 2 = 떨어지기 직전. rot = 구동 베벨이 도는 쪽"""
    bp, bg, aw, tot, tp, tg, p, n, cp, cg = mesh_geo(k)
    rho_g = (tg, bg * math.tan(aw), tot - tp)[ph]
    rho_p = tot - rho_g
    q = (-1.0, 0.0, 1.0)[ph]
    t = np.array([0.0, 0.0, math.copysign(1.0, rot * np.cross(AX_P, p)[2])])
    ca, sa = math.cos(aw), math.sin(aw)
    f = (ca * t + sa * n) + q * mu * (sa * t - ca * n)                          # 미끄럼 마찰은 물림 선에 직각
    return (bg + q * mu * rho_g) * cg, (bp + q * mu * rho_p) * cp, f


Z_A, Z_B, Z_SH = Z_LT + 0.5, Z_ST - 0.5, Z_SF - SH_D / 2                     # 안쪽 축이 슬리브 안에서 닿는 두 끝, 선반 구멍 가운데


@lru_cache(None)
def col_unit(k, mu, rot, ph):
    """한 물림을 힘 1 로 누를 때 네 곳이 옆으로 받는 힘(벡터: 받침 두 모서리 x 네 곳 x (가로, 앞뒤))"""
    f, p, o = mesh_unit(k, mu, rot, ph)[2], mesh_geo(k)[6], np.zeros(3)
    out = []
    for ring in (Z_R0, Z_R1):
        q = []
        for ax in (0, 2):
            fu, fl = (f, o) if k == "U" else (o, f)
            mom = lambda g: g[ax] * p[1] - g[1] * p[ax]                         # noqa: E731,B023  옆 힘 x 높이 - 축 힘 x 옆 거리
            A = np.array([[1.0, 1.0, 1.0, 0.0], [ring, Z_A, Z_B, 0.0], [0.0, -1.0, -1.0, 1.0], [0.0, -Z_A, -Z_B, Z_SH]])
            q.append(np.linalg.solve(A, -np.array([fu[ax], mom(fu), fl[ax], mom(fl)])))
        out.append(np.array(q).T)
    return np.array(out)


def col_fric(a, b, mu, rot, ph, wu=0.0, wl=0.0):
    """두 물림을 a, b 로 누를 때 큰 베벨과 안쪽 축에 걸리는 마찰 돌림힘, 네 곳이 받는 힘(받침 두 모서리 가운데 큰 쪽)"""
    r = np.linalg.norm(a * col_unit("U", mu, rot, ph) + b * col_unit("L", mu, rot, ph), axis=2)
    bore = rho_f(mu, R_BO) * (r[:, 1] + r[:, 2])
    up, dn = abs(a * mesh_unit("U", mu, rot, ph)[2][1]), abs(b * mesh_unit("L", mu, rot, ph)[2][1])
    fu = (rho_f(mu, R_SL + CS) * r[:, 0] + bore).max() + mu * up * R_TH_U + mu * wu * R_TH_LT
    fl = (bore + rho_f(mu, R_S + CS) * r[:, 3]).max() + mu * (dn + wl) * R_TH_L + mu * wu * R_TH_LT
    return fu, fl, r.max(axis=0)


def outputs(tu, tl, mu, rot, ph=0, weight=False):
    """큰 베벨·안쪽 축을 돌림힘 tu, tl 로 버틸 때 두 물림의 누르는 힘 (NU, NL). 받침 마찰이 서로 얽혀 되풀이해 풂. 잠기면 None"""
    ku, kl = mesh_unit("U", mu, rot, ph)[0], mesh_unit("L", mu, rot, ph)[0]
    if ku <= 0 or kl <= 0 or spin_gain(mu, rot, ph) >= 0.999:
        return None
    wu, wl = weights()[:2] if weight else (0.0, 0.0)
    a = b = 0.0
    for _ in range(3000):
        fu, fl, _r = col_fric(a, b, mu, rot, ph, wu, wl)
        a2, b2 = (tu + fu) / ku, (tl + fl) / kl
        if abs(a2 - a) + abs(b2 - b) < 1e-7 * (a2 + b2):
            break
        a, b = a2, b2
    return a2, b2


@lru_cache(None)
def spin_gain(mu, rot, ph):
    """마찰이 마찰을 키우는 비율. 1 을 넘으면 아무리 세게 돌려도 안 도는 것(잠김)"""
    ku, kl = mesh_unit("U", mu, rot, ph)[0], mesh_unit("L", mu, rot, ph)[0]
    if ku <= 0 or kl <= 0:
        return 9.0
    a, b, g = 1.0, 1.0, 0.0
    for _ in range(60):
        fu, fl, _r = col_fric(a, b, mu, rot, ph)
        a, b = fu / ku, fl / kl
        g = a + b
        if g == 0:
            return 0.0
        a, b = a / g, b / g
    return g


W_B1, W_B2 = W_P0 + BO_T / 2, W_P1 - BO_T / 2     # 구동 축 받침 두 곳의 가운데


_O = np.zeros(3)


def react_vec(loads):
    """구동 축에 걸리는 힘 [(힘, 자리)] → 두 받침이 옆으로 버티는 힘(벡터), 축 방향 힘(+ = 바깥쪽)"""
    F = sum(f for f, _ in loads)
    M = sum(np.cross(p - W_B1 * AX_P, f) for f, p in loads)
    ax = float(F @ AX_P)
    r2 = np.cross(AX_P, M) / (W_B2 - W_B1)                                      # 받침 2 가 버티는 힘: 받침 1 둘레의 모멘트
    r2 = r2 - (r2 @ AX_P) * AX_P
    return -(F - ax * AX_P) - r2, r2, ax


def drive_react(loads):
    r1, r2, ax = react_vec(loads)
    return float(np.linalg.norm(r1)), float(np.linalg.norm(r2)), ax


UU, VV = np.array([_s, _c, 0.0]), np.array([0.0, 0.0, 1.0])                    # 구동 좌표의 u, v 방향


def hand_at(phi, w):
    e = math.cos(phi) * UU + math.sin(phi) * VV
    return e, np.cross(AX_P, e), HR * e + w * AX_P


def hand_slope(mu, w, dv):
    """손 힘 1 이 만드는 받침 마찰 돌림힘과 돌리는 돌림힘. 앞이 더 크면 힘을 아무리 키워도 안 돎(짐·손잡이 각과 상관없음)"""
    e, t, p = hand_at(0.0, w)
    d = np.array(dv, float) / np.linalg.norm(dv)
    r1, r2, ax = drive_react([(d[0] * t + d[1] * e + d[2] * AX_P, p)])
    return rho_f(mu, DS_R + CS) * (r1 + r2) + mu * abs(ax) * (R_TH_P if ax > 0 else SHO_R), d[0] * HR


def drive_loads(n, mu, rot, ph, weight=False):
    ld = [(-n[0] * mesh_unit("U", mu, rot, ph)[2], mesh_geo("U")[6]), (-n[1] * mesh_unit("L", mu, rot, ph)[2], mesh_geo("L")[6])]
    return ld + ([(np.array([0.0, -weights()[2], 0.0]), 50.0 * AX_P)] if weight else [])


def handle_force(n, mu, rot, phi, w, dv, ph=0, weight=False):
    """두 물림의 누르는 힘 n 을 이기며 손잡이(각 phi, 높이 w)를 방향 dv = (도는 쪽, 바깥쪽, 축 쪽) 으로 밀 때 드는 힘. 못 돌리면 None"""
    fr, tq = hand_slope(mu, w, dv)
    if fr >= 0.999 * tq:
        return None
    need = n[0] * mesh_unit("U", mu, rot, ph)[1] + n[1] * mesh_unit("L", mu, rot, ph)[1]
    ld = drive_loads(n, mu, rot, ph, weight)
    e, t, p = hand_at(phi, w)
    d = np.array(dv, float) / np.linalg.norm(dv)
    d3 = rot * d[0] * t + d[1] * e + d[2] * AX_P
    a1, b1, c1 = react_vec(ld)
    a2, b2, c2 = react_vec([(d3, p)])                                           # 힘은 겹쳐 더할 수 있음(손 힘 f 배)
    rr, rx = rho_f(mu, DS_R + CS), lambda x: mu * abs(x) * (R_TH_P if x > 0 else SHO_R)   # noqa: E731
    g = lambda f: (need + rr * (math.dist(a1 + f * a2, _O) + math.dist(b1 + f * b2, _O)) + rx(c1 + f * c2)) / (d[0] * HR) - f   # noqa: E731
    lo, hi = 0.0, 1.0
    while g(hi) > 0:
        lo, hi = hi, hi * 2
    for _ in range(26):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if g(m) > 0 else (lo, m)
    return hi


W_NEAR, W_FAR = W_END + 1.0 + FINGER_D / 2, W_TIP - 2.0                          # 손가락 하나로 미는 자리: 크랭크 가까이, 꼬치 끝
_t15 = math.tan(15 * DEG)
HANDS = {"곧게": (1, 0, 0), "바깥으로 15도": (1, _t15, 0), "안으로 15도": (1, -_t15, 0), "축 쪽으로 밀며 15도": (1, 0, -_t15), "당기며 15도": (1, 0, _t15), "당기며 45도": (1, 0, 1), "밀며 45도": (1, 0, -1)}


@lru_cache(None)
def weights():
    """무게(뉴턴, 속을 꽉 채운 큰 쪽으로): 큰 베벨, 작은 베벨 묶음, 구동 묶음"""
    g = {k: float(m.volume()) / 1000 * (BAMBOO if k in ("가로 핀", "바늘", "멈춤 꼬치", "손잡이") else PLA) for k, m in locals_().items()}
    return g["큰 베벨"] * G / 1000, sum(g[k] for k in ROT_L) * G / 1000, sum(g[k] for k in ROT_P) * G / 1000


def _lock(f, hi=4.0):
    lo = 0.0
    if f(hi) < 1:
        return hi
    for _ in range(24):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) < 1 else (lo, m)
    return lo


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰 계수(모든 닿는 곳 같은 마찰). 기어와 받침: 두 방향, 이가 물리기 시작하는 자리·피치점·떨어지는 자리에서 이 하나만 닿을 때. 손잡이: 손 방향 여섯 x 두 높이"""
    out = {f"기어와 세로 받침({nm})": _lock(lambda m: max(spin_gain(m, r, p) for r in (1, -1))) for p, nm in enumerate(("물리기 시작", "피치점", "떨어질 때"))}
    for hn, dv in HANDS.items():
        for wn, w in (("크랭크 가까이", W_NEAR), ("꼬치 끝", W_FAR)):
            out[f"{wn} {hn}"] = _lock(lambda m: (lambda q: q[0] / q[1])(hand_slope(m, w, dv)))
    return out


@lru_cache(None)
def hand_need(mu, load=(1.0, 0.0)):
    """부품 무게를 얹고 큰 베벨 테와 바늘 끝에 load 뉴턴 짐을 걸고 돌릴 때 드는 가장 큰 손 힘(손 방향·높이·각 30도마다·두 방향, 이가 물리는 세 자리 모두, 이 하나만 닿음)"""
    best = 0.0
    for r, ph in itertools.product((1, -1), (0, 1, 2)):
        s = outputs(load[0] * R_RIM_U, load[1] * R_PTR, mu, r, ph, True)
        if s is None:
            return 1e9
        for dv, w, q in itertools.product(list(HANDS.values())[:5], (W_NEAR, W_FAR), range(0, 360, 30)):
            f = handle_force(s, mu, r, q * DEG, w, dv, ph, True)
            best = max(best, 1e9 if f is None else f)
    return best


# ═════════════════ 물림을 입체로 재기 ═════════════════
@lru_cache(None)
def lean():
    """세로축 두 겹이 구멍 틈 안에서 옆으로 갈 수 있는 가장 나쁜 자세. 안쪽 축 x = a0 + a1 z, 슬리브 x = b0 + b1 z 이고 선반 구멍 두 끝, 위 받침 두 끝, 슬리브 안 두 끝에서 저마다 틈 CS 를 넘지 못함.
    꼭짓점(부등식 넷이 꼭 맞는 자세)을 모두 봄. {기어: (맞물리는 높이에서 옆으로 간 거리, 그때 기울기(라디안))}, 기울기의 최댓값 둘"""
    rows = [(1, z, 0, 0) for z in (Z_S0, Z_SF)] + [(0, 0, 1, z) for z in (Z_R0, Z_R1)] + [(1, z, -1, -z) for z in (Z_LT, Z_ST)]
    best, sl = {"U": (0.0, 0.0), "L": (0.0, 0.0)}, [0.0, 0.0]
    for q in itertools.combinations(range(6), 4):
        A = np.array([rows[k] for k in q], float)
        if abs(np.linalg.det(A)) < 1e-9:
            continue
        for sg in itertools.product((CS, -CS), repeat=4):
            v = np.linalg.solve(A, sg)
            if np.abs(np.array(rows) @ v).max() > CS + 1e-9:
                continue
            for k, (c, m) in (("L", v[:2]), ("U", v[2:])):
                d = c + m * mesh_geo(k)[6][1]
                if d > best[k][0] + 1e-9 or (abs(d - best[k][0]) < 1e-9 and abs(m) > abs(best[k][1])):
                    best[k] = (float(d), float(m))
            sl = [max(sl[0], abs(v[1])), max(sl[1], abs(v[3]))]
    return best, sl


TILT_D = 2 * CS / (W_P1 - W_P0)                                                 # 구동 축이 받침 구멍 틈만큼 기우는 각(라디안)
TILT_RING = 2 * CS / RING_H                                                     # 슬리브가 위 받침 하나에만 걸려 멈춘다면 기울 각(이보다 먼저 안쪽 축에 닿음)


def tilt(m, ax, th, c):
    """점 c 를 지나는 축 ax(0 x, 1 y, 2 z) 둘레로 th(라디안) 기울임"""
    r = [0.0, 0.0, 0.0]
    r[ax] = th / DEG
    return m.translate((-c[0], -c[1], -c[2])).rotate(tuple(r)).translate(tuple(c))


@lru_cache(None)
def zone(k):
    """맞물리는 둘레만 자르는 상자(조립 좌표)"""
    p = mesh_geo(k)[6]
    return bx(XP + p[0] - 12, XP + p[0] + 12, YP + p[1] - 12, YP + p[1] + 12, ZC - 14, ZC + 14)


C_D = (XP + _c * (W_P0 + W_P1) / 2, YP - _s * (W_P0 + W_P1) / 2, ZC)


@lru_cache(None)
def near_g(k, a):
    """따르는 기어를 a 도 돌려 맞물리는 둘레만 남긴 것"""
    m = to_v(teeth_of(k), a) ^ zone(k)
    m.num_tri()
    return m


@lru_cache(None)
def near_p(k, phi):
    m = to_d(teeth_of("P"), phi) ^ zone(k)
    m.num_tri()
    return m


def window(k, phi=0.0, mg=lambda m: m, mp=lambda m: m, c0=None, fine=4):
    """구동 베벨이 phi 도일 때 따르는 기어 k 가 안 겹치고 있을 수 있는 각의 범위(도). mg, mp = 놀음으로 옮긴 자세. 없으면 None"""
    c0 = gear_ang(k, phi) if c0 is None else c0
    p, g, st = mp(near_p(k, phi)), near_g(k, c0), 360.0 / TEETH[k][0]
    hit = lambda o: ovl(mg(tilt(g, 1, o * DEG, (XP, 0, ZC))), p) > 1e-3   # noqa: E731
    d = 0.03 * st
    if hit(0.0):
        free = [o for o in np.arange(-10, 10.1) * d if not hit(o)]
        if not free:
            return None
    else:                                                                   # 가운데에서 양쪽으로 처음 닿을 때까지
        free = [0.0, 0.0]
        for i, sg in ((0, -1), (1, 1)):
            while abs(free[i]) < 10 * d and not hit(free[i] + sg * d):
                free[i] += sg * d
    r = []
    for e, sg in ((free[0], -1), (free[-1], 1)):
        a, b = e, e + sg * d
        for _ in range(fine):
            m = (a + b) / 2
            a, b = (a, m) if hit(m) else (m, b)
        r.append(a)
    return float(r[0]), float(r[1])


@lru_cache(None)
def teeth_of(k):
    return pinion_local() if k == "P" else big_local() if k == "U" else small_local()


@lru_cache(None)
def phase0(k):
    """구동 베벨 0도에서 따르는 기어가 이 사이 가운데에 오는 각(입체로 찾음)"""
    st, c = 360.0 / TEETH[k][0], 0.0
    p = to_d(teeth_of("P")) ^ zone(k)
    fr = [o for o in np.arange(0.0, st, st / 60) if ovl(to_v(teeth_of(k), o) ^ zone(k), p) < 1e-3]
    v = np.exp(2j * np.pi * np.array(fr) / st).mean()
    c = float(np.angle(v) / 2 / np.pi * st)
    for _ in range(2):
        w = window(k, 0.0, c0=c)
        c += (w[0] + w[1]) / 2
    return c


SG = {"U": -1.0, "L": 1.0}                        # 구동 베벨이 + 로 돌 때 따르는 기어가 도는 쪽(위에서 보아 시계 반대 = +)


def gear_ang(k, phi):
    return phase0(k) + SG[k] * phi * NP / TEETH[k][0]


def play_poses(k):
    """구멍 틈만큼 놀 때의 자세: 구동 축은 꼭짓점 쪽으로 다 밀린 채 가운데·네 쪽으로 옮기며 기울고, 따르는 기어도 가운데·네 쪽(작은 베벨은 들린 것도). (이름, 따르는 기어를 옮기는 함수, 구동 베벨을 옮기는 함수)"""
    dx, th = lean()[0][k]
    up = (0.0,) if k == "U" else (0.0, GAP_R)                                   # 큰 베벨은 아래로, 작은 베벨은 위로 갈 때 가까워짐
    four = (("가운데", 0, 0), ("오른", 1, 0), ("왼", -1, 0), ("앞", 0, 1), ("뒤", 0, -1))
    c = (XP, YP + mesh_geo(k)[6][1], ZC)                                        # 맞물리는 높이에서 dx 만큼 가고 그 둘레로 th 기욺
    for (gn, gx, gz), (pn, pu, pv), uy in itertools.product(four, four, up):
        yield (f"따르는 기어 {gn}, 구동 {pn}{', 들림' if uy else ''}",
               lambda m, gx=gx, gz=gz, uy=uy: tilt(tilt(m, 2, -gx * th, c), 0, gz * th, c).translate((gx * dx, uy, gz * dx)),
               lambda m, pu=pu, pv=pv: tilt(tilt(m, 2, pu * TILT_D, C_D), 1, pv * TILT_D, C_D).translate((-PGAP * _c, PGAP * _s, 0.0)))      # 바깥쪽 받침에서는 반대로, 맞물리는 쪽으로 기욺


@lru_cache(None)
def mesh_play(k):
    """놀음 자세마다 남는 헛도는 폭(따르는 기어 각, 도). 두 자세(이·이 사이) 가운데 좁은 쪽"""
    out = {}
    for key, mg, mp in play_poses(k):
        for phi in (0.0, 180.0 / NP):
            w = window(k, phi, mg, mp)
            out[key] = min(out.get(key, 99.0), w[1] - w[0] if w else -1.0)
    return out


@lru_cache(None)
def turn_scan(k, i, h):
    """구동 베벨을 0.5도씩 한 바퀴 돌리며 이가 겹치지 않는지. h = 0·1 앞 반 바퀴·뒤 반 바퀴, i = 0 제자리, 1·2 = 틈이 가장 좁은 놀음 자세 둘. 따르는 기어는 처음에 찾은 헛도는 폭의 가운데를 잇수 비대로 따라감.
    돌려줌 (본 자세 수, 가장 큰 겹침, 그 자리)"""
    pl = mesh_play(k)
    bad = sorted(pl, key=pl.get)[i - 1] if i else ""
    n, w = 0, (0.0, "")
    for key, mg, mp in [q for q in play_poses(k) if q[0] == bad] if i else [("제자리", lambda m: m, lambda m: m)]:
        a = [window(k, p, mg, mp) for p in (0.0, 90.0 / NP, 180.0 / NP, 270.0 / NP)]
        o = (max(q[0] for q in a) + min(q[1] for q in a)) / 2                   # 네 자세가 함께 허락하는 폭의 가운데
        for phi in np.arange(180.0 * h, 180.0 * h + 180.0, 0.5):
            g = to_v(teeth_near(k), gear_ang(k, phi) + o) ^ zone(k)
            v = ovl(mg(g), mp(near_p(k, phi)))
            n, w = n + 1, max(w, (v, f"{key}, 구동 {phi:g}도"))
    return n, *w


@lru_cache(None)
def teeth_near(k):
    """이가 있는 높이만 남긴 기어(겹침을 빨리 보려고)"""
    return big_local() ^ bx(-99, 99, -99, 99, WTU * ST - 1, Z_RIM) if k == "U" else small_local() ^ bx(-99, 99, -99, 99, -WRL - 1, 9)


# ═════════════════ 힘이 지나가는 길의 응력 ═════════════════
NOTCH = 1.5                                       # 단이 진 곳·구멍 옆 응력 집중
R_RIM_P = RTP
MESH_P = {"U": R_RIM_U, "L": R_RIM_L}
FLAT = [(math.cos(a * DEG), math.sin(a * DEG)) for a in range(0, 360, 30)]
DIRS = [np.array(d, float) / math.sqrt(sum(q * q for q in d)) for d in itertools.product((-1, 0, 1), repeat=3) if any(d)]


def vm(m, v, w, area, tor=0.0, wt=1.0, rnd=False):
    s, tt = m / w, tor / wt
    tv = (4.0 / 3.0 if rnd else 1.5) * v / area
    return max(math.sqrt(s * s + 3 * tt * tt), math.sqrt(3.0) * (tv + tt))


def w_ring(ro, ri=0.0):
    return math.pi * (ro ** 4 - ri ** 4) / (4 * ro), math.pi * (ro * ro - ri * ri)


def sec_w(g):
    """단면을 가장 약한 쪽으로 굽힐 때 단면 계수와 넓이(15도마다, 띠로 나눠 셈)"""
    best = 1e9
    for a in range(0, 180, 15):
        q = affinity.rotate(g, a, origin=(0, 0))
        x0, y0, x1, y1 = q.bounds
        c, h = q.centroid.y, (y1 - y0) / 80
        ys = [y0 + (i + 0.5) * h for i in range(80)]
        s = sum(q.intersection(LineString([(x0 - 1, y), (x1 + 1, y)])).length * h * (y - c) ** 2 for y in ys)
        best = min(best, s / max(y1 - c, c - y0))
    return best, g.area


ZU = np.arange(Z_LT + 1.0, Z_ST, 2.0)              # 슬리브를 보는 높이
ZL = np.concatenate([np.arange(Z_S0 + 1.0, Z_H0, 2.0), [Z_XP - 0.01, Z_XP + 0.01, Z_H0 - 0.01]])
WD = np.arange(W_X0 + 1.0, W_CR, 2.0)
G_L, G_P = (Z_LB, Z_LT), (W_X0, W_B)               # 작은 베벨·구동 베벨이 제 축을 잡는 구멍의 두 끝
NU_, NL_, ND_ = len(ZU), len(ZL), len(WD)


WALL = WALL_F = 1.6                                # 모든 부품 벽 4겹
SKIN = 1.0                                         # 위아래 꽉 찬 층의 두께. 벽과 이 층의 안쪽(채움 15퍼센트)은 힘을 하나도 못 받는다고 봄


def shell(g, flat=False):
    """속을 뺀 단면. flat: 이 단면의 세로가 뽑는 위쪽(눕혀 뽑은 부품)이면 위아래는 SKIN 만 꽉 참"""
    k = WALL / SKIN if flat else 1.0
    core = affinity.scale(affinity.scale(g, 1.0, k, origin=(0, 0)).buffer(-WALL), 1.0, 1.0 / k, origin=(0, 0))
    return g.difference(core)


def w_box(b, h, tb=WALL_F, th=SKIN):
    """속 빈 네모(너비 b, 굽는 높이 h, 옆벽 tb, 위아래 벽 th)의 단면 계수와 넓이"""
    bi, hi = max(b - 2 * tb, 0.0), max(h - 2 * th, 0.0)
    return (b * h ** 3 - bi * hi ** 3) / (6 * h), b * h - bi * hi


def beam(loads, zs):
    """곧은 축의 높이 zs 마다 굽힘 모멘트와 옆 힘(둘 다 (높이, 2)). loads: (옆 힘 x, 옆 힘 y, 축 방향 힘, x, y, 높이)"""
    q = np.zeros((2, len(zs), 2))
    for fx, fy, fz, x, y, z in loads:
        lo = zs > z
        q[0, lo] += np.stack([fx * (zs[lo] - z) + fz * x, fy * (zs[lo] - z) + fz * y], 1)
        q[1, lo] += (fx, fy)
    return q


def grips(fx, fy, fz, x, y, z, ends):
    """기어에 걸린 힘을 구멍 두 끝에서 축이 받는 옆 힘 둘로(힘과 모멘트가 같게)"""
    return [((fx * (z - o) - fz * x) / (e - o), (fy * (z - o) - fz * y) / (e - o), 0.0, 0.0, 0.0, e) for e, o in (ends, ends[::-1])]


def col_map(p, on, hub, ring):
    """슬리브(on = U)나 안쪽 축(L)의 자리 p 에 걸린 힘 (x, y, z) → 슬리브 모멘트·옆 힘, 안쪽 축 모멘트·옆 힘, 네 곳(위 받침, 슬리브와 축의 두 끝, 선반 구멍)이 버티는 힘. (n, 2, 3) 의 선형 셈"""
    out = []
    A = np.array([[1.0, 1.0, 1.0, 0.0], [ring, Z_A, Z_B, 0.0], [0.0, -1.0, -1.0, 1.0], [0.0, -Z_A, -Z_B, Z_SH]])
    for f in np.eye(3):
        r = np.zeros((4, 2))
        for c, ax in enumerate((0, 2)):
            a = (f[ax], f[ax] * p[1] - f[1] * p[ax])
            u, v = (a, (0.0, 0.0)) if on == "U" else ((0.0, 0.0), a)
            r[:, c] = np.linalg.solve(A, -np.array([*u, *v]))
        lu = [(*r[0], 0, 0, 0, ring), (*r[1], 0, 0, 0, Z_A), (*r[2], 0, 0, 0, Z_B)]
        ll = [(*-r[1], 0, 0, 0, Z_A), (*-r[2], 0, 0, 0, Z_B), (*r[3], 0, 0, 0, Z_SH)]
        w = (f[0], f[2], f[1], -p[0], -p[2], p[1])
        (lu if on == "U" else ll).extend(grips(*w, G_L) if hub else [w])
        out.append(np.concatenate([*beam(lu, ZU), *beam(ll, ZL), r]))
    return np.stack(out, -1)


def drv_map(p, hub):
    """구동 축의 자리 p 에 걸린 힘 → 모멘트·옆 힘, 받침 두 곳이 버티는 힘, 축 방향 힘"""
    out = []
    e = lambda q: (q @ UU, q @ VV, q @ AX_P)   # noqa: E731
    for f in np.eye(3):
        r1, r2, ax = react_vec([(f, p)])
        a, b = e(f), e(p)
        w = (a[0], a[1], a[2], -b[0], -b[1], b[2])
        q = beam([(*e(r1)[:2], 0, 0, 0, W_B1), (*e(r2)[:2], 0, 0, 0, W_B2)] + (grips(*w, G_P) if hub else [w]), WD)
        out.append(np.concatenate([*q, [e(r1)[:2], e(r2)[:2], (ax, 0.0)]]))
    return np.stack(out, -1)


def v_pt(r, z, a):
    return np.array([r * math.cos(a), z, r * math.sin(a)])


# 손이 닿는 자리: 이름 → (어느 묶음, 축에서 거리, 높이). 미는 손은 이 모든 자리, 붙잡는 손도 이 모든 자리
SPOTS = {"큰 베벨 테": ("U", R_RIM_U, WTU + OFF_U), "큰 베벨 원뿔의 표시 홈": ("U", R_MK, Z_RIM + RRU - 0.17 - R_MK), "바늘 끝": ("L", R_PTR, Z_PT), "작은 베벨 테": ("L", R_RIM_L, -WTL - OFF_L), "안쪽 축 머리": ("L", R_HD, Z_H1),
         "손잡이 끝": ("P", HR, W_TIP), "크랭크 끝": ("P", HR + RF + 2.8, W_END), "구동 베벨 테": ("P", R_RIM_P, WTP + OFF_P)}

HUBBED = ("작은 베벨 테", "구동 베벨 테")


def spot_pt(nm, a):
    g, r, z = SPOTS[nm]
    return v_pt(r, z, a) if g != "P" else r * (math.cos(a) * UU + math.sin(a) * VV) + z * AX_P


RINGS_Z = (Z_R0, Z_R1)
AX_V = np.array([0.0, 1.0, 0.0])
NC, NDV = 2 * NU_ + 2 * NL_ + 4, 2 * ND_ + 3


def _full(p, g, hub, f, ring):
    """힘(들) f (…, 3) 이 만드는 모든 효과 (…, NC + NDV, 2)"""
    m = np.zeros((NC + NDV, 2, 3))
    if g == "P":
        m[NC:] = drv_map(p, hub)
    else:
        m[:NC] = col_map(p, g, hub, ring)
    return np.einsum("nca,...a->...nc", m, np.asarray(f, float))


@lru_cache(None)
def push_all(nm, ring):
    """그 자리를 열두 각에서 26 방향으로 10 뉴턴: 효과 (312, n, 2), 도는 축 둘레 돌림힘, 축 방향 힘"""
    g, hub = SPOTS[nm][0], nm in HUBBED
    ax, E, T = AX_P if g == "P" else AX_V, [], []
    for a in range(0, 360, 30):
        p = spot_pt(nm, a * DEG)
        f = HAND * np.array(DIRS)
        E.append(_full(p, g, hub, f, ring))
        T += list(np.cross(p, f) @ ax)
    return np.concatenate(E), np.array(T)


@lru_cache(None)
def hold_mag(nm, ring):
    """그 자리를 둘레 쪽으로 1 뉴턴으로 붙잡을 때 효과의 크기(열두 각 가운데 가장 큰 것)"""
    g, out = SPOTS[nm][0], 0.0
    for a in range(0, 360, 30):
        p = spot_pt(nm, a * DEG)
        d = np.cross(AX_P if g == "P" else AX_V, p)
        out = np.maximum(out, np.linalg.norm(_full(p, g, nm in HUBBED, d / np.linalg.norm(d), ring), axis=-1))
    return out


@lru_cache(None)
def mesh_set(k, back, ring, sg):
    """물림 k 에 들어온 돌림힘 1(부호 sg)이 지날 때 마찰 넷 x 물리는 세 자리: [(마찰, 이를 누르는 힘, 건네는 돌림힘, 효과)]. back = 따르는 기어 쪽에서 넣음"""
    out, p = [], mesh_geo(k)[6]
    for mu, ph in itertools.product(MUS, (0, 1, 2)):
        for rot in (1, -1):
            og, op, f = mesh_unit(k, -mu if back else mu, rot, ph)
            if (-np.cross(p, f)[1] if back else rot) * sg < 0:                 # 따르는 기어가 버티는 쪽·구동 베벨을 미는 쪽이 맞는 것
                continue
            n = 1.0 / (og if back else op)
            out.append((mu, n, n * (op if back else og), _full(p, k, True if k == "L" else False, n * f, ring) + _full(p, "P", True, -n * f, ring), -rot if back else math.copysign(1.0, np.cross(p, f)[1])))
    return out


@lru_cache(None)
def load_cases():
    """미는 자리 하나(10 뉴턴, 열두 각 x 26 방향)와 붙잡는 자리 하나(돌림힘이 맞을 만큼, 50 뉴턴까지)의 모든 짝, 그리고 아무 데도 안 붙잡는 경우. 힘은 방향까지 그대로 더하고, 붙잡는 손의 자리는 가장 나쁜 각으로 봄.
    돌려줌 [(이름, 효과 크기 (n,), 돌림힘 {U, L, P}, 이를 누르는 힘 {U, L}, 붙잡는 힘)]"""
    nrm = lambda e: np.linalg.norm(e, axis=-1)   # noqa: E731
    out = []
    for pn, (pg, pr, _) in SPOTS.items():
        out.append((f"{pn} 밀기", np.maximum(*[nrm(push_all(pn, q)[0]).max(0) for q in RINGS_Z]), {pg: HAND * pr}, {}, 0.0))
        for hn, (hg, hr, _) in SPOTS.items():
            if hn == pn:
                continue
            best, tq, nn, hm = 0.0, {pg: HAND * pr}, {}, 0.0
            for ring in RINGS_Z:
                E, T = push_all(pn, ring)
                hold = hold_mag(hn, ring)
                path = [] if hg == pg else ([(pg, True)] if pg != "P" else []) + ([(hg, False)] if hg != "P" else [])
                for sg in (1.0, -1.0):
                    i = np.nonzero(T * sg > 1e-6)[0]
                    if not path:
                        h = np.minimum(HOLD, T[i] * sg / hr)
                        best, hm = np.maximum(best, (nrm(E[i]) + h[:, None] * hold).max(0)), max(hm, h.max())
                        continue
                    ways = [([a], a[0]) for a in mesh_set(*path[0], ring, sg)]
                    if len(path) > 1:
                        ways = [([a, b], m) for w, m in ways for a in w for b in mesh_set(*path[1], ring, a[4]) if b[0] == m]
                    for w, _mu in ways:
                        g_ = np.prod([a[2] for a in w])
                        t = np.minimum(T[i] * sg, HOLD * hr / g_)              # 붙잡는 힘 50 뉴턴으로 버틸 수 있는 돌림힘까지만 지나감
                        e = w[0][3] + (w[0][2] * w[1][3] if len(w) > 1 else 0.0)
                        h = t * g_ / hr
                        best, hm = np.maximum(best, (nrm(E[i] + t[:, None, None] * e) + h[:, None] * hold).max(0)), max(hm, h.max())
                        tt = t.max()
                        for (k, back), a in zip(path, w):
                            nn[k] = max(nn.get(k, 0.0), tt * a[1])
                            tt *= a[2]
                            o = "P" if back else k
                            tq[o] = max(tq.get(o, 0.0), tt)
            out.append((f"{hn} 붙잡고 {pn} 밀기", best, tq, nn, float(hm)))
    return out


def tooth(k):
    """이 하나(이 폭 가운데): 이뿌리 두께, 이끝에서 뿌리까지 높이"""
    z, dl, ad, de, bl = TEETH[k]
    rv, al = z * MOD / 2 / math.cos(dl), 20.0 * DEG
    rb, rf = rv * math.cos(al), rv - de
    r = max(rb, rf)
    inv = lambda a: math.tan(a) - a   # noqa: E731
    ps = (math.pi * MOD / 2 - bl) / (2 * rv) + inv(al) - inv(math.acos(min(1.0, rb / r)))
    return 2 * r * ps * KM, (rv + ad - rf) * KM


@lru_cache(None)
def secs():
    """실제 입체를 가로로 자른 단면의 (단면 계수, 넓이, 비틀림 계수): 안쪽 축은 높이마다(벽과 위아래 층만), 구동 축은 자리마다"""
    def one(m, zs, flat):
        r = []
        for z in zs:
            g = K.D.man_slice(m, float(z))
            q = shell(g, flat)
            w, a = sec_w(q)
            wt = 0.196 * (2 * math.sqrt(g.area / math.pi)) ** 3 * (1 - (1 - a / g.area) ** 2)      # 둥근 막대 값에서 빈 속을 뺀 것
            r.append((w, a * 0.75, wt))                                       # 속 빈 단면의 가장 큰 층밀림은 평균의 두 배
        return r
    return one(shaft_local(), ZL, True), one(crank_local(), WD, False)


@lru_cache(None)
def inertias():
    """도는 묶음의 관성(그램 x mm 제곱, 꽉 찬 무게로 큰 쪽)"""
    def j_axis(m, rho):
        t = K.to_mesh(m)
        c, v = t.center_mass, abs(float(t.volume))
        return (abs(float(t.moment_inertia[2][2])) + v * (c[0] ** 2 + c[1] ** 2)) / 1000 * rho
    rho = lambda k: BAMBOO if k in ("가로 핀", "바늘", "멈춤 꼬치", "손잡이") else PLA   # noqa: E731
    return {g: sum(j_axis(locals_()[k], rho(k)) for k in ks) for g, ks in (("U", ROT_U), ("L", ROT_L), ("P", ROT_P))}


K_SKIN = 75.0                                      # 손가락 살이 눌리는 굳기(161 번과 같은 값, 1 mm 에 75 뉴턴)


def body_hit(rps):
    """도는 부품이 가만히 있는 손가락을 침(161 번 방식): 세 묶음의 움직임 에너지를 모두 살이 받는다고 보고(부품은 하나도 안 휨), 에너지 셈이라 축에서 얼마나 먼 자리든 같음.
    돌려줌: 에너지(밀리줄), 치는 힘, {자리: 손잡이를 계속 10 뉴턴으로 밀 때 그 자리가 손가락을 천천히 미는 힘}"""
    j, w = inertias(), rps * 2 * math.pi
    e = 0.5 * (j["P"] + j["U"] * RATIO_U ** 2 + j["L"] * RATIO_L ** 2) * w * w * 1e-6
    t = HAND * (HR + RF + 2.8)
    return e, math.sqrt(2 * e * K_SKIN), {"바늘 뿌리": t / RATIO_L / R_HD, "바늘 끝": t / RATIO_L / R_PTR, "크랭크 끝": HAND}


@lru_cache(None)
def tooth_hit(rps=2.0):
    """1초 rps 바퀴로 돌리다 한쪽을 갑자기 붙잡아 헛도는 틈만큼 달려와 이가 부딪힘: 두 물체의 움직임 에너지를 구동 축 비틀림과 두 이의 휨이 다 받는다고 봄(받침의 휨은 안 넣어 큰 쪽). {물림: 이를 누르는 힘}"""
    J = inertias()
    out, e_, g_ = {}, 3500.0, 1300.0
    for k, i in (("U", RATIO_U), ("L", RATIO_L)):
        j = J[k] * i * i
        w = rps * 2 * math.pi
        e = 0.5 * J["P"] * j / (J["P"] + j) * w * w * 1e-6
        rm = mesh_geo(k)[0] * mesh_geo(k)[8]
        ct = (W_CR - W_CT) / (g_ * math.pi * DS_R ** 4 / 2)
        for q in (k, "P"):
            s, h = tooth(q)
            ct += (4 * h ** 3 / (e_ * FACE * s ** 3) + 1.2 * h / (g_ * FACE * s)) / rm ** 2
        out[k] = math.sqrt(2 * e / ct) / rm
    return out


@lru_cache(None)
def stresses():
    """응력: 모든 부품에서 벽 4겹과 위아래 꽉 찬 층만 힘을 받는다고 봄(채움은 0)"""
    o = {}

    def put(k, v, lim, why):
        if k not in o or v / lim > o[k][0] / o[k][1]:
            o[k] = (float(v), lim, why)
    wsk, ask = w_ring(RS)
    ws, wa = w_ring(R_SL, R_BO)
    sl, sd = secs()
    hit = tooth_hit()
    for why, ef, tq, nn, h in load_cases():
        c = np.split(ef[:NC], np.cumsum([NU_, NU_, NL_, NL_]))
        d = [ef[NC:NC + ND_], ef[NC + ND_:NC + 2 * ND_], ef[-3:-1], ef[-1]]
        tu, tl, tp = tq.get("U", 0.0), tq.get("L", 0.0), tq.get("P", 0.0)
        for m, v in zip(c[0], c[1]):
            put("큰 베벨 슬리브", vm(NOTCH * m, v, ws, wa, NOTCH * tu, 2 * ws, True) + (HAND + nn.get("U", 0.0)) / wa, LIM_X, why)
        for m, v, (w, a, wt) in zip(c[2], c[3], sl):
            put("안쪽 축", vm(NOTCH * m, v, w, a, NOTCH * tl, wt) + (HAND + nn.get("L", 0.0)) / a, LIM_P, why)
        for x, m, v, (w, a, wt) in zip(WD, d[0], d[1], sd):
            put("구동 축", vm(NOTCH * m, v, w, a, NOTCH * tp, wt) + d[3] / a, LIM_X, why)
        for k in nn:
            n = max(nn[k], hit[k])
            w_ = why if nn[k] >= hit[k] else "1초 2바퀴로 돌리다 갑자기 붙잡음"
            for q, nm in ((k, {"U": "큰 베벨 이뿌리", "L": "작은 베벨 이뿌리"}[k]), ("P", "구동 베벨 이뿌리")):
                s, ht = tooth(q)
                put(nm, NOTCH * n * ht / (min(FACE, 2 * ht) * s * s / 6 * (1 - (max(s - 2 * WALL, 0.0) / s) ** 3)), LIM_P, w_)      # 이 하나의 한쪽 끝에 몰려 닿아 이 높이 두 배 폭만 버틴다고 봄
        th = HB - 0.0
        put("작은 베벨 구멍의 평평한 면 누름", 6 * tl / ((2 * math.sqrt(R_S ** 2 - th ** 2)) ** 2 * (L_HUB - 2 * RF)), LIM_X, why)
        put("작은 베벨 통", math.sqrt(3) * NOTCH * tl / (2 * math.pi * ((HUB_L + R_S) / 2) ** 2 * WALL), LIM_X, why)
        hx = (HEX + 2 * HEXG) / math.sqrt(3)
        put("구동 베벨 통", math.sqrt(3) * NOTCH * tp / (2 * math.pi * ((P_HUB + hx) / 2) ** 2 * WALL), LIM_X, why)
        put("육각 구멍 벽 누름", tp / (HEX / 2 * (W_B - W_X0 - 2 * RF) * HEX / 4), LIM_P, why)
        ax_l, ax_p = HAND + nn.get("L", 0.0) + nn.get("U", 0.0), d[3]
        put("가로 핀", vm(ax_l / 2 * 2.5, ax_l / 2, wsk, ask, rnd=True), LIM_SK, why)
        put("멈춤 꼬치", vm(ax_p / 2 * 2.5, ax_p / 2, wsk, ask, rnd=True), LIM_SK, why)
        fr = c[4]
        # 받침틀: 위 받침과 선반은 뒤판에서 앞으로 나온 팔(옆·위아래·앞뒤 힘이 모두 가장 나쁘게), 구동 받침은 두 판을 잇는 판까지 한 단면
        z_, b, wb = ZC - PL_T, 2 * ARM_HX, lambda b_, h_: w_box(b_, h_, WALL_F, WALL_F)   # noqa: E731  뽑는 방향과 나란한 네 옆이 모두 벽
        up = HAND + nn.get("U", 0.0)
        put("위 받침 팔 뿌리", fr[0] * z_ / wb(RING_H, b)[0] + up * z_ / wb(b, RING_H)[0] + fr[0] / wb(b, RING_H)[1], LIM_X, why)
        put("위 받침 구멍 옆벽", NOTCH * (fr[0] / (2 * (ARM_HX - R_SL - CS) * RING_H) + fr[0] * 2 * (R_SL + CS) / 8 / wb(RING_H, 3.4)[0]), LIM_X, why)
        sh = Z_SF - Z_SB
        dn = HAND + nn.get("L", 0.0) + nn.get("U", 0.0)
        put("선반 뿌리", fr[3] * z_ / wb(sh, b)[0] + dn * z_ / wb(b, sh)[0] + fr[3] / wb(b, sh)[1], LIM_X, why)
        put("선반 구멍 옆벽", NOTCH * (fr[3] / (2 * (ARM_HX - R_S - CS) * SH_D) + fr[3] * 2 * (R_S + CS) / 8 / wb(SH_D, 5.0)[0]), LIM_X, why)
        wu, wv = bracket_w()
        r1, r2 = d[2]
        put("구동 받침 뿌리", (r1 + r2) * z_ / wu + ax_p * z_ / wv + NOTCH * (r1 + r2 + ax_p) / shell_f(bracket_plan()).area, LIM_X, why)
        put("구동 받침 판(한 판이 앞에서 휨)", NOTCH * ax_p * (2 * BO_H) / 8 / (2 * wb(BO_H - DS_R - CS, BO_T)[0]), LIM_X, why)
        put("구동 받침 구멍 둘레", NOTCH * max(r1, r2) / (2 * wb(BO_H - DS_R - CS, BO_T)[1]), LIM_X, why)
        # 받침틀 판: 받침 팔이 비트는 힘을 이웃 꼬치 둘 사이 띠(너비 16, 속 빈 판)가 위아래 두 줄로 받음. 양 끝을 안 붙잡힌 보로 봄
        wp = w_box(16.0, PL_T)[0]
        a1, a2 = XP - PEG_XY[0][0], PEG_XY[1][0] - XP
        put("받침틀 판(위 띠)", (up * z_ / RING_H + fr[0]) * a1 * a2 / (a1 + a2) / wp / 2, LIM_P, why)
        put("받침틀 판(아래 띠)", (dn * z_ / sh + fr[3]) * a1 * a2 / (a1 + a2) / wp / 2, LIM_P, why)
        for nm, q in zip(("위", "아래"), guards()):                             # 막이 끝을 손가락이 옆으로 10 뉴턴으로 밂
            put(f"손가락 막이 {nm} 뿌리", NOTCH * HAND * (GRD_Z - PL_T) / guard_w(q) + HAND / shell_f(q).area, LIM_X, "막이 끝을 옆으로 밀기")
        fm = h if "바늘 끝 붙" in why else HAND
        if "바늘 끝" in why:
            put("바늘 꼬치", vm(fm * (PTR / 2 - HB), fm, wsk, ask, rnd=True), LIM_SK, why)
        if "손잡이 끝" in why or "크랭크 끝" in why:
            f = h if ("붙잡고" in why and ("손잡이 끝 붙" in why or "크랭크 끝 붙" in why)) else HAND
            if "손잡이 끝" in why:
                put("손잡이 꼬치", vm(f * (W_TIP - W_END), f, wsk, ask, rnd=True), LIM_SK, why)
                put("손잡이 구멍 벽 누름", 6 * f * (W_TIP - W_END + H_DEPTH / 2) / (K.FIT_D * H_DEPTH ** 2) + f / (K.FIT_D * H_DEPTH), LIM_X, why)
            sec = 2 * (CR_R + (RF + 2.8 - CR_R) * 0.55)
            tw = f * (W_TIP - W_CR - CR_T / 2)
            put("크랭크 팔", max(NOTCH * f * HR / w_box(CR_T, sec, SKIN, WALL)[0], NOTCH * f * HR / w_box(sec, CR_T, WALL, SKIN)[0] + math.sqrt(3) * tw / (2 * SKIN * (sec - WALL) * (CR_T - SKIN))), LIM_P, why)
    return o


def shell_f(g):
    return g.difference(g.buffer(-WALL_F))


@lru_cache(None)
def guard_w(q):
    c = q.centroid
    return sec_w(affinity.translate(shell_f(q), -c.x, -c.y))[0]


def bracket_plan():
    """구동 받침 두 판과 잇는 판을 뒤판과 나란히 자른 단면(구동 좌표: 가로 = 축 방향, 세로 = 위)"""
    return unary_union([box(W_P0, -BO_H, W_P0 + BO_T, BO_H), box(W_P1 - BO_T, -BO_H, W_P1, BO_H), box(W_P0, -BO_H, W_P1, -BO_H + 3.6)])


@lru_cache(None)
def bracket_w():
    g = shell_f(bracket_plan())
    r = []
    for q in (g, affinity.rotate(g, 90, origin=(0, 0))):
        x0, y0, x1, y1 = q.bounds
        c, h = q.centroid.y, (y1 - y0) / 200
        s = sum(q.intersection(LineString([(x0 - 1, y0 + (i + .5) * h), (x1 + 1, y0 + (i + .5) * h)])).length * h * (y0 + (i + .5) * h - c) ** 2 for i in range(200))
        r.append(s / max(y1 - c, c - y0))
    return r


# ═════════════════ 받침틀 꼬치가 뽑히는 힘(134 번과 같은 셈) ═════════════════
@lru_cache(None)
def lift_edges():
    """받침틀이 뒤판에 닿는 모양의 변마다: (변 위의 점, 변 방향, 모멘트 1 이 가장 먼 꼬치에 만드는 뽑는 힘, 이름)"""
    pts = list(orient(back_plan().convex_hull.simplify(0.05), 1.0).exterior.coords)[:-1]
    out = []
    for k in range(len(pts)):
        a, b = np.array([*pts[k], 0.0]), np.array([*pts[(k + 1) % len(pts)], 0.0])
        e = (b - a) / np.linalg.norm(b - a)
        ds = [max(float((np.array(h) - a[:2]) @ np.array([-e[1], e[0]])), 0.0) for h in PEG_XY]
        out.append((a, e, max(ds) / sum(q * q for q in ds), f"({a[0]:.0f}, {a[1]:.0f})~({b[0]:.0f}, {b[1]:.0f}) 변"))
    return out


@lru_cache(None)
def peg_worst():
    """꼬치 하나가 받는 가장 큰 뽑는 힘: 손이 닿는 자리마다(열두 각) 26 방향으로 10 뉴턴, 그리고 다른 한 자리를 붙잡고(돌림힘이 맞을 만큼, 50 뉴턴까지, 두 쪽) 밀 때, 부품 무게와 함께.
    변마다 모멘트는 힘들의 합이라, 미는 힘·붙잡는 힘의 가장 나쁜 것을 따로 찾아 더해도 모든 짝을 다 본 것과 같음"""
    O = np.array([XP, YP, ZC])
    held = {q[0]: q[-1] for q in load_cases()}
    grav = np.array([0.0, -sum(weights()), 0.0])
    best, per = (0.0, "", ""), {}
    ed = lift_edges()
    pt = {n: np.array([O + spot_pt(n, a * DEG) for a in range(0, 360, 15)]) for n in SPOTS}
    tg = {}
    for n in SPOTS:
        t = np.cross(AX_P if SPOTS[n][0] == "P" else AX_V, pt[n] - O)
        tg[n] = t / np.linalg.norm(t, axis=1)[:, None]
    D = HAND * np.array(DIRS)
    for pn in SPOTS:
        for hn in (None, *SPOTS):
            if hn == pn:
                continue
            h = held[f"{hn} 붙잡고 {pn} 밀기"] if hn else 0.0
            r = ((HAND + (h * abs(tg[hn][:, 2]).max() if hn else 0.0)) / len(PEG_XY), "앞으로 곧게")
            for a, e, c, nm in ed:
                M = (np.cross((pt[pn] - a)[:, None], D[None]) @ e).max() + np.cross(O - a, grav) @ e
                if hn:
                    M += h * np.abs(np.cross(pt[hn] - a, tg[hn]) @ e).max()
                r = max(r, (float(M * c), nm))
            k = pn if hn is None else "한 자리를 붙잡고 다른 자리를 밀 때"
            if r[0] > per.get(k, (0.0,))[0]:
                per[k] = (r[0], (f"{hn} {h:.0f} 뉴턴으로 붙잡고 {pn} 밀기, " if hn else "") + r[1])
    return max(per.items(), key=lambda q: q[1][0]), per



# ═════════════════ 손가락이 끼는 틈(정한 셈법: 손가락을 지름 16 에서 12 까지 눌러 넣는 동안의 정역학) ═════════════════
#     P * (dn + m*dt) = 손 10 뉴턴 * ds         dn = 닫힌 거리, dt = 옆으로 스친 거리, ds = 손이 간 거리
#     m = max(0.2, tan(벌어진 각 / 2))          손가락이 그 자리에 머무는 데 꼭 필요한 마찰(가장 작은 = 가장 센 쪽)
# 손가락은 눌릴수록 굳음  P = F * x**2,  x = (16 - 눌린 지름) / 4.   16 에서 12 까지 모든 걸음에서 손이 이길 수 있는 가장 큰 F 가 누르는 힘. 두 면이 90도 넘게 벌어지면 뺌
FING_D, SQUEEZE = FINGER_D, 12.0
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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None):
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


R_TRAVEL = max(HR, HR + RF + 2.8, RTP, RTL * NP / NL, RTU * RATIO_U, R_PTR * RATIO_L)      # 구동 베벨이 1 라디안 돌 때 손이 가장 멀리 가는 거리(손 대는 자리: 손잡이, 크랭크 끝, 기어 테들, 바늘 끝)


def spur_gear(k):
    """이 폭의 넓은 끝에서 뒷원뿔을 편 평기어 한 바퀴(잇수 = 잇수 ÷ cos 반각)의 윤곽. 가운데 원점, 이 하나가 +x"""
    z, dl, ad, de, bl = TEETH[k]
    rv, al = z * MOD / 2 / math.cos(dl), 20.0 * DEG
    n = round(z / math.cos(dl))
    inv = lambda a: math.tan(a) - a   # noqa: E731
    rb, ra, rf = rv * math.cos(al), rv + ad, rv - de
    ps = lambda r: (math.pi * MOD / 2 - bl) / (2 * rv) + inv(al) - inv(math.acos(min(1.0, rb / max(r, rb))))   # noqa: E731
    pts = []
    for i in range(n):
        c = 2 * math.pi * i / n
        q = [(rf, -ps(rb))] + [(r, -ps(r)) for r in np.linspace(max(rf, rb), ra, 5)]
        pts += [(r, c + a) for r, a in q] + [(r, c - a) for r, a in q[::-1]]
    return Polygon([(r * math.cos(a), r * math.sin(a)) for r, a in pts]).buffer(0), rv, n


@lru_cache(None)
def pinch(grow=0.0):
    """세 가지로 자른 면에서 모든 짝을 봄: (가) 세로축에 직각인 면(높이 여럿), (나) 구동 축에 직각인 면(자리 여럿), (다) 두 물림의 이가 서로 말려 드는 곳(뒷원뿔을 편 평기어 짝, 실제 이 모양). 돌려줌 {자리: 힘}, 본 짝 수"""
    out, l_, n = {}, locals_(), 720
    fat = lambda g: g.buffer(grow, join_style=2) if grow else g   # noqa: E731  도는 부품이 grow 만큼 크게(작게) 뽑힌 때
    fr = to_v_inv(frame_solid())
    wall = box(-300, ZC, 300, ZC + K.BOARD_T)                                  # 세로 좌표에서 뒤판
    turn = lambda r: lambda a, b: np.full(n, r * 2 * math.pi / n)   # noqa: E731
    seen = 0
    for z in (WTU + OFF_U + 0.5, WRU + OFF_U + 1.0, Z_RIM + 6.0, Z_SHO - 1.0, Z_LT - 1.0, -WTL - OFF_L + 0.5, Z_LB + 3.0, Z_H0 + 1.0, Z_PT):
        b = {}
        for k in ROT_U + ROT_L:
            g = fat(K.D.man_slice(l_[k], z))
            if not g.is_empty:
                b[k] = ("U" if k in ROT_U else "L", g, 1.0)
        for nm, m in (("받침틀", fr),):
            g = K.D.man_slice(m, z)
            if not g.is_empty:
                b[nm] = ("fix", g, 1.0)
        b["뒤판"] = ("fix", wall, 1.0)
        rate = {"U": -RATIO_U, "L": RATIO_L, "fix": 0.0}
        only = [g for g in ("U", "L") if any(v[0] == g for v in b.values())]
        for g in only:                                                        # 묶음마다 제 한 바퀴를 끝까지 봄(다른 묶음도 함께 돎)
            o = {k: v for k, v in b.items() if v[0] in (g, "fix")} if len(only) > 1 else b
            seen += len(o)
            for k, v in pinch_ref(o, lambda gr, q, g=g: ((2 * math.pi * q / n) if gr == g else 0.0, (0.0, 0.0)), n, turn(R_TRAVEL / abs(rate[g]))).items():
                out[f"세로축 높이 {z:.0f}, {k[0]}과 {k[1]}"] = v
    frd = to_d_inv(frame_solid())
    bd = to_d_inv(board_slab())
    for w in (WTP + OFF_P - 1.0, W_B - 5.0, W_CR + 1.0, W_END - 2.0, W_END + 5.0, W_TIP - 1.0):
        b = {}
        for k in ROT_P:
            g = fat(K.D.man_slice(l_[k], w))
            if not g.is_empty:
                b[k] = ("P", g, 1.0)
        for nm, m in (("받침틀", frd), ("뒤판", bd)):
            g = K.D.man_slice(m, w)
            if not g.is_empty:
                b[nm] = ("fix", g, 1.0)
        seen += len(b)
        for k, v in pinch_ref(b, lambda gr, q: ((2 * math.pi * q / n) if gr == "P" else 0.0, (0.0, 0.0)), n, turn(R_TRAVEL)).items():
            out[f"구동 축 자리 {w:.0f}, {k[0]}과 {k[1]}"] = v
    gp, rp, np_ = spur_gear("P")
    g3 = min(grow, 0.08)                                                       # 두 이 사이 틈이 허락하는 만큼만 부풀림(더 크면 아예 안 물림)
    for k, nm in (("U", "큰 베벨"), ("L", "작은 베벨")):
        gg, rg, ng = spur_gear(k)
        for km in (1.0, ST):                                                    # 이 폭의 넓은 끝과 좁은 끝
            b = {"구동 베벨": ("P", affinity.scale(gp, km, km, origin=(0, 0)).buffer(g3), 1.0), nm: ("G", affinity.scale(affinity.rotate(gg, 180 + 180 / ng, origin=(0, 0)), km, km, origin=(0, 0)).buffer(g3), 1.0)}
            c, m = (rp + rg + 0.6) * km, 3 * 240                                # 구동 베벨 이 여섯 개가 지나가는 동안
            ph = lambda q: 2 * math.pi * 6 / np_ * q / m                        # noqa: E731,B023
            pl = lambda gr, q: (ph(q), (0.0, 0.0)) if gr == "P" else (-ph(q) * np_ / ng, (c, 0.0))   # noqa: E731,B023
            seen += 1
            for v in pinch_ref(b, pl, m, lambda a, b_: np.full(m, 2 * math.pi * 6 / np_ / m / math.cos(GP) * R_TRAVEL)      # 편 평기어 1 라디안 = 구동 베벨 1/cos 반각 라디안
                                 , cyclic=False).values():
                out[f"{nm}과 구동 베벨이 물리는 곳({'넓은' if km == 1 else '좁은'} 끝)"] = v
    return out, seen


def to_v_inv(m):
    """조립 → 세로 좌표"""
    return tf(m.translate((-XP, -YP, -ZC)), [[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])


def to_d_inv(m):
    """조립 → 구동 좌표"""
    return tf(m.translate((-XP, -YP, -ZC)), [[_s, _c, 0, 0], [0, 0, 1, 0], [_c, -_s, 0, 0]])


# ═════════════════ 입체로 재는 끼임(180 번의 공 방식: 손가락 끝을 공으로 보고 입체의 둘레 점마다 대 봄, 힘은 위와 같은 셈) ═════════════════
FLOOR = 24.0                                       # 이 힘(뉴턴) 아래 자리는 낱낱이 풀지 않음
FING_L = 46.0                                     # 손가락이 놓이려면 비어 있어야 하는 길이


class Field:
    """입체를 자기 z 로 잘라 층으로 나누고 층마다 둘레까지 거리 표(0.5 mm 눈금)를 만들어, 많은 점에서 입체까지 거리를 한꺼번에 잼. cuts: 층을 나누는 높이들"""
    def __init__(self, m, cuts, h=0.5, mar=11.0, g3=0.5):
        b = m.bounding_box()
        self.o, self.h, self.L = (b[0] - mar, b[1] - mar), h, []
        X, Y = np.meshgrid(np.arange(b[0] - mar, b[3] + mar, h), np.arange(b[1] - mar, b[4] + mar, h), indexing="ij")
        pts, prev = shapely.points(X.ravel(), Y.ravel()), None
        cuts = [b[2], *(c for c in cuts if b[2] + 0.05 < c < b[5] - 0.05), b[5]]
        for z, z1 in zip(cuts, cuts[1:]):
            g = K.D.man_slice(m, float(z + z1) / 2).simplify(0.01)
            if prev is not None and not g.is_empty and prev.symmetric_difference(g).area < 0.6:
                self.L[-1][1] = z1
                continue
            prev = g
            if g.is_empty:
                prev = None
                continue
            shapely.prepare(g)
            d = shapely.distance(pts, g)
            d[d == 0] = -h
            self.L.append([z, z1, d.reshape(X.shape), g])

        # 공 가운데(면에서 멂)를 빨리 재는 입체 표: 층들까지 거리의 가장 작은 것을 눈금 g 마다
        self.g, self.oz = g3, b[2] - mar
        m_ = round(g3 / h)
        zs, T = np.arange(b[2] - mar, b[5] + mar, g3), None
        for z0, z1, G, _ in self.L:
            e, dz = G[::m_, ::m_, None], np.maximum(np.maximum(z0 - zs, zs - z1), 0.0)[None, None]
            v = np.where(e > 0, np.hypot(e, dz), np.where(dz > 0, dz, e)).astype(np.float32)
            T = v if T is None else np.minimum(T, v)
        self.T = np.ascontiguousarray(T)
        self.F = self.T.reshape(-1)

    def far(self, q):
        """입체 표로 재는 거리(표 밖은 아래로 어림한 값)"""
        (n0, n1, n2), F, out, I_ = self.T.shape, self.F, None, []
        for c, o, n in ((0, self.o[0], n0), (1, self.o[1], n1), (2, self.oz, n2)):
            t = (q[..., c] - o) / self.g
            e = np.maximum(-t, t - n + 1)
            out = e if out is None else np.maximum(out, e)
            t = np.minimum(np.maximum(t, 0.0), n - 1.001)
            i = t.astype(np.int64)
            I_.append((i, t - i))
        (i, u), (j, v), (l_, w) = I_
        k = (i * n1 + j) * n2 + l_
        a = lambda k: (lambda p: p + (F[k + 1] - p) * w)(F[k])   # noqa: E731
        b = lambda k: (lambda p: p + (a(k + n2) - p) * v)(a(k))   # noqa: E731
        r = b(k)
        r = r + (b(k + n1 * n2) - r) * u
        return np.where(out > 0, np.maximum(r, out * self.g + 10.9), r) if (out > 0).any() else r

    def rough(self, q):
        """가장 가까운 눈금의 값에서 눈금 1.2칸(여덟 눈금 평균 거리의 최댓값 1.12칸보다 큼)을 뺀 것: far 보다 크지 않은 빠른 어림(표 밖은 11 쯤)"""
        k = 0
        for c, o, n in ((0, self.o[0], self.T.shape[0]), (1, self.o[1], self.T.shape[1]), (2, self.oz, self.T.shape[2])):
            t = (q[:, c] - o) / self.g + 0.5
            k = k * n + np.minimum(np.maximum(t, 0.0), n - 1).astype(np.int64)
        return self.F[k] - 1.2 * self.g

    def dist(self, q):
        n = self.L[0][2].shape
        u, v = (q[..., 0] - self.o[0]) / self.h, (q[..., 1] - self.o[1]) / self.h
        far = np.maximum(np.maximum(-u, u - n[0] + 1), np.maximum(-v, v - n[1] + 1)) * self.h + 11.0      # 표 밖이면 적어도 이만큼 더 멂
        u, v = np.clip(u, 0, n[0] - 1.001), np.clip(v, 0, n[1] - 1.001)
        i, j = u.astype(int), v.astype(int)
        u, v, z, out = u - i, v - j, q[..., 2], np.full(q.shape[:-1], 99.0)
        for z0, z1, G, _ in self.L:
            e = (G[i, j] * (1 - v) + G[i, j + 1] * v) * (1 - u) + (G[i + 1, j] * (1 - v) + G[i + 1, j + 1] * v) * u
            dz = np.maximum(np.maximum(z0 - z, z - z1), 0.0)
            out = np.minimum(out, np.where(e > 0, np.hypot(e, dz), np.where(dz > 0, dz, e)))
        return np.where(far > 11.0, np.maximum(out, far), out)


BALLS = {"큰 베벨": "U", "작은 베벨과 안쪽 축": "L", "구동 베벨과 크랭크": "P", "받침틀과 무대": "F"}


def make_field(k):
    l_, add = locals_(), lambda *k: mf.Manifold.batch_boolean([locals_()[q] for q in k], mf.OpType.Add)   # noqa: E731
    a = lambda *v: np.concatenate([np.arange(p, q, s) for p, q, s in v])   # noqa: E731
    return {"큰 베벨": lambda: Field(l_["큰 베벨"], a((-20, WTU * ST - 1, 6), (WTU * ST - 1, Z_RIM + 0.4, 0.8), (Z_RIM + 0.4, 60, 2.0))),
            "작은 베벨과 안쪽 축": lambda: Field(add(*ROT_L), a((Z_LB, Z_LB + 1, 2), (Z_LB + 1.5, -WRL - 1.5, 1.2), (-WRL - 1, Z_LT - 0.3, 0.8), (Z_LT, Z_LT + 1, 2), (Z_H0, Z_H1, 1.2))),
            "구동 베벨과 크랭크": lambda: Field(add(*ROT_P), a((W_PT - 0.4, WRP + 1, 0.8), (WRP + 1, W_B - 0.5, 1.2), (W_B, W_B + 1, 2), (W_B + CO_T - TH_T, W_P0, 0.7), (W_CR - SHO_T, W_CR + 0.1, SHO_T), (W_END - H_DEPTH, W_END + 1, H_DEPTH))),
            "받침틀과 무대": lambda: Field(frame_solid(), a((0, PL_T, 7), (PL_T, PB_T, 3), (PB_T, 60, 1.5)))}[k]()


def save_field(k):
    """표 하나를 만들어 여러 파이썬이 나눠 쓰게 파일로 남김"""
    F, p = make_field(k), os.path.join(os.environ["N200_FIELDS"], str(list(BALLS).index(k)))
    np.save(p + ".npy", F.T)
    F.T = F.F = None
    with open(p + ".pkl", "wb") as fh:
        pickle.dump(F, fh)


@lru_cache(None)
def fields():
    d = os.environ.get("N200_FIELDS")
    if not d:
        return {k: make_field(k) for k in BALLS}
    out = {}
    for i, k in enumerate(BALLS):
        with open(os.path.join(d, f"{i}.pkl"), "rb") as fh:
            F = out[k] = pickle.load(fh)
        F.T = np.asarray(np.load(os.path.join(d, f"{i}.npy"), mmap_mode="r"))     # 큰 표는 모든 파이썬이 같은 메모리를 봄
        F.F = F.T.reshape(-1)
    return out


@lru_cache(None)
def rot_of(k, a):
    """몸 k 의 자기 좌표 → 조립: 점 = 자기 점 · 행렬 + 자리"""
    g = BALLS[k]
    if g == "F":
        return np.eye(3), np.zeros(3)
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])
    B = np.array([[_s, 0, _c], [_c, 0, -_s], [0, 1.0, 0]]) if g == "P" else np.array([[1.0, 0, 0], [0, 0, 1], [0, -1, 0]])
    return (B @ R).T, np.array([XP, YP, ZC])


def to_body(k, q, ps):
    M, o = rot_of(k, ps[BALLS[k]])
    return (q - o) @ M.T


def from_body(k, p, n, ps):
    M, o = rot_of(k, ps[BALLS[k]])
    return p @ M + o, n @ M


def gap_to(k, q, ps, rough=False):
    """조립 좌표의 점 q 에서 몸 k 까지 거리(받침틀에는 뒤판과 바닥판도)"""
    F = fields()[k]
    d = (F.rough if rough else F.far)(to_body(k, q, ps))
    if BALLS[k] == "F":
        fl = np.hypot(np.maximum(q[..., 1] - K.BASE_TOP, 0.0), np.maximum(q[..., 2] - 63.0, 0.0))
        bd = np.where(q[..., 1] > K.BOARD_Y[1], np.hypot(q[..., 1] - K.BOARD_Y[1], np.maximum(q[..., 2], 0.0)), q[..., 2])
        d = np.minimum(d, np.minimum(fl, bd))
    return d


_I = np.arange(82) + 0.5
DIR82 = np.stack([np.cos(math.pi * (1 + 5 ** 0.5) * _I) * np.sqrt(1 - (1 - _I / 41) ** 2), np.sin(math.pi * (1 + 5 ** 0.5) * _I) * np.sqrt(1 - (1 - _I / 41) ** 2), 1 - _I / 41], 1)


def finger_in(c, r, ps, first, tol=0.35):
    """끝의 반지름이 r 이고 뒤로 15 mm 가며 반지름 8 로 굵어지는 손가락이 끝을 점 c 에 두고 82방향 가운데 어느 쪽으로든 놓일 수 있는가(세 몸·뒤판·바닥판 모두 피해서). first: 먼저 볼 몸(막히면 바로 끝)"""
    ks = sorted(fields(), key=lambda k: k != first)
    if any(gap_to(k, c[None], ps)[0] < r - tol for k in ks):
        return False
    t = np.arange(0.0, FING_L, 1.5)
    q, w = c + DIR82[:, None] * t[None, :, None], np.minimum(r + (FING_D / 2 - r) * t / 15.0, FING_D / 2) - tol
    for k in ks:
        q = q[(gap_to(k, q, ps) >= w).all(axis=1)]
        if not len(q):
            return False
    return True


class Rim:
    """한 몸의 입체 둘레 점들: 층마다 평면 둘레를 0.1 mm 로 잘게 나누고, 높이(2 mm 마다)와 위아래 모서리에서 기운 각(20도마다)을 곱함. 점 하나 = (층, 둘레 번호, 높이, 기운 각)"""
    def __init__(self, F):
        self.F, self.L = F, [rim(q[3], FINE) for q in F.L]

    def coarse(self, stride):
        out = []
        for i, (z0, z1, *_) in enumerate(self.F.L):
            zs = [(z0 + 0.01, (0, -20, -40, -60, -80)), (z1 - 0.01, (0, 20, 40, 60, 80))] + [(z, (0,)) for z in np.arange(z0 + 2.0, z1 - 0.5, 2.0)]
            j = np.arange(0, len(self.L[i][0]), stride)
            out += [np.stack([np.full(len(j), float(i)), j, np.full(len(j), z), np.full(len(j), float(t))], 1) for z, ts in zs for t in ts]
        return np.concatenate(out)

    def shift(self, q, dj):
        """둘레를 따라 0.1 mm 씩 dj 칸 옮긴 점(같은 고리 안에서 돎)"""
        q = q.copy()
        for i in np.unique(q[:, 0]).astype(int):
            R_ = self.L[i][2]
            k = np.nonzero(q[:, 0] == i)[0]
            j = q[k, 1].astype(int)
            a, m = np.searchsorted(R_, R_[j]), np.bincount(R_)[R_[j]]
            q[k, 1] = a + (j - a + np.broadcast_to(dj, len(q))[k]) % m
        return q

    def xyz(self, q):
        """점과 바깥쪽 방향. 층을 나눈 자리에서 제 몸 속을 보는 점은 셋째 값이 거짓"""
        p, n = np.zeros((len(q), 3)), np.zeros((len(q), 3))
        for i in np.unique(q[:, 0]).astype(int):
            k = q[:, 0] == i
            j, t = q[k, 1].astype(int), q[k, 3] * DEG
            p[k] = np.c_[self.L[i][0][j], q[k, 2]]
            n[k] = np.c_[self.L[i][1][j] * np.cos(t)[:, None], np.sin(t)]
        return p, n, self.F.dist(p + 0.4 * n) > 0.05


@lru_cache(None)
def rims():
    return {k: Rim(F) for k, F in fields().items()}


def pinch_pair(a, b, ps, ds, stride=10, grow=0.0):
    """몸 a 의 둘레 점에 옆면을 댄 손가락을 몸 b 가 누르는 힘(참조 셈법, 손가락은 공으로): 지름 16 이 들어간 자세에서 이어서 12 까지 닫히는 점마다, 16 → 12 의 모든 걸음에서
        F = min 손 10 N * ds / (x^2 (dn + m dt)),  x = (16 - 눌린 지름) / 4,  dn 다가온 거리, dt 스친 거리, m = max(0.2, tan(벌어진 각 / 2)).
    ps 자세, ds 걸음마다 손이 간 거리, stride 둘레 간격(0.1 mm 의 몇 배), grow 는 b 를 그만큼 부풀림.
    빼는 것 셋(가장 센 값을 넘는 자리만 셈): 벌어진 각 90도 초과, 셋째 몸이 먼저 누른 손가락(그 몸과의 짝에서 셈), 지름 6 끝도 못 들어가는 자리.
    돌려줌 dict(F, pt, ang, n 닫히는 점 수, wide/cov/hid = (수, 가장 큰 값))"""
    R_, K_, n_ = rims()[a], list(fields()), len(ps)
    gap = lambda c, k: gap_to(b, c, ps[k]) - grow   # noqa: E731
    far_off = lambda c, k, w: gap_to(b, c, ps[k], True) - grow >= w   # noqa: E731  낮춰 어림한 거리로도 w 보다 멂(이런 점은 정확히 잴 까닭이 없음)
    out = dict(F=0.0, pt=None, ang=0.0, n=0, wide=[0, 0.0], cov=[0, 0.0], hid=[0, 0.0])

    def group(fn, k, *arr):
        """자세 번호 k 가 섞인 점들을 자세마다 묶어 셈"""
        res = None
        for v in np.unique(k):
            i = np.nonzero(k == v)[0]
            r = fn(int(v), *(x[i] for x in arr))
            if res is None:
                res = np.zeros((len(k), *r.shape[1:]))
            res[i] = r
        return res

    def put(k, p, n, d):
        return group(lambda v, p_, n_v, d_: (lambda x, u: x + d_[:, None] / 2 * u)(*from_body(a, p_, n_v, ps[v])), k, p, n, d)

    def closing(k, k2, p, n, d):
        """지름 d 로 눌린 채 a 에 붙은 손가락에 k → k2 에서 b 의 면이 (다가온 거리, 스친 거리), 두 면이 벌어진 각의 cos"""
        c, u = put(k, p, n, d), group(lambda v, p_, n_v: from_body(a, p_, n_v, ps[v])[1], k, p, n)
        e = 0.2 * np.vstack([np.eye(3), -np.eye(3)])
        h = group(lambda v, c_: gap((c_[:, None] + e), v), k, c)
        w = h[:, 3:] - h[:, :3]
        w /= np.maximum(np.linalg.norm(w, axis=1), 1e-9)[:, None]                                      # 손가락에서 b 쪽
        q = c + w * d[:, None] / 2
        go = lambda m: group(lambda v, q_, k_: group(lambda v2, y: from_body(m, y, y * 0, ps[v2])[0], k_, to_body(m, q_, ps[v])), k, q, k2)   # noqa: E731
        rel = go(b) - go(a)
        return d / 2 - group(lambda v, y: gap(y, v), k2, put(k2, p, n, d)), np.linalg.norm(rel - (rel * w).sum(1)[:, None] * w, axis=1), np.clip((u * w).sum(1), -1.0, 1.0)
    fric = lambda cs: np.maximum(0.2, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731

    def look(q):
        """둘레 점 q 를 따라가 가장 센 자리들을 out 에. 돌려줌 (12 까지 닫히는가, 센 자리 번호들)"""
        p, n, ok = R_.xyz(q)
        near, I = np.full(len(q), 99.0), np.nonzero(ok)[0]
        for k in [*range(0, n_, 6), n_ - 1]:                       # 지름 12 공이 닿을 만큼 가까워질 수 없는 점은 자세히 보지 않음(사이 자세에 움직이는 거리 3 을 더함)
            x = from_body(a, p[I], n[I], ps[k])[0]
            c = np.nonzero(~far_off(x, k, SQUEEZE + 3.0))[0]
            near[I[c]] = np.minimum(near[I[c]], gap(x[c], k))
        J = np.nonzero(near < SQUEEZE + 3.0)[0]
        f = np.full((n_, len(J)), 50.0)                              # 가까이 올 수 있는 점 J 만
        for k in range(n_) if len(J) else ():
            x, u = from_body(a, p[J], n[J], ps[k])
            x = x + SQUEEZE / 2 * u
            c = np.nonzero(~far_off(x, k, SQUEEZE / 2 + 3.0))[0]       # 3 mm 넘게 떨어진 점은 다음 자세(움직임 1.5 mm 아래)에도 안 닿으니 "안 닿음"(50)으로 둠
            f[k, c] = gap(x[c], k) - SQUEEZE / 2
        ks, js, ds_ = [], [], []
        for dr in (1, -1):
            g0, g1 = (f[:-1], f[1:]) if dr == 1 else (f[1:], f[:-1])
            k, j = np.nonzero((g0 > 0) & (g1 <= 0))
            ks, js, ds_ = ks + [k + (dr < 0)], js + [j], ds_ + [np.full(len(k), dr)]
        k, jf, dr = np.concatenate(ks), np.concatenate(js), np.concatenate(ds_)      # jf = f 의 열, j = 점 번호
        j, shut = J[jf], np.zeros(len(q), bool)
        shut[J] = (f <= 0).any(axis=0)
        if not len(k):
            return shut, []
        _, dt, cs = closing(k, k + dr, p[j], n[j], np.full(len(k), SQUEEZE))
        v = HAND * ds[np.minimum(k, k + dr)] / (np.maximum(f[k, jf] - f[k + dr, jf], 1e-9) + fric(cs) * dt)
        ang, hits, order = np.degrees(np.arccos(cs)), [], np.argsort(-v)
        for s0 in range(0, len(order), 300):
            I = order[s0:s0 + 300]
            if v[I[0]] <= max(out["F"], FLOOR):                                  # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못하므로 이 아래는 볼 것 없음
                break
            path = []
            for t, i in enumerate(I):                                              # 12 를 지나기 앞의 자세들(거꾸로)
                back = np.arange(k[i], -1, -1) if dr[i] == 1 else np.arange(k[i], n_)
                s_ = np.nonzero(f[back, jf[i]] <= 0)[0]
                back = back[:s_[0]] if len(s_) else back
                path.append(np.stack([np.full(len(back), t), back], 1))
            T_, B_ = np.concatenate(path).T
            pp, nn, dd = p[j[I[T_]]], n[j[I[T_]]], dr[I[T_]]
            lo, hi = np.full(len(T_), SQUEEZE), np.full(len(T_), FING_D)
            x, u = put(B_, pp, nn, 0 * lo), group(lambda v_, a_, b_: from_body(a, a_, b_, ps[v_])[1], B_, pp, nn)
            for _ in range(12):
                m = (lo + hi) / 2
                g = group(lambda v_, y: gap(y, v_), B_, x + m[:, None] / 2 * u) >= m / 2 - 1e-4
                lo, hi = np.where(g, m, lo), np.where(g, hi, m)
            op = lo > FING_D - 0.01
            x2 = (FING_D - hi) / (FING_D - SQUEEZE)
            use = (x2 > 1e-3) & (B_ + dd >= 0) & (B_ + dd < n_) & (B_ != k[I[T_]])
            step = np.full(len(T_), np.inf)
            if use.any():
                dn, dt, c_ = closing(B_[use], (B_ + dd)[use], pp[use], nn[use], lo[use])
                step[use] = np.where(dn > 1e-6, HAND * ds[np.minimum(B_, B_ + dd)[use]] / (x2[use] ** 2 * np.maximum(dn + fric(c_) * dt, 1e-9)), np.inf)
            for t, i in enumerate(I):
                w = np.nonzero(T_ == t)[0]
                o = np.nonzero(op[w])[0]
                if not len(o):
                    continue                                                       # 지름 16 이 들어간 적이 없음
                F = min(float(v[i]), float(step[w[:o[0] + 1]].min()))              # 마지막으로 들어갈 수 있던 자세부터
                if F <= out["F"]:
                    continue
                c12 = x[w[0]] + SQUEEZE / 2 * u[w[0]]
                why = "wide" if ang[i] > 90.0 else "cov" if any(gap_to(m, c12[None], ps[k[i]])[0] < SQUEEZE / 2 - 0.3 for m in K_ if m not in (a, b)) else None
                if why is None and not any(finger_in(x[y] + r * u[y], r, ps[B_[y]], b) for r in (7.5, 3.0) for y in w[o]):
                    why = "hid"
                if why:
                    out[why] = [out[why][0] + 1, max(out[why][1], F)]
                    continue
                out.update(F=F, pt=tuple(round(float(y), 1) for y in x[w[0]]), ang=round(float(ang[i]), 1), pose=ps[k[i]])
                hits.append(int(j[i]))
        return shut, hits
    q = R_.coarse(stride)
    shut, hits = look(q)
    out["n"] = int(shut.sum())
    # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레(높이 0.5, 기운 각 5도씩도)를 0.1 mm 마다 다시
    row = (np.roll(q[:, [0, 2, 3]], -1, axis=0) == q[:, [0, 2, 3]]).all(axis=1)
    edge = q[row & (shut != np.roll(shut, -1))]
    more = [R_.shift(edge, d) for d in range(1, stride)] if len(edge) else []
    for i in hits[-3:]:
        z0, z1 = fields()[a].L[int(q[i, 0])][:2]
        for dz in ((-1.0, -0.5, 0.0, 0.5, 1.0) if q[i, 3] == 0 else (0.0,)):
            for t in ((0.0,) if q[i, 3] == 0 else (-15.0, -10.0, -5.0, 0.0, 5.0, 10.0, 15.0)):
                s_ = np.repeat(q[i:i + 1], 2 * stride + 1, axis=0)
                s_[:, 2], s_[:, 3] = min(max(q[i, 2] + dz, z0 + 0.01), z1 - 0.01), q[i, 3] + t
                more.append(R_.shift(s_, np.arange(-stride, stride + 1)))
    if more:
        look(np.concatenate(more))
    return out


def ball_jobs():
    """짝마다 두 쪽 둘레: 도는 것과 받침틀은 도는 것의 한 바퀴를 1.5도마다, 도는 것끼리는 구동 베벨 0.6도마다 78도(이 셋이 지나가는 동안, 둘레 점은 한 바퀴 모두). 손이 간 거리는 위와 같음"""
    turn = {"U": 1 / RATIO_U, "L": 1 / RATIO_L, "P": 1.0}
    out = []
    for a, b in itertools.permutations(BALLS, 2):
        g = [q for q in (BALLS[a], BALLS[b]) if q != "F"]
        if len(g) == 1:
            drv = np.arange(0.0, 361.5, 1.5) * turn[g[0]]
        else:
            drv = np.arange(0.0, 78.1, 0.6)
        ps = [{"P": float(d), "U": gear_ang("U", float(d)), "L": gear_ang("L", float(d)), "F": 0.0} for d in drv]
        out.append((a, b, ps, np.abs(np.diff(drv)) * DEG * R_TRAVEL))
    return out


def pinch_ball(i, grow=0.0):
    """i 번째 짝(가에 댄 손가락을 나가 누름). grow: 누르는 몸을 그만큼 부풀림(출력 오차)"""
    j = ball_jobs()[i]
    return f"{j[0]}에 댄 손가락을 {j[1]} 쪽이 누름", pinch_pair(*j, grow=grow)


# ═════════════════ 입체 검사 ═════════════════
def board_slab():
    return bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return bx(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


@lru_cache(None)
def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "받침틀": frame_solid()}
    for i, p in enumerate(pegs()):
        st[f"받침틀 꼬치 {i + 1}"] = p
    return st


def pose(phi, keys=None):
    """구동 베벨을 phi 도 돌린 자세의 도는 부품들(기어는 이 사이 가운데)"""
    r = {}
    for k in keys or (*ROT_U, *ROT_L, *ROT_P):
        m = locals_()[k]
        r[k] = to_d(m, phi) if k in ROT_P else to_v(m, gear_ang("U" if k in ROT_U else "L", phi))
    return r


@lru_cache(None)
def overlap_scan():
    """도는 묶음마다 붙박이와 15도마다 한 바퀴, 도는 묶음끼리는 이 하나가 지나가는 동안 여덟 자세 + 열두 바퀴 동안 흩어진 서른 자세. 같은 묶음 안(끼운 꼬치 포함)은 한 번"""
    st, w, n = statics(), (0.0, ""), set()

    def see(a, m, b, q, at):
        nonlocal w
        n.add(frozenset((a, b)))
        v = ovl(m, q)
        if v > w[0]:
            w = (v, f"({a}·{b}, {at})")
    for q in range(0, 360, 15):
        for k, m in locals_().items():
            s = to_d(m, q) if k in ROT_P else to_v(m, q)
            for nm, o in st.items():
                see(k, s, nm, o, f"{q}도")
    grp = {k: g for g, ks in enumerate((ROT_U, ROT_L, ROT_P)) for k in ks}
    p0 = pose(0.0)
    for a, b in itertools.combinations(p0, 2):
        if grp[a] == grp[b]:
            see(a, p0[a], b, p0[b], "한 묶음")
    ks = list(st)
    for a, b in itertools.combinations(ks, 2):
        if "받침틀" in (a, b):                                                   # 뒤판에는 꼬치 구멍을 안 그려 두었으므로 무대·꼬치끼리는 빼고 받침틀과 만나는 것만
            see(a, st[a], b, st[b], "붙박이")
    for phi in [360.0 / NP * i / 8 for i in range(8)] + [143.7 * i for i in range(1, 31)]:
        p = pose(phi)
        for a, b in itertools.combinations(p, 2):
            if grp[a] != grp[b]:
                see(a, p[a], b, p[b], f"구동 {phi:.0f}도")
    return w, len(n)


@lru_cache(None)
def lean_scan():
    """구멍 틈만큼 옆으로 가고 기운 자세(세로축 두 겹이 갈 수 있는 끝 자세 모두 x 네 쪽, 구동 축 네 쪽)에서 이가 아닌 곳이 닿는지. 구멍에 막 닿기 직전(틈의 0.97)"""
    st, w, n, seen = statics(), (0.0, ""), 0, set()
    rows = np.array([(1, z, 0, 0) for z in (Z_S0, Z_SF)] + [(0, 0, 1, z) for z in (Z_R0, Z_R1)] + [(1, z, -1, -z) for z in (Z_LT, Z_ST)], float)
    pos = []
    for q in itertools.combinations(range(6), 4):
        if abs(np.linalg.det(rows[list(q)])) < 1e-9:
            continue
        for sg in itertools.product((CS, -CS), repeat=4):
            v = np.linalg.solve(rows[list(q)], sg)
            if np.abs(rows @ v).max() <= CS + 1e-9 and tuple(np.round(v, 5)) not in seen:
                seen.add(tuple(np.round(v, 5)))
                pos.append(0.97 * v)

    def lay(m, a, b, q):
        c = (XP, YP, ZC)
        s, t = (1, 0) if q == 0 else (0, 1)
        return tilt(tilt(m, 2, -b * s, c), 0, b * t, c).translate((a * s, 0, a * t))
    p = pose(0.0)
    for v in pos:
        for q in (0, 1):
            mv = {k: lay(p[k], *(v[2:] if k in ROT_U else v[:2]), q) for k in (*ROT_U, *ROT_L)}
            for k in ROT_L:                                                    # 안쪽 축은 가는 끝으로 서 있어 기울면 그 모서리로 들림
                mv[k] = mv[k].translate((0, R_TH_L * abs(v[1]), 0))
            mv["큰 베벨"] = mv["큰 베벨"].translate((0, R_TH_L * abs(v[1]) + R_SL * abs(v[3] - v[1]), 0))      # 작은 베벨 위에 얹혀 있으니 기울면 슬리브 아래 모서리가 닿아 그만큼 들림
            for k, m in mv.items():
                for nm, o in {**st, **({"큰 베벨": mv["큰 베벨"]} if k in ROT_L else {})}.items():
                    if nm.startswith("받침틀 꼬치"):
                        continue
                    n += 1
                    x = ovl(m, o)
                    w = max(w, (x, f"({k}·{nm})"))
    for u, v in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        for k in ROT_P:
            m = tilt(tilt(p[k], 2, 0.97 * u * TILT_D, C_D), 1, 0.97 * v * TILT_D, C_D)
            for nm, o in {**st, **{q: p[q] for q in ROT_L}}.items():
                if nm in ("작은 베벨",):
                    continue
                n += 1
                w = max(w, (ovl(m, o), f"({k}·{nm})"))
    return w, n, len(pos)


@lru_cache(None)
def finger():
    """손가락(지름 16 원기둥이 손잡이 꼬치 끝 15 mm 를 감쌈)과 다른 것 사이 가장 가까운 거리(5도마다), 손잡이 끝이 뒤판 앞으로 나온 거리"""
    f0 = cyl(FINGER_D / 2, W_TIP - FINGER_LEN, W_TIP, HR, 0.0, 48)
    st = {**statics(), **pose(0.0, (*ROT_U, *ROT_L))}
    best, fr = (99.0, "", 0), 0.0
    for q in range(0, 360, 5):
        m = to_d(f0, q)
        fr = max(fr, to_d(handle_local(), q).bounding_box()[5])
        for k, o in st.items():
            g = gap(m, o, 30.0)
            if g < best[0]:
                best = (g, k, q)
    return best, fr


def push_chain(bodies, start, d, fixed, eps=0.3):
    """start 부품들을 d 만큼 옮기면 부딪히는 부품도 같이 밀려 옮겨진다고 보고 이어 감. 고정된 것에 닿으면 (True, 막은 차례), 끝까지 안 닿으면 (False, 함께 빠지는 부품)"""
    seen, queue, parent = set(start), list(start), {}
    while queue:
        m = queue.pop(0)
        q = bodies[m].translate(d)
        for o in bodies:
            if o not in seen and ovl(q, bodies[o]) > eps:
                parent[o] = m
                seen.add(o)
                if o in fixed:
                    path = [o]
                    while path[-1] in parent:
                        path.append(parent[path[-1]])
                    return True, path[::-1]
                queue.append(o)
    return False, sorted(seen)


def _path_worst(moving, fixed, moves):
    w = (0.0, "")
    for t in moves:
        for mm in moving:
            q = mm.translate(t)
            for nm, f in fixed.items():
                v = ovl(q, f)
                if v > w[0]:
                    w = (v, f"{nm}, 옮김 ({t[0]:.0f}, {t[1]:.0f}, {t[2]:.0f})")
    return w


@lru_cache(None)
def assembly_path():
    st, p, out = dict(statics()), pose(0.0), {}
    o = lambda *v: [(0.0, float(a), float(b)) for a, b in v]   # noqa: E731
    out["받침틀을 앞에서 꼬치에"] = _path_worst([st["받침틀"]], {k: v for k, v in st.items() if k != "받침틀"}, [(0, 0, d) for d in (60, 40, 20, 10, 8, 6, 4, 2, 0)])
    dn = Z_ST - Z_R0 + 0.6                                                    # 슬리브 위 끝이 위 받침 아래로 지나갈 만큼 낮춤
    big = p["큰 베벨"]
    out["큰 베벨을 앞에서 낮게 넣어 슬리브를 위 받침에 올려 끼우기"] = _path_worst([big], st, o(*[(-dn, d) for d in range(80, -1, -2)], *[(-dn * i / 40, 0) for i in range(40, -1, -1)]))
    fx = {**st, "큰 베벨": big.translate((0, GAP_R * 0.7, 0))}                    # 큰 베벨은 위로 들어 붙잡고 있음
    sm = p["작은 베벨"]
    out["작은 베벨을 앞에서 큰 베벨 밑, 선반 위로"] = _path_worst([sm], fx, o(*[(0, d) for d in range(80, -1, -2)]))
    fx = {**st, "큰 베벨": big, "작은 베벨": sm}
    out["안쪽 축을 위에서 꽂기"] = _path_worst([p["안쪽 축"]], fx, o(*[(d, 0) for d in range(125, 3, -2)], (3, 0), (2, 0), (1, 0), (0, 0)))
    fx["안쪽 축"] = p["안쪽 축"]
    a = gear_ang("L", 0.0) * DEG
    d_ = np.array([math.sin(a), 0.0, math.cos(a)])                              # 가로 핀 방향
    out["가로 핀을 앞에서"] = _path_worst([p["가로 핀"]], fx, [tuple(d_ * q) for q in range(40, -1, -2)])
    fx["가로 핀"] = p["가로 핀"]
    out["구동 베벨을 바깥으로 비켜 앞에서 넣고, 안쪽으로 밀어 두 베벨에 물리기(두 베벨은 저절로 조금 돎)"] = roll_in(fx)
    fx["구동 베벨"] = p["구동 베벨"]
    out["끼움 고리를 앞에서 틈에"] = _path_worst([p["끼움 고리"]], fx, [(0, 0, float(q)) for q in range(40, -1, -2)])
    fx["끼움 고리"] = p["끼움 고리"]
    ax = AX_P
    out["크랭크 축을 오른쪽 아래에서 밀어 넣기"] = _path_worst([p["크랭크"]], fx, [tuple(ax * float(q)) for q in range(90, -1, -1)])
    fx["크랭크"] = p["크랭크"]
    out["멈춤 꼬치를 앞에서"] = _path_worst([p["멈춤 꼬치"]], fx, [(0, 0, float(q)) for q in range(40, -1, -2)])
    fx["멈춤 꼬치"] = p["멈춤 꼬치"]
    out["바늘을 머리에"] = _path_worst([p["바늘"]], fx, [tuple(d_ * q) for q in range(40, -1, -2)])
    out["손잡이를 바깥에서"] = _path_worst([p["손잡이"]], fx, [tuple(ax * float(q)) for q in range(30, -1, -2)])
    return out


def roll_in(fx):
    """구동 베벨을 구동 축 바깥쪽으로 비킨 채 앞에서 넣고, 축을 따라 안쪽으로 밀어 물림. 자리마다 두 베벨이 겹치지 않고 설 수 있는 각을 찾아 앞 자리의 각과 끊기지 않고 이어지는지 봄. 끊기면 겹침 9 로 돌려줌"""
    pin = pose(0.0, ("구동 베벨",))["구동 베벨"]
    way = [CO_T * AX_P + np.array([0.0, 0.0, d]) for d in np.arange(45.0, -0.1, -3.0)] + [e * AX_P for e in np.arange(CO_T - 0.5, -0.01, -0.5)]
    w = _path_worst([pin], {k: v for k, v in fx.items() if k not in ("큰 베벨", "작은 베벨", "가로 핀")}, [tuple(q) for q in way])
    n = 30
    for k in "UL":
        cand, reach = [to_v(teeth_of(k), gear_ang(k, 0.0) + i * 360.0 / TEETH[k][0] / n) for i in range(n)], None
        for q in way:
            m = pin.translate(tuple(q))
            free = {i for i in range(n) if ovl(cand[i], m) <= TOL_V}
            todo = list(free if reach is None else reach & free)
            reach = set(todo)
            while todo:
                i = todo.pop()
                for j in ((i + 1) % n, (i - 1) % n):
                    if j in free and j not in reach:
                        reach.add(j)
                        todo.append(j)
            if not reach:
                return 9.0, f"({TEETH[k][0]}개 이 기어, 옮김 {np.round(q, 1)} 에서 막힘)"
        if 0 not in reach:
            return 9.0, f"({TEETH[k][0]}개 이 기어가 다 물린 자세에 이르지 못함)"
    return w


def bridge_span(m, dz=0.4, tol=0.45):
    """층마다 아래 층 밖으로 나온(공중에 걸친) 부분의 가장 넓은 폭(mm)과 그 높이"""
    zt = m.bounding_box()[5]
    worst, at, prev, z = 0.0, 0.0, None, dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(12):
                    mid = (lo + hi) / 2
                    lo, hi = (lo, mid) if u.buffer(-mid).is_empty else (mid, hi)
                if 2 * lo + 2 * tol > worst:
                    worst, at = 2 * lo + 2 * tol, z
        prev = sl
        z += dz
    return worst, at


# ═════════════════ 부품 표 ═════════════════
_NOSUP = "(서포트 없이 뽑혀요)"
PARTS = [
    dict(file="200-frame.stl", label="받침틀(뒤판에 대는 판 + 위 받침 + 아래 선반 + 비스듬한 구동 받침 + 손가락 막이, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 대는 넓은 면을 출력판에 놓고 받침들이 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="200-big.stl", label="큰 베벨(이 24개, 속 빈 축과 한 몸)", count=1, make=big_print, pose="속 빈 축의 끝을 출력판에 놓고 이가 위로 가게 뽑아요" + _NOSUP),
    dict(file="200-small.stl", label="작은 베벨(이 14개, 안쪽 축에 끼워요)", count=1, make=small_print, pose="이의 좁은 끝을 출력판에 놓고 둥근 통이 위로 가게 뽑아요" + _NOSUP),
    dict(file="200-shaft.stl", label="안쪽 축(위에 넓은 머리)", count=1, make=shaft_print, pose="평평한 면을 출력판에 놓고 비스듬히 눕혀 뽑아요" + _NOSUP),
    dict(file="200-drive.stl", label="구동 베벨(이 14개, 육각 구멍)", count=1, make=pinion_print, pose="이의 좁은 끝을 출력판에 놓고 둥근 통이 위로 가게 뽑아요" + _NOSUP),
    dict(file="200-collar.stl", label="끼움 고리(구동 베벨 뒤의 틈을 메우는 둥근 고리)", count=1, make=collar_print, pose="넓은 면을 출력판에 놓고 뽑아요" + _NOSUP),
    dict(file="200-crank.stl", label="크랭크(구동 축과 한 몸, 손잡이 구멍 있음)", count=1, make=crank_print, pose="크랭크의 넓은 면을 출력판에 놓고 축이 위로 서게 뽑아요" + _NOSUP),
]
SKEWERS = [
    dict(len=PEG, count=len(PEG_HOLES), use="받침틀을 뒤판에 거는 꼬치", at=list(PEG_HOLES)),
    dict(len=XPIN, count=2, use="작은 베벨과 안쪽 축을 묶는 가로 핀 1개, 구동 베벨과 크랭크를 묶는 멈춤 꼬치 1개", at=[]),
    dict(len=HANDLE_SK, count=1, use="손잡이", at=[]),
    dict(len=PTR, count=1, use="안쪽 축이 도는 것을 보여 주는 바늘", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _sk_tot():
    t = {}
    for q in SKEWERS:
        t[q["len"]] = t.get(q["len"], 0) + q["count"]
    return t


# ═════════════════ 검사 ═════════════════
def row_place():
    m = {"큰 베벨 반각": (GU / DEG, 76.4), "작은 베벨 반각": (GL / DEG, 34.5), "구동 베벨 반각": (GP / DEG, 34.5), "구동 축 기울기": (DEL / DEG, 20.9)}
    ax = to_d(cyl(1.0, 0.0, 100.0)).bounding_box()                              # 실제로 놓인 구동 축의 기울기
    run, drop = ax[3] - ax[0], ax[4] - ax[1]
    # 지름 2 원기둥을 빼고 잰 기울기
    a = math.degrees(math.atan2(drop - 2 * _c, run - 2 * _s))
    ok = all(abs(v - w) < 0.06 for v, w in m.values()) and abs(a - DEL / DEG) < 0.05 and (NU, NL, NP) == (24, 14, 14) and abs(XP + 25) < 1e-9 and abs(YP - 87.5) < 1e-9 and abs(FACE / MOD - M_FACE / M_M) < 1e-9
    return K.row("원본과 같은 값: 잇수 24·14·14, 세 원뿔이 꼭짓점 하나를 함께 씀(그 자리도 모델과 같음), 원뿔 반각과 구동 축 기울기(놓인 입체로 잼), 이 폭과 모듈의 비", ok,
                 ", ".join(f"{k} {v:.1f}도(원본 {w})" for k, (v, w) in m.items()) + f", 놓인 구동 축 {a:.1f}도, 꼭짓점 ({XP:g}, {YP:g}). 기어 크기는 원본의 {SC / K.UNIT:g}배, 세로축은 뒤판 앞 {ZC:g} mm(원본 비율로는 {M_ZC * K.UNIT:.1f})")


@lru_cache(None)
def motion():
    """손잡이 열두 바퀴 동안 흩어진 자세에서 두 베벨이 실제 입체로 물려 있을 수 있는 각: 계산한 각에서 벗어난 최댓값, 가장 좁은 폭"""
    r = {}
    for k in "UL":
        w = [window(k, 360.0 * 12 * i / 24 + 11.3 * i) for i in range(25)]
        r[k] = (max(abs(a + b) / 2 for a, b in w), min(b - a for a, b in w), max(b - a for a, b in w)) if all(w) else (99.0, 0.0, 0.0)
    return r


def row_motion():
    r = motion()
    tu, tl = SG["U"] * 12 * RATIO_U, SG["L"] * 12 * RATIO_L
    ok = all(v[0] < 0.25 and v[1] > 0.5 for v in r.values()) and abs(tu + 7) < 1e-9 and abs(tl - 12) < 1e-9
    return K.row("손잡이 열두 바퀴에 큰 베벨 일곱 바퀴, 안쪽 축 열두 바퀴, 서로 반대로: 열두 바퀴에 걸친 스물다섯 자세에서 이 입체를 겹쳐 보아 두 베벨이 그 각에만 설 수 있음(어긋남이 쌓이지 않음)", ok,
                 f"속도 비 {RATIO_U:.3f}·{RATIO_L:.3f}(원본 14:24, 14:14). 이 사이 가운데에서 벗어난 각 큰 베벨 {r['U'][0]:.2f}도, 작은 베벨 {r['L'][0]:.2f}도, 헛도는 폭 {r['U'][1]:.1f}~{r['U'][2]:.1f}도, {r['L'][1]:.1f}~{r['L'][2]:.1f}도")


SLACK_TXT = (1, 5)                                # 학생 글에 적는 헛도는 각(도). 입체로 잰 값과 맞는지 row_mesh 가 봄


@lru_cache(None)
def slack():
    """손잡이로 잰 헛도는 각: (제자리 큰 것, 가장 빡빡할 때, 가장 헐거울 때)"""
    u, l_ = mesh_play("U"), mesh_play("L")
    v = [x / RATIO_U for x in u.values()] + [x / RATIO_L for x in l_.values()]
    return max(motion()["U"][2] / RATIO_U, motion()["L"][2] / RATIO_L), min(v), max(v)


def row_mesh():
    u, l_ = mesh_play("U"), mesh_play("L")
    a, b = min((v, k) for k, v in u.items()), min((v, k) for k, v in l_.items())
    cr = {k: (mesh_geo(k)[4] + mesh_geo(k)[5] - mesh_geo(k)[3]) / (math.pi * MOD * KM * math.cos(20 * DEG)) for k in "UL"}
    return K.row("구멍 틈만큼 놀거나 기울어도(큰 베벨 25가지, 작은 베벨 50가지 자세, 입체로 잼) 이가 끼지 않고 틈이 남으며, 앞 이가 떨어지기 전에 다음 이가 물림. 글에 적은 헛도는 각이 잰 값과 맞음", a[0] > 0.3 and b[0] > 0.3 and min(cr.values()) >= 1.0 and (max(1, round(slack()[1])), math.ceil(slack()[2])) == SLACK_TXT,
                 f"가장 빡빡할 때 남는 틈 큰 베벨 {a[0]:.2f}도({a[1]}), 작은 베벨 {b[0]:.2f}도({b[1]}). 물림률 {cr['U']:.2f}·{cr['L']:.2f}. 손잡이가 헛도는 각 제자리 {slack()[0]:.1f}도, 놀 때 {slack()[1]:.1f}~{slack()[2]:.1f}도")


def row_turn():
    t = {}
    for k in "UL":
        q = [got(f"turn_scan({k!r}, {i}, {h})") for i in range(3) for h in (0, 1)]
        t[k] = (sum(v[0] for v in q), *max(v[1:] for v in q))
    return K.row("한 바퀴 내내(0.5도마다) 세 베벨의 이가 안 겹침: 제자리와, 틈이 가장 좁은 놀음 자세 둘에서 큰 베벨과 작은 베벨 저마다. 따르는 베벨은 잇수 비대로만 돌림", all(v[1] <= TOL_V for v in t.values()),
                 ", ".join(f"{nm} {t[k][0]}자세 가운데 가장 큰 겹침 {t[k][1]:.4f} 세제곱밀리미터" + (f"({t[k][2]})" if t[k][1] > 0 else "") for k, nm in (("U", "큰 베벨"), ("L", "작은 베벨"))))


def row_hit():
    r = {q: body_hit(q) for q in (2.0, 2.5)}
    return K.row(f"도는 바늘이나 크랭크가 손가락을 치는 힘(161 번 방식): 1초 2바퀴에서 {PINCH_LIM:.1f} 뉴턴 아래, 2.5바퀴에서 잠깐 치는 힘의 한도 {2 * PINCH_LIM:.1f} 아래", r[2.0][1] <= PINCH_LIM and r[2.5][1] <= 2 * PINCH_LIM,
                 "; ".join(f"1초 {q:g}바퀴 움직임 에너지 {v[0]:.2f} 밀리줄, 치는 힘 {v[1]:.1f} 뉴턴" for q, v in r.items()) + ". 치고 나서 손잡이를 계속 10 뉴턴으로 밀 때 손가락을 미는 힘 " + ", ".join(f"{k} {f:.1f}" for k, f in r[2.0][2].items()) + " 뉴턴(맞은편에 막는 것이 없는 자리. 막는 것이 있는 자리는 끼임 검사에서 봄)")


def row_lock():
    lk = locks()
    k = min(lk, key=lk.get)
    return K.row(f"잠기기 시작하는 마찰 계수 {LOCK_NEED} 이상(모든 닿는 곳 같은 마찰, 이 하나만 닿을 때, 두 방향, 손잡이를 비스듬히·크랭크 가까이 밀 때 포함)", lk[k] >= LOCK_NEED,
                 f"가장 먼저 잠기는 것 {k} {lk[k]:.3f}. " + ", ".join(f"{q} {v:.2f}" for q, v in lk.items()) + "(4 는 그보다 큼)")


def row_hand():
    ld = {"큰 베벨 테": (1.0, 0.0), "바늘 끝": (0.0, 1.0)}
    h = {k: {m: hand_need(m, v) for m in MUS} for k, v in ld.items()}
    w = {m: hand_need(m, (0.0, 0.0)) for m in (0.5, 0.77)}
    er = []
    for k, tu, tl, want in (("U", 1.0, 0.0, RATIO_U), ("L", 0.0, 1.0, RATIO_L)):
        for r in (1, -1):
            n = outputs(tu, tl, 0.0, r, 1)
            er.append(abs(handle_force(n, 0.0, r, 0.4, W_FAR, (1, 0, 0), 1) * HR - want))
    # 가장 무거운 손잡이가 1초 2바퀴로 돌 때의 원심력이 굴대에 더하는 마찰
    mc = float(crank_local().volume()) / 1000 * PLA + math.pi * RS ** 2 * HANDLE_SK / 1000 * BAMBOO
    cen = mc * 1e-6 * HR * (2 * 2 * math.pi) ** 2
    fast = w[0.77] + 0.77 * cen * 2 * DS_R / HR
    top = max(v[0.5] for v in h.values())
    return K.row("손 10 뉴턴으로 넉넉히 돌아감: 부품 무게를 얹고 큰 베벨 테나 바늘 끝에 1 뉴턴 짐을 걸 때 마찰 0.5 에서 1.5배 이상, 짐 없이 1초 2바퀴로 돌릴 때 마찰 0.77 까지 1.1배 이상. 마찰 0 의 풀이가 일의 양과 맞음",
                 HAND / top >= 1.5 and fast <= HAND / 1.1 and max(er) < 1e-6,
                 "; ".join(f"{k}에 짐: " + ", ".join(f"마찰 {m:g} 에서 {f:.1f}" for m, f in v.items()) for k, v in h.items()) + f" 뉴턴(여유 {HAND / top:.2f}배). 짐 없이 마찰 0.5 에서 {w[0.5]:.1f}, 0.77 에서 {w[0.77]:.1f}, 1초 2바퀴에서 {fast:.1f} 뉴턴. 일의 양과 어긋나는 값 {max(er):.1e}")


def row_overlap():
    w, n = overlap_scan()
    return K.row("부품끼리 겹침 0.01 세제곱밀리미터 이하: 붙박이와는 15도마다 한 바퀴, 도는 것끼리는 이 하나가 지나가는 여덟 자세와 열두 바퀴에 흩어진 서른 자세, 쌍마다 따로", w[0] <= TOL_V, f"{n}쌍 가운데 가장 큰 겹침 {w[0]:.4f} {w[1]}")


def row_lean():
    w, n, p = lean_scan()
    lm = lean()[1]
    return K.row("구멍 틈만큼 옆으로 가고 기울어도 이가 아닌 곳이 안 걸림(세로축 두 겹이 갈 수 있는 끝 자세 모두, 구동 축 네 쪽, 입체를 실제로 기울임)", w[0] <= TOL_V,
                 f"세로축 끝 자세 {p}가지, {n}쌍 가운데 가장 큰 겹침 {w[0]:.4f} {w[1]}. 기우는 각 안쪽 축 {lm[0] / DEG:.2f}, 속 빈 축 {lm[1] / DEG:.2f}, 구동 축 {TILT_D / DEG:.2f}도")


def row_keep():
    """손으로 당기거나 밀어도 안 빠짐"""
    st = {k: v for k, v in statics().items() if "꼬치" not in k}
    grp = {"큰 베벨": ["큰 베벨"], "작은 베벨": ["작은 베벨"], "안쪽 축": ["안쪽 축", "가로 핀", "바늘"], "구동 베벨": ["구동 베벨"], "끼움 고리": ["끼움 고리"], "크랭크": ["크랭크", "멈춤 꼬치", "손잡이"]}
    free, longest, n = [], [], 0
    for phi in (0.0, 97.0):
        al = {**pose(phi), **st}
        for k, g in grp.items():
            for d in DIRS:
                ok, path = False, []
                for q in (1.0, 2.0, 3.0, 4.0, 6.0, 8.0):
                    ok, path = push_chain(al, g, tuple(float(v) * q for v in d), set(st))
                    if ok:
                        break
                n += 1
                if not ok:
                    free.append(f"{k} 방향 {np.round(d, 1)} {phi:.0f}도: {path}")
                elif len(path) > len(longest):
                    longest = path
    return K.row("손으로 어느 쪽으로 당기거나 밀어도 안 빠짐: 부품마다 26 방향으로 조금씩 8 mm 까지 옮기고, 부딪힌 부품도 함께 밀리게 했을 때 끝내 받침틀·뒤판·바닥판에 막힘(걸리는 부피 0.3 세제곱밀리미터 넘게, 두 자세)", not free,
                 f"{n}가지 모두 막힘. 가장 길게 이어진 것: {', '.join(longest)}" if not free else f"안 막힌 것 {len(free)}: {free[:4]}")


def row_reverse():
    f = [ovl(a, b) for p in (-10.0, -47.0, -133.0, -250.0) for q in [pose(p, ("큰 베벨", "작은 베벨", "구동 베벨"))] for a, b in itertools.combinations(q.values(), 2)]
    h = {r: outputs(1.0, 1.0, 0.5, r, 0) for r in (1, -1)}
    d = max(abs(a - b) for a, b in zip(h[1], h[-1]))
    return K.row("거꾸로 돌려도 똑같이 됨: 두 베벨이 저마다 반대로 돌고 겹침이 없으며 드는 힘도 같음", max(f) <= TOL_V and d < 1e-6, f"거꾸로 돌린 네 자세의 겹침 {max(f):.4f} 세제곱밀리미터, 이를 누르는 힘 차이 {d:.1e} 뉴턴")


def row_handle():
    (g, nm, q), fr = finger()
    play = CS + (W_TIP - (W_P0 + W_P1) / 2) * math.tan(TILT_D)
    front = max(fr, ZC + PTR / 2, ZC + math.hypot(XPIN / 2, PIN_X + RS), ZC + COT / 2)
    return K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 손가락(지름 16 원기둥이 꼬치 끝 15 mm 를 감쌈)이 한 바퀴 내내 다른 부품·뒤판에서 {FING_NEED:g} mm 이상, 구동 축이 놀고 기울어도 12 mm 이상. 꼬치 끝이 모두 뒤판 앞 60 mm 안",
                 HR >= 18 and H_DEPTH >= 8 and g >= FING_NEED - 1e-6 and g - play >= 12.0 and front <= 60.0,
                 f"가장 가까운 것 {nm} {g:.2f} mm({q}도), 놀고 기울면 {g - play:.2f} mm. 꼬치가 가장 앞으로 나온 자리 {front:.1f} mm")


GROWS = (0.0, 0.3, -0.3)


def row_pinch():
    p = {g: got(f"pinch({g})") for g in GROWS}
    bad = [f"{k}({g:+g})" for g, (q, _) in p.items() for k, v in q.items() if v["F"] >= PINCH_LIM]
    top = {g: max(((v["F"], k, v["ang"]) for k, v in q.items()), default=(0.0, "없음", 0.0)) for g, (q, _) in p.items()}
    return K.row(f"손가락이 끼는 틈(평면): 손가락(16)이 들어갈 만큼 열렸다가 12 mm 로 닫히는 모든 자리에서 누르는 힘이 {PINCH_LIM:.1f} 뉴턴 아래(손 10 뉴턴, 둘레 1 mm 마다, 위험한 곳은 0.1 mm 마다, 세로축과 구동 축에 직각인 면 열다섯과 두 물림). 도는 부품이 0.3 mm 크거나 작게 뽑혀도", not bad,
                 "닫히는 자리: " + ", ".join(f"{k} {v['F']:.1f}" for k, v in p[0.0][0].items()) + " 뉴턴. 그 밖에는 닫히는 자리가 없음. " + ", ".join(f"{g:+g} mm 일 때 가장 센 곳 {f:.1f}({k}, 벌어진 각 {a:.0f}도)" for g, (f, k, a) in top.items() if g) + (f". 넘는 곳 {bad}" if bad else ""))


def row_ball():
    p = {g: {k: v for k, v in [got(f"pinch_ball({i}, {g})") for i in range(12)]} for g in GROWS}
    top = {g: max((v["F"], k, v["ang"], v["pt"]) for k, v in q.items()) for g, q in p.items()}
    c = {w: (sum(v[w][0] for v in p[0.0].values()), max(v[w][1] for v in p[0.0].values())) for w in ("wide", "cov", "hid")}
    return K.row(f"손가락이 끼는 틈(입체): 실제 이 모양 그대로인 네 몸의 둘레 1 mm 마다(위험한 곳은 0.1 mm) 손가락 끝을 공으로 대고, 받침틀과는 한 바퀴를, 베벨끼리는 이 셋이 지나가는 동안을 보아 누르는 힘이 {PINCH_LIM:.1f} 뉴턴 아래. 누르는 부품이 0.3 mm 크거나 작게 뽑혀도", all(t[0] < PINCH_LIM for t in top.values()),
                 f"{FLOOR:g} 뉴턴을 넘는 짝: " + (", ".join(f"{k} {v['F']:.1f}({'제 크기' if not g else f'{g:+g} mm'}, 벌어진 각 {v['ang']:.0f}도, 자리 {v['pt']})" for g, q in p.items() for k, v in q.items() if v["F"] > 0) or "없음")
                 + f". 뺀 자리: 벌어진 각이 90도를 넘음 {c['wide'][0]}곳(가장 큰 값 {c['wide'][1]:.1f}), 다른 몸이 먼저 누름 {c['cov'][0]}곳({c['cov'][1]:.1f}), 지름 6 끝도 못 들어감 {c['hid'][0]}곳({c['hid'][1]:.1f}). 큰 베벨 뒤의 틈은 울타리가 {FEN_G:g} mm 로 막음")


def row_stress():
    st = stresses()
    bad = [k for k, v in st.items() if v[0] > v[1]]
    hm = max(q[-1] for q in load_cases())
    return K.row(f"응력(제곱밀리미터당 뉴턴): 손이 닿는 여덟 자리를 10 뉴턴으로 26 방향, 다른 자리 하나를 50 뉴턴까지 붙잡는 모든 짝(가장 큰 붙잡는 힘 {hm:.0f} 뉴턴), 마찰 0·0.2·0.3·0.5, 두 방향, 1초 2바퀴에서 갑자기 붙잡아 이가 부딪힐 때. 모든 부품이 벽 4겹과 위아래 층만 힘을 받고 속은 비었다고 봄. 한도: 층 사이 9.09, 층과 나란히 13.6, 꼬치 31.8", not bad,
                 ", ".join(f"{k} {v[0]:.1f}/{v[1]:.1f}({v[2]})" for k, v in st.items()) + f". 이뿌리는 두께 {min(tooth(k)[0] for k in 'ULP'):.1f}~{max(tooth(k)[0] for k in 'ULP'):.1f} (두 쪽 벽 4겹은 3.2, 넘는 만큼은 속이 비었다고 봄)" + (f". 넘는 곳 {bad}" if bad else ""))


def row_peg():
    (k, (t, why)), per = peg_worst()
    return K.row(f"받침틀 꼬치가 안 뽑힘(134 번 방식): 손 10 뉴턴 26 방향을 손이 닿는 자리마다, 다른 자리를 붙잡고 밀 때도, 꼬치 하나의 뽑는 힘 {PEG_LIM:.1f} 뉴턴 아래", t < PEG_LIM, f"가장 큰 것 {t:.1f}({why}). " + ", ".join(f"{q} {v[0]:.1f}" for q, v in per.items()) + " 뉴턴")


def row_path():
    ap = assembly_path()
    return K.row("조립 순서가 입체 경로로 됨(그때 있는 부품과 겹침 0.01 이하)", all(v[0] <= TOL_V for v in ap.values()), ", ".join(f"{k} {v[0]:.3f}{v[1] if v[0] > TOL_V else ''}" for k, v in ap.items()))


def row_wall():
    hx = (HEX + 2 * HEXG) / math.sqrt(3)
    rr, rp_ = PIN_X + RF, PIN_C + RF
    w = {"속 빈 축": R_SL - R_BO, "작은 베벨 통": HUB_L - R_S - KGAP, "가로 핀 구멍 바깥": HUB_L - rr, "가로 핀 구멍 아래": Z_XP - RF - Z_LB, "작은 베벨 이뿌리(좁은 끝)": RRL * ST - 0.3 - R_S - KGAP, "안쪽 축(핀 홈 옆)": PIN_X - RF + R_S, "머리의 바늘 구멍 위아래": HEAD_L / 2 - RF,
         "머리의 바늘 구멍 앞": 99.0, "구동 베벨 통": P_HUB - hx, "멈춤 꼬치 구멍 바깥": P_HUB - rp_, "멈춤 꼬치 구멍 뒤": W_B - W_CT - RF, "육각 구멍 바닥": W_X0 - W_PT, "구동 베벨 이뿌리(좁은 끝)": RRP * W_X0 / (WRP + OFF_P) - hx, "끼움 고리": R_TH_P - 0.0 - DS_R - CS + (CO_R - R_TH_P) * 1.0,
         "크랭크 손잡이 구멍 바닥": CR_T - H_DEPTH, "크랭크 손잡이 구멍 둘레": 2.8, "위 받침 옆벽": ARM_HX - R_SL - CS, "선반 구멍 옆벽": ARM_HX - R_S - CS, "선반 바닥": SH_FL, "구동 받침 위아래": BO_H - DS_R - CS, "받침틀 판": PL_T, "꼬치 구멍 앞 살": PB_T - PEG_DEPTH, "꼬치 둘레": PB_R - RF, "큰 베벨 테": RIM, "울타리 가장 얇은 곳": ZC - RTU - FEN_G}
    del w["머리의 바늘 구멍 앞"]
    w |= {"안쪽 축 속 구멍 위": R_S - BO_SY - BO_S - 0.8, "안쪽 축 속 구멍 옆": R_S - BO_S, "안쪽 축 속 구멍 아래": HB + BO_SY - BO_S, "구동 축 속 구멍 둘레": DS_R - BO_C2, "육각 속 구멍 둘레": HEX / 2 - BO_C2, "멈춤 꼬치 홈과 속 구멍 사이": PIN_C - RF - BO_C1, "가로 핀 홈과 속 구멍 사이": Z_BO - Z_XP - RF}
    th, secs_ = 1.9, {}
    yz = lambda m, y: K.D.man_slice(m.rotate((90, 0, 0)), y)   # noqa: E731
    for q in (0.0, 7.5):
        secs_[f"큰 베벨 {q:g}도"] = yz(big_local().rotate((0, 0, q)), 0.0)
    for q in (0.0, 360 / 28):
        secs_[f"작은 베벨 {q:.0f}도"], secs_[f"구동 베벨 {q:.0f}도"] = yz(small_local().rotate((0, 0, q)), 0.0), yz(pinion_local().rotate((0, 0, q)), 0.0)
    secs_["안쪽 축 세로"], secs_["안쪽 축 핀 홈"] = yz(shaft_local(), 0.0), K.D.man_slice(shaft_local(), Z_XP)
    secs_["작은 베벨 통 가로"], secs_["구동 베벨 통 가로"] = K.D.man_slice(small_local(), Z_XP), K.D.man_slice(pinion_local(), W_CT)
    secs_["울타리"], secs_["손가락 막이 위"], secs_["손가락 막이 아래"] = fence_plan(), *guards()
    secs_["위 받침 치마"] = K.D.man_slice(to_v_inv(frame_solid()), Z_R0 - 1.5)
    secs_["크랭크"], secs_["크랭크 축 홈"], secs_["받침틀 판"] = crank_plan(), K.D.man_slice(crank_local(), W_CT), back_plan()
    fr = to_v_inv(frame_solid())
    secs_["위 받침"], secs_["선반"] = K.D.man_slice(fr, Z_R0 + 9), K.D.man_slice(fr, Z_SF - 3)
    thin = {k: K.D.thin_area(g.simplify(0.01), th) for k, g in secs_.items()}
    bad = {k: round(v, 2) for k, v in thin.items() if v > 0.6}
    return K.row("살 두께 2 mm 이상(치수로, 그리고 입체를 자른 단면으로)", min(w.values()) >= K.MIN_WALL - 1e-6 and not bad, ", ".join(f"{k} {v:.1f}" for k, v in w.items()) + f" mm. 입체를 자른 단면 {len(secs_)}곳에서 1.9 mm 보다 얇은 곳 가장 넓어도 {max(thin.values()):.2f} 제곱밀리미터" + (f". 얇은 곳 {bad}" if bad else ""))


def rows_stl():
    ms = [(p["label"].split("(")[0], p["make"]()) for p in PARTS]
    wt = {k: _watertight(m) for k, m in ms}
    bb = {k: m.bounding_box() for k, m in ms}
    r1 = K.row("STL 이 물샐틈없음(저장했다 다시 읽어 봄), 한 덩어리, 출력판 안, 바닥 높이 0",
               all(wt.values()) and all(len(m.decompose()) == 1 for _, m in ms) and all(max(b[3] - b[0], b[4] - b[1], b[5]) <= K.BED - 6 and abs(b[2]) < 1e-6 for b in bb.values()),
               ", ".join(f"{k} {'예' if v else '아니오'}({bb[k][3] - bb[k][0]:.0f}, {bb[k][4] - bb[k][1]:.0f}, 높이 {bb[k][5]:.0f})" for k, v in wt.items()))
    br = {k: bridge_span(m) for k, m in ms}
    r2 = K.row("서포트 없이 뽑힘: 0.4 mm 층마다 아래 층 밖으로 나온 부분의 폭이 10 mm 이하", all(v[0] <= 10.0 for v in br.values()), ", ".join(f"{k} {v[0]:.1f}(높이 {v[1]:.0f})" for k, v in br.items()) + " mm")
    return [r1, r2]


# 오래 걸리는 셈을 따로 도는 파이썬 여럿에 나눠 맡김(셈 자체는 같음). 꼬치 굵기는 환경 변수로 그대로 넘어감
JOBS = [("row_mesh()",), *((f"turn_scan({k!r}, {i}, {h})",) for k in "UL" for i in range(3) for h in (0, 1)), ("row_motion()",), ("row_stress()", "row_peg()", "row_hit()"), ("row_keep()",), ("row_hand()", "row_lock()"), ("row_overlap()", "row_lean()"), ("row_path()",)]
JOBS += [(f"pinch({g})",) for g in GROWS]
BALL_JOBS = [(f"pinch_ball({i}, {g})",) for i in range(12) for g in GROWS]
_GOT = {}


def got(q):
    """나눠 맡긴 셈의 결과. 없으면 여기서 셈"""
    if q not in _GOT:
        _GOT[q] = eval(q)                                                       # JOBS 에 적힌 이 파일의 함수 이름뿐
    return _GOT[q]


def run_jobs():
    """코어 수만큼만 한꺼번에 돌림(오래 걸리는 것부터). 공 셈이 나눠 쓸 거리 표 넷을 맨 먼저 만듦"""
    with tempfile.TemporaryDirectory() as d, ThreadPoolExecutor(os.cpu_count() or 8) as ex:
        env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "N200_FIELDS": d}

        def go(j):
            for wait in (30, 60, 0):                                                  # 붐벼서 메모리가 모자라 멈춘 것만 쉬었다 다시(셈은 같음)
                q = subprocess.run([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env)
                if not q.returncode or b"MemoryError" not in q.stderr:
                    break
                time.sleep(wait)
            if q.returncode:
                raise RuntimeError(f"셈이 멈춤: {j}\n" + q.stderr.decode("utf-8", "replace")[-2000:])
            return pickle.loads(q.stdout)
        tab = [ex.submit(go, (f"save_field({k!r})",)) for k in BALLS]
        first = [ex.submit(go, j) for j in JOBS]
        for q in tab:
            q.result()
        for q in [ex.submit(go, j) for j in BALL_JOBS] + first:
            _GOT.update(q.result())


def check():
    run_jobs()
    rows = [row_place()] + [got(f"row_{q}()") for q in ("motion", "mesh")] + [row_turn()] + [got(f"row_{q}()") for q in ("lock", "hand", "overlap", "lean", "keep")] + [row_reverse(), row_handle(), row_pinch(), row_ball()]
    rows += [got(f"row_{q}()") for q in ("hit", "stress", "peg", "path")] + [row_wall()] + rows_stl()
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 받침틀 꼬치 끝은 판 속, 자르기 글의 길이·개수가 표와 같음", cut == sorted(_sk_tot().items()) and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and PEG - SK_BACK < PB_T, ", ".join(f"{a} mm {b}개" for a, b in cut)))
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    bad = [q for q in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "MPa", "뉴턴") if any(q in t for t in texts)]
    rows.append(K.row("학생 글에 기호나 힘의 단위 이름이 없음, 단계 5~9개", not bad and 5 <= len(GUIDE["steps"]) <= 9, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 안내 글 ═════════════════
_CUT = ", ".join(f"{a} mm {b}개" for a, b in sorted(_sk_tot().items(), reverse=True))
_ST = [
    f"꼬치를 잘라요. {_CUT}예요. 자른 끝은 사포로 다듬어요.",
    f"{PEG} mm 꼬치 일곱을 뒤판 {', '.join(PEG_HOLES)} 구멍에 끝까지 꼭 끼워요. 받침틀(뒤판에 대는 판에 받침이 달린 부품)의 뒷면 구멍 일곱을 이 꼬치에 맞춰 앞에서 끼워요. 판이 뒤판에 닿게 밀어요.",
    "큰 베벨(원뿔 모양이라 비스듬한 축끼리 물리는 기어)을 이가 아래로 가게 들어요. 앞에서 위 받침 밑으로 넣고, 속 빈 축을 받침 구멍에 아래에서 끼워 끝까지 올려요. 한 손으로 계속 들고 있어요. 다른 손으로 작은 베벨을 이가 위로 가게 선반 위에 밀어 넣어요. 이제 큰 베벨을 놓으면 작은 베벨 위에 얹혀요.",
    f"안쪽 축을 평평한 면이 앞을 보게 들고, 큰 베벨의 속 빈 축에 위에서 꽂아요. 작은 베벨을 돌려 구멍의 평평한 쪽도 앞을 보게 맞추면 바닥까지 내려가요. {XPIN} mm 꼬치를 작은 베벨 통 오른쪽 구멍에 앞에서 밀어 넣어요. 이 가로 핀이 안쪽 축과 작은 베벨을 묶어요.",
    "구동 베벨(손잡이가 돌리는 기어)을 이가 왼쪽 위를 보게 들어요. 비스듬한 받침 판에 바짝 붙여 앞에서 넣고, 왼쪽 위로 밀어 두 베벨의 이에 함께 물려요. 이가 안 맞으면 두 베벨을 조금씩 돌려요. 구동 베벨과 받침 판 사이에 생긴 틈에 끼움 고리를 앞에서 넣어요. 고리의 도드라진 쪽이 받침 판을 봐요.",
    f"크랭크(손잡이를 다는 팔)의 긴 축을 오른쪽 아래에서 받침 구멍 둘과 끼움 고리에 꿰어요. 구동 베벨의 육각 구멍에 끝까지 꽂아요. 축 옆의 홈이 구동 베벨 통의 꼬치 구멍과 맞게 돌려 꽂아요. {COT} mm 꼬치를 그 구멍에 밀어 넣어요. 이 멈춤 꼬치가 크랭크와 구동 베벨을 묶어요.",
    f"{PTR} mm 꼬치를 안쪽 축 머리의 구멍에 꿰어 양 끝이 똑같이 나오게 해요. 안쪽 축이 도는 것을 보여 주는 바늘이에요. {HANDLE_SK} mm 꼬치를 크랭크 바깥 면의 구멍에 바닥까지 꽂아요. 손잡이예요. 꽂힌 깊이는 {H_DEPTH:g} mm 예요.",
    "손잡이를 천천히 돌려요. 큰 베벨의 홈과 맨 위의 바늘을 함께 봐요. 둘은 서로 반대로 돌고, 바늘이 더 빨라요. 손잡이를 열두 바퀴 돌리면 바늘도 열두 바퀴, 큰 베벨은 일곱 바퀴 돌아요. 거꾸로 돌리면 둘 다 거꾸로 돌아요. "
    "1초에 두 바퀴보다 빨리 돌리지 않아요. 이가 맞물리는 곳에는 손가락을 대지 않아요.",
]
GUIDE = dict(
    principle="바퀴 하나를 돌려 한 줄로 선 두 축을 서로 다른 빠르기로 돌리는 장치예요. 비스듬한 구동 베벨 하나가 위의 큰 베벨과 아래의 작은 베벨에 늘 함께 물려 있어요. 베벨 기어는 원뿔 모양이라 비스듬히 만나는 축끼리도 물려 돌아요. "
              "세로축은 두 겹이에요. 바깥 겹은 속이 빈 축으로 큰 베벨과 한 몸이고, 그 속을 지나는 안쪽 축은 작은 베벨에 묶여 있어요. 두 겹은 따로 돌아요. "
              "구동 베벨은 이가 14개예요. 작은 베벨도 14개라 손잡이와 똑같은 빠르기로 돌고, 큰 베벨은 24개라 손잡이의 0.58배로 느리게 돌아요. 구동 베벨의 위쪽 이는 큰 베벨을, 아래쪽 이는 작은 베벨을 밀어요. 위쪽 이와 아래쪽 이는 서로 반대로 움직이니까 두 축도 서로 반대로 돌아요.",
    steps=_ST,
    ask=["큰 베벨과 작은 베벨이 한 축에 단단히 붙어 있다면 손잡이가 돌아갈까요? 왜 축을 두 겹으로 했을까요?",
         "큰 베벨의 이를 28개로 바꾸면, 손잡이를 열두 바퀴 돌릴 때 몇 바퀴 돌까요?",
         "두 축을 같은 방향으로 돌리고 싶다면 기어를 어디에 하나 더 넣으면 될까요?"],
    simplify=[
        f"기어를 {SC / K.UNIT:g}배로 키웠어요: 뽑은 이가 튼튼하고 속 빈 축 안에 안쪽 축이 들어가게, 3D 모델의 비율로 볼 때 큰 베벨 지름을 {NU * M_M * K.UNIT:.0f} mm 에서 {NU * MOD:.0f} mm 로 했어요. 잇수 24개, 14개, 14개와 기어의 기운 각, 구동 축이 기운 각({DEL / DEG:.0f}도), 세 원뿔의 꼭짓점이 한 점에 모이는 것은 모델과 똑같아요.",
        f"이의 모양을 조금 바꿨어요: 껄끄러운 플라스틱끼리도 부드럽게 돌게, 맞물리는 선 위로 솟은 이의 높이를 구동 베벨은 모델의 {AD_P:g}배로 높이고 큰 베벨과 작은 베벨은 {AD_G:g}배로 낮췄어요. 잇수가 같으니 빠르기의 비는 그대로예요.",
        f"큰 베벨 뒤를 원뿔로 채웠어요: 3D 모델의 큰 베벨은 납작한 판에 속 빈 축이 달려 있어요. 이 모형은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 속 빈 축과 한 몸으로 뽑으려고 뒤를 비스듬히 채웠어요. 이의 안쪽도 원뿔로 채웠어요. 세 베벨이 모이는 자리에 손가락이 들어가지 않게 하려는 거예요. 뒤쪽 원뿔에 파인 홈은 도는 것을 보려고 넣은 표시예요. 모델의 노란 표지를 대신해요.",
        "속 빈 축의 위 끝이 받침과 나란해요: 3D 모델은 속 빈 축이 받침 위로 더 올라와 있어요. 이 모형은 거기를 손으로 붙잡고 억지로 돌리면 받침이 뽑힐 수 있어서 받침 윗면에 맞춰 끝냈어요. 안쪽 축은 모델처럼 그 위로 나와 있어요.",
        "안쪽 축에 바늘을 달았어요: 3D 모델은 안쪽 축 아래 끝에 노란 표지가 있어요. 이 모형은 아래 끝이 선반 속에 서 있어서, 잘 보이는 위 끝에 꼬치 바늘을 달았어요.",
        f"받침을 하나로 합쳤어요: 책 그림에는 받침이 없어요. 3D 모델에 보태 그린 받침 넷을 받침틀 하나로 모아 뒤판에 걸어요. 세로축은 뒤판 앞 {ZC:g} mm 에 있어요. 손잡이를 잡은 손가락이 뒤판에 닿지 않게 하려고 모델의 비율({M_ZC * K.UNIT:.0f} mm)보다 앞으로 냈어요. 큰 베벨은 바닥판 앞끝보다 {ZC + RTU - 63:.0f} mm 쯤 앞으로 나와요. 바닥판보다 {YP + WTU * ST - K.BASE_TOP:.0f} mm 넘게 높은 곳이라 책상에 걸리지 않아요.",
        f"손가락 막이를 더했어요: 3D 모델에는 없어요. 받침틀에서 솟은 벽과 기둥이 큰 베벨의 뒤쪽, 그리고 베벨들이 물리는 곳의 바깥쪽을 메워요. 도는 부품과는 {GRD_G:g} mm 쯤 떨어져 있어서 닿지 않아요.",
        "끼움 고리를 더했어요: 구동 베벨은 바깥으로 비켜 넣은 다음 안쪽으로 밀어야 두 베벨에 물려요. 밀고 나면 뒤에 틈이 생기는데, 이 고리가 틈을 메워 이가 벗어나지 않게 해요.",
        "바퀴 대신 크랭크로 돌려요: 3D 모델은 구동 축 끝에 둥근 손잡이 바퀴가 있어요. 이 모형은 손가락으로 돌리기 쉽게 크랭크와 꼬치 손잡이를 달았어요.",
        f"헛도는 양이 있어요: 이 사이에 틈이 있어서 손잡이를 거꾸로 돌리기 시작할 때 {SLACK_TXT[0]}도에서 {SLACK_TXT[1]}도쯤 헛돌아요. 틈이 없으면 뻑뻑해서 안 돌아요.",
    ],
    note="모두 서포트 없이 뽑아요. 일곱 부품 모두 벽(바깥 테두리)은 4겹, 채움(속을 채우는 비율)은 15퍼센트로 해요. 안쪽 축과 크랭크의 축 속에는 가는 구멍이 있어요. 구멍 둘레에도 벽이 생겨 축이 더 튼튼해지니 비워 둬요. 두 베벨과 크랭크는 바닥에 닿는 곳이 작으니 브림(바닥 둘레에 붙는 얇은 테두리)을 켜고, 다 뽑으면 깨끗이 떼어 내요. "
         "축이 뻑뻑하면 축을 사포로 다듬어요. 안쪽 축은 속 빈 축 안에서 저절로 미끄러질 만큼 헐거워야 해요. 꼬치 일곱은 꼭 끼게 꽂아요. 헐거우면 받침틀이 앞으로 기울어요.",
)


# ═════════════════ 그림 ═════════════════
C_FR, C_BIG, C_SM = ("#d3f0da", "#15803d"), ("#cfe5ff", "#1d4ed8"), ("#e9d5ff", "#7e22ce")
C_PN, C_CR, C_CO, C_SK = ("#fed7aa", "#c2410c"), ("#fde68a", "#a16207"), ("#99e6dc", "#0f766e"), ("#d9b47a", "#6b4f2a")
COL = {"큰 베벨": C_BIG, "작은 베벨": C_SM, "안쪽 축": ("#f5c6e6", "#a21caf"), "구동 베벨": C_PN, "끼움 고리": C_CO, "크랭크": C_CR, "받침틀": C_FR, "가로 핀": C_SK, "바늘": C_SK, "멈춤 꼬치": C_SK, "손잡이": C_SK}


@lru_cache(None)
def _front():
    d = {k: K.D.man_project(m) for k, m in pose(0.0).items()}
    d["받침틀"] = unary_union([back_plan(), *_arms(), *guards()])
    return d


def _arms():
    """앞으로 나온 받침들(앞에서 본 모양): 위 받침, 선반, 구동 받침 판 둘과 잇는 판"""
    g = [box(XP - ARM_HX, YP + Z_R0, XP + ARM_HX, YP + Z_R1), box(XP - ARM_HX, YP + Z_SB, XP + ARM_HX, YP + Z_SF)]
    return g + [Polygon([dpt(u, w) for w, u in q.exterior.coords]) for q in (box(W_P0, -BO_H, W_P0 + BO_T, BO_H), box(W_P1 - BO_T, -BO_H, W_P1, BO_H), box(W_P0 + BO_T, -BO_H, W_P1 - BO_T, -BO_H + 3.6))]


def draw_assembly():
    f = K.Fig(1290, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 세로축 가운데를 자른 모습(오른쪽)", "h", "start", px=True)
    d, sc, oy = _front(), 3.5, 640
    f.at(370, oy, sc)
    f.board(cols=("C", "R"), rows=(1, 15), labels=False)
    for k in ("받침틀", "안쪽 축", "큰 베벨", "작은 베벨", "크랭크", "끼움 고리", "구동 베벨", "손잡이", "바늘", "가로 핀", "멈춤 꼬치"):
        f.path(d[k], *COL[k], 1.1)
    for g in _arms():
        f.path(g, *C_FR, 1.1)
    for g in guards():
        f.path(g, *C_FR, 1.1)
    px, py = dpt(HR, W_TIP)
    cx, cy = dpt(0.0, W_END)
    f.label(XP + 6, YP + Z_PT, 22, YP + Z_PT + 6, "바늘(안쪽 축과 함께 돌아요)", "start")
    f.label(XP - ARM_HX, YP + Z_R0 + 14, -62, YP + Z_R0 + 34, "위 받침", "end")
    f.label(XP - 20, YP + Z_RIM + 3, -86, YP + 22, "큰 베벨", "end")
    f.label(XP - 14, YP - 20, -86, YP - 14, "작은 베벨", "end")
    f.label(XP - 10, YP + Z_SB + 6, -86, YP + Z_SB - 12, "선반", "end")
    f.label(XP + 44, YP + Z_FT - 5, 44, YP + 34, "손가락 막이", "start")
    f.label(XP + 24, YP - 40, 60, YP - 64, "손가락 막이", "start")
    f.label(*dpt(13.0, 24.0), 22, YP + 46, "구동 베벨", "start")
    f.label(*dpt(7.0, W_B + 3), 44, YP + 22, "끼움 고리", "start")
    f.label(*dpt(HR - 4, W_CR + 7), 84, YP + 10, "크랭크", "start")
    f.label(px - 2, py, 90, py + 8, "손잡이", "start")
    f.arc_arrow(XP, YP + Z_SHO - 4, 17.0, 200, 340)
    f.arc_arrow(XP, YP + Z_H1 + 1, 13.0, 160, 20)
    # 자른 모습
    f.at(1135, oy, 3.5)
    cut = box(XP - 36, 20, XP + 34, 170)
    p = {k: K.D.man_slice(m, ZC).intersection(cut) for k, m in {**pose(0.0), "받침틀": frame_solid()}.items()}
    p["받침틀"] = unary_union([g for g in p["받침틀"].geoms if g.area > 30.0])      # 그림 끝에 걸린 손가락 막이 조각은 그리지 않음
    for k in ("받침틀", "큰 베벨", "작은 베벨", "안쪽 축", "구동 베벨", "가로 핀", "바늘"):
        if not p[k].is_empty:
            f.path(p[k], *COL[k], 1.1)
    f.label(XP, YP + 24, XP - 52, YP + 34, "안쪽 축", "end")
    f.label(XP - R_BO - 1.2, YP + 2, XP - 52, YP + 8, "속 빈 축", "end")
    f.label(XP - 12, YP + Z_RIM + 2, XP - 52, YP + Z_RIM + 10, "큰 베벨", "end")
    f.label(XP - 10, YP - 30, XP - 52, YP - 26, "작은 베벨", "end")
    f.label(XP, YP + Z_S0 + 4, XP - 52, YP + Z_S0 - 4, "선반 구멍에 선 끝", "end")
    ls = ["파랑 = 큰 베벨과 속 빈 축(느림), 보라·분홍 = 작은 베벨과 안쪽 축(빠름)", "주황 = 구동 베벨, 노랑 = 크랭크, 청록 = 끼움 고리, 초록 = 받침틀, 갈색 = 꼬치",
          f"받침틀은 {', '.join(PEG_HOLES)} 구멍의 {PEG} mm 꼬치 일곱에 걸려요(판 뒤에 숨어 있어요).", "화살표: 바늘과 큰 베벨은 서로 반대로 돌아요."]
    for i, t in enumerate(ls):
        f.text(20, oy + 32 + 22 * i, t, "t", "start", px=True)
    f.h = oy + 32 + 22 * len(ls) + 6
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    """부품 일곱 칸과 꼬치 자르기 표"""
    f = K.Fig(1040, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(하나씩)와 꼬치 자르기 표", "h", "start", px=True)
    side, cw, ch = (1, 2, 4, 6), 252, 262
    for i, part in enumerate(PARTS):
        cx, cy = 20 + (i % 4) * cw, 48 + (i // 4) * ch
        f.text(cx, cy + 16, f"{chr(0x2460 + i)} {part['label'].split('(')[0].strip()} {part['count']}개", "t", "start", px=True)
        solid = part["make"]()
        poly = K.D.man_project(solid.rotate((-90, 0, 0))) if i in side else K.D.man_plan(solid)
        x0, y0, x1, y1 = poly.bounds
        sc = min(3.0, 205 / (x1 - x0), 190 / (y1 - y0))
        f.at(cx + 118 - (x0 + x1) / 2 * sc, cy + 124 + (y0 + y1) / 2 * sc, sc)
        f.printed(poly, 0.95)
        b = solid.bounding_box()
        f.text(cx + 118, cy + 238, f"가로 {b[3] - b[0]:.0f}, 세로 {b[4] - b[1]:.0f}, 높이 {b[5] - b[2]:.0f} mm({'옆에서' if i in side else '위에서'} 본 모습)", "s", "middle", px=True)
    y = 48 + 2 * ch + 16
    f.text(20, y, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치)", "h", "start", px=True)
    for q in SKEWERS:
        y += 24
        f.text(20, y, f"{q['len']} mm {q['count']}개{': ' + ', '.join(q['at']) + ' 구멍' if q['at'] else ''} — {q['use']}", "t", "start", px=True)
    y += 24
    f.text(20, y, "멈춤 고리: 없어요. 더 살 것: 없어요.", "t", "start", px=True)
    f.h = y + 20
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    d, S = _front(), GUIDE["steps"]
    fr, g2 = d["받침틀"], [d["작은 베벨"], d["큰 베벨"]]
    g3, g4, g5, g6 = [d["안쪽 축"], d["가로 핀"]], [d["구동 베벨"], d["끼움 고리"]], [d["크랭크"], d["멈춤 꼬치"]], [d["바늘"], d["손잡이"]]
    ax = lambda w, u=16.0: dpt(u, w)   # noqa: E731
    steps = [
        dict(cap=S[0]),
        dict(cap=S[1], new=[fr], sk=list(PEG_HOLES), stack=[("뒤판", K.BOARD_T, "board"), ("받침틀 판", PB_T, "new")], stack_title="꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞). 꼬치 끝은 판 속에 숨어요"),
        dict(cap=S[2], new=g2, old=[fr], arrows=[(XP - 38, YP - 2, XP - 38, YP + 22)]),
        dict(cap=S[3], new=g3, old=[fr] + g2, arrows=[(XP + 16, YP + Z_H1 + 14, XP + 16, YP + Z_H1 - 4)]),
        dict(cap=S[4], new=g4, old=[fr] + g2 + g3, arrows=[(*ax(56.0, 26.0), *ax(40.0, 26.0))]),
        dict(cap=S[5], new=g5, old=[fr] + g2 + g3 + g4, arrows=[(*ax(118.0, 14.0), *ax(102.0, 14.0))]),
        dict(cap=S[6], new=g6, old=[fr] + g2 + g3 + g4 + g5, arrows=[(*ax(130.0, 24.0), *ax(114.0, 24.0))]),
        dict(cap=S[7], old=[fr] + g2 + g3 + g4 + g5 + g6, spin=[(XP, YP + Z_SHO - 4, 18.0, 200, 340), (XP, YP + Z_H1 + 1, 14.0, 160, 20)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("C", "T"), rows=(1, 15), per_row=4, pw=300,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 있는 것, 갈색 점 = 이번에 뒤판에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    T, p = GUIDE["steps"], pose(0.0)
    pr = lambda file, k: dict(kind="print", file=file, solid=p[k])   # noqa: E731
    sk = lambda n, k: dict(kind="skewer", len=n, solid=p[k])   # noqa: E731
    return dict(
        turn=0,
        view=dict(az=-24, el=14, zoom=1.15),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="skewer", len=PEG, at=h, solid=q) for q, h in zip(pegs(), PEG_HOLES)] + [dict(kind="print", file="200-frame.stl", solid=frame_solid())]),
            dict(text=T[2], add=[pr("200-big.stl", "큰 베벨"), pr("200-small.stl", "작은 베벨")]),
            dict(text=T[3], add=[pr("200-shaft.stl", "안쪽 축"), sk(XPIN, "가로 핀")]),
            dict(text=T[4], add=[pr("200-drive.stl", "구동 베벨"), pr("200-collar.stl", "끼움 고리")]),
            dict(text=T[5], add=[pr("200-crank.stl", "크랭크"), sk(COT, "멈춤 꼬치")]),
            dict(text=T[6], add=[sk(PTR, "바늘"), sk(HANDLE_SK, "손잡이")]),
            dict(text=T[7], add=[]),
        ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    import time as _t
    _r, _t0 = {}, _t.time()
    for _q in sys.argv[2:]:
        _r[_q] = eval(_q)
        if os.environ.get("N200_TIME"):
            print(_q, round(_t.time() - _t0, 1), file=sys.stderr)
    sys.stdout.buffer.write(pickle.dumps(_r))
