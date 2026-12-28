# 296 레버 탈진기 — 출력만으로 만들기
# 균형 바퀴를 손으로 이리저리 돌리면 충격 핀이 가운데에서만 레버 끝의 홈을 건드려 레버를 툭 젖히고, 두 팔레트가 번갈아 이를 놓아 추가 돌리려는 바퀴가 반 칸씩 간다. 핀이 홈을 떠난 동안 레버는 멈춤 핀에 기대 있고 바퀴도 멈춰 있다.
# 원본(src/mm507/models/m296.ts, kit/k296.ts, docs/mm507-sheets/296.md)과 다르게 한 것(까닭은 GUIDE.simplify): 균형 바퀴가 제힘으로 가지 않고 손으로 돌림, 태엽통 대신 추와 실, 핀의 자리를 넓히고 레버가 젖혀지는 각 6.3도에서 10.6도로,
#   팔레트의 두께와 잠금면의 기운 각(끌림), 이의 꼴, 충격 핀을 축에서 뻗은 살로 받침, 레버 끝의 안전 손가락과 초승달 롤러를 더함, 멈춤 핀 둘을 팔과 꼬리의 위로, 뒤의 큰 균형 바퀴를 덮개 앞의 손잡이로(뒤에는 원판만), 균형 바퀴가 도는 각 220도에서 150도 남짓으로, 살창 덮개.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 각은 모두 반시계가 +(바퀴는 시계 방향이라 빼기로 감).
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
import shapely.ops
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":                            # 검사에서 셈을 나눠 돌릴 때
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import checks_plate as XP  # noqa: E402

NO = 296
NAME = "레버 탈진기"
MODEL = "m296"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k296.ts K296) ═════════════════
NT, PIT = 20, 18.0                                    # 이 수, 이 하나의 각
R = 60.0                                              # 이끝 반지름
U = R / 0.9                                           # 원본 1 단위의 mm
OR_LB, OR_BE, OR_AMP, OR_PIN = 6.3, 72.73, 220.0, 0.12      # 레버가 젖혀지는 각, 핀이 홈 안에 있는 각, 흔들리는 각, 핀 자리의 반지름
ANG_P = 31.5                                          # 두 팔레트가 바퀴 축에서 위쪽 양옆으로 벌어진 각
CEN = R / math.cos(ANG_P * DEG)                       # 바퀴 축에서 레버 축까지
CBD, ANG_D = 1.073565 * U, 186.3396                   # 레버 축에서 균형 바퀴 축까지의 거리와 방향

W = (0.0, 74.5)
B = (0.0, W[1] + CEN)
D = (B[0] + CBD * math.cos(ANG_D * DEG), B[1] + CBD * math.sin(ANG_D * DEG))

# ═════════════════ 이와 팔레트 ═════════════════
RHO_T, T_H, T_F, T_B = 1.0, 10.2, 4.2, 13.1           # 이끝의 둥글림, 이 높이, 앞면과 등면의 뿌리가 이끝보다 뒤처진 각
T_M = (55.0, 95.2)                                    # 이 등을 조금 불룩하게 하는 점
PB1 = 2.6                                             # 팔레트 등이 바깥으로 갈수록 두꺼워지는 양
T_R = 4.0                                             # 이뿌리의 둥글림
PW, CU1, CU2, CE, DR1, DR2, P_RND = 4.5, 1.4, 1.1, 2.3, 22.0, 7.0, 0.6      # 팔레트 두께, 잠금 모서리(왼쪽, 오른쪽)와 놓는 모서리가 이끝 원에서 나온·들어간 양, 두 잠금면이 기운 각(끌림), 모서리 둥글림

# ═════════════════ 홈과 충격 핀(레버 축이 원점, 균형 바퀴 축이 +x 쪽인 틀) ═════════════════
RN, RR = 6.5, 8.0                                     # 홈 앞을 지나는 목, 안전 롤러의 반지름
RP, R_PIN, WEB, WEB1 = 3.5, 20.0, 2.9, 4.6            # 충격 핀의 반지름, 자리의 반지름, 핀을 받치는 살의 반폭(핀 쪽, 축 쪽)
LB = 10.6                                             # 레버가 멈춤 핀까지 젖혀지는 각
WC, GAP_R, TIP = 1.0, 2.1, 6.7                       # 핀과 홈의 틈(한쪽), 롤러와 레버의 틈, 안전 손가락 끝에서 균형 바퀴 축까지
DEEP = 3.0                                            # 핀 가운데가 홈 끝보다 더 들어가는 깊이
XE = CBD - R_PIN + DEEP                               # 레버 축에서 홈 끝까지
FL, FD = 3.0, 5.0                                     # 홈 입구를 벌린 폭과 깊이
HH = RP + WC + 7.0                                    # 홈 끝의 반폭
ARM, XB, XT, RB = 7.5, 50.0, 39.5, 6.5                # 레버 팔의 반폭, 멈춤 핀이 닿는 자리 둘(팔 위, 꼬리 위: 레버 축에서), 멈춤 핀의 반지름
RB_IN = 2.7                                           # 멈춤 핀의 속 구멍(안팎의 벽 4겹씩으로 살이 꽉 참)
PB, BB = 5.5, 5.75                                    # 레버가 흔들리는 기둥, 레버 구멍의 반지름
B_MAX = 152.0                                         # 균형 바퀴가 멈출 때까지 도는 각(한쪽)
HUB, HUB_Z = 8.0, 8.6                                  # 바퀴 뒤를 받치는 돋은 고리(바퀴를 뒤집으면 여기에 걸려 덮개가 안 닫힘)
LB_X = 12.0                                           # 오차와 틈으로 레버가 더 갈 수 있는 각까지 친 것

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB = 6.0                                              # 받침 바닥
ZP0, ZP1 = 6.5, 10.0                                  # 균형 바퀴 테
ZL0, ZL1, ZL2 = 11.0, 14.5, 21.5                      # 레버의 뒤, 홈 바닥, 앞
ZC0 = 15.0                                            # 크랭크(핀과 축)의 뒤
ZW0, ZW1 = 11.0, 21.5                                 # 바퀴
ZH0, ZH1 = 22.0, 30.6                                 # 덮개
Z_ST = 8.4                                            # 균형 바퀴의 기둥이 가늘어지기 시작하는 높이
ZT1 = 48.6                                            # 덮개에 선 통의 앞 끝
ZX, ZE, ZK = 52.4, 57.2, 59.2                         # 손잡이 꼬치, 축의 앞 끝, 손잡이의 앞 끝
Z_TH = 9.25                                           # 실의 앞뒤 자리

# ═════════════════ 손잡이 ═════════════════
RS, RTI, RTO, RIB = 5.6, 5.85, 8.3, 10.3               # 축, 통 안, 통 바깥, 멈춤 턱
KI, KR = 10.7, 13.0                                   # 손잡이 안, 바깥
XCH = 6.85                                             # 손잡이 꼬치가 축에서 비켜난 거리
BORE_K, Z_BK = 2.0, 27.0                               # 핀 축의 속 구멍(벽 4겹이 안쪽에도 둘려 축이 단단해짐)의 반지름과 바닥 높이
RIB_A = 24.0                                          # 통의 턱이 차지한 각

# ═════════════════ 바퀴·레버·균형 바퀴의 나머지 ═════════════════
RIM, WIN0, WIN1 = R - T_H, 20.0, 41.5                 # 바퀴 테의 바깥 반지름, 바퀴 창의 반지름 둘
SPK = 4.0                                             # 바퀴 살을 뒤에서 파낸 깊이(가볍게)
W_RND, R_THIN = 5.0, 21.5                             # 바퀴 창의 모서리 둥글림, 살을 얇게 하기 시작하는 반지름(살 뿌리는 두껍게)
R_S, R_FL = 14.4, 16.4                                # 실이 감기는 홈 바닥, 턱의 반지름
R_DISK = 0.21 * U                                     # 원판 D(원본의 비 그대로). 균형 바퀴는 덮개 앞의 손잡이로 옮김
POST_D, BORE_D, POST_E, BORE_E = 2.75, 3.0, 4.5, 4.8     # 균형 바퀴가 도는 기둥과 구멍의 반지름(앞의 가는 데, 뒤의 굵은 데)
STUB, STUB_F = 3.85, 2.5                              # 크랭크에 끼는 자루의 반지름, 깎은 면까지
SK_W, SK_B, SK_X = 30, 35, 20                         # 바퀴와 레버 꼬치, 받침 꼬치, 손잡이 꼬치

# ═════════════════ 받침과 덮개 ═════════════════
CL_W, CL_A, WALL_T = 3.5, 1.3, 3.5
H_B = ["A10", "A11", "A14", "C9", "D8", "E1", "E3", "Q1", "R4", "R8", "R10", "R12", "R13"]
LUG, LUG_R, LUG_RO = (90.0, 160.0), 7.0, 10.0
H_L = K.name_of(*LUG)
Z_L = (6.0, 8.3, 10.2, 13.2, 16.0)                    # 실 기둥: 받침 윗면, 홈의 뒤끝과 앞끝, 앞 턱, 앞 끝
SK_G = 20
BAR, BAR_U, GAP = 2.8, 2.25, 6.2                       # 살의 폭(아래쪽, 레버가 보이는 위쪽), 틈

# ═════════════════ 추 ═════════════════
COINS, COIN_G, COIN_T, COIN_D = 8, 5.42, 1.85, 24.0
CUP_T, CUP_F = 2.4, 2.4                               # 벽, 바닥
CUP_W, CUP_D, CUP_H = COIN_D + 0.8 + 2 * CUP_T, COINS // 2 * COIN_T + 0.4 + 2 * CUP_T, 56.0      # 가로, 앞뒤, 높이
LOOP, CUP_Y = 8.0, 84.0
DROP1 = (R_S + 0.5) * PIT * DEG
FALL = CUP_Y - K.BASE_TOP
N_TOOTH = int(FALL / DROP1)


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def rot(g, a, o=(0, 0)):
    return affinity.rotate(g, a, origin=o)


def shift(g, c):
    return affinity.translate(g, *c)


def big(g):
    return max(getattr(g, "geoms", [g]), key=lambda q: q.area)


def tf(m, ex, ey, ez, o=(0.0, 0.0, 0.0)):
    """입체의 세 축이 ex, ey, ez 로, 원점이 o 로"""
    return m.transform([[float(ex[i]), float(ey[i]), float(ez[i]), float(o[i])] for i in range(3)])


def turned(pts, c=(0.0, 0.0), n=128):
    """[(반지름, 높이)] 옆모습을 세운 축으로 한 바퀴 돌린 입체"""
    return K.CM.cross_section(Polygon([(0.0, pts[0][1]), *pts, (0.0, pts[-1][1])])).revolve(n).translate((*c, 0.0))


def tear(r, n=64):
    """+y 쪽이 45도로 뾰족한 구멍"""
    h = r / math.sqrt(2)
    return unary_union([circ(r, n=n), Polygon([(-h, h), (0, 2 * h), (h, h), (0, 0)])])


def sk(c, z0, z1):
    return K.prism(circ(K.SKEWER_D / 2, c, 32), z0, z1)


def sector(r0, r1, a0, a1, n=24):
    a = np.linspace(a0, a1, n)
    return Polygon([pol(r1, t) for t in a] + [pol(r0, t) for t in a[::-1]])


