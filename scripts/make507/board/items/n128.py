# 128 세 날개 축과 턱 달린 네모 틀(구멍판 방식) — 날개(팔) 셋이 난 축을 시계 방향으로 고르게 돌리면, 날개 끝 공이 네모 틀 안쪽의
# 두 턱을 차례로 밀어 틀이 곧게 왕복한다. 축 한 바퀴에 틀이 세 번 오가고, 한 번 밀 때마다 41.2도 밀고 18.8도 쉰다.
# 3D 모델 src/mm507/models/m128.ts, 키트 src/mm507/kit/k128.ts(K128·frameShift128·wiperOutline128·frameHoleOutline128), 설계표 docs/mm507-sheets/128.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것: 날개 공 중심 반지름 25, 공 반지름 4.25, 허브 반지름 9.5, 팔 폭 4.5, 120도 간격 셋, 틀 창 91 × 65(모서리 6),
#   테 폭 8, 턱의 미는 면이 틀 중심에서 ±20.5, 턱 두께 7.35, 미는 면 끝 높이 ±12.25, 턱 끝이 4.8 더 내려온 비스듬한 밑면, 뿌리 둥근 살 6.5,
#   위 턱은 오른쪽 위·아래 턱은 왼쪽 아래(점대칭), 시계 방향으로만 돎, 틀이 곧게만 미끄러짐.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 받침틀 한 몸 = 뒤판에 붙는 판(가로 팔 + 세로 띠) + 날개가 도는 지름 12 굴대(세워 뽑음).
#     안내 꼬치 둘(D8·R8)과 축 꼬치(K8)로 뒤판에 붙는다. 날개 축을 꼬치 대신 굴대가 받쳐 손 힘·턱 힘이 꼬치를 휘지 않는다.
#   · 모델의 안내 막대·블록 대신 틀 좌우 귀에 긴 홈을 내어, 뒤판에 세운 안내 꼬치(D8·R8) 둘레를 미끄러지게 했다(검토에서 바꿈, 아래 「틀 안내」).
#     홈 끝이 틀의 멈춤, 꼬치 앞 고리가 틀이 앞으로 빠지지 않게 잡는다.
#   · 날개 판에 손잡이 꼬치 구멍(축에서 18 mm)을 한 몸으로 붙였다. 틀이 한 바퀴 내내 오지 않는 자리라 날개와 같은 높이에 있다.
#   · 날개 축 K8(모델 y 87.5 → 90, 2.5 mm 위). 틀 중심도 같은 높이.
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 128
NAME = "세 날개 축과 턱 달린 네모 틀"
MODEL = "m128"

# ═════════════════ 모델 값 → 치수(모델 × 50) ═════════════════
U = K.UNIT
R = 0.5 * U                        # 날개 공 중심 반지름 25
RB = 0.085 * U                     # 공 반지름 4.25
HUB_R = 0.19 * U                   # 허브 반지름 9.5
ARM_HW = 0.045 * U                 # 팔 반폭 2.25
WI, HI = 0.91 * U, 0.65 * U        # 창 반폭 45.5, 반높이 32.5
RC = 0.12 * U                      # 창 모서리 6
BAND = 0.16 * U                    # 테 폭 8
WO, HO = WI + BAND, HI + BAND      # 바깥 반폭 53.5, 반높이 40.5
OUT_R = 0.2 * U                    # 바깥 모서리 10
TD = 0.41 * U                      # 턱의 미는 면 20.5
TW = 0.147 * U                     # 턱 두께 7.35
YC = 0.245 * U                     # 미는 면 끝 높이 12.25
TIP = 0.096 * U                    # 턱 끝이 더 내려온 양 4.8
FIL = 0.13 * U                     # 뿌리 둥근 살 6.5
POSE = 35.0                        # 판화 자세: 미는 날개가 35도

REACH = math.sqrt((R + RB) ** 2 - YC ** 2)
SMAX = REACH - TD                                          # 반 행정 6.06
PHI_E = math.degrees(math.asin(YC / (R + RB)))             # 공이 턱 모서리를 놓는 각 24.76
PHI_1 = math.degrees(math.acos((REACH - 2 * SMAX - RB) / R))   # 공이 미는 면에 닿는 각 65.95
PUSH = PHI_1 - PHI_E                                       # 한 번 미는 동안 41.19도, 쉼 60 − 41.19

AX_H = "K8"
AX = K.hole(AX_H)                  # (0, 90)
M_AX = (0.0, 87.5)

# ── 앞뒤(d) 쌓기 ──
PT = 3.5                           # 받침틀 판 두께(d 0~3.5)
FD0 = PT + 0.4                     # 틀 뒷면 3.9
FT = 0.12 * U                      # 틀 두께 6(모델)
FD1 = FD0 + FT                     # 틀 앞면 9.9
HB = PT + 0.4                      # 날개 허브 뒷면 3.9(받침틀 판에 닿으면 멈춤)
WB = PT + 1.6                      # 날개 판 뒷면 5.1(날개가 기울어도 판에 안 닿게)
WF = WB + 10.0                     # 날개 앞면 15.1
LIP = 2.0                          # 날개 앞 막음(고리가 여기를 누름)
LIPB = WF - LIP                    # 13.1
BOSS_D = 12.0                      # 굴대 지름
BORE_D = BOSS_D + 0.4              # 날개 굴대 구멍(한쪽 0.2)
BOSS_TIP = LIPB - 0.3              # 굴대 끝 12.8
LIP_HOLE = K.SKEWER_D + 1.0        # 막음의 꼬치 구멍(꼬치에 힘이 안 가게 헐겁게)
Z_CUT = (WB + FD1) / 2             # 공과 턱이 닿는 높이의 가운데 7.5
RING_D0 = WF + 0.3
RING_T = 2.0

# ── 틀 안내: 틀 옆 귀의 긴 홈이 뒤판에 꽂힌 안내 꼬치(D8·R8)를 타고 미끄러짐 ──
#   (검토에서 바꿈) 처음 설계는 틀 꽂개에 꽂은 꼬치 막대 둘이 받침틀 안내 구멍(길이 10) 속을 미끄러졌다. 대나무 꼬치는 굵기·곧기가 고르지 않아
#   40 mm 꼬치가 1 mm 만 휘어도 안내 자리에서 꼬치 옆 어긋남이 틀이 오가는 동안 1 mm 넘게 바뀌어(틈은 한쪽 0.2) 끼었다.
#   틀과 한 몸인 출력 막대는 양쪽 막힌 안내 구멍에 끼울 길이 없다(틀이 두 안내 사이에 갇힘). 그래서 꼬치를 뒤판에 수직으로 세워 두고
#   틀 귀의 긴 홈이 그 둘레를 미끄러지게 했다. 꼬치는 움직이지 않고, 홈이 늘 꼬치의 같은 높이를 스쳐 휨이 거의 상관없다.
#   이 두 꼬치가 받침틀도 뒤판에 붙인다(C9·S9 꼬치와 막대 꼬치 둘이 없어짐). 홈 끝이 틀의 멈춤이다.
GUIDE_H = ("D8", "R8")             # 안내 꼬치 = 받침틀을 붙이는 꼬치
FIX_H = GUIDE_H
GXA = abs(K.hole(GUIDE_H[1])[0])   # 안내 꼬치가 축에서 옆으로 70
S_STOP = 9.5                       # 틀이 더 가면 홈 끝이 안내 꼬치에 닿음
SLOT_R = K.TURN_D / 2              # 홈 반폭(꼬치 둘레를 도는 구멍과 같은 틈)
LUG_WALL = 2.6                     # 홈 끝 벽
LUG_X0 = WO - 3.0                  # 귀가 테에 붙는 곳(틀 좌표)
LUG_X1 = GXA + S_STOP + SLOT_R + LUG_WALL   # 귀 바깥 끝 84.9
LUG_HW = SLOT_R + 3.2              # 귀 반높이(홈 위·아래 벽 3.2)
D_ROD = (FD0 + FD1) / 2            # 틀이 안내 꼬치에 닿는 높이의 가운데
PLAY_ROD = max(0.3, (K.TURN_D - 4.8) / 2 + 0.05)   # 틀이 안내 꼬치에서 노는 양(검사용: 가장 가는 꼬치 4.8 을 꽂아도)
ROD_GAP = (K.TURN_D - K.SKEWER_D) / 2   # 홈에서 실제로 노는 양(한쪽)
BOSS_PLAY = (BORE_D - BOSS_D) / 2  # 0.2
RING2_D0 = FD1 + 0.3               # 안내 꼬치 고리(틀 귀 앞, 틀이 앞으로 빠지지 않게)

# ── 받침틀 판 ──
ARM_HH = 7.0                       # 가로 팔 반높이
PAD_R = K.FIT_D / 2 + 3.0
ARM_X = GXA + PAD_R
STRIP_HW = 10.0                    # 세로 띠 반폭(틀이 앞뒤로 기울지 않게 위·아래 테 뒤를 받침)
STRIP_HH = 44.0

# ── 손잡이 ──
HR = 18.0                          # 손잡이 구멍이 축에서 떨어진 거리(날개 0번 팔 위, 공 안쪽)
HA = 0.0                           # 날개 0번 팔 위(팔 옆에 두면 거꾸로 돌 때 받침이 공보다 먼저 턱에 닿음)
HX, HY = HR * math.cos(math.radians(HA)), HR * math.sin(math.radians(HA))
HPAD_R = K.FIT_D / 2 + 2.05
H_FLOOR = 2.0
H_D0 = WB + H_FLOOR                # 손잡이 꼬치 뒤끝 7.1
H_SK = 40
HANDLE_TIP = H_D0 + H_SK           # 47.1
HAND_N = 10.0
FINGER_D, FINGER_LEN = 16.0, 15.0

# ── 꼬치 ──
SK_BACK = K.BOARD_T + 2.0
AX_SK = 30
FIX_SK = 25

SKEWERS = [
    dict(len=H_SK, count=1, use="손잡이(날개 판의 작은 구멍에 꽂아요)", at=[]),
    dict(len=AX_SK, count=1, use="축 꼬치(받침틀 굴대 속에 꽂아 굴대를 받쳐요. 날개는 굴대 위에서 돌고, 꼬치 앞 끝의 고리가 날개를 잡아요)", at=[AX_H]),
    dict(len=FIX_SK, count=2, use="안내 꼬치(틀 귀의 긴 홈을 지나 받침틀을 뒤판에 붙여요)", at=list(FIX_H)),
]
RINGS = {2: 3, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
MU_LOCK_MIN = 0.77                 # 잠기기 시작하는 마찰 계수가 이 값 이상이어야 함(0.5 의 1.4배에 여유)
SK_LIMIT = 35.0
E_BAMBOO, E_PLA = 15000.0, 2000.0


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _arc(cx, cy, r, a0, a1, n):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def frame_shift(rot):
    """원본 frameShift128(mm): 축이 시계 방향으로 rot 도 돌았을 때 틀 변위. rot = 0 은 위 공이 위 턱에 막 닿는 순간"""
    p = rot % 120.0

    def face_x(phi):
        y = R * math.sin(math.radians(phi))
        if y >= YC:
            return R * math.cos(math.radians(phi)) + RB
        return R * math.cos(math.radians(phi)) + math.sqrt(max(0.0, RB * RB - (YC - y) ** 2))

    if p < PUSH:
        return face_x(PHI_1 - p) - TD
    if p < 60.0:
        return SMAX
    if p < 60.0 + PUSH:
        return -(face_x(PHI_1 - (p - 60.0)) - TD)
    return -SMAX


# ═════════════════ 윤곽(원본 식 그대로) ═════════════════
@lru_cache(None)
def wiper_outline():
    """세 날개(허브 + 팔 셋 + 끝 공). 원점 = 축, 날개 0번 = +x. 반시계"""
    pts = []
    hb = math.asin(ARM_HW / HUB_R)
    bb = math.asin(ARM_HW / RB)
    for k in range(3):
        A = math.radians(120.0 * k)
        ca, sa = math.cos(A), math.sin(A)
        for i in range(21):
            a = -math.radians(120.0) + hb + (math.radians(120.0) - 2 * hb) * i / 20
            x, y = HUB_R * math.cos(a), HUB_R * math.sin(a)
            pts.append((x * ca - y * sa, x * sa + y * ca))
        for i in range(97):
            a = -(math.pi - bb) + 2 * (math.pi - bb) * i / 96
            x, y = R + RB * math.cos(a), RB * math.sin(a)
            pts.append((x * ca - y * sa, x * sa + y * ca))
    return Polygon(pts).buffer(0)


@lru_cache(None)
def hole_outline():
    """틀 창(턱 둘이 안으로 내밂). 원점 = 창 중심"""
    T = ([(WI, 0.0)] + _arc(WI - RC, HI - RC, RC, 0, 90, 12) + [(TD + TW, HI), (TD + TW, YC - TIP), (TD, YC), (TD, HI - FIL)]
         + _arc(TD - FIL, HI - FIL, FIL, 0, 90, 16)[1:] + _arc(-WI + RC, HI - RC, RC, 90, 180, 12))
    return Polygon(T + [(-x, -y) for x, y in T]).buffer(0)


def web_plan():
    """손잡이 구멍 둘레 받침과 허브로 잇는 살(날개 판과 한 몸)"""
    return unary_union([circ(HPAD_R, 64, HX, HY), LineString([(0.0, 0.0), (HX, HY)]).buffer(HPAD_R, 32)])


def wiper_plan():
    return unary_union([wiper_outline(), web_plan()])


# ═════════════════ 틀(원점 = 축 = 틀 중심, 틀이 s 만큼 옮겨짐) ═════════════════
def outer_rect():
    return box(-WO + OUT_R, -HO + OUT_R, WO - OUT_R, HO - OUT_R).buffer(OUT_R, 16)


def slot_plan():
    """틀 귀의 긴 홈(틀 좌표). 틀이 s 에 있으면 안내 꼬치는 틀 좌표로 ±70 − s 에 있음"""
    return unary_union([LineString([(sx * (GXA - S_STOP), 0.0), (sx * (GXA + S_STOP), 0.0)]).buffer(SLOT_R, 32) for sx in (1, -1)])


def lug_plan():
    """좌우 귀: 테에서 바깥으로, 끝은 둥글게"""
    return unary_union([box(sx * LUG_X0, -LUG_HW, sx * (LUG_X1 - LUG_HW), LUG_HW) if sx > 0 else box(-(LUG_X1 - LUG_HW), -LUG_HW, -LUG_X0, LUG_HW)
                        for sx in (1, -1)] + [circ(LUG_HW, 64, sx * (LUG_X1 - LUG_HW), 0.0) for sx in (1, -1)])


def frame_plan():
    """틀 + 좌우 귀(홈 뚫림)"""
    return unary_union([outer_rect(), lug_plan()]).difference(hole_outline()).difference(slot_plan())


@lru_cache(None)
def frame_local():
    return K.prism(frame_plan(), FD0, FD1)


def frame_solid(s, fy=0.0, dd=0.0):
    return frame_local().translate((AX[0] + s, AX[1] + fy, dd))


def frame_print():
    return frame_local().translate((0.0, 0.0, -FD0))


# ═════════════════ 날개(원점 = 축, 0번 날개가 +x) ═════════════════
def _bore_cut():
    return K.prism(circ(BORE_D / 2, 96), HB - 1.0, LIPB) + K.prism(circ(LIP_HOLE / 2, 64), LIPB - 0.5, WF + 1.0)


@lru_cache(None)
def wiper_local():
    body = K.prism(wiper_plan(), WB, WF) + K.prism(circ(HUB_R, 96), HB, WB + 0.01)
    hole = K.prism(K.fit_hole(HX, HY), H_D0, WF + 1.0)
    return body - _bore_cut() - hole


def wiper_solid(phi, ox=0.0, oy=0.0, dd=0.0):
    return wiper_local().rotate((0.0, 0.0, phi)).translate((AX[0] + ox, AX[1] + oy, dd))


def wiper_print():
    """앞면(막음 쪽)을 바닥에: 굴대 구멍 위 막음이 바닥에 놓여 공중 다리가 없음"""
    return wiper_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, WF))


