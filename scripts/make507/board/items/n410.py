# 410 이등분 게이지 — 출력만으로 만들기
# 붙박이 뺨(가로대와 한 몸)과 미끄러지는 뺨에 길이가 같은 팔을 하나씩 걸고, 두 팔을 마디(꼬치)로 이어요.
# 두 팔 길이가 같고 팔의 축이 두 뺨 안쪽 면에서 같은 거리라, 마디는 뺨 사이가 얼마든 늘 두 뺨의 한가운데에 있어요.
# 움직이는 뺨의 긴 홈(뒤판 꼬치 둘)은 뺨이 기울지 않게 할 뿐, 마디를 가운데로 데려오는 것은 두 팔이에요.
# 원본은 게이지를 물건 위로 끌지만, 여기서는 게이지를 눕힌 뒤판에 두고 물건(토막)을 두 뺨 사이로 밀어요.
# 원본: src/mm507/models/m410.ts, 설계표 docs/mm507-sheets/410.md.
# 좌표(mm): 눕힌 뒤판을 위에서 본 것. x 오른쪽, y 먼 쪽, z 위(뒤판 앞면 = 0). g = 두 뺨 안쪽 면 사이.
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

NO = 410
NAME = "이등분 게이지"
MODEL = "m410"

# ═════════════════ 크기와 자리 ═════════════════
L = 50.0                                              # 팔의 핀 사이(둘 같음)
E = 7.5                                               # 팔의 축이 뺨 안쪽 면에서 들어간 거리(두 뺨 같음)
YF = 29.0                                             # 붙박이 뺨의 안쪽 면
PX = -10.0                                            # 두 축의 x
WIDTHS = (55.0, 65.0, 75.0)                           # 재어 볼 토막의 너비
G_LO, G_HI = 54.0, 75.4                               # 멈춤(긴 홈의 두 끝)
CT = 10.0                                             # 뺨, 가로대 두께
AW, AT = 12.0, 7.0                                    # 팔 폭, 두께
Z1A, Z1B = CT + 0.3, CT + 0.3 + AT                    # 아래 팔
Z2A, Z2B = Z1B + 0.3, Z1B + 0.3 + AT                  # 위 팔
SINK = 3.0                                            # 축 꼬치가 박히는 막힌 구멍 바닥
BLOCK_T, BLOCK_LEN = 6.0, 60.0
CHEEK_X0, CHEEK_X1 = -55.0, PX + 8.0                  # 뺨의 왼쪽, 오른쪽 끝(축에서 8 mm: 팔과 뺨 모서리 사이에 손가락이 안 들어감)
RAIL_X0, RAIL_X1 = -87.0, -59.0                       # 가로대(붙박이 뺨과 한 몸)
RAIL_Y1 = 117.0
FIX_X1 = 48.0                                         # 붙박이 뺨의 오른쪽 끝(토막이 닿는 긴 면)
FIX_Y0 = 13.0                                         # 붙박이 뺨의 아래 끝(바닥판 윗면 8 위, 조립 순서 그림의 뒤판 안)
DEPTH = 62.0                                          # 움직이는 뺨의 앞뒤 길이
SLOT_X = -30.0
PEG_M = ("H10", "H13")                                # 긴 홈이 걸리는 꼬치(y 110, 140)
PEG_F = ("C1", "D1", "H1", "I1", "K1", "L1", "M1", "N1", "O1", "C8", "C9", "D9", "C10", "D10")               # 붙박이 뺨과 가로대를 붙드는 꼬치
KX, KY = -41.0, 44.0                                  # 손잡이(움직이는 뺨의 제 좌표)
KNOB_R, KNOB_TOP = 7.0, 40.0

SK_PEG, SK_Q1, SK_Q2, SK_J = 15, 20, 25, 25
Z_PEG = (-K.BOARD_T, -K.BOARD_T + SK_PEG)             # 뺨 윗면 아래
Z_Q1 = (SINK, SINK + SK_Q1)
Z_Q2 = (SINK, SINK + SK_Q2)
Z_J = (BLOCK_T + 0.5, BLOCK_T + 0.5 + SK_J)           # 뾰족 끝이 토막 윗면에서 0.5 위
BOSS_R = 5.0

RINGS = {2: 4}
BUY = []
SKEWERS = [dict(len=SK_PEG, count=len(PEG_F) + len(PEG_M), use=f"붙박이 뺨과 가로대 붙들기 {len(PEG_F)}개, 움직이는 뺨의 길잡이 {len(PEG_M)}개", at=[*PEG_F, *PEG_M]),
           dict(len=SK_Q1, count=1, use="붙박이 뺨의 팔 축", at=[]),
           dict(len=SK_Q2, count=2, use="움직이는 뺨의 팔 축 1개, 두 팔의 마디(뾰족 끝) 1개", at=[])]


# ═════════════════ 자세 ═════════════════
def beta(g):
    """팔이 뺨 안쪽 면과 이루는 각(라디안)"""
    return math.asin((g + 2 * E) / (2 * L))


def q1():
    return (PX, YF - E)


def q2(g):
    return (PX, YF + g + E)


def joint(g):
    return (PX + L * math.cos(beta(g)), YF + g / 2)


# ═════════════════ 평면 윤곽 ═════════════════
def rr(x0, y0, x1, y1, r=2.0):
    return box(x0, y0, x1, y1).buffer(-r).buffer(r, 16)


def fixed_plan():
    """붙박이 뺨 + 가로대(ㄴ 자)"""
    return unary_union([rr(RAIL_X0, FIX_Y0, FIX_X1, YF), rr(RAIL_X0, FIX_Y0, RAIL_X1, RAIL_Y1), box(RAIL_X1 - 3.0, FIX_Y0 + 3.0, RAIL_X1 + 3.0, YF)])


def slot_local():
    """긴 홈(움직이는 뺨의 제 좌표). 두 끝이 멈춤: 먼 쪽 꼬치는 G_LO, 가까운 쪽 꼬치는 G_HI 에서 닿음"""
    y_near, y_far = K.hole(PEG_M[0])[1], K.hole(PEG_M[1])[1]
    return LineString([(SLOT_X, y_near - YF - G_HI), (SLOT_X, y_far - YF - G_LO)]).buffer(K.FIT_D / 2 + 0.15, 32)


def move_body():
    return rr(CHEEK_X0, 0.0, CHEEK_X1, DEPTH)


@lru_cache(None)
def move_local_plan():
    return move_body().difference(slot_local())


def move_plan(g):
    return affinity.translate(move_local_plan(), 0.0, YF + g)


def arm_local_plan():
    return LineString([(0.0, 0.0), (L, 0.0)]).buffer(AW / 2, 32)


def arm_plan(k, g):
    b = math.degrees(beta(g))
    return affinity.translate(affinity.rotate(arm_local_plan(), b if k == 0 else -b, origin=(0, 0)), *(q1() if k == 0 else q2(g)))


