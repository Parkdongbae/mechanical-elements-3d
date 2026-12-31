# 349 가운데 막대 평행자 — 출력만으로 만들기
# 붙박이 자 A 와 가운데 막대를 위 마디 둘이, 가운데 막대와 움직이는 자 B 를 아래 마디 둘이 잇는다. 마디마다 평행사변형이라 세 막대가 늘 평행하고,
# 두 마디가 같은 각으로 접히면 B 는 옆으로 밀리지 않고 곧게 오며 가운데 막대만 옆으로 미끄러진다. 핀만으로는 두 마디의 각이 따로 놀 수 있어, 자 A 양 끝에서 곧게 뻗은 안내 벽(자 A 와 한 몸인 ㄷ자 틀)이 B 를 곧게 잡는다.
# 원본: src/mm507/models/m349.ts, 설계표 docs/mm507-sheets/349.md.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽(뒤판의 위), z 위(뒤판 앞면 = 0, 뒤판은 z -6~0). h = 자 A 의 핀 줄과 자 B 의 핀 줄 사이.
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

NO = 349
NAME = "가운데 막대 평행자"
MODEL = "m349"

# ═════════════════ 원본 값(모델 단위) ═════════════════
M_L, M_P = 0.48, 0.88                                 # 마디(핀 사이), 한 막대 위의 핀 사이

# ═════════════════ 크기와 자리 ═════════════════
L, P = 65.0, 68.0                                     # 마디의 핀 사이, 두 핀 사이
H_MIN, H_MAX = 69.5, 100.0                            # 원본의 벌림 0.515~0.74(마디 0.48) 그대로: 마디 각 32.3도~50.3도
NOTCH_H = tuple(H_MAX - k * (H_MAX - H_MIN) / 3 for k in (1, 2, 3))      # 턱 아래 눈금 셋(원본의 평행선 넷 자리)
YA = 34.0                                             # 자 A 의 핀 줄
XT = (-66.0, -66.0 + P)                                # 자 A, 자 B 의 핀 x
RX = 90.0                                             # 자의 반 길이
RT = 10.0                                             # 자·막대·안내 벽 두께
AY0, AY1 = -28.0, 8.0                                 # 자 A 의 아래·위 가장자리(핀 줄에서)
BW = 8.0                                              # 자 B 의 반 폭
BAR_R0, BAR_R1 = 7.5, 10.0                             # 가운데 막대의 왼쪽·오른쪽 끝 둥근 반지름(핀이 가운데)
PAD_IN, PAD_Y = 12.0, 26.0                            # 자 B 양 끝의 넓은 귀: x 너비, 핀 줄에서 먼 쪽 가장자리(안내 벽에 닿는 길이 34)
LW, LT = 15.0, 4.0                                    # 마디 폭, 두께
Z1 = (RT, RT + LT)                                    # 위 마디(아래 층)
Z2 = (RT + LT, RT + 2 * LT)                           # 아래 마디(위 층)
SINK = 2.0                                            # 핀 꼬치가 박히는 막힌 구멍의 바닥
KX, KD = -32.0, 24.0                                    # 손잡이 자리(x, 자 B 핀 줄에서): 마디가 지나는 데에서 16 mm 넘게, 안내 벽에 닿는 면의 y 안
KNOB_R, KNOB_TOP = 7.0, 52.0
TAB = 9.0
G_RAIL = 0.25                                         # 안내 벽과 자 끝의 틈(한쪽)
RAIL_X0, RAIL_X1 = RX + G_RAIL, 106.0                 # 안내 벽의 안쪽 면, 바깥 면
NOTCH_X1 = 95.0                                       # 눈금 홈의 바깥 끝(꼬치 구멍에서 살 2 mm 넘게)
RAIL_Y1 = K.BOARD_Y[1]                                # 안내 벽의 먼 끝
LIP = 6.25                                            # 멈춤 턱(가까운 쪽, 먼 쪽)이 안으로 내민 길이
LIP_Y = YA + H_MAX + PAD_Y                            # 먼 쪽 턱의 앞 면(자 B 귀가 닿음)
STOP_Y = YA + H_MIN - BW                              # 가까운 쪽 턱의 먼 면(자 B 의 가까운 가장자리가 닿음)
STOP_W = 9.5                                          # 가까운 쪽 턱의 y 두께

# 자 A 틀은 한 몸이라 벽 끝까지 꼬치를 나눠 꽂음. 붙드는 꼬치는 마디가 쓸고 지나는 둘째·셋째 줄의 안쪽을 비움
A_HOLES = ("A1", "B1", "K1", "T1", "U1", "A2", "U2", "A8", "U8", "A14", "U14", "A15", "U15")
SK_A, SK_T, SK_J, SK_B = 15, 15, 20, 20
Z_T = (SINK, SINK + SK_T)
Z_J = (SINK, SINK + SK_J)
Z_B = (SINK, SINK + SK_B)

SKEWERS = [dict(len=15, count=len(A_HOLES) + 2, use="자 A 틀 붙들기 13개, 자 A 의 핀 2개", at=list(A_HOLES)),
           dict(len=20, count=4, use="가운데 막대의 핀 2개, 자 B 의 핀 2개", at=[])]
RINGS = {2: 6, 4: 2}
BUY = []


# ═════════════════ 자세 ═════════════════
def alpha(h):
    """마디가 자와 이루는 각(라디안)"""
    return math.asin(h / (2 * L))


def pts(h):
    """핀 여섯의 평면 자리"""
    a = alpha(h)
    dx, yj, yb = L * math.cos(a), YA + h / 2, YA + h
    return dict(T1=(XT[0], YA), T2=(XT[1], YA), J1=(XT[0] + dx, yj), J2=(XT[1] + dx, yj), B1=(XT[0], yb), B2=(XT[1], yb))


LINKS = {"위 1": ("T1", "J1"), "위 2": ("T2", "J2"), "아래 1": ("J1", "B1"), "아래 2": ("J2", "B2")}


def link_pose(name, h):
    """(각 도, 시작 핀): 제 좌표(시작 핀 원점, +x 가 끝 핀)를 h 자세로"""
    p = pts(h)
    s, e = (p[k] for k in LINKS[name])
    return math.degrees(math.atan2(e[1] - s[1], e[0] - s[0])), s


# ═════════════════ 평면 윤곽 ═════════════════
def rr(x0, y0, x1, y1, r=1.5):
    return box(x0, y0, x1, y1).buffer(-r).buffer(r, 16)


