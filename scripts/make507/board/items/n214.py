# 214 멈추개 변형 1 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m214.ts(kit/k214.ts), 설계표 docs/mm507-sheets/214.md.
# 원문: 멈추개의 다른 변형. 212 와 견주면 쉽게 알 수 있음.
#
# 서로 물린 두 기어(이 12 : 10) 앞면에 손가락이 하나씩. 잇수가 달라 한 바퀴마다 72도씩 엇갈리다가 다섯 바퀴에 한 번 마주쳐 걸림. 왼쪽 기어를 손으로 돌림(감기·풀기), 오른쪽은 따라 돎.
# 원본 비율·크기 그대로: 모델 1 단위 = 50 mm, 모듈 6.5, 축 사이 71.5, 손가락 끝까지의 길이, 오른쪽 손가락이 붙은 각(왼쪽 손가락 각 t 일 때 468 - 1.2 t).
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 바퀴 로컬: 원점 = 자기 축, 손가락이 +x, z 는 그대로.
# 왼쪽 바퀴: 손가락이 이 하나의 바로 위라서 기어·손가락·손잡이를 한 몸으로 서포트 없이 뽑음. 오른쪽: 손가락이 이 사이 홈 위(원본과 같은 자리)라서 따로 뽑아 네모 축에 끼움(원본의 네모 축).
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))      # 나눠 맡긴 셈으로 혼자 돌 때 core 를 찾게
import core as K  # noqa: E402

NO = 214
NAME = "멈추개 변형 1"
MODEL = "m214"
DEG = math.pi / 180

# ═════════════════ 원본 값(모델 단위 × 50) ═════════════════
UNIT = 50.0
MOD, ZL, ZR = 0.13 * UNIT, 12, 10
CD = MOD * (ZL + ZR) / 2                          # 71.5
RPL, RPR = MOD * ZL / 2, MOD * ZR / 2             # 39, 32.5
RATIO = ZL / ZR
BETA0 = 126.0 + 342.0                             # 오른쪽 손가락의 각 = 468 - 1.2 t
TURNS0 = (1405.70 + 325.70) / 360                 # 설계표: 두 멈춤 사이 4.81 바퀴
OUT_L, OUT_R = (0.93 + 0.02) * UNIT, (0.85 + 0.02) * UNIT          # 손가락 끝까지 47.5, 43.5
TIP_W, TIP_C = 4.0, 0.8                           # 손가락 끝의 반 폭, 모서리 둥글림
FACE_L, FACE_R = 35.0, 42.0                       # 끝 양옆을 비스듬히 깎은 각(도): 멈출 때 두 면이 서로 나란히, 다가오는 쪽을 똑바로 마주 봄(그래서 미는 힘이 가장 작음)
L_L, L_R = OUT_L - TIP_W * math.tan(FACE_L * DEG), OUT_R - TIP_W * math.tan(FACE_R * DEG)      # 깎은 면이 시작하는 자리(축에서)
R0L, R0R = 0.17 * UNIT, 0.15 * UNIT               # 손가락 큰 쪽 반지름 8.5, 7.5
STEM_W, SLOPE = 1.6, 0.7                          # 오른쪽 손가락 막대의 가장 가는 반 폭, 머리로 넓어지는 기울기
N_R, SIG_R = 54.5, 12.8                            # 오른쪽 손가락이 멈춤에서 받는 힘(기어 테를 50 N 으로 밀 때, 마찰 몫까지)과 어디서나 고르게 걸릴 굽힘
BL = 0.73                                         # 이 두께에서 뺀 양(기어마다): 두 기어가 한쪽 0.3 mm 씩 통통하게 뽑혀도 돌게
R_H = 18.2                                        # 손잡이가 축에서 떨어진 거리
HAN_R = 6.0

# ═════════════════ 자리 ═════════════════
XL, XR, YC = -CD / 2, CD / 2, 85.0
# 받침 꼬치 자리는 「멈춤에 댄 채 50 뉴턴」과 「앞으로 50 뉴턴」에서 꼬치 하나가 받는 힘이 한도 안이면서 가장 고르게 퍼진 것(위아래 짝 넷)
H_AN = ("D6", "D9", "E5", "E10", "J4", "J11", "Q5", "Q10", "R6", "R9")
CLR, PIN_GAP = 0.15, 0.2
Z_PL = 7.0
Z_G0, GW = 8.0, 7.0                               # 기어 뒷면, 두께
Z_G1 = Z_G0 + GW                                  # 기어 앞면 15
GAP_F = 1.8                                       # 손가락 뒷면과 남의 기어 앞면 사이
T_F = 17
Z_F0, Z_F1 = Z_G1 + GAP_F, Z_G1 + GAP_F + T_F     # 손가락의 뒷면과 앞면 높이
Z_SL = Z_G1 + 3.0                                 # 왼쪽 손가락 밑면의 비탈이 끝나는 높이
INSET = 2.5                                       # 왼쪽 손가락 밑면이 이 위에서 안으로 들어간 양(비탈은 45도보다 가파름)
LOW_X, LOW_Z = 33.5, 29.4                         # 오른쪽 손가락 앞면은 축에서 33.5 mm 부터 끝(높이 29.4)까지 비스듬히 낮아짐: 손잡이를 쥔 손가락이 닿지 않게
ROD_R = K.SKEWER_D / 2
# 왼쪽
PL_B, PL_R = 8.2, 7.4                              # 기둥 뒤쪽(뿌리), 앞쪽
Z_PS = 17.0                                       # 기둥이 가늘어지기 시작하는 높이
SHO_L = 10.4                                      # 턱
Z_L1 = 33.6                                       # 왼쪽 기둥 끝
GRV_R = PL_R - 2.0                                # 기둥의 둥근 홈 바닥 반지름
X_LOCK, Z_LOCK = GRV_R + 0.2 + ROD_R, 27.8        # 잠금 꼬치(기둥 홈에 걸림). 앞쪽 끝 가까이라서 기둥이 가장 많이 휘는 뿌리에서 멂
CORE_L, CORE_G = PL_B - 3.2, GRV_R - 3.2          # 왼쪽 기둥 속 구멍의 반지름(뿌리 쪽, 홈 자리): 살이 3.2 mm 라 벽 4겹이 안팎에서 만나 꽉 참
FWD_L = 0.25                                      # 왼쪽 바퀴가 앞으로 놀 수 있는 거리(잠금 꼬치가 홈의 45도 앞벽에 닿을 때까지)
Z_GT = Z_LOCK + ROD_R * math.sqrt(2) - (X_LOCK - GRV_R) + FWD_L     # 홈의 앞벽이 시작하는 높이
BORE_LB, BORE_L = PL_B + CLR, PL_R + CLR
HUB_L = BORE_LB + 2.35
Z_LOBE = Z_L1 + 0.3 + (BORE_L - 0.5) + 2.2        # 손잡이 덩이의 앞면(구멍 끝은 45도 원뿔, 그 앞은 막힘)
Z_HAN = Z_LOBE + 15.0
SK_LOCK, SK_X, SK_AN = 15, 25, 15
# 오른쪽
PR_B, PR_F, SHO_R = 7.6, 6.9, 10.0                 # 기둥 뒤쪽·앞쪽, 턱
BORE_B, BORE_F = PR_B + CLR, PR_F + CLR
CORE_RB, CORE_RF = PR_B - 3.2, PR_F - 3.2           # 오른쪽 기둥 속 구멍의 반지름: 왼쪽처럼 살이 3.2 mm 라 꽉 참
Z_STEP = Z_G1 - 0.5                               # 구멍이 좁아지기 시작하는 높이
SQ, SQ_C, SQ_CLR = 9.2, 4.7, 0.1                 # 네모 축 반 폭, 모서리 둥글림, 틈
Z_SQ = Z_F1
BOSS_R = 13.3                                     # 네모 축 밑의 둥근 턱
COL_R = 13.5                                      # 오른쪽 손가락의 대롱 바깥
Z_COL = Z_F1 + 0.2
QZ = Z_COL + PIN_GAP + ROD_R
PO_TOP = QZ + K.FIT_D / 2 * math.sqrt(2) + 2.1
PLT_L, PLT_R = OUT_L + 1.0, OUT_R + 1.0           # 받침 판: 도는 것보다 늘 넓어서 판 가장자리에서 닫히는 틈이 없음
WALL, SKIN = 1.6, 1.2                             # 벽 4겹, 위아래 면: 강도 셈은 이것만(속 채움은 안 믿음)
SK_BACK = -8.0
TIP = 60.0

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
MUS = (0.2, 0.3, 0.5)
FING_D, FING_L, FING_NEED = 16.0, 15.0, 13.2
TOL_V = 0.01
RHO, E_PLA = 1.25e-6, 2500.0                      # kg / 세제곱 mm(속까지 꽉 찬 것), 탄성


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def tf(m, rows):
    return m.transform([list(map(float, r)) for r in rows])


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def cyl_x(y, z, x0, x1, r, n=64):
    return tf(mf.Manifold.cylinder(x1 - x0, r, r, n), [[0, 0, 1, x0], [1, 0, 0, y], [0, 1, 0, z]])


def x_prism(g, x0, x1):
    """(y, z) 평면 모양을 x 방향으로 민 입체"""
    return tf(K.prism(g, x0, x1), [[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]])


def tear(r, c=(0.0, 0.0)):
    """둘째 축 + 쪽이 뾰족한 눈물 모양(옆으로 뚫는 구멍을 서포트 없이)"""
    k = r * math.sqrt(0.5)
    rr = r / math.cos(math.pi / 256)
    return affinity.translate(unary_union([Point(0, 0).buffer(rr, 64), Polygon([(-k, k), (0, r * math.sqrt(2)), (k, k)])]), *c)


def revolve(pts, n=192):
    return mf.Manifold.revolve(K.CM.cross_section(orient(Polygon(pts))), n)


def _bb_hit(a, b, gap=0.0):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[i] <= q[i + 3] + gap and q[i] <= p[i + 3] + gap for i in range(3))


def hit(a, b):
    return vol(a ^ b) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


# ═════════════════ 평면 모양 ═════════════════
def tip2d(out, face):
    """손가락 끝: 양옆을 비스듬히 깎은 뭉툭한 쐐기(뾰족한 끝이 축에서 out)"""
    top = out + TIP_C * (1 / math.cos(face * DEG) - 1)
    b = top - TIP_W * math.tan(face * DEG)
    return Polygon([(top, 0), (b, TIP_W), (b - 3, TIP_W), (b - 3, -TIP_W), (b, -TIP_W)]).buffer(-TIP_C, 32).buffer(TIP_C, 32)


@lru_cache(None)
def gear2d(left):
    """왼쪽: 이가 +x(손가락 쪽)에, 오른쪽: 이 사이 홈이 +x 에(원본과 같음)"""
    g = K.CM.involute_gear(ZL if left else ZR, MOD, s=math.pi * MOD / 2 - BL)
    return g if left else affinity.rotate(g, 180.0 / ZR, origin=(0, 0))


@lru_cache(None)
def finger2d(left):
    """왼쪽은 원본의 눈물방울. 오른쪽은 끝으로 갈수록 휨이 고르게 걸리도록 좁아지는 볼록한 모양(가운데가 원본보다 가늘어, 기어 이와의 사이에 낀 손가락에 힘이 적게 걸리고 부딪힐 때 조금 휘어 받아 줌)"""
    if left:
        return circ(R0L).union(tip2d(OUT_L, FACE_L)).convex_hull
    xs = np.linspace(COL_R, L_R - 1.0, 80)
    lo, hi = np.full(80, 1.0), np.full(80, 12.0)
    for _ in range(30):                                   # 벽과 위아래 면만으로 어디서나 굽힘이 SIG_R 이 되는 반 폭
        h = (lo + hi) / 2
        ok = np.array([shell_box(2 * q, T_F)[0] for q in h]) * SIG_R >= N_R * (OUT_R - xs)
        lo, hi = np.where(ok, lo, h), np.where(ok, h, hi)
    xs, h = np.append(0.0, xs), np.append(hi[0], hi)
    h = np.maximum(np.maximum(h, STEM_W), TIP_W - SLOPE * np.maximum(L_R - 3.0 - xs, 0.0))      # 가는 막대 끝에 넓은 머리(비스듬히 넓어짐)
    return unary_union([Polygon([*zip(xs, h), *zip(xs[::-1], -h[::-1])]), tip2d(OUT_R, FACE_R), circ(R0R)])


def lobe2d():
    """왼쪽 바퀴의 가운데 덩이: 허브와 손잡이를 잇는 볼록한 덩이(손잡이는 손가락의 반대쪽 = 원본)"""
    return circ(HUB_L).union(circ(HAN_R + 0.1, (-R_H, 0.0))).convex_hull


def lock_hole():
    """잠금 꼬치 구멍의 옆모습(가로 = 손가락 쪽, 세로 = 앞): 동그란 구멍에서 기둥 구멍 쪽만 터서 얇은 살이 안 남게. 천장은 45도 비탈"""
    r = e = K.FIT_D / 2
    k = r * math.sqrt(0.5)
    return affinity.translate(unary_union([circ(r, n=64), Polygon([(-k, k), (e, 2 * k + e), (e, -r), (0, -r)])]), -X_LOCK, Z_LOCK)


def square2d(grow=0.0):
    return box(-SQ + SQ_C, -SQ + SQ_C, SQ - SQ_C, SQ - SQ_C).buffer(SQ_C + grow, 32)


@lru_cache(None)
def plate2d():
    return circ(PLT_L, (XL, YC), 128).union(circ(PLT_R, (XR, YC), 128))


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def left_local():
    """왼쪽 기어 + 손가락 + 손잡이(한 몸). 손가락 밑면은 제 이 위에 붙어 있고, 이 밖으로 나온 끝은 45도 비탈"""
    f, zs = finger2d(True), Z_SL
    low = f.intersection(gear2d(True).buffer(-0.1)).intersection(f.buffer(-INSET))          # 이 위에 다 얹히게 둘레를 고르게 안으로 들임
    core = f.intersection(circ(RPL - 1.25 * MOD - 0.3))
    m = K.prism(gear2d(True), Z_G0, Z_G1) + mf.Manifold.batch_hull([K.prism(low, Z_G1 - 0.5, Z_G1), K.prism(f, zs, zs + 0.1)]) + K.prism(core, Z_G1 - 0.5, zs + 0.1) + K.prism(f, zs, Z_F1)
    m = m + K.prism(lobe2d(), Z_G1 - 0.5, Z_LOBE) + _cyl(HAN_R, Z_LOBE - 1, Z_HAN - 0.8, -R_H, 0, 96) + mf.Manifold.cylinder(0.8, HAN_R, HAN_R - 0.8, 96).translate((-R_H, 0, Z_HAN - 0.8))
    b = Z_L1 + 0.3
    m = m - revolve([(0, Z_G0 - 1), (BORE_LB, Z_G0 - 1), (BORE_LB, Z_PS + 0.2), (BORE_L, Z_PS + 0.2 + BORE_LB - BORE_L), (BORE_L, b), (0.5, b + BORE_L - 0.5), (0, b + BORE_L - 0.5)])
    return m - tf(K.prism(lock_hole(), -15, 15), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])


