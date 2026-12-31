# 386 접이식 서재 사다리 — 출력만으로 만들기
# 붙박이 옆판(틀)과 움직이는 옆판을 길이가 같은 가로대 넷이 핀으로 이어 평행사변형을 만든다. 움직이는 옆판은 돌지 않고 원호를 따라
# 다가가고, 가로대 넷은 함께 눕는다. 다 다가가면 두 옆판이 맞붙어 한 장대가 된다. 원본의 홈은 없다(가로대 높이의 벽은 가로대 사이에 손가락이 끼는 구석이 됨).
# 학생이 드러난 옆판을 직접 밀어도 되게, 옆판의 안쪽 면을 핀에서 11 mm 로 두어 바닥 모서리와 가로대 사이의 구석을 핀에서 멀리 두었다(그만큼 덜 접힘). 평행을 지키는 것은 가로대뿐이다.
# 원본: src/mm507/models/m386.ts, 설계표 docs/mm507-sheets/386.md. 눕힌 뒤판 위에 사다리를 옆으로 눕혀 놓는다.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽(사다리의 길이 쪽), y 먼 쪽, z 위(뒤판 앞면 = 0). phi = 가로대가 y 축에서 x 쪽으로 누운 각.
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

NO = 386
NAME = "접이식 서재 사다리"
MODEL = "m386"

# ═════════════════ 크기와 자리 ═════════════════
L = 45.0                                              # 가로대의 핀 사이
XS = (-70.0, -30.0, 10.0, 50.0)                       # 붙박이 핀(뒤판 구멍 D4, H4, L4, P4)
S = XS[1] - XS[0]
YB = 50.0                                             # 붙박이 핀 줄
E = 11.0                                              # 핀 줄에서 옆판의 안쪽 면(바닥 끝)까지
BK = E                                                # 핀 줄에서 바깥 면까지(안쪽과 같게: 움직이는 옆판을 뒤집어 놓아도 같은 모양)
RW, RTH = 10.0, 7.0                                   # 가로대 폭, 두께
FL = 7.0                                              # 옆판 바닥 두께
Z_R0, Z_R1 = FL + 0.3, FL + 0.3 + RTH
Z_RING1 = Z_R1 + 2.0
SINK = 1.0                                            # 움직이는 핀 꼬치가 박히는 막힌 구멍 바닥
XL, XR = XS[0] - 22.3, XS[-1] + 7.4                   # 옆판의 왼쪽 끝(멈춤 팔을 첫 핀에서 멀리: 팔과 첫 가로대 사이에 손가락이 조여지지 않게)과 오른쪽 끝(펼친 자리)
ARM_X0, ARM_X1 = -106.0, XL - 0.2                     # 펼침 멈춤 팔
ARM_Y1 = 137.0                                          # 팔은 바닥 두께 그대로(가로대보다 낮음: 가로대와 벽 사이에 손끝이 조여지지 않게)
PHI_C = math.degrees(math.acos((2 * E + 0.05) / L))   # 다 접은 각: 두 바닥 사이 0.05
TABS = tuple((x, 20.0) for x in (-70.0, -50.0, -10.0, 30.0, 50.0))   # 틀을 더 붙드는 자리(D1, F1, J1, N1, P1)
ARM_HOLES = tuple((-100.0, y) for y in (20.0, 100.0, 110.0, 120.0, 130.0))  # A1, A9, A10, A11, A12
PIV = ("D4", "H4", "L4", "P4")
HOLDS = ("D1", "F1", "J1", "N1", "P1", "A1", "A9", "A10", "A11", "A12")
HX = -10.0                                            # 손잡이 x(펼친 자리)
EAR_W = 22.0
HY = YB + L + 30.0                                    # 손잡이 겉면과 가로대 끝 고리 사이 18 mm(손가락이 조여지지 않는 거리)
KNOB_R, KNOB_TOP = 7.0, 50.0

SK_P, SK_M, SK_H = 25, 20, 15
Z_P = (-K.BOARD_T, -K.BOARD_T + SK_P)
Z_M = (SINK, SINK + SK_M)
Z_H = (-K.BOARD_T, -K.BOARD_T + SK_H)

RINGS = {2: 8}
BUY = []
SKEWERS = [dict(len=SK_P, count=4, use="가로대가 도는 붙박이 핀", at=list(PIV)),
           dict(len=SK_M, count=4, use="움직이는 옆판의 핀", at=[]),
           dict(len=SK_H, count=len(HOLDS), use="붙박이 틀 붙들기", at=list(HOLDS))]


# ═════════════════ 자세 ═════════════════
def shift(p):
    """움직이는 옆판이 펼친 자리에서 옮겨 간 만큼"""
    t = math.radians(p)
    return (L * math.sin(t), L * math.cos(t) - L)


def m_pins(p):
    d = shift(p)
    return [(x + d[0], YB + L + d[1]) for x in XS]


def rung_deg(p):
    return 90.0 - p


