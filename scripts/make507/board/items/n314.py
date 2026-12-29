# 314 레버 크로노미터 탈진기 — 출력만으로 만들기
# 레버의 두 팔레트는 탈진 바퀴의 이를 번갈아 붙잡기만 한다(닿는 면이 레버 축을 가운데로 한 원호라 바퀴를 밀지도 끌지도 않음). 바퀴를 놓아줄 때마다 한 번 갔다 오는 동안 한 번, 이가 균형 바퀴의 충격 팔레트를 곧바로 밀어 준다.
# 원본(src/mm507/models/m314.ts, kit/k314.ts, docs/mm507-sheets/314.md)과 다르게 한 것(까닭은 GUIDE.simplify): 균형 바퀴를 손으로 돌림, 태엽통 대신 추와 실, 레버가 젖혀지는 각 4도에서 11도 남짓으로, 이 높이,
#   충격 팔레트와 핀의 자리, 균형 바퀴 축을 바퀴에 가까이, 핀 둘레에 안전 원판을 더함(판화의 점선 원 자리), 초승달 틀 대신 두 팔, 멈춤 핀의 자리, 균형 바퀴가 도는 각 220도에서 150도 남짓으로, 살창 덮개.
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


def _one_thread():
    """일꾼으로 불렸을 때 입체 셈(manifold)이 실 하나로만 돌게: 처음 셈할 때 보이는 코어 수로 실의 수가 정해지므로, 잠깐 코어 하나만 보이게 하고 한 번 셈한 뒤 되돌림. 값은 그대로이고 서로 기다리며 헛도는 CPU 만 줄어듦"""
    if sys.platform != "win32":
        return
    import ctypes
    k = ctypes.WinDLL("kernel32")
    k.GetCurrentProcess.restype = ctypes.c_void_p
    a, b = ctypes.c_size_t(), ctypes.c_size_t()
    h = ctypes.c_void_p(k.GetCurrentProcess())
    if k.GetProcessAffinityMask(h, ctypes.byref(a), ctypes.byref(b)) and k.SetProcessAffinityMask(h, ctypes.c_size_t(a.value & -a.value)):
        try:
            _ = (mf.Manifold.sphere(9.0, 256) - mf.Manifold.sphere(9.0, 256).translate((3.0, 1.0, 0.0))).volume()
        finally:                                      # 셈이 잘못되어도 코어를 꼭 되돌림
            k.SetProcessAffinityMask(h, a)


if sys.argv[1:2] == ["--job"]:
    _one_thread()

NO = 314
NAME = "레버 크로노미터 탈진기"
MODEL = "m314"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k314.ts K314) ═════════════════
NT, PIT = 15, 24.0                                    # 이 수, 이 하나의 각
R = 74.0                                              # 이끝 반지름
U = R / 0.85                                          # 원본 1 단위의 mm
OR_LB, OR_AMP, OR_PIN, OR_BE = 4.0, 220.0, 0.12, 43.86       # 레버가 젖혀지는 각, 흔들리는 각, 핀 자리의 반지름, 핀이 홈 안에 있는 각
STEP_A, STEP_B = 16.0, 8.0                            # 충격 쪽, 다른 쪽에서 바퀴가 가는 각
HALF = 44.0                                           # 두 잠금 자리 사이 각의 반(88도)

# ═════════════════ 이와 팔레트 ═════════════════
RHO_T, T_H, T_F, T_B = 1.0, 19.6, 1.3, 13.2           # 이끝의 둥글림, 이 높이, 앞면과 등면의 뿌리가 이끝보다 뒤처진 각
T_R = 4.0                                             # 이뿌리의 둥글림
RT = R - RHO_T
LD, RHO = RT / math.cos(HALF * DEG), RT * math.tan(HALF * DEG)      # 바퀴 축에서 레버 축까지, 레버 축에서 잠금 자리까지(이끝이 도는 원과 팔레트의 원이 직각으로 만남)
RHO_A, RHO_B = RHO - RHO_T, RHO + RHO_T               # 두 잠금면(원호)의 반지름: 이끝의 둥글림만큼 작고 큼
OV, P_RND, PW, PE, PT = 1.5, 0.6, 6.0, 3.0, 9.0       # 레버가 가운데를 이만큼 지나야 팔레트 끝이 이를 놓음(도), 모서리 둥글림, 팔레트 두께(뒤, 끝), 끝에서 두꺼워지는 길이

# ═════════════════ 충격 팔레트, 핀, 안전 원판 ═════════════════
RC, BITE, PSC, C_T = 19.0, 1.6, 10.2, 4.0             # 충격 팔레트 끝의 반지름, 이가 도는 원과 겹치는 깊이, 바퀴 축을 똑바로 볼 때의 균형 바퀴 각, 두께
RCD = 14.0                                            # 충격 팔레트가 붙은 원판의 반지름
DO, SEP = R + RC - BITE, 60.3                         # 바퀴 축에서 균형 바퀴 축까지, 바퀴 축에서 본 레버 축과 균형 바퀴 축 사이의 각
AL = -23.5                                            # 바퀴 축에서 본 레버 축의 쪽
W = (3.0, 111.8)
L = (W[0] + LD * math.cos(AL * DEG), W[1] + LD * math.sin(AL * DEG))
D = (W[0] + DO * math.cos((AL + SEP) * DEG), W[1] + DO * math.sin((AL + SEP) * DEG))
LO = math.hypot(D[0] - L[0], D[1] - L[1])             # 레버 축에서 균형 바퀴 축까지
ALO = math.degrees(math.atan2(D[1] - L[1], D[0] - L[0]))      # 그 쪽(레버 윤곽은 이 쪽을 0도로 그림)
GAM = AL + 180.0 - ALO                                # 레버 축에서 본 균형 바퀴 축과 바퀴 축 사이의 각
TA, TB = GAM - (90.0 - HALF), GAM + (90.0 - HALF)     # 두 잠금 자리(레버 틀)
RP, R_PIN = 4.6, 18.8                                 # 충격 핀의 반지름, 자리의 반지름
WC, XT, FL, FD, HH = 1.0, 12.8, 2.4, 3.0, 11.5        # 핀과 홈의 틈(한쪽), 홈 끝에서 균형 바퀴 축까지, 홈 입구를 벌린 폭과 깊이, 홈 끝의 반폭
XE, NB = LO - XT, LO - R_PIN - RP - 2.0               # 레버 축에서 홈 끝까지, 홈 바닥까지
NOSE = 6.5                                            # 홈 끝의 바깥쪽을 비스듬히 깎은 길이(안쪽 귀만 안전 원판에 닿음)
RD, WEB, CLR = 14.2, 3.0, 0.7                         # 안전 원판의 반지름, 핀을 받치는 살의 반폭, 홈 끝이 지나는 자리의 틈
LB = 12.9                                             # 레버가 멈춤 핀까지 젖혀지는 각
B_MAX = 152.0                                         # 균형 바퀴가 멈출 때까지 도는 각(한쪽)
OFF_W, OFF_D = 0.4, 0.5                               # 레버 축과 바퀴 축, 균형 바퀴 축과 두 축이 저마다 구멍의 틈만큼 반대로 밀릴 때
LB_X = 14.1                                           # 오차와 틈으로 레버가 더 갈 수 있는 각까지 친 것

# ═════════════════ 레버의 나머지 ═════════════════
RH, ARM, ARM_B = 12.5, 10.0, 10.1                       # 통의 반지름, 핀 쪽 팔과 아래 팔레트로 가는 팔의 반폭
XB, RB, TAIL, TAIL_W = 46.0, 7.2, 46.8, 6.0             # 레버 축에서 멈춤 핀까지, 멈춤 핀의 반지름, 꼬리의 길이와 반폭
PB, BB = 5.5, 5.75                                    # 레버가 흔들리는 기둥, 레버 구멍의 반지름
B_TAPER = 2.5                                         # 아래 팔이 끝으로 가며 한쪽마다 좁아지는 양
_tau = math.atan(B_TAPER / (RHO_B + 1.0))
PIN_A = TB + LB + math.degrees(math.asin((ARM_B * math.cos(_tau) + RB) / XB) - _tau)      # 멈춤 핀의 쪽(레버 틀): 아래 팔이 반시계 방향 끝에서, 꼬리가 시계 방향 끝에서 닿음
TAIL_A = PIN_A + math.degrees(math.asin((TAIL_W + RB) / XB)) + LB      # 꼬리의 쪽

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB, ZP = 6.0, 3.0                                     # 받침 바닥, 실이 감기는 통이 드는 얕게 판 자리의 바닥
ZP0, HUB, HUB_Z = 3.4, 8.0, 4.4                       # 바퀴 통의 뒤, 바퀴를 받치는 돋은 고리의 반지름과 높이
Z_TH = 5.8                                            # 실의 앞뒤 자리(바퀴)
ZW0, ZW1 = 7.3, 14.3                                  # 바퀴의 이와 살
ZL0, ZL1 = 15.2, 21.5                                 # 레버의 앞판
ZP_B = 8.0                                            # 팔레트와 레버 통의 뒤 끝
ZC0 = 15.0                                            # 크랭크(핀과 축)의 뒤
ZD0 = 8.0                                             # 충격 팔레트 원판의 뒤
ZH0, ZH1 = 22.0, 31.0                                 # 덮개
ZT1 = 49.8                                            # 덮개에 선 통의 앞 끝
ZX, ZE, ZK = 53.4, 57.7, 59.9                         # 손잡이 꼬치, 축의 앞 끝, 손잡이의 앞 끝
SLV, SLV_R = (14.6, 21.8), 6.8                        # 바퀴 앞을 막는 통의 뒤와 앞, 반지름
RAIL, RAIL_Z = (48.5, 54.0), 7.0                      # 바퀴 뒤를 받치는 돋은 고리의 반지름 둘, 앞면
ZL2 = ZL1

# ═════════════════ 손잡이(296 과 같음) ═════════════════
RS, RTI, RTO, RIB = 6.4, 6.65, 9.0, 11.0               # 축, 통 안, 통 바깥, 멈춤 턱
KI, KR = 11.4, 14.0                                   # 손잡이 안, 바깥
XCH = 7.55                                             # 손잡이 꼬치가 축에서 비켜난 거리
BORE_K, Z_BK = 2.6, 27.0                               # 핀 축의 속 구멍의 반지름과 바닥 높이
RIB_A = 24.0                                          # 통의 턱이 차지한 각
RN = 7.3                                              # 크랭크의 목

# ═════════════════ 바퀴와 충격 팔레트 원판의 나머지 ═════════════════
RIM, WIN0, WIN1 = R - T_H, 17.7, 47.6                 # 바퀴 테의 바깥 반지름, 바퀴 창의 반지름 둘
PAL_F = 0.60                                          # 팔레트가 레버의 판에 붙는 뿌리를 두껍게 하는 양(폭과 높이)
W_RND = 7.0                                           # 바퀴 창의 모서리 둥글림
WIN_G, WIN_A0 = (4.2, 1.6), 12.0                      # 바퀴 살의 반폭(안쪽 끝, 바깥쪽 끝), 첫 살의 각
R_S, R_FL = 14.0, 15.5                                # 실이 감기는 홈 바닥, 턱의 반지름
POST_D, BORE_D, POST_Z = 4.5, 4.8, 13.0               # 충격 팔레트 원판이 도는 기둥과 구멍의 반지름, 기둥의 앞 끝
STUB, STUB_H = 6.0, 2.0                               # 원판에서 크랭크로 끼는 둥근 자루의 반지름과 높이
KEY, KEY_W, KEY_H = (8.5, 13.6), 3.6, 5.5             # 돌림힘을 넘기는 네모 턱: 축에서 안쪽과 바깥쪽 끝, 반폭, 높이(안전 원판이 레버에 닿지 않는 쪽에 있음)
SK_W, SK_B, SK_X = 30, 35, 20                         # 바퀴 꼬치, 받침 꼬치, 손잡이 꼬치

# ═════════════════ 받침과 덮개 ═════════════════
CL_W, CL_A, WALL_T = 3.5, 1.3, 3.5
H_B = ["D1", "D5", "D6", "D15", "G1", "K1", "S1"]            # 받침과 덮개를 함께 꿰는 꼬치
H_S = ["U3", "U10", "U11", "U14", "U15"]        # 받침만 꿰는 짧은 꼬치(레버와 핀이 그 앞을 지나감)
LOW_Z = 9.0                                           # 짧은 꼬치 둘레의 돋은 자리의 앞면
LID_Z, LID_R = 0.6, 6.5                                # 덮개 꼬치 구멍의 막힌 바닥 두께, 둘레 살의 반지름
LUG, LUG_R, LUG_RO = (-90.0, 150.0), 9.0, 11.0            # 실이 넘어가는 도르래의 자리, 홈 바닥의 반지름, 받침 팔 끝의 반지름
H_L = K.name_of(*LUG)
PUL = ((10.5, 6.4), (10.5, 7.1), (9.0, 8.4), (9.0, 8.9), (10.5, 10.4), (10.5, 13.0), (5.0, 18.5), (5.0, 21.7))      # 도르래의 옆모습(반지름, 높이). 앞의 긴 목이 덮개의 팔에 닿아 앞으로 못 빠짐
PUL_IN = ((6.9, 0.0), (6.9, 8.3), (2.0, 13.2))         # 도르래 뒤의 우묵한 데
BOSS_R, BOSS_Z = 6.2, 8.0                             # 그 속에 드는 받침의 돋은 자리(뒤집은 도르래는 여기에 걸려 덮개가 안 닫힘)
Z_CUP = 8.65                                         # 추 실의 앞뒤 자리
SK_G, SK_L = 20, 35                                   # 짧은 받침 꼬치, 도르래 꼬치
BAR, GAP = 2.8, 6.2                                   # 살의 폭, 틈

# ═════════════════ 추 ═════════════════
COINS, COIN_G, COIN_T, COIN_D = 4, 5.42, 1.85, 24.0
CUP_T, CUP_F = 2.4, 2.4                               # 벽, 바닥
CUP_W, CUP_D, CUP_H = COIN_D + 0.8 + 2 * CUP_T, COINS * COIN_T + 0.4 + 2 * CUP_T, 31.0      # 가로, 앞뒤, 높이
LOOP, CUP_Y = 8.0, 107.2
CUP_TOP = LUG[1] - LUG_RO - CUP_H - 0.5              # 추 통의 바닥이 올라갈 수 있는 가장 높은 자리(통이 받침의 팔에 닿음)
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


def sector(r0, r1, a0, a1, n=24, c=(0.0, 0.0)):
    a = np.linspace(a0, a1, n)
    return Polygon([pol(r1, t, c) for t in a] + [pol(r0, t, c) for t in a[::-1]])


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
    g = unary_union([circ(RHO_T, (0, RT), 64), circ(0.5, pol(RIM, 90 + T_F + 0.5), 32), circ(0.5, pol(RIM, 90 + T_B), 32)]).convex_hull
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def wheel_plan():
    g = unary_union([circ(RIM + 0.05, n=720), *(rot(tooth(), PIT * k) for k in range(NT))])
    g = X.fillet(X.fillet(g, T_R).intersection(circ(RIM + 6.0, n=720)).union(g).buffer(0.02).buffer(-0.02), 0.5)
    for j in range(4):                                # 창 넷(원본과 같은 수)
        s = sector(WIN0, WIN1, 90 * j, 90 * j + 90, 40).difference(unary_union([rot(Polygon([(0, -WIN_G[0]), (WIN0, -WIN_G[0]), (WIN1, -WIN_G[1]), (WIN1 + 5, -WIN_G[1]), (WIN1 + 5, WIN_G[1]), (WIN1, WIN_G[1]), (WIN0, WIN_G[0]), (0, WIN_G[0])]), 90 * i) for i in (j, j + 1)]))
        g = g.difference(rot(big(s).buffer(-W_RND).buffer(W_RND, 16), WIN_A0))
    return g.simplify(0.01)


# ═════════════════ 레버 윤곽(레버 축이 원점, 균형 바퀴 축이 +x 쪽) ═════════════════
@lru_cache(None)
def pallet(s, e=0.0):
    """s 1: 위 팔레트 A(바깥쪽 원호가 잠금면), 빼기 1: 아래 팔레트 B(안쪽 원호가 잠금면). 두 원호 모두 가운데가 레버 축"""
    a, b = (TA, RHO_A) if s > 0 else (TB, RHO_B)
    e0, far = a + s * OV, LB + OV + 0.9
    ts = np.linspace(e0, a - s * far, 40)
    u = np.abs(ts - e0) * DEG * b                     # 끝을 얇게: 앞서간 이의 등에 안 닿게. 뒤쪽 끝도 조금 얇게
    th = PE + (PW - PE) * np.clip(u / PT, 0, 1) - 1.8 * np.clip((u - u[-1]) / 6.0 + 1.0, 0, 1)
    g = Polygon([pol(b, t) for t in ts] + [pol(b - s * h, t) for t, h in list(zip(ts, th))[::-1]]).buffer(-P_RND).buffer(P_RND, 16)
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def notch():
    """핀이 드나드는 홈과 벌어진 입구"""
    w = RP + WC
    g = box(NB, -w, XE + 9, w).buffer(-w + 0.3).buffer(w - 0.3, 24)
    return unary_union([g, Polygon([(XE - FD, -w), (XE + 1, -w - FL), (XE + 1, w + FL), (XE - FD, w)])])


@lru_cache(None)
def fork(e=0.0):
    """홈 끝(핀과 안전 원판에 닿는 데)"""
    g = Polygon([(NB - 8.0, -HH), (XE - NOSE, -HH), (XE + 0.3, -RP - WC - FL - 0.9), (XE + 0.3, RP + WC + FL + 0.9), (XE - NOSE, HH), (NB - 8.0, HH)])
    g = big(g.intersection(circ(XE, n=720)).difference(notch())).buffer(-0.7).buffer(0.7, 16)
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def lever_plan():
    """레버의 앞판: 통, 핀 쪽 팔과 홈, 다른 쪽 팔, 두 팔레트가 붙는 자리"""
    a = Polygon([(0, -ARM), (NB - 4, -ARM), (NB - 4, ARM), (0, ARM)])
    b = rot(Polygon([(0, -ARM_B), (RHO_B + 1.0, -ARM_B + B_TAPER), (RHO_B + PW, -ARM_B + B_TAPER), (RHO_B + PW, ARM_B - B_TAPER), (RHO_B + 1.0, ARM_B - B_TAPER), (0, ARM_B)]), TB)
    tail = rot(Polygon([(0, -TAIL_W), (TAIL, -TAIL_W), (TAIL, TAIL_W), (0, TAIL_W)]).buffer(-3).buffer(3, 16), TAIL_A)
    raw = unary_union([circ(RH), a, b, tail, fork(), pallet(1), pallet(-1), big(sector(RHO_A - 12, RHO_A, TA + OV - 2.5, -4, 16))])
    g = X.fillet(raw, 2.0).union(X.fillet(raw, 16.0).intersection(circ(38.0)))
    keep = unary_union([notch(), sector(RHO_A, XE + 5, HH / RHO_A / DEG + 1.6, 60)])      # 홈과, 위 팔레트의 잠금면 앞은 메우지 않음
    keep = keep.union(sector(40.0, RHO_B, TB + (ARM_B + 1.5) / RHO_B / DEG, TB + 60))      # 아래 팔레트의 잠금면 앞
    return big(X.fillet(big(g.difference(keep.difference(raw))), 4.0)).simplify(0.004)      # 오목한 귀를 둥글려 힘이 몰리지 않게


# ═════════════════ 균형 바퀴 쪽 윤곽(균형 바퀴 축이 원점, 핀이 빼기 x 쪽: 레버 축을 보는 자리) ═════════════════
def lam_pin(b):
    """균형 바퀴가 b 도 돌았을 때 홈의 가운데가 핀 가운데를 지나는 레버 각"""
    return math.degrees(math.atan2(-R_PIN * math.sin(b * DEG), LO - R_PIN * math.cos(b * DEG)))