def lock_local():
    return tf(mf.Manifold.cylinder(SK_LOCK, ROD_R, ROD_R, 48), [[1, 0, 0, -X_LOCK], [0, 0, 1, -SK_LOCK / 2], [0, 1, 0, Z_LOCK]])


@lru_cache(None)
def right_local():
    """오른쪽 기어 + 둥근 턱 + 네모 축"""
    m = K.prism(gear2d(False), Z_G0, Z_G1) + _cyl(BOSS_R, Z_G1 - 0.5, Z_F0, n=128) + K.prism(square2d(), Z_F0 - 0.5, Z_SQ)
    d = BORE_B - BORE_F
    return m - revolve([(0, Z_G0 - 1), (BORE_B, Z_G0 - 1), (BORE_B, Z_STEP), (BORE_F, Z_STEP + d), (BORE_F, Z_SQ + 1), (0, Z_SQ + 1)])


@lru_cache(None)
def rfin_local():
    """오른쪽 손가락 + 네모 구멍 대롱"""
    m = K.prism(finger2d(False), Z_F0, Z_F1) + _cyl(COL_R, Z_F0, Z_COL, n=128)
    k = (Z_F1 - LOW_Z) / (OUT_R - LOW_X)
    top = tf(K.prism(Polygon([(LOW_X - 1, Z_F1 + k), (OUT_R + 3, Z_F1 - k * (OUT_R + 3 - LOW_X)), (OUT_R + 3, Z_F1 + 1), (LOW_X - 1, Z_F1 + 1)]), -15, 15), [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]])
    return m - K.prism(square2d(SQ_CLR), Z_F0 - 1, Z_COL + 1) - top


@lru_cache(None)
def base_asm():
    m = K.prism(plate2d(), 0, Z_PL)
    z0, z1 = Z_LOCK - ROD_R - PIN_GAP, Z_GT
    d = PL_R - GRV_R
    m = m + revolve([(0, 0), (SHO_L, 0), (SHO_L, Z_G0), (PL_B, Z_G0), (PL_B, Z_PS), (PL_R, Z_PS + PL_B - PL_R), (PL_R, z0), (GRV_R, z0), (GRV_R, z1), (PL_R, z1 + d), (PL_R, Z_L1 - 0.6), (PL_R - 0.6, Z_L1), (0, Z_L1)]).translate((XL, YC, 0))
    zc = z0 - 1.0 - (CORE_L - CORE_G)                         # 속 구멍이 좁아지기 시작하는 높이(45도)
    m = m - revolve([(0, -1), (CORE_L, -1), (CORE_L, zc), (CORE_G, zc + CORE_L - CORE_G), (CORE_G, Z_L1 + 1), (0, Z_L1 + 1)]).translate((XL, YC, 0))
    e = PR_B - PR_F
    m = m + revolve([(0, 0), (SHO_R, 0), (SHO_R, Z_G0), (PR_B, Z_G0), (PR_B, Z_STEP - 0.2), (PR_F, Z_STEP - 0.2 + e), (PR_F, PO_TOP), (0, PO_TOP)]).translate((XR, YC, 0))
    zr = Z_STEP - 0.2 - 1.0                                   # 오른쪽 속 구멍이 좁아지기 시작하는 높이(45도)
    m = m - revolve([(0, -1), (CORE_RB, -1), (CORE_RB, zr), (CORE_RF, zr + CORE_RB - CORE_RF), (CORE_RF, PO_TOP + 1), (0, PO_TOP + 1)]).translate((XR, YC, 0))
    m = m - x_prism(tear(K.FIT_D / 2, (YC, QZ)), XR - 12, XR + 12)
    for h in H_AN:
        m = m - _cyl(K.FIT_D / 2, -1, Z_PL + 0.5, *K.hole(h))
    return m


def left_print():
    return left_local().translate((0, 0, -Z_G0))


def right_print():
    return right_local().translate((0, 0, -Z_G0))


def rfin_print():
    return rfin_local().translate((0, 0, -Z_F0))


def base_print():
    b = base_asm().bounding_box()
    return base_asm().translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0))


def right_ang(t):
    return BETA0 - RATIO * t


def put_l(m, t, dx=0.0, dy=0.0, dz=0.0):
    """t = 왼쪽 손가락의 각(도, 시계 반대 방향 +)"""
    return m.rotate((0, 0, t)).translate((XL + dx, YC + dy, dz))


def put_r(m, t, d=0.0, dx=0.0, dy=0.0, dz=0.0):
    return m.rotate((0, 0, right_ang(t) + d)).translate((XR + dx, YC + dy, dz))


@lru_cache(None)
def statics():
    b0, b1 = K.BOARD_X
    board = mf.Manifold.cube((b1 - b0, K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((b0, K.BOARD_Y[0], -K.BOARD_T))
    for h in H_AN:
        board = board - _cyl(K.FIT_D / 2, -7, 1, *K.hole(h))
    d = {"받침": base_asm(), "뒤판": board, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)) - board}
    for i, h in enumerate(H_AN):
        d[f"받침 꼬치 {i + 1}"] = _cyl(ROD_R, SK_BACK, SK_BACK + SK_AN, *K.hole(h), 32)
    d["가로 꼬치"] = cyl_x(YC, QZ, XR - SK_X / 2, XR + SK_X / 2, ROD_R, 32)
    return d


def movers(t):
    return {"왼쪽 바퀴": put_l(left_local(), t), "잠금 꼬치": put_l(lock_local(), t), "오른쪽 기어": put_r(right_local(), t), "오른쪽 손가락": put_r(rfin_local(), t)}


def all_solids(t):
    return {**statics(), **movers(t)}


# ═════════════════ 멈춤(두 손가락이 마주치는 각과 자리) ═════════════════
def at2(g, a, x=0.0):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), x, 0.0)


def stop_at(sg, d=0.0, cd=CD, grow=0.0):
    """왼쪽 손가락을 가운데 자세(540도)에서 sg 쪽(1 감기, -1 풀기)으로 돌려 처음 닿는 각. d = 오른쪽 손가락이 제자리에서 틀어진 각(도), cd = 축 사이"""
    fl, fr = (finger2d(True), finger2d(False)) if not grow else (finger2d(True).buffer(grow), finger2d(False).buffer(grow))
    gap = lambda t: at2(fl, t).distance(at2(fr, right_ang(t) + d, cd))   # noqa: E731
    fast = (OUT_L + RATIO * OUT_R) * DEG                      # 1도에 다가올 수 있는 가장 큰 거리: 그보다 가까울 때까지 건너뛰어도 닿는 자리를 놓치지 않음
    t = 540.0
    while (g := gap(t)) > 1e-4:
        t += sg * g / fast
        if abs(t - 540.0) > 1500:
            return None
    return t


@lru_cache(None)
def touch(sg, d=0.0, cd=CD):
    """멈춤 자리의 (각, 닿는 점(왼쪽 축 기준), 왼쪽에서 오른쪽으로 미는 방향, 왼쪽 바퀴 1 라디안에 다가오는 거리, 스치는 거리)"""
    t = stop_at(sg, d, cd)
    s = t - 0.05 * sg
    p, q = shapely.get_coordinates(shapely.shortest_line(at2(finger2d(True), s), at2(finger2d(False), right_ang(s) + d, cd)))
    n, c = (q - p) / np.linalg.norm(q - p), (p + q) / 2
    v = sg * (np.array([-c[1], c[0]]) + RATIO * np.array([-c[1], c[0] - cd]))
    vn = float(v @ n)
    return t, c, n, vn, float(np.linalg.norm(v - vn * n))


@lru_cache(None)
def slack_deg():
    """오른쪽 손가락이 제자리에서 틀어질 수 있는 가장 큰 각(도, 한쪽): (축이 제자리일 때 이 사이 틈, 축이 벌어졌을 때 이 사이 틈, 네모 축 헐거움). 모두 실제 입체로 잼"""
    def swing(m, o, turn):
        out = []
        for s in (1, -1):
            lo, hi = 0.0, 6.0
            for _ in range(14):
                q = (lo + hi) / 2
                lo, hi = (q, hi) if hit(turn(m, s * q), o) < 1e-4 else (lo, q)
            out.append(lo)
        return max(out)
    gl, gr = K.prism(gear2d(True), Z_G0, Z_G1), K.prism(gear2d(False), Z_G0, Z_G1)
    near = max(swing(gr, put_l(gl, t), lambda m, a: put_r(m, t, a)) for t in (0.0, 7.0, 15.0, 22.0))
    far = max(swing(gr, put_l(gl, t), lambda m, a: put_r(m, t, a, dx=2 * CLR)) for t in (0.0, 7.0, 15.0, 22.0))
    return near, far, swing(rfin_local(), right_local(), lambda m, a: m.rotate((0, 0, a)))


@lru_cache(None)
def stop_range():
    """틈을 모두 나쁜 쪽으로 쓴 자세들의 멈춤: [(쪽, 틀어진 각, 축 사이, 각, 다가오는 거리, 스치는 거리)]"""
    _, far, key = slack_deg()
    dm = far + key
    out = []
    for sg in (1, -1):
        for d in np.linspace(-dm, dm, 9):
            for cd in (CD - 2 * CLR, CD, CD + 2 * CLR):
                t, _, _, vn, vt = touch(sg, float(d), cd)
                out.append((sg, float(d), cd, t, vn, vt))
    return out


def vn_min():
    return min(q[4] for q in stop_range())


# ═════════════════ 힘 ═════════════════
EDGE_L, EDGE_R = (Z_G0, Z_L1 - 0.6), (Z_G0, Z_SQ)            # 구멍이 기둥에 닿는 뒤 끝과 앞 끝
Z_GM, Z_FM = (Z_G0 + Z_G1) / 2, (Z_F0 + Z_F1) / 2             # 기어 가운데, 손가락 가운데
R_RUB = SHO_L                                                 # 앞뒤로 밀릴 때 비비는 자리의 반지름(턱의 바깥 = 가장 나쁜 쪽)


def bear(loads, edge):
    """바퀴에 걸린 (자리, 힘)들을 구멍의 뒤 끝과 앞 끝이 옆으로 받는 힘(기둥을 미는 힘, 가로·세로)과 축 방향 힘"""
    F = np.sum([f for _, f in loads], axis=0)
    M = np.sum([np.array([p[2] * f[0] - p[0] * f[2], p[2] * f[1] - p[1] * f[2]]) for p, f in loads], axis=0)
    zb, zf = edge
    front = (M - zb * F[:2]) / (zf - zb)
    return F[:2] - front, front, float(F[2])


def grip_dirs():
    """손잡이를 미는 쪽: 곧게, 축 쪽·바깥쪽으로 15도, 앞·뒤로 15도(손잡이는 -x 에 있고 도는 쪽은 -y)"""
    c, s = math.cos(15 * DEG), math.sin(15 * DEG)
    return {"곧게": (0, -1, 0), "바깥쪽 15도": (-s, -c, 0), "축 쪽 15도": (s, -c, 0), "앞으로 15도": (0, -c, s), "뒤로 15도": (0, -c, -s)}


GRIPS = {"뿌리": Z_LOBE, "가운데": (Z_LOBE + Z_HAN) / 2, "끝": Z_HAN}


@lru_cache(None)
def lock_mu():
    """손잡이를 10 N 으로 밀 때 왼쪽 바퀴가 기둥에서 잠기기 시작하는 마찰 계수. 구멍 두 끝과 턱의 마찰 모두 같은 계수"""
    out = {}
    for (gn, z), (dn, d) in itertools.product(GRIPS.items(), grip_dirs().items()):
        f = HAND * np.array(d, float)
        b, a, fz = bear([(np.array([-R_H, 0, z]), f)], EDGE_L)
        rs, tq = BORE_LB * float(np.hypot(*b)) + BORE_L * float(np.hypot(*a)), -R_H * f[1]
        lo, hi = 0.0, 50.0
        for _ in range(50):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if m / math.sqrt(1 + m * m) * rs + m * abs(fz) * R_RUB < tq else (lo, m)
        out[gn, dn] = lo
    return out


def right_lock():
    """오른쪽 바퀴: 마찰 계수가 아무리 커도(마찰 힘 = 누르는 힘) 기둥의 마찰 돌림힘이 이가 미는 돌림힘의 몇 배인지. 1 보다 작으면 절대 안 잠김"""
    fr = math.tan(20 * DEG)
    b, f, _ = bear([(np.array([-RPR, 0, Z_GM]), np.array([fr, 1.0, 0]))], EDGE_R)
    return BORE_B * float(np.hypot(*b) + np.hypot(*f)) / RPR


@lru_cache(None)
def mass():
    """(왼쪽 바퀴 무게 kg, 축 둘레 관성 kg mm2, 무게중심 거리 mm), 오른쪽도. 속까지 꽉 찬 것"""
    out = []
    for ms in ((left_local(), lock_local()), (right_local(), rfin_local())):
        m = J = 0.0
        c = np.zeros(2)
        for b in ms:
            q = K.to_mesh(b)
            w = q.volume * RHO
            g = q.center_mass
            m, c = m + w, c + w * g[:2]
            J += float(q.moment_inertia[2][2]) * RHO + w * float(g[0] ** 2 + g[1] ** 2)
        out.append((m, J, float(np.hypot(*(c / m)))))
    return out