# ═════════════════ 평면 윤곽 ═════════════════
def rr(x0, y0, x1, y1, r=2.0):
    return box(x0, y0, x1, y1).buffer(-r).buffer(r, 16)


def tab_plan(c):
    return rr(c[0] - 7.0, c[1] - 6.0, c[0] + 7.0, YB - BK + 3.0, 3.0)


def arm_plan_():
    return rr(ARM_X0, TABS[0][1] - 6.0, ARM_X1, ARM_Y1, 2.0)


def frame_floor():
    gap_fill = box(ARM_X1 - 1.0, TABS[0][1] - 4.0, XS[0] - 6.0, YB - BK + 1.0)          # 팔과 첫 귀(C1) 사이의 가는 틈을 메움
    return unary_union([box(ARM_X1 - 1.0, YB - BK, XR, YB + E), arm_plan_(), gap_fill, *[tab_plan(c) for c in TABS]])


def move_floor():
    return box(XL, YB + L - E, XR, YB + L + BK)


def at_pose(g, p):
    return affinity.translate(g, *shift(p))


def rung_local_plan():
    return LineString([(0.0, 0.0), (L, 0.0)]).buffer(RW / 2, 32)


def rung_plan(k, p):
    return affinity.translate(affinity.rotate(rung_local_plan(), rung_deg(p), origin=(0, 0)), XS[k], YB)


def ear_plan():
    return rr(HX - EAR_W / 2, YB + L + BK - 3.0, HX + EAR_W / 2, HY + 11.0, 3.0)


def side_plan():
    return unary_union([move_floor(), ear_plan()])


def knob_at(p):
    d = shift(p)
    return (HX + d[0], HY + d[1])


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 48).translate((x, y, z0))


@lru_cache(None)
def frame_solid():
    m = K.prism(frame_floor(), 0.0, FL)
    holes = unary_union([K.fit_hole(*p) for p in [*[(x, YB) for x in XS], *TABS, *ARM_HOLES]])
    return m - K.prism(holes, -1.0, FL + 1.0)


@lru_cache(None)
def move_local_solid():
    """펼친 자리 그대로"""
    m = K.prism(side_plan(), 0.0, FL)
    m = m - K.prism(unary_union([K.fit_hole(x, YB + L) for x in XS]), SINK, FL + 1.0)
    prof = [(0.0, FL - 0.5), (KNOB_R, FL - 0.5), (KNOB_R, KNOB_TOP - 1.0), (KNOB_R - 1.0, KNOB_TOP), (0.0, KNOB_TOP)]
    return m + K.CM.cross_section(Polygon(prof)).revolve(64).translate((HX, HY, 0.0))


def move_solid(p):
    d = shift(p)
    return move_local_solid().translate((d[0], d[1], 0.0))


@lru_cache(None)
def rung_local():
    m = K.prism(rung_local_plan(), 0.0, RTH)
    return m - K.prism(unary_union([K.turn_hole(0.0, 0.0), K.turn_hole(L, 0.0)]), -1.0, RTH + 1.0)


def rung_solid(k, p):
    return rung_local().rotate((0.0, 0.0, rung_deg(p))).translate((XS[k], YB, Z_R0))


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def stick(p, z0, z1):
    return cyl(K.SKEWER_D, z0, z1, *p)


def ring_at(p):
    g = Point(*p).buffer(K.RING_OD / 2, 64).difference(Point(*p).buffer(K.RING_D / 2, 64))
    return K.prism(g, Z_R1, Z_RING1)


def fixed_sticks():
    return {**{f"꼬치 {h}": stick(K.hole(h), *Z_H) for h in HOLDS}, **{f"꼬치 {h}": stick(K.hole(h), *Z_P) for h in PIV}}


def statics():
    return {"뒤판": board_solid(), "틀": frame_solid(), **fixed_sticks(), **{f"붙박이 고리 {k + 1}": ring_at((XS[k], YB)) for k in range(4)}}


def movers(p):
    pm = m_pins(p)
    return {"움직이는 옆판": move_solid(p), **{f"가로대 {k + 1}": rung_solid(k, p) for k in range(4)},
            **{f"옆판 핀 {k + 1}": stick(pm[k], *Z_M) for k in range(4)}, **{f"옆판 고리 {k + 1}": ring_at(pm[k]) for k in range(4)}}


