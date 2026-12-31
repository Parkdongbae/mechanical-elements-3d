# 352 중국식 윈들러스(다른 배열) — 출력만으로 만들기(구멍판). 3D 모델 src/mm507/models/m352.ts, 설계표 docs/mm507-sheets/352.md.
# 지름이 다른 두 홈(굵은 통, 가는 통)이 한 몸으로 돌고, 실 하나가 두 통에 서로 반대로 감겨 있다. 실은 왼쪽 고정 도르래, 추가 달린 움직도르래,
# 오른쪽 고정 도르래를 차례로 지난다. 반시계로 한 바퀴 돌리면 굵은 통이 감는 길이에서 가는 통이 푸는 길이를 뺀 만큼만 실이 짧아져 추가 그 절반쯤 오른다.
# 원본과 가장 다른 점: 통의 축을 뒤판에서 앞으로 나오게 돌렸다(원본은 가로축). 그래야 모든 바퀴와 실이 앞에서 보이고 굵기 차이가 두 원으로 보인다.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 통 각은 반시계가 +. n 은 시작에서 돌린 바퀴 수.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402

NO = 352
NAME = "중국식 윈들러스(다른 배열)"
MODEL = "m352"
DEG = math.pi / 180
TAU = 2 * math.pi

# ═════════════════ 자리 ═════════════════
O = (3.0, 60.0)                                          # 통 축(틀 한 몸 굴대)
H_PL, H_PR, H_SIGHT = "I15", "M15", "K10"                # 왼쪽, 오른쪽 고정 도르래 축 / 시작할 때 움직도르래 축이 겹치는 구멍
H_FR = ["G2", "O2", "G3", "O3", "G7", "O7", "H14", "N14"]                          # 틀만 붙드는 꼬치
FL, FR_ = K.hole(H_PL), K.hole(H_PR)
R1, R2 = 19.0, 13.0                                      # 실 가운데 반지름: 굵은 통, 가는 통
RF, RM = 8.0, 7.0                                        # 실 가운데 반지름: 고정 도르래, 움직도르래
THREAD_R = 0.45                                          # 겹침을 볼 때의 실 반지름
N_MAX = 1.0                                              # 시작에서 더 감는 바퀴 수
S1, S2 = 1.0, 2.0                                        # 시작할 때 감겨 있는 바퀴 수(굵은 통, 가는 통)
H0 = FL[1] - K.hole(H_SIGHT)[1]                          # 시작할 때 고정 도르래 축에서 움직도르래 축까지

# ── 앞뒤(뒤판 앞면이 0) ──
ZF = 4.0                                                 # 틀 판 앞면
ZD0 = 6.4                                                # 통 뒷면
Z_BF = 8.4                                               # 뒤 턱 앞면 = 굵은 통 바닥 시작
Z_B1 = 11.6                                              # 굵은 통 바닥 끝
Z_C1 = 14.6                                              # 가운데 턱 비탈 끝
Z_S0 = 15.1                                              # 가는 통 바닥 시작
Z_S1 = 18.3
Z_FF = 21.3                                              # 앞 턱 앞면
Z_A0, Z_A1 = 23.3, 29.3                                  # 손잡이 팔
Z_HEX = 29.2                                             # 육각 돌기 끝 = 굴대 끝
Z_CAP0, Z_CAP1 = 29.5, 31.5                              # 누름 원판
Z_TIP = 60.0                                             # 손잡이 끝
RB, RC1, RS, RFF, RSH = 23.0, R1 + 2.5, R2 - 0.5, R2 + 2.5, 8.8       # 뒤 턱, 가운데 턱, 가는 통 바닥, 앞 턱, 어깨
HEX = 15.0                                               # 육각 돌기 맞변
PIN_R = 4.73
BORE_R = 4.93
THRUST_R = 6.0                                           # 통이 앞뒤로 닿는 턱과 원판 돌기의 반지름
R_C = 18.0                                               # 손잡이 반지름
KNOB_R = 4.5
Z_GRIP = Z_TIP - 7.5
ARM0 = 90.0                                              # 시작할 때 손잡이 팔 방향(위)
CAP_R = 9.0

ZL, ZR_ = 11.0, 17.0                                     # 왼쪽, 오른쪽 실이 지나는 높이
PW = 6.0                                                 # 고정 도르래 두께
ZPL = (8.2, 8.2 + PW)
ZPR = (14.2, 14.2 + PW)
PRO, PRB = 9.5, RF - 0.5                                 # 고정 도르래 바깥, 홈 바닥
MRO, MRB, MW = 8.25, RM - 0.5, 5.0                       # 움직도르래 바깥, 홈 바닥, 두께
YAW = math.atan((ZR_ - ZL) / 2 / 12.0) / DEG             # 움직도르래가 위에서 볼 때 돌아간 각
ZM = (ZL + ZR_) / 2

# ── 움직도르래 틀과 추(원점: 바퀴 축) ──
CH_IN, CH_OUT = MW / 2 + 0.3, MW / 2 + 2.3               # 옆판 안쪽, 바깥
WT_HW = 12.0                                             # 추 반폭
WT_Y0, WT_Y1 = -23.0, -9.4

SK_PEG, SK_PL, SK_PR, SK_HUB, SK_MW = 15, 25, 30, 15, 15
MASS_FILL = 1.0
RHO, G9 = 1.24e-3, 9.81e-3


# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=64):
    return K.prism(circ(r, c, n), z0, z1)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def rev(pts, seg=128):
    return mf.Manifold.revolve(mf.CrossSection([[(float(a), float(b)) for a, b in pts]], mf.FillRule.NonZero), seg)


def teardrop(cx, cy, r):
    k = r * math.sqrt(0.5)
    return unary_union([circ(r, (cx, cy)), Polygon([(cx - k, cy + k), (cx, cy + r * math.sqrt(2)), (cx + k, cy + k)])])


# ═════════════════ 실과 도르래(닫힌 식) ═════════════════
def tangent_out(c1, r1, c2, r2, side):
    """두 원의 바깥 접선에서 접점의 바깥 방향(도). side -1: 왼쪽, +1: 오른쪽"""
    dx, dy = c2[0] - c1[0], c2[1] - c1[1]
    d = math.hypot(dx, dy)
    base, off = math.atan2(dy, dx) / DEG, math.acos((r1 - r2) / d) / DEG
    for a in (base + off, base - off):
        if math.cos(a * DEG) * side > 0:
            return (a + 180.0) % 360.0 - 180.0
    raise ValueError("접선 없음")


PHI_L = tangent_out(O, R1, FL, RF, -1) % 360.0           # 굵은 통과 왼쪽 도르래 접점의 방향(약 189도)
PHI_R = tangent_out(O, R2, FR_, RF, 1)                   # 가는 통과 오른쪽 도르래(약 -9도)


def v_geom(h):
    """고정 도르래 축에서 h 아래에 움직도르래가 있을 때: (곧은 가닥 길이, 수직에서 기운 각 도)"""
    d = (FR_[0] - FL[0]) / 2
    c = math.hypot(d, h)
    lt = math.sqrt(c * c - (RF + RM) ** 2)
    th = math.atan2(d, h) - math.asin((RF + RM) / c)
    return lt, th / DEG


def v_len(h):
    """두 고정 도르래 접점 사이에서 h 에 따라 바뀌는 실 길이"""
    lt, th = v_geom(h)
    fixed = RF * (math.pi - th * DEG)                    # 왼쪽 점(180도)에서 떠나는 점까지
    moving = RM * (math.pi - 2 * th * DEG)
    return 2 * lt + 2 * fixed + moving


@lru_cache(None)
def h_of(n):
    target = v_len(H0) - TAU * n * (R1 - R2)
    lo, hi = 17.0, 120.0
    for _ in range(60):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if v_len(m) > target else (m, hi)
    return (lo + hi) / 2


