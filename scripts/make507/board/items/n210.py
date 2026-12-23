# 210 굽은 홈 팔과 직선 막대 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m210.ts, 키트 src/mm507/kit/k210.ts(K210·pinY210), 설계표 docs/mm507-sheets/210.md.
# 원문: By turning the shaft carrying the curved slotted arm, a rectilinear motion of variable velocity is given to the vertical bar.
#   굽은 홈 팔을 돌리면 홈 속 핀이 밀려 세로 막대가 곧게 오르내리는데, 팔을 고르게 돌려도 막대는 빨랐다 느렸다 한다.
#
# 원본(모델 × 50 mm)과 같은 것: 동력은 굽은 홈 팔(102도 왕복), 막대가 따라감, 팔 각마다의 막대 높이(설계표 눈금 표 그대로, 행정 28.5 mm, 빠르기 비 0.16~0.37), 핀은 막대와 한 몸이고 홈 속, 팔이 막대 앞.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 막대를 축에서 8.75 -> 22 mm(원본 자리는 모든 접촉이 같은 마찰일 때 0.55 에서 잠기고, 안내를 끝없이 길게 해도 0.69. 막대 움직임은 그대로 두고 홈 줄만 다시 그림),
#   둥근 막대와 안내 부시 둘 대신 받침판의 좁은 홈 속 막대(앞에서 보이는 틈 5.6 mm: 손가락이 못 들어감), 와셔 대신 홈 턱과 굴대의 귀, 손잡이 팔, 멈춤 꼬치, 눈금 11 -> 6.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 각은 반시계 +. 막대 자기 원점 = 핀 가운데.
# 앞뒤(z) 쌓기: 받침판 0~12(막대 홈 3~) · 막대 3.2~12(핀 ~14.7) · 굽은 팔 12.3~19.3(가운데 통 ~32, 손잡이 통 ~23.5) · 굴대 귀 끝 34.7 · 손잡이 꼬치 끝 53.7. 받침 꼬치와 멈춤 꼬치 끝은 11.7(받침판 앞면보다 안).
# 앞으로 안 빠지게: 막대는 받침판 홈의 비탈 턱이, 팔은 굴대 끝의 귀 둘이 막음. 팔은 막대가 멈춤 꼬치보다 더 내려가야만 끼우는 각에 옴 → 멈춤 꼬치 하나가 팔과 막대를 함께 잠금.
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
import time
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

NO = 210
NAME = "굽은 홈 팔과 직선 막대"
MODEL = "m210"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k210.ts K210) ═════════════════
SC = 50.0                                          # mm / 단위
M_D, M_A, M_B, M_C0 = 0.175, 0.545, 0.437, 51.0
T_HI, T_LO = 6.5, -95.5                            # 굽은 팔이 도는 각(102도)
O1 = (-22.0, 80.0)                                 # 굽은 팔 축(원본 (-8.75, 72.5))
BD = -O1[0]                                        # 축에서 막대 줄까지(원본 8.75)

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_FLOOR = 12.0, 3.0                        # 받침판 앞면, 막대 홈 바닥
B0, B1 = 3.2, 12.0                                 # 막대
A0, A1, AHUB, AHAN = 12.3, 19.3, 32.0, 23.5        # 굽은 팔 뒷면, 판 앞면, 가운데 통 끝, 손잡이 통 끝
PIN_TOP, PIN_CH = 14.7, 0.2                        # 핀 끝(이보다 앞에서는 안 닿음), 끝 모서리 깎음
HS = A0 + 1.4                                      # 손잡이 꼬치가 앉는 턱
SK_HAN, SK_PEG, SK_BACK = 40, 20, -8.3
PEG_TOP = SK_BACK + SK_PEG
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.15
SH_R = 6.8                                         # 굴대 반지름
RB = SH_R + CLR
EAR_OUT, EAR_W, EAR_T, KEY_ALLOW, CONE = 2.4, 7.0, 1.6, 0.35, 50.0
EAR_GAP = 0.2
CUP = 2.0                                          # 통 구멍 앞 끝을 귀 밑면과 같은 50도로 벌린 깊이(귀가 모서리가 아니라 면으로 받침)
Z_EAR, ZB1 = AHUB - CUP + EAR_GAP, AHUB - CUP      # 귀 밑면이 굴대 옆과 만나는 높이, 곧은 구멍의 앞 끝
PIN_R, HW = 3.5, 3.65                              # 핀, 홈 반폭
WALL = 8.0                                         # 홈 벽 두께
RIB = 12.0                                         # 가운데 판과 홈 위 끝을 잇는 살의 폭(그 안쪽은 메움)
HUB_P, HUB_R = 19.25, 13.0                         # 가운데 둥근 판(원본 0.385), 앞으로 솟은 통
CR, HB_R, HARM, H_ANG = 52.0, 6.6, 6.0, 245.0      # 손잡이 자리, 손잡이 통 반지름, 손잡이 팔 반폭, 손잡이 쪽(팔 자리 각)
OVER = 0.3                                         # 원본 범위보다 더 가는 각(도)
KEY = T_LO - 42.0                                  # 굽은 팔을 끼우는 각
E1 = KEY + 105.0                                   # 굴대의 귀가 나온 쪽
N_HALF, F_HALF, G_SIDE = 2.6, 7.0, 0.2             # 막대 앞쪽 반폭, 뒤쪽 반폭, 홈과의 옆 틈. 앞에서 보이는 틈이 5.6 mm 라 손가락 끝(6 mm)도 못 들어감
Z_SL, G_SL = 5.5, 0.1                              # 홈 비탈이 시작하는 높이(45도), 비탈의 앞뒤 틈에서 옆 틈을 뺀 몫
H_STOP = "K2"
SS = K.hole(H_STOP)
B_HI = 24.0                                        # 막대 위 끝(핀에서)
PEG_REL, PEG_ZR = 0.6, 7.0                         # 막대 아래 끝의 앞쪽을 더 깎은 양과 그 높이(멈춤 꼬치는 뿌리 가까이만 닿음)
PIN_Z = B1 + 0.3                                   # 핀 밑동은 막대 앞쪽 폭과 같고, 이 높이부터 45도로 넓어져 핀 굵기가 됨
H_PEG = ("E8", "N6", "I12")
TICK_STEP = 20.4                                   # 눈금 한 칸(도): 원본 10.2 의 두 칸

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D = 16.0
FING_L, FING_NEED = 15.0, 12.0 * 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
RHO = 1.24e-3
G9 = 9.81e-3                                       # 그램 -> 뉴턴
Z_TIP = HS + SK_HAN
Z_HAND, Z_NEAR = Z_TIP - FING_L / 2, AHAN + FING_NEED + FING_L / 2


# ═════════════════ 기구(kit/k210.ts pinY210 과 같은 식) ═════════════════
@lru_cache(None)
def orig_y(th):
    """원본: 팔 각 th(도) -> 축에서 잰 핀 높이(mm). 홈 줄 rho = A + B cos(phi - C0) 가 원본 막대 줄과 만나는 점(이분법)"""
    f = lambda p: (M_A + M_B * math.cos((p - M_C0) * DEG)) * math.cos((p + th) * DEG) - M_D   # noqa: E731
    lo, hi = 60.0, 178.0
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) > 0 else (lo, m)
    return SC * (M_A + M_B * math.cos((hi - M_C0) * DEG)) * math.sin((hi + th) * DEG)


V_END = (orig_y(T_LO + 0.01) - orig_y(T_LO - 0.01)) / 0.02


def pin_h(th):
    """핀 높이(축에서). 일하는 범위는 원본 그대로, 그 아래(끼우는 각까지)는 같은 빠르기로 이어 감"""
    return orig_y(th) if th >= T_LO - 1.0 else orig_y(T_LO - 1.0) + V_END * (th - T_LO + 1.0)


def rot(p, a):
    c, s = math.cos(a), math.sin(a)
    return c * p[0] - s * p[1], s * p[0] + c * p[1]


def slot_pt(th):
    """팔이 th 일 때 핀이 있는 홈 자리(팔 좌표, 축에서)"""
    return rot((BD, pin_h(th)), -th * DEG)


@lru_cache(None)
def pose(th):
    return dict(th=th, y=O1[1] + pin_h(th), P=(0.0, O1[1] + pin_h(th)))


def ratio(th, e=0.02):
    """막대 빠르기 나누기 팔 빠르기(mm / 라디안)"""
    return (pin_h(th + e) - pin_h(th - e)) / (2 * e * DEG)


END_LO, END_HI = T_LO - OVER, T_HI + OVER
B_LO = SS[1] + K.SKEWER_D / 2 - pose(END_LO)["y"]      # 막대 아래 끝(핀에서)


def sweep(n=41):
    return [pose(float(a)) for a in np.linspace(END_LO, END_HI, n)]


@lru_cache(None)
def kin_stats():
    r = [ratio(a) / SC for a in np.arange(T_LO, T_HI + 0.01, 0.5)]
    ys = [pose(T_HI - TICK_STEP * k)["y"] for k in range(6)]
    return dict(rmin=min(r), rmax=max(r), move=pin_h(T_HI) - pin_h(T_LO), ys=ys, steps=[a - b for a, b in zip(ys, ys[1:])])


# ═════════════════ 도우미(n179 와 같음) ═════════════════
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


def up_(m, z):
    return m.translate((0.0, 0.0, float(z)))


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def ear_top(z0, out=EAR_OUT, th=EAR_T):
    return z0 + out * math.tan(CONE * DEG) + th