def block_plan(w, cx=10.0):
    return box(cx - BLOCK_LEN / 2, YF, cx + BLOCK_LEN / 2, YF + w)


def block_line(w, cx=10.0):
    return box(cx - BLOCK_LEN / 2 - 1, YF + w / 2 - 0.6, cx + BLOCK_LEN / 2 + 1, YF + w / 2 + 0.6)


# ═════════════════ 입체 ═════════════════
def cyl(d, z0, z1, x=0.0, y=0.0):
    return mf.Manifold.cylinder(float(z1 - z0), d / 2, d / 2, 48).translate((x, y, z0))


@lru_cache(None)
def fixed_solid():
    m = K.prism(fixed_plan(), 0.0, CT)
    m = m - K.prism(unary_union([K.fit_hole(*K.hole(h)) for h in PEG_F]), -1.0, CT + 1.0)
    return m - K.prism(K.fit_hole(*q1()), SINK, CT + 1.0)


@lru_cache(None)
def move_local_solid():
    m = K.prism(move_local_plan(), 0.0, CT) + K.prism(Point(PX, E).buffer(BOSS_R, 64), CT - 0.5, Z1B)
    m = m - K.prism(K.fit_hole(PX, E), SINK, Z1B + 1.0)
    prof = [(0.0, CT - 0.5), (KNOB_R, CT - 0.5), (KNOB_R, KNOB_TOP - 1.0), (KNOB_R - 1.0, KNOB_TOP), (0.0, KNOB_TOP)]
    return m + K.CM.cross_section(Polygon(prof)).revolve(64).translate((KX, KY, 0.0))


def move_solid(g):
    return move_local_solid().translate((0.0, YF + g, 0.0))


@lru_cache(None)
def arm_local():
    m = K.prism(arm_local_plan(), 0.0, AT)
    return m - K.prism(unary_union([K.turn_hole(0.0, 0.0), K.turn_hole(L, 0.0)]), -1.0, AT + 1.0)


def arm_solid(k, g):
    b = math.degrees(beta(g))
    return arm_local().rotate((0.0, 0.0, b if k == 0 else -b)).translate((*(q1() if k == 0 else q2(g)), Z1A if k == 0 else Z2A))


@lru_cache(None)
def block_local(w):
    """재어 볼 토막(제 좌표: 가운데가 원점). 윗면에 한가운데 금"""
    m = K.prism(box(-BLOCK_LEN / 2, -w / 2, BLOCK_LEN / 2, w / 2), 0.0, BLOCK_T)
    return m - K.prism(box(-BLOCK_LEN / 2 - 1, -0.6, BLOCK_LEN / 2 + 1, 0.6), BLOCK_T - 1.0, BLOCK_T + 1.0)


def block_solid(w, cx=10.0):
    return block_local(w).translate((cx, YF + w / 2, 0.0))


@lru_cache(None)
def board_solid():
    plate = K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]), -K.BOARD_T, 0.0)
    return plate - K.prism(unary_union([K.fit_hole(x, y) for x, y in K.all_holes()]), -10.0, 1.0)


def stick(p, z0, z1):
    return cyl(K.SKEWER_D, z0, z1, *p)


def ring_at(p, z0):
    g = Point(*p).buffer(K.RING_OD / 2, 64).difference(Point(*p).buffer(K.RING_D / 2, 64))
    return K.prism(g, z0, z0 + 2.0)


def fixed_sticks():
    return {f"꼬치 {h}": stick(K.hole(h), *Z_PEG) for h in (*PEG_F, *PEG_M)}


def statics():
    return {"뒤판": board_solid(), "붙박이 뺨": fixed_solid(), **fixed_sticks(), "붙박이 축": stick(q1(), *Z_Q1), "붙박이 고리": ring_at(q1(), Z1B)}


def movers(g):
    j = joint(g)
    return {"움직이는 뺨": move_solid(g), "아래 팔": arm_solid(0, g), "위 팔": arm_solid(1, g), "움직이는 축": stick(q2(g), *Z_Q2), "움직이는 고리": ring_at(q2(g), Z2B),
            "마디 꼬치": stick(j, *Z_J), "마디 밑 고리": ring_at(j, Z1A - 2.0), "마디 위 고리": ring_at(j, Z2B)}


# ═════════════════ 셈: 손 힘·잠김 ═════════════════
def push_model(g, mu, sense, dev, who, load=1.0, mass=0.040, big=None):
    """손잡이(who="손잡이") 또는 마디(who="마디")를 밀어 뺨 사이를 넓히거나(sense 1) 좁힘(-1), dev 도 비스듬히.
    마디에는 움직임을 막는 1 뉴턴 짐. 팔은 두 핀 방향의 힘만 전하고 핀 마찰은 따로 막는 힘으로 셈. 움직이는 뺨은 홈 속 꼬치 둘이 옆에서 받침.
    돌려줌: 필요한 손 힘 N(못 움직이면 무한)"""
    b = beta(g)
    u1, u2 = np.array([math.cos(b), math.sin(b)]), np.array([math.cos(b), -math.sin(b)])
    vj = sense * np.array([-math.tan(b), 1.0]) / math.hypot(math.tan(b), 1.0)      # 마디가 가는 쪽
    y1, y2 = (K.hole(h)[1] - YF - g for h in PEG_M)
    base = np.array([0.0, float(sense)]) if who == "손잡이" else vj
    a = math.radians(dev)
    d = np.array([base[0] * math.cos(a) - base[1] * math.sin(a), base[0] * math.sin(a) + base[1] * math.cos(a)])

    def left(F):
        """뺨을 움직이는 힘에서 막는 힘을 뺀 것"""
        W = -load * vj + (F * d if who == "마디" else 0.0)                          # 마디에 걸리는 바깥 힘
        T1, T2 = np.linalg.solve(np.stack([u1, u2], 1), -W)
        f2 = -T2 * u2                                                              # 위 팔이 움직이는 뺨에 주는 힘
        drag = mu * (K.SKEWER_D / 2) * 2 * (abs(T1) + abs(T2)) / (2 * L * math.cos(b))     # 핀 셋의 마찰(일로 셈)
        forces = [(f2, (PX - SLOT_X, E))]
        if who == "손잡이":
            forces.append((F * d, (KX - SLOT_X, KY)))
        sx = sum(f[0] for f, _ in forces)
        sm = sum(r[0] * f[1] - r[1] * f[0] for f, r in forces)
        R1, R2 = np.linalg.solve(np.array([[1.0, 1.0], [-y1, -y2]]), np.array([-sx, -sm]))
        push = sum(f[1] for f, _ in forces) * sense
        return push - mu * (abs(R1) + abs(R2)) - drag - mu * mass * 9.81
    if big is not None:
        return left(big)
    lo, hi = 0.0, 1.0
    while left(hi) < 0:
        hi *= 2
        if hi > 2000:
            return float("inf")
    for _ in range(40):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if left(m) < 0 else (lo, m)
    return hi


