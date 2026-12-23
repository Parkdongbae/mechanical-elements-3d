# 205 두 이빨 피니언 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m205.ts, 키트 src/mm507/kit/k205.ts(K205·CAM_R), 설계표 docs/mm507-sheets/205.md.
# 원문: 이 두 개짜리 피니언으로 바퀴를 돌린다. 피니언은 실은 캠 두 개이고, 바퀴 양쪽의 서로 다른 두 줄 이와 맞물린다. 한 줄의 이는 다른 줄의 이와 자리가 엇갈린다.
#
# 원본과 같은 것: 피니언이 구동(손잡이), 바퀴 이 12 + 12(반 칸 엇갈림), 축간 거리·캠 가장 큰 반지름의 비, 캠 윤곽(원본 표와 0.5 mm 안), 두 캠 180도 엇갈림, 12대 1.
#   모두 같은 배율 SC(1 단위 = 64 mm, 다른 번호의 1.28배: 이 끝이 피니언 축에서 0.12 단위밖에 안 떨어져 이보다 작으면 피니언 기둥이 가늘어 부러짐).
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 이를 조금 가늘고 짧게(캠과 이 사이 틈을 0.6 mm 로 키워 0.3 mm 통통하게 뽑혀도 돎), 피니언 자리(바로 아래가 아니라 오른쪽 아래), 바퀴를 앞짝·뒤짝 둘로, 앞 줄 이 앞에 살창 덮개판(손가락), 피니언 앞에 둥근 손잡이 원판, 피니언 둘레의 담.
#   피니언은 서포트 없이 뽑으려고 세 부품으로 나눔: 뒤 캠과 긴 통(기둥을 끝까지 감쌈), 통의 홈에 혀를 넣는 앞 캠, 통을 바깥에서 감싸는 손잡이 원판. 기둥에 닿아 도는 것은 긴 통뿐이라 받침 길이가 줄지 않음.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~5(턱 5.4) · 뒤 캠 5.5~9.2 과 뒤 줄 이 5.9~10.1 · 바퀴 가운데 판 10.1~12.3 · 앞 캠 13.2~16.2 과 앞 줄 이 12.3~17.1 · 덮개판과 담 ~19.2 · 손잡이 원판 20.6~24.6 · 원판의 통과 긴 통 ~26.8 · 빗장 ~30.5 · 손잡이 끝 53.4
# 안 빠지게: 두 기둥 목에 옆으로 끼우는 말굽 빗장을 짧은 꼬치가 붙잡음(n201 과 같은 모양).
import io
import itertools
import json
import math
import os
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

import core as K

NO = 205
NAME = "두 이빨 피니언"
MODEL = "m205"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 원본 값(kit/k205.ts K205) ═════════════════
M_D, M_IN, M_TIP, M_HW, M_CAM, NT, M_PLATE = 1.34, 0.84, 1.18, 0.04, 0.40, 12, 0.99
CAM_R = [float(v) for v in "0.257 0.247 0.238 0.229 0.219 0.210 0.201 0.191 0.182 0.172 0.162 0.153 0.144 0.135 0.128 0.122 0.117 0.115 0.114 0.115 0.117 0.122 0.128 0.135 0.144 0.153 0.162 0.172 0.182 0.191 0.201 0.210 0.219 0.229 0.238 0.247 0.257 0.266 0.275 0.284 0.293 0.302 0.311 0.320 0.329 0.338 0.347 0.356 0.365 0.374 0.383 0.392 0.400 0.400 0.400 0.400 0.400 0.392 0.383 0.374 0.365 0.356 0.347 0.338 0.329 0.320 0.311 0.302 0.293 0.284 0.275 0.266".split()]      # 원본 앞 캠 윤곽표(5도마다)
SC = 64.0                                          # mm / 단위
D, T_IN, T_TIP, T_HW, CAM_MAX = (v * SC for v in (M_D, M_IN, M_TIP, M_HW, M_CAM))
T_TIP, T_HW = T_TIP - 0.38, 2.27                   # 이를 원본(반폭 2.56)보다 가늘고 짧게: 캠 윤곽은 원본 그대로 두고 캠과 이 사이 틈만 키움
R_TIP = T_TIP + T_HW                               # 이 끝
W = (-14.0, 91.2)                                  # 바퀴 축
P_Y = 54.2                                         # 손잡이를 쥔 손가락과 바닥판 사이 13 mm 넘게
P = (W[0] + math.sqrt(D ** 2 - (W[1] - P_Y) ** 2), P_Y)      # 피니언 축(받침판 한 몸 기둥이라 구멍에 안 맞춰도 됨)
ROT = math.atan2(P[1] - W[1], P[0] - W[0]) + math.pi / 2     # 원본(피니언이 바로 아래)에서 돌아간 각

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_PAD = 5.0, 5.4
CB0, CB1 = 5.5, 9.2                                # 뒤 캠
TB0, MP0, MP1 = 5.9, 10.1, 12.3                    # 뒤 줄 이 뒷끝, 바퀴 가운데 판
CF0, CF1 = 13.2, 16.2                              # 앞 캠
CV0, CV1 = 17.1, 19.2                              # 덮개판
FL0, FL1, H1 = 20.6, 24.6, 26.8                    # 손잡이 원판, 원판의 통과 긴 통의 앞 끝
HTOP = FL1 + 28.8                                  # 손잡이 끝
CP_T, CP_A = 3.6, 1.5                              # 빗장 두께, 곧은 홈 높이
SK_CP, SK_AN, SK_BACK = 15, 15, -8.0
CP_P, CP_W = FL0 + 1.4, 15.1                       # 빗장 꼬치 구멍 끝(손잡이 원판, 바퀴)
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.15                                         # 도는 구멍 한쪽 틈(n169 와 같음)
GAP_C = 0.605                                      # 캠과 이 사이 틈(원본은 0.38 mm 에 해당). 두 윤곽이 0.3 mm 씩 통통하게 나와도 돌게
CUT_A = 0.525                                      # 바퀴가 이만큼(도) 처지거나 앞서도 안 닿게 캠을 더 깎음: 노는 각이 자리마다 고름
POST_P, POST_W = 5.46, 7.0                          # 피니언 기둥, 바퀴 기둥
TUBE = 7.9                                         # 두 캠을 잇는 긴 통(이 끝이 지나가는 두 쪽은 캠 윤곽만큼 얕게 깎음: tube_plan)
NECK, HEAD_R, CONE = 3.4, 5.0, 50.0
R_PL = R_TIP - 0.85                                # 바퀴 판 반지름
CR, HAN_R, R_DISC = 24.5, 5.7, 30.3                # 손잡이 자리, 손잡이 굵기, 원판
RB = POST_P + CLR                                  # 긴 통의 구멍
KCL = 0.08                                         # 긴 통에 끼우는 앞 캠과 손잡이 원판의 틈(한쪽)
SL_I, SL_O = 16.0, 39.5                            # 긴 통의 홈: 안쪽과 바깥쪽 모서리의 반각(앞 캠의 가장 좁은 쪽 둘레)
TON_W, HUB_P, LUG_R = 1.15, 10.0, 6.2              # 앞 캠 혀의 좁은 끝 반폭, 원판 통의 바깥 반지름, 원판 돌기의 안쪽 반지름
SLOT_W, SLOT_BAR = 4.7, 2.1                        # 살창: 틈의 폭(지름 5 도 못 들어감), 살
DISC_WIN = ((11.9, 16.6, 66.0, 60.0, 2.0), (18.7, 23.4, 60.0, 78.0, 2.0), (25.5, 28.2, 60.0, 78.0, 1.25))      # 손잡이 원판의 창: 안팎 반지름, 끝 각, 모서리
HA = 90.0                                          # 손잡이가 앞 캠에서 놓인 각(앞 캠의 볼록한 쪽과 반대, 뒤 캠의 볼록한 쪽). 캠이 이를 미는 두 옆면이 원판의 창 뒤에 오게
HUB_R, HUB_B, PAD_W, PAD_P = 20.0, 36.0, 36.5, 14.0      # 바퀴 가운데 통(앞짝, 뒤짝), 받침판 턱
KEY_R, KEY_PAD, KEY_PEG, KEY_CLR = 45.0, 5.6, 3.2, 0.08      # 바퀴 두 짝을 묶는 돌기 넷: 자리, 받침 돋을, 돌기 반지름, 틈
WIN_R = (59.0, 69.8)                               # 바퀴 가운데 판의 창
WIN_F = (60.5, 70.9)                               # 덮개판의 살창
R_CV = 73.1                                        # 덮개판 반지름: 이 끝 5 mm 는 앞에서 그대로 보임
CP_X = 14.6                                        # 빗장 꼬치 자리(축에서)
FN_R0, FN_R1, FN_Z = CAM_MAX + 0.8, R_DISC - 0.1, CV1            # 피니언 둘레 담
RG_R0, RG_R1 = R_TIP + 0.8, R_TIP + 3.2             # 바퀴를 한 바퀴 두르는 담. 이 사이의 홈에 놓인 손가락이 담의 끝이나 바닥판에 눌리지 않게 끝이 없는 고리로
H_ANCH = ("F11", "M11", "G5", "T7", "S1", "O1")    # 받침판 꼬치

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
RHO = 1.24e-3
Z_HAND = HTOP - FING_L / 2                         # 손잡이 끝 15 mm 의 가운데
Z_NEAR = FL1 + 0.5 + FING_D / 2                    # 원판 가까이를 쥘 때
Z_CB, Z_CF = (TB0 + CB1) / 2, (CF0 + CF1) / 2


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


def soft(g, r=1.5):
    return g.buffer(-r, 8).buffer(r, 8).simplify(0.002)


def post(r, z0, z_face):
    """기둥(원점 둘레): 끼운 것의 앞면 z_face 바로 앞에 빗장이 걸리는 목과 50도 비탈 머리"""
    n0, c0 = z_face - 0.4, z_face + 0.1 + CP_A + 0.06
    c1 = c0 + (HEAD_R - NECK) * math.tan(CONE * DEG)
    return _cyl(r, z0, n0, n=96) + _cyl(NECK, n0 - 0.01, c0 + 0.01) + _cone(NECK, HEAD_R, c0, c1) + _cyl(HEAD_R, c1 - 0.001, c1 + 0.8)


# ═════════════════ 기구(kit/k205.ts state205) ═════════════════
def pose(psi):
    """피니언이 원본 각 psi(라디안)만큼 돌았을 때: 바퀴는 거꾸로 12분의 1"""
    return dict(psi=psi, pin=psi + ROT, whl=-psi / NT + ROT)


@lru_cache(None)
def cam_plan(gap=GAP_C, step=0.25, turn=CUT_A):
    """앞 캠 윤곽(피니언 좌표): 원판(반지름 CAM_MAX)에서 앞 줄 이가 지나가는 자리를 깎아 낸 나머지. 이 = 축 선분 둘레 반폭 T_HW + gap (설계표의 깎기 식). 바퀴를 앞뒤로 turn 도 더 돌린 이로도 깎아 캠이 이에 닿기까지 노는 각을 어디서나 고르게 함"""
    ps = np.arange(0.0, 360.0, step) * DEG
    co, si, cut = np.cos(ps), np.sin(ps), []
    for j, (o, w) in itertools.product(range(-3, 3), ((0.0, T_HW + gap), (turn, T_HW), (-turn, T_HW))):
        a = -ps / NT + (30.0 * j - 90.0 + o) * DEG
        q = [(r * np.cos(a), r * np.sin(a) + D) for r in (T_IN, T_TIP)]
        ln = np.stack([np.stack([x * co + y * si, -x * si + y * co], 1) for x, y in q], 1)
        cut += list(shapely.buffer(shapely.linestrings(ln), w, quad_segs=24))
    g = circ(CAM_MAX, n=256).difference(shapely.union_all(cut))
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area).simplify(0.004)


def tooth_plan(off=0.0):
    """한 줄 이 열둘(바퀴 좌표). off = 0 앞 줄, 15 뒤 줄"""
    return unary_union([LineString([polar(T_IN, a), polar(T_TIP, a)]).buffer(T_HW, 24).union(affinity.rotate(box(T_IN - T_HW, -T_HW, T_IN + 1, T_HW), a, origin=(0, 0))) for a in (30.0 * j - 90.0 + off for j in range(NT))])


# ═════════════════ 부품(자기 원점, 조립 높이) ═════════════════
def key_spots():
    return [polar(KEY_R, a) for a in (0.0, 90.0, 180.0, 270.0)]


def tooth_solid(off, z_plate, z_end, r_end=T_TIP - 1.5):
    """한 줄 이의 입체: 판 면 z_plate 에서 z_end 까지. 뿌리는 판 쪽 0.6 mm 높이에서 45도로 0.6 mm 굵어짐(캠은 판에서 0.9 떨어져 지나감)"""
    t, sg = tooth_plan(off), 1 if z_end > z_plate else -1
    m = K.prism(t, min(z_plate - sg * 0.4, z_end), max(z_plate - sg * 0.4, z_end))
    for i in range(4):                                 # 이 끝 1.5 mm 안쪽까지만(판 밖으로 뜨지 않게)
        a, b, e = z_plate - sg * (0.02 + 0.01 * i), z_plate + sg * 0.15 * (i + 1), 0.6 - 0.15 * i
        m = m + K.prism(unary_union([LineString([polar(T_IN + 1.0, q), polar(r_end, q)]).buffer(T_HW + e, 6) for q in (30.0 * j - 90.0 + off for j in range(NT))]), min(a, b), max(a, b))
    return m


def lens(row, parts):
    """바퀴 판의 창: 이 줄 row(0 앞, 15 뒤) 사이마다. parts = 이 사이를 나눈 각 구간들"""
    return unary_union([soft(sector(*WIN_R, 30.0 * j - 90.0 + row + a, 30.0 * j - 90.0 + row + b), 1.2) for j in range(NT) for a, b in parts])


@lru_cache(None)
def front_plans():
    """(덮개판, 앞 줄 이, 가운데 통)"""
    t = tooth_plan(0.0)
    st = math.degrees((SLOT_W + SLOT_BAR) / WIN_F[0])
    win = [LineString([polar(WIN_F[0] + SLOT_W / 2, a), polar(WIN_F[1] - SLOT_W / 2, a)]).buffer(SLOT_W / 2, 6) for j in range(NT) for k in range(4) for a in (30.0 * j - 75.0 + st * (k - 1.5),)]
    return circ(R_CV, n=96).union(t.buffer(-0.02)).difference(unary_union(win)), t, circ(HUB_R)


@lru_cache(None)
def front_local():
    """바퀴 앞짝: 덮개판, 앞 줄 이 열둘(가운데 통까지 이어진 살), 가운데 통, 뒤짝에 꽂는 돌기 넷. 원점 = 축"""
    pl, t, hub = front_plans()
    ribs = [LineString([polar(HUB_R - 2.0, a), polar(T_IN + 1.0, a)]).buffer(T_HW - 0.06, cap_style=2) for a in range(0, 360, 30)]
    m = K.prism(pl, CV0, CV1) + K.prism(t, CV0 - 0.01, CV1) + tooth_solid(0.0, CV0, MP1, R_CV - T_HW - 1.5) + K.prism(unary_union([hub.difference(circ(1.0))] + ribs + [circ(KEY_PAD, c) for c in key_spots()]), MP1, CV0 + 0.01)
    for x, y in key_spots():
        m = m + _cyl(KEY_PEG, MP0 + 0.3, MP1 + 0.01, x, y)
    m = m - _cyl(POST_W + CLR, MP0 - 1, CV1 + 1, n=128)
    return m - blind_seat(CP_X, 0.0, CP_W, CV1)


