# 212 제네바 스톱 (출력만으로 만들기·구멍판) — 손가락 바퀴 A 가 한 바퀴 돌 때마다 핀이 별 바퀴 B 의 홈에 들어가 B 를 한 칸(72°) 민다.
# 사이에는 A 의 둥근 잠금 원판이 B 의 오목한 옆면을 받쳐 B 가 서 있고, B 의 볼록한 옆면 a~b 는 A 의 원판에 걸려 더 못 돈다.
# 3D 모델(src/mm507/models/m212.ts, kit/k212.ts, 설계표 docs/mm507-sheets/212.md)과 같은 모양을 60/62 배로 옮겼다
# (두 축 사이 62 mm → 60 mm = 구멍 6칸. 균일하게 줄여서 멈춤 사이 바퀴 수·물린 각은 설계표와 같다).
import math
from functools import lru_cache

import core as K
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

NO = 212
NAME = "제네바 스톱"
MODEL = "m212"
TESTED = "2026-12-12"            # 실제로 뽑아 조립해 잘 움직이는 것을 확인한 날(docs/make507-board-prd.md 시험 출력 기록)

# ── 크기(mm). 모델 1 단위 = 50 mm 를 60/62 로 줄여 48.387 mm ──
U = 50.0 * 60.0 / 62.0
D = 60.0                              # 두 축 사이(모델 1.24 단위): 구멍 6칸
AX_A = "K5"                           # 손가락 바퀴 A 축 구멍 (0, 60)
AX_B = "K11"                          # 별 바퀴 B 축 구멍 (0, 120)
NSL = 5
HALF = 180.0 / NSL                    # 36°
RE = 0.655 * U                        # 핀이 홈 가운데 선에 들어서는 반지름(B 중심에서) 31.69
RF = math.sqrt(D * D + RE * RE - 2 * D * RE * math.cos(math.radians(HALF)))   # 핀이 도는 반지름(A 중심에서) 39.1
AW = math.degrees(math.acos((D * D + RF * RF - RE * RE) / (2 * D * RF)))      # 물린 구간 ±(A 각) 28.5°
PIN_R = 3.2                           # 핀 반지름(모델 3.4) — 출력 한 몸, 지름 6.4
RL = 36.0                             # 잠금 원판 반지름(모델 36.3, 틈을 조금 더)
CUT_R = 0.64 * U                      # 파냄(B 의 끝이 지나가는 자리) 반지름 31.0, 중심 = B 축
BOSS_R = 8.0
PLATE_END_R = PIN_R + 2.0             # 손가락 판 끝 둘레(핀 둘레 살 2 mm)
KNOB_X = -24.0                        # 손잡이 자리(A 축에서 핀 반대쪽)
KNOB_R = 6.0
KNOB_ARM_R = 7.0

# 층(출력 z, 뒤에서 앞으로 쌓음)
T_STAR = 6.0
T_LOCK = 6.5                          # 별 판보다 0.5 두껍게 — 앞의 손가락 판이 B 앞면에 스치지 않게
T_PLATE = 3.0
Z_STAR_BOSS = 10.0                    # B 허브 끝(구멍 길이 10)
Z_A_BOSS = 12.0                       # A 허브 끝(구멍 길이 12)
Z_KNOB = T_LOCK + T_PLATE + 16.0      # 손잡이 위 끝 25.5
ZP = 2.0                              # 뒤판 앞면에서 부품 뒷면까지(뒤 고리 2 mm)
GAP_FRONT = 0.5

# ── 별 바퀴 윤곽(모델 k212.ts 63 점, B 로컬, β = 0 에서 오목 옆면 하나가 −90°) ──
STAR_MODEL = [
    (-0.3018, -0.5447), (-0.2291, -0.5175), (-0.1541, -0.4978), (-0.0775, -0.486), (0.0, -0.482), (0.0775, -0.486), (0.1541, -0.4978),
    (0.2291, -0.5175), (0.3018, -0.5447), (0.1442, -0.3278), (0.2672, -0.2385), (0.4248, -0.4553), (0.4213, -0.3778), (0.4258, -0.3004),
    (0.4382, -0.2238), (0.4584, -0.1489), (0.4861, -0.0765), (0.5211, -0.0073), (0.5629, 0.058), (0.6113, 0.1187), (0.3564, 0.0359),
    (0.3094, 0.1804), (0.5636, 0.263), (0.5459, 0.2981), (0.526, 0.332), (0.5039, 0.3646), (0.4799, 0.3957), (0.4539, 0.4252),
    (0.4261, 0.4531), (0.3967, 0.4791), (0.3656, 0.5032), (0.3331, 0.5253), (0.2992, 0.5453), (0.2642, 0.5631), (0.2281, 0.5787),
    (0.191, 0.5919), (0.1533, 0.6028), (0.1149, 0.6113), (0.076, 0.6173), (0.076, 0.35), (-0.076, 0.35), (-0.076, 0.618),
    (-0.1188, 0.5533), (-0.1679, 0.4933), (-0.223, 0.4387), (-0.2833, 0.3899), (-0.3483, 0.3476), (-0.4173, 0.3122), (-0.4895, 0.284),
    (-0.5643, 0.2633), (-0.3094, 0.1804), (-0.3564, 0.0359), (-0.6113, 0.1187), (-0.5629, 0.058), (-0.5211, -0.0073), (-0.4861, -0.0765),
    (-0.4584, -0.1489), (-0.4382, -0.2238), (-0.4258, -0.3004), (-0.4213, -0.3778), (-0.4248, -0.4553), (-0.2672, -0.2385), (-0.1442, -0.3278),
]
PA_MODEL = (0.076, 0.6173)            # a (위 홈 오른쪽 모서리)
PB_MODEL = (0.5636, 0.263)            # b (오른쪽 홈 위 모서리)
RB = 0.622 * U                        # 별 끝 반지름(볼록 호)