def lock_mu(g, sense, dev, who):
    """아주 센 힘(1000 N)으로도 안 움직이기 시작하는 마찰"""
    ok = lambda mu: push_model(g, mu, sense, dev, who, big=1000.0) > 0     # noqa: E731
    if ok(2.0):
        return 2.0
    lo, hi = 0.0, 2.0
    for _ in range(30):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if ok(m) else (lo, m)
    return lo


WHOS = ("손잡이", "마디")
GS = tuple(float(v) for v in np.linspace(55.0, 75.0, 9))
DEVS = (-15.0, 0.0, 15.0)


def hand_table():
    lab = lambda s, d: f"{'넓힐' if s > 0 else '좁힐'} 때 {abs(d):g}도 {'왼쪽' if d < 0 else '오른쪽' if d > 0 else '곧게'}"     # noqa: E731
    return {w: {mu: {lab(s, d): min(999.0, max(push_model(g, mu, s, d, w) for g in GS)) for s in (-1, 1) for d in DEVS} for mu in (0.2, 0.3, 0.5)} for w in WHOS}


def lock_table():
    return {w: {f"사이 {g:g} mm {'넓힐' if s > 0 else '좁힐'} 때 {d:g}도": lock_mu(g, s, d, w) for g in (55.0, 65.0, 75.0) for s in (-1, 1) for d in DEVS} for w in WHOS}


# ═════════════════ 끼임 ═════════════════
PIN_R = 11.0


def pinch_bodies(e, w=0.0):
    fat = lambda g: g.buffer(e) if e else g                                      # noqa: E731
    disc = lambda p, d: fat(Point(*p).buffer(d / 2, 24))                         # noqa: E731
    out = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
           "붙박이 뺨": ("fix", fat(fixed_plan()), CT), "붙박이 고리": ("fix", disc(q1(), K.RING_OD), Z_Q1[1]),
           "움직이는 뺨": ("a", fat(move_local_plan()), CT), "손잡이": ("a", disc((KX, KY), 2 * KNOB_R), KNOB_TOP),
           "움직이는 고리": ("a", disc((PX, E), K.RING_OD), Z_Q2[1]),
           "아래 팔": ("c1", fat(arm_local_plan()), Z1B), "위 팔": ("c2", fat(arm_local_plan()), Z2B),
           "마디 고리": ("j", disc((0.0, 0.0), K.RING_OD), Z_J[1])}
    for h in (*PEG_F, *PEG_M):
        out[f"꼬치 {h}"] = ("fix", disc(K.hole(h), K.SKEWER_D), Z_PEG[1])
    if w:
        out["토막"] = ("fix", fat(box(-BLOCK_LEN / 2 + 10.0, YF, BLOCK_LEN / 2 + 10.0, YF + w)), BLOCK_T)
    return out


def poses_of(g):
    b = math.degrees(beta(g))
    return {"a": (0.0, (0.0, YF + g)), "c1": (b, q1()), "c2": (-b, q2(g)), "j": (0.0, joint(g))}


SAME = "팔 길이와 축 자리는 꼬치 사이라 윤곽 오차에 안 바뀜"


def cheek_path(who, w):
    name = f"{'손잡이' if who == '손잡이' else '마디'}를 밀어 뺨 사이 바꾸기" + (f"(토막 {w:g})" if w else "(토막 없이)")
    hand = [("a", (KX, KY))] if who == "손잡이" else [("c1", (L, 0.0))]
    return X.Path(name, lambda g, e: poses_of(g), (w + 0.05) if w else G_LO, G_HI, "swing", hand=hand, same=SAME)


def pinch_plays():
    ends = lambda g: [(0.0, g, 0.0), (0.0, -g, 0.0), (0.0, 0.0, g), (0.0, 0.0, -g)]       # noqa: E731
    return {"a": ends(0.2), "c1": ends(0.2), "c2": ends(0.2), "j": ends(0.2)}


def pinch_skip():
    return {frozenset(("아래 팔", "붙박이 고리")): "제 축에 끼운 꼬치와 고리", frozenset(("위 팔", "움직이는 고리")): "제 축에 끼운 꼬치와 고리",
            frozenset(("아래 팔", "마디 고리")): "제 축에 끼운 꼬치와 고리", frozenset(("위 팔", "마디 고리")): "제 축에 끼운 꼬치와 고리"}


PINNED = (("붙박이 뺨", "아래 팔"), ("움직이는 뺨", "위 팔"), ("아래 팔", "위 팔"))


def pin_skip():
    return {**pinch_skip(), **{frozenset(p): "핀으로 이어진 짝: 따로 셈" for p in PINNED}}


def cheek_solids(w):
    def fn(path, t, e):
        g = min(max(t, (w + 0.05) if w else G_LO), G_HI)
        return [*statics().values(), *movers(g).values(), *([block_solid(w)] if w else [])]
    return fn


class BlockPinch(X.Pinch):
    """토막이 낀 짝만 셈. 다른 짝은 토막 없는 길(54에서 75.4)이 같은 움직임을 모두 지남(토막 댄 길은 그 가운데 한 토막). 토막이 없는 쪽이 손가락이 더 자유로워 더 엄함"""

    def units(self):
        return [u for u in super().units() if "토막" in u[3:5]]


@lru_cache(None)
def nip(who, w):
    return (BlockPinch if w else X.Pinch)(lambda e: pinch_bodies(e, w), [cheek_path(who, w)], plays=pinch_plays(), skip=pin_skip(), rules=True, confirm=X.no_finger(cheek_solids(w)))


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


PINS = (((PX, YF - E), (0.0, 0.0)), ((PX, E), (0.0, 0.0)), ((L, 0.0), (L, 0.0)))      # 짝마다 (첫 몸의 핀, 둘째 몸의 핀) 제 좌표


@lru_cache(None)
def pin_pinch(i, who, cut=True):
    """핀 짝 i(몸은 그 둘뿐, 길은 토막 없는 54에서 75.4: 토막 댄 길을 모두 담음). cut=False 면 핀 둘레를 안 자르고 통째로"""
    a, b = PINNED[i]

    def bodies(e):
        all_ = pinch_bodies(e)
        return {a: all_[a], b: all_[b]}
    groups = {bodies(0.0)[a][0], bodies(0.0)[b][0]}
    plays = {g: v for g, v in pinch_plays().items() if g in groups}
    Q = X.Pinch(bodies, [cheek_path(who, 0.0)], plays=plays, rules=True, confirm=X.no_finger(cheek_solids(0.0)))
    if cut:
        for er in Q.errors:
            for nm, pin in zip((a, b), PINS[i]):
                Q._S[nm, er] = PinShape(Q.body(er)[nm][1], pin)
    return Q