def handle_local():
    return _sk(HX, HY, H_D0, HANDLE_TIP)


def handle_solid(phi, ox=0.0, oy=0.0, dd=0.0):
    return handle_local().rotate((0.0, 0.0, phi)).translate((AX[0] + ox, AX[1] + oy, dd))


def handle_pos(phi):
    t = math.radians(phi + HA)
    return (AX[0] + HR * math.cos(t), AX[1] + HR * math.sin(t))


# ═════════════════ 받침틀(조립 좌표 그대로, 뒷면 d = 0 이 출력판) ═════════════════
def base_plan():
    arm = box(-ARM_X, AX[1] - ARM_HH, ARM_X, AX[1] + ARM_HH)
    strip = box(-STRIP_HW, AX[1] - STRIP_HH, STRIP_HW, AX[1] + STRIP_HH)
    pads = [circ(PAD_R, 64, *K.hole(h)) for h in FIX_H]
    holes = unary_union([K.fit_hole(*K.hole(h)) for h in FIX_H] + [K.fit_hole(*AX)])
    return unary_union([arm, strip] + pads).difference(holes)


def boss_plan():
    return circ(BOSS_D / 2, 96, *AX).difference(K.fit_hole(*AX))


@lru_cache(None)
def base_solid():
    return K.prism(base_plan(), 0.0, PT) + K.prism(boss_plan(), PT - 0.01, BOSS_TIP)   # 꼬치 구멍은 평면도에 이미 뚫려 있음


def base_print():
    return base_solid()


PARTS = [
    dict(file="128-base.stl", label="받침틀(뒤판에 붙는 판 + 날개 굴대(날개가 끼워져 도는 기둥), 한 몸)", count=1, make=base_print,
         pose="뒤판에 닿는 면을 바닥에 놓고 굴대가 위로 서게 뽑아요(받침(서포트, 허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="128-frame.stl", label="턱 달린 네모 틀(턱 둘 + 긴 홈이 난 좌우 귀, 한 몸)", count=1, make=frame_print,
         pose="평평한 뒷면을 바닥에 놓고 뽑아요(받침 없이 뽑혀요)"),
    dict(file="128-wiper.stl", label="세 날개(허브(가운데 둥근 부분) + 팔 셋 + 끝 공 + 손잡이 구멍, 한 몸)", count=1, make=wiper_print,
         pose="앞면(가운데 구멍이 작은 쪽)을 바닥에 놓고 뽑아요(받침 없이 뽑혀요)"),
]


# ═════════════════ 무대·꼬치·고리(조립 좌표) ═════════════════
def axis_skewer():
    return _sk(AX[0], AX[1], -SK_BACK, AX_SK - SK_BACK)


def fix_skewers():
    return [_sk(*K.hole(h), -SK_BACK, FIX_SK - SK_BACK) for h in FIX_H]


def axis_ring():
    return _ring(AX[0], AX[1], RING_D0)


def guide_rings():
    return [_ring(*K.hole(h), RING2_D0) for h in FIX_H]


R_BOW = 40.0 ** 2 / (8.0 * 1.0)     # 40 mm 꼬치가 가운데에서 1 mm 휜 굽음 반지름(200 mm)


def bent_skewer(h, dir_deg):
    """휜 안내 꼬치: 뒤판·받침틀 구멍 속(받침틀 앞면까지)은 구멍대로 곧고, 그 앞은 굽음 반지름 R_BOW 로 dir_deg 쪽으로 휨"""
    x, y = K.hole(h)
    r = K.SKEWER_D / 2
    c, sn = math.cos(math.radians(dir_deg)), math.sin(math.radians(dir_deg))
    d1 = FIX_SK - SK_BACK
    ds = np.linspace(PT, d1, 9)
    pts = [(x + c * (d - PT) ** 2 / (2 * R_BOW), y + sn * (d - PT) ** 2 / (2 * R_BOW), d) for d in ds]
    m = _sk(x, y, -SK_BACK, PT)
    for p0, p1 in zip(pts, pts[1:]):
        m = m + mf.Manifold.hull(mf.Manifold.sphere(r, 32).translate(p0) + mf.Manifold.sphere(r, 32).translate(p1))
    return m ^ _box3(x - 20, x + 20, y - 20, y + 20, -SK_BACK, d1)


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "받침틀": base_solid(), "축 꼬치": axis_skewer(), "앞 고리": axis_ring()}
    for h, s, r in zip(FIX_H, fix_skewers(), guide_rings()):
        st[f"{h} 꼬치"] = s
        st[f"{h} 고리"] = r
    return st


# ═════════════════ 움직임: 만든 입체를 잘라 얻은 단면으로 잼 ═════════════════
ROW_STEP = 0.01
ROW_Y0 = -38.0


@lru_cache(None)
def wiper_pts():
    """날개 입체를 공·턱이 닿는 높이에서 자른 바깥 윤곽의 점(0.05 mm 마다, 축에서 10 mm 밖), 날개 좌표"""
    g = max(_slices(K.D.man_slice(wiper_local(), Z_CUT)), key=lambda q: q.area)
    ring = g.exterior
    n = int(ring.length / 0.05)
    p = np.array([ring.interpolate(i * ring.length / n).coords[0] for i in range(n)])
    return p[np.hypot(p[:, 0], p[:, 1]) > 10.0]


@lru_cache(None)
def frame_rows():
    """틀 입체를 같은 높이에서 잘라, 가로줄(0.01 mm 간격)마다 창 안쪽에 있는 틀 살(턱)의 x 범위(최대 둘). 틀 좌표"""
    g = unary_union(_slices(K.D.man_slice(frame_local(), Z_CUT)))
    ys = np.arange(ROW_Y0, -ROW_Y0 + 1e-9, ROW_STEP)
    A = np.full((len(ys), 2), np.nan)
    B = np.full((len(ys), 2), np.nan)
    for i, y in enumerate(ys):
        x = g.intersection(LineString([(-WI + 1.0, y), (WI - 1.0, y)]))
        segs = sorted([(min(c[0] for c in q.coords), max(c[0] for c in q.coords)) for q in _slices(x) if not q.is_empty and q.length > 0])
        for j, (a, b) in enumerate(segs[:2]):
            A[i, j], B[i, j] = a, b
    return A, B


def _world_pts(phi, ox, oy):
    p = wiper_pts()
    t = math.radians(phi)
    c, s = math.cos(t), math.sin(t)
    return p[:, 0] * c - p[:, 1] * s + ox, p[:, 0] * s + p[:, 1] * c + oy


def forbid(phi, ox=0.0, oy=0.0, fy=0.0):
    """날개 점마다 틀 변위 s 가 들어가면 안 되는 범위(lo, hi)와 그 점 번호"""
    A, B = frame_rows()
    x, y = _world_pts(phi, ox, oy)
    idx = np.round((y - fy - ROW_Y0) / ROW_STEP).astype(int)
    m = (idx >= 0) & (idx < A.shape[0])
    ii = np.nonzero(m)[0]
    lo = np.concatenate([x[ii] - B[idx[ii], 0], x[ii] - B[idx[ii], 1]])
    hi = np.concatenate([x[ii] - A[idx[ii], 0], x[ii] - A[idx[ii], 1]])
    pid = np.concatenate([ii, ii])
    k = ~np.isnan(lo)
    return lo[k], hi[k], pid[k]


def resolve(phi, s, maxd=1.0, **kw):
    """틀이 s 에 있을 때 날개가 phi 로 오면: 날개가 틀 살을 파고들면 틀을 가장 가까운 쪽(날개가 미는 쪽)으로 밀어낸 자리.
    돌려주는 것 (새 s, 미는 방향 +1·−1·0, 닿은 날개 점 번호). 밀어야 할 거리가 maxd 를 넘으면(한 걸음에 그만큼 = 사실상 잠김) (None, 0, None)"""
    lo, hi, pid = forbid(phi, **kw)
    inside = (lo < s) & (hi > s)
    if not inside.any():
        return s, 0, None
    a, b = lo[inside].min(), hi[inside].max()
    while True:
        m = (hi > a) & (lo < b)
        na, nb = lo[m].min(), hi[m].max()
        if na >= a - 1e-12 and nb <= b + 1e-12:
            break
        a, b = min(a, na), max(b, nb)
    if min(s - a, b - s) > maxd:
        return None, 0, None
    if s - a < b - s:
        j = int(np.argmin(np.abs(lo - a)))
        return a, -1, int(pid[j])
    j = int(np.argmin(np.abs(hi - b)))
    return b, 1, int(pid[j])


def track(direction, phi0, s0, deg, step=0.25, **kw):
    """날개를 direction(+1 시계 = 원본 방향, −1 반시계)으로 deg 도 돌리며 틀을 밀어 봄(틀은 마찰로 서 있다가 밀릴 때만 움직임).
    돌려주는 것: [(phi, s, 미는 방향, 점 번호)], 잠긴 자리(없으면 None)"""
    phi, s = phi0, s0
    rec = []
    for _ in range(int(round(deg / step))):
        phi -= direction * step
        ns, side, pid = resolve(phi, s, **kw)
        if ns is None:
            return rec, (phi, s)
        s = ns
        if abs(s) > S_STOP + 1e-9:
            return rec, (phi, s)
        rec.append((phi, s, side, pid))
    return rec, None


def phi_of(rot):
    return PHI_1 - rot


@lru_cache(None)
def fwd_run(ox=0.0, oy=0.0, fy=0.0, step=0.25, revs=2.0):
    """원본 방향으로 돌림: 틀 왼쪽 끝, 위 공이 닿기 10도 전에서 시작"""
    return track(1, phi_of(-10.0), -SMAX, 360.0 * revs, step, ox=ox, oy=oy, fy=fy)


def contact_info(phi, s, pid, ox=0.0, oy=0.0, fy=0.0):
    """닿은 날개 점(세계, 축 기준), 공 중심, 공 → 턱 방향 단위 법선, 틀 좌표의 닿은 자리"""
    p0 = wiper_pts()[pid]
    t = math.radians(phi)
    c, sn = math.cos(t), math.sin(t)
    p = np.array([p0[0] * c - p0[1] * sn + ox, p0[0] * sn + p0[1] * c + oy])
    a = math.degrees(math.atan2(p0[1], p0[0]))
    k = int(round(a / 120.0)) % 3
    ac = math.radians(phi + 120.0 * k)
    cc = np.array([R * math.cos(ac) + ox, R * math.sin(ac) + oy])
    n = p - cc
    on_ball = abs(np.hypot(*n) - RB) < 0.15
    n = n / np.hypot(*n)
    return p, cc, n, on_ball, (p[0] - s, p[1] - fy)


def phases(rec, step, tol=1e-4, short=1.0):
    """한 바퀴 기록(돌아 이어지는)을 틀이 오른쪽으로 감(+1)·왼쪽으로 감(−1)·서 있음(0) 구간으로 나눔. short 도보다 짧은 구간은 앞 구간에 붙임.
    돌려주는 것 [(방향, 길이 도)]"""
    n = len(rec)
    lab = []
    for i in range(n):
        d = rec[i][1] - rec[i - 1][1]
        lab.append(1 if d > tol else (-1 if d < -tol else 0))
    k0 = next((i for i in range(n) if lab[i] != lab[i - 1]), 0)
    runs = []
    for i in range(n):
        v = lab[(k0 + i) % n]
        if runs and runs[-1][0] == v:
            runs[-1][1] += 1
        else:
            runs.append([v, 1])
    merged = []
    for v, c in runs:
        if merged and (c * step < short or merged[-1][0] == v):
            merged[-1][1] += c
        else:
            merged.append([v, c])
    if len(merged) > 1 and merged[0][0] == merged[-1][0]:
        merged[0][1] += merged.pop()[1]
    return [(v, c * step) for v, c in merged]


