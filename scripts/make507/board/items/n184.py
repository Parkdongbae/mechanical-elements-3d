# 184 사분원 걸쇠 장치 2 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m184.ts, 키트 kit/k184.ts(K184·gear184), 설계표 docs/mm507-sheets/184.md.
# 원문: 183 and 184 represent a modification of 181 and 182, the diagonal catches being superseded by two quadrants.
#
# 원본(모델 × 50 mm)에서 그대로: 피스톤 막대(동력)의 오르내림 40, 손잡이가 걸려 있는 각 0.4 rad(22.9도), 위 사분원 호 반지름 35, 아래 사분원 끝이 위 호에 얹히는 자리(위 축에서 -45도),
#   한 사분원의 호가 다른 사분원의 끝을 받치고, 호가 돌아 끝이 지나가면 놓음, 놓인 손잡이는 무게로 돌아가 밸브가 바뀜.
# 원본과 다르게 한 것은 GUIDE.simplify.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z -6~0). 조립 입체는 모두 이 좌표.
# 손잡이 각(도, 늘 0 이상): 아래 = 들린 각(축은 시계 방향), 위 = 눌린 각(축은 반시계 방향). 0 = 제 무게로 쉬는 자리. 막대 자리 q(mm): 0 = 맨 아래, 40 = 맨 위.
# 앞뒤(z) 쌓기: 판 0~7 · 홈 턱 0~11 · 멈춤 토막 4~20.6 · 막대 3.4~14.2(태핏 22.4) · 손잡이와 사분원 17~23(사분원 끝 26, 통 31, 추 39) · 귀 끝 ~38 · 막대 위 끝에 곧게 꽂은 손잡이 꼬치의 가운데 높이 8.2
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

if __name__ == "__main__":                                # 무거운 셈을 나눠 맡은 파이썬(start_jobs)
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K

NO = 184
NAME = "사분원 걸쇠 장치 2"
MODEL = "m184"
DEG = math.pi / 180
RT = math.sqrt(0.5)
U_ = K.UNIT

# ═════════════════ 원본 값(kit/k184.ts K184 × 50) ═════════════════
STROKE = 2 * 0.4 * U_                                    # 피스톤 막대 행정 40
A_HOLD = 0.4 / DEG                                       # 걸린 손잡이 각 22.9도
R_ARC = 0.7 * U_                                         # 위 사분원 호 반지름 35
PSI = -45.0                                              # 두 사분원이 만나는 자리(위 축에서 본 각)
M_AX = {"U": (0.08 * U_, 2.45 * U_), "L": (0.12 * U_, 1.16 * U_)}
M_XR = -0.525 * U_

H_AX = {"U": "K11", "L": "K5"}                           # 위 손잡이, 아래 손잡이 축(받침과 한 몸인 기둥)
AX = {k: K.hole(h) for k, h in H_AX.items()}
XR = -30.0                                               # 피스톤 막대 가운데 줄(H 열)
XP = (AX["U"][0] + R_ARC * math.cos(PSI * DEG), AX["U"][1] + R_ARC * math.sin(PSI * DEG))        # 두 호가 만나는 점
S_ARC = math.hypot(XP[0] - AX["L"][0], XP[1] - AX["L"][1])                                        # 아래 사분원 호 반지름
ARC = {"U": R_ARC, "L": S_ARC}

# ═════════════════ 앞뒤(z)·치수 ═════════════════
T = 7.0
ZS = 11.0
Z_ROD, Z_TAP = 14.2, 22.4
JH = (17.0, 23.0)                                        # 손잡이·사분원 층
HUB_H = 31.0                                             # 손잡이 통·추의 앞면
SHO = 16.6                                               # 기둥 턱(손잡이 뒤를 받침)
FOOT_R = 10.5
R_A, HUB_R, CLR = 6.5, 11.9, 0.2
Z_RT = SHO + 1.8                                         # 비탈이 끝나고 기둥이 제 굵기가 되는 높이
ROOT = 1.8                                               # 기둥 뿌리를 비탈로 굵게 한 높이와 폭
CONE, EAR_OUT, EAR_T, EAR_HALF, KEY_HALF, N_EAR, KEY_ALLOW = 50.0, 2.4, 3.6, 20.0, 23.0, 3, 0.35
KEY = {"U": 66.0, "L": 66.0}                             # 끼우는 각
SKR = K.SKEWER_D / 2
SK_BACK = -K.BOARD_T - 2.0

# 손잡이와 사분원
A_STOP = 0.5 / DEG                                       # 사분원 홈이 멈춤 토막에 걸리는 각 28.6도(걸린 각보다 5.7도 더)
LEV_HW, LEV_U = 5.0, 31.0                                # 손잡이 반폭, 위 손잡이 짧은 팔 길이
WR = {"U": 12.5, "L": 14.2}                              # 추(밸브 판) 반지름
WT_H = {"U": 39.0, "L": 39.0}                            # 추 앞면
RIB, SLIT, SKIN = 3.3, 0.9, 2.0                          # 추를 나누는 살과 틈, 틈 없이 남기는 뒷면(밸브 구멍을 덮음)
FILLS = (0.15, 0.3, 1.0)                                 # 속을 채우는 비율: 벽 네 겹에 이 셋으로 셈
WC = {"U": ((48.5, 0.0), (48.5, -5.0)), "L": ((-51.0, -8.0), (-51.0, -14.0))}      # 추의 두 끝(축에서)
DISC_R = {"U": 24.0, "L": 25.3}                         # 손잡이 층의 둥근 판: 축 가까이(힘이 센 곳)에 손가락이 못 들어가게 메움
GUSSET = Polygon([(0, 11.0), (-20.0, 10.5), (-46.0, 7.0), (-46.0, 0), (0, 0)])      # 아래 손잡이 팔의 윗변(태핏이 안 닿는 쪽)을 축 쪽으로 갈수록 넓힌 살
TIP_Z, TIP_A = 26.0, 10.0                                # 서로 걸리는 사분원 끝을 앞으로 더 두껍게 한 높이와 그 범위(끝에서): 맞걸린 채 손잡이를 세게 눌러도 끝이 안 부서지게
CUT_A = 8.0                                              # 위 손잡이의 둥근 판에서 아래 사분원이 들어올 자리를 멈춤 각보다 이만큼(도) 더 왼쪽까지 팜(오목한 모서리가 막대 쪽으로 다가가지 않게)
TAP_R = 4.0
TIP_R, END_R = 0.3, 1.2                                  # 서로 걸리는 사분원 끝 모서리 둥글림(0.4 노즐이 그릴 수 있는 만큼 뾰족하게: 끝끼리 걸치는 자리가 좁아짐), 반대쪽 모서리 둥글림
ECC_A = 115.0                                           # 비켜 둔 방향(만나는 점에서 걸리는 끝 쪽으로 잰 각)
ECC = {"U": 4.0, "L": 4.0}                               # 호의 가운데를 축에서 비켜 둔 거리
SPAN = {"U": 90.0, "L": 66.0}                            # 사분원이 펼쳐진 각
H_ST = {"U": "M11", "L": "N5"}                           # 사분원 홈 속 멈춤 토막과 그 꼬치
ST_L, ST_B = 12.0, 9.6                                    # 멈춤 토막(받침의 네모 구멍에 꽂아 두 손잡이를 면으로 멈추는 굵은 기둥): 도는 쪽 길이, 안팎 쪽 폭
Z_ST, Z_S0, Z_S1 = 14.8, 4.0, 20.6                        # 토막을 감싸는 받침 돌기 높이, 토막의 아래위 끝
BOSS_T = 6.5                                             # 토막을 감싸는 살
SLOT_W, ST_FIT = 0.4, 0.12                                # 홈과 토막 사이(안팎 쪽), 토막과 받침 구멍 사이
LOBE = {"U": Polygon([(18.0, 0), (30.0, 0), (38.0, 8.0), (33.0, 16.0), (20.0, 18.0), (12.0, 18.0)]).union(box(28.0, -8.5, 41.0, 2.0)), "L": Polygon([(12.0, 18.0), (12.0, -16.0), (26.0, -19.0), (37.0, -14.0), (41.5, -4.0), (41.5, 12.0), (24.0, 14.0)]).union(Polygon([(-5.0, 22.0), (-5.0, 23.4), (1.0, 25.5), (5.2, 30.0), (9.0, 30.0), (9.0, 20.0)]))}      # 홈 끝을 감싸는 살

# 피스톤 막대와 홈(n174·n180 의 등줄기)
NECK, FOOT = 6.0, 10.0
Z_FL, Z_FT, Z_L0, Z_BB = 3.0, 3.4, 5.2, 11.3               # 홈 바닥, 등줄기 밑, 비탈 시작, 태핏이 묻히는 높이
KG = 0.4
SLAB_HW = FOOT + KG + 4.6
SLAB_Y = (K.BASE_TOP + 0.5, 171.0)
ROD_Y = (10.5, 173.0)                                    # 맨 아래 자리에서 막대의 두 끝
Z_HO, D_HO = 8.2, 15.0                                   # 손잡이 꼬치 높이(막대 위 끝에 곧게), 구멍 깊이
SK_H, SK_AN, SK_ST = 45, 15, 35
H_ANCH = ("D3", "D14", "K14", "S14", "S3")
WIN = {"U": (44.5, 20.5), "L": (-50.0, 14.5)}            # 밸브 구멍(축에서)
WIN_R, WIN_RO, Z_WIN = 6.0, 8.5, 14.2
T_FILL = 3.0                                             # 손잡이가 지나가는 자리 밑을 메운 얇은 판(판 가장자리와 손잡이 사이에 손가락이 안 끼게)

HAND, HOLD = 10.0, 50.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
PEG_PULL = 15.0
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 13.2
SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX, FINE = 0.2, 2.0, 90.0, 0.1      # 끼임 셈: 손끝 마찰의 바닥값, 손가락이 굳는 꼴, 밀려나는 각, 다시 볼 때의 점 간격
TIP = 60.0
TOL_V = 0.01
NM = {"U": "위 손잡이", "L": "아래 손잡이"}


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=128):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=96):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((x, y, z0))