# ═════════════════ 셈: 평행·손 힘 ═════════════════
def push_model(p, mu, sense, dev, hand=(HX, HY), load=1.0, mass=0.070):
    """손잡이나 옆판의 점 hand(펼친 자리)를 접는 쪽(sense 1) 또는 펴는 쪽(-1)으로 dev 도 비스듬히 밈. 가로대는 가로대 방향의 힘만 버팀(양 끝 둘이 받는 것으로 봄: 가장 큰 마찰). (손 힘 N, 잠기기 시작하는 마찰)"""
    t = math.radians(p)
    u = np.array([math.sin(t), math.cos(t)])                            # 붙박이 핀에서 옆판 핀으로
    mv = sense * np.array([math.cos(t), -math.sin(t)])
    a = math.radians(dev)
    d = np.array([mv[0] * math.cos(a) - mv[1] * math.sin(a), mv[0] * math.sin(a) + mv[1] * math.cos(a)])
    h = np.array([hand[0] - XS[0], hand[1] - (YB + L)])                 # 첫 옆판 핀에서 본 손
    cross = lambda v, w: v[0] * w[1] - v[1] * w[0]                      # noqa: E731
    n4 = -cross(h, d) / cross(np.array([XS[-1] - XS[0], 0.0]), u)
    n1 = -float(d @ u) - n4
    along = float(d @ mv)
    drag = K.SKEWER_D * (abs(n1) + abs(n4)) / L                          # 가로대마다 두 핀에서 도는 마찰
    free = along - mu * drag
    need = (load + mu * mass * 9.81) / free if free > 0 else float("inf")
    return need, along / max(drag, 1e-12)


# 손이 닿는 자리: 손잡이, 옆판의 네 귀퉁이(펼친 자리)
HANDS = {"손잡이": [(HX, HY)], "옆판": [(x, y) for x in (XL, XR) for y in (YB + L - E, YB + L + BK)]}
OBJ = {"손잡이": "손잡이를", "옆판": "옆판을"}


PS = tuple(float(v) for v in np.linspace(0.0, PHI_C, 9))
DEVS = (-15.0, 0.0, 15.0)


def hand_table():
    out = {}
    for who, pts in HANDS.items():
        out[who] = {mu: {f"{'접을' if s > 0 else '펼'} 때 {abs(d):g}도 {'왼쪽' if d < 0 else '오른쪽' if d > 0 else '곧게'}": min(999.0, max(push_model(p, mu, s, d, h)[0] for p in PS for h in pts)) for s in (-1, 1) for d in DEVS} for mu in (0.2, 0.3, 0.5)}
    return out


def lock_table():
    return {who: {f"{p:.0f}도 {'접을' if s > 0 else '펼'} 때 {d:g}도": min(2.0, min(push_model(p, 0.5, s, d, h)[1] for h in pts)) for p in (0.0, 40.0, PHI_C) for s in (-1, 1) for d in DEVS} for who, pts in HANDS.items()}


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0
PINNED = []                                           # (옆판 쪽 몸, 그 핀(제 좌표), 가로대, 가로대의 핀(제 좌표))
for _k in range(4):
    PINNED.append(("틀", (XS[_k], YB), f"가로대 {_k + 1}", (0.0, 0.0)))
    PINNED.append(("옆판", (XS[_k], YB + L), f"가로대 {_k + 1}", (L, 0.0)))


def pinch_bodies(e):
    fat = lambda g: g.buffer(e) if e else g                                      # noqa: E731
    disc = lambda p, d: fat(Point(*p).buffer(d / 2, 24))                         # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "틀": ("fix", fat(frame_floor()), FL), "옆판": ("a", fat(side_plan()), FL),
           "손잡이": ("a", disc((HX, HY), 2 * KNOB_R), KNOB_TOP)}
    for k in range(4):
        out[f"가로대 {k + 1}"] = (f"c{k + 1}", fat(rung_local_plan()), Z_R1)
    for h in HOLDS:
        out[f"꼬치 {h}"] = ("fix", disc(K.hole(h), K.SKEWER_D), Z_H[1])
    for k in range(4):
        out[f"붙박이 핀 {k + 1}"] = ("fix", disc((XS[k], YB), K.RING_OD), Z_P[1])
        out[f"옆판 핀 {k + 1}"] = ("a", disc((XS[k], YB + L), K.RING_OD), Z_M[1])
    return out


def slide_path(who):
    """who: "손잡이" 또는 "옆판". 옆판은 돌지 않으므로 옆판의 어느 점을 밀어도 손이 가는 거리가 같음. 옆판 길은 옆판의 끝 점에서 잼"""
    def fn(p, e):
        return {"a": (0.0, shift(p)), **{f"c{k + 1}": (rung_deg(p), (XS[k], YB)) for k in range(4)}}
    return X.Path(f"{OBJ[who]} 밀어 사다리를 접고 펴기", fn, 0.0, PHI_C, "swing", hand=[("a", HANDS[who][-1])], same="가로대 길이와 핀 자리는 꼬치 사이라 윤곽 오차에 안 바뀜")


def pinch_plays():
    ends = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    return {"a": ends(0.4), **{f"c{k + 1}": ends(0.2) for k in range(4)}}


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
    for k in range(1, 5):
        out[frozenset((f"가로대 {k}", f"붙박이 핀 {k}"))] = "제 축에 끼운 꼬치와 고리"
        out[frozenset((f"가로대 {k}", f"옆판 핀 {k}"))] = "제 축에 끼운 꼬치와 고리"
    out.update({frozenset((a, b)): "핀으로 이어진 짝: 따로 셈" for a, _, b, _ in PINNED})
    return out


def pinch_solids(path, t, e):
    return [*statics().values(), *movers(min(max(t, 0.0), PHI_C)).values()]


