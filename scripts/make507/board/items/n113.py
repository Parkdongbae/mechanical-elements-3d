# 113 랙과 피니언(구멍판·출력만으로) — 작은 톱니바퀴(피니언)를 손잡이로 좌우로 흔들면, 그 위에 걸린 곧은 톱니 막대(랙, 탁자 판 달림)가
# 꼬치 둘을 따라 곧게 왕복해요. 3D 모델 src/mm507/models/m113.ts, 키트 src/mm507/kit/k113.ts(K113·k113State·rackTable113),
# 설계표 docs/mm507-sheets/113.md 를 따라 만들었어요. 좌표 mm = 모델 × 50.
#
# 원본(모델): 피니언 이 18개(모듈 0.045), 랙 이 14개, 탁자 판, 피니언이 ±42.4° 흔들려 탁자가 ±15 mm 왕복(피치 반지름 × 각).
#   판 밑을 굴림 바퀴 4개와 벽 굴대 받침 둘이 받쳐요. 피니언이 위로 미는 힘(압력각)을 판의 무게와 바퀴가 받아요.
# 출력으로 바꾼 곳(GUIDE simplify 에 학생 말로):
#   · 굴림 바퀴 4개와 벽 굴대 받침 둘 대신, 랙 막대에 긴 홈을 뚫어 꼬치 둘(H8, N8)에 끼운 출력 롤러(굴림통) 둘에 얹었어요(안내 두 곳).
#     홈 벽이 꼬치에 바로 미끄러지면 이가 위로 미는 힘(압력각) 때문에 모든 접촉 마찰 0.70 에서 잠겨요(미끄럼 안내로는 넘을 수 없는 한계).
#     롤러가 구르면 꼬치 둘레 마찰이 롤러 반지름 비만큼 줄어 잠김이 멀어져요. 홈 끝이 롤러에 닿는 곳이 멈춤이에요.
#   · 피니언은 받침틀에 한 몸으로 선 고정 굴대(지름 10)에 꿰어 돌아요(피니언 구멍 길이 17.5 로 덜 기울게). 앞에서 다리(두 꼬치에 걸친 판)가 막아요.
#   · 손잡이(원본엔 없음): 피니언 한 곳에 꼬치 손잡이 구멍을 한 몸으로 달았어요. 모듈·잇수·이 수는 원본 그대로예요.
#
# 좌표(mm): x 오른쪽 +, y 위 +(바닥판 윗면 8), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0).
# 피니언 축 K4 (0, 50), 랙 피치선 y = 70.25, 안내 꼬치 H8(−30, 90)·N8(30, 90).
# 앞뒤(z) 쌓기: 받침틀 0~4.5(꼬치 자리 0~10, 고정 굴대 0~23) · 피니언 통 5.9~10.4 · 피니언·랙 10.4~23.4 · 롤러 10.5~24.5 · 다리 25~29 · 고리 29.4~31.4
#   · 안내 꼬치 끝 37 · 손잡이 꼬치 15.4~55.4
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

import core as K

NO = 113
NAME = "랙과 피니언"
MODEL = "m113"

DEG = math.pi / 180

# ═════════════════ 3D 모델 값(K113, × 50 mm) ═════════════════
M_MOD = 0.045 * K.UNIT                 # 모듈 2.25
M_ZP, M_ZR = 18, 14                    # 피니언 이 18개, 랙 이 14개
M_STROKE = 0.3 * K.UNIT                # 탁자 왕복 반폭 15
M_SWING = (0.3 / 0.405) * 180 / math.pi   # 피니언 흔들림 ±42.4°
M_BLOCK = 2.23 * K.UNIT                # 랙 덩어리 길이 111.5(이 14개 + 양끝 여유)
M_PLATE = 3.6 * K.UNIT                 # 판 길이 180
M_PLATE_T = 0.08 * K.UNIT              # 판 두께 4
M_BODY = 0.2 * K.UNIT                  # 랙 몸통 높이 10

# ═════════════════ 맞물림 치수 ═════════════════
M = M_MOD                              # 모듈(원본과 같음)
Z_P, Z_R = M_ZP, M_ZR                  # 잇수(원본과 같음)
RP = Z_P * M / 2                       # 피니언 피치 반지름 20.25
RB = RP * math.cos(20 * DEG)           # 기초원 반지름(이가 미는 힘이 닿는 길)
PC = math.pi * M                       # 랙 이 간격 7.07 (피니언 한 이 = 20도)
BL_P = 0.55                            # 피니언 이 두께에서 뺀 틈(피치원 위)
BL_R = 0.55                            # 랙 이 두께에서 뺀 틈(피치선 위)
BACKLASH = BL_P + BL_R                 # 한 쌍의 이 사이 옆 틈(합) 1.1 mm
RA = RP + 0.80 * M                     # 피니언 이끝 반지름 22.05(이끝 두께 1.2 mm 의 1.1배 넘게 약간 낮춤)
RF = RP - 1.5 * M                      # 피니언 이뿌리 반지름 16.9(꼬치 놀음에도 랙 이끝이 바닥에 안 닿게 깊게 팜)
ADD_R = 0.9 * M                              # 랙 이끝이 피치선에서 피니언 쪽으로 나온 높이
DED_R = 1.4 * M                        # 랙 이뿌리 깊이(피치선에서 바깥쪽으로)
T_P = math.pi * M / 2 - BL_R           # 랙 이 두께(피치선) 3.23
TAN20 = math.tan(20 * DEG)
PHASE = 10.0                           # 피니언 이 하나의 가운데가 위(90도)를 보게 돌린 각(피니언 각 0 = 판화 가운데 자세)

# ═════════════════ 구멍판 자리 ═════════════════
AX_H = "K4"
AX = K.hole(AX_H)                      # 피니언 축 (0, 50) — 꼬치는 안 꽂아요(굴대가 받침틀 구멍에 끼어요)
PIN_H = ("H8", "N8")                   # 랙 안내 꼬치(롤러를 꿰어요)
PINS = [K.hole(h) for h in PIN_H]
PIN_X = PINS[1][0]                     # 30
Y_G = PINS[0][1]                       # 90
YP = AX[1] + RP                        # 랙 피치선 높이 70.25
ROLL_PLAY = (K.TURN_D - K.SKEWER_D) / 2    # 롤러 구멍과 꼬치 틈 한쪽 0.2
R_ROLL = 6.0                           # 롤러 반지름(바깥 지름 12)
Z_ROLL = (10.5, 24.5)                  # 롤러 앞뒤(받침틀 꼬치 자리 앞면 10 과 다리 뒷면 25 사이)
SLOT_GAP = 0.2                         # 홈 벽과 롤러 틈 한쪽

STOP = 16.0                            # 랙이 한쪽으로 갈 수 있는 거리(원본은 15)
SLOT_HW = R_ROLL + SLOT_GAP            # 홈 반폭 6.2
SLOT_C = PIN_X + STOP - SLOT_GAP       # 홈 양 끝 둥근 곳의 가운데 ±(롤러가 가운데일 때 홈 끝이 롤러에 닿는 자리 = 멈춤 16)
RPLAY = SLOT_GAP + ROLL_PLAY           # 랙이 위아래로 놀 수 있는 양 0.4(홈 틈 + 롤러 구멍 틈)
SLOT_DY = Y_G - YP                     # 랙 피치선에서 홈 가운데까지 19.75
BAR_X = 7 * PC + 7.0                   # 랙 덩어리 반길이 56.5(원본 111.5 의 반)
Y_ROOT = YP + DED_R                    # 랙 이뿌리 선
Y_TIP = YP - ADD_R                     # 랙 이끝 선(피치선보다 피니언 쪽 2.25)
Y_BODY = Y_G + SLOT_HW + 2.8           # 몸통 윗면 99
PL_T = M_PLATE_T                       # 판 두께 4
PL_HB, PL_HT = 82.5, 85.0              # 판 반길이(아랫변·윗변: 양 끝이 비스듬)
LW_Y = (Y_ROOT + 2.5, Y_G - SLOT_HW - 2.5)  # 랙 몸통 살 빼기 창(이뿌리 선과 홈 사이) 높이 범위
LW_X = [(-48.0, -25.5), (-22.5, -1.5), (1.5, 22.5), (25.5, 48.0)]   # 창 넷(사이 살 3 mm)

# 손잡이(피니언 한 몸)
HR = 22.0                              # 손잡이 구멍이 축에서(18 mm 이상, 다리와 손가락 자리 때문에 22)
PAD_A0 = -20.0                         # 피니언 각 0 에서 손잡이 구멍이 있는 방향(오른쪽 아래)
PAD_R = 5.2
POST_D = 10.0                          # 받침틀 고정 굴대 지름
BORE_D = POST_D + 0.4                  # 피니언 구멍(한쪽 0.2)
WIN_R, WIN_C = 3.0, 11.4               # 피니언 바퀴살 창
HUB_R = BORE_D / 2 + 2.5               # 피니언 뒤 통 바깥 반지름

# ═════════════════ 앞뒤(z) ═════════════════
Z_FRB = (0.0, 4.5)                     # 받침틀 얇은 판(굴대 밑판·막대)
Z_FR = (0.0, 10.0)                     # 받침틀 꼬치 자리(두꺼운 곳)
POST_CH = 1.0                          # 굴대 뿌리 45도 둥글림(모따기) 크기
Z_POST = (0.0, 23.0)                   # 고정 굴대(받침틀 한 몸)
Z_HUB0 = Z_FRB[1] + POST_CH + 0.4      # 피니언 뒤 통 뒤 끝 5.9(굴대 뿌리 모따기와 0.4 띄움)
Z_PN = (10.4, 23.4)                    # 피니언
Z_RK = (10.4, 23.4)                    # 랙
Z_BR = (25.0, 29.0)                    # 다리
Z_RING = (29.4, 31.4)
Z_HH = 15.4                            # 손잡이 구멍 곧은 바닥(그 아래는 45도 원뿔)
SK_PIN = (45, -8.0, 37.0)
SK_HAN = (40, Z_HH, Z_HH + 40.0)
SKEWERS = [
    dict(len=45, count=2, use="랙 안내 꼬치(받침틀·롤러·다리를 꿰어요, 앞에 얇은 고리 1개씩, 뒤로 2 mm)", at=list(PIN_H)),
    dict(len=40, count=1, use="손잡이(피니언 손잡이 구멍에 끝까지 꽂아요)", at=[]),
]
RINGS = {2: 2, 4: 0}
BUY = []

G_ACC = 9.81e-3                        # 뉴턴 / 그램
RHO_PLA = 1.24e-3
FILL = 0.55
EPS2 = 1e-4                            # 평면 겹침 허용(제곱 mm)
HAND = 10.0                            # 손 힘(뉴턴)


# ═════════════════ 도우미 ═════════════════
def vol(m):
    return float(m.volume())


def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지(048 방식)"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _ang(x, y):
    return math.atan2(y, x) / DEG


# ═════════════════ 피니언 ═════════════════
HP = (HR * math.cos(PAD_A0 * DEG), HR * math.sin(PAD_A0 * DEG))     # 피니언 각 0 에서 손잡이 구멍(축 기준)


@lru_cache(None)
def gear_outline():
    """이 18개 인벌류트 기어 윤곽(구멍·손잡이 없음), 피니언 각 0 에서 이 하나가 위를 봐요"""
    g = K.CM.involute_gear(Z_P, M, s=math.pi * M / 2 - BL_P, ra=RA, rf=RF)
    return affinity.rotate(g, PHASE, origin=(0, 0))


@lru_cache(None)
def pinion_plan():
    """피니언 평면(축 기준): 이 18개 + 손잡이 둘레 돋음 − 바퀴살 창 넷. 굴대·손잡이 구멍은 입체에서"""
    g = unary_union([gear_outline(), circ(PAD_R, HP, 64)])
    wins = unary_union([circ(WIN_R, (WIN_C * math.cos((45 + 90 * k) * DEG), WIN_C * math.sin((45 + 90 * k) * DEG)), 48) for k in range(4)])
    return g.difference(wins).buffer(0)


