# 097 홈이 파인 하트 캠(구멍판 방식) — 096 과 같은 하트 곡선인데, 캠 면에 하트 모양의 닫힌 홈이 파여 있고
# 막대의 핀이 그 홈 안에 들어 있다. 그래서 스프링도 무게도 없이 홈이 핀을 밀기도 하고 당기기도 한다.
# 3D 모델 src/mm507/models/m097.ts, 키트 src/mm507/kit/k095.ts(groovedHeartDisc97·camBar·barGuide), 설계표 docs/mm507-sheets/097.md.
# 좌표(mm) = 모델 × 50. x 오른쪽 +, y 위 +, d = 뒤판 앞면에서 앞으로 잰 거리(뒤판은 d −6~0).
#
# 원본과 같은 것: 홈 가운데 선 r = r0 + 오름 × (각도 / 반 바퀴)(눈에서 끝까지 34 mm 를 일정한 빠르기로), 홈이 핀(지름 5.5)을 양쪽에서 잡아 밀고 당김,
#   핀 달린 가로 막대, 막대 안내, 스프링 없음, 반시계로 돌림, 한 바퀴에 한 번 오감.
# 출력으로 바꾼 곳(자세한 까닭은 GUIDE['simplify']):
#   · 하트 곡선은 실제로 뽑아 잘 도는 096 과 똑같이(눈 13, 오름 35. 모델 097 은 11·34). 막대를 핀 양쪽에서 받쳐서
#     같은 끼임 계산으로 096 보다 언제나 여유가 크다(check 의 「안 끼임」). 캠 반지름 53.5(모델 50).
#   · 홈 폭 5.8 → 6.1(핀과 홈 틈 한쪽 0.15 → 0.3, 다른 번호의 꼭 맞는 틈과 같음). 방향이 바뀔 때 3도쯤 헛걸음.
#   · 캠 판은 홈 둘레·가장자리·바퀴살만 남기고 창을 뚫어 가볍게(살 2.4).
#   · 막대는 왼쪽으로 길게 뻗어 캠의 가운데 기둥을 긴 구멍으로 감싸고(핀 왼쪽 받침), 오른쪽 안내와 함께 핀을 사이에 끼워 받쳐요.
#   · 막대가 캠 앞을 지나가서 손잡이는 캠에 직접 달 수 없어요. 캠 가운데 기둥 위에 육각으로 끼우는 팔(크랭크)을 얹고 손잡이 꼬치를 꽂아요.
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

NO = 97
NAME = "홈이 파인 하트 캠"
MODEL = "m097"

# ═════════════════ 모델 값 → 치수 ═════════════════
M_AX = (-35.0, 87.5)               # 모델 축 (−0.7, 1.75) × 50
M_R0, M_H = 0.22 * K.UNIT, 0.68 * K.UNIT     # 모델 눈 11, 오름 34
M_RHO = 0.055 * K.UNIT             # 모델 롤러 반지름 2.75
M_WIDTH = 0.116 * K.UNIT           # 모델 홈 폭 5.8
M_DEPTH = 0.08 * K.UNIT            # 모델 홈 깊이 4

R0 = 13.0                          # 홈 가운데 선이 축에서 가장 가까운 곳(눈). 096 과 같음(모델 097 은 11)
H = 35.0                           # 오름(눈 → 끝). 096 과 같음(모델 097 은 34)
R_END = R0 + H                     # 끝 48
RHO = M_RHO                        # 핀 반지름 2.75(지름 5.5)
GAP = 0.6                          # 핀과 홈 사이 틈(양쪽 합, 한쪽 0.3). 모델은 0.3
WH = RHO + GAP / 2                 # 홈 반폭 3.05
R_DISC = 53.5                      # 원판 반지름(끝 쪽 바깥 벽 51.05 + 가장자리 살 2.45)
RIDGE_MIN = R_DISC - (R_END + WH)  # 가장 얇은 가장자리 살
WIN_WALL = 2.4                     # 창 둘레 살(홈 벽·가장자리·기둥 둘레)
SPOKE_W = 3.0                      # 창 사이 바퀴살 폭
N_SPOKE = 10
# 096(실제로 뽑아 잘 도는 하트 캠)의 막대 받침 — 끼임 계산을 견주려고 값만 베껴 옴(n096.py)
C096_AX_X = -40.0                  # 캠 축 x
C096_TUN = (32.0, 48.0, 52.0, 68.0)  # 안내 받침 둘의 터널 양끝 x(받침 가운데 40·60, 길이 16)
C096_CLR, C096_HALF, C096_RHO = 0.3, 3.0, 3.0   # 터널 틈 한쪽, 막대 반폭, 둥근 끝 반지름

AX_H = "G8"
AX = K.hole(AX_H)                  # (−40, 90)
BAR_Y = AX[1]
GUIDE_H = ("O6", "O10")            # 안내 꼬치 구멍(막대 높이에서 위아래 20 mm)
GUIDE_X = K.hole(GUIDE_H[0])[0]    # 40
GUIDE_DY = 20.0

# ── 앞뒤(d) 쌓기 ──
RING_T = 2.0
RING_GAP = 0.4                     # 고리와 부품 사이 놀음
Z_DISC0 = RING_T                   # 원판 뒷면(뒤 고리 2 mm 위)
FLOOR = 2.4                        # 홈 바닥 살
DG = 5.0                           # 홈 깊이
Z_GROOVE = Z_DISC0 + FLOOR         # 홈 바닥 4.4
Z_DISC1 = Z_GROOVE + DG            # 섬·가장자리 윗면 9.4
BAR_T = 6.0
BAR_LIFT = 0.6                     # 막대와 원판 윗면 사이
Z_BAR0 = Z_DISC1 + BAR_LIFT        # 막대 뒷면 10.0
Z_BAR1 = Z_BAR0 + BAR_T            # 막대 앞면 16.0
PIN_CLEAR = 0.6                    # 핀 끝과 홈 바닥 사이
Z_PIN0 = Z_GROOVE + PIN_CLEAR      # 핀 끝 5.0
TOWER_D = 12.0                     # 가운데 기둥 지름
Z_ARM0 = Z_BAR1 + 1.0              # 팔 뒷면(기둥 윗면) 17.0
HEX_AF = 10.0                      # 육각 돌기(마주 보는 변 사이)
HEX_H = 8.0
HEX_HOLE = HEX_AF + 0.4
ARM_T = 10.0
Z_ARM1 = Z_ARM0 + ARM_T            # 팔 앞면 27.0
ARM_R = 24.0                       # 축에서 손잡이 꼬치 구멍까지
HANDLE_DEPTH = 8.0                 # 손잡이 꼬치가 구멍 속에 들어가는 깊이
HANDLE_SK = 35                     # 손잡이 꼬치 길이(8 는 구멍 속, 27 이 앞으로)
HANDLE_FREE = HANDLE_SK - HANDLE_DEPTH
Z_RING_F = Z_ARM1 + RING_GAP       # 축 앞 고리 27.4
AX_SK = 40                         # 축 꼬치 길이 = 뒤판 6 + 뒤 2 + 앞 32
SK_BACK = K.BOARD_T + 2.0
SK_FRONT = AX_SK - SK_BACK         # 32

# ── 막대(핀을 원점으로) ──
SL_W = TOWER_D + 0.8               # 긴 구멍 폭(기둥 지름 + 0.8)
HEAD_W = SL_W + 4.4                # 긴 구멍 둘레 머리 폭
STRIP_W = 10.0                     # 가는 막대 폭
SLOT_PAD = 1.5                     # 긴 구멍이 기둥 움직임보다 더 긴 양
R_NEAR, R_FAR = R0 - 1.0, R_END + 1.0          # 막대가 오갈 때 기둥이 핀에서 떨어진 거리 범위(여유 포함)
SLOT_C0, SLOT_C1 = -(R_FAR + SLOT_PAD / 2), -(R_NEAR - SLOT_PAD / 2)   # 긴 구멍 두 끝 반원 가운데(핀 기준 x)
HEAD_X0 = SLOT_C0 - SL_W / 2 - 2.4
HEAD_X1 = SLOT_C1 + SL_W / 2 + 2.4
BAR_R = 85.0                       # 핀에서 막대 오른쪽 끝까지
PIN_CHAMFER = 0.5

# ── 안내 ──
G_L = 20.0                         # 안내 가로(막대 방향) 길이
G_HOLE_WALL = 2.4
G_W = 2 * GUIDE_DY + 2 * (K.FIT_D / 2 + G_HOLE_WALL)     # 위아래 폭(약 50)
TUN_W = STRIP_W + 0.6              # 터널 폭
TUN_Z0, TUN_Z1 = Z_BAR0 - 0.3, Z_BAR1 + 0.3
G_H = 19.0                         # 안내 높이
G_RING_D0 = G_H + RING_GAP
G_SK = 30                          # 안내 꼬치 길이(뒤판 6 + 뒤 2 + 앞 22)
G_SK_FRONT = G_SK - SK_BACK        # 22

SKEWERS = [
    dict(len=AX_SK, count=1, use="캠 축(캠과 팔이 이 둘레를 돌아요)", at=[AX_H]),
    dict(len=G_SK, count=2, use="안내 받침 꼬치", at=list(GUIDE_H)),
    dict(len=HANDLE_SK, count=1, use="손잡이(팔 끝의 작은 구멍에 8 mm 꽂음)", at=[]),
]
RINGS = {2: 4, 4: 0}
BUY = []

MU_LIST = (0.3, 0.5)
HAND_N = 10.0                      # 손잡이 끝을 옆으로 미는 힘