def ears(ang, z0, x=0.0, y=0.0):
    """돌려 거는 귀 둘(n157 의 귀를 마주 보게): 굴대 끝에서 ang 와 그 반대쪽으로 나온 혀, 밑면은 50도 비탈"""
    top, tn = ear_top(z0), math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(SH_R - 0.5, SH_R - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    r = SH_R + EAR_OUT
    tab = (mf.Manifold.cube((2 * r, EAR_W, top - z0 + 2.0)).translate((-r, -EAR_W / 2, z0 - 1.0))) ^ cone
    return tab.rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def ear_plan(ang, c=(0.0, 0.0)):
    r = SH_R + EAR_OUT
    return affinity.translate(affinity.rotate(circ(SH_R).union(box(-r, -EAR_W / 2, r, EAR_W / 2)), ang, origin=(0, 0)), *c)


def key_hole(ang):
    """굴대 구멍과 귀가 지나갈 열쇠 홈 둘"""
    r, w = SH_R + EAR_OUT + KEY_ALLOW, EAR_W / 2 + KEY_ALLOW
    return circ(RB).union(affinity.rotate(box(-r, -w, r, w), ang, origin=(0, 0)))


# ═════════════════ 부품(자기 원점) ═════════════════
@lru_cache(None)
def slot_line():
    """홈 가운데 줄(팔 좌표). 위 끝은 핀이 END_HI 에서 꼭 닿게(멈춤), 아래 끝은 끼우는 각까지"""
    hi = END_HI - (HW - PIN_R) / math.hypot(*slot_pt(END_HI)) / DEG
    return LineString([slot_pt(float(a)) for a in np.linspace(hi, KEY - 1.0, 181)])


def slot():
    return slot_line().buffer(HW, 48)


HAN = (CR * math.cos(H_ANG * DEG), CR * math.sin(H_ANG * DEG))


@lru_cache(None)
def arm_disc():
    """손잡이 팔을 뺀 바깥 윤곽: 가운데 둥근 판과 홈 둘레 띠(원본의 쉼표 모양), 그 사이를 잇는 살"""
    q = slot_pt(2.0)
    rib = LineString([(0.0, 0.0), (q[0] * 0.85, q[1] * 0.85)]).buffer(RIB / 2, cap_style="flat")
    g = unary_union([slot_line().buffer(HW + WALL, 48), circ(HUB_P), rib]).buffer(4.0).buffer(-4.0)
    return Polygon(g.exterior)


@lru_cache(None)
def arm_out():
    return unary_union([arm_disc(), K.stadium((0, 0), HAN, 2 * HARM), circ(HB_R, HAN)]).buffer(3.0).buffer(-3.0)


@lru_cache(None)
def arm_plan():
    return arm_out().difference(slot()).difference(key_hole(E1 - KEY))


@lru_cache(None)
def arm_local():
    """굽은 홈 팔: 납작한 뒷면을 바닥에 놓고 뽑음. 앞으로 가운데 통과 손잡이 통"""
    m = K.prism(arm_out(), A0, A1) + _cyl(HUB_R, A1 - 0.01, AHUB, n=96) + _cyl(HB_R, A1 - 0.01, AHAN, *HAN)
    m = m - K.prism(slot(), A0 - 1.0, A1 + 1.0) - K.prism(key_hole(E1 - KEY), A0 - 1.0, AHUB + 1.0)
    m = m - _cone(RB - 0.4, RB + (CUP + 1.0) / math.tan(CONE * DEG), ZB1 - 0.4 * math.tan(CONE * DEG), AHUB + 1.0, n=96).rotate((0.0, 0.0, 1.0))      # 1도 돌려 두 면의 꼭짓점이 겹쳐 실금이 생기는 것을 막음
    r, d = K.FIT_D / 2, HS - A0                         # 손잡이 구멍 끝은 비탈 턱(n203 과 같음)
    m = m - _cyl(r, HS, AHAN + 1, *HAN, 32) - _cone(r - d, r, A0, HS + 0.001, *HAN, 32) - _cyl(r - d, A0 - 1, A0 + 0.001, *HAN, 32)
    return m - mark_cutter((0.0, 0.0), HUB_R + 3.0, CR - HB_R - 3.0, [H_ANG], A1 - 0.6, A1 + 1.0)      # 손잡이 팔 가운데 표시 줄


def mark_cutter(center, r0, r1, angs, z0, z1, wd=1.0):
    """가운데에서 각 angs 쪽으로 r0~r1 인 곧은 눈금(glm)"""
    rm, out = (r0 + r1) / 2, []
    for a in angs:
        b = mf.Manifold.cube((r1 - r0, wd, z1 - z0)).translate((-(r1 - r0) / 2, -wd / 2, 0.0)).rotate((0, 0, a))
        out.append(b.translate((center[0] + rm * math.cos(a * DEG), center[1] + rm * math.sin(a * DEG), z0)))
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


def _along(prof, y0, y1):
    """(x, z) 단면을 y0~y1 로 늘인 입체"""
    return K.prism(prof, y0, y1).rotate((90.0, 0.0, 0.0)).mirror((0.0, 1.0, 0.0))


def bar_prof():
    s, e = F_HALF - N_HALF, Z_SL - G_SIDE - G_SL
    q = [(F_HALF, B0), (F_HALF, e), (N_HALF, e + s), (N_HALF, B1)]
    return Polygon(q + [(-x, z) for x, z in q[::-1]])


def groove_prof():
    s = F_HALF - N_HALF
    q = [(F_HALF + G_SIDE, Z_FLOOR), (F_HALF + G_SIDE, Z_SL), (N_HALF + G_SIDE, Z_SL + s), (N_HALF + G_SIDE, Z_BASE + 1.0)]
    return Polygon(q + [(-x, z) for x, z in q[::-1]])


def pin_wedge():
    """핀의 (x, z) 단면: 밑동은 막대 앞쪽 폭, PIN_Z 부터 45도로 벌어짐"""
    w = PIN_R - N_HALF
    q = [(N_HALF, B1 - 1.0), (N_HALF, PIN_Z), (N_HALF + w + 0.01, PIN_Z + w + 0.01), (N_HALF + w + 0.01, PIN_TOP + 1.0)]
    return Polygon(q + [(-x, z) for x, z in q[::-1]])


@lru_cache(None)
def bar_local():
    """세로 막대: 원점 = 핀 가운데. 핀이 한 몸. 아래 끝은 팔이 END_LO 일 때 멈춤 꼬치에 닿음"""
    m = _along(bar_prof(), B_LO, B_HI) - mf.Manifold.cube((40.0, PEG_REL + 1.0, 20.0)).translate((-20.0, B_LO - 1.0, PEG_ZR))
    pin = mf.Manifold.batch_hull([_cyl(PIN_R, B1 - 0.5, PIN_TOP - PIN_CH, n=96), _cyl(PIN_R - PIN_CH, B1 - 0.5, PIN_TOP, n=96)])
    return m + (pin ^ _along(pin_wedge(), -PIN_R - 1.0, PIN_R + 1.0))


TICK_R = (CR + HB_R + 1.5, CR + HB_R + 6.5)
BASE_LO, BASE_HI, R_IN = SS[1] - 10.0, pose(END_HI)["y"] + B_HI + 3.8, 25.0      # 막대 길의 아래·위 끝, 오목한 데를 메우는 반지름
TICK_X = (N_HALF + G_SIDE + 2.4, N_HALF + G_SIDE + 9.0)


def bar_out(w=F_HALF):
    """막대를 앞에서 본 바깥 윤곽(반폭 w)"""
    return box(-w, B_LO, w, B_HI)


@lru_cache(None)
def base_out():
    """받침판 윤곽: 팔이 쓸고 지나가는 자리와 막대 길을 모두 덮음(팔 둘레에 닫히는 틈이 안 생기게)"""
    sw = unary_union([affinity.rotate(arm_out(), float(a), origin=(0, 0)) for a in np.linspace(END_LO, END_HI, 41)])
    tk = LineString([(TICK_R[1] * math.cos((H_ANG + a) * DEG), TICK_R[1] * math.sin((H_ANG + a) * DEG)) for a in np.linspace(END_LO - 4.0, END_HI + 4.0, 41)]).buffer(3.0)
    g = affinity.translate(unary_union([sw.buffer(3.0), tk]), *O1)
    return unary_union([g, box(-F_HALF - 4.0, BASE_LO, F_HALF + 4.0, BASE_HI), box(0.0, 100.0, TICK_X[1] + 2.5, BASE_HI)]).buffer(R_IN).buffer(-R_IN).buffer(-4.0).buffer(4.0).simplify(0.02)


@lru_cache(None)
def base_plan():
    """받침판 앞면(막대 홈을 비움)"""
    return base_out().difference(box(-N_HALF - G_SIDE, 0.0, N_HALF + G_SIDE, 200.0))


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판과 막대 홈, 끝에 귀 둘이 달린 굴대, 눈금"""
    m = K.prism(base_out(), 0.0, Z_BASE) - _along(groove_prof(), 0.0, 200.0)
    m = m + _cyl(SH_R, Z_BASE - 0.01, ear_top(Z_EAR), *O1, 96) + ears(E1, Z_EAR, *O1)
    m = m - mark_cutter(O1, *TICK_R, [H_ANG + T_HI - TICK_STEP * k for k in range(6)], Z_BASE - 0.6, Z_BASE + 1.0)
    for y in _KS["ys"]:
        m = m - mf.Manifold.cube((TICK_X[1] - TICK_X[0], 1.0, 1.6)).translate((TICK_X[0], y + B_HI - 0.5, Z_BASE - 0.6))
    for h in (H_STOP,) + H_PEG:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BASE + 1, *K.hole(h), 32)
    return m - _cyl(K.SKEWER_D / 2 + 0.3, Z_FLOOR, Z_BASE + 1, *SS, 32)      # 멈춤 꼬치가 지날 자리만 조금 넓힘


_KS = kin_stats()


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in (H_STOP,) + H_PEG:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {h: f"받침 꼬치 {h}" for h in H_PEG}
STATIC = ("받침판", "멈춤 꼬치", "뒤판", "바닥판") + tuple(PEG_NAMES.values())


@lru_cache(None)
def statics():
    d = {"받침판": base_asm(), "멈춤 꼬치": _sk(*SS, SK_BACK, PEG_TOP)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, PEG_TOP)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def hand_at(th):
    q = rot(HAN, th * DEG)
    return O1[0] + q[0], O1[1] + q[1]


def bar_at(y):
    return bar_local().translate((0.0, float(y), 0.0))


def arm_at(th):
    return _place(arm_local(), th, *O1)


def movers(t):
    return {"세로 막대": bar_at(t["y"]), "굽은 홈 팔": arm_at(t["th"]), "손잡이 꼬치": _sk(*hand_at(t["th"]), HS, Z_TIP)}


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


def overlaps(d):
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"} or (p in STATIC and q in STATIC and p != "받침판"):
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    worst, who, ts = 0.0, "", sweep(81)
    for t in ts:
        v, w = overlaps(all_solids(t))
        if v > worst:
            worst, who = v, f"{w}({t['th']:.0f}도)"
    return worst, who, len(ts)


# ═════════════════ 실제 입체로 잰 움직임 ═════════════════
def _bis(f, lo, hi, n=16):
    """f(lo) 거짓, f(hi) 참일 때 바뀌는 자리"""
    for _ in range(n):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if f(m) else (m, hi)
    return (lo + hi) / 2


@lru_cache(None)
def solid_kin():
    """실제 입체 대조: 팔 입체를 세워 두고 막대 입체를 위아래로 옮겨 홈 벽에 닿는 거리를 재어, 가운데 높이가 원본 식과 어긋나는 양의 최댓값(mm). 그리고 [(팔 각, 막대가 노는 거리 mm, 팔이 헛도는 각 도)]"""
    w, play = 0.0, []
    for th in np.linspace(T_LO, T_HI, 17):
        t = pose(float(th))
        j, s = arm_at(t["th"]), bar_at(t["y"])
        a, b = (_bis(lambda x, sg=sg: hit(bar_at(t["y"] + sg * x), j) > 1e-4, 0.0, 1.5) for sg in (1, -1))
        c = [_bis(lambda x, sg=sg: hit(arm_at(t["th"] + sg * x), s) > 1e-4, 0.0, 6.0) for sg in (1, -1)]
        w = max(w, abs(a - b) / 2)
        play.append((float(th), a + b, sum(c)))
    return w, play


@lru_cache(None)
def stop_solid():
    """멈추는 각(도): (낮은 쪽 = 막대가 멈춤 꼬치에 닿음, 높은 쪽 = 핀이 홈 위 끝에 닿음). 입체를 옮겨 잼"""
    s = statics()["멈춤 꼬치"]
    lo = _bis(lambda x: hit(bar_at(pose(T_LO - x)["y"]), s) > 1e-3, 0.0, 3.0)
    top = bar_at(pose(T_HI)["y"])
    return T_LO - lo, T_HI + _bis(lambda x: min(hit(arm_at(T_HI + x), top.translate((0.0, float(dy), 0.0))) for dy in np.linspace(-1.0, 1.0, 21)) > 1e-3, 0.0, 6.0)


# ═════════════════ 무게 ═════════════════
@lru_cache(None)
def mass():
    """팔(손잡이 꼬치까지): (그램, 무게중심 x, y, 축 둘레 관성 g mm2), 막대: 그램. 꽉 찬 무게(가장 무거운 쪽)"""
    q = K.to_mesh(arm_local())
    m, c = q.volume * RHO, q.center_mass
    i = float(q.moment_inertia[2][2]) * RHO + m * (c[0] ** 2 + c[1] ** 2)
    h = math.pi * K.SKEWER_D ** 2 / 4 * SK_HAN * 0.7e-3
    w = m + h
    return dict(J=(w, (m * c[0] + h * HAN[0]) / w, (m * c[1] + h * HAN[1]) / w, i + h * CR ** 2), B=bar_local().volume() * RHO)


# ═════════════════ 힘(모든 접촉 같은 마찰) ═════════════════
ZH1 = (A0 + ZB1) / 2                              # 팔 가운데 통의 가운데 높이
EAR_N = 1 / math.cos(CONE * DEG)                   # 귀의 50도 비탈이 앞으로 1 을 버틸 때 누르는 힘
KT1 = max((HUB_P + EAR_N * (SH_R + EAR_OUT)) / (HUB_P + SH_R + EAR_OUT), 2 * RB / (ZB1 - A0))      # 기울이는 힘 1 이 만드는 마찰 돌림힘: 둥근 판 뒷면과 귀가 버틸 때, 구멍 두 끝이 버틸 때 가운데 나쁜 쪽
R_BACK = CR + HB_R                                 # 팔을 뒤로 누를 때 받침판에 닿는 가장 먼 자리
Z_SLOPE = Z_SL + (F_HALF - N_HALF) / 2             # 막대 비탈의 가운데 높이
L_BAR = B_HI - B_LO                    # 막대는 늘 통째로 홈 속


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def contact(th, dr, mu):
    """팔을 dr(+1 반시계) 쪽으로 돌릴 때 홈 벽이 핀을 미는 힘(누르는 힘 1 뉴턴에): (힘 벡터, 막대를 움직이는 쪽 몫, 팔이 버텨야 하는 팔 mm, 누르는 쪽)"""
    y, v = pin_h(th), ratio(th) * dr
    p, q = slot_pt(th + 0.02), slot_pt(th - 0.02)
    tg = rot((p[0] - q[0], p[1] - q[1]), th * DEG)
    tg = (tg[0] / math.hypot(*tg), tg[1] / math.hypot(*tg))
    vj, vp = (-dr * y, dr * BD), (0.0, v)
    n = (-tg[1], tg[0])
    if n[0] * vj[0] + n[1] * vj[1] < 0:
        n = (-n[0], -n[1])
    s = math.copysign(1.0, (vj[0] - vp[0]) * tg[0] + (vj[1] - vp[1]) * tg[1])
    F = (n[0] + mu * s * tg[0], n[1] + mu * s * tg[1])
    return F, math.copysign(1.0, v) * F[1], dr * _cross((BD, y), F), n


def bar_drag(F, mu, along=None):
    """막대가 받침판 홈에서 받는 마찰(누르는 힘 1 에). 핀 끝 모서리만 닿는 나쁜 경우: 옆 힘은 홈의 앞 모서리가 받고, 핀이 그보다 앞이라 막대가 앞뒤로 비틀림
    -> 한쪽 비탈(45도: 앞 힘 N 에 누르는 힘 1.41 N, 옆으로 N 을 더함)과 반대쪽 바닥이 버팀. 막대 길이 쪽으로 젖혀지는 몫도 두 끝의 비탈과 바닥이 버팀"""
    zp, fx, r2 = PIN_TOP - PIN_CH, abs(F[0]), math.sqrt(2)
    N = fx * (zp - B1) / (2 * F_HALF + B1 - Z_SLOPE)
    W = fx + N
    tot = W + N * r2 + N
    zc = (W * B1 + N * r2 * Z_SLOPE + N * B0) / max(tot, 1e-9)      # 마찰이 걸리는 평균 높이
    pitch = abs(F[1] if along is None else along) * (zp - zc) / L_BAR * (r2 + 1)
    return mu * (tot + pitch)


def bar_den(th, dr, mu):
    """누르는 힘 1 이 막대를 미는 데 남는 힘"""
    F, fv, _, _ = contact(th, dr, mu)
    return fv - bar_drag(F, mu)


def hand_den(mu, z, deg, kind):
    """손 1 N 이 팔을 돌리는 데 남기는 돌림힘. 접선에서 deg 만큼 비스듬(kind: 옆 = 축 쪽으로, 뒤 = 뒤판 쪽으로 누름, 앞 = 앞으로 당김)"""
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    if kind == "뒤":                                    # 누르는 몫은 손잡이 바로 뒤의 받침판이 받음
        return CR * c - mu * (KT1 * (z - ZH1) * c + RB * c + R_BACK * s)
    if kind == "앞":                                    # 당기는 몫은 귀가 받음(젖히는 힘과 함께)
        return CR * c - mu * (KT1 * math.hypot((z - ZH1) * c, CR * s) + RB * c + EAR_N * (SH_R + EAR_OUT) * s)
    return CR * c - mu * (KT1 * (z - ZH1) + RB)


HANDS = [(z, d, k) for z in (Z_NEAR, Z_HAND, Z_TIP) for d, k in ((0.0, "옆"), (15.0, "옆"), (15.0, "뒤"), (15.0, "앞"))]
TH_ALL = tuple(float(a) for a in np.round(np.arange(T_LO, T_HI + 0.01, 1.0), 1)) + tuple(float(a) for a in np.round(np.arange(T_LO, T_LO + 4, 0.1), 1)) + tuple(float(a) for a in np.round(np.arange(T_HI - 4, T_HI + 0.01, 0.1), 1))      # 두 끝 둘레는 0.1도마다


@lru_cache(None)
def lock_mu():
    """잠기기 시작하는 마찰: (전체, 손 힘 열두 경우, 핀과 홈과 막대만, 그 팔 각)"""
    each = [_bis(lambda m, h=h: hand_den(m, *h) <= 0, 0.05, 5.0, 24) for h in HANDS]
    mech = min((_bis(lambda m, a=a, d=d: bar_den(a, d, m) <= 0, 0.05, 5.0, 16), a) for a in TH_ALL[::2] for d in (1, -1))
    return min(min(each), mech[0]), each, mech[0], mech[1]


def orig_lock():
    """원본 자리(막대가 축에서 8.75 mm, 모든 치수 그대로)에서 같은 셈을 하면 잠기는 마찰"""
    w = 9.0
    for th in np.arange(T_LO, T_HI, 2.0):
        a = math.atan2(ratio(th) - M_D * SC, pin_h(th))
        n, t = (-math.sin(a), math.cos(a)), (math.cos(a), math.sin(a))
        w = min(w, _bis(lambda m: n[1] - m * t[1] - bar_drag((n[0] - m * t[0], n[1] - m * t[1]), m) <= 0, 0.05, 3.0, 16))
    return w


@lru_cache(None)
def hand_need(mu, load=0.0, hz=0.0):
    """손이 내야 하는 가장 큰 힘(N): 부품 무게 + 막대를 막는 짐 load + 1초에 hz 번 오갈 때의 빨라짐(모두 나쁜 쪽으로 더함). 잠기면 None"""
    den, w, mj, mb = min(hand_den(mu, *h) for h in HANDS), 0.0, mass()["J"], mass()["B"]
    amp, om = (T_HI - T_LO) / 2 * DEG, 2 * math.pi * hz
    for th in TH_ALL:
        x = max(-1.0, min(1.0, (th - (T_HI + T_LO) / 2) / ((T_HI - T_LO) / 2)))
        aj, vj = -amp * x * om ** 2, amp * om * math.sqrt(1 - x * x)
        dr2 = (ratio(th + 0.1) - ratio(th - 0.1)) / 0.2 / DEG
        ab = abs(ratio(th) * aj) + abs(dr2) * vj * vj
        gj = abs(rot((mj[1], mj[2]), th * DEG)[0]) * mj[0] * G9 + mj[3] * 1e-6 * abs(aj) + mu * RB * mj[0] * (G9 + 1e-6 * math.hypot(mj[1], mj[2]) * (abs(aj) + vj * vj))
        gb = mb * (G9 + 1e-6 * ab) + load
        gb += mu * 2.42 * gb * (PIN_TOP - B0) / L_BAR
        for d in (1, -1):
            F, _, tj, _ = contact(th, d, mu)
            q = bar_den(th, d, mu)
            if q <= 0 or den <= 0:
                return None
            w = max(w, (gj + gb / q * (max(tj, 0.0) + mu * math.hypot(*F) * (RB + KT1 * (ZH1 - A0)))) / den)
    return w


MUS = (0.0, 0.2, 0.3, 0.5)


def arm_far():
    return max(math.hypot(*p) for p in outline_pts(arm_plan(), 400))


def outline_pts(g, n=120):
    r = g.exterior
    return [(r.interpolate(k / n, normalized=True).x, r.interpolate(k / n, normalized=True).y) for k in range(n)]


@lru_cache(None)
def pin_peak():
    """억지로 밀 때 핀을 누르는 힘: [(각, 방향, 마찰, 누르는 힘, 힘 벡터, 누르는 쪽)]. 팔의 가장 먼 끝을 10 N 으로 밀고 막대를 HOLD 까지 붙잡음, 또는 막대를 10 N 으로 밀고 팔을 붙잡음"""
    out, far = [], arm_far()
    for mu in MUS:
        for th in TH_ALL:
            for d in (1, -1):
                F, fv, tj, n = contact(th, d, mu)
                push = HAND * far / max(tj, 1e-6)
                hold = HOLD * (1 + mu * 2.42 * (PIN_TOP - B0) / L_BAR) / max(bar_den(th, d, mu), 1e-6)
                out.append((th, d, mu, max(min(push, hold), HAND / max(fv, 1e-6)), F, n))
    return out


def stop_forces():
    """멈춘 데서 팔의 가장 먼 끝을 10 N 으로 더 밀 때: (멈춤 꼬치가 받는 힘, 핀이 홈 위 끝에서 받는 힘). 마찰 0(가장 센 쪽)"""
    far = arm_far()
    F, fv, tj, _ = contact(END_LO, -1, 0.0)
    return HAND * far / tj * fv, HAND * far / pin_h(END_HI)


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


FEM_H = 0.8


def _root_w():
    """핀 밑동(동그라미의 두 옆을 자른 모양)이 옆으로 굽을 때의 단면 계수"""
    x = np.linspace(-N_HALF, N_HALF, 2001)
    return float(np.sum(x * x * 2 * np.sqrt(PIN_R ** 2 - x * x)) * (x[1] - x[0]) / N_HALF)


PIN_W = _root_w()


def slot_tan(th):
    """홈 가운데 줄의 방향(팔 좌표)"""
    p, q = slot_pt(th + 0.02), slot_pt(th - 0.02)
    h = math.dist(p, q)
    return (p[0] - q[0]) / h, (p[1] - q[1]) / h


@lru_cache(None)
def fem_stress():
    """굽은 홈 팔을 평면 응력 유한요소(한 변 FEM_H 네모)로 풀어 가장 큰 주응력(MPa): 굴대 구멍 둘레를 붙들고, 핀이 홈 벽을 미는 힘(pin_peak 의 모든 경우)과 손잡이를 옆으로 미는 10 N 을 나쁜 쪽으로 더함.
    돌려줌 (값, 자리(굽은 팔 0도에서 축에서 잰 mm), 굽은 팔 각, 마찰, 요소 수)"""
    h, E, nu = FEM_H, 2300.0, 0.35
    g, disc = arm_plan(), circ(HUB_R)
    x0, y0, x1, y1 = g.bounds
    nx, ny = int((x1 - x0) / h) + 1, int((y1 - y0) / h) + 1
    X, Y = np.meshgrid(x0 + (np.arange(nx) + 0.5) * h, y0 + (np.arange(ny) + 0.5) * h, indexing="ij")
    on = shapely.contains_xy(g, X, Y)
    th = np.where(shapely.contains_xy(disc, X, Y), AHUB - A0, A1 - A0) * on
    D = E / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
    XI = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)], float)

    def bmat(a, b):
        dN = np.stack([XI[:, 0] * (1 + b * XI[:, 1]), XI[:, 1] * (1 + a * XI[:, 0])]) / 4 * 2 / h
        B = np.zeros((3, 8))
        B[0, 0::2], B[1, 1::2], B[2, 0::2], B[2, 1::2] = dN[0], dN[1], dN[1], dN[0]
        return B
    # 굽힘에 뻣뻣해지지 않게 두 휨 모양을 더한 요소(안쪽 자유도는 미리 없앰)
    Kuu, Kua, Kaa = np.zeros((8, 8)), np.zeros((8, 4)), np.zeros((4, 4))
    for a, b in itertools.product((-1 / math.sqrt(3), 1 / math.sqrt(3)), repeat=2):
        B, G = bmat(a, b), np.zeros((3, 4))
        G[0, 0] = G[2, 1] = -2 * a * 2 / h
        G[2, 2] = G[1, 3] = -2 * b * 2 / h
        Kuu, Kua, Kaa = Kuu + B.T @ D @ B * h * h / 4, Kua + B.T @ D @ G * h * h / 4, Kaa + G.T @ D @ G * h * h / 4
    ke = Kuu - Kua @ np.linalg.solve(Kaa, Kua.T)
    m = 2 * (ny + 1)                                    # 세로 줄 하나의 자유도: 줄마다 이어진 띠 꼴로 풂
    dg, up = np.zeros((nx + 1, m, m)), np.zeros((nx, m, m))
    for i in range(nx):
        for j in np.nonzero(on[i])[0]:
            k = ke * th[i, j]
            L = np.array([2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 3])
            a, b = [0, 1, 6, 7], [2, 3, 4, 5]
            dg[i][np.ix_(L, L)] += k[np.ix_(a, a)]
            dg[i + 1][np.ix_(L, L)] += k[np.ix_(b, b)]
            up[i][np.ix_(L, L)] += k[np.ix_(a, b)]
    NX, NY = np.meshgrid(x0 + np.arange(nx + 1) * h, y0 + np.arange(ny + 1) * h, indexing="ij")
    used = np.einsum("ijj->ij", dg)[:, 0::2] > 0
    fix = (np.hypot(NX, NY) < RB + 0.9 * h) | ~used
    ii, jj = np.nonzero(fix)
    dg[ii, 2 * jj, 2 * jj] += 1e9
    dg[ii, 2 * jj + 1, 2 * jj + 1] += 1e9
    free = used & ~fix
    us = [float(a) for a in np.linspace(T_LO, T_HI, 18)]
    keys = [(u, s) for u in us for s in (1, -1)]
    R = np.zeros((nx + 1, m, 2 * len(keys) + 1))

    def spread(c, col, f, r=2.6):
        w = (np.hypot(NX - c[0], NY - c[1]) < r) & free
        i, j = np.nonzero(w)
        R[i, 2 * j, col] += f[0] / len(i)
        R[i, 2 * j + 1, col] += f[1] / len(i)
    for q, (u, s) in enumerate(keys):
        p, t = slot_pt(u), slot_tan(u)
        c = (p[0] - s * t[1] * (HW + 1.0), p[1] + s * t[0] * (HW + 1.0))
        spread(c, 2 * q, (1.0, 0.0))
        spread(c, 2 * q + 1, (0.0, 1.0))
    spread(HAN, 2 * len(keys), (-HAND * math.sin(H_ANG * DEG), HAND * math.cos(H_ANG * DEG)), 4.0)
    inv, y = [], []
    for i in range(nx + 1):
        S, r = dg[i], R[i]
        if i:
            z = up[i - 1].T @ inv[-1]
            S, r = S - z @ up[i - 1], r - z @ y[-1]
        inv.append(np.linalg.inv(S))
        y.append(r)
    U = [None] * (nx + 1)
    for i in range(nx, -1, -1):
        U[i] = inv[i] @ (y[i] - (up[i] @ U[i + 1] if i < nx else 0.0))
    U = np.stack(U)
    I, J = np.nonzero(on & (np.hypot(X, Y) > RB + 1.5))
    el = np.stack([U[I, 2 * J], U[I, 2 * J + 1], U[I + 1, 2 * J], U[I + 1, 2 * J + 1], U[I + 1, 2 * J + 2], U[I + 1, 2 * J + 3], U[I, 2 * J + 2], U[I, 2 * J + 3]], 1)
    P = [(a, b) for a in (-0.9, 0.9) for b in (-0.9, 0.9)]
    sg = np.stack([np.einsum("ab,nbc->nac", D @ bmat(a, b), el) for a, b in P], 1)      # 요소마다 네 귀 가까이에서
    best, big = (0.0,), {}
    for c in pin_peak():                                # 홈 자리·방향·마찰마다 가장 센 것 하나
        k = (min(us, key=lambda v: abs(v - c[0])), c[1], c[2])
        big[k] = max(big.get(k, c), c, key=lambda v: v[3])
    for th_, d, mu, N, F, n in big.values():
        u = th_
        t = slot_tan(u)
        nl = rot(n, -th_ * DEG)
        side = 1 if -nl[0] * -t[1] + -nl[1] * t[0] > 0 else -1      # 벽은 핀을 미는 쪽의 반대편에 있음
        f = rot(F, -th_ * DEG)
        q = keys.index((min(us, key=lambda v: abs(v - u)), side))
        for hs in (1, -1):
            s = sg[..., 2 * q] * -N * f[0] + sg[..., 2 * q + 1] * -N * f[1] + hs * sg[..., -1]
            p1 = np.abs((s[..., 0] + s[..., 1]) / 2) + np.hypot((s[..., 0] - s[..., 1]) / 2, s[..., 2])
            k = int(np.argmax(p1.max(1)))
            if p1[k].max() > best[0]:
                best = (float(p1[k].max()), (float(X[I[k], J[k]]), float(Y[I[k], J[k]])), th_, mu, int(on.sum()), N)
    return best


@lru_cache(None)
def ear_loads():
    """앞으로 10 N 당기거나(판의 어느 점이든) 손잡이 끝을 가장 나쁜 쪽으로 밀 때, 막대를 앞으로 당겨 팔을 밀 때 귀 하나가 받는 힘(N). 가운데 둥근 판의 뒷면 가장자리를 축으로 젖히고 두 귀가 거리에 비례해 버팀"""
    def one(m, a):
        l1, l2 = HUB_P + RB * math.cos(a), HUB_P - RB * math.cos(a)
        return m * max(l1, l2) / (l1 * l1 + l2 * l2)
    w = one(HAND * math.hypot(Z_TIP - A0, CR + HUB_P), 0.0)
    for th in np.arange(T_LO, T_HI + 1, 6.0):
        for p in outline_pts(arm_plan()):
            q = rot(p, th * DEG)
            w = max(w, one(HAND * (math.hypot(*q) + HUB_P), math.atan2(q[1], q[0]) - E1 * DEG))
    return w


def cut_bend(g, t, start, load=HAND):
    """판 g(축이 원점)의 끝을 앞으로 load 로 당길 때, 가운데 통 바깥에서 가로로 자른 단면마다 휨과 비틀림을 더한 응력의 최댓값"""
    w = 0.0
    for a in np.arange(0.0, 360.0, 15.0):
        h = affinity.rotate(g, -a, origin=(0, 0))
        far = h.bounds[2]
        for c in np.arange(start, far - 5, 1.5):
            for q in getattr(h.intersection(box(c, -200, far + 1, 200)), "geoms", [h.intersection(box(c, -200, far + 1, 200))]):      # 자른 줄 바깥에 남는 덩어리마다
                cut = q.intersection(LineString([(c + 1e-6, -200), (c + 1e-6, 200)]))
                if cut.is_empty or cut.length < 0.5:
                    continue
                b, x1, ym = cut.length, q.bounds[2], (cut.bounds[1] + cut.bounds[3]) / 2
                tq = max(abs(q.bounds[1] - ym), abs(q.bounds[3] - ym)) if cut.geom_type == "LineString" else 0.0
                w = max(w, math.hypot(load * (x1 - c) / (b * t * t / 6), math.sqrt(3) * load * tq / (b * t * t / 3)))
    return w


@lru_cache(None)
def stress_rows():
    pk = pin_peak()
    N = max(p[3] * math.hypot(*p[4]) for p in pk)       # 핀이 받는 힘(마찰 몫까지)
    e1 = ear_loads()
    root = EAR_OUT * math.tan(CONE * DEG) + EAR_T
    t, hb = A1 - A0, 2 * HARM
    fp, fe = stop_forces()
    N = max(N, fe)
    zs, fem = _w(K.SKEWER_D), fem_stress()
    m1 = max(HAND * math.hypot(Z_TIP - Z_BASE, CR), HAND * (arm_far() + 1.0)) + N * (AHUB - Z_BASE)
    slope = lambda t: max((6 * d / (10.0 * (t + d) ** 2) + 1 / (10.0 * (t + d))) for d in np.linspace(0.0, F_HALF - N_HALF, 45))      # 끝 두께 t 인 45도 비탈의 끝을 누르는 힘 1 이 만드는 응력(굽힘과 자름을 더함, 길이 10 mm 만 버틸 때)
    fl = N * (PIN_TOP - B1) / (2 * F_HALF) + 2 * HAND      # 비탈 턱 한쪽이 받는 앞 힘: 핀의 비틀기 + 막대를 앞으로 당기는 손(지렛대로 두 배)
    return [
        ("굴대 뿌리", m1 / _w(2 * SH_R), LIM_X),
        ("굴대의 귀", e1 * EAR_OUT / (EAR_W * root ** 2 / 6), LIM_X),
        ("핀 뿌리(핀 끝만 닿을 때)", N * (PIN_TOP - B1) / PIN_W, LIM_X),
        (f"굽은 팔 판(유한요소 {fem[4]}개, {fem[2]:.0f}도, 마찰 {fem[3]:g})", fem[0], LIM_P),
        ("굽은 팔 판 앞으로 휨(끝을 앞으로 당김)", cut_bend(arm_plan(), t, HUB_R), LIM_P),
        ("손잡이 팔 휨과 비틀림", math.hypot(HAND * (CR - HUB_P + 5.0) / (t * hb ** 2 / 6) + HAND * (Z_TIP - A0) / (hb * t ** 2 / 6), math.sqrt(3) * HAND * (Z_TIP - A0) / (hb * t ** 2 / 4)), LIM_P),
        ("받침판(굴대 둘레)", m1 / (35.0 * Z_BASE ** 2 / 6), LIM_P),
        ("막대 홈의 비탈 턱(길이 10 mm 만 버틸 때, 층 사이)", fl * slope(Z_BASE - Z_SL - (F_HALF - N_HALF)), LIM_X),
        ("막대 비탈(길이 10 mm 만 버틸 때, 층 사이)", fl * slope(Z_SL - G_SIDE - G_SL - B0), LIM_X),
        ("막대의 좁은 앞쪽 밑동(핀이 비틀 때 길이 10 mm 만 버팀, 층 사이)", N * (PIN_TOP - B1) / (10.0 * (2 * N_HALF) ** 2 / 6), LIM_X),
        ("막대를 앞뒤로 굽힘(끝을 앞으로 당김)", HAND * max(B_HI, -B_LO) / (2 * N_HALF * (B1 - B0) ** 2 / 6), LIM_P),
        ("손잡이 꼬치", HAND * (Z_TIP - AHAN) / zs, LIM_SK),
        (f"멈춤 꼬치(손잡이를 억지로 더 밀 때 {fp:.0f} 뉴턴)", fp * (PEG_ZR - Z_FLOOR) / zs, LIM_SK),
        ("손잡이 구멍 끝 비탈 턱(꼬치를 50 뉴턴으로 밀 때)", HOLD / (math.pi * (K.FIT_D - (HS - A0)) * (HS - A0)), LIM_X),
    ]


def peg_pull(poly, pegs, loads):
    """받침판 꼬치 뽑힘(n134 의 peg_pull_multi 와 같은 셈, 한꺼번에). loads (경우 수, 힘 수, 6 = 점과 힘). 경우마다 꼬치 하나가 받는 뽑는 힘"""
    pts = np.array(orient(poly.convex_hull).exterior.coords)[:-1]
    P, F = loads[..., :3], loads[..., 3:]
    best = np.maximum(F[..., 2].sum(1), 0.0) / len(pegs)
    for a, b in zip(pts, np.roll(pts, -1, axis=0)):
        e = (b - a) / np.linalg.norm(b - a)
        nr, A, e3 = np.array([-e[1], e[0]]), np.array([*a, 0.0]), np.array([*e, 0.0])
        M = (np.cross(P - A, F) @ e3).sum(1)
        ds = np.maximum((np.array(pegs) - a) @ nr, 0.0)
        best = np.maximum(best, np.maximum(M, 0.0) * ds.max() / max((ds ** 2).sum(), 1e-9))
    return best



DIRS = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def anchor_loads():
    """받침판에 걸리는 힘의 경우: 손 10 N 은 26방향"""
    out, no = {k: [] for k in ("손잡이", "막대를 붙잡고 손잡이", "굽은 팔의 끝", "막대")}, (0.0,) * 6
    pts = outline_pts(arm_plan(), 24)
    for t in sweep(9):
        h, y = (*hand_at(t["th"]), Z_TIP), t["y"]
        for dv in DIRS:
            f = tuple(HAND * x for x in dv)
            out["손잡이"].append([(*h, *f), no])
            for s in (1, -1):
                out["막대를 붙잡고 손잡이"].append([(*h, *f), (0.0, y, B1, 0.0, s * HOLD, 0.0)])
            for q in (B_LO, 0.0, B_HI):
                out["막대"].append([(0.0, y + q, PIN_TOP, *f), no])
            for p in pts:
                q = rot(p, t["th"] * DEG)
                out["굽은 팔의 끝"].append([(O1[0] + q[0], O1[1] + q[1], A1, *f), no])
    return {k: np.array(v) for k, v in out.items()}


@lru_cache(None)
def anchor_pull():
    return {k: float(peg_pull(base_out().simplify(0.2), [K.hole(h) for h in (H_STOP,) + H_PEG], v).max()) for k, v in anchor_loads().items()}


# ═════════════════ 안 빠짐 ═════════════════
def first_touch(m, o, zmax=3.0):
    """앞으로 옮길 때 처음 닿는 거리(mm). zmax 까지 0.05 mm 씩"""
    for z in np.arange(0.0, zmax, 0.25):
        if hit(up_(m, z), o) > 1e-3:
            return next((float(x) for x in np.arange(max(z - 0.25, 0.0), z, 0.05) if hit(up_(m, x), o) > 1e-3), float(z))
    return zmax


@lru_cache(None)
def keep_report():
    """[(무엇, 처음 닿는 거리의 최댓값, 더 갔을 때 막는 것과 겹치는 부피의 최솟값)]"""
    st, out = statics(), []
    b, ds, ts = st["받침판"], [movers(t) for t in sweep(9)], sweep(9)
    for k, n in (("굽은 홈 팔", "굽은 홈 팔은 앞으로 굴대의 귀 둘에"), ("세로 막대", "세로 막대는 앞으로 홈의 비탈 턱에")):
        z0 = [first_touch(d[k], b) for d in ds]
        out.append((n, max(z0), min(hit(up_(d[k], z + e), b) for d, z in zip(ds, z0) for e in (0.3, 0.8, 1.5))))
    out.append(("세로 막대는 위아래로 굽은 홈 벽에", 0.0, min(hit(bar_at(t["y"] + e), d["굽은 홈 팔"]) for t, d in zip(ts, ds) for e in (-6.0, -3.0, -1.0, 1.0, 3.0, 6.0))))
    out.append(("끼우는 각으로 돌면 막대가 내려가다 멈춤 꼬치에", 0.0, min(hit(bar_at(pose(END_LO - e)["y"]), st["멈춤 꼬치"]) for e in (1.5, 3.0, 6.0, 12.0))))
    top = [bar_at(pose(END_HI)["y"] + dy) for dy in np.linspace(-3.0, 3.0, 25)]
    out.append(("반대로 더 돌면 핀이 홈 위 끝에", 0.0, min(hit(arm_at(END_HI + e), q) for e in (2.0, 4.0, 8.0) for q in top)))
    up = [up_(d["굽은 홈 팔"], AXF) for d in ds]           # 팔이 귀에 닿을 만큼 앞으로 나와도 핀이 홈 속에
    out.append(("팔을 앞으로 끝까지 당겨도 핀은 홈 속에", 0.0, min(hit(bar_at(t["y"] + e), u) for t, u in zip(ts, up) for e in (-1.0, 1.0))))
    return out


@lru_cache(None)
def ear_cover():
    """귀가 통의 구멍 가장자리를 덮는 넓이(제곱 mm)의 최솟값(귀 하나씩), 끼우는 각에서의 넓이"""
    def one(a, half):
        h = affinity.rotate(circ(HUB_R).difference(key_hole(E1 - KEY)), a, origin=(0, 0))
        q = ear_plan(E1).intersection(affinity.rotate(box(0.0, -20.0, 20.0, 20.0), E1 + 180.0 * half, origin=(0, 0)))
        return h.intersection(q).area
    return min(one(t["th"], k) for t in sweep(81) for k in (0, 1)), max(one(KEY, k) for k in (0, 1))


# ═════════════════ 놀음으로 이웃과 닿나 ═════════════════
AXF = EAR_GAP + CLR * math.tan(CONE * DEG)           # 팔이 제자리에서 앞으로 노는 양
AX1 = AXF + A0 - Z_BASE                             # 앞뒤로 노는 양 모두
TILT1 = min(2 * CLR / (ZB1 - A0), AX1 / (HUB_P + RB))      # 기우는 각(라디안): 구멍 틈이나 귀 틈 가운데 먼저 닿는 쪽
JOINTS = {frozenset(p) for p in [("받침판", "세로 막대"), ("받침판", "굽은 홈 팔"), ("세로 막대", "굽은 홈 팔"), ("굽은 홈 팔", "손잡이 꼬치"), ("세로 막대", "멈춤 꼬치")]}


def pin_grip():
    """팔이 가장 많이 들릴 때(귀 틈만큼 나오고 핀 쪽이 들리게 기욺) 핀 끝이 홈 벽과 겹쳐 있는 높이(mm)"""
    far = max(math.hypot(*slot_pt(a)) for a in (T_LO, T_HI)) + HW
    return PIN_TOP - PIN_CH - (A0 + AXF + TILT1 * far) - (B0 - Z_FLOOR)      # 막대는 홈 바닥까지 물러남


def deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤)"""
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = d["받침판"] = (0.0, 0.0, 0.0)
    d["굽은 홈 팔"] = (CLR + TILT1 * (AHUB - A0), AXF + TILT1 * arm_far(), A0 - Z_BASE)      # 뒤로는 받침판이 팔 끝까지 받침
    d["손잡이 꼬치"] = (CLR + TILT1 * (Z_TIP - A0), AXF + TILT1 * CR, A0 - Z_BASE)
    d["세로 막대"] = (G_SIDE, G_SIDE + G_SL, B0 - Z_FLOOR)
    return d


@lru_cache(None)
def play_hits():
    """맞닿아 움직이는 짝 밖의 모든 쌍: 두 부품이 저마다 나쁜 쪽으로 움직인 몫을 한 부품에 몰아 실제 입체를 옮겨 봄(n179 와 같음). (겹친 부피의 최댓값, 어디, 살펴본 쌍)"""
    dl, worst, who, seen = deltas(), 0.0, "", set()
    for t in sweep(17):
        d = all_solids(t)
        for p, q in itertools.combinations(d, 2):
            if frozenset((p, q)) in JOINTS or (p in STATIC and q in STATIC) or not _bb_hit(d[p], d[q], 7.0) or d[p].min_gap(d[q], 7.0) >= 7.0:
                continue
            seen.add((p, q))
            side = dl[p][0] + dl[q][0]
            for fz in (dl[p][1] + dl[q][2], -(dl[p][2] + dl[q][1])):
                for k, z in itertools.product(range(8), (0.0, 0.5, 1.0)):
                    v = hit(d[p].translate((side * math.cos(k * math.pi / 4), side * math.sin(k * math.pi / 4), z * fz)), d[q])
                    if v > worst:
                        worst, who = v, f"{p}~{q}({t['th']:.0f}도)"
    return worst, who, sorted(seen)



# ═════════════════ 손가락 자리와 끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    """손잡이 끝을 감싼 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것: (거리, 무엇, 각)"""
    best, who, at = 40.0, "", 0.0
    for t in sweep(81):
        d = all_solids(t)
        fz = _cyl(FING_D / 2, Z_TIP - FING_L, Z_TIP, *hand_at(t["th"]), 48)
        for k, m in d.items():
            if k == "손잡이 꼬치" or not _bb_hit(fz, m, best):
                continue
            g = float(fz.min_gap(m, 40.0))
            if g < best:
                best, who, at = g, k, t["th"]
    return best, who, at



# ═════════════════ 손가락 끼임: 공통 셈(scratch/pinch/PINCH-METHOD.txt 의 pinch_ref 그대로) ═════════════════
SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                         # 좁은 자리를 다시 볼 때의 점 간격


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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, pairs=None):
    """bodies: 이름 → (함께 움직이는 무리, 자기 좌표의 윤곽(shapely), 앞면 높이)
    place(무리, k) → (돌린 각 라디안, (x, y)): k 번째 자세, k = 0..n-1
    travel(무리 가, 무리 나) → 길이 n 배열: k 에서 k+1 자세로 가는 동안 손이 간 거리 mm(손 대는 자리가 여럿이면 가장 큰 것)
    cyclic: 마지막 자세 다음이 처음 자세인가.  skip: 볼 필요 없는 짝(frozenset 의 모임)
    cover: 두 몸 가운데 낮은 쪽 앞면보다 앞으로 나온 몸이 손가락 길을 막는 것으로 셈(False 면 안 막음 = 더 엄함)
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록.  pairs: 이 순서쌍만 셈(일을 여러 파이썬에 나눌 때만 씀. 셈은 그대로)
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
        if (pairs is not None and (a, b) not in pairs) or bodies[a][0] == bodies[b][0] or frozenset((a, b)) in skip or not (mv[a].any() or mv[b].any()):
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


def nip_bodies(more=0.0):
    """이름 -> (무엇과 함께 움직이나, 앞에서 본 윤곽(구멍까지), 앞면 높이). more = 움직이는 부품을 부풀린 양(출력 오차)"""
    skr, g = K.SKEWER_D / 2, lambda q: q.buffer(more) if more else q
    d = {"굽은 홈 팔": ("J", g(arm_out().difference(slot())), A1), "팔 가운데 통": ("J", g(circ(HUB_R)), AHUB), "손잡이 통": ("J", g(circ(HB_R, HAN)), AHAN), "손잡이": ("J", circ(skr, HAN), Z_TIP),
         "세로 막대": ("B", g(bar_out()), B1), "핀": ("B", g(circ(PIN_R)), PIN_TOP),
         "굴대": ("fix", ear_plan(E1, O1), ear_top(Z_EAR)), "받침판": ("fix", base_plan(), Z_BASE), "멈춤 꼬치": ("fix", circ(skr, SS), PEG_TOP),
         "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 54.0)}
    for h, nm in PEG_NAMES.items():
        d[nm] = ("fix", circ(skr, K.hole(h)), PEG_TOP)
    return d


NP = 720                                           # 갔다가 돌아오는 자세 수(한 걸음 0.28도)


@lru_cache(None)
def pinch(more=0.0, part=0, of=1, thin=False):
    """{(가, 나): (누르는 힘, 팔 각, 벌어진 각, 점)}. 손은 팔의 가장 먼 끝을 밂(손잡이보다 셈). first=False: 다른 몸에 이미 덮인 자리도 빼지 않고 모두 셈.
    part, of: 짝을 of 묶음으로 나눈 것 가운데 하나(셈은 그대로). thin: 가는 손가락(지름 10 이 7.5 로 눌림) 참고 값"""
    global FING_D, SQUEEZE
    keep = FING_D, SQUEEZE
    FING_D, SQUEEZE = (10.0, 7.5) if thin else keep
    ts = [pose(float(END_LO + (END_HI - END_LO) * (1 - abs(1 - 2 * k / NP)))) for k in range(NP)]
    where = lambda gr, k: {"J": (ts[k]["th"] * DEG, O1), "B": (0.0, (0.0, ts[k]["y"])), "fix": (0.0, (0.0, 0.0))}[gr]   # noqa: E731
    bs = nip_bodies(more)
    two = [p for p in itertools.combinations(bs, 2) if bs[p[0]][0] != bs[p[1]][0]]
    mine = {q for i, p in enumerate(two) if i % of == part for q in (p, p[::-1])}
    r = pinch_ref(bs, where, NP, lambda a, b: np.full(NP, arm_far() * 2 * (END_HI - END_LO) / NP * DEG), first=False, pairs=mine, squeeze=SQUEEZE)
    FING_D, SQUEEZE = keep
    return {k: (v["F"], ts[v["at"][0]]["th"], v["ang"], v["pt"]) for k, v in r.items()}


@lru_cache(None)
def slit_open():
    """실제 받침판 입체를 앞면 바로 밑에서 자른 단면의 빈 자리에 들어가는 가장 큰 동그라미의 지름(mm)"""
    gap = base_out().buffer(-0.05).difference(K.D.man_slice(base_asm(), Z_BASE - 0.7))
    return 2 * _bis(lambda r: gap.buffer(-r).is_empty, 0.5, 10.0)


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
arm_make = lru_cache(None)(lambda: _flat(arm_local()))
bar_make = lru_cache(None)(lambda: _flat(bar_local()))

PARTS = [
    dict(file="210-base.stl", label="받침판(굴대와 막대 홈 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 넓은 면을 바닥에 놓고 굴대가 위로 서게 뽑아요. 홈의 턱과 귀 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="210-arm.stl", label="굽은 홈 팔(손잡이 자리 한 몸)", count=1, make=arm_make, pose="납작한 뒷면을 바닥에 놓고 가운데 통이 위로 서게 뽑아요"),
    dict(file="210-bar.stl", label="세로 막대(핀 한 몸)", count=1, make=bar_make, pose="넓은 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(굽은 홈 팔 구멍 끝까지)", at=[]),
    dict(len=SK_PEG, count=len(H_PEG), use="받침 꼬치(받침판을 지나 뒤판에)", at=list(H_PEG)),
    dict(len=SK_PEG, count=1, use="멈춤 꼬치(세로 막대 밑에서 받침판을 지나 뒤판에)", at=[H_STOP]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 조립 길 ═════════════════
TH_SHOW = -45.0                                    # 멈춤 꼬치를 꽂을 때와 그림의 팔 각


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st = statics()
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=0.5: max(hits(up_(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur, out = [st["뒤판"], st["바닥판"]], []
    out.append(("받침판", down(st["받침판"], cur, 20.0, 2.0)))
    cur.append(st["받침판"])
    for n in PEG_NAMES.values():
        out.append((n, down(st[n], cur, 24.0, 1.0)))
        cur.append(st[n])
    rest, key = K.BASE_TOP - B_LO, pose(KEY)["y"]           # 바닥판에 닿아 멈춘 자리, 끼우는 자리
    out.append(("세로 막대를 위에서", max(hits(bar_at(y), cur) for y in np.arange(rest, 172.5 - B_LO + 3.0, 1.0))))
    out.append(("굽은 홈 팔", down(arm_at(KEY), cur + [bar_at(key)], 30.0, 0.25)))
    w = 0.0
    for a in np.linspace(KEY, TH_SHOW, 61):
        d = movers(pose(float(a)))
        w = max(w, hits(d["굽은 홈 팔"], cur + [d["세로 막대"]]), hits(d["세로 막대"], cur))
    out.append(("굽은 홈 팔 돌리기", w))
    d = movers(pose(TH_SHOW))
    cur += [d["세로 막대"], d["굽은 홈 팔"]]
    out.append(("멈춤 꼬치", down(st["멈춤 꼬치"], cur, 40.0, 1.0)))
    cur.append(st["멈춤 꼬치"])
    out.append(("손잡이 꼬치", down(d["손잡이 꼬치"], cur, 40.0, 1.0)))
    return out


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{a} mm {c}개" for a, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
LASH = solid_kin()[1] if __name__ != "__main__" else ((0.0, 0.0, 0.0),)      # 나눠 맡은 셈(run_jobs)에는 학생 글이 필요 없음
LASH_B, LASH_A = max(v[1] for v in LASH), max(v[2] for v in LASH)
STEP_TXT = ", ".join(f"{v:.1f}" for v in _KS["steps"])

GUIDE = dict(
    principle="굽은 홈 팔을 돌리면 세로 막대가 위아래로 곧게 움직여요. 세로 막대에는 핀(짧은 기둥)이 서 있고, 이 핀이 팔의 굽은 홈 속에 들어 있어요. 팔이 돌면 홈 벽이 핀을 위나 아래로 밀어요. "
              "막대는 받침판의 좁고 곧은 홈 속에 있어서 옆으로는 못 가고 위아래로만 가요. 팔을 고른 빠르기로 돌려도 막대의 빠르기는 자리마다 달라요. "
              f"가장 빠를 때는 가장 느릴 때의 {_KS['rmax'] / _KS['rmin']:.1f}배예요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 굴대(팔이 끼워져 도는 굵은 기둥)가 앞을 보고, 눈금이 있는 좁은 쪽이 위로 가게 해요. {SK_PEG} mm 꼬치 {len(H_PEG)}개를 받침판 구멍을 지나 {'·'.join(H_PEG)} 구멍에 꽂아요. "
        "꼬치 끝이 받침판 앞면보다 종이 세 장 두께쯤 들어갈 때까지 밀어요. 손끝으로 쓸어 보아 튀어나온 꼬치가 없으면 돼요.",
        "세로 막대를 받침판의 긴 홈에 위에서 끼워 내려요. 핀이 앞을 보고, 핀에서 먼 끝이 아래로 가게 해요. 아래 끝이 바닥판에 닿으면 멈춰요. 막대는 뒤쪽이 넓어서 앞으로 안 빠져요.",
        "굽은 홈 팔을 굴대에 끼워요. 납작한 면이 뒤로 가고, 끝에 구멍이 있는 곧은 팔이 위를 보게 잡아요. 굴대 끝에는 귀(옆으로 나온 작은 혀)가 둘 있어요. 팔 구멍의 네모난 홈 둘을 귀에 맞춰요. "
        "다른 손으로 핀을 밀어 올리고, 세로 막대 밑에 손가락 끝을 넣어 받쳐요. 핀이 굽은 홈에 들어가게 하면서 팔을 끝까지 밀어요.",
        "곧은 팔을 시계 반대 방향으로 돌려 왼쪽을 보게 해요. 세로 막대가 따라 올라가요. 이제 귀가 막아서 팔이 앞으로 안 빠져요.",
        f"세로 막대 아래 끝 밑의 홈 속에 받침판 구멍이 보여요. {SK_PEG} mm 꼬치 1개를 그 구멍을 지나 {H_STOP} 구멍에 꽂아요. 받침판 앞면보다 튀어나오지 않게 밀어요. 이 멈춤 꼬치는 막대가 너무 내려가지 않게 막아요. 그래서 팔도 빠지는 자리까지 못 돌아가요.",
        f"{SK_HAN} mm 꼬치 1개를 곧은 팔 끝의 구멍에 끝까지 밀어 넣어요. 이것이 손잡이예요.",
        "손잡이를 잡고 멈출 때까지 위로 올렸다가, 다시 멈출 때까지 아래로 내려요. 손잡이를 올리면 막대가 내려가고, 손잡이를 내리면 막대가 올라가요. 왼쪽 받침판에는 똑같은 각마다 눈금이 있어요. "
        "곧은 팔의 줄을 한 눈금씩 옮기면서, 막대 위 끝이 오른쪽 위 눈금을 얼마나 지나는지 보세요. 막대 위 끝은 받침판의 좁은 홈 속에 있어요. 끝까지 가면 더 밀지 않아요.",
    ],
    ask=[
        "손잡이를 한 눈금씩 똑같이 옮겨 보세요. 막대는 맨 위 가까이에서 많이 움직이나요, 가운데에서 많이 움직이나요?",
        "홈이 굴대를 가운데로 하는 동그라미의 한 부분이라면 막대는 어떻게 될까요? 홈이 굴대에서 멀어지고 가까워지는 것이 왜 중요한지 생각해 보세요.",
    ],
    simplify=[
        f"막대 자리: 3D 모델은 막대가 축에서 옆으로 {M_D * SC:.2f} mm 떨어져 있어요. 여기서는 {BD:g} mm 떨어뜨렸어요. 3D 모델 자리 그대로 뽑으면 홈 벽이 막대를 옆으로 많이 밀어서, 표면이 거칠 때 막대가 끼어 멈춰요.",
        f"홈 모양: 막대를 옮긴 만큼 홈의 굽은 줄을 다시 그렸어요. 그래서 막대의 움직임은 3D 모델과 똑같아요. 팔이 {T_HI - T_LO:.0f}도 도는 동안 막대가 {_KS['move']:.1f} mm 움직이고, 각마다 막대 높이도 같아요.",
        "홈의 두 끝: 위 끝은 핀이 맨 위에 왔을 때 꼭 닿게 짧게 했어요. 이것이 멈춤 턱이에요. 아래 끝은 팔을 끼울 때 핀이 들어가도록 더 길게 했어요.",
        f"굽은 홈 팔: 두께를 3 mm 에서 {A1 - A0:g} mm 로 늘리고, 홈 둘레 살도 4.75 mm 에서 {WALL:g} mm 로 넓혔어요. 3D 모델은 가운데 판과 홈 띠 사이가 비어 있는데, 휘지 않게 메웠어요. 가운데 통도 길게 했어요.",
        "손잡이: 책 그림에는 손잡이가 없고 축을 돌려요. 3D 모델도 축과 팔이 함께 돌아요. 여기서는 굴대가 멈춰 있고, 팔에 손잡이를 달아 손으로 돌려요. "
        f"손잡이는 축에서 {CR:g} mm 떨어져 있어요.",
        f"세로 막대와 안내: 3D 모델은 지름 6 mm 둥근 막대가 고리 모양 안내 둘을 지나요. 여기서는 앞쪽 폭이 {2 * N_HALF:g} mm 인 막대가 받침판의 긴 홈 하나 속을 지나요. 앞에서 보이는 홈이 좁아서 손가락이 들어가 끼지 않아요. 뒤쪽은 폭 {2 * F_HALF:g} mm 로 넓어서 앞으로 안 빠져요. 길이는 120 mm 에서 {B_HI - B_LO:.1f} mm 로 줄였어요.",
        f"핀: 지름을 4.5 mm 에서 {2 * PIN_R:g} mm 로, 홈 폭을 5.5 mm 에서 {2 * HW:g} mm 로 굵게 했어요. 3D 모델은 핀 앞에 고리를 끼워 팔을 붙잡아요. 여기서는 굴대의 귀가 팔을, 홈의 턱이 막대를 붙잡아서 고리가 없어요.",
        "멈춤 꼬치: 책에는 없어요. 팔이 3D 모델과 같은 각만 돌고 빠지지 않게 더했어요.",
        f"눈금: 3D 모델은 열한 줄인데 여기서는 여섯 줄이에요. 줄 사이가 너무 좁으면 뽑히지 않아서 두 칸씩 묶었어요. 한 칸은 팔 {TICK_STEP:g}도예요. 한 칸마다 막대는 위에서부터 {STEP_TXT} mm 움직여요. 손잡이 쪽 눈금은 새로 더했어요.",
        f"자리: 굴대를 3D 모델보다 왼쪽으로 {-O1[0] - 8.75:.2f} mm, 위로 {O1[1] - 72.5:g} mm 옮겼어요. 손잡이 아래에 손가락이 들어갈 자리를 만들려고요.",
        f"헛도는 양: 핀이 홈보다 조금 가늘어서 막대가 위아래로 {LASH_B:.1f} mm 쯤 놀아요. 손잡이는 방향을 바꿀 때 {LASH_A:.1f}도쯤 헛돌아요.",
    ],
    note="벽을 네 겹 이상, 채움을 15퍼센트 이상으로 뽑아요. 굴대는 가늘게 서 있으니 채움을 더 높이면 더 튼튼해요. 세로 막대를 받침판과 다른 색으로 뽑으면 움직임이 잘 보여요. 받침판이 크고 두꺼우니 바닥에 잘 붙는지 첫 층을 보세요. 세 부품 모두 서포트가 필요 없어요.",
)


# ═════════════════ 검사 ═════════════════
def extent():
    bs = [m.bounding_box() for t in sweep(21) for m in movers(t).values()] + [base_asm().bounding_box()]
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


GROWS, N_PART = (0.0, 0.3, -0.3), 4
JOBS = tuple((f"pinch({g}, {i}, {N_PART})",) for g in GROWS for i in range(N_PART)) + tuple((f"pinch(0.0, {i}, {N_PART}, True)",) for i in range(N_PART)) + (("play_hits()",), ("finger_scan()",), ("stress_rows()", "anchor_pull()"), ("nominal_overlaps()", "extent()", "slit_open()", "assembly_path()"), ("_walls()", "keep_report()", "stop_solid()", "ear_cover()"),
        ("lock_mu()", "orig_lock()"), ("{m: hand_need(m, 1.0) for m in (0.2, 0.3, 0.5)}", "{(m, z): hand_need(m, 0.0, z) for m in (0.5, 0.77) for z in (0.0, 2.0)}"))


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n178 처럼). 꼬치 굵기는 환경 변수로 넘김"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    procs = [subprocess.Popen([sys.executable, os.path.abspath(__file__), "--job", *j], stdout=subprocess.PIPE, env=env) for j in JOBS]
    out = {}
    for j, q in zip(JOBS, procs):
        raw = q.communicate()[0]
        if q.returncode:
            raise RuntimeError(f"셈이 멈춤: {j}")
        out.update(pickle.loads(raw))
    for g, tail in [(g, "") for g in GROWS] + [(0.0, ", True")]:
        out[f"pinch({g}{tail})"] = {k: v for i in range(N_PART) for k, v in out[f"pinch({g}, {i}, {N_PART}{tail})"].items()}
    return out


def check():
    rows, job = [], run_jobs()
    add = lambda n, ok, tx: rows.append(K.row(n, ok, tx))   # noqa: E731
    ks, S_, holes = _KS, GUIDE["steps"], (H_STOP,) + H_PEG
    lo_x, hi_x, lo_y, hi_y = job["extent()"]
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안",
        all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP,
        f"멈춤 {H_STOP}, 받침 꼬치 {'·'.join(H_PEG)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})")
    er, _ = solid_kin()
    tab = (2.3842, 2.3500, 2.3054, 2.2524, 2.1929, 2.1291, 2.0631, 1.9970, 1.9325, 1.8712, 1.8141)      # 설계표 210.md 눈금 표의 핀 y
    te = max(abs(pin_h(T_HI - 10.2 * k) - (y - 1.45) * SC) for k, y in enumerate(tab))
    s0, s1 = job["stop_solid()"]
    add("원본과 같은 움직임: 팔 102도(-95.5~+6.5)에 막대 28.5 mm, 빠르기 비 0.16~0.37, 멈춤이 원본 범위 바로 밖에서 막음",
        er < 0.02 and te < 0.01 and abs(ks["move"] - 28.5) < 0.05 and abs(ks["rmin"] - 0.16) < 0.005 and abs(ks["rmax"] - 0.37) < 0.005 and T_LO - 0.7 < s0 < T_LO and T_HI < s1 < T_HI + 0.7,
        f"막대 {ks['move']:.2f} mm, 비 {ks['rmin']:.3f}~{ks['rmax']:.3f}(3D 모델 단위). 설계표 열한 자세의 막대 높이와 어긋남 {te:.4f} mm. 실제 입체를 홈 벽에 닿을 때까지 옮겨 잰 가운데 높이가 식과 어긋남 {er:.4f} mm(17자세). 입체를 움직여 멈추는 각 {s0:.2f}·{s1:.2f}도")
    v1, w1, n1 = job["nominal_overlaps()"]
    add("실제 입체끼리 겹침 0(멈춤 끝에서 끝까지)", v1 <= TOL_V, f"{n1}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1}")
    (pv, pw, seen), dl = job["play_hits()"], deltas()
    add("놀음: 두 부품이 저마다 나쁜 쪽으로 움직여도 이웃과 안 닿고, 팔이 가장 들려도 핀이 홈 속에 0.5 mm 넘게 물림", pv <= TOL_V and pin_grip() >= 0.5,
        f"겹침 최대 {pv:.4f} {pw}. 7 mm 안의 쌍: " + ", ".join(f"{p}~{q}" for p, q in seen) + ". 움직이는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15)
        + f". 팔이 귀까지 나오고 기울고 막대가 홈 바닥까지 물러나도 핀이 {pin_grip():.2f} mm 물림(평소 {PIN_TOP - PIN_CH - A0:.1f})")
    lm, each, mech, mth = job["lock_mu()"]
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", lm >= LOCK_NEED,
        f"모든 접촉(굴대의 옆과 앞뒤 면, 핀과 홈, 막대와 홈의 옆·비탈·바닥)에 같은 마찰: 전체 {lm:.3f}, 핀과 막대만 {mech:.3f}({mth:.0f}도. 핀 끝 모서리만 닿아 막대가 비틀릴 때). 손이 손잡이를 미는 열두 경우(가까이·끝 7.5 mm 안·맨 끝 곱하기 곧게·축 쪽 15도·뒤 15도·앞 15도) "
        + "·".join(f"{v:.2f}" for v in each) + f". 막대가 원본 자리(축에서 {M_D * SC:g} mm)면 {job['orig_lock()']:.2f} 에서 잠김")
    n0, n2 = job[JOBS[-1][0]], job[JOBS[-1][1]]
    add("손 10 뉴턴으로 넉넉히 돌아감(막대에 1 뉴턴 짐, 마찰 0.5 에서 1.5배 이상)", all(v is not None and v * 1.5 <= HAND for v in n0.values()), "가장 나쁜 자리·나쁜 손 방향에서 드는 힘: " + ", ".join(f"마찰 {m} {v:.2f} 뉴턴" for m, v in n0.items()))
    add("1초에 두 번 오가도 돌아감(부품 무게와 빨라짐을 모두 걸고, 여유는 마찰 0.5 에서 5배·0.77 에서 1.1배 이상)",
        all(v is not None and v * (5.0 if m == 0.5 else 1.1) <= HAND for (m, _), v in n2.items()), ", ".join(f"마찰 {m} {'1초 두 번' if z else '천천히'} {v:.2f} 뉴턴" for (m, z), v in n2.items()) + ". 무게는 속을 꽉 채운 값(가장 무거운 쪽)")
    kp, cv = job["keep_report()"], job["ear_cover()"]
    add("손으로 당겨도 안 빠짐: 모양이 막음(입체를 옮겨 처음 닿는 곳부터)", all(z < 1.2 and v > 0.3 for _, z, v in kp),
        "; ".join(f"{n} {f'{z:.2f} mm 에서 닿고 ' if z else ''}{v:.2f}" for n, z, v in kp) + " 세제곱 mm 넘게 걸림. 멈춤 꼬치를 앞으로 당기는 부품은 없음")
    add("귀: 끼우는 각에서만 열쇠 홈을 지나고, 일하는 동안 늘 5 제곱 mm 넘게 덮음", cv[0] >= 5.0 and cv[1] < 0.01, f"귀 하나가 덮는 넓이 최소 {cv[0]:.1f} 제곱 mm, 끼우는 각에서 {cv[1]:.3f}")
    st = job["stress_rows()"]
    N = max(p[3] * math.hypot(*p[4]) for p in pin_peak())
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 1도마다, 두 끝 둘레는 0.1도마다): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(s_ <= l_ for _, s_, l_ in st),
        f"경우: 막대를 {HOLD:g} 뉴턴까지 붙잡고 팔의 가장 먼 끝이나 손잡이를 10 뉴턴으로 억지로 밂(핀 {N:.0f} 뉴턴), 어느 끝이든 앞으로 10 뉴턴, 멈춘 데서 더 밂. " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in st))
    ap_ = job["anchor_pull()"]
    add(f"받침 꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + ". 손 10 뉴턴은 비스듬한 쪽까지 26방향")
    g, who, at = job["finger_scan()"]
    add(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림({AHAN - HS:.1f}), 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상",
        CR >= 18 and AHAN - HS >= 8 and Z_TIP <= TIP and g >= FING_NEED, f"축에서 {CR:g}, 끝 {Z_TIP:.1f}, 가장 가까운 것 {who} {g:.1f} mm({at:.0f}도)")
    pn, thin, so = [(e, job[f"pinch({e})"]) for e in GROWS], job["pinch(0.0, True)"], job["slit_open()"]
    say = lambda r: "; ".join(f"{a}~{b} {v[0]:.1f} 뉴턴({v[1]:.0f}도, 벌어진 각 {v[2]:.0f}도)" for (a, b), v in r.items()) or "눌리는 자리 없음"   # noqa: E731
    add(f"손가락 끼임(공통 셈법): 손가락(지름 16)이 들어갔다가 12 까지 눌리는 자리는 {PINCH_LIM:.1f} 뉴턴 아래, 받침판 앞면의 틈은 손가락 끝(6 mm)보다 좁음", all(v[0] < PINCH_LIM for _, r in pn for v in r.values()) and so < 6.0,
        f"멈춤 끝에서 끝까지 {(END_HI - END_LO) * 2 / NP:.2f}도마다 두 방향, 판·바닥까지 모든 쌍. 다른 몸에 덮인 자리도 빼지 않음(뺀 자리 0곳). " + " / ".join(f"{'치수 그대로' if not e else f'움직이는 부품이 {abs(e)} mm ' + ('굵을 때' if e > 0 else '가늘 때')}: {say(r)}" for e, r in pn)
        + f". 받침판 앞면에서 가장 넓은 틈 {so:.2f} mm(막대 홈). 참고(판정에 안 넣음): 가는 손가락(지름 10 이 7.5 로 눌림) {say(thin)}")
    ap = job["assembly_path()"]
    w = max(v for _, v in ap)
    add("조립 순서대로 끼울 때 걸리는 데 없음(실제 입체를 움직임)", w <= TOL_V, ", ".join(n for n, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm. 굽은 홈 팔을 끼우는 각 {KEY:.1f}도, 그때 막대는 바닥판에서 {pose(KEY)['y'] + B_LO - K.BASE_TOP:.1f} mm 위")
    wl, lip = job["_walls()"], (Z_FLOOR, Z_BASE - Z_SL - (F_HALF - N_HALF), Z_SL - G_SIDE - G_SL - B0)
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL and min(lip) >= K.MIN_WALL - 1e-6, ", ".join(f"{q['label'].split('(')[0]} {f"{wl[q['file']]:.2f}" if wl[q['file']] < 99 else '구멍 없음'}" for q in PARTS) + f". 앞뒤로 가장 얇은 곳: 막대 홈 바닥 {lip[0]:.1f}, 홈 턱 끝 {lip[1]:.1f}, 막대 비탈 끝 {lip[2]:.1f}")
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm 쯤, 받침 꼬치와 멈춤 꼬치 끝은 받침판 앞면보다 조금 안쪽",
        all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and 1.5 <= -K.BOARD_T - SK_BACK <= 2.5 and 0.1 <= Z_BASE - PEG_TOP <= 0.5, f"{CUT_TXT}; 뒤로 {-K.BOARD_T - SK_BACK:.1f}, 앞 끝 {PEG_TOP:.1f}(받침판 앞면 {Z_BASE:g})")
    msgs, ok = [], True
    for q in PARTS:
        m = q["make"]()
        bb, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh, wt = float(ar[(nz < -0.72) & (zc > 0.05)].sum()), _watertight(m)
        ok = ok and wt and oh < 1.0 and max(bb[3] - bb[0], bb[4] - bb[1]) <= K.BED - 6 and abs(bb[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{q['label'].split('(')[0]} {bb[3] - bb[0]:.0f}, {bb[4] - bb[1]:.0f}, 높이 {bb[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt else " 물샘"))
    add("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs))
    cut = sorted((int(x), int(y)) for x, y in re.findall(r"(\d+) mm (\d+)개", S_[0]))
    used = {}
    for t_ in S_[1:]:
        for x, y in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(x)] = used.get(int(x), 0) + int(y)
    texts = [GUIDE["principle"], GUIDE["note"]] + S_ + GUIDE["ask"] + GUIDE["simplify"] + [q["label"] + " " + q["pose"] for q in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and dict(cut) == used and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and 5 <= len(S_) <= 9 and all(h in S_[1] + S_[5] for h in holes)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, (f"맞음. 입체로 잰 헛도는 양: 막대 {LASH_B:.2f} mm, 손잡이 {min(v[2] for v in LASH):.1f}~{LASH_A:.1f}도(학생 글에 적음)" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양(뚫린 구멍은 비움)"""
    return K.D.man_plan(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "세로 막대": ("#93c5fd", "#1e40af"), "굽은 홈 팔": ("#86efac", "#166534")}