def a_plan():
    """자 A 틀: 자 A, 그 양 끝에서 곧게 뻗은 안내 벽, 벽마다 가까운 쪽과 먼 쪽의 멈춤 턱(한 몸)"""
    ya0, ya1 = YA + AY0, YA + AY1
    g = [box(-RAIL_X1, ya0, RAIL_X1, ya1)]
    for side in (-1, 1):
        wall = [box(RAIL_X0, ya0, RAIL_X1, RAIL_Y1), box(RAIL_X0 - LIP, LIP_Y, RAIL_X0 + 0.1, RAIL_Y1), box(RAIL_X0 - LIP, STOP_Y - STOP_W, RAIL_X0 + 0.1, STOP_Y)]
        g += [q if side > 0 else affinity.scale(q, -1.0, 1.0, origin=(0, 0)) for q in wall]
    return unary_union(g).buffer(-1.0).buffer(1.0, 8)


def b_local():
    """자 B(핀 줄이 y = 0): 몸, 양 끝의 넓은 귀, 손잡이 귀"""
    g = [rr(-RX, -BW, RX, BW), rr(-RX, -BW, -RX + PAD_IN, PAD_Y), rr(RX - PAD_IN, -BW, RX, PAD_Y),
         rr(KX - TAB, 0.0, KX + TAB, KD + TAB, 2.0), box(KX - TAB, 0.0, KX + TAB, BW)]
    return unary_union(g)


def b_plan(h):
    return affinity.translate(b_local(), 0.0, YA + h)


def bar_local():
    """가운데 막대(왼쪽 핀 J1 이 원점). 왼쪽은 좁고 오른쪽은 넓은 둥근 끝: 뾰족하거나 마디보다 넓게 튀어나온 끝은 마디와 쐐기 틈을 만들어 손가락이 낌"""
    return unary_union([Point(0.0, 0.0).buffer(BAR_R0, 48), Point(P, 0.0).buffer(BAR_R1, 48)]).convex_hull


def bar_plan(h):
    return affinity.translate(bar_local(), *pts(h)["J1"])


def link_local():
    return LineString([(0.0, 0.0), (L, 0.0)]).buffer(LW / 2, 32)


def link_plan(name, h):
    a, s = link_pose(name, h)
    return affinity.translate(affinity.rotate(link_local(), a, origin=(0, 0)), *s)


def notches():
    """눈금 홈(자 B 양 끝의 먼 쪽 모서리가 오는 곳)"""
    return unary_union([box(min(s * (RAIL_X0 - 1.0), s * NOTCH_X1), YA + h + PAD_Y - 0.6, max(s * (RAIL_X0 - 1.0), s * NOTCH_X1), YA + h + PAD_Y + 0.6)
                        for h in NOTCH_H for s in (-1, 1)])


def letter(x, y, ch):
    return SF.text_shape(ch, 9.0, x, y - 4.5, anchor="middle", stroke=1.8)


LET_A, LET_B = (55.0, YA - 12.0, "A"), (45.0, 0.0, "B")        # 자 B 는 제 좌표(핀 줄 0)


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 48).translate((x, y, z0))


def holes_of(names):
    return unary_union([K.fit_hole(*K.hole(h)) for h in names])


@lru_cache(None)
def a_solid():
    m = K.prism(a_plan(), 0.0, RT)
    m = m - K.prism(holes_of(A_HOLES), -1.0, RT + 1.0)
    m = m - K.prism(unary_union([K.fit_hole(x, YA) for x in XT]), SINK, RT + 1.0)
    m = m - K.prism(notches(), RT - 0.8, RT + 1.0)
    return m - K.prism(letter(*LET_A), RT - 0.8, RT + 1.0)


@lru_cache(None)
def b_local_solid():
    m = K.prism(b_local(), 0.0, RT)
    m = m - K.prism(unary_union([K.fit_hole(x, 0.0) for x in XT]), SINK, RT + 1.0)
    m = m - K.prism(letter(*LET_B), RT - 0.8, RT + 1.0)
    prof = [(0.0, RT - 0.5), (KNOB_R + 1.5, RT - 0.5), (KNOB_R + 1.5, RT), (KNOB_R, RT + 1.5), (KNOB_R, KNOB_TOP - 1.0), (KNOB_R - 1.0, KNOB_TOP), (0.0, KNOB_TOP)]
    return m + K.CM.cross_section(Polygon(prof)).revolve(64).translate((KX, KD, 0.0))


def b_solid(h):
    return b_local_solid().translate((0.0, YA + h, 0.0))


@lru_cache(None)
def bar_local_solid():
    m = K.prism(bar_local(), 0.0, RT)
    return m - K.prism(unary_union([K.fit_hole(0.0, 0.0), K.fit_hole(P, 0.0)]), SINK, RT + 1.0)


def bar_solid(h):
    return bar_local_solid().translate((*pts(h)["J1"], 0.0))


@lru_cache(None)
def link_base():
    m = K.prism(link_local(), 0.0, LT)
    return m - K.prism(unary_union([K.turn_hole(0.0, 0.0), K.turn_hole(L, 0.0)]), -1.0, LT + 1.0)


def link_solid(name, h):
    a, s = link_pose(name, h)
    z = Z1[0] if name.startswith("위") else Z2[0]
    return link_base().rotate((0.0, 0.0, a)).translate((s[0], s[1], z))


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def stick(p, z0, z1):
    return cyl(K.SKEWER_D, z0, z1, *p)


def hold_stick(h):
    return stick(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_A)


def ring_at(t, p, z):
    g = Point(*p).buffer(K.RING_OD / 2, 64).difference(Point(*p).buffer(K.RING_D / 2, 64))
    return K.prism(g, z, z + t)


def hardware(h):
    """h 자세의 핀 꼬치와 고리(자·안내 벽을 붙드는 꼬치 빼고)"""
    p = pts(h)
    out = {}
    for k in ("1", "2"):
        out[f"A 핀 {k}"] = stick(p["T" + k], *Z_T)
        out[f"A 고리 {k}"] = ring_at(2.0, p["T" + k], Z1[1])
        out[f"막대 핀 {k}"] = stick(p["J" + k], *Z_J)
        out[f"막대 고리 {k}"] = ring_at(2.0, p["J" + k], Z2[1])
        out[f"B 핀 {k}"] = stick(p["B" + k], *Z_B)
        out[f"B 아래 고리 {k}"] = ring_at(4.0, p["B" + k], RT)
        out[f"B 위 고리 {k}"] = ring_at(2.0, p["B" + k], Z2[1])
    return out