# ═════════════════ 기본 도구 ═════════════════
def circ(r, n=128, x=0.0, y=0.0):
    return Point(x, y).buffer(r, max(8, n // 4))


def cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return K.prism(circ(r, n, x, y), z0, z1)


def _sl(g):
    return list(g.geoms) if hasattr(g, "geoms") else [g]


def _vol(a, b):
    ba, bb = a.bounding_box(), b.bounding_box()
    if any(ba[j] >= bb[j + 3] - 1e-9 or bb[j] >= ba[j + 3] - 1e-9 for j in range(3)):
        return 0.0
    return float((a ^ b).volume())


def _dist(a, b, search=30.0):
    return float(a.min_gap(b, search))


# ═════════════════ 하트 곡선과 홈(실제 윤곽) ═════════════════
def heart_center(n=720):
    """홈 가운데 선(핀 가운데가 지나는 길): r = R0 + H·|φ|/π, φ = 0 이 눈(+x), π 가 끝(−x). 반시계"""
    ph = np.linspace(-math.pi, math.pi, 2 * n + 1)[:-1]
    r = R0 + H * np.abs(ph) / math.pi
    return [(float(r[i] * math.cos(ph[i])), float(r[i] * math.sin(ph[i]))) for i in range(len(ph))]


@lru_cache(None)
def heart_poly():
    return Polygon(heart_center())


@lru_cache(None)
def _polys(gap=GAP):
    wh = RHO + gap / 2
    inner = heart_poly().buffer(-wh, 64).simplify(0.01)       # 가운데 하트 섬(홈 안쪽 벽). 눈 쪽은 반지름 wh 로 둥글어요
    outer = heart_poly().buffer(wh, 64).simplify(0.01)        # 홈 바깥쪽 벽. 끝 쪽은 반지름 wh 로 둥글어요
    groove = outer.difference(inner)
    free = groove.buffer(-RHO, 64).simplify(0.01)             # 핀 가운데가 갈 수 있는 곳
    return inner, outer, groove, free


def island_poly(gap=GAP):
    return _polys(gap)[0]


def outer_poly(gap=GAP):
    return _polys(gap)[1]


def groove_poly(gap=GAP):
    return _polys(gap)[2]


def free_poly(gap=GAP):
    return _polys(gap)[3]


# ═════════════════ 핀 따라가기(실제 윤곽으로 홈이 핀을 미는 것) ═════════════════
def _feasible(psi, m=0.0, gap=GAP):
    """캠이 psi 도 돌았을 때 가로선(축에서 위로 m 만큼, 핀 가운데가 지나는 선) 위에서 핀 가운데가 있을 수 있는 구간들(축에서 잰 x)"""
    seg = affinity.rotate(LineString([(-120.0, -m), (120.0, -m)]), psi, origin=(0, 0))      # 캠 틀로 옮긴 선
    g = free_poly(gap).intersection(seg)
    if g.is_empty:
        return []
    out = []
    for p in _sl(g):
        pts = [affinity.rotate(Point(q), -psi, origin=(0, 0)) for q in p.coords]
        xs = [q.x for q in pts]
        out.append((min(xs), max(xs)))
    return sorted(out)


@lru_cache(None)
def simulate(direction=1, revs=3, step=0.5, m=0.0, gap=GAP):
    """캠을 direction(+1 반시계, −1 시계)으로 revs 바퀴 돌리며 핀이 홈 벽에 밀려 가는 자리를 따라감.
    m = 핀 가운데 선이 캠 축 높이에서 벗어난 양(꼬치 놀음). 돌려주는 값: ((각, 핀의 축에서 잰 x, 한 걸음에 밀린 거리), …). 풀이가 없으면 None(끼임)"""
    n = int(round(360.0 * revs / step))
    x = R0
    out = []
    for k in range(n + 1):
        psi = direction * step * k
        iv = _feasible(psi, m, gap)
        if not iv:
            return None
        best = None
        for a, b in iv:
            c = min(max(x, a), b)
            d = abs(c - x)
            if best is None or d < best[0]:
                best = (d, c)
        x = best[1]
        out.append((psi, x, best[0]))
    return tuple(out)


def r_pin(psi_deg, direction=1, m=0.0):
    """캠이 psi 도 돌았을 때(둘째 바퀴 이후) 핀이 축에서 떨어진 거리. 0.5 도 간격 표에서 보간"""
    sim = simulate(direction, 3, 0.5, m)
    per = int(round(360.0 / 0.5))
    u = (psi_deg % 360.0) / 0.5
    i = int(u)
    a = sim[per + i][1]
    b = sim[per + i + 1][1]
    return a + (b - a) * (u - i)


def motion_stats(direction=1, m=0.0, gap=GAP):
    sim = simulate(direction, 3, 0.5, m, gap)
    if sim is None:
        return None
    per = int(round(360.0 / 0.5))
    ser = sim[per:]
    xs = np.array([x for _, x, _ in ser])
    steps = np.abs(np.diff(xs))
    runs, run = [], 0
    eye_runs, end_runs = [], []
    mid_x = (xs.min() + xs.max()) / 2
    for i, mv in enumerate(steps):
        if mv < 1e-4:
            run += 1
        else:
            if run:
                runs.append(run * 0.5)
                if 0 < i - run:                                # 처음부터 서 있던 것(잘린 것)은 빼고 눈·끝으로 나눔
                    (eye_runs if xs[i] < mid_x else end_runs).append(run * 0.5)
            run = 0
    # 일정한 빠르기: 오르는 반 바퀴·내리는 반 바퀴 각각에서 양 끝 15 도를 빼고, 5 도 동안 간 거리를 이상값(34 ÷ 180 ÷ 5)과 견줌
    win = 10
    rates = []
    for i in range(len(xs) - win):
        d0 = ser[i][0] % 180.0
        d1 = d0 + win * 0.5
        if d0 >= 15.0 and d1 <= 165.0:
            rates.append(abs(xs[i + win] - xs[i]) / (H / 180.0 * win * 0.5))
    mid = np.array(rates)
    return dict(lo=float(xs.min()), hi=float(xs.max()), stroke=float(xs.max() - xs.min()),
                vmax=float(mid.max()), vmin=float(mid.min()),
                idle=runs, idle_eye=eye_runs, idle_end=end_runs, rev_diff=max(abs(sim[per * k][1] - sim[per][1]) for k in (2, 3)),
                push=max(d for _, _, d in ser),               # 첫 바퀴(핀을 아무 데나 놓고 시작한 자리 잡기)는 뺌
                push0=max(d for _, _, d in sim[1:per]))


# ═════════════════ 입체(조립 좌표: 뒤판 앞면 d = 0) ═════════════════
@lru_cache(None)
def windows():
    """캠 판을 앞뒤로 뚫는 창: 홈 바깥(가장자리 안쪽)과 하트 섬 안(기둥 둘레 밖)에서, 홈 벽·가장자리·기둥 둘레 살 WIN_WALL 과
    바퀴살(SPOKE_W)을 남김. 모서리는 둥글게(반지름 1)"""
    reg_out = circ(R_DISC - WIN_WALL, 160).difference(outer_poly().buffer(WIN_WALL, 32))
    reg_in = island_poly().buffer(-WIN_WALL, 32).difference(circ(TOWER_D / 2 + WIN_WALL, 64))
    spokes = unary_union([affinity.rotate(box(0.0, -SPOKE_W / 2, R_DISC + 1.0, SPOKE_W / 2), 360.0 * k / N_SPOKE, origin=(0, 0))
                          for k in range(N_SPOKE)])
    w = unary_union([reg_out, reg_in]).difference(spokes)
    w = w.buffer(-1.0, 32).buffer(1.0, 32)
    return unary_union([q for q in _sl(w) if q.area > 12.0]).simplify(0.01)


@lru_cache(None)
def disc_local():
    """홈 판 + 가운데 기둥 + 육각 돌기(한 몸). 원점 = 축"""
    plate = K.prism(circ(R_DISC, 160), Z_DISC0, Z_DISC1)
    plate = plate - K.prism(groove_poly(), Z_GROOVE, Z_DISC1 + 1.0)
    plate = plate - K.prism(windows(), Z_DISC0 - 1.0, Z_DISC1 + 1.0)
    tower = cyl(TOWER_D / 2, Z_DISC1 - 1.0, Z_ARM0, n=96)
    hexb = K.prism(K.hex_shape(across=HEX_AF), Z_ARM0 - 0.5, Z_ARM0 + HEX_H)
    m = plate + tower + hexb
    return m - K.prism(K.turn_hole(), Z_DISC0 - 1.0, Z_ARM0 + HEX_H + 1.0)


def disc_solid(psi, ox=0.0, oy=0.0):
    return disc_local().rotate((0, 0, psi)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def disc_print():
    return disc_local().translate((0.0, 0.0, -Z_DISC0))


def arm_plan():
    return unary_union([circ(8.2, 96), circ(6.0, 64, ARM_R, 0.0)]).convex_hull


@lru_cache(None)
def arm_local():
    """팔(크랭크). 원점 = 축, 팔 방향 +x"""
    m = K.prism(arm_plan(), Z_ARM0, Z_ARM1)
    m = m - K.prism(K.hex_shape(across=HEX_HOLE), Z_ARM0 - 1.0, Z_ARM0 + HEX_H)
    m = m - K.prism(K.turn_hole(), Z_ARM0 - 1.0, Z_ARM1 + 1.0)
    m = m - K.prism(K.fit_hole(ARM_R, 0.0), Z_ARM1 - HANDLE_DEPTH, Z_ARM1 + 1.0)
    return m


def arm_solid(psi, ox=0.0, oy=0.0):
    return arm_local().rotate((0, 0, psi)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def arm_print():
    """앞면이 바닥, 육각 구멍이 위로 열림, 손잡이 구멍은 바닥 쪽에서 파인 막힌 구멍"""
    return arm_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_ARM1))


def bar_plan():
    """막대를 앞에서 본 모양(핀이 원점, +x 가 오른쪽 끝): 긴 구멍 달린 머리 + 가는 막대"""
    head = K.stadium((HEAD_X0 + HEAD_W / 2, 0.0), (HEAD_X1 - HEAD_W / 2, 0.0), HEAD_W)
    strip = box(HEAD_X1 - HEAD_W / 2, -STRIP_W / 2, BAR_R, STRIP_W / 2)
    slot = K.stadium((SLOT_C0, 0.0), (SLOT_C1, 0.0), SL_W)
    return unary_union([head, strip]).difference(slot).simplify(0.01)


@lru_cache(None)
def bar_local():
    m = K.prism(bar_plan(), Z_BAR0, Z_BAR1)
    prof = mf.CrossSection([[(0.0, Z_PIN0), (RHO - 0.5, Z_PIN0), (RHO, Z_PIN0 + PIN_CHAMFER), (RHO, Z_BAR0 + 0.5), (0.0, Z_BAR0 + 0.5)]])
    pin = mf.Manifold.revolve(prof, 48)
    return m + pin


def bar_solid(r, y_t=0.0, y_g=None, dz=0.0, ox=0.0):
    """핀이 캠 축에서 r 만큼 떨어진 자리의 막대. y_t = 긴 구멍(기둥 자리)에서 막대 가운데가 위로 벗어난 양,
    y_g = 안내 자리에서 벗어난 양(다르면 막대가 기울어요). dz 는 앞으로 들린 양"""
    m = bar_local().translate((AX[0] + ox + r, AX[1] + y_t, dz))
    if y_g is not None and abs(y_g - y_t) > 1e-12:
        th = math.degrees(math.atan2(y_g - y_t, GUIDE_X - (AX[0] + ox)))
        px, py = AX[0] + ox, AX[1] + y_t
        m = m.translate((-px, -py, 0.0)).rotate((0.0, 0.0, th)).translate((px, py, 0.0))
    return m


def bar_print():
    """핀이 위로 서도록 뒤집어 눕힘"""
    return bar_local().rotate((180.0, 0.0, 0.0)).translate((0.0, 0.0, Z_BAR1))


def guide_plan():
    return box(-G_L / 2, -G_W / 2, G_L / 2, G_W / 2)


@lru_cache(None)
def guide_local():
    """안내 받침. 원점 = 막대 높이의 안내 가운데, 구멍 둘이 위아래 20 mm"""
    m = K.prism(guide_plan(), 0.0, G_H)
    for sy in (-1, 1):
        m = m - K.prism(K.fit_hole(0.0, sy * GUIDE_DY), -1.0, G_H + 1.0)
    tun = mf.Manifold.cube((G_L + 2.0, TUN_W, TUN_Z1 - TUN_Z0)).translate((-G_L / 2 - 1.0, -TUN_W / 2, TUN_Z0))
    return m - tun


def guide_solid(dx=0.0, dy=0.0):
    return guide_local().translate((GUIDE_X + dx, BAR_Y + dy, 0.0))


def guide_print():
    """긴 쪽 끝면(터널이 세로로 서는 면)을 바닥에 놓음"""
    m = guide_local().rotate((0.0, 90.0, 0.0))
    bb = m.bounding_box()
    return m.translate((-bb[0], -bb[1], -bb[2]))


# ═════════════════ 꼬치·고리·무대 입체 ═════════════════
def _sk(x, y, d0, d1, r=None):
    r = K.SKEWER_D / 2 if r is None else r
    return mf.Manifold.cylinder(d1 - d0, r, r, 32).translate((x, y, d0))


def _ring(x, y, d0, t=RING_T):
    return K.prism(circ(K.RING_OD / 2, 64, x, y).difference(circ(K.RING_D / 2, 48, x, y)), d0, d0 + t)


def _box3(x0, x1, y0, y1, d0, d1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, d1 - d0)).translate((x0, y0, d0))


def axis_skewer(ox=0.0, oy=0.0):
    return _sk(AX[0] + ox, AX[1] + oy, -SK_BACK, SK_FRONT)


def back_ring(ox=0.0, oy=0.0):
    return _ring(AX[0] + ox, AX[1] + oy, 0.0)


def front_ring(ox=0.0, oy=0.0):
    return _ring(AX[0] + ox, AX[1] + oy, Z_RING_F)


def guide_skewers(dx=0.0, dy=0.0):
    return [_sk(K.hole(h)[0] + dx, K.hole(h)[1] + dy, -SK_BACK, G_SK_FRONT) for h in GUIDE_H]


def guide_rings(dx=0.0, dy=0.0):
    return [_ring(K.hole(h)[0] + dx, K.hole(h)[1] + dy, G_RING_D0) for h in GUIDE_H]


def handle_local():
    return _sk(ARM_R, 0.0, Z_ARM1 - HANDLE_DEPTH, Z_ARM1 + HANDLE_FREE)


def handle_solid(psi, ox=0.0, oy=0.0):
    return handle_local().rotate((0, 0, psi)).translate((AX[0] + ox, AX[1] + oy, 0.0))


def handle_pos(psi):
    a = math.radians(psi)
    return (AX[0] + ARM_R * math.cos(a), AX[1] + ARM_R * math.sin(a))


def board_slab():
    return _box3(-115.0, 115.0, 3.0, 173.0, -K.BOARD_T, 0.0)


def base_slab():
    return _box3(-120.0, 120.0, 0.0, K.BASE_TOP, -33.0, 63.0)


def statics(ox=0.0, oy=0.0, gdx=0.0, gdy=0.0):
    """움직이지 않는 것(꼬치·고리·안내는 꼬치 놀음만큼 비킬 수 있음). 이름 → 입체"""
    st = {"뒤판": board_slab(), "바닥판": base_slab(), "축 꼬치": axis_skewer(ox, oy), "뒤 고리": back_ring(ox, oy),
          "앞 고리": front_ring(ox, oy), "안내": guide_solid(gdx, gdy)}
    for h, s in zip(GUIDE_H, guide_skewers(gdx, gdy)):
        st[f"안내 꼬치 {h}"] = s
    for h, s in zip(GUIDE_H, guide_rings(gdx, gdy)):
        st[f"안내 고리 {h}"] = s
    return st


def dynamics(psi, r, ox=0.0, oy=0.0, y_t=None, y_g=0.0, dz=0.0):
    """캠이 psi 도 돈 자리의 도는 것·오가는 것"""
    y_t = oy if y_t is None else y_t
    return {"캠": disc_solid(psi, ox, oy), "팔": arm_solid(psi, ox, oy), "손잡이 꼬치": handle_solid(psi, ox, oy),
            "막대": bar_solid(r, y_t - 0.0, y_g, dz, ox)}


# ═════════════════ 부품 표 ═════════════════
PARTS = [
    dict(file="097-disc.stl", label="홈이 파인 하트 캠(가운데 기둥·육각 돌기 한 몸)", count=1, make=disc_print,
         pose="뒷면을 바닥에 놓고 홈이 위로 오게 뽑아요(받침 없어요)"),
    dict(file="097-arm.stl", label="손잡이 팔(크랭크)", count=1, make=arm_print,
         pose="앞면(손잡이 구멍이 열린 면)을 바닥에 놓고 육각 구멍이 위로 열리게 뽑아요(받침 없어요)"),
    dict(file="097-bar.stl", label="핀 달린 가로 막대(긴 구멍 머리 + 핀)", count=1, make=bar_print,
         pose="납작하게 눕히고 핀이 위로 서게 뽑아요(받침 없어요)"),
    dict(file="097-guide.stl", label="안내 받침", count=1, make=guide_print,
         pose="터널이 세로로 서도록 작은 끝면을 바닥에 놓고 뽑아요(받침 없어요)"),
]


# ═════════════════ 힘: 막대가 안내에서 끼는지(압력각과 마찰) ═════════════════
def _jam_modes(contacts):
    """막대가 닿을 수 있는 곳(긴 구멍 안의 기둥, 안내 터널 양끝)에서 두 곳에 위·아래로 닿아 기우는 자세 가운데,
    다른 곳에서 틈 밖으로 나가지 않는 것만 남김. contacts = [(핀에서 잰 x, 한쪽 틈, 닿는 면의 막대 가운데에서 잰 높이, 긴 구멍 여부)]"""
    out = []
    pts = [(k, s) for k in range(len(contacts)) for s in (1, -1)]
    for (k1, s1), (k2, s2) in itertools.combinations(pts, 2):
        if k1 == k2:
            continue
        x1, c1 = contacts[k1][:2]
        x2, c2 = contacts[k2][:2]
        if abs(x1 - x2) < 1e-9:
            continue
        phi = (s2 * c2 - s1 * c1) / (x2 - x1)
        y0 = s1 * c1 - phi * x1
        if all(abs(y0 + phi * c[0]) <= c[1] + 1e-9 for c in contacts):
            out.append(((k1, s1), (k2, s2)))
    return out


def jam_contacts(r):
    """핀이 축에서 r 떨어졌을 때 막대가 닿는 곳(핀을 원점, 막대 방향 x)"""
    xp = AX[0] + r
    return [(-r, (SL_W - TOWER_D) / 2, SL_W / 2, True),
            (GUIDE_X - G_L / 2 - xp, (TUN_W - STRIP_W) / 2, STRIP_W / 2, False),
            (GUIDE_X + G_L / 2 - xp, (TUN_W - STRIP_W) / 2, STRIP_W / 2, False)]


def jam_contacts_096(r):
    """096(실제로 뽑아 잘 도는 것)의 막대가 닿는 곳: 한쪽에 몰린 안내 받침 둘의 터널 양끝(둥근 끝을 원점)"""
    xp = C096_AX_X + r
    return [(x - xp, C096_CLR, C096_HALF, False) for x in C096_TUN]


def jam_net(r, mw, mg, eps=None, contacts=None, rho=None):
    """홈이 핀을 미는 힘(벽에 수직으로 N, 벽을 따라 마찰 mw·N) 1 당, 안내의 마찰 mg 를 이기고 막대를 움직이는 데 남는 힘(0 이하면 끼임).
    핀이 홈 벽에 닿는 점의 방향(오르는 쪽·내리는 쪽, 위·아래, 마찰 방향)을 모두 바꿔 가며 가장 나쁜 것을 돌려줌.
    막대는 닿는 두 곳에서 틈만큼 기울어 자리잡고, 닿은 곳에서 눌리는 힘 n 마다 마찰 mg·n 이 움직임을 막음(힘·돌림힘 균형).
    긴 구멍 속 기둥은 돌지만, 기둥 겉의 빠르기(반지름 6 × 각속도)가 막대 빠르기(오름 ÷ 반 바퀴 × 각속도 = 11.1 × 각속도)보다 늘 느려서
    기둥에 닿는 곳의 마찰도 멈춘 안내처럼 늘 막대 움직임을 거슬러요 — 그래서 같은 식으로 셈."""
    if eps is None:
        eps = math.atan((H / math.pi) / r)
    rho = RHO if rho is None else rho
    contacts = jam_contacts(r) if contacts is None else contacts
    modes = _jam_modes(contacts)
    best = 9.0
    for sx in (1, -1):
        for sy in (1, -1):
            for sf in (1, -1):
                n = np.array([sx * math.cos(eps), sy * math.sin(eps)])
                t = np.array([-n[1], n[0]]) * sf
                F = n + mw * t
                Mp = -rho * mw * (n[0] * t[1] - n[1] * t[0])      # 마찰이 핀 둘레에서 만드는 돌림힘
                for (k1, s1), (k2, s2) in modes:
                    cols = []
                    for k, s in ((k1, s1), (k2, s2)):
                        x, c, w, slot = contacts[k]
                        cols.append((s, x, (-s * w) if slot else (s * w)))
                    A = np.array([[1.0, 1.0],
                                  [-cols[0][1] + cols[0][2] * sx * mg * cols[0][0], -cols[1][1] + cols[1][2] * sx * mg * cols[1][0]]])
                    try:
                        u = np.linalg.solve(A, np.array([F[1], -Mp]))
                    except np.linalg.LinAlgError:
                        continue
                    nn = [cols[0][0] * u[0], cols[1][0] * u[1]]
                    if min(nn) < -1e-9:
                        continue
                    fx = F[0] * sx - mg * (nn[0] + nn[1])
                    best = min(best, fx / float(np.linalg.norm(F)))
    return best


@lru_cache(None)
def jam_scan():
    """마찰 짝마다 핀이 오가는 모든 자리(1 mm 간격)에서: 097 의 남는 힘 가장 작은 것, 같은 자리의 096 값, 097 − 096 가장 작은 것"""
    st = motion_stats()
    rs = list(np.arange(st["lo"], st["hi"] + 1e-9, 1.0)) + [st["hi"]]
    out = {}
    for mw in MU_LIST:
        for mg in MU_LIST:
            n97 = [jam_net(float(r), mw, mg) for r in rs]
            n96 = [jam_net(float(r), mw, mg, contacts=jam_contacts_096(float(r)), rho=C096_RHO) for r in rs]
            out[(mw, mg)] = dict(n97=min(n97), r97=float(rs[int(np.argmin(n97))]), n96=min(n96),
                                 diff=min(a - b for a, b in zip(n97, n96)))
    return out


# ═════════════════ 안내 글 ═════════════════
IDLE_FORM = math.degrees(GAP / (H / math.pi))          # 틈 때문에 방향이 바뀔 때 서 있는 캠 각(계산, 도)


def idle_ends():
    """실제 윤곽 따라가기에서 방향이 바뀔 때 막대가 서 있는 캠 각: (끝에서, 눈에서), 양 방향 가운데 큰 것.
    눈에서는 바깥 벽 두 갈래가 만나는 뾰족한 등성이 때문에 핀이 홈 가운데 선 끝까지 못 들어가서 더 길어요"""
    a, b = motion_stats(1), motion_stats(-1)
    return max(a["idle_end"] + b["idle_end"]), max(a["idle_eye"] + b["idle_eye"])


IDLE_END, IDLE_EYE = idle_ends()

GUIDE = dict(
    principle="캠은 돌면서 막대를 밀고 당기는, 모양이 있는 바퀴예요. 096 번과 같은 하트 모양 캠인데, 이번에는 캠 면에 하트 모양의 홈(파인 길)이 닫힌 고리로 파여 있고, 막대의 핀이 그 홈 안에 들어 있어요. "
              "캠이 돌면 홈의 안쪽 벽(가운데 솟은 부분, 섬)이 핀을 밀어 내고, 바깥쪽 벽이 핀을 끌어당겨요. 그래서 096 번처럼 막대를 캠에 붙여 둘 고무줄이나 무게가 필요 없어요. "
              f"홈 가운데 선의 반지름이 반 바퀴 동안 {R0:g} mm 에서 {R_END:g} mm 까지 고르게 늘었다가 반 바퀴 동안 고르게 줄어서, 막대는 거의 같은 빠르기로 오가요. "
              "096 번과 다른 점이 있어요. 096 은 캠 가장자리가 막대를 밀기만 하고 되돌림은 고무줄·무게가 했어요. 097 은 홈이 핀을 양쪽에서 잡아서 밀기도 하고 당기기도 해요.",
    steps=[
        "꼬치를 표대로 잘라요. 40 mm 1개(캠 축), 30 mm 2개(안내 받침), 35 mm 1개(손잡이)예요. 자른 끝은 사포로 매끈하게 다듬어요. 무대는 똑바로 세워 놓아요.",
        f"뒤판 {AX_H} 구멍에 40 mm 꼬치를 뒤에서 꼭 끼워요. 앞으로 {SK_FRONT:g} mm 나오고 뒤로 2 mm 남아요. 얇은 고리(2 mm) 1개를 뒤판에 닿게 밀어 넣어요.",
        "하트 홈이 파인 캠을 홈이 앞을 보게 꼬치에 끼워요. 가운데에 기둥이 앞으로 솟아 있어요. 캠은 가볍게 돌아야 해요.",
        "안내 받침을 가로 막대의 가는 쪽(오른쪽) 끝에서 끼워 막대에 걸쳐 둬요.",
        "막대의 긴 구멍을 캠의 기둥에 씌우듯이 막대를 내려놓아요. 핀은 하트 홈 속으로 들어가고, 막대는 오른쪽으로 길게 놓여요.",
        f"안내 받침을 막대를 따라 {GUIDE_H[0]}·{GUIDE_H[1]} 구멍 앞으로 밀어요. 막대가 받침 속에서 매끄럽게 미끄러져야 해요.",
        "30 mm 꼬치 둘을 안내 받침의 구멍에 앞에서 끼워 뒤판 구멍까지 꼭 밀어요. 꼬치 앞끝마다 얇은 고리를 끼워요.",
        "팔(손잡이를 달아 캠을 돌리는 크랭크)의 육각(여섯 모) 구멍을 캠 기둥 위의 육각 돌기에 맞춰 끼워요. 팔은 기둥 위에 앉아요.",
        "꼬치 앞끝에 얇은 고리 1개를 끼워 팔이 빠지지 않게 해요.",
        "35 mm 꼬치를 팔 끝의 작은 구멍에 바닥에 닿을 때까지 꽂아요(8 mm 가 들어가요). 손잡이예요.",
        "손잡이를 잡고 천천히 돌려요. 핀이 홈을 따라가며 막대가 같은 빠르기로 나갔다 들어와요. 반대 방향으로도 돌려 봐요. 방향을 바꿀 때 막대가 잠깐 서 있어요.",
    ],
    ask=["캠이 한 바퀴 돌 때 막대는 몇 번 오가고, 막대가 가장 멀리 나가 있을 때 핀은 하트 홈의 어느 곳에 있나요? 096 번은 되돌림에 고무줄이나 무게가 필요했는데 097 번은 왜 필요 없을까요?",
         f"손잡이를 돌리다가 방향을 바꾸면 막대가 잠깐 가만히 서 있어요. 핀과 홈 사이에 틈이 {GAP:g} mm 있어서 그래요. 틈이 더 크면 서 있는 각도가 어떻게 달라질까요?"],
    simplify=[
        f"하트 곡선은 096 번과 똑같이 했어요(하트의 오목한 곳인 눈에서 축까지 {R0:g} mm, 반 바퀴 동안 오르는 거리 {H:g} mm). 모델 097 은 눈 11 mm, 오르는 거리 34 mm 로 조금 작아요. "
        "096 은 실제로 뽑아서 잘 도는 것을 확인했고, 097 은 막대를 핀 양쪽(캠 기둥과 안내)에서 받쳐서 096 보다 막대가 기울어 눌리는 힘이 적어요. "
        f"캠 반지름은 모델 50 mm 보다 조금 큰 {R_DISC:g} mm 예요. 판에는 창을 뚫어 가볍게 했어요.",
        f"핀 지름 5.5 mm 는 모델과 같고, 홈 폭은 모델 5.8 mm 를 {2 * WH:.1f} mm 로 조금 넓혔어요(핀과 홈 사이 틈이 한쪽 0.15 mm 에서 {GAP / 2:g} mm). 출력이 조금 틀려도 핀이 끼지 않게 하려는 거예요. "
        f"그 대신 방향이 바뀔 때마다 캠이 조금 헛돌고(가장 멀리 나간 곳에서 {IDLE_END:.0f}도쯤, 가장 들어온 곳에서 {IDLE_EYE:.0f}도쯤 막대가 가만히 서 있어요), 왕복 거리가 {H:g} mm 보다 1 mm 남짓 짧아요.",
        "모델의 막대는 오른쪽 안내 둘로만 받쳐요. 여기서는 막대 왼쪽에 긴 구멍 달린 머리를 붙여 캠의 가운데 기둥을 감싸게 했어요. 핀 한쪽만 받치면 핀이 옆으로 미는 힘 때문에 막대가 안내에서 끼기 때문이에요. 핀 양쪽을 받치면 끼지 않아요. "
        "막대 오른쪽의 안내 받침은 모델의 둘을 하나로 줄이고, 꼬치 둘(O6·O10)로 뒤판에 걸어요.",
        "모델의 핀은 돌아가는 롤러(작은 바퀴)예요. 여기서는 돌지 않는 둥근 핀이라 홈 벽에 미끄러져요. 홈에 닿는 면이 매끄럽게 나오도록 핀 끝을 조금 깎았어요.",
        "손잡이는 모델에 없던 보충 부품이에요. 막대가 캠 앞을 지나가서 캠에 손잡이를 바로 달 수 없어요. 그래서 가운데 기둥 위에 육각으로 끼우는 팔을 얹고, 팔 끝에 꼬치 손잡이를 꽂아요. 팔은 막대보다 앞에 있어요.",
        f"캠 축 {AX_H} 는 모델 자리에서 5.6 mm 옮겼어요(구멍 격자 10 mm 에 맞춤). 홈 깊이는 모델 4 mm 를 {DG:g} mm 로 늘려 핀이 더 깊이 잡혀요. 캠 뒤쪽 면에는 홈 바닥 벽 {FLOOR:g} mm 를 남겼어요.",
    ],
    note="캠은 뒷면을 바닥에 놓고 홈이 위로 오게 뽑아요(받침 없어요). 팔은 앞면을 바닥에, 막대는 핀이 위로 서게 눕혀서, 안내 받침은 터널이 세로로 서게 작은 끝면을 바닥에 놓고 뽑아요. "
         f"모두 받침(서포트)이 필요 없어요. 핀과 홈 사이 틈이 한쪽 {GAP / 2:g} mm 라서, 핀이 뻑뻑하면 핀 옆을 사포로 살짝 다듬어요. 채움 20퍼센트 이상, 벽 3겹으로 해요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 도우미 ═════════════════
def _watertight(m):
    """build 와 같게 STL(float32)로 저장했다 다시 읽어 물샐틈없는지"""
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    tm = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    return bool(tm.is_watertight)


def _modulus(g):
    """단면(shapely)의 굽힘 단면 계수의 최솟값(굽히는 방향을 15 도씩 돌려 가며). mm 세제곱"""
    g = affinity.translate(g, -g.centroid.x, -g.centroid.y)
    best = 1e9
    for a in range(0, 180, 15):
        r = affinity.rotate(g, a, origin=(0, 0))
        inertia = 0.0
        for p in _sl(r):
            p = orient(p)
            for ring in [p.exterior] + list(p.interiors):
                c = list(ring.coords)
                for (x0, y0), (x1, y1) in zip(c, c[1:]):
                    inertia += (x0 * y1 - x1 * y0) * (y0 * y0 + y0 * y1 + y1 * y1) / 12.0
        best = min(best, inertia / max(abs(r.bounds[1]), abs(r.bounds[3])))
    return best


def bridge_span(make, dz=0.4, tol=0.45):
    """층마다 바로 아래 층(tol 둘레 넓힘: 45도 안팎까지는 받침 없이 쌓임) 밖으로 나온 부분의 가장 넓은 폭 = 공중에 걸친 다리 길이(mm).
    0 이면 공중에 뜬 곳이 없음. 입체를 0.4 mm 마다 실제로 잘라 잼"""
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


def tower_stress():
    """손잡이 끝(손가락이 잡는 곳 가운데)을 옆으로 HAND_N 밀 때, 가운데 기둥·육각 돌기를 0.5 mm 마다 실제 입체에서 잘라
    (서 뽑는 층이 기둥을 가로지르므로 층 사이 응력) 굽힘 응력이 가장 큰 곳. 단위 메가파스칼"""
    m = disc_local()
    z_force = Z_ARM1 + HANDLE_FREE - 7.5
    best = None
    z = Z_DISC1 + 0.3
    while z < Z_ARM0 + HEX_H - 0.2:
        sl = K.D.man_slice(m, z).intersection(circ(TOWER_D / 2 + 0.5, 64))
        comp = [q for q in _sl(sl) if q.area > 5.0]
        if comp:
            q = max(comp, key=lambda t: t.area)
            sig = HAND_N * (z_force - z) / _modulus(q)
            if best is None or sig > best[0]:
                best = (sig, z)
        z += 0.5
    return best


def pin_r(psi, m, near):
    """캠이 psi 도 돈 자리에서 가로선이 m 만큼 벗어났을 때, 핀 가운데가 near 에 가장 가깝게 있을 수 있는 자리(없으면 None)"""
    iv = _feasible(psi, m)
    best = None
    for a, b in iv:
        c = min(max(near, a), b)
        if best is None or abs(c - near) < best[0]:
            best = (abs(c - near), c)
    return None if best is None else best[1]


def scan_overlaps(psis=range(0, 360, 15), direction=1):
    """한 바퀴를 돌며 모든 쌍의 겹친 부피 중 가장 큰 것(도는 것·오가는 것끼리, 그리고 움직이지 않는 것과)"""
    st = statics()
    names = list(st)
    worst, who, n = 0.0, "", 0
    for a, b in itertools.combinations(names, 2):     # 움직이지 않는 것끼리(한 번만). 뒤판과 바닥판은 서로 끼워진 무대라 뺌
        if a in ("뒤판", "바닥판") or b in ("뒤판", "바닥판"):      # 꼬치·안내는 뒤판 구멍·면에 꽂히고 닿는 것이 맞아서 뺌
            continue
        v = _vol(st[a], st[b])
        n += 1
        if v > worst:
            worst, who = v, f"{a}와 {b}"
    for psi in psis:
        dyn = dynamics(psi * direction, r_pin(psi * direction % 360.0, direction))
        dn = list(dyn)
        for i, a in enumerate(dn):
            for b in dn[i + 1:]:
                v = _vol(dyn[a], dyn[b])
                n += 1
                if v > worst:
                    worst, who = v, f"{a}와 {b}({psi * direction % 360:.0f}도)"
            for b, mb in st.items():
                v = _vol(dyn[a], mb)
                n += 1
                if v > worst:
                    worst, who = v, f"{a}와 {b}({psi * direction % 360:.0f}도)"
    return worst, who, n


def scan_play(psis=(0, 90, 180, 270), pl=0.3, hub=0.14):
    """꼬치 놀음: 캠 축 꼬치가 위아래·좌우로 ±pl, 캠이 꼬치 둘레에서 ±hub(구멍이 꼬치보다 큰 만큼: 둘레로 0.2), 안내(꼬치 둘)가 ±pl 비껴도
    부품끼리 안 겹치고 핀이 홈 안에서 움직일 수 있는지. 막대는 긴 구멍(기둥 자리)과 안내 터널 양끝 세 곳의 틈 안에서 가능한 가장 기운 곧은 선으로 놓음"""
    worst, who, n = 0.0, "", 0
    no_sol = 0
    c_s = (SL_W - TOWER_D) / 2
    c_g = (TUN_W - STRIP_W) / 2
    k = 0.97                                              # 틈의 97 퍼센트까지(꼭 닿는 자리는 겹침 0 으로 보지 않음)
    disc_offs = []
    for sx, sy in itertools.product((pl, -pl), repeat=2):
        for hx, hy in ((hub, hub), (-hub, -hub), (hub, -hub), (-hub, hub)):
            disc_offs.append((sx, sy, hx, hy))
    for sx, sy, hx, hy in disc_offs:
        ox, oy = sx + hx, sy + hy                         # 캠 가운데(기둥 가운데)가 비낀 양
        for gd in (pl, -pl):
            st = statics(sx, sy, gd, gd)
            xt, xg = AX[0] + ox, GUIDE_X + gd
            pts = [(xt, oy, c_s), (xg - G_L / 2, BAR_Y * 0 + gd, c_g), (xg + G_L / 2, gd, c_g)]
            lines = []
            for (i1, s1), (i2, s2) in itertools.combinations([(i, s) for i in range(3) for s in (1, -1)], 2):
                if i1 == i2:
                    continue
                x1, y1, c1 = pts[i1]
                x2, y2, c2 = pts[i2]
                yy1, yy2 = y1 + s1 * k * c1, y2 + s2 * k * c2
                sl = (yy2 - yy1) / (x2 - x1)
                f = lambda x: yy1 + sl * (x - x1)
                if all(abs(f(x) - y) <= c + 1e-9 for x, y, c in pts):
                    lines.append((f(xt), f(GUIDE_X)))
            for (y_t, y_g) in lines:
                for psi in psis:
                    near = r_pin(psi)                     # 반시계로 돌려 온 핀 자리(꼬치가 바르게 있을 때)
                    r, rr = near, near
                    for _ in range(3):
                        y_p = y_t + (y_g - y_t) * (xt + r - xt) / (GUIDE_X - xt)
                        rr = pin_r(psi, y_p - oy, near)
                        if rr is None:
                            break
                        r = rr
                    if rr is None:
                        no_sol += 1
                        continue
                    dyn = {"캠": disc_solid(psi, ox, oy), "팔": arm_solid(psi, ox, oy), "손잡이 꼬치": handle_solid(psi, ox, oy),
                           "막대": bar_solid(r, y_t, y_g, 0.0, ox)}
                    for a, ma in dyn.items():
                        for b, mb in st.items():
                            if b in ("뒤판", "바닥판") and a != "막대":
                                continue
                            v = _vol(ma, mb)
                            n += 1
                            if v > worst:
                                worst, who = v, f"{a}와 {b}"
                    for a, b in (("캠", "막대"), ("팔", "막대"), ("손잡이 꼬치", "막대")):
                        v = _vol(dyn[a], dyn[b])
                        n += 1
                        if v > worst:
                            worst, who = v, f"{a}와 {b}"
    return worst, who, n, no_sol


def pull_test(psis=range(0, 360, 30)):
    """핀이 앞으로 빠지는지 실제로 밀어 봄. 막대를 터널 천장까지(앞으로 틈만큼) 띄운 뒤, 터널 왼쪽 천장 모서리를 받침점으로
    머리(기둥) 쪽을 0.1 mm 씩 들어 올려 팔(앞 고리까지 앞으로 뜬 자리)·앞 고리·꼬치에 처음 닿는 높이를 찾음. 그때 핀 끝이 뜬 양과 홈에 남은 깊이"""
    px, pz = GUIDE_X - G_L / 2, TUN_Z1
    stops, lifts, ins, who = [], [], [], set()
    ok = True
    for psi in psis:
        r = r_pin(psi)
        base = bar_solid(r, dz=TUN_Z1 - Z_BAR1)
        blockers = {"팔": arm_solid(psi).translate((0, 0, RING_GAP)), "앞 고리": front_ring(), "캠 축 꼬치": axis_skewer()}
        stop = None
        for k in range(1, 61):
            dh = 0.1 * k
            beta = math.degrees(math.atan2(dh, px - AX[0]))
            m = base.translate((-px, 0.0, -pz)).rotate((0.0, beta, 0.0)).translate((px, 0.0, pz))
            hit = [n_ for n_, b_ in blockers.items() if _vol(m, b_) > 0.01]
            if hit:
                stop = dh
                who.update(hit)
                break
        if stop is None:
            ok = False
            continue
        pin_lift = (TUN_Z1 - Z_BAR1) + stop * (px - (AX[0] + r)) / (px - AX[0])
        stops.append(stop)
        lifts.append(pin_lift)
        ins.append(Z_DISC1 - (Z_PIN0 + pin_lift))
    if not stops:
        return dict(ok=False, lo_stop=0.0, hi_stop=0.0, pin_lift=0.0, min_in=0.0, who="없음")
    return dict(ok=ok, lo_stop=min(stops), hi_stop=max(stops), pin_lift=max(lifts), min_in=min(ins), who="·".join(sorted(who)))


def _assembly_path():
    """조립 순서를 입체로: 겹친 부피 가장 큰 것과 길(가까운 쪽부터 한 단계씩 내려놓음)"""
    r0 = r_pin(0.0)
    d, a, hs = disc_solid(0.0), arm_solid(0.0), handle_solid(0.0)
    bar, g = bar_solid(r0), guide_solid()
    sk, br, fr = axis_skewer(), back_ring(), front_ring()
    gsk, grg = guide_skewers(), guide_rings()
    board = board_slab()

    def drop(m, others, dzs=(40.0, 30.0, 20.0, 10.0, 5.0, 2.0, 0.0)):
        return max(_vol(m.translate((0, 0, dz)), o) for dz in dzs for o in others)

    res = {}
    res["캠을 꼬치에 끼움"] = drop(d, [sk, br, board])
    res["막대(안내를 끼운 채)를 캠 위로 내림"] = max(drop(bar, [d, sk, br, board]), drop(g, [d, sk, br, board]))
    res["안내 꼬치를 앞에서 꽂음"] = max(drop(s, [g, bar, d] + [x for x in gsk if x is not s]) for s in gsk)
    res["안내 고리를 끼움"] = max(drop(r, [g, bar] + gsk) for r in grg)
    res["팔을 육각 돌기에 얹음"] = drop(a, [d, bar, sk, g] + gsk + grg)
    res["앞 고리를 끼움"] = drop(fr, [a, sk, d, bar])
    res["손잡이 꼬치를 꽂음"] = drop(hs, [a, fr, bar, d, g])
    # 안내를 막대 오른쪽 끝에서 끼워 밀어 오는 길(막대는 먼저 내려놓은 뒤 안내를 가는 쪽에서 밀어도 됨)
    slide = 0.0
    for dx in np.arange(60.0, -1.0, -5.0):
        slide = max(slide, _vol(guide_solid(dx), bar))
    res["안내를 막대 오른쪽 끝에서 밀어 옴"] = slide
    return res


def check():
    rows = []
    st = motion_stats(1)
    stb = motion_stats(-1)
    # 1 자리
    pts = [AX] + [K.hole(h) for h in GUIDE_H]
    names = [K.name_of(*p) for p in pts]
    sh = math.hypot(AX[0] - M_AX[0], AX[1] - M_AX[1])
    ok1 = (all(names) and names[0] == AX_H and tuple(names[1:]) == GUIDE_H and abs(K.hole(GUIDE_H[0])[1] - (BAR_Y - GUIDE_DY)) < 1e-9
           and abs(K.hole(GUIDE_H[1])[1] - (BAR_Y + GUIDE_DY)) < 1e-9 and K.hole(GUIDE_H[0])[0] == K.hole(GUIDE_H[1])[0])
    ext = [AX[0] - R_DISC, AX[0] + R_DISC, AX[1] - R_DISC, AX[1] + R_DISC]
    ok1 = ok1 and ext[0] >= K.BOARD_X[0] + 2.0 and ext[2] >= K.BASE_TOP + 2.0 and ext[3] <= K.BOARD_Y[1] - 2.0
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위, 캠이 뒤판 안", ok1,
                      f"캠 축 {names[0]}(모델 자리에서 {sh:.1f} mm 옮김), 안내 꼬치 {names[1]}·{names[2]}(막대 높이에서 위아래 {GUIDE_DY:g} mm), "
                      f"캠 가로 {ext[0]:.0f}~{ext[1]:.0f}, 세로 {ext[2]:.0f}~{ext[3]:.0f} mm (뒤판 {K.BOARD_X[0]:.0f}~{K.BOARD_X[1]:.0f}, 바닥판 위 {K.BASE_TOP:g})"))
    # 2 원본과 같은 것을 입체에서 잼
    sl = K.D.man_slice(disc_local(), (Z_GROOVE + Z_DISC1) / 2)
    gv = circ(R_DISC - 0.01, 160).difference(sl).difference(windows().buffer(0.05, 16)).difference(circ(9.0, 64))
    lo = gv.area / heart_poly().length / 2           # 홈 폭의 반 = 홈 넓이 ÷ 가운데 선 길이 ÷ 2
    pin_sl = K.D.man_slice(bar_local(), Z_PIN0 + 2.0)
    pb = max(pin_sl.geoms if hasattr(pin_sl, "geoms") else [pin_sl], key=lambda q: q.area).bounds
    pin_d = (pb[2] - pb[0] + pb[3] - pb[1]) / 2
    st_small = motion_stats(1, 0.0, 0.1)
    rows.append(K.row("원본과 같은 것: 핀 지름 5.5, 홈 폭 = 핀 + 틈, 하트 곡선은 096 과 같은 눈 13·오름 35(틈이 거의 없을 때), 틈만큼 오름이 줄어듦(만든 입체를 잘라서 잼)",
                      abs(pin_d - 2 * M_RHO) < 0.1 and abs(2 * lo - (2 * RHO + GAP)) < 0.1 and st_small is not None and abs(st_small["stroke"] - H) < 1.0
                      and abs(st["stroke"] - (st_small["stroke"] - (GAP - 0.1))) < 0.15 and R0 == 13.0 and H == 35.0,
                      f"핀 {pin_d:.2f}(모델 {2 * M_RHO:.1f}), 홈 폭 {2 * lo:.2f}(= 핀 {2 * RHO:.1f} + 틈 {GAP:g}, 모델 {M_WIDTH:.1f}), "
                      f"틈 0.1 로 시험하면 오름 {st_small['stroke']:.2f}(096 과 같은 {H:g}, 모델 097 은 {M_H:g}; 눈의 바깥 벽 등성이 때문에 핀이 0.8 mm 쯤 덜 들어와요), "
                      f"틈 {GAP:g} 이면 {st['stroke']:.2f} mm"))
    # 3 움직임(실제 윤곽, 홈이 핀을 미는 것을 3바퀴, 양 방향)
    rows.append(K.row("한 바퀴 내내 핀이 홈에서 안 걸리고 일정한 빠르기로 오감: 홈의 실제 윤곽으로 반시계·시계 3바퀴를 따라가 봄(뾰족한 끝·오목한 눈 지나는 곳 포함)",
                      st is not None and stb is not None and 0.97 <= st["vmin"] and st["vmax"] <= 1.03 and 0.97 <= stb["vmin"] and stb["vmax"] <= 1.03
                      and st["push"] < 0.2 and stb["push"] < 0.2,
                      f"반시계: 핀이 축에서 {st['lo']:.2f}~{st['hi']:.2f} mm, 오간 거리 {st['stroke']:.2f}, 빠르기가 이상값의 {100 * st['vmin']:.0f}~{100 * st['vmax']:.0f} 퍼센트(양 끝 15도 뺌) / "
                      f"시계: {stb['lo']:.2f}~{stb['hi']:.2f}, {100 * stb['vmin']:.0f}~{100 * stb['vmax']:.0f} 퍼센트. 0.5도 걸음마다 핀이 밀린 거리 가장 큼 {max(st['push'], stb['push']):.3f} mm"))
    rows.append(K.row("이어 돌려도 어긋남이 쌓이지 않고 거꾸로 돌려도 같은 왕복", st["rev_diff"] < 0.01 and stb["rev_diff"] < 0.01
                      and abs(st["lo"] - stb["lo"]) < 0.05 and abs(st["hi"] - stb["hi"]) < 0.05,
                      f"한 바퀴 뒤 핀 자리 차이 {max(st['rev_diff'], stb['rev_diff']):.4f} mm, 시계·반시계 오간 거리 차 {abs(st['stroke'] - stb['stroke']):.3f} mm"))
    idle_in = st["idle"][1:-1] if len(st["idle"]) > 2 else st["idle"]
    idle_b = stb["idle"][1:-1] if len(stb["idle"]) > 2 else stb["idle"]
    ids = idle_in + idle_b
    ends = st["idle_end"] + stb["idle_end"]
    eyes = st["idle_eye"] + stb["idle_eye"]
    rows.append(K.row("방향이 바뀌는 곳(눈·끝)마다 헛걸음(캠이 돌아도 막대가 서 있음)이 틈만큼 있고 10도를 넘지 않음, 학생 글의 각과 같음",
                      bool(ends) and bool(eyes) and len(ids) >= 4 and min(ends + eyes) >= 0.7 * IDLE_FORM and max(ends + eyes) <= 10.0
                      and (IDLE_END, IDLE_EYE) == (max(ends), max(eyes)),
                      f"입체 시험에서 서 있는 캠 각: 끝 {min(ends):.1f}~{max(ends):.1f}도, 눈 {min(eyes):.1f}~{max(eyes):.1f}도(틈 {GAP:g} mm 만으로는 {IDLE_FORM:.1f}도, "
                      "눈은 바깥 벽 두 갈래가 만나는 등성이 때문에 더 길어요)"))
    # 꼬치 놀음에 따른 핀 높이 어긋남(홈이 걸리지 않는지)
    ms = {(d_, m_): motion_stats(d_, m_) for d_ in (1, -1) for m_ in (0.3, -0.3, 1.0, -1.0)}
    ok_m = all(v is not None and abs(v["stroke"] - st["stroke"]) < 0.3 and v["push"] < 0.2 and v["rev_diff"] < 0.01 for v in ms.values())
    rows.append(K.row("막대가 캠 가운데 높이에서 위아래로 0.3·1 mm 비껴도 양 방향 모두 핀이 홈에서 안 걸리고(오목한 눈·뾰족한 끝에서 방향을 바꿀 때 포함) 엉뚱한 쪽으로 안 튐",
                      ok_m, ", ".join(f"{'반시계' if d_ > 0 else '시계'} {m_:+.1f}: 오간 거리 {v['stroke']:.2f}, 한 걸음 가장 큰 밀림 {v['push']:.2f}"
                                      for (d_, m_), v in ms.items())))
    # 4 겹침
    worst, who, n = scan_overlaps()
    worst_b, who_b, n_b = scan_overlaps(direction=-1)
    wmax = max(worst, worst_b)
    rows.append(K.row(f"부품끼리 겹침 0: 캠·팔·손잡이 꼬치·막대와 안내·꼬치·고리·뒤판·바닥판, 쌍마다 따로 ({n + n_b}쌍, 시계·반시계 24자세씩)", wmax < 0.01,
                      f"가장 큰 겹침 {wmax:.4f} 세제곱 mm {who if worst >= worst_b else who_b}"))
    w2, who2, n2, nosol = scan_play()
    rows.append(K.row("꼬치 자리가 0.3 mm 씩 어긋나도 걸리지 않음: 캠 축이 위아래·좌우로 0.3, 캠이 꼬치 둘레에서 놀 만큼, 안내가 0.3 비껴도, 막대가 긴 구멍·터널 틈 안에서 가장 기운 선으로", w2 < 0.01 and nosol == 0,
                      f"{n2}쌍 재어 겹친 부피 가장 큼 {w2:.4f} 세제곱 mm {who2}, 핀이 갈 자리가 없던 경우 {nosol}번"))
    # 5 압력각과 안내 끼임
    js = jam_scan()
    eye = math.degrees(math.atan((H / math.pi) / st["lo"]))
    min_diff = min(v["diff"] for v in js.values())
    n33 = js[(0.3, 0.3)]["n97"]
    n96_33 = js[(0.3, 0.3)]["n96"]
    rows.append(K.row("안 끼임(096 과 견줌): 같은 하트 곡선의 096 은 실제로 뽑아 잘 돌아요. 같은 끼임 계산(홈 벽 마찰·안내 마찰 0.3·0.5 네 짝, 핀이 오가는 모든 자리)에서 "
                      "097(핀 양쪽에 받침: 기둥·안내)이 096(받침 둘이 한쪽에 몰림)보다 언제나 0.1 이상 여유가 크고, 마찰 0.3 에서는 남는 힘 0.15 이상",
                      min_diff >= 0.1 and n33 >= 0.15,
                      "홈이 핀을 미는 힘 1 당 막대를 움직이는 데 남는 힘(0 이하면 끼임), 097 / 096: "
                      + ", ".join(f"홈 벽 {a:g}·안내 {b:g}: {v['n97']:.2f} / {v['n96']:.2f}" for (a, b), v in js.items())
                      + f". 097 이 096 보다 큰 양 가장 작은 것 {min_diff:.2f}. 미는 각은 눈 가까이에서 가장 커서 {eye:.0f}도. "
                      f"이 계산은 096 도 마찰 0.3 에서 낀다고 내지만({n96_33:.2f}) 096 은 실제로 잘 도니, 계산이 실제보다 엄해요"))
    # 6 핀이 앞으로 빠지지 않음
    pr = pull_test()
    rows.append(K.row("핀이 홈에서 앞으로 빠지지 않음(실제로 밀어 봄): 막대를 안내 터널 천장까지 띄우고 그 모서리를 받침점으로 머리 쪽을 0.1 mm 씩 앞으로 들어 올리면, "
                      "팔(앞 고리까지 떠 있는 자리) 아래면에 막혀 멈추고, 그때도 핀이 홈에 2 mm 이상 잠겨 있음(캠 12자세)",
                      pr["ok"] and pr["min_in"] >= 2.0,
                      f"머리 쪽이 들리다 막히는 높이 {pr['lo_stop']:.1f}~{pr['hi_stop']:.1f} mm(막는 것: {pr['who']}), 그때 핀 끝이 뜬 양 가장 큼 {pr['pin_lift']:.2f} mm, "
                      f"핀이 홈에 잠긴 깊이 가장 작음 {pr['min_in']:.2f} mm(핀 끝 {Z_PIN0:g}, 홈 윗면 {Z_DISC1:g}), 안내 쪽은 터널 천장까지 {TUN_Z1 - Z_BAR1:.1f} mm"))
    # 7 앞뒤(d) 쌓기
    bd = disc_local().bounding_box()
    arm_b = arm_local().bounding_box()
    rows.append(K.row("앞뒤 쌓기: 뒤 고리, 캠, 막대(캠 윗면에서 띄움), 팔(기둥 윗면에 앉음), 앞 고리 차례, 핀 끝이 홈 바닥에서 안 닿음",
                      abs(bd[2] - Z_DISC0) < 1e-6 and abs(back_ring().bounding_box()[5] - Z_DISC0) < 1e-6 and Z_BAR0 - Z_DISC1 >= 0.5
                      and abs(arm_b[2] - (Z_ARM0)) < 1e-6 and abs(bd[5] - (Z_ARM0 + HEX_H)) < 1e-6 and Z_PIN0 - Z_GROOVE >= 0.5
                      and abs(front_ring().bounding_box()[2] - arm_b[5] - RING_GAP) < 1e-6 and front_ring().bounding_box()[5] <= SK_FRONT - 0.5
                      and Z_ARM0 - Z_BAR1 >= 0.5,
                      f"뒤 고리 0~{Z_DISC0:g}, 캠 {Z_DISC0:g}~{Z_DISC1:g}(홈 바닥 {Z_GROOVE:g}), 막대 {Z_BAR0:g}~{Z_BAR1:g}(캠 위에서 {Z_BAR0 - Z_DISC1:g} 띄움, 핀 끝 {Z_PIN0:g}), "
                      f"기둥 윗면·팔 뒷면 {Z_ARM0:g}(막대 앞면에서 {Z_ARM0 - Z_BAR1:g} 띄움), 팔 앞면 {Z_ARM1:g}, 앞 고리 {Z_RING_F:g}~{Z_RING_F + RING_T:g}, 꼬치 앞끝 {SK_FRONT:g}"))
    # 8 손잡이
    hole_r = ARM_R
    tip = Z_ARM1 + HANDLE_FREE
    hg, hf, hb = 9e9, 9e9, 9e9
    base = base_slab()
    for k in range(0, 360, 10):
        hx, hy = handle_pos(k)
        finger = mf.Manifold.cylinder(15.0, 8.0, 8.0, 48).translate((hx, hy, tip - 15.0))
        free = _sk(hx, hy, Z_ARM1, tip)
        others = [bar_solid(r_pin(k)), guide_solid(), front_ring(), axis_skewer(), board_slab(), base, disc_solid(k)] + guide_rings() + guide_skewers()
        for o in others:
            hg = min(hg, _dist(finger, o, 30.0))
            if o is not others[-1]:
                pass
        for o in others[:5] + [base] + guide_rings() + guide_skewers():
            hf = min(hf, _dist(free, o, 30.0))
        hb = min(hb, hy - K.BASE_TOP)
    rows.append(K.row("손잡이: 축에서 18 mm 이상, 구멍 깊이 8 mm 이상(막힌 끝 2 mm 이상), 꼬치 끝은 뒤판에서 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 막대·안내·고리·꼬치·뒤판·바닥판·캠에서 12 mm 이상(36자세), 팔은 막대보다 앞",
                      hole_r >= 18.0 and HANDLE_DEPTH >= 8.0 and ARM_T - HANDLE_DEPTH >= 2.0 and tip <= 60.0 and hg >= 12.0 and hb >= 12.0 and Z_ARM0 > Z_BAR1,
                      f"구멍이 축에서 {hole_r:g} mm, 구멍 깊이 {HANDLE_DEPTH:g}(막힌 끝 {ARM_T - HANDLE_DEPTH:g}), 꼬치 끝 뒤판에서 {tip:g} mm, "
                      f"손가락 원기둥은 가장 가까운 부품에서 {hg:.1f} mm, 손잡이 꼬치 앞쪽 부분(팔 앞면~끝)은 막대·안내·고리·꼬치·뒤판·바닥판에서 {hf:.1f} mm, 바닥판 위 {hb:.0f} mm"))
    ts = tower_stress()
    rows.append(K.row("손잡이를 옆으로 10 뉴턴 밀어도 가운데 기둥이 견딤(층 사이 응력 12 메가파스칼 미만)", ts is not None and ts[0] < 12.0,
                      f"기둥을 0.5 mm 마다 실제 입체에서 잘라 재면 가장 센 곳 {ts[0]:.2f} 메가파스칼(캠 윗면에서 {ts[1] - Z_DISC1:.1f} mm 위)"))
    # 9 힘
    vol_bar = bar_local().volume() / 1000.0
    w_bar = vol_bar * 1.24 * 0.5 * 1e-3 * 9.8
    f_fr = max(MU_LIST) * w_bar * 2
    T_hand = 3.0 * ARM_R
    f_drive = T_hand / (H / math.pi) * js[(0.3, 0.3)]["n97"]
    rows.append(K.row("손 힘으로 충분히 돌아감: 막대 무게가 안내·기둥에 걸리는 마찰보다, 손잡이를 3 뉴턴으로 돌릴 때 홈이 막대에 주는 힘이 훨씬 큼", f_drive >= 10 * max(f_fr, 1e-6),
                      f"막대 무게 약 {w_bar:.2f} 뉴턴, 마찰 최대 {f_fr:.2f} 뉴턴 / 손잡이 3 뉴턴이 막대를 미는 힘 {f_drive:.1f} 뉴턴(가장 불리한 자리, 마찰 0.3)"))
    # 10 조립 경로
    path = _assembly_path()
    pm = max(path.values())
    rows.append(K.row("조립 순서가 입체 경로로 됨: 캠 끼움, 안내 낀 막대 내림, 안내 꼬치, 팔, 앞 고리, 손잡이 차례", pm < 0.01,
                      f"경로를 따라 겹친 부피 가장 큼 {pm:.4f} 세제곱 mm (" + ", ".join(f"{k} {v:.3f}" for k, v in path.items()) + ")"))
    # 11 살 두께
    pl_mid = K.D.man_slice(disc_local(), (Z_GROOVE + Z_DISC1) / 2)
    floor_ok = (K.D.man_slice(disc_local(), Z_GROOVE - 0.2).intersection(Point(R0, 0).buffer(0.5)).area > 0.5
                and K.D.man_slice(disc_local(), Z_GROOVE + 0.2).intersection(Point(R0, 0).buffer(0.5)).area < 1e-6)
    sl_floor = K.D.man_slice(disc_local(), (Z_DISC0 + Z_GROOVE) / 2)
    walls = {"홈 바닥": FLOOR, "캠 판(홈 높이에서 자름: 홈 벽·창·가장자리·바퀴살)": K.min_wall(pl_mid),
             "캠 판(홈 아래에서 자름: 창·가장자리·바퀴살)": K.min_wall(sl_floor), "기둥 벽": (TOWER_D - K.TURN_D) / 2, "육각 돌기 벽": (HEX_AF - K.TURN_D) / 2,
             "팔: 육각 구멍 둘레": 8.2 - HEX_HOLE / 2 / math.cos(math.pi / 6), "팔: 손잡이 구멍 둘레": 6.0 - K.FIT_D / 2, "팔: 손잡이 구멍 막힌 끝": ARM_T - HANDLE_DEPTH,
             "팔: 육각 구멍 위판": ARM_T - HEX_H, "막대: 긴 구멍 둘레": (HEAD_W - SL_W) / 2, "막대: 긴 구멍 끝": HEAD_X1 - SLOT_C1 - SL_W / 2 + 0.0, "막대 폭": STRIP_W, "막대 두께": BAR_T,
             "안내: 터널 아래": TUN_Z0, "안내: 터널 위": G_H - TUN_Z1, "안내: 터널~꼬치 구멍": GUIDE_DY - TUN_W / 2 - K.FIT_D / 2,
             "안내: 구멍~가장자리": (G_W / 2 - GUIDE_DY) - K.FIT_D / 2, "안내: 구멍~끝": G_L / 2 - K.FIT_D / 2}
    rows.append(K.row("살 두께 2 mm 이상(홈 바닥·가장자리·기둥·육각·팔·막대·안내), 홈 바닥 살이 입체에서 실제로 남아 있음", min(walls.values()) >= 2.0 - 1e-9 and floor_ok,
                      ", ".join(f"{k} {v:.1f}" for k, v in walls.items()) + " mm"))
    # 12 STL·출력판·서포트
    wt = {p["file"]: _watertight(p["make"]()) for p in PARTS}
    sizes = {}
    for p in PARTS:
        bb = p["make"]().bounding_box()
        sizes[p["file"]] = max(bb[3] - bb[0], bb[4] - bb[1])
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄), 256 mm 출력판 안", all(wt.values()) and all(v <= K.BED - 6 for v in sizes.values()),
                      ", ".join(f"{k.replace('097-', '').replace('.stl', '')} {'예' if v else '아니오'}({sizes[k]:.0f} mm)" for k, v in wt.items())))
    br = {p["file"]: bridge_span(p["make"]) for p in PARTS}
    rows.append(K.row("받침 없이 뽑힘: 층마다 아래 층 밖으로 나온 부분(공중에 걸친 다리)의 가장 넓은 폭이 10 mm 이하(입체를 0.4 mm 마다 잘라 잼)",
                      all(v[0] <= 10.0 for v in br.values()),
                      ", ".join(f"{k.replace('097-', '').replace('.stl', '')} {v[0]:.1f} mm(뽑는 높이 {v[1]:.1f})" for k, v in br.items())
                      + f" — 팔의 손잡이 구멍 막힌 끝({K.FIT_D:g} mm)과 안내의 꼬치 구멍 위쪽이 다리예요"))
    # 13 꼬치
    lens_ok = all(s_["len"] % 5 == 0 for s_ in SKEWERS)
    over = max(SK_FRONT, G_SK_FRONT, tip)
    rows.append(K.row("꼬치 길이 5 mm 단위, 뒤판에서 앞으로 내민 길이 60 mm 이내(축 꼬치 32 mm, 안내 꼬치 22 mm, 손잡이 끝 54 mm)",
                      lens_ok and over <= 60.0 and AX_SK >= K.BOARD_T + SK_FRONT and G_SK >= K.BOARD_T + G_SK_FRONT and HANDLE_SK >= HANDLE_DEPTH + HANDLE_FREE - 1e-9,
                      f"축 꼬치 {AX_SK} mm(앞 {SK_FRONT:g}), 안내 꼬치 {G_SK} mm 둘(앞 {G_SK_FRONT:g}), 손잡이 {HANDLE_SK} mm(구멍 속 {HANDLE_DEPTH:g}, 앞으로 {HANDLE_FREE:g})"))
    rows.append(K.row("막대가 어느 자세에서도 안내 터널을 끝까지 꿰고 있고, 긴 구멍 머리는 안내에 안 닿고, 막대 끝이 뒤판 안",
                      (AX[0] + st["lo"] + BAR_R >= GUIDE_X + G_L / 2 + 5.0) and (AX[0] + st["hi"] + HEAD_X1 <= GUIDE_X - G_L / 2 - 10.0)
                      and (AX[0] + st["hi"] + BAR_R <= K.BOARD_X[1]),
                      f"막대 오른쪽 끝은 가장 들어갔을 때 x = {AX[0] + st['lo'] + BAR_R:.0f}(안내 오른쪽 면 {GUIDE_X + G_L / 2:g} 보다 {AX[0] + st['lo'] + BAR_R - GUIDE_X - G_L / 2:.0f} mm 더), "
                      f"머리 오른쪽 끝은 가장 나갔을 때 x = {AX[0] + st['hi'] + HEAD_X1:.0f}(안내 왼쪽 면 {GUIDE_X - G_L / 2:g}), 가장 멀리 나갔을 때 막대 끝 {AX[0] + st['hi'] + BAR_R:.0f} (뒤판 오른쪽 {K.BOARD_X[1]:g})"))
    # 14 학생 글
    bad = [s_ for s_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤", "−") if any(s_ in t for t in [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"])]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 그림 ═════════════════