def need_hand(mu, rps=0.0):
    """고르게 돌릴 때 손잡이에 드는 힘: 두 바퀴 무게가 기둥을 누르는 마찰, 무게중심이 치우쳐 무거운 쪽을 들어 올리는 힘, 빨리 돌 때 바깥으로 쏠리는 힘, 이의 마찰(백분의 5 를 더 봄), 손 힘이 기둥을 누르는 마찰"""
    (ml, _, cl), (mr, _, cr) = mass()
    w = 2 * math.pi * rps
    pull = lambda m, c, k: m * 9.81 + m * c * 1e-3 * (k * w) ** 2   # noqa: E731
    s = mu / math.sqrt(1 + mu * mu)
    tr = s * BORE_B * pull(mr, cr, RATIO) + mr * 9.81 * cr
    ft = tr / (RPR - s * BORE_B / math.cos(20 * DEG))
    tl = s * BORE_LB * (pull(ml, cl, 1.0) + ft / math.cos(20 * DEG)) + ml * 9.81 * cl + 1.05 * ft * RPL
    b, a, _ = bear([(np.array([-R_H, 0, Z_HAN]), np.array([0, -1.0, 0]))], EDGE_L)
    return tl / (R_H - s * (BORE_LB * float(np.hypot(*b)) + BORE_L * float(np.hypot(*a))))


# ── 멈춤에 걸리는 힘 ──
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def pipe(r, ri):
    """안팎의 벽 4겹이 만나 꽉 찬 대롱의 (단면 계수, 넓이)"""
    return _w(2 * r, 2 * ri), math.pi * (r * r - ri * ri)


def hollow(r):
    """반지름 r 인 둥근 막대가 벽 4겹뿐일 때의 단면 계수"""
    return _w(2 * r, 2 * (r - WALL))


def shell_box(w, t):
    """눕혀 뽑은 폭 w, 두께 t 의 판에서 벽 4겹과 위아래 면만 남겼을 때 (옆으로 휠 때, 앞뒤로 휠 때) 단면 계수"""
    a, b = max(w - 2 * WALL, 0.0), max(t - 2 * SKIN, 0.0)
    return (t * w ** 3 - b * a ** 3) / (6 * w), (w * t ** 3 - a * b ** 3) / (6 * t)


def modulus(g):
    """단면의 가장 약한 쪽 단면 계수(두 축 가운데 작은 것)"""
    out = []
    for sw in (True, False):
        A = S = I = 0.0
        lo, hi = 1e9, -1e9
        for p in K.D.polys(g):
            p = orient(p)
            for ring in [p.exterior, *p.interiors]:
                c = np.asarray(ring.coords)
                x, y = (c[:, 1], -c[:, 0]) if sw else (c[:, 0], c[:, 1])
                cr = x[:-1] * y[1:] - x[1:] * y[:-1]
                A += cr.sum() / 2
                S += ((y[:-1] + y[1:]) * cr).sum() / 6
                I += ((y[:-1] ** 2 + y[:-1] * y[1:] + y[1:] ** 2) * cr).sum() / 12
                lo, hi = min(lo, y.min()), max(hi, y.max())
        cy = S / A
        out.append((I - A * cy * cy) / max(cy - lo, hi - cy))
    return min(out)


def plate_moment(a, b, nu=0.35):
    """둘레 a 가 붙잡힌 둥근 판의 가운데 단단한 기둥(반지름 b)에 굽힘 모멘트 1 이 걸릴 때 판의 가장 큰 굽힘 모멘트(길이 1 마다). n207 의 닫힌 식"""
    L = math.log
    M = [[a, a ** 3, 1 / a], [1, 3 * a * a, -1 / a ** 2], [0, 2 * b * b, -2 / b ** 2]]
    A, B, C = np.linalg.solve(M, [-a * L(a), -(L(a) + 1), -1.0])

    def mr(r):
        f, d1, d2 = A * r + B * r ** 3 + C / r + r * L(r), A + 3 * B * r * r - C / r ** 2 + L(r) + 1, 6 * B * r + 2 * C / r ** 3 + 1 / r
        return abs(d2 + nu * (d1 / r - f / r ** 2)) / (4 * math.pi)
    return max(mr(r) for r in np.linspace(b, a, 40))


@lru_cache(None)
def tooth_unit(left):
    """이 하나의 끝을 옆으로 1 뉴턴으로 밀 때 이의 가장 큰 굽힘 응력(실제 이 윤곽의 폭, 벽 4겹과 위아래 면만)"""
    g, r0, r1 = affinity.rotate(gear2d(left), 0.0 if left else 180.0 / ZR, origin=(0, 0)), (RPL if left else RPR) - 1.25 * MOD, (RPL if left else RPR) + MOD
    out = 0.0
    for r in np.linspace(r0 + 0.3, r1 - 1.0, 40):
        b = g.intersection(box(r - 0.01, -MOD, r + 0.01, MOD)).bounds
        out = max(out, (r1 - r) / shell_box(b[3] - b[1], GW)[0])
    return out


def finger_w(left, x):
    """손가락의 폭(축에서 x)"""
    g = finger2d(left).intersection(box(x - 0.01, -20, x + 0.01, 20)).bounds
    return g[3] - g[1]


def finger_t(x):
    """오른쪽 손가락의 두께(축에서 x)"""
    return T_F - max(x - LOW_X, 0.0) * (Z_F1 - LOW_Z) / (OUT_R - LOW_X)


def taper_beam(widths, xs, t, load, E=E_PLA):
    """눕혀 뽑은 납작한 외팔보의 끝에 폭 방향으로 load: (끝의 처짐, 가장 큰 굽힘 응력, 그 자리). 속이 꽉 찬 것(glm 이 짠 함수, 폭이 고른 보의 닫힌 식과 대조함)"""
    lever = xs[-1] - xs
    m = load * lever
    d = m * lever / (E * t * widths ** 3 / 12.0)
    s = m / (t * widths ** 2 / 6.0)
    i = int(np.argmax(s))
    return float(np.sum(0.5 * (d[:-1] + d[1:]) * np.diff(xs))), float(s[i]), float(xs[i])


@lru_cache(None)
def slam():
    """손잡이를 1초에 두 바퀴로 돌리다 멈춤에 부딪힘: 두 바퀴가 도는 힘(에너지)을 오른쪽 손가락 하나만 휘어 받는다고 봄(기둥·이·왼쪽 손가락이 휘는 몫을 안 셈 = 센 쪽), 손은 끝까지 10 N 으로 밀고 있음.
    돌려줌 (에너지 N mm, 손가락 굳기 N/mm, 부딪히는 힘 N)"""
    (_, jl, _), (_, jr, _) = mass()
    e = 0.5 * (jl + jr * RATIO ** 2) * 1e-6 * (4 * math.pi) ** 2 * 1e3
    xs = np.linspace(COL_R, L_R, 400)
    k = 1.0 / taper_beam(np.array([finger_w(False, x) for x in xs]), xs, np.array([finger_t(x) for x in xs]), 1.0)[0]
    s = HAND * R_H / vn_min()
    return e, k, s + math.sqrt(s * s + 2 * k * e)


def stop_loads(sg, N, extra_l=(), extra_r=()):
    """멈춤에서 손가락끼리 N 으로 밀 때 두 바퀴에 걸리는 힘들(자기 축 기준). 오른쪽 바퀴는 이가 되밀어 버팀"""
    _, c, n, _, _ = touch(sg)
    w = c - np.array([CD, 0.0])
    tq = float(w[0] * n[1] - w[1] * n[0]) * N
    fy = tq / RPR                                            # 이의 자리(-RPR, 0)에서 위로 fy 면 돌림힘 -RPR·fy
    fx = abs(fy) * math.tan(20 * DEG)
    r = [(np.array([*w, Z_FM]), N * np.array([*n, 0.0])), (np.array([-RPR, 0, Z_GM]), np.array([fx, fy, 0.0]))]
    lf = [(np.array([*c, Z_FM]), -N * np.array([*n, 0.0])), (np.array([RPL, 0, Z_GM]), np.array([-fx, -fy, 0.0]))]
    return lf + list(extra_l), r + list(extra_r)


def post_m(loads, edge, z):
    """기둥의 높이 z 에서의 굽힘 모멘트"""
    b, f, _ = bear(loads, edge)
    return float(np.hypot(*(max(edge[0] - z, 0.0) * b + max(edge[1] - z, 0.0) * f)))


@lru_cache(None)
def cases():
    """힘이 걸리는 경우: 이름 → [(왼쪽 바퀴의 힘들, 오른쪽 바퀴의 힘들, 손가락끼리 미는 힘)]"""
    vm, out = vn_min(), {}
    hand = []
    for sg in (1, -1):
        t = touch(sg)[0]
        e = np.array([-math.cos(t * DEG), -math.sin(t * DEG)])        # 손잡이 쪽
        tn = sg * np.array([-e[1], e[0]])
        for z in GRIPS.values():
            for a in (0.0, 15.0, -15.0):
                v = math.cos(a * DEG) * tn + math.sin(a * DEG) * e
                hand.append((sg, (np.array([*(R_H * e), z]), HAND * np.array([*v, 0.0]))))
            for a in (15.0, -15.0):
                hand.append((sg, (np.array([*(R_H * e), z]), HAND * np.array([*(math.cos(a * DEG) * tn), math.sin(a * DEG)]))))
    n1 = HAND * R_H / vm
    out["손잡이를 10 뉴턴으로 밀어 멈춤에 댐"] = [(*stop_loads(sg, n1, [h]), n1) for sg, h in hand]
    # 손이 기어 테나 손가락 끝을 바로 밂(왼쪽 47.5, 오른쪽 43.5)
    n2, n3 = HAND * OUT_L / vm, HAND * OUT_R * RATIO / vm
    rim = []
    for sg in (1, -1):
        for a in range(0, 360, 30):
            u = np.array([math.cos(a * DEG), math.sin(a * DEG)])
            for z in (Z_GM, Z_F1):
                rim.append((*stop_loads(sg, n2, [(np.array([*(OUT_L * u), z]), sg * HAND * np.array([-u[1], u[0], 0.0]))]), n2))
                rim.append((*stop_loads(sg, n3, (), [(np.array([*(OUT_R * u), z]), sg * HAND * np.array([u[1], -u[0], 0.0]))]), n3))
    out["기어 테나 손가락 끝을 10 뉴턴으로 바로 밀어 멈춤에 댐"] = rim
    big = HOLD / HAND
    out["기어 테나 손가락 끝을 50 뉴턴으로 바로 밀어 멈춤에 댐"] = [(*[[(p, big * f) for p, f in q] for q in (lf, rt)], big * n) for lf, rt, n in rim]
    # 오른쪽을 50 N 까지로 붙잡고 손잡이를 억지로 돌림(멈춤이 아닌 자리): 이가 오른쪽을 밀고 손이 버팀
    held = []
    tr = HAND * R_H / RATIO
    for sg, h in hand:
        t = touch(sg)[0]
        ft = -sg * tr / RPR                                  # 왼쪽이 시계 반대 방향이면 이가 오른쪽 바퀴의 (-RPR, 0)을 위로 밂
        for r in (OUT_R, RPR, COL_R):
            q = min(HOLD, tr / r)
            for a in range(0, 360, 30):
                u = np.array([math.cos(a * DEG), math.sin(a * DEG)])
                fx = abs(ft) * math.tan(20 * DEG)
                held.append(([h, (np.array([RPL, 0, Z_GM]), np.array([-fx, ft, 0.0]))], [(np.array([-RPR, 0, Z_GM]), np.array([fx, -ft, 0.0])), (np.array([*(r * u), Z_FM]), q * sg * np.array([-u[1], u[0], 0.0]))], 0.0))
    out["오른쪽을 50 뉴턴까지로 붙잡고 손잡이를 돌림"] = held
    n5 = HOLD * R_H / vm
    out["멈춤에 댄 채 손잡이를 50 뉴턴으로 밂"] = [(*stop_loads(sg, n5, [(h[0], HOLD / HAND * h[1])]), n5) for sg, h in hand]
    n4 = slam()[2]
    out["1초에 두 바퀴로 돌리다 멈춤에 부딪힘"] = [(*stop_loads(sg, n4, [h]), n4) for sg, h in hand]
    return out


