# 240 래칫의 여러 멈추개 — 출력만으로 만들기(구멍판, 세운 뒤판 정면 그대로)
# 래칫 바퀴 하나(이 20개)에 멈추개 셋: 1 곧은 미는 폴, 2 굽은 갈고리 당기는 폴, 3 바퀴 밑의 무게추 폴.
# 원본의 4 S 자 판 스프링은 2 mm 띠가 손가락 50 N 에 부러져(아래 띠 뿌리 수백 MPa) 빼고, 3 폴 꼬리의 무게추로 바꿨다.
# 바퀴는 손잡이로 반시계로만 돌고, 시계로 돌리려 하면 곧은 면이 폴 코에 걸려 멈춘다. 1, 2 와 3 은 반 칸(9도) 어긋나 번갈아 잡는다.
# 2 폴은 뒤로 넘어가지 않게 C13 멈춤 꼬치를 두고, 코 위의 둥근 살(손가락이 이 끝과 팔 사이에 끼지 않게)을 붙였다.
# 알려 둘 것: 앞으로 50 N 당김은 마찰로만 버티는 꼬치·고리가 못 견딘다(참고 줄, 판정에 넣지 않음).
# 원본: src/mm507/models/m240.ts, 설계표 docs/mm507-sheets/240.md.
# 좌표(mm): 뒤판 앞면 z = 0, 앞이 +z, 위가 +y. 각은 반시계가 +. th: 바퀴 각(0 = 폴 1, 2 가 잡은 자세, 9 = 폴 3 이 잡은 자세).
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
import stage as ST  # noqa: E402

NO = 240
NAME = "래칫의 여러 멈추개"
MODEL = "m240"
DEG = math.pi / 180
RHO, G9 = 1.24e-3, 9.81e-3

# ═════════════════ 자리 ═════════════════
H_W, H_1, H_2, H_3 = "I9", "Q11", "C8", "E3"            # 바퀴 가운데, 폴 1, 2, 3 받침 핀
H_S = "C13"                                             # 갈고리 걸쇠가 뒤로 넘어가지 않게 막는 꼬치(꼬치 몸이 닿음)
H_A = ["H9", "J9"]                                      # 축 통을 잡는 꼬치 둘(바퀴 가운데에서 좌우 10)
W, P = K.hole(H_W), {1: K.hole(H_1), 2: K.hole(H_2), 3: K.hole(H_3)}      # (-20, 100), (60, 120), (-80, 90), (-60, 40)

# ═════════════════ 래칫 ═════════════════
NT, PIT = 20, 18.0
RT, RR = 40.0, 35.0
OFF = 5.0                                               # th = 0 에서 곧은 면 각 = OFF + 18k
RN = 1.2                                                # 폴 코 둥근 끝
FACE = {1: 59.0, 2: 131.0, 3: 284.0}                    # 잡을 때 코가 닿는 곧은 면
LOCK = {1: 0.0, 2: 0.0, 3: 9.0}                         # 잡는 바퀴 각
SENSE = {1: 1.0, 2: -1.0, 3: 1.0}                       # 이 쪽으로 돌면 코가 바퀴 속으로(무게가 누르는 쪽)

# ═════════════════ 앞뒤 ═════════════════
Z0, Z1 = 0.3, 7.3                                       # 바퀴, 폴
Z_KN = 13.5                                             # 손잡이 앞
Z_FL0, Z_FL1 = 7.6, 10.8                                # 축 통 앞 턱
Z_RING0, RING_T = 7.6, 4.0                              # 받침 핀 앞 고리
Z_ARING = Z_FL1 + 0.2                                   # 축 통 앞 고리
SK_P, SK_S = 20, 15                                    # 받침과 축 꼬치, 멈춤 꼬치(고리 없이 몸만 닿음)
HUB_R, FL_R, BORE_R = 15.0, 17.5, 15.3                  # 축 통, 턱, 바퀴 구멍
KN_IN, KN_OUT = 18.0, 22.0                              # 둥근 테 손잡이
PIN_BORE = K.TURN_D

# ═════════════════ 폴 ═════════════════
BOSS_R, ARM_W = 6.0, 3.5
LIFT = {1: 35.0, 3: 28.0}                               # 손으로 드는 각(닿은 자세에서)
ARM_W2 = 4.1                                            # 갈고리 팔 반폭