# 토막을 손으로 밀어 넣고 빼기: 뺨은 토막 너비에서 0.2 넓게 선 채
CX0, CX1 = -18.0, 40.0


def block_bodies(e, w):
    fat = lambda g: g.buffer(e) if e else g                                      # noqa: E731
    g = w + 0.2
    pose = poses_of(g)
    out = {}
    for nm, (grp, shp, top) in pinch_bodies(e, 0.0).items():
        if grp != "fix":
            ang, at = pose[grp]
            shp = affinity.translate(affinity.rotate(shp, ang, origin=(0, 0)), *at)
        out[nm] = ("fix", shp, top)
    out["토막"] = ("b", fat(box(-BLOCK_LEN / 2, YF, BLOCK_LEN / 2, YF + w)), BLOCK_T)
    return out


@lru_cache(None)
def nip_block(w):
    path = X.Path(f"토막 {w:g} 을 밀어 넣고 빼기", lambda t, e: {"b": (0.0, (t, 0.0))}, CX0, CX1, "swing", hand=[("b", (BLOCK_LEN / 2, YF + w / 2))],
                  same="토막이 곧게 가는 길은 손이 정함")
    ends = [(0.0, 0.0, 0.1), (0.0, 0.0, -0.1)]

    def solids(p, t, e):
        return [*statics().values(), *movers(w + 0.2).values(), block_solid(w, min(max(t, CX0), CX1))]
    return X.Pinch(lambda e: block_bodies(e, w), [path], plays={"b": ends}, rules=True, confirm=X.no_finger(solids))


# ═════════════════ 학생 글 ═════════════════
CUT_TXT = f"15 mm {len(PEG_F) + len(PEG_M)}개, 20 mm 1개, 25 mm 2개"
GUIDE = dict(
    principle=f"두 팔은 길이가 같고, 팔을 거는 축은 두 뺨의 안쪽 면에서 똑같이 {E:g} mm 들어가 있어요. 그래서 두 축과 마디를 이으면 늘 두 변의 길이가 같은 세모가 되고, "
              "마디는 두 축의 꼭 가운데 높이에 있어요. 뺨을 벌리면 세모가 납작해지고 좁히면 뾰족해지지만, 마디는 늘 두 뺨의 한가운데예요.",
    steps=[
        f"지름 5 mm 대나무 꼬치를 {CUT_TXT}로 잘라요. 자른 끝은 사포로 다듬고, 25 mm 하나는 한쪽 끝을 뾰족하게 깎아요. 뒤판은 바닥판에서 빼서 구멍 면이 위를 보게 책상에 눕혀요.",
        f"붙박이 뺨(긴 가로대가 달린 ㄴ 자)을 올려 15 mm 꼬치 {len(PEG_F)}개를 {', '.join(PEG_F)} 구멍에 꽂아 끝까지 눌러요. 뺨의 작은 구멍에는 20 mm 꼬치 1개를 바닥까지 꽂아요.",
        f"움직이는 뺨(손잡이가 있는 판)을 긴 홈이 {', '.join(PEG_M)} 구멍 위에 오게 놓고, 15 mm 꼬치 2개를 홈을 지나 끝까지 눌러요. 솟은 턱의 구멍에는 25 mm 꼬치 1개를 바닥까지 꽂아요.",
        "두 팔을 마디에서 먼저 이어요. 뾰족하게 깎은 25 mm 꼬치에 2 mm 고리 1개를 뾰족한 끝에서 2 mm 위까지 끼우고, 뾰족한 끝이 아래로 가게 두 팔의 한쪽 구멍을 지나게 한 뒤 위에도 고리 1개를 눌러요. 팔이 잘 돌아야 해요.",
        "아래 팔의 남은 구멍은 붙박이 뺨의 꼬치에, 위 팔의 남은 구멍은 움직이는 뺨의 꼬치에 걸어요. 뺨을 조금 밀고 당기면서 맞춰요. 두 꼬치 끝에도 2 mm 고리를 하나씩 눌러요.",
        "토막 하나를 두 뺨 사이에 놓고, 손잡이로 움직이는 뺨을 토막에 살짝 닿게 밀어요. 마디의 뾰족 끝이 토막의 가운데 금 바로 위에 있는지 위에서 내려다봐요.",
        "토막을 왼쪽, 오른쪽으로 밀어 봐요. 뾰족 끝이 금을 따라가요. 너비가 다른 토막으로 바꿔도 끝이 여전히 금 위에 있는지 살펴봐요.",
    ],
    ask=["뺨 사이를 10 mm 넓히면 마디는 붙박이 뺨에서 몇 mm 멀어질까요? 움직이는 뺨이 간 거리와 견주어 보세요.",
         "두 팔 가운데 하나만 더 길다면, 또는 한 축만 뺨 안으로 더 들어가 있다면 마디는 어디에 있게 될까요?"],
    simplify=[
        "원본은 게이지를 물건 위로 끌어 가운데 금을 그어요. 여기서는 게이지를 뒤판에 두고 토막을 두 뺨 사이로 밀어요. 금을 긋는 대신 토막에 미리 새긴 가운데 금과 뾰족 끝을 견줘요.",
        "원본의 손나사는 만들지 않았어요. 움직이는 뺨은 손으로 토막에 대고 있어요(원본에서 한쪽 뺨을 느슨하게 두는 것과 같아요).",
        "원본의 네모 가로대 대신 붙박이 뺨에 긴 가로대를 붙였고, 움직이는 뺨은 긴 홈에 낀 꼬치 둘이 기울지 않게 잡아 줘요. 마디를 가운데로 데려오는 것은 홈이 아니라 두 팔이에요.",
        "원본의 팔보다 크게 만들었고, 뺨 사이는 54에서 75 mm 남짓까지만 바뀌어요. 옆이 곧지 않은 물건(넓어지는 판)은 다루지 않아요.",
    ],
    note="이 번호는 눕힌 뒤판에서 써요. 모든 부품은 눕힌 채 뽑아요. 팔 두 개는 꼭 같은 파일로 같이 뽑아요(길이가 같아야 해요). 움직이는 뺨이 뻑뻑하면 홈 안쪽을 사포로 조금 넓혀요.",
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
    dict(file="410-fixed.stl", label="붙박이 뺨(가로대 한 몸)", count=1, make=lambda: flat_print(fixed_solid()), pose="눕힌 채 뽑아요"),
    dict(file="410-move.stl", label="움직이는 뺨(손잡이 한 몸)", count=1, make=lambda: flat_print(move_local_solid()), pose="눕힌 채 손잡이를 위로 뽑아요"),
    dict(file="410-arm.stl", label="팔(길이가 같은 둘)", count=2, make=lambda: flat_print(arm_local()), pose="눕힌 채 둘을 한 판에 같이 뽑아요"),
    *[dict(file=f"410-block{int(w)}.stl", label=f"재어 볼 토막(너비 {w:g})", count=1, make=lambda w=w: flat_print(block_local(w)), pose="눕힌 채 금이 위로 가게 뽑아요") for w in WIDTHS],
]