def clean(m):
    """한 평면의 자잘한 세모를 합쳐 STL 로 적어도 물샐틈없게"""
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flat_make(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


# ═════════════════ 바퀴 윤곽(바퀴 축이 원점, 이 하나가 곧게 위) ═════════════════
@lru_cache(None)
def tooth(e=0.0):
    g = unary_union([circ(RHO_T, (0, R - RHO_T), 64), circ(0.5, pol(RIM, 90 + T_F + 0.6), 32), circ(0.5, pol(RIM, 90 + T_B), 32), circ(0.8, pol(*T_M), 32)]).convex_hull
    raw = unary_union([circ(RIM, n=720), *(rot(g, PIT * k) for k in (-2, -1, 0, 1, 2))])
    front_ = [sector(40.0, 60.0, 90 + PIT * k - 7.0, 90 + PIT * k + 7.0) for k in (-2, -1, 0, 1, 2)]
    ring = X.fillet(unary_union([raw, X.fillet(raw, T_R).intersection(unary_union(front_))]), 1.0)      # 앞면 뿌리는 크게, 등 쪽 뿌리는 작게 둥글린 실제 윤곽에서 이 하나 몫을 잘라 냄
    g = big(ring.intersection(Polygon([pol(46.0, a) for a in np.linspace(90.6, 108.6, 9)] + [pol(66.0, a) for a in np.linspace(108.6, 86.0, 9)])))
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def teeth(e=0.0):
    return [rot(tooth(e), PIT * k) for k in range(NT)]


@lru_cache(None)
def wheel_plan():
    g = X.fillet(unary_union([circ(RIM + 0.05, n=720), *teeth()]).buffer(0.02).buffer(-0.02), 0.5)
    for j in range(3):                                # 창 셋(원본과 같은 수)
        s = sector(WIN0, WIN1, 120 * j + 35, 120 * j + 115, 40)
        g = g.difference(s.buffer(-W_RND).buffer(W_RND, 16))
    return g.simplify(0.01)


# ═════════════════ 레버 윤곽(레버 축이 원점) ═════════════════
@lru_cache(None)
def pallet(s, e=0.0):
    """팔레트. s 1: 왼쪽(입구), 빼기 1: 오른쪽(출구). 이가 오는 쪽 면이 잠금면이고 끝이 이 쪽으로 기울어 끌림이 생김"""
    a = 90 + s * ANG_P
    c = np.array(pol(R, a))
    er = c / np.hypot(*c)
    et = np.array([-er[1], er[0]])
    f = lambda u, v: tuple(c + u * et + v * er)                               # noqa: E731
    k, top, cu = math.tan((DR1 if s > 0 else DR2) * DEG), 15.0, CU1 if s > 0 else CU2
    g = Polygon([f(PW / 2 + k * (CU1 - cu), cu), f(PW / 2 - k * (top - CU1), top), f(-PW / 2 - 5.5, top), f(-PW / 2 - PB1, 8.0), f(-PW / 2 - 0.5, 1.0), f(-PW / 2, -CE)])
    g = shift(g.buffer(-P_RND).buffer(P_RND, 16), (0.0, -CEN))
    return g.buffer(e, 16) if e else g


def tip_floor():
    """홈 끝의 바닥판(안전 손가락까지). 두 멈춤 자리에서 롤러 둘레를 비켜 감"""
    g = box(42, -HH, CBD - TIP, HH)
    for s in (1, -1):
        g = g.difference(circ(RR + GAP_R, pol(CBD, s * LB), 192))
    return big(g)


@lru_cache(None)
def floor_(e=0.0):
    g = tip_floor().buffer(-0.6).buffer(0.6, 16)
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def notch():
    """핀이 드나드는 홈과 벌어진 입구"""
    w, xt = RP + WC, XE
    g = box(CBD - R_PIN - RP - 3.2, -w, 95, w).buffer(-4.4).buffer(4.4, 24)
    return unary_union([g, Polygon([(xt - FD, -w), (xt + 1, -w - FL), (xt + 1, w + FL), (xt - FD, w)])])


@lru_cache(None)
def fork(e=0.0):
    g = tip_floor().intersection(circ(XE, n=720)).difference(notch()).buffer(-0.7).buffer(0.7, 16)
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def body_plan():
    """닻(가운데 판과 두 다리), 팔, 꼬리. 홈 끝은 뺌"""
    to = lambda g: rot(g, ANG_D)                                              # noqa: E731
    legs = [LineString([(0, 5.0), (s * 36.5, -4.6)]).buffer(6.3, 32) for s in (1, -1)]
    crest = Polygon([(-36, -2), (-36, 2.0), (-4, 11.5), (4, 11.5), (36, 2.0), (36, -2)])
    tail = rot(Polygon([(0, -TAIL_H), (TAIL - 12, -TAIL_H), (TAIL, -TAIL_W), (TAIL, TAIL_W), (TAIL - 12, TAIL_H), (0, TAIL_H)]), -4.0)
    arm = to(Polygon([(0, -ARM), (46, -ARM), (46, ARM), (32, ARM), (14, 6.0), (0, 6.0)]))
    body = unary_union([circ(9.0), *legs, crest, tail, arm])
    body = body.union(body.buffer(6.0, 24).buffer(-6.0, 24).intersection(circ(24.0)))      # 축 둘레와 다리·팔이 만나는 안쪽 모서리는 크게 둥글림
    raw = unary_union([body, pallet(1), pallet(-1)])
    g = X.fillet(raw, 2.0).union(unary_union([X.fillet(raw, 4.0).intersection(back_side(s)) for s in (1, -1)])).union(X.fillet(raw, 3.4).intersection(box(20, -30, 45, 0)))
    return big(g.difference(unary_union([relief(1), relief(-1)])))


RLF = 3.2                                             # 오른쪽 자리의 구석 둥글림


def relief(s):
    """레버가 멈춤까지 젖혀졌을 때 잠금면 앞에 든 이끝이 뿌리에 안 닿게 파낸 자리"""
    c, u = np.array(pol(R, 90 + s * ANG_P)) - np.array([0.0, CEN]), np.array(pol(1.0, 90 + s * ANG_P))
    t = np.array([u[1], -u[0]])
    side = Polygon([tuple(c + t * i + u * j) for i, j in ((0.0, -6.0), (-9.0, -6.0), (-9.0, 16.0), (0.0, 16.0))])
    tip = unary_union([rot(circ(R + 1.0, (0.0, -CEN), 720), -s * a) for a in (LB, LB_X)]) if s > 0 else rot(circ(R + 2.2, (0.0, -CEN), 720), LB_X)
    return side.intersection(tip).difference(pallet(s).buffer(0.01)).buffer(-(1.8 if s > 0 else RLF)).buffer(1.8 if s > 0 else RLF, 24).difference(pallet(s))


def back_side(s):
    """팔레트의 등 쪽(이가 안 닿는 쪽)"""
    c, u = np.array(pol(R, 90 + s * ANG_P)) - np.array([0.0, CEN]), np.array(pol(1.0, 90 + s * ANG_P))
    t = np.array([u[1], -u[0]])                       # 바퀴가 도는 쪽 = 등 쪽
    return Polygon([tuple(c + t * i + u * j) for i, j in ((0.0, -4.0), (14.0, -4.0), (14.0, 16.0), (0.0, 16.0))])


TAIL, TAIL_H, TAIL_W = 0.87 * U, 6.0, 13.0             # 꼬리의 길이, 반폭, 끝의 반폭


@lru_cache(None)
def lever_plan(layer):
    """layer 0: 뒤(홈 바닥과 안전 손가락), 1: 앞(홈)"""
    tip = rot(floor_() if layer == 0 else fork(), ANG_D)
    neck = rot(box(36, -ARM, 44, ARM), ANG_D)
    raw = unary_union([body_plan(), tip, neck]).difference(relief(1))
    raw = raw.difference(rot(notch(), ANG_D)) if layer else raw      # 홈 바닥까지 둥근 그대로
    g = raw.union(raw.buffer(3.0, 16).buffer(-3.0, 16).intersection(rot(box(30, -40, 56, 40), ANG_D)))      # 팔과 홈 끝이 만나는 안쪽 모서리
    far = rot(box(CBD - R_PIN - RP - 5.5, -60, 120, 60), ANG_D)
    return big(raw.intersection(far).union(g.difference(far)).difference(relief(1)).buffer(0.01).buffer(-0.01)).simplify(0.004)


# ═════════════════ 균형 바퀴 쪽 윤곽(균형 바퀴 축이 원점, 핀이 레버 축을 보는 자리) ═════════════════
@lru_cache(None)
def lobe(e=0.0):
    """충격 핀과 그것을 축에 잇는 살, 목(핀이 빼기 x 쪽인 틀)"""
    g = X.fillet(unary_union([circ(RN), circ(RP, (-R_PIN, 0)), Polygon([(-R_PIN, -WEB), (-R_PIN, WEB), (-5.0, WEB1), (-5.0, -WEB1)])]), 1.2)
    return g.buffer(e, 16) if e else g


def lam_pin(b):
    """균형 바퀴가 b 도 돌았을 때 핀 가운데를 보는 레버 각"""
    p = (CBD - R_PIN * math.cos(b * DEG), -R_PIN * math.sin(b * DEG))
    return math.degrees(math.atan2(p[1], p[0]))


B_ENG = math.degrees(math.acos((CBD ** 2 + R_PIN ** 2 - XE ** 2) / (2 * CBD * R_PIN)))      # 핀 가운데가 홈 끝을 지나는 각


@lru_cache(None)
def crescent():
    """안전 손가락이 롤러 속으로 지나가는 초승달"""
    out = []
    for b in np.linspace(-B_ENG, B_ENG, 41):
        out += [shift(rot(rot(floor_(), lam_pin(b) + d), -b, (CBD, 0)), (-CBD, 0)) for d in (-0.6, 0.0, 0.6)]
    return unary_union(out).buffer(1.3)


@lru_cache(None)
def roller(e=0.0):
    g = circ(RR).difference(crescent()).buffer(-0.4).buffer(0.4, 16)
    return g.buffer(e, 16) if e else g


def stub_plan(e=0.0):
    return circ(STUB, n=64).intersection(box(-9, -STUB_F, 9, 9)).buffer(e, 8)


# ═════════════════ 물려 가는 길(닿는 윤곽끼리 실제로 밀어 풂) ═════════════════
class Mesh2:
    """이와 팔레트가 저마다 둘레로 et, ep 통통하고 레버 축이 바퀴 축에서 d 만큼 어긋났을 때의 물림. 바퀴 각 0 은 이 하나가 곧게 위를 보는 자리"""

    def __init__(self, et=0.0, ep=0.0, d=(0.0, 0.0)):
        self.t, self.d, self.p = teeth(et), d, [pallet(s, ep) for s in (1, -1)]

    def at(self, lam):
        out = []
        for g in self.p:
            q = shift(rot(g, lam), (self.d[0], CEN + self.d[1]))
            out.append((q, math.degrees(math.atan2(q.centroid.y, q.centroid.x)) - 90))
        return out

    def hit(self, phi, at):
        """0 안 닿음, 1 왼쪽 팔레트, 2 오른쪽 팔레트"""
        for i, (q, a) in enumerate(at):
            h, k0 = rot(q, -phi), round((a - phi) / PIT)
            for k in range(k0 - 2, k0 + 3):
                t = self.t[k % NT]
                if t.intersects(h) and t.intersection(h).area > 1e-7:
                    return i + 1
        return 0

    def drive(self, lams, phi=None, way=-1):
        """레버 각이 lams 를 차례로 지나는 동안의 (바퀴 각, 잡고 있는 팔레트)들. 바퀴는 way 쪽으로 늘 밀림. 끼거나 풀려 달아나면 (까닭, 그때까지)"""
        out = []
        if phi is None:
            a = self.at(lams[0])
            phi = next((float(u) for u in np.arange(0.0, -PIT, -0.05) if not self.hit(u, a)), None)
            if phi is None:
                return "들어갈 틈이 없음", out
        for lam in lams:
            a = self.at(lam)
            h = bool(self.hit(phi, a))
            s, step, top = (-way, 0.05, 120) if h else (way, 0.1, 130)
            k = 1
            while bool(self.hit(phi + s * k * step, a)) == h:
                k += 1
                if k > top:
                    return f"레버 {lam:.1f}도에서 " + ("낌" if h else "풀려 달아남"), out
            lo, hi = step * (k - 1), step * k
            for _ in range(11):
                m = (lo + hi) / 2
                lo, hi = (m, hi) if bool(self.hit(phi + s * m, a)) == h else (lo, m)
            phi += s * (hi if h else lo)
            out.append((phi, self.hit(phi + way * 0.02, a)))
        return "", out


class Pair:
    """핀·롤러(균형 바퀴)와 홈·안전 손가락(레버)의 닿음. el, eb: 레버와 균형 바퀴가 둘레로 통통한 양, d: 균형 바퀴 축이 밀린 양, tw: 균형 바퀴와 크랭크가 헐겁게 틀어진 각"""

    def __init__(self, el=0.0, eb=0.0, d=(0.0, 0.0), tw=0.0, ep=None):
        self.A, self.B, self.d = [fork(el), floor_(el)], [lobe(eb), rot(roller(eb), tw)], d
        self.top = LB - (el + (el if ep is None else ep)) / XT / DEG           # 멈춤 핀에 닿는 각

    def hit(self, lam, b):
        for i, (a, q) in enumerate(zip(self.A, self.B)):
            q, a = shift(rot(q, b), (CBD + self.d[0], self.d[1])), rot(a, lam)
            if a.intersects(q) and a.intersection(q).area > 1e-4:
                return i + 1
        return 0

    def run(self, bs, mode, lam=0.0):
        """균형 바퀴가 bs 를 차례로 지나는 동안의 레버 각. mode "끌림": 이가 레버를 멈춤 쪽으로 당김, "그대로": 밀 때만 움직임, "흔들림": 핀이 떠난 동안 레버가 가운데로 돌아오려 함.
        돌려줌 (까닭, 레버 각들). 핀이 홈 안에 있는데 레버가 멈춤 핀에 막히면 낌"""
        out = []
        for b in bs:
            if self.hit(lam, b):
                for k in np.arange(0.05, 3.0, 0.05):
                    c = [lam + s * k for s in (1, -1) if abs(lam + s * k) <= self.top and not self.hit(lam + s * k, b)]
                    if c:
                        lam = c[0]
                        break
                else:
                    return f"균형 바퀴 {b:.1f}도, 레버 {lam:.1f}도에서 낌", out
            way = {"그대로": 0, "끌림": np.sign(lam) if abs(lam) > 4.5 else 0, "흔들림": 0 if abs(b) < B_ENG + 1 else -np.sign(lam)}[mode]
            for _ in range(500 if way else 0):
                n = lam + way * 0.05
                if abs(n) > self.top or self.hit(n, b):
                    break
                lam = n
            out.append(float(lam))
        return "", out


def sweep_b(a=B_MAX, n=1, step=1.0):
    """균형 바퀴를 0 에서 a, 빼기 a, 다시 0 으로 n 번"""
    q = np.arange(0.0, a + 1e-6, step)
    one = np.concatenate([q[:-1], q[::-1][:-1], -q[:-1], -q[::-1][:-1]])
    return np.concatenate([one] * n + [[0.0]])


# ═════════════════ 바퀴(뽑는 자세: 앞면이 바닥) ═════════════════
MARK_A = 38.6                                         # 멈춰 있을 때 표시 하나가 바늘 앞에 오는 각
MARKS = 4                                             # 바퀴의 표시 수(이 다섯 개마다)


@lru_cache(None)
def wheel_local():
    """바퀴 축이 원점, 높이는 조립한 그대로"""
    m = K.prism(wheel_plan(), ZW0, ZW1) + turned([(R_FL, ZP0), (R_FL, ZP0 + 0.6), (R_S, ZP0 + 0.6 + R_FL - R_S), (R_S, ZW0 - 1.9), (R_S + 2.0, ZW0 + 0.1), (R_S + 2.0, ZW0 + 1.0)])
    m = m - K.prism(circ(K.TURN_D / 2, n=64), 0, 99) - K.prism(circ(HUB + 0.7), 0, HUB_Z + 0.8)
    m = m - K.prism(circ(WIN1, n=256).difference(circ(R_THIN)), ZW0 - 0.01, ZW0 + SPK)      # 살만 얇게(뽑을 때는 위로 열림)
    for j in range(MARKS):
        m = m - K.prism(circ(1.4, pol(45.3, MARK_A + 360 / MARKS * j), 32), 0, 99)
    for a in (0, 180):                                # 실 끝의 매듭이 들어가는 홈 둘
        n = K.prism(box(-0.8, -R_FL - 2, 0.8, 2.6 - R_S), 0, Z_TH + 0.8) + K.prism(box(-2.3, -R_FL - 2, 2.3, 2.6 - R_S), 0, Z_TH - 1.4)
        m = m - n.rotate((0, 0, a))
    return m


def wheel_make():
    return clean(flat_make(wheel_local().rotate((180, 0, 0))))


# ═════════════════ 레버 ═════════════════
@lru_cache(None)
def lever_local():
    m = K.prism(lever_plan(0), ZL0, ZL1) + K.prism(lever_plan(1), ZL1 - 0.01, ZL2)
    return m - K.prism(circ(BB, n=96), 0, 99)


def lever_make():
    return clean(flat_make(lever_local()))


# ═════════════════ 균형 바퀴와 크랭크(핀과 축) ═════════════════
@lru_cache(None)
def rim_local():
    """원판과 안전 롤러(핀이 빼기 x 쪽)"""
    m = K.prism(circ(R_DISK), ZP0, ZP1) + K.prism(circ(RR), ZP1 - 0.01, ZL0 - 0.3) + K.prism(roller(), ZL0 - 0.31, ZC0) + K.prism(stub_plan(), ZC0 - 0.01, ZC0 + 5.2)
    m = m - turned([(BORE_E, 0.0), (BORE_E, Z_ST + 0.3), (BORE_D, Z_ST + 0.3 + BORE_E - BORE_D), (BORE_D, 12.7), (0.4, 12.7 + BORE_D - 0.4)], n=64)
    return m + K.prism(box(-R_DISK + 0.8, -1.0, -RR - 1.0, 1.0), ZP1 - 0.01, ZP1 + 0.6)      # 핀 쪽의 돋은 표시


def rim_make():
    return clean(flat_make(rim_local()))


def groove_cut(r, way=-1):
    """손잡이 꼬치가 지나는 가로 구멍(축에서 XCH 비켜난 자리, x 쪽으로 뻗음). 뾰족한 쪽이 뽑을 때의 위(손잡이는 뒤, 축은 앞)"""
    g, h = tear(K.FIT_D / 2), K.FIT_D / 2 / math.sqrt(2)
    if way < 0:                                       # 손잡이: 비스듬한 천장을 축 구멍 속까지 이어 얇은 조각이 안 남게
        g = unary_union([g, Polygon([(h, h), (-1.8, 2 * h + 1.8), (-1.8, -K.FIT_D / 2), (0, -K.FIT_D / 2)])])
    return tf(K.prism(g, -r, r), (0, 1, 0), (0, 0, way), (way, 0, 0), (0, XCH, ZX))


@lru_cache(None)
def crank_local():
    """충격 핀, 목, 손잡이까지 가는 축이 한 몸"""
    m = K.prism(lobe(), ZC0, ZL2) + turned([(RN, ZL2 - 0.5), (RN, ZL2 + 0.1), (RS, ZL2 + 0.1 + RN - RS), (RS, ZE)])
    s = stub_plan(0.15)
    m = m - K.prism(s, 0, ZC0 + 5.5) - mf.Manifold.hull(K.prism(s, ZC0 + 5.4, ZC0 + 5.5) + K.prism(circ(0.3, n=16), ZC0 + 9.3, ZC0 + 9.5))
    return m - groove_cut(30, 1) - K.prism(circ(BORE_K, n=64), Z_BK, 99)


def crank_make():
    return clean(flat_make(crank_local()))


@lru_cache(None)
def knob_local():
    """손잡이: 덮개의 통을 덮어쓰는 모자. 안쪽 턱이 통의 턱에 닿아 멈춤"""
    m = K.prism(circ(KR), ZH1 + 1.2, ZK - 1.2) + mf.Manifold.cylinder(1.21, KR, KR - 1.2, 128).translate((0, 0, ZK - 1.21))
    m = m - (K.prism(circ(KI), 0, ZT1 + 0.6) - K.prism(sector(RTO + 0.5, KI + 1, 90 - RIB_A / 2, 90 + RIB_A / 2).buffer(0.01), ZH1 + 3.4, ZT1 + 0.7))
    m = m - K.prism(circ(RS + 0.15, n=96), 0, ZE + 0.2)
    m = m - groove_cut(30)
    a = pol(KR + 0.6, 180)                            # 핀이 있는 쪽을 알려 주는 홈
    return m - mf.Manifold.hull(K.prism(circ(1.8, a, 24), 53.0, 99) + K.prism(circ(0.1, (a[0] - 1.7, 0), 8), 49.5, 49.6))


def knob_make():
    return clean(flat_make(knob_local().rotate((180, 0, 0))))


# ═════════════════ 받침(바닥과 벽이 한 몸)과 덮개 ═════════════════
def thread_dir(s=1):
    """실의 바깥 접선(앞에서 본 좌표). 1: 추의 실(감개 위쪽에서 오른쪽 위의 기둥으로), 빼기 1: 되감는 실(감개 왼쪽 위에서 왼쪽 아래로)"""
    a = np.array(W)
    if s < 0:
        t = 110.0
        return a + R_S * np.array(pol(1.0, t)), a + R_S * np.array(pol(1.0, t)) + 70.0 * np.array(pol(1.0, t + 90))
    b = np.array(LUG)
    d = b - a
    L = float(np.hypot(*d))
    t = math.atan2(d[1], d[0]) - math.asin((R_S - LUG_R) / L)
    n = np.array([-math.sin(t), math.cos(t)])
    return a + R_S * n, b + LUG_R * n


def posts():
    """멈춤 핀 둘의 가운데(앞에서 본 좌표): 팔 위(레버가 시계 방향으로 끝까지), 꼬리 위(반시계 방향으로 끝까지)"""
    a = rot(Point(XB, -(HH + RB)), ANG_D - LB)
    b = rot(Point(XT, TAIL_H + RB), LB - 4.0)
    return [(B[0] + g.x, B[1] + g.y) for g in (a, b)]


@lru_cache(None)
def cavity():
    """바퀴, 레버, 균형 바퀴가 도는 빈 곳"""
    lev = unary_union([rot(lever_plan(k), t) for k in (0, 1) for t in np.linspace(-LB_X, LB_X, 25)]).buffer(CL_A, 16)
    c = unary_union([shift(lev, B), circ(R + CL_W, W, 360), circ(R_PIN + RP + CL_A, D, 256), *(circ(RB + 3.0, p, 64) for p in posts())])
    c = c.buffer(4.0, 16).buffer(-4.0, 16).buffer(-2.0).buffer(2.0, 16)
    return Polygon(big(c).simplify(0.01).exterior)


@lru_cache(None)
def outline():
    x0, x1, y0, y1 = -105.5, 75.3, 8.3, 175.0
    g = Polygon([(-68.0, y0), (x1, y0), (x1, y1 - 8), (x1 - 8, y1), (x0 + 18, y1), (x0, y1 - 18), (x0, 108.0), (-68.0, 74.0)])
    g = unary_union([g, cavity().buffer(WALL_T, 32)]).intersection(box(-200, y0, 200, 300))
    return big(g.buffer(-4).buffer(12, 24).buffer(-8, 24))


@lru_cache(None)
def base_plan():
    """받침 바닥(실 기둥이 서는 팔까지)"""
    top = Polygon([(66, 160), (66, 175), (74, 174.5), (92, 169.8), (92, 160)])                                 # 팔의 위쪽을 넓힘
    return big(unary_union([outline(), top, LineString([(60, LUG[1]), LUG]).buffer(LUG_RO, 32)]).buffer(8, 24).buffer(-8, 24))


ZB_A = 7.2                                            # 실 기둥 팔 뿌리의 두께


def arm_pad():
    return big(base_plan().intersection(box(72.0, 100, 81.0, 200)).buffer(-1.0).buffer(1.0, 16))


def pads():
    """레버가 뒤로 기울지 않게 받치는 돋은 자리: 팔 뒤, 꼬리 뒤(실이 지나는 데보다 위)"""
    return [shift(rot(sector(27.0, 33.0, -14, 14), ANG_D), B), shift(sector(40.0, 46.0, -2, 14), B)]


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, ZB) + K.prism(outline().difference(cavity()), ZB - 0.01, ZH0)
    for q in pads():
        m = m + K.prism(q.buffer(-0.8).buffer(0.8), ZB - 0.01, ZL0 - 0.5)
    m = m + turned([(11.0, ZB - 0.01), (8.5, ZB + 2.5), (8.5, ZL0 - 0.4), (PB, ZL0 - 0.4), (PB, ZH1 - 0.6)], B)      # 레버가 흔들리는 기둥
    m = m + turned([(POST_E, ZB - 0.01), (POST_E, Z_ST), (POST_D, Z_ST + POST_E - POST_D), (POST_D, 12.4)], D)          # 균형 바퀴가 도는 기둥
    m = m + K.prism(circ(HUB, W), ZB - 0.01, HUB_Z)
    for p in posts():
        m = m + turned([(RB + 2.0, ZB - 0.01), *[(RB + 2.0 - 2.0 * math.sin(u), ZB + 2.0 - 2.0 * math.cos(u)) for u in np.linspace(0.05, math.pi / 2, 9)], (RB, ZH0 - 0.4)], p)
    for s in (1, -1):
        p, q = thread_dir(s)
        u = (q - p) / np.hypot(*(q - p))
        far = LineString([tuple(p + 30 * u), tuple(q + (5 if s > 0 else 40) * u)]).buffer(2.2, cap_style=2)
        far = far.difference(circ(LUG_RO + 6, LUG))
        w = outline().difference(cavity()).difference(far)      # 홈과 벽이 비스듬히 만나 생기는 칼날 같은 얇은 끝은 잘라 냄
        m = m - K.prism(far.union(w.difference(w.buffer(-1.05).buffer(1.05, 16)).intersection(far.buffer(9.0)).buffer(0.01)), ZB, 99)
    m = m + K.prism(arm_pad(), 0, ZB_A)               # 팔의 뿌리만 조금 두껍게
    r, (z0, z1, z2, z3, z4) = LUG_RO, Z_L
    m = m + turned([(LUG_R + z1 - z0 + 0.01, z0 - 0.01), (LUG_R, z1), (LUG_R, z2), (r, z2 + r - LUG_R), (r, z4)], LUG)
    hs = [circ(K.FIT_D / 2, K.hole(h), 64) for h in (*H_B, H_L)] + [circ(K.FIT_D / 2, W, 64)] + [circ(RB_IN, c, 48) for c in posts()]
    return m - K.prism(unary_union(hs), -1, 99)