B_ENG = math.degrees(math.acos((LO ** 2 + R_PIN ** 2 - XE ** 2) / (2 * LO * R_PIN)))      # 핀 가운데가 홈 끝을 지나는 각


@lru_cache(None)
def lobe(e=0.0):
    """충격 핀, 그것을 축에 잇는 살, 안전 원판(홈의 두 끝이 드나드는 데를 파냄)"""
    q = WC / XE / DEG                                 # 레버가 핀과 홈의 틈만큼 흔들리고 두 축이 가까워질 때까지
    out = [shift(rot(rot(fork(), lam_pin(b) + d), -b, (LO, 0)), (-LO, 0)) for b in np.linspace(-B_ENG - 1, B_ENG + 1, 61) for d in (-q, 0.0, q)]
    out += [shift(rot(shift(rot(fork(), lam_pin(b)), (OFF_D, 0.0)), -b, (LO, 0)), (-LO, 0)) for b in np.linspace(-B_ENG, B_ENG, 61)]
    pin = circ(RP, (-R_PIN, 0))
    g = unary_union([circ(RD, n=256), pin, Polygon([(-R_PIN, -WEB), (-R_PIN, WEB), (-6, WEB + 2.2), (-6, -WEB - 2.2)])]).difference(unary_union(out).buffer(CLR))
    g = big(g.buffer(-0.5).buffer(0.5, 16)).union(pin)
    g = big(X.fillet(g, 3.2).buffer(0.01).buffer(-0.01)).simplify(0.004)
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def cfin(e=0.0):
    """충격 팔레트 C 와 원판. 이가 뒤에서 비스듬한 면을 밂"""
    a = AL + SEP + 180.0 - (ALO + 180.0) - PSC + 180.0      # 핀이 빼기 x 쪽인 틀에서 바퀴 축을 보는 쪽(균형 바퀴 각 PSC 에서 똑바로 봄)
    f = Polygon([(5, 0), (RC, 0), (RC, -1.6), (RC - 5, -C_T), (5, -C_T)]).buffer(-0.6).buffer(0.6, 16)
    g = big(X.fillet(unary_union([circ(RCD, n=256), rot(f, a)]), 2.5))
    return g.buffer(e, 16) if e else g


def stub_plan(e=0.0):
    return circ(STUB + e, n=96)


def key_plan(e=0.0):
    """원판의 네모 턱. e > 0: 크랭크에 바깥으로 트인 홈"""
    if e:
        return box(KEY[0] - e, -KEY_W - e, 30.0, KEY_W + e).buffer(-1.8).buffer(1.8, 16)
    return box(KEY[0], -KEY_W, KEY[1], KEY_W).buffer(-1.8).buffer(1.8, 16)


# ═════════════════ 물려 가는 길(닿는 윤곽끼리 실제로 밀어 풂) ═════════════════
RQ = 0.05                                             # 반지름을 나눈 칸


@lru_cache(None)
def tooth_span(e):
    """이 하나가 차지한 각(바퀴 축에서의 반지름마다. 이끝이 곧게 위일 때 위에서 잰 각). 이뿌리의 둥글림까지 뽑는 윤곽 그대로, 골의 가운데에서 가운데까지"""
    g, rs = wheel_plan().buffer(e, 16) if e else wheel_plan(), np.arange(RIM + max(e, 0.0) + 0.1, R + 1.0, RQ)
    lo, hi = np.full(len(rs), np.nan), np.full(len(rs), np.nan)
    for i, r in enumerate(rs):
        q = LineString([pol(r, a) for a in np.arange(85.0, 109.01, 0.25)]).intersection(g)
        if q.length > 1e-6:
            c = shapely.get_coordinates(q)
            a = np.degrees(np.arctan2(c[:, 1], c[:, 0])) - 90
            lo[i], hi[i] = a.min(), a.max()
    return rs, lo, hi


@lru_cache(None)
def fork_span(e):
    """홈 끝이 차지한 각 구간 둘(레버 축에서의 반지름마다)"""
    g, rs, out = fork(e), np.arange(NB - 5.0, XE + 1.0, RQ), []
    for r in rs:
        q = LineString([pol(r, a) for a in np.arange(-20, 20.01, 0.1)]).intersection(g)
        s = sorted((float(a.min()), float(a.max())) for a in (np.degrees(np.arctan2(c[:, 1], c[:, 0])) for c in (shapely.get_coordinates(p) for p in getattr(q, "geoms", [q]) if p.length > 1e-6)))
        out.append((s + [(math.nan, math.nan)] * 2)[:2])
    return rs, np.array(out)


def dense(g, h=0.12):
    return shapely.get_coordinates(shapely.segmentize(g.exterior, h))


def spin(p, a, c):
    n, m = math.cos(a * DEG), math.sin(a * DEG)
    return c[0] + n * p[:, 0] - m * p[:, 1], c[1] + m * p[:, 0] + n * p[:, 1]


class Pair:
    """핀·안전 원판(균형 바퀴)과 홈(레버)의 닿음. el, eb: 레버와 균형 바퀴가 둘레로 통통한 양, d: 균형 바퀴 축이 밀린 양(레버 틀)"""

    def __init__(self, el=0.0, eb=0.0, d=(0.0, 0.0)):
        self.rs, self.sp = fork_span(el)
        self.p, self.d = dense(lobe(eb)), d
        self.memo = {}
        self.top = LB - 2 * el / XB / DEG             # 멈춤 핀에 닿는 각(레버와 멈춤 핀이 저마다 통통할 때)

    def free(self, b):
        """레버가 있을 수 있는 각 구간들(같은 자리는 한 번만 셈)"""
        if b in self.memo:
            return self.memo[b]
        x, y = spin(self.p, b, (LO + self.d[0], self.d[1]))
        k = np.round((np.hypot(x, y) - self.rs[0]) / RQ).astype(int)
        m = (k >= 0) & (k < len(self.rs))
        a = np.degrees(np.arctan2(y[m], x[m]))[:, None]
        q = np.stack([a - self.sp[k[m], :, 1], a - self.sp[k[m], :, 0]], 2).reshape(-1, 2)
        q = q[~np.isnan(q[:, 0])]
        q = q[np.argsort(q[:, 0])]
        at = np.maximum.accumulate(np.r_[-self.top, q[:, 1]])      # 거기까지 막힌 끝
        lo = np.minimum(np.r_[q[:, 0], self.top], self.top)
        self.memo[b] = [(float(at[i]), float(lo[i])) for i in np.flatnonzero(lo - at > 1e-6)]
        return self.memo[b]

    def run(self, bs, mode, lam=0.0):
        """균형 바퀴가 bs 를 차례로 지나는 동안의 레버 각. mode "끌림": 멈춤 쪽으로 기댐, "그대로": 밀 때만 움직임, "흔들림": 늘 가운데로 돌아오려 함, "왼쪽"·"오른쪽": 늘 한쪽으로 떠밀림"""
        out = []
        for b in bs:
            iv = self.free(b)
            j = min(range(len(iv)), key=lambda i: max(iv[i][0] - lam, lam - iv[i][1], 0.0)) if iv else -1
            if j < 0 or max(iv[j][0] - lam, lam - iv[j][1]) > 2.5:
                return f"균형 바퀴 {b:.1f}도, 레버 {lam:.1f}도에서 낌", out
            lo, hi = iv[j]
            lam = min(max(lam, lo), hi)
            if mode == "끌림":
                lam = hi if lam > 0.0 else lo
            elif mode == "흔들림":
                lam = min(max(0.0, lo), hi)
            elif mode in ("왼쪽", "오른쪽"):
                lam = hi if mode == "왼쪽" else lo
            out.append(float(lam))
        return "", out


class Mesh:
    """이와 두 팔레트와 충격 팔레트의 물림. et, ep, eb: 바퀴, 레버, 균형 바퀴가 둘레로 통통한 양, dl, dd: 레버 축과 균형 바퀴 축이 바퀴 축에서 밀린 양. 바퀴 각 0 은 이 하나가 곧게 위를 보는 자리"""

    def __init__(self, et=0.0, ep=0.0, eb=0.0, dl=(0.0, 0.0), dd=(0.0, 0.0)):
        self.rs, self.lo, self.hi = tooth_span(et)
        self.p, self.c, self.root = [dense(pallet(1, ep)), dense(pallet(-1, ep))], dense(cfin(eb)), False
        self.l, self.o = (L[0] - W[0] + dl[0], L[1] - W[1] + dl[1]), (D[0] - W[0] + dd[0], D[1] - W[1] + dd[1])

    def spans(self, p, a, c):
        """윤곽의 점들이 막는 바퀴 각 구간들(이 하나의 각으로 나눈 나머지로 봄)"""
        x, y = spin(p, a, c)
        k = np.round((np.hypot(x, y) - self.rs[0]) / RQ).astype(int)
        self.root |= bool((k < 0).any())
        m = (k >= 0) & (k < len(self.rs))
        k, t = k[m], np.degrees(np.arctan2(y[m], x[m])) - 90
        q = np.stack([t - self.hi[k], t - self.lo[k]], 1)
        return q[~np.isnan(q[:, 0])]

    @staticmethod
    def inside(q, phi):
        return ((phi - q[:, 0]) % PIT) < q[:, 1] - q[:, 0] - 1e-9

    def drive(self, bs, lams, phi=None, way=-1):
        """균형 바퀴 각과 레버 각이 차례로 지나는 동안의 (까닭, 바퀴 각들, 잡고 있는 것들 0 위 1 아래 2 충격 팔레트). 바퀴는 way 쪽으로 늘 밀림"""
        out, who = [], []
        for b, lam in zip(bs, lams):
            g = [self.spans(p, ALO + lam, self.l) for p in self.p] + [self.spans(self.c, ALO + b, self.o)]
            q = np.concatenate(g)
            at = np.repeat(np.arange(3), [len(v) for v in g])
            if phi is None:
                phi = next((float(f) for f in np.arange(0.0, -PIT, -0.1) if not self.inside(q, f).any()), None)
                if phi is None:
                    return "들어갈 틈이 없음", np.array(out), np.array(who)
            if self.inside(q, phi).any():
                ends = []
                for s in (1, -1):
                    f = phi
                    for _ in range(60):
                        j = self.inside(q, f)
                        if not j.any():
                            break
                        f = f + ((q[j, 1] - f) % PIT).max() + 1e-6 if s > 0 else f - ((f - q[j, 0]) % PIT).max() - 1e-6
                    ends.append(f)
                f = min(ends, key=lambda v: abs(v - phi))
                if abs(f - phi) > 3.0:
                    return f"균형 바퀴 {b:.1f}도, 레버 {lam:.1f}도에서 이가 낌", np.array(out), np.array(who)
                phi = f
            g = (phi - q[:, 1]) % PIT if way < 0 else (q[:, 0] - phi) % PIT
            j = int(g.argmin())
            phi += way * max(float(g[j]) - 1e-4, 0.0)
            out.append(phi)
            who.append(int(at[j]))
        return "", np.array(out), np.array(who)


# ═════════════════ 바퀴(뽑는 자세: 앞면이 바닥) ═════════════════
MARK_A = 26.0                                         # 표시 구멍의 자리(이 하나가 곧게 위일 때, 위에서 잰 각의 자리)
MARKS = 3                                             # 바퀴의 표시 수(이 다섯 개마다)
MARK_R = 52.6                                         # 표시 구멍의 자리(이 하나의 뿌리 앞)


@lru_cache(None)
def wheel_local():
    """바퀴 축이 원점, 높이는 조립한 그대로"""
    z = ZP0 + 0.5 + R_FL - R_S
    m = K.prism(wheel_plan(), ZW0, ZW1) + turned([(R_FL, ZP0), (R_FL, ZP0 + 0.5), (R_S, z), (R_S, z + 0.8), (R_S + ZW0 - z - 0.7, ZW0 + 0.1), (R_S + ZW0 - z - 0.7, ZW0 + 1.0)])
    m = m - K.prism(circ(K.TURN_D / 2, n=64), 0, 99) - K.prism(circ(HUB + 0.7), 0, HUB_Z + 0.8)
    for j in range(MARKS):
        m = m - K.prism(circ(1.4, pol(MARK_R, MARK_A + 360 / MARKS * j), 32), 0, 99)
    for a in (0, 180):                                # 실 끝의 매듭이 들어가는 홈 둘
        n = K.prism(box(-0.8, -R_FL - 2, 0.8, 2.6 - R_S), 0, Z_TH + 0.8) + K.prism(box(-2.3, -R_FL - 2, 2.3, 2.6 - R_S), 0, Z_TH - 1.0)
        m = m - n.rotate((0, 0, a + WIN_A0 + 45))
    return m


def wheel_make():
    return clean(flat_make(wheel_local().rotate((180, 0, 0))))


def sleeve_local():
    """바퀴가 앞으로 나오지 않게 바퀴와 덮개 사이를 채우는 짧은 통"""
    return K.prism(circ(SLV_R), *SLV) - K.prism(circ(K.TURN_D / 2, n=64), 0, 99)


def sleeve_make():
    return clean(flat_make(sleeve_local()))


def pulley_local():
    """실을 넘기는 도르래(꼬치 둘레로 돎). 바퀴의 실이 비벼지며 잃는 힘을 줄임"""
    return turned(list(PUL)) - turned(list(PUL_IN)) - K.prism(circ(K.TURN_D / 2, n=64), 0, 99)


def pulley_make():
    return clean(flat_make(pulley_local()))


# ═════════════════ 레버(뽑는 자세: 앞면이 바닥, 팔레트가 위로 섬) ═════════════════
@lru_cache(None)
def lever_local():
    m = K.prism(rot(unary_union([lever_plan(), pallet(1, PAL_F), pallet(-1, PAL_F)]), ALO), ZL0, ZL1) + K.prism(circ(RH - 1.0), ZP_B, ZL0 + 0.01)
    m = m + mf.Manifold.batch_boolean([K.prism(rot(pallet(s), ALO), ZP_B, ZL0 + 0.01) for s in (1, -1)] + [K.prism(rot(pallet(s, PAL_F * k / 3), ALO), ZL0 - PAL_F * (4 - k) / 3, ZL0 + 0.01) for s in (1, -1) for k in (1, 2, 3)], mf.OpType.Add)      # 뿌리를 조금 두껍게
    return m - turned([(BB + 1.0, 0.0), (BB + 1.0, ZP_B), (BB, ZP_B + 1.0), (BB, 99.0)], n=96)      # 기둥 뿌리의 비탈이 들어가는 자리까지


def lever_make():
    return clean(flat_make(lever_local().rotate((180, 0, 0))))


# ═════════════════ 균형 바퀴: 충격 팔레트 원판과 크랭크(핀과 축) ═════════════════
@lru_cache(None)
def rim_local():
    """충격 팔레트 C 가 달린 원판. 앞의 자루가 크랭크에 끼임(핀이 빼기 x 쪽)"""
    m = K.prism(cfin(), ZD0, ZC0) + K.prism(stub_plan(), ZC0 - 0.01, ZC0 + STUB_H) + K.prism(key_plan(), ZC0 - 0.01, ZC0 + KEY_H)
    z = POST_Z + 0.3
    return m - turned([(BORE_D, 0.0), (BORE_D, z), (0.3, z + BORE_D - 0.3)], n=64)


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
    """충격 핀, 안전 원판, 손잡이까지 가는 축이 한 몸"""
    m = K.prism(lobe(), ZC0, ZL1) + turned([(RN, ZL1 - 0.5), (RN, ZL1 + 0.1), (RS, ZL1 + 0.1 + RN - RS), (RS, ZE)])
    z = ZC0 + STUB_H + 0.25
    m = m - turned([(STUB + 0.15, 0.0), (STUB + 0.15, z), (0.3, z + STUB - 0.15)], n=96) - K.prism(key_plan(0.15), 0, ZL1 + 0.01)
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
    """실의 바깥 접선(앞에서 본 좌표). 1: 추의 실(감개 왼쪽 아래에서 왼쪽 위의 기둥 위로), 빼기 1: 되감는 실(감개 왼쪽 아래에서 오른쪽 아래로)"""
    a = np.array(W)
    if s < 0:
        d = np.array(pol(1.0, REW_A))
        p = a + R_S * np.array([d[1], -d[0]])
        return p, p + REW_L * d
    b = np.array(LUG)
    d = b - a
    t = math.atan2(d[1], d[0]) - math.asin((R_S + LUG_R) / float(np.hypot(*d)))
    n = np.array([-math.sin(t), math.cos(t)])
    return a + R_S * n, b - LUG_R * n


REW_A, REW_L = -47.5, 116.0                           # 되감는 실의 쪽, 벽을 나올 때까지의 길이


def posts():
    """멈춤 핀의 가운데(앞에서 본 좌표): 아래 팔과 꼬리 사이에 하나"""
    return [pol(XB, PIN_A + ALO, L)]


@lru_cache(None)
def lever_sweep():
    return shift(unary_union([rot(lever_plan(), ALO + t) for t in np.linspace(-LB_X, LB_X, 33)]), L)


@lru_cache(None)
def cavity():
    """바퀴, 레버, 균형 바퀴가 도는 빈 곳"""
    c = unary_union([lever_sweep().buffer(CL_A, 16), circ(R + CL_W, W, 360), circ(R_PIN + RP + CL_A, D, 256)])
    c = c.buffer(4.0, 16).buffer(-4.0, 16).buffer(-2.0).buffer(2.0, 16)
    return Polygon(big(c).simplify(0.01).exterior)


def lid_pegs():
    """덮개를 받침에만 묶는 꼬치 넷의 자리(뒤판에는 안 들어감): 바퀴와 손잡이 사이의 위쪽, 손잡이의 오른쪽 위와 오른쪽, 멈춤 핀 속"""
    a, b, d = R + CL_W + 6.2, R_PIN + RP + CL_A + 6.2, DO      # 두 둥근 빈 곳에서 똑같이 떨어진 자리
    x = (a * a - b * b + d * d) / (2 * d)
    t = AL + SEP + math.degrees(math.atan2(math.sqrt(a * a - x * x), x))
    return [pol(a, t, W), pol(R_PIN + RP + CL_A + 5.2, 46.0, D), pol(R_PIN + RP + CL_A + 5.2, 5.0, D), *posts()]


X_L, Y_B, Y_T = W[0] - R - CL_W - WALL_T, 8.3, 174.0


@lru_cache(None)
def outline():
    g = Polygon([(X_L, Y_B), (80.0, Y_B), (112.0, 46.0), (112.0, Y_T), (X_L, Y_T)])
    g = unary_union([g, cavity().buffer(WALL_T, 32), *(circ(LID_R, p, 64) for p in lid_pegs()[:3])]).intersection(box(-200, Y_B, 114.9, 300))
    return big(g.buffer(-4).buffer(12, 24).buffer(-8, 24))


@lru_cache(None)
def base_plan():
    """받침 바닥(실 기둥이 서는 팔까지)"""
    q = LUG[1]
    return big(unary_union([outline(), box(LUG[0], q - LUG_RO, X_L + 10, q + LUG_RO), circ(LUG_RO, LUG)]).buffer(8, 24).buffer(-8, 24))


ZB_A = 7.2                                            # 실 기둥 팔 뿌리의 두께


def arm_pad():
    return big(base_plan().intersection(box(X_L - 9.0, 100, X_L + 2.0, 200)).buffer(-1.0).buffer(1.0, 16))


def pads():
    """바퀴 뒤와 두 팔레트 뒤를 받치는 돋은 자리(앞면은 RAIL_Z)"""
    q = [circ(RAIL[1], W, 256).difference(circ(RAIL[0], W, 256))]
    q += [sector(RHO_A - 6.0, RHO_A - 1.5, ALO + TA - LB - 14, ALO + TA + LB - 1, 30, L), sector(RHO_B + 1.5, RHO_B + 6.0, ALO + TB - LB + 1, ALO + TB + 2 * LB, 40, L)]
    return big(unary_union(q).intersection(cavity().buffer(-1.0)).buffer(-0.8).buffer(0.8))