# ═════════════════ 검사 ═════════════════
def check():
    rows = X.Rows()
    Tx = GUIDE["steps"]
    hole_names = [*PEG_F, *PEG_M]
    on = all(K.name_of(*K.hole(h)) == h for h in hole_names) and K.hole(PEG_M[0])[0] == SLOT_X
    fx_in = min(fixed_plan().exterior.distance(Point(*p)) for p in [*[K.hole(h) for h in PEG_F], q1()]) - K.FIT_D / 2
    mv_in = min(move_body().exterior.distance(slot_local()), move_body().exterior.distance(Point(PX, E)) - K.FIT_D / 2)
    allb = [fixed_plan().bounds, *[g_.bounds for g in (G_LO, G_HI) for g_ in (move_plan(g), arm_plan(0, g), arm_plan(1, g))], block_plan(75.0, CX0).bounds, block_plan(75.0, CX1).bounds]
    ext = (min(q[0] for q in allb), min(q[1] for q in allb), max(q[2] for q in allb), max(q[3] for q in allb))
    inside = ext[0] >= K.BOARD_X[0] and ext[1] >= K.BASE_TOP and ext[2] <= K.BOARD_X[1] and ext[3] <= K.BOARD_Y[1]
    rows.add("자리: 꼬치가 뒤판 구멍 위, 구멍 둘레 살, 부품 모두 뒤판 안(바닥판 윗면 위)", on and min(fx_in, mv_in) >= K.MIN_WALL - 0.3 and inside,
             f"구멍 {', '.join(hole_names)}. 둘레 살 붙박이 뺨 {fx_in:.1f}, 움직이는 뺨 {mv_in:.1f} mm. 가로 {ext[0]:.1f}에서 {ext[2]:.1f}, 세로 {ext[1]:.1f}에서 {ext[3]:.1f} mm")
    worst_len, worst_mid = 0.0, 0.0
    for g in np.linspace(G_LO, G_HI, 45):
        g = float(g)
        j = joint(g)
        worst_len = max(worst_len, abs(math.dist(j, q1()) - L), abs(math.dist(j, q2(g)) - L))
        face_fix, face_move = fixed_plan().bounds, move_plan(g).bounds
        worst_mid = max(worst_mid, abs(j[1] - (YF + face_move[1]) / 2))
    rows.add("요점: 뺨 사이가 바뀌어도 마디는 늘 두 뺨 안쪽 면의 한가운데, 두 팔 길이는 같음", worst_len < 1e-9 and worst_mid < 1e-6,
             f"45자세에서 팔 길이 어긋남 {worst_len:.2g} mm, 마디와 한가운데의 어긋남 {worst_mid:.2g} mm. 팔 {L:g} mm 둘, 축은 면에서 {E:g} mm 씩")
    move = joint(55.0)[0] - joint(75.0)[0]
    rows.add("눈에 보이는 움직임: 뺨 사이 55에서 75 mm 로 벌리면 마디가 10 mm 옮겨 가고 팔이 선다", move >= 10.0,
             f"마디는 뺨 쪽으로 10 mm, 오른쪽에서 왼쪽으로 {move:.1f} mm. 팔과 면의 각 {math.degrees(beta(55.0)):.0f}에서 {math.degrees(beta(75.0)):.0f}도")
    miss = max(abs(joint(w)[1] - block_line(w).centroid.y) for w in WIDTHS)
    clear = Z_J[0] - BLOCK_T
    rows.add("토막 셋: 뺨을 토막에 댄 자세에서 뾰족 끝이 가운데 금 바로 위", miss < 1e-6 and 0.3 <= clear <= 1.0,
             f"너비 {', '.join(f'{w:g}' for w in WIDTHS)} mm 에서 금과 어긋남 {miss:.2g} mm, 끝과 토막 윗면 사이 {clear:.1f} mm")
    wob = math.degrees(math.atan2(K.FIT_D + 0.3 - K.SKEWER_D, K.hole(PEG_M[1])[1] - K.hole(PEG_M[0])[1]))
    half = (CHEEK_X1 - CHEEK_X0) / 2
    rows.add("홈의 헐거움만으로 움직이는 뺨이 기우는 각이 1도 아래(이 번호에서 정한 한도)", wob <= 1.0,
             f"꼬치 둘 사이 30 mm, 홈 폭 {K.FIT_D + 0.3:.2f} mm 에서 {wob:.2f}도, 뺨 반 길이 {half:.0f} mm 끝에서 {half * math.tan(math.radians(wob)):.2f} mm")
    v, who, n = X.overlap(statics(), movers, [round(float(q), 3) for q in np.linspace(G_LO, G_HI, 23)])
    vb = max(float((block_solid(w, cx) ^ o).volume()) for w in WIDTHS for cx in np.linspace(CX0, CX1, 9) for o in [*statics().values(), *movers(w + 0.02).values()])
    rows.add("입체 겹침 0(뺨·팔·꼬치·고리·토막, 두 멈춤 사이)", v <= X.TOL_V and vb <= X.TOL_V,
             f"{n}자세 겹침 최대 {v:.4f}{(' (' + who + ')') if v > 1e-6 else ''}, 토막 셋을 밀 때 {vb:.4f} 세제곱 mm")
    near = float((move_solid(G_LO - 0.8) ^ (stick(K.hole(PEG_M[1]), *Z_PEG))).volume())
    far = float((move_solid(G_HI + 0.8) ^ (stick(K.hole(PEG_M[0]), *Z_PEG))).volume())
    rows.add("멈춤: 긴 홈의 두 끝이 꼬치에 닿음", near > 0.5 and far > 0.5, f"0.8 mm 더 좁히면 {near:.0f}, 0.8 mm 더 벌리면 {far:.0f} 세제곱 mm 막힘. 뺨 사이 {G_LO:g}에서 {G_HI:g} mm")
    rows.add("스치는 짝의 틈: 팔과 뺨 윗면, 두 팔 사이, 꼬치와 팔", Z1A - CT >= 0.3 - 1e-9 and Z2A - Z1B >= 0.3 - 1e-9 and (K.TURN_D - K.SKEWER_D) / 2 >= 0.2 - 1e-9,
             f"뺨과 아래 팔 {Z1A - CT:.1f}, 두 팔 사이 {Z2A - Z1B:.1f}, 도는 구멍 한쪽 {(K.TURN_D - K.SKEWER_D) / 2:.2f} mm")

    whos = WHOS
    ws = (0.0, *WIDTHS)
    mj = [f"nip('{w_}', {w}).run(0, 1)" for w_ in whos for w in ws if w != WIDTHS[2]]     # 토막 75 는 움직일 길이 0.35 mm: 토막 75 를 밀어 넣는 셈이 따로 있음
    bj = [f"nip_block({w}).run(0, 1)" for w in WIDTHS]
    pj = [f"pin_pinch({i}, '{w_}').run(0, 1)" for w_ in whos for i in range(len(PINNED))]
    J, cpu = X.run_jobs(__file__, [*mj, *bj, *pj])
    ws = (0.0, *WIDTHS[:2])
    lab = lambda w: f"토막 {w:g} 에 댈 때" if w else "토막 없이"        # noqa: E731
    for w_ in whos:
        for w in ws:
            j_ = f"nip('{w_}', {w}).run(0, 1)"
            r = nip(w_, w).merge([J[j_]])
            print(f"    끼임 {w_} {w}: {r['ok']} {r['F16']:.1f} {r['F10']:.1f}", file=sys.stderr)
            rows.pinch(r, f"손가락 끼임, {w_}를 밀 때({lab(w)}): " + ("토막이 낀 짝(나머지 짝은 토막 없는 길에 같은 움직임이 있음)" if w else "뒤판, 두 뺨, 가로대, 손잡이, 팔, 꼬치, 고리"))
    for w in WIDTHS:
        r = nip_block(w).merge([J[f"nip_block({w}).run(0, 1)"]])
        print(f"    끼임 토막 {w}: {r['ok']} {r['F16']:.1f} {r['F10']:.1f}", file=sys.stderr)
        rows.pinch(r, f"손가락 끼임, 토막 {w:g} 을 밀어 넣고 뺄 때")
    for w_ in whos:
        res = [pin_pinch(i, w_).merge([J[f"pin_pinch({i}, '{w_}').run(0, 1)"]]) for i in range(len(PINNED))]
        for i, (a, b) in enumerate(PINNED):
            print(f"    핀 짝 {w_} {a}~{b}: {res[i]['ok']} {res[i]['text']}", file=sys.stderr)
            rows.pinch(res[i], f"손가락 끼임, {w_}를 밀 때 핀으로 이어진 짝 {a}와 {b}(핀 둘레 반지름 {PIN_R:g} 만 뺌)")
    fg = (99.0, "")
    for g in np.linspace(G_LO, G_HI, 9):
        g = float(g)
        others = {**{n_: s for n_, s in movers(g).items() if n_ != "움직이는 뺨"}, "붙박이 뺨": fixed_solid(), **{f"토막 {w:g}": block_solid(w, CX0) for w in WIDTHS if w <= g}}
        fg = min(fg, X.finger_gap((KX, YF + g + KY), KNOB_R, KNOB_TOP, others))
    rows.add(f"손잡이: 쥔 손가락(지름 16, 앞 끝에서 15 mm)이 다른 것과 {X.FING_NEED:.1f} mm 이상, 앞 끝 60 mm 이내", fg[0] >= X.FING_NEED and KNOB_TOP <= 60.0,
             f"가장 가까운 것 {fg[1] or '없음'} {fg[0]:.1f} mm, 손잡이 끝 높이 {KNOB_TOP:g} mm")
    rows.add(*X.hand_row(hand_table(), "손 힘(핀 마찰, 홈 속 꼬치의 마찰, 뺨 밑의 마찰, 1 뉴턴 짐)"))
    rows.add(*X.lock_row(lock_table()))

    sk_w = math.pi * K.SKEWER_D ** 3 / 32
    zarm = AW * AT ** 2 / 6
    z_q1 = X.HOLD * ((Z1A + Z1B) / 2 - CT) / sk_w
    z_q2 = X.HOLD * ((Z2A + Z2B) / 2 - Z1B) / sk_w
    z_j = X.HOLD * ((Z2A + Z2B) / 2 - (Z1A + Z1B) / 2) / 2 / sk_w        # 두 팔이 서로 반대로 당기는 짝힘을 두 팔의 구멍이 반씩 받는 것으로 봄
    z_down = X.HOLD / 2 * L / zarm                                              # 토막 없이 마디를 누름: 두 팔이 반씩, 축에서 끝까지 외팔
    z_mid = X.HOLD * L / 4 / zarm
    z_side = X.HOLD * L / 4 / (AT * AW ** 2 / 6)
    z_hole = X.HOLD / ((AW - K.TURN_D) * AT)
    z_knob = X.HOLD * (KNOB_TOP - CT) / (math.pi * (2 * KNOB_R) ** 3 / 32)
    z_boss = X.HOLD * ((Z2A + Z2B) / 2 - CT) / (math.pi * (2 * BOSS_R) ** 3 / 32 * (1 - (K.FIT_D / (2 * BOSS_R)) ** 4))
    z_rail = X.HOLD * (RAIL_Y1 - YF) / (CT * (RAIL_X1 - RAIL_X0) ** 2 / 6)
    rows.stress([("붙박이 축 꼬치(팔을 옆으로 50 뉴턴)", z_q1, X.LIM_SK), ("움직이는 축 꼬치(50 뉴턴)", z_q2, X.LIM_SK), ("마디 꼬치(50 뉴턴)", z_j, X.LIM_SK),
                 ("마디를 아래로 누름(토막 없이, 두 팔이 25 뉴턴씩)", z_down, X.LIM_P), ("팔 가운데를 위에서 누름(50 뉴턴)", z_mid, X.LIM_P), ("팔 가운데를 옆으로(50 뉴턴)", z_side, X.LIM_P),
                 ("팔 구멍 둘레 당김(50 뉴턴)", z_hole, X.LIM_P), ("손잡이 뿌리(앞 끝에서 50 뉴턴)", z_knob, X.LIM_X), ("축 턱 뿌리(50 뉴턴)", z_boss, X.LIM_X), ("가로대 끝(옆에서 50 뉴턴)", z_rail, X.LIM_P)],
                note="모두 한 손 50 뉴턴으로 셈. 고리가 팔을 붙드는 힘(눌러서 팔이 들릴 때)은 셈하지 않음")
    pts = {"팔 축": [(*q1(), (Z1A + Z1B) / 2)], "뺨 안쪽 면": [(x, YF, CT / 2) for x in (CHEEK_X0, PX, FIX_X1)], "가로대 끝": [(RAIL_X1, RAIL_Y1, CT), (RAIL_X0, RAIL_Y1, CT)]}
    rows.pegs(X.anchor_pull(fixed_plan(), [K.hole(h) for h in PEG_F], pts), len(PEG_F))

    up = (0.0, 0.0, 1.0)
    g = 65.0
    mv_ = movers(g)
    fs = fixed_sticks()
    built = [board_solid()]
    todo = [("붙박이 뺨", fixed_solid(), up, 20.0), *[(f"꼬치 {h}", fs[f"꼬치 {h}"], up, 30.0) for h in PEG_F], ("붙박이 축", stick(q1(), *Z_Q1), up, 30.0),
            ("움직이는 뺨", mv_["움직이는 뺨"], up, 20.0), *[(f"꼬치 {h}", fs[f"꼬치 {h}"], up, 30.0) for h in PEG_M], ("움직이는 축", mv_["움직이는 축"], up, 30.0),
            ("마디를 이은 두 팔", mv_["아래 팔"] + mv_["위 팔"] + mv_["마디 꼬치"] + mv_["마디 밑 고리"] + mv_["마디 위 고리"], up, 30.0),
            ("붙박이 고리", ring_at(q1(), Z1B), up, 15.0), ("움직이는 고리", mv_["움직이는 고리"], up, 15.0)]
    path = X.assembly(built, todo)
    bad = max(path, key=lambda q: q[1])
    rows.add("조립 순서대로 위에서 끼울 때 걸리는 데 없음", bad[1] <= X.TOL_V, f"{len(path)}가지, 겹침 최대 {bad[1]:.4f} 세제곱 mm({bad[0]})")
    ctr = np.array([0.0, YF + 35.0, CT])
    eye = tuple(ctr + np.array([0.0, -(2.30 - 0.25), 3.55 - 0.24]) * 100.0)
    items = {
        "마디": lambda g: [(joint(g)[0] + 4 * math.cos(a), joint(g)[1] + 4 * math.sin(a), Z_J[1] + 0.05) for a in np.linspace(0, 6.2, 12)],
        "두 팔": lambda g: [(q[0] + s * (joint(g)[0] - q[0]), q[1] + s * (joint(g)[1] - q[1]), Z2B + 0.05 if q != q1() else Z1B + 0.05) for q in (q1(), q2(g)) for s in np.linspace(0.15, 0.85, 12)],
        "두 뺨의 안쪽 가장자리": lambda g: [(x, y, CT + 0.05) for y in (YF - 0.5, YF + g + 0.5) for x in np.linspace(CHEEK_X0 + 3, CHEEK_X1 - 1, 20)],
        "토막의 가운데 금": lambda g: [(x, YF + 55.0 / 2, BLOCK_T - 0.9) for x in np.linspace(-18, 38, 40)],
    }
    got = X.seen(items, lambda g: [*movers(g).values(), fixed_solid(), block_solid(55.0), *fixed_sticks().values()], [55.0, 60.0, 65.0, 70.0, 75.0], eye)
    X.seen_row(rows, got)
    X.print_rows(rows, PARTS)
    rows.add("꼬치 길이 5 mm 단위·15 이상, 외팔 40 mm 이내, 고리 개수", all(q["len"] % 5 == 0 and q["len"] >= 15 for q in SKEWERS) and RINGS == {2: 4}
             and Z_Q1[1] >= Z1B + 2.0 and Z_Q2[1] >= Z2B + 2.0 and Z_J[1] >= Z2B + 2.0 and Z_PEG[1] < CT and Z_Q2[1] <= 40,
             f"{CUT_TXT}. 앞 끝 높이 붙박이 축 {Z_Q1[1]:g}, 움직이는 축 {Z_Q2[1]:g}, 마디 {Z_J[1]:g}, 붙드는 것 {Z_PEG[1]:g} mm. 고리 2 mm 4개")
    used = {}
    for t_ in Tx[1:3]:
        for len_, cnt in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_):
            used[int(len_)] = used.get(int(len_), 0) + int(cnt)
    used[25] = used.get(25, 0) + 1                                             # 4단계의 뾰족하게 깎은 마디 꼬치 하나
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
def circle(p, d):
    return Point(*p).buffer(d / 2, 32)


