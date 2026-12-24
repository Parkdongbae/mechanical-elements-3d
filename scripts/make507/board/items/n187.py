# 187 분리 장치 변형 1 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m187.ts, 키트 kit/k187.ts(K187·pose187), 설계표 docs/mm507-sheets/187.md.
# 원문: Modifications of 186. 편심 막대 끝의 갭이 팔의 핀을 물고, 막대 위에 걸린 손잡이를 들면 손잡이 머리의 캠이 핀을 눌러 막대가 들리고 핀이 갭에서 빠져요(팔이 멈춤).
#
# 원본과 같은 것: 동력은 편심(손으로 돌림), 편심 → 막대 → 갭 → 핀 → 팔. 손잡이 받침은 막대 위, 머리 아랫면의 캠(나선)이 핀을 누름. 길이 비율(편심 0.12 : 막대 1.65 : 팔 0.71)은 그대로, 배율 SC.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 손잡이 받침을 핀에서 오른쪽으로 옮김(캠이 핀을 곧게 아래로 누름), 손잡이 머리를 둥근 덮개로 넓힘(막대와 팔이 엇갈리는 자리를 늘 덮어 손가락이 안 낌), 든 손잡이를 거는 걸개 꼬치, 둥근 편심 원판.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0).
# 앞뒤(z) 쌓기: 받침판 0~4.5(편심 자리와 덮개 뒤 높은 바닥 10.8, 팔 굴대 끝 17.6) · 팔 5.1~10.6(통 17.8, 핀 23.8) · 편심 막대 11.2~18.6(받침 핀 끝 31.3) · 편심 원판 11.1~28.8 · 손잡이 머리와 테두리 19~25, 덮개 25~27.6 · 굴대 빗장 29.1~32.3 · 굴대 통 끝 34.4 · 손잡이 통 끝 55.2.
# 안 빠지게: 편심 원판은 빗장(가운데 꼬치가 막음), 막대는 받침판과 편심 원판 사이, 팔과 손잡이는 귀(끼우는 각이 두 멈춤 꼬치에 막힘).
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

if __name__ == "__main__":                      # 끼임 셈을 나눠 맡은 파이썬(run_jobs)
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import core as K

NO = 187
NAME = "분리 장치 변형 1"
MODEL = "m187"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k187.ts K187) ═════════════════
M_C, M_E, M_O, M_LA, M_LG = (-1.65, 1.8), 0.12, (0.0, 2.51), 0.71, 1.65
SC = 100.0 / M_LG                                 # 60.6 mm / 단위(50 의 1.212배): 막대가 꼭 100
EC, LA, LG = M_E * SC, M_LA * SC, M_LG * SC
H_C = "C6"
C = K.hole(H_C)
O = (C[0] + (M_O[0] - M_C[0]) * SC, C[1] + (M_O[1] - M_C[1]) * SC)
H_ANCH = ("J2",)                                  # 받침판 꼬치(굴대·걸개·팔 멈춤 꼬치도 받침판을 함께 붙잡음)
H_STOP = "M9"                                   # 팔 멈춤 꼬치(팔의 둥근 홈을 지나 받침판과 뒤판에)
H_HOOK = "O14"                                    # 걸개 꼬치
HK, SP = K.hole(H_HOOK), K.hole(H_STOP)

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, B_TOP = 4.5, 10.8                         # 받침판, 편심 자리 턱
A0, A1, AH, AW = 5.1, 10.6, 13.8, 17.8             # 팔 뒷면·앞면, 통 바닥(귀가 걸리는 곳), 통 둘레 벽 앞면(귀를 둘러쌈)
R0, R1 = 11.2, 18.6                               # 편심 막대
S0, D0, D1 = 11.1, 18.8, 28.8                     # 편심 바퀴 뒷면, 원판 뒷면·앞면
H0, H1, HH = 19.0, 25.0, 27.6                     # 손잡이 뒷면, 속(머리·캠·테두리) 앞면 = 덮개 원판 뒷면, 덮개 원판 앞면
PIN_TOP = 23.8                                    # 팔 핀 끝
CAP0, CAP_T = D1 + 0.3, 3.2                       # 굴대 빗장
SLOT0, SLOT1, HEAD_TOP = D1, CAP0 + CAP_T, D1 + 5.6
EG_K, EG_O = 0.8, 0.9                             # 귀와 통 사이 틈: 기울 때 귀보다 구멍이 먼저 버팀
SK_BACK, SK_C, SK_HK, SK_AN, SK_ST, SK_HAN = -8.0, 45, 45, 15, 15, 30
AN_TOP, SP_TOP, ST0, HB0 = 4.2, 10.4, 11.4, 20.0
TIP = 60.0
KNOB_R, KNOB_TOP = 4.75, 55.2                       # 굵은 손잡이 통(돌림 꼬치에 끼움): 바깥 반지름, 앞끝(꼬치 끝은 속에 2 mm 숨음)

# ═════════════════ 치수 ═════════════════
CLR, GCLR = 0.15, 0.15                             # 도는 틈(한쪽), 갭과 핀 틈
CONE = 50.0
TUBE_R = 9.8
CAP_R, CAP_HW = 11.3, K.FIT_D / 2 + 2.15
SLOT_HW = CAP_HW + 0.25
SHV_R = EC + TUBE_R + CLR + 2.2                   # 편심 바퀴
STRAP_W = 4.2
STR_R = SHV_R + CLR + STRAP_W                     # 막대 고리 바깥
FL_R = SHV_R + 2.6                                # 편심 원판 턱(고리가 앞으로 못 나옴)
CR, DISC_R = 29.9, 27.4                           # 돌림 꼬치 자리(축에서), 원판 반지름(편심 바퀴와 가운데가 같은 둥근 판이라 막대 옆에 손가락이 낄 모서리가 안 생김)
PL_R, HOLE_R, HOLE_P = 32.0, 4.5, 11.6             # 받침판: 편심 둘레, 가벼운 구멍(가는 손가락도 못 들어가는 지름 9)과 그 간격
LOBE_X = 72.0
PL_CORNER, HOOK_R = ((42.0, 118.0), (53.0, 60.0)), 6.0   # 받침판 오른쪽 모서리들(위쪽 모서리는 안으로 물려 손잡이를 드는 내내 덮개 속), 걸개 둘레
RIM_R, RIM_IN = 24.0, 18.0                        # 편심 자리 턱
SHAFT_R, HUB_R, END_R, NECK = 5.0, 9.5, 9.0, 11.0  # 팔: 굴대, 통, 끝 원판, 목 반폭
SP_HW, SP_A = K.SKEWER_D / 2 + 0.4, 9.4           # 팔 멈춤 꼬치가 지나는 둥근 홈의 반폭과 팔이 돌 수 있는 각(한쪽)
PIN_R = 4.0
POCK = 1.0                                        # 팔이 들어앉는 자리와 팔 사이 틈
WALL_D, CHAM = 4.2, 1.5                           # 갭 벽 깊이(핀 가운데에서), 갭 입구 비탈
BAR_HI, ROD_HI, GAB_HI = 0.12 * SC, 9.4, 11.9    # 막대 윗면: 오른쪽 끝, 왼쪽, 갭 위(살을 두껍게)
KX, KY = 22.5, 5.0                                # 손잡이 받침(갭 가운데 기준)
KP_R, KB_R = 5.0, 6.8                             # 받침 핀, 그 둘레
JAW_GAP = 0.5                                     # 쉬는 자리에서 캠과 핀 사이
JD0 = KY - PIN_R - JAW_GAP
S_END = 8.7                                       # 캠이 핀을 누르며 막대를 드는 높이
HEAD_R = 18.6
ST_R, ST_HW = 13.0, K.SKEWER_D / 2 + 0.25         # 멈춤 꼬치 자리, 둥근 홈 반폭
PSI_MAX, TURN_IN = 88.0, 16.0
ST_A = -4.0                                       # 멈춤 꼬치 방향(받침에서, 막대 기준)
HEAD_U = 12.8                                     # 머리 위쪽 반지름(걸었을 때 팔 굴대와 안 닿게 깎음)
LH, GAM = 51.0, 35.0 * DEG                        # 받침 ~ 걸개 홈, 걸개 팔이 손잡이 막대에서 벌어진 각
GRIP, H_END, BAR_HW = 62.0, 58.0, 6.8             # 손으로 드는 자리, 손잡이 끝(둥근 끝 가운데), 반폭
BIG_R, BIG_A = 59.0, (118.0, 198.0)                # 덮개 왼쪽의 큰 원: 반지름, 자리(손잡이에서 본 도)
LID_R, RIM_W = 46.5, 2.6                          # 손잡이의 둥근 덮개: 반지름, 테두리 벽. 막대와 팔이 엇갈리는 자리를 늘 덮음
SLAT_W, SLAT_RIB, SLAT_L, SLAT_A = 4.7, 2.1, 18.0, (95, 265)
SLAT_XY = (0.0, 3.4)                             # 살창 자리: 맞물렸을 때 핀과 갭이 가장 많이 보이게 맞춤
# 덮개 살창: 홈 폭(5 아래), 살, 홈 길이, 손잡이에서 본 자리(도)
ARM_X, ARM_W, HOOK_FL = 1.0, 15.4, 0.8              # 걸개 팔: 홈 너머 길이, 너비, 홈 입구가 끝 쪽으로 벌어진 만큼
HOOK_IN = 2.0                                     # 걸개 꼬치가 홈 안쪽으로 들어가는 깊이
EAR_OUT, EAR_W, KEY_ALLOW = 1.6, 5.0, 0.3 
KHUB_R = math.hypot(KP_R + EAR_OUT + KEY_ALLOW, EAR_W / 2 + KEY_ALLOW) + 2.1          # 손잡이 통 바깥
KEY_PSI, KEY_NU = -100.0, 90.0                    # 손잡이를 끼우는 각, 손잡이 열쇠 홈 방향
K_EAR = KEY_PSI + KEY_NU                          # 받침 핀 귀 방향(막대에서)
BETA_KEY = 50.0                                   # 팔을 끼우는 각(오른쪽 위로 기움)
O_EAR = BETA_KEY + 90.0                           # 팔 굴대 귀 방향(팔 열쇠 홈은 팔 반대쪽)

HAND, HOLD = 10.0, 50.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
PEG_LIM = 15.0 / 1.1
LOCK_NEED = 0.77
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
TOL_V = 0.01
Z_HAND = KNOB_TOP - FING_L / 2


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


def ear_top(z0):
    return z0 + EAR_OUT * math.tan(CONE * DEG) + 1.0


def ear(r_pin, ang, z0, x=0.0, y=0.0):
    """돌려 거는 귀(n145 와 같은 모양): 핀 끝에서 ang 방향으로 EAR_OUT 나온 혀, 밑면은 50도 비탈"""
    top = ear_top(z0)
    tn = math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(r_pin - 0.5, r_pin - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    tab = mf.Manifold.cube((r_pin + EAR_OUT, EAR_W, top - z0 + 2.0)).translate((0.0, -EAR_W / 2, z0 - 1.0))
    return (tab ^ cone).rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def ear_plan(r_pin, ang, c=(0.0, 0.0)):
    g = box(r_pin - 0.3, -EAR_W / 2, r_pin + EAR_OUT, EAR_W / 2)
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0)), *c)


def key_hole(r_pin, ang, c=(0.0, 0.0)):
    """핀이 도는 구멍 + 귀가 지나는 열쇠 홈(ang 방향)"""
    g = box(0.0, -(EAR_W / 2 + KEY_ALLOW), r_pin + EAR_OUT + KEY_ALLOW, EAR_W / 2 + KEY_ALLOW)
    g = unary_union([circ(r_pin + CLR), affinity.rotate(g, ang, origin=(0, 0))])
    return affinity.translate(g, *c)


# ═════════════════ 움직임 ═════════════════
def _meet(a, ra, b, rb, low=True):
    """두 원의 만나는 점(아래쪽)"""
    dx, dy = b[0] - a[0], b[1] - a[1]
    d = math.hypot(dx, dy)
    k = (ra * ra - rb * rb + d * d) / (2 * d)
    h = math.sqrt(ra * ra - k * k)
    ps = [(a[0] + (k * dx - s * h * dy) / d, a[1] + (k * dy + s * h * dx) / d) for s in (1, -1)]
    return min(ps, key=lambda p: p[1]) if low else max(ps, key=lambda p: p[1])


def ecc(phi):
    return C[0] + EC * math.cos(phi), C[1] + EC * math.sin(phi)


def _w2(p, ang, c):
    return c[0] + p[0] * math.cos(ang) - p[1] * math.sin(ang), c[1] + p[0] * math.sin(ang) + p[1] * math.cos(ang)


def state(phi, e, g, rho, psi, beta):
    """자세: phi 편심 각, G 갭 가운데, rho 막대 각, psi 손잡이 각(막대에서), beta 팔 각(라디안, 0 = 곧게 아래)"""
    return dict(phi=phi, E=e, G=g, rho=rho, psi=psi, beta=beta, K=_w2((KX, KY), rho, g), P=_w2((0.0, -LA), beta, O))


def engaged(phi):
    """맞물림: 갭이 핀을 묾(원본 pose187 의 armPin 과 같은 풀이)"""
    e = ecc(phi)
    p = _meet(e, LG, O, LA)
    return state(phi, e, p, math.atan2(p[1] - e[1], p[0] - e[0]), 0.0, math.atan2(p[1] - O[1], p[0] - O[0]) + math.pi / 2)


def raised(phi, kpt, psi, beta=0.0):
    """받침이 kpt 에 있는 자세"""
    e = ecc(phi)
    rho = math.atan2(kpt[1] - e[1], kpt[0] - e[0]) - math.atan2(KY, LG + KX)
    return state(phi, e, _w2((LG, 0.0), rho, e), rho, psi, beta)


def hung(phi):
    """손잡이를 걸개 꼬치에 건 자세: 팔은 제 무게로 곧게 늘어짐"""
    k = _meet(ecc(phi), math.hypot(LG + KX, KY), HK, LH)
    s = raised(phi, k, 0.0)
    return raised(phi, k, math.atan2(HK[1] - k[1], HK[0] - k[0]) - s["rho"] - GAM)


def lifting(phi, u):
    """손잡이를 드는 길: u 0~1 캠이 핀을 누름(팔은 그 자리), 1~2 손으로 더 들어 걸개 홈 입구로, 2~3 걸개에 내려놓음"""
    a, b = engaged(phi), hung(phi)
    if u <= 1.0:
        psi = (S_END + JAW_GAP) / KX * u
        s = max(0.0, KX * psi - JAW_GAP)
        e = a["E"]
        rho = math.asin((a["P"][1] + s - e[1]) / LG)
        return state(phi, e, _w2((LG, 0.0), rho, e), rho, psi, a["beta"])
    top = raised(phi, _meet(ecc(phi), math.hypot(LG + KX, KY), HK, LH - HOOK_IN), 0.0)
    r = math.hypot(LG + KX, KY)
    ang = lambda k: math.atan2(k[1] - a["E"][1], k[0] - a["E"][0])   # noqa: E731
    k0, k1, k2 = ang(lifting(phi, 1.0)["K"]), ang(top["K"]), ang(b["K"])
    q1 = math.atan2(HK[1] - top["K"][1], HK[0] - top["K"][0]) - top["rho"] - GAM
    at = lambda t: (a["E"][0] + r * math.cos(t), a["E"][1] + r * math.sin(t))   # noqa: E731
    if u <= 2.0:
        v, p1 = u - 1.0, lifting(phi, 1.0)["psi"]                       # 손잡이를 돌려 올려 걸개 바로 오른쪽을 지나는 각으로, 그대로 막대째 위로, 마지막에 홈으로 걸개를 물게 돌림
        w, z, y = min(1.0, v / 0.4), min(1.0, max(0.0, (v - 0.4) / 0.35)), max(0.0, (v - 0.75) / 0.25)
        q0 = q1 - TURN_IN * DEG
        return raised(phi, at(k0 + (k1 - k0) * (0.33 * min(1.0, 3.0 * w) + 0.67 * z)), p1 + (q0 - p1) * w + (q1 - q0) * y, a["beta"] * (1.0 - z))
    v = u - 2.0
    return raised(phi, at(k1 + (k2 - k1) * v), q1 + (b["psi"] - q1) * v)


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
def slot_plan():
    """굴대 통 빗장 홈의 단면(위아래, 앞뒤): 바닥에서 곧게, 그 위는 50도 비탈로 좁아져 빗장이 앞으로 못 나옴"""
    dy = (HEAD_TOP + 1.0 - SLOT1) / math.tan(CONE * DEG)
    return Polygon([(-SLOT_HW, SLOT0), (SLOT_HW, SLOT0), (SLOT_HW, SLOT1), (SLOT_HW - dy, HEAD_TOP + 1.0), (-SLOT_HW + dy, HEAD_TOP + 1.0), (-SLOT_HW, SLOT1)])


BAR_UP = SLOT1 + (SLOT_HW - CAP_HW) * math.tan(CONE * DEG) - (CAP0 + CAP_T)     # 빗장이 앞으로 노는 양
DISC_FWD = CAP0 + BAR_UP - D1                                                   # 편심 원판이 앞으로 노는 양


@lru_cache(None)
def base_plan():
    """받침판(조립 좌표): 편심 자리, 팔 굴대 자리, 걸개 꼬치 자리와 받침 꼬치 자리를 잇는 판. 움직이는 부품이 판 가장자리를 가로지르지 않게 넓힘(가장자리와 부품 사이에 손가락이 안 끼임). 작은 구멍은 무게만 덜어냄"""
    pegs = [K.hole(h) for h in H_ANCH]
    g = unary_union([circ(PL_R, C), circ(16.3, O), *(circ(9.0, p) for p in PL_CORNER), *(circ(8.0, p) for p in pegs)]).convex_hull
    lobe = circ(LID_R - 1.5, engaged(0.0)["K"])
    for a in range(10, 360, 10):
        lobe = lobe.intersection(circ(LID_R - 1.5, engaged(a * DEG)["K"]))
    g = g.union(lobe.intersection(box(30.0, 0.0, LOBE_X, 200.0)).buffer(-4.0).buffer(4.0)).buffer(3.0).buffer(-3.0)      # 막대 오른쪽 끝과 팔 자리를 받치는 자리. 맞물려 도는 내내 덮개 속이라 앞에서 손가락이 가장자리에 안 닿음
    g = g.union(LineString([HK, (HK[0], PL_CORNER[0][1])]).buffer(HOOK_R))                     # 걸린 손잡이는 걸개를 가운데로 도니 걸개 둘레가 둥글면 손잡이 옆 모서리가 늘 넓게 벌어짐
    keep = unary_union([circ(RIM_R + 2.0, C), circ(16.0, O), *(circ(9.8, p) for p in pegs), circ(7.5, HK), circ(7.5, SP), LineString([C, O, HK]).buffer(5.0), g.exterior.buffer(3.0)])
    hs = []
    for i in range(-14, 15):
        for k in range(-10, 11):
            p = (HOLE_P * (i + 0.5 * (k % 2)), 95.0 + HOLE_P * 0.866 * k)
            if circ(HOLE_R, p, 24).within(g) and not circ(HOLE_R, p, 24).intersects(keep):
                q = circ(HOLE_R, p, 24)
                if q.within(pocket_plan().buffer(-2.2)) or not q.intersects(pocket_plan().buffer(2.2)):
                    hs.append(q)
    return g.difference(unary_union(hs))


