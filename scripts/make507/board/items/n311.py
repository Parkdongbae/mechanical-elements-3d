# 311 겹 세 다리 중력 탈진기 — 출력만으로 만들기
# 다리가 셋인 바퀴 둘이 60도 어긋나 한 축에 묶이고, 그 사이에 핀 셋과 두 팔의 팔레트가 있음. 핀이 팔레트를 밀어 팔을 조금 들면 앞 바퀴의 다리는 오른팔의 멈춤 D 에, 뒤 바퀴의 다리는 왼팔의 멈춤 E 에 번갈아 걸림.
# 진자가 팔을 더 들어 바퀴를 풀고, 돌아올 때 팔이 진자에 얹혀 내려오며 제 무게로 진자를 민다.
# 원본(src/mm507/models/m311.ts, kit/k311.ts, docs/mm507-sheets/311.md)과 다르게 한 것(까닭은 GUIDE.simplify): 진자를 손으로 흔듦, 구동 통 대신 추와 실(두 홈 도르래로 이어 줌), 플라이를 뺌, 두 팔의 축 사이와 높이,
#   팔레트 비탈을 눕히고 되감기용 빗면을 냄, 걸리는 깊이 0.94 → 3.9도, 진자가 흔들리는 각 3.5 → 6.9도, 진자의 아래쪽을 빗장으로 덮개에 걸고 진자가 덮개 앞에 있음, 멈춤 핀 대신 기둥 둘, 앞 바퀴의 다리를 휨, 살창 덮개.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 바퀴 각과 진자 각은 반시계가 +. 팔의 들림은 바퀴에서 멀어지는 쪽이 +.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, unary_union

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
NO = 311
NAME = "겹 세 다리 중력 탈진기"
MODEL = "m311"
DEG = math.pi / 180

# ═════════════════ 원본 값(kit/k311.ts K311, 모델 단위) ═════════════════
OR_R, OR_O, OR_S, OR_P, OR_PIN = 0.80, 1.60, 3.10, (0.07, 3.05), 0.13      # 다리 끝 반지름, 바퀴 축과 진자 축의 높이, 팔 축, 핀이 놓인 반지름
OR_LIFT, OR_LOCK, OR_AMP = 1.6, 0.94, 3.5             # 핀이 팔을 드는 각, 진자가 더 들어 풀리기까지의 각, 진자가 흔들리는 각

# ═════════════════ 겹 세 다리 바퀴와 두 팔 ═════════════════
PIT, STEP = 120.0, 60.0                               # 진자가 한 번 갔다 올 때, 한쪽으로 갈 때 바퀴가 도는 각(원본 그대로)
R, RT = 36.2, 1.2                                     # 다리 끝이 도는 반지름, 다리 끝의 둥글림
RC = R - RT
RPC, RP_ = 10.5, 3.0                                  # 핀 셋이 놓인 반지름, 핀의 반지름
W = (0.0, 73.0)                                       # 바퀴 축
CX, CH = 10.0, 87.0                                   # 두 팔의 축: 바퀴 축에서 옆으로, 위로
S_UP = 19.8                                           # 진자 축: 두 팔 축에서 위로
S = (0.0, W[1] + CH + S_UP)
KS, SG = "AB", {"A": 1, "B": -1}                      # 오른팔(멈춤 D, 앞 바퀴)과 왼팔(멈춤 E, 뒤 바퀴), 들리는 쪽(반시계 +)
OUT = {"A": -1, "B": 1}                               # 멈춤의 면이 다리 끝에서 팔 축 쪽(-1: 다리가 팔을 축 쪽으로 밂)인지 먼 쪽(1: 팔을 당김)인지
TH = {"A": 30.0, "B": 150.0}                          # 다리 끝이 걸리는 각(원본 그대로)
PA = {"A": -40.0, "B": 140.0}                         # 걸렸을 때 팔레트를 받치는 핀의 각(원본 그대로)
PH = {"A": 0.0, "B": 60.0}                            # 걸렸을 때의 바퀴 각
LG = {k: TH[k] - PH[k] for k in KS}                   # 바퀴 각 0 에서 앞 바퀴(A)와 뒤 바퀴(B)의 다리 하나의 각: 두 바퀴가 60도 어긋남(원본 그대로)
CO = {"A": (CX, CH), "B": (-CX, CH)}                  # 팔의 축(바퀴 축에서)
CA = {k: (CO[k][0], W[1] + CH) for k in KS}           # 팔의 축(뒤판에서)
B_LIFT, B_LOCK = 1.6, 3.9                            # 핀이 팔을 드는 각(원본 그대로), 진자가 더 들어야 풀리는 각(원본 0.94. 다리가 떨어져 칠 때 팔이 튀어도 안 놓치게 깊게)
EASE = {"A": 1.0, "B": 0.7}                            # 팔레트 비탈의 처음 기울기(1 이면 곧은 비탈). 왼팔은 처음을 눕혀, 떨어지며 도는 핀이 처음 칠 때 팔을 덜 차올리게
D0, DWELL = {"A": 34.0, "B": 33.0}, 4.0               # 핀이 팔을 드는 동안 바퀴가 도는 각, 다 든 뒤에도 팔레트 면이 이어지는 각
LEAD, LEAD_A = 6.0, 50.0                              # 팔레트 들머리의 길이와 선 각(오차가 있어도 핀이 팔레트 끝에 안 부딪고 면에 비스듬히 닿게)
BEV = {"A": 39.0, "B": 42.0}                          # 멈춤의 빗면이 벌어진 각(거꾸로 돌 때 다리가 팔을 밀어냄)
BEH = {"A": 14.0, "B": 12.5}                         # 멈춤이 걸리는 면에서 뒤로 이어지는 길이
PEV, PEV_A = 10.5, 53.0                               # 팔레트 끝의 빗면(실을 되감을 때 핀이 팔을 밀어냄): 길이, 눕힌 데서 선 각
PAL_T = 5.0                                           # 팔레트의 두께
HUB, ARM_W, LOW_W = 6.3, 9.0, 8.0                     # 팔의 통 반지름, 위쪽 팔의 폭, 아래쪽 팔의 폭
BOW = ((10.0, 87.0), (25.0, 71.0), (39.0, 52.0), (48.0, 30.0), (50.0, 6.0), (47.0, -18.0), (37.0, -39.0), (22.0, -52.0), (10.4, -57.6))      # 오른팔의 가운데 선(바퀴 축이 원점, 왼팔은 거울)
BR_Y, BR_W = {"A": -11.5, "B": 12.0}, 7.0             # 팔레트로 가는 가지의 높이와 폭
HUB_W = 5.2                                           # 뒤 바퀴 앞쪽 통의 반지름
PIN_F = 0.8                                           # 핀 뿌리의 둥글림
WEB_R, WEB_W = 8.6, 6.0                               # 핀을 바퀴 통에 잇는 살: 바깥 끝 반지름, 폭
TON_R, TON_W, TON_A, TON_C = 8.0, 5.0, (358.0, 118.0, 238.0), 0.15     # 두 바퀴를 묶는 세 혀: 바깥 반지름, 폭, 각(다리와 똑같이 120도마다라 세 자리 어디에 끼워도 같은 바퀴가 됨. 그 밖의 각은 앞 바퀴의 턱이 핀의 살에 걸려 안 들어감), 앞 바퀴 구멍과의 틈(한쪽)
FHUB, F_HF = 7.8, 4.2                                 # 앞 바퀴 가운데 원판의 반지름, 다리 사이의 둥글림
LUG_Z, LUG_R, SOCK = 12.5, 10.4, 0.3                   # 앞 바퀴 뒷면에서 세 혀를 감싸는 턱: 뒤 끝, 바깥 반지름, 혀 앞 끝과 막힌 앞 살 사이의 틈(앞 살이 막혀 있어 뒤집으면 안 들어감)
KEY_R, KEY_Z = 7.6, 4.7                               # 바퀴를 뒤집어 못 끼우게 받침판에 솟은 고리의 반지름, 앞 끝(뒤 바퀴 뒷면의 홈에 듦)
PIN_R, PIN_X, PIN_Y = 4.3, 9.2, -57.6                 # 아래 끝 핀의 반지름, 자리(바퀴 축에서)
POST_R, POST_Z, POST_AT = 4.8, 20.0, 0.36             # 팔이 쉬는 받침 기둥의 반지름, 앞 끝, 가운데 선에서의 자리(높이 10 까지를 1 로)
R_S, R_FL = 12.0, 13.8                                # 실이 감기는 홈 바닥, 앞 턱의 반지름
AMP, AMP_X = 6.9, 7.5                                 # 진자의 멈춤까지의 각(한쪽), 오차까지 친 각
B_X = 8.2                                             # 팔이 들릴 수 있는 가장 큰 각까지 넉넉히(덮개 속의 빈 곳)
B_UP = 8.0                                            # 진자가 오차까지 다 가서 팔을 드는 각보다 큰 각(여기까지 막힘이 없는지 봄)

# ═════════════════ 앞뒤(뒤판 앞면이 0) ═════════════════
ZB, ZP = 6.0, 2.5                                     # 받침판 두께, 뒤 바퀴와 멈춤 E 뒤에 얕게 판 자리의 앞면
ZW0, ZLG = 3.0, 6.4                                   # 뒤 바퀴 다리의 뒤와 앞
ZG1, ZFL = 8.6, 10.8                                  # 실 홈 바닥의 앞 끝, 앞 턱의 앞면(핀의 뿌리)
ZPL0, ZPL1 = 12.4, 15.4                               # 두 바퀴 사이에 드는 두 팔레트의 뒤와 앞
ZF0, ZW1 = 17.2, 22.1                                 # 앞 바퀴의 뒤와 앞(핀의 앞 끝 = ZF0)
ZHB, NOSE = 19.7, (4.75, 5.65)                        # 뒤 바퀴의 가운데 통과 세 혀의 앞 끝, 앞 바퀴의 구멍 속으로 들어와 바퀴 꼬치를 가까이서 붙드는 덮개의 코(반지름)와 앞 바퀴 구멍 가운데의 반지름
Z_TH = 7.5                                            # 바퀴 실의 앞뒤 자리
TH_Y = 10.0                                           # 팔에서 멈춤이 붙은 데의 아래 끝 높이(바퀴 축에서)
AZ = {"A": (ZPL0, ZW1), "B": (8.4, ZPL1)}             # 팔(통과 위쪽 팔): 오른팔은 뒷면이, 왼팔은 앞면이 팔레트와 나란함(그 면을 바닥에 놓고 뽑음)
LZ = {"A": (ZPL0, 17.8), "B": (10.2, ZPL1)}           # 아래쪽 팔
SZ = {"A": (ZPL0, ZW1), "B": (3.6, ZPL1)}             # 멈춤 D(앞 바퀴 층까지)와 E(뒤 바퀴 층까지)
WZ = {"A": (ZF0, ZW1), "B": (ZW0, ZLG)}               # 앞 바퀴와 뒤 바퀴의 다리 층
R_IN = R + 1.8                                        # 팔의 두꺼운 데는 이 반지름 밖에만(안쪽은 두 바퀴 사이에 드는 얇은 판)
ZH0, ZH1 = 22.6, 31.6                                 # 덮개 앞판
ZL0, ZL1 = 32.4, 44.6                                 # 진자 막대
ZK = 60.0                                             # 손잡이의 앞 끝

# ═════════════════ 진자 ═════════════════
RJ, F_R = 14.7, 3.5                                   # 진자 축통의 반지름, 막대와 만나는 뿌리의 둥글림
SLITS = tuple(3.55 * k for k in range(-4, 5))         # 축통 속의 0.5 mm 틈(사이가 3.05 라 벽 4겹씩으로 꽉 참)
RIM, BRG = 3.1, 1.55                                  # 축통의 틈 둘레에 남기는 살(벽 4겹씩으로 꽉 참), 틈의 가운데를 잇는 살의 반폭
SLIT_Y = -80.0                                        # 막대 속의 틈은 이보다 아래(창 둘레와 빗장 둘레)에만 둠: 축통과 창 사이는 틈이 있으면 비틀림에 물러져, 겉 살로 둘린 통으로 버팀
SLITS_B = tuple(3.55 * k for k in range(-15, 16))     # 막대 속의 틈
HUB_CUT = RJ + 1.4                                    # 막대 속에서 축통 틈의 바깥 반지름
Z_R = 0.6                                             # 축통의 뒤 끝
J_CL = 0.3                                            # 축통과 구멍의 틈(한쪽)
EAR_R, EAR_A, EAR_Z, EAR_T = 16.5, 20.0, 22.9, 1.3    # 빠지지 않게 하는 귀: 바깥 반지름, 반 각, 뒤 끝(덮개 앞판을 뒤에서 파낸 자리 속), 곧은 옆면의 두께
SK_UP = 1.4                                           # 진자 꼬치를 두 핀의 가운데보다 위에 둔 만큼(핀이 덮개의 홈 사이로 보이게)
LT = CH + S_UP - PIN_Y - SK_UP                         # 진자 축에서 진자 꼬치까지
LB, KR, KF = 67.0, 10.0, 11.9                                   # 진자 축에서 손잡이까지, 손잡이 반지름, 뒤쪽 테의 반지름
LV_W1, LV_W2, LV_S, LV_K = 42.0, 11.0, 20.0, 44.0     # 진자의 폭(위 끝, 아래 끝), 축 둘레 반지름, 손잡이 자리의 폭
WIN_X, WIN_U, WIN_D, WIN_C, WIN_B = 47.0, 25.5, 31.5, -(CH + S_UP), 10.0      # 바퀴 앞의 창(원본의 틀): 반폭, 위와 아래 반높이, 가운데, 둘레 살의 폭
LV_B = WIN_B + 38.0 - WIN_D                            # 빗장이 지나는 창 아래 살의 폭
LEND = LT + LV_W2 / 2                                 # 진자의 맨 아래 끝
KN_CL, ZKF, KF_T = 0.2, ZL0 + 0.3, 3.6                # 손잡이와 진자 구멍의 틈(한쪽), 손잡이 테의 뒤 끝과 두께(테가 진자 뒤에서 걸려 앞으로 안 빠지고, 덮개가 뒤를 막음)
LK, LK_A = 148.0, 9.2                                 # 진자 축에서 빗장까지, 빗장을 끼우는 진자 각(진자 꼬치가 없을 때만 갈 수 있음)
LK_T, LK_W, LK_L, LK_B = 4.6, 4.0, 9.6, 14.0          # 빗장의 두께(진자가 가는 쪽), 목의 폭, 뒤쪽 머리와 앞쪽 머리의 길이(진자의 길이 쪽)
LK_X = 11.0                                           # 빗장 구멍 위에 남긴 살의 높이(창 쪽으로 볼록하게)
LK_Z0, LK_H, LK_F, LK_G = 22.8, 2.7, 5.0, 0.4         # 뒤쪽 머리의 뒤 끝, 뒤쪽 머리와 앞쪽 머리의 두께, 덮개와 걸리기까지의 틈
ZT0 = ZL1 - 35.0                                      # 진자 꼬치의 뒤 끝

# ═════════════════ 도르래(큰 홈 뒤, 작은 홈 앞) ═════════════════
PL = (90.0, 150.0)                                    # 도르래의 축
RB, RB_F, RS, RS_F, PL_CL = 19.5, 21.5, 7.5, 10.0, 1.2      # 큰 홈의 바닥과 턱, 작은 홈의 바닥과 턱의 반지름, 벽과의 틈
PL_X = 3.2                                            # 작은 홈을 앞으로 더 내민 길이(추 통이 뒤판에 안 닿게)
ZPU, PL_T = 3.7, 13.6 + PL_X                          # 도르래의 뒤 끝, 두께
Z_CUP = 15.9                                          # 추 실의 앞뒤 자리

# ═════════════════ 받침과 덮개 ═════════════════
XO, YB, YT, S_DOME = 78.0, 8.3, 168.5, 26.0
CL_W, CL_A = 4.0, 1.4                                 # 바퀴와 벽, 팔과 벽의 틈
WING = (60.0, 123.8, 114.8, 176.2)                    # 덮개가 도르래를 덮는 자리
H_B = ["D1", "D2", "D3", "D15", "F15", "R1", "R2", "R3", "P15", "R11"]
H_C, H_P = {k: K.name_of(*CA[k]) for k in KS}, K.name_of(*PL)
BAR, GAP = 2.1, 6.5
SK_W, SK_C, SK_P, SK_B, SK_T = 30, 35, 35, 35, 35      # 바퀴, 팔, 도르래, 받침, 진자 꼬치

# ═════════════════ 추 ═════════════════
COINS, COIN_G, COIN_T = 3, 5.42, 1.85                # 100원 동전 수, 하나의 g, 두께(넉넉히)
CUP_RI, CUP_RO, CUP_F, CUP_H = 12.5, 14.85, 2.4, 28.0
LOOP, CUP_Y = 9.0, 90.0                               # 추 통 위로 실이 모이는 높이, 다 감았을 때 추 통 바닥의 높이
GEAR = (RS + 0.5) / (RB + 0.5)                        # 바퀴 실이 1 갈 때 추가 내려가는 길이
DROP1 = (R_S + 0.5) * PIT * DEG * GEAR                # 진자가 한 번 갔다 올 때 추가 내려가는 길이
FALL = CUP_Y - K.BASE_TOP
N_TOOTH = int(FALL / DROP1)