def pin_fig(f, g):
    for p in (q1(), q2(g), joint(g)):
        f.path(circle(p, K.RING_OD), "#99d6cc", "#0f766e", 1.0)
        f.skewer_end(*p, name="")


def knob_fig(f, g):
    f.path(circle((KX, YF + g + KY), 2 * KNOB_R), "#fde68a", "#b45309", 1.2)


def block_fig(f, w, cx=10.0):
    f.path(block_plan(w, cx), "#e2e8f0", "#475569", 1.0)
    f.path(block_line(w, cx), "#1f2937", "none", 0)


def draw_assembly():
    f = K.Fig(1180, 960)
    f.text(20, 30, f"{NO:03d} {NAME} — 눕힌 뒤판을 위에서 본 모습(너비 65 mm 토막을 물렸을 때)", "h", "start", px=True)
    f.at(590, 870, 4.4)
    f.board(cols=("A", "U"), rows=(1, 15))
    g = 65.0
    for k in (0, 1):
        f.path(arm_plan(k, 75.0), "none", "#94a3b8", 1.0)
    f.path(move_plan(75.0), "none", "#64748b", 1.0)
    f.printed(fixed_plan(), 0.95)
    f.printed(move_plan(g), 0.95)
    block_fig(f, g)
    for k in (0, 1):
        f.path(arm_plan(k, g), "#fbbf24", "#92400e", 1.2)
    knob_fig(f, g)
    pin_fig(f, g)
    for h in (*PEG_F, *PEG_M):
        x, y = K.hole(h)
        f.skewer_end(x, y, name="")
        f.text(x, y + 4.6, h, "hn")
    j = joint(g)
    f.label(j[0], j[1], 55, 120, "마디(뾰족 끝): 늘 두 뺨 한가운데", "start", "s")
    f.label(30, j[1], 55, 75, "토막의 가운데 금", "start", "s")
    f.label(33, 15, 55, 8, "붙박이 뺨(ㄴ 자 가로대와 한 몸)", "start", "s")
    f.label(KX, YF + g + KY, 20, 150, "손잡이(움직이는 뺨)", "start", "s")
    f.label((PX + j[0]) / 2, (q1()[1] + j[1]) / 2, 55, 40, "같은 길이 팔 둘", "start", "s")
    f.label(-73, 70, -52, 70, "가로대", "start", "s")
    f.text(30, -10, "회색 선 = 뺨 사이 75 mm. 뺨을 벌리면 팔이 서고 마디는 한가운데를 따라 옮겨 가요.", "s")
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1180, 860)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품(위에서 본 모습)과 치수(mm)", "h", "start", px=True)

    def holes(pts, d=K.FIT_D):
        for x, y in pts:
            f.path(Point(x, y).buffer(d / 2, 24), "#ffffff", "#334155", 0.8)

    f.at(150 + 80 * 2.8, 560, 2.8)
    f.text(190, 70, f"붙박이 뺨(두께 {CT:g})", "t", "middle", px=True)
    f.printed(fixed_plan(), 1.0)
    holes([*[K.hole(h) for h in PEG_F], q1()])
    f.dimension(RAIL_X0 - 5, FIX_Y0, RAIL_X0 - 5, RAIL_Y1, f"{RAIL_Y1 - FIX_Y0:g}", (-16, 0))
    f.dimension(RAIL_X0, FIX_Y0 - 5, FIX_X1, FIX_Y0 - 5, f"{FIX_X1 - RAIL_X0:g}", (0, 14))
    f.at(470 + 55 * 3.0, 330, 3.0)
    f.text(550, 70, f"움직이는 뺨(두께 {CT:g}, 손잡이 높이 {KNOB_TOP - CT:g})", "t", "middle", px=True)
    f.printed(move_local_plan(), 1.0)
    f.path(circle((PX, E), 2 * BOSS_R), "#fbbf24", "#92400e", 0.9)
    holes([(PX, E)])
    f.path(circle((KX, KY), 2 * KNOB_R), "#fde68a", "#b45309", 1.2)
    f.dimension(CHEEK_X0, -6, CHEEK_X1, -6, f"{CHEEK_X1 - CHEEK_X0:g}", (0, 14))
    f.dimension(CHEEK_X1 + 5, 0, CHEEK_X1 + 5, DEPTH, f"{DEPTH:g}", (16, 0))
    f.at(820, 160, 3.4)
    f.text(905, 70, f"팔 2개(두께 {AT:g}, 폭 {AW:g})", "t", "middle", px=True)
    f.printed(arm_local_plan(), 1.0)
    holes([(0, 0), (L, 0)], K.TURN_D)
    f.dimension(0, -AW / 2 - 4, L, -AW / 2 - 4, f"{L:g}(핀 사이)", (0, 12))
    f.text(870, 420, f"재어 볼 토막(길이 {BLOCK_LEN:g}, 높이 {BLOCK_T:g}, 가운데 금)", "t", "middle", px=True)
    for k, w in enumerate(WIDTHS):
        f.at(600 + k * 190 + 30 * 2.6, 660, 2.6)
        f.path(box(-30, 0, 30, w), "#e2e8f0", "#475569", 1.0)
        f.path(box(-30, w / 2 - 0.6, 30, w / 2 + 0.6), "#1f2937", "none", 0)
        f.dimension(34, 0, 34, w, f"{w:g}", (14, 0))
    K.notes(f, 760, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {CUT_TXT}.   멈춤 고리: 2 mm 4개.",
                     "뽑을 부품: " + ", ".join(f"{q['label'].split('(')[0]} {q['count']}개" for q in PARTS)])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def step_shapes(g=65.0):
    fx = fixed_plan()
    mv = unary_union([move_plan(g), circle((KX, YF + g + KY), 2 * KNOB_R)])
    arms = unary_union([arm_plan(0, g), arm_plan(1, g)])
    return fx, mv, arms


