# 203 굽은 홈 팔의 진동 — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m203.ts, 키트 src/mm507/kit/k203.ts(K203·pose203), 설계표 docs/mm507-sheets/203.md.
# 원문: A regular vibrating movement of the curved slotted arm gives a variable vibration to the straight arm.
#   굽은 홈 팔을 고르게 흔들면, 홈 속 핀이 끌려가 곧은 팔이 빨랐다 느렸다 하며 흔들린다.
#
# 원본(모델 × 50 mm)과 같은 것: 동력은 굽은 홈 팔(왕복 흔들림 -70~+10도), 곧은 팔이 따라감, 굽은 홈(직선·호·직선)과 J 꼴 윤곽, 두 축의 자리 관계, 곧은 팔 길이, 홈 폭 8.6, 앞뒤 차례(곧은 팔이 뒤).
# 원본과 다르게 한 것(까닭은 GUIDE.simplify): 전체를 오른쪽 12·위로 20.5 옮김, 손잡이를 축에서 25 -> 40, 핀 지름 8 -> 8.2(덜 헛돌게), 굽은 팔 둘레를 3 넓히고 두 팔을 두껍게, 핀 앞 고리 대신 핀과 한 몸인 머리와 홈의 넓은 자리(열쇠 구멍), 너트 대신 굴대의 귀, 멈춤 꼬치와 호 홈.
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z -6~0). 각은 반시계 +.
# 앞뒤(z) 쌓기: 받침판 0~7(받침 꼬치 끝도 7) · 곧은 팔 7.4~14.4(가운데 통 ~21) · 굽은 팔 판 14.9~21.9(가운데 통은 뒤로 7.4 까지, 손잡이 통 9.6~) · 핀 머리 ~25.4 · 굴대 귀 끝 26.2 · 멈춤 꼬치 끝 27 · 손잡이 꼬치 끝 51
# 앞으로 안 빠지게: 두 팔 모두 굴대 끝의 귀 둘에 돌려 걸고, 멈춤 꼬치(굽은 팔의 호 홈 속)와 핀이 끼우는 각으로 못 돌아가게 막음. 꽂아 둔 꼬치 말고는 조이는 것이 없음.
import io
import itertools
import math
import os
import re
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

NO = 203
NAME = "굽은 홈 팔의 진동"
MODEL = "m203"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k203.ts K203) ═════════════════
SC = 50.0                                          # mm / 단위
M_O1, M_O2, M_LS = (-1.16, 1.11), (1.36, 2.39), 2.2318
M_RHO, M_HW, M_U1 = 0.61, 0.086, 0.59
M_U2 = M_U1 + M_RHO * math.pi / 2
M_U3 = M_U2 + 0.49
T_LO, T_HI = -70.0, 10.0                           # 굽은 팔이 흔들리는 각(가운데 -30도, 진폭 40도)
SHIFT = (12.0, 20.5)                               # 전체를 옮긴 거리: 곧은 팔 축이 구멍 S13 에 옴
O1 = (M_O1[0] * SC + SHIFT[0], M_O1[1] * SC + SHIFT[1])      # (-46, 76)
O2 = (M_O2[0] * SC + SHIFT[0], M_O2[1] * SC + SHIFT[1])      # (80, 140)
LS = M_LS * SC                                     # 111.59
HW = M_HW * SC                                     # 홈 반폭 4.3

# ═════════════════ 앞뒤(z) ═════════════════
Z_BASE = 7.0                                       # 받침 꼬치(15 mm)의 앞 끝과 꼭 같은 높이: 튀어나온 꼬치가 없어 닫히는 틈이 안 생김
A0, A1, AHUB = 7.4, 14.4, 21.0                     # 곧은 팔, 가운데 통 끝
J0, J1, JB = 14.9, 21.9, 7.4                       # 굽은 팔 판, 가운데 통 뒷면
PIN_Z, PIN_TOP = 22.4, 25.4                        # 핀 곧은 데 끝(여기부터 머리), 머리 끝
HS, HB = 11.0, 9.6                                  # 손잡이 꼬치가 앉는 턱, 손잡이 통 뒷면
SK_HAN, SK_STOP, SK_AN, SK_BACK = 40, 35, 15, -8.0
STOP_Z = 10.0                                      # 멈춤 꼬치는 이 높이 아래에서만 닿음
TIP = 60.0

# ═════════════════ 치수 ═════════════════
CLR = 0.2
SH_R = 6.3                                         # 두 굴대 반지름
RB = SH_R + CLR
EAR_OUT, EAR_W, EAR_T, KEY_ALLOW, CONE = 1.6, 6.0, 2.0, 0.35, 50.0
EAR_GAP = 0.4
PIN_R, HEAD_R, KEYH = 4.1, 6.0, 6.4                # 핀(원본 4.0: 헛도는 양을 줄이려고 0.1 굵게, 틈은 굴대와 같은 한쪽 0.2), 머리, 홈의 넓은 자리
U_KEY = 1.78                                       # 넓은 자리(홈 길이 자리): 굽은 팔 -105도에서만 핀이 여기 옴
CR, HB_R, HARM = 40.0, 6.6, 5.0                    # 손잡이 자리, 손잡이 통 반지름, 손잡이 팔 반폭
GROW = 3.0                                         # 굽은 팔 둘레를 고르게 넓힌 양(홈 벽 6.2 -> 9.2)
DISC = 20.6                                        # 가운데 통 반지름(바깥 윤곽 안에서만)
PAD, PAD_H = 11.0, 0.4                              # 가운데 통 뒷면에서 받침판에 닿는 고리 반지름(그 바깥은 0.4 물러남: 눌러도 마찰이 축 가까이서 생김)
HUB2, AW0, AW1, EYE = 14.0, 6.0, 5.0, 7.5          # 곧은 팔 통, 반폭(축 쪽·핀 쪽), 끝 눈
H_STOP = "F8"
SS = K.hole(H_STOP)
H_PEG = ("E9", "O9", "Q14")
STOP_R = math.dist(SS, O1)
STOP_A = math.degrees(math.atan2(SS[1] - O1[1], SS[0] - O1[0]))
ARC_HW, ARC_OPEN = K.SKEWER_D / 2 + 0.35, 0.8       # 호 홈 반폭(폭 6 아래: 가는 손끝도 못 들어감), 앞쪽에서 두 끝만 길이로 더 늘린 양
OVER = 0.3                                         # 원본 범위보다 더 가는 각(도)
KEY2, E2 = 100.0, 100.0                            # 곧은 팔을 끼우는 각, 귀가 나온 쪽
E1 = -70.0                                         # 굽은 팔 굴대의 귀가 나온 쪽

HAND, HOLD, PEG_PULL = 10.0, 50.0, 15.0
LIM_X, LIM_P, LIM_SK = 10.0 / 1.1, 15.0 / 1.1, 35.0 / 1.1
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0 * 1.1
PINCH_LIM = 140.0 / 4 / 1.1
LOCK_NEED = 0.77
TOL_V = 0.01
RHO = 1.24e-3
G9 = 9.81e-3                                       # 그램 -> 뉴턴
Z_TIP = HS + SK_HAN
Z_HAND, Z_NEAR = Z_TIP - FING_L / 2, J1 + FING_NEED + FING_L / 2


# ═════════════════ 기구(kit/k203.ts pose203 과 같은 식) ═════════════════
def slot_pt(u):
    """홈 가운데 줄 위의 점(굽은 팔 자리 0도, 축에서 잰 mm). u 는 오른쪽 끝에서 잰 길이(모델 단위)"""
    if u <= M_U1:
        x, y = -0.47 - u, 2.30
    elif u <= M_U2:
        a = math.pi / 2 + (u - M_U1) / M_RHO
        x, y = -1.06 + M_RHO * math.cos(a), 1.69 + M_RHO * math.sin(a)
    else:
        x, y = -1.67, 1.69 - (u - M_U2)
    return (x - M_O1[0]) * SC, (y - M_O1[1]) * SC


def slot_dir(u):
    """홈 가운데 줄의 방향(u 가 커지는 쪽, 굽은 팔 자리)"""
    a = 0.0 if u <= M_U1 else min((u - M_U1) / M_RHO, math.pi / 2)
    return -math.cos(a), -math.sin(a)


def rot(p, a):
    c, s = math.cos(a), math.sin(a)
    return c * p[0] - s * p[1], s * p[0] + c * p[1]


def pin_at(u, th):
    q = rot(slot_pt(u), th * DEG)
    return O1[0] + q[0], O1[1] + q[1]


@lru_cache(None)
def pose(th):
    """굽은 팔 각 th(도) -> 핀이 홈 안에서 곧은 팔 끝이 그리는 원 위에 놓이는 자리"""
    f = lambda u: math.dist(pin_at(u, th), O2) - LS   # noqa: E731
    lo, hi, us = 0.0, U_KEY, np.linspace(0.0, U_KEY + 1e-9, 61)
    v = [f(u) for u in us]
    k = next(i for i in range(60) if v[i] * v[i + 1] <= 0)
    lo, hi = us[k], us[k + 1]
    for _ in range(50):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) * v[k] > 0 else (lo, m)
    p = pin_at(hi, th)
    return dict(th=th, u=hi, P=p, th2=math.degrees(math.atan2(p[1] - O2[1], p[0] - O2[0])) % 360)


def ratio(th, e=0.01):
    """곧은 팔 빠르기 나누기 굽은 팔 빠르기(부호: 반대 방향이면 빼기)"""
    return (pose(th + e)["th2"] - pose(th - e)["th2"]) / (2 * e)


@lru_cache(None)
def key_theta():
    """핀이 홈의 넓은 자리에 오는 굽은 팔 각(도): 끼우는 각"""
    lo, hi = -118.0, T_LO
    f = lambda th: math.dist(pin_at(U_KEY, th), O2) - LS   # noqa: E731
    for _ in range(60):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if f(m) * f(T_LO) < 0 else (lo, m)
    return (lo + hi) / 2


KEY1 = key_theta()
END_LO, END_HI = T_LO - OVER, T_HI + OVER


def sweep(n=41):
    return [pose(float(a)) for a in np.linspace(END_LO, END_HI, n)]


@lru_cache(None)
def kin_stats():
    ts = [pose(float(a)) for a in np.arange(T_LO, T_HI + 0.01, 0.5)]
    r = [abs(ratio(t["th"])) for t in ts]
    i = int(np.argmin(r))
    return dict(lo=min(t["th2"] for t in ts), hi=max(t["th2"] for t in ts), rmin=min(r), rmax=max(r), slow=ts[i]["th"], ulo=min(t["u"] for t in ts), uhi=max(t["u"] for t in ts),
                move=max(t["P"][1] for t in ts) - min(t["P"][1] for t in ts))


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
    """굴대 구멍과 귀가 지나갈 열쇠 홈 둘(안쪽 모서리는 반지름 1 로 둥글려 응력이 한 점에 안 몰림)"""
    r, w = SH_R + EAR_OUT + KEY_ALLOW, EAR_W / 2 + KEY_ALLOW
    return circ(RB).union(affinity.rotate(box(-r, -w, r, w).buffer(-1.0).buffer(1.0), ang, origin=(0, 0)))


# ═════════════════ 부품(자기 원점) ═════════════════
@lru_cache(None)
def slot_arm_plans():
    """굽은 홈 팔의 (바깥 윤곽, 홈). 원점 = 축(원본 설계표의 경로 그대로)"""
    def arc(cx, cy, r, a0, a1, n=48):
        return [(cx + r * math.cos((a0 + (a1 - a0) * i / n) * DEG), cy + r * math.sin((a0 + (a1 - a0) * i / n) * DEG)) for i in range(n + 1)]
    p = [(-0.47, 2.51)] + arc(-1.06, 1.69, 0.82, 90, 180) + arc(-1.42, 1.20, 0.46, 180, 270) + arc(*M_O1, 0.37, 270, 420)
    p += arc(-0.80, 1.80, 0.29, 270, 90) + arc(-0.47, 2.30, 0.21, 270, 449.9)
    g = Polygon([((x - M_O1[0]) * SC, (y - M_O1[1]) * SC) for x, y in p]).buffer(-2.5).buffer(2.5 + GROW)      # 통과 오목한 데 사이의 바늘 같은 끝만 둥글림
    line = LineString([slot_pt(u) for u in (0.0, *np.linspace(M_U1, M_U2, 65), M_U3)])
    return g, line.buffer(HW, 48)


@lru_cache(None)
def arc_line(n=41):
    """멈춤 꼬치 가운데가 굽은 팔에서 지나는 호(축에서 STOP_R)"""
    a = np.linspace(STOP_A - END_HI, STOP_A - END_LO, n) * DEG
    return [(STOP_R * math.cos(t), STOP_R * math.sin(t)) for t in a]


