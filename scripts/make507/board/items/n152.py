# 152 타원 그리개(구멍판 방식) — 받침(타원 선 고리 + 둘레 벽 + 가로 길) · 덮개(세로 길 + 열십자 홈 앞판) · 세로 발 · 가로 발 · 가로막대(꺾인 다리 + 연필 끝 한 몸) · 스터드 짝(둥근 기둥 둘 한 몸)
# 3D 모델 src/mm507/models/m152.ts, 키트 src/mm507/kit/k152.ts(K152·trammel152), 설계표 docs/mm507-sheets/152.md. 좌표 mm = 모델 × 50.
#   x 오른쪽 +, y 위 +(책상 0), z 앞 +(뒤판 앞면 z = 0, 뒤판은 z −6~0). 십자 가운데 = O. 막대 좌표: 원점 = 세로 홈 스터드, t = 연필 쪽, w = 막대 폭 쪽(반시계).
# 원본과 같은 것: 반축 65 × 45(= 1.3·0.9), 스터드 사이 20(= 긴 반축 − 짧은 반축), 스터드는 막대에 박힌 둥근 기둥 둘, 하나는 세로 홈·하나는 가로 홈에서 곧게만 움직임,
#   연필은 세로 홈 스터드에서 65, 가로 홈 스터드에서 45 자리, 막대를 돌리면 연필이 타원을 그림, 종이(타원 선)는 맨 뒤, 십자는 그 앞, 막대는 맨 앞, 반시계.
# 출력으로 바꾼 곳(까닭은 GUIDE.simplify):
#   · 둥근 스터드만으로는 십자 한가운데에서 옆 홈으로 샐 수 있어(막대가 똑바로 섰을 때 두 스터드가 모두 세로 홈에 들어가 막대가 통째로 오르내림) 스터드에 긴 네모 발을 끼웠다.
#   · 두 길을 한 층에 십자로 파면 발이 가운데를 지날 때 비틀려 모서리에 걸린다. 그래서 길을 두 층으로 나눴다: 가로 길(받침) — 세로 길(덮개).
#   · 스터드는 지름 9 기둥 둘을 ㄷ 모양 한 몸으로 눕혀 뽑아(층이 기둥을 따라감) 막대 앞에서 꽂는다. 처음 설계의 5 mm 꼬치 스터드는 막대를 붙잡고 손잡이를 밀면(지렛대로 60 N) 못 버텼다.
#   · 막대 폭 30: 손 힘이 손가락 끝으로 치우치면 막대가 길이 둘레로 기울려 하고 턱과 덮개가 버티는데, 그 두 줄 사이가 좁으면(폭 15) 마찰로 잠긴다.
#   · 손이 미는 높이를 두 발 높이 사이로 맞췄다: 십자를 앞으로 올리고 막대 끝을 뒤로 꺾음. 손잡이는 연필보다 25 mm 바깥(지렛대를 길게).
#   · 막대가 앞으로 안 빠지게 막는 것은 다리 안쪽의 턱(덮개 테두리 밑에 걸림). 덮개 둘레는 다리가 지나는 자리의 안쪽 껍질을 그대로 따라가서 턱이 한 바퀴 내내 걸려 있다.
#     막대를 5 mm 바깥에서 밀어 턱을 걸고, 스터드를 꽂으면 비켜날 수 없어 턱이 풀리지 않는다.
import io
import math
from functools import lru_cache

import core as K
import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep

NO = 152
NAME = "타원 그리개"
MODEL = "m152"
DEG = math.pi / 180.0

# ═════════════════ 모델 값(× 50) ═════════════════
A_ = 1.3 * K.UNIT                   # 긴 반축 65
B_ = 0.9 * K.UNIT                   # 짧은 반축 45
D_ = A_ - B_                        # 스터드 사이 20
M_O = (0.0, 1.7 * K.UNIT)           # 모델 십자 가운데 (0, 85)
O_H = "K9"
O = K.hole(O_H)                     # (0, 100)
PHI_FIG = 137.0                     # 판화 자세

# ═════════════════ 손잡이와 앞뒤(z) 쌓기 ═════════════════
SK_BACK = K.BOARD_T + 2.0
PEG_SK, HAND_SK = 50, 40
FINGER_D, FINGER_LEN = 16.0, 15.0
FINGER_GAP = 13.2
Z_TIP0 = 0.4                        # 막대 끝 밑면(손잡이를 뒤로 누르면 뒤판에 받쳐짐)
H_BOT = 4.4                         # 손잡이 구멍 바닥
HANDLE_TIP = H_BOT + HAND_SK        # 44.4
Z_HAND = HANDLE_TIP - FINGER_LEN / 2   # 손가락 가운데 높이 36.9

T_RING = 3.0                        # 타원 선 고리 두께
LINE_D, LINE_W = 0.8, 1.6           # 새긴 선 깊이·폭
T_SHOE = 3.6
AX_G = 0.3                          # 발 앞뒤 놀음
T_LAY = T_SHOE + AX_G               # 한 층 두께 3.9
Z_H0 = 31.9                         # 가로 발이 얹히는 높이
Z_V0 = Z_H0 + T_LAY                 # 받침 앞면 = 세로 발이 얹히는 높이 = 덮개 뒷면 35.8
Z_LIP = Z_V0 + T_LAY                # 덮개 앞판 뒷면 39.7
T_LIP = 3.3
Z_LID1 = Z_LIP + T_LIP              # 덮개 앞면 43.0
Z_BAR0 = Z_LID1 + 0.3               # 막대 뒷면 43.3
T_BAR = 9.0
Z_BAR1 = Z_BAR0 + T_BAR             # 52.3
Z_NIB = T_RING + 0.9                # 연필 끝 3.9
ZC_H, ZC_V = Z_H0 + T_SHOE / 2, Z_V0 + T_SHOE / 2      # 발 가운데 높이 33.7, 37.6

# ═════════════════ 스터드·미끄럼 발 ═════════════════
R_ST = 4.5                          # 스터드 반지름
ST_CL = 0.2                         # 스터드와 발 구멍 틈(한쪽)
SW = R_ST + ST_CL + 2.0             # 발 반폭 6.7
LV, LH = 13.6, 16.0                 # 세로 발·가로 발 반길이
TAP_L, TAP_D, TAP_C = 2.0, 0.15, 0.5  # 발 끝 옆면을 살짝 좁힘(길이, 깊이), 모서리 깎기
RAMP_L, RAMP_H = 1.6, 0.8           # 발 끝 위아래 비탈(가로 길을 건널 때 턱에 안 걸리게)
CL = 0.2                            # 길 옆 틈(한쪽)
ST_TIP = 0.5                        # 스터드 끝의 가는 곳 길이
STV0, STH0 = Z_V0 + 0.4, Z_H0 + 0.4      # 스터드 뒤 끝 36.2, 32.3

# ═════════════════ 받침·덮개 ═════════════════
CH_W = SW + CL                      # 길 반폭 6.9
CHV_L, CHH_L = D_ + LV + 0.6, D_ + LH + 0.6      # 길 끝 34.2, 36.6
GR_W = R_ST + 0.6                   # 스터드만 지나가는 홈 반폭
GR_L = D_ + GR_W + 0.3              # 홈 끝
RF = 0.4                            # 길 모서리 둥글림
WAY_WALL = 5.0                      # 받침 가로 길 옆 벽
PEGS = [(-30.0, 20.0), (30.0, 20.0), (-50.0, 0.0), (50.0, 0.0), (-30.0, -20.0), (30.0, -20.0)]
PEG_H = tuple(K.name_of(O[0] + x, O[1] + y) for x, y in PEGS)
PEG_R = 5.2
WALL_T = 2.4                        # 둘레 벽
RIB_T = 3.0                         # 발이 얹히는 갈비
RING_HW = 4.0                       # 선 고리 반폭
RIM_GAP, WALL_GAP = 1.2, 1.0        # 덮개 테두리와 다리, 둘레 벽과 턱 사이

# ═════════════════ 막대 ═════════════════
W_BAR = 15.0                        # 반폭(모델 5.25)
T_TAIL = -9.0
T_R0 = 61.5                         # 꺾인 다리 안쪽 면
RIS = 6.0                           # 다리 두께
T_R1 = T_R0 + RIS
TOE = 3.5                           # 턱이 안쪽으로 나온 길이
TOE_T = 3.5
Z_TOE1 = Z_LIP - 0.3                # 턱 앞면
T_HD = 90.0                         # 손잡이 자리(세로 홈 스터드에서)
T_END = T_HD + 5.0
END_C = 8.0                         # 막대 끝 모서리 깎기
Z_LOW1 = 13.6                       # 낮은 곳 앞면
Z_LOW0 = 6.0                        # 연필 쪽 뒷면
NIB_R0, NIB_R1 = 3.5, 1.5
PEG_TOP = PEG_SK - SK_BACK          # 42.0

HOLE_ST = R_ST + 0.075              # 막대의 스터드 구멍 반지름(꼭 끼움)
T_BR, W_BR = 3.0, 4.3               # 스터드 짝의 다리 두께, 반폭(스터드 옆면과 나란히 출력판에 닿음)
Z_BR1 = Z_BAR1 + T_BR               # 55.3

# ═════════════════ 기준 ═════════════════
HAND_N = 10.0
HOLD_N = 50.0                       # 다른 손이 막대를 집어 버티는 힘의 한계(n139·n125 와 같음: 2 × 마찰 0.5 × 집는 힘 50 뉴턴). 넘으면 막대가 손에서 미끄러져 더 안 커짐
SIG_LAYER, SIG_PLATE, SIG_SK = 9.09, 13.6, 31.8
PEG_PULL = 13.6
PINCH_MAX = 31.8
MU_LIST = (0.2, 0.3, 0.5)
LOCK_NEED = 0.77
Z_OFF = FINGER_LEN / 2              # 손 힘이 손가락 끝이나 뿌리로 치우치는 거리 7.5