def holds():
    return {f"꼬치 {h}": hold_stick(h) for h in A_HOLES}


def statics():
    return {"뒤판": board_solid(), "자 A": a_solid(), **holds()}


def movers(h):
    return {"자 B": b_solid(h), "가운데 막대": bar_solid(h), **{n: link_solid(n, h) for n in LINKS}, **hardware(h)}


# ═════════════════ 셈: 힘·평행 ═════════════════
B_DRAG = 0.3                                          # 자 B·막대 밑과 뒤판의 마찰로 버티는 힘 N
LEVER = 40.0                                          # 손잡이와 버티는 힘의 가운데 사이 x(넉넉히 잡음)
TILTS = (-15.0, 0.0, 15.0)
HS = tuple(float(v) for v in np.linspace(H_MIN, H_MAX, 8))


def pin_share(h):
    """손 힘 1 N 의 돌림(지렛대 LEVER)을 평행사변형 두 마디가 지는 때, 핀 여덟의 마찰이 자 B 를 버티는 힘(마찰 1 일 때)"""
    a = alpha(h)
    n = LEVER / (P * math.sin(a))
    return 8 * n * (K.SKEWER_D / 2) / (2 * L * math.cos(a))


def push_force(h, mu, tilt, load=1.0):
    """손잡이를 tilt 도 비스듬히 밀거나 당길 때의 손 힘. 비스듬한 몫은 안내 벽이 받아 마찰이 됨. 잠기면 None"""
    t = math.radians(abs(tilt))
    free = math.cos(t) - mu * math.sin(t) - mu * pin_share(h)
    return (load + B_DRAG) / free if free > 1e-6 else None


def lock_table():
    out = {}
    for h in (H_MIN, 85.0, H_MAX):
        for t in TILTS:
            out[f"자 사이 {h:g} mm, 비스듬히 {abs(t):g}도{' 왼쪽' if t < 0 else ' 오른쪽' if t > 0 else ''}"] = min(2.0, math.cos(math.radians(t)) / (math.sin(math.radians(abs(t))) + pin_share(h)))
    return {"자 B": out}


def hand_table():
    out = {}
    for mu in (0.2, 0.3, 0.5):
        q = {}
        for h in HS:
            for t in TILTS:
                f = push_force(h, mu, t)
                k = f"{t:g}도".replace("-", "왼쪽 ")
                q[k] = max(q.get(k, 0.0), f if f else 999.0)
        out[mu] = q
    return {"자 B": out}


def rail_tilt():
    """안내 벽 사이(2 RX + 2 G_RAIL)에서 자 B(끝 길이 w)가 돌 수 있는 각(라디안)"""
    w, gap = BW + PAD_Y, 2 * RX + 2 * G_RAIL
    lo, hi = 0.0, 0.3
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if 2 * RX * math.cos(m) + w * math.sin(m) <= gap else (lo, m)
    return lo


def link_tilt(h):
    """핀 구멍 헐거움만으로 자 B 가 돌 수 있는 각(라디안, 안내 벽 없이): 마디마다 길이가 서로 반대로 2 틈씩 달라지고, 두 층이 더해짐"""
    cj = (K.TURN_D - K.SKEWER_D) / 2
    return 2 * math.asin(min(1.0, 4 * cj / (P * math.sin(alpha(h)))))


def geo_err(h):
    """틈 0 일 때: 마디 핀 사이, 두 자·막대의 평행, B 의 x 변화, 입체의 구멍이 핀 자리에 있는가"""
    p = pts(h)
    out = [abs(math.dist(p[a], p[b]) - L) for a, b in LINKS.values()]
    out += [abs(p[a + "2"][1] - p[a + "1"][1]) for a in "TJB"]
    out += [abs(p["B1"][0] - p["T1"][0]), abs(p["B2"][0] - p["T2"][0])]
    out += [float((link_solid(n, h) ^ stick(p[k], -10.0, 40.0)).volume()) for n, ks in LINKS.items() for k in ks]
    return max(out)


# ═════════════════ 끼임 ═════════════════
# 무리: fix(뒤판·자 A 틀·꼬치), b(자 B), m(가운데 막대), u1·u2(위 마디), l1·l2(아래 마디)
LG = {"위 1": "u1", "위 2": "u2", "아래 1": "l1", "아래 2": "l2"}
AXLE = {"T1": ("A 핀 1", "fix", Z_T[1]), "T2": ("A 핀 2", "fix", Z_T[1]), "J1": ("막대 핀 1", "m", Z_J[1]), "J2": ("막대 핀 2", "m", Z_J[1]),
        "B1": ("B 핀 1", "b", Z_B[1]), "B2": ("B 핀 2", "b", Z_B[1])}
AT0 = pts(H_MAX)


def axle_local(k):
    """핀 축(꼬치와 고리)의 제 좌표 자리"""
    if k[0] == "T":
        return AT0[k]
    if k[0] == "J":
        return (0.0 if k == "J1" else P, 0.0)
    return (XT[0] if k == "B1" else XT[1], 0.0)


def pinch_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                      # noqa: E731
    disc = lambda p, d: fat(Point(*p).buffer(d / 2, 24))                         # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "자 A": ("fix", fat(a_plan()), RT),
           "자 B": ("b", fat(b_local()), RT), "손잡이": ("b", disc((KX, KD), 2 * KNOB_R), KNOB_TOP), "가운데 막대": ("m", fat(bar_local()), RT)}
    for n, g in LG.items():
        out[f"{n} 마디"] = (g, fat(link_local()), Z1[1] if n.startswith("위") else Z2[1])
    for h in A_HOLES:
        out[f"꼬치 {h}"] = ("fix", disc(K.hole(h), K.SKEWER_D), -K.BOARD_T + SK_A)
    for k, (nm, g, top) in AXLE.items():
        out[nm] = (g, disc(axle_local(k), K.RING_OD), top)
    return out


def slide_path():
    def fn(h, e):
        out = {"b": (0.0, (0.0, YA + h)), "m": (0.0, pts(h)["J1"])}
        for n, g in LG.items():
            out[g] = link_pose(n, h)
        return out
    return X.Path("자 B 를 멀리 가까이", fn, H_MIN, H_MAX, "swing", hand=[("b", (KX, KD))], same="마디 길이와 핀 자리는 꼬치 사이라 윤곽 오차에 안 바뀜")