@lru_cache(None)
def pocket_plan():
    """받침판의 높은 바닥에서 팔이 들어앉는 자리: 팔이 끼우는 각에서 멈추는 각까지 쓸고 가는 자리에 틈을 더함"""
    a = Polygon(arm_plan().exterior)
    return unary_union([affinity.translate(affinity.rotate(a, float(b), origin=(0, 0)), *O) for b in np.arange(-ARM_STOP - 1.0, BETA_KEY + 2.0, 1.0)]).buffer(POCK).simplify(0.02)


@lru_cache(None)
def floor_plan():
    """받침판의 높은 바닥(앞면 B_TOP, 막대 뒷면 바로 뒤): 덮개와 막대가 지나가는 자리를 모두 채우고 팔이 흔들리는 자리만 팜. 덮개 테두리와 바닥 사이가 좁아 손가락이 덮개 뒤로 못 들어감"""
    ks = [s["K"] for a in range(0, 360, 30) for s in (engaged(a * DEG), hung(a * DEG), lifting(a * DEG, 1.0), lifting(a * DEG, 1.8))]
    zone = unary_union([circ(RIM_R, C)] + [circ(BIG_R + 3.0, k) for k in ks]).convex_hull                # 막대가 지나가는 길에 턱 모서리가 없게 편심 자리까지 이음
    return base_plan().intersection(zone).difference(unary_union([pocket_plan(), circ(RIM_IN, C), circ(10.0, HK)] + [circ(7.5, K.hole(h)) for h in H_ANCH])).buffer(-1.0).buffer(1.0).intersection(base_plan().buffer(-0.05)).simplify(0.01)


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, Z_BASE) + K.prism(floor_plan(), Z_BASE - 0.01, B_TOP)
    m = m + (_cyl(RIM_R, Z_BASE - 0.01, B_TOP, n=128) - _cyl(RIM_IN, Z_BASE - 1.0, B_TOP + 1.0, n=128)).translate((*C, 0.0))
    bar = K.prism(slot_plan(), -15.0, 15.0).rotate((90.0, 0.0, 90.0))
    m = m + (_cyl(TUBE_R, Z_BASE - 0.01, HEAD_TOP, 0, 0, 96) - bar).translate((*C, 0.0))
    m = m + _cyl(SHAFT_R, Z_BASE - 0.01, ear_top(AH + EG_O), *O, 96) + ear(SHAFT_R, O_EAR, AH + EG_O, *O)
    for h in (H_C, H_HOOK, H_STOP) + H_ANCH:
        m = m - _cyl(K.FIT_D / 2, -1.0, HEAD_TOP + 1, *K.hole(h), 32)
    return m


@lru_cache(None)
def cap_local():
    """굴대 빗장: 양 끝이 둥근 납작한 막대, 가운데에 꼬치 구멍"""
    g = circ(CAP_R).intersection(box(-CAP_R, -CAP_HW, CAP_R, CAP_HW))
    return K.prism(g, CAP0, CAP0 + CAP_T) - _cyl(K.FIT_D / 2, CAP0 - 1, CAP0 + CAP_T + 1, 0, 0, 48)


@lru_cache(None)
def crank_plan():
    return circ(DISC_R, (EC, 0.0), 160)


@lru_cache(None)
def crank_local():
    """편심 원판: 원점 = 축, 편심 바퀴 가운데가 +x 로 EC, 돌림 꼬치 구멍도 +x"""
    m = K.prism(crank_plan(), D0, D1) + _cyl(SHV_R, S0, D0 + 0.01, EC, 0.0, 160)
    m = m - _cyl(TUBE_R + CLR, S0 - 1, D1 + 1, n=96)
    f = K.FIT_D / 2
    return m - _cyl(f, HB0, D1 + 1, CR, 0.0, 32) - _cone(1.1, f, HB0 - (f - 1.1) * 1.2, HB0 + 0.01, CR, 0.0, 32) - _cyl(1.1, D0 - 1, HB0, CR, 0.0, 24)


@lru_cache(None)
def knob_local():
    """굵은 손잡이 통: 원점 = 돌림 꼬치 가운데, 원판 앞면에서 시작. 꼬치에 꼭 끼고 앞끝 구멍은 막혀 있지 않음(꼬치 끝이 2 mm 숨음)"""
    return _cyl(KNOB_R, D1 + 0.02, KNOB_TOP, n=96) - _cyl(K.FIT_D / 2, D1 - 1, KNOB_TOP + 1, n=48)


@lru_cache(None)
def arm_plan():
    g = unary_union([circ(NECK, n=96), circ(END_R, (0.0, -LA)), box(-NECK, -LA, NECK, 0.0)]).buffer(4.0).buffer(-4.0)
    q, a = math.dist(SP, O), math.degrees(math.atan2(SP[1] - O[1], SP[0] - O[0]))
    slot = LineString([(q * math.cos(t * DEG), q * math.sin(t * DEG)) for t in np.linspace(a - SP_A, a + SP_A, 30)]).buffer(SP_HW, 32)
    return g.difference(key_hole(SHAFT_R, 90.0)).difference(slot)


@lru_cache(None)
def arm_local():
    """팔: 원점 = 굴대, 핀이 -y. 핀은 막대와 손잡이 높이까지 앞으로"""
    kh = key_hole(SHAFT_R, 90.0)
    m = K.prism(arm_plan(), A0, A1) + K.prism(circ(HUB_R - 0.02).difference(kh.buffer(0.004)).intersection(box(-20.0, -SHAFT_R - CLR - 2.15, 20.0, 20.0)), A1 - 0.5, AH)      # 통 아래쪽은 걸린 막대가 지나가게 깎음
    m = m + K.prism(circ(HUB_R - 0.02).difference(circ(math.hypot(SHAFT_R + EAR_OUT, EAR_W / 2) + 0.35)).intersection(box(-20.0, -3.0, 20.0, 20.0)), AH - 0.5, AW)      # 귀 둘레 벽은 귀가 있는 위쪽만
    return m + _cyl(PIN_R, A1 - 0.01, PIN_TOP, 0.0, -LA, 64)


ARM_STOP = SP_A + (SP_HW - K.SKEWER_D / 2) / math.dist(SP, O) / DEG              # 핀이 빠진 팔이 멈춤 꼬치에 닿는 각(한쪽)
STP = (KX + ST_R * math.cos(ST_A * DEG), KY + ST_R * math.sin(ST_A * DEG))     # 멈춤 꼬치 구멍(막대에서)


@lru_cache(None)
def hub_way():
    """손잡이를 걸개까지 들 때 팔 통의 아래쪽이 막대 윗면에서 차지하는 자리(막대 좌표, 틈 0.35 더함). 갭과 받침 핀 사이의 두꺼운 살을 1~2 mm 팜"""
    tube, z = circ(HUB_R).intersection(box(-20.0, -SHAFT_R - CLR - 2.15, 20.0, 20.0)), []
    for a in range(0, 360, 10):
        for u in np.arange(1.4, 3.01, 0.05):
            s = lifting(a * DEG, float(u))
            z.append(affinity.rotate(affinity.translate(_at(tube, s["beta"], O), -s["G"][0], -s["G"][1]), -s["rho"], origin=(0, 0), use_radians=True))
    return unary_union(z).buffer(0.35).buffer(3.0).buffer(-3.0).simplify(0.02)


@lru_cache(None)
def rod_plan():
    """편심 막대: 원점 = 갭 가운데, 왼쪽 -LG 에 편심 고리. 갭은 아래로 열린 반원 홈(입구 비탈)"""
    w = PIN_R + GCLR
    x0 = -LG + STR_R - 1.5
    body = Polygon([(x0, -8.8), (-20.0, -WALL_D), (STP[0] - 1.0, -WALL_D), (STP[0] - 1.0, KY), (KX, KY + KB_R), (KX - 5.0, GAB_HI), (-22.0, GAB_HI), (-42.0, ROD_HI), (x0, 8.8)])
    ears = unary_union([circ(KB_R, (KX, KY)), circ(5.2, STP)]).convex_hull
    gab = unary_union([circ(w), box(-w, -20.0, w, 0.0), Polygon([(-w, -WALL_D + CHAM), (-w - CHAM - 1.0, -WALL_D - 1.0), (w + CHAM + 1.0, -WALL_D - 1.0), (w, -WALL_D + CHAM)])])
    win = K.stadium((-62.0, 0.5), (-34.0, 1.2), 0.044 * SC)
    g = unary_union([body, ears, circ(STR_R, (-LG, 0.0), 128)]).buffer(2.0).buffer(-2.0).difference(hub_way())
    return g.difference(gab).difference(circ(SHV_R + CLR, (-LG, 0.0), 160)).difference(win)


@lru_cache(None)
def rod_local():
    m = K.prism(rod_plan(), R0, R1) + _cyl(KP_R, R1 - 0.01, ear_top(HH + EG_K), KX, KY, 64) + ear(KP_R, K_EAR, HH + EG_K, KX, KY)
    return m - _cyl(K.FIT_D / 2, R0 - 1, R1 + 1, *STP, 32)


def jaw_pts(n=30):
    """캠 윤곽(손잡이에서 잰 점, 원점 = 받침): 손잡이를 psi 만큼 들 때 핀 윗점(늘 받침에서 왼쪽 KX)에 닿는 점을 이은 나선. 닿는 면이 늘 수평이라 핀을 곧게 아래로 누름(GLM 이 짠 함수, 법선으로 확인함)"""
    out = []
    for i in range(n + 1):
        q = (S_END + JAW_GAP) * i / n / KX
        x, y = -KX, -(JD0 + KX * q)
        out.append((x * math.cos(q) + y * math.sin(q), -x * math.sin(q) + y * math.cos(q)))
    return out


@lru_cache(None)
def lever_plan():
    """손잡이(원점 = 받침, 막대가 +x): 둥근 머리(왼쪽 아래는 핀 자리로 비움, 그 위가 캠), 멈춤 꼬치가 지나는 둥근 홈, 걸개 홈, 손잡이 막대"""
    sw = []
    for i in range(41):                                    # 핀이 지나가는 자리(손잡이에서 본)
        q = i / 40 * 1.1
        y = KX * min(q, (S_END + JAW_GAP) / KX)
        for ex, ey in ((0.0, 0.0), (4.0, 0.0), (9.0, 0.0), (0.0, 3.0), (0.0, 6.0), (0.0, 9.0), (0.0, 13.0)):      # 막대를 내려 갭이 핀을 덮을 때 지나는 자리까지
            sw.append(circ(PIN_R + 1.2, _w2((-KX - ex, -(KY + y + ey)), -q, (0.0, 0.0)), 24))
    head = circ(HEAD_R, n=128).difference(unary_union(sw).buffer(1.0).buffer(-1.0))
    head = unary_union([head.intersection(box(-30.0, -30.0, 30.0, BAR_HW)), circ(HEAD_U, n=128).intersection(box(-30.0, 3.0, 30.0, 30.0))])
    j = jaw_pts()
    jaw = Polygon([(-KX + 6.2, -JD0)] + j + [(j[-1][0] - 0.3, 2.2), (j[-1][0] + 1.0, 4.6), (-KX + 2.0, 6.0), (-6.0, 6.0)])
    return _lever_cuts(unary_union([head, jaw, _arms()]).buffer(1.5).buffer(-1.5))


def _arms():
    """손으로 드는 막대(오른쪽)와 걸개 홈이 있는 짧은 팔(GAM 만큼 위로 벌어짐)"""
    bar = unary_union([circ(9.4, (10.0, 0.0)), circ(BAR_HW, (H_END, 0.0))]).convex_hull
    return bar.union(affinity.rotate(K.stadium((0.0, 0.0), (LH + ARM_X, 0.0), ARM_W), GAM, origin=(0, 0), use_radians=True))


def _lever_cuts(g):
    """걸개 홈, 멈춤 꼬치의 둥근 홈, 열쇠 홈을 뺌"""
    r = K.SKEWER_D / 2 + 0.3
    hook = unary_union([K.stadium((LH - HOOK_IN, 0.0), (LH, 0.0), 2 * r), Polygon([(LH - HOOK_IN - r - 0.3, 0.0), (LH - HOOK_IN + r, 0.0), (LH - HOOK_IN + r, 4.0), (LH - HOOK_IN + r + HOOK_FL, 12.0), (LH - HOOK_IN + r + HOOK_FL + 2.5, 22.0), (LH - HOOK_IN - r + 0.5, 22.0), (LH - HOOK_IN - r - 2.2, 15.0), (LH - HOOK_IN - r - 2.2, 12.0), (LH - HOOK_IN - r - 0.3, 2.0)])])
    hook = affinity.rotate(hook, GAM, origin=(0, 0), use_radians=True)
    a1 = ST_A - (ST_HW - K.SKEWER_D / 2) / ST_R / DEG
    slot = LineString([(ST_R * math.cos(t * DEG), ST_R * math.sin(t * DEG)) for t in np.linspace(ST_A - PSI_MAX, a1, 60)]).buffer(ST_HW, 32)
    return g.difference(hook).difference(slot).difference(key_hole(KP_R, KEY_NU))


@lru_cache(None)
def lid_plan():
    """손잡이의 둥근 덮개(앞에서 본 손잡이 전체 모양): 받침을 가운데로 한 둥근 판이라 손잡이가 돌아도 가장자리가 그대로"""
    end = affinity.rotate(circ(ARM_W / 2, (LH + ARM_X, 0.0)), GAM, origin=(0, 0), use_radians=True)       # 걸개 팔 끝까지 볼록하게 이음: 혀끝이 걸개 꼬치 옆을 스치며 손가락을 무는 자리가 없어짐
    pk = []                                                                # 캠으로 막대를 다 들었을 때 덮개 가장자리와 걸개 꼬치 사이가 손가락 눌린 지름보다 넓게 남도록 살짝 팜
    for a in range(0, 360, 10):
        s = lifting(a * DEG, 1.0)
        t, x, y = s["rho"] + s["psi"], HK[0] - s["K"][0], HK[1] - s["K"][1]
        pk.append(circ(SQUEEZE + K.SKEWER_D / 2 + 1.3, (math.cos(t) * x + math.sin(t) * y, -math.sin(t) * x + math.cos(t) * y)))
    g = unary_union([lid_disc(), end]).convex_hull.difference(unary_union(pk)).union(lid_disc())
    return _lever_cuts(g.union(_arms()).buffer(4.0).buffer(-4.0).simplify(0.01))


@lru_cache(None)
def lid_disc():
    """덮개 원판: 받침을 가운데로 한 원 둘을 이은 볼록한 판. 막대가 지나가는 왼쪽은 큰 원이라 손잡이가 돌아도 막대 위 가장자리가 그대로이고, 걸었을 때 팔 자리까지 덮음"""
    big = Polygon([(BIG_R * math.cos(t * DEG), BIG_R * math.sin(t * DEG)) for t in np.arange(BIG_A[0], BIG_A[1] + 0.1, 1.0)] + [(0.0, 0.0)])
    return unary_union([circ(LID_R, n=160), big]).convex_hull


@lru_cache(None)
def slats():
    """덮개의 살창(손잡이 좌표): 폭 SLAT_W 인 짧은 홈들. 갭이 핀을 물고 놓는 모습이 앞에서 보이고 손가락은 못 들어감"""
    reg = lid_disc().buffer(-RIM_W - 1.2).difference(lever_plan().buffer(0.8)).intersection(Polygon([(0.0, 0.0)] + [(80.0 * math.cos(t * DEG), 80.0 * math.sin(t * DEG)) for t in range(SLAT_A[0], SLAT_A[1] + 1, 5)]))
    out, ph, pw = [], SLAT_W + SLAT_RIB, SLAT_L + SLAT_RIB
    for i in range(-8, 9):
        for k in range(-5, 5):
            x, y = (k + 0.5 * (i % 2)) * pw + SLAT_XY[0], i * ph + SLAT_XY[1]
            q = K.stadium((x + SLAT_W / 2, y), (x + SLAT_L - SLAT_W / 2, y), SLAT_W).intersection(reg).buffer(-1.4).buffer(1.4)
            out += [g for g in getattr(q, "geoms", [q]) if g.area > 14.0]
    return unary_union(out)


@lru_cache(None)
def lever_local():
    """덮개 원판 뒤에 머리·캠·손잡이 막대와 테두리 벽. 테두리 벽이 막대 앞면 가까이까지 내려와 손가락이 덮개 뒤로 못 들어감"""
    lid = lid_plan()
    wall = Polygon(lid.exterior).difference(Polygon(lid.exterior).buffer(-RIM_W)).intersection(lid)
    return K.prism(unary_union([lever_plan().intersection(lid), wall]), H0, H1) + K.prism(lid.difference(slats()), H1 - 0.01, HH)


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_C, H_HOOK, H_STOP) + H_ANCH:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}
STATIC = ("받침판", "굴대 꼬치", "굴대 빗장", "걸개 꼬치", "팔 멈춤 꼬치", "뒤판", "바닥판") + tuple(PEG_NAMES.values())


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "굴대 꼬치": _sk(*C, SK_BACK, SK_BACK + SK_C), "걸개 꼬치": _sk(*HK, SK_BACK, SK_BACK + SK_HK)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), AN_TOP - SK_AN, AN_TOP)
    d["팔 멈춤 꼬치"] = _sk(*SP, SP_TOP - SK_AN, SP_TOP)
    d["굴대 빗장"] = cap_local().translate((*C, 0.0))
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def movers(s):
    h = _w2((CR, 0.0), s["phi"], C)
    st = _w2(STP, s["rho"], s["G"])
    return {"팔": _place(arm_local(), s["beta"] / DEG, *O), "편심 막대": _place(rod_local(), s["rho"] / DEG, *s["G"]),
            "손잡이": _place(lever_local(), (s["rho"] + s["psi"]) / DEG, *s["K"]), "멈춤 꼬치": _sk(*st, ST0, ST0 + SK_ST),
            "편심 원판": _place(crank_local(), s["phi"] / DEG, *C), "돌림 꼬치": _sk(*h, HB0, HB0 + SK_HAN), "손잡이 통": knob_local().translate((*h, 0.0))}


