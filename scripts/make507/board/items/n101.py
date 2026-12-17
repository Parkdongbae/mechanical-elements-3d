# 101 매달린 홈 막대 슬라이더(구멍판 방식) — 위에 매달려 흔들리는 홈 팔이, 홈에 든 핀으로 가로 막대를 곧게 왕복시킨다.
# 3D 모델 src/mm507/models/m101.ts, 키트 src/mm507/kit/k101.ts(K101·swing101·slottedArm101·slideBar101·barGuide101), 설계표 docs/mm507-sheets/101.md.
# 좌표(mm): x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0). 모델은 ×50 이 원칙이지만 이 번호는 아래처럼 옮겼어요.
#
# 원본과 같은 것: 걸이 축 하나에 매달린 곧은 홈 팔(핀 쪽은 길쭉한 홈, 아래는 손으로 잡는 꼬리), 홈 속의 핀을 꿴 수평 막대,
#   막대를 꿰어 곧게만 가게 하는 안내 둘(왼쪽·오른쪽), 팔이 기울면 막대가 걸이 축 아래 높이 H 에서 H·탄젠트(기운 각)만큼 가는 것,
#   기울수록 핀이 홈 아래로 미끄러지는 것(걸이 축에서 핀까지 H / 코사인(기운 각)).
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · 걸이 축 = 뒤판 맨 위 줄의 꼬치(K15). 천장 들보·귀는 빼고 꼬치가 걸이 핀 구실을 해요.
#   · 핀 기둥(지름 8)에 헐겁게 도는 굴림 통(바깥 지름 24, 고리 하나)을 끼웠어요(모델에 없음). 핀이 홈 벽에 미끄러지면 막대를 위·아래로 누르는 마찰이 생겨
#     안내가 탄젠트(45도 − 기운 각의 반)쯤에서 잠기는데(28도면 0.60), 통이 홈 벽에서 구르면 미끄럼은 핀과 통 사이에서만 생겨 홈 벽에서 본 마찰이
#     마찰 계수 × (통 구멍 반지름 ÷ 통 반지름)쯤으로 줄어요. 그래서 흔들림을 모델 28도에 가까운 27도까지 되살렸어요.
#   · 걸이 축에서 막대까지 43 → 40 mm(구멍 줄), 왕복 폭 모델 45.7 → 약 40 mm. 통 구멍 틈 0.2 + 홈 틈 0.2 때문에 방향을 바꿀 때 약 1.1도 헛돌아요(학생 글에 적음).
#     50 mm 로 하면 막대가 180 mm 를 넘거나 멈춤 자리에서 뒤판 밖으로 나가요.
#   · 팔 판 뒤쪽은 통이 구르는 넓은 홈, 앞쪽 2 mm 는 핀만 지나는 좁은 홈(통이 앞으로 빠지지 않게 막는 턱). 안내는 막대가 지나는 네모 터널(뒤판 쪽이 열림) + 꼬치 구멍 둘.
#   · 핀을 미는 통은 막대보다 앞에 있어서, 막대가 얇으면 막대를 터널 속에서 비트는 힘이 생겨 잠겨요(입체 힘 계산).
#     그래서 터널을 지나는 막대 양쪽을 앞면 15 까지 두껍게 하고, 팔이 지나는 가운데만 얇고 위·아래로 넓게 했어요(넓은 판의 양 끝이 멈춤 턱).
#   · 멈춤 턱이 안내 안쪽 면에 닿아 팔이 28.6도쯤 넘게 기울지 못해요(더 기울면 막대가 안내에서 빠져요).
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

NO = 101
NAME = "매달린 홈 막대 슬라이더"
MODEL = "m101"

# ═════════════════ 모델 값 → 치수 ═════════════════
M_H = 0.86 * K.UNIT                # 모델: 걸이 축에서 막대 가운데선까지 43
M_PIV = (0.0, 2.84 * K.UNIT)       # 모델 걸이 축 (0, 142)
M_AMP = 28.0                       # 모델 흔들림 ±28도
M_STROKE = 2 * M_H * math.tan(math.radians(M_AMP))      # 모델 왕복 폭 약 45.7 mm(막대 가운데 ±22.9)

PIV_H = "K15"
PIV = K.hole(PIV_H)                # (0, 160) 걸이 축
BAR_H = "K11"
BAR_C = K.hole(BAR_H)              # (0, 120) 막대 가운데선·핀 가운데(막대가 가운데에 올 때)
H = PIV[1] - BAR_C[1]              # 40: 걸이 축에서 막대 가운데선까지(모델 43)
PHI_MAX = 27.0                     # 흔들림(모델 28도)
X_AMP = H * math.tan(math.radians(PHI_MAX))      # 막대 가운데가 가운데에서 한쪽으로 가는 거리(틈 없을 때) 20.4

# ── 핀 기둥과 굴림 통 ──
PIN_R = 4.0                        # 핀 기둥 반지름(지름 8)
ROLL_R = 12.0                      # 굴림 통 바깥 반지름(지름 24)
ROLL_HOLE = PIN_R + 0.2            # 통 구멍 반지름 4.2(핀과 한쪽 0.2 틈: 헛도는 각을 줄임)
ROLL_L = 6.5                       # 통 길이(앞뒤)
SLOT_CL = 0.2                      # 통과 홈 벽 사이 한쪽 틈
R_EFF = ROLL_R - (ROLL_HOLE - PIN_R)             # 11.8: 핀 가운데가 홈 가운데선에서 비킬 수 있는 몫까지 친 「핀 + 통」 반지름(움직임 계산용)
STROKE = 2 * X_AMP                                         # 틈 없이 계산한 왕복 폭 40.8
RUN = 2 * (X_AMP - (SLOT_CL + ROLL_HOLE - PIN_R) / math.cos(math.radians(PHI_MAX)))   # 39.9: 실제 왕복 폭(통과 홈 틈 + 통 구멍 틈만큼 덜 감, 학생 글·그림에 씀)

# ── 가로 막대(핀 기둥·멈춤 턱 한 몸) ──
BAR_HL = 90.0                      # 가운데에서 한쪽 끝까지(전체 180)
BAR_HT = 9.0                       # 막대 높이(y, 터널을 지나는 곳)
BAR_T = 5.0                        # 가운데 얇은 곳 두께(d)
BAR_D0 = 0.4                       # 막대 뒷면(뒤판에서 0.4 띄움)
BAR_D1 = BAR_D0 + BAR_T            # 5.4 가운데 얇은 곳 앞면(통 뒷면이 여기, 팔 판은 이 앞을 지나요)
BAR_D1T = 15.0                     # 양쪽 두꺼운 곳 앞면(통이 핀을 미는 높이 전체가 터널이 받치는 높이 안)
X_THIN = 23.5                      # 가운데 얇은 곳: 핀 가운데에서 양쪽 23.5(팔 몸통은 막대 높이에서 핀에서 21.6 mm 안)
X_STOP = 21.4                      # 막대 가운데가 여기까지 가면 멈춤 턱이 안내 안쪽 면에 닿음(보통은 19.9 까지)
LUG_W = 3.5                        # 멈춤 턱 가로 폭(잴 때 쓰는 끝 몫)
LUG_HY = BAR_HT / 2 + 3.0          # 가운데 얇은 판이 막대 가운데선에서 위·아래로(7.5): 터널(4.9)보다 커서 터널에 못 들어가고, 판의 양 끝이 멈춤 턱
PIN_TOP = 19.5                     # 핀 기둥 끝(팔 앞면 밖으로 나옴)

# ── 안내(막대가 지나는 네모 터널 + 꼬치 구멍 둘) ──
G_X = 60.0                         # 안내 가운데 가로 자리(가운데에서 ±60): E, Q 줄
G_HOLES = (("E10", "E12"), ("Q10", "Q12"))   # (왼쪽 안내, 오른쪽 안내) 꼬치 구멍
G_W = 14.0                         # 막대 방향 길이(x)
G_HT = 30.0                        # 세로(y)
G_DY = 10.0                        # 꼬치 구멍이 막대 가운데선에서 위·아래로
TUN_CL = 0.25                      # 터널과 막대 사이 한쪽 틈
TUN_H = BAR_HT + 2 * TUN_CL        # 9.5
TUN_D1 = BAR_D1T + TUN_CL          # 15.25(터널 앞쪽 끝 = 앞 벽 뒷면). 터널은 뒤판 쪽이 열려 있어요
G_TOP = TUN_D1 + 2.0               # 17.25(앞 벽 두께 2)
LUG_X1 = G_X - G_W / 2 - X_STOP    # 31.6 멈춤 턱 바깥 면(핀 가운데에서)
LUG_X0 = LUG_X1 - LUG_W            # 28.1
GD_SK = 35                         # 안내 꼬치 길이
GD_BACK = K.BOARD_T + 2.0          # 꼬치가 뒤판 앞면에서 뒤로 나간 길이 8
GD_FRONT = GD_SK - GD_BACK         # 27
RING_T = 2.0
RING_GAP = 0.4
G_RING_D0 = G_TOP + RING_GAP       # 17.65

# ── 홈 팔 ──
A_D0, A_D1 = 8.3, 16.0             # 팔 판(앞뒤 d). 막대 가운데 앞면 5.4 보다 2.9 앞(꼬치 위에서 팔이 기우는 몫 2~2.5 mm 를 남김)
LIP_D0 = 14.0                      # 팔 판 앞쪽 턱(14~16): 핀만 지나는 좁은 홈. 그 뒤(8~14)는 통이 구르는 넓은 홈
A_T = A_D1 - A_D0
EYE_R = 7.5                        # 눈(걸이 축 둘레) 반지름
EYE_BACK = 0.0                     # 눈 뒤 돋을이 뒤판에 닿음
STEM_HW = 4.5                      # 자루 반폭
SLOT_HW = ROLL_R + SLOT_CL         # 넓은 홈 반폭 12.2(통과 한쪽 0.2 틈)
LIP_HW = PIN_R + 1.2               # 좁은 홈 반폭 5.2(핀이 비켜도 닿지 않음)
SLOT_S0, SLOT_S1 = 30.0, 56.0      # 홈에서 핀 가운데가 갈 수 있는 곳(걸이 축에서 잰 거리)
RAIL = 4.6                         # 홈 옆 살
BODY_HW = SLOT_HW + RAIL           # 몸통 반폭 16.8
BODY_S0 = SLOT_S0 - SLOT_HW - RAIL     # 몸통(홈 둘레 넓은 곳) 시작
TAIL_HW = 5.5                      # 꼬리 반폭
S_H = 75.0                         # 걸이 축에서 손잡이 꼬치 구멍까지
TAIL_R = 6.5                       # 손잡이 돋을 반지름
TAIL_BACK = 4.5                    # 손잡이 돋을 뒷면(꼬리 끝은 팔이 기울면 3 mm 뒤로 가므로 뒤판에서 띄움)
HAND_FLOOR = 6.5                   # 손잡이 구멍 막힌 바닥(돋을 뒷면에서 2)
HAND_DEPTH = A_D1 - HAND_FLOOR     # 9.5
HANDLE_SK = 35
HANDLE_FREE = HANDLE_SK - HAND_DEPTH       # 25.5
HANDLE_TIP = A_D1 + HANDLE_FREE            # 41.5(손가락이 안내 앞을 넉넉히 지나게)
FINGER_D, FINGER_LEN = 16.0, 15.0

PV_SK = 35                         # 걸이 축 꼬치 길이
PV_FRONT = PV_SK - GD_BACK         # 27
PV_RING_D0 = A_D1 + RING_GAP       # 16.4
PV_RING_T = 4.0                    # 걸이 축은 두꺼운 고리(4 mm)

assert PV_SK == GD_SK == HANDLE_SK    # 걸이 축·안내·손잡이 꼬치는 모두 같은 길이라 한 줄로 적어요
SKEWERS = [
    dict(len=GD_SK, count=6, use=f"걸이 축 1개({PIV_H}), 안내 꼬치 4개({'·'.join(h for ab in G_HOLES for h in ab)}), 손잡이 1개(팔 꼬리 끝)",
         at=[PIV_H] + [h for ab in G_HOLES for h in ab]),
]
RINGS = {2: 4, 4: 1}
BUY = []

MU_LIST = (0.3, 0.5)
HAND_N = 10.0
PLA_G = 1.24e-3                    # g / mm^3
FILL = 0.5                         # 속 채움을 반으로 잡음


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    g = circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y))
    return K.prism(g, d0, d0 + t)


# ═════════════════ 홈 팔(걸이 축이 원점, 아래(−y)로 늘어짐) ═════════════════
def arm_plan():
    stem = box(-STEM_HW, -BODY_S0 - 2.0, STEM_HW, 0.0)
    s_end = SLOT_S1 + SLOT_HW + RAIL
    body = LineString([(0.0, -SLOT_S0), (0.0, -SLOT_S1)]).buffer(BODY_HW, 64)      # 홈 둘레(두 끝은 둥글게: 안내에서 멀어요)
    tail = box(-TAIL_HW, -S_H, TAIL_HW, -s_end + 6.0)
    g = unary_union([circ(EYE_R, 128), stem, body, tail, circ(TAIL_R, 128, 0.0, -S_H)])
    g = g.buffer(2.0, join_style=1).buffer(-2.0, join_style=1)         # 안쪽 모서리를 반지름 2 로 둥글게
    g = g.buffer(-2.0, join_style=1).buffer(2.0, join_style=1)         # 바깥 모서리도 반지름 2 로 둥글게
    return g


def slot_shape():
    """통이 구르는 넓은 홈(팔 판 뒤쪽 A_D0~LIP_D0)"""
    return LineString([(0.0, -SLOT_S0), (0.0, -SLOT_S1)]).buffer(SLOT_HW, 64)


def lip_slot():
    """핀만 지나는 좁은 홈(팔 판 앞쪽 턱 LIP_D0~A_D1)"""
    return LineString([(0.0, -SLOT_S0), (0.0, -SLOT_S1)]).buffer(LIP_HW, 64)


def arm_front2d(phi=0.0):
    """앞에서 본 팔(앞면: 좁은 홈만 보임), 조립 좌표"""
    g = arm_plan().difference(lip_slot()).difference(K.turn_hole(0.0, 0.0)).difference(K.fit_hole(0.0, -S_H))
    return affinity.translate(affinity.rotate(g, phi, origin=(0.0, 0.0)), PIV[0], PIV[1])


def arm_plate_plan():
    return arm_plan().difference(slot_shape()).difference(K.turn_hole(0.0, 0.0)).difference(K.fit_hole(0.0, -S_H))


@lru_cache(None)
def arm_local():
    """원점 = 걸이 축, 팔이 아래로 늘어진 자세. d 는 조립 좌표(뒤판 앞면 0)"""
    plate = K.prism(arm_plan().difference(slot_shape()), A_D0, LIP_D0 + 0.01) + K.prism(arm_plan().difference(lip_slot()), LIP_D0, A_D1)
    eye = K.prism(circ(EYE_R, 96), EYE_BACK, A_D0 + 0.01)
    tail = K.prism(circ(TAIL_R, 96, 0.0, -S_H), TAIL_BACK, A_D0 + 0.01)
    m = plate + eye + tail
    m = m - K.prism(K.turn_hole(0.0, 0.0), EYE_BACK - 1.0, A_D1 + 1.0)
    m = m - K.prism(K.fit_hole(0.0, -S_H), HAND_FLOOR, A_D1 + 1.0)
    return m


def arm_solid(phi, ox=0.0, oy=0.0, dd=0.0):
    """phi = 반시계로 기운 각(도, + 이면 꼬리가 오른쪽)"""
    return arm_local().rotate((0.0, 0.0, phi)).translate((PIV[0] + ox, PIV[1] + oy, dd))


def arm_print():
    """앞면을 바닥에 놓고 뒤쪽 돋을이 위로 서게(받침 없음). 조립 좌표를 뒤집어 d → 14 − d, x 를 거울로"""
    m = arm_local().mirror((0.0, 0.0, 1.0)).translate((0.0, 0.0, A_D1))
    return m.translate((0.0, 0.0, 0.0))


def arm_pos(phi, s, ox=0.0, oy=0.0):
    """팔 위에서 걸이 축으로부터 s 떨어진 중심선 위의 점"""
    a = math.radians(phi)
    return (PIV[0] + ox + s * math.sin(a), PIV[1] + oy - s * math.cos(a))


def handle_pos(phi, ox=0.0, oy=0.0):
    return arm_pos(phi, S_H, ox, oy)


def handle_solid(phi, ox=0.0, oy=0.0):
    x, y = handle_pos(phi, ox, oy)
    return _sk(x, y, HAND_FLOOR, HANDLE_TIP)


# ═════════════════ 가로 막대(핀 한 몸) ═════════════════
@lru_cache(None)
def bar_local():
    """원점 = 핀 가운데(막대가 가운데에 올 때 K6). 막대는 −x·+x 로 BAR_HL 씩.
    가운데(핀에서 ±X_THIN)는 얇고(앞면 5.4, 팔 판이 이 앞을 지남), 양쪽은 앞면 15 까지 두꺼워요. 두꺼운 곳 시작에 위·아래로 나온 멈춤 턱."""
    return bar_nopin() + K.prism(circ(PIN_R, 96), BAR_D1 - 0.01, PIN_TOP)


