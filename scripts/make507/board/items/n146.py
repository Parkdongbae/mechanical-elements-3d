# 146 요크 막대 왕복 장치(구멍판 방식) — 원판이 돌면 원판의 손목 핀이 요크의 닫힌 고리 홈 안을 돌며 요크 막대를 곧게 위아래로 왕복시킨다.
# 홈 모양(요크에서 본 핀이 지나는 길)을 알맞게 하면 막대가 일정한 속도로 오간다(세모파).
# 3D 모델 src/mm507/models/m146.ts, 키트 src/mm507/kit/k146.ts(K146·scotchYoke146·yokeGroove146·grooveYoke146·pinDisc146), 설계표 docs/mm507-sheets/146.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것: 크랭크 반지름 17.1(= 0.342 × 50), 요크 막대의 반행정 12.8(= 0.75 × 크랭크, 키트 Y146), 홈 = 요크에서 본 핀의 길(닫힌 고리, 키트 grooveCenter146 과 같은 식)
#   이라 요크 높이가 핀 각의 세모파 — 설계표(146.md)는 사인이라 적었지만 그것은 사용자 지적 전 판이고, 키트 k146.ts 의 scotchYoke146 이
#   「사용자 지적: 핀이 홈 고리 전체를 돌아야 한다 … 일정한 속도의 왕복」으로 세모파를 쓴다(원본 = 키트·모델). 요크가 원판 뒤, 핀이 뒤로 솟아 요크 홈에 듦,
#   위·아래 막대 하나씩, 원판 한 바퀴에 요크 한 번 왕복, 반시계 회전, 축 높이 91 → 90(K8).
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE.simplify):
#   · (검토) 세모파 꼭짓점(맨 위·맨 아래) 앞뒤 25도만 속도를 고르게 줄였다 늘림(둥근 꺾임). 뾰족한 꺾임이면 핀이 거의 옆으로 움직이며 막대를 밀어야 해서
#     마찰 계수 0.67 에서 잠긴다(처음 설계는 굴림 통 둘을 더해 피했다). 둥근 꺾임으로 0.86 이 되어 굴림 통이 필요 없다. 나머지 130도씩은 그대로 일정한 속도.
#     홈 반높이 HG 를 13.0 으로 키워, 틈과 둥글림으로 모자라던 행정을 원본 25.65 에 맞췄다.
#   · 요크 안내 = 받침 다리의 안내 기둥 둘(뒤판 K12·K4 꼬치를 감싸는 통, 뒤판 앞 0.3 까지)을 요크의 긴 구멍·갈래 홈이 타고 미끄러짐. 기둥의 굵은 턱이 요크가 앞으로 빠지는 것을 막는다.
#     기둥이 뒤판 앞까지 내려와 꼬치가 받침 다리 힘을 뒤판 바로 앞에서 받는다(꼬치 뿌리에서 받침 다리까지의 팔이 0.3 mm).
#   · 원판 축 = 원판과 한 몸인 출력 굴대(지름 12). 받침 다리의 가운데 통(길이 12.3)이 굴대를 받친다(원판이 기울어 요크를 긁지 않게 길게).
#     굴대가 요크를 지나갈 수 없어(홈이 닫힌 고리라 굴대 자리가 홈 안쪽 섬 — 섬의 세로 폭 약 7 mm 로 행정 25.6 mm 를 비켜 갈 긴 구멍을 낼 수 없음) 원판은 요크 앞, 받침 다리는 원판 앞.
#     손잡이는 받침 다리 앞의 손잡이 덩어리(육각으로 굴대 끝에 끼움)에 꽂고, 덩어리는 굴대 한가운데에 꽂은 멈춤 꼬치와 고리로 빠지지 않게 붙잡는다.
#   · 핀 = 15 mm 꼬치 토막(원판 뒷면의 막힌 구멍에 꼭 끼움 — 앞은 막혀 있고 뒤는 홈 바닥이 막아 빠질 데가 없다). 홈 폭은 꼬치 지름 + 틈에서 계산.
import io
import itertools
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely import prepared
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union

import core as K

NO = 146
NAME = "요크 막대 왕복 장치"
MODEL = "m146"

# ═════════════════ 모델 값 → 치수 ═════════════════
U = K.UNIT
CR = 0.342 * U                      # 크랭크 반지름 17.1
AH = 0.75 * CR                      # 요크 반행정 12.8(키트 Y146)
M_AX = (0.0, 1.82 * U)              # 모델 축 (0, 91)
AX = K.hole("K8")                   # (0, 90)
G_H = ("K12", "K4")                 # 위·아래 안내 꼬치(축과 한 세로줄)
G_Y = [K.hole(h)[1] for h in G_H]   # 130, 50
M_GUIDE_Y = (2.42 * U, 0.965 * U)   # 모델 안내 자리 121, 48
PIN_R = K.SKEWER_D / 2              # 핀(꼬치 토막) 반지름
CLR = 0.18                          # 핀–홈 틈(한쪽)
WG = PIN_R + CLR                    # 홈 반폭
PH = 97.0                           # 판화 자세(t = 1)의 핀 각
R_DISC = 24.0                       # 원판 반지름(핀 둘레 + 3.9)
WBL = 25.0                          # 세모파 꼭짓점 앞뒤로 속도를 고르게 바꾸는 각(도)
SHARP_ROLLER_CF = 0.72               # (검토 비교) 뾰족한 세모 홈 + 굴림 통 판을 같은 틀에서 잰 같은 빠르기 몫(잠김 0.93, 부품 6)
HG = 13.0                           # 홈 길의 반높이(틈·둥글림으로 줄어드는 행정을 채움 — 잰 행정이 모델 25.65 와 같아지게)

# 안내 기둥(받침 다리와 한 몸, 꼬치를 감쌈)
GB_R = 5.5                          # 요크 긴 구멍 속 기둥 반지름
GB_R2 = 7.5                         # 요크 앞의 굵은 턱(요크가 앞으로 빠지지 않게)
SR = GB_R + 0.3                     # 긴 구멍·갈래 홈 반폭
ROD_W = 20.0                        # 위 막대 폭(양끝이 막힌 긴 구멍)
ROD_WB = 28.0                       # 아래 막대 폭(끝이 열린 갈래 — 가지가 가로 힘을 받아 넓게)
SLOT_M = 0.5
YR = AH + 0.8                       # 요크가 갈 수 있는 한쪽 끝(재서 검사)
TOP_WALL = 2.5
FORK_MARGIN = 1.0
MU_LIST = (0.3, 0.5)
HAND_N = 10.0

# ═════════════════ 앞뒤(d) 쌓기 ═════════════════
Y0 = 0.3                            # 요크 뒷면(뒤판에서 0.3)
FLOOR = 2.4
WALL = 4.1                          # 홈 깊이
YF = Y0 + FLOOR                     # 홈 바닥 2.7
YT = YF + WALL                      # 홈 벽 꼭대기 = 요크 앞면 6.8
GAP = 1.5                           # 요크 앞면과 원판 뒷면 사이(원판이 굴대 틈만큼 기울어도 안 닿게)
DB = YT + GAP                       # 원판 뒷면 8.3
WEB = 4.0
DW = DB + WEB                       # 원판 판 앞면 12.3
PIN_TIP = YF + 0.8                  # 핀(꼬치 토막) 뒤 끝 — 홈 바닥 위 0.8
PIN_L = 15
HB = PIN_TIP + PIN_L                # 핀 구멍 막힌 끝 18.5(구멍은 원판 뒷면에서 앞으로)
BT = HB + 2.2                       # 핀 돋을 앞면 20.7(막힌 끝 살 2.2)
BOSS_R = 6.2
SH_D = 12.0
BORE_D = SH_D + 0.4
BR0 = BT + 0.3                      # 받침 다리 막대 뒷면 21.0
BR_T = 4.5
BR1 = BR0 + BR_T                    # 받침 다리 앞면 25.5
BH0 = DW + 0.3                      # 받침 다리 가운데 통 뒷면(굴대 받침 길이 BR1 − BH0 = 12.9)
RB = 9.5                            # 가운데 통 반지름(핀 돋을 안쪽 끝 10.9 보다 작게)
BW = 14.0                           # 받침 다리 막대 폭
GB0 = Y0                            # 안내 기둥 뒤 끝(뒤판 앞 0.3)
GB_STEP = YT + 0.3                  # 기둥 굵은 턱 뒷면 7.1
KB0 = BR1 + 0.3                     # 손잡이 덩어리 뒷면(= 굴대 어깨 끝) 25.8
HEX_P = 10.0                        # 굴대 끝 육각 돌기(마주 보는 변 사이)
HEX_S = HEX_P + 0.2                 # 덩어리의 육각 홈
HEX_L = 6.0
KT = 11.5
KF = KB0 + KT                       # 덩어리 앞면 37.3
KR = 24.0
HR = 18.0                           # 손잡이 구멍이 축에서 떨어진 거리
H_DEPTH = 8.0
HBOT = KF - H_DEPTH
HANDLE_SK = 25
H_TIP = HBOT + HANDLE_SK
ST_DEPTH = 10.0                     # 멈춤 꼬치가 굴대 속에 들어가는 깊이
ST_SK = 25                          # 멈춤 꼬치(손잡이 덩어리를 굴대에 붙잡음)
ST0 = KB0 + HEX_L - ST_DEPTH        # 멈춤 꼬치 뒤 끝 21.8
ST1 = ST0 + ST_SK                   # 앞 끝 46.8
ST_RING_D0 = KF + 0.2               # 멈춤 꼬치 고리 뒷면
G_RING_D0 = BR1 + 0.2
RING_T = 2.0
G_SK = 40
SK_BACK = K.BOARD_T + 2.0
G_FRONT = G_SK - SK_BACK
FINGER_D, FINGER_LEN = 16.0, 15.0

SKEWERS = [
    dict(len=G_SK, count=2, use="안내 꼬치(받침 다리의 안내 기둥 속을 지나 뒤판에 꽂아요)", at=list(G_H)),
    dict(len=PIN_L, count=1, use="핀(원판 뒷면 구멍에 꽂아 요크 홈에 들어가요)", at=[]),
    dict(len=HANDLE_SK, count=2, use="하나는 손잡이(손잡이 덩어리의 구멍), 하나는 멈춤 꼬치(손잡이 덩어리 가운데를 지나 굴대 속으로)", at=[]),
]
RINGS = {2: 3, 4: 0}
BUY = []


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, n // 4)


def _slices(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    return K.prism(circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y)), d0, d0 + t)


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def tri_y(a_deg):
    """원본 키트 식: 핀 각 a 일 때 요크 원점의 높이(뾰족한 세모파, 반높이 AH)"""
    a = math.radians(a_deg)
    return AH * (2 / math.pi) * math.asin(max(-1.0, min(1.0, math.sin(a))))


def blend_tri(a_deg, h, w_deg):
    """꼭짓점(90·270도) 앞뒤 w_deg 안에서 기울기가 +k 에서 −k 로 고르게 바뀌는 세모파, 꼭짓점 높이 h. 밖은 기울기 k 의 곧은 세모파.
    (glm 이 짠 blend_tri 와 −360~360도 0.25도마다 값이 같음을 대조해 줄여 옮김)"""
    a = (a_deg + 90.0) % 360.0 - 90.0
    s = 1.0
    if a > 90.0:
        a = 180.0 - a
    if a < 0.0:
        a, s = -a, -1.0
    w = math.radians(w_deg)
    k = h / (math.pi / 2 - w / 2)
    ar = math.radians(a)
    if ar <= math.pi / 2 - w:
        return s * k * ar
    u = ar - (math.pi / 2 - w)
    return s * (k * (math.pi / 2 - w) + k * u - k * u * u / (2 * w))


def groove_y(a_deg):
    """홈 길을 정하는 요크 높이(둥근 꺾임 세모파)"""
    return blend_tri(a_deg, HG, WBL)


# ═════════════════ 홈(요크에서 본 핀의 길) ═════════════════
@lru_cache(None)
def loop_poly(n=360):
    return Polygon([(CR * math.cos(2 * math.pi * i / n), CR * math.sin(2 * math.pi * i / n) - groove_y(360.0 * i / n)) for i in range(n)])


@lru_cache(None)
def groove_hole():
    return loop_poly().buffer(WG, 32)


@lru_cache(None)
def groove_island():
    return loop_poly().buffer(-WG, 32)


# ═════════════════ 요크(원점 = 홈 고리 가운데) ═════════════════
TOP_SLOT = (G_Y[0] - AX[1] - YR - SLOT_M, G_Y[0] - AX[1] + YR + SLOT_M)          # 위 긴 구멍 가운데선(안내 기둥 중심이 갈 범위)
TOP_END = TOP_SLOT[1] + SR + TOP_WALL
FORK_TOP = (G_Y[1] - AX[1] + YR) + SLOT_M + SR                                   # 아래 갈래 홈의 막힌 끝
BOT_END = (G_Y[1] - AX[1] - YR) - FORK_MARGIN                                    # 아래 막대 끝(열린 끝)


def outer_plan():
    return LineString([(-18.4, 0.0), (18.4, 0.0)]).buffer(12.0, 32)


def slot_cut_plan():
    top = LineString([(0.0, TOP_SLOT[0]), (0.0, TOP_SLOT[1])]).buffer(SR, 32)
    fork = LineString([(0.0, BOT_END - 5.0), (0.0, FORK_TOP - SR)]).buffer(SR, 32)
    return unary_union([top, fork])


def yoke_body_plan():
    rods = unary_union([box(-ROD_W / 2, 0.0, ROD_W / 2, TOP_END), box(-ROD_WB / 2, BOT_END, ROD_WB / 2, 0.0)])
    return unary_union([outer_plan(), rods])


@lru_cache(None)
def yoke_local():
    body = yoke_body_plan()
    floor = K.prism(body.difference(slot_cut_plan()), Y0, YF)
    wall_plan = unary_union([body.difference(groove_hole()), groove_island()]).difference(slot_cut_plan())
    return floor + K.prism(wall_plan, YF - 0.01, YT)


def yoke_solid(y=0.0, dx=0.0, dd=0.0):
    return yoke_local().translate((AX[0] + dx, AX[1] + y, dd))