def all_solids(s):
    d = movers(s)
    d.update(statics())
    return d


@lru_cache(None)
def _still(p, q):
    return hit(statics()[p], statics()[q])


def overlaps(d):
    worst, who = 0.0, ""
    st = statics()
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"}:                  # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
            continue
        v = _still(p, q) if d[p] is st.get(p) and d[q] is st.get(q) else hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


# ═════════════════ 힘(모든 접촉에 같은 마찰) ═════════════════
RJ = dict(O=SHAFT_R + CLR, P=PIN_R + GCLR, S=SHV_R + CLR, T=TUBE_R + CLR, K=KP_R + CLR)
Z_RD, Z_LV, Z_HB = (R0 + R1) / 2, (H0 + H1) / 2, (H0 + HH) / 2
RHO_P = 1.24e-3                                   # 출력 재료(꽉 찼다고 봄) 그램/세제곱 mm
N_F = 360
LITE = 0.5                                        # 벽 4겹(1.7 mm)·속 15퍼센트로 뽑은 막대와 손잡이의 무게 비율(막대 단면에서 셈한 0.55 보다 작게)


@lru_cache(None)
def masses():
    """(이름 → (무게 뉴턴, 무게중심)), 속이 꽉 찼다고 봄. 막대·손잡이는 갭 가운데 기준(쉬는 자리), 팔은 굴대 기준"""
    out = {}
    for n, m in (("팔", arm_local()), ("막대", rod_local()), ("손잡이", lever_local())):
        t = K.to_mesh(m)
        out[n] = (float(t.volume) * RHO_P * 9.81e-3, np.array(t.center_mass[:2]))
    out["손잡이"] = (out["손잡이"][0], out["손잡이"][1] + np.array([KX, KY]))
    out["멈춤 꼬치"] = (math.pi * K.SKEWER_D ** 2 / 4 * SK_ST * 0.7e-3 * 9.81e-3, np.array(STP))
    return out


def rod_force(phi, mu, q, dr=1):
    """막대가 팔을 미는 힘(뉴턴). 핀에 움직임을 막는 짐 q. 팔 굴대와 핀의 마찰을 모두 막는 쪽으로"""
    s = engaged(phi)
    lev = LA * abs(math.cos(s["rho"] - s["beta"]))                      # 막대 방향 힘이 팔을 돌리는 팔 길이
    den = lev - mu * (RJ["P"] + RJ["O"])
    return q * (LA + mu * RJ["O"]) / den if den > 0 else math.inf


def crank_torque(phi, mu, F):
    """막대 힘 F 일 때 편심을 돌리는 돌림힘"""
    s = engaged(phi)
    return F * (EC * abs(math.sin(phi - s["rho"])) + mu * (RJ["S"] + RJ["T"]))


@lru_cache(None)
def drive_torque():
    return {mu: max(crank_torque(i * DEG, mu, rod_force(i * DEG, mu, 1.0)) for i in range(N_F)) for mu in (0.2, 0.3, 0.5, 0.77)}


@lru_cache(None)
def arm_lock():
    """막대가 팔을 밀 때 잠기기 시작하는 마찰 계수(한 바퀴 가운데 가장 작은 값)"""
    return min(LA * abs(math.cos(s["rho"] - s["beta"])) / (RJ["P"] + RJ["O"]) for s in (engaged(i * DEG) for i in range(N_F)))


def side_lock(z, deg=0.0, way="앞뒤"):
    """돌림 꼬치를 높이 z 에서 한쪽으로만 밀 때 잠기기 시작하는 마찰 계수. 미는 방향이 도는 방향에서 deg 만큼 앞뒤 또는 안팎으로 비스듬할 때도.
    옆 힘이 원판을 기울이면 받침판 턱과 빗장이 짝으로 받고 그 마찰은 기울이는 힘 곱하기 마찰(n157 과 같은 셈). 굴대 통 옆면과, 앞뒤로 미는 몫이 턱에서 만드는 마찰을 더함"""
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    h = z - D1
    tilt = math.hypot(c * h, s * CR) if way == "앞뒤" else math.hypot(c, s) * h
    side = c if way == "앞뒤" else 1.0
    return CR * c / (tilt + side * RJ["T"] + (s * RIM_R if way == "앞뒤" else 0.0))


Z_NEAR = D1 + 0.5 + FING_L / 2


@lru_cache(None)
def side_locks():
    f = lambda z: min(side_lock(z), side_lock(z, 15.0), side_lock(z, 15.0, "안팎"))   # noqa: E731
    return dict(near=f(Z_NEAR), tip=side_lock(Z_HAND), tip15=f(Z_HAND))


# ── 갭이 핀을 물고 있나 ──
@lru_cache(None)
def climb():
    """핀이 갭 벽에서 구르며 막대를 밀어 올릴 수 있는 가장 큰 높이(두 방향). 막대가 핀을 미는 벽에서 핀 겉면이 위로 가는 동안은 미끄럼 없이 따라 올라간다고(가장 나쁜 쪽) 보고, 아래로 가면 갭 천장이 핀에 앉음"""
    worst, n = 0.0, 2880
    for dr in (1, -1):
        up = 0.0
        prev = engaged(0.0)
        for i in range(1, 2 * n + 1):
            s = engaged(dr * 2 * math.pi * i / n)
            right = s["P"][0] > prev["P"][0]                            # 팔이 오른쪽으로 가면 갭 왼쪽 벽이 핀 왼쪽을 밂
            w = (s["beta"] - prev["beta"]) - (s["rho"] - prev["rho"])    # 막대에서 본 핀의 돎
            v = -w * PIN_R if right else w * PIN_R                       # 닿은 자리에서 핀 겉면이 위로 가는 양
            up = max(0.0, up + v)
            worst = max(worst, up)
            prev = s
    return worst


@lru_cache(None)
def seat(rps=2.0):
    """1초에 rps 바퀴로 돌릴 때 갭이 핀을 누르는 가장 작은 힘과, 팔이 스스로(무게와 기세로) 갭 벽을 미는 가장 큰 힘에 마찰 0.77 을 곱한 값(막대를 들려는 힘). 뉴턴.
    돌려줌 (1초 rps 바퀴·마찰 0.77 에서 내리는 돌림힘 ÷ 막는 돌림힘, 누르는 힘, 들려는 힘, 마찰 0.5 에서 천천히 돌릴 때 무게가 고리 마찰의 몇 배)"""
    out = []
    for fr in (1.0, LITE):                                              # 막대와 손잡이를 꽉 채웠을 때와 가볍게(벽 4겹, 속 15퍼센트) 뽑았을 때. 팔은 늘 꽉 찬 것으로(센 쪽)
        m = masses()
        w = 2 * math.pi * rps
        acc = EC * w * w / 1000.0                                      # 막대의 어느 점도 이보다 빨리 빨라지지 않음(편심 쪽이 가장 큼)
        W = {k: m[k][0] * (1.0 if "꼬치" in k else fr) for k in ("막대", "손잡이", "멈춤 꼬치")}
        Mo = sum(W[k] * (m[k][1][0] + LG) for k in W)
        tot = sum(W.values())
        wa, ca = m["팔"]
        amp = max(abs(engaged(i * DEG)["beta"]) for i in range(N_F))
        aa = amp * w * w * 1.15                                         # 팔의 각가속도(크랭크가 짧아 생기는 몫을 넉넉히)
        push = wa * abs(ca[1]) / LA * (math.sin(amp) + aa * LA / 9810.0)
        side = tot * (1 + acc / 9.81) + push
        out.append((Mo * (1 - acc / 9.81) / (0.77 * (RJ["S"] * side + push * LG)), (Mo * (1 - acc / 9.81) - 0.77 * RJ["S"] * side) / LG, 0.77 * push, Mo / (0.5 * RJ["S"] * tot)))
    return tuple(min(q[k] for q in out) if k != 2 else max(q[k] for q in out) for k in range(4))


# ── 손잡이로 막대 들기 ──
def lift_case(phi, u, mu, deg=0.0, side=1, weight=True):
    """캠이 핀을 누르며 막대를 드는 한 순간의 평형(미끄러지는 중, 모든 접촉 같은 마찰). 캠이 핀을 1 뉴턴으로 누를 때 막대를 들 수 있는 남는 돌림힘(편심 둘레, 뉴턴밀리미터)과 손 힘.
    핀은 캠 마찰로 오른쪽으로 끌리고 팔이 기운 만큼 가운데로 밀림. 그 옆 힘을 갭 벽이 받고 벽의 마찰이 막대를 붙잡음. deg = 손 힘이 비스듬한 각, side = 팔 굴대 마찰의 쪽"""
    s = lifting(phi, u)
    b, d = s["beta"], s["K"][1] - s["P"][1] - PIN_R                     # 받침에서 닿는 곳까지 깊이
    Fw = 0.0
    for _ in range(60):
        fx, fy = mu + Fw, -1.0 + mu * abs(Fw)                         # 핀이 받는 힘
        R = math.hypot(fx, fy)
        # 굴대 둘레 돌림힘: LA (sin b fy + cos b fx) = side mu r R
        Fw = (side * mu * RJ["O"] * R / LA - math.sin(b) * fy) / math.cos(b) - mu
    # 손잡이: 받침 둘레
    rk = 0.0
    H = 1.0
    for _ in range(60):
        H = (KX + mu * d + mu * RJ["K"] * rk) / (GRIP * math.cos(deg * DEG))
        a = s["psi"] + s["rho"] + math.pi / 2 + deg * DEG
        kx, ky = -mu + H * math.cos(a), 1.0 + H * math.sin(a)           # 받침 핀이 받는 힘
        rk = math.hypot(kx, ky)
    kx0, ky0 = s["K"][0] - s["E"][0], s["K"][1] - s["E"][1]
    px0, py0 = s["P"][0] - s["E"][0], s["P"][1] - s["E"][1]
    M = kx0 * ky - ky0 * kx + px0 * (-mu * abs(Fw)) - py0 * (-Fw)
    E = math.hypot(kx - Fw, ky - mu * abs(Fw))
    return M - mu * RJ["S"] * E, H


@lru_cache(None)
def lift_lock():
    """손잡이로 막대를 들 때 잠기기 시작하는 마찰 계수: 편심 24자세, 드는 길 9자리, 손 힘 -15·0·15도, 팔 굴대 마찰 두 쪽. (값, 편심 각), 그리고 막대 무게를 드는 손 힘(마찰 0.5·0.77)"""
    keys = [(p * 15 * DEG, u, dg, sd) for p in range(24) for u in np.linspace(0.06, 1.0, 9) for dg in (-15.0, 0.0, 15.0) for sd in (1, -1)]
    bad = lambda mu: next((k for k in keys if lift_case(k[0], k[1], mu, k[2], k[3])[0] <= 0), None)   # noqa: E731
    lo, hi = 0.0, 3.0
    for _ in range(9):
        q = (lo + hi) / 2
        lo, hi = (lo, q) if bad(q) else (q, hi)
    at = bad(hi)
    m = masses()
    Mo = sum(m[k][0] * (m[k][1][0] + LG) for k in ("막대", "손잡이", "멈춤 꼬치"))
    hand = {mu: max(h * Mo / a for a, h in (lift_case(k[0], k[1], mu, k[2], k[3]) for k in keys)) for mu in (0.3, 0.5, 0.77)}
    return lo, round(at[0] / DEG) if at else -1, hand


@lru_cache(None)
def hang_hold():
    """손잡이를 건 채 돌릴 때: (1초에 두 바퀴·마찰 0.77 에서 걸개를 내리누르는 돌림힘 ÷ 고리 마찰, 천천히·마찰 0.5 에서 같은 비, 걸개에 걸리는 가장 작은 힘(뉴턴),
    당기는 줄이 곧은 위에서 벗어나는 가장 큰 각(도), 마찰 0.77 로 더 비켜날 수 있는 각, 핀과 막대·손잡이 사이의 가장 작은 거리(늘어진 팔이 마찰 0.5 로 비켜 선 각까지, 멈춤 꼬치에 닿은 각까지), 빨라짐)"""
    m = masses()
    ks = [hung(2 * math.pi * i / 720)["K"] for i in range(720)]
    y = np.array([k[1] for k in ks])
    acc = float(np.abs(np.roll(y, 1) - 2 * y + np.roll(y, -1)).max()) / (2 * math.pi / 720) ** 2 * (4 * math.pi) ** 2 / 1000.0
    both = (acc + EC * (4 * math.pi) ** 2 / 1000.0) / 9.81
    res = []
    for fr in (1.0, LITE):
        W = {k: m[k][0] * (1.0 if "꼬치" in k else fr) for k in ("막대", "손잡이", "멈춤 꼬치")}
        Mo, tot = sum(W[k] * (m[k][1][0] + LG) for k in W), sum(W.values())
        fr_ = RJ["S"] * tot
        res.append((Mo * (1 - both) / (0.77 * fr_ * (1 + both)), Mo / (0.5 * fr_), (Mo * (1 - both) - 0.77 * fr_ * (1 + both)) / (LG + KX)))
    lean = max(abs(math.degrees(math.atan2(HK[0] - k[0], HK[1] - k[1]))) for k in ks)
    slip = math.degrees(math.asin(0.77 * (RJ["K"] + K.SKEWER_D / 2 + 0.3) / LH))
    rest = droop()[0.5]
    gaps = [min(_plan_gap(i, b) for i in range(0, 360, 10) for b in bs) for bs in ((0.0, rest, -rest), (ARM_STOP, -ARM_STOP))]
    return *(min(q[k] for q in res) for k in range(3)), lean, slip, *gaps, acc


@lru_cache(None)
def droop():
    """핀이 빠진 팔이 제 무게로 내려오다 굴대 마찰로 멈출 수 있는 각(도): 마찰 → 각"""
    r = abs(masses()["팔"][1][1])
    return {mu: math.degrees(math.asin(mu * RJ["O"] / math.hypot(r, 0.0))) for mu in (0.3, 0.5, 0.77)}


def _plan_gap(i, b=0.0):
    s = hung(i * DEG)
    pin = circ(PIN_R, _w2((0.0, -LA), b * DEG, O), 48)
    return min(pin.distance(_at(rod_plan(), s["rho"], s["G"])), pin.distance(_at(lever_plan(), s["rho"] + s["psi"], s["K"])))


def _at(g, ang, c):
    return affinity.translate(affinity.rotate(g, ang, origin=(0, 0), use_radians=True), *c)


# ═════════════════ 부러짐·꼬치 뽑힘 ═════════════════
def section_props(poly):
    """단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수). GLM 이 짠 함수(네모·원으로 대조해 씀)"""
    c = np.asarray(orient(poly).exterior.coords, dtype=float)
    x, y = c[:-1, 0], c[:-1, 1]
    xn, yn = c[1:, 0], c[1:, 1]
    cr = x * yn - xn * y
    area = cr.sum() / 2.0
    cy = ((y + yn) * cr).sum() / 6.0 / area
    ixx = ((y * y + y * yn + yn * yn) * cr).sum() / 12.0 - area * cy * cy
    return area, cy, ixx, ixx / (cy - y.min()), ixx / (y.max() - cy)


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