@lru_cache(None)
def bar_nopin():
    m = _box3(-BAR_HL, BAR_HL, -BAR_HT / 2, BAR_HT / 2, BAR_D0, BAR_D1)
    m = m + _box3(-LUG_X1, LUG_X1, -LUG_HY, LUG_HY, BAR_D0, BAR_D1)          # 가운데 넓은 판(양 끝 = 멈춤 턱). 팔 판과 통은 이 앞을 지나요
    for s in (-1, 1):
        m = m + _box3(min(s * X_THIN, s * BAR_HL), max(s * X_THIN, s * BAR_HL), -BAR_HT / 2, BAR_HT / 2, BAR_D0, BAR_D1T)
    return m


def lugs(x):
    """막대가 x 에 있을 때 멈춤 턱 둘(가운데 넓은 판의 양 끝 LUG_W 몫, 조립 좌표)"""
    return [_box3(BAR_C[0] + x + min(s * LUG_X0, s * LUG_X1), BAR_C[0] + x + max(s * LUG_X0, s * LUG_X1), BAR_C[1] - LUG_HY, BAR_C[1] + LUG_HY, BAR_D0, BAR_D1)
            for s in (-1, 1)]


def bar_body(x):
    return bar_nopin().translate((BAR_C[0] + x, BAR_C[1], 0.0))


def bar_solid(x, dy=0.0, tilt=0.0):
    m = bar_local()
    if tilt:
        m = m.rotate((0.0, 0.0, tilt))
    return m.translate((BAR_C[0] + x, BAR_C[1] + dy, 0.0))


def pin_solid(x, dy=0.0):
    return K.prism(circ(PIN_R, 96, BAR_C[0] + x, BAR_C[1] + dy), BAR_D1, PIN_TOP)


# ═════════════════ 굴림 통(핀 기둥에 헐겁게 끼우는 고리) ═════════════════
ROLL_D0 = BAR_D1 + 0.3                     # 그림·검사 자리: 통 뒷면(막대 앞면에서 0.3 띄움)


def roller_plan(x=0.0, y=0.0):
    return circ(ROLL_R, 128, x, y).difference(circ(ROLL_HOLE, 128, x, y))


@lru_cache(None)
def roller_local():
    return K.prism(roller_plan(), 0.0, ROLL_L)


def roller_solid(x, dy=0.0, d0=ROLL_D0):
    """핀 가운데와 같은 가운데(조립·그림 자리)"""
    return roller_local().translate((BAR_C[0] + x, BAR_C[1] + dy, d0))


def roller_print():
    return roller_local()


def bar_print():
    """핀 쪽 면이 위, 뒷면이 바닥(받침 없음). 조립 좌표에서 d 를 BAR_D0 만큼 내림"""
    return bar_local().translate((0.0, 0.0, -BAR_D0))


# ═════════════════ 안내 ═════════════════
def guide_plan():
    return box(-G_W / 2, -G_HT / 2, G_W / 2, G_HT / 2).difference(unary_union([K.fit_hole(0.0, -G_DY), K.fit_hole(0.0, G_DY)]))


@lru_cache(None)
def guide_local():
    m = K.prism(guide_plan(), 0.0, G_TOP)
    tun = _box3(-G_W / 2 - 1.0, G_W / 2 + 1.0, -TUN_H / 2, TUN_H / 2, -1.0, TUN_D1)
    return m - tun


def guide_solid(i, dx=0.0, dy=0.0):
    return guide_local().translate((K.hole(G_HOLES[i][0])[0] + dx, BAR_C[1] + dy, 0.0))


def guide_print():
    """앞 벽(터널 덮개)을 바닥에 놓고 터널이 위로 열리게: 공중에 걸친 다리가 없어요"""
    return guide_local().mirror((0.0, 0.0, 1.0)).translate((0.0, 0.0, G_TOP))


GUIDE_X = [K.hole(G_HOLES[i][0])[0] for i in range(2)]      # −50, +50


# ═════════════════ 부품 표 ═════════════════
PARTS = [
    dict(file="101-arm.stl", label="홈 팔(눈 + 홈 + 꼬리 + 손잡이 구멍, 한 몸)", count=1, make=arm_print,
         pose="앞면(납작한 면)을 바닥에 놓고, 뒤쪽 돋을 둘이 위로 서게 뽑아요(받침 없어요)"),
    dict(file="101-bar.stl", label="가로 막대(핀 기둥·멈춤 턱 한 몸)", count=1, make=bar_print,
         pose="뒷면을 바닥에 놓고 두꺼운 양쪽과 핀 기둥이 위로 서게 뽑아요(받침 없어요)"),
    dict(file="101-guide.stl", label="안내(막대가 지나는 터널 + 꼬치 구멍 둘)", count=2, make=guide_print,
         pose="앞 벽(터널 덮개)을 바닥에 놓고 터널이 위로 열리게 뽑아요(받침 없어요)"),
    dict(file="101-roller.stl", label="굴림 통(핀 기둥에 헐겁게 끼우는 고리)", count=1, make=roller_print,
         pose="눕혀서(납작한 면이 바닥) 뽑아요(받침 없어요)"),
]


# ═════════════════ 무대·꼬치·고리 입체(조립 좌표) ═════════════════
def board_slab():
    return _box3(-115.0, 115.0, 3.0, 173.0, -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def pivot_skewer(ox=0.0, oy=0.0):
    return _sk(PIV[0] + ox, PIV[1] + oy, -GD_BACK, PV_FRONT)


def pivot_ring(ox=0.0, oy=0.0):
    return _ring(PIV[0] + ox, PIV[1] + oy, PV_RING_D0, PV_RING_T)


def guide_skewers(i):
    return [_sk(*K.hole(h), -GD_BACK, GD_FRONT) for h in G_HOLES[i]]


def guide_rings(i):
    return [_ring(*K.hole(h), G_RING_D0) for h in G_HOLES[i]]


def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "걸이 축 꼬치": pivot_skewer(), "걸이 축 고리": pivot_ring()}
    for i, nm in enumerate(("왼쪽", "오른쪽")):
        st[f"{nm} 안내"] = guide_solid(i)
        for j, s in enumerate(guide_skewers(i)):
            st[f"{nm} 안내 꼬치{j + 1}"] = s
        for j, s in enumerate(guide_rings(i)):
            st[f"{nm} 안내 고리{j + 1}"] = s
    return st


# ═════════════════ 움직임(실제 윤곽으로 핀이 홈 벽에 밀려 막대가 따라감) ═════════════════
@lru_cache(None)
def arm2d(phi, ox=0.0, oy=0.0):
    return affinity.translate(affinity.rotate(arm_plate_plan(), phi, origin=(0.0, 0.0)), PIV[0] + ox, PIV[1] + oy)


@lru_cache(None)
def _pin64():
    """핀 + 굴림 통을 홈 벽에서 본 원(반지름 R_EFF: 통이 핀에서 구멍 틈만큼 비킨 몫까지 침). 64각형의 변까지 거리가 R_EFF 가 되게 꼭짓점을 조금 밖에"""
    return circ(R_EFF / math.cos(math.pi / 64), 64)


def follow(xb, phi, v, ox=0.0, oy=0.0, dyb=0.0):
    """팔이 phi 에 있을 때 막대 가운데 자리 xb. 겹치면 팔이 가는 쪽(v = +1 오른쪽, −1 왼쪽)으로 닿는 곳까지만 밀려난다(이분법)"""
    arm = arm2d(round(phi, 4), ox, oy)
    pin0 = _pin64()

    def over(x):
        return arm.intersection(affinity.translate(pin0, BAR_C[0] + x, BAR_C[1] + dyb)).area

    if over(xb) < 1e-6:
        return xb
    prev = 0.0
    for k in range(1, 151):                       # 0.02 mm 씩 가며 처음으로 안 겹치는 곳(홈의 반대쪽 벽은 건너뛰지 않게)
        sh = 0.02 * k
        if over(xb + v * sh) <= 1e-6:
            lo, hi = prev, sh
            for _ in range(14):
                mid = (lo + hi) / 2
                if over(xb + v * mid) > 1e-6:
                    lo = mid
                else:
                    hi = mid
            return xb + v * hi
        prev = sh
    raise RuntimeError("핀이 홈에서 풀리지 않아요")


def phi_path(cycles=3, amp=None, n1=70):
    """0 → +끝 → −끝 → +끝 … (한 사이클 = + 끝에서 − 끝을 거쳐 다시 + 끝)"""
    amp = PHI_MAX if amp is None else amp
    pts = [amp * k / n1 for k in range(n1 + 1)]
    for _ in range(cycles):
        pts += [amp - 2 * amp * k / (2 * n1) for k in range(1, 2 * n1 + 1)]
        pts += [-amp + 2 * amp * k / (2 * n1) for k in range(1, 2 * n1 + 1)]
    return pts


@lru_cache(None)
def simulate(direction=1, cycles=3, ox=0.0, oy=0.0, dyb=0.0, amp=None):
    """팔을 0 에서 시작해 direction(+1 이면 먼저 오른쪽)으로 cycles 번 오가게 하며 막대 자리를 입체 윤곽으로 따라감. [(phi, xb)]"""
    path = [direction * p for p in phi_path(cycles, amp)]
    x, out, prev = 0.0, [], 0.0
    for ph in path:
        v = 1.0 if ph > prev else (-1.0 if ph < prev else 0.0)
        if v != 0.0:
            x = follow(x, ph, v, ox, oy, dyb)
        out.append((ph, x))
        prev = ph
    return out


def motion_stats(direction=1, **kw):
    seq = simulate(direction, **kw)
    xs = [x for _, x in seq]
    n1 = 70
    per = 4 * n1                                   # 한 사이클 걸음 수(+ 끝 → − 끝 → + 끝)
    base = n1                                       # 처음 0 → + 끝
    # 사이클마다 + 끝(양 끝)에서의 막대 자리
    ends_p = [seq[base + per * c][1] for c in range(3)]
    ends_m = [seq[base + per * c + 2 * n1][1] for c in range(3)]
    return dict(xmax=max(xs), xmin=min(xs), ends_p=ends_p, ends_m=ends_m, seq=seq)


# ═════════════════ 끼임(잠김) 계산 ═════════════════
_BTM = K.to_mesh(bar_local())
_RTM = K.to_mesh(roller_local())
BAR_W = (_BTM.volume + _RTM.volume) * PLA_G * 9.8e-3            # 막대 + 굴림 통 무게(뉴턴, 속을 꽉 채운 것으로)
BAR_COM_D = float((_BTM.center_mass[2] * _BTM.volume + (ROLL_D0 + ROLL_L / 2) * _RTM.volume) / (_BTM.volume + _RTM.volume))   # 무게중심의 앞뒤 높이


def roll_mu(mu_b):
    """통이 홈 벽에서 구를 때 홈 벽에서 본 마찰(접선 힘 ÷ 미는 힘). 통 구멍에서 마찰 원(반지름 mu_b × 구멍 반지름)이 생기고,
    통의 돌림힘 균형 T × 통 반지름 = mu_b × 구멍 반지름 × 루트(N 제곱 + T 제곱) 에서 T/N = k / 루트(1 − k 제곱), k = mu_b × 구멍 반지름 ÷ 통 반지름"""
    k = mu_b * ROLL_HOLE / ROLL_R
    return k / math.sqrt(1.0 - k * k)


def rolls(mu_b, mu_w):
    """통이 홈 벽에서 미끄러지지 않고 구르는가: 구르는 데 드는 접선 힘 비가 홈 벽 마찰 mu_w 보다 작아야 함. (구르나, 여유 배수)"""
    t = roll_mu(mu_b)
    return t < mu_w, mu_w / t


def slot_mu(mu_p, roll=True):
    """핀(통)이 홈 벽에서 받는 마찰 비: 통이 구르면 roll_mu, 구르지 않고 끌리면(통이 핀에 붙었다고 보면) mu_p 그대로. 홈 벽·통 구멍 마찰은 모두 mu_p"""
    return min(roll_mu(mu_p), mu_p) if roll else mu_p


def _edges():
    """안내 터널 입구·출구의 가로 자리(왼쪽 안내 둘, 오른쪽 안내 둘)"""
    return [gx + s * G_W / 2 for gx in GUIDE_X for s in (-1, 1)]


def pin_force(phi, v, mu_p, n=1.0):
    """핀이 홈 벽에서 받는 힘(가로, 세로). 홈 벽이 미는 힘 n(홈 방향에 수직) + 홈을 따라 미끄러지는 마찰 mu_p·n"""
    a = math.radians(phi)
    nx, ny = math.cos(a), math.sin(a)             # 팔 방향에 수직(팔이 + 쪽으로 돌 때 미는 쪽)
    ax, ay = math.sin(a), -math.cos(a)            # 걸이 축에서 핀 쪽(바깥)
    sg = 0.0 if abs(phi) < 1e-9 else (1.0 if phi * v > 0 else -1.0)      # 핀이 홈을 따라 바깥으로 가면 +1(마찰은 안쪽)
    return n * (v * nx - sg * mu_p * ax), n * (v * ny - sg * mu_p * ay)


_COMB = {}


def _combos(n, r):
    if (n, r) not in _COMB:
        _COMB[(n, r)] = np.array(list(itertools.combinations(range(n), r)), dtype=int).reshape(-1, r)
    return _COMB[(n, r)]


def _lp_max(A, b):
    """A·N = b, N ≥ 0 를 만족하는 닿는 힘 N 가운데 합이 가장 큰 값(꼭짓점을 모두 풀어 봄). 풀 수 없으면 −1, 끝없이 커질 수 있으면(쐐기처럼 스스로 버팀) 무한대"""
    m, n = A.shape
    if n <= m:
        sol = np.linalg.lstsq(A, b, rcond=None)[0]
        if np.linalg.norm(A @ sol - b) < 1e-7 * (1.0 + np.linalg.norm(b)) and (sol > -1e-9).all():
            return float(sol.sum())
        return -1.0
    best = -1.0
    C = _combos(n, m)
    M = A[:, C].transpose(1, 0, 2)
    ok = np.abs(np.linalg.det(M)) > 1e-9
    if ok.any():
        X = np.linalg.solve(M[ok], np.broadcast_to(b, (int(ok.sum()), m))[..., None])[..., 0]
        good = (X > -1e-9).all(axis=1)
        if good.any():
            best = float(X[good].sum(axis=1).max())
    if best >= 0.0:
        C6 = _combos(n, m + 1)
        S = A[:, C6].transpose(1, 0, 2)
        _, sv, vt = np.linalg.svd(S)
        r = vt[:, -1, :]
        null = np.linalg.norm(np.einsum("cij,cj->ci", S, r), axis=1) < 1e-9 * (1.0 + np.abs(A).max())
        same = (r > -1e-12).all(axis=1) | (r < 1e-12).all(axis=1)
        if (null & same).any():
            return math.inf
    return best