def yoke_print():
    return yoke_local().translate((0.0, 0.0, -Y0))


# ═════════════════ 원판 + 굴대(원점 = 축, 핀은 +x) ═════════════════
@lru_cache(None)
def disc_local():
    web = K.prism(circ(R_DISC, 128), DB, DW)
    boss = K.prism(circ(BOSS_R, 64, CR, 0.0), DW - 0.01, BT)
    shaft = K.prism(circ(SH_D / 2, 96), DW - 0.01, KB0)
    plug = K.prism(K.hex_shape(0, 0, HEX_P), KB0 - 0.01, KB0 + HEX_L)
    m = web + boss + shaft + plug
    m = m - K.prism(K.fit_hole(CR, 0.0), DB - 1.0, HB)                 # 핀 구멍: 뒷면에서 앞으로, 앞은 막힘
    return m - K.prism(K.fit_hole(0.0, 0.0), ST0, KB0 + HEX_L + 1.0)   # 멈춤 꼬치 구멍(굴대 한가운데)


def disc_solid(a_deg, dx=0.0, dy=0.0):
    return disc_local().rotate((0, 0, a_deg)).translate((AX[0] + dx, AX[1] + dy, 0.0))


def disc_print():
    return disc_local().translate((0.0, 0.0, -DB))


def pin_local():
    return _sk(CR, 0.0, PIN_TIP, HB)


def pin_solid(a_deg, dx=0.0, dy=0.0):
    return pin_local().rotate((0, 0, a_deg)).translate((AX[0] + dx, AX[1] + dy, 0.0))


# ═════════════════ 손잡이 덩어리(원점 = 축, 손잡이 구멍은 −x) ═════════════════
@lru_cache(None)
def knob_local():
    m = K.prism(circ(KR, 128), KB0, KF)
    m = m - K.prism(K.hex_shape(0, 0, HEX_S), KB0 - 1.0, KB0 + HEX_L + 0.2)
    m = m - K.prism(K.turn_hole(0.0, 0.0), KB0, KF + 1.0)               # 멈춤 꼬치가 지나는 구멍
    return m - K.prism(K.fit_hole(-HR, 0.0), HBOT, KF + 1.0)


def knob_solid(a_deg, dx=0.0, dy=0.0):
    return knob_local().rotate((0, 0, a_deg)).translate((AX[0] + dx, AX[1] + dy, 0.0))


def knob_print():
    m = knob_local().rotate((180.0, 0.0, 0.0))
    return m.translate((0.0, 0.0, -m.bounding_box()[2]))


def handle_solid(a_deg, dx=0.0, dy=0.0):
    return _sk(-HR, 0.0, HBOT, H_TIP).rotate((0, 0, a_deg)).translate((AX[0] + dx, AX[1] + dy, 0.0))


def stub_solid(dx=0.0, dy=0.0):
    return _sk(AX[0] + dx, AX[1] + dy, ST0, ST1)


def stub_ring_solid(dx=0.0, dy=0.0):
    return _ring(AX[0] + dx, AX[1] + dy, ST_RING_D0)


def handle_pos(a_deg):
    t = math.radians(a_deg)
    return (AX[0] - HR * math.cos(t), AX[1] - HR * math.sin(t))


# ═════════════════ 받침 다리(브리지) — 막대 + 굴대 받침 통 + 안내 기둥 둘 ═════════════════
def bridge_plan():
    """받침 다리 막대(앞에서 본 모양)"""
    bar = LineString([(AX[0], G_Y[1]), (AX[0], G_Y[0])]).buffer(BW / 2, 32)
    body = unary_union([bar, circ(RB, 96, *AX)] + [circ(GB_R2, 64, AX[0], y) for y in G_Y])
    holes = [circ(BORE_D / 2, 96, *AX)] + [K.fit_hole(AX[0], y) for y in G_Y]
    return body.difference(unary_union(holes))


@lru_cache(None)
def bridge_local():
    m = K.prism(bridge_plan(), BR0, BR1)
    m = m + K.prism(circ(RB, 96, *AX).difference(circ(BORE_D / 2, 96, *AX)), BH0, BR0 + 0.01)
    for y in G_Y:
        m = m + K.prism(circ(GB_R2, 64, AX[0], y).difference(K.fit_hole(AX[0], y)), GB_STEP, BR0 + 0.01)
        m = m + K.prism(circ(GB_R, 64, AX[0], y).difference(K.fit_hole(AX[0], y)), GB0, GB_STEP + 0.01)
    return m


def bridge_print():
    m = bridge_local().rotate((180.0, 0.0, 0.0))
    return m.translate((0.0, 0.0, -m.bounding_box()[2]))


PARTS = [
    dict(file="146-yoke.stl", label="요크(고리 홈이 파인 판 + 위 막대의 긴 구멍 + 아래 막대의 갈래 홈, 한 몸)", count=1, make=yoke_print,
         pose="홈 판의 뒷면(납작한 면)을 바닥에 놓아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="146-disc.stl", label="원판 + 굴대(지름 12, 끝은 육각, 한 몸)", count=1, make=disc_print,
         pose="원판 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="146-bridge.stl", label="받침 다리(막대 + 굴대 받침 통 + 안내 기둥 둘, 한 몸)", count=1, make=bridge_print,
         pose="막대 앞면을 바닥에 놓고 통과 기둥이 위로 서게 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="146-knob.stl", label="손잡이 덩어리(육각 홈 + 가운데 구멍 + 손잡이 꼬치 구멍)", count=1, make=knob_print,
         pose="앞면을 바닥에 놓고 육각 홈이 위로 오게 뽑아요(서포트 없이 뽑혀요)"),
]


# ═════════════════ 무대·꼬치·고리 ═════════════════
def guide_skewers():
    return [_sk(AX[0], y, -SK_BACK, G_FRONT) for y in G_Y]


def guide_rings():
    return [_ring(AX[0], y, G_RING_D0) for y in G_Y]


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "받침 다리": bridge_local()}
    for nm, s_, r_ in zip(("위", "아래"), guide_skewers(), guide_rings()):
        st[f"{nm} 안내 꼬치"] = s_
        st[f"{nm} 안내 고리"] = r_
    return st


# ═════════════════ 움직임(만든 요크 입체를 잘라 핀 꼬치와 밀고 당기기) ═════════════════
@lru_cache(None)
def sections():
    """요크 입체를 홈 벽 높이 가운데에서 자른 모양에서 홈 영역(고리 모양 틈)과, 핀 꼬치 입체를 같은 높이에서 잘라 잰 핀 반지름"""
    mid = (YF + YT) / 2
    polys = _slices(K.D.man_slice(yoke_local(), mid))
    pt = Point(CR, 0.0)
    rim, hole = None, None
    for p in polys:
        for r_ in p.interiors:
            q = Polygon(r_)
            if q.contains(pt):
                rim, hole = p, q
    isl = [p for p in polys if p is not rim]
    band = hole.difference(unary_union(isl))
    pr = PIN_R                                           # 핀 입체의 32각형 꼭짓점 반지름(그 안에 드는지로 재므로 입체와 같음)
    return band, pr


def _feas(pb, r, px, py):
    return pb.contains(Point(px, py).buffer(r, 16))


def _shift(pb, r, px, py, y):
    """핀이 안 들어가는 요크 높이 y 에서 가장 가까운 들어가는 높이까지 옮긴 양(부호 있음)"""
    best = None
    for sg in (1.0, -1.0):
        lo, s = 0.0, 0.01
        while s < 8.0 and not _feas(pb, r, px, py - (y + sg * s)):
            lo, s = s, s * 2
        if s >= 8.0:
            continue
        hi = s
        for _ in range(9):
            mid = (lo + hi) / 2
            if _feas(pb, r, px, py - (y + sg * mid)):
                hi = mid
            else:
                lo = mid
        if best is None or hi < abs(best):
            best = sg * hi
    if best is None:
        raise RuntimeError("핀이 홈에 못 들어감")
    return best


@lru_cache(None)
def trace(direction=1, revs=3, step=0.5, a0=None, y0=None, dx=0.0):
    """핀 각을 direction 방향으로 step 도씩 돌릴 때(요크는 핀에 밀릴 때만 움직임) (각, 요크 높이, 그 단계에서 옮겨진 양)"""
    band, r = sections()
    if dx:
        band = affinity.translate(band, dx, 0.0)
    pb = prepared.prep(band)
    a0 = PH if a0 is None else a0
    y = groove_y(a0) if y0 is None else y0
    out = []
    for k in range(int(round(360 * revs / step)) + 1):
        a = a0 + direction * step * k
        px, py = CR * math.cos(math.radians(a)), CR * math.sin(math.radians(a))
        mv = 0.0
        if not _feas(pb, r, px, py - y):
            mv = _shift(pb, r, px, py, y)
            y += mv
        out.append((a, y, mv))
    return tuple(out)


def _cycle(direction=1, revs=3, step=0.5):
    tr = trace(direction, revs, step)
    per = int(round(360.0 / step))
    return tr[per:2 * per]


def const_speed_frac(ys, aa, span=5.0, tol=0.1):
    """요크 높이 자료에서 span 도 사이 평균 빠르기가 가장 흔한 빠르기(가운데값)의 ±tol 안인 각의 몫(세모파면 거의 1, 사인이면 0.4 쯤)"""
    order = np.argsort(aa % 360.0)
    a_ = (aa % 360.0)[order]
    y_ = ys[order]
    step = float(np.median(np.diff(a_)))
    k = max(1, int(round(span / step)))
    v = np.abs((np.roll(y_, -k) - np.roll(y_, k)) / (2 * k * step))
    ref = float(np.median(v[v > 0.5 * v.max()]))
    return float(np.mean(np.abs(v - ref) <= tol * ref)), ref


def motion_stats():
    out = {}
    for d in (1, -1):
        cyc = _cycle(d)
        ys = np.array([c_[1] for c_ in cyc])
        aa = np.array([c_[0] for c_ in cyc])
        model = np.array([tri_y(a) for a in aa])
        dev = ys - model
        # 다음 바퀴와 같은지
        tr = trace(d, 3, 0.5)
        per = int(round(360.0 / 0.5))
        drift = max(abs(tr[per + j][1] - tr[2 * per + j][1]) for j in range(0, per, 20))
        cf, vref = const_speed_frac(ys, aa)
        out[d] = dict(lo=float(ys.min()), hi=float(ys.max()), dev_max=float(dev.max()), dev_min=float(dev.min()),
                      rms=float(np.sqrt(np.mean(dev ** 2))), drift=float(drift), ys=ys, aa=aa, model=model, cf=cf, vref=vref)
    return out


def sine_fit_rms(ys, aa):
    """같은 자료를 사인(진폭·위상 자유)으로 맞췄을 때 어긋남과 진폭"""
    th = np.radians(aa)
    m = np.vstack([np.sin(th), np.cos(th), np.ones_like(th)]).T
    coef, *_ = np.linalg.lstsq(m, ys, rcond=None)
    return float(np.sqrt(np.mean((m @ coef - ys) ** 2))), float(math.hypot(coef[0], coef[1]))


def idle_angles():
    """방향을 바꿀 때 헛도는 각: 앞으로 돌리다 a0 에서 거꾸로 돌려, 요크가 0.02 mm 넘게 움직일 때까지 돌린 각. a0 는 15도마다"""
    band, r = sections()
    pb = prepared.prep(band)
    fw = trace(1, 2, 0.5)
    res = []
    for a0 in range(0, 360, 15):
        k0 = int(round((a0 + 360 - PH) / 0.5)) % 720 + 720
        a_s, y_s, _ = fw[k0]
        y, n = y_s, 0
        while n < 720:
            n += 1
            a = a_s - 0.5 * n
            px, py = CR * math.cos(math.radians(a)), CR * math.sin(math.radians(a))
            if not _feas(pb, r, px, py - y):
                y += _shift(pb, r, px, py, y)
            if abs(y - y_s) > 0.02:
                break
        res.append(n * 0.5)
    return max(res), 15 * res.index(max(res)), res


# ═════════════════ 끼임(요크가 안내 기둥 둘 사이에서 비틀려 걸림 — 서랍 끼임) ═════════════════
def jam_ratio(fx, fy, xc, yc, v, mu, y1, y2, r):
    """요크(위아래로만 미끄러짐)의 가로 힘·돌림힘 균형. 요크가 점 (xc, yc) 에서 힘 (fx, fy)(수직항력 1 일 때 값)를 받고, 안내 둘(높이 y1, y2)은
    가로로만 밀며(반력 R1, R2, 닿는 곳은 기둥 옆 x = sign(R)·r) 닿는 곳마다 세로 마찰 mu·|R| 이 움직이는 쪽 v 의 반대로 걸림. 「막는 마찰 ÷ 미는 힘」(1 이상이면 안 움직임).
    (이 함수는 glm 이 짠 것을 n135 의 pin_jam_ratio 와 같은 식인지 대조해 옮김)"""
    a = np.array([[1.0, 1.0], [-v * mu * r - y1, -v * mu * r - y2]])
    b = np.array([-fx, -(xc * fy - yc * fx)])
    drive = v * fy
    best = float("inf")
    try:
        r1, r2 = np.linalg.solve(a, b)
    except np.linalg.LinAlgError:
        return best
    block = mu * (abs(r1) + abs(r2))
    return block / drive if drive > 1e-12 else best


@lru_cache(None)
def contacts(direction=1):
    """한 바퀴(둘째 바퀴) 중 요크가 핀에 밀려 움직인 단계마다 닿는 곳: 벽에서 핀 쪽 법선, 접촉 마찰 방향, 접촉점, 요크 높이, 움직인 쪽"""
    band, r = sections()
    step = 0.5
    tr = trace(direction, 3, step)
    per = int(round(360.0 / step))
    out = []
    for k in range(per, 2 * per):
        a, y, mv = tr[k]
        if abs(mv) < 1e-6:
            continue
        ar = math.radians(a)
        c_ = np.array([CR * math.cos(ar), CR * math.sin(ar) - y])
        q = nearest_points(band.boundary, Point(*c_))[0]
        un = c_ - np.array([q.x, q.y])
        if not band.contains(Point(*c_)):
            un = -un
        un = un / np.linalg.norm(un)
        pv = direction * step * math.pi / 180 * CR * np.array([-math.sin(ar), math.cos(ar)])
        t = pv - un * float(np.dot(pv, un))              # 막 움직이려는 때(요크는 아직 선 채): 벽을 따라 핀이 미끄러지는 방향
        nt = float(np.linalg.norm(t))
        t = t / nt if nt > 1e-12 else t
        out.append(dict(a=a % 360.0, y=y, v=1 if mv > 0 else -1, un=un, t=t, cp=c_ - r * un))
    return tuple(out)