@lru_cache(None)
def pinion_asm():
    """피니언 + 뒤 통 + 손잡이 구멍(한 몸), 가운데에 고정 굴대가 지나는 구멍. 자기 좌표: 원점 = 축, z 는 뒤판 앞면에서 앞으로"""
    r = K.FIT_D / 2
    body = K.prism(pinion_plan(), *Z_PN) + _cyl(HUB_R, Z_HUB0, Z_PN[0] + 0.5, 0.0, 0.0, 96)
    hole = _cyl(r, Z_HH, Z_PN[1] + 1.0, *HP, 48) + mf.Manifold.cylinder(r + 0.1, 0.0, r + 0.1, 48).translate((HP[0], HP[1], Z_HH - r))
    return body - hole - _cyl(BORE_D / 2, Z_HUB0 - 1.0, Z_PN[1] + 1.0, 0.0, 0.0, 96)


Z_PIVOT = (Z_HUB0 + Z_PN[1]) / 2       # 피니언 구멍(굴대에 닿는 길이)의 가운데


def pinion_solid(phi=0.0, dx=0.0, dy=0.0, tilt=0.0, tilt_axis="x", dz=0.0, with_handle=False):
    """조립 자리의 피니언(피니언 각 phi 도, 반시계 +). 놀음 dx·dy, 굴대 위에서 기운 각 tilt(도, 구멍 가운데를 축으로), 앞뒤 놀음 dz. with_handle: 손잡이 꼬치도 한 덩이로 움직임"""
    m = pinion_asm()
    if with_handle:
        m = m + _sk(HP[0], HP[1], SK_HAN[1], SK_HAN[2])
    m = m.rotate((0.0, 0.0, phi))
    if tilt:
        m = m.translate((0.0, 0.0, -Z_PIVOT)).rotate((tilt if tilt_axis == "x" else 0.0, tilt if tilt_axis == "y" else 0.0, 0.0)).translate((0.0, 0.0, Z_PIVOT))
    return m.translate((AX[0] + dx, AX[1] + dy, dz))


def pinion_print():
    """앞면(z 23.4)이 바닥, 뒤 통이 위로 서게(서포트 없음: 손잡이 구멍 바닥은 45도 원뿔)"""
    return _place(pinion_asm().rotate((180.0, 0.0, 0.0)))


def handle_xy(phi=0.0):
    a = (PAD_A0 + phi) * DEG
    return (AX[0] + HR * math.cos(a), AX[1] + HR * math.sin(a))


def handle_solid(phi=0.0):
    return _sk(*handle_xy(phi), SK_HAN[1], SK_HAN[2])


# ═════════════════ 랙(탁자 판 달림) ═════════════════
def _w(y):
    """랙 이의 반폭(높이 y, 피치선 위 YP)"""
    return T_P / 2 + (y - YP) * TAN20