def _bx(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _sk(x, y, z0, z1):
    return _cyl(SKR, z0, z1, x, y, 32)


def _place(m, deg, x, y):
    return m.rotate((0.0, 0.0, deg)).translate((x, y, 0.0))


def _bb_hit(a, b, gap=0.0):
    P_, Q_ = a.bounding_box(), b.bounding_box()
    return all(P_[i] - gap <= Q_[i + 3] and Q_[i] - gap <= P_[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def along_y(prof, y0, y1):
    """(가로, 앞뒤) 단면을 y0~y1 로 늘인 입체"""
    return K.prism(prof, 0.0, y1 - y0).rotate((90.0, 0.0, 0.0)).translate((0.0, y1, 0.0))


def rot(g, a, c=(0.0, 0.0)):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def pol(r, deg, c=(0.0, 0.0)):
    return c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG)


def seg(a, b, w):
    return LineString([a, b]).buffer(w / 2, 24)


def _bis(f, lo, hi, n=45):
    """f(lo) 가 참, f(hi) 가 거짓일 때 바뀌는 자리"""
    for _ in range(n):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) else (lo, m)
    return (lo + hi) / 2


def sector(half, r, at):
    return Polygon([(0, 0)] + [pol(r, at + a) for a in np.linspace(-half, half, 13)])


# ═════════════════ 기둥의 귀와 열쇠 구멍 ═════════════════
EAR_AT = [90.0 + 360.0 / N_EAR * k for k in range(N_EAR)]
SG = {"U": 1.0, "L": -1.0}                               # 각이 커질 때 축이 도는 쪽(반시계 +)
Z_EAR = HUB_H + 0.25
EAR_TOP = Z_EAR + EAR_OUT * math.tan(CONE * DEG) + EAR_T


@lru_cache(None)
def ears():
    tn = math.tan(CONE * DEG)
    zb = Z_EAR - 0.5 * tn
    cone = _cone(R_A - 0.5, R_A - 0.5 + (EAR_TOP - zb) / tn, zb, EAR_TOP) ^ _cyl(R_A + EAR_OUT, zb, EAR_TOP, n=96)
    return K.prism(unary_union([sector(EAR_HALF, 20, a) for a in EAR_AT]), zb, EAR_TOP) ^ cone


def ear_plan():
    return unary_union([sector(EAR_HALF, 20, a) for a in EAR_AT]).intersection(circ(R_A + EAR_OUT)).difference(circ(R_A - 0.3))


def key_hole(w):
    """기둥이 도는 구멍 + 귀 셋이 지나는 열쇠 홈(자기 좌표)"""
    r = R_A + EAR_OUT + KEY_ALLOW
    return unary_union([circ(R_A + CLR)] + [sector(KEY_HALF, 20, a - SG[w] * KEY[w]).intersection(circ(r)) for a in EAR_AT])


# ═════════════════ 사분원 ═════════════════
TH_X = {w: math.atan2(XP[1] - AX[w][1], XP[0] - AX[w][0]) / DEG for w in "UL"}      # 두 호가 만나는 점의 각
# 사분원 호의 가운데를 축에서 조금 비켜 둠(걸리는 끝으로 갈수록 반지름이 커짐): 상대가 누르는 힘이 늘 놓인 쪽을 쉬는 자리로 돌려, 마찰로 붙지 않게
ARC_C = {w: np.array(pol(ECC[w], TH_X[w] - SG[w] * ECC_A)) for w in "UL"}
ARC_R = {w: float(np.linalg.norm(np.array(pol(ARC[w], TH_X[w])) - ARC_C[w])) for w in "UL"}


def pie(w, a0, a1, r_tip):
    """사분원 w 의 부채꼴(a0~a1 도, 바깥 두 모서리 둥글림). 호는 가운데 ARC_C, 반지름 ARC_R 인 원"""
    u = np.array([pol(1.0, a) for a in np.linspace(a0, a1, int((a1 - a0) / ARC_STEP) + 2)])
    b = u @ ARC_C[w]
    q = u * (b + np.sqrt(b * b - ARC_C[w] @ ARC_C[w] + ARC_R[w] ** 2))[:, None]
    return Polygon([(0, 0), *q]).buffer(-r_tip).buffer(r_tip, 64)


def stop_at(w):
    """멈춤 토막 자리: (축에서 거리, 각)"""
    p, c = K.hole(H_ST[w]), AX[w]
    return math.hypot(p[0] - c[0], p[1] - c[1]), math.atan2(p[1] - c[1], p[0] - c[0]) / DEG


def stop_block(w, grow=0.0):
    """멈춤 토막의 단면(축을 원점으로, 손잡이 각 0 의 자리)"""
    r, th = stop_at(w)
    R_ = 20.0 + ST_B / 2                                 # 안팎 옆면을 같은 반지름으로 볼록하게: 어느 쪽으로 돌려 끼워도, 위아래 어느 홈에도 맞음
    b = box(r - ST_B / 2, -ST_L / 2, r + ST_B / 2, ST_L / 2).intersection(circ(R_, (r + ST_B / 2 - R_, 0.0), 180)).intersection(circ(R_, (r - ST_B / 2 + R_, 0.0), 180))
    return affinity.rotate(b.buffer(-1.0 + grow).buffer(1.0), th, origin=(0, 0))


def slot_win(w):
    """굽은 홈: (안쪽·바깥 반지름, 두 끝의 각)"""
    r, th = stop_at(w)
    e = sorted((th, th - SG[w] * A_STOP))
    b = math.asin((ST_L / 2 + 0.01) / r) / DEG
    return r - ST_B / 2 - SLOT_W, r + ST_B / 2 + SLOT_W, e[0] - b, e[1] + b


@lru_cache(None)
def slot_poly(w):
    """멈춤 토막이 다니는 굽은 홈(자기 좌표). 두 끝은 토막의 옆면과 나란한 평면이라 면으로 닿음"""
    r, th = stop_at(w)
    r0, r1, *_ = slot_win(w)
    e, L_ = sorted((th, th - SG[w] * A_STOP)), ST_L / 2 + 0.01
    lo = affinity.rotate(box(0.0, -L_, 60.0, 60.0), e[0], origin=(0, 0))
    hi = affinity.rotate(box(0.0, -60.0, 60.0, L_), e[1], origin=(0, 0))
    ring = Point(0, 0).buffer(r1, 180).difference(Point(0, 0).buffer(r0, 180))
    g = max(K.D.polys(ring.intersection(lo).intersection(hi)), key=lambda p: p.area)
    return g.buffer(-0.8).buffer(0.8, 24)


ARC_STEP = 0.05                                          # 사분원 호를 그리는 변의 각(도): 호와 변 사이 0.00001 mm 아래


def quad_raw(w, d):
    """사분원(자기 좌표, 굽은 홈은 메운 모양). d = 끝을 만나는 점에서 물린 각(둥근 모서리만큼 맞춤)"""
    t = TH_X[w] - SG[w] * A_HOLD
    a0, a1 = (t - d, t - d + SPAN[w]) if w == "U" else (t + d - SPAN[w], t + d)
    tip = pie(w, a0, a0 + 30, TIP_R) if w == "U" else pie(w, a1 - 30, a1, TIP_R)
    return pie(w, a0, a1, END_R).union(tip).buffer(0)


@lru_cache(None)
def tip_shift():
    """끝을 얼마나 내밀면 걸린 각이 꼭 A_HOLD 가 되는가(상대 사분원의 둥근 호에 닿는 자리로 찾음)"""
    out = {}
    for w, o in (("U", "L"), ("L", "U")):
        disc = circ(ARC_R[o], tuple(np.array(AX[o]) + ARC_C[o]), 1800)
        out[w] = _bis(lambda d: rot(quad_raw(w, d), SG[w] * A_HOLD, AX[w]).intersection(disc).area < 1e-7, -3.0, 6.0, 40)   # noqa: B023
    return out


@lru_cache(None)
def quad_plan(w):
    return quad_raw(w, tip_shift()[w])


@lru_cache(None)
def quad_rough(w):
    """변을 줄인 사분원(원래 윤곽에서 0.002 mm 안): 0.002 mm 가 문제되지 않는 셈에서 빠르게"""
    return quad_plan(w).simplify(0.002)


def weight_plan(w):
    return LineString(WC[w]).buffer(WR[w], 48)


@lru_cache(None)
def weight_slits(w):
    """추를 가는 살로 나누는 틈(앞에서 파고 뒷면 SKIN 은 남김): 살이 벽 네 겹의 두 배보다 얇아 채움이 달라도 늘 꽉 차게 뽑힘(n179 방식)"""
    c, r = Point(*np.mean(WC[w], axis=0)), WR[w]
    p, n = RIB + SLIT, 2 * int((r - RIB) / (RIB + SLIT)) + 1
    bars = [box(c.x + (k - (n - 1) / 2) * p - SLIT / 2, c.y - 40, c.x + (k - (n - 1) / 2) * p + SLIT / 2, c.y + 40) for k in range(n)]
    return unary_union([K.D.polys(b.intersection(weight_plan(w).buffer(-RIB)))[0] for b in bars if b.intersection(weight_plan(w).buffer(-RIB)).area > 2.0])


L_FAR = max(S_ARC, float(np.linalg.norm(np.array(pol(ARC_R["L"], TH_X["L"] + 26.0)) + ARC_C["L"])))      # 아래 사분원이 위 손잡이 쪽으로 뻗는 가장 먼 거리


@lru_cache(None)
def lever_plan(w):
    """손잡이 층 모두: 태핏이 치는 팔, 추(밸브 판), 사분원, 축 둘레의 둥근 판"""
    disc = circ(DISC_R[w])
    if w == "U":                                         # 아래 사분원이 들어오는 자리는 파냄
        disc = disc.difference(unary_union([rot(circ(L_FAR + 0.6, (AX["L"][0] - AX["U"][0], AX["L"][1] - AX["U"][1]), 180), -a) for a in np.arange(A_HOLD - 1.5, A_STOP + CUT_A, 0.5)]))
    g = [circ(HUB_R), disc, seg((0, 0), (WC[w][0][0], 0), 2 * LEV_HW), weight_plan(w)]
    g += [seg((0, 0), (-LEV_U, 0), 2 * LEV_HW) if w == "U" else GUSSET, LOBE[w]]
    q = quad_rough(w)
    body = unary_union([*g, q]).difference(slot_poly(w))
    tip = circ(9.0, pol(ARC[w], TH_X[w] - SG[w] * A_HOLD))      # 사분원 끝은 그대로 두고 나머지 오목한 모서리만 둥글림
    body = unary_union([body, body.buffer(1.5).buffer(-1.5).difference(tip).difference(slot_poly(w))])
    return max(K.D.polys(shapely.set_precision(body, 1e-4)), key=lambda p: p.area)      # 꼭짓점을 0.0001 mm 눈금에 맞춤: 거의 겹친 점을 없앰


def arm_plan(w):
    """추까지 두껍게 이은 팔(아래 손잡이만: 위 손잡이는 넓은 사분원이 추까지 이어지고, 멈춤 꼬치가 앞으로 나와야 함)"""
    return unary_union([circ(HUB_R), weight_plan(w)] + ([seg((0, 0), (WC[w][0][0], 0), 2 * LEV_HW), GUSSET] if w == "L" else []))


@lru_cache(None)
def tip_pad(w):
    """두껍게 한 사분원 끝: 멈춤 꼬치가 다니는 홈 둘레 2.5 mm 는 뺌(꼬치가 앞으로 4 mm 넘게 나와 있어야 하므로)"""
    g = quad_plan(w).intersection(circ(TIP_A, pol(ARC[w], TH_X[w] - SG[w] * A_HOLD))).difference(slot_poly(w).buffer(2.5))
    return max(K.D.polys(shapely.set_precision(g, 1e-4)), key=lambda p: p.area)


# ═════════════════ 움직임 ═════════════════
def lever_at(w, a, off=(0.0, 0.0)):
    return rot(lever_plan(w), SG[w] * a, (AX[w][0] + off[0], AX[w][1] + off[1]))


def pad_y(w, a):
    """손잡이 w 가 a 도일 때 닿아 있는 태핏(둥근 끝) 가운데 높이"""
    d = AX[w][0] - XR
    h = (LEV_HW + TAP_R + 0.005) / math.cos(a * DEG)
    return AX["L"][1] + d * math.tan(a * DEG) - h if w == "L" else AX["U"][1] - d * math.tan(a * DEG) + h


PAD = {"L": pad_y("L", A_STOP) - STROKE, "U": pad_y("U", A_STOP)}          # 막대가 맨 아래일 때 두 태핏의 높이


def tap_plan(w):
    """태핏(막대가 맨 아래일 때): 손잡이를 미는 둥근 끝에서 손잡이 반대쪽으로 막대 끝까지 곧게 이은 줄기(태핏 뒤와 손잡이 사이로 손가락이 못 들어가게)"""
    return LineString([(XR, PAD[w]), (XR, ROD_Y[0] + TAP_R if w == "L" else ROD_Y[1] - TAP_R)]).buffer(TAP_R, 32)


@lru_cache(None)
def tap_angle(w, q):
    """막대가 q 만큼 올라갔을 때 태핏이 미는 손잡이 각(안 닿으면 0)"""
    y = PAD[w] + q
    f = (lambda a: pad_y("L", a) < y) if w == "L" else (lambda a: pad_y("U", a) > y)
    return _bis(f, 0.0, 40.0, 40) if f(0.0) else 0.0


@lru_cache(None)
def quad_tip(w):
    """걸리는 끝의 둥근 모서리(반지름 TIP_R)의 가운데(자기 좌표). 호에 안쪽으로, 곧은 옆변에 나란히 닿는 원"""
    t = TH_X[w] - SG[w] * A_HOLD + (-1.0 if w == "U" else 1.0) * tip_shift()[w]      # 곧은 옆변의 각
    d, n, r = np.array(pol(1.0, t)), np.array(pol(1.0, t - SG[w] * 90.0)), ARC_R[w] - TIP_R
    m = -TIP_R * n - ARC_C[w]
    k = m @ d
    return tuple(float(v) for v in (-k + math.sqrt(k * k - m @ m + r * r)) * d - TIP_R * n)


@lru_cache(None)
def quad_free(au, al):
    """두 사분원이 조금도 안 겹치는가(허용값 없음): 한쪽 끝의 둥근 모서리 원이 다른 사분원에서 제 반지름 넘게 떨어져 있음을 두 쪽 다 봄"""
    ang = {"U": SG["U"] * au, "L": SG["L"] * al}
    for w, o in (("U", "L"), ("L", "U")):
        x, y = pol(1.0, ang[w])
        c = quad_tip(w)
        p = (AX[w][0] + c[0] * x - c[1] * y - AX[o][0], AX[w][1] + c[0] * y + c[1] * x - AX[o][1])
        x, y = pol(1.0, -ang[o])
        if shapely.distance(_prep(o), shapely.Point(p[0] * x - p[1] * y, p[0] * y + p[1] * x)) < TIP_R:
            return False
    return True


@lru_cache(None)
def _prep(w):
    g = quad_plan(w)
    shapely.prepare(g)
    return g


def settle(w, a, other, lo=0.0, push=True):
    """a 에 있던 손잡이가 상대에 밀려 들리거나(push) 무게로 돌아가는 각: 상대 사분원에 닿거나 lo(멈춤·태핏)까지. 닿기 0.0001도 앞(0.0001 mm)에서 멈춘 것으로 봄(호를 그린 변의 오차보다 크게)"""
    ok = lambda x: quad_free(round(x, 5), round(other, 5)) if w == "U" else quad_free(round(other, 5), round(x, 5))   # noqa: E731
    if not ok(a):                                        # 상대의 호가 이 손잡이를 밀어 올림(호의 가운데가 비켜나 있어 상대가 들리는 만큼 조금씩 들림)
        if not push:
            return a
        b = a
        while not ok(b) and b < 45.0:
            b += 0.1
        return _bis(ok, b, b - 0.1, 16) + 1e-4
    while a - 0.25 >= lo and ok(a - 0.25):
        a -= 0.25
    b = max(lo, a - 0.25)
    return b if ok(b) else _bis(ok, a, b, 16) + 1e-4


def ride(up_qs, dn_qs, turns=1):
    """천천히 오르내림(맨 아래에서 시작): 막대는 손이 움직이고, 손잡이는 태핏이 밀거나 제 무게로 돌아가다 상대 사분원·태핏·멈춤에 얹힘. [(막대, 위 각, 아래 각, 오름?)]"""
    out, a = [], {"U": A_STOP, "L": 0.0}
    for _ in range(turns):
        for up, qq in ((True, up_qs), (False, dn_qs)):
            for q in qq:
                q = float(q)
                for k, v in enumerate(("L", "U") if up else ("U", "L")):          # 태핏이 미는 쪽 먼저, 그다음 놓인 쪽
                    t = tap_angle(v, q)
                    a[v] = max(t, settle(v, max(a[v], t), a["U" if v == "L" else "L"], t, k == 1))
                out.append((q, a["U"], a["L"], up))
    return out


@lru_cache(None)
def cycle(step=0.5, turns=1):
    qs = np.arange(0.0, STROKE + 1e-9, step)
    return ride(qs, qs[::-1], turns)


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def handle_local(w):
    """손잡이 뭉치(자기 좌표, 각 0): 손잡이 + 사분원 + 추(밸브 판) + 통"""
    tall = arm_plan(w).buffer(-0.03)                     # 옆면이 꼭 겹치지 않게 아주 조금 줄임
    m = K.prism(lever_plan(w).simplify(0.003), *JH) + K.prism(tall.simplify(0.003), JH[1] - 0.5, HUB_H)
    if WT_H[w] > HUB_H:
        m = m + K.prism(weight_plan(w).buffer(-0.06), HUB_H - 0.5, WT_H[w])
    m = m + K.prism(max(K.D.polys(tip_pad(w).intersection(lever_plan(w).simplify(0.003))), key=lambda p: p.area), JH[1] - 0.5, TIP_Z)
    r, z = R_A + CLR, JH[0] + ROOT + 0.5                 # 기둥이 도는 구멍: 뒤쪽은 기둥 뿌리의 비탈만큼 벌어짐(한 번에 돌려 깎은 모양)
    bore = mf.CrossSection([[(0.0, JH[0] - 1.0), (r + ROOT + 1.5, JH[0] - 1.0), (r, z), (r, 60.0), (0.0, 60.0)]]).revolve(384).rotate((0.0, 0.0, 0.41))      # 열쇠 홈의 모서리와 꼭짓점이 겹치지 않게 조금 돌림
    return m - bore - K.prism(key_hole(w).difference(circ(r - 0.1)), 0.0, 60.0) - K.prism(weight_slits(w), JH[0] + SKIN, 60.0)


def keel_profiles():
    """등줄기와 홈의 가로 단면(가로는 막대 가운데 줄에서, 앞뒤)"""
    zn = Z_L0 + FOOT - NECK
    keel = Polygon([(-FOOT, Z_FT), (FOOT, Z_FT), (FOOT, Z_L0), (NECK, zn), (NECK, Z_ROD), (-NECK, Z_ROD), (-NECK, zn), (-FOOT, Z_L0)])
    f, n = FOOT + KG, NECK + KG
    zl = Z_L0 + KG * math.tan(22.5 * DEG)
    zg = zl + f - n
    groove = Polygon([(-f, Z_FL), (f, Z_FL), (f, zl), (n, zg), (n, 40), (-n, 40), (-n, zg), (-f, zl)])
    return keel, groove


@lru_cache(None)
def rod_local():
    """피스톤 막대(맨 아래 자리의 조립 좌표): 등줄기 + 태핏 둘 + 위 끝의 손잡이 구멍"""
    m = along_y(affinity.translate(keel_profiles()[0], XR, 0), *ROD_Y)
    for w in "UL":
        m = m + K.prism(tap_plan(w), Z_BB, Z_TAP)
    q, w = K.FIT_D / 2, 0.5                               # 손잡이 구멍: 천장이 45도 비탈이고 끝이 조금 잘린 물방울 꼴(서포트 없이)
    drop = unary_union([circ(q, n=48), Polygon([(-q * RT, q * RT), (-w, q / RT - w), (w, q / RT - w), (q * RT, q * RT)])])
    return m - along_y(affinity.translate(drop, XR, Z_HO), ROD_Y[1] - D_HO, ROD_Y[1] + 1.0)


def boss_plan(w):
    """멈춤 토막을 감싸는 받침 돌기의 단면(조립 좌표)"""
    return affinity.translate(stop_block(w).buffer(BOSS_T, 16), *AX[w])


def stop_solid(w):
    """멈춤 토막(조립 좌표): 손잡이의 굽은 홈을 지나 받침의 네모 구멍에 꽂고, 가운데 구멍에 꼬치를 꽂아 뒤판에 고정"""
    return (K.prism(affinity.translate(stop_block(w), *AX[w]), Z_S0, Z_S1) - _cyl(K.FIT_D / 2, 0.0, 60.0, *K.hole(H_ST[w]), 48))


@lru_cache(None)
def base_plan():
    P = {h: K.hole(h) for h in H_ANCH}
    wn = {w: (AX[w][0] + WIN[w][0], AX[w][1] + WIN[w][1]) for w in "UL"}
    st = {w: K.hole(H_ST[w]) for w in "UL"}
    g = [box(XR - SLAB_HW, SLAB_Y[0], XR + SLAB_HW, SLAB_Y[1]), seg((0, AX["L"][1]), (0, AX["U"][1]), 2 * FOOT_R + 0.6)]
    g += [seg((XR, AX[w][1]), AX[w], 2 * FOOT_R + 0.6) for w in "UL"] + [seg(AX[w], st[w], 15.0) for w in "UL"] + [boss_plan(w).buffer(0.4) for w in "UL"]
    g += [seg(st["U"], wn["U"], 14.0), seg(wn["U"], P["S14"], 14.0), circ(WIN_RO + 1.0, wn["U"]), seg((XR, wn["L"][1]), wn["L"], 14.0), circ(WIN_RO + 1.0, wn["L"])]
    g += [seg(P["D14"], P["K14"], 14.0), seg(P["K14"], AX["U"], 14.0), seg(P["D3"], (XR, P["D3"][1]), 14.0), seg(P["S3"], AX["L"], 14.0)]
    g += [circ(7.0, p) for p in (*P.values(), *st.values())]
    u = unary_union(g).buffer(3.0).buffer(-3.0)
    return Polygon(u.exterior, [h for h in u.interiors if Polygon(h).area > 60]).intersection(box(-120, SLAB_Y[0], 120, SLAB_Y[1]))


@lru_cache(None)
def fill_plan():
    """받침 전체 모양: 뼈대 + 두 손잡이가 지나가는 자리 밑을 메운 얇은 판"""
    sw = [lever_at(w, a).buffer(3.0) for w in "UL" for a in np.arange(-1.0, A_STOP + 2.0, 1.5)]
    u = unary_union([base_plan(), *sw]).buffer(9.0).buffer(-9.0)
    return Polygon(u.exterior).intersection(box(-120, SLAB_Y[0], 120, SLAB_Y[1])).simplify(0.01)


@lru_cache(None)
def base_asm():
    """받침(조립 좌표): 판 + 홈 + 기둥 둘(귀 셋씩) + 밸브 구멍 둘 + 멈춤 토막을 꽂는 돌기 둘"""
    m = K.prism(fill_plan(), 0.0, T_FILL) + K.prism(base_plan().buffer(-0.02).simplify(0.005), T_FILL - 0.5, T) + _bx(XR - SLAB_HW + 0.03, XR + SLAB_HW - 0.03, SLAB_Y[0] + 0.03, SLAB_Y[1] - 0.03, T - 0.5, ZS)
    for w in "UL":
        c = (AX[w][0] + WIN[w][0], AX[w][1] + WIN[w][1])
        m = m + K.prism(boss_plan(w), T - 0.5, Z_ST) + _cyl(WIN_RO, T - 0.5, Z_WIN, *c)
        m = m + _cyl(FOOT_R, T - 0.5, SHO, *AX[w]) + _cyl(R_A, SHO - 0.05, EAR_TOP, *AX[w]) + _cone(R_A + ROOT, R_A, SHO - 0.01, SHO + ROOT, *AX[w]) + ears().translate((*AX[w], 0.0))
    m = m - along_y(affinity.translate(keel_profiles()[1], XR, 0), SLAB_Y[0] - 1.0, SLAB_Y[1] + 1.0)      # 아래위로 뚫린 홈
    for w in "UL":
        m = m - K.prism(affinity.translate(stop_block(w, ST_FIT), *AX[w]), Z_S0 - 0.2, 40.0)
        m = m - _cyl(WIN_R, -1.0, 40.0, AX[w][0] + WIN[w][0], AX[w][1] + WIN[w][1])
    for h in (*H_ANCH, *H_ST.values()):
        m = m - _cyl(K.FIT_D / 2, -1.0, 40.0, *K.hole(h), 48)
    return m


def board_solid():
    m = _bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)
    return m - mf.Manifold.batch_boolean([_cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, x, y, 32) for x, y in K.all_holes()], mf.OpType.Add)


def board_slab():
    """구멍을 메운 뒤판(손가락 셈에서 빠르게)"""
    return _bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_floor():
    return _bx(K.BOARD_X[0], K.BOARD_X[1], 0.0, K.BASE_TOP, 0.0, 60.0)


PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}
BLOCK = {"U": "위 멈춤 토막", "L": "아래 멈춤 토막"}
STOPS = {"위 멈춤 꼬치": H_ST["U"], "아래 멈춤 꼬치": H_ST["L"]}


@lru_cache(None)
def statics():
    d = {"받침": base_asm()}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    for n, h in STOPS.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_ST)
    for w in "UL":
        d[BLOCK[w]] = stop_solid(w)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def handle_solid(w, a, off=(0.0, 0.0)):
    return _place(handle_local(w), SG[w] * a, AX[w][0] + off[0], AX[w][1] + off[1])


def rod_solid(q, dx=0.0):
    return rod_local().translate((dx, float(q), 0.0))


def grip_solid(q):
    return mf.Manifold.cylinder(SK_H, SKR, SKR, 32).rotate((-90.0, 0.0, 0.0)).translate((XR, ROD_Y[1] - D_HO + q, Z_HO))


def movers(q, u, l):
    return {"위 손잡이": handle_solid("U", u), "아래 손잡이": handle_solid("L", l), "피스톤 막대": rod_solid(q), "손잡이 꼬치": grip_solid(q)}


def all_solids(q, u, l):
    return {**statics(), **movers(q, u, l)}


@lru_cache(None)
def _mass(w, fill):
    """손잡이 뭉치의 무게(g)·무게중심·축 둘레 관성(g mm2). 벽 1.7 mm(네 겹)와 위아래 1 mm 는 꽉 차고 속은 fill 비율로 찬 것으로 셈"""
    m, h = handle_local(w), 0.5
    b = m.bounding_box()
    zs = np.arange(b[2] + h / 2, b[5], h)
    sl = [K.D.man_slice(m, float(z)) for z in zs]
    tot, mom, i0 = 0.0, np.zeros(3), 0.0
    for i, (z, g) in enumerate(zip(zs, sl)):
        core = g.buffer(-1.7) if 2 <= i < len(sl) - 2 else Polygon()
        for q in sl[max(i - 2, 0):i + 3]:
            core = core.intersection(q)
        for p, f in ((g, 1.0), (core, fill - 1.0)):
            for q in K.D.polys(p):
                a = q.area * f * h
                tot += a
                mom += a * np.array([q.centroid.x, q.centroid.y, z])
                i0 += f * h * sum(_polar(r) * (1 if k == 0 else -1) for k, r in enumerate((q.exterior, *q.interiors)))
    return tot * 1.24e-3, tuple(float(v) for v in mom / tot), i0 * 1.24e-3


def _polar(ring):
    """고리 안쪽 넓이의 원점 둘레 극관성(mm4)"""
    c = shapely.get_coordinates(ring)
    x0, y0, x1, y1 = *c[:-1].T, *c[1:].T
    return abs(float(((x0 * y1 - x1 * y0) * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1)).sum())) / 12


# ═════════════════ 겹침 ═════════════════
def overlaps(d, only=None):
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"} or (only and p not in only and q not in only):
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def poses():
    """한 번 오르내리는 자세 모두(막대 1 mm 마다, 걸리고 놓이는 둘레는 0.1도쯤마다) + 놓인 손잡이가 무게로 돌아가는 도중 1도마다"""
    c = cycle(0.5)
    out = [r[:3] for r in c[::2]]
    for r0, r1 in zip(c, c[1:]):
        if r1[1] < r0[1] - 1.5 and r1[3]:                    # 위 손잡이가 놓여 돌아감
            out += [(r1[0], float(u), r1[2]) for u in np.arange(0.0, r0[1], 1.0)]
        if r1[2] < r0[2] - 1.5 and not r1[3]:                # 아래 손잡이가 놓여 돌아감
            out += [(r1[0], r1[1], float(u)) for u in np.arange(0.0, r0[2], 1.0)]
    for w in ("L", "U"):                                     # 걸렸다가 놓이는 자리 둘레: 막대 0.1 mm(0.1도쯤)마다
        qs = np.arange(33.0, STROKE + 1e-9, 0.1) if w == "L" else np.arange(7.0, -1e-9, -0.1)
        a = {"L": 0.0, "U": A_STOP} if w == "L" else {"U": 0.0, "L": A_STOP}
        o = "U" if w == "L" else "L"
        a[o] = settle(o, A_STOP, 0.0, 0.0)
        for q in qs:
            t = tap_angle(w, round(float(q), 4))
            a[w] = max(t, settle(w, max(a[w], t), a[o], t, False))
            a[o] = settle(o, a[o], a[w], tap_angle(o, round(float(q), 4)))
            out.append((float(q), a["U"], a["L"]))
    return tuple(dict.fromkeys((round(q, 4), round(u, 4), round(l_, 4)) for q, u, l_ in out))


@lru_cache(None)
def nominal_overlaps():
    worst, who = overlaps(statics())
    mv = ("위 손잡이", "아래 손잡이", "피스톤 막대", "손잡이 꼬치")
    for p in poses():
        v, w = overlaps(all_solids(*p), mv)
        if v > worst:
            worst, who = v, f"{w}(막대 {p[0]:.1f}, 위 {p[1]:.1f}, 아래 {p[2]:.1f})"
    return worst, who, len(poses())


# ═════════════════ 걸린 자리·놀음 ═════════════════
OFFS = [(0.0, 0.0)] + [(CLR * math.cos(q * math.pi / 4), CLR * math.sin(q * math.pi / 4)) for q in range(8)]


def _slot_limit(w, off, way):
    """축 구멍이 off 만큼 비켜났을 때 멈춤 토막이 막는 각(way +1 = 많이 돌았을 때, -1 = 쉬는 자리)"""
    pin = affinity.translate(stop_block(w), *AX[w])
    ok = lambda a: lever_at(w, a, off).intersection(pin).area < 1e-5   # noqa: E731
    return _bis(ok, 14.0, 14.0 + way * 25.0, 22)


@lru_cache(None)
def hold_play():
    """두 축 구멍의 틈이 어느 쪽으로 쏠려도(9 x 9): 걸린 각의 범위, 멈춤까지 민 손잡이와 돌아가는 상대 사이의 가장 좁은 틈, 멈춤 각의 범위. {w: ...}"""
    out = {}
    lim = {(w, o): _slot_limit(w, o, 1) for w in "UL" for o in OFFS}
    zero = {(w, o): _slot_limit(w, o, -1) for w in "UL" for o in OFFS}
    for w, v in (("U", "L"), ("L", "U")):
        hold, gap, over = [], 9.0, 9.0
        for ow in OFFS:
            for ov in OFFS:
                other = rot(quad_rough(v), SG[v] * zero[(v, ov)], (AX[v][0] + ov[0], AX[v][1] + ov[1]))
                h = _bis(lambda a: rot(quad_rough(w), SG[w] * a, (AX[w][0] + ow[0], AX[w][1] + ow[1])).disjoint(other), A_STOP, 5.0, 22)   # noqa: B023
                hold.append(h)
                top = rot(quad_rough(w), SG[w] * lim[(w, ow)], (AX[w][0] + ow[0], AX[w][1] + ow[1]))
                shapely.prepare(top)
                gap = min(gap, *(top.distance(rot(quad_rough(v), SG[v] * a, (AX[v][0] + ov[0], AX[v][1] + ov[1]))) for a in np.arange(max(zero[(v, ov)], 0.0), A_HOLD + 2.0, 2.0)))
                over = min(over, lim[(w, ow)] - h)
        out[w] = (min(hold), max(hold), gap, over)
    return out, (min(lim.values()), max(lim.values())), (min(zero.values()), max(zero.values()))


@lru_cache(None)
def rod_play():
    """막대가 홈에서 옆으로 틈만큼 가고 축 구멍이 비켜나도, 막대를 끝까지 밀면 멈춤 각까지 가는 막대 자리(맨 위와 맨 아래): (가장 짧은 행정, 가장 긴 행정)"""
    ends = {"L": [], "U": []}
    for w in "UL":
        for o in OFFS:
            for dx in (-KG, KG):
                lv = lever_at(w, _slot_limit(w, o, 1), o)
                f = lambda q: circ(TAP_R, (XR + dx, PAD[w] + q), 128).intersection(lv).area < 1e-6   # noqa: E731,B023
                ends[w].append(_bis(f, 30.0, 45.0, 22) if w == "L" else _bis(f, 10.0, -6.0, 22))
    return min(ends["L"]) - max(ends["U"]), max(ends["L"]) - min(ends["U"]), min(ends["U"])


@lru_cache(None)
def solid_hold():
    """실제 입체로 잰 것: 걸린 자세에서 두 사분원 사이 틈, 걸린 각(입체로 찾음), 놓인 쪽 밸브 구멍이 열린 넓이와 걸린 쪽이 덮은 넓이의 비"""
    out = {}
    for w, v in (("U", "L"), ("L", "U")):
        o = handle_solid(v, 0.0)
        a = _bis(lambda x: hit(handle_solid(w, x), o) < 1e-4, A_STOP, 10.0, 22)   # noqa: B023
        hole = circ(WIN_R, WIN[w])
        cov = lambda x: hole.intersection(rot(lever_plan(w), SG[w] * x)).area / hole.area   # noqa: E731,B023
        out[w] = (a, float(handle_solid(w, A_HOLD).min_gap(o, 5.0)), cov(0.0), min(cov(x) for x in np.linspace(a, A_STOP, 9)))
    return out