def base_make():
    return clean(flat_make(base_asm()))


RF = 4.1                                              # 통 뿌리의 둥글림
EYE = X.model_eye((0.0, 1.45, 5.6), (0.0, 1.45, 0.0), (W[0] - 0.25 * U, W[1] + 0.23 * U, (ZL1 + ZL2) / 2), U)      # 원본을 처음 볼 때의 눈
GY, GY2 = 138.8, 136.7                               # 살 사이의 가운데가 지나는 높이(홈 끝 앞의 줄, 나머지 줄)
COLS_X = ((-68.9, -48.0), (-45.4, -15.8), (-13.2, 13.2), (15.8, 43.0), (45.6, 62.0))


@lru_cache(None)
def slits():
    """살창의 구멍들(앞에서 본 좌표)"""
    keep = unary_union([circ(RTO + RF + 0.8, D), circ(8.5, W), circ(8.7, B)])
    room, out = cavity().buffer(-1.0).difference(keep), []
    for i, (x0, x1) in enumerate(COLS_X):
        y0 = GY if i < 1 else GY2
        for y in [y0 + k * (BAR_U + GAP) for k in range(-1, 6)] + [y0 - (BAR_U + GAP) - k * (BAR + GAP) for k in range(1, 15)]:
            q = box(x0, y - GAP / 2, x1, y + GAP / 2).intersection(room).buffer(-2.0)
            if not q.is_empty and big(q).area > 12.0:
                out.append(big(q).buffer(2.0, 8))
    return out


def needle():
    """덮개 아래쪽의 돋은 세모(바늘)"""
    return [(-4.0, 9.0), (4.0, 9.0), (0.0, 12.6)]


def slit_cut(g):
    """살창 구멍 하나를 눈 자리 쪽으로 모이게 뚫는 입체(살의 옆면이 눈길과 나란해서 덜 가림)"""
    zm = (ZH0 + ZH1) / 2
    k = lambda z: (EYE[2] - z) / (EYE[2] - zm)                                # noqa: E731
    z0, z1 = float(ZH0 - 0.5), float(ZH1 + 0.5)
    c = affinity.scale(affinity.translate(g, -EYE[0], -EYE[1]), k(z0), k(z0), origin=(0, 0))
    q = float(k(z1) / k(z0))
    return K.CM.cross_section(c).extrude(z1 - z0, 0, 0.0, (q, q)).translate((float(EYE[0]), float(EYE[1]), z0))


@lru_cache(None)
def lid_asm():
    m = K.prism(outline(), ZH0, ZH1) + turned([(RTO + RF, ZH1 - 0.01), *[(RTO + RF - RF * math.sin(u), ZH1 + RF - RF * math.cos(u)) for u in np.linspace(0.03, math.pi / 2, 10)], (RTO, ZT1)], D)
    rib = rot(sector(RTO - 0.5, RIB, 90 - RIB_A / 2, 90 + RIB_A / 2), ANG_D + 180, (0, 0))
    m = m + K.prism(shift(rib, D), ZH1 - 0.01, ZT1)
    m = m + K.prism(Polygon(needle()), ZH1 - 0.01, ZH1 + 0.8)
    m = m - mf.Manifold.batch_boolean([slit_cut(g) for g in slits()], mf.OpType.Add)
    hs = [circ(K.FIT_D / 2, K.hole(h), 64) for h in H_B] + [circ(K.FIT_D / 2, W, 64), circ(PB + 0.12, B, 96)]
    return m - K.prism(unary_union(hs), 0, 99) - turned([(RTI + 1.3, ZH0 - 0.5), (RTI + 1.3, ZH0), (RTI, ZH0 + 1.3), (RTI, 99.0)], D)      # 목의 비탈이 들어가는 자리까지


def lid_make():
    return clean(flat_make(lid_asm()))


# ═════════════════ 추(동전 다섯 개씩 두 층을 세워 넣는 납작한 통) ═════════════════
@lru_cache(None)
def cup_make():
    out = box(-CUP_W / 2, -CUP_D / 2, CUP_W / 2, CUP_D / 2)
    m = K.prism(out.buffer(-1.5).buffer(1.5, 8), 0, CUP_H) - K.prism(out.buffer(-CUP_T), CUP_F, 99)
    return clean(m - tf(K.prism(tear(1.3, 32), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, CUP_H - 4.0)))


# ═════════════════ 자세 ═════════════════
AMP_B = 150.0                                         # 보여 주는 한 왕복에서 균형 바퀴가 도는 각


@lru_cache(None)
def beat():
    """그린 대로의 한 왕복: (균형 바퀴 각들, 레버 각들, 바퀴 각들, 잡은 팔레트들)"""
    b = sweep_b(AMP_B, 2, 1.0)
    why, lam = Pair().run(b, "끌림")
    if why:
        raise RuntimeError(why)
    why, f = Mesh2().drive(lam)
    if why:
        raise RuntimeError(why)
    n = (len(b) - 1) // 2
    return b[n:], np.array(lam[n:]), np.array([p for p, _ in f[n:]]), [q for _, q in f[n:]]


def state(s):
    """한 왕복을 1 로 본 자리 s 에서 (균형 바퀴 각, 레버 각, 바퀴 각)"""
    b, lam, phi, _ = beat()
    i = int(round((s % 1.0) * (len(b) - 1)))
    return float(b[i]), float(lam[i]), float(phi[i]) + 0.02 - PIT * math.floor(s)


def wheel_asm(phi):
    return wheel_local().rotate((0, 0, phi)).translate((*W, 0))


def lever_asm(lam):
    return lever_local().rotate((0, 0, lam)).translate((*B, 0))


def on_d(m, b):
    return m.rotate((0, 0, ANG_D + b)).translate((*D, 0))


def kpin_local():
    return tf(sk((0, 0), -SK_X / 2, SK_X / 2), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, XCH, ZX))


def cup_x():
    return LUG[0] + LUG_R


def cup_asm(y):
    return tf(cup_make(), (1, 0, 0), (0, 0, -1), (0, 1, 0), (cup_x(), y, Z_TH))


@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    for h in (*H_B, H_L):
        b = b - K.prism(circ(K.FIT_D / 2, K.hole(h), 64), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "받침": base_asm(), "덮개": lid_asm()}
    d.update({f"꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_B - K.BOARD_T) for h in H_B})
    d.update({"실 기둥 꼬치": sk(LUG, -K.BOARD_T, SK_G - K.BOARD_T), "바퀴 꼬치": sk(W, 0.0, SK_W)})
    return d


def movers(s):
    b, lam, phi = state(s)
    return {"바퀴": wheel_asm(phi), "레버": lever_asm(lam), "원판": on_d(rim_local(), b), "크랭크": on_d(crank_local(), b), "손잡이": on_d(knob_local(), b), "손잡이 꼬치": on_d(kpin_local(), b), "추 통": cup_asm(CUP_Y - DROP1 * s)}


# ═════════════════ 물림 검사(뽑기 오차와 틈의 가장 나쁜 때) ═════════════════
OFF_W, OFF_D = 0.4, 0.5                               # 레버 축과 바퀴 축, 균형 바퀴 축과 레버 축이 저마다 구멍의 틈만큼 반대로 밀릴 때
DIR5 = ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))
DIR9 = (*DIR5, (0.71, 0.71), (-0.71, 0.71), (0.71, -0.71), (-0.71, -0.71))
ERR = ((0.0, 0.0), (0.3, 0.3), (-0.3, -0.3), (0.3, -0.3), (-0.3, 0.3))


def pair_run(k):
    """핀·롤러와 홈·안전 손가락: 둘레 오차 ERR[k], 축이 다섯 쪽으로 밀리고 크랭크와 균형 바퀴가 3도 틀어질 때, 레버가 끌리거나 그대로이거나 가운데로 돌아오려 할 때. [(경우, 까닭, 레버가 젖혀진 가장 큰 각, 핀이 떠난 동안의 가장 작은 각, 핀이 멈춤 핀 앞에서 남긴 각)]"""
    el, eb = ERR[k]
    b, out = sweep_b(B_MAX + 6, 1, 1.0), []
    for d in DIR9 if k == 2 else DIR5:                # 가장 헐거운 짝은 비스듬히 밀릴 때까지
        for tw in (3.0, -3.0):
            for m in ("끌림", "그대로", "흔들림"):
                P = Pair(el, eb, (OFF_D * d[0], OFF_D * d[1]), tw)
                why, lam = P.run(b, m)
                a = np.abs(np.array(lam)) if lam else np.zeros(1)
                away = np.abs(b[:len(a)]) > B_ENG + 2
                out.append((f"{d[0] * OFF_D:g}, {d[1] * OFF_D:g} 밀림, {tw:g}도, {m}", why, float(a.max()), float(a[away].min()) if away.any() else 0.0, P.top - float(a.max())))
    return out


def sway(a, n=2, step=0.2):
    u = np.linspace(-a, a, int(round(2 * a / step)) + 1)
    return np.concatenate([np.concatenate([u[:-1], u[:0:-1]]) for _ in range(n)] + [[u[0]]])


HOLD_MIN = 5.0                                        # 핀이 홈을 떠나며 레버를 두고 가는 가장 작은 각의 아래쪽(핀·홈 검사에서 나온 값이 이보다 큰지 봄). 물림과 끌림을 이 각부터 멈춤까지 봄


def top_of(e):
    """둘레가 저마다 e 통통할 때 레버가 멈춤 핀까지 젖혀지는 가장 큰 각(기둥과 구멍의 틈까지)"""
    return LB + (BB - PB - 2 * e) / XT / DEG


def reach(M, top):
    """레버가 젖혀질 수 있는 가장 큰 각: 멈춤 핀까지, 또는 그보다 먼저 팔레트가 이 사이에 꽉 끼는 데까지(이는 통통하고 팔레트는 홀쭉할 때)"""
    room = lambda a: all(any(not M.hit(u, A) for u in np.arange(0.0, -PIT, -0.05)) for A in (M.at(a), M.at(-a)))      # noqa: E731
    a = top
    while not room(a):
        a -= 0.1
    return a if a == top else a - 0.1


def mesh_run(k, way=-1):
    """이와 팔레트의 둘레 오차가 ERR[k] 이고 축이 여러 쪽으로 밀리며 레버가 HOLD_MIN 까지만, 또는 끝까지 젖혀질 때: [(경우, 까닭, 값들)]"""
    (et, ep), out = ERR[k], []
    for d in DIR9 if k in (1, 2) else DIR5:
        M = Mesh2(et, ep, (OFF_W * d[0], OFF_W * d[1]))
        for a in (HOLD_MIN, reach(M, top_of(ep))):
            p = sway(a)
            why, f = M.drive(p, way=way)
            v = {}
            if not why:
                n = (len(p) - 1) // 2
                q, l_ = np.array([x for x, _ in f[n:]]), p[n:]
                g = np.diff(q)
                j = np.nonzero(np.abs(g) > 1.0)[0]
                v = dict(adv=float(q[-1] - q[0]), drop=[float(abs(g[i])) for i in j], at=[float(l_[i] * np.sign(l_[i + 1] - l_[i])) for i in j], back=float(np.maximum(g * -way, 0).sum() / 2), far=float(a))
            out.append((f"{d[0] * OFF_W:g}, {d[1] * OFF_W:g} 밀림, {a:.1f}도", why, v))
    return out