def jam_ratio(phi, v, mu_p, mu_g, dy_guides=(0.0, 0.0), d_app=None, d1=None, roll=True):
    """한 자세(팔 각 phi, 막대가 v 방향으로 감)에서 안내 마찰이 막을 수 있는 힘 ÷ 핀이 미는 가로 힘. 1 이상이면 잠김.
    막대를 입체(앞뒤까지)로 보고 힘 다섯 가지(위아래 힘, 앞뒤 힘, 세 방향 돌림힘)의 균형을 풀어요. 핀은 앞뒤 높이 d_app 에서 밀려요.
    닿는 곳: 터널 입구·출구 네 곳의 위·아래 면(막대 두꺼운 곳의 앞·뒤 모서리), 터널 앞 벽(막대 위·아래 모서리), 뒤판(막대 끝, 위·아래 모서리).
    위아래로 기운 자세는 터널 네 곳 중 두 곳이 닿는 모든 직선, 앞뒤로 비틀린 자세는 비틀림(돌기·꼬임) 방향 아홉 가지로 나눠, 그 자세에서 실제로 닿을 수 있는 곳만 써서
    닿는 힘을 풀고(여럿이면 가장 큰 쪽) 가장 큰 값을 돌려준다"""
    d_app = (A_D0 + A_D1) / 2 if d_app is None else d_app
    xp = H * math.tan(math.radians(phi))
    s_pin = H / math.cos(math.radians(phi))
    n_act = HAND_N * S_H / s_pin                   # 손 힘 10 뉴턴이 꼬리에서 홈 벽 힘으로
    fx, fy = pin_force(phi, v, slot_mu(mu_p, roll), 1.0)
    edges = _edges()
    off = [dy_guides[0]] * 2 + [dy_guides[1]] * 2   # 안내 높이 어긋남(꼬치 놀음)
    D0, D1 = BAR_D0, (BAR_D1T if d1 is None else d1)   # 터널 속 막대(두꺼운 곳)의 뒷면·앞면
    dc, h = (D0 + D1) / 2, BAR_HT / 2
    O = np.array([xp, 0.0, dc])
    fr = np.array([-v * mu_g, 0.0, 0.0])

    def col(p, nrm):
        fx_, fy_, fz_ = nrm[0] + fr[0], float(nrm[1]), float(nrm[2])
        rx, ry, rz = p[0] - O[0], p[1] - O[1], p[2] - O[2]
        return [fy_, fz_, ry * fz_ - rz * fy_, rz * fx_ - rx * fz_, rx * fy_ - ry * fx_]

    F, P = np.array([fx, fy, 0.0]), np.array([xp, 0.0, d_app])
    Wf = np.array([0.0, -BAR_W / n_act, 0.0])
    mF = np.cross(P - O, F) + np.cross(np.array([xp, 0.0, BAR_COM_D]) - O, Wf)
    b = -np.array([F[1] + Wf[1], 0.0, mF[0], mF[1], mF[2]])
    xr, xl = max(edges), min(edges)
    best, info = 0.0, None
    cand = [(k, s) for k in range(4) for s in (1, -1)]
    for (k1, s1), (k2, s2) in itertools.combinations(cand, 2):
        if k1 == k2:
            continue
        x1, x2 = edges[k1], edges[k2]
        y1, y2 = off[k1] + s1 * TUN_CL, off[k2] + s2 * TUN_CL         # 닿을 때 막대 가운데선이 있어야 할 높이
        alpha = (y2 - y1) / (x2 - x1)
        d0 = y1 - alpha * (x1 - xp)                                  # xp 에서의 높이
        if not all(abs(d0 + alpha * (edges[k] - xp) - off[k]) <= TUN_CL + 1e-9 for k in range(4)):
            continue
        yb = lambda x: d0 + alpha * (x - xp)
        for yaw in (-1, 0, 1):                     # + 이면 막대 오른쪽 끝이 앞으로: 앞 벽은 맨 오른쪽 터널 끝, 뒤판은 막대 왼쪽 끝에서 닿음
            for roll in (-1, 0, 1):                # + 이면 위 모서리가 앞으로: 위 면은 뒤 모서리, 아래 면은 앞 모서리, 앞 벽은 위, 뒤판은 아래에서 닿음
                cols = []
                for k, s in ((k1, s1), (k2, s2)):
                    yt = off[k] + s * TUN_H / 2
                    dds = (D0, D1) if roll == 0 else (((D0,) if s == 1 else (D1,)) if roll > 0 else ((D1,) if s == 1 else (D0,)))
                    for dd in dds:
                        cols.append(col((edges[k], yt, dd), (0, -s, 0)))
                if not (yaw == 0 and roll == 0):   # 비틀림이 없으면 앞 벽과 뒤판에 함께 닿을 수 없음(앞뒤 틈 0.4)
                    fr_x, bd_x = (edges, [xp - BAR_HL, xp + BAR_HL]) if yaw == 0 else (([xr], [xp - BAR_HL]) if yaw > 0 else ([xl], [xp + BAR_HL]))
                    fys = (h, -h) if roll == 0 else ((h,) if roll > 0 else (-h,))
                    for x in fr_x:
                        for yy in fys:
                            cols.append(col((x, yb(x) + yy, D1), (0, 0, -1)))
                    for x in bd_x:
                        for yy in fys:
                            cols.append(col((x, yb(x) - yy, D0), (0, 0, 1)))
                val = _lp_max(np.array(cols).T, b)
                if val < 0.0:
                    continue
                cap = mu_g * val / max(abs(fx), 1e-9)
                if cap > best:
                    best, info = cap, (k1, s1, k2, s2, yaw, roll)
    return best, info


def d_apps():
    """통이 핀을 미는 힘이 걸리는 앞뒤 높이: 넓은 홈이 통에 닿는 곳의 뒤 끝(팔이 제 무게로 꼬치 위에서 뒤로 기운 몫까지)과 앞 끝(턱 뒷면, 팔이 앞으로 0.4 밀린 몫까지)"""
    s_hi = H / math.cos(math.radians(PHI_MAX))
    return (A_D0 - s_hi * TILT, LIP_D0 + 0.4)


@lru_cache(None)
def jam_worst(mu_p, mu_g, dy_guides=(0.0, 0.0), amp=None, nph=7, roll=True):
    amp = PHI_MAX if amp is None else amp
    best, at = 0.0, None
    for ph in np.linspace(-amp, amp, nph):
        for v in (1, -1):
            for da in d_apps():
                r, info = jam_ratio(float(ph), v, mu_p, mu_g, dy_guides, da, roll=roll)
                if r > best:
                    best, at = r, (float(ph), v, da, info)
    return best, at


def jam_thin_bar():
    """비교용: 막대를 고르게 얇게(앞면 BAR_D1) 했다면 마찰 0.5·0.5 에서 잠김 비(넓은 홈 가운데 높이에서 밂)"""
    return max(jam_ratio(float(ph), v, 0.5, 0.5, (0.0, 0.0), (A_D0 + LIP_D0) / 2, BAR_D1)[0]
               for ph in np.linspace(-PHI_MAX, PHI_MAX, 7) for v in (1, -1))


@lru_cache(None)
def lock_mu(amp=None, dy_guides=(0.0, 0.0), it=11, roll=True):
    """모든 마찰 계수(통 구멍·홈 벽, 막대·안내)가 같은 값 mu 일 때 처음 잠기는 mu(이분법). 한 번이라도 잠김 비 ≥ 1 이 되는 가장 작은 mu"""
    lo, hi = 0.45, 1.25
    for _ in range(it):
        mid = (lo + hi) / 2
        if jam_worst(mid, mid, dy_guides, amp, roll=roll)[0] >= 1.0:
            hi = mid
        else:
            lo = mid
    return hi


# ═════════════════ 막대 자리 · 헛도는 각 ═════════════════
@lru_cache(None)
def bar_x_at(phi):
    """팔을 0 에서 phi 까지 천천히(0.25도씩) 돌렸을 때 막대 가운데 자리(그림·단계용)"""
    n = max(1, int(abs(phi) / 0.25))
    x = 0.0
    for k in range(1, n + 1):
        x = follow(x, phi * k / n, 1.0 if phi > 0 else -1.0)
    return x


def idle_deg(phi0=8.0):
    """팔이 phi0 까지 오른쪽으로 가 막대를 밀고 있다가 방향을 바꿀 때, 막대가 다시 움직이기 전까지 팔이 헛도는 각(도). 윤곽이 처음 닿는 각을 이분법으로 찾음"""
    x = bar_x_at(phi0)
    arm = lambda ph: arm2d(round(ph, 5))

    pin0 = affinity.translate(_pin64(), BAR_C[0] + x, BAR_C[1])

    def over(ph):
        return arm(ph).intersection(pin0).area

    lo, hi = 0.0, 3.0
    for _ in range(18):
        mid = (lo + hi) / 2
        if over(phi0 - mid) > 1e-6:
            hi = mid
        else:
            lo = mid
    # lo: 안 겹치는 마지막 각(헛도는 각의 반대편 끝), hi 가 처음 겹침. 이 사이가 아니라 처음 닿을 때까지의 각 = hi
    return hi


def pin_s(phi, x):
    """핀 가운데가 팔 가운데선 위 걸이 축에서 얼마나 떨어졌나(s)와 가운데선에서 옆으로 비킨 거리(c)"""
    a = math.radians(phi)
    px, py = BAR_C[0] + x - PIV[0], BAR_C[1] - PIV[1]
    s = px * math.sin(a) - py * math.cos(a)
    c = px * math.cos(a) + py * math.sin(a)
    return s, c


# ═════════════════ 힘 ═════════════════
def arm_mass_cg():
    tm = K.to_mesh(arm_local())
    w = tm.volume * PLA_G * FILL * 9.8e-3                    # 뉴턴
    return w, -float(tm.center_mass[1])


def bar_weight():
    return (bar_local().volume() + roller_local().volume()) * PLA_G * FILL * 9.8e-3


def arm_stress():
    """손 HAND_N 이 꼬리 끝(S_H)에서 밀 때 팔 판의 굽힘 응력(판 안쪽 방향이라 층을 따라감). 팔을 s 마다 가로로 잘라 (자른 단면의 관성)로 잼.
    핀 힘 n = 손 × S_H / s핀, 걸이 축 반력 = n − 손. s 가 핀 앞(걸이 축 쪽)이면 M = 반력 × s, 뒤(꼬리 쪽)이면 M = 손 × (S_H − s)"""
    plan = arm_plate_plan()
    best = (0.0, 0.0)
    for s in np.arange(4.0, S_H - 6.0, 1.0):
        sec = plan.intersection(LineString([(-30.0, -s), (30.0, -s)]))
        if sec.is_empty:
            continue
        inertia, c = 0.0, 0.0
        for seg in _slices(sec):
            if seg.length < 0.1:
                continue
            x0, x1 = min(p[0] for p in seg.coords), max(p[0] for p in seg.coords)
            inertia += (x1 ** 3 - x0 ** 3) / 3.0
            c = max(c, abs(x0), abs(x1))
        inertia *= A_T
        res = {}
        for s_pin in (H, H / math.cos(math.radians(PHI_MAX))):
            n = HAND_N * S_H / s_pin
            if s < s_pin:
                m = abs(n - HAND_N) * s
            else:
                m = HAND_N * (S_H - s)
            res[s_pin] = m
        m = max(res.values())
        sig = m * c / inertia
        if sig > best[0]:
            best = (sig, s)
    return best


def _modulus(g):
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


def pin_stress():
    """핀 기둥 아래(막대 앞면 위)의 층 사이 응력: 홈 벽이 핀을 미는 힘(10 N 의 손이 만드는 가장 큰 값 × 마찰 성분 √(1+0.5²))이 팔 판 앞면 가장자리에 걸린다고 잡고,
    기둥을 0.5 mm 마다 실제 입체에서 잘라 둘레(자른 면)의 단면 계수로 나눔. 단위 메가파스칼"""
    n = HAND_N * S_H / H * math.sqrt(1 + 0.5 ** 2)
    m = bar_local()
    best = None
    d = BAR_D1 + 0.25
    while d < PIN_TOP - 0.1:
        sl = K.D.man_slice(m, d)
        comp = [q for q in _slices(sl) if q.area > 1.0 and q.bounds[2] - q.bounds[0] < 20.0]
        if comp:
            q = max(comp, key=lambda t: t.area)
            arm = max(0.0, A_D1 + 2.0 - d)          # 힘이 걸리는 높이(팔 앞면 + 기우는 몫)에서 이 단면까지
            sig = n * arm / _modulus(q)
            if best is None or sig > best[0]:
                best = (sig, d, q.bounds[2] - q.bounds[0], n)
        d += 0.5
    return best


def handle_boss_stress():
    """손잡이 꼬치 끝을 옆으로 HAND_N 밀 때 돋을(층이 가로지르는 곳)의 층 사이 응력. 꼬치는 구멍 입구와 바닥 두 곳에서 받쳐짐"""
    m = arm_local()
    f_open = HAND_N * (HANDLE_FREE + HAND_DEPTH) / HAND_DEPTH
    f_bot = HAND_N * HANDLE_FREE / HAND_DEPTH
    best = None
    d = TAIL_BACK + 0.25
    while d < A_D0 - 0.1:
        sl = K.D.man_slice(m, d)
        g = sl.intersection(circ(TAIL_R + 0.02, 64, 0.0, -S_H))
        comp = [q for q in _slices(g) if q.area > 1.0 and Polygon(q.exterior).contains(Point(0.0, -S_H))]
        if comp:
            q = max(comp, key=lambda t: t.area)
            mom = f_open * (A_D1 - d) - (f_bot * (HAND_FLOOR - d) if d < HAND_FLOOR else 0.0)
            sig = abs(mom) / _modulus(q)
            if best is None or sig > best[0]:
                best = (sig, d, q.bounds[2] - q.bounds[0])
        d += 0.5
    return best


def eye_stress():
    """걸이 축 꼬치의 굽힘: 팔이 주는 가장 큰 힘(핀 힘과 손 힘의 차)이 팔 판 가운데 높이에 걸린다고 잡음. 가장 가는 꼬치(4.8)로. 단위 메가파스칼"""
    n = HAND_N * S_H / H
    r = abs(n - HAND_N) * math.sqrt(1 + 0.5 ** 2)
    d4 = min(K.SKEWER_D, 4.8)
    z = math.pi * d4 ** 3 / 32.0
    return r * (A_D0 + A_D1) / 2 / z, r


def bar_neck_stress():
    """막대 가운데 얇은 판(두께 BAR_T, 높이 2 × LUG_HY)이 핀 힘을 두꺼운 곳으로 넘길 때의 굽힘 응력(메가파스칼). 층(앞뒤로 쌓임)을 따라가는 방향.
    가로 힘이 팔 판 앞면 높이에서 걸린다고 크게 잡아 얇은 판을 앞뒤로 굽히고, 위아래 힘(같은 크기로 크게 잡음)이 핀 가장자리에서 두꺼운 곳까지 굽힘"""
    n = HAND_N * S_H / H * math.sqrt(1 + 0.5 ** 2)
    hh = 2 * LUG_HY
    m_y = n * (A_D1 + 2.0 - (BAR_D0 + BAR_D1) / 2)
    m_d = n * (X_THIN - PIN_R)
    return m_y / (hh * BAR_T ** 2 / 6.0) + m_d / (BAR_T * hh ** 2 / 6.0)


def handle_skewer_stress():
    d4 = min(K.SKEWER_D, 4.8)
    return HAND_N * HANDLE_FREE / (math.pi * d4 ** 3 / 32.0)


def rail_stress():
    """핀이 미는 쪽 홈 옆 살(폭 RAIL)을 홈 길이만큼 걸친 보로 보고(양 끝 단순 받침 = 여유 있게), 핀이 가장 불리한 자리에 있을 때의 굽힘 응력(메가파스칼)"""
    L = (SLOT_S1 + SLOT_HW) - (SLOT_S0 - SLOT_HW)
    z = A_T * RAIL ** 2 / 6.0
    worst = 0.0
    for ph in (0.0, PHI_MAX):
        s_pin = H / math.cos(math.radians(ph))
        n = HAND_N * S_H / s_pin * math.sqrt(1 + 0.5 ** 2)
        a = s_pin - (SLOT_S0 - SLOT_HW)
        worst = max(worst, n * a * (L - a) / L / z)
    return worst, L


# 꼬치 위에서 팔이 기우는 몫: 구멍 틈 ÷ 받침 길이(눈 돋을 + 판 = 뒤판에서 팔 앞면까지)
BEARING = A_D1 - EYE_BACK
TILT = (K.TURN_D - K.SKEWER_D) / BEARING          # 라디안. 틈은 꼬치 지름과 상관없이 TURN_ALLOW


def arm_tilted(phi, tilt=0.0, dd=0.0, ox=0.0, oy=0.0):
    """tilt(라디안, + 이면 꼬리가 뒤로) 만큼 눈 가운데를 축으로 기운 팔"""
    dc = (EYE_BACK + A_D1) / 2
    m = arm_local().translate((0.0, 0.0, -dc)).rotate((math.degrees(tilt), 0.0, 0.0)).translate((0.0, 0.0, dc))
    return m.rotate((0.0, 0.0, phi)).translate((PIV[0] + ox, PIV[1] + oy, dd))


def hang_info():
    """손을 뗐을 때 팔이 스스로 돌아올까: 기운 팔(PHI_MAX)을 되돌리려는 팔 무게 돌림힘 tq_g 와, 막대 무게 때문에 막대·안내 마찰이 팔을 붙잡는 돌림힘 + 걸이 축 마찰(마찰 0.3·0.5).
    돌림힘은 걸이 축 기준(뉴턴 밀리미터), 막대 마찰 힘이 핀(걸이 축에서 s 떨어진 곳)에서 작용"""
    tm = K.to_mesh(arm_local())
    w = tm.volume * PLA_G * FILL * 9.8e-3
    r = -float(tm.center_mass[1])
    ph = PHI_STOP                                   # 가장 많이 기울 수 있는 자리(멈춤 턱)
    s_hi = H / math.cos(math.radians(ph))
    wb = bar_weight()
    tq_g = w * r * math.sin(math.radians(ph))
    tq_f = {mu: mu * wb * s_hi * math.cos(math.radians(ph)) + mu * w * (K.SKEWER_D / 2) for mu in MU_LIST}
    return w, r, tq_g, tq_f, {mu: tq_g > tq_f[mu] for mu in MU_LIST}


def phi_stop():
    """막대가 멈춤 턱 자리(X_STOP)까지 밀려 갈 때 팔의 기울기(핀이 홈 벽에 밀림, 실제 윤곽으로 이분법)"""
    ph, x = PHI_MAX, bar_x_at(PHI_MAX)
    while True:
        x1 = follow(x, ph + 0.05, 1.0)
        if x1 >= X_STOP:
            break
        ph, x = ph + 0.05, x1
    lo, hi = 0.0, 0.05
    for _ in range(14):
        mid = (lo + hi) / 2
        if follow(x, ph + mid, 1.0) >= X_STOP:
            hi = mid
        else:
            lo = mid
    return ph + hi


PHI_STOP = phi_stop()