EAR_C, PIN_C, GROOVE_C = ("#fdba74", "#b45309"), ("#3b82f6", "#1e3a8a"), ("#f3c999", "#b45309")
ORDER = ("받침판",) + tuple(PEG_NAMES.values()) + ("세로 막대", "멈춤 꼬치", "굽은 홈 팔", "손잡이 꼬치")


def tick_lines():
    """눈금(받침판 자리): 손잡이 쪽 여섯, 막대 끝 쪽 여섯"""
    out = []
    for k, y in enumerate(_KS["ys"]):
        a = (H_ANG + T_HI - TICK_STEP * k) * DEG
        out.append(tuple(O1[i] + r * f(a) for r in TICK_R for i, f in ((0, math.cos), (1, math.sin))))
        out.append((TICK_X[0], y + B_HI, TICK_X[1], y + B_HI))
    return [LineString([p[:2], p[2:]]).buffer(0.5, cap_style="flat") for p in out]


def hand_line(th):
    a = (H_ANG + th) * DEG
    return LineString([(O1[0] + r * math.cos(a), O1[1] + r * math.sin(a)) for r in (HUB_R + 3.0, CR - HB_R - 3.0)]).buffer(0.5, cap_style="flat")


def draw_law(f, x, y, w, h, steps):
    """막대 그래프: 손잡이를 똑같은 각만큼 k번째로 옮겼을 때 막대가 움직인 거리(glm)"""
    top, base, cw = max(steps), y + h - 18.0, w / len(steps)
    for i, v in enumerate(steps):
        cx, bh = x + (i + 0.5) * cw, v / top * (h - 36.0)
        f.raw(f'<rect x="{cx - cw * 0.375:.1f}" y="{base - bh:.1f}" width="{cw * 0.75:.1f}" height="{bh:.1f}" fill="#93c5fd" stroke="#1e40af" stroke-width="0.8"/>'
              f'<text x="{cx:.1f}" y="{base + 13:.1f}" font-size="11" fill="#334155" text-anchor="middle">{i + 1}</text>'
              f'<text x="{cx:.1f}" y="{base - bh - 3:.1f}" font-size="10.5" fill="#1e3a8a" text-anchor="middle">{v:.1f}</text>')
    f.raw(f'<line x1="{x:.1f}" y1="{base:.1f}" x2="{x + w:.1f}" y2="{base:.1f}" stroke="#64748b" stroke-width="1"/>')


