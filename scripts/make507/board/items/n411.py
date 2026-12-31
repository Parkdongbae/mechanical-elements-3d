# 411 자동 기록 수준기 — 출력만으로 만들기
# 두 바퀴 수레의 이등변삼각형 틀(한 몸)을 뒤 바퀴 가운데 꼬치에 걸고, 앞바퀴를 받침 꼬치(땅)에 올려 놓는다.
# 틀 꼭대기에 걸린 진자는 늘 곧게 아래를 가리키므로, 틀이 기운 만큼 밑변의 눈금에서 옆으로 쏠린다.
# 받침 꼬치를 한 구멍(10 mm) 올리거나 내리면 진자 끝이 눈금 한 칸을 옮겨 간다. 바퀴 둘레 = 밑변이라 「바퀴 한 바퀴 가는 동안 10 mm 올랐다」로 읽는다.
# 원본의 기록 통(드럼), 기어, 연필은 만들지 않았다(기록 대신 눈금을 눈으로 읽음). 바퀴는 틀과 한 몸이라 돌지 않는다.
# 원본: src/mm507/models/m411.ts, 설계표 docs/mm507-sheets/411.md.
# 좌표(mm): 세운 뒤판 정면. x 오른쪽, y 위(책상 0), z 앞(뒤판 앞면 = 0). 틀의 제 좌표: 뒤 바퀴 가운데가 원점, x 앞바퀴 쪽.
import math
import os
import re
import sys
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import core as K  # noqa: E402
import checks as X  # noqa: E402
import stroke_font as SF  # noqa: E402

NO = 411
NAME = "자동 기록 수준기"
MODEL = "m411"

# ═════════════════ 크기와 자리 ═════════════════
RW = 17.4                                             # 바퀴 반지름
BASE = 2 * math.pi * RW                               # 밑변 = 바퀴 둘레
APEX = (BASE / 2, 80.0)                               # 진자를 거는 꼭대기(틀의 제 좌표)
APEX_R = 10.0
BAND = -16.5                                          # 눈금이 있는 밑변 띠의 아랫변
PIV_H = "F6"                                          # 뒤 바퀴 가운데
PEGS = ("Q2", "Q3", "Q4", "Q5", "Q6")                 # 앞바퀴를 올리는 자리
LEVEL = "Q4"
ROOF = "G11"                                          # 뒤쪽 빗변을 받아 수레가 위로 넘어가지 않게 막는 멈춤 꼬치
LOW = "Q1"                                            # 받침 꼬치를 옮길 때 앞바퀴가 더 내려가지 않게 받는 멈춤 꼬치
P = K.hole(PIV_H)

T = 9.0                                               # 틀 두께
Z0, Z1 = 0.3, 0.3 + T                                 # 틀(뒤판에서 0.3 띄움)
ENG = 1.0                                             # 새김 깊이
PT = 7.0                                              # 진자 두께(판 하나)
ZP0, ZP1 = Z1 + 0.5, Z1 + 0.5 + PT                              # 진자
CB_D = K.RING_OD + 1.2                                # 고리가 들어가는 둥근 턱
CB_REAR = 4.5                                         # 뒤 바퀴 턱 깊이
CB_PEND = 2.2                                         # 진자 턱 깊이
PIN_FLOOR = 1.5                                       # 꼭대기 막힌 구멍의 바닥 두께

SK = 15
Z_REAR = (-8.0, -8.0 + SK)                            # 뒤 바퀴 축: 고리와 끝이 둥근 턱 속에 잠김(뒤판 뒤로 2 mm)
Z_PIN = (Z0 + PIN_FLOOR, Z0 + PIN_FLOOR + SK)         # 진자 축: 틀의 막힌 구멍 바닥부터
Z_PEG = (-9.0, 6.0)                                   # 받침 꼬치: 앞 끝이 바퀴 앞면 안쪽(뒤판 뒤로 3 mm)
RZ_REAR = Z_REAR[1] - 2.0                             # 고리 뒷면
RZ_PIN = ZP1 - 2.0

HUB_R = 8.5
ARM_W = 8.0
BOB_D, BOB_R = 55.0, 16.0                             # 추 가운데까지의 거리, 반지름
TIP = 77.0                                            # 뾰족 끝까지
TICK = (78.0, 84.0)                                   # 눈금 금(꼭대기에서 잰 거리)
TICK_W = 1.4
NUM_R, NUM_H = 90.6, 6.0                              # 눈금 숫자 가운데 거리, 글자 높이

ROLL_T = 4.0

BUMP_RHO, BUMP_R, BUMP_TOP = 76.0, 3.5, 15.0          # 진자 멈춤턱: 꼭대기에서 거리, 반지름, 앞면 높이(뒤판에서)
SWING = 36.0                                          # 진자가 틀에 대해 흔들릴 수 있는 각(한쪽)



def touch_off(e=0.0):
    """진자를 곧게 둔 채 둘 때, 턱 가운데를 곧은 아래에서 몇 도에 두면 진자에 처음 닿는지(윤곽 오차 e)"""
    tip = Polygon([(-7.0, -(BOB_D + BOB_R - 4.0)), (7.0, -(BOB_D + BOB_R - 4.0)), (0.5, -TIP), (-0.5, -TIP)])
    body = unary_union([box(-ARM_W / 2, -BOB_D, ARM_W / 2, 0), Point(0, -BOB_D).buffer(BOB_R, 64), tip]).buffer(e)
    lo, hi = 0.0, 60.0
    for _ in range(30):
        m_ = (lo + hi) / 2
        t = math.radians(m_)
        hit_ = body.intersects(Point(BUMP_RHO * math.sin(t), -BUMP_RHO * math.cos(t)).buffer(BUMP_R + e, 64))
        lo, hi = (m_, hi) if hit_ else (lo, m_)
    return hi


def swing_lim(e=0.0):
    """진자가 멈춤턱에 닿는 각(도)"""
    return BUMP_ANG - touch_off(e)


BUMP_ANG = SWING + touch_off()
BUMPS = tuple((APEX[0] + k * BUMP_RHO * math.sin(math.radians(BUMP_ANG)), APEX[1] - BUMP_RHO * math.cos(math.radians(BUMP_ANG))) for k in (-1, 1))