@lru_cache(None)
def back_plans():
    t = tooth_plan(15.0)
    return circ(R_PL, n=96).union(t.buffer(-0.02)).difference(lens(0.0, ((3.6, 11.4), (18.6, 26.4)))), t, circ(HUB_B)


@lru_cache(None)
def back_local():
    """바퀴 뒤짝: 가운데 판, 뒤 줄 이 열둘(반 칸 엇갈림), 가운데 통, 돌기 구멍 넷"""
    pl, t, hub = back_plans()
    m = K.prism(pl, MP0, MP1) + tooth_solid(15.0, MP0, TB0) + K.prism(hub, CB0, MP0 + 0.01)
    for x, y in key_spots():
        m = m - _cyl(KEY_PEG + KEY_CLR, MP0 - 1, MP1 + 1, x, y)
    return m - _cyl(POST_W + CLR, CB0 - 1, MP1 + 1, n=128)


def blind_seat(x, y, z_end, z_open, d=None):
    """꼬치 구멍: 앞에서 넣어 z_end 의 45도 비탈 턱에 앉음(뒤집어 뽑아도 뜬 천장이 없음). d = 비탈 높이(없으면 뾰족하게)"""
    r = K.FIT_D / 2
    d = d or r - 0.01
    return _cyl(r, z_end, z_open + 1, x, y, 32) + _cone(r - d, r, z_end - d, z_end + 0.001, x, y, 32)


def ring_(r0, r1, n=64):
    return circ(r1, n=n).difference(circ(r0, n=n))


def slot_plan(c=0.0):
    """긴 통의 홈(앞 캠의 가장 좁은 쪽인 +y 를 봄, 바깥이 넓은 사다리꼴). c = 옆면을 안으로 들인 양(끼우는 쪽의 틈)"""
    a, b = polar(RB, 90.0 - SL_I), polar(TUBE + KCL, 90.0 - SL_O)
    e = ((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b))
    p, q = (a[0] - 0.5 * e[0], a[1] - 0.5 * e[1]), (b[0] + 3.0 * e[0], b[1] + 3.0 * e[1])
    p, q = [(x[0] - c * e[1], x[1] + c * e[0]) for x in (p, q)]
    return Polygon([p, q, (0.0, 16.0), (-q[0], q[1]), (-p[0], p[1])])


@lru_cache(None)
def tube_plan():
    """긴 통의 바깥 윤곽: 둥근 통에서 앞뒤 줄 이 끝이 지나가는 자리(두 캠의 가장 좁은 쪽)를 캠 윤곽대로 깎음"""
    return circ(TUBE, n=64).intersection(cam_plan()).intersection(affinity.rotate(cam_plan(), 180, origin=(0, 0)))


@lru_cache(None)
def disc_plan():
    """손잡이 원판(가운데 구멍은 메운 채)과 캠을 들여다보는 활 모양의 가는 창 여섯(손가락이 못 들어감)"""
    win = []
    for r0, r1, up, dn, c in DISC_WIN:                 # 손잡이 쪽(+y)은 up 도, 반대쪽은 dn 도까지. 캠이 이를 미는 자리(어느 쪽으로 돌려도)가 창 뒤를 지나감
        w = soft(sector(r0, r1, -dn, up, 64), c)
        win += [w, affinity.scale(w, -1.0, 1.0, origin=(0, 0))]
    return circ(R_DISC, n=96).difference(unary_union(win))


@lru_cache(None)
def rear_local():
    """뒤 캠과 긴 통 한 몸: 통은 기둥을 끝까지 감싸고, 앞 캠 자리부터 앞으로 홈 하나가 터져 있음. 원점 = 축"""
    m = K.prism(affinity.rotate(cam_plan(), 180, origin=(0, 0)), CB0, CB1) + K.prism(tube_plan(), CB1 - 0.01, H1)
    return m - _cyl(RB, CB0 - 1, H1 + 1, n=128) - K.prism(slot_plan(), CF0 - 0.05, H1 + 1)


@lru_cache(None)
def fcam_plans():
    """앞 캠을 뒤에서부터 자른 모양: (캠 판, 홈을 채우는 혀, 원판 통 속의 좁은 혀)"""
    key = slot_plan(KCL)
    ton = tube_plan().difference(circ(RB, n=64)).intersection(key)
    return cam_plan().difference(circ(TUBE + KCL, n=64).difference(key)).difference(circ(RB, n=64)), ton, ton.intersection(box(-TON_W, 0.0, TON_W, 20.0))


@lru_cache(None)
def fcam_local():
    """앞 캠과 혀 한 몸"""
    c, t, u = fcam_plans()
    return K.prism(c, CF0, CF1) + K.prism(t, CF1 - 0.01, FL0 - 0.05) + K.prism(u, FL0 - 0.06, H1 - 0.05)


@lru_cache(None)
def disc_plans():
    """(원판, 원판 앞으로 나온 통): 구멍은 긴 통을 감싸고, 돌기 둘이 홈의 두 옆면을 하나씩 밂(혀와는 0.25 mm 띄움)"""
    lug = ring_(LUG_R, TUBE + 1.0).intersection(slot_plan(KCL)).difference(box(-TON_W - 0.25, 0.0, TON_W + 0.25, 20.0))
    hole = circ(TUBE + KCL, n=64).difference(lug)
    return disc_plan().difference(hole), circ(HUB_P, n=64).difference(hole)


@lru_cache(None)
def disc_local():
    """손잡이 원판: 원판, 가운데 통, 손잡이 한 몸. 손잡이는 +y(HA)"""
    d, h = disc_plans()
    m = K.prism(d, FL0, FL1) + K.prism(h, FL0, H1) + _cyl(HAN_R, FL1 - 0.01, HTOP - 0.8, *polar(CR, HA), 96) + _cone(HAN_R, HAN_R - 0.8, HTOP - 0.81, HTOP, *polar(CR, HA), 96)
    return m - blind_seat(*polar(-CP_X, HA), CP_P, FL1, CP_P - FL0 + 0.01)


PIN3 = (("뒤 캠", rear_local), ("앞 캠", fcam_local), ("손잡이 원판", disc_local))


@lru_cache(None)
def pin_local():
    """피니언 셋을 끼운 모습(무게와 그림에만 씀)"""
    return rear_local() + fcam_local() + disc_local()


def clip_plan(r):
    """빗장(말굽): 원점 = 기둥 가운데, 터진 쪽이 -x, 꼬치 구멍이 +x. r = 홈 반폭"""
    o = unary_union([box(-HEAD_R - 0.5, -9.8, CP_X - 2.0, 9.8), circ(K.FIT_D / 2 + 2.6, (CP_X, 0.0))]).buffer(3.0).buffer(-3.0).buffer(-1.0).buffer(1.0)
    return o, unary_union([circ(r, n=20), box(-20.0, -r, 0.0, r)])


CP_GAP = 0.12                                      # 빗장 홈과 기둥 목 사이


@lru_cache(None)
def clip_local():
    """빗장(뒷면 z = 0): 앞쪽 홈은 기둥 머리의 비탈에 맞춘 비탈"""
    o, s0 = clip_plan(NECK + CP_GAP)
    m = K.prism(o, 0.0, CP_T) - K.prism(s0, -1.0, CP_T + 1)
    n, h = 14, CP_T - CP_A
    for i in range(n):
        m = m - K.prism(clip_plan(NECK + CP_GAP + h * (i + 1) / n / math.tan(CONE * DEG))[1], CP_A + h * i / n, CP_T + 1)
    return m - _cyl(K.FIT_D / 2, -1, CP_T + 1, CP_X, 0.0, 32)


def taper(a, b, wa, wb):
    """a 에서 b 로 가며 폭이 바뀌는 막대"""
    d = math.dist(a, b)
    n = (-(b[1] - a[1]) / d, (b[0] - a[0]) / d)
    return Polygon([(a[0] + n[0] * wa / 2, a[1] + n[1] * wa / 2), (b[0] + n[0] * wb / 2, b[1] + n[1] * wb / 2), (b[0] - n[0] * wb / 2, b[1] - n[1] * wb / 2), (a[0] - n[0] * wa / 2, a[1] - n[1] * wa / 2)])


@lru_cache(None)
def fence_plan():
    """담: 피니언 둘레(손잡이 원판 뒤로 옆에서 손가락이 못 들어가게, 바퀴가 지나는 쪽은 비움)와 바퀴 둘레 한 바퀴"""
    g = circ(FN_R1, P, 64).difference(circ(FN_R0, P, 64)).difference(circ(RG_R0, W, 96))
    g = unary_union([soft(max(getattr(g, "geoms", [g]), key=lambda q: q.area), 0.6), affinity.translate(ring_(RG_R0, RG_R1, 96), *W).difference(circ(FN_R0, P, 64))])
    g = soft(g.buffer(0.8).buffer(-0.8), 0.9).difference(circ(RG_R0, W, 96))
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