@lru_cache(None)
def motion_stats(ox=0.0, oy=0.0, fy=0.0, step=0.25):
    rec, err = fwd_run(ox, oy, fy, step, 2.0)
    per = int(round(360.0 / step))
    one = rec[per:2 * per] if len(rec) >= 2 * per else rec
    first = rec[:per]
    ss = [r[1] for r in one]
    ph = phases(one, step)
    push = [c for v, c in ph if v != 0]
    rest = [c for v, c in ph if v == 0]
    dev = max(abs(r[1] - frame_shift(PHI_1 - r[0])) for r in one) if one else 9.0
    drift = max(abs(a[1] - b[1]) for a, b in zip(first[per // 6:], one[per // 6:])) if len(one) == per else 9.0
    return dict(err=err, hi=max(ss), lo=min(ss), push=push, rest=rest, nr=sum(1 for v, c in ph if v > 0), nl=sum(1 for v, c in ph if v < 0),
                dev=dev, drift=drift, rec=tuple(one))


# ═════════════════ 힘: 틀이 안내에서 잠기는가 ═════════════════
GX = (-GXA, GXA)                   # 틀 홈이 안내 꼬치에 닿는 두 곳의 x(세계, 축 기준)
D_C = (max(WB, FD0) + min(WF, FD1)) / 2     # 공과 턱이 닿는 높이의 가운데
STRIP_ARM = HO - BAND / 2          # 틀이 앞뒤로 기울면 띠에 닿는 곳(테 가운데)까지


def _modes():
    out = []
    cts = [(k, w) for k in range(len(GX)) for w in (1, -1)]
    for (k1, w1), (k2, w2) in itertools.combinations(cts, 2):
        if k1 == k2:
            continue
        x1, x2 = GX[k1], GX[k2]
        if w1 == w2:
            ph, a = 0.0, w1 * PLAY_ROD
        else:
            ph = (w2 * PLAY_ROD - w1 * PLAY_ROD) / (x2 - x1)
            a = w1 * PLAY_ROD - ph * x1
        if all(abs(a + ph * xe) <= PLAY_ROD + 1e-9 for xe in GX):
            out.append(((k1, w1), (k2, w2)))
    return out


MODES = _modes()


def jam_ratio(F, p, v, mu):
    """틀에 점 p 에서 힘 F(가로·세로)가 걸리고 틀이 v(+1 오른쪽, −1 왼쪽)로 가려 할 때: 막는 마찰의 합 ÷ 미는 힘. 1 이상이면 잠김.
    두 안내 꼬치가 홈의 위·아래 벽을 받치는 모든 짝 가운데 가장 덜 막히는 것(틀은 그쪽으로 움직임).
    앞뒤 어긋남(공·턱이 닿는 높이와 귀 두께 가운데의 차)이 만드는 돌림힘을 두 귀(받침틀 판·고리에 닿음)와 세로 띠가 받는 마찰도 더함"""
    drive = v * F[0]
    if drive <= 1e-9:
        return None
    dz = D_ROD - D_C
    extra = abs(F[0] * dz) / (2 * GXA) + abs(F[1] * dz) / STRIP_ARM
    best = None
    for (k1, w1), (k2, w2) in MODES:
        A = np.array([[1.0, 1.0], [GX[k1], GX[k2]]])
        b = -np.array([F[1], p[0] * F[1] - p[1] * F[0]])
        try:
            r = np.linalg.solve(A, b)
        except np.linalg.LinAlgError:
            continue
        if r[0] * w1 > 1e-9 or r[1] * w2 > 1e-9:      # 위에 닿은 곳(w=+1)은 아래로만 밀 수 있음
            continue
        q = mu * (abs(r[0]) + abs(r[1]) + extra) / drive
        best = q if best is None else min(best, q)
    return best


def contact_force(p, n, direction, dsdphi, mu):
    """공이 턱을 미는 힘(법선 1)과 미끄럼 마찰. direction +1 = 시계. 공 표면이 턱에 대해 미끄러지는 쪽으로 마찰이 틀을 끈다"""
    wz = -float(direction)                     # 각속도(시계 = 음수), 크기 1
    vb = np.array([-wz * p[1], wz * p[0]])
    vf = np.array([dsdphi * (-direction), 0.0])    # ds/dt = ds/dphi · dphi/dt
    t = np.array([-n[1], n[0]])
    sl = float((vb - vf) @ t)
    return n + mu * (1.0 if sl > 0 else -1.0) * t, vf[0]


def lock_mu_at(p, n, direction, dsdphi):
    """이 자리에서 틀이 잠기기 시작하는 마찰 계수(공·턱의 미끄럼 마찰과 안내 마찰을 같은 값으로)"""
    def bad(mu):
        F, vfx = contact_force(p, n, direction, dsdphi, mu)
        v = 1.0 if (vfx if abs(vfx) > 1e-9 else F[0]) > 0 else -1.0
        q = jam_ratio(F, p, v, mu)
        return q is None or q >= 1.0
    lo, hi = 0.0, 3.0
    if not bad(hi):
        return hi
    for _ in range(24):
        mid = (lo + hi) / 2
        if bad(mid):
            hi = mid
        else:
            lo = mid
    return hi


def push_points(rec, ox=0.0, oy=0.0, fy=0.0):
    """미는 동안의 자리마다 (phi, s, 닿은 점, 법선, 틀 좌표 자리, 공 위인가, ds/dphi)"""
    out = []
    for i in range(1, len(rec) - 1):
        phi, s, side, pid = rec[i]
        if side == 0 or pid is None:
            continue
        ds = (rec[i + 1][1] - rec[i - 1][1]) / (rec[i + 1][0] - rec[i - 1][0])
        p, cc, n, on_ball, fp = contact_info(phi, s, pid, ox, oy, fy)
        out.append((phi, s, p, n, fp, on_ball, ds))
    return out


@lru_cache(None)
def lock_scan(direction=1):
    """한 바퀴 미는 자리 1도마다 잠기기 시작하는 마찰 계수. 가장 작은 값과 그 자리"""
    rec = motion_stats()["rec"]
    pts = push_points(rec)
    best = (9.0, None)
    for k, (phi, s, p, n, fp, ob, ds) in enumerate(pts):
        if k % 4:
            continue
        if abs(ds) < 1e-3:
            continue
        mu = lock_mu_at(p, n, direction, ds)
        if mu < best[0]:
            best = (mu, (phi, s, math.degrees(math.atan2(abs(n[1]), abs(n[0])))))
    return best


# ═════════════════ 거꾸로 돌릴 때 ═════════════════
@lru_cache(None)
def reverse_report():
    """원본 방향으로 돌리던 여러 자리(축 각 0~120도, 8도마다)에서 거꾸로 돌려, 처음 닿기까지 헛도는 각과 닿는 곳·잠김 마찰 계수"""
    out = []
    for st in range(0, 120, 8):
        phi = phi_of(float(st))
        s = frame_shift(float(st))
        rec, err = track(-1, phi, s, 200.0, 0.25)
        first = next((i for i, r in enumerate(rec) if r[2] != 0 and abs(rec[min(i + 4, len(rec) - 1)][1] - r[1]) > 0.03), None)
        if first is None:
            out.append(dict(st=st, free=len(rec) * 0.25, mu=None, on_ball=True, where=None, stop=err))
            continue
        ph1, s1, side, pid = rec[first]
        j = min(first + 4, len(rec) - 1)
        ds = (rec[j][1] - s1) / (rec[j][0] - ph1) if j > first else 0.0
        p, cc, n, ob, fp = contact_info(ph1, s1, pid)
        mu = lock_mu_at(p, n, -1, ds)
        smax = max(abs(r[1]) for r in rec[first:]) if rec[first:] else abs(s1)
        out.append(dict(st=st, free=first * 0.25, mu=mu, on_ball=ob, where=fp, pang=math.degrees(math.atan2(abs(n[1]), abs(n[0]))),
                        p=p, n=n, smax=smax, stop=err))
    return out


# ═════════════════ 빠르기·마찰 시간 흉내 ═════════════════
@lru_cache(None)
def time_sim(rps, mu_g, revs=2.0, step=0.25):
    """손잡이를 1초에 rps 바퀴로 고르게 돌릴 때. 틀은 밀릴 때 공을 따라가고, 공이 느려지면 앞서 미끄러지다가
    안내 마찰(틀 무게 × mu_g)로 멈춤. 다음 공이 맞은편 턱을 잡는 순간(잡은 자리·미는 방향 기울기)과 틀이 끝을 넘어간 거리를 기록"""
    dt = step / 360.0 / rps
    a_f = mu_g * 9810.0
    phi, s, v = phi_of(-10.0), -SMAX, 0.0
    over, catches, stop_hit, jam = 0.0, [], False, None
    free_run = 0
    for k in range(int(round(360.0 * revs / step))):
        phi -= step
        s_old = s
        if v != 0.0:
            dv = a_f * dt
            if abs(v) <= dv:
                s += v * abs(v) / (2 * a_f)
                v = 0.0
            else:
                s += v * dt - math.copysign(0.5 * a_f * dt * dt, v)
                v -= math.copysign(dv, v)
        ns, side, pid = resolve(phi, s)
        if ns is None:
            jam = (phi, s)
            break
        if side != 0:
            if free_run * step >= 3.0 and k > 40:
                p, cc, n, ob, fp = contact_info(phi, ns, pid)
                catches.append((phi, ns, fp, math.degrees(math.atan2(abs(n[1]), abs(n[0]))), ob))
            v = (ns - s_old) / dt
            s = ns
        if abs(s) >= S_STOP:
            stop_hit = True
            s = math.copysign(S_STOP, s)
            v = 0.0
        over = max(over, abs(s) - SMAX)
        free_run = 0 if side != 0 else free_run + 1
    return dict(over=over, catches=tuple(catches), stop=stop_hit, jam=jam)


# ═════════════════ 응력·출력 도구 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _modulus(g):
    """단면 g 를 가장 약한 방향으로 굽힐 때의 단면계수(mm 세제곱)"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        inertia = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, inertia / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def bridge_span(make, dz=0.4, tol=0.45):
    m = make()
    zt = m.bounding_box()[5]
    worst, at = 0.0, 0.0
    prev = None
    z = dz / 2
    while z < zt:
        sl = K.D.man_slice(m, z)
        if prev is not None:
            u = sl.difference(prev.buffer(tol)).buffer(-0.05)
            if not u.is_empty and u.area > 0.3:
                lo, hi = 0.0, 40.0
                for _ in range(14):
                    mid = (lo + hi) / 2
                    if u.buffer(-mid).is_empty:
                        hi = mid
                    else:
                        lo = mid
                span = 2 * lo + 2 * tol
                if span > worst:
                    worst, at = span, z
        prev = sl
        z += dz
    return worst, at


def hand_d():
    return HANDLE_TIP - FINGER_LEN / 2


def _tilt(m, cx, cy, cd, ax_deg, th_deg):
    t = m.translate((-cx, -cy, -cd)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate((cx, cy, cd))


def _wa(w):
    ch = w[-1]
    return w + ("과" if 0xAC00 <= ord(ch) <= 0xD7A3 and (ord(ch) - 0xAC00) % 28 else "와")


def _dyn(phi, s, ox=0.0, oy=0.0, fy=0.0, fd=0.0):
    return {"날개": wiper_solid(phi, ox, oy), "손잡이 꼬치": handle_solid(phi, ox, oy), "틀": frame_solid(s, fy, fd)}


MU_F = (0.1, 0.2, 0.3, 0.4, 0.5)


def _first_touch(direction, phi0, s0, deg=125.0, step=0.25):
    """틀을 s0 에 붙잡아 둔 채 날개를 direction 으로 돌려 처음 닿는 자리(phi, 점 번호). 한 번도 안 닿으면 None"""
    phi = phi0
    for _ in range(int(round(deg / step))):
        phi -= direction * step
        ns, side, pid = resolve(phi, s0, maxd=99.0)
        if side != 0 and pid is not None:
            return phi, pid
    return None


@lru_cache(None)
def stall_points():
    """손 10 뉴턴으로 억지로 돌릴 때 날개가 멈춰 서는 모든 자리. 돌려주는 것 [(phi, s, 점 번호, 방향, 이 자리에서 설 수 있는 마찰 가장 작은 값)]
    ① 틀을 손으로 붙잡은 채(쉬는 동안 틀은 어디에나 있을 수 있음): 틀 자리 13곳 × 날개 시작 각 12곳에서 원본 방향·거꾸로 돌려 처음 닿는 곳(마찰 0.1~0.5 모두)
    ② 손을 떼고 거꾸로: 공이 턱 밑면을 밀어 틀을 바깥으로 보내는 길의 모든 자리. 그 자리에서 잠기기 시작하는 마찰보다 마찰이 크면 거기서 섬
    ③ 그 길 끝(홈 끝이 안내 꼬치에 닿아 틀이 더 못 감): 마찰 0.1~0.5 모두"""
    out = []
    for s0 in np.linspace(-S_STOP + 0.05, S_STOP - 0.05, 13):
        for r0 in np.arange(0.0, 120.0, 10.0):
            lo_, hi_, _ = forbid(phi_of(r0))
            if ((lo_ < s0) & (hi_ > s0)).any():
                continue
            for dr in (1, -1):
                t_ = _first_touch(dr, phi_of(r0), float(s0))
                if t_ is not None:
                    out.append((t_[0], float(s0), t_[1], dr, 0.0))
    for st in range(0, 120, 8):
        rec, err = track(-1, phi_of(float(st)), frame_shift(float(st)), 200.0, 0.25)
        idx = [i for i, r in enumerate(rec) if r[2] != 0 and r[3] is not None]
        for i in idx[::2]:
            j = min(i + 2, len(rec) - 1)
            ph1, s1, side, pid = rec[i]
            ds = (rec[j][1] - s1) / (rec[j][0] - ph1) if j > i else 0.0
            p, cc, n, ob, fp = contact_info(ph1, s1, pid)
            out.append((ph1, s1, pid, -1, lock_mu_at(p, n, -1, ds)))
        if err is not None and idx:
            ph1, s1, side, pid = rec[idx[-1]]
            out.append((ph1, s1, pid, -1, 0.0))
    return tuple(out)


def forced_cases():
    """손 10 뉴턴으로 억지로 돌려 날개가 선 자리(stall_points)마다 공이 턱을 미는 힘. 틀은 서 있으므로 공이 턱 위를 미끄러지려 하고 마찰은 그 미끄럼을 막는 쪽.
    손 돌림힘 = 힘 × (점 × (법선 + 마찰 × 접선)). 마찰 0.1~0.5 다섯 값 가운데 그 자리에서 설 수 있는 값 모두(마찰이 작을수록 쐐기 힘이 큼).
    돌려주는 것 [(힘 크기, 틀이 받는 힘 벡터, 점, 틀 좌표 자리, 방향, 마찰, 미는 방향 기울기, 법선)]"""
    T = HAND_N * HR
    out = []
    for phi, s, pid, dr, mu_min in stall_points():
        p, cc, n, ob, fp = contact_info(phi, s, pid)
        t = np.array([-n[1], n[0]])
        wz = -float(dr)
        vb = np.array([-wz * p[1], wz * p[0]])
        sg = 1.0 if vb @ t > 0 else -1.0
        for mu in MU_F:
            if mu < mu_min - 1e-9:
                continue
            Fu = n + mu * sg * t                  # 틀이 받는 힘(크기 1 법선당)
            den = -dr * (p[0] * Fu[1] - p[1] * Fu[0])
            if den <= 1e-6:
                continue                          # 이 자리에서는 손 힘으로 서지 않음(공이 미끄러져 지나감)
            N_ = T / den
            out.append((N_, N_ * Fu, p, fp, dr, mu, math.degrees(math.atan2(abs(n[1]), abs(n[0]))), n))
    return out


def check():
    rows = []
    st0 = statics()
    ms = motion_stats()
    step = 0.25

    # 1 자리
    names = [K.name_of(*AX)] + [K.name_of(*K.hole(h)) for h in FIX_H]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(날개 축 K8, 안내 꼬치 D8·R8). 날개 굴대는 받침틀 한 몸, 안내 꼬치는 받침틀 구멍도 지나 서로 어긋나지 않음",
                      names == [AX_H] + list(FIX_H),
                      f"{', '.join(names)} (축은 모델에서 {math.hypot(AX[0] - M_AX[0], AX[1] - M_AX[1]):.1f} mm 위, 틀 중심도 같은 높이)"))

    # 2 원본 치수(만든 입체를 잘라 잼)
    wp = max(_slices(K.D.man_slice(wiper_local(), Z_CUT)), key=lambda q: q.area)
    wpts = np.array(wp.exterior.coords)
    rr = np.hypot(wpts[:, 0], wpts[:, 1])
    ball = wpts[rr > R - 0.5]
    ang = np.degrees(np.arctan2(ball[:, 1], ball[:, 0]))
    b0 = ball[np.abs(((ang - 240.0 + 180) % 360) - 180) < 15]      # 손잡이 받침이 없는 팔(240도)의 공
    bc = np.hypot(b0[:, 0] - R * math.cos(math.radians(240.0)), b0[:, 1] - R * math.sin(math.radians(240.0)))
    A, B = frame_rows()
    ys = np.arange(ROW_Y0, -ROW_Y0 + 1e-9, ROW_STEP)

    def row_at(y):
        return int(round((y - ROW_Y0) / ROW_STEP))

    face_up = A[row_at(20.0), 0]
    face_lo = B[row_at(-20.0), 0]
    up_rows = [i for i in range(len(ys)) if ys[i] > 0 and not np.isnan(A[i, 0]) and abs(A[i, 0] - TD) < 0.02]
    face_end = min(ys[i] for i in up_rows)
    tip_y = min(ys[i] for i in range(len(ys)) if ys[i] > 0 and not np.isnan(A[i, 0]))
    fs = K.D.man_slice(frame_local(), Z_CUT)
    win = max((Polygon(r) for g in _slices(fs) for r in g.interiors), key=lambda q: q.area)
    wb = win.bounds
    ok2 = (abs(rr.max() - (R + RB)) < 0.05 and abs(bc.max() - RB) < 0.05 and abs(face_up - TD) < 0.02 and abs(face_lo + TD) < 0.02
           and abs(face_end - YC) < 0.05 and abs(tip_y - (YC - TIP)) < 0.05 and abs(wb[2] - WI) < 0.05 and abs(wb[3] - HI) < 0.05)
    rows.append(K.row("원본과 같은 날개·틀(만든 입체를 공과 턱이 닿는 높이에서 잘라 잼): 공 중심 반지름 25·공 반지름 4.25(날개 끝 29.25), 창 반폭 45.5·반높이 32.5, "
                      "턱의 미는 면이 틀 중심에서 20.5, 미는 면 끝 높이 12.25, 턱 끝 높이 7.45",
                      ok2,
                      f"날개 끝 {rr.max():.2f}, 공 반지름 {bc.max():.2f}, 창 반폭 {wb[2]:.2f}·반높이 {wb[3]:.2f}, 미는 면 위 턱 {face_up:.2f}·아래 턱 {face_lo:.2f}, "
                      f"미는 면 끝 {face_end:.2f}, 턱 끝 {tip_y:.2f} mm"))

    # 3 움직임 = 원본
    ok3 = (ms["err"] is None and ms["dev"] < 0.05 and abs(ms["hi"] - ms["lo"] - 2 * SMAX) < 0.03 and ms["nr"] == 3 and ms["nl"] == 3
           and all(abs(v - PUSH) < 0.8 for v in ms["push"]) and all(abs(v - (60 - PUSH)) < 0.8 for v in ms["rest"]))
    rows.append(K.row("틀 움직임이 원본 식(키트 frameShift128)과 같음: 날개를 0.25도마다 돌려 실제 단면의 날개가 실제 단면의 턱을 밀게 함. "
                      f"한 바퀴에 오른쪽 3번·왼쪽 3번, 한 번에 {2 * SMAX:.2f} mm, 미는 각 {PUSH:.1f}도와 쉬는 각 {60 - PUSH:.1f}도",
                      ok3,
                      f"원본 식과 차 가장 큼 {ms['dev']:.3f} mm, 틀 {ms['lo']:+.2f}~{ms['hi']:+.2f}(오간 거리 {ms['hi'] - ms['lo']:.2f}), 오른쪽 {ms['nr']}번·왼쪽 {ms['nl']}번, "
                      f"미는 각 {min(ms['push']):.2f}~{max(ms['push']):.2f}도, 쉬는 각 {min(ms['rest']):.2f}~{max(ms['rest']):.2f}도(재는 간격 0.25도)"))
    rows.append(K.row("이어 돌려도 같음: 두 바퀴째의 틀 자리가 첫 바퀴와 같은 각에서 같음(어긋남이 쌓이지 않음)",
                      ms["drift"] < 0.01, f"바퀴 사이 어긋남 가장 큼 {ms['drift']:.4f} mm"))

    # 4 놀음
    combos = [(ox, oy, fy) for ox in (BOSS_PLAY, -BOSS_PLAY) for oy in (BOSS_PLAY, -BOSS_PLAY) for fy in (PLAY_ROD, -PLAY_ROD)]
    pl = []
    on_all = True
    for c in combos:
        m = motion_stats(*c)
        pts = push_points(m["rec"], *c)
        on_all = on_all and all(p_[5] for p_ in pts)
        pl.append(m)
    ok4 = (all(m["err"] is None for m in pl) and all(abs(m["hi"] - m["lo"] - 2 * SMAX) < 0.05 for m in pl) and all(m["nr"] == 3 and m["nl"] == 3 for m in pl)
           and on_all and min(min(m["rest"]) for m in pl) >= 12.0)
    rows.append(K.row(f"놀음이 있어도 됨: 날개가 굴대 위에서 앞뒤·위아래로 {BOSS_PLAY:g} mm, 틀이 안내 꼬치 둘레 홈 놀음으로 위아래 {PLAY_ROD:g} mm 어긋난 여덟 짝마다 한 바퀴 돌림. "
                      "안 잠기고, 오간 거리 그대로, 늘 공(날개 끝)만 턱에 닿고(팔·손잡이 받침은 안 닿음), 맞은편 턱을 잡기 전 쉬는 각이 12도 넘게 남음",
                      ok4,
                      f"오간 거리 {min(m['hi'] - m['lo'] for m in pl):.2f}~{max(m['hi'] - m['lo'] for m in pl):.2f} mm, 미는 각 {min(min(m['push']) for m in pl):.1f}~{max(max(m['push']) for m in pl):.1f}도, "
                      f"쉬는 각 {min(min(m['rest']) for m in pl):.1f}~{max(max(m['rest']) for m in pl):.1f}도, 공만 닿음 {'예' if on_all else '아니오'}"))

    # 5 틀 자리 오차(틀을 손으로 아무 데나 옮겨 놓고 돌려도)
    bad5, n5, worst5, skip5 = [], 0, 0.0, 0
    for s0 in np.linspace(-S_STOP + 0.05, S_STOP - 0.05, 13):
        for r0 in np.arange(0.0, 120.0, 10.0):
            lo_, hi_, _ = forbid(phi_of(r0))
            if ((lo_ < s0) & (hi_ > s0)).any():
                skip5 += 1                      # 그 자리에는 공이 턱 속에 있어 틀을 놓을 수 없음
                continue
            rec, err = track(1, phi_of(r0), s0, 420.0, 0.5)
            n5 += 1
            if err is not None:
                bad5.append((s0, r0))
                continue
            tail = rec[-120:]
            worst5 = max(worst5, max(abs(r[1] - frame_shift(PHI_1 - r[0])) for r in tail))
    rows.append(K.row("틀 자리 오차: 틀을 손으로 왼쪽 끝(홈 끝이 안내 꼬치에 닿는 곳)부터 오른쪽 끝까지 아무 데나 옮겨 놓고 날개를 아무 각에서 돌리기 시작해도, "
                      "안 잠기고 한 번 밀린 뒤부터 원본 움직임을 그대로 따라감(틀 13자리와 날개 12각을 하나씩 짝지어, 공이 턱 속에 들어가 놓을 수 없는 짝은 뺌)",
                      not bad5 and n5 >= 50 and worst5 < 0.05,
                      f"놓을 수 있는 {n5}가지 {'모두 됨' if not bad5 else '안 됨 ' + str(bad5)}(놓을 수 없는 짝 {skip5}), 한 바퀴 돈 뒤 원본 식과 차 가장 큼 {worst5:.3f} mm"))

    # 6 놓고 잡는 순간
    rec = ms["rec"]
    gaps = []
    for i in range(len(rec)):
        if rec[i][2] == 0 and rec[i - 1][2] != 0:
            j = i
            while j < len(rec) and rec[j][2] == 0:
                j += 1
            mid = (i + j) // 2
            if j - i < 8:
                continue
            phi, s = rec[mid][0], rec[mid][1]
            lo, hi, pid = forbid(phi)
            below = hi[hi <= s + 1e-9]
            above = lo[lo >= s - 1e-9]
            gaps.append((s - (below.max() if len(below) else -99), (above.min() if len(above) else 99) - s))
    caught = []
    for m, c in zip([ms] + pl, [(0.0, 0.0, 0.0)] + combos):
        rr_ = m["rec"]
        for i in range(len(rr_)):
            if rr_[i][2] != 0 and rr_[i - 1][2] == 0 and rr_[i - 2][2] == 0:
                p, cc, n, ob, fp = contact_info(rr_[i][0], rr_[i][1], rr_[i][3], *c)
                caught.append((abs(fp[1]), math.degrees(math.atan2(abs(n[1]), abs(n[0]))), ob, abs(fp[0])))
    face_ok = all(YC + 1.0 < c[0] < HI - FIL - 1.0 and c[1] < 3.0 and c[2] and abs(c[3] - TD) < 0.1 for c in caught)
    rows.append(K.row("한 날개가 턱을 놓고 다음 날개가 맞은편 턱을 잡는 순간: 그 사이(쉬는 각) 아무 공도 틀에 안 닿아 틀이 양쪽에서 눌려 끼지 않고, "
                      "다음 공은 늘 턱 끝이 아니라 곧은 미는 면 가운데를 거의 똑바로(미는 방향과 면이 이루는 기울기 3도 미만) 잡음. 놀음 여덟 짝 포함",
                      face_ok and len(caught) >= 6 * 9 - 2 and min(min(g) for g in gaps) > 0.3,
                      f"잡는 자리 높이 {min(c[0] for c in caught):.1f}~{max(c[0] for c in caught):.1f} mm(미는 면 {YC:g}~{HI - FIL:g}), 기울기 가장 큼 {max(c[1] for c in caught):.1f}도, "
                      f"{len(caught)}번 잡음. 쉬는 각 가운데에서 틀이 공에 닿지 않고 움직일 수 있는 거리 왼쪽으로 {min(g[0] for g in gaps):.1f}·오른쪽으로 {min(g[1] for g in gaps):.1f} mm 이상(0.3 넘으면 양쪽에서 안 눌림)"))

    # 7 빠르기·마찰 시간 흉내
    ts = {(r_, m_): time_sim(r_, m_) for r_ in (1.0, 2.0) for m_ in MU_LIST}
    cat = [c for v in ts.values() for c in v["catches"]]
    ok7 = (all(v["jam"] is None and not v["stop"] for v in ts.values()) and ts[(1.0, 0.3)]["over"] < 1.0
           and all(c[4] and abs(abs(c[2][0]) - TD) < 0.1 and YC < abs(c[2][1]) < HI - FIL and c[3] < 3.0 for c in cat))
    rows.append(K.row("빠르기와 마찰 시간 흉내: 손잡이를 1초에 1바퀴·2바퀴로 고르게 돌릴 때(안내 마찰 0.3·0.5), 공이 느려지면 틀이 앞서 미끄러지다 안내 마찰로 멈추게 함. "
                      "틀이 끝을 조금 넘어가도 홈 끝이 안내 꼬치에 안 부딪히고, 다음 공은 늘 곧은 미는 면을 잡고, 안 잠김",
                      ok7,
                      "끝을 넘어간 거리 " + ", ".join(f"1초에 {r_:g}바퀴·마찰 {m_:g}: {v['over']:.2f} mm" for (r_, m_), v in ts.items())
                      + f"(홈 끝이 안내 꼬치에 닿기까지 {S_STOP - SMAX:.1f} mm). 다시 잡는 자리 높이 {min(abs(c[2][1]) for c in cat):.1f}~{max(abs(c[2][1]) for c in cat):.1f} mm, "
                      f"기울기 가장 큼 {max(c[3] for c in cat):.1f}도"))

    # 7-2 넘어간 자리 전체에서 다시 잡기
    oc = []
    for o_ in np.arange(0.0, S_STOP - SMAX + 1e-9, 0.2):
        for sg_, r_end in ((1.0, PUSH), (-1.0, 60.0 + PUSH)):
            rec7, err7 = track(1, phi_of(r_end + 0.5), sg_ * min(SMAX + o_, S_STOP - 0.01), 40.0, 0.25)
            k7 = next((i for i, r in enumerate(rec7) if r[2] != 0), None)
            if err7 is not None or k7 is None:
                oc.append((o_, None))
                continue
            p, cc, n, ob, fp = contact_info(rec7[k7][0], rec7[k7][1], rec7[k7][3])
            oc.append((o_, (abs(fp[1]), math.degrees(math.atan2(abs(n[1]), abs(n[0]))), ob, abs(fp[0]))))
    ok72 = all(c is not None and c[2] and abs(c[3] - TD) < 0.1 and YC + 1.0 < c[0] < HI - FIL and c[1] < 3.0 for o_, c in oc)
    good = [c for o_, c in oc if c is not None]
    rows.append(K.row("틀이 끝을 넘어간 자리 전체(0부터 홈 끝이 안내 꼬치에 닿는 곳까지 0.2 mm 마다, 오른쪽·왼쪽)에 틀을 두고 날개를 계속 돌려도, 다음 공이 맞은편 턱의 "
                      "모서리가 아니라 곧은 미는 면을 거의 똑바로 잡음(입체 단면으로 잼). 틀 무게가 안내를 누르는 힘은 뒤판을 세우면 안내 꼬치 위, 눕히면 받침틀 판 위로 같아 "
                      "미끄러져 서는 거리도 같음",
                      ok72 and len(good) == len(oc),
                      f"{len(oc)}자리, 잡는 자리 높이 {min(c[0] for c in good):.1f}~{max(c[0] for c in good):.1f} mm(미는 면 {YC:g}~{HI - FIL:g}), 기울기 가장 큼 {max(c[1] for c in good):.1f}도"))

    # 8 안 잠김(원본 방향)
    lk, at = lock_scan(1)
    rows.append(K.row(f"안 잠김: 미는 동안 1도마다 공이 턱을 미는 힘(곧은 면을 밀 때는 가로, 모서리를 돌 때는 비스듬히 최대 {PHI_E:.0f}도)과 공·턱의 미끄럼 마찰, "
                      "틀 홈이 두 안내 꼬치에 위·아래로 닿는 모든 짝, 앞뒤 어긋남이 만드는 돌림힘까지 넣어 힘·돌림힘 균형을 풂. 모든 곳의 마찰을 같은 값으로 올려 가며, "
                      f"틀이 잠기기 시작하는 마찰 계수가 {MU_LOCK_MIN:g} 이상(그래서 굴림 통 없이 공이 턱을 미끄러지며 밀어도 됨)",
                      lk >= MU_LOCK_MIN,
                      f"잠기기 시작하는 마찰 계수 가장 작은 곳 {lk:.2f}(날개 {at[0] % 360:.0f}도, 틀 {at[1]:+.1f} mm, 미는 방향 기울기 {at[2]:.1f}도)"))

    # 9 거꾸로
    rv = reverse_report()
    frees = [r["free"] for r in rv]
    mus = [r["mu"] for r in rv if r["mu"] is not None]
    wh = [r["where"] for r in rv if r["where"] is not None]
    on_slope = sum(1 for w in wh if YC - TIP - 0.6 < abs(w[1]) < YC + 0.05 and abs(w[0]) > TD - 0.05)
    stops = [r["stop"] for r in rv if r["stop"] is not None]
    ok9 = (all(r["on_ball"] for r in rv) and len(wh) == len(rv) and all(r_ is not None and abs(r_[1]) <= S_STOP + 0.05 for r_ in [r["stop"] for r in rv])
           and min(mus) > 0.05)
    rows.append(K.row("거꾸로 돌리면(원본처럼 한 방향만 됨): 원본 방향으로 돌리던 15자리에서 거꾸로 돌려 봄. 얼마쯤 헛돌다가 공이 턱의 비스듬한 밑면(턱 끝 둥근 곳 포함)에 "
                      "비스듬히 닿아 막힘. 마찰이 크면 그 자리에서 잠겨 서고, 마찰이 없다 쳐도 틀을 바깥으로 밀다가 홈 끝이 안내 꼬치에 닿아 섬. 늘 공만 닿음",
                      ok9,
                      f"헛도는 각 {min(frees):.0f}~{max(frees):.0f}도, 처음 닿는 곳이 비스듬한 밑면인 것 {on_slope}/{len(rv)}, 미는 방향 기울기 {min(r['pang'] for r in rv):.0f}~{max(r['pang'] for r in rv):.0f}도, "
                      f"그 자리에서 잠기기 시작하는 마찰 계수 {min(mus):.2f}~{max(mus):.2f}(이보다 마찰이 크면 바로 섬), "
                      f"마찰이 없다 칠 때 틀이 가장 멀리 밀린 자리 {max(abs(r_[1]) for r_ in stops):.1f} mm(홈 끝이 안내 꼬치에 닿는 곳 {S_STOP:g})"))

    # 10 부품 겹침(한 바퀴 36자세 + 틀이 양쪽 멈춤 끝에 간 자리)
    order = ["날개", "손잡이 꼬치", "틀"]
    worst, where, npair = 0.0, "", 0
    poses = [(10.0 * k + 3.0, None) for k in range(36)] + [(PHI_1 - POSE, S_STOP - 0.01), (PHI_1 - POSE + 60.0, -S_STOP + 0.01)]
    for rot, s_over in poses:
        phi, s = phi_of(rot), (frame_shift(rot) if s_over is None else s_over)
        if s_over is not None and resolve(phi, s)[2] is not None:
            phi -= 30.0                         # 그 각에서 공이 턱 속이면 공을 비켜 놓음
        dyn = _dyn(phi, s)
        for i_, a_ in enumerate(order):
            oth = [(b_, dyn[b_]) for b_ in order[i_ + 1:]] + list(st0.items())
            for b_, m_ in oth:
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{_wa(a_)} {b_}({rot:.0f}도)"
    rows.append(K.row(f"부품끼리 겹침 0: 날개·손잡이 꼬치·틀과 받침틀·꼬치·고리·뒤판·바닥판, 쌍마다 따로(한 바퀴 36자세와 틀이 양쪽 멈춤 끝에 간 자리, {npair}쌍). "
                      "날개와 굴대·축 꼬치, 틀 홈과 안내 꼬치, 손잡이 꼬치와 날개 구멍도 합치지 않고 따로 잼",
                      worst < 0.01, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}"))

    # 11 놀음 입체
    worst_p, where_p, npp = 0.0, "", 0
    bp = BOSS_PLAY * 0.99 / math.sqrt(2.0)      # 굴대 틈 안에서 비스듬히 네 방향(놀음 크기 0.2)
    gy = ROD_GAP * 0.99                         # 틀 홈이 안내 꼬치에서 위아래로 노는 만큼
    fds = (RING2_D0 - FD1 - 0.01, -(FD0 - PT - 0.01))     # 틀이 앞(고리)·뒤(받침틀 판)로 노는 만큼
    combos3 = [(ox, oy, fy) for ox in (bp, -bp) for oy in (bp, -bp) for fy in (gy, -gy)]
    for (ox, oy, fy) in combos3:
        m = motion_stats(ox, oy, fy)
        for fd in fds:
            for k in range(0, len(m["rec"]), len(m["rec"]) // 12):
                phi, s = m["rec"][k][0], m["rec"][k][1]
                dyn = _dyn(phi, s, ox, oy, fy, fd)
                prs = [("날개와 틀", dyn["날개"], dyn["틀"]), ("날개와 받침틀", dyn["날개"], st0["받침틀"]), ("틀과 받침틀", dyn["틀"], st0["받침틀"]),
                       ("손잡이 꼬치와 틀", dyn["손잡이 꼬치"], dyn["틀"]), ("날개와 앞 고리", dyn["날개"], st0["앞 고리"])]
                prs += [(f"틀과 {h} 꼬치", dyn["틀"], st0[f"{h} 꼬치"]) for h in FIX_H] + [(f"틀과 {h} 고리", dyn["틀"], st0[f"{h} 고리"]) for h in FIX_H]
                for nm_, a_, b_ in prs:
                    v = _vol(a_, b_)
                    npp += 1
                    if v > worst_p:
                        worst_p, where_p = v, nm_
    rows.append(K.row(f"놀음이 있어도 걸리지 않음(입체): 날개가 굴대 위에서 비스듬히 네 방향으로 {BOSS_PLAY:g} mm, 틀이 홈 틈만큼 위아래로 {ROD_GAP:.2f} mm, "
                      f"앞(고리까지 {RING2_D0 - FD1:.1f})·뒤(받침틀 판까지 {FD0 - PT:.1f})로 어긋난 열여섯 짝마다 그 놀음으로 돌린 한 바퀴의 12자세",
                      worst_p < 0.01, f"{npp}쌍 재어 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}"))

    # 11-2 휜 안내 꼬치
    worst_b, where_b, nb = 0.0, "", 0
    bents = {(h, a_): bent_skewer(h, a_) for h in FIX_H for a_ in (0.0, 90.0, 180.0, 270.0)}
    dev = (FIX_SK - SK_BACK - PT) ** 2 / (2 * R_BOW)
    poses_b = [(phi_of(10.0 * k + 3.0), frame_shift(10.0 * k + 3.0)) for k in range(12)] + [(phi_of(PHI_1 - POSE - 30.0), S_STOP - 0.01), (phi_of(30.0), -S_STOP + 0.01)]
    for a1 in (0.0, 90.0, 180.0, 270.0):
        for a2 in (0.0, 90.0, 180.0, 270.0):
            for phi, s in poses_b:
                fr = frame_solid(s)
                for h, a_ in ((FIX_H[0], a1), (FIX_H[1], a2)):
                    v = _vol(fr, bents[(h, a_)])
                    nb += 1
                    if v > worst_b:
                        worst_b, where_b = v, f"{h} 꼬치를 {a_:.0f}도 쪽으로 휨, 틀 {s:+.1f}"
    rows.append(K.row("안내 꼬치가 휘어도 걸리지 않음(입체): 대나무 꼬치는 곧기가 고르지 않으므로, 40 mm 꼬치가 가운데에서 1 mm 휜 만큼(굽음 반지름 200 mm) 받침틀 앞에서부터 "
                      "위·아래·왼쪽·오른쪽으로 휜 꼬치를 두 안내 자리에 따로따로 꽂아 16짝, 틀 14자리(양쪽 멈춤 끝 포함)에서 틀과 겹치는지 잼. "
                      "꼬치는 움직이지 않고 틀 홈은 늘 꼬치의 같은 높이를 스치므로, 휨은 틀을 조금 비켜 놓을 뿐 오가는 동안 바뀌지 않음",
                      worst_b < 0.01, f"{nb}쌍 재어 겹친 부피 가장 큼 {worst_b:.4f} 세제곱 mm {where_b}. 꼬치 앞끝이 휜 거리 {dev:.2f} mm, 홈 틈 한쪽 {ROD_GAP:.2f} mm"))

    # 12 기울어도 닿지 않음
    bore_len = LIPB - HB
    th_w = math.degrees((BORE_D - BOSS_D) / bore_len)
    back = HB - PT - HUB_R * math.sin(math.radians(th_w)) - 0.01
    th_f = math.degrees((FD0 - PT) / HO) * 0.999   # 테 바깥 모서리가 세로 띠에 닿을 때까지
    worst_t, where_t, nt = 0.0, "", 0
    for k in range(8):
        rot = 15.0 * k + 5.0 if k < 4 else (PUSH + 60.0 + 60.0 * (k - 4)) + (60.0 - PUSH) / 2   # 뒤 넷은 쉬는 각 가운데
        rest = k >= 4
        phi, s = phi_of(rot), frame_shift(rot)
        fr = frame_solid(s)
        tc = (AX[0], AX[1], (HB + LIPB) / 2 - back)
        for axd in (0.0, 45.0, 90.0, 135.0):
            for sg in (1, -1):
                w = _tilt(wiper_solid(phi, dd=-back), *tc, axd, sg * th_w)
                prs = (("날개와 받침틀", st0["받침틀"]), ("날개와 앞 고리", st0["앞 고리"])) + ((("날개와 틀", fr),) if rest else ())
                for nm_, b_ in prs:
                    v = _vol(w, b_)
                    nt += 1
                    if v > worst_t:
                        worst_t, where_t = v, nm_
        for sg in (1, -1):
            ft = _tilt(fr, AX[0] + s, AX[1], D_ROD, 0.0, sg * th_f)
            for nm_, b_ in (("틀과 받침틀", st0["받침틀"]),) + ((("틀과 날개", wiper_solid(phi)),) if rest else ()):
                v = _vol(ft, b_)
                nt += 1
                if v > worst_t:
                    worst_t, where_t = v, nm_
    rows.append(K.row(f"기울어도 닿지 않음(입체를 실제로 기울여 잼): 날개는 굴대 구멍 틈 {BORE_D - BOSS_D:.1f} 나누기 받침 길이 {bore_len:.1f} 만큼({th_w:.1f}도) 네 방향으로 기울이고 "
                      "허브 가장자리가 받침틀 판에 닿을 때까지 뒤로 민 채, 틀은 위·아래 테 바깥 모서리가 세로 띠에 닿을 만큼 앞뒤로 기울여서. 날개와 틀 사이는 쉬는 각 가운데 네 자세에서 잼"
                      "(미는 동안은 공이 턱에 닿아 있어 기울면 틀을 그만큼 더 밀 뿐)",
                      worst_t < 0.01, f"{nt}쌍 재어 겹친 부피 가장 큼 {worst_t:.4f} 세제곱 mm {where_t}. 공과 턱이 앞뒤로 겹치는 두께 {min(WF, FD1) - max(WB, FD0):.1f} mm"))

    # 13 앞뒤 쌓기·안내·멈춤
    g_front = FIX_SK - SK_BACK
    ok13 = (abs(FD0 - PT - 0.4) < 1e-9 and HB - PT >= 0.35 and WB - PT >= 1.0 and min(WF, FD1) - max(WB, FD0) - (RING2_D0 - FD1) >= 4.0 and LIPB - BOSS_TIP >= 0.3
            and RING_D0 >= WF and (AX_SK - SK_BACK) - (RING_D0 + RING_T) >= 4.5 and g_front - (RING2_D0 + RING_T) >= 4.5 and S_STOP - SMAX >= 3.0
            and K.RING_OD / 2 - SLOT_R >= 2.0 and LUG_X0 < WO)
    rows.append(K.row("앞뒤 쌓기: 뒤에서 앞으로 받침틀 판, 틀(날개와 같은 높이), 날개 앞 막음, 앞 고리. 틀이 앞으로 고리까지 밀려도 공과 턱이 4 mm 넘게 겹침. "
                      "안내 꼬치 고리는 틀 귀의 홈 둘레를 2 mm 넘게 덮어 틀이 앞으로 빠지지 않음. 틀이 끝에서 3 mm 넘게 더 가야 홈 끝이 안내 꼬치에 닿음. "
                      "축 꼬치·안내 꼬치는 고리 앞으로 4.5 mm 넘게 나옴",
                      ok13,
                      f"받침틀 판 0~{PT:g}, 틀 {FD0:g}~{FD1:g}, 날개 허브 {HB:g}~, 날개 판 {WB:g}~{WF:g}(굴대 끝 {BOSS_TIP:g}, 막음 {LIPB:g}~{WF:g}), "
                      f"앞 고리 {RING_D0:g}~{RING_D0 + RING_T:g}, 축 꼬치 앞끝 {AX_SK - SK_BACK:g}. 안내 꼬치 고리 {RING2_D0:g}~{RING2_D0 + RING_T:g}, 안내 꼬치 앞끝 {g_front:g}, "
                      f"고리가 홈 둘레를 덮는 폭 {K.RING_OD / 2 - SLOT_R:.1f}. 홈 끝이 안내 꼬치에 닿는 틀 자리 {S_STOP:g}(끝 {SMAX:.2f})"))

    # 14 손잡이
    hg_, near, hb_ = 9e9, "", 9e9
    tip = HANDLE_TIP
    for k in range(36):
        rot = 10.0 * k
        phi, s = phi_of(rot), frame_shift(rot)
        hx, hy = handle_pos(phi)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        oth = dict(st0)
        dy = _dyn(phi, s)
        oth.update({n_: dy[n_] for n_ in ("날개", "틀")})
        for n_, o in oth.items():
            d_ = _dist(finger, o, 30.0)
            if d_ < hg_:
                hg_, near = d_, n_
        hb_ = min(hb_, hy - K.BASE_TOP)
    rows.append(K.row("손잡이: 꼬치 손잡이가 축에서 18 mm 이상, 날개 구멍에 8 mm 물림, 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 "
                      "날개·틀·받침틀·꼬치·고리·뒤판·바닥판에서 12 mm 이상(36자세)",
                      HR >= 18.0 and WF - H_D0 >= 8.0 and tip <= 60.0 and hg_ >= 12.0 and hb_ >= 12.0,
                      f"손잡이가 축에서 {HR:g} mm, 구멍에 {WF - H_D0:.1f} mm 물림, 꼬치 끝 뒤판에서 {tip:.1f} mm, 손가락 원기둥은 가장 가까운 것({near})에서 {hg_:.1f} mm, "
                      f"손잡이가 가장 낮을 때 바닥판 위 {hb_:.0f} mm"))

    # 15 힘이 지나가는 길(원본 방향으로 틀을 꽉 잡고, 거꾸로 돌려 쐐기처럼 걸린 채 억지로)
    T = HAND_N * HR
    fc = forced_cases()
    nmax = max(c[0] for c in fc)
    rv_ = [c for c in fc if c[4] < 0]
    rmax = max(rv_, key=lambda c: c[0])
    hd_ = hand_d()
    sl_boss = [q for q in _slices(K.D.man_slice(base_solid(), PT + 0.3)) if q.distance(Point(*AX)) < BOSS_D]
    w_boss = _modulus(sl_boss[0])
    m_boss = HAND_N * (hd_ - PT) + nmax * (D_C - PT)
    boss_sig = m_boss / w_boss
    w_sk = math.pi * K.SKEWER_D ** 3 / 32.0
    i_sk = math.pi * K.SKEWER_D ** 4 / 64.0
    i_boss = math.pi * (BOSS_D ** 4 - K.FIT_D ** 4) / 64.0
    share = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * i_boss)
    ax_sig = share * m_boss / w_sk
    plan_b = base_plan()
    wl = [plan_b.intersection(ln).length * PT ** 2 / 6.0 for ln in (LineString([(-200, AX[1]), (200, AX[1])]), LineString([(AX[0], -50), (AX[0], 250)]))]
    plate_sig = m_boss / min(wl)
    pull = (1.0 - share) * m_boss / min(2.0 * STRIP_HH, GXA - BOSS_D / 2)   # 받침틀이 들리려 할 때 안내 꼬치 하나를 뽑으려는 힘
    hsk_sig = HAND_N * (hd_ - WF) / w_sk
    dep = WF - H_D0
    m_h = HAND_N * (hd_ - WF)
    hole_p = 6.0 * m_h / (K.FIT_D * dep ** 2) + HAND_N / (K.FIT_D * dep)
    w_arm = (WF - WB) * (2 * ARM_HW) ** 2 / 6.0
    w_tooth = FT * TW ** 2 / 6.0
    x_in = GXA - S_STOP - SLOT_R                 # 홈이 시작하는 곳(틀 좌표)
    w_lug_root = _modulus(unary_union(_slices(side_sec(frame_local(), WO + 0.5))))
    w_lug_slot = _modulus(unary_union(_slices(side_sec(frame_local(), x_in + 0.3))))
    w_end = FT * LUG_WALL ** 2 / 6.0
    arm_sig = tooth_sig = gsk_sig = lug_sig = end_sig = brg = 0.0
    for N_, F, p, fp, dr, mu, ang, nn in fc:
        # 날개 팔 뿌리: 닿은 공의 팔이 허브에 붙는 곳(날개는 반대 힘 −F 를 받음)
        cdir = p - nn * RB                 # 공 중심 쪽
        cdir = cdir / np.hypot(*cdir)
        root = cdir * HUB_R
        arm_sig = max(arm_sig, abs((p[0] - root[0]) * F[1] - (p[1] - root[1]) * F[0]) / w_arm)
        # 턱 뿌리(틀 좌표, 위 턱이면 (TD + TW/2, HI), 아래 턱이면 점대칭). 눕혀 뽑은 틀 판 안에서 굽음 = 층을 따라감
        sgn = 1.0 if fp[1] > 0 else -1.0
        rx, ry = sgn * (TD + TW / 2), sgn * HI
        tooth_sig = max(tooth_sig, abs((fp[0] - rx) * F[1] - (fp[1] - ry) * F[0]) / w_tooth)
        # 안내: 두 꼬치가 세로 힘과 돌림힘을 받고(r1·r2), 가로 힘은 틀이 홈 끝에 닿았을 때 한 꼬치가 다 받음(가장 나쁨)
        mz = p[0] * F[1] - p[1] * F[0]
        r1 = (-F[1] + mz / GXA) / 2
        r2 = (-F[1] - mz / GXA) / 2
        rr_ = max(abs(r1), abs(r2))
        gsk_sig = max(gsk_sig, math.hypot(abs(F[0]), rr_) * (D_ROD - PT) / w_sk)
        lug_sig = max(lug_sig, rr_ * (GXA + S_STOP - WO) / w_lug_root, rr_ * (GXA + S_STOP - x_in) / w_lug_slot)
        end_sig = max(end_sig, abs(F[0]) * (2 * SLOT_R) / 4.0 / w_end)
        brg = max(brg, math.hypot(abs(F[0]), rr_) / (K.SKEWER_D * FT))
    ok15 = (boss_sig < 10.0 / 1.1 and plate_sig < 10.0 / 1.1 and ax_sig < SK_LIMIT / 1.1 and hsk_sig < SK_LIMIT / 1.1 and hole_p < 10.0
            and arm_sig < 15.0 / 1.1 and tooth_sig < 15.0 / 1.1 and gsk_sig < SK_LIMIT / 1.1 and lug_sig < 15.0 / 1.1 and end_sig < 15.0 / 1.1 and brg < 10.0)
    rows.append(K.row("손 10 뉴턴(1 킬로그램짜리 물건 무게쯤)으로 억지로 돌려도 힘이 지나가는 길 전체가 버팀: 원본 방향으로 틀을 꽉 잡은 채 미는 모든 자리, "
                      "거꾸로 돌려 공이 턱의 비스듬한 밑면에 쐐기처럼 걸린 곳부터 틀이 홈 끝에 닿아 더 못 가는 곳까지 모든 자리, 마찰 0.1~0.5(마찰이 작을수록 쐐기 힘이 커짐). "
                      "날개 굴대(세워 뽑아 층을 가로지름, 10 미만), 받침틀 판(10 미만), 날개 팔·턱 뿌리·틀 귀·홈 끝 벽(눕혀 뽑은 판 안에서 굽어 층을 따라감, 15 미만), "
                      "손잡이 꼬치·축 꼬치·안내 꼬치(대나무 한도 35 미만), 모두 한도의 1.1분의 1 아래, 홈 벽과 손잡이 구멍 벽 누름 10 미만",
                      ok15,
                      f"공이 턱을 미는 힘 가장 커서 {nmax:.0f} 뉴턴(손 돌림힘 {T:g} 뉴턴밀리미터), 거꾸로 쐐기일 때 가장 커서 {rmax[0]:.0f} 뉴턴(마찰 {rmax[5]:g}, 미는 방향 기울기 {rmax[6]:.0f}도). "
                      f"굴대 뿌리 {boss_sig:.1f}(손 {HAND_N * (hd_ - PT):.0f} + 턱 {nmax * (D_C - PT):.0f} 뉴턴밀리미터), 받침틀 판 {plate_sig:.1f}, 날개 팔 {arm_sig:.1f}, 턱 뿌리 {tooth_sig:.1f}, "
                      f"틀 귀 {lug_sig:.1f}, 홈 끝 벽 {end_sig:.1f}, 홈 벽 누름 {brg:.1f}, 안내 꼬치 {gsk_sig:.1f}, 손잡이 꼬치 {hsk_sig:.1f}(날개 앞면에서 {hd_ - WF:.1f} mm), "
                      f"축 꼬치 {ax_sig:.1f}(굴대와 함께 휘어 100 가운데 {share * 100:.0f} 만 받음), 손잡이 구멍 벽 누름 {hole_p:.1f} — 모두 1 제곱밀리미터당 뉴턴. "
                      f"받침틀이 들리려 할 때 안내 꼬치 하나를 뒤판에서 뽑으려는 힘 {pull:.1f} 뉴턴"))

    # 16 조립 경로(무대를 뒤로 눕힌 채)
    q = {}
    bs = st0["받침틀"]
    q["받침틀 놓기"] = max(_vol(bs.translate((0, 0, dz)), m_) for dz in (30.0, 10.0, 0.5) for m_ in (board_slab(), base_slab()))
    q["축 꼬치"] = max(_vol(axis_skewer().translate((0, 0, dz)), bs) for dz in (30.0, 10.0, 0.0))
    rot_a = PHI_1 - POSE
    s_a = frame_shift(rot_a)
    q["틀 놓기"] = max(_vol(frame_solid(s_a, dd=dz), m_) for dz in (30.0, 10.0, 3.0, 0.0) for m_ in (bs, axis_skewer()))
    fr_a = frame_solid(s_a)
    q["안내 꼬치"] = max(_vol(s_.translate((0, 0, dz)), m_) for s_ in fix_skewers() for dz in (30.0, 15.0, 5.0, 0.0) for m_ in (bs, fr_a))
    stat = [bs, axis_skewer(), fr_a] + fix_skewers()
    q["안내 고리"] = max(_vol(r_.translate((0, 0, dz)), m_) for r_ in guide_rings() for dz in (15.0, 5.0, 0.0) for m_ in stat)
    stat += guide_rings()
    q["날개 끼움"] = max(_vol(wiper_solid(POSE, dd=dz), m_) for dz in (30.0, 15.0, 8.0, 4.0, 0.0) for m_ in stat)
    q["앞 고리"] = max(_vol(axis_ring().translate((0, 0, dz)), m_) for dz in (20.0, 5.0, 0.0) for m_ in (axis_skewer(), wiper_solid(POSE)))
    q["손잡이 꼬치"] = max(_vol(handle_solid(POSE).translate((0, 0, dz)), m_) for dz in (40.0, 10.0, 0.0) for m_ in [wiper_solid(POSE), axis_ring(), fr_a])
    qmax = max(q.values())
    rows.append(K.row("조립 순서가 입체 경로로 됨(무대를 뒤로 눕힌 채): ① 받침틀과 축 꼬치 ② 틀을 받침틀 위에 ③ 안내 꼬치 둘을 틀 홈과 받침틀 구멍으로 ④ 안내 꼬치 고리 둘 "
                      "⑤ 날개를 굴대에, 팔은 틀 창 안으로 ⑥ 앞 고리 ⑦ 손잡이 꼬치",
                      qmax < 0.01, f"경로를 따라 겹친 부피 가장 큼 {qmax:.4f} 세제곱 mm(" + ", ".join(f"{k_} {v_:.3f}" for k_, v_ in q.items()) + ")"))

    # 17 살 두께
    thin = {"받침틀": K.D.thin_area(base_plan(), 2.0), "틀": K.D.thin_area(frame_plan(), 2.0), "날개": K.D.thin_area(wiper_plan().difference(circ(BORE_D / 2, 96)), 2.0)}
    wl_ = {"받침틀 판": PT, "굴대 벽": BOSS_D / 2 - K.FIT_D / 2, "안내 꼬치 구멍 둘레": PAD_R - K.FIT_D / 2, "틀 테": BAND, "턱 두께": TW, "틀 두께": FT,
           "귀 홈 위아래 벽": LUG_HW - SLOT_R, "홈 끝 벽": LUG_WALL, "날개 팔 폭": 2 * ARM_HW, "허브 벽": HUB_R - BORE_D / 2,
           "날개 앞 막음": LIP, "막음 구멍 둘레": BORE_D / 2 - LIP_HOLE / 2, "손잡이 구멍 바닥": H_FLOOR, "손잡이 구멍 둘레": HPAD_R - K.FIT_D / 2}
    w_min = {"받침틀": K.min_wall(base_plan()), "틀": K.min_wall(frame_plan())}
    rows.append(K.row("살 두께 2 mm 이상(받침틀 판·굴대·꼬치 구멍 둘레, 틀 테·턱·귀, 날개 팔·허브·막음·손잡이 구멍 둘레). 턱 끝의 뾰족한 곳도 2 mm 보다 얇은 넓이가 1 제곱 mm 미만",
                      min(wl_.values()) >= 2.0 - 1e-9 and max(thin.values()) < 1.0 and min(w_min.values()) >= 2.0,
                      ", ".join(f"{k_} {v_:.2f}" for k_, v_ in wl_.items()) + " mm. 구멍 사이 가장 얇은 살 " + ", ".join(f"{k_} {v_:.1f}" for k_, v_ in w_min.items())
                      + ". 2 mm 보다 얇은 곳의 넓이(제곱 mm): " + ", ".join(f"{k_} {v_:.2f}" for k_, v_ in thin.items())))

    # 18 STL·출력판·받침
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0",
                      all(wt.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
                      ", ".join(f"{k.replace('128-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm)" for k, v in wt.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('128-', '').replace('.stl', '')} {v[0]:.1f} mm(높이 {v[1]:.1f})" for k, v in br.items())))

    # 19 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    sk_txt = GUIDE["steps"][0]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에서 앞으로 내민 길이 60 mm 이내, 꼬치 자르기 글의 길이·개수가 표와 같음, 뒤판 뒤로 2 mm 나옴",
                      lens_ok and max(AX_SK - SK_BACK, FIX_SK - SK_BACK, HANDLE_TIP) <= 60.0 and all(f"{s_['len']} mm {s_['count']}개" in sk_txt for s_ in SKEWERS)
                      and abs(SK_BACK - K.BOARD_T - 2.0) < 1e-9,
                      f"손잡이 {H_SK} mm(구멍 바닥 {H_D0:g} 에서 끝 {HANDLE_TIP:g}), 축 꼬치 {AX_SK} mm(앞끝 {AX_SK - SK_BACK:g}), "
                      f"안내 꼬치 {FIX_SK} mm 둘(앞끝 {FIX_SK - SK_BACK:g}). 꼬치 모두 {sum(s_['count'] for s_ in SKEWERS)}개, 얇은 고리 {RINGS[2]}개(축 꼬치 앞 하나, 안내 꼬치 앞 둘)"))

    # 20 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s for s in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·나눗셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


_REV = reverse_report()
REV_FREE = (min(r["free"] for r in _REV), max(r["free"] for r in _REV))
OVER_1 = time_sim(1.0, 0.3)["over"]
OVER_2 = time_sim(2.0, 0.3)["over"]
LOCK_MU = lock_scan(1)[0]

GUIDE = dict(
    principle="날개(팔) 셋이 120도 간격으로 난 축이 있고, 그 둘레를 네모 틀이 감싸고 있어요. 틀 창의 오른쪽 위와 왼쪽 아래에는 안쪽으로 내민 턱이 하나씩 있어요. "
              "손잡이를 시계 방향으로 돌리면 위쪽을 지나는 날개 끝 공이 위 턱의 왼쪽 면을 밀어 틀을 오른쪽으로 보내요. "
              "아래쪽을 지나는 공은 아래 턱의 오른쪽 면을 밀어 틀을 왼쪽으로 보내요. "
              f"한 번 밀 때 축이 약 {PUSH:.0f}도 돌고, 공이 턱 모서리를 돌아 나가면 약 {60 - PUSH:.0f}도 동안 틀이 쉬어요. "
              f"날개가 셋이라 축이 한 바퀴 돌면, 틀은 한쪽 끝에서 반대쪽 끝까지 {2 * SMAX:.1f} mm 를 가고 되돌아오는 일을 세 번 해요. 틀 양옆 귀(튀어나온 부분)에 난 긴 홈이 뒤판에 세운 꼬치를 타고 미끄러져서 틀은 곧게만 움직여요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {H_SK} mm 1개, {AX_SK} mm 1개, {FIX_SK} mm 2개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침틀의 평평한 뒷면을 뒤판에 대고 굴대를 {AX_H} 구멍에, 양쪽 끝 구멍을 {FIX_H[0]}·{FIX_H[1]} 구멍에 맞춰요. {AX_SK} mm 축 꼬치를 굴대 가운데 구멍으로 {AX_H} 구멍까지 꼭 끼워요. 축 꼬치는 도는 것이 아니라 굴대를 받쳐요.",
        "틀을 턱이 오른쪽 위와 왼쪽 아래에 오게 들고 받침틀 위에 내려놓아요. 굴대는 틀 창 가운데로 나오고, 틀 양옆 귀의 긴 홈이 받침틀 양쪽 끝 구멍 위에 와요.",
        f"{FIX_SK} mm 꼬치 둘을 틀 귀의 긴 홈과 받침틀 구멍으로 넣어 {FIX_H[0]}·{FIX_H[1]} 구멍까지 꼭 끼워요. 이 꼬치를 안내 꼬치라고 불러요. 틀이 좌우로 가볍게 미끄러져야 해요.",
        "얇은 고리 둘을 안내 꼬치에 하나씩 끼워 틀 귀 앞면에 닿을 듯 말 듯하게 밀어요(종이 한 장 틈). 이 고리가 틀이 앞으로 빠지지 않게 잡아요.",
        "날개를 가운데 구멍이 작은 쪽(손잡이 구멍이 보이는 앞면)이 앞으로 오게 들고, 가운데 구멍을 굴대에 끼워 끝까지 밀어요. 팔 셋은 틀 창 안으로 들어가요. 공이 턱에 걸리면 틀을 옆으로 조금 밀어 맞춰요.",
        "남은 얇은 고리 하나를 축 꼬치 앞 끝에 끼워 날개 앞면에 닿을 듯 말 듯하게 밀어요(종이 한 장 틈). 날개가 가볍게 돌아야 해요.",
        f"{H_SK} mm 꼬치를 날개 앞면의 작은 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 일으켜 세우고 손잡이를 시계 방향으로만 천천히 돌려요. 틀이 오른쪽으로 갔다가 쉬고, 왼쪽으로 갔다가 쉬어요. "
        "거꾸로 돌리면 조금 헛돌다가 날개 끝 공이 턱 밑면에 걸려 멈춰요. 그때 세게 돌리지 말아요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 틀은 몇 번 오가나요? 틀이 쉬는 동안 날개 끝 공은 어디를 지나고 있나요?",
         "거꾸로 돌리면 왜 공이 턱에 걸릴까요? 시계 방향으로 돌 때 공이 턱 모서리를 돌아 나가는 모습과, 턱 밑면이 비스듬히 깎인 까닭을 함께 생각해 봐요."],
    simplify=[
        f"날개 공 중심 반지름 {R:g} mm, 공 반지름 {RB:g} mm, 팔 폭 {2 * ARM_HW:g} mm, 틀 창 가로 {2 * WI:g} mm·세로 {2 * HI:g} mm, 턱의 미는 면 자리(틀 중심에서 {TD:g} mm), "
        f"미는 면 끝 높이 {YC:g} mm, 비스듬한 턱 밑면은 모델과 같아요. 그래서 틀이 오가는 거리 {2 * SMAX:.1f} mm, 미는 각(공이 틀을 미는 동안 축이 도는 각) {PUSH:.1f}도, 쉬는 각(틀이 쉬는 동안 축이 도는 각) {60 - PUSH:.1f}도도 같아요(검사용 입체 모형을 잘라 돌려 확인했어요).",
        f"모델은 틀 양옆의 둥근 막대가 안내 블록(미끄러져 가는 작은 덩이) 구멍 속을 미끄러져요. 여기서는 틀 양옆 귀에 긴 홈을 내고, 뒤판에 세운 안내 꼬치({FIX_H[0]}·{FIX_H[1]}) 둘레를 홈이 미끄러지게 했어요. "
        "대나무 꼬치는 굵기와 곧기가 조금씩 달라서, 꼬치를 눕혀 막대로 쓰고 긴 구멍 속을 미끄러지게 하면 조금만 휘어도 끼어요. 세워 둔 꼬치는 움직이지 않아 휘어도 괜찮아요. "
        f"틀이 끝에서 {S_STOP - SMAX:.1f} mm 더 가면 홈 끝이 안내 꼬치에 닿아 멈춰요. 안내 꼬치는 받침틀도 뒤판에 붙여 줘요.",
        f"날개가 도는 축은 꼬치가 아니라 받침틀과 한 몸인 지름 {BOSS_D:g} mm 굴대예요. 손잡이를 세게 밀어도 꼬치가 휘지 않게 하려는 거예요. "
        "그 속의 축 꼬치는 굴대를 받치고 앞 고리를 받칠 뿐, 돌지 않아요. "
        "받침틀의 세로 띠는 틀의 위·아래 테(가장자리) 뒤를 받쳐 틀이 앞뒤로 기울지 않게 해요.",
        f"손잡이는 모델에 없어요. 날개 팔 하나 위, 축에서 {HR:g} mm 떨어진 곳에 손잡이 구멍과, 그 둘레를 두툼하게 한 부분을 붙였어요. 손잡이 구멍은 공보다 축 가까이에 있어서 어느 쪽으로 돌려도 그 둘레보다 공이 먼저 턱에 닿아요.",
        f"날개 굴대 {AX_H} 은 모델보다 2.5 mm 위(모델 87.5 mm, 여기 90 mm)예요. 틀 중심도 같은 높이로 올렸어요.",
        f"공은 굴림 통(롤러) 없이 턱 면 위를 미끄러지며 밀어요. 마찰 계수(얼마나 잘 미끄러지지 않는지 나타내는 수)가 {LOCK_MU:.2f} 쯤까지 커져도 틀이 걸려 멈추지 않아서(검사에서 확인) 굴림 통을 달지 않았어요. "
        "공과 턱의 미는 면을 사포로 매끈하게 다듬으면 더 부드러워요.",
        f"틀이 쉬는 동안에는 어느 공도 틀에 닿지 않아요(그래야 틀이 양쪽에서 눌려 끼지 않아요). 그래서 쉬는 동안 틀을 손으로 밀면 조금 움직여요. "
        f"빨리 돌리면 공이 느려질 때, 움직이던 틀은 계속 움직이려는 성질(관성) 때문에 앞서 조금 더 미끄러져 가요(1초에 1바퀴면 {OVER_1:.1f} mm, 2바퀴면 {OVER_2:.1f} mm 쯤). 어느 쪽이든 다음 공이 맞은편 턱의 곧은 면을 잡아 데려오니 괜찮아요.",
        f"원본처럼 시계 방향으로만 돌아요. 거꾸로 돌리면 공이 턱이 없는 곳을 지나는 동안 {REV_FREE[0]:.0f}~{REV_FREE[1]:.0f}도쯤 헛돌다가, 턱의 비스듬한 밑면에 비스듬히 닿아 쐐기(틈에 박아 고정하는 뾰족한 조각)처럼 걸려 멈춰요. "
        "세게 돌리면 쐐기처럼 힘이 커지지만 검사에서 손 힘으로는 부서지지 않게 맞췄어요.",
    ],
    note="받침틀은 뒷면을 바닥에 놓고 굴대가 위로 서게, 틀은 뒷면을 바닥에 놓고, 날개는 가운데 구멍이 작은 앞면을 바닥에 놓고 뽑아요. 모두 받침 없이 뽑혀요. "
         "날개는 굴대에 끼워 손가락으로 가볍게 돌아야 해요. 빡빡하면 날개 가운데 구멍을 사포로 살짝 다듬어요. 틀은 안내 꼬치를 따라 가볍게 미끄러져야 해요. 빡빡하면 귀의 긴 홈 안쪽을 사포로 다듬어요. "
         "날개 끝 공과 턱의 미는 면은 사포로 매끈하게 다듬을수록 좋아요. 채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. 받침틀 굴대는 세워 뽑혀서 벽 3겹이 꼭 필요해요.",
)


# ═════════════════ 그림 ═════════════════
C_WIP = ("#cfe5ff", "#1d4ed8")
C_BASE = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
ROT_FIG = PHI_1 - POSE                 # 판화 자세: 미는 날개가 35도


def wiper2d(phi):
    g = wiper_plan().difference(circ(LIP_HOLE / 2, 48)).difference(K.fit_hole(HX, HY))
    return affinity.translate(affinity.rotate(g, phi, origin=(0, 0)), *AX)


def frame2d(s):
    return affinity.translate(frame_plan(), AX[0] + s, AX[1])


def rings2d():
    return unary_union([ring2d(*K.hole(h)) for h in FIX_H])


def base2d():
    return unary_union([base_plan(), boss_plan()])


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m, x=0.0):
    """x 에서 세로로 자른 모습: 가로 = 앞뒤 d(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.translate((-x, 0, 0)).rotate((0.0, 90.0, 0.0)), 0.0)


def front_sec(m, y=AX[1]):
    """y 에서 가로로 자른 모습: 가로 = x, 세로 = 앞뒤 d(위가 앞)"""
    return K.D.man_slice(m.translate((0, -y, 0)).rotate((-90.0, 0.0, 0.0)), 0.0)


def draw():
    out = []
    f = K.Fig(1000, 1000)
    sc = 4.1
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(위)과 축 높이에서 가로로 자른 모습(아래)", "h", "start", px=True)
    oy = 70 + (148.0 - 32.0) * sc + 32.0 * sc
    oy = 60 + (150.0 - 90.0) * sc
    f.at(500, oy - 90.0 * sc + 0.0, sc)
    f.at(500, 60 + 150.0 * sc - 0.0, sc)
    f.at(500, 60 + 150.0 * sc, sc)
    f.board(cols=("A", "U"), rows=(3, 13))
    phi = POSE
    s = frame_shift(ROT_FIG)
    f.path(base2d(), C_BASE[0], C_BASE[1], 1.1, 0.9)
    for se in (-SMAX, SMAX):
        f.path(affinity.translate(outer_rect(), AX[0] + se, AX[1]), "none", "#d97706", 1.0, 1.0, "5 3")
    f.printed(frame2d(s), 0.93)
    f.path(rings2d(), C_RING[0], C_RING[1], 1.0)
    f.path(wiper2d(phi), C_WIP[0], C_WIP[1], 1.2, 0.9)
    f.path(ring2d(*AX), C_RING[0], C_RING[1], 1.0)
    hx, hy = handle_pos(phi)
    f.path(circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(*AX, name=AX_H, dy=-12.5)
    for h in FIX_H:
        f.skewer_end(*K.hole(h), name=h, dy=6.5)
    f.arc_arrow(AX[0], AX[1], 13.5, 160, 20)
    f.text(AX[0], AX[1] + 16.5, "시계 방향", "s")
    pu = (R * math.cos(math.radians(phi)), R * math.sin(math.radians(phi)))
    f.label(AX[0] + pu[0] + 3.0, AX[1] + pu[1] + 2.0, 14, 150, "미는 공", "start")
    f.label(AX[0] + s + TD + TW, AX[1] + 25.0, 44, 150, "위 턱", "start")
    f.label(AX[0] + s - TD - TW, AX[1] - 25.0, -40, 34, "아래 턱", "end")
    f.label(AX[0] - 16.0, AX[1] + 6.0, -40, 140, "세 날개", "end")
    f.label(hx, hy + 2.5, -6, 150, "손잡이 꼬치", "end")
    f.label(-GXA, AX[1] + 5.0, -85, 125, f"안내 꼬치 {FIX_H[0]}·고리", "middle")
    f.label(AX[0] + s + GXA + S_STOP - 4.0, AX[1] + LUG_HW, 92, 125, "귀의 긴 홈", "middle")
    f.label(AX[0] + 6.0, AX[1] - 40.0, 30, 36, "받침틀 세로 띠", "start")
    yt = AX[1] + HO + 4.0
    f.line(AX[0] - SMAX + WO, yt, AX[0] + SMAX + WO, yt, "dim", True, True)
    f.text(AX[0] + WO, yt + 2.5, f"{2 * SMAX:.1f} mm 오가요", "s")
    # 가로 자름면
    s2 = 4.1
    y2 = 600
    f.text(20, y2 - 18, "축 높이(구멍 8줄)에서 가로로 자른 모습 — 아래가 뒤판, 위가 앞", "t", "start", px=True)
    f.at(500, y2 + 38 * s2, s2)
    f.path(box(-110.0, -K.BOARD_T, 110.0, 0.0), "#e8d3b0", "#9a7b4f", 1.0)
    dyn = _dyn(phi, s)
    for g_ in _slices(front_sec(base_solid())):
        f.path(g_, C_BASE[0], C_BASE[1], 1.0, 0.95)
    for g_ in _slices(front_sec(dyn["틀"])):
        f.printed(g_, 0.95)
    for h in FIX_H:
        x_ = K.hole(h)[0]
        f.path(box(x_ - K.SKEWER_D / 2, -SK_BACK, x_ + K.SKEWER_D / 2, FIX_SK - SK_BACK), C_SK[0], C_SK[1], 1.0)
    for r_ in guide_rings():
        for g_ in _slices(front_sec(r_)):
            f.path(g_, C_RING[0], C_RING[1], 1.0)
    for g_ in _slices(front_sec(dyn["날개"])):
        f.path(g_, C_WIP[0], C_WIP[1], 1.0, 0.95)
    f.path(box(AX[0] - K.SKEWER_D / 2, -SK_BACK, AX[0] + K.SKEWER_D / 2, AX_SK - SK_BACK), C_SK[0], C_SK[1], 1.0)
    for g_ in _slices(front_sec(axis_ring())):
        f.path(g_, C_RING[0], C_RING[1], 1.0)
    f.label(-100.0, -3.0, -104, 18, "뒤판", "middle", "s")
    f.label(-GXA, FIX_SK - SK_BACK, -95, 30, "안내 꼬치·고리", "middle", "s")
    f.label(-AX[0] - WO + 2.0, FD1, -62, 34, "틀", "middle", "s")
    f.label(-8.0, WF - 1.0, -22, 34, "날개", "middle", "s")
    f.label(6.5, BOSS_TIP - 3.0, 22, 34, "굴대·축 꼬치·앞 고리", "start", "s")
    f.label(60.0, PT - 1.0, 82, 30, "받침틀 판", "start", "s")
    y_note = y2 + 38 * s2 + K.BOARD_T * s2 + 30
    K.notes(f, y_note, [
        "초록 = 받침틀(굴대·세로 띠 한 몸), 주황 빗금 = 턱 달린 틀(긴 홈이 난 귀 한 몸), 파랑 = 세 날개(손잡이 구멍 한 몸), 갈색 = 꼬치, 회색 동그라미 = 멈춤 고리.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 날개 축 {AX_H}({AX_SK} mm), 안내 꼬치 {FIX_H[0]}·{FIX_H[1]}({FIX_SK} mm 둘, 틀 귀의 긴 홈과 받침틀을 지나요).",
        f"점선 주황 = 틀이 왼쪽 끝·오른쪽 끝에 간 자리. 그림은 판화처럼 미는 날개가 {POSE:.0f}도에 있는 모습이에요.",
        f"한 번 밀 때 {PUSH:.1f}도, 쉬는 동안 {60 - PUSH:.1f}도. 날개가 셋이라 한 바퀴에 오른쪽 세 번, 왼쪽 세 번 가요. 시계 방향으로만 돌려요.",
    ], x=20)
    f.h = y_note + 4 * 18 + 20
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 받침틀
    s1 = 2.6
    f.text(20, 62, "① 받침틀 1개 (뒷면이 바닥, 굴대가 위)", "t", "start", px=True)
    f.at(250, 90 + s1 * STRIP_HH + 10, s1)
    g1 = affinity.translate(base2d(), -AX[0], -AX[1])
    f.path(g1, C_BASE[0], C_BASE[1], 1.1)
    f.path(circ(BOSS_D / 2, 64), "#bbf7d0", C_BASE[1], 1.1)
    f.dimension(-ARM_X, -ARM_HH - 5, ARM_X, -ARM_HH - 5, f"{2 * ARM_X:.0f}", (0, 13))
    f.line(-STRIP_HW - 5, -STRIP_HH, -STRIP_HW - 5, STRIP_HH, "dim", True, True)
    f.text(-STRIP_HW - 7, 20.0, f"{2 * STRIP_HH:g}", "s", "end")
    f.label(BOSS_D / 2, -2.0, 24, -26, f"굴대 지름 {BOSS_D:g}, 높이 {BOSS_TIP:g}", "start", "s")
    f.label(GXA, ARM_HH, 66, 26, f"안내 꼬치 구멍(가운데에서 {GXA:g})", "middle", "s")
    f.text(250, 90 + s1 * 2 * STRIP_HH + 40, f"판 두께 {PT:g} mm", "s", px=True)
    # ② 틀
    s2 = 2.6
    x2, y2 = 250, 430 + s2 * HO
    f.text(20, 410, "② 턱 달린 네모 틀 1개 (뒷면이 바닥)", "t", "start", px=True)
    f.at(x2, y2, s2)
    f.printed(frame_plan(), 0.95)
    f.dimension(-WI, 0.0, WI, 0.0, f"창 폭 {2 * WI:g}", (0, -6))
    f.line(-WO - 4, -HO, -WO - 4, HO, "dim", True, True)
    f.text(-WO - 6, 22.0, f"{2 * HO:g}", "s", "end")
    f.label(TD, HI - 12.0, 30, HO + 6, f"미는 면(중심에서 {TD:g})", "start", "s")
    f.label(GXA, -SLOT_R, GXA, -28, f"귀의 긴 홈(길이 {2 * S_STOP + 2 * SLOT_R:.1f})", "middle", "s")
    f.text(x2, y2 + s2 * HO + 30, f"두께 {FT:g} mm, 귀까지 너비 {2 * LUG_X1:.0f} mm", "s", px=True)
    # ③ 날개
    s3 = 5.0
    x3, y3 = 760, 100 + s3 * 30
    f.text(560, 62, "③ 세 날개 1개 (앞면이 바닥)", "t", "start", px=True)
    f.at(x3, y3, s3)
    g3 = wiper_plan().difference(circ(LIP_HOLE / 2, 48)).difference(K.fit_hole(HX, HY))
    f.path(g3, C_WIP[0], C_WIP[1], 1.1)
    f.path(circ(BORE_D / 2, 64), "none", C_WIP[1], 0.8, 1.0, "3 2")
    f.path(circ(R, 128), "none", "#94a3b8", 0.7, 1.0, "2 3")
    f.dimension(0.0, -32.0, R, -32.0, f"{R:g}", (0, 13))
    f.label(R + RB, 0.0, 33, 12, f"공 반지름 {RB:g}", "start", "s")
    f.label(HX, HY + HPAD_R, 12, 30, f"손잡이 구멍(축에서 {HR:g})", "start", "s")
    f.text(x3, y3 + s3 * 30 + 34, f"두께 {WF - WB:g} mm, 허브는 뒤로 {WB - HB:.1f} mm 더", "s", px=True)
    f.text(x3, y3 + s3 * 30 + 52, f"가운데 구멍 지름 {BORE_D:g}, 앞 막음 두께 {LIP:g}", "s", px=True)
    # 꼬치 표
    x0, y0 = 560, 520
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 32 + 44 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ""), "t", "start", px=True)
        f.text(x0 + 8, yy + 18, sk["use"], "s", "start", px=True)
    yb = y0 + 32 + 44 * len(SKEWERS) + 10
    f.text(x0, yb, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개. 두꺼운 것: 없음.", "t", "start", px=True)
    f.text(x0, yb + 22, "더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yb + 44, f"모두 256 mm 출력판 안에 들어가요(가장 긴 틀 {2 * LUG_X1:.0f} mm).", "s", "start", px=True)
    f.h = max(yb + 70, y2 + s2 * HO + 60)
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    phi = POSE
    s = frame_shift(ROT_FIG)
    bs = base2d()
    fr = frame2d(s)
    rg2 = rings2d()
    wp = wiper2d(phi)
    ring_g = ring2d(*AX)
    hx, hy = handle_pos(phi)
    hand = circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy)
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    g_title = "안내 꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    allsk = [AX_H] + list(FIX_H)
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요({H_SK} mm 1개, {AX_SK} mm 1개, {FIX_SK} mm 2개). 무대를 뒤로 눕혀요.", text=[(0.0, 90.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침틀을 대고 {AX_SK} mm 꼬치를 굴대 가운데로 {AX_H} 에 꼭 끼워요.", new=[bs], sk=[AX_H],
             stack=base_stack + [("받침틀", PT, "new"), ("굴대", BOSS_TIP - PT, "new")], stack_title=st_title),
        dict(cap="틀을 받침틀 위에 놓아요. 턱은 오른쪽 위와 왼쪽 아래, 귀의 긴 홈은 받침틀 끝 구멍 위예요.", new=[fr], old=[bs], sk_old=[AX_H]),
        dict(cap=f"{FIX_SK} mm 안내 꼬치 둘을 긴 홈과 받침틀로 {FIX_H[0]}·{FIX_H[1]} 에 꼭 끼워요.", old=[bs, fr], sk=list(FIX_H), sk_old=[AX_H],
             stack=base_stack + [("받침틀", PT, "old"), ("", FD0 - PT, "gap"), ("틀 귀", FT, "old")], stack_title=g_title),
        dict(cap="얇은 고리 둘을 안내 꼬치에 끼워 틀 귀 앞에 대요.", new=[rg2], old=[bs, fr], sk_old=allsk,
             stack=base_stack + [("받침틀", PT, "old"), ("", FD0 - PT, "gap"), ("틀 귀", FT, "old"), ("", 0.3, "gap"), ("고리", RING_T, "ring")], stack_title=g_title),
        dict(cap="날개를 굴대에 끼워요. 팔 셋은 틀 창 안으로 들어가요.", new=[wp], old=[bs, fr, rg2], sk_old=allsk,
             stack=base_stack + [("받침틀 판", PT, "old"), ("", HB - PT, "gap"), ("날개(굴대를 감싸요)", WF - HB, "new")], stack_title=st_title),
        dict(cap="남은 얇은 고리를 축 꼬치에 끼워 날개 앞에 대요.", new=[ring_g], old=[bs, fr, rg2, wp], sk_old=allsk,
             stack=base_stack + [("받침틀 판", PT, "old"), ("", HB - PT, "gap"), ("날개", WF - HB, "old"), ("", 0.3, "gap"), ("고리", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"{H_SK} mm 손잡이 꼬치를 날개 구멍에 꽂아요.", new=[hand], old=[bs, fr, rg2, wp, ring_g], sk_old=allsk),
        dict(cap="무대를 세우고 손잡이를 시계 방향(굽은 화살표)으로만 돌려요. 틀이 오른쪽, 왼쪽으로 오가다 쉬어요. 거꾸로 돌리면 걸려 멈춰요.",
             old=[bs, fr, rg2, wp, ring_g, hand], sk_old=allsk,
             spin=[(AX[0], AX[1], 34.0, 150, 30)], text=[(AX[0], AX[1] + 45.5, "시계 방향만")],
             arrows=[(8, AX[1] - 46.5, 36, AX[1] - 46.5), (-8, AX[1] - 46.5, -36, AX[1] - 46.5)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(3, 13), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 그림은 무대를 세운 모습으로 그렸어요."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    phi = POSE
    s = frame_shift(ROT_FIG)
    S = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-30, el=18, zoom=1.12),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[dict(kind="print", file="128-base.stl", solid=base_solid()), dict(kind="skewer", len=AX_SK, at=AX_H, solid=axis_skewer())]),
            dict(text=S[2], add=[dict(kind="print", file="128-frame.stl", solid=frame_solid(s))]),
            dict(text=S[3], add=[dict(kind="skewer", len=FIX_SK, at=h, solid=s_) for h, s_ in zip(FIX_H, fix_skewers())]),
            dict(text=S[4], add=[dict(kind="ring", t=2, solid=r_) for r_ in guide_rings()]),
            dict(text=S[5], add=[dict(kind="print", file="128-wiper.stl", solid=wiper_solid(phi))]),
            dict(text=S[6], add=[dict(kind="ring", t=2, solid=axis_ring())]),
            dict(text=S[7], add=[dict(kind="skewer", len=H_SK, solid=handle_solid(phi))]),
            dict(text=S[8], add=[]),
        ])