RINGS = {2: 2}
BUY = []
SKEWERS = [dict(len=SK, count=1, use="뒤 바퀴 축(수레를 거는 꼬치)", at=[PIV_H]),
           dict(len=SK, count=1, use="진자 축(틀 꼭대기의 막힌 구멍)", at=[]),
           dict(len=SK, count=1, use="앞바퀴 받침(땅 높이)", at=[LEVEL]),
           dict(len=SK, count=2, use="위아래 멈춤(수레가 넘어가거나 떨어지지 않게)", at=[ROOF, LOW])]

MU = (0.3, 0.5)                                       # 진자 축 마찰 가정


# ═════════════════ 자세 ═════════════════
def rot(p, a):
    c, s = math.cos(a), math.sin(a)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def add(p, q):
    return (p[0] + q[0], p[1] + q[1])


def rest(h, e=0.0, rs=None):
    """받침 꼬치 h 에 앞바퀴를 올려 놓았을 때 틀의 기울기(도, 앞이 높으면 더하기)"""
    q = K.hole(h)
    d = (q[0] - P[0], q[1] - P[1])
    D = math.hypot(*d)
    s = RW + e + (K.SKEWER_D / 2 if rs is None else rs)
    return math.degrees(math.atan2(d[1], d[0]) + math.acos((BASE ** 2 + D ** 2 - s ** 2) / (2 * BASE * D)))


def apex(a):
    return add(P, rot(APEX, math.radians(a)))


def lowest(a):
    """틀의 가장 낮은 점의 높이"""
    g = affinity.rotate(frame_plan(), a, origin=(0, 0))
    return P[1] + g.bounds[1]


def top_stop(e=0.0):
    """틀의 뒤쪽 빗변이 위 멈춤 꼬치에 처음 닿는 기울기(도). 틀 윤곽이 e 통통할 때"""
    q = K.hole(ROOF)
    g = frame_plan().buffer(e) if e else frame_plan()
    peg = Point(q[0] - P[0], q[1] - P[1]).buffer(K.SKEWER_D / 2, 64)
    lo, hi = 0.0, 30.0
    if not affinity.rotate(g, hi, origin=(0, 0)).intersects(peg):
        raise ValueError("위 멈춤 꼬치에 안 닿음")
    for _ in range(30):
        m_ = (lo + hi) / 2
        lo, hi = (lo, m_) if affinity.rotate(g, m_, origin=(0, 0)).intersects(peg) else (m_, hi)
    return lo


def low_stop(e=0.0):
    """앞바퀴가 아래 멈춤 꼬치에 닿는 기울기(도)"""
    return rest(LOW, e)


def reach():
    """받침 꼬치를 뺀 채 손으로 돌릴 수 있는 기울기의 두 끝(아래 멈춤, 위 멈춤)"""
    return low_stop(), top_stop()


def tick_at(a, r):
    """틀의 제 좌표에서, 틀이 a 도 기울었을 때 진자 곧은 줄 위 거리 r 인 점"""
    t = math.radians(a)
    return (APEX[0] - r * math.sin(t), APEX[1] - r * math.cos(t))


def ticks():
    """[(기울기 도, 글자)]"""
    lv = rest(LEVEL)
    return [(rest(h) if h != LEVEL else lv, str(abs(PEGS.index(h) - PEGS.index(LEVEL)))) for h in PEGS]


# ═════════════════ 평면 윤곽 ═════════════════
def circ(p, r, n=64):
    return Point(*p).buffer(r, n)


@lru_cache(None)
def frame_plan():
    tri = unary_union([Point(0.0, 0.0), Point(BASE, 0.0), circ(APEX, APEX_R)]).convex_hull   # 꼭대기를 둥글린 이등변삼각형
    g = unary_union([tri, box(0.0, BAND, BASE, 0.1), circ((0, 0), RW), circ((BASE, 0), RW), *[circ(q, BUMP_R + 2.0) for q in BUMPS]])
    return Polygon(g.exterior)                                                    # 턱 살과 빗변 사이의 작은 틈은 메움


def tick_shape(a):
    return LineString([tick_at(a, TICK[0]), tick_at(a, TICK[1])]).buffer(TICK_W / 2, 8)


@lru_cache(None)
def scale_shape():
    out = []
    for a, s in ticks():
        out.append(tick_shape(a))
        c = tick_at(a, NUM_R)
        g = SF.text_shape(s, NUM_H, c[0], c[1] - NUM_H / 2, stroke=1.0, anchor="middle")
        out.append(g)
    return unary_union(out)


@lru_cache(None)
def wheel_marks():
    """두 바퀴의 둥근 금과 살(1 mm 새김)"""
    out = []
    for cx in (0.0, BASE):
        ring = circ((cx, 0), 13.6).difference(circ((cx, 0), 12.0))
        spokes = [LineString([(cx + 8.5 * math.cos(a), 8.5 * math.sin(a)), (cx + 12.8 * math.cos(a), 12.8 * math.sin(a))]).buffer(0.7, 8)
                  for a in np.radians(range(30, 390, 60))]
        out += [ring, *spokes]
    return unary_union(out)


@lru_cache(None)
def pend_plan():
    """진자(제 좌표: 거는 구멍이 원점, 아래로 늘어짐)"""
    tip = Polygon([(-7.0, -(BOB_D + BOB_R - 4.0)), (7.0, -(BOB_D + BOB_R - 4.0)), (0.5, -TIP), (-0.5, -TIP)])
    return unary_union([circ((0, 0), HUB_R), box(-ARM_W / 2, -BOB_D, ARM_W / 2, 0), circ((0, -BOB_D), BOB_R), tip])


def pend_at(a, swing=0.0):
    return affinity.translate(affinity.rotate(pend_plan(), swing, origin=(0, 0)), *apex(a))


def pend_fat(e=0.0):
    return pend_plan().buffer(e) if e else pend_plan()


def frame_at(a):
    return affinity.translate(affinity.rotate(frame_plan(), a, origin=(0, 0)), *P)


def roll_plan():
    return circ((0, 0), RW)


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 48).translate((x, y, z0))


@lru_cache(None)
def frame_local():
    m = K.prism(frame_plan(), 0.0, T)
    m = m - K.prism(unary_union([scale_shape(), wheel_marks()]), T - ENG, T + 1.0)
    m = m - K.prism(K.turn_hole(0.0, 0.0), -1.0, T + 1.0)                        # 뒤 바퀴: 도는 구멍
    m = m - cyl(CB_D, T - CB_REAR, T + 1.0)                                      # 고리가 들어가는 턱
    m = m - K.prism(circ((BASE, 0), 1.6, 32), -1.0, T + 1.0)                     # 앞바퀴 가운데 표시 구멍
    m = m - K.prism(K.fit_hole(*APEX), PIN_FLOOR, T + 1.0)                        # 진자 축
    for p in BUMPS:                                                              # 진자 멈춤턱 둘
        m = m + cyl(2 * BUMP_R, T - 0.5, BUMP_TOP - Z0, *p)
    return m