# ═════════════════ 도우미 ═════════════════
def circ(r, c=(0.0, 0.0), n=96):
    return Point(*c).buffer(r, n // 4)


def cyl(r, z0, z1, c=(0.0, 0.0), n=96):
    return K.prism(circ(r, c, n), z0, z1)


def sk(c, z0, z1):
    return cyl(K.SKEWER_D / 2, z0, z1, c, 32)


def pol(r, a, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(a * DEG), c[1] + r * math.sin(a * DEG))


def rot(p, a):
    c, s = math.cos(a * DEG), math.sin(a * DEG)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def put(g, a, c):
    return affinity.translate(affinity.rotate(g, a, origin=(0, 0)), *c)


def rel(i, p):
    """바퀴 축 기준 자리 → 폴 i 받침 기준"""
    return (W[0] + p[0] - P[i][0], W[1] + p[1] - P[i][1])


# ═════════════════ 바퀴와 폴 윤곽 ═════════════════
@lru_cache(None)
def ratchet_plan():
    """th = 0 의 바퀴(축이 원점): 곧은 면이 5 + 18k 도, 그 아래 각은 앞 이의 비탈이 끝나는 뿌리"""
    pts = []
    for k in range(NT):
        a = OFF + k * PIT
        pts += [pol(RR, a), pol(RT, a)]
    return Polygon(pts)


def seat(i):
    """코 원이 곧은 면과 그 앞 비탈에 함께 닿는 가운데(바퀴 축 기준)"""
    a = FACE[i]
    u = (math.cos(a * DEG), math.sin(a * DEG))
    n = (u[1], -u[0])                                   # 곧은 면에서 각이 작아지는 쪽
    t0 = pol(RT, a - PIT)
    b = pol(RR, a)
    e = (b[0] - t0[0], b[1] - t0[1])
    m = (-e[1] / math.hypot(*e), e[0] / math.hypot(*e))
    if m[0] * t0[0] + m[1] * t0[1] < 0:
        m = (-m[0], -m[1])
    h = RN + 0.03
    t = (h - h * (n[0] * m[0] + n[1] * m[1]) + t0[0] * m[0] + t0[1] * m[1]) / (u[0] * m[0] + u[1] * m[1])
    return (t * u[0] + h * n[0], t * u[1] + h * n[1])


N0 = {i: seat(i) for i in (1, 2, 3)}


def _finish(g):
    return g.buffer(0.5, 16).buffer(-0.5, 16).difference(circ(PIN_BORE / 2, n=64))


def _nose(i, knee, r=2.8):
    return unary_union([circ(r, rel(i, knee), 48), circ(RN, rel(i, N0[i]), 48)]).convex_hull


@lru_cache(None)
def pawl_plan(i):
    """폴(받침 핀이 원점, 닿은 자세)"""
    if i == 1:
        knee = pol(43.6, 55.0)
        arm = LineString([(0, 0), rel(1, knee)]).buffer(ARM_W, 16)
        g = unary_union([circ(BOSS_R), arm, circ(ARM_W, rel(1, knee), 48), _nose(1, knee)])
    elif i == 2:
        knee = pol(44.2, 126.0)
        line = [(0, 0), rel(2, (-58.0, 8.0)), rel(2, (-50.0, 24.0)), rel(2, (-38.0, 34.0)), rel(2, knee)]
        g = unary_union([circ(BOSS_R), LineString(line).buffer(ARM_W2, 16), _nose(2, knee), circ(4.5, rel(2, pol(45.5, 125.0)), 48)])
    else:
        knee = pol(43.0, 279.0)
        arm = LineString([(0, 0), rel(3, knee)]).buffer(ARM_W, 16)
        tail = LineString([(0, 0), (-16.0, -3.0), (-28.0, -4.0)]).buffer(3.5, 16)
        g = unary_union([circ(BOSS_R), arm, circ(ARM_W, rel(3, knee), 48), _nose(3, knee), tail, circ(13.0, (-28.0, -4.0), 64)])
    return _finish(g)


def pawl_overlap(i, th, d, e=0.0):
    """폴 i 를 닿은 자세에서 d 도(바퀴 속으로가 +) 돌렸을 때 바퀴 각 th 의 바퀴와 겹친 넓이"""
    r = ratchet_plan().buffer(e, 8) if e else ratchet_plan()
    pw = pawl_plan(i).buffer(e, 8) if e else pawl_plan(i)
    return put(pw, SENSE[i] * d, P[i]).intersection(put(r, th, W)).area


@lru_cache(20000)
def seat_d(i, ph, e=0.0):
    """바퀴가 잡는 각에서 ph 도 더 간 때, 무게로 얹힌 폴이 돈 각(닿은 자세 0, - 는 들림)"""
    th = LOCK[i] + ph
    d = 10.0
    while pawl_overlap(i, th, d, e) > 1e-3:             # 바퀴 속 쪽에서 밖으로 나오며 처음 안 겹치는 곳(곧은 면이 코를 덮어 위에서 내리면 잘못 잡힘)
        d -= 0.5
        if d < -34.0:
            raise RuntimeError(f"폴 {i} 가 앉을 데가 없음 {ph}")
    lo, hi = d, d + 0.5
    for _ in range(9):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if pawl_overlap(i, th, m, e) > 1e-3 else (m, hi)
    return lo


PH_STEP = 0.15


@lru_cache(None)
def seat_table(i, e):
    ph = np.arange(0.0, PIT - 1e-9, PH_STEP)
    return np.append(ph, PIT), np.array([seat_d(i, round(float(p), 4), e) for p in ph] + [seat_d(i, 0.0, e)])


@lru_cache(20000)
def wheel_back(i, s, d, e=0.0):
    """바퀴 각 s 에서 폴 i 를 d 도 자세로 손으로 들 때 곧은 면이 코에 밀려 바퀴가 반시계로 물러난 각(바퀴 각)"""
    if pawl_overlap(i, s, d, e) <= 1e-3:
        return s
    th = s
    while pawl_overlap(i, th, d, e) > 1e-3:
        th += 0.25
        if th > s + PIT:
            raise RuntimeError(f"폴 {i} 를 들 수 없음 {s} {d}")
    lo, hi = th - 0.25, th
    for _ in range(8):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if pawl_overlap(i, m, d, e) > 1e-3 else (lo, m)
    return hi


def lift(i, th, e=0.0):
    ph, d = seat_table(i, e)
    return float(np.interp((th - LOCK[i]) % PIT, ph, d))


def pawl_angle(i, th, e=0.0):
    return SENSE[i] * lift(i, th, e)


# ═════════════════ 손잡이와 축 통 ═════════════════
def knob_outline():
    """둥근 테 손잡이의 바깥(바퀴 가운데가 원점): 둥근 돌기 여덟"""
    g = unary_union([circ(KN_OUT, n=128)] + [circ(3.0, pol(KN_OUT - 1.0, 22.5 + 45 * k), 32) for k in range(8)])
    return g.buffer(1.0, 16).buffer(-1.0, 16)


def knob_plan():
    return knob_outline().difference(circ(KN_IN, n=128))


def marks():
    """바퀴 앞면 눈금 홈(th = 0)"""
    return unary_union([affinity.rotate(box(25.0, -1.8, 33.0, 1.8), a, origin=(0, 0)) for a in (95.0, 215.0, 335.0)])


def hub_holes():
    return [(K.hole(h)[0] - W[0], K.hole(h)[1] - W[1]) for h in H_A]


# ═════════════════ 입체 ═════════════════
@lru_cache(None)
def wheel_local():
    """래칫 바퀴와 둥근 테 손잡이 한 몸(가운데가 원점)"""
    m = K.prism(ratchet_plan(), Z0, Z1) - K.prism(marks(), Z1 - 0.8, Z1 + 1.0)
    m += K.prism(knob_plan(), Z1 - 0.01, Z_KN)
    return m - cyl(BORE_R, -1.0, Z_KN + 1.0, n=128)


@lru_cache(None)
def hub_local():
    """축 통(가운데가 원점): 바퀴가 도는 통과 앞 턱, 꼬치 구멍 둘"""
    m = cyl(HUB_R, 0.0, Z_FL0 + 0.01, n=128) + cyl(FL_R, Z_FL0, Z_FL1, n=128)
    for c in hub_holes():
        m -= cyl(K.FIT_D / 2, -1.0, Z_FL1 + 1.0, c, 64)
    return m


@lru_cache(None)
def pawl_local(i):
    return K.prism(pawl_plan(i), Z0, Z1)


def ring(c, z, t):
    return ST.ring(t).translate((c[0], c[1], z))


def at_w(m, a=0.0):
    return m.rotate((0.0, 0.0, a)).translate((W[0], W[1], 0.0))


def pawl_at(i, a):
    return pawl_local(i).rotate((0.0, 0.0, a)).translate((P[i][0], P[i][1], 0.0))


# ═════════════════ 서 있는 것, 움직이는 것 ═════════════════
@lru_cache(None)
def board_solid():
    holes = unary_union([K.fit_hole(x, y) for x, y in K.all_holes()])
    return K.prism(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1]).difference(holes), -K.BOARD_T, 0.0)