@lru_cache(None)
def rack_plan():
    """랙 막대 평면(랙 가운데 x = 0, 조립 y): 이 14개(아래로) + 몸통 + 탁자 판 − 긴 홈. 이 가운데 x = (i + 0.5) 피치"""
    teeth = []
    for i in range(-Z_R // 2, Z_R // 2):
        xc = (i + 0.5) * PC
        teeth.append(Polygon([(xc - _w(Y_ROOT + 0.3), Y_ROOT + 0.3), (xc - _w(Y_TIP), Y_TIP), (xc + _w(Y_TIP), Y_TIP), (xc + _w(Y_ROOT + 0.3), Y_ROOT + 0.3)]))
    body = box(-BAR_X, Y_ROOT, BAR_X, Y_BODY)
    plate = Polygon([(-PL_HB, Y_BODY - 0.5), (PL_HB, Y_BODY - 0.5), (PL_HT, Y_BODY + PL_T), (-PL_HT, Y_BODY + PL_T)])
    slot = K.stadium((-SLOT_C, Y_G), (SLOT_C, Y_G), 2 * SLOT_HW)
    wins = unary_union([box(x0 + 1.0, LW_Y[0] + 1.0, x1 - 1.0, LW_Y[1] - 1.0).buffer(1.0, 16) for x0, x1 in LW_X])
    return unary_union([body, plate] + teeth).difference(slot).difference(wins).buffer(0)


@lru_cache(None)
def rack_asm():
    return K.prism(rack_plan(), *Z_RK)


def rack_solid(s=0.0, dy=0.0, dz=0.0, tilt=0.0):
    """조립 자리의 랙(가운데 s, 위로 dy, 앞으로 dz). tilt 도: 홈 틈·롤러 틈 때문에 두 안내 꼬치 선(높이 Y_G, 두께 가운데)을 축으로 앞뒤로 기운 각"""
    m = rack_asm()
    if tilt:
        zc = (Z_RK[0] + Z_RK[1]) / 2
        m = m.translate((0.0, -Y_G, -zc)).rotate((tilt, 0.0, 0.0)).translate((0.0, Y_G, zc))
    return m.translate((s, dy, dz))


def rack_print():
    return _place(rack_asm())


# ═════════════════ 받침틀(고정 굴대 한 몸) · 롤러 · 다리 ═════════════════
FR_HUB, FR_POST, FR_BAR = 8.5, 7.0, 10.0
BR_POST, BR_BAR, BR_TAIL, BR_TAB = 6.5, 9.0, 8.0, 7.0


def _frame_holes(g):
    return g.difference(K.fit_hole(*PINS[0])).difference(K.fit_hole(*PINS[1])).buffer(0)


@lru_cache(None)
def frame_thick_plan():
    """받침틀에서 두꺼운(길이 10) 곳: 꼬치 자리 둘(롤러 뒷면을 받쳐요)"""
    return _frame_holes(unary_union([circ(FR_POST, PINS[0]), circ(FR_POST, PINS[1])]))


@lru_cache(None)
def frame_plan():
    """받침틀 전체 윤곽(굴대 밑판 + 꼬치 자리 둘 + 이어 주는 얇은 막대 둘)"""
    return _frame_holes(unary_union([circ(FR_HUB, AX), circ(FR_POST, PINS[0]), circ(FR_POST, PINS[1]),
                                     LineString([AX, PINS[0]]).buffer(FR_BAR / 2, 32), LineString([AX, PINS[1]]).buffer(FR_BAR / 2, 32)]))


@lru_cache(None)
def post_solid():
    """고정 굴대(지름 10) + 뿌리 45도 모따기(받침틀 밑판 윗면에서 1 mm). 조립 자리"""
    r = POST_D / 2
    ch = mf.Manifold.cylinder(POST_CH + 0.1, r + POST_CH + 0.1, r, 96).translate((AX[0], AX[1], Z_FRB[1] - 0.1))   # 밑판 속 0.1 부터
    return _cyl(r, Z_FRB[1] - 0.1, Z_POST[1], AX[0], AX[1], 96) + ch


@lru_cache(None)
def frame_asm():
    thin = frame_plan().difference(frame_thick_plan()).buffer(0)        # 얇은 막대(두꺼운 곳과 옆면이 딱 맞닿음)
    return K.prism(frame_thick_plan(), *Z_FR) + K.prism(thin, *Z_FRB) + post_solid()


def frame_print():
    return _place(frame_asm())


@lru_cache(None)
def roller_asm():
    """롤러(굴림통) 하나, 자기 좌표: 원점 = 꼬치"""
    return _cyl(R_ROLL, *Z_ROLL, 0.0, 0.0, 96) - _cyl(K.TURN_D / 2, Z_ROLL[0] - 1, Z_ROLL[1] + 1, 0.0, 0.0, 64)


def roller_solid(p, dx=0.0, dy=0.0):
    return roller_asm().translate((p[0] + dx, p[1] + dy, 0.0))


def roller_print():
    return _place(roller_asm())


@lru_cache(None)
def bridge_plan():
    g = unary_union([circ(BR_POST, PINS[0]), circ(BR_POST, PINS[1]), box(PINS[0][0], Y_G - BR_BAR / 2, PINS[1][0], Y_G + BR_BAR / 2),
                     box(-BR_TAIL / 2, AX[1], BR_TAIL / 2, Y_G), circ(BR_TAB, AX)])
    return g.difference(K.fit_hole(*PINS[0])).difference(K.fit_hole(*PINS[1])).buffer(0)


@lru_cache(None)
def bridge_asm():
    return K.prism(bridge_plan(), *Z_BR)


def bridge_print():
    return _place(bridge_asm())


PARTS = [
    dict(file="113-pinion.stl", label="피니언(이 18개) + 손잡이 구멍(한 몸), 가운데 굴대 구멍", count=1, make=pinion_print,
         pose="앞면(손잡이 구멍이 열린 평평한 면)을 바닥에 놓고 뒤 통이 위로 서게 뽑아요. 허공을 받쳐 주는 가는 기둥인 받침(서포트)은 필요 없어요. 손잡이 구멍 바닥은 45도 원뿔이에요"),
    dict(file="113-rack.stl", label="랙 막대(이 14개 + 긴 홈 + 탁자 판)", count=1, make=rack_print, pose="납작하게 눕혀 뽑아요(받침 없음)"),
    dict(file="113-frame.stl", label="받침틀(고정 굴대 한 몸 + 꼬치 구멍 둘)", count=1, make=frame_print, pose="밑판을 바닥에 놓고 굴대가 위로 서게 뽑아요(받침 없음)"),
    dict(file="113-roller.stl", label="롤러(굴림통)", count=2, make=roller_print, pose="세워 뽑아요(받침 없음)"),
    dict(file="113-bridge.stl", label="다리(꼬치 구멍 둘 + 피니언 앞 막이, 곧 앞을 막는 부분)", count=1, make=bridge_print, pose="납작하게 눕혀 뽑아요(받침 없음)"),
]


# ═════════════════ 맞물림 흉내(실제 윤곽을 움직여 봄) ═════════════════
def pinion_at(phi, dx=0.0, dy=0.0):
    return affinity.translate(affinity.rotate(gear_outline(), phi, origin=(0, 0)), AX[0] + dx, AX[1] + dy)


@lru_cache(None)
def rack_zone():
    """랙 이 구간(피니언 둘레 ±34 mm 만 — 빠르게)"""
    return rack_plan().intersection(box(-BAR_X, Y_TIP - 1, BAR_X, Y_ROOT + 1)).buffer(0)


def rack_at(s, dy=0.0):
    return affinity.translate(rack_zone(), s, dy)


def ov2(phi, s, dy=0.0):
    """피니언(각 phi)과 랙(가운데 s, 위로 dy 비킴 = 두 축 사이가 dy 멀어짐)의 겹친 넓이"""
    return pinion_at(phi).intersection(rack_at(s, dy)).area


def s_ideal(phi):
    """맞물림 이상 위치: 랙은 피치 반지름 × 돈 각(라디안)만큼, 반시계면 왼쪽으로"""
    return -RP * phi * DEG


def free_rate(s, dy=0.0, hi=8.0):
    """랙을 s 에 붙들어 두고 피니언을 돌릴 때 안 걸리고 돌 수 있는 각 범위(도): (시계 쪽 한계, 반시계 쪽 한계), 이상 자리 기준"""
    phi0 = -s / RP / DEG
    out = []
    for sg in (-1, 1):
        if ov2(phi0 + sg * hi, s, dy) <= EPS2:
            out.append(sg * hi)
            continue
        lo, h = 0.0, hi
        for _ in range(28):
            mid = (lo + h) / 2
            if ov2(phi0 + sg * mid, s, dy) <= EPS2:
                lo = mid
            else:
                h = mid
        out.append(sg * lo)
    return out[0], out[1]


@lru_cache(None)
def idle_stats():
    """헛도는 각(랙을 잡아 두고 피니언이 놀 수 있는 각, 도): 이 한 피치 동안 0.5 mm 마다, 두 축 사이가 0.3 mm 가깝거나 먼 경우도"""
    out = {}
    for dy in (-0.3, 0.0, 0.3):
        w = []
        for i in range(0, 15):
            lo, hi = free_rate(i * PC / 14, dy)
            w.append(hi - lo)
        out[dy] = (min(w), max(w))
    return out


# ═════════════════ 한 이를 지나는 동안 실제 입체 겹침(촘촘히) ═════════════════
TILT = math.degrees(math.atan((BORE_D - POST_D) / (Z_PN[1] - Z_HUB0)))     # 피니언이 굴대 위에서 가장 기운 각(구멍 틈 0.4 ÷ 구멍 길이 17.5)
RTILT_SLOT = math.degrees(math.atan(2 * SLOT_GAP / (Z_RK[1] - Z_RK[0])))     # 랙이 홈 틈 안에서 롤러 위로 기운 각
RTILT_ROLL = math.degrees(math.atan(2 * ROLL_PLAY / (Z_ROLL[1] - Z_ROLL[0])))  # 롤러가 꼬치 위에서 기운 각
RTILT = RTILT_SLOT + RTILT_ROLL                                               # 둘이 같은 쪽으로 겹친 가장 큰 랙 기움
PIN_PLAY = 0.3                                                               # 피니언 축 놀음(굴대 구멍 틈 0.2 + 받침틀이 꼬치에 끼인 틈)
MESH_STEP = 0.1                                                              # 랙 이동 간격(mm)
FREE_NEED = 0.30                                                             # 가장 나쁜 자세에서도 남아야 하는 이 사이 틈(피치원 위 mm): 출력 오차 이 옆면 둘 × 0.15


def mesh_plane_play():
    """피니언이 굴대 위에서 기울 때 이 맞물리는 층(앞면까지)에서 축이 벗어나는 가장 큰 양(mm)"""
    return math.tan(TILT * DEG) * (Z_PN[1] - Z_PIVOT)


def free_window(s, pt=0.0, pax="x", rt=0.0, dyr=0.0):
    """랙을 s 에 두고(위로 dyr, 앞뒤로 rt 도 기움) 피니언(pax 축 둘레로 pt 도 기움)을 돌려, 입체가 전혀 안 겹치는(1e-6 세제곱 mm 이하) 피니언 각의 범위를
    맞물림 이상 각에서 잼(도). 범위의 두 끝 = 이가 힘을 전하는 옆면이 닿은 자리(앞으로 돌릴 때·거꾸로 돌릴 때). 안 겹치는 각이 없으면 None"""
    rk = rack_solid(s, dyr, 0.0, rt)
    phi0 = -s / RP / DEG
    free = lambda d: vol(pinion_solid(phi0 + d, 0.0, 0.0, pt, pax) ^ rk) <= 1e-6
    c = next((d for d in (0.0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5) if free(d)), None)
    if c is None:
        return None
    out = []
    for sg in (-1, 1):
        lo, hi = 0.0, 4.0
        while hi - lo > 0.02:
            m = (lo + hi) / 2
            if free(c + sg * m):
                lo = m
            else:
                hi = m
        out.append(c + sg * lo)
    return out[0], out[1]


@lru_cache(None)
def mesh_overlap():
    """랙을 0 에서 한 피치(7.07 mm)까지 MESH_STEP 씩 옮기며(피니언은 맞물려 돌린 각) 피니언·랙 입체의 겹친 부피를 잼.
    놀음: 랙 높이 ±RPLAY(홈 틈 + 롤러 구멍 틈), 피니언 축 ±PIN_PLAY, 굴대 위 기움에 따른 축 벗어남(± mesh_plane_play) 까지"""
    n = int(round(PC / MESH_STEP))
    pl = mesh_plane_play()
    cases = [("놀음 없음", 0.0, 0.0), (f"랙 위 {RPLAY:g}", RPLAY, 0.0), (f"랙 아래 {RPLAY:g}", -RPLAY, 0.0), (f"축 위 {PIN_PLAY:g}", 0.0, PIN_PLAY),
             (f"축 아래 {PIN_PLAY:g}", 0.0, -PIN_PLAY), (f"랙 아래 {RPLAY:g} + 축 위 {PIN_PLAY + pl:.2f}(놀음 + 기움)", -RPLAY, PIN_PLAY + pl)]
    res = []
    for name, dyr, dyp in cases:
        worst = 0.0
        for i in range(n + 1):
            s = i * MESH_STEP
            phi = -s / RP / DEG
            v = vol(pinion_solid(phi, 0.0, dyp) ^ rack_solid(s, dyr))
            worst = max(worst, v)
        res.append((name, worst))
    return res, n + 1


@lru_cache(None)
def tilt_windows():
    """피니언이 굴대 위에서 가장 기운 자세(x·y 축 둘레, 양쪽) × 랙이 롤러 위에서 가장 기운 자세(양쪽, 안 기움) × 랙 높이(가운데·아래로 RPLAY)를 섞어
    한 피치 안 0.5 mm 마다 안 겹치는 피니언 각 범위를 잼. 돌려주는 값: 가장 좁은 범위(도), 그 자세, 겹치지 않는 각이 아예 없던 자세 수"""
    worst, where, none = 99.0, None, 0
    combos = [("x", sg, rt) for sg in (-1, 1) for rt in (-RTILT, 0.0, RTILT)] + [("y", sg, 0.0) for sg in (-1, 1)]
    for ax, sg, rt in combos:
        for dyr in (0.0, -RPLAY):
            for i in range(0, 15):
                s = i * PC / 14
                w = free_window(s, sg * TILT, ax, rt, dyr)
                if w is None:
                    none += 1
                    continue
                if w[1] - w[0] < worst:
                    worst, where = w[1] - w[0], (ax, sg, rt, dyr, s)
    return worst, where, none



# ═════════════════ 왕복 흉내(밀리는 랙, 멈춤 턱) ═════════════════
def push_s(phi, s, dirn, dy=0.0, lim=5.0, st=0.02):
    """피니언 각 phi 에서 랙 자리 s 가 겹치면 랙을 dirn(−1/+1) 쪽으로 밀어 겹침이 전혀 없는(넓이 0) 가장 가까운 자리로 = 이가 닿은 자리. 안 되면 None"""
    if ov2(phi, s, dy) <= 0.0:
        return s
    x = s
    while abs(x - s) < lim:
        x += dirn * st
        if ov2(phi, x, dy) <= 0.0:
            lo, hi = x - dirn * st, x
            for _ in range(16):
                mid = (lo + hi) / 2
                if ov2(phi, mid, dy) <= 0.0:
                    hi = mid
                else:
                    lo = mid
            return hi
    return None


def swing_run(amp, cycles, dphi=0.25, dy=0.0, stop=STOP):
    """피니언 각을 0 → +amp → −amp → … (cycles 번 왕복) → 0 으로 돌려요. 랙은 피니언이 미는 쪽으로 밀리고, 홈 끝(멈춤)에서 더 못 가요.
    돌려주는 값: [(각, 랙 자리, 막힘?)], 처음 막힌 각들"""
    seq = list(np.arange(0.0, amp + 1e-9, dphi))
    for _ in range(cycles):
        seq += list(np.arange(amp - dphi, -amp - 1e-9, -dphi)) + list(np.arange(-amp + dphi, amp + 1e-9, dphi))
    seq += list(np.arange(amp - dphi, -1e-9, -dphi))
    rec, s, prev, blocked, was = [], 0.0, 0.0, [], False
    for phi in seq:
        d = phi - prev
        prev = phi
        if abs(d) < 1e-12:
            rec.append((phi, s, False))
            continue
        ns = push_s(phi, s, -1 if d > 0 else 1, dy)
        blk = ns is None or abs(ns) > stop + 1e-9
        if blk:
            ns = max(-stop, min(stop, s))
            if not was:
                blocked.append(phi)
        was = blk
        s = ns
        rec.append((phi, s, blk))
    return rec, blocked


# ═════════════════ 랙 안내 잠김 한계(이가 미는 힘 + 마찰) ═════════════════
ALPHA = 20 * DEG
FS_MUS = (0.3, 0.5)                     # 마찰 계수 두 가지
LOCK_NEED = 0.5 * 1.4 * 1.1             # 모든 접촉(이 옆면·롤러 구멍)에 같은 마찰 계수를 쓸 때 잠기기 시작하는 계수가 0.7 의 1.1배(0.77) 이상
LOCK_SLIDE = math.tan(math.pi / 4 - ALPHA / 2)   # 홈이 꼬치에 바로 미끄러지는 안내라면 넘을 수 없는 한계 0.70(압력각 20도)


def roll_drag(mu):
    """롤러가 홈 벽을 따라 구를 때 홈 벽이 받는 끌림(누르는 힘 1 에 대한 몫): 롤러 구멍이 꼬치에 마찰 mu 로 문질러지는 돌림힘을 롤러 바깥 반지름으로 나눈 값.
    k = mu × 구멍 반지름 ÷ 롤러 반지름, 끌림 = k ÷ √(1 − k²)(꼬치가 받는 힘이 누르는 힘과 끌림의 합이라 조금 더 큼). 롤러 양 끝면은 앞뒤 힘이 없어 뺐어요"""
    k = mu * (K.TURN_D / 2) / R_ROLL
    return k / math.sqrt(max(1e-9, 1 - k * k))


def guide_capacity(mu, m, sf, xc, yc, xq=0.0, yq=None, W=0.0, xw=0.0, mut=None, slide=False):
    """랙이 피니언에 밀려 m(+1 오른쪽, −1 왼쪽)쪽으로 갈 때. 이가 미는 힘 N = 1(옆면에 수직, 압력각 20도 + 이 옆면 마찰 sf·mut 로 기움)이
    랙의 이 닿는 점 (xc, yc)에 걸려요. 랙은 두 롤러(x = ±30, 높이 90, 반지름 6)의 위·아래 끝에서 홈 벽이 눌리고(N1, N2),
    눌린 만큼 롤러 끌림 roll_drag(mu) × |N| 이 가는 쪽 반대로 홈 벽(롤러 끝)에 걸려요. 랙 판 위(yq)에서 가는 쪽 반대로 일을 하는 부하 Q 를
    얼마나 이길지(N 의 몇 배)를 풀어요. 풀이가 없으면 None. Q ≤ 0 이면 부하는커녕 마찰도 이기지 못함 = 잠김. mut 없으면 mu(모든 접촉 같은 마찰)"""
    if yq is None:
        yq = Y_BODY + PL_T
    mut = mu if mut is None else mut
    g = mu if slide else roll_drag(mu)
    rc = K.SKEWER_D / 2 if slide else R_ROLL
    fx = m * math.cos(ALPHA) - sf * mut * math.sin(ALPHA)
    fy = math.sin(ALPHA) + sf * mut * m * math.cos(ALPHA)
    xs = (-PIN_X, PIN_X)
    best = None
    for c1 in (-1, 1):
        for c2 in (-1, 1):
            cs = (c1, c2)
            ys = [Y_G + c * rc for c in cs]
            A = np.array([[-m * g * c1, -m * g * c2, -m],
                          [1.0, 1.0, 0.0],
                          [xs[0] + ys[0] * m * g * c1, xs[1] + ys[1] * m * g * c2, yq * m]])
            b = np.array([-fx, -fy + W, -(xc * fy - yc * fx) + W * xw])
            try:
                n1, n2, q = np.linalg.solve(A, b)
            except np.linalg.LinAlgError:
                continue
            if c1 * n1 >= -1e-9 and c2 * n2 >= -1e-9:
                best = q if best is None else min(best, q)
    return best


def contact_points():
    """이 닿는 점 어림: 닿는 길이 위(피치점에서 ±6 mm)와 이 높이 범위(랙 이끝 위 0.3 ~ 피니언 이끝)"""
    return [(xc, yc) for xc in (-6.0, 0.0, 6.0) for yc in (Y_TIP + 0.3, YP, AX[1] + RA)]


def capacity_at(mu, slide=False):
    """마찰 mu(롤러 구멍·이 옆면 모두 같게)일 때 가장 나쁜 자세의 부하 이김(N 의 몇 배). 빈 자세가 있으면 −1.
    slide: 롤러 없이 홈 벽이 꼬치에 바로 미끄러진다면(비교용)"""
    worst = 1e9
    for m in (1, -1):
        for sf in (1, -1):
            for xc, yc in contact_points():
                q = guide_capacity(mu, m, sf, xc, yc, slide=slide)
                if q is None:
                    return -1.0
                worst = min(worst, q)
    return worst


@lru_cache(None)
def lock_mu(slide=False):
    """스스로 잠기기 시작하는 마찰 계수(모든 접촉 같은 값): 0.05 씩 올려 처음 부하를 못 이기는 칸을 찾고 반씩 나눠 0.002 까지 좁힘(5 까지 안 잠기면 5)"""
    mu, step = 0.0, 0.05
    prev = 0.0
    while mu < 5.0:
        mu += step
        if capacity_at(mu, slide) <= 1e-9:
            lo, hi = prev, mu
            while hi - lo > 0.002:
                mid = (lo + hi) / 2
                if capacity_at(mid, slide) <= 1e-9:
                    hi = mid
                else:
                    lo = mid
            return lo
        prev = mu
    return 5.0


@lru_cache(None)
def rack_mass():
    return vol(rack_asm()) * RHO_PLA * FILL


# ═════════════════ 손 10 N 의 힘이 지나가는 길(억지로 돌릴 때) ═════════════════
Z_HAND = SK_HAN[2] - 7.5                # 손가락이 누르는 높이(꼬치 끝 15 mm 의 가운데)
Z_TOOTH = (max(Z_PN[0], Z_RK[0]) + min(Z_PN[1], Z_RK[1])) / 2     # 이가 물린 높이(두 부품이 겹친 두께의 가운데)


@lru_cache(None)
def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수 Z = I / c 의 최솟값(15도씩 돌려 가며, 066 방식). mm³"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        I = 0.0
        for p in getattr(r, "geoms", [r]):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    I += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, I / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def force_vectors(phi):
    """손잡이를 반시계로 HAND 뉴턴으로 밀 때(손잡이 팔에 수직) 피니언이 받는 힘: 손 힘 H(손잡이에서), 랙이 이를 되미는 힘 Ft(피치점에서). 축 기준 평면 벡터"""
    a = (PAD_A0 + phi) * DEG
    H = (-HAND * math.sin(a), HAND * math.cos(a))
    T = HAND * HR
    N = T / RB
    Ft = (N * math.cos(ALPHA), -N * math.sin(ALPHA))               # 반시계 피니언의 윗점에서 랙이 되미는 힘
    return H, Ft, T, N


@lru_cache(None)
def post_stress():
    """고정 굴대(받침틀과 한 몸, 받침틀을 눕혀 뽑아 굴대는 층이 가로지름)의 층 사이 굽힘 응력(N/제곱 mm). 손 힘 HAND(손가락 높이)와
    이가 되미는 힘(이 물린 높이)을 방향과 관계없이 같은 쪽으로 더한(가장 나쁜) 굽힘 모멘트를, 받침틀 입체를 뿌리(밑판 윗면)부터 0.25 mm 씩
    잘라 얻은 굴대 단면의 단면 계수로 나눠요. 피니언 구멍이 닿기 시작하는 높이 위로도 같은 식으로 재어 크게 잡았어요"""
    best, where = 0.0, None
    T = HAND * HR
    N = T / RB
    for z in np.arange(Z_FRB[1] + 0.05, Z_HUB0 + 2.0, 0.25):
        M = HAND * (Z_HAND - z) + N * max(Z_TOOTH - z, 0.0)
        sec = K.D.man_slice(frame_asm(), float(z)).intersection(circ(POST_D / 2 + POST_CH + 0.2, AX))
        if sec.is_empty:
            continue
        sg = M / _modulus(sec)
        if sg > best:
            best, where = sg, (float(z), M)
    return best, where


def tooth_root_thickness(gear=True):
    if gear:
        ring = circ(RF + 0.3, n=360).exterior
        g_in = gear_outline().intersection(ring.buffer(0.01))
        return max(p.length for p in getattr(g_in, "geoms", [g_in])) / 2
    return 2 * _w(Y_ROOT)


@lru_cache(None)
def stress_path():
    """억지로 돌릴 때(멈춤 턱에 걸려 랙이 못 감) 손 HAND 뉴턴이 지나가는 길마다 응력(N/제곱 mm)"""
    H, Ft, T, N = force_vectors(0)
    where = None
    out = {}
    # 손잡이 꼬치: 손가락 높이에서 손 힘, 구멍 입구(앞면)에서 굽힘
    zs_sk = math.pi * K.SKEWER_D ** 3 / 32
    out["손잡이 꼬치 휨"] = (HAND * (Z_HAND - Z_PN[1]) / zs_sk, 35.0)
    # 이: 이끝에 걸린다고 보고(가장 나쁨), 폭 = 두 부품이 겹친 두께
    b = min(Z_PN[1], Z_RK[1]) - max(Z_PN[0], Z_RK[0])
    F_tip = T / RA
    h_g, t_g = RA - RF, tooth_root_thickness(True)
    out["피니언 이뿌리"] = (6 * F_tip * h_g / (b * t_g ** 2), 15.0)
    h_r, t_r = Y_ROOT - Y_TIP, tooth_root_thickness(False)
    out["랙 이뿌리"] = (6 * F_tip * h_r / (b * t_r ** 2), 15.0)
    # 고정 굴대(층 사이)
    sh, where = post_stress()
    out["받침틀 고정 굴대(층 사이)"] = (sh, 10.0)
    # 멈춤: 홈 끝이 롤러를 밀고, 롤러가 꼬치를 밀어 랙을 세워요. 미는 힘 = T / RP.
    # 꼬치는 받침틀 꼬치 자리 앞면(z 10)에서 롤러 가운데 높이까지 휘어요(앞의 다리가 받쳐 주는 몫은 빼고 크게 잡음)
    F_stop = T / RP
    z_roll = (Z_ROLL[0] + Z_ROLL[1]) / 2
    out["멈춤 꼬치 휨"] = (F_stop * (z_roll - Z_FR[1]) / zs_sk, 35.0)
    t_rk = Z_RK[1] - Z_RK[0]
    end_w = BAR_X - SLOT_C - SLOT_HW
    out["홈 끝 살 휨(양 끝 받친 들보)"] = (F_stop * (2 * SLOT_HW) / 4 / (t_rk * end_w ** 2 / 6), 15.0)
    top_w = Y_BODY - Y_G - SLOT_HW
    out["홈 위 살 당김(혼자 다 받는다고 봄)"] = (F_stop / (top_w * t_rk), 15.0)
    # 고정 굴대가 피니언 구멍을 받는 누름
    R = HAND + N
    out["피니언 구멍 눌림"] = (R / (POST_D * (Z_PN[1] - Z_HUB0)), 15.0)
    return out, dict(T=T, N=N, F_tip=F_tip, F_stop=F_stop, R=R, tg=t_g, tr=t_r, b=b, where=where)


# ═════════════════ 자리(입체) ═════════════════
def board_solid():
    b = mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T))
    for h in PIN_H:
        b = b - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
    return b


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))