@lru_cache(None)
def base_plan():
    h = [K.hole(x) for x in H_ANCH]
    g = [circ(R_DISC + 1.0, P), circ(PAD_W + 1.5, W), taper(W, P, 46.0, 50.0)] + [circ(6.5, q) for q in h]
    g += [K.stadium(q, W, 16.0) for q in h[:3]] + [K.stadium(q, P, 16.0) for q in h[3:]]
    g += [affinity.translate(ring_(RG_R0 - 6.0, RG_R1 + 0.4, 96), *W)] + [K.stadium(polar(RG_R0 - 6.0, a, W), W, 14.0) for a in (90.0, 162.0, 234.0)]
    return unary_union(g).buffer(4.0, 12).buffer(-4.0, 12).simplify(0.005).intersection(box(-114.0, 8.3, 114.0, 172.9))


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판, 두 기둥과 턱, 피니언 둘레의 담"""
    m = K.prism(base_plan(), 0.0, Z_BASE) + K.prism(fence_plan(), Z_BASE - 0.01, FN_Z)
    m = m + _cyl(PAD_P, Z_BASE - 0.01, Z_PAD, *P, 96) + _cyl(PAD_W, Z_BASE - 0.01, Z_PAD, *W, 96)
    m = m + post(POST_P, Z_PAD - 0.01, H1).translate((*P, 0.0)) + post(POST_W, Z_PAD - 0.01, CV1).translate((*W, 0.0))
    for h in H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BASE + 1, *K.hole(h), 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEGS = {h: f"받침판 꼬치 {h}" for h in H_ANCH}
STATIC = ("받침판", "뒤판", "바닥판") + tuple(PEGS.values())


@lru_cache(None)
def statics():
    d = {"받침판": base_asm()}
    for h, n in PEGS.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def movers(t):
    p, w = t["pin"] / DEG, t["whl"] / DEG
    return {"바퀴 뒤짝": _place(back_local(), w, *W), "바퀴 앞짝": _place(front_local(), w, *W), **{k: _place(f(), p, *P) for k, f in PIN3},
            "캠 빗장": _place(up_(clip_local(), H1 + 0.1), p + HA + 180, *P), "캠 빗장 꼬치": _sk(*polar(CP_X, p + HA + 180, P), CP_P, CP_P + SK_CP),
            "바퀴 빗장": _place(up_(clip_local(), CV1 + 0.1), w, *W), "바퀴 빗장 꼬치": _sk(*polar(CP_X, w, W), CP_W, CP_W + SK_CP)}


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


RIGID = {n: g for g, ns in (("w", ("바퀴 뒤짝", "바퀴 앞짝", "바퀴 빗장", "바퀴 빗장 꼬치")), ("p", ("뒤 캠", "앞 캠", "손잡이 원판", "캠 빗장", "캠 빗장 꼬치"))) for n in ns}      # 한 덩어리로 함께 도는 무리


def overlaps(d, rigid=True):
    """모든 쌍의 겹침 최댓값. rigid = False 면 한 무리로 함께 도는 쌍은 건너뜀(자세가 바뀌어도 서로는 그대로라 첫 자세에서 한 번 봄)"""
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"} or (p in STATIC and q in STATIC and p != "받침판"):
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
def nominal_overlaps(j=0, m=1, n=72):
    """캠 손잡이를 열두 바퀴(바퀴 한 바퀴) 돌리는 동안의 자세 n 개(m 토막 가운데 j 번째)"""
    worst, who = 0.0, ""
    for k in range(j, n, m):
        psi = TAU * (k * 5.0 / 360.0 + (5 * k) % NT)
        v, w = overlaps(all_solids(pose(psi)), k == 0)
        if v > worst:
            worst, who = v, f"{w}(캠 손잡이 {psi / DEG:.0f}도)"
    return worst, who, n


# ═════════════════ 맞물림(실제 입체를 이 높이에서 자른 단면으로) ═════════════════
ROWS = (("앞", Z_CF), ("뒤", Z_CB))


@lru_cache(None)
def slices():
    """줄마다 (캠 단면, 이 단면). 이는 피니언 가까이 오는 넷·다섯만(자세 0~360도에서 바퀴는 30도만 돎)"""
    whl = {"앞": front_local(), "뒤": back_local()}
    cam = {"앞": fcam_local(), "뒤": rear_local()}
    d = {k: (K.D.man_slice(cam[k], z), K.D.man_slice(whl[k], z).intersection(sector(T_IN - 2.0, R_TIP + 5.0, -140.0, -10.0)).simplify(0.002)) for k, z in ROWS}
    for q in d.values():
        shapely.prepare(q[1])
    return d


def gaps(psi, dth, sl=None, dp=0.0, dq=0.0):
    """캠 손잡이 각 psi, 바퀴가 제자리에서 dth 만큼 더 돈 자세들(배열): {줄: 캠과 이 사이 거리(겹치면 0)}. dp·dq = 피니언 축이 바퀴에서 더 멀어진 양과 옆(반시계)으로 비켜난 양. 바퀴 좌표로 옮겨 잼"""
    psi, dth = np.broadcast_arrays(np.atleast_1d(np.asarray(psi, float)), np.asarray(dth, float))
    return {k: shapely.distance(_cam_in_wheel(c, psi, dth, dp, dq), g) for k, (c, g) in (sl or slices()).items()}


def _cam_in_wheel(c, psi, dth, dp=0.0, dq=0.0):
    a0 = math.atan2(P[1] - W[1], P[0] - W[0])
    wh = -psi / NT + ROT + dth
    xy, a, b = shapely.get_coordinates(c.exterior), psi + ROT - wh, a0 - wh
    x = np.cos(a)[:, None] * xy[None, :, 0] - np.sin(a)[:, None] * xy[None, :, 1] + ((D + dp) * np.cos(b) - dq * np.sin(b))[:, None]
    y = np.sin(a)[:, None] * xy[None, :, 0] + np.cos(a)[:, None] * xy[None, :, 1] + ((D + dp) * np.sin(b) + dq * np.cos(b))[:, None]
    return shapely.polygons(np.stack([x, y], -1))


N_G = 360


@lru_cache(None)
def contacts(s, n=N_G):
    """n 자세마다 바퀴를 s 쪽(+1 반시계)으로 돌려 캠에 닿을 때: [(돌아간 각, 줄, 닿는 점, 캠이 이를 미는 방향)] (뒤판 좌표)"""
    psi = TAU * np.arange(n) / n
    lo, hi = np.zeros(n), np.full(n, 0.03)
    for _ in range(17):
        m = (lo + hi) / 2
        g = gaps(psi, s * m)
        ok = np.minimum(g["앞"], g["뒤"]) > 0
        lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
    lo = np.maximum(lo - 3e-6, 0.0)
    g, out = gaps(psi, s * lo), []
    sg = {k: shapely.get_coordinates(shapely.shortest_line(_cam_in_wheel(c, psi, s * lo), t)).reshape(n, 2, 2) for k, (c, t) in slices().items()}
    for i in range(n):
        row = "앞" if g["앞"][i] <= g["뒤"][i] else "뒤"
        a = -psi[i] / NT + ROT + s * lo[i]
        R = np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
        q = sg[row][i] @ R + np.array(W)
        u = q[1] - q[0]
        out.append((float(lo[i]), row, tuple(q[0]), tuple(u / np.linalg.norm(u))))
    return out


def _cr(a, b):
    return a[0] * b[1] - a[1] * b[0]


@lru_cache(None)
def geo(n=N_G):
    """자세·옆면마다 (자세, 옆면 s, 줄, 바퀴 쪽 팔, 피니언 쪽 팔, 바퀴 쪽 마찰 팔, 피니언 쪽 마찰 팔): 캠 손잡이가 s 쪽으로 돌며 밀 때. 거꾸로 바퀴가 밀면 마찰 팔의 부호만 바뀜"""
    out = []
    for k in range(n):
        for s in (1, -1):
            _, row, c, u = contacts(s, n)[k]
            rw, rp = (c[0] - W[0], c[1] - W[1]), (c[0] - P[0], c[1] - P[1])
            v = np.array([-rp[1], rp[0]]) * s - np.array([-rw[1], rw[0]]) * (-s / NT)
            v = v - (v @ np.array(u)) * np.array(u)
            v = v / max(np.linalg.norm(v), 1e-12)
            out.append((k, s, row, -s * _cr(rw, u), s * _cr(rp, u), -s * _cr(rw, v), s * _cr(rp, v)))
    return out


@lru_cache(None)
def geo_arr():
    return np.array([[g[3], g[4], g[5], g[6]] for g in geo()]).T


@lru_cache(None)
def mesh_report(n=N_G):
    """(미는 줄이 바뀌는 각들, 바퀴가 노는 각(도): 최소·최대, 바퀴 각이 12분의 1에서 벗어나는 폭(도), 한 이의 최소 떨어짐)"""
    d = {s: np.array([c[0] for c in contacts(s, n)]) / DEG for s in (1, -1)}
    row = [c[1] for c in contacts(1, n)]
    sw = [k * 360 / n for k in range(n) if row[k] != row[k - 1]]
    tot = d[1] + d[-1]
    return sw, float(tot.min()), float(tot.max()), float(max(np.ptp(d[1]), np.ptp(d[-1])))


@lru_cache(None)
def swell(e=0.1):
    """캠과 이 윤곽이 모두 e mm 씩 부풀어 뽑혀도 두 축의 틈 안에서 맞물려 도는가: 자세마다 바퀴를 조금씩 돌리고 축 사이를 틈만큼 벌려 겹치지 않는 자리가 있는지. 못 찾은 자세 수"""
    sl = {k: (c.buffer(e), g.buffer(e)) for k, (c, g) in slices().items()}
    psi = np.arange(0, 360, 5) * DEG
    ok = np.zeros(len(psi), bool)
    for x, d in itertools.product((0.0, CLR, 2 * CLR), sorted(np.linspace(-0.2, 0.2, 21) * DEG, key=abs)):
        j = np.nonzero(~ok)[0]
        if not len(j):
            break
        g = gaps(psi[j], d, sl, x)
        ok[j] = np.minimum(g["앞"], g["뒤"]) > 0
    return int((~ok).sum())


@lru_cache(None)
def tight():
    """캠 손잡이 0.5도마다 두 축이 저마다의 틈을 나쁜 쪽으로 다 쓸 때(여덟 방향과 가운데), 앞 캠은 긴 통과의 틈만큼 바퀴 쪽으로 더 밀려도 바퀴가 놓일 자리가 있는가. (못 찾은 자세 수, 본 자세 수)"""
    psi, bad, sl = np.arange(0, 360, 0.5) * DEG, 0, slices()
    qs = [(0.0, 0.0)] + [polar(2 * CLR, a) for a in range(0, 360, 45)]
    for x, y in qs:
        ok = np.zeros(len(psi), bool)
        for d in sorted(np.linspace(-0.4, 0.4, 33), key=abs):
            i = np.nonzero(~ok)[0]
            if not len(i):
                break
            f = gaps(psi[i], d * DEG + y / T_TIP, {"앞": sl["앞"]}, x - KCL, y)["앞"]
            b = gaps(psi[i], d * DEG + y / T_TIP, {"뒤": sl["뒤"]}, x, y)["뒤"]
            ok[i] = np.minimum(f, b) > 0
        bad += int((~ok).sum())
    return bad, len(qs) * len(psi)


FAT = ((0.3, 0.0), (0.0, -0.3), (0.2, -0.2))        # 출력 오차: (캠과 이의 윤곽이 저마다 한쪽으로 통통해진 양, 두 축 사이가 달라진 양)


@lru_cache(None)
def fat(i):
    """FAT[i] 만큼 잘못 뽑혀도 캠 손잡이 0.5도마다 바퀴가 놓일 자리(겹침 0)가 있는가. 구멍의 틈은 도움으로 치지 않음. (못 찾은 자세 수, 본 자세 수)"""
    e, dp = FAT[i]
    sl = {k: (c.buffer(e), g.buffer(e)) for k, (c, g) in slices().items()}
    psi = np.arange(0, 360, 0.5) * DEG
    ok = np.zeros(len(psi), bool)
    for d in sorted(np.linspace(-0.4, 0.4, 41), key=abs):
        j = np.nonzero(~ok)[0]
        if not len(j):
            break
        g = gaps(psi[j], d * DEG, sl, dp)
        ok[j] = np.minimum(g["앞"], g["뒤"]) > 0
    return int((~ok).sum()), len(psi)


@lru_cache(None)
def grip(e=0.3, dp=0.3 + 2 * CLR, st=2, da=0.25):
    """맞물림이 끊기나: 캠과 이가 저마다 한쪽 e mm 홀쭉하고 축 사이가 dp mm 멀어졌을 때(출력 오차 0.3 + 두 구멍의 틈), 캠 손잡이 각과 바퀴가 처진 각의 평면에서 지금 자리와 이어진 빈자리를 모두 찾음.
    돌려줌 (바퀴가 가장 많이 처지거나 앞선 각(도), 자세마다 노는 각의 최대, 다음 이 자리로 넘어가려면 지나야 하는 막힌 띠의 가장 좁은 폭(도))"""
    sl = {k: (c.buffer(-e).simplify(0.01), g.buffer(-e).simplify(0.01)) for k, (c, g) in slices().items()}
    psi, dth = np.arange(0, 360, st) * DEG, np.arange(-60, 61) * da
    A, B = np.meshgrid(psi, dth * DEG, indexing="ij")
    g = gaps(A.ravel(), B.ravel(), sl, dp)
    free = (np.minimum(g["앞"], g["뒤"]) > 0).reshape(A.shape)
    ok = np.zeros_like(free)
    ok[:, 60] = free[:, 60]
    n = -1
    while ok.sum() != n:                               # 이웃한 자세·각으로 번짐(손잡이 한 바퀴 뒤에는 바퀴가 한 칸 옮겨 가 같은 그림)
        n = ok.sum()
        for ax, k in ((0, 1), (0, -1), (1, 1), (1, -1)):
            q = np.roll(ok, k, ax)
            if ax:
                q[:, 0 if k == 1 else -1] = False
            ok |= q & free
    far = max(abs(float(dth[np.nonzero(r)[0]].min())) if r.any() else 99.0 for r in ok), max(float(dth[np.nonzero(r)[0]].max()) if r.any() else 99.0 for r in ok)
    wide = max(float(np.ptp(dth[np.nonzero(r)[0]])) if r.any() else 99.0 for r in ok)
    band = 99.0
    for r, f in zip(ok, free):                         # 이어진 빈자리의 두 끝에서 바깥으로 막힌 칸이 이어지는 길이
        k = np.nonzero(r)[0]
        for q in (f[k.max() + 1:], f[:k.min()][::-1]) if len(k) else ():
            z = np.nonzero(q)[0]
            band = min(band, (z[0] if len(z) else len(q)) * da)
    return max(far), wide, float(band)


# ═════════════════ 힘(평면 평형, 모든 접촉 같은 마찰, 마찰은 늘 나쁜 쪽으로 더함) ═════════════════
RP, RW = RB, POST_W + CLR
KS = 1.0 / math.cos(SL_I * DEG)                    # 기둥이 긴 통의 홈 두 모서리에 걸쳐 닿으면 누르는 힘의 합이 이만큼 커짐


@lru_cache(None)
def mass():
    """부품마다 (꽉 찬 그램, 무게중심 x, y, 원점 둘레 관성 모멘트 g mm2)"""
    out = {}
    for k, f in (("front", front_local), ("back", back_local), ("pin", pin_local), ("clip", clip_local)):
        q = K.to_mesh(f())
        c = q.center_mass
        out[k] = (q.volume * RHO, c[0], c[1], float(q.moment_inertia[2][2]) * RHO + q.volume * RHO * (c[0] ** 2 + c[1] ** 2))
    return out


def need(mu, q=0.0, rps=0.0):
    """바퀴 끝에 q 뉴턴 짐이 걸릴 때 자세마다 (캠 손잡이를 돌리는 데 드는 돌림힘, 캠이 이를 미는 힘). 막히면 None. 1초 rps 바퀴면 한 줄에서 다른 줄로 넘어갈 때 바퀴를 새로 빠르게 하는 몫을 더함"""
    lw, lp, fw, fp = geo_arr()
    m = mass()
    wg = 9.81e-3 * (m["front"][0] + m["back"][0] + m["clip"][0] + 1.0)
    wp = 9.81e-3 * (m["pin"][0] + m["clip"][0] + 1.0)
    kw = lw + mu * fw - mu * RW
    if kw.min() <= 0:
        return None
    T = q * R_TIP + mu * RW * (wg + q)
    w = TAU * rps
    if rps:                                            # 한 줄이 놓고 다른 줄이 받는 1도 동안 처진 각을 따라잡음
        T += (m["front"][3] + m["back"][3]) * 1e-6 * (mesh_report()[3] * DEG) * w * w / DEG ** 2
    N = T / kw
    e = math.hypot(m["pin"][1], m["pin"][2])
    return N * (lp + mu * fp) + mu * RP * KS * (N + wp + m["pin"][0] * e * 1e-6 * w * w), N


def hand_den(mu, z, deg, axial):
    """손 1 N 이 캠 손잡이를 돌리는 데 남기는 돌림힘(n179·n201 과 같은 셈). 접선에서 deg 만큼 비스듬(axial: 앞뒤로, 아니면 축 쪽으로)"""
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)      # 기둥에 닿는 것은 긴 통(CB0 ~ H1)뿐. 원판과 앞 캠은 통에 끼워 함께 도니 마찰 자리가 아님
    rp = RP * KS
    arm = math.hypot((z - H1) * c, CR * s) + rp * (c + s) if axial else (z - H1) + rp
    edge = 2 * rp * (z - (CB0 + H1) / 2 if not axial else math.hypot((z - (CB0 + H1) / 2) * c, CR * s)) / (H1 - CB0) + (rp * s if axial else 0.0)
    return CR * c - mu * max(arm, edge)


HANDS = [(z, d, ax) for z in (Z_NEAR, Z_HAND) for d, ax in ((0.0, False), (15.0, False), (15.0, True))]


def hand_need(mu, q=0.0, rps=0.0):
    den, g = min(hand_den(mu, *h) for h in HANDS), need(mu, q, rps)
    return None if den <= 0 or g is None else float(g[0].max()) / den


@lru_cache(None)
def lock_mu():
    """잠기기 시작하는 마찰: (전체, 손 여섯 경우, 캠이 이를 미는 곳과 바퀴 기둥)"""
    def bis(f):
        lo, hi = 0.05, 6.0
        while hi - lo > 1e-3:
            m = (lo + hi) / 2
            lo, hi = (m, hi) if f(m) else (lo, m)
        return lo
    return bis(lambda m: hand_need(m, 1.0) is not None), [bis(lambda m, h=h: hand_den(m, *h) > 0) for h in HANDS], bis(lambda m: need(m, 1.0) is not None)


MUS = (0.0, 0.2, 0.3, 0.5)


@lru_cache(None)
def hold_cases():
    """[(경우, 마찰, 캠이 이를 미는 힘, 손잡이 쪽 손 힘)]: (1) 바퀴 끝을 HOLD 까지 붙잡고 손잡이를 10 N 으로 돌림, (2) 손잡이를 붙잡고(미끄러지지 않을 만큼, HOLD 까지) 바퀴 끝을 10 N 으로 돌림,
    (3) 바퀴 끝을 HOLD 로 억지로 돌리고 손잡이는 10 N 까지만 버팀. 1도마다, 두 옆면"""
    lw, lp, fw, fp = geo_arr()
    out = []
    for mu in MUS:
        n1 = np.minimum(HAND * CR / (lp + mu * fp + mu * RP), HOLD * R_TIP / np.maximum(lw + mu * fw - mu * RW, 1.0))
        out.append(("바퀴를 붙잡고 손잡이를 10 뉴턴으로", mu, n1, np.full_like(n1, HAND)))
        for nm, push, cap in (("손잡이를 붙잡고 바퀴 끝을 10 뉴턴으로", HAND, HOLD), (f"바퀴 끝을 {HOLD:g} 뉴턴으로, 손잡이는 10 뉴턴으로 버팀", HOLD, HAND)):
            nn = push * R_TIP / (lw - mu * fw + mu * RW)            # 거꾸로 밀리면 마찰 팔의 부호가 바뀜
            k = np.maximum(lp - mu * fp - mu * RP, 0.0) / CR        # 손잡이가 버텨야 하는 힘(1 N 마다)
            nn = np.where(k * nn > cap, cap / np.maximum(k, 1e-9), nn)
            out.append((nm, mu, nn, k * nn))
    return out


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def modulus(g):
    """윤곽 g(구멍 없음)의 위아래 굽힘 단면 계수"""
    c = np.asarray(orient(g).exterior.coords)
    x, y, xn, yn = c[:-1, 0], c[:-1, 1], c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    ar = cr.sum() / 2
    cy = ((y + yn) * cr).sum() / 6 / ar
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12 - ar * cy * cy
    return ixx / max(cy - c[:, 1].min(), c[:, 1].max() - cy)


@lru_cache(None)
def lash():
    """캠 손잡이를 붙박이로 둘 때 바퀴가 노는 각(도): (맞물림 틈만, 두 기둥의 틈까지 나쁜 쪽으로 다 쓸 때 가장 큰 값). 실제 단면을 돌려 봄. 뒤 줄은 두 짝을 묶는 돌기의 틈이 더 들어감"""
    psi, tot = np.arange(0, 360, 5) * DEG, 0.0
    for s in (1, -1):
        lo, hi = np.zeros(len(psi)), np.full(len(psi), 0.05)
        for _ in range(14):
            m = (lo + hi) / 2
            g = gaps(psi, s * m, None, 0.0, s * 2 * CLR)
            ok = np.minimum(g["앞"], g["뒤"]) > 0
            lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
        tot = tot + lo
    return mesh_report()[2], float(tot.max()) / DEG + 2 * KEY_CLR / KEY_R / DEG


@lru_cache(None)
def pull_forces():
    """기둥 머리와 빗장이 앞으로 받는 힘(N): (캠 손잡이, 바퀴). 손잡이 끝이나 바퀴 끝을 10 N 으로 가장 나쁘게 당기거나 젖힐 때, 뒤쪽 가장자리를 딛고 기우는 짝힘 + 곧게 당기는 몫"""
    return HAND * math.hypot(Z_HAND - FL1, CR) / (TUBE + RP) + HAND, HAND * math.hypot(R_TIP, CV1 - MP0) / (HUB_B + RW) + HAND


@lru_cache(None)
def stress_rows():
    w_p, w_w, fp_ = _w(2 * POST_P), _w(2 * POST_W), pull_forces()
    big = lambda f: max(float(np.max(f(nn, ff))) for _, _, nn, ff in hold_cases())   # noqa: E731
    rows = [g[2] for g in geo()]
    zc = np.array([Z_CF if q == "앞" else Z_CB for q in rows])
    zf = lambda nn, ff: (nn * (zc - Z_BASE) + ff * (Z_HAND - Z_BASE)) / w_p   # noqa: E731
    rr = np.array([math.dist(contacts(s, N_G)[k][2], W) for k in range(N_G) for s in (1, -1)])
    lev = np.array([(CV0 - 0.6 - CF0) * 2 / 3 if q == "앞" else (MP0 - 0.6 - TB0) * 2 / 3 for q in rows])      # 닿는 줄의 힘이 이 끝 쪽으로 세모꼴로 쏠릴 때
    ln = lev + np.clip(R_TIP - rr, 0.0, lev) + 2 * T_HW                                                       # 버티는 뿌리 길이(45도로 퍼짐 + 이 폭)
    nmax = big(lambda nn, ff: nn)
    neck = lambda q: q / (math.pi * NECK ** 2) + q * (NECK + HEAD_R) / 2 / _w(2 * NECK)   # noqa: E731
    fc = max(fp_)
    leg = 9.8 - (NECK + CP_GAP + (CP_T - CP_A) / math.tan(CONE * DEG) / 2)
    t_ = CV1 - CV0
    sec = unary_union([box(-HUB_R, 0.0, HUB_R, t_)] + [box(x - T_HW, 0.01, x + T_HW, CV1 - MP1) for x in (-HUB_R / 2 - 0.0, 0.0, HUB_R / 2)])
    spoke = lambda r, up: HAND * math.hypot(Z_HAND - (FL0 + FL1) / 2, CR - r) / (2 * r * math.sin((90.0 - up) * DEG) * (FL1 - FL0) ** 2 / 6)   # noqa: E731  손잡이 쪽 살: 창마다 안쪽 끝이 가장 좁음
    cut = tube_plan().difference(circ(RB, n=64)).difference(slot_plan())                                # 긴 통의 홈이 있는 곳: 한쪽이 터진 고리
    w_c = min(modulus(affinity.rotate(cut, a, origin=(0, 0))) for a in range(0, 360, 10))
    t_c = tube_plan().exterior.distance(Point(0, 0)) - RB      # 가장 얇은 살
    tq = HAND * CR                                                               # 손 10 N 의 돌림힘을 통 혼자(혀의 도움 없이) 다 받음
    tau = 3 * tq / (cut.area / t_c * t_c ** 2)
    m_t = HAND * (Z_HAND - H1) * (FL0 - CB0) / (H1 - CB0)                         # 손이 옆으로 밀 때 뒤 끝이 버티는 힘이 원판 자리에서 만드는 굽힘
    kf = tq / ((RB + TUBE) / 2)
    lug = min(disc_plans()[0].intersection(circ(r, n=64)).intersection(box(0.0, 0.0, 9.0, 9.0)).area - disc_plans()[0].intersection(circ(r - 0.1, n=64)).intersection(box(0.0, 0.0, 9.0, 9.0)).area for r in (TUBE - 0.1, TUBE)) / 0.1
    span = min(LineString([(P[0] + 60 * math.cos(a), P[1] + 60 * math.sin(a)), (P[0] - 60 * math.cos(a), P[1] - 60 * math.sin(a))]).intersection(base_plan()).length for a in np.arange(0, math.pi, 0.1))
    kp = HOLD * R_TIP / KEY_R
    return [
        ("캠 기둥 뿌리", big(zf), LIM_X),
        ("바퀴 기둥 뿌리", (nmax + HOLD) * (Z_CF - Z_BASE) / w_w, LIM_X),
        ("캠 기둥 목", neck(fp_[0]), LIM_X), ("바퀴 기둥 목", neck(fp_[1]), LIM_X),
        ("빗장 다리(비탈이 벌림)", fc * math.tan(CONE * DEG) / 2 * (NECK + 2.0) / (CP_T * leg ** 2 / 6), LIM_P),
        ("빗장 다리(앞으로 휨)", fc / 2 * (RW + 1.3 - NECK) / ((9.8 + NECK) * CP_T ** 2 / 6), LIM_P),
        ("바퀴 이 뿌리", big(lambda nn, ff: nn * lev / (ln * (2 * T_HW) ** 2 / 6)), LIM_X),
        ("캠(축을 지나는 단면)", max(float(np.max(nn * (geo_arr()[1] + mu * geo_arr()[3]))) for _, mu, nn, _ in hold_cases()) / ((CF1 - CF0) * (33.0 ** 3 - (2 * TUBE + 2 * KCL) ** 3) / (6 * 33.0)), LIM_P),
        ("두 캠을 잇는 통", (HAND * (Z_HAND - CB1) + nmax * (CF1 - CB1) / 2) / _w(2 * TUBE, 2 * RP), LIM_X),
        ("긴 통의 홈 자리(비틀림 곱하기 3의 제곱근과 굽힘을 합침)", math.sqrt(3 * tau ** 2 + (m_t / w_c) ** 2), LIM_X),
        ("앞 캠이 긴 통의 홈을 미는 옆면", kf / ((TUBE - RB) * 0.9 * (CF1 - CF0)), LIM_X),
        ("원판 돌기 뿌리(하나가 다 받음)", math.sqrt(3) * kf / (lug * (H1 - FL0)), LIM_X),
        ("원판 가운데(긴 통을 감싼 자리)", HAND * math.hypot(Z_HAND - (FL0 + FL1) / 2, CR) / (2 * math.sqrt(DISC_WIN[0][0] ** 2 - (TUBE + KCL) ** 2) * (FL1 - FL0) ** 2 / 6), LIM_P),
        ("손잡이 원판(창 사이)", max(spoke(q[0], q[2]) for q in DISC_WIN), LIM_P),
        ("손잡이 뿌리", HAND * (Z_HAND - FL1) / _w(2 * HAN_R), LIM_X),
        ("바퀴 끝을 앞으로 당길 때(가운데 통 둘레)", HAND * (R_TIP - HUB_R) / modulus(sec), LIM_P),
        ("바퀴 두 짝을 묶는 돌기(하나가 다 받을 때)", kp / (math.pi * KEY_PEG ** 2) + kp * (MP1 - MP0) / 2 / _w(2 * KEY_PEG), LIM_X),
        ("받침판 판(캠 기둥 둘레)", big(zf) * w_p / ((span - 2 * POST_P) * Z_BASE ** 2 / 6), LIM_P),
        ("바퀴 둘레 담", HAND * (FN_Z - Z_BASE) / (20.0 * (RG_R1 - RG_R0) ** 2 / 6), LIM_X),
        ("피니언 둘레 담", HAND * (FN_Z - Z_BASE) / (20.0 * (FN_R1 - FN_R0) ** 2 / 6), LIM_X),
    ]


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
    plan = base_plan().simplify(0.3)
    pegs = [K.hole(h) for h in H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이": 0.0, "바퀴 끝": 0.0, "바퀴를 붙잡고 손잡이": 0.0}
    put = lambda k, ld: out.__setitem__(k, max(out[k], peg_pull_multi(plan, pegs, ld)))   # noqa: E731
    rim = [(polar(R_TIP, a, W), (-math.sin(a * DEG), math.cos(a * DEG))) for a in range(0, 360, 30)]
    for a in range(0, 360, 30):
        h = (*polar(CR, a, P), Z_HAND)
        for dv in dirs:
            f = (h, tuple(HAND * x for x in dv))
            put("손잡이", [f])
            put("바퀴 끝", [((*rim[a // 30][0], CV1), f[1])])
            for (p, tn), s in itertools.product(rim, (1, -1)):
                put("바퀴를 붙잡고 손잡이", [f, ((*p, (MP0 + CV1) / 2), (s * HOLD * tn[0], s * HOLD * tn[1], 0.0))])
    return out


# ═════════════════ 안 빠짐과 놀음 ═════════════════
def _crop(m, o, g=6.0):
    """m 에서 o 의 둘레 상자(g 만큼 넓힘) 안만 남김: 겹침은 그대로이고 셈만 빨라짐"""
    b = o.bounding_box()
    return m ^ mf.Manifold.cube(tuple(b[i + 3] - b[i] + 2 * g for i in range(3))).translate(tuple(b[i] - g for i in range(3)))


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
    """[(무엇이 무엇에, 처음 닿는 거리의 최댓값, 더 갔을 때 막는 것과 겹치는 부피의 최솟값)]"""
    st, out = statics(), []
    base, ds = st["받침판"], [movers(pose(a * DEG)) for a in range(0, 360, 120)]
    z = (0.0, 0.0, 1.0)

    def add(nm, prs, v=z, more=(0.3, 0.8, 1.5)):
        prs = [(_crop(a, b), _crop(b, a)) for a, b in prs]
        t = [first_touch(a, b, v) for a, b in prs]
        out.append((nm, max(t), min(hit(a.translate(tuple((x + e) * c for c in v)), b) for (a, b), x in zip(prs, t) for e in more)))
    for nm, a in (("손잡이 원판", "캠 빗장"), ("바퀴 앞짝", "바퀴 빗장")):
        add(f"{a}은 기둥 머리에", [(d[a], base) for d in ds])
        add(f"{nm}은 빗장에", [(d[nm], d[a]) for d in ds])
        for s in (1, -1):
            g = pose(0.0)["pin"] + (HA + 180) * DEG if a[0] == "캠" else pose(0.0)["whl"]
            add(f"{a}은 옆으로 꼬치에" + ("" if s > 0 else "(반대쪽)"), [(ds[0][a], ds[0][a + " 꼬치"])], (s * math.cos(g), s * math.sin(g), 0.0), (0.4, 1.0, 1.5))
            add(f"{a} 꼬치는 옆으로 {nm} 구멍에" + ("" if s > 0 else "(반대쪽)"), [(ds[0][a + " 꼬치"], ds[0][nm])], (s * math.cos(g), s * math.sin(g), 0.0), (0.4, 1.0, 1.5))
    add("뒤 캠은 빗장에", [(d["뒤 캠"], d["캠 빗장"]) for d in ds])
    add("앞 캠은 손잡이 원판에", [(d["앞 캠"], d["손잡이 원판"]) for d in ds])
    add("앞 캠은 뒤로 긴 통의 홈 끝에", [(d["앞 캠"], d["뒤 캠"]) for d in ds], (0.0, 0.0, -1.0))
    add("손잡이 원판은 뒤로 앞 캠의 혀에", [(d["손잡이 원판"], d["앞 캠"]) for d in ds], (0.0, 0.0, -1.0))
    add("바퀴 뒤짝은 앞짝에", [(d["바퀴 뒤짝"], d["바퀴 앞짝"]) for d in ds])
    return out


@lru_cache(None)
def slack():
    """(캠 손잡이가 앞뒤로 노는 양, 바퀴가 앞뒤로 노는 양): 빗장이 머리에 닿을 때까지 + 빗장과 부품 사이 + 받침판 턱까지"""
    k = {n: f for n, f, _ in keep_report()}
    a = CB0 - Z_PAD
    return k["캠 빗장은 기둥 머리에"] + max(k["뒤 캠은 빗장에"], k["손잡이 원판은 빗장에"] + k["앞 캠은 손잡이 원판에"]) + a, k["바퀴 빗장은 기둥 머리에"] + k["바퀴 앞짝은 빗장에"] + a


def tilt_solid(m, th, az, c):
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th / DEG, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


@lru_cache(None)
def tilts():
    """(캠 손잡이, 바퀴)가 기우는 가장 큰 각(라디안): 구멍 틈 나누기 받침 길이와, 앞뒤로 노는 양 나누기 (뒤 턱 + 빗장이 닿는 반지름) 가운데 작은 것"""
    a, b = slack()
    return min(2 * CLR / (H1 - CB0), a / (TUBE + RP)), min(2 * CLR / (CV1 - CB0), b / (HUB_B + RW))


@lru_cache(None)
def play_hits():
    """놀음: 캠 손잡이 무리와 바퀴 무리가 저마다 옆으로 구멍 틈만큼 비키고(여덟 방향), 앞뒤로 노는 만큼 기울고(여덟 방향), 앞뒤 끝까지 밀린 실제 입체가 상대 무리의 판, 받침판의 판과 담, 꼬치, 바닥판에 닿나.
    캠과 이가 맞닿는 짝은 바퀴가 따라 도는 만큼 비켜서므로, 각도를 맞춰 틈이 남는지는 lash 와 swell 이 봄. 여기서는 피니언 셋(앞 캠과 원판은 긴 통과의 틈만큼 더 기욺)과, 바퀴를 이가 아닌 몸(판, 통)으로 나눠 판끼리 봄"""
    th_p, th_w = tilts()
    sl_p, sl_w = slack()
    st = statics()
    fix = [st["받침판"] - _cyl(PAD_P + 1.0, Z_BASE - 0.001, 40.0, *P) - _cyl(PAD_W + 1.0, Z_BASE - 0.001, 40.0, *W), st["뒤판"], st["바닥판"]] + [st[n] for n in PEGS.values()]
    worst, who, near = 0.0, "", 9.0
    own = {"뒤 캠": 0.0, "앞 캠": 2 * KCL / (H1 - CF0), "손잡이 원판": 2 * KCL / (H1 - FL0)}      # 긴 통 위에서 저마다 더 기우는 각
    pins = {n: f() for n, f in PIN3}
    plates = K.prism(circ(R_CV, n=96), CV0, CV1) + K.prism(circ(R_PL, n=96), MP0, MP1)          # 이 끝은 판보다 0.85 더 나와 통에 닿을 수 있음: 캠과 이처럼 맞닿는 짝
    for k in (0, 90, 180, 270):
        t = pose(k * DEG)
        for az in range(0, 360, 45):
            e = (CLR * math.cos((az + 90) * DEG), CLR * math.sin((az + 90) * DEG))
            p = {n: tilt_solid(_place(m, t["pin"] / DEG, *P), th_p + own[n], az, (*P, (CB0 + H1) / 2)).translate((*e, 0.0)) for n, m in pins.items()}
            p0 = {n: _place(m, t["pin"] / DEG, *P) for n, m in pins.items()}
            for full_w, sgn in ((plates, 1), (front_local() + back_local(), 0)):
                w = tilt_solid(_place(full_w, t["whl"] / DEG, *W), th_w, az, (*W, (CB0 + CV1) / 2)).translate((*e, 0.0))
                if sgn:                                # 판끼리: 하나씩 기울고, 앞뒤로 가장 가까워지게 밀림
                    w0 = _place(full_w, t["whl"] / DEG, *W)
                    prs = [(p[n], w0, f"{n}(기욺)~바퀴 판") for n in p] + [(p0[n], w, f"{n}~바퀴 판(기욺)") for n in p] + [(p0[n].translate((2 * e[0], 2 * e[1], z)), w0, f"{n}~바퀴 판(밀림)") for n in p for z in (sl_p, -sl_w)]
                else:
                    prs = [(m, o, f"{n}~받침판·꼬치·바닥판") for n, m in [*p.items(), ("바퀴", w)] for o in fix]
                for a, b, n in prs:
                    v = hit(a, b)
                    if v > worst:
                        worst, who = v, f"{n}({k}도)"
    return worst, who


# ═════════════════ 손가락 자리와 끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이를 쥔 손가락(지름 16, 끝 15 mm)과 다른 것 사이의 가장 가까운 거리(손잡이가 달린 원판의 앞면까지)"""
    best, who = 40.0, ""
    for a in range(0, 360, 30):
        t = pose(a * DEG)
        d = all_solids(t)
        x, y = polar(CR, t["pin"] / DEG + HA, P)
        fz = _cyl(FING_D / 2, HTOP - FING_L, HTOP, x, y, 48)
        d["손잡이 원판"] = d["손잡이 원판"] - _cyl(HAN_R + 0.05, FL1 + 0.001, HTOP + 1, x, y, 96)
        for k, m in d.items():
            if not _bb_hit(fz, m, best):
                continue
            g = float(fz.min_gap(m, 40.0))
            if g < best:
                best, who = g, k
    return best, who