PEGS = {"폴 1": H_1, "폴 2": H_2, "폴 3": H_3, "멈춤": H_S}


@lru_cache(None)
def statics():
    d = {"뒤판": board_solid(), "바닥판": mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 63.0)).translate((K.BOARD_X[0], 0, 0)),
         "축 통": at_w(hub_local())}
    for n_, h in enumerate(H_A, 1):
        d[f"축 꼬치 {n_}"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + SK_P)
        d[f"축 고리 {n_}"] = ring(K.hole(h), Z_ARING, RING_T)
    for nm, h in PEGS.items():
        d[f"{nm} 꼬치"] = sk(K.hole(h), -K.BOARD_T, -K.BOARD_T + (SK_S if nm == "멈춤" else SK_P))
        if nm != "멈춤":
            d[f"{nm} 고리"] = ring(K.hole(h), Z_RING0, RING_T)
    return d


@lru_cache(None)
def stop2(e=0.0):
    """갈고리 걸쇠가 멈춤 꼬치에 닿는 각(닿은 자세에서, 도)"""
    peg = circ(K.SKEWER_D / 2 + e, K.hole(H_S))
    pw = pawl_plan(2).buffer(e, 8) if e else pawl_plan(2)
    a = next((v for v in np.arange(0.0, 40.1, 0.5) if put(pw, v, P[2]).intersects(peg)), None)
    if a is None:
        raise RuntimeError("멈춤 꼬치에 안 닿음")
    lo, hi = a - 0.5, a
    for _ in range(8):
        m = (lo + hi) / 2
        lo, hi = (lo, m) if put(pw, m, P[2]).intersects(peg) else (m, hi)
    return float(lo)


def top_of(i, s, e=0.0):
    """손으로 가장 높이 든 각(닿은 자세 0, - 가 들림)"""
    return -stop2(e) if i == 2 else lift(i, s, e) - LIFT[i]


@lru_cache(None)
def lift_path(i, s, e):
    """바퀴를 s 에 두고 폴 i 를 손으로 드는 길: (드는 몫, 바퀴 각, 폴 각). 곧은 면에 걸리면 바퀴가 물러나고, 물러난 바퀴는 되돌아오지 않음"""
    u = np.linspace(0.0, 1.0, 141)
    d0 = lift(i, s, e) - 0.03                               # 사이를 곧게 이은 값의 잔 겹침이 바퀴를 밀지 않게 0.03도 띄워 시작
    d = d0 + u * (top_of(i, s, e) - d0)
    th = np.maximum.accumulate([wheel_back(i, s, round(float(v), 3), e) for v in d])
    return u, th, d


def pose_all(th, e=0.0, lifts=None):
    """(바퀴 각, {폴: 핀 둘레 각}). lifts: {폴: 닿은 자세에서 바퀴 밖으로 더 든 각}"""
    up = {}
    for i, t in (lifts or {}).items():                  # lifts: {폴: 드는 몫 0~1}
        u, w, d = lift_path(i, round(th, 3), e)
        up[i] = float(np.interp(t, u, d))
        th = float(np.interp(t, u, w))
    a = {i: SENSE[i] * up.get(i, lift(i, th, e)) for i in (1, 2, 3)}
    return th, a


def movers(s):
    """s: 바퀴 각 또는 (바퀴 각, {폴: 드는 몫 0~1})"""
    th, lifts = s if isinstance(s, tuple) else (s, None)
    th, a = pose_all(th, 0.0, lifts)
    return {"래칫 바퀴": at_w(wheel_local(), th), "폴 1": pawl_at(1, a[1]), "폴 2": pawl_at(2, a[2]), "폴 3": pawl_at(3, a[3])}


ASM = 9.0                                              # 조립 그림 자세: 폴 3 이 잡음


# ═════════════════ 끼임 ═════════════════
def pinch_bodies(e):
    fat = lambda g: g.buffer(e, 8) if e else g                                  # noqa: E731
    d = {"뒤판": ("fix", fat(box(K.BOARD_X[0], K.BOARD_Y[0], K.BOARD_X[1], K.BOARD_Y[1])), 0.0),
         "바닥판": ("fix", fat(box(K.BOARD_X[0], 0, K.BOARD_X[1], K.BASE_TOP)), 63.0),
         "래칫 바퀴": ("W", fat(ratchet_plan()), Z1),
         "손잡이": ("fix", fat(affinity.translate(knob_outline(), *W)), Z_KN),
         "폴 1": ("P", fat(pawl_plan(1)), Z1),
         "폴 2": ("Q", fat(pawl_plan(2)), Z1),
         "폴 3": ("R", fat(pawl_plan(3)), Z1)}
    for nm, h in PEGS.items():
        if nm == "멈춤":                                  # 고리 없는 꼬치 몸
            d["멈춤 꼬치"] = ("fix", fat(circ(K.SKEWER_D / 2, K.hole(h))), -K.BOARD_T + SK_S)
        else:
            d[f"{nm} 고리"] = ("fix", fat(circ(K.RING_OD / 2, K.hole(h))), Z_RING0 + RING_T)
    return d


def pose(th, e, lifts=None):
    th, a = pose_all(th, e, lifts)
    return {"W": (th, W), "P": (a[1], P[1]), "Q": (a[2], P[2]), "R": (a[3], P[3])}


GRP = {1: "P", 2: "Q", 3: "R"}


def pinch_paths():
    def turn(t, e):
        return pose(t, e)
    out = [X.Path("바퀴 돌리기와 되돌리기", turn, 0.0, 2 * PIT, "swing", hand=[("W", (RT, 0.0))], mates=())]
    for i in (1, 2, 3):
        def lifting(t, e, s, i=i):
            return pose(s, e, {i: t})
        out.append(X.Path(f"폴 {i} 를 손으로 들었다 놓기", lifting, 0.0, 1.0, "swing", hold=(0.0, PIT, 3, "바퀴 각")))
    return out