def y_m(n):
    return FL[1] - h_of(float(n))


MX = (FL[0] + FR_[0]) / 2
RISE1 = y_m(1.0) - y_m(0.0)                              # 첫 한 바퀴에 오르는 높이
RISE = y_m(N_MAX) - y_m(0.0)


def yawed(x, y, n):
    """움직도르래 좌표(축이 원점, 바퀴 면 z = 0) → 조립"""
    c, s = math.cos(YAW * DEG), math.sin(YAW * DEG)
    return (MX + x * c, y_m(n) + y, ZM + x * s)


def rope_points(n, step=8.0):
    """실 가운데 선(조립 좌표): 뒤 턱 매듭, 굵은 통 감김, 왼쪽 도르래, 움직도르래, 오른쪽 도르래, 가는 통 감김, 앞 턱 매듭"""
    b = 360.0 * n
    a1 = PHI_L + b
    pts = [(*pol(R1, a1, O), ZD0 - 1.2), (*pol(R1, a1, O), Z_BF + 0.8)]
    t1 = 360.0 * (S1 + n)                                # 떠나는 점에서 매듭까지의 각
    k = int(t1 / step) + 1
    for i in range(k - 1, -1, -1):
        u = i / k
        pts.append((*pol(R1, PHI_L + t1 * u, O), ZL - (ZL - Z_BF - 0.8) * u))
    th = v_geom(h_of(float(n)))[1]
    end = th                                             # 왼쪽 도르래에서 떠나는 점의 바깥 방향
    k = 30
    pts += [(*pol(RF, PHI_L + (end - PHI_L) * i / k, FL), ZL) for i in range(k + 1)]
    a0, a1_ = 180.0 + end, 360.0 - end
    pts += [yawed(*pol(RM, a0 + (a1_ - a0) * i / k), n) for i in range(k + 1)]
    start = 180.0 - end
    pts += [(*pol(RF, start + (PHI_R - start) * i / k, FR_), ZR_) for i in range(k + 1)]
    t2 = 360.0 * (S2 - n)
    k = int(t2 / step) + 1
    for i in range(k + 1):
        u = i / k
        pts.append((*pol(R2, PHI_R - t2 * u, O), ZR_ - (ZR_ - Z_S0 - 0.8) * u if u < 0.7 else Z_S0 + 0.8 + (Z_S1 - 0.6 - Z_S0 - 0.8) * (u - 0.7) / 0.3))
    a2 = PHI_R - t2
    pts.append((*pol(R2, a2, O), Z_FF + 1.0))
    return pts


def cord(pts, r=THREAD_R):
    out = [mf.Manifold.batch_hull([mf.Manifold.sphere(r, 8).translate(tuple(map(float, p))) for p in (a, b)]) for a, b in zip(pts, pts[1:]) if math.dist(a, b) > 1e-6]
    return mf.Manifold.batch_boolean(out, mf.OpType.Add)


def path_len(pts):
    return sum(math.dist(a, b) for a, b in zip(pts, pts[1:]))


# ═════════════════ 틀(한 몸 굴대) ═════════════════
def plate_plan():
    """A 자 윤곽을 속까지 채운 판: 추가 지나는 뒤에 손가락이 걸릴 모서리가 없음"""
    return unary_union([K.stadium((-52.0, 16.0), (52.0, 16.0), 16.0), K.stadium((-30.0, 160.0), (30.0, 160.0), 16.0)]).convex_hull


def sight_mark():
    x, y = K.hole(H_SIGHT)
    return unary_union([box(x - 5.0, y - 0.6, x + 5.0, y + 0.6), box(x - 0.6, y - 5.0, x + 0.6, y + 5.0)])


def frame_holes():
    return [K.hole(h) for h in (*H_FR, H_PL, H_PR)]


@lru_cache(None)
def frame_asm():
    m = K.prism(plate_plan(), 0.0, ZF) + cyl(THRUST_R, ZF - 0.01, ZD0 - 0.2, O, 96) + cyl(PIN_R, ZF - 0.01, Z_HEX, O, 96)
    m -= cyl(K.FIT_D / 2, Z_CAP1 - SK_HUB, Z_HEX + 1, O)
    for c in frame_holes():
        m -= cyl(K.FIT_D / 2, -1, 20, c)
    return m - K.prism(sight_mark(), ZF - 0.8, ZF + 0.5)


# ═════════════════ 두 통(한 몸), 손잡이, 누름 원판, 도르래 ═════════════════
def slot(a, r0, r1, w=1.2):
    return K.stadium(pol(r0, a), pol(r1, a), w)


@lru_cache(None)
def drum_local():
    """두 통(축이 원점, 조립 높이 z 그대로, n = 0 의 각)"""
    prof = [(BORE_R, ZD0), (RB, ZD0), (RB, Z_BF), (R1 - 0.5, Z_BF), (R1 - 0.5, Z_B1), (RC1, Z_C1), (RC1, Z_S0), (RS, Z_S0), (RS, Z_S1),
            (RFF, Z_FF), (RSH, Z_FF), (RSH, Z_A0), (BORE_R, Z_A0)]
    m = rev(prof)
    m += K.prism(K.hex_shape(0, 0, HEX, PHI_R - 360 * S2).difference(circ(BORE_R, n=128)), Z_A0 - 0.01, Z_HEX)
    a1, a2 = PHI_L, (PHI_R - 360 * S2) % 360
    m -= K.prism(slot(a1, R1 - 0.1, RB + 2.0), ZD0 - 1, Z_BF + 0.01)          # 굵은 통 매듭 홈(뒤 턱을 가름)
    m -= K.prism(slot(a2, RS + 0.3, RFF + 2.0), Z_S1 - 0.01, Z_FF + 1)         # 가는 통 매듭 홈(앞 턱을 가름)
    return m


def arm_plan():
    return unary_union([circ(11.0), K.stadium((0.0, 0.0), pol(R_C, ARM0), 2 * KNOB_R + 2.0)])


@lru_cache(None)
def crank_local():
    hole = K.hex_shape(0, 0, HEX + 0.15, PHI_R - 360 * S2)
    return K.prism(arm_plan().difference(hole), Z_A0, Z_A1) + cyl(KNOB_R, Z_A1 - 0.01, Z_TIP, pol(R_C, ARM0), 96)


@lru_cache(None)
def cap_local():
    hole = K.fit_hole()
    return K.prism(circ(CAP_R, n=96).difference(hole), Z_CAP0, Z_CAP1) + K.prism(circ(THRUST_R, n=96).difference(hole), Z_CAP0 - 0.2, Z_CAP0 + 0.01)


def groove_wheel(ro, rb, w):
    h, run = w / 2, ro - rb
    pts = [(0.0, -h), (ro, -h), (ro, -0.5 - run), (rb, -0.5), (rb, 0.5), (ro, 0.5 + run), (ro, h), (0.0, h)]
    return rev(pts) - cyl(K.TURN_D / 2, -h - 1, h + 1)


@lru_cache(None)
def pulley_local():
    return groove_wheel(PRO, PRB, PW)


@lru_cache(None)
def wheel_local():
    return groove_wheel(MRO, MRB, MW)


def yoke_front():
    """앞 옆판: 좁은 목(바퀴 밑의 실이 보이게)"""
    neck = Polygon([(-2.5, WT_Y1 - 0.5), (2.5, WT_Y1 - 0.5), (2.5, -5.7), (4.1, -4.1), (-4.1, -4.1), (-2.5, -5.7)])      # 목 위를 45도로 벌려 뜬 면이 없게
    return unary_union([circ(5.8), neck, box(-2.5, -5.0, 2.5, 0.0)]).difference(teardrop(0.0, 0.0, K.FIT_D / 2))