@lru_cache(None)
def cords():
    """두 실이 지나는 길(폭 4.4)"""
    out = []
    for s in (1, -1):
        p, q = thread_dir(s)
        u = (q - p) / np.hypot(*(q - p))
        out.append(LineString([tuple(p), tuple(q + (5 if s > 0 else 6) * u)]).buffer(2.2, cap_style=2))
    return out


@lru_cache(None)
def base_asm():
    m = K.prism(base_plan(), 0.0, ZB) + K.prism(outline().difference(cavity()), ZB - 0.01, ZH0)
    m = m + K.prism(pads(), ZB - 0.01, RAIL_Z)
    m = m + turned([(11.0, ZB - 0.01), (8.5, ZB + 1.6), (8.5, ZP_B - 0.25), (PB + 0.8, ZP_B - 0.25), (PB, ZP_B + 0.55), (PB, ZH1 - 0.6)], L)      # 레버가 흔들리는 기둥
    m = m + turned([(10.5, ZB - 0.01), (9.0, ZB + 1.5), (9.0, ZD0 - 0.4), (POST_D, ZD0 - 0.4), (POST_D, POST_Z - 0.5), (POST_D - 0.5, POST_Z)], D)      # 원판이 도는 기둥
    for h in H_S:                                     # 짧은 꼬치 둘레
        m = m + turned([(6.2, ZB - 0.01), (4.8, ZB + 1.4), (4.8, LOW_Z)], K.hole(h), 64)
    for p in posts():
        m = m + turned([(RB + 3.5, ZB - 0.01), *[(RB + 3.5 - 3.5 * math.sin(u), ZB + 3.5 - 3.5 * math.cos(u)) for u in np.linspace(0.05, math.pi / 2, 9)], (RB, ZH0 - 0.4)], p)
    m = m - K.prism(circ(R_FL + 1.7, W, 192), ZP, 99) + K.prism(circ(HUB, W), ZP - 0.01, HUB_Z)
    wall = outline().difference(cavity())
    for s, far in zip((1, -1), cords()):
        if s > 0:
            m = m - K.prism(far.intersection(circ(46.0, W)).difference(circ(HUB + 1.0, W)), ZP + 0.6, 99)      # 바퀴 뒤의 낮은 길
            far = far.difference(circ(LUG_RO + 6, LUG))
            m = m - K.prism(far.difference(circ(45.0, W)).buffer(0.01), ZB, 99)
        else:
            m = m - K.prism(far.difference(circ(HUB + 1.0, W)), ZP + 0.6, 99)
        w = wall.difference(far)                      # 홈과 벽이 비스듬히 만나 생기는 칼날 같은 얇은 끝은 잘라 냄
        m = m - K.prism(w.difference(w.buffer(-1.05).buffer(1.05, 16)).intersection(far.buffer(9.0)).buffer(0.01), ZB, 99)
    m = m + K.prism(arm_pad().difference(unary_union([cords()[0].buffer(0.5), circ(12.0, LUG)])), 0, ZB_A)      # 팔의 뿌리만 조금 두껍게
    m = m + turned([(BOSS_R, ZB - 0.01), (BOSS_R, BOSS_Z)], LUG, 96)
    hs = [circ(K.FIT_D / 2, K.hole(h), 64) for h in (*H_B, *H_S, H_L)] + [circ(K.FIT_D / 2, W, 64)]
    return m - K.prism(unary_union(hs), -1, 99) - K.prism(unary_union([circ(K.FIT_D / 2, p, 64) for p in lid_pegs()]), LID_Z, 99)


def base_make():
    return clean(flat_make(base_asm()))


RF = 4.1                                              # 통 뿌리의 둥글림
EYE = X.model_eye((-0.1, 1.45, 4.9), (-0.1, 1.45, 0.0), (W[0] + 0.45 * U, W[1] + 0.2 * U, (ZL0 + ZL1) / 2), U)      # 원본을 처음 볼 때의 눈
GY = W[1] + 4.0                                             # 가운데 살이 지나는 높이


def ribs():
    """살창에서 세로로 남기는 살들의 가운데 x"""
    return [-48.0, -20.0, 18.0, 50.0, 84.0]


@lru_cache(None)
def slits():
    """살창의 구멍들(앞에서 본 좌표)"""
    keep = unary_union([circ(RTO + RF + 0.8, D), circ(8.5, W), circ(8.7, L), *(circ(K.FIT_D / 2 + 3.0, p) for p in (*lid_pegs(), *(K.hole(h) for h in H_B)))])
    room, out = cavity().buffer(-1.0).difference(keep), []
    xs = [-200.0, *ribs(), 200.0]
    for x0, x1 in zip(xs[:-1], xs[1:]):
        for k in range(-13, 14):
            y = GY + GAP / 2 + BAR / 2 + k * (BAR + GAP)
            hw = lambda x: 2.1 if x == 18.0 else 1.7                      # 가장 휘는 가운데 살은 조금 넓게  # noqa: E731
            q = box(x0 + hw(x0), y - GAP / 2, x1 - hw(x1), y + GAP / 2).intersection(room).buffer(-2.0)
            for p in getattr(q, "geoms", [q]):
                if not p.is_empty and p.area > 12.0:
                    out.append(p.buffer(2.0, 8))
    return out


def needle():
    """덮개 아래쪽의 돋은 세모(바늘)"""
    x = W[0]
    return [(x - 4.0, W[1] - R - CL_W - 3.0), (x + 4.0, W[1] - R - CL_W - 3.0), (x, W[1] - R - CL_W + 0.6)]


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
    m = K.prism(base_plan(), ZH0, ZH1) + turned([(RTO + RF, ZH1 - 0.01), *[(RTO + RF - RF * math.sin(u), ZH1 + RF - RF * math.cos(u)) for u in np.linspace(0.03, math.pi / 2, 10)], (RTO, ZT1)], D)
    rib = rot(sector(RTO - 0.5, RIB, 90 - RIB_A / 2, 90 + RIB_A / 2), ALO + 180, (0, 0))
    m = m + K.prism(shift(rib, D), ZH1 - 0.01, ZT1)
    m = m + K.prism(Polygon(needle()), ZH1 - 0.01, ZH1 + 0.8)
    m = m - mf.Manifold.batch_boolean([slit_cut(g) for g in slits()], mf.OpType.Add)
    hs = [circ(K.FIT_D / 2, K.hole(h), 64) for h in (*H_B, H_L)] + [circ(K.FIT_D / 2, W, 64), circ(PB + 0.12, L, 96)] + [circ(K.FIT_D / 2, p, 64) for p in lid_pegs()]
    return m - K.prism(unary_union(hs), 0, 99) - turned([(RTI + 1.3, ZH0 - 0.5), (RTI + 1.3, ZH0), (RTI, ZH0 + 1.3), (RTI, 99.0)], D)      # 목의 비탈이 들어가는 자리까지


def lid_make():
    return clean(flat_make(lid_asm()))


# ═════════════════ 추(동전을 두 층으로 세워 넣는 납작한 통) ═════════════════
@lru_cache(None)
def cup_make():
    out = box(-CUP_W / 2, -CUP_D / 2, CUP_W / 2, CUP_D / 2)
    m = K.prism(out.buffer(-1.5).buffer(1.5, 8), 0, CUP_H) - K.prism(out.buffer(-CUP_T), CUP_F, 99)
    return clean(m - tf(K.prism(tear(1.3, 32), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, CUP_H - 4.0)))


# ═════════════════ 자세 ═════════════════
AMP_B = 150.0                                         # 보여 주는 한 왕복에서 균형 바퀴가 도는 각


def sweep_b(a=B_MAX, n=1, step=1.0):
    """균형 바퀴를 빼기 a 에서 a, 다시 빼기 a 로 n 번"""
    u = np.arange(-a, a + 1e-6, step)
    return np.concatenate([np.concatenate([u[:-1], u[:0:-1]]) for _ in range(n)] + [[u[0]]])


@lru_cache(None)
def beat():
    """그린 대로의 한 왕복: (균형 바퀴 각들, 레버 각들, 바퀴 각들, 잡은 것들)"""
    b = sweep_b(AMP_B, 2, 1.0)
    why, lam = Pair().run(b, "그대로", 9.0)
    if why:
        raise RuntimeError(why)
    why, f, who = Mesh().drive(b, lam)
    if why:
        raise RuntimeError(why)
    n = (len(b) - 1) // 2
    return b[n:], np.array(lam[n:]), f[n:], who[n:]


def state(s):
    """한 왕복을 1 로 본 자리 s 에서 (균형 바퀴 각, 레버 각, 바퀴 각)"""
    b, lam, phi, _ = beat()
    i = int(round((s % 1.0) * (len(b) - 1)))
    return float(b[i]), float(lam[i]), float(phi[i]) + 0.02 - PIT * math.floor(s)


def wheel_asm(phi):
    return wheel_local().rotate((0, 0, phi)).translate((*W, 0))


def lever_asm(lam):
    return lever_local().rotate((0, 0, lam)).translate((*L, 0))


def on_d(m, b):
    return m.rotate((0, 0, ALO + b)).translate((*D, 0))


def kpin_local():
    return tf(sk((0, 0), -SK_X / 2, SK_X / 2), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, XCH, ZX))


def cup_x():
    return LUG[0] - LUG_R


def cup_asm(y):
    return tf(cup_make(), (1, 0, 0), (0, 0, -1), (0, 1, 0), (cup_x(), y, Z_CUP))