def finger_solids(path, t, e):
    if path.startswith("바퀴"):
        s = t
    else:
        i = int(path[2])
        s = (float(path.split("바퀴 각 ")[1].rstrip(")")), {i: t})
    return [*statics().values(), *movers(s).values()]


G_PLAY = None
WHY_FREE = "꼬치 둘레 틈 0.2 mm 는 윤곽 오차 0.3 안"


@lru_cache(None)
def nip():
    return X.Pinch(pinch_bodies, pinch_paths(), no_play={g: WHY_FREE for g in "WPQR"}, rules=True, confirm=X.no_finger(finger_solids))


# ═════════════════ 힘과 무게 ═════════════════
def tooth_force(i, F=1.0):
    """잡는 자세에서 바퀴를 시계로 돌릴 때: (곧은 면이 코를 미는 힘, 비탈이 받치는 힘, 둘의 합, 곧은 면 힘의 핀 둘레 돌림(바퀴 쪽이 +)). 폴 받침이 원점"""
    a = FACE[i]
    n = np.array(rel(i, N0[i]))
    t = np.array((math.sin(a * DEG), -math.cos(a * DEG)))                       # 시계 쪽
    rad = np.array((math.cos(a * DEG), math.sin(a * DEG)))                      # 바퀴 밖 쪽
    cr = lambda p, q: float(p[0] * q[1] - p[1] * q[0])                          # noqa: E731
    mt = cr(n, t) * F
    S = max(-mt / cr(n, rad), 0.0)
    return F * t, S * rad, F * t + S * rad, mt * SENSE[i]


HAND_T = X.HOLD * RT                                    # 바퀴 둘레(가장 먼 데)를 한 손으로 시계로 비틂


def nose_force(i):
    return HAND_T / float(np.hypot(*N0[i]))


def spine(i):
    """폴 등뼈: [(점, 그 자리 폭)] 받침에서 코까지"""
    n = rel(i, N0[i])
    if i == 1:
        pts = [(0.0, 0.0), rel(1, pol(43.6, 55.0))]
    elif i == 2:
        pts = [(0.0, 0.0), rel(2, (-58.0, 8.0)), rel(2, (-50.0, 24.0)), rel(2, (-38.0, 34.0)), rel(2, pol(44.2, 126.0))]
    else:
        pts = [(0.0, 0.0), rel(3, pol(43.0, 279.0))]
    knee = np.array(pts[-1])
    out = [(np.array(a) + u * (np.array(b) - np.array(a)), 2 * (ARM_W2 if i == 2 else ARM_W)) for a, b in zip(pts, pts[1:]) for u in np.linspace(0, 1, 21)]
    return out + [(knee + u * (np.array(n) - knee), 2 * 2.8) for u in np.linspace(0, 0.6, 7)], knee


def pawl_sigma(i):
    """폴 몸의 가장 큰 응력(굽힘 더하기 누름이나 당김). 받침에 가장 가까운 점은 구멍 뺀 머리라 따로"""
    _, _, Q, _ = tooth_force(i, nose_force(i))
    n = np.array(rel(i, N0[i]))
    b, q = Z1 - Z0, float(np.hypot(*Q))
    worst = 0.0
    for x, w in spine(i)[0]:
        if np.hypot(*x) < BOSS_R:
            continue
        d = n - x
        M = abs(float(d[0] * Q[1] - d[1] * Q[0]))
        worst = max(worst, M / (b * w * w / 6) + q / (w * b))
    return worst


def boss_sigma():
    """받침 핀 둘레 머리: 구멍 옆 두 살이 당김을 받음"""
    q = max(float(np.hypot(*tooth_force(i, nose_force(i))[2])) for i in (1, 2, 3))
    return X.KT_HOLE * q / ((2 * BOSS_R - PIN_BORE) * (Z1 - Z0))


def zsk():
    return math.pi * K.SKEWER_D ** 3 / 32


def stress_rows():
    H, zm = X.HOLD, (Z0 + Z1) / 2
    names = {1: "곧은 폴", 2: "갈고리 폴", 3: "추 폴"}
    Q = {i: float(np.hypot(*tooth_force(i, nose_force(i))[2])) for i in (1, 2, 3)}
    out = []
    for i in (1, 2, 3):
        out.append((f"{names[i]} 몸(코가 받는 힘 {Q[i]:.0f} 뉴턴)", pawl_sigma(i), X.LIM_P))
        out.append((f"{names[i]} 받침 꼬치", Q[i] * zm / zsk(), X.LIM_SK))
    out.append(("폴 받침 구멍 옆 살", boss_sigma(), X.LIM_P))
    tooth_t = 2 * RR * math.sin(PIT * DEG / 2)
    out.append(("바퀴 이 뿌리", 6 * max(nose_force(i) for i in (1, 2, 3)) * (RT - RR) / ((Z1 - Z0) * tooth_t ** 2), X.LIM_P))
    out.append(("바퀴 축 꼬치 둘(코의 힘에 손이 미는 50 뉴턴이 같은 쪽으로 겹친다고 침)", (max(Q.values()) + H) / 2 * zm / zsk(), X.LIM_SK))
    out.append(("바퀴 축 꼬치 둘(손잡이 앞 끝을 옆으로 50 뉴턴)", H / 2 * Z_KN / zsk(), X.LIM_SK))
    out.append(("손잡이 테 뿌리(한 곳을 옆에서 50 뉴턴, 테 30 mm 몫만)", H * (Z_KN - Z1) / (30.0 * (KN_OUT - KN_IN) ** 2 / 6), X.LIM_X))
    return out


def com_arm(i, a):
    """폴이 핀 둘레 a 도일 때 무게가 바퀴 쪽으로 누르는 팔 길이 mm"""
    c = pawl_plan(i).centroid
    return -SENSE[i] * rot((c.x, c.y), a)[0]


def grav_arms():
    out = {}
    for i in (1, 2, 3):
        lo = min(lift(i, float(th), e) for th in np.linspace(0, PIT, 121) for e in (0.0, 0.3, -0.3))
        ds = np.linspace(min(-stop2(e) for e in (0.0, 0.3, -0.3)) if i == 2 else lo - LIFT[i], 1.0, 60)
        out[i] = min(com_arm(i, SENSE[i] * float(d)) for d in ds)
    return out