def frame_solid(a):
    return frame_local().rotate((0.0, 0.0, float(a))).translate((P[0], P[1], Z0))


@lru_cache(None)
def pend_local():
    m = K.prism(pend_plan(), 0.0, PT)
    m = m - K.prism(K.turn_hole(0.0, 0.0), -1.0, PT + 1.0)
    return m - cyl(CB_D, PT - CB_PEND, PT + 1.0)


def pend_solid(a, swing=0.0):
    return pend_local().rotate((0.0, 0.0, float(swing))).translate((*apex(a), ZP0))


@lru_cache(None)
def roll_local():
    m = K.prism(roll_plan(), 0.0, ROLL_T)
    m = m - K.prism(circ((0, 0), 1.6, 32), -1.0, ROLL_T + 1.0)
    return m - K.prism(LineString([(0.0, 6.0), (0.0, RW + 2.0)]).buffer(1.0, 8), ROLL_T - ENG, ROLL_T + 1.0)


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


@lru_cache(None)
def base_solid():
    top = box(K.BOARD_X[0] - 5, 0.0, K.BOARD_X[1] + 5, K.BASE_TOP)
    m = K.prism(top, -33.0, 63.0)
    return m - board_solid()


def stick(p, z0, z1):
    return cyl(K.SKEWER_D, z0, z1, *p)


def ring_at(p, z0):
    return K.prism(circ(p, K.RING_OD / 2).difference(circ(p, K.RING_D / 2)), z0, z0 + 2.0)


def rear_stick():
    return stick(P, *Z_REAR)


def rear_ring():
    return ring_at(P, RZ_REAR)


def pin_stick(a):
    return stick(apex(a), *Z_PIN)


def pin_ring(a):
    return ring_at(apex(a), RZ_PIN)


def peg_stick(h):
    return stick(K.hole(h), *Z_PEG)


def statics(h=None):
    out = {"뒤판": board_solid(), "바닥판": base_solid(), "뒤 축": rear_stick(), "뒤 고리": rear_ring(), "위 멈춤 꼬치": peg_stick(ROOF), "아래 멈춤 꼬치": peg_stick(LOW)}
    if h:
        out["받침 꼬치"] = peg_stick(h)
    return out


def movers(a, swing=0.0):
    return {"틀": frame_solid(a), "진자 축": pin_stick(a), "진자 고리": pin_ring(a), "진자": pend_solid(a, swing)}


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e, h=None):
    fat = lambda g: g.buffer(e) if e else g                                      # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "바닥판": ("fix", fat(box(K.BOARD_X[0] - 5, -20.0, K.BOARD_X[1] + 5, K.BASE_TOP)), 63.0),
           "뒤 축과 고리": ("fix", circ(P, K.RING_OD / 2, 24), Z_REAR[1]),
           "틀": ("c", fat(frame_plan()), Z1),
           "진자 축과 고리": ("c", circ(APEX, K.RING_OD / 2, 24), Z_PIN[1]),
           "진자": ("p", fat(pend_plan()), ZP1),
           "왼쪽 멈춤턱": ("c", fat(circ(BUMPS[0], BUMP_R, 24)), BUMP_TOP),
           "오른쪽 멈춤턱": ("c", fat(circ(BUMPS[1], BUMP_R, 24)), BUMP_TOP),
           "위 멈춤 꼬치": ("fix", circ(K.hole(ROOF), K.SKEWER_D / 2, 24), Z_PEG[1]),
           "아래 멈춤 꼬치": ("fix", circ(K.hole(LOW), K.SKEWER_D / 2, 24), Z_PEG[1])}
    if h:
        out["받침 꼬치"] = ("fix", circ(K.hole(h), K.SKEWER_D / 2, 24), Z_PEG[1])
    return out


def poses(a, swing=0.0):
    return {"c": (a, P), "p": (swing, apex(a))}


SAME = "틀은 뒤 바퀴 꼬치를 돌고 진자는 무게로 늘 곧게 늘어져 윤곽 오차에 안 바뀜"


def tilt_path():
    return X.Path("받침 없이 틀을 손으로 들어 기울이기", lambda a, e: poses(a), lambda e: low_stop(e), lambda e: top_stop(e), "swing", hand=[("c", (BASE + RW, 0.0))],
                  mates=[("틀", "위 멈춤 꼬치")], mate_gap=(0.08, 100.0))


def peg_path(h):
    """받침 꼬치 h 에 앞바퀴를 내려놓기(두께 오차마다 닿는 각이 다름)"""
    return X.Path(f"앞바퀴를 {h} 받침에 내려놓기", lambda a, e: poses(a), lambda e: rest(h, e), lambda e: top_stop(e), "swing",
                  hand=[("c", (BASE + RW, 0.0))], mates=[("틀", "받침 꼬치")], mate_gap=(0.08, 100.0))


SWING_AT = (-16.0, 13.0)                              # 진자를 손으로 흔들어 볼 때의 틀 기울기(두 끝 쪽)


def swing_path(s):
    """틀은 s 도에 두고 진자를 손으로 직접 잡아 두 멈춤턱 사이를 흔들기"""
    return X.Path("진자를 손으로 잡아 흔들기", lambda t, e: poses(s, s + t), lambda e: -swing_lim(e), lambda e: swing_lim(e), "swing",
                  hand=[("p", (0.0, -BOB_D - BOB_R))], mates=[("진자", "왼쪽 멈춤턱"), ("진자", "오른쪽 멈춤턱")], mate_gap=(0.08, 100.0))


def plays(e=0.0):
    ends = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    return {"c": ends(0.2), "p": [*ends(0.2), (1.7, 0.0, 0.0), (-1.7, 0.0, 0.0)]}


SKIP = {frozenset(("틀", "뒤 축과 고리")): "제 축에 끼운 꼬치와 고리(고리는 틀의 둥근 턱 속)",
        frozenset(("진자", "진자 축과 고리")): "제 축에 끼운 꼬치와 고리(고리는 진자의 둥근 턱 속)"}