# 설계표의 숫자(검사에서 견줌)
SHEET_TURNS = 4.008                   # 멈춤 사이 A 바퀴 수
SHEET_MOVE_DEG = 56.93                # 한 칸 미는 동안 A 각


def _rot(g, deg, cx=0.0, cy=0.0):
    return affinity.rotate(g, deg, origin=(cx, cy))


def _mv(g, dx, dy):
    return affinity.translate(g, dx, dy)


@lru_cache(None)
def star_body():
    return Polygon([(x * U, y * U) for x, y in STAR_MODEL]).buffer(0)


def star_plan():
    return star_body().difference(K.turn_hole())


@lru_cache(None)
def lock_body():
    """A 잠금 원판(로컬, 핀 쪽 = 0°): 원 − 파냄(B 의 끝이 지나가는 자리, 중심 = B 축). 뿔 끝은 살짝 둥글림"""
    g = Point(0, 0).buffer(RL, 180).difference(Point(D, 0).buffer(CUT_R, 180))
    return g.buffer(-1.0, 16).buffer(1.0, 16)


def pin_shape():
    return Point(RF, 0).buffer(PIN_R, 48)


def plate_shape():
    """손가락 판(앞 층): 허브 ~ 핀 끝, 허브 ~ 손잡이 자리"""
    hub = Point(0, 0).buffer(BOSS_R, 64)
    fin = unary_union([hub, Point(RF, 0).buffer(PLATE_END_R, 48)]).convex_hull
    arm = unary_union([hub, Point(KNOB_X, 0).buffer(KNOB_ARM_R, 48)]).convex_hull
    return unary_union([fin, arm])


def knob_shape():
    return Point(KNOB_X, 0).buffer(KNOB_R, 48)


def A_union(alpha):
    """A 에서 B 와 같은 층에 있는 것(잠금 원판 + 핀)을 alpha° 돌린 평면 모양"""
    return _rot(unary_union([lock_body(), pin_shape()]), alpha)


def B_at(beta):
    return _mv(_rot(star_body(), beta), 0, D)


def beta_of(a):
    """A 각 a(°, 핀 방향, 반시계 +) → B 각(°). 설계표 state212 와 같은 식"""
    j = math.floor((a - 90 + 180) / 360)
    ac = 90 + 360 * j
    base = 144 - 72 * j
    if a < ac - AW:
        return base
    if a > ac + AW:
        return base - 72
    x = RF * math.cos(math.radians(a))
    y = -D + RF * math.sin(math.radians(a))
    return base + math.degrees(math.atan2(y, x)) + 54


@lru_cache(None)
def stops(step=0.25):
    """가운데(핀이 B 쪽, a = 450°)에서 반시계·시계로 돌려 처음 닿는 A 각(뒤 끝, 앞 끝)"""
    out = []
    for sgn in (-1, 1):
        a = 450.0
        while abs(a - 450.0) < 360 * 4:
            if A_union(a).intersection(B_at(beta_of(a))).area > 1e-4:
                break
            a += sgn * step
        lo, hi = a - sgn * step, a              # 안 닿는 자리 ~ 닿는 자리
        for _ in range(20):
            m = (lo + hi) / 2
            if A_union(m).intersection(B_at(beta_of(m))).area > 1e-4:
                hi = m
            else:
                lo = m
        out.append(lo)
    return tuple(out)


# ── 출력 부품 ──
def star_make():
    boss = Point(0, 0).buffer(BOSS_R, 64).difference(K.turn_hole())
    return K.layers([(star_plan(), 0, T_STAR), (boss, T_STAR - 0.01, Z_STAR_BOSS)])


def driver_make():
    bore = K.turn_hole()
    lk = lock_body().difference(bore)
    boss = Point(0, 0).buffer(BOSS_R, 64).difference(bore)
    pl = plate_shape().difference(bore)
    return K.layers([(lk, 0, T_LOCK), (pin_shape(), 0, T_LOCK + 0.01), (pl, T_LOCK - 0.01, T_LOCK + T_PLATE),
                     (boss, T_LOCK + T_PLATE - 0.01, Z_A_BOSS), (knob_shape(), T_LOCK + T_PLATE - 0.01, Z_KNOB)])


PARTS = [
    dict(file="212-driver.stl", label="손가락 바퀴 A (잠금 원판 + 핀 + 손가락 판 + 손잡이, 한 몸)", count=1, make=driver_make,
         pose="뒤쪽(잠금 원판)이 바닥에 닿게, 손잡이가 위로 서게 뽑아요"),
    dict(file="212-star.stl", label="별 바퀴 B (홈 5개, 볼록한 옆면 a~b)", count=1, make=star_make,
         pose="별 판이 바닥에 닿고 허브가 위로 서게 뽑아요"),
]
SKEWERS = [
    dict(len=30, count=1, use="A 축 (손가락 바퀴)", at=[AX_A]),
    dict(len=30, count=1, use="B 축 (별 바퀴)", at=[AX_B]),
]
RINGS = {2: 2, 4: 2}
BUY = []