def arc_slot(more=0.0):
    """호 홈: 두 끝의 둥근 데가 꼬치에 꼭 닿는 각에서 멈추게 끝을 틈만큼 당김. more: 폭은 그대로 두고 두 끝을 길이로 늘림"""
    cut = (ARC_HW - K.SKEWER_D / 2 - more) / STOP_R
    a0, a1 = (STOP_A - END_HI) * DEG + cut, (STOP_A - END_LO) * DEG - cut
    return LineString([(STOP_R * math.cos(t), STOP_R * math.sin(t)) for t in np.linspace(a0, a1, 61)]).buffer(ARC_HW, 48)


@lru_cache(None)
def jarm_plan():
    """굽은 홈 팔 앞면(구멍까지)"""
    g, sl = slot_arm_plans()
    g = g.union(K.stadium((0, 0), (0, -CR), 2 * HARM)).union(circ(HB_R, (0, -CR)))
    return g.difference(sl).difference(circ(KEYH, slot_pt(U_KEY))).difference(key_hole(E1 - KEY1)).difference(arc_slot(ARC_OPEN))


@lru_cache(None)
def jarm_local():
    """굽은 홈 팔: 앞면이 통째로 평평(앞면을 바닥에 놓고 뽑음). 뒤로 가운데 통과 손잡이 통"""
    g, sl = slot_arm_plans()
    m = K.prism(g.union(K.stadium((0, 0), (0, -CR), 2 * HARM)).union(circ(HB_R, (0, -CR))), J0, J1)
    m = m + K.prism(g.buffer(-0.05).intersection(circ(DISC)), JB + PAD_H, J0 + 0.01) + _cyl(PAD, JB, J0, n=96) + _cyl(HB_R - 0.05, HB, J0 + 0.01, 0.0, -CR)
    m = m - K.prism(sl.union(circ(KEYH, slot_pt(U_KEY))), JB - 1.0, J1 + 1.0)
    m = m - K.prism(key_hole(E1 - KEY1), JB - 1.0, J1 + 1.0)
    dz = ARC_OPEN * math.tan(CONE * DEG)                # 호 홈: 뒤쪽은 꼬치에 닿고, 앞쪽은 비탈로 넓혀 안 닿음
    m = m - K.prism(arc_slot(), JB - 1.0, J1 + 1.0) - K.prism(arc_slot(ARC_OPEN), STOP_Z + dz + 0.03, J1 + 1.0)
    for a, sg in ((STOP_A - END_HI, -1), (STOP_A - END_LO, 1)):      # 두 끝의 비탈: 둥근 끝이 앞으로 갈수록 바깥으로 물러남(50도)
        b = a * DEG - sg * (ARC_HW - K.SKEWER_D / 2) / STOP_R
        c0, c1 = ((STOP_R * math.cos(t), STOP_R * math.sin(t)) for t in (b, b + sg * ARC_OPEN / STOP_R))
        m = m - mf.Manifold.batch_hull([_cyl(ARC_HW, STOP_Z - 0.01, STOP_Z + 0.01, *c0, 96), _cyl(ARC_HW, STOP_Z + dz, STOP_Z + dz + 0.05, *c1, 96)])
    r = K.FIT_D / 2                                     # 손잡이 구멍 끝은 비탈 턱(n179 와 같음)
    d = HS - HB
    return m - _cyl(r, HS, J1 + 1, 0.0, -CR, 32) - _cone(r - d, r, HB, HS + 0.001, 0.0, -CR, 32) - _cyl(r - d, HB - 1, HB + 0.001, 0.0, -CR, 32)


@lru_cache(None)
def sarm_plan():
    return unary_union([circ(HUB2), Polygon([(0, -AW0), (LS, -AW1), (LS, AW1), (0, AW0)]), circ(EYE, (LS, 0.0))]).buffer(2.0).buffer(-2.0)


@lru_cache(None)
def sarm_local():
    """곧은 팔: 원점 = 축, 핀이 +x. 핀과 머리가 한 몸"""
    m = K.prism(sarm_plan(), A0, A1) + _cyl(HUB2 - 0.05, A1 - 0.01, AHUB, n=96)
    m = m + _cyl(PIN_R, A1 - 0.01, PIN_Z + 0.01, LS, 0.0, 96) + _cone(PIN_R, HEAD_R, PIN_Z, PIN_Z + HEAD_R - PIN_R, LS, 0.0, 96) + _cyl(HEAD_R, PIN_Z + HEAD_R - PIN_R - 0.01, PIN_TOP, LS, 0.0, 96)
    return m - K.prism(key_hole(E2 - KEY2), A0 - 1.0, AHUB + 1.0)


@lru_cache(None)
def base_plan():
    """받침판: 두 굴대와 핀이 다니는 자리를 모두 덮는 판(팔 둘레에 닫히는 틈이 안 생기게). 왼쪽 위는 굽은 팔이 휩쓰는 자리보다 2 mm 넓혀 팔 가장자리가 판 가장자리와 엇갈리지 않음(손잡이가 지나는 아래쪽은 안 넓힘)"""
    g, tip = slot_arm_plans()[0], circ(13.0, (O2[0] - LS - 2.0, O2[1] - 1.0))
    left = unary_union([affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *O1) for a in np.arange(END_LO, END_HI + 0.1, 2.0)]).buffer(2.0).intersection(box(-200.0, O1[1] + 12.0, O1[0] + 20.0, 300.0))
    old = unary_union([circ(25.0, O1), circ(20.0, O2), tip] + [circ(6.0, K.hole(h)) for h in H_PEG]).convex_hull
    return old.union(left.simplify(0.05).union(tip).convex_hull).buffer(3.0).buffer(-6.0).buffer(3.0)


@lru_cache(None)
def base_asm():
    """받침판(조립 좌표): 판, 끝에 귀 둘이 달린 굴대 둘"""
    m = K.prism(base_plan(), 0.0, Z_BASE)
    for o, top, e in ((O1, J1, E1), (O2, AHUB, E2)):
        m = m + _cyl(SH_R, Z_BASE - 0.01, ear_top(top + EAR_GAP), *o, 96) + ears(e, top + EAR_GAP, *o)
    for h in (H_STOP,) + H_PEG:
        m = m - _cyl(K.FIT_D / 2, -1.0, Z_BASE + 1, *K.hole(h), 32)
    return m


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
    d = {"받침판": base_asm(), "멈춤 꼬치": _sk(*SS, SK_BACK, SK_BACK + SK_STOP)}
    for h, n in PEG_NAMES.items():
        d[n] = _sk(*K.hole(h), SK_BACK, SK_BACK + SK_AN)
    d["뒤판"], d["바닥판"] = board_solid(), base_floor()
    return d


def hand_at(th):
    q = rot((0.0, -CR), th * DEG)
    return O1[0] + q[0], O1[1] + q[1]


def movers(t):
    return {"곧은 팔": _place(sarm_local(), t["th2"], *O2), "굽은 홈 팔": _place(jarm_local(), t["th"], *O1), "손잡이 꼬치": _sk(*hand_at(t["th"]), HS, Z_TIP)}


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


def _bis(f, lo, hi, n=16):
    """f(lo) 거짓, f(hi) 참일 때 바뀌는 자리"""
    for _ in range(n):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if f(m) else (m, hi)
    return (lo + hi) / 2


@lru_cache(None)
def solid_kin():
    """실제 입체 대조: 굽은 팔 입체를 세워 두고 곧은 팔 입체를 두 쪽으로 돌려 홈 벽에 닿는 각을 재어, 가운데 각이 원본 식과 어긋나는 양의 최댓값(도). 그리고 (굽은 팔 각, 곧은 팔이 노는 각 도, 굽은 팔이 헛도는 각 도)"""
    w, play = 0.0, []
    for th in np.linspace(T_LO, T_HI, 17):
        t = pose(float(th))
        j, s = _place(jarm_local(), t["th"], *O1), _place(sarm_local(), t["th2"], *O2)
        a, b = (_bis(lambda x, sg=sg: hit(_place(sarm_local(), t["th2"] + sg * x, *O2), j) > 1e-4, 0.0, 1.5) for sg in (1, -1))
        c = sum(_bis(lambda x, sg=sg: hit(_place(jarm_local(), t["th"] + sg * x, *O1), s) > 1e-4, 0.0, 12.0) for sg in (1, -1))
        w = max(w, abs(a - b) / 2)
        play.append((float(th), a + b, c))
    return w, play


@lru_cache(None)
def stop_solid():
    """멈춤 꼬치에 닿을 때까지 굽은 팔 입체를 돌린 각(도): (낮은 쪽, 높은 쪽)"""
    s = statics()["멈춤 꼬치"]
    f = lambda a: hit(_place(jarm_local(), a, *O1), s) > 1e-3   # noqa: E731
    return -_bis(lambda x: f(-x), 60.0, 72.0), _bis(f, 0.0, 12.0)


# ═════════════════ 무게 ═════════════════
@lru_cache(None)
def mass():
    """부품마다 (그램, 무게중심 x, y, 축 둘레 관성 g mm2). 꽉 찬 무게(가장 무거운 쪽)"""
    out = {}
    for k, f in (("J", jarm_local), ("S", sarm_local)):
        q = K.to_mesh(f())
        m, c = q.volume * RHO, q.center_mass
        out[k] = (m, c[0], c[1], float(q.moment_inertia[2][2]) * RHO + m * (c[0] ** 2 + c[1] ** 2))
    m = math.pi * K.SKEWER_D ** 2 / 4 * SK_HAN * 0.7e-3
    a, b = out["J"], (m, 0.0, -CR, m * CR ** 2)
    w = a[0] + m
    out["J"] = (w, a[0] * a[1] / w, (a[0] * a[2] - m * CR) / w, a[3] + b[3])
    return out


# ═════════════════ 힘(모든 접촉 같은 마찰) ═════════════════
ZH1, ZH2 = (JB + J1) / 2, (A0 + AHUB) / 2             # 두 통의 가운데 높이
KT1, KT2 = max(1.0, 2 * RB / (J1 - JB)), max(1.0, 2 * RB / (AHUB - A0))      # 기울이는 힘 1 이 만드는 마찰 돌림힘: 앞뒤 면끼리 버티면 1, 구멍 두 끝이 버티면 구멍 지름 나누기 길이. 나쁜 쪽


def _cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def contact(th, dr, mu):
    """굽은 팔을 dr(+1 반시계) 쪽으로 돌릴 때 홈 벽이 핀을 미는 힘(누르는 힘 1 뉴턴에): (힘 벡터, 곧은 팔을 돌리는 팔 mm, 굽은 팔이 버텨야 하는 팔 mm, 누르는 쪽)"""
    t = pose(th)
    p, r2 = t["P"], ratio(th) * dr
    a, b = (p[0] - O1[0], p[1] - O1[1]), (p[0] - O2[0], p[1] - O2[1])
    vj, vp = (-dr * a[1], dr * a[0]), (-r2 * b[1], r2 * b[0])
    tg = rot(slot_dir(t["u"]), th * DEG)
    n = (-tg[1], tg[0])
    if n[0] * vj[0] + n[1] * vj[1] < 0:
        n = (-n[0], -n[1])
    s = math.copysign(1.0, (vj[0] - vp[0]) * tg[0] + (vj[1] - vp[1]) * tg[1])
    F = (n[0] + mu * s * tg[0], n[1] + mu * s * tg[1])
    return F, math.copysign(1.0, r2) * _cross(b, F), dr * _cross(a, F), n


ZC = (J0, J1)                                      # 핀과 홈이 닿는 높이: 뒤 모서리만·앞 모서리만


def arm_den(th, dr, mu):
    """누르는 힘 1 이 곧은 팔에 남기는 돌림힘(축 마찰과 기울이는 몫을 뺌)"""
    F, ta, _, _ = contact(th, dr, mu)
    return ta - mu * math.hypot(*F) * (RB + KT2 * max(abs(z - ZH2) for z in ZC))


def hand_den(mu, z, deg, axial):
    """손 1 N 이 굽은 팔을 돌리는 데 남기는 돌림힘. 접선에서 deg 만큼 비스듬(axial: 앞뒤로, 아니면 축 쪽으로)"""
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    if axial:
        return CR * c - mu * (KT1 * math.hypot((z - ZH1) * c, CR * s) + RB * c + PAD * s)
    return CR * c - mu * (KT1 * (z - ZH1) + RB)


HANDS = [(z, d, ax) for z in (Z_NEAR, Z_HAND, Z_TIP) for d, ax in ((0.0, False), (15.0, False), (15.0, True))]
TH_ALL = tuple(float(a) for a in np.round(np.arange(T_LO, T_HI + 0.05, 1.0), 1)) + tuple(float(a) for a in np.round(np.arange(-14.0, -5.0, 0.1), 1))      # 거의 멈추는 -9.5도 둘레는 0.1도마다


@lru_cache(None)
def lock_mu():
    """잠기기 시작하는 마찰: (전체, 손 힘 아홉 경우, 핀과 홈과 곧은 팔만)"""
    each = [_bis(lambda m, h=h: hand_den(m, *h) <= 0, 0.05, 5.0, 24) for h in HANDS]
    mech = _bis(lambda m: any(arm_den(a, d, m) <= 0 for a in TH_ALL[::2] for d in (1, -1)), 0.05, 5.0, 14)
    return min(min(each), mech), each, mech


