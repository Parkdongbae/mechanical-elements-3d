# 182 비스듬한 걸쇠 밸브 장치 2 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m182.ts, 키트 kit/k182.ts(K182·gear182), 설계표 docs/mm507-sheets/182.md.
# 원문: 피스톤이 실린더 맨 위에 있을 때의 걸쇠와 손잡이 자리. 내려가는 동안 피스톤 막대의 턱(태핏)이 위 손잡이를 쳐서 걸쇠와 손잡이를 181 자세로 던져 보낸다.
#
# 원본과 같은 것: 위 손잡이·비스듬한 걸쇠·아래 손잡이 축이 한 세로선, 왼쪽에 턱 둘 달린 막대(행정 40 mm), 손잡이가 도는 각 0.40 라디안,
#   걸쇠는 한 번에 손잡이 하나만 잡고 다른 하나를 놓음, 풀린 손잡이는 무게로 수평까지 돌아옴.
# 다르게 한 것: 두 갈고리를 모두 오른쪽에 둔 거울 모양 걸쇠(위 갈고리는 원본에서 왼쪽), 밸브 막대·상자 대신 손잡이 팔 끝이 구멍을 덮는 미닫이 밸브.
# 걸쇠 셈: 핀은 걸쇠 축에서 거의 곧게 바깥으로 나가고(h 0 → HM), 바깥 갈래의 비탈이 그 움직임을 걸쇠의 돎으로 바꿈. 걸쇠가 돌면 다른 핀을 막던 턱이 비켜나고 이 핀 밑으로 턱이 들어옴.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). h = 손잡이가 눌리거나 들린 각(라디안, 0 = 수평), g = 걸쇠 각(0 = 위 손잡이를 잡음, GMAX = 아래 손잡이를 잡음), q = 막대 높이(-20~20).
# 막대는 받침판과 한 몸인 레일 둘(45도로 안으로 기운 턱)이 붙잡고, 위아래 끝은 긴 홈 속 꼬치 하나가 멈춤. 오른쪽 레일은 축 줄까지 넓혀 막대와 손잡이 사이에 손가락이 들어갈 자리를 메움.
# 앞뒤(z) 쌓기: 받침판 0~3(레일·메운 판 ~9.9) · 막대 3.7~8.7 · 손잡이 11.5~16.5(통 25.5, 핀 23.0, 추 44.0) · 걸쇠 18.3~22.3(통 29.8) · 손잡이 고리 25.8~27.8 · 걸쇠 고리 30.1~32.1 · 막대 손잡이(막대와 한 몸인 굵은 통) 끝 24.7.
import io
import itertools
import math
import os
import pickle
import re
import subprocess
import sys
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

NO = 182
NAME = "비스듬한 걸쇠 밸브 장치 2"
MODEL = "m182"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_U, H_C, H_L, H_G = "K11", "K8", "K5", "G8"
U, C, L, G = (K.hole(h) for h in (H_U, H_C, H_L, H_G))
XG = G[0]                                         # 막대의 긴 홈 줄
D_CL = C[1] - L[1]                                # 30
STROKE = 20.0                                     # 막대가 가운데에서 위아래로 가는 거리(원본 0.4 단위)

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE, Z_PAD = 3.0, 3.4
Z_R = (3.7, 8.7)                                  # 막대
Z_KNEE = 6.2                                      # 막대 옆면이 여기부터 45도로 안으로 기욺(레일의 턱이 그 위를 덮음)
Z_H = (11.5, 16.5)                                # 손잡이
HUB_TOP, PIN_TOP = 25.5, 23.0
BOSS_H = 11.0                                     # 손잡이 축 받침 기둥
Z_K = (18.3, 22.3)                                # 걸쇠
HUBK_TOP = 29.8
BOSS_K = 18.0
RH_Z, RK_Z = HUB_TOP + 0.3, HUBK_TOP + 0.3
LUG_TOP = Z_H[1]
BOX_TOP = 9.9                                     # 레일·메움 판·밸브 상자 앞면
POST_TOP = Z_K[1]
SK_BACK = -8.0
SK_H, SK_K, SK_G = 40, 45, 15
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = (K.TURN_D - K.SKEWER_D) / 2                 # 0.2
RS = K.TURN_D / 2
RP = 2.6                                          # 걸쇠 핀 반지름
RHO = 21.0                                        # 손잡이 축에서 핀까지
HM = 0.40                                         # 손잡이가 도는 가장 큰 각(원본 aTrip)
REACH = 33.0                                      # 손잡이 끝
HUB_R = 5.4
HUBK_R = 5.3
LUG_X = (-34.4, -26.3)
LUG_H, LEAN = 8.0, (15.0, 30.0)                   # 턱 높이, 아래 턱의 먼 면·위 턱의 옆면이 비스듬한 각(도): 손잡이와 벌어진 각이 늘 90도를 넘어 손가락이 밀려나게
BODY_X = (XG - 36.0, XG + 18.5)                   # 막대 몸(레일 사이)
ROD_L = 56.5                                      # 막대 길이의 반
RAIL_L, RAIL_GAP, RAIL_W = 66.0, 0.3, 4.5         # 레일 길이의 반, 막대와 레일 틈(한쪽), 왼쪽 레일 두께
FILL_X, FILL_L = -5.0, 46.0                                     # 오른쪽 레일에서 축 줄까지 메운 판의 오른쪽 끝, 길이의 반
BOSS_R = 6.5
VALVE_R = (21.5, 30.0)                            # 밸브 구멍 자리(축에서)
VALVE_D = 4.6
VALVE_W = 6.6                                     # 밸브 팔 폭
ANG_VL = -101.0                                   # 아래 손잡이의 밸브 팔 방향(도)
POST_R, POST_AT, TAIL_W = 3.6, 19.5, 8.4          # 꼬리 홈 속 멈춤 기둥의 반지름·자리, 꼬리 폭

HAND, PEG_PULL = 10.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 13.2
SQUEEZE, PINCH_LIM = 12.0, 140.0 / 4 / 1.1
MU_MIN, STIFF, OPEN_MAX = 0.2, 2.0, 90.0          # 손가락 끼임 공통 셈(pinch_ref)의 값
FINE = 0.1                                        # 좁은 자리를 다시 볼 때의 점 간격
LOCK_NEED = 0.77
TOL_V = 0.01
RHO_P, RHO_B = 1.24e-3, 0.7e-3                    # 출력물·대나무 g/mm3
GR = 9.81e-3                                      # g → N
Z_TIP = Z_R[1] + 16.0                              # 막대 손잡이(막대와 한 몸인 굵은 통) 끝: 짧아서 끝을 비스듬히 밀어도 막대가 안 잠김
Z_HAND = Z_TIP - FING_L / 2
Z_NEAR = Z_R[1] + FING_L / 2


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=64):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(p, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, *p, 32)


def _ring(p, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, *p, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, *p, 48)


def _place(m, rad, p):
    return m.rotate((0.0, 0.0, rad / DEG)).translate((*p, 0.0))


def _pl2(g, rad, p):
    return affinity.translate(affinity.rotate(g, rad, origin=(0, 0), use_radians=True), *p)


def _bb_hit(a, b, gap=0.0):
    A, B = a.bounding_box(), b.bounding_box()
    return all(A[i] - gap <= B[i + 3] and B[i] - gap <= A[i + 3] for i in range(3))


def hit(a, b):
    return float((a ^ b).volume()) if _bb_hit(a, b) else 0.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def _hull(*cs):
    return unary_union([circ(r, c) for r, c in cs]).convex_hull


# ═════════════════ 걸쇠(아래 갈고리를 먼저 만들고 거울로 위 갈고리) ═════════════════
TH0 = math.acos(RHO / D_CL)                       # 아래 축에서 본 핀의 가운데 각(위에서 오른쪽으로)
END, UNC, HOLD_W, LIP, UNDER = 4.6, 4.6, 1.2, 2.5, 12.0      # 핀이 턱을 지나 더 가는 거리, 비켜난 거리, 걸리는 폭, 낮은 벽, 턱 기울기(도)
TOE, TOE_GAP = 0.36, 0.35                                    # 쉬는 비탈의 기울기, 틈이 나쁘게 몰려도 손잡이가 끝까지 떨어지게 물린 양
HS, GDX, WALL, TH = 0.30 * HM, 2.8, RP + 0.8, 7.8      # 걸쇠를 밀기 시작하는 각, 다른 핀이 넘어가게 더 미는 거리, 홈 벽, 바깥 갈래 두께


def pin_rel(h):
    """아래 손잡이 핀의 자리(걸쇠 축에서). 위 손잡이 핀은 위아래 거울"""
    a = TH0 + (h - HM / 2)
    return np.array([RHO * math.sin(a), -D_CL + RHO * math.cos(a)])


UV = pin_rel(HM / 2) / np.linalg.norm(pin_rel(HM / 2))      # 핀이 나가는 쪽
TV = np.array([UV[1], -UV[0]])                              # 걸쇠가 시계 방향으로 돌 때 가는 쪽
R1 = float(pin_rel(HM) @ UV)
R0 = R1 - END                                               # 턱 높이(걸쇠 축에서)
GMAX = (UNC + HOLD_W) / R0                                  # 걸쇠가 도는 각
GD = (HOLD_W + GDX) / R0                                    # 막대가 미는 동안 핀이 걸쇠를 돌리는 각
G_PLAY = 0.006                                              # 두 멈춤 기둥에 닿는 여유


TINE = {}                                                   # 바깥 갈래의 가운데 줄(claw 가 채움)


@lru_cache(None)
def claw():
    """아래 갈고리(걸쇠 각 0, 걸쇠 축이 원점): 턱 달린 안 갈래 + 비탈 달린 바깥 갈래"""
    rt = lambda p: (float(p @ UV), float(p @ TV))   # noqa: E731
    r0, t0 = rt(pin_rel(0.0))
    sr, st_ = math.sin(math.atan(TOE)), math.cos(math.atan(TOE))
    q = (r0 - RP * sr - TOE_GAP, t0 - RP * st_)                       # 쉬는 핀이 닿는 비탈(핀이 1 떨어지면 걸쇠가 TOE 만큼 비킴)
    fl = r0 - RP - 0.8
    pp = []
    for h in np.linspace(HS - 0.12, HM + 0.04, 60):
        g = (h - HS) * GD / (HM - HS)
        p, c, z = pin_rel(h), math.cos(g), math.sin(g)
        pp.append(rt(np.array((p[0] * c - p[1] * z, p[0] * z + p[1] * c))))
    pp = np.array(pp)
    tg = np.gradient(pp, axis=0)
    tg /= np.linalg.norm(tg, axis=1)[:, None]
    nn = np.stack([-tg[:, 1], tg[:, 0]], -1)
    S, S2 = pp + nn * RP, pp + nn * (RP + TH)
    m = S[:, 1] <= WALL
    S, S2 = S[m], S2[m]
    TINE['mid'] = np.vstack([[(6.0, 4.0), (fl, WALL + TH / 2)], (S + S2) / 2]) @ np.array([UV, TV])
    cs, sn = math.cos(GMAX), math.sin(GMAX)
    H = lambda r, t: (r * cs + t * sn, t * cs - r * sn)      # noqa: E731  걸린 자세의 자리 → 각 0 의 자리
    tc, tl, b = t0 + HOLD_W, t0 - RP - 0.6, 3.0
    un = math.tan(UNDER * DEG)
    A = H(R0, tc)
    X = [A, (min(q[0] + (q[1] - A[1]) / TOE, A[0] - 0.3), A[1]), (fl, q[1] + TOE * (q[0] - fl)), (fl, WALL), (S[0][0], WALL), *map(tuple, S), *map(tuple, S2[::-1]), (fl, WALL + TH), (5, 5), (5, -5),
         H(R0 - 9, tl - b), H(R0 + LIP, tl - b), H(R0 + LIP, tl), H(R0 - un * (tc - tl), tl)]
    p = Polygon([tuple(UV * a + TV * c) for a, c in X])
    return p.buffer(0.4).buffer(-0.8).buffer(0.4)


TAIL0 = GMAX / 2                                            # 꼬리의 방향(왼쪽에서 반시계로, 걸쇠 각 0)
WIN_W = 3.2
TAIL_HW, TAIL_X, TAIL_END = 9.9, -12.1, -29.8                # 꼬리 끝 넓은 곳의 반폭, 안쪽 끝, 바깥 끝
SLOT_CL = 0.35                                              # 꼬리 홈과 기둥 사이(반지름 쪽)


def tail_slot():
    """꼬리 끝의 굽은 홈(꼬리 방향이 왼쪽일 때): 붙박이 기둥 하나가 이 속에 있어 걸쇠가 두 끝에서 멈춤"""
    a = GMAX / 2 + G_PLAY - SLOT_CL / POST_AT
    return LineString([(-POST_AT * math.cos(t), POST_AT * math.sin(t)) for t in np.linspace(-a, a, 25)]).buffer(POST_R + SLOT_CL, 48)


@lru_cache(None)
def catch_plan():
    # 갈고리 둘 + 통 + 왼쪽 꼬리(끝의 넓은 곳이 갈고리 무게와 균형)
    lo = claw()
    hi = affinity.rotate(affinity.scale(lo, 1, -1, origin=(0, 0)), GMAX, origin=(0, 0), use_radians=True)
    tail = unary_union([box(TAIL_X - 2, -TAIL_W / 2, 0, TAIL_W / 2), Polygon([(TAIL_END, -TAIL_HW), (-17.0, -TAIL_HW), (TAIL_X, -5.0), (TAIL_X, 5.0), (-17.0, TAIL_HW), (TAIL_END, TAIL_HW)]).buffer(-1.5).buffer(1.5)])
    slot = affinity.rotate(tail_slot(), TAIL0, origin=(0, 0), use_radians=True)
    g = unary_union([lo, hi, circ(HUBK_R), affinity.rotate(tail, TAIL0, origin=(0, 0), use_radians=True)])
    g = g.buffer(1.0).buffer(-1.0)
    win = g.buffer(-WIN_W).difference(circ(HUBK_R + 2.0)).intersection(box(3.0, -40, 40, 40)).buffer(-1.0).buffer(1.0)      # 가볍게 하는 창
    return g.difference(win).difference(slot).difference(circ(RS, n=64)).simplify(0.004)


@lru_cache(None)
def catch_edge():
    """핀이 닿는 셈에 쓰는 걸쇠 윤곽(축 구멍 없이)"""
    return Polygon(catch_plan().exterior)


# ═════════════════ 핀이 갈 수 있는 자리(걸쇠 각과 손잡이 각) ═════════════════
NG, NH = 361, 521
H0, H1 = -0.06, 0.46


@lru_cache(None)
def cspace(off=(0.0, 0.0), extra=0.0):
    """[걸쇠 각, 손잡이 각] → 아래 핀과 걸쇠 사이 틈. off = 핀이 걸쇠에서 비켜난 양(구멍 틈)"""
    lo = -G_PLAY - extra
    A, H = np.linspace(lo, GMAX - lo, NG), np.linspace(H0, H1, NH)
    p = np.array([pin_rel(h) for h in H]) + np.array(off)
    F = np.zeros((NG, NH))
    g = catch_edge()
    shapely.prepare(g)
    for i, a in enumerate(A):
        c, s = math.cos(a), math.sin(a)
        F[i] = shapely.distance(shapely.points(p @ np.array([[c, s], [-s, c]])), g) - RP
    return A, H, F


# ═════════════════ 손잡이 평면 모양(축이 원점, h = 0) ═════════════════
PIN0 = (RHO * math.sin(TH0 - HM / 2), RHO * math.cos(TH0 - HM / 2))        # 아래 손잡이의 핀(축에서)


PIN_W = RP + 1.6                                            # 핀 달린 팔의 반폭