def yoke_back():
    return unary_union([circ(5.8), box(-5.8, WT_Y1 - 0.5, 5.8, 0.0)]).difference(teardrop(0.0, 0.0, K.FIT_D / 2))


@lru_cache(None)
def block_local():
    """움직도르래 틀과 추(원점: 바퀴 축, 바퀴 면 z = 0)"""
    body = K.prism(box(-WT_HW, WT_Y0, WT_HW, WT_Y1), -CH_OUT, CH_OUT)
    return body + K.prism(yoke_front(), CH_IN, CH_OUT) + K.prism(yoke_back(), -CH_OUT, -CH_IN)


# ═════════════════ 놓인 입체 ═════════════════
def ring(c, z, t=2.0):
    return cyl(K.RING_OD / 2, z, z + t, c) - cyl(K.RING_D / 2, z - 1, z + t + 1, c)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def board_sk(c, length):
    return sk(c, -K.BOARD_T, -K.BOARD_T + length)


@lru_cache(None)
def statics():
    d = {"뒤판": K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(unary_union([K.fit_hole(*c) for c in frame_holes()])), -K.BOARD_T, 0),
         "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "틀": frame_asm(), "굴대 끝 꼬치": sk(O, Z_CAP1 - SK_HUB, Z_CAP1), "누름 원판": cap_local().translate((O[0], O[1], 0)),
         "왼쪽 뒤 고리": ring(FL, ZF + 0.05, 4.0), "왼쪽 앞 고리": ring(FL, ZPL[1] + 0.2),
         "오른쪽 뒤 고리 1": ring(FR_, ZF + 0.03, 4.0), "오른쪽 뒤 고리 2": ring(FR_, ZF + 4.06, 4.0), "오른쪽 뒤 고리 3": ring(FR_, ZF + 8.09),
         "오른쪽 앞 고리": ring(FR_, ZPR[1] + 0.2),
         "왼쪽 도르래 꼬치": board_sk(FL, SK_PL), "오른쪽 도르래 꼬치": board_sk(FR_, SK_PR),
         "왼쪽 도르래": pulley_local().translate((FL[0], FL[1], sum(ZPL) / 2)), "오른쪽 도르래": pulley_local().translate((FR_[0], FR_[1], sum(ZPR) / 2))}
    for h in H_FR:
        d[f"틀 꼬치 {h}"] = board_sk(K.hole(h), SK_PEG)
    return d


def place_m(m, n):
    return m.rotate((0.0, -YAW, 0.0)).translate((MX, y_m(n), ZM))


def place_d(m, n):
    return m.rotate((0, 0, 360.0 * n)).translate((O[0], O[1], 0))


def movers(n, ropes=True):
    n = float(n)
    d = {"두 통": place_d(drum_local(), n), "손잡이": place_d(crank_local(), n), "추 틀": place_m(block_local(), n),
         "움직도르래": place_m(wheel_local(), n), "움직도르래 꼬치": place_m(sk((0, 0), -SK_MW / 2, SK_MW / 2), n)}
    if ropes:
        d["실"] = cord(rope_points(n))
    return d


def hand_at(n):
    return pol(R_C, ARM0 + 360.0 * n, O)


# ═════════════════ 무게와 힘 ═════════════════
@lru_cache(None)
def weights():
    """g: 매달린 것(틀과 추 100퍼센트 + 바퀴 + 꼬치), 통과 손잡이"""
    sk_g = math.pi * (K.SKEWER_D / 2) ** 2 * SK_MW * 0.7e-3
    hang = float(block_local().volume()) * RHO * MASS_FILL + float(wheel_local().volume()) * RHO * 0.8 + sk_g
    drum = float((drum_local().volume() + crank_local().volume())) * RHO * 0.7
    return hang, drum


def pulley_ratio(mu, wrap=180.0):
    """도르래 하나를 지나며 당김이 바뀌는 몫(마찰 mu)"""
    k = mu * (K.TURN_D / 2) / RF * 2 * math.sin(wrap * DEG / 2)
    return (1 + k / 2) / (1 - k / 2)


def strand_t(W, mu, up=True):
    """추 무게 W N 일 때 굵은 통 가닥과 가는 통 가닥의 당김(올릴 때: 실이 굵은 통 쪽으로 흐름)"""
    q = pulley_ratio(mu)
    big, small = W / 2 * q, W / 2 / q
    return (big * q, small / q) if up else (big / q / q, small * q * q)


J_O = X.Journal((ZD0, ZD0 + 2.0), (Z_HEX - 2.0, Z_HEX), (BORE_R, BORE_R), THRUST_R, THRUST_R)


def hands(n, way):
    a = ARM0 + 360.0 * n
    mid = (R_C * math.cos(a * DEG), R_C * math.sin(a * DEG), Z_GRIP)
    end = (mid[0], mid[1], Z_TIP)
    d = (-way * math.sin(a * DEG), way * math.cos(a * DEG), 0.0)
    return X.pushes(mid, end, d)


@lru_cache(None)
def hand_table():
    out, (_, drum) = {}, weights()
    for mu in X.MUS:
        worst = {}
        t1, t2 = strand_t(1.0 + weights()[0] * G9, mu)
        d1 = (-math.sin(PHI_L * DEG), math.cos(PHI_L * DEG))          # 왼쪽 가닥이 통을 당기는 방향(위)
        d1 = d1 if d1[1] > 0 else (-d1[0], -d1[1])
        d2 = (-math.sin(PHI_R * DEG), math.cos(PHI_R * DEG))
        d2 = d2 if d2[1] > 0 else (-d2[0], -d2[1])
        loads = [((t1 * d1[0], t1 * d1[1], 0.0), (R1 * math.cos(PHI_L * DEG), R1 * math.sin(PHI_L * DEG), ZL)),
                 ((t2 * d2[0], t2 * d2[1], 0.0), (R2 * math.cos(PHI_R * DEG), R2 * math.sin(PHI_R * DEG), ZR_)),
                 ((0.0, -drum * G9, 0.0), (0.0, 0.0, 16.0))]
        for n in (0.0, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5):
            for way in (1.0, -1.0):
                for k, v in X.turn_need(J_O, mu, hands(n, way), loads=loads).items():
                    worst[k] = max(worst.get(k, 0.0), v)
        out[mu] = worst
    return out


# ═════════════════ 부품, 꼬치 표 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