C_DISC = ("#cfe5ff", "#1d4ed8")      # 캠: 파랑
C_ARM = ("#e9d5ff", "#7e22ce")       # 팔: 보라
C_GUIDE = ("#d3f0da", "#15803d")     # 안내: 초록
C_SK = ("#d9b47a", "#6b4f2a")        # 꼬치: 갈색
C_RING = ("#dbe3ec", "#64748b")      # 고리: 회색
PSI_FIG = 60.0                       # 그림 자세: 캠 60도


def _sls(g):
    return _sl(g)


def disc2d(psi=0.0, ox=0.0, oy=0.0):
    """캠을 앞에서 본 모양(홈은 구멍으로)"""
    g = K.D.man_slice(disc_local(), Z_GROOVE + 1.0)
    g = affinity.rotate(g, psi, origin=(0, 0))
    return affinity.translate(g, AX[0] + ox, AX[1] + oy)


def groove2d(psi=0.0):
    g = affinity.rotate(groove_poly(), psi, origin=(0, 0))
    return affinity.translate(g, AX[0], AX[1])


def tower2d():
    return circ(TOWER_D / 2, 64, AX[0], AX[1])


def bar2d(r):
    return affinity.translate(bar_plan(), AX[0] + r, AX[1])


def pin2d(r):
    return circ(RHO, 48, AX[0] + r, AX[1])