@lru_cache(None)
def draw_arms(k):
    """잡힌 이가 레버를 멈춤 쪽으로 당기는 팔과, 마찰이 버티는 팔(mm): [(레버 각, 당기는 팔, 마찰 팔, 이끝에서 닿은 자리의 반지름)]. 축이 다섯 쪽으로 밀릴 때까지"""
    (et, ep), out = ERR[k], []
    for d in DIR9 if k == 1 else DIR5:
        d = (OFF_W * d[0], OFF_W * d[1])
        M = Mesh2(et, ep, d)
        a = reach(M, top_of(ep))
        p = sway(a)
        why, f = M.drive(p)
        n = (len(p) - 1) // 2
        for want in (HOLD_MIN, a, -HOLD_MIN, -a):
            i = n + int(np.argmin(np.abs(p[n:] - want) + 50 * np.array([k != (1 if want > 0 else 2) for _, k in f[n:]])))
            phi, k = f[i]
            A = M.at(p[i])[k - 1][0]
            T = min((rot(t, phi) for t in M.t), key=lambda t: t.distance(A))
            u, v = (np.array(q.coords[0]) for q in shapely.ops.nearest_points(T.buffer(-0.05), A))
            nr = (v - u) / np.hypot(*(v - u))
            r = v - np.array([d[0], CEN + d[1]])
            out.append((float(p[i]), float(r[0] * nr[1] - r[1] * nr[0]) * np.sign(want), float(abs(r @ nr)), float(np.hypot(*v))))
    return out


# ═════════════════ 힘 ═════════════════
RHO_G, G9 = 1.24e-3, 9.81e-3                          # 플라스틱 1 mm3 의 g, 1 g 의 무게 N
T_K = X.HOLD * KR                                     # 손잡이 둘레를 50 N 으로 돌리는 돌림힘
T_S = X.HOLD * (R_S + 0.5)                            # 실을 50 N 으로 당길 때 바퀴를 돌리는 돌림힘


@lru_cache(None)
def mass(name):
    """벽 4겹에 속 15퍼센트일 때의 무게 N"""
    m, v = {"바퀴": wheel_make, "추 통": cup_make, "레버": lever_make, "원판": rim_make, "크랭크": crank_make, "손잡이": knob_make}[name](), 0.0
    for z in np.arange(0.25, m.bounding_box()[5], 0.5):
        g = K.D.man_slice(m, float(z))
        v += 0.0 if g.is_empty else 0.5 * (g.area - 0.85 * g.buffer(-X.WALL).area)
    return v * RHO_G * G9


@lru_cache(None)
def lever_off():
    """레버의 무게중심이 축에서 옆으로 벗어난 거리(속까지 고르다고 볼 때와 벽만일 때 가운데 큰 쪽)"""
    a = v = av = vv = 0.0
    for z in np.arange(ZL0 + 0.25, ZL2, 0.5):
        g = K.D.man_slice(lever_local(), float(z))
        c = g.difference(g.buffer(-X.WALL))
        a, v, av, vv = a + g.area * g.centroid.x, v + g.area, av + c.area * c.centroid.x, vv + c.area
    return max(abs(a / v), abs(av / vv))


def weight():
    return mass("추 통") + COINS * COIN_G * G9


def wrap():
    """실이 기둥을 감는 각(라디안)"""
    p, q = thread_dir()
    return math.acos(float(np.dot((q - p) / np.hypot(*(q - p)), (0.0, -1.0))))


def pull_of(mu):
    return weight() * math.exp(-mu * wrap())


def drive_ratio(mu, e=0.0):
    """추가 바퀴를 돌리는 돌림힘이 축 마찰의 몇 배인가"""
    p, q = thread_dir()
    d, T = (q - p) / np.hypot(*(q - p)), pull_of(mu)
    J = X.Journal((HUB_Z + 0.8, HUB_Z + 3.8), (ZW1 - 3.0, ZW1), (K.TURN_D / 2,) * 2, 6.0, R_FL)
    J2 = [((0.0, -mass("바퀴"), 0.0), (0.0, 0.0, 16.0)), ((T * d[0], T * d[1], 0.0), (0.0, 0.0, Z_TH))]
    return T * (R_S - abs(e)) / (mu * J.drag(J2, abs(e)))


def dlam(b):
    """균형 바퀴가 1도 돌 때 핀이 레버를 돌리는 각의 크기"""
    return abs(lam_pin(b + 0.05) - lam_pin(b - 0.05)) / 0.1


@lru_cache(None)
def wrong_side():
    """레버를 반대쪽에 놓고 끼운 때: 핀이 홈 바깥을 밀어 레버를 멈춤 핀에 누름. (핀이 미는 힘 N, 레버를 돌리는 돌림힘, 닿는 자리, 미는 방향) 두 쪽 가운데 큰 것(레버 축이 원점, 균형 바퀴 축이 +x)"""
    out = []
    for s in (1, -1):
        for b in np.arange(150.0, 0.0, -0.25) * s:
            if Pair().hit(s * LB, b):
                a, c = shapely.ops.nearest_points(shift(rot(lobe(-0.1), b), (CBD, 0)), rot(fork(-0.05), s * LB))
                n = np.array([c.x - a.x, c.y - a.y])
                n = n / np.hypot(*n)
                arm = abs((c.x - CBD) * n[1] - c.y * n[0])
                out.append((T_K / arm, T_K / arm * abs(c.x * n[1] - c.y * n[0]), (c.x, c.y), tuple(n), s))
                break
    return max(out)


@lru_cache(None)
def tip_jam():
    """팔레트 끝이 이끝을 곧게 누르며 막힌 때(실을 손으로 붙들어 바퀴가 못 비킬 때): (레버를 돌리는 돌림힘, 이끝이 받는 힘). 팔레트 끝이 이끝 원에 닿는 레버 각(오차까지 5도 안)에서 핀의 지레 비가 가장 클 때"""
    b = next(q for q in np.arange(0.0, 60.0, 0.1) if abs(lam_pin(q)) >= 5.0)
    t = T_K / min(dlam(q) for q in np.linspace(0, b, 20))
    return t, t / (CEN * math.sin(ANG_P * DEG))


def knob_J():
    return X.Journal((ZH0 + 1.5, ZH0 + 6.0), (ZT1 - 4.0, ZT1), (RTI, RTI), 12.0, KR)


def knob_rows():
    """(잠기는 마찰, 마찰마다의 손 힘): 손잡이 둘레 끝의 1 N 짐, 레버를 젖힐 때 되미는 힘(끌림과 마찰을 이기고 이를 푸는 힘), 무게까지"""
    h = {}
    for nm, a in (("위", 90), ("옆", 0), ("아래", -90)):
        c, s = math.cos(a * DEG), math.sin(a * DEG)
        h.update({f"{nm} {k}": v for k, v in X.pushes((KR * c, KR * s, ZK - 7.5), (KR * c, KR * s, ZK), (-s, c, 0)).items()})
    J = knob_J()
    lock, need = {"손잡이": X.turn_lock(J, h)}, {"손잡이": {}}
    arms = [q for k in range(5) for q in draw_arms(k)]
    w = [((0, -(mass("크랭크") + mass("손잡이") + mass("원판")), 0), (0, 0, 25.0))]
    for m in X.MUS:
        N = pull_of(0.0) * (R_S + 0.5) / R            # 잡힌 이가 팔레트를 누르는 힘(실이 안 미끄러질 때, 가장 셈)
        t = max(N * (a + m * b) for _, a, b, _ in arms) + m * (PB + 0.3) * (mass("레버") + N) + mass("레버") * lever_off()
        F = t / (CBD - R_PIN)                         # 핀이 홈을 미는 힘
        need["손잡이"][m] = X.turn_need(J, m, h, loads=[((0, -1.0, 0), (KR, 0, ZK)), ((0, F, 0), (-R_PIN, 0, 18.0)), *w], torque=m * F * (RP + 0.3) + 0.0)
    return lock, need


def stay():
    """멈춤에 기댄 레버를 떼어 놓으려는 것과 붙드는 것 N mm: 마찰마다 (당기는 돌림힘, 무게가 떼려는 돌림힘, 마찰이 버티는 돌림힘)"""
    arms = [q for k in range(5) for q in draw_arms(k)]
    out = {}
    for m in (0.0, *X.MUS):
        N = pull_of(m) * R_S / R * (1 - 1 / max(drive_ratio(max(m, 0.05)), 1.01))
        out[m] = (min(N * a for _, a, _, _ in arms), mass("레버") * lever_off(), min(N * m * b for _, _, b, _ in arms) + m * PB * mass("레버") * 0.9)
    return out


# ═════════════════ 끼임 ═════════════════
def cup_side():
    return unary_union([box(-CUP_W / 2, 0, CUP_W / 2, CUP_H), Polygon([(-CUP_W / 2 + CUP_T, CUP_H - 5), (CUP_W / 2 - CUP_T, CUP_H - 5), (0.5, CUP_H - 4 + LOOP), (-0.5, CUP_H - 4 + LOOP)])])


def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    arm = base_plan().intersection(box(60, 0, 150, 200))
    return {"추 통": ("C", fat(cup_side()), Z_TH + CUP_D / 2), "받침의 팔과 실 기둥": ("fix", fat(arm), Z_L[4]), "바닥판": ("fix", box(-120, -40, 120, K.BASE_TOP), 63.0),
            "덮개": ("fix", fat(outline()), ZH1), "손잡이": ("K", fat(circ(KR)), ZK)}


@lru_cache(None)
def nip():
    x = cup_x()
    top = LUG[1] - LUG_RO - CUP_H - 0.5               # 실을 끝까지 당기면 추 통이 받침의 팔에 닿음
    paths = [X.Path("되감는 실을 당겨 추를 올렸다 내림", lambda t, e: {"C": (0.0, (x, t)), "K": (0.0, D), "손": (0.0, (500.0, t))}, lambda e: K.BASE_TOP + max(e, 0.0) + 0.1, lambda e: top - 2 * max(e, 0.0), "swing", hand=[("손", (0.0, 0.0))], same="실에 매달려 곧게 오르내림"),
             X.Path("손잡이를 돌림", lambda t, e: {"C": (0.0, (x, 40.0)), "K": (t, D), "손": (0.0, (500.0, 0.0))}, -B_MAX - 6, B_MAX + 6, "swing", hand=[("K", (KR, 0.0))], same="멈춤 턱에서 멈춤 턱까지 덮개의 통 속에서 그냥 돎")]
    return X.Pinch(nip_bodies, paths, plays={"K": [(0, 0.3, 0), (0, -0.3, 0), (0, 0, 0.3), (0, 0, -0.3)], "C": [(0, 5.0, 0), (0, -5.0, 0)]},
                   no_play={"손": "손 자체(몸이 없음)"}, skip={frozenset(("손잡이", "덮개")): "둥근 손잡이가 덮개의 평평한 앞면 앞 1.2 mm 에서 제자리로 돎. 덮개의 통은 손잡이 속에 있음"})


CAGE_H = 0.5