def lock_scan(mu):
    """모든 접촉(핀과 홈 벽, 요크 긴 구멍·갈래 홈과 안내 기둥)이 같은 마찰 mu 일 때 한 바퀴·두 방향에서 가장 큰 「막는 마찰 ÷ 미는 힘」"""
    best, at = 0.0, None
    for d in (1, -1):
        for c_ in contacts(d):
            f = -c_["un"] + mu * c_["t"]
            y1, y2 = G_Y[0] - (AX[1] + c_["y"]), G_Y[1] - (AX[1] + c_["y"])
            q = jam_ratio(f[0], f[1], c_["cp"][0], c_["cp"][1], c_["v"], mu, y1, y2, GB_R)
            if q > best:
                best, at = q, (c_["a"], c_["v"], float(c_["cp"][0]), d)
    return best, at


def lock_mu():
    lo, hi = 0.05, 4.0
    if lock_scan(hi)[0] < 1.0:
        return hi, None
    for _ in range(14):
        mid = (lo + hi) / 2
        if lock_scan(mid)[0] >= 1.0:
            hi = mid
        else:
            lo = mid
    return hi, lock_scan(hi)[1]


# ═════════════════ 힘이 지나가는 길(막대를 붙잡고 손 10 뉴턴으로 억지로 돌릴 때) ═════════════════
T_HAND = HAND_N * HR


@lru_cache(None)
def held_events(mu, step=1.0):
    """요크를 높이 yh 에 꽉 붙잡아 둔 채(yh 를 1 mm 씩 다 바꿔 가며) 손잡이를 앞으로·거꾸로 돌릴 때, 핀이 홈 벽에 막혀 서는 모든 자리.
    막은 벽이 핀에 주는 힘(= N · (법선 + mu · 마찰 방향))의 크기 N 을 손 돌림힘 균형으로 구함"""
    band, r = sections()
    pb = prepared.prep(band)
    ev = []
    n = int(360 / step)
    for yh in np.arange(-13.5, 13.51, 1.0):
        fe = []
        for k in range(n):
            a = k * step
            fe.append(_feas(pb, r, CR * math.cos(math.radians(a)), CR * math.sin(math.radians(a)) - yh))
        for d in (1, -1):
            for k in range(n):
                k1 = (k + d) % n
                if not (fe[k] and not fe[k1]):
                    continue
                lo, hi = k * step, k * step + d * step      # 마지막으로 들어간 각 ~ 처음 못 들어가는 각
                for _ in range(8):
                    mid = (lo + hi) / 2
                    if _feas(pb, r, CR * math.cos(math.radians(mid)), CR * math.sin(math.radians(mid)) - yh):
                        lo = mid
                    else:
                        hi = mid
                ar = math.radians(lo)
                c_ = np.array([CR * math.cos(ar), CR * math.sin(ar) - yh])
                q = nearest_points(band.boundary, Point(*c_))[0]
                un = c_ - np.array([q.x, q.y])
                if not band.contains(Point(*c_)):
                    un = -un
                nu = float(np.linalg.norm(un))
                if nu < 1e-9:
                    continue
                un = un / nu
                vel = d * np.array([-math.sin(ar), math.cos(ar)])
                t = -(vel - un * float(np.dot(vel, un)))
                nt = float(np.linalg.norm(t))
                t = t / nt if nt > 1e-12 else t
                f = un + mu * t                                   # 벽이 핀에 주는 힘(N 당)
                p = np.array([CR * math.cos(ar), CR * math.sin(ar)])
                tq = float(p[0] * f[1] - p[1] * f[0])
                if d * tq >= 0:
                    continue
                nn = T_HAND / abs(tq)
                ev.append(dict(a=lo % 360.0, yh=float(yh), d=d, N=nn, f=f * nn, un=un, cp=c_ - r * un))
    return tuple(ev)


# ═════════════════ 검사 보조 ═════════════════
E_BAMBOO, E_PLA = 15000.0, 2000.0
SK_LIMIT = 35.0
D_F = H_TIP - FINGER_LEN / 2                  # 손가락이 꼬치를 미는 자리(꼬치 끝 15 mm 의 가운데)
D_P = (YF + YT) / 2                           # 핀이 홈 벽에 닿는 높이
D_Y = (Y0 + YT) / 2                           # 요크가 안내 기둥을 미는 높이
W_SK = math.pi * K.SKEWER_D ** 3 / 32.0


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _modulus(g):
    """평면 모양 g 의 단면계수(가장 불리한 방향, 15도마다)"""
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
    worst, at, prev, z = 0.0, 0.0, None, dz / 2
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
                if 2 * lo + 2 * tol > worst:
                    worst, at = 2 * lo + 2 * tol, z
        prev = sl
        z += dz
    return worst, at


def _tilt(m, cx, cy, cd, ax_deg, th_deg):
    t = m.translate((-cx, -cy, -cd)).rotate((0, 0, -ax_deg)).rotate((th_deg, 0, 0)).rotate((0, 0, ax_deg))
    return t.translate((cx, cy, cd))


def pose_list(n=24):
    """한 바퀴 n 자세: (핀 각, 요크 높이) — 만든 입체로 민 실제 요크 높이"""
    tr = trace(1, 3, 0.5)
    per = int(round(360.0 / 0.5))
    return [(tr[per + int(round(k * per / n))][0], tr[per + int(round(k * per / n))][1]) for k in range(n)]


def _min_thick(g, hi=8.0):
    """평면 모양에서 가장 얇은 곳의 두께(그보다 얇은 넓이가 0.05 제곱 mm 아래가 되는 가장 큰 두께, 이분법)"""
    lo = 0.0
    for _ in range(12):
        mid = (lo + hi) / 2
        if K.D.thin_area(g, mid) < 0.05:
            lo = mid
        else:
            hi = mid
    return lo


def wall_thickness():
    """홈 벽의 가장 얇은 곳: 섬(안쪽 벽)과 테(바깥 벽 = 판 가장자리에서 홈까지)"""
    return _min_thick(groove_island()), K.min_wall(outer_plan().difference(groove_hole()))


def _tube_w(do, di):
    return math.pi * (do ** 4 - di ** 4) / (32.0 * do)


def _yoke_reac(f, cp, yh):
    """요크가 점 cp(요크 원점 기준)에서 가로·세로 힘 f 를 받고 세로는 손이 붙잡을 때 두 안내 기둥이 주는 가로 반력"""
    y1, y2 = G_Y[0] - (AX[1] + yh), G_Y[1] - (AX[1] + yh)
    a_m = np.array([[1.0, 1.0], [-y1, -y2]])
    b_m = np.array([-f[0], -(cp[0] * f[1] - cp[1] * f[0])])
    return np.linalg.solve(a_m, b_m)


def post_moments(fh, fp):
    """안내 꼬치 뿌리(뒤판 앞면)의 굽힘 모멘트(뉴턴밀리미터). 도는 덩어리(원판·굴대·손잡이)가 받는 힘: 손 fh(깊이 D_F), 핀 fp(깊이 D_P).
    이 둘을 받침 다리가 받아 안내 기둥 둘로 꼬치에 넘긴다. 뿌리에서 잰 전체 모멘트 m = D_F·fh + D_P·fp 는 길과 상관없이 정해짐.
    · 반씩(eq): 받침 다리는 굳은 한 덩어리라 두 기둥이 같은 각으로 기울어 모멘트를 반씩 받음(기둥과 꼬치 틈이 같음).
    · 한쪽(one): 구멍 자리 오차로 가로 힘 전체가 한 꼬치에만 걸리고(받침 다리 힘이 들어오는 높이 = 기둥 뒤 끝 GB0) 나머지 모멘트만 반씩.
    요크가 받는 핀 힘은 요크를 잡은 손이 받는다고 보고 빼지 않음(더 나쁜 쪽)"""
    fb = fh + fp
    m = D_F * fh + D_P * fp
    eq = 0.5 * float(np.linalg.norm(m))
    one = float(np.linalg.norm(0.5 * (m - GB0 * fb) + GB0 * fb))
    return eq, one, m, fb


def held_stress():
    """요크를 꽉 잡고 손 10 N 으로 앞으로·거꾸로 억지로 돌릴 때(마찰 0.3·0.5, 모든 붙잡는 높이, 핀이 벽에 막히는 모든 자리) 힘이 지나가는 길의 가장 큰 응력.
    + 손이 손잡이를 가로로 아무 쪽으로나 10 N 미는 것(돌림 없음, 핀 힘 없음), 손이 요크 막대 끝을 옆으로 10 N 미는 것."""
    isl, rim = wall_thickness()
    b_w = 2 * PIN_R + 2 * (D_P - YF)
    ann = math.pi * (BOSS_R * 2) ** 3 / 32.0 * (1 - (K.FIT_D / (BOSS_R * 2)) ** 4)
    w_shaft = _tube_w(SH_D, K.FIT_D)
    w_hex = _modulus(K.hex_shape(0, 0, HEX_P).difference(K.fit_hole(0.0, 0.0)))
    w_bar_in = BR_T * BW ** 2 / 6.0
    w_bar_out = BW * BR_T ** 2 / 6.0
    w_gb = _tube_w(2 * GB_R, K.FIT_D)
    w_cb = _tube_w(2 * RB, BORE_D)
    t_y = YT - Y0
    side_t = ROD_W / 2 - SR
    prong_t = ROD_WB / 2 - SR
    l_top = (TOP_SLOT[1] - TOP_SLOT[0]) + 2 * SR
    span = G_Y[0] - G_Y[1]
    keys = ("pin", "wall", "boss", "shaft", "plug", "handle", "bar", "post", "post_eq", "gboss", "cboss", "topwall", "prong", "bore", "rb", "n")
    best = {k: (0.0, None) for k in keys}

    def put(c, tag):
        for k, v in c.items():
            if v > best[k][0]:
                best[k] = (v, tag)

    def common(fh, fp, tag):
        eq, one, m, fb = post_moments(fh, fp)
        m_bar = m - 0.5 * (BR0 + BR1) * fb                      # 받침 다리 막대 높이에서 잰 모멘트
        m_cb = m - BR0 * fb                                     # 가운데 통 뿌리(막대 뒷면)에서
        put({"post": one / W_SK, "post_eq": eq / W_SK,
             "gboss": 0.5 * float(np.linalg.norm(m - GB_STEP * fb)) / w_gb,
             "bar": float(np.linalg.norm(fb)) * span / 4.0 / w_bar_in + 0.5 * float(np.linalg.norm(m_bar)) / w_bar_out,
             "cboss": float(np.linalg.norm(m_cb)) / w_cb,
             "shaft": max(float(np.linalg.norm(fh)) * (D_F - BR1), float(np.linalg.norm(fp)) * (BH0 - D_P)) / w_shaft,
             "plug": float(np.linalg.norm(fh)) * (D_F - KB0) / w_hex,
             "handle": float(np.linalg.norm(fh)) * (D_F - KF) / W_SK,
             "bore": float(np.linalg.norm(fb)) / (SH_D * (BR1 - BH0)),
             "rb": float(np.linalg.norm(fb))}, tag)

    for mu in MU_LIST:
        for e in held_events(mu):
            fp = e["f"]
            fpm = float(np.linalg.norm(fp))
            ar = math.radians(e["a"])
            fh = e["d"] * HAND_N * np.array([math.sin(ar), -math.cos(ar)])
            on_isl = groove_island().boundary.distance(Point(*e["cp"])) < 0.2
            t_w = isl if on_isl else rim
            r1, r2 = _yoke_reac(-fp, e["cp"], e["yh"])
            r_far = fpm * (DB - D_P) / (HB - DB)
            tag = (mu, e["a"], e["yh"], e["d"])
            put({"pin": 32.0 * fpm * (DB - D_P) / (math.pi * K.SKEWER_D ** 3),
                 "wall": 6.0 * fpm * (D_P - YF) / (b_w * t_w ** 2),
                 "boss": r_far * (BT - DW) / ann,
                 "topwall": abs(r1) * l_top / 8.0 / (t_y * side_t ** 2 / 6.0),
                 "prong": abs(r2) * (FORK_TOP - (G_Y[1] - AX[1] - YR)) / (t_y * prong_t ** 2 / 6.0),
                 "n": e["N"]}, tag)
            common(fh, fp, tag)
    # 손잡이를 아무 쪽으로나 가로로 미는 손(돌리지 않음)
    for k in range(16):
        t = 2 * math.pi * k / 16
        common(HAND_N * np.array([math.cos(t), math.sin(t)]), np.zeros(2), ("손잡이 가로", round(math.degrees(t))))
    # 요크 막대 끝(위·아래)을 옆으로 미는 손: 두 안내 기둥 반력
    for yt_ in (TOP_END, BOT_END):
        for yh in (-AH, AH):
            r1, r2 = _yoke_reac(np.array([HAND_N, 0.0]), (0.0, yt_), yh)
            put({"topwall": abs(r1) * l_top / 8.0 / (t_y * side_t ** 2 / 6.0),
                 "prong": abs(r2) * (FORK_TOP - (G_Y[1] - AX[1] - YR)) / (t_y * prong_t ** 2 / 6.0),
                 "post": max(abs(r1), abs(r2)) * D_Y / W_SK}, ("요크 끝 옆", yt_))
    return best, dict(isl=isl, rim=rim, w_shaft=w_shaft, w_hex=w_hex)


def _dist(a, b, search=40.0):
    return float(a.min_gap(b, search))


def _dyn(a, y):
    return {"요크": yoke_solid(y), "원판": disc_solid(a), "핀 꼬치": pin_solid(a), "손잡이 덩어리": knob_solid(a), "손잡이 꼬치": handle_solid(a),
            "멈춤 꼬치": stub_solid(), "멈춤 고리": stub_ring_solid()}


