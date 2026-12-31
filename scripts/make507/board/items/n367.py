# 367 간격 눈금 평행자 — 출력만으로 만들기
# 붙박이 자 B 와 움직이는 자 A 를 길이가 같은 팔 둘로 이어 평행사변형을 만든다. A 는 돌지 않고 원호를 따라 벌어지고 오므라든다.
# B 에 붙인 굽은 호는 A 의 가까운 가장자리를 비스듬히 가로지른다. 두 자 사이가 바뀌면 호의 바깥 가장자리가 만나는 눈금이 옮겨 가 지금 간격을 읽는다.
# 평행을 지키는 것은 두 팔뿐이다(안내 벽 없음). 양 끝의 멈춤(B 의 턱, 호의 먼 쪽 다리)은 눈금 범위를 지키는 것이라 평행과 상관없다.
# 호는 자 A 위를 건너는 다리 꼴: 가까운 끝은 자 B 위, 먼 끝은 뒤판에 선 다리(외팔로는 끝을 눌러 부러지거나 뽑힘).
# 원본: src/mm507/models/m367.ts, 설계표 docs/mm507-sheets/367.md.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽(뒤판의 위), z 위(뒤판 앞면 = 0, 뒤판은 z -6~0). h = 두 자의 핀 줄 사이.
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
import checks_pinch as CP  # noqa: E402
import stroke_font as SF  # noqa: E402

NO = 367
NAME = "간격 눈금 평행자"
MODEL = "m367"

# ═════════════════ 원본 값(모델 단위) ═════════════════
M_L, M_P = 0.70, 1.16                                 # 팔(핀 사이), 한 자 위의 두 핀 사이

# ═════════════════ 크기와 자리 ═════════════════
L, P = 70.0, 140.0                                    # 팔의 핀 사이, 두 핀 사이(B 의 핀은 뒤판 구멍)
YB = 40.0                                             # 자 B 의 핀 줄
B1, B2 = (-40.0, YB), (100.0, YB)
B_X0, B_X1 = -62.0, 112.0
B_NEAR, B_FAR = 18.0, 16.0                            # 핀 줄에서 가까운 가장자리, 먼 가장자리
A_NEAR, A_FAR = 14.0, 16.4                            # A: 가까운 가장자리(눈금), 먼 가장자리
A_HALF = 84.0
G0 = B_FAR + A_NEAR                                   # 간격 g = h - G0
GAP_MARKS = tuple(range(10, 31, 2))                   # 새기는 눈금(간격 mm)
G_LO, G_HI = 9.0, 31.0                                # 멈춤이 닿는 간격(눈금보다 1 mm 밖)
H_MIN, H_MAX = G0 + G_LO, G0 + G_HI
RT = 10.0                                             # 자 두께
AW, AT = 15.0, 5.0                                    # 팔 폭, 두께
Z_ARM0, Z_ARM1 = RT, RT + AT
Z_RING1 = Z_ARM1 + 2.0
SINK = 2.0                                            # A 의 핀 꼬치가 박히는 막힌 구멍 바닥
SK_B, SK_A, SK_H, SK_C = 25, 15, 15, 25               # B 핀, A 핀, 붙드는 것, 호
Z_B = (-K.BOARD_T, -K.BOARD_T + SK_B)
Z_A = (SINK, SINK + SK_A)
Z_H = (-K.BOARD_T, -K.BOARD_T + SK_H)
Z_C = (-K.BOARD_T, -K.BOARD_T + SK_C)
B_HOLDS = ("F2", "M2", "T2", "F4", "I4", "L4", "R4", "T4")   # 자 B 만 붙드는 꼬치(윗면 아래)
ROOT_HOLES = ("N2", "P2", "N3", "P3", "N4", "P4")                 # 호의 가까운 끝과 자 B 를 함께 꿰는 꼬치
FOOT_HOLES = ("I12", "J12", "L12", "I13", "J13", "L13")             # 호의 먼 쪽 다리를 뒤판에 붙드는 꼬치
ARC_HOLES = ROOT_HOLES + FOOT_HOLES

# 호: 바깥 가장자리가 원(가운데 C, 반지름 RO)
CA = (-36.0, YB - 31.0)
RO, ARC_W = 89.6, 13.0
Z_C0, Z_C1 = RT + 0.4, RT + 7.4                       # 호의 밑면은 A 윗면에서 0.4 위
ARC_TOP_Y = YB + 47.0                                 # 굽은 부분의 끝(가운데 줄). 그 너머는 곧게 먼 쪽 다리로
STOP_Y = YB + H_MAX + A_FAR                           # 먼 쪽 다리의 가까운 면(자 A 가 닿음)
FOOT_X0, FOOT_X1, FOOT_Y1 = -26.0, 15.0, 146.0
POST_X = -3.0
TAB_X0, TAB_X1 = 24.0, 57.0
TAB_Y0, TAB_Y1 = YB - 18.0, YB + B_FAR

KX, KY = 52.0, 26.0                                   # 손잡이(자 A 의 제 좌표): 먼 쪽으로 내민 귀 위(팔·호에서 손가락이 끼지 않는 자리)
TAB_EAR = 9.0                                         # 손잡이 귀의 반 폭
CHAMFER = 6.0                                         # 호 바깥 가장자리의 비스듬히 깎은 폭(만나는 곳이 잘 보이게, 45도)
KNOB_R, KNOB_TOP = 7.0, 52.0
GAUGE = (30.0, 20.0, 10.0)                            # 간격 확인 토막

RINGS = {2: 4}
BUY = []
SKEWERS = [dict(len=SK_B, count=2, use="자 B 의 핀(팔이 도는 축)", at=["G3", "U3"]),
           dict(len=SK_C, count=len(ARC_HOLES), use="굽은 호의 두 끝 붙들기", at=list(ARC_HOLES)),
           dict(len=SK_A, count=len(B_HOLDS) + 2, use="자 B 붙들기 8개, 자 A 의 핀 2개", at=list(B_HOLDS))]


# ═════════════════ 자세 ═════════════════
def theta(h):
    return math.asin(h / L)


def a_center(h):
    """A 의 제 좌표 원점(두 핀의 가운데)"""
    return ((B1[0] + B2[0]) / 2 - L * math.cos(theta(h)), YB + h)


def a_pins(h):
    c = a_center(h)
    return [(c[0] - P / 2, c[1]), (c[0] + P / 2, c[1])]


def arm_deg(h):
    return 180.0 - math.degrees(theta(h))


def arc_x(y):
    """호의 바깥 가장자리가 높이 y 를 지나는 x"""
    return CA[0] + math.sqrt(RO ** 2 - (y - CA[1]) ** 2)