# ═════════════════ 힘: 막대와 홈(모든 접촉에 같은 마찰, n174·n180 과 같은 셈) ═════════════════
COMB5 = np.array(list(itertools.combinations(range(12), 5)))


def slide_contacts(q):
    """막대가 닿을 수 있는 점 12개(위아래 끝): 등줄기 발 옆면·비탈·바닥. 자리, 막대를 미는 방향, 틈"""
    P_, N_, G_ = [], [], []
    zn = Z_L0 + (FOOT - NECK) / 2
    for y in (max(ROD_Y[0] + q, SLAB_Y[0]), min(ROD_Y[1] + q, SLAB_Y[1])):
        for s in (1.0, -1.0):
            for x, z, nx, nz, g in ((FOOT, (Z_FT + Z_L0) / 2, -1.0, 0.0, KG), ((FOOT + NECK) / 2, zn, -RT, -RT, KG), (FOOT, Z_FT, 0.0, 1.0, Z_FT - Z_FL)):
                P_.append((XR + s * x, y, z))
                N_.append((s * nx, 0.0, nz))
                G_.append(g)
    return np.array(P_), np.array(N_), np.array(G_)


def slide_load(q, mu, v, loads):
    """막대가 세로로 v(+1, -1) 쪽으로 미끄러질 때 힘들 loads = [(점, 힘)] 을 홈이 받는 힘의 합. 닿는 점은 (틈 곱하기 누르는 힘)의 합이 가장 작은 묶음(선형 계획의 쌍대)"""
    P_, N_, G_ = slide_contacts(q)
    F = N_ + np.array([0.0, -v * mu, 0.0])
    M = np.cross(P_, F)
    A = np.stack([F[:, 0], F[:, 2], M[:, 0], M[:, 1], M[:, 2]])
    f = np.sum([np.array(b, float) for _, b in loads], axis=0)
    m = np.sum([np.cross(p, b) for p, b in loads], axis=0)
    b = -np.array([f[0], f[2], m[0], m[1], m[2]])
    sc = np.array([1, 1, 0.02, 0.05, 0.02])
    A, b = A * sc[:, None], b * sc
    B = A[:, COMB5].transpose(1, 0, 2)
    ok = np.abs(np.linalg.det(B)) > 1e-7
    x = np.linalg.solve(B[ok], np.broadcast_to(b[None, :, None], (int(ok.sum()), 5, 1)))[:, :, 0]
    good = (x >= -1e-9).all(axis=1)
    if not good.any():
        return None
    i = int(np.argmin((x[good] * G_[COMB5[ok][good]]).sum(axis=1)))
    return float(x[good][i].sum())


Y_TIP = ROD_Y[1] - D_HO + SK_H                           # 손잡이 꼬치 끝(막대가 맨 아래일 때)
Y_HAND = Y_TIP - FING_L / 2                              # 손가락이 쥐는 자리(꼬치 끝 15 mm 의 가운데)


def hand_dirs(v, th):
    if th == 0:
        return [(0.0, float(v), 0.0)]
    a = th * DEG
    return [(math.sin(a) * math.cos(q), v * math.cos(a), math.sin(a) * math.sin(q)) for q in np.arange(8) * math.pi / 4]


@lru_cache(None)
def slide_lock(yh, th):
    """막대가 홈에 끼이기 시작하는 마찰 계수(올릴 때와 내릴 때, 다섯 자리, 여덟 방향 가운데 가장 작은 값). 태핏이 받는 힘은 손 힘에 비례해서만 생기므로, 손 힘만으로 안 잠기면 태핏이 밀 때도 안 잠김"""
    def net(q, mu, v, d):
        n = slide_load(q, mu, v, [((XR, yh + q, Z_HO), d)])
        return -9.0 if n is None else abs(d[1]) - mu * n
    best = 9.0
    for q in (0.0, 10.0, 20.0, 30.0, STROKE):
        for v in (1, -1):
            for d in hand_dirs(v, th):
                if best < 9 and net(q, best, v, d) > 0:
                    continue
                best = min(best, _bis(lambda m: net(q, m, v, d) > 0, 0.0, min(best, 4.0), 9))   # noqa: B023
    return best


R_FR = R_A + CLR


@lru_cache(None)
def turn_lock():
    """손잡이를 돌리는 접촉이 잠기기 시작하는 마찰 계수: (태핏이 손잡이를 밀 때, 두 사분원이 닿은 채 어느 쪽으로든 미끄러질 때). 축 마찰과 구멍 틈 포함"""
    tap = 9.0
    for a in np.linspace(0.0, A_STOP, 13):
        arm = abs(AX["L"][0] - XR) / math.cos(a * DEG) - LEV_HW * math.tan(a * DEG)       # 닿는 점을 지나 손잡이에 직각인 힘의 팔
        tap = min(tap, _bis(lambda m: arm - CLR - m * LEV_HW - m * R_FR > 0, 0.0, 9.0))   # noqa: B023  (모두 나쁜 쪽)
    quad = 9.0
    for w, o in (("U", "L"), ("L", "U")):                    # w 의 끝이 o 의 호에 얹힘
        c, p = np.array(AX[w]), np.array(XP)
        n = p - np.array(AX[o]) - ARC_C[o]                   # 비켜난 호에 곧은 방향
        n = n / np.linalg.norm(n)
        r = p - c
        for s in (1.0, -1.0):
            t = s * np.array([-n[1], n[0]])
            m0, mt = abs(r[0] * n[1] - r[1] * n[0]), (r[0] * t[1] - r[1] * t[0]) * np.sign(r[0] * n[1] - r[1] * n[0])
            quad = min(quad, _bis(lambda m: m0 - 2 * CLR + m * mt - m * R_FR > 0, 0.0, 9.0))   # noqa: B023  누르는 힘이 끝없이 커지기 시작하는 마찰
    return tap, quad


# ═════════════════ 힘: 제 무게로 돌아감, 빨리 움직일 때 ═════════════════
def axle_r(w, mu, fill):
    """축 마찰의 팔(mm): 통의 가운데에서 무게가 앞뒤로 치우친 만큼 두 끝에 더 눌림"""
    return mu / math.sqrt(1 + mu * mu) * R_FR * max(1.0, 2.0 * abs(_mass(w, fill)[1][2] - (JH[0] + HUB_H) / 2) / (HUB_H - JH[0]))


def back_arm(w, a, fill):
    """제 무게가 손잡이를 쉬는 자리로 돌리는 팔(mm)"""
    c = _mass(w, fill)[1]
    x = c[0] * math.cos(a * DEG) - SG[w] * c[1] * math.sin(a * DEG)
    return x * (1.0 if w == "U" else -1.0)


@lru_cache(None)
def fall_back():
    """제 무게로 돌아가는 돌림힘 나누기 축 마찰: {(손잡이, 채움, 마찰): 배수}"""
    out = {}
    for w in "UL":
        for fill in FILLS:
            for mu in (0.3, 0.5, 0.77):
                out[(w, fill, mu)] = min(back_arm(w, a, fill) for a in np.linspace(0.0, A_STOP + 1.0, 30)) / axle_r(w, mu, fill)
    return out


@lru_cache(None)
def free_edge():
    """두 사분원이 안 겹치는 경계: (위 각마다 아래 손잡이가 내려갈 수 있는 가장 작은 각, 아래 각마다 위 손잡이의 가장 작은 각). 0.25도 간격, 실제 윤곽"""
    g = np.arange(0.0, 45.01, 0.25)

    def lo(ok):                                          # 멈춤 각에서 내려오며 처음 겹치는 자리(호가 조금씩 커지므로 0도에서 안 겹쳐도 그 사이에 겹칠 수 있음)
        for x in np.arange(A_STOP, A_HOLD - 1.0, -0.2):
            if not ok(float(x)):
                return _bis(ok, float(x) + 0.2, float(x), 12)
        return 0.0 if ok(0.0) else _bis(ok, 40.0, 0.0, 16)
    return g, np.array([lo(lambda x: quad_free(float(u), x)) for u in g]), np.array([lo(lambda x: quad_free(x, float(l_))) for l_ in g])   # noqa: B023


@lru_cache(None)
def fast_run(rps=2.0, mu=0.5, fill=0.15, bounce=0.0, turns=5):
    """막대를 1초에 rps 번 사인으로 오르내릴 때 두 손잡이의 움직임을 0.02 밀리초씩 이어 셈(태핏은 밀기만 함, 무게와 축 마찰로 돌아감, 사분원·멈춤에 부딪힘).
    돌려줌: (번갈아 걸린 횟수, 걸려야 할 횟수, 놓인 쪽이 걸리는 자리를 다 지나간 때의 여유 각의 최솟값, 무게로 내는 각가속도의 최솟값)"""
    g, lmin, umin = free_edge()
    tb = np.arange(-2.0, STROKE + 2.01, 0.1)
    tab = {w: np.array([tap_angle(w, round(float(q), 3)) for q in tb]) for w in "UL"}
    grid = np.linspace(-2.0, 45.0, 95)
    fr = mu / math.sqrt(1 + mu * mu) * R_FR
    m = {w: _mass(w, fill) for w in "UL"}
    acc = {w: np.array([m[w][0] * 9810.0 * (back_arm(w, a, fill) - fr) / m[w][2] for a in grid]) / DEG for w in "UL"}      # 도/초2
    a, v, dt = {"U": A_STOP, "L": 0.0}, {"U": 0.0, "L": 0.0}, 2e-5
    n, ok, spare, om = int(turns / rps / dt), 0, 99.0, 2 * math.pi * rps
    seen = {"U": False, "L": False}
    for i in range(n):
        q = STROKE / 2 * (1 - math.cos(om * i * dt))
        for w in "UL":
            t = float(np.interp(q, tb, tab[w]))
            v[w] -= float(np.interp(a[w], grid, acc[w])) * dt
            a[w] += v[w] * dt
            if a[w] < t:
                q1 = STROKE / 2 * (1 - math.cos(om * (i + 1) * dt))
                vt = (float(np.interp(q1, tb, tab[w])) - t) / dt
                a[w], v[w] = t, max(v[w], vt + bounce * max(vt - v[w], 0.0))
            if a[w] < 0:
                a[w], v[w] = 0.0, abs(v[w]) * bounce
            if a[w] > A_STOP:
                a[w], v[w] = A_STOP, -abs(v[w]) * bounce
        du, dl = float(np.interp(a["L"], g, umin)) - a["U"], float(np.interp(a["U"], g, lmin)) - a["L"]
        if du > 1e-9 and dl > 1e-9:                          # 겹침: 덜 밀어도 되는 쪽이 멈춤
            w, d = ("U", du) if du < dl else ("L", dl)
            a[w] += d
            v[w] = max(v[w], 0.0)
        ph = (i * dt * rps) % 1.0
        for w, p0 in (("L", 0.72), ("U", 0.22)):             # 막대가 가운데로 돌아왔을 때: 막 밀린 쪽은 걸려 있고 놓인 쪽은 쉬는 자리
            if abs(ph - p0) < dt * rps and not seen[w]:
                seen[w] = True
                o = "U" if w == "L" else "L"
                if i * dt * rps > 0.5:
                    ok += a[w] > A_HOLD - 0.5 and a[o] < A_HOLD - 2.0
                    spare = min(spare, A_HOLD - a[o])
            elif abs(ph - p0) > 0.1:
                seen[w] = False
    return ok, 2 * turns - 1, spare, min(float(x.min()) for x in acc.values()) * DEG


@lru_cache(None)
def hand_force(rps=0.0):
    """막대를 움직이는 손 힘(마찰 0.5): 막대 무게, 태핏이 돌리는 손잡이의 무게, 축·홈·사분원 마찰. rps > 0 이면 사인으로 빨리 움직일 때의 관성까지"""
    mu, best = 0.5, 0.0
    mr = (float(rod_local().volume()) + float(grip_solid(0.0).volume())) * 1.24e-3
    om = 2 * math.pi * rps
    for q, u, l_, up in cycle(0.5):
        acc = STROKE / 2 * om * om / 1000.0                  # m/s2
        f = mr * 1e-3 * ((9.81 if up else 0.0) + acc)
        w = "L" if up else "U"
        a = l_ if up else u
        if tap_angle(w, q) > 0:
            m, c, i0 = _mass(w, 1.0)
            o = "U" if w == "L" else "L"
            hold = _mass(o, 1.0)[0] * 1e-3 * 9.81 * (math.hypot(*_mass(o, 1.0)[1][:2]) + R_FR) / 30.0      # 상대 사분원 끝이 내 호를 누르는 힘
            tq = m * 1e-3 * 9.81 * (math.hypot(*c[:2]) + mu * R_FR) + mu * hold * ARC[w] + i0 * 1e-6 * acc / 0.030 * 1.3 * 1.0
            f += tq / (abs(XR) * (1 - mu * math.tan(a * DEG)))
        n = slide_load(q, mu, 1 if up else -1, [((XR, Y_HAND + q, Z_HO), (0.0, 1.0 if up else -1.0, 0.0))])
        best = max(best, f / (1 - mu * n))
    return best


# ═════════════════ 부러짐 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


@lru_cache(None)
def far_r(w):
    return max(math.hypot(*p) for p in lever_plan(w).exterior.coords)


@lru_cache(None)
def loads():
    """가장 나쁜 힘(뉴턴, 뉴턴 mm): 손 10 N 으로 막대를 밂(마찰 0·0.2·0.3·0.5) / 손잡이 둘레 어느 점이든 10 N(상대 사분원·붙잡힌 막대 태핏이 버팀) / 막대를 미는 동안 손잡이를 어느 점에서든 HOLD 까지 붙잡음"""
    v = dict(tap=0.0, stop=0.0, tip=0.0, R=0.0, M=0.0)
    ztap = JH[1]
    for w in "UL":
        rs = stop_at(w)[0]
        o = "L" if w == "U" else "U"
        rt = abs((XP[0] - AX[w][0]) * (XP[1] - AX[o][1]) - (XP[1] - AX[w][1]) * (XP[0] - AX[o][0])) / ARC[o]      # 상대 호가 끝을 떠받치는 힘의 팔
        tall = arm_plan(w).buffer(0.1)
        pts = np.array(lever_plan(w).exterior.coords)[::3]
        for mu in (0.0, 0.2, 0.3, 0.5):
            for a in np.arange(0.0, A_STOP + 0.05, 0.1):
                N = HAND / (math.cos(a * DEG) - mu * math.sin(a * DEG))      # 태핏이 누르는 힘(마찰이 나쁜 쪽)
                f, tq = N * math.hypot(1, mu), N * (abs(XR) / math.cos(a * DEG) + mu * LEV_HW)
                v["tap"], v["stop"] = max(v["tap"], f), max(v["stop"], tq / rs)
                v["R"], v["M"] = max(v["R"], f + tq / rs), max(v["M"], (f + tq / rs) * (ztap - Z_RT))
            for x, y in pts:
                r, z = math.hypot(x, y), WT_H[w] if tall.contains(Point(x, y)) else JH[1]
                q = min(HOLD, tq / r)
                v["R"], v["M"] = max(v["R"], f + q), max(v["M"], f * (ztap - Z_RT) + q * (z - Z_RT))
        for x, y in pts:
            r, z = math.hypot(x, y), WT_H[w] if tall.contains(Point(x, y)) else JH[1]
            for k, arm in (("tip", rt), ("tap", abs(XR))):
                n = HAND * r / arm * math.hypot(1, 0.5)
                v[k], v["R"], v["M"] = max(v[k], n), max(v["R"], n + HAND), max(v["M"], n * (ztap - Z_RT) + HAND * (z - Z_RT))
    return v


def _tri(D_, U_):
    """덩이 셋줄 연립 방정식(대각 D_, 위쪽 U_, 대칭)을 앞에서부터 지워 둠: 줄마다 역행렬"""
    V = [np.linalg.inv(D_[0])]
    for k in range(1, len(D_)):
        V.append(np.linalg.inv(D_[k] - U_[k - 1].T @ V[-1] @ U_[k - 1]))
    return V


def _tri_solve(V, U_, f):
    y = [V[0] @ f[0]]
    for k in range(1, len(V)):
        y.append(V[k] @ (f[k] - U_[k - 1].T @ y[-1]))
    x = [y[-1]]
    for k in range(len(V) - 2, -1, -1):
        x.append(y[k] - V[k] @ (U_[k] @ x[-1]))
    return np.array(x[::-1])


@lru_cache(None)
def plate_mesh(w):
    """손잡이를 0.5 mm 네모로 나눈 판: (칸 두께, 왼쪽 아래 구석, 칸 크기)"""
    h, g = 0.5, lever_plan(w).difference(key_hole(w))
    x0, y0, x1, y1 = g.bounds
    nx, ny = int((x1 - x0) / h) + 1, int((y1 - y0) / h) + 1
    X, Y = np.meshgrid(x0 + (np.arange(nx) + 0.5) * h, y0 + (np.arange(ny) + 0.5) * h, indexing="ij")
    in_ = lambda q: shapely.contains_xy(q, X, Y)   # noqa: E731
    t = in_(g) * (JH[1] - JH[0])
    t = np.where(in_(tip_pad(w)) & (t > 0), TIP_Z - JH[0], t)
    t = np.where(in_(arm_plan(w)) & (t > 0), HUB_H - JH[0], t)
    t = np.where(in_(weight_plan(w)) & (t > 0), WT_H[w] - JH[0], t)
    return np.where(in_(weight_slits(w)) & (t > 0), SKIN, t), (x0, y0), h


@lru_cache(None)
def plate_solver(w):
    """손잡이 판의 강성을 모아 미리 풀어 둠(하중만 바꿔 여러 번 씀)"""
    t, (x0, y0), h = plate_mesh(w)
    nx, ny = t.shape
    nu, E_ = 0.35, 2000.0
    C_ = E_ / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
    B_ = lambda a, b: np.array([[-(1 - b), 0, (1 - b), 0, b, 0, -b, 0], [0, -(1 - a), 0, -a, 0, a, 0, (1 - a)], [-(1 - a), -(1 - b), -a, (1 - b), a, b, (1 - a), -b]]) / h   # noqa: E731
    g_ = (0.5 - 0.5 / math.sqrt(3), 0.5 + 0.5 / math.sqrt(3))
    ke = sum(B_(a, b).T @ C_ @ B_(a, b) for a in g_ for b in g_) * h * h / 4
    m = 2 * (ny + 1)
    D_, U_ = [np.eye(m) * 1e-3 for _ in range(nx + 1)], [np.zeros((m, m)) for _ in range(nx)]
    for i in range(nx):
        j = np.nonzero(t[i])[0]
        lo, hi = np.stack([2 * j, 2 * j + 1], 1), np.stack([2 * j + 2, 2 * j + 3], 1)
        l_, r_ = np.hstack([lo, hi]), np.hstack([lo, hi])      # 왼쪽 줄 마디(아래, 위), 오른쪽 줄 마디(아래, 위)
        a, b = [0, 1, 6, 7], [2, 3, 4, 5]
        for M_, p, q, u, v in ((D_[i], l_, l_, a, a), (D_[i + 1], r_, r_, b, b), (U_[i], l_, r_, a, b)):
            np.add.at(M_, (p[:, :, None], q[:, None, :]), t[i][j][:, None, None] * ke[np.ix_(u, v)][None])
    return _tri(D_, U_), U_, m, C_ @ B_(0.5, 0.5)


def plate_stress(w, forces):
    """손잡이 판의 평면 응력(유한 요소, 0.5 mm 네모): 힘 forces = [(점, 힘)] (자기 좌표)을 축 구멍 둘레가 버팀. 힘을 준 점 2.5 mm 안과 축 구멍 1.5 mm 안은 눌리는 자리라 뺌.
    돌려줌 (가장 큰 주응력, 그 자리)"""
    t, (x0, y0), h = plate_mesh(w)
    nx, ny = t.shape
    V_, U_, m, S_ = plate_solver(w)
    f = np.zeros((nx + 1, m))
    NX, NY = np.meshgrid(x0 + np.arange(nx + 1) * h, y0 + np.arange(ny + 1) * h, indexing="ij")
    on = np.zeros((nx + 1, ny + 1), bool)
    for a, b in ((0, 0), (1, 0), (0, 1), (1, 1)):
        on[a:nx + a, b:ny + b] |= t > 0

    def put(c, q, rad):
        k = on & (np.hypot(NX - c[0], NY - c[1]) < rad)
        if not k.any():
            raise ValueError(f"{w} 손잡이 판: 힘을 줄 자리가 판 밖 {forces}")
        for z in (0, 1):
            f[:, z::2][k] += q[z] / k.sum()
    for c, q in forces:
        put(c, q, 2.0)
    R = -np.sum([np.array(q) for _, q in forces], axis=0)
    rr = np.hypot(NX, NY)
    rim_ = on & (rr < R_A + CLR + 0.8)
    wt = np.where(rim_, np.maximum(-(NX * -R[0] + NY * -R[1]), 0.0) / np.maximum(rr, 1.0), 0.0)      # 기둥이 미는 쪽 반 둘레
    for z in (0, 1):
        f[:, z::2] += R[z] * wt / wt.sum()
    # 남는 돌림힘(점에 나눠 준 오차)은 축 구멍 둘레에 고르게
    mo = float((NX * f[:, 1::2] - NY * f[:, 0::2]).sum())
    k = rim_ / (rr[rim_] ** 2).sum()
    f[:, 0::2] += mo * NY * k
    f[:, 1::2] -= mo * NX * k
    u = _tri_solve(V_, U_, f)
    ue = np.stack([u[:-1, 0:-2:2], u[:-1, 1:-2:2], u[1:, 0:-2:2], u[1:, 1:-2:2], u[1:, 2::2], u[1:, 3::2], u[:-1, 2::2], u[:-1, 3::2]], -1)
    s_ = ue @ S_.T
    pr = np.abs((s_[..., 0] + s_[..., 1]) / 2) + np.hypot((s_[..., 0] - s_[..., 1]) / 2, s_[..., 2])
    cx, cy = NX[:-1, :-1] + h / 2, NY[:-1, :-1] + h / 2
    pr = np.where((t > 0) & np.all([np.hypot(cx - c[0], cy - c[1]) > 2.5 for c, _ in forces], axis=0) & (np.hypot(cx, cy) > R_A + EAR_OUT + KEY_ALLOW + 1.5), pr, 0.0)
    k = np.unravel_index(int(pr.argmax()), pr.shape)
    return float(pr[k]), (float(cx[k]), float(cy[k]))