def pin_solid(p):
    return _sk(*p, SK_PIN[1], SK_PIN[2])


def statics():
    s = [(f"{h} 꼬치", pin_solid(p)) for h, p in zip(PIN_H, PINS)]
    s += [(f"{h} 고리", _ring(*p, Z_RING[0])) for h, p in zip(PIN_H, PINS)]
    s += [(f"{h} 롤러", roller_solid(p)) for h, p in zip(PIN_H, PINS)]
    s += [("받침틀", frame_asm()), ("다리", bridge_asm()), ("뒤판", board_solid()), ("바닥판", base_solid())]
    return s


@lru_cache(None)
def swing_rec():
    """피니언을 0 → +47도 → −47도 → 0 으로 0.5도 씩 돌릴 때(손잡이로 한 번 왕복) 랙 자리: [(각, 랙 자리, 막힘?)]"""
    return swing_run(47.0, 1, 0.5, stop=STOP - ROLL_PLAY)


def movers(st):
    phi = st["phi"]
    if st.get("best"):                                   # 기운 자세: 랙은 피니언이 민 자리에 있으니, 피니언 각을 안 겹치는 범위의 한가운데로
        w = free_window(st["s"], st.get("pt", 0.0), st.get("pax", "x"), st.get("rt", 0.0))
        if w is not None:
            phi = -st["s"] / RP / DEG + (w[0] + w[1]) / 2
    out = [("피니언 + 손잡이 꼬치", pinion_solid(phi, 0.0, 0.0, st.get("pt", 0.0), st.get("pax", "x"), st.get("pdz", 0.0), True))]
    if not st.get("no_rack"):
        out.append(("랙", rack_solid(st["s"], 0.0, st.get("rdz", 0.0), st.get("rt", 0.0))))
    return out


def sample_states():
    rec, blocked = swing_rec()
    sts = [dict(phi=p, s=s, tag="돌리는 중") for p, s, b in rec[::12]]
    smax = max(abs(s) for _, s, b in rec if not b)
    sts += [dict(phi=p, s=s, tag="멈춤에 걸림") for p, s, b in rec if not b and abs(s) >= smax - 0.6][::3]
    near = {}
    for tgt in (-45.0, 0.0, 45.0):
        near[tgt] = min(rec, key=lambda r: abs(r[0] - tgt))
    for tgt, (p, s, _) in near.items():
        for pdz in (-0.4, Z_BR[0] - Z_PN[1]):
            for rdz in (-0.4, Z_BR[0] - Z_RK[1]):
                sts.append(dict(phi=p, s=s, pdz=pdz, rdz=rdz, tag="앞뒤 놀음 끝"))
        for ax in ("x", "y"):
            for sg in (-1, 1):
                sts.append(dict(phi=p, s=s, pt=sg * TILT, pax=ax, no_rack=True, tag="굴대 기움"))
        for rt in (-RTILT_SLOT, RTILT_SLOT):
            sts.append(dict(phi=p, s=s, rt=rt, best=True, tag="랙 기움"))
    return sts


@lru_cache(None)
def overlaps():
    st = statics()
    worst, bad, n = 0.0, [], 0
    states = sample_states()
    for s in states:
        mv = movers(s)
        lab = f"{s['tag']}, 각 {s['phi']:.1f}, 랙 {s['s']:.1f}"
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                v = vol(mv[i][1] ^ mv[j][1])
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {mv[j][0]}({lab}) {v:.3f}")
            for sn, sm in st:
                v = vol(mv[i][1] ^ sm)
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{mv[i][0]} · {sn}({lab}) {v:.3f}")
    return bad, worst, n, len(states)


# ═════════════════ 손가락 자리(손잡이 꼬치 끝 15 mm 를 지름 16 mm 원통으로) ═════════════════
FING_D, FING_L, FING_NEED = 16.0, 15.0, 12.0


def finger_solid(phi):
    x, y = handle_xy(phi)
    return _cyl(FING_D / 2, SK_HAN[2] - FING_L, SK_HAN[2], x, y, 48)


@lru_cache(None)
def finger_gap():
    """손가락 원통과 다른 모든 것(피니언·랙·받침틀·다리·꼬치·고리·뒤판·바닥판)의 가장 가까운 거리, 피니언 각 −47 ~ +47 도를 3도 씩"""
    rec, _ = swing_rec()
    best, where = 1e9, None
    for phi in np.arange(-47.0, 47.1, 3.0):
        s = min(rec, key=lambda r: abs(r[0] - phi))[1]
        f = finger_solid(float(phi))
        others = [("피니언", pinion_solid(float(phi))), ("랙", rack_solid(s))] + statics()
        for nm, m in others:
            d = f.min_gap(m, 30.0)
            if d < best:
                best, where = d, (nm, float(phi))
    return best, where


# ═════════════════ 조립 순서(입체 경로) ═════════════════
def assembly_seq():
    rec, _ = swing_rec()
    return [
        (f"{PIN_H[0]}·{PIN_H[1]} 꼬치를 앞에서 꽂음", [pin_solid(p) for p in PINS], (0, 0, 1), 40.0),
        ("받침틀을 두 꼬치에 끼워 뒤판에 붙임", [frame_asm()], (0, 0, 1), 40.0),
        ("롤러를 두 꼬치에 끼움", [roller_solid(p) for p in PINS], (0, 0, 1), 40.0),
        ("피니언 구멍을 고정 굴대에 앞에서 끼움", [pinion_solid(0.0)], (0, 0, 1), 40.0),
        ("랙 홈을 두 롤러에 씌워 뒤로 밀어 피니언과 맞물림", [rack_solid(0.0)], (0, 0, 1), 40.0),
        ("다리를 두 꼬치에 끼움", [bridge_asm()], (0, 0, 1), 40.0),
        ("꼬치 끝에 고리", [_ring(*p, Z_RING[0]) for p in PINS], (0, 0, 1), 10.0),
        ("손잡이 꼬치를 피니언 손잡이 구멍에", [handle_solid(0.0)], (0, 0, 1), 40.0),
    ]