def window_max():
    """앞에서 보이는 창(덮개판, 원판. 바퀴 가운데 판의 창은 덮개판 뒤에 숨음)에 들어가는 가장 큰 원의 지름(mm)"""
    out = []
    for g in (front_plans()[0], disc_plan()):
        for r in g.interiors:
            q, lo, hi = Polygon(r), 0.0, 30.0
            for _ in range(14):
                m = (lo + hi) / 2
                lo, hi = (lo, m) if q.buffer(-m).is_empty else (m, hi)
            out.append(2 * lo)
    return max(out)


def nip_bodies(grow=0.0):
    """이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이). 창은 손가락이 못 들어가므로 메움(window_max). 윤곽은 다듬지 않음. 원판·덮개판 뒤의 캠과 이까지 모두 넣음"""
    skr, c = K.SKEWER_D / 2, cam_plan()
    fill = lambda g: Polygon(g.exterior)   # noqa: E731
    d = {"손잡이 원판": ("p", fill(disc_plan()), FL1), "손잡이": ("p", circ(HAN_R, polar(CR, HA)), HTOP),
         "캠 빗장": ("p", affinity.rotate(clip_plan(1.0)[0], HA + 180, origin=(0, 0)), H1 + 0.1 + CP_T), "원판의 통": ("p", circ(HUB_P), H1), "캠 빗장 꼬치": ("p", circ(skr, polar(-CP_X, HA)), CP_P + SK_CP),
         "덮개판": ("w", fill(front_plans()[0]), CV1), "바퀴 빗장": ("w", clip_plan(1.0)[0], CV1 + 0.1 + CP_T), "바퀴 빗장 꼬치": ("w", circ(skr, (CP_X, 0.0)), CP_W + SK_CP),
         "받침판": ("fix", fill(base_plan()), Z_BASE), "담": ("fix", fence_plan(), FN_Z), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 54.0)}
    d.update({"앞 캠": ("p", c, CF1), "뒤 캠": ("p", affinity.rotate(c, 180, origin=(0, 0)), CB1), "앞 줄 이": ("w", tooth_plan(0.0), CV1), "뒤 줄 이": ("w", tooth_plan(15.0), MP0), "바퀴 가운데 판": ("w", fill(back_plans()[0]), MP1)})
    for h, nm in PEGS.items():
        d[nm] = ("fix", circ(skr, K.hole(h)), SK_BACK + SK_AN)
    return {k: (g, q.buffer(grow) if grow else q, z) for k, (g, q, z) in d.items()}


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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D, only=None):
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
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or (only and not only(bodies[a][0], bodies[b][0])) or not (mv[a].any() or mv[b].any()):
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