GUIDE = dict(
    principle="손가락 바퀴 A 가 한 바퀴 돌 때마다 A 의 핀이 별 바퀴 B 의 홈에 들어가 B 를 한 칸(72도) 밀어요. "
              "핀이 빠져나온 동안에는 A 의 둥근 원판이 B 의 오목한 옆면을 받쳐서 B 가 꼼짝 않고 서 있어요. "
              "B 의 옆면 하나(a~b)만 볼록해요. 그 면이 A 쪽으로 오면 A 의 원판에 걸려 더는 돌 수 없어요. "
              "그래서 한쪽으로 약 4바퀴까지만 감을 수 있어요(시계 태엽을 너무 많이 감지 않게 하는 장치예요).",
    steps=[
        "지름 5 mm 꼬치 2개를 30 mm 로 잘라요. 자른 끝은 사포로 매끈하게 다듬어요.",
        "뒤판 구멍 K5 와 K11 에 앞쪽에서 꼬치를 꼭 끼워요. 뒤로 2 mm, 앞으로 22 mm 나오게 해요. 두 구멍 사이는 60 mm(6칸)예요.",
        "얇은 고리(2 mm) 2개를 두 꼬치에 각각 밀어 넣어 뒤판 앞면에 붙여요.",
        "K11 꼬치에 별 바퀴 B 를 끼워요. 가운데 올라온 부분(허브)이 앞을 보게 해요.",
        "K5 꼬치에 손가락 바퀴 A 를 끼워요. 핀이 아래를 보게 해요. 손잡이는 위로 가요. "
        "그다음 B 를 돌려 오목한 옆면 하나가 A 의 둥근 원판에 닿게 해요. "
        "볼록한 옆면 a~b 는 왼쪽 위에 오게 맞춰요(그림 1).",
        "두꺼운 고리(4 mm) 2개를 두 꼬치 앞에 밀어 넣어요. 부품이 헐겁게 돌 만큼 종이 한 장 틈만 남겨요.",
        "손잡이를 반시계 방향으로 돌려요. 한 바퀴마다 B 가 한 칸씩 움직여요. 걸려서 멈추면 이번에는 거꾸로 돌려요. 반대쪽에서 멈출 때까지 몇 바퀴인지 세어 봐요.",
    ],
    ask=["손잡이를 한 바퀴 돌릴 때 B 는 몇 도 돌고, 얼마 동안 쉬나요? 몇 바퀴 돌리면 걸려서 멈추나요?",
         "볼록한 옆면 a~b 를 오목하게 깎으면 어떻게 될까요? 시계 태엽에 이 장치가 왜 필요할까요?"],
    note="두 부품 모두 서포트(받침)는 필요 없어요. 손가락 바퀴 A 는 뒤쪽(잠금 원판)을 바닥에 두고 손잡이가 위로 서게 뽑아요. "
         "핀은 원판 위에 서 있고, 그 위를 손가락 판이 이어 줘요. 핀 옆 6 mm 정도는 아래가 비어 있지만, 받침 없이도 뽑혀요. "
         "채움 20% 이상, 벽 3줄 이상으로 뽑아요. 핀 지름이 6.4 mm 라 꺾이지 않아요. 끼워 보고 B 홈에 핀이 헐겁지 않게 걸리는지 확인해요.",
    simplify=[
        "두 축 사이 거리를 모델의 62 mm 에서 60 mm(구멍 6칸)로 줄였어요. 모양을 모두 같은 비율로 줄여서, 홈 5개와 한 칸 72도는 모델과 같아요. "
        "멈출 때까지 도는 바퀴 수도 모델처럼 약 4바퀴예요.",
        "축 자리를 뒤판 구멍에 맞췄어요. A 축은 모델보다 5 mm 위(K5), B 축은 3 mm 위(K11)예요. 가로 자리는 그대로예요.",
        "모델처럼 핀은 홈에 비스듬히 들어와요. 핀과 홈 사이에 틈을 넉넉히 줘서(핀 지름 6.4 mm, 홈 폭 7.4 mm) 부딪치지 않아요. "
        "핀이 홈 방향으로 곧게 들어오는 보통 제네바 장치와는 달라요. 여기서는 모델과 같은 모습을 우선했어요.",
        "핀을 출력 부품 안에 한 몸으로 만들었어요(지름 6.4 mm, 모델은 7 mm). 잠금 원판은 반지름 36.0 mm(모델 36.3 mm)로 틈을 0.3 mm 더 줬어요. 뿔 끝은 1 mm 둥글렸어요.",
        "손가락 판은 모델처럼 별 바퀴 바로 앞 층에 두고(0.5 mm 틈), 판 끝의 핀만 B 의 층으로 내렸어요. "
        "손잡이는 모델(팔 14.5 mm)보다 길게(24 mm) 해서 잡기 쉽게 했고, A 와 한 몸이에요.",
        "바퀴 수 표시등 4개와 a·b 빨간 띠는 만들지 않았어요. 그림에는 a, b 글자와 볼록한 옆면을 빨갛게 표시했어요.",
    ],
)


