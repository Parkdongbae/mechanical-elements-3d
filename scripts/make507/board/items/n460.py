# 460 페어베언의 물푸개 — 출력만으로 만들기
# 지렛대의 손잡이를 누르고 들면 연결봉이 돌쩌귀에 달린 물푸개를 흔들어 올렸다 내려요.
# 연결봉 위쪽을 거는 홈(지렛대 밑의 구멍 둘)을 바꾸면 물푸개가 흔들리는 각, 곧 퍼 올리는 높이가 달라져요.
# 원본: src/mm507/models/m460.ts, 설계표 docs/mm507-sheets/460.md. 원본과 다른 것은 GUIDE["simplify"].
# 끼임을 피하는 짜임: 연결봉을 거는 핀은 아래로(지렛대) 위로(물푸개) 뻗은 기둥 끝에 있어, 연결봉과 기둥이 거의 한 줄이라 쐐기 구석이 안 생겨요.
# 지렛대의 두 홈은 두 기둥을 32 mm 떨어뜨려 안 쓰는 기둥과 연결봉 사이에 손가락이 조여지지 않게 했어요.
# 좌표(mm): 뒤판 앞면이 z = 0, 앞이 +z, 위가 +y. 모든 자세는 지렛대 각 lam(도, 반시계가 +; + 면 왼쪽 끝이 내려감) 하나로 정해짐.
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

NO = 460
NAME = "페어베언의 물푸개"
MODEL = "m460"
DEG = math.pi / 180

# ═════════════════ 자리 ═════════════════
H_O, H_L, H_STOP = "E5", "M14", "O14"                   # 돌쩌귀, 지렛대 축, 멈춤 꼬치
H_PEG = ["A1", "A8", "A15", "C1", "C15", "P1", "R1", "R9", "T8", "T15"]                       # 본(땅 그림 판)
O, L, ST = K.hole(H_O), K.hole(H_L), K.hole(H_STOP)     # (-60, 60), (20, 150), (40, 150)

# 고리(네 막대)
A = (45.0, 26.0)                                        # 물푸개 핀 S(돌쩌귀에서, lam = 0)
Q1 = (-32.0, -26.0)                                     # 안쪽 홈(지렛대 축에서)
S0 = (O[0] + A[0], O[1] + A[1])
LP = math.dist((L[0] + Q1[0], L[1] + Q1[1]), S0)        # 연결봉 핀 사이
B2 = 64.0                                               # 바깥 홈까지 가로 거리
Q2 = (-B2, S0[1] + math.sqrt(LP * LP - (L[0] - B2 - S0[0]) ** 2) - L[1])      # 바깥 홈: 가운데 자세에서 같은 연결봉이 꼭 맞음
QS = {1: Q1, 2: Q2}
HOLE_NAME = {1: "안쪽 홈", 2: "바깥 홈"}
LAM = 14.0                                              # 지렛대가 흔들리는 끝(양쪽)
TILT = -8.0                                             # 물푸개 몸의 기울기(가운데 자세에서 끝이 8도 아래)

# ═════════════════ 앞뒤 ═════════════════
PAN_T, BOSS_Z, GROOVE = 2.0, 9.0, 0.8
Z0 = PAN_T + 0.4                                        # 물푸개, 지렛대 2.4
Z1 = Z0 + 9.0                                           # 앞면 11.4
ZP0 = Z1 + 0.3                                          # 연결봉 11.7
ZP1 = ZP0 + 8.0                                         # 19.7
ZR = (Z1 + 0.2, Z1 + 2.2)                               # 두 축 고리
ZPR = (ZP1 + 0.2, ZP1 + 2.2)                            # 핀 고리
PIN_SINK = Z0 + 1.5                                     # 핀 구멍 바닥 3.9
SK_AX, SK_PIN, SK_PEG = 20, 20, 15
Z_AX = (-K.BOARD_T, -K.BOARD_T + SK_AX)                 # -6 ~ 14
Z_PIN = (PIN_SINK, PIN_SINK + SK_PIN)                   # 3.9 ~ 23.9
Z_PEG = (-K.BOARD_T, -K.BOARD_T + SK_PEG)               # -6 ~ 9
KNOB_AT, KNOB_R, KNOB_TOP = 34.0, 6.5, 28.0
SLOT_R = 20.0
SLOT_W = K.SKEWER_D + 0.8
SLOT_A = LAM - math.degrees((SLOT_W - K.SKEWER_D) / 2 / SLOT_R)          # 홈 끝 원의 가운데 각
PANEL = (-108.0, 9.0, 98.0, 168.0)
PIT_Y, CH_Y = 40.0, 52.0                                # 새긴 낮은 물, 높은 물길의 물 높이
PW = 12.0                                               # 연결봉 폭


# ═════════════════ 움직임 ═════════════════
def rot2(p, d):
    c, s = math.cos(d * DEG), math.sin(d * DEG)
    return (c * p[0] - s * p[1], s * p[0] + c * p[1])


def state(lam, n=1):
    """지렛대 각 → 핀 Q, S, 물푸개가 돈 각 psi(반시계 +), 연결봉 각"""
    q = rot2(QS[n], lam)
    Q = (L[0] + q[0], L[1] + q[1])
    r, d = math.hypot(*A), math.dist(Q, O)
    c = (r * r + d * d - LP * LP) / (2 * r * d)
    psi = math.atan2(Q[1] - O[1], Q[0] - O[0]) - math.acos(c) - math.atan2(A[1], A[0])
    psi /= DEG
    s = rot2(A, psi)
    S = (O[0] + s[0], O[1] + s[1])
    return dict(Q=Q, S=S, psi=psi, pit=math.atan2(Q[1] - S[1], Q[0] - S[0]) / DEG, beta=-(psi + TILT))


TIP = (78.0, -2.0)                                      # 물푸개 끝(몸의 제 좌표, 기울이기 전)


def tip_at(lam, n):
    p = rot2(rot2(TIP, TILT), state(lam, n)["psi"])
    return (O[0] + p[0], O[1] + p[1])


def ranges(n):
    """(가장 위로 든 때, 가장 내려 담근 때)의 (끝이 수평보다 아래인 각, 끝 높이)"""
    return [(state(v, n)["beta"], tip_at(v, n)[1]) for v in (-LAM, LAM)]


R1_, R2_ = ranges(1), ranges(2)
SWING = {n: q[1][0] - q[0][0] for n, q in ((1, R1_), (2, R2_))}
RISE = {n: q[0][1] - q[1][1] for n, q in ((1, R1_), (2, R2_))}
POSES = [float(v) for v in np.linspace(-LAM, LAM, 15)]
ASM = 0.0