@lru_cache(None)
def nip(who):
    return X.Pinch(pinch_bodies, [slide_path(who)], plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids))


@lru_cache(None)
def pin_pinch(i, who):
    a, pa, b, pb = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        return {a: all_[a], b: all_[b]}
    groups = {bodies(0.0)[a][0], bodies(0.0)[b][0]}
    plays = {g: v for g, v in pinch_plays().items() if g in groups}
    Q = X.Pinch(bodies, [slide_path(who)], plays=plays, rules=True, confirm=X.no_finger(pinch_solids))
    for er in Q.errors:
        for nm, pin in ((a, pa), (b, pb)):
            Q._S[nm, er] = PinShape(Q.body(er)[nm][1], pin)
    return Q


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"25 mm {len(PIV)}개, 20 mm 4개, 15 mm {len(HOLDS)}개"
GUIDE = dict(
    principle="가로대 넷은 길이가 같고, 두 옆판에 뚫은 핀 자리의 사이도 똑같아요. 그래서 옆판 둘과 가로대는 늘 마주 보는 변이 같은 평행사변형이 돼요. "
              "움직이는 옆판을 밀면 가로대가 모두 같은 각만큼 눕고, 옆판은 돌지 않은 채 붙박이 옆판 쪽으로 다가와요. 다 누우면 두 옆판이 맞붙어 긴 장대 하나처럼 돼요.",
    steps=[
        f"이 기계는 눕힌 뒤판에서 써요. 지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라 자른 끝을 사포로 다듬고, 뒤판은 바닥판에서 빼서 구멍 면이 위를 보게 책상에 눕혀요.",
        f"눕힌 뒤판에 붙박이 틀을 올려 구멍을 맞춰요. 25 mm 꼬치 4개를 {', '.join(PIV)} 구멍에, 15 mm 꼬치 {len(HOLDS)}개를 {', '.join(HOLDS)} 구멍에 꽂아 끝까지 눌러요.",
        "움직이는 옆판의 네 구멍에 20 mm 꼬치 4개를 바닥까지 꽂아요. 손잡이 귀가 바깥(먼 쪽)에 오게, 접은 자리인 붙박이 옆판에 맞붙여 놓아요.",
        "접은 자리에서 가로대 네 개를 붙박이 꼬치와 옆판의 꼬치에 차례로 걸어요. 2 mm 멈춤 고리 8개를 여덟 꼬치 끝에 가로대가 잘 돌 만큼만 눌러요.",
        "이것이 접은 모습이에요. 두 옆판이 맞붙고 가로대 넷이 함께 비스듬히 누워 있어요. 가로대끼리 나란한지 위에서 살펴봐요.",
        "손잡이(또는 움직이는 옆판)를 왼쪽 먼 쪽으로 밀어 펴고, 다시 당겨 접어요. 옆판의 왼쪽 끝이 틀의 긴 팔에 닿으면 다 편 거예요. 그동안 움직이는 옆판이 기울어지는지 살펴봐요(그림은 접은 모습).",
    ],
    ask=["가로대 하나가 30도 누우면 다른 가로대들은 몇 도 누울까요? 움직이는 옆판은 왜 기울어지지 않을까요?",
         "가로대의 핀 사이를 더 길게 만들면 접은 장대와 펼친 사다리는 어떻게 달라질까요?"],
    simplify=[
        "원본 그림은 펼친 모양, 반쯤 접은 모양, 닫은 모양 셋을 나란히 그렸어요. 여기서는 사다리 하나를 만들어 손으로 그 세 모양을 차례로 만들어요. 눕힌 뒤판에 옆으로 눕혀 놓았어요.",
        "원본의 옆판은 반원 기둥에 홈이 파여 있어 가로대가 속에 숨고 닫으면 둥근 장대가 돼요. 여기서는 옆판이 납작한 판이고 가로대는 그 위에 얹혀 있어 닫아도 가로대가 보여요. 홈의 벽이 있으면 가로대 사이에 손가락이 세게 끼기 때문이에요.",
        f"가로대가 눕는 각은 원본(78도)보다 작은 {PHI_C:.0f}도쯤이에요. 옆판을 넓게 해서 손가락이 핀 가까운 구석에 끼지 않게 했기 때문이고, 두 옆판이 맞닿는 데까지 접혀요.",
        "원본에 없는 긴 팔을 틀에 붙였어요. 다 편 자리에서 옆판을 멈춰, 가로대가 반대쪽으로 눕지 않게 해요.",
    ],
    note="이 번호는 눕힌 뒤판에서 써요(뒤판을 세우면 움직이는 옆판이 흘러내려요). 틀, 움직이는 옆판, 가로대는 모두 눕힌 채 뽑아요. 가로대 넷은 한 판에 같이 뽑아요(핀 사이가 같아야 해요). 뻑뻑하면 가로대 구멍을 사포로 조금 넓혀요.",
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
    dict(file="386-frame.stl", label="붙박이 틀(옆판과 멈춤 팔 한 몸)", count=1, make=lambda: flat_print(frame_solid()), pose="눕힌 채 벽이 위로 서게 뽑아요"),
    dict(file="386-side.stl", label="움직이는 옆판(손잡이 한 몸)", count=1, make=lambda: flat_print(move_local_solid()), pose="눕힌 채 손잡이가 위로 서게 뽑아요"),
    dict(file="386-rung.stl", label="가로대(길이가 같은 넷)", count=4, make=lambda: flat_print(rung_local()), pose="눕힌 채 넷을 한 판에 같이 뽑아요"),
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    hole_names = [*PIV, *HOLDS]
    on = (all(K.name_of(*K.hole(h)) == h for h in hole_names) and [K.hole(h) for h in PIV] == [(x, YB) for x in XS]
          and [K.hole(h) for h in HOLDS] == [*TABS, *ARM_HOLES])
    fr_in = min(frame_floor().exterior.distance(Point(*K.hole(h))) for h in hole_names) - K.FIT_D / 2
    mv_in = min(move_floor().exterior.distance(Point(x, YB + L)) for x in XS) - K.FIT_D / 2
    allb = [at_pose(side_plan(), p).bounds for p in PS] + [rung_plan(k, p).bounds for k in range(4) for p in PS] + [frame_floor().bounds]
    ext = (min(q[0] for q in allb), min(q[1] for q in allb), max(q[2] for q in allb), max(q[3] for q in allb))
    inside = ext[0] >= K.BOARD_X[0] and ext[1] >= K.BOARD_Y[0] and ext[2] <= K.BOARD_X[1] and ext[3] <= K.BOARD_Y[1]
    rows.add("자리: 꼬치가 뒤판 구멍 위, 구멍 둘레 살, 움직이는 것 모두 뒤판 안", on and min(fr_in, mv_in) >= K.MIN_WALL and inside,
             f"구멍 {', '.join(hole_names)}. 둘레 살 틀 {fr_in:.1f}, 옆판 {mv_in:.1f} mm. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm")
    worst = 0.0
    for p in np.linspace(0.0, PHI_C, 36):
        pm = m_pins(float(p))
        for k in range(4):
            v = np.array(pm[k]) - (XS[k], YB)
            worst = max(worst, abs(float(np.linalg.norm(v)) - L), abs(math.degrees(math.atan2(v[0], v[1])) - float(p)))
    rows.add("요점 첫째: 평행사변형이라 가로대 넷이 늘 같은 각, 움직이는 옆판은 돌지 않음", worst < 1e-9, f"36자세에서 길이(mm)와 각(도) 어긋남 {worst:.2g}. 핀 사이 {L:g} mm, 가로대 사이 {S:g} mm")
    gaps = [move_floor().bounds[1] + shift(p)[1] - (YB + E) for p in (0.0, PHI_C)]
    inch = max(rung_plan(k, PHI_C).difference(unary_union([frame_floor(), at_pose(move_floor(), PHI_C)])).area for k in range(4))
    rows.add("요점 둘째: 다 누우면 두 옆판이 맞붙어 한 장대가 됨", gaps[1] < 0.1 and gaps[0] > 20,
             f"옆판 사이 펼쳐서 {gaps[0]:.1f}, 접어서 {gaps[1]:.2f} mm(각 {PHI_C:.1f}도). 접은 때 가로대 하나가 두 옆판의 윤곽 밖으로 나온 가장 큰 넓이 {inch:.0f} 제곱 mm(어긋난 두 끝)")
    rgap = min(rung_plan(k, p).distance(rung_plan(k + 1, p)) for k in range(3) for p in PS)
    ring_g = min(rung_plan(k, p).distance(Point(XS[k + 1], YB).buffer(K.RING_OD / 2, 64)) for k in range(3) for p in PS)
    rows.add("이웃 가로대와 고리가 서로 안 닿음", rgap >= 0.5 and ring_g >= 0.5, f"가로대 사이 가장 좁을 때 {rgap:.2f}, 가로대와 이웃 고리 {ring_g:.2f} mm")
    v, who, n = X.overlap(statics(), movers, [round(float(q), 3) for q in np.linspace(0.0, PHI_C, 25)])
    rows.add("입체 겹침 0(틀·옆판·가로대·꼬치·고리, 두 멈춤 사이)", v <= X.TOL_V, f"{n}자세 겹침 최대 {v:.4f} 세제곱 mm{(' (' + who + ')') if v > 1e-6 else ''}")
    near = float((move_solid(PHI_C + 1.0) ^ frame_solid()).volume())
    far = float((move_solid(-1.5) ^ frame_solid()).volume())
    rows.add("멈춤: 접는 끝은 두 옆판의 바닥이, 펴는 끝은 틀의 긴 팔이 막음", near > 1.0 and far > 1.0,
             f"1도 더 접으면 {near:.0f}, 1.5도 더 펴면 {far:.0f} 세제곱 mm 막힘")
    rows.add("스치는 짝의 틈: 옆판 바닥과 가로대 밑, 꼬치와 가로대", Z_R0 - FL >= 0.3 - 1e-9 and (K.TURN_D - K.SKEWER_D) / 2 >= 0.2 - 1e-9,
             f"바닥과 가로대 {Z_R0 - FL:.1f}, 도는 구멍 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm")
    whos = tuple(HANDS)
    pj = [f"pin_pinch({i}, '{w}').run(0, 1)" for w in whos for i in range(len(PINNED))]
    mj = {w: X.pinch_jobs(f"nip('{w}')", 4) for w in whos}
    J, cpu = X.run_jobs(__file__, [*mj["손잡이"], *mj["옆판"], *pj])
    for w in whos:
        rows.pinch(nip(w).merge([J[j] for j in mj[w]]), f"손가락 끼임, {OBJ[w]} 밀 때: 뒤판, 틀, 옆판, 손잡이, 가로대, 꼬치")
    for w in whos:
        res = [pin_pinch(i, w).merge([J[f"pin_pinch({i}, '{w}').run(0, 1)"]]) for i in range(len(PINNED))]
        for i, r in enumerate(res):
            a, _, b, _ = PINNED[i]
            print(f"    핀 짝 {w} {a}~{b}: {r['ok']} {r['text']}", file=sys.stderr)
        bad_i = [i for i, r in enumerate(res) if not r["ok"]]
        top = max(range(len(res)), key=lambda i: max(res[i]["F16"], res[i]["F10"]))
        for i in (bad_i or [top]):
            a, _, b, _ = PINNED[i]
            rows.pinch(res[i], f"손가락 끼임, {OBJ[w]} 밀 때 핀으로 이어진 짝 {a}와 {b}(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
        table = ", ".join(f"{PINNED[i][0]}과 {PINNED[i][2]} {max(r['F16'], r['F10']):.1f}" for i, r in enumerate(res))
        rows.add(f"손가락 끼임, {OBJ[w]} 밀 때 핀으로 이어진 여덟 짝 모두", not bad_i, f"넘는 짝 {len(bad_i)}개. 짝마다 가장 센 힘(뉴턴): {table}")
    fg = (99.0, "")
    for p in np.linspace(0.0, PHI_C, 13):
        p = float(p)
        others = {**{n_: s for n_, s in movers(p).items() if n_ != "움직이는 옆판"}, **{n_: s for n_, s in statics().items() if n_ != "뒤판"}}
        fg = min(fg, X.finger_gap(knob_at(p), KNOB_R, KNOB_TOP, others))
    rows.add(f"손잡이: 쥔 손가락(지름 16, 앞 끝에서 15 mm)이 다른 것과 {X.FING_NEED:.1f} mm 이상, 앞 끝 60 mm 이내", fg[0] >= X.FING_NEED and KNOB_TOP <= 60.0,
             f"가장 가까운 것 {fg[1] or '없음'} {fg[0]:.1f} mm, 손잡이 끝 높이 {KNOB_TOP:g} mm")
    rows.add(*X.hand_row(hand_table(), "손 힘(핀 마찰, 옆판 밑의 마찰, 1 뉴턴 짐)"))
    rows.add(*X.lock_row(lock_table()))
    sk_w = math.pi * K.SKEWER_D ** 3 / 32
    z_pin = X.HOLD * ((Z_R0 + Z_R1) / 2 - FL) / sk_w
    z_rung = X.HOLD * L / 4 / (RW * RTH ** 2 / 6)
    z_hole = X.HOLD / ((RW - K.TURN_D) * RTH)
    z_knob = X.HOLD * (KNOB_TOP - FL) / (math.pi * (2 * KNOB_R) ** 3 / 32)
    z_ear = X.HOLD * (KNOB_TOP - FL) / (EAR_W * FL ** 2 / 6)
    z_arm = X.HOLD * (YB + L - (YB + E)) / (FL * (ARM_X1 - ARM_X0) ** 2 / 6)
    z_tab = X.HOLD * (YB - BK - TABS[0][1]) / (FL * 16.0 ** 2 / 6)
    z_wall = X.HOLD * S / 4 / (FL * (E + BK) ** 2 / 6)
    rows.stress([("가로대 핀 꼬치", z_pin, X.LIM_SK), ("가로대 가운데를 위에서 누름", z_rung, X.LIM_P), ("가로대 구멍 둘레 당김", z_hole, X.LIM_P),
                 ("손잡이 뿌리(앞 끝에서 밂)", z_knob, X.LIM_X), ("손잡이 귀 뿌리", z_ear, X.LIM_P), ("멈춤 팔 뿌리(옆판이 밂)", z_arm, X.LIM_P),
                 ("붙드는 귀 뿌리", z_tab, X.LIM_P), ("옆판의 핀 사이 옆 굽힘", z_wall, X.LIM_P)], note="핀 꼬치와 가로대에는 한 손 힘 전부를 하나가 받는 것으로 셈")
    zm = (Z_R0 + Z_R1) / 2
    pegs = [*[(x, YB) for x in XS], *TABS, *ARM_HOLES]
    foot = frame_floor()
    pull = X.anchor_pull(foot, pegs, {"가로대 핀": [(x, YB, zm) for x in XS], "멈춤 팔": [(ARM_X1, y, FL / 2) for y in (YB + L - E, YB + L + BK)],
                                      "틀의 모서리": [(x, YB - BK, FL) for x in (XL, XR)]})
    rows.pegs(pull, len(pegs))
    up = (0.0, 0.0, 1.0)
    p = 30.0
    mv_ = movers(p)
    fs = fixed_sticks()
    built = [board_solid()]
    path = X.assembly(built, [("틀", frame_solid(), up, 20.0)])
    built.append(frame_solid())
    first = [(n_, fs[n_], up, 30.0) for n_ in fs]
    path += X.assembly(built, first)
    built += [q[1] for q in first]
    side = mv_["움직이는 옆판"]
    for k in range(4):
        side = side + mv_[f"옆판 핀 {k + 1}"]
    second = [("옆판과 그 꼬치", side, up, 30.0), *[(f"가로대 {k + 1}", mv_[f"가로대 {k + 1}"], up, 20.0) for k in range(4)],
              *[(f"옆판 고리 {k + 1}", mv_[f"옆판 고리 {k + 1}"], up, 15.0) for k in range(4)], *[(f"붙박이 고리 {k + 1}", ring_at((XS[k], YB)), up, 15.0) for k in range(4)]]
    path += X.assembly(built, second)
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 위에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    ctr = np.array([0.0, YB + 25.0, Z_R1])
    eye = tuple(ctr + np.array([0.0, -(2.30 - 0.25), 3.55 - 0.24]) * 100.0)
    items = {
        "가로대 넷": lambda q: [(XS[k] + s * math.sin(math.radians(q)), YB + s * math.cos(math.radians(q)), Z_R1 + 0.05) for k in range(4) for s in np.linspace(8, L - 8, 10)],
        "움직이는 옆판": lambda q: [(x + shift(q)[0], YB + L + BK - 2.0 + shift(q)[1], FL + 0.05) for x in np.linspace(XL + 3, XR - 3, 20)],
        "붙박이 옆판": lambda q: [(x, YB - BK + 2.0, FL + 0.05) for x in np.linspace(XL + 3, XR - 3, 20)],
        "핀 여덟": lambda q: [(c[0], c[1], max(Z_M[1], Z_RING1) + 0.05) for c in m_pins(q)] + [(x, YB, Z_P[1] + 0.05) for x in XS],
    }
    got = X.seen(items, lambda q: [*movers(q).values(), frame_solid(), *fixed_sticks().values()], [float(v) for v in np.linspace(0.0, PHI_C, 5)], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 고리 개수", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and Z_P[1] <= 40 and RINGS == {2: 8}
             and Z_P[1] >= Z_RING1 and Z_M[1] >= Z_RING1 and Z_H[1] >= FL,
             f"{CUT_TXT}. 앞 끝 높이 붙박이 핀 {Z_P[1]:g}, 옆판 핀 {Z_M[1]:g}, 붙드는 것 {Z_H[1]:g} mm. 고리 2 mm 8개")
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
def side_fig(f, p, op=0.9):
    f.printed(at_pose(side_plan(), p), op)


def frame_fig(f, op=0.9):
    f.printed(frame_floor(), op)


def pin_fig(f, p):
    for q in (*m_pins(p), *[(x, YB) for x in XS]):
        f.path(Point(*q).buffer(K.RING_OD / 2, 32), "#99d6cc", "#0f766e", 1.0)
        f.skewer_end(*q, name="")


def knob_fig(f, p):
    f.path(Point(*knob_at(p)).buffer(KNOB_R, 32), "#fde68a", "#b45309", 1.2)


def draw_assembly():
    f = K.Fig(1180, 920)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습(가로대가 40도 누웠을 때)", "h", "start", px=True)
    f.at(590, 850, 4.4)
    f.board(cols=("A", "U"), rows=(1, 15))
    p = 40.0
    for k in range(4):
        f.path(rung_plan(k, 0.0), "none", "#94a3b8", 1.0)
    f.path(at_pose(move_floor(), 0.0), "none", "#64748b", 1.2)
    frame_fig(f)
    side_fig(f, p)
    for k in range(4):
        f.path(rung_plan(k, p), "#fbbf24", "#92400e", 1.2)
    knob_fig(f, p)
    pin_fig(f, p)
    for h in HOLDS:
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
    for h in (*PIV,):
        x, y = K.hole(h)
        f.text(x, y - 13.0, h, "hn")
    for h in HOLDS:
        x, y = K.hole(h)
        f.text(x + (9.0 if x < -95 else 0.0), y + (-1.0 if x < -95 else -10.0), h, "hn")
    f.label(*knob_at(p), 62, 140, "손잡이(움직이는 옆판)", "start", "s")
    f.label(20, YB - BK + 2, 62, 24, "붙박이 옆판(틀)", "start", "s")
    f.label(-97, 85, -92, 152, "펼침 멈춤 팔", "start", "s")
    r = rung_plan(1, p).centroid
    f.label(r.x, r.y, -48, 140, "가로대 넷(길이 같음)", "start", "s")
    f.text(10, 4, "회색 선 = 다 폈을 때. 가로대 넷이 함께 누우며 옆판은 돌지 않고 다가와요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 760)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품과 치수(mm). 조립할 때는 뒤판을 눕혀요", "h", "start", px=True)

    def holes(pts, d=K.FIT_D):
        for x, y in pts:
            f.path(Point(x, y).buffer(d / 2, 24), "#ffffff", "#334155", 0.8)

    f.at(330 + 30 * 3.0, 470, 3.0)
    f.text(330, 70, f"붙박이 틀(두께 {FL:g})", "t", "middle", px=True)
    frame_fig(f, 1.0)
    holes([*[(x, YB) for x in XS], *TABS, *ARM_HOLES])
    f.dimension(ARM_X0, 8, XR, 8, f"{XR - ARM_X0:.0f}(핀 사이 {S:g})", (0, 14))
    f.at(880 + 30 * 3.0, 560, 3.0)
    f.text(880, 70, f"움직이는 옆판(네 구멍은 밑이 막힘, 손잡이 높이 {KNOB_TOP - FL:g})", "t", "middle", px=True)
    side_fig(f, 0.0, 1.0)
    holes([(x, YB + L) for x in XS])
    knob_fig(f, 0.0)
    f.dimension(XL, YB + L - E - 6, XR, YB + L - E - 6, f"{XR - XL:.0f}(폭 {E + BK:g})", (0, 14))
    f.at(480, 600, 4.0)
    f.text(590, 555, f"가로대 4개(두께 {RTH:g}, 폭 {RW:g})", "t", "middle", px=True)
    f.printed(rung_local_plan(), 1.0)
    holes([(0, 0), (L, 0)], K.TURN_D)
    f.dimension(0, -RW / 2 - 4, L, -RW / 2 - 4, f"{L:g}(핀 사이)", (0, 12))
    K.notes(f, 690, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 8개.",
                     "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    pins = lambda ps: unary_union([Point(*p).buffer(K.RING_OD / 2, 24) for p in ps])        # noqa: E731
    base = unary_union([frame_floor()])
    side = lambda q: unary_union([at_pose(side_plan(), q), Point(*knob_at(q)).buffer(KNOB_R, 32)])  # noqa: E731
    rungs = lambda q: unary_union([rung_plan(k, q) for k in range(4)])                       # noqa: E731
    all_pins = lambda q: pins([*m_pins(q), *[(x, YB) for x in XS]])                          # noqa: E731
    sk = [*PIV, *HOLDS]
    steps = [
        dict(cap=Tx[0], text=[(0, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[base], sk=sk, text=[(10, 90, "D4, H4, L4, P4 는 25 mm")]),
        dict(cap=Tx[2], old=[base], sk_old=sk, new=[side(PHI_C), pins(m_pins(PHI_C))], text=[(40, 135, "20 mm, 접은 자리")]),
        dict(cap=Tx[3], old=[base, side(PHI_C)], sk_old=sk, new=[rungs(PHI_C), all_pins(PHI_C)], text=[(40, 135, "2 mm 고리 여덟")]),
        dict(cap=Tx[4], old=[base, side(PHI_C), rungs(PHI_C)], sk_old=sk, text=[(40, 135, "접은 모습")]),
        dict(cap=Tx[5], old=[base, side(PHI_C), rungs(PHI_C)], sk_old=sk, arrows=[(40, 130, 10, 148), (20, 122, 50, 104)], text=[(55, 138, "펴고 접기")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(눕힌 뒤판)", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    mv_ = movers(PHI_C)
    fs = fixed_sticks()
    pr = lambda f_, m: dict(kind="print", file=f"386-{f_}.stl", solid=m)                        # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)                            # noqa: E731
    rg = lambda m: dict(kind="ring", t=2, solid=m)                                              # noqa: E731
    return dict(turn=0, view=dict(az=-12, el=16, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("frame", frame_solid()), *[sk(SK_P, h, fs[f"꼬치 {h}"]) for h in PIV], *[sk(SK_H, h, fs[f"꼬치 {h}"]) for h in HOLDS]]),
        dict(text=Tx[2], add=[pr("side", mv_["움직이는 옆판"]), *[sk(SK_M, "옆판 핀", mv_[f"옆판 핀 {k + 1}"]) for k in range(4)]]),
        dict(text=Tx[3], add=[*[pr("rung", mv_[f"가로대 {k + 1}"]) for k in range(4)], *[rg(mv_[f"옆판 고리 {k + 1}"]) for k in range(4)], *[rg(ring_at((x, YB))) for x in XS]]),
        dict(text=Tx[4], add=[]),
        dict(text=Tx[5], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