@lru_cache(None)
def _static_all():
    st = dict(statics())
    return st


ROT_FIXED = ({"원판", "핀 꼬치"}, {"손잡이 덩어리", "손잡이 꼬치"}, {"원판", "손잡이 덩어리"}, {"원판", "멈춤 꼬치"}, {"멈춤 꼬치", "멈춤 고리"})


def y_play(a, y0, ex, ey):
    """핀이 요크에 대해 (ex, ey) 만큼 어긋난 자리(요크가 옆으로 놀거나 원판이 굴대 위에서 놂)에서 요크가 핀에 밀려 가는 높이.
    홈 끝 가까이에서는 그만큼 어긋날 수 없으므로(벽이 막음) 갈 수 있는 가장 큰 어긋남(1, 0.75, 0.5, 0.25, 0 배)으로 줄여서 잼. (높이, 쓴 배수)"""
    band, r = sections()
    pb = prepared.prep(band)
    for f_ in (1.0, 0.75, 0.5, 0.25, 0.0):
        px, py = CR * math.cos(math.radians(a)) + f_ * ex, CR * math.sin(math.radians(a)) + f_ * ey
        if _feas(pb, r, px, py - y0):
            return y0, f_
        try:
            return y0 + _shift(pb, r, px, py, y0), f_
        except RuntimeError:
            continue
    return y0, 0.0


def overlap_scan(poses, plays):
    """움직이는 부품 둘씩, 움직이는 것과 고정된 것 쌍마다 겹친 부피(세제곱 mm) 가장 큰 것. plays = (요크 옆 놀음, 요크 앞뒤 놀음, 원판 가로 놀음, 원판 세로 놀음)"""
    st = _static_all()
    worst, where, npair = 0.0, "", 0
    for a, y in poses:
        for ydx, ydd, ddx, ddy in plays:
            yy = y_play(a, y, ddx - ydx, ddy)[0] if (ydx or ddx or ddy) else y
            d = {"요크": yoke_solid(yy, ydx, ydd), "원판": disc_solid(a, ddx, ddy), "핀 꼬치": pin_solid(a, ddx, ddy),
                 "손잡이 덩어리": knob_solid(a, ddx, ddy), "손잡이 꼬치": handle_solid(a, ddx, ddy),
                 "멈춤 꼬치": stub_solid(ddx, ddy), "멈춤 고리": stub_ring_solid(ddx, ddy)}
            names = list(d)
            for i, n1 in enumerate(names):
                for n2 in names[i + 1:]:
                    if {n1, n2} in ROT_FIXED:
                        continue
                    v = _vol(d[n1], d[n2])
                    npair += 1
                    if v > worst:
                        worst, where = v, f"{n1}와 {n2}({a:.0f}도)"
                for n2, m2 in st.items():
                    v = _vol(d[n1], m2)
                    npair += 1
                    if v > worst:
                        worst, where = v, f"{n1}와 {n2}({a:.0f}도)"
    return worst, where, npair


HEX_PLAY = 30.0 - math.degrees(math.acos((HEX_S / 2) / (HEX_P / 2 / math.cos(math.radians(30)))))   # 육각 돌기가 홈 속에서 한쪽으로 도는 각


def _check_rows_a(rows):
    ms = motion_stats()
    m1 = ms[1]
    band, r = sections()
    # 1 자리
    pts = [AX] + [K.hole(h) for h in G_H]
    names = [K.name_of(*p) for p in pts]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위(원판 축 K8, 위·아래 안내 꼬치 K12·K4, 모두 한 세로줄). 원판 축은 원판과 한 몸인 굴대가 받침 다리 가운데 통에서 돌아 뒤판 구멍이 필요 없음",
                      all(names) and names[0] == "K8" and all(abs(K.hole(h)[0] - AX[0]) < 1e-9 for h in G_H),
                      f"{', '.join(str(n) for n in names)} (축 높이 모델 {M_AX[1]:g} → {AX[1]:g}, 안내 높이 모델 {M_GUIDE_Y[0]:g}·{M_GUIDE_Y[1]:g} → {G_Y[0]:g}·{G_Y[1]:g})"))
    # 2 원본 치수와 홈(만든 입체를 잘라 잼)
    clr_min, clr_max, worst_in = 9e9, 0.0, 0.0
    for k in range(0, 360, 5):
        a = math.radians(k)
        pc = Point(CR * math.cos(a), CR * math.sin(a) - groove_y(k))
        c_ = band.boundary.distance(pc) - r
        clr_min = min(clr_min, c_)
        clr_max = max(clr_max, c_)
        worst_in = max(worst_in, 0.0 if band.contains(pc.buffer(r, 16)) else 1.0)
    cx = [p[0] for p in loop_poly().exterior.coords]
    cy = [p[1] for p in loop_poly().exterior.coords]
    ok2 = abs(max(cx) - CR) < 0.05 and abs(CR - 0.342 * 50) < 1e-9 and abs(AH - 0.75 * CR) < 1e-9 and worst_in == 0.0 and clr_min >= CLR - 0.03
    rows.append(K.row("원본과 같은 홈: 원판 핀이 도는 반지름 17.1(= 0.342 × 50), 홈 길 = 요크에서 본 핀의 길(키트 식 세모파, 꼭짓점 앞뒤 "
                      f"{WBL:g}도만 둥근 꺾임). 만든 요크 입체를 홈 벽 높이에서 잘라, 핀 꼬치가 모든 각(5도마다)에서 이론 자리에 들어가고 벽까지 틈이 한쪽 {CLR:g} mm(허용 0.03) 이상",
                      ok2, f"홈 길의 가로 폭 {2 * max(cx):.1f}(= 2 × 크랭크 {CR:.1f}), 세로 {min(cy):.1f}~{max(cy):.1f}, 핀 반지름 {r:.2f}(꼬치 {K.SKEWER_D:g}), "
                      f"벽까지 틈 {clr_min:.2f}~{clr_max:.2f} mm, 홈 반폭 {WG:.2f}, 홈 반높이 {HG:g}(모델 반행정 {AH:.2f})"))
    # 3 막대 높이 곡선(만든 입체로 민 값 대 모델)
    st_meas = m1["hi"] - m1["lo"]
    st_model = 2 * AH
    aa = m1["aa"]
    sine_ref = const_speed_frac(AH * np.sin(np.radians(aa)), aa)[0]
    tri_ref = const_speed_frac(m1["model"], aa)[0]
    rms_s, amp_s = sine_fit_rms(m1["ys"], aa)
    cf = min(ms[1]["cf"], ms[-1]["cf"])
    v_model = 2 * AH / 180.0
    rows.append(K.row("요크 막대 높이를 만든 입체로 잼(핀을 0.5도마다 돌려 요크가 핀에 밀릴 때만 따라가게 함, 앞으로·거꾸로, 세 바퀴째까지 같음): 오간 거리가 모델 행정과 0.3 mm 안, "
                      "일정한 빠르기로 움직이는 각의 몫(5도 사이 평균 빠르기가 가장 흔한 빠르기의 ±10 퍼센트 안)이 절반 이상이고 같은 행정의 사인의 두 배 이상. "
                      f"설계한 홈 길대로라면 몫은 {(360 - 4 * WBL) / 360:.2f}(꼭짓점 앞뒤 {WBL:g}도씩은 일부러 바꾸는 곳)이고, 핀이 맨 왼쪽·맨 오른쪽을 지날 때 홈이 거의 세로라 틈만큼 요크가 잠깐 멈췄다 따라감",
                      abs(st_meas - st_model) < 0.3 and cf >= 0.5 and cf >= 2 * sine_ref and abs(ms[-1]["hi"] - m1["hi"]) < 0.05 and max(m1["drift"], ms[-1]["drift"]) < 0.01,
                      f"오간 거리 {st_meas:.2f} mm(모델 {st_model:.2f}), 일정한 빠르기 몫 {cf:.2f}(뾰족한 세모파 {tri_ref:.2f}, 사인 {sine_ref:.2f}), 그 빠르기 1도에 {m1['vref']:.3f} mm(모델 세모파 {v_model:.3f} — "
                      f"꼭짓점에서 둥글게 도는 데 쓴 각만큼 빠름), 모델 세모파와 어긋남 제곱평균 {m1['rms']:.2f}·가장 큼 {max(m1['dev_max'], -m1['dev_min']):.2f}, "
                      f"사인으로 맞추면 제곱평균 {rms_s:.2f}(진폭 {amp_s:.1f}), 바퀴마다 어긋남 {max(m1['drift'], ms[-1]['drift']):.4f} mm"))
    # 4 방향을 바꿀 때 헛도는 각
    ia, ia_at, res = idle_angles()
    pk = max(res[6], res[18])
    rows.append(K.row(f"방향을 바꿀 때 헛도는 각을 재서 글에 넣음(핀–홈 틈 한쪽 {CLR:g} mm): 앞으로 돌리다 15도마다 자리에서 거꾸로 돌려 요크가 0.02 mm 넘게 움직일 때까지 돈 각. "
                      "꼭짓점(맨 위·맨 아래)에서 바꿀 때는 따로",
                      0.0 < ia < 40.0, f"가장 큰 헛도는 각 {ia:.1f}도(핀 {ia_at}도 — 홈이 거의 세로로 서 있는 곳이라 작은 틈에도 많이 헛돎), 꼭짓점에서 {pk:.1f}도. "
                      f"손잡이 덩어리의 육각 틈으로 {2 * HEX_PLAY:.1f}도가 더 있음"))
    return ms


def _poses(ms, n=24):
    m1 = ms[1]
    aa, ys = m1["aa"], m1["ys"]
    k = len(aa) // n
    return [(float(aa[i * k] % 360.0), float(ys[i * k])) for i in range(n)]


def unit_solid(a):
    """원판과 함께 도는 것(원판·굴대·손잡이 덩어리·손잡이 꼬치·멈춤 꼬치·고리). 핀은 홈 벽에 닿아 요크를 미는 것이 제 일이라 뺌(기울면 요크가 따라 움직임)"""
    return disc_solid(a) + knob_solid(a) + handle_solid(a) + stub_solid() + stub_ring_solid()


def tilt_first_contact(moving, others, cx, cy, cd, max_deg, axes_deg=(0, 45, 90, 135), tol=0.01, iters=10):
    """도는 덩어리를 (cx, cy, cd) 를 지나는 가로 평면 속 축(axes_deg) 둘레로 양쪽으로 기울여, 고정 부품 어느 것과도 tol 넘게 안 겹치는 가장 큰 각(이분법).
    (glm 이 짠 tilt_first_contact 에서 입력 검사를 덜어 내고 옮김) 돌려줌: [(축, 방향, 자유각, 처음 닿는 부품)]"""
    out = []
    for ax_ in axes_deg:
        for sg in (1, -1):
            ov = lambda th: [(nm, _vol(_tilt(moving, cx, cy, cd, ax_, sg * th), o)) for nm, o in others]
            hit = ov(max_deg)
            if sum(v for _, v in hit) <= tol:
                out.append((ax_, sg, max_deg, None))
                continue
            lo, hi = 0.0, max_deg
            for _ in range(iters):
                mid = (lo + hi) / 2
                o_ = ov(mid)
                if sum(v for _, v in o_) <= tol:
                    lo = mid
                else:
                    hi, hit = mid, o_
            out.append((ax_, sg, lo, max(hit, key=lambda kv: kv[1])[0]))
    return out


def _check_rows_b(rows, ms):
    poses = _poses(ms)
    pn = lambda s: f"{s}쌍"
    w1, wh1, n1 = overlap_scan(poses, [(0.0, 0.0, 0.0, 0.0)])
    rows.append(K.row("부품끼리 겹침 0: 요크·원판+굴대·핀 꼬치·손잡이 덩어리·손잡이 꼬치·멈춤 꼬치·고리(움직임)와 받침 다리·안내 꼬치·고리·뒤판·바닥판(고정), 쌍마다 따로. 한 바퀴 24자세, 요크 높이는 만든 입체로 민 값",
                      w1 < 0.01, f"{pn(n1)} 재어 가장 큰 겹침 {w1:.4f} 세제곱 mm {wh1}".rstrip()))
    px_ = SR - GB_R
    bq = (BORE_D - SH_D) / 2
    q2_ = bq / math.sqrt(2)
    offs = [(bq, 0.0), (-bq, 0.0), (0.0, bq), (0.0, -bq), (q2_, q2_), (q2_, -q2_), (-q2_, q2_), (-q2_, -q2_)]
    plays = [(ydx, ydd, ox, oy) for ydx in (px_, -px_) for ydd in (0.25, -0.25) for ox, oy in offs]
    w2, wh2, n2 = overlap_scan(poses[::4], plays)
    rows.append(K.row(f"놀음이 있어도 걸리지 않음: 요크가 안내 기둥 둘레에서 옆으로 한쪽 {px_:g}·앞뒤로 0.25, 원판·굴대 세트가 받침 다리 구멍 안에서 한쪽 {bq:g} mm(어느 쪽으로든) 어긋난 모든 짝(6자세 × 32가지, 요크는 핀에 밀려 가는 자리)",
                      w2 < 0.01, f"{pn(n2)} 재어 가장 큰 겹침 {w2:.4f} 세제곱 mm {wh2}".rstrip()))
    # 요크가 두 안내 기둥 사이에서 틀어지는 각
    geo = math.degrees(math.atan(2 * px_ / (G_Y[0] - G_Y[1])))
    obst = guide_skewers() + [bridge_local()]
    mid = (G_Y[0] + G_Y[1]) / 2
    lim = 9e9
    for a, y in poses[::6]:
        ym0 = yoke_solid(y)
        lo_, hi_ = 0.0, 1.5
        for _ in range(12):
            m_ = (lo_ + hi_) / 2
            hit = False
            for sg in (1, -1):
                ym = ym0.translate((-AX[0], -mid, 0.0)).rotate((0, 0, sg * m_)).translate((AX[0], mid, 0.0))
                if max(_vol(ym, o) for o in obst) > 0.01:
                    hit = True
            if hit:
                hi_ = m_
            else:
                lo_ = m_
        lim = min(lim, lo_)
    rows.append(K.row("요크가 두 안내 기둥 사이에서 틀어져도 걸리지 않을 각이 틈에서 나오는 값에 가까움(틀어진 요크가 받침 다리·안내 꼬치에 처음 닿는 각을 이분법으로 찾음, 4자세, 두 방향)",
                      lim >= 0.9 * geo, f"처음 닿는 각 {lim:.2f}도(틈 {px_:g} mm 와 두 기둥 사이 {G_Y[0] - G_Y[1]:g} mm 에서 나온 값 {geo:.2f}도). 이 각 안에서 핀은 홈 틈과 요크 옆 놀음 안에서 움직임(위 놀음 짝에 포함)"))
    # 원판이 굴대 받침 통 속에서 기울 때(통의 틈 ÷ 받침 길이 + 받침 다리가 안내 꼬치 위에서 기우는 각)
    l_b = BR1 - BH0
    t_b = math.degrees((BORE_D - SH_D) / l_b)
    t_g = math.degrees((K.FIT_D - K.SKEWER_D) / (BR1 - GB0))
    t_max = t_b + t_g
    piv = (BH0 + BR1) / 2
    worst_free, hit_rep, br_first = 9e9, "", 9e9
    st = _static_all()
    for a, y in poses[::6]:
        un = unit_solid(a)
        oth = [("요크", yoke_solid(y))] + [(k_, v_) for k_, v_ in st.items() if k_ not in ("받침 다리", "뒤판", "바닥판")]
        for ax_, sg, fr, nm in tilt_first_contact(un, oth, AX[0], AX[1], piv, t_max):
            if fr < worst_free:
                worst_free, hit_rep = fr, f"{nm}(축 {ax_}도)"
        br = tilt_first_contact(un, [("받침 다리", st["받침 다리"])], AX[0], AX[1], piv, t_max, axes_deg=(0, 90))
        br_first = min(br_first, min(x[2] for x in br))
    rows.append(K.row(f"원판 덩어리가 기울어도 요크·고리·꼬치에 안 닿음: 굴대가 받침 통 속에서 틈 {BORE_D - SH_D:.1f} mm ÷ 받침 길이 {l_b:.1f} mm({t_b:.2f}도)에 받침 다리가 꼬치 위에서 기우는 "
                      f"{t_g:.2f}도를 더한 {t_max:.2f}도까지, 4자세, 가로 평면 속 네 축 양쪽으로 기울여 봄",
                      worst_free >= t_max - 1e-6,
                      f"{'모든 쪽에서 닿지 않음' if worst_free >= t_max - 1e-6 else '처음 닿음: ' + hit_rep + f' {worst_free:.2f}도'}. "
                      f"원판 앞면·손잡이 덩어리 뒷면이 받침 다리에 먼저 닿는 각 {br_first:.2f}도(요크 앞면과 원판 사이 {GAP:g} mm)"))
    return poses