def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(라디안)만큼 기울임"""
    t = th / DEG
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((t, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def section_width(plan, c, r_off, ang_deg):
    """판 위 점 c 에서 ang_deg 쪽으로 r_off 떨어진 곳을 직각으로 자른 폭. GLM 이 짠 함수(검토해 줄여 씀)"""
    from shapely.geometry import LineString
    a = math.radians(ang_deg)
    p = Point(c[0] + r_off * math.cos(a), c[1] + r_off * math.sin(a))
    ux, uy = -math.sin(a) * 400.0, math.cos(a) * 400.0
    cut = LineString([(p.x - ux, p.y - uy), (p.x + ux, p.y + uy)]).intersection(plan)
    return next((g.length for g in getattr(cut, "geoms", (cut,)) if g.distance(p) < 1e-6), 0.0)



@lru_cache(None)
def loads():
    """힘이 큰 경우: 팔 끝을 손으로 HOLD 까지 붙잡은 채 돌림 꼬치를 손 10 뉴턴으로 억지로 돌림(마찰 0·0.2·0.3·0.5, 0.1도마다), 손잡이 끝을 10 뉴턴으로 들거나 누름"""
    F, T = 0.0, HAND * CR
    for mu in (0.0, 0.2, 0.3, 0.5):
        for i in range(0, 3600):
            f1 = rod_force(i * 0.1 * DEG, mu, HOLD)
            c = crank_torque(i * 0.1 * DEG, mu, 1.0)
            F = max(F, min(f1, T / c if c > 1e-9 else math.inf))
    return dict(F=F, N=HAND * GRIP / KX, S=HAND * GRIP / ST_R)


@lru_cache(None)
def pull_front():
    """막대나 손잡이를 앞으로 10 뉴턴으로 당길 때 편심 원판을 앞으로 미는 힘: 막대 고리 뒤쪽이 받침판 턱에, 앞쪽이 원판 턱에 닿아 지렛대가 됨(가장 나쁜 편심 각)"""
    best = 0.0
    for i in range(0, 360, 10):
        for s in (engaged(i * DEG), hung(i * DEG)):
            tip = _w2((GRIP, 0.0), s["rho"] + s["psi"], s["K"])
            for p in (tip, _w2((KX + 10.0, 0.0), s["rho"], s["G"])):
                L = math.dist(p, C)
                # 뒤는 받침판 턱(축에서 RIM_R), 앞은 원판 턱(편심 가운데에서 FL_R)
                u = ((p[0] - C[0]) / L, (p[1] - C[1]) / L)
                fr = FL_R + (s["E"][0] - C[0]) * u[0] + (s["E"][1] - C[1]) * u[1]
                best = max(best, HAND * (L + RIM_R) / (fr + RIM_R))
    return best


@lru_cache(None)
def bar_stress():
    """(굴대 통 끝 두 뿔 뿌리, 빗장 휨, 힘). 뿔은 한쪽이 힘을 다 받고, 비탈이 바깥으로 벌리는 몫까지 더함(n157 과 같은 셈)"""
    n1 = max(pull_front(), HAND * math.hypot((CR + RIM_R) / (RIM_R + CAP_HW), (Z_HAND - (S0 + D1) / 2) / (RIM_R + CAP_HW)))
    seg = circ(TUBE_R).intersection(box(-20.0, SLOT_HW, 20.0, 20.0))
    ar, cy, _, wl, _ = section_props(seg)
    horn = n1 / ar + n1 * (math.tan(CONE * DEG) * (CAP0 + CAP_T + BAR_UP - SLOT0) + cy - CAP_HW) / wl
    xe = math.sqrt(TUBE_R ** 2 - SLOT_HW ** 2)
    m = n1 * (CAP_R - xe)
    solid, holed = 2 * CAP_HW * CAP_T ** 2 / 6, (2 * CAP_HW - K.FIT_D) * CAP_T ** 2 / 6
    return horn, max(m / solid, m * TUBE_R / (xe + TUBE_R) / holed), n1


def _cutw(plan, x, y0=None):
    """평면 모양을 세로로 자른 폭들(이어진 살마다) — y0 을 주면 그 높이를 지나는 살만"""
    c = LineString([(x, -60.0), (x, 60.0)]).intersection(plan)
    gs = list(getattr(c, "geoms", (c,)))
    return [g.length for g in gs if g.length > 0.01 and (y0 is None or g.bounds[1] <= y0 <= g.bounds[3])]


@lru_cache(None)
def hook_lines():
    """걸개 홈 옆 살(걸린 손잡이를 10 뉴턴으로 당길 때 홈의 막힌 쪽 살이 휨): 자르는 줄 묶음을 -0.5~0.5 mm 까지 0.05 씩 옮겨 가며 잰 (가장 작은 값, 가장 큰 값). 힘을 나르는 살은 홈의 막힌 쪽(y 가 -5 인 곳을 지나는 살) 하나"""
    hk = affinity.rotate(lever_plan(), -GAM, origin=(0, 0), use_radians=True)
    f = lambda d: max(HAND * (LH - x + 4.0) / ((H1 - H0) * w * w / 6) for x in np.arange(LH - HOOK_IN - 3.0, LH + 3.0, 0.5) + d for w in _cutw(hk, x, -5.0))   # noqa: E731
    v = [float(f(d)) for d in np.arange(-0.5, 0.501, 0.05)]
    return min(v), max(v)


@lru_cache(None)
def stress_rows():
    ld, fit = loads(), K.FIT_D
    F, N, S = ld["F"], ld["N"], ld["S"]
    mh = HAND * (Z_HAND - Z_BASE)
    pf = pull_front()
    ear_s = lambda n: n * EAR_OUT / (EAR_W * (EAR_OUT * math.tan(CONE * DEG) + 1.0) ** 2 / 6)   # noqa: E731
    # 손잡이 막대: 멈춤 꼬치 홈 옆과 머리 끝에서 직각으로 자름. 홈이 있으면 가장 큰 살만 셈
    lev = 0.0
    lidless = unary_union([lever_plan().intersection(box(0.0, -99.0, 99.0, KB_R + 1.0))])       # 걸개 팔과 덮개는 빼고 막대만
    for x in np.arange(6.0, H_END, 0.5):
        for w in [max(_cutw(lidless, x) or [99.0])]:
            lev = max(lev, HAND * (GRIP - x) / ((H1 - H0) * w * w / 6))
    hook = hook_lines()[1]
    jaw = 0.0
    for x in np.arange(-16.5, -10.0, 0.5):
        w = max(_cutw(lever_plan(), x) or [99.0])
        jaw = max(jaw, N * (17.5 + x + 1.0) / ((H1 - H0) * w * w / 6))
    # 막대: 갭 위 살과 창 옆. 캠을 누르는 힘이 받침과 핀 사이에서 휘고, 손 10 뉴턴이 끝에서 휨
    ws = [(x, sum(_cutw(rod_plan(), x))) for x in np.arange(-LG + STR_R, KX, 0.5)]
    rod = 0.0
    for x, w in ws:
        M = HAND * (KX + GRIP - x) if x > 0 else HAND * (KX + GRIP) * (LG + x) / LG
        one = max(_cutw(rod_plan(), x))                              # 창이 있으면 한쪽 살만 셈(모자란 쪽)
        rod = max(rod, M / ((R1 - R0) * one * one / 6) + F / ((R1 - R0) * w))
    x0 = -LG + STR_R                                   # 고리에서 나오는 곳부터 받침까지: 끝을 앞으로 당길 때
    fwd = max(HAND * (KX + GRIP - x) / (sum(_cutw(rod_plan(), x)) * (R1 - R0) ** 2 / 6) for x in np.arange(x0, KX, 0.5))
    ap, neck = arm_plan(), 0.0
    for y in np.arange(HUB_R, LA - PIN_R, 0.5):                         # 팔 목을 가로로 자름(멈춤 꼬치 홈은 뺀 살)
        cut = LineString([(-40.0, -y), (40.0, -y)]).intersection(ap)
        gs = [g.bounds for g in getattr(cut, "geoms", (cut,)) if g.length > 0.01]
        ii, ww, xm = sum((b[2] ** 3 - b[0] ** 3) / 3 for b in gs), sum(b[2] - b[0] for b in gs), max(abs(q) for b in gs for q in (b[0], b[2]))
        zm = (A0 + A1) / 2
        neck = max(neck, F * (LA - y) * xm / ((A1 - A0) * ii) + max(F * (Z_RD - zm), N * (Z_LV - zm), HAND * (LA + END_R - y)) / (ww * (A1 - A0) ** 2 / 6))
    pb = base_plan()
    wb = min(section_width(pb, O, SHAFT_R, a) for a in (0, 90, 180, 270))
    return [
        ("편심 굴대 통 뿌리", (F * (Z_RD - Z_BASE) + mh) / _w(2 * TUBE_R, fit), LIM_X),
        ("편심 바퀴와 원판 사이", F / (math.pi * (SHV_R ** 2 - (TUBE_R + CLR) ** 2)) + F * (D0 - Z_RD) / (math.pi * SHV_R ** 3 / 4 * 0.5), LIM_X),
        ("팔 핀 뿌리(막대가 밂)", F * (Z_RD - A1) / _w(2 * PIN_R), LIM_X),
        ("팔 핀 뿌리(캠이 누름)", N * (Z_LV - A1) / _w(2 * PIN_R), LIM_X),
        ("팔 굴대 뿌리", max(F * (Z_RD - Z_BASE), N * (Z_LV - Z_BASE), HAND * (LA + END_R)) / _w(2 * SHAFT_R), LIM_X),
        ("손잡이 받침 핀 뿌리", max((N + HAND) * (Z_LV - R1), HAND * (GRIP + 4.0), (S + HAND) * (Z_LV - R1)) / _w(2 * KP_R), LIM_X),
        ("팔 굴대 귀(앞으로 10 뉴턴, 기울이는 힘은 구멍이 먼저 받음)", ear_s(HAND), LIM_X),
        ("받침 핀 귀", ear_s(HAND), LIM_X),
        ("굴대 통 끝 빗장 홈 뿔", bar_stress()[0], LIM_X),
        ("굴대 빗장 휨", bar_stress()[1], LIM_P),
        ("손잡이 막대", lev, LIM_P),
        ("캠 턱", jaw, LIM_P),
        ("편심 막대", rod, LIM_P),
        ("편심 막대를 앞으로 당겨 휨", fwd, LIM_P),
        ("막대 고리(당김, 굽은 벽이라 2.5배)", 2.5 * F / (2 * STRAP_W * (R1 - R0)), LIM_P),
        ("팔 목", neck, LIM_P),
        ("걸개 홈 옆 살", hook, LIM_P),
        ("팔 멈춤 꼬치(핀이 빠진 팔 끝을 옆으로 밂)", HAND * (LA + END_R) / math.dist(SP, O) * ((A0 + SP_TOP) / 2 - Z_BASE) / _w(K.SKEWER_D), LIM_SK),
        ("원판(돌림 꼬치 둘레)", HAND * (Z_HAND - (HB0 + D1) / 2) / (2 * (DISC_R + EC - CR - fit / 2) * (D1 - D0) ** 2 / 6), LIM_P),
        ("원판 턱을 막대 고리가 앞으로 밂", pf * (FL_R - SHV_R) / (12.0 * (D1 - D0) ** 2 / 6), LIM_P),
        ("받침판(팔 굴대 둘레)", max(F * (Z_RD - Z_BASE), N * (Z_LV - Z_BASE)) / (wb * Z_BASE ** 2 / 6), LIM_P),
        ("받침판(편심 자리 둘레)", (F * (Z_RD - Z_BASE) + mh) / (2 * RIM_R * Z_BASE ** 2 / 6), LIM_P),
        ("돌림 꼬치", HAND * (Z_HAND - D1) / _w(K.SKEWER_D), LIM_SK),
        ("멈춤 꼬치", S * (Z_LV - R1) / _w(K.SKEWER_D), LIM_SK),
        ("걸개 꼬치", HAND * (Z_LV - Z_BASE) / _w(K.SKEWER_D), LIM_SK),
    ]


@lru_cache(None)
def anchor_pull():
    """꼬치 하나가 받는 뽑는 힘(n134 의 셈): 손 10 뉴턴은 비스듬한 쪽까지 26 방향, 편심 12 자세"""
    plan = base_plan().simplify(0.2)
    pegs = [K.hole(h) for h in (H_C, H_HOOK, H_STOP) + H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"돌림 꼬치만": 0.0, "팔을 붙잡고 돌림": 0.0, "손잡이": 0.0, "팔 끝": 0.0}
    for k in range(12):
        s, h = engaged(k * 30 * DEG), hung(k * 30 * DEG)
        hp = (*_w2((CR, 0.0), s["phi"], C), Z_HAND)
        for dv in dirs:
            fh = tuple(HAND * x for x in dv)
            out["돌림 꼬치만"] = max(out["돌림 꼬치만"], peg_pull_multi(plan, pegs, [(hp, fh)])[0])
            for sg in (1, -1):
                out["팔을 붙잡고 돌림"] = max(out["팔을 붙잡고 돌림"], peg_pull_multi(plan, pegs, [(hp, fh), ((*s["P"], A1), (sg * HOLD, 0.0, 0.0))])[0])
            for q in (s, h):
                t = _w2((GRIP, 0.0), q["rho"] + q["psi"], q["K"])
                out["손잡이"] = max(out["손잡이"], peg_pull_multi(plan, pegs, [((*t, H1), fh)])[0])
            out["팔 끝"] = max(out["팔 끝"], peg_pull_multi(plan, pegs, [((*s["P"], PIN_TOP), fh)])[0])
    return out


# ═════════════════ 손가락·끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    """(가장 가까운 거리, 무엇) — 돌림 꼬치 끝을 감싼 손가락(맞물림·건 자세 한 바퀴), 손잡이 끝을 아래에서 드는 손가락과 옆에서 미는 손가락(손잡이 뒷면 높이부터 앞으로)"""
    best = {"돌림 꼬치": (1e9, ""), "손잡이": (1e9, "")}

    def look(key, f, d, skip):
        for k, m in d.items():
            if k in skip:
                continue
            g = float(f.min_gap(m, 40.0))
            if g < best[key][0]:
                best[key] = (g, k)
    tip = KNOB_TOP
    for a in range(0, 360, 15):
        for s in (engaged(a * DEG), hung(a * DEG)):
            look("돌림 꼬치", _cyl(FING_D / 2, tip - FING_L, tip, *_w2((CR, 0.0), s["phi"], C), 48), all_solids(s), ("돌림 꼬치", "손잡이 통", "편심 원판"))      # 원판은 손잡이 통이 서 있는 바닥(n172 와 같음)
    for a in range(0, 360, 60):
        for u in (0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0):
            s = lifting(a * DEG, u)
            for sg in (1, -1):
                p = _w2((GRIP, sg * (BAR_HW + FING_D / 2)), s["rho"] + s["psi"], s["K"])
                look("손잡이", _cyl(FING_D / 2, H0, H0 + FING_L, *p, 48), all_solids(s), ("손잡이",))
    return best


# 손가락 끼임 공통 셈법(scratch/pinch/pinch_ref.py 를 그대로 옮김): 손가락을 지름 16 에서 12 까지 눌러 넣는 동안의 정역학
#   P * (dn + m*dt) = 손 10 N * ds,  m = max(0.2, tan(벌어진 각 / 2)),  손가락은 눌릴수록 굳음 P = F * x**2, x = (16 - 눌린 지름) / 4
#   F = min_{16 → 12} 손 10 N * ds / (x**2 * (dn + m*dt)).  두 면이 90도 넘게 벌어지면 뺌. 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈
SQUEEZE, MU_MIN, STIFF, OPEN_MAX = 12.0, 0.2, 2.0, 90.0
FINE = 0.1                                   # 좁은 자리를 다시 볼 때의 점 간격


@lru_cache(200)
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


CELL = 0.5                                   # 거리 표의 칸


@lru_cache(None)
def field(g):
    """거리 표(윤곽 → 칸마다 거리, 왼쪽 아래, 윤곽을 재기 좋게 다듬은 것). 자세마다 새로 만들지 않고 부품마다 한 번. 가장 가까운 칸의 값은 참값과 0.36 안이라 0 에서 먼 곳의 부호만 정하고, 값은 늘 윤곽에서 바로 잼"""
    x0, y0, x1, y1 = g.bounds
    x0, y0 = x0 - 10.0, y0 - 10.0
    nx, ny = int((x1 + 10.0 - x0) / CELL) + 2, int((y1 + 10.0 - y0) / CELL) + 2
    shapely.prepare(g)
    X, Y = np.meshgrid(x0 + CELL * np.arange(nx), y0 + CELL * np.arange(ny))
    t = np.full((ny + 2, nx + 2), 10.0, np.float32)                   # 표 밖은 10 넘게 떨어짐
    t[1:-1, 1:-1] = shapely.distance(shapely.points(X.ravel(), Y.ravel()), g).reshape(ny, nx)
    return t, x0 - CELL, y0 - CELL, g


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, fing=FING_D):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록
    돌려줌 {(가, 나): dict(F 누르는 힘, rate 옛 셈(틈 빠르기), arm 팔 길이 셈, at (자세, 방향), pt 점, ang 벌어진 각, path 길)}
    참조 함수와 같은 셈. 빠르게 하려고 자세마다 윤곽을 새로 만드는 대신 점을 부품 좌표로 옮겨 재고, 0 에서 먼 곳은 거리 표로 거름"""
    A, C = {}, {}
    for gr in {v[0] for v in bodies.values()}:
        t = [place(gr, k) for k in range(n)]
        A[gr], C[gr] = np.array([v[0] for v in t], float), np.array([v[1] for v in t], float)
    E, mv, F0, grp = {}, {}, {}, {nm: v[0] for nm, v in bodies.items()}
    for nm, (gr, g, _) in bodies.items():
        g = g.simplify(0.01)
        F0[nm], E[nm] = field(g), rim(g, fine)
        far = max(math.hypot(*q) for q in shapely.get_coordinates(g)) + 8.0
        mv[nm] = np.abs((np.roll(A[gr], -1) - A[gr] + math.pi) % (2 * math.pi) - math.pi) * far + np.linalg.norm(np.roll(C[gr], -1, axis=0) - C[gr], axis=1)

    def home(b, k, q):
        """k 자세에서 앞에서 본 점 q → 몸 b 의 좌표"""
        a, r = A[grp[b]][k], q - C[grp[b]][k]
        co, si = np.cos(a), np.sin(a)
        return np.stack([co * r[..., 0] + si * r[..., 1], co * r[..., 1] - si * r[..., 0]], -1)

    def dist(q, b, k):
        return shapely.distance(shapely.points(home(b, k, q)), F0[b][3])

    def near(q, b, k, lim):
        """q 에서 몸 b(k 자세)까지가 lim 보다 가까운가(표로 거르고 애매한 것만 잼)"""
        t, x0, y0, _ = F0[b]
        p = home(b, k, q)
        d = t[np.clip(((p[:, 1] - y0) / CELL + 0.5).astype(int), 0, t.shape[0] - 1), np.clip(((p[:, 0] - x0) / CELL + 0.5).astype(int), 0, t.shape[1] - 1)]
        out, w = d < lim, np.nonzero(np.abs(d - lim) <= 0.36)[0]
        if len(w):
            out[w] = shapely.distance(shapely.points(p[w]), F0[b][3]) < lim
        return out

    def at(nm, k, j, d):
        """k 자세에서 둘레 점 j 의 바깥쪽 d 만큼 떨어진 자리"""
        a, c = A[grp[nm]][k], C[grp[nm]][k]
        q = E[nm][0][j] + np.asarray(d, float)[..., None] * E[nm][1][j]
        co, si = np.cos(a), np.sin(a)
        return np.stack([co * q[..., 0] - si * q[..., 1] + c[..., 0], si * q[..., 0] + co * q[..., 1] + c[..., 1]], -1)

    def carry(nm, k, k2, q):
        """몸 nm 에 붙은 점 q 가 k → k2 에서 가는 자리"""
        g = grp[nm]
        co, si, r = np.cos(A[g][k2] - A[g][k]), np.sin(A[g][k2] - A[g][k]), q - C[g][k]
        return np.stack([co * r[:, 0] - si * r[:, 1], si * r[:, 0] + co * r[:, 1]], 1) + C[g][k2]

    def closing(a, b, k, k2, j, d):
        """지름 d 로 눌린 채 가 에 붙어 있는 손가락에 k → k2 에서 나 의 면이 (다가온 거리, 스친 거리), 두 면이 벌어진 각의 cos"""
        c = at(a, k, j, d / 2)
        q = shapely.get_coordinates(shapely.shortest_line(shapely.points(home(b, k, c)), F0[b][3]))[1::2]
        co, si = np.cos(A[grp[b]][k]), np.sin(A[grp[b]][k])
        q = np.stack([co * q[:, 0] - si * q[:, 1], si * q[:, 0] + co * q[:, 1]], 1) + C[grp[b]][k]
        u = (q - c) / np.maximum(np.linalg.norm(q - c, axis=1), 1e-9)[:, None]
        rel = carry(b, k, k2, q) - carry(a, k, k2, q)
        cs = np.clip(((c - at(a, k, j, 0 * d)) * u).sum(1) / (d / 2), -1.0, 1.0)
        return d / 2 - dist(at(a, k2, j, d / 2), b, k2), np.linalg.norm(rel - (rel * u).sum(1)[:, None] * u, axis=1), cs
    fric = lambda cs: np.maximum(mu, np.sqrt((1 - cs) / np.maximum(1 + cs, 1e-9)))   # noqa: E731  tan(벌어진 각 / 2)
    half, stride, out = squeeze / 2, max(1, round(step / fine)), {}

    def slack(a, b, J, cum):
        """자세마다 지름 12 손가락을 점 J 에 댔을 때 남는 틈: 부호는 모두 맞고, 값은 부호가 바뀌는 이웃 자세에서 바로 잰 것(다른 곳은 표의 값). 0 에 이르는 점이 없으면 None"""
        S = int(np.clip(4.0 * n / max(cum[-1], 1e-9), 1, 12))             # 성기게 훑는 간격: 두 몸이 4 mm 쯤 가까워질 수 있는 동안
        kc, cl, (t, x0, y0, g) = np.arange(0, n, S), E[a][0][J] + half * E[a][1][J], F0[b]
        th, dc = A[grp[a]] - A[grp[b]], C[grp[a]] - C[grp[b]]
        cb, sb = np.cos(A[grp[b]]), np.sin(A[grp[b]])
        co, si, tx, ty = np.cos(th), np.sin(th), cb * dc[:, 0] + sb * dc[:, 1], cb * dc[:, 1] - sb * dc[:, 0]

        def table(k, j):
            x, y = np.outer(co[k], cl[j, 0]) - np.outer(si[k], cl[j, 1]) + tx[k][:, None], np.outer(si[k], cl[j, 0]) + np.outer(co[k], cl[j, 1]) + ty[k][:, None]
            return t[np.clip(((y - y0) / CELL + 0.5).astype(np.int32), 0, t.shape[0] - 1), np.clip(((x - x0) / CELL + 0.5).astype(np.int32), 0, t.shape[1] - 1)] - half
        c = table(kc, np.arange(len(J)))
        if c.min() > 4.0 and cum[-1] < 1e-9:
            return None
        jj = np.nonzero((np.abs(c) <= (cum[np.minimum(kc + S, n)] - cum[kc])[:, None] + 0.37).any(axis=0))[0]      # 나머지는 내내 한쪽
        f = np.repeat(c, S, axis=0)[:n].astype(float)
        if len(jj):
            v = np.concatenate([table(np.arange(i, min(i + 128, n)), jj) for i in range(0, n, 128)]).astype(float)
            meas = lambda k, j: shapely.distance(shapely.points(co[k] * cl[jj[j], 0] - si[k] * cl[jj[j], 1] + tx[k], si[k] * cl[jj[j], 0] + co[k] * cl[jj[j], 1] + ty[k]), g) - half   # noqa: E731
            sure = np.abs(v) > 0.37
            k, j = np.nonzero(~sure)
            v[k, j] = meas(k, j)
            turn = (v <= 0) != np.roll(v <= 0, -1, axis=0)
            k, j = np.nonzero((turn | np.roll(turn, 1, axis=0)) & sure)
            v[k, j] = meas(k, j)
            f[:, jj] = v
        return f if (f <= 0).any() else None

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
                w, vn, ang = HAND * ds[k if dr == 1 else k - 1], np.maximum(f[k, j] - nx[k, j], 1e-9), np.degrees(np.arccos(cs))
                q = ang <= open_max
                cand.append(np.stack([w / (vn + fric(cs) * vt), k, j, np.full(len(k), dr), w / vn, w / np.hypot(vn, vt), ang], 1)[q])
        hits, cand = [], np.concatenate(cand) if cand else np.zeros((0, 7))
        cand = cand[cand[:, 0] > rec["F"]]                        # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
        if not len(cand):
            return hits
        cand = cand[np.lexsort(cand[:, 3::-1].T)[::-1]]
        ks, js = cand[:, 1].astype(int), cand[:, 2].astype(int)
        mid, by = at(a, ks, J[js], np.full(len(ks), half)), np.zeros((len(ks), len(obs)), bool)
        for i, o in enumerate(obs):                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
            if first and o != a and frozenset((a, o)) not in skip:
                by[:, i] = near(mid, o, ks, half - 0.3)
        end, bare = len(cand), np.nonzero(~by.any(axis=1))[0]
        for i in bare:
            if i >= end:
                break
            v, k, j, dr, rate, arm, ang = cand[i].tolist()
            k, j, dr = int(k), int(j), int(dr)
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), fing / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                w = np.nonzero(got)[0]
                if not len(w):
                    break
                got[w] = ~near(p16[w], o, back[w], fing / 2 - (0.0 if o == b else 0.3))
            if not got.any():
                continue                                          # 지름 16 손가락이 들어간 적이 없음
            back = back[:int(np.argmax(got)) + 1]                 # 마지막으로 들어갈 수 있던 자세부터
            jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), fing)
            for _ in range(12):                                   # 자세마다 손가락이 눌려 있는 지름
                m = (lo + hi) / 2
                ok = dist(at(a, back, jj, m / 2), b, back) >= m / 2 - 1e-7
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
                end = min(end, max(int(i) + 1, int((cand[:, 0] > F).sum())))
        if audit is not None:
            for i in np.nonzero(by[:end].any(axis=1))[0]:
                v, k, j, dr, _, _, ang = cand[i].tolist()
                audit.append((a, b, [obs[q] for q in np.nonzero(by[i])[0]], int(k), J[int(j)], int(dr), v, ang))
        return hits
    for a, b in itertools.permutations(bodies, 2):
        if bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
            continue
        cum, m, ring = np.concatenate([[0.0], np.cumsum(mv[a] + mv[b])]), len(E[a][0]), E[a][2]
        rec = out.setdefault(tuple(sorted((a, b))), dict(F=0.0, rate=0.0, armmax=0.0))
        J = np.arange(0, m, stride)
        f = slack(a, b, J, cum)
        if f is None:
            continue
        hits = look(a, b, J, f, rec)
        # 닫히는 점과 안 닫히는 점의 경계, 그리고 가장 센 자리 둘레는 0.1 mm 마다 다시
        shut = (f <= 0).any(axis=0)
        edge = np.nonzero(shut != np.roll(shut, -1))[0]
        J2 = {(J[i] + t) % m for i in edge for t in range(stride + 1)} | {(J[i] + t) % m for i in hits[-3:] for t in range(-stride, stride + 1)}
        if len(J2) and stride > 1:
            J2 = np.array(sorted(J2))
            f = slack(a, b, J2, cum)
            if f is not None:
                look(a, b, J2, f, rec)
    return {k: v for k, v in out.items() if v["F"] > 0}