@lru_cache(None)
def bar_plan():
    """왼쪽으로 뻗은 손잡이 막대 + 통"""
    return _hull((HUB_R, (0, 0)), (3.0, (-REACH + 3.0, 0.0)))


NECK = (-10.0, 3.0)                                          # 통 옆을 메운 둥근 살(걸쇠 갈래와의 사이가 90도 넘게 벌어져 손가락이 밀려남)


def arm_strip(deg, r=REACH):
    g = box(0.0, -VALVE_W / 2, r, VALVE_W / 2)
    return affinity.rotate(g.buffer(-1).buffer(1), deg, origin=(0, 0))


@lru_cache(None)
def plan_u():
    pin = _hull((4.2, (0, 0)), (PIN_W, (PIN0[0], -PIN0[1])))
    return unary_union([bar_plan(), arm_strip(0.0), pin, circ(2.5, (NECK[0], -NECK[1])), U_WT]).buffer(1.5).buffer(-1.5).simplify(0.01).difference(circ(RS, n=64))


@lru_cache(None)
def plan_l():
    pin = _hull((4.2, (0, 0)), (PIN_W, PIN0))
    return unary_union([bar_plan(), arm_strip(ANG_VL), pin, circ(2.5, NECK), L_WT, L_WT2]).buffer(1.5).buffer(-1.5).simplify(0.01).difference(circ(RS, n=64))


U_WT = unary_union([box(24.6, -18.5, 32.4, 3.3), box(30.0, -4.0, 32.7, 3.3)])                     # 뒷추(위 손잡이 오른팔 끝)
WL = Polygon([(-24.0, 3.5), (-24.0, -5.0), (-22.8, -11.4), (-20.2, -20.5), (-18.4, -23.0), (-14.2, -23.0), (-14.2, -2.0), (-18.0, 3.5)])      # 왼쪽 아래를 깎아 막대의 아래 턱이 지나감
L_WT = unary_union([WL.intersection(box(-30, -30, 0, 0)), box(-15.0, -14.5, -3.5, 0.0)])                         # 아래 손잡이의 추
L_WT2 = unary_union([WL, bar_plan().intersection(box(-31.8, -20, -20, 20)), Polygon([(-15.0, -1.5), (-15.0, -14.5), (-12.5, -14.5), (-5.8, -7.65), (-9.4, -1.5)]).difference(circ(9.6))])      # 고리를 4.6 떨어져 둥글게 감싸고 오른쪽 끝면은 반지름 방향보다 더 누워 손가락이 밀려남
LEAN_L = Polygon([(-24.0, 3.0), (-24.0, -5.0), (-22.8, -11.4), (-20.6, -19.0), (-17.0, -19.0), (-17.0, 3.0)])                      # 아래 손잡이 추의 왼쪽: 막대의 턱보다 앞에서 45도로 왼쪽으로 나옴
LEAN_D, LEAN_Z = 3.4, 18.0
WT_TOP_U, WT_TOP_L = 44.0, 44.0


def _handle(plan, pin, tall):
    m = K.prism(Polygon(plan.exterior), *Z_H) + _cyl(HUB_R - 0.06, Z_H[1] - 0.5, HUB_TOP) + _cyl(RP, Z_H[1] - 0.5, PIN_TOP, *pin)
    for g, z in tall:
        m = m + K.prism(g.buffer(-0.06), Z_H[1] - 0.5, z)
    return m - _cyl(RS, 0.0, 40.0)


@lru_cache(None)
def handle_u():
    return _handle(plan_u(), (PIN0[0], -PIN0[1]), [(U_WT, WT_TOP_U)])


@lru_cache(None)
def handle_l():
    top = affinity.translate(LEAN_L, -LEAN_D, 0.0)
    out = (K.prism(LEAN_L.intersection(L_WT2.buffer(-0.1)), LEAN_Z, LEAN_Z + 0.05) + K.prism(top, LEAN_Z + LEAN_D + 0.2, LEAN_Z + LEAN_D + 0.25)).hull()
    return _handle(plan_l(), PIN0, [(L_WT2, WT_TOP_L)]) + out + K.prism(top, LEAN_Z + LEAN_D + 0.2, WT_TOP_L - 0.05)


@lru_cache(None)
def catch_local():
    return K.prism(catch_plan(), *Z_K) + (_cyl(HUBK_R, Z_K[0], HUBK_TOP) - _cyl(RS, 0.0, 40.0))


# ═════════════════ 막대(q = 0 의 조립 자리) ═════════════════
def _edge_y(h, top):
    """손잡이 막대의 턱 닿는 곳: 아래 손잡이 밑면의 가장 낮은 곳(top=False), 위 손잡이 윗면의 가장 높은 곳"""
    g = _pl2(bar_plan(), h if top else -h, U if top else L).intersection(box(LUG_X[0], 0, LUG_X[1], 200))
    return g.bounds[3] if top else g.bounds[1]


LUG_L = _edge_y(HM, False) - STROKE                         # 아래 턱의 윗면
LUG_U = _edge_y(HM, True) + STROKE                          # 위 턱의 밑면
SLOT_R = K.TURN_D / 2
PEG_Y = C[1]                                                # 막대 손잡이(막대 가운데)
PEG = (XG - 12.5, PEG_Y)
PEG_R = 6.5


def lug_plan(up):
    """턱(q = 0): 손잡이에 닿는 면은 곧고, 옆면은 멀어질수록 좁아지고, 아래 턱의 먼 면은 오른쪽이 더 긺"""
    t = math.tan(LEAN[up] * DEG)
    a, b = LUG_X
    if up:
        return Polygon([(a, LUG_U), (b, LUG_U), (b - LUG_H * t, LUG_U + LUG_H), (a, LUG_U + LUG_H)])
    return Polygon([(a, LUG_L), (b, LUG_L), (b, LUG_L - LUG_H - 1.0), (a, LUG_L - LUG_H - 1.0 + (b - a) * t)])


@lru_cache(None)
def rod_plan():
    s = STROKE - CLR
    g = box(BODY_X[0], C[1] - ROD_L, BODY_X[1], C[1] + ROD_L)
    g = g.difference(LineString([(XG, G[1] - s), (XG, G[1] + s)]).buffer(SLOT_R, 48))
    for x in np.arange(BODY_X[0] + 7.2, BODY_X[1] - 8.0, 8.6):                      # 가볍게 하는 창(손가락이 못 들어가는 폭 5.4)
        for y in ((C[1] - ROD_L + 4.5, C[1] - 27.5), (C[1] + 27.5, C[1] + ROD_L - 4.5)):
            w = box(x, y[0], x + 5.4, y[1]).difference(unary_union([lug_plan(False), lug_plan(True)]).buffer(1.0))
            w = w.buffer(-1.0).buffer(1.0)
            g = g.difference(w)
    return g


def rod_section():
    """막대를 자른 모양(가로, 앞뒤): 옆면 앞쪽이 45도로 안으로 기욺"""
    a, b, d = BODY_X[0], BODY_X[1], Z_R[1] - Z_KNEE
    return Polygon([(a, Z_R[0]), (b, Z_R[0]), (b, Z_KNEE), (b - d, Z_R[1]), (a + d, Z_R[1]), (a, Z_KNEE)])


def along_y(poly, y0, y1):
    """(가로, 앞뒤) 단면을 위아래로 길게"""
    return K.prism(poly, 0.0, y1 - y0).rotate((90.0, 0.0, 0.0)).translate((0.0, y1, 0.0))


@lru_cache(None)
def rod_local():
    m = K.prism(rod_plan(), *Z_R) ^ along_y(rod_section(), C[1] - ROD_L, C[1] + ROD_L)
    m = m + _cyl(PEG_R, Z_R[1] - 0.5, Z_TIP, *PEG)
    for u in (False, True):
        m = m + K.prism(lug_plan(u), Z_R[1] - 0.5, LUG_TOP)
    return m


# ═════════════════ 받침판 ═════════════════
@lru_cache(None)
def hold_h():
    """걸쇠가 잡고 있을 때 손잡이 각(핀이 턱에 앉은 자리)"""
    A, H, F = cspace()
    i = int(np.argmin(np.abs(A - (GMAX + G_PLAY))))
    j = int(np.argmin(np.abs(H - HM)))
    while F[i, j - 1] >= 0.01:
        j -= 1
    return float(H[j])


def valve_holes():
    """밸브 구멍 넷(조립 자리): 걸린 각에서 팔 바로 뒤"""
    a = hold_h() / DEG
    return {"위": [pol(r, a, U) for r in VALVE_R], "아래": [pol(r, ANG_VL - a, L) for r in VALVE_R]}


def posts():
    """걸쇠 꼬리 홈 속의 멈춤 기둥"""
    return [(C[0] - POST_AT, C[1])]


H_STOP = -0.006                                             # 풀린 손잡이가 멈추는 각(핀이 비탈 끝까지 0.4 mm 남았을 때 기둥이 받음: 손으로 눌러도 핀이 쐐기처럼 끼지 않게)
STOP_AT, STOP_R, STOP_TOP = 14.0, 4.0, 17.0


@lru_cache(None)
def rests():
    """풀린 손잡이의 핀 팔을 받는 기둥 둘(조립 자리): 핀 팔에서 떨어지는 쪽"""
    g = _pl2(Polygon(plan_l().exterior), -H_STOP, (0.0, 0.0))
    a = math.atan2(PIN0[1], PIN0[0]) - H_STOP
    d, n = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
    lo, hi = 0.0, 20.0
    while hi - lo > 1e-4:
        m = (lo + hi) / 2
        lo, hi = (m, hi) if g.distance(Point(*(d * STOP_AT + n * m))) < STOP_R + 0.01 else (lo, m)
    p = d * STOP_AT + n * hi
    return [(U[0] + p[0], U[1] - p[1]), (L[0] + p[0], L[1] + p[1])]


@lru_cache(None)
def block_plan():
    """걸쇠 뒤에서 두 손잡이가 안 지나가는 자리를 메운 덩어리(높이 STOP_TOP, 걸쇠 바로 뒤까지): 쉬는 손잡이를 받는 두 기둥을 잇고, 손가락이 기둥과 걸쇠 사이에 못 들어가게 함"""
    g = box(-POST_AT - POST_R - 0.2, C[1] - 22.0, 2.0, C[1] + 22.0)
    for a in np.linspace(H_STOP - 0.02, HM + 0.02, 40):
        for pl, c, s in ((plan_u(), U, 1), (plan_l(), L, -1)):
            g = g.difference(_pl2(Polygon(pl.exterior), s * a, c).buffer(0.8, 8))
    g = unary_union([g] + [circ(STOP_R, c) for c in rests()]).buffer(-1.2).buffer(1.2)
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area).simplify(0.01)


@lru_cache(None)
def box_plans():
    out = []
    for v in valve_holes().values():
        out.append(_hull(*[(VALVE_D / 2 + 3.2, p) for p in v]).intersection(box(BODY_X[1] + 0.8, 0, 200, 200)))
    return out


def rail_sections():
    """왼쪽·오른쪽 레일을 자른 모양(가로, 앞뒤). 막대와 옆 틈 RAIL_GAP, 앞뒤 틈 Z_R[0] - Z_PAD"""
    g, z = RAIL_GAP, Z_KNEE + (Z_R[0] - Z_PAD) - RAIL_GAP
    lip = Z_R[1] - 0.3
    d = lip - z
    a, b = BODY_X[0] - g, BODY_X[1] + g
    lf = Polygon([(a - RAIL_W, Z_BASE - 0.5), (a, Z_BASE - 0.5), (a, z), (a + d, lip), (a + d, BOX_TOP), (a - RAIL_W, BOX_TOP)])
    rt = Polygon([(b + RAIL_W, Z_BASE - 0.5), (b, Z_BASE - 0.5), (b, z), (b - d, lip), (b - d, BOX_TOP), (b + RAIL_W, BOX_TOP)])
    return lf, rt


def fill_plan():
    """오른쪽 레일과 축 줄 사이를 메운 판"""
    return box(BODY_X[1] + 1.0, C[1] - FILL_L, FILL_X, C[1] + FILL_L)


def rail_tops():
    """앞에서 본 두 레일(오른쪽은 축 줄까지 메운 판)"""
    a, b = (box(g.bounds[0], C[1] - RAIL_L, g.bounds[2], C[1] + RAIL_L) for g in rail_sections())
    return [a, unary_union([b, fill_plan()])]


def fill_slots():
    """메운 판을 가볍게 하는 좁은 홈(폭 5: 손가락이 못 들어감)"""
    keep = unary_union([circ(POST_R + 3.0, posts()[0]), circ(BOSS_R + 2.0, U), circ(BOSS_R + 2.0, C), circ(BOSS_R + 2.0, L)] + [block_plan().buffer(0.5)] + [b.buffer(2.5) for b in box_plans()])
    out = []
    for y in np.arange(C[1] - FILL_L + 4.0, C[1] + FILL_L - 8.0, 8.05):
        g = box(BODY_X[1] + RAIL_W + 0.3, y, FILL_X - 2.5, y + 5.0).difference(keep).buffer(-1.5).buffer(1.5)
        out += [q for q in getattr(g, "geoms", [g]) if not q.is_empty and q.area > 45]
    return out


def base_windows():
    """막대 뒤 판의 창(막대가 늘 가림)"""
    return [box(BODY_X[0] + 8.0, a, BODY_X[1] - 8.0, b).buffer(-2).buffer(2) for a, b in ((C[1] - ROD_L + STROKE + 1.0, C[1] - 10.0), (C[1] + 10.0, C[1] + ROD_L - STROKE - 1.0))]


@lru_cache(None)
def base_plan():
    g = [box(rail_tops()[0].bounds[0] - 0.4, C[1] - RAIL_L - 0.4, BODY_X[1] + RAIL_W + 0.8, C[1] + RAIL_L + 0.4), box(BODY_X[1], C[1] - FILL_L - 0.4, 0.0, C[1] + FILL_L + 0.4), K.stadium(U, L, 13.0)] + box_plans()
    g += [K.stadium(U, valve_holes()["위"][1], 11.0), K.stadium(L, valve_holes()["아래"][1], 11.0)] + [circ(STOP_R + 1.0, c) for c in rests()]
    return unary_union(g).buffer(3.0).buffer(-3.01).buffer(0.01).simplify(0.01)


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, Z_BASE)
    y0, y1 = C[1] - RAIL_L, C[1] + RAIL_L
    for g in rail_sections():
        m = m + along_y(g, y0, y1)
    m = m + K.prism(fill_plan(), Z_BASE - 0.5, BOX_TOP - 0.06)
    for x in ((BODY_X[0] - 0.4, BODY_X[0] + 6.0), (BODY_X[1] - 6.0, BODY_X[1] + 0.4)):       # 막대 뒤를 받치는 두 줄
        m = m + K.prism(box(x[0], y0 + 0.2, x[1], y1 - 0.2), Z_BASE - 0.5, Z_PAD)
    for c, z in ((U, BOSS_H), (L, BOSS_H), (C, BOSS_K)):
        m = m + _cyl(BOSS_R - 0.06, Z_BASE - 0.5, z, *c)
    for g in box_plans():
        m = m + K.prism(g.buffer(-0.06), Z_BASE - 0.5, BOX_TOP)
    for g in base_windows():
        m = m - K.prism(g, -1.0, Z_BASE + 0.2)
    for g in fill_slots():
        m = m - K.prism(g, Z_BASE, 30.0)
    for c in posts():
        m = m + _cyl(POST_R, STOP_TOP - 0.5, POST_TOP, *c)
    m = m + (K.prism(block_plan(), Z_BASE - 0.5, STOP_TOP) - K.prism(box(-60, 0, BODY_X[1] + 1.5, 200), 0.0, BOX_TOP - 0.5))      # 막대 앞쪽 몫은 레일 턱 위에 섬
    for v in valve_holes().values():
        for p in v:
            m = m - _cyl(VALVE_D / 2, 5.0, 30.0, *p, 48)
    for c in (U, L, C, G):
        m = m - _cyl(K.FIT_D / 2, -1.0, 40.0, *c, 32)
    return m