# ═════════════════ 검사 ═════════════════
def _ring(t, od=K.RING_OD):
    return K.prism(Point(0, 0).buffer(od / 2, 48).difference(Point(0, 0).buffer(K.RING_D / 2, 48)), 0, t)


def _entry_angle():
    """핀이 홈에 들어올 때 핀 속도 방향과 홈 가운데 선(안쪽)의 사이 각(°). 0 이면 접선(홈 방향으로 곧게) 입사"""
    b, f = stops()
    a = 450.0 - AW
    ux, uy = RF * math.cos(math.radians(a)), -D + RF * math.sin(math.radians(a))      # B 중심 → 핀
    vx, vy = -math.sin(math.radians(a)), math.cos(math.radians(a))                     # 핀 속도 방향
    nrm = math.hypot(ux, uy)
    return math.degrees(math.acos(max(-1.0, min(1.0, -(vx * ux + vy * uy) / nrm))))


def _backlash(a):
    """A 가 a° 에 멈춘 동안 B 를 양쪽으로 얼마나(°) 흔들 수 있나"""
    b0 = beta_of(a)
    out = []
    for s in (1, -1):
        lo, hi = 0.0, 6.0
        for _ in range(18):
            m = (lo + hi) / 2
            if A_union(a).intersection(B_at(b0 + s * m)).area > 1e-4:
                hi = m
            else:
                lo = m
        out.append(lo)
    return out


def _vol3(a, b):
    return (a ^ b).volume()