@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    for h in (*H_B, *H_S, H_L):
        b = b - K.prism(circ(K.FIT_D / 2, K.hole(h), 64), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "받침": base_asm(), "덮개": lid_asm()}
    d.update({f"꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_B - K.BOARD_T) for h in H_B})
    d.update({f"덮개 꼬치 {i + 1}": sk(p, LID_Z, LID_Z + SK_W) for i, p in enumerate(lid_pegs())})
    d.update({f"꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_G - K.BOARD_T) for h in H_S})
    d.update({"도르래 꼬치": sk(LUG, -K.BOARD_T, SK_L - K.BOARD_T), "도르래": pulley_local().translate((*LUG, 0)), "바퀴 꼬치": sk(W, 0.0, SK_W), "바퀴 앞 통": sleeve_local().translate((*W, 0))})
    return d


def movers(s):
    b, lam, phi = state(s)
    return {"바퀴": wheel_asm(phi), "레버": lever_asm(lam), "원판": on_d(rim_local(), b), "크랭크": on_d(crank_local(), b), "손잡이": on_d(knob_local(), b), "손잡이 꼬치": on_d(kpin_local(), b), "추 통": cup_asm(CUP_Y - DROP1 * s)}


# ═════════════════ 물림 검사(뽑기 오차와 틈의 가장 나쁜 때) ═════════════════
ERR = ((0.0, 0.0, 0.0), *((a, b, c) for a in (0.3, -0.3) for b in (0.3, -0.3) for c in (0.3, -0.3)))      # 바퀴, 레버, 균형 바퀴(충격 팔레트와 핀)가 둘레로 저마다 통통한 양
DIR6 = tuple((math.cos(a * DEG), math.sin(a * DEG)) for a in range(0, 360, 60))
DIR9 = ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (0.71, 0.71), (-0.71, 0.71), (0.71, -0.71), (-0.71, -0.71))
HOLD_MIN = 6.0                                        # 핀이 홈을 떠난 동안 레버가 같은 쪽에 남는 가장 작은 각의 아래쪽(핀·홈 검사에서 나온 값이 이보다 큰지 봄)


def sweep_a(a, step=1.0):
    """두 번 갔다 옴. 물림이 있는 가운데만 잘게"""
    u = np.unique(np.concatenate([np.arange(-a, a + 1e-6, 6.0), np.arange(-60.0, 60.0 + 1e-6, step)]))
    return np.concatenate([np.concatenate([u[:-1], u[:0:-1]]) for _ in range(2)] + [[u[0]]])


def pair_run(k):
    """핀·안전 원판과 홈: 레버와 균형 바퀴의 둘레 오차 짝, 균형 바퀴 축이 아홉 쪽으로 밀리고 레버가 끌리거나 그대로이거나 가운데로 돌아오려 하거나 늘 한쪽으로 떠밀릴 때"""
    el, eb = ((0.0, 0.0), (0.3, 0.3), (-0.3, -0.3), (0.3, -0.3), (-0.3, 0.3))[k]
    b, out = sweep_a(B_MAX + 6)[:], []
    b = b[:(len(b) - 1) // 2 + 1]
    for d in DIR9:
        P = Pair(el, eb, (OFF_D * d[0], OFF_D * d[1]))
        for m in ("끌림", "그대로", "흔들림", "왼쪽", "오른쪽"):
            why, lam = P.run(b, m, 9.0)
            a = np.array(lam) if lam else np.zeros(1)
            q = b[:len(a)]
            away = np.abs(q) > B_ENG + 2
            same = a * np.where(q < 0, 1.0, -1.0)     # 핀이 떠난 쪽과 같은 쪽이면 +
            out.append((f"{d[0] * OFF_D:g}, {d[1] * OFF_D:g} 밀림, {m}", why, float(np.abs(a).max()), float(same[away].min()) if away.any() else 0.0, P.top - float(np.abs(a).max())))
    return out


def mesh_run(k, way=-1):
    """바퀴·레버·균형 바퀴의 둘레 오차가 ERR[k] 이고 두 축이 여러 쪽으로 밀리며 레버가 핀에 밀릴 때만 움직이거나 늘 가운데로 떠밀릴 때: [(경우, 까닭, 값들)]"""
    (et, ep, eb), out = ERR[k], []
    b = sweep_a(B_MAX)
    n = (len(b) - 1) // 2
    dirs = [(0.0, 0.0), *DIR6]
    for i, d in enumerate(dirs):
        dl = (OFF_W * d[0], OFF_W * d[1])
        for j in ((0,) if i == 0 else (0, 3)):        # 균형 바퀴 축은 레버 축과 같은 쪽으로, 맞은쪽으로
            c = dirs[(i - 1 + j) % 6 + 1] if i else d
            dd = (OFF_D * c[0], OFF_D * c[1])
            r = (dd[0] - dl[0], dd[1] - dl[1])
            q = max(math.hypot(*r) / OFF_D, 1.0)      # 두 축 사이는 구멍의 틈만큼만
            u = rot(Point(r[0] / q, r[1] / q), -ALO)
            pair = Pair(ep, eb, (u.x, u.y))
            for mode in ("그대로", "흔들림", "왼쪽") if way < 0 else ("그대로", "흔들림"):      # 왼쪽: 레버의 제 무게가 늘 미는 쪽
                name = f"레버 축 {dl[0]:.1f}, {dl[1]:.1f}, 균형 바퀴 축 {dd[0]:.1f}, {dd[1]:.1f}, {mode}"
                why, lam = pair.run(b, mode, 9.0)
                if why:
                    out.append((name, why, {}))
                    continue
                M = Mesh(et, ep, eb, dl, dd)
                why, f, who = M.drive(b, lam, way=way)
                if M.root and not why:
                    why = "이뿌리에 닿음"
                v = {}
                if not why:
                    q_, w, l_ = f[n:], who[n:], np.array(lam[n:])
                    g = np.diff(q_)
                    t = [i for i in range(len(g)) if w[i] != w[i + 1]]
                    creep = max((abs(q_[i_] - q_[i0]) for i0 in range(len(q_)) for i_ in [next((m for m in range(i0, len(q_)) if w[m] != w[i0]), len(q_)) - 1] if w[i0] < 2 and (i0 == 0 or w[i0 - 1] != w[i0])), default=0.0)
                    lock = max((abs(q_[i_] - q_[i0]) for i0 in range(len(q_)) if w[i0] < 2 and (i0 == 0 or w[i0 - 1] != w[i0]) for i_ in range(i0, len(q_)) if (w[i0:i_ + 1] == w[i0]).all() and l_[i_] * (1 if w[i0] == 0 else -1) >= 0.0), default=0.0)      # 레버가 가운데에 올 때까지
                    push = [i for i in range(len(q_)) if w[i] == 2]
                    v = dict(adv=float(q_[-1] - q_[0]), chain=[(int(w[i]), int(w[i + 1]), float(abs(g[i])), float(l_[i + 1])) for i in t], creep=float(creep), lock=float(lock), push=float(abs(q_[push[-1]] - q_[push[0]])) if push else 0.0, back=float(np.maximum(-way * g, 0).sum() * 1.0) if way > 0 else float(np.maximum(g, 0).sum()))
                out.append((name, why, v))
    return out


# ═════════════════ 힘 ═════════════════
RHO_G, G9 = 1.24e-3, 9.81e-3                          # 플라스틱 1 mm3 의 g, 1 g 의 무게 N
E_PLA, E_SK = 3500.0, 12000.0                         # 뽑은 플라스틱과 대나무의 가장 굳은 쪽 값 N/mm2
T_K = X.HOLD * KR                                     # 손잡이 둘레를 50 N 으로 돌리는 돌림힘
T_S = X.HOLD * (R_S + 0.5)                            # 실을 50 N 으로 당길 때 바퀴를 돌리는 돌림힘
KINDS = {"바퀴": lambda: wheel_local(), "추 통": lambda: cup_make(), "레버": lambda: lever_local(), "원판": lambda: rim_local(), "크랭크": lambda: crank_local(), "손잡이": lambda: knob_local()}


@lru_cache(None)
def heavy(name):
    """벽 4겹에 위아래 1.2 mm 와 속 15퍼센트일 때의 (무게 N, 무게 중심 셋, 원점 둘레의 관성 kg m2)"""
    m, v, J, h = KINDS[name](), np.zeros(4), 0.0, 0.4
    b = m.bounding_box()
    zs = np.arange(b[2] + h / 2, b[5], h)
    S = [K.D.man_slice(m, float(z)) for z in zs]
    x, y = np.meshgrid(np.arange(b[0], b[3], 0.8) + 0.4, np.arange(b[1], b[4], 0.8) + 0.4)
    for i, g in enumerate(S):
        if g.is_empty:
            continue
        core = g.buffer(-X.WALL)
        for j in (i - 3, i + 3):                      # 위아래 껍데기: 세 층(1.2 mm) 위나 아래가 비었으면 꽉 참
            core = core.intersection(S[j]) if 0 <= j < len(S) else Polygon()
        for q, s in ((g, 1.0), (core, -0.85)):
            if not q.is_empty:
                v += h * s * q.area * np.array([1.0, q.centroid.x, q.centroid.y, zs[i]])
        w = np.where(shapely.contains_xy(g, x, y), 1.0, 0.0) - (0.0 if core.is_empty else 0.85 * shapely.contains_xy(core, x, y))
        J += float((w * (x * x + y * y)).sum()) * 0.64 * h
    return float(v[0]) * RHO_G * G9, tuple(v[1:] / v[0]), J * RHO_G * 1e-9


def mass(name):
    return heavy(name)[0]


def weight(more=0):
    return mass("추 통") + (COINS + more) * COIN_G * G9


def wrap():
    """실이 기둥을 감는 각(라디안)"""
    p, q = thread_dir()
    return math.pi - math.acos(float(np.dot((q - p) / np.hypot(*(q - p)), (0.0, 1.0))))


def pull_of(mu):
    """도르래를 넘어 바퀴를 당기는 힘: 도르래가 꼬치 둘레로 비벼지며 잃는 몫을 뺌(구멍이 0.3 크고 홈이 0.3 작을 때)"""
    f, T = mu * (K.TURN_D / 2 + 0.15) / (LUG_R + 0.2), weight()
    out = T
    for _ in range(60):                               # 꼬치를 누르는 힘은 두 실의 힘을 벡터로 더한 것
        out = T - f * math.sqrt(T * T + out * out - 2 * T * out * math.cos(wrap()))
    return out


def drive_ratio(mu, e=0.0):
    """추가 바퀴를 돌리는 돌림힘이 축 마찰의 몇 배인가"""
    p, q = thread_dir()
    d, T = (q - p) / np.hypot(*(q - p)), pull_of(mu)
    J = X.Journal((HUB_Z + 0.8, HUB_Z + 3.8), (ZW1 - 3.0, ZW1), (K.TURN_D / 2,) * 2, 6.0, R_FL)
    J2 = [((0.0, -mass("바퀴"), 0.0), (0.0, 0.0, heavy("바퀴")[1][2])), ((T * d[0], T * d[1], 0.0), (0.0, 0.0, Z_TH))]
    return T * (R_S - abs(e)) / (mu * J.drag(J2, abs(e)))


def dlam(b):
    """균형 바퀴가 1도 돌 때 핀이 레버를 돌리는 각의 크기"""
    return abs(lam_pin(b + 0.05) - lam_pin(b - 0.05)) / 0.1


@lru_cache(None)
def wrong_side():
    """레버를 반대쪽에 놓고 끼운 때: 핀이 홈 바깥을 밀어 레버를 멈춤 핀에 누름. (핀이 미는 힘 N, 레버를 돌리는 돌림힘, 닿는 자리, 미는 방향, 레버가 젖혀진 쪽) 두 쪽 가운데 큰 것(레버 축이 원점, 균형 바퀴 축이 +x)"""
    out = []
    for s in (1, -1):
        g = rot(fork(-0.05), s * LB)
        for b in np.arange(120.0, -90.0, -0.25) * s:   # 핀이 제 쪽에서 돌아와 가운데를 지날 때까지
            q = shift(rot(lobe(-0.1), b), (LO, 0))
            if q.intersects(g.buffer(0.1)):
                a, c = shapely.ops.nearest_points(q, g)
                if a.distance(c) < 1e-9:
                    c = q.buffer(0.2).intersection(g.buffer(0.2)).centroid
                    n = np.array([-math.sin(s * LB * DEG), math.cos(s * LB * DEG)]) * -s
                else:
                    n = np.array([c.x - a.x, c.y - a.y])
                    n = n / np.hypot(*n)
                arm = abs((c.x - LO) * n[1] - c.y * n[0])
                out.append((T_K / max(arm, 5.0), T_K / max(arm, 5.0) * abs(c.x * n[1] - c.y * n[0]), (c.x, c.y), tuple(n), s))
                break
    return max(out)


@lru_cache(None)
def tip_jam():
    """팔레트 끝이 이끝을 곧게 누르며 막힌 때(실을 손으로 붙들어 바퀴가 못 비킬 때): (레버를 돌리는 돌림힘, 이끝이 받는 힘). 팔레트 끝이 이끝의 길에 닿는 레버 각(가운데에서 오차까지 5도 안)에서 지레 비가 가장 클 때"""
    b = next(q for q in np.arange(0.0, 60.0, 0.1) if abs(lam_pin(q)) >= 5.0)
    t = T_K / min(dlam(q) for q in np.linspace(0, b, 30))
    return t, t / RHO_A


def knob_J():
    return X.Journal((ZH0 + 1.5, ZH0 + 6.0), (ZT1 - 4.0, ZT1), (RTI, RTI), 12.0, KR)


def knob_rows():
    """(잠기는 마찰, 마찰마다의 손 힘): 손잡이 둘레 끝의 1 N 짐, 레버를 젖힐 때 되미는 힘(잡힌 이의 마찰과 레버의 무게), 무게까지"""
    h = {}
    for nm, a in (("위", 90), ("옆", 0), ("아래", -90)):
        c, s = math.cos(a * DEG), math.sin(a * DEG)
        h.update({f"{nm} {k}": v for k, v in X.pushes((KR * c, KR * s, ZK - 7.5), (KR * c, KR * s, ZK), (-s, c, 0)).items()})
    J = knob_J()
    lock, need = {"손잡이": X.turn_lock(J, h)}, {"손잡이": {}}
    w = [((0, -(mass("크랭크") + mass("손잡이") + mass("원판")), 0), (0, 0, 25.0))]
    for m in X.MUS:
        N = weight() * (R_S + 0.5) / R                # 잡힌 이가 팔레트를 누르는 힘(실이 안 미끄러질 때, 가장 셈)
        t = m * N * RHO_B + m * (PB + 0.3) * (mass("레버") + N) + mass("레버") * math.hypot(*heavy("레버")[1][:2])
        F = t / (LO - R_PIN)                          # 핀이 홈을 미는 힘
        need["손잡이"][m] = X.turn_need(J, m, h, loads=[((0, -1.0, 0), (KR, 0, ZK)), ((0, F, 0), (-R_PIN, 0, 18.0)), *w], torque=F * R_PIN * (1 + m * 0.3))
    return lock, need


# ═════════════════ 이가 떨어져 치는 힘(추가 저절로 만드는 부딪음) ═════════════════
LANDK = (100.0, 300.0, 1000.0, 3000.0, 8000.0)        # 닿는 자리의 굳기 눈금 N/mm(306·311 과 같은 것을 처음에 정함. 모두 판정에 넣음)
DROP_A = 18.0                                         # 이가 떨어지는 가장 큰 각(손이 빨라 충격 팔레트가 먼저 지나가면 16도를 한 번에 떨어짐. 오차까지)


def pal_give():
    """팔레트가 레버의 판에서 뒤로 뻗어 이에 밀릴 때의 무르기 mm/N(닿는 자리에서 45도로 퍼진 폭의 외팔보, 떨어지는 자리의 두께)"""
    h = ZL0 - (ZW0 + ZW1) / 2
    return 12 * h ** 3 / (3 * E_PLA * (1.6 + 2 * h) * PW ** 3)


def tip_give(rim):
    """이끝을 1 N 으로 옆으로 밀 때 밀리는 거리 mm(평면 유한 요소, 가장 굳은 쪽 재료). rim: 바퀴 테를 붙들 때(이만 휨), 아니면 실이 감긴 통을 붙들 때(살과 테까지). 두 칸 크기 가운데 굳은 쪽"""
    import checks_fe as FE
    g, out = wheel_plan().simplify(0.05), []
    hold = circ(RIM - 1.0).difference(circ(WIN1 + 1.0)) if rim else circ(R_S - 0.2).difference(circ(K.TURN_D / 2, n=64))
    for h in (1.6, 0.8):
        M = FE.Mesh(g, h)
        Q, Ke = M.xy[M.nd], 0.0
        Dm = E_PLA / (1 - 0.35 ** 2) * np.array([[1, 0.35, 0], [0.35, 1, 0], [0, 0, 0.325]])
        for a in (-FE.GP, FE.GP):
            for b in (-FE.GP, FE.GP):
                B, det = FE._bmat(Q, a, b)
                Ke = Ke + np.swapaxes(B, 1, 2) @ (Dm @ B) * (np.maximum(det, 1e-6) * (ZW1 - ZW0))[:, None, None]
        fx = np.zeros((len(M.xy), 2), bool)
        fx[shapely.distance(shapely.points(M.xy), hold) < 0.3 * h] = True
        f = FE._loads(M, [("edge", pol(RT, 90 - RHO_T / R / DEG), (-1.0, 0.0), 0.9)])
        out.append(float((FE._solve(M, Ke, f.ravel(), fx.ravel())[0].reshape(-1, 2) * f).sum()))
    return min(out)


@lru_cache(None)
def gives():
    """(이만의 무르기, 살과 테의 무르기) mm/N"""
    a = tip_give(True)
    return a, tip_give(False) - a


@lru_cache(None)
def knock():
    """({닿는 굳기: 치는 힘 N}, 추가 한 일). 동전 하나를 더 넣은 추가 DROP_A 동안 한 일로 바퀴가 빨라진 뒤(마찰로 잃는 일을 안 뺌) 이가 팔레트에 닿음. 바퀴의 관성은 거의 테에 있어 살을 거치지 않고 이를 바로 미므로, 테와 (통과 추)를 살로 이은 두 덩이로 풂"""
    T = weight(1) * (R_S + 0.5)
    E, I2 = T * DROP_A * DEG, weight(1) / (G9 * 1e6) * (R_S + 0.5) ** 2      # 관성은 톤 mm2
    I1, (soft, spoke) = heavy("바퀴")[2] * 1e3, gives()      # 통의 몫까지 모두 테로 봄(센 쪽)
    soft, ks, w = soft + pal_give() + (ZH0 - HUB_Z) ** 3 / (48 * E_SK * math.pi * K.SKEWER_D ** 4 / 64), RT ** 2 / spoke, math.sqrt(2 * E / (I1 + I2))
    kc = np.array(LANDK)
    k_, a, b, top, dt = 1 / (1 / kc + soft), np.zeros(len(kc)), np.zeros(len(kc)), np.zeros(len(kc)), 2.5e-7
    va, vb = a + w, b + w
    for _ in range(40000):
        N, S = np.maximum(k_ * RT * a, 0.0), ks * (b - a)
        va, vb = va + (S - N * RT) / I1 * dt, vb + (T - S) / I2 * dt
        a, b, top = a + va * dt, b + vb * dt, np.maximum(top, N)
    return dict(zip(LANDK, (float(v) for v in top))), E


def blow():
    """이와 팔레트를 셈할 힘: 떨어져 치는 힘(굳기 눈금 전체에서 가장 큰 것)의 1.5배와 실을 50 N 으로 당기는 힘 가운데 큰 것"""
    return max(1.5 * max(knock()[0].values()), T_S / RT)


def land_many(mu, k, z, Iw, Il, T, tl, a, depth, x0, v0, s0, dt=1e-5, tmax=0.2):
    """시간 흉내(여러 경우를 한꺼번에. glm 이 쓴 것을 고침): 바퀴의 이끝이 앞으로 간 길이 s 와 팔레트가 이의 길 속에 든 깊이 x. 이가 떨어지는 동안 충격 핀은 홈 안에 있어서 레버는 핀과 홈의 틈만큼만 되돌아감(깊이 depth 까지).
    tl: 레버를 빠지는 쪽으로 미는 돌림힘, a: 부딪는 힘이 레버 축을 비켜 가는 거리(빠지는 쪽), v0: 레버가 빠지는 쪽으로 움직이던 빠르기 mm/s. (놓쳤나, 가장 얕아진 깊이, 가장 센 힘, 걸렸나)"""
    mw, ml = Iw / (RT * 1e-3) ** 2 * 1e-3, Il / (RHO * 1e-3) ** 2 * 1e-3
    s, x, vs, vx = s0 + 0.0, x0 + 0.0, np.zeros_like(s0), 0.0 - v0
    low, top, hit, miss = x + 0.0, np.zeros_like(s0), np.zeros(s0.size, bool), np.zeros(s0.size, bool)
    c = 2 * z * np.sqrt(k * mw)
    for _ in range(int(tmax / dt)):
        on = (s > 0) & (x > 0) & ~miss
        N = np.where(on, np.maximum(k * s + c * vs, 0.0), 0.0)
        hit |= on
        miss |= (s > 0.3) & (x <= 0)
        pin = np.where(x < depth, 300.0 * (depth - x) - 0.05 * vx, 0.0)      # 핀이 홈의 벽을 받침(무르게)
        vs = vs + (T / RT - N) / mw * dt
        vx = vx + (pin - (tl + N * a) / RHO - mu * N * np.tanh(vx / 2.0)) / ml * dt
        s, x = np.where(miss, s, s + vs * dt), np.where(miss, x, x + vx * dt)
        low, top = np.minimum(low, x), np.maximum(top, N)
    return miss, low, top, hit


def landing(depth, n=4000):
    """떨어진 이가 팔레트에 걸리지 못하고 놓치는가: 마찰 0.1~0.77, 굳기 50~8000, 되튐 넉넉히, 관성 0.85~1.2배, 동전 하나 더, 떨어지는 각 2도에서 DROP_A 까지, 부딪는 힘이 레버 축에서 1 mm 까지 비켜 가고 레버가 제 무게로 빠지는 쪽으로 돌아오던 때를 섞은 n 가지.
    depth: 물림 검사에서 나온, 떨어지기 시작할 때 팔레트가 이의 길 속에 든 가장 얕은 깊이 mm. (가지 수, 놓친 수, 안 걸린 수, 남은 가장 얕은 깊이, 가장 센 힘)"""
    rng = np.random.default_rng(314)
    u = lambda a, b: rng.uniform(a, b, n)                                      # noqa: E731
    T = (weight() + COIN_G * G9 * rng.integers(0, 2, n)) * (R_S + 0.5) * u(0.5, 1.0)
    Iw = heavy("바퀴")[2] + weight() / 9.81 * ((R_S + 0.5) * 1e-3) ** 2
    tl = mass("레버") * math.hypot(*heavy("레버")[1][:2])
    play = 2 * WC / XE * RHO
    miss, low, top, hit = land_many(rng.choice([0.1, 0.2, 0.5, 0.77], n), np.exp(u(math.log(50.0), math.log(8000.0))), rng.choice([0.07, 0.15], n), Iw * u(0.85, 1.2), heavy("레버")[2] * u(0.85, 1.2), T, tl * u(-1.0, 1.0), u(-1.0, 1.0), np.full(n, depth), depth + u(0.0, play), u(0.0, 100.0), 0.0 - u(2.0, DROP_A) * DEG * RT)
    return n, int(miss.sum()), int((~hit).sum()), float(low.min()), float(top.max())


def self_run():
    """스스로 가는가: 한 왕복에 이가 충격 팔레트를 밀어 주는 일과, 균형 바퀴 축에서 비벼지며 잃는 일 N mm {마찰: (주는 일, 잃는 일)}"""
    b, lam, phi, who = beat()
    push = np.nonzero(who == 2)[0]
    a = abs(phi[push[-1]] - phi[push[0]]) * DEG
    w = mass("크랭크") + mass("손잡이") + mass("원판")
    return {m: (pull_of(m) * (R_S + 0.5) * a, m * w * RTI * 4 * AMP_B * DEG) for m in X.MUS}


# ═════════════════ 끼임 ═════════════════
def cup_side():
    return unary_union([box(-CUP_W / 2, 0, CUP_W / 2, CUP_H), Polygon([(-CUP_W / 2 + CUP_T, CUP_H - 5), (CUP_W / 2 - CUP_T, CUP_H - 5), (0.5, CUP_H - 4 + LOOP), (-0.5, CUP_H - 4 + LOOP)])])


def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    arm = base_plan().intersection(box(-150, 0, -50, 200))
    return {"추 통": ("C", fat(cup_side()), Z_CUP + CUP_D / 2), "받침의 팔과 도르래": ("fix", fat(unary_union([arm, circ(10.5, LUG)])), PUL[-1][1]), "바닥판": ("fix", box(-120, -40, 120, K.BASE_TOP), 63.0),
            "덮개": ("fix", fat(base_plan()), ZH1), "손잡이": ("K", fat(circ(KR)), ZK)}


@lru_cache(None)
def nip():
    x = cup_x()
    top = CUP_TOP                                     # 실을 끝까지 당기면 추 통이 받침의 팔에 닿음
    paths = [X.Path("되감는 실을 당겨 추를 올렸다 내림", lambda t, e: {"C": (0.0, (x, t)), "K": (0.0, D), "손": (0.0, (500.0, t))}, lambda e: K.BASE_TOP + max(e, 0.0) + 0.1, lambda e: top - 2 * max(e, 0.0), "swing", hand=[("손", (0.0, 0.0))], same="실에 매달려 곧게 오르내림"),
             X.Path("손잡이를 돌림", lambda t, e: {"C": (0.0, (x, 40.0)), "K": (t, D), "손": (0.0, (500.0, 0.0))}, -B_MAX - 6, B_MAX + 6, "swing", hand=[("K", (KR, 0.0))], same="멈춤 턱에서 멈춤 턱까지 덮개의 통 속에서 그냥 돎")]
    return X.Pinch(nip_bodies, paths, plays={"K": [(0, 0.3, 0), (0, -0.3, 0), (0, 0, 0.3), (0, 0, -0.3)], "C": [(0, 5.0, 0), (0, -5.0, 0)]},
                   no_play={"손": "손 자체(몸이 없음)"}, skip={frozenset(("손잡이", "덮개")): "둥근 손잡이가 덮개의 평평한 앞면 앞 1.2 mm 에서 제자리로 돎. 덮개의 통은 손잡이 속에 있음"})


CAGE_H = 0.5


def cage(r=3.75):
    """살창 덮개 안에 손가락이 닿는가(덮개는 창이 벽마다 0.3 넓게 뽑힌 것): 안 움직이는 것과 손잡이를 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락 끝(지름 7.5 인 공)의 가운데가 밖에서 이어져 갈 수 있는 자리를 모두 찾음.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴·레버·원판의 칸 수, 덮개 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수)"""
    lo, n = np.array([-112.0, 0.0, -1.0]), np.array([460, 408, 84])
    xs, ys, zs = (lo[i] + CAGE_H * (np.arange(n[i]) + 0.5) for i in range(3))
    XX, YY = np.meshgrid(xs, ys, indexing="ij")

    def vox(ms):
        V = np.zeros(n, bool)
        for m in ms:
            b = m.bounding_box()
            for k in np.nonzero((zs > b[2]) & (zs < b[5]))[0]:
                g = K.D.man_slice(m, float(zs[k]))
                if not g.is_empty:
                    u = g.bounds
                    i, j = slice(*np.searchsorted(xs, (u[0], u[2]))), slice(*np.searchsorted(ys, (u[1], u[3])))
                    V[i, j, k] |= shapely.contains_xy(g, XX[i, j], YY[i, j])      # 칸의 가운데가 살 속일 때만 막힌 것으로(틈을 좁게 보지 않게)
        return V

    def fat(V, r_):
        """막힌 칸을 반지름 r_ 의 공만큼 불림(층마다 원반으로)"""
        q = int(math.ceil(r_ / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        Q = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r_ * r_
        sh, ax_ = [int(a + 2 * q + (a % 2)) for a in n], (0, 1, 2)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * np.fft.rfftn(Q.astype(np.float32), sh, ax_), sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    S = {k: m for k, m in statics().items() if k != "덮개"}
    wide = lid_asm() - mf.Manifold.batch_boolean([slit_cut(g.buffer(0.3)) for g in slits()], mf.OpType.Add)
    free = ~fat(vox([*S.values(), wide, on_d(knob_local(), 0.0), on_d(crank_local(), 0.0).trim_by_plane((0, 0, 1), ZH0)]), r)      # 크랭크는 통 속에 든 축만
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


def widest(gs):
    """구멍들의 가장 큰 내접원 지름"""
    best = 0.0
    for q in gs:
        if q.area > 0.5:
            lo, hi = 0.0, 12.0
            while hi - lo > 0.005:
                k = (lo + hi) / 2
                lo, hi = (lo, k) if q.buffer(-k / 2, 32).is_empty else (k, hi)
            best = max(best, hi)
    return best


def openings():
    """트인 데를 입체에서 바로 잼: (덮개를 0.5 mm 마다 자른 단면의 구멍들의 가장 큰 내접원 지름, 받침의 벽에서 실이 나오는 홈의 가장 큰 폭)"""
    m = lid_asm()
    hs = unary_union([circ(K.FIT_D / 2 + 0.2, c, 32) for c in (W, *lid_pegs(), *(K.hole(h) for h in (*H_B, H_L)))] + [circ(RTI + 1.5, D), circ(PB + 0.4, L)])      # 꼬치와 축과 기둥으로 찬 구멍
    parts = lambda g: list(getattr(g, "geoms", [g]))                          # noqa: E731
    best = max(widest(parts(base_plan().difference(K.D.man_slice(m, float(z)).buffer(0.001)).difference(hs))) for z in np.arange(ZH0 + 0.05, ZH1, 0.5))
    side = max(widest(parts(outline().difference(cavity()).difference(K.D.man_slice(base_asm(), float(z)).buffer(0.001)).difference(hs))) for z in np.arange(ZB + 0.25, ZH0, 0.5))
    return best, side


# ═════════════════ 덮개의 굽힘(공통 판 셈) ═════════════════
def lid_args(walls=True):
    """덮개의 윤곽, 창들, 두께, 받침. walls: 벽 안쪽 선이 받칠 때(누르는 짐), 아니면 꼬치만(앞으로 당기거나 비트는 짐. 벽이 돕는 몫은 안 셈)"""
    pegs = [*(K.hole(h) for h in (*H_B, H_L)), *lid_pegs()]
    holes = slits() + [circ(K.FIT_D / 2, c, 48) for c in (W, *(pegs if walls else ()))] + [circ(PB + 0.12, L, 64), circ(RTI, D, 64)]      # 꼬치로만 붙들 때 그 구멍은 붙드는 자리가 됨
    wall = LineString(cavity().exterior.coords).intersection(outline().buffer(-0.2))
    sup = [("받침", q) for q in getattr(wall, "geoms", [wall]) if q.length > 1] if walls else [("받침", Point(*p)) for p in pegs]
    return base_plan(), holes, ZH1 - ZH0, sup


def lid_poke(part):
    """살창을 손끝으로 50 N 누를 때(왼쪽 반, 오른쪽 반)"""
    return XP.worst_poke(*lid_args(), zone=cavity().buffer(-1.0).intersection(box(-120, 0, 20, 220) if part == 0 else box(20, 0, 120, 220)))


HT = 11.0                                             # 덮개를 비트는 셈의 처음 칸 크기


def lid_tube():
    """덮개에 걸리는 여섯 짐을 같은 칸에서 한꺼번에 풂: 0~3 손잡이 끝을 옆으로 50 N 밀 때(통이 덮개를 비틂. 45도씩), 4 손잡이를 앞으로 50 N 당길 때(크랭크가 덮개를 앞으로 밂), 5 실을 앞으로 50 N 당길 때(도르래가 덮개의 팔을 앞으로 밂). 도르래 꼬치가 붙드는 몫은 모두 안 셈"""
    ring, cases = circ(RTO + 1.5, D, 96).difference(circ(RTI, D, 96)), []
    for a in (0.0, 45.0, 90.0, 135.0):
        half = [ring.intersection(Polygon([D, *(pol(40.0, a + s * 90 + t, D) for t in np.linspace(-90, 90, 13))])) for s in (1, -1)]
        q = [abs((g.centroid.x - D[0]) * math.cos((a + 90) * DEG) + (g.centroid.y - D[1]) * math.sin((a + 90) * DEG)) for g in half]
        F = X.HOLD * (ZK - (ZH0 + ZH1) / 2) / sum(q)
        cases.append([(half[0], F), (half[1], -F)])
    o, holes, t, sup = lid_args(False)
    arm = circ(5.0, LUG, 48).difference(circ(K.FIT_D / 2, LUG, 48))
    return XP._family(XP.Plan(o, holes, t, [v for v in sup if v[1].distance(Point(*LUG)) > 1.0], h=HT), [*cases, [(ring, -X.HOLD)], [(arm, -X.HOLD)]], XP.LEVELS, (), XP.LIM_P, False)


# ═════════════════ 부러지지 않는가 ═════════════════
DEPTH = 3.4                                           # 떨어지는 이가 팔레트에 닿을 때 끝에서 떨어진 길이의 아래쪽 mm(물림 검사에서 나온 값이 이보다 큰지 봄)


def twist(g, T):
    """단면 g(벽 4겹만)를 비트는 돌림힘 T 의 응력(폰 미제스)"""
    return math.sqrt(3) * T / (2 * g.buffer(-X.WALL / 2).area * X.WALL)


def tip_at(s):
    """팔레트 끝의 가운데와, 레버가 그쪽으로 더 젖혀질 때 끝이 나아가는 쪽(레버 틀)"""
    a, r = (TA + OV, RHO_A - PE / 2) if s > 0 else (TB - OV, RHO_B + PE / 2)
    return pol(r, a), (-s * math.sin(a * DEG), s * math.cos(a * DEG))


def fe_lever(k):
    """앞에서 본 레버(평면. 막힌 때는 축 구멍을 붙들지 않고 기둥이 미는 힘과 평형): 0 핀이 홈의 벽을 밀고 위 팔레트가 이끝에 막힘, 1 핀이 반대 벽을 밀고 아래 팔레트가 막힘, 2 반대쪽에 끼워 핀이 홈 바깥을 밀고 아래 팔이 멈춤 핀에 눌림, 3 그 반대(꼬리가 눌림), 4 이가 위 팔레트를 칠 때와 실을 당길 때, 5 아래 팔레트"""
    t, F = tip_jam()
    x, B_ = LO - R_PIN, blow()
    hub = lambda x_, y_: np.where(np.hypot(x_, y_) < RH - 1.0, ZL1 - ZP_B, ZL1 - ZL0)      # 통이 있는 데는 통 높이까지  # noqa: E731
    g = lever_plan().difference(circ(BB))
    if k < 4:                                         # 기둥은 구멍 벽을 밀 뿐 돌림힘을 못 받으므로 두 짐의 돌림힘이 서로 맞고, 남는 힘을 구멍 벽이 받음
        if k < 2:
            s = 1 if k == 0 else -1
            a, m, e, r2 = (x, s * (RP + WC)), (0.0, s * t / x), tip_at(s)[0], 1.6
            u = -np.array(tip_at(s)[1])
        else:
            N, T, c, n, s0 = wrong_side()
            s = 1 if k == 2 else -1
            q = s * s0
            a, m = rot(Point(c[0], q * c[1]), -s * LB).coords[0], tuple(N * v for v in rot(Point(n[0], q * n[1]), -s * LB).coords[0])
            pin = pol(XB, PIN_A - s * LB)             # 레버 틀에서 본 멈춤 핀
            e, r2 = shapely.ops.nearest_points(lever_plan(), Point(*pin))[0].coords[0], 2.0
            u = np.array(e) - np.array(pin)
            u = u / np.hypot(*u)
        f = -(a[0] * m[1] - a[1] * m[0]) / (e[0] * u[1] - e[1] * u[0])
        return X.plane_fe(g, [("edge", tuple(a), m, 1.5), ("edge", tuple(e), (f * u[0], f * u[1]), r2), ("bore", (0.0, 0.0), (-m[0] - f * u[0], -m[1] - f * u[1]), BB)], [], hub, near=1.0, cells=900)
    s = 1 if k == 4 else -1
    r, a = (RHO_A, TA + OV - DEPTH / RHO_A / DEG) if s > 0 else (RHO_B, TB - OV + DEPTH / RHO_B / DEG)
    u = pol(1.0, a)
    return X.plane_fe(lever_plan(), [("edge", pol(r, a), (0.0 - s * B_ * u[0], 0.0 - s * B_ * u[1]), 1.6)], [(circ(BB + 1.0), 1, 1)], ZL1 - ZL0, near=1.0, cells=1800)


def fe_pal(s):
    """레버의 판에서 뒤로 뻗은 팔레트를 이가 옆으로 칠 때(판 셈: 가로는 끝에서부터의 원호 길이, 세로는 판에서 뒤로 뻗은 길이. 뿌리만 붙듦. 층을 떼는 쪽). 두께는 끝에서 뒤로 가며 바뀌는 그대로 1 mm 토막의 얇은 쪽"""
    rr = RHO_A if s > 0 else RHO_B
    n, h = (2 * OV + LB + 0.9) * DEG * rr, ZL0 - ZP_B
    th = lambda u: PE + (PW - PE) * min(max(u / PT, 0.0), 1.0) - 1.8 * min(max((u - n) / 6.0 + 1.0, 0.0), 1.0)      # noqa: E731
    cut = np.linspace(0.0, n, int(n) + 1)
    thick = [(None, th(0.0))] + [(box(a, y0, b, y1), min(th(a), th(b)) + f) for a, b in zip(cut[:-1], cut[1:]) for y0, y1, f in ((PAL_F, h + 0.01, 0.0), (-0.01, PAL_F, PAL_F))]
    v = ZL0 - ZW1
    return XP.plate_fe(box(0, 0, n, h), [], thick, [("고정", LineString([(0, 0), (n, 0)]))], [(box(DEPTH - 0.8, v, DEPTH + 0.8, h - 0.1), blow())], lim=X.LIM_X, ban=[box(DEPTH - 1.5, v - 0.7, DEPTH + 1.5, h + 1)])


def fe_tooth(way):
    """바퀴의 이 하나(창의 가운데에 있는 가장 약한 이). way 0: 떨어진 이가 팔레트를 치는 힘의 1.5배(뒤쪽으로), 1·빼기 1: 팔레트 끝이 이끝을 가운데 쪽으로 누르고 실을 50 N 으로 당긴 바퀴를 막아 옆으로도 밀 때"""
    a = 90.0
    g = wheel_plan().intersection(Polygon([(0, 0), *(pol(120.0, q) for q in np.linspace(a - 45, a + 45, 21))])).difference(circ(WIN1 + 0.2))
    ends = [(LineString([pol(38.0, q), pol(54.0, q)]).buffer(2.5), 1, 1) for q in (a - 43, a + 43)]
    p = [("edge", (0.0, R), (way * T_S / R, -tip_jam()[1]), 0.9)] if way else [("edge", pol(RT, 90 - RHO_T / R / DEG), (-blow(), 0.0), 0.9)]
    return X.plane_fe(big(g), p, ends, ZW1 - ZW0, near=2.0, cells=1500 if way else 3000)


def fe_spoke(k):
    """바퀴 살: 떨어진 이가 치는 힘의 1.5배가 이끝을 옆으로 밀고 실이 감긴 통이 버틸 때(평면). 살에 대한 이의 자리는 이 넷 가운데 하나씩"""
    a = 90 + PIT * k
    p, F, t = shapely.ops.nearest_points(wheel_plan().exterior, Point(*pol(RT - 12.0, a - 9.0)))[0].coords[0], blow() * RT / (RT - 12.0), pol(1.0, a + 90)      # 이끝에서 조금 안쪽을 같은 돌림힘으로
    return X.plane_fe(wheel_plan().simplify(0.05), [("edge", p, (F * t[0], F * t[1]), 2.0)], [(circ(R_S - 0.2).difference(circ(K.TURN_D / 2, n=64)), 1, 1)], ZW1 - ZW0, near=4.0, cells=600 if k == 0 else 1000, ban=[circ(17.0, p)])      # 이는 fe_tooth 가 따로 봄


def fe_lobe(way):
    """크랭크의 핀과 살(평면): 가장 세게 막힌 때의 핀 힘"""
    N = max(wrong_side()[0], tip_jam()[0] / (LO - R_PIN))
    s = stub_plan(0.15)
    return X.plane_fe(lobe().difference(unary_union([s, key_plan(0.15)])), [("edge", (-R_PIN, way * RP), (0.0, -way * N), 1.2)], [(s.buffer(1.2), 1, 1)], ZL1 - ZC0, near=0.6, cells=700)


def fe_fin(way):
    """충격 팔레트(평면, 자루 둘레를 붙듦): 1 이가 뒤에서 칠 때, 빼기 1 바퀴를 붙들고 손잡이를 50 N 으로 돌려 앞면이 이를 밀 때"""
    a = AL + SEP - ALO - PSC + 180.0                  # cfin 의 반지름 선의 쪽
    f = lambda x, y: tuple(rot(Point(x, y), a).coords[0])                     # noqa: E731
    F = blow() if way > 0 else T_K / (RC - 1.0)
    n = rot(Point(0.0, way * 1.0), a).coords[0]
    q = Point(*f(RC - 1.6, -2.6)) if way > 0 else Point(*f(RC - 1.0, 1.0))
    p = shapely.ops.nearest_points(cfin().difference(circ(RCD + 0.5)), q)[0].coords[0]
    return X.plane_fe(cfin(), [("edge", p, (F * n[0], F * n[1]), 0.8)], [(circ(STUB), 1, 1)], ZC0 - ZD0, near=0.8, cells=1200)


def fe_key(way):
    """크랭크의 홈 옆을 원판의 네모 턱이 밀 때(평면, 자루 구멍 둘레를 붙듦)"""
    x = sum(KEY) / 2
    return X.plane_fe(lobe().difference(unary_union([stub_plan(0.15), key_plan(0.15)])), [("edge", (x, way * (KEY_W + 0.15)), (0.0, way * T_K / x), 1.5)], [(stub_plan(0.15).buffer(1.2), 1, 1)], KEY_H, near=0.6, cells=700)


def fe_posts():
    """세운 기둥들(속이 무른 모델까지): 덮개의 통, 멈춤 핀, 레버의 기둥"""
    N, T, *_ = wrong_side()
    u = np.linspace(0.03, math.pi / 2, 10)
    prof = [(RTO + RF, ZH1)] + [(RTO + RF - RF * math.sin(a), ZH1 + RF - RF * math.cos(a)) for a in u] + [(RTO, ZT1)]
    tube = X.post_fe(prof, [(ZH0, RTI), (ZT1, RTI)], ZH1, ZH0, lambda z: X.HOLD * (ZK - ZH0 - 1.5) / (ZT1 - ZH0 - 1.5) * np.maximum(ZT1 - np.asarray(z), 0.0), {"덮개의 통 뿌리(손잡이를 옆으로)": (ZH1, ZH1 + 6), "덮개의 통": (ZH1 + 6, ZT1 - 1)}, pull=X.HOLD)
    v = np.linspace(0.05, math.pi / 2, 10)
    prof = [(RB + 3.5, ZB)] + [(RB + 3.5 - 3.5 * math.sin(a), ZB + 3.5 - 3.5 * math.cos(a)) for a in v] + [(RB, ZH0 - 0.4)]
    P = T / XB
    bank = X.post_fe(prof, [(0.0, K.FIT_D / 2), (ZH0 - 0.4, K.FIT_D / 2)], ZB, 0.0, lambda z: P * np.maximum((ZL0 + ZL1) / 2 - np.asarray(z), 0.0), {"멈춤 핀(잘못 끼워 레버가 눌릴 때. 속의 꼬치가 돕는 몫은 안 셈)": (ZB, ZB + 5)})
    return {**tube, **bank}


def fe_arm():
    """받침의 팔: 실 기둥의 바깥 끝을 앞으로 50 N 당길 때(공통 판 셈). 왼쪽 벽이 두꺼운 살로 이어진 자리와 가까운 꼬치만 붙듦(실 기둥 꼬치가 돕는 몫은 안 셈)"""
    g = base_plan().intersection(box(-200, 90, -45, 200))
    w = outline().difference(cavity()).buffer(-0.05)
    pegs = [("받침", Point(*K.hole(h))) for h in H_B if K.hole(h)[0] < -45 and K.hole(h)[1] > 90]
    return XP.plate_fe(big(g), [], [(None, ZB), (arm_pad(), ZB_A), (big(w.intersection(box(-200, 92, -47, 200))).simplify(0.6), ZH0)], [*pegs, ("받침", LineString([(-46, 95), (-46, 170)]))], [((LUG[0] - LUG_RO + 1.0, LUG[1]), X.HOLD, 2.0)])


def shaft_rows():
    """핀 축: 손잡이 앞 끝 둘레를 옆으로 50 N 밀면 굽힘과 비틀림이 함께 걸림(핀이 막힌 때). 높이 0.1 mm 마다 그 높이의 단면으로 둘을 합침"""
    low, r, best = ZT1 + 0.8, K.FIT_D / 2, {}         # 손잡이가 축을 엇갈려 누르는 두 높이는 low 와 ZE
    H_, Fa = X.HOLD, X.HOLD * (ZK - low) / (ZE - low)      # 축을 옆으로 자르려는 힘도 더함
    for z in np.arange(ZT1, ZE, 0.1):
        M, u = X.HOLD * (ZK - z) if z < low else Fa * (ZE - z), z - ZX
        w = max(math.sqrt(max(r * r - u * u, 0.0)), 2 * r / math.sqrt(2) - u if u > r / math.sqrt(2) else 0.0)      # 뾰족한 구멍의 그 높이 반폭
        cut = w > 0 and XCH - w < RS
        g = circ(RS).difference(box(-20, XCH - w, 20, 20)) if cut else circ(RS)
        a, t = (1.5 if cut else 1.2) * M / X.zmod_worst(X.shell(g.difference(circ(BORE_K)))), (1.3 if cut else 1.0) * twist(g, T_K)
        k = "축에서 손잡이 꼬치가 지나는 자리" if cut else "축이 통에서 나오는 자리"
        q, ph = (1.3 if cut else 1.0) * math.sqrt(3) * 2 * (H_ if z < low else Fa) / X.shell(g.difference(circ(BORE_K))).area, np.linspace(0, math.pi / 2, 46)      # 옆 힘의 전단은 굽힘이 0 인 옆구리에서 가장 셈: 둘레를 돌며 가장 센 자리
        best[k] = max(best.get(k, 0.0), float(np.hypot(a * np.sin(ph), t + q * np.cos(ph)).max()))
    return [(f"크랭크의 {k}(손잡이를 옆으로 밀 때의 굽힘과 비틀림을 합침)", v, X.LIM_X) for k, v in best.items()]


def stress_rows():
    H, d = X.HOLD, K.SKEWER_D
    N, T, *_ = wrong_side()
    tj, F = tip_jam()
    B_ = blow()
    F_PIN = max(N, tj / (LO - R_PIN))
    out = []
    a, b = (ZL0 + ZL1) / 2 - ZP_B, ZH0 + 3.0 - (ZL0 + ZL1) / 2      # 레버의 판에서 받침 쪽, 덮개 쪽 버팀까지
    P = max(N + T / XB, F + tj / (LO - R_PIN), B_)
    out.append(("레버가 흔들리는 기둥(가장 세게 막힌 때, 받침과 덮개가 양쪽에서 붙듦)", X.post_stress(P * a * b / (a + b), PB), X.LIM_X))
    c0, c1 = (ZW0 + ZW1) / 2 - HUB_Z + 1.0, ZH0 + 1.0 - (ZW0 + ZW1) / 2
    out.append(("바퀴 꼬치(이끝이 눌리거나 칠 때)", max(math.hypot(F, T_S / R), B_) * c0 * c1 / (c0 + c1) / (math.pi * d ** 3 / 32), X.LIM_SK))
    out.append(("바퀴 꼬치(실을 당길 때)", X.skewer(H, ZH0 - HUB_Z + 2.0, d, "두 끝"), X.LIM_SK))
    ax = circ(RS)
    out += shaft_rows()
    out.append(("크랭크의 목(핀이 밀 때 굽힘과 비틀림)", 1.3 * math.hypot(X.post_stress(F_PIN * (ZH0 + 1.5 - (ZC0 + ZL1) / 2), RS, 0.0, 0.0, 1.0), twist(ax, T_K)), X.LIM_X))
    out.append(("크랭크의 목에서 원판이 끼는 구멍 둘레", math.sqrt(3) * T_K / (2 * circ(RD - 3.0).area * 2.0), X.LIM_X))
    r = T_K / ((RTO + RIB) / 2)
    out.append(("멈춤 턱(손잡이를 끝까지 돌려 밀 때)", 1.5 * r * 1.2 / ((ZT1 - ZH1 - 4.0) * (RTO * RIB_A * DEG) ** 2 / 6), X.LIM_X))
    out.append(("손잡이 꼬치(축과 손잡이가 엇갈려 누름)", X.skewer(T_K / 5.0, 5.0, d, "두 끝"), X.LIM_SK))
    out.append(("원판의 네모 턱 뿌리", 1.5 * T_K / (sum(KEY) / 2) * KEY_H / 2 / X.zmod_axis(X.shell(key_plan())), X.LIM_X))
    out.append(("원판의 기둥(이가 충격 팔레트를 칠 때)", X.post_stress(B_ * ((ZD0 + ZC0) / 2 - ZD0 + 0.4), POST_D), X.LIM_X))
    f = 2 * H * math.sin(wrap() / 2)
    out.append(("도르래 꼬치(실을 당길 때, 받침에서 뻗은 한 끝 붙듦)", f * (Z_CUP - ZB) / (math.pi * d ** 3 / 32), X.LIM_SK))
    out.append(("도르래의 턱(실이 비스듬히 밀 때)", 1.5 * 6 * H * 1.5 / (5.0 * (PUL[5][1] - PUL[3][1]) ** 2), X.LIM_X))
    out.append(("추 통의 실 구멍 위 살", 1.5 * (H / 2) / (2 * CUP_T * (4.0 - 1.3 * math.sqrt(2))), X.LIM_X))
    return out


def pull():
    """받침 꼬치가 뽑히는 힘: 전체가 뒤판에서, 덮개만 받침에서"""
    kn = [(D[0] + KR * math.cos(a), D[1] + KR * math.sin(a), ZK) for a in np.radians(range(0, 360, 45))]
    edge = [(x, y, ZH1) for x, y in list(base_plan().simplify(2.0).exterior.coords)[:-1]]
    foot = base_plan().intersection(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]))
    a = X.anchor_pull(foot, [K.hole(h) for h in (*H_B, *H_S, H_L)], {"손잡이 끝": kn, "덮개의 가장자리": edge, "도르래": [(LUG[0] - LUG_RO, LUG[1], z) for z in (Z_CUP, ZH1)]})
    b = X.anchor_pull(base_plan(), [*(K.hole(h) for h in (*H_B, H_L)), *lid_pegs()], {"덮개만, 손잡이 끝": kn, "덮개만, 도르래": [(LUG[0] - LUG_RO, LUG[1], z) for z in (ZH0, ZH1)]}, z0=ZH0)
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
    a, b, lid, S = [], [], lid_asm(), base_asm()
    for s in (1, -1):
        t = next((float(q) for q in np.arange(140.0, 175.0, 0.25) if X.hit(on_d(knob_local(), s * q), lid) > 1e-2), 199.0)
        a.append((t, X.hit(on_d(knob_local(), s * (t + 1.0)), lid)))
        t = next((float(q) for q in np.arange(10.0, 15.0, 0.05) if X.hit(lever_asm(s * q), S) > 1e-2), 99.0)
        b.append((t, X.hit(lever_asm(s * (t + 0.5)), S)))
    return a, b


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S, M = statics(), movers(0.0)
    f = X.first_stop
    return {"바퀴를 앞으로": f(M["바퀴"], [S["바퀴 앞 통"]]), "바퀴 앞 통을 앞으로": f(S["바퀴 앞 통"], [S["덮개"]]), "바퀴를 뒤로": f(M["바퀴"], [S["받침"]], (0, 0, -1)), "레버를 앞으로": f(M["레버"], [S["덮개"]]), "레버를 뒤로": f(M["레버"], [S["받침"]], (0, 0, -1)),
            "크랭크를 앞으로": f(M["크랭크"], [S["덮개"]]), "크랭크를 뒤로": f(M["크랭크"], [M["원판"]], (0, 0, -1)), "원판을 앞으로": f(M["원판"], [M["크랭크"]]), "원판을 뒤로": f(M["원판"], [S["받침"]], (0, 0, -1)),
            "손잡이를 앞으로": f(M["손잡이"], [M["손잡이 꼬치"]]), "손잡이 꼬치를 앞으로": f(M["손잡이 꼬치"], [M["크랭크"]]), "도르래를 앞으로": f(S["도르래"], [S["덮개"]]), "도르래를 뒤로": f(S["도르래"], [S["받침"]], (0, 0, -1)), "덮개를 위로": f(S["덮개"], [S[f"꼬치 {h}"] for h in H_B], (0, 1, 0))}


def wrong():
    """틀리게 끼울 때 막히는 부피"""
    S, M = statics(), movers(0.0)
    flip = lambda m, c, z: m.translate((-c[0], -c[1], -z)).rotate((0, 180, 0)).translate((c[0], c[1], z))      # noqa: E731
    slim = lambda m: mf.Manifold.batch_boolean([m.translate((0.3 * math.cos(a), 0.3 * math.sin(a), 0.0)) for a in np.linspace(0, 2 * math.pi, 9)[:-1]], mf.OpType.Intersect)      # 둘레로 0.3 홀쭉  # noqa: E731
    push_ = lambda m, other: min(X.hit(m.translate((0.3 * a, 0.3 * b, 0.0)), other) for a, b in DIR9)      # 틈만큼 밀어 가장 덜 막힐 때  # noqa: E731
    least = lambda m, other, A: min(push_(m.rotate((0, 0, a)), other) for a in sorted(A, key=lambda a: X.hit(m.rotate((0, 0, a)), other))[:3])      # 안 밀었을 때 가장 덜 막히는 세 각  # noqa: E731
    q = flip(M["바퀴"], W, (ZP0 + ZW1) / 2)
    out = {"바퀴를 뒤집어": max(0.0, X.hit(q, S["받침"]) + X.hit(q, S["덮개"])) + X.hit(q, M["레버"]) + X.hit(q, S["바퀴 앞 통"]),
           "레버를 뒤집어": X.hit(flip(M["레버"], L, (ZP_B + ZL1) / 2), S["받침"]) + X.hit(flip(M["레버"], L, (ZP_B + ZL1) / 2), S["덮개"])}
    c = crank_local()
    out["크랭크를 틀어"] = least(slim(c), slim(rim_local()), range(20, 341, 20))
    out["원판을 뒤집어"] = push_(slim(flip(M["원판"], D, (ZD0 + ZC0) / 2)), S["받침"])
    out["도르래를 뒤집어"] = push_(slim(flip(S["도르래"], LUG, (PUL[0][1] + PUL[-1][1]) / 2).translate((0, 0, BOSS_Z - PUL[0][1]))), S["덮개"])
    out["손잡이를 틀어"] = least(kpin_local(), slim(crank_local()), range(30, 331, 30))
    return out


def assembly(cur, todo):
    """X.assembly 와 같은 셈(1 mm 씩 옮겨 겹친 부피). 겉 상자를 먼저 셈으로 견줘 멀리 있는 짝은 입체를 옮기지 않음"""
    box6 = lambda m: np.array(m.bounding_box())                                # noqa: E731
    cur, out = [(m, box6(m)) for m in cur], []
    for nm, m, d, far, *more in todo:
        a, v, d = box6(m), 0.0, np.array(d, float)
        path = [float(t) * d for t in np.arange(0.0, far + 0.01, 1.0)]
        if more:
            path += [far * d + float(t) * np.array(more[0], float) for t in np.arange(0.0, more[1] + 0.01, 1.0)]
        for p in path:
            lo, hi = a[:3] + p - 1e-6, a[3:] + p + 1e-6
            near = [o for o, b in cur if (lo <= b[3:]).all() and (b[:3] <= hi).all()]
            if near:
                q = m.translate(tuple(float(x) for x in p))
                v = max(v, *(float((q ^ o).volume()) for o in near))
        out.append((nm, v))
        cur.append((m, a))
    return out


def order():
    """조립 순서대로 끼울 때의 겹침(핀이 레버의 홈에 든 자세)"""
    S, M = statics(), movers(0.25)
    z = (0, 0, 1)
    todo = [("받침", S["받침"], z, 40.0)] + [(f"꼬치 {h}", S[f"꼬치 {h}"], z, 40.0) for h in (*H_B, *H_S)] + [("도르래 꼬치", S["도르래 꼬치"], z, 30.0), ("도르래", S["도르래"], z, 40.0)]
    todo += [("바퀴 꼬치", S["바퀴 꼬치"], z, 40.0), ("원판", M["원판"], z, 40.0), ("바퀴", M["바퀴"], z, 40.0), ("바퀴 앞 통", S["바퀴 앞 통"], z, 40.0), ("레버", M["레버"], z, 40.0), ("크랭크", M["크랭크"], z, 40.0), ("덮개", S["덮개"], z, 60.0)]
    todo += [(f"덮개 꼬치 {i + 1}", S[f"덮개 꼬치 {i + 1}"], z, 40.0) for i in range(len(lid_pegs()))]
    a = (ALO + state(0.25)[0]) * DEG
    todo += [("손잡이", M["손잡이"], z, 40.0), ("손잡이 꼬치", M["손잡이 꼬치"], (math.cos(a), math.sin(a), 0), 40.0), ("추 통", M["추 통"], z, 40.0)]
    return assembly([S["뒤판"]], todo)


def seen():
    """원본에서 보이는 것이 살창 사이로 보이는 몫. 물리는 자리는 일하는 면(잠금면의 가장자리와 거기 얹힌 이끝)으로 처음부터 정함"""
    def grid(g, d=0.8):
        b = g.buffer(-0.2)
        return [(x, y) for x in np.arange(b.bounds[0], b.bounds[2], d) for y in np.arange(b.bounds[1], b.bounds[3], d) if b.contains(Point(x, y))]

    def put(dots, a, c, z):
        n, m = math.cos(a * DEG), math.sin(a * DEG)
        return [np.array([c[0] + n * x - m * y, c[1] + m * x + n * y, z]) for x, y in dots]

    def near(phi, a):
        """바퀴 틀에서 a 쪽에 가장 가까운 이끝의 점들"""
        j = round((a - 90 - phi) / PIT)
        t = 90 + phi + PIT * j
        return [np.array([*pol(r, t + 0.4, W), ZW1 + 0.05]) for r in np.arange(R - 12.0, R - 0.3, 1.0)]

    def bite(s_):
        g = pallet(s_)
        ln = LineString([pol(RHO_A - 1.0 if s_ > 0 else RHO_B + 1.0, t) for t in np.linspace((TA + OV - 1) if s_ > 0 else (TB - OV + 1), (TA - LB) if s_ > 0 else (TB + LB), 14)])
        dots = [q for q in shapely.get_coordinates(ln) if g.buffer(-0.2).contains(Point(*q))]
        return lambda s: put(dots, ALO + state(s)[1], L, ZL1 + 0.05) + near(state(s)[2], AL + s_ * HALF)

    def strike(s):
        b, lam, phi = state(s)
        dots = [q for q in grid(cfin().difference(circ(RCD)), 0.7)]
        return put(dots, ALO + b, D, ZC0 + 0.05) + near(phi, AL + SEP)

    def teeth_(s):
        return [np.array([*pol(r, 90.5 + state(s)[2] + PIT * j, W), ZW1 + 0.05]) for j in range(NT) for r in (62.0, 65.0, 68.0, 71.0)]

    def mark(s):
        P = [np.array([W[0] + x, W[1] - R - CL_W - 2.2, ZH1 + 0.85]) for x in (-1.5, 0.0, 1.5)]
        for j in range(MARKS):
            c = pol(MARK_R, MARK_A + 360 / MARKS * j + state(s)[2], W)
            P += [np.array([*pol(2.0, a, c), ZW1 + 0.05]) for a in range(0, 360, 60)]
        return P
    tip, pin = grid(fork(), 1.2), grid(circ(RP, (-R_PIN, 0.0)))

    def notch_(s):
        b, lam, _ = state(s)
        return put(tip, ALO + lam, L, ZL1 + 0.05) + put(pin, ALO + b, D, ZL1 + 0.05)

    def knob_(s):
        a = ALO + state(s)[0]
        return [np.array([*pol(r_, a + d, D), ZK + 0.05]) for r_ in (6.0, 11.0) for d in range(0, 360, 60)]
    body = grid(lever_plan().difference(circ(BB)), 3.0)
    al = lambda s: [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    b = beat()[0]
    hit_s = [i / 48 for i in range(48) if beat()[3][int(round(i / 48 * (len(b) - 1)))] == 2] or [0.27]      # 이가 충격 팔레트를 미는 동안
    out = X.seen({"위 팔레트가 이를 붙잡는 자리": bite(1), "아래 팔레트가 이를 붙잡는 자리": bite(-1), "바퀴의 이": teeth_, "바퀴의 표시와 바늘": mark, "홈 끝과 핀": notch_, "균형 바퀴(손잡이)": knob_, "레버": lambda s: put(body, ALO + state(s)[1], L, ZL1 + 0.05)}, al, [i / 12 for i in range(12)], EYE)
    two = X.seen({"이가 충격 팔레트를 미는 자리": strike}, al, hit_s, EYE)
    return out, two




# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="314-base.stl", label="받침(벽과 기둥들이 한 몸)", count=1, make=base_make, pose="넓은 바닥을 아래로 놓고 벽과 기둥이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="314-lid.stl", label="살창 덮개(손잡이가 도는 통과 한 몸)", count=1, make=lid_make, pose="넓은 뒷면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="314-wheel.stl", label="탈진 바퀴(실이 감기는 통과 한 몸)", count=1, make=wheel_make, pose="이가 있는 넓은 면을 바닥에 놓고 통이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="314-lever.stl", label="레버(팔레트 둘과 한 몸)", count=1, make=lever_make, pose="넓고 납작한 면을 바닥에 놓고 두 팔레트가 위로 서게 뽑아요(서포트 없이)"),
    dict(file="314-impulse.stl", label="충격 팔레트 원판", count=1, make=rim_make, pose="넓은 면을 바닥에 놓고 네모 턱이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="314-crank.stl", label="핀 축(핀과 안전 원판과 긴 축이 한 몸)", count=1, make=crank_make, pose="핀이 있는 면을 바닥에 놓고 긴 축이 위로 서게 뽑아요(서포트 없이). 가장자리에 붙는 챙을 둘러요"),
    dict(file="314-knob.stl", label="손잡이(균형 바퀴)", count=1, make=knob_make, pose="막힌 앞 끝을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="314-cup.stl", label="추 통", count=1, make=cup_make, pose="막힌 쪽을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="314-pulley.stl", label="도르래(추의 실을 넘겨요)", count=1, make=pulley_make, pose="세워서 뽑아요(서포트 없이)"),
    dict(file="314-sleeve.stl", label="짧은 통(바퀴가 앞으로 못 나오게 막음)", count=1, make=sleeve_make, pose="세워서 뽑아요(서포트 없이). 가장자리에 붙는 챙을 둘러요"),
]
SKEWERS = [
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(받침과 덮개를 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_G, count=len(H_S), use="짧은 받침 꼬치(받침만 뒤판에 붙들어요)", at=list(H_S)),
    dict(len=SK_L, count=1, use="도르래 꼬치(도르래가 이 둘레로 돌고, 덮개도 붙들어요)", at=[H_L]),
    dict(len=SK_W, count=1, use="바퀴 꼬치(탈진 바퀴가 이 둘레로 돌아요)", at=["받침 가운데 구멍"]),
    dict(len=SK_W, count=len(lid_pegs()), use="덮개 꼬치(덮개를 받침에 묶어요)", at=["덮개 구멍"] * len(lid_pegs())),
    dict(len=SK_X, count=1, use="손잡이 꼬치(손잡이를 핀 축에 묶어요)", at=["손잡이 옆 구멍"]),
]
RINGS = {2: 0, 4: 0}
STR1, STR2 = 60, 45                                   # 추의 실, 되감는 실의 길이 cm(매듭 몫까지 넉넉히)
BUY = [("면실(굵기 1 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{STR1} cm 1줄과 {STR2} cm 1줄"), ("추: 100원 동전", f"{COINS}개")]


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L_} mm {c}개" for L_, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()

GUIDE = dict(
    principle="추는 탈진 바퀴를 시곗바늘이 도는 쪽으로 계속 돌리려고 해요. 레버에 달린 두 팔레트가 바퀴의 이를 번갈아 붙잡아요. 팔레트는 이를 막았다가 놓아주는 갈고리예요. "
              "손잡이는 균형 바퀴예요. 균형 바퀴와 함께 도는 핀이 한가운데를 지날 때만 레버 끝의 홈에 들어가서 레버를 젖혀요. "
              "보통의 레버 탈진기(296번)에서는 이가 레버의 팔레트를 밀고, 레버가 균형 바퀴를 밀어요. 여기서는 레버의 두 팔레트가 이를 붙잡기만 해요. 이에 닿는 면이 레버 축을 가운데로 한 둥근 면이라서, 레버가 젖혀지는 동안에도 바퀴는 가만히 있어요. "
              "위 팔레트가 이를 놓으면, 풀린 바퀴의 다른 이가 균형 바퀴에 달린 충격 팔레트를 곧바로 밀어 줘요. 그래서 균형 바퀴는 한 번 갔다 오는 동안 한쪽으로 갈 때만 밀려요. 돌아올 때는 바퀴가 밀지 않고 조금만 가요. "
              "이렇게 이를 조금씩 놓아주는 장치를 탈진기라고 해요. 이가 균형 바퀴를 곧바로 미는 탈진기를 크로노미터 탈진기라고 하는데, 이것은 거기에 레버를 합친 거예요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {STR1} cm 1줄과 {STR2} cm 1줄로 잘라요.",
        f"받침을 뒤판 앞면에 대요. 짧은 팔이 왼쪽 위에 오게 해요. {SK_B} mm 꼬치 {len(H_B)}개를 받침 구멍을 지나 {', '.join(H_B)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요.",
        f"{SK_G} mm 꼬치 {len(H_S)}개를 {', '.join(H_S)} 구멍에 똑같이 꽂아요. 이 꼬치들은 받침 위로 조금 튀어나와요. 왼쪽 위의 팔 끝에는 {SK_L} mm 꼬치 1개를 {H_L} 구멍까지 꽂아요. 그 꼬치에 도르래를 끼워요. 우묵한 쪽이 뒤로, 가는 목이 앞으로 오게 해요. 도르래가 잘 도는지 봐요.",
        f"탈진 바퀴 뒤의 통에는 작은 홈이 두 개 있어요. 실 끝에 매듭을 짓고 홈마다 실을 하나씩 끼워요. 긴 실이 추의 실이에요. 추의 실을 앞에서 볼 때 시곗바늘이 도는 쪽으로 통에 두 바퀴 감아요. 짧은 실은 감지 않아요. 충격 팔레트 원판을 오른쪽 위의 가는 기둥에 끼우고, 옆으로 돋은 이가 왼쪽 아래를 보게 해요. "
        f"받침 가운데 구멍에 {SK_W} mm 꼬치 1개를 꽂고 바퀴를 끼워요. 통이 뒤로 가게 해요. 그 앞에 짧은 통을 끼워요. 추의 실은 왼쪽 위 벽의 홈으로, 짧은 실은 오른쪽 아래 벽의 홈으로 빼요.",
        "레버를 오른쪽 아래의 굵은 기둥에 끼워요. 홈이 있는 끝이 위의 원판 쪽으로 가고, 두 팔레트가 뒤로 가게 해요. 팔레트가 이에 걸려 안 들어가면 바퀴를 조금 돌려요. 핀 축의 홈을 원판의 네모 턱에 맞춰 끼워요. 이때 핀이 레버 끝의 홈에 들어가야 해요.",
        f"덮개를 핀 축과 꼬치들에 맞춰 끝까지 밀어 끼워요. 덮개가 받침 벽에 딱 붙으면 잘된 거예요. 덮개의 남은 구멍 {len(lid_pegs())}곳에 {SK_W} mm 꼬치 {len(lid_pegs())}개를 끝까지 꽂아요.",
        f"손잡이를 핀 축에 씌워요. 손잡이 옆 구멍에 {SK_X} mm 꼬치 1개를 끝까지 꽂아요. 안 들어가면 손잡이를 돌려 구멍을 맞춰요. 손잡이 앞의 작은 홈이 핀이 있는 쪽이에요.",
        f"추 통에 100원 동전을 {COINS}개를 포개어 넣어요. 추의 실을 도르래의 홈 위로 넘겨 왼쪽으로 내리고, 추 통의 두 구멍에 꿰어 묶어요. 추 통이 받침의 왼쪽 팔 바로 아래에 오게 해요. 짧은 실 끝에는 큰 매듭을 지어요.",
        f"손잡이를 잡고 왼쪽과 오른쪽으로 끝까지 천천히 돌려요. 가다가 도중에 되돌리면 이가 걸릴 수 있어요. 걸리면 힘주지 말고 가던 쪽으로 마저 돌려요. 한 번 갔다 오면 바퀴가 이 하나만큼 돌고 추가 {DROP1:.0f} mm쯤 내려가요. 시곗바늘이 도는 반대쪽으로 돌리며 핀이 가운데를 지날 때, 이가 충격 팔레트를 밀어서 손잡이가 살짝 가벼워져요. 덮개 아래쪽의 세모가 바늘이에요. 바퀴에 뚫린 작은 구멍은 이 다섯 개마다 하나씩 있어요. "
        "추가 바닥에 닿으면 손잡이를 이리저리 돌리면서 오른쪽 실을 살살 당겨 다시 감아요. 손잡이를 세게 치지 않아요. 살창 구멍에는 아무것도 넣지 않아요.",
    ],
    ask=["바퀴의 이는 15개예요. 손잡이가 몇 번 갔다 와야 탈진 바퀴가 한 바퀴 돌까요?",
         "손잡이를 양쪽으로 천천히 돌려 보세요. 이가 충격 팔레트를 미는 때는 어느 쪽으로 돌 때인가요? 레버 탈진기(296번)와 견주어 보세요."],
    simplify=[
        "균형 바퀴가 스스로 가지는 않아요. 손으로 돌려요. 진짜 시계에는 균형 바퀴를 되돌려 주는 머리털 스프링이 있고, 이가 충격 팔레트를 밀어 주는 힘으로 계속 흔들려요. 뽑은 플라스틱은 거칠어서, 이가 밀어 주는 힘보다 비벼지며 잃는 힘이 더 커요.",
        "모델(책의 기계를 본뜬 3D 설계)에서는 태엽통이 바퀴를 돌려요. 여기서는 동전을 넣은 추와 실로 돌려요. 왼쪽 위의 도르래는 추의 실을 부드럽게 넘겨 줘요. 오른쪽의 짧은 실은 다시 감을 때 써요.",
        f"바퀴의 이 15개, 두 팔레트가 이를 붙잡는 자리 사이의 각은 모델과 같아요. 레버가 젖혀지는 각은 한쪽 {OR_LB:g}도에서 {abs(lam_pin(B_ENG)):.0f}도쯤으로 늘리고, 핀은 축에서 더 멀리 옮겼어요. 뽑을 때 크기가 조금 달라져도 이를 놓치거나 걸리지 않게 하려는 거예요.",
        f"충격 팔레트가 이 사이로 들어가는 깊이와 자리를 조금 바꾸고, 균형 바퀴의 축을 레버 쪽으로 조금 옮겼어요(바퀴 축에서 본 각 61.5도에서 {SEP:g}도로). 팔레트를 굵게 해도 이와 부딪치지 않게 하려는 거예요.",
        "핀 둘레에 한쪽이 파인 안전 원판을 달았어요. 책 그림의 점선 동그라미 자리예요. 핀이 홈 밖에 있을 때 레버가 흔들려도 반대쪽으로 넘어가지 못하게 막아요.",
        "모델의 레버는 초승달 모양 틀이에요. 여기서는 굵은 두 팔과 짧은 꼬리로 바꿨어요. 멈춤 핀 두 개는 하나로 합쳐서 팔과 꼬리 사이에 세웠어요. 레버가 어느 쪽으로 젖혀져도 이 핀 하나가 막아요.",
        f"균형 바퀴는 모델에서 {OR_AMP:.0f}도씩 돌지만, 여기서는 {B_MAX:.0f}도쯤에서 멈춰요. 한 바퀴를 넘게 돌면 핀이 레버의 바깥쪽을 치기 때문이에요. 큰 균형 바퀴 대신 지름 {2 * KR:g} mm 손잡이를 덮개 앞에 두었어요. 큰 바퀴는 레버와 충격 팔레트를 가려요.",
        "앞에 살창 덮개를 씌웠어요. 이와 팔레트 사이에 손가락이 끼이지 않게 하려는 거예요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         f"추를 끝까지 감으면 손잡이를 {N_TOOTH}번쯤 갔다 오게 할 수 있어요. 바퀴가 안 돌면 바퀴와 레버가 가볍게 도는지 먼저 봐요. 그다음 이끝과 팔레트의 거친 데를 사포로 살살 문질러요. 기름은 바르지 않아요. "
         "추 통과 실을 손으로 세게 당기지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def small():
    b, lam, phi, who = beat()
    ph = {}
    for k in (0, 1):                                  # 저마다의 팔레트가 붙잡고 있을 때의 바퀴 각
        ph[k] = float(np.median(phi[who == k]))
    push = b[np.nonzero(who == 2)[0]]
    return dict(ratio={(m, e): drive_ratio(m, e) for m in (0.2, 0.5, 0.77) for e in (0.0, 0.3)}, knob=knob_rows(), stress=stress_rows(), pull=pull(), fall=self_run(), posts=fe_posts(), hold=ph, push=(float(push[0]), float(push[-1])), arm=heavy("레버"))


def solid_():
    return dict(limits=limits(), stops=stops(), wrong=wrong(), fing=finger(), order=order())


def land_(depth=DEPTH):
    return landing(depth)


JOBS = [*(f"fe_lever({k})" for k in range(6)), "fe_pal(1)", "fe_pal(-1)", "fe_tooth(0)", "fe_tooth(1)", "fe_tooth(-1)", "fe_lobe(1)", "fe_fin(1)", "fe_fin(-1)", "fe_key(1)", "fe_spoke(0)", "fe_spoke(1)", "fe_arm()", "lid_poke(0)", "lid_poke(1)", "lid_tube()", "cage()", "openings()", "small()", "solid_()", "over(0)", "over(1)", "over(2)", "seen()", "land_()",
        *(f"pair_run({k})" for k in range(5)), *(f"mesh_run({k})" for k in range(9)), *(f"mesh_run({k}, 1)" for k in (0, 1, 8)), *X.pinch_jobs("nip()", 2)]
GROUPS = [("fe_lever(0)", "fe_lever(1)", "fe_lever(2)"), ("fe_lever(3)", "fe_lever(4)", "fe_lever(5)", "fe_pal(1)", "fe_pal(-1)"), ("fe_tooth(0)", "fe_tooth(1)", "fe_tooth(-1)", "fe_arm()", "fe_key(1)"), ("fe_lobe(1)", "fe_fin(1)", "fe_fin(-1)"), ("fe_spoke(0)", "fe_spoke(1)"), 
          tuple(f"pair_run({k})" for k in range(5)), tuple(f"mesh_run({k})" for k in range(5)), tuple(f"mesh_run({k})" for k in range(5, 9)), tuple(f"mesh_run({k}, 1)" for k in (0, 1, 8)), ("over(0)", "over(1)", "over(2)"), ("openings()", "seen()", "land_()"), ("small()",)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=GROUPS)
    s, d = J["small()"], J["solid_()"]
    bb = [statics()[k].bounding_box() for k in ("받침", "덮개")]
    cx, pegs = cup_x(), [*H_B, *H_S, H_L]
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침과 추 통이 뒤판 폭 안", all(K.name_of(*K.hole(h)) == h for h in pegs) and min(q[0] for q in bb) >= K.BOARD_X[0] and max(q[3] for q in bb) <= K.BOARD_X[1] and cx - CUP_W / 2 > K.BOARD_X[0] and Z_CUP - CUP_D / 2 > 1.0,
             f"바퀴 축 ({W[0]:g}, {W[1]:g}), 레버 축 ({L[0]:.1f}, {L[1]:.1f}), 균형 바퀴 축 ({D[0]:.1f}, {D[1]:.1f}). 받침 꼬치 {'·'.join(H_B)}, 짧은 꼬치 {'·'.join(H_S)}, 도르래 {H_L}. 받침은 뒤판보다 {bb[0][4] - K.BOARD_Y[1]:.1f} mm 위로 나옴. 추 통의 왼쪽 끝 {cx - CUP_W / 2:.1f}(뒤판 끝 {K.BOARD_X[0]:g}), 추 통과 뒤판 사이 {Z_CUP - CUP_D / 2:.1f} mm")
    M = [(ERR[k], *q) for k in range(9) for q in J[f"mesh_run({k})"]]
    val = [q[3] for q in M if not q[2]]
    bad = [q for q in M if q[2] or abs(q[3]["adv"] + PIT) > 0.05 or sorted(c[:2] for c in q[3]["chain"]) != [(0, 2), (1, 0), (2, 1)]]
    dr = {c: [x[2] for v in val for x in v["chain"] if x[:2] == c] for c in ((0, 2), (2, 1), (1, 0))}
    lam_ = [abs(x[3]) for v in val for x in v["chain"] if x[1] < 2]
    say = lambda c: f"{min(dr[c]):.1f}~{max(dr[c]):.1f}도"                     # noqa: E731
    rows.add("요점: 한 번 갔다 오면 바퀴가 꼭 이 하나(24도)만 가고, 그 사이에 충격 팔레트를 꼭 한 번 곧바로 밂. 걸리거나 풀려 달아나지 않음", not bad and bool(val), f"이·레버·균형 바퀴가 둘레로 저마다 따로 0.3 mm 통통하거나 홀쭉한 아홉 짝, 레버 축과 바퀴 축 사이가 {OFF_W:g} mm, 균형 바퀴 축이 {OFF_D:g} mm 까지 여러 쪽으로 밀리고 레버가 핀에 밀릴 때만 움직이거나 늘 가운데로 떠밀리거나 제 무게로 늘 왼쪽으로 떠밀릴 때 모두 {len(M)}가지를 윤곽끼리 밀어 풂. 위 팔레트에서 풀려 충격 팔레트에 닿기까지 {say((0, 2))}, 충격 팔레트를 떠나 아래 팔레트에 걸리기까지 {say((2, 1))}, 아래 팔레트에서 풀려 위 팔레트에 걸리기까지 {say((1, 0))}. 충격 팔레트를 미는 동안 바퀴가 {min(v['push'] for v in val):.1f}~{max(v['push'] for v in val):.1f}도 감. 이뿌리에는 안 닿음" + (f". 틀린 것 {[(q[0], q[1], q[2]) for q in bad][:4]}" if bad else ""))
    h = s["hold"]
    fwd = (h[0] - h[1]) % PIT
    rows.add("요점: 충격 쪽에서 16도, 다른 쪽에서 8도(원본과 같은 나눔)", abs(fwd - STEP_A) < 0.3, f"그린 대로일 때 위 팔레트에서 아래 팔레트로 넘어가며 {fwd:.2f}도, 아래에서 위로 {PIT - fwd:.2f}도. 균형 바퀴가 시곗바늘 반대쪽으로 {s['push'][0]:.0f}도에서 {s['push'][1]:.0f}도까지 가는 동안에만 이가 충격 팔레트를 밂")
    lock, creep = max(v["lock"] for v in val), max(v["creep"] for v in val)
    rows.add("요점: 두 팔레트는 이를 붙잡기만 함(레버가 젖혀지는 동안 바퀴가 0.5도 안쪽으로만 움직임)", lock <= 0.5, f"잠금면은 레버 축을 가운데로 한 원호(반지름 {RHO_A:.1f}와 {RHO_B:.1f} mm)라 이가 레버를 밀지도 끌지도 않음. 위 {len(M)}가지에서 레버가 멈춤 쪽에서 가운데까지 젖혀지는 동안 바퀴가 움직인 각은 많아야 {lock:.2f}도. 그 뒤 팔레트 끝의 둥근 모서리(반지름 {P_RND:g} mm)를 넘어 풀릴 때까지 더하면 많아야 {creep:.2f}도(이때는 이미 놓아주는 중). 거꾸로 밀리는 각은 많아야 {max(v['back'] for v in val):.2f}도")
    P = [(ERR[k], *q) for k in range(5) for q in J[f"pair_run({k})"]]
    jam = [q for q in P if q[2]]
    hold = min(q[4] for q in P)
    in_ = min(q[5] for q in P if q[1].endswith("그대로"))
    rows.add("요점: 핀이 가운데에서만 홈에 들고, 떠난 동안 레버가 반대쪽으로 넘어가지 않음(안전 원판)", not jam and hold > OV + 1.0, f"핀이 홈 안에 있는 각은 한쪽 {B_ENG:.1f}도, 도는 각은 {B_MAX:.0f}도쯤. 레버와 핀 축이 둘레로 저마다 0.3 mm 통통하거나 홀쭉한 다섯 짝, 축이 아홉 쪽으로 {OFF_D:g} mm 까지 밀림, 레버가 끌리거나 그대로이거나 가운데로·왼쪽으로·오른쪽으로 떠밀릴 때 모두 {len(P)}가지로 끝에서 끝까지 돌림: 낀 것 {len(jam)}가지. 핀이 떠난 동안 레버를 가운데 쪽으로 끝까지 떠밀어도 같은 쪽에 {hold:.1f}도 남음(이는 가운데를 지나 {min(lam_) if lam_ else 0:.1f}도 넘게 가야 풀림)" + (f". {jam[:3]}" if jam else ""))
    rows.add("핀이 레버를 젖히는 동안 멈춤 핀에 막히지 않음(정상 동작에 굳은 멈춤이 없음)", in_ > 0.3, f"핀이 저 혼자 레버를 미는 가장 큰 각은 멈춤 핀에 닿는 각보다 적어도 {in_:.2f}도 작음. 손잡이는 {d['limits'][0][0][0]:.0f}도쯤에서 덮개의 통에 있는 턱에 닿아 멈추고 그 힘은 핀으로 안 감")
    g, c_, _ = s["arm"]
    rows.add("레버를 붙드는 것은 안전 원판(판가름)", hold > OV + 1.0, f"닿는 면이 원호라 296번처럼 이가 레버를 당겨 붙들지 않음. 레버의 무게 중심이 축에서 {math.hypot(*c_[:2]):.1f} mm 비켜나 제 무게가 많아야 {g * math.hypot(*c_[:2]):.1f} 뉴턴 mm 로 돌리려 함. 마찰로 안 멎고 끝까지 돌아가도 안전 원판이 막는 자리가 위의 {hold:.1f}도이고, 거기서도 이가 안 풀림")
    B_ = [(ERR[k], *q) for k in (0, 1, 8) for q in J[f"mesh_run({k}, 1)"]]
    badb = [q for q in B_ if q[2] or abs(q[3]["adv"] - PIT) > 0.05]
    rows.add("되감기: 손잡이를 돌리며 되감는 실을 당기면 한 번에 이 하나씩 거꾸로 돎", not badb, f"그린 대로와 모두 0.3 통통할 때와 모두 0.3 홀쭉할 때의 {len(B_)}가지에서 " + ("모두 24도씩 되돌아감" if not badb else f"틀린 것 {[(q[0], q[1], q[2]) for q in badb][:4]}"))
    deep = (min(lam_) + OV) * DEG * RHO_A if lam_ else 0.0
    n_, miss, no, low, top = J["land_()"]
    rows.add("떨어지는 이가 팔레트에 꼭 걸림(시간 흉내에서 놓침 0)", miss == 0 and no == 0 and deep >= DEPTH and max(dr[(2, 1)] + dr[(1, 0)]) <= DROP_A, f"이가 풀릴 때 받는 팔레트는 이의 길 속에 적어도 {deep:.2f} mm 들어와 있음(셈에는 {DEPTH:g}). 마찰 0.1~0.77, 닿는 굳기 50~8000 뉴턴/밀리미터, 되튐 넉넉히, 동전 하나 더, 떨어지는 각 {DROP_A:g}도까지, 레버가 빠지는 쪽으로 움직이던 때까지 {n_}가지: 놓친 것 {miss}, 안 걸린 것 {no}, 가장 얕아졌을 때 {low:.2f} mm")
    rt = s["ratio"]
    rows.add("추가 바퀴를 돌리는 힘이 막는 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", all(rt[0.5, e] >= 5.0 and rt[0.77, e] >= 1.1 for e in (0.0, 0.3)), f"추 {weight() / G9:.0f} g(동전 {COINS}개), 도르래가 꼬치 둘레로 비벼지며 잃는 힘까지 셈(실은 도르래에 {math.degrees(wrap()):.0f}도 감김): " + ", ".join(f"마찰 {m:g} 에서 {rt[m, 0.0]:.2f}배(감개가 0.3 작고 구멍이 0.3 클 때 {rt[m, 0.3]:.2f}배)" for m in (0.2, 0.5, 0.77)))
    ru = s["fall"]
    rows.add("균형 바퀴가 스스로 가지 않고 손으로 돌리는 까닭(판가름)", ru[0.5][0] < ru[0.5][1], "한 번 갔다 오는 동안 이가 충격 팔레트를 밀어 주는 일과 균형 바퀴 축에서 비벼지며 잃는 일(뉴턴 mm): " + ", ".join(f"마찰 {m:g} 에서 {a:.2f} 대 {c:.2f}" for m, (a, c) in ru.items()) + ". 잃는 일이 더 크므로 스스로 가는 것으로 만들지 않음")
    e = weight(1) * (CUP_TOP - K.BASE_TOP)
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래, 바닥까지 이 {N_TOOTH}개", math.sqrt(20.0 * e) < X.PINCH_LIM and N_TOOTH >= 12, f"동전이 하나 더 들고 실이 끊겨 가장 높은 자리에서 {CUP_TOP - K.BASE_TOP:g} mm 를 그냥 떨어질 때의 에너지 {e:.1f} 밀리줄, 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e):.1f} 뉴턴. 이 하나에 {DROP1:.2f} mm 내려감")
    lk, nd = s["knob"]
    rows.add(*X.lock_row(lk))
    rows.add(*X.hand_row(nd))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]))
    c, (o1, o2) = J["cage()"], J["openings()"]
    rows.add("바퀴·레버·팔레트·핀에는 손가락이 아예 안 닿음(살창 덮개 속)", c[0] == 0 and c[1] == 0 and c[2] > 0 and max(o1, o2) + 0.6 < 7.5,
             f"입체에서 바로 잰 살창 구멍의 가장 큰 내접원 {o1:.2f} mm, 실이 나오는 홈의 폭 {o2:.2f} mm 라 폭 전체가 0.6 넓게 뽑혀도 7.5 아래. 살창을 벽마다 0.3 넓힌 입체를 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락(지름 7.5)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 덮개 안 {c[1]}칸, 거기서 닿는 바퀴·레버·원판·핀 {c[0]}칸(한 왕복의 다섯 자세). 끼임 셈에서 덮개 속 부품은 이 까닭으로 뺌")
    kn, E_ = knock()
    rows.add("떨어진 이가 치는 힘을 넉넉히 잡음", max(max(v) for v in dr.values()) <= DROP_A, f"물림에서 나온 가장 큰 떨어지는 각 {max(max(v) for v in dr.values()):.1f}도, 셈에 쓴 각 {DROP_A:g}도(일 {E_:.2f} 뉴턴 mm). 동전 하나 더, 마찰로 잃는 일은 안 뺌, 무거운 바퀴 테가 이를 바로 밀고 통과 추는 살을 거쳐 미는 두 덩이로(이와 살의 휨은 유한 요소) 닿는 굳기 " + ", ".join(f"{k:g} 뉴턴/밀리미터에 {v:.0f}" for k, v in kn.items()) + f" 뉴턴. 두 팔레트와 충격 팔레트와 이는 {blow():.0f} 뉴턴(1.5배)으로 셈")
    lev = ("핀이 벽을 밀고 위 팔레트 끝이 이끝에 막힘", "핀이 반대 벽을 밀고 아래 팔레트 끝이 막힘", "반대쪽에 끼워 아래 팔이 멈춤 핀에 눌림", "반대쪽에 끼워 꼬리가 멈춤 핀에 눌림", "이가 위 팔레트를 칠 때", "이가 아래 팔레트를 칠 때")
    fe = [*((f"레버({v})", J[f"fe_lever({k})"]) for k, v in enumerate(lev)), ("위 팔레트의 뿌리(이가 칠 때 층을 떼는 쪽)", J["fe_pal(1)"]), ("아래 팔레트의 뿌리(이가 칠 때 층을 떼는 쪽)", J["fe_pal(-1)"]),
          ("바퀴의 이(떨어져 칠 때)", J["fe_tooth(0)"]), ("바퀴의 이(팔레트가 누르고 추를 당길 때)", J["fe_tooth(1)"]), ("바퀴의 이(팔레트가 누르고 되감는 실을 당길 때)", J["fe_tooth(-1)"]), *((f"바퀴의 살(떨어진 이가 칠 때, 살에 가까운 이 {k + 1})", J[f"fe_spoke({k})"]) for k in range(2)),
          ("충격 핀과 받치는 살(두 쪽이 맞꼴)", J["fe_lobe(1)"]), ("충격 팔레트(이가 칠 때)", J["fe_fin(1)"]), ("충격 팔레트(손잡이로 이를 밀 때)", J["fe_fin(-1)"]), ("핀 축의 홈(원판의 네모 턱이 밀 때, 두 쪽이 맞꼴)", J["fe_key(1)"]), ("받침의 팔(끝을 앞으로 당길 때)", J["fe_arm()"]),
          ("덮개의 살창을 손끝으로 누를 때(왼쪽)", J["lid_poke(0)"]), ("덮개의 살창을 손끝으로 누를 때(오른쪽)", J["lid_poke(1)"]), ("덮개를 통이 비틀 때(손잡이를 옆으로 네 쪽), 핀 축이 안에서 밀 때, 도르래가 팔을 앞으로 밀 때(여섯 짐 가운데 가장 나쁜 것)", J["lid_tube()"]), *s["posts"].items()]
    ws, tj = wrong_side(), tip_jam()
    rows.stress([*s["stress"], *fe], note=f"손잡이 둘레를 50 뉴턴으로 돌리는 돌림힘 {T_K:.0f} 뉴턴 mm 가 가는 길을 굳게 막힌 자세마다 지레 비로 셈: 팔레트 끝이 이끝에 막히면 레버에 {tj[0]:.0f} 뉴턴 mm, 이끝에 {tj[1]:.0f} 뉴턴. 레버를 반대쪽에 놓고 끼워 핀이 홈 바깥을 밀면 핀에 {ws[0]:.0f} 뉴턴, 멈춤 핀에 {ws[1] / XB:.0f} 뉴턴. 끝까지 돌리면 덮개의 턱에서 멈춤. 실이나 추를 50 뉴턴으로 당기면 이가 옆으로 {T_S / R:.0f} 뉴턴")
    rows.pegs(s["pull"], len(pegs))
    v = [J[f"over({k})"] for k in range(3)]
    rows.add("실제 입체끼리 겹침 0", max(q[0] for q in v) <= X.TOL_V, f"한 왕복의 {v[0][2] + v[1][2]}자세와 바닥판까지 넣은 {v[2][2]}자세, 모든 짝에서 겹침 최대 {max(q[0] for q in v):.4f} 세제곱 mm")
    ka, la = d["limits"]
    rows.add("멈춤: 손잡이는 덮개의 턱에서, 레버는 멈춤 핀에서 입체끼리 닿아 멈춤", all(B_MAX - 1 < a < B_MAX + 6 and w > 1 for a, w in ka) and all(abs(a - LB) < 0.3 and w > 5 for a, w in la), "손잡이 두 쪽 " + ", ".join(f"{a:.1f}도(1도 더 가면 {w:.0f} 세제곱 mm 막힘)" for a, w in ka) + ". 레버 두 쪽 " + ", ".join(f"{a:.1f}도(0.5도 더 가면 {w:.0f})" for a, w in la))
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(q[1] > 0.3 and q[0] < 2.0 for q in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w_:.1f} 세제곱 mm" for k, (p, w_) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(둘레로 0.3 홀쭉하고 0.3 밀려도 1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, ", ".join(f"{k} {q:.0f}" for k, q in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상(덮개 앞판을 넣고 잼)", fd >= 13.2 and ZK <= 60, f"지름 {2 * KR:g}, 뒤판 앞 {ZK:g} mm, 덮개 앞면보다 {ZK - ZH1:.1f} mm 나옴. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm(손잡이가 덮고 있는 통은 뺌)")
    one, two = J["seen()"]
    X.seen_row(rows, {**one, **{k + "(미는 동안)": q for k, q in two.items()}})
    w = max(q for _, q in d["order"])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(d['order'])}가지를 1 mm 씩 옮겨 넣음: 겹침 최대 {w:.4f} 세제곱 mm")
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑혀도 남음(0.6 넘음)", min(CL_W, CL_A, WC) > 0.6, f"바퀴와 벽 {CL_W:g}, 레버와 핀이 벽에서 {CL_A:g}, 핀과 홈 한쪽 {WC:g} mm. 안전 원판과 홈 끝은 위의 오차 짝에서 낀 것이 없음")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 뒤판 앞 60 mm 이내", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and ZH0 + 5 < SK_B - K.BOARD_T <= ZH1 and ZH0 + 5 < SK_W <= ZH1 and SK_X < 2 * KR and SK_G - K.BOARD_T <= ZL0 - 1.0 and SK_L == SK_B and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 뒤판·받침·덮개를 함께 꿰고 덮개 앞면보다 {ZH1 - SK_B + K.BOARD_T:.1f} mm 안쪽에서 끝남. 짧은 꼬치는 레버가 그 앞을 지나가는 자리라 덮개까지 안 가고 레버보다 {ZL0 - SK_G + K.BOARD_T:.1f} mm 뒤에서 끝남. 도르래는 덮개의 팔이 앞을 막고 꼬치를 앞뒤에서 붙듦. 멈춤 고리는 안 씀")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = [(int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [x for q in BUY for x in q]
    wrong_ = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not wrong_ and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == pegs
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {wrong_} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "바퀴": ("#fb923c", "#9a3412"), "바퀴 앞 통": ("#c4b5fd", "#5b21b6"), "레버": ("#93c5fd", "#1e40af"), "원판": ("#fbcfe8", "#9d174d"), "크랭크": ("#f472b6", "#831843"), "손잡이": ("#86efac", "#15803d"), "추 통": ("#fde047", "#854d0e"), "도르래": ("#a7f3d0", "#065f46")}
RGB = {"뒤판": (232, 211, 176), "받침": (240, 190, 130), "덮개": (205, 210, 218), "바퀴": (250, 140, 60), "바퀴 앞 통": (196, 181, 253), "레버": (110, 165, 245), "원판": (250, 180, 215), "크랭크": (235, 90, 165), "손잡이": (110, 205, 120), "추 통": (250, 225, 70), "도르래": (140, 225, 190)}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def threads(y):
    """앞에서 본 두 실의 길(추 통 바닥의 높이 y)"""
    p, q = thread_dir()
    a0 = math.atan2(q[1] - LUG[1], q[0] - LUG[0])
    arc = [(LUG[0] + LUG_R * math.cos(a), LUG[1] + LUG_R * math.sin(a)) for a in np.linspace(a0 % (2 * math.pi), math.pi, 12)]
    x, t = cup_x(), y + CUP_H - 4.0
    one = LineString([tuple(p), tuple(q), *arc, (x, t + LOOP), (x - CUP_W / 2 + CUP_T, t), (x + CUP_W / 2 - CUP_T, t), (x, t + LOOP)])
    p2, q2 = thread_dir(-1)
    return one, LineString([tuple(p2), tuple(q2), (q2[0] + 3.0, q2[1] - 6), (q2[0] + 3.5, q2[1] - 14)])