@lru_cache(None)
def held_states():
    """보통 걸린 자세: 한 손잡이가 0도에서 바뀌기 바로 앞까지 들리는 동안 상대가 그 호에 얹힌 자리(구멍이 비켜난 다섯 가지)"""
    out = []
    for w, o in (("L", "U"), ("U", "L")):
        for i, j in ((0, 0), (1, 5), (5, 1), (3, 7), (7, 3)):
            off, t = {w: np.array(OFFS[i]), o: np.array(OFFS[j])}, np.arange(0.0, A_STOP, 1.0)
            a = rest_at(o, t, off)
            t, a = t[~np.isnan(a)], a[~np.isnan(a)]
            _, p, n = tip_gap({w: t, o: a}, off)
            out += [(w, i, j, float(t[z]), float(a[z]), p[z], n[z], 0.0) for z in range(len(t))]
    return out


@lru_cache(None)
def stop_loads(hand=HOLD):
    """손잡이를 멈춤 토막 쪽으로 hand 뉴턴으로 누를 때(쉬는 자리에서 내리누름, 끝까지 돌린 자리에서 들어 올림, 둘레 어느 점이든, 쉬는 자리에서는 상대도 함께 눌려 끝이 호를 누를 때까지):
    ({(손잡이, 쪽): (토막 힘, 손잡이 판에 걸리는 힘들)}, 기둥의 가로 힘과 굽힘의 최댓값)"""
    out, R, M = {}, 0.0, 0.0
    z_t, held = (JH[0] + 2 * JH[1]) / 3, [q for q in held_states() if q[1] == q[2] == 0]
    for w in "UL":
        o = "L" if w == "U" else "U"
        rs, th = stop_at(w)
        pts = np.array(lever_plan(w).simplify(0.05).exterior.coords)[:-1]
        zz = np.where(shapely.contains_xy(arm_plan(w).buffer(0.1), *pts.T), np.where(shapely.contains_xy(weight_plan(w).buffer(0.1), *pts.T), WT_H[w], HUB_H), JH[1])
        rr = np.hypot(*pts.T)
        k = int(rr.argmax())
        for nm, s, A in (("내리누름", -SG[w], 0.0), ("들어 올림", SG[w], A_STOP)):
            u = np.array(pol(1.0, th - SG[w] * A))           # 손잡이 좌표에서 토막 쪽
            t_ = s * np.array([-u[1], u[0]])
            more = [None]
            if A == 0.0:                                     # 상대를 눌러 그 끝이 이 손잡이의 호를 누름(호에 곧게: 이 손잡이를 쉬는 자리 쪽으로 돌림)
                q = next(q for q in held if q[0] == w)
                f = np.array(q[6]) * (1.0 if w == "U" else -1.0)
                p = np.array(q[5]) - np.array(AX[w])
                arm_o = abs(tip_arm(o, np.array(q[5]), f))
                more.append((p, f * hand * far_r(o) / arm_o))
            for e in more:
                T0 = 0.0 if e is None else -SG[w] * float(e[0][0] * e[1][1] - e[0][1] * e[1][0])      # 상대가 이 손잡이를 쉬는 쪽으로 돌리는 몫(+)
                Fs = (hand * rr + max(T0, 0.0)) / rs
                v = -t_[None] * Fs[:, None] + (0.0 if e is None else e[1][None])
                h = s * np.stack([-pts[:, 1], pts[:, 0]], 1) / rr[:, None] * hand
                R = max(R, float(np.linalg.norm(v + h, axis=1).max()))
                M = max(M, float(np.linalg.norm(v * (z_t - Z_RT) + h * (zz - Z_RT)[:, None], axis=1).max()))
                fs = [(tuple(u * rs - t_ * (ST_L / 2 + 0.5)), -t_ * Fs[k]), (tuple(pts[k]), h[k])] + ([] if e is None else [(tuple(e[0]), e[1])])
                out[(w, nm + (", 상대도 누름" if e else ""))] = (float(Fs[k]), fs)
    return out, R, M


@lru_cache(None)
def stop_stress(hand=HOLD):
    """멈춤에 닿은 채 누를 때의 응력: [(자리, 값, 한계)]"""
    d, R, M = stop_loads(hand)
    F = max(v[0] for v in d.values())
    bore = math.pi * K.FIT_D ** 4 / 64
    z_b = (ST_B * ST_L ** 3 / 12 - bore) / (ST_L / 2)
    L_, B_ = ST_L + 2 * BOSS_T, ST_B + 2 * BOSS_T
    z_r = (B_ * L_ ** 3 / 12 - ST_B * ST_L ** 3 / 12) / (L_ / 2)
    sock = Z_ST - Z_S0
    wall = F * (1.0 + 1.5 * (Z_S1 - Z_ST) / sock)       # 토막이 받침 구멍의 위쪽 벽을 미는 힘(아래쪽 벽과 지레로 버팀)
    out = []
    for (w, nm), (_, fs) in d.items():
        v, at = plate_stress(w, fs)
        out.append((f"{NM[w]} 판({nm}, 축에서 가로 {at[0]:.0f}, 세로 {at[1]:.0f})", v, LIM_P))
    return out + [("멈춤 토막", F * (Z_S1 - Z_ST) / z_b + F / (ST_B * ST_L - math.pi * K.FIT_D ** 2 / 4), LIM_X), ("토막을 감싸는 살", wall * ST_B / 12 / (sock / 2 * BOSS_T ** 2 / 6) + wall / 2 / (sock / 2 * BOSS_T), LIM_P),
                  ("받침 돌기 뿌리", F * (Z_S1 - T) / z_r, LIM_X), ("축 기둥 뿌리", max(M / _w(2 * R_A), (M + R * ROOT) / _w(2 * (R_A + ROOT))), LIM_X)]


@lru_cache(None)
def jam_loads(hand=HOLD, both=True):
    """맞걸린 자세(reversals 가 찾은 실제 자세)와 보통 걸린 자세마다 한 손잡이 둘레 어느 점이든 hand 뉴턴으로 내리누를 때 끝끼리 주고받는 힘. 상대는 제 무게와 축 마찰로 버티거나, both 면 같은 힘으로 눌림.
    돌려줌 {손잡이: (끝에 걸리는 힘, 끝이 받는 방향, 닿는 점, 누르는 점, 누르는 힘, 자세 각)} 과 기둥이 받는 (가로 힘, 굽힘)의 최댓값"""
    st, best, R, M = reversals()[1] + held_states(), {}, 0.0, 0.0
    z_t = (JH[0] + 2 * TIP_Z) / 3                        # 끝이 받는 힘의 높이(앞쪽으로 치우쳐 닿는 세모꼴 눌림)
    w_ = np.array([q[0] for q in st])
    o1, o2 = np.array(OFFS)[[q[1] for q in st]], np.array(OFFS)[[q[2] for q in st]]
    off = {w: np.where((w_ == w)[:, None], o1, o2) for w in "UL"}
    an = {w: np.where(w_ == w, [q[3] for q in st], [q[4] for q in st]) for w in "UL"}
    p, n = np.array([q[5] for q in st]), np.array([q[6] for q in st])
    pts = {w: np.array(lever_plan(w).simplify(0.05).exterior.coords)[:-1] for w in "UL"}
    zz = {w: np.where(shapely.contains_xy(arm_plan(w).buffer(0.1), *pts[w].T), np.where(shapely.contains_xy(weight_plan(w).buffer(0.1), *pts[w].T), WT_H[w], HUB_H), JH[1]) for w in "UL"}
    for mu in (0.0, 0.2, 0.3, 0.5):
        for s in (1.0, -1.0):
            f = _spin(n, s * math.atan(mu) / DEG)
            arm = {"U": tip_arm("U", (p - off["U"]).T, f.T), "L": tip_arm("L", (p - off["L"]).T, -f.T)}
            for x, y in (("U", "L"), ("L", "U")):
                ry, wy = axle_r(y, mu, 1.0), _mass(y, 1.0)[0] * 9.81e-3
                lim = np.where(arm[y] > ry, wy * (back_arm(y, A_HOLD, 1.0) + ry) / np.maximum(arm[y] - ry, 1e-9), 1e9)      # 상대가 버티는 만큼
                if both:
                    lim = np.maximum(lim, np.where(arm[y] > 0.01, hand * far_r(y) / np.maximum(arm[y], 0.01), 1e9))
                F = np.where(arm[x] > 0.01, np.minimum(hand * far_r(x) / np.maximum(arm[x], 0.01), lim), 0.0)
                k = int(F.argmax())
                far = pts[x][int(np.hypot(*pts[x].T).argmax())]
                if F[k] > best.get(x, (0.0,))[0]:
                    d = _spin((f if x == "U" else -f)[k], -SG[x] * an[x][k])
                    tp = _spin(p[k] - np.array(AX[x]) - off[x][k], -SG[x] * an[x][k])
                    best[x] = (float(F[k]), d, tp, far, min(hand, float(F[k] * arm[x][k]) / math.hypot(*far)), (float(an["U"][k]), float(an["L"][k])))
                # 기둥: 끝이 받는 힘과 누르는 힘을 방향까지 더함(누르는 힘은 그 점에서 축 둘레로 곧게)
                for k in range(0, len(F), 7):
                    q = _spin(pts[x], SG[x] * an[x][k])
                    r = np.hypot(*q.T)
                    T_ = np.minimum(F[k], hand * r / max(arm[x][k], 0.01)) if arm[x][k] > 0.01 else np.zeros(len(r))
                    h = np.minimum(hand, T_ * max(arm[x][k], 0.0) / r)
                    t_ = -SG[x] * np.stack([-q[:, 1], q[:, 0]], 1) / r[:, None] * h[:, None]
                    v = (f if x == "U" else -f)[k][None] * T_[:, None]
                    R = max(R, float(np.linalg.norm(v + t_, axis=1).max()))
                    M = max(M, float(np.linalg.norm(v * (z_t - Z_RT) + t_ * (zz[x] - Z_RT)[:, None], axis=1).max()))
    return best, R, M


@lru_cache(None)
def jam_stress(hand=HOLD, both=True):
    """맞걸린 채 눌릴 때의 응력: [(자리, 값, 한계)]"""
    b, R, M = jam_loads(hand, both)
    F, tt, t6 = max(v[0] for v in b.values()), TIP_Z - JH[0], JH[1] - JH[0]
    end = max(F / (t * 2 * c) + 6 * F * 0.5 * c / (t * (2 * c) ** 2) for t, c in ((tt, 1.5), (tt, 3.0), (t6, 7.5)))
    out = [("사분원 끝(끝에서 1.5 mm 안쪽부터)", end, LIM_P)]
    for w, (F_, d, tp, far, h, _) in b.items():
        r = math.hypot(*far)
        s, at = plate_stress(w, [(tp, d * F_), (far, -SG[w] * np.array([-far[1], far[0]]) / r * h)])
        out.append((f"{NM[w]} 판 전체(가장 센 자리: 축에서 가로 {at[0]:.0f}, 세로 {at[1]:.0f})", s, LIM_P))
        worst = 0.0
        for x in np.arange(HUB_R + 1.0, abs(WC[w][0][0]) - WR[w] + 3.0, 0.5):      # 축에서 추까지 곧은 단면마다: 굽힘과, 추 앞 모서리를 눌러 생기는 비틀림
            cut = lambda g: g.intersection(LineString([(SG[w] * x, -60), (SG[w] * x, 60)]))   # noqa: E731,B023
            mid = [q for q in getattr(cut(lever_plan(w)), "geoms", [cut(lever_plan(w))]) if q.distance(Point(SG[w] * x, 0)) < 1e-6 or w == "U"]
            hi = cut(arm_plan(w)).length
            if w == "L" and hi > 1:
                t, bb = HUB_H - JH[0], hi
                Z_, J_ = t * bb * bb / 6, 0.22 * max(t, bb) * min(t, bb) ** 2
            else:                                            # 얇은 층: 홈으로 갈라진 조각들의 합
                t = JH[1] - JH[0]
                y_ = [(q.bounds[1], q.bounds[3]) for q in mid]
                A_, c_ = sum(b - a for a, b in y_), sum((b * b - a * a) / 2 for a, b in y_) / sum(b - a for a, b in y_)
                Z_ = t * sum(((b - c_) ** 3 - (a - c_) ** 3) / 3 for a, b in y_) / max(max(abs(a - c_), abs(b - c_)) for a, b in y_)
                J_ = 0.3 * A_ * t * t
            sg, tq = h * (r - x) / Z_, h * (WT_H[w] - (JH[0] + (HUB_H if w == "L" else JH[1])) / 2) / J_
            worst = max(worst, sg / 2 + math.hypot(sg / 2, tq))
        out.append((f"{NM[w]} 팔(추 앞 모서리를 눌러 비틀릴 때까지)", worst, LIM_P))
    return out + [("축 기둥 뿌리", max(M / _w(2 * R_A), (M + R * ROOT) / _w(2 * (R_A + ROOT))), LIM_X), ("축 기둥 가로 밀림", 4 / 3 * R / (math.pi * R_A ** 2), LIM_X)]


@lru_cache(None)
def jam_free():
    """맞걸려 선 자세마다(축 구멍 81가지) 막대를 어느 쪽 끝까지 보내도 풀리는가: 태핏이 미는 손잡이가 상대를 멈춤까지 밀어붙이지 않고(상대가 들려도 멈춤 각까지 남는 각의 최솟값) 지나가고, 멈춤 각까지 가면 상대가 0도까지 걸리는 데 없이 내려감(틈의 최솟값). (자세 수, 두 틈)"""
    st, a1, a2 = reversals()[1], 9.0, 9.0
    seen = {}
    for w, i, j, t, a, *_ in st:
        seen.setdefault((w, i, j), set()).add((t, a))
    lim = {(w, k): _slot_limit(w, o, 1) for w in "UL" for k, o in enumerate(OFFS)}
    for (w, i, j), ta in seen.items():
        o = "U" if w == "L" else "L"
        off, ta = {w: np.array(OFFS[i]), o: np.array(OFFS[j])}, np.array(sorted(ta))
        grid = lambda u0, u1: np.linspace(u0, u1, max(2, int((u1 - u0) / 0.05) + 2))      # 자세마다 지나는 각은 겹치므로 가장 넓은 구간을 0.05도마다 한 번만   # noqa: E731
        for x, y, ax, ay, k in ((w, o, ta[:, 0], ta[:, 1], i), (o, w, ta[:, 1], ta[:, 0], j)):      # x 를 태핏이 멈춤까지 밂, y 는 서 있다가 떨어짐
            need = rest_at(y, grid(float(ax.min()), lim[(x, k)]), off)           # 밀리는 동안 상대가 얹혀 있어야 하는 각(떨어지면 nan)
            a1 = min(a1, float(np.nanmin(lim[(y, j if x == w else i)] - need)) if np.isfinite(need).any() else 9.0)
            dn = grid(0.0, float(ay.max()))
            a2 = min(a2, float(tip_gap({x: np.full(dn.shape, lim[(x, k)]), y: dn}, off)[0].min()))
    return sum(len(v) for v in seen.values()), a1, a2


@lru_cache(None)
def pull_ear():
    """손잡이의 가장 먼 점을 앞으로 10 N 당길 때: 반대쪽 통 뒷면이 기둥 턱의 가장자리에 걸려 지레가 되고 귀 하나가 다 받음(귀가 60도 비켜 있는 나쁜 자리)"""
    re_ = R_A + EAR_OUT / 2
    return HAND * (max(far_r(w) for w in "UL") + FOOT_R) / (re_ * math.cos(180.0 / N_EAR * DEG) + FOOT_R)


@lru_cache(None)
def groove_max():
    """손잡이 끝 10 N(곧게·45도·옆이나 앞으로 곧게)과 태핏이 되받는 힘이 함께 걸릴 때 홈이 받는 힘의 합 가운데 가장 큰 값"""
    best = 0.0
    for q in (0.0, 10.0, 20.0, 30.0, STROKE):
        for mu in (0.2, 0.3, 0.5):
            for v in (1, -1):
                for th in (0, 45, 89.9):
                    for d in hand_dirs(v, th):
                        h = ((XR, Y_TIP + q, Z_HO), tuple(HAND * x for x in d))
                        best = max(best, slide_load(q, mu, v, [h]) or 99.0)
                        w = "L" if v > 0 else "U"
                        a = tap_angle(w, q)
                        if a > 0:
                            n = HAND * abs(d[1]) / math.cos(a * DEG)
                            c = ((XR, PAD[w] + q, JH[1]), (-n * math.sin(a * DEG), -v * n * math.cos(a * DEG), 0.0))
                            best = max(best, slide_load(q, mu, v, [h, c]) or 99.0)
    return best


@lru_cache(None)
def stress_rows():
    v, ear_n, kn = loads(), pull_ear(), groove_max()
    eh, ew = EAR_OUT * math.tan(CONE * DEG) + EAR_T, 2 * R_A * math.sin(EAR_HALF * DEG)
    w_p, w_sk, t = _w(2 * R_A), _w(K.SKEWER_D), JH[1] - JH[0]
    far, b = max(far_r(w) for w in "UL"), 2 * LEV_HW
    arm = far - HUB_R
    fwd = HAND * arm / (b * t * t / 6)
    tor = HAND * (10.0 + max(WR.values())) / (0.23 * b * t * t)
    lip = ZS - (Z_L0 + KG * math.tan(22.5 * DEG))
    wall = SLAB_HW - FOOT - KG
    b_l = 2 * (Z_L0 + FOOT - NECK - Z_FL)
    out_ = Y_TIP + STROKE - SLAB_Y[1]                        # 맨 위에서 홈 밖으로 나온 길이
    q_ = K.FIT_D
    zk = min((2 * NECK) * ((Z_ROD - Z_FT) ** 3 - q_ ** 3) / (6 * (Z_ROD - Z_FT)), (Z_ROD - Z_FT) * ((2 * NECK) ** 3 - q_ ** 3) / (12 * NECK))      # 손잡이 구멍이 뚫린 단면(약한 쪽)
    t_h = min(Z_HO - Z_FT - q_ / 2, Z_ROD - Z_HO - q_ / 2 / RT + 0.5)      # 구멍 둘레의 가장 얇은 살
    return [
        ("축 기둥 뿌리(옆으로)", v["M"] / w_p, LIM_X),
        ("축 기둥(앞으로 당김)", ear_n * (R_A + EAR_OUT / 2) / w_p + ear_n / (math.pi * R_A ** 2), LIM_X),
        ("축 기둥 가로 밀림", 4 / 3 * v["R"] / (math.pi * R_A ** 2), LIM_X),
        ("귀(하나에 몰릴 때)", ear_n * EAR_OUT / (ew * eh ** 2 / 6), LIM_X),
        ("손잡이 팔(옆으로)", (HAND * arm + 0.0) / (t * b * b / 6) + HAND / (b * t), LIM_P),
        ("손잡이 팔(앞으로 당김과 비틀림)", fwd / 2 + math.hypot(fwd / 2, tor), LIM_P),
        ("손잡이 팔(태핏이 밀 때 붙잡힘)", v["tap"] * (abs(XR) - HUB_R + 6.0) / (t * b * b / 6), LIM_P),
        ("사분원 끝", v["tip"] * 6.0 / (t * 8.0 ** 2 / 6), LIM_P),
        ("태핏 뿌리", v["tap"] * (Z_TAP - Z_ROD) / _w(2 * TAP_R), LIM_X),
        ("막대 등줄기 목(발이 턱에 걸릴 때)", kn * (FOOT - NECK) / (b_l * (Z_L0 + FOOT - NECK - Z_FT) ** 2 / 6) + kn / (b_l * 2 * NECK), LIM_X),
        ("홈 턱", kn * (FOOT - NECK) / 2 / (b_l * lip ** 2 / 6), LIM_X),
        ("홈 벽 뿌리", kn * (Z_L0 + FOOT - NECK - Z_FL) / (b_l * wall ** 2 / 6), LIM_X),
        ("막대 위 끝 굽힘", HAND * out_ / zk, LIM_P),
        ("손잡이 구멍 둘레가 벌어짐", 1.5 * HAND * (SK_H - D_HO / 2) / D_HO / (D_HO / 2 * t_h * 2), LIM_X),
        ("손잡이 꼬치 휨", HAND * (SK_H - D_HO) / w_sk, LIM_SK),
    ]