PIN_N, PIN_SEG, PIN_LEN = 720, 4, 300               # 끼임 셈: 캠 손잡이 한 바퀴의 자세 수, 나누는 토막 수, 토막 하나의 자세 수. 90도마다 시작, 토막 하나는 0.5도 곱하기 300 = 150도(60도씩 겹쳐 걸친 끼임도 어느 한 토막에 통째로 들어감)


def pin_n(j, thin=False):
    """j 번째 토막에서 캠 손잡이 한 바퀴를 나눈 자세 수(가는 손가락 참고 값은 반)"""
    return 180 if j == PIN_SEG else PIN_N // 2 if thin else PIN_N


def pinch_part(j, grow=0.0, thin=False, audit=None):
    """공통 셈법(정역학, 지름 16 에서 12 까지 눌러 넣는 동안)으로 잰 손가락 끼임, j 번째 토막: {(가, 나): dict}. 캠 손잡이 0.5도마다(PINCH-METHOD: 한 바퀴 720자세면 넉넉), 윤곽 0.5 mm 마다. 바퀴는 캠 손잡이 한 바퀴에 한 칸이라 한 바퀴로 다 봄"""
    slow = j == PIN_SEG                                # 마지막 토막: 바퀴와 붙박이의 쌍. 바퀴는 12분의 1로 느려 캠 손잡이 2도마다(이 끝이 0.23 mm 씩 감), 한 바퀴 하고 90도 더
    N = pin_n(j, thin)
    n, k0 = (N * 5 // 4, 0) if slow else (PIN_LEN * N // PIN_N, j * N // PIN_SEG)
    ang = lambda k: TAU * (k + k0) / N   # noqa: E731
    where = lambda kd, k: {"p": (ang(k) + ROT, P), "w": (-ang(k) / NT + ROT, W), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
    return pinch_ref(nip_bodies(grow), where, n, lambda a, b: np.full(n, CR * TAU / N), step=0.5, cyclic=False, audit=audit, only=lambda a, b: ("p" not in (a, b)) == slow, **(dict(fing=10.0, squeeze=7.5) if thin else {}))


def pinch_json(j, thin=False):
    """[토막의 닫히는 쌍들, 다른 몸이 먼저 눌러 그 짝에서만 센 자리의 수, 그 가운데 가장 큰 값]. thin = 가는 손가락(지름 10 이 들어가 7.5 까지 눌림, 참고)"""
    au = []
    q = pinch_part(j, 0.0, thin, au)
    return [[[a, b, v["F"], v["at"][0], v["ang"]] for (a, b), v in q.items()], len(au), max([v[6] for v in au] or [0.0])]


FAR = [f"pinch_json({j})" for j in range(PIN_SEG + 1)] + [f"pinch_json({j},1)" for j in range(PIN_SEG + 1)] + ["nominal_overlaps(0,3)", "nominal_overlaps(1,3)", "nominal_overlaps(2,3)", "keep_report() slack() tilts() play_hits()", "finger_scan() side_reach() assembly_path()", "tight()", "fat(0) fat(1) fat(2) grip()", "lash() swell() window_max() cam_match() _walls() seen()"]


def far_start():
    """무거운 셈을 다른 파이썬에서 나란히 함(build 가 3분을 넘지 않게). 셈은 이 파일의 함수 그대로. 꼬치 지름은 환경 변수로 이어짐"""
    here = os.path.dirname(os.path.abspath(__file__))
    code = "import sys, json; sys.path[:0] = [{!r}, {!r}]; import n205 as n; print('@@' + json.dumps({{q: eval('n.' + q) for q in sys.argv[1:]}}, default=float))".format(os.path.dirname(here), here)
    env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONDONTWRITEBYTECODE="1", MM507_SKEWER=str(K.SKEWER_D))
    pool = ThreadPoolExecutor(8)                       # 한꺼번에 여덟까지만(기억 자리가 모자라 죽지 않게)
    return [pool.submit(subprocess.run, [sys.executable, "-c", code, *q.split()], stdout=subprocess.PIPE, env=env) for q in FAR]


def far_join(ps):
    out = {}
    for q, f in zip(FAR, ps):
        p = f.result()
        tx = p.stdout.decode("utf-8")
        if p.returncode or "@@" not in tx:
            raise RuntimeError(f"나눠 한 셈이 끝나지 않음: {q} ({p.returncode})")
        out.update(json.loads(tx.split("@@")[1]))
    return out


def pinch_join(res, key="pinch_json({})", thin=False):
    """{(가, 나): (힘, 손잡이 각, 벌어진 각)}"""
    out = {}
    for j in range(PIN_SEG + 1):
        for a, b, v, k, an in res[key.format(j)][0]:
            q = tuple(sorted((a, b)))
            if v > out.get(q, (0.0, 0, 0))[0]:
                out[q] = (v, (k * 360 / pin_n(j, thin) + (j % PIN_SEG) * 360 / PIN_SEG) % 360, an)
    return out


def _flood(free):
    """앞쪽 끝 층에서 이어서 갈 수 있는 빈칸(n201 과 같음)"""
    ok = np.zeros_like(free)
    ok[:, :, -1] = free[:, :, -1]
    n = -1
    while ok.sum() != n:
        n = ok.sum()
        for ax in (2, 0, 1):
            for sl in (slice(None), slice(None, None, -1)):
                o, f = np.moveaxis(ok, ax, 0)[sl], np.moveaxis(free, ax, 0)[sl]
                for i in range(1, len(o)):
                    o[i] |= o[i - 1] & f[i]
    return ok


@lru_cache(None)
def side_reach(h=1.0, n=2):
    """옆에서 손가락 끝(지름 15 공)이 이어서 들어갈 수 있는 자리를 1 mm 격자 입체에서 모두 찾음: 덮개판·원판 앞면보다 뒤에서 공 가운데가 (바퀴 축, 캠 축)에 가장 가까이 간 거리.
    바퀴 끝 반지름과 원판 반지름보다 크면 이·캠이 있는 틈으로는 못 들어감"""
    x0, x1, y0, y1, z1 = W[0] - 96.0, P[0] + 50.0, 8.0, 192.0, 46.0
    xs, ys, zs = np.arange(x0, x1, h) + h / 2, np.arange(y0, y1, h) + h / 2, np.arange(0.0, z1, h) + h / 2
    X, Y = np.meshgrid(xs, ys, indexing="ij")
    best = (99.0, 99.0)

    def fill(ms):
        s = np.zeros((len(xs), len(ys), len(zs)), bool)
        for m in ms:
            b = m.bounding_box()
            for i, z in enumerate(zs):
                if b[2] < z < b[5]:
                    g = K.D.man_slice(m, float(z))
                    if not g.is_empty:
                        s[:, :, i] |= shapely.contains_xy(g, X, Y)
        return s
    sf = fill([m for k, m in statics().items() if k not in ("뒤판", "바닥판")])
    ax = [np.minimum(np.arange(m), m - np.arange(m)) * h for m in (len(xs), len(ys), len(zs) + 1)]      # 고리처럼 이어진 격자의 공
    ball = np.fft.rfftn((ax[0][:, None, None] ** 2 + ax[1][None, :, None] ** 2 + ax[2][None, None] ** 2 < 7.5 ** 2).astype(float))
    for k in range(n):
        s = sf | fill(movers(pose(TAU * (k + 0.5) / n)).values())
        s = np.concatenate([(Y[:, :, None] < K.BOARD_Y[1]) & np.ones((1, 1, 1), bool), s], 2)      # 뒤판
        s[:, 0] = True                                 # 바닥판
        free = np.fft.irfftn(np.fft.rfftn(s) * ball, s.shape) < 0.5
        ok = _flood(free)
        zz = np.concatenate([[-h / 2], zs])
        a = np.where(ok & (zz < CV1), np.hypot(X - W[0], Y - W[1])[:, :, None], 99.0).min()
        b = np.where(ok & (zz < FL1), np.hypot(X - P[0], Y - P[1])[:, :, None], 99.0).min()
        best = (min(best[0], float(a)), min(best[1], float(b)))
    return best


# ═════════════════ 조립 길 ═════════════════
PARK = math.pi                                     # 조립할 때: 앞 캠의 넓은 끝이 바퀴 가운데를 봄


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, t, out = statics(), pose(PARK), []
    mv = movers(t)
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step: max(hits(up_(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침판을 뒤판에", down(st["받침판"], cur, 12.0, 3.0)))
    cur.append(st["받침판"])
    for n in PEGS.values():
        out.append((n, down(st[n], cur, 24.0, 4.0)))
        cur.append(st[n])
    for n in ("뒤 캠", "바퀴 뒤짝", "앞 캠", "바퀴 앞짝", "손잡이 원판"):
        out.append((n, down(mv[n], cur, 40.0, 0.5)))
        cur.append(mv[n])
    side = lambda m, a, oth: max(hits(m.translate((x * math.cos(a), x * math.sin(a), 0.0)), oth) for x in np.arange(0.0, 30.1, 0.5))   # noqa: E731
    for nm, a in (("바퀴 빗장", t["whl"]), ("캠 빗장", t["pin"] + (HA + 180) * DEG)):
        out.append((nm + "을 옆으로", side(mv[nm], a, cur)))
        cur.append(mv[nm])
        out.append((nm + " 꼬치", down(mv[nm + " 꼬치"], cur, 24.0, 1.0)))
        cur.append(mv[nm + " 꼬치"])
    return out


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
front_make = lru_cache(None)(lambda: _flat(front_local().rotate((180.0, 0.0, 0.0))))
back_make = lru_cache(None)(lambda: _flat(back_local().rotate((180.0, 0.0, 0.0))))
rear_make = lru_cache(None)(lambda: _flat(rear_local()))
fcam_make = lru_cache(None)(lambda: _flat(fcam_local()))
disc_make = lru_cache(None)(lambda: _flat(disc_local()))
clip_make = lru_cache(None)(lambda: _flat(clip_local()))

PARTS = [
    dict(file="205-base.stl", label="받침판(두 기둥과 둥근 담 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 넓은 면을 바닥에 놓고 기둥이 위로 서게 뽑아요. 기둥 머리 밑이 비탈이라 서포트가 필요 없어요"),
    dict(file="205-wheel-front.stl", label="바퀴 앞짝(덮개판과 앞 줄 이 12개)", count=1, make=front_make, pose="덮개판의 평평한 앞면을 바닥에 놓고 이가 위를 보게 뽑아요"),
    dict(file="205-wheel-back.stl", label="바퀴 뒤짝(가운데 판과 뒤 줄 이 12개)", count=1, make=back_make, pose="평평한 면을 바닥에 놓고 이가 위를 보게 뽑아요"),
    dict(file="205-cam-back.stl", label="뒤 캠(긴 통 한 몸)", count=1, make=rear_make, pose="캠의 평평한 뒷면을 바닥에 놓고 긴 통이 위로 서게 뽑아요"),
    dict(file="205-cam-front.stl", label="앞 캠(홈에 끼우는 혀 한 몸)", count=1, make=fcam_make, pose="캠의 평평한 뒷면을 바닥에 놓고 가는 혀가 위로 서게 뽑아요"),
    dict(file="205-disc.stl", label="손잡이 원판", count=1, make=disc_make, pose="원판의 평평한 뒷면을 바닥에 놓고 손잡이가 위로 서게 뽑아요"),
    dict(file="205-clip.stl", label="빗장(말굽 모양의 작은 판)", count=2, make=clip_make, pose="납작하게 놓고 뽑아요. 비탈진 홈이 위를 보게 해요"),
]
SKEWERS = [
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
    dict(len=SK_CP, count=2, use="빗장 꼬치(빗장을 지나 바퀴와 손잡이 원판 구멍 끝까지)", at=[]),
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
SEEN = 35                                          # 앞 캠이 이를 미는 자리가 앞에서 보이는 몫(백에 몇): seen 으로 재어 검사가 맞춰 봄
LASH = 2.3                                         # 손잡이를 붙잡아도 바퀴 끝이 노는 양(mm): lash 로 재어 검사가 맞춰 봄
GUIDE = dict(
    principle="큰 바퀴를 돌리는 작은 바퀴를 피니언이라고 해요. 여기서 피니언은 이가 두 개뿐이에요. 그 두 개는 사실 캠 두 장이에요. 캠은 한쪽이 볼록한 바퀴예요. 앞 캠과 뒤 캠은 볼록한 쪽이 서로 반대를 봐요. "
              "큰 바퀴에는 이가 앞 줄에 12개, 뒤 줄에 12개 있어요. 두 줄은 반 칸씩 엇갈려요. 앞 캠은 앞 줄의 이만 밀고, 뒤 캠은 뒤 줄의 이만 밀어요. "
              "앞 캠이 반 바퀴 동안 이 하나를 밀고 나면, 뒤 캠이 다음 반 바퀴를 이어받아요. 그래서 이가 두 개뿐인데도 큰 바퀴가 끊기지 않고 돌아요. 손잡이가 열두 바퀴 돌면 큰 바퀴는 반대 방향으로 한 바퀴 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 앞 캠의 혀(가늘게 솟은 조각)를 뒤 캠의 긴 통에 난 홈에 앞에서 넣어 봐요. 뻑뻑하면 혀의 옆면을 사포로 조금 갈아요. 잘 맞으면 다시 빼 둬요.",
        f"받침판을 뒤판 앞에 대요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침판 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. 꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. 굵은 기둥이 왼쪽 위, 가는 기둥이 오른쪽 아래에 와요.",
        "뒤 캠을 가는 기둥에 끝까지 끼워요. 긴 통이 앞을 봐요. 캠의 볼록한 쪽과 통의 홈이 모두 오른쪽 아래를 보게 돌려요.",
        "바퀴 뒤짝을 굵은 기둥에 끝까지 끼워요. 이가 뒤를 봐요. 뒤 줄 이 하나가 뒤 캠의 통을 똑바로 가리키게 해요. 그래야 이가 캠에 안 걸리고 들어가요.",
        "앞 캠을 뒤 캠의 긴 통에 앞에서 끼워요. 혀가 앞을 봐요. 혀를 통의 홈에 맞추고 끝까지 밀어요. 앞 캠의 볼록한 쪽은 바퀴 가운데를 봐요. 뒤 캠의 볼록한 쪽과 정반대예요.",
        "바퀴 앞짝을 굵은 기둥에 끼워요. 이가 뒤를 보고 덮개판이 앞을 봐요. 앞 캠의 볼록한 쪽이 앞 줄 이 두 개 사이에 들어가게 해요. 뒤쪽 돌기 4개를 뒤짝의 구멍 4개에 끝까지 넣어요. 앞에서 가장자리를 보면 두 줄의 이 끝이 반 칸씩 엇갈려 있어요.",
        "손잡이 원판을 긴 통에 앞에서 끼워요. 원판 구멍 안쪽의 작은 돌기 2개를 통의 홈에 맞춰요. 돌기 사이에 앞 캠의 혀가 들어가요. 손잡이는 오른쪽 아래에 와요. 끝까지 밀어요.",
        f"빗장(말굽 모양의 작은 판) 2개로 두 기둥을 잠가요. 빗장의 비탈진 홈이 앞을 보게 해요. 바퀴 기둥에는 오른쪽 위에서, 캠 기둥에는 왼쪽 위에서 가는 목으로 밀어 넣어요. 빗장 구멍을 바퀴와 손잡이 원판의 구멍에 맞춰요. {SK_CP} mm 꼬치 2개를 하나씩 구멍 끝까지 밀어 넣어요.",
        "손잡이를 천천히 돌려요. 어느 쪽으로 돌려도 돼요. 원판의 창과 덮개판의 살창(가는 살을 나란히 세운 창) 사이로 앞 캠이 이 끝을 미는 것을 봐요. 도는 동안 손가락은 손잡이만 잡아요.",
    ],
    ask=["손잡이를 한 바퀴 돌리면 큰 바퀴는 몇 칸 움직이나요? 큰 바퀴가 한 바퀴 돌려면 손잡이를 몇 바퀴 돌려야 하는지 먼저 셈하고 세어 보세요.",
         "캠이 한 장뿐이라면 큰 바퀴는 어떻게 움직일까요? 앞 캠이 이를 밀지 않는 반 바퀴 동안 무엇이 큰 바퀴를 돌리는지 살펴보세요."],
    simplify=[
        f"이의 수(앞 12개, 뒤 12개), 반 칸 엇갈림, 두 캠이 반 바퀴 어긋난 것, 두 축 사이 거리와 캠 크기의 비율은 모델(책의 기계를 본뜬 3D 설계)과 같아요. 다만 크기는 이 사이트의 다른 번호보다 {SC / 50:.2f}배 커요. 이 끝이 피니언의 축 바로 옆을 지나가서, 더 작게 만들면 축 기둥이 가늘어 부러져요.",
        f"책에서는 피니언이 큰 바퀴 바로 아래에 있어요. 여기서는 오른쪽 아래로 {ROT / DEG:.0f}도 옮겼어요. 그래야 큰 바퀴가 뒤판 안에 들어가고 손잡이를 쥔 손이 바닥에 안 닿아요. 두 축 사이 거리 {D:.1f} mm는 비율 그대로예요.",
        f"캠과 이 사이의 틈은 모델 비율로는 {0.006 * SC:.1f} mm인데 {GAP_C:.1f} mm로 키웠어요. 프린터가 부품을 0.3 mm쯤 통통하게 뽑아도 걸리지 않고 돌게 하려는 거예요. 그래서 이의 폭은 {2 * M_HW * SC:.1f} mm에서 {2 * T_HW:.1f} mm로, 이의 길이는 {(M_TIP + M_HW) * SC - R_TIP:.1f} mm 줄였어요.",
        f"모델의 바퀴 판은 한 장이고 반지름이 비율로 {M_PLATE * SC:.0f} mm예요. 여기서는 바퀴를 앞짝과 뒤짝으로 나눠 뽑아 돌기 4개로 묶어요. 가운데 판의 반지름은 {R_PL:.0f} mm예요. 그 앞에 반지름 {R_CV:.0f} mm 덮개판을 더했어요. 덮개판은 손가락이 이 사이로 들어가지 못하게 막아요. 대신 앞 캠이 이를 미는 자리는 평균 {SEEN:.0f}퍼센트만 보여요. 이 끝 {R_TIP - R_CV:.0f} mm와 살창 사이로 보여요.",
        f"모델의 바퀴에는 둥근 구멍이 6개 있어요. 여기서는 손가락이 들어갈 만큼 커서 없앴어요. 대신 덮개판에 폭 {SLOT_W:g} mm 살창을 냈어요. 손가락 끝도 못 들어가는 폭이에요.",
        f"모델의 손잡이는 길이 {0.25 * SC:.0f} mm 팔 끝에 있어요. 여기서는 지름 {2 * R_DISC:.0f} mm 둥근 원판에 달아 뒤 캠의 볼록한 쪽에 두고 축에서 {CR:.1f} mm 떨어뜨렸어요. 손잡이도 지름 {2 * HAN_R:.0f} mm로 굵게 했어요. 가볍게 돌고 손가락이 캠에 안 닿아요. 책에는 손잡이가 없어요.",
        f"피니언과 큰 바퀴 둘레에 담을 둘렀어요. 바퀴 둘레의 담은 두께가 {RG_R1 - RG_R0:.1f} mm예요. 이 사이로 손가락이 말려 들지 않게 막아요. 두 축을 세운 받침판과 빠지지 않게 하는 빗장 2개도 새로 더했어요.",
        f"모델의 피니언은 캠 두 장과 축이 한 몸이에요. 한 몸으로 뽑으면 캠과 캠 사이가 허공에 떠서 서포트(뽑을 때 받치는 기둥)가 필요해요. 여기서는 뒤 캠, 앞 캠, 손잡이 원판 셋으로 나눠 서포트 없이 뽑아요. 긴 통의 홈에 앞 캠의 혀와 원판의 돌기가 끼워져서 셋이 함께 돌아요. 끼운 틈만큼 앞 캠과 원판이 조금 흔들릴 수 있어요. 큰 바퀴에는 그 흔들림이 열두 배 작게 전해져요.",
        f"두께도 조금 달라요. 모델 비율로는 바퀴 판이 {0.06 * SC:.1f} mm, 이가 {0.08 * SC:.1f} mm, 캠이 {0.06 * SC:.1f} mm예요. 여기서는 판이 {MP1 - MP0:.1f} mm, 이가 앞 줄 {CV0 - MP1:.1f} mm와 뒤 줄 {MP0 - TB0:.1f} mm, 캠이 앞 {CF1 - CF0:.1f} mm와 뒤 {CB1 - CB0:.1f} mm예요. 손잡이가 너무 앞으로 나오지 않게 얇게 했어요. "
        f"판과 캠 사이는 비율로 {0.01 * SC:.1f} mm인데 {CF0 - MP1:.1f} mm로 띄웠어요. 앞뒤로 조금 흔들려도 서로 긁지 않아요. 피니언의 축은 모델처럼 함께 돌지 않고, 서 있는 기둥이에요.",
        f"도는 자리마다 틈이 조금씩 있어요. 손잡이를 꽉 잡아도 큰 바퀴의 가장자리는 {LASH:.1f} mm쯤 놀아요. 캠과 이 사이의 틈을 키운 만큼 더 놀아요. 종이 스물세 장 두께쯤이에요. 그래도 다음 캠이 이를 놓치지 않아요.",
    ],
    note="모든 부품이 서포트 없이 뽑혀요. "
         "기둥과 뒤 캠의 긴 통에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 30퍼센트 이상으로 해요. "
         "뒤 캠의 긴 통은 벽이 2 mm쯤이라 천천히 뽑아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 60) for m in movers(pose(a * DEG)).values()] + [base_asm().bounding_box()]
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
def cam_match():
    """앞뒤 캠 입체를 자른 단면의 반지름과 원본 표(5도마다)의 차이: (최소, 최대) mm. 뒤 캠은 180도 돌려 견줌"""
    d = []
    for z, r0, m in ((Z_CF, 0, fcam_local()), (Z_CB, 180, rear_local())):
        g = K.D.man_slice(m, z)
        g = Polygon(max(getattr(g, "geoms", [g]), key=lambda q: q.area).exterior)
        for i, r in enumerate(CAM_R):
            c = shapely.get_coordinates(g.exterior.intersection(LineString([(0, 0), polar(60.0, 5 * i + r0)])))
            d.append(float(np.hypot(c[:, 0], c[:, 1]).max()) - r * SC)
    return min(d), max(d)


@lru_cache(None)
def seen():
    """앞에서 보아 앞 캠이 앞 줄 이를 미는 자리(닿는 점 둘레 반지름 4 mm)가 원판·덮개판·빗장·손잡이에 안 가리고 보이는 몫: (평균, 가장 작은 값, 3분의 1 넘게 보이는 자세의 몫). 어느 쪽으로 돌리든 앞 캠이 미는 동안 5도마다. 넷째 값은 앞 캠 넓이 가운데 보이는 몫의 평균"""
    out, cam = [], []
    for k, s in itertools.product(range(0, N_G, 5), (1, -1)):
        _, row, c, _ = contacts(s)[k]
        t = pose(TAU * k / N_G)
        pin = lambda g: affinity.translate(affinity.rotate(g, t["pin"], origin=(0, 0), use_radians=True), *P)   # noqa: E731
        whl = lambda g: affinity.translate(affinity.rotate(g, t["whl"], origin=(0, 0), use_radians=True), *W)   # noqa: E731
        hide = unary_union([pin(g) for g in (disc_plan(), circ(HAN_R, polar(CR, HA)), affinity.rotate(clip_plan(1.0)[0], HA + 180, origin=(0, 0)))] + [whl(front_plans()[0])])
        f = pin(cam_plan())
        cam.append(1.0 - f.intersection(hide).area / f.area)
        if row == "앞":
            z = circ(4.0, c)
            out.append(1.0 - z.intersection(hide).area / z.area)
    return float(np.mean(out)), min(out), sum(v > 1 / 3 for v in out) / len(out), float(np.mean(cam))


def support_faces(m):
    """뽑는 자세에서 45도 넘게 뜬 면의 넓이와 그 높이들"""
    tm = K.to_mesh(m)
    q = (tm.face_normals[:, 2] < -0.72) & (tm.triangles_center[:, 2] > 0.05)
    a, z = tm.area_faces[q], tm.triangles_center[q, 2]
    return float(a.sum()), sorted({round(float(v), 1) for v, s in zip(z, a) if s > 0.5})


def check():
    procs = far_start()
    rows = []
    mesh_report(), anchor_pull(), stress_rows()
    R = far_join(procs)
    add = lambda n, ok, tx: rows.append(K.row(n, ok, tx))   # noqa: E731
    S_ = GUIDE["steps"]
    lo_x, hi_x, lo_y, hi_y = extent()
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안",
        all(K.name_of(*K.hole(n)) == n for n in H_ANCH) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP,
        f"받침판 꼬치 {'·'.join(H_ANCH)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    sw, l0, l1, dev = mesh_report()
    cm = R["cam_match()"]
    add("원본과 같은 움직임: 캠 손잡이 열두 바퀴에 바퀴 한 바퀴, 두 캠이 반 바퀴씩 번갈아 밂, 캠 윤곽이 원본 표와 같음(실제 입체의 단면)",
        len(sw) == 2 and abs((sw[1] - sw[0]) - 180.0) <= 2.0 and abs(sw[0] - 48.0) <= 2.0 and dev < 0.05 and -0.05 <= cm[0] and cm[1] <= 0.484,
        f"캠에 바퀴를 붙여 가며 1도마다 잰 바퀴 각이 12분의 1에서 벗어나는 폭 {dev:.3f}도. 앞 캠이 {sw[0]:.0f}~{sw[1]:.0f}도에서 밀고 나머지는 뒤 캠(원본 48~228도). 캠 반지름은 원본 표보다 {cm[0]:.2f}~{cm[1]:.2f} mm 큼(이가 짧아진 만큼, 표는 0.001 단위로 반올림)")
    v1, w1, n1 = max(R[f"nominal_overlaps({j},3)"] for j in range(3))
    add("실제 입체끼리 겹침 0(바퀴 한 바퀴 동안)", v1 <= TOL_V, f"{n1}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1}")
    sb = R["swell()"]
    add("뽑은 것이 0.1 mm 씩 통통해도 맞물려 돎", sb == 0, f"캠과 이의 윤곽을 모두 0.1 mm 부풀려도 두 축의 틈({CLR:g} 씩) 안에서 겹치지 않는 자리가 5도마다 다 있음(없는 자세 {sb})")
    tg = R["tight()"]
    add("두 축이 어느 쪽으로든 틈만큼 다 밀려도 한 바퀴 내내 겹치지 않고 맞물림(0.5도마다)", tg[0] == 0, f"여덟 방향으로 {2 * CLR:g} mm, 앞 캠은 바퀴 쪽으로 {KCL:g} mm 더 밀림. 본 자세 {tg[1]}, 바퀴가 놓일 자리가 없는 자세 {tg[0]}. 캠이 이를 넘겨주는 자리에서 바퀴가 놀 수 있는 각은 {l0:.2f}~{l1:.2f}도")
    ft = [R[f"fat({i})"] for i in range(len(FAT))]
    add("통통하게 뽑혀도 돎(윤곽 한쪽 0.3 mm, 축 사이 0.3 mm 가까움, 0.2 mm 씩 겹침): 한 바퀴 0.5도마다 바퀴가 놓일 자리가 있음", all(q[0] == 0 for q in ft),
        "; ".join(f"캠과 이의 윤곽이 저마다 한쪽 {e:g} mm 통통하고 축 사이 {abs(dp):g} mm 가까움: {q[1]}자세 가운데 자리가 없는 자세 {q[0]}" for (e, dp), q in zip(FAT, ft)) + f". 캠과 이 사이 틈 {GAP_C:g} mm. 구멍과 기둥 사이의 틈은 도움으로 치지 않음")
    gr = R["grip()"]
    add("홀쭉하게 뽑혀도 맞물림이 안 끊김(바퀴가 이 하나를 건너뛰지 못함)", gr[0] < 7.5 and gr[2] >= 2.0,
        f"캠과 이가 저마다 한쪽 0.3 mm 홀쭉하고 축 사이가 {0.3 + 2 * CLR:g} mm 멀 때(출력 오차 0.3 과 두 구멍의 틈): 바퀴가 제자리에서 벗어나는 각은 가장 커도 {gr[0]:.1f}도(이 사이 30도, 두 줄 사이 15도), 한 자세에서 노는 각 {gr[1]:.1f}도, 옆 칸으로 넘어가려면 지나야 하는 막힌 띠는 {gr[2]:.1f}도 이상")
    pv, pw = R["play_hits()"]
    th, sk_ = R["tilts()"], R["slack()"]
    add("놀음: 피니언 셋과 바퀴가 저마다 틈만큼 비키고 기울어도 판·받침판·담과 안 닿음(여덟 방향)", pv <= TOL_V,
        f"옆으로 {CLR:g} mm, 앞뒤로 피니언 {sk_[0]:.2f}·바퀴 {sk_[1]:.2f} mm, 기울기 {th[0] / DEG:.2f}·{th[1] / DEG:.2f}도(긴 통 위에서 앞 캠은 {2 * KCL / (H1 - CF0) / DEG:.2f}, 원판은 {2 * KCL / (H1 - FL0) / DEG:.2f}도 더). 겹침 최대 {pv:.4f} {pw}. 캠과 이처럼 맞닿는 짝은 위의 두 검사가 봄")
    ls = R["lash()"]
    lm = ls[1] * DEG * R_TIP
    add("헛도는 양을 입체로 재어 글에 적음", abs(lm - LASH) <= 0.1, f"캠 손잡이를 붙박을 때 바퀴가 노는 각: 맞물림 틈만 {ls[0]:.2f}도, 두 기둥과 바퀴 두 짝의 틈까지 나쁜 쪽으로 다 쓰면 {ls[1]:.2f}도(이 끝에서 {lm:.2f} mm)")
    mu_, each, mech = lock_mu()
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", min([mu_, mech] + each) >= LOCK_NEED,
        f"모든 접촉(두 기둥, 캠과 이)에 같은 마찰: 전체 {mu_:.3f}, 캠과 바퀴만 {mech:.2f}. 손이 손잡이를 미는 여섯 경우(원판 가까이·손잡이 끝 곱하기 곧게·축 쪽 15도·앞뒤 15도) " + "·".join(f"{v:.2f}" for v in each) + ". 바퀴 끝에 1 뉴턴 짐이 걸린 채로 셈")
    nd = {(m, q, r): hand_need(m, q, r) for m in (0.2, 0.3, 0.5) for q in (0.0, 1.0) for r in (0.0, 2.0)}
    add("손 10 뉴턴 안에서 돌아감(천천히, 1초에 두 바퀴)", all(v is not None and v < HAND for v in nd.values()),
        "가장 나쁜 자리·나쁜 손 방향에서 드는 힘: " + ", ".join(f"마찰 {m} {'바퀴 끝에 1 뉴턴 짐' if q else '짐 없이'} {'1초 두 바퀴' if r else '천천히'} {v:.2f} 뉴턴" for (m, q, r), v in nd.items()))
    big = max(nd[(0.5, 1.0, r)] or 99.0 for r in (0.0, 2.0))
    add("손 10 뉴턴으로 넉넉히 돌아감(마찰 0.5 에서 1.5배 이상)", HAND / big >= 1.5, f"바퀴 끝에 1 뉴턴 짐, 1초에 두 바퀴까지 가장 나쁜 자리에서 {big:.2f} 뉴턴, 여유 {HAND / big:.1f}배")
    kp = R["keep_report()"]
    add("손으로 당겨도 안 빠짐: 모양이 막음(입체를 옮겨 봄, 막는 부품도 잡혀 있음)", all(f <= 0.35 and v > 0.3 for _, f, v in kp),
        "; ".join(f"{n} {f:.2f} mm 가서 닿고 {v:.1f}" for n, f, v in kp) + " 세제곱 mm 넘게 걸림. 앞뒤로만 빠지는 꼬치는 구멍에 꼭 끼움")
    st, pf = stress_rows(), pull_forces()
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 1도마다 두 방향): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s_ <= l_ for _, s_, l_ in st),
        "경우: " + "; ".join(f"{nm} 마찰 {m} 캠이 이를 미는 힘 {float(np.max(nn)):.0f} 뉴턴" for nm, m, nn, _ in hold_cases() if m in (0.0, 0.5)) + f"; 손잡이나 바퀴 끝을 앞으로 10 뉴턴(빗장 {pf[0]:.0f}·{pf[1]:.0f} 뉴턴). " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in st))
    ap_ = anchor_pull()
    add(f"받침판 꼬치({'·'.join(H_ANCH)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
        ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + ". 손 10 뉴턴은 비스듬한 쪽까지 26방향")
    fg, fw = R["finger_scan()"]
    add(f"손잡이: 축에서 18 mm 이상, 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR >= 18 and HTOP <= TIP and fg >= FING_NEED,
        f"축에서 {CR:g}, 끝 {HTOP:.1f}, 가장 가까운 것 {fw} {fg:.1f} mm. 손잡이는 원판과 한 몸")
    pn, wm, sr = pinch_join(R), R["window_max()"], R["side_reach()"]
    tn = pinch_join(R, "pinch_json({},1)", True)
    ex, ext = [[R[f"pinch_json({j}{t_})"][1:] for j in range(PIN_SEG + 1)] for t_ in ("", ",1")]
    say = lambda q: "; ".join(f"{a}~{b} {v:.1f} 뉴턴(손잡이 {k:.0f}도, 벌어진 각 {an:.0f}도)" for (a, b), (v, k, an) in sorted(q.items(), key=lambda x: -x[1][0])[:8]) or "없음"   # noqa: E731
    add(f"손가락 끼임(공통 셈법, 캠 손잡이 0.5도·윤곽 0.5 mm 마다, 다듬지 않은 윤곽): 닫히는 틈에서 {PINCH_LIM:.1f} 뉴턴 아래", all(v[0] <= PINCH_LIM for v in pn.values()),
        f"캠 손잡이 한 바퀴 두 방향, 원판·덮개판 뒤의 캠과 이까지 모든 쌍. 닫히는 쌍 {len(pn)}, 센 것부터: {say(pn)}. 다른 몸이 먼저 눌러 그 짝에서만 센 자리 {sum(x for x, _ in ex)}곳(그 가운데 가장 큰 값 {max(x for _, x in ex):.1f}). "
        f"참고(판정에 안 넣음), 가는 손가락(지름 10 이 들어가 7.5 까지 눌림): 닫히는 쌍 {len(tn)}, {say(tn)}. 먼저 눌린 자리 {sum(x for x, _ in ext)}곳(가장 큰 값 {max(x for _, x in ext):.1f})")
    add("덮개판·원판·담 뒤의 캠과 이에는 가는 손가락 끝도 못 들어감(창 5 mm 아래, 옆은 지름 15 공으로 훑음)", wm < 5.0 and sr[0] > R_TIP and sr[1] > CAM_MAX,
        f"가장 큰 창에 들어가는 원의 지름 {wm:.1f} mm. 1 mm 격자의 실제 입체에서 공 가운데가 갈 수 있는 곳: 덮개판 앞면보다 뒤에서는 바퀴 축에서 {sr[0]:.0f} mm(이 끝 {R_TIP:.1f}), 원판 앞면보다 뒤에서는 캠 축에서 {sr[1]:.0f} mm(캠 {CAM_MAX:.1f})까지")
    se = R["seen()"]
    add("덮개판과 원판을 두고도 앞 캠이 이를 미는 자리가 보임(글에 적은 몫과 같음)", abs(100 * se[0] - SEEN) <= 1.0 and se[1] > 0.0,
        f"앞 캠이 미는 동안 닿는 점 둘레 반지름 4 mm 가운데 앞에서 보이는 몫 평균 백에 {100 * se[0]:.0f}(가장 작을 때 {100 * se[1]:.0f}), 3분의 1 넘게 보이는 자세 백에 {100 * se[2]:.0f}")
    ap = R["assembly_path()"]
    w = max(v for _, v in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음(실제 입체를 움직임)", w <= TOL_V, ", ".join(n for n, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm")
    wl = R["_walls()"]
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL and RG_R1 - RG_R0 >= K.MIN_WALL and min(MP1 - MP0, CV1 - CV0, CB1 - CB0, CF1 - CF0) >= K.MIN_WALL,
        ", ".join(f"{q['label'].split('(')[0]} {wl[q['file']]:.2f}" for q in PARTS if wl[q['file']] < 90) + f". 바퀴 둘레 담 {RG_R1 - RG_R0:g}, 바퀴 판 두께 {MP1 - MP0:.1f}·{CV1 - CV0:.1f}")
    tips = {"받침판": (SK_BACK + SK_AN, Z_BASE), "캠 빗장": (CP_P + SK_CP, H1 + 0.1 + CP_T), "바퀴 빗장": (CP_W + SK_CP, CV1 + 0.1 + CP_T)}
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 부품 앞으로 1 mm 넘게 나옴", all(x <= TIP and x - y >= 1.0 for x, y in tips.values()) and all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0,
        f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 앞 끝 {x:.1f}(부품 {y:.1f})" for k, (x, y) in tips.items()))
    msgs, ok = [], True
    for q in PARTS:
        m = q["make"]()
        bb, (oh, _), wt = m.bounding_box(), support_faces(m), _watertight(m)
        ok = ok and wt and max(bb[3] - bb[0], bb[4] - bb[1]) <= K.BED - 6 and abs(bb[2]) < 1e-6 and len(m.decompose()) == 1
        ok = ok and oh < 2.0
        msgs.append(f"{q['label'].split('(')[0]} {bb[3] - bb[0]:.0f}, {bb[4] - bb[1]:.0f}, 높이 {bb[5]:.1f}(뜬 면 {oh:.1f})" + ("" if wt else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 출력판 안, 45도 넘게 뜬 면 없음(모두 서포트 없이)", ok, "; ".join(msgs))
    cut = sorted((int(x), int(y)) for x, y in re.findall(r"(\d+) mm (\d+)개", S_[0]))
    used = {}
    for t_ in S_[1:]:
        for x, y in re.findall(r"(\d+) mm 꼬치(?: (\d+)개)?", t_):
            used[int(x)] = used.get(int(x), 0) + int(y or 1)
    texts = [GUIDE["principle"], GUIDE["note"]] + S_ + GUIDE["ask"] + GUIDE["simplify"] + [q["label"] + " " + q["pose"] for q in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and dict(cut) == used and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and 5 <= len(S_) <= 9 and all(h in S_[1] for h in H_ANCH) and any(f"{LASH:.1f} mm" in t_ for t_ in GUIDE["simplify"]) and any(f"평균 {SEEN:.0f}퍼센트" in t_ for t_ in GUIDE["simplify"])
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}")
    return rows


# ═════════════════ 그림 ═════════════════
SKC, BASE_HI = ("#c8a165", "#6b4f2a"), ("#fdba74", "#b45309")
C_BASE, C_BACK, C_FRONT, C_PIN, C_CLIP = ("#fde3c4", "#b45309"), ("#93c5fd", "#1e40af"), ("#86efac", "#166534"), ("#e9d5ff", "#6b21a8"), ("#dbe3ec", "#64748b")
C_CAMB, C_CAMF = ("#a78bfa", "#4c1d95"), ("#fbbf24", "#92400e")


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


@lru_cache(None)
def front_layers(psi=PARK):
    """앞에서 본 모양을 뒤에서부터 쌓은 차례: [(무엇, 윤곽, 색)]"""
    d, sl = all_solids(pose(psi)), K.D.man_slice
    out = [("받침판", K.D.man_plan(d["받침판"]), C_BASE)] + [(n, K.D.man_plan(d[n]), SKC) for n in PEGS.values()]
    out += [("뒤 캠", sl(d["뒤 캠"], Z_CB), C_CAMB), ("바퀴 뒤짝", sl(d["바퀴 뒤짝"], Z_CB), C_BACK), ("바퀴 뒤짝", sl(d["바퀴 뒤짝"], (MP0 + MP1) / 2), C_BACK)]
    out += [("앞 캠", sl(d["앞 캠"], Z_CF), C_CAMF), ("뒤 캠", sl(d["뒤 캠"], Z_CF + 2.5), C_CAMB), ("바퀴 앞짝", sl(d["바퀴 앞짝"], Z_CF), C_FRONT), ("바퀴 앞짝", sl(d["바퀴 앞짝"], (CV0 + CV1) / 2), C_FRONT), ("받침판", fence_plan(), BASE_HI)]
    out += [("앞 캠", sl(d["앞 캠"], H1 - 1.0), C_CAMF), ("손잡이 원판", sl(d["손잡이 원판"], FL1 - 0.3), C_PIN), ("손잡이 원판", circ(HAN_R, polar(CR, pose(psi)["pin"] / DEG + HA, P)), ("#c084fc", "#6b21a8")), ("받침판", circ(NECK, W).union(circ(NECK, P)), BASE_HI)]
    out += [(n, K.D.man_plan(d[n]), C_CLIP) for n in ("바퀴 빗장", "캠 빗장")] + [("받침판", circ(HEAD_R, W).union(circ(HEAD_R, P)), BASE_HI)]
    return out + [(n, K.D.man_plan(d[n]), SKC) for n in ("바퀴 빗장 꼬치", "캠 빗장 꼬치")]


def phase_pic(f, cx, cy, s, psi, title):
    # 피니언 축을 픽셀 (cx, cy) 자리에 두고 배율 s 로 바퀴와 캠이 맞물린 부분만 잘라 그린다
    st = pose(psi)
    pin = st["pin"]
    whl = st["whl"]
    f.at(cx, cy, s)
    win = circ(38.0, (-8.0, 6.0))

    def crop(g):
        # 도형을 P 만큼 빼 피니언 축을 원점으로 옮긴 뒤 창과 교집합을 취한다
        gg = affinity.translate(g, -P[0], -P[1]).intersection(win)
        return None if gg.is_empty else gg

    def draw(g, fill, line, w=1.0):
        # 창 안에 남은 부분이 있을 때만 path 로 그린다
        gg = crop(g)
        if gg is not None:
            f.path(gg, fill, line, w)

    # 앞/뒤 캠을 피니언각으로 회전해 준비한다(뒤 캠 = 앞 캠을 180도 돌린 것)
    front_cam = affinity.translate(affinity.rotate(cam_plan(), pin, origin=(0, 0), use_radians=True), *P)
    rear_cam = affinity.translate(affinity.rotate(cam_plan(), pin + math.pi, origin=(0, 0), use_radians=True), *P)
    # 앞/뒤 줄 이를 바퀴각으로 회전해 준비한다
    rear_tooth = affinity.translate(affinity.rotate(tooth_plan(15.0), whl, origin=(0, 0), use_radians=True), *W)
    front_tooth = affinity.translate(affinity.rotate(tooth_plan(0.0), whl, origin=(0, 0), use_radians=True), *W)

    # 지금 미는 캠 판정: 48 도 이상 228 도 미만이면 앞 캠, 아니면 뒤 캠
    k = (psi / DEG) % 360.0
    push_front = 48.0 <= k < 228.0

    # 바퀴 판 원
    draw(circ(R_PL, W), "#f1f5f9", "#94a3b8")
    # 뒤 줄 이
    draw(rear_tooth, "#93c5fd", "#1e40af")
    # 뒤 캠(밀고 있는 캠이면 빨간 굵은 선)
    draw(rear_cam, "#bfdbfe", "#dc2626" if not push_front else "#1e40af", 2.2 if not push_front else 1.0)
    # 앞 줄 이
    draw(front_tooth, "#fdba74", "#b45309")
    # 앞 캠(밀고 있는 캠이면 빨간 굵은 선)
    draw(front_cam, "#fbbf24", "#dc2626" if push_front else "#92400e", 2.2 if push_front else 1.0)
    # 가운데 기둥 원
    draw(circ(POST_P, P), "#fde3c4", "#b45309")

    # 창 테두리(채움 없음)
    f.path(win, None, "#cbd5e1")

    # 제목을 픽셀 좌표에 작은 글 가운데 맞춤으로 쓴다
    f.text(cx - 8 * s, cy + 34 * s + 16, title, "s", "middle", True)


def draw_assembly():
    f = K.Fig(1240, 960)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 점선 동그라미 = 바퀴 뒤에 숨은 꼬치. 초록 = 바퀴 앞짝, 파랑 = 바퀴 뒤짝, 노랑 = 앞 캠.", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    for _, g, (c, e) in front_layers():
        f.path(g, c, e, 0.9, 0.95)
    for h in H_ANCH:
        if math.dist(K.hole(h), W) < R_TIP:            # 바퀴 뒤에 숨은 꼬치
            f.path(circ(K.SKEWER_D / 2, K.hole(h)), "none", "#6b4f2a", 1.0, dash="3 2")
            f.text(K.hole(h)[0], K.hole(h)[1] - 7.0, h, "hn")
        else:
            f.skewer_end(*K.hole(h), h, dy=-7.0)
    f.label(W[0] + 50, W[1] + 52, 84, 164, "큰 바퀴(앞짝과 뒤짝)", "middle")
    f.label(*polar(CR, pose(PARK)["pin"] / DEG + HA, P), 98, 22, "손잡이", "middle")
    f.label(P[0] + 24, P[1] + 14, 84, 104, "손잡이 원판", "middle")
    f.label(*polar(CP_X, pose(PARK)["whl"] / DEG, W), -14, 122, "빗장과 꼬치", "middle")
    f.label(*polar((RG_R0 + RG_R1) / 2, -100.0, W), -58, 4, "바퀴 둘레의 담", "middle")
    f.arc_arrow(P[0], P[1], R_DISC + 5, -48, 12)
    f.arc_arrow(W[0], W[1], 52, 150, 110)
    f.text(820, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(860, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 54, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(pose(PARK))
    for n, (c, e) in (("받침판", C_BASE), ("바퀴 뒤짝", C_BACK), ("뒤 캠", C_CAMB), ("앞 캠", C_CAMF), ("바퀴 앞짝", C_FRONT), ("손잡이 원판", C_PIN), ("바퀴 빗장", C_CLIP), ("캠 빗장", C_CLIP), ("바퀴 빗장 꼬치", SKC), ("캠 빗장 꼬치", SKC)):
        f.path(side_proj(d[n]), c, e, 0.9, 0.8)
    f.label(8, 150, 40, 164, "바퀴 뒤짝(뒤 줄 이)", "start")
    f.label(18.5, 138, 40, 150, "바퀴 앞짝(덮개판, 앞 줄 이)", "start")
    f.label(CP_W + SK_CP - 1, W[1] + 10, 44, 120, "바퀴 빗장과 꼬치", "start")
    f.label(CP_P + SK_CP - 1, P[1] + CP_X * math.sin(pose(PARK)["pin"] + (HA + 180) * DEG), 48, 88, "캠 빗장과 꼬치", "start")
    f.label(HTOP - 3, P[1] + CR * math.sin(pose(PARK)["pin"] + HA * DEG), 58, 56, "손잡이 원판", "start")
    f.text(20, 690, "원판과 덮개판을 걷어 내고 본 캠과 이. 노란색 = 앞 캠, 주황색 = 앞 줄 이, 파란색 = 뒤 캠과 뒤 줄 이, 빨간 테 = 지금 미는 캠", "t", "start", px=True)
    for i, (a, tx) in enumerate(((90.0, "① 앞 캠이 앞 줄 이를 밀어요"), (180.0, "② 앞 캠이 계속 밀어요"), (270.0, "③ 뒤 캠이 이어받아요"), (360.0, "④ 뒤 캠이 계속 밀어요"))):
        phase_pic(f, 170 + 300 * i, 806, 2.3, a * DEG, tx)
    K.notes(f, 930, ["● 손잡이를 한 바퀴 돌리면 큰 바퀴는 이 한 칸만큼 반대 방향으로 돌아요. 열두 바퀴를 돌리면 큰 바퀴가 한 바퀴 돌아요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    # 부품 그림 한 장 캔버스
    g = K.Fig(1180, 1000)
    # 맨 위 큰 제목
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    # 한 부품을 제자리에 놓는 안쪽 함수
    def put(m, cx, cy, S, title, lines=()):
        # 위에서 본 모습의 가로·세로 반폭
        b = m.bounding_box()
        hw = (b[3] - b[0]) / 2.0
        hh = (b[4] - b[1]) / 2.0
        # 부품 자리와 배율 잡기
        g.at(cx, cy, S)
        # 부품 이름(도형 위 픽셀 위치)
        g.text(cx, cy - hh * S - 12, title, "t", "middle", px=True)
        # 주황 빗금 평면도
        g.printed(K.D.man_plan(m), 1.0)
        # 아래에서 위로 2.1 간격으로 잘라 단면선 겹치기
        z = b[2] + 1.1
        while z <= b[5] - 0.2 + 1e-9:
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
            z += 2.1
        # 가로 치수선
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        # 도형 아래 설명 줄들
        for i, ln in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, ln, "s", "middle", px=True)

    # 바퀴 앞짝
    put(front_make(), 210, 260, 2.2, "바퀴 앞짝", [f"지름 {2*R_TIP:.0f}, 이 열둘, 돌기 넷"])
    # 바퀴 뒤짝
    put(back_make(), 600, 260, 2.2, "바퀴 뒤짝", [f"지름 {2*R_TIP:.0f}, 이 열둘, 돌기 구멍 넷"])
    # 캠 손잡이
    put(disc_make(), 960, 190, 2.4, "손잡이 원판", [f"원판 지름 {2*R_DISC:g}, 손잡이는 축에서 {CR:g}"])
    # 캠 두 장
    put(rear_make(), 880, 430, 2.6, "뒤 캠(긴 통 한 몸)", [f"가장 큰 반지름 {CAM_MAX:.1f}", f"긴 통 지름 {2*TUBE:.0f}"])
    put(fcam_make(), 1060, 430, 2.6, "앞 캠", ["가운데 옆에 혀 하나"])
    # 빗장(두 개)
    put(clip_make(), 960, 640, 2.6, "빗장(두 개)", [f"두께 {CP_T:g}"])
    # 받침판
    put(base_make(), 300, 690, 2.0, "받침판", [f"기둥 지름 {2*POST_W:g}(바퀴), {2*POST_P:g}(캠)"])

    # 맨 아래 참고 글
    K.notes(g, 945, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    # 파일로 저장
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    lay = front_layers()
    get = lambda *ns: [g for n, g, _ in lay if n in ns]   # noqa: E731
    T, pegs = GUIDE["steps"], list(H_ANCH)
    base, bk, fr = get("받침판"), get("바퀴 뒤짝"), get("바퀴 앞짝")
    rc, fc, disc = get("뒤 캠"), get("앞 캠"), get("손잡이 원판")
    clips = get("바퀴 빗장", "캠 빗장", "바퀴 빗장 꼬치", "캠 빗장 꼬치")
    heads = [lay[-3][1]]
    a8 = [(W[0] + 40, W[1] + 42, W[0] + 20, W[1] + 21), (P[0] - 40, P[1] + 21, P[0] - 20, P[1] + 10.5)]
    at_w = lambda tw, tc: dict(rod=False, stack=tc, stack_title=tw)   # noqa: E731
    post_p, post_w = "캠 기둥 옆모습(왼쪽 뒤판, 오른쪽 앞)", "바퀴 기둥 옆모습(왼쪽 뒤판, 오른쪽 앞)"
    bd, bs = ("뒤판", 6.0, "board"), ("받침판", Z_PAD, "old")
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=pegs),
        dict(cap=T[2], new=rc, old=base, sk_old=pegs),
        dict(cap=T[3], new=bk, old=base + rc, sk_old=pegs, **at_w(post_w, [bd, bs, ("뒤짝", MP1 - Z_PAD, "new")])),
        dict(cap=T[4], new=fc, old=base + rc[:1] + bk + rc[1:], sk_old=pegs, **at_w(post_p, [bd, bs, ("뒤 캠", CB1 - Z_PAD, "old"), ("앞 캠", CF1 - CB1, "new")])),
        dict(cap=T[5], new=fr, old=base + rc[:1] + bk + fc[:1] + rc[1:] + fc[1:], sk_old=pegs, **at_w(post_w, [bd, bs, ("뒤짝", MP1 - Z_PAD, "old"), ("앞짝", CV1 - MP1, "new")])),
        dict(cap=T[6], new=disc, old=base + rc[:1] + bk + fc[:1] + fr + rc[1:] + fc[1:], sk_old=pegs, **at_w(post_p, [bd, bs, ("뒤 캠", CB1 - Z_PAD, "old"), ("앞 캠", CF1 - CB1, "old"), ("원판", H1 - CF1, "new")])),
        dict(cap=T[7], new=clips, old=base + bk + fr + disc + heads, sk_old=pegs, arrows=a8, **at_w(post_p, [bd, bs, ("뒤 캠", CB1 - Z_PAD, "old"), ("앞 캠", CF1 - CB1, "old"), ("원판", H1 - CF1, "old"), ("빗장", CP_T, "new")])),
        dict(cap=T[8], old=base + bk + fc[:1] + fr + disc + heads + clips, sk_old=pegs, spin=[(P[0], P[1], R_DISC + 6, -45, 20), (W[0], W[1], 50, 160, 100)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 앞에서 본 모습이에요.",])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(pose(PARK)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"205-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda ln, at, m: dict(kind="skewer", len=ln, at=at, solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_AN, h, st[n]) for h, n in PEGS.items()]),
        dict(text=T[2], add=[pr("cam-back", mv["뒤 캠"])]),
        dict(text=T[3], add=[pr("wheel-back", mv["바퀴 뒤짝"])]),
        dict(text=T[4], add=[pr("cam-front", mv["앞 캠"])]),
        dict(text=T[5], add=[pr("wheel-front", mv["바퀴 앞짝"])]),
        dict(text=T[6], add=[pr("disc", mv["손잡이 원판"])]),
        dict(text=T[7], add=[pr("clip", mv["바퀴 빗장"]), pr("clip", mv["캠 빗장"]), sk(SK_CP, "바퀴 빗장", mv["바퀴 빗장 꼬치"]), sk(SK_CP, "캠 빗장", mv["캠 빗장 꼬치"])]),
        dict(text=T[8], add=[]),
    ])