def _fill(g):
    """작은 구멍(지름 9: 손가락이 못 들어감)은 메운 것으로 봄. 팔 자리는 그대로 둠"""
    f = lambda q: Polygon(q.exterior, [h for h in q.interiors if Polygon(h).area > 100.0])   # noqa: E731
    return unary_union([f(q) for q in getattr(g, "geoms", [g])])


@lru_cache(None)
def nip_bodies():
    """앞에서 손가락이 들어갈 때 만나는 것 모두: 이름 → (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이)"""
    skr = K.SKEWER_D / 2
    return {"팔": ("arm", arm_plan(), A1), "팔 통": ("arm", circ(HUB_R, (0.0, 0.0)), AW), "팔 핀": ("arm", circ(PIN_R, (0.0, -LA)), PIN_TOP),
            "편심 막대": ("rod", rod_plan(), R1), "받침 핀": ("rod", circ(KP_R + EAR_OUT, (KX, KY)), ear_top(HH + EG_K)), "멈춤 꼬치": ("rod", circ(skr, STP), ST0 + SK_ST),
            "손잡이": ("han", lid_plan(), HH), "편심 원판": ("disc", crank_plan(), D1), "손잡이 통": ("disc", circ(KNOB_R, (CR, 0.0)), KNOB_TOP),
            "굴대": ("fix", circ(CAP_R, C), HEAD_TOP), "팔 굴대": ("fix", circ(SHAFT_R + EAR_OUT, O), ear_top(AH + EG_O)), "걸개 꼬치": ("fix", circ(skr, HK), SK_BACK + SK_HK), "팔 멈춤 꼬치": ("fix", circ(skr, SP), SP_TOP),
            "받침판": ("fix", Polygon(base_plan().exterior), Z_BASE), "편심 자리 턱": ("fix", circ(RIM_R, C), B_TOP), "받침판 높은 바닥": ("fix", _fill(floor_plan()), B_TOP), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 70.0)}


def _where(kd, s):
    return {"arm": (s["beta"], O), "rod": (s["rho"], s["G"]), "han": (s["rho"] + s["psi"], s["K"]), "disc": (s["phi"], C), "fix": (0.0, (0.0, 0.0))}[kd]


def crank_runs(fine=1.0):
    """편심을 손으로 돌림(맞물림, 걺): 0.25도마다"""
    n = int(1440 * fine)
    return [("맞물려 돌림", [engaged(2 * math.pi * k / n) for k in range(n)], True), ("걸고 돌림", [hung(2 * math.pi * k / n) for k in range(n)], True)]


def hand_runs(a, fine=1.0):
    """편심이 a 도에 서 있을 때 손이 하는 움직임: [(이름, 자세들, 돌아오나)]. 손잡이로 캠을 누름, 막대를 손으로 들고 내림(손잡이 각 여섯), 손잡이만 손으로 돌림(막대 높이 셋), 핀이 빠진 팔을 손으로 흔듦"""
    p = a * DEG
    lo, hi, e, r0 = lifting(p, 1.0), raised(p, _meet(ecc(p), math.hypot(LG + KX, KY), HK, LH - HOOK_IN), 0.0), ecc(p), engaged(p)["rho"]
    put = lambda rho, psi: state(p, e, _w2((LG, 0.0), rho, e), rho, psi, 0.0)   # noqa: E731
    out = [(f"손잡이로 막대를 듦(편심 {a:g}도)", [lifting(p, float(u)) for u in np.linspace(0.0, 1.0, int(120 * fine))], False)]
    for psi in (0.0, lo["psi"], 30 * DEG, 45 * DEG, 60 * DEG, PSI_MAX * DEG):
        out.append((f"막대를 들고 내림(편심 {a:g}도, 손잡이 {psi / DEG:.0f}도)", [put(float(r), psi) for r in np.linspace(lo["rho"] if psi else r0, hi["rho"] + 2 * DEG, int(160 * fine))], False))
    for r in (lo["rho"], (lo["rho"] + hi["rho"]) / 2, hi["rho"]):
        out.append((f"손잡이를 돌림(편심 {a:g}도)", [put(r, float(q)) for q in np.linspace(0.0, PSI_MAX * DEG, int(352 * fine))], False))
    h = hung(p)
    out.append((f"팔을 흔듦(걺, 편심 {a:g}도)", [dict(h, beta=float(b), P=_w2((0.0, -LA), float(b), O)) for b in np.linspace(-ARM_STOP * DEG, ARM_STOP * DEG, int(120 * fine))], False))
    return out


def nip_runs(every=45, fine=1.0):
    return crank_runs(fine / 2) + [r for a in range(0, 360, every) for r in hand_runs(a, fine)]


def hand_way(ss):
    """이웃 자세로 가는 동안 손 대는 자리(돌림 꼬치, 손잡이 끝, 팔 끝) 가운데 가장 멀리 간 거리 = 어느 몸을 10 뉴턴으로 밀든 가장 센 쪽"""
    out = []
    for f in (lambda s: _w2((CR, 0.0), s["phi"], C), lambda s: _w2((H_END + BAR_HW, 0.0), s["rho"] + s["psi"], s["K"]), lambda s: _w2((0.0, -LA - END_R), s["beta"], O)):
        q = np.array([f(s) for s in ss])
        out.append(np.linalg.norm(np.roll(q, -1, axis=0) - q, axis=1))
    return np.max(out, axis=0)


SCAN_FINE, SCAN_PARTS, NEAR_PARTS = 0.3, 6, 3      # 훑을 때 자세 수의 배율, 나눠 맡기는 몫


def _nip(runs, bod, thin, step):
    """움직임마다 끼임: ({짝: (힘, 움직임, 자리, 벌어진 각)}, 뺀 자리 수, 뺀 것 가운데 가장 센 것, [움직임마다 가장 센 힘])"""
    out, cnt, top, per = {}, 0, (0.0, ""), []
    for nm, ss, loop in runs:
        ds, au = hand_way(ss), []
        got = pinch_ref(bod, lambda kd, k, ss=ss: _where(kd, ss[k]), len(ss), lambda a, b, ds=ds: ds, step=step, cyclic=loop, audit=au, squeeze=7.5 if thin else SQUEEZE, fing=10.0 if thin else FING_D)
        per.append(max([v["F"] for v in got.values()] or [0.0]))
        for k, v in got.items():
            if v["F"] > out.get(k, (0.0,))[0]:
                out[k] = (v["F"], nm, v["pt"], v["ang"])
        cnt += len(au)
        t = max(au, key=lambda q: q[6], default=None)
        if t and t[6] > top[0]:
            top = (float(t[6]), f"{nm}, {t[0]}~{t[1]}, 덮은 것 {'·'.join(t[2])}")
    return out, cnt, top, per


def _grown(grow, tol=0.0):
    g = {k: (g, p.buffer(grow) if grow else p, z) for k, (g, p, z) in nip_bodies().items()}
    return {k: (g_, p.simplify(tol), z) for k, (g_, p, z) in g.items()} if tol else g


def pinch_crank(grow, thin, i):
    """편심을 손으로 돌릴 때(0.25도마다, 둘레 1 mm 마다). i: 0 맞물림, 1 걺"""
    return _nip([crank_runs()[i]], _grown(grow), thin, 1.0)


def pinch_scan(grow, thin, part):
    """손잡이·막대·팔을 손으로 움직일 때를 편심 SCAN_STEPS 도마다 훑음(자세와 둘레 점을 성기게: 고운 셈과 견주어 몇 퍼센트 안). 돌려줌 _nip 의 값에 더해 [(힘, 편심 각, 몇째 움직임)]"""
    out, cnt, top, per = {}, 0, (0.0, ""), []
    bod = _grown(grow, 0.04)
    for a in range(0, 360, int(os.environ.get("MM507_SCAN") or SCAN_STEPS[grow, thin]))[part::SCAN_PARTS]:
        o, c, t, p = _nip(hand_runs(a, SCAN_FINE), bod, thin, 2.0)
        cnt, top = cnt + c, max(top, t)
        per += [(f, a, i) for i, f in enumerate(p)]
        out = {k: max(out.get(k, (0.0,)), o.get(k, (0.0,)), key=lambda q: q[0]) for k in {*out, *o}}
    return out, cnt, top, per


def pinch_near(grow, thin, spots, part):
    """훑어서 가장 센 자리(편심 각, 몇째 움직임)의 둘레를 편심 0.25도마다 고운 셈으로"""
    runs = [hand_runs(a + 0.25 * i, 1.0)[k] for a, k in spots for i in range(-10, 11)]
    return _nip(runs[part::NEAR_PARTS], _grown(grow), thin, 1.0)


# ═════════════════ 부품·꼬치 ═════════════════
def crank_make():
    m = crank_local().rotate((180.0, 0.0, 0.0))
    return m.translate((0.0, 0.0, -m.bounding_box()[2]))


def _down(m):
    return m.translate((0.0, 0.0, -m.bounding_box()[2]))