def check():
    back, fwd = stops()
    turns = (fwd - back) / 360.0
    gmin, gat = 9e9, 0.0
    for a in np.arange(back + 1.0, fwd - 1.0, 1.0):
        g = A_union(a).distance(B_at(beta_of(a)))
        if g < gmin:
            gmin, gat = g, a
    # 입사: 핀 ~ 홈 벽 틈(들어오고 나가는 구간만 따로)
    pin_gap = min(_rot(pin_shape(), a).distance(B_at(beta_of(a))) for a in np.arange(450 - AW - 6, 450 + AW + 6, 0.5))
    bl = [_backlash(a) for a in (270.0, 300.0, 600.0, 630.0, 660.0)]
    bl_max = max(max(x) for x in bl)
    # 한 바퀴 = 한 칸
    idx = [beta_of(a + 360) - beta_of(a) for a in (100.0, 500.0, 800.0)]
    # 설계표의 물린 각: 핀이 들어오는 때와 나가는 때의 B 각 차이가 72° (연속)
    cont = abs(beta_of(450 - AW + 1e-6) - beta_of(450 - AW - 1e-6)) + abs(beta_of(450 + AW + 1e-6) - beta_of(450 + AW - 1e-6))
    # 멈춤: 걸려서 닿는 자리와 바로 앞의 틈
    stop_gap = [A_union(back + 0.3).distance(B_at(beta_of(back + 0.3))), A_union(fwd - 0.3).distance(B_at(beta_of(fwd - 0.3)))]
    stop_hit = [A_union(back - 1.0).intersection(B_at(beta_of(back - 1.0))).area, A_union(fwd + 1.0).intersection(B_at(beta_of(fwd + 1.0))).area]
    # 3D(층·고리·손잡이까지): 여러 자세에서 부피 겹침
    A3, B3 = driver_make(), star_make()
    ringA = [_ring(2).translate((0, 0, 0)), _ring(4).translate((0, 0, ZP + Z_A_BOSS + GAP_FRONT))]
    ringB = [_ring(2).translate((0, 0, 0)), _ring(4).translate((0, 0, ZP + Z_STAR_BOSS + GAP_FRONT))]
    worst, n3 = 0.0, 0
    for a in list(np.linspace(back + 0.5, fwd - 0.5, 60)) + [270.0, 450.0, 430.0, 470.0]:
        Ar = A3.rotate((0, 0, a)).translate((0, 0, ZP))
        Br = B3.rotate((0, 0, beta_of(a))).translate((0, D, ZP))
        v = _vol3(Ar, Br)
        for r in ringB:
            v = max(v, _vol3(Ar, r.translate((0, D, 0))))
        for r in ringA:
            v = max(v, _vol3(Br, r))
        worst = max(worst, v)
        n3 += 1
    for r in ringA:                                        # 자기 고리와도 안 닿음
        worst = max(worst, _vol3(A3.translate((0, 0, ZP)), r))
    for r in ringB:
        worst = max(worst, _vol3(B3.translate((0, 0, ZP)), r))
    from draw import thin_area
    sp, dp, pl = star_plan(), lock_body().difference(K.turn_hole()), plate_shape().difference(K.turn_hole())
    w_star, w_lock, w_plate = K.min_wall(sp), K.min_wall(dp), K.min_wall(pl)
    thin = max(thin_area(sp), thin_area(dp), thin_area(pl))
    bridge = (RF - PIN_R) - (D - CUT_R)                    # 손가락 판이 잠금 원판 파냄 위에서 받침 없이 건너는 길이
    front_end_A = ZP + Z_A_BOSS + GAP_FRONT + 4.0 + 2.0
    front_end_B = ZP + Z_STAR_BOSS + GAP_FRONT + 4.0 + 2.0
    ax, ay = K.hole(AX_A)
    bx, by = K.hole(AX_B)
    rmaxA = max(RF + PLATE_END_R, RL, -KNOB_X + KNOB_ARM_R)
    ok_holes = K.name_of(ax, ay) == AX_A and K.name_of(bx, by) == AX_B and abs(math.hypot(bx - ax, by - ay) - D) < 1e-9 and abs(D % K.PITCH) < 1e-9
    ent = _entry_angle()
    z_ok = (Z_KNOB > T_LOCK + T_PLATE) and (T_LOCK > T_STAR) and Z_A_BOSS >= T_LOCK + T_PLATE
    return [
        K.row("축 자리가 뒤판 구멍 위, 축 사이 10 mm 배수", ok_holes, f"A {AX_A}{(ax, ay)}, B {AX_B}{(bx, by)}, 사이 {D:.0f} mm"),
        K.row("A 한 바퀴에 B 한 칸(72°)", all(abs(i + 72) < 1e-6 for i in idx), f"{-idx[0]:.1f}° / {-idx[1]:.1f}° / {-idx[2]:.1f}°"),
        K.row("한 칸 미는 동안 A 각(설계표 56.9°) · 쉬는 동안", abs(2 * AW - SHEET_MOVE_DEG) < 0.1,
              f"민다 {2 * AW:.2f}° (쉬는 {360 - 2 * AW:.1f}°, 쉬는/민다 = {(360 - 2 * AW) / (2 * AW):.2f})"),
        K.row("멈춤 사이 A 바퀴 수(설계표 4.01바퀴)", abs(turns - SHEET_TURNS) < 0.05,
              f"{turns:.3f} 바퀴 (닿는 각 {back:.2f}°, {fwd:.2f}°)"),
        K.row("핀이 홈에 들어올 때·나갈 때 B 가 튀지 않음(B 각 이음)", cont < 0.2, f"끊김 {cont:.3f}°"),
        K.row("핀 ~ 홈 벽 틈(들어오고 나가는 구간)", pin_gap >= 0.2, f"{pin_gap:.2f} mm (입사 각: 홈 가운데 선과 {ent:.0f}° — 모델과 같음, 접선 입사는 아님)"),
        K.row("멈춤 사이 A·핀 ~ B 가 안 겹침(1° 간격, 가장 가까운 틈)", gmin >= 0.2, f"{gmin:.2f} mm (A {gat:.0f}°)"),
        K.row("끝에서 볼록한 옆면이 원판에 걸려 멈춤", all(h > 1e-3 for h in stop_hit) and all(g > 0 for g in stop_gap),
              f"닿기 0.3° 전 틈 {stop_gap[0]:.3f}·{stop_gap[1]:.3f} mm, 1° 더 가면 겹침 {stop_hit[0]:.2f}·{stop_hit[1]:.2f} mm²"),
        K.row("쉬는 동안 원판이 B 를 잡음(양쪽 헐거움 2.5° 이내)", bl_max < 2.5, f"최대 {bl_max:.2f}°"),
        K.row("입체 겹침 0(층·고리·손잡이 포함, A 64자세)", worst < 1e-3, f"자세 {n3}개, 겹친 부피 최대 {worst:.4f} mm³"),
        K.row("층 순서(손가락 판이 B 앞면 위, 손잡이는 맨 앞)", z_ok and ZP + T_LOCK - (ZP + T_STAR) >= 0.4,
              f"B 별 판 z {ZP:.1f}~{ZP + T_STAR:.1f}, A 원판 {ZP:.1f}~{ZP + T_LOCK:.1f}, 판 {ZP + T_LOCK:.1f}~{ZP + T_LOCK + T_PLATE:.1f}, 손잡이 끝 {ZP + Z_KNOB:.1f}"),
        K.row("살 두께: 축 구멍 둘레(별·원판·판)", min(w_star, w_lock, w_plate) >= K.MIN_WALL,
              f"별 {w_star:.1f}, 원판 {w_lock:.1f}, 판 {w_plate:.1f} mm (허브 반지름 {BOSS_R - K.TURN_D / 2:.1f})"),
        K.row("살 두께: 2 mm 보다 얇은 곳 없음(넓이)", thin < 1.0, f"{thin:.2f} mm²"),
        K.row("핀 지름·둘레 살(핀 ≥ Ø4, 둘레 ≥ 2 mm)", 2 * PIN_R >= 4.0 and PLATE_END_R - PIN_R >= K.MIN_WALL, f"Ø{2 * PIN_R:.1f}, 판 끝 둘레 {PLATE_END_R - PIN_R:.1f} mm"),
        K.row("손가락 판이 받침 없이 건너는 길이(10 mm 이내)", 0 < bridge <= 10.0, f"{bridge:.1f} mm"),
        K.row("꼬치 앞쪽 내민 길이 60 mm 이내(30 mm 꼬치: 뒤 2 mm)", max(front_end_A, front_end_B) <= 30 - 8 + 0.01 and 30 - 8 <= 60,
              f"A 부품·고리 끝 {front_end_A:.1f} mm, B {front_end_B:.1f} mm, 꼬치 앞 끝 {30 - 8} mm"),
        K.row("뒤판 안에 들어감(A 아래 끝이 바닥판 위, B 위 끝이 뒤판 안)", ay - rmaxA >= K.BASE_TOP + 2 and by + RB <= K.BOARD_Y[1] - 2 and rmaxA <= 60,
              f"A 아래 끝 y {ay - rmaxA:.1f}, B 위 끝 y {by + RB:.1f}"),
    ]