@lru_cache(None)
def stress_rows():
    """{자리: (응력, 한계, 경우)}. 벽 4겹(1.6)과 위아래 면(1.2)만 힘을 받는 것으로. 손가락끼리의 마찰 몫은 마찰 0.2·0.3·0.5 마다 힘에 더함"""
    rows = {}

    def put(nm, v, lim, cs):
        if nm not in rows or v > rows[nm][0]:
            rows[nm] = (float(v), lim, cs)
    xs = np.linspace(COL_R, L_R - 0.5, 60)
    wr = [shell_box(finger_w(False, x), finger_t(x)) for x in xs]
    xl = np.linspace(R0L, L_L - 0.5, 60)
    wl = [shell_box(finger_w(True, x), Z_F1 - Z_SL) for x in xl]          # 비탈 위로 온전한 두께만
    fr1, fl1 = max((OUT_R - x) / a for x, (a, _) in zip(xs, wr)), max((OUT_L - x) / a for x, (a, _) in zip(xl, wl))      # 맨 끝에 1 N 이 걸릴 때
    lobe = {z: modulus((lambda g: g.difference(g.buffer(-WALL)))(K.D.man_slice(left_local(), z).intersection(lobe2d().buffer(0.2)))) for z in (Z_G1 + 0.2, Z_LOCK, Z_LOCK + 3.0, 20.0, Z_L1, Z_L1 + 3.0, Z_L1 + 6.0, Z_LOBE - 0.3)}
    teeth = {k: tooth_unit(k) for k in (True, False)}
    flat = 2 * (SQ - SQ_C)
    tube = math.pi / 2 * (SQ ** 4 - BORE_F ** 4) / SQ
    pml, pmr = plate_moment(PLT_L, SHO_L), plate_moment(PLT_R, SHO_R)
    pw = Z_PL ** 2 / 6 * (1 - (1 - 2 * SKIN / Z_PL) ** 3)
    for cs, ls in cases().items():
        for lf, rt, n0 in ls:
            for mu in MUS:
                n = n0 * math.hypot(1.0, mu)
                g = n / n0 if n0 else 1.0
                for z, r, ri, nm in ((Z_G0, PL_B, CORE_L, "왼쪽 기둥 뿌리(층 사이)"), (Z_PS + PL_B - PL_R, PL_R, CORE_L, "왼쪽 기둥의 가늘어진 자리(층 사이)"), (Z_LOCK - ROD_R - PIN_GAP, GRV_R, CORE_G, "왼쪽 기둥의 홈 자리(층 사이)"), (Z_GT, GRV_R, CORE_G, "왼쪽 기둥의 홈 자리(층 사이)")):
                    w, ar = pipe(r, ri)
                    put(nm, g * post_m(lf, EDGE_L, z) / w + max(HAND, abs(sum(f[2] for _, f in lf))) / ar, LIM_X, cs)
                for k, ls_, rp in ((True, lf, RPL), (False, rt, RPR)):
                    q = max([float(np.hypot(f[0], f[1])) for p, f in ls_ if p[2] == Z_GM and abs(abs(p[0]) - rp) < 1e-9 and p[1] == 0] or [0.0])
                    put(("왼쪽" if k else "오른쪽") + " 기어 이뿌리(눕힌 판, 이 하나의 끝에 다 걸림)", g * q * teeth[k], LIM_P, cs)
                for z, r, nm in ((Z_G0, (PR_B, CORE_RB), "오른쪽 기둥 뿌리(층 사이)"), (Z_STEP - 0.2 + PR_B - PR_F, (PR_F, CORE_RF), "오른쪽 기둥의 가는 앞쪽(층 사이)")):
                    w, ar = pipe(*r)
                    put(nm, g * post_m(rt, EDGE_R, z) / w + HAND / ar, LIM_X, cs)
                put("받침 판(기둥 둘레)", g * max(post_m(lf, EDGE_L, 0.0) * pml, post_m(rt, EDGE_R, 0.0) * pmr) / pw, LIM_P, cs)
                put("오른쪽 손가락(눕힌 판)", n * fr1, LIM_P, cs)
                put("왼쪽 손가락(눕힌 판)", n * fl1, LIM_P, cs)
                # 네모 축: 오른쪽 손가락이 받은 돌림힘
                tq = max(n * OUT_R, sum(abs(p[0] * f[1] - p[1] * f[0]) for p, f in rt if p[2] >= Z_F0))
                put("네모 축의 비틀림(층 사이)", math.sqrt(3) * tq / tube, LIM_X, cs)
                put("네모 축과 구멍의 모서리가 눌림", tq / (SQ + SQ - SQ_C) / (flat / 2 * (Z_SQ - Z_F0)) * 2, LIM_P, cs)
                put("네모 구멍 대롱의 벽(눕힌 판)", tq / (4 * SQ) * SQ / 2 / ((Z_COL - Z_F0) * (COL_R - SQ) ** 2 / 6), LIM_P, cs)
    for z, w in lobe.items():
        put("손잡이 덩이(층 사이)", HOLD * math.hypot(Z_HAN - z, R_H) / w, LIM_X, "손잡이를 50 뉴턴으로 어느 쪽으로든 밂")
    pull = "손가락 끝이나 기어 테를 앞으로 10 뉴턴으로 당김"
    put("손잡이 뿌리(층 사이)", HOLD * (Z_HAN - Z_LOBE) / hollow(HAN_R), LIM_X, "손잡이를 50 뉴턴으로 어느 쪽으로든 밂")
    for x, (_, b) in zip(xs, wr):
        put("오른쪽 손가락(앞뒤로 휨)", HAND * (OUT_R - x) / b, LIM_P, pull)
    for x, (_, b) in zip(xl, wl):
        put("왼쪽 손가락(앞뒤로 휨)", HAND * (OUT_L - x) / b, LIM_P, pull)
    for ld, edge, r, nm in (([(np.array([OUT_L, 0, Z_F1]), np.array([0, 0, HAND]))], EDGE_L, (PL_B, GRV_R), "왼쪽"), ([(np.array([OUT_R, 0, Z_F1]), np.array([0, 0, HAND]))], EDGE_R, (PR_B, PR_F), "오른쪽")):
        z2 = Z_GT if nm == "왼쪽" else Z_STEP - 0.2 + PR_B - PR_F
        for z, q, t in ((Z_G0, r[0], " 기둥 뿌리(층 사이)"), (z2, r[1], " 기둥의 홈 자리(층 사이)" if nm == "왼쪽" else " 기둥의 가는 앞쪽(층 사이)")):
            w, ar = pipe(q, CORE_L if q == PL_B else CORE_G) if nm == "왼쪽" else pipe(q, CORE_RB if q == PR_B else CORE_RF)
            put(nm + t, HAND * OUT_L / w + HAND / ar, LIM_X, pull)
    pull = "바퀴를 앞으로 50 뉴턴으로 당김"
    put("가로 꼬치", HOLD * ((PR_F + COL_R) / 2 - PR_F + 1.5) / _w(K.SKEWER_D), LIM_SK, pull)          # 한쪽 끝으로만 받는 것(센 쪽)
    put("꼬치 구멍 자리의 오른쪽 기둥(층 사이)", 2.5 * HOLD / (math.pi * (PR_F ** 2 - CORE_RF ** 2) - 2 * (PR_F - CORE_RF) * K.FIT_D), LIM_X, pull)
    half = math.sqrt(PL_R ** 2 - (X_LOCK - ROD_R) ** 2)
    put("잠금 꼬치가 물린 기둥 홈 턱(층 사이)", math.sqrt(3) * 1.5 * HOLD / (2 * half * (PL_R - GRV_R)), LIM_X, pull)
    put("잠금 꼬치", HOLD * 2 * half / 4 / _w(K.SKEWER_D), LIM_SK, pull)
    return rows


def peg_pull(sets):
    """n134 의 셈: 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치 하나가 받는 가장 큰 뽑는 힘. sets = 함께 걸리는 힘의 무리들, 무리마다 [(자리, 힘)...] 가운데 가장 나쁜 하나씩"""
    pts = np.array(orient(Polygon(plate2d().convex_hull.simplify(0.3))).exterior.coords)[:-1]
    pegs = np.array([K.hole(h) for h in H_AN])
    S = [(np.array([p for p, _ in s], float), np.array([f for _, f in s], float)) for s in sets]
    best = max(sum(f[:, 2].max() for _, f in S), 0.0) / len(pegs)
    for a, b in zip(pts, np.roll(pts, -1, axis=0)):
        e = np.array([*(b - a), 0.0]) / np.linalg.norm(b - a)
        ds = np.maximum((pegs - a) @ np.array([-e[1], e[0]]), 0.0)
        m = sum(float((np.cross(p - np.array([*a, 0.0]), f) @ e).max()) for p, f in S)
        if m > 0:
            best = max(best, m * ds.max() / (ds ** 2).sum())
    return best


