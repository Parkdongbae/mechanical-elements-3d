# 164 무릎 지레 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m164.ts, 키트 kit/k164.ts(K164·pose164), 설계표 docs/mm507-sheets/164.md.
# 원문: 40번 토글 이음과 조금 다른 무릎 지레. 큰 힘을 얻을 수 있어 프레스·스탬프에 써요. 수평 팔을 올리고 내려서 움직여요.
#
# 원본(모델 × 50 mm) 그대로: 목 26, 팔 99, 압축 봉 90.2, 목이 세로에서 왼쪽으로 18도·팔이 6도 내려간 자세(u = 0), 누름 블록의 세로줄이 위 핀에서 왼쪽으로 8, 팔을 올리면 누름.
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 앞뒤 차례를 책 그림처럼 봉이 지레 뒤로(모델은 봉이 앞) — 봉이 받침판과 지레 사이에 갇혀 고리가 필요 없음,
#   지레 구석에 살과 활 모양 홈(멈춤 꼬치가 지남, 뒷면은 홈 둘레를 얕게 팜), 누름 블록과 안내를 길게, 받침을 한 장으로, 내림 쪽 각 12 -> 17도(핀 틈만큼 줄어드는 블록의 오르내림을 되찾음), 손잡이 꼬치.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판 z -6~0). 조립 입체는 모두 이 좌표.
# 지레 각 u(도): 반시계 +(팔이 올라감). u = 0 이 판화 자세.
# 놀음 k: -1 = 봉과 블록이 지레에 매달린 자세(핀 틈이 모두 아래로), +1 = 누르는 자세(틈이 모두 위로). 블록이 모루에 닿으면 그 사이 값.
# 앞뒤(z) 쌓기: 받침판 0~7 · 봉 7.5~15.5 · 누름 블록 7.3~24(봉 아래 눈은 블록의 골 속) · 지레 판 16~25(위 핀 둘레 통은 7.4~25) · 귀 25.4~29 · 손잡이 끝 53.5
import io
import itertools
import math
import re
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 164
NAME = "무릎 지레"
MODEL = "m164"
DEG = math.pi / 180
U_ = K.UNIT

# ═════════════════ 원본 값(kit/k164.ts K164 × 50) ═════════════════
NECK, BEND, ARM, SLOPE = 0.52 * U_, -108.0, 1.98 * U_, -6.0
D_XS = (-0.41 + 0.25) * U_                               # 누름 블록 세로줄이 위 핀에서 -8
STRUT = math.hypot(-0.25 + 0.52 * math.cos(-96 * DEG) + 0.41, 2.84 + 0.52 * math.sin(-96 * DEG) - 0.522) * U_   # 90.2
M_STROKE = 0.066 * U_                                    # 원본 행정 3.3
H_A = "J14"                                              # 위 핀 가운데(받침과 한 몸, 꼬치 없음)
A = K.hole(H_A)
XS = A[0] + D_XS
B0 = (NECK * math.cos(BEND * DEG), NECK * math.sin(BEND * DEG))
TIP_L = (B0[0] + ARM * math.cos(SLOPE * DEG), B0[1] + ARM * math.sin(SLOPE * DEG))   # 팔 끝(지레 자기 좌표)
R_H = math.hypot(*TIP_L)

U_HI, U_LO = 12.0, -17.0                                 # 지레가 멈추는 각(위·아래)
GAP_END = -0.06                                          # 누르는 자세로 u = 12 까지 간다면 블록이 모루를 파고들 양(그래서 멈춤보다 조금 먼저 모루를 누름)

# ═════════════════ 앞뒤(z)·치수 ═════════════════
T = 7.0
ST = (7.5, 15.5)                                         # 봉
LV = (16.0, 25.0)                                        # 지레 판
HUB_Z0 = 7.4
RM = (7.3, 24.0)                                         # 누름 블록
RM_IN = 15.9                                             # 블록 앞판 뒷면(골 바닥)
Z_S = sum(ST) / 2
SK_BACK = -K.BOARD_T - 2.0
CLR = 0.2
SKR = K.SKEWER_D / 2
R_A, R_B, R_P = 8.0, 7.0, 6.5                            # 위 핀(받침), 무릎 핀(지레), 블록 핀
HUB_R, HUB_BR = 14.0, 13.6                               # 위 핀 둘레 통(앞 판, 뒤 통)
EYE_T, EYE_PU, EYE_PD = 11.2, 10.7, 9.1                  # 봉 위 눈, 아래 눈(위쪽 반, 아래쪽 반)
HB_R = 13.2
ARM_W0, ARM_W1, TIP_R = 5.6, 4.6, 6.2                    # 팔 반폭(뿌리, 끝), 손잡이 자리 돋을
HD0 = 13.5                                               # 손잡이 구멍 바닥(비탈 끝은 더 뒤)
SK_H, SK_AN, SK_ST = 40, 15, 35
CONE = 50.0
EAR_OUT, EAR_W, EAR_T, KEY_ALLOW = 2.2, 8.0, 2.0, 0.35
Z_EAR = LV[1] + 0.4
U_KEY = -50.0                                            # 지레를 위 핀에 끼우는 각(일하는 각의 바깥)
NOTCH = 0.0                                              # 지레 통의 열쇠 홈 방향(지레에서 0 도와 180 도)
EAR_ANG = U_KEY + NOTCH

# 멈춤 꼬치와 활 홈
H_ST = "M12"
S = K.hole(H_ST)
R_S = math.hypot(S[0] - A[0], S[1] - A[1])
SLOT_HW = SKR + 0.45
BOSS_Z = 15.7                                            # 받침의 멈춤 꼬치 자리 윗면(꼬치가 덜 휘게 높이고, 지레 뒷면을 그만큼 활 모양으로 얕게 팜)
REC_Z = 17.4                                             # 얕게 판 곳의 바닥
BEVEL = (1.1, 1.3)                                       # 활 홈 앞 모서리의 비탈(폭, 깊이): 지레가 멈춤 꼬치를 미는 곳이 앞면보다 뒤로 물러나 꼬치가 덜 휨

# 모루·레일·블록
RAM_CH = 6.0                                             # 블록 윗면 앞 비탈: 두 레일 턱 사이에 반쯤 들어온 손가락에 윗면 모서리가 안 닿음
ANV_TOP, ANV_Z, ANV_HW = K.BASE_TOP + 8.0, 16.0, 0.45 * U_
RAM_HW, RAM_UP, CH_HW = 14.4, 22.0, 11.4                 # 블록 반폭, 핀 위 높이, 골 반폭
LIP, RG, RAIL_W = 46.0, 0.3, 9.0
RAM_ZC = 16.2                                            # 레일 턱이 깊어 두 턱 사이가 손가락보다 좁음(블록 윗면 위로 손가락이 못 들어감)
RAIL_TOP = 81.0
STRUT_W = 8.5                                            # 봉의 넓은 곳 반폭(레일 사이에서 끼우는 각까지 기울어도 안 닿음)
RAM_V = 1.6                                              # 블록 윗면 가운데가 낮은 깊이: 레일과 윗면이 90도 넘게 벌어져 손가락이 가운데로 밀려남
STEP_Y = ANV_TOP - 1.0                                   # 모루 앞 턱 윗면: 블록 앞쪽 밑의 빈 곳을 메움
TOP_SL = 55.0                                            # 레일 위끝 비탈(도)
KNEE_R = 20.0                                            # 무릎 핀 둘레의 둥근 살(핀이 가운데라 돌아도 봉과의 틈이 안 닫힘)
RAIL_XO = RAM_HW + RG + RAIL_W

H_ANCH = ("G15", "N15", "N3", "F3", "L8")
HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
LOCK_NEED = 0.5 * 1.4 * 1.1 * 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 13.2
SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1                # 손가락이 눌린 굵기, 누르는 힘의 한도(N)
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0
FINE = 0.1                                               # 좁은 자리를 다시 볼 때의 점 간격
TIP = 60.0
TOL_V = 0.01


# ═════════════════ 기구(닫힌 식, k164.ts pose164 와 같은 풀이 + 핀 놀음) ═════════════════
def raw(u, k=0.0, xs=0.0):
    """지레 각 u(도), 핀 셋의 틈을 모두 k(-1 매달림 ~ +1 누름)만큼 위로, 블록이 옆으로 xs. 돌려줌 지레 가운데 L, 무릎 핀 B, 봉 위 눈 E, 봉 아래 눈 G, 블록 핀 P, 봉 각"""
    c = k * CLR
    L = (A[0], A[1] + c)
    b = (BEND + u) * DEG
    B = (L[0] + NECK * math.cos(b), L[1] + NECK * math.sin(b))
    E = (B[0], B[1] + c)
    gx = XS + xs
    gy = E[1] - math.sqrt(STRUT ** 2 - (gx - E[0]) ** 2)
    a = u * DEG
    H = (L[0] + TIP_L[0] * math.cos(a) - TIP_L[1] * math.sin(a), L[1] + TIP_L[0] * math.sin(a) + TIP_L[1] * math.cos(a))
    return dict(u=u, k=k, L=L, B=B, E=E, G=(gx, gy), P=(gx, gy + c), st=math.atan2(gx - E[0], E[1] - gy) / DEG, H=H)


PIN_UP = raw(U_HI, 1.0)["P"][1] - ANV_TOP - GAP_END      # 블록 바닥에서 핀까지


def lift(t):
    """블록 바닥이 모루에서 뜬 높이"""
    return t["P"][1] - PIN_UP - ANV_TOP


def _bis(f, lo, hi, n=60):
    s = f(lo) > 0
    for _ in range(n):
        m = (lo + hi) / 2
        if (f(m) > 0) == s:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


U_LAND = _bis(lambda u: lift(raw(u, -1.0)), U_LO, 11.9)   # 매달려 내려오던 블록이 모루에 닿는 각
U_PRESS = _bis(lambda u: lift(raw(u, 1.0)), U_LAND, 11.9)  # 틈이 다 메워져 누르기 시작하는 각


def pose(u, k=None):
    """손으로 천천히 움직일 때의 자세: 블록이 매달려 있다가 모루에 얹히면 틈이 차례로 메워짐"""
    if k is not None:
        return raw(u, k)
    if u <= U_LAND:
        return raw(u, -1.0)
    return raw(u, _bis(lambda q: lift(raw(u, q)), -1.0, 1.0)) if u < U_PRESS else raw(u, 1.0)


KEY = raw(U_KEY)                                         # 지레를 끼우는 자세


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=128):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cone(r0, r1, z0, z1, x=0.0, y=0.0, n=64):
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


def ear_top(z0):
    return z0 + EAR_OUT * math.tan(CONE * DEG) + EAR_T


def ear(r_pin, ang, z0, x=0.0, y=0.0):
    """돌려 거는 귀(n145·n157 과 같은 모양): 핀 끝에서 ang 방향으로 EAR_OUT 나온 혀, 밑면은 50도 비탈"""
    top = ear_top(z0)
    tn = math.tan(CONE * DEG)
    zb = z0 - 0.5 * tn
    cone = _cone(r_pin - 0.5, r_pin - 0.5 + (top - zb) / tn, zb, top, 0, 0, 96)
    tab = mf.Manifold.cube((r_pin + EAR_OUT, EAR_W, top - z0 + 2.0)).translate((0.0, -EAR_W / 2, z0 - 1.0))
    return (tab ^ cone).rotate((0.0, 0.0, ang)).translate((x, y, 0.0))


def ear_plan():
    g = unary_union([box(R_A - 0.3, -EAR_W / 2, R_A + EAR_OUT, EAR_W / 2), box(-R_A - EAR_OUT, -EAR_W / 2, -R_A + 0.3, EAR_W / 2)])
    return affinity.rotate(g, EAR_ANG, origin=(0, 0))


def key_hole():
    """위 핀이 도는 구멍 + 귀 둘이 지나는 열쇠 홈"""
    r = R_A + EAR_OUT + KEY_ALLOW
    g = box(-r, -(EAR_W / 2 + KEY_ALLOW), r, EAR_W / 2 + KEY_ALLOW)
    return unary_union([circ(R_A + CLR), affinity.rotate(g, NOTCH, origin=(0, 0))])


def arc_band(r, half_w, a0, a1, n=48):
    """반지름 r 인 호를 따라가는 끝이 둥근 띠(각은 도). GLM 이 짠 함수(검토해 줄여 씀)"""
    a = [(a0 + (a1 - a0) * i / n) * DEG for i in range(n + 1)]
    return LineString([(r * math.cos(t), r * math.sin(t)) for t in a]).buffer(half_w, 32)


def strut_plan():
    """방추형 봉의 바깥 윤곽(원점 = 위 눈, 아래로 뻗음). GLM 이 짠 함수(왼쪽 두 귀퉁이가 빠진 것을 고치고 줄여 씀)"""
    n = 40
    wide = lambda h: STRUT_W * min(1.0, max(0.0, (h - RAM_UP - 2.0) / 4.0)) + 6.2 * max(0.0, min(1.0, (RAM_UP + 6.0 - h) / 4.0))   # noqa: E731  블록 윗면 위로는 넓어서 레일 벽과의 틈에 가는 손가락(지름 10)도 못 들어감
    half = [(max(5.0 + 2.4 * math.sin(math.pi * (i / n) ** 0.7), wide(STRUT * (1 - i / n)) if i < n * 0.98 else 0.0), -STRUT * i / n) for i in range(n + 1)]
    body = Polygon(half + [(-x, y) for x, y in reversed(half)])
    up = circ(EYE_PU, (0.0, -STRUT)).intersection(box(-20, -STRUT, 20, 0))
    return unary_union([body, circ(EYE_T), up, circ(EYE_PD, (0.0, -STRUT))]).buffer(2.0).buffer(-2.0)