# ═════════════════ 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
def peg_pull_multi(poly, pegs, loads_):
    """판은 뒤판에 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만). loads_ = [((x, y, z), (Fx, Fy, Fz))] 가 함께 걸릴 때
    판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 하면 꼬치가 받는 뽑는 힘(굳은 판이 도는 비례 나눔)의 최댓값과 그 변"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads_)
    best = (Fz / len(pegs) if Fz > 0 else 0.0, "앞으로 곧게")
    X, F_ = np.array([p for p, _ in loads_], float), np.array([F for _, F in loads_], float)
    mo, fs = np.stack([X[:, 1] * F_[:, 2] - X[:, 2] * F_[:, 1], X[:, 2] * F_[:, 0] - X[:, 0] * F_[:, 2]], 1).sum(axis=0), F_.sum(axis=0)      # 원점 둘레 돌림힘(가로·세로 축)
    for k in range(len(pts)):
        a = np.array([pts[k][0], pts[k][1], 0.0])
        b = np.array([pts[(k + 1) % len(pts)][0], pts[(k + 1) % len(pts)][1], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = float(e[0] * (mo[0] - a[1] * fs[2]) + e[1] * (mo[1] + a[0] * fs[2]))
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        T_ = M * max(ds) / den if den > 0 else float("inf")
        if T_ > best[0]:
            best = (T_, f"변 {k}")
    return best


@lru_cache(None)
def anchor_pull():
    """손잡이 끝에 손 10 N(26 방향, 다섯 자리) / 두 손잡이를 끝과 추에서 50 N 까지 네 방향으로 붙잡고 막대를 밂 / 손잡이 끝을 10 N 으로 26 방향. 멈춤 꼬치 둘은 셈에 넣지 않음(따로 뽑힘을 봄)"""
    plan = fill_plan().simplify(0.2)
    pegs = [K.hole(h) for h in H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    ends = []
    for w in "UL":
        s = 1.0 if w == "U" else -1.0
        for a in (0.0, A_STOP):
            pp = [((WC[w][1][0] + s * WR[w], WC[w][1][1]), WT_H[w])] + ([((-LEV_U - LEV_HW, 0.0), JH[1])] if w == "U" else [(pol(S_ARC, 45.0), JH[1])])
            for (x, y), z in pp:
                c, s_ = math.cos(SG[w] * a * DEG), math.sin(SG[w] * a * DEG)
                ends.append(((AX[w][0] + x * c - y * s_, AX[w][1] + x * s_ + y * c), z))
    out = {"막대 손잡이만": 0.0, "손잡이를 붙잡고 막대를 밂": 0.0, "손잡이 끝을 당김": 0.0}
    for d in dirs:
        for q in (0.0, 10.0, 20.0, 30.0, STROKE):
            hand = ((XR, Y_TIP + q, Z_HO), tuple(HAND * x for x in d))
            out["막대 손잡이만"] = max(out["막대 손잡이만"], peg_pull_multi(plan, pegs, [hand])[0])
            for p, z in ends:
                for hv in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                    out["손잡이를 붙잡고 막대를 밂"] = max(out["손잡이를 붙잡고 막대를 밂"], peg_pull_multi(plan, pegs, [hand, ((*p, z), (HOLD * hv[0], HOLD * hv[1], 0.0))])[0])
        for p, z in ends:
            out["손잡이 끝을 당김"] = max(out["손잡이 끝을 당김"], peg_pull_multi(plan, pegs, [((*p, z), tuple(HAND * x for x in d))])[0])
    # 멈춤 꼬치: 손잡이 끝을 비스듬히 앞으로 당기면 홈 끝이 꼬치를 누르면서 앞으로 끎(앞으로 끄는 힘은 손 힘의 앞쪽 몫과 마찰 가운데 작은 쪽)
    out["멈춤 꼬치(마찰 0.5)"] = max(min(0.5 * HAND * math.cos(b) * far_r(w) / stop_at(w)[0], HAND * math.sin(b)) for w in "UL" for b in np.linspace(0, math.pi / 2, 181))
    return out


# ═════════════════ 손가락·끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 1e9, ""
    st = {**statics(), "뒤판": board_slab()}
    for q, u, l_, _ in cycle(0.5)[::2]:
        fz = mf.Manifold.cylinder(FING_L, FING_D / 2, FING_D / 2, 48).rotate((-90.0, 0.0, 0.0)).translate((XR, Y_TIP - FING_L + q, Z_HO))
        for k, m in [*st.items(), *((k, m) for k, m in movers(q, u, l_).items() if k != "손잡이 꼬치")]:
            g = float(fz.min_gap(m, 40.0))
            if g < best:
                best, who = g, k
    return best, who


RODSET = {"막대", "손잡이 꼬치", "위 태핏", "아래 태핏"}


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
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  fing: 들어가는 손가락 지름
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
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), fing / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                got[got] = dist(p16[got], G[o][back[got]]) >= fing / 2 - (0.0 if o == b else 0.3)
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


def _smooth(g):
    """모서리를 0.4 둥글게 부풀려(조금 넓게 = 나쁜 쪽) 바깥쪽 방향이 끊기지 않게 함"""
    return g.buffer(0.4, 6).simplify(0.02)


@lru_cache(None)
def fixed_fronts():
    d = {"받침판": fill_plan(), "바닥판": box(K.BOARD_X[0], 0.0, K.BOARD_X[1], K.BASE_TOP)}
    for w in "UL":
        d[NM[w][0:2].strip() + " 기둥과 귀"] = circ(R_A + EAR_OUT, AX[w])
        d[BLOCK[w]] = affinity.translate(stop_block(w), *AX[w])
        d["위 멈춤 꼬치" if w == "U" else "아래 멈춤 꼬치"] = circ(SKR, K.hole(H_ST[w]), 24)
    return {k: _smooth(g) for k, g in d.items()}


@lru_cache(None)
def pinch_runs():
    """손가락이 끼일 수 있는 움직임 모두: 손이 막대를 올리고 내림, 손이 손잡이 끝을 직접 돌림(상대가 걸려 있을 때와 들려 있을 때). 놓인 손잡이가 무게로 돌아가는 길은 손으로 끝을 돌리는 길과 같고 힘은 그 수십 분의 1"""
    r6 = lambda *p: tuple(round(float(x), 5) for x in p)   # noqa: E731
    qt = [_bis(lambda q: tap_angle("L", q) <= 0, 0.0, STROKE, 30), _bis(lambda q: tap_angle("U", q) <= 0, STROKE, 0.0, 30)]      # 태핏이 손잡이에 닿는 자리
    qs = np.array(sorted([*np.arange(0.0, STROKE + 0.1, 1.0), *qt]))
    c = ride(qs, qs[::-1])
    up, dn = [r6(*r[:3]) for r in c if r[3]], [r6(*r[:3]) for r in c if not r[3]]
    aa = np.linspace(0.0, A_STOP, 30)
    out = [("막대를 올릴 때", np.array([p[0] for p in up]), HAND, up), ("막대를 내릴 때", np.array([p[0] for p in dn]), HAND, dn)]
    ug, lg = [(STROKE, a, A_STOP) for a in aa], [(0.0, A_STOP, a) for a in aa]
    out += [("위 손잡이 끝을 손으로 돌릴 때", aa * DEG, HAND * far_r("U"), [r6(*p) for p in ug]), ("아래 손잡이 끝을 손으로 돌릴 때", aa * DEG, HAND * far_r("L"), [r6(*p) for p in lg])]
    out += [("걸린 채 위 손잡이 끝을 손으로 돌릴 때", aa * DEG, HAND * far_r("U"), [r6(20.0, a, A_HOLD) for a in aa]), ("걸린 채 아래 손잡이 끝을 손으로 돌릴 때", aa * DEG, HAND * far_r("L"), [r6(20.0, A_HOLD, a) for a in aa])]
    # 두 끝이 맞걸려 선 뒤: 막대를 되돌려 반대쪽 끝까지(맞걸린 두 손잡이는 서 있다가 반대쪽 태핏이 풀어 줌), 또는 되돌렸다가 다시 밀어 끝까지
    for w, o, nm in (("L", "U", "올리다가"), ("U", "L", "내리다가")):
        t, a = jam_state(w)
        q0, end = _bis(lambda q: (tap_angle(w, q) < t) == (w == "L"), 0.0, STROKE, 30), 0.0 if w == "L" else STROKE      # noqa: B023
        q1 = _bis(lambda q: (tap_angle(o, q) > a) == (w == "L"), 0.0, STROKE, 30)      # noqa: B023  반대쪽 태핏이 상대에 닿는 자리
        way = lambda x, y: np.array([x, *np.arange(math.floor(x) if y < x else math.ceil(x), y, -1.0 if y < x else 1.0), y])   # noqa: E731
        for tag, legs in (("되돌릴", [(q0, q1), (q1, end)]), ("되돌렸다가 다시 밀", [(q1, q0), (q0, STROKE - end)])):
            ps, v = [], {w: t, o: a}
            for k, (x, y) in enumerate(legs):
                for q in way(x, y)[1 if k else 0:]:
                    if k:                                    # 태핏이 미는 쪽 먼저, 그다음 놓인 쪽
                        for e, z in enumerate((o, w) if tag == "되돌릴" else (w, o)):
                            u = tap_angle(z, float(q))
                            v[z] = max(u, settle(z, max(v[z], u), v[o if z == w else w], u, e == 1))
                    ps.append(r6(q, v["U"], v["L"]))
            out.append((f"{nm} 맞걸려 선 뒤 막대를 {tag} 때", np.array([p[0] for p in ps]), HAND, ps))
    return out


def by_weight(w, p0, p1):
    """놓인 손잡이 w 가 제 무게로 내려오는 걸음(p0 → p1)에 무게가 하는 일(N mm). 돌림힘은 그 걸음의 가장 큰 팔로"""
    i = 1 if w == "U" else 2
    return _mass(w, 1.0)[0] * 9.81e-3 * max(back_arm(w, p0[i], 1.0), back_arm(w, p1[i], 1.0)) * abs(p1[i] - p0[i]) * DEG


def pinch_bodies(grow=0.0):
    """앞에서 본 몸들(함께 움직이는 무리, 자기 좌표의 윤곽, 앞면 높이). 구멍은 메움. grow 는 출력 오차만큼 모두 부풀림. 앞면 높이는 모두 같게 두어 아무것도 손가락 길을 막지 않는 것으로 봄(더 엄함)"""
    g_ = lambda g: (g.buffer(grow) if grow else g)   # noqa: E731
    d = {NM[w]: (w, g_(_smooth(Polygon(lever_plan(w).exterior))), 0.0) for w in "UL"}
    d["막대"] = ("R", g_(box(XR - NECK, ROD_Y[0], XR + NECK, ROD_Y[1]).buffer(0.4)), 0.0)
    d["손잡이 꼬치"] = ("R", g_(box(XR - SKR, ROD_Y[1], XR + SKR, Y_TIP)), 0.0)
    d.update({f"{NM[w][:2].strip()} 태핏": ("T" + w, g_(tap_plan(w).buffer(0.4)), 0.0) for w in "UL"})
    d.update({k: ("fix", g_(g), 0.0) for k, g in fixed_fronts().items()})
    return d


def slot_dip(d=FING_D, grow=0.0):
    """지름 d 손가락의 둥근 끝을 굽은 홈에 댔을 때 손잡이 앞면 아래로 처지는 깊이(홈 폭은 grow 만큼 양쪽으로 넓어짐)"""
    h = (ST_B + 2 * SLOT_W) / 2 + grow
    return d / 2 - math.sqrt((d / 2) ** 2 - h * h) if h < d / 2 else 99.0


@lru_cache(None)
def pinch(grow=0.0, thin=False):
    """손가락 끼임(PINCH-METHOD 의 셈). 움직임마다 {(가, 나): 결과}, 뺀 자리(덮인 자리) 목록. thin = 가는 손가락(지름 10 이 7.5 까지, 판정에 안 넣는 참고 값)"""
    b = pinch_bodies(grow)
    skip = [frozenset(p) for p in itertools.combinations(sorted(RODSET), 2)]      # 한 몸
    post = [k for k in b if "기둥" in k or k in BLOCK.values()]
    few = {k: (*b[k][:2], 1.0) for k in (*NM.values(), *post, "막대")}

    def one(run):
        nm, us, tq, ps = run
        aud = []
        n, rod, p = len(ps), "막대를" in nm, np.array(ps, float)
        ds = np.append(np.abs(np.diff(us)), 0.0) * tq / HAND
        turn = np.append(np.diff(p[:, 1:], axis=0), [[0.0, 0.0]], axis=0)

        def travel(x, y, ds=ds, turn=turn, ps=ps, rod=rod, n=n):
            o = ds.copy()
            for w, i in (("U", 0), ("L", 1)):              # 제 무게로만 내려오는 걸음: 손이나 태핏이 미는 몸이 이 짝에 없을 때만. 같은 손잡이를 손 10 N 으로 돌리는 걸음은 따로 셈
                if rod and w in (x, y) and "fix" in (x, y):
                    o = np.where(turn[:, i] < -1e-6, [by_weight(w, ps[k], ps[min(k + 1, n - 1)]) / HAND for k in range(n)], o)
            return o
        sg = {"U": SG["U"] * DEG, "L": SG["L"] * DEG}
        where = lambda g, k, p=p: (0.0, (0.0, 0.0)) if g == "fix" else (sg[g] * p[k, 1 if g == "U" else 2], AX[g]) if g in AX else (0.0, (0.0, p[k, 0]))   # noqa: E731
        kw = dict(cyclic=False, skip=skip, dirs=(1,) if rod else (1, -1), **(dict(fing=10.0, squeeze=7.5) if thin else {}))
        res = pinch_ref({k: v for k, v in b.items() if k not in post}, where, n, travel, cover=False, **kw)
        # 기둥과 귀는 제 손잡이의 통이, 멈춤 토막은 제 손잡이의 굽은 홈이 늘 둘러싸고 있음(홈이 손가락보다 좁아, 홈에 걸친 손가락 끝이 처지는 깊이보다 토막 앞면이 더 깊음: slot_dip): 거기 댄 손가락은 손잡이가 먼저 막으므로 덮인 자리로 셈하고, 뺀 자리를 적음
        res.update({k: v for k, v in pinch_ref(few, where, n, travel, cover=True, audit=aud, **kw).items() if set(k) & set(post)})
        if thin:                                         # 굽은 홈 속: 폭이 10.4 라 가는 손가락은 들어갈 수 있음
            hole = {f"{NM[w]}의 홈": (w, lever_plan(w), 0.0) for w in "UL"}
            hole.update({k: b[k] for k in BLOCK.values()})
            res.update(pinch_ref(hole, where, n, travel, cover=False, cyclic=False, dirs=kw["dirs"], fing=10.0, squeeze=7.5, skip=[frozenset(p) for p in itertools.combinations(hole, 2) if len(set(p) & set(BLOCK.values())) != 1]))
        return nm, res, aud
    pinch_runs(), [_mass(w, 1.0) for w in "UL"]
    with ThreadPoolExecutor(6) as ex:
        got = list(ex.map(one, pinch_runs()))
    return {g[0]: g[1] for g in got}, [x for g in got for x in g[2]]


# ═════════════════ 기울기·안 빠짐·조립 ═════════════════
def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(도)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


CL_TILT = 2 * CLR / (HUB_H - JH[0]) / DEG                # 손잡이가 기둥에서 기울 수 있는 각(구멍 틈 나누기 통 길이)
STATES = ((0.0, A_STOP, 0.0), (20.0, A_HOLD + 0.05, 0.0), (STROKE, 0.0, A_STOP), (20.0, 0.0, A_HOLD + 0.05))


@lru_cache(None)
def tilt_gaps():
    """손잡이를 구멍 틈만큼 여덟 방향으로 실제로 기울이고 기둥 턱까지 뒤로 밀어, 닿기로 한 곳(기둥·제 멈춤 꼬치·태핏·상대 사분원) 밖의 모든 것과 가장 가까운 거리. 막대는 홈에서 앞으로 다 나온 자리"""
    st, best = statics(), (99.0, "")
    bare = st["받침"] - mf.Manifold.batch_boolean([_cyl(FOOT_R + 0.05, T, 60.0, *AX[w]) for w in "UL"], mf.OpType.Add)
    for q, u, l_ in STATES:
        rod = (rod_solid(q) ^ _bx(-60, 0, 0, 300, 0, Z_ROD)).translate((0.0, 0.0, 0.6))
        for w, a in (("U", u), ("L", l_)):
            m0 = handle_solid(w, a).translate((0.0, 0.0, SHO - JH[0]))
            own = (BLOCK[w], "위 멈춤 꼬치" if w == "U" else "아래 멈춤 꼬치")
            oth = {"받침": bare, "막대": rod, **{k: v for k, v in st.items() if k not in ("받침", *own, "바닥판")}}
            for az in range(0, 360, 45):
                m = tilt_solid(m0, CL_TILT, az, (*AX[w], (SHO + HUB_H) / 2))
                for k, s in oth.items():
                    g = float(m.min_gap(s, 5.0)) if hit(m, s) <= 0 else -1.0
                    if g < best[0]:
                        best = (g, f"{NM[w]}~{k}")
    # 두 사분원이 서로 반대로 기울고 앞뒤로 다 비켜나도 맞닿아 있는 두께
    left = (JH[1] - JH[0]) - (ARC["U"] + ARC["L"]) * math.tan(CL_TILT * DEG) - (Z_EAR - HUB_H + JH[0] - SHO)
    return (*best, left)


@lru_cache(None)
def pull_out():
    """손으로 당겨 봄: 입체를 0.05 mm(도)씩 움직여 처음 걸리는 자리와 1~4 갔을 때 걸리는 부피의 최솟값. {이름: (노는 거리, 부피)}"""
    st = statics()
    base = st["받침"]

    def go(f, stop, z0=0.0):
        z = z0
        while z < z0 + 3.0 and hit(f(z + 0.05), stop) <= TOL_V:
            z += 0.05
        return z - z0, min(hit(f(z0 + q), stop) for q in (1.0, 2.0, 3.0, 4.0))
    join = lambda rs: (max(r[0] for r in rs), min(r[1] for r in rs))   # noqa: E731
    fwd = lambda m: (lambda z: m.translate((0.0, 0.0, float(z))))   # noqa: E731
    out = {}
    for w in "UL":
        lo, hi = hold_play()[2][0], hold_play()[1][1]
        post = base ^ _cyl(14.0, 0.0, 60.0, *AX[w])
        out[NM[w] + "를 앞으로"] = join([go(fwd(handle_solid(w, a, o)), post) for a in np.linspace(lo, hi, 5) for o in OFFS[:1] + OFFS[1::2]])
        pin = st[BLOCK[w]]
        out[NM[w] + "를 더 돌리기(도)"] = go(lambda z: handle_solid(w, z), pin, A_STOP)   # noqa: B023
        out[NM[w] + "를 거꾸로 돌리기(도)"] = go(lambda z: handle_solid(w, -z), pin, 0.0)   # noqa: B023
    out["막대를 앞으로"] = join([go(fwd(rod_solid(q, dx)), base) for q in (0.0, 20.0, STROKE) for dx in (-KG, 0.0, KG)])
    out["막대를 위로"] = go(lambda z: rod_solid(STROKE + z), handle_solid("L", A_STOP))
    out["막대를 아래로"] = go(lambda z: rod_solid(-z), handle_solid("U", A_STOP))
    return out


@lru_cache(None)
def ear_cover():
    """귀 셋이 통 앞면을 덮는 넓이(제곱 mm): (끼우는 각에서, 일하는 각 가운데 가장 작을 때)"""
    a, b = 0.0, 99.0
    for w in "UL":
        hub = circ(HUB_R).difference(key_hole(w))
        g = lambda x: ear_plan().intersection(affinity.rotate(hub, SG[w] * x, origin=(0, 0))).area   # noqa: E731,B023
        a, b = max(a, g(KEY[w])), min(b, *(g(x) for x in np.linspace(hold_play()[2][0], hold_play()[1][1], 25)))
    return a, b


ASM = (20.0, 24.0, 8.0)                                  # 조립할 때의 자세(막대, 위, 아래)


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st = statics()
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=1.0: max(hits(m.translate((0.0, 0.0, float(z))), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    base, out, q, u, l_ = st["받침"], [], *ASM
    out.append(("막대를 위에서 홈에", max(hit(rod_solid(float(s)), base) for s in np.arange(q, 170.0, 2.0))))
    for d in (-6.0, 0.0, 6.0):                               # 막대를 가운데에서 6 mm 위아래로 어긋나게 두어도
        rod = rod_solid(q + d)
        out.append(("아래 손잡이를 기둥에", down(handle_solid("L", KEY["L"]), [base, rod], 26.0, 0.5)))
        out.append(("아래 손잡이를 눕히기", max(hits(handle_solid("L", float(a)), [base, rod]) for a in np.arange(max(1.0, tap_angle("L", q + d)), KEY["L"], 1.0))))
        low = handle_solid("L", 1.0)
        out.append(("위 손잡이를 기둥에", down(handle_solid("U", KEY["U"]), [base, rod, low], 26.0, 0.5)))
        out.append(("위 손잡이를 돌리기", max(hits(handle_solid("U", float(a)), [base, rod, low]) for a in np.arange(max(A_HOLD + 0.2, tap_angle("U", q + d)), KEY["U"], 1.0))))
    unit = [base, rod_solid(q), handle_solid("L", l_), handle_solid("U", u)]
    out.append(("받침을 뒤판에", max(down(m, [st["뒤판"], st["바닥판"]], 30.0, 3.0) for m in unit)))
    cur = [st["뒤판"], st["바닥판"], *unit]
    for n in (*BLOCK.values(), *STOPS, *PEG_NAMES.values()):
        out.append(("멈춤 토막" if n in BLOCK.values() else "멈춤 꼬치" if n in STOPS else "받침 꼬치", down(st[n], cur, 45.0, 3.0)))
        cur.append(st[n])
    out.append(("손잡이 꼬치", max(hits(grip_solid(q + float(s)), cur) for s in np.arange(0.0, 20.0, 1.0))))
    return out


def tip_arm(w, p, f):
    """점 p 에서 힘 방향 f 가 손잡이 w 를 드는(각이 커지는) 팔"""
    return ((p[0] - AX[w][0]) * f[1] - (p[1] - AX[w][1]) * f[0]) * SG[w]


def tip_touch(p, w):
    """점 p(사분원 w 의 자기 좌표, (..., 2))에서 사분원까지: (거리, 가장 가까운 점, 바깥 방향). 걸리는 끝 둘레(호, 둥근 모서리, 곧은 옆변)를 식으로 정확히"""
    c, r, C_ = np.array(quad_tip(w)), ARC_R[w] - TIP_R, ARC_C[w]
    e = TH_X[w] - SG[w] * A_HOLD + (-1.0 if w == "U" else 1.0) * tip_shift()[w]      # 곧은 옆변의 각
    d, n = np.array(pol(1.0, e)), np.array(pol(1.0, e - SG[w] * 90.0))      # 옆변 방향, 그 바깥쪽
    ln = np.maximum(np.linalg.norm(p - C_, axis=-1), 1e-9)
    a = C_ + (p - C_) * (r / ln)[..., None]                              # 안쪽 호에 가장 가까운 점
    b = (p @ d)[..., None] * d - TIP_R * n                   # 안쪽 옆변에 가장 가까운 점
    g = np.where((a @ n <= -TIP_R)[..., None], a, np.where((np.linalg.norm(b - C_, axis=-1) <= r)[..., None], b, c))
    v = p - g
    far = np.linalg.norm(v, axis=-1)
    inside = (p @ n <= -TIP_R) & (ln <= r)
    u = v / np.maximum(far, 1e-9)[..., None]
    return np.where(inside, -TIP_R, far - TIP_R), g + TIP_R * u, u


def _spin(v, a):
    x, y = np.cos(np.asarray(a) * DEG), np.sin(np.asarray(a) * DEG)
    return np.stack([v[..., 0] * x - v[..., 1] * y, v[..., 0] * y + v[..., 1] * x], -1)


def tip_gap(ang, off):
    """두 사분원(각 ang, 축 비켜남 off)의 (틈, 닿는 점, 위 손잡이가 받는 힘의 방향)"""
    got = []
    for w, o in (("U", "L"), ("L", "U")):
        co = np.array(AX[o]) + off[o]
        q = _spin(np.array(quad_tip(w)), SG[w] * ang[w]) + np.array(AX[w]) + off[w] - co
        d, p, u = tip_touch(_spin(q, -SG[o] * ang[o]), o)
        got.append((d - TIP_R, _spin(p, SG[o] * ang[o]) + co, _spin(u, SG[o] * ang[o]) * (1.0 if w == "U" else -1.0)))
    k = got[0][0] <= got[1][0]
    return np.where(k, got[0][0], got[1][0]), np.where(k[..., None], got[0][1], got[1][1]), np.where(k[..., None], got[0][2], got[1][2])


def rest_at(o, t, off):
    """상대가 t 도일 때 들린 손잡이 o 가 얹히는 각(안 얹히고 떨어지면 nan)"""
    w = "L" if o == "U" else "U"
    g = np.arange(A_STOP + 1.0, A_HOLD - 14.0, -0.1)
    h = tip_gap({o: g[None, :], w: t[:, None]}, off)[0] < 0
    i = h.argmax(1)
    hi, lo = g[np.maximum(i - 1, 0)], g[i]
    for _ in range(20):
        c = (hi + lo) / 2
        b = tip_gap({o: c, w: t}, off)[0] < 0
        lo, hi = np.where(b, c, lo), np.where(b, hi, c)
    return np.where(h.any(1), hi, np.nan)


def falls(x, y, p, n, mu, fill, off):
    """맞닿은 두 손잡이 가운데 x 가 제 무게로 떨어질 수 있는가(y 는 그 위에 얹혀 있거나 들림). n 은 x 가 받는 힘의 방향(p·n 은 여러 자세). 닿는 곳과 두 축에 같은 마찰, 마찰이 어느 쪽으로 걸리든"""
    ok = np.ones(len(p), bool)
    for th in (math.atan(mu) / DEG, -math.atan(mu) / DEG):
        f = _spin(n, th)
        ax, ay = tip_arm(x, (p - off[x]).T, f.T), tip_arm(y, (p - off[y]).T, -f.T)
        (tx, wx, rx), (ty, wy, ry) = ((_mass(w, fill)[0] * back_arm(w, A_HOLD, fill), _mass(w, fill)[0], axle_r(w, mu, fill)) for w in (x, y))
        F = (ty + ry * wy) / np.maximum(ay - ry, 1e-9)
        ok &= np.where(ay <= ry, ax < 0, tx - F * ax - rx * (wx + F) > 0)      # 상대가 버티지 못하거나 축에서 잠기면 x 가 받는 힘이 끝없이 커질 수 있음
    return ok


def rod_q(w, t, off):
    """손잡이 w 가 t 도일 때 태핏이 닿아 있는 막대 자리(막대가 홈에서 축 반대쪽으로 쏠림 = 같은 각에 막대가 더 많이 감)"""
    d = AX[w][0] + off[w][0] - XR + KG
    h = (LEV_HW + TAP_R + 0.005) / np.cos(t * DEG)
    y = AX["L"][1] + d * np.tan(t * DEG) - h if w == "L" else AX["U"][1] - d * np.tan(t * DEG) + h
    return y + off[w][1] - PAD[w]


JAM_MU = (0.0, 0.2, 0.3, 0.5, 0.55, 0.6, 0.65, 0.77)
JAM_FILL = (0.15, 1.0)


def _reverse(w, i, j):
    """한 경우(미는 손잡이 w, 두 축의 비켜남)에 막대를 되돌려 봄: (각, 얹힌 각, 닿는 점, 방향, 비켜남)"""
    o = "U" if w == "L" else "L"
    off = {w: np.array(OFFS[i]), o: np.array(OFFS[j])}
    t = np.arange(0.05, A_STOP, 0.25)
    e = t[np.isnan(rest_at(o, t, off))][0]                   # 끝이 다 지나가 저절로 떨어지는 각
    t = np.concatenate([t[t < e - 2.0], np.arange(e - 2.0, e + 0.05, 0.01)])
    a = rest_at(o, t, off)
    t, a = t[~np.isnan(a)], a[~np.isnan(a)]
    _, p, n = tip_gap({w: t, o: a}, off)
    return o, t, a, p, n, off


def _stuck(w, c, mu, fill):
    """되돌렸을 때 맞걸린 채 서는 자세들의 번호와, 바뀌는 자세의 번호"""
    o, t, _, p, n, off = c
    no = n if o == "U" else -n
    go = falls(o, w, p, no, mu, fill, off)                   # 상대가 떨어짐(들린 쪽을 밀어내면서라도)
    k = int(go.argmax()) if go.any() else len(t)
    return np.nonzero(~falls(w, o, p, -no, mu, fill, off)[:k])[0], k      # 되돌리면 들린 쪽이 도로 내려와야 하는데 걸침


@lru_cache(None)
def jam_state(w):
    """마찰 0.5 에서 맞걸리는 첫 자세(구멍이 안 비켜났을 때): (미는 쪽 각, 상대 각)"""
    c = _reverse(w, 0, 0)
    k = _stuck(w, c, 0.5, 0.15)[0][0]
    return float(c[1][k]), float(c[2][k])


@lru_cache(None)
def reversals():
    """막대를 가다가 아무 데서나 되돌릴 때 두 사분원의 끝이 맞걸린 채 서는 자리. 축 구멍이 비켜난 81가지, 마찰, 채움마다 셈(무게·축 마찰·닿는 곳 마찰). 미는 손잡이 각 0.25도마다, 바뀌는 자리 앞 2도는 0.01도(0.006 mm)마다.
    돌려줌 ({"jump": 폭이 갑자기 커지는 마찰, (오르내림, 마찰, 채움): [(폭, 바뀌는 자리에서 가장 먼 곳까지, 비켜난 번호)]}, 맞걸린 자세 [(미는 손잡이, 두 축 비켜남, 두 각, 닿는 점, 위 손잡이가 받는 방향, 마찰)])"""
    out, st, jump = {}, [], 9.0
    for w in "LU":
        for i, ow in enumerate(OFFS):
            for j in range(len(OFFS)):
                c = _reverse(w, i, j)
                o, t, a, p, n, off = c
                q, far = rod_q(w, t, off), t < t[-1] - 1.5      # 바뀌는 자리에서 1.5도(1 mm 쯤) 넘게 떨어진 곳
                for fill in JAM_FILL:
                    for mu in JAM_MU:
                        jam, k = _stuck(w, c, mu, fill)
                        q1 = float(q[min(k, len(t) - 1)])
                        out.setdefault((w, mu, fill), []).append((abs(float(q[jam[-1]] - q[jam[0]])) + 0.01 if len(jam) else 0.0, abs(q1 - float(q[jam[0]])) if len(jam) else 0.0, (i, j)))
                        if len(jam) and mu <= 0.5:
                            st += [(w, i, j, float(t[z]), float(a[z]), p[z], n[z], mu) for z in jam[::4]] + [(w, i, j, float(t[jam[-1]]), float(a[jam[-1]]), p[jam[-1]], n[jam[-1]], mu)]
                    no, pick = (n if o == "U" else -n), far & (np.arange(len(t)) % 5 == 0)
                    free = lambda mu: bool(falls(w, o, p[pick], -no[pick], mu, fill, off).all())   # noqa: E731,B023
                    if not free(jump):
                        jump = _bis(free, 0.1, min(jump, 2.0), 12)      # 먼 자리에서도 붙기 시작하는(폭이 갑자기 커지는) 마찰
    out["jump"] = jump
    return out, st


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
rod_make = lru_cache(None)(lambda: _flat(rod_local()))
upper_make = lru_cache(None)(lambda: _flat(handle_local("U")))
stop_make = lru_cache(None)(lambda: _flat(stop_solid("U")))
lower_make = lru_cache(None)(lambda: _flat(handle_local("L")))

PARTS = [
    dict(file="184-base.stl", label="받침(기둥 둘과 홈 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 홈의 턱과 귀 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="184-rod.stl", label="피스톤 막대(태핏 둘 한 몸)", count=1, make=rod_make, pose="넓은 발을 바닥에 놓고 태핏이 위로 오게 뽑아요. 손잡이 구멍 천장이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="184-upper.stl", label="위 손잡이(사분원과 추 한 몸)", count=1, make=upper_make, pose="평평한 뒷면을 바닥에 놓고 두꺼운 추가 위로 오게 뽑아요"),
    dict(file="184-stop.stl", label="멈춤 토막", count=2, make=stop_make, pose="네모난 끝을 바닥에 놓고 곧게 세워 뽑아요. 채움은 100퍼센트로 해요"),
    dict(file="184-lower.stl", label="아래 손잡이(사분원과 추 한 몸)", count=1, make=lower_make, pose="평평한 뒷면을 바닥에 놓고 두꺼운 추가 위로 오게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_H, count=1, use="손잡이(막대 위 끝 구멍 속)", at=[]),
    dict(len=SK_ST, count=2, use="멈춤 꼬치(멈춤 토막과 받침을 지나 뒤판에)", at=[H_ST["U"], H_ST["L"]]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침 꼬치(받침을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 0, 4: 0}
BUY = []


@lru_cache(None)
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


# ═════════════════ 무거운 셈을 다른 파이썬에 나눔 ═════════════════
def _jam_rows():
    rod_f = max(HAND * (abs(XR) / math.cos(a * DEG) + mu * LEV_HW) / (math.cos(a * DEG) - mu * math.sin(a * DEG)) for a in (A_HOLD, A_STOP) for mu in (0.0, 0.2, 0.3, 0.5)) / min(far_r(w) for w in "UL")      # 막대를 10 N 으로 밀 때의 돌림힘을 손잡이 끝을 누르는 힘으로 바꾼 것
    return [(nm, max(v[0] for v in jam_loads(h, b)[0].values()), [(n, float(v), l_) for n, v, l_ in jam_stress(h, b)]) for nm, h, b in (
        (f"막대를 {HAND:g} 뉴턴으로 계속 밂(그 돌림힘이 모두 맞걸린 끝으로 간다고 봄)", rod_f, True), (f"추나 손잡이 끝 하나를 {HOLD:g} 뉴턴으로 누름", HOLD, False), (f"두 손잡이를 함께 {HOLD:g} 뉴턴씩 누름", HOLD, True))]


JOBS = {"overlap": nominal_overlaps, "pinch0": lambda: pinch(0.0), "pinch3": lambda: pinch(0.3), "thin": lambda: pinch(0.0, True),
        "fast": lambda: {k: fast_run(2.0, *k) for k in ((0.5, 1.0, 0.0), (0.5, 0.15, 0.0), (0.77, 0.15, 0.0), (0.77, 1.0, 0.0), (0.5, 0.15, 0.5))},
        "press": lambda: (_jam_rows(), max(v[0] for v in stop_loads()[0].values()), [(n, float(v), l_) for n, v, l_ in stop_stress()])}      # 맞걸린 자세가 있어야 하는 press 는 맨 나중에 띄움
_PROC = {}


def start_jobs():
    """여섯 셈을 따로 띄움(이 파이썬까지 일곱). 맞걸린 자세(reversals)는 이미 센 것을 넘겨줌"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    for j in JOBS:
        p = subprocess.Popen([sys.executable, "-B", os.path.abspath(__file__), "--job", j], stdin=subprocess.PIPE, stdout=subprocess.PIPE, env=env)
        p.stdin.write(pickle.dumps(reversals() if j == "press" else None))
        p.stdin.close()
        _PROC[j] = p