def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for c in (U, L, C, G):
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *c, 32)
    return b


def base_floor():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


# ═════════════════ 조립 ═════════════════
@lru_cache(None)
def statics():
    return {"받침판": base_asm(), "위 축 꼬치": _sk(U, SK_BACK, SK_BACK + SK_H), "아래 축 꼬치": _sk(L, SK_BACK, SK_BACK + SK_H), "걸쇠 축 꼬치": _sk(C, SK_BACK, SK_BACK + SK_K),
            "막대 멈춤 꼬치": _sk(G, SK_BACK, SK_BACK + SK_G),
            "위 축 고리": _ring(U, RH_Z), "아래 축 고리": _ring(L, RH_Z), "걸쇠 고리": _ring(C, RK_Z),
            "뒤판": board_solid(), "바닥판": base_floor()}


def movers(q, hu, hl, g):
    return {"막대": rod_local().translate((0.0, q, 0.0)), "위 손잡이": _place(handle_u(), hu, U), "아래 손잡이": _place(handle_l(), -hl, L), "걸쇠": _place(catch_local(), -g, C)}


def all_solids(s):
    d = movers(*s)
    d.update(statics())
    return d


def overlaps(d):
    worst, who = 0.0, ""
    for p, q in itertools.combinations(d, 2):
        if {p, q} == {"뒤판", "바닥판"}:
            continue
        v = hit(d[p], d[q])
        if v > worst:
            worst, who = v, f"{p}~{q}"
    return worst, who


# ═════════════════ 한 번 오르내림(느린 흉내: 걸쇠·손잡이 윤곽을 실제로 굴림) ═════════════════
@lru_cache(None)
def lift_table():
    """손잡이 각마다 막대가 그 각까지 밀어 올리려면 있어야 할 높이(아래 손잡이. 위 손잡이는 부호만 반대)"""
    H = np.linspace(H0, H1, NH)
    return H, np.array([_edge_y(h, False) - LUG_L for h in H])


@lru_cache(None)
def cycle(offl=(0.0, 0.0), offu=(0.0, 0.0), turns=2, dq=0.25, short=0.0):
    """막대를 아래에서 위로, 다시 아래로 turns 번. 처음은 위 손잡이가 걸리고 아래 손잡이는 풀린 자세.
    막대가 손잡이를 밀면 핀이 걸쇠를 밀고, 막대가 떠나면 손잡이는 무게로(걸쇠를 비키게 하며) 갈 수 있는 데까지 감. off = 핀이 걸쇠에서 비켜난 양, short = 막대가 덜 가는 거리.
    돌려줌 (자세 목록 [(q, hu, hl, g, 막대가 미는 손잡이)], 막힌 곳)"""
    A, H, FL = cspace(offl)
    FU = cspace((offu[0], -offu[1]))[2][::-1]
    okL, okU = FL >= 0.008, FU >= 0.008
    dh = H[1] - H[0]
    ix = lambda h: int(round((h - H0) / dh))   # noqa: E731
    K_ = int(math.ceil(1.6 * dh / (A[1] - A[0]))) + 1
    ks = sorted(range(-K_, K_ + 1), key=abs)
    hs, need = lift_table()
    j0 = int(math.ceil((H_STOP - H0) / dh - 1e-6))           # 손잡이를 받는 기둥

    def relax(i, j, okD, okO, jo, lo):
        while j > lo:
            c = [k for k in ks if 0 <= i + k < NG and okD[i + k, j - 1] and okO[i + k, jo]]
            if not c:
                break
            i, j = i + c[0], j - 1
        return i, j

    i, jl, ju = 0, ix(0.0), ix(HM)
    while jl < NH - 1 and not okL[i, jl]:
        jl += 1
    out, qs = [], []
    for _ in range(turns):
        qs += list(np.arange(-STROKE + short, STROKE - short + 1e-9, dq)) + list(np.arange(STROKE - short, -STROKE + short - 1e-9, -dq))
    for q in qs:
        fl, fu = max(j0, int(np.searchsorted(need, q))), max(j0, int(np.searchsorted(need, -q)))      # 막대가 허락하는 가장 낮은 각
        push = ""
        for nm, j, f in (("L", jl, fl), ("U", ju, fu)):
            while j < f:
                push = nm
                okD, okO = (okL, okU) if nm == "L" else (okU, okL)
                jo = ju if nm == "L" else jl
                hit_ = None
                for k in ks:
                    if 0 <= i + k < NG and okD[i + k, j + 1]:
                        for up_ in range(0, 5):
                            if jo + up_ < NH and okO[i + k, jo + up_]:
                                hit_ = (k, up_)
                                break
                    if hit_:
                        break
                if not hit_:
                    return out, (nm, q, float(H[j]), float(A[i]))
                i, j = i + hit_[0], j + 1
                if nm == "L":
                    jl, ju = j, ju + hit_[1]
                    i, ju = relax(i, ju, okU, okL, jl, fu)
                else:
                    ju, jl = j, jl + hit_[1]
                    i, jl = relax(i, jl, okL, okU, ju, fl)
        i, jl = relax(i, jl, okL, okU, ju, fl)
        i, ju = relax(i, ju, okU, okL, jl, fu)
        out.append((float(q), float(H[ju]), float(H[jl]), float(A[i]), push))
    return out, None