def _check_rows_c(rows, ms, poses):
    lk, lk_at = lock_mu()
    sc = {mu: lock_scan(mu)[0] for mu in (0.3, 0.5, 0.77)}
    rows.append(K.row("안 잠김(서랍 끼임 포함): 핀–홈 벽, 요크 긴 구멍·갈래 홈–안내 기둥 모든 접촉이 같은 마찰일 때 요크가 잠기기 시작하는 마찰 계수가 0.77(= 0.5 의 1.4배 × 1.1) 이상. "
                      "요크가 움직이는 모든 각 0.5도마다, 앞으로·거꾸로 돌릴 때, 홈이 핀을 미는 힘(법선 + 마찰)과 두 안내 기둥(80 mm 떨어져 있음)의 반력·세로 마찰을 힘·돌림힘 균형으로 풂",
                      lk >= 0.77 and all(v < 1.0 for v in sc.values()),
                      f"잠기기 시작하는 마찰 계수 {lk:.2f}(핀 {lk_at[0]:.0f}도, 접점이 가운데에서 옆으로 {abs(lk_at[2]):.1f} mm — 꼭짓점 둥근 꺾임이 시작되는 곳). "
                      f"막는 마찰 ÷ 미는 힘: 0.3 이면 {sc[0.3]:.2f}, 0.5 이면 {sc[0.5]:.2f}, 0.77 이면 {sc[0.77]:.2f}(1 이상이면 잠김). 요크 무게는 셈에 안 넣음"))
    return lk, lk_at


def _check_rows_d(rows, ms, poses):
    m1 = ms[1]
    ys = m1["ys"]
    ylo, yhi = float(min(ys.min(), ms[-1]["ys"].min())), float(max(ys.max(), ms[-1]["ys"].max()))
    # 6 요크 범위
    r_top_lo = G_Y[0] - AX[1] - yhi
    r_top_hi = G_Y[0] - AX[1] - ylo
    r_bot_lo = G_Y[1] - AX[1] - yhi
    r_bot_hi = G_Y[1] - AX[1] - ylo
    mg_top = min(r_top_lo - TOP_SLOT[0], TOP_SLOT[1] - r_top_hi)
    mg_fork = min(FORK_TOP - SR - r_bot_hi, r_bot_lo - BOT_END - 1.0)
    low = AX[1] + BOT_END + ylo
    high = AX[1] + yhi + TOP_END
    ok6 = mg_top >= 0.3 and mg_fork >= 0.3 and low - K.BASE_TOP >= 13.2 and high <= K.BOARD_Y[1] - 2.0
    rows.append(K.row("요크 움직임 범위: 안내 기둥이 위 긴 구멍 끝에 안 닿고 아래 갈래 안에 늘 있음, 요크 맨 아래 끝은 바닥판 위 13.2 mm 이상(손가락이 끼일 틈이 안 생김), 맨 위 끝은 뒤판 안",
                      ok6, f"긴 구멍 끝까지 남는 거리 {mg_top:.2f}, 갈래 끝까지 {mg_fork:.2f} mm, 맨 아래 끝이 바닥판 위 {low - K.BASE_TOP:.1f} mm, 맨 위 끝 높이 {high:.0f}(뒤판 위쪽 {K.BOARD_Y[1]:g})"))
    # 7 손잡이와 손가락
    st = _static_all()
    hg = hf = 9e9
    tip = H_TIP
    for a, y in poses[::2]:
        hx, hy = handle_pos(a)
        finger = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((hx, hy, tip - FINGER_LEN))
        free = _sk(hx, hy, KF, tip)
        for nm, o in [("요크", yoke_solid(y))] + list(st.items()):
            hg = min(hg, _dist(finger, o))
            hf = min(hf, _dist(free, o))
    hb = min(handle_pos(a)[1] for a, _ in poses) - K.BASE_TOP
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍 깊이 8 mm 이상(막힌 끝 2 mm 이상), 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 요크·받침 다리·고리·꼬치·뒤판·바닥판에서 13.2 mm 이상(12자세)",
                      HR >= 18.0 and H_DEPTH >= 8.0 and (HBOT - KB0) >= 2.0 and tip <= 60.0 and hg >= 13.2 and hf >= 3.0 and hb >= 12.0,
                      f"구멍이 축에서 {HR:g} mm, 깊이 {H_DEPTH:g}(막힌 끝 {HBOT - KB0:.1f}), 꼬치 끝 뒤판에서 {tip:g} mm, 손가락 원기둥은 가장 가까운 부품에서 {hg:.1f} mm, "
                      f"나온 꼬치 전체는 {hf:.1f} mm, 바닥판 위 {hb:.0f} mm. 멈춤 꼬치·고리는 손잡이와 함께 돌아서 손가락과 사이가 변하지 않음"))
    # 7-2 닫히는 틈
    moving = {"원판": lambda a, y: disc_solid(a), "손잡이 덩어리": lambda a, y: knob_solid(a)}
    rep = []
    bad = False
    for nm, m_ in list(st.items()) + [("원판", None), ("손잡이 덩어리", None)]:
        ds = []
        for a, y in poses[::2]:
            o = moving[nm](a, y) if m_ is None else m_
            ds.append(_dist(yoke_solid(y), o, 40.0))
        lo_, hi_ = min(ds), max(ds)
        varies = hi_ - lo_ > 0.3
        pinch = varies and 2.0 <= lo_ < 13.2
        bad = bad or pinch
        if varies or lo_ < 2.0:
            rep.append(f"{nm} {lo_:.1f}~{hi_:.1f}")
    rows.append(K.row("손가락이 끼일 닫히는 틈이 없음: 요크와 다른 부품 사이 거리가 한 바퀴에 변하면(닫히는 틈) 2 mm 보다 좁거나 13.2 mm 이상이어야 함(12자세)",
                      not bad, "변하거나 좁은 짝: " + (", ".join(rep) if rep else "없음") + f" (mm). 요크와 원판 사이는 늘 {GAP:g} mm 로 일정(납작한 판 둘이 앞뒤로 겹침)"))


def _check_rows_e(rows, ms, poses, lk):
    b, info = held_stress()
    lim_s, lim_f, lim_b = 10.0 / 1.1, 15.0 / 1.1, SK_LIMIT / 1.1
    spec = [("pin", "핀 꼬치", lim_b), ("wall", "홈 벽(세워 뽑음)", lim_s), ("boss", "핀 돋을 뿌리(세워 뽑음)", lim_s), ("shaft", "굴대(세워 뽑음)", lim_s),
            ("plug", "육각 끝(세워 뽑음)", lim_s), ("handle", "손잡이 꼬치", lim_b), ("bar", "받침 다리 막대(눕혀 뽑음)", lim_f),
            ("cboss", "굴대 받침 통 뿌리(세워 뽑음)", lim_s), ("gboss", "안내 기둥(세워 뽑음)", lim_s), ("post", "안내 꼬치 뿌리(한 꼬치에 가로 힘이 다 걸릴 때)", lim_b),
            ("topwall", "위 긴 구멍 옆벽", lim_f), ("prong", "아래 갈래 한 가지", lim_f), ("bore", "받침 통 구멍 누름", lim_f)]
    ok = all(b[k][0] < lim for k, _, lim in spec)
    nmax = b["n"]
    rows.append(K.row(f"손 10 뉴턴(1 킬로그램짜리 물건 무게쯤)으로 요크 막대를 꽉 잡아 둔 채 억지로 돌려도(앞으로·거꾸로, 잡는 높이 1 mm 씩 전부, 핀이 벽에 막히는 모든 자리, 마찰 0.3·0.5), "
                      "손잡이를 아무 쪽으로나 10 뉴턴 밀어도, 요크 막대 끝을 옆으로 10 뉴턴 밀어도 힘이 지나가는 길 전체가 버팀: 세워 뽑은 부품은 10, 눕혀 뽑은 부품은 15, 대나무 꼬치는 "
                      f"{SK_LIMIT:g} 을 1.1 로 나눈 값 미만. 안내 꼬치는 뿌리(뒤판 앞면)에서 잰 전체 모멘트를 받침 다리가 같은 각으로 기울며 둘이 반씩 받고, 가로 힘은 구멍 자리 오차로 한 꼬치에만 걸린다고 봄. "
                      "요크가 받는 핀 힘은 요크를 잡은 손이 받는다고 보고 빼지 않음",
                      ok,
                      f"핀이 홈 벽을 미는 힘 가장 커서 {nmax[0]:.0f} 뉴턴(손 돌림힘 {T_HAND:g} 뉴턴밀리미터, 마찰 {nmax[1][0]:g}, 핀 {nmax[1][1]:.0f}도, 잡은 높이 {nmax[1][2]:+.1f} mm). 받침 다리가 굴대에 주는 가로 힘 {b['rb'][0]:.0f} 뉴턴. "
                      + ", ".join(f"{nm} {b[k][0]:.1f}(한도 {lim:.1f})" for k, nm, lim in spec)
                      + f" — 모두 1 제곱밀리미터당 뉴턴. 안내 꼬치를 반씩 나누면 {b['post_eq'][0]:.1f}"))
    # 9 살 두께
    isl, rim = info["isl"], info["rim"]
    knob_pl = circ(KR, 96).difference(K.fit_hole(-HR, 0.0)).difference(K.hex_shape(0, 0, HEX_S))
    walls = {"홈 섬(안쪽 벽)": isl, "홈 바깥 벽": rim, "요크 바닥 판": FLOOR, "위 긴 구멍 끝 벽": TOP_WALL, "긴 구멍 옆벽": ROD_W / 2 - SR, "갈래 한 가지": ROD_WB / 2 - SR,
             "원판 두께": WEB, "핀 돋을 둘레": BOSS_R - K.FIT_D / 2, "핀 구멍 막힌 끝": BT - HB, "굴대(멈춤 꼬치 구멍 둘레)": (SH_D - K.FIT_D) / 2,
             "육각 끝(멈춤 꼬치 구멍 둘레)": K.min_wall(K.hex_shape(0, 0, HEX_P).difference(K.fit_hole(0.0, 0.0))),
             "받침 다리 막대": min(K.min_wall(bridge_plan()), BR_T), "굴대 받침 통": RB - BORE_D / 2, "안내 기둥": GB_R - K.FIT_D / 2,
             "손잡이 덩어리(구멍 둘레)": K.min_wall(knob_pl), "손잡이 구멍 막힌 끝": HBOT - KB0, "덩어리 앞 벽(육각 홈 앞)": KF - (KB0 + HEX_L + 0.2)}
    rows.append(K.row("살 두께 2 mm 이상(요크 홈 벽·바닥·막대·원판·돋을·굴대·받침 다리·손잡이 덩어리)", min(walls.values()) >= 2.0 - 1e-9,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + " mm"))
    # 10 STL, 판 크기, 받침
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    sizes = {}
    for p_ in PARTS:
        bb = p_["make"]().bounding_box()
        sizes[p_["file"]] = (max(bb[3] - bb[0], bb[4] - bb[1]), bb[2])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0",
                      all(wt.values()) and all(v[0] <= K.BED - 6 and abs(v[1]) < 1e-6 for v in sizes.values()),
                      ", ".join(f"{k.replace('146-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k][0]:.0f} mm)" for k, v in wt.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('146-', '').replace('.stl', '')} {v[0]:.1f} mm(높이 {v[1]:.1f})" for k, v in br.items())))
    # 11 꼬치
    lens_ok = all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS)
    ring_front = G_RING_D0 + RING_T
    st_ring_front = ST_RING_D0 + RING_T
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판에서 앞으로 내민 길이 60 mm 이내, 안내 꼬치·멈춤 꼬치가 고리 앞으로 3.5 mm 넘게 나옴, 핀 꼬치가 원판 막힌 구멍 속(홈 바닥에 안 닿음), "
                      "멈춤 꼬치가 굴대 속에 8 mm 넘게, 자르기 표 개수가 쓰는 곳 수와 같음",
                      lens_ok and max(G_FRONT, H_TIP, ST1) <= 60.0 and G_FRONT - ring_front >= 3.5 and ST1 - st_ring_front >= 3.5 and G_SK >= K.BOARD_T + G_FRONT
                      and HB <= BT - 2.0 and PIN_TIP >= YF + 0.5 and ST_DEPTH >= 8.0 and sum(s_["count"] for s_ in SKEWERS) == 5,
                      f"안내 꼬치 {G_SK} mm 둘(앞 {G_FRONT:g}, 고리 앞면 {ring_front:g}), 핀 {PIN_L} mm(뒤 끝 {PIN_TIP:g}, 홈 바닥 {YF:g}, 구멍 막힌 끝 {HB:g}), "
                      f"손잡이 {HANDLE_SK} mm(구멍 속 {H_DEPTH:g}, 끝 {H_TIP:g}), 멈춤 꼬치 {ST_SK} mm(굴대 속 {ST_DEPTH:g}, 끝 {ST1:g}, 고리 앞면 {st_ring_front:g})"))
    # 12 조립 경로
    a0, y0 = poses[0]
    st = _static_all()
    gsk, rngs = guide_skewers(), guide_rings()
    yk0 = yoke_solid(y0)
    q, qw = 0.0, ""

    def chk(m_, others, nm):
        nonlocal q, qw
        for o in others:
            v = _vol(m_, o)
            if v > q:
                q, qw = v, nm

    for dz in (60.0, 40.0, 25.0, 15.0, 8.0, 4.0, 0.0):
        chk(yk0.translate((0, 0, dz)), gsk, "요크")
    for dz in (30.0, 20.0, 10.0, 4.0, 0.0):
        chk(disc_solid(a0).translate((0, 0, dz)) + pin_solid(a0).translate((0, 0, dz)), [yk0] + gsk, "원판")
    for dz in (40.0, 30.0, 20.0, 10.0, 4.0, 0.0):
        chk(st["받침 다리"].translate((0, 0, dz)), [disc_solid(a0), pin_solid(a0), yk0] + gsk, "받침 다리")
    for dz in (20.0, 10.0, 4.0, 0.0):
        for r_ in rngs:
            chk(r_.translate((0, 0, dz)), gsk + [st["받침 다리"]], "고리")
    for dz in (30.0, 20.0, 10.0, 4.0, 0.0):
        chk(knob_solid(a0).translate((0, 0, dz)), [disc_solid(a0), st["받침 다리"]] + gsk + rngs, "손잡이 덩어리")
    for dz in (30.0, 20.0, 10.0, 4.0, 0.0):
        chk(stub_solid().translate((0, 0, dz)), [knob_solid(a0)], "멈춤 꼬치")
        chk(stub_ring_solid().translate((0, 0, dz)), [knob_solid(a0), stub_solid()], "멈춤 고리")
        chk(handle_solid(a0).translate((0, 0, dz)), [disc_solid(a0), st["받침 다리"], stub_solid(), stub_ring_solid()] + rngs, "손잡이 꼬치")
    rows.append(K.row("조립 순서가 입체 경로로 됨: ① 안내 꼬치 둘을 뒤판에 ② 요크를 앞에서 안내 꼬치에 걸침 ③ 핀을 꽂은 원판을 앞에서 핀이 홈에 들게 밀어 넣음 "
                      "④ 받침 다리를 앞에서 안내 꼬치와 굴대에 끼워 안내 기둥이 요크 긴 구멍·갈래 홈에 들어감 ⑤ 고리 ⑥ 손잡이 덩어리 ⑦ 멈춤 꼬치와 고리 ⑧ 손잡이 꼬치",
                      q < 0.01, f"경로를 따라 겹친 부피 가장 큼 {q:.4f} 세제곱 mm {qw if q > 0 else ''}".rstrip()))
    # 13 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    badc = [s_ for s_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm³") if any(s_ in t for t in texts)]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not badc, "없음" if not badc else f"있음: {badc}"))