@lru_cache(None)
def hand_need(mu, load=0.0, hz=0.0):
    """손이 내야 하는 가장 큰 힘(N): 부품 무게 + 핀 자리에서 곧은 팔을 막는 짐 load + 1초에 hz 번 흔들 때의 빨라짐(모두 나쁜 쪽으로 더함). 잠기면 None"""
    den, w, mj, ms = min(hand_den(mu, *h) for h in HANDS), 0.0, mass()["J"], mass()["S"]
    amp, om = (T_HI - T_LO) / 2 * DEG, 2 * math.pi * hz
    for th in TH_ALL:
        x = max(-1.0, min(1.0, (th - (T_HI + T_LO) / 2) / ((T_HI - T_LO) / 2)))
        aj, vj = -amp * x * om ** 2, amp * om * math.sqrt(1 - x * x)
        r = ratio(th)
        dr2 = (ratio(th + 0.1) - ratio(th - 0.1)) / 0.2 / DEG
        as_ = r * aj + dr2 * vj * vj
        t = pose(th)
        gj = abs(rot((mj[1], mj[2]), th * DEG)[0]) * mj[0] * G9 + mj[3] * 1e-6 * abs(aj) + mu * RB * mj[0] * (G9 + 1e-6 * math.hypot(mj[1], mj[2]) * (abs(aj) + vj * vj))
        gs = abs(rot((ms[1], ms[2]), t["th2"] * DEG)[0]) * ms[0] * G9 + ms[3] * 1e-6 * abs(as_) + mu * RB * ms[0] * (G9 + 1e-6 * ms[1] * (abs(as_) + (r * vj) ** 2))
        gs += load * (LS + mu * (RB + KT2 * abs((A0 + A1) / 2 - ZH2)))
        for d in (1, -1):
            F, _, tj, _ = contact(th, d, mu)
            q = arm_den(th, d, mu)
            if q <= 0 or den <= 0:
                return None
            n = gs / q
            w = max(w, (gj + n * (max(tj, 0.0) + mu * math.hypot(*F) * (RB + KT1 * max(abs(z - ZH1) for z in ZC)))) / den)
    return w


MUS = (0.0, 0.2, 0.3, 0.5)


@lru_cache(None)
def pin_peak():
    """억지로 밀 때 핀을 누르는 힘: [(각, 방향, 마찰, 누르는 힘, 힘 벡터, 누르는 쪽, 곧은 팔을 돌리는 팔)]. 굽은 팔의 가장 먼 끝을 10 N 으로 밀고(손잡이보다 셈) 곧은 팔을 HOLD 까지(핀 자리에서) 붙잡음, 또는 곧은 팔을 10 N 으로 밀고 굽은 팔을 붙잡음"""
    out, far = [], max(math.hypot(*p) for p in outline_far(jarm_plan()))
    for mu in MUS:
        for th in TH_ALL:
            for d in (1, -1):
                F, ta, tj, n = contact(th, d, mu)
                push = HAND * far / max(tj, 1e-6)
                hold = HOLD * (LS + mu * (RB + 10.0)) / max(arm_den(th, d, mu), 1e-6)
                back = HAND * LS / max(ta, 1e-6)
                out.append((th, d, mu, max(min(push, hold), back), F, n, ta))
    return out


# ═════════════════ 응력 ═════════════════
def _w(d, bore=0.0):
    return math.pi * (d ** 4 - bore ** 4) / (32 * d)


# 굽은 팔 판의 유한요소: 윤곽에 꼭 맞춘 세모 그물(마디 6개짜리). 네모 칸으로 자르면 계단 모서리마다 응력이 몰려 칸을 줄일수록 값이 커지므로 쓰지 않음
FEM_SPOTS = ((37.0, 59.5, 7.0), (14.0, 44.0, 6.0), (0.0, 0.0, 10.0))      # 촘촘히 보는 곳: 홈의 오른쪽 끝, 갈고리 안쪽 뿌리, 축 구멍 둘레


def tri_mesh(g, h, hf):
    """윤곽 g 를 세모로 나눔(간격 h, FEM_SPOTS 안은 hf). 돌려줌 (점, 세모)"""
    def size(p):
        s = np.full(len(p), h)
        for x, y, r in FEM_SPOTS:
            s = np.where(np.hypot(p[:, 0] - x, p[:, 1] - y) < r, hf, s)
        return s
    pts = []
    for r in (g.exterior, *g.interiors):
        c = shapely.get_coordinates(r.simplify(0.004))
        for a, b in zip(c[:-1], c[1:]):
            n = max(1, math.ceil(np.linalg.norm(b - a) / (0.9 * size(((a + b) / 2)[None])[0])))
            pts.append(a + (b - a) * np.arange(n)[:, None] / n)
    x0, y0, x1, y1 = g.bounds
    for s in (h, hf):
        X, Y = np.meshgrid(np.arange(x0, x1, s), np.arange(y0, y1, s * math.sqrt(3) / 2), indexing="ij")
        X = X + (np.arange(X.shape[1]) % 2) * s / 2
        p = np.stack([X.ravel(), Y.ravel()], 1)
        p = p + 0.004 * s * np.sin(np.arange(p.size).reshape(p.shape) * 12.9898)      # 한 원 위에 넷이 놓여 세모가 빠지는 일을 막는 아주 작은 흔들림
        p = p[np.abs(size(p) - s) < 1e-9]
        if s == h:
            for x, y, r in FEM_SPOTS:
                p = p[np.hypot(p[:, 0] - x, p[:, 1] - y) > r + 0.5 * s]
        p = p[shapely.contains_xy(g, p[:, 0], p[:, 1])]
        pts.append(p[shapely.distance(shapely.points(p), g.boundary) > 0.62 * s])
    P = np.unique(np.round(np.concatenate(pts), 6), axis=0)
    at = {tuple(p): i for i, p in enumerate(P.tolist())}
    c = shapely.get_coordinates(shapely.get_parts(shapely.delaunay_triangles(shapely.MultiPoint(P)))).reshape(-1, 4, 2)[:, :3]
    T = np.array([[at[tuple(q)] for q in t] for t in np.round(c, 6).tolist()])
    m = P[T].mean(1)
    T = T[shapely.contains_xy(g, m[:, 0], m[:, 1])]
    d1, d2 = P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]
    A = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]
    T[A < 0] = T[A < 0][:, [0, 2, 1]]
    return P, T[np.abs(A) > 2e-3 * hf * hf]


def tri_solve(P, T, th, held, loads, E=2300.0, nu=0.35):
    """평면 응력. th 세모마다 두께, held(점) 참인 가장자리 마디는 붙듦, loads = [(점마다 무게를 주는 함수, (힘 x, 힘 y))](가장자리 마디에만).
    돌려줌 (경우, 세모, 귀 셋, 응력 셋), 그물에 난 틈의 수(0 이어야 함)"""
    n0 = len(P)
    ue, inv, cnt = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0, return_inverse=True, return_counts=True)
    Q, C, rim_ = np.concatenate([P, P[ue].mean(1)]), np.concatenate([T, n0 + inv.reshape(3, -1).T], 1), np.nonzero(cnt == 1)[0]
    edge = np.zeros(len(Q), bool)
    edge[n0 + rim_] = edge[ue[rim_].ravel()] = True
    x, y = P[T][..., 0], P[T][..., 1]
    A2 = (x[:, 1] - x[:, 0]) * (y[:, 2] - y[:, 0]) - (x[:, 2] - x[:, 0]) * (y[:, 1] - y[:, 0])
    b, c = (np.stack(v, 1) / A2[:, None] for v in ([y[:, 1] - y[:, 2], y[:, 2] - y[:, 0], y[:, 0] - y[:, 1]], [x[:, 2] - x[:, 1], x[:, 0] - x[:, 2], x[:, 1] - x[:, 0]]))
    D = E / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])

    def bmat(L):
        dN = np.zeros((6, 3))
        for i in range(3):
            dN[i, i] = 4 * L[i] - 1
            dN[3 + i, i], dN[3 + i, (i + 1) % 3] = 4 * L[(i + 1) % 3], 4 * L[i]
        M = np.zeros((len(T), 3, 12))
        M[:, 0, 0::2] = M[:, 2, 1::2] = b @ dN.T
        M[:, 1, 1::2] = M[:, 2, 0::2] = c @ dN.T
        return M
    ke = sum(np.einsum("nai,ab,nbj->nij", M, D, M) for M in (bmat(L) for L in ((2 / 3, 1 / 6, 1 / 6), (1 / 6, 2 / 3, 1 / 6), (1 / 6, 1 / 6, 2 / 3)))) * (A2 / 6 * th)[:, None, None]
    # 세로 띠로 묶으면 이웃한 띠끼리만 이어짐: 띠마다 차례로 풂
    w = np.ptp(Q[C][..., 0], axis=1).max() * 1.0001
    band = ((Q[:, 0] - Q[:, 0].min()) / w).astype(int)
    nb, od, m = band.max() + 1, np.argsort(band, kind="stable"), np.bincount(band)
    st = np.concatenate([[0], np.cumsum(m)])
    loc = np.empty(len(Q), int)
    loc[od] = np.arange(len(Q)) - st[band[od]]
    dof, bl = np.stack([2 * loc[C], 2 * loc[C] + 1], -1).reshape(len(T), 12), np.repeat(band[C], 2, axis=1)
    bi = np.repeat(bl[:, :, None], 12, 2).ravel()
    s = np.argsort(bi, kind="stable")
    ii, jj, bj, kk = (v.ravel()[s] for v in (np.repeat(dof[:, :, None], 12, 2), np.repeat(dof[:, None, :], 12, 1), np.repeat(bl[:, None, :], 12, 1), ke))
    lim = np.searchsorted(bi[s], np.arange(nb + 1))
    dg, up = [np.zeros((2 * k, 2 * k)) for k in m], [np.zeros((2 * p, 2 * q)) for p, q in zip(m, m[1:])] + [np.zeros((2 * m[-1], 0))]
    for i in range(nb):
        r = slice(lim[i], lim[i + 1])
        for M, q in ((dg[i], bj[r] == i), (up[i], bj[r] == i + 1)):
            if q.any():
                np.add.at(M, (ii[r][q], jj[r][q]), kk[r][q])
    F = np.zeros((len(Q), 2, len(loads)))
    for k, (wt, f) in enumerate(loads):
        v = wt(Q) * edge
        assert v.sum() > 0
        F[:, :, k] = np.outer(v / v.sum(), f)
    for i in np.nonzero(held(Q) & edge)[0]:
        for e in (0, 1):
            dg[band[i]][2 * loc[i] + e, 2 * loc[i] + e] += 1e9
    Z, Y = [], []
    for i in range(nb):
        S, r = dg[i], F[od[st[i]:st[i + 1]]].reshape(2 * m[i], -1)
        if i:
            S, r = S - up[i - 1].T @ Z[-1], r - up[i - 1].T @ Y[-1]
        q = np.linalg.solve(S, np.hstack([up[i], r]))
        Z.append(q[:, :up[i].shape[1]])
        Y.append(q[:, up[i].shape[1]:])
    u, U = np.zeros_like(F), Y[-1]
    for i in range(nb - 1, -1, -1):
        U = Y[i] - Z[i] @ U if i < nb - 1 else U
        u[od[st[i]:st[i + 1]]] = U.reshape(m[i], 2, -1)
    el = u[C].reshape(len(T), 12, -1)
    gap = shapely.distance(shapely.points(P[ue[rim_]].mean(1)), jarm_plan().boundary)
    return np.stack([np.einsum("ab,nbi,nik->kna", D, bmat(L), el) for L in np.eye(3)], 2), int((gap > 0.05).sum())