def front(s):
    d = {**statics(), **movers(s)}
    ks = ["받침", *(f"꼬치 {h}" for h in H_S), "도르래", "도르래 꼬치", "바퀴 꼬치", "원판", "바퀴", "바퀴 앞 통", "레버", "크랭크", *(f"꼬치 {h}" for h in H_B), "추 통", "덮개", *(f"덮개 꼬치 {i + 1}" for i in range(len(lid_pegs()))), "손잡이", "손잡이 꼬치"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def iso(f, names, s, x0, y0, sc, az, el, mid=(0.0, 100.0, 15.0)):
    """입체를 비스듬히 본 그림(먼 삼각형부터 그림)"""
    d = {**statics(), **movers(s)}
    a, e = az * DEG, el * DEG
    eye = np.array([math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)])
    rt = np.array([math.cos(a), 0.0, -math.sin(a)])
    up, sun, out = np.cross(eye, rt), np.array([0.35, 0.6, 0.75]) / np.linalg.norm([0.35, 0.6, 0.75]), []
    for nm in names:
        t = K.to_mesh(d[nm])
        P, N = np.asarray(t.triangles) - np.array(mid), np.asarray(t.face_normals)
        k = (N @ eye > 0.02) & (np.asarray(t.area_faces) > 0.004)
        for tri, n in zip(P[k], N[k]):
            sh = 0.45 + 0.55 * max(0.0, float(n @ sun))
            c = "#" + "".join(f"{int(v * sh):02x}" for v in RGB.get(nm, (170, 120, 70)))
            out.append((float((tri @ eye).max() + (tri @ eye).mean()), c, " ".join(f"{x0 + sc * (v @ rt):.1f},{y0 - sc * (v @ up):.1f}" for v in tri)))
    out.sort(key=lambda q: q[0])
    f.raw("".join(f'<polygon points="{p}" fill="{c}" stroke="{c}" stroke-width="0.5"/>' for _, c, p in out))