def check():
    rows = []
    ms = _check_rows_a(rows)
    poses = _check_rows_b(rows, ms)
    lk, lk_at = _check_rows_c(rows, ms, poses)
    _check_rows_d(rows, ms, poses)
    _check_rows_e(rows, ms, poses, lk)
    return rows


# ═════════════════ 안내 글 ═════════════════
_MS = motion_stats()
_STROKE = _MS[1]["hi"] - _MS[1]["lo"]
_IDLE_ALL = idle_angles()
_IDLE = _IDLE_ALL[0]
_IDLE_PK = max(_IDLE_ALL[2][6], _IDLE_ALL[2][18])
_LOCK = lock_mu()[0]
_CF = min(_MS[1]["cf"], _MS[-1]["cf"])
_DEV = max(_MS[1]["dev_max"], -_MS[1]["dev_min"])
_ISL_H = groove_island().bounds[3] - groove_island().bounds[1]
_HEXDEG = 2 * (30.0 - math.degrees(math.acos((HEX_S / 2) / (HEX_P / 2 / math.cos(math.radians(30))))))

_ST = [
    f"꼬치 자르기 표대로 잘라요. {G_SK} mm 2개, {PIN_L} mm 1개, {HANDLE_SK} mm 2개예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 세워 놓아요.",
    f"{G_SK} mm 꼬치 둘을 뒤판 {G_H[0]}·{G_H[1]} 구멍에 끝까지 꼭 끼워요. 이 둘이 안내 꼬치예요. 꼬치 끝이 뒤판 뒤로 2 mm 쯤 나와요.",
    "요크를 앞에서 안내 꼬치에 걸어요. 요크는 고리 홈(원판의 핀이 들어가는 구불구불한 홈)이 파인 판에 긴 막대가 위아래로 붙은 부품이에요. "
    "위 안내 꼬치는 위 막대의 긴 구멍에 들어가게 해요. 아래 안내 꼬치는 아래 막대의 갈래 홈(끝이 열린 홈)에 들어가게 해요. 홈이 파인 면이 앞을 봐요.",
    f"{PIN_L} mm 꼬치를 원판 뒷면의 구멍에 끝까지 밀어 넣어요. 이 꼬치가 손목 핀이에요. 핀이 원판 뒤로 5 mm 쯤 나와요. "
    "그다음 원판을 앞에서 요크에 가져가 핀 끝을 홈에 넣어요. 원판 가운데 기둥(굴대)은 앞을 봐요.",
    "받침 다리(막대에 굵은 통 하나와 긴 기둥 둘이 붙은 부품)를 앞에서 끼워요. 긴 기둥 둘은 안내 꼬치를 감싸며 요크의 긴 구멍과 갈래 홈 속으로 들어가요. 가운데 통은 굴대를 감싸요. "
    "요크는 이 기둥을 타고 위아래로 미끄러져요. 기둥의 굵은 턱이 요크가 앞으로 빠지지 않게 막아요.",
    "안내 꼬치 앞끝마다 멈춤 고리(꼬치에 끼워 부품이 빠지지 않게 막는 얇은 고리)를 하나씩 끼워요. 그러면 받침 다리가 앞으로 빠지지 않아요.",
    f"손잡이 덩어리를 굴대 끝의 육각(여섯 모서리가 있는 돌기)에 끼워요. {ST_SK} mm 꼬치 하나를 손잡이 덩어리 가운데 구멍으로 넣어요. "
    "이 꼬치는 굴대 속까지 끝까지 밀어 넣어요(멈춤 꼬치예요). 꼬치 앞끝에 고리를 끼워 손잡이 덩어리가 빠지지 않게 해요.",
    f"남은 {HANDLE_SK} mm 꼬치를 손잡이 덩어리 가장자리 구멍에 바닥까지 꽂아요({H_DEPTH:g} mm 가 들어가요). 손잡이예요.",
    "손잡이를 잡고 천천히 돌려요. 요크 막대가 위아래로 곧게 오가요. 반대 방향으로도 돌려 봐요. 방향을 바꾸는 순간 손잡이가 조금 헛돌아요.",
]