def cage(r=3.75):
    """살창 덮개 안에 손가락이 닿는가: 안 움직이는 것과 손잡이를 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락 끝(지름 7.5 인 공)의 가운데가 밖에서 이어져 갈 수 있는 자리를 모두 찾음.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴·레버·원판의 칸 수, 덮개 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수)"""
    lo, n = np.array([-112.0, 0.0, -1.0]), np.array([392, 376, 84])
    xs, ys, zs = (lo[i] + CAGE_H * (np.arange(n[i]) + 0.5) for i in range(3))
    XX, YY = np.meshgrid(xs, ys, indexing="ij")

    def vox(ms):
        V = np.zeros(n, bool)
        for m in ms:
            b = m.bounding_box()
            for k in np.nonzero((zs > b[2]) & (zs < b[5]))[0]:
                g = K.D.man_slice(m, float(zs[k]))
                if not g.is_empty:
                    V[:, :, k] |= shapely.contains_xy(g, XX, YY)      # 칸의 가운데가 살 속일 때만 막힌 것으로(틈을 좁게 보지 않게)
        return V

    def fat(V, r_):
        q = int(math.ceil(r_ / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        Q = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r_ * r_
        sh, ax_ = [int(a + 2 * q + (a % 2)) for a in n], (0, 1, 2)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * np.fft.rfftn(Q.astype(np.float32), sh, ax_), sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    S = statics()
    free = ~fat(vox([*S.values(), on_d(knob_local(), 0.0), on_d(crank_local(), 0.0).trim_by_plane((0, 0, 1), ZH0)]), r)      # 크랭크는 통 속에 든 축만
    room = shapely.contains_xy(cavity(), XX, YY)[:, :, None] & (zs < ZH0)
    at = np.zeros(n, bool)
    at[0], at[-1], at[:, -1], at[:, :, -1] = True, True, True, True
    at &= free
    was = -1
    while at.sum() != was:
        was = at.sum()
        for i in range(3):
            for d in (1, -1):
                P, Q = np.moveaxis(at, i, 0)[::d], np.moveaxis(free, i, 0)[::d]
                for k in range(1, len(P)):
                    P[k] |= P[k - 1] & Q[k]
    mv = vox([m for s in (0.0, 0.1, 0.25, 0.5, 0.75) for k, m in movers(s).items() if k in ("바퀴", "레버", "원판", "크랭크")]) & (zs < ZH0)
    return int((mv & fat(at, 5.0)).sum()), int((at & room).sum()), int(at.sum())


def openings():
    """트인 데를 입체에서 바로 잼: (덮개를 0.5 mm 마다 자른 단면의 구멍들의 가장 큰 내접원 지름, 받침의 벽에서 실이 나오는 홈의 가장 큰 폭)"""
    m, best = lid_asm(), 0.0
    hs = unary_union([circ(K.FIT_D / 2 + 0.2, c, 32) for c in (W, *(K.hole(h) for h in H_B))] + [circ(RTI + 1.5, D), circ(PB + 0.4, B)])      # 꼬치와 축과 기둥으로 찬 구멍
    for z in np.arange(ZH0 + 0.05, ZH1, 0.5):
        g = outline().difference(K.D.man_slice(m, float(z)).buffer(0.001)).difference(hs)
        for q in getattr(g, "geoms", [g]):
            if q.area > 0.5:
                lo, hi = 0.0, 12.0
                while hi - lo > 0.005:
                    k = (lo + hi) / 2
                    lo, hi = (lo, k) if q.buffer(-k / 2, 32).is_empty else (k, hi)
                best = max(best, hi)
    side = 0.0
    for z in np.arange(ZB + 0.25, ZH0, 0.5):
        g = outline().difference(cavity()).difference(K.D.man_slice(base_asm(), float(z)).buffer(0.001)).difference(hs)
        for q in getattr(g, "geoms", [g]):
            if q.area > 0.5:
                lo, hi = 0.0, 12.0
                while hi - lo > 0.005:
                    k = (lo + hi) / 2
                    lo, hi = (lo, k) if q.buffer(-k / 2, 32).is_empty else (k, hi)
                side = max(side, hi)
    return best, side


# ═════════════════ 덮개의 굽힘(공통 판 셈) ═════════════════
def lid_args(walls=True):
    """덮개의 윤곽, 창들, 두께, 받침. walls: 벽 안쪽 선이 받칠 때(누르는 짐), 아니면 받침 꼬치만(앞으로 당기거나 비트는 짐. 벽이 돕는 몫은 안 셈)"""
    holes = slits() + [circ(K.FIT_D / 2, c, 48) for c in (W, *(K.hole(h) for h in (H_B if walls else ())))] + [circ(PB + 0.12, B, 64), circ(RTI, D, 64)]      # 꼬치로만 붙들 때 그 구멍은 붙드는 자리가 됨
    wall = LineString(cavity().exterior.coords).intersection(outline().buffer(-0.2))
    sup = [("받침", q) for q in getattr(wall, "geoms", [wall]) if q.length > 1] if walls else [("받침", Point(*K.hole(h))) for h in H_B]
    return outline(), holes, ZH1 - ZH0, sup


def lid_poke(part):
    """살창을 손끝으로 50 N 누를 때(왼쪽 반, 오른쪽 반)"""
    return XP.worst_poke(*lid_args(), zone=cavity().buffer(-1.0).intersection(box(-120, 0, -20, 200) if part == 0 else box(-20, 0, 120, 200)))


HT = 9.0                                             # 덮개를 비트는 셈의 처음 칸 크기


def lid_tube(k):
    """통에 걸리는 짐: 0~3 손잡이 끝을 옆으로 50 N 밀 때(통이 덮개를 비틂), 4 손잡이를 앞으로 50 N 당길 때(크랭크가 덮개를 앞으로 밂)"""
    ring = circ(RTO + 1.5, D, 96).difference(circ(RTI, D, 96))
    g, h, t, sup = lid_args(False)
    part = box(-120, 0, 16.3, 200)                    # 통이 있는 왼쪽 조각만(오른쪽 살과 꼬치가 돕는 몫을 빼므로 더 나쁜 쪽)
    args = big(g.intersection(part)), [q for q in h if q.intersects(part)], t, [q for q in sup if q[1].intersects(part)]
    if k == 4:
        return XP.plate_fe(*args, [(ring, -X.HOLD)])
    a = 45.0 * k
    half = [ring.intersection(Polygon([D, *(pol(40.0, a + s * 90 + t, D) for t in np.linspace(-90, 90, 13))])) for s in (1, -1)]
    q = [abs((g.centroid.x - D[0]) * math.cos((a + 90) * DEG) + (g.centroid.y - D[1]) * math.sin((a + 90) * DEG)) for g in half]
    F = X.HOLD * (ZK - (ZH0 + ZH1) / 2) / sum(q)
    return XP.plate_fe(*args, [(half[0], F), (half[1], -F)], h=HT)


# ═════════════════ 이가 떨어져 팔레트를 치는 힘(추가 저절로 만드는 부딪음) ═════════════════
HIT_K = (300.0, 600.0, 1200.0)                        # 닿는 자리의 굳기 N/mm: 이만 휠 때 1200 쯤, 팔레트·꼬치·레버까지 휘면 500 쯤
DROP_A = 8.0                                          # 이가 떨어지는 가장 큰 각(물림 검사에서 나온 값이 이보다 작은지 봄)


def drop_hit():
    """마찰 없이 추가 바퀴를 DROP_A 만큼 밀어 돌린 일이 모두 부딪는 힘이 될 때의 힘 N(굳기마다)"""
    e = weight() * (R_S + 0.5) * DROP_A * DEG
    return [math.sqrt(2 * k * e) for k in HIT_K]


# ═════════════════ 부러지지 않는가 ═════════════════
def twist(g, T):
    """단면 g(벽 4겹만)를 비트는 돌림힘 T 의 응력(폰 미제스)"""
    return math.sqrt(3) * T / (2 * g.buffer(-X.WALL / 2).area * X.WALL)


def fe_lever(k):
    """앞에서 본 레버(평면). 축 구멍 둘레를 붙들므로 왼쪽(팔과 왼쪽 팔레트)과 오른쪽(꼬리와 오른쪽 팔레트)을 따로 풂(이어진 살이 돕는 몫은 안 셈). 왼쪽: 0 핀이 홈의 벽을 밀고 왼쪽 팔레트가 이끝에 막힘,
    1 핀이 반대 벽을 밂, 2 반대쪽에 끼워 핀이 홈 바깥을 밂(꼬리가 멈춤 핀에), 3 그 반대(팔이 멈춤 핀에), 4 이가 왼쪽 팔레트를 옆으로 밂(실을 50 N 으로 당긴 힘과, 떨어져 치는 힘의 1.5배 가운데 큰 것).
    오른쪽: 5 오른쪽 팔레트가 이끝에 막힘, 6 꼬리가 멈춤 핀에 눌림, 7 이가 오른쪽 팔레트를 옆으로 밂"""
    t, F = tip_jam()
    fr = lambda p, a=0.0: tuple(float(v) for v in rot(Point(*p), ANG_D + a).coords[0])      # noqa: E731
    N, T, c, n, s0 = wrong_side()
    x, pp = CBD - R_PIN, []

    def pal(s):
        c_, u = np.array(pol(R, 90 + s * ANG_P)) - np.array([0.0, CEN]), np.array(pol(1.0, 90 + s * ANG_P))
        return c_, u, np.array([u[1], -u[0]])         # 자리, 바깥쪽, 바퀴가 도는 쪽

    def jam(s):
        c_, u, _ = pal(s)
        return "edge", tuple(c_ + ((CU1 if s > 0 else CU2) - CE) / 2 * u), tuple(F * u), 1.2      # 팔레트 끝의 비스듬한 면 가운데

    def side(s):
        c_, u, v = pal(s)
        return "edge", tuple(c_ + ((CU1 if s > 0 else CU2) + 0.6) * u - (PW / 2 - 0.6 * math.tan((DR1 if s > 0 else DR2) * DEG)) * v), tuple(max(T_S / R, 1.5 * max(drop_hit())) * v), 1.0

    def pin(s):
        n_ = fr((0.0, s))
        return "edge", fr((x, s * (RP + WC))), (n_[0] * t / x, n_[1] * t / x), 1.5

    def bad(s):
        q = s * s0
        a, m = rot(Point(c[0], q * c[1]), -s * LB).coords[0], rot(Point(n[0], q * n[1]), -s * LB).coords[0]
        return "edge", fr(a), tuple(N * v for v in fr(m)), 1.5
    if k == 0:
        pp = [pin(1), jam(1)]
    elif k == 1:
        pp = [pin(-1)]
    elif k == 2:
        pp = [bad(1)]
    elif k == 3:
        v = fr((0.0, 1.0))
        pp = [bad(-1), ("edge", fr((XB, -HH)), (T / XB * v[0], T / XB * v[1]), 2.0)]
    elif k == 4:
        pp = [side(1)]
    elif k == 5:
        pp = [jam(-1)]
    elif k == 6:
        q, v = rot(Point(XT, TAIL_H), -4.0).coords[0], rot(Point(0.0, -1.0), -4.0).coords[0]
        pp = [("edge", tuple(q), (T / XT * v[0], T / XT * v[1]), 2.0)]
    else:
        pp = [side(-1)]
    g = big(lever_plan(1).intersection(box(-90, -90, 2, 90) if k < 5 else box(-2, -90, 90, 90)))
    return X.plane_fe(g, pp, [(circ(BB + 1.0), 1, 1)], ZL2 - ZL0, near=1.0, cells=1500)


def fe_tooth(way):
    """바퀴의 이 하나: 팔레트 끝이 이끝을 가운데 쪽으로 누르고, 실을 당긴 바퀴를 막아 옆으로도 밀 때(way 1, 빼기 1). way 0: 떨어진 이가 팔레트를 치는 힘의 1.5배(뒤쪽으로)"""
    a = 90.0
    g = wheel_plan().intersection(Polygon([(0, 0), *(pol(120.0, q) for q in np.linspace(a - 40, a + 45, 21))])).difference(circ(WIN1 + 0.2))
    ends = [(LineString([pol(38.0, q), pol(50.0, q)]).buffer(2.5), 1, 1) for q in (a - 38, a + 43)]
    return X.plane_fe(big(g), [("edge", (0.0, R), (way * T_S / R, -tip_jam()[1]), 0.9) if way else ("edge", pol(R - RHO_T, 90 - RHO_T / R / DEG), (-1.5 * max(drop_hit()), 0.0), 0.9)], ends, ZW1 - ZW0, near=2.0, cells=1500)


def fe_lobe(way):
    """크랭크의 핀과 살(평면): 가장 세게 막힌 때의 핀 힘"""
    N = max(wrong_side()[0], tip_jam()[0] / (CBD - R_PIN))
    s = stub_plan(0.15)
    return X.plane_fe(lobe().difference(s), [("edge", (-R_PIN, way * RP), (0.0, -way * N), 1.2)], [(s.buffer(1.2), 1, 1)], ZL2 - ZC0, near=0.6, cells=1200)


def fe_posts():
    """세운 기둥들(속이 무른 모델까지): 덮개의 통, 멈춤 핀, 크랭크의 목"""
    N, T, *_ = wrong_side()
    u = np.linspace(0.03, math.pi / 2, 10)
    prof = [(RTO + RF, ZH1)] + [(RTO + RF - RF * math.sin(a), ZH1 + RF - RF * math.cos(a)) for a in u] + [(RTO, ZT1)]
    tube = X.post_fe(prof, [(ZH0, RTI), (ZT1, RTI)], ZH1, ZH0, lambda z: X.HOLD * (ZK - ZH0 - 1.5) / (ZT1 - ZH0 - 1.5) * np.maximum(ZT1 - np.asarray(z), 0.0), {"덮개의 통 뿌리(손잡이를 옆으로)": (ZH1, ZH1 + 6), "덮개의 통": (ZH1 + 6, ZT1 - 1)}, pull=X.HOLD)
    v = np.linspace(0.05, math.pi / 2, 10)
    prof = [(RB + 2.0, ZB)] + [(RB + 2.0 - 2.0 * math.sin(a), ZB + 2.0 - 2.0 * math.cos(a)) for a in v] + [(RB, ZH0 - 0.4)]
    P = T / min(XB, XT)
    bank = X.post_fe(prof, [(0.0, RB_IN), (ZH0 - 0.4, RB_IN)], ZB, 0.0, lambda z: P * np.maximum((ZL0 + ZL2) / 2 - np.asarray(z), 0.0), {"멈춤 핀(잘못 끼워 레버가 눌릴 때)": (ZB, ZB + 5)})
    return {**tube, **bank}


def fe_arm():
    """받침의 팔: 실 기둥의 바깥 끝을 앞으로 50 N 당길 때(공통 판 셈). 오른쪽 벽이 두꺼운 살로 이어진 자리와 가까운 꼬치만 붙듦(실 기둥 꼬치가 돕는 몫은 안 셈)"""
    g = base_plan().intersection(box(38, 95, 200, 200))
    w = outline().difference(cavity()).buffer(-0.05)
    pegs = [("받침", Point(*K.hole(h))) for h in H_B if K.hole(h)[0] > 45 and K.hole(h)[1] > 105]
    return XP.plate_fe(big(g), [], [(None, ZB), (arm_pad(), ZB_A), (big(w.intersection(box(40, 97, 200, 200))).simplify(0.6), ZH0), (circ(LUG_RO - 0.05, LUG, 64), 2.5 * ZB)], [*pegs, ("받침", LineString([(39, 98), (39, 168)]))], [((LUG[0] + LUG_RO - 1.0, LUG[1]), X.HOLD, 2.0)])


def shaft_rows():
    """핀 축: 손잡이 앞 끝 둘레를 옆으로 50 N 밀면 굽힘과 비틀림이 함께 걸림(핀이 막힌 때). 높이 0.1 mm 마다 그 높이의 단면으로 둘을 합침"""
    low, r, best = ZT1 + 0.8, K.FIT_D / 2, {}         # 손잡이가 축을 엇갈려 누르는 두 높이는 low 와 ZE
    Fa = X.HOLD * (ZK - low) / (ZE - low)
    for z in np.arange(ZT1, ZE, 0.1):
        M, u = X.HOLD * (ZK - z) if z < low else Fa * (ZE - z), z - ZX
        w = max(math.sqrt(max(r * r - u * u, 0.0)), 2 * r / math.sqrt(2) - u if u > r / math.sqrt(2) else 0.0)      # 뾰족한 구멍의 그 높이 반폭
        cut = w > 0 and XCH - w < RS
        g = circ(RS).difference(box(-20, XCH - w, 20, 20)) if cut else circ(RS)
        a, t = (1.5 if cut else 1.2) * M / X.zmod_worst(X.shell(g.difference(circ(BORE_K)))), (1.3 if cut else 1.0) * twist(g, T_K)
        k = "축에서 손잡이 꼬치가 지나는 자리" if cut else "축이 통에서 나오는 자리"
        best[k] = max(best.get(k, 0.0), math.hypot(a, t))
    return [(f"크랭크의 {k}(손잡이를 옆으로 밀 때의 굽힘과 비틀림을 합침)", v, X.LIM_X) for k, v in best.items()]


K_SPK = 2                                             # 살에 가장 나쁜 이(이 스무 개를 다 대 보고 고름)


def fe_spoke():
    """바퀴 살: 떨어진 이가 치는 힘의 1.5배가 이끝을 옆으로 밀고 실이 감긴 통이 버틸 때(평면. 살은 얇게 파낸 두께로)"""
    a = 90 + PIT * K_SPK
    p, F, t = pol(R - RHO_T, a - 1.0), 1.5 * max(drop_hit()), pol(1.0, a + 90)
    th = lambda x, y: np.where((np.hypot(x, y) > R_THIN) & (np.hypot(x, y) < WIN1), ZW1 - ZW0 - SPK, ZW1 - ZW0)      # noqa: E731
    return X.plane_fe(wheel_plan().simplify(0.05), [("edge", p, (F * t[0], F * t[1]), 1.0)], [(circ(R_S - 0.2).difference(circ(K.TURN_D / 2, n=64)), 1, 1)], th, near=4.0, cells=1500, ban=[circ(15.0, p)])      # 이는 fe_tooth 가 따로 봄


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    N, T, *_ = wrong_side()
    tj, F = tip_jam()
    out = []
    span = ZH0 - ZL0 + 6.0
    P = max(N + T / min(XB, XT), F + tj / (CBD - R_PIN))
    out.append(("레버가 흔들리는 기둥(가장 세게 막힌 때, 받침과 덮개가 양쪽에서 붙듦)", X.post_stress(P * (span / 4 - (ZL2 - ZL0) / 8), PB), X.LIM_X))
    out.append(("바퀴 꼬치(이끝이 눌릴 때)", math.hypot(F, T_S / R) * ((ZH0 - HUB_Z + 2.0) / 4 - (ZW1 - ZW0) / 8) / (math.pi * d ** 3 / 32), X.LIM_SK))
    out.append(("바퀴 꼬치(실을 당길 때)", X.skewer(H, ZH0 - HUB_Z + 2.0, d, "두 끝"), X.LIM_SK))
    ax = circ(RS)
    out += shaft_rows()
    out.append(("크랭크의 목(핀이 밀 때 굽힘과 비틀림)", 1.3 * math.hypot(X.post_stress(max(N, tj / (CBD - R_PIN)) * (ZH0 + 1.5 - (ZC0 + ZL2) / 2), RS, 0.0, 0.0, 1.0), twist(ax, T_K)), X.LIM_X))
    bore = circ(RN).difference(stub_plan(0.15))
    out.append(("크랭크의 목에서 원판이 끼는 구멍 둘레", math.sqrt(3) * T_K / (2 * circ(RN - 1.0).area * 2.0), X.LIM_X))
    r = T_K / ((RTO + RIB) / 2)
    out.append(("멈춤 턱(손잡이를 끝까지 돌려 밀 때)", 1.5 * r * 1.2 / ((ZT1 - ZH1 - 4.0) * (RTO * RIB_A * DEG) ** 2 / 6), X.LIM_X))
    out.append(("손잡이 꼬치(축과 손잡이가 엇갈려 누름)", X.skewer(T_K / 5.0, 5.0, d, "두 끝"), X.LIM_SK))
    g = T_S * 1.0 / R * (R * math.tan(ANG_P * DEG)) / (CBD - TIP)
    out.append(("원판의 기둥(실을 당겨 안전 손가락이 롤러를 밀 때)", max(X.post_stress(3.0 * g * (ZL1 - Z_ST - POST_E + POST_D), POST_D), X.post_stress(3.0 * g * (ZL1 - ZB), POST_E)), X.LIM_X))
    f = 2 * H * math.sin(wrap() / 2)
    out.append(("실 기둥의 뿌리", X.post_stress(f * (Z_TH - ZB), LUG_R, K.FIT_D / 2), X.LIM_X))
    leg = box(-WIN0 * math.sin(20 * DEG), 0, WIN0 * math.sin(20 * DEG), ZW1 - ZW0 - SPK)      # 바퀴 살 하나의 가장 좁은 단면
    out.append(("바퀴 살(실을 당기는 돌림힘을 셋 가운데 둘이 버틸 때)", 1.5 * T_S / 2 / X.zmod_worst(X.shell(leg)), X.LIM_X))
    out.append(("추 통의 실 구멍 위 살", 1.5 * (H / 2) / (2 * CUP_T * (4.0 - 1.3 * math.sqrt(2))), X.LIM_X))
    assert bore.area > 0
    return out


def pull():
    """받침 꼬치가 뽑히는 힘: 전체가 뒤판에서, 덮개만 받침에서"""
    kn = [(D[0] + KR * math.cos(a), D[1] + KR * math.sin(a), ZK) for a in np.radians(range(0, 360, 45))]
    edge = [(x, y, ZH1) for x, y in list(outline().simplify(2.0).exterior.coords)[:-1]]
    P = [K.hole(h) for h in H_B]
    a = X.anchor_pull(base_plan(), [*P, K.hole(H_L)], {"손잡이 끝": kn, "덮개의 가장자리": edge, "실 기둥": [(LUG[0] + LUG_RO, LUG[1], Z_L[4])]})
    b = X.anchor_pull(outline(), P, {"덮개만, 손잡이 끝": kn}, z0=ZH0)
    return {**a, **b}


# ═════════════════ 입체로 보는 것 ═════════════════
def finger():
    S = {k: m for k, m in statics().items() if k in ("뒤판", "바닥판", "받침")}
    S["덮개"] = lid_asm() - K.prism(circ(KR, D), ZH1 + 0.3, 99)               # 손잡이 속에 든 통은 뺌
    return X.finger_gap(D, KR, ZK, {**S, "추 통": cup_asm(CUP_Y)})


def over(part):
    S = {k: m for k, m in statics().items() if k != "바닥판"}
    if part == 0:
        return X.overlap(S, movers, [i / 24 for i in range(0, 13)])
    if part == 1:
        return X.overlap(S, movers, [i / 24 for i in range(13, 25)] + [N_TOOTH / 2, N_TOOTH - 0.2])
    return X.overlap({"바닥판": statics()["바닥판"]}, lambda s: {**movers(s), "받침": S["받침"], "덮개": S["덮개"]}, [0.0, 0.25, 0.5, 0.75, N_TOOTH])


def limits():
    """(멈춤 턱에 닿는 균형 바퀴의 각, 1도 더 갔을 때 막힌 부피) 두 쪽, (멈춤 핀에 닿는 레버의 각, 0.5도 더 갔을 때 막힌 부피) 두 쪽"""
    a, b, L, S = [], [], lid_asm(), base_asm()
    for s in (1, -1):
        t = next((float(q) for q in np.arange(140.0, 175.0, 0.25) if X.hit(on_d(knob_local(), s * q), L) > 1e-2), 199.0)
        a.append((t, X.hit(on_d(knob_local(), s * (t + 1.0)), L)))
        t = next((float(q) for q in np.arange(9.0, 13.0, 0.05) if X.hit(lever_asm(s * q), S) > 1e-2), 99.0)
        b.append((t, X.hit(lever_asm(s * (t + 0.5)), S)))
    return a, b


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S, M = statics(), movers(0.0)
    f = X.first_stop
    return {"바퀴를 앞으로": f(M["바퀴"], [S["덮개"]]), "바퀴를 뒤로": f(M["바퀴"], [S["받침"]], (0, 0, -1)), "레버를 앞으로": f(M["레버"], [S["덮개"]]), "레버를 뒤로": f(M["레버"], [S["받침"]], (0, 0, -1)),
            "크랭크를 앞으로": f(M["크랭크"], [S["덮개"]]), "크랭크를 뒤로": f(M["크랭크"], [M["원판"]], (0, 0, -1)), "원판을 앞으로": f(M["원판"], [M["크랭크"]]), "원판을 뒤로": f(M["원판"], [S["받침"]], (0, 0, -1)),
            "손잡이를 앞으로": f(M["손잡이"], [M["손잡이 꼬치"]]), "손잡이 꼬치를 앞으로": f(M["손잡이 꼬치"], [M["크랭크"]]), "덮개를 위로": f(S["덮개"], [S[f"꼬치 {h}"] for h in H_B], (0, 1, 0))}


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    S, M = statics(), movers(0.0)
    flip = lambda m, c, z: m.translate((-c[0], -c[1], -z)).rotate((0, 180, 0)).translate((c[0], c[1], z))      # noqa: E731
    out = {"바퀴를 뒤집어": max(0.0, X.hit(flip(M["바퀴"], W, (ZP0 + ZW1) / 2), S["받침"]) + X.hit(flip(M["바퀴"], W, (ZP0 + ZW1) / 2), S["덮개"])) + X.hit(flip(M["바퀴"], W, (ZP0 + ZW1) / 2), M["레버"]),
           "레버를 뒤집어": X.hit(flip(M["레버"], B, (ZL0 + ZL2) / 2), S["받침"])}
    c = crank_local().rotate((0, 0, 0))
    out["크랭크를 반 바퀴 틀어"] = X.hit(c.rotate((0, 0, 180)), rim_local())
    out["크랭크를 반의반 바퀴 틀어"] = min(X.hit(c.rotate((0, 0, a)), rim_local()) for a in (90, 270))
    out["손잡이를 틀어"] = min(X.hit(kpin_local().rotate((0, 0, a)), crank_local()) for a in (90, 180, 270))
    q = S["덮개"].translate((-W[0], -(8.3 + 175.0) / 2, 0)).rotate((0, 0, 180)).translate((W[0], (8.3 + 175.0) / 2, 0))
    out["덮개를 거꾸로"] = sum(X.hit(q, S[k]) for k in S if k.startswith("꼬치")) + X.hit(q, M["크랭크"])
    return out


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S, M = statics(), movers(0.0)
    z = (0, 0, 1)
    todo = [("받침", S["받침"], z, 40.0)] + [(f"꼬치 {h}", S[f"꼬치 {h}"], z, 40.0) for h in H_B] + [("실 기둥 꼬치", S["실 기둥 꼬치"], z, 30.0)]
    todo += [("바퀴 꼬치", S["바퀴 꼬치"], z, 40.0), ("바퀴", M["바퀴"], z, 40.0), ("원판", M["원판"], z, 40.0), ("레버", M["레버"], z, 40.0), ("크랭크", M["크랭크"], z, 40.0), ("덮개", S["덮개"], z, 60.0)]
    a = (ANG_D + state(0.0)[0]) * DEG
    todo += [("손잡이", M["손잡이"], z, 40.0), ("손잡이 꼬치", M["손잡이 꼬치"], (math.cos(a), math.sin(a), 0), 40.0), ("추 통", M["추 통"], z, 40.0)]
    return X.assembly([S["뒤판"]], todo)


def seen():
    """원본에서 보이는 것이 살창 사이로 보이는 몫"""
    def grid(g, d=0.8):
        b = g.buffer(-0.2)
        return [(x, y) for x in np.arange(b.bounds[0], b.bounds[2], d) for y in np.arange(b.bounds[1], b.bounds[3], d) if b.contains(Point(x, y))]

    def put(dots, a, c, z):
        n, m = math.cos(a * DEG), math.sin(a * DEG)
        return [np.array([c[0] + n * x - m * y, c[1] + m * x + n * y, z]) for x, y in dots]

    def bite(s_):
        g = pallet(s_).intersection(circ(R + 6.0, (0.0, -CEN)))
        dots = grid(g)

        def f(s):
            b, lam, phi = state(s)
            P = put(dots, lam, B, ZL2 + 0.05)
            for j in range(NT):
                a = (90 + phi + PIT * j) % 360
                if abs(a - 90 - s_ * ANG_P) < 9:
                    P += [np.array([*pol(r, a + 0.4, W), ZW1 + 0.05]) for r in np.arange(54.0, R - 0.3, 1.0)]
            return P
        return f

    def teeth_(s):
        return [np.array([*pol(r, 90.5 + state(s)[2] + PIT * j, W), ZW1 + 0.05]) for j in range(NT) for r in (53.0, 55.0, 57.0, 59.0)]

    def mark(s):
        P = [np.array([x, 10.0, ZH1 + 0.85]) for x in (-1.5, 0.0, 1.5)]
        for j in range(MARKS):
            c = pol(45.3, MARK_A + 360 / MARKS * j + state(s)[2], W)
            P += [np.array([*pol(1.5, a, c), ZW1 + 0.05]) for a in range(0, 360, 60)]
        return P
    tip = grid(rot(fork(), ANG_D), 1.2)
    pin = grid(circ(RP, (-R_PIN, 0.0)))

    def notch_(s):
        b, lam, _ = state(s)
        return put(tip, lam, B, ZL2 + 0.05) + put(pin, ANG_D + b, D, ZL2 + 0.05)

    def knob_(s):
        a = ANG_D + state(s)[0]
        return [np.array([*pol(r_, a + d, D), ZK + 0.05]) for r_ in (6.0, 11.0) for d in range(0, 360, 60)]

    def body_(s):
        return put(grid(body_plan().difference(circ(PB)), 3.0), state(s)[1], B, ZL2 + 0.05)
    al = lambda s: [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"왼쪽 팔레트가 이를 무는 자리": bite(1), "오른쪽 팔레트가 이를 무는 자리": bite(-1), "바퀴의 이": teeth_, "바퀴의 표시와 바늘": mark, "홈 끝과 핀": notch_, "균형 바퀴(손잡이)": knob_, "레버": body_}, al, [i / 12 for i in range(12)], EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="296-base.stl", label="받침(벽과 기둥들이 한 몸)", count=1, make=base_make, pose="넓은 바닥을 아래로 놓고 벽과 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="296-lid.stl", label="살창 덮개(손잡이가 도는 통과 한 몸)", count=1, make=lid_make, pose="넓은 뒷면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="296-wheel.stl", label="탈진 바퀴(실이 감기는 통과 한 몸)", count=1, make=wheel_make, pose="이가 있는 넓은 면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="296-lever.stl", label="레버(팔레트 둘과 한 몸)", count=1, make=lever_make, pose="안전 손가락이 있는 면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="296-balance.stl", label="원판(안전 롤러와 한 몸)", count=1, make=rim_make, pose="넓은 면을 바닥에 놓고 짧은 자루가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="296-crank.stl", label="핀 축(충격 핀과 긴 축이 한 몸)", count=1, make=crank_make, pose="핀이 있는 면을 바닥에 놓고 긴 축이 위로 서게 뽑아요(서포트 없이). 가장자리에 붙는 챙을 둘러요"),
    dict(file="296-knob.stl", label="손잡이(균형 바퀴)", count=1, make=knob_make, pose="막힌 앞 끝을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="296-cup.stl", label="추 통", count=1, make=cup_make, pose="막힌 쪽을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(받침과 덮개를 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_G, count=1, use="실 기둥 꼬치(실 기둥을 뒤판에 붙들어요)", at=[H_L]),
    dict(len=SK_W, count=1, use="바퀴 꼬치(탈진 바퀴가 이 둘레로 돌아요)", at=["받침 가운데 구멍"]),
    dict(len=SK_X, count=1, use="손잡이 꼬치(손잡이를 핀 축에 묶어요)", at=["손잡이 옆 구멍"]),
]
RINGS = {2: 0, 4: 0}
STR1, STR2 = 45, 40                                   # 추의 실, 되감는 실의 길이 cm(매듭 몫까지 넉넉히)
BUY = [("면실(굵기 1 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{STR1} cm 1줄과 {STR2} cm 1줄"), ("추: 100원 동전", f"{COINS}개")]


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
H1, H2 = list(H_B[:5]), list(H_B[5:])

GUIDE = dict(
    principle="추는 탈진 바퀴를 한쪽으로 계속 돌리려고 해요. 그런데 레버에 달린 팔레트 두 개가 바퀴의 이를 붙잡고 있어요. 팔레트는 이를 막았다가 놓아주는 갈고리예요. "
              "균형 바퀴는 왼쪽 오른쪽으로 크게 도는 바퀴예요. 여기서는 손잡이가 균형 바퀴예요. 균형 바퀴와 함께 도는 작은 핀을 충격 핀이라고 해요. 충격 핀은 한가운데를 지날 때만 레버 끝의 홈에 들어가서 레버를 툭 젖혀요. "
              "그러면 한 팔레트가 이를 놓아주고 다른 팔레트가 다음 이를 붙잡아요. 바퀴는 반 칸만 돌아요. 한 번 갔다 오면 꼭 이 하나만큼 돌아요. "
              "핀이 홈을 떠나면 레버는 멈춤 핀에 기대어 기다려요. 이가 팔레트를 멈춤 핀 쪽으로 당겨 줘서 레버가 저절로 떨어지지 않아요. 그래서 균형 바퀴는 대부분의 시간 동안 레버와 떨어져 자유롭게 돌아요. 이렇게 이를 조금씩 놓아주는 장치를 탈진기라고 해요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {STR1} cm 1줄과 {STR2} cm 1줄로 잘라요.",
        f"받침을 뒤판 앞면에 대요. 실이 걸리는 둥근 기둥이 오른쪽 위에 오게 해요. {SK_B} mm 꼬치 {len(H1)}개를 받침 구멍을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"{SK_B} mm 꼬치 {len(H2)}개를 {', '.join(H2)} 구멍에 똑같이 꽂아요. 둥근 기둥에는 {SK_G} mm 꼬치 1개를 {H_L} 구멍까지 꽂아요.",
        f"탈진 바퀴 뒤의 통에는 작은 홈이 두 개 있어요. 실 끝에 매듭을 짓고 홈마다 실을 하나씩 끼워요. 긴 실이 추의 실이에요. 추의 실을 앞에서 볼 때 시곗바늘이 도는 쪽으로 통에 한 바퀴 반 감아요. 짧은 실은 감지 않아요. 받침 가운데 구멍에 {SK_W} mm 꼬치 1개를 꽂고 바퀴를 끼워요. 통이 뒤로 가게 해요. 추의 실은 오른쪽 위 벽의 홈으로, 짧은 실은 왼쪽 아래 벽의 홈으로 빼요.",
        "원판을 왼쪽 위의 가는 기둥에 끼워요. 원판에 돋은 작은 줄이 오른쪽을 보게 해요. 레버를 가운데 위의 굵은 기둥에 끼워요. 홈이 있는 끝이 원판 앞으로 가고, 두 팔레트가 바퀴의 이에 걸리게 해요. 핀 축을 원판의 자루에 끼워요. 자루의 납작한 쪽을 맞추고, 핀이 레버 끝의 홈에 들어가게 해요.",
        "덮개를 핀 축과 꼬치들에 맞춰 끝까지 밀어 끼워요. 덮개가 받침 벽에 딱 붙으면 잘된 거예요. 레버가 두 멈춤 핀 사이에서 조금 흔들리는지 살창으로 봐요.",
        f"손잡이를 핀 축에 씌워요. 손잡이 옆 구멍에 {SK_X} mm 꼬치 1개를 끝까지 꽂아요. 안 들어가면 손잡이를 돌려 구멍을 맞춰요. 손잡이 앞의 작은 홈이 핀이 있는 쪽이에요.",
        f"추 통에 100원 동전을 {COINS // 2}개씩 두 층으로 {COINS}개 넣어요. 추의 실을 둥근 기둥 위로 넘겨 오른쪽으로 내리고, 추 통의 두 구멍에 꿰어 묶어요. 추 통이 둥근 기둥 바로 아래에 오게 해요. 짧은 실 끝에는 큰 매듭을 지어요.",
        f"손잡이를 잡고 왼쪽과 오른쪽으로 끝까지 천천히 돌려요. 홈이 가운데를 지날 때마다 레버가 툭 젖혀지고 바퀴가 반 칸 돌아요. 한 번 갔다 오면 이 하나만큼 돌고 추가 {DROP1:.0f} mm쯤 내려가요. 덮개 아래쪽의 세모가 바늘이에요. 바퀴에 뚫린 작은 구멍은 이 다섯 개마다 하나씩 있어요. 추가 바닥에 닿으면 손잡이를 이리저리 돌리면서 왼쪽 실을 살살 당겨 다시 감아요. 손잡이를 세게 치지 않아요. 살창 구멍에는 아무것도 넣지 않아요.",
    ],
    ask=["바퀴의 이는 20개예요. 균형 바퀴가 몇 번 갔다 와야 탈진 바퀴가 한 바퀴 돌까요?",
         "손잡이를 한쪽 끝 가까이에서 조금씩 흔들어 보세요. 레버와 바퀴가 움직이나요? 정지 탈진기(289번)의 닻과 견주어 보세요."],
    simplify=[
        "균형 바퀴가 스스로 가지는 않아요. 손으로 돌려요. 진짜 시계에는 균형 바퀴를 되돌려 주는 머리털 스프링이 있고, 이가 팔레트를 밀어 주는 힘으로 계속 흔들려요. 뽑은 플라스틱은 거칠어서, 미는 힘보다 비벼지며 잃는 힘이 더 커요.",
        "모델(책의 기계를 본뜬 3D 설계)에서는 태엽통이 바퀴를 돌려요. 여기서는 동전을 넣은 추와 실로 돌려요. 왼쪽의 짧은 실은 다시 감을 때 써요.",
        f"바퀴의 이 20개, 두 팔레트가 바퀴에 닿는 자리, 바퀴와 레버와 균형 바퀴의 거리는 모델의 비율과 같아요. 레버가 젖혀지는 각은 한쪽 {OR_LB:g}도에서 {LB:g}도로 늘렸어요. 충격 핀은 축에서 더 멀리 옮겼어요. 뽑을 때 크기가 조금 달라져도 이를 놓치거나 걸리지 않게 하려는 거예요.",
        f"모델의 핀은 한쪽 {OR_BE:.0f}도까지 홈 안에 있어요. 여기서는 {B_ENG:.0f}도까지만 있어요. 균형 바퀴는 모델에서 {OR_AMP:.0f}도씩 돌지만, 여기서는 {B_MAX:.0f}도쯤에서 멈춰요. 한 바퀴를 넘게 돌면 핀이 레버의 바깥쪽을 치기 때문이에요.",
        f"모델에는 원판 뒤에 큰 균형 바퀴가 있어요. 이 크기로 뽑으면 지름이 {0.84 * U:.0f} mm 예요. 여기서는 지름 {2 * KR:g} mm 로 작게 만들어 덮개 앞에 두고 손잡이로 써요. 큰 바퀴가 뒤에 있으면 레버와 덮개에 가려 거의 안 보이기 때문이에요. 핀이 한가운데에서만 레버를 건드리고, 홈을 떠나면 균형 바퀴가 레버와 떨어져 자유롭게 도는 것은 모델과 같아요.",
        "레버 끝에 뾰족한 안전 손가락을 달고, 핀 축 둘레에 한쪽이 파인 안전 롤러를 달았어요. 핀이 홈 밖에 있을 때 레버가 흔들려도 넘어가지 못하게 막아요. 진짜 시계에도 있는 부분이에요. 핀은 부러지지 않게 축에서 뻗은 살로 받쳤어요.",
        "멈춤 핀 두 개는 레버 꼬리의 위아래에서 팔과 꼬리의 위쪽으로 옮겼어요. 아래쪽에는 바퀴가 있어서 굵은 핀을 세울 자리가 없어요.",
        "앞에 살창 덮개를 씌웠어요. 이와 팔레트 사이에 손가락이 끼이지 않게 하려는 거예요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         f"추를 끝까지 감으면 균형 바퀴를 {N_TOOTH}번쯤 갔다 오게 할 수 있어요. 바퀴가 안 돌면 바퀴와 레버가 가볍게 도는지 먼저 봐요. 그다음 이끝과 팔레트의 거친 데를 사포로 살살 문질러요. 기름은 바르지 않아요. "
         "추 통과 실을 손으로 세게 당기지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def small():
    return dict(ratio={(m, e): drive_ratio(m, e) for m in (0.2, 0.5, 0.77) for e in (0.0, 0.3)}, knob=knob_rows(), stay=stay(), arms=[min(a for _, a, _, _ in draw_arms(k)) for k in range(5)], stress=stress_rows(), pull=pull(), fall=self_run(), posts=fe_posts())


def solid_():
    return dict(limits=limits(), stops=stops(), wrong=wrong(), fing=finger(), over=[over(k) for k in range(3)], order=order())


def self_run():
    """스스로 가는가: 이가 팔레트의 비탈을 밀어 레버에 주는 일과, 풀 때 되밀며 잃는 일(바퀴의 돌림힘이 1도 돌 때를 1 로): {마찰: (주는 일, 잃는 일)}. 핀·축에서 잃는 몫은 빼고 셈(스스로 가는 쪽으로 봐 줌)"""
    b, lam, phi, h = beat()
    out = {}
    for m in X.MUS:
        gain = lost = 0.0
        for i in range(1, len(lam)):
            dl, dp = lam[i] - lam[i - 1], phi[i - 1] - phi[i]      # dp: 앞으로 간 각
            if abs(dl) < 1e-9 or abs(dp) > 1.0 or h[i] != h[i - 1]:
                continue
            slide = 0.55 * abs(dl)                    # 이끝이 팔레트 위를 미끄러지는 길(레버 축에서 이끝까지의 팔 33~37 을 이끝 반지름 60 으로 나눈 값의 작은 쪽)
            gain += max(dp, 0.0)
            lost += max(-dp, 0.0) + m * slide
        out[m] = (gain, lost)
    return out


JOBS = ["fe_lever(0)", "fe_lever(1)", "fe_lever(2)", "fe_lever(3)", "fe_lever(4)", "fe_lever(5)", "fe_lever(6)", "fe_lever(7)", "fe_tooth(0)", "fe_tooth(1)", "fe_tooth(-1)", "fe_lobe(1)", "fe_spoke()", "fe_arm()", "lid_poke(0)", "lid_poke(1)", *(f"lid_tube({k})" for k in range(5)), "cage()", "openings()", "small()", "solid_()", "seen()",
        *(f"pair_run({k})" for k in range(5)), *(f"mesh_run({k})" for k in range(5)), *(f"mesh_run({k}, 1)" for k in range(5)), *X.pinch_jobs("nip()", 2)]
GROUPS = [("fe_lever(0)", "fe_lever(1)", "fe_lever(2)", "fe_lever(3)"), ("fe_lever(4)", "fe_lever(5)", "fe_lever(6)", "fe_lever(7)"), ("fe_tooth(0)", "fe_tooth(1)", "fe_tooth(-1)", "fe_lobe(1)", "fe_arm()"), ("fe_spoke()",), ("lid_tube(0)", "lid_tube(1)", "lid_tube(2)", "lid_tube(3)", "lid_tube(4)"),
          tuple(f"pair_run({k})" for k in range(5)), tuple(f"mesh_run({k})" for k in range(5)), tuple(f"mesh_run({k}, 1)" for k in range(5)), ("openings()", "seen()"), ("small()",)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=GROUPS)
    s, d = J["small()"], J["solid_()"]
    b = [statics()[k].bounding_box() for k in ("받침", "덮개")]
    cx = cup_x()
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침과 추 통이 뒤판 폭 안", all(K.name_of(*K.hole(h)) == h for h in (*H_B, H_L)) and min(q[0] for q in b) >= K.BOARD_X[0] and max(q[3] for q in b) <= K.BOARD_X[1] and cx + CUP_W / 2 < K.BOARD_X[1] and Z_TH - CUP_D / 2 > 1.0,
             f"바퀴 축 높이 {W[1]:g}, 레버 축 높이 {B[1]:.2f}, 균형 바퀴 축 ({D[0]:.1f}, {D[1]:.1f}). 받침 꼬치 {'·'.join(H_B)}, 실 기둥 {H_L}. 받침은 뒤판보다 {b[0][4] - K.BOARD_Y[1]:.1f} mm 위로 나옴. 추 통의 오른쪽 끝 {cx + CUP_W / 2:.1f}(뒤판 끝 {K.BOARD_X[1]:g}), 추 통과 뒤판 사이 {Z_TH - CUP_D / 2:.1f} mm")
    M = [(ERR[k], *q) for k in range(5) for q in J[f"mesh_run({k})"]]
    bad = [q for q in M if q[2] or abs(q[3]["adv"] + PIT) > 0.05 or len(q[3]["drop"]) != 2]
    val = [q[3] for q in M if not q[2]]
    dr, at = [x for v in val for x in v["drop"]], [x for v in val for x in v["at"]]
    n0 = J["mesh_run(0)"][0][2]
    rows.add("요점: 균형 바퀴가 한 번 갔다 오면 바퀴가 꼭 이 하나(18도)만 감. 걸리거나 풀려 달아나지 않음", not bad, f"이와 팔레트가 둘레로 저마다 따로 0.3 mm 통통하거나 홀쭉한 다섯 짝, 레버 축이 다섯 쪽(둘 다 통통하거나 둘 다 홀쭉할 때는 아홉 쪽)으로 {OFF_W:g} mm 까지 밀리고 레버가 끝까지 또는 {HOLD_MIN:g}도까지만 젖혀질 때 모두 {len(M)}가지를 윤곽끼리 밀어 풂: 나아간 각 {-max(v['adv'] for v in val):.2f}~{-min(v['adv'] for v in val):.2f}도, 반 번에 한 번씩 떨어짐(그린 대로 {n0['drop'][0]:.1f}도와 {n0['drop'][1]:.1f}도, 모두 {min(dr):.1f}~{max(dr):.1f}도)" + (f". 틀린 것 {[(q[0], q[1], q[2]) for q in bad][:4]}" if bad else ""))
    P = [(ERR[k], *q) for k in range(5) for q in J[f"pair_run({k})"]]
    jam = [q for q in P if q[2]]
    hold, left = min(q[4] for q in P), min(q[4] for q in P if q[1].endswith("그대로"))
    rows.add("요점: 핀이 가운데에서만 홈에 들고, 떠난 동안 레버가 반대쪽으로 넘어가지 않음(안전 손가락과 롤러)", not jam and hold > 1.0 and min(at) > 0.5, f"핀 가운데가 홈 끝을 지나는 각은 한쪽 {B_ENG:.1f}도, 도는 각은 {B_MAX:.0f}도 남짓. 레버와 핀 축이 둘레로 저마다 0.3 mm 통통하거나 홀쭉한 다섯 짝, 축이 다섯 쪽(둘 다 홀쭉할 때는 아홉 쪽)으로 {OFF_D:g} mm 밀림, 3도 헐거움, 레버가 끌리거나 그대로이거나 가운데로 떠밀릴 때 모두 {len(P)}가지로 끝에서 끝까지 돌림: 낀 것 {len(jam)}가지. 핀이 떠난 동안 레버를 가운데 쪽으로 끝까지 떠밀어도 같은 쪽에 {hold:.1f}도 남음. 이는 레버가 가운데를 지나 반대쪽으로 {min(at):.1f}~{max(at):.1f}도 갔을 때에야 풀리므로 떠밀려도 이가 안 풀림" + (f". {jam[:3]}" if jam else ""))
    in_ = min(q[5] for q in P if q[1].endswith("그대로"))
    far = min(q[3]["far"] for q in M if not q[2] and q[3]["far"] > HOLD_MIN)
    rows.add("핀이 레버를 젖히는 동안 멈춤 핀에 막히지 않음(정상 동작에 굳은 멈춤이 없음)", in_ > 0.3, f"핀이 저 혼자 레버를 미는 가장 큰 각은 멈춤 핀에 닿는 각보다 적어도 {in_:.1f}도 작음(멈춤 핀에 닿기 전에 팔레트가 이 사이에 먼저 꽉 차는 오차까지 레버는 적어도 {far:.1f}도까지 젖혀짐). 손잡이는 {B_MAX + 4:.0f}도쯤에서 덮개의 통에 있는 턱에 닿아 멈추고 그 힘은 핀으로 안 감")
    st = s["stay"]
    rows.add("요점: 이가 레버를 멈춤 핀 쪽으로 당김(끌림). 레버의 무게로는 안 떨어짐", min(s["arms"]) > 0 and left > HOLD_MIN and all(a + f > w for a, w, f in st.values()), f"핀은 레버를 적어도 {left:.1f}도 젖혀 두고 떠남. {HOLD_MIN:g}도에서 멈춤까지, 잡힌 이가 레버를 멈춤 쪽으로 돌리는 팔의 가장 작은 값: 그린 대로 {s['arms'][0]:.1f} mm, 둘 다 0.3 통통할 때 {s['arms'][1]:.1f}, 둘 다 홀쭉할 때 {s['arms'][2]:.1f}, 이만 통통할 때 {s['arms'][3]:.1f}, 팔레트만 통통할 때 {s['arms'][4]:.1f}(모두 멈춤 쪽). 당기는 돌림힘과 마찰이 붙드는 돌림힘, 무게가 떼려는 돌림힘(뉴턴 mm): " + ", ".join(f"마찰 {m:g} 에서 {a:.2f}와 {f:.2f}, {w:.2f}" for m, (a, w, f) in st.items()) + ". 더 세게 흔들려도 안전 손가락이 막음")
    B_ = [(ERR[k], *q) for k in range(5) for q in J[f"mesh_run({k}, 1)"]]
    badb = [q for q in B_ if q[2] or abs(q[3]["adv"] - PIT) > 0.05]
    rows.add("되감기: 손잡이를 돌리며 되감는 실을 당기면 한 번에 이 하나씩 거꾸로 돎", not badb, f"같은 {len(B_)}가지에서 " + ("모두 18도씩 되돌아감" if not badb else f"틀린 것 {[(q[0], q[1], q[2]) for q in badb][:4]}"))
    rt = s["ratio"]
    rows.add("추가 바퀴를 돌리는 힘이 막는 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", all(rt[0.5, e] >= 5.0 and rt[0.77, e] >= 1.1 for e in (0.0, 0.3)), f"추 {weight() / G9:.0f} g(동전 {COINS}개), 실이 기둥에 {math.degrees(wrap()):.0f}도 감겨 미끄러지며 잃는 힘까지 셈: " + ", ".join(f"마찰 {m:g} 에서 {rt[m, 0.0]:.1f}배(감개가 0.3 작고 구멍이 0.3 클 때 {rt[m, 0.3]:.1f}배)" for m in (0.2, 0.5, 0.77)))
    ru = s["fall"]
    rows.add("균형 바퀴가 스스로 가지 않고 손으로 돌리는 까닭(판가름)", ru[0.5][0] < ru[0.5][1], "이가 팔레트를 밀어 레버에 주는 일과 이를 풀며 비벼지며 잃는 일(바퀴의 돌림힘이 1도 돌 때를 1로, 한 번 갔다 올 때): " + ", ".join(f"마찰 {m:g} 에서 {a:.1f} 대 {c:.1f}" for m, (a, c) in ru.items()) + ". 뽑은 플라스틱의 마찰 0.2~0.77 가운데 멈추는 데가 있으므로 스스로 가는 것으로 만들지 않음")
    e = weight() * FALL
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래, 바닥까지 이 {N_TOOTH}개", math.sqrt(20.0 * e) < X.PINCH_LIM and N_TOOTH >= 12, f"실이 끊겨 {FALL:g} mm 를 그냥 떨어질 때의 에너지 {e:.1f} 밀리줄, 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e):.1f} 뉴턴. 이 하나에 {DROP1:.2f} mm 내려감")
    lk, nd = s["knob"]
    rows.add(*X.lock_row(lk))
    rows.add(*X.hand_row(nd))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]))
    c, (o1, o2) = J["cage()"], J["openings()"]
    rows.add("바퀴·레버·팔레트·핀에는 손가락이 아예 안 닿음(살창 덮개 속)", c[0] == 0 and c[1] == 0 and c[2] > 0 and max(o1, o2) + 0.6 < 7.5,
             f"입체에서 바로 잰 살창 구멍의 가장 큰 내접원 {o1:.2f} mm, 실이 나오는 홈의 폭 {o2:.2f} mm 라 폭 전체가 0.6 넓게 뽑혀도 7.5 아래. 0.5 mm 칸으로 다 눌린 가는 손가락(지름 7.5)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 덮개 안 {c[1]}칸, 거기서 닿는 바퀴·레버·원판·핀 {c[0]}칸(한 왕복의 다섯 자세). 끼임 셈에서 덮개 속 부품은 이 까닭으로 뺌")
    hits = drop_hit()
    rows.add("떨어진 이가 팔레트를 치는 힘을 넉넉히 잡음", max(dr) <= DROP_A, f"물림에서 나온 가장 큰 떨어지는 각 {max(dr):.1f}도, 셈에 쓴 각 {DROP_A:g}도. 마찰 없이 추가 한 일이 모두 부딪는 힘이 될 때 닿는 굳기 " + ", ".join(f"{k:g} 뉴턴/밀리미터에서 {h:.0f}" for k, h in zip(HIT_K, hits)) + f" 뉴턴. 이와 팔레트는 {1.5 * max(hits):.0f} 뉴턴(1.5배)으로 셈")
    lev = ("핀이 벽을 밀고 왼쪽 팔레트가 이끝에 막힘", "핀이 반대 벽을 밂", "반대쪽에 끼워 핀이 홈 바깥을 밂", "반대쪽에 끼워 팔이 멈춤 핀에 눌림", "왼쪽 팔레트를 이가 칠 때와 실을 당길 때", "오른쪽 팔레트가 이끝에 막힘", "꼬리가 멈춤 핀에 눌림", "오른쪽 팔레트를 이가 칠 때와 실을 당길 때")
    fe = [*((f"레버({v})", J[f"fe_lever({k})"]) for k, v in enumerate(lev)),
          ("바퀴의 이(떨어져 칠 때)", J["fe_tooth(0)"]), ("바퀴의 이(팔레트가 누르고 추를 당길 때)", J["fe_tooth(1)"]), ("바퀴의 이(팔레트가 누르고 되감는 실을 당길 때)", J["fe_tooth(-1)"]), ("충격 핀과 받치는 살", J["fe_lobe(1)"]), ("바퀴의 살(떨어진 이가 칠 때)", J["fe_spoke()"]), ("받침의 팔(실 기둥을 앞으로 당길 때)", J["fe_arm()"]),
          ("덮개의 살창을 손끝으로 누를 때(왼쪽)", J["lid_poke(0)"]), ("덮개의 살창을 손끝으로 누를 때(오른쪽)", J["lid_poke(1)"]), *((f"덮개를 통이 비틀 때(손잡이를 옆으로, {45 * k}도)", J[f"lid_tube({k})"]) for k in range(4)), ("덮개를 핀 축이 안에서 밀 때(손잡이를 앞으로)", J["lid_tube(4)"]), *s["posts"].items()]
    ws, tj = wrong_side(), tip_jam()
    rows.stress([*s["stress"], *fe], note=f"손잡이 둘레를 50 뉴턴으로 돌리는 돌림힘 {T_K:.0f} 뉴턴 mm 가 가는 길을 굳게 막힌 자세마다 지레 비로 셈: 팔레트가 이끝에 막히면 레버에 {tj[0]:.0f} 뉴턴 mm, 이끝에 {tj[1]:.0f} 뉴턴. 레버를 반대쪽에 놓고 끼워 핀이 홈 바깥을 밀면 핀에 {ws[0]:.0f} 뉴턴, 멈춤 핀에 {ws[1] / min(XB, XT):.0f} 뉴턴. 끝까지 돌리면 덮개의 턱에서 멈춤. 실이나 추를 50 뉴턴으로 당기면 이가 옆으로 {T_S / R:.0f} 뉴턴")
    rows.pegs(s["pull"], len(H_B) + 1)
    v = [q[0] for q in d["over"]]
    rows.add("실제 입체끼리 겹침 0", max(v) <= X.TOL_V, f"한 왕복의 {d['over'][0][2] + d['over'][1][2]}자세와 바닥판까지 넣은 {d['over'][2][2]}자세, 모든 짝에서 겹침 최대 {max(v):.4f} 세제곱 mm")
    ka, la = d["limits"]
    rows.add("멈춤: 손잡이는 덮개의 턱에서, 레버는 멈춤 핀에서 입체끼리 닿아 멈춤", all(B_MAX - 1 < a < B_MAX + 6 and w > 1 for a, w in ka) and all(abs(a - LB) < 0.3 and w > 5 for a, w in la), "손잡이 두 쪽 " + ", ".join(f"{a:.1f}도(1도 더 가면 {w:.0f} 세제곱 mm 막힘)" for a, w in ka) + ". 레버 두 쪽 " + ", ".join(f"{a:.1f}도(0.5도 더 가면 {w:.0f})" for a, w in la))
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(q[1] > 0.3 and q[0] < 2.0 for q in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w_:.1f} 세제곱 mm" for k, (p, w_) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {q:.0f}" for k, q in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상(덮개 앞판을 넣고 잼)", fd >= 13.2 and ZK <= 60, f"지름 {2 * KR:g}, 뒤판 앞 {ZK:g} mm, 덮개 앞면보다 {ZK - ZH1:.1f} mm 나옴. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm(손잡이가 덮고 있는 통은 뺌)")
    X.seen_row(rows, J["seen()"])
    w = max(q for _, q in d["order"])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(d['order'])}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(CL_W, CL_A, WC, GAP_R) > 0.6, f"바퀴와 벽 {CL_W:g}, 레버와 핀이 벽에서 {CL_A:g}, 핀과 홈 한쪽 {WC:g}, 롤러와 안전 손가락 {GAP_R:g} mm. 바퀴와 레버는 앞뒤로 0.5 mm 씩 놂")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 뒤판 앞 60 mm 이내", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_B - K.BOARD_T <= ZH1 and ZH0 + 5 < SK_W <= ZH1 and SK_X < 2 * KR and SK_G - K.BOARD_T <= Z_L[4] and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 뒤판·받침·덮개를 함께 꿰고 덮개 앞면보다 {ZH1 - SK_B + K.BOARD_T:.1f} mm 안쪽에서 끝남. 바퀴 꼬치는 받침과 덮개가 양쪽에서 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = [(int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [x for q in BUY for x in q]
    wrong_ = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not wrong_ and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == [*H_B, H_L]
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {wrong_} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "바퀴": ("#fb923c", "#9a3412"), "레버": ("#93c5fd", "#1e40af"), "원판": ("#fbcfe8", "#9d174d"), "크랭크": ("#f472b6", "#831843"), "손잡이": ("#86efac", "#15803d"), "추 통": ("#fde047", "#854d0e")}
RGB = {"뒤판": (232, 211, 176), "받침": (240, 190, 130), "덮개": (205, 210, 218), "바퀴": (250, 140, 60), "레버": (110, 165, 245), "원판": (250, 180, 215), "크랭크": (235, 90, 165), "손잡이": (110, 205, 120), "추 통": (250, 225, 70)}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def threads(y):
    """앞에서 본 두 실의 길(추 통 바닥의 높이 y)"""
    p, q = thread_dir()
    a0 = math.atan2(q[1] - LUG[1], q[0] - LUG[0])
    arc = [(LUG[0] + LUG_R * math.cos(a), LUG[1] + LUG_R * math.sin(a)) for a in np.linspace(a0, 0.0, 12)]
    x, t = cup_x(), y + CUP_H - 4.0
    one = LineString([tuple(p), tuple(q), *arc, (x, t + LOOP), (x - CUP_W / 2 + CUP_T, t), (x + CUP_W / 2 - CUP_T, t), (x, t + LOOP)])
    p2, q2 = thread_dir(-1)
    u = (q2 - p2) / np.hypot(*(q2 - p2))
    e = p2 + u * 80.0
    return one, LineString([tuple(p2), tuple(e), (e[0] - 3.0, e[1] - 12), (e[0] - 3.5, e[1] - 32)])