# ═════════════════ 그림 ═════════════════
AY, BY = K.hole(AX_A)[1], K.hole(AX_B)[1]      # 60, 120
RED = "#dc2626"


def _a_at(alpha):
    """A 의 평면 모양들(뒤판 좌표): 잠금 원판, 손가락 판, 핀, 손잡이"""
    mk = lambda g: _mv(_rot(g, alpha), 0, AY)
    return mk(lock_body().difference(K.turn_hole())), mk(plate_shape().difference(K.turn_hole())), mk(pin_shape()), mk(knob_shape())


def _pol(r, a, cx=0.0, cy=0.0):
    return (cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)))


def _convex_ab(beta):
    """볼록한 옆면 a~b 의 각 범위(B 로컬 → 뒤판 각)"""
    a0 = math.degrees(math.atan2(PB_MODEL[1], PB_MODEL[0])) + beta
    a1 = math.degrees(math.atan2(PA_MODEL[1], PA_MODEL[0])) + beta
    return a0, a1


def _scene(f, alpha, title, sub, stop=False):
    f.board(cols=("F", "P"), rows=(1, 14))
    b = beta_of(alpha)
    star = _mv(_rot(star_plan(), b), 0, BY)
    lock, plate, pin, knob = _a_at(alpha)
    f.printed(star, 0.9)
    a0, a1 = _convex_ab(b)
    arc = [_pol(RB - 1.0, a0 + (a1 - a0) * i / 30, 0, BY) for i in range(31)]
    f.polyline(arc, RED, 3.0)
    for nm, pm, dd in (("a", PA_MODEL, 4.0), ("b", PB_MODEL, 4.0)):
        r = math.hypot(*pm) * U
        ang = math.degrees(math.atan2(pm[1], pm[0])) + b
        x, y = _pol(r + dd, ang, 0, BY)
        f.text(x, y - 1.5, nm, "t", color=RED)
    f.printed(lock, 1.0, "hp2", 1.3)
    f.printed(plate, 0.45, "hp", 0.9, dash="3 2")
    f.printed(pin, 1.0, "hp", 1.4)
    f.printed(knob, 1.0, "hp2", 1.4)
    f.skewer_end(0, AY, name="")
    f.skewer_end(0, BY, name="")
    f.text(7.5, AY - 6.5, AX_A, "hn", "start")
    f.text(7.5, BY - 6.5, AX_B, "hn", "start")
    f.text(0, 12 - 14, title, "t")
    f.text(0, 12 - 21.5, sub, "s", color=RED if stop else None)
    return b