@lru_cache(None)
def anchor_pull():
    dirs = [np.array(v, float) / np.linalg.norm(v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    ring = [(math.cos(15 * k * DEG), math.sin(15 * k * DEG)) for k in range(24)]
    hand = [((XL + R_H * c, YC + R_H * s, z), tuple(HAND * d)) for c, s in ring for z in GRIPS.values() for d in dirs]
    q = min(HOLD, HAND * R_H / RATIO / COL_R)
    grip = [((XR + r * c, YC + r * s, Z_F1), (g * -s * f, g * c * f, 0.0)) for r, f in ((COL_R, q), (OUT_R, HAND * R_H / RATIO / OUT_R)) for c, s in ring for g in (1, -1)]
    rim = [((x + r * c, YC + r * s, Z_F1), tuple(HAND * d)) for x, r in ((XL, OUT_L), (XR, OUT_R)) for c, s in ring for d in dirs]
    # 멈춤에 댄 채 손잡이를 밀 때: 두 바퀴에 걸리는 힘이 모두 함께 판으로 감(손가락끼리·이끼리 미는 힘은 저희끼리 비김)
    push = max(peg_pull([[((XL + p[0], YC + p[1], p[2]), tuple(f))] for p, f in lf] + [[((XR + p[0], YC + p[1], p[2]), tuple(f))] for p, f in rt]) for lf, rt, _ in cases()["멈춤에 댄 채 손잡이를 50 뉴턴으로 밂"])
    side = max(peg_pull([[((XL + p[0], YC + p[1], p[2]), tuple(f))] for p, f in lf] + [[((XR + p[0], YC + p[1], p[2]), tuple(f))] for p, f in rt]) for lf, rt, _ in cases()["기어 테나 손가락 끝을 50 뉴턴으로 바로 밀어 멈춤에 댐"])
    return {"손잡이에 손 10 뉴턴": peg_pull([hand]), "오른쪽을 붙잡고 손잡이를 돌림": peg_pull([hand, grip]), "손가락 끝을 어느 쪽으로든 10 뉴턴": peg_pull([rim]), "멈춤에 댄 채 손잡이를 50 뉴턴으로 밂": push, "기어 테나 손가락 끝을 50 뉴턴으로 바로 밀어 멈춤에 댐": side, "손잡이나 오른쪽 대롱을 앞으로 50 뉴턴으로 당김": peg_pull([[((XL + R_H * c, YC + R_H * s, Z_HAN), (0, 0, HOLD)) for c, s in ring] + [((XR + COL_R * c, YC + COL_R * s, Z_COL), (0, 0, HOLD)) for c, s in ring]])}


# ═════════════════ 손가락 끼임 ═════════════════
SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                        # 좁은 자리를 다시 볼 때의 점 간격


# 아래 두 함수(rim, pinch_ref)는 손가락 끼임 공통 셈법을 그대로 옮긴 것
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


DT_P = 0.25                                       # 왼쪽 바퀴를 0.25도마다
# 무리마다 (몸들, 보는 범위(왼쪽 바퀴 각)). 기어 이는 한 칸(왼쪽 30도 = 오른쪽 36도)마다, 손가락은 한 바퀴마다 같은 모습이 되풀이되므로 되풀이 한 번에 앞뒤로 닫히는 길 120도를 더한 범위면 모두 봄.
# 손가락끼리·손잡이 덩이는 멈춤에서 멈춤까지 전부
PIN_SETS = {
    "기어끼리": (("왼쪽 기어", "오른쪽 기어"), 30.0),
    "왼쪽 기어와 오른쪽 손가락": (("왼쪽 기어", "오른쪽 손가락", "오른쪽 대롱"), 300.0),
    "오른쪽 기어와 왼쪽 손가락·덩이": (("오른쪽 기어", "왼쪽 손가락", "손잡이 덩이", "손잡이"), 360.0),
    "앞 층": (("왼쪽 손가락", "손잡이 덩이", "손잡이", "오른쪽 손가락", "오른쪽 대롱", "가로 꼬치"), None),
}


def nip_bodies():
    """이름 → (함께 움직이는 무리, 자기 좌표의 실제 앞모습, 앞면 높이)"""
    return {"왼쪽 기어": ("왼", gear2d(True), Z_G1), "왼쪽 손가락": ("왼", finger2d(True), Z_F1), "손잡이 덩이": ("왼", lobe2d(), Z_LOBE), "손잡이": ("왼", circ(HAN_R, (-R_H, 0.0)), Z_HAN),
            "오른쪽 기어": ("오", gear2d(False), Z_G1), "오른쪽 손가락": ("오", finger2d(False), Z_F1), "오른쪽 대롱": ("오", circ(COL_R), Z_COL), "가로 꼬치": ("fix", box(CD - SK_X / 2, -ROD_R, CD + SK_X / 2, ROD_R), QZ + ROD_R)}


def pinch(which, grow=0.0, d=FING_D, off=0.0):
    """공통 셈법 그대로. 예외를 모두 끔: 다른 몸이 먼저 덮은 자리도, 두 면이 90도 넘게 벌어져 밀려나는 자리도 다 셈(짝에 든 몸 말고는 길을 막는 것도 안 봐줌).
    grow = 윤곽을 그만큼 부풀림(출력이 크거나 작게 나올 때), off = 오른쪽이 이 틈과 네모 축 틈에서 틀어진 각, d = 들어가는 손가락 지름(눌린 지름은 그 0.75배: 16 이면 12, 10 이면 7.5)"""
    global FING_D, SQUEEZE
    names, span = PIN_SETS[which]
    lo, hi = stop_at(-1), stop_at(1)
    if span:
        lo = 540.0 - (span + 120.0) / 2
        hi = lo + span + 120.0
    ts = np.linspace(lo, hi, int(math.ceil((hi - lo) / DT_P)) + 1)
    bod = {k: (g, p.buffer(grow) if grow else p, z) for k, (g, p, z) in nip_bodies().items() if k in names}

    def place(g, k):
        return (0.0, (0.0, 0.0)) if g == "fix" else (ts[k] * DEG, (0.0, 0.0)) if g == "왼" else ((right_ang(ts[k]) + off) * DEG, (CD, 0.0))
    keep = FING_D, SQUEEZE
    FING_D, SQUEEZE = d, 0.75 * d
    way = np.full(len(ts), (ts[1] - ts[0]) * DEG * R_H)
    out = pinch_ref(bod, place, len(ts), lambda a, b: way, step=0.5, cyclic=False, first=False, open_max=179.0, squeeze=SQUEEZE)
    FING_D, SQUEEZE = keep
    return {k: (float(v["F"]), float(v["ang"])) for k, v in out.items()}


# ═════════════════ 움직임을 입체로 ═════════════════
@lru_cache(None)
def mesh_track():
    """왼쪽을 여러 각에 붙잡고 오른쪽 기어가 노는 범위의 가운데가 제자리(잇수 비대로)에서 벗어난 각의 최댓값: 멈춤에서 멈춤까지 61도마다. 실제 단면에서 센 이 수도"""
    gl, gr = K.prism(gear2d(True), Z_G0, Z_G1), K.prism(gear2d(False), Z_G0, Z_G1)
    worst = 0.0
    for t in np.arange(-324.0, 1404.0, 61.0):
        o, e = put_l(gl, float(t)), []
        for s in (1, -1):
            lo, hi = 0.0, 3.0
            for _ in range(12):
                q = (lo + hi) / 2
                lo, hi = (q, hi) if hit(put_r(gr, float(t), s * q), o) < 1e-4 else (lo, q)
            e.append(lo)
        worst = max(worst, abs(e[0] - e[1]) / 2)
    cnt = []
    for m, r in ((left_local(), RPL), (right_local(), RPR)):
        g = K.D.man_slice(m, Z_GM).intersection(circ(r + 0.3, n=256).difference(circ(r - 0.3, n=256)))
        cnt.append(len([p for p in K.D.polys(g) if p.area > 0.5]))
    return worst, tuple(cnt)


@lru_cache(None)
def solid_stops():
    """실제 입체의 두 손가락이 처음 닿는 각(풀기 끝, 감기 끝): 왼쪽 바퀴와 오른쪽 손가락을 함께 돌려 봄"""
    out = []
    for sg in (-1, 1):
        t0 = stop_at(sg)
        lo, hi = t0 - 3.0 * sg, t0 + 1.0 * sg
        f = lambda t: hit(put_l(left_local(), t), put_r(rfin_local(), t)) > 1e-4   # noqa: E731
        if f(lo) or not f(hi):
            return None
        for _ in range(12):
            m = (lo + hi) / 2
            lo, hi = (lo, m) if f(m) else (m, hi)
        out.append(lo)
    return tuple(out)


def sweep(part, of=4):
    """멈춤에서 멈춤까지 1도마다 움직이는 부품끼리, 15도마다 붙박이와도 겹친 부피의 최댓값"""
    a, b = stop_at(-1) + 0.1, stop_at(1) - 0.1
    ts = np.linspace(a, b, int(b - a) + 2)
    worst, who, st = 0.0, "", statics()
    for i in range(part, len(ts), of):
        t = float(ts[i])
        mv = movers(t)
        pr = [(k, q, mv[k], mv[q]) for k in ("왼쪽 바퀴", "잠금 꼬치") for q in ("오른쪽 기어", "오른쪽 손가락")]
        if (i // of) % 4 == 0:
            pr += [(k, q, mv[k], st[q]) for k in mv for q in st]
        if i < of:
            pr += [("왼쪽 바퀴", "잠금 꼬치", mv["왼쪽 바퀴"], mv["잠금 꼬치"]), ("오른쪽 기어", "오른쪽 손가락", mv["오른쪽 기어"], mv["오른쪽 손가락"])] + [(k, q, st[k], st[q]) for k, q in itertools.combinations(st, 2)]
        for k, q, m, o in pr:
            v = hit(m, o)
            if v > worst:
                worst, who = v, f"{k}와 {q}, {t:.0f}도"
    return worst, who


def tilted(m, zc, th, az, dz):
    """축 위의 점 zc 를 가운데로 az 쪽이 앞으로 오게 th 도 기울임"""
    return m.translate((0, 0, -zc)).rotate((0, 0, -az)).rotate((0, -th, 0)).rotate((0, 0, az)).translate((0, 0, zc + dz))


TILT_L = 2 * CLR / (EDGE_L[1] - EDGE_L[0]) / DEG              # 구멍 틈만큼 끝까지 기운 각
TILT_R = 2 * CLR / (EDGE_R[1] - EDGE_R[0]) / DEG


PLAY_N = 24


def play(part, of=PLAY_N):
    """두 바퀴가 저마다 여덟 쪽으로 끝까지 기울고(턱 가장자리를 딛고 들린 자리에서, 또 한쪽만 앞으로 끝까지 나온 자리에서) 겹친 부피의 최댓값. 손가락이 남의 기어 위를 지나는 자세들.
    이 사이 틈을 넉넉히 두어, 오른쪽 바퀴가 제자리 각(잇수 비 그대로)에 있는 채로 안 겹침(틈 안에서 저절로 도는 것은 안 봐줌)"""
    worst, who = 0.0, ""
    ts = [t for t in np.arange(-320.0, 1401.0, 10.0) if abs((t + 180) % 360 - 180) <= 50 or abs(right_ang(t) % 360 - 180) <= 50]
    al, ar = 0.97 * TILT_L, 0.97 * TILT_R
    fl, fr = max(FWD_L - SHO_L * al * DEG, 0.0), max(PIN_GAP + 0.1 - SHO_R * ar * DEG, 0.0)        # 앞으로 더 나올 수 있는 거리
    for t in ts[part::of]:
        t = float(t)
        L = [tilted(left_local().rotate((0, 0, t)), sum(EDGE_L) / 2, al, az, SHO_L * al * DEG).translate((XL, YC, 0)) for az in range(0, 360, 45)]
        R = lru_cache(None)(lambda j: sum((tilted(m.rotate((0, 0, right_ang(t))), sum(EDGE_R) / 2, ar, 45 * j, SHO_R * ar * DEG).translate((XR, YC, 0)) for m in (right_local(), rfin_local())), mf.Manifold()))
        for i, j, (a, b) in itertools.product(range(8), range(8), ((0.0, 0.0), (fl, 0.0), (0.0, fr))):
            v = hit(L[i].translate((0, 0, a)), R(j).translate((0, 0, b)))
            if v > worst:
                worst, who = v, f"왼쪽 {45 * i}도 쪽, 오른쪽 {45 * j}도 쪽, 손가락 {t:.0f}도"
    return worst, who


@lru_cache(None)
def play_near():
    """두 축이 구멍 틈만큼 가장 다가왔을 때 이 한 칸을 0.25도마다: 기어끼리 겹침. 가장 멀어졌을 때도 이가 서로 닿는지. 손잡이 덩이와 오른쪽 손가락 끝의 틈(가장 다가왔을 때)"""
    gl, gr = K.prism(gear2d(True), Z_G0, Z_G1), K.prism(gear2d(False), Z_G0, Z_G1)
    q = 2 * CLR - 0.001
    v = max(hit(put_l(gl, 0.25 * k), put_r(gr, 0.25 * k, dx=-q)) for k in range(120))
    far = min(hit(put_l(gl, 0.25 * k), put_r(gr, 0.25 * k, s * 3.0, dx=2 * CLR)) for k in range(0, 120, 6) for s in (1, -1))
    d = min(at2(lobe2d(), t).distance(at2(finger2d(False), right_ang(t) + e, CD - q)) for t in np.arange(440.0, 641.0, 1.0) for e in (-2.5, 0.0, 2.5))
    st = statics()
    b = max(max(hit(put_l(left_local(), 0.0, dx=0.97 * CLR * c, dy=0.97 * CLR * s), st["받침"]), hit(put_r(right_local(), 0.0, dx=0.97 * CLR * c, dy=0.97 * CLR * s), st["받침"])) for c, s in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    return v, far, d, b


FAT = ((0.3, 0.0), (0.0, -0.3), (0.2, -0.2))        # 출력 오차: (모든 윤곽이 저마다 한쪽으로 통통해진 양, 두 축 사이가 달라진 양)


@lru_cache(None)
def fat(i):
    """FAT[i] 만큼 잘못 뽑혀도 도는가. 이 한 칸(왼쪽 30도 = 오른쪽 36도, 두 기어의 모든 자세가 이것의 되풀이)을 0.25도마다: 오른쪽 기어가 놓일 자리(겹친 넓이 0)가 있는가. 구멍의 틈은 도움으로 치지 않음.
    돌려줌 (자리 없는 자세 수, 본 자세 수, 가장 좁은 빈자리의 폭(도), 멈춤에서 멈춤까지의 바퀴 수, 손잡이 덩이와 오른쪽 손가락 끝의 틈)"""
    e, dp = FAT[i]
    gl, gr = gear2d(True).buffer(e), gear2d(False).buffer(e)
    bad, room, ts, ds = 0, 99.0, np.arange(0.0, 30.0, 0.25), np.arange(-60, 61) * 0.05
    for t in ts:
        a = at2(gl, t)
        ok = [a.intersection(at2(gr, right_ang(t) + d, CD + dp)).area < 1e-9 for d in ds]
        bad += not any(ok)
        room = min(room, 0.05 * sum(ok))
    gap = min(at2(lobe2d(), t).distance(at2(finger2d(False), right_ang(t), CD + dp)) for t in np.arange(440.0, 641.0, 1.0)) - 2 * e
    return bad, len(ts), room, (stop_at(1, 0.0, CD + dp, e) - stop_at(-1, 0.0, CD + dp, e)) / 360, gap


@lru_cache(None)
def slim(e=-0.3, dp=0.3 + 2 * CLR):
    """거꾸로 윤곽이 저마다 0.3 mm 홀쭉하고 축 사이가 0.3 mm 와 구멍 틈만큼 멀어져도 이가 헛넘지 않는가: 오른쪽 기어를 반 칸(18도) 돌리는 길이 어디서나 막힘. (막힌 자리에서 겹친 넓이의 최솟값, 멈춤 사이 바퀴 수)"""
    gl, gr = gear2d(True).buffer(e), gear2d(False).buffer(e)
    w = min(max(at2(gl, t).intersection(at2(gr, right_ang(t) + s * d, CD + dp)).area for d in np.arange(0.0, 18.1, 1.0)) for t in np.arange(0.0, 30.0, 1.0) for s in (1, -1))
    a, b = stop_at(1, 0.0, CD + dp, e), stop_at(-1, 0.0, CD + dp, e)
    return w, (a - b) / 360 if a and b else 0.0


@lru_cache(None)
def keep_report():
    """손으로 당겨도 모양이 막는지: 조금씩 옮겨 처음 닿는 거리와 그 뒤 1 mm 안에서 걸리는 부피의 최솟값(여덟 자세)"""
    st, out = statics(), {}

    def low(nm, move, ms, others):
        f = lambda d: sum(hit(move(m, d), o) for m in ms for o in others)   # noqa: E731
        first = next((d for d in np.arange(0.05, 3.0, 0.05) if f(d) > 1e-3), None)
        bite = min(f(first + e) for e in (0.3, 0.7, 1.0)) if first else 0.0
        if nm not in out or bite < out[nm][1]:
            out[nm] = (float(first or 99.0), float(bite))
    fz = lambda s: (lambda m, d: m.translate((0, 0, s * float(d))))   # noqa: E731
    for t in range(540, 900, 45):
        mv = movers(float(t))
        low("왼쪽 바퀴가 앞으로 가면 잠금 꼬치가 기둥의 홈에", fz(1), [mv["잠금 꼬치"]], [st["받침"]])
        low("왼쪽 바퀴가 뒤로 가면 기둥의 턱에", fz(-1), [mv["왼쪽 바퀴"]], [st["받침"]])
        low("오른쪽 손가락이 앞으로 가면 가로 꼬치에", fz(1), [mv["오른쪽 손가락"]], [st["가로 꼬치"]])
        low("오른쪽 기어가 뒤로 가면 기둥의 턱에", fz(-1), [mv["오른쪽 기어"]], [st["받침"]])
    mv = movers(540.0)
    low("오른쪽 기어가 앞으로 가면 오른쪽 손가락에", fz(1), [mv["오른쪽 기어"]], [mv["오른쪽 손가락"]])
    low("잠금 꼬치는 앞으로도 뒤로도 바퀴의 구멍에", fz(1), [mv["잠금 꼬치"]], [mv["왼쪽 바퀴"]])
    low("잠금 꼬치는 앞으로도 뒤로도 바퀴의 구멍에", fz(-1), [mv["잠금 꼬치"]], [mv["왼쪽 바퀴"]])
    low("잠금 꼬치는 바깥으로 밀려도 바퀴의 구멍에", lambda m, d: m.translate((float(d), 0, 0)), [mv["잠금 꼬치"]], [mv["왼쪽 바퀴"]])
    low("가로 꼬치는 기둥 구멍에", fz(1), [st["가로 꼬치"]], [st["받침"]])
    return out


# ═════════════════ 손가락 자리 ═════════════════
@lru_cache(None)
def finger_scan():
    """지름 16 손가락이 손잡이 끝 15 mm 를 감쌈: 다른 부품까지의 거리(5도마다 멈춤에서 멈춤까지)"""
    best, st = (1e9, "", 0.0), dict(statics())
    st["받침"] = st["받침"] - _cyl(BORE_LB, Z_G0 + 0.01, Z_LOBE, XL, YC)          # 왼쪽 바퀴의 막힌 구멍 속에 든 기둥은 바퀴가 덮어서 손이 닿지 않음(손잡이 밑은 바퀴 자신의 덩이 앞면)
    f0 = _cyl(FING_D / 2, Z_HAN - FING_L, Z_HAN, -R_H, 0, 48)
    for t in np.arange(-324.0, 1405.0, 5.0):
        f = put_l(f0, float(t))
        mv = movers(float(t))
        for k, m in {**(st if t < 40 else {}), "오른쪽 기어": mv["오른쪽 기어"], "오른쪽 손가락": mv["오른쪽 손가락"]}.items():
            if _bb_hit(f, m, 40.0):
                g = float(f.min_gap(m, 40.0))
                if g < best[0]:
                    best = (g, k, float(t))
    return best


# ═════════════════ 조립 길 ═════════════════
T_ASM = 540.0                                     # 두 손가락이 모두 왼쪽을 보는 자세(멈춤 둘의 한가운데)


@lru_cache(None)
def assembly_path():
    st, mv = statics(), movers(T_ASM)
    hs = lambda ms, o: max([hit(m, x) for m in ms for x in o] or [0.0])   # noqa: E731
    go = lambda ms, v, rng, o: max(hs([m.translate(tuple(float(d) * q for q in v)) for m in ms], o) for d in rng)   # noqa: E731
    out, cur = [], [st["뒤판"], st["바닥판"]]
    out.append(("받침", go([st["받침"]], (0, 0, 1), range(0, 31, 3), cur)))
    cur.append(st["받침"])
    for i in range(len(H_AN)):
        out.append((f"받침 꼬치 {i + 1}", go([st[f"받침 꼬치 {i + 1}"]], (0, 0, 1), range(0, 41, 4), cur)))
        cur.append(st[f"받침 꼬치 {i + 1}"])
    out.append(("왼쪽 바퀴", go([mv["왼쪽 바퀴"]], (0, 0, 1), np.arange(0, 40, 1.0), cur)))
    cur.append(mv["왼쪽 바퀴"])
    out.append(("잠금 꼬치(위에서)", go([mv["잠금 꼬치"]], (0, 1, 0), range(0, 41, 2), cur)))
    cur.append(mv["잠금 꼬치"])
    for k in ("오른쪽 기어", "오른쪽 손가락"):
        out.append((k, go([mv[k]], (0, 0, 1), np.arange(0, 40, 1.0), cur)))
        cur.append(mv[k])
    out.append(("가로 꼬치(오른쪽에서)", go([st["가로 꼬치"]], (1, 0, 0), range(0, 41, 2), cur)))
    return out


# ═════════════════ 목록 ═════════════════
base_make = lru_cache(None)(base_print)
left_make = lru_cache(None)(left_print)
right_make = lru_cache(None)(right_print)
rfin_make = lru_cache(None)(rfin_print)
PARTS = [
    dict(file="214-base.stl", label="받침(판과 기둥 둘, 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 서포트(허공을 받쳐 주는 가는 기둥)는 필요 없어요"),
    dict(file="214-left.stl", label="왼쪽 바퀴(이 12개 기어, 손가락, 손잡이 한 몸)", count=1, make=left_make,
         pose="평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="214-right.stl", label="오른쪽 기어(이 10개, 네모 축 한 몸)", count=1, make=right_make,
         pose="평평한 뒷면을 바닥에 놓고 네모 축이 위로 서게 뽑아요. 서포트 필요 없음"),
    dict(file="214-finger.stl", label="오른쪽 손가락(네모 구멍 대롱 한 몸)", count=1, make=rfin_make,
         pose="넓은 면을 바닥에 놓고 짧은 대롱이 위로 서게 뽑아요. 서포트 필요 없음"),
]
SKEWERS = [
    dict(len=SK_X, count=1, use="가로 꼬치(오른쪽 기둥 끝의 옆 구멍에 가로질러 꽂아 오른쪽 바퀴를 막음)", at=[]),
    dict(len=SK_AN, count=len(H_AN), use="받침 꼬치(받침 판을 지나 뒤판에)", at=list(H_AN)),
    dict(len=SK_LOCK, count=1, use="잠금 꼬치(왼쪽 바퀴 가운데 덩이의 옆 구멍에 꽂아 왼쪽 바퀴를 막음)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


def _cut_text():
    by = {}
    for q in SKEWERS:
        by[q["len"]] = by.get(q["len"], 0) + q["count"]
    return ", ".join(f"{k} mm {v}개" for k, v in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
TURN_TXT, HALF_TXT = 4.8, 2.4                     # 멈춤에서 멈춤까지, 가운데 자세에서 멈춤까지의 바퀴 수(글). 입체로 잰 값과 맞는지 검사
LASH_TXT, WOB_TXT, STOP_TXT = 3, 4, 4             # 손잡이가 헛도는 각, 오른쪽 손가락이 네모 축에서 흔들리는 각, 멈추는 각이 달라지는 폭(도, 올림)

W30 = (2 * (R0R - (R0R - 1.0) * 30 / (OUT_R - 1.0)), finger_w(False, 30.0))     # 오른쪽 손가락의 폭(축에서 30 mm): 원본, 여기
GUIDE = dict(
    principle="멈추개는 태엽을 너무 많이 감지 못하게 바퀴 수를 정해 두는 장치예요. 이가 12개인 기어와 10개인 기어가 물려 있고, 앞면에 손가락 모양 막대가 하나씩 붙어 있어요. "
              f"잇수가 달라서 왼쪽 기어가 한 바퀴 돌 때마다 오른쪽 손가락은 72도씩 어긋나요. 그래서 두 손가락은 서로 비켜 지나가다가 다섯 바퀴 만에 마주쳐서 걸려요. 멈춤에서 멈춤까지 왼쪽 기어는 {TURN_TXT:g}바퀴만 돌 수 있어요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞면에 대요. 둥근 홈이 파인 굵은 기둥이 왼쪽, 끝에 옆 구멍이 있는 기둥이 오른쪽에 와요. {SK_AN} mm 꼬치 {len(H_AN)}개를 {'·'.join(H_AN)} 구멍에 꽂아 뒤판 뒤로 2 mm 나오게 밀어요.",
        "손잡이가 달린 왼쪽 바퀴를 왼쪽 기둥에 끝까지 끼워요. 손가락이 왼쪽을, 손잡이가 오른쪽을 보게 해요.",
        f"왼쪽 바퀴의 가운데 덩이에 옆 구멍이 있어요. {SK_LOCK} mm 꼬치를 위에서 꽂아, 위아래로 튀어나오지 않게 밀어 넣어요. 꼬치가 기둥의 홈에 걸려서 바퀴가 앞으로 빠지지 않아요. 바퀴가 가볍게 도는지 봐요.",
        "왼쪽 손가락이 똑바로 왼쪽을 보게 붙잡고, 오른쪽 기어를 오른쪽 기둥에 끝까지 끼워요. 기어 앞의 네모 축이 비뚤지 않고 반듯해야 해요. 비뚤면 빼서 조금 돌려 다시 끼워요.",
        "두 기어를 그대로 둔 채, 오른쪽 손가락의 네모 구멍을 네모 축에 끝까지 끼워요. 오른쪽 손가락도 똑바로 왼쪽을 보게 해요. 두 손가락이 모두 왼쪽을 보면 맞아요.",
        f"오른쪽 기둥 끝의 옆 구멍에 {SK_X} mm 꼬치를 오른쪽에서 가로질러 꽂아, 양쪽으로 똑같이 나오게 해요. 이제 오른쪽 기어와 손가락이 빠지지 않아요.",
        f"두 손가락이 왼쪽을 보는 자세에서 시작해요. 손잡이를 시계 반대 방향으로 천천히 돌려요. 두 손가락이 서로 비켜 지나가다가, {HALF_TXT:g}바퀴쯤에서 두 기어 사이 아래쪽에서 마주쳐 멈춰요.",
        f"이번에는 시계 방향으로 돌리며 바퀴 수를 세요. {TURN_TXT:g}바퀴쯤 돌면 두 기어 사이 위쪽에서 다시 마주쳐 멈춰요.",
    ],
    ask=[
        "왼쪽 손가락이 똑바로 오른쪽을 볼 때마다 손잡이를 멈추고 오른쪽 손가락이 어디를 보는지 적어 봐요. 한 바퀴마다 몇 도씩 달라지나요?",
        "두 기어의 이 수가 똑같이 12개라면 두 손가락은 어떻게 될까요?",
    ],
    simplify=[],
    note="층 높이는 0.2 mm, 벽은 4겹(바깥 테두리를 네 번 찍는 두께, 1.6 mm)으로, 위아래 면은 1.2 mm 넘게 해요. 채움(속을 채우는 비율)은 15퍼센트면 돼요. "
         "기둥이 뻑뻑하면 구멍 안쪽을 사포로 다듬고 연필심 가루를 묻혀요. 네모 축이 안 들어가면 네모 구멍의 모서리를 사포로 다듬어요. 멈춤에 닿으면 더 세게 밀지 않아요.",
)
GUIDE["simplify"] = [
    f"두 기어의 이 수 12와 10, 이의 크기, 두 축 사이 {CD:g} mm, 두 손가락의 길이(축에서 끝까지 {OUT_L:g}과 {OUT_R:g} mm)는 3D 모델과 같은 크기예요. 두 축만 오른쪽으로 {abs(XL - (-0.75 * UNIT)):.2f} mm 옮겨 뒤판 한가운데에 맞췄어요. 이는 {BL:g} mm 얇게 했어요. 프린터가 부품을 0.3 mm쯤 통통하게 뽑아도 끼지 않고 돌게 하려는 거예요.",
    "책 그림의 손가락 각대로면 두 손가락이 영원히 만나지 않아요. 그래서 3D 모델처럼 오른쪽 손가락을 19.4도 돌려 붙인 자리로 만들었어요.",
    f"손가락 끝을 반지름 1 mm 의 둥근 끝에서 폭 {2 * TIP_W:g} mm 의 뭉툭한 쐐기로 바꿨어요. 멈출 때 비스듬한 두 면이 서로 맞닿아요. 끝끼리 미끄러지지 않고 부딪치게 하려는 거예요. 그래서 멈춤 사이가 4.81바퀴에서 {TURN_TXT:.2f}바퀴로 아주 조금 줄었어요.",
    f"오른쪽 손가락은 뿌리가 굵고, 끝의 머리 쪽으로 갈수록 막대가 가늘어요. 축에서 30 mm 떨어진 곳의 폭이 {W30[0]:.1f} mm 에서 {W30[1]:.1f} mm 로 줄었어요. 기어 이와 막대 사이에 손이 끼어도 덜 아프게 하려는 거예요. 대신 두껍게 해서, 기어 테를 세게 밀어도 부러지지 않아요.",
    f"부러지지 않게 두껍게 했어요. 기어는 5 mm 에서 {GW:g} mm 로, 손가락은 2 mm 에서 {T_F:g} mm 로 했어요. 손가락과 남의 기어 앞면 사이는 0.5 mm 에서 {GAP_F:g} mm 로 벌렸어요. 오른쪽 손가락의 끝 쪽 앞면은 비스듬히 낮춰서, 손잡이를 쥔 손가락이 닿지 않아요. 바퀴가 조금 기울어도 닿지 않아요.",
    f"모델은 기어와 함께 도는 지름 5 mm 축인데, 여기는 돌지 않는 기둥 둘레를 바퀴가 돌아요. 두 기둥은 속이 빈 대롱이에요. 왼쪽 기둥은 뒤쪽 지름 {2 * PL_B:g} mm 와 앞쪽 {2 * PL_R:g} mm, 오른쪽 기둥은 뒤쪽 {2 * PR_B:g} mm 와 앞쪽 {2 * PR_F:g} mm 예요. 두 바퀴 뒤에는 모델에 없는 받침 판이 있어요.",
    f"오른쪽 네모 축은 한 변이 7 mm 에서 {2 * SQ:g} mm 로, 손가락의 둥근 뿌리는 지름 15 mm 에서 {2 * COL_R:g} mm 로 커졌어요. 속으로 기둥이 지나가야 해서예요. 왼쪽 바퀴는 네모 축 없이 기어와 손가락과 손잡이를 한 몸으로 뽑아요.",
    f"손잡이는 축에서 14 mm 떨어진 지름 3.5 mm 에서, {R_H:g} mm 떨어진 지름 {2 * HAN_R:g} mm 로 바꿨어요. 쥐기 쉽고 가볍게 돌아요.",
    f"바퀴 수를 알려 주는 표시등 네 개는 뺐어요. 출력 부품으로는 불을 켤 수 없어요. 손잡이가 돈 바퀴를 직접 세어요. 기어를 뒤판에서 15.5 mm 앞이 아니라 {Z_G0:g} mm 앞에 두었어요.",
    f"이와 구멍에 틈이 있어서 손잡이는 {LASH_TXT}도 안쪽으로, 오른쪽 손가락은 네모 축에서 {WOB_TXT}도 안쪽으로 흔들려요. 그래서 멈추는 자리도 {STOP_TXT}도 안에서 조금씩 달라질 수 있어요.",
]


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def walls():
    out = {}
    for p in PARTS:
        m, z, w, ta = p["make"](), 0.25, 99.0, 0.0
        while z < m.bounding_box()[5]:
            s = K.D.man_slice(m, z)
            if not s.is_empty:
                w = min(w, K.min_wall(s) or 99.0)
                ta = max(ta, K.D.thin_area(s.simplify(0.01), K.MIN_WALL))
            z += 0.5
        out[p["label"].split("(")[0]] = (w, ta)
    return out


VARS = ((0.0, 16.0), (0.3, 16.0), (-0.3, 16.0), (0.0, 10.0), (0.3, 10.0), (-0.3, 10.0))
OFFS = (-1.5, -1.25, -1.0, -0.5, 0.5, 1.0, 1.25, 1.5)     # 참고로 보는 오른쪽의 틀어짐(도)
JOBS = (("anchor_pull()",),) + tuple((f"pinch({k!r}, {g}, {d})",) for k in ("앞 층", "오른쪽 기어와 왼쪽 손가락·덩이", "왼쪽 기어와 오른쪽 손가락") for g, d in VARS) + (tuple(f"pinch('기어끼리', {g}, {d})" for g, d in VARS),) + tuple((f"pinch('왼쪽 기어와 오른쪽 손가락', 0.0, {d}, {o})",) for d in (16.0, 10.0) for o in OFFS) + tuple(
    (f"sweep({i})",) for i in range(4)) + tuple((f"play({i})",) for i in range(PLAY_N)) + (("fat(0)", "fat(1)", "fat(2)", "slim()"), ("mesh_track()", "solid_stops()", "play_near()", "keep_report()"), ("assembly_path()", "finger_scan()", "walls()"), ("slack_deg()", "stop_range()", "stress_rows()", "slam()", "lock_mu()"))
N_RUN = 7                                        # 한꺼번에 도는 파이썬 수


def run_jobs():
    """오래 걸리는 셈을 파이썬 일곱에 나눠 맡김(셈 자체는 같음). 파이썬을 셈마다 새로 켜지 않고, 남은 셈을 차례로 받아 가게 함. 꼬치 굵기는 환경 변수로 넘김"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    todo, out = deque(JOBS), {}

    def work(_):
        p = subprocess.Popen([sys.executable, os.path.abspath(__file__), "--work"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, env=env)
        try:
            while todo:
                try:
                    j = todo.popleft()
                except IndexError:
                    break
                pickle.dump(j, p.stdin)
                p.stdin.flush()
                try:
                    out.update(pickle.load(p.stdout))
                except EOFError:
                    raise RuntimeError(f"셈이 멈춤: {j}") from None
        finally:
            p.stdin.close()
            p.wait()
    with ThreadPoolExecutor(N_RUN) as ex:
        list(ex.map(work, range(N_RUN)))
    return out


def check():
    J = run_jobs()
    rows = []
    add = lambda n, ok, t: rows.append(K.row(n, bool(ok), t))   # noqa: E731
    st = statics()
    x0, x1, y0, y1 = XL - OUT_L, XR + OUT_R, YC - OUT_L, YC + OUT_L
    bb = st["받침"].bounding_box()
    x0, x1, y0, y1 = min(x0, bb[0]), max(x1, bb[3]), min(y0, bb[1]), max(y1, bb[4])
    add("자리: 꼬치가 뒤판 구멍에, 모든 부품이 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in H_AN) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y0 >= K.BASE_TOP and y1 <= K.BOARD_Y[1] and min(plate2d().exterior.distance(Point(*K.hole(h))) for h in H_AN) >= K.FIT_D / 2 + 2,
        f"받침 꼬치 {'·'.join(H_AN)}. 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm")
    off, cnt = J["mesh_track()"]
    ss, s2 = J["solid_stops()"], (stop_at(-1), stop_at(1))
    tn = (ss[1] - ss[0]) / 360 if ss else 0.0
    add("원본과 같은 움직임(입체로 잼): 이 12 대 10 으로 서로 반대로 돌고, 멈춤에서 멈춤까지 4.81바퀴(0.02바퀴 안)", ss and cnt == (ZL, ZR) and off < 0.05 and abs(tn - TURNS0) < 0.02 and max(abs(a - b) for a, b in zip(ss, s2)) < 0.1 and abs(tn - TURN_TXT) < 0.05 and abs((ss[1] - T_ASM) / 360 - HALF_TXT) < 0.05,
        f"실제 단면의 이 {cnt[0]}개와 {cnt[1]}개. 왼쪽을 61도마다 붙잡고 잰 오른쪽 기어의 자리가 1.2배에서 벗어난 것 최대 {off:.3f}도. 실제 입체의 손가락이 처음 닿는 왼쪽 손가락 각: 풀기 끝 {ss[0]:.2f}, 감기 끝 {ss[1]:.2f}도(평면 셈 {s2[0]:.2f}, {s2[1]:.2f}), 그 사이 {tn:.3f}바퀴(설계표 {TURNS0:.3f}). "
        "왼쪽 손가락이 오른쪽을 볼 때 오른쪽 손가락: " + ", ".join(f"{right_ang(360.0 * k) % 360:.0f}" for k in range(5)) + "도(설계표와 같음)")
    v, w = max((J[f"sweep({i})"] for i in range(4)), key=lambda q: q[0])
    add("실제 입체끼리 겹침 0(멈춤에서 멈춤까지 1도마다)", v <= TOL_V, f"모든 쌍 최대 {v:.4f} 세제곱 mm {w}")
    nv, far, gap, bv = J["play_near()"]
    pv, pw = max((J[f"play({i})"] for i in range(PLAY_N)), key=lambda q: q[0])
    add("놀음: 두 축이 구멍 틈만큼 다가와도 이가 안 겹치고, 멀어져도 물리고, 두 바퀴가 어느 쪽으로 끝까지 기울어도 손가락이 남의 기어에 안 닿음", max(nv, pv, bv) <= TOL_V and far > 1e-3 and gap > 0.3,
        f"틈 한쪽 {CLR:g} mm. 두 축이 {2 * CLR:g} mm 다가온 채 이 한 칸을 0.25도마다: 겹침 {nv:.4f}. {2 * CLR:g} mm 멀어져도 이가 닿음. 왼쪽 {TILT_L:.2f}도, 오른쪽 {TILT_R:.2f}도 기운 채 여덟 쪽씩 64가지, 한쪽만 앞으로 끝까지 나온 것도(오른쪽 바퀴는 제자리 각 그대로, 비켜 돌게 봐주지 않음), 손가락이 남의 기어 위를 지나는 자세마다: 겹침 최대 {pv:.4f} {pw}. 손잡이 덩이와 오른쪽 손가락 끝이 가장 가까울 때 {gap:.2f} mm")
    ft, (sw, st_) = [J[f"fat({i})"] for i in range(len(FAT))], J["slim()"]
    add("통통하거나 홀쭉하게 뽑혀도 돎(윤곽 한쪽 0.3 mm, 축 사이 0.3 mm 가까움, 0.2 mm 씩 겹침): 이 한 칸을 0.25도마다 오른쪽 기어가 놓일 자리가 있고, 멈추는 자리도 그대로", all(q[0] == 0 and q[2] >= 0.1 and abs(q[3] - TURNS0) < 0.05 and q[4] > 0.3 for q in ft) and sw > 1.0 and abs(st_ - TURNS0) < 0.05,
        "; ".join(f"윤곽이 저마다 한쪽 {e:g} mm 통통하고 축 사이 {abs(dp):g} mm 가까움: {q[1]}자세 가운데 자리 없는 자세 {q[0]}, 가장 좁은 빈자리 {q[2]:.2f}도, 멈춤 사이 {q[3]:.3f}바퀴, 손잡이 덩이와 오른쪽 손가락 끝 {q[4]:.2f} mm" for (e, dp), q in zip(FAT, ft))
        + f". 구멍과 기둥 사이의 틈은 도움으로 치지 않음. 저마다 0.3 mm 홀쭉하고 축 사이가 {0.3 + 2 * CLR:g} mm 멀어도 이가 헛넘지 않고(막힌 자리에서 겹친 넓이 {sw:.1f} 제곱 mm) 멈춤 사이 {st_:.3f}바퀴")
    near, fr, key = J["slack_deg()"]
    sr = J["stop_range()"]
    lash, wob = 2 * fr / RATIO, 2 * key
    wide = max(abs(q[3] - (s2[1] if q[0] > 0 else s2[0])) for q in sr)
    tx = GUIDE["simplify"][-1]
    add("헛도는 양을 입체로 재어 학생 글에 적음", lash <= LASH_TXT and wob <= WOB_TXT and wide <= STOP_TXT and all(f"{q}도" in tx for q in (LASH_TXT, WOB_TXT, STOP_TXT)),
        f"도는 쪽을 바꿀 때 손잡이 {2 * near / RATIO:.2f}도, 두 축이 벌어졌을 때 {lash:.2f}도. 오른쪽 손가락이 네모 축에서 흔들리는 폭 {wob:.1f}도. 이 틈을 모두 나쁜 쪽으로 쓰면 멈추는 각이 {wide:.1f}도 달라짐")
    vm, vr = min(q[4] for q in sr), min(q[5 - 1] / max(q[5], 1e-9) for q in sr)
    add(f"멈춤에서 끝끼리 비껴 미끄러지거나 쐐기처럼 박히지 않음: 되돌릴 때 맞걸리기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", vr >= LOCK_NEED and all(q[3] is not None for q in sr),
        f"틈을 모두 쓴 54가지 자세(오른쪽 손가락 틀어짐 아홉, 축 사이 셋, 두 끝)에서 모두 걸림. 부딪히는 면이 다가오는 거리와 스치는 거리의 비 최소 {vr:.2f}(마찰이 이보다 작으면 손을 놓을 때 저절로 풀림). 왼쪽 바퀴 1라디안에 다가오는 거리 최소 {vm:.1f} mm")
    kr = J["keep_report()"]
    add("손으로 당겨도 모양이 막음(입체를 조금씩 옮겨 처음 닿은 뒤 걸리는 부피 0.3 세제곱 mm 넘게)", all(b > 0.3 and d < 0.5 for d, b in kr.values()), "; ".join(f"{k} {d:.2f} mm 가서 {b:.1f}" for k, (d, b) in kr.items()))
    lk = J["lock_mu()"]
    lm, lat = min((x, k) for k, x in lk.items())
    rl = right_lock()
    add(f"손 힘이 치우치거나 비스듬해도 안 잠김: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", lm >= LOCK_NEED and rl < 1,
        f"손잡이의 뿌리·가운데·끝을 곧게, 축 쪽·바깥쪽·앞·뒤로 15도 비스듬히 밀 때 열다섯 경우의 최소 {lm:.2f}({lat[0]}, {lat[1]}). 구멍 두 끝과 턱 모두 같은 마찰. 오른쪽 바퀴는 마찰이 아무리 커도 기둥 마찰이 이가 미는 힘의 {rl:.2f}배뿐이라 안 잠김")
    nd = {(m, r): need_hand(m, r) for m in (0.2, 0.3, 0.5, 0.77) for r in (0.0, 2.0)}
    add("손 10 뉴턴으로 넉넉히 돌아감(천천히, 1초에 두 바퀴 모두 마찰 0.5 에서 5배·0.77 에서 1.1배 이상), 무게에 맡기는 부품 없음", all(HAND / nd[0.5, r] >= 5 and HAND / nd[0.77, r] >= 1.1 for r in (0.0, 2.0)),
        "손잡이 끝을 밀 때 드는 힘: " + ", ".join(f"마찰 {m:g} 에서 {nd[m, 0.0]:.2f}(1초 두 바퀴 {nd[m, 2.0]:.2f})" for m in (0.2, 0.3, 0.5, 0.77)) + f" 뉴턴. 두 바퀴의 무게 {mass()[0][0] * 9.81:.2f}와 {mass()[1][0] * 9.81:.2f} 뉴턴(속까지 꽉 찬 것으로 봄), 무거운 쪽을 들어 올리는 몫까지")
    sr2 = J["stress_rows()"]
    e, k, sf = J["slam()"]
    add(f"부러지지 않음(마찰 0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 눕힌 판 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(a < b for a, b, _ in sr2.values()),
        f"벽 4겹(1.6 mm)과 위아래 면(1.2 mm)만 힘을 받는 것으로 셈(두 기둥은 속 구멍이 있어 안팎의 벽이 만나 꽉 참). 손잡이를 10 뉴턴으로 밀어 멈춤에 댈 때, 멈춤에 댄 채 손잡이를 50 뉴턴으로 밀 때(손가락끼리 {max(q[2] for q in cases()['멈춤에 댄 채 손잡이를 50 뉴턴으로 밂']):.0f} 뉴턴), 왼쪽·오른쪽 기어 테나 손가락 끝을 10 뉴턴과 50 뉴턴으로 바로 밀어 두 멈춤에 댈 때(50 이면 손가락끼리 {max(q[2] for q in cases()['기어 테나 손가락 끝을 50 뉴턴으로 바로 밀어 멈춤에 댐']):.0f} 뉴턴), 오른쪽을 {HOLD:g} 뉴턴까지로 붙잡고 손잡이를 돌릴 때, 손가락 끝을 앞으로 10 뉴턴으로, 바퀴를 앞으로 50 뉴턴으로 당길 때, 1초에 두 바퀴로 돌리다 멈춤에 부딪힐 때(두 바퀴가 도는 에너지 {e:.1f} 뉴턴밀리미터를 오른쪽 손가락만 휘어 받는다고 보면 {sf:.0f} 뉴턴). "
        + "; ".join(f"{k_} {a:.1f}(한계 {b:.1f}, {c})" for k_, (a, b, c) in sr2.items()))
    ap = J["anchor_pull()"]
    add(f"받침 꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap.values()) <= PEG_PULL / 1.1, ", ".join(f"{k_} {x:.1f}" for k_, x in ap.items()) + " 뉴턴. 손 힘은 26방향·24자리·손잡이 높이 셋")
    fg, fw, fa = J["finger_scan()"]
    add(f"손잡이: 축에서 18 mm 이상, 끝이 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 멈춤에서 멈춤까지 내내 다른 것과 {FING_NEED:g} mm 이상(왼쪽 바퀴의 막힌 구멍 속에 든 기둥은 손이 안 닿아 뺌)", R_H >= 18 and Z_HAN <= TIP and fg >= FING_NEED and Z_HAN - Z_LOBE >= FING_L - 1e-6,
        f"축에서 {R_H:g}, 지름 {2 * HAN_R:g} 의 출력 손잡이, 끝이 뒤판에서 {Z_HAN:.1f}, 가장 가까운 것 {fw} {fg:.1f} mm({fa:.0f}도, 5도마다)")
    best = {}
    for g, d in VARS:
        al = {k_: q for s in PIN_SETS for k_, q in J[f"pinch({s!r}, {g}, {d})"].items()}
        k_, q = max(al.items(), key=lambda u: u[1][0])
        best[g, d] = (q[0], q[1], "·".join(k_))
    sg = lambda g, d: f"{best[g, d][0]:.1f}({best[g, d][2]}, 벌어진 각 {best[g, d][1]:.0f}도)"   # noqa: E731
    base = {k_: q for s in PIN_SETS for k_, q in J[f"pinch({s!r}, 0.0, 16.0)"].items()}
    add("손가락 끼임(공통 셈법, 둘레 점 0.5 mm, 0.25도마다, 실제 톱니 윤곽): 지름 16 이 12 로 눌리는 힘 31.8 뉴턴 아래. 윤곽이 0.3 mm 부풀거나 줄어도", all(best[g, 16.0][0] < PINCH_LIM for g in (0.0, 0.3, -0.3)) and len(base) >= 5,
        f"예외 없이 셈: 다른 부품이 먼저 덮은 자리도, 90도 넘게 벌어져 밀려나는 자리도 빼지 않음(뺀 자리 0곳). 가장 센 자리 {sg(0.0, 16.0)}, 부풀 때 {sg(0.3, 16.0)}, 줄 때 {sg(-0.3, 16.0)} 뉴턴. 짝마다: " + ", ".join(f"{'·'.join(k_)} {q[0]:.1f}" for k_, q in base.items())
        + f". 받침 판은 도는 것보다 {PLT_L - OUT_L:g} mm 넓어 판 가장자리에서 닫히는 틈이 없고, 바닥판까지는 {YC - OUT_L - K.BASE_TOP:.1f} mm")
    add("참고: 가는 손가락(지름 10 이 7.5 로 눌림)도 31.8 뉴턴 아래(예외 없이, 부풀거나 줄 때도)", all(best[g, 10.0][0] < PINCH_LIM for g in (0.0, 0.3, -0.3)), f"{sg(0.0, 10.0)}, 부풀 때 {sg(0.3, 10.0)}, 줄 때 {sg(-0.3, 10.0)} 뉴턴. 참고로만 적음(합격 기준 아님): 오른쪽이 틈만큼 틀어진 채 왼쪽 기어와 오른쪽 손가락 사이, " + "; ".join(f"지름 {d:g} " + ", ".join(f"{o:+g}도 {q[0]:.1f}(벌어진 각 {q[1]:.0f}도)" for o in OFFS for q in [max(J[f"pinch('왼쪽 기어와 오른쪽 손가락', 0.0, {d}, {o})"].values(), default=(0.0, 0.0))]) for d in (16.0, 10.0)) + " 뉴턴")
    pt = J["assembly_path()"]
    wv, wk = max((x, k_) for k_, x in pt)
    add("조립 순서대로 끼울 때 걸리는 데 없음", wv <= TOL_V, ", ".join(k_ for k_, _ in pt) + f": 겹침 최대 {wv:.4f} 세제곱 mm {wk if wv > 1e-6 else ''}")
    # 오른쪽 손가락을 네모 축에 끼우는 네 자리: 이 사이 홈 위(제자리)와 그 반대쪽은 똑같은 바퀴, 나머지 둘은 이 위
    turn = [affinity.rotate(gear2d(False), -90.0 * i, origin=(0, 0)).symmetric_difference(gear2d(False)).area for i in range(4)]
    add("네모 축에 어느 쪽으로 끼우든 글대로면(손가락이 이 사이 홈 위) 똑같은 바퀴가 됨", turn[2] < 0.01 and min(turn[1], turn[3]) > 100, f"제자리와 반대쪽으로 끼웠을 때 이의 모습이 다른 넓이 {turn[2]:.4f}, 옆으로 끼우면 {turn[1]:.0f} 제곱 mm 달라 눈에 보임")
    sq = [(36 * k + 45) % 90 - 45 for k in range(10)]
    add("오른쪽 기어를 어느 이에 물려 끼우든, 네모 축이 반듯한 것은 제자리와 반 바퀴 돈 자리뿐", [k for k, q in enumerate(sq) if q == 0] == [0, 5] and min(abs(q) for q in sq if q) >= 18, "이 하나씩 옮겨 물릴 때 네모 축이 비뚠 각: " + ", ".join(str(abs(q)) for q in sq) + "도")
    wl = J["walls()"]
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 자른 단면)", all(a >= K.MIN_WALL and t < 0.5 for a, t in wl.values()), "구멍 둘레 살과 2 mm 보다 얇은 곳의 넓이: " + ", ".join(f"{k_} {a:.2f}·{t:.2f}" for k_, (a, t) in wl.items()))
    ok, tx = True, []
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, zc = tm.face_normals[:, 2], tm.triangles_center[:, 2]
        oh = float(tm.area_faces[(nz < -0.72) & (zc > 0.05)].sum())
        wt, one = _watertight(m), len(m.decompose()) == 1
        ok = ok and wt and one and oh < 1.0 and max(b[3] - b[0], b[4] - b[1], b[5]) <= K.BED - 6 and abs(b[2]) < 1e-6
        tx.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}·{b[4] - b[1]:.0f}·{b[5]:.0f}(뜬 면 {oh:.2f}){'' if wt and one else ' 물샘'}")
    add("출력: STL 이 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(tx))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    want = {}
    for q in SKEWERS:
        want[q["len"]] = want.get(q["len"], 0) + q["count"]
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t for t in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼") if any(q in t for t in texts)]
    ok = not bad and cut == sorted(want.items()) and all(k_ % 5 == 0 and k_ >= 15 for k_ in want) and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] for h in H_AN) and SK_BACK == -K.BOARD_T - 2
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, f"{CUT_TXT}, 단계 {len(GUIDE['steps'])}개" if ok else f"틀림 {bad} {cut}")
    return rows


# ═════════════════ 그림 ═════════════════
T_FIG = 77.0                                      # 책 그림의 자세: 왼쪽 손가락 77도, 오른쪽 손가락 15.6도
SKC = ("#c8a165", "#6b4f2a")
COL = {"받침": ("#fde3c4", "#b45309"), "왼쪽 바퀴": ("#93c5fd", "#1e40af"), "오른쪽 기어": ("#a7d8c8", "#0f766e"), "오른쪽 손가락": ("#fbbf24", "#92400e")}
ORDER = [f"받침 꼬치 {i + 1}" for i in range(len(H_AN))] + ["왼쪽 바퀴", "잠금 꼬치", "오른쪽 기어", "오른쪽 손가락", "가로 꼬치"]


@lru_cache(None)
def fronts(t):
    """앞모습. 왼쪽 바퀴는 기어·손가락·덩이·손잡이로, 오른쪽 기둥은 따로"""
    l_ = lambda g: affinity.translate(affinity.rotate(g, t, origin=(0, 0)), XL, YC)   # noqa: E731
    r_ = lambda g: affinity.translate(affinity.rotate(g, right_ang(t), origin=(0, 0)), XR, YC)   # noqa: E731
    return {"받침": plate2d(), "왼쪽 기둥": circ(PL_B, (XL, YC)), "오른쪽 기둥": circ(PR_F, (XR, YC)), "왼쪽 기어": l_(gear2d(True)), "왼쪽 손가락": l_(finger2d(True)), "덩이": l_(lobe2d()), "손잡이": l_(circ(HAN_R, (-R_H, 0))),
            "잠금 꼬치": l_(box(-X_LOCK - ROD_R, -SK_LOCK / 2, -X_LOCK + ROD_R, SK_LOCK / 2)), "오른쪽 기어": r_(gear2d(False)).difference(circ(BORE_F, (XR, YC))), "네모 축": r_(square2d()).difference(circ(BORE_F, (XR, YC))),
            "오른쪽 손가락": r_(finger2d(False).union(circ(COL_R))).difference(r_(square2d(SQ_CLR))), "가로 꼬치": box(XR - SK_X / 2, YC - ROD_R, XR + SK_X / 2, YC + ROD_R)}


def paint_front(f, t):
    q = fronts(t)
    lc, rc, fc, bc = COL["왼쪽 바퀴"], COL["오른쪽 기어"], COL["오른쪽 손가락"], COL["받침"]
    f.path(q["받침"], *bc, 0.9, 0.95)
    f.path(q["오른쪽 기어"], *rc, 0.9)
    f.path(q["왼쪽 기어"], *lc, 0.9)
    f.path(q["왼쪽 손가락"], "#3b82f6", lc[1], 1.0)
    f.path(q["오른쪽 손가락"], *fc, 1.0)
    f.path(q["네모 축"], *rc, 0.9)
    f.path(q["오른쪽 기둥"], *bc, 0.9)
    f.path(q["가로 꼬치"], *SKC, 0.9)
    f.path(q["덩이"], "#bfdbfe", lc[1], 1.0)
    f.path(q["잠금 꼬치"], "none", SKC[1], 1.0, 1.0, dash="3 2")
    f.path(q["손잡이"], "#60a5fa", lc[1], 1.0)


def turn_strip(f, drop_l, drop_r, angs, x0, y0, w, s, cols):
    """왼쪽 손가락이 오른쪽을 볼 때마다 오른쪽 손가락이 보는 쪽을 칸으로(glm 이 짠 함수)"""
    for k, ang in enumerate(angs):
        cx = x0 + w * (k + 0.5)
        f.at(cx, y0 + 48 * s, s)
        f.path(circ(RPL, (-CD / 2, 0)), "none", "#94a3b8", 0.8)
        f.path(circ(RPR, (CD / 2, 0)), "none", "#94a3b8", 0.8)
        f.path(affinity.translate(drop_l, -CD / 2, 0), *cols[0], 1.0)
        f.path(affinity.translate(affinity.rotate(drop_r, ang, origin=(0, 0)), CD / 2, 0), *cols[1], 1.0)
        f.text(cx, y0 + 96 * s + 16, f"{k + 1}번째: 마주쳐 못 지나감" if k == len(angs) - 1 else f"{k + 1}번째: {ang:.0f}도", "s", "middle", px=True)


def draw_assembly():
    f = K.Fig(1220, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽 옆에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 점선 = 덩이 속에 들어 있는 잠금 꼬치.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    paint_front(f, T_FIG)
    for h in H_AN:
        x, y = K.hole(h)
        f.path(circ(ROD_R, (x, y), 32), "none", "#1d4ed8", 1.2, 1.0, dash="3 2")
        f.text(x, y - 1.6, h, "hn")
    f.arc_arrow(XL, YC, 52, 115, 165)
    f.arc_arrow(XR, YC, 48, 65, 15)
    f.label(XL - 30, YC - 20, -112, 40, "왼쪽 기어(이 12개)", "start")
    f.label(XR + 25, YC - 18, 74, 34, "오른쪽 기어(이 10개)", "start")
    f.label(XL + 8, YC + 38, -20, 152, "왼쪽 손가락", "start")
    f.label(XR + 36, YC + 9, 78, 140, "오른쪽 손가락", "start")
    f.label(XL - 4.5, YC - 21, -70, 24, "손잡이", "start")
    f.label(XR, YC - 1, 30, 24, "가로 꼬치", "start")
    f.label(0, YC + 32, -6, 163, "받침", "start")
    f.text(820, 96, "오른쪽 옆에서 본 모습(왼쪽이 앞, 오른쪽이 뒤판)", "t", "start", px=True)
    f.at(1090, 640, 3.0)
    f.path(box(0, K.BOARD_Y[0], K.BOARD_T, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-64, 0, K.BOARD_T + 10, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    pj = lambda m: K.D.man_plan(tf(m, [[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, 0]])).simplify(0.02)   # noqa: E731
    al = all_solids(T_FIG)
    for k in ["받침"] + ORDER:
        f.path(pj(al[k]), *COL.get(k, SKC), 0.9, 0.9)
    zl = lambda z: -z   # noqa: E731
    f.label(zl(Z_FM), YC + 44, -78, 160, "왼쪽 손가락", "start")
    f.label(zl(Z_GM), YC - 34, -60, 32, "두 기어(같은 높이로 물림)", "start")
    f.label(zl(Z_HAN - 4), YC - 20, -80, 48, "손잡이", "start")
    f.label(zl(3), YC + 46, -36, 168, "받침 판", "start")
    f.text(20, 690, "왼쪽 손가락이 똑바로 오른쪽을 볼 때마다 오른쪽 손가락이 보는 쪽(시계 반대 방향으로 감을 때)", "t", "start", px=True)
    turn_strip(f, finger2d(True), finger2d(False), [right_ang(360.0 * k) % 360 for k in range(5)], 20, 706, 236, 1.2, (("#3b82f6", "#1e40af"), COL["오른쪽 손가락"]))
    K.notes(f, 868, ["● 한 바퀴마다 72도씩 어긋나다가, 다섯 번째에는 두 손가락이 서로 마주 봐서 지나가지 못하고 그 조금 앞에서 걸려요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 4가지와 치수(mm)", "h", "start", px=True)

    def put(sh, cx, cy, title, lines=(), inner=(), S=2.5):
        x0, y0, x1, y1 = sh.bounds
        hw, hh = (x1 - x0) / 2, (y1 - y0) / 2
        mv = lambda q: affinity.translate(q, -(x0 + x1) / 2, -(y0 + y1) / 2)   # noqa: E731
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.at(cx, cy, S)
        g.printed(mv(sh), 1.0)
        for q in inner:
            g.path(mv(q), "none", K.D.C["part_s"], 0.8, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, t in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, t, "s", "middle", px=True)
    holes = unary_union([circ(K.FIT_D / 2, K.hole(h)) for h in H_AN])
    put(plate2d().difference(holes), 240, 215, "받침(위에서 본 모습)", [f"두 기둥 사이 {CD:g}, 왼쪽 기둥 지름 {2 * PL_B:g}와 {2 * PL_R:g}, 오른쪽 기둥 지름 {2 * PR_B:g}와 {2 * PR_F:g}", f"판 두께 {Z_PL:g}, 높이 {PO_TOP:.0f}"], [circ(PL_R, (XL, YC)), circ(SHO_L, (XL, YC)), circ(PR_F, (XR, YC)), circ(SHO_R, (XR, YC))])
    put(gear2d(True).union(finger2d(True)).difference(circ(0.01)), 640, 200, "왼쪽 바퀴(앞에서 본 모습)", [f"이 {ZL}개, 바깥 지름 {2 * (RPL + MOD):g}, 두께 {GW:g}", f"손가락은 이 하나의 바로 위, 축에서 끝까지 {OUT_L:g}"], [finger2d(True), lobe2d(), circ(HAN_R, (-R_H, 0))])
    put(gear2d(False).difference(circ(BORE_F)), 960, 200, "오른쪽 기어(앞에서 본 모습)", [f"이 {ZR}개, 바깥 지름 {2 * (RPR + MOD):g}, 두께 {GW:g}", f"네모 축 한 변 {2 * SQ:g}, 구멍 지름 뒤 {2 * BORE_B:.1f}·앞 {2 * BORE_F:.1f}"], [square2d(), circ(BOSS_R)])
    put(finger2d(False).union(circ(COL_R)).difference(square2d(SQ_CLR)), 960, 520, "오른쪽 손가락(앞에서 본 모습)", [f"두께 {T_F:g}, 대롱까지 {Z_COL - Z_F0:.1f}, 축에서 끝까지 {OUT_R:g}"], S=3.0)
    side = K.D.man_slice(tf(left_local(), [[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0]]), 0.0)
    put(side, 560, 540, "왼쪽 바퀴를 반으로 자른 옆모습(위가 앞)", [f"높이 {Z_HAN - Z_G0:.0f}, 구멍 지름 뒤 {2 * BORE_LB:.1f}·앞 {2 * BORE_L:.1f}, 동그란 구멍 = 잠금 꼬치 자리", f"손잡이 지름 {2 * HAN_R:g}, 축에서 {R_H:g}"], S=3.0)
    K.notes(g, 712, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: 받침 1, 왼쪽 바퀴 1, 오른쪽 기어 1, 오른쪽 손가락 1"])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, q = GUIDE["steps"], fronts(T_ASM)
    base = [q["받침"], q["왼쪽 기둥"], q["오른쪽 기둥"]]
    left = [q["왼쪽 기어"], q["왼쪽 손가락"], q["덩이"], q["손잡이"]]
    rg, rf = [q["오른쪽 기어"], q["네모 축"]], [q["오른쪽 손가락"]]
    rt = rg + rf + [q["오른쪽 기둥"]]
    lk, cr, pg = [q["잠금 꼬치"]], [q["가로 꼬치"]], list(H_AN)
    w, u = fronts(stop_at(1)), fronts(stop_at(-1))
    full = lambda z: [z[k] for k in ("받침", "왼쪽 기어", "오른쪽 기어", "왼쪽 손가락", "오른쪽 손가락", "네모 축", "오른쪽 기둥", "가로 꼬치", "덩이", "손잡이")]   # noqa: E731
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=pg),
        dict(cap=T[2], new=left, old=base, sk_old=pg),
        dict(cap=T[3], new=lk, old=base + left, sk_old=pg, arrows=[(XL + X_LOCK, YC + 45, XL + X_LOCK, YC + 12)]),
        dict(cap=T[4], new=rg, old=base + left + lk, sk_old=pg),
        dict(cap=T[5], new=rf, old=base + left + lk + rg, sk_old=pg),
        dict(cap=T[6], new=cr, old=base + left + lk + rt, sk_old=pg, arrows=[(XR + 48, YC, XR + 14, YC)]),
        dict(cap=T[7], old=full(w), new=[w["왼쪽 손가락"].difference(w["덩이"]), w["오른쪽 손가락"]], spin=[(XL, YC, 53, 120, 170), (XR, YC, 49, 60, 10)]),
        dict(cap=T[8], old=full(u), new=[u["왼쪽 손가락"].difference(u["덩이"]), u["오른쪽 손가락"]], spin=[(XL, YC, 53, 170, 120), (XR, YC, 49, 10, 60)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것(마지막 두 칸은 마주친 손가락), 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, mv = GUIDE["steps"], statics(), movers(T_ASM)
    pr = lambda n, m: dict(kind="print", file=f"214-{n}.stl", solid=m)   # noqa: E731
    sk = lambda L, at, m: dict(kind="skewer", len=L, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=24, el=20, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"])] + [sk(SK_AN, h, st[f"받침 꼬치 {i + 1}"]) for i, h in enumerate(H_AN)]),
        dict(text=T[2], add=[pr("left", mv["왼쪽 바퀴"])]),
        dict(text=T[3], add=[sk(SK_LOCK, "잠금 꼬치", mv["잠금 꼬치"])]),
        dict(text=T[4], add=[pr("right", mv["오른쪽 기어"])]),
        dict(text=T[5], add=[pr("finger", mv["오른쪽 손가락"])]),
        dict(text=T[6], add=[sk(SK_X, "오른쪽 기둥", st["가로 꼬치"])]),
        dict(text=T[7] + " 그림은 돌리기 전의 모습이에요.", add=[]),
        dict(text=T[8] + " 그림은 돌리기 전의 모습이에요.", add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--work"]:
    while True:
        try:
            job = pickle.load(sys.stdin.buffer)
        except EOFError:
            break
        pickle.dump({k: eval(k) for k in job}, sys.stdout.buffer)
        sys.stdout.flush()