@lru_cache(None)
def job(j):
    out = _PROC[j].stdout.read()
    if _PROC[j].wait() != 0:
        raise RuntimeError(f"184 의 셈 {j} 이 멈춤")
    return pickle.loads(out)


if __name__ == "__main__" and "--job" in sys.argv:
    _got = pickle.loads(sys.stdin.buffer.read())
    if _got:
        reversals = lambda: _got   # noqa: E731
    _res = pickle.dumps(JOBS[sys.argv[sys.argv.index("--job") + 1]]())
    sys.stdout.buffer.write(_res)
    sys.exit(0)


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
Q_FREE = _bis(lambda q: tap_angle("L", q) <= 0.0, 0.0, STROKE, 20)      # 맨 아래에서 올릴 때 태핏이 아래 손잡이에 닿기까지
_C = cycle(0.25)
Q_UP = next(b[0] for a, b in zip(_C, _C[1:]) if b[3] and a[1] - b[1] > 5.0)       # 올릴 때 걸쇠가 바뀌는 자리
Q_DN = next(b[0] for a, b in zip(_C, _C[1:]) if not b[3] and a[2] - b[2] > 5.0)   # 내릴 때
PLAY_HOLD = max(max(x[1] - A_HOLD, A_HOLD - x[0]) for x in hold_play()[0].values())
PLAY_ROD = rod_play()
JAM_MM = math.ceil(10 * max(x[k] for q, v in reversals()[0].items() if q != "jump" and q[1] <= 0.5 for x in v for k in (0, 1)) - 1e-6) / 10      # 두 끝이 맞걸릴 수 있는 구간(마찰 0.5 까지)
ROUGH_MM = max(x[1] for q, v in reversals()[0].items() if q != "jump" and q[1] == 0.77 for x in v)      # 마찰 0.77 일 때