_HI = hang_info()
HANG_MARGIN = min(_HI[3].values()) / _HI[2]      # 붙잡는 돌림힘(마찰 0.3·0.5 중 작은 쪽) ÷ 되돌리려는 돌림힘
HANG_STAYS = HANG_MARGIN >= 1.5 * 1.1            # 1.5배보다 넉넉히(1.1배 더) 크면 「머물러요」라고 써요
HANG_BACK = 1.0 / HANG_MARGIN >= 1.5 * 1.1       # 거꾸로도 그러면 「돌아와요」, 그 사이면 둘 다일 수 있다고 써요
HANG_TEXT = ("손을 떼면 팔은 그 자리에 머물러요(막대와 안내의 마찰이 팔 무게가 되돌리려는 힘보다 훨씬 커서예요)." if HANG_STAYS else
             "손을 떼면 팔은 제 무게로 가운데 쪽으로 돌아와요." if HANG_BACK else
             "손을 떼면 팔은 그 자리에 머물거나 가운데 쪽으로 천천히 돌아와요(팔 무게와 마찰이 비슷해서 뽑은 무게에 따라 달라요).")


def arm_deflection(E=3500.0):
    """손이 꼬리 끝(S_H)을 10 뉴턴으로 밀 때 손잡이 구멍이 판 방향으로 휘는 양(mm). 걸이 축과 핀을 받침으로 보고 ∫ M²/(F·E·I) ds(단위 하중법), I 는 팔 판을 1 mm 마다 잘라 잼.
    E = 출력 PLA 의 굳기(메가파스칼, 3500 으로 잡음)"""
    plan = arm_plate_plan()
    s_pin = H
    n = HAND_N * S_H / s_pin
    tot = 0.0
    for s in np.arange(0.5, S_H, 1.0):
        sec = plan.intersection(LineString([(-30.0, -s), (30.0, -s)]))
        inertia = 0.0
        for seg in _slices(sec):
            if seg.length < 0.1:
                continue
            x0, x1 = min(p[0] for p in seg.coords), max(p[0] for p in seg.coords)
            inertia += (x1 ** 3 - x0 ** 3) / 3.0
        inertia *= A_T
        if inertia <= 0.0:
            continue
        m = abs(n - HAND_N) * s if s < s_pin else HAND_N * (S_H - s)
        tot += m * m / (HAND_N * E * inertia)
    return tot





# ═════════════════ 안내 글 ═════════════════
IDLE = idle_deg()
LOCK = lock_mu()
LOCK_DRAG = lock_mu(roll=False)                 # 통이 구르지 않고 끌린다면(핀 기둥이 홈 벽에 미끄러지는 것과 같음)
HAND_LAT = math.radians(IDLE) * S_H            # 헛도는 동안 손잡이 끝이 가는 거리(mm)


def _skewer_sentence():
    parts = [f"{s['len']} mm {s['count']}개" for s in SKEWERS]
    return "꼬치를 표대로 잘라요. " + ", ".join(parts) + "예요. 자른 끝은 사포로 매끈하게 다듬고, 무대는 세워 놓아요."


GUIDE = dict(
    principle="위에 매달려 시계추(매달려 흔들리는 추)처럼 흔들리는 팔이 있고, 팔의 긴 홈(길쭉한 구멍)에 가로 막대의 핀(막대에서 솟은 짧은 기둥)이 들어 있어요. "
              "핀에는 둥근 굴림 통이 헐겁게 끼워져 있어서 홈 벽을 따라 굴러요. 막대는 안내(막대를 꿰어 곧게만 가게 하는 받침) 두 곳을 지나서 옆으로만 가요. "
              f"팔이 기울면 핀이 홈을 따라 아래로 조금 내려가고, 막대는 걸이 축(팔이 매달린 꼬치) 아래 {H:g} mm 높이에서 팔이 지나는 점을 따라 옆으로 가요. "
              f"팔이 오른쪽으로 {PHI_MAX:.0f}도 기울면 막대는 가운데에서 오른쪽으로 약 {RUN / 2:.0f} mm, 왼쪽으로 기울면 왼쪽으로 약 {RUN / 2:.0f} mm 가서 모두 약 {RUN:.0f} mm 를 오가요. "
              "흔들리는 팔은 양 끝에서 멈췄다 돌아오니까 막대도 양 끝에서 서고 가운데에서 가장 빨라요. "
              "곧게 매달린 팔 하나로 곧은 왕복 움직임을 만드는 기구예요.",
    steps=[
        _skewer_sentence(),
        "가로 막대의 한쪽 끝에 안내를 하나 끼워 막대를 따라 밀고, 다른 쪽 끝에도 안내를 하나 끼워요. 안내의 터널이 열린 면이 뒤로 가고 막대의 핀 기둥은 앞으로 와요. "
        "막대 가운데의 위아래로 넓은 판(양 끝이 멈춤 턱)은 두 안내 사이에 남아요.",
        f"막대와 안내를 뒤판에 대요. 핀 기둥이 {BAR_H} 구멍 바로 앞에 오고, 왼쪽 안내의 꼬치 구멍이 {G_HOLES[0][0]}·{G_HOLES[0][1]}, 오른쪽 안내의 꼬치 구멍이 {G_HOLES[1][0]}·{G_HOLES[1][1]} 구멍과 맞게 안내를 밀어요. "
        f"안내 구멍 네 곳에 {GD_SK} mm 꼬치를 앞에서 꽂아 뒤판 구멍까지 꼭 밀어 넣고, 꼬치 앞 끝마다 얇은 고리(2 mm)를 하나씩 안내에 닿을 만큼 밀어 끼워요. "
        "막대가 터널 속에서 매끄럽게 미끄러지는지 손으로 밀어 봐요.",
        "굴림 통을 핀 기둥에 끼워 막대 쪽으로 밀어요. 손가락으로 돌려서 핀 둘레를 가볍게 도는지 봐요. 빡빡하면 핀 기둥을 사포로 살짝 다듬어요.",
        f"{PIV_H} 구멍에 {PV_SK} mm 꼬치를 앞에서 꼭 끼워 뒤판 구멍까지 밀어 넣어요. 팔이 매달리는 걸이 축이에요. 앞으로 {PV_FRONT:g} mm 나와요.",
        f"홈 팔의 눈(위쪽의 둥근 구멍)을 {PIV_H} 걸이 축 꼬치에 끼우고, 팔 뒤쪽의 넓은 홈이 굴림 통을 덮고 앞쪽의 좁은 홈에 핀 기둥 끝이 들어가게 씌워서 팔을 뒤판 쪽으로 밀어요. "
        "눈 뒤에 튀어나온 둥근 단이 뒤판에 닿고 팔이 곧게 늘어져요. 통은 좁은 홈 둘레의 턱에 막혀 앞으로 빠지지 않아요. 아래 끝의 작은 구멍은 손잡이 구멍이에요.",
        "걸이 축 꼬치의 앞 끝에 두꺼운 고리(4 mm) 하나를 끼워 팔이 앞으로 빠지지 않게 해요. 팔이 가볍게 흔들려야 해요.",
        f"꼬리 끝의 작은 구멍에 {HANDLE_SK} mm 꼬치를 바닥에 닿을 때까지 꽂아요({HAND_DEPTH:g} mm 가 들어가요). 손잡이예요.",
        f"손잡이를 잡고 좌우로 천천히 흔들어요. 팔이 기울면 막대가 곧게 옆으로 가요. 반대로 흔들어도 같아요. 손잡이가 가운데에서 양쪽으로 {S_H * math.sin(math.radians(PHI_MAX)):.0f} mm 쯤 가면 막대가 끝까지 간 거예요. "
        "조금 더 밀면 막대의 멈춤 턱이 안내에 닿아 멈춰요. 거기서 더 세게 밀지 않아요.",
    ],
    ask=["팔이 곧게 서 있을 때 막대는 어디에 있나요? 팔을 오른쪽으로 기울이면 막대와 핀은 어떻게 움직이나요? 핀은 홈 속에서 위로 갈까요, 아래로 갈까요?",
         "팔은 양 끝에서 멈췄다가 돌아와요. 그럼 막대는 어디에서 가장 빠를까요? 굴림 통을 빼고 핀 기둥이 홈 벽에 바로 미끄러지게 하면, 팔을 많이 기울일 때 막대는 잘 움직일까요?"],
    simplify=[
        f"걸이 축에 매달린 홈 팔, 홈 속의 핀을 꿴 가로 막대, 막대를 곧게만 가게 하는 안내 둘, 팔이 기울면 막대가 팔 아래 점만큼 가는 것(왕복 폭)과 핀이 홈 아래로 미끄러지는 것은 모델과 같아요. "
        f"걸이 축은 모델보다 높은 {PIV_H}(모델 142 mm 높이, 여기 {PIV[1]:g} mm), 막대 높이는 {BAR_H} 줄(모델 99 mm, 여기 {BAR_C[1]:g} mm)로 구멍 격자에 옮겼어요.",
        f"천장 들보와 걸이 귀는 뺐어요. 뒤판 맨 위 줄 {PIV_H} 에 꽂은 꼬치가 걸이 축 구실을 하고 뒤판 위쪽이 천장이에요.",
        f"핀 기둥에 굴림 통(바깥 지름 {2 * ROLL_R:g} mm, 구멍은 핀보다 한쪽 {ROLL_HOLE - PIN_R:g} mm 큼)을 끼웠어요(모델에 없어요). 핀 기둥이 홈 벽에 바로 미끄러지면 그 마찰이 막대를 위나 아래로 눌러서, "
        f"팔이 많이 기울수록 안내의 마찰이 커져요. 통이 없으면 마찰 계수(미끄러지기 어려운 정도)가 {LOCK_DRAG:.2f}만 되어도 {PHI_MAX:.0f}도에서 막대가 안내에서 잠겨요. "
        f"통이 홈 벽에서 구르면 미끄럼은 핀과 통 구멍 사이에서만 생겨 홈 벽에서 본 마찰이 약 {ROLL_HOLE / ROLL_R:.2f}배로 줄고, 마찰 계수가 {LOCK:.2f}가 되어도 안 잠겨요(플라스틱끼리는 보통 0.2~0.5). "
        f"그래서 흔들림을 모델 28도에 가까운 {PHI_MAX:.0f}도로 했어요. 팔이 {PHI_STOP:.1f}도쯤 기울면 막대 가운데 넓은 판의 양 끝(멈춤 턱)이 안내에 닿아 더 기울지 못해요(모델에는 없어요).",
        f"걸이 축에서 막대까지는 모델 {M_H:g} mm 와 가까운 {H:g} mm(구멍 줄에 맞춤)라서 막대가 오가는 거리는 모델 {M_STROKE:.1f} mm 보다 조금 짧은 약 {RUN:.0f} mm 예요. "
        f"통과 핀 사이(한쪽 {ROLL_HOLE - PIN_R:g} mm), 통과 홈 벽 사이(한쪽 {SLOT_CL:g} mm)에 틈이 있어서, 손잡이 방향을 바꿀 때 팔이 약 {IDLE:.1f}도(손잡이 끝에서 약 {HAND_LAT:.1f} mm) 헛돌고 나서 막대가 움직여요. "
        "틈이 없으면 통이 돌지 못해서 일부러 둔 틈이에요.",
        f"팔은 통을 막대보다 앞에서 밀어요. 막대가 얇으면 이 힘이 막대를 터널 속에서 비틀어 잠기게 해서, 터널을 지나는 막대 양쪽은 두껍게({BAR_D1T - BAR_D0:g} mm) 하고 "
        f"팔과 통이 앞을 지나는 가운데만 얇게({BAR_T:g} mm) 했어요. 얇은 가운데는 위아래로 넓혀({2 * LUG_HY:g} mm) 튼튼하게 하고, 그 양 끝을 멈춤 턱으로 썼어요. 모델의 막대는 굵기가 고르게 얇아요.",
        f"핀은 막대와 한 몸인 굵은 기둥(지름 {2 * PIN_R:g} mm, 모델 5.5 mm)이에요. 팔 판 뒤쪽은 통이 구르는 넓은 홈(폭 {2 * SLOT_HW:g} mm, 통과 한쪽 {SLOT_CL:g} mm 틈), "
        f"앞쪽 {A_D1 - LIP_D0:g} mm 는 핀만 지나는 좁은 홈(폭 {2 * LIP_HW:g} mm)이라 통이 앞으로 빠지지 않아요. 홈은 모델처럼 핀이 다니는 구간보다 훨씬 길게 파서 통이 홈 끝에 닿지 않아요.",
        f"안내는 모델의 네모 고리와 볼트 머리, 뒤판까지 이어진 받침 덩이 대신, 뒤판 쪽이 열린 네모 터널 하나와 꼬치 구멍 둘로 만들었어요(안내 가운데 사이 {2 * G_X:g} mm). 막대는 두 안내를 늘 끝까지 지나요.",
        f"손으로 잡는 끝은 모델의 가늘게 뻗은 꼬리 끝에 꼬치 손잡이를 꽂는 구멍을 내서 만들었어요(걸이 축에서 {S_H:g} mm). 손잡이는 모델에 없어요. 팔은 가볍고 받침 없이 뽑히도록 판 모양으로 했어요.",
    ],
    note="홈 팔은 앞면(납작한 면)을 바닥에 놓고 눈과 손잡이 돋을(볼록하게 솟은 부분)이 위로 서게, 막대는 뒷면을 바닥에 놓고 두꺼운 양쪽과 핀 기둥이 위로 서게, 안내는 앞 벽(터널 덮개)을 바닥에 놓고 터널이 위로 열리게, 굴림 통은 눕혀서 뽑아요. "
         "모두 받침(서포트) 없이 뽑혀요. "
         "핀 기둥은 서서 뽑히니까 벽 3겹, 채움 20퍼센트 이상으로 해요. 굴림 통이 핀 둘레를 가볍게 돌아야 하니 빡빡하면 핀 기둥을 사포로 살짝 다듬어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. " + HANG_TEXT + " 팔은 손잡이로 흔들어 줘요.",
)


# ═════════════════ 검사 도구 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def bridge_span(make, dz=0.4, tol=0.45):
    """층마다 바로 아래 층(tol 둘레 넓힘) 밖으로 나온 부분의 가장 넓은 폭 = 공중에 걸친 다리 길이(mm). 입체를 0.4 mm 마다 실제로 잘라 잼"""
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


def _thin(g, t=2.0):
    return K.D.thin_area(g, t)


def _states():
    """3바퀴 돌려 얻은 (팔 각, 막대 자리) 가운데 가운데 사이클의 일부(양쪽으로 가는 길 모두)"""
    seq = simulate(1)
    return [seq[k] for k in range(70, 70 + 4 * 70 + 1, 10)]


def roller_at(phi, x, ox=0.0, oy=0.0, dyb=0.0, d0=ROLL_D0):
    """움직이는 동안 굴림 통 자리: 핀 가운데에서 홈 가운데선 쪽으로 구멍 틈만큼(핀이 홈 가운데선에서 비킨 몫까지만) 비킴"""
    a = math.radians(phi)
    px, py = BAR_C[0] + x - (PIV[0] + ox), BAR_C[1] + dyb - (PIV[1] + oy)
    c = px * math.cos(a) + py * math.sin(a)                  # 팔 가운데선에서 옆으로 비킨 몫(팔에 수직 방향 (cos, sin))
    sh = -math.copysign(min(abs(c), ROLL_HOLE - PIN_R), c)
    return roller_solid(x + sh * math.cos(a), dyb + sh * math.sin(a), d0)


def _dyn(phi, x, tilt=0.0, dd=0.0):
    return {"홈 팔": arm_tilted(phi, tilt, dd), "가로 막대": bar_solid(x), "굴림 통": roller_at(phi, x), "손잡이 꼬치": handle_solid(phi)}