# ═════════════════ 평면 윤곽 ═════════════════
def disc(c, r, n=64):
    return Point(*c).buffer(r, n // 4)


def seg(p, q, w):
    return LineString([p, q]).buffer(w / 2, 32)


def mv(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


BODY = [(-14.0, 8.0), (20.0, 13.0), (66.0, 8.0), (78.0, 2.0), (78.0, -5.0), (56.0, -11.0), (20.0, -13.0), (-14.0, -3.0)]


def body_outline():
    return affinity.rotate(unary_union([Polygon(BODY), disc((0, 0), 12.0)]), TILT, origin=(0, 0))


@lru_cache(None)
def scoop_outline():
    return unary_union([body_outline(), seg((A[0], -5.0), A, 12.0)])


def scoop_plan():
    return scoop_outline().difference(unary_union([K.turn_hole(0, 0), K.fit_hole(*A)]))


def scoop_marks():
    """물이 담기는 속 윤곽과 돌쩌귀 쪽으로 흘러 나가는 화살표(새김). 몸 제 좌표에서 그린 뒤 기울임"""
    inner = LineString([(-7.0, 4.0), (13.0, 6.5)]).buffer(0.7, 4)
    cup = LineString([(-10.0, 0.0), (20.0, -8.5), (54.0, -6.5), (72.0, -2.0), (64.0, 3.5), (22.0, 7.5)]).buffer(0.7, 4)
    arrow = unary_union([LineString([(52.0, -2.0), (24.0, -2.0)]).buffer(0.8, 4), Polygon([(25.0, 1.0), (25.0, -5.0), (19.0, -2.0)])])
    g = affinity.rotate(unary_union([inner, cup, arrow]), TILT, origin=(0, 0))
    return g.intersection(body_outline().buffer(-2.1)).difference(unary_union([disc((0, 0), 7.0), disc(A, 8.0), seg((A[0], -5.0), A, 12.0)]))


def slot_plan(sa=SLOT_A):
    return LineString([(SLOT_R * math.cos(t * DEG), SLOT_R * math.sin(t * DEG)) for t in np.linspace(-sa, sa, 25)]).buffer(SLOT_W / 2, 32)


@lru_cache(None)
def lever_outline():
    """지렛대(축이 원점, lam = 0): 왼쪽 팔과 아래로 뻗은 두 기둥(홈), 오른쪽은 멈춤 홈과 손잡이"""
    arm = box(-B2 - 6.0, -8.0, 0.0, 8.0).buffer(-3).buffer(3, 16)
    tail = box(-4.0, -11.5, KNOB_AT + 8.0, 11.5).buffer(-5).buffer(5, 16)
    return unary_union([arm, tail, disc((0, 0), 11.5), seg((Q1[0], 0), Q1, 12.0), seg((Q2[0], 0), Q2, 12.0)])


def lever_plan():
    return lever_outline().difference(unary_union([K.turn_hole(0, 0), slot_plan(), K.fit_hole(*Q1), K.fit_hole(*Q2)]))


def lever_marks():
    return unary_union([SF.text_shape("1", 7.0, Q1[0], -4.0, anchor="middle", stroke=1.4),
                        SF.text_shape("2", 7.0, Q2[0], -4.0, anchor="middle", stroke=1.4)])


def pit_outline():
    return seg((0, 0), (LP, 0), PW)


def pit_plan():
    return pit_outline().difference(unary_union([K.turn_hole(0, 0), K.turn_hole(LP, 0)]))


def peg_xy():
    return [K.hole(h) for h in H_PEG]


@lru_cache(None)
def panel_outline():
    return box(*PANEL).buffer(-4.0).buffer(4.0, 8)


def panel_plan():
    return panel_outline().difference(unary_union([K.fit_hole(*c) for c in [O, L, ST, *peg_xy()]]))


def arrow_line(pts, w=1.4):
    p, q = np.array(pts[-2], float), np.array(pts[-1], float)
    u = (q - p) / np.linalg.norm(q - p)
    n = np.array([-u[1], u[0]])
    head = Polygon([tuple(q - 6 * u + 3.5 * n), tuple(q - 6 * u - 3.5 * n), tuple(q)])
    return unary_union([LineString([*pts[:-1], tuple(q - 4 * u)]).buffer(w / 2, 4), head])


def wave(x0, x1, y):
    xs = np.arange(x0, x1 + 0.1, 1.5)
    return LineString([(x, y + 1.1 * math.sin((x - x0) / 9.0 * 2 * math.pi)) for x in xs]).buffer(0.7, 4)


@lru_cache(None)
def engraving():
    bank = LineString([(-104.0, 66.0), (-104.0, 34.0), (-72.0, 34.0), (-66.0, 52.0), (-56.0, 52.0), (-40.0, 14.0), (40.0, 14.0), (52.0, 62.0), (74.0, 62.0)]).buffer(1.1, 8)
    water = [wave(-99.0, -76.0, CH_Y), wave(-45.0, 40.0, PIT_Y), wave(-37.0, 36.0, PIT_Y - 10.0)]
    arrows = [arrow_line([(-80.0, 68.0), (-86.0, 63.0), (-87.0, 57.0)]), arrow_line([(-77.0, 42.0), (-98.0, 42.0)])]
    g = unary_union([bank, *water, *arrows])
    return g.difference(unary_union([disc(c, 8.0) for c in [O, L, ST, *peg_xy()]])).intersection(panel_outline().buffer(-1.0))


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 48).translate((x, y, z0))


def stick(p, z):
    return cyl(K.SKEWER_D, z[0], z[1], *p)


def ring_at(p, z):
    return cyl(K.RING_OD, z[0], z[1], *p) - cyl(K.RING_D, z[0] - 1, z[1] + 1, *p)


@lru_cache(None)
def panel_local():
    m = K.prism(panel_plan(), 0.0, PAN_T) - K.prism(engraving(), PAN_T - GROOVE, PAN_T + 1.0)
    for c in peg_xy():
        m += cyl(12.0, PAN_T - 0.01, BOSS_Z, *c) - cyl(K.FIT_D, -1.0, BOSS_Z + 1.0, *c)
    return m


@lru_cache(None)
def scoop_local():
    m = K.prism(scoop_outline().difference(K.turn_hole(0, 0)), Z0, Z1)
    m = m - K.prism(K.fit_hole(*A), PIN_SINK, Z1 + 1.0)
    return m - K.prism(scoop_marks(), Z1 - GROOVE, Z1 + 1.0)


@lru_cache(None)
def lever_local():
    m = K.prism(lever_outline().difference(unary_union([K.turn_hole(0, 0), slot_plan()])), Z0, Z1)
    for q in (Q1, Q2):
        m = m - K.prism(K.fit_hole(*q), PIN_SINK, Z1 + 1.0)
    m = m - K.prism(lever_marks().difference(unary_union([disc(Q1, 3.6), disc(Q2, 3.6)])), Z1 - GROOVE, Z1 + 1.0)
    prof = [(0.0, Z1 - 0.5), (KNOB_R, Z1 - 0.5), (KNOB_R, KNOB_TOP - 1.0), (KNOB_R - 1.0, KNOB_TOP), (0.0, KNOB_TOP)]
    return m + K.CM.cross_section(Polygon(prof)).revolve(64).translate((KNOB_AT, 0.0, 0.0))


@lru_cache(None)
def pit_local():
    return K.prism(pit_plan(), ZP0, ZP1)


def place(m, a, c):
    return m.rotate((0, 0, a)).translate((c[0], c[1], 0))


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BASE_TOP, K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def base_solid():
    return mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0))