def mark_x(g):
    """간격 g 의 눈금 자리(A 의 제 좌표 x): 호 바깥 가장자리가 A 의 가까운 가장자리를 지나는 곳"""
    h = G0 + g
    return arc_x(YB + h - A_NEAR) - a_center(h)[0]


def read_gap(h):
    """h 자세에서 호가 A 가장자리를 지나는 곳을 눈금에서 거꾸로 읽은 간격"""
    s = arc_x(YB + h - A_NEAR) - a_center(h)[0]
    gs = np.linspace(8.0, 32.0, 481)
    xs = np.array([mark_x(float(g)) for g in gs])
    return float(np.interp(-s, -xs, gs))


# ═════════════════ 평면 윤곽 ═════════════════
def rr(x0, y0, x1, y1, r=2.0):
    return box(x0, y0, x1, y1).buffer(-r).buffer(r, 16)


def bump_plan():
    """자 B 먼 가장자리의 턱: 간격 9 mm 에서 A 가 닿음"""
    return rr(-6.0, YB + B_FAR - 3.0, 6.0, YB + B_FAR + G_LO, 2.0)


def b_plan():
    return unary_union([rr(B_X0, YB - B_NEAR, B_X1, YB + B_FAR), bump_plan()])


def a_local():
    return unary_union([rr(-A_HALF, -A_NEAR, A_HALF, A_FAR), rr(KX - TAB_EAR, 0.0, KX + TAB_EAR, KY + TAB_EAR)])


def a_plan(h):
    return affinity.translate(a_local(), *a_center(h))


def arm_local_plan():
    """B 핀이 원점, +x 쪽 끝이 A 핀"""
    return LineString([(0.0, 0.0), (L, 0.0)]).buffer(AW / 2, 32)


def arm_plan(k, h):
    return affinity.translate(affinity.rotate(arm_local_plan(), arm_deg(h), origin=(0, 0)), *(B1, B2)[k])


def arc_line():
    """호의 가운데 줄: 가까운 끝에서 굽은 부분"""
    rm = RO - ARC_W / 2
    a0 = math.asin((YB - 4.0 - CA[1]) / rm)
    a1 = math.asin((ARC_TOP_Y - CA[1]) / rm)
    return [(CA[0] + rm * math.cos(a), CA[1] + rm * math.sin(a)) for a in np.linspace(a0, a1, 80)]


def bridge_line():
    """굽은 부분 끝에서 먼 쪽 다리까지"""
    return [*arc_line(), (POST_X, ARC_TOP_Y + 12.0), (POST_X, STOP_Y + 8.0)]


def arc_band():
    return LineString(arc_line()).buffer(ARC_W / 2, 32)


def tab_plan():
    return rr(TAB_X0, TAB_Y0, TAB_X1, TAB_Y1, 3.0)


def foot_plan():
    return rr(FOOT_X0, STOP_Y, FOOT_X1, FOOT_Y1, 3.0)


def arc_plan():
    return unary_union([LineString(bridge_line()).buffer(ARC_W / 2, 32), tab_plan(), foot_plan()])


def ticks_local():
    """눈금 홈(A 의 제 좌표). 10 mm 마다 긴 홈"""
    out = []
    for g in GAP_MARKS:
        x = mark_x(float(g))
        out.append(box(x - 0.45, -A_NEAR - 1.0, x + 0.45, -A_NEAR + (6.0 if g % 10 == 0 else 3.5)))
    return unary_union(out)