def draw():
    out = []
    back, fwd = stops()
    # ── 조립 그림: 세 자세 ──
    f = Fig(1060, 640)
    f.text(20, 30, "212 제네바 스톱 조립 — 뒤판 구멍 K5(손가락 바퀴 A), K11(별 바퀴 B), 두 축 사이 60 mm", "h", "start", px=True)
    s, oy = 2.72, 60 + 158 * 2.72
    for k, (alpha, t, sub, stp) in enumerate([
        (270.0, "1) 처음 자세", "핀이 아래, 오목한 옆면이 원판을 받침", False),
        (450.0 - 12.0, "2) 핀이 홈을 미는 중", "반시계로 돌려요: A 한 바퀴에 B 한 칸(72°)", False),
        (fwd - 0.3, "3) 끝까지 감은 자세", f"볼록한 옆면 a~b 가 걸려 멈춤(처음 자세에서 {(fwd - 270.0) / 360:.1f}바퀴, 끝에서 끝까지 약 4바퀴)", True),
    ]):
        ox = 40 + 58 * s + k * (116 * s + 40)
        f.at(ox, oy, s)
        _scene(f, alpha, t, sub, stp)
        if k == 0:
            f.label(-30.0, 27.0, -52.0, 12.0, "A 손가락 바퀴", "start")
            f.label(0.0, AY - RF, 22.0, 12.0, "핀", "start")
            f.label(0.0, 132.0, -46.0, 156.0, "B 별 바퀴", "start")
            f.label(0.0, 100.0, -44.0, 106.0, "오목한 옆면", "start")
        if k == 1:
            f.arc_arrow(0, AY, 48.0, 215, 250)
        if k == 2:
            kx, ky = _pol(-KNOB_X, alpha + 180.0, 0, AY)
            f.label(kx, ky - 6.0, 24.0, 20.0, "손잡이", "start")
    y = notes(f, 575, [
        "1) 꼬치 30 mm 2개를 K5, K11 에 꽂기(뒤 2 mm·앞 22 mm).   2) 얇은 고리(2 mm) 2개를 뒤판 앞에.   3) K11 에 별 바퀴 B(허브가 앞).",
        "4) K5 에 손가락 바퀴 A(핀이 아래).   5) 두꺼운 고리(4 mm) 2개를 앞에 끼워 빠지지 않게.   6) 손잡이를 반시계로 돌려요.",
        "주황 빗금 = 출력 부품(별 바퀴 B 1개 + 손가락 바퀴 A 1개). 점선으로 비친 것 = 별 바퀴 앞의 손가락 판. 빨간 선 = 볼록한 옆면 a~b.",
    ])
    f.h = y + 10
    out.append(f.save("212-assembly.svg", "212 제네바 스톱 조립 그림(구멍 K5·K11)"))

    # ── 부품 그림 ──
    f = Fig(1000, 640)
    f.text(20, 30, "212 제네바 스톱 — 출력 부품 2개 (위에서 본 모양, 앞쪽이 위)", "h", "start", px=True)
    s = 3.3
    f.at(270, 250, s)
    lock = lock_body().difference(K.turn_hole())
    plate = plate_shape().difference(K.turn_hole())
    f.printed(lock, 1.0, "hp2", 1.3)
    f.printed(plate, 0.5, "hp", 0.9, dash="3 2")
    f.printed(pin_shape(), 1.0, "hp", 1.4)
    f.printed(knob_shape(), 1.0, "hp2", 1.6)
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 32), "#ffffff", "#334155", 1.0)
    f.label(RF, 5.0, RF - 4, 40, f"핀 Ø{2 * PIN_R:.1f} (판 끝 둘레 살 2)", "start")
    f.label(-14, 28, -44, 46, f"잠금 원판 R{RL:.0f}", "end")
    f.label(KNOB_X, -6.0, -30, -44, f"손잡이 Ø{2 * KNOB_R:.0f}(판 위로 16 mm)", "start")
    f.label(0, 0, 14, -24, f"축 구멍 Ø{K.TURN_D}(허브 Ø{2 * BOSS_R:.0f})", "start")
    f.label(D - CUT_R + 4, 8, 44, 24, "파냄(B 의 끝이 지나감)", "start")
    f.dimension(-RL, -56, RL, -56, f"Ø{2 * RL:.0f}", off=(0, -6))
    f.text(0, -66, "손가락 바퀴 A (1개, 한 몸)", "t")
    f.text(0, -73, f"원판 {T_LOCK} + 손가락 판 {T_PLATE} + 허브 → 높이 {Z_A_BOSS}, 손잡이 끝 {Z_KNOB}", "s")
    f.at(770, 250, s)
    sp = star_plan()
    f.printed(sp, 0.95)
    f.path(Point(0, 0).buffer(K.TURN_D / 2, 32), "#ffffff", "#334155", 1.0)
    a0, a1 = _convex_ab(0.0)
    f.polyline([_pol(RB - 1.0, a0 + (a1 - a0) * i / 30) for i in range(31)], RED, 3.0)
    for nm, pm in (("a", PA_MODEL), ("b", PB_MODEL)):
        x, y = _pol(math.hypot(*pm) * U + 4.5, math.degrees(math.atan2(pm[1], pm[0])))
        f.text(x, y - 1.5, nm, "t", color=RED)
    f.label(*_pol(RB - 8, 18 * 0 + 54), 22, 46, "볼록한 옆면 a~b", "start")
    f.label(*_pol(24.0, -90.0), -36, -44, "오목한 옆면 4개", "end")
    f.label(*_pol(24.0, 36.0 + 90.0 + 18.0), -50, 30, "홈 5개 (폭 7.4)", "end")
    f.dimension(-RB, -56, RB, -56, f"Ø{2 * RB:.0f}", off=(0, -6))
    f.text(0, -66, "별 바퀴 B (1개)", "t")
    f.text(0, -73, f"별 판 {T_STAR} + 허브 → 높이 {Z_STAR_BOSS}", "s")
    y0 = 545
    f.text(20, y0, "꼬치 자르기 (지름 5 mm 대나무 꼬치)", "t", "start", px=True)
    notes(f, y0 + 22, [
        f"A 축: 30 mm × 1개 → 뒤판 구멍 {AX_A}.   B 축: 30 mm × 1개 → 뒤판 구멍 {AX_B}.   (뒤로 2 mm, 앞으로 22 mm 나와요)",
        "멈춤 고리(공용 부품 000-ring2 / 000-ring4): 얇은 것(2 mm) 2개 + 두꺼운 것(4 mm) 2개.   살 것: 꼬치 말고 없음.",
        f"두 축 사이 {D:.0f} mm = 구멍 6칸.  A 는 반시계로 감고, 한 바퀴에 B 가 72° 움직여요.",
    ])
    f.h = 680
    out.append(f.save("212-parts.svg", "212 제네바 스톱 부품 그림"))
    out.append(draw_steps())
    return out