@lru_cache(None)
def assembly_paths():
    placed = [board_solid(), base_solid()]
    out = []
    for name, sols, d, dist in assembly_seq():
        worst = 0.0
        k = 0.0
        while k <= dist + 1e-9:
            for s_ in sols:
                m = s_.translate((d[0] * k, d[1] * k, d[2] * k))
                for p in placed:
                    worst = max(worst, vol(m ^ p))
            k += 1.0
        out.append((name, worst))
        placed += sols
    return out


# ═════════════════ 안내 글 ═════════════════
IDLE_H = HR * idle_stats()[0.0][0] * DEG        # 손잡이 끝에서 재는 헛돎(mm, 축이 맞을 때 작은 쪽 값)

GUIDE = dict(
    principle="피니언(작은 톱니바퀴)을 손잡이로 돌리면, 그 위에서 맞물린 랙(톱니가 한 줄로 난 곧은 막대)이 톱니에 밀려 왼쪽이나 오른쪽으로 곧게 가요. "
              "피니언은 이가 18개이고 랙은 이가 14개예요. 피니언이 한 바퀴 돌 때 랙은 피니언의 이 18개만큼 가요. "
              "손잡이를 위로 올리면(반시계 방향) 랙이 왼쪽으로, 내리면 오른쪽으로 가요. "
              "랙에는 긴 홈(길쭉한 구멍)이 있고, 그 속에 롤러(꼬치에 꿰어 도는 작은 굴림통) 두 개가 들어 있어서 랙은 옆으로 곧게만 갈 수 있어요. "
              "톱니는 랙을 옆으로 밀면서 위로도 조금 밀어 올려요. 홈 벽이 꼬치에 바로 문질러지면 그 힘 때문에 뻑뻑해지지만, 롤러가 굴러 주면 훨씬 가벼워요. "
              "홈의 양쪽 끝이 롤러에 닿으면 랙이 멈추기 때문에, 어느 쪽 끝에서도 랙이 피니언을 벗어나지 않아요. "
              "랙 위에는 판(탁자 판)이 달려 있어서 그 위에 가벼운 물건을 올릴 수 있어요. "
              "자동차 핸들(운전대) 아래의 조향 장치(바퀴 방향을 바꾸는 장치), 도서관 서가(책을 꽂아 두는 책장)를 미는 장치, 드릴 스탠드가 이 방식이에요. "
              "이와 이 사이에는 종이 몇 장 두께의 틈을 일부러 두었어요. 틈이 없으면 출력한 부품의 작은 오차와 꼬치의 헐거움 때문에 이가 끼어서 안 돌아요. "
              f"그 대신 손잡이를 반대로 돌릴 때 처음에는 랙이 안 움직이고 헛돌아요. 손잡이 꼬치 끝으로 재면 약 {IDLE_H:.1f} mm 예요. 이 헛돎은 고장이 아니라 일부러 둔 틈이에요.",
    steps=[
        "꼬치를 표대로 잘라요. 45 mm 2개, 40 mm 1개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워요.",
        "H8 과 N8 구멍에 45 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요(앞으로는 37 mm 나와요). 랙을 곧게 안내하는 꼬치예요.",
        "받침틀(굴대가 서 있는 판)을 두 꼬치에 끼워 뒤판까지 밀어요. 가운데에 선 굴대가 K4 자리에 와요. K4 에는 꼬치를 꽂지 않아요.",
        "롤러 두 개를 두 꼬치에 하나씩 끼워 받침틀까지 밀어요. 손가락으로 돌려 잘 도는지 봐요.",
        "피니언 가운데 구멍을 굴대에 끼워 끝까지 밀어요. 손잡이 구멍이 오른쪽 아래를 보게 하고, 이 하나가 위를 보게 해요. 손으로 돌려 매끄러운지 봐요.",
        "랙의 긴 홈을 두 롤러에 씌워 받침틀 쪽으로 밀어요. 홈이 두 꼬치의 한가운데에 오게 하고, 랙의 이와 이 사이 빈 곳이 피니언의 위를 보는 이 하나가 쏙 들어가게 해요. 이가 서로 맞물려요.",
        "다리(두 꼬치에 걸쳐 놓는 판)를 두 꼬치에 앞에서 끼워 밀고, 두 꼬치 앞 끝에 얇은 고리를 1개씩 끼워 다리를 막아요. 아래로 뻗은 다리 끝이 피니언 가운데를 덮어 피니언과 랙이 앞으로 빠지지 않아요.",
        "피니언의 손잡이 구멍에 40 mm 꼬치를 끝까지 꽂아요. 손잡이 꼬치 끝에서 15 mm 되는 곳까지를 손가락으로 잡아요.",
        "손잡이를 위로 올리면 랙이 왼쪽으로, 내리면 오른쪽으로 곧게 가요. 반대로 돌릴 때 처음 조금 헛도는 건 이 사이 틈이에요. "
        "랙이 끝에 가면 홈 끝이 롤러에 걸려 멈춰요. 멈춘 뒤에는 억지로 돌리지 말고 반대로 돌려요.",
    ],
    ask=["손잡이를 한 바퀴 돌리면 랙은 얼마나 갈까요? 피니언의 이는 18개, 랙 이 간격은 약 7 mm 예요. 손잡이를 반대로 돌리면 랙은 어느 쪽으로 가나요?",
         "손잡이를 돌리다 방향을 바꿀 때 왜 처음에 헛돌까요? 롤러를 빼고 홈이 꼬치에 바로 닿게 하면 어떻게 될까요? 랙이 끝에서 멈추는 건 무엇 때문일까요?"],
    simplify=[],
    note="피니언은 손잡이 구멍이 있는 앞면을 바닥에 놓고 뒤 통이 위로 서게, 받침틀은 밑판을 바닥에 놓고 굴대가 위로 서게, 롤러는 세워서, "
         "랙·다리는 납작하게 눕혀 뽑아요(모두 받침 없음). 채움(속을 채우는 정도) 20퍼센트 이상, 바깥 벽 3겹으로 해요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. 롤러는 꼬치 위에서 손가락으로 가볍게 돌아야 하고, 피니언은 굴대 위에서 가볍게 돌아야 해요.",
)
GUIDE["simplify"] = [
    f"피니언은 이 {Z_P}개, 랙은 이 {Z_R}개, 모듈(이 크기의 기준) {M:g} mm 로 모델과 같게 했어요. 피니언이 {M_SWING:.1f}도 돌면 랙이 {M_STROKE:g} mm 가는 것도 모델과 같아요.",
    f"모델은 탁자 판 밑에 굴림 바퀴 네 개와 벽 굴대 받침 둘이 있어요. 여기서는 랙 막대에 긴 홈을 뚫고, 안내 꼬치 두 개({PIN_H[0]}, {PIN_H[1]})에 끼운 롤러 두 개가 홈 속에서 구르게 했어요(굴림 바퀴와 같은 일). "
    f"홈 양 끝이 롤러에 닿는 자리가 멈춤이라 랙이 양쪽 끝에서 피니언을 벗어나지 않아요(모델의 {M_STROKE:g} mm 보다 조금 넉넉한 {STOP:g} mm).",
    f"랙 판(탁자 판)은 모델의 180 mm 에서 뒤판 안에 들어오게 {2 * PL_HT:.0f} mm 로 줄이고 두께는 4 mm 로 했어요. 랙 막대는 모델과 같이 이가 14개예요.",
    f"모델에는 손잡이가 없어요. 여기서는 피니언 한쪽에 꼬치 손잡이 구멍을 한 몸으로 만들었어요. 손잡이 구멍은 굴대에서 {HR:g} mm 떨어졌어요.",
    f"출력 오차와 꼬치 헐거움에도 이가 끼지 않게 이 사이에 틈을 {BACKLASH:g} mm 두고, 피니언 이뿌리를 깊게 팠어요. 그 대신 방향을 바꿀 때 손잡이 꼬치 끝에서 약 {IDLE_H:.1f} mm 헛돌아요.",
    "랙이 끝에서 피니언을 벗어나지 않게 하는 멈춤, 굴대를 세우는 판인 받침틀, 앞에서 막아 주는 다리를 새로 달았어요. 다리는 피니언과 랙이 앞으로 빠지지 않게 막아요. "
    "다리는 피니언·랙 앞에, 받침틀은 뒤에 있어야 해서 한 부품으로 합칠 수 없어요(합치면 피니언을 굴대에 끼울 수 없어요).",
]



# ═════════════════ 그림 ═════════════════
def pinion_plan_at(phi):
    return affinity.translate(affinity.rotate(pinion_plan(), phi, origin=(0, 0)), *AX)


def rack_plan_at(s):
    return affinity.translate(rack_plan(), s, 0.0)


def _rack_s(phi):
    return min(swing_rec()[0], key=lambda r: abs(r[0] - phi))[1]


BR_FILL, BR_LINE = "#bfdbfe", "#1d4ed8"     # 다리(맨 앞): 파랑으로 구별
RO_FILL, RO_LINE = "#e2e8f0", "#475569"     # 롤러: 회색