def blocked(i, th, back=0.6):
    """바퀴 각 th 에서 앉은 폴을 두고 바퀴만 시계로 back 도 돌리면 겹치는 넓이"""
    return pawl_overlap(i, th - back, lift(i, th))


# ═════════════════ 부품, 꼬치 ═════════════════
def flat_make(m):
    b = m.bounding_box()
    m = m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))
    for tol in (0.002, 0.004, 0.008, 0.012, 0.02):
        q = m.as_original().simplify(tol)
        if X.watertight(q):
            return q
    return m


def flip(m):
    return m.rotate((180.0, 0.0, 0.0))


PARTS = [
    dict(file="240-wheel.stl", label="톱니바퀴(둥근 테 손잡이와 한 몸)", count=1, make=lambda: flat_make(wheel_local()), pose="납작한 뒷면을 바닥에 놓고 손잡이 테가 위로 가게 뽑아요(서포트 없이). 벽 4겹, 채움 30퍼센트, 밝은 색"),
    dict(file="240-hub.stl", label="축 통(바퀴가 도는 통)", count=1, make=lambda: flat_make(flip(hub_local())), pose="넓은 턱을 바닥에 놓고 뽑아요. 벽 6겹, 채움 50퍼센트"),
    dict(file="240-pawl1.stl", label="곧은 걸쇠", count=1, make=lambda: flat_make(pawl_local(1)), pose="눕혀 뽑아요. 벽 4겹, 채움 100퍼센트, 주황색"),
    dict(file="240-pawl2.stl", label="갈고리 걸쇠", count=1, make=lambda: flat_make(pawl_local(2)), pose="눕혀 뽑아요. 벽 4겹, 채움 100퍼센트, 빨간색"),
    dict(file="240-pawl3.stl", label="추 달린 걸쇠", count=1, make=lambda: flat_make(pawl_local(3)), pose="눕혀 뽑아요. 채움 100퍼센트(꼬리 추가 무거워야 해요), 파란색"),
]
SKEWERS = [
    dict(len=SK_P, count=2, use="축 통을 뒤판에", at=list(H_A)),
    dict(len=SK_P, count=3, use="걸쇠 핀", at=[H_1, H_2, H_3]),
    dict(len=SK_S, count=1, use="갈고리 걸쇠 멈춤", at=[H_S]),
]
RINGS = {4: 5}
BUY = []


# ═════════════════ 학생 글 ═════════════════
GUIDE = dict(
    principle="톱니바퀴의 이는 한쪽은 곧게 서 있고 다른 쪽은 비스듬해요. 손잡이를 시계 반대쪽으로 돌리면 걸쇠가 비탈을 타고 올라갔다가 다음 칸으로 톡 떨어져요. "
              "시계 쪽으로 돌리려 하면 곧은 면이 걸쇠 끝에 걸려 바퀴가 멈춰요. 걸쇠는 곧은 것, 갈고리처럼 굽은 것, 꼬리에 추가 달린 것 세 가지예요. "
              "추 달린 걸쇠는 반 칸 어긋나 있어서 다른 두 걸쇠와 번갈아 잡아요.",
    steps=[
        f"꼬치를 {SK_P} mm 로 다섯 개, {SK_S} mm 로 한 개 잘라 끝을 사포로 다듬고, 4 mm 멈춤 고리 5개를 뽑아 둬요. 바퀴 앞면의 홈 세 곳을 사인펜으로 칠해 눈금을 만들어요.",
        f"톱니바퀴를 손잡이 테가 앞으로 오게 뒤판에 대고, 바퀴 구멍에 축 통을 넣어요(넓은 턱이 앞). {SK_P} mm 꼬치 2개를 축 통의 두 구멍에 지나 {', '.join(H_A)} 구멍에 끝까지 꽂고 고리 2개를 눌러 끼워요.",
        f"{SK_P} mm 꼬치 1개로 곧은 걸쇠를 {H_1} 구멍에 걸고 끝이 바퀴 이에 얹히게 해요. 앞에 고리를 끼워요.",
        f"{SK_P} mm 꼬치 1개로 갈고리 걸쇠를 {H_2} 구멍에 걸고 갈고리가 위에서 바퀴를 잡게 해요. 앞에 고리를 끼워요.",
        f"{SK_S} mm 꼬치 1개를 {H_S} 구멍에 끝까지 꽂아요. 갈고리 걸쇠를 들어도 뒤로 넘어가지 않게 막아 줘요.",
        f"{SK_P} mm 꼬치 1개로 추 달린 걸쇠를 {H_3} 구멍에 걸어요. 추가 왼쪽에 있으면 걸쇠 끝이 저절로 바퀴에 올라붙어요. 앞에 고리를 끼워요.",
        "손잡이 테를 잡고 시계 반대쪽으로 천천히 돌리며 딸깍 소리를 세어 봐요. 이번에는 시계 쪽으로 살짝 돌려 어느 걸쇠가 바퀴를 막는지 찾아봐요.",
    ],
    ask=["시계 반대쪽으로 돌릴 때 어느 걸쇠가 먼저 떨어질까요?",
         "멈춘 자리마다 바퀴를 막는 걸쇠가 달라요. 왜 그럴까요?",
         "추 달린 걸쇠에서 추를 잘라 내면 어떻게 될까요?"],
    simplify=[
        "원본의 넷째 멈추개인 S 자 판 스프링은 얇은 띠가 손가락 힘에 부러지기 쉬워 빼고, 아래 걸쇠의 꼬리에 추를 달았어요.",
        "원본 그림에는 돌리는 것이 없어 바퀴 앞에 둥근 테 손잡이를 붙였어요. 바퀴는 저절로 되돌아가지 않으니 손으로 시계 쪽으로 돌려 막히는 것을 확인해요.",
        "원본의 가운데 축 대신 꼬치 두 개로 잡은 굵은 통 둘레를 바퀴가 돌아요.",
        "갈고리 걸쇠는 손으로 높이 들면 뒤로 넘어가 버려서 멈춤 꼬치를 하나 더했어요.",
        "걸쇠 받침 자리는 구멍판에 맞추고 걸쇠가 무게로 내려앉게 조금 옮겼어요.",
    ],
    note="모든 부품이 서포트(허공에 뜬 곳을 받치는 기둥) 없이 뽑혀요. 걸쇠를 손으로 앞으로 잡아당기면 핀이 빠질 수 있으니 옆에서 살살 들어요. "
         "꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요.",
)