@lru_cache(None)
def statics():
    return {"뒤판": board_solid(), "바닥판": base_solid(), "본": panel_local(),
            "돌쩌귀 꼬치": stick(O, Z_AX), "지렛대 꼬치": stick(L, Z_AX), "멈춤 꼬치": stick(ST, Z_PEG),
            **{f"본 꼬치 {h}": stick(K.hole(h), Z_PEG) for h in H_PEG},
            "돌쩌귀 고리": ring_at(O, ZR), "지렛대 고리": ring_at(L, ZR)}


def movers(lam, n=1):
    s = state(lam, n)
    return {"물푸개": place(scoop_local(), s["psi"], O), "지렛대": place(lever_local(), lam, L), "연결봉": place(pit_local(), s["pit"], s["S"]),
            "물푸개 핀": stick(s["S"], Z_PIN), "지렛대 핀": stick(s["Q"], Z_PIN), "물푸개 핀 고리": ring_at(s["S"], ZPR), "지렛대 핀 고리": ring_at(s["Q"], ZPR)}


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0
SAME = "두 축은 꼬치, 핀 사이는 구멍 가운데 사이라 윤곽 오차에 안 바뀜"


def pinch_bodies(e, n):
    fat = lambda g: g.buffer(e, 8) if e else g                                   # noqa: E731
    d = lambda c, dia: fat(Point(*c).buffer(dia / 2, 24))                        # noqa: E731
    return {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
            "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
            "본": ("fix", fat(panel_outline()), PAN_T),
            "돌쩌귀 꼬치": ("fix", d(O, K.SKEWER_D), Z_AX[1]), "돌쩌귀 고리": ("fix", d(O, K.RING_OD), ZR[1]),
            "지렛대 꼬치": ("fix", d(L, K.SKEWER_D), Z_AX[1]), "지렛대 고리": ("fix", d(L, K.RING_OD), ZR[1]),
            "멈춤 꼬치": ("fix", d(ST, K.SKEWER_D), Z_PEG[1]),
            **{f"본 꼬치 자리 {h}": ("fix", d(K.hole(h), 12.0), BOSS_Z) for h in H_PEG},
            "물푸개": ("s", fat(scoop_outline().difference(K.turn_hole(0, 0))), Z1),
            "물푸개 핀 고리": ("s", d(A, K.RING_OD), Z_PIN[1]),
            "지렛대": ("l", fat(lever_outline().difference(unary_union([K.turn_hole(0, 0), slot_plan()]))), Z1),
            "손잡이": ("l", d((KNOB_AT, 0), 2 * KNOB_R), KNOB_TOP),
            "지렛대 핀 고리": ("l", d(QS[n], K.RING_OD), Z_PIN[1]),
            "연결봉": ("p", fat(pit_outline()), ZP1)}


def path_of(n):
    def fn(lam, e):
        s = state(lam, n)
        return {"s": (s["psi"], O), "l": (lam, L), "p": (s["pit"], s["S"])}
    return X.Path(f"손잡이, 지렛대, 물푸개 가운데 아무 데나 밀어 흔들기({HOLE_NAME[n]})", fn, -LAM, LAM, "swing", same=SAME)


def pinch_plays():
    ends = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    return {"s": ends(0.2), "l": ends(0.2), "p": ends(0.2)}


def own_skip():
    own = "제 축에 끼운 꼬치와 고리"
    return {frozenset(p): own for p in (("물푸개", "돌쩌귀 꼬치"), ("물푸개", "돌쩌귀 고리"), ("지렛대", "지렛대 꼬치"), ("지렛대", "지렛대 고리"),
                                        ("연결봉", "물푸개 핀 고리"), ("연결봉", "지렛대 핀 고리"))}


PINNED = ("물푸개", "지렛대")


def pinch_skip():
    return {**own_skip(), frozenset(("지렛대", "멈춤 꼬치")): "멈춤 꼬치는 지렛대의 6 mm 홈 속(손가락이 못 들어감)",
            **{frozenset((a, "연결봉")): "핀으로 이어진 짝: 따로 셈" for a in PINNED}}


def pinch_solids(n):
    def fn(path, t, e):
        return [*statics().values(), *movers(min(max(t, -LAM), LAM), n).values()]
    return fn


@lru_cache(None)
def nip(n):
    return X.Pinch(lambda e: pinch_bodies(e, n), [path_of(n)], plays=pinch_plays(), skip=pinch_skip(), rules=True, confirm=X.no_finger(pinch_solids(n)))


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