def draw_steps():
    Tx = GUIDE["steps"]
    g = 65.0
    fx, mv, arms = step_shapes(g)
    j = joint(g)
    skf, skm = list(PEG_F), list(PEG_M)
    blk = block_plan(g).difference(block_line(g))
    steps = [
        dict(cap=Tx[0], text=[(0, 100, CUT_TXT)]),
        dict(cap=Tx[1], new=[fx, circle(q1(), K.RING_OD)], sk=skf, text=[(30, 45, "축 구멍에는 20 mm")]),
        dict(cap=Tx[2], old=[fx], sk_old=skf, new=[mv, circle(q2(g), K.RING_OD)], sk=skm, text=[(30, 110, "턱 구멍에는 25 mm")]),
        dict(cap=Tx[3], old=[fx, mv], sk_old=skf + skm, new=[unary_union([affinity.translate(arms, 68.0, 0.0), circle((j[0] + 68.0, j[1]), K.RING_OD)])], text=[(j[0] + 63, j[1] + 25, "마디 먼저")]),
        dict(cap=Tx[4], old=[fx, mv], sk_old=skf + skm, new=[arms, circle(j, K.RING_OD), circle(q1(), K.RING_OD), circle(q2(g), K.RING_OD)], text=[(40, 110, "고리 둘 더")]),
        dict(cap=Tx[5], old=[fx, mv, arms], sk_old=skf + skm, new=[blk.difference(arms)], arrows=[(KX + 16, YF + g + KY + 14, KX + 16, YF + g + KY - 10)], text=[(60, 100, "토막에 대기")]),
        dict(cap=Tx[6], old=[fx, mv, blk.difference(arms), arms], sk_old=skf + skm, arrows=[(10, YF - 12, 60, YF - 12), (60, YF - 12, 10, YF - 12)], text=[(60, 100, "토막을 밀어 보기")]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서(눕힌 뒤판)", steps, cols=("A", "U"), rows=(1, 15), per_row=2, pw=520,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름). 모두 눕힌 뒤판을 위에서 본 모습이에요."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 그림으로 보는 조립 단계(steps3d.py) ═════════════════
def steps3d():
    Tx = GUIDE["steps"]
    g = 65.0
    mv_ = movers(g)
    fs = fixed_sticks()
    pr = lambda f_, m: dict(kind="print", file=f"410-{f_}.stl", solid=m)                        # noqa: E731
    sk = lambda n, at, m: dict(kind="skewer", len=n, at=at, solid=m)                            # noqa: E731
    rg = lambda m: dict(kind="ring", t=2, solid=m)                                              # noqa: E731
    return dict(turn=0, view=dict(az=-12, el=20, zoom=1.15), steps=[
        dict(text=Tx[0], add=[]),
        dict(text=Tx[1], add=[pr("fixed", fixed_solid()), *[sk(SK_PEG, h, fs[f"꼬치 {h}"]) for h in PEG_F], sk(SK_Q1, "붙박이 뺨의 축", stick(q1(), *Z_Q1))]),
        dict(text=Tx[2], add=[pr("move", mv_["움직이는 뺨"]), *[sk(SK_PEG, h, fs[f"꼬치 {h}"]) for h in PEG_M], sk(SK_Q2, "움직이는 뺨의 턱", mv_["움직이는 축"])]),
        dict(text=Tx[3], add=[pr("arm", mv_["아래 팔"]), pr("arm", mv_["위 팔"]), sk(SK_J, "마디", mv_["마디 꼬치"]), rg(mv_["마디 밑 고리"]), rg(mv_["마디 위 고리"])]),
        dict(text=Tx[4], add=[rg(ring_at(q1(), Z1B)), rg(mv_["움직이는 고리"])]),
        dict(text=Tx[5], add=[pr(f"block{int(g)}", block_solid(g))]),
        dict(text=Tx[6], add=[pr("block55", block_local(55.0).translate((78.0, 40.0, 0.0))), pr("block75", block_local(75.0).translate((78.0, 125.0, 0.0)))]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