# ═════════════════ 검사 ═════════════════
def seen():
    def nose(i):
        def f(s):
            _, a = pose_all(s)
            c = rot(rel(i, N0[i]), a[i])
            return [np.array((P[i][0] + c[0] * k, P[i][1] + c[1] * k, Z1 + 0.05)) for k in (0.86, 0.9, 0.94, 0.98)]
        return f

    def teeth(s):
        return [np.array((*pol(RR + 0.5, OFF + k * PIT - 2.0 + s, W), Z1 + 0.05)) for k in range(NT)]

    def solids(s):
        return [m for k, m in {**statics(), **movers(s)}.items() if k not in ("뒤판", "바닥판")]
    eye = X.model_eye((0.05, 1.62, 6.1), (0.05, 1.58, 0.0), (-15.0, 95.0, 5.0), 50.0)
    return X.seen({"곧은 걸쇠 끝": nose(1), "갈고리 끝": nose(2), "추 걸쇠 끝": nose(3), "바퀴 이": teeth}, solids, [float(v) for v in np.linspace(0, PIT, 9)], eye)


def hand_poses():
    return [(float(th), {i: float(t)}) for i in (1, 2, 3) for th in (0.0, 4.5, 9.0, 13.5) for t in np.linspace(0.0, 1.0, 9)]


def check():
    rows, T = X.Rows(), GUIDE["steps"]
    S0 = statics()
    holes = [*H_A, H_1, H_2, H_3, H_S]
    rows.add("자리: 꼬치가 뒤판 구멍에, 바퀴와 걸쇠가 바닥판 위와 뒤판 안", all(K.name_of(*K.hole(h)) == h for h in holes)
             and all(K.BOARD_X[0] <= m.bounding_box()[0] and m.bounding_box()[3] <= K.BOARD_X[1] and m.bounding_box()[1] >= K.BASE_TOP and m.bounding_box()[4] <= K.BOARD_Y[1] for th in (0.0, 9.0) for m in movers(th).values()),
             f"바퀴 가운데 {H_W} 둘레의 축 통 꼬치 {', '.join(H_A)}, 걸쇠 핀 {H_1}, {H_2}, {H_3}, 갈고리 멈춤 {H_S}")
    # 요점
    info, ok = [], True
    for i in (1, 2, 3):
        d = np.array([lift(i, float(th)) for th in np.linspace(0.0, 2 * PIT, 721)])
        dd = np.diff(d)
        fall = dd > 1.0                                                 # 이어진 걸음은 한 번으로 셈
        drops, rise = int((fall & ~np.roll(fall, 1)).sum()), float(d.max() - d.min())
        ok &= drops == 2 and rise > 3.0
        info.append(f"걸쇠 {i}: {rise:.1f}도 올라갔다 두 칸에 {drops}번 톡 떨어짐(코가 {rise * DEG * math.hypot(*rel(i, N0[i])):.1f} mm)")
    rows.add("요점 1: 시계 반대쪽으로 돌리면 세 걸쇠가 비탈을 타고 올라갔다가 칸마다 한 번 떨어짐", ok, ", ".join(info))
    b = {i: blocked(i, LOCK[i]) for i in (1, 2, 3)}
    rows.add("요점 2: 잡는 자리에서 시계 쪽으로는 곧은 면이 걸쇠 코에 막힘", min(b.values()) > 0.2, ", ".join(f"걸쇠 {i}: 바퀴 0.6도 되돌리면 {v:.2f} 제곱 mm 겹칠 자리" for i, v in b.items()))
    up = {1: lift(1, 9.0), 2: lift(2, 9.0), 3: lift(3, 0.0)}
    free = [float(lift(i, th)) for i, th in ((1, 0.0), (2, 0.0), (3, 9.0))]
    rows.add("요점 3: 반 칸(9도)마다 곧은 걸쇠와 갈고리 걸쇠, 추 걸쇠가 번갈아 잡음", all(v < -1.0 for v in up.values()) and all(abs(v) < 0.3 for v in free),
             f"0도에서 걸쇠 1, 2 가 앉고 3 은 {-up[3]:.1f}도 들림. 9도에서 3 이 앉고 1 은 {-up[1]:.1f}도, 2 는 {-up[2]:.1f}도 들림")
    fs = {i: tooth_force(i) for i in (1, 2, 3)}
    toward = {i: float(np.dot(fs[i][0], -np.array(rel(i, N0[i])) / np.linalg.norm(rel(i, N0[i])))) for i in (1, 2, 3)}
    rows.add("막는 힘이 걸쇠를 바퀴 속으로 눌러 빠지지 않음, 곧은 걸쇠는 밀리고 갈고리는 당겨짐", all(v[3] > 0 for v in fs.values()) and toward[1] > 0.5 and toward[2] < -0.5,
             ", ".join(f"걸쇠 {i}: 핀 둘레 누르는 팔 {fs[i][3]:.1f} mm" for i in (1, 2, 3)) + f". 코의 힘 가운데 핀 쪽 몫: 곧은 {toward[1]:.2f}(밀림), 갈고리 {toward[2]:.2f}(당김)")
    g = grav_arms()
    need = 3 * 0.3 * K.SKEWER_D / 2
    rows.add(f"걸쇠 셋이 제 무게로 이에 내려앉음: 무게의 팔이 핀 마찰(0.3)의 3배 {need:.1f} mm 이상(손으로 가장 높이 든 자리까지)", min(g.values()) >= need, ", ".join(f"걸쇠 {i}: 가장 작은 팔 {v:.1f} mm" for i, v in g.items()))
    J, cpu = X.run_jobs(__file__, X.pinch_jobs("nip()", 3))
    rows.pinch(nip().merge(list(J.values())), "손가락 끼임: 뒤판, 바닥판, 바퀴, 손잡이 테, 걸쇠 셋, 고리(바퀴를 돌리고 되돌리기, 걸쇠를 하나씩 손으로 들었다 놓기, 뺀 짝 없음. 걸쇠에 밀린 바퀴는 물러난 채)")
    rows.stress(stress_rows(), note="바퀴 둘레를 한 손 50 뉴턴으로 시계로 비틀 때 걸쇠 하나가 다 받는다고 침")
    poses = [float(v) for v in np.linspace(0, 2 * PIT, 41)] + hand_poses()
    v, who, n = X.overlap(S0, movers, poses)
    rows.add("실제 입체끼리 겹침 0(돌릴 때와 걸쇠를 손으로 들 때 모두)", v <= X.TOL_V, f"{n}자세, 겹침 최대 {v:.4f}{'(' + who + ')' if v > 1e-6 else ''} 세제곱 mm")
    m = movers(ASM)
    z = (0, 0, 1)
    order = [("톱니바퀴", m["래칫 바퀴"], z, 30.0), ("축 통", S0["축 통"], z, 30.0), *((f"축 꼬치 {k}", S0[f"축 꼬치 {k}"], z, 30.0) for k in (1, 2)), *((f"축 고리 {k}", S0[f"축 고리 {k}"], z, 20.0) for k in (1, 2))]
    for i in (1, 2, 3):
        order += [(f"걸쇠 {i}", m[f"폴 {i}"], z, 25.0), (f"폴 {i} 꼬치", S0[f"폴 {i} 꼬치"], z, 30.0), (f"폴 {i} 고리", S0[f"폴 {i} 고리"], z, 20.0)]
    order += [("멈춤 꼬치", S0["멈춤 꼬치"], z, 30.0)]
    od = X.assembly([S0["뒤판"], S0["바닥판"]], order)
    bad_ = max(od, key=lambda q: q[1])
    rows.add("조립 순서대로 끼울 때 걸리는 데 없음", bad_[1] <= 0.3, f"{len(od)}가지, 겹침 최대 {bad_[1]:.4f} 세제곱 mm({bad_[0]})")
    st = {"바퀴 앞": X.first_stop(m["래칫 바퀴"], [S0["축 통"]], z), "축 통 앞": X.first_stop(S0["축 통"], [S0["축 고리 1"], S0["축 고리 2"]], z),
          **{f"걸쇠 {i} 앞": X.first_stop(m[f"폴 {i}"], [S0[f"폴 {i} 고리"]], z) for i in (1, 2, 3)}}
    rows.add("안 빠짐: 축 통 턱이 바퀴를, 고리가 축 통과 걸쇠를 막음", all(t < 2.0 and w > 0.02 for t, w in st.values()), ", ".join(f"{k} {t:.2f} mm" for k, (t, w) in st.items()) + ". 꼬치와 고리는 마찰로 버팀")
    rows.add("참고: 판정에 넣지 않은 값(합격 기준 아님)", True, "걸쇠나 바퀴를 앞으로 50 뉴턴으로 잡아당기면 꼬치를 뽑는 힘 한도 13.6 뉴턴을 넘어, 마찰로만 버티는 꼬치나 고리가 빠질 수 있음(부러지거나 끼는 일은 아님)")
    X.seen_row(rows, seen())
    X.print_rows(rows, PARTS)
    vol = {p["label"].split("(")[0]: p["make"]().volume() / 1000 for p in PARTS}
    rows.add("출력물 하나가 300 세제곱 cm 아래", max(vol.values()) < 300, ", ".join(f"{k} {v_:.0f}" for k, v_ in vol.items()))
    rows.add("꼬치 길이 5 mm 단위, 고리 속까지 닿음", SK_P % 5 == 0 and -K.BOARD_T + SK_P >= Z_ARING + 2.0, f"{SK_P} mm 5개와 {SK_S} mm 1개, 끝 {-K.BOARD_T + SK_P}, 축 고리 {Z_ARING} 에서 {Z_ARING + RING_T}")
    used = sum(int(y_) for t_ in T[1:] for x_, y_ in re.findall(r"(\d+) mm 꼬치 (\d+)개", t_))
    texts = [GUIDE["principle"], GUIDE["note"], *T, *GUIDE["ask"], *GUIDE["simplify"], *[q["label"] + " " + q["pose"] for q in PARTS], *[q["use"] for q in SKEWERS]]
    wrong = [w for w in (*X.Rows.BAD, "뉴턴", "파스칼") if any(w in t_ for t_ in texts)]
    named = {h for t_ in T for h in re.findall(r"\b[A-U]\d+\b", t_)}
    ok = not wrong and used == 6 and 5 <= len(T) <= 9 and named == set(holes)
    rows.add("학생 글: 기호와 어려운 단위 없음, 꼬치 개수와 구멍 이름이 표와 같음", ok, "맞음" if ok else f"틀림 {wrong} {used} {named}")
    rows.build(cpu)
    return rows.rows