def trio_graph(f, x0, y0, w, h, rows):
    """시간을 가로로 함께 쓰는 꺾은선 그림 여러 칸. rows: [dict(title, vals, lo, hi, marks, color, bands)], bands [(처음, 끝, 색)]"""
    slot = h / len(rows)
    for i, r in enumerate(rows):
        top, bh, n = y0 + i * slot + 20, slot - 30, len(r["vals"]) - 1
        xi = lambda j: x0 + 44 + (w - 44) * j / n                             # noqa: E731
        yi = lambda v: top + bh * (r["hi"] - v) / (r["hi"] - r["lo"])         # noqa: E731
        f.raw(f'<rect x="{x0 + 44}" y="{top:.1f}" width="{w - 44}" height="{bh:.1f}" fill="#fff" stroke="#94a3b8"/>')
        for b0, b1, c in r["bands"]:
            f.raw(f'<rect x="{xi(b0):.1f}" y="{top:.1f}" width="{max(xi(b1) - xi(b0), 3.0):.1f}" height="{bh:.1f}" fill="{c}"/>')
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


def bands_of(flag, color):
    out, on = [], None
    for i, v in enumerate([*flag, False]):
        if v and on is None:
            on = i
        elif not v and on is not None:
            out.append((on, min(i, len(flag) - 1), color))
            on = None
    return out