def solids_at(h, a, swing):
    return [*statics(h).values(), *movers(a, swing).values()]


def tilt_solids(path, t, e):
    return solids_at(None, t, 0.0)


@lru_cache(None)
def nip_tilt():
    return X.Pinch(lambda e: pinch_bodies(e), [tilt_path()], plays=plays(), skip=SKIP, rules=True, confirm=X.no_finger(tilt_solids))


class PegPinch(X.Pinch):
    """받침 꼬치가 낀 짝만 셈(다른 짝은 받침 없는 길이 같은 움직임을 모두 지남)"""

    def units(self):
        return [u for u in super().units() if "받침 꼬치" in u[3:5]]


@lru_cache(None)
def nip_peg(h):
    return PegPinch(lambda e: pinch_bodies(e, h), [peg_path(h)], plays=plays(), skip=SKIP, rules=True,
                    confirm=X.no_finger(lambda path, t, e: solids_at(h, t, 0.0)))


@lru_cache(None)
def nip_swing(k):
    s = SWING_AT[k]
    return X.Pinch(lambda e: pinch_bodies(e, None), [swing_path(s)], plays={"p": plays()["p"]}, no_play={"c": "틀은 세워 둠"}, skip=SKIP, rules=True,
                   confirm=X.no_finger(lambda path, t, e: solids_at(None, s, s + t)))


# ═════════════════ 셈: 진자가 곧게 서는가 ═════════════════
RHO = 1.24e-3                                         # PLA g/mm3(속을 꽉 채움)


def pend_mass():
    """(질량 g, 거는 구멍에서 무게 가운데까지 mm)"""
    m = pend_local()
    v = m.volume()
    zs = np.arange(0.25, PT, 0.5)
    ys = []
    for z in zs:
        s = K.D.man_slice(m, float(z))
        ys.append((s.area, -s.centroid.y))
    a = sum(q[0] for q in ys)
    return v * RHO, sum(q[0] * q[1] for q in ys) / a


def settle(mu):
    """마찰이 붙잡을 수 있는 가장 큰 어긋남(도)"""
    _, l = pend_mass()
    return math.degrees(math.asin(mu * K.SKEWER_D / 2 / l))


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"{SK} mm 5개"
GUIDE = dict(
    principle="진자는 무게 때문에 늘 곧게 아래를 가리켜요. 수레 틀은 두 바퀴가 선 땅을 따라 기울어요. 그래서 땅이 평평하면 진자가 밑변의 한가운데(눈금 0)를 가리키고, "
              "땅이 기울면 기운 만큼 가운데에서 옆으로 쏠려요. 바퀴 둘레가 밑변 길이와 같아서, 눈금 1은 바퀴가 한 바퀴 가는 동안 땅이 약 10 mm 오르거나 내렸다는 뜻이에요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라 자른 끝을 사포로 다듬어요. 뒤판은 바닥판에 세워요. 틀을 종이에 눕히고 두 바퀴 가운데 구멍으로 점을 찍은 뒤, 둥근 바퀴 조각의 금을 한 점에 맞춰 다른 점까지 굴려요. 꼭 한 바퀴예요.",
        "꼬치 1개의 한쪽 끝에 고리 2 mm 1개를 끝이 맞게 끼워요. 틀의 뒤 바퀴 구멍을 F6 에 대고, 고리 끼운 꼬치를 고리가 바퀴의 둥근 턱에 들어갈 때까지 눌러 꽂아요. 틀은 잘 돌아야 해요.",
        "다른 꼬치에도 고리 1개를 끝이 맞게 끼워요. 진자의 위 구멍을 통해 틀 꼭대기의 막힌 구멍에 바닥까지 눌러 꽂아요. 진자가 두 작은 턱 사이에서 저절로 흔들흔들해야 해요.",
        "앞바퀴를 살짝 들고 꼬치 1개를 Q4 에 꽂은 뒤 앞바퀴를 그 위에 내려놓고, 남은 2개는 뒤쪽 빗변 옆 G11 과 앞바퀴 아래 Q1 에 꽂아 멈춤으로 삼아요. 뒤판을 톡톡 두드리면 진자 끝이 눈금 0을 가리켜요.",
        "앞바퀴를 살짝 들고 Q4 의 받침 꼬치를 빼서 Q5, 다음에 Q6 으로 옮겨요. 앞바퀴가 뒤보다 높아지면 진자 끝이 어느 쪽 눈금 몇을 가리키는지 읽어요.",
        "이번에는 Q3, Q2 로 옮겨 내리막을 읽어요. 진자 끝이 반대쪽으로 옮겨 가요.",
    ],
    ask=["받침 꼬치를 한 구멍(10 mm) 올릴 때마다 진자 끝은 눈금 몇 칸을 옮겨 가나요? 앞바퀴를 손으로 살짝 들면 진자는 어느 쪽으로 가나요?",
         "진자 막대는 틀을 기울여도 방 안에서 보면 어느 쪽을 가리키나요? 그것과 눈금이 함께 무엇을 알려 주나요?"],
    simplify=[
        "원본은 수레바퀴에 기어로 이어진 기록 통(드럼)에 구획 종이를 감고, 진자에 단 연필로 지나온 땅의 모양을 그려요. 여기서는 기록 통, 기어, 연필, 종이를 뺐어요. 그 대신 밑변의 눈금을 눈으로 읽어요.",
        "원본의 수레는 땅 위를 굴러가요. 여기서는 수레를 뒤 바퀴 가운데에 걸고 앞바퀴를 받침 꼬치에 올려, 받침 높이를 바꾸는 것으로 땅의 기울기를 흉내 내요. 바퀴는 틀과 한 몸이라 돌지 않아요.",
        "원본의 활 모양 틀과 손잡이(밀대) 대신 속이 찬 세모 판으로 만들었어요.",
        "원본에 없는 것: 진자가 옆으로 넘어가지 않게 하는 작은 턱 둘, 수레가 넘어가지 않게 하는 멈춤 꼬치 둘을 더했어요.",
        "눈금은 받침 구멍 다섯 곳의 기울기(평지, 한 칸과 두 칸 오르막과 내리막)에만 맞춰 새겼어요. 진자 축의 마찰 때문에 끝이 눈금에서 2 mm 남짓 어긋날 수 있어요.",
    ],
    note="진자와 바퀴 조각은 속을 꽉 채워(채움 100퍼센트) 뽑아요. 진자가 잘 안 서면 구멍 속을 꼬치로 몇 번 돌려 다듬고 연필심 가루를 묻혀요. 수레를 앞으로 세게 잡아당기면 꼬치가 뒤판에서 빠져요.",
)