# ═════════════════ 그림 ═════════════════
COL = {1: ("#f59e0b", "#92400e"), 2: ("#dc4a3a", "#7f1d1d"), 3: ("#4f86c6", "#1e3a5f"), "wheel": ("#cbd5e1", "#475569"), "knob": ("#94a3b8", "#334155"),
       "hub": ("#e8c25a", "#8a6a1a"), "ring": ("#dbe3ec", "#64748b")}


def front(th):
    _, a = pose_all(th)
    atw = lambda g: affinity.translate(g, *W)                                   # noqa: E731
    d = {"wheel": atw(affinity.rotate(ratchet_plan(), th, origin=(0, 0)).difference(circ(BORE_R))), "mark": atw(affinity.rotate(marks(), th, origin=(0, 0))),
         "knob": atw(affinity.rotate(knob_plan(), th, origin=(0, 0))), "hub": atw(circ(FL_R)).difference(unary_union([circ(K.FIT_D / 2, K.hole(h)) for h in H_A]))}
    for i in (1, 2, 3):
        d[i] = put(pawl_plan(i), a[i], P[i])
    return d


def ring_2d(h):
    return circ(K.RING_OD / 2, K.hole(h)).difference(circ(K.SKEWER_D / 2, K.hole(h)))


def draw_assembly():
    f = K.Fig(1600, 1000)
    f.text(20, 30, f"{NO:03d} {NAME} — 앞에서 본 모습(추 달린 걸쇠가 잡는 자리)", "h", "start", px=True)
    f.text(20, 52, "시계 반대쪽으로는 걸쇠가 이를 타고 넘고, 시계 쪽으로는 곧은 면이 걸쇠에 막혀요", "s", "start", px=True)
    f.at(800, 920, 4.8)
    f.board()
    f.path(box(-115, 0, 115, K.BASE_TOP), "#d9b98a", "#9a7b4f", 1.2)
    g = front(ASM)
    for k in ("wheel", "knob", "hub", 1, 2, 3):
        f.path(g[k], *COL[k], 1.0)
    f.path(g["mark"], "#facc15", "#854d0e", 1.0)
    for h in (H_1, H_2, H_3, *H_A):
        f.path(ring_2d(h), *COL["ring"], 1.0)
        f.skewer_end(*K.hole(h), name="")
    f.skewer_end(*K.hole(H_S), name="")
    L, R = -125.0, 95.0
    f.label(P[1][0] - 25, P[1][1] + 9, R, 150, f"곧은 걸쇠(핀 {H_1})", "start", "s")
    f.label(W[0] + 30, W[1] - 12, R, 90, "톱니바퀴(이 20개)", "start", "s")
    f.label(W[0] + 14, W[1] - 14, R, 65, "손잡이 테(돌려요)", "start", "s")
    f.label(W[0] + 8, W[1] + 8, R, 120, f"축 통(꼬치 {', '.join(H_A)})", "start", "s")
    f.label(-62.0, 123.0, L, 108, f"갈고리 걸쇠(핀 {H_2})", "end", "s")
    f.label(P[3][0] - 29, P[3][1] - 4, L, 50, "무게추", "end", "s")
    f.label(-28.0, 55.0, R, 35, f"추 달린 걸쇠(핀 {H_3})", "start", "s")
    f.label(K.hole(H_S)[0], K.hole(H_S)[1] + 2, L, 152, f"멈춤 꼬치({H_S})", "end", "s")
    for h in (H_1, H_2, H_3, H_S):
        c = K.hole(h)
        f.text(c[0], c[1] + 8.0, h, "hn")
    f.arc_arrow(W[0], W[1], 29.0, 255.0, 325.0)
    return f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} {NAME} 조립 그림")