def front(s):
    d = {**statics(), **movers(s)}
    ks = ["받침", "실 기둥 꼬치", "바퀴 꼬치", "바퀴", "원판", "레버", "크랭크", *(f"꼬치 {h}" for h in H_B), "추 통", "덮개", "손잡이", "손잡이 꼬치"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def iso(f, names, s, x0, y0, sc, az, el, mid=(-5.0, 95.0, 15.0)):
    """입체를 비스듬히 본 그림(먼 삼각형부터 그림)"""
    d = {**statics(), **movers(s)}
    a, e = az * DEG, el * DEG
    eye = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
    rt = np.array([math.cos(a), 0.0, -math.sin(a)])
    up, L, out = np.cross(eye, rt), np.array([0.35, 0.6, 0.75]) / np.linalg.norm([0.35, 0.6, 0.75]), []
    for nm in names:
        t = K.to_mesh(d[nm])
        P, N = np.asarray(t.triangles) - np.array(mid), np.asarray(t.face_normals)
        k = (N @ eye > 0.02) & (np.asarray(t.area_faces) > 0.004)
        for tri, n in zip(P[k], N[k]):
            sh = 0.45 + 0.55 * max(0.0, float(n @ L))
            c = "#" + "".join(f"{int(v * sh):02x}" for v in RGB.get(nm, (170, 120, 70)))
            out.append((float((tri @ eye).max() + (tri @ eye).mean()), c, " ".join(f"{x0 + sc * (v @ rt):.1f},{y0 - sc * (v @ up):.1f}" for v in tri)))
    out.sort(key=lambda q: q[0])
    f.raw("".join(f'<polygon points="{p}" fill="{c}" stroke="{c}" stroke-width="0.5"/>' for _, c, p in out))


def trio_graph(f, x0, y0, w, h, rows):
    """시간을 가로로 함께 쓰는 꺾은선 그림 여러 칸(glm 이 쓴 것을 줄임). rows: [dict(title, vals, lo, hi, marks, color, bands)]"""
    slot = h / len(rows)
    for i, r in enumerate(rows):
        top, bh, n = y0 + i * slot + 20, slot - 30, len(r["vals"]) - 1
        xi = lambda j: x0 + 44 + (w - 44) * j / n                             # noqa: E731
        yi = lambda v: top + bh * (r["hi"] - v) / (r["hi"] - r["lo"])         # noqa: E731
        f.raw(f'<rect x="{x0 + 44}" y="{top:.1f}" width="{w - 44}" height="{bh:.1f}" fill="#fff" stroke="#94a3b8"/>')
        for b0, b1 in r["bands"]:
            f.raw(f'<rect x="{xi(b0):.1f}" y="{top:.1f}" width="{xi(b1) - xi(b0):.1f}" height="{bh:.1f}" fill="#fef9c3"/>')
        f.text(x0 + w / 2, top - 5, r["title"], "s", "middle", px=True)
        for m in r["marks"]:
            f.raw(f'<line x1="{x0 + 44}" y1="{yi(m):.1f}" x2="{x0 + w}" y2="{yi(m):.1f}" stroke="#cbd5e1"/>')
            f.text(x0 + 40, yi(m) + 4, f"빼기 {-m}" if m < 0 else str(m), "s", "end", px=True)
        f.raw('<polyline points="' + " ".join(f"{xi(j):.1f},{yi(v):.1f}" for j, v in enumerate(r["vals"])) + f'" fill="none" stroke="{r["color"]}" stroke-width="2.5"/>')


def board(f):
    f.path(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.2)
    for c in K.COLS:
        for j in range(1, K.ROWS + 1):
            f.path(Point(*K.hole(f"{c}{j}")).buffer(K.FIT_D / 2, 12), "#fff8ec", "#b08d5c", 0.7)
    for j in range(1, K.ROWS + 1):
        f.text(K.BOARD_X[0] - 3.0, K.hole(f"A{j}")[1] - 1.2, str(j), "n", anchor="end")


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "추(노랑)가 바퀴(주황)를 돌리려 하고, 레버(파랑)의 두 팔레트가 이를 하나씩 놓아줘요. 손잡이(초록)가 균형 바퀴예요", "s", "start", px=True)
    f.at(402, 690, 3.25)
    board(f)
    S = 0.0
    for k, (g, c) in front(S).items():
        f.path(g, *c, 0.9, 0.35 if k == "덮개" else 0.35 if k == "손잡이" else 0.95)
    f.path(Polygon(needle()), "#dc2626", "#7f1d1d", 0.6)
    for t in threads(CUP_Y):
        f.path(t.buffer(0.5), "#1f2937", "#1f2937", 0.4)
    f.label(LUG[0], LUG[1] + 6.0, 84, 188, "둥근 기둥", "start")
    f.label(cup_x(), CUP_Y + 8, 118, 78, "추 통(동전)", "start")
    f.label(36.0, B[1] - 2.0, 118, 150, "레버", "start")
    f.label(33.0, 126.0, 118, 134, "오른쪽 팔레트", "start")
    f.label(-32.0, 126.5, -30, 190, "왼쪽 팔레트", "start")
    f.label(D[0] - 6, D[1] + 4, -114, 188, "손잡이(균형 바퀴)", "start")
    f.label(D[0] + R_PIN, D[1] + 2.5, -72, 189, "충격 핀", "start")
    f.label(posts()[1][0], posts()[1][1], 30, 190, "멈춤 핀", "start")
    f.label(-78.0, 58.0, -112, -10, "되감는 실", "start")
    f.label(0.0, 10.0, -10, -10, "바늘", "start")
    f.label(50.0, 60.0, 118, 50, "탈진 바퀴", "start")
    f.label(70.0, 34.0, 118, 28, "살창 덮개", "start")
    f.text(1130, 74, "덮개를 떼고 본 모습", "t", "middle", px=True)
    for ks in (("받침", "바퀴 꼬치"), ("바퀴", "원판"), ("레버",), ("크랭크", "추 통")):
        iso(f, ks, S, 1120, 300, 2.1, -20, 20)
    b, lam, phi, h = beat()
    q = slice(None, None, 4)
    b2 = [float(v) for v in b[q]] * 2
    l2, p2 = [float(v) for v in lam[q]] * 2, [float(phi[0] - v) for v in phi[q]] + [float(phi[0] - v + PIT) for v in phi[q]]
    band, on = [], None
    for i, v in enumerate([*b2, 999.0]):
        if abs(v) < B_ENG and on is None:
            on = i
        elif abs(v) >= B_ENG and on is not None:
            band.append((on, min(i, len(b2) - 1)))
            on = None
    f.text(1130, 530, "균형 바퀴가 두 번 갔다 올 때", "t", "middle", px=True)
    trio_graph(f, 920, 540, 420, 280, [dict(title="균형 바퀴가 돈 각(도)", vals=b2, lo=-165, hi=165, marks=(-150, 0, 150), color="#15803d", bands=band), dict(title="레버가 젖혀진 각(도)", vals=l2, lo=-13, hi=13, marks=(-10, 0, 10), color="#1d4ed8", bands=band), dict(title="탈진 바퀴가 돈 각(도)", vals=p2, lo=-4, hi=40, marks=(0, 9, 18, 27, 36), color="#b45309", bands=band)])
    K.notes(f, 838, ["● 노란 띠: 충격 핀이 레버의 홈 안에 있는 동안이에요. 이때만 레버와 바퀴가 움직여요.", "● 흰 데: 핀이 홈을 떠난 동안이에요. 레버와 바퀴가 가만히 기다려요."], x=840)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    g = K.Fig(1400, 900)
    g.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)

    def show(m, cx, cy, s, title, lines=()):
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, 0))
        g.at(cx, cy, s)
        g.text(cx, cy - hh * s - 14, title, "t", "middle", px=True)
        g.printed(K.D.man_plan(m), 1.0)
        for z in np.arange(b[2] + 3.3, b[5] - 0.2, 4.0):
            g.path(K.D.man_slice(m, float(z)), "none", K.D.C["part_s"], 0.7, 0.9)
        g.dimension(-hw, -hh - 4, hw, -hh - 4, f"{2 * hw:.0f}", (0, 13))
        for i, tx in enumerate([f"높이 {b[5]:.0f}", *lines]):
            g.text(cx, cy + hh * s + 46 + 15 * i, tx, "s", "middle", px=True)
    at = {"base": (250, 270, 2.1), "lid": (720, 270, 2.1), "wheel": (1130, 230, 2.1), "lever": (230, 600, 2.4), "balance": (490, 600, 3.0), "crank": (640, 600, 3.0), "knob": (800, 600, 3.0), "cup": (960, 600, 3.0)}
    more = {"base": [f"바닥 두께 {ZB:g}. 둥근 기둥에 실이 지나는 홈이 있어요"], "lid": [f"살 사이 {GAP:g}라서 손가락이 안 들어가요. 앞판 두께 {ZH1 - ZH0:g}"], "wheel": [f"이 {NT}개, 이끝까지 반지름 {R:g}, 두께 {ZW1 - ZW0:g}"], "lever": ["팔레트 둘과 홈이 한 몸이에요"], "balance": [f"지름 {2 * R_DISK:.0f}"], "crank": [f"축에서 핀까지 {R_PIN:g}"], "knob": [f"지름 {2 * KR:g}"], "cup": [f"동전 {COINS // 2}개씩 두 층"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 800, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ".   사 올 것: " + ", ".join(f"{a.split('(')[0].split('.')[0]} {n}" for a, n in BUY)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(0.0), GUIDE["steps"]
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, whl, lev, lid, knob, cup = only("받침"), only("바퀴", "바퀴 꼬치"), only("원판", "레버", "크랭크"), only("덮개"), only("손잡이", "손잡이 꼬치"), only("추 통")
    t1, t2 = (t.buffer(0.6) for t in threads(CUP_Y))
    side = [("뒤판", K.BOARD_T, "board"), ("받침", ZB, "new")]
    al = [*H_B, H_L]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=H1, stack=side, stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], old=base, sk=[*H2, H_L], sk_old=H1),
        dict(cap=T[3], new=[*whl, t1, t2], old=base, sk_old=al),
        dict(cap=T[4], new=lev, old=base + whl, sk_old=al),
        dict(cap=T[5], new=lid, old=base + whl + lev, sk_old=al),
        dict(cap=T[6], new=knob, old=base + whl + lev + lid, sk_old=al),
        dict(cap=T[7], new=[*cup, t1, t2], old=base + whl + lev + lid + knob, sk_old=al),
        dict(cap=T[8], new=knob + [t1, t2], old=base + whl + lev + lid + cup, sk_old=al, arrows=[(D[0] - 14, D[1] + 21, D[0] + 14, D[1] + 21), (cup_x() - 19, 100, cup_x() - 19, 70)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(0.0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=22), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1)]),
        dict(text=T[2], add=[*(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H2), s_(SK_G, H_L, st["실 기둥 꼬치"])]),
        dict(text=T[3], add=[s_(SK_W, "받침 가운데 구멍", st["바퀴 꼬치"]), pr("wheel", mv["바퀴"])]),
        dict(text=T[4], add=[pr("balance", mv["원판"]), pr("lever", mv["레버"]), pr("crank", mv["크랭크"])]),
        dict(text=T[5], add=[pr("lid", st["덮개"])]),
        dict(text=T[6], add=[pr("knob", mv["손잡이"]), s_(SK_X, "손잡이 옆 구멍", mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[pr("cup", mv["추 통"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