# ═════════════════ 부품 ═════════════════
def flat_print(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.001, 0.002, 0.004, 0.008, 0.012, 0.016, 0.02, 0.03):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


PARTS = [
    dict(file="411-frame.stl", label="수레 틀(세모 판, 두 바퀴, 눈금 한 몸)", count=1, make=lambda: flat_print(frame_local()), pose="눕힌 채 눈금이 위를 보게 뽑아요"),
    dict(file="411-pendulum.stl", label="진자(추와 뾰족 끝 한 몸)", count=1, make=lambda: flat_print(pend_local()), pose="눕힌 채 둥근 턱이 위를 보게, 속을 꽉 채워 뽑아요"),
    dict(file="411-roll.stl", label="둥근 바퀴 조각(바퀴와 같은 크기)", count=1, make=lambda: flat_print(roll_local()), pose="눕힌 채 금이 위를 보게 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
ALPHAS = tuple(rest(h) for h in PEGS)


def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    on = all(K.name_of(*K.hole(h)) == h for h in (PIV_H, ROOF, LOW, *PEGS))
    bb = [g.bounds for a in ALPHAS for g in (frame_at(a), pend_at(a))]
    ext = (min(q[0] for q in bb), min(q[1] for q in bb), max(q[2] for q in bb), max(q[3] for q in bb))
    inside = ext[0] >= K.BOARD_X[0] and ext[1] >= K.BASE_TOP and ext[2] <= K.BOARD_X[1] and ext[3] <= K.BOARD_Y[1]
    rows.add("자리: 꼬치가 뒤판 구멍 위, 받침 다섯 자리에서 움직이는 것 모두 뒤판 안이고 바닥판 윗면 위", on and inside,
             f"구멍 {PIV_H}, {', '.join(PEGS)}. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm(바닥판 윗면 {K.BASE_TOP:g}, 뒤판 위 {K.BOARD_Y[1]:g})")
    rows.add("요점: 바퀴 둘레가 밑변과 같고 진자를 거는 자리는 두 바퀴에서 같은 거리(이등변삼각형), 평지에서 진자는 밑변 한가운데",
             abs(2 * math.pi * RW - BASE) < 1e-9 and abs(math.dist(APEX, (0, 0)) - math.dist(APEX, (BASE, 0))) < 1e-9 and abs(rest(LEVEL)) < 0.2 and abs(tick_at(rest(LEVEL), TIP)[0] - BASE / 2) < 0.3,
             f"밑변 {BASE:.1f} mm, 두 빗변 {math.dist(APEX, (0, 0)):.1f} mm, 평지({LEVEL}) 기울기 {rest(LEVEL):.3f}도, 진자 끝이 가운데에서 {tick_at(rest(LEVEL), TIP)[0] - BASE / 2:.3f} mm")
    offs = [APEX[0] - tick_at(a, TIP)[0] for a in ALPHAS]
    steps_ = [offs[i + 1] - offs[i] for i in range(len(offs) - 1)]
    rise = [BASE * math.sin(math.radians(a)) for a in ALPHAS]
    rows.add("눈에 보이는 움직임: 받침 한 구멍마다 진자 끝이 6 mm 넘게 옮겨 가고, 밑변 길이에서 오른 높이가 약 10 mm", min(steps_) >= 6.0 and max(abs(rise[i] - 10 * (i - 2)) for i in range(5)) <= 0.6,
             "받침 " + ", ".join(f"{h} 기울기 {a:.2f}도(오른 높이 {r:.2f}, 끝 {o:.1f})" for h, a, r, o in zip(PEGS, ALPHAS, rise, offs)) + " mm")
    mass, lc = pend_mass()
    half = min(steps_) / 2
    errs = {mu: TIP * math.sin(math.radians(settle(mu))) for mu in (0.2, *MU)}
    rows.add("진자가 곧게 섬: 축 마찰이 붙잡는 어긋남이 눈금 반 칸 아래(마찰 계수 0.5 까지)", max(errs.values()) < half,
             f"진자 {mass:.1f} g(속 꽉 참), 무게 가운데가 거는 구멍에서 {lc:.1f} mm. " + ", ".join(f"마찰 {mu:g} 이면 {settle(mu):.2f}도, 끝에서 {v:.2f} mm" for mu, v in errs.items()) + f". 눈금 반 칸 {half:.2f} mm. 두드리면 더 작아짐")
    tipd = max(abs(rest(h, 0.0, rs) - rest(h)) for h in PEGS for rs in (2.4, 2.65))
    play = 0.2 * 2 / BASE
    rows.add("눈금 오차(꼬치 굵기 4.8에서 5.3, 뒤 축 놀음)가 눈금 반 칸 아래", TIP * math.sin(math.radians(tipd) + play) < half,
             f"꼬치 굵기 차이 {tipd:.2f}도, 뒤 바퀴 구멍 놀음 {math.degrees(play):.2f}도, 합쳐 끝에서 {TIP * math.sin(math.radians(tipd) + play):.2f} mm")
    gap_t = min(tick_at(a, TICK[0])[1] - tick_at(a, TIP)[1] for a in ALPHAS)
    rows.add("눈금 금은 진자 끝 바로 바깥에서 시작해 가려지지 않음", all(tick_shape(a).intersection(pend_at(0.0) if False else affinity.translate(affinity.rotate(pend_plan(), -a, origin=(0, 0)), *APEX)).area < 1e-6 for a in ALPHAS),
             f"진자 끝과 금 사이 {TICK[0] - TIP:.1f} mm(세로 {-gap_t:.1f}), 금 길이 {TICK[1] - TICK[0]:g}, 폭 {TICK_W:g} mm, 숫자 높이 {NUM_H:g} mm")
    worst, who, n = 0.0, "", 0
    for h in PEGS:
        a0 = rest(h)
        v, w_, n_ = X.overlap(statics(h), movers, [round(min(a0 + d, top_stop() - 0.02), 3) for d in (0.02, 4.0, 12.0)])
        n += n_
        if v > worst:
            worst, who = v, w_
    lo, hi = reach()
    stop_v = [float((frame_solid(a_) ^ peg_stick(h)).volume()) for a_, h in ((hi + 0.6, ROOF), (lo - 0.6, LOW))]
    rows.add("멈춤: 받침 꼬치를 뺀 채 들거나 놓아도 위아래 멈춤 꼬치에 막혀 수레가 넘어가거나 떨어지지 않음", min(stop_v) > 0.2 and hi > max(ALPHAS) + 3.0 and lo < min(ALPHAS) - 3.0,
             f"받침 없이 {lo:.1f}도에서 {hi:.1f}도까지, 멈춤을 0.6도 넘으면 {stop_v[0]:.1f}, {stop_v[1]:.1f} 세제곱 mm 막힘. 받침은 {min(ALPHAS):.1f}에서 {max(ALPHAS):.1f}도")
    v, w_, n_ = X.overlap(statics(), movers, [round(float(q), 3) for q in np.linspace(lo + 0.02, hi - 0.02, 29)])
    n += n_
    if v > worst:
        worst, who = v, w_
    rows.add("입체 겹침 0(틀, 진자, 꼬치, 고리, 뒤판, 바닥판, 받침 꼬치)", worst <= X.TOL_V, f"{n}자세 겹침 최대 {worst:.4f} 세제곱 mm{(' (' + who + ')') if worst > 1e-6 else ''}")
    touch = [float((frame_solid(rest(h) - 0.6) ^ peg_stick(h)).volume()) for h in PEGS]
    rows.add("앞바퀴가 받침 꼬치에 얹힘: 0.6도 더 내리면 꼬치에 막히고, 무게 가운데가 뒤 축보다 앞이라 저절로 얹힘", min(touch) > 0.2 and frame_plan().centroid.x > 20.0,
             f"막히는 부피 가장 작은 것 {min(touch):.1f} 세제곱 mm, 틀 무게 가운데가 뒤 축에서 앞으로 {frame_plan().centroid.x:.1f} mm")
    need = max(abs(a) for a in ALPHAS) + 1.7
    hit_b = float((pend_solid(0.0, swing_lim() + 1.0) ^ frame_solid(0.0)).volume())
    rows.add("진자 멈춤턱: 받침 다섯 자리에서는 안 닿고, 손으로 밀어도 두 턱 사이에서만 흔들림", swing_lim() > need + 1.0 and hit_b > 0.3,
             f"턱은 곧은 아래에서 한쪽 {swing_lim():.1f}도에서 닿음(필요한 흔들림 {need:.1f}도). 1도 더 밀면 {hit_b:.1f} 세제곱 mm 막힘. 턱과 진자가 앞뒤로 겹치는 높이 {BUMP_TOP - ZP0:.1f} mm, 진자 앞뒤 놀음 {ZP0 - Z1:.1f} mm")
    rows.add("스치는 짝의 틈: 뒤판과 틀, 틀과 진자, 고리와 둥근 턱", Z0 >= 0.3 - 1e-9 and ZP0 - Z1 >= 0.5 - 1e-9 and (CB_D - K.RING_OD) / 2 >= 0.5,
             f"뒤판과 틀 {Z0:.1f}, 틀 앞면과 진자 {ZP0 - Z1:.1f}, 고리와 턱 {(CB_D - K.RING_OD) / 2:.1f} mm")

    sj = [f"nip_swing({k}).run(0, 1)" for k in range(len(SWING_AT))]
    mj = [*X.pinch_jobs("nip_tilt()", 3), *[f"nip_peg('{h}').run(0, 1)" for h in PEGS], *sj]
    J, cpu = X.run_jobs(__file__, mj)
    r = nip_tilt().merge([J[j] for j in X.pinch_jobs("nip_tilt()", 3)])
    print(f"    끼임 틀: {r['ok']} {r['F16']:.1f} {r['F10']:.1f}", file=sys.stderr)
    rows.pinch(r, f"손가락 끼임, 받침 없이 틀을 들고 {lo:.0f}도에서 {hi:.0f}도까지(두 멈춤 꼬치 사이) 돌릴 때: 뒤판, 바닥판, 틀, 진자, 꼬치와 고리")
    for h in PEGS:
        r = nip_peg(h).merge([J[f"nip_peg('{h}').run(0, 1)"]])
        print(f"    끼임 받침 {h}: {r['ok']} {r['F16']:.1f} {r['F10']:.1f}", file=sys.stderr)
        rows.pinch(r, f"손가락 끼임, 앞바퀴를 {h} 받침 꼬치에 내려놓을 때(받침이 낀 짝)")
    for k, ang in enumerate(SWING_AT):
        r = nip_swing(k).merge([J[sj[k]]])
        print(f"    끼임 진자 {ang}: {r['ok']} {r['F16']:.1f} {r['F10']:.1f}", file=sys.stderr)
        rows.pinch(r, f"손가락 끼임, 진자를 손으로 잡고 두 멈춤턱 사이를 흔들 때(틀 기울기 {ang:.0f}도)")

    sk_w = math.pi * K.SKEWER_D ** 3 / 32
    H = X.HOLD
    zc = (Z0 + Z1) / 2
    lever = math.hypot(*APEX)
    reach_f = math.hypot(BASE + RW, 0.0)
    peg_f = H * reach_f / BASE
    rows.stress([("받침 꼬치(앞바퀴 끝을 50 뉴턴으로 누름, 걸리는 힘 " + f"{peg_f:.0f}" + " 뉴턴, 바퀴 두께 가운데)", peg_f * zc / sk_w, X.LIM_SK),
                 ("받침 꼬치 앞 끝(수레를 치운 채 끝을 50 뉴턴으로)", H * Z_PEG[1] / sk_w, X.LIM_SK),
                 ("뒤 바퀴 축(틀을 50 뉴턴으로 누름)", H * zc / sk_w, X.LIM_SK),
                 ("뒤 바퀴 축 끝(고리 가운데를 50 뉴턴으로 옆으로)", H * (Z_REAR[1] - 1.0) / sk_w, X.LIM_SK),
                 ("진자 축(진자를 50 뉴턴으로 당김)", H * ((ZP0 + ZP1) / 2 - Z1) / sk_w, X.LIM_SK),
                 ("진자 축 끝(고리 가운데를 50 뉴턴으로 옆으로)", H * (Z_PIN[1] - 1.0 - Z1) / sk_w, X.LIM_SK),
                 ("꼭대기 막힌 구멍 둘레 살(50 뉴턴)", H / ((2 * APEX_R - K.FIT_D) * (T - PIN_FLOOR)), X.LIM_P),
                 ("뒤 바퀴 구멍 둘레 살(50 뉴턴)", H / ((2 * RW - CB_D) * (T - CB_REAR)), X.LIM_P),
                 ("진자 멈춤턱 뿌리(진자 끝을 50 뉴턴으로 밀어 뾰족 끝 쪽이 턱을 누름)", H * (BOB_D + BOB_R) / BUMP_RHO * ((ZP0 + BUMP_TOP) / 2 - Z1) / (math.pi * (2 * BUMP_R) ** 3 / 32), X.LIM_X),
                 ("진자 팔 옆 굽힘(추를 붙들고 틀을 돌림, 10 뉴턴)", 10.0 * BOB_D / X.slab(ARM_W, PT), X.LIM_P),
                 ("진자 뾰족 끝(10 뉴턴으로 옆으로)", 10.0 * 6.0 / X.slab(5.0, PT), X.LIM_P)],
                note="손잡이 꼬치는 없음. 진자를 뒤판 쪽으로 누르면 0.5 mm 뒤의 틀 앞면이 받음")
    up = (0.0, 0.0, 1.0)
    built = [board_solid(), base_solid()]
    todo = [("틀", frame_solid(0.0), up, 25.0), ("뒤 바퀴 꼬치와 고리", rear_stick() + rear_ring(), up, 25.0),
            ("진자", pend_solid(0.0), up, 25.0), ("진자 꼬치와 고리", pin_stick(0.0) + pin_ring(0.0), up, 30.0)]
    path = X.assembly(built, todo)
    path += X.assembly([board_solid(), base_solid(), frame_solid(rest("Q4") + 8.0), rear_stick(), rear_ring()], [("받침 꼬치", peg_stick(LEVEL), up, 20.0), ("위 멈춤 꼬치", peg_stick(ROOF), up, 20.0), ("아래 멈춤 꼬치", peg_stick(LOW), up, 20.0)])
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때 걸리는 데 없음(받침 꼬치는 앞바퀴를 든 채)", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    eye = X.model_eye((0.0, 1.45, 5.0), (0.0, 1.12, 0.05), (P[0] + BASE / 2, P[1] + 35.0, Z1), 100.0)
    items = {
        "진자 뾰족 끝": lambda a: [(apex(a)[0] + dx, apex(a)[1] - TIP + dy, ZP1 + 0.05) for dx in (-0.3, 0.3) for dy in (0.3, 2.0, 4.0)],
        "눈금 금": lambda a: [(*add(P, rot(tick_at(t, r), math.radians(a))), Z1 - ENG + 0.05) for t in ALPHAS for r in np.linspace(TICK[0] + 0.5, TICK[1] - 0.5, 5)],
    }
    X.seen_row(rows, X.seen(items, lambda a: [frame_solid(a), pend_solid(a)], list(ALPHAS), eye))
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 고리 개수, 꼬치가 부품에 물리는 깊이", all(q["len"] == SK for q in SKEWERS) and RINGS == {2: 2} and sum(q["count"] for q in SKEWERS) == 5
             and -Z_REAR[0] >= K.BOARD_T and -Z_PEG[0] >= K.BOARD_T and Z_PEG[1] - Z0 >= 5.0,
             f"{CUT_TXT}. 뒤판 속 {K.BOARD_T:g} mm, 받침 꼬치가 바퀴를 받치는 폭 {Z_PEG[1] - Z0:.1f} mm, 진자 꼬치가 틀에 물리는 깊이 {Z1 - Z_PIN[0]:.1f} mm")
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    hset = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not wrong and 4 <= len(Tx) <= 7 and hset == {PIV_H, ROOF, LOW, *PEGS} and sum(s["count"] for s in SKEWERS) == 5
    rows.add("학생 글: 기호·어려운 단위 없음, 구멍 이름이 표와 같음, 단계 4에서 7개", ok, "맞음" if ok else f"틀림 {wrong} {hset}")
    X.Rows.build(rows, cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
SHOW = "Q6"


def frame_fig(f, a, op=0.95):
    R_ = lambda g: affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *P)          # noqa: E731
    f.printed(frame_at(a), op)
    f.path(R_(wheel_marks()), "#b45309", "none", 0)
    f.path(R_(scale_shape()), "#1f2937", "none", 0)
    f.path(Point(*P).buffer(CB_D / 2, 32), "#fde68a", "#92400e", 0.8)
    for q in BUMPS:
        f.path(R_(circ(q, BUMP_R, 24)), "#d97706", "#78350f", 0.9)


def pend_fig(f, a):
    f.path(pend_at(a), "#fbbf24", "#92400e", 1.2)


def axle_fig(f, p):
    f.path(circ(p, K.RING_OD / 2, 32), "#99d6cc", "#0f766e", 1.0)
    f.skewer_end(*p, name="")


def draw_assembly():
    f = K.Fig(1180, 920)
    f.text(20, 30, f"{NO:03d} {NAME} — 세운 뒤판 정면(받침 꼬치를 {SHOW} 에 꽂아 두 칸 오르막)", "h", "start", px=True)
    f.at(590, 860, 4.6)
    f.board()
    a = rest(SHOW)
    f.path(box(K.BOARD_X[0] - 5, 0, K.BOARD_X[1] + 5, K.BASE_TOP), "#d6c19a", "#9a7b4f", 1.0)
    f.path(frame_at(rest(LEVEL)), "none", "#64748b", 1.0)
    frame_fig(f, a)
    pend_fig(f, a)
    axle_fig(f, P)
    axle_fig(f, apex(a))
    f.skewer_end(*K.hole(SHOW), name="")
    f.skewer_end(*K.hole(ROOF), name="")
    f.skewer_end(*K.hole(LOW), name="")
    f.label(*K.hole(LOW), 82, 20, "아래 멈춤(Q1)", "start", "s")
    f.label(*K.hole(ROOF), -108, 140, "위 멈춤(G11)", "start", "s")
    for h in (PIV_H, *PEGS):
        x, y = K.hole(h)
        f.text(x + (6.0 if h != PIV_H else -9.0), y - 1.0, h, "hn")
    ap = apex(a)
    f.label(ap[0], ap[1], -108, 160, "진자 축(틀 꼭대기)", "start", "s")
    f.label(ap[0], ap[1] - BOB_D, -108, 122, "진자: 늘 곧게 아래", "start", "s")
    tp = (ap[0], ap[1] - TIP)
    f.label(tp[0], tp[1], 75, 112, "뾰족 끝이 눈금 2", "start", "s")
    w = add(P, rot((BASE, 0), math.radians(a)))
    f.label(w[0], w[1] + 8, 82, 92, "앞바퀴", "start", "s")
    f.label(P[0] - 8, P[1] + 8, -108, 98, "뒤 바퀴(F6 에 걸림)", "start", "s")
    f.label(K.hole(SHOW)[0], K.hole(SHOW)[1], 82, 55, "받침 꼬치 = 땅 높이", "start", "s")
    f.text(0, -8, "회색 선 = 평지(Q4)일 때의 틀. 받침 한 구멍 = 밑변에서 10 mm 오르내림 = 눈금 한 칸.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 760)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)
    f.at(130, 560, 4.0)
    f.text(360, 70, f"수레 틀(두께 {T:g}, 새김 {ENG:g}, 턱 높이 {BUMP_TOP - Z1:.1f})", "t", "middle", px=True)
    f.printed(frame_plan(), 1.0)
    f.path(wheel_marks(), "#b45309", "none", 0)
    f.path(scale_shape(), "#1f2937", "none", 0)
    for q in BUMPS:
        f.path(circ(q, BUMP_R, 24), "#d97706", "#78350f", 0.9)
    for p, d in (((0, 0), K.TURN_D), ((BASE, 0), 3.2), (APEX, K.FIT_D)):
        if p == (0, 0):
            f.path(circ(p, CB_D / 2, 32), "#fde68a", "#92400e", 0.9)
        f.path(circ(p, d / 2, 32), "#ffffff", "#334155", 0.8)
    f.dimension(0, BAND - 8, BASE, BAND - 8, f"{BASE:.1f}(밑변 = 바퀴 둘레)", (0, 14))
    f.dimension(-RW - 5, 0, -RW - 5, APEX[1], f"{APEX[1]:g}", (-14, 0))
    f.dimension(BASE + RW + 4, -RW, BASE + RW + 4, RW, f"{2 * RW:g}", (20, 0))
    f.at(830, 130, 4.0)
    f.text(830, 70, f"진자(두께 {PT:g}, 속 꽉 채움)", "t", "middle", px=True)
    f.printed(pend_plan(), 1.0)
    f.path(circ((0, 0), CB_D / 2, 32), "#fde68a", "#92400e", 0.9)
    f.path(circ((0, 0), K.TURN_D / 2, 32), "#ffffff", "#334155", 0.8)
    f.dimension(24, -TIP, 24, 0, f"{TIP:g}", (14, 0))
    f.dimension(-BOB_R, -BOB_D - BOB_R - 10, BOB_R, -BOB_D - BOB_R - 10, f"{2 * BOB_R:g}", (0, 14))
    f.at(1060, 350, 4.0)
    f.text(1060, 250, f"둥근 바퀴(두께 {ROLL_T:g})", "t", "middle", px=True)
    f.printed(roll_plan(), 1.0)
    f.path(LineString([(0.0, 6.0), (0.0, RW - 0.4)]).buffer(1.0, 8), "#1f2937", "none", 0)
    f.path(circ((0, 0), 1.6, 24), "#ffffff", "#334155", 0.8)
    K.notes(f, 690, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 2개.",
                     "눈금 숫자 0 = 평지, 1과 2 = 밑변 길이에서 10 mm, 20 mm 오르내림. 뒤쪽(왼쪽) 숫자 = 오르막, 앞쪽 = 내리막."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    lv = rest(LEVEL)
    fr = lambda a: frame_at(a).difference(affinity.translate(affinity.rotate(scale_shape(), a, origin=(0, 0)), *P))     # noqa: E731
    pe = lambda a: pend_at(a)                                                                  # noqa: E731
    ring = lambda p: circ(p, K.RING_OD / 2, 24)                                                # noqa: E731
    steps = [
        dict(cap=Tx[0], text=[(0, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[fr(lv), ring(P)], sk=[PIV_H], text=[(30, 45, "고리는 둥근 턱 속")]),
        dict(cap=Tx[2], old=[fr(lv)], sk_old=[PIV_H], new=[pe(lv), ring(apex(lv))], text=[(65, 130, "진자 걸기")]),
        dict(cap=Tx[3], old=[fr(lv), pe(lv)], sk_old=[PIV_H], sk=[LEVEL, ROOF, LOW], text=[(20, 30, "눈금 0")]),
        dict(cap=Tx[4], old=[fr(rest("Q6")), pe(rest("Q6"))], sk_old=[PIV_H, ROOF, LOW], sk=["Q6"], arrows=[(82, 45, 82, 68)], text=[(20, 30, "오르막")]),
        dict(cap=Tx[5], old=[fr(rest("Q2")), pe(rest("Q2"))], sk_old=[PIV_H, ROOF, LOW], sk=["Q2"], arrows=[(82, 68, 82, 40)], text=[(20, 30, "내리막")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(세운 뒤판)", steps, per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 뒤판 정면에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    lv = rest(LEVEL)
    pr = lambda f_, m: dict(kind="print", file=f"411-{f_}.stl", solid=m)                        # noqa: E731
    sk = lambda at, m: dict(kind="skewer", len=SK, at=at, solid=m)                              # noqa: E731
    rg = lambda m: dict(kind="ring", t=2, solid=m)                                              # noqa: E731
    roll = roll_local().rotate((90.0, 0.0, 0.0)).translate((90.0, K.BASE_TOP + ROLL_T, 35.0))      # 바닥판 앞쪽에 눕혀 둠
    return dict(turn=0, view=dict(az=-12, el=14, zoom=1.15), steps=[
        dict(text=Tx[0], add=[pr("roll", roll)]),
        dict(text=Tx[1], add=[pr("frame", frame_solid(lv)), sk(PIV_H, rear_stick()), rg(rear_ring())]),
        dict(text=Tx[2], add=[pr("pendulum", pend_solid(lv)), sk("틀 꼭대기", pin_stick(lv)), rg(pin_ring(lv))]),
        dict(text=Tx[3], add=[sk(LEVEL, peg_stick(LEVEL)), sk(ROOF, peg_stick(ROOF)), sk(LOW, peg_stick(LOW))]),
        dict(text=Tx[4], add=[]),
        dict(text=Tx[5], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