SKEWERS = [
    dict(len=PEG_SK, count=6, use="덮개와 받침을 지나 뒤판에 꽂아요(덮개와 받침을 붙잡음)", at=list(PEG_H)),
    dict(len=HAND_SK, count=1, use="손잡이(가로막대 끝 구멍)", at=[]),
]
RINGS = {2: 0, 4: 0}
BUY = []


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=96, x=0.0, y=0.0):
    return Point(x, y).buffer(r, max(n // 4, 4))


def _slices(g):
    return [p for p in (g.geoms if hasattr(g, "geoms") else [g]) if not p.is_empty and p.geom_type == "Polygon"]


def _sk(x, y, z0, z1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(z1 - z0, r, r, 32).translate((x, y, z0))


def _box3(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _dist(a, b, search=40.0):
    return float(a.min_gap(b, search))


def cone(r0, r1, z0, z1, n=64):
    return mf.Manifold.cylinder(z1 - z0, r0, r1, n).translate((0.0, 0.0, z0))


def ellipse(a, b, n=360):
    return Polygon([(a * math.cos(2 * math.pi * i / n), b * math.sin(2 * math.pi * i / n)) for i in range(n)])


# ═════════════════ 움직임(모델 trammel152 와 같은 식) ═════════════════
def pose(phi):
    """막대 각(도) → 세로 홈 스터드, 가로 홈 스터드, 연필(십자 가운데가 원점)"""
    c, s = math.cos(phi * DEG), math.sin(phi * DEG)
    return (0.0, -D_ * s), (D_ * c, 0.0), (A_ * c, B_ * s)


def on_bar(phi, t, w=0.0):
    """막대 위 자리(길이 t, 폭 w) → 십자 가운데가 원점인 좌표"""
    c, s = math.cos(phi * DEG), math.sin(phi * DEG)
    return (t * c - w * s, (t - D_) * s + w * c)


def to_bar(g, phi):
    """십자 가운데가 원점인 평면 모양을 막대 좌표로 옮김"""
    return affinity.rotate(affinity.translate(g, 0.0, D_ * math.sin(phi * DEG)), -phi, origin=(0, 0))


# ═════════════════ 평면 모양 ═════════════════
def shoe_plan(ln):
    """미끄럼 발(긴 쪽이 x, 끝 2 mm 는 옆면이 살짝 좁아짐)"""
    q = [(ln, SW - TAP_D - TAP_C), (ln - 0.4, SW - TAP_D), (ln - TAP_L, SW)]
    up = q + [(-x, y) for x, y in q[::-1]]
    return Polygon(up + [(-x, -y) for x, y in up])


def shoe_hole():
    return circ(R_ST + ST_CL, 96)


def _round_in(p):
    return p.buffer(RF, 16).buffer(-RF, 16)


def way_h():
    """받침의 가로 길: 세로 스터드가 이 높이까지 안 내려오므로 끊긴 곳이 없음"""
    return box(-CHH_L, -CH_W, CHH_L, CH_W)


def way_v():
    """덮개의 세로 길 + 가로 스터드가 가로질러 지나는 좁은 홈"""
    return _round_in(unary_union([box(-CH_W, -CHV_L, CH_W, CHV_L), box(-GR_L, -GR_W, GR_L, GR_W)]))


def groove_plan():
    """덮개 앞판의 십자 홈(스터드만 지나감)"""
    return _round_in(unary_union([box(-GR_L, -GR_W, GR_L, GR_W), box(-GR_W, -GR_L, GR_W, GR_L)]))


@lru_cache(None)
def swept_inner(t0, gap):
    """막대에서 t0 보다 바깥(반폭 W_BAR)이 한 바퀴 도는 동안 한 번도 지나지 않는 안쪽 껍질을 gap 만큼 들인 모양"""
    leg = box(t0, -W_BAR, t0 + 60.0, W_BAR)
    sw = unary_union([affinity.translate(affinity.rotate(leg, float(p), origin=(0, 0)), *on_bar(p, 0.0)) for p in range(0, 360)])
    inner = Polygon(max(sw.interiors, key=lambda r: Polygon(r).area))
    return inner.buffer(-gap, 32).buffer(-3.0, 32).buffer(3.0, 32).simplify(0.01)


def rim_plan():
    return swept_inner(T_R0, RIM_GAP)


def body_plan():
    """둘레 벽 바깥(턱이 지나는 자리의 안쪽)"""
    return swept_inner(T_R0 - TOE, WALL_GAP)


def wall_plan():
    return body_plan().difference(body_plan().buffer(-WALL_T, 32))


def peg_holes():
    return unary_union([K.fit_hole(*p) for p in PEGS])


def posts():
    return unary_union([circ(PEG_R, 64, *p) for p in PEGS])


def ring_plan():
    return ellipse(A_, B_).exterior.buffer(RING_HW, 16)


@lru_cache(None)
def low_plan():
    """받침 기둥층: 둘레 벽 + 꼬치 기둥과 잇는 살 + 가로 길 밑 사다리(옆 벽 둘과 가로대) + 세로 발이 얹히는 갈비"""
    h = RIB_T / 2
    hb, wl = CH_W + WAY_WALL, CH_W
    rails = [box(-CHH_L - WALL_T, sy * (wl + hb) / 2 - WAY_WALL / 2, CHH_L + WALL_T, sy * (wl + hb) / 2 + WAY_WALL / 2) for sy in (1, -1)]
    rungs = [box(x - WALL_T / 2, -hb, x + WALL_T / 2, hb) for x in np.linspace(-CHH_L - WALL_T / 2, CHH_L + WALL_T / 2, 8)]
    legs = [box(x - WALL_T / 2, 0.0 if y > 0 else y, x + WALL_T / 2, y if y > 0 else 0.0) for x, y in PEGS if y]
    seat = [box(sx * SW / 2 - h, -80, sx * SW / 2 + h, 80) for sx in (1, -1)]
    g = unary_union([wall_plan(), posts(), box(-80, -h, 80, h)] + rails + rungs + legs + seat)
    return g.buffer(0.8, join_style=2).buffer(-0.8, join_style=2).intersection(body_plan())      # 갈비 사이 실 같은 틈은 메움


def floor_plan():
    spokes = unary_union([box(-A_, -6.0, A_, 6.0), box(-6.0, -B_, 6.0, B_)])
    win = unary_union([circ(5.0, 48, sx * 17.0, sy * 20.0) for sx in (1, -1) for sy in (1, -1)] + [circ(4.0, 48, sx * 43.0, sy * 16.0) for sx in (1, -1) for sy in (1, -1)])
    return unary_union([ring_plan(), spokes, body_plan().difference(win), low_plan()])


@lru_cache(None)
def base_local():
    m = K.prism(floor_plan(), 0.0, T_RING)
    m = m + K.prism(low_plan(), T_RING - 0.01, Z_H0)
    m = m + K.prism(low_plan().difference(way_h()), Z_H0 - 0.01, Z_V0)
    m = m - K.prism(ellipse(A_, B_).exterior.buffer(LINE_W / 2, 16), T_RING - LINE_D, T_RING + 1.0)
    return m - K.prism(peg_holes(), -1.0, Z_V0 + 1.0)


@lru_cache(None)
def lid_local():
    m = K.prism(rim_plan().difference(groove_plan()), Z_LIP, Z_LID1) + K.prism(body_plan().difference(way_v()), Z_V0, Z_LIP + 0.01)
    return m - K.prism(peg_holes(), Z_V0 - 1.0, Z_LID1 + 1.0)


@lru_cache(None)
def shoe_local(ln):
    """미끄럼 발(뒷면 z = 0, 두 끝은 위아래로 비탈)"""
    side = Polygon([(-ln, RAMP_H), (-ln + RAMP_L, 0.0), (ln - RAMP_L, 0.0), (ln, RAMP_H), (ln, T_SHOE - RAMP_H), (ln - RAMP_L, T_SHOE), (-ln + RAMP_L, T_SHOE), (-ln, T_SHOE - RAMP_H)])
    m = K.prism(shoe_plan(ln), -1.0, T_SHOE + 1.0) ^ K.prism(side, -20.0, 20.0).transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    return m - K.prism(shoe_hole(), -1.0, T_SHOE + 1.0)


def stud_plan():
    """스터드 자름면: 지름 9 원에서 양옆만 0.2 mm 씩 납작(한쪽이 출력판에 닿음)"""
    return circ(R_ST, 96).intersection(box(-9.0, -W_BR, 9.0, W_BR))


@lru_cache(None)
def studs_local():
    """스터드 짝: 막대 앞면에 얹히는 다리에 둥근 기둥 둘이 뒤로 나온 ㄷ 모양"""
    br = unary_union([stud_plan(), affinity.translate(stud_plan(), D_, 0.0)]).convex_hull
    m = K.prism(br, Z_BAR1, Z_BR1)
    for t, z0 in ((0.0, STV0), (D_, STH0)):                   # 끝은 0.5 씩 가늘게(발 구멍에 잘 들어가게)
        p = affinity.translate(stud_plan(), t, 0.0)
        m = m + K.prism(p, z0 + ST_TIP, Z_BAR1 + 0.5) + K.prism(p.buffer(-0.5), z0, z0 + ST_TIP + 0.01)
    return m


def bar_profile():
    """막대를 옆에서 본 모양(가로 t, 세로 z) — 이대로 눕혀 뽑음(연필 끝은 뺌)"""
    return Polygon([(T_TAIL, Z_BAR0), (T_R0, Z_BAR0), (T_R0, Z_TOE1), (T_R0 - TOE, Z_TOE1), (T_R0 - TOE, Z_TOE1 - TOE_T), (T_R0, Z_TOE1 - TOE_T - TOE), (T_R0, Z_LOW0),
                    (T_HD - 8.5, Z_LOW0), (T_HD - 6.0, Z_LOW0 - 2.5), (T_HD - 6.0, Z_TIP0 + 0.8), (T_HD - 5.2, Z_TIP0), (T_END - 0.8, Z_TIP0), (T_END, Z_TIP0 + 0.8),
                    (T_END, Z_LOW1), (T_R1 + 3.0, Z_LOW1), (T_R1, Z_LOW1 + 3.0), (T_R1, Z_BAR1 - 4.0), (T_R1 - 4.0, Z_BAR1), (T_TAIL, Z_BAR1)])


def bar_outline():
    """앞에서 본 막대 둘레(구멍 없음, 끝 모서리 깎음)"""
    k, w = END_C, W_BAR
    return Polygon([(T_TAIL + 3.0, -w), (T_END - k, -w), (T_END, -w + k), (T_END, w - k), (T_END - k, w), (T_TAIL + 3.0, w), (T_TAIL, w - 3.0), (T_TAIL, -w + 3.0)])


@lru_cache(None)
def bar_local():
    # (t, z, 폭) 으로 뽑은 것을 (t, 폭, z) 로 세움
    m = K.prism(bar_profile(), -W_BAR, W_BAR).transform([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0]])
    m = m ^ K.prism(bar_outline(), -1.0, 80.0)
    m = m + cone(NIB_R1, NIB_R0 + 0.01, Z_NIB, Z_LOW0 + 0.01).translate((A_, 0.0, 0.0))
    for t in (0.0, D_):
        m = m - _sk(t, 0.0, Z_BAR0 - 1.0, Z_BAR1 + 1.0, HOLE_ST)
    return m - _sk(T_HD, 0.0, H_BOT, Z_LOW1 + 1.0, K.FIT_D / 2)


# ═════════════════ 조립 자세 ═════════════════
def at_o(m):
    return m.translate((O[0], O[1], 0.0))


def on_phi(m, phi, dx=0.0, dy=0.0):
    v, _, _ = pose(phi)
    return m.rotate((0.0, 0.0, phi)).translate((O[0] + v[0] + dx, O[1] + v[1] + dy, 0.0))


SHOES = {"세로 발": ("v", LV, Z_V0), "가로 발": ("h", LH, Z_H0)}


def shoe_solid(phi, name, dx=0.0, dy=0.0, dz=0.0, yaw=0.0):
    which, ln, z0 = SHOES[name]
    v, h, _ = pose(phi)
    p = v if which == "v" else h
    return shoe_local(ln).rotate((0.0, 0.0, (90.0 if which == "v" else 0.0) + yaw)).translate((O[0] + p[0] + dx, O[1] + p[1] + dy, z0 + dz))


def handle_local():
    return _sk(T_HD, 0.0, H_BOT, HANDLE_TIP)


def peg_solids():
    return [_sk(*K.hole(h), -SK_BACK, PEG_TOP) for h in PEG_H]


def board_slab():
    return _box3(K.BOARD_X[0], K.BOARD_X[1], K.BOARD_Y[0], K.BOARD_Y[1], -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


@lru_cache(None)
def statics():
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "받침": at_o(base_local()), "덮개": at_o(lid_local())}
    for h, s in zip(PEG_H, peg_solids()):
        st[f"{h} 꼬치"] = s
    return st


def movers(phi, dx=0.0, dy=0.0):
    out = {n: shoe_solid(phi, n) for n in SHOES}
    out.update({"가로막대": on_phi(bar_local(), phi, dx, dy), "스터드 짝": on_phi(studs_local(), phi, dx, dy), "손잡이 꼬치": on_phi(handle_local(), phi, dx, dy)})
    return out


# ═════════════════ 뽑는 자세 ═════════════════
def _floor0(m):
    return m.translate((0.0, 0.0, -m.bounding_box()[2]))


def lid_print():
    return _floor0(lid_local().rotate((180.0, 0.0, 0.0)))


def bar_print():
    return _floor0(bar_local().rotate((90.0, 0.0, 0.0)))

def studs_print():
    return _floor0(studs_local().rotate((90.0, 0.0, 0.0)))


PARTS = [
    dict(file="152-base.stl", label="받침(타원 선 고리 + 둘레 벽 + 가로 길, 한 몸)", count=1, make=lambda: _floor0(base_local()),
         pose="평평한 뒷면을 바닥에 놓아요(서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요)"),
    dict(file="152-lid.stl", label="덮개(열십자 홈이 난 앞판 + 세로 길)", count=1, make=lid_print, pose="매끈한 앞면을 바닥에 놓아요(서포트 없이 뽑혀요)"),
    dict(file="152-shoe-v.stl", label="세로 발(짧은 것)", count=1, make=lambda: shoe_local(LV), pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="152-shoe-h.stl", label="가로 발(긴 것)", count=1, make=lambda: shoe_local(LH), pose="납작하게 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="152-bar.stl", label="가로막대(끝이 뒤로 꺾이고 연필 끝이 달림)", count=1, make=bar_print, pose="옆면을 바닥에 눕혀 뽑아요(서포트 없이 뽑혀요)"),
    dict(file="152-studs.stl", label="스터드 짝(둥근 기둥 둘이 붙은 ㄷ 모양)", count=1, make=studs_print, pose="기둥이 바닥에 눕게 놓아요(서포트 없이 뽑혀요)"),
]


# ═════════════════ 무대 밖 도구 ═════════════════
def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight) and len(tm.split(only_watertight=False)) == 1


def bridge_span(make, dz=0.2, tol=0.25):
    """층마다 아래 층 밖으로 나온(공중에 걸친) 부분의 가장 넓은 폭(mm)과 그 높이(n150 에서 베낌)"""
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


def _rot_axis(m, p, u, deg):
    """점 p 를 지나는 방향 u 축으로 deg 도 돌림(n140 에서 베낌)"""
    ux, uy, uz = np.array(u, float) / np.linalg.norm(u)
    c, s_ = math.cos(deg * DEG), math.sin(deg * DEG)
    R = np.array([[c + ux * ux * (1 - c), ux * uy * (1 - c) - uz * s_, ux * uz * (1 - c) + uy * s_],
                  [uy * ux * (1 - c) + uz * s_, c + uy * uy * (1 - c), uy * uz * (1 - c) - ux * s_],
                  [uz * ux * (1 - c) - uy * s_, uz * uy * (1 - c) + ux * s_, c + uz * uz * (1 - c)]])
    pv = np.array(p, float)
    t = pv - R @ pv
    return m.transform([[R[0, 0], R[0, 1], R[0, 2], t[0]], [R[1, 0], R[1, 1], R[1, 2], t[1]], [R[2, 0], R[2, 1], R[2, 2], t[2]]])


# ═════════════════ 만든 입체를 자른 길·발 ═════════════════
@lru_cache(None)
def way_section(which):
    """만든 입체를 발 가운데 높이에서 잘라 얻은 길 모양(십자 가운데가 든 빈 곳). 세로 길은 가로로 눕혀 돌려줌"""
    m, z = {"h": (base_local(), ZC_H), "v": (lid_local(), ZC_V)}[which]
    for p in _slices(K.D.man_slice(m, z)):
        for r in p.interiors:
            q = Polygon(r)
            if q.contains(Point(0.0, 0.0)):
                return q if which == "h" else affinity.rotate(q, 90, origin=(0, 0))
    raise RuntimeError("길을 못 찾음")


@lru_cache(None)
def shoe_section(ln):
    p = max(_slices(K.D.man_slice(shoe_local(ln), T_SHOE / 2)), key=lambda g: g.area)
    return Polygon(p.exterior)


S_STEP, YAW_STEP = 0.5, 0.2


@lru_cache(None)
def contact_table(which):
    """발이 길의 자리 s 에 있을 때, 놀음 안에서 비틀리고(0.2도씩) 옆으로 끝까지 밀린 모든 자세와 그때 벽에 닿는 점·벽이 미는 방향.
    {s: [(비틀림, 옆 자리, ((rx, ry, nx, ny), ...))]}"""
    way, sh = way_section(which), shoe_section(LH if which == "h" else LV)
    ok = prep(way.buffer(1e-6))
    cross = which == "v"                                   # 가로 스터드가 지나는 홈 때문에 벽이 끊긴 길
    arcs = [(sx * (GR_W + RF), sy * (CH_W + RF)) for sx in (1, -1) for sy in (1, -1)] if cross else []
    vs = list(sh.exterior.coords)[:-1]
    out = {}
    for i in range(int(round(2 * D_ / S_STEP)) + 1):
        s = -D_ + S_STEP * i
        rows = []
        for iy in range(-20, 21):
            yaw = iy * YAW_STEP
            g = affinity.rotate(sh, yaw, origin=(0, 0))
            c, sn = math.cos(yaw * DEG), math.sin(yaw * DEG)
            t0 = next((t for t in [0.0] + [0.04 * q * k for k in range(1, 12) for q in (1, -1)] if ok.contains(affinity.translate(g, s, t))), None)
            if t0 is None:
                continue
            for sg in (1, -1):
                lo, hi = 0.0, 6.0
                for _ in range(13):
                    m = (lo + hi) / 2
                    if ok.contains(affinity.translate(g, s, t0 + sg * m)):
                        lo = m
                    else:
                        hi = m
                t = t0 + sg * lo
                cs = []
                for vx, vy in vs:
                    rx, ry = vx * c - vy * sn, vx * sn + vy * c
                    if (not cross or abs(s + rx) > GR_W + RF * 0.9) and abs(t + ry) > CH_W - 0.03:
                        cs.append((rx, ry, 0.0, -math.copysign(1.0, t + ry)))
                mv = affinity.translate(g, s, t)
                for ax, ay in arcs:
                    p = Point(ax, ay)
                    if mv.distance(p) < RF + 0.03:
                        q = mv.exterior.interpolate(mv.exterior.project(p))
                        nx, ny = q.x - ax, q.y - ay
                        h = math.hypot(nx, ny)
                        cs.append((q.x - s, q.y - t, nx / h, ny / h))
                rows.append((yaw, t, tuple(cs)))
        out[round(s, 3)] = rows
    return out


def shoe_drag(cs, mu, r):
    """닿는 점들(마찰은 모두 진행 반대쪽)만으로 옆 힘 1 과 스터드 둘레 마찰 돌림힘을 버틸 때, 진행(+x)을 막는 힘의 가장 큰 값(점 둘씩 모든 짝)"""
    F = []
    for rx, ry, nx, ny in cs:
        tx, ty = -ny, nx
        if tx > 0:
            tx, ty = -tx, -ty
        gx, gy = nx + mu * tx, ny + mu * ty
        F.append((gx, gy, rx * gy - ry * gx))
    best = 0.0
    for lat in (1.0, -1.0):
        for tq in (1.0, -1.0):
            k = mu
            for _ in range(12):
                T = tq * mu * r * math.sqrt(1.0 + k * k)
                kb = None
                for i in range(len(F)):
                    for j in range(i + 1, len(F)):
                        a, b = F[i], F[j]
                        det = a[1] * b[2] - a[2] * b[1]
                        if abs(det) < 1e-9:
                            continue
                        x, y = (lat * b[2] - T * b[1]) / det, (a[1] * T - a[2] * lat) / det
                        if x >= -1e-9 and y >= -1e-9:
                            v = -(x * a[0] + y * b[0])
                            kb = v if kb is None else max(kb, v)
                if kb is None or abs(kb - k) < 1e-6 or kb > 50.0:
                    break
                k = kb
            if kb is not None:
                best = max(best, k if kb <= 50.0 else kb)
    return best


@lru_cache(None)
def drag_table(which, mu):
    """자리마다 (진행을 막는 힘 ÷ 옆 힘)의 가장 큰 값. 곧게 한쪽 벽에만 닿으면 마찰 계수 그대로"""
    xs, ks = [], []
    for s, rows in contact_table(which).items():
        k, seen = mu, set()
        for _, _, cs in rows:
            key = tuple(tuple(round(v, 1 + (i > 1)) for i, v in enumerate(c)) for c in cs)
            if len(cs) >= 2 and key not in seen:
                seen.add(key)
                k = max(k, shoe_drag(cs, mu, R_ST))
        xs.append(s)
        ks.append(k)
    return np.array(xs), np.array(ks)


# ═════════════════ 힘 셈(막대에 걸리는 힘 전부 — 평면 안과 앞뒤로 기우는 몫) ═════════════════
@lru_cache(None)
def tilt_arm(i):
    """막대 각 i 도에서, 막대가 길이 둘레로 기울려 할 때 버티는 두 줄 사이 거리: (폭 + 쪽이 들릴 때, 폭 − 쪽이 들릴 때).
    들리는 쪽은 덮개 테두리 밑에 걸린 턱의 끝, 눌리는 쪽은 덮개 앞면 위에 있는 막대 모서리(실제 겹친 모양에서 잼)"""
    rim = to_bar(rim_plan(), float(i))
    toe = rim.intersection(box(T_R0 - TOE, -W_BAR, T_R0, W_BAR)).buffer(-0.4).bounds
    top = rim.intersection(box(T_TAIL, -W_BAR, T_R0, W_BAR)).bounds
    return toe[3] - top[1], top[3] - toe[1]


T_TOE = T_R0 - TOE + (TOE - RIM_GAP) / 2                    # 턱이 덮개 테두리에 걸리는 자리(겹친 폭의 가운데)


def toe_pairs(phi, loads):
    """막대에 걸린 힘들 [(높이, (Fx, Fy))](더하면 0)이 막대를 기울이려 할 때 턱·덮개·뒤판이 짝으로 버티는 힘: (길이 둘레 몫, 앞뒤로 숙는 몫)"""
    c, s = math.cos(phi * DEG), math.sin(phi * DEG)
    Ma = sum(z * (F[0] * s - F[1] * c) for z, F in loads)
    Mb = sum(z * (F[0] * c + F[1] * s) for z, F in loads)
    up, dn = tilt_arm(int(phi) % 360)
    # 숙는 몫: 꼬리 쪽이 덮개를 누르면 턱까지, 손잡이 끝이 뒤판을 누르면 턱까지의 거리 가운데 짧은 쪽
    return abs(Ma) / (up if Ma > 0 else dn), abs(Mb) / min(T_TOE - T_TAIL, T_HD - T_TOE)


def turn_forces(phi, dirn, mu, dz=0.0):
    """손잡이를 도는 방향으로 1 뉴턴 밀 때(손 높이가 dz 만큼 치우침): (막는 일 나누기 미는 일, 세로 스터드가 받는 힘, 가로 스터드가 받는 힘, 턱 힘). 1 이상이면 잠김.
    두 발 옆면·두 스터드 둘레·턱과 덮개, 모든 접촉이 같은 마찰. 턱과 덮개의 마찰도 스터드 힘에 되먹임.
    모르는 힘 넷(두 스터드의 벽 힘, 턱의 길이 둘레 몫과 숙는 몫)을 방향 부호 16가지로 나눠 한꺼번에 풀고, 부호가 맞는 답 가운데 가장 나쁜 것. 맞는 답이 없으면 잠김"""
    c, s = math.cos(phi * DEG), math.sin(phi * DEG)
    ic = (D_ * c, -D_ * s)

    def vel(p):
        return (-dirn * (p[1] - ic[1]), dirn * (p[0] - ic[0]))
    v, vt = vel(on_bar(phi, T_HD)), vel(on_bar(phi, T_TOE))
    vv, vtt = math.hypot(*v), math.hypot(*vt)
    t = np.array([v[0] / vv, v[1] / vv])
    d = -np.array([vt[0] / vtt, vt[1] / vtt])
    vV, vH = -dirn * D_ * c, -dirn * D_ * s
    sV, sH = math.copysign(1.0, vV), math.copysign(1.0, vH)
    kV = float(np.interp(-D_ * s * sV, *drag_table("v", mu)))
    kH = float(np.interp(D_ * c * sH, *drag_table("h", mu)))
    up, dn = tilt_arm(int(phi) % 360)
    Lb = min(T_TOE - T_TAIL, T_HD - T_TOE)
    e, n = np.array([c, s]), np.array([-s, c])
    zt = (Z_LIP + Z_LID1) / 2 - Z_HAND                      # 턱 마찰은 테두리 뒷면과 앞면에 절반씩
    zv, zh = ZC_V - Z_HAND, ZC_H - Z_HAND
    best = None
    for a in (1.0, -1.0):
        for b in (1.0, -1.0):
            gV, gH = np.array([-1.0, -sV * kV * a]), np.array([-sH * kH * b, -1.0])      # 벽 힘 1 에 딸린 힘(막대가 받음)
            for p in (1.0, -1.0):
                for q in (1.0, -1.0):
                    G = 2 * mu * d
                    ra, rb = p / (up if p > 0 else dn), q / Lb
                    M = np.array([[gV[0], gH[0], G[0], G[0]], [gV[1], gH[1], G[1], G[1]],
                                  [-ra * zv * gV @ n, -ra * zh * gH @ n, -ra * zt * G @ n - 1.0, -ra * zt * G @ n],
                                  [rb * zv * gV @ e, rb * zh * gH @ e, rb * zt * G @ e, rb * zt * G @ e - 1.0]])
                    r = np.array([-t[0], -t[1], ra * dz * t @ n, -rb * dz * t @ e])
                    try:
                        NV, NH, na, nb = np.linalg.solve(M, r)
                    except np.linalg.LinAlgError:
                        continue
                    if NV * a < -1e-9 or NH * b < -1e-9 or na < -1e-9 or nb < -1e-9:
                        continue
                    RV, RH = abs(NV) * math.hypot(1.0, kV), abs(NH) * math.hypot(1.0, kH)
                    w = (kV * abs(NV) * abs(vV) + kH * abs(NH) * abs(vH) + mu * R_ST * (RV + RH) + mu * 2 * na * vtt + mu * nb * (vtt + vv)) / vv
                    if best is None or w > best[0]:
                        best = (w, RV, RH, na + nb)
    return best or (math.inf,) * 4


@lru_cache(None)
def lock_scan(mu, dz=0.0):
    return max((turn_forces(p + 0.5, d, mu, dz)[0], p + 0.5, d) for p in range(0, 360) for d in (1, -1))


@lru_cache(None)
def lock_mu(dz=0.0):
    lo, hi = 0.3, 1.2
    for _ in range(11):
        m = round((lo + hi) / 2, 4)
        if lock_scan(m, dz)[0] < 1.0:
            lo = m
        else:
            hi = m
    return lo


def side_play(which):
    """발이 길 옆으로 놀 수 있는 가장 큰 거리(모든 자리)와 비틀림"""
    tb = contact_table(which)
    return max(abs(t) for rows in tb.values() for _, t, _ in rows), max(abs(y) for rows in tb.values() for y, _, _ in rows)


def round_stud_play():
    """원본처럼 발 없이 둥근 스터드만 꼭 맞는 폭의 한 층 십자 홈에 있을 때, 십자 가운데에서 옆으로 샐 수 있는 거리(10 mm 까지 봄)"""
    w = R_ST + CL
    cr = unary_union([box(-40, -w, 40, w), box(-w, -40, w, 40)])
    ok = prep(cr.buffer(1e-6))
    t = 0.0
    while t < 10.0 and ok.contains(circ(R_ST, 64, 0.0, t + 0.05)):
        t += 0.05
    return t


@lru_cache(None)
def play_xy():
    """만든 입체에서 잰 놀음: (스터드와 발 구멍의 반지름 틈, 발과 길의 옆 틈)"""
    hr = max(_slices(K.D.man_slice(shoe_local(LH), T_SHOE / 2)), key=lambda g: g.area).interiors[0]
    st = max(_slices(K.D.man_slice(studs_local(), ZC_H)), key=lambda g: g.area)
    return (Polygon(hr).bounds[2] - Polygon(hr).bounds[0] - (st.bounds[2] - st.bounds[0])) / 2, max(side_play(w)[0] for w in ("h", "v"))


@lru_cache(None)
def spin_play(phi):
    """발은 그대로 있고 스터드가 발 구멍 틈(과 길 옆 틈)만큼 움직여 막대가 헛도는 각(도, 양쪽 합)"""
    c0, cl = play_xy()
    room = box(-cl, -cl, cl, cl).buffer(2 * c0, 16)
    v, h, _ = pose(phi)
    lo, hi = 0.0, 10.0
    for _ in range(40):
        m = (lo + hi) / 2
        a = (phi + m) * DEG
        # 두 스터드가 저마다 발 구멍 틈 c0 안, 세로 발은 가로로·가로 발은 세로로 cl 만큼 놂: 막대 방향 벡터와 원래 사이 벡터의 차이가 그 안
        if room.contains(Point(D_ * math.cos(a) - (h[0] - v[0]), D_ * math.sin(a) - (h[1] - v[1]))):
            lo = m
        else:
            hi = m
    return 2 * lo


# ═════════════════ 손 10 뉴턴(붙잡지 않을 때와 다른 손이 막대를 붙잡을 때) ═════════════════
HOLD_T = tuple(np.linspace(T_TAIL + 1.0, T_R0, 13)) + ((T_R0 + T_R1) / 2, T_END - 4.0)      # 붙잡는 자리(길이): 꼬리 끝부터 다리까지 고르게, 다리, 막대 끝
HOLD_W = (-W_BAR, 0.0, W_BAR)                                                            # 붙잡는 자리(폭): 두 옆면과 가운데
DIRS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1), (0.707, 0.707, 0), (-0.707, 0.707, 0), (0.707, -0.707, 0), (-0.707, -0.707, 0)]


def tip_edges(poly):
    """판 둘레(볼록 껍질)의 변마다 (방향 e, 가장 먼 꼬치가 받는 몫 = 먼 거리 나누기 거리 제곱의 합). 굳은 판이 변을 축으로 들릴 때 꼬치가 거리에 비례해 받음(n134 방식)"""
    pts = list(Polygon(poly).convex_hull.simplify(0.05).exterior.coords)[:-1]
    if not Polygon(pts).exterior.is_ccw:
        pts = pts[::-1]
    E, S = [], []
    for k in range(len(pts)):
        a, b = np.array(pts[k]), np.array(pts[(k + 1) % len(pts)])
        e = (b - a) / np.linalg.norm(b - a)
        ds = [max(float(np.dot(np.array(h) - a, (-e[1], e[0]))), 0.0) for h in PEGS]
        E.append(e)
        S.append(max(ds) / sum(d * d for d in ds))
    return np.array(E), np.array(S)


def peg_pull_multi(poly, loads):
    """판은 납작이 대여 있고 꼬치만 판을 붙잡음(뽑는 힘만, n134 방식). loads = [((x, y, z), (Fx, Fy, Fz))]. 꼬치 하나가 받는 뽑는 힘의 최댓값"""
    pts = list(Polygon(poly).convex_hull.simplify(0.05).exterior.coords)[:-1]
    if not Polygon(pts).exterior.is_ccw:
        pts = pts[::-1]
    Fz = sum(F[2] for _, F in loads)
    best = Fz / len(PEGS) if Fz > 0 else 0.0
    E, S = tip_edges(poly)
    for k in range(len(pts)):
        a = np.array([*pts[k], 0.0])
        e = np.array([*E[k], 0.0])
        M = sum(float(np.dot(e, np.cross(np.array(P, float) - a, np.array(F, float)))) for P, F in loads)
        best = max(best, M * S[k])
    return best


def held_batch(i):
    """막대 i + 0.5 도에서 다른 손이 막대를 붙잡은 모든 경우(자리 45곳, 손 8방향, 마찰 0.2·0.3·0.5 가 0·절반·전부 걸림)를 한꺼번에 풂.
    모르는 힘 셋(두 스터드의 벽 힘, 붙잡은 손의 힘)을 힘·돌림힘 평형으로 풀고 부호가 맞는 답만 남김. 붙잡은 힘이 HOLD_N 을 넘으면 모든 힘을 그만큼 줄임(손이 미끄러짐)"""
    phi = i + 0.5
    c, s = math.cos(phi * DEG), math.sin(phi * DEG)
    V, H, P, ic = np.array([0.0, -D_ * s]), np.array([D_ * c, 0.0]), np.array(on_bar(phi, T_HD)), np.array([D_ * c, -D_ * s])

    def perp(w):
        return np.array([-w[1], w[0]])

    def cr(a, b):
        return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
    M, r, info = [], [], []
    vP = perp(P - ic)
    for d in DIRS:
        if d[2]:
            continue
        F = HAND_N * np.array(d[:2])
        turn = math.copysign(1.0, float(F @ vP))
        a, b = -math.copysign(1.0, turn * perp(V - ic)[1]), -math.copysign(1.0, turn * perp(H - ic)[0])
        for t in HOLD_T:
            for w in HOLD_W:
                Q = np.array(on_bar(phi, t, w))
                u = perp(Q - ic)
                u = u / np.linalg.norm(u)
                for m in sorted({mu * k for mu in MU_LIST for k in (0.0, 0.5, 1.0)}):
                    for sv in (-1, 1):
                        for sh in (-1, 1):
                            fv, fh = np.array([1.0, a * m * sv]), np.array([b * m * sh, 1.0])
                            M.append([[fv[0], fh[0], u[0]], [fv[1], fh[1], u[1]], [0.0, cr(H - V, fh), cr(Q - V, u)]])
                            r.append([-F[0], -F[1], -cr(P - V, F)])
                            info.append((*F, sv, sh, turn, t, w, m, *fv, *fh, *u))
    M, r, info = np.array(M), np.array(r), np.array(info)
    ok = np.abs(np.linalg.det(M)) > 1e-6
    M, r, info = M[ok], r[ok], info[ok]
    x = np.linalg.solve(M, r[..., None])[..., 0]
    ok = (x[:, 0] * info[:, 2] >= -1e-9) & (x[:, 1] * info[:, 3] >= -1e-9) & (x[:, 2] * info[:, 4] <= 1e-9)
    x, info = x[ok], info[ok]
    k = np.minimum(1.0, HOLD_N / np.maximum(np.abs(x[:, 2]), 1e-9))[:, None]
    return dict(raw=np.abs(x[:, 2]), F=info[:, 0:2] * k, V=x[:, :1] * info[:, 8:10] * k, H=x[:, 1:2] * info[:, 10:12] * k, K=x[:, 2:] * info[:, 12:14] * k, t=info[:, 5], w=info[:, 6], mu=info[:, 7])


T_FWD = HAND_N * (T_HD - T_TAIL) / (T_TOE - T_TAIL)          # 손잡이를 앞으로 당길 때 턱이 받는 힘(꼬리가 덮개를 누름)


@lru_cache(None)
def force_report():
    """손 10 뉴턴(10 방향, 손가락 끝이나 뿌리로 7.5 치우침 포함), 막대를 붙잡지 않을 때와 붙잡을 때, 5도마다: 스터드·붙잡은 힘·턱·꼬치 뽑힘·막대 돌림힘의 최댓값"""
    out = dict(RV=(0.0, ""), RH=(0.0, ""), K=0.0, raw=0.0, peg=(0.0, ""), lid=(0.0, ""), toe=(0.0, ""), tors=0.0, leg=0.0, plane=0.0)

    def put(k, v, s):
        if v > out[k][0]:
            out[k] = (float(v), s)
    E, S = tip_edges(floor_plan())
    El, Sl = tip_edges(body_plan())
    for i in range(0, 360, 5):
        phi = i + 0.5
        c, s = math.cos(phi * DEG), math.sin(phi * DEG)
        e, n = np.array([c, s]), np.array([-s, c])
        P, Tl, To = on_bar(phi, T_HD), on_bar(phi, T_TAIL), on_bar(phi, T_TOE)
        up, dn = tilt_arm(i)
        for d in DIRS:
            put("peg", peg_pull_multi(floor_plan(), [((*P, Z_HAND + Z_OFF), [HAND_N * v for v in d])]), f"막대 {i}도, 붙잡지 않고")
        put("lid", peg_pull_multi(body_plan(), [((*To, 0.0), (0, 0, T_FWD)), ((*Tl, 0.0), (0, 0, HAND_N - T_FWD))]), f"막대 {i}도, 손잡이를 앞으로 당길 때")
        put("toe", T_FWD, "손잡이를 앞으로 당길 때")
        for mu in MU_LIST:
            for dn_ in (1, -1):
                for dz in (-Z_OFF, 0.0, Z_OFF):
                    _, RV, RH, N = turn_forces(phi, dn_, mu, dz)
                    put("RV", HAND_N * RV, f"막대 {i}도, 그냥 돌릴 때")
                    put("RH", HAND_N * RH, f"막대 {i}도, 그냥 돌릴 때")
                    put("toe", HAND_N * N, f"막대 {i}도, 그냥 돌릴 때")
        h = held_batch(i)
        out["K"], out["raw"] = max(out["K"], float(np.hypot(*h["K"].T).max())), max(out["raw"], float(h["raw"].max()))

        def tag(j):
            return f"막대 {i}도, 세로 스터드에서 {h['t'][j]:.0f} mm 자리를 붙잡을 때"
        for k, nm in (("RV", "V"), ("RH", "H")):
            v = np.hypot(*h[nm].T)
            put(k, v.max(), tag(int(v.argmax())))
        zks = [np.where(h["t"] < T_R0 + 0.1, (Z_BAR0 + Z_BAR1) / 2, np.where(h["t"] < T_R1, z, Z_LOW1 / 2)) for z in (Z_BAR1, Z_LOW0)]      # 다리는 위 끝이나 아래 끝을 붙잡음
        for zk in zks:
            for zh in (Z_HAND - Z_OFF, Z_HAND, Z_HAND + Z_OFF):
                T = zh * h["F"] + zk[:, None] * h["K"]                                   # Σ 높이 × 힘(바깥에서 들어온 것)
                v = (np.outer(T[:, 0], E[:, 1]) - np.outer(T[:, 1], E[:, 0])) @ np.diag(S)
                j = np.unravel_index(v.argmax(), v.shape)
                put("peg", v[j], tag(j[0]))
                U = T + ZC_V * h["V"] + ZC_H * h["H"]                                    # 막대를 기울이려 하는 몫
                Ma, Mb = U @ np.array([s, -c]), U @ e
                N = np.abs(Ma) / np.where(Ma > 0, up, dn) + np.abs(Mb) / min(T_TOE - T_TAIL, T_HD - T_TOE)
                put("toe", N.max(), tag(int(N.argmax())))
                out["tors"] = max(out["tors"], float(np.abs(Ma).max()))
                # 덮개를 들어 올리는 몫: 세로 스터드가 세로 길을 미는 힘 + 턱과 막대가 짝으로 덮개를 비트는 힘(방향을 가장 나쁘게 더함)
                Uv = (ZC_V - Z_V0) * np.hypot(*h["V"].T) + np.abs(Ma) + np.abs(Mb)
                put("lid", (Uv.max() * Sl.max()), tag(int(Uv.argmax())))
        lg = np.abs(h["t"] - (T_R0 + T_R1) / 2) < 0.1
        out["leg"] = max(out["leg"], float(np.hypot(*h["K"][lg].T).max()))
        out["plane"] = max(out["plane"], float(np.max(np.hypot(*h["F"].T) * (T_HD - D_) + np.hypot(*h["K"].T) * np.maximum(h["t"] - D_, 0.0))))
    return out


def sect_mod(poly):
    """자름면의 단면 계수(가로축 둘레, 세로축 둘레). glm 이 짠 함수를 네모 단면으로 견주어 본 뒤 옮김"""
    from shapely.geometry.polygon import orient
    A = Sx = Sy = Ix = Iy = 0.0
    pts = []
    for g in _slices(poly):
        for ring in [orient(g).exterior] + list(orient(g).interiors):
            v = np.asarray(ring.coords)[:, :2]
            x, y, xn, yn = v[:-1, 0], v[:-1, 1], v[1:, 0], v[1:, 1]
            cr = x * yn - xn * y
            A += 0.5 * cr.sum()
            Sx += ((x + xn) * cr).sum() / 6.0
            Sy += ((y + yn) * cr).sum() / 6.0
            Ix += ((y * y + y * yn + yn * yn) * cr).sum() / 12.0
            Iy += ((x * x + x * xn + xn * xn) * cr).sum() / 12.0
            pts.append(v)
    xc, yc = Sx / A, Sy / A
    p = np.vstack(pts)
    return float((Ix - A * yc * yc) / np.abs(p[:, 1] - yc).max()), float((Iy - A * xc * xc) / np.abs(p[:, 0] - xc).max())


@lru_cache(None)
def stress_report():
    """힘이 지나가는 길 전체의 응력(1 제곱밀리미터당 뉴턴): {이름: (값, 한도)}. 단면은 만든 입체를 잘라 잼"""
    fr = force_report()
    RV, RH, toe = fr["RV"][0], fr["RH"][0], fr["toe"][0]
    b = 2 * W_BAR

    def tors(T, x, y):
        y, x = sorted((x, y))
        return T * (3.0 + 1.8 * y / x) / (x * y * y)
    s2 = _slices(K.D.man_slice(studs_local(), (Z_BAR0 + Z_LID1) / 2))
    ws = min(min(sect_mod(g)) for g in s2)
    out = {"세로 스터드": (RV * (Z_BAR0 - ZC_V) / ws, SIG_PLATE), "가로 스터드": (RH * (Z_BAR0 - ZC_H) / ws, SIG_PLATE)}
    # 막대: 스터드 구멍 자리(평면 안 굽힘 + 앞뒤 굽힘 + 비틀림), 다리, 낮은 팔, 턱
    hole = 2 * HOLE_ST
    w_lat, w_v = T_BAR * (b ** 3 - hole ** 3) / (6.0 * b), (b - hole) * T_BAR ** 2 / 6.0
    sg = fr["plane"] / w_lat + max(fr["tors"], abs(T_FWD - HAND_N) * (D_ - T_TAIL)) / w_v
    out["막대 스터드 구멍"] = (math.hypot(sg, math.sqrt(3) * tors(fr["tors"], b - hole, T_BAR)), SIG_PLATE)
    zf = Z_HAND + Z_OFF
    leg = (HAND_N * (T_HD - T_R0) + max(HAND_N * (zf - Z_LOW1), fr["leg"] * (Z_BAR1 - Z_LOW0))) / (b * RIS ** 2 / 6.0)
    out["꺾인 다리"] = (math.hypot(leg, math.sqrt(3) * tors(HAND_N * (T_HD - T_R0), b, RIS)), SIG_PLATE)
    arm = HAND_N * math.hypot(T_HD - T_R1, zf - Z_LOW0) / (b * (Z_LOW1 - Z_LOW0) ** 2 / 6.0)
    out["낮은 팔"] = (math.hypot(arm, math.sqrt(3) * tors(HAND_N * (zf - Z_LOW0), b, Z_LOW1 - Z_LOW0)), SIG_PLATE)
    we = 8.0                                               # 턱 힘이 한쪽 끝에 몰릴 때 버티는 폭
    out["턱"] = (toe * TOE / (we * TOE_T ** 2 / 6.0), SIG_PLATE)
    out["덮개 테두리"] = (toe * (TOE - RIM_GAP + WALL_GAP) / (we * T_LIP ** 2 / 6.0), SIG_PLATE)
    # 받침: 가로 길 옆 벽(가로대 위로 솟은 벽이 층 사이로 굽음), 받침 전체(바닥 위 자름면이 층 사이로 굽음)
    out["가로 길 옆 벽"] = (RH * (ZC_H - Z_H0) / (2 * (LH - TAP_L) / 2 * WAY_WALL ** 2 / 6.0), SIG_LAYER)
    wx, wy = sect_mod(low_plan().difference(peg_holes()))
    out["받침 밑동"] = (math.hypot(RV, RH) * Z_V0 / min(wx, wy), SIG_LAYER)
    # 발: 스터드가 발 옆 벽을 길 벽에 대고 누름(눌림), 막대 구멍 눌림
    out["발 눌림"] = (max(RV, RH) / (2 * R_ST * 0.7 * (T_SHOE - 0.4)), SIG_PLATE)
    Mh = max(RV * (Z_BAR0 - ZC_V), RH * (Z_BAR0 - ZC_H))
    out["막대 구멍 눌림"] = ((6 * Mh / T_BAR ** 2 + 4 * max(RV, RH) / T_BAR) / (2 * R_ST), SIG_PLATE)
    out["손잡이 꼬치"] = (HAND_N * (zf - Z_LOW1) / (math.pi * K.SKEWER_D ** 3 / 32.0), SIG_SK)
    return out


# ═════════════════ 기울기 ═════════════════
@lru_cache(None)
def tilt_report():
    """가로막대를 덮개·턱·뒤판이 막을 때까지 실제로 기울임(막대 길이 방향·가로 방향·비스듬한 네 축 양쪽, 앞뒤로 0.05 mm 씩 옮겨 가장 많이 기우는 자리).
    그 자세에서 막대가 받침·꼬치에, 스터드가 홈·길 벽에 닿는지, 연필 끝·손잡이가 얼마나 움직이는지"""
    st = statics()
    stop = [st["덮개"], st["뒤판"]]
    other = [st[k] for k in st if k not in ("덮개", "뒤판", "바닥판")]
    studs = studs_local()
    res = dict(deg=0.0, hit=0.0, nib=0.0, hand=0.0, lift=0.0)
    for phi in (0.0, 45.0, 90.0, 137.0, 200.0, 270.0):
        body = on_phi(bar_local(), phi)
        q = on_bar(phi, D_)
        piv = (O[0] + q[0], O[1] + q[1], Z_BAR0)
        for k in range(8):
            a = (phi + 45.0 * k) * DEG
            u = (math.cos(a), math.sin(a), 0.0)
            best = (0.0, 0.0)
            for iz in range(-8, 9):
                dz = 0.05 * iz

                def free(deg):
                    m = _rot_axis(body, piv, u, deg).translate((0.0, 0.0, dz))
                    return all(_vol(m, o) < 0.005 for o in stop)
                if not free(best[0] + 0.02):
                    continue
                lo, hi = best[0], 8.0
                for _ in range(9):
                    m = (lo + hi) / 2
                    if free(m):
                        lo = m
                    else:
                        hi = m
                best = (lo, dz)
            deg, dz = best
            m = _rot_axis(body, piv, u, deg).translate((0.0, 0.0, dz))
            res["deg"] = max(res["deg"], deg)
            res["hit"] = max(res["hit"], max(_vol(m, o) for o in other))
            sm = _rot_axis(on_phi(studs, phi), piv, u, deg).translate((0.0, 0.0, dz))
            res["hit"] = max(res["hit"], _vol(sm, st["덮개"]), _vol(sm, st["받침"]))

            def moved(p):
                pr = np.array(p) - np.array(piv)
                uu = np.array(u)
                c, s_ = math.cos(deg * DEG), math.sin(deg * DEG)
                return pr * c + np.cross(uu, pr) * s_ + uu * np.dot(uu, pr) * (1 - c) - pr + np.array([0, 0, dz])
            nb = on_bar(phi, A_)
            dn = moved((O[0] + nb[0], O[1] + nb[1], Z_NIB))
            nrm = np.array([nb[0] / A_ ** 2, nb[1] / B_ ** 2])
            nrm = nrm / np.linalg.norm(nrm)
            res["nib"] = max(res["nib"], abs(float(np.dot(dn[:2], nrm))))
            hd = on_bar(phi, T_HD)
            res["hand"] = max(res["hand"], float(np.hypot(*moved((O[0] + hd[0], O[1] + hd[1], Z_HAND))[:2])))
            for t, z in ((0.0, STV0), (D_, STH0)):
                sp = on_bar(phi, t)
                res["lift"] = max(res["lift"], float(moved((O[0] + sp[0], O[1] + sp[1], z))[2]))
    return res


@lru_cache(None)
def shoe_dip():
    """세로 발이 받침의 가로 길(끊긴 곳)을 건널 때 앞 끝이 덮개 밑 틈만큼 숙어 들어가는 깊이의 최댓값(발 옆모습을 실제로 돌려 잼). 발 끝 비탈 높이보다 작아야 턱에 안 걸림"""
    side = K.D.man_slice(shoe_local(LV).rotate((90.0, 0.0, 0.0)), 0.0).buffer(0)
    side = unary_union([side, side.minimum_rotated_rectangle.buffer(-RAMP_H)])          # 가운데 구멍 자리 메움
    if side.bounds[1] < -1.0:
        side = affinity.scale(side, 1, -1, origin=(0, 0))
    solid = unary_union([box(CH_W, -9.0, 60.0, 0.0), box(-60.0, -9.0, -CH_W, 0.0), box(-60.0, T_LAY, 60.0, 9.0)])
    worst = 0.0
    for k in range(0, 81):
        g = affinity.translate(side, -D_ + 0.5 * k, 0.0)
        for ex in (-CH_W, CH_W):
            for sg in (1, -1):
                lo, hi = 0.0, 12.0
                for _ in range(12):
                    m = (lo + hi) / 2
                    if affinity.rotate(g, sg * m, origin=(ex, 0.0)).intersection(solid).area < 1e-3:
                        lo = m
                    else:
                        hi = m
                worst = max(worst, -affinity.rotate(g, sg * lo, origin=(ex, 0.0)).bounds[1])
    return worst


# ═════════════════ 만든 입체에서 잰 값 ═════════════════
@lru_cache(None)
def bar_measure():
    """막대 입체를 잘라 잰 (두 스터드 구멍 사이, 연필 끝 자리, 손잡이 구멍 자리, 스터드 짝의 두 기둥 사이) — 세로 스터드 구멍에서"""
    top = max(_slices(K.D.man_slice(bar_local(), (Z_BAR0 + Z_BAR1) / 2)), key=lambda g: g.area)
    hs = sorted(Polygon(r).centroid.x for r in top.interiors)
    nib = [g for g in _slices(K.D.man_slice(bar_local(), Z_NIB + 0.3)) if g.centroid.x < T_HD - 10.0][0].centroid.x
    low = [g for g in _slices(K.D.man_slice(bar_local(), 8.0)) if g.interiors][0]
    ss = sorted(g.centroid.x for g in _slices(K.D.man_slice(studs_local(), (Z_BAR0 + Z_LID1) / 2)))
    return hs[1] - hs[0], nib - hs[0], Polygon(low.interiors[0]).centroid.x - hs[0], ss[1] - ss[0]


@lru_cache(None)
def pen_error():
    """놀음 안에서 스터드가 옆으로 끝까지 밀릴 때 연필이 타원에서 벗어나는 거리(가로는 세로 스터드가 옆으로 논 만큼, 세로는 가로 스터드가 위아래로 논 만큼 그대로 옮겨짐)"""
    e = sum(play_xy())
    worst = 0.0
    el = ellipse(A_, B_, 1440).exterior
    for i in range(72):
        p = pose(5.0 * i)[2]
        for ex in (-e, e):
            for ey in (-e, e):
                worst = max(worst, el.distance(Point(p[0] + ex, p[1] + ey)))
    return worst


@lru_cache(None)
def toe_cover():
    """턱이 덮개 테두리 밑에 겹친 넓이(가장 작을 때)와, 덮개 테두리와 다리·둘레 벽과 턱 사이 틈의 (가장 좁은, 가장 넓은) 값"""
    toe, leg = box(T_R0 - TOE, -W_BAR, T_R0, W_BAR), box(T_R0, -W_BAR, T_R1, W_BAR)
    a, g1, g2 = 9e9, [], []
    for i in range(180):
        phi = 2.0 * i
        mv = lambda g: affinity.translate(affinity.rotate(g, phi, origin=(0, 0)), *on_bar(phi, 0.0))
        a = min(a, mv(toe).intersection(rim_plan()).area)
        g1.append(mv(leg).distance(rim_plan()))
        g2.append(mv(toe).distance(body_plan()))
    return a, (min(g1), max(g1)), (min(g2), max(g2))


def _sk_totals():
    tot = {}
    for s_ in SKEWERS:
        tot[s_["len"]] = tot.get(s_["len"], 0) + s_["count"]
    return tot


def assembly_paths():
    """조립 차례대로(막대 각 0도) 실제 입체를 옮기며 이미 놓인 것과 겹친 부피"""
    st, mv = statics(), movers(0.0)
    q, placed = {}, [st["뒤판"], st["바닥판"]]

    def put(nm, m, path):
        q[nm] = max(_vol(m.translate(p), o) for p in path for o in placed)
        placed.append(m)
    down = [(0, 0, z) for z in (40.0, 20.0, 8.0, 4.0, 2.0, 1.0, 0.0)]
    for nm in ("받침", "가로 발", "세로 발", "덮개"):
        put(nm, st[nm] if nm in st else mv[nm], down)
    slab = placed.pop(0)                                  # 꼬치는 뒤판 구멍으로 들어감(뒤판 입체에는 구멍을 안 팠음)
    for h in PEG_H:
        put(f"{h} 꼬치", st[f"{h} 꼬치"], down)
    placed.insert(0, slab)
    out = TOE + 1.0
    put("가로막대", mv["가로막대"], [(out, 0, z) for z in (50.0, 30.0, 15.0, 8.0, 4.0, 2.0, 0.0)] + [(out * k / 10.0, 0, 0) for k in range(10, -1, -1)])
    put("스터드 짝", mv["스터드 짝"], down)
    put("손잡이 꼬치", mv["손잡이 꼬치"], down)
    return q


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    st0 = statics()

    # 1 자리
    ok = all(math.dist(K.hole(h), (O[0] + x, O[1] + y)) < 1e-9 for h, (x, y) in zip(PEG_H, PEGS))
    rows.append(K.row(f"받침 꼬치 여섯 개가 뒤판 구멍 자리({', '.join(PEG_H)})에 있고 십자 가운데가 {O_H}", ok, f"십자 가운데 ({O[0]:g}, {O[1]:g}), 모델보다 {O[1] - M_O[1]:g} mm 위"))

    # 2 치수
    d1, d2, d3, d4 = bar_measure()
    sh = way_section("h").bounds[2] - shoe_section(LH).bounds[2]
    sv = way_section("v").bounds[2] - shoe_section(LV).bounds[2]
    rows.append(K.row("막대 치수가 모델과 같음(입체를 잘라 구멍·연필 끝 가운데를 잼): 스터드 사이 20, 세로 스터드에서 연필까지 65(긴 반축), 가로 스터드에서 연필까지 45(짧은 반축). 발이 길 끝에 안 닿고 위아래·좌우 20 mm 씩 오감",
                      max(abs(d1 - D_), abs(d4 - D_), abs(d2 - A_), abs(d2 - d1 - B_)) < 0.02 and sv >= D_ + 0.3 and sh >= D_ + 0.3,
                      f"막대 구멍 사이 {d1:.2f}, 스터드 짝의 두 기둥 사이 {d4:.2f}, 연필까지 {d2:.2f}·{d2 - d1:.2f}, 손잡이까지 {d3:.2f} mm. 발이 갈 수 있는 거리 세로 {sv:.1f}, 가로 {sh:.1f} mm(쓰는 거리 20)"))

    # 3 연필 자리
    tl = tilt_report()
    pe = pen_error()
    room = RING_HW - NIB_R1
    rows.append(K.row("연필이 타원 선을 따라감: 스터드가 발 구멍 틈과 길 옆 틈만큼 옆으로 놀고(입체를 잘라 잰 틈), 가로막대가 덮개 틈만큼 기운 몫(실제 입체를 기울여 잼)을 더해도 연필 끝이 선이 새겨진 고리 밖으로 나가지 않음",
                      pe + tl["nib"] < room / 1.5, f"옆 놀음으로 {pe:.2f} mm, 기울어서 {tl['nib']:.2f} mm, 더해서 {pe + tl['nib']:.2f} mm 까지 선에서 벗어날 수 있음(고리 안에 남는 거리 {room:.1f} mm)"))

    # 4 옆으로 안 샘
    rp = round_stud_play()
    pl = {w: side_play(w) for w in ("h", "v")}
    sm = max(v[0] for v in pl.values())
    rows.append(K.row("십자 가운데를 지날 때 스터드가 옆 홈으로 새지 않음: 만든 입체를 자른 길과 발로, 모든 자리(0.5 mm 마다)·모든 비틀림(0.2도마다)에서 발이 옆으로 놀 수 있는 거리가 0.5 mm 아래. 그래서 거꾸로·여러 바퀴 돌려도 같은 길만 감",
                      sm < 0.5, f"발이 옆으로 노는 거리 가장 큼 {sm:.2f} mm, 비틀림 {max(v[1] for v in pl.values()):.1f}도. 견주어 보면 발 없이 둥근 스터드만 쓰면 가운데에서 옆으로 {rp:.0f} mm 넘게 샘"))

    # 5 잠김
    lm = {dz: lock_mu(dz) for dz in (0.0, Z_OFF, -Z_OFF)}
    rows.append(K.row("잠기지 않음: 손 힘이 손가락 가운데에 있을 때, 손가락 끝이나 뿌리로 7.5 mm 치우쳐 막대를 기울이려 할 때 모두, 발이 길 안에서 비틀려 모서리에 닿는 자세까지 넣고, 발 옆면·두 스터드 둘레·턱과 덮개 모든 곳에 같은 마찰을 두어 "
                      f"한 바퀴(1도마다)·두 방향을 셈할 때 잠기기 시작하는 마찰 계수가 {LOCK_NEED} 이상", min(lm.values()) >= LOCK_NEED,
                      f"잠기기 시작하는 마찰: 가운데 {lm[0.0]:.3f}, 앞으로 치우침 {lm[Z_OFF]:.3f}, 뒤로 치우침 {lm[-Z_OFF]:.3f}. 미는 일 가운데 마찰이 먹는 몫(셋 가운데 가장 큼): "
                      + ", ".join(f"마찰 {m:g} 에서 {max(lock_scan(m, dz)[0] for dz in lm):.2f}" for m in MU_LIST + (LOCK_NEED,))))

    # 6 겹침
    worst, where, n = 0.0, "없음", 0
    for i in range(36):
        mv = movers(10.0 * i + 3.0)
        ks = list(mv)
        for a in range(len(ks)):
            for nm, o in [(k, mv[k]) for k in ks[a + 1:]] + list(st0.items()):
                v = _vol(mv[ks[a]], o)
                n += 1
                if v > worst:
                    worst, where = v, f"{ks[a]}·{nm}({10 * i + 3}도)"
    fix = ["받침", "덮개"] + [f"{h} 꼬치" for h in PEG_H]
    for a in range(len(fix)):
        for b in range(a + 1, len(fix)):
            v = _vol(st0[fix[a]], st0[fix[b]])
            n += 1
            if v > worst:
                worst, where = v, f"{fix[a]}·{fix[b]}"
    rows.append(K.row("부품끼리 겹침 0: 움직이는 것 다섯(발 둘·막대·스터드 짝·손잡이)과 멈춘 것 모두, 쌍마다 따로, 한 바퀴 36자세", worst < 0.01, f"{n}쌍, 가장 큰 겹침 {worst:.4f} 세제곱 mm({where})"))

    # 7 기울어도
    dip = shoe_dip()
    rows.append(K.row("가로막대가 틈만큼 기울어도 받침·꼬치에, 스터드가 홈에 안 걸림: 6자세에서 여덟 방향으로, 앞뒤로도 옮겨 가며 덮개·턱·뒤판이 막을 때까지 실제 입체를 기울임. 세로 발이 가로 길 위를 건널 때 앞 끝이 숙어도 끝 비탈이 턱보다 높아 안 걸림",
                      tl["hit"] < 0.01 and dip < RAMP_H - 0.2, f"막대가 가장 많이 {tl['deg']:.2f}도 기울고, 그때 겹친 부피 {tl['hit']:.4f} 세제곱 mm. 세로 발 끝이 숙는 깊이 {dip:.2f} mm(비탈 높이 {RAMP_H:g})"))

    # 8 안 빠짐
    ta, g1, g2 = toe_cover()
    bite_v, bite_h = (Z_V0 + T_SHOE) - (STV0 + ST_TIP + tl["lift"]), (Z_H0 + T_SHOE) - (STH0 + ST_TIP + tl["lift"])
    rows.append(K.row("앞으로 안 빠짐: 막대 다리 안쪽 턱이 덮개 테두리 밑에 한 바퀴 내내(2도마다) 걸려 있고, 막대가 틈만큼 들려도 두 스터드가 발 속에 2 mm 넘게 남음(끝의 가는 0.5 mm 는 뺌)",
                      ta >= 15.0 and min(bite_v, bite_h) >= 2.0 and Z_LIP - Z_TOE1 > 0.2, f"겹친 넓이 가장 작을 때 {ta:.0f} 제곱 mm, 막대가 스터드 자리에서 {tl['lift']:.2f} mm 들릴 때 남는 길이 세로 {bite_v:.1f}, 가로 {bite_h:.1f} mm. 두 발은 저마다 층 사이에 갇힘(앞뒤 틈 {AX_G:.1f} mm)"))

    # 9 앞뒤 쌓기
    rows.append(K.row("앞뒤 쌓기: 뒤에서 앞으로 받침(타원 선은 맨 뒤)과 가로 발, 세로 발, 덮개, 가로막대, 스터드 짝. 손가락 가운데 높이가 두 발 높이 사이. 막대 뒤 틈 0.3 mm, 받침 꼬치 끝은 덮개 앞면보다 뒤, 스터드 끝은 바닥에 안 닿음",
                      ZC_H < Z_HAND < ZC_V and Z_BAR0 - Z_LID1 >= 0.25 and PEG_TOP <= Z_LID1 - 0.5 and STV0 >= Z_V0 + 0.3 and STH0 >= Z_H0 + 0.3 and Z_BR1 <= 60.0,
                      f"발이 얹히는 높이 {Z_H0:.1f}·{Z_V0:.1f}, 덮개 앞면 {Z_LID1:.1f}, 막대 {Z_BAR0:.1f}~{Z_BAR1:.1f}, 스터드 짝 앞면 {Z_BR1:.1f}, 연필 끝 {Z_NIB:.1f}, 받침 꼬치 끝 {PEG_TOP:.1f} mm. 발 가운데 {ZC_H:.1f}·{ZC_V:.1f}, 손가락 가운데 {Z_HAND:.1f}"))

    # 10 손가락 자리
    gap, near, low, side = 9e9, "", 9e9, 0.0
    for i in range(72):
        phi = 5.0 * i
        h = on_bar(phi, T_HD)
        fg = mf.Manifold.cylinder(FINGER_LEN, FINGER_D / 2, FINGER_D / 2, 48).translate((O[0] + h[0], O[1] + h[1], HANDLE_TIP - FINGER_LEN))
        mv = movers(phi)
        for nm, o in list(st0.items()) + [(k, v) for k, v in mv.items() if k != "손잡이 꼬치"]:
            v = _dist(fg, o, 30.0)
            if v < gap:
                gap, near = v, nm
        bb = mv["가로막대"].bounding_box()
        low = min(low, bb[1] - K.BASE_TOP)
        side = max(side, abs(bb[0]), abs(bb[3]))
    bite = Z_LOW1 - H_BOT
    rows.append(K.row(f"손잡이: 십자 가운데 둘레를 도는 꼬치에서 손가락(지름 16, 길이 15 mm 원기둥)이 막대·받침·덮개·꼬치·뒤판·바닥판에서 {FINGER_GAP:g} mm 이상(한 바퀴 72자세), 꼬치가 구멍에 8 mm 넘게 물림, 끝은 뒤판에서 60 mm 안, 막대가 뒤판 폭 안",
                      gap >= FINGER_GAP and bite >= 8.0 and HANDLE_TIP <= 60.0 and side <= K.BOARD_X[1], f"가장 가까운 것({near})에서 {gap:.2f} mm, 물린 길이 {bite:.1f}, 꼬치 끝 {HANDLE_TIP:.1f}, 막대 가로로 {side:.0f} mm 까지(뒤판 {K.BOARD_X[1]:g})"))

    # 11 끼임
    rows.append(K.row("손가락 끼임(지름 16 mm 손가락): 닫히며 좁아지는 곳은 막대 끝과 바닥판 사이뿐이고, 가장 좁을 때도 손가락 지름 16 mm 보다 넓어 손가락을 누르지 않음(누르는 힘 0, 한도 31.8 뉴턴). 덮개와 다리, 둘레 벽과 턱 사이는 늘 6 mm 아래라 손가락이 못 들어감",
                      low >= FINGER_D and g1[1] <= 6.0 and g2[1] <= 6.0, f"막대 끝과 바닥판 사이 가장 좁을 때 {low:.1f} mm(한 바퀴 5도마다 입체로 잼). 덮개와 다리 틈 {g1[0]:.1f}~{g1[1]:.1f}, 둘레 벽과 턱 틈 {g2[0]:.1f}~{g2[1]:.1f} mm(한 바퀴)"))

    # 12 힘
    fr, sr = force_report(), stress_report()
    unit = "(1 제곱밀리미터당 뉴턴)"
    case = (f"손 10 뉴턴을 10 방향으로(손가락 끝·뿌리로 7.5 mm 치우침 포함), 마찰 0.2·0.3·0.5, 그냥 돌릴 때와 다른 손이 막대를 붙잡고 억지로 돌릴 때(꼬리부터 막대 끝까지 {len(HOLD_T)}곳의 가운데와 두 옆면, 5도마다). "
            f"붙잡는 손은 {HOLD_N:g} 뉴턴까지 버티고 넘으면 막대가 미끄러짐(139번과 같은 근거)")
    k1 = ("세로 스터드", "가로 스터드", "막대 구멍 눌림", "발 눌림")
    rows.append(K.row(f"스터드가 버팀(층과 나란한 굽힘·눌림 {SIG_PLATE} 아래): {case}", all(sr[k][0] < sr[k][1] for k in k1),
                      f"세로 스터드가 받는 힘 가장 큼 {fr['RV'][0]:.0f} 뉴턴({fr['RV'][1]}), 가로 스터드 {fr['RH'][0]:.0f} 뉴턴({fr['RH'][1]}). " + ", ".join(f"{k} {sr[k][0]:.1f}" for k in k1) + unit))
    k2 = [k for k in sr if k not in k1]
    rows.append(K.row(f"나머지 힘이 지나가는 길도 버팀(같은 경우 모두): 층과 나란한 굽힘 {SIG_PLATE}, 층 사이 {SIG_LAYER}, 꼬치 {SIG_SK} 아래. 받침의 길 옆 벽과 밑동은 층 사이로 셈", all(sr[k][0] < sr[k][1] for k in k2),
                      ", ".join(f"{k} {sr[k][0]:.1f}(한도 {sr[k][1]:g})" for k in k2) + f" {unit}. 턱이 받는 힘 가장 큼 {fr['toe'][0]:.0f} 뉴턴({fr['toe'][1]})"))

    # 14 꼬치 뽑힘
    grip = PEG_TOP - Z_V0
    lid_ok = PEG_PULL * min(1.0, grip / K.BOARD_T)
    rows.append(K.row(f"받침 꼬치가 안 뽑힘(같은 경우 모두): 꼬치 하나를 뽑는 힘이 뒤판에서도 덮개에서도 {PEG_PULL} 뉴턴 아래. 꼬치가 덮개에 물린 길이도 뒤판 두께 {K.BOARD_T:g} mm 이상",
                      fr["peg"][0] < PEG_PULL and fr["lid"][0] < lid_ok and grip >= K.BOARD_T, f"뒤판에서 {fr['peg'][0]:.1f} 뉴턴({fr['peg'][1]}), 덮개에서 {fr['lid'][0]:.1f} 뉴턴({fr['lid'][1]}), 덮개에 물린 길이 {grip:.1f} mm"))

    # 15 조립
    q = assembly_paths()
    rows.append(K.row("조립 순서대로 실제 입체를 옮겨도 안 걸림: 받침, 가로 발, 세로 발, 덮개, 꼬치 여섯, 가로막대(5 mm 바깥에서 내려 턱을 밀어 넣음), 스터드 짝, 손잡이", max(q.values()) < 0.01,
                      f"{len(q)}가지, 길을 따라 겹친 부피 가장 큼 {max(q.values()):.4f} 세제곱 mm"))

    # 16 살 두께
    plans = {"받침 바닥": floor_plan().difference(peg_holes()), "받침 벽": low_plan().difference(peg_holes()), "받침 앞쪽 벽": low_plan().difference(way_h()).difference(peg_holes()),
             "덮개 앞판": rim_plan().difference(groove_plan()).difference(peg_holes()), "덮개 길 층": body_plan().difference(way_v()).difference(peg_holes()), "세로 발": shoe_plan(LV).difference(shoe_hole()), "가로 발": shoe_plan(LH).difference(shoe_hole()),
             "막대 옆모습": bar_profile()}
    thin = {k: K.D.thin_area(v, 1.98) for k, v in plans.items()}
    wl = {"발 구멍 옆": SW - R_ST - ST_CL, "꼬치 기둥 벽": PEG_R - K.FIT_D / 2, "세로 길 끝": body_plan().bounds[3] - CHV_L, "덮개 앞판": T_LIP, "선 밑": T_RING - LINE_D, "막대 구멍 옆": T_END - T_HD - K.FIT_D / 2, "손잡이 구멍 밑": H_BOT - Z_TIP0, "스터드 짝 다리": T_BR}
    rows.append(K.row("살 두께 2 mm 이상(평면마다 2 mm 보다 얇은 곳의 넓이를 재고, 구멍 둘레 살도 잼)", min(wl.values()) >= 2.0 - 1e-6 and max(thin.values()) < 1.0,
                      ", ".join(f"{k} {v:.1f}" for k, v in wl.items()) + f" mm. 얇은 곳 넓이 가장 큼 {max(thin.values()):.2f} 제곱 mm({max(thin, key=thin.get)})"))

    # 17 STL
    nm_ = {p_["file"]: p_["label"].split("(")[0] for p_ in PARTS}
    wt = {p_["file"]: _watertight(p_["make"]()) for p_ in PARTS}
    bb = {p_["file"]: p_["make"]().bounding_box() for p_ in PARTS}
    rows.append(K.row("STL 이 물샐틈없고 한 덩이(저장했다 다시 읽어 봄), 256 mm 출력판 안, 바닥 높이 0", all(wt.values()) and all(max(b[3] - b[0], b[4] - b[1]) <= K.BED - 6 and abs(b[2]) < 1e-6 for b in bb.values()),
                      ", ".join(f"{nm_[k]} {'예' if v else '아니오'}({max(bb[k][3] - bb[k][0], bb[k][4] - bb[k][1]):.0f} mm)" for k, v in wt.items())))
    br = {p_["file"]: bridge_span(p_["make"]) for p_ in PARTS}
    rows.append(K.row("받치는 기둥 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분의 가장 넓은 폭이 10 mm 이하(입체를 0.2 mm 마다 잘라 잼)", all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{nm_[k]} {v[0]:.1f}" for k, v in br.items()) + " mm"))

    # 19 꼬치 표
    tx = GUIDE["steps"][0]
    rows.append(K.row("꼬치 길이 5 mm 단위·15 mm 이상, 뒤판 앞 60 mm 안, 뒤판 뒤로 2 mm 나옴, 자르기 글의 길이·개수가 표와 같음", all(s_["len"] % 5 == 0 and s_["len"] >= 15 for s_ in SKEWERS) and max(PEG_TOP, HANDLE_TIP) <= 60.0
                      and all(f"{ln} mm {n_}개" in tx and f"{ln} mm {n_}개" in CAP0 for ln, n_ in _sk_totals().items()), f"앞 끝: 받침 꼬치 {PEG_TOP:.1f}, 손잡이 {HANDLE_TIP:.1f} mm. 고리 없음"))

    # 20 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"] + [r_[0] + " " + r_[2] for r_ in rows]
    bad = [s for s in ("→", "↔", "×", "÷", "−", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "mm3", "e-", "MPa") if any(s in t for t in texts)]
    stu = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    bad += [s for s in ("뉴턴",) if any(s in t for t in stu)]
    rows.append(K.row("글에 화살표·곱셈·나눗셈·지름 기호·세제곱·퍼센트 같은 기호가 없음(검사 글 포함), 학생 글에 힘 단위가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 학생 글 ═════════════════
_SKT = ", ".join(f"{ln} mm {n}개" for ln, n in sorted(_sk_totals().items(), reverse=True))
CAP0 = f"꼬치를 잘라요({_SKT}). 무대를 뒤로 눕혀요."
_SPIN = max(spin_play(float(p)) for p in range(0, 180, 15))

GUIDE = dict(
    principle="타원 그리개는 열십자 홈과 막대 하나로 타원(길쭉한 동그라미)을 그리는 기구예요. 가로막대에는 스터드(홈을 따라 미끄러지는 짧은 기둥)가 둘 달려 있어요. "
              "하나는 세로 홈에서 위아래로만 움직여요. 다른 하나는 가로 홈에서 좌우로만 움직여요. 손잡이를 돌리면 두 스터드가 번갈아 가운데를 지나가요. 그동안 막대 끝의 연필이 타원을 한 바퀴 돌아요. "
              f"세로 스터드에서 연필까지는 {A_:g} mm 예요. 이것이 타원 가로 길이의 절반이에요. 가로 스터드에서 연필까지는 {B_:g} mm 예요. 이것이 타원 세로 길이의 절반이에요.",
    steps=[
        f"꼬치를 잘라요. {_SKT}예요. {PEG_SK} mm 는 받침과 덮개를 붙잡아요. {HAND_SK} mm 는 손잡이가 돼요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 뒤로 눕혀요.",
        f"받침의 평평한 뒷면을 뒤판에 대요. 받침의 여섯 구멍을 {', '.join(PEG_H)} 구멍에 맞춰요. 가로 발(긴 미끄럼 조각)을 받침의 가로 길에 넣어요. 오른쪽 끝까지 밀어 둬요.",
        "세로 발(짧은 미끄럼 조각)을 받침 한가운데에 세로로 올려요. 발 구멍이 십자 한가운데에 오게 해요.",
        "덮개를 매끈한 면이 앞으로 오게 들어요. 세로 발이 덮개 뒷면의 세로 길에 들어가게 덮어요. 덮개의 여섯 구멍도 받침 구멍에 맞춰요. 열십자 홈으로 두 발의 구멍이 보여야 해요.",
        f"{PEG_SK} mm 꼬치 여섯 개를 {', '.join(PEG_H)} 자리에 하나씩 꽂아요. 덮개부터 뒤판까지 꿰뚫어요. 꼬치 끝이 덮개 앞면보다 살짝 들어갈 때까지 밀어요. 튀어나온 꼬치는 막대에 걸려요.",
        "가로막대를 연필 끝이 뒤판을 보고 오른쪽에 오게 들어요. 막대를 5 mm 쯤 오른쪽으로 뺀 채 덮개 앞에 대요. 그대로 왼쪽으로 밀어요. 막대 다리 안쪽의 턱(튀어나온 곳)이 덮개 가장자리 밑으로 들어가요.",
        "스터드 짝을 막대의 두 구멍에 꽂아요. 긴 기둥이 오른쪽 구멍이에요. 구멍으로 들여다보며 두 발의 구멍을 먼저 맞춰요. 스터드 짝의 납작한 등이 막대 앞면에 닿을 때까지 밀어요.",
        f"{HAND_SK} mm 꼬치를 막대 오른쪽 끝 구멍에 끝까지 꽂아요. 이 꼬치가 손잡이예요.",
        "무대를 세워요. 손잡이 꼬치의 앞쪽 끝을 잡아요. 시계 반대 방향으로 천천히 돌려요. 연필 끝이 새겨진 타원 선을 따라가는지 봐요. 다른 손으로 막대를 붙잡은 채 억지로 돌리지는 마요.",
    ],
    ask=["손잡이를 한 바퀴 돌리는 동안 세로 스터드와 가로 스터드는 각각 몇 번 십자 가운데를 지나가나요?",
         "두 스터드 사이를 더 가깝게 하면 타원은 동그라미에 가까워질까요, 더 길쭉해질까요? 타원의 가로 절반과 세로 절반의 차이가 스터드 사이 거리와 같다는 것을 써서 생각해 봐요."],
    simplify=[
        f"십자 가운데를 {O_H} 구멍에 맞추느라 모델보다 {O[1] - M_O[1]:g} mm 올렸어요. 타원의 크기와 두 스터드 사이({D_:g} mm)는 모델과 같아요.",
        f"모델의 스터드는 둥근 기둥이에요. 출력으로도 둥근 기둥이지만 지름을 {2 * R_ST:g} mm 로 굵게 하고, 끝에 긴 네모 발을 끼웠어요. 둥근 기둥만 쓰면 십자 가운데를 지날 때 옆 홈으로 샐 수 있기 때문이에요.",
        "모델은 두 홈이 한 층에서 만나요. 출력으로는 가로 길을 뒤층에, 세로 길을 앞층에 따로 두었어요. 그래야 긴 발이 가운데를 지날 때 모서리에 걸리지 않아요. 앞에서 보면 덮개의 홈은 모델처럼 열십자예요.",
        "모델은 십자 모양 판만 있어요. 출력으로는 타원에 가까운 덮개로 바꿨어요. 막대의 턱이 한 바퀴 내내 덮개 가장자리 밑에 걸려서 막대가 앞으로 빠지지 않아요.",
        f"모델의 막대는 곧아요. 출력으로는 끝을 뒤로 꺾었어요. 손이 미는 높이를 발의 높이에 맞춰 부드럽게 돌리려는 것이에요. 막대 폭은 {2 * W_BAR:g} mm 로 모델보다 훨씬 넓어요. 좁으면 손으로 밀 때 막대가 옆으로 기울어 뻑뻑해져요. 왼쪽 꼬리는 조금 짧아요.",
        f"손잡이는 모델에 없어요. 연필보다 {T_HD - A_:g} mm 바깥에 두었어요.",
        "모델은 연필로 종이에 그려요. 출력으로는 연필 모양 끝이 새겨진 타원 선 위를 지나가요. 진짜 선은 그려지지 않아요. "
        f"끝과 선 사이는 조금 떠 있어요. 부품 사이의 틈 때문에 끝이 선에서 {pen_error() + tilt_report()['nib']:.0f} mm 쯤 벗어날 수 있어요.",
        f"미끄러지게 둔 틈 때문에 손잡이를 반대로 돌리기 시작할 때 막대가 {_SPIN:.0f}도쯤 헛돌아요. 손잡이 끝에서 {_SPIN * DEG * T_HD:.0f} mm 쯤이에요.",
    ],
    note="받침은 평평한 뒷면을, 덮개는 매끈한 앞면을 바닥에 놓고 뽑아요. 두 발은 납작하게, 가로막대와 스터드 짝은 옆으로 눕혀 뽑아요. 모두 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. "
         "발이 길에서 뻑뻑하면 발 옆면을 사포로 살짝 다듬어요. 발의 끝 모서리에 남은 실밥도 떼어요. 스터드가 발 구멍에서 뻑뻑하면 스터드를 사포로 문질러요. 채움(속을 채우는 정도)은 20퍼센트 이상, 바깥 벽은 3겹으로 해요. 스터드 짝은 속을 꽉 채워 뽑아요.",
)


def to_o(g):
    return affinity.translate(g, *O)


# ═════════════════ 그림 ═════════════════
C_BASE = ("#d3f0da", "#15803d")
C_LID = ("#dbeafe", "#1d4ed8")
C_SV = ("#fbcfe8", "#be185d")
C_SH = ("#ddd6fe", "#6d28d9")
C_ST = ("#fde68a", "#92400e")
C_SK = ("#d9b47a", "#6b4f2a")
R_SK = K.SKEWER_D / 2


def shoe2d(phi, which, ln):
    v, h, _ = pose(phi)
    p = v if which == "v" else h
    return to_o(affinity.translate(affinity.rotate(shoe_plan(ln).difference(shoe_hole()), 90 if which == "v" else 0, origin=(0, 0)), *p))


def bar_plan():
    return bar_outline().difference(unary_union([circ(HOLE_ST, 48), circ(HOLE_ST, 48, D_), circ(K.FIT_D / 2, 48, T_HD)]))


def studs2d(phi):
    br = unary_union([stud_plan(), affinity.translate(stud_plan(), D_, 0.0)]).convex_hull
    return to_o(affinity.translate(affinity.rotate(br, phi, origin=(0, 0)), *on_bar(phi, 0.0)))


def bar2d(phi):
    return to_o(affinity.translate(affinity.rotate(bar_plan(), phi, origin=(0, 0)), *on_bar(phi, 0.0)))


def dot2d(phi, t, r=None):
    p = on_bar(phi, t)
    return circ(R_SK if r is None else r, 32, O[0] + p[0], O[1] + p[1])


def base2d():
    return to_o(floor_plan().difference(peg_holes()))


def lid2d():
    return to_o(rim_plan().difference(groove_plan()).difference(peg_holes()))


def draw_paths(f, x0, y0, w, h, angles, series, colors, labels, unit="mm"):
    """각도(0~360도)별 값(mm) 자료 여러 개를 상자·눈금·범례가 있는 SVG 꺾은선 그래프로 그림(glm 이 짠 함수, 검사 줄만 뺌)"""
    amin, amax = min(angles), max(angles)
    vmax = int(math.ceil(max(max(s) for s in series) / 5.0) * 5)
    vmin = int(math.floor(min(min(s) for s in series) / 5.0) * 5)
    if vmax == vmin:
        # 자료가 하나의 값으로만 이루어진 경우에도 0 축과 스케일이 성립하도록 범위를 확장
        vmax, vmin = vmax + 5, vmin - 5

    def X(a):
        return x0 + (a - amin) / (amax - amin) * w

    def Y(v):
        return y0 + (vmax - v) / (vmax - vmin) * h

    def fmt(v):
        return f"0 {unit}" if v == 0 else f"{v:+d} {unit}"

    f.raw(
        f'<rect x="{x0:.2f}" y="{y0:.2f}" width="{w:.2f}" height="{h:.2f}" '
        f'fill="none" stroke="#94a3b8"/>'
    )
    if vmin < 0 < vmax:
        yz = Y(0)
        f.raw(
            f'<line x1="{x0:.2f}" y1="{yz:.2f}" x2="{x0 + w:.2f}" y2="{yz:.2f}" '
            f'stroke="#9ca3af" stroke-dasharray="4 4"/>'
        )
        f.text(x0 - 6, yz + 4, fmt(0), "s", "end", px=True)
    for t in (0, 90, 180, 270, 360):
        if not amin <= t <= amax:
            continue
        xt = X(t)
        if amin < t < amax:
            f.raw(
                f'<line x1="{xt:.2f}" y1="{y0:.2f}" x2="{xt:.2f}" y2="{y0 + h:.2f}" '
                f'stroke="#e2e8f0" stroke-dasharray="3 3"/>'
            )
        f.text(xt, y0 + h + 14, f"{t}도", "s", "middle", px=True)
    f.text(x0 - 6, y0 + 4, fmt(vmax), "s", "end", px=True)
    f.text(x0 - 6, y0 + h + 4, fmt(vmin), "s", "end", px=True)
    for s, c in zip(series, colors):
        pts = " ".join(f"{X(a):.2f},{Y(v):.2f}" for a, v in zip(angles, s))
        f.raw(
            f'<polyline points="{pts}" fill="none" stroke="{c}" stroke-width="2"/>'
        )
    lx = x0 + w + 10
    for i, (c, lb) in enumerate(zip(colors, labels)):
        ly = y0 + 6 + i * 18
        f.raw(
            f'<line x1="{lx:.2f}" y1="{ly:.2f}" x2="{lx + 18:.2f}" y2="{ly:.2f}" '
            f'stroke="{c}" stroke-width="2"/>'
        )
        f.text(lx + 24, ly + 4, lb, "s", "start", px=True)


def draw():
    out = []
    phi = PHI_FIG
    f = K.Fig(1000, 1200)
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(위)과 막대를 따라 자른 옆모습(아래)", "h", "start", px=True)
    sc = 3.0
    oy = 60 + 178 * sc
    f.at(490, oy, sc)
    f.board(cols=("B", "T"), rows=(2, 15))
    f.path(base2d(), C_BASE[0], C_BASE[1], 1.1, 0.95)
    f.path(to_o(ellipse(A_, B_).exterior.buffer(LINE_W / 2, 16)), "#15803d", "#15803d", 0.5)
    f.path(lid2d(), C_LID[0], C_LID[1], 1.2, 0.92)
    f.path(shoe2d(phi, "h", LH), C_SH[0], C_SH[1], 1.0, 0.85)
    f.path(shoe2d(phi, "v", LV), C_SV[0], C_SV[1], 1.0, 0.85)
    f.printed(bar2d(phi), 0.72)
    for h in PEG_H:
        f.skewer_end(*K.hole(h), name=h, dy=-8.0)
    f.path(studs2d(phi), C_ST[0], C_ST[1], 1.0, 0.9)
    for t in (0.0, D_):
        f.path(dot2d(phi, t, R_ST), "none", C_ST[1], 1.0, 1.0, "2 2")
    f.path(dot2d(phi, T_HD), C_SK[0], C_SK[1], 1.0)
    f.path(dot2d(phi, A_, NIB_R0), "none", "#dc2626", 1.4, 1.0, "3 2")
    hp = unary_union([Point(O[0] + on_bar(p, T_HD)[0], O[1] + on_bar(p, T_HD)[1]) for p in range(0, 360, 3)]).convex_hull
    f.path(hp, "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.arc_arrow(O[0], O[1], 84.0, 20, 48)
    nb, hd = on_bar(phi, A_), on_bar(phi, T_HD)
    xr = 108.0
    f.label(O[0] + nb[0] - 3.0, O[1] + nb[1], -110, 139, "연필 끝(막대 뒤)", "end")
    f.label(O[0] + hd[0], O[1] + hd[1], -110, 158, "손잡이", "end")
    f.label(O[0] + 62.0, O[1] - 14.0, xr, 72, "타원 선(받침)", "start")
    f.label(O[0] + 48.0, O[1] - 12.0, xr, 58, "덮개", "start")
    v, h_, _ = pose(phi)
    f.label(O[0] + v[0] + 3, O[1] + v[1] - 9, xr, 44, "세로 스터드와 세로 발", "start")
    f.label(O[0] + h_[0] - 12.0, O[1] - 3.0, -110, 60, "가로 스터드와 가로 발", "end")
    f.label(O[0] + on_bar(phi, 40)[0], O[1] + on_bar(phi, 40)[1] - 6, -110, 120, "가로막대", "end")
    # 옆 자름면: 가로 = 막대 길이 방향(막대가 오른쪽을 볼 때), 세로 = 앞뒤(위가 앞)
    s2 = 4.2
    y2 = oy + 40 + 62 * s2
    f.text(20, oy + 4, "막대가 오른쪽을 볼 때 막대를 따라 자른 모습(위가 앞, 아래가 뒤판)", "t", "start", px=True)
    f.at(420, y2, s2)

    def cut(m):
        g = K.D.man_slice(m.rotate((-90.0, 0.0, 0.0)), 0.0)
        return affinity.scale(g, 1, -1, origin=(0, 0)) if g.bounds[3] <= 0.5 else g
    f.path(box(-72.0, -K.BOARD_T, 104.0, 0.0), "#e8d3b0", "#9a7b4f", 1.0)
    for m, c in ((base_local(), C_BASE), (lid_local(), C_LID)):
        f.path(cut(m), c[0], c[1], 1.0)
    for ln, x, z, c, r in ((LV, 0.0, Z_V0, C_SV, 90), (LH, D_, Z_H0, C_SH, 0)):
        f.path(cut(shoe_local(ln).rotate((0, 0, r)).translate((x, 0, z))), c[0], c[1], 1.0)
    f.printed(cut(bar_local()), 0.95)
    f.path(cut(studs_local()), C_ST[0], C_ST[1], 1.0)
    for x, y in PEGS:
        if y == 0:
            f.path(box(x - R_SK, -K.BOARD_T, x + R_SK, PEG_TOP), C_SK[0], C_SK[1], 1.0)
    f.path(box(T_HD - R_SK, H_BOT, T_HD + R_SK, HANDLE_TIP), C_SK[0], C_SK[1], 1.0)
    f.label(-1.0, Z_BR1 - 1, -30, 62, "세로 스터드", "end", "s")
    f.label(D_ + 1.0, Z_BR1 - 1, 34, 62, "가로 스터드", "start", "s")
    f.label(T_R1 - 1.0, 30.0, 104, 34, "꺾인 다리", "start", "s")
    f.label(T_R0 - 2.0, Z_TOE1 - 2.0, 104, 46, "턱(덮개 밑에 걸림)", "start", "s")
    f.label(T_HD + 1.0, HANDLE_TIP - 2.0, 104, 56, "손잡이", "start", "s")
    f.label(A_, Z_NIB + 1.0, 104, 22, "연필 끝", "start", "s")
    f.label(T_END - 2.0, 6.0, 104, 10, "낮은 팔", "start", "s")
    f.label(-45.0, Z_LID1 - 1.0, -76, 50, "덮개", "end", "s")
    f.label(-3.0, ZC_V, -76, 40, "세로 발", "end", "s")
    f.label(-55.3, 18.0, -76, 24, "받침", "end", "s")
    f.label(-68.0, -3.0, -76, 2, "뒤판", "end", "s")
    # 스터드 자리
    yc = y2 + K.BOARD_T * s2 + 40
    f.text(20, yc - 6, "한 바퀴 동안 두 스터드의 자리(가로 = 막대가 오른쪽을 볼 때 0도, 시계 반대로 잰 각)", "t", "start", px=True)
    an = list(range(0, 361, 5))
    draw_paths(f, 100, yc + 10, 640, 120, an, [[pose(a)[0][1] for a in an], [pose(a)[1][0] for a in an]], [C_SV[1], C_SH[1]], ["세로 스터드(위가 +)", "가로 스터드(오른쪽이 +)"])
    yn = yc + 10 + 120 + 44
    K.notes(f, yn, [
        "초록 = 받침, 파랑 = 덮개, 분홍 = 세로 발, 보라 = 가로 발, 주황 빗금 = 가로막대, 노랑 = 스터드 짝, 갈색 = 꼬치. 두 발은 덮개 뒤에 있지만 보이게 그렸어요.",
        f"점선 = 손잡이가 도는 길. 화살표 방향(앞에서 보아 시계 반대)으로 돌려요. 타원은 가로 {2 * A_:g} mm, 세로 {2 * B_:g} mm 예요.",
        "세로 스터드가 맨 위나 맨 아래에 있을 때 가로 스터드는 십자 가운데를 지나요. 가로 스터드가 맨 끝에 있을 때는 세로 스터드가 가운데를 지나요.",
    ], x=20)
    f.h = yn + 3 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def draw_parts():
    f = K.Fig(1000, 1000)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(모두 {sum(p['count'] for p in PARTS)}개)와 꼬치 자르기 표", "h", "start", px=True)
    s1 = 2.6
    f.text(20, 62, "① 받침 1개 (평평한 뒷면이 바닥)", "t", "start", px=True)
    f.at(210, 205, s1)
    f.path(floor_plan().difference(peg_holes()), C_BASE[0], C_BASE[1], 1.0)
    f.path(low_plan().difference(peg_holes()), "#86efac", C_BASE[1], 1.0)
    f.path(ellipse(A_, B_).exterior.buffer(LINE_W / 2, 16), C_BASE[1], C_BASE[1], 0.5)
    f.text(210, 352, f"높이 {Z_V0:.1f}, 진한 초록 = 위로 선 벽, 타원 선 가로 {2 * A_:g}, 세로 {2 * B_:g}", "s", px=True)
    f.text(500, 62, "② 덮개 1개 (매끈한 앞면이 바닥, 뒤에서 본 모습)", "t", "start", px=True)
    f.at(690, 205, s1)
    f.path(rim_plan().difference(groove_plan()).difference(peg_holes()), C_LID[0], C_LID[1], 1.0)
    f.path(body_plan().difference(way_v()).difference(peg_holes()), "#93c5fd", C_LID[1], 1.0)
    f.text(690, 352, f"전체 두께 {Z_LID1 - Z_V0:.1f}(앞판 {T_LIP:g}), 진한 파랑 = 세로 길이 파인 두꺼운 곳", "s", px=True)
    f.text(20, 396, "③ 세로 발 1개, ④ 가로 발 1개 (납작하게)", "t", "start", px=True)
    for x, ln, c, nm in ((110, LV, C_SV, "세로 발"), (290, LH, C_SH, "가로 발")):
        f.at(x, 450, 3.4)
        f.path(shoe_plan(ln).difference(shoe_hole()), c[0], c[1], 1.0)
        f.text(x, 496, f"{nm} 길이 {2 * ln:.1f}", "s", px=True)
    f.text(200, 514, f"폭 {2 * SW:.1f}, 두께 {T_SHOE:g}, 구멍 {2 * (R_ST + ST_CL):.1f}", "s", px=True)
    f.text(20, 560, "⑤ 스터드 짝 1개 (옆으로 눕혀서)", "t", "start", px=True)
    f.at(150, 755, 3.2)
    g = K.D.man_slice(studs_local().rotate((-90.0, 0.0, 0.0)), 0.0)
    f.path(affinity.scale(g, 1, -1, origin=(0, 0)) if g.bounds[3] <= 0.5 else g, C_ST[0], C_ST[1], 1.0)
    f.text(190, 690, f"기둥 지름 {2 * R_ST:g}, 기둥 사이 {D_:g}, 긴 쪽 길이 {Z_BR1 - STH0:.1f}", "s", px=True)
    f.text(420, 396, "⑥ 가로막대 1개 (옆으로 눕혀서)", "t", "start", px=True)
    s3 = 4.4
    f.at(520, 660, s3)
    f.printed(bar_profile(), 0.95)
    f.path(Polygon([(A_ - NIB_R0, Z_LOW0), (A_ + NIB_R0, Z_LOW0), (A_ + NIB_R1, Z_NIB), (A_ - NIB_R1, Z_NIB)]), "#fdba74", "#b45309", 1.0)
    for t, r, a, b in ((0.0, HOLE_ST, Z_BAR0, Z_BAR1), (D_, HOLE_ST, Z_BAR0, Z_BAR1), (T_HD, K.FIT_D / 2, H_BOT, Z_LOW1)):
        f.path(box(t - r, a, t + r, b), "#fff7ed", "#b45309", 0.8, 1.0, "3 2")
    f.text(520 + s3 * 42, 690, f"폭 {2 * W_BAR:g}, 구멍 사이 {D_:g}, 왼쪽 구멍에서 연필 끝까지 {A_:g}, 손잡이 구멍까지 {T_HD:g}", "s", px=True)
    x0, y0 = 20, 735
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 24 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f" ({', '.join(sk['at'])} 구멍)" if sk["at"] else ""), "t", "start", px=True)
        f.text(x0 + 320, yy, sk["use"], "s", "start", px=True)
    yb = y0 + 28 + 24 * len(SKEWERS) + 8
    f.text(x0, yb, "멈춤 고리: 없음. 더 살 것: 없음.", "t", "start", px=True)
    f.h = yb + 28
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    bs, ld, br = base2d(), lid2d(), bar2d(0.0)
    sv, sh = shoe2d(0.0, "v", LV), shoe2d(0.0, "h", LH)
    studs, hand = studs2d(0.0), dot2d(0.0, T_HD)
    al = list(PEG_H)
    steps = [
        dict(cap=CAP0, text=[(0.0, 100.0, "뒤판이 위를 봐요")]),
        dict(cap="받침을 뒤판에 대고 가로 발을 가로 길 오른쪽 끝에 넣어요.", new=[bs, sh]),
        dict(cap="세로 발을 받침 한가운데에 세로로 올려요.", new=[sv], old=[bs, sh]),
        dict(cap="세로 발이 덮개의 세로 길에 들어가게 덮개를 덮어요. 홈으로 두 발의 구멍이 보여요.", new=[ld], old=[bs, sh, sv]),
        dict(cap=f"{PEG_SK} mm 꼬치 여섯 개를 {', '.join(PEG_H)} 에 꽂아 받침과 덮개를 붙잡아요.", old=[bs, sh, sv, ld], sk=al),
        dict(cap="가로막대를 오른쪽에서 왼쪽으로 밀어 턱을 덮개 밑에 걸어요.", new=[br], old=[bs, sh, sv, ld], sk_old=al, arrows=[(96.0, 124.0, 78.0, 124.0)]),
        dict(cap="스터드 짝을 막대의 두 구멍에 꽂아요. 긴 기둥이 오른쪽이에요.", new=[studs], old=[bs, ld, br], sk_old=al[:2] + al[4:],
             stack=[("뒤판", K.BOARD_T, "board"), ("받침", Z_H0, "old"), ("가로 발", T_LAY, "old"), ("덮개", Z_LID1 - Z_V0, "old"), ("막대", T_BAR, "old"), ("스터드 짝", T_BR, "new")],
             stack_title="오른쪽 구멍 자리의 옆모습(왼쪽이 뒤판)", rod=False),
        dict(cap=f"{HAND_SK} mm 꼬치를 막대 오른쪽 끝 구멍에 꽂아요.", new=[hand], old=[bs, ld, br, studs], sk_old=al[:2] + al[4:]),
        dict(cap="무대를 세우고 손잡이를 시계 반대 방향으로 돌려요.", old=[bs, ld, br, hand, studs], sk_old=al[:2] + al[4:], spin=[(O[0], O[1], 60.0, 20, 70)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps, cols=("B", "U"), rows=(4, 14), turn=0, per_row=3, pw=320,
                        note=["주황 빗금 = 이번에 끼우는 것, 회색 = 이미 끼운 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 그림은 무대를 세운 모습으로 그렸어요."])


# ═════════════════ 입체 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    St = GUIDE["steps"]
    st, mv = statics(), movers(0.0)

    def pr(fn, m):
        return dict(kind="print", file=fn, solid=m)
    return dict(
        turn=0,
        view=dict(az=-28, el=22, zoom=1.5),
        steps=[
            dict(text=St[0], add=[]),
            dict(text=St[1], add=[pr("152-base.stl", st["받침"]), pr("152-shoe-h.stl", mv["가로 발"])]),
            dict(text=St[2], add=[pr("152-shoe-v.stl", mv["세로 발"])]),
            dict(text=St[3], add=[pr("152-lid.stl", st["덮개"])]),
            dict(text=St[4], add=[dict(kind="skewer", len=PEG_SK, at=h, solid=st[f"{h} 꼬치"]) for h in PEG_H]),
            dict(text=St[5], add=[pr("152-bar.stl", mv["가로막대"])]),
            dict(text=St[6], add=[pr("152-studs.stl", mv["스터드 짝"])]),
            dict(text=St[7], add=[dict(kind="skewer", len=HAND_SK, solid=mv["손잡이 꼬치"])]),
            dict(text=St[8], add=[]),
        ])