@lru_cache(None)
def fem_stress(h=2.0, hf=0.6):
    """굽은 홈 팔의 가장 큰 주응력(MPa): 굴대 구멍 둘레를 붙들고, 핀이 홈 벽을 미는 힘(pin_peak 의 모든 경우)에 손잡이나 가장 먼 끝을 옆으로 미는 10 N 을 나쁜 쪽으로 더함. 멈춤 꼬치에 부딪히는 힘은 뒤쪽 절반 두께만 받는다고 보고 따로.
    핀이 앞이나 뒤 모서리에만 닿을 때 홈 벽이 비틀리는 몫까지 더함. 돌려줌 (값, 자리(굽은 팔 0도에서 축에서 잰 mm), 굽은 팔 각, 마찰, 세모 수, 그물 틈, 부딪힐 때의 응력)"""
    g, disc = jarm_plan(), slot_arm_plans()[0].intersection(circ(DISC))
    P, T = tri_mesh(g, h, hf)
    mid = P[T].mean(1)
    th = np.where(shapely.contains_xy(disc, mid[:, 0], mid[:, 1]), J1 - JB, J1 - J0)
    us = sorted({round(float(pose(a)["u"]), 2) for a in np.linspace(T_LO, T_HI, 17)})
    keys = [(u, s) for u in us for s in (1, -1)]
    near = lambda c, r: lambda q: np.maximum(0.0, 1 - (np.hypot(q[:, 0] - c[0], q[:, 1] - c[1]) / r) ** 2)   # noqa: E731
    loads = []
    for u, s in keys:
        p, t = slot_pt(u), slot_dir(u)
        w = near((p[0] - s * t[1] * HW, p[1] + s * t[0] * HW), 1.6)
        loads += [(w, (1.0, 0.0)), (w, (0.0, 1.0))]
    far = max(outline_far(g, 400), key=lambda p: math.hypot(*p))
    r = math.hypot(*far)
    loads += [(near((0.0, -CR), HB_R + 0.5), (HAND, 0.0)), (near(far, 2.5), (-far[1] / r * HAND, far[0] / r * HAND))]
    fi, ends = impact()["F"], []
    for sg in (1, -1):                                  # 둥근 틈의 두 끝: 꼬치가 틈 끝을 바깥쪽으로 밂
        a = (STOP_A - (END_LO if sg > 0 else END_HI)) * DEG + sg * (K.SKEWER_D / 2 + ARC_OPEN) / STOP_R
        ends.append((STOP_R * math.cos(a), STOP_R * math.sin(a)))
        loads.append((near(ends[-1], 1.8), (-sg * 2 * fi * math.sin(a), sg * 2 * fi * math.cos(a))))
    sg, holes = tri_solve(P, T, th, lambda q: np.hypot(q[:, 0], q[:, 1]) < RB + 0.05, loads)
    out = np.hypot(P[T][..., 0], P[T][..., 1]) > RB + 0.3
    top = lambda s: (np.abs((s[..., 0] + s[..., 1]) / 2) + np.hypot((s[..., 0] - s[..., 1]) / 2, s[..., 2])) * out   # noqa: E731
    best, big = (0.0,), {}
    for c in pin_peak():                                # 홈 자리·방향·마찰마다 가장 센 것 하나
        k = (min(us, key=lambda v: abs(v - float(pose(c[0])["u"]))), c[1], c[2])
        big[k] = max(big.get(k, c), c, key=lambda v: v[3])
    for (u, _, _), (th_, _, mu, N, F, n, _) in big.items():
        t, nl, f = slot_dir(u), rot(n, -th_ * DEG), rot(F, -th_ * DEG)
        q = keys.index((u, 1 if nl[0] * t[1] - nl[1] * t[0] > 0 else -1))      # 벽은 핀을 미는 쪽의 반대편에 있음
        tw = math.sqrt(3) * N * (J1 - J0) / 2 / (0.2 * (GROW + 6.2) * (J1 - J0) ** 2)      # 홈 벽(폭 9.2, 두께 7)의 비틀림
        for hs, ex in itertools.product((1, -1), (-4, -3)):
            v = top(sg[2 * q] * -N * f[0] + sg[2 * q + 1] * -N * f[1] + hs * sg[ex])
            if math.hypot(v.max(), tw) > best[0]:
                i = np.unravel_index(int(v.argmax()), v.shape)
                best = (math.hypot(v.max(), tw), tuple(float(x) for x in np.round(P[T][i], 1)), th_, mu)
    hit_ = 0.0
    for c, s in zip(ends, (sg[-2], sg[-1])):            # 당기는 응력은 어디서나, 누르는 응력은 꼬치가 닿은 자리(지름 5, 따로 셈) 밖에서
        md, rd = (s[..., 0] + s[..., 1]) / 2, np.hypot((s[..., 0] - s[..., 1]) / 2, s[..., 2])
        off = np.hypot(P[T][..., 0] - c[0], P[T][..., 1] - c[1]) > 2.5
        hit_ = max(hit_, float(((md + rd) * out).max()), float(((rd - md) * out * off).max()))
    return (*best, len(T), holes, hit_)


# ═════════════════ 손을 놓아 멈춤 꼬치에 부딪힐 때 ═════════════════
E_HIT, E_BAM = 3500.0, 2000.0                        # 단단한 쪽 플라스틱의 굳기, 대나무를 옆으로 누르는 굳기(단단한 쪽: 힘이 커져 불리)
SWING = 2.0                                        # 1초에 흔드는 번수


@lru_cache(None)
def impact():
    """굽은 팔이 제 무게로(곧은 팔도 함께) 넘어가 멈춤 꼬치에 부딪히는 힘. 마찰은 0(센 쪽), 부품은 꽉 찬 무게. 꼭대기에서 가만히 놓을 때와 1초에 두 번 흔들다가 어느 자리에서든 놓을 때 가운데 센 쪽.
    힘 = 루트(2 곱하기 일 곱하기 굳기): n153 의 impact_force 와 같은 식. 굳기는 꼬치가 받침판·뒤판 구멍(길이 13)을 누르며 기우는 몫, 꼬치와 틈 끝이 눌리는 몫, 통과 굴대가 눌리는 몫을 이음"""
    mj, ms = mass()["J"], mass()["S"]
    V = lambda t: G9 * (mj[0] * rot(mj[1:3], t["th"] * DEG)[1] + ms[0] * rot(ms[1:3], t["th2"] * DEG)[1])   # noqa: E731
    ts = sweep(161)
    v = np.array([V(t) for t in ts])
    x = np.clip((np.array([t["th"] for t in ts]) - (T_LO + T_HI) / 2) / ((T_HI - T_LO) / 2), -1, 1)
    w2 = ((T_HI - T_LO) / 2 * DEG * 2 * math.pi * SWING) ** 2 * (1 - x * x)
    kin_ = np.array([(mj[3] + ratio(t["th"]) ** 2 * ms[3]) * 1e-6 for t in ts]) * w2 / 2
    fall, both = [v.max() - v[k] for k in (0, -1)], [(v + kin_).max() - v[k] for k in (0, -1)]
    ln, z0 = STOP_Z - JB - PAD_H, JB + PAD_H - Z_BASE     # 닿는 길이와 그 뒤 끝(받침판 앞면에서)
    line = math.pi / 4 / ((1 - 0.35 ** 2) / E_HIT + (1 - 0.3 ** 2) / E_BAM)      # 닿은 길이 1 mm 의 굳기
    pl, hub = Z_BASE + K.BOARD_T, math.pi / 8 * E_HIT / (1 - 0.35 ** 2) * (J1 - JB)
    lev = z0 + ln * 2 / 3                               # 기울어 앞쪽으로 치우쳐(세모꼴로) 눌릴 때 힘의 가운데
    k = 1 / ((1 + 12 * (lev + pl / 2) ** 2 / pl ** 2) / (line * pl) + 1 / (line * ln) + 1 / hub)
    F0, F = (math.sqrt(2 * e * k) for e in (max(fall), max(both)))
    return dict(F0=F0, F=F, fall=fall, work=max(both), k=k, lev=lev, top=ts[int(v.argmax())]["th"], peg=F * lev / _w(K.SKEWER_D), face=F / (ln * K.SKEWER_D), seat=F / pl * (1 + 6 * (lev + pl / 2) / pl) / K.SKEWER_D)


def outline_far(g, n=120):
    """윤곽 위 점들(굽은 팔 자리)"""
    r = g.exterior
    return [(r.interpolate(k / n, normalized=True).x, r.interpolate(k / n, normalized=True).y) for k in range(n)]


@lru_cache(None)
def ear_loads():
    """앞으로 10 N 당기거나(판의 어느 점이든) 손잡이 끝을 가장 나쁜 쪽으로 밀 때 귀 하나가 받는 힘(N): (굽은 팔, 곧은 팔). 통 뒷면 가장자리를 축으로 젖히고 두 귀가 거리에 비례해 버팀"""
    def one(m, rf, a):
        l1, l2 = rf + RB * math.cos(a), rf - RB * math.cos(a)
        return m * max(l1, l2) / (l1 * l1 + l2 * l2)
    w1, w2, rf = 0.0, 0.0, PAD
    pts = outline_far(jarm_plan())
    for th in np.arange(T_LO, T_HI + 1, 5.0):
        for p in pts:
            q = rot(p, th * DEG)
            w1 = max(w1, one(HAND * (math.hypot(*q) + rf), rf, math.atan2(q[1], q[0]) - E1 * DEG))
    m = HAND * math.hypot(Z_TIP - JB, CR + rf)
    w1 = max([w1] + [one(m, rf, a) for a in np.linspace(0, math.pi, 37)])
    for t in sweep(21):
        w2 = max(w2, one(HAND * (LS + EYE + HUB2), HUB2, (t["th2"] - E2) * DEG))
    return w1, w2


def plate_bend():
    """굽은 팔 판의 끝을 앞으로 10 N 당길 때 가로로 자른 단면마다(통 바깥에서) 휨과 비틀림을 더한 응력의 최댓값"""
    g, w, t = jarm_plan(), 0.0, J1 - J0
    x0, y0, x1, y1 = g.bounds
    for c, far, ln in [(c, x1 - c, LineString([(c, y0 - 1), (c, y1 + 1)])) for c in np.arange(DISC, x1 - 5, 1.0)] + [(c, y1 - c, LineString([(x0 - 1, c), (x1 + 1, c)])) for c in np.arange(DISC, y1 - 5, 1.0)] \
            + [(c, c - x0, LineString([(c, y0 - 1), (c, y1 + 1)])) for c in np.arange(x0 + 5, -DISC, 1.0)] + [(c, c - y0, LineString([(x0 - 1, c), (x1 + 1, c)])) for c in np.arange(y0 + 5, -DISC, 1.0)]:
        q = g.intersection(ln)
        b, half = q.length, max(abs(v) for v in q.bounds) if not q.is_empty else 0.0
        tq = HAND * min(half, 70.0) if c > 0 else HAND * HB_R
        w = max(w, math.hypot(HAND * far / (b * t * t / 6), math.sqrt(3) * tq / (b * t * t / 3)))
    return w