def draw_steps():
    """조립 단계 그림(앞에서 본 모양, A 핀이 아래인 처음 자세)"""
    alpha = 270.0
    lock, plate, pin, knob = _a_at(alpha)
    a_g = unary_union([lock, plate, pin, knob])
    b_g = _mv(_rot(star_plan(), beta_of(alpha)), 0, BY)
    sk2 = [AX_A, AX_B]
    base = [("뒤판", K.BOARD_T, "board")]
    r2 = base + [("고리2", 2, "ring")]
    b_stack = r2 + [("별 B", Z_STAR_BOSS, "new")]
    a_stack = r2 + [("A", Z_A_BOSS, "new")]
    steps = [
        dict(cap="30 mm 꼬치 2개를 K5, K11 에 꽂아요. 뒤로 2 mm, 앞으로 22 mm 나오게 해요. 두 구멍 사이는 60 mm예요.",
             sk=sk2, stack=base + [("꼬치 앞 22", 22, "gap")]),
        dict(cap="얇은 고리(2 mm) 2개를 K5, K11 꼬치에 끼워 뒤판 앞면에 붙여요.",
             sk_old=sk2, stack=r2),
        dict(cap="K11 꼬치에 별 바퀴 B 를 끼워요. 가운데 허브가 앞을 보게 해요.",
             new=[b_g], sk_old=sk2, stack=b_stack),
        dict(cap="K5 꼬치에 손가락 바퀴 A 를 끼워요. 핀은 아래, 손잡이는 위. B 의 오목한 옆면이 A 원판에 닿게 해요.",
             new=[a_g], old=[b_g], sk_old=sk2, stack=a_stack),
        dict(cap="두꺼운 고리(4 mm) 2개를 두 꼬치 앞에 끼워요. 종이 한 장 틈만 남겨요.",
             old=[a_g, b_g], sk_old=sk2, stack=a_stack + [("", GAP_FRONT, "gap"), ("고리4", 4, "ring")]),
        dict(cap="손잡이를 반시계로 돌려요. 한 바퀴에 B 가 한 칸(72도). 걸리면 거꾸로 돌려요.",
             old=[a_g, b_g], sk_old=sk2,
             spin=[(0.0, AY, 46.0, 215, 250), (0.0, BY, 36.0, 20, 60)]),
    ]
    return K.step_sheet("212-steps.svg", "212 제네바 스톱 — 만드는 순서(앞에서 본 모양)", steps,
                        cols=("G", "O"), rows=(1, 14), turn=0, per_row=3, pw=295,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


Fig = K.Fig
notes = K.notes


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py 가 찍음) ═════════════════
def steps3d():
    """단계마다 새로 끼우는 조각. solid = 조립 좌표(x·y 뒤판, z 는 뒤판 앞면에서 앞) — 검사의 자리(ZP 만큼 옮긴 것)와 같은 좌표"""
    ax, ay = K.hole(AX_A)                        # (0, 60)
    bx, by = K.hole(AX_B)                        # (0, 120)
    alpha = 270.0                                # 처음 자세: 핀이 아래, 손잡이가 위
    beta = beta_of(alpha)
    sk_len = SKEWERS[0]["len"]                   # 30 mm (A·B 축 같은 길이)
    sk_front = sk_len - K.BOARD_T - 2.0          # 앞으로 22 mm (GUIDE: 뒤로 2 mm, 앞으로 22 mm)

    def sk(x, y):
        return K.prism(Point(x, y).buffer(K.SKEWER_D / 2, 32), -K.BOARD_T - 2.0, sk_front)

    def ring(x, y, z0, t):
        return _ring(t).translate((x, y, z0))

    return dict(
        turn=0,
        view=dict(az=-32, el=22, zoom=1.35),
        steps=[
            dict(text="무대를 그대로 세워요. 뒤판이 서 있고 바닥판이 아래에 깔려요. "
                      "30 mm 꼬치 2개를 자르기 표대로 잘라 끝을 사포로 다듬어요.", add=[]),
            dict(text="30 mm 꼬치 2개를 K5 와 K11 구멍에 앞쪽에서 꼭 끼워요. 뒤로 2 mm, 앞으로 22 mm 나오게 맞춰요. "
                      "두 구멍 사이는 60 mm(6칸)예요.",
                 add=[dict(kind="skewer", len=sk_len, at=AX_A, solid=sk(ax, ay)),
                      dict(kind="skewer", len=sk_len, at=AX_B, solid=sk(bx, by))]),
            dict(text="얇은 고리(2 mm) 2개를 K5·K11 꼬치에 각각 밀어 넣어요. 뒤판 앞면에 딱 붙게 해요.",
                 add=[dict(kind="ring", t=2, solid=ring(ax, ay, 0.0, 2)),
                      dict(kind="ring", t=2, solid=ring(bx, by, 0.0, 2))]),
            dict(text="K11 꼬치에 별 바퀴 B 를 끼워요. 가운데 올라온 허브가 앞을 보게 해요.",
                 add=[dict(kind="print", file="212-star.stl",
                           solid=star_make().rotate((0, 0, beta)).translate((bx, by, ZP)))]),
            dict(text="K5 꼬치에 손가락 바퀴 A 를 끼워요. 핀이 아래, 손잡이가 위를 보게 하고, "
                      "B 의 오목한 옆면이 A 원판에 닿게 B 를 살짝 돌려요.",
                 add=[dict(kind="print", file="212-driver.stl",
                           solid=driver_make().rotate((0, 0, alpha)).translate((ax, ay, ZP)))]),
            dict(text="두꺼운 고리(4 mm) 2개를 K5·K11 꼬치 앞에 밀어 넣어요. 부품이 헐겁게 돌 만큼 종이 한 장 틈만 남겨요.",
                 add=[dict(kind="ring", t=4, solid=ring(ax, ay, ZP + Z_A_BOSS + GAP_FRONT, 4)),
                      dict(kind="ring", t=4, solid=ring(bx, by, ZP + Z_STAR_BOSS + GAP_FRONT, 4))]),
            dict(text="손잡이를 반시계 방향으로 천천히 돌려요. 한 바퀴마다 B 가 한 칸(72도) 씩 움직여요. "
                      "걸리면 거꾸로 돌려 보고, 몇 바퀴에 멈추는지 세어 봐요.", add=[]),
        ])