PARTS = [
    dict(file="352-frame.stl", label="틀(A 자 모양 판과 굴대가 한 몸)", count=1, make=lambda: flat_make(frame_asm()),
         pose="평평한 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이). 벽 4겹, 채움 30퍼센트 이상"),
    dict(file="352-drum.stl", label="두 통(굵은 통과 가는 통, 육각 돌기가 한 몸)", count=1, make=lambda: flat_make(drum_local()),
         pose="넓은 뒤 턱을 바닥에 놓고 육각 돌기가 위로 가게 뽑아요(서포트 없이). 밝은 색이 좋아요"),
    dict(file="352-crank.stl", label="손잡이(팔과 기둥이 한 몸)", count=1, make=lambda: flat_make(crank_local()),
         pose="팔의 뒷면을 바닥에 놓고 기둥이 위로 서게 뽑아요(서포트 없이). 채움 100퍼센트"),
    dict(file="352-cap.stl", label="누름 원판", count=1, make=lambda: flat_make(cap_local().rotate((180, 0, 0))), pose="넓은 면을 바닥에 놓고 작은 돌기가 위로 가게 뽑아요"),
    dict(file="352-pulley.stl", label="고정 도르래 바퀴", count=2, make=lambda: flat_make(pulley_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="352-sheave.stl", label="움직도르래 바퀴", count=1, make=lambda: flat_make(wheel_local()), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="352-weight.stl", label="추(움직도르래 틀과 한 몸)", count=1, make=lambda: flat_make(block_local().rotate((90, 0, 0))),
         pose="추의 밑면을 바닥에 놓고 두 옆판이 위로 서게 채움 100퍼센트로 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_PL, count=1, use="왼쪽 고정 도르래 축(틀을 함께 붙듦)", at=[H_PL]),
    dict(len=SK_PR, count=1, use="오른쪽 고정 도르래 축(틀을 함께 붙듦)", at=[H_PR]),
    dict(len=SK_PEG, count=len(H_FR), use="틀을 뒤판에", at=list(H_FR)),
    dict(len=SK_HUB, count=1, use="굴대 끝(누름 원판)", at=["굴대 끝"]),
    dict(len=SK_MW, count=1, use="움직도르래 축", at=["추"]),
]
RINGS = {2: 3, 4: 3}
LEN0 = path_len(rope_points(0.0))
THREAD_CM = int(math.ceil((LEN0 + 2 * 50.0 + 100.0) / 50.0)) * 5
BUY = [("면실(굵기 1 mm 안팎, 미끄러운 나일론 실은 피해요)", f"{THREAD_CM} cm 1줄")]


def _by_len():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return by


CUT_TXT = ", ".join(f"{n} mm {c}개" for n, c in sorted(_by_len().items(), reverse=True))

GUIDE = dict(
    principle=f"굵은 통과 가는 통은 한 몸이라 함께 돌아요. 실 하나가 두 통에 서로 반대로 감겨 있어서, 손잡이를 반시계 방향으로 돌리면 굵은 통은 실을 감고 가는 통은 실을 풀어요. "
              f"실 가운데로 재면 굵은 통 둘레는 약 {TAU * R1:.0f} mm, 가는 통 둘레는 약 {TAU * R2:.0f} mm 라서 한 바퀴에 실 고리는 그 차이인 {TAU * (R1 - R2):.0f} mm 만 짧아져요. "
              f"짧아진 길이를 추를 든 두 가닥이 나누어 가지니 추는 그 절반쯤인 {RISE1:.0f} mm 만 올라가요. 두 통의 굵기가 비슷할수록 추는 더 조금씩 올라가고 손 힘은 더 작아요. "
              "위쪽 도르래 두 개(고정 도르래)는 제자리에서 실이 가는 방향만 바꿔요.",
    steps=[
        f"꼬치를 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실 {THREAD_CM} cm를 준비하고 한쪽 끝에 매듭을 두 번 겹쳐 지어요.",
        f"틀을 굴대가 앞으로 나오게 뒤판에 대고, {SK_PEG} mm 꼬치 8개를 G2, O2, G3, O3, G7, O7, H14, N14 구멍에 앞에서 꽂아요.",
        "실의 매듭을 두 통의 뒤 턱 홈에 걸어요. 매듭은 뒤 턱 뒤에 두고, 실은 홈을 지나 넓은 뒤 턱 바로 앞의 굵은 통으로 나와요. 두 통을 굴대에 끼워요.",
        f"손잡이를 육각 돌기에 끼워요. 누름 원판을 굴대 끝에 대고 {SK_HUB} mm 꼬치 1개를 원판을 지나 굴대 구멍에 꼭 끼워요. 두 통이 가볍게 돌아야 해요.",
        f"I15 구멍에 {SK_PL} mm 꼬치 1개를 꽂고 4 mm 고리, 고정 도르래, 2 mm 고리를 차례로 끼워요. M15 구멍에는 {SK_PR} mm 꼬치 1개를 꽂고 4 mm 고리 2개와 2 mm 고리 1개, 고정 도르래, 2 mm 고리를 차례로 끼워요.",
        f"손잡이를 위로 둬요. 실을 굵은 통에 시계 방향으로 {S1:g}바퀴 감아 왼쪽에서 위로 올려, 왼쪽 도르래를 넘겨 안쪽으로 내려요. 추의 두 옆판 사이에 움직도르래 바퀴를 넣고 실을 바퀴 밑에 건 뒤 {SK_MW} mm 꼬치 1개를 꿰어요.",
        f"실을 오른쪽 도르래 안쪽에서 위로 넘겨 바깥으로 내리고, 가는 통에 반시계 방향으로 {S2:g}바퀴 감아요(오른쪽에서 위로 올라가는 모양). 끝을 앞 턱의 홈으로 빼요. 움직도르래 꼬치 끝이 틀의 십자 표시 앞에 오게 당기고 앞에서 매듭을 두 번 지어요.",
        f"손잡이 기둥 끝을 잡고 반시계 방향으로 천천히 {N_MAX:g}바퀴까지만 돌려 보고, 다시 시계 방향으로 돌려 처음 자리로 내려요. 손잡이가 한 바퀴 도는 동안 추가 얼마나 올라가는지 재어 봐요.",
    ],
    ask=["가는 통 없이 굵은 통에만 감았다면 손잡이 한 바퀴에 추는 몇 mm 올라갈까요? 지금과 비교해 봐요.",
         "두 통의 굵기가 똑같으면 손잡이를 돌릴 때 추는 어떻게 될까요?",
         "가는 통의 실을 굵은 통과 같은 방향으로 감으면 어떤 일이 생길까요?"],
    simplify=[
        "원본 그림은 통의 축이 가로로 누워 있지만, 여기서는 뒤판에서 앞으로 나오게 돌렸어요. 그래서 굵은 통과 가는 통이 크고 작은 두 원으로 앞에서 보이고, 두 고정 도르래와 움직도르래가 뒤판에 나란히 놓여요.",
        "가로축을 받치던 A 자 틀은 뒤판에 대는 납작한 A 자 판으로 바꾸고, 통이 도는 굴대를 그 판에 한 몸으로 붙였어요.",
        "원본의 십자 손잡이 막대는 앞의 손잡이 하나로 바꿨어요. 원본의 고리와 갈고리에 매단 도르래는 꼬치에 끼운 바퀴로 바꿨어요.",
        f"두 통의 굵기 비는 원본 모델의 2.2 대 1 대신 {R1:g} 대 {R2:g} 로 했어요(손잡이에 가는 통이 가려지지 않게). 둘레 차는 원본 모델과 같아 한 바퀴에 오르는 높이가 약 {RISE1:.0f} mm 로 같아요.",
        f"원본 모델처럼 한 바퀴를 감았다 풀었다 해요(추가 약 {RISE:.0f} mm 오르내림).",
        "원본의 종 모양 추는 납작한 출력 추로 바꿔 움직도르래 틀과 한 몸으로 했어요. 책에는 없는 누름 원판이 손잡이가 빠지지 않게 막아요.",
    ],
    note="모든 부품이 서포트 없이 뽑혀요. 추와 손잡이는 채움 100퍼센트, 틀은 30퍼센트 이상, 나머지는 15퍼센트로 벽 4겹이에요. 도르래 홈의 실오라기는 사포로 다듬어요. "
         "실이 헐겁거나 꼬이면 풀어서 다시 매요. 손을 놓으면 손잡이가 제 무게로 조금 돌아갈 수 있어요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 끼임 ═════════════════
MB_HW = WT_HW * math.cos(YAW * DEG) + CH_OUT * math.sin(YAW * DEG)


def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    hexa = K.hex_shape(0, 0, HEX, PHI_R - 360 * S2)
    body = box(-MB_HW, WT_Y0, MB_HW, WT_Y1)
    yoke = yoke_back()
    d = {"통 턱": ("D", fat(circ(RB)), Z_S0),
         "앞 턱과 돌기": ("D", fat(unary_union([circ(RFF), hexa])), Z_FF),
         "손잡이 팔": ("D", fat(arm_plan()), Z_A1),
         "손잡이 기둥": ("D", fat(circ(KNOB_R, pol(R_C, ARM0))), Z_TIP),
         "추": ("M", fat(body), ZM + 7.9),
         "움직도르래": ("M", fat(unary_union([circ(MRO), yoke])), ZM + 7.6),
         "누름 원판": ("fix", fat(circ(CAP_R, O)), Z_CAP1),
         "틀": ("fix", fat(plate_plan()), ZF),
         "틀 꼬치": ("fix", fat(unary_union([circ(K.SKEWER_D / 2, K.hole(h)) for h in H_FR])), SK_PEG - K.BOARD_T),
         "고정 도르래": ("fix", fat(unary_union([circ(PRO, FL), circ(PRO, FR_)])), ZPR[1]),
         "고리와 꼬치 끝": ("fix", fat(unary_union([circ(K.RING_OD / 2, FL), circ(K.RING_OD / 2, FR_)])), ZPR[1] + 2.2),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
         "뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0)}
    return d


PINCH_SKIP = {frozenset((a, "누름 원판")): "제 축에 끼운 원판" for a in ("통 턱", "앞 턱과 돌기", "손잡이 팔")}


def crank_path():
    def fn(t, e):
        return {"D": (360.0 * t, O), "M": (0.0, (MX, y_m(min(max(t, 0.0), N_MAX))))}
    return X.Path("손잡이를 돌림", fn, 0.0, N_MAX, "swing", hand=[("D", pol(R_C, ARM0))], same="실 길이와 통 각으로만 정해지고 뽑기 오차에 안 바뀜")


def solids_for_finger(path, t, e):
    return [*statics().values(), *movers(min(max(t, 0.0), N_MAX), ropes=False).values()]


WHY_PLAY = {"D": "굴대를 도는 틈 0.2 mm 라 윤곽 오차 0.3 mm 안", "M": "실에 매달려 있어 손가락이 밀면 옆으로 그냥 비켜남"}


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [crank_path()], skip=PINCH_SKIP, no_play=WHY_PLAY, rules=True, confirm=X.no_finger(solids_for_finger))


# ═════════════════ 요점 보임 ═════════════════
def seen():
    def thread(sel):
        def f(n):
            pts = rope_points(n)
            out = []
            for a, b in zip(pts, pts[1:]):
                L = math.dist(a, b)
                for i in range(max(1, int(L / 3.0))):
                    u = (i + 0.5) / max(1, int(L / 3.0))
                    p = np.array(a) + u * (np.array(b) - np.array(a))
                    if sel(p):
                        out.append(p + (0.0, 0.0, THREAD_R + 0.1))
            return out
        return f

    def ring_pts(r, z):
        return lambda n: [np.array([*pol(r, a, O), z + 0.05]) for a in range(0, 360, 10)]

    items = {"왼쪽 곧은 실": thread(lambda p: p[0] < -10 and 82 < p[1] < 150), "오른쪽 곧은 실": thread(lambda p: p[0] > 8 and 82 < p[1] < 150),
             "움직도르래 바퀴": lambda n: [np.array([*yawed(*pol(7.6, a), n)[:2], ZM + 7.6 * math.cos(a * DEG) * math.sin(YAW * DEG) + MW / 2 / math.cos(YAW * DEG) + 0.1]) for a in range(0, 360, 15)],
             "굵은 통 턱": ring_pts(RC1 - 1.0, Z_S0), "가는 통 앞 턱": ring_pts(RFF - 0.8, Z_FF),
             "추": lambda n: [np.array([MX + dx, y_m(n) + dy, ZM + (dx / math.cos(YAW * DEG)) * math.sin(YAW * DEG) + CH_OUT / math.cos(YAW * DEG) + 0.1]) for dx in (-8, -3, 3, 8) for dy in (-21, -17, -13)]}

    def solids(n):
        return [m for k, m in {**statics(), **movers(n)}.items() if k not in ("뒤판", "바닥판", "실")]
    eye = X.model_eye((0.0, 1.72, 4.9), (0.0, 1.72, 0.3), (0.0, 95.0, 12.0), 50.0)
    return X.seen(items, solids, [float(t) for t in np.linspace(0.0, N_MAX, 7)], eye)


# ═════════════════ 받침과 응력 ═════════════════
def pulls():
    pts = [(*hand_at(k / 8.0), z) for k in range(8) for z in (Z_GRIP, Z_TIP)]
    heads = [(FL[0], FL[1], ZPL[1]), (FR_[0], FR_[1], ZPR[1])]
    return X.anchor_pull(plate_plan(), frame_holes(), {"손잡이 기둥": pts, "고정 도르래": heads})


def stress_rows():
    d, H = K.SKEWER_D, 10.0                              # 손잡이 앞 끝 10 뉴턴(공통 지시)
    Zs = math.pi * d ** 3 / 32
    z_pin = X.wmod(2 * PIN_R)
    z_pinh = X.wmod(2 * PIN_R, K.FIT_D)
    # 누름 꼬치가 손 힘을 받는 가장 나쁜 경우: 통이 굴대 대신 앞 끝의 원판 자리까지 닿는다고 볼 때
    out = [("굴대 뿌리(손잡이 앞 끝을 옆으로 밀 때, 층 사이)", H * (Z_TIP - ZF) / z_pin, X.LIM_X),
           ("굴대의 꼬치 구멍이 시작되는 곳(층 사이)", H * (Z_TIP - (Z_CAP1 - SK_HUB)) / z_pinh, X.LIM_X),
           ("손잡이 기둥 뿌리(앞 끝을 옆으로 밀 때, 층 사이)", H * (Z_TIP - Z_A1) / X.wmod(2 * KNOB_R), X.LIM_X),
           ("손잡이 팔(돌리는 쪽으로, 판 안에서 굽음)", H * (R_C - HEX / 2) / X.slab(Z_A1 - Z_A0, 2 * KNOB_R + 2.0), X.LIM_P),
           ("육각 돌기와 어깨가 손 돌림힘에 비틀림", H * R_C / (math.pi * ((2 * RSH) ** 4 - (2 * BORE_R) ** 4) / (16 * 2 * RSH)), X.LIM_X),
           ("오른쪽 도르래 꼬치(실 당김 1 뉴턴, 뒤판에서 도르래까지 외팔)", 1.0 * sum(ZPR) / 2 / Zs, X.LIM_SK),
           ("움직도르래 꼬치(추 1 뉴턴, 옆판 사이)", 1.0 * 2 * CH_IN / 4 / Zs, X.LIM_SK),
           ("틀 판(고정 도르래 자리를 10 뉴턴으로 옆으로 밀 때, 판 안에서 굽음)", 10.0 * (FL[1] - 100.0) / X.slab(ZF, 16.0), X.LIM_P)]
    return out


# ═════════════════ 검사 ═════════════════
def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S = statics()
    used = [*H_FR, H_PL, H_PR]
    ns = [float(v) for v in np.linspace(0.0, N_MAX, 25)]
    bb = [m.bounding_box() for m in S.values() if m is not S["뒤판"] and m is not S["바닥판"]] + [v.bounding_box() for n in (0.0, 0.25, 0.75, N_MAX) for v in movers(n).values()]
    rows.add("자리: 꼬치가 뒤판 구멍에, 모든 것이 뒤판 안이고 바닥판 위, 앞으로 60 mm 이내", all(K.name_of(*K.hole(h)) == h for h in used) and len(set(used)) == len(used)
             and min(b[0] for b in bb) >= K.BOARD_X[0] and max(b[3] for b in bb) <= K.BOARD_X[1] and min(b[1] for b in bb) >= K.BASE_TOP - 1e-6 and max(b[4] for b in bb) <= K.BOARD_Y[1]
             and max(b[5] for b in bb) <= 60.0 + 1e-6,
             f"꼬치 {', '.join(used)}. 가로 {min(b[0] for b in bb):.0f}에서 {max(b[3] for b in bb):.0f}, 높이 {min(b[1] for b in bb):.0f}에서 {max(b[4] for b in bb):.0f}, 앞 끝 {max(b[5] for b in bb):.0f}")

    # 요점
    per = [y_m(k * 0.5 + 0.5) - y_m(k * 0.5) for k in range(3)]
    one = TAU * (R1 - R2) / 2
    lens = [path_len(rope_points(n, 4.0)) for n in ns]
    mono = all(y_m(a) < y_m(b) for a, b in zip(ns, ns[1:]))
    rows.add("요점: 반시계로 돌리면 추가 올라가고 한 바퀴에 두 둘레 차의 절반쯤만 오름(실 길이를 그대로 두고 풂)", mono and abs(RISE1 - one) / one < 0.04 and max(lens) - min(lens) < 2.0,
             f"실 가운데 반지름 {R1:g}, {R2:g}. 둘레 차의 절반 {one:.2f} mm, 첫 한 바퀴 {RISE1:.2f} mm, 반 바퀴씩 " + ", ".join(f"{v:.2f}" for v in per)
             + f". {N_MAX:g}바퀴에 {RISE:.1f} mm. 그린 실 전체 길이 {min(lens):.1f}에서 {max(lens):.1f} mm. 굵은 통 하나였다면 한 바퀴 {TAU * R1 / 2:.0f} mm")
    ang = [v_geom(h_of(n))[1] for n in (0.0, N_MAX)]
    rows.add("요점: 두 통이 서로 반대로 감김(굵은 통 실은 왼쪽에서, 가는 통 실은 오른쪽에서 위로)", math.cos(PHI_L * DEG) < -0.9 and math.cos(PHI_R * DEG) > 0.9 and S2 - N_MAX >= 1.0,
             f"떠나는 방향 왼쪽 {PHI_L:.1f}도, 오른쪽 {PHI_R:.1f}도. 감긴 바퀴 수 굵은 통 {S1:g}에서 {S1 + N_MAX:g}, 가는 통 {S2:g}에서 {S2 - N_MAX:g}. 움직도르래 가닥이 수직에서 {ang[0]:.1f}에서 {ang[1]:.1f}도")

    # 홈
    widths = (Z_B1 - Z_BF, Z_S1 - Z_S0)
    fleet = []
    for n in (0.0, N_MAX):
        lt = v_geom(h_of(n))[0]
        for x, z in ((-RM, ZL), (RM, ZR_)):
            fleet.append(math.degrees(math.atan(abs(yawed(x, 0, n)[2] - z) / lt)))
    rows.add("실이 홈에서 안 빠짐: 통의 감긴 바퀴가 바닥에 나란히 들어가고 도르래 홈에 비스듬히 드는 각이 작음", min(widths) >= (S1 + N_MAX) * 1.0 and min(widths) >= S2 * 1.0 and max(fleet) < 10.0
             and ZL >= Z_BF + 0.5 and ZL <= Z_B1 - 0.5 and ZR_ >= Z_S0 + 0.5 and ZR_ <= Z_S1 - 0.5,
             f"통 바닥 폭 {widths[0]:.1f}, {widths[1]:.1f} mm 에 1 mm 실이 가장 많이 {max(S1 + N_MAX, S2):g}바퀴. 턱 높이 굵은 통 {RC1 - R1 + 0.5:g}, 가는 통 {RFF - R2 + 0.5:g} mm. "
             f"도르래 홈 깊이 고정 {PRO - PRB:g}, 움직 {MRO - MRB:g} mm. 움직도르래가 {YAW:.1f}도 돌아 놓여 옆으로 비스듬히 드는 각 최대 {max(fleet):.1f}도")

    # 팽팽함, 손을 놓을 때
    hang, drum = weights()
    W = hang * G9
    tens = {mu: min(strand_t(W, mu, up) + strand_t(W, mu, not up) for up in (True,)) for mu in (0.3, 0.77)}
    q = pulley_ratio(0.77)
    rows.add("실이 늘 팽팽: 추 무게로 두 가닥이 당겨지고 도르래 마찰이 커도 당김이 0이 되지 않음", q < 4.0 and W / 2 / q ** 2 > 0.002,
             f"추와 움직도르래 {hang:.1f} g(추 채움 100). 마찰 0.77 일 때 도르래 하나에 당김이 {q:.2f}배까지 달라지고 가장 느슨한 가닥도 {W / 2 / q ** 2 * 1000:.0f} 밀리뉴턴. "
             "실이 빳빳하면 곧게 안 펴질 수 있어 실제 출력으로 확인할 것")
    t_hold = {mu: (W / 2 * (R1 - R2), mu * (drum * G9 + W) * BORE_R) for mu in (0.3, 0.5)}
    arm_m = float(crank_local().volume()) * RHO * G9
    rows.add("손을 놓았을 때 추가 통을 돌리려는 힘이 작음(굵은 통 하나에 매다는 것의 4분의 1 아래)", (R1 - R2) / R1 / 2 < 0.25,
             f"추 때문에 시계 방향으로 돌리려는 돌림힘 {t_hold[0.3][0]:.2f} 뉴턴 mm(굵은 통 하나면 {W / 2 * R1:.2f}), 굴대 마찰 0.3 에서 {t_hold[0.3][1]:.2f}. "
             f"손잡이 무게의 돌림힘은 가장 클 때 약 {arm_m * 0.6 * R_C:.2f} 라 손을 놓으면 손잡이가 조금 돌아갈 수 있음(학생 글에 적음)")

    # 손 힘과 잠김
    tl = {**{f"올림 {k}": v for k, v in X.turn_lock(J_O, hands(0.25, 1.0)).items()}, **{f"내림 {k}": v for k, v in X.turn_lock(J_O, hands(0.25, -1.0)).items()}}
    rows.add(*X.lock_row({"두 통과 손잡이(손 힘의 비틀림)": tl}))
    rows.add(*X.hand_row({"손잡이 돌리기(1 뉴턴 짐을 추에)": hand_table()}))

    # 손잡이 손가락
    worst = (99.0, "")
    for n in ns[::2]:
        others = {k: v for k, v in {**S, **movers(n, ropes=False)}.items() if k != "손잡이"}
        others["손잡이 팔"] = place_d(crank_local() - cyl(KNOB_R + 0.01, Z_A1 + 0.01, Z_TIP + 1, pol(R_C, ARM0)), n)
        g = X.finger_gap(hand_at(n), KNOB_R, Z_TIP, others)
        worst = min(worst, g)
    rows.add("손잡이가 축에서 18 mm 이상이고 맨 앞, 쥔 손가락이 다른 것과 떨어짐", R_C >= 18 and Z_TIP - Z_A1 <= 40 and worst[0] >= X.FING_NEED,
             f"반지름 {R_C:g} mm, 팔 앞으로 {Z_TIP - Z_A1:.1f} mm, 손가락 거리 {worst[0]:.1f} mm({worst[1] or '없음'}), 필요한 거리 {X.FING_NEED:g}. 25자세 가운데 13자세")

    # 끼임, 응력, 뽑힘
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 4))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 두 통, 손잡이, 추와 움직도르래, 고정 도르래, 틀, 바닥판")
    rows.stress(stress_rows(), note="손잡이는 앞 끝을 10 뉴턴으로 밈(50 뉴턴으로 세게 밀면 굴대 뿌리와 손잡이 뿌리가 층 사이 한계를 넘음)")
    rows.pegs(pulls(), len(used))

    v, who, cnt = X.overlap(statics(), movers, [float(t) for t in np.linspace(0.0, N_MAX, 19)])
    rows.add("실제 입체끼리 겹침 0(실까지)", v <= X.TOL_V, f"{cnt}자세, 모든 짝에서 겹침 최대 {v:.4f} 세제곱 mm{('(' + who + ')') if v > 1e-6 else ''}")

    at = (MX, y_m(0.0))
    off = math.dist(at, K.hole(H_SIGHT))
    rows.add("실을 묶는 눈금: 시작 자세에서 움직도르래 축이 틀에 새긴 십자 표시 앞에 겹침", off < 1e-3, f"어긋남 {off:.1e} mm, 표시 자리는 뒤판 K10 과 같음")

    f, b_ = (0, 0, 1), (0, 0, -1)
    m = movers(0.0, ropes=False)
    stop = {"두 통 앞": X.first_stop(m["두 통"], [S["누름 원판"]], f), "두 통 뒤": X.first_stop(m["두 통"], [S["틀"]], b_),
            "손잡이 앞": X.first_stop(m["손잡이"], [S["누름 원판"]], f), "왼쪽 도르래 앞": X.first_stop(S["왼쪽 도르래"], [S["왼쪽 앞 고리"]], f),
            "오른쪽 도르래 앞": X.first_stop(S["오른쪽 도르래"], [S["오른쪽 앞 고리"]], f), "움직도르래 옆": X.first_stop(wheel_local(), [block_local()], f)}
    rows.add("안 빠짐: 누름 원판, 고리, 옆판이 앞뒤를 막음(0.05 mm 씩 옮겨 봄)", all(w > 0.02 and t < 3.0 for t, w in stop.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in stop.items()))

    # 조립
    z, up = (0, 0, 1), (0, 1, 0)
    todo = [("틀", S["틀"], z, 40), *((f"틀 꼬치 {h}", S[f"틀 꼬치 {h}"], z, 40) for h in H_FR), ("두 통", m["두 통"], z, 35), ("손잡이", m["손잡이"], z, 25),
            ("누름 원판", S["누름 원판"], z, 20), ("굴대 끝 꼬치", S["굴대 끝 꼬치"], z, 25),
            *((k, S[k], z, 30) for k in ("왼쪽 도르래 꼬치", "왼쪽 뒤 고리", "왼쪽 도르래", "왼쪽 앞 고리", "오른쪽 도르래 꼬치", "오른쪽 뒤 고리 1", "오른쪽 뒤 고리 2", "오른쪽 뒤 고리 3", "오른쪽 도르래", "오른쪽 앞 고리"))]
    od = X.assembly([S["뒤판"], S["바닥판"]], todo)
    od += X.assembly([block_local()], [("바퀴를 옆판 사이에", wheel_local(), up, 20), ("움직도르래 꼬치", sk((0, 0), -SK_MW / 2, SK_MW / 2), z, 20)])
    bad_ = max(od, key=lambda r: r[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= X.TOL_V, f"{len(od)}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)

    proud = {"틀": SK_PEG - K.BOARD_T, "왼쪽 도르래": SK_PL - K.BOARD_T, "오른쪽 도르래": SK_PR - K.BOARD_T, "굴대 끝": Z_CAP1}
    cover = {"틀": SK_PEG - K.BOARD_T >= ZF + 2, "왼쪽 도르래": SK_PL - K.BOARD_T >= ZPL[1] + 2.0, "오른쪽 도르래": SK_PR - K.BOARD_T >= ZPR[1] + 2.2,
             "굴대 끝": Z_HEX - (Z_CAP1 - SK_HUB) >= 6.0, "움직도르래": SK_MW >= 2 * CH_OUT + 2}
    rows.add("꼬치 길이 5 mm 단위, 15 mm 이상, 뒤판 앞 60 mm 이내, 부품에 걸림", all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(proud.values()) <= 60 and all(cover.values()),
             f"{CUT_TXT}. 뒤판 앞으로 " + ", ".join(f"{k} {v_:g} mm" for k, v_ in proud.items()) + f". 굴대 끝 꼬치가 굴대 속에 {Z_HEX - (Z_CAP1 - SK_HUB):.1f} mm. 멈춤 고리 2 mm 3개와 4 mm 3개")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used_ = [(int(a_), int(b)) for t_ in T[1:] for a_, b in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((n_, sum(c_ for p_, c_ in used_ if p_ == n_)) for n_ in {p_ for p_, _ in used_})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p_["label"] + " " + p_["pose"] for p_ in PARTS] + [c_["use"] for c_ in SKEWERS] + [v_ for u in BUY for v_ in u]
    bad = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not bad and cut == tally == sorted(_by_len().items()) and 5 <= len(T) <= 9 and named == set(used) and all(s_["count"] == len(s_["at"]) for s_ in SKEWERS)
    rows.add("학생 글: 기호와 어려운 말 없음, 꼬치 길이와 개수, 구멍 이름이 표와 같음, 단계 5에서 9개", ok, "맞음" if ok else f"틀림 {bad} {cut} {tally} {named ^ set(used)}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {"틀": ("#e2e8f0", "#475569"), "통": ("#fdba74", "#9a3412"), "가는": ("#fde68a", "#92400e"), "손잡이": ("#bbf7d0", "#166534"), "추": ("#93c5fd", "#1e3a8a"), "바퀴": ("#f9d976", "#8a6d1a")}
THR = "#be123c"


def front(n):
    rot = lambda g: affinity.translate(affinity.rotate(g, 360.0 * n, origin=(0, 0)), *O)      # noqa: E731
    mv = lambda g: affinity.translate(affinity.scale(g, math.cos(YAW * DEG), 1.0, origin=(0, 0)), MX, y_m(n))      # noqa: E731
    hexa = K.hex_shape(0, 0, HEX, PHI_R - 360 * S2)
    return {"틀": plate_plan().difference(unary_union([K.fit_hole(*c) for c in frame_holes()])),
            "뒤 턱": rot(circ(RB)), "가운데 턱": rot(circ(RC1)), "굵은 홈": rot(circ(R1 - 0.5)),
            "앞 턱": rot(circ(RFF).difference(slot((PHI_R - 360 * S2) % 360, RS + 0.3, RFF + 2))), "가는 홈": rot(circ(RS)), "돌기": rot(hexa),
            "손잡이": rot(arm_plan().difference(K.hex_shape(0, 0, HEX, PHI_R - 360 * S2))), "기둥": rot(circ(KNOB_R, pol(R_C, ARM0))),
            "원판": circ(CAP_R, O).difference(circ(K.FIT_D / 2, O)),
            "추": mv(unary_union([box(-WT_HW, WT_Y0, WT_HW, WT_Y1), circ(5.2), box(-5.2, WT_Y1, 5.2, 0)])),
            "움직도르래": mv(circ(MRO).difference(circ(K.TURN_D / 2))),
            "왼쪽 도르래": circ(PRO, FL).difference(circ(K.TURN_D / 2, FL)), "오른쪽 도르래": circ(PRO, FR_).difference(circ(K.TURN_D / 2, FR_))}


def thread2d(n):
    return [(p[0], p[1]) for p in rope_points(n)]


def draw_assembly():
    f = K.Fig(1180, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "손잡이를 반시계 방향으로 돌리면 굵은 통은 실을 감고 가는 통은 풀어요. 추는 아주 조금씩 올라가요", "s", "start", px=True)
    f.at(520, 862, 4.4)
    f.board(cols=("D", "R"), rows=(1, 15))
    f.path(box(-80, 0, 80, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(0.0)
    f.path(g["틀"], *COL["틀"], 1.0, 0.85)
    for k, c in (("뒤 턱", "통"), ("가운데 턱", "통"), ("앞 턱", "가는")):
        f.path(g[k], *COL[c], 1.0, 0.9)
    for k in ("왼쪽 도르래", "오른쪽 도르래", "움직도르래"):
        f.path(g[k], *COL["바퀴"], 1.0, 0.95)
    f.path(g["추"].difference(circ(MRO, (MX, y_m(0.0)))), *COL["추"], 1.0, 0.95)
    for k, r, col in (("굵은", R1, "#be123c"), ("가는", R2, "#be123c")):
        f.path(circ(r, O).exterior.buffer(0.5), col, "none", 0, 0.9)
    f.polyline(thread2d(0.0), THR, 1.6)
    f.path(g["손잡이"], *COL["손잡이"], 1.0, 0.45)
    f.path(g["원판"], *COL["틀"], 1.0, 0.7)
    f.path(g["기둥"], *COL["손잡이"], 1.4)
    ghost = front(N_MAX)
    f.path(ghost["추"], *COL["추"], 0.8, 0.2)
    for h in (*H_FR, H_PL, H_PR):
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x, y + 4.6, h, "hn")
    f.skewer_end(MX, y_m(0.0), name="")
    f.arc_arrow(O[0], O[1], R_C + 8, 110, 170)
    f.line(32, y_m(0.0), 32, y_m(N_MAX), "arr", False, True)
    f.label(hand_at(0.0)[0], hand_at(0.0)[1], 62, 80, "손잡이(돌리는 곳)", "start")
    f.label(O[0] - 16, O[1] - 2, -62, 56, "굵은 통", "end")
    f.label(O[0] + 9, O[1] - 5, 62, 46, "가는 통", "start")
    f.label(FL[0] - 8, FL[1], -60, 166, "고정 도르래", "end")
    f.label(-7, y_m(0.0) - 2, -62, 118, "움직도르래", "end")
    f.label(8, y_m(0.0) - 18, 62, 96, "추", "start")
    f.label(-23, 128, -62, 138, "실", "end")
    f.label(-34, 80, -62, 80, "틀", "end")
    for i, t in enumerate((f"손잡이 한 바퀴에 {RISE1:.0f} mm 올라요", f"굵은 통 하나였다면 한 바퀴에 {TAU * R1 / 2:.0f} mm",
                           f"꼬치: {CUT_TXT}", "멈춤 고리: 2 mm 3개, 4 mm 3개", "흐린 추: 다 감았을 때의 자리")):
        f.text(900, 150 + 17 * i, t, "s", "start", px=True)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1300, 860)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    at = {"frame": (220, 340, 3.0), "drum": (520, 230, 4.6), "crank": (760, 230, 4.6), "cap": (1010, 230, 4.6), "pulley": (520, 590, 5.0), "sheave": (760, 590, 5.0), "weight": (1010, 590, 5.0)}
    more = {"frame": [f"굴대 지름 {2 * PIN_R:g}, 판 두께 {ZF:g}"], "drum": [f"뒤 턱 {2 * RB:g}, 굵은 통 {2 * (R1 - 0.5):g}, 가는 통 {2 * RS:g}", f"육각 맞변 {HEX:g}"],
            "crank": [f"손잡이 반지름 {R_C:g}, 기둥 지름 {2 * KNOB_R:g}"], "cap": [f"두께 {Z_CAP1 - Z_CAP0:g}"], "pulley": [f"2개, 지름 {2 * PRO:g}, 두께 {PW:g}"],
            "sheave": [f"지름 {2 * MRO:g}, 두께 {MW:g}"], "weight": [f"폭 {2 * WT_HW:g}, 채움 100퍼센트"]}
    for p in PARTS:
        k = p["file"][4:-4]
        m = p["make"]()
        cx, cy, s = at[k]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 16, p["label"].split("(")[0] + (f" {p['count']}개" if p["count"] > 1 else ""), "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        g.path(K.D.man_slice(m, float(b[5] - 0.3)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"세로 {2 * hh:.0f}, 높이 {b[5] - b[2]:.1f}", *more[k]]):
            g.text(cx, cy + hh * s + 32 + 15 * i, tx, "s", "middle", px=True)
    K.notes(g, 790, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 3개, 4 mm 3개.",
                     "준비물: " + ", ".join(f"{a.split('(')[0]} {b}" for a, b in BUY) + ". 추와 손잡이는 채움 100퍼센트로 뽑아요."])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    q = front(0.0)
    frame = q["틀"]
    drum = [q["뒤 턱"], q["앞 턱"]]
    crank = [q["손잡이"], q["기둥"], q["원판"]]
    wheels = [q["왼쪽 도르래"], q["오른쪽 도르래"]]
    weight = [q["추"], q["움직도르래"]]
    pts = thread2d(0.0)
    i_l = next(i for i, p in enumerate(pts) if p[1] > FL[1] - 1)
    i_r = next(i for i, p in enumerate(pts) if i > i_l and p[0] > 2 and p[1] > FL[1] - 1)
    th1 = LineString(pts[:i_r]).buffer(0.8)
    th2 = LineString(pts[i_r - 1:]).buffer(0.8)
    pegs = list(H_FR)
    early = [*pegs, H_PL, H_PR]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=[frame], sk=pegs),
        dict(cap=T[2], new=drum, old=[frame], sk_old=pegs),
        dict(cap=T[3], new=crank, old=[frame, *drum], sk_old=pegs),
        dict(cap=T[4], new=wheels, old=[frame, *drum, *crank], sk=[H_PL, H_PR], sk_old=pegs),
        dict(cap=T[5], new=[th1, *weight], old=[frame, *drum, *wheels, *crank], sk_old=early),
        dict(cap=T[6], new=[th2], old=[frame, *drum, *wheels, *crank, *weight, th1], sk_old=early),
        dict(cap=T[7], old=[frame, *drum, *wheels, *crank, *weight, th1, th2], sk_old=early, spin=[(O[0], O[1], R_C + 8, 110, 170)],
             arrows=[(30, y_m(0.0), 30, y_m(N_MAX))]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("F", "P"), rows=(1, 15), per_row=4, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S = GUIDE["steps"], statics()
    m = movers(0.0, ropes=False)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda t, solid: dict(kind="ring", t=t, solid=solid)                          # noqa: E731
    buy = lambda solid: dict(kind="buy", label=f"면실 {THREAD_CM} cm", solid=solid)    # noqa: E731
    pts = rope_points(0.0)
    i_l = next(i for i, p in enumerate(pts) if p[1] > FL[1] - 1)
    i_r = next(i for i, p in enumerate(pts) if i > i_l and p[0] > 2 and p[1] > FL[1] - 1)
    return dict(turn=0, view=dict(az=28, el=16), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("frame", S["틀"]), *[sk_(SK_PEG, h, S[f"틀 꼬치 {h}"]) for h in H_FR]]),
        dict(text=T[2], add=[pr("drum", m["두 통"]), buy(cord(pts[:4], 0.8))]),
        dict(text=T[3], add=[pr("crank", m["손잡이"]), pr("cap", S["누름 원판"]), sk_(SK_HUB, "굴대 끝", S["굴대 끝 꼬치"])]),
        dict(text=T[4], add=[sk_(SK_PL, H_PL, S["왼쪽 도르래 꼬치"]), rg(4, S["왼쪽 뒤 고리"]), pr("pulley", S["왼쪽 도르래"]), rg(2, S["왼쪽 앞 고리"]),
                             sk_(SK_PR, H_PR, S["오른쪽 도르래 꼬치"]), rg(4, S["오른쪽 뒤 고리 1"]), rg(4, S["오른쪽 뒤 고리 2"]), rg(2, S["오른쪽 뒤 고리 3"]),
                             pr("pulley", S["오른쪽 도르래"]), rg(2, S["오른쪽 앞 고리"])]),
        dict(text=T[5], add=[buy(cord(pts[:i_r], 0.8)), pr("weight", m["추 틀"]), pr("sheave", m["움직도르래"]), sk_(SK_MW, "추", m["움직도르래 꼬치"])]),
        dict(text=T[6], add=[buy(cord(pts[i_r - 1:], 0.8))]),
        dict(text=T[7], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