def draw_assembly():
    f = K.Fig(1400, 900)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습", "h", "start", px=True)
    f.text(20, 48, "추(노랑)가 바퀴(주황)를 돌리려 하고, 레버(파랑)의 두 팔레트가 이를 번갈아 붙잡아요. 풀린 이는 충격 팔레트(분홍)를 곧바로 밀어요. 손잡이(초록)가 균형 바퀴예요", "s", "start", px=True)
    f.at(420, 740, 3.1)
    board(f)
    S = 0.0
    for k, (g, c) in front(S).items():
        f.path(g, *c, 0.9, 0.35 if k in ("덮개", "손잡이") else 0.95)
    f.path(Polygon(needle()), "#dc2626", "#7f1d1d", 0.6)
    for t in threads(CUP_Y):
        f.path(t.buffer(0.5), "#1f2937", "#1f2937", 0.4)
    st = state(S)
    pt = lambda r, a: pol(r, a + ALO + st[1], L)                              # noqa: E731
    pa, pb, pin = pt(RHO_A, TA - 6), pt(RHO_B, TB + 6), pol(R_PIN, 180 + ALO + st[0], D)
    fin = pol(RC - 2, AL + SEP + 180 - PSC + st[0], D)
    f.label(LUG[0], LUG[1] + 6.0, -112, 204, "도르래", "start")
    f.label(cup_x(), CUP_Y + 8, -132, 184, "추 통(동전)", "start")
    f.label(D[0] + 6, D[1] + 6, 92, 211, "손잡이(균형 바퀴)", "start")
    f.label(*pin, 118, 196, "충격 핀", "start")
    f.label(*fin, 52, 211, "충격 팔레트", "end")
    f.label(*pa, 118, 142, "위 팔레트", "start")
    f.label(*L, 118, 84, "레버", "start")
    f.label(*posts()[0], 118, 60, "멈춤 핀", "start")
    f.label(*pb, 118, 40, "아래 팔레트", "start")
    f.label(-40.0, 90.0, -58, 211, "탈진 바퀴", "start")
    f.label(-60.0, 60.0, -112, -10, "살창 덮개", "start")
    f.label(W[0], needle()[0][1] + 1, -10, -10, "바늘", "start")
    q2 = thread_dir(-1)[1]
    f.label(q2[0] + 3, q2[1] - 8, 80, -10, "되감는 실", "start")
    f.text(1140, 74, "덮개를 떼고 본 모습", "t", "middle", px=True)
    for ks in (("받침", "바퀴 꼬치", "도르래"), ("원판", "바퀴", "바퀴 앞 통"), ("레버",), ("크랭크", "추 통")):
        iso(f, ks, S, 1140, 300, 2.0, -20, 20)
    b, lam, phi, who = beat()
    q = slice(None, -1, 2)
    b2 = [float(v) for v in b[q]] * 2
    l2, w2 = [float(v) for v in lam[q]] * 2, [int(v) for v in who[q]] * 2
    p2 = [float(phi[0] - v) for v in phi[q]] + [float(phi[0] - v + PIT) for v in phi[q]]
    band = bands_of([abs(v) < B_ENG for v in b2], "#fef9c3") + bands_of([v == 2 for v in w2], "#f9a8d4")
    f.text(1140, 520, "손잡이가 두 번 갔다 올 때", "t", "middle", px=True)
    trio_graph(f, 930, 530, 420, 280, [dict(title="손잡이가 돈 각(도)", vals=b2, lo=-165, hi=165, marks=(-150, 0, 150), color="#15803d", bands=band), dict(title="레버가 젖혀진 각(도)", vals=l2, lo=-13, hi=13, marks=(-9, 0, 9), color="#1d4ed8", bands=band), dict(title="탈진 바퀴가 돈 각(도)", vals=p2, lo=-4, hi=52, marks=(0, 16, 24, 40), color="#b45309", bands=band)])
    K.notes(f, 832, ["● 노란 띠: 핀이 레버의 홈 안에 있는 동안이에요. 이때만 레버와 바퀴가 움직여요.", "● 분홍 띠: 이가 충격 팔레트를 미는 동안이에요. 한 번 갔다 올 때 한 번뿐이에요."], x=850)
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
    at = {"base": (240, 265, 2.0), "lid": (700, 265, 2.0), "wheel": (1120, 230, 2.0), "lever": (150, 650, 1.5), "impulse": (370, 625, 3.0), "crank": (540, 625, 3.0), "knob": (715, 625, 3.0), "cup": (880, 625, 3.0), "pulley": (1050, 625, 3.0), "sleeve": (1210, 625, 3.0)}
    more = {"base": [f"바닥 두께 {ZB:g}. 벽과 기둥이 한 몸이에요"], "lid": [f"살 사이 {GAP:g}라서 손가락이 안 들어가요. 앞판 두께 {ZH1 - ZH0:g}"], "wheel": [f"이 {NT}개, 이끝까지 반지름 {R:g}, 두께 {ZW1 - ZW0:g}"], "lever": ["팔레트 둘과 홈이 한 몸이에요"], "impulse": [f"축에서 끝까지 {RC:g}"], "crank": [f"축에서 핀까지 {R_PIN:g}"], "knob": [f"지름 {2 * KR:g}"], "cup": [f"동전 {COINS}개가 들어가요"], "sleeve": ["바퀴 앞을 막아요"], "pulley": ["꼬치 둘레로 돌아요"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 846, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 안 써요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ".   사 올 것: " + ", ".join(f"{a.split('(')[0].split('.')[0]} {n}" for a, n in BUY)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(0.25), GUIDE["steps"]
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, whl, lev, lid, knob, cup = only("받침"), only("원판", "바퀴 꼬치", "바퀴", "바퀴 앞 통"), only("레버", "크랭크"), only("덮개"), only("손잡이", "손잡이 꼬치"), only("추 통")
    pg = only(*(f"덮개 꼬치 {i + 1}" for i in range(len(lid_pegs()))))
    t1, t2 = (t.buffer(0.6) for t in threads(CUP_Y))
    side = [("뒤판", K.BOARD_T, "board"), ("받침", ZB, "new")]
    al = [*H_B, *H_S, H_L]
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=list(H_B), stack=side, stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], old=base, new=only("도르래"), sk=[*H_S, H_L], sk_old=list(H_B)),
        dict(cap=T[3], new=[*whl, t1, t2], old=base, sk_old=al),
        dict(cap=T[4], new=lev, old=base + whl, sk_old=al),
        dict(cap=T[5], new=lid + pg, old=base + whl + lev, sk_old=al),
        dict(cap=T[6], new=knob, old=base + whl + lev + lid, sk_old=al),
        dict(cap=T[7], new=[*cup, t1, t2], old=base + whl + lev + lid + knob, sk_old=al),
        dict(cap=T[8], new=knob + [t1, t2], old=base + whl + lev + lid + cup, sk_old=al, arrows=[(D[0] - 14, D[1] + 21, D[0] + 14, D[1] + 21), (cup_x() + 21, 100, cup_x() + 21, 70)]),
    ]
    at, raw = K.Fig.at, K.Fig.raw

    def aside(f, t):                                         # 세로로 바로 붙은 구멍의 이름은 점의 옆에 써서 안 겹치게
        m = re.search(r'<text x="([\d.]+)" y="([\d.]+)" text-anchor="middle"(.*)>(D5|D6|U10|U11|U14|U15)</text>', t)
        if m:
            w = 1 if m[4][0] == "D" else -1
            t = f'<text x="{float(m[1]) + 7 * w:.1f}" y="{float(m[2]) + 10.8:.1f}" text-anchor="{"end" if w < 0 else "start"}"{m[3]}>{m[4]}</text>'
        return raw(f, t)
    K.Fig.raw = aside
    K.Fig.at = lambda f, x, y, q_: at(f, x, y, 0.83 * q_)      # 뒤판 위로 나온 받침이 칸 끝에 안 잘리게 이 그림만 조금 작게
    try:
        return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                            note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])
    finally:
        K.Fig.at, K.Fig.raw = at, raw


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(0.25), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=-24, el=22), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H_B)]),
        dict(text=T[2], add=[*(s_(SK_G, h, st[f"꼬치 {h}"]) for h in H_S), s_(SK_L, H_L, st["도르래 꼬치"]), pr("pulley", st["도르래"])]),
        dict(text=T[3], add=[pr("impulse", mv["원판"]), s_(SK_W, "받침 가운데 구멍", st["바퀴 꼬치"]), pr("wheel", mv["바퀴"]), pr("sleeve", st["바퀴 앞 통"])]),
        dict(text=T[4], add=[pr("lever", mv["레버"]), pr("crank", mv["크랭크"])]),
        dict(text=T[5], add=[pr("lid", st["덮개"]), *(s_(SK_W, "덮개 구멍", st[f"덮개 꼬치 {i + 1}"]) for i in range(len(lid_pegs())))]),
        dict(text=T[6], add=[pr("knob", mv["손잡이"]), s_(SK_X, "손잡이 옆 구멍", mv["손잡이 꼬치"])]),
        dict(text=T[7], add=[pr("cup", mv["추 통"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