def rail_profiles(hw, z0, z1, zc, slope_deg, gap, wall, base_t):
    """누름 블록과 레일 둘의 가로 단면(가로, 앞뒤). n157 에서 베낌: 기운 면끼리의 틈도 면에 직각으로 gap"""
    th = math.radians(slope_deg)
    tan_t, sin_t, cos_t = math.tan(th), math.sin(th), math.cos(th)
    dx = (z1 - zc) / tan_t
    slider = Polygon([(-hw, z0), (hw, z0), (hw, zc), (hw - dx, z1), (-hw + dx, z1), (-hw, zc)])
    zc_r = zc + gap * (1.0 - sin_t) / cos_t
    x_tip = hw + gap / sin_t - dx

    def _rail(s):
        xi, xo = s * (hw + gap), s * (hw + gap + wall)
        return Polygon([(xi, base_t - 0.05), (xi, zc_r), (s * x_tip, z1), (xo, z1), (xo, base_t - 0.05)])
    return slider, _rail(1.0), _rail(-1.0)


def along_y(prof, y0, y1):
    """(가로, 앞뒤) 단면을 y0~y1 로 늘인 입체"""
    return K.prism(prof, 0.0, y1 - y0).rotate((90.0, 0.0, 0.0)).translate((0.0, y1, 0.0))


# ═════════════════ 입체(부품마다 자기 원점) ═════════════════
RAM_PROF, RAIL_R, RAIL_LF = rail_profiles(RAM_HW, RM[0], RM[1], RAM_ZC, LIP, RG, RAIL_W, T)
RAIL_TIP = RAIL_R.bounds[0]                              # 레일 턱 끝(가운데 줄에서)


def _slot_angles():
    """활 홈 양 끝(둥근 끝의 가운데)이 지레에서 보이는 각: 누르는 자세로 u = U_HI, 매달린 자세로 u = U_LO 에서 꼬치가 홈 끝에 닿게"""
    more = (SLOT_HW - SKR - 0.04) / R_S / DEG               # 0.04 = 원을 다각형으로 나눈 만큼과 홈 끝의 여유
    th = lambda c: math.atan2(S[1] - A[1] - c, S[0] - A[0]) / DEG   # noqa: E731
    return th(CLR) - U_HI + more, th(-CLR) - U_LO - more


SLOT_A = _slot_angles()


@lru_cache(None)
def lever_plan():
    band = arc_band(R_S, SLOT_HW + 3.7, *SLOT_A)
    d = (math.cos(SLOPE * DEG), math.sin(SLOPE * DEG))
    q = lambda s, w: (B0[0] + s * d[0] - w * d[1], B0[1] + s * d[1] + w * d[0])   # noqa: E731
    web = unary_union([circ(HUB_R), circ(HB_R, B0), circ(11.0, (B0[0] - 6.0, B0[1] + 6.0)), band, circ(ARM_W0, q(46, 0))]).convex_hull
    arm = Polygon([q(0, -ARM_W0 - 1), q(30, -ARM_W0), q(ARM, -ARM_W1), q(ARM, ARM_W1), q(30, ARM_W0), q(0, ARM_W0)])
    g = unary_union([web, arm, circ(TIP_R, TIP_L), circ(KNEE_R, B0)]).buffer(3.0).buffer(-3.0)
    return g.difference(arc_band(R_S, SLOT_HW, *SLOT_A))


def slot_bevel():
    """활 홈의 앞 모서리를 비스듬히 넓히는 입체(호를 따라 놓은 원뿔대를 둘씩 감쌈)"""
    z0, z1 = LV[1] - BEVEL[1], LV[1] + 0.13
    r1 = SLOT_HW + BEVEL[0] * (z1 - z0) / BEVEL[1]
    n = 16
    a = [(SLOT_A[0] + (SLOT_A[1] - SLOT_A[0]) * i / n) * DEG for i in range(n + 1)]
    c = [_cone(SLOT_HW, r1, z0, z1, R_S * math.cos(t), R_S * math.sin(t)) for t in a]
    return mf.Manifold.batch_boolean([mf.Manifold.batch_hull([p, q]) for p, q in zip(c, c[1:])], mf.OpType.Add)


@lru_cache(None)
def lever_local():
    """무릎 지레: 원점 = 위 핀 구멍 가운데. 판, 뒤로 나온 통(열쇠 홈), 뒤로 나온 무릎 핀, 팔 끝 돋을(손잡이 구멍은 앞에서, 바닥은 비탈)"""
    m = K.prism(lever_plan(), *LV) + _cyl(HUB_BR, HUB_Z0, LV[0] + 0.5)
    m = m - K.prism(key_hole(), HUB_Z0 - 1, LV[1] + 1) - K.prism(arc_band(R_S, 8.0, *SLOT_A), LV[0] - 1, REC_Z) - slot_bevel()
    m = m + _cyl(R_B, ST[0] + 0.7, LV[0] + 0.5, *B0)      # 끝이 받침판에서 1.2 떠서 지레가 기울어도 안 닿음
    r = K.FIT_D / 2
    zt = HD0 - r * math.tan(CONE * DEG)
    m = m + _cyl(TIP_R - 0.05, zt - 2.2, LV[0] + 0.5, *TIP_L)
    return m - _cyl(r, HD0, LV[1] + 1, *TIP_L, 48) - _cone(0.05, r, zt, HD0 + 0.001, *TIP_L, 48)


@lru_cache(None)
def strut_local():
    g = strut_plan().difference(circ(R_B + CLR)).difference(circ(R_P + CLR, (0.0, -STRUT)))
    return K.prism(g, *ST)


def ram_notch(up=0.0):
    """블록 윗면의 얕은 골(앞에서 본 모양)"""
    w = RAM_HW + 0.01
    return Polygon([(-w, RAM_UP), (0.0, RAM_UP - RAM_V), (w, RAM_UP), (w, RAM_UP + up + 0.01), (-w, RAM_UP + up + 0.01)])


@lru_cache(None)
def ram_local():
    """누름 블록: 원점 = 핀. 골(봉이 지나는 길)의 양옆 다리와 앞판이 레일에 물림, 핀은 뒤로 나옴"""
    m = along_y(RAM_PROF, -PIN_UP, RAM_UP)
    m = m - _bx(-CH_HW, CH_HW, -EYE_PD - 0.7, RAM_UP + 1, 0.0, RM_IN)
    y, z, c = RAM_UP, RM[1], RAM_CH                          # 윗면 앞 모서리의 비탈: 두 턱 앞에 걸친 손가락에 안 닿음
    m = m - mf.Manifold.hull_points([(x, *q) for x in (-20.0, 20.0) for q in ((y, z - c), (y - c - 1, z + 1), (y + 1, z + 1), (y + 1, z - c))])
    m = m - K.prism(ram_notch(1.0), 0.0, RM[1] + 1)
    return m + _cyl(R_P, ST[0] + 0.3, RM_IN + 0.5)


BEAM = box(A[0] - 0.75 * U_, A[1] + 3.0, A[0] + 0.75 * U_ + 2.0, A[1] + 17.0)
STRIP = (A[0] - 28.0, A[0] + 18.0)


def rail_fronts():
    """앞에서 본 레일 둘. 위끝은 봉 쪽이 높고 바깥으로 가파르게 내려가는 비탈: 봉이 손가락을 밀면 비탈도 같은 바깥쪽으로 밀어서 손가락이 빠져나감"""
    w = RAIL_XO - RAIL_TIP
    return [Polygon([(XS + s_ * RAIL_TIP, K.BASE_TOP), (XS + s_ * RAIL_XO, K.BASE_TOP), (XS + s_ * RAIL_XO, RAIL_TOP - w * math.tan(TOP_SL * DEG)), (XS + s_ * RAIL_TIP, RAIL_TOP)]) for s_ in (-1, 1)]


@lru_cache(None)
def base_plan():
    x0, x1 = XS - RAIL_XO, XS + RAIL_XO
    g = [box(x0, K.BASE_TOP, x1, RAIL_TOP + 2), box(STRIP[0], RAIL_TOP - 6, STRIP[1], A[1] + 10), BEAM, circ(17.0, A), box(A[0], 90.0, BEAM.bounds[2], A[1] + 10), box(BEAM.bounds[0], 118.0, A[0], A[1] + 10),
         box(XS - ANV_HW, K.BASE_TOP, XS + ANV_HW, ANV_TOP)]
    for h in H_ANCH:
        p = K.hole(h)
        g.append(circ(6.7, p))
        if p[1] < 100:
            g.append(box(min(XS, p[0]), p[1] - 6.7, max(XS, p[0]), p[1] + 6.7))
    return unary_union(g).buffer(3.0).buffer(-3.0).buffer(-1.0).buffer(1.0)


WIN = unary_union([box(XS - 7.5, y0, XS + 7.5, y1).buffer(-3).buffer(3) for y0, y1 in ((ANV_TOP + 8, RAIL_TOP - 12), (RAIL_TOP + 2, 116.0))])   # 블록 뒤와 봉 뒤의 창(받침판을 가볍게)


@lru_cache(None)
def base_asm():
    """받침(조립 좌표): 판(위 들보 모양) + 위 핀(귀 둘) + 멈춤 꼬치 자리 + 레일 둘 + 모루"""
    m = K.prism(base_plan().difference(WIN), 0.0, T)
    m = m + _cyl(R_A, T - 0.01, ear_top(Z_EAR), *A) + ear(R_A, EAR_ANG, Z_EAR, *A) + ear(R_A, EAR_ANG + 180.0, Z_EAR, *A)
    m = m + _cyl(6.3, T - 0.01, BOSS_Z, *S)
    m = m + _bx(XS - ANV_HW, XS + ANV_HW, K.BASE_TOP, ANV_TOP, T - 0.5, ANV_Z)
    m = m + _bx(XS - RAM_HW, XS + RAM_HW, K.BASE_TOP, STEP_Y, ANV_Z - 0.5, RM[1])
    for r in (RAIL_LF, RAIL_R):
        m = m + along_y(r, ANV_TOP - 0.5, RAIL_TOP).translate((XS, 0.0, 0.0))
        m = m + along_y(r, K.BASE_TOP, ANV_TOP).translate((XS, 0.0, 0.0))
    for s_ in (-1, 1):                                       # 레일 위끝 비탈
        w = RAIL_XO - RAIL_TIP + 1.0
        m = m - K.prism(Polygon([(XS + s_ * RAIL_TIP, RAIL_TOP), (XS + s_ * (RAIL_TIP + w), RAIL_TOP - w * math.tan(TOP_SL * DEG)), (XS + s_ * (RAIL_TIP + w), RAIL_TOP + 1), (XS + s_ * RAIL_TIP, RAIL_TOP + 1)]), T, RM[1] + 1)
    for h in H_ANCH + (H_ST,):
        m = m - _cyl(K.FIT_D / 2, -1.0, BOSS_Z + 1, *K.hole(h), 48)
    return m


def board_solid():
    m = _bx(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)
    return m - mf.Manifold.batch_boolean([_cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, x, y, 32) for x, y in K.all_holes()], mf.OpType.Add)


def base_floor():
    return _bx(K.BOARD_X[0], K.BOARD_X[1], 0.0, K.BASE_TOP, 0.0, 60.0)


# ═════════════════ 조립(자세마다) ═════════════════
PEG_NAMES = {h: f"받침 꼬치 {i + 1}" for i, h in enumerate(H_ANCH)}
STATIC = ("받침", "멈춤 꼬치", "뒤판", "바닥판") + tuple(PEG_NAMES.values())