def draw():
    C_ = K.D.C
    phi_p = 20.0
    s_p = _rack_s(phi_p)
    hx, hy = handle_xy(phi_p)
    f = K.Fig(1400, 800)
    f.at(640, 640, 3.6)
    f.text(20, 28, f"{NO:03d} 랙과 피니언 조립 — 뒤판 정면도(파란 글자 = 꼬치를 꽂는 구멍)", "h", "start", px=True)
    f.board(cols=("A", "U"), rows=(1, 12))
    f.path(rack_plan_at(0.0), "none", C_["part_s"], 1.0, 1.0, "5 3")
    f.printed(rack_plan_at(s_p), 0.9, hatch="hp2")
    for p in PINS:
        f.path(circ(R_ROLL, p), RO_FILL, RO_LINE, 1.0)
    f.printed(pinion_plan_at(phi_p), 0.95)
    f.path(frame_plan(), "none", "#7c2d12", 1.0, 1.0, "4 3")                 # 받침틀(뒤에 숨음)
    f.path(bridge_plan(), BR_FILL, BR_LINE, 1.2, 0.6)
    for h, p in zip(PIN_H, PINS):
        f.skewer_end(*p, name=h, dy=-12)
    f.skewer_end(hx, hy, name="")
    f.arc_arrow(AX[0], AX[1], 26.0, 150, 205)
    yt = Y_BODY + PL_T + 6
    f.line(s_p + 5, yt, s_p - 25, yt, "arr", False, True)
    f.text(s_p - 10, yt + 3, "랙이 왼쪽으로", "s")
    xl = -117.0                                                                # 왼쪽 이름표 글자 끝(mm)
    f.label(s_p - 72, Y_BODY + 2.5, xl, 118, "탁자 판(랙 위 판)", "end")
    f.label(PINS[0][0] - R_ROLL + 1.2, Y_G - 2, xl, 100, "롤러(꼬치에 꿰어 굴러요)", "end")
    f.label(s_p - 5.5 * PC, Y_TIP + 1.0, xl, 84, "랙(이 14개)", "end")
    f.label(-24.0, 74.0, xl, 68, "받침틀(뒤에 가려짐, 점선)", "end")
    f.label(AX[0], AX[1], xl, 50, "K4: 고정 굴대(꼬치 없음)", "end")
    f.label(AX[0] + 19.5 * math.cos(250 * DEG), AX[1] + 19.5 * math.sin(250 * DEG), xl, 28, "피니언(이 18개)", "end")
    xr = 112.0
    f.label(hx + 1.5, hy - 1.5, xr, 30, "손잡이 꼬치(맨 앞)", "start")
    f.label(PINS[1][0] + 6.0, Y_G - 3.0, xr, 62, "다리(맨 앞, 파랑)", "start")
    f.label(s_p + SLOT_C + SLOT_HW - 1.0, Y_G + 1.0, xr, 82, "홈 끝이 롤러에 닿으면 멈춰요", "start")
    # 맞물림 확대
    ox, oy = 1215, 150
    sc = 7.0
    win = box(-22, 60, 22, 80)
    f.raw(f'<rect x="{ox - 22 * sc - 8}" y="{oy - 13 * sc - 10}" width="{44 * sc + 16}" height="{23 * sc + 16}" rx="8" fill="#f8fafc" stroke="#cbd5e1"/>')
    f.at(ox, oy + 70 * sc, sc)
    f.printed(rack_plan_at(s_p).intersection(win), 0.9, hatch="hp2")
    f.printed(pinion_plan_at(phi_p).intersection(win), 0.95)
    f.text(-21, 81.2, f"이 맞물림 확대(이와 이 사이 틈 합쳐 {BACKLASH:g} mm)", "s", "start")
    f.at(640, 640, 3.6)
    K.notes(f, 700, [
        "● 주황 빗금 = 출력 부품(랙은 반대 빗금), 회색 원 = 롤러, 파랑 = 맨 앞의 다리, 갈색 점선 = 뒤에 가려진 받침틀. 주황 점선 = 랙이 가운데에 있을 때.",
        f"● 피니언 이 {Z_P}개, 랙 이 {Z_R}개(원본 그대로). 피니언이 {M_SWING:.0f}도쯤 돌면 랙이 {M_STROKE:g} mm 가고, 홈 끝이 롤러에 닿는 약 {STOP:g} mm 에서 멈춰요.",
        "● 손잡이를 위로 올리면(반시계) 랙이 왼쪽으로 가요. 방향을 바꿀 때 처음 손잡이 끝에서 약 1 mm 헛도는 건 이 사이에 일부러 둔 틈이에요.",
        "● 손잡이 꼬치 끝 15 mm 쪽을 잡고 돌려요. 랙이 멈춘 뒤에는 억지로 돌리지 말고 반대로 돌려요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 랙과 피니언 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(1100, 900)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 5가지(6개) + 꼬치 자르기 표", "h", "start", px=True)
    g.at(550, 210, 4.6)
    rp = affinity.translate(rack_plan(), 0.0, -Y_G)
    g.printed(rp, 1.0, hatch="hp2")
    g.dimension(-BAR_X, Y_TIP - Y_G - 4, BAR_X, Y_TIP - Y_G - 4, f"{2 * BAR_X:.0f}", (0, 14))
    g.dimension(-PL_HT, Y_BODY + PL_T - Y_G + 3, PL_HT, Y_BODY + PL_T - Y_G + 3, f"판 {2 * PL_HT:.0f}", (0, -10))
    g.text(-BAR_X, Y_TIP - Y_G - 12, f"랙 1개: 이 {Z_R}개, 이 간격 {PC:.2f}, 두께 {Z_RK[1] - Z_RK[0]:g}. 위의 긴 홈(폭 {2 * SLOT_HW:.1f})에 롤러 둘이 들어가요. 아래 네 칸은 살 빼기 창이에요.", "s", "start")
    g.at(170, 600, 4.6)
    g.printed(pinion_plan(), 1.0)
    g.path(circ(BORE_D / 2, (0.0, 0.0)), "#ffffff", C_["part_s"], 1.2)
    g.path(circ(HUB_R, (0.0, 0.0)), "none", C_["part_s"], 1.0, 1.0, "3 2")
    g.path(circ(K.FIT_D / 2, HP), "none", C_["part_s"], 1.2, 1.0, "3 2")
    g.dimension(0, -RA - 3, RA, -RA - 3, f"이끝 반지름 {RA:.1f}", (0, 14))
    g.text(-26, RA + 9, f"피니언 1개: 이 {Z_P}개, 가운데 굴대 구멍 {BORE_D:g}", "s", "start")
    g.text(-26, RA + 5, f"뒤 통(점선), 손잡이 구멍(점선)은 가운데에서 {HR:g}", "s", "start")
    g.at(480, 660, 3.4)
    fp = affinity.translate(frame_plan(), -AX[0], -AX[1])
    g.printed(fp, 1.0)
    g.path(circ(POST_D / 2, (0.0, 0.0)), "#fde68a", C_["part_s"], 1.2)
    g.text(-34, 52, f"받침틀 1개: 가운데 고정 굴대(지름 {POST_D:g}, 높이 {Z_POST[1]:g})", "s", "start")
    g.at(700, 600, 4.6)
    g.printed(circ(R_ROLL).difference(circ(K.TURN_D / 2)), 1.0)
    g.text(0, R_ROLL + 9, f"롤러 2개", "s")
    g.text(0, R_ROLL + 5, f"지름 {2 * R_ROLL:g}, 길이 {Z_ROLL[1] - Z_ROLL[0]:g}", "s")
    g.at(920, 660, 3.4)
    bp = affinity.translate(bridge_plan(), -AX[0], -AX[1])
    g.printed(bp, 1.0)
    g.text(-34, 52, f"다리 1개(두께 {Z_BR[1] - Z_BR[0]:g})", "s", "start")
    y0 = 760
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 6, [f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2)."])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 랙과 피니언 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    base = [("뒤판", K.BOARD_T, "board")]
    fr0, br0 = frame_plan(), bridge_plan()
    ro0 = [circ(R_ROLL, p) for p in PINS]
    pn0, rk0 = pinion_plan_at(0.0), rack_plan_at(0.0)
    hd0 = circ(K.SKEWER_D / 2 + 0.4, handle_xy(0.0))
    pin_stack = [("받침틀", Z_FR[1], "old"), ("", Z_ROLL[0] - Z_FR[1], "gap"), ("롤러", Z_ROLL[1] - Z_ROLL[0], "old"),
                 ("", Z_BR[0] - Z_ROLL[1], "gap"), ("다리", Z_BR[1] - Z_BR[0], "new"), ("", Z_RING[0] - Z_BR[1], "gap")]
    steps = [
        dict(cap="꼬치를 잘라요: 45 mm 2개, 40 mm 1개. 무대는 똑바로 세워요."),
        dict(cap=f"{PIN_H[0]} 과 {PIN_H[1]} 에 45 mm 꼬치를 앞에서 꽂아 뒤로 2 mm 나오게 해요.", sk=list(PIN_H)),
        dict(cap="받침틀을 두 꼬치에 끼워 뒤판까지 밀어요. 가운데에 선 굴대가 K4 자리예요.", new=[fr0], sk_old=list(PIN_H)),
        dict(cap="롤러 두 개를 두 꼬치에 하나씩 끼워 받침틀까지 밀어요.", new=ro0, old=[fr0], sk_old=list(PIN_H)),
        dict(cap="피니언 가운데 구멍을 굴대에 끼워 끝까지. 손잡이 구멍은 오른쪽 아래, 이 하나가 위를 봐요.", new=[pn0], old=[fr0] + ro0, sk_old=list(PIN_H)),
        dict(cap="랙의 긴 홈을 두 롤러에 씌워 밀어요. 이가 피니언과 맞물려요.", new=[rk0], old=[fr0] + ro0 + [pn0], sk_old=list(PIN_H)),
        dict(cap="다리를 두 꼬치에 끼워 밀고, 끝에 얇은 고리 1개씩.", new=[br0], old=[fr0, pn0, rk0] + ro0, sk_old=list(PIN_H),
             stack=base + pin_stack + [("고리", 2, "ring")], stack_title=f"{PIN_H[0]} 꼬치 옆모습(왼쪽이 뒤판)"),
        dict(cap="피니언 손잡이 구멍에 40 mm 꼬치를 끝까지 꽂아요(주황 점).", new=[hd0], old=[fr0, pn0, rk0, br0] + ro0, sk_old=list(PIN_H)),
        dict(cap="손잡이를 위로 올리면 랙이 왼쪽으로, 내리면 오른쪽으로 가요.", old=[fr0, pn0, rk0, br0, hd0] + ro0, sk_old=list(PIN_H),
             spin=[(AX[0], AX[1], 26.0, 150, 205)], arrows=[(10, Y_BODY + PL_T + 7, -20, Y_BODY + PL_T + 7)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 랙과 피니언 — 만드는 순서", steps,
                        cols=("A", "U"), rows=(1, 12), per_row=3, pw=360,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 검사 ═════════════════
def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if sec.contains(Point(*xy)) is False else 0.0


def mesh_cover():
    """랙이 가장 먼 멈춤 끝(±(STOP + 롤러 틈))에 있을 때 랙 이가 피니언 이끝 지름(±RA) 구간을 다 덮는지: 가장자리 이 바깥쪽 여유(mm)"""
    out = []
    for s in (-STOP - ROLL_PLAY, STOP + ROLL_PLAY):
        left = s + (-Z_R // 2) * PC             # 맨 왼쪽 이 가운데 − 반 피치 = 맨 왼쪽 이 구간 시작
        right = s + (Z_R // 2) * PC
        out.append(min(-RA - left, right - RA))
    return min(out)


def check():
    rows = []
    # 1 자리
    names = [K.name_of(*K.hole(h)) for h in PIN_H] + [K.name_of(*AX)]
    ok1 = all(names) and PINS[0][1] == PINS[1][1] and PINS[0][0] == -PINS[1][0] and AX_H not in PIN_H and abs(AX[0]) < 1e-9
    rows.append(K.row(f"꼬치·굴대 자리가 모두 뒤판 구멍 위(안내 꼬치 {PIN_H[0]}·{PIN_H[1]}, 굴대 {AX_H} 는 꼬치 없음)", ok1,
                      f"안내 꼬치 {PIN_H[0]}({PINS[0][0]:g}, {PINS[0][1]:g})·{PIN_H[1]}({PINS[1][0]:g}, {PINS[1][1]:g}), 피니언 굴대 {AX_H}({AX[0]:g}, {AX[1]:g}), "
                      f"랙 피치선 높이 {YP:.2f}(굴대 위 피치 반지름 {RP:g}), 홈 가운데 높이 {Y_G:g}(피치선 위 {SLOT_DY:.2f})"))
    # 2 원본
    swing_rad = M_SWING * DEG
    ok2 = Z_P == M_ZP and Z_R == M_ZR and abs(M - M_MOD) < 1e-9 and abs(RP * swing_rad - M_STROKE) < 0.2
    rows.append(K.row("원본 그대로: 피니언 이 18개·랙 이 14개·모듈 2.25 mm, 피치 반지름 × 흔들린 각 = 탁자 이동", ok2,
                      f"피니언 이 {Z_P}개(원본 {M_ZP}), 랙 이 {Z_R}개(원본 {M_ZR}), 모듈 {M:g}(원본 {M_MOD:g}), 피치 반지름 {RP:g}, 이 간격 {PC:.2f}. "
                      f"원본 흔들림 {M_SWING:.1f}도에서 {RP * swing_rad:.2f} mm(원본 탁자 {M_STROKE:g}). 원본 랙 덩어리 {M_BLOCK:g}·판 {M_PLATE:g}·판 두께 {M_PLATE_T:g}·몸통 {M_BODY:g}"
                      f" → 여기서 랙 덩어리 {2 * BAR_X:g}·판 {2 * PL_HT:g}·판 두께 {PL_T:g}(뒤판·무대에 맞춰 줄임)"))
    # 3 이 모양
    tip_g = K.CM.tip_thickness(Z_P, M, s=math.pi * M / 2 - BL_P, ra=RA)
    tip_r = T_P - 2 * ADD_R * TAN20
    root_g = tooth_root_thickness(True)
    root_r = tooth_root_thickness(False)
    rows.append(K.row("이 모양: 이끝 두께 1.2 mm 이상(피니언·랙), 이뿌리 두께 3 mm 이상, 이 사이 틈", min(tip_g, tip_r) >= 1.2 and min(root_g, root_r) >= 3.0,
                      f"피니언 이끝 {tip_g:.2f}, 랙 이끝 {tip_r:.2f}, 이뿌리 쪽 두께 피니언 {root_g:.1f}·랙 {root_r:.1f}. 피니언 이는 피치원에서 {BL_P:g}, 랙 이는 피치선에서 {BL_R:g} mm 얇게 깎아 "
                      f"이 사이 틈이 합쳐 {BACKLASH:g} mm. 피니언 이뿌리 반지름 {RF:.2f}(피치 − 1.5 모듈), 랙 이끝은 피치선에서 {ADD_R:.2f} mm 피니언 쪽, 랙 이뿌리 깊이 {DED_R:.2f}"))
    # 4 맞물림 입체 겹침
    res, npos = mesh_overlap()
    worst = max(v for _, v in res)
    rows.append(K.row(f"피니언·랙 입체 겹침: 랙을 한 피치({PC:.2f} mm)만큼 {MESH_STEP:g} mm 씩({npos}곳) 옮기며 맞물려 돌려 보아 겹친 부피 0.01 세제곱 mm 이하", worst <= 0.01,
                      "실제 입체(창·손잡이 둘레 포함)끼리 겹친 부피의 최댓값: " + "; ".join(f"{nm} {v:.4f}" for nm, v in res)
                      + f". 랙 놀음 {RPLAY:g}(홈 틈 {SLOT_GAP:g} + 롤러 구멍 틈 {ROLL_PLAY:g}), 피니언 축 놀음 {PIN_PLAY:g}, 피니언이 굴대 위에서 기울 때 앞면에서 축이 {mesh_plane_play():.2f} 더 벗어남"))
    tw, twh, tnone = tilt_windows()
    ok4b = tnone == 0 and tw * DEG * RP >= FREE_NEED
    rows.append(K.row(f"기운 자세에서도 이가 끼지 않음: 피니언·랙이 가장 기울어도 이 사이 틈이 피치원 위 {FREE_NEED:g} mm 이상 남음(출력 오차 이 옆면 둘)", ok4b,
                      f"피니언 기움 {TILT:.2f}도(굴대 구멍 틈 {BORE_D - POST_D:g} ÷ 구멍 길이 {Z_PN[1] - Z_HUB0:g}, x·y 축 둘레 양쪽), 랙 기움 {RTILT:.2f}도(홈 틈 {RTILT_SLOT:.2f} + 롤러 {RTILT_ROLL:.2f}, 양쪽·안 기움), "
                      f"랙 높이 가운데·아래로 {RPLAY:g} 를 섞은 {8 * 2} 가지 자세에서, 한 피치를 15곳으로 나눠 랙을 두고 피니언을 돌려 입체가 전혀 안 겹치는 각의 범위를 반씩 나눠 0.02도까지 찾았어요. "
                      f"범위의 두 끝이 이가 힘을 전하는 옆면에 붙은 자리(앞으로·거꾸로)이고, 그 사이가 남은 틈이에요. 가장 좁은 범위 {tw:.2f}도 = 피치원 위 {tw * DEG * RP:.2f} mm"
                      f"({twh[0]} 축 둘레 {'+' if twh[1] > 0 else '−'} 기움, 랙 기움 {twh[2]:.2f}도, 랙 높이 {twh[3]:g}, 랙 자리 {twh[4]:.2f}). 안 기울 때는 {idle_stats()[0.0][0]:.2f}도. 겹치지 않는 각이 없던 자리 {tnone}곳"))
    # 5 헛도는 각
    ist = idle_stats()
    lo = min(v[0] for v in ist.values())
    hi = max(v[1] for v in ist.values())
    nom = ist[0.0]
    rows.append(K.row("이 사이 틈 때문에 헛도는 각: 랙을 잡아 두고 피니언이 놀 수 있는 각이 1도 이상 6도 이하(틈이 있고 너무 크지 않음)", 1.0 <= lo and hi <= 6.0,
                      f"실제 이 윤곽을 돌려 겹치기 직전까지 잼(겹침 0.0001 제곱 mm 이하): 두 축 사이가 맞을 때 {nom[0]:.2f}~{nom[1]:.2f}도, 축이 0.3 mm 가까워지면 {ist[-0.3][0]:.2f}도, 0.3 mm 멀어지면 {ist[0.3][1]:.2f}도. "
                      f"손잡이 끝(축에서 {HR:g} mm)에서는 약 {HR * nom[0] * DEG:.2f}~{HR * hi * DEG:.2f} mm, 랙에서는 이 사이 틈 {BACKLASH:g} mm"))
    # 6 왕복 흉내와 멈춤
    rec, blocked = swing_rec()
    ss = [s for _, s, _ in rec]
    smax, smin = max(ss), min(ss)
    dev = max(abs(s - s_ideal(p)) for p, s, b in rec if not b and abs(s) < STOP - 1.5)
    stop_angles = [p for p, s, b in rec if not b and abs(s) >= max(abs(smax), abs(smin)) - 0.3]
    cov = mesh_cover()
    ok6 = (smax >= M_STROKE + 0.5 and -smin >= M_STROKE + 0.5 and max(smax, -smin) <= STOP + 0.01 and len(blocked) >= 2
           and dev <= BACKLASH and cov >= 8.0)
    rows.append(K.row(f"왕복 흉내(피니언을 ±47도로 한 번 왕복): 랙이 피치 반지름 × 각대로 가고({M_STROKE:g} mm 이상), 양 끝에서 홈 끝에 걸려 멈추며, 멈춰도 이가 피니언을 덮음", ok6,
                      f"랙은 피니언이 미는 쪽으로 이 윤곽을 겹치지 않는 가장 가까운 자리(이가 닿은 자리)로 밀고, 홈 끝이 롤러에 가장 일찍 닿는 {STOP - ROLL_PLAY:g} mm 를 넘으면 막힘으로 쳤어요. "
                      f"랙 자리 {smin:.2f} ~ {smax:.2f} mm(원본 ±{M_STROKE:g}, 멈춤 ±{STOP:g}), 이상 자리(피치 반지름 × 각)와의 어긋남 최대 {dev:.2f} mm(이 사이 틈 {BACKLASH:g} 이내), "
                      f"막힌 각 {', '.join(f'{b:.1f}' for b in blocked)}도, 멈춤에서 피니언 각 {min(stop_angles):.1f} ~ {max(stop_angles):.1f}도. "
                      f"가장 멀리 가는 멈춤({STOP + ROLL_PLAY:g} mm, 롤러가 꼬치 틈만큼 밀려도)에서 랙 이가 피니언 이끝 지름({2 * RA:.1f}) 구간을 덮고도 바깥에 {cov:.1f} mm(이 {cov / PC:.1f}개) 남음"))
    # 7 안내 잠김
    lk = lock_mu()
    lk_slide = lock_mu(True)
    cap = {mu: capacity_at(mu) for mu in FS_MUS}
    rows.append(K.row(f"랙 안내가 스스로 잠기지 않음: 모든 접촉(이 옆면·롤러 구멍)에 같은 마찰 계수를 쓸 때 잠기기 시작하는 계수가 {LOCK_NEED:.2f}(0.7 의 1.1배) 이상",
                      lk >= LOCK_NEED and all(c > 0.05 for c in cap.values()),
                      f"이가 미는 힘은 접선 방향 cos20 : 위로 밀어 올리는 힘 sin20 이고, 이 옆면 마찰로 더 기울어요(마찰 방향 둘 다). 랙은 두 롤러({2 * PIN_X:g} mm 떨어짐, 반지름 {R_ROLL:g})의 "
                      f"위 또는 아래 끝에서 홈 벽이 눌리고, 롤러가 구르며 구멍이 꼬치에 문질러지는 끌림(마찰 × 구멍 반지름 {K.TURN_D / 2:.2f} ÷ 롤러 반지름)이 가는 쪽 반대로 걸려요. "
                      f"이가 닿는 점(피치점 둘레 ±6 mm, 높이 3곳)·가는 방향 둘·이 마찰 방향 둘·롤러 접촉(위·아래) 네 가지로 힘과 돌림의 평형을 풀었어요. "
                      f"잠기기 시작하는 마찰 계수 {lk:.2f}(롤러 없이 홈이 꼬치에 바로 미끄러지면 {lk_slide:.2f} — 압력각 20도에서 미끄럼 안내의 한계 {LOCK_SLIDE:.2f} 를 넘을 수 없어 롤러를 달았어요). "
                      + ", ".join(f"마찰 {mu:g}: 이가 미는 힘의 {cap[mu] * 100:.0f}% 가 판 위 일을 하는 데 남음" for mu in FS_MUS)
                      + f". 랙 약 {rack_mass():.0f} g"))
    # 8 억지로 돌릴 때 응력
    sp, info = stress_path()
    ok8 = all(v < lim for v, lim in sp.values())
    ok8 = all(v * 1.1 <= lim for v, lim in sp.values())
    rows.append(K.row(f"끝에서 억지로 돌려도(손 {HAND:g} N 을 손잡이 끝에 계속) 이뿌리·굴대·멈춤·손잡이 꼬치 응력이 한계의 1.1배 여유 아래(단위 N/제곱 mm)", ok8,
                      ", ".join(f"{k} {v:.1f}(한계 {lim:g})" for k, (v, lim) in sp.items())
                      + f". 돌림힘 {info['T']:.0f} N·mm → 기초원에서 이가 미는 힘 {info['N']:.1f} N, 이끝에 걸린다고 본(가장 나쁨) 힘 {info['F_tip']:.1f} N, 멈춤이 받는 힘 {info['F_stop']:.1f} N, 굴대에 걸리는 합(크게 잡아 더함) {info['R']:.1f} N. "
                      f"고정 굴대는 받침틀을 눕혀 뽑아 층이 가로지르는 쪽이라, 손 힘(손가락 높이 z {Z_HAND:g})과 이 힘(z {Z_TOOTH:g})을 같은 쪽으로 더한 굽힘을 실제 입체를 0.25 mm 마다 잘라 단면 계수로 나눴어요"
                      f"(가장 나쁜 높이 z {info['where'][0]:.2f}, 굽힘 {info['where'][1]:.0f} N·mm, 뿌리 모따기 {POST_CH:g} mm 위). 거꾸로 억지로 돌릴 때도 힘의 크기가 같아 같은 값"))
    # 9 입체 움직임
    bad, wv, n, ns = overlaps()
    rows.append(K.row(f"입체로 움직여 겹침 0({ns} 자세: 왕복 도중·멈춤·앞뒤 놀음 끝·굴대 기움·랙 기움), 부품 쌍마다 따로", not bad,
                      "; ".join(bad[:5]) if bad else f"{n}쌍 재어 겹친 부피 최대 {wv:.4f} 세제곱 mm(피니언+손잡이 꼬치·랙·안내 꼬치 둘·롤러 둘·고리 둘·받침틀·다리·뒤판·바닥판). 랙은 이가 닿은 자리(겹침 넓이 0)에 두었어요"))
    # 10 조립 경로
    ap = assembly_paths()
    rows.append(K.row("조립 순서대로 앞에서 1 mm 씩 밀어 넣을 때 이미 끼운 것에 막히지 않음(입체 경로)", all(v_ <= 0.01 for _, v_ in ap), "; ".join(f"{nm} {v_:.3f}" for nm, v_ in ap)))
    # 11 손잡이·손가락 자리
    fg, fwh = finger_gap()
    y_low = AX[1] + min(HR * math.sin((PAD_A0 + p) * DEG) for p in (-47.0, 47.0)) - K.SKEWER_D / 2
    engage = round(Z_PN[1] - Z_HH, 6)
    pad_in = pinion_solid(0.0) ^ _sk(HP[0], HP[1], SK_HAN[1], SK_HAN[2])
    ok11 = HR >= 18 and engage >= 8 and SK_HAN[2] <= 60 and fg >= FING_NEED * 1.1 and y_low - K.BASE_TOP >= 12 and vol(pad_in) < 0.01
    rows.append(K.row(f"손가락 자리: 손잡이 꼬치 끝 {FING_L:g} mm 둘레 지름 {FING_D:g} mm 원통이 다른 모든 부품·뒤판·바닥판에서 {FING_NEED:g} mm 이상(왕복 내내), 손잡이 18 mm 이상·8 mm 이상 물림·끝 60 mm 이내", ok11,
                      f"손잡이 꼬치가 축에서 {HR:g} mm, 구멍에 {engage:g} mm 물림, 뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g}, 가장 낮을 때 바닥판 위 {y_low - K.BASE_TOP:.0f} mm. "
                      f"손가락 원통({SK_HAN[2] - FING_L:g}~{SK_HAN[2]:g})을 피니언 각 −47 ~ +47도에서 3도 씩 옮기며 피니언·랙·받침틀·롤러·다리·꼬치·고리·뒤판·바닥판과의 가장 가까운 거리 {fg:.1f} mm({fwh[0]}, 각 {fwh[1]:.0f}도, 기준의 1.1배 {FING_NEED * 1.1:.1f} 이상). "
                      f"손잡이가 구멍에 끼는 자리 겹침 {vol(pad_in):.4f}"))
    # 12 앞뒤 쌓기와 빠지지 않음
    slide_f = Z_BR[0] - Z_PN[1]
    p_fwd = vol(pinion_solid(0.0, dz=slide_f + 0.5) ^ bridge_asm())
    r_fwd = vol(rack_solid(0.0, 0.0, Z_BR[0] - Z_RK[1] + 0.5) ^ bridge_asm())
    r_back = vol(rack_solid(0.0, 0.0, -(Z_RK[0] - Z_FR[1]) - 0.5) ^ frame_asm())
    p_gap = Z_HUB0 - Z_FRB[1] - POST_CH
    p_back = vol(pinion_solid(0.0, dz=-p_gap - 0.5) ^ frame_asm())
    ro_fwd = vol(roller_solid(PINS[0]).translate((0, 0, Z_BR[0] - Z_ROLL[1] + 0.5)) ^ bridge_asm())
    ro_back = vol(roller_solid(PINS[0]).translate((0, 0, -(Z_ROLL[0] - Z_FR[1]) - 0.5)) ^ frame_asm())
    engage_post = Z_POST[1] - (Z_HUB0 + slide_f)
    ok12 = (Z_PN[0] - Z_FR[1] >= 0.3 and Z_RK[0] - Z_FR[1] >= 0.3 and Z_BR[0] - Z_PN[1] >= 1.0 and Z_ROLL[0] >= Z_FR[1] + 0.3 and Z_BR[0] - Z_ROLL[1] >= 0.3
            and Z_RING[0] - Z_BR[1] >= 0.3 and SK_PIN[2] - Z_RING[1] >= 4.0 and p_fwd > 1 and r_fwd > 1 and r_back > 1 and p_back > 1 and ro_fwd > 1 and ro_back > 1
            and engage_post >= 12.0 and Z_POST[1] <= Z_PN[1] - 0.3 and Z_HH - Z_PN[0] >= 2.0 and SK_PIN[1] <= -K.BOARD_T - 1.5)
    rows.append(K.row("앞뒤(z) 쌓기와 빠지지 않음: 피니언이 고정 굴대에 길게 걸림, 이 맞물림 같은 층, 다리가 앞에서 피니언·랙·롤러를 막고 받침틀이 뒤에서 받침", ok12,
                      f"받침틀 밑판 {Z_FRB[0]:g}~{Z_FRB[1]:g}·꼬치 자리 {Z_FR[0]:g}~{Z_FR[1]:g}·고정 굴대 ~{Z_POST[1]:g} · 피니언 뒤 통 {Z_HUB0:g}~{Z_PN[0]:g} · 피니언·랙 {Z_PN[0]:g}~{Z_PN[1]:g}(같은 층, 두께 {Z_PN[1] - Z_PN[0]:g}) · "
                      f"롤러 {Z_ROLL[0]:g}~{Z_ROLL[1]:g} · 다리 {Z_BR[0]:g}~{Z_BR[1]:g} · 고리 {Z_RING[0]:g}~{Z_RING[1]:g} · 안내 꼬치 {SK_PIN[1]:g}~{SK_PIN[2]:g}(고리 앞으로 {SK_PIN[2] - Z_RING[1]:g} mm). "
                      f"피니언이 앞으로 {slide_f + 0.5:g} mm 가려 하면 다리와 {p_fwd:.1f}, 랙은 {r_fwd:.1f}, 롤러는 {ro_fwd:.1f}; 뒤로 가려 하면 랙 {r_back:.1f}·피니언 {p_back:.1f}·롤러 {ro_back:.1f} 세제곱 mm 겹쳐 막혀요(걸림). "
                      f"앞으로 가장 나가도 피니언 구멍이 굴대에 {engage_post:g} mm 걸려 있어요. 손잡이 구멍 바닥 아래 {Z_HH - Z_PN[0]:g} mm 막힘"))
    # 13 꼬치 길이
    ok13 = (all(s_["len"] % 5 == 0 for s_ in SKEWERS) and abs(SK_PIN[2] - SK_PIN[1] - SKEWERS[0]["len"]) < 1e-9 and abs(SK_HAN[2] - SK_HAN[1] - SKEWERS[1]["len"]) < 1e-9
            and SK_PIN[2] <= 40 and SK_HAN[2] <= 60 and min(s_["len"] for s_ in SKEWERS) >= 15 and SKEWERS[0]["count"] == len(PIN_H) and sum(RINGS.values()) == len(PIN_H))
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에 꽂는 꼬치 앞으로 40 mm 이내·손잡이 끝 60 mm 이내, 개수·고리 수가 자리 수와 같음", ok13,
                      f"안내 꼬치 {SK_PIN[0]} mm {SKEWERS[0]['count']}개({SK_PIN[1]:g}~{SK_PIN[2]:g}), 손잡이 {SK_HAN[0]} mm {SKEWERS[1]['count']}개(뒤판 앞 {SK_HAN[1]:g}~{SK_HAN[2]:g}), 얇은 고리 {RINGS[2]}개"))
    # 14 구멍 크기
    hr = {"피니언 굴대 구멍(도는)": (_hole_r(pinion_asm(), 8.0, (0.0, 0.0)), BORE_D / 2),
          "롤러 구멍(도는)": (_hole_r(roller_asm(), 17.0, (0.0, 0.0)), K.TURN_D / 2),
          "받침틀 꼬치 구멍(꼭 낌)": (_hole_r(frame_asm(), 5.0, PINS[0]), K.FIT_D / 2),
          "다리 꼬치 구멍(꼭 낌)": (_hole_r(bridge_asm(), 27.0, PINS[0]), K.FIT_D / 2),
          "랙 긴 홈(롤러가 구름)": (_hole_r(rack_asm(), 17.0, (0.0, Y_G)), SLOT_HW),
          "손잡이 구멍(꼭 낌)": (_hole_r(pinion_asm(), 20.0, HP), K.FIT_D / 2)}
    ok14 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    bore_play = (BORE_D - POST_D) / 2
    hb = _hole_r(pinion_asm(), Z_HH - K.FIT_D / 2 - 0.3, HP)          # 뾰족한 원뿔 바닥 아래 0.3 mm 는 막혀 있어야
    rows.append(K.row("꼬치·굴대·롤러가 구멍에 들어감(부품을 잘라 잼), 손잡이 구멍은 바닥이 막힘, 굴대 틈 한쪽 0.2", ok14 and hb == 0.0 and abs(bore_play - 0.2) < 1e-6,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 {K.SKEWER_D:g}, 고정 굴대 지름 {2 * (POST_D / 2 + 1.0 - _hole_r(frame_asm(), 15.0, (AX[0] + POST_D / 2 + 1.0, AX[1]))):.2f}, 굴대 구멍 틈 한쪽 {bore_play:g}, 롤러 지름 {2 * R_ROLL:g}·홈 폭 {2 * SLOT_HW:g}; 손잡이 구멍 바닥(z {Z_HH:g}) 아래 막힘"))
    # 15 살 두께
    thin_bar = Z_FRB[1] - Z_FRB[0]
    walls = {"받침틀 밑판": K.min_wall(K.D.man_slice(frame_asm(), 2.0)),
             "받침틀 꼬치 자리": K.min_wall(K.D.man_slice(frame_asm(), 7.0).difference(circ(POST_D / 2 + 0.5, AX))),
             "롤러 벽": K.min_wall(K.D.man_slice(roller_asm(), 17.0)),
             "피니언 뒤 통 벽": K.min_wall(K.D.man_slice(pinion_asm(), 8.0)),
             "받침틀 막대 두께": thin_bar,
             "다리": K.min_wall(K.D.man_slice(bridge_asm(), 27.0)),
             "랙 몸통(홈·살 빼기 창 둘레, 이뿌리 선 위)": K.min_wall(K.D.man_slice(rack_asm(), 17.0).intersection(box(-BAR_X - 1, Y_ROOT, BAR_X + 1, Y_BODY + PL_T + 1))),
             "랙 홈 끝 바깥": BAR_X - SLOT_C - SLOT_HW,
             "피니언 바퀴살 창 둘레(이뿌리 원 안)": K.min_wall(K.D.man_slice(pinion_asm(), 17.0).intersection(circ(RF, n=360))),
             "피니언 굴대 구멍 둘레 몸통": WIN_C - WIN_R - BORE_D / 2,
             "손잡이 구멍 둘레": PAD_R - K.FIT_D / 2,
             "손잡이 구멍 바닥 원뿔 끝 아래": Z_HH - K.FIT_D / 2 - Z_PN[0],
             "랙 이끝": tip_r, "피니언 이끝": tip_g}
    wmin = min(v for v in walls.values() if v is not None)
    rows.append(K.row("살 두께 2 mm 이상(이끝은 위 이 모양 검사에서 1.2 mm 이상)", wmin >= 1.2 and all(v >= K.MIN_WALL - 1e-6 for k_, v in walls.items() if "이끝" not in k_ and v is not None),
                      ", ".join(f"{k_} {v:.1f}" for k_, v in walls.items() if v is not None)))
    # 16 서포트·STL·크기
    rep, ok_ov = [], True
    for p in PARTS:
        tm = K.to_mesh(p["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        badf = (nz < -0.72) & (zc > 0.05)
        a = float(ar[badf].sum())
        ok_ov &= a < 1.0
        rep.append(f"{p['file'][4:-4]} {a:.1f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 바닥이 아닌 곳에 45도보다 눕는 아래 면이 없음)", ok_ov, "넓이(제곱 mm): " + ", ".join(rep)))
    wt = {p["file"][4:-4]: _watertight(p["make"]()) for p in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sizes = []
    for p in PARTS:
        b = p["make"]().bounding_box()
        sizes.append((p["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s_ <= K.BED - 6 and abs(z) < 1e-6 for _, s_, z in sizes), ", ".join(f"{n_} {s_:.0f}" for n_, s_, z in sizes) + " mm"))
    # 17 무대 안
    xl = STOP + ROLL_PLAY + PL_HT
    ok17 = xl <= K.BOARD_X[1] and AX[1] + HR + PAD_R <= K.BOARD_Y[1] and Y_BODY + PL_T <= K.BOARD_Y[1] and frame_plan().bounds[1] - K.BASE_TOP >= 5
    rows.append(K.row("무대 안: 랙 판이 가장 멀리 가도 뒤판 안, 위 끝이 뒤판 안, 받침틀이 바닥판 위", ok17,
                      f"판 끝이 가장 멀 때 ±{xl:g}(뒤판 ±{K.BOARD_X[1]:g}), 랙 위 끝 {Y_BODY + PL_T:g}(뒤판 위 끝 {K.BOARD_Y[1]:g}), 받침틀 아래 끝 바닥판 위 {frame_plan().bounds[1] - K.BASE_TOP:.0f} mm"))
    return rows


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    g = GUIDE["steps"]
    return dict(
        turn=0,
        view=dict(az=-26, el=16, zoom=1.0),
        steps=[
            dict(text=g[0], add=[]),
            dict(text=g[1], add=[dict(kind="skewer", len=SK_PIN[0], at=h, solid=pin_solid(p)) for h, p in zip(PIN_H, PINS)]),
            dict(text=g[2], add=[dict(kind="print", file="113-frame.stl", solid=frame_asm())]),
            dict(text=g[3], add=[dict(kind="print", file="113-roller.stl", solid=roller_solid(p)) for p in PINS]),
            dict(text=g[4], add=[dict(kind="print", file="113-pinion.stl", solid=pinion_solid(0.0))]),
            dict(text=g[5], add=[dict(kind="print", file="113-rack.stl", solid=rack_solid(0.0))]),
            dict(text=g[6], add=[dict(kind="print", file="113-bridge.stl", solid=bridge_asm())]
                 + [dict(kind="ring", t=2, solid=_ring(*p, Z_RING[0])) for p in PINS]),
            dict(text=g[7], add=[dict(kind="skewer", len=SK_HAN[0], at="손잡이", solid=handle_solid(0.0))]),
            dict(text=g[8], add=[]),
        ])