def numbers_local():
    """긴 눈금 위의 점: 하나면 10, 둘이면 20, 셋이면 30"""
    return unary_union([Point(mark_x(float(g)) + (i - (g // 10 - 1) / 2) * 4.6, -A_NEAR + 10.0).buffer(1.25, 24) for g in (10, 20, 30) for i in range(g // 10)])


def let_a():
    return SF.text_shape("A", 9.0, -12.0, 2.0, anchor="middle", stroke=1.8)


def let_b():
    return SF.text_shape("B", 9.0, -18.0, YB - 8.0, anchor="middle", stroke=1.8)


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 48).translate((x, y, z0))


@lru_cache(None)
def a_local_solid():
    m = K.prism(a_local(), 0.0, RT)
    m = m - K.prism(unary_union([K.fit_hole(-P / 2, 0.0), K.fit_hole(P / 2, 0.0)]), SINK, RT + 1.0)
    m = m - K.prism(unary_union([ticks_local(), numbers_local(), let_a()]), RT - 0.8, RT + 1.0)
    prof = [(0.0, RT - 0.5), (KNOB_R + 1.5, RT - 0.5), (KNOB_R + 1.5, RT), (KNOB_R, RT + 1.5), (KNOB_R, KNOB_TOP - 1.0), (KNOB_R - 1.0, KNOB_TOP), (0.0, KNOB_TOP)]
    return m + K.CM.cross_section(Polygon(prof)).revolve(64).translate((KX, KY, 0.0))


def a_solid(h):
    c = a_center(h)
    return a_local_solid().translate((c[0], c[1], 0.0))


@lru_cache(None)
def b_solid():
    m = K.prism(b_plan(), 0.0, RT)
    holes = [B1, B2, *(K.hole(h) for h in (*B_HOLDS, *ROOT_HOLES))]
    m = m - K.prism(unary_union([K.fit_hole(*p) for p in holes]), -1.0, RT + 1.0)
    return m - K.prism(let_b(), RT - 0.8, RT + 1.0)


@lru_cache(None)
def arc_solid():
    holes = unary_union([K.fit_hole(*K.hole(h)) for h in ARC_HOLES])
    band = K.prism(LineString(bridge_line()).buffer(ARC_W / 2, 32), Z_C0, Z_C1) - chamfer_cut()      # 깎는 것은 호 띠만(밑동과 다리는 온전히)
    m = band + K.prism(tab_plan(), RT, Z_C1) + K.prism(foot_plan(), 0.0, Z_C1)
    return m - K.prism(holes, -1.0, Z_C1 + 1.0)


def chamfer_cut():
    """호 바깥 가장자리를 45도로 깎는 고리 조각: 밑면에서는 0, 윗면에서는 CHAMFER 만큼"""
    H = Z_C1 - Z_C0
    k = CHAMFER / H
    prof = [(RO - 0.001, Z_C0), (RO + 3.0, Z_C0), (RO + 3.0, Z_C1 + 1.0), (RO - 0.001 - k * (H + 1.0), Z_C1 + 1.0)]
    a0 = math.degrees(math.asin((YB + 2.0 - CA[1]) / RO))
    a1 = math.degrees(math.asin((ARC_TOP_Y + 4.0 - CA[1]) / RO))
    ring = K.CM.cross_section(Polygon(prof)).revolve(720, a1 - a0)
    return ring.rotate((0.0, 0.0, a0)).translate((CA[0], CA[1], 0.0))


@lru_cache(None)
def arm_local():
    m = K.prism(arm_local_plan(), 0.0, AT)
    return m - K.prism(unary_union([K.turn_hole(0.0, 0.0), K.turn_hole(L, 0.0)]), -1.0, AT + 1.0)


def arm_solid(k, h):
    return arm_local().rotate((0.0, 0.0, arm_deg(h))).translate((*(B1, B2)[k], Z_ARM0))


@lru_cache(None)
def gauge_solid():
    a, b, c = GAUGE
    m = K.prism(rr(-a / 2, -b / 2, a / 2, b / 2, 1.0), 0.0, c)
    return m


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def stick(p, z0, z1):
    return cyl(K.SKEWER_D, z0, z1, *p)


def ring_at(p):
    g = Point(*p).buffer(K.RING_OD / 2, 64).difference(Point(*p).buffer(K.RING_D / 2, 64))
    return K.prism(g, Z_ARM1, Z_RING1)


def fixed_sticks():
    return {**{f"꼬치 {h}": stick(K.hole(h), *Z_H) for h in B_HOLDS}, **{f"꼬치 {h}": stick(K.hole(h), *Z_C) for h in ARC_HOLES},
            "B 핀 1": stick(B1, *Z_B), "B 핀 2": stick(B2, *Z_B)}


def statics():
    return {"뒤판": board_solid(), "자 B": b_solid(), "호": arc_solid(), **fixed_sticks(), "B 고리 1": ring_at(B1), "B 고리 2": ring_at(B2)}


def movers(h):
    pa = a_pins(h)
    return {"자 A": a_solid(h), "팔 1": arm_solid(0, h), "팔 2": arm_solid(1, h),
            "A 핀 1": stick(pa[0], *Z_A), "A 핀 2": stick(pa[1], *Z_A), "A 고리 1": ring_at(pa[0]), "A 고리 2": ring_at(pa[1])}


# ═════════════════ 셈: 평행·손 힘 ═════════════════
def tilt_of_a(h, r1, r2):
    """팔의 핀 사이가 r1, r2 일 때 A 의 핀 줄이 B 의 핀 줄과 이루는 각(도)"""
    t = theta(h)
    a1 = np.array([B1[0] - r1 * math.cos(t), B1[1] + r1 * math.sin(t)])
    d = np.array(B2) - a1
    n = float(np.linalg.norm(d))
    u = d / n
    x = (P ** 2 - r2 ** 2 + n ** 2) / (2 * n)
    y = math.sqrt(max(P ** 2 - x ** 2, 0.0))
    cand = [a1 + x * u + s * y * np.array([-u[1], u[0]]) for s in (1, -1)]
    a2 = min(cand, key=lambda q: float(np.linalg.norm(q - a1 - (P, 0.0))))
    v = a2 - a1
    return math.degrees(math.atan2(v[1], v[0]))


def wobble():
    """(가장 큰 각 도, 그때의 h): 도는 구멍의 헐거움만큼 두 팔의 핀 사이가 서로 반대로 달라질 때"""
    c = K.TURN_D - K.SKEWER_D
    return max((max(abs(tilt_of_a(float(h), L + s * c, L - s * c)) for s in (1, -1)), float(h)) for h in np.linspace(H_MIN, H_MAX, 36))


def push_model(h, mu, sense, dev, load=1.0, mass=0.060):
    """손잡이를 B 쪽(sense -1)으로 밀거나 먼 쪽(+1)으로 당김, dev 도 비스듬히. 팔은 팔 방향의 힘만 버팀. (손 힘 N, 잠기기 시작하는 마찰)"""
    t = theta(h)
    mv = sense * np.array([math.sin(t), math.cos(t)])
    u = np.array([-math.cos(t), math.sin(t)])
    d = np.array([math.sin(math.radians(dev)), sense * math.cos(math.radians(dev))])
    hand = np.array([KX + P / 2, KY])                                   # A1 에서 본 손잡이
    cross = lambda a, b: a[0] * b[1] - a[1] * b[0]                      # noqa: E731
    n2 = -cross(hand, d) / cross(np.array([P, 0.0]), u)
    n1 = -float(d @ u) - n2
    along = float(d @ mv)
    drag = K.SKEWER_D * (abs(n1) + abs(n2)) / L                          # 팔마다 두 핀에서 도는 마찰
    free = along - mu * drag
    need = (load + mu * mass * 9.81) / free if free > 0 else float("inf")
    return need, along / drag


HS = tuple(float(v) for v in np.linspace(H_MIN, H_MAX, 8))
DEVS = (-15.0, 0.0, 15.0)


def hand_table():
    out = {}
    for mu in (0.2, 0.3, 0.5):
        out[mu] = {f"{'당길' if s > 0 else '밀'} 때 {abs(d):g}도 {'왼쪽' if d < 0 else '오른쪽' if d > 0 else '곧게'}": min(999.0, max(push_model(h, mu, s, d)[0] for h in HS)) for s in (-1, 1) for d in DEVS}
    return {"자 A": out}


def lock_table():
    return {"자 A": {f"사이 {g:g} mm {'당길' if s > 0 else '밀'} 때 {d:g}도": min(2.0, push_model(G0 + g, 0.5, s, d)[1]) for g in (G_LO, 20.0, G_HI) for s in (-1, 1) for d in DEVS}}


# ═════════════════ 끼임 ═════════════════
LG = {0: "c1", 1: "c2"}
PIN_R = 11.0
PINNED = []                                           # (몸 가, 가의 핀(제 좌표), 몸 나, 나의 핀)
for _k in (0, 1):
    PINNED += [("자 A", ((-1) ** (_k + 1) * P / 2, 0.0), f"팔 {_k + 1}", (L, 0.0)), ("자 B", (B1, B2)[_k], f"팔 {_k + 1}", (0.0, 0.0))]


def pinch_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                      # noqa: E731
    disc = lambda p, d: fat(Point(*p).buffer(d / 2, 24))                         # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "자 B": ("fix", fat(b_plan()), RT), "호": ("fix", fat(arc_plan()), Z_C1),
           "자 A": ("a", fat(a_local()), RT), "손잡이": ("a", disc((KX, KY), 2 * KNOB_R), KNOB_TOP),
           "팔 1": ("c1", fat(arm_local_plan()), Z_ARM1), "팔 2": ("c2", fat(arm_local_plan()), Z_ARM1)}
    for h in B_HOLDS:
        out[f"꼬치 {h}"] = ("fix", disc(K.hole(h), K.SKEWER_D), Z_H[1])
    for h in ARC_HOLES:
        out[f"꼬치 {h}"] = ("fix", disc(K.hole(h), K.SKEWER_D), Z_C[1])
    out["B 핀 1"] = ("fix", disc(B1, K.RING_OD), Z_B[1])
    out["B 핀 2"] = ("fix", disc(B2, K.RING_OD), Z_B[1])
    out["A 핀 1"] = ("a", disc((-P / 2, 0.0), K.RING_OD), Z_RING1)
    out["A 핀 2"] = ("a", disc((P / 2, 0.0), K.RING_OD), Z_RING1)
    return out


def slide_path():
    def fn(h, e):
        return {"a": (0.0, a_center(h)), "c1": (arm_deg(h), B1), "c2": (arm_deg(h), B2)}
    return X.Path("자 A 를 가까이 멀리", fn, H_MIN, H_MAX, "swing", hand=[("a", (KX, KY))], same="팔 길이와 핀 자리는 꼬치 사이라 윤곽 오차에 안 바뀜")


def pinch_plays():
    ends = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    return {"a": ends(0.4), "c1": ends(0.2), "c2": ends(0.2)}


class PinShape(CP.Shape):
    def __init__(self, g, pin):
        self.pin, self.full = pin, g.simplify(0.01)
        super().__init__(g.difference(Point(*pin).buffer(PIN_R, 48)))

    def rim(self, h, squeeze):
        if (h, squeeze) not in self._rim:
            self._rim[h, squeeze] = CP.rim(self.full, h, squeeze)
        return self._rim[h, squeeze]

    def fits(self, h, finger):
        k = "fit", h, finger
        if k not in self._rim:
            P_, N = self.rim(h, finger[1])
            far = np.hypot(*(P_ - np.array(self.pin)).T) >= PIN_R
            self._rim[k] = far & (self.dist(P_ + finger[0] / 2 * N) >= finger[0] / 2 - 0.3)
        return self._rim[k]


def pinch_skip():
    out = {}
    for k in (1, 2):
        out[frozenset((f"팔 {k}", f"A 핀 {k}"))] = "제 축에 끼운 꼬치와 고리"
        out[frozenset((f"팔 {k}", f"B 핀 {k}"))] = "제 축에 끼운 꼬치와 고리"
    out.update({frozenset((a, b)): "핀으로 이어진 짝: 따로 셈" for a, _, b, _ in PINNED})
    return out


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(min(max(t, H_MIN), H_MAX)).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [slide_path()], plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids))


@lru_cache(None)
def pin_pinch(i):
    a, pa, b, pb = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        return {a: all_[a], b: all_[b]}
    groups = {bodies(0.0)[a][0], bodies(0.0)[b][0]}
    plays = {g: v for g, v in pinch_plays().items() if g in groups}
    Q = X.Pinch(bodies, [slide_path()], plays=plays, rules=True, confirm=X.no_finger(pinch_solids))
    for e in Q.errors:
        for nm, pin in ((a, pa), (b, pb)):
            Q._S[nm, e] = PinShape(Q.body(e)[nm][1], pin)
    return Q


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"25 mm {2 + len(ARC_HOLES)}개, 15 mm {len(B_HOLDS) + 2}개"
GUIDE = dict(
    principle="두 팔의 길이가 같고, 팔 끝을 거는 핀 사이가 자 A 와 자 B 에서 똑같아요. 그래서 네 핀을 이으면 늘 마주 보는 변이 같은 평행사변형이 되고, 자 A 는 붙박이 자 B 와 늘 평행해요. "
              "자 B 에서 시작해 자 A 위를 건너가는 굽은 호는 자 A 의 가장자리를 비스듬히 가로질러요. 두 자 사이가 벌어지면 만나는 자리가 눈금 위를 옮겨 가서, 그 자리의 눈금이 곧 두 자 사이예요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 뒤판은 바닥판에서 빼서 구멍 면이 위를 보게 책상에 눕혀요.",
        f"자 B(턱이 있는 자)를 올려 구멍을 맞춰요. 25 mm 꼬치 2개를 G3, U3 구멍에, 15 mm 꼬치 8개를 {', '.join(B_HOLDS)} 구멍에 꽂아 끝까지 눌러요.",
        f"자 A(손잡이와 눈금이 있는 자)의 두 구멍에 15 mm 꼬치 2개를 바닥까지 꽂아, 눈금이 자 B 쪽에 오게 자 B 너머에 놓아요.",
        "팔 두 개를 자 A 의 꼬치와 자 B 의 꼬치에 걸어요. 2 mm 멈춤 고리 4개를 네 꼬치 끝에 팔이 잘 돌 만큼만 눌러요.",
        f"굽은 호를 자 A 위로 건너 얹어요. 한 끝은 자 B 위에, 다리는 자 A 너머의 뒤판에 놓여요. 25 mm 꼬치 6개를 {', '.join(ROOT_HOLES)} 구멍에, 25 mm 꼬치 6개를 {', '.join(FOOT_HOLES)} 구멍에 꽂아 끝까지 눌러요.",
        "손잡이(자 A 에서 먼 쪽으로 내민 귀 위)로 자 A 를 턱에 닿을 때까지 당겼다가 천천히 밀어요. 호의 바깥(오른쪽 볼록한 쪽) 가장자리가 자 A 가장자리를 지나는 곳의 눈금을 10, 20, 30 에 맞춰 봐요. 두 팔이 같이 눕고 서는 것도 봐요.",
        "간격 토막을 두 자 사이에 넣어 봐요. 눈금이 10, 20, 30 일 때 토막의 그 길이가 두 자의 왼쪽과 오른쪽에 모두 꼭 맞는지 확인해요. 토막은 빼고 자 A 를 움직여요.",
    ],
    ask=["두 자 사이가 2 mm 늘 때 눈금 위의 만나는 자리는 몇 mm 옮겨 갈까요? 왜 호를 비스듬히 두었을까요?",
         "두 팔 가운데 하나만 조금 더 길다면 자 A 는 어떻게 될까요? 눈금은 왼쪽 끝과 오른쪽 끝에서 같은 간격을 알려 줄까요?"],
    simplify=[
        "원본 그림의 크기(팔의 핀 사이 70 mm)를 따랐고, 두 팔 사이는 140 mm 로 더 벌렸어요. 호가 팔과 부딪치지 않고 같은 높이에서 지나가게 하려고요.",
        "눈금은 원본 그림에서 읽을 수 없어 호의 반지름과 팔 길이로 자리를 셈해 2 mm 마다 새겼어요. 긴 눈금 위의 점 하나는 10, 둘은 20, 셋은 30 이에요. 상아 띠 대신 자 A 에 홈을 새겼어요.",
        "원본의 호는 끝이 떠 있지만, 여기서는 먼 쪽 다리를 더해 호가 부러지거나 뽑히지 않게 했어요. 원본에 없는 멈춤 둘도 있어요. 자 B 의 작은 턱은 사이 9 mm 에서, 호의 다리는 31 mm 에서 자 A 를 막아요. 둘 다 평행을 지키는 것이 아니에요. 평행은 두 팔이 지켜요.",
        "종이에 선을 긋는 대신 간격 토막으로 읽은 값이 맞는지 확인해요. 자 B 는 손으로 누르는 대신 꼬치로 뒤판에 붙들어요.",
    ],
    note="자 A, 자 B, 팔, 간격 토막은 눕힌 채 글자가 위로 가게 뽑아요. 굽은 호는 뒤집어 평평한 윗면이 바닥에 닿게 뽑아요. 팔 두 개는 꼭 같은 파일로 같이 뽑아요(길이가 같아야 해요). 호가 자 A 에 스치면 호 밑을 사포로 살짝 다듬어요.",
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
    dict(file="367-ruler-a.stl", label="자 A(눈금·손잡이 한 몸)", count=1, make=lambda: flat_print(a_local_solid()), pose="눕힌 채 손잡이를 위로 뽑아요"),
    dict(file="367-ruler-b.stl", label="자 B(붙박이, 턱 한 몸)", count=1, make=lambda: flat_print(b_solid()), pose="눕힌 채 글자가 위로 가게 뽑아요"),
    dict(file="367-arm.stl", label="팔(길이가 같은 둘)", count=2, make=lambda: flat_print(arm_local()), pose="눕힌 채 둘을 한 판에 같이 뽑아요"),
    dict(file="367-arc.stl", label="굽은 호(두 끝 다리 한 몸)", count=1, make=lambda: flat_print(arc_solid().rotate((180.0, 0.0, 0.0))), pose="뒤집어 평평한 면이 바닥에 닿게 뽑아요"),
    dict(file="367-gauge.stl", label="간격 토막(10, 20, 30)", count=1, make=lambda: flat_print(gauge_solid()), pose="눕힌 채 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    hole_names = ["G3", "U3", *B_HOLDS, *ARC_HOLES]
    on = all(K.name_of(*K.hole(h)) == h for h in hole_names) and K.hole("G3") == B1 and K.hole("U3") == B2
    b_in = min(b_plan().exterior.distance(Point(*p)) for p in (B1, B2, *(K.hole(h) for h in (*B_HOLDS, *ROOT_HOLES)))) - K.FIT_D / 2
    c_in = min(min(tab_plan().exterior.distance(Point(*K.hole(h))) for h in ROOT_HOLES), min(foot_plan().exterior.distance(Point(*K.hole(h))) for h in FOOT_HOLES)) - K.FIT_D / 2
    allb = [g.bounds for h in (H_MIN, H_MAX) for g in (a_plan(h), arm_plan(0, h), arm_plan(1, h))] + [b_plan().bounds, arc_plan().bounds]
    ext = (min(q[0] for q in allb), min(q[1] for q in allb), max(q[2] for q in allb), max(q[3] for q in allb))
    inside = ext[0] >= K.BOARD_X[0] and ext[1] >= K.BOARD_Y[0] and ext[2] <= K.BOARD_X[1] and ext[3] <= K.BOARD_Y[1]
    rows.add("자리: 꼬치가 뒤판 구멍 위, 구멍 둘레 살, 움직이는 것 모두 뒤판 안", on and min(b_in, c_in) >= K.MIN_WALL and inside,
             f"구멍 {', '.join(hole_names)}. 둘레 살 자 B {b_in:.1f}, 호 {c_in:.1f} mm. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm")
    worst_len, worst_tilt = 0.0, 0.0
    for h in np.linspace(H_MIN, H_MAX, 36):
        pa = a_pins(float(h))
        worst_len = max(worst_len, abs(math.dist(pa[0], B1) - L), abs(math.dist(pa[1], B2) - L), abs(math.dist(*pa) - math.dist(B1, B2)))
        worst_tilt = max(worst_tilt, abs(tilt_of_a(float(h), L, L)))
    rows.add("요점 첫째: 팔만으로 평행사변형이라 벽 없이도 자 A 는 늘 자 B 와 평행", worst_len < 1e-9 and worst_tilt < 1e-6 and math.isclose(math.dist(B1, B2), P),
             f"팔 {L:g} mm 둘, 핀 사이 A 와 B 모두 {P:g} mm. 36자세에서 길이 어긋남 {worst_len:.2g} mm, A 의 기욺 {worst_tilt:.2g}도")
    xs = [mark_x(float(g)) for g in GAP_MARKS]
    read = max(abs(read_gap(G0 + g) - g) for g in np.linspace(10.0, 30.0, 41))
    edge = max(abs(arc_band().exterior.distance(Point(arc_x(YB + G0 + g - A_NEAR), YB + G0 + g - A_NEAR))) for g in (10.0, 20.0, 30.0))
    dif = [xs[i] - xs[i + 1] for i in range(len(xs) - 1)]
    rows.add("요점 둘째: 호의 바깥 가장자리가 자 A 가장자리를 지나는 눈금이 곧 두 자 사이", read < 0.1 and min(dif) >= 3.0 and edge < 0.05,
             f"간격 10에서 30 mm 사이 41자세에서 읽은 값의 어긋남 {read:.3f} mm. 만나는 자리는 {xs[0] - xs[-1]:.1f} mm 옮겨 가고(간격의 {(xs[0] - xs[-1]) / 20:.1f}배), 2 mm 눈금 사이 {min(dif):.1f}에서 {max(dif):.1f} mm. 호 윤곽과 셈한 바깥 가장자리 틈 {edge:.3f} mm")
    w, wh = wobble()
    moved = P * math.tan(math.radians(w))
    rows.add("핀 구멍의 헐거움만으로 자 A 가 돌 수 있는 각이 1도 아래(벽 없이, 이 번호에서 정한 한도)", w <= 1.0,
             f"두 팔의 핀 사이가 서로 반대로 {2 * (K.TURN_D - K.SKEWER_D):.1f} mm 달라지는 가장 나쁜 때 {w:.2f}도(두 자 사이 {wh - G0:.0f} mm), 핀 사이 {P:g} mm 에서 {moved:.2f} mm, 168 mm 자 끝 사이 {2 * A_HALF * math.tan(math.radians(w)):.2f} mm")
    gap_arc = min(arm_plan(k, float(h)).distance(arc_plan()) for k in (0, 1) for h in np.linspace(H_MIN, H_MAX, 45))
    knob = min(Point(a_center(float(h))[0] + KX, a_center(float(h))[1] + KY).distance(q) - KNOB_R for h in np.linspace(H_MIN, H_MAX, 45) for q in (arc_plan(), arm_plan(0, float(h)), arm_plan(1, float(h))))
    num = unary_union([ticks_local(), numbers_local()]).bounds
    rows.add("호와 팔, 손잡이가 서로 안 닿고 눈금이 팔에 안 가림", gap_arc >= 1.5 and knob >= 8.0 and num[2] < A_HALF - 2,
             f"팔과 호 가장 가까울 때 {gap_arc:.1f} mm, 손잡이와 호, 팔 {knob:.1f} mm, 눈금은 자 A 가운데에서 {num[0]:.0f}에서 {num[2]:.0f} mm")
    v, who, n = X.overlap(statics(), movers, [round(float(q), 3) for q in np.linspace(H_MIN, H_MAX, 25)])
    rows.add("입체 겹침 0(자 A·자 B·팔·호·꼬치·고리, 두 멈춤 사이)", v <= X.TOL_V, f"{n}자세 겹침 최대 {v:.4f} 세제곱 mm{(' (' + who + ')') if v > 1e-6 else ''}")
    near = float((a_solid(H_MIN - 0.5) ^ b_solid()).volume())
    far = float((a_solid(H_MAX + 0.8) ^ arc_solid()).volume())
    free = max(float((a_solid(float(h)) ^ (b_solid() + arc_solid())).volume()) for h in (H_MIN, H_MAX))
    rows.add("멈춤: 가까이는 자 B 의 턱, 멀리는 호의 다리에 자 A 가 닿음", near > 1.0 and far > 1.0 and free <= X.TOL_V,
             f"0.5 mm 더 당기면 턱에 {near:.0f}, 0.8 mm 더 밀면 다리에 {far:.0f} 세제곱 mm 막힘. 멈춤 자세의 간격 {G_LO:g}와 {G_HI:g} mm")
    rows.add("스치는 짝의 틈: 호 밑과 자 A 윗면, 꼬치와 팔", Z_C0 - RT >= 0.3 and (K.TURN_D - K.SKEWER_D) / 2 >= 0.2 - 1e-9,
             f"호 밑면과 자 A 윗면 {Z_C0 - RT:g}, 도는 구멍 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm")
    pj = [f"pin_pinch({i}).run(0, 1)" for i in range(len(PINNED))]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *pj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 뒤판, 두 자, 손잡이, 팔, 호, 꼬치")
    rows.pinch(pin_pinch(0).merge([J[j] for j in pj]), f"손가락 끼임, 핀으로 이어진 네 짝(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    fg = (99.0, "")
    for h in np.linspace(H_MIN, H_MAX, 11):
        h = float(h)
        others = {**{n_: s for n_, s in movers(h).items() if n_ != "자 A"}, "자 B": b_solid(), "호": arc_solid()}
        c = a_center(h)
        fg = min(fg, X.finger_gap((c[0] + KX, c[1] + KY), KNOB_R, KNOB_TOP, others))
    rows.add(f"손잡이: 쥔 손가락(지름 16, 앞 끝에서 15 mm)이 다른 것과 {X.FING_NEED:.1f} mm 이상, 앞 끝 60 mm 이내", fg[0] >= X.FING_NEED and KNOB_TOP <= 60.0,
             f"가장 가까운 것 {fg[1] or '없음'} {fg[0]:.1f} mm, 손잡이 끝 높이 {KNOB_TOP:g} mm")
    rows.add(*X.hand_row(hand_table(), "손 힘(핀 마찰, 자 A 밑의 마찰, 1 뉴턴 짐)"))
    rows.add(*X.lock_row(lock_table()))
    sk_w = math.pi * K.SKEWER_D ** 3 / 32
    zm = (Z_ARM0 + Z_ARM1) / 2
    z_pin_a = X.HOLD * (zm - RT) / sk_w
    z_pin_b = X.HOLD * (zm - RT) / sk_w
    z_arm = X.HOLD * (G0 + G_HI - 2 * A_NEAR) / 4 / (AW * AT ** 2 / 6)
    z_hole = X.HOLD / ((AW - K.TURN_D) * AT)
    z_knob = X.HOLD * (KNOB_TOP - RT) / (math.pi * (2 * KNOB_R) ** 3 / 32)
    free_len = float(LineString([p for p in bridge_line() if TAB_Y1 <= p[1] <= STOP_Y] + [(POST_X, STOP_Y)]).length)
    z_arc_up = X.HOLD * free_len / 4 / (ARC_W * (Z_C1 - Z_C0) ** 2 / 6)
    z_arc_side = X.HOLD * free_len / 4 / ((Z_C1 - Z_C0) * ARC_W ** 2 / 6)
    z_foot = X.HOLD * RT / ((FOOT_X1 - FOOT_X0) * (FOOT_Y1 - STOP_Y) ** 2 / 6)
    z_bump = X.HOLD * G_LO / (RT * 12.0 ** 2 / 6)
    rows.stress([("팔 핀 꼬치(A)", z_pin_a, X.LIM_SK), ("팔 핀 꼬치(B)", z_pin_b, X.LIM_SK), ("팔의 뜬 곳 눌림", z_arm, X.LIM_P), ("팔 구멍 둘레 당김", z_hole, X.LIM_P),
                 ("손잡이 뿌리(앞 끝에서 밂)", z_knob, X.LIM_X), ("호 가운데를 위아래로", z_arc_up, X.LIM_P), ("호 가운데를 옆으로", z_arc_side, X.LIM_P), ("호 다리 뿌리(자 A 가 밂)", z_foot, X.LIM_X), ("B 의 턱 뿌리", z_bump, X.LIM_P)],
                note=f"호가 두 받침 사이에 뜬 길이 {free_len:.0f} mm(두 끝을 받친 막대로 셈)")
    pins_b = [(*p, zm) for p in (B1, B2)]
    stop_pts = [(0.0, YB + B_FAR + G_LO, RT / 2), (B_X0 + 2.0, YB + B_FAR, RT), (B_X1 - 2.0, YB + B_FAR, RT), (B_X0 + 2.0, YB - B_NEAR, RT), (B_X1 - 2.0, YB - B_NEAR, RT)]
    pull_b = X.anchor_pull(b_plan(), [B1, B2, *(K.hole(h) for h in (*B_HOLDS, *ROOT_HOLES))], {"팔 핀": pins_b, "자 B 의 턱과 모서리": stop_pts})
    br = LineString(bridge_line())
    mids = [br.interpolate(float(u), normalized=True) for u in np.linspace(0.15, 0.85, 15)]
    pull_c = X.anchor_pull(unary_union([tab_plan(), foot_plan()]), [K.hole(h) for h in ARC_HOLES], {"호의 뜬 곳": [(q.x, q.y, Z_C1) for q in mids], "다리의 면(자 A 가 밂)": [(POST_X, STOP_Y, RT)]})
    rows.pegs(pull_b, 2 + len(B_HOLDS) + len(ROOT_HOLES))
    rows.pegs(pull_c, len(ARC_HOLES))
    up = (0.0, 0.0, 1.0)
    h = G0 + 20.0
    mv_ = movers(h)
    built = [board_solid()]
    fs = fixed_sticks()
    path = X.assembly(built, [("자 B", b_solid(), up, 20.0)])
    built.append(b_solid())
    first = [(n_, fs[n_], up, 30.0) for n_ in ("B 핀 1", "B 핀 2", *[f"꼬치 {q}" for q in B_HOLDS])]
    path += X.assembly(built, first)
    built += [q[1] for q in first]
    second = [("자 A 와 그 꼬치", mv_["자 A"] + mv_["A 핀 1"] + mv_["A 핀 2"], up, 30.0),
              ("팔 1", mv_["팔 1"], up, 20.0), ("팔 2", mv_["팔 2"], up, 20.0), ("A 고리 1", mv_["A 고리 1"], up, 15.0), ("A 고리 2", mv_["A 고리 2"], up, 15.0),
              ("B 고리 1", ring_at(B1), up, 15.0), ("B 고리 2", ring_at(B2), up, 15.0), ("호", arc_solid(), up, 20.0),
              *[(f"꼬치 {q}", fs[f"꼬치 {q}"], up, 30.0) for q in ARC_HOLES]]
    path += X.assembly(built, second)
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 위에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    ctr = np.array([10.0, YB + 30.0, RT])
    eye = tuple(ctr + np.array([0.0, -(2.30 - 0.25), 3.55 - 0.24]) * 100.0)
    items = {
        "눈금과 호가 만나는 곳": lambda h: [(arc_x(y) + dx, y, RT + 0.05) for y in (YB + h - A_NEAR + 0.6, YB + h - A_NEAR + 3.0) for dx in (1.0, 3.0, 5.0, 7.0)],
        "굽은 호": lambda h: [(x, y, Z_C1 + 0.05) for x, y in arc_line()[::3]],
        "두 팔": lambda h: [(*(np.array(b) + s * np.array([math.cos(math.radians(arm_deg(h))), math.sin(math.radians(arm_deg(h)))])), Z_ARM1 + 0.05) for b in (B1, B2) for s in np.linspace(12, L - 12, 12)],
        "두 자의 마주 보는 가장자리": lambda h: [(x, y, RT + 0.05) for y in (YB + B_FAR - 0.8, YB + h - A_NEAR + 0.8) for x in np.linspace(-55, 70, 30) if not -7 < x < 7],
    }
    got = X.seen(items, lambda h: [*movers(h).values(), b_solid(), arc_solid()], [float(v) for v in np.linspace(G0 + 10.0, G0 + 30.0, 5)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 고리 개수", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and Z_B[1] <= 40 and RINGS == {2: 4}
             and Z_A[1] >= Z_RING1 and Z_B[1] >= Z_RING1 and Z_C[1] >= Z_C1 - 2.0 and Z_H[1] < RT,
             f"{CUT_TXT}. 앞 끝 높이 B 핀 {Z_B[1]:g}, A 핀 {Z_A[1]:g}, 호 {Z_C[1]:g}, 붙드는 것 {Z_H[1]:g} mm. 고리 2 mm 4개")
    used = {}
    for t_ in Tx[1:]:
        for len_, cnt in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(len_)] = used.get(int(len_), 0) + int(cnt)
    want = {}
    for s in SKEWERS:
        want[s["len"]] = want.get(s["len"], 0) + s["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    hset = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not wrong and used == want and 4 <= len(Tx) <= 7 and hset == set(hole_names)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~7개", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {hset}")
    X.Rows.build(rows, cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def a_fig(f, h, op=0.9):
    c = a_center(h)
    f.printed(a_plan(h), op)
    f.path(affinity.translate(unary_union([ticks_local().intersection(a_local()), numbers_local(), let_a()]), *c), "#334155", "none", 0)


def b_fig(f, op=0.9):
    f.printed(b_plan(), op)
    f.path(let_b(), "#334155", "none", 0)


def pin_fig(f, h):
    for p in (B1, B2, *a_pins(h)):
        f.path(Point(*p).buffer(K.RING_OD / 2, 32), "#99d6cc", "#0f766e", 1.0)
        f.skewer_end(*p, name="")


def draw_assembly():
    f = K.Fig(1180, 960)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습(두 자 사이 20 mm)", "h", "start", px=True)
    f.at(590, 880, 4.4)
    f.board(cols=("A", "U"), rows=(1, 15))
    h = G0 + 20.0
    f.path(a_plan(G0 + 30.0), "none", "#64748b", 1.2)
    for k in (0, 1):
        f.path(arm_plan(k, G0 + 30.0), "none", "#94a3b8", 1.0)
    b_fig(f)
    a_fig(f, h)
    c = a_center(h)
    for k in (0, 1):
        f.path(arm_plan(k, h), "#fbbf24", "#92400e", 1.2)
    f.path(arc_plan(), "#eab308", "#713f12", 1.2)
    f.path(Point(c[0] + KX, c[1] + KY).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)
    pin_fig(f, h)
    for q in (*B_HOLDS, *ARC_HOLES):
        x, y = K.hole(q)
        f.skewer_end(x, y, name="")
    for q in B_HOLDS:
        x, y = K.hole(q)
        f.text(x, y + 6.0, q, "hn")
    f.text(45, 14, ", ".join(ROOT_HOLES), "hn")
    f.text(-5, FOOT_Y1 + 3.0, ", ".join(FOOT_HOLES), "hn")
    f.text(B1[0], B1[1] + 9.0, "G3", "hn")
    f.text(B2[0], B2[1] + 9.0, "U3", "hn")
    f.label(c[0] + 25, c[1] + 12, 45, 150, "자 A(귀 위 손잡이로 밀고 당겨요)", "start", "s")
    f.label(-30, YB - 14, -100, 7, "자 B(붙박이)", "start", "s")
    f.label(POST_X, 108, -92, 155, "굽은 호(자 A 위를 건넘)", "start", "s")
    f.label(arc_x(c[1] - A_NEAR + 1), c[1] - A_NEAR + 1, 62, 132, "눈금과 호가 만나는 곳", "start", "s")
    f.label((B1[0] + a_pins(h)[0][0]) / 2, (B1[1] + a_pins(h)[0][1]) / 2, -108, 125, "팔 두 개(길이 같음)", "start", "s")
    f.label(0, YB + B_FAR + 5, -18, 7, "턱", "start", "s")
    f.text(0, -10, "회색 선 = 두 자 사이 30 mm. 팔 두 개가 같이 서고 누워서 자 A 는 늘 자 B 와 평행해요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 860)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)

    def holes(pts, d=K.FIT_D):
        for x, y in pts:
            f.path(Point(x, y).buffer(d / 2, 24), "#ffffff", "#334155", 0.8)

    f.at(590, 200, 3.6)
    f.text(590, 80, f"자 A(두께 {RT:g}, 밑이 막힌 핀 구멍, 눈금 홈)", "t", "middle", px=True)
    f.printed(a_local(), 1.0)
    f.path(unary_union([ticks_local().intersection(a_local()), numbers_local(), let_a()]), "#334155", "none", 0)
    holes([(-P / 2, 0), (P / 2, 0)])
    f.path(Point(KX, KY).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)
    f.dimension(-A_HALF, -A_NEAR - 6, A_HALF, -A_NEAR - 6, f"{2 * A_HALF:g}(폭 {A_NEAR + A_FAR:g}, 핀 사이 {P:g}, 손잡이 높이 {KNOB_TOP - RT:g})", (0, 14))
    f.at(310 - 25 * 2.6, 560, 2.6)
    f.text(310, 320, f"자 B(두께 {RT:g})", "t", "middle", px=True)
    f.printed(b_plan(), 1.0)
    f.path(let_b(), "#334155", "none", 0)
    holes([B1, B2, *(K.hole(h) for h in (*B_HOLDS, *ROOT_HOLES))])
    f.dimension(B_X0, YB - B_NEAR - 6, B_X1, YB - B_NEAR - 6, f"{B_X1 - B_X0:g}(핀 사이 {P:g}, 폭 {B_NEAR + B_FAR:g}, 턱 {G_LO:g})", (0, 14))
    f.at(930, 560, 3.2)
    f.text(930, 320, f"굽은 호(두께 {Z_C1 - Z_C0:g}, 폭 {ARC_W:g}, 다리 높이 {Z_C1:g})", "t", "middle", px=True)
    f.printed(affinity.translate(arc_plan(), -15.0, -84.0), 1.0)
    holes([(K.hole(h)[0] - 15.0, K.hole(h)[1] - 84.0) for h in ARC_HOLES])
    f.at(130, 690, 3.2)
    f.text(250, 660, f"팔 2개(두께 {AT:g}, 폭 {AW:g})", "t", "middle", px=True)
    f.printed(arm_local_plan(), 1.0)
    holes([(0, 0), (L, 0)], K.TURN_D)
    f.dimension(0, -AW / 2 - 4, L, -AW / 2 - 4, f"{L:g}(핀 사이)", (0, 12))
    f.at(520, 690, 3.2)
    f.text(520, 610, f"간격 토막(높이 {GAUGE[2]:g})", "t", "middle", px=True)
    f.printed(box(-GAUGE[0] / 2, -GAUGE[1] / 2, GAUGE[0] / 2, GAUGE[1] / 2), 1.0)
    f.dimension(-GAUGE[0] / 2, -GAUGE[1] / 2 - 4, GAUGE[0] / 2, -GAUGE[1] / 2 - 4, f"{GAUGE[0]:g}", (0, 12))
    f.dimension(GAUGE[0] / 2 + 4, -GAUGE[1] / 2, GAUGE[0] / 2 + 4, GAUGE[1] / 2, f"{GAUGE[1]:g}", (14, 0))
    K.notes(f, 780, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 4개.",
                     "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    h = G0 + 20.0
    c = a_center(h)
    b = b_plan()
    pins = lambda ps: unary_union([Point(*p).buffer(K.RING_OD / 2, 24) for p in ps])        # noqa: E731
    a = lambda q: unary_union([a_plan(q).difference(affinity.translate(ticks_local(), *a_center(q))),  # noqa: E731
                              Point(a_center(q)[0] + KX, a_center(q)[1] + KY).buffer(KNOB_R, 32)])
    arms = lambda q: unary_union([arm_plan(0, q), arm_plan(1, q)])                          # noqa: E731
    holds_ = list(B_HOLDS)
    gauge = box(-10.0, YB + B_FAR, 10.0, YB + h - A_NEAR)
    gauge = affinity.translate(gauge, -38.0, 0.0)
    steps = [
        dict(cap=Tx[0], text=[(0, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[b, pins((B1, B2))], sk=["G3", "U3", *holds_], text=[(20, 70, "G3, U3 는 25 mm")]),
        dict(cap=Tx[2], old=[b], sk_old=["G3", "U3", *holds_], new=[a(h), pins(a_pins(h))], text=[(30, 136, "15 mm")]),
        dict(cap=Tx[3], old=[b, a(h)], sk_old=["G3", "U3", *holds_], new=[arms(h), pins((B1, B2, *a_pins(h)))], text=[(30, 136, "2 mm 고리 넷")]),
        dict(cap=Tx[4], old=[b, a(h), arms(h)], sk_old=["G3", "U3", *holds_], new=[arc_plan()], sk=list(ARC_HOLES), text=[(55, 148, "25 mm 꼬치 12개")]),
        dict(cap=Tx[5], old=[b, a(h), arms(h), arc_plan()], sk_old=["G3", "U3", *holds_, *ARC_HOLES],
             arrows=[(c[0] + KX, c[1] + KY + 24, c[0] + KX, c[1] + KY - 22)], text=[(c[0] + KX + 30, c[1] + KY + 20, "밀고 당기기")]),
        dict(cap=Tx[6], old=[b, a(h), arms(h), arc_plan()], sk_old=["G3", "U3", *holds_, *ARC_HOLES], new=[gauge], text=[(-38, 136, "간격 토막")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    h = G0 + 20.0
    mv_ = movers(h)
    fs = fixed_sticks()
    pr = lambda f_, m: dict(kind="print", file=f"367-{f_}.stl", solid=m)                        # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)                            # noqa: E731
    rg = lambda m: dict(kind="ring", t=2, solid=m)                                              # noqa: E731
    gauge = gauge_solid().rotate((0.0, 0.0, 90.0)).translate((-38.0, YB + B_FAR + 10.0, 0.0))
    return dict(turn=0, view=dict(az=-12, el=16, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("ruler-b", b_solid()), sk(SK_B, "G3", fs["B 핀 1"]), sk(SK_B, "U3", fs["B 핀 2"]), *[sk(SK_H, q, fs[f"꼬치 {q}"]) for q in B_HOLDS]]),
        dict(text=Tx[2], add=[pr("ruler-a", mv_["자 A"]), sk(SK_A, "자 A 핀", mv_["A 핀 1"]), sk(SK_A, "자 A 핀", mv_["A 핀 2"])]),
        dict(text=Tx[3], add=[pr("arm", mv_["팔 1"]), pr("arm", mv_["팔 2"]), rg(mv_["A 고리 1"]), rg(mv_["A 고리 2"]), rg(ring_at(B1)), rg(ring_at(B2))]),
        dict(text=Tx[4], add=[pr("arc", arc_solid()), *[sk(SK_C, q, fs[f"꼬치 {q}"]) for q in ARC_HOLES]]),
        dict(text=Tx[5], add=[]),
        dict(text=Tx[6], add=[pr("gauge", gauge)]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