@lru_cache(None)
def stress_rows():
    pk = pin_peak()
    N = max(p[3] * math.hypot(*p[4]) for p in pk)       # 핀이 받는 힘(마찰 몫까지)
    e1, e2 = ear_loads()
    root = EAR_OUT * math.tan(CONE * DEG) + EAR_T
    w_ear = EAR_W * root ** 2 / 6
    aw = lambda r: 2 * (AW0 + (AW1 - AW0) * r / LS)     # noqa: E731
    t2 = A1 - A0
    flat = 0.0
    for th, d, mu, n, F, _, ta in pk:                   # 곧은 팔 가운데를 붙잡음: 붙잡는 힘 HOLD 까지
        for r in np.arange(HUB2, LS - 4, 4.0):
            q = min(n * ta, HOLD * r)
            flat = max(flat, q / LS * (LS - r) / (t2 * aw(r) ** 2 / 6))
    pull = max(HAND * (LS + EYE - r) / (aw(r) * t2 ** 2 / 6) for r in np.arange(HUB2, LS, 2.0))
    far, im = max(math.hypot(*p) for p in outline_far(jarm_plan())), impact()
    fs = HAND * far / STOP_R
    zs, fe = _w(K.SKEWER_D), fem_stress()
    m1 = max(HAND * math.hypot(Z_TIP - Z_BASE, CR) + N * (J1 - Z_BASE), HAND * (max(math.hypot(*p) for p in outline_far(jarm_plan())) + 1.0) + N * (J1 - Z_BASE))
    m2 = max(N * (J1 - Z_BASE), HAND * (LS + EYE))
    hb = HARM * 2
    return [
        ("굽은 팔 굴대 뿌리", m1 / _w(2 * SH_R), LIM_X),
        ("곧은 팔 굴대 뿌리", m2 / _w(2 * SH_R), LIM_X),
        ("굽은 팔 굴대의 귀", e1 * EAR_OUT / w_ear, LIM_X),
        ("곧은 팔 굴대의 귀", e2 * EAR_OUT / w_ear, LIM_X),
        ("핀 뿌리(홈의 앞 모서리만 닿을 때)", N * (J1 - A1) / _w(2 * PIN_R), LIM_X),
        ("핀 머리(앞으로 10 뉴턴이 한쪽에)", HAND * (HEAD_R - PIN_R) / (4.0 * (PIN_TOP - PIN_Z - 1.0) ** 2 / 6), LIM_X),
        ("곧은 팔 옆으로 휨(가운데를 붙잡고 억지로)", flat, LIM_P),
        ("곧은 팔 앞으로 휨(끝을 앞으로 당김)", pull, LIM_P),
        (f"굽은 팔 판(세모 {fe[4]}개로 나눔, {fe[2]:.0f}도, 마찰 {fe[3]:g})", fe[0], LIM_P),
        ("굽은 팔 판의 둥근 틈 끝(제 무게로 넘어가 부딪힐 때)", fe[6], LIM_P),
        ("굽은 팔 판 앞으로 휨(끝을 앞으로 당김)", plate_bend(), LIM_P),
        ("손잡이 팔 휨과 비틀림", math.hypot(HAND * (CR - DISC + 5.0) / ((J1 - J0) * hb ** 2 / 6) + HAND * (Z_TIP - J0) / (hb * (J1 - J0) ** 2 / 6), math.sqrt(3) * HAND * (Z_TIP - J0) / (hb * (J1 - J0) ** 2 / 4)), LIM_P),
        ("받침판 판(굽은 팔 굴대 둘레)", m1 / (40.0 * Z_BASE ** 2 / 6), LIM_P),
        ("받침판 판(곧은 팔 굴대 둘레)", m2 / (40.0 * Z_BASE ** 2 / 6), LIM_P),
        ("손잡이 꼬치", HAND * (Z_TIP - J1) / zs, LIM_SK),
        (f"멈춤 꼬치(굽은 팔의 가장 먼 끝을 억지로 더 밀 때 {fs:.0f} 뉴턴)", fs * (STOP_Z - Z_BASE) / zs, LIM_SK),
        (f"멈춤 꼬치(손을 놓아 팔이 넘어가 부딪힐 때 {im['F']:.0f} 뉴턴)", im["peg"], LIM_SK),
        ("틈 끝이 꼬치에 눌리는 면(부딪힐 때)", im["face"], LIM_P),
        ("받침판 구멍이 꼬치에 눌리는 면(부딪힐 때)", im["seat"], LIM_P),
        ("손잡이 구멍 끝 비탈 턱(꼬치를 50 뉴턴으로 밀 때)", HOLD / (math.pi * (K.FIT_D - (HS - HB)) * (HS - HB)), LIM_X),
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
    out, no = {k: [] for k in ("손잡이", "곧은 팔을 붙잡고 손잡이", "굽은 팔의 끝", "곧은 팔")}, (0.0,) * 6
    pts = outline_far(jarm_plan(), 24)
    for t in sweep(9):
        h, a = (*hand_at(t["th"]), Z_TIP), t["th2"] * DEG
        for dv in DIRS:
            f = tuple(HAND * x for x in dv)
            out["손잡이"].append([(*h, *f), no])
            for s in (1, -1):
                out["곧은 팔을 붙잡고 손잡이"].append([(*h, *f), (*t["P"], A1, -s * HOLD * math.sin(a), s * HOLD * math.cos(a), 0.0)])
            for r in (40.0, 80.0, LS + EYE):
                out["곧은 팔"].append([(O2[0] + r * math.cos(a), O2[1] + r * math.sin(a), A1, *f), no])
            for p in pts:
                q = rot(p, t["th"] * DEG)
                out["굽은 팔의 끝"].append([(O1[0] + q[0], O1[1] + q[1], J1, *f), no])
    return {k: np.array(v) for k, v in out.items()}


@lru_cache(None)
def anchor_pull():
    return {k: float(peg_pull(base_plan().simplify(0.2), [K.hole(h) for h in (H_STOP,) + H_PEG], v).max()) for k, v in anchor_loads().items()}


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
    b, ds = st["받침판"], [movers(t) for t in sweep(9)]
    for k in ("굽은 홈 팔", "곧은 팔"):
        z0 = [first_touch(d[k], b) for d in ds]
        out.append((f"{k}은 앞으로 굴대의 귀 둘에", max(z0), min(hit(up_(d[k], z + e), b) for d, z in zip(ds, z0) for e in (0.3, 0.8, 1.5))))
    j = lambda a: _place(jarm_local(), a, *O1)   # noqa: E731
    out.append(("굽은 홈 팔은 끼우는 각으로 돌 때 멈춤 꼬치에", 0.0, min(hit(j(a), st["멈춤 꼬치"]) for a in (END_LO - 1.0, END_LO - 3.0, END_LO - 6.0, END_HI + 1.0, END_HI + 3.0, END_HI + 6.0))))
    out.append(("곧은 팔은 끼우는 각으로 돌 때 홈 벽에", 0.0, min(hit(_place(sarm_local(), t["th2"] + e, *O2), d["굽은 홈 팔"]) for t, d in zip(sweep(9), ds) for e in (-6.0, -3.0, -1.0, 1.0, 3.0, 6.0))))
    out.append(("핀 머리는 굽은 홈 앞에(굽은 팔만 앞으로 당김)", max(first_touch(d["굽은 홈 팔"], d["곧은 팔"]) for d in ds), min(hit(up_(d["굽은 홈 팔"], z), d["곧은 팔"]) for d in ds for z in (1.5, 2.2, 3.0))))
    return out


@lru_cache(None)
def ear_cover():
    """귀가 통의 구멍 가장자리를 덮는 넓이(제곱 mm)의 최솟값(귀 하나씩): 앞에서 본 귀와 통 앞면이 겹치는 넓이. (굽은 팔, 곧은 팔), 끼우는 각에서의 넓이"""
    def one(e, notch, a, half):
        h = affinity.rotate(circ(HUB2).difference(key_hole(notch)), a, origin=(0, 0))
        q = ear_plan(e).intersection(affinity.rotate(box(0.0, -20.0, 20.0, 20.0), e + 180.0 * half, origin=(0, 0)))
        return h.intersection(q).area
    ts = sweep(81)
    w1 = min(one(E1, E1 - KEY1, t["th"], k) for t in ts for k in (0, 1))
    w2 = min(one(E2, E2 - KEY2, t["th2"], k) for t in ts for k in (0, 1))
    return w1, w2, max(one(E1, E1 - KEY1, KEY1, k) for k in (0, 1)), max(one(E2, E2 - KEY2, KEY2, k) for k in (0, 1))


# ═════════════════ 놀음으로 이웃과 닿나 ═════════════════
AX1, AX2 = EAR_GAP + JB - Z_BASE + CLR * math.tan(CONE * DEG), EAR_GAP + A0 - Z_BASE + CLR * math.tan(CONE * DEG)      # 앞뒤로 노는 양
TILT1 = min(2 * CLR / (J1 - JB), AX1 / (PAD + RB))      # 기우는 각(라디안): 구멍 틈이나 귀 틈 가운데 먼저 닿는 쪽
TILT2 = min(2 * CLR / (AHUB - A0), AX2 / (HUB2 + RB))
JOINTS = {frozenset(p) for p in [("받침판", "곧은 팔"), ("받침판", "굽은 홈 팔"), ("곧은 팔", "굽은 홈 팔"), ("굽은 홈 팔", "손잡이 꼬치"), ("굽은 홈 팔", "멈춤 꼬치")]}


def deltas():
    """부품마다 놀음으로 움직일 수 있는 가장 큰 거리(mm): (옆, 앞, 뒤)"""
    d = {k: (0.1, 0.1, 0.1) for k in STATIC}
    d["뒤판"] = d["바닥판"] = d["받침판"] = (0.0, 0.0, 0.0)
    far = max(math.hypot(*p) for p in outline_far(jarm_plan()))
    d["굽은 홈 팔"] = (CLR + TILT1 * (J1 - JB), AX1 + TILT1 * far, JB - Z_BASE + TILT1 * far)
    d["손잡이 꼬치"] = (CLR + TILT1 * (Z_TIP - JB), AX1 + TILT1 * CR, JB - Z_BASE + TILT1 * CR)
    d["곧은 팔"] = (CLR + TILT2 * (PIN_TOP - A0), AX2 + TILT2 * LS, A0 - Z_BASE)      # 뒤로는 받침판이 팔 끝까지 받침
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


@lru_cache(None)
def stop_clear():
    """굽은 팔이 놀음만큼 기울고 옆으로 밀려도 멈춤 꼬치가 뒤쪽(STOP_Z 아래)에서만 닿는가: 앞쪽 넓힌 홈과 꼬치 사이에 남는 틈(mm)"""
    return ARC_HW + ARC_OPEN - K.SKEWER_D / 2 - (ARC_HW - K.SKEWER_D / 2) - TILT1 * (J1 - STOP_Z)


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


def nip_bodies():
    """이름 -> (무엇과 함께 움직이나, 앞에서 본 윤곽, 앞면 높이)"""
    skr = K.SKEWER_D / 2
    d = {"굽은 홈 팔": ("J", jarm_plan(), J1), "손잡이": ("J", circ(skr, (0.0, -CR)), Z_TIP), "곧은 팔": ("S", sarm_plan(), A1), "곧은 팔 통": ("S", circ(HUB2), AHUB), "핀 머리": ("S", circ(HEAD_R, (LS, 0.0)), PIN_TOP), "핀": ("S", circ(PIN_R, (LS, 0.0)), J1),
         "굽은 팔 굴대": ("fix", ear_plan(E1, O1), ear_top(J1 + EAR_GAP)), "곧은 팔 굴대": ("fix", ear_plan(E2, O2), ear_top(AHUB + EAR_GAP)), "멈춤 꼬치": ("fix", circ(skr, SS), SK_BACK + SK_STOP),
         "받침판": ("fix", base_plan(), Z_BASE), "바닥판": ("fix", box(K.BOARD_X[0], -20.0, K.BOARD_X[1], K.BASE_TOP), 54.0)}
    return d                                           # 받침 꼬치는 받침판 구멍 속에 앞면까지 나란히 묻혀 있어 받침판 윤곽이 곧 그 윤곽임


NP = 321                                           # 멈춤 끝에서 끝까지 자세 수(한 걸음 0.25도). 오는 길과 가는 길이 같아 한 번만 훑고 두 방향으로 셈


@lru_cache(None)
def swing(n=NP):
    return [pose(float(x)) for x in np.linspace(END_LO, END_HI, n)]


def _where(kd, t):
    return {"J": (t["th"] * DEG, O1), "S": (t["th2"] * DEG, O2), "fix": (0.0, (0.0, 0.0))}[kd]


# 끼임 공통 셈(pinch_ref 를 그대로 옮김. 둘만 더함: wide = 90도 넘게 벌어져 뺀 자리를 담는 목록, fing = 들어가는 손가락 지름)
SQUEEZE, MU_MIN, STIFF, OPEN_MAX, FINE = 12.0, 0.2, 2.0, 90.0, 0.1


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


def pinch_ref(bodies, place, n, travel, step=1.0, cyclic=True, skip=(), cover=True, stiff=STIFF, open_max=OPEN_MAX, mu=MU_MIN, squeeze=SQUEEZE, dirs=(1, -1), fine=FINE, first=True, audit=None, wide=None, fing=FING_D):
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
                got = list(zip((w / (vn + fric(cs) * vt)).tolist(), k.tolist(), j.tolist(), [dr] * len(k), (w / vn).tolist(), (w / np.hypot(vn, vt)).tolist(), np.degrees(np.arccos(cs)).tolist()))
                cand += [c for c in got if c[-1] <= open_max]
                if wide is not None:
                    wide.extend((c[0], a, b) for c in got if c[-1] > open_max)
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


@lru_cache(None)
def pinch(grow=0.0, step=1.0, n=NP, strict=False, fing=FING_D, squeeze=SQUEEZE):
    """모든 짝의 끼임. 손 10 N 은 손잡이보다 멀어서 더 센 굽은 팔의 가장 먼 끝을 미는 것으로 셈. grow: 윤곽을 그만큼 부풀림(출력이 크거나 작게 나올 때). strict: 예외(90도 넘게 벌어짐, 이미 덮인 자리)를 모두 끔.
    돌려줌 {(가, 나): (누르는 힘, 굽은 팔 각, 벌어진 각, 점)}, (이미 덮여 뺀 자리 수, 가장 큰 값), (90도 넘어 뺀 자리 수, 가장 큰 값)"""
    ts, au, wd = swing(n), [], []
    far = max(math.hypot(*p) for p in outline_far(jarm_plan(), 400))
    ds = np.full(n, far * (END_HI - END_LO) / (n - 1) * DEG)
    bod = {k: (g, p.buffer(grow) if grow else p, z) for k, (g, p, z) in nip_bodies().items()}
    kw = dict(open_max=180.0, cover=False, first=False) if strict else dict(audit=au, wide=wd)
    r = pinch_ref(bod, lambda g, k: _where(g, ts[k]), n, lambda a, b: ds, step=step, cyclic=False, fing=fing, squeeze=squeeze, **kw)
    return {k: (v["F"], round(ts[v["at"][0]]["th"]), v["ang"], v["pt"]) for k, v in r.items()}, (len(au), max([q[6] for q in au], default=0.0)), (len(wd), max([q[0] for q in wd], default=0.0))


PINCHES = [dict(grow=0.0), dict(grow=0.3), dict(grow=-0.3), dict(strict=True), dict(fing=10.0, squeeze=7.5)]      # 마지막은 가는 손가락(판정에 안 넣는 참고 값)


@lru_cache(None)
def pinches():
    swing(), nip_bodies()
    with ThreadPoolExecutor(5) as ex:
        return list(ex.map(lambda kw: pinch(**kw), PINCHES))


@lru_cache(None)
def slot_side():
    """굽은 팔이 구멍 틈만큼 여덟 방향으로 밀려도 멈춤 꼬치가 둥근 틈의 옆벽에 안 닿는가: 실제 입체의 겹침 최댓값(멈추는 두 끝을 뺀 자리)"""
    st = statics()["멈춤 꼬치"]
    return max(hit(_place(jarm_local(), a, O1[0] + CLR * math.cos(k * math.pi / 4), O1[1] + CLR * math.sin(k * math.pi / 4)), st) for a in np.linspace(-66.0, 6.0, 13) for k in range(8))


@lru_cache(None)
def slot_room():
    """좁은 홈에 손가락 끝을 조금 넣었을 때: 핀 옆에서 홈 끝까지 남는 가장 좁은 자리(mm, 홈을 따라 잰 길이)"""
    return min(min(t["u"], M_U3 - t["u"]) for t in sweep(41)) * SC + HW - PIN_R


# ═════════════════ 출력 부품(뽑는 자세) ═════════════════
def _flat(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


base_make = lru_cache(None)(lambda: _flat(base_asm()))
jarm_make = lru_cache(None)(lambda: _flat(jarm_local().rotate((180.0, 0.0, 0.0))))
sarm_make = lru_cache(None)(lambda: _flat(sarm_local()))

PARTS = [
    dict(file="203-base.stl", label="받침판(굴대 둘과 귀 한 몸)", count=1, make=base_make, pose="뒤판에 닿는 넓은 면을 바닥에 놓고 굴대 둘이 위로 서게 뽑아요. 귀 밑면이 비탈이라 서포트 없이 뽑혀요"),
    dict(file="203-slotarm.stl", label="굽은 홈 팔(손잡이 자리 한 몸)", count=1, make=jarm_make, pose="평평한 앞면을 바닥에 놓고 가운데 통이 위로 서게 뽑아요"),
    dict(file="203-arm.stl", label="곧은 팔(핀 한 몸)", count=1, make=sarm_make, pose="납작한 뒷면을 바닥에 놓고 핀이 위로 서게 뽑아요. 핀 머리 밑면이 비탈이라 서포트 없이 뽑혀요"),
]
SKEWERS = [
    dict(len=SK_HAN, count=1, use="손잡이(굽은 홈 팔 구멍 끝까지)", at=[]),
    dict(len=SK_STOP, count=1, use="멈춤 꼬치(굽은 홈 팔의 둥근 틈과 받침판을 지나 뒤판에)", at=[H_STOP]),
    dict(len=SK_AN, count=len(H_PEG), use="받침 꼬치(받침판을 지나 뒤판에)", at=list(H_PEG)),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 조립 길 ═════════════════
def key_pose():
    """굽은 홈 팔을 끼우는 자세"""
    p = pin_at(U_KEY, KEY1)
    return dict(th=KEY1, u=U_KEY, P=p, th2=math.degrees(math.atan2(p[1] - O2[1], p[0] - O2[0])) % 360)


@lru_cache(None)
def assembly_path():
    """조립 순서대로 움직이며 이미 끼운 것과 겹치는 부피의 최댓값: [(이름, 부피)]"""
    st, k0 = statics(), key_pose()
    hits = lambda m, oth: max([hit(m, o) for o in oth] or [0.0])   # noqa: E731
    down = lambda m, oth, z0, step=0.5: max(hits(up_(m, z), oth) for z in np.arange(0.0, z0 + 0.01, step))   # noqa: E731
    cur, out = [st["뒤판"], st["바닥판"]], []
    out.append(("받침판", down(st["받침판"], cur, 30.0, 2.0)))
    cur.append(st["받침판"])
    for n in PEG_NAMES.values():
        out.append((n, down(st[n], cur, 20.0, 1.0)))
        cur.append(st[n])
    s = lambda a: _place(sarm_local(), a, *O2)   # noqa: E731
    out.append(("곧은 팔을 세워서", down(s(KEY2), cur, 25.0)))
    out.append(("곧은 팔 눕히기", max(hits(s(a), cur) for a in np.linspace(KEY2, k0["th2"], 60))))
    j = _place(jarm_local(), KEY1, *O1)
    out.append(("굽은 홈 팔", down(j, cur + [s(k0["th2"])], 25.0, 0.25)))
    w = 0.0
    for a in np.linspace(KEY1 + 0.02, -30.0, 81):
        d = movers(pose(float(a)))
        w = max(w, hits(d["굽은 홈 팔"], cur + [d["곧은 팔"]]), hits(d["곧은 팔"], cur))
    out.append(("굽은 홈 팔 돌리기", w))
    d = movers(pose(-30.0))
    cur += [d["곧은 팔"], d["굽은 홈 팔"]]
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


_KS = kin_stats()
CUT_TXT = _cut_text()
LASH = solid_kin()[1]
LASH_S, LASH_J0, LASH_J1 = max(v[1] for v in LASH), min(v[2] for v in LASH), max(v[2] for v in LASH)

GUIDE = dict(
    principle="굽은 홈 팔을 왔다 갔다 흔들면, 곧은 팔도 따라 흔들려요. 곧은 팔 끝에는 핀(짧은 막대)이 서 있고, 이 핀이 굽은 홈 속에 들어 있어요. 홈 벽이 핀을 밀어서 곧은 팔이 움직여요. "
              "그런데 홈은 곧다가 둥글게 굽어요. 그래서 굽은 팔을 고른 빠르기로 흔들어도 홈 벽이 핀을 미는 정도가 자리마다 달라요. "
              f"곧은 팔은 어떤 곳에서는 빨리 가고 어떤 곳에서는 거의 멈춰요. 가장 빠를 때는 가장 느릴 때의 {_KS['rmax'] / _KS['rmin']:.1f}배예요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요.",
        f"받침판을 뒤판 앞에 대요. 굴대(팔이 끼워져 도는 굵은 기둥) 둘이 앞을 보게 해요. 그림처럼 비스듬히 놓고 받침판 구멍 넷을 뒤판 구멍에 맞춰요. {SK_AN} mm 꼬치 {len(H_PEG)}개를 받침판 구멍을 지나 {'·'.join(H_PEG)} 구멍에 꽂아요. "
        "꼬치 끝이 받침판 앞면과 나란해질 때까지 밀어요. 손끝으로 쓸어 보아 튀어나온 꼬치가 없으면 돼요.",
        "곧은 팔을 오른쪽 위 굴대에 끼워요. 핀이 앞을 보게 하고, 팔이 위로 서게 세워요. 굴대 끝에는 귀(옆으로 나온 작은 혀)가 둘 있어요. 팔 구멍의 네모난 홈 둘을 귀에 맞춰 끝까지 밀어요. "
        "그다음 팔을 왼쪽으로 눕혀요. 이제 귀가 막아서 앞으로 안 빠져요.",
        "굽은 홈 팔을 왼쪽 아래 굴대에 끼워요. 손잡이 구멍이 있는 짧은 팔이 왼쪽으로 뻗고 왼쪽 끝이 조금 위로 가게 잡아요. 굽은 홈에는 동그랗게 넓은 자리가 하나 있어요. 곧은 팔의 핀 머리를 그 넓은 자리에 넣어요. "
        "그러면서 가운데 구멍의 네모난 홈 둘을 굴대의 귀에 맞춰 끝까지 밀어요.",
        "굽은 홈 팔의 짧은 팔을 시계 반대 방향으로 돌려 왼쪽 아래를 보게 해요. 핀이 넓은 자리에서 나와 좁은 홈으로 들어가요. 이제 핀 머리가 홈에 걸려요. "
        f"굴대 옆의 둥근 틈으로 받침판 구멍이 보여요. {SK_STOP} mm 꼬치 1개를 그 틈으로 넣어 {H_STOP} 구멍에 꽂아요. 뒤판 뒤로 2 mm 나오게 밀어요. 이 멈춤 꼬치는 팔이 너무 많이 돌아 다시 빠지는 것을 막아요.",
        f"{SK_HAN} mm 꼬치 1개를 짧은 팔 끝의 구멍에 끝까지 밀어 넣어요. 이것이 손잡이예요.",
        "손잡이를 잡고 멈출 때까지 왼쪽 위로 밀었다가, 다시 멈출 때까지 오른쪽 아래로 밀어요. 고른 빠르기로 왔다 갔다 흔들며 곧은 팔을 보세요. 끝까지 가면 더 밀지 않아요. "
        "손을 놓으면 굽은 팔이 제 무게로 넘어가서 멈춤 꼬치에 툭 부딪혀요. 부러지지는 않지만, 멈출 때까지 잡고 있어요. 두 팔이 엇갈리는 곳에는 손가락을 넣지 않아요. 앞으로는 귀가, 도는 쪽으로는 멈춤 꼬치가 막아서 팔이 안 빠져요.",
    ],
    ask=[
        "손잡이를 고른 빠르기로 움직여 보세요. 곧은 팔이 거의 멈추는 때에 핀은 홈의 곧은 부분에 있나요, 굽은 부분에 있나요, 두 부분이 이어지는 곳에 있나요?",
        "홈이 모두 곧은 모양이라면 곧은 팔은 어떻게 움직일까요? 홈이 핀을 옆으로 미는 정도가 어디에서 달라지는지 생각해 보세요.",
    ],
    simplify=[
        f"자리: 두 축의 거리와 방향은 3D 모델과 같아요. 전체를 오른쪽으로 {SHIFT[0]:g} mm, 위로 {SHIFT[1]:g} mm 옮겼어요. 손잡이와 바닥판 사이에 손가락이 들어갈 자리를 만들려고요.",
        f"손잡이: 책 그림에는 손잡이가 없어요. 3D 모델에는 축에서 25 mm 떨어진 손잡이를 더했는데, 여기서는 {CR:g} mm 로 늘렸어요. 손잡이 끝만 비스듬히 밀어도 뻑뻑하게 잠기지 않아요.",
        f"굽은 홈 팔: 홈과 팔의 모양은 3D 모델과 같아요. 튼튼하게 하려고 둘레를 고르게 {GROW:g} mm 넓히고, 두께를 3 mm 에서 {J1 - J0:.1f} mm 로 늘렸어요. 팔 안쪽의 바늘처럼 뾰족한 끝은 둥글렸어요. 덜 기울게 가운데 통도 굵고 길게 했어요.",
        f"곧은 팔: 길이는 3D 모델과 같아요. 폭은 8~10 mm 에서 {2 * AW1:g}~{2 * AW0:g} mm 로, 두께는 2.5 mm 에서 {A1 - A0:g} mm 로 늘렸어요. 가운데 통도 조금 굵게 했어요. 손으로 붙잡아도 부러지지 않아요.",
        f"핀: 지름을 8 mm 에서 {2 * PIN_R:.1f} mm 로 조금 늘려서 홈 속에서 덜 헛돌게 했어요. 3D 모델은 핀 앞에 고리를 따로 끼워 빠지지 않게 해요. 여기서는 핀 끝을 넓은 머리로 만들고, 굽은 홈에 머리가 지나갈 넓은 자리를 하나 뚫었어요. 핀은 흔들리는 동안 그 자리까지 가지 않아요.",
        "축: 3D 모델은 축 끝을 너트로 막아요. 여기서는 굴대의 귀에 팔을 돌려 걸어요. 굽은 홈 팔의 축은 3D 모델에서 팔과 함께 돌지만, 여기서는 굴대가 멈춰 있고 팔만 돌아요. 굵기도 지름 5 mm 에서 "
        f"{2 * SH_R:.1f} mm 로 늘려서 흔들려도 안 부러져요.",
        "받침판: 책에는 없어요. 굴대 둘을 튼튼히 세우고, 꼬치가 뒤판에서 안 뽑히게 하려고 더했어요. 3D 모델의 받침대는 뒤판과 바닥판이 대신해요.",
        "뺀 것: 3D 모델의 두 팔 위에 있는 노란 띠는 만들지 않았어요.",
        f"멈춤 꼬치와 둥근 틈: 책에는 없어요. 굽은 홈 팔이 3D 모델과 같은 {T_HI - T_LO:.0f}도만 흔들리고 빠지지 않게 더했어요.",
        f"헛도는 양: 핀이 홈보다 조금 가늘어서 곧은 팔은 {LASH_S:.1f}도쯤 놀아요. 손잡이는 방향을 바꿀 때 {LASH_J0:.0f}도에서 {LASH_J1:.0f}도쯤 헛돌아요. 곧은 팔이 거의 멈추는 자리에서 가장 많이 헛돌아요.",
        "흔드는 힘: 3D 모델은 굽은 팔을 시계추처럼 고르게 흔들어요. 여기서는 손으로 흔드니 빠르기가 조금씩 달라요. 굽은 팔은 무거운 쪽이 축보다 위에 있어서 손을 놓으면 넘어가요. 3D 모델의 팔도 같은 모양이라 무거운 쪽이 위에 있지만, 늘 흔들어 주니 안 넘어가요. 곧은 팔을 밀어서 굽은 팔을 움직이기는 어려워요. 이 장치는 굽은 팔 쪽에서 움직여요.",
    ],
    note="벽을 네 겹 이상, 채움을 15퍼센트 이상으로 뽑아요. 굴대와 핀은 가늘게 서 있으니 채움을 더 높이면 더 튼튼해요. 받침판이 크니 바닥에 잘 붙는지 첫 층을 보세요. 세 부품 모두 서포트가 필요 없어요.",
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


def check():
    rows = []
    add = lambda n, ok, tx: rows.append(K.row(n, ok, tx))   # noqa: E731
    ks, S_, holes = _KS, GUIDE["steps"], (H_STOP,) + H_PEG
    lo_x, hi_x, lo_y, hi_y = extent()
    d_o = (O2[0] - O1[0]) / SC, (O2[1] - O1[1]) / SC
    add("자리: 꼬치가 뒤판 구멍에, 움직이는 부품과 받침판이 뒤판 안, 두 축의 자리 관계가 원본과 같음",
        all(K.name_of(*K.hole(n)) == n for n in holes) and lo_x >= K.BOARD_X[0] and hi_x <= K.BOARD_X[1] and hi_y <= K.BOARD_Y[1] and lo_y >= K.BASE_TOP and math.dist(d_o, (2.52, 1.28)) < 1e-9,
        f"멈춤 {H_STOP}, 받침 꼬치 {'·'.join(H_PEG)}. 가로 {lo_x:.1f}~{hi_x:.1f}, 세로 {lo_y:.1f}~{hi_y:.1f} mm(뒤판 {K.BOARD_X[0]:g}~{K.BOARD_X[1]:g}, {K.BASE_TOP:g}~{K.BOARD_Y[1]:g}). 두 축 사이 가로 {d_o[0] * SC:.0f}, 세로 {d_o[1] * SC:.0f} mm")
    er, lash = solid_kin()
    tab = {0.0: 182.31, 9.88: 180.56, -28.08: 185.36, -61.49: 193.41, -69.63: 195.56}      # 설계표 203.md 의 수치 확인 표
    te = max(abs(pose(a)["th2"] - b) for a, b in tab.items())
    s0, s1 = stop_solid()
    add("원본과 같은 움직임: 굽은 팔 80도(-70~+10)에 곧은 팔 15.1도, 빠르기 비 0.05~0.27, 멈춤 꼬치가 원본 범위 바로 밖에서 막음",
        er < 0.02 and te < 0.02 and abs(ks["hi"] - ks["lo"] - 15.1) < 0.1 and abs(ks["rmin"] - 0.0465) < 0.002 and abs(ks["rmax"] - 0.266) < 0.002 and T_LO - 0.6 < s0 < T_LO and T_HI < s1 < T_HI + 0.6,
        f"곧은 팔 {ks['lo']:.1f}~{ks['hi']:.1f}도(폭 {ks['hi'] - ks['lo']:.1f}), 핀 세로 이동 {ks['move']:.1f} mm(원본 0.58 곱하기 50 = 29), 비 {ks['rmin']:.3f}(굽은 팔 {ks['slow']:.0f}도)~{ks['rmax']:.3f}. 설계표 다섯 자세와 어긋남 {te:.3f}도. "
        f"실제 입체를 홈 벽에 닿을 때까지 돌려 잰 가운데 각이 식과 어긋남 {er:.4f}도(17자세). 입체를 돌려 멈춤 꼬치에 닿는 각 {s0:.2f}·{s1:.2f}도")
    v1, w1, n1 = nominal_overlaps()
    add("실제 입체끼리 겹침 0(멈춤 끝에서 끝까지)", v1 <= TOL_V, f"{n1}자세 모든 부품·꼬치·뒤판·바닥판 쌍 겹침 최대 {v1:.4f} 세제곱 mm {w1}")
    pv, pw, seen = play_hits()
    add("놀음: 두 부품이 저마다 나쁜 쪽으로 움직여도 이웃과 안 닿음(여덟 방향, 앞뒤 다섯 자리)", pv <= TOL_V and stop_clear() > 0.2 and slot_side() <= TOL_V,
        f"겹침 최대 {pv:.4f} {pw}. 7 mm 안의 쌍: " + ", ".join(f"{p}~{q}" for p, q in seen) + ". 움직이는 거리(옆·앞·뒤 mm): " + ", ".join(f"{k} {v[0]:.1f}·{v[1]:.1f}·{v[2]:.1f}" for k, v in deltas().items() if max(v) > 0.35)
        + f". 기울어도 멈춤 꼬치의 앞쪽은 {stop_clear():.2f} mm 떨어져 뿌리 가까이만 닿음. 굽은 팔이 구멍 틈만큼 옆으로 밀려도 멈춤 꼬치와 둥근 틈 옆벽의 겹침 {slot_side():.4f}")
    lm, each, mech = lock_mu()
    add(f"어느 자리에서도 안 끼임: 잠기기 시작하는 마찰 계수 {LOCK_NEED:g} 이상", lm >= LOCK_NEED,
        f"모든 접촉(두 굴대의 옆과 앞뒤 면, 핀과 홈)에 같은 마찰: 전체 {lm:.3f}, 핀과 곧은 팔만 {mech:.2f}(핀이 홈의 앞이나 뒤 모서리만 닿을 때, 구르지 않고 미끄러짐). 손이 손잡이를 미는 아홉 경우(가까이·끝 7.5 mm 안·맨 끝 곱하기 곧게·축 쪽 15도·앞뒤 15도) " + "·".join(f"{v:.2f}" for v in each))
    n0 = {m: hand_need(m, 1.0) for m in (0.2, 0.3, 0.5)}
    n2 = {(m, z): hand_need(m, 0.0, z) for m in (0.5, 0.77) for z in (0.0, 2.0)}
    add("손 10 뉴턴으로 넉넉히 돌아감(핀 자리에 1 뉴턴 짐, 마찰 0.5 에서 1.5배 이상)", all(v is not None and v * 1.5 <= HAND for v in n0.values()), "가장 나쁜 자리·나쁜 손 방향에서 드는 힘: " + ", ".join(f"마찰 {m} {v:.2f} 뉴턴" for m, v in n0.items()))
    add("1초에 두 번 흔들어도 돌아감(부품 무게와 빨라짐을 모두 걸고, 여유는 마찰 0.5 에서 5배·0.77 에서 1.1배 이상)",
        all(v is not None and v * (5.0 if m == 0.5 else 1.1) <= HAND for (m, _), v in n2.items()), ", ".join(f"마찰 {m} {'1초 두 번' if z else '천천히'} {v:.2f} 뉴턴" for (m, z), v in n2.items()))
    kp, cv = keep_report(), ear_cover()
    add("손으로 당겨도 안 빠짐: 모양이 막음(입체를 옮겨 처음 닿는 곳부터)", all(z < 1.2 and v > 0.3 for _, z, v in kp),
        "; ".join(f"{n} {f'{z:.2f} mm 에서 닿고 ' if z else ''}{v:.2f}" for n, z, v in kp) + " 세제곱 mm 넘게 걸림. 멈춤 꼬치를 앞으로 당기는 부품은 없음")
    add("귀: 끼우는 각에서만 열쇠 홈을 지나고, 일하는 동안 늘 5 제곱 mm 넘게 덮음", min(cv[:2]) >= 5.0 and max(cv[2:]) < 0.01, f"귀 하나가 덮는 넓이 최소: 굽은 팔 {cv[0]:.1f}, 곧은 팔 {cv[1]:.1f} 제곱 mm. 끼우는 각에서 {cv[2]:.3f}·{cv[3]:.3f}")
    st, fe, f2, im = stress_rows(), fem_stress(), fem_stress(3.0, 0.9), impact()
    N = max(p[3] * math.hypot(*p[4]) for p in pin_peak())
    add(f"부러지지 않음(마찰 0·0.2·0.3·0.5, 1도마다, 거의 멈추는 자리는 0.1도마다): 층 사이 {LIM_X:.2f}, 눕힌 판 굽힘 {LIM_P:.1f}, 꼬치 {LIM_SK:.1f} 메가파스칼 아래", all(s_ <= l_ for _, s_, l_ in st) and fe[5] == f2[5] == 0 and abs(fe[0] / f2[0] - 1) < 0.05,
        f"경우: 곧은 팔을 {HOLD:g} 뉴턴까지 붙잡고 굽은 팔의 가장 먼 끝이나 손잡이를 10 뉴턴으로 억지로 밂(핀 {N:.0f} 뉴턴), 어느 끝이든 앞으로 10 뉴턴(귀 하나 {max(ear_loads()):.0f} 뉴턴), 멈춤 꼬치에 닿은 채 더 밂. "
        f"굽은 팔 판은 윤곽에 맞춘 세모로 나눔: {f2[4]}개 {f2[0]:.2f}, {fe[4]}개 {fe[0]:.2f}(촘촘히 해도 거의 같음), 가장 센 곳은 축에서 {fe[1][0]:g}, {fe[1][1]:g} mm. "
        f"손을 놓으면 {im['top']:.0f}도 언저리에서 -70도 쪽으로 {im['fall'][0]:.1f}, +10도 쪽으로 {im['fall'][1]:.2f} 뉴턴밀리미터의 일로 넘어감. 가만히 놓을 때 부딪히는 힘 {im['F0']:.0f}, 1초에 두 번 흔들다 놓을 때 {im['F']:.0f} 뉴턴. " + "; ".join(f"{n} {s_:.1f}(한계 {l_:.1f})" for n, s_, l_ in st))
    ap_ = anchor_pull()
    add(f"받침 꼬치({'·'.join(holes)})가 안 뽑힘: 꼬치 하나에 {PEG_PULL / 1.1:.1f} 뉴턴 아래(n134 와 같은 셈)", max(ap_.values()) <= PEG_PULL / 1.1, ", ".join(f"{k} {v:.1f} 뉴턴" for k, v in ap_.items()) + ". 손 10 뉴턴은 비스듬한 쪽까지 26방향")
    g, who, at = finger_scan()
    add(f"손잡이: 축에서 18 mm 이상, 8 mm 이상 물림({J1 - HS:.1f}), 꼬치 끝 {TIP:g} mm 이내, 손가락(지름 16, 끝 15 mm)이 다른 것과 {FING_NEED:.1f} mm 이상",
        CR >= 18 and J1 - HS >= 8 and Z_TIP <= TIP and g >= FING_NEED, f"축에서 {CR:g}, 끝 {Z_TIP:.1f}, 가장 가까운 것 {who} {g:.1f} mm({at:.0f}도)")
    rs = pinches()
    pg, ps, thin = dict(zip((0.0, 0.3, -0.3), rs)), rs[3][0], rs[4][0]
    p0, cov, wid = pg[0.0]
    tell = lambda d: "; ".join(f"{a}~{b} {v[0]:.1f} 뉴턴(굽은 팔 {v[1]}도, 벌어진 각 {v[2]:.0f}도)" for (a, b), v in sorted(d.items(), key=lambda q: -q[1][0])) or "없음"   # noqa: E731
    most = lambda d: max([v[0] for v in d.values()], default=0.0)   # noqa: E731
    add(f"손가락 끼임(공통 셈): 지름 16 손가락이 들어갔다가 12 까지 눌리는 모든 자리에서 {PINCH_LIM:.1f} 뉴턴 아래, 윤곽이 0.3 mm 크거나 작아도", all(most(v[0]) <= PINCH_LIM for v in pg.values()),
        f"멈춤 끝에서 끝까지 {(END_HI - END_LO) / (NP - 1):.2f}도마다 두 방향, 판·바닥까지 모든 짝, 손은 굽은 팔의 가장 먼 끝을 밂. {tell(p0)}. 0.3 mm 크게 {most(pg[0.3][0]):.1f}, 작게 {most(pg[-0.3][0]):.1f}. "
        f"뺀 자리: 다른 몸에 이미 덮여 그 짝에서 셈 {cov[0]} 곳(12 를 지나는 한 걸음만 본 큰 쪽 값 {cov[1]:.0f}), 90도 넘게 벌어져 밀려남 {wid[0]} 곳({wid[1]:.0f}). 두 예외를 다 끄고 16 에서 12 까지 길 전체로 세면 가장 센 짝 {tell(dict(sorted(ps.items(), key=lambda q: -q[1][0])[:1]))}. "
        f"굽은 홈(폭 {2 * HW:.1f})과 둥근 틈(폭 {2 * ARC_HW:.1f})에는 손가락이 안 들어감. 가는 손끝이 홈에 조금 들어가도 핀 옆에 늘 {slot_room():.1f} mm 가 남아 핀과 홈 끝 사이에 안 눌림. 참고(판정에 안 넣음), 가는 손가락 지름 10 이 7.5 까지 눌릴 때: {tell(thin)}")
    ap = assembly_path()
    w = max(v for _, v in ap)
    low = min(_place(jarm_local(), KEY1 + e, *O1).bounding_box()[1] for e in (-3.0, 0.0, 3.0)) - CLR - K.BASE_TOP      # 구멍 틈만큼 처지고 3도 어긋나게 들었을 때
    add("조립 순서대로 끼울 때 걸리는 데 없음(실제 입체를 움직임), 굽은 홈 팔을 3도 어긋나게 들고 끼워도 바닥판에서 1 mm 넘게 떨어짐", w <= TOL_V and low > 1.0, ", ".join(n for n, _ in ap) + f": 겹침 최대 {w:.4f} 세제곱 mm. 끼우는 각: 곧은 팔 {KEY2:g}도, 굽은 홈 팔 {KEY1:.1f}도. 끼울 때 굽은 홈 팔의 아래 끝은 바닥판에서 가장 나쁠 때 {low:.1f} mm")
    wl = _walls()
    add(f"살 두께 {K.MIN_WALL:g} mm 이상(0.5 mm 높이마다 단면)", min(wl.values()) >= K.MIN_WALL, ", ".join(f"{q['label'].split('(')[0]} {wl[q['file']]:.2f}" for q in PARTS))
    tips = {"손잡이": Z_TIP, "멈춤": SK_BACK + SK_STOP, "받침": SK_BACK + SK_AN}
    add("꼬치 길이 5 mm 단위·15 이상, 뒤판 뒤로 2 mm, 멈춤 꼬치는 굽은 팔 앞으로 5 mm 쯤, 받침 꼬치는 받침판 앞면과 나란함",
        all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_BACK == -K.BOARD_T - 2.0 and 3.0 <= tips["멈춤"] - J1 <= 7.0 and abs(tips["받침"] - Z_BASE) < 1e-9, f"{CUT_TXT}; " + ", ".join(f"{k} 꼬치 끝 {x:.1f}" for k, x in tips.items()))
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
    ok = not bad and dict(cut) == used and all(q["count"] == len(q["at"]) for q in SKEWERS if q["at"]) and 5 <= len(S_) <= 9 and all(h in S_[1] + S_[4] for h in holes)
    add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, (f"맞음. 입체로 잰 헛도는 양: 곧은 팔 {LASH_S:.2f}도, 손잡이 {LASH_J0:.1f}~{LASH_J1:.1f}도(학생 글에 적음)" if ok else f"틀림 {bad} {cut} {used}"))
    return rows


# ═════════════════ 그림 ═════════════════
def front_proj(m):
    """앞에서 본 모양(뚫린 구멍은 비움)"""
    return K.D.man_plan(m)


def side_proj(m):
    return K.D.man_project(m.rotate((0, 90, 0)))


SKC = ("#c8a165", "#6b4f2a")
COL = {"받침판": ("#fde3c4", "#b45309"), "곧은 팔": ("#93c5fd", "#1e40af"), "굽은 홈 팔": ("#86efac", "#166534")}
BASE_HI, HEAD_HI = ("#fdba74", "#b45309"), ("#3b82f6", "#1e3a8a")
ORDER = ("받침판",) + tuple(PEG_NAMES.values()) + ("곧은 팔", "굽은 홈 팔", "멈춤 꼬치", "손잡이 꼬치")


def tops(t):
    """앞에서 보이는 끝: 두 굴대의 귀, 핀 머리"""
    return ear_plan(E1, O1), ear_plan(E2, O2), circ(HEAD_R, t["P"])


def _paint(f, t, proj, op=0.95):
    d = all_solids(t)
    e1, e2, hd = tops(t)
    for k in ORDER:
        f.path(proj(d[k]), *COL.get(k, SKC), 0.9, op)
        if proj is front_proj and k == "곧은 팔":
            f.path(e2, *BASE_HI, 0.8, op)
        if proj is front_proj and k == "굽은 홈 팔":
            f.path(e1, *BASE_HI, 0.8, op)
            f.path(hd, *HEAD_HI, 0.8, op)


def draw_assembly():
    f = K.Fig(1220, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 오른쪽에서 본 모습(오른쪽)", "h", "start", px=True)
    f.text(20, 48, "부품마다 색을 달리했어요. 파란 이름 = 꼬치 구멍. 빨간 점선 = 손잡이를 양쪽 끝까지 밀었을 때의 두 팔. 갈색 점선 = 팔 뒤에 가려진 꼬치", "s", "start", px=True)
    f.at(400, 640, 3.0)
    xa, _, xb, _ = f.board()
    f.path(box(xa - 8, 0, xb + 8, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.2)
    f.text(xb - 10, 2.4, "바닥판", "s", "end")
    t = pose(-30.0)
    _paint(f, t, front_proj)
    for a in (T_LO, T_HI):
        q = movers(pose(a))
        for k in ("굽은 홈 팔", "곧은 팔"):
            f.path(Polygon(max(getattr(front_proj(q[k]), "geoms", [front_proj(q[k])]), key=lambda g: g.area).exterior), "none", "#dc2626", 0.8, 0.8, dash="4 3")
    for h in H_PEG[1:]:
        f.skewer_end(*K.hole(h), h, dy=-7.0)
    f.path(circ(K.SKEWER_D / 2, K.hole(H_PEG[0])), "none", "#6b4f2a", 1.0, dash="2 2")      # 굽은 홈 팔에 가려진 받침 꼬치
    f.text(*(np.array(K.hole(H_PEG[0])) + (0.0, -7.0)), H_PEG[0], "hn")
    f.skewer_end(*SS, H_STOP, dy=5.0)
    h = hand_at(-30.0)
    q = rot(slot_pt(0.0), -30 * DEG)
    f.label(O1[0] + q[0], O1[1] + q[1], 44, 70, "굽은 홈", "start")
    f.label(-78, 100, -92, 150, "굽은 홈 팔", "middle")
    f.label(30, 133, 20, 165, "곧은 팔", "middle")
    f.label(t["P"][0], t["P"][1], -30, 165, "핀 머리", "middle")
    f.label(O2[0], O2[1], 100, 100, "굴대의 귀", "middle")
    f.label(SS[0], SS[1], 26, 54, "멈춤 꼬치(둥근 틈 속)", "start")
    f.label(h[0], h[1], -40, 20, "손잡이 꼬치", "start")
    f.label(50, 100, 60, 86, "받침판", "start")
    f.arc_arrow(O1[0], O1[1], CR + 10, -150, -85)
    f.text(790, 96, "오른쪽에서 본 모습(왼쪽 뒤판, 오른쪽 앞)", "t", "start", px=True)
    f.at(860, 640, 3.0)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T, 0, 54, K.BASE_TOP), "#cdb18a", "#9a7b4f", 1.0)
    _paint(f, t, side_proj, 0.8)
    f.label(4, 158, 42, 160, "받침판", "start")
    f.label(20, O2[1], 42, 146, "곧은 팔과 굴대", "start")
    f.label(24, t["P"][1], 42, 130, "핀 머리", "start")
    f.label(20, 108, 42, 114, "굽은 홈 팔", "start")
    f.label(26, SS[1], 42, 98, "멈춤 꼬치", "start")
    f.label(46, h[1], 56, 54, "손잡이", "start")
    f.text(20, 690, "손잡이를 똑같이 20도씩 움직일 때(왼쪽에서 오른쪽으로). 곧은 팔이 움직이는 각은 그때마다 달라요", "t", "start", px=True)
    prev = None
    for i, a in enumerate((T_LO, -50.0, -30.0, T_HI - 20.0, T_HI)):
        p = pose(a)
        f.at(150 + 236 * i, 905, 1.05)
        q = movers(p)
        f.path(front_proj(q["곧은 팔"]), *COL["곧은 팔"], 0.8)
        f.path(front_proj(q["굽은 홈 팔"]), *COL["굽은 홈 팔"], 0.8, 0.85)
        e1, e2, hd = tops(p)
        for g, c in ((e1, BASE_HI), (e2, BASE_HI), (hd, HEAD_HI)):
            f.path(g, *c, 0.7)
        f.path(circ(K.SKEWER_D / 2, hand_at(a)), *SKC, 0.7)
        f.text(150 + 236 * i, 924, "처음" if prev is None else f"곧은 팔이 {abs(p['th2'] - prev):.1f}도 움직임", "s", "middle", px=True)
        prev = p["th2"]
    K.notes(f, 954, [f"● 굽은 홈 팔을 {T_HI - T_LO:.0f}도 흔들면 곧은 팔은 {_KS['hi'] - _KS['lo']:.0f}도 흔들려요. 핀이 홈의 곧은 부분과 굽은 부분이 이어지는 곳을 지날 때 곧은 팔이 거의 멈춰요.",
                     "● 뒤에서 앞으로: 받침판, 곧은 팔, 굽은 홈 팔, 핀 머리와 굴대의 귀."], x=20)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1180, 760)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    S = 2.6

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

    put(base_make(), 290, 240, "받침판", [f"굴대 지름 {2 * SH_R:g}, 끝에 귀 둘. 두 굴대 사이 가로 {O2[0] - O1[0]:.0f}, 세로 {O2[1] - O1[1]:.0f}", "꼬치 구멍 넷"])
    put(jarm_make(), 860, 240, "굽은 홈 팔", [f"홈 폭 {2 * HW:.1f}, 넓은 자리 지름 {2 * KEYH:g}, 손잡이는 축에서 {CR:g}", "앞면이 바닥으로 가서 그림에서는 위아래가 뒤집혀 보여요"])
    put(sarm_make(), 290, 580, "곧은 팔", [f"축에서 핀까지 {LS:.1f}, 핀 지름 {2 * PIN_R:g}, 핀 머리 지름 {2 * HEAD_R:g}"])
    K.notes(g, 710, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 없음.", "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T, k0, t = GUIDE["steps"], key_pose(), pose(-30.0)
    b_ = [front_proj(base_asm()), circ(SH_R, O1), circ(SH_R, O2), ear_plan(E1, O1), ear_plan(E2, O2)]
    s = lambda a: front_proj(_place(sarm_local(), a, *O2))   # noqa: E731
    j = lambda a: front_proj(_place(jarm_local(), a, *O1))   # noqa: E731
    pegs, e1, e2 = list(H_PEG), ear_plan(E1, O1), ear_plan(E2, O2)
    hk, ht = circ(HEAD_R, k0["P"]), circ(HEAD_R, t["P"])
    han = circ(K.SKEWER_D / 2, hand_at(-30.0))
    o5 = b_ + [s(t["th2"]), e2]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=b_, sk=pegs),
        dict(cap=T[2], new=[s(k0["th2"]), e2, circ(HEAD_R, k0["P"])], old=b_, sk_old=pegs, spin=[(O2[0], O2[1], 26, 100, 172)], text=[(8, 146, "세워서 끼우고 눕히기")]),
        dict(cap=T[3], new=[j(KEY1), e1, hk], old=b_ + [s(k0["th2"]), e2], sk_old=pegs),
        dict(cap=T[4], new=[j(-30.0), e1, ht], old=o5, sk=[H_STOP], sk_old=pegs, spin=[(O1[0], O1[1], CR + 11, 165, 232)],
             stack=[("뒤판", 6.0, "board"), ("받침판", Z_BASE, "old"), ("굽은 홈 팔", J1 - Z_BASE, "new"), ("", SK_BACK + SK_STOP - J1, "gap")], stack_title="멈춤 꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"),
        dict(cap=T[5], new=[han], old=o5 + [j(-30.0), e1, ht], sk_old=pegs + [H_STOP],
             stack=[("굽은 홈 팔", J1 - HB, "old"), ("손잡이", Z_TIP - J1, "gap")], stack_title="손잡이 꼬치 옆모습(왼쪽 뒤, 오른쪽 앞)"),
        dict(cap=T[6], old=o5 + [j(-30.0), e1, ht, han], sk_old=pegs + [H_STOP], spin=[(O1[0], O1[1], CR + 11, -122, -80), (O1[0], O1[1], CR + 11, -128, -165), (O2[0], O2[1], 88, 180, 189), (O2[0], O2[1], 66, 190, 178)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=370,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 앞에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d(at=None):
    """입체 단계 그림. 그리는 도구는 한 번 놓은 조각을 다음 단계에서 못 옮기므로, 팔을 끼우는 자세가 다른 3·4단계는 자세를 바꿔 따로 그려 그 장만 씀:
    환경 변수 MM507_203_POSE=3(곧은 팔을 세움), 4(끼우는 각의 굽은 팔과 눕힌 곧은 팔), 없으면 다 끼운 자세(1·2·5·6·7단계)"""
    T, st, k0 = GUIDE["steps"], statics(), key_pose()
    at = at or os.environ.get("MM507_203_POSE", "")
    pr = lambda f_, m: dict(kind="print", file=f"203-{f_}.stl", solid=m)   # noqa: E731
    sk = lambda ln, at_, m: dict(kind="skewer", len=ln, at=at_, solid=m)   # noqa: E731
    d = movers(k0 if at else pose(-30.0))
    if at == "3":
        d["곧은 팔"] = _place(sarm_local(), KEY2, *O2)
    return dict(turn=0, view=dict(az=-28, el=18, zoom=1.0), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"])] + [sk(SK_AN, h, st[n]) for h, n in PEG_NAMES.items()]),
        dict(text=T[2], add=[pr("arm", d["곧은 팔"])]),
        dict(text=T[3], add=[pr("slotarm", d["굽은 홈 팔"])]),
        dict(text=T[4], add=[sk(SK_STOP, H_STOP, st["멈춤 꼬치"])]),
        dict(text=T[5], add=[sk(SK_HAN, "손잡이", d["손잡이 꼬치"])]),
        dict(text=T[6], add=[]),
    ])