GUIDE = dict(
    principle="요크 막대 왕복 장치는 둥근 원판이 도는 움직임을 막대의 곧은 오고 감(왕복 운동이라고 해요)으로 바꿔 줘요. 원판 가장자리에는 손목 핀(손목처럼 돌면서 힘을 전하는 작은 핀)이 달려 있어요. "
              "이 핀이 요크(막대 가운데에 붙은 판)에 파인 홈 안을 돌며 요크를 밀어요. 요크는 안내 기둥 둘 사이에서 위아래로만 움직일 수 있어요. "
              "그래서 핀이 옆으로 돌 때 가로 힘은 안내가 받고, 세로 힘만 막대를 움직여요. "
              "보통은 홈이 곧은 가로 홈이라서 막대가 사인 곡선(부드럽게 느려졌다 빨라지는 물결)을 그리며 움직여요. 이 모델의 홈은 구불구불하게 닫힌 고리 모양이에요. "
              "핀이 한 바퀴 도는 동안 요크가 오른쪽·왼쪽으로 움직이는 만큼을 홈 모양이 미리 빼 줘요. "
              "그래서 막대 높이가 핀이 돈 각에 비례해 오르내리는 세모 모양 물결(일정한 빠르기로 오가요)이 돼요. "
              f"맨 위와 맨 아래에서는 막대가 한순간에 방향을 바꿀 수 없어요. 그래서 그 앞뒤 {WBL:g}도 동안은 홈을 둥글게 했어요. 이 구간에서 막대는 고르게 느려졌다가 반대로 빨라져요. "
              f"만든 부품을 컴퓨터 안에서 돌려 재 봤어요. 막대는 {_STROKE:.1f} mm 를 오가요(모델은 {2 * AH:.1f} mm). "
              f"한 바퀴의 {_CF * 100:.0f}퍼센트 동안 같은 빠르기로 움직여요(사인 곡선이면 40퍼센트쯤이에요). "
              f"핀과 홈의 양쪽 벽 사이에는 각각 {CLR:g} mm 틈이 있어요. 그래서 손잡이를 돌리다 방향을 바꾸면 핀이 반대쪽 홈 벽에 닿을 때까지 헛돌아요. "
              f"맨 위·맨 아래에서 방향을 바꾸면 {_IDLE_PK:.0f}도쯤 헛돌아요. 홈이 거의 세로로 선 곳(핀이 맨 왼쪽·맨 오른쪽 근처)에서 바꾸면 가장 많은 {_IDLE:.0f}도쯤 헛돌아요. "
              f"여기에 손잡이 덩어리의 육각 틈으로 {_HEXDEG:.0f}도가 더 헛돌아요.",
    steps=_ST,
    ask=["손잡이를 한 바퀴 돌리는 동안 요크는 몇 번 오가나요? 핀이 홈의 어느 쪽 벽을 밀 때 요크가 올라가고, 어느 쪽 벽을 밀 때 내려가나요?",
         "원판이 일정한 빠르기로 돌 때 막대 높이가 사인 곡선이면 맨 위와 맨 아래에서 막대는 어떻게 움직일까요? 이 모델의 세모 물결(일정한 빠르기로 오가는 물결)과 비교해서 말해 봐요."],
    simplify=[
        f"모델과 같은 것은 여섯 가지예요. 첫째, 원판의 핀이 도는 반지름은 {CR:.1f} mm 예요. 둘째, 막대가 오가는 거리는 {2 * AH:.1f} mm 예요. "
        "셋째, 홈이 닫힌 고리 모양이고, 핀이 요크에서 본 길 그대로예요. 넷째, 요크가 원판 뒤에 있고 핀이 뒤로 솟아 홈에 들어요. "
        "다섯째, 위·아래 막대가 하나씩이에요. 여섯째, 원판이 반시계 방향으로 돌아요. "
        "설계표(이 모델의 값을 적은 표)에는 사인이라 적혀 있지만, 모델은 세모 물결(일정한 빠르기)이에요. 이 부품도 세모 물결을 바탕으로 만들고, 꺾이는 곳만 둥글게 바꿨어요.",
        f"모델의 세모 물결은 맨 위·맨 아래에서 뾰족하게 꺾여요. 그대로 만들면 꺾이는 곳에서 핀이 거의 옆으로 움직이면서 막대를 밀어야 해요. "
        f"그러면 막대가 안내 꼬치에 비스듬히 눌려 끼여요. 검토 때 재 보니 마찰 계수 0.67 에서 끼였어요(마찰 계수는 얼마나 껄끄러운지를 나타내는 수예요). "
        f"그래서 꺾이는 곳 앞뒤 {WBL:g}도만 홈을 둥글게 했더니 {_LOCK:.2f} 까지 안 끼여요. "
        f"그 대신 나머지 구간에서 막대가 모델보다 조금 빨리 움직여요. 오가는 거리가 모델과 같도록 홈도 조금 키웠어요. "
        f"원본 홈은 뾰족한 세모 꼴인데, 여기서는 끝을 둥글게 해서 끝에서 잠깐 느려져요. 그 결과 한 바퀴의 {_CF * 100:.0f}퍼센트 동안만 같은 빠르기예요.",
        f"검토 때 다른 방법도 재 봤어요. 뾰족한 홈 그대로에 안내 꼬치마다 굴림 통(꼬치에 끼워 구르는 짧은 통)을 끼운 판이에요. "
        f"같은 빠르기는 {SHARP_ROLLER_CF * 100:.0f}퍼센트, 마찰 계수 0.93 까지 안 끼였어요. 하지만 부품이 둘 늘어요.",
        f"핀은 모델의 굵은 핀 대신 짧게 자른 꼬치(지름 {K.SKEWER_D:g} mm)예요. 고리 모양 홈 가운데에는 섬(홈에 둘러싸인 덩어리)이 있어요. "
        f"모델의 굵은 핀을 쓰면 섬이 2 mm 보다 얇아져 부러지기 쉬워요. 꼬치로 바꾸니 섬이 {wall_thickness()[0]:.1f} mm 두께가 돼요. "
        f"섬은 요크 바닥 판에만 붙어 있어요. 핀 구멍은 원판 뒷면에서 파 들어간 막힌 구멍이에요. 그래서 핀이 앞으로 빠지지 않고, 뒤로는 홈 바닥이 막아요.",
        f"원판 지름은 모델 88 mm 에서 {2 * R_DISC:g} mm 로 줄였어요. 모델의 큰 원판은 손잡이·받침 다리 자리를 차지해서예요. "
        f"핀 돋을(핀 구멍 둘레로 볼록 솟은 부분)에는 2 mm 넘는 살이 남도록 했어요. 축 높이는 모델 91 mm 에서 {AX[1]:g} mm 로 옮겼어요({K.name_of(*AX)} 구멍 높이예요). "
        f"안내 자리는 모델 121 mm·48 mm 에서 뒤판 구멍 {G_H[0]}·{G_H[1]}({G_Y[0]:g} mm·{G_Y[1]:g} mm)로 옮겼어요.",
        f"원판 축은 원판과 한 몸인 굴대(지름 {SH_D:g} mm)예요. 굴대는 요크를 지나갈 수 없어요. 홈이 닫힌 고리라서 굴대 자리가 홈 안쪽 섬이에요. "
        f"섬은 세로로 가장 넓은 곳도 {_ISL_H:.0f} mm 쯤이에요. 그래서 막대가 오가는 {2 * AH:.0f} mm 만큼 비켜 갈 구멍을 낼 수 없어요. "
        f"이 때문에 요크는 원판 뒤, 받침 다리는 원판 앞에 두었어요. 받침 다리의 긴 통({BR1 - BH0:.0f} mm)이 굴대를 받쳐 원판이 기울어 요크를 긁지 않게 했어요. "
        "모델의 앞 축받이 다리(굴대를 받치는 다리)와 막대 안내 고리 둘은 받침 다리 하나로 합쳤어요.",
        "손잡이는 모델에 없어요. 받침 다리가 원판 바로 앞을 가로질러서, 손잡이는 받침 다리 앞에 따로 둔 손잡이 덩어리에 꽂아요. "
        "손잡이 덩어리는 굴대 끝 육각에 끼워 함께 돌아요. 굴대 한가운데에 꽂은 멈춤 꼬치와 고리가 덩어리가 앞으로 빠지지 않게 붙잡아요. "
        f"손잡이 구멍은 축에서 {HR:g} mm 떨어져 있어요. 꼬치 끝은 뒤판에서 {H_TIP:g} mm 까지만 나와요.",
    ],
    note="요크는 홈이 있는 앞면을 위로 놓고 뽑아요. 원판은 뒷면을 바닥에 놓고 굴대가 위로 서게 뽑아요. "
         "받침 다리는 막대 앞면을 바닥에 놓고 통과 기둥이 위로 서게 뽑아요. 손잡이 덩어리는 앞면을 바닥에 놓고 뽑아요. "
         "모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. "
         "원판의 굴대와 받침 다리의 통·기둥은 세워 뽑아서, 층(한 겹씩 쌓인 켜) 사이로 힘이 지나가요. 그래서 채움(속을 채우는 비율)은 30퍼센트 이상, 벽(바깥 테두리를 찍는 두께)은 4겹으로 해요. "
         "핀 꼬치와 멈춤 꼬치는 구멍에 꼭 끼워요. 꼬치가 헐렁해서 쉽게 빠지면 꼬치 끝에 종이 한 겹을 감아요. 꼬치가 안 들어갈 만큼 빡빡하면 꼬치 끝을 사포로 살짝 다듬어요. "
         "요크가 뻑뻑하면 긴 구멍과 홈 속을 사포로 매끄럽게 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 그림 ═════════════════
C_DISC = ("#cfe5ff", "#1d4ed8")
C_BR = ("#d3f0da", "#15803d")
C_KN = ("#fde7c8", "#b45309")
C_SK = ("#d9b47a", "#6b4f2a")
C_RING = ("#dbe3ec", "#64748b")


def y_at(a, direction=1):
    """핀 각 a 일 때 요크 높이(앞으로 돌릴 때, 두 번째 바퀴)"""
    tr = trace(direction, 3, 0.5)
    k = int(round((((a - PH) * direction) % 360.0 + 360.0) / 0.5))
    return tr[k][1]


def yoke2d(y):
    return affinity.translate(yoke_body_plan().difference(slot_cut_plan()), AX[0], AX[1] + y)


def groove2d(y):
    return affinity.translate(groove_hole(), AX[0], AX[1] + y)


def disc2d(a):
    return affinity.translate(affinity.rotate(circ(R_DISC, 128), a, origin=(0, 0)), *AX)


def side_sec(m):
    """x = 0(가운데 세로줄)에서 자른 모습: 가로 = 앞뒤 d(오른쪽이 앞), 세로 = y"""
    return K.D.man_slice(m.rotate((0.0, 90.0, 0.0)), 0.0)


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def _wrap(t, n):
    out, cur = [], ""
    for w_ in t.split(" "):
        if cur and len(cur) + 1 + len(w_) > n:
            out.append(cur)
            cur = w_
        else:
            cur = (cur + " " + w_).strip()
    return out + ([cur] if cur else [])


def draw_curve(f, x0, y0):
    """막대 높이 곡선: 만든 입체로 잰 값(굵은 선), 모델 세모 물결(점선), 같은 행정의 사인(가는 선)"""
    m1 = _MS[1]
    aa, ys = m1["aa"], m1["ys"]
    order = np.argsort(aa % 360.0)
    ax_ = (aa % 360.0)[order]
    yy = ys[order]
    sx, sy = 0.78, 4.0
    f.at(x0, y0, 1.0)
    f.polyline([(0, -AH * sy - 14), (0, AH * sy + 14)], "#64748b", 1.0)
    f.polyline([(0, 0), (360 * sx, 0)], "#64748b", 1.0)
    f.polyline([(a_ * sx, tri_y(a_) * sy) for a_ in range(0, 361, 3)], "#d97706", 1.4, "5 3")
    f.polyline([(a_ * sx, AH * math.sin(math.radians(a_)) * sy) for a_ in range(0, 361, 3)], "#16a34a", 1.2)
    f.polyline([(a_ * sx, v * sy) for a_, v in zip(ax_[::2], yy[::2])], "#1d4ed8", 2.0)
    for a_ in (0, 90, 180, 270, 360):
        f.polyline([(a_ * sx, -3), (a_ * sx, 3)], "#64748b", 1.0)
        f.text(a_ * sx, -AH * sy - 20, f"{a_}도", "s")
    f.text(-6, AH * sy + 4, f"+{AH:.1f}", "s", "end")
    f.text(-6, -AH * sy + 6, f"-{AH:.1f}", "s", "end")
    f.text(180 * sx, AH * sy + 26, "핀이 돈 각 → 요크 막대 높이".replace(" →", ","), "t")


def draw():
    out = []
    f = K.Fig(1000, 1280)
    sc = 2.55
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(왼쪽)과 가운데를 세로로 자른 모습(오른쪽)", "h", "start", px=True)
    oy = 56 + 178.0 * sc
    a_f = PH
    y_f = y_at(a_f)
    f.at(300, oy, sc)
    f.board(cols=("D", "R"), rows=(1, 15))
    for ye in (_MS[1]["lo"], _MS[1]["hi"]):
        f.path(affinity.translate(yoke_body_plan().boundary.buffer(0.2), AX[0], AX[1] + ye), "none", "#d97706", 0.9, 1.0, "5 3")
    f.printed(yoke2d(y_f), 0.93)
    f.path(groove2d(y_f), "none", "#92400e", 0.8, 0.9)
    f.path(disc2d(a_f), C_DISC[0], C_DISC[1], 1.0, 0.55)
    f.path(bridge_plan(), C_BR[0], C_BR[1], 1.2, 0.85)
    f.path(circ(SH_D / 2, 64, *AX), "#ffffff", C_DISC[1], 0.9, 0.9)
    f.path(circ(KR, 128, *AX), C_KN[0], C_KN[1], 1.0, 0.4)
    f.path(ring2d(*AX), C_RING[0], C_RING[1], 1.0)
    f.path(circ(K.SKEWER_D / 2, 24, *AX), C_SK[0], C_SK[1], 1.0)
    px, py = AX[0] + CR * math.cos(math.radians(a_f)), AX[1] + CR * math.sin(math.radians(a_f))
    f.path(circ(K.SKEWER_D / 2 + 0.2, 32, px, py), C_SK[0], C_SK[1], 1.2)
    hx, hy = handle_pos(a_f)
    f.path(circ(K.SKEWER_D / 2 + 0.3, 32, hx, hy), C_SK[0], C_SK[1], 1.2)
    f.path(circ(HR, 128, *AX), "none", "#94a3b8", 0.8, 1.0, "2 3")
    for y_, h in zip(G_Y, G_H):
        f.path(ring2d(AX[0], y_), C_RING[0], C_RING[1], 1.0)
        f.skewer_end(AX[0], y_, name=h, dy=(-12.0 if y_ < AX[1] else 12.0))
    f.arc_arrow(AX[0], AX[1], 31.0, -40, 200)
    f.label(-R_DISC + 4, AX[1] - 22.0, -68, AX[1] - 36.0, "원판", "end")
    f.label(px, py, 24, py + 12, "핀 꼬치", "start")
    f.label(hx, hy, -66, hy - 8, "손잡이 꼬치", "end")
    f.label(-ROD_W / 2, TOP_END + AX[1] + y_f - 3.0, -66, TOP_END + AX[1] + y_f + 6, "요크 위 막대(긴 구멍)", "end")
    f.label(-ROD_WB / 2, AX[1] + y_f + BOT_END + 4, -66, AX[1] + y_f + BOT_END - 8, "아래 막대(갈래 홈)", "end")
    f.label(AX[0] + GB_R2, G_Y[0] + 4, 20, G_Y[0] + 14, "안내 기둥(받침 다리)", "start")
    f.label(AX[0] - 3.0, AX[1] + 2.0, -50, AX[1] + 16.0, "멈춤 꼬치와 고리", "end")
    f.label(AX[0] + BW / 2, (G_Y[0] + AX[1]) / 2 + 12, 22, (G_Y[0] + AX[1]) / 2 + 20, "받침 다리", "start")
    f.label(AX[0] + KR * 0.7, AX[1] - KR * 0.7, 36, AX[1] - KR - 10, "손잡이 덩어리", "start")
    ytop = AX[1] + _MS[1]["hi"] + TOP_END
    f.line(52, AX[1] + _MS[1]["lo"], 52, AX[1] + _MS[1]["hi"], "dim", True, True)
    f.text(54, AX[1] + 1, f"{_STROKE:.1f} mm 오가요", "s", "start")
    # 옆 자름면(핀과 손잡이가 가운데 세로줄에 오는 90도 자세)
    a_s = 90.0
    y_s = y_at(a_s)
    s2 = 3.2
    f.at(735, 70 + s2 * 168.0, s2)
    d0 = -K.BOARD_T
    f.text(640, 52, "가운데 세로줄에서 자른 모습(핀이 맨 위에 온 자세)", "t", "start", px=True)
    f.path(box(d0, AX[1] - 52.0, 0.0, 168.0), "#e8d3b0", "#9a7b4f", 1.0)
    for g_ in _slices(side_sec(yoke_solid(y_s))):
        f.printed(g_, 0.95)
    for g_ in _slices(side_sec(disc_solid(a_s))):
        f.path(g_, C_DISC[0], C_DISC[1], 1.0, 0.95)
    for g_ in _slices(side_sec(bridge_local())):
        f.path(g_, C_BR[0], C_BR[1], 1.0, 0.95)
    for g_ in _slices(side_sec(knob_solid(a_s))):
        f.path(g_, C_KN[0], C_KN[1], 1.0, 0.95)
    for m_ in (pin_solid(a_s), handle_solid(a_s), stub_solid()):
        f.path(side_sec(m_), C_SK[0], C_SK[1], 1.0)
    for y_ in G_Y:
        f.path(box(-SK_BACK, y_ - K.SKEWER_D / 2, G_FRONT, y_ + K.SKEWER_D / 2), C_SK[0], C_SK[1], 1.0, 0.5)
    for g_ in guide_rings() + [stub_ring_solid()]:
        for h_ in _slices(side_sec(g_)):
            f.path(h_, C_RING[0], C_RING[1], 1.0)
    f.label(-3.0, 150.0, -10, 158.0, "뒤판", "end", "s")
    f.label((Y0 + YT) / 2, AX[1] + y_s - 6.0, -10, AX[1] + 4.0, "요크", "end", "s")
    f.label((DB + DW) / 2, AX[1] - 20.0, -10, AX[1] - 30.0, "원판", "end", "s")
    f.label(15.0, G_Y[1] + 2.0, -10, G_Y[1] - 12.0, "받침 다리", "end", "s")
    f.label(G_FRONT - 1, G_Y[0], 50, G_Y[0] + 8, "안내 꼬치·고리", "start", "s")
    f.label(4.0, G_Y[0] - 4.2, 50, G_Y[0] - 8.0, "안내 기둥(받침 다리)", "start", "s")
    f.label((PIN_TIP + HB) / 2, AX[1] + CR, 50, AX[1] + 20.0, "핀 꼬치", "start", "s")
    f.label(ST1 - 1, AX[1], 52, AX[1] + 6.0, "멈춤 꼬치", "start", "s")
    f.label(H_TIP - 2, AX[1] - HR, 58, AX[1] - 12.0, "손잡이 꼬치", "start", "s")
    f.label(KF - 2, AX[1] - KR + 2, 50, AX[1] - 32.0, "손잡이 덩어리", "start", "s")
    draw_curve(f, 70.0, 590.0)
    f.text(590, 528, "요크 홈 모양(진한 주황 = 섬, 점선 = 핀 꼬치 가운데가 도는 길)", "t", "start", px=True)
    f.at(745, 600, 5.0)
    f.path(box(-21.0, -11.0, 21.0, 11.0), "#fff4e6", "#92400e", 0.8, 1.0)
    f.path(groove_hole(), "#ffffff", "#92400e", 1.0, 1.0)
    f.printed(groove_island(), 0.95)
    f.polyline([(p_[0], p_[1]) for p_ in loop_poly().exterior.coords], "#2563eb", 1.0, "3 2")
    for a_ in (0, 90, 180, 270):
        f.path(circ(r_ := PIN_R, 24, CR * math.cos(math.radians(a_)), CR * math.sin(math.radians(a_)) - groove_y(a_)), C_SK[0], C_SK[1], 1.0, 0.9)
    f.text(745, 680, f"홈 폭 {2 * WG:.2f}(핀 {K.SKEWER_D:g} + 틈 한쪽 {CLR:g}), 섬 가장 얇은 곳 {wall_thickness()[0]:.1f}", "s", px=True)
    y_note = 710
    K.notes(f, y_note, [
        "주황 빗금 = 요크, 파랑 = 원판, 초록 = 받침 다리(막대 + 굴대 받침 통 + 안내 기둥 둘), 연한 주황 = 손잡이 덩어리, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        "점선 주황 = 요크가 맨 위·맨 아래에 간 자리. 받침 다리의 안내 기둥이 뒤판 앞까지 내려와 요크의 긴 구멍·갈래 홈 속에 들어가 있어요.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 안내 꼬치 {G_H[0]}·{G_H[1]}({G_SK} mm 둘), 핀 꼬치({PIN_L} mm, 원판 뒷면 구멍), 손잡이 꼬치·멈춤 꼬치({HANDLE_SK} mm 둘). 원판 축은 굴대라서 뒤판 구멍을 안 써요.",
        f"아래 곡선: 가로 = 핀이 돈 각, 세로 = 요크 높이. 굵은 파랑 = 만든 입체로 잰 값(오간 거리 {_STROKE:.1f} mm), 점선 주황 = 모델의 뾰족한 세모 물결({2 * AH:.1f} mm), 가는 초록 = 같은 행정의 사인 곡선.",
        f"맨 위·맨 아래 앞뒤 {WBL:g}도만 둥글고 나머지는 곧은 세모 물결이에요(한 바퀴의 {_CF * 100:.0f} 퍼센트가 같은 빠르기). 방향을 바꿀 때 최대 {_IDLE:.0f}도 헛돌아요(꼭짓점에서는 {_IDLE_PK:.0f}도).",
    ], x=20)
    f.h = y_note + 5 * 18 + 20
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(960, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    mv = lambda g: affinity.translate(g, -AX[0], -AX[1])
    s1 = 2.0
    f.text(20, 58, "① 요크 1개 (홈이 파인 면이 위, 서포트 없이 눕혀 뽑아요)", "t", "start", px=True)
    f.at(210, 100 + s1 * TOP_END, s1)
    f.printed(yoke_body_plan().difference(slot_cut_plan()).difference(groove_hole()).union(groove_island()), 0.95)
    f.dimension(-ROD_W / 2, TOP_END + 3, ROD_W / 2, TOP_END + 3, f"위 막대 폭 {ROD_W:g}", (0, -5))
    f.label(ROD_W / 2, (TOP_SLOT[0] + TOP_SLOT[1]) / 2, 22, (TOP_SLOT[0] + TOP_SLOT[1]) / 2, f"긴 구멍 {TOP_SLOT[1] - TOP_SLOT[0] + 2 * SR:.1f} × {2 * SR:.1f}".replace(" × ", " 곱하기 "), "start", "s")
    f.label(ROD_WB / 2, BOT_END + 10, 22, BOT_END + 10, f"갈래 홈 폭 {2 * SR:.1f}, 막대 폭 {ROD_WB:g}", "start", "s")
    f.label(-18.4, 0.0, -34, -6.0, f"홈 판 {2 * 18.4 + 24:g} 폭", "end", "s")
    f.text(210, 100 + s1 * (TOP_END - BOT_END) + 26, f"전체 길이 {TOP_END - BOT_END:.1f}, 두께 {YT - Y0:g}(바닥 {FLOOR:g} + 홈 벽 {WALL:g}), 홈 폭 {2 * WG:.2f}", "s", px=True)
    s2 = 3.0
    f.text(450, 58, "② 원판 + 굴대 1개 (뒷면이 바닥, 굴대가 위로)", "t", "start", px=True)
    f.at(690, 110 + s2 * R_DISC, s2)
    f.path(circ(R_DISC, 128), C_DISC[0], C_DISC[1], 1.2)
    f.path(circ(BOSS_R, 64, CR, 0.0), "#a9cffa", C_DISC[1], 1.0)
    f.path(circ(K.FIT_D / 2, 48, CR, 0.0), "#ffffff", C_DISC[1], 1.0)
    f.path(K.hex_shape(0, 0, HEX_P), "#7fb1f0", C_DISC[1], 1.0)
    f.path(K.fit_hole(0.0, 0.0), "#ffffff", C_DISC[1], 1.0)
    f.dimension(-R_DISC, -R_DISC - 4, R_DISC, -R_DISC - 4, f"원판 지름 {2 * R_DISC:g}", (0, -5))
    f.label(CR, 0.0, 22, -10.0, f"핀 구멍(축에서 {CR:.1f})", "start", "s")
    f.label(0.0, SH_D / 2, -20, 16.0, f"굴대 지름 {SH_D:g}, 끝 육각 {HEX_P:g}", "end", "s")
    f.text(690, 110 + 2 * s2 * R_DISC + 24, f"높이 {KB0 + HEX_L - DB:.1f}(원판 {WEB:g} + 굴대·육각), 핀 구멍은 뒷면에서 파 들어간 막힌 구멍, 굴대 끝 가운데에 멈춤 꼬치 구멍", "s", px=True)
    s3 = 3.0
    y3 = 470
    f.text(450, y3, "③ 받침 다리 1개 (막대 앞면이 바닥)", "t", "start", px=True)
    f.at(560, y3 + 30 + s3 * 50, s3)
    f.path(mv(bridge_plan()), C_BR[0], C_BR[1], 1.2)
    for y_ in G_Y:
        f.path(circ(GB_R, 48, 0.0, y_ - AX[1]), "#a7e3b6", C_BR[1], 0.8)
        f.path(K.fit_hole(0.0, y_ - AX[1]), "#ffffff", C_BR[1], 0.8)
    f.path(circ(BORE_D / 2, 64), "#ffffff", C_BR[1], 0.8)
    f.dimension(-BW / 2, 52, BW / 2, 52, f"막대 폭 {BW:g}", (0, -5))
    f.label(RB, 0.0, 14, 0.0, f"굴대 받침 통(구멍 {BORE_D:g}, 길이 {BR1 - BH0:.1f})", "start", "s")
    f.label(GB_R2, G_Y[0] - AX[1], 14, G_Y[0] - AX[1], f"안내 기둥(꼬치 구멍 {K.FIT_D:.2f}, 길이 {BR1 - GB0:.1f})", "start", "s")
    f.text(560, y3 + 30 + s3 * 100 + 22, f"막대 두께 {BR_T:g}, 기둥 사이 {G_Y[0] - G_Y[1]:g}", "s", px=True)
    s4 = 2.2
    f.text(750, y3 + 330, "④ 손잡이 덩어리 1개", "t", "start", px=True)
    f.at(840, y3 + 370 + s4 * KR, s4)
    f.path(circ(KR, 128), C_KN[0], C_KN[1], 1.2)
    f.path(K.hex_shape(0, 0, HEX_S), "#ffffff", C_KN[1], 1.0)
    f.path(K.turn_hole(0.0, 0.0), "#ffffff", C_KN[1], 1.0)
    f.path(circ(K.FIT_D / 2, 48, -HR, 0.0), "#ffffff", C_KN[1], 1.0)
    f.label(-HR, 0.0, -30, 30.0, f"손잡이 구멍(축에서 {HR:g})", "start", "s")
    f.text(840, y3 + 370 + 2 * s4 * KR + 22, f"지름 {2 * KR:g}, 두께 {KT:g}, 가운데 구멍 {K.TURN_D:.2f}", "s", px=True)
    x0, yy = 20, 880
    f.text(x0, yy, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    yy += 28
    for sk in SKEWERS:
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ""), "t", "start", px=True)
        lines = _wrap(sk["use"], 48)
        for j, ln in enumerate(lines):
            f.text(x0 + 8, yy + 17 + 15 * j, ln, "s", "start", px=True)
        yy += 30 + 15 * len(lines)
    f.text(x0, yy + 8, f"멈춤 고리 얇은 것 2 mm: {RINGS[2]}개(안내 꼬치 앞끝 둘, 멈춤 꼬치 앞끝 하나). 두꺼운 것 4 mm: {RINGS[4]}개. 더 살 것: 없음.", "t", "start", px=True)
    f.text(x0, yy + 30, f"모두 256 mm 출력판 안에 들어가요(가장 긴 요크 {TOP_END - BOT_END:.0f} mm).", "s", "start", px=True)
    f.h = yy + 60
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    a_f = PH
    y_f = y_at(a_f)
    yk = yoke2d(y_f)
    disc = disc2d(a_f)
    br = bridge_plan()
    kn = circ(KR, 96, *AX).difference(circ(HEX_S / 2, 6, *AX))
    rg = [ring2d(AX[0], y_) for y_ in G_Y]
    srg = ring2d(*AX)
    stub = circ(K.SKEWER_D / 2 + 0.4, 32, *AX)
    px, py = AX[0] + CR * math.cos(math.radians(a_f)), AX[1] + CR * math.sin(math.radians(a_f))
    pin = circ(K.SKEWER_D / 2 + 0.4, 32, px, py)
    hx, hy = handle_pos(a_f)
    hd = circ(K.SKEWER_D / 2 + 0.6, 32, hx, hy)
    gsk = list(G_H)
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    bs = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap=f"꼬치 자르기 표대로 잘라요({G_SK} mm 2개, {PIN_L} mm 1개, {HANDLE_SK} mm 2개). 무대를 세워 놓아요.", text=[(0.0, 100.0, "뒤판이 앞을 봐요")]),
        dict(cap=f"{G_SK} mm 안내 꼬치 둘을 {', '.join(gsk)} 에 끝까지 꼭 끼워요.", sk=gsk,
             stack=bs + [("꼬치 앞으로", G_FRONT, "gap")], stack_title=st_title),
        dict(cap="요크를 앞에서 안내 꼬치에 걸어요(위는 긴 구멍, 아래는 갈래 홈).", new=[yk], sk_old=gsk, text=[(-26, AX[1] + y_f + 30, "요크")],
             stack=bs + [("", Y0, "gap"), ("요크", YT - Y0, "new")], stack_title=st_title),
        dict(cap=f"손목 핀 꼬치({PIN_L} mm)를 원판 뒷면 구멍에 밀어 넣어요. 그다음 원판을 앞에서 요크에 대고 핀을 홈에 넣어요.", new=[disc, pin], old=[yk], sk_old=gsk,
             text=[(-26, AX[1] - 32, "원판")],
             stack=bs + [("요크", YT, "old"), ("", DB - YT, "gap"), ("원판", BT - DB, "new")], stack_title=st_title),
        dict(cap="받침 다리를 앞에서 끼워요. 긴 기둥 둘은 안내 꼬치를 감싸며 요크 홈 속으로, 가운데 통은 굴대에.", new=[br], old=[yk, disc], sk_old=gsk,
             stack=bs + [("", GB0, "gap"), ("받침 다리", BR1 - GB0, "new")], stack_title=st_title),
        dict(cap="안내 꼬치 앞끝마다 멈춤 고리를 끼워요.", new=rg, old=[yk, disc, br], sk_old=gsk,
             stack=bs + [("받침", BR1, "old"), ("", G_RING_D0 - BR1, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"손잡이 덩어리를 굴대 끝 육각에 끼우고, 멈춤 꼬치({ST_SK} mm)를 가운데 구멍으로 끝까지 넣고 고리를 끼워요.", new=[kn, stub, srg], old=[yk, disc, br] + rg, sk_old=gsk,
             stack=bs + [("받침", BR1, "old"), ("", KB0 - BR1, "gap"), ("덩어리", KT, "new"), ("", 0.2, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap=f"남은 {HANDLE_SK} mm 꼬치를 손잡이 구멍 바닥까지 꽂아요.", new=[hd], old=[yk, disc, br, kn, srg] + rg, sk_old=gsk),
        dict(cap="손잡이를 돌려요. 막대가 위아래로 곧게 오가요. 반대로도 돌려 봐요.", old=[yk, disc, br, kn, hd, srg] + rg, sk_old=gsk,
             spin=[(AX[0], AX[1], 42.0, 120, 200)], arrows=[(AX[0] + 40, AX[1] - 22, AX[0] + 40, AX[1] + 22)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("D", "R"), rows=(1, 15), turn=0, per_row=3, pw=300,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    a3, y3 = PH, y_at(PH)
    S = GUIDE["steps"]
    sk = lambda y_, h: dict(kind="skewer", len=G_SK, at=h, solid=_sk(AX[0], y_, -SK_BACK, G_FRONT))
    rg = lambda y_: dict(kind="ring", t=2, solid=_ring(AX[0], y_, G_RING_D0))
    return dict(
        turn=0,
        view=dict(az=-32, el=16, zoom=1.15),
        steps=[
            dict(text=S[0], add=[]),
            dict(text=S[1], add=[sk(y_, h) for y_, h in zip(G_Y, G_H)]),
            dict(text=S[2], add=[dict(kind="print", file="146-yoke.stl", solid=yoke_solid(y3))]),
            dict(text=S[3], add=[dict(kind="print", file="146-disc.stl", solid=disc_solid(a3)),
                                 dict(kind="skewer", len=PIN_L, solid=pin_solid(a3))]),
            dict(text=S[4], add=[dict(kind="print", file="146-bridge.stl", solid=bridge_local())]),
            dict(text=S[5], add=[rg(y_) for y_ in G_Y]),
            dict(text=S[6], add=[dict(kind="print", file="146-knob.stl", solid=knob_solid(a3)),
                                 dict(kind="skewer", len=ST_SK, solid=stub_solid()),
                                 dict(kind="ring", t=2, solid=stub_ring_solid())]),
            dict(text=S[7], add=[dict(kind="skewer", len=HANDLE_SK, solid=handle_solid(a3))]),
            dict(text=S[8], add=[]),
        ])