def pinch_plays():
    ends = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    return {"b": [(0.0, G_RAIL, 0.0), (0.0, -G_RAIL, 0.0), (0.0, 0.0, 0.3), (0.0, 0.0, -0.3)], "m": ends(0.4), "u1": ends(0.2), "u2": ends(0.2), "l1": ends(0.2), "l2": ends(0.2)}


# 핀으로 이어진 짝: 전체 셈에서 빼고 따로 셈. 핀 둘레 반지름 PIN_R 에 붙는 손가락 자리만 뺌(n324 의 방식: 둘레는 온 윤곽, 누르는 거리는 도려낸 윤곽)
PIN_R = 11.0
BAR_PIN = {"1": (0.0, 0.0), "2": (P, 0.0)}
PINNED = []                                           # (몸 가, 가의 핀(제 좌표), 몸 나, 나의 핀)
for _k, _x in (("1", XT[0]), ("2", XT[1])):
    PINNED += [("자 A", (_x, YA), f"위 {_k} 마디", (0.0, 0.0)), ("가운데 막대", BAR_PIN[_k], f"위 {_k} 마디", (L, 0.0)),
               ("가운데 막대", BAR_PIN[_k], f"아래 {_k} 마디", (0.0, 0.0)), ("자 B", (_x, 0.0), f"아래 {_k} 마디", (L, 0.0)),
               (f"위 {_k} 마디", (L, 0.0), f"아래 {_k} 마디", (0.0, 0.0))]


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
    """제 축에 끼운 꼬치·고리와 그 마디, 핀으로 이어진 짝(따로 셈)"""
    out = {frozenset((f"{n} 마디", AXLE[k][0])): "제 축에 끼운 꼬치와 고리" for n, ks in LINKS.items() for k in ks}
    out.update({frozenset((a, b)): "핀으로 이어진 짝: 따로 셈" for a, _, b, _ in PINNED})
    return out


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(min(max(t, H_MIN), H_MAX)).values()]


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, [slide_path()], plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids))