def guide2d():
    return affinity.translate(guide_plan(), GUIDE_X, BAR_Y)


def ring2d(x, y):
    return circ(K.RING_OD / 2, 48, x, y).difference(circ(K.RING_D / 2, 32, x, y))


def side_sec(m):
    """y = 축 높이에서 자른 모습: 가로 = x, 세로 = 앞뒤(d, 위가 앞)"""
    return K.D.man_slice(m.translate((0.0, -AX[1], 0.0)).rotate((-90.0, 0.0, 0.0)), 0.0)


def _clip(g, x0, x1, y0, y1):
    return g.intersection(box(x0, y0, x1, y1))


def draw():
    out = []
    st = motion_stats()
    r_f = r_pin(PSI_FIG)
    hx, hy = handle_pos(PSI_FIG)
    # ───────── 조립 그림 ─────────
    f = K.Fig(940, 1110)
    sc = 3.4
    f.text(20, 28, f"{NO:03d} {NAME} — 앞에서 본 모습(위)과 가운데를 가로로 자른 모습(아래)", "h", "start", px=True)
    oy = 78 + 160.0 * sc
    f.at(470, oy, sc)
    f.board(cols=None, rows=(2, 15))
    f.path(box(GUIDE_X - G_L / 2, BAR_Y - TUN_W / 2, GUIDE_X + G_L / 2, BAR_Y + TUN_W / 2), "none", C_GUIDE[1], 0.9, 1.0, "3 2")
    f.path(bar2d(st["hi"]), "none", "#d97706", 1.0, 1.0, "5 3")             # 가장 나갔을 때
    f.path(disc2d(PSI_FIG), C_DISC[0], C_DISC[1], 1.0, 0.9)
    f.path(groove2d(PSI_FIG), "#60a5fa", C_DISC[1], 0.6, 0.9)
    f.printed(bar2d(r_f), 0.95)
    f.path(pin2d(r_f), "#fde7c8", "#c2410c", 1.2)
    f.path(affinity.translate(affinity.rotate(arm_plan(), PSI_FIG, origin=(0, 0)), AX[0], AX[1]), C_ARM[0], C_ARM[1], 1.2, 0.78)
    f.path(guide2d(), C_GUIDE[0], C_GUIDE[1], 1.2, 0.8)
    f.path(circ(ARM_R, 128, AX[0], AX[1]), "none", "#94a3b8", 0.8, 1.0, "2 3")
    f.path(circ(K.SKEWER_D / 2 + 0.3, 32, hx, hy), C_SK[0], C_SK[1], 1.2)
    f.path(ring2d(*AX), C_RING[0], C_RING[1], 1.0)
    for h in GUIDE_H:
        f.path(ring2d(*K.hole(h)), C_RING[0], C_RING[1], 1.0)
    f.skewer_end(*AX, name=AX_H, dy=-12.0)
    for h in GUIDE_H:
        p = K.hole(h)
        f.skewer_end(p[0], p[1], name=h, dy=(8.5 if p[1] > BAR_Y else -12.5))
    f.arc_arrow(AX[0], AX[1], 31.0, 120, 170)
    f.label(AX[0] - 30, AX[1] + 30, -108, 160, "홈이 파인 하트 캠(파랑, 홈 = 진한 파랑 길)", "start")
    f.label(AX[0] + 24 * math.cos(math.radians(PSI_FIG)) * 0.55, AX[1] + 24 * math.sin(math.radians(PSI_FIG)) * 0.55, 22, 152, "손잡이 팔(보라)", "start")
    f.label(hx, hy, 50, 140, "손잡이 꼬치(앞으로 나와요)", "start")
    f.label(AX[0] + r_f, AX[1], 22, 128, "막대의 핀(주황 동그라미)이 홈 속을 가요", "start")
    f.label(GUIDE_X + 6, BAR_Y + 18, 54, 116, "안내 받침(초록)", "start")
    f.label(AX[0] + r_f + 66, AX[1] - 4, 58, 76, "가로 막대(주황 빗금)", "start")
    xa_, xb_ = AX[0] + st["lo"] + BAR_R, AX[0] + st["hi"] + BAR_R
    f.dimension(xa_, 101.0, xb_, 101.0, f"막대가 {st['stroke']:.1f} mm 오가요", (0, -10))
    f.line(xa_, 98.0, xa_, 104.0, "dim")
    f.line(xb_, 98.0, xb_, 104.0, "dim")
    # 옆 자름면
    top2 = oy + 38
    f.text(20, top2, "가운데(축 높이)를 가로로 자른 모습: 위가 앞(손 쪽), 아래가 뒤판. 캠이 0도(눈이 오른쪽)일 때", "h", "start", px=True)
    s2 = 6.0
    d_top = 58.0
    oy2 = top2 + 24 + d_top * s2
    xc0 = -6.0
    f.at(470, oy2, s2)
    xl0, xl1 = -72.0, 66.0
    X = lambda x_: x_ - xc0
    sh = lambda g_: affinity.translate(g_, -xc0, 0.0)
    clipx = lambda g_: _clip(sh(g_), xl0, xl1, -12.0, 60.0)
    dyn = dynamics(0.0, r_pin(0.0))
    sts = statics()
    xa = X(AX[0])
    f.path(box(xl0, -K.BOARD_T, xl1, 0), "#e8d3b0", "#9a7b4f", 1.0)
    f.path(box(xa - K.FIT_D / 2, -K.BOARD_T, xa + K.FIT_D / 2, 0), "#fff8ec", "#b08d5c", 0.7)
    f.path(box(xa - K.SKEWER_D / 2, -SK_BACK, xa + K.SKEWER_D / 2, SK_FRONT), C_SK[0], C_SK[1], 1.0)
    for g_ in _sls(side_sec(sts["안내"])):
        f.path(clipx(g_), C_GUIDE[0], C_GUIDE[1], 1.0, 0.95)
    for g_ in _sls(side_sec(dyn["캠"])):
        f.path(clipx(g_), C_DISC[0], C_DISC[1], 1.0, 0.95)
    for g_ in _sls(side_sec(dyn["막대"])):
        f.printed(clipx(g_), 0.95)
    for g_ in _sls(side_sec(dyn["팔"])):
        f.path(clipx(g_), C_ARM[0], C_ARM[1], 1.0, 0.95)
    f.path(clipx(side_sec(sts["앞 고리"])), C_RING[0], C_RING[1], 1.0)
    f.path(clipx(side_sec(sts["뒤 고리"])), C_RING[0], C_RING[1], 1.0)
    f.path(clipx(side_sec(dyn["손잡이 꼬치"])), C_SK[0], C_SK[1], 1.0)
    rp = X(AX[0] + r_pin(0.0))
    f.label(xl1 - 10, -3.0, xl1 - 6, -9.0, "뒤판", "end", "s")
    f.label(xa - 1.0, Z_DISC0 / 2, xl0 + 22, -3.5, "뒤 고리", "end", "s")
    f.label(X(AX[0] + R0 + 1.0), (Z_DISC0 + Z_GROOVE) / 2, X(AX[0] + R0) + 12, -3.0, f"캠 바닥(홈 아래 살 {FLOOR:g})", "start", "s")
    f.label(xa - TOWER_D / 2 + 1.0, 14.0, xl0 + 2, 24.0, "가운데 기둥이 막대의 긴 구멍을 지나요", "start", "s")
    f.label(xa - 5.5, (Z_ARM0 + Z_ARM1) / 2 + 3, xl0 + 2, 31.0, "팔(육각 구멍으로 기둥에 앉음)", "start", "s")
    f.label(xa + 3.0, Z_RING_F + 1.0, xl0 + 2, 37.0, "앞 고리", "start", "s")
    f.label(rp, Z_PIN0 + 0.5, rp - 14, -3.0, "핀(홈 속)", "end", "s")
    f.label(rp + 30, (Z_BAR0 + Z_BAR1) / 2, rp + 20, 27.0, "막대", "start", "s")
    f.label(X(GUIDE_X) + 6, (TUN_Z0 + TUN_Z1) / 2 + 4, X(GUIDE_X) - 2, 22.0, "안내의 터널", "start", "s")
    y_note = oy2 + 6 * s2 + 38
    K.notes(f, y_note, [
        "주황 빗금 = 막대(핀 포함), 파랑 = 캠(진한 파랑 길이 하트 모양 홈, 흰 구멍은 가볍게 뚫은 창), 보라 = 손잡이 팔, 초록 = 안내, 회색 동그라미 = 멈춤 고리, 갈색 = 꼬치.",
        f"갈색 동그라미 = 꼬치 끝(파란 글자 = 꽂는 구멍): 캠 축 {AX_H}(40 mm), 안내 꼬치 {GUIDE_H[0]}·{GUIDE_H[1]}(30 mm 둘), 손잡이 꼬치(35 mm, 팔 끝의 작은 구멍).",
        "점선 주황 = 막대가 가장 멀리 나간 자리. 점선 동그라미 = 손잡이가 도는 길(축에서 24 mm).",
        f"096 번과 다른 점: 캠 가장자리가 막대를 미는 게 아니라 하트 홈이 핀을 양쪽에서 잡아요. 그래서 고무줄·무게가 필요 없고, 방향을 바꿀 때 캠이 {IDLE_END:.0f}~{IDLE_EYE:.0f}도쯤 헛돌아요.",
    ], x=20)
    f.h = y_note + 4 * 18 + 24
    out.append(f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림"))
    out.append(draw_parts())
    out.append(draw_steps())
    return out


def _vdim(f, x, y0, y1, s, tx, ty, anchor="end"):
    f.line(x, y0, x, y1, "dim", True, True)
    f.text(tx, ty, s, "s", anchor)


def draw_parts():
    f = K.Fig(940, 1100)
    f.text(20, 28, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지와 꼬치 자르기 표", "h", "start", px=True)
    # ① 캠
    s1 = 2.0
    f.text(20, 58, "① 홈이 파인 하트 캠 1개 (뒷면이 바닥, 홈이 위로)", "t", "start", px=True)
    f.at(240, 96 + s1 * R_DISC + 14, s1)
    disc_g = affinity.translate(disc2d(0.0), -AX[0], -AX[1])
    gv = affinity.translate(groove2d(0.0), -AX[0], -AX[1])
    f.path(disc_g, C_DISC[0], C_DISC[1], 1.2)
    f.path(gv, "#60a5fa", C_DISC[1], 0.7)
    f.path(circ(TOWER_D / 2, 64), "none", C_DISC[1], 0.9, 1.0, "2 2")
    f.path(K.hex_shape(across=HEX_AF), "none", C_DISC[1], 0.9, 1.0, "2 2")
    f.dimension(-R_DISC, R_DISC + 4, R_DISC, R_DISC + 4, f"캠 지름 {2 * R_DISC:g}", (0, -5))
    f.dimension(0.0, -R_DISC - 4, R0, -R_DISC - 4, "", (0, 0))
    f.text(R0 / 2, -R_DISC - 10.0, f"눈 {R0:g}", "s")
    f.dimension(R0, -R_DISC - 12, R0 + H, -R_DISC - 12, "", (0, 0))
    f.text(R0 + H / 2, -R_DISC - 18.0, f"반 바퀴 오름 {H:g}", "s")
    f.label(R0 + 0.0, 0.0, R_DISC + 4, 30, f"홈 폭 {2 * WH:.1f}, 깊이 {DG:g}", "start", "s")
    f.label(0.0, 0.0, -R_DISC - 3, -R_DISC + 2, f"기둥 지름 {TOWER_D:g}, 축 구멍 {K.TURN_D:g}", "end", "s")
    f.text(240, 96 + 2 * s1 * R_DISC + 14 + 54, f"두께 {Z_DISC1 - Z_DISC0:.1f}, 홈 아래 살 {FLOOR:g}, 기둥 끝 육각 돌기 폭 {HEX_AF:g}(위로 {Z_ARM0 + HEX_H - Z_DISC0:g})", "s", px=True)
    # ② 팔
    s2 = 4.0
    f.text(540, 58, "② 손잡이 팔 1개 (앞면이 바닥)", "t", "start", px=True)
    f.at(640, 130, s2)
    f.path(arm_plan(), C_ARM[0], C_ARM[1], 1.2)
    f.path(K.hex_shape(across=HEX_HOLE), "#ffffff", C_ARM[1], 1.0)
    f.path(circ(K.TURN_D / 2, 48), "#ffffff", C_ARM[1], 0.8, 1.0, "2 2")
    f.path(circ(K.FIT_D / 2, 48, ARM_R, 0.0), "#ffffff", C_ARM[1], 1.0)
    f.dimension(0.0, -11.5, ARM_R, -11.5, f"축에서 손잡이 구멍 {ARM_R:g}", (0, 13))
    f.label(0.0, 0.0, -10, 14, f"육각 구멍 {HEX_HOLE:g}", "end", "s")
    f.label(ARM_R, 0.0, ARM_R + 10, 14, f"손잡이 구멍 {K.FIT_D:g}, 깊이 {HANDLE_DEPTH:g}", "start", "s")
    f.text(660, 130 + s2 * 8.2 + 44, f"두께 {ARM_T:g}(육각 구멍 {HEX_H:g} + 위판 {ARM_T - HEX_H:g})", "s", px=True)
    # ③ 막대
    s3 = 2.55
    y3 = 450
    f.text(20, y3, "③ 핀 달린 가로 막대 1개 (핀이 위로 서게 눕혀서)", "t", "start", px=True)
    f.at(200, y3 + 108, s3)
    f.printed(bar_plan(), 1.0)
    f.path(circ(RHO, 48), "#fde7c8", "#c2410c", 1.2)
    f.dimension(HEAD_X0, 30.0, BAR_R, 30.0, f"길이 {BAR_R - HEAD_X0:.1f}", (0, -5))
    f.label(0.0, 0.0, 6, -17, f"핀 지름 {2 * RHO:g}(홈 속으로 {Z_DISC1 - Z_PIN0:.1f})", "start", "s")
    f.label((SLOT_C0 + SLOT_C1) / 2, 0.0, -40, 18, f"긴 구멍 폭 {SL_W:g}(기둥이 지나요)", "start", "s")
    f.label(BAR_R - 12, STRIP_W / 2, BAR_R - 30, 17, f"막대 폭 {STRIP_W:g}, 두께 {BAR_T:g}", "start", "s")
    f.text(420, y3 + 108 + 62, f"머리 폭 {HEAD_W:g}. 핀은 막대 앞면(뽑을 때 위쪽)에 서요", "s", px=True)
    # ④ 안내
    y4 = 690
    f.text(20, y4, "④ 안내 받침 1개 (작은 끝면이 바닥)", "t", "start", px=True)
    s4 = 2.9
    f.at(120, y4 + 30 + s4 * G_W / 2, s4)
    f.path(guide_plan(), C_GUIDE[0], C_GUIDE[1], 1.2)
    f.path(box(-G_L / 2, -TUN_W / 2, G_L / 2, TUN_W / 2), "none", C_GUIDE[1], 0.9, 1.0, "3 2")
    for sy in (-1, 1):
        f.path(circ(K.FIT_D / 2, 48, 0.0, sy * GUIDE_DY), "#ffffff", C_GUIDE[1], 1.0)
    f.dimension(-G_L / 2, -G_W / 2 - 3, G_L / 2, -G_W / 2 - 3, f"{G_L:g}", (0, 12))
    f.dimension(G_L / 2 + 4, -G_W / 2, G_L / 2 + 4, G_W / 2, "", (0, 0))
    f.text(G_L / 2 + 6, 0.0, f"{G_W:.0f}", "s", "start")
    f.text(120, y4 + 30 + s4 * G_W + 34, f"높이 {G_H:g}, 터널 폭 {TUN_W:g}, 구멍 둘(간격 {2 * GUIDE_DY:g})", "s", px=True)
    # ⑤ 안내 옆 자름면
    f.text(330, y4, "⑤ 안내를 막대 방향으로 자른 모습(위가 앞)", "t", "start", px=True)
    s5 = 5.5
    f.at(470, y4 + 24 + s5 * G_H, s5)
    sec = K.D.man_slice(guide_local().rotate((-90.0, 0.0, 0.0)), 0.0)
    for g_ in _sls(sec):
        f.path(g_, C_GUIDE[0], C_GUIDE[1], 1.2)
    f.path(box(-G_L / 2, Z_BAR0 - 0.0 - (Z_BAR0 - (TUN_Z0 + TUN_Z1) / 2) - BAR_T / 2, G_L / 2, (TUN_Z0 + TUN_Z1) / 2 + BAR_T / 2), "#fde7c8", "#d97706", 0.9, 0.85)
    f.dimension(G_L / 2 + 2.0, TUN_Z0, G_L / 2 + 2.0, TUN_Z1, "", (0, 0))
    f.text(G_L / 2 + 4.0, (TUN_Z0 + TUN_Z1) / 2 - 0.5, f"터널 {TUN_Z1 - TUN_Z0:.1f}", "s", "start")
    f.text(470, y4 + 24 + s5 * G_H + 22, f"주황 = 막대(앞뒤 틈 한쪽 {(TUN_Z1 - TUN_Z0 - BAR_T) / 2:.1f})", "s", px=True)
    # 꼬치 표
    x0, y0 = 30, 945
    f.text(x0, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 5 mm 단위)", "h", "start", px=True)
    for i, sk in enumerate(SKEWERS):
        yy = y0 + 28 + 36 * i
        f.text(x0 + 8, yy, f"{sk['len']} mm {sk['count']}개" + (f": {', '.join(sk['at'])} 구멍" if sk["at"] else ": 팔 끝의 작은 구멍"), "t", "start", px=True)
        f.text(x0 + 8, yy + 16, sk["use"], "s", "start", px=True)
    x1 = 520
    f.text(x1, y0 + 28, f"멈춤 고리(공용) 얇은 것 2 mm: {RINGS[2]}개(캠 뒤 1, 앞 1, 안내 꼬치 끝 2)", "t", "start", px=True)
    f.text(x1, y0 + 50, f"두꺼운 것 4 mm: {RINGS[4]}개. 더 살 것: 없음(고무줄·끈 안 써요).", "t", "start", px=True)
    f.text(x1, y0 + 72, "모두 256 mm 출력판 안에 들어가요.", "s", "start", px=True)
    f.h = y0 + 28 + 36 * len(SKEWERS) + 24
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    r_f = r_pin(PSI_FIG)
    hx, hy = handle_pos(PSI_FIG)
    disc_new = disc2d(PSI_FIG)
    groove_g = groove2d(PSI_FIG)
    disc_all = disc_new
    arm_g = affinity.translate(affinity.rotate(arm_plan(), PSI_FIG, origin=(0, 0)), AX[0], AX[1])
    bar_g = bar2d(r_f)
    gd = guide2d()
    hd = circ(K.SKEWER_D / 2 + 0.6, 32, hx, hy)
    ringb = ring2d(*AX)
    rg = [ring2d(*K.hole(h)) for h in GUIDE_H]
    st_title = "꼬치 옆모습(왼쪽이 뒤판, 오른쪽이 앞)"
    base_stack = [("뒤판", K.BOARD_T, "board")]
    steps = [
        dict(cap="꼬치를 표대로 잘라요(40 mm 1개, 30 mm 2개, 35 mm 1개). 무대를 똑바로 세워 놓아요.", text=[(0.0, 100.0, "뒤판이 앞을 봐요")]),
        dict(cap=f"{AX_H} 구멍에 40 mm 꼬치를 뒤에서 꼭 끼우고, 얇은 고리 1개를 뒤판에 닿게 밀어 넣어요.", sk=[AX_H], new=[ringb],
             stack=base_stack + [("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap="캠을 홈이 앞을 보게 꼬치에 끼워요. 캠이 가볍게 돌아야 해요. 가운데에 기둥이 앞으로 솟아 있어요.",
             new=[disc_new], old=[ringb], sk_old=[AX_H], text=[(AX[0], AX[1] - R_DISC - 9.0, "홈 = 하트 모양 길")],
             stack=base_stack + [("고리2", RING_T, "ring"), ("캠", Z_DISC1 - Z_DISC0, "new")], stack_title=st_title),
        dict(cap="안내 받침을 막대 오른쪽 끝에서 끼워 막대에 걸쳐 둔 채, 막대의 긴 구멍을 캠 기둥에 씌우며 내려놓아요. 핀이 홈 속으로 들어가요.",
             new=[bar_g, gd], old=[disc_new, ringb], sk_old=[AX_H],
             arrows=[(AX[0] + r_f + 14, AX[1] + 26, AX[0] + r_f + 14, AX[1] + 10)],
             stack=base_stack + [("고리2", RING_T, "ring"), ("캠", Z_DISC1 - Z_DISC0, "old"), ("막대", BAR_T, "new")], stack_title=st_title),
        dict(cap=f"30 mm 꼬치 둘을 안내 받침의 구멍에 앞에서 끼워 {GUIDE_H[0]}·{GUIDE_H[1]} 뒤판 구멍까지 밀고, 꼬치 앞끝마다 얇은 고리를 끼워요.",
             new=rg, old=[disc_new, ringb, bar_g, gd], sk=list(GUIDE_H), sk_old=[AX_H],
             stack=base_stack + [("안내", G_H, "old"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap="팔의 육각 구멍을 캠 기둥 위의 육각 돌기에 맞춰 끼우고, 꼬치 앞끝에 얇은 고리를 끼워요.",
             new=[arm_g], old=[disc_new, ringb, bar_g, gd] + rg, sk_old=[AX_H] + list(GUIDE_H),
             stack=base_stack + [("캠~막대", Z_ARM0, "old"), ("팔", ARM_T, "new"), ("", RING_GAP, "gap"), ("고리2", RING_T, "ring")], stack_title=st_title),
        dict(cap="35 mm 꼬치를 팔 끝의 작은 구멍에 바닥에 닿을 때까지 꽂아요(8 mm 가 들어가요). 손잡이예요.", new=[hd],
             old=[disc_new, ringb, bar_g, gd, arm_g] + rg, sk_old=[AX_H] + list(GUIDE_H)),
        dict(cap="손잡이를 돌려요. 핀이 홈을 따라가며 막대가 오가요. 반대로도 돌려 봐요.",
             old=[disc_new, ringb, bar_g, gd, arm_g, hd] + rg, sk_old=[AX_H] + list(GUIDE_H),
             spin=[(AX[0], AX[1], 31.0, 120, 170)],
             arrows=[(AX[0] + r_f + 30, AX[1] + 14, AX[0] + r_f + 50, AX[1] + 14), (AX[0] + r_f + 50, AX[1] - 14, AX[0] + r_f + 30, AX[1] - 14)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(앞에서 본 모습)", steps,
                        cols=("A", "U"), rows=(2, 15), turn=0, per_row=3, pw=310,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def steps3d():
    """조립 좌표(x·y 뒤판, d 는 뒤판 앞면에서 앞). 캠은 그림 자세(60도)"""
    r_f = r_pin(PSI_FIG)
    gsk = lambda h: dict(kind="skewer", len=G_SK, at=h, solid=_sk(*K.hole(h), -SK_BACK, G_SK_FRONT))
    grg = lambda h, s_: dict(kind="ring", t=2, solid=s_)
    return dict(
        turn=0,
        view=dict(az=-30, el=17, zoom=1.0),
        steps=[
            dict(text="무대는 세워서 써요. 뒤판이 앞을 보고 바닥판이 아래에 깔려 있어요. 꼬치를 표대로 잘라요: 40 mm 1개, 30 mm 2개, 35 mm 1개예요.", add=[]),
            dict(text=f"40 mm 꼬치를 뒤에서 {AX_H} 구멍에 꼭 끼워요. 앞으로 {SK_FRONT} mm 나오고 뒤로 2 mm 남아요. 얇은 고리 1개를 뒤판에 닿게 밀어 넣어요.",
                 add=[dict(kind="skewer", len=AX_SK, at=AX_H, solid=axis_skewer()), dict(kind="ring", t=2, solid=back_ring())]),
            dict(text="캠을 홈이 앞을 보게 꼬치에 끼워요. 가운데에 기둥이 앞으로 솟아 있어요. 캠이 가볍게 돌아야 해요.",
                 add=[dict(kind="print", file="097-disc.stl", solid=disc_solid(PSI_FIG))]),
            dict(text="안내 받침을 막대 오른쪽 끝에서 끼워 막대에 걸쳐 둔 채, 막대의 긴 구멍을 캠 기둥에 씌우며 내려놓아요. 핀이 홈 속으로 들어가요.",
                 add=[dict(kind="print", file="097-bar.stl", solid=bar_solid(r_f)), dict(kind="print", file="097-guide.stl", solid=guide_solid())]),
            dict(text=f"30 mm 꼬치 둘을 안내 받침의 구멍에 앞에서 끼워 {GUIDE_H[0]}, {GUIDE_H[1]} 뒤판 구멍까지 밀고, 꼬치 앞끝마다 얇은 고리를 끼워요.",
                 add=[gsk(h) for h in GUIDE_H] + [grg(h, s_) for h, s_ in zip(GUIDE_H, guide_rings())]),
            dict(text="팔의 육각 구멍을 캠 기둥 위의 육각 돌기에 맞춰 끼워요. 팔이 막대보다 앞에 놓여요.",
                 add=[dict(kind="print", file="097-arm.stl", solid=arm_solid(PSI_FIG))]),
            dict(text="꼬치 앞끝에 얇은 고리 1개를 끼워 팔이 빠지지 않게 해요. 이어서 35 mm 꼬치를 팔 끝의 작은 구멍에 바닥에 닿을 때까지 꽂아요(8 mm 가 들어가요). 손잡이예요.",
                 add=[dict(kind="ring", t=2, solid=front_ring()), dict(kind="skewer", len=HANDLE_SK, solid=handle_solid(PSI_FIG))]),
            dict(text="손잡이를 잡고 천천히 돌려요. 핀이 홈을 따라가며 막대가 오가요. 반대 방향으로도 돌려 봐요.", add=[]),
        ])
