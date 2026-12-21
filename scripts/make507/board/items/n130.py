# 130 쇠판 자르는 가위(구멍판 방식) — 편심 캠이 돌아 위 날(지레)의 긴 팔 끝을 들어 올리면 짧은 쪽 날이 내려와 아래 날 앞을 스쳐 지나고,
# 캠이 지나가면 긴 팔 무게로 다시 벌어져요. 책의 「쇠판 자르는 가위」 그림과 같은 원리·같은 부품(편심 캠, 긴 팔과 날이 한 몸인 위 날, 받침 기둥과 한 몸인 아래 날)이에요.
# 3D 모델 src/mm507/models/m130.ts, 키트 src/mm507/kit/k128.ts(K130·shear130·upperOutline130·lowerOutline130), 설계표 docs/mm507-sheets/130.md.
# 좌표(mm): x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0). 길이는 모델 × 60(= 모델 × 50 mm × 1.2).
#
# 원본과 같은 것: 편심 캠(둥근 원판 반지름 0.364, 축이 중심에서 0.232 벗어남 → 편심량 : 반지름 = 0.637), 긴 팔 : 날 = 1.7 : 1(핀에서 긴 팔 끝 2.27, 핀에서 날 끝 1.3),
#   캠이 긴 팔 밑면을 밑에서 받쳐 올림, 캠이 지나가면 긴 팔 무게로 내려앉아 날이 벌어짐(스프링·고무줄 없음), 위 날이 아래 날 앞(앞뒤 다른 판)을 스쳐 지나감,
#   아래 날은 받침 기둥과 한 몸으로 고정, 캠은 시계 방향.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 모델 길이를 1.2배로 키움(모델 50 mm 가 아니라 60 mm 당 1 단위): 캠 한쪽 살이 지름 11 mm 굴대를 감싸 2 mm 이상 남게 하려고요.
#   · 받침(상자)·받침 핀·캠 축을 줄여, 받침 한 장(아래 날 + 기둥 + 두 굴대)으로 합침. 위 날과 캠은 이 굴대 둘레를 돌고, 꼬치는 굴대 속을 지나 앞 고리를 받쳐요.
#   · 날은 뭉툭하게(앞뒤 판 두께 7·12 mm 의 납작한 날, 모서리 둥글게): 실제로는 종이도 못 잘라요. 두 날이 5 mm 떨어져 엇갈려 지나가는 것만 보여요.
#   · 받침 핀 N9, 캠 축은 받침 핀에서 모델 거리 그대로(구멍 격자 밖): 두 굴대가 받침과 한 몸이라 축 자리는 자유예요.
#     그래서 캠 꼬치는 뒤판 구멍에 넣지 않고 받침 판까지만 꽂고(앞 고리를 받침), 받침은 받침 핀 꼬치 + 짧은 고정 꼬치(G7) 둘로 뒤판에 붙여요.
#     → 도는 각 15.8도, 날 벌어진 각 16.5 ~ 0.7도, 긴 팔 : 날 = 2.27 : 1.3 모두 모델 그대로.
#   · 무대에서 모델보다 19 mm 높게(N9): 캠이 가장 낮게 내려와도 바닥판과 30 mm 넘게 떨어져 손가락이 끼지 않게.
#   · 긴 팔 밑면의 앞쪽 절반은 1.2 mm 들어 올림(캠은 뒤쪽 6 mm 에만 닿음): 캠 굴대·받침 굴대의 굽힘 팔을 짧게.
#   · 캠에 손잡이 꼬치 구멍(모델에 없던 보충)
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

NO = 130
NAME = "쇠판 자르는 가위"
MODEL = "m130"

# ═════════════════ 모델 값 → 치수(모델 × 60) ═════════════════
SC = 1.2
U = K.UNIT * SC                    # 모델 1 단위 = 60 mm
CAM_R = 0.364 * U                  # 편심 원판 반지름 21.84
CAM_E = 0.232 * U                  # 편심량 13.92
ARM_END = 2.27 * U                 # 핀에서 긴 팔 끝 136.2
BLADE_END = 1.3 * U                # 핀에서 날 끝 78
MODEL_P = (0.46 * 50, 1.62 * 50)   # 모델의 받침 핀 (23, 81)
MODEL_S = (-1.3 * 50, 1.214 * 50)  # 모델의 캠 축 (-65, 60.7)

P_H, F_H = "N9", "G7"              # 받침 핀(위 날 꼬치), 받침 고정 꼬치
PX, PY = K.hole(P_H)               # (30, 100)
FX, FY = K.hole(F_H)               # (-40, 80)
SR = ((MODEL_S[0] - MODEL_P[0]) * SC, (MODEL_S[1] - MODEL_P[1]) * SC)   # 캠 축의 핀 기준 자리 = 모델 그대로 (-105.6, -24.36)
SX, SY = PX + SR[0], PY + SR[1]    # (-75.6, 75.64): 구멍 격자 밖(캠 꼬치는 받침에만 꽂음)
H_UP = -(SR[1] + CAM_R - CAM_E)    # 긴 팔 밑면이 핀 아래 16.44 (캠이 가장 낮을 때 캠 꼭대기에 닿음, 모델 0.274 × 60)

# ── 축·구멍 ──
DP = 14.4                          # 위 날 받침 굴대 지름(받침과 한 몸)
DC = 11.2                          # 캠 굴대 지름(캠의 얇은 쪽 살 2 mm 때문에 더 못 키움)
CLR = 0.2                          # 도는 구멍과 굴대의 틈(한쪽)
BORE_P = DP + 2 * CLR              # 위 날 구멍
BORE_C = DC + 2 * CLR
PLAY_TEST = 0.3                    # 놀음 검사: 실제 최대 놀음(틈 한쪽 0.2)의 1.5배
LIP_HOLE = K.SKEWER_D + 1.0        # 막음 구멍(꼬치에 힘이 안 가게 헐겁게)
RING_T = 2.0

# ── 앞뒤 쌓기(d) ──
PT = 7.0                           # 받침 판 두께(아래 날 두께)
COL_H = 5.0                        # 굴대 뿌리 턱 높이: 위 날은 이 턱 위에 앉아요(아래 날과 5 mm 떨어짐)
D_UP0 = PT + COL_H                 # 위 날 뒷면 12
UP_T = 12.0                        # 위 날 두께
D_UP1 = D_UP0 + UP_T               # 위 날 앞면 24
CAP_T = 2.0                        # 위 날 앞 막음
BORE_LEN = UP_T - CAP_T            # 굴대가 위 날 구멍을 받치는 길이 10
COL_RP, COL_RC = 10.0, 6.8         # 굴대 뿌리 턱 반지름(받침 핀 쪽, 캠 쪽: 긴 팔 밑면이 캠 굴대 턱 위를 1 mm 넘게 띄워 지나가게)
D_STEP = D_UP0 + 6.5               # 긴 팔 밑면 계단: 이보다 앞쪽은 1.2 mm 들어 올려 캠에 안 닿음
STEP_H = 1.2
X_STEP = -70.0                     # 계단은 핀에서 왼쪽 70 mm 보다 먼 곳(캠이 닿는 곳)에만
D_CAM0 = D_UP0 + 0.5               # 캠 뒷면 12.5
D_CAMF = 34.7                      # 캠 앞면
LIP_T = 2.0
CAM_T = D_CAMF - D_CAM0
P_TIP = D_UP1 - CAP_T - 0.3        # 받침 굴대 끝 21.7(막음 뒷면보다 0.3 낮음)
C_TIP = D_CAMF - LIP_T - 0.3       # 캠 굴대 끝 32.4
P_RING0 = D_UP1 + 0.3              # 위 날 앞 고리
C_RING0 = D_CAMF + 0.3             # 캠 앞 고리

# ── 날 ──
EDGE_R = 2.0                       # 날 모서리 둥글림
OPEN_REF = 16.5                    # 모델 날 벌어진 각(도)
CLOSED_DEG = 0.7                   # 모델 닫힌 각(도)

# ── 손잡이 ──
HR = 26.0                          # 손잡이 꼬치가 캠 축에서 떨어진 거리(캠 원판 중심 쪽)
H_SK = 30
H_D0 = 26.7                        # 손잡이 꼬치 뒤끝(캠 앞면 34.7 에서 8 mm 물림)
HANDLE_TIP = H_D0 + H_SK           # 56.7
HPAD_R = K.FIT_D / 2 + 2.6
RIM_W = 4.0
FINGER_D, FINGER_LEN = 16.0, 15.0
HAND_N = 10.0