def check():
    rows = []
    PL = 0.3
    # 1 자리
    pts = [PIV, BAR_C] + [K.hole(h) for ab in G_HOLES for h in ab]
    names = [K.name_of(*p) for p in pts]
    sh_piv = math.hypot(PIV[0] - M_PIV[0], PIV[1] - M_PIV[1])
    rows.append(K.row(f"꼬치 자리가 모두 뒤판 구멍 위(걸이 축 {PIV_H}, 막대 가운데 {BAR_H}, 왼쪽 안내 {G_HOLES[0][0]}·{G_HOLES[0][1]}, 오른쪽 안내 {G_HOLES[1][0]}·{G_HOLES[1][1]}), 안내 가운데는 막대 가운데에서 같은 거리",
                      all(names) and names[0] == PIV_H and names[1] == BAR_H and abs(K.hole(G_HOLES[0][0])[0] + K.hole(G_HOLES[1][0])[0]) < 1e-9
                      and all(abs(K.hole(a)[1] - BAR_C[1] + (K.hole(b)[1] - BAR_C[1])) < 1e-9 for a, b in G_HOLES) and abs(PIV[0] - BAR_C[0]) < 1e-9,
                      f"{', '.join(str(n) for n in names)}: 걸이 축은 모델에서 위로 {PIV[1] - M_PIV[1]:+.0f} mm, 막대는 {BAR_C[1] - (M_PIV[1] - M_H):+.0f} mm, 걸이 축에서 막대까지 {H:g} mm(모델 {M_H:g})"))
    # 2 원본 치수·식(만든 입체를 잘라서 잼)
    sl = K.D.man_slice(arm_local(), (A_D0 + A_D1) / 2)
    ring = max((r_ for g in _slices(sl) for r_ in g.interiors if Polygon(r_).area > 50.0), key=lambda r_: Polygon(r_).area)
    rb = ring.bounds
    slot_w, slot_l = rb[2] - rb[0], rb[3] - rb[1]
    pin_sl = K.D.man_slice(bar_local(), (BAR_D1 + PIN_TOP) / 2)
    pcs = [q for q in _slices(pin_sl) if q.bounds[2] - q.bounds[0] < 20.0]
    pb = pcs[0].bounds
    pin_d, pin_at = pb[2] - pb[0], ((pb[0] + pb[2]) / 2, (pb[1] + pb[3]) / 2)
    gb = guide_solid(0).bounding_box(), guide_solid(1).bounding_box()
    g_span = (gb[1][0] + gb[1][3]) / 2 - (gb[0][0] + gb[0][3]) / 2
    bb = bar_local().bounding_box()
    sl_l = K.D.man_slice(arm_local(), (LIP_D0 + A_D1) / 2)
    lip_w = min((Polygon(r_).bounds for g in _slices(sl_l) for r_ in g.interiors if Polygon(r_).area > 50.0), key=lambda b_: b_[2] - b_[0])
    lip_w = lip_w[2] - lip_w[0]
    rsl = K.D.man_slice(roller_local(), ROLL_L / 2)
    rpo = max(_slices(rsl), key=lambda q: q.area)
    roll_od = rpo.bounds[2] - rpo.bounds[0]
    roll_id = max(Polygon(r_).bounds[2] - Polygon(r_).bounds[0] for r_ in rpo.interiors)
    ok2 = (abs(slot_w - 2 * SLOT_HW) < 0.02 and abs(lip_w - 2 * LIP_HW) < 0.02 and abs(roll_od - 2 * ROLL_R) < 0.02 and abs(roll_id - 2 * ROLL_HOLE) < 0.02
           and abs(pin_d - 2 * PIN_R) < 0.05 and abs(pin_at[0]) < 0.05 and abs(pin_at[1]) < 0.05
           and abs(slot_l - (SLOT_S1 - SLOT_S0 + 2 * SLOT_HW)) < 0.05 and abs(g_span - 2 * G_X) < 1e-6 and abs((bb[3] - bb[0]) - 2 * BAR_HL) < 0.05
           and abs(H - (PIV[1] - BAR_C[1])) < 1e-9)
    rows.append(K.row("원본과 같은 구성·치수(만든 입체를 잘라서 잼): 걸이 축 아래 막대 높이, 긴 홈(통 지름 + 틈 한쪽 0.25), 통 구멍(핀 + 틈 한쪽 0.3), 앞쪽 좁은 홈, 핀 기둥이 막대 가운데, 안내 둘 사이, 막대 길이",
                      ok2,
                      f"걸이 축에서 막대 가운데선까지 {H:g}(모델 {M_H:g}), 넓은 홈 폭 {slot_w:.2f}(통 {roll_od:.2f} + 틈 한쪽 {(slot_w - roll_od) / 2:.2f}), 통 구멍 {roll_id:.2f}(핀 {pin_d:.2f} + 틈 한쪽 {(roll_id - pin_d) / 2:.2f}), "
                      f"좁은 홈 폭 {lip_w:.2f}(핀이 가장 많이 비켜도 틈 {LIP_HW - PIN_R - (SLOT_HW - R_EFF):.2f}), 홈 길이 {slot_l:.1f}(핀이 가는 구간 {H / math.cos(math.radians(PHI_MAX)) - H:.1f}보다 훨씬 김), "
                      f"핀 자리 막대 가운데에서 ({pin_at[0]:+.2f}, {pin_at[1]:+.2f}), 안내 가운데 사이 {g_span:g}, 막대 길이 {bb[3] - bb[0]:g}(핀 가운데 한가운데)"))
    # 3 움직임(실제 윤곽): 막대 자리 = H·탄젠트 − 홈 틈, 핀 자리 = H / 코사인
    ms = motion_stats(1)
    mb = motion_stats(-1)
    sq = ms["seq"]
    dev_x, dev_s = 0.0, 0.0
    c_g = SLOT_HW - R_EFF                         # 핀 가운데가 홈 가운데선에서 비킬 수 있는 몫(통과 홈 틈 + 통 구멍 틈)
    last_dir, since = 0, 99
    for k in range(70, len(sq)):
        ph, x = sq[k]
        d_ = 1 if sq[k][0] > sq[k - 1][0] else -1
        since = 0 if d_ != last_dir else since + 1
        last_dir = d_
        if abs(ph) < 1.0 or since < 3:                # 방향을 바꾼 직후 0.5도 안팎은 헛도는 구간(아래 따로 잼)
            continue
        want = H * math.tan(math.radians(ph)) - d_ * c_g / math.cos(math.radians(ph))
        dev_x = max(dev_x, abs(x - want))
        s_, c_ = pin_s(ph, x)
        dev_s = max(dev_s, abs(s_ - H / math.cos(math.radians(ph))))
    stroke_want = 2 * (H * math.tan(math.radians(PHI_MAX)) - c_g / math.cos(math.radians(PHI_MAX)))
    stroke = ms["xmax"] - ms["xmin"]
    rows.append(K.row(f"막대 자리가 식과 맞음: 팔을 반시계·시계로 3번 오가게 하며 핀이 홈 벽에 밀려 막대가 따라가는 자리를 실제 윤곽으로 따라가 봄(막대 가운데 = {H:g}·탄젠트(기운 각) − 홈 틈), 핀 자리는 {H:g} / 코사인(기운 각)",
                      dev_x < 0.05 and dev_s < 0.4 and abs(stroke - stroke_want) < 0.05 and abs(stroke_want + 2 * c_g / math.cos(math.radians(PHI_MAX)) - STROKE) < 0.01,
                      f"식과 가장 크게 다른 막대 자리 {dev_x:.3f} mm, 핀 자리 {dev_s:.2f} mm(핀이 홈 가운데선에서 옆으로 비킨 몫), 왕복 폭 {stroke:.2f} mm(식 {stroke_want:.2f}, 틈 없는 폭 {STROKE:.2f}, 모델 {M_STROKE:.1f}), "
                      f"막대 가운데 오른쪽 끝 {ms['xmax']:+.2f}·왼쪽 끝 {ms['xmin']:+.2f}"))
    ends = ms["ends_p"] + ms["ends_m"] + mb["ends_p"] + mb["ends_m"]
    ends_pp = [ms["ends_p"], ms["ends_m"], mb["ends_p"], mb["ends_m"]]
    drift = max(max(e) - min(e) for e in ends_pp)
    sym = abs(ms["xmax"] + mb["xmin"]) + abs(ms["xmin"] + mb["xmax"])
    rows.append(K.row("이어 돌려도 어긋남이 쌓이지 않음, 거꾸로(처음에 왼쪽으로 가는 순서)도 같은 왕복: 3번 오갈 때 양 끝 막대 자리 차이", drift < 0.01 and sym < 0.01 and abs(stroke - (mb["xmax"] - mb["xmin"])) < 0.01,
                      f"3번 오가는 동안 같은 끝에서 막대 자리 차이 가장 큼 {drift:.4f} mm, 거꾸로 순서의 왕복 폭 {mb['xmax'] - mb['xmin']:.2f} mm(순서대로 {stroke:.2f}), 양 끝 대칭 어긋남 {sym:.4f} mm"))
    idl = idle_deg(8.0)
    idl_f = idle_deg(14.0)
    want_idle = math.degrees(2 * (SLOT_HW - R_EFF) / (H / math.cos(math.radians(8.0))))
    all_txt = " ".join([GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["simplify"])
    idle_txt = f"{IDLE:.1f}도" in all_txt and "통과 핀 사이" in all_txt and "통과 홈 벽 사이" in all_txt
    rows.append(K.row("방향을 바꿀 때 틈만큼 헛돌고(통과 홈 틈 + 통 구멍 틈의 두 배 ÷ 걸이 축에서 핀까지), 헛도는 각을 실제 윤곽으로 잰 것이 계산과 맞고 3도 미만이며, 학생 글에 그 숫자와 까닭(통과 핀, 통과 홈 사이 틈)이 적혀 있음",
                      abs(idl - want_idle) < 0.02 and 0.2 < idl < 3.0 and abs(idl - IDLE) < 1e-9 and idle_txt,
                      f"8도에서 되돌릴 때 {idl:.3f}도(계산 {want_idle:.3f}도), 14도에서 {idl_f:.3f}도, 손잡이 끝에서 {math.radians(idl) * S_H:.2f} mm, 막대는 그동안 서 있음. 학생 글에 「{IDLE:.1f}도」와 까닭 {'있음' if idle_txt else '없음'}"))
    # 4 겹침
    st0 = statics()
    st_ = _states()
    worst, where, npair = 0.0, "", 0
    for ph, x in st_:
        dyn = _dyn(ph, x)
        dn = list(dyn)
        for i_, a_ in enumerate(dn):
            others = [(b_, dyn[b_]) for b_ in dn[i_ + 1:]] + [(b_, m_) for b_, m_ in st0.items() if not (a_ == "손잡이 꼬치" and b_ == "뒤판")]
            for b_, m_ in others:
                v = _vol(dyn[a_], m_)
                npair += 1
                if v > worst:
                    worst, where = v, f"{a_}와 {b_}({ph:.1f}도)"
    rows.append(K.row(f"부품끼리 겹침 0: 홈 팔·가로 막대·굴림 통·손잡이 꼬치와 안내·꼬치·고리·뒤판·바닥판, 서로 맞닿는 것도 쌍마다 따로 ({npair}쌍, 양쪽으로 오가는 {len(st_)}자세)", worst < 0.01,
                      f"가장 큰 겹침 {worst:.4f} 세제곱 mm {where}".rstrip()))
    # 5 꼬치 놀음 ±0.3 (걸이 축 4가지 × 막대 높이 어긋남 ±(안내 어긋남 0.3 + 터널 틈))
    worst_p, where_p, npp, gap_min = 0.0, "", 0, 9e9
    s_marg, stroke_min, stroke_max = 9e9, 9e9, 0.0
    for ox, oy in ((PL, PL), (-PL, PL), (PL, -PL), (-PL, -PL)):
        for dyb in (-(PL + TUN_CL), PL + TUN_CL):
            sq2 = simulate(1, 1, ox, oy, dyb)
            xs = [x for _, x in sq2]
            stroke_min, stroke_max = min(stroke_min, max(xs) - min(xs)), max(stroke_max, max(xs) - min(xs))
            # 핀 자리가 홈 구간 안(핀 높이가 바뀌면 걸이 축에서 핀까지 H' = H − oy... )
            for ph, x in sq2[::10]:
                a = math.radians(ph)
                px, py = BAR_C[0] + x - (PIV[0] + ox), BAR_C[1] + dyb - (PIV[1] + oy)
                s_ = px * math.sin(a) - py * math.cos(a)
                s_marg = min(s_marg, s_ - SLOT_S0, SLOT_S1 - s_)
            for ph, x in sq2[70:70 + 4 * 70 + 1:35]:
                ar = arm_solid(ph, ox, oy)
                br = bar_solid(x, dyb)
                npp += 1
                worst_p = max(worst_p, _vol(ar, br))
                for gi in range(2):
                    for gdx, gdy in ((PL, PL), (-PL, -PL), (PL, -PL), (-PL, PL)):
                        g_ = guide_solid(gi, gdx, gdy)
                        npp += 1
                        worst_p = max(worst_p, _vol(ar, g_))
                        gap_min = min(gap_min, _dist(ar, g_, 12.0))
    # 안내 둘이 서로 반대로 0.3 어긋나도 막대가 터널을 지남(막대는 기울어 안내 가운데를 잇는 줄을 따라감)
    worst_b, gap_b = 0.0, 9e9
    for a_, b_ in ((PL, PL), (-PL, -PL), (PL, -PL), (-PL, PL)):
        alpha = (b_ - a_) / (GUIDE_X[1] - GUIDE_X[0])
        dy0 = (a_ + b_) / 2
        for xo in (-X_AMP, 0.0, X_AMP):
            bs = bar_solid(xo, dy0 + alpha * xo, math.degrees(math.atan(alpha)))
            for gi, o in ((0, a_), (1, b_)):
                g_ = guide_solid(gi, 0.0, o)
                npp += 1
                worst_b = max(worst_b, _vol(bs, g_))
                gap_b = min(gap_b, _dist(bs, g_, 6.0))
    rows.append(K.row("꼬치 자리가 0.3 mm 씩 어긋나도 됨(걸이 축 4가지 × 막대 높이 위·아래, 안내 둘이 서로 반대로 어긋나는 것까지): 막대가 풀리지 않고 끝까지 오가며, 핀이 홈 끝에서 멀고, 막대가 터널을 지남",
                      worst_p < 0.01 and worst_b < 0.01 and s_marg >= 8.0 and gap_min >= 3.0 and gap_b > 0.0 and stroke_min > STROKE - 2.0,
                      f"{npp}쌍 재어 겹친 부피 가장 큼 {max(worst_p, worst_b):.4f} 세제곱 mm, 왕복 폭 {stroke_min:.2f}~{stroke_max:.2f} mm, 핀 가운데가 홈 끝 자리에서 가장 가까이 {s_marg:.1f} mm, "
                      f"팔 몸통과 안내 사이 가장 가까이 {gap_min:.1f} mm, 어긋난 안내에서 막대와 터널 사이 틈 {gap_b:.2f} mm 이상"))
    # 6 끼임(잠김)
    caps = {(a, b): jam_worst(a, b)[0] for a in MU_LIST for b in MU_LIST}
    worst_cap = max(caps.values())
    caps_off = max(jam_worst(0.5, 0.5, (a_, b_))[0] for a_, b_ in ((PL, PL), (-PL, -PL), (PL, -PL), (-PL, PL)))
    thin_cap = jam_thin_bar()
    rows.append(K.row("안 끼임(막대를 앞뒤까지 입체로 보고 통이 핀을 미는 높이에서 힘을 줌, 통이 구름): 통 구멍·홈 벽 마찰 0.3·0.5, 막대·안내 마찰 0.3·0.5 모든 짝에서 안내가 막을 수 있는 마찰이 핀이 미는 가로 힘보다 작음(1 미만, 기준 0.5 이하), 안내가 0.3 mm 어긋나도 같음",
                      worst_cap < 0.5 and caps_off < 0.5,
                      "막을 수 있는 마찰이 미는 힘의 몇 배인지 = " + ", ".join(f"핀 {a:g}·안내 {b:g}: {v:.2f}" for (a, b), v in caps.items())
                      + f" / 안내가 어긋난 가장 나쁜 경우(0.5·0.5) {caps_off:.2f} / 터널 입구·출구 위·아래 면, 터널 앞 벽, 뒤판에 닿는 자세(위아래 기울기 × 앞뒤 비틀림 아홉 가지)를 모두 풀어 가장 큰 값. "
                      + f"통이 핀을 미는 높이 {d_apps()[0]:.1f}(넓은 홈 뒤 끝, 팔이 꼬치 위에서 뒤로 기운 몫까지)·{d_apps()[1]:g}(턱 뒷면, 팔이 앞으로 밀린 몫까지), 막대·통 무게 {BAR_W:.2f} 뉴턴 포함. "
                      + f"막대를 고르게 얇게(앞면 {BAR_D1:g}) 했다면 0.5·0.5 에서 {thin_cap:.2f}"))
    lock = lock_mu()
    off_at = max(jam_worst(0.77, 0.77, (a_, b_))[0] for a_, b_ in ((PL, PL), (-PL, -PL), (PL, -PL), (-PL, PL)))
    flat = math.tan(math.radians(45.0 - PHI_MAX / 2))
    rows.append(K.row(f"잠기기 시작하는 마찰 계수가 0.5 의 1.4배(0.7) 이상이고 그 1.1배(0.77) 여유: 모든 마찰(통 구멍·홈 벽·안내)이 같은 값일 때 처음 잠기는 값(입체 힘 계산, 이분법). 통이 끌리면(구르지 않으면) {LOCK_DRAG:.2f} 라서 통이 꼭 있어야 함",
                      lock >= 0.77 and off_at < 1.0 and LOCK_DRAG < 0.7,
                      f"{PHI_MAX:.0f}도까지 흔들 때 {lock:.3f}, 안내가 0.3 mm 어긋나도 마찰 0.77 에서 {off_at:.2f}(1 미만이면 안 잠김). 0.5 의 {lock / 0.5:.2f}배. "
                      f"통이 구르지 않고 끌리면(핀 기둥이 홈 벽에 미끄러지는 것과 같음) {LOCK_DRAG:.3f}(평면으로만 풀면 탄젠트(45도 − {PHI_MAX / 2:.1f}도) = {flat:.3f})"))
    # 6-2 굴림 통이 구름
    pairs = [(a_, b_) for a_ in MU_LIST + (lock,) for b_ in MU_LIST + (lock,) if not (a_ == lock) ^ (b_ == lock)]
    roll_w = min(rolls(a_, b_)[1] for a_, b_ in pairs)
    s_st = H / math.cos(math.radians(PHI_STOP))
    shift = s_st * TILT
    play = LIP_D0 - shift - (BAR_D1 + TUN_CL) - ROLL_L              # 팔이 가장 뒤로 기울고 막대가 가장 앞으로 갔을 때 통 앞뒤 틈
    lap = (BAR_D1 + ROLL_L) - (A_D0 + 0.4)                           # 통이 막대 쪽에 붙고 팔이 앞으로 0.4 밀렸을 때 넓은 홈 벽에 닿는 길이
    hold = SLOT_HW - LIP_HW                                          # 턱이 통 앞면을 덮는 폭
    lip_gap = LIP_HW - PIN_R - (SLOT_HW - R_EFF)
    rgap_bar = min(X_THIN, LUG_X1) - ROLL_R                          # 통 둘레와 막대 두꺼운 곳 사이(가로)
    roll_top = max(_vol(roller_at(ph, x, d0=d0_), arm_tilted(ph, tl, dd_)) for ph, x in st_[::4]
                   for d0_, tl, dd_ in ((BAR_D1, TILT, 0.0), (LIP_D0 - ROLL_L - 0.01, -TILT, 0.4), (LIP_D0 - ROLL_L - 0.01, 0.0, 0.0)))
    rows.append(K.row("굴림 통이 홈 벽에서 구름: 홈 벽 마찰이 통을 굴리는 데 드는 힘(통 구멍 마찰 × 구멍 반지름 ÷ 통 반지름)보다 1.1배 넘게 큼(마찰 0.3·0.5 모든 짝과 잠기는 값), "
                      "통이 앞뒤로 0.3 mm 넘게 놀고(팔이 기울고 막대가 앞으로 가도 끼지 않음), 넓은 홈 벽에 2 mm 넘게 닿고, 앞쪽 턱이 통을 막고, 핀이 좁은 홈 벽에 안 닿음",
                      roll_w >= 1.1 and play >= 0.3 and lap >= 2.0 and hold >= 2.0 and lip_gap >= 0.3 and rgap_bar >= 2.0 and roll_top < 0.01,
                      f"홈 벽 마찰 ÷ 굴리는 데 드는 힘 가장 작게 {roll_w:.2f}배(통 구멍 마찰 0.5, 홈 벽 0.3 일 때 굴리는 힘 비 {roll_mu(0.5):.3f}), 홈 벽에서 본 마찰 0.5 → {roll_mu(0.5):.3f}, 0.3 → {roll_mu(0.3):.3f}. "
                      f"통 앞뒤 틈 가장 좁게 {play:.2f} mm(팔이 꼬치 위에서 뒤로 {shift:.2f} 기울고 막대가 앞으로 {TUN_CL:g}), 넓은 홈 벽에 닿는 길이 가장 짧게 {lap:.1f} mm, "
                      f"턱이 통을 덮는 폭 {hold:.2f}, 핀과 좁은 홈 벽 틈 {lip_gap:.2f}, 통 둘레와 막대 두꺼운 곳 {rgap_bar:.1f} mm, 통을 앞뒤 끝에 두고 팔을 기울여도 겹침 {roll_top:.4f}"))
    # 7 핀·홈 끝, 막대와 안내
    s_hi = H / math.cos(math.radians(PHI_MAX))
    phi_slot_end = math.degrees(math.acos(H / SLOT_S1))
    x_out_l = BAR_HL - (G_X - G_W / 2)               # 막대 끝이 안내 안쪽 면에 닿을 때 막대 가운데
    phi_leave = math.degrees(math.atan2(x_out_l, H))
    left_end = [x - BAR_HL for _, x in st_]
    right_end = [x + BAR_HL for _, x in st_]
    beyond = min(-(G_X + G_W / 2) - max(left_end), min(right_end) - (G_X + G_W / 2))
    eng = min(min(right_end), -max(left_end)) - (G_X - G_W / 2)
    bx0, bx1 = K.BOARD_X
    edge = min(bx1 - (X_STOP + BAR_HL), (-X_STOP - BAR_HL) - bx0, min(bx1 - x for x in right_end), min(x - bx0 for x in left_end))
    rows.append(K.row(f"핀이 홈 끝에서 끼이지 않음, 막대가 늘 두 안내를 끝까지 지남(막대 끝이 안내 바깥 면보다 2 mm 이상 더 나감), 멈춤 턱 자리에서도 핀이 홈 끝에서 멀고 막대가 안내에 남음, "
                      f"막대 길이 180 mm 이하이고 모든 자세(멈춤 턱에 닿은 자세 포함)에서 막대 끝이 뒤판 폭({bx0:g}~{bx1:g}) 안",
                      SLOT_S0 + 8.0 <= H and s_hi <= SLOT_S1 - 8.0 and beyond >= 2.0 and phi_slot_end > PHI_STOP + 8.0 and BAR_HL - X_STOP >= G_X + G_W / 2
                      and 2 * BAR_HL <= 180.0 and edge >= 0.0,
                      f"핀이 가는 구간 걸이 축에서 {H:g}~{s_hi:.1f} mm, 홈 가운데 구간 {SLOT_S0:g}~{SLOT_S1:g}(끝에서 {min(H - SLOT_S0, SLOT_S1 - s_hi):.1f} mm), 막대 끝이 안내 바깥 면 밖으로 가장 덜 나온 몫 {beyond:.1f} mm, "
                      f"핀이 홈 끝에 닿는 기울기 {phi_slot_end:.0f}도, 막대 끝이 안내 안쪽 면을 지나 안내에서 빠지는 기울기 {phi_leave:.0f}도(멈춤 턱이 {PHI_STOP:.1f}도에서 막음), "
                      f"막대 길이 {2 * BAR_HL:g} mm, 막대 끝이 뒤판 옆 가장자리 안쪽으로 가장 덜 남은 몫 {edge:.1f} mm(멈춤 자리 포함)"))
    # 7-2 멈춤 턱(모양으로 막음)
    st_ov, st_gap, st_arm = 0.0, 9e9, 0.0
    for sg in (1, -1):
        bs = bar_solid(sg * X_STOP)
        ar = arm_solid(sg * PHI_STOP)
        hit = 1 if sg > 0 else 0
        st_gap = min(st_gap, _dist(lugs(sg * X_STOP)[hit], guide_solid(hit), 3.0))
        st_ov = max(st_ov, _vol(bs, guide_solid(0)), _vol(bs, guide_solid(1)))
        st_arm = max(st_arm, _vol(ar, bs), _vol(ar, guide_solid(0)), _vol(ar, guide_solid(1)), _vol(handle_solid(sg * PHI_STOP), bs))
    run_gap = min(_dist(lugs(x)[i], guide_solid(i), 6.0) for _, x in st_ for i in range(2))
    stay_stop = BAR_HL - X_STOP - (G_X + G_W / 2)
    lock_stop = jam_worst(0.7, 0.7, (0.0, 0.0), PHI_STOP)[0]
    f_stop = HAND_N * S_H / H * math.sqrt(1 + 0.5 ** 2)
    d4 = min(K.SKEWER_D, 4.8)
    sk_stop = f_stop / 2 * (BAR_D0 + BAR_D1T) / 2 / (math.pi * d4 ** 3 / 32.0)
    rows.append(K.row("멈춤 턱이 모양으로 막음: 팔을 더 밀면 막대 안쪽 턱이 안내 안쪽 면에 닿고(틈 0), 그때 팔·손잡이가 막대·안내에 안 닿고, 막대가 두 안내에 남고, 그 기울기까지도 마찰 0.7 에서 안 잠김. 보통 흔들 때는 턱이 안내에 안 닿음",
                      st_gap < 0.05 and st_ov < 0.01 and st_arm < 0.01 and run_gap >= 1.0 and stay_stop >= 0.0 and lock_stop < 1.0 and PHI_STOP < PHI_MAX + 2.0 and sk_stop < 12.0,
                      f"막대 가운데가 {X_STOP:g} mm 갈 때(팔 {PHI_STOP:.2f}도, 보통 끝 {PHI_MAX:.2f}도) 턱과 안내 사이 {st_gap:.3f} mm, 겹침 {st_ov:.4f}, 팔·손잡이 겹침 {st_arm:.4f} 세제곱 mm, "
                      f"보통 흔들 때 턱과 안내 사이 가장 가까이 {run_gap:.2f} mm, 멈춘 자리에서 막대 끝이 바깥 안내 면 밖으로 {stay_stop:.1f} mm, 마찰 0.7 에서 잠김 비 {lock_stop:.2f}. "
                      f"막힌 채 손 10 뉴턴으로 밀면 턱에 {f_stop:.1f} 뉴턴, 안내 꼬치 하나의 굽힘 {sk_stop:.1f} 메가파스칼"))
    # 8 앞뒤 쌓기 + 꼬치 위에서 기움
    th = TILT
    pin_at_s = H / math.cos(math.radians(PHI_MAX))
    gap_bar = A_D0 - BAR_D1 - pin_at_s * th
    tail_back = TAIL_BACK - S_H * th
    eng_pin = PIN_TOP - (A_D0 + pin_at_s * th + 0.4)
    gmin_bar = 9e9
    ov_t = 0.0
    for tl in (-th, th):
        for dd in (0.0, 0.4):
            for ph, x in st_[::4]:
                a_s = arm_tilted(ph, tl, dd)
                b_s = bar_solid(x)
                ov_t = max(ov_t, _vol(a_s, b_s))
                gmin_bar = min(gmin_bar, _dist(a_s, bar_body(x), 6.0))
    bbb = bar_solid(0.0).bounding_box()
    ar_b = arm_solid(0.0).bounding_box()
    ok8 = (abs(bbb[2] - BAR_D0) < 1e-6 and abs(ar_b[2] - EYE_BACK) < 1e-6 and ov_t < 0.01 and gap_bar >= 0.5 and tail_back >= 0.5 and eng_pin >= 4.0 and PIN_TOP > A_D1 + 0.4 + th * pin_at_s)
    rows.append(K.row(f"앞뒤 쌓기와 꼬치 위에서 기움: 눈 돋을이 뒤판에 닿고, 팔 판은 막대 앞면에서 띄우고, 팔이 꼬치 위에서 기울어도(구멍 틈 0.4 ÷ 받침 길이 {BEARING:g}) 막대·뒤판에 안 닿고 핀이 홈에서 안 빠짐",
                      ok8,
                      f"막대 {BAR_D0:g}~{BAR_D1:g}(양쪽 두꺼운 곳 ~{BAR_D1T:g}), 안내 0~{G_TOP:g}(터널 {BAR_D0 - TUN_CL:.1f}~{TUN_D1:g}), 팔 판 {A_D0:g}~{A_D1:g}(눈 돋을 {EYE_BACK:g}~{A_D0:g}), 핀 기둥 끝 {PIN_TOP:g}. "
                      f"기움 {math.degrees(th):.2f}도 → 핀 자리에서 앞뒤로 {pin_at_s * th:.2f} mm, 꼬리 끝에서 {S_H * th:.2f} mm. 기울고 앞으로 0.4 밀려도 팔 뒷면과 막대 앞면 사이 {gap_bar:.2f} mm(입체로 잰 가장 가까이 {gmin_bar:.2f}), "
                      f"꼬리 돋을 뒷면은 뒤판에서 {tail_back:.2f} mm, 핀이 팔 판에 걸친 길이 {eng_pin:.1f} mm 이상, 겹침 {ov_t:.4f} 세제곱 mm"))
    # 9 손잡이
    hg, hf, hb = 9e9, 9e9, 9e9
    base_ = base_slab()
    tip = HANDLE_TIP
    others_h = [guide_solid(0), guide_solid(1)] + guide_rings(0) + guide_rings(1) + guide_skewers(0) + guide_skewers(1) + [pivot_skewer(), pivot_ring(), board_slab(), base_]
    for ph in np.linspace(-PHI_STOP - 0.5, PHI_STOP + 0.5, 15):
        hx, hy = handle_pos(float(ph))
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        free = _sk(hx, hy, A_D1, tip)
        xb_ = math.copysign(min(X_STOP, abs(bar_x_at(round(float(ph), 4)))), ph)     # 막대는 팔을 따라감(멈춤 턱 너머로는 못 감)
        for o in others_h + [bar_solid(xb_)]:
            hg = min(hg, _dist(finger, o, 30.0))
            hf = min(hf, _dist(free, o, 30.0))
        hb = min(hb, hy - K.BASE_TOP)
    ring_top = PV_RING_D0 + PV_RING_T
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍 깊이 8 mm 이상(막힌 끝 2 mm 이상), 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 막대·안내·고리·꼬치·뒤판·바닥판에서 12 mm 이상(멈춤 턱이 막는 기울기보다 0.5도 더까지 15자세), 다른 부품보다 앞",
                      S_H >= 18.0 and HAND_DEPTH >= 8.0 and HAND_FLOOR - TAIL_BACK >= 2.0 and tip <= 60.0 and hg >= 12.0 and hf >= 3.0 and hb >= 12.0 and tip > ring_top + 10.0,
                      f"구멍이 걸이 축에서 {S_H:g} mm, 구멍 깊이 {HAND_DEPTH:g}(막힌 끝 {HAND_FLOOR - TAIL_BACK:g}), 꼬치 끝 뒤판에서 {tip:g} mm, 손가락 원기둥은 가장 가까운 부품에서 {hg:.1f} mm, "
                      f"꼬치가 앞으로 나온 {HANDLE_FREE:g} mm 전체로는 {hf:.1f} mm 이상, 바닥판 위 {hb:.0f} mm, 가장 앞 고리 끝 {ring_top:g}"))
    # 10 힘: 무게·마찰·손 힘 길
    w_arm, r_cg, tq_g, tq_f, ret = hang_info()
    w_bar = bar_weight()
    n_pin = HAND_N * S_H / H
    sig_arm, at_arm = arm_stress()
    sig_rail, L_rail = rail_stress()
    pst = pin_stress()
    bst = handle_boss_stress()
    est, e_f = eye_stress()
    hst = handle_skewer_stress()
    nst = bar_neck_stress()
    dfl = arm_deflection()
    rows.append(K.row("손 10 뉴턴이 지나가는 길 전체의 응력(거꾸로·억지로 돌릴 때, 멈춤 턱에 막힌 채 밀 때 포함, 마찰 0.5 성분까지): 팔 판(판 방향 굽힘) 12 미만, 홈 옆 살 12 미만, 막대 가운데 얇은 곳 12 미만, 핀 기둥 밑(층 사이) 10 미만, 손잡이 돋을(층 사이) 10 미만, 걸이 축 꼬치 12 미만, 손잡이 꼬치 30 미만(메가파스칼, 가장 가는 꼬치 4.8), 손잡이 끝에서 팔이 휘는 양 1 mm 미만",
                      sig_arm < 12.0 and sig_rail < 12.0 and nst < 12.0 and pst[0] < 10.0 and bst[0] < 10.0 and est < 12.0 and hst < 30.0 and dfl < 1.0,
                      f"손이 꼬리 끝에서 10 뉴턴 밀면 핀이 홈 벽에서 받는 힘 {n_pin:.1f} 뉴턴(걸이 축 반력 {abs(n_pin - HAND_N):.1f}) / 팔 판 {sig_arm:.1f}(걸이 축에서 {at_arm:.0f} mm 자리), 홈 옆 살 {sig_rail:.1f}(홈 길이 {L_rail:.1f}), "
                      f"핀 기둥 {pst[0]:.1f}(막대 앞면 위 {pst[1] - BAR_D1:.1f} mm, 지름 {pst[2]:.1f}, 힘 {pst[3]:.1f} 뉴턴), 손잡이 돋을 {bst[0]:.1f}(돋을 뒷면 위 {bst[1] - TAIL_BACK:.1f} mm), 걸이 축 꼬치 {est:.1f}, 손잡이 꼬치 {hst:.1f}(081·086 이 쓴 꼬치 한도 35 보다도 낮음), 막대 얇은 곳 {nst:.1f} / 걸이 축에서 {S_H:g} mm 인 손잡이 구멍이 판 방향으로 휘는 양 {dfl:.2f} mm(굳기 3500 으로 잡음)"))
    regime = "머묾" if HANG_STAYS else ("돌아옴" if HANG_BACK else "둘 다일 수 있음")
    want_txt = "그 자리에 머물러요" if HANG_STAYS else ("가운데 쪽으로 돌아와요" if HANG_BACK else "머물거나 가운데 쪽으로 천천히 돌아와요")
    rows.append(K.row("제 무게: 손을 떼면 어떻게 되는지 계산(멈춤 턱까지 기운 팔을 되돌리려는 팔 무게 돌림힘 대 막대 무게 때문에 막대·안내 마찰이 붙잡는 돌림힘, 마찰 0.3·0.5 모두). "
                      "한쪽이 1.5배보다 1.1배 넘게(1.65배) 클 때만 학생 글에 한쪽으로 단정하고, 그 사이면 둘 다일 수 있다고 써서 어느 쪽이어도 틀리지 않음. 속 반쯤 찬 출력으로",
                      want_txt in GUIDE["note"] and (not HANG_STAYS or not any(ret.values())) and (not HANG_BACK or all(ret.values())),
                      f"팔 무게 {w_arm:.3f} 뉴턴(무게중심 걸이 축 아래 {r_cg:.1f} mm), 막대 {w_bar:.3f} 뉴턴. {PHI_STOP:.1f}도 기운 팔이 되돌아오려는 돌림힘 {tq_g:.2f}, 막대 마찰이 붙잡는 돌림힘 마찰 0.3 일 때 {tq_f[0.3]:.2f}·0.5 일 때 {tq_f[0.5]:.2f}"
                      f"(뉴턴 밀리미터, 붙잡는 쪽이 {HANG_MARGIN:.1f}배) → {regime}. 학생 글: 「{want_txt}」"))
    # 11 조립 순서(입체 경로)
    pmax, pdet = 0.0, ""
    bar0 = bar_solid(0.0)
    gs = [guide_solid(0), guide_solid(1)]
    # ① 안내를 막대 끝에서 제 자리까지 막대를 따라 밀기
    for i, sgn in ((0, -1), (1, 1)):
        for t in np.linspace(0.0, 1.0, 21):
            far = sgn * (BAR_HL + 20.0)
            gx = far + (GUIDE_X[i] - far) * t
            g_ = guide_local().translate((gx, BAR_C[1], 0.0))
            v = _vol(g_, bar0)
            if v > pmax:
                pmax, pdet = v, "안내를 막대에 끼우기"
    # ② 막대와 안내가 뒤판으로(−d 쪽으로) 다가오기, ③ 꼬치를 안내 구멍으로, ④ 고리, ⑤ 걸이 축 꼬치, ⑥ 팔, ⑦ 고리, ⑧ 손잡이
    for dz in (30.0, 15.0, 5.0, 0.0):
        for g_ in gs + [bar0]:
            pmax = max(pmax, _vol(g_.translate((0, 0, dz)), board_slab()) if dz > 0 else 0.0)
    for i in range(2):
        for s_ in guide_skewers(i):
            for dz in (40.0, 25.0, 10.0, 0.0):
                v = max(_vol(s_.translate((0, 0, dz)), gs[i]), _vol(s_.translate((0, 0, dz)), bar0))
                if v > pmax:
                    pmax, pdet = v, "안내 꼬치 꽂기"
        for r_ in guide_rings(i):
            for dz in (30.0, 15.0, 0.0):
                v = max(_vol(r_.translate((0, 0, dz)), gs[i]), _vol(r_.translate((0, 0, dz)), bar0), _vol(r_.translate((0, 0, dz)), arm_solid(0.0)))
                if v > pmax:
                    pmax, pdet = v, "안내 꼬치 고리"
    rl0 = roller_solid(0.0)
    for dz in (30.0, 15.0, 5.0, 0.0):                 # 굴림 통을 핀 기둥에 끼우기
        v = max(_vol(rl0.translate((0, 0, dz)), bar0), _vol(rl0.translate((0, 0, dz)), gs[0]), _vol(rl0.translate((0, 0, dz)), gs[1]))
        if v > pmax:
            pmax, pdet = v, "굴림 통 끼우기"
    pv = pivot_skewer()
    stat_all = [bar0, rl0] + gs + [s_ for i in range(2) for s_ in guide_skewers(i) + guide_rings(i)] + [pv]
    for dz in (60.0, 45.0, 30.0, 20.0, 10.0, 5.0, 0.0):
        a_ = arm_solid(0.0).translate((0, 0, dz))
        for m_ in stat_all + ([board_slab()] if dz > 0.5 else []) + [base_]:
            v = _vol(a_, m_)
            if v > pmax:
                pmax, pdet = v, "팔 끼우기"
    for dz in (40.0, 25.0, 12.0, 0.0):
        v = max(_vol(pivot_ring().translate((0, 0, dz)), arm_solid(0.0)), _vol(pivot_ring().translate((0, 0, dz)), pv) * 0.0)
        if v > pmax:
            pmax, pdet = v, "걸이 축 고리"
    for dz in (40.0, 25.0, 10.0, 0.0):
        hh = handle_solid(0.0).translate((0, 0, dz))
        v = max(_vol(hh, arm_solid(0.0)) if dz > 0.5 else 0.0, _vol(hh, bar0), _vol(hh, gs[0]), _vol(hh, gs[1]))
        if v > pmax:
            pmax, pdet = v, "손잡이 꽂기"
    # 팔이 이미 걸린 뒤 핀 기둥 끝이 팔 앞면 밖으로 나오는지, 막대를 안내 끼운 채 뒤판에 대는 길에 핀이 뒤판 구멍에 안 들어감
    rows.append(K.row("조립 순서가 입체 경로로 됨: ① 안내를 막대 끝에서 제 자리까지 밀어 끼움 ② 막대와 안내를 뒤판에 댐 ③ 안내 꼬치 넷·고리 ④ 굴림 통을 핀 기둥에 ⑤ 걸이 축 꼬치 ⑥ 팔을 꼬치와 통·핀 기둥에 한꺼번에 끼움 ⑦ 걸이 축 고리 ⑧ 손잡이 꼬치",
                      pmax < 0.01,
                      f"경로를 따라 겹친 부피 가장 큼 {pmax:.4f} 세제곱 mm {pdet}".rstrip()))
    # 12 살 두께
    thin = {"홈 팔": _thin(arm_plate_plan()), "홈 팔 앞쪽 턱": _thin(arm_plan().difference(lip_slot())), "굴림 통": _thin(roller_plan()), "안내": _thin(guide_plan())}
    sl_g = K.D.man_slice(guide_local(), TUN_D1 / 2)
    cavw = K.min_wall(arm_plate_plan())
    walls = {"홈 옆 살": RAIL, "자루 폭": 2 * STEM_HW, "꼬리 폭": 2 * TAIL_HW, "팔 판 두께": A_T, "눈 돋을 벽(눈 구멍 둘레)": EYE_R - K.TURN_D / 2,
             "손잡이 돋을 벽(구멍 둘레)": TAIL_R - K.FIT_D / 2, "손잡이 구멍 막힌 바닥": HAND_FLOOR - TAIL_BACK, "팔 앞쪽 턱 두께": A_D1 - LIP_D0, "팔 앞쪽 턱 폭(통을 덮음)": SLOT_HW - LIP_HW,
             "굴림 통 벽(구멍~바깥)": ROLL_R - ROLL_HOLE, "막대 두께": BAR_T, "막대 높이": BAR_HT, "핀 기둥 지름": 2 * PIN_R,
             "안내: 앞 벽": G_TOP - TUN_D1, "안내: 터널~꼬치 구멍": G_DY - TUN_H / 2 - K.FIT_D / 2, "안내: 구멍~바깥": G_HT / 2 - G_DY - K.FIT_D / 2, "안내: 구멍~옆": G_W / 2 - K.FIT_D / 2}
    if cavw is not None:
        walls["팔 판 가장 얇은 곳(둘레 잰 값)"] = cavw
    rows.append(K.row("살 두께 2 mm 이상(눈·손잡이 돋을, 홈 옆 살, 자루, 팔 판·앞쪽 턱, 굴림 통, 막대, 핀 기둥, 안내 벽), 얇게 남는 곳 없음", min(walls.values()) >= 2.0 - 1e-9 and max(thin.values()) < 1.5,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + " mm / 두께 2 mm 보다 얇게 남는 넓이: " + ", ".join(f"{k} {v:.2f}" for k, v in thin.items()) + " 제곱 mm"))
    # 13 STL·출력판·받침
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    sizes = {}
    for p in PARTS:
        bb_ = p["make"]().bounding_box()
        sizes[p["file"]] = max(bb_[3] - bb_[0], bb_[4] - bb_[1])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안", all(wt.values()) and all(v <= K.BED - 6 for v in sizes.values()),
                      ", ".join(f"{k.replace('101-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k]:.0f} mm)" for k, v in wt.items())))
    br = {p["file"]: bridge_span(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('101-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())
                      + " — 안내는 앞 벽을 바닥에 두어 터널 덮개가 다리가 되지 않아요"))
    # 14 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    over = max(GD_FRONT, PV_FRONT, tip)
    cut_txt = GUIDE["steps"][0]
    txt_ok = all(f"{s_['len']} mm {s_['count']}개" in cut_txt for s_ in SKEWERS) and cut_txt.count(" mm ") == len(SKEWERS)
    beyond_r = min(GD_FRONT - (G_RING_D0 + RING_T), PV_FRONT - (PV_RING_D0 + PV_RING_T))
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에서 앞으로 내민 길이 60 mm 이내, 꼬치가 고리 앞으로 나옴(5 mm 쯤), 꼬치 자르기 글이 표와 같음",
                      lens_ok and over <= 60.0 and txt_ok and 4.0 <= beyond_r <= 8.0 and PV_SK >= K.BOARD_T + PV_FRONT and GD_SK >= K.BOARD_T + GD_FRONT,
                      f"걸이 축 꼬치 {PV_SK} mm(앞 {PV_FRONT:g}), 안내 꼬치 {GD_SK} mm 넷(앞 {GD_FRONT:g}), 손잡이 {HANDLE_SK} mm(구멍 속 {HAND_DEPTH:g}, 앞으로 {HANDLE_FREE:g}, 끝 {tip:g}), 고리 앞으로 나온 몫 {beyond_r:.1f} mm"))
    # 15 학생 글
    bad = [s for s in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "√") if any(s in t for t in [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"])]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 그림 ═════════════════
C_BAR = ("#cfe5ff", "#1d4ed8")       # 가로 막대: 파랑
C_GUIDE = ("#d3f0da", "#15803d")     # 안내: 초록
C_SK = ("#d9b47a", "#6b4f2a")        # 꼬치: 갈색
C_RING = ("#dbe3ec", "#64748b")      # 고리: 회색
C_ROLL = ("#ede9fe", "#6d28d9")      # 굴림 통: 보라
FIG_PHI = 8.0                        # 그림 자세: 팔이 오른쪽으로 8도


def _kind(f, geom, kind, op=1.0, dash=None, sw=1.2):
    if kind == "arm":
        f.printed(geom, op, "hp", sw, dash)
    elif kind == "bar":
        f.path(geom, C_BAR[0], C_BAR[1], sw, op, dash)
    elif kind == "guide":
        f.path(geom, C_GUIDE[0], C_GUIDE[1], sw, op, dash)
    elif kind == "ring":
        f.path(geom, C_RING[0], C_RING[1], sw, op, dash)
    else:
        f.path(geom, C_SK[0], C_SK[1], sw, op, dash)


def bar2d(x, y_off=0.0):
    """앞에서 본 막대 윤곽(가운데 넓은 판 포함)"""
    cx, cy = BAR_C[0] + x, BAR_C[1] + y_off
    g = [box(cx - BAR_HL, cy - BAR_HT / 2, cx + BAR_HL, cy + BAR_HT / 2), box(cx - LUG_X1, cy - LUG_HY, cx + LUG_X1, cy + LUG_HY)]
    return unary_union(g)


def guide2d(i):
    return affinity.translate(guide_plan(), GUIDE_X[i], BAR_C[1])


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m):
    """x = 0 에서 자른 모습: 가로 = 앞뒤(d, 오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), 0.0)


def draw():
    out = []
    xb = bar_x_at(FIG_PHI)
    # ───────── 조립 그림 ─────────
    f = K.Fig(980, 760)
    sc = 3.1
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 가운데를 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    top = 66
    oy = top + 168.0 * sc
    f.at(360, oy, sc)
    f.board(cols=("A", "U"), rows=(1, 15))
    for i in range(2):
        _kind(f, guide2d(i), "guide", 0.95)
    for sgn in (1, -1):                                              # 팔이 가장 기운 자리(점선)
        f.path(arm_front2d(sgn * PHI_MAX), "none", "#d97706", 0.9, 1.0, "5 3")
    _kind(f, bar2d(xb), "bar", 0.95)
    f.path(roller_plan(BAR_C[0] + xb, BAR_C[1]), C_ROLL[0], C_ROLL[1], 1.2)
    _kind(f, arm_front2d(FIG_PHI), "arm", 0.93)
    f.path(circ(ROLL_R, 96, BAR_C[0] + xb, BAR_C[1]), "none", C_ROLL[1], 1.1, 1.0, "3 2")         # 턱 뒤에 가려진 굴림 통(점선)
    f.path(circ(PIN_R, 64, BAR_C[0] + xb, BAR_C[1]), C_BAR[0], C_BAR[1], 1.4)
    for i in range(2):
        for h in G_HOLES[i]:
            f.path(ring2d(*K.hole(h)), C_RING[0], C_RING[1], 1.0)
    f.path(ring2d(*PIV), C_RING[0], C_RING[1], 1.0)
    hx, hy = handle_pos(FIG_PHI)
    f.path(circ(K.SKEWER_D / 2 + 0.3, 32, hx, hy), C_SK[0], C_SK[1], 1.2)
    for i in range(2):
        for k, h in enumerate(G_HOLES[i]):
            p = K.hole(h)
            f.skewer_end(p[0], p[1], name=h, dy=(8.5 if k == 1 else -13.5))
    f.skewer_end(PIV[0], PIV[1], name=PIV_H, dy=-14.0)
    for a0, a1 in ((256, 284), (284, 256)):
        f.arc_arrow(PIV[0], PIV[1], S_H + 18.0, a0, a1)
    f.text(0.0, PIV[1] - S_H - 32.0, "손잡이로 좌우로 흔들어요", "s")
    px_, py_ = arm_pos(FIG_PHI, 20.0)
    f.label(px_ + 4.0, py_, 24.0, 152.0, "홈 팔(주황)", "start")
    a_ = math.radians(-35.0)
    f.label(BAR_C[0] + xb + ROLL_R * math.cos(a_), BAR_C[1] + ROLL_R * math.sin(a_), 34.0, 92.0, "굴림 통(팔 턱 뒤)", "start")
    f.label(hx + 7.0, hy - 3.0, 40.0, 66.0, "손잡이 꼬치", "start")
    f.label(-75.0, BAR_C[1] + 3.0, -104.0, 100.0, "가로 막대(파랑)", "start")
    f.label(GUIDE_X[1] + 6.0, BAR_C[1] + 14.0, 76.0, 152.0, "안내(초록)", "start")
    f.label(BAR_C[0] + xb - 2.0, BAR_C[1] - 5.0, -104.0, 56.0, "핀 기둥(막대와 한 몸)", "start")
    f.label(BAR_C[0] + xb - LUG_X1 + 1.5, BAR_C[1] - LUG_HY + 1.0, -104.0, 70.0, "멈춤 턱", "start")
    f.label(PIV[0] + 9.0, PIV[1] + 6.0, 30.0, 164.0, "걸이 축 꼬치(위쪽이 천장)", "start")
    yy = 86.0
    xa = RUN / 2
    f.dimension(-xa, yy, xa, yy, "", (0, 0))
    f.text(-xa - 3.0, yy - 1.5, f"막대가 약 {RUN:.0f} mm 오가요", "s", "end")
    f.line(-xa, yy - 3.0, -xa, yy + 3.0, "dim")
    f.line(xa, yy - 3.0, xa, yy + 3.0, "dim")
    # 옆 자름면
    s2 = 3.1
    f.at(800, oy, s2)
    f.text(720, 44, "가운데를 세로로 자른 모습(오른쪽이 앞)", "s", "start", px=True)
    f.path(box(-K.BOARD_T, K.BOARD_Y[0], 0.0, K.BOARD_Y[1]), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(-K.BOARD_T - 6, 0.0, 48.0, K.BASE_TOP), "#d9c9aa", "#9a7b4f", 1.0)
    f.path(box(-GD_BACK, PIV[1] - K.SKEWER_D / 2, PV_FRONT, PIV[1] + K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0)
    f.path(box(PV_RING_D0, PIV[1] - K.RING_OD / 2, PV_RING_D0 + RING_T, PIV[1] + K.RING_OD / 2), C_RING[0], C_RING[1], 1.0)
    f.path(box(HAND_FLOOR, PIV[1] - S_H - K.SKEWER_D / 2, HANDLE_TIP, PIV[1] - S_H + K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0)
    for g_ in _slices(K.D.man_slice(bar_solid(0.0).rotate((0.0, 90.0, 0.0)), -40.0)):    # 막대 양쪽 두꺼운 곳(가운데보다 뒤에 있음, 점선)
        f.path(g_, "none", C_BAR[1], 0.9, 1.0, "3 2")
    for g_ in _slices(side_sec(bar_solid(0.0))):
        _kind(f, g_, "bar", 0.95)
    for g_ in _slices(side_sec(arm_solid(0.0))):
        _kind(f, g_, "arm", 0.95)
    for g_ in _slices(side_sec(roller_solid(0.0))):
        f.path(g_, C_ROLL[0], C_ROLL[1], 1.0)
    f.label(BAR_D1 - 2.0, BAR_C[1] - 4.0, 24.0, BAR_C[1] - 16.0, "가로 막대", "start", "s")
    f.label(A_D1 - 1.0, PIV[1] - S_H + 9.0, 24.0, PIV[1] - S_H + 4.0, "홈 팔", "start", "s")
    f.label(PIN_TOP - 1.0, BAR_C[1] + 1.0, 24.0, BAR_C[1] + 6.0, "핀 기둥 끝", "start", "s")
    f.label(ROLL_D0 + ROLL_L / 2, BAR_C[1] + ROLL_R - 1.0, 24.0, BAR_C[1] + 20.0, "굴림 통", "start", "s")
    f.label(EYE_BACK + 3.0, PIV[1] - 6.0, 22.0, PIV[1] - 14.0, "눈 돋을", "start", "s")
    f.label(-K.BOARD_T / 2, 40.0, -18.0, 50.0, "뒤판", "end", "s")
    f.label(HANDLE_TIP - 6.0, PIV[1] - S_H, 18.0, PIV[1] - S_H - 14.0, "손잡이 꼬치", "start", "s")
    f.label(PV_FRONT - 3.0, PIV[1] + 1.0, 28.0, PIV[1] + 8.0, "걸이 축 꼬치", "start", "s")
    y_note = oy - 8.0 * sc + 40
    K.notes(f, y_note, [
        "주황 빗금 = 홈 팔, 파랑 = 가로 막대와 핀 기둥, 보라 = 굴림 통(점선은 팔 앞쪽 턱 뒤에 가려진 곳), 초록 = 안내 둘, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치. 주황 점선 = 팔이 가장 기운 자리.",
        "오른쪽 자른 모습의 파란 점선 = 막대 양쪽의 두꺼운 곳(안내 터널 속을 지나요). 가운데는 얇아서 팔이 그 앞을 지나가요.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 걸이 축 {PIV_H}({PV_SK} mm), 안내 꼬치 {'·'.join(h for ab in G_HOLES for h in ab)}({GD_SK} mm 넷), 손잡이 꼬치({HANDLE_SK} mm, 팔 꼬리 끝의 구멍).",
        f"팔은 걸이 축 {PIV_H} 에 매달려 좌우로 흔들려요(그림은 오른쪽으로 {FIG_PHI:g}도). 핀 기둥은 홈 속에서 아래로 미끄러지고 막대는 안내를 따라 옆으로만 가요.",
        f"팔이 {PHI_MAX:.0f}도까지 기울면 막대 가운데는 가운데에서 약 {RUN / 2:.0f} mm 까지 가요(걸이 축 아래 {H:g} mm 높이). {PHI_STOP:.1f}도쯤에서 멈춤 턱이 안내에 닿아 더 못 가요.",
    ], x=20)
    f.h = y_note + 5 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(980, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    # ① 홈 팔(앞에서 본 모양, 걸이 축이 원점)
    s1 = 2.6
    f.text(20, 56, "① 홈 팔 1개 (앞면이 바닥, 눈·손잡이 돋을이 위)", "t", "start", px=True)
    f.at(250, 84 + 8.0 * s1 + 6, s1)
    f.printed(arm_plate_plan(), 0.95)
    f.path(circ(EYE_R, 96), "none", "#475569", 0.8, 1.0, "3 2")
    f.path(circ(TAIL_R, 96, 0.0, -S_H), "none", "#475569", 0.8, 1.0, "3 2")
    f.dimension(-BODY_HW - 8.0, -(SLOT_S0 - SLOT_HW), -BODY_HW - 8.0, -(SLOT_S1 + SLOT_HW), "", (0, 0))
    f.text(-BODY_HW - 10.0, -(SLOT_S0 + SLOT_S1) / 2, f"홈 길이 {SLOT_S1 - SLOT_S0 + 2 * SLOT_HW:.1f}", "s", "end")
    f.dimension(BODY_HW + 22.0, 0.0, BODY_HW + 22.0, -S_H, "", (0, 0))
    f.text(BODY_HW + 24.0, -58.0, "걸이 축에서", "s", "start")
    f.text(BODY_HW + 24.0, -65.0, f"손잡이 구멍까지 {S_H:g}", "s", "start")
    f.label(EYE_R * 0.7, EYE_R * 0.7, 28.0, 14.0, f"눈 구멍 지름 {K.TURN_D:g}", "start", "s")
    f.path(arm_plan().difference(lip_slot()).intersection(slot_shape()), "none", "#b45309", 0.8, 1.0, "3 2")
    f.label(SLOT_HW, -(SLOT_S0 + 6.0), 40.0, -30.0, f"넓은 홈 폭 {2 * SLOT_HW:g}(뒤쪽)", "start", "s")
    f.label(LIP_HW, -(SLOT_S1 - 4.0), 40.0, -44.0, f"좁은 홈 폭 {2 * LIP_HW:g}(앞쪽 턱)", "start", "s")
    f.label(BODY_HW, -(SLOT_S0 + SLOT_S1) / 2 + 6.0, 40.0, -16.0, f"몸통 폭 {2 * BODY_HW:.1f}", "start", "s")
    f.label(STEM_HW, -10.0, 40.0, -2.0, f"자루 폭 {2 * STEM_HW:g}", "start", "s")
    f.label(TAIL_R * 0.7, -S_H - 3.0, 40.0, -S_H - 2.0, f"손잡이 꼬치 구멍 {K.FIT_D:g}", "start", "s")
    f.text(250, 84 + 8.0 * s1 + 6 + (S_H + TAIL_R) * s1 + 34, f"팔 판 두께 {A_T:g}(앞쪽 {A_D1 - LIP_D0:g} 은 좁은 홈 턱), 눈 돋을 {A_D0 - EYE_BACK:g}, 손잡이 돋을 {A_D0 - TAIL_BACK:g}(구멍 깊이 {HAND_DEPTH:g})", "s", px=True)
    f.text(250, 84 + 8.0 * s1 + 6 + (S_H + TAIL_R) * s1 + 52, "주황 점선 = 앞쪽 턱이 넓은 홈을 덮는 곳(앞면이 바닥이라 받침이 필요 없어요)", "s", px=True)
    # ② 가로 막대
    s2 = 2.45
    f.text(450, 56, "② 가로 막대 1개 (뒷면이 바닥, 두꺼운 양쪽·핀 기둥이 위)", "t", "start", px=True)
    s2 = 1.95
    f.at(700, 130, s2)
    f.path(bar2d(-BAR_C[0], -BAR_C[1]), C_BAR[0], C_BAR[1], 1.2)
    for sg in (1, -1):
        f.path(box(min(sg * X_THIN, sg * BAR_HL), -BAR_HT / 2, max(sg * X_THIN, sg * BAR_HL), BAR_HT / 2), "#9ec5ff", C_BAR[1], 0.9, 0.9)
    f.path(circ(PIN_R, 64), "#7fb0f5", C_BAR[1], 1.2)
    f.dimension(-BAR_HL, -LUG_HY - 3.0, BAR_HL, -LUG_HY - 3.0, f"막대 길이 {2 * BAR_HL:g}", (0, 12))
    f.dimension(BAR_HL + 4.0, -BAR_HT / 2, BAR_HL + 4.0, BAR_HT / 2, "", (0, 0))
    f.text(BAR_HL + 6.0, -1.5, f"높이 {BAR_HT:g}", "s", "start")
    f.label(PIN_R * 0.7, PIN_R * 0.7, 8.0, 22.0, f"핀 기둥 지름 {2 * PIN_R:g}", "end", "s")
    f.label(LUG_X0 + LUG_W / 2, LUG_HY, 34.0, 22.0, f"멈춤 턱(위아래로 {LUG_HY - BAR_HT / 2:g} 나옴)", "start", "s")
    f.text(700, 130 + 62.0, f"짙은 파랑 = 양쪽 두꺼운 곳(두께 {BAR_D1T - BAR_D0:g}), 가운데 {2 * X_THIN:g} mm 는 얇고(두께 {BAR_T:g}, 팔과 통이 이 앞을 지나요)", "s", px=True)
    f.text(700, 130 + 80.0 - 0.0, f"위아래로 {2 * LUG_HY:g} mm 넓어요. 넓은 판의 양 끝이 멈춤 턱이에요.", "s", px=True)
    f.text(700, 130 + 98.0, f"핀 기둥 끝까지 높이 {PIN_TOP - BAR_D0:g}(핀은 막대 한가운데)", "s", px=True)
    # ③ 안내
    y3 = 300
    f.text(480, y3, "③ 안내 2개 (앞 벽이 바닥)", "t", "start", px=True)
    s3 = 5.0
    f.at(640, y3 + 36 + s3 * G_HT / 2, s3)
    f.path(guide_plan(), C_GUIDE[0], C_GUIDE[1], 1.2)
    f.path(box(-G_W / 2, -TUN_H / 2, G_W / 2, TUN_H / 2), "none", C_GUIDE[1], 0.9, 1.0, "3 2")
    f.dimension(-G_W / 2, -G_HT / 2 - 3.0, G_W / 2, -G_HT / 2 - 3.0, f"{G_W:g}", (0, 12))
    f.dimension(G_W / 2 + 4.0, -G_HT / 2, G_W / 2 + 4.0, G_HT / 2, "", (0, 0))
    f.text(G_W / 2 + 6.0, 0.0, f"{G_HT:g}", "s", "start")
    f.label(-G_W / 2, 0.0, -14.0, 4.0, f"터널 높이 {TUN_H:g}", "end", "s")
    f.label(0.0, G_DY, 12.0, G_DY + 9.0, f"꼬치 구멍 둘(간격 {2 * G_DY:g})", "start", "s")
    f.text(640, y3 + 36 + s3 * G_HT + 44, f"높이 {G_TOP:g}(앞 벽 2), 터널은 뒤판 쪽이 열려 있어요", "s", px=True)
    f.text(640, y3 + 36 + s3 * G_HT + 62, "뽑을 때는 앞 벽이 바닥, 터널이 위로 열려요", "s", px=True)
    # ④ 안내 옆 자름면(꼬치 구멍을 비껴 x = 4.5 에서)
    f.text(740, y3, "④ 안내를 세로로 자른 모습", "t", "start", px=True)
    s4 = 9.0
    f.at(800, y3 + 36 + s4 * G_HT / 2, s4)
    sec = K.D.man_slice(guide_local().rotate((0.0, 90.0, 0.0)), -4.5)
    for g_ in _slices(sec):
        f.path(g_, C_GUIDE[0], C_GUIDE[1], 1.2)
    f.text(700, y3 + 36 + s4 * G_HT + 30, f"터널 앞뒤 {TUN_D1:g}(막대 {BAR_D1T - BAR_D0:g} + 틈 {TUN_CL:g}), 왼쪽이 뒤판 쪽", "s", "start", px=True)
    # ⑤ 굴림 통
    y5 = 560
    f.text(20, y5, "⑤ 굴림 통 1개 (눕혀서)", "t", "start", px=True)
    s5 = 2.6
    f.at(70, y5 + 34 + s5 * ROLL_R, s5)
    f.path(roller_plan(), C_ROLL[0], C_ROLL[1], 1.2)
    f.text(130, y5 + 44, f"바깥 지름 {2 * ROLL_R:g}, 구멍 {2 * ROLL_HOLE:g}(핀 기둥 {2 * PIN_R:g} 보다 한쪽 {ROLL_HOLE - PIN_R:g} 큼), 길이 {ROLL_L:g}", "s", "start", px=True)
    f.text(130, y5 + 62, "핀 둘레를 가볍게 돌며 홈 벽에서 굴러요", "s", "start", px=True)
    # 꼬치 표
    x0, y0 = 30, 740
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 30 + 40 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개", "t", "start", px=True)
        f.text(x0 + 8, yy + 17, sk["use"], "s", "start", px=True)
    x1 = 520
    f.text(x1, y0 + 30, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(안내 꼬치 4개)", "t", "start", px=True)
    f.text(x1, y0 + 52, f"두꺼운 것 4 mm: {RINGS[4]}개(걸이 축 꼬치). 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x1, y0 + 74, f"모두 256 mm 출력판 안에 들어가요(가장 긴 막대 {2 * BAR_HL:g} mm).", "s", "start", px=True)
    f.h = y0 + 30 + 40 * len(SKEWERS) + 24
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    xb = 0.0
    arm0 = arm_front2d(0.0)
    bar0 = bar2d(0.0)
    gl, gr = guide2d(0), guide2d(1)
    ring_g = lambda hs: [ring2d(*K.hole(h)) for h in hs]
    gsk = [h for ab in G_HOLES for h in ab]
    hd = circ(K.SKEWER_D / 2 + 0.6, 32, *handle_pos(0.0))
    rl = roller_plan(*BAR_C)
    T = GUIDE["steps"]
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap="꼬치를 표대로 잘라요(" + ", ".join(f"{s_['len']} mm {s_['count']}개" for s_ in SKEWERS) + "). 무대를 세워 놓아요.", text=[(0.0, 100.0, "뒤판이 앞을 봐요")]),
        dict(cap="막대 양쪽 끝에 안내를 하나씩 끼워 막대를 따라 밀어요. 터널의 열린 면이 뒤로, 핀 기둥이 앞으로 와요. 멈춤 턱은 두 안내 사이에 남아요.", new=[bar0, gl, gr]),
        dict(cap=f"막대와 안내를 뒤판에 대고, {'·'.join(gsk)} 에 {GD_SK} mm 꼬치를 꽂고 앞 끝마다 얇은 고리를 끼워요. 핀 기둥이 {BAR_H} 앞에 와요.", new=ring_g(gsk), old=[bar0, gl, gr], sk=gsk,
             stack=base_stack + [("안내", G_TOP, "old"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap="굴림 통을 핀 기둥에 끼워 막대 쪽으로 밀어요. 핀 둘레를 가볍게 도는지 돌려 봐요.", new=[rl], old=[bar0, gl, gr] + ring_g(gsk), sk_old=gsk,
             stack=base_stack + [("막대", BAR_D1, "old"), ("", ROLL_D0 - BAR_D1, "gap"), ("굴림 통", ROLL_L, "new")], stack_title="핀 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"),
        dict(cap=f"{PIV_H} 구멍에 {PV_SK} mm 꼬치를 꽂아요(걸이 축).", sk=[PIV_H], old=[bar0, rl, gl, gr] + ring_g(gsk), sk_old=gsk,
             stack=base_stack + [(f"꼬치 앞으로 {PV_FRONT:g}", PV_FRONT, "gap")], stack_title=st_title),
        dict(cap="홈 팔의 눈을 걸이 꼬치에 끼우고, 뒤쪽 넓은 홈으로 굴림 통을 덮어 뒤판 쪽으로 밀어요. 앞쪽 턱이 통을 막아요.", new=[arm0], old=[bar0, rl, gl, gr] + ring_g(gsk), sk_old=gsk + [PIV_H],
             stack=base_stack + [("눈 돋을", A_D0, "new"), ("팔 판", A_T, "new")], stack_title=st_title),
        dict(cap="걸이 꼬치 앞 끝에 두꺼운 고리(4 mm)를 끼워요.", new=[ring2d(*PIV)], old=[bar0, gl, gr] + ring_g(gsk) + [arm0], sk_old=gsk + [PIV_H],
             stack=base_stack + [("눈 돋을", A_D0, "old"), ("팔 판", A_T, "old"), ("", RING_GAP, "gap"), ("고리4", PV_RING_T, "ring")], stack_title=st_title),
        dict(cap=f"꼬리 끝 구멍에 {HANDLE_SK} mm 꼬치를 바닥까지 꽂아요. 손잡이예요.", new=[hd], old=[bar0, gl, gr] + ring_g(gsk) + [arm0, ring2d(*PIV)], sk_old=gsk + [PIV_H]),
        dict(cap="손잡이를 좌우로 흔들어요. 막대가 곧게 옆으로 가요. 멈춤 턱이 안내에 닿으면 더 밀지 않아요.", old=[bar0, gl, gr] + ring_g(gsk) + [arm0, hd, ring2d(*PIV)], sk_old=gsk + [PIV_H],
             spin=[(PIV[0], PIV[1], 30.0, 262, 296)], arrows=[(70.0, BAR_C[1] + 9.0, 92.0, BAR_C[1] + 9.0), (92.0, BAR_C[1] - 9.0, 70.0, BAR_C[1] - 9.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(1, 15), turn=0, per_row=3, pw=400,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """조립 좌표(x·y 뒤판, d 는 뒤판 앞면에서 앞). 팔은 곧게 늘어진 자세, 막대는 가운데"""
    T = GUIDE["steps"]
    sk = lambda h: dict(kind="skewer", len=GD_SK, at=h, solid=_sk(*K.hole(h), -GD_BACK, GD_FRONT))
    rg = lambda h: dict(kind="ring", t=2, solid=_ring(*K.hole(h), G_RING_D0))
    gsk = [h for ab in G_HOLES for h in ab]
    return dict(
        turn=0,
        view=dict(az=-24, el=16, zoom=1.0),
        steps=[
            dict(text=T[0], add=[]),
            dict(text=T[1], add=[dict(kind="print", file="101-bar.stl", solid=bar_solid(0.0)),
                                 dict(kind="print", file="101-guide.stl", solid=guide_solid(0)),
                                 dict(kind="print", file="101-guide.stl", solid=guide_solid(1))]),
            dict(text=T[2], add=[sk(h) for h in gsk] + [rg(h) for h in gsk]),
            dict(text=T[3], add=[dict(kind="print", file="101-roller.stl", solid=roller_solid(0.0))]),
            dict(text=T[4], add=[dict(kind="skewer", len=PV_SK, at=PIV_H, solid=pivot_skewer())]),
            dict(text=T[5], add=[dict(kind="print", file="101-arm.stl", solid=arm_solid(0.0))]),
            dict(text=T[6], add=[dict(kind="ring", t=4, solid=pivot_ring())]),
            dict(text=T[7], add=[dict(kind="skewer", len=HANDLE_SK, solid=handle_solid(0.0))]),
            dict(text=T[8], add=[]),
        ])