def _paint(f, t, op=0.95):
    d = all_solids(t)
    f.path(base_out(), *GROOVE_C, 0.9, op)
    f.path(base_plan(), *COL["받침판"], 0.9, op)
    for g in tick_lines():
        f.path(g, "#334155", "none", 0)
    for k in ORDER[1:]:
        f.path(affinity.translate(bar_out(N_HALF), 0.0, t["y"]) if k == "세로 막대" else front_proj(d[k]), *COL.get(k, SKC), 0.9, op)
        if k == "세로 막대":
            f.path(circ(PIN_R, t["P"]), *PIN_C, 0.8, op)
        if k == "굽은 홈 팔":
            f.path(circ(HUB_R, O1).difference(affinity.translate(affinity.rotate(key_hole(E1 - KEY), t["th"], origin=(0, 0)), *O1)), "#bbf7d0", "#166534", 0.7, op)
            f.path(ear_plan(E1, O1), *EAR_C, 0.8, op)
            f.path(hand_line(t["th"]), "#166534", "none", 0)


def draw_assembly():
    f = K.Fig(1240, 1040)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 빨간 점선 = 손잡이를 양쪽 끝까지 옮겼을 때의 팔과 막대", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = pose(TH_SHOW)
    _paint(f, t)
    for a in (T_LO, T_HI):
        f.path(affinity.translate(affinity.rotate(arm_out(), a, origin=(0, 0)), *O1), "none", "#dc2626", 0.8, 0.8, dash="4 3")
        f.path(affinity.translate(bar_out(N_HALF), 0.0, pose(a)["y"]), "none", "#dc2626", 0.8, 0.8, dash="4 3")
    for h in H_PEG:
        f.skewer_end(*K.hole(h), h, dy=5.0)
    f.skewer_end(*SS, H_STOP, dy=-7.0)
    h, q = hand_at(TH_SHOW), rot(slot_pt(T_HI), TH_SHOW * DEG)
    f.label(O1[0] + q[0], O1[1] + q[1], 72, 118, "굽은 홈", "start")
    f.label(18, 105, 72, 130, "굽은 홈 팔", "start")
    f.label(0, 131, -60, 160, "세로 막대", "middle")
    f.label(t["P"][0], t["P"][1], -62, 142, "핀", "middle")
    f.label(O1[0], O1[1], -92, 126, "굴대의 귀", "middle")
    f.label(SS[0], SS[1], 62, 28, "멈춤 꼬치(막대 밑)", "start")
    f.label(h[0], h[1], -98, 30, "손잡이 꼬치", "middle")
    f.label(TICK_X[1], _KS["ys"][2] + B_HI, 44, 162, "막대 눈금", "start")
    f.label(O1[0] - TICK_R[1], O1[1] + 3, -104, 104, "팔 눈금", "middle")
    f.label(38, 70, 72, 60, "받침판", "start")
    f.arc_arrow(O1[0], O1[1], CR + 18, 168, 188)
    f.text(790, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(860, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 54, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(t)
    for k in ORDER:
        f.path(side_proj(d[k]), *COL.get(k, SKC), 0.9, 0.8)
    f.label(6, 148, 42, 160, "받침판", "start")
    f.label(11, 128, 42, 144, "세로 막대(홈 속)", "start")
    f.label(14.0, t["P"][1], 42, 128, "핀(홈 속)", "start")
    f.label(17, 98, 42, 112, "굽은 홈 팔", "start")
    f.label(34, O1[1] + 3, 42, 96, "굴대의 귀", "start")
    f.label(46, h[1], 56, 48, "손잡이", "start")
    f.text(20, 692, f"손잡이를 똑같이 {TICK_STEP:g}도씩 옮길 때(왼쪽에서 오른쪽으로). 막대가 움직이는 거리는 그때마다 달라요", "t", "start", px=True)
    for i in range(6):
        p = pose(T_HI - TICK_STEP * i)
        f.at(98 + 152 * i, 935, 1.05)
        f.path(box(-N_HALF - 1, 18, N_HALF + 1, BASE_HI), "#f3c999", "none", 0, 0.6)
        f.path(affinity.translate(bar_out(N_HALF), 0.0, p["y"]), *COL["세로 막대"], 0.8)
        f.path(affinity.translate(affinity.rotate(arm_plan(), p["th"], origin=(0, 0)), *O1), *COL["굽은 홈 팔"], 0.8, 0.85)
        f.path(circ(PIN_R, p["P"]), *PIN_C, 0.7)
        f.path(ear_plan(E1, O1), *EAR_C, 0.7)
        f.path(circ(K.SKEWER_D / 2, hand_at(p["th"])), *SKC, 0.7)
        f.text(98 + 152 * i, 952, "처음" if not i else f"{i}번째: {_KS['steps'][i - 1]:.1f} mm 내려감", "s", "middle", px=True)
    draw_law(f, 985, 760, 230, 190, _KS["steps"])
    f.text(1100, 745, "한 칸마다 막대가 움직인 거리(mm)", "s", "middle", px=True)
    K.notes(f, 985, [f"● 굽은 홈 팔이 {T_HI - T_LO:.0f}도 도는 동안 막대는 {_KS['move']:.1f} mm 곧게 움직여요. 팔을 고르게 돌려도 맨 위 가까이에서는 느리고 가운데에서는 빨라요.",
                     "● 뒤에서 앞으로: 받침판(홈 속에 세로 막대), 굽은 홈 팔, 굴대의 귀, 손잡이."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 700)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.8

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, S)
        g.text(cx, cy - hh * S - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * S + 46 + 15 * i, tx, "s", "middle", px=True)

    put(base_make(), 240, 310, "받침판", [f"굴대 지름 {2 * SH_R:g}, 끝에 귀 둘. 두께 {Z_BASE:g}", f"막대 홈: 앞에서 보이는 폭 {2 * (N_HALF + G_SIDE):.1f}, 바닥 폭 {2 * (F_HALF + G_SIDE):.1f}", "꼬치 구멍 넷(하나는 홈 바닥에)"])
    put(arm_make(), 640, 310, "굽은 홈 팔", [f"홈 폭 {2 * HW:.1f}, 두께 {A1 - A0:g}", f"손잡이 구멍은 축에서 {CR:g}"])
    put(bar_make(), 980, 310, "세로 막대", [f"길이 {B_HI - B_LO:.1f}, 핀 지름 {2 * PIN_R:g}", f"앞면 폭 {2 * N_HALF:g}, 뒷면 폭 {2 * F_HALF:g}"])
    K.notes(g, 650, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, t, k0 = GUIDE["steps"], pose(TH_SHOW), pose(KEY)
    _, y0, _, y1 = base_out().bounds
    edge = [LineString([(s * (N_HALF + G_SIDE), y0 + 0.2), (s * (N_HALF + G_SIDE), y1 - 0.2)]).buffer(0.15) for s in (-1, 1)]       # 홈의 두 모서리(바닥은 막혀 있음)
    b_ = [base_out(), *edge, circ(SH_R, O1), ear_plan(E1, O1)]
    bar = lambda y: affinity.translate(bar_out(N_HALF), 0.0, y)   # noqa: E731
    pin = lambda y: circ(PIN_R, (0.0, y))   # noqa: E731
    arm = lambda a: affinity.translate(affinity.rotate(arm_plan(), a, origin=(0, 0)), *O1)   # noqa: E731
    pegs, e1, rest = list(H_PEG), ear_plan(E1, O1), K.BASE_TOP - B_LO
    han = circ(K.SKEWER_D / 2, hand_at(TH_SHOW))
    full = b_ + [bar(t["y"]), pin(t["y"]), arm(TH_SHOW), e1]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=b_ + tick_lines(), sk=pegs),
        dict(cap=T[2], new=[bar(rest), pin(rest)], old=b_, sk_old=pegs, arrows=[(12, 150, 12, 116)]),
        dict(cap=T[3], new=[arm(KEY), e1], old=b_ + [bar(k0["y"]), pin(k0["y"])], sk_old=pegs),
        dict(cap=T[4], new=[arm(TH_SHOW), e1], old=b_ + [bar(t["y"]), pin(t["y"])], sk_old=pegs, spin=[(O1[0], O1[1], CR + 13, 115, 188)]),
        dict(cap=T[5], old=full, sk=[H_STOP], sk_old=pegs,
             stack=[("뒤판", 6.0, "board"), ("받침판", Z_FLOOR, "old"), ("홈 속", PEG_TOP - Z_FLOOR, "gap")], stack_title="멈춤 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[6], new=[han], old=full, sk_old=pegs + [H_STOP],
             stack=[("굽은 홈 팔", AHAN - A0, "old"), ("손잡이", Z_TIP - AHAN, "gap")], stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[7], old=full + [han] + tick_lines(), sk_old=pegs + [H_STOP], spin=[(O1[0], O1[1], CR + 15, 195, 155), (O1[0], O1[1], CR + 15, 205, 245)], arrows=[(32, 128, 32, 146), (32, 124, 32, 106)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st = GUIDE["steps"], statics()
    pr = lambda f_, m: dict(kind="print", file=f"210-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda ln, at, m: dict(kind="skewer", len=ln, at=at, solid=m)   # noqa: E731
    d = movers(pose(TH_SHOW))
    return dict(turn=0, view=dict(az=-24, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_PEG, h, st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2] + " 그림에서는 다음 단계를 위해 막대를 들어 올렸어요.", add=[pr("bar", d["세로 막대"])]),
        dict(text=T[3] + " 그림은 다음 단계에서 팔을 돌린 뒤의 모습이에요. 처음 끼울 때는 곧은 팔이 위를 봐요.", add=[pr("arm", d["굽은 홈 팔"])]),
        dict(text=T[4], add=[]),
        dict(text=T[5], add=[sk(SK_PEG, H_STOP, st["멈춤 꼬치"])]),
        dict(text=T[6], add=[sk(SK_HAN, "손잡이", d["손잡이 꼬치"])]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    t0_ = time.time()
    out_ = pickle.dumps({f_: eval(f_) for f_ in sys.argv[2:]})
    if os.environ.get("MM507_TIME"):
        print(f"{time.time() - t0_:.0f}", *sys.argv[2:], file=sys.stderr)
    sys.stdout.buffer.write(out_)