# ── 꼬치 ──
SK_BACK = K.BOARD_T + 2.0
P_SK = 40                          # 위 날 받침 꼬치(뒤판 뒤 2 mm ~ 앞끝 32, 고리 앞 5.7 mm)
S_SK = 45                          # 캠 꼬치(받침 판 뒷면 = 뒤판 앞면에 닿는 곳 0 ~ 앞끝 45, 뒤판 구멍에는 안 들어감)
F_SK = 15                          # 받침 고정 꼬치(뒤판 뒤 2 mm ~ 받침 판 앞면 7)
SKEWERS = [
    dict(len=H_SK, count=1, use="손잡이(캠 앞면의 구멍에 꽂아요)", at=[]),
    dict(len=S_SK, count=1, use="캠 꼬치(캠 굴대 속을 지나 뒤판 앞면에 닿고, 앞 고리를 받쳐요)", at=[], where="캠 굴대 속(뒤판 구멍에는 안 들어가요)"),
    dict(len=P_SK, count=1, use="위 날 꼬치(받침 굴대 속을 지나 뒤판 구멍에 꽂고, 앞 고리를 받쳐요)", at=[P_H]),
    dict(len=F_SK, count=1, use="받침 고정 꼬치(받침 판 구멍으로 뒤판 구멍에 꽂아요)", at=[F_H]),
]
RINGS = {2: 2, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
E_BAMBOO, E_PLA = 15000.0, 2000.0
SK_LIMIT = 35.0
RHO_PLA, FILL = 1.24e-3, 0.35      # 출력물 밀도(g/mm3)와 채움 비율(겉 벽 + 채움 20퍼센트를 넉넉히 줄여 잡음)
G_N = 9.81e-3                      # g(N/g)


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


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _rnd(g, r=EDGE_R):
    """모서리를 둥글게(볼록한 모서리는 반지름 r, 오목한 모서리도 r)"""
    return g.buffer(-r, 24).buffer(2 * r, 24).buffer(-r, 24)


# ═════════════════ 위 날(지레): 원점 = 받침 핀 P ═════════════════
def _edge_pt(x, deg):
    return (x, x * math.tan(math.radians(deg)))


@lru_cache(None)
def gamma_closed_deg():
    """캠이 가장 높을 때(원판 중심이 축 위) 위 날이 도는 각(도, 음수) — 원본 식 leverAngle130 과 같음"""
    lo = 0.0
    for k in range(0, 7200):
        lo = min(lo, math.degrees(lever_angle(math.radians(-90.0 - k * 0.05))))
    return lo


def lever_angle(psi, sx=None, sy=None):
    """캠 중심 방향각 psi(라디안) → 위 날의 각(라디안): 긴 팔 밑면이 원판에 접함(원본 leverAngle130 과 같은 식)"""
    sx = SR[0] if sx is None else sx
    sy = SR[1] if sy is None else sy
    dx = sx + CAM_E * math.cos(psi)
    dy = sy + CAM_E * math.sin(psi)
    g = math.atan2(dy, dx) - math.pi - math.asin((H_UP + CAM_R) / math.hypot(dx, dy))
    return math.atan2(math.sin(g), math.cos(g))


OPEN_DEG = CLOSED_DEG - gamma_closed_deg()          # 벌어진 각(도): 가장 닫혔을 때 0.7도가 되게


def upper_plan():
    """위 날의 평면(핀 구멍은 따로 뚫음). 긴 팔 + 날이 한 몸. 밑면은 y = −H_UP 의 곧은 선"""
    b = OPEN_DEG
    hub = circ(H_UP, 96)
    ex = BLADE_END
    ey = _edge_pt(ex, b)[1]
    top = [(ex, ey + 6.0), (ex - 3.0, ey + 10.0), (ex - 9.0, ey + 13.2), (ex - 20.0, ey + 16.0), (35.0, 37.0), (8.0, 33.0), (-4.0, 29.0), (-10.0, 21.0),
           (-16.0, 16.0), (-26.0, 15.5), (-50.0, 14.0), (-85.0, 13.0), (-115.0, 11.0), (-ARM_END, -H_UP + 26.0)]
    body = Polygon([(-ARM_END, -H_UP), (0.0, -H_UP), (12.0 * math.cos(math.radians(b)), 12.0 * math.sin(math.radians(b))), (ex, ey)] + top)
    return _rnd(unary_union([body, hub]).buffer(0))


def upper_window():
    """날 쪽 속을 비우는 창(가장자리 살 5 mm 이상)"""
    b = math.radians(OPEN_DEG)
    pts = [(24.0, 24.0 * math.tan(b) + 9.0), (60.0, 60.0 * math.tan(b) + 9.0), (60.0, 31.0), (24.0, 26.0)]
    return _rnd(Polygon(pts), 2.5)


@lru_cache(None)
def upper_local():
    """위 날 입체(핀 P 가 원점, d 는 조립 그대로)"""
    plan = upper_plan().difference(upper_window())
    m = K.prism(plan, D_UP0, D_UP1)
    m = m - K.prism(circ(BORE_P / 2, 96), D_UP0 - 1.0, D_UP1 - CAP_T)
    m = m - K.prism(circ(LIP_HOLE / 2, 64), D_UP1 - CAP_T - 0.5, D_UP1 + 1.0)
    m = m - K.prism(box(-ARM_END - 5.0, -H_UP - 5.0, X_STEP, -H_UP + STEP_H), D_STEP, D_UP1 + 1.0)   # 긴 팔 밑면 앞쪽 계단
    return m


def upper_solid(g_deg, dx=0.0, dy=0.0, dd=0.0):
    return upper_local().rotate((0, 0, g_deg)).translate((PX + dx, PY + dy, dd))


def upper_print():
    """앞면(막음 쪽)이 바닥: d 를 뒤집어 앉힘"""
    return upper_local().mirror((0, 0, 1)).translate((0.0, 0.0, D_UP1))


# ═════════════════ 받침(아래 날 + 기둥 + 굴대 둘, 한 몸): 뒷면 d = 0 이 출력판 ═════════════════
LOWER = [(-0.35, -0.74), (0.39, -0.74), (0.28, -0.64), (0.22, -0.52), (0.24, -0.4), (0.36, -0.3), (0.6, -0.24), (1.0, -0.19), (1.28, -0.06),
         (1.33, 0.0), (1.31, 0.04), (0.41, 0.09)]
LOWER_L = [(-0.244, -0.05), (-0.244, -0.6), (-0.27, -0.68)]


def lower_plan_rel():
    """아래 날 + 기둥의 평면(핀 P 가 원점, 모델 윤곽 × 60). 아래 날 선: 핀 위 5.4 ~ 2.4 mm 의 거의 수평한 선"""
    pts = [(x * U, y * U) for x, y in LOWER]
    arc = [(0.2 * U * math.cos(math.radians(a)), 0.2 * U * math.sin(math.radians(a))) for a in range(25, 155, 10)]
    pts += arc + [(x * U, y * U) for x, y in LOWER_L]
    return Polygon(pts).buffer(0)


def frame_plan():
    lw = affinity.translate(lower_plan_rel(), PX, PY)
    q = (PX - 6.0, PY - 24.0)
    strip = LineString([(SX, SY), q]).buffer(12.0, 32)
    pad = circ(15.0, 96, SX, SY)
    g = _rnd(unary_union([lw, strip, pad]), 2.0)
    return g.difference(unary_union([K.fit_hole(PX, PY), K.fit_hole(SX, SY), K.fit_hole(FX, FY)]))


def _shaft(x, y, dia, tip, col_r):
    tube = circ(dia / 2, 96, x, y).difference(K.fit_hole(x, y))
    col = circ(col_r, 96, x, y).difference(K.fit_hole(x, y))
    return K.prism(tube, PT - 0.01, tip) + K.prism(col, PT - 0.01, D_UP0)


@lru_cache(None)
def frame_solid():
    return K.prism(frame_plan(), 0.0, PT) + _shaft(PX, PY, DP, P_TIP, COL_RP) + _shaft(SX, SY, DC, C_TIP, COL_RC)


def frame_print():
    return frame_solid()


# ═════════════════ 편심 캠 + 손잡이 구멍(원점 = 축, 원판 중심이 로컬 +x) ═════════════════
def cam_outline():
    return circ(CAM_R, 360, CAM_E, 0.0)


def cam_pockets():
    """뒤에서 파낸 창(가장자리 살 4, 축 통 살 2.4, 바퀴살 셋 폭 4, 손잡이 구멍 둘레를 남김). 40 제곱 mm 미만 조각은 메움"""
    inner = cam_outline().buffer(-RIM_W, 64)
    spokes = [affinity.rotate(box(0.0, -2.0, 60.0, 2.0), a, origin=(0, 0)) for a in (60.0, 180.0, 300.0)]
    keep = unary_union([circ(BORE_C / 2 + 2.4, 96), circ(HPAD_R, 64, HR, 0.0)] + spokes)
    win = inner.difference(keep)
    return unary_union([g for g in _slices(win) if g.area >= 40.0])


POCKET_TOP = D_CAMF - 5.0


@lru_cache(None)
def cam_local():
    body = K.prism(cam_outline().difference(circ(BORE_C / 2, 96)), D_CAM0, D_CAMF - LIP_T)
    lip = K.prism(cam_outline().difference(circ(LIP_HOLE / 2, 64)), D_CAMF - LIP_T - 0.01, D_CAMF)
    m = body + lip
    m = m - K.prism(cam_pockets(), D_CAM0 - 1.0, POCKET_TOP)
    m = m - K.prism(K.fit_hole(HR, 0.0), H_D0, D_CAMF + 1.0)
    return m


def cam_solid(psi_deg, ox=0.0, oy=0.0, dd=0.0):
    return cam_local().rotate((0, 0, psi_deg)).translate((SX + ox, SY + oy, dd))


def cam_print():
    """앞면(막음 쪽)이 바닥, 뒤가 위로 열린 창(받침 없음)"""
    return cam_local().mirror((0, 0, 1)).translate((0.0, 0.0, D_CAMF))


def handle_local():
    return _sk(HR, 0.0, H_D0, HANDLE_TIP)


def handle_solid(psi_deg, ox=0.0, oy=0.0):
    return handle_local().rotate((0, 0, psi_deg)).translate((SX + ox, SY + oy, 0.0))


def handle_pos(psi_deg):
    t = math.radians(psi_deg)
    return (SX + HR * math.cos(t), SY + HR * math.sin(t))


PARTS = [
    dict(file="130-frame.stl", label="받침(아래 날 + 기둥 + 굴대 둘, 한 몸)", count=1, make=frame_print,
         pose="뒤판에 닿는 평평한 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="130-upper.stl", label="위 날(긴 팔 + 날, 한 몸)", count=1, make=upper_print,
         pose="앞면(꼬치 구멍 있는 쪽)을 바닥에 놓고 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="130-cam.stl", label="편심 캠(손잡이 구멍 있는 두꺼운 원판, 한 몸(한 덩어리))", count=1, make=cam_print,
         pose="앞면(작은 구멍 있는 쪽)을 바닥에 놓고, 뒤가 열린 창이 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
]


# ═════════════════ 무대·꼬치·고리(조립 좌표) ═════════════════
def p_skewer():
    return _sk(PX, PY, -SK_BACK, P_SK - SK_BACK)


def s_skewer():
    return _sk(SX, SY, 0.0, S_SK)


def f_skewer():
    return _sk(FX, FY, -SK_BACK, F_SK - SK_BACK)


def p_ring():
    return _ring(PX, PY, P_RING0)


def s_ring():
    return _ring(SX, SY, C_RING0)


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    return {"뒤판": board_slab(), "바닥판": base_slab(), "받침": frame_solid(), "위 날 꼬치": p_skewer(), "캠 꼬치": s_skewer(),
            "고정 꼬치": f_skewer(), "위 날 고리": p_ring(), "캠 고리": s_ring()}



# ═════════════════ 움직임: 캠 방향각 psi → 위 날 각 gamma ═════════════════
def theta_psi(theta):
    """구동 누적각(원본 shear130 과 같음, theta = 1.6 에서 캠 중심이 축 바로 아래, 시계 방향으로 감)"""
    return -math.pi / 2 - (theta - 1.6)


def gamma_deg(psi_deg, ox=0.0, oy=0.0, px=0.0, py=0.0):
    """위 날의 각(도). ox, oy = 캠이 굴대 위에서 옮겨진 양, px, py = 위 날이 받침 굴대 위에서 옮겨진 양(날은 제 무게로 아래쪽에 앉음)"""
    sx, sy = SR[0] + ox - px, SR[1] + oy - py
    return math.degrees(lever_angle(math.radians(psi_deg), sx, sy))


def contact(psi_deg, ox=0.0, oy=0.0):
    """캠이 위 날 밑면에 닿는 곳. 핀 기준 좌표, 위 날 각, 밑면 방향 t, 밑면에서 위로 향한 법선 n, 닿는 점 Q"""
    g = math.radians(gamma_deg(psi_deg, ox, oy))
    psi = math.radians(psi_deg)
    c = np.array([SR[0] + ox + CAM_E * math.cos(psi), SR[1] + oy + CAM_E * math.sin(psi)])
    n = np.array([-math.sin(g), math.cos(g)])
    t = np.array([math.cos(g), math.sin(g)])
    return g, t, n, c + CAM_R * n


def psi_of(k, step=0.5, direction=-1):
    """-90도(가장 낮음)에서 시작해 시계 방향(direction -1)으로 k 걸음"""
    return -90.0 + direction * step * k


@lru_cache(None)
def stroke_table(step=0.5):
    return [(psi_of(k, step), gamma_deg(psi_of(k, step))) for k in range(int(360 / step) + 1)]


def blade_deg(psi_deg):
    return OPEN_DEG + gamma_deg(psi_deg)


# ═════════════════ 실제 단면으로 재는 움직임(원본 식 확인) ═════════════════
@lru_cache(None)
def cam_section():
    """만든 캠 입체를 위 날과 맞닿는 높이에서 자른 바깥 윤곽(축 기준)"""
    sl = K.D.man_slice(cam_local(), D_UP0 + 3.0)
    g = max(_slices(sl), key=lambda p: p.area)
    return Polygon(g.exterior)


@lru_cache(None)
def upper_section():
    sl = K.D.man_slice(upper_local(), D_UP0 + 3.0)
    g = max(_slices(sl), key=lambda p: p.area)
    return Polygon(g.exterior)


def gamma_real(psi_deg, ox=0.0, oy=0.0, px=0.0, py=0.0):
    """만든 두 입체의 단면으로 잰 위 날 각(도): 위 날을 핀 둘레로 돌려 캠에 닿지 않는 가장 큰 각(제 무게로 내려앉음)"""
    cam = affinity.translate(affinity.rotate(cam_section(), psi_deg, origin=(0, 0)), SX + ox, SY + oy)
    up = upper_section()
    lo, hi = -30.0, 5.0
    for _ in range(40):
        mid = (lo + hi) / 2
        u = affinity.translate(affinity.rotate(up, mid, origin=(0, 0)), PX + px, PY + py)
        if u.intersects(cam):
            hi = mid
        else:
            lo = mid
    return lo


# ═════════════════ 무게·무게 중심·돌림 관성 ═════════════════
@lru_cache(None)
def upper_mass():
    """위 날의 질량(g), 무게 중심(핀 기준 x, y), 핀 둘레 관성 모멘트(g mm2). 만든 입체를 두께 가운데에서 자른 단면 넓이 × 두께 × 밀도 × 채움 비율"""
    sl = K.D.man_slice(upper_local(), D_UP0 + BORE_LEN / 2)
    xs = np.arange(-140.0, 85.0, 0.5)
    ys = np.arange(-15.0, 40.0, 0.5)
    pts = np.array([(x, y) for x in xs for y in ys])
    import shapely
    inside = shapely.contains_xy(sl, pts[:, 0], pts[:, 1])
    q = pts[inside]
    da = 0.25
    area = len(q) * da
    m = area * UP_T * RHO_PLA * FILL
    xg, yg = float(q[:, 0].mean()), float(q[:, 1].mean())
    inertia = float((q[:, 0] ** 2 + q[:, 1] ** 2).sum() * da * UP_T * RHO_PLA * FILL)
    return m, xg, yg, inertia


def weight_torque(g_deg, fill_scale=1.0):
    """위 날 무게가 핀 둘레로 날을 벌리는 돌림힘(g mm2 / s2, 양수 = 반시계 = 벌어지는 쪽). g_deg 만큼 돌아 있을 때"""
    m, xg, yg, _ = upper_mass()
    g = math.radians(g_deg)
    x = xg * math.cos(g) - yg * math.sin(g)
    return -m * fill_scale * 9810.0 * x



# ═════════════════ 힘: 안 잠김, 억지로 돌릴 때 캠이 미는 힘, 무게로 되돌아옴 ═════════════════
R_PIN = DP / 2                     # 위 날이 굴대 위에서 도는 반지름(마찰 돌림힘의 팔)
R_CAMSH = DC / 2


def cross(a, b):
    return float(a[0] * b[1] - a[1] * b[0])


def drive_ratio(psi_deg, mu, sg, ox=0.0, oy=0.0):
    """캠이 위 날을 밀어 올릴 때(위 날 돌림힘 음수 방향): 캠 힘(법선 1 + 접선 mu, 방향 sg)이 핀 둘레로 만드는 돌림힘 ÷ 핀 마찰 돌림힘.
    1 이하이면 아무리 세게 밀어도 안 돌아감(잠김). 핀 반력은 캠 힘과 같고 마찰 원 반지름 = mu × 굴대 반지름"""
    g, t, n, q = contact(psi_deg, ox, oy)
    f = n + sg * mu * t
    tau = cross(q, f)
    return -tau / (mu * R_PIN * math.hypot(1.0, mu)), tau


def lock_ratio(mu, step=3.0):
    """한 바퀴를 step 도마다(앞으로·거꾸로 모두, 접선 힘 방향 두 가지) 잼: 위 날이 올라가야 하는 자리(캠이 위 날을 밀어 올리는 구간)마다
    돌림힘 ÷ 핀 마찰 돌림힘 중 가장 작은 값과 그 자리"""
    best, at = 1e9, None
    for k in range(int(360.0 / step)):
        psi = -90.0 - step * k
        for d_ in (-1, 1):
            if abs(math.degrees(lever_angle(math.radians(psi + 0.2 * d_))) - math.degrees(lever_angle(math.radians(psi - 0.2 * d_)))) < 1e-9:
                continue
            for sg in (1, -1):
                r, _ = drive_ratio(psi, mu, sg)
                if r < best:
                    best, at = r, (psi, sg)
    return best, at


def lock_mu(step=3.0):
    """위 날이 잠기기 시작하는 마찰 계수(캠 면·핀 모두 같은 계수): 한 바퀴 어디선가 돌림힘이 핀 마찰과 같아지는 값"""
    lo, hi = 0.05, 20.0
    if lock_ratio(hi, step)[0] > 1.0:
        return hi, None
    for _ in range(30):
        mid = (lo + hi) / 2
        if lock_ratio(mid, step)[0] > 1.0:
            lo = mid
        else:
            hi = mid
    return lo, lock_ratio(lo, step)[1]


def pressure_angle(psi_deg):
    """위 날 위의 닿는 점이 움직이는 방향과 캠이 미는 법선(밑면에 수직) 사이의 각(도)"""
    g, t, n, q = contact(psi_deg)
    v = np.array([-q[1], q[0]])
    v = v / np.hypot(*v)
    return math.degrees(math.acos(min(1.0, abs(float(np.dot(v, n))))))


def hand_torque():
    return HAND_N * HR


def force_held(mu):
    """위 날을 꽉 잡아 못 움직이게 한 채 손잡이를 손 10 뉴턴으로 돌릴 때(앞으로도 거꾸로도, 위 날이 조금이라도 움직이는 모든 자리, 0.5도마다) 캠이 위 날을 미는 가장 큰 힘.
    손 돌림힘 = 힘 × (캠 축에서 본 법선의 팔 + 접선 힘 계수 × 접선의 팔)"""
    T = hand_torque()
    best = (0.0, None)
    for k in range(720):
        psi = -90.0 - 0.5 * k
        if abs(gamma_deg(psi + 0.25) - gamma_deg(psi - 0.25)) < 1e-6:
            continue
        g, t, n, q = contact(psi)
        qs = np.array([q[0] - SR[0], q[1] - SR[1]])
        lever = abs(cross(qs, n)) + mu * abs(cross(qs, t))
        N = T / lever
        if N > best[0]:
            best = (N, (psi, float(np.hypot(*qs)), pressure_angle(psi)))
    return best


def follow_speed(mu_pin=0.77, margin=0.5):
    """위 날이 캠을 따라 내려오는 가장 빠른 손 돌리는 빠르기(1초에 몇 바퀴). 닿음을 잃지 않는 조건: 캠 면이 위 날에 요구하는 반시계 각가속도가
    (무게 돌림힘 − 핀 마찰)/관성 의 margin 배를 넘지 않을 것"""
    m, xg, yg, inertia = upper_mass()
    best = 1e9
    for k in range(720):
        psi = -90.0 + 0.5 * k
        h = math.radians(0.5)
        g0, g1, g2 = (math.radians(gamma_deg(psi + dk * 0.5)) for dk in (-1, 0, 1))
        acc = (g2 - 2 * g1 + g0) / h ** 2           # 캠 각 1 라디안 제곱당 위 날 각가속도(라디안)
        if acc <= 1e-9:
            continue
        tg = weight_torque(math.degrees(g1)) - mu_pin * m * 9810.0 * R_PIN
        avail = margin * tg / inertia
        w = math.sqrt(max(avail, 0.0) / acc)
        best = min(best, w)
    return best / (2 * math.pi)



def lift_loss(rps, mu_pin=0.77, margin=0.5):
    """손으로 1초에 rps 바퀴 돌릴 때(무대를 세움) 위 날이 캠에서 뜨는 자리 수: 캠 면이 위 날에 요구하는 반시계 각가속도가 (무게 돌림힘 − 핀 마찰)/관성 의 margin 배를 넘는 자리"""
    m, xg, yg, inertia = upper_mass()
    w = 2 * math.pi * rps
    cnt = 0
    h = math.radians(0.5)
    for k in range(720):
        psi = -90.0 - 0.5 * k
        g0, g1, g2 = (math.radians(gamma_deg(psi + dk * 0.5)) for dk in (-1, 0, 1))
        acc = (g2 - 2 * g1 + g0) / h ** 2 * w * w
        tg = weight_torque(math.degrees(g1)) - mu_pin * m * 9810.0 * R_PIN
        if acc > margin * tg / inertia:
            cnt += 1
    return cnt


def lying_idle():
    """무대를 눕혀 위 날 무게가 없을 때: 캠을 앞으로 두 바퀴 돌리면 위 날은 캠이 밀어 올릴 때만 움직이고 내려오지 않음. 두 번째 바퀴에서 위 날 각이 캠 면과 달라 캠이 헛도는 각(도)"""
    gl = 0.0
    idle = 0.0
    for k in range(0, 1441):
        psi = -90.0 - 0.5 * k
        gc = gamma_deg(psi)
        if gc < gl:
            gl = gc
        if k > 720 and gl < gc - 1e-9:
            idle += 0.5
    return idle


# ═════════════════ 응력·출력 도구 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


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
            u = sl.difference(prev.buffer(tol))
            u = u.buffer(-0.05)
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


def side_sec(m, x0):
    """x = x0 에서 세로로 자른 모습: 가로 = 앞뒤 d(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.translate((-x0, 0.0, 0.0)).rotate((0.0, 90.0, 0.0)), 0.0)


def lower_blade_solid():
    return frame_solid() ^ _box3(PX + 14.0, 400.0, -50.0, 400.0, -5.0, 80.0)


def _wa(w):
    ch = w[-1]
    return w + ("과" if 0xAC00 <= ord(ch) <= 0xD7A3 and (ord(ch) - 0xAC00) % 28 else "와")


def _tilt_pose(m, ax_deg, th_deg):
    """위 날을 굴대 위에서 기울인 자세: 뒷면 가운데(핀, d = 위 날 뒷면)를 지나고 xy 평면에서 ax_deg 방향인 축 둘레로 th_deg 만큼 기울이고,
    뒷면이 굴대 뿌리 턱을 파고들지 않게 턱 반지름 × sin 만큼 앞으로, 구멍이 굴대에서 한쪽으로 쏠리게(앞 끝이 옮겨진 양의 절반) 옮김"""
    t = m.translate((-PX, -PY, -D_UP0)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    p = np.array([0.0, 0.0, BORE_LEN])
    a = math.radians(-ax_deg)
    q = np.array([p[0] * math.cos(a) - p[1] * math.sin(a), p[0] * math.sin(a) + p[1] * math.cos(a), p[2]])
    th = math.radians(th_deg)
    q = np.array([q[0], q[1] * math.cos(th) - q[2] * math.sin(th), q[1] * math.sin(th) + q[2] * math.cos(th)])
    a = math.radians(ax_deg)
    q = np.array([q[0] * math.cos(a) - q[1] * math.sin(a), q[0] * math.sin(a) + q[1] * math.cos(a), q[2]])
    dd = COL_RP * math.sin(math.radians(abs(th_deg))) + 0.02
    return t.translate((PX - q[0] / 2, PY - q[1] / 2, D_UP0 + dd))


def _reseat(tu, cam_m):
    """기운 위 날이 캠에 얹히도록 핀 둘레로 조금 들어 올림(제 무게로 내려앉는 자세). 들어 올린 각(도)과 입체를 돌려줌"""
    for k in range(0, 41):
        dg = 0.02 * k
        t = tu.translate((-PX, -PY, 0)).rotate((0, 0, -dg)).translate((PX, PY, 0))
        if _vol(t, cam_m) < 0.002:
            return dg, t
    return 0.8, t


THETA_BORE = math.degrees(math.atan2(BORE_P - DP, BORE_LEN))     # 구멍 틈 ÷ 받침 길이 = 2.29도


def _dyn(psi, ox=0.0, oy=0.0, px=0.0, py=0.0):
    """한 자세의 움직이는 부품들(조립 좌표): 위 날은 제 무게로 캠에 얹힌 각"""
    g = gamma_deg(psi, ox, oy, px, py)
    return {"위 날": upper_solid(g, px, py), "캠": cam_solid(psi, ox, oy), "손잡이 꼬치": handle_solid(psi, ox, oy)}


def contact_centroid():
    return (max(D_CAM0, D_UP0) + min(D_CAMF, D_UP1)) / 2


def hand_d():
    return HANDLE_TIP - FINGER_LEN / 2


def _col_h(pl, x):
    """평면 pl 을 세로선 x 로 자른 조각들의 (아래, 위) 목록"""
    ln = LineString([(x, -200.0), (x, 300.0)]).intersection(pl)
    segs = []
    for g in _slices(ln):
        if g.length > 0:
            ys = [c[1] for c in g.coords]
            segs.append((min(ys), max(ys)))
    return segs


def section_w(pl, x, thick):
    """세로선 x 의 단면(두께 thick)을 가장 약한 방향(평면 안에서 굽힘)으로 굽힐 때의 단면계수"""
    segs = _col_h(pl, x)
    if not segs:
        return 0.0
    area = sum(b - a for a, b in segs)
    cy = sum((b - a) * (a + b) / 2 for a, b in segs) / area
    inertia = sum((b - a) ** 3 / 12.0 + (b - a) * ((a + b) / 2 - cy) ** 2 for a, b in segs) * thick
    c = max(max(b - cy for a, b in segs), max(cy - a for a, b in segs))
    return inertia / c


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    st0 = statics()
    fr = st0["받침"]
    PSI = [-90.0 - 5.0 * k for k in range(72)]

    # 1 자리
    names = [K.name_of(PX, PY), K.name_of(FX, FY)]
    mdl_rel = ((MODEL_S[0] - MODEL_P[0]) * SC, (MODEL_S[1] - MODEL_P[1]) * SC)
    off = math.hypot(SR[0] - mdl_rel[0], SR[1] - mdl_rel[1])
    fr_pl = frame_plan()
    fix_wall = fr_pl.exterior.distance(Point(FX, FY)) - K.FIT_D / 2
    rows.append(K.row(f"꼬치 자리: 위 날 꼬치 {P_H}·받침 고정 꼬치 {F_H} 가 뒤판 구멍 위, 캠 축은 받침 핀에서 모델 거리 그대로(굴대 둘이 받침과 한 몸이라 구멍에 안 묶임, 캠 꼬치는 뒤판 앞면에 닿기만 함)",
                      names == [P_H, F_H] and off < 1e-9 and fix_wall >= 2.0 and K.name_of(SX, SY) is None,
                      f"{names[0]}·{names[1]}. 받침 핀에서 캠 축까지 모델(1.2배) 가로 {mdl_rel[0]:.1f}·세로 {mdl_rel[1]:.2f}, 여기 {SR[0]:.1f}·{SR[1]:.2f}(차 {off:.2f} mm). "
                      f"고정 꼬치 구멍 둘레 받침 판 살 {fix_wall:.1f} mm, 고정 꼬치와 위 날 꼬치 사이 {math.hypot(FX - PX, FY - PY):.0f} mm(받침이 돌지 않게)"))

    # 2 원본 치수(만든 입체를 잘라 잼)
    cs = cam_section()
    pts = np.array(cs.exterior.coords)
    rad = np.hypot(pts[:, 0], pts[:, 1])
    up = upper_section()
    ub = up.bounds
    arm_len, blade_len = -ub[0], ub[2]
    e_over_r = (rad.max() - rad.min()) / 2 / ((rad.max() + rad.min()) / 2)
    ok2 = (abs(rad.max() - (CAM_R + CAM_E)) < 0.03 and abs(rad.min() - (CAM_R - CAM_E)) < 0.03 and abs(e_over_r - 0.232 / 0.364) < 0.001
           and abs(arm_len / blade_len - 2.27 / 1.3) < 0.02 and abs(CAM_R / (0.364 * 50) - 1.2) < 1e-9)
    rows.append(K.row("원본과 같은 모양·비: 편심 캠(반지름 : 편심량 = 0.364 : 0.232), 긴 팔 : 날 = 2.27 : 1.3(핀에서 팔 끝 대 핀에서 날 끝), 캠 둘레는 완전한 원(만든 입체를 잘라 잼)",
                      ok2, f"캠 축에서 가장자리까지 {rad.min():.2f}~{rad.max():.2f} mm(원판 반지름 {CAM_R:.2f}, 편심 {CAM_E:.2f}, 편심 : 반지름 {e_over_r:.3f}, 모델 0.637). "
                      f"핀에서 긴 팔 끝 {arm_len:.1f}, 날 끝 {blade_len:.1f} mm, 비는 {arm_len / blade_len:.3f} 대 1(모델 2.27 : 1.3 = {2.27 / 1.3:.3f} : 1)"))

    # 3 움직임 = 원본 식(실제 단면으로 잼)
    dev, dev_at = 0.0, 0
    for ps in PSI:
        d_ = abs(gamma_real(ps) - gamma_deg(ps))
        if d_ > dev:
            dev, dev_at = d_, ps
    gs = [gamma_deg(p) for p in np.arange(-90.0, -450.0 - 0.1, -0.5)]
    rng = max(gs) - min(gs)
    rows.append(K.row("위 날이 원본 식(키트 leverAngle130)대로 움직임: 캠을 5도마다 한 바퀴 돌리고, 만든 위 날 단면을 핀 둘레로 돌려 만든 캠 단면에 닿게 얹어 각을 잼(식과의 차)",
                      dev < 0.02 and abs(max(gs)) < 1e-6 and abs(rng + gamma_closed_deg()) < 0.05 and abs(rng - 15.8) < 0.05 and abs(OPEN_DEG - OPEN_REF) < 0.05 and abs(OPEN_DEG - rng - CLOSED_DEG) < 0.05,
                      f"식과 잰 값의 차 가장 큼 {dev:.4f}도(캠 {dev_at:.0f}도). 위 날 도는 각 {min(gs):.2f}~{max(gs):.2f}도(모델 15.8도). "
                      f"날 선의 각 {OPEN_DEG:.1f}도(벌어짐) ~ {OPEN_DEG + min(gs):.1f}도(닫힘), 모델 16.5도 ~ 0.7도"))

    # 4 한 바퀴에 한 번 닫히고 한 번 열림, 거꾸로·이어 돌려도 같음
    tab = [gamma_deg(-90.0 - 0.5 * k) for k in range(0, 3 * 720 + 1)]
    rev = sum(1 for a, b, c in zip(tab, tab[1:], tab[2:]) if (b - a) * (c - b) < -1e-12)
    drift = max(abs(tab[k] - tab[k + 720]) for k in range(0, 720))
    tab_r = [gamma_deg(-90.0 + 0.5 * k) for k in range(0, 721)]
    sym = max(abs(gamma_deg(-90.0 - 0.5 * k) - gamma_deg(-90.0 + 0.5 * k)) for k in range(0, 721))
    k_min = int(np.argmin(tab[:721]))
    rows.append(K.row("한 바퀴에 한 번 닫히고 한 번 열림(방향이 바뀌는 곳이 3바퀴에 5번: 닫힘 3번과 그 사이 열림 2번), 이어서 세 바퀴 돌려도 같은 각에서 같은 자리",
                      rev == 5 and drift < 1e-9,
                      f"세 바퀴에서 방향이 바뀐 곳 {rev}번, 바퀴마다 어긋남 {drift:.5f}도. 가장 닫히는 때는 캠이 가장 낮은 자리에서 {k_min * 0.5:.0f}도 돌았을 때(원판 가운데가 축 바로 위가 아니라 약간 비껴서 닫혀요)"))

    # 5 날: 엇갈림·앞뒤 틈·뭉툭함
    lw = lower_plan_rel()
    ys_up = [(-90.0 - 180.0, "닫힘"), (-90.0, "벌어짐")]
    cross_d, mouth = None, None
    for ps, nm in ys_up:
        g = math.radians(gamma_deg(ps))
        upl = affinity.rotate(upper_section(), math.degrees(g), origin=(0, 0))
        xs = 60.0
        bu = [a for a, b in _col_h(upl, xs)]
        tl = [b for a, b in _col_h(lw, xs)]
        if nm == "닫힘":
            cross_d = max(tl) - min(bu)
        else:
            mouth = min(bu) - max(tl)
    blade = lower_blade_solid()
    gap_min = min(_dist(upper_solid(gamma_deg(ps)), blade, 20.0) for ps in PSI[::4])
    edge_up, edge_lo = UP_T, PT
    cr = min(_dist(upper_solid(gamma_deg(ps)), fr, 20.0) for ps in PSI[::6])
    round_r = EDGE_R
    rows.append(K.row("날이 뭉툭하고 엇갈려 지나감: 닫혔을 때 위 날 선이 아래 날 선보다 아래로 내려가 엇갈리고(날 끝쪽), 두 날은 앞뒤로 5 mm 떨어져 한 번도 안 닿음(한 바퀴 18자세, 만든 입체 사이 거리), 날 두께 7·12 mm 납작한 면에 모서리 반지름 2 mm",
                      cross_d > 0.5 and mouth > 10.0 and gap_min > 4.99 and edge_lo >= 6.0 and edge_up >= 6.0 and round_r >= 2.0,
                      f"닫혔을 때 날 끝에서 {cross_d:.1f} mm 엇갈림, 벌어졌을 때 날 끝 벌어짐 {mouth:.1f} mm. 두 날 사이 앞뒤 거리 가장 가까울 때 {gap_min:.2f} mm(위 날 뒷면 {D_UP0:g}, 아래 날 앞면 {PT:g}). "
                      f"날 두께: 아래 날 {edge_lo:g}, 위 날 {edge_up:g} mm, 모서리 반지름 {round_r:g} mm — 종이도 안 잘리고 손가락이 베이지 않아요"))

    # 6 부품끼리 겹침 0
    worst, where, npair = 0.0, "", 0
    order = list(_dyn(-90.0))
    for ps in PSI:
        dyn = _dyn(ps)
        for i_, a_ in enumerate(order):
            oth = [(b_, dyn[b_]) for b_ in order[i_ + 1:]] + list(st0.items())
            for b_, m_ in oth:
                if a_ == "손잡이 꼬치" and b_ == "캠":
                    continue
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{_wa(a_)} {b_}({ps:.0f}도)"
    rows.append(K.row(f"부품끼리 겹침 0: 위 날·캠·손잡이 꼬치와 받침·꼬치·고리·뒤판·바닥판, 쌍마다 따로(한 바퀴 72자세, {npair}쌍). 위 날과 캠은 닿기만 하고 파고들지 않음. "
                      "굴대와 구멍, 꼬치와 구멍도 합치지 않고 따로 잼", worst < 0.01, f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}"))

    # 7 놀음: 실제 최대 놀음은 도는 구멍과 굴대의 틈(한쪽 CLR). 두 굴대가 받침과 한 몸이라 두 축 사이 거리는 안 변하고(받침을 붙잡는 꼬치의 놀음은 받침 전체를 함께 옮길 뿐),
    #   캠과 위 날이 각자 제 굴대 위에서 어느 쪽으로든 CLR 까지 옮겨질 수 있어요. 다른 몸끼리는 그 1.5배(PLAY_TEST)를 8방향으로 옮겨도 안 닿아야 하고,
    #   제 굴대와는 CLR 을 8방향으로 다 써도 안 닿아야 해요(제 굴대보다 더 멀리 옮겨지는 일은 없음).
    plate_ = K.prism(frame_plan(), 0.0, PT)
    sh_p = _shaft(PX, PY, DP, P_TIP, COL_RP)
    sh_c = _shaft(SX, SY, DC, C_TIP, COL_RC)
    dirs8 = [(math.cos(math.radians(45.0 * k)), math.sin(math.radians(45.0 * k))) for k in range(8)]
    worst_p, where_p, npp, gdev = 0.0, "", 0, 0.0
    for cx_, cy_ in dirs8:
        for ux_, uy_ in dirs8:
            ox, oy, px, py = PLAY_TEST * cx_, PLAY_TEST * cy_, PLAY_TEST * ux_, PLAY_TEST * uy_
            for ps in PSI[::6]:
                dyn = _dyn(ps, ox, oy, px, py)
                up_, ca = dyn["위 날"], dyn["캠"]
                for nm_, a_, b_ in (("위 날과 캠", up_, ca), ("위 날과 받침 판", up_, plate_), ("위 날과 캠 굴대", up_, sh_c), ("캠과 받침 판", ca, plate_), ("캠과 위 날 굴대", ca, sh_p),
                                    ("위 날과 캠 꼬치", up_, st0["캠 꼬치"]), ("위 날과 캠 고리", up_, st0["캠 고리"]), ("위 날과 고정 꼬치", up_, st0["고정 꼬치"]),
                                    ("캠과 위 날 꼬치", ca, st0["위 날 꼬치"]), ("캠과 위 날 고리", ca, st0["위 날 고리"]), ("캠과 고정 꼬치", ca, st0["고정 꼬치"])):
                    v = _vol(a_, b_)
                    npp += 1
                    if v > worst_p:
                        worst_p, where_p = v, f"{nm_}({ps:.0f}도)"
                gdev = max(gdev, abs(gamma_deg(ps, ox, oy, px, py) - gamma_deg(ps)))
    worst_o, where_o = 0.0, ""
    for ux_, uy_ in dirs8:
        for ps in PSI[::6]:
            e_ = CLR - 0.005
            dyn = _dyn(ps, e_ * ux_, e_ * uy_, e_ * ux_, e_ * uy_)
            for nm_, a_, b_ in (("위 날과 제 굴대", dyn["위 날"], sh_p), ("캠과 제 굴대", dyn["캠"], sh_c), ("캠과 캠 꼬치", dyn["캠"], st0["캠 꼬치"]), ("위 날과 위 날 꼬치", dyn["위 날"], st0["위 날 꼬치"])):
                v = _vol(a_, b_)
                if v > worst_o:
                    worst_o, where_o = v, f"{nm_}({ps:.0f}도)"
    gap_col = min(_dist(_dyn(ps)["위 날"], sh_c, 10.0) for ps in PSI[::3])
    rows.append(K.row(f"놀음에도 안 걸림: 실제 최대 놀음 = 도는 구멍 틈 한쪽 {CLR:g} mm(두 굴대가 받침과 한 몸이라 두 축 사이는 안 변함). 캠과 위 날을 각자 8방향으로 그 1.5배인 {PLAY_TEST:g} mm 씩 옮긴 64짝(한 바퀴 12자세)에서 "
                      f"다른 몸(서로, 받침 판, 남의 굴대, 꼬치, 고리)과 안 닿고, 제 굴대와는 틈 {CLR:g} 을 8방향으로 다 써도 안 닿음. 위 날은 늘 캠에 얹힘",
                      worst_p < 0.01 and worst_o < 0.01 and gap_col >= PLAY_TEST + 0.5,
                      f"{npp}쌍 재어 겹친 부피 가장 큼 {worst_p:.4f} 세제곱 mm {where_p}, 제 굴대와 {worst_o:.4f} {where_o}. 긴 팔 밑면과 캠 굴대 뿌리 턱 사이 가장 가까울 때 {gap_col:.2f} mm "
                      f"(설계자가 0.3 mm 에서 걸린다고 한 곳은 캠 구멍과 제 굴대: 틈보다 크게 옮겨서 생긴 겹침이에요). 놀음 때문에 위 날 각이 어긋나는 양 가장 큼 {gdev:.2f}도"))
    PL = PLAY_TEST

    # 8 기울어도 날이 안 부딪힘(실제 입체 기울임)
    worst_t, where_t, nt, gap_t = 0.0, "", 0, 1e9
    rise_max = 0.0
    for ps in (-90.0, -180.0, -270.0, -225.0):
        g = gamma_deg(ps)
        cam_m = cam_solid(ps)
        for ax in (0.0, 45.0, 90.0, 135.0):
            for sg in (1, -1):
                tu = _tilt_pose(upper_solid(g), ax, sg * THETA_BORE)
                dg, tu = _reseat(tu, cam_m)
                rise_max = max(rise_max, dg)
                for nm_, o in (("받침", fr), ("위 날 꼬치", st0["위 날 꼬치"]), ("캠 꼬치", st0["캠 꼬치"]), ("캠", cam_m)):
                    v = _vol(tu, o)
                    nt += 1
                    if v > worst_t:
                        worst_t, where_t = v, f"위 날과 {nm_}({ps:.0f}도, 축 {ax:.0f}도)"
                gap_t = min(gap_t, _dist(tu, blade, 20.0))
    rows.append(K.row(f"위 날이 굴대 위에서 기울어도 닿지 않음(입체를 실제로 기울여 잼): 구멍 틈 {BORE_P - DP:g} 나누기 받침 길이 {BORE_LEN:g} = {THETA_BORE:.2f}도를 네 방향 양쪽으로 기울이고, "
                      "뒷면이 굴대 턱에 걸리게 앞으로 밀고 구멍이 굴대 한쪽에 붙게 옮긴 뒤 캠에 얹히게 조금 들어 올린 자세에서 위 날이 받침·꼬치·캠에 안 닿고 두 날이 부딪히지 않음",
                      worst_t < 0.01 and gap_t > 1.5,
                      f"{nt}쌍 재어 겹친 부피 가장 큼 {worst_t:.4f} 세제곱 mm {where_t}. 기울었을 때 두 날 사이 앞뒤 거리 가장 가까움 {gap_t:.2f} mm(안 기울면 {D_UP0 - PT:g} mm), 캠에 얹히려고 들린 각 가장 큼 {rise_max:.2f}도"))

    # 9 안 잠김(압력각·마찰)
    lk, lk_at = lock_mu()
    ratios = {mu: lock_ratio(mu)[0] for mu in (0.3, 0.5, 0.77)}
    pa = max(pressure_angle(-90.0 - 3.0 * k) for k in range(120))
    xs_c = [contact(-90.0 - 3.0 * k)[3][0] for k in range(120)]
    rows.append(K.row("안 잠김: 캠이 위 날 밑면을 미는 방향과 위 날 밑면 닿는 점이 움직이는 방향 사이의 압력각이 작고, 캠 면 마찰과 받침 굴대 마찰이 같은 계수일 때(앞으로·거꾸로, 접선 힘 방향 두 가지, 한 바퀴 3도마다) "
                      "위 날이 잠기기 시작하는 마찰 계수가 0.77(0.5 의 1.4배보다 큼) 이상, 닿는 점은 늘 곧은 밑면 안",
                      lk >= 0.77 and pa < 15.0 and min(xs_c) > -arm_len + 8.0 and max(xs_c) < 0.0 and min(ratios.values()) > 1.5,
                      f"잠기기 시작하는 마찰 계수 {lk:.2f}. 압력각 가장 큰 곳 {pa:.1f}도. 마찰 0.3·0.5·0.77 일 때 캠이 밀어 올리는 돌림힘이 핀 마찰의 {ratios[0.3]:.0f}·{ratios[0.5]:.0f}·{ratios[0.77]:.0f}배. "
                      f"닿는 점은 핀에서 {-max(xs_c):.0f}~{-min(xs_c):.0f} mm(곧은 밑면은 팔 끝 {arm_len:.0f} 까지). 편심 캠이 평평한 밑면을 받쳐서 구르는 통은 필요 없어요"))

    # 10 무게로 되돌아옴
    m_, xg_, yg_, in_ = upper_mass()
    wt = {mu: weight_torque(0.0) / (mu * m_ * 9810.0 * R_PIN) for mu in (0.3, 0.5, 0.77)}
    wmin = min(weight_torque(math.degrees(g_)) / (0.77 * m_ * 9810.0 * R_PIN) for g_ in (math.radians(gamma_deg(p)) for p in PSI))
    sp = follow_speed(0.77, 0.5)
    sp5 = follow_speed(0.5, 0.5)
    m_lo = m_ * 0.6
    rows.append(K.row("위 날이 제 무게로 캠을 따라 내려옴(스프링·고무줄 없음): 만든 입체의 무게 중심이 핀보다 24 mm 넘게 왼쪽, 무게 돌림힘이 핀 마찰 돌림힘(마찰 0.3·0.5·0.77)의 5배 이상(한 바퀴 모든 자세, 채움이 40퍼센트 줄어도), "
                      "캠이 내려가는 가속을 따라올 수 있는 빠르기가 1초에 1.5 바퀴 이상",
                      -xg_ >= 24.0 and min(wt.values()) >= 5.0 and wmin >= 5.0 and wmin * 0.6 >= 3.0 and sp >= 1.5 and sp5 >= 1.5,
                      f"위 날 질량 약 {m_:.0f} g(채움 {FILL * 100:.0f}퍼센트로 잡음), 무게 중심이 핀에서 왼쪽 {-xg_:.1f}, 위 {yg_:.1f} mm. 무게 돌림힘이 핀 마찰의 {wt[0.3]:.1f}·{wt[0.5]:.1f}·{wt[0.77]:.1f}배(마찰 0.3·0.5·0.77), "
                      f"한 바퀴 내내 마찰 0.77 에서도 가장 작아도 {wmin:.1f}배. 캠을 따라 내려오는 가장 빠른 손 빠르기: 마찰 0.77 일 때 1초에 {sp:.1f} 바퀴, 0.5 일 때 {sp5:.1f} 바퀴(관성 {in_ / 1e6:.3f} 킬로그램 제곱밀리미터)"))

    # 11 헛도는 각
    rps_hand = 1.5
    lost = lift_loss(rps_hand)
    lie = lying_idle()
    rows.append(K.row("헛도는 각 0도: 손잡이는 캠과 한 몸(손잡이 구멍은 꼬치에 꼭 끼움). 무대를 세우면 위 날 무게로 늘 캠에 얹혀, 손을 1초에 1.5 바퀴로 돌려도 한 바퀴 0.5도마다 캠이 요구하는 각가속도가 무게로 낼 수 있는 가속(핀 마찰 0.77 뺀 것의 절반) 이하라서 위 날이 캠에서 뜨는 자리가 없음. "
                      "무대를 눕히면(무게 없음) 위 날이 한 번 닫힌 뒤 다시 열리지 않아 캠이 헛돎(모의로 잼)",
                      lost == 0 and abs(lie - 360.0) < 1.0,
                      f"세워 놓고 1초에 {rps_hand:g} 바퀴로 돌릴 때 위 날이 캠에서 뜨는 자리 {lost}곳(720자리 중). 눕혔을 때 두 번째 바퀴에서 위 날이 캠을 따라가지 못하는 각 {lie:.0f}도(한 바퀴 360도 내내 안 열림). "
                      f"놀음 {PL:g} mm 에서 위 날 각이 어긋나는 양은 가장 커도 {gdev:.2f}도"))

    # 12 손잡이·손가락 자리
    hg_, near, hb_ = 9e9, "", 9e9
    others = dict(st0)
    for k in range(0, 36):
        ps = 10.0 * k
        hx, hy = handle_pos(ps)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, HANDLE_TIP - FINGER_LEN))
        oth = dict(others)
        oth["위 날"] = _dyn(ps)["위 날"]
        for n_, o in oth.items():
            d_ = _dist(finger, o, 30.0)
            if d_ < hg_:
                hg_, near = d_, n_
        hb_ = min(hb_, hy - K.BASE_TOP)
    rows.append(K.row("손잡이: 꼬치 손잡이가 캠 축에서 18 mm 이상, 캠 구멍에 8 mm 넘게 물림(막힌 바닥 있음), 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 "
                      "위 날·받침·두 꼬치·두 고리·뒤판·바닥판에서 12 mm 이상(36자세), 손잡이 높이 바닥판 위 12 mm 이상",
                      HR >= 18.0 and D_CAMF - H_D0 >= 8.0 and HANDLE_TIP <= 60.0 and hg_ >= 12.0 and hb_ >= 12.0,
                      f"손잡이가 축에서 {HR:g} mm, 캠 구멍에 {D_CAMF - H_D0:.1f} mm 물림, 꼬치 끝 뒤판에서 {HANDLE_TIP:g} mm, 손가락 원기둥은 가장 가까운 것({near})에서 {hg_:.1f} mm, 손잡이가 가장 낮을 때 바닥판 위 {hb_:.0f} mm"))

    # 13 힘이 지나가는 길(손 10 뉴턴, 위 날을 꽉 잡고 억지로 돌릴 때). 기준: 층과 나란한 굽힘 15, 세워 뽑은 굴대(층 사이) 10, 대나무 꼬치 35 — 모두 1.1분의 1 아래여야 통과
    T = hand_torque()
    nh = {mu: force_held(mu) for mu in MU_LIST}
    nmax, nat = max(nh.values(), key=lambda v: v[0])
    g_, t_, n_, q_ = contact(nat[0])
    q_ = np.array(q_)
    r_cnt = float(np.hypot(q_[0] - SR[0], q_[1] - SR[1]))
    f_fr = T / r_cnt                                    # 캠 면 마찰 힘의 위 한계(마찰 돌림힘만으로 손 돌림힘을 다 받는 경우)
    psr = math.radians(nat[0])
    th_ = np.array([-math.sin(psr), math.cos(psr)])     # 손잡이 자리에서 둘레 방향
    d_cn = D_STEP                                       # 캠이 닿는 띠의 앞 끝(위 날이 기울면 힘이 이 모서리로 몰림)
    d_hd = HANDLE_TIP                                   # 손 힘은 손잡이 꼬치 맨 끝에
    d_bl = D_UP1                                        # 날 끝을 막는 힘은 위 날 앞 모서리에
    tip_ = np.array([BLADE_END * math.cos(math.radians(OPEN_DEG + math.degrees(g_))), BLADE_END * math.sin(math.radians(OPEN_DEG + math.degrees(g_)))])
    best = dict(c12=0.0, c7=0.0, p12=0.0, p7=0.0, fb=0.0, rp=0.0)
    for sf in (1, -1):
        for sd in (1, -1):
            f_up = nmax * n_ + sf * f_fr * t_            # 캠이 위 날을 미는 힘(위 날에 걸림), 캠에는 반대로
            f_hand = sd * HAND_N * th_
            tau = cross(q_, f_up)
            f_hold = -tau / float(tip_ @ tip_) * np.array([-tip_[1], tip_[0]])
            mc = lambda d0: float(np.hypot(*((d_cn - d0) * (-f_up) + (d_hd - d0) * f_hand)))
            mp = lambda d0: float(np.hypot(*((d_cn - d0) * f_up + (d_bl - d0) * f_hold)))
            for k_, v_ in (("c12", mc(D_UP0)), ("c7", mc(PT)), ("p12", mp(D_UP0)), ("p7", mp(PT)), ("fb", float(np.hypot(*f_hold))), ("rp", float(np.hypot(*(f_up + f_hold))))):
                best[k_] = max(best[k_], v_)
    sl_c = [q for q in _slices(K.D.man_slice(fr, D_UP0 + 0.3)) if q.convex_hull.contains(Point(SX, SY))]
    sl_p = [q for q in _slices(K.D.man_slice(fr, D_UP0 + 0.3)) if q.convex_hull.contains(Point(PX, PY))]
    w_c = _modulus(max(sl_c, key=lambda q: q.area)) if sl_c else 1.0
    w_p = _modulus(max(sl_p, key=lambda q: q.area)) if sl_p else 1.0
    w_c7 = _modulus(circ(COL_RC, 96).difference(K.fit_hole(0.0, 0.0)))
    w_p7 = _modulus(circ(COL_RP, 96).difference(K.fit_hole(0.0, 0.0)))
    sig = {"캠 굴대(턱 위)": best["c12"] / w_c, "캠 굴대 뿌리 턱": best["c7"] / w_c7, "위 날 굴대(턱 위)": best["p12"] / w_p, "위 날 굴대 뿌리 턱": best["p7"] / w_p7}
    fb = best["fb"]
    # 받침 판: 굴대 뿌리 모멘트를 판(두께 PT, 층과 나란히 굽음)이 굴대를 지나는 가로·세로 단면으로 받음. 날 끝을 막는 물건은 아래 날(받침) 위에 얹혀 받침 안에서 힘이 돌아요
    plan_f = frame_plan()
    plate = {}
    for nm_, (cx, cy), mm in (("캠", (SX, SY), best["c7"]), ("위 날", (PX, PY), best["p7"])):
        wl = []
        for ln in (LineString([(-300, cy), (300, cy)]), LineString([(cx, -100), (cx, 300)])):
            wl.append(plan_f.intersection(ln).length * PT ** 2 / 6.0)
        plate[nm_] = mm / min(wl)
    # 위 날 팔: 캠 힘(왼쪽) 또는 날 끝을 막는 힘(오른쪽)이 만드는 굽힘, 자리마다 실제 단면(층과 나란함)
    upf = K.D.man_slice(upper_local(), D_UP0 + 3.0)
    arm_sig, arm_at = 0.0, 0.0
    xc_ = abs(q_[0])
    for xx in np.arange(-xc_ + 3.0, BLADE_END - 3.0, 1.0):
        w = section_w(upf, xx, UP_T)
        if w <= 0:
            continue
        mom = math.hypot(nmax, f_fr) * (xx + xc_) if xx < 0 else fb * (BLADE_END - xx)
        if mom / w > arm_sig:
            arm_sig, arm_at = mom / w, xx
    # 캠 가장자리(살 RIM_W): 닿는 힘이 바퀴살 사이 창 가운데에 걸린 양끝 고정 보, 높이는 가장자리 깊이(힘이 45도로 퍼지는 거리가 창 길이의 절반보다 길어 깊이 전체가 받음)
    Lw = 0.0
    for w in _slices(cam_pockets()):
        pts_ = list(w.convex_hull.exterior.coords)
        Lw = max(Lw, max(math.dist(a, b) for a, b in itertools.combinations(pts_, 2)))
    rim_sig = math.hypot(nmax, f_fr) * Lw / 8.0 / ((POCKET_TOP - D_CAM0) * RIM_W ** 2 / 6.0)
    dep = D_CAMF - H_D0
    w_sk = math.pi * K.SKEWER_D ** 3 / 32.0
    hsk = HAND_N * (HANDLE_TIP - D_CAMF) / w_sk
    hole_p = 6.0 * HAND_N * (HANDLE_TIP - D_CAMF) / (K.FIT_D * dep ** 2) + HAND_N / (K.FIT_D * dep)
    i_sk = math.pi * K.SKEWER_D ** 4 / 64.0
    share_c = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * math.pi * (DC ** 4 - K.FIT_D ** 4) / 64.0)
    share_p = E_BAMBOO * i_sk / (E_BAMBOO * i_sk + E_PLA * math.pi * (DP ** 4 - K.FIT_D ** 4) / 64.0)
    sk_c = share_c * best["c12"] / w_sk
    sk_p = share_p * best["p12"] / w_sk
    # 받침을 뒤판에 붙잡는 꼬치(위 날 꼬치·고정 꼬치): 날 끝을 막는 물건의 힘은 받침 안에서 돌고, 바깥에서 들어오는 힘은 손 힘뿐 → 뒤판 앞면에서 손 힘 × 손잡이 끝 거리
    m_ext = HAND_N * HANDLE_TIP
    sk_anchor_half = m_ext / 2.0 / w_sk
    sk_anchor_all = m_ext / w_sk
    d_anc = math.hypot(FX - PX, FY - PY)
    ln_anc = LineString([(PX, PY), (FX, FY)])
    side = []
    for sgn in (1, -1):
        nx_, ny_ = -(FY - PY) / d_anc * sgn, (FX - PX) / d_anc * sgn
        side.append(max(0.0, max((x - PX) * nx_ + (y - PY) * ny_ for x, y in plan_f.exterior.coords)))
    pull = m_ext / min(d_anc, min(side))
    lim_up, lim_pl = 10.0 / 1.1, 15.0 / 1.1
    ok13 = (all(v < lim_up for v in sig.values()) and all(v < lim_pl for v in plate.values()) and arm_sig < lim_pl and rim_sig < lim_pl
            and hsk < SK_LIMIT / 1.1 and sk_c < SK_LIMIT / 1.1 and sk_p < SK_LIMIT / 1.1 and sk_anchor_half < SK_LIMIT / 1.1 and hole_p < lim_up)
    rows.append(K.row("손 10 뉴턴(1 킬로그램짜리 물건 무게쯤)으로 날 끝을 막아 둔 채 억지로 돌려도(앞으로·거꾸로, 0.5도마다, 마찰 0.3·0.5, 두 부품이 굳어 안 휜다고 쳐서 힘을 크게 잡음) 힘이 지나가는 길 전체가 버팀. "
                      "기준은 다른 번호와 같게 층과 나란한 굽힘 15, 세워 뽑은 굴대(층 사이) 10, 대나무 꼬치 35 이고 모두 그 1.1분의 1 아래. 유리한 가정 없이: 캠 힘은 닿는 띠의 앞 모서리, 날 끝을 막는 힘은 위 날 앞 모서리, "
                      "손 힘은 손잡이 꼬치 맨 끝에 걸고, 캠 면 마찰 힘(가로)도 더하고, 굴대 속 꼬치가 굽힘을 나눠 받는 몫은 빼지 않음",
                      ok13,
                      f"캠이 위 날을 미는 힘 가장 커서 {nmax:.0f} 뉴턴(손 돌림힘 {T:g} 뉴턴밀리미터, 캠 {nat[0]:.1f}도: 캠이 가장 낮은 자리 바로 옆이라 마찰만 손 돌림힘을 받음, 캠 축 마찰은 빼서 더 크게), 캠 면 마찰 힘 {f_fr:.0f}, "
                      f"날 끝을 막는 힘 {fb:.0f}, 위 날 굴대가 받는 힘 {best['rp']:.0f} 뉴턴. "
                      f"굴대 굽힘: 캠 굴대 턱 위 {sig['캠 굴대(턱 위)']:.1f}(모멘트 {best['c12']:.0f}, 단면계수 {w_c:.0f})·뿌리 턱 {sig['캠 굴대 뿌리 턱']:.1f}, 위 날 굴대 턱 위 {sig['위 날 굴대(턱 위)']:.1f}(모멘트 {best['p12']:.0f}, 단면계수 {w_p:.0f})·뿌리 턱 {sig['위 날 굴대 뿌리 턱']:.1f}(한도 10). "
                      f"받침 판 캠쪽 {plate['캠']:.1f}·위 날쪽 {plate['위 날']:.1f}, 위 날 팔 {arm_sig:.1f}(핀에서 {arm_at:.0f} mm 자리), 캠 가장자리 {rim_sig:.1f}(창 길이 {Lw:.0f} mm)(한도 15). "
                      f"손잡이 꼬치 {hsk:.1f}, 굴대 속 꼬치(굽힘을 나눠 받는다면) 캠 {sk_c:.1f}·위 날 {sk_p:.1f}, 받침을 붙잡는 두 꼬치 뿌리 {sk_anchor_half:.1f}(한 꼬치가 다 받으면 {sk_anchor_all:.1f}, 받침 판 뒷면이 뒤판을 눌러 받치는 몫은 안 뺌)(한도 35). "
                      f"손잡이 구멍 벽 누름 {hole_p:.1f}. 받침을 앞으로 뽑는 힘: 손 힘이 만드는 모멘트 {m_ext:.0f} 뉴턴밀리미터를 두 꼬치(사이 {d_anc:.0f} mm)와 받침 판 뒷면 모서리(꼬치 선에서 {min(side):.0f} mm)가 받아 꼬치 하나에 많아야 {pull:.0f} 뉴턴 — 모두 1 제곱밀리미터당 뉴턴"))
    PULL_N = pull

    # 14 앞뒤 쌓기
    ok14 = (abs(D_UP0 - (PT + COL_H)) < 1e-9 and D_UP0 - PT >= 5.0 and D_CAM0 - D_UP0 >= 0.4 and min(D_UP1, D_CAMF) - D_CAM0 >= 8.0
            and P_RING0 - D_UP1 >= 0.25 and C_RING0 - D_CAMF >= 0.25 and D_UP1 - CAP_T - P_TIP >= 0.25 and D_CAMF - LIP_T - C_TIP >= 0.25
            and (P_SK - SK_BACK) - (P_RING0 + RING_T) >= 4.5 and S_SK - (C_RING0 + RING_T) >= 4.5 and abs(F_SK - SK_BACK - PT) < 1e-9 and D_CAM0 - (F_SK - SK_BACK) >= 5.0
            and P_TIP - D_UP0 >= BORE_LEN - 0.5)
    rows.append(K.row("앞뒤 쌓기: 뒤에서 앞으로 받침 판(아래 날), 굴대 턱 5 mm(위 날을 받침과 5 mm 띄움), 위 날과 캠(캠이 위 날 두께 전체를 받침), 앞 막음, 고리. 굴대 끝은 막음 뒷면보다 0.3 낮고, 꼬치는 고리 앞으로 4.5 mm 넘게 나옴",
                      ok14,
                      f"받침 판 0~{PT:g}, 굴대 턱 {PT:g}~{D_UP0:g}, 위 날 {D_UP0:g}~{D_UP1:g}(구멍 받침 길이 {BORE_LEN:g} + 막음 {CAP_T:g}), 위 날 굴대 끝 {P_TIP:g}, 앞 고리 {P_RING0:.1f}~{P_RING0 + RING_T:.1f}, "
                      f"받침 꼬치 앞끝 {P_SK - SK_BACK:g}(고리 앞으로 {P_SK - SK_BACK - P_RING0 - RING_T:.1f}). 캠 {D_CAM0:g}~{D_CAMF:g}(막음 {D_CAMF - LIP_T:g}~{D_CAMF:g}), 캠 굴대 끝 {C_TIP:g}, 앞 고리 {C_RING0:.1f}~{C_RING0 + RING_T:.1f}, "
                      f"캠 꼬치 뒤끝 0(뒤판 앞면에 닿음)·앞끝 {S_SK:g}(고리 앞으로 {S_SK - C_RING0 - RING_T:.1f}). 고정 꼬치 앞끝 {F_SK - SK_BACK:g}(받침 판 앞면과 같은 높이, 캠 뒷면과 {D_CAM0 - F_SK + SK_BACK:g} mm). 캠과 위 날이 앞뒤로 겹치는 길이 {min(D_UP1, D_CAMF) - D_CAM0:.1f} mm"))

    # 15 조립 경로(무대를 뒤로 눕힌 채, 모두 앞에서 넣음)
    q = {}
    base_slab_ = base_slab()
    bd = [board_slab(), base_slab_]
    q["받침 대기"] = max(_vol(fr.translate((0, 0, dz)), m_) for dz in (40.0, 20.0, 5.0, 0.5) for m_ in bd)
    fs_ = f_skewer()
    q["고정 꼬치"] = max(_vol(fs_.translate((0, 0, dz)), fr) for dz in (40.0, 20.0, 8.0, 0.0))
    cam0 = cam_solid(-90.0)
    q["캠 끼움"] = max(_vol(cam0.translate((0, 0, dz)), m_) for dz in (45.0, 30.0, 20.0, 10.0, 5.0, 2.0, 0.0) for m_ in [fr, fs_] + bd)
    gr = math.degrees(lever_angle(math.pi / 2))
    up_raised = upper_solid(gr)
    q["위 날 끼움(팔 들고)"] = max(_vol(up_raised.translate((0, 0, dz)), m_) for dz in (45.0, 30.0, 20.0, 10.0, 5.0, 2.0, 0.0) for m_ in [fr, cam0] + bd)
    q["위 날 내려놓음"] = max(_vol(upper_solid(gr * (1 - k / 10.0)), cam0) for k in range(0, 10))
    ps_ = p_skewer()
    ss_ = s_skewer()
    up0 = upper_solid(0.0)
    q["위 날 꼬치"] = max(_vol(ps_.translate((0, 0, dz)), m_) for dz in (40.0, 25.0, 10.0, 0.0) for m_ in (up0, fr, cam0))
    q["캠 꼬치"] = max(_vol(ss_.translate((0, 0, dz)), m_) for dz in (50.0, 30.0, 10.0, 0.0) for m_ in (up0, fr, cam0, board_slab()))
    q["고리"] = max(_vol(r_.translate((0, 0, dz)), m_) for r_ in (p_ring(), s_ring()) for dz in (20.0, 8.0, 0.0) for m_ in (ps_, ss_, up0, cam0, fr))
    hs = handle_solid(-90.0)
    q["손잡이 꼬치"] = max(_vol(hs.translate((0, 0, dz)), m_) for dz in (40.0, 20.0, 5.0, 0.0) for m_ in (cam0, up0, fr, s_ring()))
    qmax = max(q.values())
    rows.append(K.row("조립 순서가 입체 경로로 됨(무대를 뒤로 눕힌 채, 모두 앞에서 넣음): ① 받침과 고정 꼬치 ② 캠을 캠 굴대에 ③ 위 날을 받침 굴대에(긴 팔 끝을 든 채 넣고 캠 위에 내려놓음) ④ 꼬치 둘 ⑤ 얇은 고리 둘 ⑥ 손잡이 꼬치",
                      qmax < 0.01, "경로를 따라 겹친 부피 가장 큼 " + f"{qmax:.4f} 세제곱 mm(" + ", ".join(f"{k_} {v_:.3f}" for k_, v_ in q.items()) + ")"))

    # 16 살 두께
    cam_mid = K.D.man_slice(cam_local(), 20.0)
    cam_hi = K.D.man_slice(cam_local(), 31.0)
    thin = {"받침": K.D.thin_area(frame_plan(), 2.0), "위 날": K.D.thin_area(K.D.man_slice(upper_local(), 15.0), 2.0),
            "캠(창이 있는 곳)": K.D.thin_area(cam_mid, 2.0), "캠(앞쪽)": K.D.thin_area(cam_hi, 2.0)}
    w_min = {"받침": K.min_wall(frame_plan()), "위 날": K.min_wall(K.D.man_slice(upper_local(), 15.0)), "캠 창": K.min_wall(cam_mid), "캠 앞": K.min_wall(cam_hi)}
    wl_ = {"받침 판": PT, "굴대 벽(캠, 꼬치 구멍 둘레)": (DC - K.FIT_D) / 2, "굴대 벽(받침 핀)": (DP - K.FIT_D) / 2, "위 날 구멍 둘레 살": H_UP - BORE_P / 2,
           "위 날 앞 막음": CAP_T, "캠 앞 막음": LIP_T, "캠 가장자리 살": RIM_W, "캠 바퀴살": 4.0, "캠 굴대 구멍 가장 얇은 곳": CAM_R - CAM_E - BORE_C / 2, "캠 굴대 구멍 둘레 통": 2.4,
           "손잡이 구멍 둘레": HPAD_R - K.FIT_D / 2, "위 날 팔 끝": -(-H_UP) + 0.0}
    wl_["위 날 팔 끝"] = min(b - a for a, b in _col_h(upper_section(), -arm_len + 8.0))
    wl_.pop("캠 바퀴살")
    ok16 = min(wl_.values()) >= 2.0 - 1e-9 and max(thin.values()) < 1.0 and all(v is None or v >= 2.0 - 1e-9 for v in w_min.values())
    rows.append(K.row("살 두께 2 mm 이상(받침 판·굴대, 위 날 팔·날·구멍 둘레·막음, 캠 가장자리·창·굴대 구멍 둘레·앞 막음·손잡이 구멍 둘레)", ok16,
                      ", ".join(f"{k_} {v_:.1f}" for k_, v_ in wl_.items()) + " mm. 가장 얇은 살(입체 단면) " + ", ".join(f"{k_} {v_:.1f}" for k_, v_ in w_min.items() if v_ is not None)
                      + ". 2 mm 보다 얇은 곳의 넓이(제곱 mm): " + ", ".join(f"{k_} {v_:.2f}" for k_, v_ in thin.items())))

    # 17 STL·출력판·받침
    wt_ = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2], bb[5])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", all(wt_.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
                      ", ".join(f"{k.replace('130-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm, 높이 {sizes[k][2]:.0f})" for k, v in wt_.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)", all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('130-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())))

    # 18 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    sk_txt = GUIDE["steps"][0]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에서 앞으로 내민 길이 60 mm 이내, 꼬치 자르기 글의 길이·개수가 표와 같음, 뒤판 구멍에 꽂는 꼬치는 뒤판 뒤로 2 mm 나옴",
                      lens_ok and max(P_SK - SK_BACK, S_SK, HANDLE_TIP) <= 60.0 and all(f"{s_['len']} mm {s_['count']}개" in sk_txt for s_ in SKEWERS) and abs(SK_BACK - K.BOARD_T - 2.0) < 1e-9
                      and sum(s_["count"] for s_ in SKEWERS) == 4 and RINGS == {2: 2, 4: 0},
                      f"손잡이 {H_SK} mm(캠 구멍 바닥 {H_D0:g} 에서 끝 {HANDLE_TIP:g}), 캠 꼬치 {S_SK} mm(뒤판 앞면에서 앞끝 {S_SK:g}), 위 날 꼬치 {P_SK} mm(앞끝 {P_SK - SK_BACK:g}), "
                      f"받침 고정 꼬치 {F_SK} mm(앞끝 {F_SK - SK_BACK:g} = 받침 판 앞면). 고리는 얇은 것 둘(위 날 앞, 캠 앞)"))

    # 18b 손가락 끼임: 닫히며 좁아지는 틈과 그 힘(손 10 뉴턴)
    lw_ = lower_plan_rel()
    T_ = hand_torque()

    def _mouth(ps):
        u = affinity.rotate(upper_section(), gamma_deg(ps), origin=(0, 0))
        out = {}
        for xx in np.arange(10.0, BLADE_END + 0.5, 1.0):
            bu = [a for a, b in _col_h(u, xx)]
            tl = [b for a, b in _col_h(lw_, xx)]
            if bu and tl:
                out[float(xx)] = min(bu) - max(tl)
        return out
    m_open = _mouth(-90.0)
    x_in = min((xx for xx, v in m_open.items() if v >= FINGER_D), default=None)
    pinch, pinch_at = 0.0, None
    for k in range(0, 361):
        ps = -90.0 - 0.5 * k
        mo = _mouth(ps) if k % 4 == 0 else None
        if mo is None:
            continue
        g, t, n, q = contact(ps)
        qs = np.array([q[0] - SR[0], q[1] - SR[1]])
        n_bl = T_ / (abs(cross(qs, n)) + 0.3 * abs(cross(qs, t)))
        for xx, v in mo.items():
            if xx >= x_in and abs(v - 0.75 * FINGER_D) <= 0.5:    # 손가락이 들어가는 곳에서, 4분의 1 눌린 자리(틈 12 mm)
                fp = n_bl * abs(q[0]) / xx
                if fp > pinch:
                    pinch, pinch_at = fp, (ps, xx, v)
    m_w, xg_w, _, _ = upper_mass()
    nip = max(weight_torque(gamma_deg(p)) * 1e-6 / abs(contact(p)[3][0]) for p in PSI)   # g mm2/s2 = 1e-6 뉴턴밀리미터
    cam_base = SY - (CAM_R + CAM_E) - K.BASE_TOP
    slot = D_UP0 - PT
    PINCH_LIM = 140.0
    rows.append(K.row("손가락 끼임(지름 16 mm 손가락, 손 10 뉴턴): 앞에서 볼 때 닫히는 두 날 사이는 날 끝쪽에만 손가락이 들어가고, 거기 낀 손가락이 4분의 1 눌린 자리(틈 12 mm)에서 날이 누르는 힘이 손가락이 아파지기 시작하는 힘(약 140 뉴턴)의 4분의 1 아래. "
                      "긴 팔 밑과 캠 사이는 위 날이 막힘 없이 들려서 위 날 무게만큼만 누름. 캠과 바닥판 사이는 25 mm 넘게 남김. 두 날 앞뒤 틈 5 mm 에는 손가락이 못 들어감",
                      pinch < PINCH_LIM / 4.0 and nip < 1.0 and cam_base >= 25.0 and slot <= 6.0,
                      f"벌어졌을 때 두 날 사이가 16 mm 넘는 곳은 핀에서 {x_in:.0f} mm 부터 날 끝 {BLADE_END:g} mm 까지(그보다 안쪽은 좁아서 손가락이 못 들어가요). "
                      f"거기 낀 손가락을 누르는 힘 가장 커서 {pinch:.0f} 뉴턴(캠 {pinch_at[0]:.0f}도, 핀에서 {pinch_at[1]:.0f} mm, 틈 {pinch_at[2]:.1f} mm, 마찰 0.3). 날은 두께 7·12 mm 납작한 면에 모서리 둥글림 2 mm. "
                      f"긴 팔 밑을 누르는 힘은 위 날 무게뿐 {nip:.2f} 뉴턴. 캠이 가장 낮을 때 바닥판 위 {cam_base:.1f} mm. 두 날 앞뒤 틈 {slot:g} mm"))

    # 18c 학생 글의 경고
    warn_ok = ("뒤판을 세워서 써요" in GUIDE["principle"] and "뒤판을 세워서 써요" in GUIDE["steps"][-1] and "손가락을 넣지 않아요" in GUIDE["steps"][-1]
               and any("손가락" in s_ for s_ in GUIDE["simplify"]))
    rows.append(K.row("학생 글에 경고가 있음: 뒤판을 세워서 써요(눕히면 날이 안 열림), 날 사이에 손가락을 넣지 않아요", warn_ok, "원리·마지막 단계·바꾼 점 글에 있음" if warn_ok else "빠짐"))

    # 19 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s_ for s_ in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s_ in t for t in texts)]
    rows.append(K.row("학생 글(검사 글 포함)에 화살표·곱셈·나눗셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 글 ═════════════════
def _arm_lift():
    return contact(-270.0)[3][1] - contact(-90.0)[3][1]


def _tip_drop():
    ex = BLADE_END + 1.5
    ey = _edge_pt(ex, OPEN_DEG)[1]
    g = math.radians(gamma_closed_deg())
    return ey - (ex * math.sin(g) + ey * math.cos(g))


ARM_LIFT = _arm_lift()
TIP_DROP = _tip_drop()

GUIDE = dict(
    principle="위 날은 굴대(위 날이 그 둘레를 도는 짧은 기둥)에 걸쳐 놓은 긴 막대인 지레(한 점을 받침으로 삼아 한쪽을 들면 반대쪽이 내려가는 막대)예요. "
              "위 날의 왼쪽 긴 팔 끝 밑에는 편심 캠(축이 둥근 판의 가운데에서 벗어나 있어서, 돌면 판 가장자리가 오르내리는 캠)이 놓여 있어요. "
              f"캠이 돌아 긴 팔 밑면을 {ARM_LIFT:.0f} mm 들어 올리면(캠이 미는 자리는 핀에서 약 {abs(contact(-270.0)[3][0]):.0f} mm 떨어진 곳이에요), 오른쪽 짧은 쪽의 날이 {TIP_DROP:.0f} mm 내려와요. 그리고 고정된 아래 날 앞을 스쳐 지나가요. "
              "캠이 지나가면 긴 팔의 무게로 위 날이 다시 내려앉아 날이 벌어져요. 스프링이나 고무줄은 없어서, 뒤판을 세워서 써요(눕히면 날이 다시 안 열려요). "
              f"긴 팔(핀에서 팔 끝 {ARM_END:.0f} mm)은 날(핀에서 날 끝 {BLADE_END:.0f} mm)보다 약 {ARM_END / BLADE_END:.2f}배 길어요. "
              "날 끝은 캠이 미는 자리보다 핀에 가까워서, 날이 움직이는 거리는 캠이 올리는 거리보다 짧아요. 대신 날에는 더 센 힘이 걸려요. 손잡이를 한 바퀴 돌리면 한 번 닫혀요. "
              "날은 일부러 뭉툭하게 만들어서 실제로는 종이도 못 잘라요. 두 날이 앞뒤로 떨어져 엇갈려 지나가는 것만 보여요.",
    steps=[
        f"꼬치 자르기 표대로 잘라요. {H_SK} mm 1개, {S_SK} mm 1개, {P_SK} mm 1개, {F_SK} mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀 뒤판이 위를 보게 놓아요.",
        f"받침의 평평한 뒷면을 뒤판에 대고, 위 날 굴대 속 구멍을 {P_H} 구멍에, 받침 판 가운데의 작은 구멍을 {F_H} 구멍에 맞춰요. {F_SK} mm 꼬치를 그 작은 구멍으로 {F_H} 구멍까지 끝까지 꽂아 받침을 붙여요. "
        "받침은 아래 날과 기둥, 굴대 둘이 한 덩어리예요. 굴대는 부품이 그 둘레를 도는 짧은 기둥이에요.",
        "캠을 캠 굴대(왼쪽 아래의 가는 굴대)에 끼워 끝까지 밀어요. 앞면의 손잡이 구멍이 아래로 가게 해요. 손가락으로 돌려 보아 가볍게 돌아야 해요.",
        f"위 날을 위 날 굴대({P_H}, 오른쪽의 굵은 굴대)에 끼워요. 앞면에 작은 구멍이 있는 쪽이 앞이에요. 긴 팔 끝을 살짝 든 채 끼우고, 팔을 내려 긴 팔 밑면이 캠 위에 얹히게 해요. 가볍게 움직여야 해요.",
        f"{P_SK} mm 꼬치를 위 날 앞의 작은 구멍으로 넣어 {P_H} 구멍까지 꼭 끼워요. 이어서 {S_SK} mm 꼬치를 캠 앞의 작은 구멍으로 넣어, 캠 굴대 속을 지나 뒤판 앞면에 닿을 때까지 밀어요. 이 꼬치는 뒤판 구멍에 들어가지 않아요.",
        "멈춤 고리(꼬치에 끼워 부품이 빠지지 않게 막는 얇은 고리) 두 개를 꼬치에 하나씩 끼워, 위 날과 캠 앞면에 닿을 듯 말 듯하게 밀어요(종이 한 장 틈). 위 날과 캠이 가볍게 돌아야 해요.",
        f"{H_SK} mm 꼬치를 캠 앞면의 손잡이 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 일으켜 뒤판을 세워요. 뒤판을 세워서 써요(눕히면 위 날이 내려오지 않아 날이 안 열려요). 손잡이를 천천히 시계 방향으로 돌려요. "
        "캠이 긴 팔을 들면 날이 닫혀 아래 날 앞을 스쳐 지나가고, 캠이 지나가면 긴 팔 무게로 날이 벌어져요. 거꾸로도 돌려 봐요. 날 사이에는 손가락을 넣지 않아요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 날은 몇 번 닫히나요? 캠에서 축으로부터 가장 멀리 나온 두툼한 쪽이 위로 올라와 있을 때 날은 닫혀 있나요, 열려 있나요?",
         "무대를 눕혀 놓고 손잡이를 돌리면 날이 한 번 닫힌 뒤 다시 열리지 않아요. 왜 그럴까요? 위 날이 다시 내려오게 하는 힘이 무엇이었는지 생각해 봐요."],
    simplify=[
        "모델과 같은 것: 편심 캠의 반지름과 편심량의 비(0.364 대 0.232), 긴 팔과 날의 길이 비(2.27 대 1.3, 약 1.75 대 1), 위 날 굴대(모델의 받침 핀)와 캠 굴대(모델의 캠 축) 사이의 거리예요. "
        "캠이 긴 팔 밑면을 받쳐 올리고, 긴 팔 무게로 날이 다시 벌어지는 것도 같아요. "
        "위 날이 도는 각은 15.8도, 날 선이 벌어진 각은 16.5도에서 0.7도까지 변하는 것, 위 날이 아래 날 앞(앞뒤로 떨어진 다른 판)을 지나가는 것, 아래 날이 받침 기둥과 한 몸인 것, 캠이 시계 방향으로 도는 것도 모델과 같아요.",
        "길이는 모델 값을 1.2배로 키웠어요(모델에서 50 mm 이던 길이가 여기서는 60 mm 가 되도록). 편심 캠 한쪽 두께가 가장 얇은 곳에 굴대가 지나가도 2 mm 넘게 남게 하고, 손으로 억지로 돌려도 굴대가 버티게 하려는 거예요.",
        "모델의 상자 모양 받침, 받침 핀, 캠 축은 줄여서 받침 한 장(아래 날 + 기둥 + 굴대 둘)으로 합쳤어요. 위 날과 캠은 이 굴대 둘레를 돌고, 꼬치는 굴대 속을 지나 앞 고리를 받쳐요.",
        f"위 날 굴대는 구멍 {P_H} 에 두고, 캠 굴대는 위 날 굴대에서 모델과 같은 거리(왼쪽 {-SR[0]:.1f} mm, 아래 {-SR[1]:.1f} mm)에 두었어요. 그래서 캠 굴대는 뒤판 구멍과 맞지 않아요. "
        f"두 굴대가 받침과 한 몸이라 굴대 자리는 구멍에 묶이지 않아요. 캠 꼬치는 뒤판 앞면에 닿기만 하고, 받침은 위 날 꼬치({P_H})와 짧은 고정 꼬치({F_H}) 둘로 뒤판에 붙여요.",
        "무대에서는 모델보다 조금 높게 두었어요. 캠이 가장 낮게 내려와도 바닥판과 30 mm 넘게 떨어져서, 캠과 바닥판 사이에 손가락이 끼지 않아요.",
        "날은 뭉툭하게 만들었어요. 날은 두께가 아래 날 7 mm, 위 날 12 mm 인 납작한 면이고 모서리는 둥글어서 종이도 못 잘라요. 모델은 두 날이 붙어서 스치지만, 여기는 앞뒤로 5 mm 띄웠어요(위 날이 굴대 위에서 기울어도 2 mm 넘게 떨어져요). "
        "그래서 날이 엇갈릴 때도 서로 닿지 않아요. 그래도 닫히는 날 사이에 손가락을 넣으면 끼일 수 있으니 넣지 않아요.",
        "위 날의 긴 팔은 모델보다 두껍게(끝 25 mm) 만들고 날 쪽에는 창(무게를 줄이려고 뚫은 구멍)을 뚫었어요. 얇은 팔은 굽고, 속이 꽉 찬 날은 무겁기 때문이에요. 위 날은 무게 중심이 핀보다 왼쪽에 있어서 제 무게로 캠을 따라 내려와요. "
        "긴 팔 밑면의 앞쪽 절반은 1.2 mm 깎아 높여서 캠이 뒤쪽 절반에만 닿아요. 억지로 돌릴 때 굴대를 구부리려는 힘이 뒤판 가까이에 걸리게 하려는 거예요.",
        f"캠은 앞뒤로 두꺼운 원판({CAM_T:.1f} mm)이에요. 위 날 두께(12 mm)를 받치고, 캠 굴대를 앞에서 막는 판과 손잡이 구멍을 한 몸으로 만들려고요. 속은 바퀴살(가운데에서 바깥 테로 뻗은 살) 셋만 남기고 뒤에서 파냈어요.",
        f"손잡이는 모델에 없어요. 캠 굴대에서 {HR:g} mm 떨어진 곳에 꼬치 손잡이를 꽂았어요. 꽂은 손잡이 꼬치가 캠 구멍에 꼭 끼어 캠과 함께 돌아서 헛돌지 않아요. 무대를 눕혀 놓으면 위 날이 안 내려와서 캠이 헛돌아요.",
    ],
    note="받침은 뒷면을 바닥에 놓고 굴대가 위로 서게, 위 날은 앞면(작은 구멍 쪽)을 바닥에 놓고, 캠은 앞면(작은 구멍 쪽)을 바닥에 놓아 뒤가 열린 창이 위로 오게 뽑아요. 모두 서포트 없이 뽑혀요. "
         "위 날 구멍과 캠 구멍이 굴대 위에서 가볍게 돌아야 해요. 빡빡하면 구멍 안쪽을 사포로 살짝 다듬어요. 채움(속을 채우는 비율) 20퍼센트 이상, 벽 3겹(바깥 테두리를 세 번 찍는 두께)으로 해요. 굴대는 세워 뽑혀서 벽 3겹이 꼭 필요해요.",
)


# ═════════════════ 그림 ═════════════════
C_CAM = ("#cfe5ff", "#1d4ed8")
C_FRAME = ("#d3f0da", "#15803d")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")
PSI_FIG = -235.0          # 그림의 캠 자세(날이 거의 닫히는 때)


def frame2d():
    return frame_plan()


def upper2d(g):
    pl = upper_plan().difference(upper_window()).difference(circ(BORE_P / 2, 96))
    return affinity.translate(affinity.rotate(pl, g, origin=(0, 0)), PX, PY)


def cam2d(psi):
    g = cam_outline().difference(circ(BORE_C / 2, 96)).difference(K.fit_hole(HR, 0.0))
    return affinity.translate(affinity.rotate(g, psi, origin=(0, 0)), SX, SY)


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def draw():
    out = []
    f = K.Fig(1000, 1130)
    sc = 3.55
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(위)과 굴대를 세로로 자른 모습(아래)", "h", "start", px=True)
    oy = 66 + 168.0 * sc
    f.at(500, oy, sc)
    f.board(cols=None, rows=(1, 14))
    psi = PSI_FIG
    g = gamma_deg(psi)
    f.path(frame2d(), C_FRAME[0], C_FRAME[1], 1.2, 0.9)
    for pp, nm in ((-90.0, "벌어진"), (-270.0, "닫힌")):
        f.path(upper2d(gamma_deg(pp)), "none", "#d97706", 1.0, 1.0, "5 3")
    f.printed(upper2d(g), 0.93)
    f.path(cam2d(psi), C_CAM[0], C_CAM[1], 1.1, 0.6)
    f.path(affinity.translate(affinity.rotate(cam_outline(), psi, origin=(0, 0)), SX, SY), "none", C_CAM[1], 0.8, 1.0, "3 2")
    f.path(circ(HR, 128, SX, SY), "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.path(ring2d(PX, PY), C_RING[0], C_RING[1], 1.0)
    f.path(ring2d(SX, SY), C_RING[0], C_RING[1], 1.0)
    hx, hy = handle_pos(psi)
    f.path(circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy), "#c8a165", "#6b4f2a", 1.0)
    f.skewer_end(PX, PY, name=P_H, dy=-14.0)
    f.skewer_end(SX, SY, name="", dy=-14.0)
    f.skewer_end(FX, FY, name=F_H, dy=-12.0)
    f.arc_arrow(SX, SY, 12.0, 200, -60)
    f.label(hx, hy, -96.0, 24.0, "손잡이 꼬치", "start")
    ccx, ccy = SX + CAM_E * math.cos(math.radians(psi)), SY + CAM_E * math.sin(math.radians(psi))
    f.label(ccx - 12.0, ccy - 12.0, -86.0, 44.0, "편심 캠", "end")
    f.label(-40.0, PY + 28.0, -78.0, PY + 52.0, "위 날의 긴 팔", "start")
    f.label(PX + 32.0, PY + 26.0, PX + 42.0, PY + 52.0, "위 날의 날", "start")
    f.label(PX + 60.0, PY - 15.0, PX + 74.0, PY - 38.0, "아래 날(받침과 한 몸)", "start")
    f.label(PX - 6.0, PY + 10.0, PX - 36.0, PY + 52.0, "받침 굴대", "start")
    f.text(-15.0, PY - 62.0, "주황 점선 = 날이 벌어졌을 때·닫혔을 때 위 날", "s", "start")
    # 옆 자름면 두 개
    s2 = 3.0
    y_top = 128.0
    oy2 = oy + 62.0 + y_top * s2 - 4.0
    for k, (x0, nm, ox_) in enumerate(((PX, "위 날 굴대", 150), (SX, "캠 굴대", 620))):
        f.at(ox_, oy2 + 0.0, s2)
        f.text(ox_ - 40, oy + 36 + (0 if True else 0), f"{nm}(구멍 {names_of(x0)})를 세로로 자른 모습", "t", "start", px=True) if False else None
        d0 = -K.BOARD_T
        f.path(box(d0, 8.0, 0.0, y_top), "#e8d3b0", "#9a7b4f", 1.0)
        m_fr = frame_solid()
        cy = PY if k == 0 else SY
        for g_ in _slices(side_sec(m_fr, x0)):
            f.path(g_, C_FRAME[0], C_FRAME[1], 1.0, 0.95)
        if k == 0:
            for g_ in _slices(side_sec(upper_solid(g), x0)):
                f.printed(g_, 0.95)
            f.path(side_sec(p_skewer(), x0), C_SK[0], C_SK[1], 1.0)
            for g_ in _slices(side_sec(p_ring(), x0)):
                f.path(g_, C_RING[0], C_RING[1], 1.0)
        else:
            for g_ in _slices(side_sec(cam_solid(psi), x0)):
                f.path(g_, C_CAM[0], C_CAM[1], 1.0, 0.95)
            f.path(side_sec(s_skewer(), x0), C_SK[0], C_SK[1], 1.0)
            for g_ in _slices(side_sec(s_ring(), x0)):
                f.path(g_, C_RING[0], C_RING[1], 1.0)
    f.at(150, oy2, s2)
    f.text(70, oy2 - y_top * s2 - 16, f"위 날 굴대({P_H})를 세로로 자른 모습(왼쪽이 뒤판)", "t", "start", px=True)
    f.label(-3.0, 30.0, -5.0, 52.0, "뒤판", "start", "s")
    f.label(PT / 2, PY - 22.0, 6.0, PY - 52.0, "받침 판", "start", "s")
    f.label((D_UP0 + D_UP1) / 2, PY + H_UP + 2.0, 28.0, PY + H_UP + 14.0, "위 날", "start", "s")
    f.label(P_RING0 + 1.0, PY + 6.0, 36.0, PY + 22.0, "고리", "start", "s")
    f.label(P_SK - SK_BACK - 2.0, PY, 52.0, PY - 20.0, "꼬치", "start", "s")
    f.at(620, oy2, s2)
    f.text(560, oy2 - y_top * s2 - 16, "캠 굴대를 세로로 자른 모습(꼬치는 뒤판 앞면에 닿음)", "t", "start", px=True)
    f.label((D_CAM0 + D_CAMF) / 2, SY + 20.0, 36.0, SY + 36.0, "캠", "start", "s")
    f.label(C_RING0 + 1.0, SY + 6.0, 40.0, SY - 14.0, "고리", "start", "s")
    f.label(PT / 2, SY - 8.0, 12.0, SY - 34.0, "받침 판과 굴대", "start", "s")
    y_note = oy2 + 30
    K.notes(f, y_note, [
        "초록 = 받침(아래 날·기둥·굴대 둘 한 몸), 주황 빗금 = 위 날, 파랑 = 편심 캠(점선 = 원판 모양), 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 위 날 굴대 {P_H}({P_SK} mm), 받침 고정 {F_H}({F_SK} mm), 캠 굴대({S_SK} mm, 뒤판 앞면에 닿기만 해요).",
        f"손잡이 꼬치({H_SK} mm)는 캠 앞면의 구멍에 꽂아요. 회색 점선 동그라미 = 손잡이가 도는 길(캠 축에서 {HR:g} mm).",
        f"캠이 한 바퀴 돌면 긴 팔 끝이 {ARM_LIFT:.0f} mm 올랐다 내려오고, 날 끝은 {TIP_DROP:.0f} mm 내려왔다 올라가요. 그림은 캠이 거의 닫힐 때(날 끝이 아래 날 앞을 스치기 직전)의 모습이에요.",
        f"두 날은 앞뒤로 {D_UP0 - PT:g} mm 떨어져 있고, 날이 뭉툭해서(두께 {PT:g}·{UP_T:g} mm, 모서리 둥글림) 종이도 안 잘려요. 그래도 닫히는 날 사이와 긴 팔 밑에 손가락을 넣지 않아요.",
    ], x=20)
    f.h = y_note + 5 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def names_of(x):
    return P_H if abs(x - PX) < 1e-6 else ""


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 2.9
    f.text(20, 58, "① 받침 1개 (뒷면이 바닥, 굴대가 위)", "t", "start", px=True)
    f.at(20 + 125 * s1, 100 + 12 * s1, s1)
    fp = affinity.translate(frame_plan(), -PX, -PY)
    f.path(fp, C_FRAME[0], C_FRAME[1], 1.1)
    f.path(circ(DP / 2, 64), "#bbf7d0", C_FRAME[1], 1.1)
    f.path(circ(DC / 2, 64, SR[0], SR[1]), "#bbf7d0", C_FRAME[1], 1.1)
    f.path(circ(K.FIT_D / 2, 32), "#ffffff", C_FRAME[1], 0.9)
    f.path(circ(K.FIT_D / 2, 32, SR[0], SR[1]), "#ffffff", C_FRAME[1], 0.9)
    f.dimension(SR[0], SR[1] - 26.0, 0.0, SR[1] - 26.0, f"굴대 사이 가로 {-SR[0]:g}", (0, 13))
    f.line(18.0, 0.0, 18.0, SR[1], "dim", True, True)
    f.text(20.0, SR[1] / 2, f"세로 {-SR[1]:g}", "s", "start")
    f.label(0.0, DP / 2, 10.0, 22.0, f"굴대 지름 {DP:g}(높이 {P_TIP:g})", "start", "s")
    f.label(SR[0], SR[1] + DC / 2, SR[0] + 14.0, 22.0, f"캠 굴대 지름 {DC:g}(높이 {C_TIP:g})", "start", "s")
    f.label(40.0, -8.0, 50.0, -30.0, f"아래 날 두께 {PT:g}(모서리 둥글림 {EDGE_R:g})", "start", "s")
    f.text(20, 330, f"판 두께 {PT:g} mm, 굴대 뿌리 턱 높이 {COL_H:g} mm(위 날이 턱 위에 앉아 아래 날과 {D_UP0 - PT:g} mm 떨어져요)", "s", "start", px=True)
    s2 = 2.9
    f.text(20, 372, "② 위 날 1개 (앞면 = 작은 구멍 쪽이 바닥)", "t", "start", px=True)
    f.at(20 + 135 * s2, 400 + 38 * s2, s2)
    f.printed(upper_plan().difference(upper_window()).difference(circ(BORE_P / 2, 96)), 0.95)
    f.dimension(-ARM_END + 3.0, -H_UP - 6.0, 0.0, -H_UP - 6.0, f"긴 팔 {arm_len_():.0f}", (0, 13))
    f.dimension(0.0, -H_UP - 6.0, BLADE_END, -H_UP - 6.0, f"날 {blade_len_():.0f}", (0, 13))
    f.label(0.0, 0.0, 6.0, 46.0, f"굴대 구멍 지름 {BORE_P:g}(받침 길이 {BORE_LEN:g})", "start", "s")
    f.text(20, 400 + 52 * s2 + 60, f"두께 {UP_T:g} mm(앞 막음 {CAP_T:g} mm에 꼬치 구멍 지름 {LIP_HOLE:g}), 날 쪽에 창(속 비움), 긴 팔 밑면 앞쪽 {D_UP1 - D_STEP:g} mm 는 {STEP_H:g} mm 들림", "s", "start", px=True)
    s3 = 3.1
    x3, y3 = 830, 520
    f.text(700, 372, "③ 편심 캠 1개 (앞면이 바닥)", "t", "start", px=True)
    f.at(x3, y3, s3)
    f.path(cam_outline().difference(circ(BORE_C / 2, 96)).difference(K.fit_hole(HR, 0.0)), C_CAM[0], C_CAM[1], 1.0)
    f.path(cam_pockets(), "#ffffff", C_CAM[1], 0.8, 0.9, "3 2")
    f.path(K.fit_hole(HR, 0.0), "#ffffff", C_CAM[1], 1.0)
    f.path(circ(BORE_C / 2, 64), "#ffffff", C_CAM[1], 1.0)
    f.text(x3, y3 + 3.1 * 36 + 18, f"원판 지름 {2 * CAM_R:.1f}, 축은 가운데에서 {CAM_E:.1f} 비껴요", "s", px=True)
    f.text(x3, y3 + 3.1 * 36 + 36, f"두께 {CAM_T:.1f} mm, 앞 막음 {LIP_T:g} mm(뒤에서 판 창이 열려 있어요)", "s", px=True)
    f.text(x3, y3 + 3.1 * 36 + 54, f"손잡이 구멍: 축에서 {HR:g}, 깊이 {D_CAMF - H_D0:.1f}", "s", px=True)
    f.text(x3, y3 + 3.1 * 36 + 72, f"가운데 구멍 지름 {BORE_C:g}", "s", px=True)
    x0, y0 = 20, 700
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 32 + 44 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": " + sk.get("where", "캠 앞면의 손잡이 구멍")), "t", "start", px=True)
        f.text(x0 + 8, yy + 18, sk["use"], "s", "start", px=True)
    yb = y0 + 32 + 44 * len(SKEWERS) + 10
    f.text(x0, yb, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(위 날 앞, 캠 앞). 두꺼운 것: 없음. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yb + 24, f"모두 256 mm 출력판 안에 들어가요(가장 큰 위 날 {arm_len_() + blade_len_():.0f} mm).", "s", "start", px=True)
    f.h = yb + 50
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def arm_len_():
    return -upper_section().bounds[0]


def blade_len_():
    return upper_section().bounds[2]


def draw_steps():
    psi = PSI_FIG
    g = gamma_deg(psi)
    fr = frame2d()
    up = upper2d(g)
    cam = cam2d(psi)
    rg = [ring2d(PX, PY), ring2d(SX, SY)]
    hx, hy = handle_pos(psi)
    hand = circ(K.SKEWER_D / 2 + 0.4, 24, hx, hy)
    st_title = "굴대 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    skp = [P_H]
    core = circ(K.SKEWER_D / 2 + 0.4, 24, SX, SY)
    steps = [
        dict(cap=f"꼬치를 표대로 잘라요({H_SK}·{S_SK}·{P_SK}·{F_SK} mm 1개씩). 무대를 뒤로 눕혀요.", text=[(0.0, 100.0, "뒤판이 위를 봐요")]),
        dict(cap=f"받침을 {P_H}·{F_H} 구멍에 맞추고 {F_SK} mm 꼬치를 {F_H} 에 꽂아요.", new=[fr], sk=[F_H]),
        dict(cap="캠을 캠 굴대에 끼워요. 손잡이 구멍이 앞으로 와요.", new=[cam], old=[fr], sk_old=[F_H]),
        dict(cap="위 날을 위 날 굴대에 끼우고 긴 팔을 캠 위에 얹어요.", new=[up], old=[fr, cam], sk_old=[F_H]),
        dict(cap=f"{P_SK} mm 꼬치는 {P_H} 구멍까지, {S_SK} mm 꼬치는 캠 굴대 속으로 뒤판 앞면까지 꽂아요.", new=[core], old=[fr, cam, up], sk=skp, sk_old=[F_H],
             stack=base_stack + [("받침 판", PT, "old"), ("턱", COL_H, "old"), ("위 날", UP_T, "old")], stack_title=st_title),
        dict(cap="얇은 고리 둘을 꼬치에 끼워 위 날과 캠 앞에 대요.", new=rg, old=[fr, cam, up, core], sk_old=skp + [F_H],
             stack=base_stack + [("받침 판", PT, "old"), ("턱", COL_H, "old"), ("위 날", UP_T, "old"), ("", 0.3, "gap"), ("고리", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"{H_SK} mm 손잡이 꼬치를 캠 앞면의 구멍에 꽂아요.", new=[hand], old=[fr, cam, up, core] + rg, sk_old=skp + [F_H]),
        dict(cap="무대를 세우고 손잡이를 시계 방향으로 돌려요. 날이 닫혔다 벌어져요.", old=[fr, cam, up, hand, core] + rg, sk_old=skp + [F_H],
             spin=[(SX, SY, 40.0, 120, 200)], arrows=[(PX + 40.0, PY + 28.0, PX + 40.0, PY + 16.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=None, rows=(1, 14), turn=0, per_row=3, pw=330,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 그림은 무대를 세운 모습으로 그렸어요."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    c3 = -90.0
    g3 = gamma_deg(c3)
    S = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-32, el=16, zoom=1.0),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[dict(kind="print", file="130-frame.stl", solid=frame_solid()), dict(kind="skewer", len=F_SK, at=F_H, solid=f_skewer())]),
            dict(text=S[2], add=[dict(kind="print", file="130-cam.stl", solid=cam_solid(c3))]),
            dict(text=S[3], add=[dict(kind="print", file="130-upper.stl", solid=upper_solid(g3))]),
            dict(text=S[4], add=[dict(kind="skewer", len=P_SK, at=P_H, solid=p_skewer()), dict(kind="skewer", len=S_SK, solid=s_skewer())]),
            dict(text=S[5], add=[dict(kind="ring", t=2, solid=p_ring()), dict(kind="ring", t=2, solid=s_ring())]),
            dict(text=S[6], add=[dict(kind="skewer", len=H_SK, solid=handle_solid(c3))]),
            dict(text=S[7], add=[]),
        ])