# ═════════════════ 도우미 ═════════════════
def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def circ(r, c=(0.0, 0.0), n=128):
    return Point(*c).buffer(r, n // 4)


def rot(g, a, c=(0.0, 0.0)):
    return affinity.rotate(g, a, origin=c)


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


def face_down(m):
    """앞면이 바닥에 오는 뽑는 자세"""
    return clean(flat_make(m.rotate((180.0, 0.0, 0.0))))


# ═════════════════ 바퀴 윤곽(바퀴 축이 원점, 다리 하나의 끝이 0도) ═════════════════


@lru_cache(None)
def wheel_plan(k="B"):
    """바퀴 각 0 에서의 다리 층(바퀴 축이 원점). A 앞 바퀴, B 뒤 바퀴"""
    if k == "A":
        g = X.fillet(unary_union([circ(FHUB), key_plan(TON_C).buffer(2.1, 16), *(rot(leg_front(), LG[k] + PIT * i) for i in range(3))]), F_HF)
    else:
        g = X.fillet(unary_union([circ(R_FL + 1.0), *(rot(leg(), LG[k] + PIT * i) for i in range(3))]), 4.0)
    return big(g).simplify(0.01)


def key_plan(e=0.0):
    """두 바퀴를 묶는 세 혀가 난 통의 윤곽(바퀴 각 0). e: 둘레로 통통한 양"""
    g = unary_union([circ(HUB_W), *(rot(box(0.0, -TON_W / 2, TON_R, TON_W / 2), a) for a in TON_A)])
    g = X.fillet(g, 0.8).buffer(-1.5).buffer(1.5, 16)
    return g.buffer(e, 12) if e else g


def front_hole():
    """앞 바퀴의 뒤쪽 구멍: 세 혀가 드는 데 + 덮개의 코가 드는 가운데 원(앞쪽 살에는 가운데 원만 뚫림)"""
    return key_plan(TON_C).union(circ(NOSE[1]))


@lru_cache(None)
def lugs():
    """앞 바퀴 뒷면의 세 턱의 윤곽(바퀴 각 0, 혀 자리를 빼기 전): 핀을 잇는 살과 핀을 피함"""
    g = circ(LUG_R).difference(unary_union([webs(), *(circ(RP_, pin_at(k)) for k in range(3))]).buffer(0.75, 16))
    return unary_union([q for q in getattr(g.buffer(-1.0).buffer(1.0, 16), "geoms", [g]) if q.area > 5.0])


# ═════════════════ 팔 윤곽(바퀴 축이 원점, 팔이 받침에 쉬는 자세 = 들림 0) ═════════════════
def turn_pt(p, a, c):
    x, y, q = p[0] - c[0], p[1] - c[1], a * DEG
    return np.array([c[0] + x * math.cos(q) - y * math.sin(q), c[1] + x * math.sin(q) + y * math.cos(q)])


def lift_of(d, k, far=False):
    """걸리기까지 바퀴가 d 도 남았을 때 핀이 팔을 들고 있을 각. 오른팔은 팔레트의 면이 곧은 비탈이 되게(어디서나 같은 비스듬한 각으로 밀리게), 왼팔은 처음이 조금 누운 비탈이 되게(EASE) 정함. 두 팔레트는 바퀴 축을 가운데로 반 바퀴 돌린 꼴"""
    if d >= D0[k] and not far:                        # far: 들머리의 비탈까지 이어서(쉬는 자리보다 아래로)
        return 0.0
    x, y = (lambda q: math.cos((PA["A"] - q) * DEG)), (lambda q: math.sin((PA["A"] - q) * DEG))
    a, b = D0[k], max(d, 0.0)
    h = B_LIFT * DEG * (CH - RPC * math.sin(PA[k] * DEG)) / RPC      # 드는 길이(핀이 놓인 반지름을 1 로)
    c = (x(0) - x(a) - h) / (y(0) - y(a))
    f = (x(b) - x(a) - c * (y(b) - y(a))) / h         # 곧은 비탈에서 든 몫(0~1)
    return B_LIFT * (EASE[k] * f + (1 - EASE[k]) * max(f, 0.0) ** 2)


@lru_cache(None)
def pallet(k, e=0.0):
    """팔레트 A·B: 핀이 밀고 지나가는 면(드는 비탈과 그 뒤의 평평한 데) + 거꾸로 돌 때 핀이 팔을 밀어내는 빗면"""
    c, s = CO[k], SG[k]
    q = np.array([turn_pt(pol(RPC, PA[k] - d), -s * lift_of(d, k), c) for d in np.linspace(D0[k], -DWELL, 80)])
    q = np.concatenate([q[0] + np.linspace(LEAD, 0.4, 12)[:, None] * -s * np.array([math.cos(LEAD_A * DEG), math.sin(LEAD_A * DEG)]), q])
    t = np.gradient(q, axis=0)
    n = np.stack([-t[:, 1], t[:, 0]], 1) / np.linalg.norm(t, axis=1)[:, None]
    v = np.array([float(s), 0.0])                     # 팔레트에서 팔이 들리는 쪽
    face = q + RP_ * n * np.sign(n[-1] @ v)
    back, m = PAL_T, n * np.sign(n[-1] @ v)
    wide = [Polygon([face[i], face[i + 1], face[i + 1] + back * m[i + 1], face[i] + back * m[i]]).buffer(0.01) for i in range(len(face) - 1)]
    u = s * PEV * np.array([math.cos(PEV_A * DEG), math.sin(PEV_A * DEG)])
    h = back * np.array([s * math.sin(PEV_A * DEG), -s * math.cos(PEV_A * DEG)])
    bev = Polygon([face[-1], face[-1] + u, face[-1] + u + h, face[-1] + h, face[-1] + back * m[-1]]).convex_hull.buffer(0.01)
    g = unary_union([*wide, bev]).difference(LineString(q).buffer(RP_, 48))
    g = big(g).buffer(-0.7, 16).buffer(0.7, 16)
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def arm_plan(k):
    """팔 하나(통, 부푼 팔, 멈춤, 팔레트로 가는 가지, 아래 끝의 핀이 한 몸). 축 구멍은 안 뺌"""
    c, s = CO[k], SG[k]
    line = smooth_line(k)
    top, low = line.buffer(ARM_W / 2, 24).intersection(box(-90, 0, 90, 99)), line.buffer(LOW_W / 2, 24)
    pal, stp = pallet(k), stop(k)
    y = BR_Y[k]
    pc = pal.representative_point()
    br = LineString([(s * 47.0, y), (s * 24.0, y), (pc.x + s * 2.5, pc.y)]).buffer(BR_W / 2, 16)
    pin = unary_union([circ(PIN_R, (s * PIN_X, PIN_Y)), LineString([(s * PIN_X, PIN_Y), (s * 16.0, PIN_Y + 1.8)]).buffer(PIN_R, 16)])
    q, u, v, _ = stop_frame(k)
    w = OUT[k]
    tie = LineString([tuple(q + w * (RT + 4.6) * u + 5.5 * v), tuple(q + w * (RT + 4.6) * u + 15.0 * v)]).buffer(4.2, 16)      # 멈춤을 팔에 바로 잇는 살
    body = X.fillet(unary_union([circ(HUB, c), top, low, br, pin, tie]), 4.5)
    g = unary_union([body, pal, stp])
    g = g.buffer(1.5, 16).buffer(-1.5, 16)
    keep = unary_union([pal, stp])
    return big(g.difference(tooth_way(k)).union(keep).buffer(-0.4, 16).buffer(0.4, 16).buffer(0.01).buffer(-0.01)).simplify(0.004)


@lru_cache(None)
def tooth_way(k):
    """둥글림이 메우지 않게 지키는 자리: 다리 끝과 핀이 지나가는 길"""
    c, s = CO[k], SG[k]
    q, u, v, L = stop_frame(k)
    el = B_LOCK * DEG * L
    tip = [circ(RT, tuple(turn_pt(tuple(q), s * h / L / DEG, c))) for h in np.linspace(-el - 3.0, 7.0, 30)]
    pins = [circ(RP_, tuple(turn_pt(pol(RPC, PA[k] - d), -s * lift_of(d, k), c))) for d in np.linspace(D0[k], -DWELL, 60)]
    return unary_union(tip + pins).buffer(-0.01)




# ═════════════════ 바퀴 입체(바퀴 축이 원점, 감개의 뒤 끝이 z = 0) ═════════════════
@lru_cache(None)
def wheel_make():
    """뒤 바퀴: 세 다리, 실이 감기는 통, 핀 셋, 앞 바퀴를 끼우는 통이 한 몸. 다리의 평평한 뒷면을 바닥에 놓고 뽑음"""
    d = R_FL - R_S
    m = K.prism(wheel_plan("B"), ZW0, ZLG) + turned([(R_S, ZLG - 0.5), (R_S, ZG1), (R_FL, ZG1 + d), (R_FL, ZFL)])
    foot = unary_union([webs(), *(circ(RP_, pin_at(k)) for k in range(3))])
    m = m + K.prism(foot, ZFL - 0.5, ZF0) + K.prism(key_plan(), ZFL - 0.5, ZHB)
    for i in range(4):                                # 핀과 살의 뿌리를 둥글게(반지름 PIN_F, 0.2 mm 층마다)
        u = (i + 0.5) / 4
        m = m + K.prism(foot.buffer(PIN_F * (1 - math.sqrt(1 - (1 - u) ** 2)), 12).intersection(circ(R_FL - 0.05, n=96)), ZFL - 0.5, ZFL + PIN_F * (i + 1) / 4)
    m = m - ring_([(KEY_R - 2.6, ZW0 - 1.0), (KEY_R - 2.6, ZW0), (KEY_R - 1.8, KEY_Z + 0.4), (KEY_R, KEY_Z + 2.2), (KEY_R + 1.8, KEY_Z + 0.4), (KEY_R + 2.6, ZW0), (KEY_R + 2.6, ZW0 - 1.0)])
    for a in (20.0, 140.0):                           # 실 끝의 매듭이 들어가는 홈(앞 턱의 앞면에서 끼움. 핀 사이)
        m = m - K.prism(rot(box(-0.8, R_S - 2.6, 0.8, R_FL + 1), a - 90), ZLG + 0.6, 99) - K.prism(rot(box(-2.2, R_S - 2.6, 2.2, R_FL + 1), a - 90), ZFL - 1.5, 99)
    return clean(m - K.prism(circ(K.TURN_D / 2, n=64), -1, 99))


@lru_cache(None)
def front_make():
    """앞 바퀴: 세 다리와 가운데 원판, 뒷면에는 혀를 감싸는 턱 셋. 뒤 바퀴의 통에 앞에서 끼움. 앞면을 바닥에 놓고 뽑음"""
    m = K.prism(wheel_plan("A"), ZF0, ZW1) + K.prism(lugs(), LUG_Z, ZF0 + 0.5) - K.prism(front_hole(), 0, ZHB + SOCK) - K.prism(circ(NOSE[1]), 0, 99)
    return clean(m - K.prism(rot(circ(1.6, (21.0, 3.0), 24), LG["A"]), -1, 99))      # 다리 하나에만 뚫은 표시


def wheel_asm(phi):
    return wheel_make().rotate((0, 0, phi)).translate((*W, 0))


def front_asm(phi):
    return front_make().rotate((0, 0, phi)).translate((*W, 0))


# ═════════════════ 팔 입체(조립 자리에서 바로) ═════════════════
@lru_cache(None)
def arm_parts(k):
    """팔의 (윤곽, 뒤, 앞) 들(바퀴 축이 원점): 두 바퀴 사이의 얇은 판, 위쪽 팔과 통, 아래쪽 팔, 멈춤"""
    g = arm_plan(k)
    out = g.difference(circ(R_IN, n=256))
    return [(g, ZPL0, ZPL1), (out.intersection(box(-90, -8.5, 90, 99)), *AZ[k]), (out.intersection(box(-90, -90, 90, -8.0)), *LZ[k]), (stop(k), *SZ[k])]


@lru_cache(None)
def arm_raw(k):
    """들림 0 인 팔(뒤판 좌표). 멈춤은 제 바퀴의 층까지 뻗음"""
    m = mf.Manifold.batch_boolean([K.prism(big(g).buffer(0.003), a, b) for g, a, b in arm_parts(k)], mf.OpType.Add)
    m = m.translate((*W, 0)) - K.prism(circ(K.TURN_D / 2, CA[k], 64), -1, 99)
    return clean(m)


def arm_asm(k, b):
    x, y = CA[k]
    return arm_raw(k).translate((-x, -y, 0)).rotate((0, 0, SG[k] * b)).translate((x, y, 0))


# ═════════════════ 진자(진자 축이 원점, 앞뒤는 뒤판 좌표) ═════════════════
def lever_plan():
    frame = shift(unary_union([window(WIN_B), affinity.scale(window(WIN_B), 1.0, (38.0 + WIN_B) / (WIN_D + WIN_B), origin=(0, 0)).intersection(box(-99, -99, 99, 0))]), (0.0, WIN_C))      # 창 아래 살은 빗장이 지나게 넓게
    y1 = WIN_C - WIN_D - 6.0
    top = Polygon([(-LV_W1 / 2, -8.0), (LV_W1 / 2, -8.0), (LV_K / 2 + 1.5, -LB), (-LV_K / 2 - 1.5, -LB)])
    low = Polygon([(-17.0, y1), (17.0, y1), (4.0, -LT + 14.0), (4.0, -LT + 8.0), (LV_W2 / 2, -LT + 4.5), (LV_W2 / 2, -LT), (-LV_W2 / 2, -LT), (-LV_W2 / 2, -LT + 4.5), (-4.0, -LT + 8.0), (-4.0, -LT + 14.0)])
    a, b = LV_K / 2 + 1.5, WIN_X + WIN_B
    neck = Polygon([(-a, -LB + 42.0), (a, -LB + 42.0), (b - 5.0, WIN_C + WIN_U - 6.0), (b, WIN_C), (-b, WIN_C), (5.0 - b, WIN_C + WIN_U - 6.0)])      # 손잡이에서 창의 두 옆까지 넓게
    g = unary_union([circ(LV_S), top, neck, box(-LV_K / 2 - 1.5, -LB - 11, LV_K / 2 + 1.5, -LB + 11).buffer(-3).buffer(3, 16), frame, low, circ(LV_W2 / 2, (0, -LT))])
    return X.fillet(g, 5.0).difference(win_hole())


def ear_plan(r, a, mid=90.0):
    t = np.radians(np.linspace(mid - a, mid + a, 25))
    return Polygon([(0, 0), *((r * math.cos(q), r * math.sin(q)) for q in t)])


def lock_hole(e=0.25):
    """빗장이 지나는 진자의 네모 구멍(진자 축이 원점). 뒤쪽 머리도 지나감"""
    return box(-LK_T / 2 - e, -LK - LK_L / 2 - e, LK_T / 2 + e, -LK + LK_L / 2 + e).buffer(-0.8).buffer(0.8, 12)


def win_hole():
    """진자의 창(진자 축이 원점). 빗장 구멍 둘레에는 살을 남김"""
    hill = affinity.translate(affinity.scale(circ(1.0, (0, 0), 96), 24.0, LK_L / 2 + LK_X), 0, -LK)
    g = shift(window(), (0.0, WIN_C)).difference(hill)
    return big(g.buffer(-4.0, 16).buffer(4.0, 16))


def bar_slits():
    """진자 막대 속의 0.5 mm 틈들의 윤곽(진자 축이 원점): 살이 저마다 3.2 mm 보다 얇아 벽 4겹씩으로 꽉 참. 겉과 구멍 둘레에서 2.1 mm 를 남김"""
    g = lever_plan().buffer(-2.1).difference(unary_union([circ(KF + 2.6, (0, -LB)), circ(K.FIT_D / 2 + 2.2, (0, -LT)), circ(HUB_CUT + 3.0), lock_hole().buffer(2.6)])).intersection(box(-99, -300, 99, SLIT_Y))
    out = [box(x - 0.25, -300.0, x + 0.25, SLIT_Y).intersection(g) for x in SLITS_B]
    return [q for v in out for q in getattr(v, "geoms", [v]) if q.geom_type == "Polygon" and q.bounds[3] - q.bounds[1] > 3.0]


@lru_cache(None)
def bar_gain():
    """막대를 앞으로 당길 때 실제 단면(가는 틈, 벽 4겹과 위아래 1.2 mm 밖의 무른 속)의 응력이 속까지 찬 같은 단면의 몇 배인가: 틈이 있는 데(창 위에서 아래 끝까지) 1 mm 마다의 가장 큰 값"""
    t, gs = ZL1 - ZL0, unary_union(bar_slits())
    g, x, z = bar_plan(), np.arange(-58, 58, 0.05) + 0.025, np.arange(0, t, 0.1) + 0.05
    seat = circ(KF + KN_CL, (0, -LB), 96)             # 손잡이 테가 들어앉는 자리(뒤쪽)
    lay, best = [(q, q.buffer(-X.WALL)) for q in (g.difference(gs).difference(seat), g.difference(gs), g)], 1.0
    solid = [g.difference(seat), g, g]
    at = [0 if v < seat_z() else 1 if v <= t - 2.0 else 2 for v in z]
    peak = lambda E: (lambda c: max(c, t - c) / (E * (z - c) ** 2).sum())((E * z).sum() / E.sum())      # noqa: E731
    for y in np.arange(-LT + 6.0, SLIT_Y - 1.0, 1.0):
        p = shapely.points(x, np.full_like(x, y))
        m, f = [(shapely.contains(a, p), shapely.contains(b, p)) for a, b in lay], [shapely.contains(a, p).sum() for a in solid]
        E = np.array([(np.where(m[i][1] & (X.SKIN < v < t - X.SKIN), X.SOFT, 1.0) * m[i][0]).sum() for i, v in zip(at, z)])
        best = max(best, peak(E) / peak(np.array([float(f[i]) for i in at])))
    return float(best)


def seat_z():
    """손잡이 테가 들어앉는 자리의 깊이(막대 뒷면에서)"""
    return ZKF + KF_T + 0.2 - ZL0


FULL = 3.55 / 3.05                                    # 틈이 벽을 촘촘히 낸 막대: 꽉 찬 재료의 응력을 틈이 뺀 만큼 키워 봄(실제 단면으로 센 bar_gain 이 더 크면 그것)


def packed(r, lim=X.LIM_P):
    """속이 틈으로 꽉 찬 부품의 유한 요소 결과: 고른 재료 값 x FULL"""
    v, full = r["solid"], max(FULL, bar_gain())
    s, ok = (v[-1] + max(v[-1] - v[-2], 0.0)) * full, abs(v[-1] - v[-2]) <= 0.05 * v[-1]
    return {**r, "s": s, "conv": ok, "ok": ok and s <= lim, "text": f"{s:.2f}(고른 재료 {'·'.join(f'{x:.2f}' for x in v)}, 가는 틈이 뺀 몫 {full:.2f}배" + ("" if ok else ", 값이 안 멈춤") + ")"}


@lru_cache(None)
def lever_make():
    """진자 막대와 축통이 한 몸. 축통은 덮개의 구멍을 지나 받침판의 구멍까지"""
    f = F_R                                           # 축통 뿌리의 둥글림(덮개 구멍의 앞 모서리를 그만큼 깎아 둠)
    a = np.linspace(0, math.pi / 2, 9)
    root = [(RJ + f * (1 - math.sin(u)), ZL0 - f * (1 - math.cos(u))) for u in a]
    prof = [(RJ, Z_R), *root[::-1], (RJ + f, ZL0 + 0.5)]
    m = turned(prof) + K.prism(lever_plan(), ZL0, ZL1)
    ear = turned([(EAR_R, EAR_Z), (EAR_R, EAR_Z + EAR_T), (RJ - 0.5, EAR_Z + EAR_T + EAR_R - RJ + 0.5)])      # 귀: 앞면이 45도(덮개 구멍의 깎은 면에 걸림)
    ear = ear ^ K.prism(ear_plan(40.0, EAR_A), 0, 99)
    seam = lambda x, h: unary_union([box(x - 0.25, -h, x + 0.25, -BRG), box(x - 0.25, BRG, x + 0.25, h)]) if h > BRG + 1.0 else unary_union([])      # noqa: E731
    cut = lambda r: [(x, h) for x, h in ((x, math.sqrt(max(r * r - (abs(x) + 0.25) ** 2, 0.0))) for x in SLITS) if h > 1.0]      # noqa: E731
    m = m + ear - K.prism(unary_union([seam(x, h) for x, h in cut(RJ - RIM)]), -1, ZL0 + 2.0)
    for e in (F_R + 0.5, 2.2, 1.6, 1.1, 0.7, 0.3, 0.0, -0.3, -0.9):      # 뿌리의 둥글린 자리에서 겉 살 2.1 mm 를 남기며 틈이 차츰 넓어짐(뜬 면이 없게 끝은 뾰족하게). 축통 바깥의 두 틈은 위쪽 머리 끝까지 열어 갇힌 빈 데가 없게 함
        z = ZL0 - e
        rr = RJ + F_R * (1 - math.sqrt(max(1 - (1 - max(e + 0.3, 0.0) / F_R) ** 2, 0.0))) if e + 0.3 < F_R else RJ
        for x, h in cut(min(rr - RIM, HUB_CUT)):
            if abs(x) > RJ - RIM and e > -0.5:
                continue
            _, up = min(cut(LV_S - 2.1), key=lambda v: abs(v[0] - x))
            tip = Polygon([(x - 0.25, ZL1 - 2.0), (x + 0.25, ZL1 - 2.0), (x + 0.25, z), (x, z - 0.3), (x - 0.25, z)])
            for p, q in ((-h, -BRG), (BRG, up if e < -0.5 else h)) if abs(x) < RJ - RIM else ((-h, 40.0),):
                if q - p > 1.0:
                    m = m - tf(K.prism(tip, p, q), (1, 0, 0), (0, 0, 1), (0, 1, 0))
    m = m - K.prism(unary_union(bar_slits()), ZL0 - 0.3, ZL1 - 2.0)
    m = m - K.prism(circ(KR + KN_CL, (0, -LB), 96), 0, 99) - K.prism(circ(KF + KN_CL, (0, -LB), 96), 0, ZKF + KF_T + 0.2) - K.prism(circ(K.FIT_D / 2, (0, -LT), 64), 0, 99)
    return clean(m - K.prism(lock_hole(), 0, 99))


@lru_cache(None)
def knob_make():
    """손잡이(손잡이 가운데가 원점, 앞뒤는 뒤판 좌표)"""
    return clean(turned([(KF, ZKF), (KF, ZKF + KF_T), (KR, ZKF + KF_T), (KR, ZK - 1.5), (KR - 1.5, ZK)]))


def lock_plan():
    """빗장의 옆모습(가로 = 앞뒤, 세로 = 진자의 길이 쪽): 목의 두 끝이 넓은 꼴"""
    z1 = ZL1 + 0.2
    g = unary_union([box(LK_Z0, -LK_L / 2, LK_Z0 + LK_H, LK_L / 2), box(LK_Z0, -LK_W / 2, z1 + LK_F, LK_W / 2), box(z1, -LK_B / 2, z1 + LK_F, LK_B / 2)])
    return X.fillet(g, 0.6).buffer(-0.3).buffer(0.3, 8)


@lru_cache(None)
def lock_make():
    """빗장(뒤판 좌표의 앞뒤, 진자 축이 원점)"""
    return clean(tf(K.prism(lock_plan(), -LK_T / 2, LK_T / 2), (0, 0, 1), (0, 1, 0), (-1, 0, 0), (0, -LK, 0)))


def swing(m, psi, at=(0.0, 0.0)):
    return m.translate((*at, 0)).rotate((0, 0, psi)).translate((*S, 0))


def tongue_asm(psi):
    return swing(sk((0, -LT), ZT0, ZL1), psi)


def lock_asm(psi):
    return swing(lock_make(), psi)


# ═════════════════ 도르래(뒤 끝이 ZPU) ═════════════════
@lru_cache(None)
def pulley_make():
    d, e = RB_F - RB, RS_F - RS
    pr = [(RB_F, 0.0), (RB_F, 1.0), (RB, 1.0 + d), (RB, 4.6), (RB_F, 4.6 + d), (RB_F, 7.6), (RS, 7.6), (RS, PL_T - 0.8 - e), (RS_F, PL_T - 0.8), (RS_F, PL_T)]
    m = turned(pr) - K.prism(circ(K.TURN_D / 2, n=64), -1, 99)
    for w, h, y in ((0.8, 4.1, 2.6 - RB), (2.4, 1.5, 2.9 - RB)):      # 큰 홈의 실 끝 매듭이 들어가는 홈(천장은 45도 지붕)
        m = m - tf(K.prism(Polygon([(-w, -1.0), (w, -1.0), (w, h), (0.0, h + w), (-w, h)]), -RB_F - 1, y), (1, 0, 0), (0, 0, 1), (0, 1, 0)).rotate((0, 0, 90))
    hole = (0.0, -(RS + 3.2))                         # 작은 홈의 실은 큰 턱에 뚫은 구멍을 뒤로 지나 매듭지음
    return clean(m - turned([(2.6, -1.0), (2.6, 2.4), (1.1, 3.9), (1.1, 99.0)], hole, 32))


def pulley_asm(phi):
    return pulley_make().rotate((0, 0, phi * (R_S + 0.5) / (RB + 0.5))).translate((*PL, ZPU))


# ═════════════════ 덮개와 받침 ═════════════════
@lru_cache(None)
def outline():
    g = unary_union([box(-XO, YB, XO, YT).buffer(-4).buffer(4, 24), circ(S_DOME, S), box(*WING).buffer(-4).buffer(4, 24)])
    return g.buffer(6, 24).buffer(-6, 24).intersection(box(-200, YB, 200, 300))


@lru_cache(None)
def slot_plan(e=0.0, a=None):
    """진자 꼬치가 지나는 덮개의 홈(진자 축이 원점). 끝에서 꼬치가 멈춤"""
    a = AMP if a is None else a
    t = np.linspace(-90 - a, -90 + a, 41)
    return LineString([pol(LT, q) for q in t]).buffer(K.SKEWER_D / 2 + e, 24)


SLOT_W = 6.5                                          # 홈의 높이(꼬치가 5.3 이어도 위아래 0.6 씩 틈, 손가락은 안 들어감)


def tongue_slot():
    """홈: 위아래로는 틈이 있고 두 끝은 꼬치가 AMP 에서 딱 닿게"""
    lo = SLOT_W / 2
    d = (lo - K.SKEWER_D / 2) / LT / DEG
    t = np.linspace(-90 - AMP + d, -90 + AMP - d, 41)
    return LineString([pol(LT, q) for q in t]).buffer(lo, 24)


def tongue_cut(e=0.0):
    """홈을 뚫는 입체: 위쪽 벽은 눈 자리 쪽으로 비스듬히 깎아 두 팔의 핀이 보이게(가장 좁은 데는 뒤쪽의 SLOT_W 그대로)"""
    g = shift(tongue_slot().buffer(e), S)
    y = g.bounds[3]
    z0 = LK_Z0 + LK_H + LK_G + 0.45                   # 뒤쪽은 곧은 홈(가장 좁은 데)
    up = (EYE[1] - y) * (ZH1 - z0) / (EYE[2] - z0) + 0.6
    q = up / (ZH1 - z0)                               # 앞으로 1 갈 때 위로 옮겨 가는 길이
    tilt = K.prism(g, z0, ZH1 + 1.0).transform(np.array([[1.0, 0.0, 0.0, 0.0], [0.0, 1.0, q, -q * z0], [0.0, 0.0, 1.0, 0.0]]))
    return K.prism(g, ZH0 - 0.5, 99) + tilt


def lock_slot(e=0.0):
    """빗장의 목이 지나는 덮개의 홈(진자 축이 원점): 진자가 흔들리는 데서 빗장을 끼우는 각까지. 폭 5"""
    a = math.degrees((LK_T / 2 + 0.8) / LK)
    return LineString([pol(LK, q) for q in np.linspace(-90 - AMP_X - a, -90 + LK_A, 61)]).buffer(LK_W / 2 + 0.5 + e, cap_style=2).union(lock_gate(e)).buffer(-1.2, 8).buffer(1.2, 8).buffer(0.3, 8).buffer(-0.3, 8)


def lock_gate(e=0.0):
    """빗장의 넓은 끝이 들어가는 자리(빗장을 끼우는 각에만 있음. 폭 5.4)"""
    w, h = LK_T / 2 + 0.4 + e, LK_L / 2 + 0.8 + e
    return rot(box(-w, -LK - h, w, -LK + h), LK_A)


def lock_room(e=0.0):
    """빗장의 넓은 끝이 도는 자리: 덮개 앞판을 뒤에서 얕게 팜"""
    a = math.degrees((LK_T / 2 + 0.8) / LK)
    return LineString([pol(LK, q) for q in np.linspace(-90 - AMP_X - a, -90 + LK_A, 61)]).buffer(LK_L / 2 + 0.7 + e, cap_style=2)


@lru_cache(None)
def cavity():
    """바퀴·두 팔·도르래가 움직이는 빈 곳"""
    p, q = thread_dir()
    c = unary_union([*(g.buffer(CL_A, 16) for g in sweeps()), circ(R + CL_W, W, 360), circ(EAR_R + 1.4, S), *(circ(POST_R + 3.0, q_) for q_ in rest_posts()), circ(RB_F + PL_CL, PL), LineString([tuple(p), tuple(q)]).buffer(5.0), box(-34, 0, 34, 20)])
    return Polygon(c.buffer(2.5, 16).buffer(-2.5, 16).buffer(-1.5).buffer(1.5, 16).simplify(0.01).exterior)


def thread_dir():
    """바퀴 감개의 오른쪽 아래에서 도르래의 왼쪽 위로 엇걸어 가는 실의 두 끝(앞에서 본 좌표, 실의 가운데)"""
    a, b, ra, rb = np.array(W), np.array(PL), R_S + 0.5, RB + 0.5
    d = b - a
    t = math.atan2(d[1], d[0]) + math.asin((ra + rb) / float(np.hypot(*d)))
    n = np.array([-math.sin(t), math.cos(t)])
    return a - ra * n, b + rb * n


def rewind_dir():
    """되감는 실의 두 점: 감개의 맨 아래에서 왼쪽으로 곧게(멈춤 E 아래로 지나 덮개의 왼쪽 벽으로)"""
    a = np.array(W) - (R_S + 0.5) * np.array([0.0, 1.0])
    return a, a + np.array([-60.0, 0.0])


EYE = X.model_eye((0.0, 1.67, 4.9), (0.0, 1.67, 0.0), (0.0, W[1] + (1.67 - OR_O) * R / OR_R, (ZPL0 + ZPL1) / 2), R / OR_R)      # 원본을 처음 볼 때의 눈 자리
BARS_Y = (12.6, 20.2, 29.0, 34.0, 41.2, 46.9, 55.2, 63.7, 72.3, 78.7, 87.4, 96.0, 103.6, 108.3, 116.9, 125.5, 134.1, 142.7, 151.3, 159.9, 168.5)      # 살창의 가로 살 가운데 높이(판 가운데 깊이에서): 핀이 팔레트를 미는 자리와 다리가 걸리는 자리 앞을 비켜 가게 고름. 살 사이는 GAP 을 안 넘음
BARS_X = (0.0, 20.8, 42.0, 63.0, 78.1)                # 세로 살의 가운데(왼쪽은 거울)


def solid_spots():
    """덮개에서 막아 두는 자리: 진자 축, 두 팔의 꼬치, 바퀴 축, 도르래, 진자 꼬치 홈 둘레"""
    return unary_union([circ(EAR_R + 4.4, S), *(circ(7.0, CA[k]) for k in KS), circ(5.4, W), box(64.5, 122, 130, 180), shift(tongue_slot(), S).buffer(2.6), *(shift(tongue_slot(), (S[0] + s * 0.8, S[1] + 1.0)).buffer(2.8, 16) for s in (1, -1)), shift(tongue_slot(), (S[0], S[1] + 2.4)).buffer(2.2), shift(lock_slot(), S).buffer(3.0), shift(lock_room(), S).buffer(5.6), shift(lock_gate(), S).buffer(6.0), LineString([CA["A"], CA["B"]]).buffer(4.0)])


@lru_cache(None)
def slits():
    q = (EYE[2] - (ZH0 + ZH1) / 2) / (EYE[2] - ZH0 + 0.5)      # 구멍은 뒤로 갈수록 눈 자리에서 멀어지며 넓어지므로, 뒤 끝에서도 벽을 안 파먹게
    far = affinity.scale(cavity(), q, q, origin=(EYE[0], EYE[1])).buffer(-0.15)
    room, out, b = cavity().buffer(-1.5).intersection(far).difference(solid_spots()), [], BAR / 2
    for y0, y1 in zip(BARS_Y, BARS_Y[1:]):
        for s in (1, -1):
            for x0, x1 in zip(BARS_X, BARS_X[1:]):
                h, c = min((y1 - y0) / 2 - b, GAP / 2), (y0 + y1) / 2
                q = box(min(s * (x0 + b), s * (x1 - b)), c - h, max(s * (x0 + b), s * (x1 - b)), c + h).intersection(room).buffer(-1.25)
                if not q.is_empty and big(q).area > 1.0:
                    out.append(big(q).buffer(1.25, 6))
    return out


def slit_cut(g):
    """살창 구멍 하나를 눈 자리 쪽으로 모이게(앞이 조금 좁게) 뚫는 입체"""
    zm = (ZH0 + ZH1) / 2
    k = lambda z: (EYE[2] - z) / (EYE[2] - zm)                                # noqa: E731
    z0, z1 = float(ZH0 - 0.5), float(ZH1 + 0.5)
    c = affinity.scale(affinity.translate(g, -EYE[0], -EYE[1]), k(z0), k(z0), origin=(0, 0))
    q = float(k(z1) / k(z0))
    return K.CM.cross_section(c).extrude(z1 - z0, 0, 0.0, (q, q)).translate((float(EYE[0]), float(EYE[1]), z0))


def key_hole():
    """진자 축통의 구멍과 귀가 지나가는 자리(진자를 거꾸로 세워야만 들어감)"""
    return unary_union([circ(RJ + J_CL), ear_notch()])


@lru_cache(None)
def ear_notch():
    """귀가 지나가는 자리(구멍의 원 안쪽까지, 진자를 거꾸로 세웠을 때의 아래쪽). 모서리는 반지름 1.2 로 둥글림"""
    return unary_union([circ(RJ - 0.4), ear_plan(EAR_R + 0.5, EAR_A + 2.5, -90.0)]).buffer(-1.2).buffer(1.2, 12).buffer(1.2, 12).buffer(-1.2, 12)


def pegs_all():
    return [K.hole(h) for h in (*H_B, *H_C.values(), H_P)]


@lru_cache(None)
def face_plan():
    """덮개 앞판"""
    g = outline().difference(unary_union(slits())).difference(shift(tongue_slot(), S)).difference(shift(lock_slot(), S)).difference(shift(key_hole(), S))
    return g.difference(unary_union([circ(K.FIT_D / 2, c, 64) for c in (*pegs_all(), W)]))


@lru_cache(None)
def hood_asm(e=0.0):
    """덮개. e: 창과 홈의 벽마다 넓어진 양(폭 전체로는 2 e)"""
    m = K.prism(outline(), ZB, ZH1) - K.prism(cavity(), 0, ZH0)
    m = m + K.prism(circ(NOSE[0], W), ZHB + 0.4, ZH0 + 0.5) + K.prism(circ(4.8, PL), ZPU + PL_T + 0.5, ZH0 + 0.5) + K.prism(circ(5.6, CA["B"]), AZ["B"][1] + 0.4, ZH0 + 0.5)
    m = m + K.prism(circ(RB_F + PL_CL + 0.5, PL).difference(circ(RS_F + 1.3, PL)), ZPU + 8.8 + PL_X, ZH0 + 0.5)      # 도르래를 뒤집어 못 끼우게 하는 턱
    m = m - mf.Manifold.batch_boolean([slit_cut(g.buffer(e, 6) if e else g) for g in slits()], mf.OpType.Add) - tongue_cut(e) - K.prism(shift(ear_notch(), S), AZ["B"][1] - 1.0, 99) - K.prism(shift(lock_slot(e), S), ZH0 - 0.5, 99) - K.prism(shift(lock_room(e), S), ZH0 - 0.5, LK_Z0 + LK_H + LK_G)
    f, r = F_R, RJ + J_CL
    m = m - turned([(r, ZH0 - 0.5), (r, ZH1 - f + 0.8), (r + f, ZH1 + 0.8)], S)      # 축통의 구멍과 앞 모서리의 깎은 면
    z = EAR_Z + EAR_T + 0.7                           # 귀가 도는 자리: 앞판을 뒤에서 파내고 끝은 45도
    m = m - turned([(EAR_R + 0.5, AZ["B"][1] - 1.0), (EAR_R + 0.5, z), (r - 0.5, z + EAR_R + 1.0 - r)], S, 100)
    m = m - K.prism(unary_union([circ(K.FIT_D / 2, c_, 64) for c_ in (*pegs_all(), W)]), 0, 99)
    p, q = rewind_dir()
    d = (q - p) / np.hypot(*(q - p))
    m = m - K.prism(LineString([tuple(p + 40 * d), tuple(p + 110 * d)]).buffer(1.7 + e, cap_style=2), 0, Z_TH + 2.2 + e)      # 되감는 실이 나가는 홈(왼쪽)
    x = cup_x()
    return m - K.prism(box(x - 2.0 - e, YB, x + 2.0 + e, PL[1]), 0, Z_CUP + 3.2 + e)      # 추의 실이 내려가는 홈


def rest_posts():
    """위쪽 팔 밑의 받침: 팔이 들림 0 에서 얹히는 기둥"""
    out = []
    for k in KS:
        ln = smooth_line(k)
        s = ln.project(Point(SG[k] * 49.0, 10.0)) * POST_AT
        p, q = (np.array(ln.interpolate(s + d).coords[0]) for d in (-0.5, 0.5))
        t = (q - p) / np.hypot(*(q - p))
        n = np.array([-t[1], t[0]]) * -SG[k]          # 바퀴 쪽
        out.append(tuple((p + q) / 2 + (ARM_W / 2 + POST_R) * n + np.array(W)))
    return out


@lru_cache(None)
def base_asm():
    m = K.prism(outline(), 0.0, ZB) - K.prism(recess(), ZP, 99)
    m = m - K.prism(circ(RB_F + PL_CL, PL, 180), ZPU - 0.5, 99) + ring_([(KEY_R - 1.9, ZP - 0.5), (KEY_R - 1.9, ZP), (KEY_R - 1.1, KEY_Z), (KEY_R + 1.1, KEY_Z), (KEY_R + 1.9, ZP), (KEY_R + 1.9, ZP - 0.5)], W)
    for k in KS:
        m = m + K.prism(circ(5.6, CA[k]), ZB - 0.5, AZ[k][0] - 0.4)
    for c in rest_posts():
        m = m + turned([(POST_R + 2.0, ZP - 0.5), (POST_R + 2.0, ZB), (POST_R, ZB + 2.0), (POST_R, POST_Z)], c)
    m = m - K.prism(circ(RJ + J_CL, S), -1, 99)
    return m - K.prism(unary_union([circ(K.FIT_D / 2, c, 64) for c in (*pegs_all(), W)]), -1, 99)


# ═════════════════ 추 ═════════════════
def cup_make():
    m = K.prism(circ(CUP_RO), 0, CUP_H) - K.prism(circ(CUP_RI), CUP_F, 99)
    return m - tf(K.prism(tear(1.3, 32), -99, 99), (0, 1, 0), (0, 0, 1), (1, 0, 0), (0, 0, CUP_H - 4.0))


def cup_x():
    return PL[0] + RS + 0.5


def cup_asm(y):
    return tf(cup_make(), (1, 0, 0), (0, 0, -1), (0, 1, 0), (cup_x(), y, Z_CUP))


# ═════════════════ 움직임: 윤곽끼리 닿는 자리를 칸(바퀴 각 0.15도, 들림 0.05도)으로 풂 ═════════════════
DP, DB, B0, B1 = 0.15, 0.05, -2.0, 9.0
NB, NP = int(round((B1 - B0) / DB)) + 1, int(round(PIT / DP))
GRIP = 2                                              # 바퀴가 한 칸(다리 끝 0.09 mm) 갈 때 팔이 들릴 수 있는 칸 수. 면이 이보다 가파르면 막힌 것으로 봄


@lru_cache(None)
def block_map(k, et=0.0, ep=0.0, dw=(0.0, 0.0), tw=0.0):
    """[바퀴 각 칸, 들림 칸] 에서 팔 k 의 멈춤과 다리, 또는 팔레트와 핀이 겹치는가. et, ep: 바퀴(다리와 핀)와 팔(멈춤과 팔레트)이 둘레로 통통한 양, dw: 바퀴 축이 밀린 양, tw: 앞 바퀴가 뒤 바퀴보다 뒤처진 각(두 바퀴를 묶는 자리의 틈). 칸 p 는 바퀴 각 p x DP(120도마다 되풀이)"""
    c, s = np.array(CO[k]), SG[k]
    lg = shapely.get_coordinates((leg_front if k == "A" else leg)(et).intersection(box(20, -30, 60, 40)).simplify(0.004).exterior)
    st, pl = stop(k, ep).simplify(0.004).buffer(-0.01), unary_union([pallet(k, ep), arm_plan(k).intersection(circ(26.0)).buffer(ep) if ep else arm_plan(k).intersection(circ(26.0))]).simplify(0.004)
    shapely.prepare(st)
    shapely.prepare(pl)
    bs, bp = st.bounds, pl.bounds
    phi, q = np.arange(NP) * DP, -s * (B0 + DB * np.arange(NB)) * DEG
    cq, sq = np.cos(q), np.sin(q)

    def back(x, y):
        """바퀴 쪽 점들을 들린 팔의 좌표로: [각, 들림, ...]"""
        x, y = x - c[0], y - c[1]
        i = (slice(None), None)
        j = (None, slice(None)) + (None,) * (x.ndim - 1)
        return x[i] * cq[j] - y[i] * sq[j] + c[0], x[i] * sq[j] + y[i] * cq[j] + c[1]
    H = np.zeros((NP, NB), bool)
    for m in range(3):
        a = (LG[k] + PIT * m + phi - (tw if k == "A" else 0.0)) * DEG
        near = np.nonzero(np.abs((a / DEG - TH[k] + 180) % 360 - 180) < 40.0)[0]
        for i in range(0, len(near), 60):
            w = near[i:i + 60]
            ca, sa = np.cos(a[w])[:, None], np.sin(a[w])[:, None]
            x, y = back(lg[:, 0] * ca - lg[:, 1] * sa + dw[0], lg[:, 0] * sa + lg[:, 1] * ca + dw[1])
            u = np.nonzero((x.max(2) >= bs[0]) & (x.min(2) <= bs[2]) & (y.max(2) >= bs[1]) & (y.min(2) <= bs[3]))      # 둘레 네모가 겹치는 칸만
            if len(u[0]):
                H[w[u[0]], u[1]] |= shapely.intersects(st, shapely.polygons(np.stack([x[u], y[u]], -1)))
        a = (PA["A"] + PIT * m + phi) * DEG
        x, y = back(RPC * np.cos(a) + dw[0], RPC * np.sin(a) + dw[1])
        d = RP_ + et
        u = np.nonzero((x >= bp[0] - d) & (x <= bp[2] + d) & (y >= bp[1] - d) & (y <= bp[3] + d))
        H[u] |= shapely.dwithin(pl, shapely.points(x[u], y[u]), d - 0.01)
    return H


@lru_cache(None)
def pin_lift(psi, k, more=0.0):
    """진자가 psi 도 기울었을 때 진자 꼬치가 팔 k 의 아래 끝 핀을 밀어 든 각(안 닿으면 빼기). more: 꼬치와 핀 사이가 벌어진 양(오차)"""
    s = SG[k]
    p = np.array(pol(LT, -90 + psi, (0.0, CH + S_UP)))
    lo, hi = -6.0, 12.0
    for _ in range(40):
        m = (lo + hi) / 2
        q = turn_pt((s * PIN_X, PIN_Y), s * m, CO[k])
        lo, hi = (lo, m) if s * (q[0] - p[0]) > 0 and math.dist(p, q) >= K.SKEWER_D / 2 + PIN_R - more else (m, hi)
    return hi


class Beat:
    """바퀴(추에 밀려 way 쪽으로 늘 돌려고 함)와 두 팔(제 무게로 내려오려 함), 진자의 차례 풀이"""

    def __init__(self, et=0.0, ep=0.0, dw=(0.0, 0.0), rest=0.0, more=0.0, tw=0.0):
        self.m = {k: block_map(k, et, ep, dw, tw if k == "A" else 0.0) for k in KS}
        self.rest, self.more = self.ib(rest), more

    @staticmethod
    def ib(b):
        return int(round((b - B0) / DB))

    def hit(self, k, p, b):
        return b >= NB or self.m[k][p % NP, b]

    def drop(self, k):
        while self.b[k] > self.goal[k] and not self.hit(k, self.p, self.b[k] - 1):
            self.b[k] -= 1

    def spin(self, way, far=95.0):
        """막힐 때까지 바퀴를 돌림. far 도 넘게 가면 거짓(달아남)"""
        for _ in range(int(far / DP)):
            n = {}
            for k in KS:
                u = next((u for u in range(GRIP + 1) if not self.hit(k, self.p + way, self.b[k] + u)), None)
                if u is None:
                    return True
                n[k] = self.b[k] + u
            self.b.update(n)
            self.p += way
            for k in KS:
                self.drop(k)
        return False

    def run(self, psis, way=1, log=None, far=95.0):
        """진자 각을 psis 로 차례로 옮김. (까닭 또는 "", 바퀴 각들, 놓아준 들림들, 되밀린 각의 최대)"""
        self.b, self.goal = {k: NB - 2 for k in KS}, {k: self.rest for k in KS}
        self.p = int(round((-50.0 if way > 0 else -8.0) / DP))
        for k in KS:
            self.drop(k)
        if not self.spin(way, far):
            return "달아남(처음)" if way < 0 else "처음에 안 걸림", [], [], 0.0
        out, rel, back, top = [], [], 0.0, self.p
        for psi in psis:
            for k in KS:
                g = max(self.rest, self.ib(max(pin_lift(psi, k, self.more), B0)))
                self.goal[k] = g
                while self.b[k] < g:                  # 진자가 팔을 듦. 다리가 끼면 바퀴가 물러남
                    self.b[k] += 1
                    n = 0
                    while self.hit(k, self.p, self.b[k]):
                        self.p -= way
                        n += 1
                        if n > 15:
                            return f"진자 {psi:.1f}도에서 낌", out, rel, back
                self.drop(k)
            p0 = self.p
            if not self.spin(way, far):
                return f"진자 {psi:.1f}도에서 풀려 달아남", out, rel, back
            if abs(self.p - p0) * DP > 25.0:
                rel.append(max(self.b[k] for k in KS if self.goal[k] > self.rest) * DB + B0 if any(self.goal[k] > self.rest for k in KS) else 0.0)
            top = min(top, self.p) if way < 0 else max(top, self.p)
            back = max(back, abs(self.p - top) * DP)
            out.append(self.p * DP)
            if log is not None:
                log.append((psi, self.p * DP, *(self.b[k] * DB + B0 for k in KS)))
        return "", out, rel, back


def sway(a, n=2, step=0.2):
    """진자를 한쪽 a 도까지 n 번 왕복(가운데에서 오른쪽으로 떠남)"""
    m = int(round(a / step))
    one = np.concatenate([np.linspace(0, a, m + 1)[:-1], np.linspace(a, -a, 2 * m + 1)[:-1], np.linspace(-a, 0, m + 1)[:-1]])
    return np.concatenate([np.tile(one, n), [0.0]])


@lru_cache(None)
def beat():
    """그린 대로의 한 왕복: (진자 각, 바퀴 각, 오른팔 들림, 왼팔 들림)의 줄. 가운데에서 떠나 두 번째 왕복"""
    log, p = [], sway(AMP - 0.05, 2, 0.05)
    why, *_ = Beat().run(p, log=log)
    if why:
        raise RuntimeError(why)
    return log[len(log) // 2:]


def state(s):
    """한 왕복을 1 로 본 자리 s 에서 (진자 각, 바퀴 각, 오른팔 들림, 왼팔 들림). 닿기 조금 앞"""
    q = beat()
    i = int(round((s % 1.0) * (len(q) - 1)))
    psi, phi, a, b = q[i]
    f = lambda k, v: max(v + (0.06 if v > 0.01 else 0.02), pin_lift(psi, k) + 0.02)      # noqa: E731
    return psi, phi - 0.12 + PIT * math.floor(s), f("A", a), f("B", b)


@lru_cache(None)
def leg(e=0.0):
    """뒤 바퀴의 다리 하나(끝의 둥글림 가운데가 +x 축 위, 도는 쪽인 반시계 방향이 위). 끝이 앞으로 숙은 갈고리라 멈춤의 면이 다리에 안 닿음"""
    g = Polygon([(6.0, 7.0), (15.0, 1.5), (24.0, -1.7), (RC - 6.0, -4.6), (RC, 0.0), (RC, -9.5), (24.0, -11.2), (15.0, -9.3), (9.0, -13.0), (2.0, -13.0)]).buffer(-1.0).buffer(1.0, 16)
    return leg_tip(g, e)


@lru_cache(None)
def leg_front(e=0.0):
    """앞 바퀴의 다리 하나: 끝은 뒤 바퀴와 같고, 가운데는 핀이 밀지 않을 때의 팔레트가 보이게 도는 쪽으로 휨"""
    g = Polygon([(3.0, 5.5), (10.0, 6.6), (16.0, 10.4), (23.5, 7.0), (RC - 6.0, -4.6), (RC, 0.0), (RC, -9.5), (26.0, -7.5), (20.0, 0.3), (14.5, 0.1), (10.4, -6.2), (8.0, -9.0), (2.0, -9.0)]).buffer(-1.5).buffer(1.5, 16).buffer(8.0, 32).buffer(-8.0, 32)
    return leg_tip(g, e)


def leg_tip(g, e):
    tip = unary_union([circ(RT, (RC, 0.0)), circ(1.2, (RC - 4.6, -4.7)), circ(1.6, (RC - 1.8, -7.6))]).convex_hull
    g = unary_union([g.intersection(circ(R)), tip])
    return g.buffer(e, 16) if e else g


def webs():
    """핀 셋을 가운데 통에 잇는 낮은 살(바퀴 각 0). 팔레트는 이 살의 바깥에서만 움직임"""
    return unary_union([rot(box(0.0, -WEB_W / 2, WEB_R, WEB_W / 2), PA["A"] + PIT * k) for k in range(3)])


def ring_(prof, c=(0.0, 0.0), n=128):
    """[(반지름, 높이)] 옆모습을 세운 축으로 한 바퀴 돌린 고리"""
    return K.CM.cross_section(Polygon(prof)).revolve(n).translate((*c, 0.0))


def pin_at(k, phi=0.0):
    """핀 k 의 가운데(바퀴 축이 원점)"""
    return pol(RPC, PA["A"] + PIT * k + phi)


@lru_cache(None)
def stop_frame(k):
    """멈춤의 틀(팔이 쉬는 자세): (걸리는 자리의 다리 끝 가운데, 팔 축에서 거기로 가는 쪽, 들리는 쪽, 팔 축에서의 거리)"""
    c = np.array(CO[k])
    q = turn_pt(pol(RC, TH[k]), -SG[k] * B_LIFT, c)
    L = float(np.linalg.norm(q - c))
    u = (q - c) / L
    return q, u, np.array([-u[1], u[0]]) * SG[k], L


@lru_cache(None)
def stop(k, e=0.0):
    """멈춤 D(오른팔)·E(왼팔): 팔 축을 가운데로 한 원호 면에 다리 끝이 걸리고, 뒤쪽은 빗면이라 거꾸로 돌 때는 다리가 팔을 밀어내며 지나감"""
    q, u, v, L = stop_frame(k)
    c, w, s = np.array(CO[k]), OUT[k], SG[k]
    a0, rl, el = math.atan2(u[1], u[0]), L + w * RT, B_LOCK * DEG * L
    face = [(c[0] + rl * math.cos(a0 + s * h / L), c[1] + rl * math.sin(a0 + s * h / L)) for h in np.linspace(-el, 9.0, 24)]
    P = lambda a, b: tuple(q + w * (RT + a) * u + b * v)                      # noqa: E731
    h = BEH[k]
    g = Polygon([*face, P(h, 9.0), P(h, -el + h * math.tan(BEV[k] * DEG))]).buffer(0)
    g = g.buffer(-0.5, 16).buffer(0.5, 16)
    return g.buffer(e, 16) if e else g


@lru_cache(None)
def smooth_line(k):
    """팔의 가운데 선을 매끈하게(카트멀롬)"""
    p = np.array([BOW[0], *BOW, BOW[-1]], float) * np.array([SG[k], 1.0])
    out = [p[1]]
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        out += [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3) for t in np.linspace(0, 1, 13)[1:]]
    return LineString([tuple(q) for q in out])


def window(e=0.0):
    """진자 막대의 창(가운데가 원점, 모서리가 둥근 네모에 가까운 타원). e: 둘레로 넓힌 양"""
    q = np.radians(np.arange(0, 360, 2.0))
    c, s = np.cos(q), np.sin(q)
    x, y = (np.sign(v) * np.abs(v) ** (2 / 2.8) for v in (c, s))
    return Polygon(np.c_[WIN_X * x, np.where(y > 0, WIN_U, WIN_D) * y]).buffer(e, 24)


@lru_cache(None)
def sweeps():
    """두 팔이 쓸고 지나가는 데(뒤판에서)"""
    return [shift(unary_union([rot(arm_plan(k), SG[k] * t, CO[k]) for t in np.linspace(-0.8, B_X, 27)]), W) for k in KS]


@lru_cache(None)
def recess():
    """받침판을 얇게 판 자리: 다리와 두 멈춤이 지나는 데"""
    s = [shift(unary_union([rot(stop(k), SG[k] * t, CO[k]) for t in np.linspace(-0.8, B_X, 14)]), W).buffer(2.0) for k in "B"]
    return unary_union([circ(R + CL_W, W, 180), s[0]]).buffer(2.0).buffer(-2.0)


def touch(g, o):
    """점 o 에서 윤곽 g 의 가장 가까운 점과, 바퀴가 g 를 미는 쪽"""
    p = np.array(nearest_points(g, Point(*o))[0].coords[0])
    n = p - np.array(o)
    return p, n / np.hypot(*n)


def push_turn(k, p, n, way, mu):
    """바퀴가 way 쪽으로 돌며 자리 p 에서 팔 k 를 쪽 n 으로 1 로 밀 때 (바퀴를 막는 돌림힘, 팔을 드는 돌림힘). 닿는 자리와 두 꼬치의 마찰까지"""
    t = np.array([-n[1], n[0]])
    t = t * np.sign(t @ (way * np.array([-p[1], p[0]])) or 1.0)
    F, q = n + mu * t, p - np.array(CO[k])
    f = float(np.hypot(*F)) * mu * K.TURN_D / 2
    return (p[0] * F[1] - p[1] * F[0]) * way + f, (q[0] * F[1] - q[1] * F[0]) * SG[k] - f


@lru_cache(None)
def slide_lock():
    """바퀴가 팔을 미는 모든 자리에서 잠기기 시작하는 마찰: {경우: (마찰, 본 자리 수)}. 앞으로 돌 때 핀이 팔레트를, 거꾸로 돌 때 다리 끝이 멈춤의 빗면을, 핀이 팔레트의 빗면을 밂. 윤곽 오차 0, +0.3, -0.3 과 바퀴 축이 0.4 밀린 네 쪽까지"""
    out = {}
    mus = np.arange(0.3, 2.0, 0.01)
    for k in KS:
        for nm, way in (("앞으로 돌며 핀이 팔레트를", 1), ("거꾸로 돌며 핀이 팔레트를", -1), ("거꾸로 돌며 다리가 멈춤을", -1)):
            leg_, worst, cnt = "다리" in nm, 9.0, 0
            for e in (0.0, 0.3, -0.3):
                g, r, rr, a0 = (stop(k, e), RT + e, RC, TH[k]) if leg_ else (pallet(k, e), RP_ + e, RPC, PA[k])
                for dw in ((0, 0), (OFF, 0), (-OFF, 0), (0, OFF), (0, -OFF)):
                    b = -REST_E
                    seq = np.arange(D0[k] + 20.0, 0.1, -0.5) if way > 0 else np.arange(-60.0, 61.0, 0.5)
                    for d in seq:
                        o = np.array(pol(rr, a0 - d)) + np.array(dw)
                        b0 = b = -REST_E
                        while b < 10.0 and rot(g, SG[k] * b, CO[k]).distance(Point(*o)) < r - 0.005:
                            b += 0.05
                        if b == b0 or b >= 10.0:
                            continue
                        p, n = touch(rot(g, SG[k] * b, CO[k]), o)
                        if n @ (way * np.array([-p[1], p[0]])) < 0.02 * np.hypot(*p):      # 바퀴가 안 미는 자리(면을 나란히 스침)
                            continue
                        cnt += 1
                        for mu in mus:
                            if push_turn(k, p, n, way, mu)[1] <= 0:
                                worst = min(worst, float(mu))
                                break
            out[f"{'오른팔' if k == 'A' else '왼팔'}: {nm}"] = (worst, cnt)
    return out


def bow(g, path, tip, d, th, n=240):
    """휜 막대 g(두께 th: 수 또는 자리의 함수)의 끝 tip 을 d 쪽으로 1 로 밀 때의 무르기 mm/N(가운데 선 path 를 따라 굽힘·늘어남·전단. 속까지 꽉 찬 것으로 보아 굳은 쪽)"""
    L, c, tip = path.length, 0.0, np.array(tip)
    for i in range(n):
        a, p, b = (np.array(path.interpolate(L * (i + j) / n).coords[0]) for j in (0.0, 0.5, 1.0))
        t = (b - a) / np.hypot(*(b - a))
        v = np.array([-t[1], t[0]])
        w = max(_cut(g, p, v), 0.3)
        r, th_ = tip - p, float(th(*p)) if callable(th) else th
        c += L / n * ((r[0] * d[1] - r[1] * d[0]) ** 2 / (E_PLA * th_ * w ** 3 / 12) + (d @ t) ** 2 / (E_PLA * th_ * w) + 1.2 * (d @ v) ** 2 / (G_PLA * th_ * w))
    return c


def _cut(g, p, v):
    """점 p 를 지나 v 쪽으로 자른 토막 가운데 p 에 가장 가까운 것의 길이"""
    q = LineString([tuple(p - 12 * v), tuple(p + 12 * v)]).intersection(g)
    return min((h for h in getattr(q, "geoms", [q])), key=lambda h: h.distance(Point(*p))).length


@lru_cache(None)
def give():
    """{A·B: (다리의 무르기, 팔의 무르기)} mm/N. 다리는 바퀴 통에서 끝까지 휘는 보, 팔은 꼬치에서 멈춤까지 휜 보. 바퀴 꼬치·팔 꼬치·실·추 통은 안 늘어나는 것으로 봄"""
    out = {}
    for k in KS:
        g = rot(wheel_plan(k), 0.0 - LG[k])
        a = max(bow(g, LineString([(12.0, -3.5), (24.0, -5.0), (RC, -0.5)]), (RC, 0.0), np.array([0.0, 1.0]), WZ[k][1] - WZ[k][0]), 0.0)
        q, u, v, _ = stop_frame(k)
        ln = smooth_line(k)
        s = ln.project(Point(*(q + 9.0 * v)))
        pts = [ln.interpolate(s * i / 40).coords[0] for i in range(41)] + [tuple(q + 2.0 * v)]
        out[k] = (a, bow(arm_plan(k), LineString(pts), tuple(q), u, arm_thick(k)))
    return out


# ═════════════════ 조립된 모습 ═════════════════
@lru_cache(None)
def statics():
    b = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    b = b - K.prism(unary_union([circ(K.FIT_D / 2, c, 64) for c in pegs_all()]), -20, 20)
    d = {"뒤판": b, "바닥판": mf.Manifold.cube((240, K.BASE_TOP, 96)).translate((-120, 0, -33)), "받침판": base_asm(), "덮개": hood_asm()}
    d.update({f"꼬치 {h}": sk(K.hole(h), -K.BOARD_T, SK_B - K.BOARD_T) for h in H_B})
    d.update({f"팔 꼬치 {H_C[k]}": sk(CA[k], -K.BOARD_T, SK_C - K.BOARD_T) for k in KS})
    d.update({"도르래 꼬치": sk(PL, -K.BOARD_T, SK_P - K.BOARD_T), "바퀴 꼬치": sk(W, 0.0, SK_W)})
    return d


def movers(s):
    psi, phi, a, b = state(s)
    return {"뒤 바퀴": wheel_asm(phi), "앞 바퀴": front_asm(phi), "오른팔": arm_asm("A", a), "왼팔": arm_asm("B", b), "진자": swing(lever_make(), psi), "진자 꼬치": tongue_asm(psi), "손잡이": swing(knob_make(), psi, (0.0, -LB)), "빗장": lock_asm(psi),
            "도르래": pulley_asm(0.0 - phi), "추 통": cup_asm(CUP_Y - DROP1 * s)}


# ═════════════════ 물림 검사(뽑기 오차와 틈의 가장 나쁜 때) ═════════════════
OFF, REST_E, PIN_E = 0.4, 0.6, 0.6                    # 두 축이 구멍 틈만큼 반대로 밀린 양, 받침에 쉬는 각의 오차(도), 진자 꼬치와 핀 사이의 오차(mm)
TW = 2.0                                              # 두 바퀴를 묶는 혀의 틈(한쪽 0.15 에 뽑기 몫 0.1)만큼 앞 바퀴가 뒤처지는 가장 큰 각(도)
FAR = 1.25                                            # 그린 대로의 바퀴와 두 팔에서 축 사이가 이만큼(뽑기 오차 0.3 의 4배 넘게) 틀려도 되는지 봄


def mesh_run(et, ep, off=OFF):
    """바퀴가 et, 팔이 ep 만큼 둘레로 통통할 때, 바퀴 축이 네 쪽으로 off 밀리고, 두 팔이 쉬는 각과 핀의 틈이 틀리고, 앞 바퀴가 묶는 자리의 틈만큼 뒤처지고, 덜 흔들거나 더 흔들 때: [(경우, 까닭 또는 "", 한 왕복에 간 각, 되밀린 각, 놓아준 들림들)]"""
    out = []
    for i, d in enumerate(((0, 0), (off, 0), (-off, 0), (0, off), (0, -off))):
        for j, (rest, more, a) in enumerate(((-REST_E, PIN_E, AMP - 0.4), (REST_E, -PIN_E, AMP_X), (REST_E, PIN_E, AMP - 0.4), (-REST_E, -PIN_E, AMP_X)) if off == OFF else ((0.0, 0.0, AMP - 0.4), (0.0, 0.0, AMP_X))):
            tw = TW * ((i + j) % 2)
            why, f, rel, back = Beat(et, ep, d, rest, more, tw).run(sway(a, 2, 0.2))
            out.append((f"바퀴 {et:g}, 팔 {ep:g}, {d[0]:g}, {d[1]:g} 밀림, 받침 {rest:g}도, 핀 {more:g}, 앞 바퀴 {tw:g}도 뒤처짐, {a:.1f}도", why, 0.0 if why else f[-1] - f[len(f) // 2], back, rel))
    return out


def rewind_run(et, ep):
    """진자를 가운데나 두 끝에 세워 둔 채 바퀴를 거꾸로 당길 때 막힘없이 도는가: [(경우, 도는가, 까닭)]"""
    out = []
    for i, d in enumerate(((0, 0), (OFF, 0), (-OFF, 0), (0, OFF), (0, -OFF))):
        for j, (rest, more) in enumerate(((-REST_E, PIN_E), (REST_E, -PIN_E))):
            for a in (0.0, AMP, -AMP):
                why = Beat(et, ep, d, rest, more, TW * ((i + j) % 2)).run([a, a], -1, far=270.0)[0]
                out.append((f"{et:g}, {ep:g}, {d}, {rest:g}, {more:g}, 진자 {a:g}도", "달아남" in why, why))
    return out


def both_ways(et, ep):
    """앞으로 갈 때와 되감을 때(같은 겹침 표를 나눠 씀)"""
    return mesh_run(et, ep), rewind_run(et, ep)


def held():
    """바퀴를 0.15도마다 세워 두고(바퀴와 팔이 0.3 통통하거나 홀쭉할 때까지) 진자가 팔을 끝까지 들 때 다리나 핀이 팔을 바깥에서 막는 자세를 모두 셈: (막히는 바퀴 자리의 수, 본 자리의 수, 바퀴가 비켜 주면 풀리는 데 드는 가장 큰 각)"""
    n, tot, far = 0, 0, 0.0
    for et, ep in ((0.0, 0.0), (0.3, 0.3), (-0.3, -0.3), (0.3, -0.3), (-0.3, 0.3)):
        for k in KS:
            m, lo, hi = block_map(k, et, ep), Beat.ib(-REST_E), Beat.ib(B_UP)
            for i in range(NP):
                free = ~m[i, lo:hi]
                j = np.nonzero(free)[0]
                tot += 1
                if len(j) and not free[j[0]:].all():
                    n += 1
                    b = lo + j[0] + int(np.argmin(free[j[0]:]))      # 여기서 위로 막힘
                    u = next((u for u in range(1, NP) if not m[(i - u) % NP, b]), NP)
                    far = max(far, u * DP)
    return n, tot, far


# ═════════════════ 무게와 추 ═════════════════
RHO_G, G9 = 1.24e-3, 9.81e-3                          # 플라스틱 1 mm3 의 g, 1 g 의 무게 N
E_PLA, G_PLA = 3500.0, 1300.0                         # 뽑은 플라스틱의 가장 굳은 쪽 값 N/mm2
KINDS = {"뒤 바퀴": wheel_make, "앞 바퀴": front_make, "추 통": cup_make, "오른팔": lambda: arm_raw("A"), "왼팔": lambda: arm_raw("B"), "진자": lever_make, "손잡이": knob_make, "빗장": lock_make, "도르래": pulley_make}


@lru_cache(None)
def heavy(name):
    """벽 4겹에 속 15퍼센트일 때의 (무게 N, 무게 중심 셋)"""
    m, v = KINDS[name](), np.zeros(4)
    b = m.bounding_box()
    for z in np.arange(b[2] + 0.25, b[5], 0.5):
        g = K.D.man_slice(m, float(z))
        for q, s in ((g, 1.0), (g.buffer(-X.WALL), -0.85)):
            if not q.is_empty:
                v += 0.5 * s * q.area * np.array([1.0, q.centroid.x, q.centroid.y, z])
    return float(v[0]) * RHO_G * G9, tuple(v[1:] / v[0])


def mass(name):
    return heavy(name)[0]


def wheels():
    """두 바퀴의 무게 N"""
    return mass("뒤 바퀴") + mass("앞 바퀴")


def weight():
    return mass("추 통") + COINS * COIN_G * G9


def arm_turn(k, b=0.0):
    """팔 k 가 b 도 들렸을 때 제 무게가 팔을 내리는 돌림힘 N mm"""
    w, c = heavy("오른팔" if k == "A" else "왼팔")
    x, y = c[0] - CA[k][0], c[1] - CA[k][1]
    q = SG[k] * b * DEG
    return w * SG[k] * (x * math.cos(q) - y * math.sin(q))


def arm_drag(k, e=0.0, more=()):
    """팔이 꼬치 둘레로 돌 때 마찰 1 의 돌림힘 N mm. more: 더 걸리는 힘들 [(힘, 자리)](팔 축이 원점)"""
    w, c = heavy("오른팔" if k == "A" else "왼팔")
    J = X.Journal((AZ[k][0], AZ[k][0] + 2.0), (AZ[k][1] - 2.0, AZ[k][1]), (K.TURN_D / 2,) * 2, HUB, HUB)
    return J.drag([((0.0, -w, 0.0), (0.0, 0.0, c[2])), *more], e)


def fall_ratio(mu, e=0.0):
    """팔의 무게가 팔을 내리는 돌림힘이 축 마찰의 몇 배인가(두 팔과 들린 각 전체에서 가장 작은 것)"""
    return min(arm_turn(k, b) / (mu * arm_drag(k, e)) for k in KS for b in (0.0, 3.0, 6.0))


def pull_of(mu, e=0.0):
    """추의 무게가 도르래의 마찰을 지나 바퀴 실에 남는 당김 N. e: 작은 홈이 얕게, 큰 홈이 크게 뽑힌 양"""
    p, q = thread_dir()
    d, W0, T = (p - q) / np.hypot(*(p - q)), weight(), weight() * GEAR
    J = X.Journal((ZPU, ZPU + 3.0), (ZPU + PL_T - 3.0, ZPU + PL_T), (K.TURN_D / 2,) * 2, 5.0, RS_F)
    e = abs(e)
    for _ in range(40):                               # 당김과 마찰이 서로 매여 있어 되풀이해 풂
        ld = [((0.0, -W0, 0.0), (0.0, 0.0, Z_CUP)), ((T * d[0], T * d[1], 0.0), (0.0, 0.0, Z_TH)), ((0.0, -mass("도르래"), 0.0), (0.0, 0.0, 12.0))]
        T = max(W0 * (RS + 0.5 - e) - mu * J.drag(ld, e), 0.0) / (RB + 0.5 + e)
    return T


def ramp_lever(k, mu):
    """핀이 팔레트 면을 밀어 팔을 들 때, 팔의 돌림힘 1 을 이기는 데 드는 바퀴의 돌림힘(실제로 닿는 점과 그 자리의 법선으로, 마찰까지. 드는 동안 가장 큰 값)"""
    best = 0.0
    for d in np.linspace(D0[k] - 1.0, 0.2, 40):
        p, n = touch(rot(pallet(k), SG[k] * lift_of(d, k), CO[k]), pol(RPC, PA[k] - d))
        w, a = push_turn(k, p, n, 1, mu)
        best = max(best, w / a if a > 0 else math.inf)
    return best


def drive_ratio(mu, e=0.0):
    """추가 바퀴를 돌리는 돌림힘이 (바퀴 축 마찰의, 축 마찰에 팔을 들어 올리는 몫까지 더한 것의) 몇 배인가"""
    p, q = thread_dir()
    d, T = (q - p) / np.hypot(*(q - p)), pull_of(mu, e)
    J = X.Journal((ZW0, ZW0 + 3.0), (ZHB - 3.0, ZHB), (K.TURN_D / 2,) * 2, R_FL, HUB_W)
    fr = mu * J.drag([((0.0, 0.0 - wheels(), 0.0), (0.0, 0.0, 10.0)), ((T * d[0], T * d[1], 0.0), (0.0, 0.0, Z_TH))], abs(e))
    up = max((arm_turn(k) + mu * arm_drag(k, abs(e))) * ramp_lever(k, mu) for k in KS)
    t = T * (R_S + 0.5 - abs(e))
    return t / fr, t / (fr + up)


def self_run(mu):
    """저절로 가는가: 한 왕복에 두 팔이 진자를 미는 일(바퀴가 든 각만큼 무게가 더 내려가며 한 일)과 진자 축에서 비벼지며 잃는 일 N mm"""
    gain = sum(arm_turn(k) * B_LIFT * DEG for k in KS)
    w = mass("진자") + mass("손잡이") + mass("빗장")
    return gain, mu * w * RJ * 4 * AMP * DEG


# ═════════════════ 다리가 떨어져 치는 힘 ═════════════════


def lock_at(k):
    """다리 끝이 멈춤의 면을 누르는 자리와 미는 쪽, 들리는 쪽(바퀴 축이 원점, 팔이 쉬는 자세의 팔 좌표)"""
    q, u, v, _ = stop_frame(k)
    w = OUT[k]
    return q + w * RT * u, w * u, v


LANDK = (100.0, 300.0, 1000.0, 3000.0, 8000.0)        # 닿는 자리의 굳기 눈금 N/mm(306 과 같은 것을 처음에 정함. 모두 판정에 넣음)


@lru_cache(None)
def knock():
    """({닿는 굳기: 치는 힘 N}, 추가 한 일). 다리가 60도 넘게 헛도는 동안 추가 한 일이 모두 다리·팔·닿는 자리의 휨으로 가는 것으로 봄(마찰로 잃는 일도, 팔을 드는 일도 안 뺌). 다리·팔·닿는 자리가 한 줄로 이어진 하나의 모형"""
    T = weight() * GEAR * (R_S + 0.5)                 # 바퀴를 돌리는 돌림힘
    E, F0 = T * (STEP + 5.0) * DEG, T / RC
    soft, out = min(a + b for a, b in give().values()), {}
    for kc in LANDK:
        k_ = 1 / (1 / kc + soft)
        out[kc] = F0 + math.sqrt(F0 * F0 + 2 * k_ * E)
    return out, E


def bounce_many(mu, k, W0, Ia, Iw, Ta, rt, LIFT_, HREL, REST, who, wm, zc, zp, kr, dt=5e-6):
    """시간 흉내(여러 경우를 한꺼번에): 추·실·도르래·바퀴와 팔 하나. 다리가 60도 떨어지며 핀이 팔을 들고, 다리 끝이 멈춤을 칠 때 팔이 튀어 오름. mu 마찰, k 칠 때의 굳기 N/mm, W0 추의 무게, Ia·Iw 팔과 바퀴의 관성, Ta 팔이 내려오는 돌림힘, rt 팔 축에서 멈춤까지, LIFT_ 핀이 드는 길이,
    HREL 다리가 빠지는 길이, REST 팔이 쉬는 자리, who 어느 팔(0 오른팔, 1 왼팔), wm 두 바퀴의 무게. (빠지기까지 남은 길이 mm, 놓쳤나, 걸렸나)"""
    ks, ze = 20.0, 0.15                               # zc, zp: 다리가 멈춤을, 핀이 팔레트를 칠 때의 줄어듦(작을수록 잘 튐), kr 핀이 닿는 자리의 굳기
    q, pr, s0 = (R_S + 0.5) * GEAR / RC, RPC / RC, -STEP * DEG * RC
    mc, mw = W0 / 9.81e3, Iw / (RC * 1e-3) ** 2 * 1e-3
    ma, ga = Ia / (rt * 1e-3) ** 2 * 1e-3, Ta / rt
    grid = np.array([[lift_of(d, q, True) - B_LIFT for d in np.arange(0, 60.6, 0.1)] for q in KS]) * DEG      # 핀이 드는 각(다 들었을 때가 0). 실제 팔레트 비탈 그대로
    rise = np.gradient(grid, 0.1 * DEG * RC, axis=1)

    def ramp(s):
        f = np.clip(-s / RC / DEG * 10.0, 0.0, 604.9)
        i = f.astype(int)
        w = f - i
        return ((1 - w) * grid[who, i] + w * grid[who, i + 1]) * rt, np.where(s < 0, 0.0 - rise[who, i] * rt, 0.0)
    st0, c1 = W0 / ks, np.maximum(1 - 0.5 * mu, 0.5)
    REST = np.maximum(REST, LIFT_ + ramp(np.full(W0.size, s0))[0])         # 팔이 핀에 얹혀 쉬는 때
    n = W0.size
    s = np.full(n, s0)
    vs, vh, vx, x = np.zeros((4, n))
    h = REST + 0.0
    peak, t1 = np.array(h), np.full(n, np.inf)
    missed, t = np.zeros(n, bool), 0.0
    while t < 0.6:
        act = ~missed & (t < t1 + 0.06)
        if not act.any():
            break
        Tn = np.maximum(
            ks * (x - (s - s0) * q + st0)
            + 2 * ze * np.sqrt(ks * mc) * (vx - vs * q), 0.0)
        F = Tn * c1 * q - mu * 2.8 / RC * (Tn * GEAR * c1 + wm) * np.sign(vs)
        A = -ga
        go, sl = ramp(s)
        pen = LIFT_ + go - h
        N = np.where(pen > 0,
                     np.maximum(kr * pen + 2 * zp * np.sqrt(kr * ma)
                                * (sl * vs - vh), 0.0), 0.0)
        fr = mu * N * pr * np.tanh(vs / 2.0)
        F, A = F - N * sl - fr, A + N - fr * sl
        stop = (s > 0) & (h < HREL)
        Ns = np.where(stop,
                      np.maximum(k * s + 2 * zc * np.sqrt(k * mw) * vs, 0.0),
                      0.0)
        F, A = F - Ns, A - mu * Ns * np.tanh(vh / 2.0)
        t1 = np.where(act & stop & np.isinf(t1), t, t1)
        newm = act & (s > 0.5) & (h >= HREL)
        missed |= newm
        act &= ~newm
        vs2 = vs + F / mw * dt
        s2 = s + vs2 * dt
        vh2 = vh + A / ma * dt
        h2 = h + vh2 * dt
        vx2 = vx + (W0 - Tn) / mc * dt
        x2 = x + vx2 * dt
        low = h2 < REST
        h2 = np.where(low, REST, h2)
        vh2 = np.where(low, np.maximum(vh2, 0.0), vh2)
        vs, s = np.where(act, vs2, vs), np.where(act, s2, s)
        vh, h = np.where(act, vh2, vh), np.where(act, h2, h)
        vx, x = np.where(act, vx2, vx), np.where(act, x2, x)
        peak = np.where((s > -0.5) & act, np.maximum(peak, h), peak)
        t += dt
    return HREL - peak, missed, np.isfinite(t1)


def rel0(k):
    """그린 대로의 팔 k 가 다리를 놓아주는 들린 각(윤곽끼리 푼 것. 모서리의 둥글림까지)"""
    return Beat().run(sway(AMP, 1, 0.05))[2]["AB".index(k)]


def inert(name, c=(0.0, 0.0)):
    """축 c 둘레의 관성 kg m2(벽 4겹에 속 15퍼센트, 실제 입체를 0.5 mm 칸으로 잘라 더함)"""
    m, q, out = KINDS[name](), 0.5, 0.0
    b = m.bounding_box()
    x, y = np.meshgrid(np.arange(b[0], b[3], q) + q / 2, np.arange(b[1], b[4], q) + q / 2)
    for z in np.arange(b[2] + 0.5, b[5], 1.0):
        g = K.D.man_slice(m, float(z))
        if not g.is_empty:
            w = np.where(shapely.contains_xy(g, x, y), np.where(shapely.contains_xy(g.buffer(-X.WALL), x, y), 0.15, 1.0), 0.0)
            out += (w * ((x - c[0]) ** 2 + (y - c[1]) ** 2)).sum() * q * q
    return float(out) * RHO_G * 1e-9


def release(n=4000):
    """다리가 떨어져 걸릴 때 놓치는가: 마찰 0.1~0.77, 치는 자리의 굳기 50~8000, 팔의 관성 0.85~1.2배, 동전 하나 더, 바퀴와 팔의 윤곽 0.3, 축 사이 0.4, 팔이 쉬는 각의 오차를 마구 섞은 n 가지. (본 가지 수, 놓친 수, 안 걸린 수, 빠지기까지 남은 가장 작은 길이 mm, 그때의 걸리는 깊이, 튄 길이의 최대)"""
    rng = np.random.default_rng(311)
    u = lambda a, b: rng.uniform(a, b, n)                                      # noqa: E731
    edge = lambda a: a * np.where(rng.random(n) < 0.5, rng.choice([-1.0, 1.0], n), rng.uniform(-1, 1, n))      # noqa: E731    절반은 오차의 맨 끝
    who, mu, k = rng.integers(0, 2, n), rng.choice([0.1, 0.2, 0.5, 0.77], n), np.exp(u(math.log(50.0), math.log(8000.0)))
    W0 = weight() + COIN_G * G9 * rng.integers(0, 2, n)
    et, ep, dx, dy, rest, ia = edge(0.3), edge(0.3), edge(OFF), edge(OFF), edge(REST_E), u(0.85, 1.2)
    pick = lambda f: np.array([f(q) for q in KS])[who]                         # noqa: E731
    L = pick(lambda q: stop_frame(q)[3])
    Iw = inert("뒤 바퀴") + inert("앞 바퀴") + inert("도르래") * ((R_S + 0.5) / (RB + 0.5)) ** 2
    vx, vy, side = pick(lambda q: stop_frame(q)[2][0]), pick(lambda q: stop_frame(q)[2][1]), pick(lambda q: SG[q])
    H = pick(lambda q: CH - RPC * math.sin(PA[q] * DEG))      # 팔 축에서 핀이 미는 자리까지
    sn, cs = math.sin(LEAD_A * DEG), math.cos(LEAD_A * DEG)
    up = (et + ep + side * (dx * sn - dy * cs)) / sn * L / H      # 핀이 더 드는 길이(팔레트의 면은 눕힌 데서 50도쯤 선 비탈)
    LIFT_ = B_LIFT * DEG * L + up
    HREL = pick(rel0) * DEG * L + et + ep + dx * vx + dy * vy
    left, miss, got = bounce_many(mu, k, W0, ia * pick(lambda q: inert("오른팔" if q == "A" else "왼팔", CA[q])), np.full(n, Iw), pick(arm_turn), L, LIFT_, HREL, rest * DEG * L, who, np.full(n, wheels()), rng.choice([0.07, 0.15], n), rng.choice([0.07, 0.2], n), np.exp(u(math.log(300.0), math.log(8000.0))))
    i = int(np.argmin(np.where(miss, -1.0, left)))
    return n, int(miss.sum()), int((~got).sum()), float(left[i]), float(HREL[i] - LIFT_[i]), float((HREL - LIFT_ - left).max())



def lift():
    """되감는 실을 50 N 으로 당겨도 동전을 하나 더 넣은 추의 무게 중심이 바닥에 놓인 때보다 높이 오를 수 있는 가장 큰 길이. 추 통의 두 실 구멍을 잇는 선의 가운데가 덮개의 실 홈 입구까지 끌려 올라갈 때,
    통을 여러 쪽으로 기울여 보며 받침판·덮개·뒤판과 안 겹치는 가장 높은 자리를 입체로 찾음(거의 같은 높이 0.15 mm 안의 자세 가운데 무게 중심이 가장 높은 것)"""
    n, h = COINS + 1, 4.0                             # 동전 수, 통의 위 끝에서 실 구멍까지
    v, u = CUP_RO ** 2 * CUP_F, (CUP_RO ** 2 - CUP_RI ** 2) * (CUP_H - CUP_F)
    c = (mass("추 통") * (v * CUP_F / 2 + u * (CUP_H + CUP_F) / 2) / (v + u) + n * COIN_G * G9 * (CUP_F + n * COIN_T / 2)) / (mass("추 통") + n * COIN_G * G9)
    S0, lo = statics(), CUP_TOP - 12.0
    fix = (S0["받침판"] + S0["덮개"] + S0["뒤판"]) ^ mf.Manifold.cube((110, 110, 140)).translate((58, lo - 20.0, -30))
    cup = (K.prism(circ(CUP_RO, n=64), 0, CUP_H) - K.prism(circ(CUP_RI, n=64), CUP_F, 99)).translate((0, 0, h - CUP_H))
    out, q, top = [], 1.5, 0.0
    for dx, dz in ((0, 0), (q, 0), (-q, 0), (0, q), (0, -q)):                 # 실이 홈 속에서 쏠리는 자리
        for t in (0, 1, 2, 4, 8, 16, 30, 45, 60):
            for a in range(0, 360, 30) if t else (0,):
                d = np.array([math.sin(t * DEG) * math.cos(a * DEG), math.cos(t * DEG), math.sin(t * DEG) * math.sin(a * DEG)])
                e = np.cross([0.3, 0.2, 1.0], d)
                e /= np.linalg.norm(e)
                m = tf(cup, e, np.cross(d, e), d, (cup_x() + dx, 0.0, Z_CUP + dz))
                y = max(top - 0.15, WING[1] - 12)
                while y <= WING[1] + 8.0 and X.hit(m.translate((0, y, 0)), fix) <= 0.01:
                    y += 0.1
                    top = max(top, y - 0.1)
                    out.append((y - 0.1, y - 0.1 - (CUP_H - h - c) * math.cos(t * DEG) - K.BASE_TOP - c))
    return max(o[1] for o in out if o[0] > top - 0.2)


# ═════════════════ 손 힘 ═════════════════
Z_F = ZL0 - F_R                                       # 진자 축통이 받쳐지는 가장 앞


def tongue_load(mu, T=None):
    """팔 하나를 들어 다리를 놓아줄 때 진자 꼬치가 받는 옆 힘 N: 팔의 무게, 팔 축의 마찰, 다리 끝이 멈춤을 누르며 비벼지는 힘. T: 추 실의 당김(안 주면 추의 무게)"""
    N = (weight() if T is None else T) * GEAR * (R_S + 0.5) / RC
    out = 0.0
    for k in KS:
        p, f, _ = lock_at(k)
        ld = [((N * f[0], N * f[1], 0.0), (p[0] - CO[k][0], p[1] - CO[k][1], sum(WZ[k]) / 2))]
        out = max(out, (arm_turn(k) + mu * (arm_drag(k, 0.3, ld) + N * (stop_frame(k)[3] + RT))) / (CH - PIN_Y))
    return out


def swing_contacts(way=1):
    """진자가 닿을 수 있는 자리 전체(진자 축이 원점)"""
    P = []
    for z, r in ((Z_R, RJ), (ZB, RJ), (ZH0, RJ), (Z_F, RJ)):
        P += [((r * math.cos(a), r * math.sin(a), z), (-math.cos(a), -math.sin(a), 0.0), J_CL) for a in np.radians(np.arange(0, 360, 22.5))]
    P += [((x, y, ZL0), (0, 0, 1), ZL0 - ZH1) for x, y in ((-LV_S, 0), (LV_S, 0), (0, LV_S), (-LV_K / 2, -LB), (LV_K / 2, -LB), (-LV_W2 / 2, -LT), (LV_W2 / 2, -LT), (0, -LEND))]
    P += [((RJ * math.cos(a), RJ * math.sin(a), Z_R), (0, 0, 1), Z_R) for a in np.radians((-20, -50, -90, -130, -160))]
    P += [(((EAR_R - 0.8) * math.cos(a), (EAR_R - 0.8) * math.sin(a), EAR_Z + EAR_T + 0.8), (0, 0, -1), 0.7) for a in np.radians((90 - EAR_A, 90, 90 + EAR_A))]
    return X.Contacts(P, load=((-way * 1.0, 0, 0), (0, -LT, ZT0)), turn=(0, 0, way))


def swing_rows():
    """(잠기는 마찰, 마찰마다의 손 힘): 진자 꼬치 끝에 1 N 짐, 팔 하나를 들어 다리를 놓아주는 힘과 진자의 무게까지"""
    lock, need = {}, {}
    w = [((0, -mass(k), 0), (heavy(k)[1][0], heavy(k)[1][1] - (LB if k == "손잡이" else 0.0), heavy(k)[1][2])) for k in ("진자", "손잡이", "빗장")]
    for way, nm in ((1, "오른쪽으로"), (-1, "왼쪽으로")):
        C, h = swing_contacts(way), X.pushes((0, -LB, ZK - 7.5), (0, -LB, ZK), (way, 0, 0))
        lock[f"진자를 {nm}"] = C.lock(h)
        need[f"진자를 {nm}"] = {m: C.need(m, h, [((-way * (1.0 + tongue_load(m)), 0, 0), (0, -LT, ZT0)), *w]) for m in X.MUS}
    return lock, need


# ═════════════════ 끼임 ═════════════════
CUP_TOP = WING[1] - CUP_H - 0.5                       # 되감는 실을 끝까지 당기면 추 통이 덮개의 도르래 집에 닿는 높이


def nip_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                   # noqa: E731
    cup = unary_union([box(-CUP_RO, 0, CUP_RO, CUP_H), Polygon([(-CUP_RI, CUP_H - 5), (CUP_RI, CUP_H - 5), (0.5, CUP_H - 4 + LOOP), (-0.5, CUP_H - 4 + LOOP)])])
    return {"추 통": ("C", fat(cup), Z_CUP + CUP_RO), "덮개와 받침판": ("fix", fat(outline()), ZH1), "바닥판": ("fix", box(-120, -40, 120, K.BASE_TOP), 63.0), "진자": ("L", fat(lever_plan()), ZK)}


@lru_cache(None)
def nip():
    x = cup_x()
    paths = [X.Path("되감는 실을 당겨 추를 올렸다 내림", lambda t, e: {"C": (0.0, (x, t)), "L": (0.0, S), "손": (0.0, (500.0, t))}, lambda e: K.BASE_TOP + max(e, 0.0) + 0.1, lambda e: CUP_TOP - 2 * max(e, 0.0), "swing", hand=[("손", (0.0, 0.0))], same="실에 매달려 곧게 오르내림"),
             X.Path("진자를 흔듦", lambda t, e: {"C": (0.0, (x, 40.0)), "L": (t, S), "손": (0.0, (500.0, 0.0))}, -AMP_X, AMP_X, "swing", hand=[("L", (0.0, -LT))], same="멈춤에서 멈춤까지 축 둘레로 그냥 돎")]
    return X.Pinch(nip_bodies, paths, plays={"L": [(0, 0.3, 0), (0, -0.3, 0), (0, 0, 0.3), (0, 0, -0.3)], "C": [(0, 5.0, 0), (0, -5.0, 0)]},
                   no_play={"손": "손 자체(몸이 없음)"}, skip={frozenset(("진자", "덮개와 받침판")): "진자는 덮개의 평평한 앞면 앞 0.8 mm 를 나란히 스침. 앞면에 솟은 것이 없음"})


CAGE_H = 0.5


def cage(e=0.3, r=3.75):
    """살창 덮개 안에 손가락이 닿는가: 안 움직이는 것과 진자를 0.5 mm 칸으로 나누고, 다 눌린 가는 손가락 끝(지름 7.5 인 공)의 가운데가 밖에서 이어져 갈 수 있는 자리를 모두 찾음.
    돌려줌 (그 자리에서 반지름 5 손가락에 닿는 바퀴·팔·도르래의 칸 수, 덮개 안으로 들어온 가운데의 수, 밖에서 갈 수 있는 자리 수). 덮개는 창과 홈의 벽마다 e 넓게 뽑힌 것으로. 진자를 가운데와 두 끝에 세워 저마다"""
    lo, n = np.array([-82.0, 0.0, -1.0]), np.array([400, 420, 96])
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

    @lru_cache(None)
    def ball(r_):
        """공의 칸들을 푸리에 변환한 것(한 번만 셈): 칸 반지름, 셈할 크기(잘 나뉘는 수로), 변환"""
        q = int(math.ceil(r_ / CAGE_H))
        g = np.arange(-q, q + 1) * CAGE_H
        B = (g[:, None, None] ** 2 + g[None, :, None] ** 2 + g[None, None, :] ** 2) <= r_ * r_
        good = sorted(2 ** a * 3 ** b * 5 ** c for a in range(1, 10) for b in range(4) for c in range(3))
        sh = [next(s for s in good if s >= int(a) + 2 * q) for a in n]
        return q, sh, np.fft.rfftn(B.astype(np.float32), sh, (0, 1, 2))

    def fat(V, r_):
        ax_ = (0, 1, 2)
        q, sh, fb = ball(r_)
        F = np.fft.irfftn(np.fft.rfftn(V.astype(np.float32), sh, ax_) * fb, sh, ax_)
        return F[q:q + n[0], q:q + n[1], q:q + n[2]] > 0.5
    S0, tot = statics(), np.zeros(3, int)
    still = vox([*(S0[k] for k in S0 if k != "덮개"), hood_asm(e)])
    room = shapely.contains_xy(cavity(), XX, YY)[:, :, None] & (zs < ZH0)
    turning = vox([*(w(a) for a in range(0, 120, 20) for w in (wheel_asm, front_asm)), pulley_asm(0.0)])
    for s in (0.0, 0.25, 0.75):                       # 가운데, 오른쪽 끝, 왼쪽 끝
        q = movers(s)
        free = ~fat(still | vox([q["진자"], q["진자 꼬치"], q["손잡이"]]), r)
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
        mv = turning | vox([q["오른팔"], q["왼팔"]])
        tot += np.array([(mv & fat(at, 5.0)).sum(), (at & room).sum(), at.sum()])
    return tuple(int(v) for v in tot)


def openings():
    """덮개의 트인 데를 입체에서 바로 잼: (앞판을 0.5 mm 마다 자른 단면에서 진자 축통 구멍을 뺀 구멍들의 가장 큰 내접원 지름을 가장 좁은 단면에서, 벽에서 실이 나오는 홈의 폭의 최대, 진자가 축통 구멍을 못 가리는 넓이)"""
    m, best = hood_asm(), 99.0
    for z in np.arange(ZH0 + 0.05, ZH1, 0.5):
        g = outline().difference(K.D.man_slice(m, float(z)).buffer(0.001))
        best = min(best, max(2 * shapely.maximum_inscribed_circle(q.simplify(0.002), 0.005).length + 0.02 for q in getattr(g, "geoms", [g]) if q.area > 0.5 and not q.contains(Point(*S))))
    side, x = 0.0, cup_x()
    for z in np.arange(ZB + 0.25, ZH0, 0.5):
        g = K.D.man_slice(m, float(z))
        for c in (LineString([(1.0 - XO, YB + 5), (1.0 - XO, YT - 5)]), LineString([(XO + 5.0, WING[1] + 1.0), (WING[2] - 1.0, WING[1] + 1.0)])):
            c = c.difference(g)
            side = max([side, *(q.length for q in getattr(c, "geoms", [c]))])
    bare = max(key_hole().buffer(0.3).difference(rot(lever_plan(), t)).area for t in np.linspace(-AMP_X, AMP_X, 13))
    return best, side, bare


# ═════════════════ 부러지지 않는가 ═════════════════
H50 = X.HOLD
SIDE = Z_F - Z_R                                      # 축통의 두 받침 사이
M_TIP = H50 * math.hypot(WIN_X + WIN_B, ZL1 - Z_F)     # 진자의 가장 넓은 데(창의 옆)를 앞으로, 가장 나쁘게 비스듬히 당길 때 축통 뿌리의 굽힘. 아래 끝을 앞으로 당기는 힘은 빗장이 덮개에 걸려 바로 받음(축통이 구멍 틈만큼 기울어 닿기 전에 빗장이 먼저 걸림)
ONE = 2.4                                             # 막대가 축통의 한쪽에서만 이어져 뿌리의 그쪽에 응력이 몰리는 몫: 온 둘레로 이어진 판으로 푼 값(post_fe)의 몇 배(입체 유한 요소 14.0~15.9 대 6.3~6.9 에서)
TOOTH = H50 * (R_S + 0.5) / RC                        # 되감는 실을 50 N 으로 당길 때 다리 끝이 멈춤의 빗면을 미는 힘(추를 당길 때는 도르래 때문에 이보다 약함)


def hub_gain(lo, hi):
    """축통의 층 단면(가는 틈, 벽 4겹 밖의 무른 속)을 입체에서 잘라, 앞으로 당기는 굽힘의 응력이 속까지 찬 단면의 몇 배인가: 높이 lo~hi 에서 가장 큰 값"""
    m, best = lever_make(), 1.0
    q = np.arange(-RJ - F_R, RJ + F_R, 0.05) + 0.025
    x, y = np.meshgrid(q, q)
    for z in np.arange(lo, hi, 0.3):
        g = K.D.man_slice(m, float(z))
        full = unary_union([Polygon(v.exterior) for v in getattr(g, "geoms", [g])]).intersection(circ(RJ + F_R))
        g = g.intersection(full)
        E = np.where(shapely.contains_xy(g, x, y), np.where(shapely.contains_xy(g.buffer(-X.WALL), x, y), X.SOFT, 1.0), 0.0)
        best = max(best, float((shapely.contains_xy(full, x, y) * y * y).sum() / (E * y * y).sum()))
    return best


def fe_hub():
    """진자 축통(층 사이): 진자의 맨 아래 끝을 앞으로 당길 때. 굽힘은 덮개 구멍의 앞 모서리까지 그대로이고 거기서 뒤 받침까지 곧게 줄어듦. 축통 속과 막대 위 끝(축에서 위아래로)은 가는 틈이 벽을 촘촘히 내어 꽉 참"""
    f, a = F_R, np.linspace(0, math.pi / 2, 9)
    u0 = ZL1 - ZL0
    prof = [(RJ + f * (1 - math.sin(t)), u0 + f * (1 - math.cos(t))) for t in a] + [(RJ, ZL1 - Z_R)]
    M = lambda u: M_TIP * np.clip((ZL1 - np.asarray(u, float) - Z_R) / SIDE, 0.0, 1.0)      # noqa: E731
    r = X.post_fe(prof, [], u0, 0.0, M, {"뿌리": (u0, u0 + 6.0), "축통": (u0 + 6.0, ZL1 - Z_R - 2.0)}, pull=H50, zone=[(0.0, LV_S, 2.0, u0 + f), (0.0, RJ, u0, ZL1 - Z_R)])
    out = []
    for nm, lo, hi in (("뿌리", ZL1 - u0 - 6.0, ZL0), ("축통", Z_R + 2.0, ZL1 - u0 - 6.0)):      # 유한 요소는 속까지 찬 기둥이라, 틈과 무른 속이 빼는 몫을 실제 단면으로 곱함
        v, k = r[nm], hub_gain(lo, hi)
        k *= ONE if nm == "뿌리" else 1.0
        s = v["s"] * k
        out.append({**v, "s": s, "ok": v["conv"] and s <= X.LIM_X, "text": f"{s:.2f}(속까지 찬 축통 {v['text']}, 가는 틈과 무른 속이 뺀 몫{' x 막대가 한쪽에서만 이어진 몫' if nm == '뿌리' else ''} {k:.2f}배)"})
    return tuple(out)


def bar_plan():
    return big(lever_plan().difference(circ(KR + KN_CL, (0, -LB), 96)).difference(circ(K.FIT_D / 2, (0, -LT), 64)).difference(lock_hole()))


def fe_bar(k):
    """진자 막대(3 은 0 과 같은 셈에서 틈이 없는 위쪽을 속이 무른 판으로 본 것): 0 맨 아래 끝·창의 옆·손잡이의 위와 아래를 저마다 앞으로 당길 때(판 셈. 축통은 붙들고 빗장이 앞에서 걸림), 1 손잡이를 옆으로 밀 때(평면, 꼬치가 홈 끝에 막힘), 2 진자 꼬치 구멍 둘레(맨 아래 끝을 옆으로 밀 때 꼬치가 비스듬히 버티며 앞쪽 반 두께를 누름)"""
    t = ZL1 - ZL0
    if k in (0, 3):
        ring = circ(KF + KN_CL, (0, -LB), 48)
        g = Polygon(big(lever_plan()).exterior)
        r = XP.plate_fe(g, [circ(KR + KN_CL, (0, -LB), 48), win_hole(), lock_hole()], [(None, t), (ring, t - seat_z())], [("고정", circ(RJ, (0, 0), 48)), *(("받침", LineString([(-LK_T / 2, -LK + h), (LK_T / 2, -LK + h)])) for h in (-LK_B / 2 + 1.0, LK_B / 2 - 1.0))],
                                  [((0.0, -LT), H50 * (LEND - LK) / (LT - LK), 10.0), ((WIN_X + WIN_B / 2, WIN_C), H50, 8.0), ((0.0, -LB - 17.0), H50, 10.0), ((0.0, -LB + 17.0), H50, 10.0)], each=True, ban=[box(-99, SLIT_Y, 99, 99) if k == 0 else box(-99, -300, 99, SLIT_Y)])
        return packed(r) if k == 0 else r
    if k == 1:
        return packed(X.plane_fe(bar_plan(), [("edge", (KR + KN_CL, -LB), (H50, 0.0), 4.0), ("bore", (0.0, -LT), (0.0 - H50 * LB / LT, 0.0), K.FIT_D / 2)], [(circ(RJ), 1, 1)], t, near=1.5))
    F = H50 * LEND / LT
    M = F * (ZL0 - ZH1 + 2.0 + t / 2)
    g = big(bar_plan().intersection(box(-30, -LEND - 1, 30, -LT + 13.0)))
    return X.plane_fe(g, [("bore", (0.0, -LT), (F / 2 + M / (2 * t / 3), 0.0), K.FIT_D / 2)], [(box(-30, -LT + 11.0, 30, -LT + 14.0), 1, 1)], t / 2, near=1.5, cells=1500)


def blow():
    """다리와 멈춤을 셈할 힘: 떨어져 치는 힘(굳기 눈금 전체에서 가장 큰 것)의 1.5배와 실을 50 N 으로 당기는 힘 가운데 큰 것"""
    return max(1.5 * max(knock()[0].values()), TOOTH)


KEY_AT = 7.0                                          # 혀가 구멍의 옆면을 누르는 자리의 반지름(틈만큼 돌아가 바깥쪽이 닿음)


def fe_leg(k, leg_=0):
    """온 바퀴의 다리 층: 다리 끝을 멈춤이 미는 쪽으로. A 앞 바퀴는 뒤 바퀴의 세 혀가 구멍의 옆면을 밀어 버팀(leg_: 세 다리 가운데 어느 것이 걸렸나. 혀가 120도마다라 셋이 같고, 표시 구멍이 있는 0 이 가장 약함), B 뒤 바퀴는 실이 감기는 통이 붙은 가운데가 두꺼움"""
    T = np.array(pol(RC, TH[k]))
    d = np.array(CO[k]) - T
    d = OUT[k] * d / np.hypot(*d)
    F, tip = blow(), tuple(T - d * RT)
    g = rot(wheel_plan(k), TH[k] - LG[k])
    if k == "B":
        th = lambda x, y: np.where(np.hypot(np.asarray(x, float), np.asarray(y, float)) < R_S, ZFL - ZW0, ZLG - ZW0)      # noqa: E731
        return X.plane_fe(g.difference(circ(K.TURN_D / 2)), [("edge", tip, tuple(d * F), 0.9)], [(circ(7.0), 1, 1)], th, near=1.5, cells=2500)
    # 앞 바퀴: 붙드는 데 없이, 세 혀가 저마다 옆면을 누르기만 하는 힘(마찰 없이 힘과 돌림힘이 맞는 하나뿐인 답)으로 버팀
    g = rot(g, LG[k] + PIT * leg_ - TH[k]).difference(circ(NOSE[1])).difference(rot(circ(1.6, (21.0, 3.0), 24), LG[k]))
    a = (LG[k] + PIT * leg_ - TH[k]) * DEG
    q = lambda v: np.array([v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a)])      # noqa: E731
    p, f, hole, lug = q(tip), q(d * F), front_hole(), lugs()
    s, side = -np.sign(p[0] * f[1] - p[1] * f[0]), []
    for t in TON_A:
        e = np.array([math.cos(t * DEG), math.sin(t * DEG)])
        n = s * np.array([-e[1], e[0]])
        side.append((KEY_AT * e - (TON_W / 2 + TON_C) * n, n))
    A = np.array([[n[0], n[1], c[0] * n[1] - c[1] * n[0]] for c, n in side]).T
    push = np.linalg.solve(A, [0.0 - f[0], 0.0 - f[1], f[1] * 0.0 - (p[0] * f[1] - p[1] * f[0])])

    def th(x, y):                                     # 자리마다 실제 두께: 다리 층, 턱이 붙은 데, 혀 자리(앞 살만)
        x, y = np.asarray(x, float), np.asarray(y, float)
        return np.where(shapely.contains_xy(hole, x, y), ZW1 - ZHB - SOCK, np.where(shapely.contains_xy(lug, x, y), ZW1 - LUG_Z, ZW1 - ZF0))
    return X.plane_fe(g, [("edge", tuple(p), tuple(f), 0.9), *(("edge", tuple(c), tuple(v * n), 1.5) for (c, n), v in zip(side, push))], [], th, near=0.6, cells=1500)


@lru_cache(None)
def arm_span(k):
    """(x, y) 에서 팔의 (뒤, 앞) 높이(뽑는 부품의 실제 두께)"""
    ps = [(g.buffer(0.02), a, b) for g, a, b in arm_parts(k)]

    def f(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        lo, hi = np.full(x.shape, 99.0), np.full(x.shape, -99.0)
        for g, a, b in ps:
            q = shapely.contains_xy(g, x, y)
            lo, hi = np.where(q, np.minimum(lo, a), lo), np.where(q, np.maximum(hi, b), hi)
        no = hi < lo
        return np.where(no, ZPL0, lo), np.where(no, ZPL1, hi)
    return f


def arm_thick(k):
    f = arm_span(k)
    return lambda x, y: np.subtract(*f(x, y)[::-1])


def fe_arm(k):
    """온 팔: 다리 끝이 멈춤을 칠 때(1.5배). 힘이 팔 꼬치를 지나므로 꼬치 둘레를 붙듦"""
    p, f, _ = lock_at(k)
    g = arm_plan(k).difference(circ(K.TURN_D / 2, CO[k], 64))
    return X.plane_fe(g, [("edge", tuple(p), tuple(blow() * f), 1.0)], [(circ(HUB - 0.5, CO[k]), 1, 1)], arm_thick(k), near=1.0, cells=2500)


def arm_out(k):
    """다리가 멈춤을 치는 층이 팔의 가운데 면과 어긋나 더 생기는 앞뒤 굽힘과 비틀림: (굽힘 응력, 비틀림 응력) N/mm2 의 최대(축에서 멈춤까지, 벽 4겹만)"""
    _, u, v, _ = stop_frame(k)
    ln, span, out = smooth_line(k), arm_span(k), []
    for s in np.linspace(6.0, ln.project(Point(SG[k] * 49.0, TH_Y)), 40):
        p, q = (np.array(ln.interpolate(s + d).coords[0]) for d in (-0.5, 0.5))
        e = (q - p) / np.hypot(*(q - p))
        lo, hi = (float(h) for h in span(*((p + q) / 2)))
        t = hi - lo
        M, z, a = blow() * abs((lo + hi) / 2 - sum(WZ[k]) / 2), X.slab(ARM_W, t), 2 * (ARM_W - X.WALL) * (t - X.SKIN) * X.SKIN
        out.append((M * abs(u @ e) / z, M * abs(v @ e) / a))
    return max(o[0] for o in out), max(o[1] for o in out)


PIN_S = 0.28                                          # 핀을 1 N 으로 밀 때(팔레트의 앞 끝 1.5 mm 에만 몰릴 때) 뿌리의 층 사이 응력: 바퀴 앞쪽의 입체 유한 요소(벽 4겹 밖은 무르게) 0.24·0.29(칸 0.27·0.2 mm)를, 살이 없는 핀을 같은 칸으로 푼 값이 수렴한 답보다 큰 몫(1.0·1.19배, 계단 칸 탓)으로 나누면 0.24·0.24 로 멈춤. 거기서 더 키워 잡음


def pin_root():
    """핀 뿌리의 층 사이 응력(1.5배). 핀과 살과 통이 한 단면으로 버틴다고 보는 단면 식은 6배쯤 낮게 나와 안 씀"""
    return PIN_S * 1.5 * pin_hit()


def first_touch():
    """핀이 쉬고 있는 팔의 팔레트에 처음 닿는 모든 오차 경우에서 (그때까지 헛돈 각의 제곱근 x 핀이 면에 곧장 부딪는 몫) 의 가장 큰 것: (그 값, 헛돈 각, 몫)"""
    best = (0.0, 0.0, 0.0)
    for k in KS:
        for e in (0.0, 0.3, -0.3):
            for rest in (0.0, -REST_E, REST_E):
                g = rot(pallet(k, e), SG[k] * rest, CO[k])
                for dw in ((0, 0), (OFF, 0), (-OFF, 0), (0, OFF), (0, -OFF)):
                    at = lambda d: np.array(pol(RPC, PA[k] - d)) + np.array(dw)      # noqa: E731
                    d = next((d for d in np.arange(62.0, 0.0, -0.25) if g.distance(Point(*at(d))) <= RP_ + e), 0.0)
                    o = at(d)
                    _, n = touch(g, o)
                    c = max(float(n @ np.array([-(o - np.array(dw))[1], (o - np.array(dw))[0]])) / RPC, 0.0)
                    free = max(62.0 - d, 0.0)
                    best = max(best, (math.sqrt(free) * c, free, c))
    return best


def pin_hit():
    """바퀴가 헛돌다 핀이 쉬고 있는 팔의 팔레트를 처음 칠 때의 힘 N: 핀이 닿기까지 추가 한 일로 빨라진 바퀴가 팔레트 둘레의 팔(온 팔의 0.2. 팔을 질량 있는 휜 보로 푼 셈에서 나온 몫)과 굳은 닿는 자리(눈금의 가장 굳은 것)로 부딪음"""
    T = weight() * GEAR * (R_S + 0.5)
    Iw = (inert("뒤 바퀴") + inert("앞 바퀴") + inert("도르래") * ((R_S + 0.5) / (RB + 0.5)) ** 2) * 1e6 + weight() / 9.81 * (GEAR * (R_S + 0.5)) ** 2      # kg mm2
    _, free, c = first_touch()
    mw, ma = Iw / RPC ** 2, mass("오른팔") / 9.81 * 0.2
    v = c * math.sqrt(2 * T * free * DEG * 1e-3 / mw)
    return v * math.sqrt(LANDK[-1] * 1e3 * mw * ma / (mw + ma))


def key_torque():
    """앞 바퀴의 다리 끝을 미는 힘(blow)이 두 바퀴를 묶는 자리에 주는 응력: (혀 뿌리, 통의 비틀림). 세 혀 가운데 둘만 버티는 것으로, 통은 핀을 잇는 살을 안 셈"""
    M, r = blow() * RC, (HUB_W + TON_R) / 2
    tube = lambda a, b: math.pi / 2 * (a ** 4 - b ** 4) / a                   # noqa: E731
    f = M / (2 * r)                                   # 틈만큼 돌아가 혀의 바깥 끝쪽(반지름 7.5)에 닿는 것으로 봄
    return 1.5 * (f * (TON_R - 0.5 - HUB_W) / ((ZHB - LUG_Z) * TON_W ** 2 / 6)), math.sqrt(3) * M / tube(HUB_W, K.TURN_D / 2)


def fe_rod(k):
    """아래쪽 팔: 추를 50 N 으로 당겨 다리가 멈춤을 누르는 채 진자가 핀을 밀어 팔을 들 때(마찰 0.77)"""
    s, g = SG[k], arm_plan(k).difference(circ(K.TURN_D / 2, CO[k], 64))
    return X.plane_fe(g, [("edge", (s * (PIN_X - PIN_R), PIN_Y), (s * tongue_load(0.77, H50), 0.0), 1.5)], [(circ(HUB - 0.5, CO[k]), 1, 1)], arm_thick(k), near=1.0, cells=2500)


def fe_ring(k):
    """진자의 맨 아래 끝을 앞으로 당길 때 축통이 0 덮개 앞판의 구멍을 위로, 1 받침판의 구멍을 아래로 미는 힘을 구멍 둘레가 버팀"""
    F = M_TIP / SIDE
    cut = box(-32, S[1] - 34.0, 32, 260)
    if k == 0:
        g = big(outline().difference(shift(key_hole(), S)).difference(unary_union([circ(K.FIT_D / 2, CA[q], 64) for q in KS])).intersection(cut))
        return X.plane_fe(g, [("bore", S, (0.0, F), RJ + J_CL)], [(box(-60, S[1] - 36.0, 60, S[1] - 31.0), 1, 1)], ZH1 - F_R - ZH0, near=1.5, cells=2000)
    g = big(outline().difference(circ(RJ + J_CL, S)).difference(unary_union([circ(K.FIT_D / 2, CA[q], 64) for q in KS])).intersection(cut))
    return X.plane_fe(g, [("bore", S, (0.0, 0.0 - F), RJ + J_CL)], [(box(-60, S[1] - 36.0, 60, S[1] - 31.0), 1, 1)], ZB, near=1.5, cells=2000)


def face_args():
    """덮개 앞판의 윤곽, 창들, 두께, 받침(벽과 한 몸인 자리: 벽 안쪽 선을 앞뒤로만 붙듦)"""
    holes = [*slits(), shift(tongue_slot(), S), shift(lock_slot(), S), shift(key_hole(), S)] + [circ(K.FIT_D / 2, c, 48) for c in (W, *pegs_all())]
    wall = LineString(cavity().exterior.coords).intersection(outline().buffer(-0.2))
    return outline(), holes, [(None, ZH1 - ZH0), (shift(lock_room(), S), ZH1 - LK_Z0 - LK_H - LK_G)], [("받침", q) for q in getattr(wall, "geoms", [wall]) if q.length > 1]


def face_poke():
    """살창을 손끝으로 50 N 누를 때(덮개가 거울 꼴이 아니라 온 판으로)"""
    return XP.worst_poke(*face_args(), zone=cavity().buffer(-1.0))


def ear_lip():
    """진자를 앞으로 당겨 귀가 앞판 구멍 둘레의 턱을 안에서 밀 때. 턱은 앞뒤가 모두 45도로 깎여 구멍 쪽으로 얇아지므로 여러 단면에서 세어 가장 큰 응력.
    (앞판 전체의 굽힘은 살창을 손끝으로 50 N 누르는 fe 가 구멍 둘레까지 봄)"""
    r, z = RJ + J_CL, EAR_Z + EAR_T + 0.7
    w, out = 2 * RJ * math.sin(EAR_A * DEG), []
    for x in np.linspace(0.3, EAR_R + 0.5 - r, 9):    # 구멍의 가장자리에서 바깥으로 x 간 단면
        t = min(ZH1, ZH1 - F_R + 0.8 + x) - (z + EAR_R + 0.5 - r - x)
        out.append(1.5 * H50 * x / X.slab(w, t) + H50 / (w * t))
    return max(out)


def stress_rows():
    d, out = K.SKEWER_D, []
    kn = blow()
    sq = circ(KR)
    out.append(("손잡이가 진자에 물린 데(옆으로 밀며 앞으로 당길 때)", X.KT_ROOT * H50 * (ZK - ZL1) / X.zmod_worst(X.shell(sq)) + H50 / X.shell(sq).area, X.LIM_X))
    out.append(("손잡이 뒤쪽의 테(앞으로 당길 때, 한쪽 반만 걸림)", 1.5 * H50 * (KF - KR) / X.slab(math.pi * KR, KF_T), X.LIM_X))
    out.append(("손잡이 테가 걸리는 진자의 살(앞으로 당길 때, 한쪽 반만 걸림)", 1.5 * H50 * (KF - KR) / X.slab(math.pi * KR, ZL1 - ZL0 - seat_z()), X.LIM_P))
    G_ = H50 * LEND / LK                              # 진자의 맨 아래 끝을 앞으로 당길 때 빗장이 받는 힘. 두 턱이 반씩(빗장이 구멍 속에서 조금 기울 수 있어 저절로 고르게 닿음)
    out.append(("빗장의 목(진자의 맨 아래 끝을 앞으로 당길 때, 힘이 1 mm 치우쳐)", 1.5 * G_ * 1.0 / X.slab(LK_T, LK_W) + G_ / (LK_T * LK_W), X.LIM_P))
    lap = (LK_L - LK_W - 1.0) / 2                     # 머리가 덮개의 턱에 걸치는 길이
    out.append(("빗장의 뒤쪽 머리(같은 때)", 1.5 * G_ / 2 * (0.5 + lap / 2) / X.slab(LK_T, LK_H), X.LIM_P))
    out.append(("빗장의 앞쪽 머리(같은 때)", 1.5 * G_ / 2 * ((LK_L + 0.5 + LK_B) / 4 - LK_W / 2) / X.slab(LK_T, LK_F), X.LIM_P))
    out.append(("빗장이 걸리는 덮개의 턱(같은 때)", 1.5 * G_ / 2 * (lap / 2 + 0.6) / X.slab(LK_T, ZH1 - LK_Z0 - LK_H - LK_G), X.LIM_P))
    out.append(("빗장이 걸리는 진자의 살(같은 때)", 1.5 * G_ / 2 * (LK_T + 0.5) / 4 / X.slab((LV_B - LK_L - 0.5) / 2 - 0.5, ZL1 - ZL0), X.LIM_P))
    F = H50 * LEND / LT
    out.append(("진자 꼬치(진자의 맨 아래 끝을 옆으로 밀어 홈 끝에 막힐 때)", X.skewer(F, ZL0 - ZH1 + 2.0 + 2.0, d, "외팔"), X.LIM_SK))
    out.append(("진자의 귀(앞으로 당길 때)", 1.5 * H50 * (EAR_R - RJ) / X.slab(2 * RJ * math.sin(EAR_A * DEG), EAR_T + EAR_R - RJ), X.LIM_P))
    out.append(("덮개 구멍의 턱(진자의 귀가 안에서 밀 때)", ear_lip(), X.LIM_X))
    out.append(("바퀴 꼬치(실을 당길 때)", X.skewer(H50 + max(TOOTH, kn), ZHB + 0.5 - ZP + 1.0, d, "두 끝"), X.LIM_SK))
    ring = circ(NOSE[0]).difference(circ(K.FIT_D / 2))    # 바퀴 꼬치를 앞에서 받치는 덮개 안쪽의 턱: 한쪽 받침이 힘을 다 받는 것으로
    out.append(("덮개 안쪽에서 바퀴 꼬치를 붙드는 코(실을 당길 때)", X.KT_ROOT * (H50 + max(TOOTH, kn)) * (ZH0 - ZHB - 0.5) / X.zmod_worst(ring), X.LIM_X))
    out.append(("팔 꼬치(다리가 떨어져 치고 실도 당길 때)", X.skewer(max(kn, TOOTH) + tongue_load(0.77, H50), max(b - a for a, b in AZ.values()) + 2.0, d, "두 끝"), X.LIM_SK))
    p, q = thread_dir()
    e = (p - q) / np.hypot(*(p - q))
    out.append(("도르래 꼬치(추를 당길 때 두 실이 함께)", X.skewer(H50 * math.hypot(GEAR * e[0], GEAR * e[1] - 1.0), PL_T + 2.0, d, "고르게"), X.LIM_SK))
    out.append(("두 바퀴를 묶는 혀의 뿌리(다리가 떨어져 칠 때 1.5배와 실을 당길 때)", key_torque()[0], X.LIM_P))
    out.append(("두 바퀴를 묶는 통의 비틀림(같은 때)", key_torque()[1], X.LIM_X))
    out.append(("멈춤이 팔에서 앞이나 뒤로 뻗은 뿌리(다리가 떨어져 칠 때 1.5배, 두 멈춤 가운데 나쁜 쪽)", max(X.KT_ROOT * kn * abs((ZPL0 + ZPL1) / 2 - sum(WZ[k]) / 2) / X.zmod_worst(X.shell(stop(k))) for k in KS), X.LIM_X))
    out.append(("바퀴의 핀 뿌리(헛돌다 팔레트를 처음 칠 때 1.5배)", pin_root(), X.LIM_X))
    E = max(arm_turn(k) for k in KS) * AMP_X * DEG
    fall = math.sqrt(2 * 600.0 * E) * 1.5             # 들린 팔을 놓아 받침 기둥에 떨어질 때(굳기 1 mm 에 600 N)
    out.append(("팔을 받치는 기둥(들린 팔이 떨어질 때 1.5배)", X.post_stress(fall * (POST_Z - ZB), POST_R), X.LIM_X))
    out.append(("감개의 턱(비스듬히 당긴 실이 밀 때, 실 폭의 네 배만 버팀)", 1.5 * 0.2 * H50 * (R_FL - R_S) / X.slab(4.0, 1.0 + R_FL - R_S), X.LIM_X))
    out.append(("도르래의 턱(비스듬히 당긴 실이 밀 때)", 1.5 * 0.2 * H50 * (RS_F - RS) / X.slab(4.0, 0.8 + RS_F - RS), X.LIM_X))
    out.append(("추 통의 실 구멍 위 살", 1.5 * (H50 / 2) / (2 * (CUP_RO - CUP_RI) * (4.0 - 1.3 * math.sqrt(2))), X.LIM_X))
    return out


def pull():
    """받침 꼬치가 뽑히는 힘"""
    q = lambda a, x, y: (S[0] + x * math.cos(a * DEG) - y * math.sin(a * DEG), S[1] + x * math.sin(a * DEG) + y * math.cos(a * DEG))      # noqa: E731
    lev = [(*q(a, x, y), z) for a in (-AMP_X, 0, AMP_X) for x, y, z in ((0, -LEND, ZL1), (KR, -LB, ZK), (-KR, -LB, ZK), (0, -LB - KR, ZK), (0, LV_S, ZL1))]
    return X.anchor_pull(outline().intersection(box(*K.BOARD_X[:1], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), pegs_all(), {"진자 끝": lev, "덮개의 가장자리": [(x, y, ZH1) for x in (-XO, XO) for y in (YB, 94, YT)] + [(0, S[1] + S_DOME, ZH1), (WING[2], WING[1], ZH1), (WING[2], WING[3], ZH1)]})


# ═════════════════ 입체로 보는 것 ═════════════════
def finger():
    S0 = {k: statics()[k] for k in ("뒤판", "바닥판", "받침판", "덮개")}
    best = (40.0, "")
    for a in (-AMP_X, 0.0, AMP_X):
        for y in (CUP_Y, CUP_Y / 2, K.BASE_TOP):
            best = min(best, X.finger_gap(pol(LB, -90 + a, S), KR, ZK, {**S0, "추 통": cup_asm(y)}))
    return best


def over():
    S0 = {k: m for k, m in statics().items() if k != "바닥판"}
    a = X.overlap(S0, movers, [i / 24 for i in range(25)] + [N_TOOTH / 2, N_TOOTH - 0.2])
    b = X.overlap({"바닥판": statics()["바닥판"]}, lambda s: {**movers(s), "받침판": S0["받침판"], "덮개": S0["덮개"]}, [0.0, 0.25, 0.5, 0.75, N_TOOTH])
    return a, b


def limits():
    """(진자 꼬치가 덮개 홈의 끝에 닿는 각, 0.4도 더 갔을 때 막힌 부피) 두 쪽"""
    out = []
    for s in (1, -1):
        t = next((float(a) for a in np.arange(AMP - 1.0, AMP_X, 0.05) if X.hit(tongue_asm(s * a), statics()["덮개"]) > 1e-2), 99.0)
        out.append((t, X.hit(tongue_asm(s * (t + 0.4)), statics()["덮개"])))
    return out


def room():
    """두 팔을 B_UP 까지 들었을 때 덮개 벽까지의 가장 좁은 틈, 두 팔끼리의 틈, 진자 축통과 두 팔 사이의 틈, 바퀴 앞쪽의 통과 두 팔 사이의 틈"""
    g, q = cavity().boundary, [[shift(rot(arm_plan(k), SG[k] * b, CO[k]), W) for b in (0.0, 2.0, 4.0, B_UP)] for k in KS]
    return min(g.distance(a) for z in q for a in z), q[0][0].distance(q[1][0]), min(circ(RJ, S).distance(a) for z in q for a in z), min(circ(max(WEB_R, LUG_R), W).distance(a) for z in q for a in z)


def stops():
    """안 빠짐: (처음 닿는 거리, 0.4 mm 더 갔을 때 막힌 부피)"""
    S0, M, f, up, dn = statics(), movers(0.0), X.first_stop, (0, 0, 1), (0, 0, -1)
    out = {}
    for nm, fr, bk in (("뒤 바퀴", "덮개", "받침판"), ("앞 바퀴", "덮개", None), ("오른팔", "덮개", "받침판"), ("왼팔", "덮개", "받침판"), ("도르래", "덮개", "받침판")):
        out[f"{nm} 앞으로"], out[f"{nm} 뒤로"] = f(M[nm], [S0[fr]], up), f(M[nm], [S0[bk] if bk else M["뒤 바퀴"]], dn)
    return {**out, "진자 앞으로": f(M["진자"], [S0["덮개"]], up), "진자 뒤로": f(M["진자"], [S0["덮개"], S0["뒤판"]], dn), "진자 아래 끝 앞으로": f(M["빗장"], [S0["덮개"]], up), "빗장 뒤로": f(M["빗장"], [M["진자"]], dn), "손잡이 앞으로": f(M["손잡이"], [M["진자"]], up), "손잡이 뒤로": f(M["손잡이"], [S0["덮개"]], dn), "덮개 위로": f(S0["덮개"], [S0[f"꼬치 {h}"] for h in H_B], (0, 1, 0))}


def wrong():
    """틀리게 끼울 때 막히는 부피(돌려 가며 여러 자세로 넣어 보아 가장 덜 막히는 것)"""
    S0, out = statics(), {}
    flip = lambda m, c, z: m.translate((-c[0], -c[1], 0)).rotate((0, 180, 0)).translate((*c, z))      # noqa: E731
    turn = lambda m, c, a: m.translate((-c[0], -c[1], 0)).rotate((0, 0, a)).translate((*c, 0))       # noqa: E731
    whl = [wheel_asm(a) + front_asm(a) for a in range(0, 120, 20)]

    def least(ms, no=""):
        """여러 자세 가운데 가장 덜 막히는 부피. 더하다가 이미 찾은 가장 작은 값을 넘으면 그 자세는 그만 셈"""
        best = 1e9
        for m in ms:
            v = X.hit(m, S0["받침판"])
            v += X.hit(m, S0["덮개"]) if v < best else 0.0
            if not no and v < best:
                q = 1e9
                for w in whl:
                    q = min(q, X.hit(m, w))
                    if q <= 0.0:
                        break
                v += q
            best = min(best, v)
        return best
    out["뒤 바퀴를 뒤집어"] = least((turn(flip(wheel_asm(0.0), W, ZW0 + ZW1), W, a) for a in range(0, 120, 10)), "바퀴")
    fr, bk = front_asm(0.0), wheel_asm(0.0)
    out["앞 바퀴를 뒤집어"] = min(X.hit(turn(flip(fr, W, ZF0 + ZW1), W, a), bk) for a in range(0, 360, 3))
    out["앞 바퀴를 다른 각으로 돌려"] = min(X.hit(turn(fr, W, a), bk) for a in range(6, 355, 3) if 6 <= a % PIT <= PIT - 6)
    for k, nm in (("A", "오른팔"), ("B", "왼팔")):
        o = CA["B" if k == "A" else "A"]
        m = arm_asm(k, 0.02)
        out[f"{nm}을 뒤집어 제자리에"] = least(turn(flip(m, CA[k], sum(AZ[k])), CA[k], a) for a in range(0, 360, 5))
        out[f"{nm}을 뒤집어 반대쪽에"] = least(turn(flip(m, CA[k], sum(AZ[k])).translate((o[0] - CA[k][0], 0, 0)), o, a) for a in range(0, 360, 5))
        out[f"{nm}을 그대로 반대쪽에"] = least(turn(m.translate((o[0] - CA[k][0], 0, 0)), o, a) for a in range(0, 360, 5))
    out["도르래를 뒤집어"] = X.hit(flip(pulley_asm(0.0), PL, 2 * ZPU + PL_T), S0["덮개"]) + X.hit(flip(pulley_asm(0.0), PL, 2 * ZPU + PL_T), S0["받침판"])
    lev = lever_make().translate((*S, 0))
    out["진자를 거꾸로 세우지 않고"] = min(X.hit(turn(lev, S, a).translate((0, 0, 5.0)), S0["덮개"]) for a in range(-160, 161, 20))
    y = (YB + YT) / 2
    hood = S0["덮개"].translate((0, -y, 0)).rotate((0, 0, 180)).translate((0, y, 0))
    out["덮개를 위아래로 뒤집어"] = sum(X.hit(hood, S0[k]) for k in S0 if "꼬치" in k)
    return out


def order():
    """조립 순서대로 끼울 때의 겹침"""
    S0, M, z = statics(), movers(0.0), (0, 0, 1)
    join = lambda ms: mf.Manifold.batch_boolean(list(ms), mf.OpType.Add)      # noqa: E731
    pegs = join(S0[k] for k in S0 if "꼬치" in k)     # 모두 같은 쪽으로 곧게 들어가므로 한꺼번에 밀어 봄
    one = [("받침판", S0["받침판"], z, 40.0)] + [("꼬치들", pegs, z, 40.0)]
    one += [("뒤 바퀴", M["뒤 바퀴"], z, 40.0), ("도르래", M["도르래"], z, 40.0), ("왼팔", M["왼팔"], z, 40.0), ("오른팔", M["오른팔"], z, 40.0), ("앞 바퀴", M["앞 바퀴"], z, 40.0), ("덮개", S0["덮개"], z, 60.0)]
    out = X.assembly([S0["뒤판"]], one)
    now = [join([S0["뒤판"], S0["받침판"], pegs]), S0["덮개"], join(M[k] for k in ("뒤 바퀴", "앞 바퀴", "도르래", "오른팔", "왼팔"))]
    lev = lambda a: swing(lever_make(), a) + swing(knob_make(), a, (0.0, -LB))      # noqa: E731
    out.append(("진자의 뒤에서 넣는 손잡이", X.slide_in(M["손잡이"], [M["진자"]], (0, 0, -1), 40.0)))
    out.append(("거꾸로 세운 진자", X.slide_in(lev(180), now, z, 45.0)))
    out.append(("진자를 아래로 돌림", max(X.hit(lev(a), m) for a in range(int(LK_A), 181, 5) for m in now)))
    now.append(lev(LK_A))
    out.append(("비스듬히 세운 진자에 꽂는 빗장", X.slide_in(lock_asm(LK_A), now, z, 40.0)))
    now.pop()
    out.append(("빗장을 꽂은 진자를 곧게", max(X.hit(lock_asm(a) + lev(a), m) for a in np.arange(LK_A, -AMP_X - 0.1, -0.5) for m in now)))
    now += [M["진자"], M["손잡이"], M["빗장"]]
    return out + X.assembly(now, [("진자 꼬치", M["진자 꼬치"], z, 40.0), ("추 통", M["추 통"], z, 40.0)])


def seen():
    """원본에서 보이는 일하는 면이 살창 사이로 보이는 몫"""
    def grid(g, d=0.8):
        b = g.buffer(-0.2)
        return [(x, y) for x in np.arange(b.bounds[0], b.bounds[2], d) for y in np.arange(b.bounds[1], b.bounds[3], d) if b.contains(Point(x, y))]

    def arm_pts(k, dots, s, z=ZPL1):
        q = state(s)[2 if k == "A" else 3]
        return [np.array([*(turn_pt(p, SG[k] * q, CO[k]) + np.array(W)), z + 0.05]) for p in dots]

    def near(a, b):
        return abs((a - b + 180) % 360 - 180)

    def push(k):                                      # 핀이 팔레트의 면을 미는 자리: 면을 따라 2.5 mm 안의 팔레트와 다가온 핀의 앞면
        way_ = unary_union([circ(RP_, tuple(turn_pt(pol(RPC, PA[k] - d), -SG[k] * lift_of(d, k), CO[k]))) for d in np.linspace(D0[k], 0, 40)])
        dots, disc = grid(pallet(k).intersection(way_.buffer(2.5)), 0.6), grid(circ(RP_), 0.8)

        def f(s):
            P, phi = arm_pts(k, dots, s), state(s)[1]
            for j in range(3):
                if near(PA["A"] + PIT * j + phi, PA[k] - 20.0) < 35.0:
                    c = pin_at(j, phi)
                    P += [np.array([c[0] + x + W[0], c[1] + y + W[1], ZF0 + 0.05]) for x, y in disc]
            return P
        return f

    def lock(k):                                      # 다리 끝이 멈춤에 걸리는 자리: 걸리는 면 둘레의 멈춤과 다가온 다리의 끝
        q = stop_frame(k)[0]
        dots, end = grid(stop(k).intersection(circ(6.0, tuple(q))), 0.6), grid((leg_front if k == "A" else leg)().intersection(circ(6.0, (RC, 0.0))), 0.8)

        def f(s):
            P, phi = arm_pts(k, dots, s, SZ[k][1]), state(s)[1]
            for j in range(3):
                a = LG[k] + PIT * j + phi
                if near(a, TH[k]) < 30.0:
                    P += [np.array([*(turn_pt(p, a, (0.0, 0.0)) + np.array(W)), WZ[k][1] + 0.05]) for p in end]
            return P
        return f

    def pin(k):
        dots = grid(circ(PIN_R, (SG[k] * PIN_X, PIN_Y)), 1.0)
        return lambda s: arm_pts(k, dots, s, LZ[k][1])

    def legs(k):                                      # 앞 바퀴와 뒤 바퀴의 세 다리
        dots = grid((leg_front if k == "A" else leg)().difference(circ(R_FL + 1.0)), 2.0)
        return lambda s: [np.array([*(turn_pt(p, LG[k] + PIT * j + state(s)[1], (0.0, 0.0)) + np.array(W)), WZ[k][1] + 0.05]) for j in range(3) for p in dots]

    def rod(s):
        psi = state(s)[0]
        return [np.array([*pol(r, -90 + psi + d, S), ZL1 + 0.05]) for r in (30.0, 50.0, 85.0, 135.0, 145.0, 155.0) for d in (-1.5, 0, 1.5)]
    al = lambda s: [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]      # noqa: E731
    return X.seen({"핀이 오른쪽 팔레트를 미는 자리": push("A"), "핀이 왼쪽 팔레트를 미는 자리": push("B"), "앞 바퀴의 다리 끝이 멈춤 D에 걸리는 자리": lock("A"), "뒤 바퀴의 다리 끝이 멈춤 E에 걸리는 자리": lock("B"), "앞 바퀴의 세 다리": legs("A"), "뒤 바퀴의 세 다리": legs("B"), "오른팔 아래 끝의 핀": pin("A"), "왼팔 아래 끝의 핀": pin("B"), "흔들리는 진자": rod}, al, [i / 16 for i in range(16)], EYE)


# ═════════════════ 부품·꼬치 표 ═════════════════
PARTS = [
    dict(file="311-base.stl", label="받침판(두 팔을 받치는 기둥 둘과 한 몸)", count=1, make=lambda: clean(flat_make(base_asm())), pose="넓은 면을 바닥에 놓고 기둥들이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="311-hood.stl", label="살창 덮개", count=1, make=lambda: face_down(hood_asm()), pose="살창이 있는 앞면을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="311-wheel.stl", label="뒤 바퀴(세 다리와 핀 셋, 실이 감기는 통이 한 몸)", count=1, make=lambda: clean(flat_make(wheel_make())), pose="다리의 평평한 면을 바닥에 놓고 핀 셋이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="311-front.stl", label="앞 바퀴(세 다리)", count=1, make=lambda: face_down(front_make()), pose="평평한 앞면을 바닥에 놓고 세 턱이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="311-arm-right.stl", label="오른팔(팔레트와 멈춤 D가 한 몸)", count=1, make=lambda: clean(flat_make(arm_raw("A"))), pose="평평한 뒷면을 바닥에 놓고 멈춤이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="311-arm-left.stl", label="왼팔(팔레트와 멈춤 E가 한 몸)", count=1, make=lambda: face_down(arm_raw("B")), pose="평평한 앞면을 바닥에 놓고 멈춤이 위로 서게 뽑아요(서포트 없이)"),
    dict(file="311-lever.stl", label="진자(굵은 축과 한 몸)", count=1, make=lambda: face_down(lever_make()), pose="막대의 앞면을 바닥에 놓고 굵은 축이 위로 서게 뽑아요(서포트 없이). 막대 뒷면과 축 속의 가는 틈은 진자를 튼튼하게 하려고 일부러 낸 것이에요"),
    dict(file="311-knob.stl", label="손잡이", count=1, make=lambda: clean(flat_make(knob_make())), pose="넓은 테를 바닥에 놓고 세워 뽑아요(서포트 없이)"),
    dict(file="311-latch.stl", label="빗장(진자의 아래 끝을 덮개에 걸어요)", count=1, make=lambda: clean(flat_make(K.prism(lock_plan(), 0, LK_T))), pose="눕혀서 뽑아요(서포트 없이)"),
    dict(file="311-pulley.stl", label="도르래(큰 홈과 작은 홈)", count=1, make=pulley_make, pose="큰 쪽을 바닥에 놓고 뽑아요(서포트 없이)"),
    dict(file="311-cup.stl", label="추 통", count=1, make=lambda: clean(cup_make()), pose="막힌 쪽을 바닥에 놓고 뽑아요(서포트 없이)"),
]
SKEWERS = [
    dict(len=SK_B, count=len(H_B), use="받침 꼬치(받침판과 덮개를 뒤판에 붙들어요)", at=list(H_B)),
    dict(len=SK_C, count=3, use="두 팔과 도르래의 꼬치(두 팔과 도르래가 이 둘레로 돌아요)", at=[H_C["B"], H_C["A"], H_P]),
    dict(len=SK_T, count=1, use="진자 꼬치(진자의 맨 아래 구멍에 꽂아 두 팔의 핀을 밀어요)", at=["진자 아래 구멍"]),
    dict(len=SK_W, count=1, use="바퀴 꼬치(두 바퀴가 함께 이 둘레로 돌아요)", at=["받침판 가운데 구멍"]),
]
RINGS = {2: 0, 4: 0}
STR1, STR2, STR3 = 55, 55, 45                         # 바퀴와 도르래를 잇는 실, 추의 실, 되감는 실의 길이 cm(매듭 몫까지 넉넉히)
BUY = [("면실(굵기 1 mm 안팎. 미끄러운 나일론 실은 피해요)", f"{STR1} cm 2줄과 {STR3} cm 1줄"), ("추: 100원 동전", f"{COINS}개")]


# ═════════════════ 학생 글 ═════════════════
def _cut_text():
    by = {}
    for s_ in SKEWERS:
        by[s_["len"]] = by.get(s_["len"], 0) + s_["count"]
    return ", ".join(f"{L} mm {c}개" for L, c in sorted(by.items(), reverse=True))


CUT_TXT = _cut_text()
H1, H2 = list(H_B), [H_C["B"], H_C["A"], H_P]

GUIDE = dict(
    principle="다리가 셋인 바퀴 두 개가 앞뒤로 한 축에 묶여 함께 돌아요. 두 바퀴의 다리는 서로 어긋나 있어서 앞에서 보면 여섯 갈래 별 같아요. 두 바퀴 사이에는 핀 셋과 두 팔의 팔레트(핀이 미는 널빤지)가 들어 있어요. "
              "추가 바퀴를 돌리면 핀이 한쪽 팔레트를 밀어 그 팔을 바깥으로 조금 들어요. 그러면 다리 끝이 그 팔의 멈춤에 걸려 바퀴가 서요. 오른팔의 멈춤에는 앞 바퀴의 다리만 걸리고, 왼팔의 멈춤에는 뒤 바퀴의 다리만 걸려요. "
              "진자가 그 팔의 아래 끝을 밀어 더 들면 다리가 멈춤에서 빠져요. 바퀴가 휙 돌고, 이번에는 다른 핀이 반대쪽 팔을 들고 다른 바퀴의 다리가 거기에 걸려요. "
              "진자가 돌아올 때 들렸던 팔은 진자에 기대어 함께 내려와요. 핀이 들어 올린 데보다 더 낮은 데까지 내려오면서 제 무게로 진자를 밀어 줘요. 그래서 중력 탈진기라고 해요. "
              "진자가 한 번 갔다 오면 두 바퀴는 다리 하나만큼, 곧 세 번에 한 바퀴 돌아요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {CUT_TXT}예요. 자른 끝은 사포로 다듬어요. 면실은 {STR1} cm 2줄과 {STR3} cm 1줄로 잘라요.",
        f"받침판을 뒤판 앞면에 대요. 넓게 튀어나온 쪽이 오른쪽에 오게 해요. {SK_B} mm 꼬치 {len(H1)}개를 받침판 구멍을 지나 {', '.join(H1)} 구멍에 꽂아요. 꼬치 끝이 뒤판 뒷면과 나란해질 때까지 밀어요. {SK_C} mm 꼬치 3개는 {', '.join(H2)} 구멍에 똑같이 꽂아요.",
        f"뒤 바퀴의 통에는 작은 홈이 두 개 있어요. 실 끝에 매듭을 짓고 홈마다 실을 하나씩 끼워요. 하나는 {STR1} cm 실이고 하나는 {STR3} cm 실이에요. 긴 실은 앞에서 볼 때 시곗바늘이 도는 쪽과 반대로 통에 세 바퀴 감아요. 짧은 실은 감지 않아요. 받침판 가운데 구멍에 {SK_W} mm 꼬치 1개를 꽂고 뒤 바퀴를 끼워요. 핀 셋이 앞을 보게 해요. 짧은 실은 통의 아래쪽에서 왼쪽으로 빼요.",
        f"도르래의 큰 홈에는 바퀴에서 온 긴 실의 끝을 매듭으로 걸어요. 남은 {STR1} cm 실은 작은 홈 옆의 구멍에 앞에서 꿰고 뒤에서 매듭을 지어요. 이 실을 작은 홈에 시곗바늘이 도는 쪽으로 두 바퀴 감아 오른쪽 아래로 늘어뜨려요. 도르래를 큰 홈이 뒤로 가게 {H_P} 꼬치에 끼워요. 바퀴에서 온 실은 통의 아래쪽에서 나와 도르래의 왼쪽 위에 닿게 해요.",
        f"왼팔을 {H_C['B']} 꼬치에 끼워요. 멈춤이 뒤를 보게 해요. 오른팔은 {H_C['A']} 꼬치에 끼우고 멈춤이 앞을 보게 해요. 두 팔 모두 부푼 쪽이 바깥에 와요. 팔을 손으로 살짝 들었다 놓아 봐요. 스르르 내려와 기둥에 얹히면 잘된 거예요. 그다음 앞 바퀴를 뒤 바퀴의 통에 끼워요. 턱 셋이 뒤를 보게 하고, 턱이 핀 사이로 들어가게 맞춰요. 세 자리 어디에 맞춰도 똑같아요. 핀 셋에 닿을 때까지 밀어요.",
        "덮개의 구멍을 꼬치들에 맞춰 끝까지 밀어 끼워요. 짧은 실은 덮개 왼쪽의 홈으로, 추의 실은 오른쪽 아래의 홈으로 나오게 해요. 덮개가 받침판에 딱 붙으면 잘된 거예요.",
        f"손잡이를 진자의 큰 구멍에 뒤에서 앞으로 끼워요. 진자를 거꾸로 세워 긴 쪽이 위로 가게 하고, 굵은 축을 덮개 위쪽의 큰 구멍에 끝까지 밀어 넣어요. 긴 쪽이 아래로 오게 반 바퀴 돌리되 오른쪽으로 조금 기울여 세워요. 진자의 네모 구멍으로 덮개의 넓은 홈이 보이면 거기에 빗장(걸어 잠그는 작은 막대)을 끝까지 밀어 넣어요. 진자를 곧게 세우면 빗장이 덮개에 걸려 앞으로 안 빠져요. 이제 맨 아래 구멍에 {SK_T} mm 꼬치 1개를 끝까지 밀어 넣어요. 꼬치가 두 팔의 아래 끝 사이로 들어가요.",
        f"추 통에 100원 동전 {COINS}개를 넣어요. 추의 실을 추 통의 두 구멍에 꿰어 묶어요. 추 통이 덮개의 오른쪽 날개 바로 아래에 매달리게 길이를 맞춰요. 짧은 실 끝에는 큰 매듭을 지어요.",
        f"손잡이를 잡고 진자를 오른쪽 끝과 왼쪽 끝까지 천천히 흔들어요. 한 번 갔다 올 때마다 두 바퀴가 다리 하나만큼 시곗바늘이 도는 쪽과 반대로 돌고 추가 {DROP1:.0f} mm쯤 내려가요. 앞 바퀴의 다리 하나에는 작은 구멍이 있어서 몇 바퀴 돌았는지 셀 수 있어요. 추가 바닥에 닿으면 왼쪽 실을 살살 당겨 다시 감아요. 진자를 세게 치지 않아요. 살창 구멍에는 아무것도 넣지 않아요.",
    ],
    ask=["진자가 오른쪽 끝에 갔을 때 놓이는 다리는 앞 바퀴의 것일까요, 뒤 바퀴의 것일까요?",
         "바퀴 하나에 다리 여섯 개를 달지 않고, 다리 세 개짜리 바퀴 두 개를 앞뒤로 어긋나게 두었어요. 두 팔레트는 어디에 들어 있나요?",
         "추에 동전을 더 넣으면 바퀴는 더 세게 돌아요. 그래도 팔이 진자를 미는 힘은 그대로예요. 왜 그럴까요?"],
    simplify=[
        "진자가 스스로 가지는 않아요. 손으로 흔들어요. 진짜 시계에서는 팔의 무게가 밀어 주는 힘으로 진자가 계속 흔들려요. 뽑은 플라스틱은 거칠어서, 팔이 밀어 주는 힘보다 진자 축에서 비벼지며 잃는 힘이 더 커요.",
        f"모델(책의 기계를 본뜬 3D 설계)에서는 뒤 바퀴 뒤의 통이 바퀴를 돌려요. 여기서는 동전을 넣은 추와 실로 돌려요. 바퀴가 한 번에 많이 돌아서, 크고 작은 두 홈이 있는 도르래로 추가 내려가는 길이를 {1 / GEAR:.1f}분의 1로 줄였어요. 왼쪽의 짧은 실은 다시 감을 때 써요.",
        "모델에는 바퀴와 함께 도는 긴 날개(바람을 받아 바퀴가 천천히 돌게 하는 것)가 있어요. 여기서는 뺐어요. 날개가 바퀴 앞을 가리고 손가락에 걸리기 때문이에요. 날개가 없어서 바퀴가 더 세게 부딪히므로 다리가 멈춤에 더 깊이 걸리게 했어요.",
        f"다리 3개짜리 바퀴 2개, 두 바퀴 사이의 핀 3개, 다리와 핀이 걸리는 자리의 각, 핀이 팔을 드는 각 {B_LIFT:g}도, 두 멈춤이 앞뒤로 나뉜 것이 모델과 같아요. 진자가 더 들어 풀리는 각은 {OR_LOCK:.1f}도에서 {B_LOCK:g}도로 늘렸어요. 바퀴 축에서 두 팔의 축까지는 다리 끝 반지름의 {(OR_P[1] - OR_O) / OR_R:.2f}배인데 {CH / R:.2f}배로 바꿨고, 두 팔의 축 사이는 조금 넓혔어요.",
        "앞 바퀴의 다리는 가운데가 조금 휘어 있어요. 그 뒤의 팔레트가 앞에서 보이게 하려는 거예요. 팔레트의 면은 핀이 천천히 밀어 올리게 눕혔고, 멈춤과 팔레트의 뒤쪽은 빗면으로 깎아 실을 되감을 때 바퀴가 거꾸로 지나가게 했어요.",
        f"모델의 진자는 한쪽으로 {OR_AMP:g}도씩 흔들려요. 여기서는 {AMP:g}도씩 흔들려요. 진자가 팔을 넉넉히 들어 다리를 꼭 놓아주게 하려는 거예요. 모델의 진자는 바퀴 뒤로 지나가지만 여기서는 덮개 앞에 있고, 바퀴 가운데가 보이게 창을 냈어요. 두 팔을 미는 것은 진자 끝에 꽂은 꼬치예요. 진자 아래쪽은 모델에 없는 빗장으로 덮개에 걸어, 앞으로 당겨도 안 휘고 안 빠지게 했어요.",
        "바퀴와 두 팔 앞에 살창 덮개를 씌웠어요. 다리와 멈춤 사이에 손가락이 끼이지 않게 하려는 거예요. 팔이 쉬는 자리는 모델의 작은 핀 대신 받침판의 기둥이 받쳐요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 15퍼센트로 해요. "
         f"추를 끝까지 감으면 진자를 {N_TOOTH}번쯤 흔들 수 있어요. 바퀴가 안 돌면 꼬치에 바퀴와 도르래가 잘 도는지 먼저 봐요. 앞 바퀴가 통에 빡빡하면 구멍의 모서리를 사포로 살살 문질러요. 팔이 스르르 안 내려오면 팔의 구멍을 사포로 살살 넓혀요. 핀과 팔레트의 거친 데도 사포로 문질러요. 기름은 바르지 않아요. "
         "추 통을 손으로 세게 당기지 않아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def small():
    return dict(knock=knock(), fall={(m, e): fall_ratio(m, e) for m in (0.2, 0.5, 0.77) for e in (0.0, 0.3)}, ratio={(m, e): drive_ratio(m, e) for m in (0.2, 0.5, 0.77) for e in (0.0, 0.3)}, run={m: self_run(m) for m in X.MUS},
                bounce=release(), swing=swing_rows(), stress=stress_rows(), pull=pull(), lift=lift(), rod=[tongue_load(0.77, H50), tongue_load(0.5)], out={k: arm_out(k) for k in KS}, pin=pin_hit())


def solid_():
    return dict(room=room(), limits=limits(), stops=stops(), wrong=wrong(), fing=finger(), over=over(), order=order())


E3 = (0.0, 0.3, -0.3)
JOBS = ["fe_hub()", "fe_bar(0)", "fe_bar(1)", "fe_bar(2)", "fe_bar(3)", "fe_leg('A')", "fe_leg('B')", "fe_arm('A')", "fe_arm('B')", "fe_rod('A')", "fe_rod('B')", "fe_ring(0)", "fe_ring(1)", "face_poke()", "cage()", "openings()", "small()", "solid_()", "seen()", "held()", "slide_lock()",
        "mesh_run(0.0, 0.0, FAR)", *(f"both_ways({a}, {b})" for a in E3 for b in E3), *X.pinch_jobs("nip()", 2)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    J, cpu = X.run_jobs(__file__, JOBS, groups=[*(tuple(f"both_ways({a}, {b})" for b in E3) for a in E3), ("held()", "mesh_run(0.0, 0.0, FAR)", "small()", "slide_lock()", "openings()", "seen()"), ("fe_hub()", "fe_bar(0)", "fe_bar(1)"), ("fe_ring(0)", "fe_ring(1)", "fe_bar(2)", "fe_bar(3)", "face_poke()"), ("fe_leg('A')", "fe_leg('B')")])
    s, d = J["small()"], J["solid_()"]
    b = [statics()[k].bounding_box() for k in ("받침판", "덮개")]
    turn = PIT
    pegs = (*H_B, *H_C.values(), H_P)
    rows.add("자리: 꼬치가 뒤판 구멍에, 받침판과 추 통이 뒤판 폭 안", all(K.name_of(*K.hole(h)) == h for h in pegs) and all(math.dist(K.hole(H_C[k]), CA[k]) < 1e-6 for k in KS) and math.dist(K.hole(H_P), PL) < 1e-6 and min(q[0] for q in b) >= K.BOARD_X[0] and max(q[3] for q in b) <= K.BOARD_X[1] and cup_x() + CUP_RO < K.BOARD_X[1] and Z_CUP - CUP_RO > 1.0,
             f"바퀴 축 높이 {W[1]:g}, 두 팔 축 높이 {CA['A'][1]:g}(구멍 {H_C['B']}와 {H_C['A']}), 진자 축 높이 {S[1]:g}(뒤판 위로 나온 받침판과 덮개가 앞뒤에서 붙듦). 받침 꼬치 {'·'.join(H_B)}. 덮개는 뒤판보다 {b[1][4] - K.BOARD_Y[1]:.1f} mm 위로 나옴. 추 통의 오른쪽 끝 {cup_x() + CUP_RO:.1f}(뒤판 끝 {K.BOARD_X[1]:g}), 추 통과 뒤판 사이 {Z_CUP - CUP_RO:.1f} mm")
    allm = [q for et in E3 for ep in E3 for q in J[f"both_ways({et}, {ep})"][0]]
    bad = [q for q in allm if q[1] or abs(q[2] - turn) > 0.05]
    rows.add("요점: 진자가 한 번 갔다 오면 두 바퀴가 반시계 방향으로 꼭 다리 하나(120도)만 감. 걸리거나 풀려 달아나지 않음", not bad and len(allm) >= 100,
             f"바퀴(다리와 핀)와 팔(멈춤과 팔레트)이 둘레로 저마다 따로 0.3 mm 통통하거나 홀쭉하고, 축 사이가 네 쪽으로 {OFF:g} mm 까지 어긋나고, 팔이 쉬는 각이 {REST_E:g}도, 진자 꼬치와 핀의 틈이 {PIN_E:g} mm 틀리고, 앞 바퀴가 묶인 자리의 틈만큼 {TW:g}도 뒤처지고, 진자가 {AMP - 0.4:g}도까지만 가거나 {AMP_X:g}도까지 갈 때를 섞은 {len(allm)}가지를 윤곽끼리 밀어 풂: 반시계 방향으로 {min(q[2] for q in allm):.2f}~{max(q[2] for q in allm):.2f}도, 걸린 채 되밀린 각은 많아야 {max(q[3] for q in allm):.2f}도" + (f". 틀린 것 {bad[:4]}" if bad else ""))
    far = J["mesh_run(0.0, 0.0, FAR)"]
    badf = [q for q in far if q[1] or abs(q[2] - turn) > 0.05]
    rows.add("물림의 여유: 축 사이가 뽑기 오차 0.3 의 4배 넘게 틀려도 다리 하나씩", not badf, f"그린 대로의 바퀴와 두 팔에서 바퀴 축이 네 쪽으로 {FAR:g} mm 어긋난 {len(far)}가지" + (f". 틀린 것 {badf[:4]}" if badf else ""))
    both = max(min(pin_lift(p, "A", PIN_E), pin_lift(p, "B", PIN_E)) for p in np.arange(-AMP_X, AMP_X + 0.01, 0.1))
    rel = [v for q in allm for v in q[4]]
    rows.add("두 팔을 함께 들어 다리를 둘 다 놓는 자리가 없음", both < 0.0, f"진자 꼬치가 한 팔의 핀을 밀 때 다른 팔의 핀과는 늘 떨어져 있음(핀 둘이 다 0.6 mm 안으로 와도 두 팔 가운데 덜 들린 쪽이 쉬는 자리보다 {-both:.2f}도 아래 = 안 닿음). 앞의 {len(allm)}가지에서도 한 팔이 놓은 바퀴를 늘 다른 팔이 받음")
    L_ = min(stop_frame(k)[3] for k in KS)
    hold_, need_ = (min(rel) - B_LIFT) * DEG * L_, min(pin_lift(AMP, "A", PIN_E), pin_lift(-AMP, "B", PIN_E))
    rows.add("걸리는 깊이와 핀이 팔을 드는 길이가 뽑기 오차 0.3 의 3배를 넘고, 진자가 멈춤까지 가면 꼭 놓아줌", min(B_LOCK * DEG * L_, hold_, B_LIFT * DEG * CH) > 0.9 and max(rel) + 0.3 < need_,
             f"핀이 팔레트를 {B_LIFT * DEG * CH:.1f} mm 밀어 팔을 {B_LIFT:g}도 들고, 다리 끝은 멈춤에 {B_LOCK * DEG * L_:.2f} mm 깊이로 걸림. 다리를 놓아주는 들린 각은 오차를 섞어 {min(rel):.2f}~{max(rel):.2f}도(가장 얕을 때도 멈춤이 {hold_:.2f} mm 더 들려야 놓임). 진자가 멈춤 {AMP:g}도까지 가면 핀의 틈이 0.6 벌어져도 {need_:.2f}도 들림")
    rw = [q for et in E3 for ep in E3 for q in J[f"both_ways({et}, {ep})"][1]]
    rows.add("되감기: 되감는 실을 당기면 진자가 어디에 있든 바퀴가 막힘없이 거꾸로 돎", all(q[1] for q in rw), f"윤곽의 오차, 축의 밀림, 쉬는 각, 핀의 틈을 섞고 진자를 가운데와 두 끝에 세운 {len(rw)}가지에서 " + ("모두 다리가 멈춤의 빗면을, 핀이 팔레트의 빗면을 밀어내며 두 바퀴 넘게 돎" if all(q[1] for q in rw) else f"틀린 것 {[q for q in rw if not q[1]][:4]}"))
    sl = J["slide_lock()"]
    rows.add(f"바퀴가 팔을 미는 모든 자리에서 안 잠김(잠기기 시작하는 마찰 {X.LOCK_NEED:g} 이상)", min(v for v, _ in sl.values()) >= X.LOCK_NEED and sum(n_ for _, n_ in sl.values()) > 1000, "닿는 자리의 법선으로, 두 축의 마찰까지. 윤곽 오차 0.3 과 축이 0.4 밀린 네 쪽을 섞음: " + ", ".join(f"{k_} {v:.2f}({n_}자리)" for k_, (v, n_) in sl.items()))
    fr = s["fall"]
    rows.add("팔이 제 무게로 내려옴: 무게의 돌림힘이 축 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상", all(fr[0.5, e] >= 5.0 and fr[0.77, e] >= 1.1 for e in (0.0, 0.3)), "두 팔과 들린 각 전체에서 가장 작은 값: " + ", ".join(f"마찰 {m:g} 에서 {fr[m, 0.0]:.1f}배(구멍이 0.3 클 때 {fr[m, 0.3]:.1f}배)" for m in (0.2, 0.5, 0.77)) + f". 오른팔 {mass('오른팔') / G9:.0f} g, 왼팔 {mass('왼팔') / G9:.0f} g")
    rt = s["ratio"]
    rows.add("추가 바퀴를 돌리는 힘이 바퀴 축 마찰의 5배(마찰 0.5), 1.1배(0.77) 이상이고, 팔을 들어 올리는 몫까지 더해도 1.5배(0.5), 1.1배(0.77) 이상", all(rt[0.5, e][0] >= 5.0 and rt[0.77, e][0] >= 1.1 and rt[0.5, e][1] >= 1.5 and rt[0.77, e][1] >= 1.1 for e in (0.0, 0.3)),
             f"추 {weight() / G9:.0f} g(동전 {COINS}개), 도르래 축의 마찰로 잃는 힘까지 셈: " + ", ".join(f"마찰 {m:g} 에서 {rt[m, 0.0][0]:.1f}배와 {rt[m, 0.0][1]:.2f}배(구멍이 0.3 크고 감개가 0.3 작을 때 {rt[m, 0.3][0]:.1f}배와 {rt[m, 0.3][1]:.2f}배)" for m in (0.2, 0.5, 0.77)))
    ru = s["run"]
    rows.add("진자가 스스로 가지 않고 손으로 흔드는 까닭(판가름)", ru[0.5][0] < ru[0.5][1], "한 왕복에 두 팔의 무게가 진자를 미는 일과 진자 축에서 비벼지며 잃는 일: " + ", ".join(f"마찰 {m:g} 에서 {v[0]:.2f} 대 {v[1]:.2f} 밀리줄" for m, v in ru.items()) + ". 뽑은 플라스틱의 마찰에서는 늘 잃는 쪽이 크므로 스스로 가는 것으로 만들지 않음")
    kn, bo = s["knock"], s["bounce"]
    rows.add("다리가 떨어져 멈춤을 칠 때 팔이 튀어 올라도 다리를 안 놓침(수천 가지에서 0번, 가장 나쁠 때도 0.3 넘게 걸려 있음)", bo[1] == 0 and bo[2] == 0 and bo[3] > 0.3 and bo[0] >= 3000, f"추·실·도르래·두 바퀴·팔이 함께 움직이는 시간 흉내 {bo[0]}가지(마찰 0.1·0.2·0.5·0.77, 치는 자리의 굳기 1 mm 에 50~8000 뉴턴, 팔의 관성 0.85~1.2배, 동전 하나 더, 칠 때의 줄어듦 0.07·0.15 와 0.07·0.2, 바퀴와 팔의 윤곽 0.3, 축 사이 {OFF:g}, 팔이 쉬는 각 {REST_E:g}도의 오차를 절반은 맨 끝 값으로 마구 섞음): 놓친 것 {bo[1]}, 안 걸린 것 {bo[2]}. 가장 많이 튄 길이 {bo[5]:.2f} mm, 빠지기까지 남은 가장 작은 길이 {bo[3]:.2f} mm(그때 걸리는 깊이 {bo[4]:.2f})")
    up = s["lift"]
    e = (weight() + COIN_G * G9) * up
    rows.add(f"떨어지는 추가 손가락을 치는 힘 {X.PINCH_LIM:.1f} 뉴턴 아래, 다 감으면 진자를 {N_TOOTH}번 흔들 수 있음", math.sqrt(20.0 * e) < X.PINCH_LIM and N_TOOTH >= 6, f"동전을 하나 더 넣은 추({weight() / G9 + COIN_G:.0f} g)를 되감는 실로 끝까지 올렸다가(추 통이 덮개에 걸릴 때까지. 통을 여러 쪽으로 기울여 보며 입체로 찾은 가장 높은 자리) 실이 끊어져 바닥까지 무게 중심이 {up:.1f} mm 떨어질 때의 에너지 {e:.1f} 밀리줄, 살이 1 mm 에 10 뉴턴으로 눌릴 때 {math.sqrt(20.0 * e):.1f} 뉴턴. 한 번 흔들 때 {DROP1:.2f} mm 내려감")
    lk, nd = s["swing"]
    rows.add(*X.lock_row(lk))
    rows.add(*X.hand_row(nd))
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 2)]))
    c, (o1, o2, o3) = J["cage()"], J["openings()"]
    rows.add("바퀴·두 팔·도르래에는 손가락이 아예 안 닿음(살창 덮개 속)", c[0] == 0 and c[1] == 0 and c[2] > 0 and max(o1, o2) + 0.6 < 7.5 and o3 < 0.01,
             f"입체에서 바로 잰 살창 구멍과 진자 꼬치 홈의 내접원(가장 좁은 단면에서 가장 큰 구멍) {o1:.2f} mm, 실이 나오는 홈의 폭 {o2:.2f} mm 라 0.6 넓게 뽑혀도 7.5 아래. 진자 축의 구멍은 흔들리는 내내 진자가 0.8 mm 앞에서 덮음(안 덮인 넓이 {o3:.2f}). 창과 홈의 폭 전체가 0.6 넓게 뽑힌 덮개를 넣고, 0.5 mm 칸으로 다 눌린 가는 손가락(지름 7.5)이 밖에서 이어져 갈 수 있는 자리 {c[2]}칸 가운데 덮개 안 {c[1]}칸, 거기서 닿는 바퀴와 팔 {c[0]}칸(진자가 가운데와 두 끝에 있을 때). 끼임 셈에서 바퀴와 두 팔은 이 까닭으로 뺌")
    hb = J["fe_hub()"]
    fe = [("진자 축의 뿌리", hb[0]), ("진자 축의 뿌리에서 뒤쪽", hb[1]), ("진자 막대(아래 끝·창 옆·손잡이 둘레를 앞으로 당길 때)", J["fe_bar(0)"]), ("진자 막대의 창 위쪽(같은 때. 틈이 없어 속을 무르게도 봄)", J["fe_bar(3)"]), ("진자 막대(손잡이를 옆으로 밀 때)", J["fe_bar(1)"]), ("진자 꼬치 구멍 둘레", J["fe_bar(2)"]), ("앞 바퀴의 다리와 가운데(떨어져 칠 때 1.5배, 세 혀에 버팀)", J["fe_leg('A')"]), ("뒤 바퀴의 다리(1.5배)", J["fe_leg('B')"]), ("오른팔과 멈춤 D(1.5배)", J["fe_arm('A')"]), ("왼팔과 멈춤 E(1.5배)", J["fe_arm('B')"]),
          ("아래쪽 팔(오른팔)", J["fe_rod('A')"]), ("아래쪽 팔(왼팔)", J["fe_rod('B')"]), ("덮개의 진자 축 구멍 둘레", J["fe_ring(0)"]), ("받침판의 진자 축 구멍 둘레", J["fe_ring(1)"]), ("덮개의 살창을 손끝으로 누를 때", J["face_poke()"])]
    mix = [math.hypot(J[f"fe_arm('{k}')"]["s"] + s["out"][k][0], math.sqrt(3) * s["out"][k][1]) for k in KS]
    top = max(kn[0].values())
    rows.stress([*s["stress"], *fe, ("두 팔(멈춤이 앞이나 뒤로 치우쳐 생기는 앞뒤 굽힘과 비틀림까지 가장 큰 값끼리 합침)", max(mix), X.LIM_P)], note=f"손잡이뿐 아니라 진자의 맨 아래 끝을 50 뉴턴으로 옆으로 밀고 앞으로 당길 때(앞으로 당기는 힘은 빗장이 덮개에 걸려 받음. 축통이 구멍 틈만큼 기울면 아래 끝이 {2 * (J_CL - 0.2) / SIDE * LK:.1f} mm 넘게 나오므로 {LK_G + 0.2:.1f} mm 만에 걸리는 빗장이 먼저임), 진자의 창 옆을 앞으로 당길 때(축의 뿌리에 {M_TIP / 1000:.1f} 뉴턴미터, 두 구멍에 저마다 {M_TIP / SIDE:.0f} 뉴턴), 되감는 실을 50 뉴턴으로 당길 때(다리 끝에 {TOOTH:.1f} 뉴턴), 다리가 떨어져 멈춤을 칠 때(추가 한 일 {kn[1]:.2f} 밀리줄이 모두 닿는 자리, 다리, 팔의 휨으로 가는 하나의 모형. 닿는 굳기 " + ", ".join(f"{a_:.0f} 이면 {v:.1f}" for a_, v in kn[0].items()) + f" 뉴턴. 가장 큰 {top:.1f} 뉴턴의 1.5배인 {1.5 * top:.1f} 뉴턴으로 셈). 아래쪽 팔과 핀이 받는 가장 큰 힘은 추를 50 뉴턴으로 당겨 걸린 다리를 마찰 0.77 로 놓아줄 때의 {s['rod'][0]:.1f} 뉴턴")
    hn, ht, hf = J["held()"]
    rows.add("진자가 팔을 들 때 다리나 핀이 바깥에서 막는 자세가 없어, 진자의 50 뉴턴이 팔에 걸리지 않고 덮개 홈의 끝에서 멈춤", hf <= 0.3 and d["room"][0] > 0.6, f"바퀴를 0.15도마다 세워 두고 바퀴와 팔의 오차 다섯 가지로 두 팔을 {B_UP:g}도까지 들어 본 {ht}자리 가운데 위로 막히는 데 {hn}자리, 바퀴가 {hf:.1f}도 비켜나면 풀림(윤곽을 0.15도 칸으로 본 결의 끝). 팔을 {B_UP:g}도까지 들어도 덮개 벽까지 {d['room'][0]:.2f} mm 남음")
    rows.pegs(s["pull"], len(pegs))
    (v1, w1, n1), (v2, w2, n2) = d["over"]
    rows.add("실제 입체끼리 겹침 0", max(v1, v2) <= X.TOL_V, f"한 왕복의 {n1}자세와 바닥판까지 넣은 {n2}자세, 모든 짝에서 겹침 최대 {max(v1, v2):.4f} 세제곱 mm")
    lm = d["limits"]
    rows.add("진자가 덮개 홈의 끝에서 멈춤: 다리를 놓아주는 각보다 크고, 물림을 확인한 각보다 작음", all(AMP - 0.4 < a < AMP_X - 0.3 and v > 5 for a, v in lm), "오른쪽과 왼쪽 " + ", ".join(f"{a:.1f}도(0.4도 더 가면 {v:.0f} 세제곱 mm 막힘)" for a, v in lm) + f". 멈춤은 팔을 거치지 않고 진자 꼬치가 덮개에 바로 닿음. 물림은 {AMP - 0.4:g}도와 {AMP_X:g}도에서 확인")
    sp = d["stops"]
    rows.add("안 빠짐: 모양이 막음(입체를 0.05 mm 씩 움직여 봄)", all(v[1] > 0.3 and v[0] < 2.0 for v in sp.values()), "처음 닿는 거리와 0.4 mm 더 갔을 때 막힌 부피: " + ", ".join(f"{k} {p:.2f} mm·{w_:.1f} 세제곱 mm" for k, (p, w_) in sp.items()))
    wr = d["wrong"]
    rows.add("틀린 방향으로는 못 끼움(1 세제곱 mm 넘게 막힘)", min(wr.values()) > 1.0, "돌려 가며 넣어 보아 가장 덜 막힌 값: " + ", ".join(f"{k} {v:.0f}" for k, v in wr.items()) + " 세제곱 mm")
    fd, fw = d["fing"]
    rows.add("손잡이: 앞 끝 60 mm 이내, 쥔 손가락이 다른 것과 13.2 mm 이상", fd >= 13.2 and ZK <= 60, f"지름 {2 * KR:g}, 뒤판 앞 {ZK:g} mm. 손가락(지름 16, 끝 15 mm)에서 가장 가까운 것 {fw} {fd:.1f} mm")
    X.seen_row(rows, J["seen()"])
    w = max(v for _, v in d["order"])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", w <= X.TOL_V, f"{len(d['order'])}가지를 1 mm 씩 옮겨 넣고, 거꾸로 세워 끼운 진자를 5도씩 아래로 돌려 봄: 겹침 최대 {w:.4f} 세제곱 mm")
    r4 = d["room"]
    low = min(ZPL0 - ZFL - 0.9, ZF0 - ZPL1 - 1.15)    # 앞뒤 놀음: 바퀴 앞으로 0.45 와 팔 뒤로 0.45, 바퀴 뒤로 0.6 과 팔 앞으로 0.55
    tg = thread_gap()
    rows.add("스치는 짝의 옆 틈: 두 부품이 둘레로 0.3 씩 크게 뽑히거나 앞뒤로 놀아도 남음(0.6 넘음)", min(CL_W, PL_CL, ZL0 - ZH1, low, SZ["B"][0] - ZP - 0.5, *r4) > 0.55 and min(CL_W, PL_CL, ZL0 - ZH1, low, NOSE[1] - NOSE[0], tg, *r4) > 0.6, f"바퀴와 덮개 벽 {CL_W:g}, 도르래와 벽 {PL_CL:g}, 팔과 덮개 벽 {r4[0]:.2f}, 두 팔 사이 {r4[1]:.2f}, 진자 축과 팔의 통 {r4[2]:.2f}, 팔과 바퀴의 통 {r4[3]:.2f}, 덮개의 코와 앞 바퀴의 구멍 {NOSE[1] - NOSE[0]:.2f}, 진자와 덮개 앞면 {ZL0 - ZH1:.1f}, 실과 다른 부품(홈의 벽) {tg:.2f}, 팔레트와 뒤 바퀴 {ZPL0 - ZFL:.1f}, 팔레트와 앞 바퀴 {ZF0 - ZPL1:.1f} mm(앞뒤 놀음까지 가장 나쁠 때 {low:.2f} mm)")
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 앞 끝이 뒤판 앞 60 mm 이내", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and SK_B == SK_C == SK_P and SK_B - K.BOARD_T <= ZH1 and ZH0 + 5 < SK_B - K.BOARD_T and ZH0 + 3 < SK_W <= ZH1 + 0.5 and RINGS == {2: 0, 4: 0},
             f"{CUT_TXT}. 받침 꼬치는 뒤판·받침판·덮개를 함께 꿰고 덮개 앞면보다 {ZH1 - SK_B + K.BOARD_T:.1f} mm 안쪽에서 끝남. 바퀴와 두 팔, 도르래의 꼬치는 받침판과 덮개가 양쪽에서 붙듦. 멈춤 고리는 쓰지 않음")
    cut = sorted((int(p), int(c_)) for p, c_ in re.findall(r"(\d+) mm (\d+)개", T[0]))
    used = [(int(p), int(c_)) for t_ in T[1:] for p, c_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_)]
    tally = sorted((L_, sum(c_ for p, c_ in used if p == L_)) for L_ in {p for p, _ in used})
    texts = [GUIDE["principle"], GUIDE["note"]] + T + GUIDE["ask"] + GUIDE["simplify"] + [p["label"] + " " + p["pose"] for p in PARTS] + [c_["use"] for c_ in SKEWERS] + [x for q in BUY for x in q]
    wrong_ = [c_ for c_ in X.Rows.BAD if any(c_ in t_ for t_ in texts)] + [c_ for c_ in ("뉴턴", "파스칼", "단위") if any(c_ in t_ for t_ in texts)]
    holes = [h for t_ in T[1:3] for h in re.findall(r"\b[A-U]\d+\b", t_)]
    want = {}
    for c_ in SKEWERS:
        want[c_["len"]] = want.get(c_["len"], 0) + c_["count"]
    ok = not wrong_ and all(c_["count"] == len(c_["at"]) for c_ in SKEWERS) and cut == tally == sorted(want.items()) and 5 <= len(T) <= 9 and holes == [*H1, *H2]
    rows.add("학생 글: 기호·어려운 말 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 5~9개", ok, "맞음" if ok else f"틀림 {wrong_} {cut} {tally} {holes}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SKC = ("#c8a165", "#6b4f2a")
PAL = {"받침판": ("#fde3c4", "#b45309"), "덮개": ("#e2e8f0", "#475569"), "뒤 바퀴": ("#fb923c", "#9a3412"), "앞 바퀴": ("#fde68a", "#854d0e"), "오른팔": ("#93c5fd", "#1e40af"), "왼팔": ("#c4b5fd", "#5b21b6"), "진자": ("#86efac", "#15803d"), "손잡이": ("#4ade80", "#166534"), "빗장": ("#f9a8d4", "#9d174d"), "도르래": ("#fca5a5", "#991b1b"), "추 통": ("#fde047", "#854d0e")}
RGB = {"뒤판": (232, 211, 176), "받침판": (240, 190, 130), "덮개": (205, 210, 218), "뒤 바퀴": (250, 140, 60), "앞 바퀴": (250, 215, 110), "오른팔": (110, 165, 245), "왼팔": (165, 140, 240), "진자": (110, 205, 120), "손잡이": (70, 190, 100), "빗장": (240, 120, 180), "도르래": (240, 130, 130), "추 통": (250, 225, 70)}


def flat(m):
    return K.D.man_plan(m).buffer(0.02).buffer(-0.02).simplify(0.03)


def threads(y):
    """앞에서 본 세 실의 길(추 통 바닥의 높이 y): 바퀴와 도르래를 잇는 실, 추의 실, 되감는 실"""
    p, q = thread_dir()
    x, t = cup_x(), y + CUP_H - 4.0
    two = LineString([*(pol(RS + 0.5, a, PL) for a in np.linspace(60, 0, 8)), (x, t + LOOP), (x - CUP_RI, t), (x + CUP_RI, t), (x, t + LOOP)])
    a, b = rewind_dir()
    e = a + (b - a) * (XO + 3.0 + a[0]) / (a[0] - b[0])
    return LineString([tuple(p), tuple(q)]), two, LineString([tuple(a), tuple(e), (-XO - 7.0, e[1] - 8), (-XO - 8.0, e[1] - 30)])


def thread_gap():
    """세 실(지름 1)과, 감기는 바퀴·도르래를 뺀 모든 입체 사이의 가장 좁은 틈: 실의 높이와 앞뒤로 1.5 밀린 단면에서, 진자를 가운데와 두 끝에 두고"""
    p, q = thread_dir()
    a, x, out = rewind_dir()[0], cup_x(), 99.0
    ln = [(LineString([p, q]), Z_TH), (LineString([a, (-XO - 3.0, a[1])]), Z_TH), (LineString([(x, PL[1]), (x, CUP_TOP)]), Z_CUP)]
    for s in (0.0, 0.25, 0.75):
        for k, m in {**statics(), **movers(s)}.items():
            if k not in ("뒤 바퀴", "도르래"):
                cuts = [(g, K.D.man_slice(m, z + d)) for g, z in ln for d in (-1.5, 0.0, 1.5)]
                out = min([out, *(g.distance(c) - 0.5 for g, c in cuts if not c.is_empty)])
    return out


PEG_KEYS = [*(f"꼬치 {h}" for h in H_B), *(f"팔 꼬치 {H_C[k]}" for k in KS), "도르래 꼬치"]


def front(s):
    d = {**statics(), **movers(s)}
    ks = ["받침판", "바퀴 꼬치", *PEG_KEYS, "뒤 바퀴", "도르래", "오른팔", "왼팔", "앞 바퀴", "추 통", "덮개", "진자 꼬치", "진자", "빗장", "손잡이"]
    return {k: (flat(d[k]), PAL.get(k, SKC)) for k in ks}


def iso(f, names, s, x0, y0, sc, az, el, mid=(12.0, 100.0, 15.0)):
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


def beat_graph(f, x0, y0, w, h, rows):
    """진자 각, 두 팔이 들린 각, 바퀴 각을 시간 차례로 위아래 세 칸에"""
    n = max(len(rows) - 1, 1)
    ts = [i * w / n for i in range(len(rows))]
    hs = (0.26, 0.26, 0.36)
    spec = [
        ('진자가 기운 각', [('#15803d', [r[0] for r in rows])], -7, 7, ()),
        ('두 팔이 들린 각(파랑 오른팔, 보라 왼팔)',
         [('#1d4ed8', [r[2] for r in rows]), ('#7c3aed', [r[3] for r in rows])], -0.5, 7, ()),
        ('두 바퀴가 반시계 방향으로 돈 각(도)',
         [('#b45309', [r[1] - rows[0][1] for r in rows])], -5, 125, (0, 60, 120)),
    ]
    y = y0
    for (title, series, lo, hi, grid), hh in zip(spec, hs):
        ph = hh * h  # 칸 세로 길이
        f.raw(f"<rect x='{x0}' y='{y}' width='{w}' height='{ph}' fill='#ffffff' stroke='#94a3b8'/>")
        f.text(x0 + w / 2, y - 4, title, 's', 'middle', px=True)
        py = lambda v, y=y, ph=ph, lo=lo, hi=hi: y + ph - (v - lo) / (hi - lo) * ph      # noqa: E731
        for g in grid:  # 기준 선과 왼쪽 눈금 글자
            f.raw(f"<line x1='{x0}' y1='{py(g)}' x2='{x0 + w}' y2='{py(g)}' stroke='#cbd5e1' stroke-width='1'/>")
            f.text(x0 + 4, py(g) - 3, str(g), 's', 'start', px=True)
        for color, vals in series:  # 곡선은 polyline 하나
            pts = ' '.join(f"{x0 + t:.1f},{py(v):.1f}" for t, v in zip(ts, vals))
            f.raw(f"<polyline points='{pts}' fill='none' stroke='{color}' stroke-width='2.5'/>")
        y += ph + 0.06 * h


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
    f.text(20, 48, "추가 두 바퀴(앞 노랑, 뒤 주황)를 반시계 방향으로 돌리려 하고, 바퀴는 핀으로 두 팔(파랑, 보라)을 조금 들어 올리고 다리로 걸려요. 진자(초록)가 팔을 더 들어 바퀴를 놓아줘요", "s", "start", px=True)
    f.at(400, 750, 3.25)
    board(f)
    S_ = 0.1
    for k, (g, c) in front(S_).items():
        f.path(g, *c, 0.9, 0.35 if k == "덮개" else 0.55 if k == "진자" else 0.95)
    for t in threads(CUP_Y - DROP1 * S_):
        f.path(t.buffer(0.5), "#1f2937", "#1f2937", 0.4)
    f.label(PL[0], PL[1] + 6.0, 118, 160, "도르래", "start")
    f.label(cup_x(), CUP_Y + 4, 119, 132, "추 통(동전)", "start")
    f.label(10.0, 63.5, 119, 76, "오른쪽 팔레트", "start")
    f.label(-10.6, 82.7, -84, 202, "왼쪽 팔레트", "end")
    f.label(31.7, 100.3, 119, 94, "멈춤 D(앞 바퀴)", "start")
    f.label(-35.3, 83.3, -84, 190, "멈춤 E(뒤 바퀴)", "end")
    f.label(-49.0, 95.0, -84, 178, "왼팔", "end")
    f.label(6.0, S[1] - LB + 4, 119, 113, "진자 손잡이", "start")
    f.label(-XO - 7.8, 78.0, -112, -10, "되감는 실", "start")
    f.label(-24.6, 64.6, -72, -10, "뒤 바퀴", "start")
    f.label(-1.5, 49.0, -42, -10, "앞 바퀴", "start")
    f.label(-PIN_X, W[1] + PIN_Y, -10, -10, "두 팔의 아래 끝", "start")
    f.label(0.0, S[1] - LK, 26, -10, "빗장", "start")
    f.label(70.0, 30.0, 119, 14, "살창 덮개", "start")
    f.text(1130, 74, "덮개를 떼고 본 모습", "t", "middle", px=True)
    for ks in (("받침판",), ("도르래 꼬치", "바퀴 꼬치", "도르래", "뒤 바퀴"), ("오른팔", "왼팔"), ("앞 바퀴",), ("진자 꼬치", "진자", "손잡이", "추 통")):
        iso(f, ks, S_, 1140, 290, 2.0, 24, 16)
    q = beat()[::4]
    f.text(1130, 515, "진자가 한 번 갔다 올 때", "t", "middle", px=True)
    beat_graph(f, 930, 545, 400, 265, [tuple(float(v) for v in r) for r in q])
    K.notes(f, 840, ["● 팔이 바퀴에 들린 높이보다 더 낮은 데까지 내려오며 진자를 밀어요.", "● 바퀴의 선이 올라가는 때가 다리를 놓아주는 때예요."], x=880)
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
            g.text(cx, cy + hh * s + 40 + 15 * i, tx, "s", "middle", px=True)
    at = {"base": (180, 270, 1.6), "hood": (510, 270, 1.6), "wheel": (770, 170, 1.7), "front": (770, 412, 1.5), "arm-right": (930, 250, 1.7), "arm-left": (1060, 250, 1.7), "lever": (1260, 270, 1.7), "knob": (560, 610, 2.6), "pulley": (750, 610, 2.6), "cup": (940, 610, 2.6), "latch": (1090, 610, 2.6)}
    more = {"base": [f"판 두께 {ZB:g}. 두 팔을 받치는 기둥이 둘"], "hood": [f"살 사이 {GAP:g}라서 손가락이 안 들어가요. 앞판 두께 {ZH1 - ZH0:g}"], "wheel": [f"다리 끝까지 반지름 {R:g}", f"다리 두께 {ZLG - ZW0:g}, 핀 지름 {2 * RP_:g}"], "front": [f"두께 {ZW1 - ZF0:g}, 뒤쪽에 턱이 셋"], "arm-right": ["멈춤이 앞으로 뻗어요"], "arm-left": ["멈춤이 뒤로 뻗어요"], "lever": [f"축 지름 {2 * RJ:g}"], "knob": [f"손잡이 지름 {2 * KR:g}"], "pulley": ["홈 두 줄"], "cup": [f"안지름 {2 * CUP_RI:g}"], "latch": [f"목의 폭 {LK_W:g}"]}
    for p in PARTS:
        k = p["file"][4:-4]
        show(p["make"](), *at[k], p["label"].split("(")[0], more[k])
    K.notes(g, 780, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리는 쓰지 않아요.",
                     "뽑을 부품: " + ", ".join(f"{p['label'].split('(')[0]} {p['count']}" for p in PARTS) + ".",
                     "사 올 것: " + ", ".join(f"{a.split('(')[0].split('.')[0]} {n}" for a, n in BUY)])
    return g.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    q, T = front(0.0), GUIDE["steps"]
    only = lambda *ks: [q[k][0] for k in ks]                                  # noqa: E731
    base, whl, pul, arm, hood = only("받침판"), only("뒤 바퀴", "바퀴 꼬치"), only("도르래"), only("왼팔", "오른팔", "앞 바퀴"), only("덮개")
    lev, cup = only("진자", "진자 꼬치", "손잡이", "빗장"), only("추 통")
    t1, t2, t3 = (t.buffer(0.6) for t in threads(CUP_Y))
    side, pegs = [("뒤판", K.BOARD_T, "board"), ("받침판", ZB, "new")], [*H1, *H2]
    old = base + whl + pul + arm + hood
    steps = [
        dict(cap=T[0]),
        dict(cap=T[1], new=base, sk=pegs, stack=side, stack_title="받침 꼬치 옆모습"),
        dict(cap=T[2], new=[*whl, t3], old=base, sk_old=pegs),
        dict(cap=T[3], new=[*pul, t1], old=base + whl, sk_old=pegs),
        dict(cap=T[4], new=arm, old=base + whl + pul, sk_old=pegs),
        dict(cap=T[5], new=hood, old=base + whl + pul + arm, sk_old=pegs),
        dict(cap=T[6], new=lev, old=old, sk_old=pegs, spin=[(S[0], S[1], 62.0, 197.0, 250.0)]),
        dict(cap=T[7], new=[*cup, t2, t3], old=old + lev, sk_old=pegs),
        dict(cap=T[8], new=[t2, t3], old=old + lev + cup, sk_old=pegs, arrows=[(-16, S[1] - LB - 18, 16, S[1] - LB - 18), (cup_x() - 20, 70, cup_x() - 20, 45)]),
    ]
    at, raw = K.Fig.at, K.Fig.raw

    def aside(f, t):                                         # 세로로 바로 붙은 구멍(D1~D3, R1~R3)의 이름은 점의 옆에 써서 안 겹치게
        m = re.search(r'<text x="([\d.]+)" y="([\d.]+)" text-anchor="middle"(.*)>([DR])([123])</text>', t)
        if m:
            w = -1 if m[4] == "D" else 1
            t = f'<text x="{float(m[1]) + 7 * w:.1f}" y="{float(m[2]) + 10.8:.1f}" text-anchor="{"end" if w < 0 else "start"}"{m[3]}>{m[4]}{m[5]}</text>'
        return raw(f, t)
    K.Fig.raw = aside
    K.Fig.at = lambda f, x, y, q: at(f, x, y, 0.86 * q)      # 뒤판 위로 나온 진자와 추 통이 칸 끝에 안 잘리게 이 그림만 조금 작게
    try:
        return step_sheet(steps)
    finally:
        K.Fig.at, K.Fig.raw = at, raw


def step_sheet(steps):
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=430,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    T, mv, st = GUIDE["steps"], movers(0.0), statics()
    pr = lambda f_, m: dict(kind="print", file=f"{NO}-{f_}.stl", solid=m)     # noqa: E731
    s_ = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)          # noqa: E731
    return dict(turn=0, view=dict(az=28, el=22), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("base", st["받침판"]), *(s_(SK_B, h, st[f"꼬치 {h}"]) for h in H1), *(s_(SK_C, H_C[k], st[f"팔 꼬치 {H_C[k]}"]) for k in "BA"), s_(SK_P, H_P, st["도르래 꼬치"])]),
        dict(text=T[2], add=[s_(SK_W, "받침판 가운데 구멍", st["바퀴 꼬치"]), pr("wheel", mv["뒤 바퀴"])]),
        dict(text=T[3], add=[pr("pulley", mv["도르래"])]),
        dict(text=T[4], add=[pr("arm-left", mv["왼팔"]), pr("arm-right", mv["오른팔"]), pr("front", mv["앞 바퀴"])]),
        dict(text=T[5], add=[pr("hood", st["덮개"])]),
        dict(text=T[6], add=[pr("knob", mv["손잡이"]), pr("lever", mv["진자"]), pr("latch", mv["빗장"]), s_(SK_T, "진자 아래 구멍", mv["진자 꼬치"])]),
        dict(text=T[7], add=[pr("cup", mv["추 통"])]),
        dict(text=T[8], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