def poses(n=1):
    c = cycle()[0]
    return c[len(c) // 2::n]


@lru_cache(None)
def valves():
    """손잡이마다 (걸렸을 때 덮인 구멍에서 팔 가장자리까지 가장 좁은 덮임, 쉴 때(막대가 반대쪽 반에 있는 동안) 구멍에서 손잡이까지 가장 좁은 틈). 실제로 멈춘 각으로 봄"""
    out = {}
    for k, nm, pl, c, sg in (("U", "위", plan_u(), U, 1), ("L", "아래", plan_l(), L, -1)):
        a = [p[1 if k == "U" else 2] for p in poses()]
        held, rest = min(x for x in a if x > hold_h() - 0.02), max(x for x, p in zip(a, poses()) if x < 0.02 and p[0] * sg > 0)
        H_, R_ = _pl2(pl, sg * held, c), _pl2(pl, sg * rest, c)
        out[nm] = (min((H_.exterior.distance(Point(p)) if H_.contains(Point(p)) else -1.0) - VALVE_D / 2 for p in valve_holes()[nm]), min(R_.distance(Point(p)) for p in valve_holes()[nm]) - VALVE_D / 2)
    return out


@lru_cache(None)
def play_runs():
    """축 구멍 틈만큼 핀이 걸쇠에서 비켜나고(두 구멍 몫 0.4) 막대가 0.4 덜 가도 두 번 오르내리며 제대로 잡고 놓나: (경우 수, 안 된 경우)"""
    bad, n, e = [], 0, 2 * CLR
    dirs = [(0.0, 0.0), (e, 0.0), (-e, 0.0), (0.0, e), (0.0, -e)]
    for a, b in [(d, d) for d in dirs] + [(d, (0.0, 0.0)) for d in dirs[1:]] + [((0.0, 0.0), d) for d in dirs[1:]] + [(dirs[1], dirs[2]), (dirs[2], dirs[1]), (dirs[3], dirs[4]), (dirs[4], dirs[3])]:
        c, stuck = cycle(a, b, 2, 0.5, e)
        n += 1
        ok = stuck is None
        for m in (1, 2, 3) if ok else ():                    # 막대가 끝에 섰을 때: 방금 민 것은 들린 채, 다른 것은 떨어짐
            i = len(c) * m // 4 - 1
            up, dn = (2, 1) if m % 2 else (1, 2)
            j = i + int(STROKE / 0.5)                        # 막대가 가운데로 돌아온 뒤에도 잡혀 있나
            ok = ok and c[i][dn] < 0.03 and c[i][up] > 0.25 and c[j][up] > 0.25 and c[j][dn] < 0.03
        if not ok:
            bad.append((a, b, stuck))
    return n, bad


# ═════════════════ 무게 ═════════════════
FILLS = (0.15, 0.3, 1.0)


@lru_cache(None)
def mass(f=1.0):
    """이름 → (무게 N, 축에서 잰 무게중심 x, y, 축 둘레 관성, z). f = 속을 채운 비율(1 이면 꽉 참. 아니면 벽 1.7 mm 네 겹과 위아래 1 mm 만 꽉 찬 셈)"""
    out = {}
    for n, m in (("U", handle_u()), ("L", handle_l()), ("C", catch_local()), ("R", rod_local())):
        t = K.to_mesh(m)
        v, x, y = float(t.volume), float(t.center_mass[0]), float(t.center_mass[1])
        if f < 1:
            v, x, y = _filled(n, m, f)
        out[n] = (v * RHO_P * GR, x, y, float(t.moment_inertia[2, 2]) * RHO_P + float(t.volume) * RHO_P * float(t.center_mass[0] ** 2 + t.center_mass[1] ** 2), float(t.center_mass[2]))
    return out


def _filled(n, m, f, dz=0.5):
    """벽·위아래 껍질만 꽉 찬 부품의 (부피, 무게중심 x, y): 0.5 mm 마다 자른 단면으로"""
    b, tot = m.bounding_box(), np.zeros(3)
    sl = [K.D.man_slice(m, float(z)) for z in np.arange(b[2] + dz / 2, b[5], dz)]
    for k, g in enumerate(sl):
        core = Polygon()
        if 2 <= k < len(sl) - 2:
            core = g.buffer(-1.7)
            for h in sl[k - 2:k + 3]:
                core = core.intersection(h)
        for p, w in ((g, 1.0), (core, f - 1.0)):
            if not p.is_empty:
                tot += np.array([1.0, p.centroid.x, p.centroid.y]) * p.area * w * dz
    return float(tot[0]), float(tot[1] / tot[0]), float(tot[2] / tot[0])


def back_torque(w, h, f=1.0):
    """손잡이를 수평으로 되돌리려는 무게의 돌림힘(뉴턴 mm). 위 손잡이는 오른쪽이, 아래 손잡이는 왼쪽이 무거움"""
    W, x, y, *_ = mass(f)[w]
    c, s = math.cos(h), math.sin(h)
    return W * (x * c - y * s) if w == "U" else -W * (x * c + y * s)


def catch_bias(g, f=1.0):
    """걸쇠 무게가 시계 방향(아래 손잡이를 잡는 쪽)으로 돌리려는 돌림힘"""
    W, x, y, *_ = mass(f)["C"]
    return W * (x * math.cos(g) + y * math.sin(g))


# ═════════════════ 힘이 지나가는 길: 막대 턱 → 손잡이 → 핀 → 걸쇠(모든 닿는 곳 같은 마찰) ═════════════════
AX = np.array([0.0, -D_CL])                                 # 손잡이 축(걸쇠 축에서, 아래쪽 그림으로)
TAPER = math.asin((HUB_R - 3.0) / (REACH - 3.0))


def _cr(a, b):
    return float(a[0] * b[1] - a[1] * b[0])


@lru_cache(None)
def _edge_pts():
    e = catch_edge().exterior
    n = int(e.length / 0.02)
    return shapely.get_coordinates(shapely.line_interpolate_point(e, np.arange(n) * e.length / n))


def touch(h, g, sg=1, tol=0.06):
    """핀이 움직이는 쪽(sg = 1 들리는 쪽, -1 떨어지는 쪽)에서 걸쇠에 가장 가까운 점과, 핀에서 그 점으로 가는 방향(아래 갈고리 그림). 안 닿으면 None"""
    d = near_side(h, g, sg)
    return d[1:] if d[0] < RP + tol else None


def near_side(h, g, sg):
    p = pin_rel(h)
    c, s = math.cos(g), math.sin(g)
    E = _edge_pts() @ np.array([[c, -s], [s, c]])           # 시계 방향으로 g 돌린 윤곽
    r = p - AX
    v = sg * np.array([r[1], -r[0]])
    q = E - p
    q = q[q @ v > 0]
    n = np.linalg.norm(q, axis=1)
    i = int(np.argmin(n))
    return float(n[i]), q[i] + p, q[i] / n[i]


def pin_step(h, g, mu, sg):
    """핀이 걸쇠를 1 뉴턴으로 밀 때: (걸쇠에 남는 돌림힘, 손잡이가 드는 돌림힘). sg = 1 손잡이가 들리는 쪽, -1 되돌아가는 쪽"""
    t = touch(h, g, sg)
    if t is None:
        return None
    c, n = t
    r = c - AX
    vh = sg * np.array([r[1], -r[0]])                       # 닿는 점에서 손잡이의 빠르기
    vc = np.array([c[1], -c[0]])                            # 걸쇠가 시계 방향으로 1 돌 때
    k = float(vh @ n) / float(vc @ n) if abs(float(vc @ n)) > 1e-6 else 0.0
    sl = vh - k * vc
    ta = np.array([-n[1], n[0]])
    ta = ta * np.sign(float(sl @ ta) or 1.0)
    f = (n + mu * ta) / math.hypot(1.0, mu)
    s = 1.0 if k >= 0 else -1.0
    return (-_cr(c, f)) * s - mu * RS, -_cr(r, f) * sg + mu * RS, k


def lug_step(h, mu):
    """턱이 손잡이를 1 뉴턴으로 밀 때: (손잡이에 남는 돌림힘, 위로 미는 몫, 옆으로 미는 몫)"""
    g = _pl2(bar_plan(), -h, (0.0, 0.0)).intersection(box(LUG_X[0], -99, LUG_X[1], 99))
    a = min(g.exterior.coords, key=lambda p: p[1])
    s = h + TAPER
    n, ta = np.array([math.sin(s), math.cos(s)]), np.array([math.cos(s), -math.sin(s)])
    v = np.array([a[1], -a[0]])                             # 손잡이의 빠르기(시계 방향)
    v = v - np.array([0.0, float(v @ n) / float(n[1])])     # 턱(위로만 감)에서 본 빠르기
    ta = -ta * np.sign(float(v @ ta) or 1.0)
    f = (n + mu * ta) / math.hypot(1.0, mu)
    return -_cr(a, f) - mu * RS, float(f[1]), float(f[0])


ZRM = sum(Z_R) / 2
XRM, ROD_W = sum(BODY_X) / 2, BODY_X[1] - BODY_X[0]
TWIST_ARM = ROD_W - 6.0                                     # 비틀릴 때 한쪽 레일 턱과 반대쪽 받침 줄 사이
LIP_N = math.sqrt(2.0)                                      # 45도 턱이 앞으로 가는 힘 1 을 받을 때 비탈을 누르는 힘. 두 턱이 고르게 받으면 옆으로 미는 몫은 서로 지워지고, 비틀릴 때(한쪽 턱만)는 반대쪽 옆면이 1 을 더 받음


def engaged(q):
    """막대 높이 q 에서 레일에 물린 부분의 두 끝(위아래)"""
    return max(C[1] - RAIL_L, C[1] - ROD_L + q), min(C[1] + RAIL_L, C[1] + ROD_L + q)


def rod_loads(forces, q, mu=0.0):
    """막대에 걸린 힘 [((x, y, z), (Fx, Fy, Fz))] 을 두 레일이 받는 몫: (두 끝의 옆 힘, 두 끝의 앞뒤 힘(+ 뒤 받침이, - 앞 턱이 받음), 비트는 돌림힘이 턱과 받침에 주는 힘)"""
    a, b = engaged(q)
    ym, h = (a + b) / 2, (b - a) / 2
    fx = sum(f[0] for _, f in forces)
    fz = sum(f[2] for _, f in forces)
    mz = sum((p[0] - XRM) * f[1] - (p[1] - ym) * f[0] for p, f in forces) - mu * ROD_W / 2 * fx
    mx = sum((p[1] - ym) * f[2] - (p[2] - ZRM) * f[1] for p, f in forces)
    my = sum((p[2] - ZRM) * f[0] - (p[0] - XRM) * f[2] for p, f in forces)
    tw = abs(my) / TWIST_ARM
    for _ in range(3):                                      # 앞뒤로 눌린 곳의 마찰이 나쁜 쪽으로 더 비트는 몫
        n = [(-fx - mz / h) / 2, (-fx + mz / h) / 2]
        t = [(-fz + mx / h) / 2, (-fz - mx / h) / 2]
        s = abs(t[0]) + abs(t[1])
        mz2, mx2 = mz + math.copysign(mu * s * ROD_W / 2, mz), mx + math.copysign(mu * s * (Z_R[1] - Z_R[0]) / 2, mx)
        n = [(-fx - mz2 / h) / 2, (-fx + mz2 / h) / 2]
        t = [(-fz + mx2 / h) / 2, (-fz - mx2 / h) / 2]
    return n, t, tw


def rod_need(pv, px, ylug, mu, z=Z_NEAR, inp=0.0, out=0.0, q=0.0, cap=1e4):
    """막대를 미는 손 힘(뉴턴). 턱이 받는 힘 (pv 아래로, px 옆으로), 손은 높이 z 에서 inp(옆)·out(앞)로 기울여 밂. 두 레일의 옆면·뒤 받침·앞 턱이 모두 비빔. 잠기면 inf"""
    H, zl = pv, sum(Z_H) / 2
    for _ in range(600):
        n, t, tw = rod_loads([((PEG[0], PEG_Y + q, z), (H * math.tan(inp), H, H * math.tan(out))), ((LUG_X[1], ylug, zl), (-px, -pv, 0.0))], q, mu)
        front, back = sum(max(-v, 0.0) for v in t), sum(max(v, 0.0) for v in t)
        new = pv + mu * (abs(n[0]) + abs(n[1]) + back + LIP_N * front + tw * (LIP_N + 2.0))
        if new > cap * max(pv, 1e-9):
            return math.inf
        if abs(new - H) < 1e-7 * (1 + new):
            return new
        H = new
    return math.inf


@lru_cache(None)
def pushed():
    """막대가 손잡이를 미는 동안 핀이 걸쇠에 닿아 있는 자세(아래 갈고리 그림으로): (h, g). 두 손잡이가 거울이라 하나로 모음"""
    o = set()
    for q, hu, hl, g, p in poses():
        if p:
            h, a = (hl, g) if p == "L" else (hu, GMAX - g)
            if touch(h, a) and pin_step(h, a, 0.0, 1)[2] > 1e-3:
                o.add((round(h, 4), round(a, 4), abs(q)))
    return sorted(o)


SKEW = {"곧게": (0.0, 0.0), "옆으로 15도": (15 * DEG, 0.0), "반대 옆으로 15도": (-15 * DEG, 0.0), "앞으로 15도": (0.0, 15 * DEG), "뒤로 15도": (0.0, -15 * DEG)}


def push_need(h, g, q, mu, tc=1.0, z=Z_NEAR, sk=(0.0, 0.0)):
    """걸쇠에 돌림힘 tc 를 내려면 드는 손 힘"""
    a, b, _ = pin_step(h, g, mu, 1)
    if a <= 0:
        return math.inf
    F = tc / a
    d, fy, fx = lug_step(h, mu)
    if d <= 0:
        return math.inf
    P = F * b / d
    return rod_need(P * fy, P * fx, L[1], mu, z, *sk, q=q)


@lru_cache(None)
def slot_gap():
    """막대가 걸쇠를 미는 동안 핀 뒤쪽(턱 쪽)에 남는 가장 작은 틈"""
    return min(near_side(h, g, -1)[0] - RP for h, g, _ in pushed())


def _bisect(bad, hi=3.0):
    lo = 0.0
    while hi - lo > 0.004:
        m = (lo + hi) / 2
        lo, hi = (lo, m) if bad(m) else (m, hi)
    return lo


@lru_cache(None)
def locks():
    """잠기기 시작하는 마찰 계수: 손가락이 손잡이의 끝(맨 끝 15 mm 의 가운데)이나 막대 바로 앞을 곧게·15도 비스듬히(옆, 앞뒤, 둘 다) 밀 때"""
    st = pushed()[::3]
    sk = {**SKEW, "옆과 앞뒤로 함께 15도": None}
    both = [(a * 15 * DEG, b * 15 * DEG) for a in (1, -1) for b in (1, -1)]
    w = {}
    for nm, z in (("끝", Z_HAND), ("막대 가까이", Z_NEAR)):
        for k, v in sk.items():
            w[f"{nm} {k}"] = _bisect(lambda m, v=v, z=z: any(math.isinf(push_need(h, g, q, m, z=z, sk=e)) for h, g, q in st for e in (both if v is None else [v])))
    w["막대만 오갈 때(끝 옆으로 15도)"] = _bisect(lambda m: any(math.isinf(rod_need(1.0, 0.0, L[1], m, Z_HAND, inp=a * 15 * DEG, q=q)) for q in (-STROKE, 0.0, STROKE) for a in (-1, 0, 1)))
    return w


PLAY_H = 0.4 / 26.0                                         # 구멍 틈 때문에 막대가 손잡이를 덜 미는 각


@lru_cache(None)
def fall():
    """풀린 손잡이가 무게로 떨어지며 걸쇠를 비키는 길: [(손잡이, h, g)](아래 갈고리 그림). 처음 걸쇠 각은 흉내에서 다른 손잡이가 실제로 밀어 놓은 각"""
    A, H, F = cspace()
    out = []
    c = poses()
    c = c + c[:1]
    for a, b in zip(c, c[1:]):
        for w, i in (("U", 1), ("L", 2)):
            if a[i] > 0.15 > b[i]:
                g0 = GMAX - GD * (HM - PLAY_H - HS) / (HM - HS)                    # 막대와 축이 틈만큼 덜 밀어도 이미 돌아가 있는 걸쇠 각
                ig, j = int(round((g0 - A[0]) / (A[1] - A[0]))), int(round((hold_h() + 0.01 - H0) / (H[1] - H[0])))
                while j > 0 and F[ig, j] < 0.008:
                    j -= 1
                while j > 0:
                    ok = [k for k in range(0, 14) if ig - k >= 0 and F[ig - k, j - 1] >= 0.008]
                    if not ok:
                        break
                    ig, j = ig - ok[0], j - 1
                    out.append((w, float(H[j]), float(A[ig]), ok[0]))
    return out


@lru_cache(None)
def fall_ratio(mu, f=1.0):
    """무게의 여유: 떨어지는 길의 모든 자리에서 (무게의 돌림힘)/(축 마찰 + 걸쇠를 비키는 데 드는 돌림힘). (가장 작은 값, 손잡이, h)"""
    best = (math.inf, "", 0.0)
    Wc = mass(f)["C"][0]
    for w, h, g, moved in fall():
        T, W = back_torque(w, h, f), mass(f)[w][0]
        need = mu * RS * W
        if moved:
            t = pin_step(h, g, mu, -1)
            if t is not None:
                sgn = 1.0 if w == "L" else -1.0             # 아래 손잡이가 떨어질 때 걸쇠는 반시계로 돎
                res = max(0.0, sgn * catch_bias(g if w == "L" else GMAX - g, f)) + mu * RS * Wc
                need = math.inf if t[0] <= 0 else need + res / t[0] * t[1]
        r = T / need if need > 0 else math.inf
        if r < best[0]:
            best = (r, w, h)
    return best if fall() else (0.0, '없음', 0.0)


@lru_cache(None)
def hold_ratio(f=1.0):
    """걸린 손잡이의 무게가 기울어진 턱에서 걸쇠를 잡는 쪽으로 미는 돌림힘 / 걸쇠 무게가 풀려는 돌림힘(마찰이 0 일 때). 위·아래"""
    out = {}
    for w in "UL":
        g = GMAX + G_PLAY
        h = hold_h()
        c, n = touch(h, g, -1, 0.1)
        F = back_torque(w, h, f) / _cr(c - AX, n)              # 턱을 누르는 힘
        t = F * -_cr(c, n)                                  # 시계 방향(잡는 쪽) 돌림힘
        b = catch_bias(g if w == "L" else -G_PLAY, f)
        bad = max(0.0, -b if w == "L" else b)
        out[w] = (t, bad)
    return out


@lru_cache(None)
def fast():
    """막대를 1초에 두 번 오르내릴 때: (풀린 손잡이가 떨어지는 시간, 그 손잡이가 다시 쓰이기까지의 시간, 턱에 맞아 튀어 오르는 각(라디안), 막대가 끝에서 느려질 때 무게가 손잡이를 턱에 붙여 두는 빠르기 나누기 필요한 빠르기)"""
    w = 2 * math.pi * 2.0
    out = []
    for n in "UL":
        I = mass()[n][3] * 1e-9 * 1.0                        # g mm2 → kg m2
        W = mass()[n][0]
        T = (min(back_torque(n, h) for h in np.linspace(0, HM, 9)) - 0.5 * RS * W) * 1e-3
        qc = float(np.interp(0.0, *lift_table()))            # 턱이 수평 손잡이에 닿는 막대 높이
        v = w * STROKE * math.sqrt(1 - (qc / STROKE) ** 2)
        om = v / abs(LUG_X[1])
        rise = om * om * I / (2 * (min(back_torque(n, h) for h in np.linspace(0, HM, 9)) * 1e-3))
        stay = T / I / (w * w * STROKE / abs(LUG_X[1]))
        out.append((math.sqrt(2 * hold_h() * I / T) * 1000, (math.asin(qc / STROKE) + math.pi / 2) / w * 1000, rise, stay))
    return max(o[0] for o in out), min(o[1] for o in out), max(o[2] for o in out), min(o[3] for o in out)


# ═════════════════ 손가락 ═════════════════
@lru_cache(None)
def finger_gap():
    """막대 손잡이를 쥔 손가락(지름 16, 손잡이 끝 15 mm)과 다른 것 사이의 가장 가까운 거리(한 번 오르내리는 내내)"""
    best = (99.0, "")
    for p in poses(8):
        f = _cyl(FING_D / 2, Z_TIP - FING_L, Z_TIP, PEG[0], PEG[1] + p[0], 48)
        hid = K.prism(affinity.translate(box(*rod_plan().bounds), 0.0, p[0]), -30.0, Z_R[1])      # 막대 앞면 뒤에 가려 손가락이 못 닿는 곳
        for k, m in all_solids(p[:4]).items():
            if k != "막대":
                m = m - hid
                d = float(f.min_gap(m, 30.0))
                if d < best[0]:
                    best = (d, k)
    return best


def nip_bodies():
    """이름 → (함께 움직이는 것, 앞에서 본 윤곽(자기 축이나 조립 자리), 앞면 높이)"""
    b = lambda g: Polygon(g.exterior)   # noqa: E731
    d = {"막대": ("R", b(rod_plan()), Z_R[1]), "아래 턱": ("R", lug_plan(False), LUG_TOP), "위 턱": ("R", lug_plan(True), LUG_TOP),
         "막대 손잡이": ("R", circ(PEG_R, PEG), Z_TIP),
         "위 손잡이": ("U", b(plan_u()), Z_H[1]), "뒷추": ("U", b(U_WT), WT_TOP_U), "위 손잡이 통": ("U", circ(HUB_R), HUB_TOP),
         "아래 손잡이": ("L", b(plan_l()), Z_H[1]), "아래 손잡이 추": ("L", b(unary_union([L_WT2, affinity.translate(LEAN_L, -LEAN_D, 0.0)])), WT_TOP_L), "아래 손잡이 통": ("L", circ(HUB_R), HUB_TOP),
         "걸쇠": ("C", b(catch_plan()), Z_K[1]), "걸쇠 통": ("C", circ(HUBK_R), HUBK_TOP),
         "바닥판": ("F", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 54.0), "밸브 상자 위": ("F", b(box_plans()[0]), BOX_TOP), "밸브 상자 아래": ("F", b(box_plans()[1]), BOX_TOP)}
    d["걸쇠 멈춤 기둥"] = ("F", circ(POST_R, posts()[0]), POST_TOP)
    for w, g in zip(("왼쪽 레일", "오른쪽 레일과 메운 판"), rail_tops()):
        d[w] = ("F", g, BOX_TOP)
    d["걸쇠 뒤 덩어리"] = ("F", block_plan(), STOP_TOP)
    for n, c, z in (("위 축", U, RH_Z), ("아래 축", L, RH_Z), ("걸쇠 축", C, RK_Z)):
        d[n + " 고리"] = ("F", circ(K.RING_OD / 2, c), z + 2.0)
    return d


# ── 손가락 끼임 공통 셈(scratch/pinch/pinch_ref.py 를 그대로 옮김) ──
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
    dirs: 자세를 따라가는 쪽(오는 길과 가는 길이 다른 기구는 (1,) 만).  first: 다른 몸이 먼저 누른 손가락은 그 짝에서만 셈.  audit: 그렇게 뺀 자리를 담을 목록(한도를 넘는 자리는 눌리는 내내 벌어진 각의 최댓값도, 값은 안 바뀜).  fing: 들어가는 손가락 지름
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

    def wide(a, b, J, f, k, j, dr):
        """그 짝만 볼 때 손가락이 눌리기 시작해 squeeze 까지 가는 동안 벌어진 각의 최댓값(도). 굵은 손가락이 들어간 적이 없으면 None"""
        back = k - dr * np.arange(n)
        back = back % n if cyclic else back[(back >= 0) & (back < n)]
        shut = np.nonzero(f[back, j] <= 0)[0]
        back = back[:shut[0]] if len(shut) else back
        got = dist(at(a, back, np.full(len(back), J[j]), np.full(len(back), fing / 2)), G[b][back]) >= fing / 2
        if not got.any():
            return None
        back = back[:int(np.argmax(got)) + 1]
        jj, lo, hi = np.full(len(back), J[j]), np.full(len(back), squeeze), np.full(len(back), fing)
        for _ in range(12):
            m = (lo + hi) / 2
            ok = dist(at(a, back, jj, m / 2), G[b][back]) >= m / 2 - 1e-7
            lo, hi = np.where(ok, m, lo), np.where(ok, hi, m)
        return float(np.degrees(np.arccos(closing(a, b, back, (back + dr) % n, jj, lo)[2])).max())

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
                    audit.append((a, b, cov, k, J[j], dr, v, ang, wide(a, b, J, f, k, j, dr) if v > PINCH_LIM else None))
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


@lru_cache(None)
def pinch(every=1, grow=0.0, fine=FINE, thin=False):
    """손가락 끼임(공통 셈 pinch_ref): 한 번 오르내리는 자세(막대 0.25 mm 마다)를 따라 모든 짝을 봄. 손은 막대를 10 뉴턴으로 밀거나 손잡이 끝을 10 뉴턴으로 직접 밂.
    grow = 모든 윤곽을 부풀린 양(출력 오차). thin = 가는 손가락(지름 10 이 7.5 까지, 판정에 안 넣는 참고 값). 돌려줌 (짝마다 값, 다른 몸에 먼저 눌려 뺀 자리의 [힘, 벌어진 각, 짝])"""
    ps = poses(1)[::every]
    n = len(ps)
    p, push = np.array([v[:4] for v in ps], float), [v[4] for v in ps]
    T = [{"R": (0.0, (0.0, v[0])), "U": (v[1], U), "L": (-v[2], L), "C": (-v[3], C), "F": (0.0, (0.0, 0.0))} for v in p]
    d, nx = np.abs(np.roll(p, -1, axis=0) - p), push[1:] + push[:1]

    def travel(a, b):
        o = np.zeros(n)
        for k in range(n):
            dq = d[k, 0] if "R" in (a, b) or push[k] or nx[k] else 0.0
            dh = max([d[k, i] for i, w in ((1, "U"), (2, "L")) if w in (push[k], nx[k])] or [0.0])
            o[k] = max(dq, 0.0 if "R" in (a, b) else dh * REACH)
        return o
    bod = {k: (kd, g.buffer(grow) if grow else g, z) for k, (kd, g, z) in nip_bodies().items()}
    aud = []
    out = pinch_ref(bod, lambda kd, k: T[k][kd], n, travel, fine=fine, audit=aud, **(dict(squeeze=7.5, fing=10.0) if thin else {}))
    return out, [(v, ang, a, b, cov, w) for a, b, cov, k, j, dr, v, ang, w in aud]


# ═════════════════ 기움·안 빠짐 ═════════════════
TILT = {"위 손잡이": 2 * CLR / (HUB_TOP - Z_H[0]), "아래 손잡이": 2 * CLR / (HUB_TOP - Z_H[0]), "걸쇠": 2 * CLR / (HUBK_TOP - Z_K[0]), "막대": 2 * (Z_R[0] - Z_PAD) / (ROD_L + RAIL_L - STROKE)}
TILT_Y = 2 * (Z_R[0] - Z_PAD) / TWIST_ARM                    # 막대가 옆으로 구르는 각
MID = {"위 손잡이": (*U, (Z_H[0] + HUB_TOP) / 2), "아래 손잡이": (*L, (Z_H[0] + HUB_TOP) / 2), "걸쇠": (*C, (Z_K[0] + HUBK_TOP) / 2), "막대": (XRM, C[1], ZRM)}
MATE = {"위 손잡이": ("위 축 꼬치", "위 축 고리"), "아래 손잡이": ("아래 축 꼬치", "아래 축 고리"), "걸쇠": ("걸쇠 축 꼬치", "걸쇠 고리"), "막대": ("막대 멈춤 꼬치", "받침판")}


def tilted(m, nm, az):
    x, y, z = MID[nm]
    th = TILT[nm]
    if nm == "막대":                                         # 위아래로 긴 쪽은 덜, 옆으로는 더 기욺
        c, s = abs(math.cos(az * DEG)), abs(math.sin(az * DEG))
        th = min(TILT[nm] / max(c, 1e-9), TILT_Y / max(s, 1e-9))
    return m.translate((-x, -y, -z)).rotate((0, 0, -az)).rotate((th / DEG, 0, 0)).rotate((0, 0, az)).translate((x, y, z))


@lru_cache(None)
def tilt_hits():
    """구멍 틈만큼 여덟 방향으로 기울 때 이웃(자기 꼬치·고리와, 일부러 닿는 짝은 뺌)과의 가장 가까운 거리"""
    out = {}
    touch_ = {frozenset(("막대", "위 손잡이")), frozenset(("막대", "아래 손잡이")), frozenset(("걸쇠", "위 손잡이")), frozenset(("걸쇠", "아래 손잡이"))}
    for nm in TILT:
        best = (99.0, "")
        for p in poses(40):
            d = all_solids(p[:4])
            for c in rests():                                # 쉬는 손잡이가 일부러 닿는 기둥은 뺌
                d["받침판"] = d["받침판"] - _cyl(STOP_R + 0.01, BOX_TOP + 0.05, STOP_TOP + 1, *c)
            for az in range(0, 360, 45):
                t = tilted(d[nm], nm, az)
                for k, m in d.items():
                    if k == nm or k in MATE[nm] or (nm == "걸쇠" and k == "받침판"):
                        continue
                    if frozenset((nm, k)) in touch_:
                        continue
                    g = float(t.min_gap(m, 5.0))
                    if g < best[0]:
                        best = (g, k)
        out[nm] = best
    return out


def layer_gaps():
    """앞뒤로 겹쳐 지나가는 층 사이의 틈에서, 두 부품이 가장 나쁘게 기울어 다가오는 양을 뺀 값"""
    rt = 28.0
    return {"막대와 손잡이": Z_H[0] - Z_R[1] - TILT["위 손잡이"] * REACH - (Z_R[0] - Z_PAD), "손잡이와 걸쇠": Z_K[0] - Z_H[1] - TILT["걸쇠"] * rt - TILT["위 손잡이"] * RHO,
            "손잡이와 밸브 상자·레일": Z_H[0] - BOX_TOP - TILT["위 손잡이"] * REACH, "막대와 뒤 받침": Z_R[0] - Z_PAD}


@lru_cache(None)
def holds():
    """앞으로 0.05 씩 당겨 처음 닿는 거리와, 0.5 더 당겼을 때 걸리는 부피·막는 것"""
    p = poses(1)[60]
    d, out = all_solids(p[:4]), {}
    for nm, st in (("막대", ("받침판",)), ("위 손잡이", ("위 축 고리",)), ("아래 손잡이", ("아래 축 고리",)), ("걸쇠", ("걸쇠 고리",))):
        z = 0.0
        while sum(hit(d[nm].translate((0, 0, z)), d[k]) for k in st) < 1e-6 and z < 5:
            z += 0.05
        out[nm] = (z, sum(hit(d[nm].translate((0, 0, z + 0.5)), d[k]) for k in st))
    for nm, sg in (("막대를 위로", 1), ("막대를 아래로", -1)):
        q, k = 0.0, ("막대 멈춤 꼬치",)
        m = rod_local()
        while sum(hit(m.translate((0, sg * q, 0)), d[j]) for j in k) < 1e-6 and q < 30:
            q += 0.05
        out[nm] = (q, sum(hit(m.translate((0, sg * (q + 0.5), 0)), d[j]) for j in k))
    return out


# ═════════════════ 힘과 응력 ═════════════════
@lru_cache(None)
def contacts():
    """핀이 걸쇠에 닿는 자세와 미는 쪽: 미는 동안, 턱에 앉은 채, 쉬는 채(아래 갈고리 그림)"""
    c = [(h, g, 1, "비탈") for h, g, _ in pushed()]
    c.append((hold_h(), GMAX + G_PLAY, -1, "턱"))
    g = 0.05
    while touch(H_STOP, g, -1, 0.02) is None and g > -0.1:     # 쉬는 손잡이의 핀에 걸쇠를 손으로 밀어 붙일 때
        g -= 0.0005
    c.append((H_STOP, g, -1, "쉬는 비탈"))
    return c


@lru_cache(None)
def pin_forces():
    """손 10 뉴턴으로 막대를 밀거나 손잡이 끝을 밀거나 걸쇠 끝을 밀고, 다른 쪽은 꼼짝 않게 붙잡았을 때 핀과 걸쇠 사이 힘(뉴턴)과 걸쇠가 받는 돌림힘. 마찰 0·0.2·0.3·0.5"""
    F, T, at, Tp = 0.0, 0.0, "", 0.0
    rk = max(math.hypot(*p) for p in catch_plan().exterior.coords)
    for mu in (0.0, 0.2, 0.3, 0.5):
        for h, g, sg, nm in contacts():
            a, b, _ = pin_step(h, g, mu, sg)
            Th = [HAND * REACH] + ([HAND * lug_step(h, mu)[0]] if sg == 1 else [])
            for x in Th if nm != "쉬는 비탈" else ():          # 쉬는 손잡이를 더 누르면 핀이 아니라 받침 기둥이 받음
                f = x / b
                T = max(T, f * abs(a + mu * RS))
                if nm == "턱":
                    Tp = max(Tp, f * abs(a + mu * RS))
                if f > F:
                    F, at = f, f"{nm}, 마찰 {mu:g}"
            if nm != "턱" and abs(a) > 1:
                f = HAND * rk / pin_step(h, g, -mu, sg)[0]        # 거꾸로 밀면 마찰도 거꾸로
                if f > F:
                    F, at = f, f"걸쇠 끝을 밂({nm}), 마찰 {mu:g}"
    return F, T, at, Tp


def _wr(b, h):
    return b * h * h / 6.0


def _wc(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


def _cut(plan, a, b):
    return LineString([a, b]).intersection(plan).length


DIRS = [np.array(v) / math.sqrt(sum(x * x for x in v)) for v in itertools.product((-1, 0, 1), repeat=3) if any(v)]


@lru_cache(None)
def rod_bend():
    """막대가 앞뒤로 휘는 응력: 손 10 뉴턴(26방향)이 손잡이 끝에, 레일에 물린 두 끝에서 받침. 막대를 따라 2 mm 마다 단면"""
    best, t = 0.0, Z_R[1] - Z_R[0]
    x0, y0, x1, y1 = rod_plan().bounds
    ys = np.arange(y0 + 2.5, y1 - 2.5, 2.0)
    wd = np.array([_cut(rod_plan(), (x0 - 1, y), (x1 + 1, y)) for y in ys]) - (Z_R[1] - Z_KNEE)      # 비스듬한 옆면은 반만
    for q in (-STROKE, -10.0, 0.0, 10.0, STROKE):
        g1, g2 = (v - q for v in engaged(q))
        sp = g2 - g1
        for d in DIRS:
            fx, fy, fz = HAND * d
            m = fy * (Z_TIP - ZRM)                          # 손이 위로 밀면 막대가 젖혀짐
            r2 = (fz * (PEG_Y - g1) - m) / sp
            r1 = fz - r2
            M = np.where(ys < g1, 0.0, -r1 * (ys - g1)) + np.where(ys > PEG_Y, fz * (ys - PEG_Y) - m, 0.0) + np.where(ys > g2, -r2 * (ys - g2), 0.0)
            side = abs(fx) * (PEG_Y - g1) * (g2 - PEG_Y) / sp + abs(fy) * abs(PEG[0] - XRM)
            best = max(best, float((np.abs(M) / (wd * t * t / 6)).max()) + side / _wr(t, x1 - x0) * 1.5)
    return best


@lru_cache(None)
def rail_loads():
    """손 10 뉴턴(26방향)이 막대 손잡이 끝에 걸릴 때 레일 한 끝이 받는 가장 큰 (옆 힘, 앞 턱의 힘). 턱이 손잡이에 막혀 되미는 경우도"""
    side = front = 0.0
    for q in np.arange(-STROKE, STROKE + 1, 5.0):
        for d in DIRS:
            f = HAND * d
            for sg, y in ((0, 0.0), (1, L[1]), (-1, U[1])):
                P = [((PEG[0], PEG_Y + q, Z_TIP), tuple(f))]
                if sg and f[1] * sg > 0:
                    P.append(((LUG_X[1], y, sum(Z_H) / 2), (0.0, -f[1], 0.0)))
                n, t, tw = rod_loads(P, q)
                side, front = max(side, *map(abs, n)), max(front, *(max(-v, 0.0) + tw for v in t))
    return side, front


@lru_cache(None)
def ring_loads():
    """손잡이·걸쇠를 앞으로 10 뉴턴 당길 때 고리가 받는 힘(n169 의 셈): 통이 기울어 고리 가장자리에 닿기 전에 긴 구멍이 꼬치에 먼저 걸리면 당기는 힘만, 아니면 지렛대로 더.
    이름 → (힘, 구멍이 꼬치에 걸리는 각 + 꼬치가 휘는 각, 고리 가장자리와 받침이 함께 닿는 각)"""
    e, out = K.RING_OD / 2, {}
    ei = 9000.0 * math.pi * K.SKEWER_D ** 4 / 64            # 대나무 굳기(낮은 쪽)
    for nm, r, arm, back, z0, z1, gap in (("위 손잡이", HUB_R, REACH, BOSS_H, Z_H[0], HUB_TOP, RH_Z - HUB_TOP), ("아래 손잡이", HUB_R, REACH, BOSS_H, Z_H[0], HUB_TOP, RH_Z - HUB_TOP), ("걸쇠", HUBK_R, 31.0, BOSS_K, Z_K[0], HUBK_TOP, RK_Z - HUBK_TOP)):
        tilt = TILT[nm] + HAND * arm * (z1 - z0) / ei
        wedge = (gap + z0 - back) / (e + r)
        out[nm] = (HAND if tilt < wedge else HAND * (arm + r) / (e + r), tilt, wedge)
    return out


@lru_cache(None)
def stress_rows():
    F, T, _, Tp = pin_forces()
    t, tk = Z_H[1] - Z_H[0], Z_K[1] - Z_K[0]
    zc = sum(Z_K) / 2
    rows = []
    ws = [(HAND * (REACH - x), _cut(plan_u(), (-x, -5.8), (-x, 5.8))) for x in np.arange(HUB_R - 0.4, REACH - 2, 1.0)]
    rows.append(("손잡이 막대(앞뒤로 휨)", max(m / _wr(w, t) for m, w in ws), LIM_P))
    rows.append(("손잡이 막대(위아래로 휨)", max(m / _wr(t, w) for m, w in ws), LIM_P))
    rows.append(("밸브 팔(앞뒤로 휨)", HAND * (REACH - HUB_R) / _wr(VALVE_W, t), LIM_P))
    M = HAND * REACH                                         # 핀이 걸쇠를 미는 동안 팔을 휘는 돌림힘(손 돌림힘과 같음). 나머지 몫은 팔을 길이 쪽으로 밂
    dz, w = zc - sum(Z_H) / 2, 2 * PIN_W
    sg_ = M * (RHO - HUB_R) / RHO / _wr(t, w) + F * dz / _wr(w, t) + F / (t * w)
    ta_ = M / RHO * dz / (0.27 * w * t * t)
    rows.append(("핀 달린 팔", sg_ / 2 + math.hypot(sg_ / 2, ta_), LIM_P))
    rows.append(("핀 뿌리", max(F * (zc - Z_H[1]), HAND * (PIN_TOP - Z_H[1])) / _wc(2 * RP), LIM_X))
    hub = HAND * (WT_TOP_L - Z_H[1])
    b = L_WT2.bounds
    rows.append(("추 뿌리", hub / _wr(b[3] - b[1], b[2] - b[0]), LIM_X))
    rows.append(("뒷추 뿌리", HAND * (WT_TOP_U - Z_H[1]) / _wr(21.8, 6.4), LIM_X))
    catch_plan()
    mid, tine = TINE["mid"], 0.0
    for h, g, sg, nm in contacts():
        if sg == 1:
            _, c, n = near_side(h, g, 1)
            ca, sa = math.cos(-g), math.sin(-g)
            Rm = np.array([[ca, sa], [-sa, ca]])
            f = max(HAND * REACH / pin_step(h, g, 0.0, 1)[1], 1.0)
            for m in mid @ Rm:
                if np.linalg.norm(m) < np.linalg.norm(c) + 2:
                    tine = max(tine, f * abs(_cr(c - m, n)) / _wr(tk, TH) + f / (tk * TH))
    rows.append(("걸쇠 바깥 갈래(비탈을 밀 때)", tine, LIM_P))
    rows.append(("걸쇠 바깥 갈래(앞으로 당길 때)", HAND * 17.0 / _wr(TH, tk), LIM_P))
    rows.append(("걸쇠 창 둘레 벽", F * 9.0 / 8.0 / _wr(tk, WIN_W) + F / (2 * tk * WIN_W), LIM_P))
    rows.append(("걸쇠 꼬리(위아래로 휨)", max(T, HAND * 30.0) / _wr(tk, TAIL_W), LIM_P))
    rows.append(("걸쇠 꼬리(앞뒤로 휨)", HAND * (30.8 - HUBK_R) / _wr(TAIL_W, tk), LIM_P))
    x_ = -POST_AT
    wall = _cut(affinity.rotate(catch_plan(), -TAIL0, origin=(0, 0), use_radians=True), (x_, -20), (x_, 20))
    rows.append(("걸쇠 꼬리 홈 둘레(앞뒤로 휨)", HAND * (30.8 - POST_AT + POST_R) / _wr(wall, tk), LIM_P))
    P = max(Tp, HAND * 30.8) / POST_AT                       # 비탈을 미는 동안 걸쇠는 기둥에서 떨어져 있음. 기둥은 턱에 앉은 핀이나 손이 꼬리를 밀 때 받음
    rows.append(("걸쇠 꼬리 홈 바깥 벽", P * (2 * POST_R + 4.0) / 8 / _wr(tk, wall / 2) + P / (tk * wall), LIM_P))
    rows.append(("걸쇠 멈춤 기둥", max(P * (sum(Z_K) / 2 - STOP_TOP), HAND * (POST_TOP - STOP_TOP)) / _wc(2 * POST_R), LIM_X))
    rows.append(("손잡이 받침 기둥", HAND * REACH / STOP_AT * (sum(Z_H) / 2 - Z_BASE) / _wc(2 * STOP_R), LIM_X))
    rows.append(("받침 기둥에 눌린 핀 팔", HAND * REACH / _wr(t, 2 * PIN_W), LIM_P))
    rows.append(("걸쇠 축 받침 기둥", (F + P) * (sum(Z_K) / 2 - Z_BASE) / _wc(2 * BOSS_R, K.FIT_D), LIM_X))
    rows.append(("손잡이 축 받침 기둥", (HAND * (sum(Z_H) / 2 - Z_BASE) + F * (zc - Z_BASE)) / _wc(2 * BOSS_R, K.FIT_D), LIM_X))
    P2 = HAND * REACH / abs(LUG_X[1])
    rows.append(("막대 턱 뿌리", P2 * (Z_H[1] - Z_R[1]) / _wr(LUG_X[1] - LUG_X[0] - LUG_H * math.tan(LEAN[1] * DEG), LUG_H), LIM_X))
    rows.append(("막대(앞뒤로 휨)", rod_bend(), LIM_P))
    sd, fr = rail_loads()
    lr = 5.0 + (BOX_TOP - Z_BASE)                            # 힘이 퍼지는 레일 길이(레일 끝에서 한쪽으로만)
    rows.append(("왼쪽 레일 뿌리", (sd * (Z_KNEE - Z_BASE) + fr * (Z_R[1] - 1.2 - Z_BASE + RAIL_W / 2 + 1.2)) / _wr(lr, RAIL_W) + fr / (lr * RAIL_W), LIM_X))
    rows.append(("레일의 턱", fr * math.sqrt(2) * 1.3 / _wr(5.0, 3.0), LIM_X))
    wb = 2 * RAIL_L - sum(b.bounds[3] - b.bounds[1] for b in base_windows())
    rows.append(("막대 뒤 받침판(왼쪽 레일이 들릴 때)", (fr * (XG - BODY_X[0] + RAIL_W) + sd * Z_KNEE) / _wr(wb, Z_BASE), LIM_P))
    rows.append(("막대 손잡이 기둥", HAND * (Z_TIP - Z_R[1]) / _wc(2 * PEG_R), LIM_X))
    ws_ = _wc(K.SKEWER_D)
    rk = max(math.hypot(*p) for p in catch_plan().exterior.coords)
    rows.append(("손잡이 축 꼬치", max(HAND * REACH, HAND * (WT_TOP_L - BOSS_H), F * (zc - BOSS_H) + HAND * 0) / ws_, LIM_SK))
    rows.append(("걸쇠 축 꼬치", max(HAND * rk, (F + P) * (sum(Z_K) / 2 - BOSS_K)) / ws_, LIM_SK))
    rows.append(("막대 멈춤 꼬치", HAND * (sum(Z_R) / 2 - Z_BASE) / ws_, LIM_SK))
    return rows


def peg_pull_multi(poly, pegs, loads):
    """n134 의 셈: 판 둘레(볼록 껍질)의 변 하나를 축으로 앞이 들리려 할 때 꼬치가 받는 뽑는 힘의 최댓값"""
    pts = list(orient(poly.convex_hull).exterior.coords)[:-1]
    Fz = sum(F[2] for _, F in loads)
    best = Fz / len(pegs) if Fz > 0 else 0.0
    for k in range(len(pts)):
        a, b = np.array([*pts[k], 0.0]), np.array([*pts[(k + 1) % len(pts)], 0.0])
        if np.linalg.norm(b - a) < 1e-6:
            continue
        e = (b - a) / np.linalg.norm(b - a)
        nrm = np.array([-e[1], e[0]])
        M = sum(float(np.dot(e, np.cross(np.array(p, float) - a, np.array(F, float)))) for p, F in loads)
        if M <= 0:
            continue
        ds = [max(float(np.dot(np.array(h) - a[:2], nrm)), 0.0) for h in pegs]
        den = sum(x * x for x in ds)
        best = max(best, M * max(ds) / den if den > 0 else math.inf)
    return best


@lru_cache(None)
def anchor_pull():
    pegs, pl = [U, C, L, G], base_plan().simplify(0.2)
    pts = {"막대 손잡이 끝": [(PEG[0], PEG_Y + q, Z_TIP) for q in (-STROKE, 0, STROKE)], "위 손잡이 끝": [(U[0] - REACH, U[1], Z_H[1]), (U[0] - 30, U[1] - 13, Z_H[1]), (U[0] + 28, U[1], WT_TOP_U)],
           "아래 손잡이 끝": [(L[0] - REACH, L[1], Z_H[1]), (L[0] - 16, L[1], WT_TOP_L), (L[0] - 14, L[1] - 30, Z_H[1])], "걸쇠 끝": [(C[0] - 30, C[1], Z_K[1]), (C[0] + 14, C[1] + 28, Z_K[1]), (C[0] + 14, C[1] - 28, Z_K[1])]}
    return {k: max(peg_pull_multi(pl, pegs, [(p, HAND * d)]) for p in v for d in DIRS) for k, v in pts.items()}


@lru_cache(None)
def slow_hand(mu):
    """천천히 움직일 때 드는 손 힘(뉴턴): 막대 무게 + 손잡이를 드는 힘 + 걸쇠를 돌리는 힘(잡혀 있던 손잡이를 기운 턱에서 밀어내는 몫 포함) + 모든 마찰. 손은 손잡이 끝을 밂"""
    W = mass()["R"][0] + 0.02
    res = mu * RS * mass()["C"][0] + abs(catch_bias(0.0)) + max(v[0] for v in hold_ratio().values()) * (1 + mu / math.tan(UNDER * DEG))
    best = 0.0
    for h, g, q in pushed():
        a, b, _ = pin_step(h, g, mu, 1)
        d, fy, fx = lug_step(h, mu)
        for w in "UL":
            P = (res / a * b + back_torque(w, h) + mu * RS * mass()[w][0]) / d
            best = max(best, rod_need(P * fy + (W if w == "L" else 0.0), P * fx, L[1], mu, Z_HAND, q=q))
    return best


# ═════════════════ 조립 길 ═════════════════
@lru_cache(None)
def assembly_path():
    st, p0, p1 = statics(), (0.0, 0.0, 0.0, 0.0), poses(1)[0]
    lo = (p1[0], HM + 0.0, p1[2], p1[3])
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0=45, s=1.5: max(hits(m.translate((0, 0, float(z))), oth) for z in np.arange(0.0, z0 + 0.01, s))   # noqa: E731
    out, cur = [], [st["뒤판"], st["바닥판"]]
    out.append(("받침판", down(st["받침판"], cur, 20)))
    cur.append(st["받침판"])
    for k in ("위 축 꼬치", "걸쇠 축 꼬치", "아래 축 꼬치"):
        out.append((k, down(st[k], cur, 40)))
        cur.append(st[k])
    m = movers(*p0)
    out.append(("막대(레일 위쪽에서 아래로 밀어 넣음)", max(hits(m["막대"].translate((0, float(y), 0)), cur) for y in np.arange(0.0, 2 * ROD_L + 6.0, 1.5))))
    out.append(("막대 멈춤 꼬치", down(st["막대 멈춤 꼬치"], cur + [m["막대"]], 30)))
    cur.append(st["막대 멈춤 꼬치"])
    m = movers(*lo)
    c2 = cur + [m["막대"]]
    for k, r in (("아래 손잡이", "아래 축 고리"), ("위 손잡이", "위 축 고리")):
        out.append((k, down(m[k], c2, 45)))
        c2.append(m[k])
        out.append((r, down(st[r], c2, 20)))
        c2.append(st[r])
        cur.append(st[r])
    c3 = cur + [m["막대"], m["위 손잡이"], m["아래 손잡이"]]
    out.append(("걸쇠", down(m["걸쇠"], c3, 45)))
    c3.append(m["걸쇠"])
    out.append(("걸쇠 고리", down(st["걸쇠 고리"], c3, 20)))
    c3.append(st["걸쇠 고리"])
    return out


def overhang(m, layer=0.4):
    """서포트 없이 뽑히나: 한 층마다 아래 층 밖으로 나온 폭의 가장 큰 값(mm)과 그 높이"""
    top, best, at, z = m.bounding_box()[5], 0.0, 0.0, 1.5 * layer
    while z < top:
        o = m.slice(z) - m.slice(z - layer).offset(layer * 1.05, mf.JoinType.Round)
        if o.area() > 0.01:
            d = 0.0
            while not o.offset(-(d + 0.1), mf.JoinType.Round).is_empty():
                d += 0.1
            if 2 * d > best:
                best, at = 2 * d, z
        z += layer
    return best, at


def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
rod_make = lru_cache(None)(lambda: _flat(rod_local()))
upper_make = lru_cache(None)(lambda: _flat(handle_u()))
lower_make = lru_cache(None)(lambda: _flat(handle_l()))
catch_make = lru_cache(None)(lambda: _flat(catch_local()))


# ═════════════════ 부품·꼬치·글 ═════════════════
PARTS = [
    dict(file="182-base.stl", label="받침판(기둥과 밸브 상자가 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 납작한 면을 바닥에 놓고 기둥이 위로 서게 뽑아요"),
    dict(file="182-rod.stl", label="피스톤 막대(턱 둘과 손잡이가 한 몸)", count=1, make=rod_make, pose="납작한 뒷면을 바닥에 놓고 뽑아요"),
    dict(file="182-upper.stl", label="위 손잡이(뒷추와 핀이 한 몸)", count=1, make=upper_make, pose="납작한 뒷면을 바닥에 놓고 핀과 추가 위로 서게 뽑아요"),
    dict(file="182-lower.stl", label="아래 손잡이(추와 핀이 한 몸)", count=1, make=lower_make, pose="납작한 뒷면을 바닥에 놓고 핀과 추가 위로 서게 뽑아요"),
    dict(file="182-catch.stl", label="걸쇠(갈고리 둘과 꼬리)", count=1, make=catch_make, pose="납작한 뒷면을 바닥에 놓고 통이 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=SK_G, count=1, use="막대 멈춤(막대의 긴 홈을 지나 뒤판에)", at=[H_G]),
    dict(len=SK_H, count=2, use="위·아래 손잡이의 축", at=[H_U, H_L]),
    dict(len=SK_K, count=1, use="걸쇠의 축", at=[H_C]),
]
RINGS = {2: 3, 4: 0}
BUY = []
CUT_TXT = ", ".join(f"{s_['len']} mm {s_['count']}개" for s_ in SKEWERS)
Q_LIFT = float(np.interp(H_STOP, *lift_table()))            # 턱이 쉬는 손잡이에 닿는 막대 높이
IDLE = STROKE + Q_LIFT                                      # 막대가 끝에서 떠나 턱이 닿을 때까지 헛가는 거리
A_HM, A_HOLD, A_K = HM / DEG, hold_h() / DEG, GMAX / DEG

GUIDE = dict(
    principle="오래된 증기 기관에서 밸브(증기 길을 여닫는 문)를 저절로 바꾸는 장치예요. 왼쪽의 피스톤 막대에는 턱(튀어나온 네모)이 둘 있어요. "
              "막대가 거의 다 올라가면 아래 턱이 아래 손잡이를 들어 올려요. 그러면 손잡이의 핀(짧은 기둥)이 비스듬한 걸쇠의 비탈을 밀어요. "
              "걸쇠가 돌면서 잡고 있던 위 손잡이를 놓고, 아래 손잡이를 잡아요. 놓인 손잡이는 추의 무게로 툭 떨어져 밸브를 열어요. "
              "막대가 내려갈 때는 거꾸로예요. 위 턱이 위 손잡이를 누르고, 걸쇠가 아래 손잡이를 놓아요. 그래서 걸쇠는 언제나 손잡이 하나만 잡아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 두께 2 mm 멈춤 고리(꼬치에 끼워 부품이 빠지지 않게 막는 고리)도 3개 준비해요.",
        f"받침판을 뒤판 앞에 대요. {SK_H} mm 꼬치 2개를 {H_U}과 {H_L} 구멍에, {SK_K} mm 꼬치 1개를 {H_C} 구멍에 꽂아요. 꼬치는 모두 받침판을 지나가요. 뒤판 뒤로 2 mm 나오게 해요.",
        f"피스톤 막대를 받침판의 두 레일(막대를 붙잡는 긴 턱) 사이에 위에서 아래로 밀어 넣어요. 네모난 턱 둘은 오른쪽에, 둥근 손잡이는 앞에 오게 해요. 막대의 긴 홈으로 {H_G} 구멍이 보이면 {SK_G} mm 꼬치 1개를 꽂아요. 뒤판 뒤로 2 mm 나오게 해요. 막대가 스르르 움직이는지 보고 맨 아래로 내려 두어요.",
        f"아래 손잡이를 {H_L} 꼬치에, 위 손잡이를 {H_U} 꼬치에 끼워요. 두 손잡이의 긴 막대는 왼쪽을 보고, 핀은 앞을 봐요. 위 손잡이는 끝을 위 턱 밑에 넣으며 끼워서 왼쪽이 아래로 기울어요. 멈춤 고리를 하나씩 끼우고 종이 세 장쯤 띄워요.",
        f"막대는 맨 아래에 그대로 둬요. 걸쇠를 {H_C} 꼬치에 끼워요. 걸쇠 꼬리의 굽은 홈에 받침판의 기둥이 들어가게 해요. 손잡이의 핀은 저마다 갈고리의 두 갈래 사이에 넣어요. 멈춤 고리를 끼우고 종이 세 장쯤 띄워요.",
        f"막대의 둥근 손잡이를 쥐고 천천히 끝까지 올려요. 아래 턱이 아래 손잡이를 들면 걸쇠가 돌고, 위 손잡이가 툭 떨어져요. 이제 막대를 조금 내려 보세요. 아래 손잡이는 {A_HM - A_HOLD:.0f}도쯤 내려오다가 걸쇠의 턱에 앉아 멈춰요. 입체 그림은 막대를 올리기 바로 전의 모습이에요.",
        f"막대를 끝까지 내려요. {IDLE:.0f} mm쯤은 아무 일도 없어요. 그다음 위 턱이 위 손잡이를 누르고, 아래 손잡이가 툭 떨어져요. 1초에 두 번보다 빠르게 오르내리지는 않아요. 움직이는 동안 손잡이와 막대 사이에 손가락을 넣지 않아요.",
    ],
    ask=["막대가 끝에 거의 다 갔을 때만 밸브가 바뀌어요. 막대의 턱을 더 가까이 붙이면 언제 바뀔까요?",
         "두 손잡이가 한꺼번에 떨어질 수 있을까요? 걸쇠를 손으로 천천히 돌려 보며 찾아보세요. 그때는 막대를 한 번 끝까지 옮기면 다시 하나가 잡혀요."],
    simplify=[
        f"3D 설계는 위 갈고리가 왼쪽에, 아래 갈고리가 오른쪽에 있어요. 여기서는 둘 다 오른쪽에 두고 위아래 거울 모양으로 했어요. 왼쪽에 막대와 손가락 자리가 필요했기 때문이에요. 하나를 잡으면 하나를 놓는 것은 같아요.",
        f"걸쇠는 {A_K:.0f}도 돌아요. 3D 설계는 9도예요. 뽑은 부품에는 틈이 있어서 더 크게 돌아야 확실히 잡고 놓아요.",
        f"손잡이 길이는 {REACH:.0f} mm예요. 3D 설계의 비율로는 57.5 mm예요. 손으로 당겨도 축 꼬치가 부러지지 않게 줄였어요. 손잡이가 도는 각 {A_HM:.0f}도와 막대가 오르내리는 거리 {2 * STROKE:.0f} mm는 3D 설계 그대로예요.",
        f"책에서는 밸브가 막대로 이어져 상자 속에 있어요. 여기서는 손잡이의 다른 팔 끝이 받침판의 구멍을 덮어요. 덮으면 닫힘, 비키면 열림이에요. 앞뒤로 {Z_H[0] - BOX_TOP:.1f} mm쯤 떠 있어서 공기를 진짜로 막지는 못해요.",
        "진짜 기관은 손잡이 하나가 밸브 둘을 움직여요. 그래서 팔 하나에 구멍을 둘씩 두었어요. 위 두 구멍은 위 증기와 아래 배기, 아래 두 구멍은 아래 증기와 위 배기예요. 배기는 쓴 증기를 내보내는 길이에요.",
        "책에도 위 손잡이에 뒷추(뒤쪽 무게)가 있어요. 여기서도 놓인 손잡이가 무게로 떨어져요. 그래서 판을 똑바로 세워야 움직여요. 아래 손잡이는 가벼워서 추를 더 붙였어요.",
        "꼬리 홈 속의 기둥은 걸쇠가 너무 돌지 않게 해요. 걸쇠 뒤의 두꺼운 덩어리는 떨어진 손잡이를 받고, 손가락이 끼는 것도 막아요. 막대는 띠 둘 대신 긴 레일 둘이 붙잡아요. 기둥과 덩어리와 레일은 3D 설계에는 없는 부품이에요.",
        f"세 축은 구멍판에 맞춰 {H_U}, {H_C}, {H_L}로 옮겼어요. 축 사이는 30 mm씩이에요. 3D 설계의 비율로는 31과 33.5 mm예요. 여기서는 손으로 막대를 움직이는데, 진짜 기관에서는 피스톤이 움직여요.",
    ],
    note="다섯 부품 모두 서포트(허공에 뜬 곳을 받치는 기둥)가 필요 없어요. 핀과 기둥에 손 힘이 걸려요. 벽 4겹(바깥 테두리를 네 번 찍는 두께) 이상으로 해요. 채움(속을 채우는 비율)은 다섯 부품을 똑같이 30퍼센트 이상으로 해요. "
         "손잡이가 뻑뻑하면 무게로 떨어지지 않아요. 구멍을 꼬치로 몇 번 문질러 매끈하게 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def _walls():
    out = {}
    for p in PARTS:
        m = p["make"]()
        top, w, z = m.bounding_box()[5], 99.0, 0.25
        while z < top:
            s = K.D.man_slice(m, z)
            if not s.is_empty:
                w = min(w, K.min_wall(s) or 99.0)
            z += 0.5
        out[p["file"]] = w
    return out


JOBS = ("pinch()", "pinch(1, 0.3)", "pinch(1, -0.3)", "pinch(thin=True)", "locks()", "tilt_hits()", "play_runs()")


def run_jobs():
    """오래 걸리는 셈을 다른 파이썬에 나눠 맡김(셈과 범위는 그대로, n168 처럼)"""
    env = {**os.environ, "PYTHONIOENCODING": "utf-8", "OPENBLAS_NUM_THREADS": "1", "MM507_SKEWER": f"{K.SKEWER_D:g}"}
    procs = [subprocess.Popen([sys.executable, os.path.abspath(__file__), "--job", j], stdout=subprocess.PIPE, env=env) for j in JOBS]
    raw = [q.communicate()[0] for q in procs]
    if any(q.returncode for q in procs):
        raise RuntimeError("나눠 맡긴 셈이 멈춤")
    return {j: pickle.loads(b) for j, b in zip(JOBS, raw)}


def check():
    rows, job = [], run_jobs()
    holes = (H_U, H_C, H_L, H_G)
    ext = [m.bounding_box() for p in poses(10) for m in movers(*p[:4]).values()] + [base_asm().bounding_box()]
    bx = (min(b[0] for b in ext), max(b[3] for b in ext), min(b[1] for b in ext), max(b[4] for b in ext))
    up = bx[3] - K.BOARD_Y[1]
    rows.append(K.row("자리: 꼬치가 뒤판 구멍에, 움직이는 내내 바닥판 위이고 좌우로 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in holes) and bx[0] >= K.BOARD_X[0] and bx[1] <= K.BOARD_X[1] and bx[2] >= K.BASE_TOP + 5 and bx[3] <= K.BOARD_Y[1],
                      f"{'·'.join(holes)}. 가로 {bx[0]:.1f}~{bx[1]:.1f}, 세로 {bx[2]:.1f}~{bx[3]:.1f} mm. 막대는 맨 위에서도 뒤판 위 끝보다 {-up:.1f} mm 아래"))
    c, stuck = cycle()
    n = len(c) // 4
    e = [c[n * k - 1] for k in (1, 2, 3, 4)]
    ok = stuck is None and all((x[2] > 0.38 and x[1] < 0.02) if k % 2 == 0 else (x[1] > 0.38 and x[2] < 0.02) for k, x in enumerate(e))
    rows.append(K.row("한 번에 손잡이 하나만 잡고 다른 하나를 놓음(걸쇠와 핀 윤곽을 0.25 mm 씩 굴려 두 번 오르내림)", ok and f"{A_HM - A_HOLD:.0f}도쯤" in GUIDE["steps"][5] and f"{IDLE:.0f} mm쯤" in GUIDE["steps"][6],
                      f"막대 끝마다 (위 손잡이, 아래 손잡이) 각: " + ", ".join(f"({x[1] / DEG:.1f}, {x[2] / DEG:.1f})" for x in e) + f"도. 3D 설계의 가장 큰 각은 22.9도. 턱이 떠나면 {A_HOLD:.1f}도에 앉음. 턱이 닿기 전에 막대가 헛가는 거리 {IDLE:.1f} mm. 걸쇠가 도는 각 {A_K:.1f}도"))
    np_, bad = job["play_runs()"]
    rows.append(K.row("틈이 어느 쪽으로 몰려도 제대로 잡고 놓음", not bad, f"핀이 네 방향으로 {2 * CLR:g} mm 비켜나고 막대가 끝에서 {2 * CLR:g} mm 덜 가는 {np_}가지, 두 번씩 오르내림. 안 된 것 {len(bad)}가지"))
    va = valves()
    rows.append(K.row("밸브: 걸리면 팔이 두 구멍을 다 덮고, 떨어지면 다 열림", min(v[0] for v in va.values()) > 0.2 and min(v[1] for v in va.values()) > 0.05, "; ".join(f"{k} 손잡이 덮임 {a:.2f}, 비킴 {b:.2f} mm" for k, (a, b) in va.items()) + f". 팔과 상자 앞뒤 틈 {Z_H[0] - BOX_TOP:.1f} mm"))
    w1, n1 = (0.0, ""), 0
    for p in poses(6) + sorted(poses(), key=lambda p: abs(p[0]) - 20)[-4:]:
        w1, n1 = max(w1, overlaps(all_solids(p[:4]))), n1 + 1
    rows.append(K.row("실제 입체끼리 겹침 0(한 번 오르내림)", w1[0] <= TOL_V, f"{n1}자세 모든 부품·꼬치·고리·뒤판·바닥판 쌍 겹침 최대 {w1[0]:.4f} 세제곱 mm {w1[1]}"))
    th, lg = job["tilt_hits()"], layer_gaps()
    rows.append(K.row("구멍 틈만큼 기울어도 이웃에 안 닿음(여덟 방향)", min(v[0] for v in th.values()) >= 0.3 and min(lg.values()) >= 0.2,
                      "; ".join(f"{k} {TILT[k] / DEG:.2f}도 기울 때 {w} {g:.2f} mm" for k, (g, w) in th.items()) + ". 둘 다 나쁘게 기울 때 층 사이 남는 틈: " + ", ".join(f"{k} {v:.2f}" for k, v in lg.items())))
    ho = holds()
    rows.append(K.row("손으로 당겨도 안 빠짐: 모양이 막음(입체를 0.05씩 옮겨 봄)", all(v > 0.3 and (x < 1.0 or "막대를" in k) for k, (x, v) in ho.items()), "; ".join(f"{k} {x:.2f} mm 가서 닿고 {v:.1f} 세제곱 mm 걸림" for k, (x, v) in ho.items())))
    lk = job["locks()"]
    rows.append(K.row(f"안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상(막대·안내·턱·축·핀·비탈 모두 같은 마찰)", min(lk.values()) >= LOCK_NEED, "손가락이 막대 손잡이를 밀 때 " + ", ".join(f"{k} {v:.2f}" for k, v in lk.items()) + f". 핀이 비탈을 미는 동안 반대쪽 틈 {slot_gap():.2f} mm(양쪽에 끼지 않음)"))
    sh = {mu: slow_hand(mu) for mu in (0.2, 0.3, 0.5)}
    rows.append(K.row("손 10 뉴턴 안에서 천천히 움직임", max(sh.values()) < HAND / 2, "막대와 손잡이 무게를 들고 걸쇠를 돌릴 때 " + ", ".join(f"마찰 {mu:g} 에서 {v:.2f}" for mu, v in sh.items()) + " 뉴턴"))
    fr = {mu: min((fall_ratio(mu, f) for f in FILLS), key=lambda v: v[0]) for mu in (0.2, 0.3, 0.5, 0.77)}
    by = {f: fall_ratio(0.5, f)[0] for f in FILLS}
    rows.append(K.row("놓인 손잡이가 무게로 끝까지 떨어짐: 여유 5배(마찰 0.5)·1.1배(0.77) 이상", fr[0.5][0] >= 5.0 and fr[0.77][0] >= 1.1, "떨어지며 걸쇠를 마저 돌리는 길의 모든 자리에서 무게의 돌림힘 나누기 마찰: " + ", ".join(f"{mu:g} 에서 {v[0]:.1f}배" for mu, v in fr.items()) + ". 벽 4겹에 속을 덜 채워도(마찰 0.5): " + ", ".join(f"{f * 100:.0f}퍼센트 {v:.1f}배" for f, v in by.items()) + ". 책도 뒷추 무게로 떨어짐"))
    hr = {k: min((hold_ratio(f)[k] for f in FILLS), key=lambda v: v[0] - 1.5 * v[1]) for k in "UL"}
    rows.append(K.row("걸린 손잡이는 마찰이 하나도 없어도 저절로 안 풀림", all(a > 1.5 * b and a > 0 for a, b in hr.values()), "; ".join(f"{dict(U='위', L='아래')[k]} 손잡이 무게가 기운 턱에서 걸쇠를 잡는 쪽으로 미는 돌림힘 {a:.3f}, 걸쇠 무게가 풀려는 돌림힘 {b:.3f} 뉴턴밀리미터" for k, (a, b) in hr.items())))
    tf, ta, rise, stay = fast()
    rows.append(K.row("1초에 두 번 오르내려도 됨", tf < ta / 2 and stay > 1.1 and "두 번보다" in GUIDE["steps"][6], f"손잡이가 떨어지는 데 {tf:.0f}, 턱이 다시 올 때까지 {ta:.0f} 밀리초. 턱에 맞은 손잡이가 앞서 튀는 각 {rise / DEG:.0f}도(그래도 턱이 뒤따라와 끝까지 밂). 막대가 끝에서 느려질 때 무게가 손잡이를 턱에 붙여 두는 힘은 필요한 것의 {stay:.1f}배라 끝을 넘어 튀지 않음"))
    (F, T, at, _), sr = pin_forces(), stress_rows()
    rows.append(K.row(f"부러지지 않음: 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(s <= l_ for _, s, l_ in sr),
                      f"손 10 뉴턴으로 손잡이 끝·막대·걸쇠 끝·추 끝을 밀거나 당기고 다른 쪽은 꼼짝 않게 붙잡은 경우, 마찰 0·0.2·0.3·0.5. 핀이 받는 힘 최대 {F:.1f} 뉴턴({at}). " + "; ".join(f"{n_} {s:.1f}(한계 {l_:.1f})" for n_, s, l_ in sr)))
    rl = ring_loads()
    rows.append(K.row(f"멈춤 고리: 받는 힘 {PEG_PULL / 1.1:.1f} 뉴턴 아래, 가장자리만 지렛대로 밀지 않음(n169 의 셈)", all(v[0] <= PEG_PULL / 1.1 for v in rl.values()), "앞으로 10 뉴턴 당길 때 " + ", ".join(f"{k} 고리 {v[0]:.1f} 뉴턴(긴 구멍이 꼬치에 걸리는 각 {v[1] / DEG:.1f}도, 고리 가장자리가 물리는 각 {v[2] / DEG:.1f}도)" for k, v in rl.items()) + f". 막대는 고리 없이 레일의 턱이 막음(손 10 뉴턴에 레일 한 끝의 턱이 {rail_loads()[1]:.1f}, 옆면이 {rail_loads()[0]:.1f} 뉴턴)"))
    ap_ = anchor_pull()
    rows.append(K.row(f"꼬치가 안 뽑힘: 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f}" for k, v in ap_.items()) + " 뉴턴. 손 10 뉴턴은 26방향"))
    fd, fw = finger_gap()
    tips = {"손잡이 축": (SK_BACK + SK_H, RH_Z + 2), "걸쇠 축": (SK_BACK + SK_K, RK_Z + 2)}
    rows.append(K.row(f"막대 손잡이(막대와 한 몸): 끝 {TIP:g} mm 이내, 손가락이 다른 것과 {FING_NEED:.1f} mm 이상", max(Z_TIP, WT_TOP_L, WT_TOP_U) <= TIP and fd >= FING_NEED, f"지름 {2 * PEG_R:g}, 막대 앞으로 {Z_TIP - Z_R[1]:.0f}, 끝 {Z_TIP:.1f}, 막대와 그 뒤에 가린 것 말고 가장 가까운 것 {fw} {fd:.1f} mm(한 번 오르내리는 내내)"))
    pn, cov = job["pinch()"]
    top = sorted(pn.items(), key=lambda x: -x[1]["F"])
    gr = {g: max((v["F"], k, v["ang"]) for k, v in job[f"pinch(1, {g:g})"][0].items()) for g in (0.3, -0.3)}
    tk, tv = max(job["pinch(thin=True)"][0].items(), key=lambda x: x[1]["F"])
    ov = [v[5] for v in cov if v[0] > PINCH_LIM]
    cm = max(cov, key=lambda v: v[0]) if cov else (0.0, 0.0, "", "", [])
    rows.append(K.row(f"손가락 끼임(공통 셈 pinch_ref): 지름 16 손가락이 들어갔다가 12 mm 로 닫힐 때 누르는 힘 {PINCH_LIM:.1f} 뉴턴 아래", all(v["F"] < PINCH_LIM for v in pn.values()) and all(v[0] < PINCH_LIM for v in gr.values()),
                      f"끼는 짝 {len(pn)}가지. 가장 센 것: " + ", ".join(f"{a}와 {b} {v['F']:.1f}(벌어진 각 {v['ang']:.0f}도)" for (a, b), v in top[:5]) + " 뉴턴. 모든 윤곽을 0.3 mm 부풀리면 " + ", 깎으면 ".join(f"{v[0]:.1f}({v[1][0]}와 {v[1][1]})" for v in gr.values())
                      + f" 뉴턴. 다른 몸이 먼저 막아 그 짝에서만 센 자리 {len(cov)}곳(그 가운데 가장 큰 값 {cm[0]:.1f} 뉴턴, {cm[2]}와 {cm[3]}, 막은 것 {'·'.join(cm[4])}). 그 가운데 한도를 넘는 {len(ov)}곳: 눌리는 내내 90도 이하 {sum(w is not None and w <= OPEN_MAX for w in ov)}, 도중에 90도를 넘음 {sum(w is not None and w > OPEN_MAX for w in ov)}, 지름 16 이 들어간 적 없음 {sum(w is None for w in ov)}. 참고(판정에 안 넣음), 가는 손가락 지름 10 이 7.5 까지: {tv['F']:.1f} 뉴턴({tk[0]}와 {tk[1]}, 벌어진 각 {tv['ang']:.0f}도)"))
    ap = assembly_path()
    w = max(v for _, v in ap)
    rows.append(K.row("조립 순서대로 끼울 때 걸리는 데 없음", w <= TOL_V, ", ".join(n_ for n_, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm"))
    wl = _walls()
    rows.append(K.row(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면, 막힌 구멍 없음)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{p['label'].split('(')[0]} {wl[p['file']]:.2f}" for p in PARTS)))
    ok = all(a <= TIP and a - b >= 4.0 for a, b in tips.values()) and all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0
    rows.append(K.row("꼬치 길이 5 mm 단위·15 이상, 고리 앞으로 4 mm 넘게 나옴", ok, f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 {a - b:.1f} mm" for k, (a, b) in tips.items())))
    msgs, ok = [], True
    for p in PARTS:
        m = p["make"]()
        b, tm = m.bounding_box(), K.to_mesh(m)
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        oh = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        wt_ = _watertight(m)
        ok = ok and wt_ and oh < 1.0 and overhang(m)[0] < 0.5 and max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 and len(m.decompose()) == 1
        msgs.append(f"{p['label'].split('(')[0]} {b[3] - b[0]:.0f}, {b[4] - b[1]:.0f}, 높이 {b[5]:.1f}(뜬 면 {oh:.2f})" + ("" if wt_ else " 물샘"))
    rows.append(K.row("출력: 물샐틈없음, 한 덩어리, 45도 넘게 뜬 면 없음, 출력판 안", ok, "; ".join(msgs)))
    cut = sorted((int(a), int(b)) for a, b in re.findall(r"(\d+) mm (\d+)개", GUIDE["steps"][0]))
    used = {}
    for t_ in GUIDE["steps"][1:]:
        for a, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(a)] = used.get(int(a), 0) + int(b)
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [q["use"] for q in SKEWERS]
    sym = ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "MPa")
    bad = [q for q in sym if any(q in t_ for t_ in texts + [r[0] + r[2] for r in rows])] + [q for q in ("뉴턴", "파스칼", "단위") if any(q in t_ for t_ in texts)]
    ok = not bad and cut == sorted((q["len"], q["count"]) for q in SKEWERS) and used == {q["len"]: q["count"] for q in SKEWERS} and 5 <= len(GUIDE["steps"]) <= 9 and all(h in GUIDE["steps"][1] for h in holes[:3]) and H_G in GUIDE["steps"][2] and f"{sum(RINGS.values())}개 준비" in GUIDE["steps"][0]
    rows.append(K.row("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
SKC, RGC = ("#c8a165", "#6b4f2a"), ("#dbe3ec", "#64748b")
COL = {"받침판": ("#fde3c4", "#b45309"), "막대": ("#cbd5e1", "#475569"), "위 손잡이": ("#93c5fd", "#1e40af"), "아래 손잡이": ("#fca5a5", "#991b1b"), "걸쇠": ("#fde047", "#a16207")}
ORDER = ("받침판", "막대", "막대 멈춤 꼬치", "위 손잡이", "아래 손잡이", "걸쇠", "위 축 고리", "아래 축 고리", "걸쇠 고리", "위 축 꼬치", "아래 축 꼬치", "걸쇠 축 꼬치")


def front(m):
    return K.D.man_plan(m)


def side(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


def _col(k):
    return RGC if "고리" in k else COL.get(k, SKC)


def _paint_front(f, p):
    d = all_solids(p[:4])
    for k in ORDER:
        f.path(front(d[k]), *_col(k), 0.9, 0.8 if k in ("걸쇠", "막대") else 0.95)
        if k == "받침판":
            for v in valve_holes().values():
                for c in v:
                    f.path(circ(VALVE_D / 2, c), "#334155", "#0f172a", 0.8)
        if k == "막대":
            for g in rail_tops():
                f.path(g, *COL["받침판"], 0.9, 0.95)
            for u in (False, True):
                f.path(affinity.translate(lug_plan(u), 0.0, p[0]), "#94a3b8", "#334155", 0.9)
            f.path(circ(PEG_R, (PEG[0], PEG_Y + p[0])), "#94a3b8", "#334155", 0.9)
    for c, r, s in ((U, p[1], -1), (L, -p[2], 1)):
        f.path(_pl2(circ(RP, (PIN0[0], s * PIN0[1])), r, c), "none", "#111827", 1.0, 1.0, dash="3 2")


def cycle_chart(f, x0, y0, w, h, ps):
    """막대 높이(위)와 두 손잡이 각(아래)을 한 번 오르내리는 동안 그린 표"""
    n, mid = len(ps), y0 + h * 0.5
    xs = lambda i: x0 + 6 + i / (n - 1) * (w - 12)   # noqa: E731
    for a, b in ((y0, mid - 6), (mid + 6, y0 + h)):
        f.raw(f'<rect x="{x0}" y="{a:.1f}" width="{w}" height="{b - a:.1f}" fill="#f8fafc" stroke="#cbd5e1"/>')

    def line(v, lo, hi, a, b, col):
        pts = " ".join(f"{xs(i):.1f},{b - 8 - (x - lo) / (hi - lo) * (b - a - 30):.1f}" for i, x in enumerate(v))
        f.raw(f'<polyline points="{pts}" fill="none" stroke="{col}" stroke-width="2"/>')
    line([p[0] for p in ps], -STROKE, STROKE, y0, mid - 6, "#475569")
    line([p[1] for p in ps], 0.0, HM, mid + 6, y0 + h, "#1d4ed8")
    line([p[2] for p in ps], 0.0, HM, mid + 6, y0 + h, "#b91c1c")
    f.text(x0 + 6, y0 + 15, "막대 높이", "s", "start", px=True)
    f.text(x0 + 6, mid + 21, "손잡이가 걸리거나 떨어진 각(파랑 = 위, 빨강 = 아래)", "s", "start", px=True)


def draw_assembly():
    ps = poses()
    f = K.Fig(1240, 776)
    f.text(20, 28, f"{NO:03d} {NAME} — 막대가 맨 아래일 때(왼쪽), 맨 위일 때(가운데), 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "회색 = 피스톤 막대, 파랑 = 위 손잡이, 빨강 = 아래 손잡이, 노랑 = 걸쇠, 검은 점선 = 핀, 검은 동그라미 = 밸브 구멍. 파란 글자 = 꼬치 구멍", "s", "start", px=True)
    lo, hi = ps[0], ps[len(ps) // 2 - 1]
    for x0, p, ttl in ((235, lo, "막대가 맨 아래: 걸쇠가 위 손잡이를 잡아요"), (665, hi, "막대가 맨 위: 걸쇠가 아래 손잡이를 잡아요")):
        f.text(x0, 78, ttl, "t", "middle", px=True)
        f.at(x0 + 20, 600, 2.55)
        f.board(cols=("C", "O"), rows=(1, 17))
        f.path(box(-88, 0, 70, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
        _paint_front(f, p)
        for h in (H_U, H_C, H_L, H_G):
            f.skewer_end(*K.hole(h), h, dy=6)
        f.label(PEG[0], PEG_Y + p[0], -72, 169, "막대 손잡이", "start")
        f.label(LUG_X[0] + 4, LUG_U + p[0] + 4, -8, 152, "위 턱", "start")
        f.label(LUG_X[0] + 4, LUG_L + p[0] - 4, -8, 14, "아래 턱", "start")
        f.label(27, U[1] - 8, 38, 98, "뒷추", "start")
        f.label(18, C[1] - 2, 38, 78, "걸쇠", "start")
        f.label(-10, L[1] - 6, 30, 38, "아래 손잡이", "start")
        f.label(6, U[1] + 2, 12, 134, "위 손잡이", "start")
    f.text(1050, 78, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "middle", px=True)
    f.at(985, 600, 2.55)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 64, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    d = all_solids(hi[:4])
    for k in ORDER:
        f.path(side(d[k]), *_col(k), 0.9, 0.7)
    f.label(Z_TIP - 2, PEG_Y + hi[0], 58, 134, "막대 손잡이", "start")
    f.label(44, U[1] - 5, 58, 106, "뒷추", "start")
    f.label(28, C[1], 58, 80, "걸쇠", "start")
    f.label(44, L[1] - 10, 58, 44, "아래 손잡이의 추", "start")
    f.label(7, 60, 44, 24, "피스톤 막대", "start")
    cycle_chart(f, 60, 632, 760, 128, ps)
    f.text(850, 660, "막대가 한 번 올라갔다 내려오는 동안이에요.", "s", "start", px=True)
    f.text(850, 680, "하나가 들려 걸리면 다른 하나가 툭 떨어져요.", "s", "start", px=True)
    f.text(850, 700, "걸린 뒤 조금 내려와 턱에 앉아요.", "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 700)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 2.7

    def put(m, cx, cy, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 1.3, b[5] - 0.2, 2.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate(lines):
            g.text(cx, cy + hh * s + 42 + 15 * i, tx, "s", "middle", px=True)
    hgt = lambda m: f"{m.bounding_box()[5]:.1f}"   # noqa: E731
    put(base_make(), 190, 260, "받침판", [f"세로 {base_make().bounding_box()[4] * 2:.0f}, 두께 {Z_BASE:g}, 기둥까지 높이 {hgt(base_make())}", "꼬치 구멍 넷, 밸브 구멍 넷"])
    put(rod_make(), 480, 260, "피스톤 막대", [f"길이 {rod_make().bounding_box()[4] * 2:.0f}, 두께 {Z_R[1] - Z_R[0]:g}", "긴 홈 하나, 턱 둘"])
    put(upper_make(), 760, 170, "위 손잡이", [f"축에서 끝까지 {REACH:g}, 핀 지름 {2 * RP:g}", f"뒷추 높이 {hgt(upper_make())}"])
    put(lower_make(), 1020, 170, "아래 손잡이", [f"축에서 끝까지 {REACH:g}, 핀 지름 {2 * RP:g}", f"추 높이 {hgt(lower_make())}"])
    put(catch_make(), 890, 460, "걸쇠", [f"두께 {Z_K[1] - Z_K[0]:g}, 통 높이 {hgt(catch_make())}", "갈고리 둘은 같은 모양의 거울"])
    ring = sum(RINGS.values())
    K.notes(g, 640, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   두께 2 mm 멈춤 고리 {ring}개.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def _stage():
    """조립할 때의 자세들: 막대가 가운데(걸쇠 없음), 맨 아래, 맨 위"""
    ps = poses()
    return (0.0, H_STOP, H_STOP, 0.0), ps[0][:4], ps[len(ps) // 2 - 1][:4]


def draw_steps():
    T = GUIDE["steps"]
    a, b, c = ({k: front(m) for k, m in all_solids(p).items()} for p in _stage())
    for d, p in zip((a, b, c), _stage()):                     # 막대 손잡이의 둥근 테두리
        d["손잡이 통"] = circ(PEG_R, (PEG[0], PEG_Y + p[0]))
    ax, gd = [H_U, H_C, H_L], [H_G]
    hr = ["위 축 고리", "아래 축 고리"]
    rail = rail_tops()
    g = lambda d, *k: [d[x] for x in k]   # noqa: E731
    po = [circ(POST_R, p) for p in posts()]                  # 걸쇠 꼬리 홈에 들어가는 기둥
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[a["받침판"]] + rail + po, sk=ax),
        dict(cap=T[2], new=g(b, "막대", "손잡이 통"), old=[a["받침판"]] + rail + po, sk_old=ax, sk=gd, arrows=[(-78.4, 150, -78.4, 118)]),
        dict(cap=T[3], new=g(b, "아래 손잡이", "위 손잡이", *hr), old=g(b, "받침판", "막대", "손잡이 통") + rail + po, sk_old=[H_C],
             stack=[("뒤판", 6.0, "board"), ("받침판 기둥", BOSS_H, "old"), ("틈", Z_H[0] - BOSS_H, "gap"), ("손잡이 통", HUB_TOP - Z_H[0], "new"), ("틈", 0.3, "gap"), ("고리", 2.0, "ring")], stack_title="손잡이 축 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[4], new=g(b, "걸쇠", "걸쇠 고리"), old=g(b, "받침판", "막대", "손잡이 통") + rail + po + g(b, "아래 손잡이", "위 손잡이", *hr),
             stack=[("뒤판", 6.0, "board"), ("받침판 기둥", BOSS_K, "old"), ("틈", 0.3, "gap"), ("걸쇠 통", HUBK_TOP - Z_K[0], "new"), ("틈", 0.3, "gap"), ("고리", 2.0, "ring")], stack_title="걸쇠 축 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[5], new=g(c, "아래 손잡이", "걸쇠"), old=g(c, "받침판", "막대", "손잡이 통") + rail + g(c, "위 손잡이", *hr, "걸쇠 고리"), arrows=[(-78.4, 84, -78.4, 116)]),
        dict(cap=T[6], new=g(b, "위 손잡이", "걸쇠"), old=g(b, "받침판", "막대", "손잡이 통") + rail + g(b, "아래 손잡이", *hr, "걸쇠 고리"), arrows=[(-78.4, 116, -78.4, 84)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("C", "O"), rows=(1, 17), per_row=4, pw=300,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, st, m = GUIDE["steps"], statics(), movers(*_stage()[1])
    pr = lambda f_, s: dict(kind="print", file=f"182-{f_}.stl", solid=s)   # noqa: E731
    sk = lambda n, at, k: dict(kind="skewer", len=n, at=at, solid=k)   # noqa: E731
    rg = lambda at, k: dict(kind="ring", t=2, at=at, solid=st[k])   # noqa: E731
    return dict(turn=0, view=dict(az=-32, el=16, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), sk(SK_H, H_U, st["위 축 꼬치"]), sk(SK_H, H_L, st["아래 축 꼬치"]), sk(SK_K, H_C, st["걸쇠 축 꼬치"])]),
        dict(text=T[2], add=[pr("rod", m["막대"]), sk(SK_G, H_G, st["막대 멈춤 꼬치"])]),
        dict(text=T[3], add=[pr("lower", m["아래 손잡이"]), pr("upper", m["위 손잡이"]), rg(H_L, "아래 축 고리"), rg(H_U, "위 축 고리")]),
        dict(text=T[4], add=[pr("catch", m["걸쇠"]), rg(H_C, "걸쇠 고리")]),
        dict(text=T[5], add=[]),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__" and sys.argv[1:2] == ["--job"]:
    sys.stdout.buffer.write(pickle.dumps(eval(sys.argv[2])))