@lru_cache(None)
def pin_pinch(i):
    """i 번째 핀 짝만"""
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
CUT_TXT = "15 mm 15개, 20 mm 4개"
GUIDE = dict(
    principle="길이가 같은 두 마디가 자 A 와 가운데 막대를 이으면 네 핀이 평행사변형이 돼서 막대는 자 A 와 늘 평행해요. 가운데 막대와 자 B 를 잇는 두 마디도 평행사변형이라 자 B 도 늘 평행해요. "
              "두 평행사변형이 같은 만큼 접히면 자 B 는 옆으로 밀리지 않고 곧게 다가오고, 가운데 막대만 옆으로 미끄러져요. 그래서 두 자의 끝까지 나란해요.",
    steps=[
        "지름 5 mm 대나무 꼬치를 15 mm 15개, 20 mm 4개 잘라요. 자른 끝은 사포로 다듬어요. 뒤판은 바닥판에서 빼서 평평한 책상에 눕혀요.",
        "자 A 틀(ㄷ자 모양)을 A1, B1, K1, T1, U1, A2, U2, A8, U8, A14, U14, A15, U15 구멍에 맞추고 15 mm 꼬치 13개를 꽂아요. 자 A 의 핀 구멍 둘에도 15 mm 꼬치 2개를 바닥까지 꽂아요.",
        "가운데 막대의 구멍 둘에 20 mm 꼬치 2개를 바닥까지 꽂아, 좁은 끝이 왼쪽에 오게 두 벽 사이, 자 A 너머에 나란히 놓아요.",
        "자 B(손잡이 있는 자)를 두 벽 사이, 가까운 쪽 턱과 먼 쪽 턱 사이에 놓아요. 핀 구멍 둘에 20 mm 꼬치 2개를 바닥까지 꽂고 4 mm 고리를 하나씩 끼워요.",
        "마디 두 개를 자 A 의 꼬치와 가운데 막대의 꼬치에 끼워요(아래층). 자 A 쪽 꼬치 위에 2 mm 고리를 하나씩 눌러요.",
        "남은 마디 두 개를 가운데 막대의 꼬치와 자 B 의 꼬치에 끼워요(위층). 네 꼬치 위에 2 mm 고리를 눌러, 마디가 잘 돌 만큼만 내려요.",
        "손잡이로 자 B 를 먼 쪽 턱까지 밀었다가 천천히 당겨요. 턱과 벽의 눈금 셋에 자 B 양 끝의 먼 쪽 모서리를 맞춰 보며, 두 자가 평행하고 끝이 나란한지, 가운데 막대가 어느 쪽으로 가는지 봐요.",
    ],
    ask=["자 B 가 자 A 쪽으로 올 때 위 마디와 아래 마디는 어떻게 기우나요? 가운데 막대는 왜 옆으로 움직일까요?",
         "안내 벽이 없다면 자 B 는 옆으로도 움직일 수 있어요. 핀으로만 이으면 위 마디와 아래 마디가 서로 다르게 접힐 수 있어서예요. 다르게 접히면 두 자의 끝은 어떻게 될까요?"],
    simplify=[
        "원본 그림보다 크게(마디 핀 사이 65 mm, 자 B 길이 180 mm) 했어요. 한 막대 위의 핀 사이는 68 mm 로 마디의 1.0 배예요(원본은 1.8 배). 그래야 가운데 막대 끝과 벽 사이에 손가락이 끼지 않아요.",
        "꺾인 팔 하나를 곧은 마디 두 개(위층과 아래층)로 나눴어요. 가운데 막대의 왼쪽 끝은 원본처럼 좁아지되 뾰족하지 않고 둥글게 했어요. 뾰족하면 마디와 쐐기 틈이 생겨 손가락이 껴요.",
        "원본에 없는 안내 벽을 자 A 양 끝에 더했어요. 핀만으로는 두 마디가 따로 접힐 수 있어서, 벽이 자 B 를 옆으로 못 밀리게 잡아 두 마디가 같은 각으로 접히게 해요. 자 B 의 양 끝은 벽에 오래 닿게 넓게 했어요.",
        "종이에 긋는 선 대신 벽의 눈금 셋과 턱으로 평행을 확인해요. 자 A 는 손으로 누르는 대신 꼬치 열세 개로 뒤판에 붙들어요.",
    ],
    note="자 A 틀, 자 B, 가운데 막대, 마디는 모두 눕힌 채 윗면이 위로 가게 뽑아요(받침 없이). 자 A 틀은 가로 212 mm 세로 167 mm 로 커요. 마디 네 개는 같은 파일을 한 판에 같이 뽑아요(길이가 같아야 해요). 자 B 가 벽 사이에서 뻑뻑하면 자 끝을 사포로 살살 다듬어요.",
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
    dict(file="349-ruler-a.stl", label="자 A 틀(안내 벽과 턱 한 몸)", count=1, make=lambda: flat_print(a_solid()), pose="눕힌 채 글자가 위로 가게 뽑아요"),
    dict(file="349-ruler-b.stl", label="자 B(손잡이 한 몸)", count=1, make=lambda: flat_print(b_local_solid()), pose="눕힌 채 손잡이를 위로 뽑아요"),
    dict(file="349-bar.stl", label="가운데 막대(왼쪽 끝이 좁음)", count=1, make=lambda: flat_print(bar_local_solid()), pose="눕힌 채 핀 구멍이 위로 가게 뽑아요"),
    dict(file="349-link.stl", label="마디(길이가 같은 넷)", count=4, make=lambda: flat_print(link_base()), pose="눕힌 채 넷을 한 판에 같이 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    names = list(A_HOLES)
    on = all(K.name_of(*K.hole(h)) == h for h in names)
    a_in = min(a_plan().exterior.distance(Point(*K.hole(h))) for h in A_HOLES) - K.FIT_D / 2
    t_in = min(math.dist(K.hole(h), (x, YA)) for h in A_HOLES for x in XT) - K.FIT_D
    allb = [g.bounds for h in (H_MIN, H_MAX) for g in (b_plan(h), bar_plan(h), *(link_plan(n, h) for n in LINKS))] + [a_plan().bounds]
    ext = (min(q[0] for q in allb), min(q[1] for q in allb), max(q[2] for q in allb), max(q[3] for q in allb))
    inside = ext[0] >= K.BOARD_X[0] and ext[1] >= K.BOARD_Y[0] and ext[2] <= K.BOARD_X[1] and ext[3] <= K.BOARD_Y[1] + 1e-6
    rows.add("자리: 붙드는 꼬치가 뒤판 구멍 위, 구멍 둘레 살, 움직이는 것 모두 뒤판 안", on and min(a_in, t_in) >= K.MIN_WALL and inside,
             f"자 A 틀 꼬치 {', '.join(A_HOLES)}. 구멍 둘레 살 {a_in:.1f}, 핀 구멍과 사이 {t_in:.1f} mm. 가로 {ext[0]:.1f}~{ext[2]:.1f}, 세로 {ext[1]:.1f}~{ext[3]:.1f}")
    err = max(geo_err(float(h)) for h in HS)
    a0, a1 = math.degrees(alpha(H_MIN)), math.degrees(alpha(H_MAX))
    dx = pts(H_MIN)["J1"][0] - pts(H_MAX)["J1"][0]
    rows.add("요점: 두 마디가 평행사변형이라 세 막대가 늘 평행, 같은 각이면 자 B 는 곧게 오고 가운데 막대만 옆으로", err < 1e-3 and dx > 10.0,
             f"여덟 자세에서 길이, 평행, 자 B 의 좌우 어긋남 최대 {err:.5f} mm. 마디 각 {a0:.1f}도에서 {a1:.1f}도, 자 B 는 {H_MAX - H_MIN:g} mm 다가오는 동안 좌우 0, 가운데 막대는 그 절반 다가오며 오른쪽으로 {dx:.1f} mm")
    travel = H_MAX - H_MIN
    rows.add("원본과 맞는 움직임: 판화 자세(마디 각 50도)에 가까운 벌림에서 닫힘까지, 눈금 셋과 턱이 고른 자리",
             40.0 <= a1 <= 55.0 and travel >= 0.225 / M_L * L - 1e-6 and max(abs((a - b) - (NOTCH_H[0] - NOTCH_H[1])) for a, b in zip((H_MAX, *NOTCH_H), NOTCH_H) if a != H_MAX) < 1e-9 and H_MIN <= NOTCH_H[-1] <= NOTCH_H[0] <= H_MAX,
             f"가장 벌린 각 {a1:.1f}도(원본 50.4도), 가장 좁힌 각 {a0:.1f}도(원본 32.4도), 자 사이 {travel:g} mm 움직임(원본 비율로 {0.225 / M_L * L:.1f}), 눈금은 핀 줄 사이 {', '.join(f'{h:.1f}' for h in NOTCH_H)} mm. 원본 비 핀 사이 나누기 마디 {M_P / M_L:.2f}, 여기 {P / L:.2f}")
    far, near = math.degrees(min(rail_tilt(), link_tilt(H_MAX))), math.degrees(min(rail_tilt(), link_tilt(H_MIN)))
    diff = 2 * RX * math.tan(math.radians(max(far, near)))
    rows.add("헐거움이 모두 한쪽으로 쏠려도 자 B 양 끝의 앞뒤 차이 3 mm 아래(이 번호에서 정한 한도)", diff <= 3.0,
             f"벽과의 틈 한쪽 {G_RAIL:g} mm 와 끝 길이 {BW + PAD_Y:g} mm 로 자 B 가 돌 수 있는 각 {math.degrees(rail_tilt()):.2f}도, 핀 구멍만으로는 벌림에서 {math.degrees(link_tilt(H_MAX)):.2f}도, 닫힘에서 {math.degrees(link_tilt(H_MIN)):.2f}도. 180 mm 끝 차이 {diff:.2f} mm. 곧게 밀면 생기지 않음")
    v, who, n = X.overlap(statics(), movers, [round(float(q), 3) for q in np.linspace(H_MIN, H_MAX, 25)])
    rows.add("입체 겹침 0(자 A 틀·자 B·막대·마디·꼬치·고리, 닫힘에서 벌림까지)", v <= X.TOL_V, f"{n}자세 겹침 최대 {v:.4f} 세제곱 mm{(' (' + who + ')') if v > 1e-6 else ''}")
    near_ = float((b_solid(H_MIN - 0.5) ^ a_solid()).volume())
    far_ = float((b_solid(H_MAX + 0.5) ^ a_solid()).volume())
    free = max(float((b_solid(float(h)) ^ a_solid()).volume()) for h in (H_MIN, H_MAX))
    gap_bar = min(RAIL_X0 - LIP - bar_plan(H_MIN).bounds[2], RAIL_X0 - LIP + bar_plan(H_MAX).bounds[0])
    gap_ab = bar_plan(H_MIN).bounds[1] - (YA + AY1)
    rows.add("멈춤: 가까이도 멀리도 안내 벽의 턱에 자 B 가 닿음", near_ > 1.0 and far_ > 1.0 and free <= X.TOL_V and gap_bar >= 12.0,
             f"0.5 mm 더 당기면 가까운 턱에 {near_:.0f}, 0.5 mm 더 밀면 먼 턱에 {far_:.0f} 세제곱 mm 막힘. 가운데 막대 끝과 턱 틈 가장 좁을 때 {gap_bar:.1f}, 막대와 자 A 틈 {gap_ab:.1f} mm")
    rows.add("스치는 짝의 옆 틈: 자 B 와 안내 벽, 꼬치와 마디", G_RAIL >= 0.2 and (K.TURN_D - K.SKEWER_D) / 2 >= 0.2 - 1e-9,
             f"벽 사이 한쪽 {G_RAIL:g}, 도는 구멍 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm")
    pj = [f"pin_pinch({i}).run(0, 1)" for i in range(len(PINNED))]
    J, cpu = X.run_jobs(__file__, [*X.pinch_jobs("nip()", 4), *pj])
    rows.pinch(nip().merge([J[j] for j in X.pinch_jobs("nip()", 4)]), "손가락 끼임: 뒤판, 자 A 틀, 자 B, 막대, 마디, 꼬치, 고리, 손잡이")
    rows.pinch(pin_pinch(0).merge([J[j] for j in pj]), f"손가락 끼임, 핀으로 이어진 열 짝(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    fg = (99.0, "")
    for h in np.linspace(H_MIN, H_MAX, 11):
        others = {**{n: s for n, s in movers(float(h)).items() if n != "자 B"}, "자 A": a_solid()}
        fg = min(fg, X.finger_gap((KX, YA + h + KD), KNOB_R, KNOB_TOP, others))
    rows.add(f"손잡이: 쥔 손가락(지름 16, 앞 끝에서 15 mm)이 다른 것과 {X.FING_NEED:.1f} mm 이상, 앞 끝 60 mm 이내", fg[0] >= X.FING_NEED and KNOB_TOP <= 60.0,
             f"가장 가까운 것 {fg[1] or '없음'} {fg[0]:.1f} mm, 손잡이 끝 높이 {KNOB_TOP:g} mm")
    rows.add(*X.hand_row(hand_table(), "손 힘(핀 마찰, 벽 마찰, 1 뉴턴 짐과 바닥 마찰)"))
    rows.add(*X.lock_row(lock_table()))
    # 부러짐: 옆으로 밀면 자 B 끝 면이 안내 벽에 바로 받음. 핀에 힘이 가장 크게 걸리는 것은 자 B 를 잡은 채 가운데 막대를 옆(x)으로 밀 때:
    # 위 마디 둘과 아래 마디 둘이 저마다 HOLD / (4 cos 각) 로 막대를 버팀(위는 당기고 아래는 미는 쪽)
    sk_w = math.pi * K.SKEWER_D ** 3 / 32
    n_link, m_t, m_j, m_b = 0.0, 0.0, 0.0, 0.0
    for h_ in np.linspace(H_MIN, H_MAX, 21):
        a = alpha(float(h_))
        n = X.HOLD / (4 * math.cos(a))
        up_, low = np.array([math.cos(a), math.sin(a)]), np.array([-math.cos(a), math.sin(a)])
        zu, zl = (Z1[0] + Z1[1]) / 2 - RT, (Z2[0] + Z2[1]) / 2 - RT
        n_link = max(n_link, n)
        m_t, m_j, m_b = max(m_t, n * zu), max(m_j, n * float(np.linalg.norm(zu * up_ - zl * low))), max(m_b, n * zl)
    z_link = n_link / ((LW - K.TURN_D) * LT)
    z_knob = X.HOLD * (KNOB_TOP - RT) / (math.pi * (2 * KNOB_R) ** 3 / 32)
    z_lip = X.HOLD * (LIP / 2) / (RT * min(RAIL_Y1 - LIP_Y, STOP_W) ** 2 / 6)
    span = K.hole("A15")[1] - K.hole("A8")[1]
    z_wall = X.HOLD * span / 4 / (RT * (RAIL_X1 - NOTCH_X1) ** 2 / 6)
    z_rsk = X.HOLD * (RT / 2) / sk_w
    rows.stress([("자 A 핀 꼬치", m_t / sk_w, X.LIM_SK), ("가운데 막대 핀 꼬치", m_j / sk_w, X.LIM_SK), ("자 B 핀 꼬치", m_b / sk_w, X.LIM_SK), ("마디 구멍 둘레 당김", z_link, X.LIM_P),
                 ("손잡이 뿌리(앞 끝에서 밂)", z_knob, X.LIM_X), ("벽의 턱 뿌리", z_lip, X.LIM_P), ("벽을 옆으로 밂(눈금 밖의 살만 셈)", z_wall, X.LIM_P), ("벽 꼬치 하나가 다 받음", z_rsk, X.LIM_SK)],
                note=f"자 B 를 잡고 가운데 막대를 옆으로 밀 때 마디 하나가 받는 힘 {n_link:.0f} 뉴턴")
    ya0, ya1 = YA + AY0, YA + AY1
    ins = RAIL_X0 - LIP
    pts_ = {"자 A 윗 가장자리": [(x, ya1, RT) for x in (-RX + 2.0, -30.0, 30.0, RX - 2.0)], "자 A 의 핀": [(x, YA, Z1[1]) for x in XT],
            "틀의 네 모서리": [(x, y, RT) for x in (-RAIL_X1, RAIL_X1) for y in (ya0, RAIL_Y1)],
            "벽 안쪽 면": [(s * RAIL_X0, y, RT) for s in (-1, 1) for y in (ya1, 100.0, 140.0, LIP_Y)],
            "벽의 턱": [(s * ins, y, RT) for s in (-1, 1) for y in (STOP_Y - STOP_W, STOP_Y, LIP_Y, RAIL_Y1)]}
    rows.pegs(X.anchor_pull(a_plan(), [K.hole(h) for h in A_HOLES], pts_), len(A_HOLES))
    base = [board_solid()]
    path = X.assembly(base, [("자 A", a_solid(), (0.0, 0.0, 1.0), 20.0)])
    built = [board_solid(), a_solid()]
    path += X.assembly(built, [(n, s, (0.0, 0.0, 1.0), 20.0) for n, s in holds().items()])
    built += list(holds().values())
    h = 82.0
    hw = hardware(h)
    up = (0.0, 0.0, 1.0)
    path += X.assembly(built, [("A 핀 1", hw["A 핀 1"], up, 20.0), ("A 핀 2", hw["A 핀 2"], up, 20.0),
                               ("막대와 그 핀", bar_solid(h) + hw["막대 핀 1"] + hw["막대 핀 2"], up, 30.0),
                               ("자 B", b_solid(h), up, 30.0), ("B 핀 1", hw["B 핀 1"], up, 25.0), ("B 핀 2", hw["B 핀 2"], up, 25.0),
                               ("B 아래 고리 1", hw["B 아래 고리 1"], up, 20.0), ("B 아래 고리 2", hw["B 아래 고리 2"], up, 20.0),
                               ("위 마디 1", link_solid("위 1", h), up, 20.0), ("위 마디 2", link_solid("위 2", h), up, 20.0),
                               ("A 고리 1", hw["A 고리 1"], up, 20.0), ("A 고리 2", hw["A 고리 2"], up, 20.0),
                               ("아래 마디 1", link_solid("아래 1", h), up, 20.0), ("아래 마디 2", link_solid("아래 2", h), up, 20.0),
                               *[(f"{n} 고리 {k}", hw[f"{n} 고리 {k}"], up, 20.0) for n in ("막대", "B 위") for k in "12"]])
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 위에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    ctr = np.array([-10.0, YA + 60.0, Z2[1]])
    eye = tuple(ctr + np.array([0.0, -(2.423 - 0.25), 3.717 - 0.24]) * 50.0)
    items = {
        "마디 넷": lambda h: [(pts(h)[a][0] * (1 - u) + pts(h)[b][0] * u, pts(h)[a][1] * (1 - u) + pts(h)[b][1] * u, (Z1[1] if n.startswith("위") else Z2[1]) + 0.05)
                           for n, (a, b) in LINKS.items() for u in np.linspace(0.15, 0.85, 12)],
        "가운데 막대": lambda h: [(pts(h)["J1"][0] + x, pts(h)["J1"][1] + f * (BAR_R0 + (BAR_R1 - BAR_R0) * min(max(x / P, 0.0), 1.0) - 1.0), RT + 0.05) for x in np.linspace(-BAR_R0 + 2, P + BAR_R1 - 2, 30) for f in (-1.0, 1.0)],
        "자 B 먼 쪽 가장자리": lambda h: [(x, YA + h + (PAD_Y if abs(x) > RX - PAD_IN else BW) - 1.0, RT + 0.05) for x in np.linspace(-88, 88, 45)],
    }
    got = X.seen(items, lambda h: [*movers(h).values(), a_solid()], [float(v) for v in np.linspace(H_MIN, H_MAX, 5)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 고리 개수", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and Z_J[1] <= 40 and RINGS == {2: 6, 4: 2}
             and Z_T[1] >= Z1[1] + 2.0 and Z_J[1] >= Z2[1] + 2.0 and Z_B[1] >= Z2[1] + 2.0 and -K.BOARD_T + SK_A <= RT,
             f"{CUT_TXT}. 핀 꼬치 앞 끝 높이 {Z_T[1]:g}, {Z_J[1]:g}, {Z_B[1]:g} mm. 고리 2 mm 6개, 4 mm 2개")
    used = {15: 0, 20: 0}
    for t_ in Tx[1:]:
        for n_ in re.findall(r"(15|20) mm 꼬치 (\d+)개", t_):
            used[int(n_[0])] += int(n_[1])
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    hset = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not wrong and used == {15: 15, 20: 4} and 4 <= len(Tx) <= 7 and hset == set(names)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~7개", ok, "맞음" if ok else f"틀림 {wrong} {used} {hset}")
    X.Rows.build(rows, cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def draw_links(f, h, names=tuple(LINKS), op=0.95):
    for n in names:
        f.printed(link_plan(n, h), op)


def draw_pins(f, h, keys=("T1", "T2", "J1", "J2", "B1", "B2")):
    for k in keys:
        p = pts(h)[k]
        f.path(Point(*p).buffer(K.RING_OD / 2, 32), "#99d6cc", "#0f766e", 1.0)
        f.skewer_end(*p, name="")


def draw_frame(f, op=0.9):
    f.printed(a_plan(), op)
    f.path(notches().intersection(a_plan()), "#334155", "none", 0)
    f.path(letter(*LET_A), "#334155", "none", 0)


def draw_assembly():
    f = K.Fig(1180, 960)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습", "h", "start", px=True)
    f.at(590, 880, 4.4)
    f.board(cols=("A", "U"), rows=(1, 15))
    h = 85.0
    draw_frame(f)
    f.path(b_plan(H_MIN), "none", "#64748b", 1.2)
    for n in LINKS:
        f.path(link_plan(n, H_MIN), "none", "#94a3b8", 1.0)
    f.printed(bar_plan(h), 0.9)
    f.printed(b_plan(h), 0.9)
    f.path(affinity.translate(letter(*LET_B), 0, YA + h), "#334155", "none", 0)
    f.path(Point(KX, YA + h + KD).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)
    draw_links(f, h, ("위 1", "위 2"))
    draw_links(f, h, ("아래 1", "아래 2"))
    draw_pins(f, h)
    for q in A_HOLES:
        x, y = K.hole(q)
        f.skewer_end(x, y, name="")
        f.text(x, y + 6.0, q, "hn")
    p = pts(h)
    mid = lambda a, b: ((p[a][0] + p[b][0]) / 2, (p[a][1] + p[b][1]) / 2)          # noqa: E731
    f.label(30, 12, 30, -3, "자 A 틀(꼬치 열셋으로 붙들어요)", "start", "s")
    f.label(50, YA + h + 4, 44, YA + h + 37, "자 B(손잡이로 밀고 당겨요)", "start", "s")
    f.label(20, p["J1"][1] - 8, 30, 50, "가운데 막대", "start", "s")
    f.label(*mid("T1", "J1"), -84, 52, "위 마디(아래층)", "start", "s")
    f.label(*mid("J2", "B2"), 36, p["J2"][1] + 19, "아래 마디(위층)", "start", "s")
    f.label(97, 120, 62, 176, "안내 벽(눈금·턱)", "start", "s")
    f.text(0, -10, f"회색 선 = 자 B 를 가까운 턱까지 당긴 모습. 마디가 눕는 동안 가운데 막대만 오른쪽으로 {pts(H_MIN)['J1'][0] - pts(H_MAX)['J1'][0]:.0f} mm 미끄러지고 자 B 는 곧게 와요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)
    s = 2.6
    f.at(340, 560, s)
    f.text(340, 80, "자 A 틀(안내 벽과 턱 한 몸)", "t", "middle", px=True)
    draw_frame(f, 1.0)
    for q in A_HOLES:
        f.path(Point(*K.hole(q)).buffer(K.FIT_D / 2, 24), "#ffffff", "#334155", 0.8)
    for x in XT:
        f.path(Point(x, YA).buffer(K.FIT_D / 2, 24), "#e2e8f0", "#334155", 0.8)
    f.dimension(-RAIL_X1, YA + AY0 - 5, RAIL_X1, YA + AY0 - 5, f"{2 * RAIL_X1:g}(두께 {RT:g}, 벽 사이 {2 * RAIL_X0:g})", (0, 14))
    f.dimension(RAIL_X1 + 5, YA + AY0, RAIL_X1 + 5, RAIL_Y1, f"{RAIL_Y1 - YA - AY0:g}", (20, 0))
    f.at(900, 200, s)
    f.text(900, 80, "자 B(손잡이 한 몸, 양 끝 넓음)", "t", "middle", px=True)
    f.printed(b_local(), 1.0)
    for x in XT:
        f.path(Point(x, 0).buffer(K.FIT_D / 2, 24), "#e2e8f0", "#334155", 0.8)
    f.path(Point(KX, KD).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)
    f.path(letter(*LET_B), "#334155", "none", 0)
    f.dimension(-RX, -BW - 5, RX, -BW - 5, f"{2 * RX:g}(끝 길이 {BW + PAD_Y:g}, 손잡이 높이 {KNOB_TOP - RT:g})", (0, 14))
    f.at(800, 390, 3.0)
    f.text(900, 320, f"가운데 막대(폭 {2 * BAR_R0:g}에서 {2 * BAR_R1:g})", "t", "middle", px=True)
    f.printed(bar_local(), 1.0)
    for x in (0.0, P):
        f.path(Point(x, 0).buffer(K.FIT_D / 2, 24), "#e2e8f0", "#334155", 0.8)
    f.dimension(0, -BAR_R1 - 4, P, -BAR_R1 - 4, f"{P:g}(핀 사이)", (0, 12))
    f.at(800, 560, 3.0)
    f.text(900, 505, f"마디 4개(두께 {LT:g}, 폭 {LW:g})", "t", "middle", px=True)
    f.printed(link_local(), 1.0)
    for x in (0.0, L):
        f.path(Point(x, 0).buffer(K.TURN_D / 2, 24), "#ffffff", "#334155", 0.8)
    f.dimension(0, -LW / 2 - 4, L, -LW / 2 - 4, f"{L:g}(핀 사이)", (0, 12))
    K.notes(f, 700, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 6개, 4 mm 2개.",
                     "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    h = 85.0
    p = pts(h)
    a = a_plan()
    bar = bar_plan(h)
    b = unary_union([b_plan(h), Point(KX, YA + h + KD).buffer(KNOB_R, 32)])
    u = unary_union([link_plan("위 1", h), link_plan("위 2", h)])
    low = unary_union([link_plan("아래 1", h), link_plan("아래 2", h)])
    disc = lambda keys: unary_union([Point(*p[k]).buffer(K.SKEWER_D / 2 + 1.0, 16) for k in keys])    # noqa: E731
    holds_ = list(A_HOLES)
    steps = [
        dict(cap=Tx[0], text=[(0, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[a, disc(("T1", "T2"))], sk=holds_, text=[(0, 56, "자 A 틀, 15 mm 핀 2")]),
        dict(cap=Tx[2], old=[a], sk_old=holds_, new=[bar, disc(("J1", "J2"))], text=[(0, p["J1"][1] + 24, "가운데 막대(20 mm 꼬치)")]),
        dict(cap=Tx[3], old=[a, bar], sk_old=holds_, new=[b, disc(("B1", "B2"))], text=[(20, p["B1"][1] - 18, "20 mm 핀, 4 mm 고리")]),
        dict(cap=Tx[4], old=[a, bar, b], sk_old=holds_, new=[u, disc(("T1", "T2"))], text=[(20, 52, "2 mm 고리")]),
        dict(cap=Tx[5], old=[a, bar, b, u], sk_old=holds_, new=[low, disc(("J1", "J2", "B1", "B2"))], text=[(30, p["B1"][1] + 24, "2 mm 고리 넷")]),
        dict(cap=Tx[6], old=[a, bar, b, u, low], sk_old=holds_, arrows=[(KX, YA + h + KD + 20, KX, YA + h + KD - 28)], text=[(KX + 17, YA + h + KD + 18, "당기기")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    h = 85.0
    hw = hardware(h)
    pr = lambda f_, m: dict(kind="print", file=f"349-{f_}.stl", solid=m)                        # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)                            # noqa: E731
    rg = lambda t, m: dict(kind="ring", t=t, solid=m)                                           # noqa: E731
    return dict(turn=0, view=dict(az=-14, el=14, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("ruler-a", a_solid()), *[sk(SK_A, q, hold_stick(q)) for q in A_HOLES], sk(SK_T, "자 A 핀", hw["A 핀 1"]), sk(SK_T, "자 A 핀", hw["A 핀 2"])]),
        dict(text=Tx[2], add=[pr("bar", bar_solid(h)), sk(SK_J, "막대 핀", hw["막대 핀 1"]), sk(SK_J, "막대 핀", hw["막대 핀 2"])]),
        dict(text=Tx[3], add=[pr("ruler-b", b_solid(h)), sk(SK_B, "자 B 핀", hw["B 핀 1"]), sk(SK_B, "자 B 핀", hw["B 핀 2"]), rg(4, hw["B 아래 고리 1"]), rg(4, hw["B 아래 고리 2"])]),
        dict(text=Tx[4], add=[pr("link", link_solid("위 1", h)), pr("link", link_solid("위 2", h)), rg(2, hw["A 고리 1"]), rg(2, hw["A 고리 2"])]),
        dict(text=Tx[5], add=[pr("link", link_solid("아래 1", h)), pr("link", link_solid("아래 2", h)), *[rg(2, hw[f"{n} 고리 {k}"]) for n in ("막대", "B 위") for k in "12"]]),
        dict(text=Tx[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