@lru_cache(None)
def pin_pinch(i, n, cut=True):
    """핀으로 이어진 짝 i(0 = 물푸개, 1 = 지렛대)와 연결봉. cut=False 면 핀 둘레를 안 자르고 통째로"""
    a = PINNED[i]
    pins = {0: (A, (0.0, 0.0)), 1: (QS[n], (LP, 0.0))}[i]

    def bodies(e):
        all_ = pinch_bodies(e, n)
        return {a: all_[a], "연결봉": all_["연결봉"]}
    g = bodies(0.0)[a][0]
    plays = {k: v for k, v in pinch_plays().items() if k in (g, "p")}
    Q = X.Pinch(bodies, [path_of(n)], plays=plays, rules=True, confirm=X.no_finger(pinch_solids(n)))
    if cut:
        for er in Q.errors:
            for nm, pin in zip((a, "연결봉"), pins):
                Q._S[nm, er] = PinShape(Q.body(er)[nm][1], pin)
    return Q


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"20 mm 4개, 15 mm {len(H_PEG) + 1}개"
_d = {n: f"{SWING[n]:.0f}도, 물푸개 끝이 오르내리는 높이 약 {RISE[n]:.0f} mm" for n in (1, 2)}
GUIDE = dict(
    principle="지렛대의 손잡이를 누르면 왼쪽 팔이 올라가고, 연결봉이 물푸개를 함께 들어 올려요. 물푸개는 돌쩌귀를 중심으로 돌기 때문에 끝이 위로 가면 담긴 물이 돌쩌귀 쪽으로 흘러 높은 물길에 쏟아져요. "
              "손잡이를 들면 물푸개가 제 무게와 연결봉을 따라 내려가 낮은 물에 잠겨요. 연결봉을 거는 홈이 지렛대 축에서 멀수록 같은 손놀림에 연결봉이 더 많이 오르내려, 물푸개가 더 크게 흔들리고 물을 더 높이 퍼 올려요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬어요. 땅과 물을 새긴 본을 뒤판에 대고 15 mm 꼬치 {len(H_PEG)}개를 {', '.join(H_PEG)} 구멍에 뒤판 뒷면과 나란하게 꽂아요.",
        f"20 mm 꼬치 2개를 {H_O}(돌쩌귀), {H_L}(지렛대 축) 구멍에, 15 mm 꼬치 1개를 {H_STOP}(멈춤) 구멍에 뒤판 뒷면과 나란하게 꽂아요.",
        f"물푸개를 {H_O} 꼬치에 끼워요. 지렛대는 둥근 홈이 {H_STOP} 꼬치에 들어가게 {H_L} 꼬치에 끼워요. 두 축에 2 mm 고리를 1개씩 눌러요.",
        "물푸개 기둥 끝의 구멍에 20 mm 꼬치 1개를, 지렛대의 1번 홈(안쪽)에 20 mm 꼬치 1개를 바닥까지 꽂아요. 이것이 두 핀이에요.",
        "연결봉의 두 구멍을 두 핀에 끼우고, 핀마다 2 mm 고리를 1개씩 눌러요. 고리는 연결봉이 잘 돌 만큼만 눌러요.",
        "손잡이를 눌렀다 들었다 해요. 물푸개가 낮은 물에 잠겼다가 올라와 돌쩌귀 쪽이 낮아지는지 봐요.",
        "지렛대 핀의 고리를 빼고 연결봉을 들어 낸 뒤, 핀 꼬치를 뽑아 2번 홈(바깥)에 꽂아요. 연결봉과 고리를 다시 끼우고, 흔들리는 크기를 1번 홈과 견주어요.",
    ],
    ask=["1번 홈과 2번 홈 가운데 어느 쪽이 물푸개를 더 높이 들까요? 손잡이가 움직인 거리는 같은데 왜 다를까요?",
         "물푸개가 높이 올라갈수록 손잡이는 가볍게 느껴질까요, 무겁게 느껴질까요?"],
    simplify=[
        "원래 기계는 증기 기관의 큰 빔이 지렛대를 흔들어요. 여기서는 지렛대 오른쪽을 짧게 만들고 손잡이를 달아 손으로 흔들어요. 지렛대가 너무 가지 않게 둥근 홈과 멈춤 꼬치를 더했어요.",
        "원래 그림의 물푸개는 속이 빈 통이지만 여기서는 옆에서 본 모양의 납작한 판이고, 물이 담기는 속은 금으로 새겼어요. 그래서 진짜 물은 담기지 않아요. 바닥으로 물이 들어오는 덮개도 만들지 않았어요.",
        "원래 그림의 홈 줄은 구멍 둘로 줄였고, 연결봉이 손가락을 끼지 않게 지렛대와 물푸개에서 나온 짧은 기둥 끝에 걸었어요.",
        "땅, 웅덩이의 낮은 물, 왼쪽의 높은 물길은 뒤의 본에 새긴 금이에요. 화살표는 물이 가는 쪽이에요.",
        f"흔들리는 크기: 1번 홈은 {_d[1]}. 2번 홈은 {_d[2]}. 지렛대는 두 때 모두 위아래 {LAM:.0f}도씩 흔들려요.",
    ],
    note="모든 부품은 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 벽 4겹(바깥 테두리를 네 번 찍는 두께), 채움(속을 채우는 비율) 30퍼센트로 해요. "
         "구멍이 뻑뻑하면 사포나 꼬치로 살짝 다듬어요. 연결봉을 옮길 때 핀 꼬치가 안 빠지면 앞에 나온 끝을 집게로 잡고 돌리며 당겨요.",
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
    dict(file="460-panel.stl", label="본(땅, 웅덩이, 물길을 새긴 판)", count=1, make=lambda: flat_print(panel_local()), pose="평평한 뒷면을 바닥에 놓고 새긴 면이 위로 가게 뽑아요(서포트 없이)"),
    dict(file="460-scoop.stl", label="물푸개(핀 기둥이 한 몸)", count=1, make=lambda: flat_print(scoop_local()), pose="눕힌 채 새긴 금이 위로 가게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="460-lever.stl", label="지렛대(홈 둘, 손잡이가 한 몸)", count=1, make=lambda: flat_print(lever_local()), pose="눕힌 채 손잡이가 위로 서게 뽑아요(서포트 없이). 벽 4겹"),
    dict(file="460-pitman.stl", label="연결봉", count=1, make=lambda: flat_print(pit_local()), pose="눕힌 채 뽑아요(서포트 없이). 벽 4겹"),
]
SKEWERS = [dict(len=SK_AX, count=4, use="돌쩌귀 축, 지렛대 축, 핀 2개", at=[H_O, H_L, "물푸개", "지렛대"]),
           dict(len=SK_PEG, count=len(H_PEG) + 1, use=f"본 붙들기 {len(H_PEG)}개, 지렛대 멈춤 1개", at=[*H_PEG, H_STOP])]
RINGS = {2: 4}
BUY = []


# ═════════════════ 셈: 무게와 손 힘 ═════════════════
RHO, G9 = 1.24e-3, 9.81e-3


@lru_cache(None)
def weights():
    def one(m):
        c = m.to_mesh()
        v = np.asarray(c.vert_properties)[:, :3][np.asarray(c.tri_verts)]
        vol = np.einsum("ij,ij->i", v[:, 0], np.cross(v[:, 1], v[:, 2])) / 6
        cen = (vol[:, None] * v.sum(1) / 4).sum(0) / vol.sum()
        return float(vol.sum()) * RHO * G9, (float(cen[0]), float(cen[1]))
    return {"s": one(scoop_local()), "l": one(lever_local()), "p": one(pit_local())}