def draw_parts():
    f = K.Fig(1500, 900)
    f.text(20, 30, f"{NO:03d} {NAME} — 뽑을 부품 {len(PARTS)}가지(뽑는 자세를 위에서 본 모습)와 치수(mm)", "h", "start", px=True)
    s = 4.0
    at = dict(wheel=(230, 280), hub=(560, 280), pawl1=(950, 250), pawl2=(1300, 270), pawl3=(320, 640))
    for p in PARTS:
        key = p["file"][4:-4]
        m = p["make"]()
        cx, cy = at[key]
        b = m.bounding_box()
        hw, hh = (b[3] - b[0]) / 2, (b[4] - b[1]) / 2
        f.at(cx, cy, s)
        f.text(cx, cy - hh * s - 34, p["label"].split("(")[0], "t", "middle", px=True)
        f.printed(K.D.man_plan(m), 1.0)
        for zz in (b[5] - 0.2, b[2] + 0.3):
            f.path(K.D.man_slice(m, float(zz)), "none", K.D.C["part_s"], 0.7, 0.9)
        f.dimension(-hw, -hh - 2, hw, -hh - 2, f"{2 * hw:.0f}", (0, 13))
        f.text(cx, cy + hh * s + 40, f"세로 {2 * hh:.0f}, 높이 {b[5]:.1f}", "s", "middle", px=True)
    K.notes(f, 820, [f"꼬치 자르기(지름 5 mm 대나무 꼬치): {SK_P} mm 5개, {SK_S} mm 1개.", "멈춤 고리 4 mm 5개(공통 파일). 사서 더할 것은 없어요."])
    return f.save(f"{NO:03d}-parts.svg", f"{NO:03d} {NAME} 부품 그림")


def draw_steps():
    T = GUIDE["steps"]
    g = front(ASM)
    wheel = [unary_union([g["wheel"], g["knob"]]).difference(g["mark"])]
    a1 = [*wheel, g["hub"], *(ring_2d(h) for h in H_A)]
    p = {i: [g[i], ring_2d({1: H_1, 2: H_2, 3: H_3}[i])] for i in (1, 2, 3)}
    a2, a3 = [*a1, *p[1]], [*a1, *p[1], *p[2]]
    stop = [circ(K.SKEWER_D / 2, K.hole(H_S))]
    a3s = [*a3, *stop]
    a4 = [*a3s, *p[3]]
    steps = [
        dict(cap=T[0], old=[]),
        dict(cap=T[1], new=a1, sk=list(H_A)),
        dict(cap=T[2], old=a1, new=p[1], sk=[H_1], sk_old=list(H_A)),
        dict(cap=T[3], old=a2, new=p[2], sk=[H_2], sk_old=[*H_A, H_1]),
        dict(cap=T[4], old=a3, new=stop, sk=[H_S], sk_old=[*H_A, H_1, H_2]),
        dict(cap=T[5], old=a3s, new=p[3], sk=[H_3], sk_old=[*H_A, H_1, H_2, H_S]),
        dict(cap=T[6], old=a4, sk_old=[*H_A, H_1, H_2, H_3, H_S], spin=[(W[0], W[1], 29.0, 255.0, 325.0)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} {NAME} — 만드는 순서", steps, cols=("A", "U"), rows=(1, 15), per_row=3, pw=420,
                        note=["주황 빗금 = 이번에 하는 것, 회색 = 이미 놓은 것, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def draw():
    return [draw_assembly(), draw_parts(), draw_steps()]


# ═════════════════ 입체 조립 단계 ═════════════════
def steps3d():
    T, S_ = GUIDE["steps"], statics()
    m = movers(ASM)
    pr = lambda f_, solid: dict(kind="print", file=f"{NO}-{f_}.stl", solid=solid)     # noqa: E731
    sk_ = lambda at, solid: dict(kind="skewer", len=SK_P, at=at, solid=solid)         # noqa: E731
    rg = lambda solid: dict(kind="ring", t=RING_T, solid=solid)                       # noqa: E731
    st_ = dict(kind="skewer", len=SK_S, at=H_S, solid=S_["멈춤 꼬치"])
    pw = lambda i, h: [pr(f"pawl{i}", m[f"폴 {i}"]), sk_(h, S_[f"폴 {i} 꼬치"]), rg(S_[f"폴 {i} 고리"])]     # noqa: E731
    return dict(turn=0, view=dict(az=28, el=14), steps=[
        dict(text=T[0], add=[]),
        dict(text=T[1], add=[pr("wheel", m["래칫 바퀴"]), pr("hub", S_["축 통"]), *(sk_(h, S_[f"축 꼬치 {k}"]) for k, h in enumerate(H_A, 1)), rg(S_["축 고리 1"]), rg(S_["축 고리 2"])]),
        dict(text=T[2], add=pw(1, H_1)),
        dict(text=T[3], add=pw(2, H_2)),
        dict(text=T[4], add=[st_]),
        dict(text=T[5], add=pw(3, H_3)),
        dict(text=T[6], add=[]),
    ])


if __name__ == "__main__":
    X.job_main(globals())