@lru_cache(None)
def statics():
    d = {"받침": base_asm(), "멈춤 꼬치": _sk(*S, SK_BACK, SK_BACK + SK_ST)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["뒤판"] = board_solid()
    d["바닥판"] = base_floor()
    return d


def movers(t):
    return {
        "압축 봉": _place(strut_local(), t["st"], *t["E"]),
        "누름 블록": ram_local().translate((t["P"][0], t["P"][1], 0.0)),
        "무릎 지레": _place(lever_local(), t["u"], *t["L"]),
        "손잡이 꼬치": _sk(*t["H"], HD0, HD0 + SK_H),
    }


def all_solids(t):
    d = movers(t)
    d.update(statics())
    return d


JOINTS = {frozenset(p) for p in [("받침", "무릎 지레"), ("무릎 지레", "압축 봉"), ("압축 봉", "누름 블록"), ("받침", "누름 블록"), ("무릎 지레", "멈춤 꼬치"), ("무릎 지레", "손잡이 꼬치"), ("받침", "압축 봉")]}


@lru_cache(None)
def u_grid():
    """일하는 자세(손으로 천천히): 끝 둘레는 0.1도, 나머지는 1도 간격"""
    g = [U_LO + 0.1 * i for i in range(10)] + list(range(int(U_LO) + 1, int(U_PRESS))) + [U_LAND, 0.0] + [U_PRESS - 0.1 * i for i in range(10)]
    return tuple(sorted(set(round(float(x), 4) for x in g)))


def overlaps(d):
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"}:                  # 무대끼리(뒤판이 바닥판 홈에 꽂힘)
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


@lru_cache(None)
def nominal_overlaps():
    worst, who, n = 0.0, "", 0
    for u in u_grid():
        v, w = overlaps(all_solids(pose(u)))
        n += 1
        if v > worst:
            worst, who = v, f"{w}(지레 {u:.1f}도)"
    return worst, who, n


# ═════════════════ 놀음을 입체로 ═════════════════
def _free(u, k, names=("압축 봉", "누름 블록", "무릎 지레")):
    """그 자세의 실제 입체가 파고들지 않는가(움직이는 셋과 받침·멈춤 꼬치)"""
    t = raw(u, k)
    d = movers(t)
    st = statics()
    for p, q in itertools.combinations(names, 2):
        if hit(d[p], d[q]) > TOL_V:
            return False
    return all(hit(d[p], st[q]) <= TOL_V for p in names for q in ("받침", "멈춤 꼬치"))


@lru_cache(None)
def play_solid():
    """지레를 붙잡고 블록을 위아래로 당길 때 노는 폭을 입체로 잼(핀 셋의 틈을 실제로 다 쓸 때까지): [(지레 각, 폭 mm)]"""
    out = []
    for u in (-16.5, -12.0, -8.0, -4.0, -2.5):
        e = []
        for sg in (-1, 1):
            lo, hi = 0.0, 2.0
            for _ in range(11):
                m = (lo + hi) / 2
                if _free(u, sg * m):
                    lo = m
                else:
                    hi = m
            e.append(raw(u, sg * lo)["P"][1])
        out.append((u, e[1] - e[0]))
    return out


@lru_cache(None)
def stop_solid():
    """지레가 멈춤 꼬치에 닿는 각을 입체로 잼: (위, 아래). 지레 구멍이 핀에서 틈만큼 여덟 방향으로 비켜난 자세 가운데 가장 많이 도는 각"""
    lev, pin = lever_local(), statics()["멈춤 꼬치"]

    def go(sg, dx, dy):
        a, b = 0.0, sg * 25.0
        for _ in range(13):
            m = (a + b) / 2
            if hit(_place(lev, m, A[0] + dx, A[1] + dy), pin) > 1e-4:
                b = m
            else:
                a = m
        return a
    of = [(CLR * math.cos(q * math.pi / 4), CLR * math.sin(q * math.pi / 4)) for q in range(8)] + [(0.0, 0.0)]
    return max(go(1, *o) for o in of), min(go(-1, *o) for o in of)


# ═════════════════ 힘(마찰 원 + 레일, 모든 접촉 같은 마찰) ═════════════════
RJ_A, RJ_B, RJ_P = R_A + CLR, R_B + CLR, R_P + CLR
LAM = 1.0 / math.cos(LIP * DEG)
Z_SIDE, Z_LIP = (RM[0] + RAM_ZC) / 2, (RAM_ZC + RM[1]) / 2
Z_F = (RM[0] + LAM * Z_LIP) / (1 + LAM)                  # 레일 마찰이 앞뒤로 모이는 높이
L_RAM = PIN_UP + RAM_UP
Z_HAND = HD0 + SK_H - FING_L / 2                         # 손가락이 미는 높이(꼬치 끝 15 mm 의 가운데)
Z_HAND_LOW = LV[1] + FING_D / 2                          # 손가락을 지레 바로 앞에 붙여 밀 때
L_HUB = LV[1] - HUB_Z0


def _sg(x):
    return math.copysign(1.0, x) if abs(x) > 1e-12 else 0.0


@lru_cache(None)
def rates(u, xs=0.0):
    """지레가 1 rad/s 로 올라갈 때(각속도 +1) 봉의 각속도와 블록의 빠르기(mm/s)"""
    e = 1e-4
    a, b = raw(u - e, 0.0, xs), raw(u + e, 0.0, xs)
    return (b["st"] - a["st"]) / (2 * e), (b["P"][1] - a["P"][1]) / (2 * e * DEG)


def ram_grip(sx, sy, q, ex, ez, mu):
    """블록이 레일을 누르는 힘의 합. 봉이 (sx, sy) 로 밀고 블록 바닥 (ex, ez) 자리에서 q 로 막음. 비틀림 셋을 나쁜 쪽으로 더함"""
    s = abs(sx)
    mid = abs((RAM_UP - PIN_UP) / 2)
    yaw = 2 * (s * mid + q * abs(ex) + mu * s * RAM_HW) / L_RAM
    pitch = (abs(sy) * abs(Z_S - Z_F) + q * abs(ez - Z_F)) / (L_RAM - RAM_CH)      # 윗면 비탈만큼 턱에 물린 길이가 짧음
    roll = s * abs(Z_S - Z_SIDE) / (2 * (RAM_HW - 1.5))
    return s + yaw + (1 + LAM) * (pitch + roll), (s, yaw, pitch, roll)


def solve(u, mu, dirn, q=1.0, ex=0.0, ez=Z_S, zh=Z_HAND, th=0.0, xs=0.0, assist=False, iters=400):
    """지레 각 u, 마찰 mu, dirn = +1 팔을 올림(누름) / -1 내림. 블록을 막는 힘 q 가 바닥 (ex, ez) 에. 손은 손잡이 높이 zh, 팔에 직각인 쪽에서 th(도) 비스듬히.
    돌려줌 {S: 봉이 블록을 미는 힘, H: 손 힘(음수·None = 잠김), RA: 위 핀 힘, parts}"""
    t = raw(u, 1.0 if dirn > 0 else -1.0, xs)
    ws, vy = rates(u, xs)
    ws, vy, wl = dirn * ws, dirn * vy, float(dirn)
    sv = _sg(vy) or -dirn
    dx, dy = t["G"][0] - t["E"][0], t["G"][1] - t["E"][1]
    rb = (t["B"][0] - t["L"][0], t["B"][1] - t["L"][1])
    rh = (t["H"][0] - t["L"][0], t["H"][1] - t["L"][1])
    R = math.hypot(*rh)
    hd = (dirn * (-rh[1] / R * math.cos(th * DEG)) + math.sin(th * DEG) * rh[0] / R, dirn * (rh[0] / R * math.cos(th * DEG)) + math.sin(th * DEG) * rh[1] / R)
    q_ = -q if assist else q
    grip, sx, sy, H, RA = 0.0, 0.0, 0.0, 0.0, 0.0
    parts = None
    for _ in range(iters):
        sy_n = sv * (q_ + mu * grip)
        f = math.hypot(sx, sy_n)
        ths = -mu * f * (RJ_B * _sg(ws - wl) + RJ_P * _sg(ws))
        sx_n = (dx * sy_n - ths) / dy
        g_n, parts = ram_grip(sx_n, sy_n, q, ex, ez, mu)
        s = math.hypot(sx_n, sy_n)
        tilt = 2 * abs(H) * max(0.0, zh - (HUB_Z0 + LV[1]) / 2) / L_HUB
        fr = mu * (RJ_A * (RA + tilt) + RJ_B * s * abs(_sg(wl - ws)))
        need = rb[0] * sy_n - rb[1] * sx_n + dirn * fr                # 지레를 도는 쪽으로 돌리는 데 드는 돌림힘
        arm = rh[0] * hd[1] - rh[1] * hd[0]
        H_n = need / arm
        RA_n = math.hypot(sx_n - H_n * hd[0], sy_n - H_n * hd[1])
        big = max(abs(sx_n), abs(sy_n), abs(H_n), g_n)
        if not math.isfinite(big) or big > 1e7:
            return None
        done = max(abs(sx_n - sx), abs(sy_n - sy), abs(H_n - H), abs(g_n - grip), abs(RA_n - RA)) < 1e-10 * (1 + big)
        sx, sy, H, grip, RA = sx_n, sy_n, H_n, g_n, RA_n
        if done:
            return dict(S=(sx, sy), H=H, RA=RA, grip=grip, parts=parts, t=t, hd=hd)
    return None


EXZ = [(ex, ez) for ex in (0.0, RAM_HW) for ez in (RM[0], Z_S, ANV_Z)]
SCAN_U = tuple([U_LO + 0.5 * i for i in range(0, 58)] + [U_HI - 0.1 * i for i in range(11)] + [U_LO + 0.1 * i for i in range(11)] + [stop_solid()[0], stop_solid()[1]])


def locked(mu, zh=Z_HAND, th=0.0):
    for dirn in (1, -1):
        for u in SCAN_U:
            for ex, ez in ((0.0, Z_S), (RAM_HW, RM[0]), (RAM_HW, ANV_Z)):
                s = solve(u, mu, dirn, 1.0, ex, ez, zh, th)
                if s is None or s["H"] <= 0:
                    return dirn, u
    return None


def lock_mu(zh=Z_HAND, th=0.0, top=4.0):
    if not locked(top, zh, th):
        return top, None
    lo, hi, at = 0.0, top, None
    while hi - lo > 0.005:
        m = (lo + hi) / 2
        a = locked(m, zh, th)
        if a:
            hi, at = m, a
        else:
            lo = m
    return lo, at


def lock_dir(mu):
    """손이 팔에 직각인 쪽에서 몇 도까지 비스듬해도 움직이는가"""
    lo, hi = 0.0, 90.0
    while hi - lo > 0.1:
        m = (lo + hi) / 2
        if locked(mu, Z_HAND, m) or locked(mu, Z_HAND, -m):
            hi = m
        else:
            lo = m
    return lo


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def box_union_props(rects):
    """네모를 모은 단면의 (넓이, 가운데 높이, 관성 모멘트, 아래쪽·위쪽 단면 계수). GLM 이 짠 함수(검토해 줄여 씀)"""
    ar = sum((b - a) * (d - c) for a, b, c, d in rects)
    zc = sum((b - a) * (d - c) * (c + d) / 2 for a, b, c, d in rects) / ar
    i = sum((b - a) * (d - c) ** 3 / 12 + (b - a) * (d - c) * ((c + d) / 2 - zc) ** 2 for a, b, c, d in rects)
    return ar, zc, i, i / (zc - min(r[2] for r in rects)), i / (max(r[3] for r in rects) - zc)


def cut_width(plan, p, ang):
    """점 p 를 지나 ang(도) 쪽으로 그은 줄이 모양을 자르는 길이의 합"""
    u = (math.cos(ang * DEG) * 400, math.sin(ang * DEG) * 400)
    return LineString([(p[0] - u[0], p[1] - u[1]), (p[0] + u[0], p[1] + u[1])]).intersection(plan).length


@lru_cache(None)
def load_cases():
    """(지레 각, 마찰, 쪽, 곱하는 수, 풀이). 손 10 N(가장 잘 먹히는 팔에 직각인 쪽)이 다 걸릴 때.
    누름: 블록과 모루 사이에 두께가 어떤 것이든 끼어 어느 각에서 막혀도(블록 바닥의 가운데·모서리 여섯 자리), 놀음으로 멈추는 각이 더 간 자리까지. 올림: 블록을 손으로 HOLD 까지 붙잡음"""
    hi, lo = stop_solid()
    us = sorted(set([round(lo + 0.1 * i, 3) for i in range(12)] + [float(x) for x in range(-16, 12)] + [round(hi - 0.1 * i, 3) for i in range(30)] + [hi]))
    out = []
    for mu in (0.2, 0.3, 0.5):
        for u in us:
            for ex, ez in EXZ:
                for xs in (-RG, RG):
                    s = solve(u, mu, 1, 1.0, ex, ez, xs=xs)
                    out.append((u, mu, 1, HAND / s["H"], s))
                    s = solve(u, mu, -1, 1.0, ex, ez, xs=xs)
                    out.append((u, mu, -1, min(HOLD, HAND / s["H"]), s))
    return out


@lru_cache(None)
def peak():
    """봉 힘, 위 핀 힘, 레일 힘(옆, 돌아감, 앞뒤, 기욺)의 최댓값과 그때의 (각, 마찰, 쪽)"""
    v = dict(S=0.0, RA=0.0, side=0.0, lip=0.0, Q=0.0)
    at = {}
    for u, mu, dirn, q, s in load_cases():
        sd, yaw, pit, rol = (x * q for x in s["parts"])
        for k, x in (("S", q * math.hypot(*s["S"])), ("RA", q * s["RA"]), ("side", sd + yaw), ("lip", LAM * (pit + rol)), ("Q", q)):
            if x > v[k]:
                v[k], at[k] = x, (u, mu, dirn)
    return v, at


R_TILT = R_H + TIP_R                                     # 손이 지레를 앞으로 당길 때 귀까지의 지렛대


@lru_cache(None)
def stress_rows():
    """(이름, 응력, 한계): 힘은 load_cases 의 최댓값, 손 10 N 이 손잡이 높이에서 만드는 휨은 가장 나쁜 쪽으로 더함"""
    v, _ = peak()
    Sm, Ra = v["S"], v["RA"]
    fit = K.FIT_D
    lp = lever_plan()
    h9, mh = LV[1] - LV[0], HAND * (Z_HAND - T)
    # 지레 목: 위 핀과 무릎 핀 사이를 가로지르는 여러 자리에서 자른 폭
    zc = sum(LV) / 2
    neck = 1e9
    for s in np.arange(0.3, 1.01, 0.1):
        neck = min(neck, cut_width(lp.difference(key_hole()), (B0[0] * s, B0[1] * s), BEND + 90.0))
    m_out, m_in = Sm * (zc - Z_S) + HAND * (Z_HAND - zc), HAND * (R_H + 5.0)
    s_neck = Sm / (neck * h9) + m_out / (neck * h9 ** 2 / 6) + m_in / (h9 * neck ** 2 / 6)
    # 팔: 손 10 N 이 옆·앞 어느 쪽으로 비스듬해도(두 휨이 함께), 손잡이 높이의 비틀림
    ha = LV[1] - REC_Z                                     # 팔은 어디나 얕게 판 두께뿐이라고 봄
    s_arm, d = 0.0, (math.cos(SLOPE * DEG), math.sin(SLOPE * DEG))
    for x in np.arange(14.0, ARM - 2.0, 3.0):
        p = (B0[0] + x * d[0], B0[1] + x * d[1])
        w = cut_width(lp.intersection(box(-60, p[1] - 14, 120, p[1] + 14)), p, SLOPE + 90.0)
        L = ARM - x
        tau = HAND * (Z_HAND - zc) / (0.21 * w * ha ** 2) if w > ha else HAND * (Z_HAND - zc) / (0.21 * ha * w ** 2)
        b = HAND * L * math.hypot(6 / (ha * w ** 2), 6 / (w * ha ** 2))
        s_arm = max(s_arm, b / 2 + math.hypot(b / 2, tau))
    # 받침 띠: 당김 + 봉 힘이 판 앞에서 걸려 생기는 휨 + 손잡이 높이의 휨
    bp = base_plan().difference(WIN)
    s_strip = 0.0
    for y in np.arange(RAIL_TOP + 1, A[1] - R_A, 2.0):
        w = cut_width(bp.intersection(box(-60, y - 1, 60, y + 1)), (0.0, y), 0.0)
        s_strip = max(s_strip, Sm / (w * T) + (Sm * (Z_S - T / 2) + HAND * (Z_HAND - T / 2)) / (w * T ** 2 / 6))
    # 블록: 핀이 앞판을 비트는 휨을 골 옆 다리와 앞판이 함께 받음
    ar, zr, _, wl, wu = box_union_props([(-RAM_HW, -CH_HW, RM[0], RM_IN), (CH_HW, RAM_HW, RM[0], RM_IN), (-RAM_HW, RAM_HW, RM_IN, RM[1])])
    s_ram = Sm / ar + Sm * abs(zr - Z_S) / min(wl, wu)
    foot = PIN_UP - EYE_PD - 0.7
    s_foot = Sm * (RM_IN - RM[0]) / 2 / (2 * RAM_HW * foot ** 2 / 6)
    s_anv = Sm * (ANV_Z - T) / (2 * RAM_HW * (ANV_TOP - K.BASE_TOP) ** 2 / 6)
    zr2 = 2 * (RM[1] - T) * RAIL_W ** 2 / 6              # 레일 벽: 힘이 끝에 몰려 높이의 두 배 길이만 버틴다고 봄
    s_rail = (v["side"] * (Z_LIP - T) + v["lip"] * (RM[1] - T)) / zr2
    e_n = HAND * (R_TILT + HUB_BR) / (HUB_BR + R_A * abs(math.cos((EAR_ANG + 180) * DEG)))
    eh = EAR_OUT * math.tan(CONE * DEG) + EAR_T
    n_st = HAND * R_H / R_S * 1.0
    w_sk = _w(K.SKEWER_D)
    return [
        ("위 핀 뿌리", (Ra * (Z_S - T) + mh + HAND * R_TILT) / _w(2 * R_A), LIM_X),
        ("위 핀 뿌리 가로 밀림", 4 / 3 * Ra / (math.pi * R_A ** 2), LIM_X),
        ("귀", e_n * EAR_OUT / (EAR_W * eh ** 2 / 6), LIM_X),
        ("무릎 핀 뿌리", Sm * (LV[0] - Z_S) / _w(2 * R_B), LIM_X),
        ("지레 통", Ra * (LV[0] - Z_S) / (_w(2 * HUB_BR, 2 * (R_A + EAR_OUT + KEY_ALLOW))), LIM_X),
        ("지레 목 판", s_neck, LIM_P),
        ("지레 팔(비스듬한 손 힘과 비틀림)", s_arm, LIM_P),
        ("블록 핀 뿌리", Sm * (RM_IN - Z_S) / _w(2 * R_P), LIM_X),
        ("블록 앞판과 다리", s_ram, LIM_P),
        ("블록 바닥 턱", s_foot, LIM_X),
        ("모루 턱(모루 앞 끝만 눌릴 때)", s_anv, LIM_X),
        ("레일 뿌리", s_rail, LIM_X),
        ("받침판 띠", s_strip, LIM_P),
        ("봉 눈 벽(블록을 붙잡고 당김, 굽은 벽이라 2.5배)", 2.5 * max(q * math.hypot(*s["S"]) for _, _, d_, q, s in load_cases() if d_ < 0) / (2 * (EYE_PD - R_P - CLR) * (ST[1] - ST[0])), LIM_P),
        ("봉 가는 곳 눌림", Sm / (2 * 5.0 * (ST[1] - ST[0])), LIM_P),
        ("멈춤 꼬치 휨", n_st * (LV[1] - BEVEL[1] - BOSS_Z) / w_sk, LIM_SK),
        ("멈춤 꼬치 자리", (n_st * (LV[1] - T)) / _w(12.6, fit), LIM_X),
        ("손잡이 꼬치 휨", HAND * (Z_HAND - LV[1]) / w_sk, LIM_SK),
        ("손잡이 자리 돋을", HAND * (Z_HAND - LV[0]) / _w(2 * TIP_R, fit), LIM_X),
    ]


def buckle():
    """봉이 앞뒤로 휘어지기 시작하는 힘(가장 가는 폭으로)"""
    return math.pi ** 2 * 2000.0 * (10.0 * (ST[1] - ST[0]) ** 3 / 12.0) / STRUT ** 2


# ═════════════════ 꼬치 뽑힘(n134 의 peg_pull_multi 그대로) ═════════════════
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
        T_ = M * max(ds) / den if den > 0 else float("inf")
        if T_ > best[0]:
            best = (T_, f"변 {k}")
    return best


@lru_cache(None)
def anchor_pull():
    """손잡이 손 10 N(26 방향, 다섯 자세)만 / 블록을 손으로 HOLD 까지 붙잡은 채(위·아래·왼·오른쪽) / 블록·무릎·팔을 앞으로 10 N 당김. 멈춤 꼬치는 셈에 넣지 않음"""
    plan = base_plan().simplify(0.2)
    pegs = [K.hole(h) for h in H_ANCH]
    dirs = [tuple(x / math.sqrt(sum(y * y for y in v)) for x in v) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]
    out = {"손잡이만": 0.0, "블록을 붙잡고 손잡이를 밂": 0.0, "앞으로 당김": 0.0}
    for u in (U_LO, -8.0, 0.0, 6.0, U_HI):
        t = pose(u)
        for dv in dirs:
            hand = ((*t["H"], HD0 + SK_H), tuple(HAND * x for x in dv))
            out["손잡이만"] = max(out["손잡이만"], peg_pull_multi(plan, pegs, [hand])[0])
            for hv in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                hold = ((*t["P"], RM[1]), (HOLD * hv[0], HOLD * hv[1], 0.0))
                out["블록을 붙잡고 손잡이를 밂"] = max(out["블록을 붙잡고 손잡이를 밂"], peg_pull_multi(plan, pegs, [hand, hold])[0])
        for p in (t["P"], t["B"], t["H"]):
            out["앞으로 당김"] = max(out["앞으로 당김"], peg_pull_multi(plan, pegs, [((*p, LV[1]), (0.0, 0.0, HAND))])[0])
    return out


# ═════════════════ 손가락·끼임 ═════════════════
@lru_cache(None)
def finger_scan():
    best, who = 1e9, ""
    tip = HD0 + SK_H
    for u in list(range(int(U_LO), int(U_PRESS) + 1)) + [U_LO, U_HI]:
        t = pose(u) if u < U_PRESS else raw(u, 1.0)
        fz = _cyl(FING_D / 2, tip - FING_L, tip, *t["H"], 48)
        for k, m in all_solids(t).items():
            if k == "손잡이 꼬치":
                continue
            g = float(fz.min_gap(m, 40.0))
            if g < best:
                best, who = g, k
    return best, who, tip


# 공통 셈법(정역학): scratch/pinch/pinch_ref.py 를 그대로 옮김. 뺀 자리를 적는 room 과 audit 만 더함(값은 같음)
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
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 다른 몸 때문에 뺀 자리를 담을 목록(값은 안 바뀜).  fing: 들어가는 손가락 지름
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

        def room(k, j, dr):
            """(뺀 자리를 적을 때만) 닫히기 앞서 다른 몸을 무시하면 지름 16 이 두 몸 사이에 들어가는 자세들, 그 점, 바깥쪽 방향"""
            q = k - dr * np.arange(n)
            q = q % n if cyclic else q[(q >= 0) & (q < n)]
            z = np.nonzero(f[q, j] <= 0)[0]
            q = q[:z[0]] if len(z) else q
            jj = np.full(len(q), J[j])
            q = q[dist(at(a, q, jj, np.full(len(q), fing / 2)), G[b][q]) >= fing / 2]
            return [(int(i), at(a, np.array(i), J[j], 0.0), at(a, np.array(i), J[j], 1.0)) for i in (*q, k)]
        hits = []
        for v, k, j, dr, rate, arm, ang in sorted(cand, reverse=True):
            if v <= rec["F"]:
                break                                             # 길 전체의 최솟값은 12 를 지날 때의 값을 넘지 못함
            c = at(a, np.array(k), J[j], half)
            cov = [o for o in obs if first and o != a and frozenset((a, o)) not in skip and G[o][k].distance(shapely.points(c)) < half - 0.3]
            if cov:                                               # 다른 몸 o 가 먼저 그 손가락을 누름: (가, o) 짝을 세는 때만 뺌
                if audit is not None:
                    audit.append((v, a, b, cov, k, dr, room(k, j, dr)))
                continue
            back = k - dr * np.arange(n)
            back = back % n if cyclic else back[(back >= 0) & (back < n)]
            shut = np.nonzero(f[back, j] <= 0)[0]
            back = back[:shut[0]] if len(shut) else back
            p16, got = at(a, back, np.full(len(back), J[j]), np.full(len(back), fing / 2)), np.ones(len(back), bool)
            for o in [b] + obs:
                got[got] = dist(p16[got], G[o][back[got]]) >= fing / 2 - (0.0 if o == b else 0.3)
            if not got.any():
                if audit is not None:
                    audit.append((v, a, b, [], k, dr, room(k, j, dr)))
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
    d = {"받침판": Polygon(base_plan().exterior), "왼 레일": rail_fronts()[0].intersection(box(-99, ANV_TOP, 99, 99)), "오른 레일": rail_fronts()[1].intersection(box(-99, ANV_TOP, 99, 99)),
         "모루": box(XS - ANV_HW, K.BASE_TOP, XS + ANV_HW, ANV_TOP), "모루 앞 턱": box(XS - RAM_HW, K.BASE_TOP, XS + RAM_HW, STEP_Y), "위 핀과 귀": unary_union([circ(R_A), ear_plan()]).buffer(0.01), "멈춤 꼬치 자리": circ(6.3, S),
         "바닥판": box(K.BOARD_X[0], 0.0, K.BOARD_X[1], K.BASE_TOP)}
    d["위 핀과 귀"] = affinity.translate(d["위 핀과 귀"], *A)
    return {k: _smooth(g) for k, g in d.items()}


Z_SPAN = {"무릎 지레": (LV[0], LV[1]), "압축 봉": ST, "누름 블록": RM, "손잡이 꼬치": (HD0, HD0 + SK_H), "왼 레일": (T, RM[1]), "오른 레일": (T, RM[1]), "모루": (T, ANV_Z), "모루 앞 턱": (ANV_Z, RM[1]), "위 핀과 귀": (T, 30.0), "멈춤 꼬치 자리": (T, BOSS_Z), "바닥판": (0.0, 60.0), "받침판": (0.0, T)}


def nip_bodies(grow=0.0):
    """이름 → (함께 움직이는 무리, 자기 좌표의 앞모습, 앞면 높이). grow = 출력이 부풀거나 줄어 윤곽이 달라진 양"""
    d = {"무릎 지레": ("lev", _smooth(Polygon(lever_plan().exterior))), "압축 봉": ("st", _smooth(strut_plan())),
         "누름 블록": ("ram", box(-RAM_HW, -PIN_UP, RAM_HW, RAM_UP).difference(ram_notch()).buffer(0.4)), "손잡이 꼬치": ("lev", circ(SKR, TIP_L, 24))}
    d.update({k: ("fix", g) for k, g in fixed_fronts().items()})
    return {k: (kd, g.buffer(grow) if grow else g, Z_SPAN[k][1]) for k, (kd, g) in d.items()}


NIP_N = 350                                              # 지레가 도는 29도를 나눈 자세 수


@lru_cache(None)
def nip_poses():
    return [pose(float(u)) if u < U_PRESS else raw(float(u), 1.0) for u in np.linspace(U_LO, U_HI, NIP_N)]


@lru_cache(None)
def pinch(grow=0.0, step=1.0, fing=FING_D, squeeze=SQUEEZE):
    """공통 셈법으로 잰 손가락 끼임: ({(가, 나): dict}, 앞을 덮은 몸 때문에 뺀 자리 목록). 움직이는 넷끼리와 고정된 모든 것(판·레일·바닥판까지), 뺀 짝 없음"""
    ts, hid = nip_poses(), []
    where = lambda kd, k: {"lev": (ts[k]["u"] * DEG, ts[k]["L"]), "st": (ts[k]["st"] * DEG, ts[k]["E"]), "ram": (0.0, ts[k]["P"]), "fix": (0.0, (0.0, 0.0))}[kd]   # noqa: E731
    way = np.full(NIP_N, R_H * (U_HI - U_LO) * DEG / (NIP_N - 1))
    return pinch_ref(nip_bodies(grow), where, NIP_N, lambda a, b: way, step=step, cyclic=False, audit=hid, fing=fing, squeeze=squeeze), hid


ONLY = ("위 핀과 귀", "멈춤 꼬치 자리")                    # 받침 가운데 따로 떼어 닿는지 보는 것
DZ_CUT = 0.5                                             # 실제 입체를 앞뒤로 얇게 썬 간격


@lru_cache(None)
def _cuts():
    """실제 입체를 DZ_CUT 마다 썬 단면(자기 좌표): {이름: (무리, [(높이, 단면)])}. 뒤판과 바닥판은 구멍을 메운 덩어리(지름 6 넘는 손가락 끝은 구멍에 못 들어감)"""
    d = {"무릎 지레": ("lev", lever_local()), "압축 봉": ("st", strut_local()), "누름 블록": ("ram", ram_local()), "손잡이 꼬치": ("lev", _sk(*TIP_L, HD0, HD0 + SK_H)),
         "받침": ("fix", base_asm()), **{k: ("fix", m) for k, m in fixed_bits().items() if k in ONLY}, "멈춤 꼬치": ("fix", statics()["멈춤 꼬치"]), "바닥판": ("fix", base_floor()), "뒤판": ("fix", _bx(*K.BOARD_X, 0.0, K.BOARD_Y[1], -K.BOARD_T, 0.0))}
    out = {}
    for nm, (kd, m) in d.items():
        b, tm = m.bounding_box(), K.to_mesh(m)
        flat = {round(float(z), 3) for z in tm.triangles_center[np.abs(tm.face_normals[:, 2]) > 0.999, 2]}      # 평평한 면은 바로 위아래에서도 썲
        zs = sorted({round(float(z), 3) for z in np.arange(b[2] + DZ_CUT / 2, b[5], DZ_CUT)} | {z + e for z in flat for e in (-0.01, 0.01) if b[2] < z + e < b[5]})
        out[nm] = (kd, [(float(z), g) for z, g in ((z, K.D.man_slice(m, float(z))) for z in zs) if not g.is_empty])
    return out


def ball_room(nm, ks, c, zs):
    """자세 ks[i] 에서 (c[i], 높이 zs[j]) 에 가운데를 둔 공이 부품 nm 의 살에 닿지 않는 가장 큰 반지름(배열 i, j)"""
    kd, cut = _cuts()[nm]
    ts = [nip_poses()[k] for k in ks]
    a = np.array([t[{"lev": "u", "st": "st"}[kd]] * DEG if kd in ("lev", "st") else 0.0 for t in ts])
    o = np.array([t[{"lev": "L", "st": "E", "ram": "P"}[kd]] if kd != "fix" else (0.0, 0.0) for t in ts])
    q, co, si = np.asarray(c) - o, np.cos(a), np.sin(a)
    p = shapely.points(np.stack([co * q[:, 0] + si * q[:, 1], -si * q[:, 0] + co * q[:, 1]], 1))
    best = np.full((len(ks), len(zs)), 99.0)
    for z, g in cut:
        best = np.minimum(best, np.hypot(shapely.distance(p, g)[:, None], np.asarray(zs)[None] - z))
    return best


def behind(hid, d=SQUEEZE, slack=0.5, dz=0.5):
    """앞을 덮은 몸 때문에 뺀 자리에 옆·위·아래에서라도 손가락이 들어갈 수 있는가를 실제 입체로 봄. 한도를 넘을 수 있는 자리마다, 닫히기 앞서 두 몸 사이가 16 넘게 벌어진 자세들에서
    다 눌린 손가락 굵기의 공(지름 d)을 가 에 댄 채 앞뒤로 dz 마다 놓음. 모든 부품에 0.2 넘게 안 파고들고(들어감), 닫힌 자세에서 두 몸에 다 닿으면 들어가는 자리. 돌려줌 (살펴본 자리 수, 들어가는 자리 [(힘, 가, 나, 자세, 가운데)])"""
    got, hs = [], [h for h in sorted(hid, key=lambda q: -q[0]) if h[0] > PINCH_LIM]
    real = lambda q: q if q in COL_MOVE or q in ONLY or q == "바닥판" else "받침"   # noqa: E731
    zs = np.arange(-d / 2, 60.0 + d / 2, dz)
    for v, a, b, _, _, _, room in hs:
        if len(room) < 2:                                    # 두 몸 사이가 16 넘게 벌어진 적이 없음
            continue
        room = room[:-1][::4] + room[-1:]                    # 지레 0.33도마다
        ks, p, q = [r[0] for r in room], np.array([r[1] for r in room]), np.array([r[2] for r in room])
        c = p + (q - p) * d / 2                               # 앞모습은 0.4 부풀린 것이라 실제 살과는 0.4 떨어짐: 닿는지는 slack 까지 봐줌
        touch = np.maximum(ball_room(real(a), ks[-1:], c[-1:], zs), ball_room(real(b), ks[-1:], c[-1:], zs))[0] < d / 2 + slack
        if not touch.any():
            continue
        free = np.min([ball_room(nm, ks[:-1], c[:-1], zs[touch]) for nm in _cuts()], axis=0) >= d / 2 - 0.2
        if free.any():
            i, j = np.argwhere(free)[0]
            got.append((v, a, b, ks[-1], (*[round(float(x), 1) for x in c[i]], float(zs[touch][j]))))
    return len(hs), got


# ═════════════════ 기울기·안 빠짐 ═════════════════
def tilt_solid(m, th, az, c):
    """점 c 를 가운데로 수평에서 az 도 쪽 축 둘레로 th(도)만큼 기울임"""
    m = m.translate((-c[0], -c[1], -c[2])).rotate((0.0, 0.0, -az)).rotate((th, 0.0, 0.0)).rotate((0.0, 0.0, az))
    return m.translate(tuple(c))


LEV_TILT = 2 * CLR / L_HUB / DEG                         # 지레가 위 핀에서 기우는 각(구멍 틈 나누기 통 길이)


@lru_cache(None)
def tilt_gaps():
    """지레(손잡이와 함께)를 뒤로 틈만큼 밀고 구멍 틈만큼 여덟 방향으로 실제로 기울여, 위 핀·무릎 이음 밖의 모든 것과 가장 가까운 거리"""
    st = statics()
    fix = {"멈춤 꼬치 자리": _cyl(6.3, T, BOSS_Z, *S),
           "레일": along_y(RAIL_LF, ANV_TOP, RAIL_TOP).translate((XS, 0, 0)) + along_y(RAIL_R, ANV_TOP, RAIL_TOP).translate((XS, 0, 0)),
           "받침판 앞면": K.prism(base_plan().difference(circ(HUB_R + 1, A)), 0.0, T), "뒤판": st["뒤판"]}
    best = (99.0, "", 0.0)
    for u in (U_LO, -11.0, -5.0, 0.0, 5.0, U_PRESS):
        t = pose(u)
        d = movers(t)
        back = max(HUB_Z0 - T - HUB_BR * math.sin(LEV_TILT * DEG), 0.0)           # 기운 통의 뒤 가장자리가 받침판에 얹힐 때까지만 뒤로 감
        lev = (d["무릎 지레"] + d["손잡이 꼬치"]).translate((0.0, 0.0, -back))
        oth = {**fix, "누름 블록": d["누름 블록"]}
        for az in range(0, 360, 45):
            m = tilt_solid(lev, LEV_TILT, az, (*t["L"], (HUB_Z0 + LV[1]) / 2))
            for k, q in oth.items():
                g = float(m.min_gap(q, 4.0)) if hit(m, q) <= 0 else -1.0
                if g < best[0]:
                    best = (g, k, u)
    return best


@lru_cache(None)
def pull_out():
    """손으로 앞으로 당겨 봄(입체를 실제로 움직임): 일하는 모든 각에서 1~4 mm 갈 때 무엇엔가 걸리는 부피의 최솟값, 그리고 처음 노는 거리. {이름: (노는 거리, 걸리는 부피 최소)}"""
    st = statics()["받침"]
    out = {}
    us = [U_LO + 0.1, -12.0, -7.0, -2.0, 3.0, U_PRESS]
    for nm, stops in (("무릎 지레", None), ("누름 블록", None), ("압축 봉", ("무릎 지레", "누름 블록"))):
        play, vol = 0.0, 1e9
        for u in us:
            d = movers(pose(u))
            tg = [st] if stops is None else [d[k] for k in stops]
            f = lambda z: sum(hit(d[nm].translate((0.0, 0.0, float(z))), q) for q in tg)   # noqa: E731,B023
            z = 0.0
            while z < 3.0 and f(z + 0.05) <= TOL_V:
                z += 0.05
            play = max(play, z)
            vol = min([vol] + [f(q) for q in (1.0, 2.0, 3.0, 4.0)])
        out[nm] = (play, vol)
    return out


@lru_cache(None)
def ear_cover():
    """귀 둘이 지레 앞면을 덮는 넓이(제곱 mm): (끼우는 각에서, 일하는 각 가운데 가장 작을 때)"""
    hub = circ(HUB_R).difference(key_hole())
    f = lambda u: ear_plan().intersection(affinity.rotate(hub, u, origin=(0, 0))).area   # noqa: E731
    return f(U_KEY), min(f(u) for u in np.arange(stop_solid()[1], U_HI + 1, 0.5))


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st = statics()
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=1.0: max(hits(m.translate((0.0, 0.0, float(z))), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    out = []
    cur = [st["뒤판"], st["바닥판"]]
    out.append(("받침", down(st["받침"], cur, 30.0, 2.0)))
    cur.append(st["받침"])
    for n in PEG_NAMES.values():
        out.append(("받침 꼬치", down(st[n], cur, 30.0, 3.0)))
    cur += [st[n] for n in PEG_NAMES.values()]
    ram, bar = ram_local(), strut_local()
    out.append(("봉 작은 구멍을 블록 핀에(책상)", max(hit(bar.translate((0.0, STRUT, -float(z))), ram) for z in np.arange(0.0, 12.1, 0.5))))
    w = 0.0                                                # 블록과 봉을 레일 위에서 아래로. 봉은 왼쪽으로 기울여 위 핀을 비켜 감
    for y in np.arange(KEY["P"][1], RAIL_TOP + PIN_UP + 2.0, 1.0):
        th = 10.7 if y > KEY["P"][1] + 0.5 else KEY["st"]
        e = (XS - STRUT * math.sin(th * DEG), y + STRUT * math.cos(th * DEG))
        w = max(w, hits(ram.translate((XS, y, 0.0)), cur), hits(_place(bar, th, *e), cur))
    out.append(("블록과 봉을 레일 위에서 아래로", w))
    k = movers(KEY)
    out.append(("지레를 위 핀과 봉에", down(k["무릎 지레"], cur + [k["압축 봉"], k["누름 블록"]], 32.0, 0.5)))
    w = 0.0
    for u in np.arange(U_KEY, 0.01, 1.0):
        d = movers(raw(float(u)))
        w = max(w, hits(d["무릎 지레"], cur + [d["압축 봉"], d["누름 블록"]]), hits(d["압축 봉"], cur + [d["누름 블록"]]), hits(d["누름 블록"], cur))
    out.append(("팔을 수평까지 올리기", w))
    d = movers(pose(0.0))
    cur += [d["무릎 지레"], d["압축 봉"], d["누름 블록"]]
    out.append(("멈춤 꼬치", down(st["멈춤 꼬치"], cur, 40.0, 2.0)))
    out.append(("손잡이 꼬치", down(d["손잡이 꼬치"], cur + [st["멈춤 꼬치"]], 20.0, 1.0)))
    return out


# ═════════════════ 힘이 커지는 배수·되풀림·빨리 움직이기 ═════════════════
@lru_cache(None)
def gains():
    """블록이 누르는 힘 나누기 손 힘: {(각 이름, 마찰): 배수}"""
    return {(n, mu): 1.0 / solve(u, mu, 1)["H"] for n, u in (("아래", U_LO), ("끝", U_PRESS)) for mu in (0.0, 0.2, 0.3, 0.5)}


@lru_cache(None)
def release():
    """10 N 으로 꾹 누른 뒤 놓아도 부품이 눌린 채 버틸 때, 팔을 도로 내리는 데 드는 손 힘(가장 큰 값). 모든 누르는 각, 마찰 0.2·0.3·0.5·0.847"""
    w = (0.0, 0.0, 0.0)
    for mu in (0.2, 0.3, 0.5, LOCK_NEED):
        for u in [x for x in SCAN_U]:
            q = HAND / solve(u, mu, 1)["H"]
            h = solve(u, mu, -1, q, assist=True)["H"]
            if h > w[0]:
                w = (h, u, mu)
    return w


@lru_cache(None)
def back_drive():
    """지레를 놓고 블록을 위로 밀 때 지레를 돌리고도 남는 정도: {(각 이름, 마찰): 손으로 도와야 하는 힘(1 N 당), 음수면 저절로 돌아감}"""
    return {(n, mu): solve(u, mu, -1, 1.0, assist=True)["H"] for n, u in (("아래", U_LO), ("끝", U_PRESS)) for mu in (0.2, 0.3, 0.5)}


@lru_cache(None)
def fast_load():
    """팔을 1초에 두 번 오르내릴 때(사인 왕복) 드는 손 힘(마찰 0.5): (손 힘 N, 지레 무게 g, 블록과 봉 무게 g, 무게만으로 팔이 내려가려는 돌림힘, 그때 마찰 0.5 돌림힘)"""
    d = movers(raw(U_LO))
    amp, w = (U_HI - U_LO) / 2 * DEG, 4 * math.pi
    alp = amp * w * w
    tm = K.to_mesh(lever_local() + _sk(*TIP_L, HD0, HD0 + SK_H))
    ml = float(tm.volume) * 1.24e-6
    c = tm.center_mass
    izz = float(tm.moment_inertia[2][2]) * 1.24e-6 + ml * float(c[0] ** 2 + c[1] ** 2)        # kg mm2
    mr = sum(float(d[k].volume()) for k in ("누름 블록", "압축 봉")) * 1.24e-6
    load = mr * (9.81 + 16.0 * alp / 1000.0)                                                   # 블록은 1 rad 에 16 mm 아래로 움직임
    need = (izz * alp / 1000.0 + ml * 9.81 * math.hypot(c[0], c[1])) / R_H + load * max(solve(u, 0.5, s_)["H"] for u in (U_LO, 0.0, U_PRESS) for s_ in (1, -1)) + 0.5 * RJ_A * (ml * 9.81 + ml * alp * R_H / 1000.0) / R_H
    a = U_LO * DEG
    t_w = ml * 9.81 * (c[0] * math.cos(a) - c[1] * math.sin(a)) - mr * 9.81 * abs(rates(U_LO)[1])
    return need, ml * 1000, mr * 1000, t_w, 0.5 * (RJ_A * (ml + mr) + RJ_B * mr + RJ_P * mr) * 9.81


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m, flip=False):
    if flip:
        m = m.rotate((0.0, 180.0, 0.0))
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
lever_make = lru_cache(None)(lambda: _flat(lever_local(), True))
strut_make = lru_cache(None)(lambda: _flat(strut_local()))
ram_make = lru_cache(None)(lambda: _flat(ram_local(), True))

PARTS = [
    dict(file="164-base.stl", label="받침(위 핀과 귀, 레일 둘, 모루 한 몸)", count=1, make=base_make,
         pose="뒤판에 닿는 넓은 면을 바닥에 놓고 핀이 위로 서게 뽑아요. 레일 턱과 귀 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="164-lever.stl", label="무릎 지레(긴 팔과 무릎 핀 한 몸)", count=1, make=lever_make,
         pose="앞면을 바닥에 놓고 굵은 통과 무릎 핀이 위로 서게 뽑아요. 손잡이 구멍 속 천장이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="164-strut.stl", label="압축 봉(가운데 위쪽이 굵은 막대)", count=1, make=strut_make, pose="납작하게 놓고 뽑아요"),
    dict(file="164-ram.stl", label="누름 블록(핀 한 몸)", count=1, make=ram_make, pose="앞면을 바닥에 놓고 핀이 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_H, count=1, use="손잡이(지레 팔 끝 구멍 속 끝까지)", at=[]),
    dict(len=SK_ST, count=1, use="멈춤 꼬치(지레의 활 모양 홈과 받침을 지나 뒤판에)", at=[H_ST]),
    dict(len=SK_AN, count=len(H_ANCH), use="받침 꼬치(받침을 지나 뒤판에)", at=list(H_ANCH)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 놀음 여유(맞닿아 움직이는 짝 밖) ═════════════════
def fixed_bits():
    """받침에서 봉·지레·블록이 스쳐 지나는 곳만 따로"""
    return {"위 핀과 귀": _cyl(R_A, T + 0.6, ear_top(Z_EAR), *A) + ear(R_A, EAR_ANG, Z_EAR, *A) + ear(R_A, EAR_ANG + 180.0, Z_EAR, *A),
            "멈춤 꼬치 자리": _cyl(6.3, T + 0.6, BOSS_Z, *S),
            "레일": along_y(RAIL_LF, ANV_TOP, RAIL_TOP).translate((XS, 0, 0)) + along_y(RAIL_R, ANV_TOP, RAIL_TOP).translate((XS, 0, 0)),
            "모루": _bx(XS - ANV_HW, XS + ANV_HW, K.BASE_TOP, ANV_TOP, T + 0.6, ANV_Z)}


SLIDE = {frozenset(p) for p in [("위 핀과 귀", "무릎 지레"), ("레일", "누름 블록"), ("모루", "누름 블록")]}


def _deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤)"""
    tl, yaw = LEV_TILT * DEG, 2 * RG / (RAIL_TOP - ANV_TOP - 12.0)
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d.update({k: (0.0, 0.0, 0.0) for k in ("뒤판", "바닥판", *fixed_bits())})
    d["무릎 지레"] = (CLR + tl * L_HUB / 2, Z_EAR - LV[1] + tl * (NECK + HB_R), HUB_Z0 - T + tl * (NECK + HB_R - HUB_BR))
    d["손잡이 꼬치"] = (CLR + tl * (HD0 + SK_H - (HUB_Z0 + LV[1]) / 2), Z_EAR - LV[1] + tl * R_TILT, HUB_Z0 - T + tl * R_TILT)
    lf = RG / math.cos(LIP * DEG) + 0.3
    d["누름 블록"] = (RG + yaw * L_RAM / 2, lf, RM[0] - T)
    d["압축 봉"] = (CLR + d["무릎 지레"][0], LV[0] - ST[1] + 0.4, ST[0] - T)
    return d


@lru_cache(None)
def play_margins():
    """맞닿아 움직이는 짝 밖의 모든 쌍: 거리에서 두 부품의 놀음을 뺀 나머지. 가장 빠듯한 넷"""
    dl, best = _deltas(), {}
    for u in list(range(int(U_LO), int(U_PRESS) + 1, 2)) + [U_PRESS]:
        d = all_solids(pose(u))
        d.pop("받침")
        d.update(fixed_bits())
        for p, q in itertools.combinations(d, 2):
            pr = frozenset((p, q))
            if pr in JOINTS or pr in SLIDE or not (p in COL_MOVE or q in COL_MOVE) or not _bb_hit(d[p], d[q], 6.0):
                continue
            g = float(d[p].min_gap(d[q], 6.0))
            if g >= 6.0:
                continue
            bp, bq = d[p].bounding_box(), d[q].bounding_box()
            if K.D.man_project(d[p]).intersection(K.D.man_project(d[q])).area > 0.5:
                lo, hi = (p, q) if bp[2] + bp[5] < bq[2] + bq[5] else (q, p)
                need = dl[lo][1] + dl[hi][2]
            else:
                need = dl[p][0] + dl[q][0]
            if g - need < best.get((p, q), (1e9,))[0]:
                best[(p, q)] = (g - need, g, need, u)
    return sorted(best.items(), key=lambda kv: kv[1][0])[:4], dl


COL_MOVE = ("압축 봉", "누름 블록", "무릎 지레", "손잡이 꼬치")


@lru_cache(None)
def solid_pins():
    """실제 입체에서 핀과 구멍의 틈(놀음 가운데 자세)이 정한 틈과 어긋나는 값의 최댓값: 핀 셋, 여섯 자세"""
    w = 0.0
    top = _cyl(R_A, HUB_Z0, LV[1], *A)
    for u in (U_LO, -11.0, -5.0, 0.0, 6.0, 10.0):
        d = movers(raw(u))
        w = max(w, abs(float(top.min_gap(d["무릎 지레"], 3.0)) - CLR), abs(float((d["무릎 지레"] ^ _bx(-100, 100, 0, 200, 0.0, 15.7)).min_gap(d["압축 봉"], 3.0)) - CLR),
                abs(float((d["누름 블록"] ^ _bx(-100, 100, 0, 200, 0.0, 15.7)).min_gap(d["압축 봉"], 3.0)) - CLR))
    return w


# ═════════════════ 학생에게 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


def knee_deg(u):
    """무릎 각: 무릎 핀에서 위 핀 쪽과 블록 핀 쪽 사이 각"""
    t = raw(u)
    a, b = math.atan2(t["L"][1] - t["E"][1], t["L"][0] - t["E"][0]), math.atan2(t["G"][1] - t["E"][1], t["G"][0] - t["E"][0])
    v = abs(a - b) / DEG
    return min(v, 360 - v)


CUT_TXT = _cut_text()
LIFT_MAX = lift(pose(U_LO))                              # 매달린 블록이 가장 높이 뜬 높이
LOST = U_PRESS - U_LAND                                  # 블록이 모루에 닿고 나서 누르기 시작할 때까지 팔이 더 도는 각
PLAY = max(w for _, w in play_solid())
GN = gains()

GUIDE = dict(
    principle="무릎 지레는 ㄱ자로 꺾인 지레예요. 짧은 쪽 끝의 무릎 핀에 압축 봉(미는 막대)이 걸려 있어요. "
              "긴 팔을 올리면 짧은 쪽과 압축 봉이 거의 한 줄로 펴져요. 굽힌 무릎을 펴는 것과 같아요. 펴질수록 봉은 조금만 움직이고 미는 힘은 커져요. "
              f"그래서 팔 끝을 살짝 밀어도 누름 블록이 모루(받침이 되는 단단한 턱)를 세게 눌러요. 이 모형에서는 끝에서 손 힘의 {GN[('끝', 0.5)]:.0f}배에서 {GN[('끝', 0.2)]:.0f}배쯤이 돼요. 핀이 매끄러울수록 커요. "
              "팔을 내리면 블록이 들려요. 책에서는 이 지레를 물건을 누르는 기계와 도장 찍는 기계에 쓴다고 해요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침을 뒤판 앞에 대요. 레일(블록이 미끄러지는 길)이 아래로 오게 해요. {SK_AN} mm 꼬치 {len(H_ANCH)}개를 받침 구멍을 지나 {'·'.join(H_ANCH)} 구멍에 꽂아요. "
        f"꼬치가 뒤판 뒤로 2 mm 나오게 밀어요. {H_ST} 구멍은 아직 비워 둬요.",
        "책상에서 해요. 압축 봉에는 큰 구멍과 작은 구멍이 있어요. 봉은 큰 구멍 가까이가 더 굵어요. 작은 구멍을 누름 블록의 핀에 끼워요. 봉이 블록의 골 사이로 나가게 놓아요. 입체 그림은 다음 단계까지 마친 모습이에요.",
        "무대를 뒤로 눕혀요. 누름 블록과 봉을 함께 쥐고, 봉이 받침 쪽을 보게 해요. 레일 위쪽 끝에서 아래로 밀어 넣어요. 봉의 위쪽을 왼쪽으로 조금 기울이면 위 핀을 비켜 가요. "
        "블록 윗면이 레일 위끝보다 8 mm쯤 아래로 내려가면 멈춰요.",
        "위 핀 끝에는 귀(작은 혀) 두 개가 있어요. 지레의 큰 구멍에는 열쇠 홈(귀가 지나는 좁은 홈)이 있어요. 지레의 긴 팔이 오른쪽 아래로 가파르게 내려가게 들어요. 홈을 귀에 맞춰요. "
        "무릎 핀은 봉의 큰 구멍에 맞춰요. 안 맞으면 블록을 조금씩 움직여요. 지레를 끝까지 눌러 끼운 다음, 긴 팔을 수평까지 올려요. 이제 귀에 걸려 앞으로 빠지지 않아요.",
        f"{SK_ST} mm 꼬치를 지레의 활 모양 홈으로 넣어 {H_ST} 구멍에 꽂아요. 뒤판 뒤로 2 mm 나오게 밀어요. 이 꼬치는 팔이 너무 올라가거나 내려가지 않게 막아요. 지레가 열쇠 홈 자리로 돌아가지 못하게 하는 일도 해요.",
        f"{SK_H} mm 꼬치를 팔 끝 구멍에 끝까지 밀어 넣어요. 이 꼬치가 손잡이예요.",
        f"무대를 다시 세워요. 손잡이를 두 손가락으로 쥐고 천천히 올렸다 내려요. 올리면 블록이 먼저 모루에 내려앉아요. 핀마다 틈이 있어서 팔은 {LOST:.0f}도쯤 더 돌고 나서야 꾹 눌러요. 내리면 블록이 {LIFT_MAX:.0f} mm쯤 들려요. "
        "손 힘이 몇 배로 커져서 부품에 걸려요. 온 힘으로 밀지 않아요. 블록 밑, 지레와 봉 둘레, 봉과 레일 위끝 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["팔을 맨 아래에서 천천히 올려 보세요. 블록이 모루에 닿기 전까지 보아요. 팔을 똑같은 만큼 올릴 때 블록은 처음에 많이 내려가나요, 나중에 많이 내려가나요? 조금 내려갈 때 누르는 힘은 어떻게 될까요?",
         "멈춤 꼬치가 없다면 팔을 더 올려 위 핀, 무릎 핀, 블록의 핀을 한 줄로 곧게 세울 수 있어요. 한 줄이 되는 순간 누르는 힘은 어떻게 될까요? 거기서 팔을 더 올리면 블록은 어느 쪽으로 움직일까요?"],
    simplify=[
        f"지레와 봉의 길이는 모델(책의 기계를 본뜬 3D 설계) 그대로예요. 짧은 쪽은 {NECK:.0f} mm, 긴 팔은 {ARM:.0f} mm, 압축 봉은 {STRUT:.0f} mm예요.",
        "책의 그림에서는 아래 네모 블록이 바닥에 놓여 있기만 해요. 3D 설계에서 블록이 오르내리게 바꾸고 길잡이를 더했어요. 여기서도 그렇게 했어요. 레일 턱을 비스듬하게 만들어 블록이 앞으로 빠지지 않게 했어요.",
        "3D 설계에서는 압축 봉이 지레 앞에 있어요. 여기서는 책의 그림처럼 지레 뒤에 두었어요. 봉이 받침과 지레 사이에 갇혀서 멈춤 고리가 없어도 돼요.",
        f"핀 세 곳에 틈이 있어서 지레를 꽉 잡아도 블록은 {PLAY:.1f} mm쯤 놀아요. 그래서 팔을 내리는 쪽으로 {-U_LO:.0f}도까지 가게 했어요. 3D 설계는 12도예요. 이렇게 해야 블록이 설계와 비슷하게 {M_STROKE:.0f} mm 넘게 들려요.",
        "지레의 꺾인 구석에 살을 붙이고 활 모양 홈을 냈어요. 여기에 멈춤 꼬치가 지나요. 무릎 핀 둘레는 손가락이 덜 끼게 둥글고 넓게 했어요. 블록은 설계보다 길게 만들었어요. 길어야 레일에서 비틀려 끼지 않아요.",
        "책의 그림에는 천장이 있어요. 여기서는 받침 위쪽을 넓게 만들어 천장을 대신해요.",
    ],
    note="네 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 핀과 레일에 큰 힘이 걸려요. 벽 5겹(바깥 테두리를 다섯 번 찍는 두께) 이상, 채움(속을 채우는 비율) 50퍼센트 이상으로 해요. "
         "올릴 때도 내릴 때도 손으로 움직여요. 무게에 맡기는 곳은 없어요. 책의 기계도 손으로 팔을 올리고 내려요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
@lru_cache(None)
def extent():
    bs = [m.bounding_box() for u in np.arange(U_LO, U_PRESS, 2.0) for m in movers(pose(float(u))).values()] + [m.bounding_box() for m in movers(raw(U_HI, 1.0)).values()] + [base_asm().bounding_box()]
    return min(b[0] for b in bs), max(b[3] for b in bs), min(b[1] for b in bs), max(b[4] for b in bs)


@lru_cache(None)
def dead_center():
    """위 핀·무릎 핀·블록 핀이 한 줄이 되는 지레 각(블록이 가장 낮은 각)과, 멈춤 꼬치가 구멍 틈 0.15 만큼 기울고 휘고 블록이 레일 틈만큼 옆으로 갔을 때 남는 각"""
    f = lambda xs: _bis(lambda u: -rates(u, xs)[1], 5.0, 25.0, 40)   # noqa: E731
    z = LV[1] - BEVEL[1]
    tilt = K.FIT_ALLOW * (0.5 + (z - BOSS_Z) / (BOSS_Z + K.BOARD_T))
    bend = HAND * R_H / R_S * (z - BOSS_Z) ** 3 / (3 * 8000.0 * math.pi * K.SKEWER_D ** 4 / 64)
    return f(0.0), min(f(x) for x in (-RG - CLR, RG + CLR)) - stop_solid()[0] - (tilt + bend) / R_S / DEG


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


def check():
    rows = []
    lo_x, hi_x, lo_y, hi_y = extent()
    holes = H_ANCH + (H_ST,)
    ok = all(K.name_of(*K.hole(n)) == n for n in holes + (H_A,)) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP - 1e-6
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침이 뒤판 안", ok,
                      f"위 핀 가운데 {H_A}, 받침 꼬치 {'·'.join(H_ANCH)}, 멈춤 꼬치 {H_ST}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g})"))
    st0 = raw(-12.0)["P"][1] - raw(12.0)["P"][1]
    err = solid_pins()
    ok = abs(STRUT / U_ - 1.804) < 0.001 and abs(st0 / U_ - 0.066) < 0.001 and err < 0.03 and U_HI == 12.0 and -U_LO >= 12.0
    rows.append(K.row("원본과 같은 치수와 움직임(설계표 값)", ok,
                      f"목 {NECK:g}, 팔 {ARM:g}, 봉 {STRUT:.2f} mm(설계표 1.804 곱하기 50), 지레가 위아래 12도 움직일 때 블록 {st0:.2f} mm(설계표 0.066 곱하기 50 = {M_STROKE:.1f}). "
                      f"실제 입체에서 핀 셋과 구멍의 틈이 정한 {CLR:g} mm 와 어긋나는 값 최대 {err:.3f} mm(여섯 자세)"))
    hi, lo = stop_solid()
    ok = U_PRESS < U_HI and LIFT_MAX >= M_STROKE - 0.05 and all(abs(w - 1.2) < 0.03 for _, w in play_solid()) and hi < 14.0 and all(f"{q}" in t_ for q, t_ in ((f"{LOST:.0f}도", GUIDE["steps"][7]), (f"{LIFT_MAX:.0f} mm", GUIDE["steps"][7]), (f"{PLAY:.1f} mm", GUIDE["simplify"][3])))
    rows.append(K.row("핀 틈이 있어도 멈추기 전에 누르고, 블록이 원본만큼 들림. 헛도는 양을 입체로 재서 학생 글에 적음", ok,
                      f"블록이 {U_LAND:.1f}도에서 모루에 내려앉고 {U_PRESS:.1f}도에서 누르기 시작(그 사이 {LOST:.1f}도 헛돎). 매달린 블록이 가장 높이 뜬 높이 {LIFT_MAX:.2f} mm. 지레를 붙잡고 입체로 잰 블록의 놀음 "
                      + ", ".join(f"{w:.2f}" for _, w in play_solid()) + f" mm. 입체로 잰 멈추는 각 {lo:.1f}~{hi:.1f}도(핀 틈 때문에 정한 {U_LO:g}~{U_HI:g}도보다 조금 더)"))
    dc, left_ = dead_center()
    rows.append(K.row("무릎이 다 펴지기 전에 멈춤 꼬치가 막음(핀 틈·레일 틈·꼬치 기울기와 휨을 다 더해도)", left_ >= 0.5 and raw(dc + 3.0)["P"][1] > raw(dc)["P"][1],
                      f"세 핀이 한 줄이 되는 지레 각 {dc:.1f}도, 입체로 잰 멈추는 각 {hi:.1f}도(그때 무릎 {knee_deg(hi):.1f}도), 틈과 휨을 가장 나쁜 쪽으로 더하고 남는 각 {left_:.2f}도. 한 줄을 넘어가면 블록이 도로 올라감(생각해 보기의 답)"))
    v1, w1, n1 = nominal_overlaps()
    rows.append(K.row("실제 입체끼리 겹침 0(일하는 모든 각)", v1 <= TOL_V, f"{n1}자세(1도마다, 양 끝 둘레 0.1도마다) 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {('(' + w1 + ')') if v1 > 1e-6 else ''}"))
    pm, dl = play_margins()
    rows.append(K.row("놀음: 부품마다 따로 가장 나쁜 쪽으로 움직이고 기울어도 이웃과 맞닿지 않음", all(m >= 0 for _, (m, *_) in pm),
                      "움직일 수 있는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in dl.items() if max(v) > 0.15) + ". 가장 빠듯한 쌍: "
                      + "; ".join(f"{a}~{b} 거리 {g:.2f}, 놀음 합 {nd:.2f}, 남는 {m:.2f}({at:.0f}도)" for (a, b), (m, g, nd, at) in pm)))
    tg = tilt_gaps()
    rows.append(K.row("지레를 실제 입체로 기울여도 이웃에 안 닿음(여덟 방향, 여섯 각)", tg[0] >= 0.3, f"구멍 틈만큼 {LEV_TILT:.2f}도 기울 때 가장 가까운 것 {tg[1]} {tg[0]:.2f} mm({tg[2]:.1f}도)"))
    po = pull_out()
    rows.append(K.row("손으로 앞으로 당겨도 안 빠짐: 모양이 막음(입체를 움직여 봄)", all(p <= 1.0 and v > TOL_V for p, v in po.values()),
                      "; ".join(f"{k} 앞으로 {p:.2f} mm 놀고 그 뒤로 걸림(가장 적게 걸릴 때 {v:.1f} 세제곱 mm)" for k, (p, v) in po.items()) + ". 여섯 각에서 1~4 mm 당김. 지레는 귀 둘, 블록은 레일 턱, 봉은 지레와 블록이 막음"))
    ka, kb = ear_cover()
    away = lo - U_KEY
    rows.append(K.row("귀: 끼우는 각에서만 열쇠 홈을 지나고, 일하는 동안 늘 5 제곱 mm 넘게 덮음", ka < 0.01 and kb >= 5.0 and away > 10,
                      f"끼우는 각 {U_KEY:g}도에서 걸림 {ka:.2f}, 일할 때 덮음 {kb:.1f} 제곱 mm. 멈춤 꼬치 때문에 {lo:.1f}도 아래로 못 내려가서 끼우는 각까지 {away:.0f}도 남음"))
    lk = {th: lock_mu(Z_HAND, th) for th in (0.0, 45.0, -45.0, 60.0, -60.0)}
    lw = lock_mu(Z_HAND_LOW, 0.0)[0]
    lm = min(min(v for v, _ in lk.values()), lw)
    rows.append(K.row(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:.3f} 이상", lm >= LOCK_NEED,
                      f"모든 접촉(핀 셋, 레일 옆면·바닥·턱)에 같은 마찰. 올릴 때와 내릴 때, 블록 바닥이 가운데만 또는 모서리만 닿을 때, 손이 팔에 직각인 쪽에서 0·45·60도 비스듬할 때(손 때문에 지레가 기우는 힘 포함) 푼 값: "
                      + ", ".join(f"{th:.0f}도 {v:.3f}" for th, (v, _) in lk.items()) + f", 손가락을 지레에 붙일 때 {lw:.3f}. 마찰 0.77 에서는 손이 {lock_dir(0.77):.0f}도 비스듬해도 움직임(팔을 길이 쪽으로 곧게 밀면 어떤 지레도 안 돎)"))
    e0 = max(abs(solve(u, 0.0, 1, 1.0)["H"] * R_H - abs(rates(u)[1])) for u in range(int(U_LO), int(U_HI) + 1))
    mono = all(solve(u + 1.0, 0.3, 1)["H"] < solve(u, 0.3, 1)["H"] for u in range(int(U_LO), int(U_HI)))
    ok = GN[("끝", 0.5)] >= 4.0 and GN[("끝", 0.3)] > 2 * GN[("아래", 0.3)] and mono and e0 < 0.02 and f"{GN[('끝', 0.5)]:.0f}배에서 {GN[('끝', 0.2)]:.0f}배" in GUIDE["principle"]
    rows.append(K.row("팔을 올릴수록 누르는 힘이 커짐, 끝에서 마찰이 많아도 손 힘의 4배 이상", ok,
                      "블록이 누르는 힘 나누기 손 힘(마찰 0·0.2·0.3·0.5): " + "; ".join(f"{n} " + "·".join(f"{GN[(n, mu)]:.1f}" for mu in (0.0, 0.2, 0.3, 0.5)) for n in ("아래", "끝"))
                      + f". 마찰 0 일 때 풀이와 일의 양(손이 간 거리와 블록이 간 거리)이 어긋나는 값 {e0:.4f} 뉴턴밀리미터"))
    rl, bd = release(), back_drive()
    ok = rl[0] <= HAND / 1.1 and all(bd[("끝", mu)] > 0 for mu in (0.2, 0.3, 0.5)) and all(bd[("아래", mu)] < 0 for mu in (0.2, 0.3, 0.5))
    rows.append(K.row("꾹 누른 뒤에도 손 10 뉴턴 아래로 되돌아감. 누른 자리에서는 블록을 밀어 올려도 지레가 안 돌아감", ok,
                      f"10 뉴턴으로 누른 뒤 팔을 도로 내리는 힘 최대 {rl[0]:.1f} 뉴턴({rl[1]:.0f}도, 마찰 {rl[2]:g}). 블록을 들어 올릴 때: 누른 자리에서는 마찰 0.2·0.3·0.5 모두 지레가 안 돌고, 맨 아래에서는 셋 다 따라 돎"))
    fl = fast_load()
    rows.append(K.row("1초에 두 번 오르내려도 넉넉함, 무게에 맡기는 곳 없음", fl[0] <= HAND / 5 and "무게에 맡기는 곳은 없어요" in GUIDE["note"],
                      f"지레 {fl[1]:.0f} 그램, 블록과 봉 {fl[2]:.0f} 그램. 1초에 두 번 왕복할 때 드는 손 힘 {fl[0]:.2f} 뉴턴(마찰 0.5). 올림도 내림도 손이 함. 놓은 팔이 떨어지는지는 핀이 얼마나 매끄러운지에 달려서 글에서 기대지 않음"))
    pk, at = peak()
    sr, pc = stress_rows(), buckle()
    q0 = HAND / solve(U_PRESS, 0.0, 1)["H"]
    rows.append(K.row(f"부러지지 않음(마찰 0.2·0.3·0.5): 층 사이 {LIM_X:.2f}, 층과 나란한 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼(1 제곱 mm 에 걸리는 뉴턴) 아래", all(s <= l_ for _, s, l_ in sr) and pc >= 3 * pk["S"],
                      f"경우: 두께가 어떤 것이든 끼워 어느 각에서 막혀도 손 10 뉴턴으로 끝까지 누름(블록 바닥 여섯 자리, 멈추는 각 둘레 0.1도마다, 입체로 잰 멈추는 각까지), 블록을 {HOLD:g} 뉴턴까지 붙잡고 내림, 손 힘은 손잡이 높이 {Z_HAND:.0f} mm 에서 가장 나쁜 쪽. "
                      f"봉 힘 최대 {pk['S']:.0f} 뉴턴({at['S'][0]:.1f}도, 마찰 {at['S'][1]:g}), 위 핀 {pk['RA']:.0f}, 레일 옆 {pk['side']:.0f}. " + "; ".join(f"{nm} {s:.1f}(한계 {l_:.1f})" for nm, s, l_ in sr)
                      + f"; 봉이 휘어지기 시작하는 힘 {pc:.0f} 뉴턴(걸리는 힘의 {pc / pk['S']:.1f}배). 참고: 마찰이 전혀 없다면 {U_PRESS:.0f}도에서 {q0:.0f} 뉴턴까지 커짐(플라스틱 핀에서는 생기지 않아 한도 셈에 넣지 않음)"))
    ap_ = anchor_pull()
    rows.append(K.row(f"받침 꼬치({'·'.join(H_ANCH)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1,
                      "받침 둘레의 변마다 들리려 할 때 가장 많이 받는 꼬치: " + ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + f". 손 10 뉴턴은 비스듬한 쪽까지 26방향·다섯 자세, 손잡이 끝 {HD0 + SK_H:.1f} mm 에서. 블록 붙잡는 힘 {HOLD:g} 뉴턴은 네 방향. 멈춤 꼬치는 셈에서 뺌"))
    fd, fw, ftip = finger_scan()
    rows.append(K.row(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림, 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상", R_H >= 18 and LV[1] - HD0 >= 8 and ftip <= TIP and fd >= FING_NEED,
                      f"축에서 {R_H:.1f}, 물림 {LV[1] - HD0:.1f}, 꼬치 끝 {ftip:.1f}, 가장 가까운 것 {fw} {fd:.1f} mm(1도마다)"))
    pn, hid = pinch()
    seen, inn = behind(hid)
    inn = inn + behind(pinch(0.3)[1], SQUEEZE, 0.8)[1] + behind(pinch(-0.3)[1], SQUEEZE - 0.6)[1]      # 부풀거나 줄었을 때 뺀 자리도(줄면 틈이 0.6 넓어지므로 그만큼 가는 공)
    pf = {g: max([v["F"] for v in pinch(g)[0].values()] or [0.0]) for g in (0.3, -0.3)}
    pm = max([v["F"] for v in pn.values()] + [q[0] for q in inn] + list(pf.values()))
    who = max(hid, key=lambda q: q[0])
    thin, th_h = pinch(0.0, 1.0, 10.0, 7.5)                # 가는 손가락(판정에 안 넣는 참고 값)
    t_in = behind(th_h, 10.0)[1]
    (ta, tb), tv = max(thin.items(), key=lambda q: q[1]["F"])
    rows.append(K.row(f"손가락 끼임(공통 셈법): 손가락(지름 16)이 들어갔다가 12 mm 까지 눌리는 틈에서 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래", pm < PINCH_LIM and "레일 위끝" in GUIDE["steps"][7],
                      f"움직이는 넷끼리와 고정된 모든 것의 두 쪽 둘레를 1 mm 마다(센 자리는 0.1 mm 마다) {NIP_N}자세로 따라감. 닫히는 틈이 있는 쌍: "
                      + "; ".join(f"{a}~{b} {v['F']:.1f} 뉴턴(두 면이 벌어진 각 {v['ang']:.0f}도, 자리 {v['pt'][0]:.0f}, {v['pt'][1]:.0f})" for (a, b), v in sorted(pn.items(), key=lambda q: -q[1]["F"]))
                      + f". 윤곽이 0.3 mm 부풀거나 줄 때 가장 큰 힘 {pf[0.3]:.1f}·{pf[-0.3]:.1f}. 벌어진 각이 90도를 넘는 자리는 밀려나므로 뺌. "
                      f"앞을 덮은 부품(덮은 부품과의 짝도 모두 셈)이 막아서 뺀 자리 {len(hid)}곳, 그 가운데 가장 큰 값 {who[0]:.0f} 뉴턴({who[1]}~{who[2]}, 막는 것 {'·'.join(who[3]) or '둘레의 부품'}). "
                      f"그 가운데 한도를 넘을 수 있는 {seen}곳에 지름 12 공(다 눌린 손가락 굵기)을 앞뒤 0.5 mm 마다 실제 입체 속에 놓아 봄(0.3 mm 부풀거나 줄 때 뺀 자리도): 들어가는 자리 {len(inn)}곳" + (f", 가장 큰 값 {inn[0][0]:.0f} 뉴턴({inn[0][1]}~{inn[0][2]})" if inn else "")
                      + f". 참고(판정에 안 넣음): 가는 손가락(지름 10 이 들어가 7.5 까지 눌림)은 가장 큰 힘 {tv['F']:.1f} 뉴턴({ta}~{tb}, 벌어진 각 {tv['ang']:.0f}도), 앞이 덮인 자리에 지름 10 공이 들어가는 곳 {len(t_in)}곳"))
    up = raw(lo, 1.0)                                      # 멈춘 자리에서 블록을 손으로 끝까지 들어 올렸을 때
    op = float(movers(up)["누름 블록"].min_gap(_bx(XS - ANV_HW, XS + ANV_HW, K.BASE_TOP, ANV_TOP, T, ANV_Z), 20.0))
    rows.append(K.row("누르는 자리: 블록과 모루 사이가 가장 벌어져도 6 mm 아래라 손가락이 못 들어감. 조심하라고 글에 적음", op < 6.0 and "블록 밑" in GUIDE["steps"][7], f"팔을 맨 아래 {lo:.1f}도에 두고 블록을 핀 틈만큼 더 들어 올려 입체로 잰 틈 {op:.1f} mm(매달려 있을 때 {LIFT_MAX:.1f})"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼우고 돌릴 때 걸리는 데 없음", w <= TOL_V, ", ".join(dict.fromkeys(nm for nm, _ in ap)) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} " + (f"{wl[p['file']]:.2f}" if wl[p["file"]] < 90 else "얇은 곳 없음") for p in PARTS)))
    tips = dict(손잡이=(HD0 + SK_H, LV[1]), 멈춤=(SK_BACK + SK_ST, LV[1]), 받침=(SK_BACK + SK_AN, T))
    ok = all(a <= TIP for a, _ in tips.values()) and all(tips[k][0] - tips[k][1] >= 1.0 for k in ("손잡이", "멈춤")) and abs(tips["받침"][0] - T) < 0.01 and all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 멈춤 꼬치가 지레 앞으로 1 mm 넘게 나옴", ok, f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 끝 {a:.1f}(걸친 부품 앞면 {b:.1f})" for k, (a, b) in tips.items()) + ". 멈춤 고리 없음"))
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
    G = GUIDE["steps"]
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", G[0]))
    used = [int(x) for t_ in G[1:] for x in re.findall(r"(\d+) mm 꼬치", t_)]
    texts = [GUIDE["principle"], GUIDE["note"]] + G + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and f"{SK_AN} mm 꼬치 {len(H_ANCH)}개" in G[1] and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and sorted(used) == sorted(q["len"] for q in SKEWERS) \
        and 5 <= len(G) <= 9 and all(h in G[1] for h in H_ANCH) and H_ST in G[5]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    return K.D.man_project(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def pin_front():
    """앞에서 본 위 핀과 귀"""
    return affinity.translate(unary_union([circ(R_A), ear_plan()]), *A)


SKC = ("#c8a165", "#6b4f2a")
COL = {"받침": ("#fde3c4", "#b45309"), "압축 봉": ("#fca5a5", "#991b1b"), "누름 블록": ("#86efac", "#166534"), "무릎 지레": ("#93c5fd", "#1e40af")}


def _paint(f, d, proj, op=0.95):
    front = proj is front_proj
    for k in ("받침", *PEG_NAMES.values(), "압축 봉", "누름 블록", "무릎 지레", "멈춤 꼬치", "손잡이 꼬치"):
        g = proj(d[k])
        if k == "무릎 지레" and front:                         # 활 홈과 구멍은 뚫린 대로
            g = affinity.translate(affinity.rotate(lever_plan().difference(key_hole()), raw_u(d), origin=(0, 0)), *A)
        f.path(g, *COL.get(k, SKC), 0.9, op)
        if front and k == "받침":
            for w_ in [circ(6.3, S), box(XS - ANV_HW, K.BASE_TOP, XS + ANV_HW, ANV_TOP)]:
                f.path(w_, "#fdba74", "#b45309", 0.8, 0.8)
        if front and k == "누름 블록":
            for w_ in rail_fronts():
                f.path(w_, "#fdba74", "#b45309", 0.9, op)
        if front and k == "무릎 지레":
            f.path(pin_front(), "#fdba74", "#b45309", 0.9, op)


def raw_u(d):
    """그림에 쓸 지레 각: 손잡이 꼬치 자리에서 되짚음"""
    b = d["손잡이 꼬치"].bounding_box()
    return (math.atan2((b[1] + b[4]) / 2 - A[1], (b[0] + b[3]) / 2 - A[0]) - math.atan2(TIP_L[1], TIP_L[0])) / DEG


def knee_inset(f, x0, y0, scale, poses, r_pin=4.0):
    """무릎이 펴지는 모습을 옆으로 나란히(P 가 원점). GLM 이 짠 함수(글자 자리만 고침)"""
    for k, (title, a, b, p, ang) in enumerate(poses):
        f.at(x0 + 85 * k, y0, scale)
        a, b = (a[0] - p[0], a[1] - p[1]), (b[0] - p[0], b[1] - p[1])
        f.path(LineString([b, (0.0, 0.0)]).buffer(3.5), "#fca5a5", "#991b1b", 0.9, 1.0)
        f.path(LineString([a, b]).buffer(4.0), "#93c5fd", "#1e40af", 0.9, 1.0)
        for q in (a, b, (0.0, 0.0)):
            f.path(circ(r_pin * 0.55, q), "#ffffff", "#334155", 0.8, 1.0)
        f.text(b[0] + 4, a[1] + 14, title, "s", "middle")
        f.text(b[0] - 8, b[1] - 3, ang, "s", "end")


def draw_assembly():
    f = K.Fig(1200, 760)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 팔이 조금 내려간 책의 자세. 점선 = 팔을 맨 위와 맨 아래로 했을 때의 지레", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, ya, xb, yb = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = pose(0.0)
    d = all_solids(t)
    _paint(f, d, front_proj)
    for u in (U_LO, U_PRESS):
        f.path(affinity.translate(affinity.rotate(Polygon(lever_plan().exterior), u, origin=(0, 0)), *A), "none", "#1e40af", 0.8, 0.9, dash="4 3")
    for h in H_ANCH + (H_ST,):
        f.skewer_end(*K.hole(h), h, dy=-6.5)
    hx, hy = t["H"]
    f.label(A[0] - 3, A[1] + 1, -112, 166, "위 핀과 귀(받침 한 몸)", "start")
    f.label(t["B"][0] - 2, t["B"][1], -112, 140, "무릎 핀(지레 한 몸, 뒤쪽)", "start")
    f.label(t["E"][0] - 3, 92, -112, 104, "압축 봉", "start")
    f.label(XS - 3, 32, -112, 60, "누름 블록", "start")
    f.label(XS - 3, 12, -112, 24, "모루", "start")
    f.label(XS + 18, 42, 34, 50, "레일(받침 한 몸)", "start")
    f.label(6, 141, 46, 169, "무릎 지레", "start")
    f.label(*S, 46, 72, f"멈춤 꼬치({H_ST}, 활 모양 홈 속)", "start")
    f.label(hx, hy, 78, 98, "손잡이 꼬치", "start")
    f.arc_arrow(A[0], A[1], R_H + 10, -20, 4)
    f.text(hx + 6, hy + 28, "올리면 눌러요", "s", "middle")
    f.text(800, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(830, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 60, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, d, side_proj, 0.8)
    f.label(44, hy, 60, hy + 12, "손잡이", "start")
    f.label(22, 154, 40, 166, "무릎 지레", "start")
    f.label(11, 90, 40, 104, "압축 봉", "start")
    f.label(18, 62, 40, 84, "누름 블록과 레일", "start")
    f.text(1010, 440, "무릎이 펴지는 모습", "t", "start", px=True)
    lo, hi = raw(U_LO), raw(U_PRESS)
    knee_inset(f, 1050, 640, 1.2, [("팔을 내림", lo["L"], lo["B"], lo["P"], f"{knee_deg(U_LO):.0f}도"), ("팔을 올림", hi["L"], hi["B"], hi["P"], f"{knee_deg(U_PRESS):.0f}도")])
    K.notes(f, 700, [f"● 팔을 올리면 무릎이 {knee_deg(U_LO):.0f}도에서 {knee_deg(U_PRESS):.0f}도로 펴지며 압축 봉이 누름 블록을 모루로 밀어요. 내리면 블록이 {LIFT_MAX:.0f} mm쯤 들려요.",
                     "● 뒤에서 앞으로: 받침, 압축 봉, 무릎 지레, 손잡이. 귀와 레일 턱이 부품을 붙잡아서 멈춤 고리가 없어요."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def put(m, cx, cy, title, lines=()):
        s_ = 2.4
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

    put(base_make(), 210, 270, "받침", [f"위 핀 지름 {2 * R_A:g}(끝에 귀 둘), 모루 턱과 레일 둘", f"꼬치 구멍 {len(H_ANCH) + 1}개, 아래에서 위까지 {base_make().bounding_box()[4] * 2:.0f}"])
    put(lever_make(), 620, 180, "무릎 지레", [f"짧은 쪽 {NECK:.0f}, 긴 팔 {ARM:.0f}, 무릎 핀 지름 {2 * R_B:g}", "앞면을 바닥에 놓아 좌우가 뒤집혀 보여요"])
    put(strut_make(), 940, 210, "압축 봉", [f"구멍 사이 {STRUT:.1f}, 두께 {ST[1] - ST[0]:g}", f"큰 구멍 지름 {2 * (R_B + CLR):.1f}, 작은 구멍 지름 {2 * (R_P + CLR):.1f}"])
    put(ram_make(), 620, 500, "누름 블록", [f"폭 {2 * RAM_HW:.1f}, 길이 {L_RAM:.1f}, 핀 지름 {2 * R_P:g}", "옆면은 레일 턱 밑에 물리는 비탈"])
    K.notes(g, 700, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    t = pose(0.0)
    d = {k: front_proj(m) for k, m in all_solids(t).items()}
    lev = lambda u, c: affinity.translate(affinity.rotate(lever_plan().difference(key_hole()), u, origin=(0, 0)), *c)   # noqa: E731
    clip = lambda g: g.difference(unary_union(rail_fronts()))   # noqa: E731
    kd = {k: front_proj(m) for k, m in movers(KEY).items()}
    pegs, sks = list(H_ANCH), list(H_ANCH) + [H_ST]
    G = GUIDE["steps"]
    o2 = [d["받침"]] + rail_fronts() + [pin_front()]
    ramk, bark = clip(kd["누름 블록"]), kd["압축 봉"].difference(kd["누름 블록"])
    ram0, bar0 = clip(d["누름 블록"]), d["압축 봉"].difference(d["누름 블록"]).difference(lev(0.0, A))
    o5 = [d["받침"], bar0, ram0] + rail_fronts() + [lev(0.0, t["L"]), pin_front()]
    dy = 40.0 - KEY["P"][1]
    mv = lambda g: affinity.translate(affinity.rotate(g, -KEY["st"], origin=KEY["P"]), 0.0, dy)   # noqa: E731
    desk_b = mv(front_proj(_place(strut_local(), KEY["st"], *KEY["E"])))
    desk_r = affinity.translate(kd["누름 블록"], 0.0, dy)
    steps = [
        dict(cap=G[0]),
        dict(cap=G[1], new=o2, sk=pegs),
        dict(cap=G[2], new=[desk_r, desk_b, circ(R_P, (KEY["P"][0], KEY["P"][1] + dy))], text=[(44, 100, "책상에서, 뒤에서 본 모습")]),
        dict(cap=G[3], new=[bark, ramk], old=o2, sk_old=pegs, arrows=[(XS + 32, 96, XS + 32, 56)]),
        dict(cap=G[4], new=[lev(U_KEY, A), pin_front()], old=o2 + [ramk, bark], sk_old=pegs, spin=[(A[0], A[1], R_H + 8, -52, -10)]),
        dict(cap=G[5], new=[circ(SKR, S)], old=o5, sk=[H_ST], sk_old=pegs,
             stack=[("뒤판", 6.0, "board"), ("받침", BOSS_Z, "old"), ("틈", REC_Z - BOSS_Z, "gap"), ("지레", LV[1] - REC_Z, "old"), ("", SK_BACK + SK_ST - LV[1], "gap")], stack_title="멈춤 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=G[6], new=[circ(SKR, t["H"])], old=o5, sk_old=sks,
             stack=[("지레 팔 끝", LV[1] - HD0, "old"), ("손잡이", HD0 + SK_H - LV[1], "gap")], stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=G[7], old=o5 + [circ(SKR, t["H"])], sk_old=sks, spin=[(A[0], A[1], R_H + 10, -20, 6)], arrows=[(XS + 32, 60, XS + 32, 30)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 3단계만 빼고 모두 앞에서 본 모습이에요.",
                              "3단계는 판 위에 그렸지만 책상에서 해요. 핀이 보이게 뒤에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    G = GUIDE["steps"]
    mv, st = movers(pose(0.0)), statics()
    pr = lambda f_, m: dict(kind="print", file=f"164-{f_}.stl", solid=m)   # noqa: E731
    return dict(turn=0, view=dict(az=-30, el=16, zoom=1.0), steps=[
        dict(text=G[0], add=[]),
        dict(text=G[1], add=[pr("base", st["받침"])] + [dict(kind="skewer", len=SK_AN, at=h, solid=st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=G[2], add=[pr("strut", mv["압축 봉"]), pr("ram", mv["누름 블록"])]),
        dict(text=G[3], add=[]),
        dict(text=G[4], add=[pr("lever", mv["무릎 지레"])]),
        dict(text=G[5], add=[dict(kind="skewer", len=SK_ST, at=H_ST, solid=st["멈춤 꼬치"])]),
        dict(text=G[6], add=[dict(kind="skewer", len=SK_H, at="손잡이", solid=mv["손잡이 꼬치"])]),
        dict(text=G[7], add=[]),
    ])