PARTS = [
    dict(file="187-base.stl", label="받침판(편심 굴대 통, 팔 굴대와 귀 한 몸)", count=1, make=base_asm, pose="뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 귀와 홈의 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="187-arm.stl", label="팔(핀 한 몸)", count=1, make=lambda: _down(arm_local()), pose="뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
    dict(file="187-rod.stl", label="편심 막대(고리, 갭, 받침 핀과 귀 한 몸)", count=1, make=lambda: _down(rod_local()), pose="뒷면을 바닥에 놓고 받침 핀이 위로 서게 뽑아요"),
    dict(file="187-handle.stl", label="손잡이(둥근 덮개, 캠, 걸개 홈 한 몸)", count=1, make=lambda: _down(lever_local().rotate((180.0, 0.0, 0.0))), pose="넓고 평평한 앞면을 바닥에 놓고 캠이 위로 오게 뽑아요"),
    dict(file="187-disc.stl", label="편심 원판(편심 바퀴 한 몸)", count=1, make=crank_make, pose="넓은 앞면을 바닥에 놓고 편심 바퀴가 위로 오게 뽑아요"),
    dict(file="187-knob.stl", label="손잡이 통(돌림 꼬치에 끼우는 굵은 손잡이)", count=1, make=lambda: _down(knob_local()), pose="세워서 뽑아요. 테두리(브림)를 켜면 안 넘어져요"),
    dict(file="187-bar.stl", label="굴대 빗장(문빗장처럼 가로질러 원판을 막는 작은 막대)", count=1, make=lambda: _down(cap_local()), pose="납작하게 놓고 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="돌림 꼬치(편심 원판의 구멍 속 끝까지)", at=[]),
    dict(len=SK_C, count=1, use="굴대 꼬치(빗장과 굴대 통 속을 지나 뒤판에)", at=[H_C]),
    dict(len=SK_HK, count=1, use="걸개 꼬치(든 손잡이를 거는 못, 받침판을 지나 뒤판에)", at=[H_HOOK]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침판 꼬치(받침판을 지나 뒤판에)", at=list(H_ANCH)),
    dict(len=SK_AN, count=1, use="팔 멈춤 꼬치(팔의 둥근 홈과 받침판을 지나 뒤판에)", at=[H_STOP]),
    dict(len=SK_ST, count=1, use="멈춤 꼬치(손잡이의 둥근 홈을 지나 편심 막대 속 끝까지)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []
_n = {}
for _q in SKEWERS:
    _n[_q["len"]] = _n.get(_q["len"], 0) + _q["count"]
CUT_TXT = ", ".join(f"{k} mm {v}개" for k, v in sorted(_n.items(), reverse=True))

# ═════════════════ 움직임의 값 ═════════════════
_EN = [engaged(i * DEG) for i in range(360)]
_HU = [hung(i * DEG) for i in range(0, 360, 2)]
SWING = (max(s["beta"] for s in _EN) - min(s["beta"] for s in _EN)) / DEG
PIN_GO = max(s["P"][0] for s in _EN) - min(s["P"][0] for s in _EN)
HUNG_PSI = (min(s["psi"] for s in _HU) / DEG, max(s["psi"] for s in _HU) / DEG)
PHI_DOWN = 90.0                                   # 막대를 내릴 때 돌림 꼬치가 맨 위
PHI_ASM = 90.0
LASH_ARM = 2 * (GCLR + 3 * CLR) / LA / DEG        # 손잡이를 붙잡아도 팔이 노는 각(갭·팔 굴대·고리·굴대 통의 틈이 모두 모임)
LASH_CR = 2 * math.degrees(math.asin((GCLR + 3 * CLR) / EC))    # 팔을 붙잡을 때 원판이 헛도는 각(팔이 가장 빠른 자리)

GUIDE = dict(
    principle="편심은 축에서 가운데가 벗어난 둥근 바퀴예요. 편심을 돌리면 바퀴를 감싼 고리가 앞뒤로 밀렸다 당겨져요. 고리에 이어진 긴 막대가 편심 막대예요. "
              "막대에는 아래로 열린 홈이 있어요. 이 홈을 갭이라고 불러요. 갭이 팔 끝의 핀을 물고 있어서 막대가 오가면 팔이 흔들려요. "
              f"팔은 굴대(축이 되는 기둥)에 매달려 모두 {SWING:.0f}도쯤 흔들려요. "
              "막대 위에는 손잡이가 달려 있어요. 손잡이의 둥근 덮개 뒤에는 캠이 있어요. 캠은 돌면서 다른 것을 미는 굽은 모양이에요. 손잡이를 들면 캠이 핀을 아래로 눌러요. 핀은 내려갈 수 없으니 거꾸로 막대가 들려요. "
              "그러면 갭이 핀을 놓아요. 편심은 그대로 돌아도 팔은 멈춰요. 이렇게 이었다 뗐다 하는 장치를 분리 장치라고 해요. 바로 앞 번호 186을 조금 바꾼 것이에요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 고리는 쓰지 않아요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 굵은 굴대 통(원판이 끼워질 기둥)이 왼쪽에 오게 해요. {SK_HK} mm 꼬치를 위쪽 {H_HOOK} 구멍에 꽂아요. 뒤판 뒤로 2 mm 나오게 밀어요. 이 꼬치가 나중에 손잡이를 거는 걸개예요. "
        f"{SK_AN} mm 꼬치를 아래쪽 {H_ANCH[0]} 구멍에 꽂아요. 앞 끝이 받침판과 나란해질 때까지 밀어요.",
        "팔을 오른쪽 굴대에 끼워요. 굴대 끝에는 귀(작은 혀)가 있고 팔 구멍에는 열쇠 홈(귀가 지나는 좁은 홈)이 있어요. "
        "핀이 앞을 보게 하고, 팔 끝이 시계의 4시 쪽을 향하게 하면 귀가 홈을 지나요. 끝까지 민 다음 팔을 아래로 내려요. "
        f"{SK_AN} mm 꼬치를 팔의 둥근 홈으로 넣어 {H_STOP} 구멍에 꽂아요. 앞 끝이 팔보다 튀어나오지 않게 밀어요. 이제 팔은 조금씩만 흔들리고 빠지지 않아요.",
        "책상에서 편심 막대의 받침 핀에 손잡이를 끼워요. 손잡이 끝이 막대 아래쪽을 향하게 하면 귀가 홈을 지나요. 끝까지 민 다음 손잡이를 막대와 나란하게 돌려요. "
        f"{SK_ST} mm 꼬치를 손잡이의 둥근 홈으로 넣어 막대의 구멍 끝까지 밀어요. 이제 손잡이는 빠지지 않아요. 이 묶음을 그대로 판에 끼워요. 큰 고리는 굴대 통 둘레에 놓아요. 갭을 팔의 핀 위에 덮어요. 덮개의 홈 사이로도 보여요.",
        f"편심 원판을 끼워요. 바퀴는 막대 고리 속으로, 가운데 구멍은 굴대 통으로 들어가요. 굴대 빗장을 굴대 통 끝의 홈에 왼쪽에서 밀어 넣어요. 구멍이 가운데에 오면 {SK_C} mm 꼬치를 넣어 {H_C} 구멍에 꽂아요. "
        "꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. 이제 빗장도 원판도 막대도 빠지지 않아요.",
        f"{SK_HAN} mm 꼬치를 편심 원판의 구멍에 끝까지 밀어 넣어요. 그 꼬치에 손잡이 통을 끼우고 원판에 닿을 때까지 밀어요. 손잡이 통을 잡고 원판을 돌려요. 어느 쪽으로 돌려도 팔이 왼쪽 오른쪽으로 흔들려요.",
        "이제 팔을 떼어 봐요. 손잡이 끝을 위로 돌려 올려요. 막대가 들리면 그대로 위로 더 올려요. 걸개가 손잡이의 홈 옆에 오면 손잡이를 왼쪽으로 조금 돌려 걸고 살짝 내려놓아요. 원판을 돌려도 팔은 멈춰 있어요. "
        "다시 이으려면 손잡이를 살짝 들어 걸개에서 빼고 천천히 내려요. 갭이 핀 위에 안 앉으면 원판을 천천히 한 바퀴 돌려요. 팔이 멈춤 꼬치에 닿아 서면 갭이 핀을 찾아 내려앉아요. 손잡이를 끝까지 내리면 다시 이어져요.",
    ],
    ask=["손잡이를 들 때 캠은 핀을 어느 쪽으로 미나요? 그런데 왜 핀이 아니라 막대가 움직일까요?",
         "맞물린 채로 팔 끝을 손으로 밀어 보세요. 원판이 돌아가나요? 원판으로 팔을 흔들 때와 무엇이 다른가요?"],
    simplify=[
        f"편심이 벗어난 거리와 막대 길이와 팔 길이의 비율은 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 크기만 이 사이트의 다른 번호보다 {SC / 50:.2f}배쯤 키웠어요. 편심은 {EC:.1f} mm 벗어나 있고, 막대는 {LG:.0f} mm, 팔은 {LA:.0f} mm예요.",
        f"손잡이가 도는 받침을 핀에서 오른쪽으로 {KX:.1f} mm 떨어진 곳에 두었어요. 3D 설계에서는 3 mm쯤 떨어져 있어요. 멀리 두면 캠이 핀을 옆으로 밀지 않고 곧게 아래로 눌러서 뻑뻑해지지 않아요.",
        f"손잡이 머리를 반지름 {LID_R:.1f} mm의 둥근 덮개로 넓혔어요. 왼쪽은 반지름 {BIG_R:.0f} mm까지 더 넓어요. 오른쪽 위는 걸개 홈까지 이어져요. 책의 그림에서는 작은 혹이에요. 덮개가 막대와 팔이 엇갈리는 자리를 늘 덮어서 손가락이 끼지 않아요. 덮개에는 좁은 홈을 여러 줄 냈어요. 홈 사이로 갭이 핀을 물고 놓는 모습을 볼 수 있어요. 편심 원판도 같은 까닭으로 둥글게 했어요.",
        f"걸개 꼬치와 그것을 무는 짧은 팔을 더했어요. 책의 그림에는 든 손잡이를 붙잡아 두는 것이 안 보여요. 걸린 손잡이는 무게로 매달려 있어요. 손잡이는 {HUNG_PSI[0]:.0f}도에서 {HUNG_PSI[1]:.0f}도까지 들려요. 3D 설계에서는 46도예요.",
        f"편심 바퀴를 크게 했어요. 바퀴 속에 굵은 굴대 통이 지나가야 하기 때문이에요. 바퀴가 커져도 막대가 오가는 거리 {2 * EC:.1f} mm는 그대로예요.",
        "3D 설계에는 원판을 돌리는 손잡이가 없어요. 여기서는 원판에 손잡이 통을 달아 손으로 돌려요.",
        f"도는 자리마다 틈이 조금씩 있어요. 원판을 꽉 잡아도 팔은 {LASH_ARM:.0f}도쯤 놀아요. 원판의 방향을 바꾸면 {LASH_CR:.0f}도쯤 헛돌고 나서 팔이 움직여요.",
        "3D 설계에서는 막대를 떼면 팔이 흔들리던 왼쪽 끝자리에 서 있어요. 여기서는 팔이 제 무게로 가운데 가까이 내려와서 멈춰요. 굴대가 뻑뻑하면 조금 비스듬히 설 수 있어요.",
    ],
    note="일곱 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 굴대와 핀에는 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상, 채움(속을 채우는 비율) 40퍼센트 이상으로 해요. "
         "갭이 핀 위에 앉아 있는 것과 손잡이가 걸개에 매달려 있는 것과 팔이 늘어져 있는 것은 무게로 해요. 그래서 뒤판을 똑바로 세우고 써요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for a in range(0, 360, 15) for s in (engaged(a * DEG), hung(a * DEG)) for m in movers(s).values()] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


@lru_cache(None)
def kin_check():
    """(원본 pose187 과 핀 자리 차이, 실제 입체에서 잰 핀·갭·편심 자리 차이). 원본은 배율을 뺀 값으로 다시 풂"""
    d0 = d1 = 0.0
    for i in range(0, 360, 5):
        t = i * DEG
        e = (M_C[0] + M_E * math.cos(t), M_C[1] + M_E * math.sin(t))
        lo, hi = -0.6, 0.6                                              # 팔 각을 이분으로: 핀과 편심 사이가 막대 길이가 되는 자리
        f = lambda b, e=e: math.hypot(M_O[0] + M_LA * math.sin(b) - e[0], M_O[1] - M_LA * math.cos(b) - e[1]) - M_LG   # noqa: E731
        for _ in range(50):
            q = (lo + hi) / 2
            lo, hi = (q, hi) if f(q) < 0 else (lo, q)
        d0 = max(d0, abs(lo - engaged(t)["beta"]) * LA)
    for i in range(0, 360, 45):
        s = engaged(i * DEG)
        d = movers(s)
        cen = lambda g: max((q for q in getattr(g, "geoms", [g])), key=lambda q: q.area).centroid   # noqa: E731
        pin = cen(K.D.man_slice(d["팔"], PIN_TOP - 1.0))
        whl = Polygon(cen_poly(K.D.man_slice(d["편심 원판"], Z_RD)).exterior).centroid
        ring = Polygon(max(cen_poly(K.D.man_slice(d["편심 막대"], Z_RD)).interiors, key=lambda r: Polygon(r).area)).centroid
        d1 = max(d1, math.dist((pin.x, pin.y), s["P"]), math.dist((whl.x, whl.y), s["E"]), math.dist((ring.x, ring.y), s["E"]))
        d1 = max(d1, abs(math.dist((whl.x, whl.y), (pin.x, pin.y)) - LG))
    return d0, d1


def cen_poly(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


@lru_cache(None)
def nominal():
    """(가장 큰 겹침, 어디, 자세 수) — 맞물림 한 바퀴, 건 채 한 바퀴, 손잡이를 드는 길, 막대를 곧게 내려 다시 무는 길"""
    ps = [(f"맞물림 {a}도", engaged(a * DEG)) for a in range(0, 360, 20)] + [(f"걺 {a}도", hung(a * DEG)) for a in range(0, 360, 20)]
    ps += [(f"듦 {a}도 {u:.2f}", lifting(a * DEG, u)) for a in range(0, 360, 90) for u in np.arange(0.2, 3.0, 0.2)]
    p = PHI_DOWN * DEG
    r0, r1 = engaged(p)["rho"], raised(p, hung(p)["K"], 0.0)["rho"]
    for t in np.linspace(0.02, 1.0, 12):
        for psi in (0.0, 20 * DEG):
            if psi and (r1 - r0) * t * (LG + KX) < KX * (psi + (r1 - r0) * t) + 0.5:      # 캠이 핀에 얹혀 더 못 내려가는 자세는 뺌
                continue
            ps.append((f"내림 {t:.2f}", state(p, ecc(p), _w2((LG, 0.0), r0 + (r1 - r0) * t, ecc(p)), r0 + (r1 - r0) * t, psi, engaged(p)["beta"])))
    w, at = 0.0, ""
    for nm, s in ps:
        v, who = overlaps(all_solids(s))
        if v > w:
            w, at = v, f"{nm} {who}"
    return w, at, len(ps)


DZ = {"편심 원판": (S0 - B_TOP, DISC_FWD), "편심 막대": (R0 - B_TOP, D0 - R1), "팔": (A0 - Z_BASE, EG_O), "손잡이": (H0 - R1, EG_K)}


@lru_cache(None)
def play():
    """부품을 틈만큼 옮기고 기울인 실제 입체가 이웃을 파고들지 않는가: [(경우, 겹침, 누구)]"""
    out = []
    z = 0.95

    def test(nm, fn, poses):
        w, who = 0.0, ""
        for s in poses:
            d = all_solids(s)
            for k, m in fn(s, d).items():
                d[k] = m
            v, a = overlaps(d)
            if v > w:
                w, who = v, a
        out.append((nm, w, who))
    ps = [engaged(a * DEG) for a in (0, 90, 180)] + [hung(a * DEG) for a in (0, 90, 180)]
    up = lambda m, q: m.translate((0.0, 0.0, q))   # noqa: E731
    fz = DISC_FWD * z
    fwd = lambda d: {"편심 원판": up(d["편심 원판"], fz), "돌림 꼬치": up(d["돌림 꼬치"], fz), "손잡이 통": up(d["손잡이 통"], fz), "굴대 빗장": up(d["굴대 빗장"], BAR_UP * z)}   # noqa: E731
    test("원판이 앞으로", lambda s, d: fwd(d), ps)
    rf = (DISC_FWD + D0 - R1) * z
    grp = ("편심 막대", "손잡이", "멈춤 꼬치")
    test("원판과 막대가 앞으로", lambda s, d: {**fwd(d), **{k: up(d[k], rf) for k in grp}}, ps)
    test("막대가 뒤로", lambda s, d: {k: up(d[k], -(R0 - B_TOP) * z) for k in grp}, ps)
    test("손잡이가 앞으로", lambda s, d: {"손잡이": up(d["손잡이"], EG_K * z)}, ps)
    test("손잡이가 뒤로", lambda s, d: {"손잡이": up(d["손잡이"], -(H0 - R1) * z)}, ps)
    test("팔이 뒤로", lambda s, d: {"팔": up(d["팔"], -(A0 - Z_BASE) * z)}, ps)
    ta = 2 * CLR / (AH - A0) * z                                     # 팔 구멍이 굴대에서 기우는 각
    for sg, nm in ((1, "옆으로"), (-1, "반대로")):                      # 이때 막대도 핀에 밀려 고리 틈 안에서 0.2 mm 비켜남(고리와 굴대 통의 틈을 합치면 0.4)
        test(f"팔이 막대 힘으로 {nm} 기움", lambda s, d, sg=sg: {"팔": tilt_solid(d["팔"], sg * ta, 90.0 + s["beta"] / DEG, (*O, (A0 + AH) / 2)), **{k: d[k].translate((sg * CLR * z, 0.0, 0.0)) for k in grp}}, ps)
    for i, (dx, dy) in enumerate(((1, 0), (-1, 0), (0, 1), (0, -1))):
        q = CLR * z
        test("모두 틈만큼 " + ("오른쪽", "왼쪽", "위", "아래")[i], lambda s, d, dx=dx, dy=dy, q=q: {"편심 원판": d["편심 원판"].translate((dx * q, dy * q, 0)), "돌림 꼬치": d["돌림 꼬치"].translate((dx * q, dy * q, 0)), "손잡이 통": d["손잡이 통"].translate((dx * q, dy * q, 0)), "손잡이": d["손잡이"].translate((dx * q, dy * q, 0)), "팔": d["팔"].translate((-dx * q, -dy * q, 0))}, ps[3:])
    return out


@lru_cache(None)
def lash():
    """헛도는 양을 입체로 확인: 원판·막대를 한쪽으로 틈만큼 밀고 팔을 놀음 각의 0.95배·1.3배로 돌린 겹침(작은 값, 큰 값)"""
    lo, hi = 0.0, 99.0
    for a in (90, 270):
        for sg in (1, -1):
            for f, big in ((0.95, False), (1.35, True)):
                s = engaged(a * DEG)
                d = all_solids(s)
                q = f * CLR
                rod = d["편심 막대"].translate((sg * 2 * q, 0.0, 0.0))
                arm = _place(arm_local(), (s["beta"] + sg * f * LASH_ARM / 2 * DEG) / DEG, *O).translate((-sg * q, 0.0, 0.0))
                v = hit(rod, arm)
                lo, hi = (lo, min(hi, v)) if big else (max(lo, v), hi)
    return lo, hi


@lru_cache(None)
def keep_in():
    """안 빠지게 막는 것마다 입체를 옮겨 봄: [(이름, 안 걸려야 하는 만큼 옮긴 겹침, 더 옮긴 겹침의 가장 작은 값)]"""
    st = statics()
    up = lambda m, q: m.translate((0.0, 0.0, q))   # noqa: E731
    out = []
    ps = [engaged(a * DEG) for a in range(0, 360, 45)] + [hung(a * DEG) for a in range(0, 360, 45)]
    ds = [movers(s) for s in ps]
    bar = up(st["굴대 빗장"], BAR_UP)
    out.append(("편심 원판을 앞으로(빗장)", max(hit(up(d["편심 원판"], DISC_FWD - 0.05), bar) for d in ds), min(hit(up(d["편심 원판"], DISC_FWD + 0.4), bar) for d in ds)))
    out.append(("빗장을 앞으로(굴대 통 비탈 홈)", hit(up(st["굴대 빗장"], BAR_UP - 0.05), st["받침판"]), hit(up(st["굴대 빗장"], BAR_UP + 0.4), st["받침판"])))
    out.append(("빗장을 옆으로(굴대 꼬치)", hit(st["굴대 빗장"], st["굴대 꼬치"]), min(hit(st["굴대 빗장"].translate((q, 0, 0)), st["굴대 꼬치"]) for q in (1.0, -1.0))))
    out.append(("편심 막대를 앞으로(편심 원판)", max(hit(up(d["편심 막대"], D0 - R1 - 0.05), d["편심 원판"]) for d in ds), min(hit(up(d["편심 막대"], D0 - R1 + 0.4), d["편심 원판"]) for d in ds)))
    arms = [_place(arm_local(), b, *O) for b in range(-10, 11, 5)]
    out.append(("팔을 앞으로(굴대 귀)", max(hit(up(m, EG_O - 0.05), st["받침판"]) for m in arms), min(hit(up(m, EG_O + 0.8), st["받침판"]) for m in arms)))
    han = [_place(lever_local(), q, KX, KY) for q in range(0, int(PSI_MAX) + 1, 8)]
    out.append(("손잡이를 앞으로(받침 핀 귀)", max(hit(up(m, EG_K - 0.05), rod_local()) for m in han), min(hit(up(m, EG_K + 0.8), rod_local()) for m in han)))
    pk = _sk(*STP, ST0, ST0 + SK_ST)
    out.append(("손잡이를 더 들거나 내림(멈춤 꼬치)", max(hit(m, pk) for m in han), min(hit(_place(lever_local(), q, KX, KY), pk) for q in (-6.0, PSI_MAX + 6.0))))
    out.append(("팔을 끼우는 각까지 올림(팔 멈춤 꼬치)", max(hit(_place(arm_local(), q, *O), st["팔 멈춤 꼬치"]) for q in (-ARM_STOP + 0.3, 0.0, ARM_STOP - 0.3)), min(hit(_place(arm_local(), q, *O), st["팔 멈춤 꼬치"]) for q in (ARM_STOP + 3.0, -ARM_STOP - 3.0, BETA_KEY))))
    return out


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, out = statics(), []
    up = lambda m, q: m.translate((0.0, 0.0, q))   # noqa: E731
    most = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda ms, oth, h=30.0, dz=2.0: max(most(up(m, z), oth) for m in ms for z in np.arange(0.0, h + 0.01, dz))   # noqa: E731
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down([st["받침판"]], cur)))
    cur.append(st["받침판"])
    for n in PEG_NAMES.values():
        out.append((n, down([st[n]], cur, 24.0, 4.0)))
        cur.append(st[n])
    out.append(("걸개 꼬치", down([st["걸개 꼬치"]], cur, 44.0, 4.0)))
    cur.append(st["걸개 꼬치"])
    arm = lambda b: _place(arm_local(), b, *O)   # noqa: E731
    sw = max(most(up(arm(b), 0.2), cur) for b in np.arange(0.0, BETA_KEY + 0.1, 8.0))
    out.append(("팔", max(down([arm(BETA_KEY)], cur, 20.0, 1.0), sw)))
    out.append(("팔 멈춤 꼬치", down([st["팔 멈춤 꼬치"]], cur + [arm(0.0)], 24.0, 4.0)))
    cur.append(st["팔 멈춤 꼬치"])
    rod, lev = rod_local(), lambda q: _place(lever_local(), q, KX, KY)   # noqa: E731
    out.append(("손잡이", max(down([lev(KEY_PSI)], [rod], 16.0, 1.0), max(hit(up(lev(q), 0.2), rod) for q in np.arange(KEY_PSI, 0.1, 5.0)))))
    out.append(("멈춤 꼬치", down([_sk(*STP, ST0, ST0 + SK_ST)], [rod, lev(0.0)], 20.0)))
    s = engaged(PHI_ASM * DEG)
    d = movers(s)
    cur.append(d["팔"])
    g = [d[k] for k in ("편심 막대", "손잡이", "멈춤 꼬치")]
    out.append(("편심 막대", down(g, cur, 34.0, 1.5)))
    cur += g
    out.append(("편심 원판", down([d["편심 원판"]], cur, 26.0, 1.5)))
    cur.append(d["편심 원판"])
    out.append(("굴대 빗장", max(most(st["굴대 빗장"].translate((-q, 0.0, 0.1)), cur) for q in np.arange(0.0, 40.0, 2.0))))
    cur.append(st["굴대 빗장"])
    out.append(("굴대 꼬치", down([st["굴대 꼬치"]], cur, 44.0, 4.0)))
    cur.append(st["굴대 꼬치"])
    out.append(("돌림 꼬치", down([d["돌림 꼬치"]], cur, 20.0, 2.0)))
    cur.append(d["돌림 꼬치"])
    out.append(("손잡이 통", down([d["손잡이 통"]], cur, 32.0, 2.0)))
    return out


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


NIP_CASES = {"제 크기": (0.0, False), "0.3 mm 크게": (0.3, False), "0.3 mm 작게": (-0.3, False), "가는 손가락": (0.0, True)}
SCAN_STEPS = {(0.0, False): 5, (0.3, False): 15, (-0.3, False): 15, (0.0, True): 15}      # 훑는 편심 각 간격(도). MM507_SCAN 을 주면 모두 그 간격으로
OTHER = ("nominal()", "play()", "finger_scan()", "anchor_pull()", "keep_in()", "assembly_path()", "_walls()")
JOBS = tuple(f"pinch_crank({g}, {t}, {i})" for g, t in NIP_CASES.values() for i in (0, 1)) + tuple(f"pinch_scan({g}, {t}, {p})" for g, t in NIP_CASES.values() for p in range(SCAN_PARTS)) + OTHER


def hot_spots(job, g, t):
    """훑은 값에서 가장 센 두 곳(같은 움직임이면 10도 넘게 떨어진 것)"""
    out = []
    for f, a, k in sorted((q for p in range(SCAN_PARTS) for q in job[f"pinch_scan({g}, {t}, {p})"][3]), reverse=True):
        if len(out) < 2 and all(k != k2 or abs((a - a2 + 180) % 360 - 180) > 10 for a2, k2 in out):
            out.append((a, k))
    return tuple(out)


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n168 처럼). 한꺼번에 일곱까지"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}

    def one(j):
        for k in range(3):                              # 컴퓨터가 붐벼 파이썬이 죽으면(메모리 부족 따위) 같은 셈을 다시. 세 번 다 죽으면 오류로 멈춤
            try:
                return pickle.loads(subprocess.run([sys.executable, "-B", os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env, check=True).stdout)
            except (OSError, subprocess.CalledProcessError):
                if k == 2:
                    raise
                time.sleep(3.0)
    with ThreadPoolExecutor(int(os.environ.get("MM507_JOBS") or 7)) as ex:
        job = dict(zip(JOBS, ex.map(one, JOBS)))
        near = [f"pinch_near({g}, {t}, {hot_spots(job, g, t)}, {p})" for g, t in NIP_CASES.values() for p in range(NEAR_PARTS)]
        job.update(zip(near, ex.map(one, near)))
    return job


def pinch_rows(job):
    """(다 지키는가, 글): 지름 16 손가락 셋(제 크기, 0.3 크게·작게)과 참고 값(가는 손가락)"""
    ok, txt = True, []
    for nm, (g, t) in NIP_CASES.items():
        best, n, top = {}, 0, (0.0, "")
        for out, c, tp, _ in [v for k, v in job.items() if k.startswith("pinch_") and f"({g}, {t}, " in k]:
            n, top = n + c, max(top, tp)
            for k, v in out.items():
                if v[0] > best.get(k, (0.0,))[0]:
                    best[k] = v
        ok = ok and (t or all(v[0] < PINCH_LIM for v in best.values()))
        tell = "; ".join(f"{a}~{b} {v[0]:.1f}({v[1]}, 자리 {v[2][0]:.0f}, {v[2][1]:.0f}, 벌어진 각 {v[3]:.0f}도)" for (a, b), v in sorted(best.items(), key=lambda q: -q[1][0])[:5]) or "닫히는 짝 없음"
        txt.append(("참고(판정에 안 넣음): 가는 손가락(지름 10, 7.5 까지 눌림) " if t else nm + ": ") + tell + f". 다른 부품이 먼저 덮어서 뺀 자리 {n}곳" + (f"(12 를 지날 때 가장 큰 값 {top[0]:.0f}, {top[1]})" if n and not t else ""))
    return ok, " / ".join(txt)


def check():
    rows = []
    job = run_jobs()
    lo_x, hi_x, lo_y, hi_y = extent()
    holes = (H_C, H_HOOK, H_STOP) + H_ANCH
    ok = all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안", ok,
                      f"편심 축 {H_C}, 걸개 {H_HOOK}, 팔 멈춤 {H_STOP}, 받침판 꼬치 {'·'.join(H_ANCH)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    k0, k1 = kin_check()
    rows.append(K.row("원본과 같은 움직임: 편심이 한 바퀴 돌 때 팔이 한 번 흔들림(비율은 설계표 값 그대로)", k0 < 1e-3 and k1 < 0.03 and abs(SWING - 19.5) < 0.2,
                      f"편심 {EC:.2f}, 막대 {LG:.1f}, 팔 {LA:.2f} mm(배율 {SC / 50:.3f}). 팔이 모두 {SWING:.2f}도, 핀이 {PIN_GO:.2f} mm 오감. 설계표 길이로 따로 푼 핀 자리와 차이 {k0:.5f} mm, 실제 입체에서 잰 핀·편심 바퀴·막대 고리 자리와 차이 {k1:.3f} mm. 동력은 편심, 팔은 따라 움직임"))
    v, at, n = job["nominal()"]
    rows.append(K.row("실제 입체끼리 겹침 0: 맞물려 한 바퀴, 걸고 한 바퀴, 손잡이를 드는 길, 다시 내리는 길", v <= TOL_V, f"{n}자세, 겹침 최대 {v:.4f} 세제곱 mm {at if v > 1e-6 else ''}"))
    pl = job["play()"]
    rows.append(K.row("놀음: 틈만큼 옮기거나 기울인 실제 입체도 이웃을 파고들지 않음(맞물림·걺 여섯 자세)", all(q[1] <= TOL_V for q in pl), "; ".join(f"{a} {b:.4f}" + (f"({c})" if b > TOL_V else "") for a, b, c in pl)
                      + f". 팔을 앞으로 당기면 구멍 틈만큼 기울어 막대 뒷면에 납작하게 닿음(당기지 않으면 안 닿음)"))
    l0, l1 = lash()
    rows.append(K.row("헛도는 양을 입체로 확인하고 학생 글에 적음", l0 <= TOL_V and l1 > TOL_V and f"{LASH_ARM:.0f}도쯤 놀아요" in GUIDE["simplify"][6] and f"{LASH_CR:.0f}도쯤 헛돌고" in GUIDE["simplify"][6],
                      f"팔 {LASH_ARM:.1f}도, 원판 {LASH_CR:.1f}도(팔이 가장 빠른 자리, 되돌아서는 자리 둘레는 더 큼). 그 놀음의 0.95배에서 겹침 {l0:.4f}, 1.35배에서 {l1:.2f} 세제곱 mm"))
    kp = job["keep_in()"]
    rows.append(K.row("안 빠짐: 뻑뻑한 끼움이 아니라 모양이 막음(입체를 옮겨 봄, 막는 것도 다시 막힘)", all(a <= TOL_V and b > 0.3 for _, a, b in kp), "; ".join(f"{nm} 놀 때 {a:.4f}, 더 가면 {b:.1f} 세제곱 mm 걸림" for nm, a, b in kp)))
    al, sl, (ll, la, lh) = arm_lock(), side_locks(), lift_lock()
    rows.append(K.row(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상(모든 접촉에 같은 마찰)", min(al, ll, sl["tip"], sl["tip15"], sl["near"]) >= LOCK_NEED,
                      f"막대가 팔을 밂 {al:.2f}, 손잡이로 막대를 듦 {ll:.2f}(편심 {la}도, 손 힘이 15도 비스듬할 때까지), 돌림 꼬치를 손가락 하나로 옆으로만 밂: 원판 가까이 {sl['near']:.2f}, 끝 {sl['tip']:.2f}, 끝에서 앞뒤나 안팎으로 15도 비스듬히 {sl['tip15']:.2f}"))
    dt, th = drive_torque(), HAND * CR
    m = masses()
    load = sum(x[0] for x in m.values()) * (1 + EC * (4 * math.pi) ** 2 / 9810.0)
    net = {mu: th * (1 - mu / side_lock(Z_HAND)) for mu in (0.3, 0.5)}
    rows.append(K.row("손 10 뉴턴으로 넉넉히 돌아감(1초에 두 바퀴, 손가락 하나로 끝만 밀 때도)", th / dt[0.5] >= 1.5 and load < 1.0 and all(net[mu] > 1.1 * dt[mu] for mu in net) and all(h < HAND / 5 for h in lh.values()),
                      f"손 돌림힘 {th:.0f} 뉴턴밀리미터. 핀에 1 뉴턴 짐(부품 무게와 빨라짐을 모두 더한 {load:.2f} 뉴턴보다 큼)을 걸 때 드는 돌림힘: 마찰 0.2 에서 {dt[0.2]:.0f}, 0.3 에서 {dt[0.3]:.0f}, 0.5 에서 {dt[0.5]:.0f}. 끝만 밀 때 마찰을 빼고 남는 돌림힘 {net[0.3]:.0f}·{net[0.5]:.0f}. "
                      f"손잡이로 막대 무게를 드는 손 힘: 마찰 0.5 에서 {lh[0.5]:.2f}, 0.77 에서 {lh[0.77]:.2f} 뉴턴"))
    cl, (tq, sd, ps_, mg) = climb(), seat()
    rows.append(K.row("갭이 핀을 놓치지 않음: 무게로 앉아 있고, 핀이 갭 벽에서 굴러도 거의 안 올라감", cl < WALL_D - CHAM and sd > 1.1 * ps_ and tq >= 1.1 and mg >= 5.0,
                      f"벽에서 미끄러지지 않는다고 볼 때(가장 나쁜 쪽) 막대가 올라가는 높이 최대 {cl:.2f} mm, 핀 가운데 아래로 갭 벽 {WALL_D:g} mm. 무게가 갭을 내리는 힘은 고리 마찰 0.5 의 {mg:.1f}배(5배 이상). 1초에 두 바퀴, 마찰 0.77 에서는 막는 힘의 {tq:.1f}배(1.1배 이상), 핀을 누르는 힘 {sd:.3f}, 팔이 들려고 하는 힘 {ps_:.3f} 뉴턴. 꽉 채운 것과 벽 4겹·속 15퍼센트(무게 {LITE:g}배) 가운데 나쁜 쪽"))
    tq, mg, pu, le, sp, gp, gs, ac = hang_hold()
    rows.append(K.row("건 손잡이가 안 벗겨지고 팔이 멈춤(1초에 두 바퀴로 돌려도)", tq >= 1.1 and mg >= 5.0 and le + sp < 50.0 and gp >= 1.0 and gs > 0.3,
                      f"걸개를 내리누르는 무게는 고리 마찰 0.5 의 {mg:.1f}배(5배 이상), 1초에 두 바퀴·마찰 0.77 에서 {tq:.1f}배(1.1배 이상), 걸개에 걸리는 힘 가장 작을 때 {pu:.3f} 뉴턴(빨라짐 {ac:.2f} 미터 매 초 매 초). 속을 15퍼센트만 채워도. 당기는 줄이 곧은 위에서 {le:.0f}도, 걸개와 받침 마찰로 더 {sp:.0f}도 기울 수 있음(홈 입구는 90도 옆, 턱 깊이 {HOOK_IN:g} mm). "
                      f"늘어진 팔은 굴대 마찰 0.3 에서 {droop()[0.3]:.0f}도, 0.5 에서 {droop()[0.5]:.0f}도까지 비켜 설 수 있고, 그때 핀과 막대·손잡이 사이 {gp:.1f} mm, 손으로 멈춤 꼬치까지 밀어도 {gs:.1f} mm(앞에서 본 거리). 건 손잡이 각 {HUNG_PSI[0]:.0f}~{HUNG_PSI[1]:.0f}도"))
    off = [abs(_w2((0.0, -LA), sg * ARM_STOP * DEG, O)[0] - engaged(p)["G"][0]) for sg, p in ((1, 0.0), (-1, math.pi))]
    mx = max(abs(s["beta"]) for s in _EN) / DEG
    rows.append(K.row("다시 잇기: 팔이 비켜 서 있어도 원판을 한 바퀴 돌리면 갭이 핀을 찾아 앉음", max(off) < GCLR + CHAM - 0.3 and ARM_STOP > mx + LASH_ARM / 2 + 0.2,
                      f"갭이 핀을 끌고 가면 팔이 멈춤 꼬치에 {ARM_STOP:.1f}도에서 멈추고, 그때 갭과 핀이 어긋난 거리 {max(off):.2f} mm. 갭 입구 비탈이 받아 주는 거리 {GCLR + CHAM:.1f} mm. 맞물려 흔들릴 때(최대 {mx:.1f}도에 놀음 {LASH_ARM / 2:.1f}도)는 멈춤 꼬치에 안 닿음"))
    ld, sr = loads(), stress_rows()
    rows.append(K.row(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 0.1도마다): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(s <= l_ for _, s, l_ in sr),
                      f"경우: 팔 끝을 손으로 {HOLD:g} 뉴턴까지 붙잡고 돌림 꼬치를 10 뉴턴으로 억지로 돌림(막대 힘 {ld['F']:.0f} 뉴턴), 손잡이 끝을 10 뉴턴으로 들거나(캠 힘 {ld['N']:.0f}) 누르거나(멈춤 꼬치 {ld['S']:.0f}) 앞으로 당김(빗장 {bar_stress()[2]:.0f}). "
                      + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr)))
    ap_ = job["anchor_pull()"]
    rows.append(K.row(f"받침판 꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_LIM:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_LIM, ", ".join(f"{k} {v_:.1f}" for k, v_ in ap_.items()) + " 뉴턴. 손 10 뉴턴은 비스듬한 쪽까지 26방향, 편심 12자세, 맞물림과 걺"))
    fs = job["finger_scan()"]
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", CR >= 18 and D1 - HB0 >= 8 and HB0 + SK_HAN < KNOB_TOP <= TIP and all(v_[0] >= FING_NEED for v_ in fs.values()),
                      f"축에서 {CR:g}, 물림 {D1 - HB0:.1f}, 손잡이 통 앞끝 {KNOB_TOP:.1f}(꼬치 끝 {HB0 + SK_HAN:.1f}). " + ", ".join(f"{k} 가장 가까운 것 {w_} {g_:.1f}" for k, (g_, w_) in fs.items()) + ". 손잡이는 드는 길 내내 위아래 두 쪽"))
    pok, ptx = pinch_rows(job)
    rows.append(K.row(f"손가락 끼임(공통 셈법): 지름 16 손가락이 들어갔다가 12 mm 까지 눌릴 때의 힘 {PINCH_LIM:.1f} 뉴턴 아래, 부품이 0.3 mm 크거나 작게 나와도", pok,
                      "모든 짝, 두 방향, 둘레 1 mm 마다(경계와 센 자리는 0.1 mm). 움직임: 원판 돌리기(맞물림·걺, 0.25도마다), 그리고 편심을 제 크기 5도(나머지 셋은 15도)마다 훑고 가장 센 두 곳은 둘레 2.5도를 0.25도마다 다시 봄: 손잡이로 캠을 누름, 막대를 손으로 들고 내림(손잡이 각 여섯), 손잡이만, 핀이 빠진 팔만. 어느 몸이든 손 10 뉴턴(무게로만 세는 예외 없음). " + ptx))
    hid, pk = H0 + EG_K - B_TOP, pocket_plan().difference(Polygon(floor_plan().exterior).buffer(-2.0)).area
    see = seen()
    rows.append(K.row("덮개 뒤로 가는 손가락(지름 10)도 못 들어감: 덮개 테두리와 받침판의 높은 바닥 사이, 살창 홈", hid < 10.0 and pk < 0.01 and SLAT_W < 5.0,
                      f"테두리 뒷면 {H0:g}, 높은 바닥 앞면 {B_TOP:g}, 사이 {H0 - B_TOP:.1f} mm(손잡이가 앞으로 놀 때 {hid:.1f}). 팔이 들어앉는 자리는 둘레가 모두 높은 바닥으로 막힘(벽 2 mm 이상). 살창 홈 폭 {SLAT_W:g} mm"))
    rows.append(K.row("덮개 살창 사이로 갭이 핀을 물고 놓는 모습이 보임(앞에서 곧게 볼 때 핀이 절반 이상, 갭 둘레가 3분의 1 이상)", min(v[0] for v in see.values()) >= 0.5 and min(v[1] for v in see.values()) >= 1 / 3,
                      ", ".join(f"{k} 핀 {100 * a:.0f}퍼센트·갭 둘레 {100 * b:.0f}퍼센트" for k, (a, b) in see.items()) + ". 살창이 없으면 모두 0"))
    ap = job["assembly_path()"]
    w = max(v_ for _, v_ in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(f"{a} {b:.4f}" for a, b in ap)))
    wl = job["_walls()"]
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS)))
    ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and SK_BACK + SK_HK - HH - DISC_FWD - EG_K >= 3.0 and ST0 + SK_ST - H1 >= 0.5 and SP_TOP < A1 and SK_BACK + SK_C >= CAP0 + 2.0 and AN_TOP <= Z_BASE
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 걸개가 손잡이 앞으로 넉넉히 나옴, 고리 0개", ok and not any("고리" in k for k in all_solids(engaged(0.0))),
                      f"{CUT_TXT}; 걸개 끝 {SK_BACK + SK_HK:.1f}(손잡이 앞면 {HH:g}), 멈춤 꼬치 끝 {ST0 + SK_ST:.1f}, 굴대 꼬치 끝 {SK_BACK + SK_C:.1f}(빗장 {CAP0:.1f}~{CAP0 + CAP_T:.1f}), 받침판 꼬치 끝 {AN_TOP:g}(받침판 앞면 {Z_BASE:g})"))
    msgs, ok = [], True
    for p in PARTS:
        q = p["make"]()
        b, tm = q.bounding_box(), K.to_mesh(q)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt = _watertight(q)
        ok = ok and wt and oh < 1.0 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(q.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = {}
    for t_ in GUIDE["steps"][1:]:
        for a, b in re.findall(r"(\d+) mm 꼬치(?: (\d+)개)?", t_):
            used[int(a)] = used.get(int(a), 0) + int(b or 1)
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q['count'] == len(q['at']) for q in SKEWERS if q['at']) and cut == sorted(_n.items()) and used == _n and 5 <= len(GUIDE["steps"]) <= 9 and all(any(h in t_ for t_ in GUIDE["steps"]) for h in holes)
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양"""
    return K.D.man_project(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"받침판": ("#fdf0dc", "#b45309"), "팔": ("#93c5fd", "#1e40af"), "편심 막대": ("#fde047", "#854d0e"), "손잡이": ("#86efac", "#166534"), "편심 원판": ("#fca5a5", "#991b1b"), "굴대 빗장": RGC, "손잡이 통": ("#fb923c", "#9a3412")}
PEGS_SK = H_ANCH + (H_STOP, H_HOOK)
ORDER = ("받침판", "받침 꼬치 1", "걸개 꼬치", "팔", "팔 멈춤 꼬치", "편심 막대", "손잡이", "멈춤 꼬치", "편심 원판", "굴대 빗장", "굴대 꼬치", "돌림 꼬치", "손잡이 통")


SIDE = ("받침판", "받침 꼬치 1", "팔 멈춤 꼬치", "굴대 꼬치", "편심 원판", "굴대 빗장", "돌림 꼬치", "손잡이 통", "팔", "걸개 꼬치", "편심 막대", "손잡이", "멈춤 꼬치")      # 오른쪽에서 볼 때 먼 것부터


def tube_front():
    """앞에서 본 굴대 통 끝의 두 뿔(빗장 옆을 앞에서 덮음)"""
    y = SLOT_HW - (HEAD_TOP - SLOT1) / math.tan(CONE * DEG)
    return [circ(TUBE_R, C).intersection(box(C[0] - 20, C[1] + a, C[0] + 20, C[1] + b)) for a, b in ((y, 20.0), (-20.0, -y))]


def shaft_front():
    return front_proj(ear(SHAFT_R, O_EAR, AH + EG_O, *O)).union(circ(SHAFT_R, O))


def kpin_front(s):
    g = front_proj(ear(KP_R, K_EAR, HH + EG_K, KX, KY)).union(circ(KP_R, (KX, KY)))
    return _at(g, s["rho"], s["G"])


def face(k, m, s):
    """앞에서 본 모양(받침판의 작은 구멍과 막대의 긴 홈, 덮개의 살창까지)"""
    if k == "손잡이":
        return _at(lid_plan().difference(slats()), s["rho"] + s["psi"], s["K"])
    return base_plan() if k == "받침판" else _at(rod_plan(), s["rho"], s["G"]) if k == "편심 막대" else front_proj(m)


def _paint(f, s, front=True, op=0.96):
    d = all_solids(s)
    for k in ORDER if front else SIDE:
        f.path(face(k, d[k], s) if front else side_proj(d[k]), *COL.get(k, SKC), 0.9, 0.45 if k == "손잡이" and front else op)      # 덮개는 비쳐 보이게
        if k == "손잡이" and front:
            f.path(_at(lever_plan(), s["rho"] + s["psi"], s["K"]), "#4ade80", "#166534", 0.9, 0.8)
        if not front:
            continue
        if k == "받침판":
            f.path(floor_plan(), "#fbe3bd", "#b45309", 0.7, op)
            f.path(circ(RIM_R, C), "#f8d9ae", "#b45309", 0.8, op)
        if k == "팔":
            f.path(circ(HUB_R, O), "#bfdbfe", "#1e40af", 0.8, op)
            f.path(shaft_front(), "#fdba74", "#b45309", 0.9, op)
            f.path(circ(PIN_R, s["P"]), "#60a5fa", "#1e40af", 0.9, op)
        if k == "손잡이":
            f.path(circ(PIN_R, s["P"]), "#60a5fa", "#1e40af", 0.6, 0.55)
            f.path(circ(K.SKEWER_D / 2, _w2(STP, s["rho"], s["G"])), *SKC, 0.9, op)
            f.path(kpin_front(s), "#fef08a", "#854d0e", 0.9, op)
        if k == "굴대 빗장":
            for g in tube_front():
                f.path(g, "#fdba74", "#b45309", 0.9, op)


def motion_graph(f, x0, y0, w, h):
    """팔 각 그래프: 맞물렸을 때(실선)와 걸었을 때(점선). GLM 이 짠 함수를 줄여 씀"""
    amp = SWING / 2
    px = lambda d: x0 + d / 720.0 * w   # noqa: E731
    py = lambda a: y0 + h / 2 - a / (1.3 * amp) * h / 2   # noqa: E731
    f.raw(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="white" stroke="#94a3b8"/><line x1="{x0}" y1="{py(0):.1f}" x2="{x0 + w}" y2="{py(0):.1f}" stroke="#9ca3af"/>')
    for t in range(0, 721, 180):
        f.raw(f'<line x1="{px(t):.1f}" y1="{y0 + h}" x2="{px(t):.1f}" y2="{y0 + h + 5}" stroke="#94a3b8"/>')
        f.text(px(t), y0 + h + 18, f"{t}도", "s", "middle", px=True)
    f.text(x0 - 6, py(amp) + 4, f"오른쪽 {amp:.0f}도", "s", "end", px=True)
    f.text(x0 - 6, py(-amp) + 4, f"왼쪽 {amp:.0f}도", "s", "end", px=True)
    on = " ".join(f"{px(t):.1f},{py(_EN[t % 360]['beta'] / DEG):.1f}" for t in range(0, 721, 6))
    f.raw(f'<polyline points="{on}" fill="none" stroke="#1e40af" stroke-width="2"/><line x1="{x0}" y1="{py(0):.1f}" x2="{x0 + w}" y2="{py(0):.1f}" stroke="#b91c1c" stroke-width="2" stroke-dasharray="6 4"/>')
    f.raw(f'<line x1="{x0}" y1="{y0 - 12}" x2="{x0 + 24}" y2="{y0 - 12}" stroke="#1e40af" stroke-width="2"/><line x1="{x0 + 130}" y1="{y0 - 12}" x2="{x0 + 154}" y2="{y0 - 12}" stroke="#b91c1c" stroke-width="2" stroke-dasharray="6 4"/>')
    f.text(x0 + 30, y0 - 8, "맞물렸을 때", "s", "start", px=True)
    f.text(x0 + 160, y0 - 8, "손잡이를 걸었을 때", "s", "start", px=True)


def seen():
    """앞에서 곧게 볼 때 덮개와 캠에 안 가린 몫: 핀(넓이), 갭의 둘레(핀에서 8 mm 안의 막대 테두리 길이)"""
    out = {}
    for k, s in (("맞물림", engaged(0.0)), ("캠이 반쯤 듦", lifting(0.0, 0.5)), ("캠이 다 듦", lifting(0.0, 1.0)), ("걺", hung(0.0)), ("걺(반 바퀴 뒤)", hung(math.pi))):
        cov = _at(lid_plan().difference(slats()).union(lever_plan()), s["rho"] + s["psi"], s["K"])
        pin, gab = circ(PIN_R, s["P"]), _at(rod_plan(), s["rho"], s["G"]).boundary.intersection(circ(8.0, s["G"]))
        out[k] = (pin.difference(cov).area / pin.area, gab.difference(cov).length / gab.length)
    return out


def draw_assembly():
    f = K.Fig(1400, 1010)
    f.text(20, 28, f"{NO:03d} {NAME} — 맞물린 모습(왼쪽)과 손잡이를 걸어 뗀 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "모두 앞에서 본 모습이에요. 부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍", "s", "start", px=True)
    a, b = engaged(PHI_ASM * DEG), hung(30 * DEG)
    for i, (cx, s) in enumerate(((345, a), (1045, b))):
        f.at(cx, 560, 2.7)
        xa, ya, xb, yb = f.board()
        f.path(box(xa - 6, 0, xb + 6, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
        f.text(xb - 6, 2.2, "바닥판", "s", "end")
        _paint(f, s)
        for h in PEGS_SK:
            f.skewer_end(*K.hole(h), h, dy=-6.5 if h in H_ANCH else 6.5)
        p = _w2((CR, 0.0), s["phi"], C)
        if i == 0:
            f.label(p[0], p[1], -112, 160, "손잡이 통과 돌림 꼬치", "start")
            f.label(C[0] - 15, C[1] + 10, -112, 22, "편심 원판", "start")
            f.label(C[0] + 4, C[1] - 2, -74, 22, f"굴대 빗장과 꼬치({H_C})", "start")
            f.label(-30.0, s["G"][1] + 3, -58, 160, "편심 막대", "start")
            f.label(O[0] + 2, O[1] + 3, 58, 160, "팔 굴대와 귀", "start")
            f.label(O[0] - 7, O[1] - 1, -14, 160, "팔", "start")
            f.label(s["P"][0], s["P"][1], 0, 22, "갭이 핀을 문 곳", "start")
            q = _w2((GRIP - 6, 0.0), s["rho"], s["K"])
            f.label(q[0], q[1], 80, 40, "손잡이", "start")
            q = _w2((20.0, -30.0), s["rho"], s["K"])
            f.label(q[0], q[1], 66, 22, "둥근 덮개", "start")
            f.arc_arrow(C[0], C[1], CR + 13, 110, 170)
        else:
            f.label(*HK, 62, 164, f"걸개 꼬치({H_HOOK})", "start")
            f.label(s["P"][0], s["P"][1], 14, 22, "핀이 빠져 팔이 멈춤", "start")
            q = _w2(STP, s["rho"], s["G"])
            f.label(q[0], q[1], 76, 40, "멈춤 꼬치", "start")
            q = _w2((-KX + 1.0, 0.0), s["rho"] + s["psi"], s["K"])
            f.label(q[0], q[1], 62, 22, "캠", "start")
    f.text(20, 608, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(120, 942, 1.85)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, a, False, 0.8)
    f.label(52, C[1] + CR, 74, 128, "손잡이 통과 돌림 꼬치", "start")
    f.label(29.6, C[1] + 20, 74, 106, "편심 원판", "start")
    f.label(22, C[1] - 40, 74, 72, "손잡이", "start")
    f.label(8, O[1] - 4, 74, 150, "팔", "start")
    f.label(2, 40, 74, 40, "받침판", "start")
    f.text(560, 650, "원판이 두 바퀴 도는 동안 팔이 기운 각", "t", "start", px=True)
    motion_graph(f, 640, 690, 560, 170)
    f.text(920, 896, "원판이 돈 각", "s", "middle", px=True)
    K.notes(f, 960, [f"● 맞물리면 팔이 모두 {SWING:.0f}도 흔들려요. 손잡이를 들어 걸면 원판이 돌아도 팔은 가운데 가까이에 멈춰 있어요.",
                     "● 뒤에서 앞으로: 받침판, 팔, 편심 막대, 손잡이와 편심 원판, 굴대 빗장, 손잡이 통. 고리는 하나도 안 써요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.1

    def put(p, cx, cy, title, lines=()):
        m = p["make"]()
        b = m.bounding_box()
        m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0.0))
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.6, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 42 + 15 * i, tx, "s", "middle", px=True)

    put(PARTS[0], 220, 210, "받침판", [f"굴대 통 지름 {2 * TUBE_R:g}, 팔 굴대 지름 {2 * SHAFT_R:g}(끝에 귀)", f"작은 구멍은 지름 {2 * HOLE_R:g}, 무게를 덜어 줘요"])
    put(PARTS[1], 520, 180, "팔", [f"구멍과 핀 사이 {LA:.1f}, 핀 지름 {2 * PIN_R:g}"])
    put(PARTS[4], 730, 180, "편심 원판", [f"편심 바퀴 지름 {2 * SHV_R:.1f}", f"바퀴 가운데가 구멍에서 {EC:.2f} 벗어남"])
    put(PARTS[6], 960, 130, "굴대 빗장", [f"길이 {2 * CAP_R:g}, 폭 {2 * CAP_HW:.1f}, 두께 {CAP_T:g}"])
    put(PARTS[5], 960, 270, "손잡이 통", [f"지름 {2 * KNOB_R:g}, 길이 {KNOB_TOP - D1:.1f}"])
    put(PARTS[2], 280, 600, "편심 막대", [f"고리 가운데와 갭 사이 {LG:.0f}, 두께 {R1 - R0:.1f}", f"받침 핀은 갭에서 오른쪽으로 {KX:g}, 위로 {KY:g}"])
    put(PARTS[3], 830, 590, "손잡이(뒤에서 본 모습)", [f"구멍과 걸개 홈 사이 {LH:g}, 덮개 반지름 {LID_R:g}(왼쪽 {BIG_R:g}), 두께 {HH - H0:.1f}", "가운데 왼쪽으로 나온 턱의 굽은 면이 캠이에요"])
    K.notes(g, 830, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 안 써요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    s = engaged(PHI_ASM * DEG)
    d = {k: face(k, m, s) for k, m in all_solids(s).items()}
    pegs = list(H_ANCH) + [H_HOOK]
    T = GUIDE["steps"]
    pin = circ(PIN_R, s["P"])
    o2 = [d["받침판"], floor_plan(), circ(RIM_R, C), circ(TUBE_R, C), circ(SHAFT_R, O)]
    o4 = o2 + [d["팔"], shaft_front(), pin]
    inner = lambda q: _at(lever_plan(), q["rho"] + q["psi"], q["K"])   # noqa: E731
    unit = [d["편심 막대"], d["손잡이"], inner(s), kpin_front(s), circ(K.SKEWER_D / 2, _w2(STP, s["rho"], s["G"]))]
    dsc = [d["편심 원판"], d["굴대 빗장"]] + tube_front()
    ak = front_proj(_place(arm_local(), BETA_KEY, *O))
    h = hung(30 * DEG)
    hd = {k: face(k, m, h) for k, m in all_solids(h).items()}
    o9 = o2 + [hd["팔"], shaft_front(), circ(PIN_R, h["P"]), hd["편심 막대"], hd["편심 원판"], hd["굴대 빗장"]] + tube_front()
    al = pegs + [H_STOP]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=o2, sk=pegs),
        dict(cap=T[2], new=[ak, shaft_front()], old=o2, sk=[H_STOP], sk_old=pegs, spin=[(O[0], O[1], 52, -34, -84)]),
        dict(cap=T[3], new=unit, old=o4, sk_old=al),
        dict(cap=T[4], new=dsc, old=o4 + unit, sk=[H_C], sk_old=al, arrows=[(C[0] - 34, C[1], C[0] - 14, C[1])],
             stack=[("뒤판", 6.0, "board"), ("받침판", B_TOP, "old"), ("틈", S0 - B_TOP, "gap"), ("편심 원판", D1 - S0, "new"), ("틈", CAP0 - D1, "gap"), ("빗장", CAP_T, "new")],
             stack_title="굴대 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[5], new=[d["손잡이 통"], d["돌림 꼬치"]], old=o4 + unit + dsc, sk_old=al + [H_C], spin=[(C[0], C[1], CR + 13, 100, 170)]),
        dict(cap=T[6], new=[hd["손잡이"], inner(h), kpin_front(h)], old=o9 + [hd["손잡이 통"]], sk_old=al + [H_C], arrows=[(100, 78, 96, 122)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요.",
                              "3단계 그림은 팔을 끼우는 각이에요. 꼬치는 팔을 아래로 내린 다음에 꽂아요. 4단계의 손잡이는 책상에서 막대에 먼저 끼워요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T = GUIDE["steps"]
    mv, st = movers(engaged(PHI_ASM * DEG)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"187-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-28, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), dict(kind="skewer", len=SK_HK, at=H_HOOK, solid=st["걸개 꼬치"])] + [dict(kind="skewer", len=SK_AN, at=h, solid=st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2], add=[pr("arm", mv["팔"]), dict(kind="skewer", len=SK_AN, at=H_STOP, solid=st["팔 멈춤 꼬치"])]),
        dict(text=T[3], add=[pr("handle", mv["손잡이"]), pr("rod", mv["편심 막대"]), dict(kind="skewer", len=SK_ST, solid=mv["멈춤 꼬치"])]),
        dict(text=T[4], add=[pr("disc", mv["편심 원판"]), pr("bar", st["굴대 빗장"]), dict(kind="skewer", len=SK_C, at=H_C, solid=st["굴대 꼬치"])]),
        dict(text=T[5], add=[dict(kind="skewer", len=SK_HAN, at="편심 원판", solid=mv["돌림 꼬치"]), pr("knob", mv["손잡이 통"])]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