def energy(lam, n):
    s, W = state(lam, n), weights()
    ys = O[1] + rot2(W["s"][1], s["psi"])[1]
    yl = L[1] + rot2(W["l"][1], lam)[1]
    yp = s["S"][1] + rot2(W["p"][1], s["pit"])[1]
    return W["s"][0] * ys + W["l"][0] * yl + W["p"][0] * yp


def knob_force(mu=0.3, load=0.3):
    """손잡이에서 필요한 힘 N: 무게(가상 일) + 물 load N(물푸개 끝) + 네 관절 마찰(가장 큰 쪽)"""
    out = {}
    for n in (1, 2):
        top = 0.0
        for lam in np.linspace(-LAM, LAM, 29):
            h = 0.05
            dl = h * DEG
            grav = (energy(lam + h, n) - energy(lam - h, n)) / (2 * dl)
            dpsi = abs(state(lam + h, n)["psi"] - state(lam - h, n)["psi"]) / (2 * h)
            W = sum(w for w, _ in weights().values()) + load
            fr = mu * (K.SKEWER_D / 2) * (W * (1 + dpsi) + 2 * W * (1 + dpsi)) + mu * W * SLOT_W
            water = load * TIP[0] * dpsi
            top = max(top, (abs(grav) + water + fr) / KNOB_AT)
        out[n] = top
    return out


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    hole_names = [H_O, H_L, H_STOP, *H_PEG]
    on = all(K.name_of(*K.hole(h)) == h for h in hole_names)
    movb = []
    for n in (1, 2):
        for lam in np.linspace(-LAM, LAM, 29):
            s = state(float(lam), n)
            movb += [mv(scoop_outline(), s["psi"], O).bounds, mv(lever_outline(), float(lam), L).bounds, mv(pit_outline(), s["pit"], s["S"]).bounds]
    ext = (min(q[0] for q in movb), min(q[1] for q in movb), max(q[2] for q in movb), max(q[3] for q in movb))
    inside = ext[0] >= PANEL[0] + 9 and ext[2] <= PANEL[2] - 9 and ext[3] <= K.BOARD_Y[1] + 4 and ext[1] >= K.BASE_TOP + 8
    boss_gap = min(Point(*c).distance(g) - 6.0 for c in peg_xy() for n in (1, 2) for lam in POSES
                   for s in [state(lam, n)] for g in (mv(scoop_outline(), s["psi"], O), mv(lever_outline(), lam, L), mv(pit_outline(), s["pit"], s["S"])))
    rows.add("자리: 꼬치가 뒤판 구멍 위, 움직이는 것이 바닥판 윗면에서 8 mm 넘게 위, 본 꼬치 자리와 16 mm 넘게 떨어짐", on and inside and boss_gap >= 16.0,
             f"구멍 {', '.join(hole_names)}. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm, 본 {PANEL}, 꼬치 자리까지 {boss_gap:.1f} mm")
    lp_err = max(abs(math.dist(s["S"], s["Q"]) - LP) + abs(math.dist(s["S"], O) - math.hypot(*A)) for n in (1, 2) for lam in POSES for s in [state(lam, n)])
    fit2 = abs(math.dist((L[0] + Q2[0], L[1] + Q2[1]), S0) - LP)
    mono = all(np.all(np.diff([state(float(v), n)["psi"] for v in np.linspace(-LAM, LAM, 57)]) < 0) for n in (1, 2))
    rows.add("요점 첫째: 손잡이를 누르면 연결봉이 물푸개를 들고, 들면 내림(네 막대 고리, 죽는 자리 없음). 같은 연결봉이 두 홈에 맞음",
             lp_err < 1e-9 and fit2 < 1e-9 and mono, f"연결봉 핀 사이 {LP:.2f} mm, 길이 어긋남 {lp_err:.1g}, 바깥 홈 맞음 {fit2:.1g}")
    ok2 = SWING[2] - SWING[1] >= 12 and RISE[2] - RISE[1] >= 12 and all(q[0][0] < -2.0 and q[1][0] > 8.0 for q in (R1_, R2_))
    dip = {n: PIT_Y - q[1][1] for n, q in ((1, R1_), (2, R2_))}
    rows.add("요점 둘째: 홈을 바꾸면 물푸개의 각 범위와 퍼 올리는 높이가 달라짐. 두 홈 모두 끝이 새긴 낮은 물에 잠기고, 들면 돌쩌귀 쪽이 더 낮아짐",
             ok2 and all(state(LAM, n)["beta"] > 8 for n in (1, 2)) and min(O[1] + min(rot2(rot2(p, TILT), state(LAM, 1)["psi"])[1] for p in BODY) for _ in (0,)) < PIT_Y,
             "; ".join(f"{HOLE_NAME[n]}: 끝이 수평에서 위 {-q[0][0]:.1f}도에서 아래 {q[1][0]:.1f}도까지(흔들림 {SWING[n]:.1f}도), 끝 높이 {q[1][1]:.1f}에서 {q[0][1]:.1f} mm(올림 {RISE[n]:.1f})"
                       for n, q in ((1, R1_), (2, R2_))) + f". 낮은 물 {PIT_Y:g}, 높은 물길 {CH_Y:g} mm. 끝 가운데가 물 밑 {dip[1]:.1f}, {dip[2]:.1f} mm")
    stop_in = [float((movers(v, 1)["지렛대"] ^ statics()["멈춤 꼬치"]).volume()) for v in (-LAM + 0.1, LAM - 0.1, -LAM - 1.2, LAM + 1.2)]
    rows.add("멈춤: 둥근 홈의 두 끝이 지렛대를 위아래 14도에서 세움", max(stop_in[:2]) <= X.TOL_V and min(stop_in[2:]) > 0.3,
             f"13.9도 겹침 {max(stop_in[:2]):.3f}, 15.2도 막힘 {min(stop_in[2:]):.2f} 세제곱 mm")
    for n in (1, 2):
        v, who, cnt = X.overlap(statics(), lambda t, n=n: movers(t, n), POSES)
        rows.add(f"입체 겹침 0({HOLE_NAME[n]}: 물푸개, 지렛대, 연결봉, 핀, 고리, 본, 꼬치)", v <= X.TOL_V, f"{cnt}자세 겹침 최대 {v:.4f} 세제곱 mm{(' (' + who + ')') if v > 1e-6 else ''}")
    rows.add("스치는 짝의 틈: 본과 0.4, 연결봉과 앞면 0.3, 도는 구멍", Z0 - PAN_T >= 0.3 and ZP0 - Z1 >= 0.29 and ZR[0] - Z1 >= 0.19 and (K.TURN_D - K.SKEWER_D) / 2 >= 0.2 - 1e-9,
             f"본과 {Z0 - PAN_T:g}, 연결봉과 {ZP0 - Z1:.1f}, 고리와 {ZR[0] - Z1:.1f}, 구멍 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm")

    jobs = [j for n in (1, 2) for j in X.pinch_jobs(f"nip({n})", 2)]
    jobs += [j for n in (1, 2) for i in (0, 1) for c in (True, False) for j in X.pinch_jobs(f"pin_pinch({i}, {n}, {c})", 1)]
    J, cpu = X.run_jobs(__file__, jobs)
    for n in (1, 2):
        rows.pinch(nip(n).merge([J[j] for j in X.pinch_jobs(f"nip({n})", 2)]),
                   f"손가락 끼임({HOLE_NAME[n]}): 뒤판, 바닥판, 본과 꼬치 자리, 축 꼬치와 고리, 멈춤 꼬치, 물푸개, 지렛대, 손잡이, 연결봉, 핀 고리")
        for i in (0, 1):
            whole = pin_pinch(i, n, False).merge([J[j] for j in X.pinch_jobs(f"pin_pinch({i}, {n}, False)", 1)])
            cut = pin_pinch(i, n, True).merge([J[j] for j in X.pinch_jobs(f"pin_pinch({i}, {n}, True)", 1)])
            rows.pinch(cut, f"손가락 끼임({HOLE_NAME[n]}): {PINNED[i]}와 연결봉, 핀에서 {PIN_R:g} mm 밖(자르지 않은 통째 값: 지름 16 {whole['F16']:.1f}, 가는 손가락 {whole['F10']:.1f} 뉴턴)")
    kf = knob_force()
    rows.add("손 힘: 손잡이로 무게, 물 30 그램, 관절 마찰을 이김(10 뉴턴 아래)", max(kf.values()) < 10.0, f"안쪽 홈 {kf[1]:.2f}, 바깥 홈 {kf[2]:.2f} 뉴턴")

    H = X.HOLD
    T = Z1 - Z0
    zm = (Z0 + Z1) / 2 - PAN_T
    sk_w = math.pi * K.SKEWER_D ** 3 / 32
    f_stop = H * KNOB_AT / SLOT_R
    tip_arm = TIP[0] - 8.0
    hub_w = unary_union([LineString([(8.0, -60), (8.0, 60)]).intersection(body_outline())]).length
    rows.stress([("돌쩌귀 축, 지렛대 축 꼬치(손잡이 앞 끝을 10 뉴턴, 본 앞면에서)", X.skewer(10.0, KNOB_TOP - PAN_T, K.SKEWER_D, "외팔"), X.LIM_SK),
                 ("축 꼬치(물푸개나 지렛대를 50 뉴턴으로 밂)", X.skewer(H, zm, K.SKEWER_D, "외팔"), X.LIM_SK),
                 (f"멈춤 꼬치(끝에 닿은 채 손잡이를 50 뉴턴: 꼬치에 {f_stop:.0f} 뉴턴)", X.skewer(f_stop, (Z0 + Z_PEG[1]) / 2 - PAN_T, K.SKEWER_D, "외팔"), X.LIM_SK),
                 ("핀 꼬치(연결봉을 50 뉴턴)", X.skewer(H, (ZP0 + ZP1) / 2 - Z1, K.SKEWER_D, "외팔"), X.LIM_SK),
                 ("손잡이 뿌리(앞 끝을 50 뉴턴)", X.post_stress(H * (KNOB_TOP - Z1), KNOB_R), X.LIM_X),
                 ("물푸개 끝을 앞뒤로 50 뉴턴(돌쩌귀 옆 단면)", H * tip_arm / (hub_w * T ** 2 / 6), X.LIM_P),
                 ("물푸개 기둥 끝을 옆, 앞뒤로 50 뉴턴", H * (A[1] - 6.0) / min(T * 12.0 ** 2 / 6, 12.0 * T ** 2 / 6), X.LIM_P),
                 ("지렛대 바깥 기둥 끝을 앞뒤로 50 뉴턴(축 옆 팔 단면)", H * (B2 - 11.5) / (16.0 * T ** 2 / 6), X.LIM_P),
                 ("지렛대 바깥 기둥 끝을 옆으로 50 뉴턴(팔 단면, 기둥 뿌리)", max(H * math.hypot(B2 - 11.5, Q2[1]) / (T * 16.0 ** 2 / 6), H * (-Q2[1] - 8.0) / (T * 12.0 ** 2 / 6)), X.LIM_P),
                 ("연결봉 가운데를 앞뒤로 50 뉴턴", H * LP / 4 / (PW * (ZP1 - ZP0) ** 2 / 6), X.LIM_P),
                 ("핀 구멍 벽 눌림(연결봉을 50 뉴턴)", H / (K.SKEWER_D * (Z1 - PIN_SINK)), X.LIM_P)], note="잡고 누르거나 밀고 당기는 힘은 50 뉴턴, 축 꼬치의 손잡이 휨만 앞 끝 10 뉴턴")

    foot = panel_outline()
    pts = {"본의 네 모서리": [(x, y, PAN_T) for x in (PANEL[0] + 2, PANEL[2] - 2) for y in (PANEL[1] + 2, PANEL[3] - 2)],
           "본 가장자리 가운데": [((PANEL[0] + PANEL[2]) / 2, PANEL[3] - 1, PAN_T), ((PANEL[0] + PANEL[2]) / 2, PANEL[1] + 1, PAN_T), (PANEL[0] + 1, 90.0, PAN_T), (PANEL[2] - 1, 90.0, PAN_T)]}
    rows.pegs(X.anchor_pull(foot, [*peg_xy(), O, L], pts), len(H_PEG) + 2)

    m0, S = movers(ASM), statics()
    up = (0.0, 0.0, 1.0)
    todo = [("본", S["본"], up, 20.0), *[(f"본 꼬치 {h}", S[f"본 꼬치 {h}"], up, 20.0) for h in H_PEG],
            ("돌쩌귀 꼬치", S["돌쩌귀 꼬치"], up, 30.0), ("지렛대 꼬치", S["지렛대 꼬치"], up, 30.0), ("멈춤 꼬치", S["멈춤 꼬치"], up, 30.0),
            ("물푸개", m0["물푸개"], up, 30.0), ("지렛대", m0["지렛대"], up, 30.0), ("돌쩌귀 고리", S["돌쩌귀 고리"], up, 15.0), ("지렛대 고리", S["지렛대 고리"], up, 40.0),
            ("물푸개 핀", m0["물푸개 핀"], up, 30.0), ("지렛대 핀", m0["지렛대 핀"], up, 30.0), ("연결봉", m0["연결봉"], up, 20.0),
            ("물푸개 핀 고리", m0["물푸개 핀 고리"], up, 10.0), ("지렛대 핀 고리", m0["지렛대 핀 고리"], up, 10.0)]
    path = X.assembly([S["뒤판"], S["바닥판"]], todo)
    m2 = movers(ASM, 2)
    path.append(("바깥 홈에 핀 옮겨 꽂기", X.slide_in(m2["지렛대 핀"], [S["뒤판"], S["본"], m2["지렛대"], m2["물푸개"]], up, 30.0)))
    path.append(("바깥 홈에서 연결봉 끼우기", X.slide_in(m2["연결봉"], [m2["지렛대"], m2["물푸개"], m2["지렛대 핀"], m2["물푸개 핀"]], up, 20.0)))
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 앞에서 끼울 때, 홈을 바꿔 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")

    ctr = np.array([-10.0, 95.0, Z1])
    eye = tuple(ctr + 50.0 * (np.array([0.35, 1.70, 6.3]) - np.array([0.35, 1.65, 0.0])))
    loc = lambda o, a, p: (o[0] + rot2(p, a)[0], o[1] + rot2(p, a)[1])           # noqa: E731
    items = {
        "물푸개": lambda t: [(*loc(O, state(t)["psi"], rot2(p, TILT)), Z1 + 0.05) for p in ((30, 4), (40, -5), (55, 3), (65, -5), (75, 0))],
        "지렛대": lambda t: [(*loc(L, t, p), Z1 + 0.05) for p in ((-16, 4), (-44, 4), (-44, -4), (Q2[0], -16), (26, 8), (12, 8))],
        "연결봉": lambda t: [(*loc(state(t)["S"], state(t)["pit"], (u, v)), ZP1 + 0.05) for u in (10, 19, 28) for v in (-3.0, 3.0)],
        "낮은 물 금": lambda t: [(x, PIT_Y - 10.0, PAN_T) for x in range(-36, 40, 8)],
    }
    got = X.seen(items, lambda t: [*movers(t).values(), S["본"]], POSES[::2], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    lens_ok = all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 꼬치가 고리를 지남, 핀이 부품 속 7 mm 이상, 고리 개수", lens_ok and Z_AX[1] >= ZR[1] and Z_PIN[1] >= ZPR[1] and Z1 - PIN_SINK >= 7.0 and RINGS == {2: 4},
             f"{CUT_TXT}. 앞 끝 높이 축 {Z_AX[1]:g}, 핀 {Z_PIN[1]:g}, 멈춤 {Z_PEG[1]:g} mm. 핀이 부품 속 {Z1 - PIN_SINK:.1f} mm. 고리 2 mm 4개")
    used = {}
    for t_ in Tx:
        if t_ is Tx[0]:
            t_ = t_.split("새긴 본을")[1]
        for len_, cnt in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(len_)] = used.get(int(len_), 0) + int(cnt)
    want = {}
    for s_ in SKEWERS:
        want[s_["len"]] = want.get(s_["len"], 0) + s_["count"]
    texts = [GUIDE["principle"], GUIDE["note"], *Tx, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [q for q in X.Rows.BAD + ("뉴턴", "파스칼") if any(q in t_ for t_ in texts)]
    hset = set(re.findall(r"\b[A-U]\d+\b", " ".join(Tx)))
    ok = not wrong and used == want and 4 <= len(Tx) <= 8 and hset == set(hole_names)
    rows.add("학생 글: 기호·어려운 단위 없음, 꼬치 길이·개수와 구멍 이름이 표와 같음, 단계 4~8개", ok, "맞음" if ok else f"틀림 {wrong} {used} {want} {hset}")
    X.Rows.build(rows, cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
def panel_fig(f):
    f.path(panel_plan(), "#f1f5f9", "#64748b", 1.0)
    f.path(engraving(), "#60a5fa", "none", 0)
    for c in peg_xy():
        f.path(disc(c, 6.0), "#dbe3ec", "#64748b", 0.9)
        f.skewer_end(*c, name="")


def ring_fig(f, p):
    f.path(disc(p, K.RING_OD / 2), "#99d6cc", "#0f766e", 1.0)
    f.skewer_end(*p, name="")


def plans(lam, n=1):
    s = state(lam, n)
    return dict(scoop=mv(scoop_plan(), s["psi"], O), marks=mv(scoop_marks(), s["psi"], O), lever=mv(lever_plan(), lam, L),
                lmarks=mv(lever_marks(), lam, L), knob=disc((L[0] + rot2((KNOB_AT, 0), lam)[0], L[1] + rot2((KNOB_AT, 0), lam)[1]), KNOB_R),
                pit=mv(pit_plan(), s["pit"], s["S"]), S=s["S"], Q=s["Q"])


def draw_mech(f, g):
    f.printed(g["scoop"], 0.95)
    f.path(g["marks"], "#334155", "none", 0)
    f.printed(g["lever"], 0.95)
    f.path(g["lmarks"], "#334155", "none", 0)
    f.path(g["knob"], "#fde68a", "#92400e", 1.0)
    f.printed(g["pit"], 0.95)


def draw_assembly():
    f = K.Fig(1400, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 정면에서 본 모습", "h", "start", px=True)
    f.text(20, 52, "손잡이를 누르면 연결봉이 물푸개를 들어 올려요. 흐린 선은 손잡이를 다 누른 자리와 다 든 자리예요(1번 홈).", "s", "start", px=True)
    f.at(700, 900, 4.3)
    f.board()
    f.path(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    panel_fig(f)
    for lam in (-LAM, LAM):
        s = state(lam)
        f.path(mv(scoop_outline(), s["psi"], O), "none", "#64748b", 1.0)
    g = plans(ASM)
    draw_mech(f, g)
    for p in (O, L, g["S"], g["Q"]):
        ring_fig(f, p)
    f.skewer_end(*ST, name="")
    for h, p, off in ((H_O, O, (-9, -10)), (H_L, L, (-4, 14)), (H_STOP, ST, (0, -18))):
        f.text(p[0] + off[0], p[1] + off[1], h, "hn")
    f.label(8, 56, 122, 46, "물푸개", "start", "s")
    f.label(O[0] - 4, O[1] + 4, -122, 82, "돌쩌귀", "end", "s")
    f.label((g["S"][0] + g["Q"][0]) / 2, (g["S"][1] + g["Q"][1]) / 2, -122, 108, "연결봉", "end", "s")
    f.label(L[0] - 20, L[1] + 5, -122, 164, "지렛대", "end", "s")
    f.label(L[0] + Q2[0], L[1] + Q2[1], -122, 132, "2번 홈(바깥)", "end", "s")
    f.label(g["Q"][0] + 2, g["Q"][1], 122, 112, "1번 홈(안쪽)", "start", "s")
    f.label(L[0] + KNOB_AT, L[1] - 3, 122, 134, "손잡이", "start", "s")
    f.label(ST[0], ST[1] + 2, 122, 168, "멈춤 꼬치", "start", "s")
    f.label(30, PIT_Y - 10, 122, 24, "낮은 물(웅덩이)", "start", "s")
    f.label(-96, CH_Y, -122, 40, "높은 물길", "end", "s")
    f.text(-10, -10, f"흔들림: 1번 홈 {SWING[1]:.0f}도, 2번 홈 {SWING[2]:.0f}도 (지렛대는 똑같이 위아래 {LAM:.0f}도씩)", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1300, 960)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)
    f.at(350, 750, 3.0)
    f.text(340, 75, f"본(두께 {PAN_T:g}, 꼬치 자리 높이 {BOSS_Z:g})", "t", "middle", px=True)
    panel_fig(f)
    for c in (O, L, ST):
        f.path(disc(c, K.FIT_D / 2), "#ffffff", "#334155", 0.8)
    f.dimension(PANEL[0], PANEL[1] - 6, PANEL[2], PANEL[1] - 6, f"{PANEL[2] - PANEL[0]:g}", (0, 14))
    f.dimension(PANEL[2] + 6, PANEL[1], PANEL[2] + 6, PANEL[3], f"{PANEL[3] - PANEL[1]:g}", (18, 0))
    f.at(850, 260, 3.6)
    f.text(940, 75, f"물푸개(두께 {Z1 - Z0:g})", "t", "middle", px=True)
    f.printed(scoop_plan(), 1.0)
    f.path(scoop_marks(), "#334155", "none", 0)
    f.dimension(0, -23, A[0], -23, f"{A[0]:g}(축에서 핀, 가로)", (0, 14))
    f.dimension(92, 0, 92, A[1], f"{A[1]:g}", (16, 0))
    f.at(1100, 560, 3.6)
    f.text(940, 415, f"지렛대(두께 {Z1 - Z0:g}, 손잡이 앞 끝 {KNOB_TOP - Z0:.1f})", "t", "middle", px=True)
    f.printed(lever_plan(), 1.0)
    f.path(lever_marks(), "#334155", "none", 0)
    f.path(disc((KNOB_AT, 0), KNOB_R), "#fde68a", "#92400e", 1.0)
    f.dimension(Q1[0], 18, 0, 18, f"{-Q1[0]:g}", (0, -8))
    f.dimension(Q2[0], 30, 0, 30, f"{-Q2[0]:g}(축에서 2번 홈)", (0, -8))
    f.at(850, 805, 4.5)
    f.text(940, 750, f"연결봉(두께 {ZP1 - ZP0:g})", "t", "middle", px=True)
    f.printed(pit_plan(), 1.0)
    f.dimension(0, -12, LP, -12, f"{LP:.1f}(핀 사이)", (0, 12))
    K.notes(f, 900, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 4개.",
                     "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    Tx = GUIDE["steps"]
    g, g2 = plans(ASM, 1), plans(ASM, 2)
    pan = panel_plan()
    ax = [H_O, H_L, H_STOP]
    rings = lambda ps: unary_union([disc(p, K.RING_OD / 2) for p in ps])         # noqa: E731
    pins = lambda ps: unary_union([disc(p, K.SKEWER_D / 2) for p in ps])         # noqa: E731
    both = [g["scoop"], g["lever"], g["knob"]]
    steps = [
        dict(cap=Tx[0], new=[pan], sk=H_PEG, text=[(-20, 100, f"15 mm 꼬치 {len(H_PEG)}개")]),
        dict(cap=Tx[1], old=[pan], sk_old=H_PEG, sk=ax, text=[(-20, 100, "20 mm 2개, 15 mm 1개")]),
        dict(cap=Tx[2], old=[pan], sk_old=[*H_PEG, *ax], new=[*both, rings((O, L))], text=[(40, 60, "2 mm 고리 2개")]),
        dict(cap=Tx[3], old=[pan, *both], sk_old=[*H_PEG, *ax], new=[pins((g["S"], g["Q"]))], text=[(40, 100, "20 mm 핀 2개")]),
        dict(cap=Tx[4], old=[pan, *both], sk_old=[*H_PEG, *ax], new=[g["pit"], rings((g["S"], g["Q"]))], text=[(40, 100, "2 mm 고리 2개")]),
        dict(cap=Tx[5], old=[pan, *both, g["pit"]], sk_old=[*H_PEG, *ax], arrows=[(60, 150, 60, 132), (20, 40, 20, 62)], text=[(50, 100, "손잡이를 눌러요")]),
        dict(cap=Tx[6], old=[pan, g2["scoop"], g2["lever"], g2["knob"]], sk_old=[*H_PEG, *ax], new=[g2["pit"], rings((g2["S"], g2["Q"]))], text=[(30, 100, "2번 홈")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 정면에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    S, m, m2 = statics(), movers(ASM), movers(ASM, 2)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk = lambda n, at, solid: dict(kind="skewer", len=n, at=at, solid=solid)          # noqa: E731
    rg = lambda solid: dict(kind="ring", t=2, solid=solid)                             # noqa: E731
    return dict(turn=0, view=dict(az=20, el=14), steps=[
        dict(text=Tx[0], add=[pr("panel", S["본"]), *[sk(SK_PEG, h, S[f"본 꼬치 {h}"]) for h in H_PEG]]),
        dict(text=Tx[1], add=[sk(SK_AX, H_O, S["돌쩌귀 꼬치"]), sk(SK_AX, H_L, S["지렛대 꼬치"]), sk(SK_PEG, H_STOP, S["멈춤 꼬치"])]),
        dict(text=Tx[2], add=[pr("scoop", m["물푸개"]), pr("lever", m["지렛대"]), rg(S["돌쩌귀 고리"]), rg(S["지렛대 고리"])]),
        dict(text=Tx[3], add=[sk(SK_PIN, "물푸개", m["물푸개 핀"]), sk(SK_PIN, "지렛대", m["지렛대 핀"])]),
        dict(text=Tx[4], add=[pr("pitman", m["연결봉"]), rg(m["물푸개 핀 고리"]), rg(m["지렛대 핀 고리"])]),
        dict(text=Tx[5], add=[]),
        dict(text=Tx[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