GUIDE = dict(
    principle="사분원(원을 넷으로 나눈 부채꼴) 두 개가 서로를 붙잡았다가 놓아주는 걸쇠 장치예요. 옛 증기 기관에서 밸브(증기가 지나는 길을 여닫는 문)를 바꾸는 데 썼어요. "
              "피스톤 막대에는 손잡이를 치는 돌기가 두 개 있어요. 이 돌기를 태핏이라고 해요. 막대를 끝까지 올리면 아래 태핏이 아래 손잡이를 들어 올려요. 그러면 아래 사분원이 비켜나요. "
              "그 틈에 위 손잡이가 제 추의 무게로 돌아와요. 위 사분원의 둥근 가장자리가 아래 사분원의 끝을 막아요. 그래서 막대가 내려가도 아래 손잡이는 들린 채로 있어요. 책의 184번이 바로 이 순간이에요. "
              "막대를 끝까지 내리면 거꾸로 돼요. 위 손잡이가 눌리고 위 사분원이 비켜나서 아래 손잡이가 떨어져요. 막대가 가운데를 지날 때는 아무것도 바뀌지 않고, 두 끝에서만 탁 바뀌어요. 무게로 움직이니까 꼭 무대를 세워서 써요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        "책상에서 해요. 받침을 뒷면이 바닥에 닿게 놓아요. 피스톤 막대의 넓은 발을 받침 홈의 위쪽 끝에 맞추고 아래로 밀어 넣어요. 손잡이 구멍이 있는 끝이 위쪽이에요. 막대 아래 끝이 받침 아래 끝보다 20 mm쯤 위에 오면 멈춰요.",
        "아래 손잡이를 끼워요. 긴 팔이 하나뿐인 것이 아래 손잡이예요. 추(두꺼운 둥근 판)가 위로 가게 들고, 구멍의 홈 세 개를 아래 기둥의 귀(작은 혀) 세 개에 맞춰 끝까지 내려요. 추를 왼쪽으로 눕혀 팔이 옆으로 곧게 놓이게 해요. 막대의 아래 태핏은 팔 밑에 있어야 해요.",
        "위 손잡이를 끼워요. 추가 위로 가고 짧은 팔이 아래로 가게 들어요. 위 기둥의 귀에 맞춰 끝까지 내려요. 추를 오른쪽으로 눕혀요. 위 사분원의 끝이 아래 사분원에 닿으면 멈춰요. 막대의 위 태핏은 짧은 팔 위에 있어야 해요.",
        f"무대를 뒤로 눕혀요. 받침을 통째로 들어 뒤판에 얹어요. 멈춤 토막 2개를 사분원의 굽은 홈으로 넣어 받침의 네모 구멍에 끝까지 밀어 넣어요. 구멍이 안 보이면 손잡이를 살짝 돌려요. {SK_ST} mm 꼬치 2개를 토막 가운데 구멍으로 넣어 {H_ST['U']}·{H_ST['L']} 구멍에 꽂아요. 뒤판 뒤로 2 mm 나오게 밀어요. 토막은 손잡이가 너무 돌지 않게 막아요.",
        f"{SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. 이것도 뒤판 뒤로 2 mm 나오게 밀어요.",
        f"{SK_H} mm 꼬치를 막대 위 끝 구멍에 끝까지 밀어 넣어요. 이 꼬치가 손잡이예요. 뒤판 위로 솟아요.",
        f"무대를 다시 세워요. 손잡이 꼬치를 쥐고 막대를 멈출 때까지 천천히 내렸다가 멈출 때까지 올려요. 끝에 닿기 {STROKE - Q_UP:.0f} mm쯤 앞에서 사분원이 탁 바뀌어요. 이제 천천히 내려요. 아래 손잡이가 들린 채로 있지요? 이것이 책의 184번 모습이에요. "
        "두 사분원 사이와 손잡이 밑에는 손가락을 넣지 않아요.",
    ],
    ask=["막대를 가운데쯤에서만 오르내려 보세요. 손잡이가 바뀌나요? 증기 기관의 밸브가 피스톤이 끝에 왔을 때만 바뀌어야 하는 까닭은 무엇일까요?",
         "들린 아래 손잡이의 추를 손가락으로 살짝 눌러 보세요. 왜 위 사분원이 돌아가지 않을까요? 아래 사분원의 끝이 위 사분원을 어느 쪽으로 누르는지 살펴보세요. 위 사분원의 축 쪽을 누르고 있지 않나요?"],
    simplify=[
        f"막대가 오르내리는 거리 {STROKE:.0f} mm, 손잡이가 걸려 있는 각 {A_HOLD:.0f}도, 위 사분원의 반지름 {R_ARC:.0f} mm, 두 사분원이 만나는 자리는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. "
        f"축 자리만 옮겼어요. 위 축은 왼쪽 {M_AX['U'][0] - AX['U'][0]:.0f} mm, 아래 {M_AX['U'][1] - AX['U'][1]:.1f} mm이고, 아래 축은 왼쪽 {M_AX['L'][0] - AX['L'][0]:.0f} mm, 위 {AX['L'][1] - M_AX['L'][1]:.0f} mm예요. 막대는 왼쪽 {M_XR - XR:.1f} mm 옮겼어요.",
        "모델에서는 위 사분원이 앞, 아래 사분원이 뒤에 있고, 아래 사분원 끝의 핀이 위 사분원에 얹혀요. 여기서는 두 사분원을 같은 높이에 두고 끝끼리 바로 얹히게 했어요. 그래야 서포트 없이 튼튼하게 뽑혀요. "
        f"그래서 아래 사분원의 반지름이 {math.hypot(24.02, 38.52) + 3.25:.0f} mm에서 {S_ARC:.0f} mm로 바뀌었어요. 아래 사분원이 펼쳐진 각은 60도에서 {SPAN['L']:.0f}도로 바뀌었어요. 두 사분원이 만나는 끝은 세게 눌려도 부러지지 않게 {TIP_Z - JH[1]:.0f} mm 더 두껍게 했어요. 사분원의 둥근 가장자리는 걸리는 끝으로 갈수록 축에서 {max(np.linalg.norm(np.array(pol(ARC_R[w], TH_X[w] - SG[w] * 25.0)) + ARC_C[w]) - ARC[w] for w in 'UL'):.0f} mm쯤 더 멀어지게 했어요. 그러면 거칠어도 덜 붙어요. 서로 받치고 놓아주는 원리는 같아요.",
        "모델에는 밸브 막대와 밸브 상자가 세 벌 달려 있어요. 여기서는 추가 밸브 판을 겸해요. 손잡이가 걸리면 받침의 둥근 구멍을 덮고, 제 무게로 돌아오면 구멍이 열려요. 구멍이 열린 쪽으로 증기가 지나간다고 생각하면 돼요.",
        f"모델에는 아래 손잡이를 떨어뜨리는 추가 따로 없고 위 손잡이에만 뒷추가 있어요. 여기서는 두 손잡이 모두 추를 달았어요. 모델의 뒷추는 축에서 23 mm 떨어져 있고, 여기 추는 {WC['U'][0][0]:.0f} mm와 {-WC['L'][0][0]:.0f} mm 떨어져 있어요. 위 손잡이의 왼쪽 팔은 57.5 mm에서 {LEV_U + LEV_HW:.0f} mm로 줄였어요. 그래야 추 쪽이 더 무거워져서 잘 돌아와요.",
        f"사분원의 굽은 홈과 멈춤 토막은 모델에 없어요. 손잡이를 세게 눌러도 버티고, 손잡이가 {A_STOP:.0f}도보다 더 돌거나 기둥에서 빠지지 않게 하려고 더했어요. 걸린 각보다 {A_STOP - A_HOLD:.0f}도쯤 더 밀어야 상대가 걸리지 않고 지나가요.",
        "모델에서는 기관이 피스톤 막대를 움직여요. 여기서는 막대 위에 꽂은 손잡이로 손이 움직여요. 손잡이 두 개는 손으로 돌리지 않아도 막대를 따라 움직여요.",
        f"구멍에 틈이 있어서 손잡이가 걸리는 각이 {PLAY_HOLD:.1f}도쯤, 막대가 오르내리는 거리가 {max(STROKE - PLAY_ROD[0], PLAY_ROD[1] - STROKE):.1f} mm쯤 달라질 수 있어요. 막대를 멈출 때까지 밀면 틀림없이 바뀌어요. 바뀌기 바로 앞 {JAM_MM:.1f} mm 안에서 막대를 되돌리면 두 사분원의 뾰족한 끝끼리 맞걸린 채 멈출 수 있어요. 막대를 끝까지 밀면 풀려요. 사분원 가장자리와 기둥이 아주 거칠면 {ROUGH_MM:.0f} mm쯤 앞에서 되돌려도 그럴 수 있어요. 그러니 사포로 매끈하게 다듬어요.",
        "손가락이 끼지 않게 하려고 모델에 없는 살을 더했어요. 두 손잡이의 축 둘레는 둥근 판으로 메웠어요. 태핏은 손잡이 반대쪽으로 길게 이었어요. 받침에는 손잡이가 지나가는 자리 밑에 얇은 판을 깔았어요.",
    ],
    note="네 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 15퍼센트 이상으로 해요. 추에 난 가는 틈은 막지 않아요. 살을 얇게 나눠서 채움이 달라도 추의 무게가 거의 같게 한 거예요. "
         "기둥과 손잡이 구멍, 사분원의 둥근 가장자리는 사포로 매끈하게 다듬어요. 두 사분원이 만나는 뾰족한 끝은 둥글게 갈지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def check():
    start_jobs()
    rows = []
    st = statics()
    bs = [m.bounding_box() for p in ((0.0, A_STOP, 0.0), (STROKE, 0.0, A_STOP)) for k, m in {**movers(*p), "받침": st["받침"]}.items() if k not in ("피스톤 막대", "손잡이 꼬치")]
    x0, x1, y0, y1 = min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)
    ok = all(K.name_of(*K.hole(n)) == n for n in (*H_ANCH, *H_ST.values(), *H_AX.values())) and x0 >= K.BOARD_X[0] and x1 <= K.BOARD_X[1] and y0 >= K.BASE_TOP and y1 <= K.BOARD_Y[1]
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 받침과 손잡이가 뒤판 안", ok, f"위 축 {H_AX['U']}, 아래 축 {H_AX['L']}, 멈춤 꼬치 {H_ST['U']}·{H_ST['L']}, 받침 꼬치 {'·'.join(H_ANCH)}. 가로 {x0:.1f}~{x1:.1f}, 세로 {y0:.1f}~{y1:.1f} mm. 막대의 손잡이만 뒤판 위로 솟음(끝 높이 {Y_TIP:.0f}~{Y_TIP + STROKE:.0f})"))
    c3, sh = cycle(0.5, 3), solid_hold()
    n = len(c3) // 3
    drift = max(abs(a[k] - b[k]) for a, b in zip(c3[n:2 * n], c3[2 * n:]) for k in (1, 2))
    mid = [[r for r in c3[n:2 * n] if r[3] == up and STROKE / 2 - 4.9 < r[0] < STROKE / 2 + 4.9] for up in (True, False)]
    ok = drift < 0.01 and all(r[1] > A_HOLD - 0.1 and r[2] < 0.01 for r in mid[0]) and all(r[2] > A_HOLD - 0.1 and r[1] < 0.01 for r in mid[1]) and abs(c3[0][2]) < 0.01 and all(abs(v[0] - A_HOLD) < 0.05 and v[1] <= 0.06 for v in sh.values())
    rows.append(K.row("원본과 같은 움직임(설계표 값): 행정 40, 걸린 각 22.9도(0.4 라디안), 올라갈 때는 위 손잡이가, 내려갈 때는 아래 손잡이가 걸려 있음(184 자세)", ok,
                      f"실제 윤곽으로 세 번 이어 오르내림(어긋남 {drift:.3f}도). 입체로 찾은 걸린 각: 위 {sh['U'][0]:.2f}, 아래 {sh['L'][0]:.2f}도(그때 두 사분원 틈 {sh['U'][1]:.3f}, {sh['L'][1]:.3f} mm). 맨 아래에서 {Q_FREE:.0f} mm 는 그냥 올라가고, 올릴 때 {Q_UP:.1f}, 내릴 때 {Q_DN:.1f} mm 자리에서 바뀜"))
    rows.append(K.row("밸브: 놓인 손잡이 쪽 구멍은 열리고 걸린 손잡이 쪽 구멍은 덮임", all(v[2] < 0.01 and v[3] > 0.95 for v in sh.values()),
                      "; ".join(f"{NM[w]} 놓였을 때 덮인 넓이 {sh[w][2] * 100:.0f}, 걸렸을 때(더 밀렸을 때까지) {sh[w][3] * 100:.0f}퍼센트" for w in "UL") + ". 원본의 밸브도 놓인 쪽이 열림"))
    rv, jst = reversals()
    far = lambda mu, w="UL": max(x[1] for k, v in rv.items() if k != "jump" and k[1] == mu and k[0] in w for x in v)   # noqa: E731
    wd = lambda mu, w="UL": max(x[0] for k, v in rv.items() if k != "jump" and k[1] == mu and k[0] in w for x in v)   # noqa: E731
    jt = next(t for t in GUIDE["simplify"] if t.startswith("구멍에 틈이"))
    rows.append(K.row("가다가 되돌리기: 두 끝이 맞걸린 채 설 수 있는 구간의 폭이 마찰 0.3·0.5 에서 0.5 mm 이하, 폭이 갑자기 커지는 마찰이 0.6 이상(가장 나쁜 경우)", max(wd(mu) for mu in (0.2, 0.3, 0.5)) <= 0.5 and rv["jump"] >= 0.6 and f"바로 앞 {JAM_MM:.1f} mm 안에서" in jt and f"{ROUGH_MM:.0f} mm쯤 앞" in jt,
                      f"올릴 때와 내릴 때, 벽 네 겹에 채움 15·100퍼센트, 두 축 구멍이 비켜난 81가지 모두에서 막대를 되돌려 봄(손잡이 각 0.25도마다, 바뀌는 자리 앞 2도는 0.01도마다). 무게와 마찰(닿는 곳, 두 축)로 셈. 폭(올릴 때/내릴 때): "
                      + ", ".join(f"마찰 {mu:g} 에서 {wd(mu, 'L'):.2f}/{wd(mu, 'U'):.2f} mm" for mu in (0.0, 0.2, 0.3, 0.5, 0.55, 0.6, 0.65))
                      + f". 폭이 갑자기 커지기 시작하는 마찰 {rv['jump']:.3f}. 마찰 0.5 까지는 바뀌는 자리에서 앞으로 {far(0.5):.2f} mm 안. 그 밖의 자리에서는 처음 그대로 돌아감. 참고(판정 아님): 마찰 0.77 이면 폭 {wd(0.77, 'L'):.1f}/{wd(0.77, 'U'):.1f} mm, 바뀌는 자리 {far(0.77, 'L'):.1f}/{far(0.77, 'U'):.1f} mm 앞부터(태핏이 손잡이에 닿을 때부터 내내)"))
    jf = jam_free()
    rows.append(K.row("맞걸려도 막대를 어느 쪽이든 끝까지 밀면 제대로 바뀜", jf[1] >= 1.0 and jf[2] >= 0.3 and len(jst) > 100,
                      f"맞걸리는 자세 {jf[0]}가지(축 구멍이 비켜난 81가지 포함) 모두에서 막대를 두 끝까지 보냄: 태핏이 미는 손잡이는 상대에 막히지 않고(상대가 들려도 멈춤까지 {jf[1]:.1f}도 남음) 지나가고, 멈춤 각까지 가면 상대가 쉬는 자리까지 내려가는 길에 틈이 {jf[2]:.1f} mm 이상"))
    jr, sf, ss = job("press")
    rows.append(K.row(f"걸린 채·맞걸린 채 밀거나 눌러도 안 부러짐(마찰 0~0.5): 층 사이 {LIM_X:.2f}, 굽힘 {LIM_P:.1f} 아래, 기둥 뿌리는 여유 10퍼센트 이상", all(v <= l_ * (0.9 if "기둥 뿌리" in n_ else 1.0) for _, _, q in jr for n_, v, l_ in q),
                      "맞걸리는 자세와 보통 걸린 자세 모두, 손잡이 둘레 어느 점이든. 손잡이 판은 0.5 mm 네모로 나눠 응력을 셈(힘이 닿는 점 둘레 2.5 mm 는 뺌). " + "; ".join(f"{nm}: 끝에 걸리는 힘 {F:.0f} 뉴턴, " + ", ".join(f"{n_} {v:.1f}(한계 {l_:.1f})" for n_, v, l_ in q) for nm, F, q in jr) + ". 꼬치는 이 힘을 안 받음"))
    rows.append(K.row(f"멈춤에 닿은 채 추나 손잡이 끝을 {HOLD:g} 뉴턴으로 눌러도 안 부러짐(내리누름과 들어 올림, 위아래 손잡이 모두): 층 사이 {LIM_X:.2f}, 굽힘 {LIM_P:.1f} 아래, 기둥 뿌리는 여유 10퍼센트 이상", all(v <= l_ * (0.9 if "기둥 뿌리" in n_ else 1.0) for n_, v, l_ in ss),
                      f"손잡이는 꼬치가 아니라 받침에 깊이 {Z_ST - Z_S0:.1f} mm 꽂힌 멈춤 토막({ST_L:g}, {ST_B:g} mm)에 면으로 닿음. 토막이 받는 힘은 가장 클 때 {sf:.0f} 뉴턴(상대도 함께 눌려 그 끝이 호를 누를 때). " + "; ".join(f"{n_} {v:.1f}(한계 {l_:.1f})" for n_, v, l_ in ss) + ". 멈춤 꼬치는 토막이 앞으로 빠지지 않게 붙잡기만 함"))
    v1, w1, n1 = job("overlap")
    rows.append(K.row("실제 입체끼리 겹침 0(오르내리는 내내, 놓인 손잡이가 돌아가는 도중까지)", v1 <= TOL_V, f"{n1}자세(막대 1 mm 마다, 바뀌는 둘레는 0.1 mm 마다, 돌아가는 도중은 1도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-3 else ''}"))
    hp, lim, zer = hold_play()
    txt = next(t for t in GUIDE["simplify"] if t.startswith("구멍에 틈이"))
    ok = all(v[2] >= 0.3 and v[3] >= 1.0 and v[0] > 20.0 for v in hp.values()) and f"{PLAY_HOLD:.1f}도쯤" in txt and PLAY_ROD[0] >= STROKE - Q_DN - (STROKE - Q_UP) + 1.0
    rows.append(K.row("헛도는 양(두 축 구멍의 틈이 어느 쪽으로 쏠려도, 막대가 홈 옆으로 가도): 걸린 각이 크게 안 달라지고, 멈춤까지 밀면 상대가 걸리지 않고 지나감", ok,
                      "; ".join(f"{NM[w]} 걸린 각 {hp[w][0]:.1f}~{hp[w][1]:.1f}도, 멈춤까지 {hp[w][3]:.1f}도 남고 그때 상대와의 틈 {hp[w][2]:.1f} mm" for w in "UL")
                      + f"(81가지 쏠림). 멈춤 각 {lim[0]:.1f}~{lim[1]:.1f}, 쉬는 각 {zer[0]:.1f}~{zer[1]:.1f}도. 막대의 실제 행정 {PLAY_ROD[0]:.1f}~{PLAY_ROD[1]:.1f} mm(학생 글에 적음)"))
    tg = tilt_gaps()
    rows.append(K.row("손잡이를 실제 입체로 기울이고 뒤로 밀어도 닿기로 한 곳 밖에는 안 닿음(여덟 방향, 네 자세), 사분원끼리 앞뒤로 안 어긋남", tg[0] >= 0.3 and tg[2] >= 2.0,
                      f"구멍 틈만큼 {CL_TILT:.2f}도 기울 때 가장 가까운 것 {tg[1]} {tg[0]:.2f} mm. 두 사분원이 서로 반대로 기울고 앞뒤로 비켜나도 두께 {JH[1] - JH[0]:g} 가운데 {tg[2]:.1f} mm 가 맞닿음"))
    po = pull_out()
    rows.append(K.row("손으로 당겨도 안 빠짐: 모양이 막음(입체를 움직여 봄, 걸리는 부피 0.3 세제곱 mm 넘게)", all(p <= 1.0 and v > 0.3 for p, v in po.values()),
                      "; ".join(f"{k} {p:.2f} 놀고 걸림({v:.1f})" for k, (p, v) in po.items()) + ". 손잡이는 기둥의 귀 셋과 멈춤 토막이, 막대는 홈의 턱과 두 손잡이가 막고, 받침은 받침 꼬치가 잡음(뽑는 힘은 아래 검사). 손잡이 꼬치는 구멍에 꼭 끼어 15 뉴턴쯤에서야 빠짐"))
    ka, kb = ear_cover()
    rows.append(K.row("귀: 끼우는 각에서만 홈을 지나고, 일하는 동안 늘 5 제곱 mm 넘게 덮음", ka < 0.01 and kb >= 5.0 and KEY["U"] - lim[1] > 10, f"끼우는 각 {KEY['U']:g}도에서 걸림 {ka:.2f}, 일할 때 덮음 {kb:.1f} 제곱 mm. 멈춤 토막 때문에 {lim[1]:.1f}도 넘게 못 가서 끼우는 각까지 {KEY['U'] - lim[1]:.0f}도 남음"))
    lk = {(y, th): slide_lock(y, th) for y in (Y_HAND, Y_TIP, ROD_Y[1] + 4.0) for th in (0.0, 15.0)}
    tl = turn_lock()
    rows.append(K.row(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", min(*lk.values(), *tl) >= LOCK_NEED,
                      "모든 접촉에 같은 마찰. 막대와 홈(올릴 때와 내릴 때, 다섯 자리, 여덟 방향으로 비스듬한 손 힘): " + ", ".join(f"손잡이 {'가운데' if y == Y_HAND else '끝' if y == Y_TIP else '뿌리'} {th:.0f}도 {v:.2f}" for (y, th), v in lk.items())
                      + f". 태핏이 손잡이를 밀 때 {tl[0]:.2f}, 두 사분원이 맞닿아 미끄러질 때 {tl[1]:.2f}(축 마찰과 구멍 틈 포함)"))
    fb = fall_back()
    rows.append(K.row("놓인 손잡이가 제 무게로 돌아감: 축 마찰의 5배 이상(마찰 0.5), 1.1배 이상(마찰 0.77). 벽 네 겹이면 속을 15퍼센트만 채워도 꽉 채워도", all(v >= (5.0 if mu <= 0.5 else 1.1) for (_, _, mu), v in fb.items()),
                      "; ".join(f"{NM[w]} 채움 {f_ * 100:.0f}퍼센트({_mass(w, f_)[0]:.0f} 그램): " + ", ".join(f"마찰 {mu:g} 에서 {fb[(w, f_, mu)]:.1f}배" for mu in (0.3, 0.5, 0.77)) for w in "UL" for f_ in FILLS)
                      + ". 원본도 위 손잡이는 뒷추로, 아래 손잡이는 제 무게로 돌아감"))
    fr = job("fast")
    h0, h2 = hand_force(), hand_force(2.0)
    rows.append(K.row("1초에 두 번 오르내려도 끝마다 꼭 바뀌고, 손 힘이 10 뉴턴 안", all(v[0] == v[1] for v in fr.values()) and max(h0, h2) <= HAND / 1.1,
                      "다섯 번 오르내리는 시간 흉내(태핏은 밀기만 함): " + "; ".join(f"마찰 {mu:g}·채움 {f_ * 100:.0f}퍼센트·튐 {b:g} 이면 {v[1]}번 가운데 {v[0]}번 바뀜" for (mu, f_, b), v in fr.items()) + f". 손 힘 천천히 {h0:.1f}, 1초에 두 번 {h2:.1f} 뉴턴(마찰 0.5)"))
    sr, ld = stress_rows(), loads()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr),
                      f"경우: 막대 손잡이를 10 뉴턴으로 밀거나 당김(옆·앞 쪽까지, 각 0.1도마다), 두 손잡이 둘레 어느 점이든 10 뉴턴으로 가장 나쁜 쪽(앞으로 당김 포함), 막대를 미는 동안 손잡이를 어느 점에서든 {HOLD:g} 뉴턴까지 붙잡음. "
                      f"가장 큰 힘: 태핏 {ld['tap']:.0f}, 사분원 끝 {ld['tip']:.0f}, 기둥 {ld['R']:.0f}, 귀 {pull_ear():.0f}, 홈 {groove_max():.0f} 뉴턴. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr)))
    ap_ = anchor_pull()
    rows.append(K.row(f"꼬치가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1 and HAND <= PEG_PULL / 1.1,
                      f"받침 꼬치({'·'.join(H_ANCH)})는 받침 둘레의 변마다 들리려 할 때 가장 많이 받는 것: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향, 붙잡는 힘 {HOLD:g} 뉴턴은 네 방향. 멈춤 꼬치는 받침을 잡는 셈에서 뺌. 손잡이 꼬치를 곧게 당기는 힘도 10 뉴턴"))
    fd, fw = finger_scan()
    rows.append(K.row(f"손잡이: 15 mm 물림, 꼬치가 뒤판 앞 {TIP:g} mm 안, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", D_HO >= 8 and Z_HO + SKR <= TIP and fd >= FING_NEED,
                      f"물림 {D_HO:g}, 꼬치 앞면이 뒤판에서 {Z_HO + SKR:.1f}, 가장 가까운 것 {fw} {fd:.1f} mm(오르내리는 내내 1 mm 마다, 무대까지). 돌리는 손잡이가 아니라 곧게 밀고 당기는 손잡이라 축에서 떨어진 거리는 따지지 않음"))
    pn = [(0.0, *job("pinch0")), (0.3, *job("pinch3"))]
    top = [sorted(((v["F"], v["ang"], v["pt"], nm, *k) for nm, d in p[1].items() for k, v in d.items()), key=lambda x: -x[0]) for p in pn]
    cov = [x for p in pn for x in p[2]]
    thn = sorted(((v["F"], v["ang"], v["pt"], nm, *k) for nm, d in job("thin")[0].items() for k, v in d.items()), key=lambda x: -x[0])
    over = [x for x in cov if x[6] > PINCH_LIM]
    dip = [slot_dip(FING_D, g) for g in (0.0, 0.3)]      # 한도를 넘는 뺀 자리는 모두 멈춤 토막에 댄 손가락이어야 하고, 지름 16 이 홈에 걸쳐 처져도 토막에 안 닿아야 함
    rows.append(K.row(f"손가락 끼임(공통 셈법): 지름 16 손가락이 들어갔다가 12 까지 눌리는 자리마다 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래, 출력이 0.3 mm 두꺼워져도", all(t[0][0] < PINCH_LIM for t in top) and max(dip) < JH[1] - Z_S1 and all(set(x[:2]) & set(BLOCK.values()) for x in over),
                      f"막대를 10 뉴턴으로 올리고 내릴 때, 손잡이의 가장 먼 끝을 10 뉴턴으로 돌릴 때(상대가 걸려 있을 때와 들려 있을 때), 맞걸려 선 뒤 막대를 되돌릴 때와 다시 밀 때. 두 쪽 둘레를 1 mm 마다, 센 자리와 경계는 0.1 mm 마다. 가장 센 자리 {top[0][0][0]:.1f}, 0.3 mm 두꺼우면 {top[1][0][0]:.1f} 뉴턴. 힘이 큰 자리: "
                      + "; ".join(f"{nm} {a}~{b} {F:.1f} 뉴턴(벌어진 각 {an:.0f}도, 가로 {p[0]:.0f} 세로 {p[1]:.0f})" for F, an, p, nm, a, b in top[0][:5])
                      + f". 뺀 것: 두 면이 90도 넘게 벌어져 손가락이 밀려나는 자리, 기둥·귀·멈춤 토막에 댄 손가락 가운데 그것을 둘러싼 손잡이가 먼저 막는 자리 {len(cov)}곳(가장 큰 값 {max([x[6] for x in cov] or [0.0]):.1f} 뉴턴). 놓인 손잡이가 제 무게로만 붙박이 쪽으로 내려오는 걸음은 그 무게로, 같은 손잡이를 손으로 돌리는 걸음은 10 뉴턴으로 따로 셈. 뺀 자리 가운데 한도를 넘는 {len(over)}곳은 모두 멈춤 토막에 댄 손가락인데, 토막 앞면이 손잡이 앞면보다 {JH[1] - Z_S1:.1f} mm 깊고 지름 16 손가락은 홈(폭 {ST_B + 2 * SLOT_W:.1f})에 {dip[0]:.1f} mm(출력이 0.3 mm 얇으면 {dip[1]:.1f})까지만 처져 못 닿음. 따로 입체로 잰 것(손가락 방향 49가지, 0.5 mm 칸, 손잡이 각 1도마다, 139자세): 지름 16 이 토막에 닿는 자리 0곳. 지름 10 은 홈으로 들어가 토막에 닿지만 그때 상대 손잡이까지 닿는 자리는 0곳(제 홈 끝과 토막 사이에 끼는 힘은 아래 가는 손가락 셈에 넣음). 참고(판정 아님), 지름 10 손가락이 7.5 까지 눌릴 때: "
                      + "; ".join(f"{nm} {a}~{b} {F:.1f} 뉴턴(벌어진 각 {an:.0f}도, 가로 {p[0]:.0f} 세로 {p[1]:.0f})" for F, an, p, nm, a, b in thn[:3])))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼우고 돌릴 때 걸리는 데 없음(막대가 6 mm 위아래로 어긋나 있어도)", w <= TOL_V, ", ".join(dict.fromkeys(nm for nm, _ in ap)) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rest = min(Z_HO - K.FIT_D / 2 - Z_FT, Z_FL)
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면, 손잡이 구멍 아래 살과 홈 바닥 포함)", min(*wl.values(), rest) >= K.MIN_WALL,
                      ", ".join(f"{p['label'].split('(')[0]} " + (f"{wl[p['file']]:.2f}" if wl[p["file"]] < 90 else "얇은 곳 없음") for p in PARTS) + f", 손잡이 구멍 아래 {Z_HO - K.FIT_D / 2 - Z_FT:.2f}, 홈 바닥 {Z_FL:g}"))
    tip = SK_BACK + SK_ST
    ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and tip - JH[1] >= 4.0 and tip <= TIP and abs(SK_BACK + SK_AN - T) < 0.01
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 멈춤 꼬치가 사분원 앞으로 4 mm 넘게 나옴", ok, f"{CUT_TXT}. 멈춤 꼬치 끝 {tip:g}(사분원 앞면 {JH[1]:g}, 토막 앞면 {Z_S1:g}), 받침 꼬치 끝 {SK_BACK + SK_AN:g}(판 앞면 {T:g}). 멈춤 고리 없음"))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(m)
        ok = ok and wt and oh < (1.05 * D_HO if "rod" in p["file"] else 1.0) and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음(손잡이 구멍 천장의 폭 1 mm 띠만 빼고), 출력판 안", ok, "; ".join(msgs)))
    G = GUIDE["steps"]
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", G[0]))
    used = [int(x) for t_ in G[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + G + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in G[5] and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and sorted(used) == sorted(q["len"] for q in SKEWERS) \
        and 5 <= len(G) <= 9 and all(h in G[5] for h in H_ANCH) and all(h in G[4] for h in H_ST.values()) and f"{SK_ST} mm 꼬치 2개" in G[4]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC = ("#c8a165", "#6b4f2a")
COL = {"멈춤 토막": ("#fbcfe8", "#9d174d"), "받침": ("#fde3c4", "#b45309"), "피스톤 막대": ("#ddd6fe", "#5b21b6"), "위 손잡이": ("#93c5fd", "#1e40af"), "아래 손잡이": ("#86efac", "#166534")}


def handle_front(w, a):
    return rot(lever_plan(w).difference(key_hole(w)), SG[w] * a, AX[w])


def rod_front(q):
    return unary_union([box(XR - NECK, ROD_Y[0] + q, XR + NECK, ROD_Y[1] + q), box(XR - FOOT, ROD_Y[0] + q, XR + FOOT, min(ROD_Y[1] + q, SLAB_Y[1] - 0.1))])


def tap_front(w, q):
    return affinity.translate(tap_plan(w), 0, q)


def pin_front(w):
    return affinity.translate(unary_union([circ(R_A), ear_plan()]), *AX[w])


def win_front(w):
    c = (AX[w][0] + WIN[w][0], AX[w][1] + WIN[w][1])
    return circ(WIN_RO, c).difference(circ(WIN_R, c))


def block_front(w):
    return affinity.translate(stop_block(w), *AX[w])


def grip_front(q):
    return box(XR - SKR, ROD_Y[1] + q, XR + SKR, Y_TIP + q)


def _front(f, q, u, l_, op=1.0):
    f.path(fill_plan(), "#fef3e2", "#d08a3a", 0.9, op)
    f.path(base_plan(), *COL["받침"], 0.9, op)
    for w in "UL":
        f.path(win_front(w), "#fdba74", "#b45309", 0.9, op)
        f.path(circ(WIN_R, (AX[w][0] + WIN[w][0], AX[w][1] + WIN[w][1])), "#334155", "#b45309", 0.9, op)
    f.path(box(XR - NECK, ROD_Y[0] + q, XR + NECK, ROD_Y[1] + q), *COL["피스톤 막대"], 1.0, op)
    for w in "UL":
        f.path(tap_front(w, q), "#7c3aed", "#4c1d95", 1.0, op)
    for w, a in (("L", l_), ("U", u)):
        f.path(handle_front(w, a), *COL[NM[w]], 1.1, op)
        f.path(rot(weight_plan(w), SG[w] * a, AX[w]), "none", COL[NM[w]][1], 0.7, op)
        f.path(rot(weight_slits(w), SG[w] * a, AX[w]), "#ffffff", COL[NM[w]][1], 0.5, op)
        f.path(pin_front(w), "#fdba74", "#b45309", 0.9, op)
        f.path(block_front(w), *COL["멈춤 토막"], 0.9, op)
    f.path(grip_front(q), *SKC, 0.9, op)


def lock_inset(f, x0, y0, scale, poses, gap=190.0):
    """두 사분원이 걸리고 놓이는 차례를 나란히 작게. GLM 이 짠 함수(검토해 줄여 씀)"""
    for k, p in enumerate(poses):
        f.at(x0 + gap * k, y0, scale)
        f.path(p["lower"], *COL["아래 손잡이"], 0.9, 1.0)
        f.path(p["upper"], *COL["위 손잡이"], 0.9, 1.0)
        f.path(circ(3.5, p["mark"]).difference(circ(2.6, p["mark"])), "#dc2626", "none", 0, 1.0)
        for a in p["arrows"]:
            f.line(*a, "arr", False, True)
        q_ = [p[z].bounds for z in ("lower", "upper")]
        b = [min(q_[0][0], q_[1][0]), min(q_[0][1], q_[1][1]), max(q_[0][2], q_[1][2]), max(q_[0][3], q_[1][3])]
        f.text((b[0] + b[2]) / 2, b[1] - 9.0, p["title"], "s", "middle")


def draw_assembly():
    f = K.Fig(1420, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 막대가 맨 위를 막 지나 내려가기 시작한 자세(책의 184번). 점선 = 막대를 끝까지 내렸을 때의 두 손잡이", "s", "start", px=True)
    f.at(385, 850, 2.75)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    q = 33.0
    _front(f, q, 0.0, A_HOLD)
    for w, a in (("U", A_STOP), ("L", 0.0)):
        f.path(lever_at(w, a), "none", COL[NM[w]][1], 0.8, 0.9, dash="4 3")
    for h in (*H_ANCH, *H_ST.values()):
        f.skewer_end(*K.hole(h), h, dy=5.5 if h in H_ANCH else -7.0)
    lab = [(XR + 1, Y_TIP + q - 8, -10, Y_TIP + q - 4, "손잡이 꼬치(올리고 내려요)", "start"), (XR - 5, 186, -48, 190, "피스톤 막대", "end"),
           (XR - 3, PAD["U"] + q, -64, 128, "위 태핏", "end"), (-38, AX["U"][1], -66, 114, "위 손잡이의 팔", "end"),
           (-49, 86, -78, 98, "아래 손잡이의 추(밸브 판)", "middle"), (XR - 3, PAD["L"] + q, -66, 62, "아래 태핏", "end"),
           (56.0, AX["U"][1] - 6, 70, 104, "위 손잡이의 추", "start"), (WIN["U"][0] + 2, AX["U"][1] + WIN["U"][1] + 2, 62, 186, "열린 밸브 구멍", "start"),
           (XP[0], XP[1], 50, 92, "여기서 서로 받쳐요", "start"), (30, 106, 52, 98, "위 사분원", "start"), (37, 74, 52, 78, "아래 사분원", "start"), (2, AX["L"][1] - 2, 20, 26, "축 기둥과 귀(받침 한 몸)", "start")]
    for x in lab:
        f.label(*x)
    f.line(-14, 196, -14, 178, "arr", False, True)
    f.text(790, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(815, 850, 2.75)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 60, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(q, 0.0, A_HOLD)
    for k in ("받침", *PEG_NAMES.values(), *STOPS, *BLOCK.values(), "손잡이 꼬치", "피스톤 막대", "아래 손잡이", "위 손잡이"):
        f.path(side_proj(d[k]), *COL.get("멈춤 토막" if k in BLOCK.values() else k, SKC), 0.9, 0.8)
    f.label(9, 228, 22, 232, "손잡이 꼬치", "start")
    f.label(13, 190, 24, 194, "피스톤 막대", "start")
    f.label(29, 116, 42, 122, "위 손잡이", "start")
    f.label(29, 82, 42, 90, "아래 손잡이", "start")
    f.label(33, AX["L"][1] + 2, 42, 52, "귀", "start")
    f.text(1010, 200, "사분원이 걸리고 놓이는 차례", "t", "start", px=True)
    mv = lambda w, a: rot(quad_plan(w), SG[w] * a, (AX[w][0] - XP[0], AX[w][1] - XP[1]))   # noqa: E731
    P0 = (0.0, 0.0)
    ps = [dict(title="내려가는 중: 위가 받쳐요(184)", lower=mv("L", A_HOLD), upper=mv("U", 0.0), mark=P0, arrows=[]),
          dict(title="맨 아래: 위가 비켜요", lower=mv("L", A_HOLD), upper=mv("U", A_STOP), mark=P0, arrows=[(14, 4, 20, 14)]),
          dict(title="아래가 떨어져 자리를 막아요", lower=mv("L", 0.0), upper=mv("U", A_STOP), mark=P0, arrows=[(2, -9, -12, -3)]),
          dict(title="올라가는 중: 아래가 받쳐요", lower=mv("L", 0.0), upper=mv("U", A_HOLD), mark=P0, arrows=[])]
    lock_inset(f, 1090, 330, 1.9, ps[:2], 200.0)
    lock_inset(f, 1090, 580, 1.9, ps[2:], 200.0)
    f.text(1010, 700, "맨 위에서는 거꾸로 돼요: 아래가 비키면 위가 돌아와요.", "s", "start", px=True)
    K.notes(f, 910, [f"● 막대를 끝까지 밀면 걸린 각({A_HOLD:.0f}도)보다 {A_STOP - A_HOLD:.0f}도쯤 더 돌아 상대 사분원이 지나갈 자리가 나요. 놓인 손잡이는 추의 무게로 돌아가요.",
                     "● 기둥의 귀 세 개와 굽은 홈 속 멈춤 토막이 손잡이를 붙잡고, 두 손잡이가 막대를 막아서 멈춤 고리가 없어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1340, 700)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def put(m, cx, cy, title, lines=()):
        s_ = 2.5
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s_)
        g.text(cx, cy - hh * s_ - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s_ + 42 + 15 * i, tx, "s", "middle", px=True)

    bb = lambda m: m.bounding_box()   # noqa: E731
    put(base_make(), 235, 300, "받침", [f"기둥 지름 {2 * R_A:g}(끝에 귀 {N_EAR}개), 꼬치 구멍 {len(H_ANCH) + 2}개", f"세로 {bb(base_make())[4] * 2:.0f}, 높이 {bb(base_make())[5]:.0f}"])
    put(rod_make(), 530, 300, "피스톤 막대", [f"길이 {ROD_Y[1] - ROD_Y[0]:.0f}, 태핏 지름 {2 * TAP_R:g}", "위쪽 끝에 손잡이 구멍"])
    put(upper_make(), 770, 200, "위 손잡이", [f"사분원 반지름 {R_ARC:.0f}, 두께 {JH[1] - JH[0]:g}, 추 두께 {WT_H['U'] - JH[0]:g}", "추 반대쪽에 짧은 팔"])
    put(lower_make(), 1090, 200, "아래 손잡이", [f"사분원 반지름 {S_ARC:.0f}, 두께 {JH[1] - JH[0]:g}, 추 두께 {WT_H['L'] - JH[0]:g}", f"구멍 지름 {2 * (R_A + CLR):.1f}, 귀가 지나는 홈 {N_EAR}개"])
    put(stop_make(), 930, 480, "멈춤 토막(2개)", [f"가로 {ST_B:g}, 세로 {ST_L:g}, 높이 {Z_S1 - Z_S0:.1f}", "가운데에 꼬치 구멍"])
    K.notes(g, 645, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _step_sheet(fname, title, steps, cols=None, rows=None, turn=0.0, per_row=3, pw=300, note=None, head=()):
    """core 의 step_sheet 와 같되 뒤판 위로 솟는 꼬치가 안 잘리게 줄마다 판 위에 빈 자리(mm)를 둠. head = [(그 줄 첫 칸 번호, 빈 자리)]"""
    def R(g):
        return affinity.rotate(g, turn, origin=(0, 0)) if turn else g

    def RP(x, y):
        if not turn:
            return x, y
        c, s_ = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        return x * c - y * s_, x * s_ + y * c

    c0, c1 = cols or (K.COLS[0], K.COLS[-1])
    r0, r1 = rows or (1, K.ROWS)
    i0, i1 = K.COLS.index(c0), K.COLS.index(c1)
    xa, xb = K.X0 + K.PITCH * i0 - 7, K.X0 + K.PITCH * i1 + 7
    ya, yb = K.Y0 + K.PITCH * (r0 - 1) - 7, K.Y0 + K.PITCH * (r1 - 1) + 7
    bx0, by0, bx1, by1 = R(box(xa, ya, xb, yb)).bounds
    sc = (pw - 40) / (bx1 - bx0)
    board_h = (by1 - by0) * sc + 26
    chars = int((pw - 16) / 11.5)
    caps = [K._wrap(st["cap"], chars) for st in steps]
    nrow = (len(steps) + per_row - 1) // per_row
    rows_ = [list(range(r * per_row, min(len(steps), (r + 1) * per_row))) for r in range(nrow)]
    stack_hs = [74 if any(steps[k].get("stack") for k in ks) else 0 for ks in rows_]
    hd = [dict(head).get(ks[0], 0) * sc for ks in rows_]
    phs = [hd[r] + 26 + board_h + stack_hs[r] + max(len(caps[k]) for k in ks) * 15 + 14 for r, ks in enumerate(rows_)]
    top = 44 + (16 * len(note) if note else 0)
    W = per_row * pw + (per_row + 1) * 12
    f = K.Fig(W, top + sum(h + 12 for h in phs) + 8)
    f.text(16, 28, title, "h", "start", px=True)
    if note:
        for k, line in enumerate(note):
            f.text(16, 48 + 16 * k, line, "s", "start", px=True)
    for k, st in enumerate(steps):
        r_ = k // per_row
        ph, stack_h = phs[r_], stack_hs[r_]
        up = hd[r_]
        px = 12 + (k % per_row) * (pw + 12)
        py = top + sum(h + 12 for h in phs[:r_])
        f.raw(f'<rect x="{px}" y="{py}" width="{pw}" height="{ph}" rx="10" fill="#f8fafc" stroke="#cbd5e1"/>')
        f.raw(f'<circle cx="{px + 18}" cy="{py + 17}" r="11" fill="#2563eb"/>'
              f'<text x="{px + 18}" y="{py + 21.5}" text-anchor="middle" font-size="13" font-weight="bold" fill="#fff">{k + 1}</text>')
        # 정면도(칸 밖으로 나가는 바닥판 등은 잘라 설명 글자와 겹치지 않게)
        f.raw(f'<clipPath id="stc{k}"><rect x="{px}" y="{py}" width="{pw}" height="{26 + board_h + up}"/></clipPath><g clip-path="url(#stc{k})">')
        f.at(px + 26 - bx0 * sc, py + 30 + up + by1 * sc, sc)
        f.path(R(box(xa, ya, xb, yb)), "#e8d3b0", "#9a7b4f", 1.0)
        for i in range(i0, i1 + 1):
            for j in range(r0 - 1, r1):
                f.path(R(Point(K.X0 + K.PITCH * i, K.Y0 + K.PITCH * j).buffer(K.FIT_D / 2, 16)), "#fff8ec", "#b08d5c", 0.5)
        for i in range(i0, i1 + 1):
            f.text(*RP(K.X0 + K.PITCH * i, yb + 1.5), K.COLS[i], "n")
        for j in range(r0 - 1, r1):
            tx, ty = RP(xa - 3.5, K.Y0 + K.PITCH * j - 1.2)
            f.text(tx, ty, str(j + 1), "n")
        for g in st.get("old", []):
            f.path(R(g), K.STEP_OLD_FILL, K.STEP_OLD_LINE, 0.9)
        for h in st.get("sk_old", []):
            f.path(R(Point(*K.hole(h)).buffer(K.SKEWER_D / 2, 16)), "#e7d6b8", "#a08660", 0.7)
        for g in st.get("new", []):
            f.printed(R(g), 0.95)
        for h in st.get("sk", []):
            x, y = RP(*K.hole(h))
            f.path(Point(x, y).buffer(K.SKEWER_D / 2 + 0.4, 24), "#c8a165", "#6b4f2a", 1.0)
            f.path(Point(x, y).buffer(0.9, 12), "#6b4f2a", "none", 0)
            f.raw(f'<text x="{f.xy(x, y)[0]:.1f}" y="{f.xy(x, y)[1] - 7:.1f}" text-anchor="middle" font-size="10.5" '
                  f'font-weight="bold" fill="#1d4ed8" stroke="#fff" stroke-width="2.6" paint-order="stroke">{h}</text>')
        for x0_, y0_, x1_, y1_ in st.get("arrows", []):
            a0, a1 = RP(x0_, y0_), RP(x1_, y1_)
            f.line(a0[0], a0[1], a1[0], a1[1], "arr", False, True)
        for cx, cy, r, a0, a1 in st.get("spin", []):
            c = RP(cx, cy)
            f.arc_arrow(c[0], c[1], r, a0 + turn, a1 + turn)
        for x, y, t in st.get("text", []):
            tx, ty = RP(x, y)
            f.text(tx, ty, t, "s")
        f.raw('</g>')
        # 꼬치 옆모습
        yy = py + 26 + board_h + up
        if st.get("stack"):
            f.raw(f'<text x="{px + 10}" y="{yy + 4}" font-size="10" fill="#475569">{st.get("stack_title", "꼬치 옆모습(왼쪽 뒤판 → 오른쪽 앞)")}</text>')
            tot = sum(t for _, t, _ in st["stack"])
            kx = min(6.0, (pw - 40) / max(tot, 1))
            x = px + 16
            cy = yy + 38
            if st.get("rod", True):
                f.raw(f'<rect x="{x - 8}" y="{cy - 2.5}" width="{tot * kx + 18}" height="5" fill="#d9b47a" stroke="#6b4f2a" stroke-width="0.7"/>')
            nl = 0
            for lab, t, kind in st["stack"]:
                fill, line = K._STACK_COL.get(kind, K._STACK_COL["old"])
                w = t * kx
                if fill:
                    f.raw(f'<rect x="{x:.1f}" y="{cy - 12}" width="{w:.1f}" height="24" fill="{fill}" stroke="{line}" stroke-width="0.8"/>')
                if lab:
                    ty = cy + 24 if nl % 2 == 0 else cy - 16
                    nl += 1
                    f.raw(f'<text x="{x + w / 2:.1f}" y="{ty:.1f}" text-anchor="middle" font-size="9" fill="#334155">{lab}</text>')
                x += w
        # 설명
        yc = py + 26 + board_h + up + stack_h + 12
        for n, line in enumerate(caps[k]):
            f.raw(f'<text x="{px + 10}" y="{yc + 15 * n:.1f}" font-size="12.5" fill="#16202e">{line}</text>')
    return f.save(fname, title)


def draw_steps():
    G = GUIDE["steps"]
    b_ = [fill_plan(), base_plan(), win_front("U"), win_front("L")]
    q, u, l_ = ASM
    rod = lambda s: [rod_front(s), tap_front("U", s), tap_front("L", s)]   # noqa: E731
    pins = [pin_front("U"), pin_front("L")]
    full = lambda p: [*b_, *rod(p[0]), handle_front("L", p[2]), handle_front("U", p[1]), *pins]   # noqa: E731
    blk = [block_front(w) for w in "UL"]
    pegs, sts = list(H_ANCH), list(H_ST.values())
    end = (33.0, 0.0, A_HOLD)
    steps = [
        dict(cap=G[0]),
        dict(cap=G[1], new=rod(q), old=[*b_, *pins], arrows=[(-52, 150, -52, 116)], text=[(62, 152, "책상에서")]),
        dict(cap=G[2], new=[handle_front("L", KEY["L"]), pin_front("L")], old=[*b_, *rod(q), pin_front("U")], spin=[(*AX["L"], 50.0, 122, 165)], text=[(62, 152, "책상에서")]),
        dict(cap=G[3], new=[handle_front("U", KEY["U"]), pin_front("U")], old=[*b_, *rod(q), handle_front("L", 0.0), pin_front("L")], spin=[(*AX["U"], 50.0, 45, 15)], text=[(75, 100, "책상에서")]),
        dict(cap=G[4], old=full(ASM), new=blk, sk=sts, stack=[("뒤판", 6.0, "board"), ("받침", Z_S0, "old"), ("멈춤 토막", Z_S1 - Z_S0, "old"), ("", SK_BACK + SK_ST - Z_S1, "gap")], stack_title="멈춤 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=G[5], old=full(ASM) + blk, sk=pegs, sk_old=sts, stack=[("뒤판", 6.0, "board"), ("받침", T, "old")], stack_title="받침 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=G[6], new=[grip_front(q)], old=full(ASM) + blk, sk_old=pegs + sts, arrows=[(-16, 224, -16, 206)]),
        dict(cap=G[7], old=full(end) + blk + [grip_front(end[0])], sk_old=pegs + sts, arrows=[(-52, 118, -52, 150), (-14, 164, -14, 140)]),
    ]
    return _step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=340,
                        head=[(0, 32), (3, 32), (6, 78)],
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "2·3·4단계는 판 위에 그렸지만 책상에서 해요. 막대 위쪽과 손잡이는 뒤판 위로 솟아요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    G, st, mv = GUIDE["steps"], statics(), movers(*ASM)
    pr = lambda f_, m: dict(kind="print", file=f"184-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=14, zoom=1.0), steps=[
        dict(text=G[0], add=[]),
        dict(text=G[1], add=[pr("base", st["받침"]), pr("rod", mv["피스톤 막대"])]),
        dict(text=G[2], add=[pr("lower", mv["아래 손잡이"])]),
        dict(text=G[3], add=[pr("upper", mv["위 손잡이"])]),
        dict(text=G[4], add=[pr("stop", st[BLOCK[w]]) for w in "UL"] + [dict(kind="skewer", len=SK_ST, at=h, solid=st[n]) for n, h in STOPS.items()]),
        dict(text=G[5], add=[dict(kind="skewer", len=SK_AN, at=h, solid=st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=G[6], add=[dict(kind="skewer", len=SK_H, at="손잡이", solid=mv["손잡이 꼬치"])]),
        dict(text=G[7], add=[]),
    ])
